// Figuras da seção "Realidade virtual no celular" do guia (guia/24 a 29), todas tiradas do próprio simulador.
// Antes: ./tools/servidor-teste.sh  e  node tools/teste-vr-navegador.js /tmp/fotos-nav  (ele grava a janela do QR Code, o preparo,
// os dois olhos, o menu do olhar e o espelho). Este roteiro copia essas fotos e tira a da área de trabalho do robô vista de óculos.
// Uso: node tools/gerar-prints-vr.js /tmp/fotos-nav [porta da tela, padrão 3461]
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const fs = require('fs'), path = require('path');
const origem = process.argv[2], porta = Number(process.argv[3]) || 3461, GUIA = path.join(__dirname, '..', 'guia');
if (!origem) { console.log('uso: node tools/gerar-prints-vr.js <pasta das fotos do teste-vr-navegador> [porta]'); process.exit(2); }
const copias = [['janela-qr-recorte.jpg', '24-vr-janela-qr.jpg'], ['cel-preparo.jpg', '25-vr-preparo.jpg'], ['cel-vr.jpg', '26-vr-dois-olhos.jpg'], ['cel-menu.jpg', '27-vr-menu-olhar.jpg'], ['espelho.jpg', '29-vr-espelho.jpg']];
for (const [de, para] of copias) { fs.copyFileSync(path.join(origem, de), path.join(GUIA, para)); console.log('ok', para); }
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(`http://127.0.0.1:${porta}/?gancho=1&captura=1`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__sim && window.__sim.cena && window.__sim.cena.pronto(), null, { timeout: 120000 });
  // de pé diante do painel fixo da frente (o ponto "De frente para o robô" do vr.js), com a área de trabalho à mostra, como de óculos
  const url = await p.evaluate(() => { const c = window.__sim.cena, t = c.tres, T = t.THREE; c.parar(true); document.body.classList.add('sem-paineis'); window.dispatchEvent(new Event('resize'));
    for (const k of ['rotulos', 'locs', 'rastro', 'envelope']) c.opcao(k, false); c.opcao('area', true);
    const a = t.paraThree([250, -1150, 0]), o = t.paraThree([60, 0, 0]), pos = new T.Vector3(a.x, 1.5, a.z), d = new T.Vector3(o.x, 1.5, o.z).sub(pos);
    const q = new T.Quaternion().setFromEuler(new T.Euler(-0.5, Math.atan2(-d.x, -d.z), 0, 'YXZ'));
    c.espelho({ p: pos.toArray(), q: q.toArray(), fov: 70 }); c.desenhar(4, 100);
    const gl = t.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g2 = cv.getContext('2d'), im = g2.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    g2.putImageData(im, 0, 0); c.espelho(null); c.opcao('area', false); return cv.toDataURL('image/jpeg', 0.88); });
  fs.writeFileSync(path.join(GUIA, '28-vr-area-trabalho.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log('ok 28-vr-area-trabalho.jpg');
  console.log('erros de página:', erros.length ? erros.join(' | ') : 'nenhum'); await b.close(); process.exit(erros.length ? 1 : 0);
})();
