// fin-ocr — qaimənin və ya Forma 2 aktının şəklini süni intellektlə oxuyur və fin_invoices sətrinə yazır.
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
{"doc_type": "qaime | e-qaime | cek | hesab-faktura | el-yazisi | forma2 | diger",
 "raw_text": "şəkildəki bütün mətn, sətirlər \\n ilə",
 "supplier": "satıcı/xidmət göstərən şirkətin adı", "supplier_voen": "VÖEN (10 rəqəm) və ya null", "supplier_phone": "telefon və ya null",
 "inv_no": "qaimə/çek/abonent nömrəsi və ya null", "inv_date": "YYYY-MM-DD və ya null",
 "items": [{"name": "malın/xidmətin adı", "unit": "ölçü vahidi və ya null", "qty": ədəd və ya null, "price": vahid qiyməti və ya null, "amount": sətrin cəmi və ya null, "unclear": true/false}],
 "subtotal": ƏDV-siz cəm və ya null, "vat": ƏDV və ya null, "total": ödəniləcək yekun və ya null, "currency": "AZN",
 "notes": "qısa izah (Azərbaycan dilində): sənəd nədir, nə oxunmadı, hansı rəqəmin nə olduğu bilinmir"}
Rəqəmlər JSON number olsun (1250.5). Pis oxunan sətirlərdə "unclear": true yaz.
ARİFMETİKA İLƏ YOXLA: kağız qaimələrdə sətir çox vaxt "miqdar x qiymət = məbləğ" kimi yazılır (məs. "200x12=2400", "5x16=80"). Hər sətirdə qty*price=amount olmalıdır; bir rəqəmi şübhəli oxumusansa, digər ikisinə görə düzəlt (200x12=2400 olduqda miqdar 2000 deyil, 200-dür; qiymət 1.2 deyil, 12-dir). "x" işarəsini rəqəm kimi oxuma. Ondalıq vergülü itirmə (89,4 → 89.4).
ƏL YAZISI: miqdarın yanında kiçik yazılmış "x3", "×3", "*3" vahid qiymətdir — onu null qoyma, qty*price hasilini çıxar və aşağıda yazılmış məbləğlə tutuşdur (məs. "9m x 3" → 27; aşağıda "97" kimi görünən rəqəm əslində 27-dir). Əl yazısında 2 ilə 9, 4 ilə 11, 1 ilə 7, 3 ilə 8, 0 ilə 6 qarışır: bir rəqəmin iki oxunuşu mümkündürsə, sətir hasilinə və cəmə uyğun gələni seç, yekunu da həmin hesabla yenidən oxu (27 + 20 = 47, 117 yox). Qiyməti görmədən məbləği miqdara böləndə yuvarlaq olmayan qiymət çıxırsa (məs. 97 / 9 = 10.78), bu, səhv oxunuşun əlamətidir — rəqəmlərə yenidən bax.
YEKUN: sətirlərin cəmini hesabla və əl ilə yazılmış yekunla müqayisə et; yekun rəqəmi pis oxunursa, cəmə uyğun gələn oxunuşu seç. Kağızda bir neçə alıcı/qrup üçün ayrı-ayrı yekun ola bilər — onda total bütün sətirlərin cəmidir.
TARİX: bu gün {{TODAY}}. İl yazılmayıbsa və ya "202_" kimi yarımçıqdırsa, cari ili götür. Gələcək və ya 1 ildən köhnə tarix çıxırsa, yenidən bax (məs. "04.12.2026").
MAL ADLARI: tikinti və elektrik mallarının adları çox vaxt rusca sözlərlə, latın və ya kiril əl yazısı ilə yazılır: svetilnik, datçik/sensor, plafon, kabel, mufta, izolent, avtomat, rozetka, vıklyuçatel, lampa, projektor, boya, rəng, sement, armatur, profil, şurup, dübel, qips, kafel, truba, kran. Adı oxunaqlı Azərbaycan latın hərfləri ilə yaz (məs. "Svetilnik 60 sm"). Üstündən xətt çəkilmiş (qaralanmış) sətirləri götürmə.`;

const PROMPT_F2 = `Sən Bakıda tikinti şirkətinin mühasib köməkçisisən. Şəkildə "Forma 2" — "... tarixə yerinə yetirilən işlər haqqında AKT" var (sifarişçi adətən "Lux Residence" MMC). Bu akt anbardan podratçıya verilən material və ya görülən işlər üçündür. Sütunlar: s/s, İşlərin adı, Miqdarı, Ölçü vahidi, Vahidinin dəyəri, Ümumi dəyəri. Qiymət sütunları çox vaxt BOŞ olur — boşdursa null yaz, uydurma.
VACİB: şəkildəki sənəd bu AKT deyilsə (məsələn, təchizatçının çap olunmuş qaiməsi, satış qəbzi, çek, hesab-faktura — mağaza/şirkət adı, qiymət və yekun məbləğ olan sənəd), yalnız {"doc_type":"qaime"} qaytar.
ƏL YAZISINA xüsusi diqqət et: latın və kiril hərfləri qarışıq ola bilər. Tikinti materialları: astar, gips, şpaklyovka, sement, qum, kafel, kley, profil, şurup, dübel, boya, armatur, kərpic, blok, izolyasiya, kabel. Ölçü vahidləri: palet, kisə, ədəd, kq, ton, m, m², m³, rulon, vedrə, qutu.
Əvvəlcə şəkildəki BÜTÜN mətni sətir-sətir "raw_text"-ə köçür, sonra strukturla. Üstündən xətt çəkilmiş sətirləri götürmə.
TARİX: bu gün {{TODAY}}. İl yarımçıqdırsa cari ili götür.
Yalnız bu JSON-u qaytar:
{"doc_type": "forma2", "raw_text": "bütün mətn",
 "customer": "sifarişçi", "customer_voen": "VÖEN və ya null",
 "contractor": "baş podratçı (şəxs və ya şirkət adı, oxunaqlı latın hərfləri ilə)",
 "issued_by": "aşağıdakı imza: vəzifə və ad (məs. 'Anbardar Ümid Nəsibov') və ya null",
 "act_no": "aktın nömrəsi və ya null", "inv_date": "YYYY-MM-DD və ya null",
 "items": [{"name": "işin/malın adı", "unit": "ölçü vahidi", "qty": ədəd, "price": vahidin dəyəri və ya null, "amount": ümumi dəyər və ya null, "unclear": true/false}],
 "total": yekun və ya null,
 "notes": "qısa izah: nə oxunmadı"}
