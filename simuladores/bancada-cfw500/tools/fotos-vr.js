'use strict';
/* Fotos de cada ponto de observação da realidade virtual, para conferir a vista (nada tapando, nada incompleto, nada atravessando a câmera).
 * Para cada ponto: de frente (como a pessoa nasce) e olhando 55° para cima. Mais uma volta de 360° a partir do primeiro ponto.
 * Precisa do Playwright e do Chrome (ferramenta de quem desenvolve). Com o simulador de pé:  node tools/fotos-vr.js <pasta> <porta> */
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const PASTA = path.resolve(process.argv[2] || '/tmp/fotos-pontos'), PORTA = Number(process.argv[3]) || 3053; fs.mkdirSync(PASTA, { recursive: true });
const { poeGancho } = require('./gancho-vr');
(async () => {
  const nav = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors', '--disable-background-networking', '--disable-sync', '--no-first-run'] });
  const cx = await nav.newContext({ viewport: { width: 1120, height: 700 }, ignoreHTTPSErrors: true }); await poeGancho(cx); const pg = await cx.newPage(); pg.on('pageerror', (e) => console.log('ERRO DE PÁGINA:', e.message));
  await pg.goto(`https://127.0.0.1:${PORTA + 5000}/vr.html?comando=olhar`); await pg.waitForFunction(() => window.__vr && __vr.estado().carregada, null, { timeout: 120000 });
  await pg.evaluate(async () => { await __vr.entrar('mono'); __vr.parar(true); const b = __vr.banc; b.acao('X1', { ligada: true }); b.acao('Q1', { fechado: true }); b.avanca(3); __vr.desenhar(5, 16); });
  const foto = async (nome) => { const u = await pg.evaluate(() => { __vr.desenhar(2, 16); return __vr.cena.dom.toDataURL('image/jpeg', 0.86); }); fs.writeFileSync(path.join(PASTA, nome), Buffer.from(u.split(',')[1], 'base64')); };
  const n = await pg.evaluate(() => __vr.pontos().length);
  for (let i = 0; i < n; i++) {
    const p = await pg.evaluate((i) => { __vr.irPonto(i, true); const P = __vr.pontos()[i], h = new THREE.Vector3(); __vr.rig.updateMatrixWorld(true); __vr.cabeca.getWorldPosition(h); const d = Math.hypot(P.olha[0] - h.x, P.olha[1] - h.z); __vr.mirarEm(P.olha[0], h.y + Math.tan(P.baixo || 0) * d, P.olha[1]); return { nome: P.nome, x: +h.x.toFixed(2), z: +h.z.toFixed(2), olha: P.olha }; }, i);
    await foto(`ponto-${i + 1}.jpg`);
    await pg.evaluate((i) => { const P = __vr.pontos()[i], h = new THREE.Vector3(); __vr.cabeca.getWorldPosition(h); const d = Math.hypot(P.olha[0] - h.x, P.olha[1] - h.z); __vr.mirarEm(P.olha[0], h.y + Math.tan(55 * Math.PI / 180) * d, P.olha[1]); }, i);
    await foto(`ponto-${i + 1}-cima.jpg`); console.log(`ponto ${i + 1}: ${p.nome}  em x=${p.x} z=${p.z}, olhando para (${p.olha.join(', ')})`);
  }
  for (const [k, a] of [['esquerda', 90], ['tras', 180], ['direita', 270]]) { await pg.evaluate((a) => { __vr.irPonto(0, true); const h = new THREE.Vector3(); __vr.cabeca.getWorldPosition(h); const r = a * Math.PI / 180; __vr.mirarEm(h.x - Math.sin(r) * 3, h.y - 0.3, h.z - Math.cos(r) * 3); }, a); await foto(`volta-${k}.jpg`); }
  await nav.close(); console.log('fotos em', PASTA);
})().catch((e) => { console.error(e); process.exit(1); });
