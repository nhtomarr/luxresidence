# LUX Residence — fərdi mənzil kataloqu (A4, HTML → PDF), sıfırdan.
# İstifadə: python3 gen.py <a|b|c> [sample]   → out-<d>.html
import sys
exec(open('../kataloq/data.py').read())  # G, A: mənzillər və otaq siyahıları (təqdimatdan)

D = sys.argv[1] if len(sys.argv) > 1 else 'a'
SAMPLE = len(sys.argv) > 2
R = '../../assets/'          # repo assets
# Təqdimatdakı (noyabr 2026) sahələr; sayt şəkilləri bəzi B1 planları üçün başqa adla saxlanıb
PLAN = {a[3]: a[3] for a in A}
NO = {'b36': {'111.64':1,'70.37':2,'134.33':3,'73.42':4,'150.66':5,'174.53':6},
      'b911': {'124.70':1,'138.06':2,'72.61':3,'72.52':4,'138.14':5,'123.55':6},
      'b1': {'128.43':1,'187.93':2,'245.72':3,'157.54':4}}
FLOORS = {'b36': '14 və 16 mərtəbəli', 'b911': '14 mərtəbəli', 'b1': '20 mərtəbəli'}
KEY = {'b36': '../kataloq/key-b36.png', 'b911': '../kataloq/key-b911.png', 'b1': '../kataloq/key-b1.png'}
SECT_PHOTO = {'b36': 'img/img1-hd.jpg', 'b911': 'img/3d-gunduz.jpg', 'b1': 'img/img6.jpg'}
SECT_FIT = {'b1': 'object-fit:contain;background:#14100d'}
OTAQ = {1: '1 otaqlı', 2: '2 otaqlı', 3: '3 otaqlı', 4: '4 otaqlı'}
def az(x): return f'{x:,.2f}'.replace(',', ' ').replace('.', ',')
def ar(s): return s.replace('.', ',')

FONTS_SPEC = [('PF','normal','400','playfair-display-{r}-400-normal'),('PF','normal','500','playfair-display-{r}-500-normal'),
  ('PF','italic','400','playfair-display-{r}-400-italic'),('PF','italic','500','playfair-display-{r}-500-italic'),
  ('IN','normal','400','inter-{r}-400-normal'),('IN','normal','500','inter-{r}-500-normal'),('IN','normal','600','inter-{r}-600-normal'),
  ('CG','normal','500','cormorant-garamond-{r}-500-normal'),('CG','italic','500','cormorant-garamond-{r}-500-italic'),
  ('JM','normal','100 800','jetbrains-mono-{r}-wght-normal')]
RANGES = {'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
          'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-02AF,U+0304,U+0308,U+0329,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'}
FONTS = ''.join(f"@font-face{{font-family:{f};font-style:{st};font-weight:{w};src:url(fonts/{fn.format(r=r)}.woff2) format('woff2');unicode-range:{RANGES[r]}}}\n" for f,st,w,fn in FONTS_SPEC for r in RANGES)
BASE = '''
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#cfcac3}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:lining-nums tabular-nums}
.pg{width:210mm;height:297mm;position:relative;overflow:hidden;break-after:page;margin:0 auto 6mm}
@media print{.pg{margin:0}}
sup{font-size:.52em;vertical-align:.75em;line-height:0}
img{display:block}
.cover-img,.full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
'''

INTRO = ('Bakının prestijli məkanlarından birində yerləşən Lux Residence komfort, müasir memarlıq '
         'və premium yaşayış standartlarını bir araya gətirir.')
INTRO2 = ('4,2 hektar ərazidə inşa edilən, 14, 16 və 20 mərtəbəli 11 binadan ibarət yaşayış kompleksi '
          'yüksək keyfiyyətli tikinti materialları və müasir texnologiyalarla fərqlənir.')
FEAT = ['Ərazinin 77,8%-i açıq məkanlar üçün ayrılıb', 'Geniş yaşıllıq və istirahət zonaları',
        'Uşaq oyun meydançaları və bağça', 'Fitness mərkəzləri', 'Futbol meydançası',
        'Marketlər və ticarət obyektləri', 'Mənzilləri azad planlama imkanı']
