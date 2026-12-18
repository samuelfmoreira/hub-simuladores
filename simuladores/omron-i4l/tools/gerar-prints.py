"""Gera as imagens do guia (guia/*.jpg) a partir do próprio simulador rodando em http://localhost:3461.
Uso: ./tools/servidor-teste.sh ; python3 tools/gerar-prints.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.path.join(os.path.dirname(__file__), '..', 'guia'); os.makedirs(BASE, exist_ok=True)
URL = 'http://localhost:3461/?gancho=1&captura=1'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 1680, 'height': 940}); erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        ev = pg.evaluate; esp = pg.wait_for_timeout
        await ev("localStorage.clear(); localStorage.setItem('i4l.visto2','true')"); await pg.reload(); await esp(2500)
        async def foto(nome, sel=None, q=88):
            alvo = pg.locator(sel) if sel else pg
            await alvo.screenshot(path=os.path.join(BASE, nome + '.jpg'), type='jpeg', quality=q); print('ok', nome, flush=True)
        cmd = lambda c: ev('(c) => window.__sim.cmd(c)', c)
        doc = lambda d: ev(f"window.__sim.abreDoc('{d}')")
        clica = lambda s: ev(f"document.querySelector('{s}').click()")
        so3d = lambda on: ev(f"document.body.classList.toggle('sem-paineis', {str(on).lower()}); window.dispatchEvent(new Event('resize'))")
        vista = lambda v: ev(f"window.__sim.cena.vista('{v}', true)")
        await foto('01-tela-inicial')
        await clica('#btFP'); await esp(400); await foto('02-front-panel', '#winFP')
        # robô parado, de perto, o envelope visto de cima, a célula, os painéis e o painel de rede
        await ev("document.querySelector('#winFP').hidden = true"); await so3d(True); await vista('robo'); await esp(900); await foto('03-robo', '#cenaBox')
        await ev("window.__sim.cena.alterna('envelope', true); window.__sim.cena.alterna('locs', true); window.__sim.cena.alterna('carenagem', false); window.__sim.cena.vista('cima', true)")
        await ev("fetch('api/vars').then(r => r.json()).then(v => window.__sim.cena.poeLocs(v.filter(x => x.t === 'loc')))"); await esp(900); await foto('04-envelope', '#cenaBox')
        await ev("window.__sim.cena.alterna('envelope', false); window.__sim.cena.alterna('locs', false); window.__sim.cena.alterna('carenagem', true)"); await vista('geral'); await esp(700); await foto('05-celula-3d', '#cenaBox')
        await vista('painel'); await esp(700); await foto('06-paineis-3d', '#cenaBox')
        await vista('rede'); await esp(700); await foto('19-rede-es-3d', '#cenaBox')
        await so3d(False); await vista('geral')
        # energiza e faz jog pelo V+ Jog Control
        await cmd({'tipo': 'hp'}); await esp(700); await ev("document.querySelector('#winFP').hidden = false"); await esp(300); await foto('07-high-power-pedido', '#winFP')
        await cmd({'tipo': 'hp'}); await cmd({'tipo': 'fp', 'acao': 'hp'}); await esp(500); await ev("document.querySelector('#winFP').hidden = true")
        await cmd({'tipo': 'jog', 'modo': 'joint', 'eixo': 0, 'sinal': 1, 'pct': 60}); await esp(900); await cmd({'tipo': 'jog'}); await esp(400); await foto('08-jog', '#jogc')
        await doc('vars'); await esp(500); await foto('09-variaveis', '#ace')
        await clica('#tscAbas [data-t=io]'); await esp(400); await foto('10-io-watcher', '#tsc')
        await clica('#tscAbas [data-t=vfp]'); await esp(400); await foto('23-virtual-front-panel', '#tsc'); await clica('#tscAbas [data-t=task]')
        await doc('ctrl'); await esp(500); await foto('21-controller-settings', '#ace')
        # T20 em modo World
        await clica('#btT20'); await esp(500)
        for _ in range(2):
            await ev("document.querySelector('#t20Corpo [data-k=jogmode]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}))"); await esp(100)
            await ev("document.querySelector('#t20Corpo [data-k=jogmode]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true}))")
        await ev("document.querySelector('#t20Corpo [data-k=f1]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}))"); await esp(600); await foto('11-pendant-t20', '#winT20')
        await cmd({'tipo': 'pend', 'acao': 'modo', 'v': 'comp'}); await ev("document.querySelector('#winT20').hidden = true")
        # botão Simular: o CLP virtual roda o ciclo do template
        await cmd({'tipo': 'hp', 'on': False}); await esp(600); await clica('#btSimular'); await esp(11000)
        await doc('prog:rob.pick'); await esp(700); await foto('20-simular'); await foto('12-editor', '#ace'); await foto('13-task-manager', '#tsc')
        await cmd({'tipo': 'monitor', 'linha': 'status'}); await cmd({'tipo': 'monitor', 'linha': 'where'}); await doc('mon'); await esp(700); await foto('14-monitor', '#ace')
        await clica('#btCel'); await esp(600); await foto('15-celula-janela', '#winCel'); await ev("document.querySelector('#winCel').hidden = true")
        await ev("window.__sim.cena.alterna('rastro', true)"); await so3d(True); await vista('pega'); await esp(6000); await foto('16-ciclo', '#cenaBox'); await so3d(False); await vista('geral')
        await clica('#btRede'); await esp(1500); await foto('17-comunicacao-clp', '#winRede'); await ev("document.querySelector('#winRede').hidden = true")
        await clica('#btBan'); await esp(600); await foto('18-bancada', '#winBan'); await ev("document.querySelector('#winBan').hidden = true")
        # depuração: breakpoint no rob.place
        await cmd({'tipo': 'bp', 'prog': 'rob.place', 'linha': 5}); await esp(5000); await doc('prog:rob.place'); await esp(800); await foto('22-depuracao', '#ace')
        await cmd({'tipo': 'bp', 'acao': 'limpar'}); await cmd({'tipo': 'tarefa', 'acao': 'continuar', 'n': 0})
        print('erros de página:', erros or 'nenhum'); await b.close()
asyncio.run(main())
