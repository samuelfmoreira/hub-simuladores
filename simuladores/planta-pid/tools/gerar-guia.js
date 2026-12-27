'use strict';
// Gera as imagens do guia (guia/*.jpg) do próprio simulador. Uso: node tools/gerar-guia.js   (precisa do Playwright; não vai no dia a dia do aluno)
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const pw = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const RAIZ = path.join(__dirname, '..'), G = path.join(RAIZ, 'guia'), PORTA = 3991, H = 'http://127.0.0.1:' + PORTA; fs.mkdirSync(G, { recursive: true });
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const cmd = async (c) => (await fetch(H + '/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })).json();
const est = async () => (await (await fetch(H + '/api/estado')).json()).r;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PORTA), SIM_IP: '127.0.0.1', SIM_SEM_GRAVAR: '1', SIM_SEM_EIP: '1' }, stdio: 'ignore' });
  const b = await pw.chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  try {
    for (let i = 0; i < 40; i++) { await dorme(200); if (await fetch(H + '/api/info').then((r) => r.ok, () => false)) break; }
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(); p.setDefaultTimeout(90000); p.on('pageerror', (e) => console.log('ERRO DE PÁGINA', e.message));
    await p.addInitScript(() => { try { localStorage.setItem('pid.ajuda', '1'); } catch (e) { /* sem armazenamento */ } });
    await p.route(/\/js\/app\.js/, async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()) + '\nwindow.__cam = (pos, alvo) => { const t = cena.tres; t.controles.target.set(...alvo); t.camera.position.set(...pos); t.controles.update(); cena.marcar(); };' }); });   // só na geração do guia: câmera livre para as fotos do galpão
    const foto = async (nome, espera = 3500) => { await dorme(espera); await p.screenshot({ path: path.join(G, nome + '.jpg'), type: 'jpeg', quality: 82 }); console.log('  ' + nome); };
    const clica = (q) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, q);
    // ponto de partida e uma mudança de SP para a tendência ter o que mostrar
    await cmd({ t: 'gabarito' }); await cmd({ t: 'tempo', v: 5 }); await cmd({ t: 'laco', id: 'FIC', sp: 8, modo: 'AUTO' }); await dorme(5000);
    await p.goto(H); await dorme(9000); if (await p.evaluate(() => { const d = document.querySelector('#dAjuda'); return d && d.open; })) { await foto('00-primeiros-passos', 500); await p.evaluate(() => document.querySelector('#dAjuda').close()); }
    await cmd({ t: 'tempo', v: 1 }); await cmd({ t: 'laco', id: 'FIC', sp: 14 }); await dorme(9000); await cmd({ t: 'laco', id: 'FIC', sp: 10 }); await foto('01-tela', 7000);
    await clica('#bSin'); await foto('02-sinotico'); await clica('#sinX');
    // curva de reação da vazão
    await cmd({ t: 'laco', id: 'FIC', modo: 'MAN' }); await dorme(4000); await clica('[data-aba="sint"]'); await cmd({ t: 'ensaio', id: 'FIC', delta: 10 });
    for (let i = 0; i < 60; i++) { await dorme(1000); const r = await est(); if (r.ensaio && r.ensaio.estado !== 'rodando') break; } await foto('03-curva-de-reacao', 2500);
    // relé na vazão
    await cmd({ t: 'laco', id: 'FIC', modo: 'AUTO', sp: 10 }); await dorme(5000); await cmd({ t: 'tempo', v: 2 }); console.log('  relé:', JSON.stringify(await cmd({ t: 'rele', id: 'FIC' })));
    for (let i = 0; i < 90; i++) { await dorme(1000); const r = await est(); if (r.rele && r.rele.estado !== 'rodando') break; } await cmd({ t: 'tempo', v: 1 }); await foto('04-rele', 2500);
    // vistas 3D
    await clica('[data-aba="malhas"]'); await clica('#bTend'); await clica('#bPaineis');
    for (const [v, n] of [['bomba', '05-bomba'], ['linha', '06-linha'], ['tanque', '08-tanque'], ['aquecedor', '09-aquecedor'], ['painel', '10-painel']]) { await clica(`[data-vista="${v}"]`); await foto(n, 5000); }
    for (const [n, pos, alvo] of [['21-galpao', [7.2, 2.3, 6.2], [-2.5, 1.2, -3.5]], ['22-utilidades', [3.4, 2.5, 3.6], [8.6, 0.9, -2.2]]]) { await p.evaluate(([pos, alvo]) => window.__cam(pos, alvo), [pos, alvo]); await foto(n, 5000); }
    await clica('[data-vista="valvula"]'); await clica('#bRaio'); await foto('07-raio-x', 6000); await clica('[data-vista="geral"]'); await foto('07-raio-x-geral', 6000); await clica('#bRaio');
    await clica('#bPaineis'); await clica('#bTend');
    // abas
    await clica('[data-aba="proc"]'); await foto('11-processo', 2000); await cmd({ t: 'inv', acao: 'preparar' }); await clica('[data-aba="inv"]'); await clica('[data-vista="painel"]'); await cmd({ t: 'porta', v: true }); await p.evaluate(() => window.__cam([2.34, 1.42, 0.62], [2.15, 1.365, -0.1])); await foto('12-inversor', 6000); await p.evaluate(() => window.__cam([2.9, 1.42, 2.1], [2.36, 1.22, -0.1])); await clica('#bPaineis'); await foto('35-painel-aberto', 5000); await clica('#bPaineis'); await cmd({ t: 'porta', v: false });
    await clica('[data-vista="geral"]'); await clica('[data-aba="aula"]'); await foto('13-aula', 4000); await clica('[data-aba="clp"]'); await foto('14-clp', 2000);
    // aba Instrumentos: cada equipamento, com a câmera nele
    await clica('#bTend'); await clica('[data-aba="inst"]');
    for (const [k, n, pos, alvo] of [['LT1', '23-inst-vegason', [1.75, 2.05, 0.95], [1.2, 1.78, 0.15]], ['PT', '24-inst-ld301', [-0.6, 1.5, 1.05], [-0.85, 1.38, 0.45]], ['FY', '25-inst-fy301', [0.9, 1.42, 1.0], [0.6, 1.32, 0.47]], ['TT', '26-inst-tr66', [0.5, 1.22, 0.12], [0.05, 0.98, -0.42]],
      ['FIT', '27-inst-promag', [0.12, 1.42, 1.0], [-0.1, 1.28, 0.45]], ['FSL', '28-inst-si5000', [1.62, 0.85, -0.5], [1.15, 0.6, -0.17]], ['LSL', '29-inst-vegaswing', [1.55, 1.15, -0.62], [1.15, 0.99, -0.05]], ['TSHH', '30-inst-kp81', [0.48, 0.92, 0.08], [0.35, 0.7, -0.4]], ['TY', '31-inst-epack', [2.62, 1.42, 0.6], [2.42, 1.36, -0.1]], ['SC', '32-inst-cfw500', [2.4, 1.44, 0.7], [2.17, 1.365, -0.1]]]) { if (k === 'TY') { await cmd({ t: 'porta', v: true }); await dorme(2500); }
      await clica(`#instChips [data-i=${k}]`); await p.evaluate(([a, b]) => window.__cam(a, b), [pos, alvo]); if (k === 'PT') { await cmd({ t: 'inst', id: 'PT', acao: 'chave', v: 'Z' }); await dorme(2500); } await foto(n, 3500); if (k === 'PT') await cmd({ t: 'inst', id: 'PT', acao: 'chave', v: null }); }
    await cmd({ t: 'porta', v: false }); await clica('#instChips [data-i=LT1]'); await clica('[data-vista="geral"]'); await cmd({ t: 'comissionar', v: 'fabrica' }); await foto('33-de-fabrica', 6000); await cmd({ t: 'comissionar', v: 'pronto' }); await cmd({ t: 'gabarito' }); await dorme(3000); await clica('#bTend');
    // demonstração: o CLP virtual no comando
    await clica('#bTend'); await clica('[data-aba="clp"]'); await fetch(`http://127.0.0.1:${PORTA}/api/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'ligar' }) }); await cmd({ t: 'tempo', v: 10 }); await dorme(12000); await cmd({ t: 'tempo', v: 1 }); await foto('34-demonstracao', 4000);
    await fetch(`http://127.0.0.1:${PORTA}/api/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'desligar' }) }); await cmd({ t: 'gabarito' }); await dorme(2500); await clica('#bTend');
    // cascata de nível: tendência com duas malhas
    await clica('[data-aba="malhas"]'); await cmd({ t: 'estrategia', v: 5 }); await cmd({ t: 'tempo', v: 20 }); await cmd({ t: 'laco', id: 'FIC', modo: 'AUTO' }); await cmd({ t: 'laco', id: 'LIC', sp: 40, modo: 'AUTO' }); await dorme(25000); await cmd({ t: 'tempo', v: 2 }); await cmd({ t: 'atuador', id: 'SC', v: 65 }); await foto('15-cascata', 14000); await cmd({ t: 'tempo', v: 1 });
    // realidade virtual: janela, celular e mesa de comandos
    await clica('#btVR'); await dorme(1200); await clica('input[name=vrComando][value=pc]'); await foto('16-vr-janela', 1500);
    const url = new URL((await p.evaluate(() => document.querySelector('#vrUrl').textContent)).trim()); url.hostname = '127.0.0.1';
    const cc = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true }), c = await cc.newPage(); c.setDefaultTimeout(90000); c.on('pageerror', (e) => console.log('ERRO NO CELULAR', e.message));
    await c.goto(url.href); for (let i = 0; i < 120; i++) { await dorme(500); if (await c.evaluate(() => { const q = document.querySelector('#btMono'); return q && !q.disabled; })) break; }
    await c.screenshot({ path: path.join(G, '17-vr-celular.jpg'), type: 'jpeg', quality: 82 }); console.log('  17-vr-celular');
    await clica('#vrPC'); await c.setViewportSize({ width: 1000, height: 480 }); await c.click('#btEntrar').catch(() => c.click('#btMono')); await dorme(9000);
    await c.screenshot({ path: path.join(G, '18-vr-oculos.jpg'), type: 'jpeg', quality: 82 }); console.log('  18-vr-oculos');
    await p.bringToFront(); await p.keyboard.press('c'); await dorme(7000); await c.screenshot({ path: path.join(G, '19-vr-mesa.jpg'), type: 'jpeg', quality: 82 }); console.log('  19-vr-mesa');
    await p.screenshot({ path: path.join(G, '20-vr-comando-pc.jpg'), type: 'jpeg', quality: 82 }); console.log('  20-vr-comando-pc');
  } catch (e) { console.log('FALHOU: ' + e.message); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
})();
