"""
TESTE DE NAVEGADOR da realidade virtual: a tela do PC e um celular emulado, juntos (Playwright, desenho por software).
Confere a janela do QR Code, o giroscopio, o menu do olhar, a INTERACAO pelo olhar (chaves e botoeiras do painel de
operacao e volante do hidrante, com o CLP virtual respondendo), a trava "so observa" e o espelho do oculos.
Antes:  HUB=1 SIM_HTTP_PORT=<porta> SIM_SEM_GRAVAR=1 OPEN_BROWSER=0 node server.js
Uso:    python3 -u tools/teste-vr.py <pasta das fotos> [porta da tela, padrao 3070]
Os ganchos de teste so existem com ?gancho no endereco (tela do PC e celular).
"""
import sys, os, math, json, base64, urllib.request
from playwright.sync_api import sync_playwright
pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 3070; os.makedirs(pasta, exist_ok=True)
n = 0; falhas = 0
def ok(c, t):
    global n, falhas
    n += 1; falhas += 0 if c else 1; print(f"  {'ok  ' if c else 'FALHA'} {t}", flush=True)
def api(caminho, corpo=None):
    r = urllib.request.Request(f'http://127.0.0.1:{porta}/api/{caminho}', data=None if corpo is None else json.dumps(corpo).encode(), headers={'Content-Type': 'application/json'}, method='GET' if corpo is None else 'POST')
    return json.loads(urllib.request.urlopen(r, timeout=10).read() or b'{}')
