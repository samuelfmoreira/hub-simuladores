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

    def quadros(n=2):
        pg.evaluate(f'(() => {{ const c = window.__cena; c.parado = false; for (let i = 0; i < {n}; i++) {{ c.tAnt = performance.now() - 50; c.quadro(); }} c.parado = true; }})()')
    def foto(nome, n=2, recorte=None):
        pg.wait_for_timeout(400); quadros(n); pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(SAIDA, nome + '.jpg'), type='jpeg', quality=80, timeout=120000, **({'clip': recorte} if recorte else {}))
        print('ok', nome)

    pg.click('#btRapido'); pg.click('[data-acel="20"]'); pg.wait_for_timeout(6000); pg.click('[data-acel="1"]')
    foto('01-geral')
    pg.click('[data-vista="bomba"]'); foto('02-bomba-motor', 80)
    pg.click('[data-vista="motor"]'); foto('03-motor-montado', 45)
    pg.fill('#rgExplodir', '100'); pg.dispatch_event('#rgExplodir', 'input'); foto('04-motor-explodido', 45)
    pg.fill('#rgExplodir', '0'); pg.dispatch_event('#rgExplodir', 'input')
    pg.click('[data-aba="instrumentos"]'); pg.click('#pilulas [data-tag="FIT-102"]'); quadros(90)
    foto('05-instrumento-plaqueta-fechada', 10)
    pg.click('#frontal #plaq'); pg.wait_for_timeout(400)
    pg.click('#frontal .furo[data-chave="Z"]'); pg.wait_for_timeout(1700)
    foto('06-chave-em-z', 40)
    foto('07-frontal', 2, {'x': 1020, 'y': 40, 'width': 420, 'height': 520})
    pg.click('#frontal .chave-mag[data-de="Z"]'); pg.click('#frontal #plaq')
    pg.click('#pilulas [data-tag="FY-105"]'); quadros(90); foto('08-posicionador', 10)
    pg.click('[data-vista="tanque"]'); pg.click('[data-aba="malhas"]'); foto('09-malhas', 80)
    pg.click('[data-vista="geral"]'); pg.click('[data-aba="rede"]'); foto('10-rede', 80)
    pg.click('[data-aba="operacao"]'); foto('11-operacao', 4)
    pg.click('[data-aba="instrumentos"]'); pg.click('#pilulas [data-tag="FIT-102"]'); pg.keyboard.press('x'); foto('12-raio-x', 90)
    pg.click('#mmSel [data-mm="V"]'); foto('13-multimetro', 2, {'x': 1020, 'y': 40, 'width': 420, 'height': 860})
    pg.keyboard.press('x'); pg.click('[data-aba="aula"]'); pg.click('#aulaProximo'); foto('14-aula', 90)
    print('erros de pagina:', erros)
    b.close()
