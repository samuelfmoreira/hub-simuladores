// Fotos para ESCOLHER e CONFERIR os pontos de observação da realidade virtual:
//   planta.jpg          a cena vista de cima, sem perspectiva, com grade de 1 m, eixos e os pontos atuais numerados
//   ponto-N.jpg         o que a pessoa vê ao nascer no ponto N
//   ponto-N-cima.jpg    o mesmo ponto olhando 55° para cima (teto, coisas penduradas, peças incompletas)
//
// As fotos saem da TELA DO PC, com a câmera posta na cabeça de quem estaria de óculos (o mesmo cena.espelho() do espelho).
// Por que não do celular emulado: lá, com o laço parado, o navegador de teste perdeu o contexto 3D e devolveu fotos pretas várias vezes.
// (As fotos dos dois olhos e do menu do olhar saem do teste-vr-navegador.js: cel-vr.jpg e cel-menu.jpg.)
//
// Antes: suba o simulador (SIM_IP=127.0.0.1 SIM_HTTP_PORT=<porta> HUB=1 SIM_SEM_GRAVAR=1 node server.js) e deixe de pé.
// Uso:   node fotos-vr.js <pasta> [porta da tela] [metros que a planta mostra de cima a baixo, padrão 24] [altura do corte em m, padrão 3]
//
// Precisa do gancho de teste da tela do PC: window[CFG.ganchoPc].cena com pronto(), parar(), desenhar(), opcao(), espelho(), tres e tcp().
// Lê os PONTOS direto do public/js/vr.js que o simulador está servindo: mudou o vr.js, rode de novo.
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const CFG = {
  ganchoPc: '__sim',                  // gancho de teste da tela do PC (tools/gancho.js, servido com GANCHO=1)
  desligar: ['rotulos', 'locs', 'rastro', 'envelope'], // as mesmas opções que o vr.js desliga
  altura: 1.65,                       // altura dos olhos, em metros (a mesma do vr.js)
  carona: [-0.65, 0.25, 0.9],         // sem uso no i4L (não há ponto de carona)
  campo: 70,                          // campo de visão vertical da foto, em graus
};
const pasta = process.argv[2], porta = Number(process.argv[3]) || 3461, alturaPlanta = Number(process.argv[4]) || 24, corte = Number(process.argv[5]) || 3;
if (!pasta) { console.log('uso: node fotos-vr.js <pasta> [porta da tela] [metros da planta] [altura do corte]'); process.exit(2); }
const fs = require('fs'); fs.mkdirSync(pasta, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1400, height: 760 } })).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(`http://127.0.0.1:${porta}/?gancho=1&captura=1`, { waitUntil: 'load' });
  await p.waitForFunction((g) => window[g] && window[g].cena && window[g].cena.pronto(), CFG.ganchoPc, { timeout: 120000 });
  const fonte = await p.evaluate(() => fetch('js/vr.js').then((r) => r.text())), lit = fonte.match(/const PONTOS = (\[[\s\S]*?\n\]);/);
  if (!lit) { console.log('FALHA: não achei "const PONTOS = [ ... ];" no public/js/vr.js'); await b.close(); process.exit(1); }
  const PONTOS = new Function('return ' + lit[1])();
  await p.evaluate(([g, desligar]) => { const c = window[g].cena; c.parar(true); for (const k of desligar) c.opcao(k, false); c.desenhar(3, 50);
    // a foto é lida direto do desenho (readPixels), logo depois de desenhar; "porCima" desenha em 2D sobre ela
    window.__fotoCena = (porCima) => { const gl = c.tres.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g2 = cv.getContext('2d'), im = g2.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      g2.putImageData(im, 0, 0); if (porCima) porCima(g2, w, h); return cv.toDataURL('image/jpeg', 0.86); }; }, [CFG.ganchoPc, CFG.desligar]);
  const grava = (n, url) => fs.writeFileSync(`${pasta}/${n}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  const vivo = async (onde) => { if (await p.evaluate((g) => window[g].cena.tres.renderer.getContext().isContextLost(), CFG.ganchoPc)) { console.log(`FALHA: o navegador de teste perdeu o contexto 3D (${onde}). Rode de novo.`); await b.close(); process.exit(1); } };

  // ---- planta: câmera sem perspectiva, na altura do corte, olhando para baixo (X da cena para a direita, Z para baixo).
  //      A grade, os eixos e os pontos são desenhados por cima da foto, em 2D: nada é acrescentado à cena 3D.
  const planta = await p.evaluate(([g, PONTOS, alt, corte]) => { const c = window[g].cena, t = c.tres, T = t.THREE, r = t.renderer, tam = r.getSize(new T.Vector2());
    const meia = alt / 2, asp = tam.x / tam.y, cam = new T.OrthographicCamera(-meia * asp, meia * asp, meia, -meia, 0.01, 100); cam.position.set(0, corte, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    r.setScissorTest(false); r.setViewport(0, 0, tam.x, tam.y); r.render(t.cena, cam);
    const lista = PONTOS.map((pt, i) => { if (!pt.pos) return { n: i + 1, nome: pt.nome, livre: true };
      const a = t.paraThree([pt.pos[0], pt.pos[1], 0]), o = pt.olha ? t.paraThree([pt.olha[0], pt.olha[1], 0]) : null;
      return { n: i + 1, nome: pt.nome, x: +a.x.toFixed(2), z: +a.z.toFixed(2), ox: o ? o.x : null, oz: o ? o.z : null }; });
    return { lista, url: window.__fotoCena((g2, w, h) => { const k = h / alt, X = (x) => w / 2 + x * k, Z = (z) => h / 2 + z * k, nx = Math.ceil(meia * asp), nz = Math.ceil(meia), e = w / 1400;
      g2.lineWidth = e; for (let i = -nx; i <= nx; i++) { g2.strokeStyle = i % 5 ? 'rgba(0,110,200,.28)' : 'rgba(0,70,160,.7)'; g2.beginPath(); g2.moveTo(X(i), 0); g2.lineTo(X(i), h); g2.stroke(); }
      for (let i = -nz; i <= nz; i++) { g2.strokeStyle = i % 5 ? 'rgba(0,110,200,.28)' : 'rgba(0,70,160,.7)'; g2.beginPath(); g2.moveTo(0, Z(i)); g2.lineTo(w, Z(i)); g2.stroke(); }
      g2.lineWidth = 3 * e; g2.strokeStyle = '#e02020'; g2.beginPath(); g2.moveTo(X(0), Z(0)); g2.lineTo(X(3), Z(0)); g2.stroke(); g2.strokeStyle = '#2040e0'; g2.beginPath(); g2.moveTo(X(0), Z(0)); g2.lineTo(X(0), Z(3)); g2.stroke();
      g2.font = `700 ${18 * e}px Arial`; g2.fillStyle = '#e02020'; g2.fillText('X', X(3) + 5 * e, Z(0) + 6 * e); g2.fillStyle = '#2040e0'; g2.fillText('Z', X(0) - 6 * e, Z(3) + 20 * e);
      g2.fillStyle = '#10233b'; g2.font = `600 ${15 * e}px Arial`; for (let i = -nx; i <= nx; i += 5) if (i) g2.fillText(i + ' m', X(i) + 3 * e, 16 * e); for (let i = -nz; i <= nz; i += 5) if (i) g2.fillText(i + ' m', 3 * e, Z(i) - 4 * e);
      for (const q of lista) { if (q.livre) continue;
        if (q.ox !== null) { const dx = q.ox - q.x, dz = q.oz - q.z, d = Math.hypot(dx, dz) || 1, L = Math.min(d, 2.5); g2.strokeStyle = '#d07000'; g2.lineWidth = 3 * e; g2.beginPath(); g2.moveTo(X(q.x), Z(q.z)); g2.lineTo(X(q.x + dx / d * L), Z(q.z + dz / d * L)); g2.stroke(); }
        g2.fillStyle = '#ffd400'; g2.strokeStyle = '#10233b'; g2.lineWidth = 2 * e; g2.beginPath(); g2.arc(X(q.x), Z(q.z), 13 * e, 0, 7); g2.fill(); g2.stroke();
        g2.fillStyle = '#10233b'; g2.font = `700 ${17 * e}px Arial`; g2.textAlign = 'center'; g2.fillText(String(q.n), X(q.x), Z(q.z) + 6 * e); g2.textAlign = 'left'; } }) }; }, [CFG.ganchoPc, PONTOS, alturaPlanta, corte]);
  grava('planta', planta.url); await vivo('planta');
  console.log(`planta: ${alturaPlanta} m de cima a baixo, cortada a ${corte} m do chão; grade de 1 m (linha forte a cada 5 m); origem da cena nos eixos (X para a direita, Z para baixo).`);
  for (const q of planta.lista) console.log(q.livre ? `  ponto ${q.n}: ${q.nome} (segue uma peça: sem lugar fixo)` : `  ponto ${q.n}: ${q.nome}  x=${q.x} m  z=${q.z} m (metros da cena)`);

  // ---- cada ponto: a câmera da tela vai para a cabeça de quem estaria ali (olhando para o alvo do ponto, e depois 55° para cima)
  for (let i = 0; i < PONTOS.length; i++) for (const cima of [0, 55]) {
    const url = await p.evaluate(([g, pt, cima, CFG]) => { const c = window[g].cena, t = c.tres, T = t.THREE; let pos, alvo;
      if (pt.segue) { const a = c.tcp(); pos = new T.Vector3(a.x + CFG.carona[0], a.y + CFG.carona[1], a.z + CFG.carona[2]); alvo = a.clone(); }
      else { const a = t.paraThree([pt.pos[0], pt.pos[1], 0]), o = t.paraThree([pt.olha[0], pt.olha[1], 0]), y = pt.alt || CFG.altura; pos = new T.Vector3(a.x, y, a.z); alvo = new T.Vector3(o.x, y, o.z); }
      const d = alvo.clone().sub(pos), yaw = Math.atan2(-d.x, -d.z), base = pt.segue ? Math.atan2(d.y, Math.hypot(d.x, d.z)) : (pt.baixo || 0);
      const q = new T.Quaternion().setFromEuler(new T.Euler(base + cima * Math.PI / 180, yaw, 0, 'YXZ'));
      c.espelho(null); c.espelho({ p: pos.toArray(), q: q.toArray(), fov: CFG.campo }); c.desenhar(4, 100); const u = window.__fotoCena(); c.espelho(null); return u; }, [CFG.ganchoPc, PONTOS[i], cima, CFG]);
    grava(`ponto-${i + 1}${cima ? '-cima' : ''}`, url); await vivo(`ponto ${i + 1}`);
  }
  console.log('erros de página:', erros.length ? erros.join(' | ') : 'nenhum'); console.log(`${1 + 2 * PONTOS.length} fotos em ${pasta}`);
  await b.close(); process.exit(erros.length ? 1 : 0);
})();
