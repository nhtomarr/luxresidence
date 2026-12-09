import json, base64, time, re, sys
LOCALE='az-AZ'
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
UID='11111111-2222-3333-4444-555555555555'
def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
JWT=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":UID,"role":"authenticated","exp":4102444800,"aud":"authenticated","email":"numune@pilothayat.az"})+'.sig'
USER={"id":UID,"aud":"authenticated","role":"authenticated","email":"numune@pilothayat.az","app_metadata":{},"user_metadata":{},"created_at":"2026-10-01T00:00:00Z"}
SESSION={"access_token":JWT,"token_type":"bearer","expires_in":3600,"expires_at":4102444800,"refresh_token":"x","user":USER}
seen={}
def DATA(): 
    try: return json.load(open('data.json'))
    except Exception: return {}
def handler(route, req):
    u=urlparse(req.url); p=u.path
    if '/auth/v1/' in p:
        if p.endswith('/user'): return route.fulfill(status=200, content_type='application/json', body=json.dumps(USER))
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(SESSION))
    if '/functions/v1/' in p: return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
    if '/storage/v1/' in p: return route.fulfill(status=200, content_type='application/json', body='[]')
    if '/rest/v1/' in p:
        name=p.split('/rest/v1/')[1]
        key=name
        seen[key]=seen.get(key,0)+1
        D=DATA()
        if req.method not in ('GET','HEAD') and not name.startswith('rpc/'):
            return route.fulfill(status=201, content_type='application/json', body='[]')
        val=D.get(name, None)
        acc=req.headers.get('accept','')
        if name.startswith('rpc/'):
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(val))
        rows=val if isinstance(val,list) else ([] if val is None else [val])
        # sadə filtr: eq
        q=parse_qs(u.query)
        for k,v in q.items():
            if k in ('select','order','limit','offset','or','and'): continue
            for vv in v:
                if vv.startswith('eq.'):
                    want=vv[3:]; rows=[r for r in rows if str(r.get(k)).lower()==want.lower()] if rows and k in rows[0] else rows
        if 'vnd.pgrst.object' in acc:
            if rows: return route.fulfill(status=200, content_type='application/vnd.pgrst.object+json', body=json.dumps(rows[0]))
            return route.fulfill(status=406, content_type='application/json', body=json.dumps({"code":"PGRST116","message":"no rows","details":"0 rows","hint":None}))
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(rows), headers={'content-range':'0-%d/%d'%(max(len(rows)-1,0),len(rows))})
    return route.continue_()
import os
VIEW={'width':1440,'height':900} if os.environ.get('DESK') else {'width':390,'height':844}; MOBILE=not os.environ.get('DESK')
def run(steps, out):
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--lang='+LOCALE])
        ctx=b.new_context(viewport=VIEW, device_scale_factor=2 if MOBILE else 1.5, is_mobile=MOBILE, has_touch=MOBILE, locale=LOCALE, timezone_id='Asia/Baku', service_workers='block', permissions=['notifications','camera','geolocation'], geolocation={'latitude':40.39,'longitude':49.86})
        ctx.add_init_script("localStorage.setItem('sb-avqchschbbltnnasabdm-auth-token', %s);localStorage.setItem('lux_remember','1');" % json.dumps(json.dumps(SESSION)))
        ctx.route('https://ofis.pilothayat.az/bg.js', lambda r,q: r.fulfill(status=200, content_type='application/javascript', body=open('/home/claude/luxresidence/bg.js').read()))
        import os
        if os.environ.get('LOCAL'):
            R='/home/claude/luxresidence'
            def loc(r,q):
                pth=urlparse(q.url).path
                f=R+('/ofis.html' if pth in ('/','') else pth)
                if not os.path.isfile(f): return r.continue_()
                ct={'js':'application/javascript','css':'text/css','html':'text/html','webp':'image/webp','png':'image/png','svg':'image/svg+xml'}.get(f.rsplit('.',1)[-1],'application/octet-stream')
                return r.fulfill(status=200, content_type=ct, body=open(f,'rb').read())
            ctx.route(re.compile(r'https://ofis\.pilothayat\.az/(\?.*)?$|https://ofis\.pilothayat\.az/assets/.*'), loc)
        ctx.route(re.compile(r'https://avqchschbbltnnasabdm\.supabase\.co/.*'), handler)
        pg=ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append('C:'+m.text[:200]) if m.type=='error' else None)
        pg.goto('https://ofis.pilothayat.az/', wait_until='domcontentloaded')
        pg.wait_for_function("()=>{var a=document.getElementById('app');return a&&getComputedStyle(a).display!=='none'}", timeout=60000)
        time.sleep(4)
        pg.evaluate("()=>{var b=document.getElementById('bootload');if(b)b.remove();var l=document.getElementById('luxAuth');if(l)l.style.display='none';var g=document.getElementById('pushGate');if(g)g.remove();var st=document.createElement('style');st.textContent='*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}';document.head.appendChild(st);var c=document.getElementById('tClock');if(c)c.textContent=window.__CLOCK||'09:12';}")
        time.sleep(1)
        for st in steps: st(pg)
        pg.screenshot(path=out)
        b.close()
        return errs
if __name__=='__main__':
    errs=run([], 'probe.png'); print('errors',errs[:10]); print(json.dumps(seen,indent=0)[:3000])