ADDR = 'Ələsgər Ələkbərov, Mikayıl Müşfiq, Seyfəddin Dağlı və İsmayıl bəy Qutqaşınlı küçələrinin kəsişməsi'
PHONES = ['+994 50 809 00 88', '+994 50 700 00 88']

# ======================================================================
# A — «Terrakota qalereya»: krem kağız, brendin terrakotası, böyük fotolar
# ======================================================================
CSS_A = '''
.pg{background:#f5efe7;color:#2a1c14;font-family:IN,sans-serif}
.acc{color:#b4462a}
.lbl{font-size:7pt;letter-spacing:.24em;text-transform:uppercase;font-weight:500}
.ser{font-family:PF,serif}
.foot{position:absolute;left:16mm;right:16mm;bottom:10mm;display:flex;justify-content:space-between;font-size:7pt;letter-spacing:.14em;text-transform:uppercase;color:#9a8a7b}
.foot b{font-weight:500;color:#b4462a}
/* üz */
.cov .ph{position:absolute;left:0;right:0;top:0;height:205mm}
.cov .ph img{width:100%;height:100%;object-fit:cover}
.cov .band{position:absolute;left:0;right:0;bottom:0;height:92mm;padding:13mm 16mm 0;display:grid;grid-template-columns:1fr 34mm;column-gap:10mm}
.cov h1{font-family:PF;font-weight:500;font-size:40pt;line-height:1.02;letter-spacing:-.01em}
.cov h1 em{font-style:italic;font-weight:400;color:#b4462a}
.cov .s{margin-top:5mm;font-size:9.5pt;line-height:1.55;color:#6e5f52;max-width:110mm}
.cov .logo{align-self:start;width:34mm}
.cov .yr{position:absolute;left:16mm;right:16mm;bottom:10mm;border-top:1px solid #dfd2c4;padding-top:3.5mm;display:flex;justify-content:space-between;font-size:7pt;letter-spacing:.2em;text-transform:uppercase;color:#9a8a7b}
.cov .tag{position:absolute;top:14mm;left:16mm;color:#fff;font-size:7pt;letter-spacing:.26em;text-transform:uppercase}
/* haqqında */
.abt .ph{position:absolute;right:0;top:0;width:88mm;height:297mm}
.abt .ph img{width:100%;height:100%;object-fit:cover}
.abt .tx{position:absolute;left:16mm;top:20mm;width:94mm}
.abt h2{font-family:PF;font-weight:500;font-size:28pt;line-height:1.08;margin-top:6mm}
.abt h2 em{font-style:italic;font-weight:400;color:#b4462a}
.abt p{font-size:10pt;line-height:1.65;color:#4c3e33;margin-top:6mm}
.abt .nums{margin-top:10mm;display:grid;grid-template-columns:1fr 1fr;gap:7mm 8mm;border-top:1px solid #dfd2c4;padding-top:7mm}
.abt .nums b{display:block;font-family:PF;font-weight:500;font-size:28pt;line-height:1;color:#b4462a}
.abt .nums span{display:block;margin-top:1.5mm;font-size:8pt;color:#6e5f52;line-height:1.4}
.abt ul{list-style:none;margin-top:9mm}
.abt li{font-size:9.5pt;padding:2.3mm 0;border-bottom:1px solid #e6dbcf;display:flex;gap:4mm;color:#3b2d23}
.abt li i{font-style:normal;color:#b4462a;font-family:PF;width:5mm}
/* foto səhifəsi */
.gal .t{position:absolute;left:0;right:0;top:0;height:178mm}
.gal .b1{position:absolute;left:0;top:184mm;width:103mm;height:113mm}
.gal .b2{position:absolute;right:0;top:184mm;width:101mm;height:113mm}
.gal img{width:100%;height:100%;object-fit:cover}
.gal .cap{position:absolute;left:16mm;top:150mm;color:#fff}
.gal .cap h3{font-family:PF;font-weight:400;font-style:italic;font-size:26pt;line-height:1.1}
.pho .cap{position:absolute;left:16mm;right:16mm;bottom:16mm;color:#fff}.pho .cap .lbl{color:#f3d9c9}.pho .cap h3{font-family:PF;font-weight:400;font-style:italic;font-size:30pt;line-height:1.1;margin-top:3mm}
.pho:after{content:'';position:absolute;left:0;right:0;bottom:0;height:90mm;background:linear-gradient(180deg,rgba(20,12,8,0),rgba(20,12,8,.55))}.pho .cap{z-index:2}
/* bölmə */
.sec .ph{position:absolute;left:0;right:0;top:0;height:150mm}
.sec .ph img{width:100%;height:100%;object-fit:cover}
.sec .no{position:absolute;left:16mm;top:160mm;font-family:PF;font-size:9pt;color:#b4462a;letter-spacing:.2em}
.sec h2{position:absolute;left:16mm;top:168mm;font-family:PF;font-weight:500;font-size:40pt;line-height:1}
.sec .fl{position:absolute;left:16mm;top:189mm;font-family:PF;font-style:italic;font-size:13pt;color:#7d6c5e}
.sec .key{position:absolute;left:16mm;right:16mm;top:204mm;height:70mm;display:flex;align-items:center;justify-content:center}
.sec .key img{max-width:100%;max-height:100%;mix-blend-mode:multiply}
/* plan */
.pl .hd{position:absolute;left:16mm;right:16mm;top:15mm;display:flex;justify-content:space-between;align-items:flex-start}
.pl .ty{font-family:PF;font-style:italic;font-size:15pt;color:#7d6c5e}
.pl .area{font-family:PF;font-weight:500;font-size:60pt;line-height:.95;letter-spacing:-.02em;margin-top:1mm}
.pl .area small{font-size:22pt;font-weight:400;margin-left:2mm;color:#7d6c5e}
.pl .meta{text-align:right;font-size:7pt;letter-spacing:.2em;text-transform:uppercase;color:#9a8a7b;line-height:2}
.pl .meta b{display:block;font-family:PF;font-size:22pt;letter-spacing:0;color:#b4462a;font-weight:500;line-height:1}
.pl .plan{position:absolute;left:14mm;right:14mm;top:58mm;height:148mm;display:flex;align-items:center;justify-content:center}
.pl .plan img{max-width:100%;max-height:100%;filter:drop-shadow(0 4mm 5mm rgba(60,35,20,.16))}
.pl .rm{position:absolute;left:16mm;right:16mm;top:214mm;border-top:1px solid #2a1c14;padding-top:3mm;columns:2;column-gap:12mm}
.pl .rm div{display:grid;grid-template-columns:7mm 1fr auto;align-items:baseline;padding:1.35mm 0;border-bottom:1px solid #e6dbcf;break-inside:avoid;font-size:9pt}
.pl .rm div i{font-style:normal;font-weight:600;color:#b4462a;font-size:7.5pt}
.pl .rm div b{font-weight:600}
.pl .rm .tt{border-bottom:0;border-top:1px solid #2a1c14;margin-top:1mm}.pl .rm .tt span,.pl .rm .tt b{color:#b4462a;font-weight:600}
/* arxa */
.bk{background:#b4462a!important;color:#fbf3ea}
.bk .logo{position:absolute;left:50%;top:70mm;transform:translateX(-50%);width:46mm}
.bk .q{position:absolute;left:0;right:0;top:150mm;text-align:center;font-family:PF;font-style:italic;font-size:22pt}
.bk .c{position:absolute;left:30mm;right:30mm;top:185mm;text-align:center;font-size:10pt;line-height:1.9}
.bk .c b{display:block;font-family:PF;font-weight:500;font-size:20pt;letter-spacing:.02em;line-height:1.35}
.bk .c p{margin-top:8mm;color:#f3d9c9}
.bk .w{position:absolute;left:16mm;right:16mm;bottom:12mm;display:flex;justify-content:space-between;font-size:7.5pt;letter-spacing:.22em;text-transform:uppercase;color:#f3d9c9;border-top:1px solid rgba(251,243,234,.35);padding-top:4mm}
'''
def foot_a(n, t): return f'<div class="foot"><span><span lang="en">Lux Residence</span> · {t}</span><b>{n:02d}</b></div>'

