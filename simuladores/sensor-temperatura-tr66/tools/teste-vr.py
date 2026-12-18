"""
TESTE DE NAVEGADOR da realidade virtual: a tela do PC e um celular emulado, juntos (Playwright, desenho por software).
Confere a janela do QR Code, o botao que oculta o que fica por cima do 3D, o menu do olhar, a INTERACAO pelo olhar
(botoeira local, volante, valvula do gas e fio do sensor do TR66), as travas e o espelho do oculos. Grava fotos na pasta indicada.
Antes:  SIM_SEM_GRAVAR=1 SIM_HTTP_PORT=3491 node server.js      Uso:  python tools/teste-vr.py <pasta das fotos> [porta da tela, padrao 3410]
O laco de desenho das duas paginas fica parado: cada quadro e pedido aqui (cena.desenhar). O gancho do celular so existe com ?gancho.
"""
import sys, os, math, json, base64, time, urllib.request
from playwright.sync_api import sync_playwright
pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 3410; os.makedirs(pasta, exist_ok=True)
n = 0; falhas = 0
def ok(c, t):
    global n, falhas
    n += 1; falhas += 0 if c else 1; print(f"  {'ok  ' if c else 'FALHA'} {t}", flush=True)
def api(caminho, corpo=None):
    req = urllib.request.Request(f'http://127.0.0.1:{porta}{caminho}', data=None if corpo is None else json.dumps(corpo).encode(), headers={'Content-Type': 'application/json'})
    try: return json.loads(urllib.request.urlopen(req, timeout=10).read())
    except urllib.error.HTTPError as e: return json.loads(e.read())
