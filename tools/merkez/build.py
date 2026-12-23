# merkez.html-i şablondan yığır: xəritə fraqmenti + Supabase ünvanı və açıq (anon) açar lux-auth.js-dən götürülür.
import re
s=open('tools/merkez/merkez.tpl.html',encoding='utf-8').read()
ak=re.search(r"var K='([^']+)'",open('assets/lux-auth.js',encoding='utf-8').read()).group(1)
out=s.replace('%%MAP%%',open('tools/merkez/mapfrag.html',encoding='utf-8').read()).replace('%%SUPA%%','https://avqchschbbltnnasabdm.supabase.co').replace('%%ANON%%',ak)
open('merkez.html','w',encoding='utf-8').write(out)
