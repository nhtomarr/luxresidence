// 360 Tur paneli (tur.pilothayat.az) — layihələr, çəkiliş nöqtələri, 360° şəkillər.
// Şəkillər R2-də, məlumat D1-də. Giriş: e-poçt + parol, sessiya 30 gün.
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const E = (m, s = 400) => J({ error: m }, s);
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const rnd = (n = 24) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function hashPass(p, salt) {
  salt = salt || rnd(16);
  const k = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, k, 256);
  return salt + ':' + hex(b);
}
async function checkPass(p, stored) { const [s] = String(stored).split(':'); return (await hashPass(p, s)) === stored; }
const cookie = (req, n) => { const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|; )' + n + '=([^;]+)')); return m ? m[1] : null; };

async function auth(req, env) {
  const t = cookie(req, 'tur_s'); if (!t) return null;
  const r = await env.DB.prepare('select u.id,u.email,u.name,u.role from sessions s join users u on u.id=s.user_id where s.token=? and s.exp>? and u.active=1').bind(t, Date.now()).first();
  return r || null;
}
const audit = (env, u, a, d) => env.DB.prepare('insert into audit(user_id,action,detail) values(?,?,?)').bind(u?.id || null, a, d ? JSON.stringify(d).slice(0, 500) : null).run();

