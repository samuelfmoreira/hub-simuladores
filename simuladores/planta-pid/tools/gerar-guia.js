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
    await p.route(/\/js\/app\.js/, async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()) + '\nwindow.__cam = (pos, alvo) => { const t = cena.tres; t.controles.target.set(...alvo); t.camera.position.set(...pos); t.controles.update(); cena.marcar(); }; window.__tampa = (k) => cena.tampa(k, true);' }); });   // só na geração do guia: câmera livre para as fotos do galpão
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
    for (const [v, n] of [['bomba', '05-bomba'], ['linha', '06-linha'], ['tanque', '08-tanque'], ['aquecedor', '09-aquecedor'], ['painel', '10-painel']]) { await clica(`[data-vista="${v}"]`); await foto(n, 8000); }
    for (const [n, pos, alvo] of [['21-galpao', [7.2, 2.3, 6.2], [-2.5, 1.2, -3.5]], ['41-bomba-valvulas', [-2.3, 1.1, 1.5], [-1.1, 0.45, 0.2]], ['42-valvula-fy301', [0.5, 1.6, 1.28], [0.6, 1.34, 0.45]], ['43-aquecedor-resfriador', [0.75, 1.35, -1.7], [0.0, 0.6, -0.4]], ['44-agua', [1.35, 1.6, 0.8], [1.13, 1.25, 0.15]], ['22-utilidades', [3.4, 2.5, 3.6], [8.6, 0.9, -2.2]]]) { await p.evaluate(([pos, alvo]) => window.__cam(pos, alvo), [pos, alvo]); await foto(n, 5000); }
    await clica('[data-vista="valvula"]'); await clica('#bRaio'); await foto('07-raio-x', 8000); await clica('[data-vista="geral"]'); await foto('07-raio-x-geral', 9000); await clica('#bRaio');
    await clica('#bPaineis'); await clica('#bTend');
    // abas
    const foca = async (g, k) => { await clica(`#focos [data-g="${g}"]`); await dorme(400); await clica(`#focos [data-f="${k}"]`); };
    await clica('[data-aba="proc"]'); await foto('11-processo', 2000); await cmd({ t: 'inv', acao: 'preparar' }); await clica('[data-aba="inv"]'); await foca('campo', 'SC'); await foto('12-inversor', 9000);
    await clica('#focos [data-g="painel"]'); await clica('#bPaineis'); await foto('35-painel-aberto', 9000); await clica('#bPaineis');
    // o painel que funciona: multímetro nos bornes, disjuntor-motor e emergência
    await clica('#bTend'); await cmd({ t: 'aquecedor', v: true }); await clica('#focos [data-mm]'); await foca('painel', 'X1'); await cmd({ t: 'painel', a: 'X1:22', b: 'G1:-', modo: 'vcc' }); await p.evaluate(() => document.querySelector('#cPainel').scrollIntoView()); await foto('36-multimetro', 9000); await clica('#mmX');
    await foca('painel', 'Q1'); await foto('37-disjuntor-motor', 9000); await foca('painel', 'BE'); await cmd({ t: 'painel', id: 'BE', v: true }); await foto('38-emergencia', 9000); await cmd({ t: 'painel', id: 'BE', v: false }); await cmd({ t: 'painel', id: 'Q1', v: true }); await cmd({ t: 'aquecedor', v: false }); await cmd({ t: 'gabarito' }); await clica('#bTend');
    await clica('#focos [data-g="campo"]'); await clica('[data-vista="geral"]'); await clica('[data-aba="aula"]'); await foto('13-aula', 7000); await clica('[data-aba="clp"]'); await foto('14-clp', 2000);
    // aba Instrumentos: escolher o equipamento leva a câmera até ele
    await clica('#bTend'); await clica('[data-aba="inst"]');
    for (const [k, n] of [['LT1', '23-inst-vegason'], ['PT', '24-inst-ld301'], ['FY', '25-inst-fy301'], ['TT', '26-inst-tr66'], ['FIT', '27-inst-promag'], ['FSL', '28-inst-si5000'], ['LSL', '29-inst-vegaswing'], ['TSHH', '30-inst-kp81'], ['TY', '31-inst-epack'], ['SC', '32-inst-cfw500']]) {
      await clica(`#instChips [data-i=${k}]`); if (k === 'PT') { await cmd({ t: 'inst', id: 'PT', acao: 'chave', v: 'Z' }); } if (k === 'TT' || k === 'LSL') await p.evaluate((q) => window.__tampa(q), k); if (k === 'TY') await cmd({ t: 'campo', id: 'TY', acao: 'agir', v: 't:ent' });
      await foto(n, 9000); if (k === 'PT') await cmd({ t: 'inst', id: 'PT', acao: 'chave', v: null }); if (k === 'TY') await cmd({ t: 'campo', id: 'TY', acao: 'pronto' }); }
    await cmd({ t: 'porta', v: false }); await clica('#instChips [data-i=LT1]'); await dorme(4000); await clica('[data-vista="geral"]'); await cmd({ t: 'comissionar', v: 'fabrica' }); await foto('33-de-fabrica', 8000); await cmd({ t: 'comissionar', v: 'pronto' }); await cmd({ t: 'gabarito' }); await dorme(3000); await clica('#bTend');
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
