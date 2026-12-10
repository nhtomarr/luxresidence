# 10.12.2026 — yeni dizayn (hv3) üçün təlim ekranları: telefon + kompüter, avtomatik nömrələnmiş işarələr
import h, json, subprocess, time, sys, os, ann2 as ann
from shots import JS
OUT='/home/claude/shots/v2'; os.makedirs(OUT,exist_ok=True)
FILL_CHOLDE="()=>{openLeave('cholde');setTimeout(function(){var r=document.getElementById('lR');if(r)r.value='Sədərəyə material üçün getmişdim';},300);}"
TXTDATE="()=>{['lF','lTo'].forEach(function(i){var e=document.getElementById(i);if(e&&e.offsetParent){e.type='text';e.value='10.12.2026';}});['lCf','lCt'].forEach(function(i,k){var e=document.getElementById(i);if(e){e.type='text';e.value=k?'13:00':'09:00';}})}"
S={
 'home-in':({'in':False,'pending':False},[],[{'sel':'.hv3-av'},{'sel':'.hv3-bell'},{'sel':'#tBtns'},{'sel':'#tPerm'},{'sel':'.hv3-cards'},{'sel':'#hv3RecW'}]),
 'home-out':({'in':True,'pending':True},[],[{'sel':'#hv3T'},{'sel':'#hv3P'},{'sel':'#tBtns'},{'sel':'#tPerm'}]),
 'home-low':({'in':True,'pending':True},[('late',"()=>{var el=document.querySelector('.hv3-cards'),p=el.parentElement,dy=el.getBoundingClientRect().top-12,done=false;while(p&&p!==document.documentElement){var o=getComputedStyle(p).overflowY;if(p.scrollHeight>p.clientHeight+10&&/(auto|scroll)/.test(o)){p.scrollTop+=dy;done=true;break;}p=p.parentElement;}if(!done){document.scrollingElement.scrollTop+=dy;}}")],[{'sel':'.hv3-cards'},{'sel':'#hv3RecW'},{'sel':'#hv3NxW'},{'sel':'.hv3-q'}]),
 'qr':({'in':False,'pending':False},["()=>document.querySelector('#tBtns button').click()"],[{'sel':'#cam'},{'sel':'#camMsg'}]),
 'outing':({'in':True,'pending':False},[('click','Qısa çıxış (iş vaxtı)')],[{'text':'görüş, bank','up':1},{'text':'iş vaxtından çıxılır','up':1},{'sel':'#mbox input:not([type=hidden]),#mbox textarea'},{'sel':'#mbox .btn:last-of-type, #mbox button.btn'}]),
 'perm':({'in':True,'pending':False},[('click','İcazə al',True)],[{'text':'Nə üçün','up':1},{'text':'Nə qədər','up':1},{'text':'Hansı gün','up':1},{'text':'Səbəb','up':1}]),
 'newreq':({'in':True,'pending':False},["()=>show('leave')",('click','+ Yeni sorğu'),TXTDATE],[{'sel':'#lT'},{'sel':'#lF'},{'sel':'#lTo'},{'sel':'#lR'}]),
 'cholde':({'in':True,'pending':False},[FILL_CHOLDE,TXTDATE],[{'sel':'#lT'},{'sel':'#lF'},{'sel':'#lCw'},{'sel':'#lR'}]),
 'fix':({'in':True,'pending':False},["()=>openLeave('duzelis')",TXTDATE,"()=>{var r=document.getElementById('lR');if(r)r.value='9 dekabrda çıxışı vurmağı unutmuşam, 18:05-də çıxmışam';}"],[{'sel':'#lT'},{'sel':'#lR'}]),
 'history':({'in':True},["()=>meAttOpen()"],[{'text':'İş üçün çöldə idim'},{'text':'Düzəliş istə'}]),
}
D={
 'd-home':({'in':True,'pending':True},[],[{'sel':'#tabs'},{'sel':'.hv3-band'},{'sel':'.checkcard'},{'sel':'.hv3-cards'}]),
 'd-cholde':({'in':True,'pending':False},[FILL_CHOLDE,TXTDATE],[{'sel':'#lT'},{'sel':'#lCw'},{'sel':'#lR'}]),
 'd-newreq':({'in':True,'pending':False,'vac':True},["()=>show('leave')"],[{'sel':'#lvKpi'},{'text':'+ Yeni sorğu'},{'sel':'#lvList'}]),
}
def shot(name,v,acts,items,desk):
    subprocess.run(['python3','data.py',json.dumps(v)],check=True)
    h.VIEW={'width':1440,'height':900} if desk else {'width':390,'height':844}; h.MOBILE=not desk
    R={}
    def st(pg):
        for a in acts:
            if isinstance(a,str): pg.evaluate(a)
            elif a[0]=='click': pg.get_by_text(a[1],exact=a[2] if len(a)>2 else False).first.click()
            elif a[0]=='late': continue
            time.sleep(1.3)
        pg.evaluate("()=>{var st=document.createElement('style');st.textContent='*,*::before,*::after{animation-duration:0s!important;transition:none!important}';document.head.appendChild(st);}")
        time.sleep(2.5)
        for a in acts:
            if isinstance(a,tuple) and a[0]=='late': pg.evaluate(a[1]); time.sleep(1.2)
        R['r']=pg.evaluate(JS,items)
    errs=h.run([st],f'{OUT}/raw-{name}.png')
    print(name,R.get('r'),[e for e in errs if 'MIME' not in e][:2],flush=True)
    s=1.5 if desk else 2; W=1440 if desk else 390
    marks=[]
    for i,r in enumerate(R.get('r') or []):
        if not r or r[3]<4 or r[1]>({'width':1440,'height':900} if desk else {'height':844})['height']-8 or r[1]+r[3]<8: continue
        x,y,w,hh=r
        side=('r' if i%2==0 else 'l') if w>0.6*W else ('l' if x+w/2<W/2 else 'r')
        marks.append({'r':[x,y,w,hh],'n':i+1,'side':side})
    ann.ann(f'{OUT}/raw-{name}.png',f'{OUT}/{name}.png',marks,s=s,rad=56 if not desk else 18)
    json.dump(marks,open(f'{OUT}/{name}.json','w'))
names=sys.argv[1:] or list(S)+list(D)
for n in names:
    if n in S: shot(n,*S[n],False)
    else: shot(n,*D[n],True)
