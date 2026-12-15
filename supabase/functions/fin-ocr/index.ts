// fin-ocr — qaimənin şəklini süni intellektlə oxuyur və fin_invoices sətrinə yazır.
// Giriş: { id } (fin_invoices.id). Şəkillər "maliyye" bucket-indədir.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const CLAUDE_MODELS = ['claude-fable-5-2', 'claude-opus-5-5'];
const MODELS = ['gpt-4.1', 'gpt-4o'];
const NO_TEMP = (m: string) => /^(gpt-5|o\d)/.test(m);

const PROMPT = `Sən Bakıda tikinti şirkətinin mühasib köməkçisisən. Şəkil(lər)də xərc sənədi var: rəsmi qaimə-faktura, e-qaimə, kassa çeki, hesab-faktura VƏ YA əl ilə yazılmış qeyd/qəbz (kağız parçası). Bir neçə şəkil varsa, eyni sənədin səhifələridir.
ƏL YAZISINA xüsusi diqqət et: Azərbaycan dilində latın və kiril hərfləri qarışıq yazıla bilər (məs. "Фibernet" = "Fibernet", "Цемент" = "Sement"). Hərfləri kontekstə görə düzgün oxu, tanınmış şirkət/mal adlarını düzgün yaz. Kölgə və pis işıq ola bilər — diqqətlə bax.
Əvvəlcə şəkildəki BÜTÜN mətni sətir-sətir olduğu kimi "raw_text"-ə köçür (heç nəyi buraxma). Sonra məlumatı strukturla.
Rəqəmləri uydurma. Hansı rəqəmin nə olduğu aydın deyilsə (telefon, hesab nömrəsi, abonent kodu və s.), onu məbləğ kimi YAZMA — "notes"-da izah et. Oxunmayan xananı null qoy.
Yalnız bu JSON-u qaytar:
{"doc_type": "qaime | e-qaime | cek | hesab-faktura | el-yazisi | diger",
 "raw_text": "şəkildəki bütün mətn, sətirlər \\n ilə",
 "supplier": "satıcı/xidmət göstərən şirkətin adı", "supplier_voen": "VÖEN (10 rəqəm) və ya null", "supplier_phone": "telefon və ya null",
 "inv_no": "qaimə/çek/abonent nömrəsi və ya null", "inv_date": "YYYY-MM-DD və ya null",
 "items": [{"name": "malın/xidmətin adı", "unit": "ölçü vahidi və ya null", "qty": ədəd və ya null, "price": vahid qiyməti və ya null, "amount": sətrin cəmi və ya null, "unclear": true/false}],
 "subtotal": ƏDV-siz cəm və ya null, "vat": ƏDV və ya null, "total": ödəniləcək yekun və ya null, "currency": "AZN",
 "notes": "qısa izah (Azərbaycan dilində): sənəd nədir, nə oxunmadı, hansı rəqəmin nə olduğu bilinmir"}
Rəqəmlər JSON number olsun (1250.5). Pis oxunan sətirlərdə "unclear": true yaz.
ARİFMETİKA İLƏ YOXLA: kağız qaimələrdə sətir çox vaxt "miqdar x qiymət = məbləğ" kimi yazılır (məs. "200x12=2400", "5x16=80"). Hər sətirdə qty*price=amount olmalıdır; bir rəqəmi şübhəli oxumusansa, digər ikisinə görə düzəlt (200x12=2400 olduqda miqdar 2000 deyil, 200-dür; qiymət 1.2 deyil, 12-dir). "x" işarəsini rəqəm kimi oxuma. Ondalıq vergülü itirmə (89,4 → 89.4).
YEKUN: sətirlərin cəmini hesabla və əl ilə yazılmış yekunla müqayisə et; yekun rəqəmi pis oxunursa, cəmə uyğun gələn oxunuşu seç. Kağızda bir neçə alıcı/qrup üçün ayrı-ayrı yekun ola bilər — onda total bütün sətirlərin cəmidir.
TARİX: bu gün {{TODAY}}. İl yazılmayıbsa və ya "202_" kimi yarımçıqdırsa, cari ili götür. Gələcək və ya 1 ildən köhnə tarix çıxırsa, yenidən bax (məs. "04.12.2026").
MAL ADLARI: tikinti və elektrik mallarının adları çox vaxt rusca sözlərlə, latın və ya kiril əl yazısı ilə yazılır: svetilnik, datçik/sensor, plafon, kabel, mufta, izolent, avtomat, rozetka, vıklyuçatel, lampa, projektor, boya, rəng, sement, armatur, profil, şurup, dübel, qips, kafel, truba, kran. Adı oxunaqlı Azərbaycan latın hərfləri ilə yaz (məs. "Svetilnik 60 sm"). Üstündən xətt çəkilmiş (qaralanmış) sətirləri götürmə.`;

