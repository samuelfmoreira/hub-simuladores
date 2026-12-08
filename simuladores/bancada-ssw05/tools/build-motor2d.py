"""Gera public/js/motor2d-data.js: a "foto" do motor 3D visto de frente, usada no desenho do painel 2D.
Só é preciso rodar de novo se o modelo do motor mudar (depois de tools/build-motor3d.js).
Uso:
  1) node server.js          (em outro terminal; porta 3001)
  2) python3 tools/build-motor2d.py
Requer: pip install playwright && python -m playwright install chromium
"""
import asyncio, json, os
from playwright.async_api import async_playwright

BASE = os.environ.get('SSW_URL', 'http://localhost:3001/')
DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'js', 'motor2d-data.js')
BOX = [-202, 206, -104, 104]   # mm do modelo: [xMin, xMax, yMin, yMax] (X = eixo do motor)
PX_MM = 3

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page()
        await pg.goto(BASE)
        await pg.wait_for_function('!!window.View3D', timeout=30000)
        url = await pg.evaluate('([box, px]) => View3D.motorPicture(box, px)', [BOX, PX_MM])
        await b.close()
    if not url or not url.startswith('data:image/'):
        raise SystemExit('não consegui gerar a imagem do motor')
    with open(DEST, 'w', encoding='utf8') as f:
        f.write('/* Gerado por tools/build-motor2d.py — não edite à mão. Motor visto de frente (mm do modelo em "box"). */\n')
        f.write('window.SSW_MOTOR2D = ' + json.dumps({'box': BOX, 'url': url}) + ';\n')
    print('OK: public/js/motor2d-data.js —', round(os.path.getsize(DEST) / 1024), 'kB')

asyncio.run(main())
