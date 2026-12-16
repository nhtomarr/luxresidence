import sys,asyncio
from playwright.async_api import async_playwright
async def main(name,scale):
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page(viewport={'width':900,'height':1200},device_scale_factor=scale)
        await pg.goto(f'file://{__import__("os").getcwd()}/{name}.html');await pg.wait_for_timeout(800)
        for i,el in enumerate(await pg.query_selector_all('.pg')):
            await el.screenshot(path=f'/tmp/kat/{name}-{i+1:02d}.jpg',type='jpeg',quality=82)
        await b.close()
asyncio.run(main(sys.argv[1],float(sys.argv[2]) if len(sys.argv)>2 else 1))
