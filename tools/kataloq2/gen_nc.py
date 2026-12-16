# Nizami City — mənzil kataloqu (HTML → PDF), LUX kataloqundan fərqli dizayn.
# İstifadə: python3 gen_nc.py <a|b|c> [sample]  → nc-<d>.html
# Məlumat: nc_plans.json (nizami-city.az saytındakı eksplikasiyalar), şəkillər img/nc-*.jpg
import sys, json
D = sys.argv[1] if len(sys.argv) > 1 else 'a'
SAMPLE = len(sys.argv) > 2
P = json.load(open('nc_plans.json'))
BFG = ['53.83', '65.00', '76.50', '113.00', '121.82', '163.21']
CG = ['53.52', '55.10', '65.12', '65.21', '78.13', '80.73', '82.02', '109.32', '110.15', '115.84', '118.21', '118.52', '122.61']
def grp(a): return 'CG' if a in CG else 'BFG' if a in BFG else 'AE'
GN = {'AE': 'A və E binaları', 'BFG': 'B, F və G binaları', 'CG': 'C və G binaları'}
GPH = {'AE': 'img/nc-front.jpg', 'BFG': 'img/nc-corner.jpg', 'CG': 'img/nc-tower_r.jpg'}
def otaq(a): n = sum(1 for r in P[a] if r[0] == 'Yataq otağı'); return f'{n} otaqlı'
def az(x): return f'{x:,.2f}'.replace(',', ' ').replace('.', ',')
def ar(a): return a.replace('.', ',')
def img(a): return '../../assets/nc/plans/plan-' + a.replace('.', '_') + '.png'
ORDER = sorted(P, key=float)

FONTS_SPEC = [('MS', 'normal', w, f'montserrat-{{r}}-{w}-normal') for w in ('300', '400', '500', '600')] + \
  [('CG', st, w, f'cormorant-garamond-{{r}}-{w}-{st}') for w in ('400', '500', '600') for st in ('normal', 'italic')]
RANGES = {'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
          'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-02AF,U+0304,U+0308,U+0329,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'}
FONTS = ''.join(f"@font-face{{font-family:{f};font-style:{st};font-weight:{w};src:url(fonts/{fn.format(r=r)}.woff2) format('woff2');unicode-range:{RANGES[r]}}}\n" for f, st, w, fn in FONTS_SPEC for r in RANGES)

INTRO = ('Nizami City — Yasamal rayonunun mərkəzində, Nizami metrostansiyasının yaxınlığında ucalan yaşayış kompleksidir. '
         'Hər binanın öz qapalı həyəti, avtomobilsiz daxili məkanı və gündəlik həyat üçün lazım olan hər şey bir ünvandadır.')
FEAT = [('Qapalı həyətlər', 'Avtomobilsiz daxili həyətlər və uşaq meydançaları'), ('2 səviyyəli yeraltı parkinq', 'Liftlər birbaşa parkinqə enir'),
        ('7/24 mühafizə', 'Kameralar və kodlu giriş'), ('Fitnes və SPA', 'Kompleksin daxilində'),
        ('Supermarket, aptek, kafe', 'Binaların birinci mərtəbəsində'), ('Generator', 'Fasiləsiz enerji təminatı'),
        ('Sürətli liftlər', 'Sərnişin və yük liftləri'), ('Optik internet', 'Hər mənzilə')]
ADDR = 'Cəfər Cabbarlı küç. 31, Nizami m/s, Yasamal r-nu, Bakı'
PH = ['*0788', '(050) 700 00 88', '(050) 970 00 88']

BASE = '''
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#c9cbc2}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:lining-nums tabular-nums}
.pg{width:210mm;height:297mm;position:relative;overflow:hidden;break-after:page;margin:0 auto 6mm}
@media print{.pg{margin:0}}
img{display:block}
.full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
sup{font-size:.5em;vertical-align:.8em;line-height:0}
'''