estado = lambda: api('/api/estado')
def grava(nome, url): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(url.split(',')[1]))
# direcao (guinada, inclinacao) de um botao do menu do olhar: coluna -1/0/1, fileira 1 (de cima) ou -1
def menu_dir(col, fil, R=1.15, elev=math.radians(-62), dx=0.37, dy=0.125):
    se, ce = math.sin(elev), math.cos(elev); x, y = col * dx, fil * dy; vy = R * se + y * ce; frente = R * ce - y * se
    return math.atan2(-x, frente), math.asin(vy / math.sqrt(x * x + vy * vy + frente * frente))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors'])
    erros = []
    # ------------------------------------------------------------------ tela do PC
    pc = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    pc.on('pageerror', lambda e: erros.append('PC: ' + str(e)))
    pc.goto(f'http://127.0.0.1:{porta}', wait_until='load'); pc.wait_for_function('window.Cena3D && window.Cena3D.tres && window.Cena3D.pronto()', timeout=240000)
    pc.evaluate('window.Cena3D.parar(true); window.Cena3D.desenhar(2, 300)')
    print('Tela do PC: janela do QR Code e botão do que fica por cima do 3D')
    pc.click('#btVR'); pc.wait_for_function("document.querySelector('#vrUrl').textContent.length > 10 || !document.querySelector('#vrErro').hidden", timeout=15000)
    url = pc.inner_text('#vrUrl').replace('\n', ''); ok(url.startswith('https://') and url.endswith(f':{porta + 5000}/vr.html?comando=olhar'), f'endereço https na porta da tela + 5000, com o comando pelo olhar: {url}')
    pc.locator('#vrQr').screenshot(path=os.path.join(pasta, 'qr.png')); pc.screenshot(path=os.path.join(pasta, 'janela-qr.jpg'), type='jpeg', quality=85)
    import cv2
    img = cv2.imread(os.path.join(pasta, 'qr.png')); t1 = cv2.QRCodeDetector().detectAndDecode(img)[0]
    t2 = cv2.QRCodeDetector().detectAndDecode(cv2.GaussianBlur(cv2.resize(img, None, fx=0.7, fy=0.7), (3, 3), 0))[0]
    ok(t1 == url and t2 == url, 'QR Code decodificado (inteiro e reduzido a 70 %, desfocado) = endereço mostrado')
    pc.click('input[name=vrComando][value=controle]'); pc.wait_for_timeout(400)
    ok(pc.inner_text('#vrUrl').replace('\n', '').endswith('comando=controle'), 'trocar para "controle" muda o endereço do QR Code')
    pc.click('input[name=vrComando][value=olhar]'); pc.wait_for_timeout(300)
    ok(pc.is_checked('#vrInterage') and pc.is_disabled('#vrEspelho'), 'a caixa de interação vem marcada; o espelho fica desligado enquanto ninguém entrou')
    pc.click('#vrFechar'); ok(pc.is_hidden('#vrFundo'), 'a janela fecha no X')
    ok(pc.is_hidden('#btEspelho'), 'o botão "Ver o que o óculos vê" fica escondido enquanto ninguém entrou')
    rot = "window.Cena3D.tres.cena.children.filter((o) => o.isSprite && o.visible).length"
    n0 = pc.evaluate(rot); pc.click('#btSobre'); pc.wait_for_timeout(150); n1 = pc.evaluate(rot)
    ok(n0 >= 8 and n1 == 0 and 'Mostrar' in pc.inner_text('#btSobre'), f'"Ocultar o que fica por cima" tira os rótulos do 3D ({n0} -> {n1}) e vira "Mostrar"')
    pc.click('#btSobre'); pc.wait_for_timeout(150); ok(pc.evaluate(rot) == n0 and 'Ocultar' in pc.inner_text('#btSobre'), 'clicar de novo traz tudo de volta')

    # ------------------------------------------------------------------ celular emulado (deitado, toque, sem giroscópio: o olhar é posto pelo gancho)
    cel = b.new_context(viewport={'width': 760, 'height': 360}, device_scale_factor=1, is_mobile=True, has_touch=True, ignore_https_errors=True).new_page()
    cel.on('pageerror', lambda e: erros.append('celular: ' + str(e)))
    cel.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?comando=olhar&gancho', wait_until='load')   # o mesmo endereço do QR Code, por 127.0.0.1; cel.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=240000)
    cel.evaluate("""() => { const v = window.__vr; v.parar(true);
      window.__mira = (P) => { const T = v.cena.tres.THREE, h = new T.Vector3(); v.cabeca.getWorldPosition(h); const dx = P[0] - h.x, dy = P[1] - h.y, dz = P[2] - h.z; v.mirar({ yaw: Math.atan2(-dx, -dz) - v.rig.rotation.y, pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); };
      window.__foto = () => { v.desenhar(1, 30); return v.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.86); };
      window.__olhar = (n, ms) => { v.desenhar(n || 13, ms || 90); return v.estado(); }; }""")
    print('Celular: preparo e entrada')
    cel.wait_for_function("!document.querySelector('#btEntrar').disabled", timeout=10000); cel.screenshot(path=os.path.join(pasta, 'celular-preparo.jpg'), type='jpeg', quality=85)
    ok(cel.is_checked('input[name=comando][value=olhar]') and not cel.is_checked('#cPainel'), 'o comando vem "pelo olhar" (do QR Code) e o painel de informações começa oculto')
    ok('Interação ligada' in cel.inner_text('#stAgir'), 'a tela de preparo diz que a interação está ligada')
    cel.evaluate("window.__vr.entrar('vr')"); cel.wait_for_timeout(400); e = cel.evaluate('window.__olhar(2, 50)')
    ok(e['modo'] == 'vr' and e['pontoAt'] == 0 and not e['painel'], 'entrou de óculos no ponto 1, com a cena limpa (sem painel)')
    dois = cel.evaluate("""() => { const u = window.__foto(), c = window.__vr.cena.tres.renderer.domElement, g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0);
      const a = x.getImageData(0, 0, g.width / 2, g.height).data, d = x.getImageData(g.width / 2, 0, g.width / 2, g.height).data; let dif = 0, cheio = 0; for (let i = 0; i < a.length; i += 40) { dif += Math.abs(a[i] - d[i]); if (a[i] + a[i + 1] + a[i + 2] > 30) cheio++; }
      return { u, dif: dif / (a.length / 40), cheio: cheio / (a.length / 40) }; }""")
    grava('dois-olhos', dois['u']); ok(dois['cheio'] > 0.9 and 0.2 < dois['dif'] < 40, f"dois olhos desenhados, parecidos e não iguais (diferença média {dois['dif']:.1f})")
    time.sleep(0.3); v = api('/api/vr'); ok(v['conectados'] == 1 and v['emVR'] == 1, 'o servidor conta 1 celular ligado e 1 pessoa de óculos')

    print('Menu do olhar')
    cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: -1.08 })'); e = cel.evaluate('window.__olhar(6, 60)'); ok(e['menu'] and e['foco'] == '', 'olhar para os pés abre o menu; o centro é um vão (nada escolhido)')
    grava('menu-do-olhar', cel.evaluate('window.__foto()'))
    y, pt = menu_dir(-1, 1); cel.evaluate('(d) => window.__vr.mirar({ yaw: d[0], pitch: d[1] })', [y, pt]); e = cel.evaluate('window.__olhar(5, 90)'); ok(e['foco'] == 'ponto' and e['pontoAt'] == 0, 'mirar "Próximo ponto" foca o botão, sem escolher antes da hora')
    e = cel.evaluate('window.__olhar(10, 90)'); ok(e['pontoAt'] == 1, 'ficar olhando 1,1 s escolhe: foi para o ponto 2 (botoeira local)')
    cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: 0 })'); e = cel.evaluate('window.__olhar(3, 60)'); ok(not e['menu'], 'levantar o olhar fecha o menu')

    print('Interação: botoeira local BL-101 (alvos = os próprios botões)')
    e = cel.evaluate('window.__olhar(2, 60)'); ids = [a['id'] for a in e['agir']['alvos']]
    ok(e['agir']['tag'] == 'botoeira' and set(ids) == {'BOMBA_LIGA', 'BOMBA_DESLIGA', 'QUEIM_LIGA', 'QUEIM_DESLIGA', 'VALV_MENOS', 'VALV_MAIS', 'RESET'}, f'na botoeira há 7 alvos: {", ".join(ids)}')
    alvo = lambda e, i: next(a['pos'] for a in e['agir']['alvos'] if a['id'] == i)
    nLog = lambda: (estado()['vrLog'] or [{'n': 0}])[-1]['n']; n0 = nLog()
    cel.evaluate('(P) => window.__mira(P)', alvo(e, 'BOMBA_LIGA')); e2 = cel.evaluate('window.__olhar(5, 90)')
    ok(e2['agir']['foco'] == 'BOMBA_LIGA' and estado()['manual']['bomba'] is False, 'mirar LIGA BOMBA foca o botão; com 0,45 s ainda não aciona')
    grava('botoeira-mira', cel.evaluate('window.__foto()'))
    cel.evaluate('window.__olhar(7, 90)'); time.sleep(0.5); s = estado(); ok(s['manual']['bomba'] is True and s['vrLog'][-1]['alvo'] == 'BOMBA_LIGA', 'com 0,9 s aciona: a bomba P-101 liga no simulador')
    cel.evaluate('window.__olhar(12, 90)'); time.sleep(0.3); ok(nLog() == n0 + 1, 'continuar olhando não repete o comando')
    def aciona(e, i, quadros=13):
        cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: 0.6 })'); cel.evaluate('window.__olhar(2, 60)'); cel.evaluate('(P) => window.__mira(P)', alvo(e, i)); cel.evaluate(f'window.__olhar({quadros}, 90)'); time.sleep(0.5); return estado()
    s = aciona(e, 'VALV_MAIS'); ok(s['manual']['valvula'] == 10, 'GÁS +10 %: saída para a TV-101 em 10 %')
    s = aciona(e, 'VALV_MENOS'); ok(s['manual']['valvula'] == 0, 'GÁS −10 %: de volta a 0 %')
    s = aciona(e, 'RESET'); time.sleep(0.8); ok(s['vrLog'][-1]['alvo'] == 'RESET' and estado()['manual']['reset'] is False, 'RESET: impulso aceito e solto pelo servidor')
    s = aciona(e, 'BOMBA_DESLIGA'); ok(s['manual']['bomba'] is False, 'DESLIGA BOMBA: a bomba para')
    api('/api/acao', {'tipo': 'fonte', 'valor': 'clp'}); s = aciona(e, 'BOMBA_LIGA'); ok(s['manual']['bomba'] is False and s['fonte'] == 'clp', 'com o CLP no comando, a botoeira não manda (o servidor recusa)')
    api('/api/acao', {'tipo': 'fonte', 'valor': 'manual'})

    print('Interação: componentes de campo (botões do olhar)')
    def vai(i): cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: 0 })'); cel.evaluate('window.__olhar(1, 30)'); cel.evaluate(f'window.__vr.irPonto({i}, true)'); cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: 0.6 })'); return cel.evaluate('window.__olhar(3, 60)')   # cabeça reta, vai ao ponto e olha para cima (nada na mira)
    time.sleep(5.5); e = vai(4); grava('volante', cel.evaluate("(() => { window.__vr.mirar({ yaw: 0, pitch: -0.2 }); window.__vr.desenhar(2, 60); return window.__foto(); })()")); e = vai(4); ok(e['agir']['tag'] == 'volante' and len(e['agir']['alvos']) == 2, 'no ponto do volante aparecem 2 botões do olhar: ' + ' · '.join(a['txt'] for a in e['agir']['alvos']))
    v0 = estado()['proc']['campo']['vazaoDem']; s = aciona(e, 'volante1'); ok(s['proc']['campo']['vazaoDem'] == v0 + 10, f"Abrir: a vazão pedida vai de {v0:.0f} para {s['proc']['campo']['vazaoDem']:.0f} m³/h")
    e = vai(4); s = aciona(e, 'volante0'); ok(s['proc']['campo']['vazaoDem'] == v0, 'Fechar: volta ao valor de antes')
    e = vai(5); ok(e['agir']['tag'] == 'gas' and e['agir']['alvos'][0]['txt'].startswith('Fechar o gás'), 'no ponto da válvula manual do gás: "Fechar o gás (HV-102)"')
    s = aciona(e, 'gas0'); ok(s['proc']['campo']['pGas'] == 0, 'Fechar o gás: PI-102 em 0 bar')
    e = vai(5); ok(e['agir']['alvos'][0]['txt'].startswith('Abrir o gás'), 'o botão vira "Abrir o gás"'); s = aciona(e, 'gas0'); ok(s['proc']['campo']['pGas'] == 2.5, 'Abrir o gás: pressão de volta a 2,5 bar')
    e = vai(7); ok(e['agir']['tag'] == 'tr66' and e['agir']['alvos'][0]['txt'] == 'Soltar um fio do sensor', 'no ponto do TR66: visor ampliado e "Soltar um fio do sensor"')
    s = aciona(e, 'tr660'); time.sleep(1.0); s = estado(); ok(s['falhas']['ruptura'] is True and s['tr']['falhaSinal'] is True, f"fio solto: o transmissor vai para a corrente de falha ({s['tr']['mA']} mA)")
    cel.evaluate('window.__vr.mirar({ yaw: -0.1, pitch: 0.1 })'); cel.evaluate('window.__olhar(8, 60)'); grava('tr66-fio-solto', cel.evaluate('window.__foto()'))
    e = vai(7); ok(e['agir']['alvos'][0]['txt'] == 'Religar o fio do sensor', 'o botão vira "Religar o fio do sensor"'); s = aciona(e, 'tr660'); ok(s['falhas']['ruptura'] is False, 'fio religado: a falha sai')

    print('Travas: "Sobre a cena" e a caixa da tela do PC')
    cel.evaluate("window.__vr.acao('etiquetas')"); e = vai(7); ok(e['comEtiquetas'] is False and len(e['agir']['alvos']) == 0, '"Sobre a cena: oculto": somem etiquetas, visor ampliado e botões do olhar')
    e = vai(1); ok(len(e['agir']['alvos']) == 7, 'a botoeira, que é de verdade, continua com os 7 alvos'); cel.evaluate("window.__vr.acao('etiquetas')")
    pc.click('#btVR'); pc.wait_for_timeout(300); pc.click('#vrInterage'); time.sleep(0.6); e = vai(1)
    ok(estado()['vrInterage'] is False and len(e['agir']['alvos']) == 0, 'caixa desmarcada na tela do PC: o óculos só observa (nenhum alvo)')
    pc.click('#vrInterage'); time.sleep(0.6); e = vai(1); ok(estado()['vrInterage'] is True and len(e['agir']['alvos']) == 7, 'caixa marcada de novo: os alvos voltam')
    ok('1 celular ligado' in pc.inner_text('#vrLigados') and pc.is_enabled('#vrEspelho'), 'a janela do PC mostra "1 celular ligado agora" e libera o espelho')

    print('Espelho do óculos e registro na tela do PC')
    cel.evaluate("window.__vr.acao('raiox')"); cel.evaluate('window.__vr.irPonto(2, true)'); cel.evaluate('window.__vr.mirar({ yaw: 0, pitch: 0.25 })'); cel.evaluate('window.__olhar(3, 60)'); time.sleep(0.4)
    antes = pc.evaluate('window.Cena3D.camPose()'); pc.click('#vrEspelho'); cel.evaluate('window.__olhar(2, 60)'); time.sleep(0.5); pc.evaluate('window.Cena3D.desenhar(3, 200)')
    cab = cel.evaluate('window.__vr.estado().cabeca'); cam = pc.evaluate('window.Cena3D.camPose()'); d = math.dist(cab, cam['p'])
    ok(d < 0.05 and pc.is_visible('#espBarra') and pc.is_hidden('#vrFundo'), f'a câmera da tela do PC vai para a cabeça de quem está de óculos (diferença {d * 100:.1f} cm)')
    ok('Raio-X' in pc.inner_text('#espTxt') and 'Forno' in pc.inner_text('#espTxt'), 'a faixa do espelho diz o ponto e que o Raio-X está ligado: ' + pc.inner_text('#espTxt'))
    ok(pc.is_visible('#vrRegistro') and 'bomba' in pc.inner_text('#vrRegistro').lower() or 'fio' in pc.inner_text('#vrRegistro').lower(), 'os comandos que vieram do óculos aparecem por cima do 3D')
    pc.screenshot(path=os.path.join(pasta, 'espelho.jpg'), type='jpeg', quality=85)
    pc.click('#btSobre'); ok(pc.is_hidden('#espBarra') and pc.is_hidden('#vrRegistro'), '"Ocultar o que fica por cima" esconde a faixa do espelho e o registro'); pc.click('#btSobre'); ok(pc.is_visible('#espBarra'), 'e "Mostrar" traz de volta')
    pc.click('#espSair'); pc.evaluate('window.Cena3D.desenhar(2, 100)'); dep = pc.evaluate('window.Cena3D.camPose()')
    ok(math.dist(antes['p'], dep['p']) < 0.01 and pc.is_hidden('#espBarra'), 'sair do espelho devolve a câmera da tela ao lugar de antes')

    print('Recurso do processo (Raio-X com o forno aceso) e saída')
    api('/api/acao', {'tipo': 'acel', 'valor': 10}); api('/api/vr/comando', {'tipo': 'botao', 'nome': 'BOMBA_LIGA'}); time.sleep(2.5); api('/api/vr/comando', {'tipo': 'botao', 'nome': 'QUEIM_LIGA'}); time.sleep(4)
    for _ in range(5): api('/api/vr/comando', {'tipo': 'valvula', 'passo': 10})
    time.sleep(1.5); s = estado(); ok(s['proc']['chama'] is True and s['proc']['bombaLigada'] is True, f"sequência pela botoeira (bomba, queimador, gás 50 %): chama acesa, {s['proc']['potencia'] / 1000:.1f} MW")
    cel.evaluate('window.__olhar(8, 60)'); grava('raio-x-forno', cel.evaluate('window.__foto()'))
    for c in [{'tipo': 'botao', 'nome': 'QUEIM_DESLIGA'}, {'tipo': 'botao', 'nome': 'BOMBA_DESLIGA'}]: api('/api/vr/comando', c)
    for _ in range(5): api('/api/vr/comando', {'tipo': 'valvula', 'passo': -10})
    api('/api/acao', {'tipo': 'acel', 'valor': 1})
    cel.evaluate('window.__vr.sair()'); time.sleep(0.6); v = api('/api/vr'); ok(cel.evaluate('window.__vr.estado().modo') is None and v['emVR'] == 0, 'sair: volta à tela de preparo e a pose some do servidor')
    ok(len(erros) == 0, 'nenhum erro de página' + (': ' + ' | '.join(erros)[:400] if erros else ''))
    b.close()
print(f'\n{n} verificações, {falhas} falha(s)'); sys.exit(1 if falhas else 0)
