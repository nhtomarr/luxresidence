// Pilot Həyat Kommunal — Kapital Bank E-commerce ilə kartla ödəniş.
// Axın: create (sifariş yaranır, sakin bankın ödəniş səhifəsinə gedir) → qayıdış → check (bankdan status soruşulur, FullyPaid olsa ödəniş yazılır).
// Kart məlumatı bizim sistemə gəlmir. Giriş məlumatı: office_secrets.kapital_ph = {env:'test'|'prod', user, pass}.
import { createClient } from 'npm:@supabase/supabase-js@2';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const BASE: Record<string, string> = { test: 'https://txpgtst.kapitalbank.az/api', prod: 'https://e-commerce.kapitalbank.az/api' };
// bankdan sonra sakinin qaytarıldığı səhifələr (yalnız öz ünvanlarımız)
const RETURNS = ['https://kommunal.pilothayat.az/sakin', 'https://luxresidence.az/ph/sakin'];
const MIN = 1, MAX = 5000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const pub = createClient(url, key, { auth: { persistSession: false } });
  const db = createClient(url, key, { auth: { persistSession: false }, db: { schema: 'ph' } });
  try {
    const body = await req.json().catch(() => ({}));
    const { data: sec } = await pub.from('office_secrets').select('kapital_ph,cron_secret').eq('id', 1).single();
    const cfg = sec?.kapital_ph || null;
    if (!cfg?.user || !cfg?.pass) return json({ error: 'Kartla ödəniş hələ qoşulmayıb' }, 503);
    const env = cfg.env === 'prod' ? 'prod' : 'test';
    const base = BASE[env];
    const auth = 'Basic ' + btoa(cfg.user + ':' + cfg.pass);
    const bank = async (path: string, method = 'GET', payload?: unknown) => {
      const r = await fetch(base + path, { method, headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' }, body: payload ? JSON.stringify(payload) : undefined, signal: AbortSignal.timeout(20000) });
      const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch (_) { /* boş */ }
      if (!r.ok || !j || j.errorCode) throw new Error('Bank cavabı: ' + (j?.errorDescription || j?.errorCode || ('HTTP ' + r.status)));
      return j;
    };
    // bankdan statusu soruş və nəticəni yaz; məbləğ uyğun gəlmirsə ödəniş yazılmır
    const settle = async (o: any) => {
      const j = await bank('/order/' + o.bank_order_id);
      const st = String(j?.order?.status || '');
      if (st === 'FullyPaid' && Math.abs(Number(j.order.amount) - Number(o.amount)) > 0.005) {
        await db.from('km_card_orders').update({ bank_status: 'AmountMismatch', checked_at: new Date().toISOString() }).eq('id', o.id);
        return { ok: false, status: 'new', error: 'Məbləğ uyğun gəlmir, komendantlığa müraciət edin' };
      }
      const { data, error } = await db.rpc('km_card_settle', { p_id: o.id, p_bank_status: st });
      if (error) throw error;
      return data;
    };

    // --- cron: gözləyən sifarişlər ---
    if (body.action === 'sweep') {
      if (!sec?.cron_secret || req.headers.get('x-cron-secret') !== sec.cron_secret) return json({ error: 'İcazə yoxdur' }, 403);
      const { data: rows } = await db.from('km_card_orders').select('*').eq('status', 'new').order('id').limit(40);
      let paid = 0, failed = 0, left = 0;
      for (const o of rows || []) {
        const old = Date.now() - new Date(o.created_at).getTime() > 24 * 3600 * 1000;
        if (!o.bank_order_id) { if (old) { await db.rpc('km_card_settle', { p_id: o.id, p_bank_status: 'Expired' }); failed++; } else left++; continue; }
        try { const r: any = await settle(o); if (r?.status === 'paid') paid++; else if (r?.status === 'failed') failed++; else if (old) { await db.rpc('km_card_settle', { p_id: o.id, p_bank_status: 'Expired' }); failed++; } else left++; } catch (_) { left++; }
      }
      return json({ ok: true, paid, failed, left });
    }

    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: ud } = await pub.auth.getUser(jwt);
    if (!ud?.user) return json({ error: 'Giriş tələb olunur' }, 401);
    const uid = ud.user.id;
    const { data: prof } = await pub.from('lux_profiles').select('perms,is_admin,active').eq('user_id', uid).maybeSingle();
    if (!prof?.active) return json({ error: 'Hesab aktiv deyil' }, 403);
    const perms: string[] = prof.perms || [];
    const staff = !!prof.is_admin || perms.includes('ph_komendant') || perms.includes('ph_komendant_kassa');
    const mine = async (unitId: number) => { if (staff) return true; const { data } = await db.from('km_residents').select('id').eq('user_id', uid).eq('unit_id', unitId).eq('approved', true).limit(1); return !!(data && data.length); };

    if (body.action === 'config') return json({ ok: true, enabled: true, env, min: MIN, max: MAX });

    if (body.action === 'create') {
      const unitId = Number(body.unit_id), amount = Math.round(Number(body.amount) * 100) / 100;
      if (!unitId || !(await mine(unitId))) return json({ error: 'Bu mənzil üçün ödəniş edə bilməzsiniz' }, 403);
      if (!(amount >= MIN && amount <= MAX)) return json({ error: `Məbləğ ${MIN} ₼ ilə ${MAX} ₼ arasında olmalıdır` }, 400);
      const ret = RETURNS.includes(String(body.return)) ? String(body.return) : RETURNS[0];
      const { data: u } = await db.from('km_units').select('bina,number').eq('id', unitId).maybeSingle();
      if (!u) return json({ error: 'Mənzil tapılmadı' }, 404);
      const { data: o, error: oe } = await db.from('km_card_orders').insert({ unit_id: unitId, user_id: uid, amount, env }).select().single();
      if (oe) throw oe;
      let j: any;
      try {
        j = await bank('/order', 'POST', { order: { typeRid: 'Order_SMS', amount: amount.toFixed(2), currency: 'AZN', language: 'az', title: 'Pilot Heyat Kommunal', description: `Kommunal haqqi B${u.bina} ${u.number} #${o.id}`, hppRedirectUrl: ret + '?pay=' + o.id } });
      } catch (e) {
        await db.rpc('km_card_settle', { p_id: o.id, p_bank_status: 'Rejected' });
        throw e;
      }
      const bo = j?.order;
      if (!bo?.id || !bo?.hppUrl || !bo?.password) { await db.rpc('km_card_settle', { p_id: o.id, p_bank_status: 'Rejected' }); return json({ error: 'Bank sifarişi yaratmadı' }, 502); }
      await db.from('km_card_orders').update({ bank_order_id: bo.id, bank_status: bo.status || 'Preparing' }).eq('id', o.id);
      return json({ ok: true, id: o.id, url: `${bo.hppUrl}?id=${encodeURIComponent(bo.id)}&password=${encodeURIComponent(bo.password)}`, env });
    }

    if (body.action === 'check') {
      const { data: o } = await db.from('km_card_orders').select('*').eq('id', Number(body.id)).maybeSingle();
      if (!o || !(await mine(o.unit_id))) return json({ error: 'Sifariş tapılmadı' }, 404);
      if (o.status !== 'new' || !o.bank_order_id) return json({ ok: true, status: o.status, amount: o.amount, bank_status: o.bank_status });
      const r: any = await settle(o);
      return json({ ...r, amount: o.amount });
    }

    // sakinin öz gözləyən sifarişləri (tətbiq açılanda yoxlanır)
    if (body.action === 'pending') {
      let q = db.from('km_card_orders').select('*').eq('status', 'new').not('bank_order_id', 'is', null).order('id', { ascending: false }).limit(5);
      if (!staff) q = q.eq('user_id', uid);
      const { data: rows } = await q; const out: unknown[] = [];
      for (const o of rows || []) { try { const r: any = await settle(o); out.push({ id: o.id, amount: o.amount, ...r }); } catch (_) { /* növbəti yoxlamada */ } }
      return json({ ok: true, orders: out });
    }
    return json({ error: 'Naməlum əməliyyat' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || 'Server xətası' }, 500);
  }
});
