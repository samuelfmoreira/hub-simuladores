// Fotos pela página do celular (vr.html), sem óculos: cada ponto de observação, de frente e para cima. Serve para conferir os pontos.
// Antes: suba o simulador numa CÓPIA (ele grava data/). Precisa do Playwright (não vai no pacote).
// O gancho de teste é posto pelo Playwright no fim do vr.js (nada fica no pacote). O laço de desenho fica parado: só se desenham os quadros fotografados.
// Uso: node tools/fotos-vr.js <portaHTTPS da realidade virtual> <pasta> [voltas]
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const porta = Number(process.argv[2]), pasta = process.argv[3], extra = process.argv[4] || ''; require('fs').mkdirSync(pasta, { recursive: true });
const GANCHO = `
window.__t = { PONTOS, irPonto, acao, cena, rig, cabeca, olhar, entrar, quadro, agir, alvoNaMira: () => alvoNaMira(), menu,
  mira(pitch, yaw) { olharPitch = pitch; if (yaw !== undefined) olharYaw = yaw; }, get mira0() { return [olharPitch, olharYaw]; }, get R() { return R; }, get lupas() { return [lupaIHM, lupaHMI, btCaixa && btCaixa.m]; }, HMI_REMOTA, ihmTela, THREE };
`;
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] }); const erros = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, ignoreHTTPSErrors: true }); const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/agent-proxy|accounts\.google|favicon/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
  await p.route('**/js/vr.js', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()) + GANCHO }); });
  await p.goto(`https://127.0.0.1:${porta}/vr.html?comando=olhar`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__t && window.__t.cena.pronto() && window.__t.R, null, { timeout: 120000 });
  await p.screenshot({ path: `${pasta}/preparo.jpg`, type: 'jpeg', quality: 84, timeout: 120000 });
  await p.evaluate(() => { window.__t.cena.parar(true); return window.__t.entrar('mono'); });
  const foto = async (nome) => { await p.evaluate(() => { for (let i = 0; i < 3; i++) window.__t.cena.desenhar(1, 40); }); await p.locator('#cenaVR canvas').first().screenshot({ path: `${pasta}/${nome}.jpg`, type: 'jpeg', quality: 84, timeout: 120000 }); };
  const n = await p.evaluate(() => window.__t.PONTOS.length);
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => { window.__t.irPonto(i, true); window.__t.agir.chegou = false; }, i); await foto(`ponto-${i + 1}`);
    await p.evaluate(() => window.__t.mira(1.05)); await foto(`ponto-${i + 1}-cima`);
    if (extra === 'voltas') for (const [k, dy] of [['esq', 1.2], ['dir', -1.2], ['tras', Math.PI]]) { await p.evaluate(([i, dy]) => { window.__t.irPonto(i, true); const m = window.__t.mira0; window.__t.mira(m[0], m[1] + dy); }, [i, dy]); await foto(`ponto-${i + 1}-${k}`); }
  }
  console.log('pontos:', n, '· erros:', erros.length, erros.slice(0, 4).join(' | ')); await b.close();
})().catch((e) => { console.log('ERRO', e.message.slice(0, 400)); process.exit(1); });
