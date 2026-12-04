#!/usr/bin/env python3
"""LUX komendant.html + sakin.html -> ph/komendant.html + ph/sakin.html (Pilot Həyat Kommunal).
Məlumat "ph" sxemindədir; icazələr ph_*; dizayn Pilot Həyat (krem / tünd yaşıl #2f5d50, Inter).
LUX komendant və ya sakin tətbiqi yeniləndikdə bu skripti yenidən işə salın: python3 ph/build.py"""
import re, pathlib, sys
R = pathlib.Path(__file__).resolve().parent.parent
s = ''

def rep(a, b, cnt=None, must=True):
    global s
    c = s.count(a)
    if must and c == 0:
        sys.exit('TAPILMADI: ' + a[:80])
    if cnt is not None and c != cnt:
        sys.exit(f'SAY {c}!={cnt}: ' + a[:80])
    s = s.replace(a, b)

# LUX terrakota -> Pilot Həyat yaşılı; isti krem -> neytral krem
CMAP = {
 '#ba4d2c':'#2f5d50','#9a3c20':'#244a40','#b1381f':'#244a40','#a4331c':'#244a40','#ab4424':'#3b6e60','#bf5330':'#3b6e60','#c9603c':'#4d8272',
 '#6b2e1a':'#17302a','#8a3418':'#17302a','#f0a283':'#b9d8cd','#e89a78':'#b9d8cd','#e9b39d':'#b9d8cd','#e0a58c':'#7fb5a3',
 '#251712':'#14130f','#2a1d14':'#14130f','#1d1611':'#0f1a16','#3a1d0d':'#0f1a16','#25120a':'#0c1512','#1b0d06':'#08100d',
 '#efe6df':'#efece4','#f1ece6':'#f1eee7','#f3ebe3':'#f1eee7','#f3e7dc':'#f1eee7','#fbf7f3':'#fffdf9','#fffdfb':'#fffdf9',
 '#eadfd3':'#e6e2d8','#e8c9b8':'#cfe1da','#f7f2ec':'#f6f4ef','#f6f1ec':'#f6f4ef','#d8c3b0':'#cfcabd','#d6c7b8':'#cfcabd','#e7d8ca':'#e3dfd4',
 '#5a4032':'#3a3830','#8a7a6f':'#6b675e','#8b7a6b':'#6b675e','#b8a28f':'#a39e92','#6f6056':'#55524a','#5e4e44':'#55524a',
 '#fbe6dd':'#e3efea','#f1ddd1':'#dcebe5','#cd6440':'#2f5d50','#cf6743':'#2f5d50','#d9795a':'#4d8272',
}
RGBA = [('rgba(90,45,25,', 'rgba(20,19,15,'), ('rgba(90,40,20,', 'rgba(20,19,15,'), ('rgba(60,30,15,', 'rgba(20,19,15,'), ('rgba(40,22,12,', 'rgba(20,19,15,'),
        ('rgba(37,23,18,', 'rgba(20,19,15,'), ('rgba(42,29,20,', 'rgba(20,19,15,'), ('rgba(154,60,32,', 'rgba(47,93,80,'), ('rgba(186,77,44,', 'rgba(47,93,80,'),
        ('rgba(224,122,85,', 'rgba(127,181,163,'), ('rgba(214,140,108,', 'rgba(127,181,163,')]

WRAP = """<script>
/* Pilot Həyat Kommunal: ph sxemi, yol */
var KPATH=/^\\/ph\\//.test(location.pathname)?'/ph/komendant':'/komendant';
var SPATH=/^\\/ph\\//.test(location.pathname)?'/ph/sakin':'/sakin';
function phWrap(c){var s=c.schema('ph'),PUB={office_push_subs:1,lux_profiles:1,lux_kv:1};return {from:function(t){return PUB[t]?c.from(t):s.from(t);},rpc:function(n,a,o){return n==='office_push_key'?c.rpc(n,a,o):s.rpc(n,a,o);},storage:c.storage,auth:c.auth,functions:c.functions,channel:function(){return c.channel.apply(c,arguments);},removeChannel:function(){return c.removeChannel.apply(c,arguments);},_c:c};}
</script>
"""
THEME = """<style id="phTheme">
:root{--serif:Inter,-apple-system,system-ui,sans-serif;--sans:Inter,-apple-system,system-ui,sans-serif}
h1,h2,h3,.brand,.serif{font-family:Inter,-apple-system,system-ui,sans-serif!important;letter-spacing:-.01em;font-weight:600}
::selection{background:#2f5d50;color:#fff}
</style>
"""

