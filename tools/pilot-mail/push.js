// Web Push: VAPID (RFC 8292) + aes128gcm şifrələmə (RFC 8291), heç bir xarici paket olmadan
const enc = new TextEncoder();
export const b64u = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const ub64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const cat = (...xs) => { const n = xs.reduce((a, x) => a + x.length, 0), o = new Uint8Array(n); let p = 0; for (const x of xs) { o.set(x, p); p += x.length; } return o; };

export function vapidPublic(env) { const j = JSON.parse(env.VAPID_JWK); return b64u(cat(new Uint8Array([4]), ub64u(j.x), ub64u(j.y))); }

async function vapidAuth(env, endpoint) {
  const j = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:admin@' + env.DOMAIN })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h + '.' + c));
  return 'vapid t=' + h + '.' + c + '.' + b64u(sig) + ', k=' + vapidPublic(env);
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
export async function encrypt(sub, payload, _t) {
  const uaPub = ub64u(sub.p256dh), auth = ub64u(sub.auth);
  const eph = _t ? _t.eph : await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const prk = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = _t ? _t.salt : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
// Bir cihaza göndər. Qaytarır: status kodu (404/410 = abunə ölüb)
export async function sendPush(env, sub, data, urgency = 'high') {
  const body = await encrypt(sub, JSON.stringify(data));
  const r = await fetch(sub.endpoint, { method: 'POST', body, headers: { Authorization: await vapidAuth(env, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: urgency, Topic: String(data.tag || 'om').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'om' } });
  return r.status;
}
// İstifadəçinin bütün cihazlarına
export async function pushUser(env, uid, data) {
  if (!env.VAPID_JWK) return 0;
  const subs = (await env.DB.prepare('SELECT id,endpoint,p256dh,auth FROM push_subs WHERE user_id=?').bind(uid).all()).results;
  let ok = 0;
  await Promise.all(subs.map(async s => {
    try {
      const st = await sendPush(env, s, data);
      if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM push_subs WHERE id=?').bind(s.id).run();
      else if (st >= 200 && st < 300) { ok++; await env.DB.prepare('UPDATE push_subs SET last_ok=? WHERE id=?').bind(Date.now(), s.id).run(); }
      else console.log('push', st, s.endpoint.slice(0, 60));
    } catch (e) { console.log('push err', e && e.message); }
  }));
  return ok;
}
// Yeni məktub: qaydalardan sonra hələ də Gələnlərdə və oxunmamışdırsa
export async function pushNewMail(env, uid, mid) {
  try {
    const m = await env.DB.prepare('SELECT id,folder,seen,from_name,from_addr,subject,snippet FROM messages WHERE id=? AND user_id=?').bind(mid, uid).first();
    if (!m || m.folder !== 'inbox' || m.seen) return;
    const n = await env.DB.prepare("SELECT COUNT(*) n FROM messages WHERE user_id=? AND folder='inbox' AND seen=0").bind(uid).first();
    await pushUser(env, uid, { title: m.from_name || m.from_addr, body: (m.subject || '(mövzusuz)') + (m.snippet ? '\n' + String(m.snippet).slice(0, 120) : ''), url: '/?m=' + m.id, tag: 'm' + m.id, n: n ? n.n : 0 });
  } catch (e) { console.log('pushNewMail', e && e.message); }
}
