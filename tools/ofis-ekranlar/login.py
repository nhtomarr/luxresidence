import time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, service_workers='block')
    p=c.new_page(); p.goto('https://ofis.pilothayat.az/', wait_until='networkidle'); time.sleep(3)
    p.evaluate("()=>{var b=document.getElementById('bootload');if(b)b.remove();}")
    print(p.evaluate("()=>[...document.querySelectorAll('#luxAuth input,#luxAuth button')].map(e=>{var r=e.getBoundingClientRect();return e.tagName+' '+(e.placeholder||e.textContent).slice(0,20)+' '+[r.left,r.top,r.width,r.height].map(Math.round)})"))
    p.screenshot(path='login.png'); b.close()