def a_cover():
    return f'''<section class="pg cov"><div class="ph"><img src="img/img2-hd.jpg" style="object-position:50% 40%"></div>
<div class="tag">Mənzil kataloqu · 2026</div>
<div class="band"><div><h1>Zövqlü insanların<br><em>seçimi</em></h1><p class="s">{INTRO}</p></div>
<img class="logo" src="{R}brand/logo/lux-residence-saquli-rust.png"></div>
<div class="yr"><span>Yasamal · Bakı</span><span>luxresidence.az</span></div></section>'''

def a_about(n):
    nums = [('4,2 ha', 'ərazi'), ('11', 'yaşayış binası'), ('14–20', 'mərtəbə'), ('77,8%', 'açıq məkan və yaşıllıq')]
    return f'''<section class="pg abt"><div class="ph"><img src="img/tower-3-8.jpg" style="object-position:60% 50%"></div>
<div class="tx"><div class="lbl acc">Layihə haqqında</div><h2>Şəhərin mərkəzində<br><em>sakit həyat</em></h2>
<p>{INTRO} {INTRO2}</p>
<div class="nums">{''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a,b in nums)}</div>
<ul>{''.join(f'<li><i>{i+1:02d}</i>{f}</li>' for i,f in enumerate(FEAT[1:]))}</ul></div>{foot_a(n,'Layihə').replace('class="foot"','class="foot" style="right:104mm"')}</section>'''

