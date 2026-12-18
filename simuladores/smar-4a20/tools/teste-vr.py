"""
TESTE DE NAVEGADOR da realidade virtual: a tela do PC e um celular emulado, juntos (Playwright, desenho por software).
Confere a janela do QR Code, o giroscopio, o menu do olhar, a INTERACAO (chave magnetica e painel local pelo olhar),
a trava "so observa" e o espelho do oculos. Grava fotos na pasta indicada.
Antes:  SIM_SEM_GRAVAR=1 node server.js          Uso:  python tools/teste-vr.py <pasta das fotos> [porta da tela, padrao 3470]
O gancho de teste da tela do PC e injetado aqui (o pacote nao leva nenhum window.__); o do celular so existe com ?gancho.
"""
import sys, os, math, json, base64
from playwright.sync_api import sync_playwright
pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 3470; os.makedirs(pasta, exist_ok=True)
n = 0; falhas = 0
def ok(c, t):
    global n, falhas
    n += 1; falhas += 0 if c else 1; print(f"  {'ok  ' if c else 'FALHA'} {t}", flush=True)
def gancho(route):
    r = route.fetch(); route.fulfill(response=r, body=r.text().replace('cena.selecionado = sel;', 'cena.selecionado = sel; window.__cena = cena; window.__est = () => est;', 1))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors', '--no-sandbox'])
    erros = []
    # ------------------------------------------------------------------ tela do PC
    pc = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    pc.on('pageerror', lambda e: erros.append('PC: ' + str(e)))
    pc.add_init_script("try { localStorage.setItem('smar4a20.visto', '1'); localStorage.setItem('smar4a20.imagem', 'leve'); } catch (e) {}")
    pc.route('**/script.js', gancho)
    pc.goto(f'http://127.0.0.1:{porta}', wait_until='load'); pc.wait_for_function('window.__cena && window.__cena.pronto()', timeout=120000)
    pc.evaluate('window.__cena.parar(true)')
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

    # ------------------------------------------------------------------ celular emulado
    cel = b.new_context(viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True, device_scale_factor=2, ignore_https_errors=True).new_page()
    cel.on('pageerror', lambda e: erros.append('CELULAR: ' + str(e)))
    cel.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')
    cel.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    V = lambda js: cel.evaluate(js)
    V('window.__vr.parar(true); window.__vr.giroFixo(90)')
    print('Página do celular')
    ok(cel.inner_text('#stSim') == 'Ligado ao simulador' and cel.inner_text('#stCena') == 'Skid 3D carregado' and 'Interação ligada' in cel.inner_text('#stAgir'), 'tela de preparo: ligado ao simulador, skid carregado, interação ligada')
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
    # menu do olhar: olhar para os pés abre; ficar olhando "Próximo ponto" (coluna da esquerda, fileira de cima) escolhe
    giro(0, -70); quadros(6); ok(V('window.__vr.estado().menu'), 'olhar para os pés abre o menu do olhar')
    foto('cel-menu'); V('window.__vr.acao("ponto")'); quadros(2)
    ok(V('window.__vr.estado().pontoAt') == 1, 'Próximo ponto leva ao Painel local PL-101')
    giro(0, 0); quadros(5)
    V('window.__vr.acao("raiox")'); quadros(2); ok(V('window.__vr.estado().comRaioX') and V('window.__vr.cena.emRaioX'), 'Raio-X liga pelo menu (carcaças translúcidas)')
    V('window.__vr.acao("raiox")'); quadros(2)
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
        """vira a cabeça para o alvo do olhar pedido (posição lida do próprio vr.js)"""
        return W("""(id) => { const v = window.__vr, e = v.estado(), a = e.agir.alvos.find(x => x.id === id); if (!a) return false;
          const c = e.cabeca, dx = a.pos[0] - c[0], dy = a.pos[1] - c[1], dz = a.pos[2] - c[2];
          v.mirar({ yaw: Math.atan2(-dx, -dz) - v.rig.rotation.y, pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); return true; }""", idAlvo)
    def foto2(nome): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(W("(() => { window.__vr.desenhar(1, 30); return window.__vr.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.85); })()").split(',')[1]))
    inst = lambda tag: W(f"window.__vr.R().inst['{tag}']")
    W('window.__vr.irPonto(2, true)'); passo(3); e = W('window.__vr.estado()')
    ok(e['agir']['tag'] == 'FIT-102' and len([a for a in e['agir']['alvos'] if a['id'].startswith('FIT-102')]) == 3, 'no ponto do FIT-102 aparecem os três botões do olhar (Z, plaqueta, S)')
    ok(e['agir']['foco'] == '' and not e['plaq'].get('FIT-102'), 'chegar ao ponto olhando reto não escolhe nada (o visor ampliado fica no meio)')
    foto2('cel-instrumento')
    mirar('FIT-102Z'); passo(14); ok(not inst('FIT-102').get('chave'), 'com a plaqueta fechada, olhar para Z não põe a chave (pede para girar a plaqueta)')
    mirar('FIT-102P'); passo(5); ok(not W('window.__vr.estado().plaq')['FIT-102'] if 'FIT-102' in W('window.__vr.estado().plaq') else True, 'meio segundo de olhar ainda não gira a plaqueta')
    passo(8); ok(W('window.__vr.estado().plaq').get('FIT-102') is True and W("window.__vr.cena.inst['FIT-102'].userData.ajuste.aberta"), 'ficar olhando 0,9 s gira a plaqueta')
    lcd0 = json.dumps(inst('FIT-102')['lcd']); mirar('FIT-102Z'); passo(13); cel2.wait_for_timeout(400); passo(1)
    ok(inst('FIT-102').get('chave') == 'Z', 'olhar para "Chave em Z" põe a chave magnética em Z (no simulador)')
    passo(4); cel2.wait_for_timeout(1800); passo(3); foto2('cel-chave-z')
    ok(json.dumps(inst('FIT-102')['lcd']) != lcd0 and W("window.__vr.cena.inst['FIT-102'].userData.ajuste.chave.visible"), 'com a chave em Z o visor do instrumento muda e a chave aparece no orifício')
    ok(inst('FIT-102').get('chave') == 'Z', 'a chave FICA no orifício enquanto não for tirada (o olhar parado no botão não repete)')
    W('window.__vr.mirar({ yaw: 0, pitch: 0 })'); passo(2); mirar('FIT-102Z'); passo(8); cel2.wait_for_timeout(400); passo(1)
    ok(not inst('FIT-102').get('chave'), 'olhar de novo para o botão (0,5 s) tira a chave')
    mirar('FIT-102S'); passo(13); cel2.wait_for_timeout(400); passo(1); ok(inst('FIT-102').get('chave') == 'S', 'chave em S')
    W('window.__vr.mirar({ yaw: 0, pitch: 0 })'); passo(2); mirar('FIT-102P'); passo(13); cel2.wait_for_timeout(400); passo(1)
    ok(not inst('FIT-102').get('chave') and not W('window.__vr.estado().plaq')['FIT-102'], 'fechar a plaqueta tira a chave')
    # painel local
    W('window.__vr.irPonto(1, true)'); passo(3); e = W('window.__vr.estado()')
    ok(sorted(a['id'] for a in e['agir']['alvos']) == ['BT_DESLIGA', 'BT_LIGA', 'EMERGENCIA'], 'no painel local os alvos são os três comandos da porta')
    mirar('BT_DESLIGA'); passo(13); cel2.wait_for_timeout(1200); passo(1); r0 = W('window.__vr.R().clp.run')
    W('window.__vr.mirar({ yaw: 0, pitch: 0.5 })'); passo(2); mirar('BT_LIGA'); passo(6); foto2('cel-painel'); ap = False
    for _ in range(14):
        passo(1); ap = ap or W('window.__vr.R().di.BT_LIGA')
    cel2.wait_for_timeout(1100); passo(1)
    ok(not r0 and ap and W('window.__vr.R().clp.run') and not W('window.__vr.R().di.BT_LIGA'), 'olhar para DESLIGA para o processo; olhar para LIGA aperta o botão (pulso) e o processo parte')
    W('window.__vr.mirar({ yaw: 0, pitch: 0.5 })'); passo(2); mirar('EMERGENCIA'); passo(13); cel2.wait_for_timeout(400); passo(1)
    ok(W('window.__vr.R().di.EMERGENCIA') and pc.evaluate('window.__est().di.EMERGENCIA'), 'olhar para o cogumelo aciona a emergência (e a tela do PC mostra)')
    W('window.__vr.mirar({ yaw: 0, pitch: 0.5 })'); passo(2); mirar('EMERGENCIA'); passo(13); cel2.wait_for_timeout(400); passo(1)
    ok(not W('window.__vr.R().di.EMERGENCIA'), 'olhar de novo solta a emergência')
    # pelo controle: a ação "agir" aciona na hora o que está na mira
    mirar('BT_DESLIGA'); passo(1); W('window.__vr.acao("agir")'); cel2.wait_for_timeout(1000); passo(1)
    ok(not W('window.__vr.R().clp.run'), 'pelo controle (botão C): aciona na hora o que está na mira')
    # trava na tela do PC
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(500); passo(3)
    ok(len(W('window.__vr.estado().agir.alvos')) == 0 and 'só observa' in cel2.inner_text('#stAgir'), 'desmarcada a caixa na tela do PC, somem os alvos do olhar: o óculos só observa')
    r = W("fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'botao', nome: 'BT_LIGA' }) }).then(r => r.status)")
    ok(r == 403, 'e o servidor recusa comando do óculos com a interação desligada')
    pc.evaluate("document.querySelector('#vrInterage').click()"); cel2.wait_for_timeout(400)

    # ------------------------------------------------------------------ espelho do óculos
    print('Espelho do óculos (tela do PC)')
    W('window.__vr.irPonto(4, true)'); W('window.__vr.acao("raiox")'); passo(2); mirar('LIT-101P'); passo(13)
    for _ in range(4): passo(2, 16); cel2.wait_for_timeout(140)
    pc.wait_for_function("!document.querySelector('#vrEspelho').disabled", timeout=8000)
    ok('1 celular' in pc.inner_text('#vrLigados') or 'celulares' in pc.inner_text('#vrLigados'), 'a janela conta o celular ligado: ' + pc.inner_text('#vrLigados'))
    pc.evaluate("document.querySelector('#vrEspelho').click()")
    for _ in range(5): pc.evaluate('window.__cena.desenhar(2, 100)'); passo(2, 16); cel2.wait_for_timeout(140)
    pc.evaluate('window.__cena.desenhar(4, 100)'); passo(2, 16); cel2.wait_for_timeout(200)      # o celular pausado para de mandar pose: empurra quadros logo antes de ler a faixa
    pose = pc.evaluate('window.__cena.camPose()'); cab = W('window.__vr.estado().cabeca')
    ok(math.dist(pose['p'], cab) < 0.05 and not pc.is_hidden('#espBarra'), f'a câmera do PC está na cabeça de quem usa o óculos (diferença de {math.dist(pose["p"], cab) * 100:.1f} cm)')
    ok('LIT-101' in pc.inner_text('#espTxt') and pc.evaluate('window.__cena.emRaioX') and 'Raio-X' in pc.inner_text('#espTxt') and 'plaqueta aberta' in pc.inner_text('#espTxt') and pc.evaluate("window.__cena.inst['LIT-101'].userData.ajuste.aberta"), 'a faixa do espelho diz o ponto, o Raio-X e a plaqueta; a tela do PC acompanha os dois: ' + pc.inner_text('#espTxt'))
    passo(2, 16); cel2.wait_for_timeout(200); pc.evaluate('window.__cena.desenhar(2, 50)'); passo(2, 16); pc.screenshot(path=os.path.join(pasta, 'espelho.jpg'), type='jpeg', quality=85, timeout=120000)
    pc.evaluate("document.querySelector('#espSair').click()"); pc.evaluate('window.__cena.desenhar(2, 50)')
    ok(pc.is_hidden('#espBarra') and not pc.evaluate('window.__cena.emRaioX') and pc.evaluate('window.__cena.ctrl.enabled'), 'sair do espelho devolve a câmera e o Raio-X da tela do PC')
    W('window.__vr.sair()'); cel2.wait_for_timeout(600); pc.evaluate("document.querySelector('#btVR').click()"); pc.wait_for_timeout(2600)
    ok(pc.is_disabled('#vrEspelho'), 'quem sai some do espelho')
    fonte = W("fetch('vr.js').then(r => r.text())")
    ok(fonte.count("method: 'POST'") == 2 and "'api/vr/pose'" in fonte and "'api/vr/comando'" in fonte and '/comando\'' not in fonte.replace("'api/vr/comando'", ''), 'o vr.js só envia a pose e os comandos do canal do óculos (nada de /comando da tela)')
    ok(not erros, 'nenhum erro de página' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    b.close()
print(f'\n{n} verificações, {falhas} falha(s)'); sys.exit(1 if falhas else 0)
