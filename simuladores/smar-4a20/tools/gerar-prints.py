"""
Gera as imagens do guia (guia/*.jpg) a partir do proprio simulador.
  1) node server.js            (em outro terminal)
  2) python tools/gerar-prints.py [http://127.0.0.1:3470]
Usa Playwright com Chrome/Chromium em software (swiftshader). O gancho de teste e injetado
aqui, na hora de servir o script.js: o pacote nao carrega nenhum window.__ de teste.
"""
import sys, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3470'
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'guia')

def gancho(route):
    r = route.fetch()
    route.fulfill(response=r, body=r.text().replace('cena.selecionado = sel;', 'cena.selecionado = sel; window.__cena = cena; window.__est = () => est;', 1))

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    pg.route('**/script.js', gancho)
    pg.add_init_script("try { localStorage.setItem('smar4a20.visto', '1'); localStorage.setItem('smar4a20.imagem', 'alta'); } catch (e) {}")   # sem o diálogo de primeiros passos
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(3500)
    pg.evaluate('window.__cena.parado = true')                      # laco 3D pausado: so desenha os quadros das fotos

    def clicar(sel):
        # clique feito dentro da pagina: com o desenho por software, o clique "de fora" as vezes fica esperando e trava
        pg.wait_for_selector(sel, state='attached', timeout=15000)
        pg.evaluate("s => document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }))", sel)
    def comando(evento, dados): pg.evaluate("([e, d]) => fetch('/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ evento: e, dados: d }) })", [evento, dados])
    for tag in ['LIT-101', 'FIT-102', 'TIT-103', 'FY-104', 'FY-105']: comando('chave', {'tag': tag, 'chave': None})      # nenhuma chave magnetica esquecida de uma rodada anterior
    def quadros(n=8):
        # um quadro por chamada (o desenho em software nao aguenta rajadas longas); a camera vai direto ao destino
        for _ in range(n):
            pg.evaluate('(() => { const c = window.__cena; if (c.alvoCam) { c.camera.position.copy(c.alvoCam.pos); c.ctrl.target.copy(c.alvoCam.alvo); c.alvoCam = null; } c.parado = false; c.tAnt = performance.now() - 120; c.quadro(); c.parado = true; })()')
            pg.wait_for_timeout(60)
    def foto(nome, n=8, recorte=None):
        pg.wait_for_timeout(400); quadros(n); pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(SAIDA, nome + '.jpg'), type='jpeg', quality=80, timeout=120000, **({'clip': recorte} if recorte else {}))
        print('ok', nome)

    clicar('#btRapido'); clicar('[data-acel="20"]'); pg.wait_for_timeout(6000); clicar('[data-acel="1"]')
    pg.uncheck('#chkTendencia', force=True)
    foto('01-geral')
    clicar('[data-vista="bomba"]'); foto('02-bomba-motor')
    clicar('[data-vista="motor"]'); foto('03-motor-montado', 20)
    pg.fill('#rgExplodir', '100'); pg.dispatch_event('#rgExplodir', 'input'); foto('04-motor-explodido', 30)
    pg.fill('#rgExplodir', '0'); pg.dispatch_event('#rgExplodir', 'input')
    clicar('[data-aba="instrumentos"]'); clicar('#pilulas [data-tag="FIT-102"]')
    foto('05-instrumento-plaqueta-fechada')
    if not pg.evaluate("document.querySelector('#frontal #plaq').classList.contains('aberta')"): clicar('#frontal #plaq')
    pg.wait_for_timeout(400)
    clicar('#frontal .furo[data-chave="Z"]'); pg.wait_for_timeout(1700)
    foto('06-chave-em-z', 20)
    foto('07-frontal', 2, {'x': 1020, 'y': 40, 'width': 420, 'height': 520})
    clicar('#frontal .chave-mag[data-de="Z"]'); clicar('#frontal #plaq')
    clicar('#pilulas [data-tag="FY-105"]'); foto('08-posicionador')
    clicar('[data-vista="tanque"]'); clicar('[data-aba="malhas"]'); foto('09-malhas')
    clicar('[data-vista="geral"]'); clicar('[data-aba="rede"]'); foto('10-rede')
    clicar('[data-aba="operacao"]'); foto('11-operacao', 4)
    clicar('[data-aba="instrumentos"]'); clicar('#pilulas [data-tag="FIT-102"]'); pg.keyboard.press('x'); foto('12-raio-x')
    clicar('#mmSel [data-mm="V"]'); foto('13-multimetro', 2, {'x': 1020, 'y': 40, 'width': 420, 'height': 860})
    pg.keyboard.press('x'); clicar('[data-aba="aula"]'); clicar('#aulaProximo'); foto('14-aula')
    # painel local no 3D e multimetro no 3D (nos bornes do instrumento e nas tomadas do painel)
    pass
    clicar('[data-aba="operacao"]'); pg.uncheck('#chkRotulos', force=True); clicar('[data-vista="painel"]'); foto('15-painel-3d')
    clicar('[data-aba="instrumentos"]'); clicar('#pilulas [data-tag="FIT-102"]'); clicar('#mmSel [data-mm="mA"]'); clicar('#btMm3d'); foto('16-multimetro-3d-bornes', 14)
    clicar('#pilulas [data-tag="LIT-101"]'); clicar('#mmSel [data-mm="R"]'); foto('17-multimetro-3d-painel', 10)
    print('erros de pagina:', erros)
    b.close()
