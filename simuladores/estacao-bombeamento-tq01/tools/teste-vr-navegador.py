"""
TESTE DE NAVEGADOR da realidade virtual da Estacao TQ-01: a tela do PC, a pagina do oculos sem giroscopio (para mirar com
exatidao) e um celular emulado com giroscopio de mentira. Playwright (Python) com desenho por software.
Confere a janela do QR Code, a INTERACAO pelo olhar (painel, IHM e HV-01), a trava "so observa", o espelho do oculos,
o giroscopio e o menu do olhar. Grava fotos na pasta indicada.
Uso:  python3 -u tools/teste-vr-navegador.py <pasta das fotos> [porta da tela, padrao 3953]
O proprio roteiro sobe e encerra o simulador (com SIM_SEM_GRAVAR=1, sem mexer no que o usuario guardou).
Os ganchos so existem quando a pagina e aberta com ?gancho.
"""
import sys, os, math, json, base64, signal, socket, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright

pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 3953; os.makedirs(pasta, exist_ok=True)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
n = 0; falhas = 0
def ok(c, t):
    global n, falhas
    n += 1; falhas += 0 if c else 1; print(f"  {'ok  ' if c else 'FALHA'} {t}", flush=True)
def estado(): return json.load(urllib.request.urlopen(f'http://127.0.0.1:{porta}/api/estado', timeout=5))
def vr_api(): return json.load(urllib.request.urlopen(f'http://127.0.0.1:{porta}/api/vr', timeout=5))

srv = subprocess.Popen(['node', 'server.js'], cwd=RAIZ, env=dict(os.environ, SIM_HTTP_PORT=str(porta), HOST='127.0.0.1', SIM_SEM_GRAVAR='1'),
                       stdout=open(os.path.join(pasta, 'servidor.log'), 'w'), stderr=subprocess.STDOUT, start_new_session=True)