const num = (v: unknown) => { if (v === null || v === undefined || v === '') return null; const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 100) / 100 : null; };
const b64 = (buf: ArrayBuffer) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let id = 0;
  try {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: u } = await admin.auth.getUser(jwt); const user = u?.user; if (!user) return J({ error: 'Giriş tələb olunur' }, 401);
    const { data: prof } = await admin.from('lux_profiles').select('perms,is_admin').eq('user_id', user.id).maybeSingle();
    const perms: string[] = prof?.perms || [];
    const isAdmin = !!prof?.is_admin || perms.some((p) => ['maliyye_admin', 'dev', 'sys'].includes(p));
    if (!isAdmin && !perms.includes('maliyye')) return J({ error: 'İcazə yoxdur' }, 403);

    const b = await req.json(); id = Number(b.id);
    const { data: inv } = await admin.from('fin_invoices').select('id,created_by,photos,status').eq('id', id).maybeSingle();
    if (!inv) return J({ error: 'Qaimə tapılmadı' }, 404);
    if (!isAdmin && inv.created_by !== user.id) return J({ error: 'İcazə yoxdur' }, 403);
    if (!inv.photos?.length) return J({ error: 'Şəkil yoxdur' }, 400);

    const TODAY = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
    const promptText = PROMPT.replace('{{TODAY}}', TODAY);
    const imgs: { mt: string; data: string }[] = [];
    for (const p of inv.photos.slice(0, 6)) {
      const { data: f, error } = await admin.storage.from('maliyye').download(p);
      if (error || !f) throw new Error('Şəkil açılmadı');
      imgs.push({ mt: f.type || 'image/jpeg', data: b64(await f.arrayBuffer()) });
    }
    const { data: sec } = await admin.from('office_secrets').select('openai_key,anthropic_key').eq('id', 1).single();
    if (!sec?.openai_key && !sec?.anthropic_key) throw new Error('AI açarı yoxdur');

    // AI çağırışı: əvvəl Claude (əl yazısında ən güclü), alınmasa OpenAI.
    // turns: [{role:'user'|'assistant', text}] — birinci user mesajına şəkillər əlavə olunur
    let model = '';
    const parseJson = (t: string) => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('Cavab oxunmadı'); return JSON.parse(m[0]); };
    const askClaude = async (m: string, turns: any[]) => {
      const messages = turns.map((t, i) => ({ role: t.role, content: i === 0 ? [...imgs.map((x) => ({ type: 'image', source: { type: 'base64', media_type: x.mt, data: x.data } })), { type: 'text', text: t.text }] : t.text }));
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': sec.anthropic_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: m, max_tokens: 8000, system: 'Yalnız JSON qaytar, başqa heç nə yazma.', messages }) });
      const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'Claude xətası');
      return parseJson((j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join(''));
    };
    const askOpenAI = async (m: string, turns: any[]) => {
      const messages = turns.map((t, i) => ({ role: t.role, content: i === 0 ? [{ type: 'text', text: t.text }, ...imgs.map((x) => ({ type: 'image_url', image_url: { url: 'data:' + x.mt + ';base64,' + x.data, detail: 'high' } }))] : t.text }));
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + sec.openai_key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, ...(NO_TEMP(m) ? {} : { temperature: 0 }), response_format: { type: 'json_object' }, messages }) });
      const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'AI xətası');
      return parseJson(j.choices[0].message.content);
    };
    const CHAIN = [...(sec.anthropic_key ? CLAUDE_MODELS.map((m) => ['claude', m]) : []), ...(sec.openai_key ? MODELS.map((m) => ['openai', m]) : [])];
    const ask = async (turns: any[]) => {
      let lastErr = '';
      for (const [prov, m] of (model ? CHAIN.filter((x) => x[1] === model) : CHAIN)) {
        try { const o = prov === 'claude' ? await askClaude(m, turns) : await askOpenAI(m, turns); model = m; return o; }
        catch (e) { lastErr = String((e as Error)?.message || e); }
      }
      throw new Error(lastErr || 'Qaimə oxunmadı');
    };
    // nəticəni yoxlayır: sətir arifmetikası və yekun
    const check = (out: any) => {
      const bad: string[] = [];
      const items = (Array.isArray(out.items) ? out.items : []).map((x: any) => {
        const qty = num(x.qty), price = num(x.price); let amount = num(x.amount); let flag = !!x.unclear;
        let qq = qty, pp = price;
        if (qq !== null && pp !== null && amount !== null && pp > 0 && Math.abs(qq * pp - amount) > 0.05) {
          const q2 = amount / pp; if (Math.abs(q2 - Math.round(q2 * 1000) / 1000) < 1e-6 && Math.abs(q2 * pp - amount) < 0.01) { qq = Math.round(q2 * 1000) / 1000; flag = true; }
        }
        if (qq !== null && pp === null && amount !== null && qq > 0) pp = Math.round(amount / qq * 100) / 100;
        if (qq !== null && pp !== null) { const calc = Math.round(qq * pp * 100) / 100; if (amount === null) amount = calc; else if (Math.abs(calc - amount) > Math.max(0.05, amount * 0.005)) { flag = true; bad.push('"' + x.name + '": ' + qty + ' x ' + price + ' ≠ ' + amount); } }
        if (!x.name || amount === null) { flag = true; bad.push('"' + (x.name || '?') + '": ad və ya məbləğ yoxdur'); }
        return { name: String(x.name || '').trim(), unit: x.unit ? String(x.unit).trim() : '', qty: qq, price: pp, amount, flag };
      }).filter((x: any) => x.name || x.amount);
      const sum = Math.round(items.reduce((s: number, x: any) => s + (x.amount || 0), 0) * 100) / 100;
      const subtotal = num(out.subtotal), vat = num(out.vat); let total = num(out.total);
      if (total === null) total = subtotal !== null ? Math.round((subtotal + (vat || 0)) * 100) / 100 : (items.length ? sum : null);
      if (total === 0 && sum === 0) total = null;
      const base = subtotal ?? (vat !== null && total !== null ? Math.round((total - vat) * 100) / 100 : total);
      const mism = items.length > 0 && sum > 0 && base !== null && Math.abs(sum - base) > 0.05 && Math.abs(sum - (total || 0)) > 0.05;
      if (mism) bad.push('sətirlərin cəmi ' + sum + ', yekun isə ' + total);
      return { items, sum, subtotal, vat, total, mism, bad };
    };

    const msgs: any[] = [{ role: 'user', text: promptText }];
    let out: any = await ask(msgs);
    let c = check(out);
    // ikinci baxış: arifmetika uyğun gəlmirsə, AI şəkilə yenidən baxıb özünü düzəldir
    if (c.bad.length) {
      try {
        const out2 = await ask([...msgs, { role: 'assistant', text: JSON.stringify(out) }, { role: 'user', text: 'Yoxlama bu uyğunsuzluqları tapdı: ' + c.bad.join('; ') + '. Şəkilə YENİDƏN diqqətlə bax (xüsusən bu sətirlərin rəqəmlərinə və əl yazısına), hər sətirdə miqdar x qiymət = məbləğ olsun və sətirlərin cəmi yekuna uyğun gəlsin. Şəkildə həqiqətən başqa cür yazılıbsa, şəkildəki kimi saxla. Düzəldilmiş TAM JSON-u eyni formatda qaytar.' }]);
        const c2 = check(out2);
        if (c2.bad.length <= c.bad.length) { out = out2; c = c2; }
      } catch (_) { /* ilk nəticə qalır */ }
    }
    const { items, subtotal, vat, total } = c;
    const warn: string[] = [];
    if (c.mism) warn.push('Sətirlərin cəmi (' + c.sum.toFixed(2) + ') qaimənin yekunu ilə üst-üstə düşmür');
    if (items.some((x: any) => x.flag)) warn.push('Bəzi sətirlər aydın oxunmadı — sarı ilə işarələnib');
    if (!out.inv_date) warn.push('Tarix oxunmadı');
    if (total === null || total === 0) warn.push('Məbləğ sənəddə yoxdur və ya oxunmadı — əl ilə yazın');
    if (!out.supplier) warn.push('Təchizatçının adı oxunmadı');
    if (out.notes) warn.push(String(out.notes).slice(0, 300));
    let d: string | null = out.inv_date && /^\d{4}-\d{2}-\d{2}$/.test(out.inv_date) ? out.inv_date : null;

    const upd = { supplier: out.supplier || null, supplier_voen: out.supplier_voen ? String(out.supplier_voen).replace(/\D/g, '').slice(0, 10) || null : null, inv_no: out.inv_no || null, inv_date: d, items, subtotal, vat, total, currency: out.currency || 'AZN', ai_model: model, ai_warn: warn, ai_raw: out, status: inv.status === 'reading' ? 'draft' : inv.status };
    const { error: ue } = await admin.from('fin_invoices').update(upd).eq('id', id);
    if (ue) throw ue;
    return J({ ok: true, ...upd });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (id) await admin.from('fin_invoices').update({ status: 'draft', ai_warn: ['Avtomatik oxunmadı: ' + msg.slice(0, 200) + ' — məlumatları əl ilə yazın'] }).eq('id', id).eq('status', 'reading');
    return J({ error: msg }, 500);
  }
});
