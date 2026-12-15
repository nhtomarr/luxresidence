// Pilot Həyat Poçt — pilothayat.az-ın öz poçt sistemi (Hafizoglu Poçt ilə eyni nüvə, Odeo Agency tərəfindən)
// Əlavə: Baş Ofis (ofis.pilothayat.az) hesabı ilə parolsuz giriş — /api/sso
// Gələn poçt: Cloudflare Email Routing → email() → R2 (xam məktub, qoşma, HTML) + D1 (siyahı, mətn)
// Gedən poçt: Cloudflare Email Service (send_email binding); eyni domen daxilində birbaşa çatdırılır
// Ehtiyat: hər gecə bazanın tam nüsxəsi R2-yə (backup/), xam məktublar onsuz da R2-dədir
import PostalMime from 'postal-mime';
import qrcode from 'qrcode-generator';
import { pushNewMail, pushUser, vapidPublic } from './push.js';

const DAY = 864e5;
const enc = new TextEncoder();
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const json = (o, st = 200, h = {}) => new Response(JSON.stringify(o), { status: st, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, h) });
const err = (m, st = 400) => json({ error: m }, st);
const rid = (n = 24) => b64(crypto.getRandomValues(new Uint8Array(n))).replace(/[+/=]/g, '').slice(0, n);
const low = s => String(s || '').trim().toLowerCase();
const isAddr = s => /^[^@\s<>,;]+@[^@\s<>,;]+\.[a-z]{2,}$/i.test(s);
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sha(s) { return b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))); }
async function hashPw(pw, salt) {
  salt = salt || b64(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: ub64(salt), iterations: 100000 }, k, 256);
  return salt + '$' + b64(new Uint8Array(bits));
}
async function checkPw(pw, stored) {
  if (!stored) return false;
  const h = await hashPw(pw, String(stored).split('$')[0]);
  if (h.length !== stored.length) return false;
  let d = 0; for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ stored.charCodeAt(i);
  return d === 0;
}
const ipOf = req => req.headers.get('cf-connecting-ip') || '';
async function audit(env, uid, action, detail, ip) {
  try { await env.DB.prepare('INSERT INTO audit(user_id,action,detail,ip,at) VALUES(?,?,?,?,?)').bind(uid || null, action, String(detail || '').slice(0, 500), ip || '', Date.now()).run(); } catch (e) {}
}
function tmpOk(p) { return typeof p === 'string' && p.length >= 6 && p.length <= 200; }
function pwOk(p) { return typeof p === 'string' && p.length >= 8 && p.length <= 200; }

// ---------------------------------------------------------------- sessiya
async function auth(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)hp_s=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  return await env.DB.prepare('SELECT u.id,u.email,u.name,u.role,u.title,u.signature,u.must_change,u.quota_mb,u.used_bytes,u.prefs,u.totp_on,u.avatar,u.phone FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.active=1 AND u.deleted_at IS NULL')
    .bind(await sha(m[1]), Date.now()).first();
}
async function newSession(env, u, req) {
  const tok = rid(32), now = Date.now();
  await env.DB.prepare('INSERT INTO sessions(token,user_id,expires,created,ua) VALUES(?,?,?,?,?)').bind(await sha(tok), u.id, now + 30 * DAY, now, (req.headers.get('user-agent') || '').slice(0, 200)).run();
  await env.DB.prepare('UPDATE users SET last_login=? WHERE id=?').bind(now, u.id).run();
  return { 'set-cookie': `hp_s=${tok}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax` };
}
// Səhv şifrə həddi: 15 dəqiqədə ünvan üçün 8, IP üçün 20 cəhd
async function tooMany(env, keys) {
  const since = Date.now() - 15 * 6e4;
  for (const [k, max] of keys) {
    const r = await env.DB.prepare('SELECT COUNT(*) n FROM fails WHERE k=? AND at>?').bind(k, since).first();
    if (r.n >= max) return true;
  }
  return false;
}

// ---------------------------------------------------------------- yaddaş (R2)
async function putAtts(env, base, list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i], key = 'att/' + base + '/' + i;
    const data = a.content instanceof ArrayBuffer ? new Uint8Array(a.content) : a.content;
    await env.R2.put(key, data, { httpMetadata: { contentType: a.type || 'application/octet-stream' } });
    out.push({ name: String(a.name || 'fayl').slice(0, 180), type: a.type || 'application/octet-stream', size: data.byteLength || data.length || 0, key, cid: a.cid || null, inline: !!a.inline });
  }
  return out;
}
async function bumpUsage(env, uid, bytes) { await env.DB.prepare('UPDATE users SET used_bytes=MAX(0,used_bytes+?) WHERE id=?').bind(bytes, uid).run(); }
async function removeMessageFiles(env, m) {
  const keys = [];
  if (m.raw_key) keys.push(m.raw_key);
  if (m.has_html) keys.push('html/' + m.id + '.html');
  try { for (const a of JSON.parse(m.atts || '[]')) if (a.key) keys.push(a.key); } catch (e) {}
  if (keys.length) await env.R2.delete(keys);
  await bumpUsage(env, m.user_id, -(m.size || 0));
}

