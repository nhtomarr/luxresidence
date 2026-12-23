// VMM Maliyyə — server: giriş, məlumat, fayllar, tərcümə, gündəlik nüsxə
const enc = new TextEncoder();
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
class E extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function pbk(pass, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256)); }
const mkPass = async p => { const s = rnd(16); return s + ':' + await pbk(p, s); };
const okPass = async (p, h) => { const [s, v] = h.split(':'); const x = await pbk(p, s); let d = x.length ^ v.length; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ v.charCodeAt(i); return d === 0; };

const DAY = 864e5;
// Yazıla bilən sahələr: [ad, növ]. Siyahıda olmayan heç nə bazaya düşmür
const T = {
  issuers: { admin: 1, f: { name: 't*', short: 't*', name_en: 't', name_ru: 't', voen: 't', address: 't', email: 't', web: 't', phone: 't', color: 'c', logo: 'k', accounts: 'j', num_fmt: 't', last_no: 't', docs: 't', footer: 't', sort: 'i' } },
  parties: { f: { name: 't*', name_en: 't', name_ru: 't', voen: 't', address: 't', email: 't', phone: 't', person: 't', note: 't' } },
  contracts: { f: { party_id: 'i*', issuer_id: 'i', no: 't*', date: 'd', until: 'd', annex_last: 'i', note: 't', file: 'k', file_name: 't' } },
  invoices: { f: { kind: 't*', issuer_id: 'i*', party_id: 'i*', contract_id: 'i', no: 't', seq: 'i', date: 'd*', due: 'd', lang: 't', cur: 'u', method: 'm', items: 'j', vat: 'n', total: 'i', docs: 't', annex: 't', act_no: 't', p_from: 'd', p_to: 'd', note: 't', file: 'k', file_name: 't' } },
  payments: { f: { dir: 't*', date: 'd*', issuer_id: 'i*', party_id: 'i', invoice_id: 'i', amount: 'i*', cur: 'u', method: 'm', cat: 't', note: 't' } },
  services: { f: { az: 't*', en: 't', ru: 't', unit: 't', price: 'n' } }
};
const LBL = { issuers: 'Rekvizit', parties: 'Kontragent', contracts: 'Müqavilə', invoices: 'Faktura', payments: 'Ödəniş', services: 'Xidmət' };
function cast(k, ty, v) {
  const req = ty.endsWith('*'); ty = ty[0];
  if (v === undefined || v === null || v === '') { if (req) throw new E('Vacib sahə boşdur: ' + k); return ty === 'u' ? 'AZN' : ty === 'm' ? 'bank' : ty === 'j' ? '[]' : null; }
  if (ty === 't') return String(v).trim().slice(0, 2000);
  if (ty === 'i') { v = Number(v); if (!Number.isSafeInteger(v)) throw new E('Rəqəm səhvdir: ' + k); return v; }
  if (ty === 'n') { v = Number(v); if (!Number.isFinite(v)) throw new E('Rəqəm səhvdir: ' + k); return v; }
  if (ty === 'd') { if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v))) throw new E('Tarix səhvdir'); return v; }
  if (ty === 'u') { if (!['AZN', 'USD', 'EUR', 'RUB'].includes(v)) throw new E('Valyuta səhvdir'); return v; }
  if (ty === 'm') { if (!['bank', 'cash'].includes(v)) throw new E('Ödəniş üsulu səhvdir'); return v; }
  if (ty === 'c') { if (!/^#[0-9a-f]{6}$/i.test(v)) throw new E('Rəng səhvdir'); return v; }
  if (ty === 'k') { if (!/^(f\/[a-f0-9]{32}\.[a-z0-9]{2,5}|\/logo\/[a-z]+\.png)$/.test(v)) throw new E('Fayl səhvdir'); return v; }
  if (ty === 'j') { const a = Array.isArray(v) ? v : JSON.parse(v); if (!Array.isArray(a) || a.length > 200) throw new E('Siyahı səhvdir'); return JSON.stringify(a); }
}
async function audit(env, u, act, tbl, id, detail) { await env.DB.prepare('INSERT INTO audit(at,user_id,user,act,tbl,row_id,detail) VALUES(?,?,?,?,?,?,?)').bind(Date.now(), u ? u.id : null, u ? u.name : '', act, tbl || '', id || null, String(detail || '').slice(0, 1500)).run(); }
const pub = u => ({ id: u.id, email: u.email, name: u.name, role: u.role });
async function openSession(env, u, req) {
  const t = rnd(32), exp = Date.now() + 30 * DAY;
  await env.DB.batch([env.DB.prepare('INSERT INTO sessions(tok,user_id,exp,ua,created) VALUES(?,?,?,?,?)').bind(await sha(t), u.id, exp, (req.headers.get('user-agent') || '').slice(0, 160), Date.now()), env.DB.prepare('UPDATE users SET last_login=? WHERE id=?').bind(Date.now(), u.id)]);
  const sec = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return { 'set-cookie': `vm_s=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${sec}` };
}
async function me(env, req) {
  const m = /(?:^|;\s*)vm_s=([a-f0-9]{64})/.exec(req.headers.get('cookie') || ''); if (!m) return null;
  return env.DB.prepare('SELECT u.*,s.tok FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.tok=? AND s.exp>? AND u.active=1').bind(await sha(m[1]), Date.now()).first();
}
const list = async (env, q, ...b) => (await env.DB.prepare(q).bind(...b).all()).results;

async function api(req, env, p, M) {
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  // Başqa saytdan göndərilən sorğular qəbul edilmir
  if (M === 'POST') { const o = req.headers.get('origin'); if (o && new URL(o).host !== new URL(req.url).host) throw new E('Sorğu rədd edildi', 403); }
  const body = M === 'POST' && (req.headers.get('content-type') || '').includes('json') ? await req.json().catch(() => ({})) : {};

  if (p === '/login' && M === 'POST') {
    let em = String(body.email || '').trim().toLowerCase(), pw = String(body.pass || ''); if (em && !em.includes('@')) em += '@vmm.az';
    if (!em || !pw) throw new E('E-poçt və şifrəni yazın');
    const k = [em, ip], since = Date.now() - 15 * 6e4;
    const f = await env.DB.prepare('SELECT MAX(n) n FROM (SELECT COUNT(*) n FROM fails WHERE k IN (?,?) AND at>? GROUP BY k)').bind(...k, since).first();
    if (f && f.n >= 8) throw new E('Çox səhv cəhd oldu. 15 dəqiqə sonra yenidən yoxlayın', 429);
    const u = await env.DB.prepare('SELECT * FROM users WHERE email=? AND active=1').bind(em).first();
    let ok = false;
    if (u && u.pass) ok = await okPass(pw, u.pass) || (pw.trim() !== pw && await okPass(pw.trim(), u.pass));
    // Şəxsi şifrəsi qoyulmayan əməkdaş VMM Ofis hesabı ilə girir (şifrə burada saxlanmır)
    if (!ok && em.endsWith('@vmm.az') && !(u && u.pass)) {
      const r = await fetch(env.SB_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: env.SB_ANON, 'content-type': 'application/json' }, body: JSON.stringify({ email: em, password: pw }) }).catch(() => null);
      if (!r || r.status >= 500 || r.status === 402) throw new E('VMM Ofis girişi hazırda cavab vermir. Bir az sonra yoxlayın', 503);
      ok = r.ok;
      if (ok && !u) throw new E('Şifrə düzdür, amma bu hesaba maliyyə icazəsi verilməyib. Administrator əlavə etməlidir', 403);
    }
    if (!ok || !u) { await env.DB.batch(k.map(x => env.DB.prepare('INSERT INTO fails(k,at) VALUES(?,?)').bind(x, Date.now()))); throw new E('E-poçt və ya şifrə səhvdir', 401); }
    await env.DB.prepare('DELETE FROM fails WHERE k=? OR at<?').bind(em, since).run();
    await audit(env, u, 'giriş', '', null, ''); return json({ me: pub(u) }, 200, await openSession(env, u, req));
  }
  if (p === '/invite' && M === 'POST') {
    const u = await env.DB.prepare('SELECT * FROM users WHERE inv_tok=? AND inv_exp>? AND active=1').bind(await sha(String(body.tok || '')), Date.now()).first();
    if (!u) throw new E('Linkin vaxtı bitib və ya artıq istifadə olunub', 410);
    if (!body.pass) return json({ name: u.name, email: u.email });
    if (String(body.pass).length < 8) throw new E('Şifrə ən azı 8 simvol olmalıdır');
    await env.DB.batch([env.DB.prepare('UPDATE users SET pass=?,inv_tok=NULL,inv_exp=NULL WHERE id=?').bind(await mkPass(String(body.pass)), u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)]);
    await audit(env, u, 'şifrə qoydu', 'users', u.id, ''); return json({ me: pub(u) }, 200, await openSession(env, u, req));
  }

  const u = await me(env, req); if (!u) throw new E('auth', 401);
  const adm = u.role === 'admin', mgr = adm || u.role === 'menecer';
  if (p === '/logout' && M === 'POST') { await env.DB.prepare('DELETE FROM sessions WHERE tok=?').bind(u.tok).run(); return json({ ok: 1 }, 200, { 'set-cookie': 'vm_s=; Path=/; Max-Age=0' }); }
  if (p === '/data') {
    const o = { me: pub(u) };
    await Promise.all(Object.keys(T).map(async t => { o[t] = await list(env, `SELECT * FROM ${t} WHERE deleted IS NULL`); }));
    return json(o);
  }
  let m;
  if ((m = /^\/save\/(\w+)$/.exec(p)) && M === 'POST') {
    const t = m[1], d = T[t]; if (!d) throw new E('Tapılmadı', 404); if (d.admin && !adm) throw new E('Bunu yalnız administrator dəyişə bilər', 403);
    const id = body.id ? cast('id', 'i', body.id) : null, old = id ? await env.DB.prepare(`SELECT * FROM ${t} WHERE id=? AND deleted IS NULL`).bind(id).first() : null;
    if (id && !old) throw new E('Bu qeyd artıq silinib', 404);
    const src = { ...(old || {}), ...body }, v = {}; for (const k in d.f) v[k] = cast(k, d.f[k], src[k]);
    if (t === 'invoices') {
      if (!['out', 'in'].includes(v.kind)) throw new E('Növ səhvdir');
      if (v.docs) { // sənədli faktura: yekunu server hesablayır
        const it = JSON.parse(v.items); if (!it.length) throw new E('Ən azı bir xidmət yazın');
        const s = it.reduce((a, x) => a + Math.round((Number(x.qty) || 0) * (Number(x.price) || 0) * 100 + 1e-6), 0); v.total = s + Math.round(s * (v.vat || 0) / 100);
        if (!v.no) throw new E('Faktura nömrəsini yazın');
      }
      if (!(v.total > 0)) throw new E('Məbləğ sıfırdan böyük olmalıdır');
      if (old && ['kind', 'issuer_id', 'party_id', 'cur'].some(k => old[k] !== v[k])) { const r = await env.DB.prepare('SELECT COUNT(*) n FROM payments WHERE invoice_id=? AND deleted IS NULL').bind(id).first(); if (r.n) throw new E('Bu fakturaya ödəniş bağlıdır. Şirkəti, kontragenti və valyutanı dəyişmək üçün əvvəlcə ödənişi ayırın', 409); }
      if (v.contract_id) { const c = await env.DB.prepare('SELECT party_id FROM contracts WHERE id=?').bind(v.contract_id).first(); if (!c || c.party_id !== v.party_id) throw new E('Müqavilə bu kontragentə aid deyil'); }
    }
    if (t === 'payments') {
      if (!['in', 'out'].includes(v.dir)) throw new E('Növ səhvdir'); if (!(v.amount > 0)) throw new E('Məbləğ sıfırdan böyük olmalıdır');
      if (v.invoice_id) { const i = await env.DB.prepare('SELECT * FROM invoices WHERE id=? AND deleted IS NULL').bind(v.invoice_id).first(); if (!i) throw new E('Faktura tapılmadı'); if (i.party_id !== v.party_id || i.issuer_id !== v.issuer_id || i.cur !== v.cur || (i.kind === 'out') !== (v.dir === 'in')) throw new E('Ödəniş fakturanın şirkəti, kontragenti və valyutası ilə uyğun gəlmir'); }
    }
    const ks = Object.keys(v), now = Date.now(); let nid = id;
    try {
      if (id) await env.DB.prepare(`UPDATE ${t} SET ${ks.map(k => k + '=?').join(',')},updated=? WHERE id=?`).bind(...ks.map(k => v[k]), now, id).run();
      else { const by = t === 'invoices' || t === 'payments'; const r = await env.DB.prepare(`INSERT INTO ${t}(${ks.join(',')},updated${by ? ',created_by' : ''}) VALUES(${ks.map(() => '?').join(',')},?${by ? ',?' : ''})`).bind(...ks.map(k => v[k]), now, ...(by ? [u.id] : [])).run(); nid = r.meta.last_row_id; }
    } catch (e) { if (/UNIQUE/.test(e.message)) throw new E('Bu nömrə ilə faktura artıq var: ' + v.no, 409); throw e; }
    const ch = old ? ks.filter(k => String(old[k] ?? '') !== String(v[k] ?? '')).map(k => `${k}: ${String(old[k] ?? '—').slice(0, 80)} → ${String(v[k] ?? '—').slice(0, 80)}`).join('; ') : (v.no || v.name || v.az || (v.amount ? v.amount / 100 + ' ' + v.cur : ''));
    if (!old || ch) await audit(env, u, old ? 'dəyişdi' : 'əlavə etdi', t, nid, ch);
    return json({ row: await env.DB.prepare(`SELECT * FROM ${t} WHERE id=?`).bind(nid).first() });
  }
  if ((m = /^\/(delete|restore)\/(\w+)\/(\d+)$/.exec(p)) && M === 'POST') {
    const [, a, t, i] = m; if (!T[t]) throw new E('Tapılmadı', 404); if (!mgr || (T[t].admin && !adm)) throw new E('Silmək üçün icazəniz yoxdur', 403);
    if (a === 'delete') {
      const dep = { parties: [['invoices', 'party_id'], ['payments', 'party_id'], ['contracts', 'party_id']], issuers: [['invoices', 'issuer_id'], ['payments', 'issuer_id']], invoices: [['payments', 'invoice_id']] }[t] || [];
      for (const [dt, c] of dep) { const r = await env.DB.prepare(`SELECT COUNT(*) n FROM ${dt} WHERE ${c}=? AND deleted IS NULL`).bind(+i).first(); if (r.n) throw new E(`Əvvəlcə buna bağlı qeydləri silin (${LBL[dt].toLowerCase()}: ${r.n})`, 409); }
    }
    try { await env.DB.prepare(`UPDATE ${t} SET deleted=? WHERE id=?`).bind(a === 'delete' ? Date.now() : null, +i).run(); } catch (e) { throw new E('Bərpa olunmadı: eyni nömrəli faktura var', 409); }
    await audit(env, u, a === 'delete' ? 'sildi' : 'bərpa etdi', t, +i, ''); return json({ ok: 1 });
  }
  if (p === '/file' && M === 'POST') {
    const f = (await req.formData()).get('file'); if (!f || !f.size) throw new E('Fayl seçilməyib'); if (f.size > 20 * 1048576) throw new E('Fayl 20 MB-dan böyük ola bilməz');
    const ext = (/\.([a-z0-9]{2,5})$/i.exec(f.name || '') || [])[1]?.toLowerCase(), ct = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext];
    if (!ct) throw new E('PDF və ya şəkil yükləyin');
    const buf = await f.arrayBuffer(), h = new Uint8Array(buf.slice(0, 5)); if (ext === 'pdf' && String.fromCharCode(...h) !== '%PDF-') throw new E('Bu fayl düzgün PDF deyil');
    const key = 'f/' + rnd(16) + '.' + ext; await env.R2.put(key, buf, { httpMetadata: { contentType: ct } });
    await audit(env, u, 'fayl yüklədi', '', null, f.name); return json({ key, name: f.name });
  }
  if ((m = /^\/(f\/[a-f0-9]{32}\.[a-z0-9]{2,5})$/.exec(p)) && M === 'GET') {
    const o = await env.R2.get(m[1]); if (!o) throw new E('Fayl tapılmadı', 404);
    return new Response(o.body, { headers: { 'content-type': o.httpMetadata.contentType, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
  }
  if (p === '/translate' && M === 'POST') {
    const tx = (Array.isArray(body.texts) ? body.texts : []).slice(0, 30).map(x => String(x).slice(0, 400)), to = body.to === 'ru' ? 'ru' : 'en', out = [];
    for (const s of tx) {
      const k = to + ':' + s, c = await env.DB.prepare('SELECT v FROM tr_cache WHERE k=?').bind(k).first(); if (c) { out.push(c.v); continue; }
      const r = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', { max_tokens: 200, temperature: 0, messages: [
        { role: 'system', content: `You translate line items of invoices from Azerbaijani to ${to === 'ru' ? 'Russian' : 'English'} for a customs brokerage and logistics company. Glossary: "gömrük" = customs, "rəsmiləşdirilmə" = customs clearance, "QİB" = ${to === 'ru' ? 'краткая импортная декларация (КИД)' : 'short import declaration (SID)'}, "GB" = ${to === 'ru' ? 'таможенная декларация (ТД)' : 'customs declaration (CD)'}, "tərtib edilməsi" = preparation, "yük" = cargo, "daşınma" = transportation, "anbar" = warehouse. Keep numbers, dates, codes and names unchanged. Reply with the translation only, no quotes, no comments.` },
        { role: 'user', content: s }] });
      const v = String(r.response || '').trim().replace(/^["«]|["»]$/g, '').split('\n')[0]; if (!v) throw new E('Tərcümə alınmadı, əl ilə yazın', 502);
      await env.DB.prepare('INSERT OR REPLACE INTO tr_cache(k,v) VALUES(?,?)').bind(k, v).run(); out.push(v);
    }
    return json({ out });
  }
  if (p === '/password' && M === 'POST') {
    if (String(body.pass || '').length < 8) throw new E('Şifrə ən azı 8 simvol olmalıdır'); if (u.pass && !(await okPass(String(body.cur || ''), u.pass))) throw new E('Cari şifrə səhvdir');
    if (!u.pass) throw new E('VMM Ofis hesabı ilə girirsiniz. Şifrəni ofis.vmm.az-da dəyişin');
    await env.DB.batch([env.DB.prepare('UPDATE users SET pass=? WHERE id=?').bind(await mkPass(String(body.pass)), u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND tok<>?').bind(u.id, u.tok)]); await audit(env, u, 'şifrəsini dəyişdi', 'users', u.id, ''); return json({ ok: 1 });
  }
  // ---- yalnız administrator
  if (!adm) throw new E('İcazəniz yoxdur', 403);
  if (p === '/admin') {
    const trash = []; for (const t in T) for (const r of await list(env, `SELECT * FROM ${t} WHERE deleted IS NOT NULL ORDER BY deleted DESC LIMIT 100`)) trash.push({ t, id: r.id, at: r.deleted, label: LBL[t] + ': ' + (r.no || r.name || r.az || (r.amount ? (r.amount / 100).toFixed(2) + ' ' + r.cur : r.total ? (r.total / 100).toFixed(2) + ' ' + r.cur : '#' + r.id)) });
    return json({ users: await list(env, 'SELECT id,email,name,role,active,last_login,pass IS NOT NULL own FROM users ORDER BY id'), audit: await list(env, 'SELECT * FROM audit ORDER BY id DESC LIMIT 300'), trash: trash.sort((a, b) => b.at - a.at) });
  }
  if (p === '/user' && M === 'POST') {
    const role = ['admin', 'menecer', 'isci'].includes(body.role) ? body.role : 'isci', em = String(body.email || '').trim().toLowerCase(), nm = String(body.name || '').trim();
    if (body.id === u.id && (role !== 'admin' || body.active === 0)) throw new E('Öz admin hüququnuzu götürə bilməzsiniz');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || !nm) throw new E('Ad və e-poçtu düzgün yazın');
    try {
      if (body.id) { await env.DB.prepare('UPDATE users SET email=?,name=?,role=?,active=? WHERE id=?').bind(em, nm, role, body.active === 0 ? 0 : 1, body.id).run(); if (body.active === 0) await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(body.id).run(); }
      else await env.DB.prepare('INSERT INTO users(email,name,role,created) VALUES(?,?,?,?)').bind(em, nm, role, Date.now()).run();
    } catch (e) { throw new E('Bu e-poçt artıq var', 409); }
    await audit(env, u, body.id ? 'dəyişdi' : 'əlavə etdi', 'users', body.id, em + ' · ' + role); return json({ ok: 1 });
  }
  if (p === '/user/link' && M === 'POST') { const t = rnd(24); const r = await env.DB.prepare('UPDATE users SET inv_tok=?,inv_exp=? WHERE id=? AND active=1').bind(await sha(t), Date.now() + 7 * DAY, +body.id).run(); if (!r.meta.changes) throw new E('İstifadəçi tapılmadı'); await audit(env, u, 'şifrə linki yaratdı', 'users', +body.id, ''); return json({ url: new URL(req.url).origin + '/?d=' + t }); }
  throw new E('Tapılmadı', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, url.pathname.slice(4), req.method); }
    catch (e) { if (e instanceof E) return json({ err: e.message }, e.s); console.log('xəta', e.stack); return json({ err: 'Server xətası. Bir daha yoxlayın' }, 500); }
  },
  // Hər gecə: bazanın tam nüsxəsi R2-yə (60 gün), zibildə 30 gündən köhnələr silinir
  async scheduled(ev, env) {
    const o = {}; for (const t of [...Object.keys(T), 'audit', 'users']) o[t] = await list(env, t === 'users' ? 'SELECT id,email,name,role,active FROM users' : `SELECT * FROM ${t}`);
    await env.R2.put('nusxe/' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(o), { httpMetadata: { contentType: 'application/json' } });
    const old = new Date(Date.now() - 60 * DAY).toISOString().slice(0, 10); for (const x of (await env.R2.list({ prefix: 'nusxe/' })).objects) if (x.key < 'nusxe/' + old) await env.R2.delete(x.key);
    const lim = Date.now() - 30 * DAY; await env.DB.batch([...['payments', 'invoices', 'contracts', 'parties', 'issuers', 'services'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE deleted<?`).bind(lim)), env.DB.prepare('DELETE FROM sessions WHERE exp<?').bind(Date.now()), env.DB.prepare('DELETE FROM fails WHERE at<?').bind(Date.now() - DAY)]);
  }
};
