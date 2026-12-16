import asyncio,os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page()
        await pg.goto(f'file://{os.getcwd()}/out-a.html');await pg.wait_for_timeout(1500)
        await pg.pdf(path='/mnt/user-data/outputs/LUX-Residence-Menzil-kataloqu-2026.pdf',prefer_css_page_size=True,print_background=True)
        await b.close()
asyncio.run(main())