// ---------------------------------------------------------------- mesajın saxlanması
const snip = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 180);
const addrList = a => (Array.isArray(a) ? a : a ? [a] : []).flatMap(x => x.group ? x.group : [x]).map(x => x.address ? (x.name ? x.name.replace(/[<>,]/g, '') + ' <' + x.address + '>' : x.address) : '').filter(Boolean).join(', ');
function htmlToText(h) {
  return String(h || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/tr>|<\/h\d>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();
}
async function storeMessage(env, uid, folder, p) {
  // p: { from_name, from_addr, to, cc, bcc, reply_to, subject, text, html, atts:[{name,type,content,cid,inline}], date, msgid, in_reply_to, refs, raw (Uint8Array|null), spam, seen }
  const base = uid + '/' + Date.now().toString(36) + rid(6);
  let rawKey = null, size = 0;
  if (p.raw) { rawKey = 'raw/' + base + '.eml'; await env.R2.put(rawKey, p.raw, { httpMetadata: { contentType: 'message/rfc822' } }); size += p.raw.byteLength; }
  const atts = await putAtts(env, base, p.atts || []);
  if (!p.raw) size += atts.reduce((n, a) => n + a.size, 0) + String(p.text || '').length + String(p.html || '').length;
  const text = (p.text && p.text.trim()) ? p.text : htmlToText(p.html);
  const r = await env.DB.prepare('INSERT INTO messages(user_id,folder,msgid,in_reply_to,refs,from_name,from_addr,to_addr,cc_addr,bcc_addr,reply_to,subject,snippet,body_text,has_html,atts,size,date,seen,spam,raw_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(uid, folder, p.msgid || null, p.in_reply_to || null, p.refs || null, String(p.from_name || '').slice(0, 200), low(p.from_addr), String(p.to || '').slice(0, 2000), String(p.cc || '').slice(0, 2000), String(p.bcc || '').slice(0, 2000), p.reply_to || null,
      String(p.subject || '').slice(0, 500), snip(text), String(text || '').slice(0, 300000), p.html ? 1 : 0, JSON.stringify(atts), size, p.date || Date.now(), p.seen ? 1 : 0, p.spam ? 1 : 0, rawKey).run();
  const id = r.meta.last_row_id;
  if (p.html) await env.R2.put('html/' + id + '.html', p.html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  await bumpUsage(env, uid, size);
  return id;
}

// ---------------------------------------------------------------- gələn poçt (Email Routing)
async function inbound(message, env) {
  const rcpt = low(message.to), dom = rcpt.split('@')[1];
  if (dom !== low(env.DOMAIN)) return message.setReject('Unknown domain');
  let u = await env.DB.prepare('SELECT id,quota_mb,used_bytes,active,deleted_at FROM users WHERE email=?').bind(rcpt).first();
  if (!u) { const al = await env.DB.prepare('SELECT u.id,u.quota_mb,u.used_bytes,u.active,u.deleted_at FROM aliases a JOIN users u ON u.id=a.user_id WHERE a.addr=?').bind(rcpt).first(); u = al; }
  if (!u || !u.active || u.deleted_at) return message.setReject('No such user here');
  if (u.used_bytes + message.rawSize > u.quota_mb * 1048576) return message.setReject('Mailbox full');
  const raw = new Uint8Array(await new Response(message.raw).arrayBuffer());
  const m = await PostalMime.parse(raw);
  const from = m.from || {}, fromAddr = low(from.address || message.from);
  // Spam: göndərən bloklanıb və ya SPF/DKIM ikisi də keçməyib
  const ar = String(message.headers.get('authentication-results') || '').toLowerCase();
  const blocked = await env.DB.prepare('SELECT 1 FROM blocked WHERE user_id=? AND (addr=? OR addr=?)').bind(u.id, fromAddr, '@' + fromAddr.split('@')[1]).first();
  const safe = !blocked && await env.DB.prepare('SELECT 1 FROM safe WHERE user_id=? AND (addr=? OR addr=?)').bind(u.id, fromAddr, '@' + fromAddr.split('@')[1]).first();
  const spam = !!blocked || (!safe && ((/spf=(fail|softfail)/.test(ar) && !/dkim=pass/.test(ar)) || /^\s*yes/i.test(message.headers.get('x-spam-flag') || '')));
  const atts = (m.attachments || []).map(a => ({ name: a.filename || 'fayl', type: a.mimeType, content: a.content, cid: a.contentId ? a.contentId.replace(/[<>]/g, '') : null, inline: a.disposition === 'inline' }));
  const id = await storeMessage(env, u.id, spam ? 'spam' : 'inbox', {
    from_name: from.name, from_addr: fromAddr, to: addrList(m.to) || rcpt, cc: addrList(m.cc), reply_to: addrList(m.replyTo),
    subject: m.subject, text: m.text, html: m.html, atts, date: m.date ? Date.parse(m.date) || Date.now() : Date.now(),
    msgid: m.messageId, in_reply_to: m.inReplyTo, refs: m.references, raw, spam
  });
  if (!spam) {
    try { await applyRules(env, u.id, { id, from: (from.name || '') + ' ' + fromAddr, to: addrList(m.to) || rcpt, subject: m.subject, body: m.text || htmlToText(m.html) }); } catch (e) { console.log('rules', e); }
    try { await autoReply(env, u.id, fromAddr, m.subject, message.headers); } catch (e) { console.log('autoreply', e); }
    await pushNewMail(env, u.id, id);
  }
  return id;
}

// ---------------------------------------------------------------- şirkət ayarları və avtomatik imza kartı
async function getSettings(env) {
  const r = await env.DB.prepare("SELECT k,v FROM settings WHERE k IN ('company','address','phone_main','site','disclaimer','sig_on','logo')").all();
  const o = {}; for (const x of r.results) o[x.k] = x.v; return o;
}
// Hər məktubun altına: loqo + ad, vəzifə, telefon + şirkət məlumatı. E-poçt proqramlarında düzgün görünsün deyə cədvəl və inline stil
function sigCard(env, st, u) {
  if (st.sig_on !== '1') return { html: '', text: '' };
  const base = 'https://mail.' + low(env.DOMAIN);
  const line = (t, c, sz, w) => t ? '<div style="font-size:' + (sz || 13) + 'px;line-height:1.5;color:' + (c || '#4b5563') + ';' + (w ? 'font-weight:' + w + ';' : '') + '">' + t + '</div>' : '';
  const site = st.site ? String(st.site).replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  const right = line(esc(u.name || u.email), '#111827', 15, 600) + line(esc(u.title || '')) +
    '<div style="height:6px"></div>' +
    line(u.phone ? 'Tel: <a href="tel:' + esc(String(u.phone).replace(/[^+\d]/g, '')) + '" style="color:#111827;text-decoration:none">' + esc(u.phone) + '</a>' : '') +
    line('<a href="mailto:' + esc(u.email) + '" style="color:#111827;text-decoration:none">' + esc(u.email) + '</a>') +
    '<div style="height:6px"></div>' +
    line(esc(st.company || ''), '#111827', 13, 600) + line(esc(st.address || '')) +
    line(st.phone_main ? 'Ofis: ' + esc(st.phone_main) : '') +
    line(site ? '<a href="https://' + esc(site) + '" style="color:#9a6a12;text-decoration:none">' + esc(site) + '</a>' : '');
  const logo = +st.logo ? '<td style="padding:0 16px 0 0;vertical-align:top;width:96px"><img src="' + base + '/api/brand/logo?v=' + st.logo + '" width="96" height="96" alt="' + esc(st.company || '') + '" style="display:block;width:96px;height:96px;border:0;border-radius:8px"></td>' : '';
  const html = '<table cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;padding-top:14px;border-top:2px solid #c9a24a;font-family:Segoe UI,Arial,sans-serif"><tr>' + logo + '<td style="vertical-align:top">' + right + '</td></tr></table>';
  const text = ['--', u.name || u.email, u.title, u.phone ? 'Tel: ' + u.phone : '', u.email, st.company, st.address, st.phone_main ? 'Ofis: ' + st.phone_main : '', site].filter(Boolean).join('\n');
  return { html, text };
}

// ---------------------------------------------------------------- göndərmə
function textToHtml(t) { return '<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1f24">' + esc(t).replace(/\n/g, '<br>') + '</div>'; }
async function sendMail(env, me, b, ip) {
  const list = v => [...new Set(String(v || '').split(/[,;\n]+/).map(s => { const m = s.match(/<([^>]+)>/); return low(m ? m[1] : s); }).filter(Boolean))];
  const to = list(b.to), cc = list(b.cc), bcc = list(b.bcc), all = to.concat(cc, bcc);
  if (!to.length && !cc.length && !bcc.length) throw new Error('Alıcı yazılmayıb');
  const bad = all.find(a => !isAddr(a)); if (bad) throw new Error('Ünvan düzgün deyil: ' + bad);
  if (all.length > 50) throw new Error('Bir məktubda ən çox 50 alıcı ola bilər');
  // Gündəlik limit: hər qutu 300 məktub (sızma və ya spam halında qoruma)
  const sent = await env.DB.prepare('SELECT COALESCE(SUM(n),0) n FROM sendlog WHERE user_id=? AND at>?').bind(me.id, Date.now() - DAY).first();
  if (sent.n + all.length > 300) throw new Error('Gündəlik göndərmə limiti dolub (300 alıcı). Sabah yenidən cəhd edin');
  const subject = String(b.subject || '').slice(0, 500);
  // Formatlı mətn gəlibsə, HTML-dən düz mətn də çıxarılır
  const rich = b.html ? cleanHtml(b.html) : null;
  let text = String(b.text || '') || (rich ? htmlToText(rich) : '');
  const st = await getSettings(env);
  const disc = st.disclaimer;
  const meU = await env.DB.prepare('SELECT name,email,title,phone FROM users WHERE id=?').bind(me.id).first() || me;
  const card = b.no_card ? { html: '', text: '' } : sigCard(env, st, meU);
  // Qoşmalar: yenilər (base64) + yönləndirilən məktubun seçilmiş qoşmaları
  // 15.12: qoşma əvvəlcədən R2-yə yüklənibsə (key), oradan götürülür — göndərmə sorğusu kiçik və sürətli olur
  const files = [];
  for (const f of (Array.isArray(b.files) ? b.files : []).slice(0, 20)) {
    const name = String(f.name || 'fayl').replace(/[\r\n"\\/]/g, '_').slice(0, 150), type = /^[\w.+-]+\/[\w.+-]+$/.test(f.type || '') ? f.type : 'application/octet-stream';
    if (f.key && /^[A-Za-z0-9]{24}$/.test(String(f.key))) {
      const o = await env.R2.get('up/' + f.key);
      if (!o || (o.customMetadata || {}).user !== String(me.id)) throw new Error('Qoşma tapılmadı: ' + name + '. Faylı yenidən əlavə edin');
      files.push({ name, type, content: new Uint8Array(await o.arrayBuffer()) });
    } else files.push({ name, type, content: ub64(String(f.b64 || '').replace(/\s+/g, '')) });
  }
  if (b.fwd_id && Array.isArray(b.fwd_atts) && b.fwd_atts.length) {
    const om = await env.DB.prepare('SELECT atts FROM messages WHERE id=? AND user_id=?').bind(+b.fwd_id, me.id).first();
    if (om) for (const a of JSON.parse(om.atts || '[]')) if (b.fwd_atts.includes(a.name)) {
      const o = await env.R2.get(a.key); if (o) files.push({ name: a.name, type: a.type, content: new Uint8Array(await o.arrayBuffer()) });
    }
  }
  const total = files.reduce((n, f) => n + f.content.length, 0) + text.length;
  // Cloudflare limiti: base64 ilə birlikdə 25 MiB → xam fayllar üçün 18 MB
  if (total > 18 * 1048576) throw new Error('Məktub və qoşmalar cəmi 18 MB-dan çox ola bilməz. Böyük faylı link kimi göndərin');
  let orig = null;
  if (b.reply_id) orig = await env.DB.prepare('SELECT msgid,refs FROM messages WHERE id=? AND user_id=?').bind(+b.reply_id, me.id).first();
  let html = rich ? '<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1f24">' + rich + '</div>' : textToHtml(text);
  if (card.html) { text += '\n\n' + card.text; html += card.html; }
  if (disc && String(disc).trim()) { text += '\n\n' + disc; html += '<div style="margin-top:18px;padding-top:10px;border-top:1px solid #ddd;font-family:Segoe UI,Arial,sans-serif;font-size:12px;line-height:1.5;color:#6b7280">' + esc(disc).replace(/\n/g, '<br>') + '</div>'; }
  const fromObj = me.name ? { email: me.email, name: me.name } : me.email;
  const dom = low(env.DOMAIN);
  const ext = { to: to.filter(a => a.split('@')[1] !== dom), cc: cc.filter(a => a.split('@')[1] !== dom), bcc: bcc.filter(a => a.split('@')[1] !== dom) };
  let msgid = '<' + rid(16) + '@' + dom + '>';
  if (ext.to.length + ext.cc.length + ext.bcc.length) {
    const msg = { from: fromObj, subject: subject || '(mövzusuz)', text, html };
    if (ext.to.length) msg.to = ext.to; if (ext.cc.length) msg.cc = ext.cc; if (ext.bcc.length) msg.bcc = ext.bcc;
    // Diqqət: binding base64 mətnini açmır, ikinci dəfə kodlaşdırır (30.11.2026 yoxlandı) — ona görə ikili məzmun ötürülür
    if (files.length) msg.attachments = files.map(f => ({ filename: f.name, type: f.type, content: f.content, disposition: 'attachment' }));
    if (orig && orig.msgid) msg.headers = { 'In-Reply-To': orig.msgid, References: ((orig.refs || '') + ' ' + orig.msgid).trim().slice(-1900) };
    let res;
    try { res = await env.EMAIL.send(msg); }
    catch (e) {
      if (e.code === 'E_HEADER_NOT_ALLOWED' && msg.headers) { delete msg.headers; res = await env.EMAIL.send(msg); }
      else throw new Error(sendErr(e) + (e.code === 'E_RECIPIENT_SUPPRESSED' ? ': ' + ext.to.concat(ext.cc, ext.bcc).join(', ') + '. Bu ünvan əvvəllər məktub qəbul etməyib, ünvanı yoxlayın' : ''));
    }
    if (res && res.messageId) msgid = res.messageId.startsWith('<') ? res.messageId : '<' + res.messageId + '>';
  }
  // Eyni domendəki alıcılara birbaşa çatdırılma (xaricə çıxmadan)
  const local = all.filter(a => a.split('@')[1] === dom);
  for (const a of local) {
    let u = await env.DB.prepare('SELECT id,active,deleted_at FROM users WHERE email=?').bind(a).first();
    if (!u) u = await env.DB.prepare('SELECT u.id,u.active,u.deleted_at FROM aliases x JOIN users u ON u.id=x.user_id WHERE x.addr=?').bind(a).first();
    if (!u || !u.active || u.deleted_at) throw new Error(a + ' ünvanı bu domendə yoxdur');
    const lid = await storeMessage(env, u.id, 'inbox', { from_name: me.name, from_addr: me.email, to: to.join(', '), cc: cc.join(', '), subject, text, html, atts: files.map(f => ({ name: f.name, type: f.type, content: f.content })), msgid, in_reply_to: orig && orig.msgid });
    try { await applyRules(env, u.id, { id: lid, from: (me.name || '') + ' ' + me.email, to: to.join(', '), subject, body: text }); await autoReply(env, u.id, me.email, subject, null); } catch (e) { console.log('local rules', e); }
    await pushNewMail(env, u.id, lid);
  }
  const id = await storeMessage(env, me.id, 'sent', { from_name: me.name, from_addr: me.email, to: to.join(', '), cc: cc.join(', '), bcc: bcc.join(', '), subject, text, html, atts: files.map(f => ({ name: f.name, type: f.type, content: f.content })), msgid, in_reply_to: orig && orig.msgid, seen: 1 });
  await env.DB.prepare('INSERT INTO sendlog(user_id,at,n) VALUES(?,?,?)').bind(me.id, Date.now(), all.length).run();
  if (b.reply_id) await env.DB.prepare('UPDATE messages SET seen=1 WHERE id=? AND user_id=?').bind(+b.reply_id, me.id).run();
  if (b.draft_id) await env.DB.prepare("DELETE FROM messages WHERE id=? AND user_id=? AND folder='drafts'").bind(+b.draft_id, me.id).run();
  await audit(env, me.id, 'send', all.join(', ').slice(0, 300) + (files.length ? ' · ' + files.length + ' fayl' : ''), ip);
  return id;
}
function sendErr(e) {
  const c = e && e.code;
  return ({
    E_SENDER_DOMAIN_NOT_AVAILABLE: 'Domen hələ göndərmə üçün qoşulmayıb', E_SENDER_DOMAIN_NOT_CONFIGURED: 'Domen hələ göndərmə üçün qoşulmayıb', E_EMAIL_SENDING_NOT_READY: 'Domen qoşulur, bir az sonra yenidən cəhd edin',
    E_RECIPIENT_SUPPRESSED: 'Alıcı ünvan bloklanıb (əvvəl çatdırılmayıb)', E_RATE_LIMIT_EXCEEDED: 'Çox sürətli göndərmə, bir dəqiqə sonra yenidən cəhd edin', E_DAILY_LIMIT_EXCEEDED: 'Gündəlik göndərmə limiti dolub',
    E_CONTENT_TOO_LARGE: 'Məktub çox böyükdür', E_DELIVERY_FAILED: 'Alıcının serveri məktubu qəbul etmədi', E_VALIDATION_ERROR: 'Məktubda düzgün olmayan sahə var'
  })[c] || ('Göndərilmədi' + (e && e.message ? ': ' + String(e.message).slice(0, 160) : ''));
}

// ---------------------------------------------------------------- ehtiyat nüsxə və təmizlik (hər gecə)
async function nightly(env) {
  const now = Date.now(), day = new Date(now + 4 * 36e5).toISOString().slice(0, 10);
  // 1) Bazanın tam nüsxəsi (bütün cədvəllər, sətir-sətir JSON, gzip)
  const tables = ['users', 'aliases', 'messages', 'blocked', 'audit', 'settings', 'ufolders', 'labels', 'contacts', 'templates', 'rules', 'safe'];
  const parts = [];
  for (const t of tables) {
    let off = 0;
    for (;;) {
      const r = await env.DB.prepare('SELECT * FROM ' + t + ' ORDER BY rowid LIMIT 500 OFFSET ?').bind(off).all();
      for (const row of r.results) parts.push(JSON.stringify({ t, row }));
      if (r.results.length < 500) break; off += 500;
    }
  }
  const gz = new Response(new Blob([parts.join('\n')]).stream().pipeThrough(new CompressionStream('gzip')));
  const buf = await gz.arrayBuffer(), key = 'backup/' + day + '.jsonl.gz';
  await env.R2.put(key, buf, { httpMetadata: { contentType: 'application/gzip' } });
  await env.DB.prepare('INSERT OR REPLACE INTO backups(day,key,bytes,at) VALUES(?,?,?,?)').bind(day, key, buf.byteLength, now).run();
  try { let cur; do { const l = await env.R2.list({ prefix: 'up/', cursor: cur, limit: 1000 }); const old = l.objects.filter(o => now - new Date(o.uploaded).getTime() > 2 * DAY).map(o => o.key); if (old.length) await env.R2.delete(old); cur = l.truncated ? l.cursor : null; } while (cur); } catch (e) { console.log('att cleanup', e); }
  // Böyük fayl linkləri 30 gündən sonra silinir
  try { let cur; do { const l = await env.R2.list({ prefix: 'big/', cursor: cur, limit: 1000 }); const old = l.objects.filter(o => now - new Date(o.uploaded).getTime() > 30 * DAY).map(o => o.key); if (old.length) await env.R2.delete(old); cur = l.truncated ? l.cursor : null; } while (cur); } catch (e) { console.log('big cleanup', e); }
  // 90 gündən köhnə nüsxələr silinir
  const old = await env.DB.prepare('SELECT day,key FROM backups WHERE at<?').bind(now - 90 * DAY).all();
  for (const o of old.results) { await env.R2.delete(o.key); await env.DB.prepare('DELETE FROM backups WHERE day=?').bind(o.day).run(); }
  // 2) Zibil qutusunda 30 gündən çox qalan məktublar birdəfəlik silinir
  const tr = await env.DB.prepare("SELECT * FROM messages WHERE folder='trash' AND trashed_at<? LIMIT 500").bind(now - 30 * DAY).all();
  for (const m of tr.results) { await removeMessageFiles(env, m); await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(m.id).run(); }
  // 3) 30 gün əvvəl silinmiş qutular bütün məktubları ilə birlikdə silinir
  const du = await env.DB.prepare('SELECT id,email FROM users WHERE deleted_at<?').bind(now - 30 * DAY).all();
  for (const u of du.results) {
    for (;;) {
      const ms = await env.DB.prepare('SELECT * FROM messages WHERE user_id=? LIMIT 200').bind(u.id).all();
      if (!ms.results.length) break;
      for (const m of ms.results) { await removeMessageFiles(env, m); await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(m.id).run(); }
    }
    await env.R2.delete('avatar/' + u.id + '.webp');
    await env.DB.batch([env.DB.prepare('DELETE FROM aliases WHERE user_id=?').bind(u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id), env.DB.prepare('DELETE FROM users WHERE id=?').bind(u.id)]);
    await audit(env, null, 'mailbox_purged', u.email);
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires<?').bind(now),
    env.DB.prepare('DELETE FROM fails WHERE at<?').bind(now - DAY),
    env.DB.prepare('DELETE FROM sendlog WHERE at<?').bind(now - 2 * DAY),
    env.DB.prepare('DELETE FROM audit WHERE at<?').bind(now - 365 * DAY)
  ]);
}

// ---------------------------------------------------------------- API
const ROW = 'id,folder,from_name,from_addr,to_addr,subject,snippet,date,seen,starred,size,labels,snooze_until,send_at,CASE WHEN atts IS NOT NULL AND atts<>\'[]\' THEN 1 ELSE 0 END has_att';
const FOLDERS = ['inbox', 'sent', 'drafts', 'spam', 'trash'];

async function api(req, env, url, ctx) {
  const p = url.pathname.slice(4), M = req.method, ip = ipOf(req);
  // -------- Böyük fayl linki (14.12.2026): 18 MB-dan böyük qoşmalar R2-yə yüklənir, məktuba yükləmə linki gedir (30 gün)
  if (p === '/big' && M === 'PUT') {
    const bu = await auth(req, env); if (!bu) return err('Giriş tələb olunur', 401);
    const name = String(url.searchParams.get('name') || 'fayl').replace(/[\r\n"\\/]/g, '_').slice(0, 150) || 'fayl';
    const qt = url.searchParams.get('type') || '', type = /^[\w.+-]+\/[\w.+-]+$/.test(qt) ? qt : 'application/octet-stream';
    const len = +req.headers.get('content-length') || 0;
    if (!len) return err('Fayl boşdur');
    if (len > 95 * 1048576) return err('Bir fayl 95 MB-dan böyük ola bilməz');
    const cnt = await env.DB.prepare("SELECT COUNT(*) n FROM audit WHERE user_id=? AND action='big' AND at>?").bind(bu.id, Date.now() - DAY).first().catch(() => null);
    if (cnt && cnt.n >= 100) return err('Bu gün üçün böyük fayl limiti dolub');
    const id = rid(24).replace(/[^A-Za-z0-9]/g, 'x');
    const o = await env.R2.put('big/' + id, req.body, { httpMetadata: { contentType: type, contentDisposition: "attachment; filename*=UTF-8''" + encodeURIComponent(name) }, customMetadata: { user: String(bu.id), name } });
    await audit(env, bu.id, 'big', name + ' (' + o.size + ' bayt)', ip);
    return json({ ok: 1, url: 'https://mail.' + env.DOMAIN + '/api/big/' + id + '/' + encodeURIComponent(name), size: o.size, exp: Date.now() + 30 * DAY });
  }
  // 15.12: qoşma əlavə olunan kimi R2-yə yüklənir (up/<id>, müvəqqəti, 2 gün sonra silinir). DİQQƏT: att/ prefiksi məktubların daimi qoşmalarıdır — ona toxunma
  if (p === '/att' && M === 'PUT') {
    const au = await auth(req, env); if (!au) return err('Giriş tələb olunur', 401);
    const len = +req.headers.get('content-length') || 0;
    if (!len) return err('Fayl boşdur'); if (len > 25 * 1048576) return err('Fayl çox böyükdür');
    const id = rid(24).replace(/[^A-Za-z0-9]/g, 'x');
    await env.R2.put('up/' + id, req.body, { customMetadata: { user: String(au.id) } });
    return json({ ok: 1, key: id });
  }
  { const bm = p.match(/^\/big\/([A-Za-z0-9]{24})(?:\/.*)?$/);
    if (bm && (M === 'GET' || M === 'HEAD')) {
      const o = await env.R2.get('big/' + bm[1]);
      if (!o) return new Response('Fayl tapılmadı və ya müddəti bitib (30 gün).', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      const hm = o.httpMetadata || {};
      return new Response(M === 'HEAD' ? null : o.body, { headers: { 'content-type': hm.contentType || 'application/octet-stream', 'content-disposition': hm.contentDisposition || 'attachment', 'content-length': String(o.size), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
    } }
  let body = {};
  if (M === 'POST' || M === 'PATCH' || M === 'DELETE') { try { body = await req.json(); } catch (e) {} }

  if (p === '/config') {
    const st = await getSettings(env);
    return json({ domain: env.DOMAIN, brand: env.BRAND, company: st.company || '', logo: +st.logo || 0 });
  }
  // Şirkət loqosu: kənar poçtlarda (Gmail, Outlook) imzada görünsün deyə girişsiz verilir
  // Məktubun içinə yerləşdirilən şəkillər: təsadüfi açarla açıq (alıcının poçtunda görünsün deyə)
  if (/^\/pub\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(p) && M === 'GET') {
    const o = await env.R2.get('pub' + p.slice(4));
    if (!o) return err('Tapılmadı', 404);
    return new Response(o.body, { headers: { 'content-type': (o.httpMetadata && o.httpMetadata.contentType) || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (p === '/brand/logo' && M === 'GET') {
    const o = await env.R2.get('brand/logo');
    if (!o) return err('Loqo yoxdur', 404);
    return new Response(o.body, { headers: { 'content-type': (o.httpMetadata && o.httpMetadata.contentType) || 'image/png', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
  }

  if (p === '/login' && M === 'POST') {
    const email = low(body.email).includes('@') ? low(body.email) : low(body.email) + '@' + low(env.DOMAIN), pass = String(body.pass || '');
    if (await tooMany(env, [['e:' + email, 8], ['i:' + ip, 20]])) return err('Çox səhv cəhd. 15 dəqiqə sonra yenidən yoxlayın', 429);
    const u = await env.DB.prepare('SELECT * FROM users WHERE email=? AND deleted_at IS NULL').bind(email).first();
    if (!u || !u.active || !(await checkPw(pass, u.pass))) {
      await env.DB.batch([env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind('e:' + email, Date.now()), env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind('i:' + ip, Date.now())]);
      await audit(env, u && u.id, 'login_fail', email, ip);
      return err('E-poçt və ya şifrə səhvdir', 401);
    }
    if (u.totp_on) {
      // İki mərhələli giriş: şifrə düzdür, indi tətbiqdəki kod lazımdır
      if (!body.code) return json({ totp: 1 });
      if (!(await totpOk(u.totp_secret, body.code))) {
        await env.DB.batch([env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind('e:' + email, Date.now()), env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind('i:' + ip, Date.now())]);
        await audit(env, u.id, 'login_fail', 'səhv 2FA kodu', ip);
        return err('Təsdiq kodu səhvdir', 401);
      }
    }
    await audit(env, u.id, 'login', '', ip);
    return json({ ok: 1 }, 200, await newSession(env, u, req));
  }

  // Baş Ofis ilə parolsuz giriş: Baş Ofisin sessiya tokeni yoxlanır, yalnız aktiv Baş Ofis işçisi (iş yeri təyin olunmayan) buraxılır.
  // Qutu yoxdursa ilk girişdə avtomatik açılır (ünvan = Baş Ofis giriş e-poçtu).
  if (p === '/sso' && M === 'POST') {
    const tok = String(body.token || '');
    if (!tok || !env.SSO_URL || tok.length > 4000) return err('Giriş mümkün deyil', 400);
    if (await tooMany(env, [['s:' + ip, 40]])) return err('Çox cəhd. 15 dəqiqə sonra yenidən yoxlayın', 429);
    const H = { apikey: env.SSO_KEY, authorization: 'Bearer ' + tok };
    const bad = async why => { await env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind('s:' + ip, Date.now()).run(); return err(why, 403); };
    const r = await fetch(env.SSO_URL + '/auth/v1/user', { headers: H });
    if (!r.ok) return bad('Baş Ofis girişi təsdiqlənmədi. Baş Ofisə yenidən daxil olun');
    const su = await r.json();
    let email = low(su.email);
    // Baş Ofisə başqa e-poçtla girən işçi üçün uyğunluq: settings 'sso:<giriş e-poçtu>' → poçt ünvanı
    if (!email.endsWith('@' + low(env.DOMAIN))) { const mp = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind('sso:' + email).first(); email = mp ? low(mp.v) : ''; }
    if (!su.id || !email.endsWith('@' + low(env.DOMAIN))) return bad('Bu hesab üçün poçt nəzərdə tutulmayıb');
    const er = await fetch(env.SSO_URL + '/rest/v1/office_employees?select=id,full_name,active,location_id,phone,position_id&user_id=eq.' + encodeURIComponent(su.id) + '&limit=1', { headers: H });
    const emp = er.ok ? ((await er.json())[0] || null) : null;
    if (!emp || !emp.active || emp.location_id != null) return bad('Poçt yalnız Baş Ofis işçiləri üçündür');
    let u = await env.DB.prepare('SELECT * FROM users WHERE email=? AND deleted_at IS NULL').bind(email).first();
    if (u && !u.active) return bad('Poçt qutunuz söndürülüb');
    if (!u) {
      let title = '';
      if (emp.position_id) { try { const pr = await fetch(env.SSO_URL + '/rest/v1/office_positions?select=title&id=eq.' + emp.position_id + '&limit=1', { headers: H }); if (pr.ok) title = ((await pr.json())[0] || {}).title || ''; } catch (e) {} }
      await env.DB.prepare('INSERT INTO users(email,name,title,phone,pass,role,active,quota_mb,created,must_change) VALUES(?,?,?,?,NULL,?,1,5120,?,0)')
        .bind(email, String(emp.full_name || '').slice(0, 120), String(title).slice(0, 120), String(emp.phone || '').slice(0, 40) || null, 'user', Date.now()).run();
      u = await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
      await audit(env, u.id, 'user_create', 'Baş Ofis ilə avtomatik: ' + email, ip);
    }
    await audit(env, u.id, 'login', 'Baş Ofis ilə', ip);
    return json({ ok: 1 }, 200, await newSession(env, u, req));
  }
  // Şifrə təyini linki (admin yaradır, işçi özü şifrəsini qoyur)
  if (p === '/reset' && M === 'POST') {
    const tok = String(body.tok || ''), pass = String(body.pass || '');
    if (!tok) return err('Link düzgün deyil');
    const u = await env.DB.prepare('SELECT * FROM users WHERE reset_tok=? AND reset_exp>? AND deleted_at IS NULL').bind(await sha(tok), Date.now()).first();
    if (!u) return err('Linkin vaxtı bitib və ya istifadə olunub. Admindən yenisini istəyin');
    if (!pwOk(pass)) return err('Şifrə ən azı 8 simvol olmalıdır');
    await env.DB.prepare('UPDATE users SET pass=?,reset_tok=NULL,reset_exp=NULL,must_change=0,active=1 WHERE id=?').bind(await hashPw(pass), u.id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run();
    await audit(env, u.id, 'password_set', 'link ilə', ip);
    return json({ ok: 1, email: u.email }, 200, await newSession(env, u, req));
  }
  if (p === '/reset' && M === 'GET') {
    const u = await env.DB.prepare('SELECT email,name FROM users WHERE reset_tok=? AND reset_exp>? AND deleted_at IS NULL').bind(await sha(url.searchParams.get('tok') || ''), Date.now()).first();
    return u ? json({ email: u.email, name: u.name }) : err('Linkin vaxtı bitib və ya istifadə olunub', 404);
  }

  const me = await auth(req, env);
  if (!me) return err('Giriş tələb olunur', 401);
  const admin = me.role === 'admin';
  // 14.12: brauzerdə baş verən göndərmə xətalarını qeyd edir (səbəbi görmək üçün)
  if (p === '/clientlog' && M === 'POST') { await audit(env, me.id, 'client_err', String(body.msg || '').slice(0, 400) + ' · ' + String(req.headers.get('user-agent') || '').slice(0, 80), ip); return json({ ok: 1 }); }
  // Müvəqqəti şifrə ilə girən istifadəçi əvvəlcə öz şifrəsini qoymalıdır
  if (me.must_change && !((p === '/me' && M === 'GET') || p === '/password' || p === '/logout')) return err('Əvvəlcə öz şifrənizi təyin edin', 403);

  if (p === '/logout' && M === 'POST') {
    const m = (req.headers.get('cookie') || '').match(/hp_s=([A-Za-z0-9_-]+)/);
    if (m) await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(await sha(m[1])).run();
    return json({ ok: 1 }, 200, { 'set-cookie': 'hp_s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
  }
  if (p === '/me' && M === 'GET') return json({ me: { id: me.id, email: me.email, name: me.name, title: me.title, role: me.role, signature: me.signature || '', must_change: me.must_change ? 1 : 0, quota_mb: me.quota_mb, used_bytes: me.used_bytes, totp_on: me.totp_on ? 1 : 0, avatar: me.avatar || 0, phone: me.phone || '', prefs: (() => { try { return JSON.parse(me.prefs || '{}'); } catch (e) { return {}; } })() }, domain: env.DOMAIN, brand: env.BRAND });
  if (p === '/me' && M === 'POST') {
    await env.DB.prepare('UPDATE users SET name=?,signature=?,phone=? WHERE id=?').bind(String(body.name || me.name || '').slice(0, 120), String(body.signature || '').replace(/\r/g, '').slice(0, 2000), body.phone != null ? String(body.phone).slice(0, 40) : (me.phone || null), me.id).run();
    await audit(env, me.id, 'profile', '', ip);
    return json({ ok: 1 });
  }
  if (p === '/password' && M === 'POST') {
    const u = await env.DB.prepare('SELECT pass FROM users WHERE id=?').bind(me.id).first();
    if (!(await checkPw(String(body.old || ''), u.pass))) return err('Köhnə şifrə səhvdir');
    if (!pwOk(body.pass)) return err('Yeni şifrə ən azı 8 simvol olmalıdır');
    if (body.pass === String(body.old || '')) return err('Yeni şifrə köhnəsi ilə eyni ola bilməz');
    await env.DB.prepare('UPDATE users SET pass=?,must_change=0 WHERE id=?').bind(await hashPw(body.pass), me.id).run();
    // Digər cihazlardakı girişlər bağlanır
    const m = (req.headers.get('cookie') || '').match(/hp_s=([A-Za-z0-9_-]+)/);
    await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').bind(me.id, m ? await sha(m[1]) : '').run();
    await audit(env, me.id, 'password_change', '', ip);
    return json({ ok: 1 });
  }

  // Qovluqlar: oxunmamış sayları
  if (p === '/folders') {
    const r = await env.DB.prepare('SELECT folder, SUM(CASE WHEN seen=0 THEN 1 ELSE 0 END) unread, COUNT(*) n FROM messages WHERE user_id=? GROUP BY folder').bind(me.id).all();
    const st = await env.DB.prepare('SELECT COUNT(*) n FROM messages WHERE user_id=? AND starred=1 AND folder<>\'trash\'').bind(me.id).first();
    const u = await env.DB.prepare('SELECT used_bytes,quota_mb FROM users WHERE id=?').bind(me.id).first();
    const now = Date.now();
    const sn = await env.DB.prepare('SELECT COUNT(*) n FROM messages WHERE user_id=? AND snooze_until>?').bind(me.id, now).first();
    const uf = await env.DB.prepare('SELECT id,name FROM ufolders WHERE user_id=? ORDER BY name COLLATE NOCASE').bind(me.id).all();
    const lb = await env.DB.prepare('SELECT id,name,color FROM labels WHERE user_id=? ORDER BY name COLLATE NOCASE').bind(me.id).all();
    const li = await env.DB.prepare("SELECT MAX(id) id FROM messages WHERE user_id=? AND folder='inbox'").bind(me.id).first();
    // Ertələnmiş məktublar qovluq saylarına düşmür
    const hid = await env.DB.prepare('SELECT folder, SUM(CASE WHEN seen=0 THEN 1 ELSE 0 END) unread FROM messages WHERE user_id=? AND snooze_until>? GROUP BY folder').bind(me.id, now).all();
    const fl = r.results.map(x => { const h = hid.results.find(y => y.folder === x.folder); return h ? Object.assign({}, x, { unread: Math.max(0, x.unread - h.unread) }) : x; });
    return json({ folders: fl, starred: st.n, snoozed: sn.n, ufolders: uf.results, labels: lb.results, last_in: li.id || 0, used_bytes: u.used_bytes, quota_mb: u.quota_mb });
  }
  if (p === '/messages' && M === 'GET') {
    const sp = url.searchParams, f = sp.get('folder') || 'inbox', q = (sp.get('q') || '').trim(), off = Math.max(0, +sp.get('offset') || 0), now = Date.now();
    const like = v => '%' + String(v).replace(/[%_]/g, '') + '%';
    let sql = 'SELECT ' + ROW + ' FROM messages WHERE user_id=?', args = [me.id];
    const all = sp.get('scope') === 'all';
    if (all) sql += " AND folder NOT IN ('trash','spam','outbox')";
    else if (f === 'starred') sql += " AND starred=1 AND folder NOT IN ('trash','outbox')";
    else if (f === 'unread') sql += " AND seen=0 AND (folder IN ('inbox','archive') OR folder LIKE 'f%')";
    else if (f === 'snoozed') { sql += ' AND snooze_until>?'; args.push(now); }
    else if (/^l\d+$/.test(f)) { sql += " AND labels LIKE ? AND folder<>'trash'"; args.push('%,' + f.slice(1) + ',%'); }
    else if (await folderOk(env, me, f)) { sql += ' AND folder=?'; args.push(f); }
    else return err('Qovluq tapılmadı', 404);
    if (f !== 'snoozed') { sql += ' AND (snooze_until IS NULL OR snooze_until<=?)'; args.push(now); }
    if (sp.get('unread') === '1') sql += ' AND seen=0';
    if (sp.get('starred') === '1') sql += ' AND starred=1';
    if (sp.get('att') === '1') sql += " AND atts IS NOT NULL AND atts<>'[]'";
    if (sp.get('label')) { sql += ' AND labels LIKE ?'; args.push('%,' + (+sp.get('label')) + ',%'); }
    if (sp.get('from')) { sql += ' AND (from_addr LIKE ? OR from_name LIKE ?)'; args.push(like(sp.get('from')), like(sp.get('from'))); }
    if (sp.get('to')) { sql += ' AND (to_addr LIKE ? OR cc_addr LIKE ?)'; args.push(like(sp.get('to')), like(sp.get('to'))); }
    if (sp.get('subj')) { sql += ' AND subject LIKE ?'; args.push(like(sp.get('subj'))); }
    if (+sp.get('after')) { sql += ' AND date>=?'; args.push(+sp.get('after')); }
    if (+sp.get('before')) { sql += ' AND date<?'; args.push(+sp.get('before')); }
    if (q) { sql += " AND (subject LIKE ? OR from_addr LIKE ? OR from_name LIKE ? OR to_addr LIKE ? OR body_text LIKE ?)"; const l = like(q); args.push(l, l, l, l, l); }
    sql += ' ORDER BY ' + (f === 'outbox' ? 'send_at' : 'date') + (sp.get('sort') === 'old' ? ' ASC' : ' DESC') + ' LIMIT 60 OFFSET ?'; args.push(off);
    const r = await env.DB.prepare(sql).bind(...args).all();
    return json({ messages: r.results });
  }
  let mm = p.match(/^\/messages\/(\d+)$/);
  if (mm && M === 'GET') {
    const m = await env.DB.prepare('SELECT * FROM messages WHERE id=? AND user_id=?').bind(+mm[1], me.id).first();
    if (!m) return err('Məktub tapılmadı', 404);
    if (!m.seen) await env.DB.prepare('UPDATE messages SET seen=1 WHERE id=?').bind(m.id).run();
    let html = null;
    if (m.has_html) { const o = await env.R2.get('html/' + m.id + '.html'); if (o) html = await o.text(); }
    const atts = JSON.parse(m.atts || '[]').map((a, i) => ({ i, name: a.name, type: a.type, size: a.size, cid: a.cid, inline: a.inline }));
    delete m.raw_key; delete m.out_key; m.atts = atts; m.html = html;
    return json({ message: m });
  }
  if (mm && M === 'POST') return json(await act(env, me, [+mm[1]], body, ip));
  if (p === '/messages/bulk' && M === 'POST') return json(await act(env, me, (body.ids || []).map(Number).slice(0, 500), body, ip));
  mm = p.match(/^\/messages\/(\d+)\/att\/(\d+)$/);
  if (mm) {
    const m = await env.DB.prepare('SELECT atts FROM messages WHERE id=? AND user_id=?').bind(+mm[1], me.id).first();
    const a = m && JSON.parse(m.atts || '[]')[+mm[2]];
    if (!a) return err('Fayl tapılmadı', 404);
    const o = await env.R2.get(a.key); if (!o) return err('Fayl tapılmadı', 404);
    const dl = url.searchParams.get('dl') === '1';
    return new Response(o.body, { headers: { 'content-type': a.type || 'application/octet-stream', 'content-disposition': (dl ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(a.name), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" } });
  }
  mm = p.match(/^\/messages\/(\d+)\/raw$/);
  if (mm) {
    const m = await env.DB.prepare('SELECT raw_key,subject FROM messages WHERE id=? AND user_id=?').bind(+mm[1], me.id).first();
    const o = m && m.raw_key && await env.R2.get(m.raw_key);
    if (!o) return err('Xam məktub yoxdur', 404);
    return new Response(o.body, { headers: { 'content-type': 'message/rfc822', 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent((m.subject || 'mektub').slice(0, 60) + '.eml') } });
  }

  if (p === '/send' && M === 'POST') {
    if (+body.send_at > Date.now() + 60000) {
      // Planlı göndərmə: məzmun R2-də saxlanılır, hər dəqiqə yoxlanılır
      const list = v => String(v || '').split(/[,;\n]+/).map(s => { const m = s.match(/<([^>]+)>/); return low(m ? m[1] : s); }).filter(Boolean);
      const all = list(body.to).concat(list(body.cc), list(body.bcc));
      if (!all.length) return err('Alıcı yazılmayıb');
      const bad = all.find(a => !isAddr(a)); if (bad) return err('Ünvan düzgün deyil: ' + bad);
      if (+body.send_at > Date.now() + 365 * DAY) return err('Ən çox 1 il sonraya planlaşdırmaq olar');
      const key = 'out/' + me.id + '/' + Date.now().toString(36) + rid(6) + '.json', b = Object.assign({}, body); delete b.send_at;
      await env.R2.put(key, JSON.stringify(b), { httpMetadata: { contentType: 'application/json' } });
      const txt = String(body.text || '') || htmlToText(body.html || '');
      if (body.draft_id) await env.DB.prepare("DELETE FROM messages WHERE id=? AND user_id=? AND folder='drafts'").bind(+body.draft_id, me.id).run();
      const r = await env.DB.prepare("INSERT INTO messages(user_id,folder,from_name,from_addr,to_addr,cc_addr,bcc_addr,subject,snippet,body_text,atts,size,date,seen,send_at,out_key) VALUES(?,'outbox',?,?,?,?,?,?,?,?,'[]',0,?,1,?,?)")
        .bind(me.id, me.name, me.email, String(body.to || '').slice(0, 2000), String(body.cc || '').slice(0, 2000), String(body.bcc || '').slice(0, 2000), String(body.subject || '').slice(0, 500), snip(txt), txt.slice(0, 300000), Date.now(), +body.send_at, key).run();
      await audit(env, me.id, 'send_planned', all.join(', ').slice(0, 200) + ' · ' + new Date(+body.send_at + 4 * 36e5).toISOString().slice(0, 16).replace('T', ' '), ip);
      return json({ ok: 1, id: r.meta.last_row_id, planned: 1 });
    }
    try { const id = await sendMail(env, me, body, ip); return json({ ok: 1, id }); }
    catch (e) { return err(e.message || String(e)); }
  }
  // Qaralama: saxla / yenilə
  if (p === '/drafts' && M === 'POST') {
    const dh = body.html ? cleanHtml(body.html) : null;
    const f = { to: String(body.to || '').slice(0, 2000), cc: String(body.cc || '').slice(0, 2000), bcc: String(body.bcc || '').slice(0, 2000), subject: String(body.subject || '').slice(0, 500), text: String(body.text || (dh ? htmlToText(dh) : '')).slice(0, 300000) };
    if (body.id) {
      await env.DB.prepare("UPDATE messages SET to_addr=?,cc_addr=?,bcc_addr=?,subject=?,body_text=?,snippet=?,draft_html=?,date=? WHERE id=? AND user_id=? AND folder='drafts'").bind(f.to, f.cc, f.bcc, f.subject, f.text, snip(f.text), dh, Date.now(), +body.id, me.id).run();
      return json({ ok: 1, id: +body.id });
    }
    const r = await env.DB.prepare("INSERT INTO messages(user_id,folder,from_name,from_addr,to_addr,cc_addr,bcc_addr,subject,snippet,body_text,draft_html,atts,size,date,seen) VALUES(?,'drafts',?,?,?,?,?,?,?,?,?,'[]',?,?,1)")
      .bind(me.id, me.name, me.email, f.to, f.cc, f.bcc, f.subject, snip(f.text), f.text, dh, f.text.length, Date.now()).run();
    return json({ ok: 1, id: r.meta.last_row_id });
  }
  // Ünvan təklifləri
  if (p === '/contacts') {
    const a = await env.DB.prepare("SELECT from_addr e, MAX(from_name) n, COUNT(*) c FROM messages WHERE user_id=? AND folder IN ('inbox','sent') AND from_addr<>? GROUP BY from_addr ORDER BY c DESC LIMIT 300").bind(me.id, me.email).all();
    const s = await env.DB.prepare("SELECT to_addr t FROM messages WHERE user_id=? AND folder='sent' ORDER BY date DESC LIMIT 300").bind(me.id).all();
    const u = await env.DB.prepare('SELECT email e, name n FROM users WHERE active=1 AND deleted_at IS NULL').all();
    const map = new Map();
    for (const r of u.results) map.set(r.e, { e: r.e, n: r.n || '', c: 1 });
    for (const r of a.results) map.set(r.e, { e: r.e, n: r.n || (map.get(r.e) || {}).n || '', c: r.c + ((map.get(r.e) || {}).c || 0) });
    for (const r of s.results) for (const x of String(r.t || '').split(/,\s*/)) { const e = low(x); if (!isAddr(e)) continue; const o = map.get(e) || { e, n: '', c: 0 }; o.c += 2; map.set(e, o); }
    const ab = await env.DB.prepare('SELECT email e,name n,grp FROM contacts WHERE user_id=?').bind(me.id).all();
    const groups = {};
    for (const r of ab.results) { const o = map.get(r.e) || { e: r.e, n: '', c: 0 }; o.n = r.n || o.n; o.c += 5; map.set(r.e, o); if (r.grp) for (const g of String(r.grp).split(',').map(x => x.trim()).filter(Boolean)) (groups[g] = groups[g] || []).push(r.e); }
    groups['Bütün əməkdaşlar'] = u.results.map(r => r.e).filter(e => e !== me.email);
    map.delete(me.email);
    return json({ groups, contacts: [...map.values()].filter(x => !/no-?reply|mailer-daemon/i.test(x.e)).sort((x, y) => y.c - x.c).slice(0, 400) });
  }
  if (p === '/block' && M === 'POST') {
    const a = low(body.addr); if (!a || a.length > 200) return err('Ünvan boşdur');
    if (body.off) await env.DB.prepare('DELETE FROM blocked WHERE user_id=? AND addr=?').bind(me.id, a).run();
    else await env.DB.prepare('INSERT OR IGNORE INTO blocked(user_id,addr) VALUES(?,?)').bind(me.id, a).run();
    return json({ ok: 1 });
  }
  if (p === '/block' && M === 'GET') return json({ list: (await env.DB.prepare('SELECT addr FROM blocked WHERE user_id=? ORDER BY addr').bind(me.id).all()).results.map(r => r.addr) });

  const r2 = await api2(req, env, url, ctx, me, body, ip, p, M);
  if (r2) return r2;

  // ------------------------------------------------ admin
  if (p.startsWith('/admin')) {
    if (!admin) return err('İcazə yoxdur', 403);
    if (p === '/admin/users' && M === 'GET') {
      const r = await env.DB.prepare('SELECT u.id,u.email,u.name,u.title,u.phone,u.role,u.active,u.avatar,u.quota_mb,u.used_bytes,u.created,u.last_login,u.deleted_at,(u.reset_exp>?) pending,(SELECT COUNT(*) FROM messages m WHERE m.user_id=u.id) msgs,(SELECT GROUP_CONCAT(addr, \', \') FROM aliases a WHERE a.user_id=u.id) aliases FROM users u ORDER BY u.deleted_at IS NOT NULL, u.email').bind(Date.now()).all();
      const s = await env.DB.prepare('SELECT COALESCE(SUM(n),0) n FROM sendlog WHERE at>?').bind(Date.now() - DAY).first();
      const bk = await env.DB.prepare('SELECT day,bytes,at FROM backups ORDER BY day DESC LIMIT 14').all();
      return json({ users: r.results, sent24: s.n, backups: bk.results, domain: env.DOMAIN });
    }
    if (p === '/admin/users' && M === 'POST') {
      const local = low(body.local).replace(/@.*/, '');
      if (!/^[a-z0-9]([a-z0-9._-]{0,40}[a-z0-9])?$/.test(local)) return err('Ünvan yalnız latın hərfləri, rəqəm, nöqtə, «-» və «_» ola bilər');
      const email = local + '@' + low(env.DOMAIN);
      if (await env.DB.prepare('SELECT 1 FROM users WHERE email=? UNION SELECT 1 FROM aliases WHERE addr=?').bind(email, email).first()) return err('Bu ünvan artıq var');
      const quota = Math.min(51200, Math.max(256, +body.quota_mb || 5120));
      const tok = rid(32), now = Date.now();
      // Admin şifrəni özü verirsə, bu müvəqqətidir: ən azı 6 simvol, ilk girişdə dəyişmək məcburidir
      if (body.pass && !tmpOk(body.pass)) return err('Müvəqqəti şifrə ən azı 6 simvol olmalıdır');
      const pass = body.pass ? await hashPw(body.pass) : null;
      await env.DB.prepare('INSERT INTO users(email,name,title,phone,pass,role,active,quota_mb,created,reset_tok,reset_exp,must_change) VALUES(?,?,?,?,?,?,1,?,?,?,?,?)')
        .bind(email, String(body.name || '').slice(0, 120), String(body.title || '').slice(0, 120), String(body.phone || '').slice(0, 40) || null, pass, body.role === 'admin' ? 'admin' : 'user', quota, now, pass ? null : await sha(tok), pass ? null : now + 7 * DAY, pass ? 1 : 0).run();
      await audit(env, me.id, 'mailbox_create', email, ip);
      return json({ ok: 1, email, link: pass ? null : url.origin + '/?sifre=' + tok });
    }
    mm = p.match(/^\/admin\/users\/(\d+)$/);
    if (mm && M === 'POST') {
      const id = +mm[1], u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
      if (!u) return err('Tapılmadı', 404);
      if (body.reset) {
        const tok = rid(32);
        await env.DB.prepare('UPDATE users SET reset_tok=?,reset_exp=? WHERE id=?').bind(await sha(tok), Date.now() + 7 * DAY, id).run();
        await audit(env, me.id, 'reset_link', u.email, ip);
        return json({ ok: 1, link: url.origin + '/?sifre=' + tok });
      }
      if (body.restore) { await env.DB.prepare('UPDATE users SET deleted_at=NULL,active=1 WHERE id=?').bind(id).run(); await audit(env, me.id, 'mailbox_restore', u.email, ip); return json({ ok: 1 }); }
      if (id === me.id && (body.active === 0 || body.role === 'user')) return err('Öz admin hesabınızı söndürə və ya rolunu dəyişə bilməzsiniz');
      const f = {
        name: body.name != null ? String(body.name).slice(0, 120) : u.name, title: body.title != null ? String(body.title).slice(0, 120) : u.title,
        phone: body.phone != null ? String(body.phone).slice(0, 40) : u.phone,
        quota_mb: body.quota_mb ? Math.min(51200, Math.max(256, +body.quota_mb)) : u.quota_mb, active: body.active != null ? (body.active ? 1 : 0) : u.active, role: body.role === 'admin' || body.role === 'user' ? body.role : u.role
      };
      await env.DB.prepare('UPDATE users SET name=?,title=?,phone=?,quota_mb=?,active=?,role=? WHERE id=?').bind(f.name, f.title, f.phone, f.quota_mb, f.active, f.role, id).run();
      if (!f.active) await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
      await audit(env, me.id, 'mailbox_edit', u.email + (f.active !== u.active ? (f.active ? ' · açıldı' : ' · söndürüldü') : ''), ip);
      return json({ ok: 1 });
    }
    if (mm && M === 'DELETE') {
      const id = +mm[1]; if (id === me.id) return err('Öz hesabınızı silə bilməzsiniz');
      const u = await env.DB.prepare('SELECT email FROM users WHERE id=?').bind(id).first(); if (!u) return err('Tapılmadı', 404);
      await env.DB.prepare('UPDATE users SET deleted_at=?,active=0 WHERE id=?').bind(Date.now(), id).run();
      await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
      await audit(env, me.id, 'mailbox_delete', u.email + ' · 30 gün ərzində bərpa oluna bilər', ip);
      return json({ ok: 1 });
    }
    if (p === '/admin/aliases' && M === 'POST') {
      const local = low(body.local).replace(/@.*/, ''), email = local + '@' + low(env.DOMAIN);
      if (body.remove) { await env.DB.prepare('DELETE FROM aliases WHERE addr=?').bind(email).run(); await audit(env, me.id, 'alias_remove', email, ip); return json({ ok: 1 }); }
      if (!/^[a-z0-9]([a-z0-9._-]{0,40}[a-z0-9])?$/.test(local)) return err('Ünvan düzgün deyil');
      if (await env.DB.prepare('SELECT 1 FROM users WHERE email=? UNION SELECT 1 FROM aliases WHERE addr=?').bind(email, email).first()) return err('Bu ünvan artıq var');
      await env.DB.prepare('INSERT INTO aliases(addr,user_id,created) VALUES(?,?,?)').bind(email, +body.user_id, Date.now()).run();
      await audit(env, me.id, 'alias_add', email + ' → ' + body.user_id, ip);
      return json({ ok: 1 });
    }
    if (p === '/admin/audit') {
      const q = (url.searchParams.get('q') || '').trim(), off = Math.max(0, +url.searchParams.get('offset') || 0);
      const r = await env.DB.prepare("SELECT a.action,a.detail,a.ip,a.at,u.email FROM audit a LEFT JOIN users u ON u.id=a.user_id" + (q ? ' WHERE a.detail LIKE ? OR u.email LIKE ? OR a.action LIKE ?' : '') + ' ORDER BY a.id DESC LIMIT 100 OFFSET ?')
        .bind(...(q ? ['%' + q + '%', '%' + q + '%', '%' + q + '%', off] : [off])).all();
      return json({ list: r.results });
    }
    mm = p.match(/^\/admin\/backups\/(\d{4}-\d\d-\d\d)$/);
    if (mm) {
      const b = await env.DB.prepare('SELECT key FROM backups WHERE day=?').bind(mm[1]).first();
      const o = b && await env.R2.get(b.key); if (!o) return err('Tapılmadı', 404);
      await audit(env, me.id, 'backup_download', mm[1], ip);
      return new Response(o.body, { headers: { 'content-type': 'application/gzip', 'content-disposition': 'attachment; filename="poct-' + mm[1] + '.jsonl.gz"' } });
    }
    if (p === '/admin/backup-now' && M === 'POST') { ctx.waitUntil(nightly(env)); await audit(env, me.id, 'backup_now', '', ip); return json({ ok: 1 }); }
  }
  return err('Tapılmadı', 404);
}

// Məktub əməliyyatları: oxundu, ulduz, köçür, zibilə at, bərpa, həmişəlik sil
async function act(env, me, ids, b, ip) {
  if (!ids.length) return { ok: 1 };
  const ph = ids.map(() => '?').join(',');
  if (b.move && /^f\d+$/.test(b.move)) b._ok = await folderOk(env, me, b.move);
  if (b.label_add) { b.label_add = +b.label_add; b._lok = !!(await env.DB.prepare('SELECT 1 FROM labels WHERE id=? AND user_id=?').bind(b.label_add, me.id).first()); }
  const rows = (await env.DB.prepare('SELECT * FROM messages WHERE user_id=? AND id IN (' + ph + ')').bind(me.id, ...ids).all()).results;
  const st = [];
  for (const m of rows) {
    if (b.seen != null) st.push(env.DB.prepare('UPDATE messages SET seen=? WHERE id=?').bind(b.seen ? 1 : 0, m.id));
    if (b.starred != null) st.push(env.DB.prepare('UPDATE messages SET starred=? WHERE id=?').bind(b.starred ? 1 : 0, m.id));
    if (b.move === 'trash' && m.folder !== 'trash') st.push(env.DB.prepare("UPDATE messages SET prev_folder=folder,folder='trash',trashed_at=? WHERE id=?").bind(Date.now(), m.id));
    else if (b.move === 'restore' && m.folder === 'trash') st.push(env.DB.prepare("UPDATE messages SET folder=COALESCE(prev_folder,'inbox'),prev_folder=NULL,trashed_at=NULL WHERE id=?").bind(m.id));
    else if (b.move === 'spam' && m.folder !== 'spam') st.push(env.DB.prepare("UPDATE messages SET prev_folder=folder,folder='spam' WHERE id=?").bind(m.id));
    else if (b.move === 'inbox') st.push(env.DB.prepare("UPDATE messages SET folder='inbox',prev_folder=NULL,trashed_at=NULL,spam=0,snooze_until=NULL WHERE id=?").bind(m.id));
    else if (b.move === 'archive' && m.folder !== 'archive') st.push(env.DB.prepare("UPDATE messages SET prev_folder=folder,folder='archive',trashed_at=NULL WHERE id=?").bind(m.id));
    else if (b.move && /^f\d+$/.test(b.move) && b._ok) st.push(env.DB.prepare('UPDATE messages SET prev_folder=folder,folder=?,trashed_at=NULL WHERE id=?').bind(b.move, m.id));
    if (b.label_add && b._lok) st.push(env.DB.prepare("UPDATE messages SET labels=COALESCE(labels,',')||? WHERE id=? AND COALESCE(labels,'') NOT LIKE ?").bind(b.label_add + ',', m.id, '%,' + b.label_add + ',%'));
    if (b.label_del) st.push(env.DB.prepare('UPDATE messages SET labels=REPLACE(labels,?,\',\') WHERE id=?').bind(',' + (+b.label_del) + ',', m.id));
    if (b.snooze != null) st.push(env.DB.prepare('UPDATE messages SET snooze_until=?,seen=0 WHERE id=?').bind(+b.snooze > Date.now() ? +b.snooze : null, m.id));
  }
  if (b.move === 'purge') {
    for (const m of rows) if (m.folder === 'trash' || m.folder === 'drafts') { await removeMessageFiles(env, m); st.push(env.DB.prepare('DELETE FROM messages WHERE id=?').bind(m.id)); }
  }
  if (st.length) await env.DB.batch(st);
  if (b.move) await audit(env, me.id, 'move_' + b.move, rows.length + ' məktub' + (rows.length === 1 ? ': ' + (rows[0].subject || '').slice(0, 80) : ''), ip);
  return { ok: 1, n: rows.length };
}


// ================================================================ Odeo Mail 2.0 — əlavə funksiyalar
// Qovluq adları: sistem qovluqları + istifadəçi qovluğu «f<ID>»
const SYS = ['inbox', 'sent', 'drafts', 'spam', 'trash', 'archive', 'outbox'];
async function folderOk(env, me, f) {
  if (SYS.includes(f)) return true;
  const m = /^f(\d+)$/.exec(f || ''); if (!m) return false;
  return !!(await env.DB.prepare('SELECT 1 FROM ufolders WHERE id=? AND user_id=?').bind(+m[1], me.id).first());
}
const PREF_KEYS = { theme: ['auto', 'light', 'dark'], accent: ['odeo', 'blue', 'clay', 'plum', 'graphite', 'teal', 'wine', 'gold'], density: ['compact', 'normal', 'cozy'], pane: ['right', 'off'], preview: [0, 1, 2], sort: ['new', 'old'] };
function cleanPrefs(o) {
  const p = {}; o = o || {};
  for (const k in PREF_KEYS) if (PREF_KEYS[k].includes(o[k])) p[k] = o[k];
  if (o.fz != null) p.fz = Math.min(1.4, Math.max(0.85, Math.round(+o.fz * 100) / 100 || 1));
  for (const k of ['avatars', 'notify', 'sound', 'conv', 'extbanner', 'groupdates', 'sig_on', 'contrast', 'spell'])
    if (o[k] != null) p[k] = o[k] ? 1 : 0;
  if (o.undo != null) p.undo = [0, 5, 10, 20, 30].includes(+o.undo) ? +o.undo : 5;
  return p;
}
// Formatlı mətn (redaktordan) üçün sadə təmizləmə
function cleanHtml(h) {
  return String(h || '').slice(0, 400000)
    .replace(/<(script|style|iframe|object|embed|form|textarea|select|template|noscript|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|style|iframe|frame|object|embed|form|input|button|textarea|select|link|meta|base|template|noscript|svg|math)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action|background)\s*=\s*("|')\s*(javascript|vbscript|data:text)[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*(javascript|vbscript):[^\s>]*/gi, '$1="#"');
}
const normSubj = s => String(s || '').replace(/^\s*((re|fwd?|aw|wg|отв|пересл)\s*(\[\d+\])?\s*:\s*)+/i, '').trim().toLowerCase();

// ---- TOTP (iki mərhələli giriş) — RFC 6238, Google Authenticator ilə uyğun
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(u8) { let bits = 0, val = 0, out = ''; for (const b of u8) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; }
function b32dec(s) { s = String(s).replace(/=+$/, '').toUpperCase(); let bits = 0, val = 0; const out = []; for (const c of s) { const i = B32.indexOf(c); if (i < 0) continue; val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); }
async function totpAt(secret, step) {
  const key = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new ArrayBuffer(8); new DataView(msg).setUint32(4, step);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg)), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
async function totpOk(secret, code) {
  code = String(code || '').replace(/\D/g, ''); if (code.length !== 6 || !secret) return false;
  const s = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) if (await totpAt(secret, s + d) === code) return true;
  return false;
}

// ---- Gələn məktuba qaydalar, etibarlı göndərən, avtocavab
async function applyRules(env, uid, msg) {
  // msg: { id, from, to, subject, body }
  const rs = (await env.DB.prepare('SELECT * FROM rules WHERE user_id=? AND on_=1 ORDER BY id').bind(uid).all()).results;
  const st = [];
  for (const r of rs) {
    const hay = String(msg[r.field] || '').toLowerCase(), v = String(r.value || '').toLowerCase();
    if (!v) continue;
    const hit = r.op === 'equals' ? hay === v : r.op === 'starts' ? hay.startsWith(v) : r.op === 'not' ? !hay.includes(v) : hay.includes(v);
    if (!hit) continue;
    if (r.action === 'move' && r.arg) st.push(env.DB.prepare('UPDATE messages SET folder=? WHERE id=?').bind(r.arg, msg.id));
    if (r.action === 'archive') st.push(env.DB.prepare("UPDATE messages SET folder='archive' WHERE id=?").bind(msg.id));
    if (r.action === 'label' && r.arg) st.push(env.DB.prepare("UPDATE messages SET labels=COALESCE(labels,',')||? WHERE id=? AND COALESCE(labels,'') NOT LIKE ?").bind(r.arg + ',', msg.id, '%,' + r.arg + ',%'));
    if (r.action === 'read') st.push(env.DB.prepare('UPDATE messages SET seen=1 WHERE id=?').bind(msg.id));
    if (r.action === 'star') st.push(env.DB.prepare('UPDATE messages SET starred=1 WHERE id=?').bind(msg.id));
    if (r.action === 'trash') st.push(env.DB.prepare("UPDATE messages SET prev_folder=folder,folder='trash',trashed_at=? WHERE id=?").bind(Date.now(), msg.id));
  }
  if (st.length) await env.DB.batch(st);
}
async function autoReply(env, uid, fromAddr, subject, headers) {
  const u = await env.DB.prepare('SELECT email,name,autoreply FROM users WHERE id=?').bind(uid).first();
  let ar; try { ar = JSON.parse(u.autoreply || 'null'); } catch (e) { ar = null; }
  if (!ar || !ar.on) return;
  const now = Date.now();
  if (ar.from && now < ar.from) return; if (ar.to && now > ar.to + DAY) return;
  if (!isAddr(fromAddr) || /no-?reply|mailer-daemon|postmaster|bounce/i.test(fromAddr) || fromAddr === u.email) return;
  if (headers && (/auto-/i.test(headers.get('auto-submitted') || '') || /bulk|list|junk/i.test(headers.get('precedence') || '') || headers.get('list-id'))) return;
  const dom = low(env.DOMAIN), internal = fromAddr.split('@')[1] === dom;
  if (ar.internal && !internal) return;
  const last = await env.DB.prepare('SELECT at FROM ar_log WHERE user_id=? AND addr=?').bind(uid, fromAddr).first();
  if (last && now - last.at < 4 * DAY) return;
  await env.DB.prepare('INSERT OR REPLACE INTO ar_log(user_id,addr,at) VALUES(?,?,?)').bind(uid, fromAddr, now).run();
  const text = String(ar.text || 'Hazırda əlçatan deyiləm, qayıdan kimi cavab verəcəyəm.').slice(0, 5000);
  const subj = String(ar.subject || 'Avtomatik cavab') + (subject ? ': ' + String(subject).slice(0, 150) : '');
  if (internal) {
    const t = await env.DB.prepare('SELECT id FROM users WHERE email=? AND active=1 AND deleted_at IS NULL').bind(fromAddr).first();
    if (t) await storeMessage(env, t.id, 'inbox', { from_name: u.name, from_addr: u.email, to: fromAddr, subject: subj, text, html: textToHtml(text) });
    return;
  }
  const msg = { from: u.name ? { email: u.email, name: u.name } : u.email, to: fromAddr, subject: subj, text, html: textToHtml(text), headers: { 'Auto-Submitted': 'auto-replied' } };
  try { await env.EMAIL.send(msg); } catch (e) { if (e.code === 'E_HEADER_NOT_ALLOWED') { delete msg.headers; try { await env.EMAIL.send(msg); } catch (e2) {} } }
}

// ---- Planlaşdırılmış göndərmə (hər dəqiqə yoxlanır)
async function dueSends(env) {
  const due = (await env.DB.prepare("SELECT m.id,m.user_id,m.out_key,u.email,u.name,u.signature,u.role FROM messages m JOIN users u ON u.id=m.user_id WHERE m.folder='outbox' AND m.send_at<=? AND u.active=1 LIMIT 20").bind(Date.now()).all()).results;
  for (const d of due) {
    const o = await env.R2.get(d.out_key); let b = null;
    try { b = o ? JSON.parse(await o.text()) : null; } catch (e) {}
    try {
      if (!b) throw new Error('Məzmun tapılmadı');
      await sendMail(env, { id: d.user_id, email: d.email, name: d.name }, b, 'plan');
      await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(d.id).run();
      await env.R2.delete(d.out_key);
    } catch (e) {
      await env.DB.prepare("UPDATE messages SET folder='drafts',send_at=NULL,snippet=? WHERE id=?").bind(('Planlı göndərmə alınmadı: ' + (e.message || e)).slice(0, 180), d.id).run();
      await audit(env, d.user_id, 'send_fail', String(e.message || e).slice(0, 200), 'plan');
    }
  }
}

async function api2(req, env, url, ctx, me, body, ip, p, M) {
  const admin = me.role === 'admin', now = Date.now();
  let mm;
  // -------- Məktuba şəkil yerləşdirmək (redaktordan)
  if (p === '/pub' && M === 'POST') {
    const m = /^data:image\/(png|jpeg|webp|gif);base64,(.+)$/.exec(String(body.data || ''));
    if (!m) return err('Şəkil PNG, JPG, WebP və ya GIF olmalıdır');
    const bin = ub64(m[2]); if (bin.length > 3 * 1048576) return err('Şəkil 3 MB-dan böyük ola bilməz');
    const day = await env.DB.prepare("SELECT COUNT(*) n FROM audit WHERE user_id=? AND action='pub' AND at>?").bind(me.id, now - 864e5).first().catch(() => null);
    if (day && day.n > 300) return err('Bu gün üçün şəkil limiti dolub');
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    const ext = { png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif' }[m[1]];
    await env.R2.put('pub/' + id + '.' + ext, bin, { httpMetadata: { contentType: 'image/' + m[1] }, customMetadata: { user: String(me.id) } });
    await audit(env, me.id, 'pub', id + '.' + ext + ' (' + bin.length + ' bayt)', ip);
    return json({ ok: 1, url: 'https://mail.' + env.DOMAIN + '/api/pub/' + id + '.' + ext });
  }
  // -------- Telefona push bildiriş
  if (p === '/push/key') return json({ key: env.VAPID_JWK ? vapidPublic(env) : null });
  if (p === '/push/sub' && M === 'POST') {
    const sb = body.sub || {}, k = sb.keys || {};
    if (!/^https:\/\/[^\s]{10,}$/.test(sb.endpoint || '') || !k.p256dh || !k.auth || sb.endpoint.length > 1000) return err('Abunə məlumatı səhvdir');
    await env.DB.prepare('INSERT INTO push_subs(user_id,endpoint,p256dh,auth,ua,created) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,ua=excluded.ua')
      .bind(me.id, sb.endpoint, k.p256dh, k.auth, String(req.headers.get('user-agent') || '').slice(0, 200), now).run();
    return json({ ok: 1 });
  }
  if (p === '/push/unsub' && M === 'POST') { await env.DB.prepare('DELETE FROM push_subs WHERE user_id=? AND endpoint=?').bind(me.id, String(body.endpoint || '')).run(); return json({ ok: 1 }); }
  if (p === '/push/test' && M === 'POST') {
    const n = await pushUser(env, me.id, { title: 'Odeo Mail', body: 'Bildirişlər işləyir. Yeni məktub gələndə burada görəcəksiniz', url: '/', tag: 'test' });
    return n ? json({ ok: 1, n }) : err('Bu hesabda bildiriş açılmış cihaz tapılmadı');
  }
  // -------- Fərdi ayarlar (görünüş və s.)
  if (p === '/prefs' && M === 'POST') {
    const u = await env.DB.prepare('SELECT prefs FROM users WHERE id=?').bind(me.id).first();
    let cur = {}; try { cur = JSON.parse(u.prefs || '{}'); } catch (e) {}
    const next = Object.assign(cur, cleanPrefs(body));
    await env.DB.prepare('UPDATE users SET prefs=? WHERE id=?').bind(JSON.stringify(next), me.id).run();
    return json({ ok: 1, prefs: next });
  }
  // -------- Profil şəkli: brauzer 256×256 WebP hazırlayır, burada yalnız saxlanılır
  if (p === '/avatar' && M === 'POST') {
    if (body.remove) { await env.R2.delete('avatar/' + me.id + '.webp'); await env.DB.prepare('UPDATE users SET avatar=NULL WHERE id=?').bind(me.id).run(); return json({ ok: 1 }); }
    const m = /^data:image\/(webp|jpeg|png);base64,(.+)$/.exec(String(body.data || ''));
    if (!m) return err('Şəkil formatı düzgün deyil');
    const bin = ub64(m[2]); if (bin.length > 400000) return err('Şəkil çox böyükdür');
    await env.R2.put('avatar/' + me.id + '.webp', bin, { httpMetadata: { contentType: 'image/' + m[1] } });
    await env.DB.prepare('UPDATE users SET avatar=? WHERE id=?').bind(now, me.id).run();
    await audit(env, me.id, 'avatar', '', ip);
    return json({ ok: 1, avatar: now });
  }
  // Şirkət daxilindəki şəkillərin siyahısı: ünvan → versiya
  if (p === '/avatars' && M === 'GET') {
    const r = await env.DB.prepare('SELECT email,avatar FROM users WHERE avatar IS NOT NULL AND active=1 AND deleted_at IS NULL').all();
    const o = {}; for (const x of r.results) o[x.email] = x.avatar; return json({ list: o });
  }
  mm = p.match(/^\/avatar\/([^/]+)$/);
  if (mm && M === 'GET') {
    const u = await env.DB.prepare('SELECT id,avatar FROM users WHERE email=? AND deleted_at IS NULL').bind(low(decodeURIComponent(mm[1]))).first();
    const o = u && u.avatar && await env.R2.get('avatar/' + u.id + '.webp');
    if (!o) return err('Şəkil yoxdur', 404);
    return new Response(o.body, { headers: { 'content-type': (o.httpMetadata && o.httpMetadata.contentType) || 'image/webp', 'cache-control': 'private, max-age=604800, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (p === '/signature-preview' && M === 'GET') {
    const u = await env.DB.prepare('SELECT name,email,title,phone FROM users WHERE id=?').bind(me.id).first();
    const st = await getSettings(env); return json({ html: sigCard(env, st, u).html, on: st.sig_on === '1', disclaimer: st.disclaimer || '' });
  }
  // -------- Öz qovluqlar
  if (p === '/ufolders' && M === 'POST') {
    const name = String(body.name || '').trim().slice(0, 60);
    if (body.remove) {
      const id = +body.remove;
      await env.DB.prepare("UPDATE messages SET folder='inbox' WHERE user_id=? AND folder=?").bind(me.id, 'f' + id).run();
      await env.DB.prepare('DELETE FROM ufolders WHERE id=? AND user_id=?').bind(id, me.id).run();
      await env.DB.prepare("DELETE FROM rules WHERE user_id=? AND action='move' AND arg=?").bind(me.id, 'f' + id).run();
      return json({ ok: 1 });
    }
    if (!name) return err('Qovluq adı boşdur');
    if (body.id) { await env.DB.prepare('UPDATE ufolders SET name=? WHERE id=? AND user_id=?').bind(name, +body.id, me.id).run(); return json({ ok: 1 }); }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM ufolders WHERE user_id=?').bind(me.id).first();
    if (n.n >= 50) return err('Ən çox 50 qovluq ola bilər');
    const r = await env.DB.prepare('INSERT INTO ufolders(user_id,name,created) VALUES(?,?,?)').bind(me.id, name, now).run();
    return json({ ok: 1, id: r.meta.last_row_id });
  }
  // -------- Etiketlər
  if (p === '/labels' && M === 'POST') {
    if (body.remove) {
      const id = +body.remove;
      await env.DB.prepare("UPDATE messages SET labels=REPLACE(labels, ?, ',') WHERE user_id=? AND labels LIKE ?").bind(',' + id + ',', me.id, '%,' + id + ',%').run();
      await env.DB.prepare('DELETE FROM labels WHERE id=? AND user_id=?').bind(id, me.id).run();
      return json({ ok: 1 });
    }
    const name = String(body.name || '').trim().slice(0, 40), color = /^#[0-9a-f]{6}$/i.test(body.color || '') ? body.color : '#557A6C';
    if (!name) return err('Etiket adı boşdur');
    if (body.id) { await env.DB.prepare('UPDATE labels SET name=?,color=? WHERE id=? AND user_id=?').bind(name, color, +body.id, me.id).run(); return json({ ok: 1 }); }
    const r = await env.DB.prepare('INSERT INTO labels(user_id,name,color,created) VALUES(?,?,?,?)').bind(me.id, name, color, now).run();
    return json({ ok: 1, id: r.meta.last_row_id });
  }
  // -------- Söhbət: eyni mövzulu məktublar
  mm = p.match(/^\/messages\/(\d+)\/thread$/);
  if (mm) {
    const m = await env.DB.prepare('SELECT id,subject,from_addr,to_addr FROM messages WHERE id=? AND user_id=?').bind(+mm[1], me.id).first();
    if (!m) return err('Tapılmadı', 404);
    const ns = normSubj(m.subject); if (!ns) return json({ list: [] });
    const r = await env.DB.prepare("SELECT id,folder,from_name,from_addr,subject,snippet,date,seen FROM messages WHERE user_id=? AND folder NOT IN ('trash','drafts','outbox') AND subject LIKE ? ORDER BY date LIMIT 60").bind(me.id, '%' + ns.replace(/[%_]/g, '') + '%').all();
    return json({ list: r.results.filter(x => normSubj(x.subject) === ns) });
  }
  // -------- Hamısını oxundu et, qovluğu boşalt
  if (p === '/messages/markall' && M === 'POST') {
    const f = String(body.folder || 'inbox'); if (!(await folderOk(env, me, f))) return err('Qovluq səhvdir');
    const r = await env.DB.prepare('UPDATE messages SET seen=1 WHERE user_id=? AND folder=? AND seen=0').bind(me.id, f).run();
    return json({ ok: 1, n: r.meta.changes });
  }
  if (p === '/messages/empty' && M === 'POST') {
    const f = body.folder === 'spam' ? 'spam' : 'trash';
    let n = 0;
    for (;;) {
      const rows = (await env.DB.prepare('SELECT * FROM messages WHERE user_id=? AND folder=? LIMIT 100').bind(me.id, f).all()).results;
      if (!rows.length) break;
      for (const m of rows) { await removeMessageFiles(env, m); await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(m.id).run(); n++; }
    }
    await audit(env, me.id, 'empty_' + f, n + ' məktub', ip);
    return json({ ok: 1, n });
  }
  // -------- Planlı göndərməni ləğv et (qaralamaya qaytarır)
  mm = p.match(/^\/outbox\/(\d+)\/cancel$/);
  if (mm && M === 'POST') {
    const m = await env.DB.prepare("SELECT id,out_key FROM messages WHERE id=? AND user_id=? AND folder='outbox'").bind(+mm[1], me.id).first();
    if (!m) return err('Artıq göndərilib və ya tapılmadı', 404);
    let b = {}; try { const o = await env.R2.get(m.out_key); b = o ? JSON.parse(await o.text()) : {}; } catch (e) {}
    await env.DB.prepare("UPDATE messages SET folder='drafts',send_at=NULL,to_addr=?,cc_addr=?,bcc_addr=?,body_text=?,draft_html=?,out_key=NULL WHERE id=?").bind(String(b.to || ''), String(b.cc || ''), String(b.bcc || ''), String(b.text || ''), b.html || null, m.id).run();
    if (m.out_key) await env.R2.delete(m.out_key);
    return json({ ok: 1 });
  }
  // -------- Ünvan kitabı
  if (p === '/abook' && M === 'GET') {
    const r = await env.DB.prepare('SELECT id,email,name,phone,company,grp,note FROM contacts WHERE user_id=? ORDER BY COALESCE(NULLIF(name,\'\'),email) COLLATE NOCASE').bind(me.id).all();
    const staff = await env.DB.prepare('SELECT email,name,title,avatar FROM users WHERE active=1 AND deleted_at IS NULL ORDER BY email').all();
    return json({ list: r.results, staff: staff.results });
  }
  if (p === '/abook' && M === 'POST') {
    if (body.remove) { await env.DB.prepare('DELETE FROM contacts WHERE id=? AND user_id=?').bind(+body.remove, me.id).run(); return json({ ok: 1 }); }
    const items = Array.isArray(body.items) ? body.items.slice(0, 2000) : [body];
    let n = 0;
    for (const c of items) {
      const e = low(c.email); if (!isAddr(e)) { if (items.length === 1) return err('E-poçt ünvanı düzgün deyil'); continue; }
      const v = [String(c.name || '').slice(0, 120), String(c.phone || '').slice(0, 40), String(c.company || '').slice(0, 120), String(c.grp || '').slice(0, 60), String(c.note || '').slice(0, 1000)];
      if (c.id) await env.DB.prepare('UPDATE contacts SET email=?,name=?,phone=?,company=?,grp=?,note=? WHERE id=? AND user_id=?').bind(e, ...v, +c.id, me.id).run();
      else await env.DB.prepare('INSERT INTO contacts(user_id,email,name,phone,company,grp,note,created) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,email) DO UPDATE SET name=COALESCE(NULLIF(excluded.name,\'\'),name),phone=COALESCE(NULLIF(excluded.phone,\'\'),phone),company=COALESCE(NULLIF(excluded.company,\'\'),company),grp=COALESCE(NULLIF(excluded.grp,\'\'),grp)').bind(me.id, e, ...v, now).run();
      n++;
    }
    return json({ ok: 1, n });
  }
  // -------- Şablonlar
  if (p === '/templates' && M === 'GET') return json({ list: (await env.DB.prepare('SELECT id,name,body FROM templates WHERE user_id=? ORDER BY name COLLATE NOCASE').bind(me.id).all()).results });
  if (p === '/templates' && M === 'POST') {
    if (body.remove) { await env.DB.prepare('DELETE FROM templates WHERE id=? AND user_id=?').bind(+body.remove, me.id).run(); return json({ ok: 1 }); }
    const name = String(body.name || '').trim().slice(0, 80), b = String(body.body || '').slice(0, 20000);
    if (!name || !b.trim()) return err('Ad və mətn boş ola bilməz');
    if (body.id) await env.DB.prepare('UPDATE templates SET name=?,body=? WHERE id=? AND user_id=?').bind(name, b, +body.id, me.id).run();
    else await env.DB.prepare('INSERT INTO templates(user_id,name,body,created) VALUES(?,?,?,?)').bind(me.id, name, b, now).run();
    return json({ ok: 1 });
  }
  // -------- Qaydalar
  if (p === '/rules' && M === 'GET') return json({ list: (await env.DB.prepare('SELECT id,field,op,value,action,arg,on_ FROM rules WHERE user_id=? ORDER BY id').bind(me.id).all()).results });
  if (p === '/rules' && M === 'POST') {
    if (body.remove) { await env.DB.prepare('DELETE FROM rules WHERE id=? AND user_id=?').bind(+body.remove, me.id).run(); return json({ ok: 1 }); }
    if (body.toggle) { await env.DB.prepare('UPDATE rules SET on_=1-on_ WHERE id=? AND user_id=?').bind(+body.toggle, me.id).run(); return json({ ok: 1 }); }
    if (body.run) {
      // Mövcud Gələnlər qovluğuna tətbiq et (son 2000 məktub)
      const rows = (await env.DB.prepare("SELECT id,from_addr,from_name,to_addr,subject,snippet FROM messages WHERE user_id=? AND folder='inbox' ORDER BY date DESC LIMIT 2000").bind(me.id).all()).results;
      for (const m of rows) await applyRules(env, me.id, { id: m.id, from: (m.from_name || '') + ' ' + m.from_addr, to: m.to_addr, subject: m.subject, body: m.snippet });
      return json({ ok: 1, n: rows.length });
    }
    const f = ['from', 'to', 'subject', 'body'].includes(body.field) ? body.field : 'from', op = ['contains', 'equals', 'starts', 'not'].includes(body.op) ? body.op : 'contains';
    const act = ['move', 'archive', 'label', 'read', 'star', 'trash'].includes(body.action) ? body.action : 'move';
    const v = String(body.value || '').trim().slice(0, 200); if (!v) return err('Şərtin dəyəri boşdur');
    let arg = String(body.arg || '');
    if (act === 'move' && !(await folderOk(env, me, arg))) return err('Qovluq seçin');
    if (act === 'label' && !(await env.DB.prepare('SELECT 1 FROM labels WHERE id=? AND user_id=?').bind(+arg, me.id).first())) return err('Etiket seçin');
    await env.DB.prepare('INSERT INTO rules(user_id,field,op,value,action,arg,created) VALUES(?,?,?,?,?,?,?)').bind(me.id, f, op, v, act, arg, now).run();
    await audit(env, me.id, 'rule_add', f + ' ' + op + ' ' + v + ' → ' + act, ip);
    return json({ ok: 1 });
  }
  // -------- Etibarlı göndərənlər
  if (p === '/safe' && M === 'GET') return json({ list: (await env.DB.prepare('SELECT addr FROM safe WHERE user_id=? ORDER BY addr').bind(me.id).all()).results.map(r => r.addr) });
  if (p === '/safe' && M === 'POST') {
    const a = low(body.addr); if (!a || a.length > 200) return err('Ünvan boşdur');
    if (body.off) await env.DB.prepare('DELETE FROM safe WHERE user_id=? AND addr=?').bind(me.id, a).run();
    else { await env.DB.prepare('INSERT OR IGNORE INTO safe(user_id,addr) VALUES(?,?)').bind(me.id, a).run(); await env.DB.prepare('DELETE FROM blocked WHERE user_id=? AND addr=?').bind(me.id, a).run(); }
    return json({ ok: 1 });
  }
  // -------- Avtocavab (məzuniyyət)
  if (p === '/autoreply' && M === 'GET') { const u = await env.DB.prepare('SELECT autoreply FROM users WHERE id=?').bind(me.id).first(); let a = null; try { a = JSON.parse(u.autoreply || 'null'); } catch (e) {} return json({ ar: a || { on: 0 } }); }
  if (p === '/autoreply' && M === 'POST') {
    const a = { on: body.on ? 1 : 0, from: +body.from || null, to: +body.to || null, subject: String(body.subject || '').slice(0, 200), text: String(body.text || '').slice(0, 5000), internal: body.internal ? 1 : 0 };
    if (a.on && !a.text.trim()) return err('Cavab mətnini yazın');
    await env.DB.prepare('UPDATE users SET autoreply=? WHERE id=?').bind(JSON.stringify(a), me.id).run();
    if (a.on) await env.DB.prepare('DELETE FROM ar_log WHERE user_id=?').bind(me.id).run();
    await audit(env, me.id, a.on ? 'autoreply_on' : 'autoreply_off', '', ip);
    return json({ ok: 1 });
  }
  // -------- Sessiyalar və giriş tarixçəsi
  if (p === '/sessions' && M === 'GET') {
    const m = (req.headers.get('cookie') || '').match(/hp_s=([A-Za-z0-9_-]+)/), cur = m ? await sha(m[1]) : '';
    const r = await env.DB.prepare('SELECT token,created,ua FROM sessions WHERE user_id=? AND expires>? ORDER BY created DESC').bind(me.id, now).all();
    const h = await env.DB.prepare("SELECT action,ip,at FROM audit WHERE user_id=? AND action IN ('login','login_fail','password_change','password_set','totp_on','totp_off') ORDER BY id DESC LIMIT 30").bind(me.id).all();
    return json({ list: r.results.map(s => ({ id: s.token.slice(0, 16), created: s.created, ua: s.ua, cur: s.token === cur })), history: h.results });
  }
  if (p === '/sessions' && M === 'POST') {
    const m = (req.headers.get('cookie') || '').match(/hp_s=([A-Za-z0-9_-]+)/), cur = m ? await sha(m[1]) : '';
    if (body.all) await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').bind(me.id, cur).run();
    else if (body.id) await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND substr(token,1,16)=? AND token<>?').bind(me.id, String(body.id).slice(0, 16), cur).run();
    await audit(env, me.id, 'sessions_revoke', body.all ? 'hamısı' : 'bir cihaz', ip);
    return json({ ok: 1 });
  }
  // -------- İki mərhələli giriş (2FA)
  if (p === '/totp' && M === 'POST') {
    const u = await env.DB.prepare('SELECT pass,totp_on,totp_secret,totp_pending FROM users WHERE id=?').bind(me.id).first();
    if (body.step === 'start') {
      const sec = b32enc(crypto.getRandomValues(new Uint8Array(20)));
      await env.DB.prepare('UPDATE users SET totp_pending=? WHERE id=?').bind(sec, me.id).run();
      const uri = 'otpauth://totp/' + encodeURIComponent('Odeo Mail:' + me.email) + '?secret=' + sec + '&issuer=' + encodeURIComponent('Odeo Mail');
      const q = qrcode(0, 'M'); q.addData(uri); q.make();
      return json({ secret: sec, uri, svg: q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) });
    }
    if (body.step === 'verify') {
      if (!u.totp_pending || !(await totpOk(u.totp_pending, body.code))) return err('Kod səhvdir. Tətbiqdəki ən son 6 rəqəmli kodu yazın');
      await env.DB.prepare('UPDATE users SET totp_secret=totp_pending,totp_pending=NULL,totp_on=1 WHERE id=?').bind(me.id).run();
      await audit(env, me.id, 'totp_on', '', ip);
      return json({ ok: 1 });
    }
    if (body.step === 'off') {
      if (!(await checkPw(String(body.pass || ''), u.pass))) return err('Şifrə səhvdir');
      await env.DB.prepare('UPDATE users SET totp_secret=NULL,totp_pending=NULL,totp_on=0 WHERE id=?').bind(me.id).run();
      await audit(env, me.id, 'totp_off', '', ip);
      return json({ ok: 1 });
    }
    return err('Naməlum addım');
  }
  // -------- Admin əlavələri
  if (p.startsWith('/admin') && admin) {
    mm = p.match(/^\/admin\/users\/(\d+)\/(logout|temp|totp_off)$/);
    if (mm && M === 'POST') {
      const id = +mm[1], u = await env.DB.prepare('SELECT email FROM users WHERE id=?').bind(id).first(); if (!u) return err('Tapılmadı', 404);
      if (mm[2] === 'logout') { await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run(); await audit(env, me.id, 'force_logout', u.email, ip); return json({ ok: 1 }); }
      if (mm[2] === 'totp_off') { await env.DB.prepare('UPDATE users SET totp_secret=NULL,totp_pending=NULL,totp_on=0 WHERE id=?').bind(id).run(); await audit(env, me.id, 'admin_totp_off', u.email, ip); return json({ ok: 1 }); }
      if (!tmpOk(body.pass)) return err('Müvəqqəti şifrə ən azı 6 simvol olmalıdır');
      await env.DB.prepare('UPDATE users SET pass=?,must_change=1,reset_tok=NULL,reset_exp=NULL WHERE id=?').bind(await hashPw(body.pass), id).run();
      await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
      await audit(env, me.id, 'temp_password', u.email, ip);
      return json({ ok: 1 });
    }
    if (p === '/admin/settings' && M === 'GET') return json(await getSettings(env));
    if (p === '/admin/settings' && M === 'POST') {
      for (const k of ['disclaimer', 'company', 'address', 'phone_main', 'site', 'sig_on']) if (body[k] != null) await env.DB.prepare('INSERT OR REPLACE INTO settings(k,v) VALUES(?,?)').bind(k, String(body[k]).slice(0, 3000)).run();
      await audit(env, me.id, 'settings', 'şirkət imzası', ip);
      return json({ ok: 1 });
    }
    if (p === '/admin/logo' && M === 'POST') {
      if (body.remove) { await env.R2.delete('brand/logo'); await env.DB.prepare("DELETE FROM settings WHERE k='logo'").run(); return json({ ok: 1 }); }
      const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(body.data || ''));
      if (!m) return err('Loqo PNG, JPG və ya WebP olmalıdır');
      const bin = ub64(m[2]); if (bin.length > 1500000) return err('Loqo çox böyükdür (1,5 MB-a qədər)');
      await env.R2.put('brand/logo', bin, { httpMetadata: { contentType: 'image/' + m[1] } });
      const v = String(Date.now()); await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('logo',?)").bind(v).run();
      await audit(env, me.id, 'settings', 'şirkət loqosu', ip);
      return json({ ok: 1, logo: +v });
    }
    if (p === '/admin/stats') {
      const d = await env.DB.prepare("SELECT strftime('%Y-%m-%d', date/1000, 'unixepoch', '+4 hours') d, SUM(folder='sent') s, SUM(folder IN ('inbox','archive') OR folder LIKE 'f%') r FROM messages WHERE date>? GROUP BY d ORDER BY d").bind(now - 14 * DAY).all();
      return json({ days: d.results });
    }
  }
  return null;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url, ctx); }
      catch (e) { console.log('api', e && e.stack || e); return err('Server xətası: ' + String(e.message || e).slice(0, 200), 500); }
    }
    return env.ASSETS.fetch(req);
  },
  async email(message, env, ctx) {
    try { await inbound(message, env); }
    catch (e) { console.log('inbound', e && e.stack || e); message.setReject('Temporary error, try again later'); }
  },
  async scheduled(ev, env, ctx) {
    // Gecə 03:00 (Bakı): ehtiyat nüsxə və təmizlik; hər dəqiqə: planlı məktublar
    if (ev.cron === '0 23 * * *') ctx.waitUntil(nightly(env));
    else ctx.waitUntil(dueSends(env));
  }
};
