"""Teste de fumaça de navegador (Playwright/Chromium) — versão servidor e versão HTML offline.
Uso:
  1) npm install                      (uma vez)
  2) node server.js   (em outro terminal; porta 3400)
  3) npm run build-offline            (gera dist/simulador-ssw05.html)
  4) python3 tests/e2e/smoke.py
Requer: pip install playwright && python -m playwright install chromium
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('SSW_URL', 'http://localhost:3400/')
OFFLINE = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'dist', 'simulador-ssw05.html'))
falhas = []
def check(cond, msg):
    print(('OK   ' if cond else 'FALHA') + ' ' + msg)
    if not cond: falhas.append(msg)

async def abrir(b, url, touch=False):
    ctx = await b.new_context(viewport={'width': 1600, 'height': 950}, has_touch=touch, accept_downloads=True)
    pg = await ctx.new_page(); erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(url); await pg.wait_for_timeout(1500)
    return ctx, pg, erros

async def montar(pg, ex, tap=False):
    click = pg.tap if tap else pg.click
    await click(f'li[data-id="{ex}"]'); await click('#btn-ver-gab'); await pg.wait_for_timeout(300)
    await click(f'.gab-montar[data-ex="{ex}"]'); await pg.wait_for_timeout(400)

async def motor3d(pg):
    """Motor novo (modelo STEP): presente no 2D, no 3D e com o modo "Motor por dentro"."""
    check(await pg.evaluate("!!document.querySelector('#motor-body image')"), 'motor novo aparece no painel 2D')
    await pg.click('.vbtn[data-view="3d"]')
    try: await pg.wait_for_function('window.View3D && View3D.isReady()', timeout=60000)
    except Exception: pass
    check(await pg.evaluate("!!(window.View3D && View3D.isReady() && window.SSW_MOTOR3D && SSW_MOTOR3D.g.length > 10)"), 'vista 3D pronta com a malha do motor')
    await pg.click('#btn-3d-xray'); await pg.wait_for_timeout(600)
    check(await pg.evaluate("View3D.motorXray()"), '"Motor por dentro" liga')
    await pg.click('#btn-3d-xray'); await pg.wait_for_timeout(300)
    check(not await pg.evaluate("View3D.motorXray()"), '"Motor por dentro" desliga')
    if await pg.evaluate("APP_API.engine().motor.n > 1000"):   # motor em regime: rastro de movimento ligado
        check(await pg.evaluate("View3D._debug().meshes.motor.ghosts.some(g => g.im.visible)"), '3D: rastro de movimento com o motor em regime')
        await pg.click('.vbtn[data-view="2d"]'); await pg.wait_for_timeout(400)
        check(await pg.evaluate("document.querySelector('#motor-disc-dot').getAttribute('stroke-dasharray') === 'none' && +document.querySelector('#motor-disc-spokes').getAttribute('opacity') === 0"), '2D: marca do disco vira anel em regime')
    else:
        check(not await pg.evaluate("View3D._debug().meshes.motor.ghosts.some(g => g.im.visible)"), '3D: motor parado é desenhado sólido')
    await pg.click('.vbtn[data-view="2d"]'); await pg.wait_for_timeout(300)

async def servidor(b):
    print('\n== Servidor ==')
    ctx, pg, erros = await abrir(b, BASE)
    check(not await pg.is_visible('#modal-nome'), 'abre sem pedir nome')
    # partida direta (ex08) + verificação + alicate
    await montar(pg, 'ex08')
    await pg.click('#btn-chave'); await pg.wait_for_timeout(300)
    await pg.evaluate("APP_API.engine().setAct('S1',true)"); await pg.wait_for_timeout(300)
    await pg.evaluate("APP_API.engine().setAct('S1',false)"); await pg.wait_for_timeout(2500)
    check(int(float(await pg.evaluate("APP_API.engine().motor.n"))) > 1700, 'partida direta: motor em regime')
    await pg.click('#btn-check'); await pg.wait_for_timeout(1500)
    check('Concluído' in await pg.inner_text('#check-status'), 'verificação do exercício 8')
    await pg.click('#btn-meter'); await pg.click('.mm-pos[data-mode="clamp"]')
    await pg.evaluate("(()=>{const w=APP_API.engine().wires.find(w=>w.a==='KM1.A2'||w.b==='KM1.A2'); Meter.clampWire(w.id)})()"); await pg.wait_for_timeout(400)
    check((await pg.inner_text('#mm-lcd-val')).startswith('0.12'), 'alicate na bobina do KM1 ≈ 0,125 A⎓')
    async with pg.expect_download() as dl: await pg.click('#lc-png')
    check((await dl.value).suggested_filename.endswith('.png'), 'foto do gráfico (PNG)')
    await motor3d(pg)
    check(not erros, 'sem erros de JavaScript: ' + '; '.join(erros[:2]))
    await ctx.close()

    print('\n== Servidor com toque ==')
    ctx, pg, erros = await abrir(b, BASE, touch=True)
    cdp = await ctx.new_cdp_session(pg)
    T = lambda kind, pts: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    r0 = await pg.evaluate("(()=>{const r=document.querySelector('#livechart').getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2, r.x]})()")
    await T('touchStart', [(r0[0], r0[1])])
    for k in range(1, 11): await T('touchMove', [(r0[0] + k * 30, r0[1] - k * 20)]); await pg.wait_for_timeout(16)
    await T('touchEnd', [])
    x1 = await pg.evaluate("document.querySelector('#livechart').getBoundingClientRect().x")
    check(x1 > r0[2] + 200, 'gráfico arrasta com o dedo')
    await pg.tap('#lc-close')
    await montar(pg, 'ex02', tap=True)
    n0 = await pg.evaluate("APP_API.engine().wires.length")
    # ponto de um fio longe de bornes e que é realmente o elemento sob o dedo
    pt = await pg.evaluate("""(()=>{
      const jacks=Object.values(KIT.jacks);
      for (const p of document.querySelectorAll('#wires .wire .wire-core')) {
        const L=p.getTotalLength(), m=p.getScreenCTM();
        for (const f of [0.5,0.4,0.6,0.3,0.7]) {
          const q=p.getPointAtLength(L*f);
          if (Math.min(...jacks.map(j=>Math.hypot(j.x-q.x,j.y-q.y))) < 40) continue;
          const x=q.x*m.a+q.y*m.c+m.e, y=q.x*m.b+q.y*m.d+m.f, el=document.elementFromPoint(x,y);
          if (el && el.closest('.wire')) return [x,y];
        }
      }
      return null; })()""")
    await pg.touchscreen.tap(*pt); await pg.wait_for_timeout(120); await pg.touchscreen.tap(*pt); await pg.wait_for_timeout(300)
    check(await pg.evaluate("APP_API.engine().wires.length") == n0 - 1, 'dois toques no fio apagam')
    await pg.tap('.toast-btn'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("APP_API.engine().wires.length") == n0, '"Desfazer" devolve o fio')
    jp = await pg.evaluate("(()=>{const q=APP_API.jackPos('FONTE.L1b'); const m=document.querySelector('#panel').getScreenCTM(); return [q.x*m.a+q.y*m.c+m.e, q.x*m.b+q.y*m.d+m.f]})()")
    await pg.touchscreen.tap(jp[0] + 4, jp[1] + 3)
    check('Cabo iniciado' in await pg.inner_text('#hint'), 'toque no centro de borne já ocupado inicia cabo')
    check(not erros, 'sem erros de JavaScript (toque)')
    await ctx.close()

async def offline(b):
    print('\n== HTML offline ==')
    if not os.path.exists(OFFLINE[7:]):
        check(False, 'dist/simulador-ssw05.html não existe (rode npm run build-offline)'); return
    ctx, pg, erros = await abrir(b, OFFLINE)
    rede = []
    await ctx.route('**/*', lambda r: (rede.append(r.request.url), asyncio.ensure_future(r.abort())) if r.request.url.startswith('http') else asyncio.ensure_future(r.continue_()))
    check('offline' in await pg.inner_text('#app-ver'), 'cabeçalho mostra "offline"')
    await montar(pg, 'ex02'); await pg.wait_for_timeout(2500)
    await pg.reload(); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("APP_API.engine().wires.length") > 0, 'montagem salva no navegador após recarregar')
    await pg.click('#aluno'); await pg.fill('#inp-nome', 'Ana'); await pg.click('#btn-nome'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("APP_API.engine().wires.length") == 0, 'aluno novo começa com bancada vazia')
    await pg.click('#aluno'); await pg.fill('#inp-nome', 'Bancada'); await pg.click('#btn-nome'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("APP_API.engine().wires.length") > 0, 'voltar para "Bancada" restaura a montagem')
    await motor3d(pg)
    check(not rede, 'nenhuma requisição de rede')
    check(not erros, 'sem erros de JavaScript (offline)')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        await servidor(b); await offline(b)
        await b.close()
    print('\n' + (f'{len(falhas)} FALHA(S)' if falhas else 'Tudo OK'))
    sys.exit(1 if falhas else 0)

asyncio.run(main())