# ============ A — «Zeytun salonu»: zeytun yaşılı örtüklər, krem səhifələr, bürünc xətlər, Cormorant ============
CSS_A = '''
.pg{background:#f3ecdc;color:#1f2618;font-family:MS,sans-serif}
.ol{background:#2c3720;color:#efe6d2}
.br{color:#b58a3c}
.cap{font-size:6.8pt;letter-spacing:.3em;text-transform:uppercase;font-weight:500}
.cg{font-family:CG,serif}
.rh{position:absolute;inset:9mm;border:.3mm solid rgba(181,138,60,.55);pointer-events:none}
.dm{width:3mm;height:3mm;border:.3mm solid #b58a3c;transform:rotate(45deg);display:inline-block}
.foot{position:absolute;left:18mm;right:18mm;bottom:14mm;display:flex;justify-content:space-between;align-items:center;font-size:6.5pt;letter-spacing:.24em;text-transform:uppercase;color:#8d8670}
.foot b{font-weight:600;color:#b58a3c}
/* üz */
.cov .ph{position:absolute;left:9mm;right:9mm;top:9mm;height:186mm;overflow:hidden}
.cov .ph img{width:100%;height:100%;object-fit:cover}
.cov .mk{position:absolute;left:50%;top:205mm;transform:translateX(-50%);width:22mm}
.cov h1{position:absolute;left:0;right:0;top:232mm;text-align:center;font-family:CG;font-weight:500;font-size:40pt;letter-spacing:.06em;line-height:1}
.cov .sl{position:absolute;left:0;right:0;top:248mm;text-align:center;font-family:CG;font-style:italic;font-size:15pt;color:#b58a3c}
.cov .yr{position:absolute;left:0;right:0;bottom:17mm;text-align:center}
/* plan */
.pl .hd{position:absolute;left:18mm;right:18mm;top:20mm;text-align:center}
.pl .hd .cap{color:#8d8670}
.pl .area{font-family:CG;font-weight:500;font-size:66pt;line-height:1;margin-top:3mm;letter-spacing:.01em}
.pl .area small{font-size:24pt;margin-left:1.5mm;color:#b58a3c}
.pl .ty{font-family:CG;font-style:italic;font-size:16pt;color:#5d604f;margin-top:1mm}
.pl .card{position:absolute;left:18mm;right:18mm;top:74mm;height:132mm;background:#fbf7ee;border:.3mm solid rgba(181,138,60,.45);display:flex;align-items:center;justify-content:center;padding:8mm}
.pl .card img{max-width:100%;max-height:100%}
.pl .card .dm{position:absolute;top:-1.6mm;left:50%;margin-left:-1.5mm;background:#f3ecdc}
.pl .rm{position:absolute;left:18mm;right:18mm;top:214mm;display:grid;grid-template-columns:1fr 1fr;column-gap:12mm}
.pl .rm div{display:grid;grid-template-columns:6mm 1fr auto;padding:1.4mm 0;border-bottom:.2mm solid #ddd2bb;font-size:8.6pt}
.pl .rm i{font-style:normal;color:#b58a3c;font-weight:600;font-size:7.5pt}
.pl .rm b{font-weight:500}
.pl .tt{grid-column:1/-1;display:flex!important;justify-content:center;gap:4mm;border:0!important;margin-top:3mm;font-family:CG;font-size:12pt;color:#5d604f}
.pl .tt b{color:#1f2618;font-weight:600}
/* bölmə */
.sec .ph{position:absolute;left:0;right:0;top:0;height:178mm}
.sec .ph img{width:100%;height:100%;object-fit:cover}
.sec .tx{position:absolute;left:18mm;right:18mm;top:196mm;text-align:center}
.sec h2{font-family:CG;font-weight:500;font-size:42pt;line-height:1.05;margin-top:5mm}
.sec .n{font-family:CG;font-style:italic;font-size:14pt;color:#c9b48c;margin-top:3mm}
'''
def foot_a(n, t): return f'<div class="foot"><span>Nizami City</span><span class="dm"></span><span>{t} · <b>{n:02d}</b></span></div>'
def a_cover():
    return f'''<section class="pg cov ol"><div class="ph"><img src="img/nc-street.jpg" style="object-position:50% 60%"></div>
<img class="mk" src="img/nc-mark-gold.png"><h1>NIZAMI CITY</h1><div class="sl">Xoşbəxtliyi inşa edirik</div>
<div class="yr cap br">Mənzil kataloqu · 2026</div></section>'''
def a_plan(n, a):
    rm = ''.join(f'<div><i>{i+1}</i><span>{x[0]}</span><b>{az(x[1])} m²</b></div>' for i, x in enumerate(P[a]))
    return f'''<section class="pg pl"><div class="rh"></div><div class="hd"><div class="cap">{GN[grp(a)]}</div>
<div class="area">{ar(a)}<small>m²</small></div><div class="ty">{otaq(a)} mənzil</div></div>
<div class="card"><span class="dm"></span><img src="{img(a)}"></div>
<div class="rm">{rm}<div class="tt">Ümumi sahə <b>{ar(a)} m²</b></div></div>{foot_a(n, otaq(a))}</section>'''
def a_sec(n, g, k):
    c = sum(1 for a in ORDER if grp(a) == g)
    return f'''<section class="pg sec ol"><div class="ph"><img src="{GPH[g]}"></div>
<div class="tx"><div class="cap br">Bölmə {k:02d} · {c} plan</div><h2>{GN[g]}</h2><div class="n">qapalı həyət · ayrıca giriş</div></div>
<div class="foot" style="color:#8f9580"><span>Nizami City</span><span class="dm"></span><span><b>{n:02d}</b></span></div></section>'''

