/* ===== Haqqımızda səhifəsi (/haqqimizda) — kompleks, məkan, üstünlüklər, infrastruktur, alış qaydası ===== */
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${esc(d)}"/></svg>`;
function hqUnits() {
  const L = UNITS.filter(u => +u.a > 0), a = L.map(u => +u.a), r = [...new Set(L.map(u => +u.r).filter(x => x > 0))].sort((x, y) => x - y);
  return { min: a.length ? Math.floor(Math.min(...a)) : 0, max: a.length ? Math.ceil(Math.max(...a)) : 0, rooms: r.length ? r : [1, 2, 3, 4] };
}
function hqTerms() {
  if (!TERMS.length) return 'qalan məbləği hissə-hissə ödəmək olar';
  const z = TERMS.filter(t => !t.s), o = TERMS.filter(t => t.s);
  return (z.length ? z.map(t => t.m).join(' və ') + ' ay faizsiz' : '') + (o.length ? (z.length ? ', ' : '') + o.map(t => t.m).join(', ') + ' aya qədər' : '');
}
pages.haqqimizda = () => {
  const U = hqUnits(), rooms = U.rooms.join(', ').replace(/, (\d+)$/, ' və $1');
  const ADV = [
    ['Mərkəzi məkan', 'Yasamalda, Nizami metrosuna bir neçə dəqiqəlik piyada yolunda. İş, məktəb və alış-veriş yaxındadır, şəhərin əsas yollarına çıxış rahatdır.'],
    ['Qapalı həyətlər', 'Hər binanın yalnız öz sakinlərinin daxil olduğu, avtomobilsiz həyəti var: uşaq meydançası, yaşıllıq və istirahət zonası.'],
    ['Hazır binalar', 'A, B və C binaları tikilib və təhvil verilib. Mənzilə yerində baxıb, müqavilədən sonra açarı dərhal almaq olar.'],
    ['Seçim imkanı', `${rooms} otaqlı mənzillər${U.min ? `, ${U.min}–${U.max} m²` : ''}. Təmirli, White Box və təmirsiz (sərbəst planlı) variantlar var.`],
    ['Daxili kredit', `Banka müraciət etmədən, birbaşa kompleksin özü ilə: ilkin ödənişdən sonra ${hqTerms()}.`],
    ['Yeraltı parkinq', 'İki səviyyəli yeraltı parkinq. Liftlər birbaşa parkinqə enir, həyətlərdə avtomobil olmur.'],
    ['Təhlükəsizlik', 'Gecə-gündüz mühafizə, kameralar, kodlu giriş və avtomatik yanğınsöndürmə sistemi.'],
    ['Fasiləsiz kommunal', 'Generator, hər mənzildə təbii qaz və optik internet, sərnişin və yük liftləri.'],
    ['Hər şey evin altında', 'Birinci mərtəbələrdə supermarket, aptek, kafe və xidmətlər; kompleksin daxilində fitnes, SPA və qadın baxım mərkəzi.'],
  ];
  const STEPS = [
    ['Baxışa yazılın', 'Zəng edin və ya formada gün və saat seçin — satış meneceri kompleksi və mənzilləri göstərəcək.'],
    ['Mənzili seçin', 'Planı, mərtəbəni və vəziyyəti (təmirli, White Box, təmirsiz) birlikdə dəqiqləşdiririk.'],
    ['Ödəniş üsulu', 'Nağd ödəniş və ya daxili kredit — ilkin ödənişi və müddəti sizə uyğun seçirik.'],
    ['Müqavilə və açar', 'Müqavilə satış ofisində bağlanır. Hazır binalarda açar dərhal təhvil verilir.'],
  ];
  const INF = (window.NC.INFRA || []).filter(x => x && x[0]);
  return {
    title: 'Haqqımızda — Nizami City, Yasamal', html: `${pHead('Nizami City haqqında', 'Yasamal rayonunda, Nizami metrosunun yanında 9 binadan ibarət qapalı həyətli yaşayış kompleksi.', `<div class="stats"><div class="stat"><b>9</b><span>bina</span></div><div class="stat"><b>9</b><span>mərtəbə</span></div><div class="stat"><b>${U.rooms[0]}–${U.rooms[U.rooms.length - 1]}</b><span>otaqlı mənzillər</span></div></div>`, [['Haqqımızda']])}
  <section class="sec wrap"><div class="hq-int"><div class="card hq-tx"><h2 class="h2">Layihə</h2>
    <p>Nizami City Bakının mərkəzi hissəsində, Cəfər Cabbarlı küçəsi 31-də salınmış yaşayış kompleksidir. Kompleks 9 binadan ibarətdir və hər binanın yalnız öz sakinlərinin daxil olduğu qapalı, avtomobilsiz həyəti var.</p>
    <p>Binaların birinci mərtəbələrində küçəyə açılan kommersiya qalereyası yerləşir: supermarket, aptek, kafe və gündəlik xidmətlər evin altındadır. Avtomobillər iki səviyyəli yeraltı parkinqdə qalır, liftlər birbaşa parkinqə enir.</p>
    <p>Fasadlar keramoqranit və kərpiclə üzlənib — uzunömürlüdür, baxımı asandır və illər keçsə də təzə görünür. A, B və C binaları artıq təhvil verilib, sakinlər yaşayır.</p>
    <div class="hq-acts"><a class="btn" href="#menziller">Mənzillərə bax ${I.ar}</a><a class="lk" href="#binalar">3D baş plan ${I.ar}</a></div></div>
    <figure class="hq-im" data-lb="hq">${pic('aerial_c', 'Nizami City binaları və giriş portalı', { sizes: '(max-width:900px) 92vw, 48vw' })}</figure></div></section>
  <section class="sec wrap"><div class="sh"><div><h2 class="h2">Yerləşmə</h2><span class="mu">${esc(CO.addr)}</span></div><a class="pillbtn" href="#mekan">${I.cube} 3D xəritədə bax</a></div>
    <div class="hq-int hq-rev"><figure class="hq-im">${pic('front', 'Küçə fasadı və Nizami City girişi', { sizes: '(max-width:900px) 92vw, 48vw' })}</figure>
    <div class="hq-loc"><p class="lead">Kompleks Yasamalın sakit hissəsində, eyni zamanda şəhərin mərkəzinə yaxındır. Metro, ticarət mərkəzləri, məktəblər və parklar piyada məsafəsindədir — gündəlik işlər üçün avtomobilə ehtiyac azalır.</p>
    <div class="pois">${POI.map(p => `<div class="poi"><i>${PIC[p.c] || '•'}</i><div><b>${esc(p.n)}</b><span>${esc(p.d)}</span></div><em>${esc(p.c)}</em></div>`).join('')}</div>
    <div class="dirs"><span class="mu">Yol göstər:</span><a class="tag" href="https://www.google.com/maps/dir/?api=1&destination=${MAPQ}" target="_blank" rel="noopener">Google Maps</a><a class="tag" href="https://waze.com/ul?q=${MAPQ}&navigate=yes" target="_blank" rel="noopener">Waze</a><a class="tag" href="https://yandex.com/maps/?text=${MAPQ}" target="_blank" rel="noopener">Yandex</a></div></div></div></section>
  <section class="sec wrap"><div class="sh"><h2 class="h2">Üstünlüklər</h2></div><div class="hq-adv">${ADV.map(([t, p], i) => `<article class="hq-a"><em>${String(i + 1).padStart(2, '0')}</em><h3 class="h3">${t}</h3><p>${p}</p></article>`).join('')}</div></section>
  ${INF.length ? `<section class="sec wrap"><div class="sh"><h2 class="h2">İnfrastruktur</h2></div><div class="icons hq-inf">${INF.map(([b, s, d]) => `<div class="icn"><i>${d ? SV(d) : ''}</i><div><b>${esc(b)}</b><span>${esc(s || '')}</span></div></div>`).join('')}</div></section>` : ''}
  ${SHOW_ST ? `<section class="sec wrap"><div class="sh"><h2 class="h2">Tikinti mərhələləri</h2></div><div class="tline">${TIMELINE.map(([a, b, c, s]) => `<div class="card"><span class="badge" style="position:static;background:var(--soft)"><i class="${s === 'ok' ? 'st-ok' : 'st-w'}"></i>${esc(b)}</span><h3 class="h3" style="margin:12px 0 6px">${esc(a)}</h3><p class="ink2" style="margin:0">${esc(c)}</p></div>`).join('')}</div></section>` : ''}
  <section class="sec wrap"><div class="sh"><h2 class="h2">Mənzil necə alınır</h2></div><ol class="hq-st">${STEPS.map(([t, p], i) => `<li><em>${i + 1}</em><b>${t}</b><span>${p}</span></li>`).join('')}</ol></section>
  <section class="sec wrap">${contactBlock({ kind: 'viewing', title: 'Kompleksə baxışa gəlin', sub: 'Gün və saat seçin — satış meneceri sizə zəng edib baxışı təşkil edəcək.' })}</section>`,
    mount(r) { bindLead(r); bindLb(r); }
  };
};
