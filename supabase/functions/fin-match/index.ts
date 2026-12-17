// fin-match — qaiməni Forma 2 aktları ilə (və ya aktı qaimələrlə) tutuşdurur.
// Giriş: { id, link_ids? } — link_ids verilsə, yalnız o sənədlərlə müqayisə olunur.
// Nəticə fin_invoices.match (sətir-sətir müqayisə), link_ids, match_status-a yazılır.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const CLAUDE = ['claude-opus-5-5', 'claude-sonnet-5-5'];
const OPENAI = ['gpt-4.1', 'gpt-4o'];
const day = (d: string, n: number) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const itemsTxt = (items: any[]) => (items || []).filter((x) => x?.name).map((x, i) => `${i + 1}. ${x.name} | ${x.qty ?? '?'} ${x.unit || ''}${x.price != null ? ' | qiymət ' + x.price : ''}`).join('\n');

const PROMPT = (mainType: string, main: any, cands: any[]) => `Sən tikinti şirkətinin anbar-mühasibat yoxlayıcısısan. İki növ sənəd var:
- QAİMƏ: təchizatçıdan alınan mal (anbara mədaxil).
- AKT (Forma 2): anbardan podratçıya verilən mal/iş (anbardan məxaric).
Hər qaimədəki mal sonra bir və ya bir neçə aktla podratçılara verilir. Məqsəd: alınan və verilən mal miqdarlarını tutuşdurmaq.

ƏSAS SƏNƏD (${mainType === 'forma2' ? 'AKT' : 'QAİMƏ'}), tarix ${main.inv_date || '?'}, ${mainType === 'forma2' ? 'podratçı ' + (main.contractor || '?') : 'təchizatçı ' + (main.supplier || '?')}:
${itemsTxt(main.items)}

NAMİZƏD ${mainType === 'forma2' ? 'QAİMƏLƏR' : 'AKTLAR'}:
${cands.map((c) => `--- id=${c.id}, tarix ${c.inv_date || '?'}, ${c.doc_type === 'forma2' ? 'podratçı ' + (c.contractor || '?') : 'təchizatçı ' + (c.supplier || '?')}\n${itemsTxt(c.items)}`).join('\n') || '(yoxdur)'}

Tapşırıq:
1. Namizədlərdən əsas sənədlə həqiqətən əlaqəli olanları seç: eyni mallar (ad əl yazısında fərqli yazıla bilər: "skopka 18" = "Skoba N18", "kabel 3x2,5" = "Kabel 3x2,5", "izolent" = "İzolent Özlux", "kolodka" ≈ "Kolot"). Ölçü (1x2,5 ≠ 1x4 ≠ 3x2,5; N12 ≠ N18) fərqlidirsə, bu FƏRQLİ maldır. Heç bir mal üst-üstə düşmürsə, o sənədi seçmə. TARİX SIRASINA GÖRƏ RƏDD ETMƏ: bu şirkətdə akt adətən qaimədən ƏVVƏL yazılır (mal əvvəl verilir, qaimə sonra gəlir) — bu normaldır, qeyd etmə.
2. Əsas sənəddəki hər mal üçün seçilmiş sənədlərdəki uyğun miqdarların CƏMİNİ tap.
3. Vahidlər fərqlidirsə (metr və top/rulon, ədəd və bağlama/paçka), çevirmə məlum deyilsə status "vahid fərqli" yaz, uydurma.
4. Seçilmiş sənədlərdə olub əsas sənəddə olmayan malları da ayrıca sətir kimi əlavə et.

Yalnız bu JSON-u qaytar:
{"linked_ids":[id,...],
 "rows":[{"name":"malın adı (aydın yazılış)","unit":"əsas sənəddəki vahid","main_qty":rəqəm və ya null,"other_qty":rəqəm və ya null,"other_unit":"digər sənəddəki vahid və ya null","status":"uyğun | fərq | ${mainType === 'forma2' ? 'qaimədə yoxdur' : 'aktda yoxdur'} | ${mainType === 'forma2' ? 'aktda artıq' : 'qaimədə yoxdur'} | vahid fərqli","note":"qısa izah və ya null"}],
 "summary":"1-2 cümlə Azərbaycan dilində: nə uyğundur, nə fərqlidir"}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: u } = await admin.auth.getUser(jwt); const user = u?.user; if (!user) return J({ error: 'Giriş tələb olunur' }, 401);
    const { data: prof } = await admin.from('lux_profiles').select('perms,is_admin').eq('user_id', user.id).maybeSingle();
    const perms: string[] = prof?.perms || [];
    const mgr = !!prof?.is_admin || perms.some((p) => ['maliyye_admin', 'maliyye_tesdiq', 'dev', 'sys'].includes(p));
    if (!mgr && !perms.includes('maliyye')) return J({ error: 'İcazə yoxdur' }, 403);

    const b = await req.json(); const id = Number(b.id);
    const { data: main } = await admin.from('fin_invoices').select('id,created_by,doc_type,project,supplier,contractor,inv_date,created_at,items').eq('id', id).maybeSingle();
    if (!main) return J({ error: 'Sənəd tapılmadı' }, 404);
    if (!mgr && main.created_by !== user.id) return J({ error: 'İcazə yoxdur' }, 403);
    const F2 = main.doc_type === 'forma2'; const other = F2 ? 'qaime' : 'forma2';
    if (!(main.items || []).length) return J({ ok: true, skipped: 'sətir yoxdur' });

    // namizədlər: əl ilə seçilənlər və ya eyni obyekt, yaxın tarix
    let q = admin.from('fin_invoices').select('id,doc_type,project,supplier,contractor,inv_date,items,status').eq('doc_type', other).is('deleted_at', null).neq('status', 'reading');
    const manual = Array.isArray(b.link_ids) ? b.link_ids.map(Number).filter(Boolean) : null;
    if (manual) q = q.in('id', manual.length ? manual : [-1]);
    else {
      const d = main.inv_date || String(main.created_at).slice(0, 10);
      q = F2 ? q.gte('inv_date', day(d, -45)).lte('inv_date', day(d, 60)) : q.gte('inv_date', day(d, -60)).lte('inv_date', day(d, 45));
      if (main.project) q = q.or(`project.eq."${main.project}",project.is.null`);
    }
    const { data: cands } = await q.order('inv_date', { ascending: false }).limit(20);
    const list = (cands || []).filter((c: any) => (c.items || []).length);

    let out: any = { linked_ids: [], rows: (main.items || []).map((x: any) => ({ name: x.name, unit: x.unit, main_qty: x.qty, other_qty: null, status: F2 ? 'qaimədə yoxdur' : 'aktda yoxdur' })), summary: F2 ? 'Bu akta uyğun qaimə tapılmadı' : 'Bu qaiməyə uyğun akt hələ yoxdur' };
    let model = '';
    if (list.length) {
      const { data: sec } = await admin.from('office_secrets').select('openai_key,anthropic_key').eq('id', 1).single();
      const prompt = PROMPT(main.doc_type, main, list);
      const parse = (t: string) => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('Cavab oxunmadı'); return JSON.parse(m[0]); };
      let err = '';
      for (const m of sec?.anthropic_key ? CLAUDE : []) {
        try {
          const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': sec!.anthropic_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: m, max_tokens: 6000, system: 'Yalnız JSON qaytar.', messages: [{ role: 'user', content: prompt }] }) });
          const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'Claude xətası');
          out = parse((j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')); model = m; break;
        } catch (e) { err = String((e as Error).message); }
      }
      if (!model) for (const m of sec?.openai_key ? OPENAI : []) {
        try {
          const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + sec!.openai_key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }) });
          const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'AI xətası');
          out = parse(j.choices[0].message.content); model = m; break;
        } catch (e) { err = String((e as Error).message); }
      }
      if (!model) throw new Error(err || 'Müqayisə alınmadı');
    }
    const valid = new Set(list.map((c: any) => c.id));
    const linked = (out.linked_ids || []).map(Number).filter((x: number) => valid.has(x));
    const rows = (Array.isArray(out.rows) ? out.rows : []).map((r: any) => {
      const a = r.main_qty == null ? null : Number(r.main_qty), o = r.other_qty == null ? null : Number(r.other_qty);
      let st = String(r.status || '');
      if (st === 'uyğun' || st === 'fərq') st = a != null && o != null && Math.abs(a - o) < 1e-6 ? 'uyğun' : (a != null && o != null ? 'fərq' : st);
      // qaimədə olub aktda olmayan mal — anbarda qalır (xəta deyil); aktda qaimədən artıq — yoxlanmalıdır
      if (!F2 && st === 'aktda yoxdur') st = 'hələ verilməyib';
      return { name: String(r.name || ''), unit: r.unit || '', main_qty: a, other_qty: o, other_unit: r.other_unit || null, diff: a != null && o != null ? Math.round((a - o) * 1000) / 1000 : null, status: st, note: r.note || null };
    }).filter((r: any) => !(F2 && r.main_qty == null)); // aktın müqayisəsində qaimənin verilməmiş malları göstərilmir
    const bad = (r: any) => r.status === 'fərq' || r.status === 'vahid fərqli' || r.status === 'qaimədə yoxdur';
    const status = !linked.length ? 'yoxdur' : rows.some(bad) ? 'fərq' : 'uyğun';
    const match = { at: new Date().toISOString(), model, manual: !!manual, other_type: other, linked: list.filter((c: any) => linked.includes(c.id)).map((c: any) => ({ id: c.id, inv_date: c.inv_date, name: c.doc_type === 'forma2' ? c.contractor : c.supplier })), rows: linked.length ? rows : out.rows || rows, summary: String(out.summary || '').slice(0, 600) };
    const { error: ue } = await admin.from('fin_invoices').update({ match, link_ids: linked, match_status: status }).eq('id', id);
    if (ue) throw ue;
    // əlaqəli sənədlərə də bağlantını yaz (qarşı tərəfdən baxanda görünsün)
    for (const c of list.filter((c: any) => linked.includes(c.id))) {
      const { data: x } = await admin.from('fin_invoices').select('link_ids').eq('id', c.id).single();
      const ids = Array.from(new Set([...(x?.link_ids || []), id]));
      await admin.from('fin_invoices').update({ link_ids: ids }).eq('id', c.id);
    }
    return J({ ok: true, status, match });
  } catch (e) { return J({ error: String((e as Error)?.message || e) }, 500); }
});
