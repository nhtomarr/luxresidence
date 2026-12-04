// Pilot Həyat Kommunal — sakinlərə və komendantlığa telefon bildirişləri (Web Push + Firebase). Məlumat: ph sxemi.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const APP = 'https://kommunal.pilothayat.az/';
const BN = (b: unknown) => 'Bina ' + String(b ?? '?');
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const ST: Record<string, string> = { new: 'Yeni', accepted: 'Qəbul edildi', in_progress: 'İcra olunur', done: 'Həll olundu', rejected: 'Rədd edildi' };
type Push = { title: string; body: string; url?: string; tag?: string; important?: boolean };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const pub = createClient(url, key, { auth: { persistSession: false } });
  const db = createClient(url, key, { auth: { persistSession: false }, db: { schema: 'ph' } });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: ud } = await pub.auth.getUser(jwt);
    if (!ud?.user) return json({ error: 'Giriş tələb olunur' }, 401);
    const { data: prof } = await pub.from('lux_profiles').select('*').eq('user_id', ud.user.id).maybeSingle();
    const perms: string[] = prof?.perms || [];
    const isAdmin = !!(prof?.active && prof?.is_admin);
    const staff = isAdmin || perms.includes('ph_komendant') || perms.includes('ph_komendant_kassa');
    const cashier = isAdmin || perms.includes('ph_komendant_kassa');
    const { data: sec } = await pub.from('office_secrets').select('vapid_public,vapid_private,fcm_sa').eq('id', 1).single();
    if (sec?.vapid_public && sec?.vapid_private) webpush.setVapidDetails('mailto:admin@luxresidence.az', sec.vapid_public, sec.vapid_private);
    let fcmAccess: string | null = null;
    const fcmAuth = async () => {
      if (fcmAccess) return fcmAccess;
      const sa = sec?.fcm_sa; if (!sa?.private_key) return null;
      const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));
      const now = Math.floor(Date.now() / 1000);
      const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
      const pem = String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
      const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
      const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
      const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(unsigned));
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64u(sig) });
      const j = await r.json(); fcmAccess = j.access_token || null; return fcmAccess;
    };
    const push = async (userIds: (string | null | undefined)[], p: Push) => {
      const ids = [...new Set(userIds.filter(Boolean))] as string[]; if (!ids.length) return 0;
      const { data: subs } = await pub.from('office_push_subs').select('*').in('user_id', ids);
      let n = 0;
      for (const s of subs || []) {
        if (String(s.endpoint).startsWith('fcm:')) {
          const at = await fcmAuth(); if (!at) continue;
          const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sec.fcm_sa.project_id}/messages:send`, { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: { token: String(s.endpoint).slice(4), notification: { title: p.title, body: p.body }, data: { url: p.url || APP }, android: { priority: p.important ? 'HIGH' : 'NORMAL', notification: { tag: p.tag || undefined, sound: 'default' } } } }) });
          if (r.ok) n++; else if (r.status === 404) await pub.from('office_push_subs').delete().eq('id', s.id);
          continue;
        }
        if (!sec?.vapid_private) continue;
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...p, url: p.url || APP }), { TTL: 86400, urgency: p.important ? 'high' : 'normal' }); n++; }
        catch (e: any) { if (e && (e.statusCode === 404 || e.statusCode === 410)) await pub.from('office_push_subs').delete().eq('id', s.id); }
      }
      return n;
    };
    const unitUsers = async (unitIds: number[]) => { if (!unitIds.length) return []; const { data } = await db.from('km_residents').select('user_id').in('unit_id', unitIds).eq('approved', true); return (data || []).map((r: any) => r.user_id); };
    const staffUsers = async () => { const { data } = await pub.from('lux_profiles').select('user_id,perms,is_admin,active'); return (data || []).filter((p: any) => p.active && ((p.perms || []).includes('ph_komendant') || (p.perms || []).includes('ph_komendant_kassa'))).map((p: any) => p.user_id); };
    const body = await req.json().catch(() => ({}));
    const id = Number(body.id || 0);

    if (body.action === 'announcement') {
      if (!staff) return json({ error: 'İcazə yoxdur' }, 403);
      const { data: a } = await db.from('km_announcements').select('*').eq('id', id).maybeSingle(); if (!a) return json({ ok: false });
      let q = db.from('km_units').select('id'); if (a.binas && a.binas.length) q = q.in('bina', a.binas);
      const { data: units } = await q;
      const n = await push(await unitUsers((units || []).map((u: any) => u.id)), { title: a.title, body: String(a.body || '').slice(0, 160), tag: 'pkma-' + a.id, important: true });
      return json({ ok: true, sent: n });
    }
    if (body.action === 'request_new') {
      const { data: r } = await db.from('km_requests').select('*').eq('id', id).maybeSingle(); if (!r || r.created_by !== ud.user.id) return json({ ok: false });
      const { data: u } = await db.from('km_units').select('bina,number').eq('id', r.unit_id).maybeSingle();
      const n = await push(await staffUsers(), { title: (r.priority === 'urgent' ? 'Təcili müraciət' : 'Yeni müraciət') + ` · ${BN(u?.bina)} · ${u?.number}`, body: r.title, tag: 'pkmr-' + r.id, important: r.priority === 'urgent' });
      return json({ ok: true, sent: n });
    }
    if (body.action === 'request_update') {
      if (!staff) return json({ error: 'İcazə yoxdur' }, 403);
      const { data: r } = await db.from('km_requests').select('*').eq('id', id).maybeSingle(); if (!r) return json({ ok: false });
      const n = await push(await unitUsers([r.unit_id]), { title: `Müraciətiniz: ${ST[r.status] || r.status}`, body: r.title + (r.staff_note ? ' — ' + r.staff_note : ''), tag: 'pkmr-' + r.id });
      return json({ ok: true, sent: n });
    }
    if (body.action === 'parcel') {
      if (!staff) return json({ error: 'İcazə yoxdur' }, 403);
      const { data: p } = await db.from('km_parcels').select('*').eq('id', id).maybeSingle(); if (!p) return json({ ok: false });
      const n = await push(await unitUsers([p.unit_id]), { title: 'Sizin üçün bağlama var', body: `${p.courier || 'Kuryer'}${p.description ? ' · ' + p.description : ''} — mühafizədə saxlanılır`, tag: 'pkmpc-' + p.id, important: true });
      return json({ ok: true, sent: n });
    }
    if (body.action === 'payment') {
      if (!cashier) return json({ error: 'İcazə yoxdur' }, 403);
      const { data: p } = await db.from('km_payments').select('*').eq('id', id).maybeSingle(); if (!p) return json({ ok: false });
      const { data: b } = await db.from('km_unit_balance').select('balance').eq('unit_id', p.unit_id).maybeSingle();
      const bal = Number(b?.balance || 0);
      const n = await push(await unitUsers([p.unit_id]), { title: `Ödəniş qəbul edildi: ${Number(p.amount).toFixed(2)} AZN`, body: `Qəbz №${p.receipt_no}. ${bal > 0 ? 'Qalıq borc: ' + bal.toFixed(2) + ' AZN' : bal < 0 ? 'Avans: ' + (-bal).toFixed(2) + ' AZN' : 'Borcunuz yoxdur'}`, tag: 'pkmp-' + p.id });
      return json({ ok: true, sent: n });
    }
    if (body.action === 'debt_reminder') {
      if (!cashier) return json({ error: 'İcazə yoxdur' }, 403);
      let q = db.from('km_unit_balance').select('unit_id,balance,bina,number').gt('balance', Number(body.min || 0.01));
      if (Array.isArray(body.binas) && body.binas.length) q = q.in('bina', body.binas);
      if (Array.isArray(body.units) && body.units.length) q = q.in('unit_id', body.units);
      const { data: debts } = await q;
      let sent = 0;
      for (const d of debts || []) sent += await push(await unitUsers([d.unit_id]), { title: 'Kommunal haqqı xatırlatması', body: `${BN(d.bina)} · ${d.number}: borc ${Number(d.balance).toFixed(2)} AZN. Ödəniş üçün tətbiqə baxın.`, tag: 'pkmd-' + d.unit_id });
      return json({ ok: true, units: (debts || []).length, sent });
    }
    if (body.action === 'test') { const n = await push([ud.user.id], { title: 'Bildirişlər aktivdir', body: 'Pilot Həyat Kommunal bildirişləri bu telefona gələcək.', tag: 'test' }); return json({ ok: n > 0, sent: n }); }
    return json({ error: 'Naməlum əməliyyat' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || 'Server xətası' }, 500);
  }
});
