'use strict';
/* Gera as figuras da seção "Realidade virtual" do GUIA.md a partir do próprio simulador: a tela do PC e um celular emulado, pareados.
 * Precisa do Playwright e do Chrome (ferramenta de quem desenvolve). Com o simulador de pé:  node tools/gerar-prints-vr.js <porta>
 * As figuras do celular (menos a primeira) são tiradas com um olho só, para caberem maiores na página do guia. */
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const PORTA = Number(process.argv[2]) || 3053, GUIA = path.join(__dirname, '..', 'guia'), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const { poeGancho } = require('./gancho-vr');
(async () => {
  const nav = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors', '--disable-background-networking', '--disable-sync', '--no-first-run'] });
  const pc = await (await nav.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); pc.on('pageerror', (e) => console.log('PC ERRO DE PÁGINA:', e.message));
  await pc.goto(`http://127.0.0.1:${PORTA}/?hubRestaurar=1`); await pc.waitForFunction(() => window.SIM && SIM.cena && SIM.banc, null, { timeout: 90000 });
  await pc.evaluate(() => { const b = SIM.banc; b.montagem('pot'); SIM.cena.reconstruir(); b.acao('RP1', { pos: 0.5 }); const m = b.porTipo('multi'); b.acao(m.id, { modo: 1, pv: 'A1.R', pc: 'A1.S' }); b.acao('Q1', { fechado: true }); b.acao('X1', { ligada: true }); });
  await espera(3500); await pc.evaluate(() => { const b = SIM.banc; b.inv.set(121, 30); b.inv.hmi.tecla('i', true); b.inv.hmi.tecla('i', false); }); await espera(2500);
  await pc.evaluate(() => document.querySelector('#btVR').click()); await pc.waitForFunction(() => document.querySelector('#vrUrl').textContent);
  const url = await pc.evaluate(() => document.querySelector('#vrUrl').textContent), sala = url.match(/s=([a-z0-9]+)/)[1];
  await pc.screenshot({ path: path.join(GUIA, 'vr-janela-qr.png') }); console.log('ok vr-janela-qr.png');
  const abre = async (vp, escala) => { const c = await nav.newContext({ viewport: vp, deviceScaleFactor: escala, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true }); await poeGancho(c); const p = await c.newPage(); p.on('pageerror', (e) => console.log('CEL ERRO DE PÁGINA:', e.message));
    await p.goto(`https://127.0.0.1:${PORTA + 5000}/vr.html?comando=olhar&s=${sala}`); await p.waitForFunction(() => window.__vr && __vr.estado().carregada && !__vr.estado().demo, null, { timeout: 120000 }); return p; };
  let cel = await abre({ width: 800, height: 360 }, 2);
  await cel.screenshot({ path: path.join(GUIA, 'vr-preparo.png') }); console.log('ok vr-preparo.png');
  const foto = async (nome) => { const u = await cel.evaluate(() => { __vr.desenhar(1, 16); return __vr.cena.dom.toDataURL('image/jpeg', 0.86); }); fs.writeFileSync(path.join(GUIA, nome), Buffer.from(u.split(',')[1], 'base64')); console.log('ok', nome); };
  const C = (f, a) => cel.evaluate(f, a);
  const mira = (id, tipo, q) => C(([id, tipo, q]) => { const c = __vr.cena.comandos().find((k) => k.u.id === id && k.u.tipo === tipo); __vr.mirarEm(c.p.x, c.p.y, c.p.z); __vr.desenhar(q, 16); }, [id, tipo, q]);
  const giraPelaHmi = () => C(() => { const b = __vr.banc; b.avanca(1); b.inv.set(121, 30); if (!b.inv.runHMI) { b.inv.hmi.tecla('i', true); b.inv.hmi.tecla('i', false); } b.avanca(6); });
  // dois olhos, de frente para a bancada, com o motor girando
  await C(async () => { await __vr.entrar('vr'); __vr.parar(true); __vr.irPonto(0, true); __vr.desenhar(20, 16); }); await giraPelaHmi(); await C(() => { __vr.mirarEm(0.05, 1.28, 0); __vr.desenhar(640, 16); }); await foto('vr-oculos.jpg');
  await cel.context().close(); cel = await abre({ width: 1120, height: 660 }, 1);
  await C(async () => { await __vr.entrar('mono'); __vr.parar(true); __vr.irPonto(1, true); __vr.desenhar(20, 16); }); await giraPelaHmi();
  await mira('S1', 'btn', 90); await foto('vr-botao.jpg');
  await C(() => { __vr.mirarEm(0, 2.7, 0); __vr.desenhar(20, 16); }); await mira('RP1', 'pot', 25); await foto('vr-ajuste.jpg');
  await C(() => { __vr.mirarEm(0, 2.7, 0); __vr.desenhar(140, 16); __vr.irPonto(2, true); }); await mira('A1', 'lcd', 90); await C(() => { const o = __vr.olhar(); void o; __vr.desenhar(30, 16); const p = __vr.pf.g.position; __vr.mirarEm(p.x + 0.1, p.y + 0.06, p.z); __vr.desenhar(8, 16); }); await foto('vr-hmi.jpg');
  await C(() => { __vr.fechaPainel(); __vr.irPonto(0, true); const h = new THREE.Vector3(); __vr.cabeca.getWorldPosition(h); __vr.mirarEm(h.x, h.y - 1.9, h.z - 1.0); __vr.desenhar(60, 16); }); await foto('vr-menu.jpg');
  await C(() => { __vr.irPonto(0, true); __vr.mirarEm(0.1, 1.5, 0); __vr.desenhar(10, 16); __vr.abreMotor(1); __vr.desenhar(170, 16); const a = __vr.mb.alvo; __vr.mirarEm(a.x, a.y + 0.05, a.z); __vr.desenhar(200, 16); }); await foto('vr-motor.jpg');
  await C(() => { const bt = __vr.uis.find((b) => b.txt() === 'Campo magnético'); __vr.mirarUI(bt); __vr.desenhar(90, 16); const v = __vr.cena.vistaDe(__vr.banc.porTipo('motor').id), P = v.cad.partes['04'], c = new THREE.Vector3(); P.caixa.getCenter(c); P.grupo.localToWorld(c); __vr.mirarEm(c.x, c.y, c.z); __vr.desenhar(40, 16); }); await foto('vr-motor-campo.jpg');
  await C(() => { __vr.fechaMotor(); __vr.irPonto(0, true); __vr.mirarEm(0.2, 1.3, 0); __vr.desenhar(150, 16); });
  // espelho na tela do PC
  await pc.evaluate(() => document.querySelector('#vrFechar').click()); for (let i = 0; i < 5; i++) { await C(() => __vr.desenhar(5, 16)); await espera(200); }
  await pc.evaluate(() => { document.querySelector('#btEspelho').click(); }); for (let i = 0; i < 12; i++) { await C(() => __vr.desenhar(5, 16)); await espera(220); }
  await pc.screenshot({ path: path.join(GUIA, 'vr-espelho.png') }); console.log('ok vr-espelho.png');
  await nav.close();
})().catch((e) => { console.error(e); process.exit(1); });