Rəqəmlər JSON number olsun.`;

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
    const isAdmin = !!prof?.is_admin || perms.some((p) => ['maliyye_admin', 'maliyye_tesdiq', 'dev', 'sys'].includes(p));
    if (!isAdmin && !perms.includes('maliyye')) return J({ error: 'İcazə yoxdur' }, 403);

    const b = await req.json(); id = Number(b.id);
    const { data: inv } = await admin.from('fin_invoices').select('id,created_by,photos,status,doc_type').eq('id', id).maybeSingle();
    if (!inv) return J({ error: 'Sənəd tapılmadı' }, 404);
    let F2 = inv.doc_type === 'forma2';
    if (!isAdmin && inv.created_by !== user.id) return J({ error: 'İcazə yoxdur' }, 403);
    if (!inv.photos?.length) return J({ error: 'Şəkil yoxdur' }, 400);

    const TODAY = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
    const promptText = (F2 ? PROMPT_F2 : PROMPT).replace('{{TODAY}}', TODAY);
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
        if (qq !== null && pp === null && amount !== null && qq > 0) { pp = Math.round(amount / qq * 100) / 100;
          // qiymət yazılmayıb, bölmədən çıxan qiymət yuvarlaq deyil (97 / 9 = 10.78): çox vaxt rəqəm səhv oxunub (27 → 97)
          const r20 = amount / qq * 20; if (qq !== 1 && Math.abs(r20 - Math.round(r20)) > 0.02) { flag = true; bad.push('"' + x.name + '": məbləğ ' + amount + ' miqdara ' + qq + ' bölünəndə ' + pp + ' çıxır, vahid qiymət yuvarlaq deyil; miqdarın yanındakı qiyməti (x3 kimi) və məbləğin rəqəmlərini yenidən oxu'); } }
        if (qq !== null && pp !== null) { const calc = Math.round(qq * pp * 100) / 100; if (amount === null) amount = calc; else if (Math.abs(calc - amount) > Math.max(0.05, amount * 0.005)) { flag = true; bad.push('"' + x.name + '": ' + qty + ' x ' + price + ' ≠ ' + amount); } }
        if (!x.name || (amount === null && !F2)) { flag = true; bad.push('"' + (x.name || '?') + '": ad və ya məbləğ yoxdur'); }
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
    // sənəd növü səhv seçilibsə (məs. qaimə «Forma 2» kimi göndərilib) avtomatik düzəlt
    let flipped = '';
    if ((F2 && out.doc_type && out.doc_type !== 'forma2') || (!F2 && out.doc_type === 'forma2')) {
      F2 = !F2; flipped = F2 ? 'forma2' : 'qaime';
      msgs[0] = { role: 'user', text: (F2 ? PROMPT_F2 : PROMPT).replace('{{TODAY}}', TODAY) };
      out = await ask(msgs);
    }
    let c = check(out);
    // ikinci baxış: arifmetika uyğun gəlmirsə, AI şəkilə yenidən baxıb özünü düzəldir
    if (c.bad.length) {
      try {
        const out2 = await ask([...msgs, { role: 'assistant', text: JSON.stringify(out) }, { role: 'user', text: 'Yoxlama bu uyğunsuzluqları tapdı: ' + c.bad.join('; ') + '. Şəkilə YENİDƏN diqqətlə bax (xüsusən bu sətirlərin rəqəmlərinə və əl yazısına), hər sətirdə miqdar x qiymət = məbləğ olsun və sətirlərin cəmi yekuna uyğun gəlsin. Şəkildə həqiqətən başqa cür yazılıbsa, şəkildəki kimi saxla. Düzəldilmiş TAM JSON-u eyni formatda qaytar.' }]);
        const c2 = check(out2);
        if (c2.bad.length <= c.bad.length) { out = out2; c = c2; }
      } catch (_) { /* ilk nəticə qalır */ }
    }
    const { items, subtotal, vat } = c; let total = c.total;
    const warn: string[] = [];
    if (F2) {
      // qiyməti boş sətirlərə son təsdiqlənmiş qaimələrdən qiymət təklif et
      const { data: hist } = await admin.from('fin_invoices').select('items,inv_date').eq('doc_type', 'qaime').in('status', ['approved', 'checked']).is('deleted_at', null).order('inv_date', { ascending: false }).limit(300);
      const norm = (t: string) => String(t || '').toLocaleLowerCase('az').replace(/[^a-zəöüğışç0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
      let sug = 0;
      for (const it of items as any[]) {
        if (it.price !== null) continue;
        const n = norm(it.name).split(' ')[0]; if (!n || n.length < 3) continue;
        for (const h of hist || []) { const m = (h.items || []).find((x: any) => x.price && norm(x.name).split(' ').includes(n) && (!it.unit || !x.unit || norm(x.unit) === norm(it.unit))); if (m) { it.price = m.price; it.price_hint = true; if (it.qty !== null) it.amount = Math.round(it.qty * m.price * 100) / 100; sug++; break; } }
      }
      const sum = Math.round((items as any[]).reduce((s2: number, x: any) => s2 + (x.amount || 0), 0) * 100) / 100;
      if (total === null && sum > 0) total = sum;
      if ((items as any[]).some((x: any) => x.price === null)) warn.push('Aktda qiymət yazılmayıb — maliyyə şöbəsi qiyməti daxil etməlidir');
      if (sug) warn.push(sug + ' sətrin qiyməti son qaimələrdən təklif olunub (mavi) — yoxlayın');
      if (!out.contractor) warn.push('Baş podratçının adı oxunmadı');
    } else {
      if (c.mism) warn.push('Sətirlərin cəmi (' + c.sum.toFixed(2) + ') qaimənin yekunu ilə üst-üstə düşmür');
      if (total === null || total === 0) warn.push('Məbləğ sənəddə yoxdur və ya oxunmadı — əl ilə yazın');
      if (!out.supplier) warn.push('Təchizatçının adı oxunmadı');
    }
    if (items.some((x: any) => x.flag)) warn.push('Bəzi sətirlər aydın oxunmadı — sarı ilə işarələnib');
    if (!out.inv_date) warn.push('Tarix oxunmadı');
    if (flipped) warn.push(flipped === 'qaime' ? 'Sənəd Forma 2 kimi göndərilmişdi, amma qaimədir — növü avtomatik «Qaimə» edildi' : 'Sənəd qaimə kimi göndərilmişdi, amma Forma 2 aktıdır — növü avtomatik «Forma 2» edildi');
    if (out.notes) warn.push(String(out.notes).slice(0, 300));
    let d: string | null = out.inv_date && /^\d{4}-\d{2}-\d{2}$/.test(out.inv_date) ? out.inv_date : null;

    const upd: any = { supplier: F2 ? null : (out.supplier || null), supplier_voen: !F2 && out.supplier_voen ? String(out.supplier_voen).replace(/\D/g, '').slice(0, 10) || null : null, inv_no: (F2 ? out.act_no : out.inv_no) || null, inv_date: d, items, subtotal: F2 ? null : subtotal, vat: F2 ? null : vat, total, currency: out.currency || 'AZN', ai_model: model, ai_warn: warn, ai_raw: out, status: inv.status === 'reading' ? 'draft' : inv.status };
    if (flipped) upd.doc_type = flipped;
    if (!F2) { upd.contractor = null; upd.issued_by = null; }
    if (F2) { upd.contractor = out.contractor || null; upd.issued_by = out.issued_by || null; }
    const { error: ue } = await admin.from('fin_invoices').update(upd).eq('id', id);
    if (ue) throw ue;
    return J({ ok: true, ...upd });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (id) await admin.from('fin_invoices').update({ status: 'draft', ai_warn: ['Avtomatik oxunmadı: ' + msg.slice(0, 200) + ' — məlumatları əl ilə yazın'] }).eq('id', id).eq('status', 'reading');
    return J({ error: msg }, 500);
  }
});

