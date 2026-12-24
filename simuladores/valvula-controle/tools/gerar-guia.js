'use strict';
// Gera as imagens do guia a partir do próprio simulador (nada vem da web).
// Uso: com o simulador aberto, rode  node tools/gerar-guia.js [porta]
// As figuras 16 a 21 (realidade virtual) saem do tools/teste-vr.js.
// Precisa do Playwright e do Chrome:  npm i -D playwright   (ou aponte PLAYWRIGHT=/caminho/do/playwright)
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORTA = process.argv[2] || 3440, SAIDA = path.join(__dirname, '..', 'guia');

(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem('vc.visto', 'true'); } catch (e) { /* segue */ } });
  await pg.goto(`http://127.0.0.1:${PORTA}/`);
  await pg.waitForFunction(() => document.querySelector('#tor') && document.querySelector('#tor').textContent.includes('mA'), null, { timeout: 90000 });
  await pg.waitForFunction(async () => (await import('/js/app.js')).acesso().cena.pronto(), null, { timeout: 60000 });      // motor 3D carregado
  const cmd = (c) => pg.evaluate((x) => fetch('/api/cmd', { method: 'POST', body: JSON.stringify(x) }).then((r) => r.json()), c);
  const post = (u, c) => pg.evaluate(([a, x]) => fetch(a, { method: 'POST', body: JSON.stringify(x) }).then((r) => r.json()), [u, c]);
  const cena = (o) => pg.evaluate(async (x) => { const c = (await import('/js/app.js')).acesso().cena; c.pausar(true); if (x.op) c.definir(x.op); if (x.vista) c.vista(x.vista, true); }, o);
  const foto = async (nome) => { await pg.evaluate(async () => { const c = (await import('/js/app.js')).acesso().cena; c.desenhar(); c.pausar(true); }); await pg.waitForTimeout(250); await pg.screenshot({ path: path.join(SAIDA, nome), type: 'jpeg', quality: 86 }); console.log('  ' + nome); };
  const paineis = async (ver) => { const some = await pg.evaluate(() => document.body.classList.contains('sem-paineis')); if (some === ver) await pg.keyboard.press('p'); await pg.waitForTimeout(350); };

  await post('/api/restaurar'); await pg.waitForTimeout(600);
  for (const c of [{ t: 'rede', v: true }, { t: 'mA', v: 12 }, { t: 'bomba', v: true }]) await cmd(c);
  await pg.waitForTimeout(3500);
  await paineis(true); await cena({ vista: 'geral', op: { corte: false, explodir: 0, etiquetas: true } }); await foto('01-tela.jpg');
  await paineis(false); await cena({ vista: 'valvula' }); await foto('02-valvula.jpg');
  await cmd({ t: 'tampa', v: true }); await pg.waitForTimeout(500); await cena({ vista: 'posicionador' }); await foto('03-posicionador.jpg');
  await cmd({ t: 'tampa', v: false }); await pg.waitForTimeout(500);
  await cena({ vista: 'corpo', op: { corte: true } }); await foto('04-corte-corpo.jpg');
  await cena({ vista: 'atuador' }); await foto('05-corte-atuador.jpg');
  await cena({ vista: 'explodida', op: { corte: false, explodir: 1 } }); await foto('06-explodida.jpg');
  await cena({ vista: 'processo', op: { explodir: 0 } }); await foto('07-bomba.jpg');
  await cena({ vista: 'comando' }); await foto('08-comando.jpg');
  await cena({ vista: 'fabrica' }); await foto('13-fabrica.jpg'); await cena({ vista: 'painel' }); await foto('14-painel.jpg'); await cena({ vista: 'motor', op: { raioX: true } }); await foto('15-motor.jpg'); await cena({ op: { raioX: false } });
  await paineis(true); await cena({ vista: 'geral' }); await pg.click('[data-aba=pos]');
  for (const m of [4, 8, 12, 16, 20, 16, 12, 8, 4]) { await cmd({ t: 'mA', v: m }); for (let k = 0; k < 12; k++) { await pg.waitForTimeout(900); if ((await cmd({ t: 'registrar' })).ok) break; } }
  await pg.evaluate(() => document.querySelector('#esq .conteudo').scrollTo(0, 99999)); await pg.waitForTimeout(400); await foto('09-tabela.jpg');
  await pg.evaluate(() => document.querySelector('#esq .conteudo').scrollTo(0, 0)); await cmd({ t: 'mA', v: 14 }); await pg.waitForTimeout(1500); await foto('10-esquema.jpg');
  await pg.click('[data-aba=lig]'); await pg.waitForTimeout(400); await foto('11-ligacoes.jpg');
  await pg.click('[data-aba=clp]'); await post('/api/rede', { demo: true }); await pg.waitForTimeout(9000); await foto('12-clp.jpg');
  await post('/api/rede', { demo: false }); await post('/api/restaurar');
  console.log(erros.length ? 'ERROS NA PÁGINA: ' + erros.join(' | ') : 'sem erros na página');
  await b.close();
})().catch((e) => { console.error('FALHOU: ' + e.message); process.exit(1); });