def brand():
    rep('LUX Residence Komendantlığı', 'Pilot Həyat Kommunal', must=False)
    rep('LUX Residence komendantlığı', 'Pilot Həyat Kommunal', must=False)
    rep('LUX RESIDENCE', 'PILOT HƏYAT', must=False)
    rep('LUX Residence', 'Pilot Həyat', must=False)
    rep('@sakin.luxresidence.az', '@sakin.pilothayat.az')

def colors():
    global s
    for a, b in CMAP.items():
        s = re.sub(re.escape(a) + r'\b', b, s, flags=re.I)
    for a, b in RGBA:
        s = s.replace(a, b)

def inject():
    global s
    i = s.find('<script')
    s = s[:i] + WRAP + s[i:]
    s = s.replace('</head>', THEME + '</head>', 1)

# ================= komendant =================
s = (R / 'komendant.html').read_text(); n0 = len(s)
rep('<title>LUX Residence — Komendantlıq', '<title>Pilot Həyat — Kommunal')
brand()
rep('href="komendant.webmanifest"', 'href="/ph/komendant.webmanifest"', must=False)
rep('href="/komendant.webmanifest"', 'href="/ph/komendant.webmanifest"', must=False)
s = re.sub(r'<link rel="apple-touch-icon"[^>]*>', '<link rel="apple-touch-icon" href="/assets/ph/apple-touch.png"><link rel="icon" href="/assets/ph/mark.svg">', s, count=1)
s = s.replace('theme-color" content="#efe6df', 'theme-color" content="#2f5d50')
rep('url(/assets/km/bg.jpg)', 'url(/assets/ph/kmbg.jpg)')
rep('content:"LX"', 'content:"";background:#2f5d50 url(/assets/ph/mark.svg) center/100% no-repeat!important')
rep("location.href='/komendant'", "location.href=KPATH")
rep("location.origin+'/komendant?g='", "location.origin+KPATH+'?g='")
rep("location.origin+'/komendant\\nGiriş: '", "location.origin+KPATH+'\\nGiriş: '")
rep("location.origin+'/komendant</b>", "location.origin+KPATH+'</b>")
rep("luxAuth({perms:['komendant','komendant_kassa','sakin'],title:'Komendantlıq'", "luxAuth({perms:['ph_komendant','ph_komendant_kassa','ph_sakin'],title:'Kommunal',sub:'Pilot Həyat · sakin və ya komendantlıq hesabı ilə daxil olun',bg:'#f6f4ef',logo:'/assets/ph/logo.png'")
rep("accent:'#ba4d2c',onReady:function(c,me){sb=c;", "accent:'#2f5d50',onReady:function(c,me){sb=phWrap(c);")
rep("CASH=me.is_admin||p.indexOf('komendant_kassa')>=0;STAFF=CASH||p.indexOf('komendant')>=0;RES=!STAFF&&p.indexOf('sakin')>=0;",
    "CASH=me.is_admin||p.indexOf('ph_komendant_kassa')>=0;STAFF=CASH||p.indexOf('ph_komendant')>=0;RES=!STAFF&&p.indexOf('ph_sakin')>=0;")