def a_gal(n):
    return f'''<section class="pg gal"><div class="t"><img src="img/img4.jpg" style="object-position:62% 50%"></div>
<div class="cap"><div class="lbl" style="color:#f3d9c9">Memarlıq</div><h3>Hər detalda<br>zövq və rahatlıq</h3></div>
<div class="b1"><img src="img/kalk_hero.jpg" style="object-position:40% 50%"></div><div class="b2"><img src="img/img3.jpg" style="object-position:66% 50%"></div>
</section>'''

def a_photo(n, img, lbl, cap, pos='50% 50%'):
    return f'''<section class="pg pho"><img class="full" src="{img}" style="object-position:{pos}">
<div class="cap"><div class="lbl">{lbl}</div><h3>{cap}</h3></div></section>'''

def a_sec(n, g, idx):
    name, _ = G[g]
    cnt = sum(1 for a in A if a[0] == g)
    return f'''<section class="pg sec"><div class="ph" style="background:#14100d"><img src="{SECT_PHOTO[g]}" style="{SECT_FIT.get(g,'')}"></div>
<div class="no">BÖLMƏ {idx:02d} · {cnt} PLAN</div><h2>{name}</h2><div class="fl">{FLOORS[g]} · mərtəbə planı</div>
<div class="key"><img src="{KEY[g]}"></div>{foot_a(n, name)}</section>'''

def a_plan(n, a):
    g, r, s, f, rooms = a
    tot = sum(x[1] for x in rooms)
    rm = ''.join(f'<div><i>{(i+1) if g != "b1" else "·"}</i><span>{x[0]}</span><b>{az(x[1])} m²</b></div>' for i, x in enumerate(rooms))
    rm += f'<div class="tt"><i></i><span>Ümumi sahə</span><b>{ar(s)} m²</b></div>'
    return f'''<section class="pg pl"><div class="hd"><div><div class="ty">{OTAQ[r]} mənzil</div>
<div class="area">{ar(s)}<small>m²</small></div></div>
<div class="meta">{G[g][0]}<b>№ {NO[g][s]}</b>mənzil</div></div>
<div class="plan"><img src="{R}plans/{f}.webp"></div>
<div class="rm">{rm}</div>{foot_a(n, G[g][0] + ' · ' + OTAQ[r])}</section>'''