def acao(a): api('sessions/s1/action', a)
# estado conhecido: CLP virtual ligado, chaves em 0, hidrante fechado, rede pressurizada
api('sessions/mine'); api('sessions/s1/disconnect', {}); api('sessions/s1/test-plc/start', {}); api('sessions/s1/connect', {}); api('sessions/s1/config', {'vrInterage': True})
for nome in ['B_SEL', 'B1_MA', 'B2_MA', 'BJ_MA']: acao({'type': 'selector', 'name': nome, 'value': '0'})
acao({'type': 'process', 'name': 'hydrant', 'value': 0}); acao({'type': 'setPressure', 'value': 10})
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors', '--no-sandbox'])
    erros = []
    # ------------------------------------------------------------------ tela do PC
    pc = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    pc.on('pageerror', lambda e: erros.append('PC: ' + str(e)))
    pc.goto(f'http://127.0.0.1:{porta}/?gancho', wait_until='load'); pc.wait_for_function('window.__p3d && window.__p3d.pronto()', timeout=120000)
    pc.evaluate('window.__p3d.parar(true)')
    print('Janela do QR Code (tela do PC)')
    pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_function("document.querySelector('#vrUrl').textContent.length > 10 || !document.querySelector('#vrErro').hidden", timeout=15000)
    url = pc.inner_text('#vrUrl'); ok(url.startswith('https://') and url.endswith(f':{porta + 5000}/vr.html?comando=olhar&sessao=s1'), f'endereço https na porta da tela + 5000, com o comando pelo olhar e a sessão desta tela: {url}')
    pc.locator('#vrQr').screenshot(path=os.path.join(pasta, 'qr.png')); pc.screenshot(path=os.path.join(pasta, 'janela-qr.jpg'), type='jpeg', quality=85)
    import cv2
    img = cv2.imread(os.path.join(pasta, 'qr.png')); t1 = cv2.QRCodeDetector().detectAndDecode(img)[0]
    t2 = cv2.QRCodeDetector().detectAndDecode(cv2.GaussianBlur(cv2.resize(img, None, fx=0.7, fy=0.7), (3, 3), 0))[0]
    ok(t1 == url and t2 == url, 'QR Code decodificado (inteiro e reduzido a 70 %, desfocado) = endereço mostrado')
    pc.evaluate("document.querySelector('input[name=vrComando][value=controle]').click()"); pc.wait_for_timeout(400)
    ok('comando=controle' in pc.inner_text('#vrUrl'), 'trocar para "controle" muda o endereço do QR Code')
    pc.evaluate("document.querySelector('input[name=vrComando][value=olhar]').click()"); pc.wait_for_timeout(300)
    ok(pc.is_checked('#vrInterage') and pc.is_disabled('#vrEspelho') and pc.is_hidden('#btEspelho'), 'a caixa de interação vem marcada; o espelho fica desligado enquanto ninguém entrou')

    # ------------------------------------------------------------------ celular emulado
    cel = b.new_context(viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True, device_scale_factor=2, ignore_https_errors=True).new_page()
    cel.on('pageerror', lambda e: erros.append('CELULAR: ' + str(e)))
    cel.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&sessao=s1&gancho', wait_until='load')
    cel.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    V = lambda js: cel.evaluate(js)
    V('window.__vr.parar(true); window.__vr.giroFixo(90)')
    print('Página do celular')
    ok(cel.inner_text('#stSim').startswith('Ligado ao simulador') and cel.inner_text('#stCena') == 'Casa de bombas 3D carregada' and 'opera o painel' in cel.inner_text('#stAgir'), 'tela de preparo: ligado ao simulador, casa de bombas carregada, interação ligada')
    ok(V("document.querySelector('input[name=comando]:checked').value") == 'olhar' and not V("document.querySelector('#cPainel').checked"), 'comando padrão pelo olhar; painel de informações começa oculto')
    cel.screenshot(path=os.path.join(pasta, 'cel-preparo.jpg'), type='jpeg', quality=85, full_page=True)
    V("window.__vr.entrar('vr')"); cel.wait_for_timeout(600)
    def giro(yaw, pitch): V(f"window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {{ alpha: {yaw}, beta: 0, gamma: {-90 - pitch} }}))")
    def quadros(k=3, ms=100):
        for _ in range(k): V(f"window.__vr.desenhar(1, {ms})")
        cel.wait_for_timeout(60)
    def foto(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(V("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.85); })()").split(',')[1]))
    giro(0, 0); quadros(4); e = V('window.__vr.estado()')
    ok(e['modo'] == 'vr' and e['temGiro'] and not e['painel'] and not e['menu'], 'entrou com o óculos: giroscópio ligado, painel oculto, menu fechado')
    y0 = V('window.__vr.olhar().yaw'); giro(30, 0); quadros(8); y1 = V('window.__vr.olhar().yaw')
    ok(abs(abs(math.degrees(y1 - y0)) - 30) < 2.5, f'girar a cabeça 30° gira 30° na cena ({abs(math.degrees(y1 - y0)):.1f}°)')
    giro(0, 0); quadros(6); foto('cel-vr')
    giro(0, -70); quadros(6); ok(V('window.__vr.estado().menu'), 'olhar para os pés abre o menu do olhar')
    foto('cel-menu'); V('window.__vr.acao("ponto")'); quadros(2)
    ok(V('window.__vr.estado().pontoAt') == 1 and V('window.__vr.PONTOS[1].nome') == 'Painel de operação', 'Próximo ponto leva ao Painel de operação')
    giro(0, 0); quadros(5)
    V('window.__vr.acao("fluxo")'); quadros(2); f1 = V('window.__vr.estado().comFluxo'); V('window.__vr.acao("fluxo")'); quadros(2)
    ok(f1 is False and V('window.__vr.estado().comFluxo') is True, 'o botão Fluxo do menu oculta e mostra as setas de fluxo')
    V('window.__vr.acao("painel")'); quadros(4); ok(V('window.__vr.estado().painel'), 'o painel de informações liga pelo menu'); foto('cel-painel-info'); V('window.__vr.acao("painel")'); quadros(2)
    V('window.__vr.sair()'); cel.wait_for_timeout(300)

    # ------------------------------------------------------------------ interação pelo olhar (sem óculos, para mirar com exatidão)
    print('Interação pelo olhar')
    cel2 = b.new_context(viewport={'width': 1100, 'height': 620}, ignore_https_errors=True).new_page()
    cel2.on('pageerror', lambda e: erros.append('CELULAR 2: ' + str(e)))
    cel2.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&sessao=s1&gancho', wait_until='load')
    cel2.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    W = lambda js, *a: cel2.evaluate(js, *a)
    W("window.__vr.parar(true)"); W("window.__vr.entrar('mono')"); cel2.wait_for_timeout(500)
    def passo(k=2, ms=100):
        for _ in range(k): W(f"window.__vr.desenhar(1, {ms})")
        cel2.wait_for_timeout(120)
    def mirar(idAlvo):
        return W("""(id) => { const v = window.__vr, a = v.estado().alvos.find(x => x.id === id); if (!a) return false; v.olharPara(a.pos); return true; }""", idAlvo)
    def fora(): W('window.__vr.mirar({ yaw: 0, pitch: 0.6 })'); passo(2)
    def foto2(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(W("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.85); })()").split(',')[1]))
    sim = lambda: W('window.__vr.sim().sim')
    ids = lambda: sorted(a['id'] for a in W('window.__vr.estado().alvos'))
    W('window.__vr.irPonto(0, true)'); passo(3)
    ok(ids() == [], 'longe do painel e do hidrante não há alvo nenhum (a cena fica limpa)')
    W('window.__vr.irPonto(1, true)'); passo(3); e = W('window.__vr.estado()')
    ok(len(ids()) == 14 and set(['B1_L', 'B1_D', 'B2_L', 'B2_D', 'BJ_L', 'BJ_D', 'B_SELE', 'B_SELD', 'B1_MAE', 'B1_MAD']) <= set(ids()), 'no ponto do painel: as 6 botoeiras e 2 botões do olhar por chave (14 alvos, com as chaves em 0)')
    ok(e['alvo'] == '', 'chegar ao painel olhando reto não escolhe nada')
    foto2('cel-painel')
    ok(mirar('B_SELE'), 'há o botão do olhar "◄ B01" ao lado da chave de seleção'); passo(5)
    ok(sim()['panel']['B_SEL'] == '0', 'meio segundo de olhar ainda não gira a chave')
    passo(6); cel2.wait_for_timeout(400); passo(1)
    ok(sim()['panel']['B_SEL'] == 'B1' and sim()['lamps'][0] is True, 'ficar olhando 0,9 s gira a chave de seleção para B01 (o CLP acende a lâmpada LB1_S)')
    ok('B_SELE' not in ids() and 'B_SELD' in ids(), 'no fim do curso só resta o botão do outro lado')
    passo(12); cel2.wait_for_timeout(300); passo(1); ok(sim()['panel']['B_SEL'] == 'B1', 'o olhar parado no mesmo lugar não repete o comando')
    # manual: chave da bomba 01 em Man, botoeira liga, a bomba parte; botoeira desliga, para
    fora(); mirar('B1_MAD'); passo(11); cel2.wait_for_timeout(400); passo(1)
    ok(sim()['panel']['B1_MA'] == 'M', 'chave da bomba 01 em Man')
    fora(); mirar('B1_L'); passo(5); foto2('cel-botoeira'); ap = False
    for _ in range(9):
        passo(1); ap = ap or sim()['buttons']['B1_L']
    cel2.wait_for_timeout(1300); passo(1); s = sim()
    ok(ap and not s['buttons']['B1_L'] and s['ssw'][0]['state'] in ('accel', 'run') and s['lamps'][2] is True, f"olhar para a botoeira Liga aperta (pulso) e a bomba 01 parte pela soft-starter ({s['ssw'][0]['state']})")
    fora(); mirar('B1_D'); passo(11); cel2.wait_for_timeout(1500); passo(1); s = sim()
    ok(s['ssw'][0]['state'] not in ('accel', 'run') or s['lamps'][2] is False, 'olhar para a botoeira Desliga para a bomba 01')
    # pelo controle: a ação "agir" aciona na hora o que está na mira
    fora(); mirar('B1_MAE'); passo(1); W('window.__vr.acao("agir")'); cel2.wait_for_timeout(500); passo(1)
    ok(sim()['panel']['B1_MA'] == '0', 'pelo controle (botão C): aciona na hora o que está na mira')
    fora(); mirar('B_SELD'); passo(11); cel2.wait_for_timeout(400); passo(1)
    # hidrante
    W('window.__vr.irPonto(5, true)'); passo(3); e = W('window.__vr.estado()')
    ok(ids() == ['hidrante'] and e['alvo'] == '', 'no ponto do hidrante o alvo é o volante, e chegar olhando reto não aciona')
    acao({'type': 'setPressure', 'value': 9.5}); cel2.wait_for_timeout(300)
    mirar('hidrante'); passo(5); h0 = sim()['process']['hydrant']; passo(6); cel2.wait_for_timeout(400); passo(1)
    ok(h0 == 0 and sim()['process']['hydrant'] == 100, 'ficar olhando o volante 0,9 s abre o hidrante')
    for _ in range(10): passo(1, 100)
    foto2('cel-hidrante')
    fora(); mirar('hidrante'); passo(7); cel2.wait_for_timeout(400); passo(1)
    ok(sim()['process']['hydrant'] == 0, 'olhar de novo (0,5 s) fecha o hidrante')
    # trava na tela do PC
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(600); passo(3)
    ok(len(ids()) == 0 and 'só observa' in cel2.inner_text('#stAgir'), 'desmarcada a caixa na tela do PC, somem os alvos do olhar: o óculos só observa')
    r = W("fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessao: 's1', tipo: 'hidrante', valor: 100 }) }).then(r => r.status)")
    ok(r == 403 and sim()['process']['hydrant'] == 0, 'e o servidor recusa comando do óculos com a interação desligada')
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(500); passo(2)
    ok(ids() == ['hidrante'], 'marcada de novo, os alvos voltam')

    # ------------------------------------------------------------------ espelho do óculos
    print('Espelho do óculos (tela do PC)')
    antes = pc.evaluate('window.__p3d.camPose()')
    W('window.__vr.irPonto(2, true)'); passo(2)
    for _ in range(4): passo(2, 16); cel2.wait_for_timeout(140)
    pc.wait_for_function("!document.querySelector('#vrEspelho').disabled", timeout=8000)
    ok('celular' in pc.inner_text('#vrLigados') and 'Nenhum' not in pc.inner_text('#vrLigados'), 'a janela conta o celular ligado: ' + pc.inner_text('#vrLigados'))
    pc.evaluate("document.querySelector('#vrEspelho').click()")
    for _ in range(5): pc.evaluate('window.__p3d.desenhar(2, 100)'); passo(2, 16); cel2.wait_for_timeout(140)
    pc.evaluate('window.__p3d.desenhar(4, 100)'); passo(2, 16); cel2.wait_for_timeout(200)
    pose = pc.evaluate('window.__p3d.camPose()'); cab = W('window.__vr.estado().cabeca')
    ok(math.dist(pose['p'], cab) < 0.05 and not pc.is_hidden('#espBarra') and pc.is_hidden('#vrFundo'), f'a câmera do PC está na cabeça de quem usa o óculos (diferença de {math.dist(pose["p"], cab) * 100:.1f} cm)')
    ok('Bombas principais' in pc.inner_text('#espTxt'), 'a faixa do espelho diz o ponto de observação: ' + pc.inner_text('#espTxt'))
    passo(2, 16); cel2.wait_for_timeout(200); pc.evaluate('window.__p3d.desenhar(2, 50)'); passo(2, 16); pc.screenshot(path=os.path.join(pasta, 'espelho.jpg'), type='jpeg', quality=85, timeout=120000)
    pc.evaluate("document.querySelector('#espOcultar').click()"); mini = pc.evaluate("document.querySelector('#espBarra').classList.contains('mini')"); pc.evaluate("document.querySelector('#espOcultar').click()")
    ok(mini and not pc.evaluate("document.querySelector('#espBarra').classList.contains('mini')"), 'a faixa do espelho pode ser ocultada e reexibida')
    pc.evaluate("document.querySelector('#espSair').click()"); pc.evaluate('window.__p3d.desenhar(2, 50)'); depois = pc.evaluate('window.__p3d.camPose()')
    ok(pc.is_hidden('#espBarra') and math.dist(antes['p'], depois['p']) < 0.05, 'sair do espelho devolve a câmera da tela do PC para onde estava')
    W('window.__vr.sair()'); cel2.wait_for_timeout(600); pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_timeout(2600)
    ok(pc.is_disabled('#vrEspelho'), 'quem sai some do espelho')
    fonte = W("fetch('js/vr.js').then(r => r.text())")
    ok(fonte.count("method: 'POST'") == 2 and "'api/vr/pose'" in fonte and "'api/vr/comando'" in fonte and '/action' not in fonte, 'o vr.js só envia a pose e os comandos do canal do óculos (nada da rota de ações da tela)')
    ok(not pc.evaluate("Object.keys(window).filter(k => k.startsWith('__') && k !== '__p3d' && k !== '__THREE__').length") , 'a tela do PC não deixa outro gancho de teste além do pedido com ?gancho')
    ok(not erros, 'nenhum erro de página' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    b.close()
for nome in ['B_SEL', 'B1_MA', 'B2_MA', 'BJ_MA']: acao({'type': 'selector', 'name': nome, 'value': '0'})
print(f'\n{n} verificações, {falhas} falha(s)'); sys.exit(1 if falhas else 0)