rep("p.indexOf('komendant_kassa')>=0||p.indexOf('komendant_akt')>=0", "p.indexOf('ph_komendant_kassa')>=0||p.indexOf('ph_komendant_akt')>=0")
rep("perms:['sakin']", "perms:['ph_sakin']")
rep("invoke('km-notify'", "invoke('ph-km-notify'")
rep("var p=u.id+'/'+Date.now()", "var p='ph/'+u.id+'/'+Date.now()")
rep("var p='docs/'+Date.now()", "var p='ph/docs/'+Date.now()")
rep("var path='acts/'+Date.now()", "var path='phacts/'+Date.now()")
for l in sorted(set(re.findall(r"location\.origin\+'/sakin[^']{0,12}'", s))): print('  sakin yolu:', l)
s = s.replace("location.origin+'/sakin?p='", "location.origin+SPATH+'?p='").replace("location.origin+'/sakin'", "location.origin+SPATH")
inject(); colors()
(R / 'ph' / 'komendant.html').write_text(s)
print('komendant:', n0, '->', len(s))
s = s.replace('luxresidence.az/sakin', 'kommunal.pilothayat.az/sakin')
(R / 'ph' / 'komendant.html').write_text(s)
for m in sorted(set(re.findall(r"(?i)lux[ _-]?residence[^<\"']{0,30}|luxresidence\.az[^\"'<]{0,30}", s))): print('  LUX qalıb:', m)

# ================= sakin =================
s = (R / 'sakin.html').read_text(); n0 = len(s)
brand()
rep('«LUX Sakin»', '«Pilot Həyat»')
rep('<link rel="manifest" href="/sakin.webmanifest">', '<link rel="manifest" href="/ph/sakin.webmanifest">')
rep('<link rel="apple-touch-icon" href="/favicon-192.png">', '<link rel="apple-touch-icon" href="/assets/ph/apple-touch.png"><link rel="icon" href="/assets/ph/mark.svg">')
rep('src="/assets/logo-dark.png"', 'src="/assets/ph/logo.png"')
rep("$('lgLogo').src='/assets/logo-white.png'", "$('lgLogo').src='/assets/ph/logo.png'")
rep("var sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true}});",
    "var sb=phWrap(supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true}}));")
rep("invoke('km-notify'", "invoke('ph-km-notify'")
rep("var p=u.id+'/'+Date.now()", "var p='ph/'+u.id+'/'+Date.now()")
rep("'sakin_unit'", "'ph_sakin_unit'", must=False)
# kartla ödəniş (Kapital Bank) — LUX-da hələ yoxdur, yalnız burada
rep("""'<div class="card" style="opacity:.75"><h3>Kartla onlayn</h3><p style="margin:0;color:var(--mut)">Bank kartı ilə birbaşa ödəniş qoşulma mərhələsindədir.</p></div>'+""",
    """'<div class="card"><h3>Kartla onlayn</h3><p style="margin:0 0 12px;color:var(--mut)">Ödəniş Kapital Bankın təhlükəsiz səhifəsində aparılır. Kart məlumatı bu tətbiqdə saxlanmır.</p><label class="fld"><span>Məbləğ, ₼</span><input class="inp" id="cpAmt" type="number" inputmode="decimal" min="1" step="0.01" value="'+(b>0.009?b.toFixed(2):'')+'" style="flex:none;padding:13px 14px"></label><button class="btn" id="cpBtn" style="width:100%" onclick="cardPay()">Kartla ödə</button>'+(window.PAYCFG&&PAYCFG.env==='test'?'<p class="note" style="margin-top:12px">Sınaq rejimi: real pul çıxılmır.</p>':'')+'</div>'+""", cnt=1)