def a_back():
    return f'''<section class="pg bk"><img class="logo" src="{R}brand/logo/lux-residence-saquli-white.png">
<div class="q">Zövqlü insanların seçimi</div>
<div class="c"><b>{PHONES[0]}<br>{PHONES[1]}</b><p>{ADDR}</p></div>
<div class="w"><span>luxresidence.az</span><span>@luxresidence.az</span></div></section>'''

# ======================================================================
# B — «Gecə şəhəri»: tünd espresso, qızılı vurğu, gecə renderləri
# ======================================================================
CSS_B = '''
.pg{background:#17120f;color:#efe6da;font-family:IN,sans-serif}
.gd{color:#c9a46c}
.lbl{font-size:7pt;letter-spacing:.26em;text-transform:uppercase;font-weight:500;color:#c9a46c}
.foot{position:absolute;left:16mm;right:16mm;bottom:10mm;display:flex;justify-content:space-between;font-size:7pt;letter-spacing:.16em;text-transform:uppercase;color:#8a7d70;border-top:1px solid #3a302a;padding-top:3mm}
.foot b{font-weight:500;color:#c9a46c}
.cov .ph{position:absolute;inset:0}
.cov .ph img{width:100%;height:100%;object-fit:cover}
.cov .sh{position:absolute;left:0;right:0;bottom:0;height:130mm;background:linear-gradient(180deg,rgba(23,18,15,0),#17120f 62%)}
.cov .logo{position:absolute;left:16mm;top:16mm;width:30mm}
.cov .tx{position:absolute;left:16mm;right:16mm;bottom:30mm}
.cov h1{font-family:CG;font-weight:500;font-size:54pt;line-height:.95;margin-top:5mm}
.cov h1 em{font-style:italic;color:#c9a46c}
.cov .s{margin-top:6mm;font-size:9.5pt;line-height:1.6;color:#b9ad9f;max-width:120mm}
.cov .yr{position:absolute;left:16mm;right:16mm;bottom:12mm;display:flex;justify-content:space-between;font-size:7pt;letter-spacing:.22em;text-transform:uppercase;color:#8a7d70}
.abt .ph{position:absolute;left:0;right:0;top:0;height:120mm}
.abt .ph img{width:100%;height:100%;object-fit:cover}
.abt .tx{position:absolute;left:16mm;right:16mm;top:132mm;display:grid;grid-template-columns:1fr 1fr;gap:10mm}
.abt h2{font-family:CG;font-weight:500;font-size:34pt;line-height:1;margin-top:4mm}
.abt h2 em{font-style:italic;color:#c9a46c}
.abt p{font-size:9.5pt;line-height:1.7;color:#c4b8aa;margin-top:5mm}
.abt .nums{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.abt .nums div{border-top:1px solid #3a302a;padding-top:3mm}
.abt .nums b{display:block;font-family:CG;font-weight:500;font-size:30pt;line-height:1;color:#c9a46c}
.abt .nums span{font-size:8pt;color:#a39687}
.abt ul{list-style:none;grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;column-gap:10mm;margin-top:2mm}
.abt li{font-size:9pt;padding:2.4mm 0;border-bottom:1px solid #2e2621;color:#d9cfc2}
.abt li:before{content:"";display:inline-block;width:1.4mm;height:1.4mm;background:#c9a46c;transform:rotate(45deg);margin:0 3mm .5mm 0}
.pl .hd{position:absolute;left:16mm;right:16mm;top:16mm;display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #3a302a;padding-bottom:5mm}
.pl .area{font-family:CG;font-weight:500;font-size:62pt;line-height:.9}
.pl .area small{font-size:22pt;color:#c9a46c;margin-left:2mm}
.pl .ty{font-family:CG;font-style:italic;font-size:17pt;color:#c9a46c;margin-bottom:1mm}
.pl .meta{text-align:right;font-size:7pt;letter-spacing:.2em;text-transform:uppercase;color:#8a7d70;line-height:2.1}
.pl .meta b{display:block;font-family:CG;font-size:26pt;color:#efe6da;letter-spacing:0;font-weight:500;line-height:1}
.pl .plan{position:absolute;left:12mm;right:12mm;top:56mm;height:150mm;display:flex;align-items:center;justify-content:center}
.pl .plan img{max-width:100%;max-height:100%;filter:drop-shadow(0 6mm 10mm rgba(0,0,0,.55))}
.pl .rm{position:absolute;left:16mm;right:16mm;top:214mm;columns:2;column-gap:12mm}
.pl .rm div{display:grid;grid-template-columns:7mm 1fr auto;padding:1.35mm 0;border-bottom:1px solid #2e2621;font-size:9pt;color:#d9cfc2;break-inside:avoid}
.pl .rm i{font-style:normal;color:#c9a46c;font-size:7.5pt;font-weight:600}
.pl .rm b{font-weight:500;color:#efe6da}
'''
def foot_b(n, t): return f'<div class="foot"><span><span lang="en">Lux Residence</span> · {t}</span><b>{n:02d}</b></div>'
def b_cover():
    return f'''<section class="pg cov"><div class="ph"><img src="img/img2-hd.jpg" style="object-position:55% 35%"></div><div class="sh"></div>
<img class="logo" src="{R}brand/logo/lux-residence-saquli-white.png">
<div class="tx"><div class="lbl">Mənzil kataloqu · 2026</div><h1>Zövqlü insanların<br><em>seçimi</em></h1><p class="s">{INTRO}</p></div>
<div class="yr"><span>Yasamal · Bakı</span><span>luxresidence.az</span></div></section>'''
def b_about(n):
    nums = [('4,2 ha', 'ərazi'), ('11', 'yaşayış binası'), ('14–20', 'mərtəbə'), ('77,8%', 'açıq məkan')]
    return f'''<section class="pg abt"><div class="ph"><img src="img/3d-gece.jpg"></div>
<div class="tx"><div><div class="lbl">Layihə haqqında</div><h2>Şəhərin işığında<br><em>sakit həyat</em></h2><p>{INTRO2}</p></div>
<div class="nums">{''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a,b in nums)}</div>
<ul>{''.join(f'<li>{f}</li>' for f in FEAT[1:])}</ul></div>{foot_b(n,'Layihə')}</section>'''
def b_plan(n, a):
    g, r, s, f, rooms = a
    rm = ''.join(f'<div><i>{i+1}</i><span>{x[0]}</span><b>{az(x[1])} m²</b></div>' for i, x in enumerate(rooms))
    return f'''<section class="pg pl"><div class="hd"><div><div class="ty">{OTAQ[r]} mənzil</div><div class="area">{ar(s)}<small>m²</small></div></div>
<div class="meta">{G[g][0]}<b>№ {NO[g][s]}</b></div></div>
<div class="plan"><img src="{R}plans/{f}.webp"></div><div class="rm">{rm}</div>{foot_b(n, G[g][0])}</section>'''

