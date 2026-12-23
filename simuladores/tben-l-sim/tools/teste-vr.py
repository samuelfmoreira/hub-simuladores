"""
TESTE DE NAVEGADOR da realidade virtual do TBEN-L-SIM: a tela do PC e um celular emulado, juntos (Playwright, desenho por software).
Confere a janela do QR Code, o giroscopio, o menu do olhar, a INTERACAO (painel de operacao, chave da fechadora e cabos do TBEN-L pelo olhar),
a trava "so observa" e o espelho do oculos. Grava fotos na pasta indicada.
Antes:  SIM_SEM_GRAVAR=1 PORT=8081 node src/server.js --sem-profinet      Uso:  python3 -u tools/teste-vr.py <pasta das fotos> [porta da tela, padrao 8081]
Os ganchos de teste so existem com ?gancho no endereco (tela do PC: window.__tben; celular: window.__vr).
"""
import sys, os, math, json, base64
from playwright.sync_api import sync_playwright
pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 8081; os.makedirs(pasta, exist_ok=True)
n = 0; falhas = 0
def ok(c, t):
    global n, falhas
    n += 1; falhas += 0 if c else 1; print(f"  {'ok  ' if c else 'FALHA'} {t}", flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors', '--no-sandbox'])
    erros = []
    # ------------------------------------------------------------------ tela do PC
    pc = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    pc.on('pageerror', lambda e: erros.append('PC: ' + str(e)))
    pc.goto(f'http://127.0.0.1:{porta}/?gancho', wait_until='load'); pc.wait_for_function('window.__tben && window.__tben.cena.pronto() && window.__tben.S()', timeout=120000)
    pc.evaluate('window.__tben.cena.parar(true)')
    S = lambda js: pc.evaluate(f'(() => {{ const s = window.__tben.S(); return {js}; }})()')
    print('Janela do QR Code (tela do PC)')
    pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_function("document.querySelector('#vrUrl').textContent.length > 10 || !document.querySelector('#vrErro').hidden", timeout=15000)
    url = pc.inner_text('#vrUrl'); ok(url.startswith('https://') and url.endswith(f':{porta + 5000}/vr.html?comando=olhar'), f'endereço https na porta da tela + 5000, com o comando pelo olhar: {url}')
    pc.locator('#vrQr').screenshot(path=os.path.join(pasta, 'qr.png')); pc.screenshot(path=os.path.join(pasta, 'janela-qr.jpg'), type='jpeg', quality=85)
    try:
        import cv2
        img = cv2.imread(os.path.join(pasta, 'qr.png')); t1 = cv2.QRCodeDetector().detectAndDecode(img)[0]
        t2 = cv2.QRCodeDetector().detectAndDecode(cv2.GaussianBlur(cv2.resize(img, None, fx=0.7, fy=0.7), (3, 3), 0))[0]
        ok(t1 == url and t2 == url, 'QR Code decodificado (inteiro e reduzido a 70 %, desfocado) = endereço mostrado')
    except ImportError: print('  ---- OpenCV ausente: QR Code não foi decodificado')
    pc.evaluate("document.querySelector('input[name=vrComando][value=controle]').click()"); pc.wait_for_timeout(400)
    ok(pc.inner_text('#vrUrl').endswith('comando=controle'), 'trocar para "controle" muda o endereço do QR Code')
    pc.evaluate("document.querySelector('input[name=vrComando][value=olhar]').click()"); pc.wait_for_timeout(300)
    ok(pc.is_checked('#vrInterage') and pc.is_disabled('#vrEspelho'), 'a caixa de interação vem marcada; o espelho fica desligado enquanto ninguém entrou')
    pc.evaluate("document.querySelector('#vrFechar').click()")

    # ------------------------------------------------------------------ celular emulado
    cel = b.new_context(viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True, device_scale_factor=2, ignore_https_errors=True).new_page()
    cel.on('pageerror', lambda e: erros.append('CELULAR: ' + str(e)))
    cel.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')
    cel.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    V = lambda js: cel.evaluate(js)
    V('window.__vr.parar(true); window.__vr.giroFixo(90)')
    print('Página do celular')
    cel.wait_for_timeout(500)
    ok(cel.inner_text('#stSim') == 'Ligado ao simulador' and cel.inner_text('#stCena') == 'Célula 3D carregada' and 'Interação ligada' in cel.inner_text('#stAgir'), 'tela de preparo: ligado ao simulador, célula carregada, interação ligada')
    ok(V("document.querySelector('input[name=comando]:checked').value") == 'olhar' and not V("document.querySelector('#cPainel').checked"), 'comando padrão pelo olhar; painel de informações começa oculto')
    cel.screenshot(path=os.path.join(pasta, 'cel-preparo.jpg'), type='jpeg', quality=85, full_page=True)
    V("window.__vr.entrar('vr')"); cel.wait_for_timeout(600)
    def giro(yaw, pitch): V(f"window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {{ alpha: {yaw}, beta: 0, gamma: {-90 - pitch} }}))")
    def quadros(k=3, ms=100): V(f"window.__vr.desenhar({k}, {ms})"); cel.wait_for_timeout(60)
    def foto(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(V("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.85); })()").split(',')[1]))
    giro(0, 0); quadros(4); e = V('window.__vr.estado()')
    ok(e['modo'] == 'vr' and e['temGiro'] and not e['painel'] and not e['menu'], 'entrou com o óculos: giroscópio ligado, painel oculto, menu fechado')
    y0 = V('window.__vr.olhar().yaw'); giro(30, 0); quadros(8); y1 = V('window.__vr.olhar().yaw')
    ok(abs(abs(math.degrees(y1 - y0)) - 30) < 2.5, f'girar a cabeça 30° gira 30° na cena ({abs(math.degrees(y1 - y0)):.1f}°)')
    giro(0, 0); quadros(6); foto('cel-vr')
    giro(0, -70); quadros(6); ok(V('window.__vr.estado().menu'), 'olhar para os pés abre o menu do olhar')
    foto('cel-menu'); V('window.__vr.acao("ponto")'); quadros(2)
    ok(V('window.__vr.estado().pontoAt') == 1, 'Próximo ponto leva ao Painel de operação')
    giro(0, 0); quadros(5)
    V('window.__vr.acao("sinais")'); quadros(2); ok(V('window.__vr.estado().comSinais') and V('window.__vr.cena.temSinais()'), 'Sinais IO-Link liga pelo menu (cabos das portas acendem)')
    V('window.__vr.acao("sinais")'); quadros(2)
    V('window.__vr.sair()'); cel.wait_for_timeout(300)

    # ------------------------------------------------------------------ interação pelo olhar (sem óculos, para mirar com exatidão)
    print('Interação pelo olhar')
    cel2 = b.new_context(viewport={'width': 1100, 'height': 620}, ignore_https_errors=True).new_page()
    cel2.on('pageerror', lambda e: erros.append('CELULAR 2: ' + str(e)))
    cel2.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')
    cel2.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    W = lambda js, *a: cel2.evaluate(js, *a)
    W("window.__vr.parar(true)"); W("window.__vr.entrar('mono')"); cel2.wait_for_timeout(500)
    def passo(k=2, ms=100): W(f"window.__vr.desenhar({k}, {ms})"); cel2.wait_for_timeout(120)
    def mirar(idAlvo):
        return W("""(id) => { const v = window.__vr, e = v.estado(), a = e.agir.alvos.find(x => x.id === id); if (!a) return false;
          const c = e.cabeca, dx = a.pos[0] - c[0], dy = a.pos[1] - c[1], dz = a.pos[2] - c[2];
          v.mirar({ yaw: Math.atan2(-dx, -dz) - v.rig.rotation.y, pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); return true; }""", idAlvo)
    def reto(): W('window.__vr.mirar({ yaw: 0, pitch: 0.6 })'); passo(2)
    def foto2(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(W("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.85); })()").split(',')[1]))
    R = lambda js: W(f'(() => {{ const r = window.__vr.R(); return {js}; }})()')
    def ate(f, ms=3000):
        """espera a condição valer (o estado chega pela rede; com desenho por software os quadros atrasam as mensagens)"""
        t = 0
        while t < ms:
            if f(): return True
            cel2.wait_for_timeout(150); t += 150
        return bool(f())
    # antes de começar: célula parada, sem emergência e sem falha (outro roteiro pode ter deixado a célula rodando)
    def pulso(sel): pc.evaluate(f"(() => {{ const b = document.querySelector('{sel}'); b.dispatchEvent(new PointerEvent('pointerdown', {{bubbles:true}})); setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', {{bubbles:true}})), 400); }})()"); pc.wait_for_timeout(900)
    if S('s.estop'): pc.evaluate("document.querySelector('#bEstop').click()"); pc.wait_for_timeout(400)
    pulso('#bReset'); pulso('#bStop'); pulso('#bReset'); pc.wait_for_timeout(500)
    # painel de operação
    W('window.__vr.irPonto(1, true)'); passo(3); e = W('window.__vr.estado()')
    ok(e['agir']['inst'] == 'painel' and sorted(a['id'] for a in e['agir']['alvos']) == ['painel:emerg', 'painel:parar', 'painel:partir', 'painel:rearmar'], 'no painel de operação aparecem Partir, Parar, Rearmar e a Emergência como alvos do olhar')
    ok(e['agir']['foco'] == '', 'chegar ao ponto olhando reto não escolhe nada (o visor do estado fica no meio)')
    foto2('cel-painel')
    ok(R('r.plc.state') == 'PARADO', 'a célula começa parada (CLP demo)')
    mirar('painel:partir'); passo(5); cel2.wait_for_timeout(300); passo(1)
    ok(R('r.plc.state') == 'PARADO' and not R('r.pb.start'), 'meio segundo de olhar ainda não aperta PARTIR')
    passo(6); cel2.wait_for_timeout(500); passo(1)
    ok(ate(lambda: R('r.plc.state') == 'AUTO'), 'ficar olhando 0,9 s para PARTIR parte a célula em automático (pulso no botão, I6 do hub K1)')
    cel2.wait_for_timeout(900); passo(1); ok(not R('r.pb.start') and S('s.pb.start') is False, 'o botão PARTIR é solto sozinho pelo servidor')
    reto(); mirar('painel:parar'); passo(11); cel2.wait_for_timeout(700); passo(1)
    ok(ate(lambda: R('r.plc.state') == 'PARADO'), 'olhar para PARAR para a célula')
    reto(); mirar('painel:emerg'); passo(11); cel2.wait_for_timeout(500); passo(1)
    ok(ate(lambda: R('r.estop') and S('s.estop') and R('r.plc.state') == 'EMERGÊNCIA'), 'olhar para o cogumelo aciona a EMERGÊNCIA (e a tela do PC mostra)')
    foto2('cel-emergencia')
    reto(); mirar('painel:emerg'); passo(7); cel2.wait_for_timeout(500); passo(1)
    ok(ate(lambda: not R('r.estop')), 'olhar de novo (0,5 s) destrava a emergência')
    reto(); mirar('painel:rearmar'); passo(11); cel2.wait_for_timeout(1200); passo(1)
    ok(ate(lambda: R('r.plc.state') == 'PARADO'), 'REARMAR pelo olhar tira a célula da emergência (volta a Parado)')
    # pelo controle: a ação "agir" aciona na hora o que está na mira
    reto(); mirar('painel:partir'); passo(1); W('window.__vr.acao("agir")'); cel2.wait_for_timeout(900); passo(1)
    ok(ate(lambda: R('r.plc.state') == 'AUTO'), 'pelo controle (botão C): aciona na hora o que está na mira')
    reto(); mirar('painel:parar'); passo(1); W('window.__vr.acao("agir")'); cel2.wait_for_timeout(900); passo(1)
    # fechadora
    W('window.__vr.irPonto(5, true)'); passo(3); e = W('window.__vr.estado()')
    ok(e['agir']['inst'] == 'fechadora' and [a['id'] for a in e['agir']['alvos']] == ['fechadora:feed'], 'na fechadora aparece a chave de produção')
    mirar('fechadora:feed'); passo(11); cel2.wait_for_timeout(500); passo(1)
    ok(ate(lambda: R('r.feed') is False and S('s.feed') is False), 'olhar para "Parar produção" corta a chegada de caixas')
    foto2('cel-fechadora')
    reto(); mirar('fechadora:feed'); passo(11); cel2.wait_for_timeout(500); passo(1)
    ok(ate(lambda: R('r.feed') is True), 'olhar para "Ligar produção" volta a chegada de caixas')
    # TBEN-L: tirar e recolocar o cabo de uma porta
    W('window.__vr.irPonto(2, true)'); passo(3); e = W('window.__vr.estado()')
    ok(e['agir']['inst'] == 'tben' and sorted(a['id'] for a in e['agir']['alvos']) == sorted(f'tben:cabo{i}' for i in range(8)), 'no TBEN-L aparecem oito botões, um por porta (X0 a X7)')
    foto2('cel-tben')
    mirar('tben:cabo3'); passo(11); cel2.wait_for_timeout(500); passo(4); cel2.wait_for_timeout(300); passo(4)
    ok(R('r.ports[3].disc') and R('r.ports[3].state') == 'SEM_DEVICE' and S('s.ports[3].state') == 'SEM_DEVICE', 'olhar para "X3 · tirar cabo" desconecta o hub K1: a porta vai para SEM_DEVICE')
    plug = W('(() => { const g = window.__vr.cena.alvos.portas[3]; return [g.position.x - g.userData.base.x, g.rotation.z]; })()')
    ok(plug[0] > 0.02 and plug[1] < -0.5, f'na cena, o conector M12 sai da porta e fica pendurado ({plug[0]*100:.1f} cm, {math.degrees(plug[1]):.0f}°)')
    foto2('cel-cabo-fora')
    passo(4); cel2.wait_for_timeout(300); passo(1); ok(R('r.ports[3].disc'), 'o olhar parado no botão não repete (o cabo continua fora)')
    reto(); mirar('tben:cabo3'); passo(7); cel2.wait_for_timeout(1200); passo(1)
    ok(ate(lambda: not R('r.ports[3].disc') and R('r.ports[3].state') == 'OPERATE'), 'olhar de novo (0,5 s) recoloca o cabo: a porta volta a OPERATE')
    # trava na tela do PC
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(500); passo(3)
    ok(len(W('window.__vr.estado().agir.alvos')) == 0 and 'só observa' in cel2.inner_text('#stAgir'), 'desmarcada a caixa na tela do PC, somem os alvos do olhar: o óculos só observa')
    r = W("fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'cabo', porta: 0, conectado: false }) }).then(r => r.status)")
    ok(r == 403 and not R('r.ports[0].disc'), 'e o servidor recusa comando do óculos com a interação desligada')
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(400)

    # ------------------------------------------------------------------ espelho do óculos
    print('Espelho do óculos (tela do PC)')
    W('window.__vr.irPonto(2, true)'); W('window.__vr.acao("sinais")'); passo(2)
    for _ in range(4): passo(2, 16); cel2.wait_for_timeout(140)
    pc.evaluate("document.querySelector('#btVR').click()")
    pc.wait_for_function("!document.querySelector('#vrEspelho').disabled && /agora/.test(document.querySelector('#vrLigados').textContent)", timeout=8000)
    ok('1 celular' in pc.inner_text('#vrLigados') or 'celulares' in pc.inner_text('#vrLigados'), 'a janela conta o celular ligado: ' + pc.inner_text('#vrLigados'))
    pc.evaluate("document.querySelector('#vrEspelho').click()")
    for _ in range(5): pc.evaluate('window.__tben.cena.desenhar(2, 100)'); passo(2, 16); cel2.wait_for_timeout(140)
    pc.evaluate('window.__tben.cena.desenhar(4, 100)'); passo(2, 16); cel2.wait_for_timeout(200)
    pose = pc.evaluate('window.__tben.cena.camPose()'); cab = W('window.__vr.estado().cabeca')
    ok(math.dist(pose['p'], cab) < 0.05 and not pc.is_hidden('#espBarra'), f'a câmera do PC está na cabeça de quem usa o óculos (diferença de {math.dist(pose["p"], cab) * 100:.1f} cm)')
    ok('TBEN-L' in pc.inner_text('#espTxt') and 'Sinais IO-Link' in pc.inner_text('#espTxt') and pc.evaluate('window.__tben.cena.temSinais()'), 'a faixa do espelho diz o ponto e os Sinais IO-Link; a tela do PC acompanha: ' + pc.inner_text('#espTxt'))
    passo(2, 16); cel2.wait_for_timeout(200); pc.evaluate('window.__tben.cena.desenhar(2, 50)'); passo(2, 16); pc.screenshot(path=os.path.join(pasta, 'espelho.jpg'), type='jpeg', quality=85, timeout=120000)
    pc.evaluate("document.querySelector('#espSair').click()"); pc.evaluate('window.__tben.cena.desenhar(2, 50)')
    ok(pc.is_hidden('#espBarra') and not pc.evaluate('window.__tben.cena.temSinais()') and pc.evaluate('window.__tben.cena.controles.enabled'), 'sair do espelho devolve a câmera e os sinais da tela do PC')
    W('window.__vr.sair()'); cel2.wait_for_timeout(600); pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_timeout(2600)
    ok(pc.is_disabled('#vrEspelho'), 'quem sai some do espelho')
    fonte = W("fetch('js/vr.js').then(r => r.text())")
    ok(fonte.count("method: 'POST'") == 2 and "'api/vr/pose'" in fonte and "'api/vr/comando'" in fonte, 'o vr.js só envia a pose e os comandos do canal do óculos')
    ok(not erros, 'nenhum erro de página' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    b.close()
print(f'\n{n} verificações, {falhas} falha(s)'); sys.exit(1 if falhas else 0)