# ============ B — «Daş və işıq»: ağ daş fon, iri fotolar, Montserrat, zeytun zolaq ============
CSS_B = '''
.pg{background:#f7f6f2;color:#1c2117;font-family:MS,sans-serif}
.cap{font-size:6.8pt;letter-spacing:.22em;text-transform:uppercase;font-weight:600}
.cov .ph{position:absolute;inset:0 0 70mm 0}
.cov .ph img{width:100%;height:100%;object-fit:cover}
.cov .bar{position:absolute;left:0;right:0;bottom:0;height:70mm;background:#2f3a20;color:#f3ecdc;padding:14mm 16mm;display:grid;grid-template-columns:1fr auto;align-items:end}
.cov h1{font-weight:300;font-size:38pt;letter-spacing:-.01em;line-height:1}
.cov h1 b{font-weight:600}
.cov .sl{margin-top:4mm;font-size:9pt;color:#c9c3ad;letter-spacing:.04em}
.cov .mk{width:22mm}
.pl .side{position:absolute;left:0;top:0;bottom:0;width:58mm;background:#2f3a20;color:#f3ecdc;padding:18mm 10mm 14mm 12mm;display:flex;flex-direction:column}
.pl .side .cap{color:#b58a3c}
.pl .area{font-weight:300;font-size:34pt;line-height:.95;margin-top:6mm;letter-spacing:-.02em}
.pl .area small{display:block;font-size:12pt;font-weight:500;letter-spacing:.1em;margin-top:2mm;color:#c9c3ad}
.pl .ty{margin-top:8mm;font-size:11pt;font-weight:500}
.pl .grp{margin-top:1.5mm;font-size:8.5pt;color:#c9c3ad}
.pl .rm{margin-top:auto;font-size:7.8pt}
.pl .rm div{display:grid;grid-template-columns:5mm 1fr auto;padding:1.25mm 0;border-bottom:.2mm solid rgba(243,236,220,.15)}
.pl .rm i{font-style:normal;color:#b58a3c;font-weight:600}
.pl .plan{position:absolute;left:66mm;right:10mm;top:16mm;bottom:22mm;display:flex;align-items:center;justify-content:center}
.pl .plan img{max-width:100%;max-height:100%}
.pl .foot{position:absolute;left:66mm;right:10mm;bottom:10mm;display:flex;justify-content:space-between;font-size:6.5pt;letter-spacing:.2em;text-transform:uppercase;color:#8b8f82;border-top:.2mm solid #dcdbd2;padding-top:3mm}
'''
def b_cover():
    return f'''<section class="pg cov"><div class="ph"><img src="img/nc-gate.jpg" style="object-position:60% 50%"></div>
<div class="bar"><div><div class="cap" style="color:#b58a3c">Mənzil kataloqu · 2026</div><h1 style="margin-top:4mm">Nizami <b>City</b></h1><div class="sl">Xoşbəxtliyi inşa edirik · Yasamal, Bakı</div></div>
<img class="mk" src="img/nc-mark-gold.png"></div></section>'''
def b_plan(n, a):
    rm = ''.join(f'<div><i>{i+1}</i><span>{x[0]}</span><b>{az(x[1])}</b></div>' for i, x in enumerate(P[a]))
    return f'''<section class="pg pl"><div class="side"><div class="cap">Mənzil planı</div><div class="area">{ar(a)}<small>KV. METR</small></div>
<div class="ty">{otaq(a)} mənzil</div><div class="grp">{GN[grp(a)]}</div><div class="rm">{rm}</div></div>
<div class="plan"><img src="{img(a)}"></div><div class="foot"><span>Nizami City</span><span>{n:02d}</span></div></section>'''