rep("go(VIEWS[h]?h:'home',true);});}).catch(err);}", "go(VIEWS[h]?h:'home',true);cardBack();});}).catch(err);}", cnt=1)
PAYJS = """
/* ---------- kartla ödəniş (Kapital Bank, ph-pay) ---------- */
var PAYCFG=null,PAYSEEN=false;
function phPay(body){return sb.auth.getSession().then(function(s){var t=s&&s.data&&s.data.session&&s.data.session.access_token;if(!t)throw new Error('Yenidən daxil olun');
  return fetch(SB_URL+'/functions/v1/ph-pay',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+t},body:JSON.stringify(body)});}).then(function(r){return r.json();}).then(function(d){if(!d||d.error)throw new Error((d&&d.error)||'Xəta baş verdi');return d;});}
function cardPay(){var u=cu(),a=parseFloat(String($('cpAmt').value).replace(',','.'));if(!u)return;if(!(a>=1)){toast('Məbləği yazın (ən azı 1 ₼)');return;}
 var b=$('cpBtn');b.disabled=true;b.textContent='Bank səhifəsi açılır…';
 phPay({action:'create',unit_id:u.id,amount:a,return:location.origin+SPATH}).then(function(d){location.href=d.url;}).catch(function(e){b.disabled=false;b.textContent='Kartla ödə';toast(e.message);});}
function cardBack(){var q=new URLSearchParams(location.search),id=+q.get('pay');
 if(!PAYCFG)phPay({action:'config'}).then(function(d){PAYCFG=d;}).catch(function(){});
 if(!id){if(PAYSEEN)return;PAYSEEN=true;phPay({action:'pending'}).then(function(d){if((d.orders||[]).some(function(o){return o.status==='paid';})){toast('Kartla ödənişiniz qəbul edildi');boot();}}).catch(function(){});return;}
 PAYSEEN=true;history.replaceState(history.state,'',location.pathname+'#pay');
 sheet('<h3>Ödəniş yoxlanılır…</h3><p style="color:var(--mut);margin:0">Bankdan cavab gözlənilir.</p>');
 phPay({action:'check',id:id}).then(function(d){var ok=d.status==='paid',bad=d.status==='failed';
  sheet('<h3>'+(ok?'Ödəniş qəbul edildi':bad?'Ödəniş alınmadı':'Ödəniş hələ təsdiqlənməyib')+'</h3><p style="color:var(--mut);margin:0 0 16px">'+(ok?az(Number(d.amount))+(d.receipt_no?' · qəbz №'+d.receipt_no:''):bad?'Kartınızdan məbləğ çıxılmayıb. Yenidən cəhd edə bilərsiniz.':'Bank cavabı gecikir. Bir neçə dəqiqəyə avtomatik yoxlanacaq, balansınız yenilənəcək.')+'</p><button class="btn" style="width:100%" onclick="closeSheet()">Bağla</button>');
  if(ok)boot();}).catch(function(e){sheet('<h3>Yoxlamaq alınmadı</h3><p style="color:var(--mut);margin:0 0 16px">'+esc(e.message)+'</p><button class="btn" style="width:100%" onclick="closeSheet()">Bağla</button>');});}
"""
rep("/* ---------- XİDMƏTLƏR ---------- */", PAYJS + "\n/* ---------- XİDMƏTLƏR ---------- */", cnt=1)
SMAP = {'#f6f1eb':'#f6f4ef','#fffdfa':'#fffdf9','#251712':'#14130f','#7d6c62':'#6b675e','#ebe2d8':'#e6e2d8','#ba4d2c':'#2f5d50','#f3e7de':'#e3efea',
        '#16100d':'#0f1512','#211915':'#171f1b','#f3ebe4':'#f1eee7','#a8988d':'#a39e92','#33271f':'#26302b','#d9693f':'#7fb5a3','#2c201a':'#1c2a25','#2d211b':'#1f2a25','#341d19':'#1f2a25'}
for a, b in SMAP.items():
    s = re.sub(re.escape(a) + r'\b', b, s, flags=re.I)
i = s.find('<script')
s = s[:i] + WRAP + s[i:]
s = s.replace('</head>', THEME.replace('</style>', '@media (prefers-color-scheme:dark){:root{--acc-ink:#0f1a16}}\n</style>') + '</head>', 1)
(R / 'ph' / 'sakin.html').write_text(s)
print('sakin:', n0, '->', len(s))
for m in sorted(set(re.findall(r"(?i)lux[ _-]?residence[^<\"']{0,30}|luxresidence\.az[^\"'<]{0,30}|logo-(?:dark|white)[^\"']*", s))): print('  LUX qalıb:', m)
