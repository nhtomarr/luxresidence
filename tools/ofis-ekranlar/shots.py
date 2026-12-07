import h, json, subprocess, time, sys
RECTS={}
JS="""(items)=>items.map(function(it){var el=null;
 if(it.sel){el=document.querySelector(it.sel);}
 else{var best=null;document.querySelectorAll('body *').forEach(function(e){if(e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return;var t=(e.innerText||'').trim();if(t&&t.indexOf(it.text)>=0){var r=e.getBoundingClientRect();if(r.width>0&&r.height>0&&(!best||r.width*r.height<best.a))best={e:e,a:r.width*r.height};}});el=best&&best.e;
  if(el&&it.up){for(var i=0;i<it.up;i++)el=el.parentElement;}}
 if(!el)return null;var r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height];})"""
def shot(name, variant, actions, items, full=False):
    subprocess.run(['python3','data.py',json.dumps(variant)],check=True)
    def st(pg):
        for a in actions:
            if isinstance(a,str): pg.evaluate(a)
            elif isinstance(a,tuple) and a[0]=='click': pg.get_by_text(a[1], exact=a[2] if len(a)>2 else False).first.click()
            elif isinstance(a,tuple) and a[0]=='sleep': time.sleep(a[1])
            elif isinstance(a,tuple) and a[0]=='file': pg.set_input_files(a[1],a[2])
            time.sleep(1.2)
        pg.evaluate("()=>{var st=document.createElement('style');st.textContent='*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}';document.head.appendChild(st);}")
        time.sleep(3)
        RECTS[name]=pg.evaluate(JS, items)
    errs=h.run([st], f'raw-{name}.png')
    errs=[e for e in errs if 'MIME' not in e]
    print(name, RECTS[name], errs[:3])
    json.dump(RECTS, open(f'rects-{name}.json','w'))
SHOTS={
 'home-in':({'in':False,'pending':False},[], [{'text':'Aylıq plan','up':3},{'text':'Gəlişi qeyd et'},{'text':'İcazə al'},{'text':'gün işə gəlmisiniz','up':2},{'text':'Davamiyyətim: əvvəlki aylara bax'}]),
 'home-out':({'in':True,'pending':True},[], [{'text':'Gəliş: 08:54'},{'text':'Çıxışı qeyd et'},{'text':'Qısa çıxış (iş vaxtı)'},{'text':'gözləyir','up':1}]),
 'qr':({'in':False,'pending':False},[('click','Gəlişi qeyd et')], [{'sel':'#cam'},{'sel':'#camMsg'}]),
 'outing':({'in':True,'pending':False},[('click','Qısa çıxış (iş vaxtı)')], [{'sel':'#modal .mbox, #mbox'}]),
 'perm':({'in':True,'pending':False},[('click','İcazə al',True)], [{'text':'Nə üçün','up':1},{'text':'Nə qədər','up':1},{'text':'Hansı gün','up':1},{'text':'Səbəb','up':1}]),
 'leave':({'in':True,'pending':True,'vac':True},["()=>show('leave')"], [{'sel':'#lvKpi'},{'text':'+ Yeni sorğu'},{'sel':'#lvList'}]),
 'newreq':({'in':True,'pending':False},["()=>show('leave')",('click','+ Yeni sorğu'),"()=>{['lF','lTo'].forEach(function(i){var e=document.getElementById(i);if(e){e.type='text';e.value='07.12.2026';}})}"], [{'sel':'#lT'},{'sel':'#lF'},{'sel':'#lTo'}]),
 'plan-none':({'in':True,'plan':'none'},["()=>show('plans')"], [{'sel':'.plsteps'}]),
 'plan-ok':({'in':True,'plan':'approved'},["()=>show('plans')"], [{'sel':'.plsteps'}]),
 'history':({'in':True},[('click','Davamiyyətim: əvvəlki aylara bax')], [{'text':'Düzəliş istə'},{'text':'Əvvəlki'},{'text':'vaxtında','up':1},{'text':'22 dəq gec','up':1}]),
 'd-none':({'in':True,'plan':'none'},["()=>show('plans')"],[{'sel':'.plsteps'},{'sel':'#plNew'},{'text':'Excel-dən yüklə'},{'sel':'#plSend'}]),
 'd-import':({'in':True,'plan':'none'},["()=>show('plans')",('file','#plXlsx','/home/claude/shots/plan-dekabr.xlsx'),('sleep',1)],[{'sel':'#plBody'},{'sel':'#plSend'}]),
 'd-ok':({'in':True,'plan':'approved'},["()=>show('plans')"],[{'sel':'.plsteps'},{'text':'50% icra','up':0},{'text':'Sakin müsahibələrinin','up':1},{'text':'+ qeyd'}]),
 'more':({'in':True},[('click','Daha',True)], [{'text':'Bölmələr','up':2}]),
}
if __name__=='__main__':
    import os
    if os.environ.get('LOC'): h.LOCALE=os.environ['LOC']
    if os.environ.get('DESK'): h.VIEW={'width':1440,'height':900}; h.MOBILE=False
    for n in (sys.argv[1:] or SHOTS.keys()):
        v,a,i=SHOTS[n]
        try: shot(n,v,a,i)
        except Exception as e: print(n,'XƏTA',str(e)[:300])