try:
    for _ in range(100):
        try: socket.create_connection(('127.0.0.1', porta + 5000), timeout=0.3).close(); break
        except OSError: time.sleep(0.2)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None,
                              args=['--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors', '--no-sandbox'])
        erros = []
        # ------------------------------------------------------------------ tela do PC
        pc = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()
        pc.on('pageerror', lambda e: erros.append('PC: ' + str(e)))
        pc.goto(f'http://127.0.0.1:{porta}/index.html?gancho', wait_until='load'); pc.wait_for_function('window.__sim && window.__sim.p3d && window.__sim.p3d.pronto()', timeout=120000)
        pc.evaluate('window.__sim.p3d.parar(true)')
        print('Janela do QR Code (tela do PC)')
        pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_function("document.querySelector('#vrUrl').textContent.length > 10 || !document.querySelector('#vrErro').hidden", timeout=15000)
        url = pc.inner_text('#vrUrl'); ok(url.startswith('https://') and url.endswith(f':{porta + 5000}/vr.html?comando=olhar'), f'endereço https na porta da tela + 5000, com o comando pelo olhar: {url}')
        pc.locator('#vrQr').screenshot(path=os.path.join(pasta, 'qr.png')); pc.screenshot(path=os.path.join(pasta, 'janela-qr.jpg'), type='jpeg', quality=88)
        try:
            import cv2
            img = cv2.imread(os.path.join(pasta, 'qr.png')); t1 = cv2.QRCodeDetector().detectAndDecode(img)[0]
            t2 = cv2.QRCodeDetector().detectAndDecode(cv2.GaussianBlur(cv2.resize(img, None, fx=0.7, fy=0.7), (3, 3), 0))[0]
            ok(t1 == url and t2 == url, 'QR Code decodificado (inteiro e reduzido a 70 %, desfocado) = endereço mostrado')
        except ImportError: print('  ---- OpenCV ausente: QR Code não foi decodificado')
        for v in ('android', 'ios'):
            pc.evaluate(f"document.querySelector('input[name=vrComando][value={v}]').click()"); pc.wait_for_timeout(400)
            ok(pc.inner_text('#vrUrl').endswith('comando=' + v), f'escolher o controle "{v}" muda o endereço do QR Code')
        pc.evaluate("document.querySelector('input[name=vrComando][value=olhar]').click()"); pc.wait_for_timeout(300)
        ok(pc.is_checked('#vrInterage') and pc.is_disabled('#vrEspelho') and pc.is_hidden('#btEspelho'), 'a caixa de interação vem marcada; o espelho fica desligado enquanto ninguém entrou')
        ok(vr_api()['conectados'] == 0, 'nenhum celular ligado ainda')

        # ------------------------------------------------------------------ página do óculos sem giroscópio (mira exata): INTERAÇÃO
        oc = b.new_context(viewport={'width': 1024, 'height': 576}, ignore_https_errors=True).new_page()
        oc.on('pageerror', lambda e: erros.append('ÓCULOS (sem giroscópio): ' + str(e)))
        oc.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')
        oc.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
        O = lambda js, arg=None: oc.evaluate(js, arg)
        print('Página do óculos')
        ok(oc.inner_text('#stSim') == 'Ligado ao simulador' and oc.inner_text('#stCena') == 'Estação 3D carregada' and 'Você pode mexer' in oc.inner_text('#stAgir'), 'tela de preparo: ligado ao simulador, estação carregada, interação ligada')
        ok(O("document.querySelector('input[name=comando]:checked').value") == 'olhar' and not O("document.querySelector('#cPainel').checked"), 'comando padrão pelo olhar; painel de informações começa oculto')
        ok(vr_api()['conectados'] == 1, 'a janela do QR Code conta 1 celular ligado')
        oc.screenshot(path=os.path.join(pasta, 'cel-preparo.jpg'), type='jpeg', quality=88, full_page=True)
        O("window.__vr.entrar('mono')"); oc.wait_for_timeout(500); O('window.__vr.parar(true)')
        def q(ms=100, k=1):
            for _ in range(k): O(f'window.__vr.desenhar(1, {ms})')
            oc.wait_for_timeout(40)
        def est(): return O('window.__vr.estado()')
        def mirar_em(idAlvo): O("(id) => { const a = window.__vr.estado().alvos.find(x => x.id === id); window.__vr.mirarEm(a.pos); }", idAlvo)
        def longe(): O('window.__vr.mirar({ yaw: 1.2, pitch: 0.3 })'); q()
        def foto(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(O("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.canvas.toDataURL('image/jpeg', 0.88); })()").split(',')[1]))
        def acionar(idAlvo, ms=1000):
            longe(); mirar_em(idAlvo); q(); q(ms); oc.wait_for_timeout(260)
        def esperar_estado(cond, t=2.0):
            fim = time.time() + t
            while time.time() < fim:
                e = estado()
                if cond(e): return e
                time.sleep(0.08)
            return estado()

        print('Interação: painel de operação')
        e0 = estado()
        O('window.__vr.irPonto(1, true)'); q(); e = est()
        ok(e['perto'] == 'painel' and len(e['alvos']) == 10 and e['lupa'] and e['alvo'] == '', f"no ponto do painel: 6 comandos da porta e 4 ajustes da IHM, tela ampliada; olhar reto não escolhe nada ({len(e['alvos'])} alvos)")
        foto('oculos-painel')
        O('window.__vr.irPonto(1, true)'); q(); mirar_em('S1'); O('window.__vr.irPonto(1, true)'); mirar_em('S1'); q(); q(1500); oc.wait_for_timeout(250)
        ok(est()['alvo'] == 'S1' and estado()['quadro']['S1'] is False, 'o que já está na mira ao chegar ao ponto não conta')
        longe(); mirar_em('S1'); q(); q(400); oc.wait_for_timeout(200)
        ok(est()['alvo'] == 'S1' and estado()['quadro']['S1'] is False, 'meio tempo de olhar (0,4 s) ainda não aciona')
        foto('oculos-mira-s1')
        q(600); e = esperar_estado(lambda s: s['quadro']['S1'])
        ok(e['quadro']['S1'] is True, 'o tempo inteiro (0,9 s) aperta o Liga B-01 (S1)')
        e = esperar_estado(lambda s: not s['quadro']['S1'], 2.5); ok(e['quadro']['S1'] is False, 'o botão solta sozinho')
        q(1500); oc.wait_for_timeout(250); ok(estado()['quadro']['S1'] is False, 'continuar olhando não repete o comando')
        acionar('S2'); ok(esperar_estado(lambda s: s['quadro']['S2'])['quadro']['S2'] is True, 'Desliga B-01 (S2) pelo olhar'); time.sleep(0.8)
        acionar('S3'); ok(esperar_estado(lambda s: s['quadro']['S3'])['quadro']['S3'] is True, 'Reset (S3) pelo olhar'); time.sleep(0.8)
        acionar('S0'); ok(esperar_estado(lambda s: s['quadro']['S0'])['quadro']['S0'] is True, 'emergência S0 acionada pelo olhar')
        q(); foto('oculos-emergencia')
        acionar('S0', 600); ok(esperar_estado(lambda s: not s['quadro']['S0'])['quadro']['S0'] is False, 'emergência destravada (0,5 s de olhar)')
        acionar('S4'); ok(esperar_estado(lambda s: s['quadro']['S4'] == 'auto')['quadro']['S4'] == 'auto', 'seletor S4 para automático')
        acionar('S4'); ok(esperar_estado(lambda s: s['quadro']['S4'] == 'manual')['quadro']['S4'] == 'manual', 'seletor S4 de volta para manual')
        acionar('Q1'); ok(esperar_estado(lambda s: not s['quadro']['q1'])['quadro']['q1'] is False, 'disjuntor Q1 desligado pelo olhar')
        acionar('Q1'); ok(esperar_estado(lambda s: s['quadro']['q1'])['quadro']['q1'] is True, 'disjuntor Q1 religado')
        v0 = estado()['ihm']['vel']; acionar('velMenos'); e = esperar_estado(lambda s: s['ihm']['vel'] != v0)
        ok(e['ihm']['vel'] == v0 - 10, f"IHM: velocidade −10 % ({v0} → {e['ihm']['vel']})")
        acionar('velMais'); ok(esperar_estado(lambda s: s['ihm']['vel'] == v0)['ihm']['vel'] == v0, 'IHM: velocidade +10 %')
        s0 = estado()['ihm']['sp']; acionar('spMais'); e = esperar_estado(lambda s: s['ihm']['sp'] != s0)
        ok(abs(e['ihm']['sp'] - (s0 + 0.1)) < 1e-6, f"IHM: setpoint +10 cm ({s0} → {e['ihm']['sp']})")
        acionar('spMenos'); ok(abs(esperar_estado(lambda s: abs(s['ihm']['sp'] - s0) < 1e-6)['ihm']['sp'] - s0) < 1e-6, 'IHM: setpoint −10 cm')
        longe(); mirar_em('velMais'); q(); foto('oculos-ihm')

        print('Interação: válvula HV-01')
        O('window.__vr.irPonto(3, true)'); q(); e = est()
        ok(e['perto'] == 'hv' and [a['id'] for a in e['alvos']] == ['hvFecha', 'hvAbre'] and e['alvo'] == '' and not e['lupa'], 'no ponto da HV-01: Fechar e Abrir; olhar reto não escolhe nada')
        foto('oculos-hv01')
        c0 = estado()['cons']; acionar('hvFecha'); e = esperar_estado(lambda s: s['cons'] != c0)
        ok(abs(e['cons'] - (c0 - 0.2)) < 1e-6, f"HV-01 fecha 20 % pelo olhar ({round(c0 * 100)} % → {round(e['cons'] * 100)} %)")
        longe(); mirar_em('hvAbre'); q(50); O("window.__vr.acao('agir')"); e = esperar_estado(lambda s: abs(s['cons'] - c0) < 1e-6)
        ok(abs(e['cons'] - c0) < 1e-6, 'pelo controle (botão C) aciona na hora o que está na mira: HV-01 abre 20 %')
        O('window.__vr.irPonto(0, true)'); q(); ok(est()['perto'] == '' and len(est()['alvos']) == 0, 'longe do painel e da válvula não há alvo nenhum (cena limpa)')
        foto('oculos-entrada')

        print('Trava na tela do PC ("o óculos só observa")')
        O('window.__vr.irPonto(1, true)'); q(); pc.evaluate("document.querySelector('#vrInterage').click()"); pc.wait_for_timeout(500); q(); q(); e = est()
        ok(estado()['vrInterage'] is False and len(e['alvos']) == 0 and not e['lupa'] and 'só observa' in oc.inner_text('#stAgir'), 'desmarcar a caixa some com os alvos e a página avisa "você só observa"')
        pc.evaluate("document.querySelector('#vrInterage').click()"); pc.wait_for_timeout(500); q(); q()
        ok(estado()['vrInterage'] is True and len(est()['alvos']) == 10, 'marcar de novo devolve os alvos')
        ef = estado(); ok(ef['quadro']['S0'] == e0['quadro']['S0'] and ef['quadro']['S4'] == e0['quadro']['S4'] and ef['quadro']['q1'] == e0['quadro']['q1'] and ef['ihm']['vel'] == e0['ihm']['vel'] and abs(ef['cons'] - e0['cons']) < 1e-6, 'o roteiro deixou a estação como encontrou')

        print('Menu do olhar e painel de informações')
        O('window.__vr.irPonto(0, true)'); O('window.__vr.mirar({ yaw: 0, pitch: -1.1 })'); q(); q(); e = est()
        ok(e['menu'] and e['foco'] == '', 'olhar para os pés abre o menu; baixar a cabeça reto não mira botão nenhum')
        foto('oculos-menu')
        O('window.__vr.irPonto(1, true)'); O('window.__vr.mirar({ yaw: 0, pitch: -1.1 })'); q(); q(); ok(est()['menu'] and len(est()['alvos']) == 0, 'com o menu aberto não há alvos de interação')
        O('window.__vr.mirar({ yaw: 0, pitch: 0 })'); q(); q(); ok(not est()['menu'], 'levantar a cabeça fecha o menu')
        O("window.__vr.irPonto(0, true); window.__vr.acao('painel')"); O('window.__vr.mirar({ yaw: 0.72, pitch: -0.1 })'); q(250); q(250); ok(est()['comPainel'] and est()['painel'], 'o painel de informações liga pelo menu (fica à esquerda)')
        foto('oculos-painel-info'); O("window.__vr.acao('painel')"); q()
        O("window.__vr.acao('fluxo')"); ok(est()['comFluxo'] is False, 'o sexto botão do menu liga e oculta as setas de fluxo'); O("window.__vr.acao('fluxo')")

        print('Espelho do óculos (tela do PC)')
        O('window.__vr.irPonto(4, true)'); O('window.__vr.mirar({ yaw: 0, pitch: -0.1 })')
        for _ in range(4): q(30); oc.wait_for_timeout(140)
        pc.wait_for_timeout(700); pc.wait_for_function("!document.querySelector('#vrEspelho').disabled", timeout=8000)
        ok(not pc.is_disabled('#vrEspelho') and not pc.is_hidden('#btEspelho'), 'com alguém de óculos, o botão "Ver o que o óculos vê" aparece')
        pc.evaluate("document.querySelector('#vrEspelho').click()")
        for _ in range(4): q(30); oc.wait_for_timeout(140); pc.evaluate('window.__sim.p3d.desenhar(1, 200)')
        pose = pc.evaluate('window.__sim.p3d.camPose()'); cab = est()['cabeca']
        ok(pc.is_hidden('#vrFundo') and not pc.is_hidden('#espBarra') and math.dist(pose['p'], cab) < 0.05, f"espelho ligado: a câmera da tela do PC está na cabeça de quem usa o óculos ({math.dist(pose['p'], cab) * 100:.1f} cm de diferença)")
        ok('Tanque TQ-01, visor de nível' in pc.inner_text('#espTxt') and 'sem óculos' in pc.inner_text('#espTxt'), f"a faixa do espelho diz o ponto e o modo: {pc.inner_text('#espTxt')}")
        pc.evaluate('window.__sim.p3d.desenhar(1, 200)'); pc.screenshot(path=os.path.join(pasta, 'espelho.jpg'), type='jpeg', quality=88)
        pc.evaluate("document.querySelector('#espMini').click()"); ok(pc.evaluate("document.querySelector('#espBarra').classList.contains('mini') && getComputedStyle(document.querySelector('#espTxt')).display === 'none'"), 'a faixa do espelho recolhe e reabre'); pc.evaluate("document.querySelector('#espMini').click()")
        antes = pc.evaluate('window.__sim.p3d.camPose()'); pc.evaluate("document.querySelector('[data-cam=geral]').click()"); pc.evaluate('window.__sim.p3d.desenhar(1, 200)')
        ok(pc.is_hidden('#espBarra'), 'escolher uma vista na tela do PC sai do espelho')
        oc.close(); time.sleep(0.6); ok(vr_api()['conectados'] == 0, 'fechar a página do óculos zera a contagem')

        # ------------------------------------------------------------------ celular emulado: dois olhos e giroscópio de mentira
        print('Celular emulado: dois olhos e giroscópio')
        cel = b.new_context(viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True, device_scale_factor=2, ignore_https_errors=True).new_page()
        cel.on('pageerror', lambda e: erros.append('CELULAR: ' + str(e)))
        cel.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')
        cel.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
        V = lambda js: cel.evaluate(js)
        V('window.__vr.parar(true); window.__vr.giroFixo(90)'); V("window.__vr.entrar('vr')"); cel.wait_for_timeout(600)
        def giro(yaw, pitch): V(f"window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {{ alpha: {yaw}, beta: 0, gamma: {-90 - pitch} }}))")
        def quadros(k=3, ms=100):
            for _ in range(k): V(f'window.__vr.desenhar(1, {ms})')
            cel.wait_for_timeout(50)
        def fotoc(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(V("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.canvas.toDataURL('image/jpeg', 0.88); })()").split(',')[1]))
        giro(0, 0); quadros(4); e = V('window.__vr.estado()')
        ok(e['modo'] == 'vr' and e['temGiro'] and not e['comPainel'] and not e['menu'], 'entrou com o óculos: giroscópio ligado, painel oculto, menu fechado')
        fotoc('cel-vr')
        y0 = V('window.__vr.olhar().yaw'); giro(30, 0); quadros(8); y1 = V('window.__vr.olhar().yaw')
        ok(abs(abs(math.degrees(y1 - y0)) - 30) < 2.5, f'girar a cabeça 30° gira 30° na cena ({abs(math.degrees(y1 - y0)):.1f}°)')
        giro(30, -62); quadros(8); ok(V('window.__vr.estado()')['menu'], 'baixar a cabeça 62° abre o menu do olhar'); fotoc('cel-menu')
        giro(30, -20); quadros(8); ok(not V('window.__vr.estado()')['menu'], 'levantar a cabeça fecha o menu')
        V("window.__vr.acao('ponto')"); quadros(2); ok(V('window.__vr.estado()')['pontoAt'] == 1, 'Próximo ponto leva ao painel de operação')
        giro(0, 0); quadros(8); e = V('window.__vr.estado()'); ok(e['perto'] == 'painel' and len(e['alvos']) == 10, 'de óculos, no ponto do painel, os 10 alvos aparecem'); fotoc('cel-painel')
        V('window.__vr.sair()'); ok(V('window.__vr.estado()')['modo'] is None and not cel.is_hidden('#preparo'), 'Sair volta à tela de preparo')
        cel.close()

        print('Erros de página')
        ok(not erros, 'nenhum erro de JavaScript na tela do PC nem nas páginas do óculos' + ('' if not erros else ': ' + ' | '.join(erros)[:600]))
        b.close()
finally:
    try: os.killpg(srv.pid, signal.SIGTERM)
    except Exception: pass
print(f'\n{n} verificações, {falhas} falha(s)', flush=True)
print('FIM', flush=True)
sys.exit(1 if falhas else 0)
