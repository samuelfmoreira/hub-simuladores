"""Tira fotos da tela do simulador (Chrome com swiftshader). Uso: python3 foto.py saida.png [largura altura] [js a executar]"""
import sys, asyncio
from playwright.async_api import async_playwright
async def main():
    saida = sys.argv[1]; w = int(sys.argv[2]) if len(sys.argv) > 2 else 1500; h = int(sys.argv[3]) if len(sys.argv) > 3 else 900
    js = sys.argv[4] if len(sys.argv) > 4 else ''
    url = sys.argv[5] if len(sys.argv) > 5 else 'http://localhost:3461/?gancho=1&captura=1'
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': w, 'height': h})
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: erros.append('console: ' + m.text) if m.type == 'error' else None)
        await pg.goto(url); await pg.wait_for_timeout(2500)
        if js:
            r = await pg.evaluate(js)
            if r is not None: print('js ->', r)
            await pg.wait_for_timeout(1500)
        await pg.screenshot(path=saida)
        print('erros:', erros if erros else 'nenhum')
        await b.close()
asyncio.run(main())