# ============ C — «Landşaft albom»: A4 üfüqi, sol yarı plan, sağ yarı məlumat ============
CSS_C = '''
@page{size:297mm 210mm;margin:0}
.pg{width:297mm;height:210mm;background:#efe9dc;color:#232a1c;font-family:MS,sans-serif}
.cap{font-size:6.5pt;letter-spacing:.26em;text-transform:uppercase;font-weight:600;color:#9a7a3e}
.cov .ph{position:absolute;left:0;top:0;bottom:0;width:190mm}
.cov .ph img{width:100%;height:100%;object-fit:cover}
.cov .tx{position:absolute;left:204mm;right:14mm;top:22mm;bottom:16mm;display:flex;flex-direction:column}
.cov .mk{width:20mm}
.cov h1{font-family:CG;font-weight:500;font-size:42pt;line-height:1;margin-top:auto}
.cov h1 i{color:#9a7a3e}
.cov p{font-size:8pt;line-height:1.6;color:#585c4e;margin-top:6mm}
.pl .lf{position:absolute;left:0;top:0;bottom:0;width:178mm;background:#fbf8f1;display:flex;align-items:center;justify-content:center;padding:14mm}
.pl .lf img{max-width:100%;max-height:100%}
.pl .rt{position:absolute;left:192mm;right:14mm;top:18mm;bottom:14mm;display:flex;flex-direction:column}
.pl .area{font-family:CG;font-weight:500;font-size:54pt;line-height:1;margin-top:4mm}
.pl .area small{font-size:20pt;color:#9a7a3e}
.pl .ty{font-family:CG;font-style:italic;font-size:15pt;color:#585c4e}
.pl .rm{margin-top:6mm;font-size:8pt}
.pl .rm div{display:grid;grid-template-columns:5mm 1fr auto;padding:1.2mm 0;border-bottom:.2mm solid #d8cfbc}
.pl .rm i{font-style:normal;color:#9a7a3e;font-weight:600}
.pl .ft{margin-top:auto;display:flex;justify-content:space-between;font-size:6.5pt;letter-spacing:.2em;text-transform:uppercase;color:#8b8a7c}
'''
def c_cover():
    return f'''<section class="pg cov"><div class="ph"><img src="img/nc-entrance.jpg" style="object-position:40% 50%"></div>
<div class="tx"><img class="mk" src="img/nc-mark-olive.png"><div class="cap" style="margin-top:6mm">Mənzil kataloqu · 2026</div><h1>Nizami<br><i>City</i></h1><p>{INTRO}</p></div></section>'''
def c_plan(n, a):
    rm = ''.join(f'<div><i>{i+1}</i><span>{x[0]}</span><b>{az(x[1])} m²</b></div>' for i, x in enumerate(P[a]))
    return f'''<section class="pg pl"><div class="lf"><img src="{img(a)}"></div><div class="rt"><div class="cap">{GN[grp(a)]}</div>
<div class="area">{ar(a)} <small>m²</small></div><div class="ty">{otaq(a)} mənzil</div><div class="rm">{rm}</div>
<div class="ft"><span>Nizami City</span><span>{n:02d}</span></div></div></section>'''

def build():
    css = FONTS + BASE
    s = '129.00'
    if D == 'a':
        css += CSS_A; pages = [a_cover(), a_plan(9, s), a_sec(4, 'AE', 1)]
    elif D == 'b':
        css += CSS_B; pages = [b_cover(), b_plan(9, s)]
    else:
        css += CSS_C; pages = [c_cover(), c_plan(9, s)]
    open(f'nc-{D}.html', 'w').write(f'<!doctype html><html lang="az"><meta charset="utf-8"><title>Nizami City — Mənzil kataloqu 2026</title><style>{css}</style><body>{"".join(pages)}</body></html>')
build()