# ======================================================================
# C — «Memar albomu»: çertyoj kağızı, nazik xətlər, ştamp, mono yazılar
# ======================================================================
CSS_C = '''
.pg{background:#f3f0e9;color:#1f1d1a;font-family:IN,sans-serif}
.pg:before{content:"";position:absolute;inset:8mm;border:.35mm solid #1f1d1a;pointer-events:none}
.grid{position:absolute;inset:8mm;background-image:linear-gradient(rgba(31,29,26,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(31,29,26,.05) 1px,transparent 1px);background-size:5mm 5mm}
.mono{font-family:JM,monospace}
.lbl{font-family:JM,monospace;font-size:6.8pt;letter-spacing:.12em;text-transform:uppercase;color:#5f5a52}
.acc{color:#b4462a}
.st{position:absolute;right:8mm;bottom:8mm;width:96mm;border-left:.35mm solid #1f1d1a;border-top:.35mm solid #1f1d1a;display:grid;grid-template-columns:1fr 1fr 18mm;font-family:JM,monospace;font-size:6.5pt;background:#f3f0e9}
.st div{border-right:.2mm solid #1f1d1a;border-bottom:.2mm solid #1f1d1a;padding:1.4mm 2mm;line-height:1.35}
.st div:nth-child(3n){border-right:0}
.st span{display:block;color:#7a746b;font-size:5.5pt;letter-spacing:.1em;text-transform:uppercase}
.st b{font-weight:600;font-size:7.5pt}
.st .big{grid-row:span 2;display:flex;flex-direction:column;justify-content:center;align-items:center;border-bottom:0}
.st .big b{font-family:PF;font-size:18pt;font-weight:500;color:#b4462a}
.cov .win{position:absolute;left:18mm;right:18mm;top:18mm;height:170mm;border:.35mm solid #1f1d1a}
.cov .win img{width:100%;height:100%;object-fit:cover;filter:saturate(.92)}
.cov .cm{position:absolute;width:6mm;height:6mm;border-color:#b4462a;border-style:solid}
.cov h1{position:absolute;left:18mm;top:198mm;font-family:PF;font-weight:500;font-size:38pt;line-height:1.02}
.cov h1 em{font-style:italic;font-weight:400;color:#b4462a}
.cov .s{position:absolute;left:18mm;top:232mm;width:90mm;font-size:8.5pt;line-height:1.6;color:#4a463f}
.cov .logo{position:absolute;right:20mm;top:198mm;width:26mm}
.cov .dim{position:absolute;left:18mm;right:18mm;top:191mm;height:3mm;border-left:.2mm solid #b4462a;border-right:.2mm solid #b4462a}
.cov .dim:before{content:"";position:absolute;left:0;right:0;top:50%;border-top:.2mm solid #b4462a}
.cov .dim span{position:absolute;left:50%;top:-1.6mm;transform:translateX(-50%);background:#f3f0e9;padding:0 2mm;font-family:JM;font-size:6pt;color:#b4462a}
.pl .hd{position:absolute;left:16mm;top:16mm;right:16mm;display:flex;justify-content:space-between}
.pl .area{font-family:PF;font-weight:500;font-size:54pt;line-height:.95;margin-top:2mm}
.pl .area small{font-size:20pt;font-weight:400;color:#5f5a52;margin-left:2mm}
.pl .ty{font-family:PF;font-style:italic;font-size:14pt;color:#b4462a}
.pl .plan{position:absolute;left:16mm;right:16mm;top:54mm;height:128mm;display:flex;align-items:center;justify-content:center;background:#fbfaf6;border:.2mm solid #1f1d1a}
.pl .plan img{max-width:92%;max-height:92%}
.pl .plan .n{position:absolute;left:3mm;top:2.5mm}
.pl .plan .ax{position:absolute;right:3mm;bottom:2.5mm}
.pl .rm{position:absolute;left:16mm;top:188mm;width:92mm;font-size:8.3pt}
.pl .rm div{display:grid;grid-template-columns:7mm 1fr auto;padding:1.15mm 0;border-bottom:.2mm dashed #a9a296}
.pl .rm i{font-style:normal;font-family:JM;color:#b4462a;font-size:7pt}
.pl .rm b{font-family:JM;font-weight:500;font-size:7.8pt}
.pl .rm .t{border-bottom:0;border-top:.35mm solid #1f1d1a;margin-top:1mm;padding-top:1.6mm}
.pl .key{position:absolute;left:116mm;right:16mm;top:188mm;height:44mm;display:flex;align-items:center;justify-content:center;border:.2mm solid #1f1d1a;background:#fbfaf6}
.pl .key img{max-width:92%;max-height:88%;mix-blend-mode:multiply;filter:grayscale(1) contrast(1.1)}
'''
def stamp(a, n):
    g, r, s, f, rooms = a
    return f'''<div class="st"><div><span>Layihə</span><b>LUX RESIDENCE</b></div><div><span>Bina</span><b>{G[g][0]}</b></div><div class="big"><span>Vərəq</span><b>{n:02d}</b></div>
<div><span>Mənzil tipi</span><b>{OTAQ[r]}</b></div><div><span>Ümumi sahə</span><b>{ar(s)} m²</b></div></div>'''
def c_cover():
    corners = ''.join(f'<i class="cm" style="{p}"></i>' for p in [
        'left:15mm;top:15mm;border-width:.5mm 0 0 .5mm', 'right:15mm;top:15mm;border-width:.5mm .5mm 0 0',
        'left:15mm;top:185mm;border-width:0 0 .5mm .5mm', 'right:15mm;top:185mm;border-width:0 .5mm .5mm 0'])
    return f'''<section class="pg cov"><div class="grid"></div><div class="win"><img src="img/img1-hd.jpg" style="object-position:50% 40%"></div>{corners}
<div class="dim"><span>4,2 ha · 11 bina · 14 / 16 / 20 mərtəbə</span></div>
<h1>Mənzil<br><em>kataloqu</em></h1><img class="logo" src="{R}brand/logo/lux-residence-saquli-ink.png">
<p class="s">{INTRO}</p>
<div class="st" style="width:96mm"><div><span>Layihə</span><b>LUX RESIDENCE</b></div><div><span>Ünvan</span><b>Yasamal, Bakı</b></div><div class="big"><span>Buraxılış</span><b>26</b></div>
<div><span>Sənəd</span><b>Mənzil planları</b></div><div><span>Tarix</span><b>12.2026</b></div></div></section>'''
def c_plan(n, a):
    g, r, s, f, rooms = a
    tot = sum(x[1] for x in rooms)
    rm = ''.join(f'<div><i>{i+1:02d}</i><span>{x[0]}</span><b>{az(x[1])}</b></div>' for i, x in enumerate(rooms))
    return f'''<section class="pg pl"><div class="grid"></div><div class="hd"><div><div class="lbl">{G[g][0]} · Mənzil № {NO[g][s]}</div>
<div class="area">{ar(s)}<small>m²</small></div><div class="ty">{OTAQ[r]} mənzil</div></div></div>
<div class="plan"><span class="lbl n">Mənzil planı</span><img src="{R}plans/{f}.webp"><span class="lbl ax">↑ Şimal</span></div>
<div class="rm"><div class="lbl" style="margin-bottom:1.5mm;display:block">Eksplikasiya, m²</div>{rm}</div>
<div class="key"><img src="{KEY[g]}"></div>{stamp(a, n)}</section>'''

