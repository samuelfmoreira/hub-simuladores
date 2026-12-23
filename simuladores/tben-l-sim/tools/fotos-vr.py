"""
Fotos para ESCOLHER e CONFERIR os pontos de observacao da realidade virtual (roteiro da skill realidade-virtual-simuladores,
refeito para o TBEN-L-SIM). Saem da propria pagina do oculos (vr.html?gancho), no modo "sem oculos", lidas direto do desenho:
  planta.jpg         a cena vista de cima, sem perspectiva, com grade de 1 m e os pontos numerados
  ponto-N.jpg        o que a pessoa ve ao nascer no ponto N
  ponto-N-baixo.jpg  nos pontos de instrumento: olhando 25 graus para baixo (o instrumento)
  ponto-N-cima.jpg   o mesmo ponto olhando 55 graus para cima (teto, coisas penduradas, pecas incompletas)
Antes:  SIM_SEM_GRAVAR=1 PORT=8081 node src/server.js --sem-profinet      Uso:  python3 -u tools/fotos-vr.py <pasta> [porta da tela, padrao 8081] [metros da planta, padrao 16]
"""
import sys, os, base64, json
from playwright.sync_api import sync_playwright
pasta = sys.argv[1]; porta = int(sys.argv[2]) if len(sys.argv) > 2 else 8081; alt = float(sys.argv[3]) if len(sys.argv) > 3 else 16
os.makedirs(pasta, exist_ok=True)
def grava(nome, url): open(os.path.join(pasta, nome + '.jpg'), 'wb').write(base64.b64decode(url.split(',')[1]))
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors'])
    pg = b.new_context(viewport={'width': 1280, 'height': 720}, ignore_https_errors=True).new_page(); erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto(f'https://127.0.0.1:{porta + 5000}/vr.html?gancho', wait_until='load')
    pg.wait_for_function('window.__vr && window.__vr.cena.pronto() && window.__vr.estado().R', timeout=120000)
    pg.evaluate("(async () => { const v = window.__vr; v.parar(true); await v.entrar('mono'); })()"); pg.wait_for_timeout(400)
    planta = pg.evaluate("""(alt) => { const v = window.__vr, t = v.cena.tres, T = t.THREE, r = t.renderer, tam = r.getSize(new T.Vector2()), corte = 3.2, CX = -2.4, CZ = 1.2;
      const meia = alt / 2, asp = tam.x / tam.y, cam = new T.OrthographicCamera(-meia * asp, meia * asp, meia, -meia, 0.01, 100); cam.position.set(CX, corte, CZ); cam.up.set(0, 0, -1); cam.lookAt(CX, 0, CZ);
      r.setScissorTest(false); r.setViewport(0, 0, tam.x, tam.y); r.render(t.cena, cam);
      const src = r.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.drawImage(src, 0, 0);
      const w = cv.width, h = cv.height, k = h / alt, X = x => w / 2 + (x - CX) * k, Z = z => h / 2 + (z - CZ) * k, e = w / 1280;
      g.lineWidth = e; for (let i = -16; i <= 16; i++) { g.strokeStyle = i % 5 ? 'rgba(120,190,255,.3)' : 'rgba(120,190,255,.8)'; g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), h); g.stroke(); g.beginPath(); g.moveTo(0, Z(i)); g.lineTo(w, Z(i)); g.stroke(); }
      g.font = `600 ${14 * e}px Arial`; g.fillStyle = '#cfe6ff'; for (let i = -15; i <= 15; i += 1) { g.fillText('x' + i, X(i) + 2 * e, 14 * e); g.fillText('z' + i, 2 * e, Z(i) - 3 * e); }
      v.PONTOS.forEach((q, i) => { const dx = q.olha[0] - q.pos[0], dz = q.olha[1] - q.pos[1], d = Math.hypot(dx, dz) || 1;
        g.strokeStyle = '#ff9a3d'; g.lineWidth = 3 * e; g.beginPath(); g.moveTo(X(q.pos[0]), Z(q.pos[1])); g.lineTo(X(q.pos[0] + dx / d * 0.9), Z(q.pos[1] + dz / d * 0.9)); g.stroke();
        g.fillStyle = '#ffd400'; g.beginPath(); g.arc(X(q.pos[0]), Z(q.pos[1]), 11 * e, 0, 7); g.fill(); g.fillStyle = '#10233b'; g.font = `700 ${15 * e}px Arial`; g.textAlign = 'center'; g.fillText(String(i + 1), X(q.pos[0]), Z(q.pos[1]) + 5 * e); g.textAlign = 'left'; });
      return { url: cv.toDataURL('image/jpeg', 0.86), pontos: v.PONTOS.map((q, i) => `${i + 1}. ${q.nome}: pos ${q.pos} olha ${q.olha}${q.alt ? ' olhos a ' + q.alt + ' m' : ''}`) }; }""", alt)
    grava('planta', planta['url']); print('\n'.join(planta['pontos']))
    n = pg.evaluate('window.__vr.PONTOS.length')
    foto = """([i, pitch]) => { const v = window.__vr; v.mirar({ yaw: 0, pitch: 0 }); v.desenhar(1, 50); v.irPonto(i, true); v.mirar({ yaw: 0, pitch }); v.desenhar(4, 250); return v.cena.tres.renderer.domElement.toDataURL('image/jpeg', 0.86); }"""
    for i in range(n):
        inst = pg.evaluate('(i) => !!window.__vr.PONTOS[i].inst', i)
        grava(f'ponto-{i + 1}', pg.evaluate(foto, [i, 0])); pg.wait_for_timeout(150)
        if inst: grava(f'ponto-{i + 1}-baixo', pg.evaluate(foto, [i, -0.44])); pg.wait_for_timeout(150)
        grava(f'ponto-{i + 1}-cima', pg.evaluate(foto, [i, 0.96])); pg.wait_for_timeout(150)
        if pg.evaluate('window.__vr.cena.tres.renderer.getContext().isContextLost()'): print('FALHA: o navegador de teste perdeu o contexto 3D no ponto', i + 1); break
        print('ok ponto', i + 1)
    print('erros de pagina:', erros); b.close()