export default {
  async fetch(req, env) {
    const url = new URL(req.url); const p = url.pathname; const M = req.method;
    try {
      if (p === '/api/login' && M === 'POST') {
        const b = await req.json(); const email = String(b.email || '').trim().toLowerCase();
        let u = await env.DB.prepare('select * from users where email=?').bind(email).first();
        if (!u && env.ADMIN_EMAIL && email === env.ADMIN_EMAIL.toLowerCase() && b.pass === env.ADMIN_PASS) {
          // ilk giriş: admin hesabı yaradılır
          await env.DB.prepare('insert into users(email,name,pass,role) values(?,?,?,?)').bind(email, 'Nihat Ömərov', await hashPass(b.pass), 'admin').run();
          u = await env.DB.prepare('select * from users where email=?').bind(email).first();
        }
        if (!u || !u.active || !(await checkPass(String(b.pass || ''), u.pass))) return E('E-poçt və ya parol səhvdir', 401);
        const t = rnd(); await env.DB.prepare('insert into sessions values(?,?,?)').bind(t, u.id, Date.now() + 30 * 864e5).run();
        await audit(env, u, 'login');
        return J({ ok: true, name: u.name }, 200, { 'Set-Cookie': `tur_s=${t}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax` });
      }
      // işçilərin dəqiq yer göndərişi (girişsiz) — ofis koordinatlarını təyin etmək üçün
      if (p === '/api/konum' && M === 'POST') {
        const b = await req.json(); const lat = +b.lat, lng = +b.lng;
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return E('Yer səhvdir');
        await env.DB.prepare('insert into konum(yer,ad,lat,lng,acc,ua) values(?,?,?,?,?,?)').bind(String(b.yer || '').slice(0, 80), String(b.ad || '').slice(0, 80), lat, lng, +b.acc || null, (req.headers.get('User-Agent') || '').slice(0, 160)).run();
        return J({ ok: true });
      }
      const u = await auth(req, env);
      if (p === '/api/konum' && M === 'GET') { if (!u) return E('Giriş tələb olunur', 401); return J((await env.DB.prepare('select * from konum order by id desc limit 200').all()).results); }
      if (p === '/api/me') return u ? J(u) : E('Giriş tələb olunur', 401);
      if (!u) return E('Giriş tələb olunur', 401);

      if (p === '/api/logout' && M === 'POST') { await env.DB.prepare('delete from sessions where token=?').bind(cookie(req, 'tur_s')).run(); return J({ ok: true }, 200, { 'Set-Cookie': 'tur_s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' }); }
      if (p === '/api/password' && M === 'POST') {
        const b = await req.json(); const r = await env.DB.prepare('select pass from users where id=?').bind(u.id).first();
        if (!(await checkPass(String(b.old || ''), r.pass))) return E('Köhnə parol səhvdir');
        if (String(b.new || '').length < 8) return E('Yeni parol ən azı 8 simvol olmalıdır');
        await env.DB.prepare('update users set pass=? where id=?').bind(await hashPass(b.new), u.id).run(); await audit(env, u, 'password'); return J({ ok: true });
      }

      // ---- fayllar ----
      if (p.startsWith('/f/') && M === 'GET') {
        const key = decodeURIComponent(p.slice(3)); const o = await env.R2.get(key); if (!o) return new Response('Tapılmadı', { status: 404 });
        return new Response(o.body, { headers: { 'Content-Type': o.httpMetadata?.contentType || 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable', 'ETag': o.httpEtag } });
      }

      // ---- layihələr ----
      if (p === '/api/projects' && M === 'GET') {
        const r = await env.DB.prepare(`select p.*, (select count(*) from points x where x.project_id=p.id and x.deleted is null) n_points,
          (select count(*) from points x where x.project_id=p.id and x.deleted is null and exists(select 1 from shots s where s.point_id=x.id and s.deleted is null)) n_done,
          (select s.key from shots s join points x on x.id=s.point_id where x.project_id=p.id and s.deleted is null and x.deleted is null order by s.is_main desc, x.ord, s.id limit 1) cover
          from projects p where p.deleted is null order by p.updated desc`).all();
        return J(r.results);
      }
      if (p === '/api/projects' && M === 'POST') {
        const b = await req.json(); if (!String(b.name || '').trim()) return E('Layihənin adını yazın');
        const r = await env.DB.prepare('insert into projects(name,address,note) values(?,?,?) returning id').bind(b.name.trim(), b.address || null, b.note || null).first();
        await audit(env, u, 'project.create', { id: r.id, name: b.name }); return J(r);
      }
      let m;
      if ((m = p.match(/^\/api\/projects\/(\d+)$/))) {
        const id = +m[1];
        if (M === 'GET') {
          const pr = await env.DB.prepare('select * from projects where id=? and deleted is null').bind(id).first(); if (!pr) return E('Layihə tapılmadı', 404);
          const pts = (await env.DB.prepare(`select x.*, (select count(*) from shots s where s.point_id=x.id and s.deleted is null) n_shots,
            (select s.key from shots s where s.point_id=x.id and s.deleted is null order by s.is_main desc, s.id desc limit 1) main_key
            from points x where x.project_id=? and x.deleted is null order by x.ord, x.id`).bind(id).all()).results;
          const ids = pts.map((x) => x.id); let links = [];
          if (ids.length) links = (await env.DB.prepare(`select a,b from links where a in (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results;
          return J({ project: pr, points: pts, links });
        }
        if (M === 'PATCH') {
          const b = await req.json(); const f = ['name', 'address', 'note'].filter((k) => k in b);
          if (f.length) await env.DB.prepare(`update projects set ${f.map((k) => k + '=?').join(',')}, updated=datetime('now') where id=?`).bind(...f.map((k) => b[k] || null), id).run();
          return J({ ok: true });
        }
        if (M === 'DELETE') { await env.DB.prepare(`update projects set deleted=datetime('now') where id=?`).bind(id).run(); await audit(env, u, 'project.delete', { id }); return J({ ok: true }); }
      }
      if ((m = p.match(/^\/api\/projects\/(\d+)\/plan$/)) && M === 'PUT') {
        const id = +m[1]; const key = `p${id}/plan-${Date.now()}.jpg`;
        await env.R2.put(key, req.body, { httpMetadata: { contentType: req.headers.get('Content-Type') || 'image/jpeg' } });
        await env.DB.prepare(`update projects set plan_key=?, plan_w=?, plan_h=?, updated=datetime('now') where id=?`).bind(key, +req.headers.get('X-W') || null, +req.headers.get('X-H') || null, id).run();
        return J({ key });
      }

      // ---- nöqtələr ----
      if (p === '/api/points' && M === 'POST') {
        const b = await req.json(); if (!String(b.name || '').trim()) return E('Nöqtənin adını yazın');
        const o = await env.DB.prepare('select coalesce(max(ord),0)+1 o from points where project_id=?').bind(b.project_id).first();
        const r = await env.DB.prepare('insert into points(project_id,name,floor,ord) values(?,?,?,?) returning id').bind(b.project_id, b.name.trim(), b.floor || null, o.o).first();
        await env.DB.prepare(`update projects set updated=datetime('now') where id=?`).bind(b.project_id).run();
        return J(r);
      }
      if ((m = p.match(/^\/api\/points\/(\d+)$/))) {
        const id = +m[1];
        if (M === 'GET') {
          const pt = await env.DB.prepare('select * from points where id=? and deleted is null').bind(id).first(); if (!pt) return E('Nöqtə tapılmadı', 404);
          const sh = (await env.DB.prepare('select * from shots where point_id=? and deleted is null order by is_main desc, id desc').bind(id).all()).results;
          return J({ point: pt, shots: sh });
        }
        if (M === 'PATCH') {
          const b = await req.json(); const f = ['name', 'note', 'px', 'py', 'ord', 'floor'].filter((k) => k in b);
          if (f.length) await env.DB.prepare(`update points set ${f.map((k) => k + '=?').join(',')} where id=?`).bind(...f.map((k) => b[k] ?? null), id).run();
          return J({ ok: true });
        }
        if (M === 'DELETE') { await env.DB.prepare(`update points set deleted=datetime('now') where id=?`).bind(id).run(); await env.DB.prepare('delete from links where a=? or b=?').bind(id, id).run(); await audit(env, u, 'point.delete', { id }); return J({ ok: true }); }
      }
      if ((m = p.match(/^\/api\/points\/(\d+)\/shot$/)) && M === 'PUT') {
        const id = +m[1]; const pt = await env.DB.prepare('select project_id from points where id=?').bind(id).first(); if (!pt) return E('Nöqtə tapılmadı', 404);
        const key = `p${pt.project_id}/n${id}/${Date.now()}-${rnd(4)}.jpg`;
        const obj = await env.R2.put(key, req.body, { httpMetadata: { contentType: req.headers.get('Content-Type') || 'image/jpeg' } });
        const has = await env.DB.prepare('select count(*) c from shots where point_id=? and deleted is null').bind(id).first();
        const r = await env.DB.prepare('insert into shots(point_id,key,w,h,size,mime,is_main,user_id) values(?,?,?,?,?,?,?,?) returning id').bind(id, key, +req.headers.get('X-W') || null, +req.headers.get('X-H') || null, obj.size, req.headers.get('Content-Type') || 'image/jpeg', has.c ? 0 : 1, u.id).first();
        await env.DB.prepare(`update projects set updated=datetime('now') where id=?`).bind(pt.project_id).run();
        await audit(env, u, 'shot.upload', { point: id, shot: r.id, size: obj.size });
        return J({ id: r.id, key });
      }
      // önizləmə (p — 4096 px) və kiçik şəkil (t — siyahı üçün)
      if ((m = p.match(/^\/api\/shots\/(\d+)\/v$/)) && M === 'PUT') {
        const s = url.searchParams.get('s') === 't' ? 't' : 'p';
        const sh = await env.DB.prepare('select key from shots where id=?').bind(+m[1]).first(); if (!sh) return E('Tapılmadı', 404);
        await env.R2.put(sh.key + '.' + s + '.jpg', req.body, { httpMetadata: { contentType: 'image/jpeg' } });
        return J({ ok: true });
      }
      if ((m = p.match(/^\/api\/shots\/(\d+)$/))) {
        const id = +m[1]; const sh = await env.DB.prepare('select * from shots where id=?').bind(id).first(); if (!sh) return E('Tapılmadı', 404);
        if (M === 'PATCH') {
          await env.DB.prepare('update shots set is_main=0 where point_id=?').bind(sh.point_id).run();
          await env.DB.prepare('update shots set is_main=1 where id=?').bind(id).run(); return J({ ok: true });
        }
        if (M === 'DELETE') {
          await env.DB.prepare(`update shots set deleted=datetime('now'), is_main=0 where id=?`).bind(id).run();
          if (sh.is_main) await env.DB.prepare('update shots set is_main=1 where id=(select id from shots where point_id=? and deleted is null order by id desc limit 1)').bind(sh.point_id).run();
          await audit(env, u, 'shot.delete', { id }); return J({ ok: true });
        }
      }
      if (p === '/api/links' && M === 'POST') {
        const b = await req.json(); const a = +b.a, c = +b.b; if (!a || !c || a === c) return E('Səhv nöqtə');
        if (b.on) await env.DB.batch([env.DB.prepare('insert or ignore into links values(?,?)').bind(a, c), env.DB.prepare('insert or ignore into links values(?,?)').bind(c, a)]);
        else await env.DB.prepare('delete from links where (a=? and b=?) or (a=? and b=?)').bind(a, c, c, a).run();
        return J({ ok: true });
      }
      return E('Tapılmadı', 404);
    } catch (e) { return E(String(e?.message || e), 500); }
  }
};