# ---------------- yığım ----------------
def build():
    css, pages = FONTS + BASE, []
    sample = [a for a in A if a[2] == '134.33'][0]
    if D == 'a':
        css += CSS_A
        if SAMPLE:
            pages = [a_cover(), a_plan(9, sample), a_sec(5, 'b36', 1)]
        else:
            n = 2; pages = [a_cover(), a_about(2), a_gal(3)]; n = 4; idx = 0
            for g in ['b36', 'b911', 'b1']:
                if g == 'b911':
                    pages.append(a_photo(n, 'img/3d-gece.jpg', 'Axşam', 'Şəhərin işıqları<br>pəncərənizdə', '50% 40%')); n += 1
                idx += 1; pages.append(a_sec(n, g, idx)); n += 1
                for a in sorted([x for x in A if x[0] == g], key=lambda x: float(x[2])):
                    pages.append(a_plan(n, a)); n += 1
            pages.append(a_back())
    elif D == 'b':
        css += CSS_B; pages = [b_cover(), b_plan(9, sample), b_about(2)]
    else:
        css += CSS_C; pages = [c_cover(), c_plan(9, sample)]
    open(f'out-{D}.html', 'w').write(f'<!doctype html><html lang="az"><title>LUX Residence — Mənzil kataloqu 2026</title><meta charset="utf-8"><style>{css}</style><body>{"".join(pages)}</body></html>')

build()
