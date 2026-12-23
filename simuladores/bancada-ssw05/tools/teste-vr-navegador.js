// Teste da realidade virtual da bancada SSW05 pelo navegador: a janela do QR Code na tela do PC e a página do celular (giroscópio
// e controle de mentira), incluindo a interação pelo olhar com as peças do quadro e a caixa que desliga tudo.
// Saiu do roteiro da skill realidade-virtual-simuladores (Yaskawa GP25), do CFW500 em rede EtherNet/IP e do SCA06.
//
// Nesta bancada a simulação roda na TELA DO PC: o roteiro abre a tela, monta o gabarito do exercício 2 e é ela que conta ao
// celular o que acontece. Sobe sozinho o simulador (SIM_SEM_GRAVAR=1: nada é gravado em data/).
// Uso:   node tools/teste-vr-navegador.js <pasta para as fotos>
// O gancho de teste do celular é posto pelo Playwright no fim do vr.js: o pacote não leva gancho.
// Demora: com o desenho por software, de 8 a 15 minutos. Rode em segundo plano, gravando a saída.
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CFG = { ip: '127.0.0.1', porta: Number(process.env.PORTA_TESTE) || 3944, nPontos: 8, ex: 'ex02' };   // PORTA_TESTE=3400 serve para a figura da janela do QR Code sair com a porta de verdade
const PORTA_VR = CFG.porta + 5000, RAIZ = path.join(__dirname, '..');
const GANCHO = "\nwindow.__vr = { cena, rig, cabeca, cfg, PONTOS, olhar, entrar, sair, acao, irPonto, agir, estado: () => ({ modo, comando: cfg.comando, id: meuId, pontoAt, pontoLivre, temGiro, comPainel, comMotor, comEtiquetas, andando, menu: menu.on, foco: menu.foco >= 0 ? menu.bt[menu.foco].id : '', fps, R: !!R, painel: painel.visible, aberto: cena.aberto, etiquetas: [tgSSW, tgMotor, tgBancada].filter((e) => e.s.visible).length, alvo: agir.alvo ? agir.alvo.id : '', txtAlvo: agir.alvo ? agir.alvo.txt : '', preso: !!agir.preso, anel: !!anel, destaque: !!(destaque && destaque.visible), toast, remontada }), dados: () => R, giroFixo(v) { orientFixa = v; }, parar: (on) => cena.parar(on), desenhar: (n, ms) => cena.desenhar(n, ms),"
  + " centro(id) { const a = cena.alvo(id); return a ? a.p.toArray() : null; },"
  + " cab() { const v = new THREE.Vector3(); cabeca.getWorldPosition(v); return { p: v.toArray(), corpo: rig.rotation.y }; },"
  + " livre() { const o = olhar(); rig.position.x = -2.6; rig.position.z = 3.9; rig.rotation.y = -Math.PI / 2 - o.yaw; } };\n";
const pasta = process.argv[2]; if (!pasta) { console.log('uso: node tools/teste-vr-navegador.js <pasta para as fotos>'); process.exit(2); } fs.mkdirSync(pasta, { recursive: true });
let falhas = 0, feitas = 0, acabou = false; const ok = (c, m) => { feitas++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const G = 180 / Math.PI, espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const reg = fs.openSync(path.join(pasta, 'servidor.log'), 'w');             // o que o servidor escreve fica junto das fotos (ajuda se algo falhar)
  const sim = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(CFG.porta), SIM_VR_PORT: String(PORTA_VR), SIM_SEM_GRAVAR: '1' }, stdio: ['ignore', reg, reg] });
  sim.on('exit', (c, sinal) => { if (!acabou) console.log(`  (o servidor do simulador saiu antes da hora: código ${c}, sinal ${sinal})`); });
  await espera(2500);
  const fim = () => { try { sim.kill(); } catch (_) { /* já saiu */ } };
  process.on('exit', fim);
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  const erros = [], ruido = /agent-proxy|accounts\.google|favicon|fonts\.g|ERR_TUNNEL|ERR_CONNECTION|ERR_FAILED|status of 403/;   // o 403 é o pedido recusado de propósito, com a trava
  // ---------- tela do PC: monta o gabarito, abre a vista 3D, botão e janela do QR Code
  const pc = await (await b.newContext({ viewport: { width: 1500, height: 860 } })).newPage(); pc.on('pageerror', (e) => erros.push('PC: ' + e.message)); pc.on('dialog', (d) => d.accept());
  await pc.route('**fonts.googleapis.com/**', (r) => r.abort()); await pc.route('**fonts.gstatic.com/**', (r) => r.abort());
  await pc.goto(`http://${CFG.ip}:${CFG.porta}/`, { waitUntil: 'domcontentloaded' }); await pc.waitForFunction(() => window.APP_API && window.TelaVR && !document.querySelector('#btVR').hidden, null, { timeout: 120000 });
  await pc.click(`li[data-id="${CFG.ex}"]`); await pc.click('#btn-ver-gab'); await pc.waitForTimeout(400); await pc.click(`.gab-montar[data-ex="${CFG.ex}"]`); await pc.waitForTimeout(600); await pc.keyboard.press('Escape');
  await pc.click('.vbtn[data-view="3d"]'); await pc.waitForFunction(() => window.View3D && window.View3D.isReady(), null, { timeout: 180000 });
  await pc.evaluate(() => { window.__sim = { cena: window.View3D.cenaVR() }; });
  // estado da bancada visto pela tela do PC (é lá que a simulação roda); "ate" espera uma condição (o desenho por software atrasa as mensagens da rede)
  const R = () => pc.evaluate(() => { const e = window.APP_API.engine(), s = e.snapshot(); return { act: Object.assign({}, e.act), chave: !!e.bench.chaveGeral, emg: !!e.bench.emergencia, disj: !!e.bench.disjuntor, dr: !!e.bench.dr, reset: !!e.ssw.resetBtn, n: Math.round(s.motor.n || 0), estado: s.ssw.state, cabos: e.wires.length, interage: document.querySelector('#vrInterage').checked }; });
  const ate = async (f, ms = 3000) => { const t0 = Date.now(); let r = await R(); while (!f(r) && Date.now() - t0 < ms) { await espera(150); r = await R(); } return r; };
  await pc.evaluate(() => { window.__sim.cena.parar(true); document.querySelector('#btVR').click(); }); const tJan = Date.now(); await pc.waitForFunction(() => document.querySelector('#vrUrl').textContent || !document.querySelector('#vrErro').hidden, null, { timeout: 30000 }).catch(() => {}); console.log('janela preenchida em', Date.now() - tJan, 'ms');
  const jan = await pc.evaluate(() => ({ aberta: !document.querySelector('#vrFundo').hidden, url: document.querySelector('#vrUrl').textContent, svg: !!document.querySelector('#vrQr svg'), lig: document.querySelector('#vrLigados').textContent, agir: document.querySelector('#vrInterage').checked, erro: document.querySelector('#vrErro').hidden ? '' : document.querySelector('#vrErro').textContent, passos: document.querySelectorAll('.vr-passos li').length }));
  ok(jan.aberta && jan.svg && new RegExp(`^https://\\d+\\.\\d+\\.\\d+\\.\\d+:${PORTA_VR}/vr\\.html\\?comando=olhar$`).test(jan.url) && !jan.erro && jan.passos === 5 && jan.agir, `botão Realidade virtual abre a janela com QR Code, 5 passos, a caixa "O que o óculos pode fazer" marcada e o endereço ${jan.url}`);
  await pc.locator('#vrQr').screenshot({ path: `${pasta}/qr.png` }); await pc.screenshot({ path: `${pasta}/janela-qr.jpg`, type: 'jpeg', quality: 85 });
  console.log('URL_QR=' + jan.url);
  const qr0 = await pc.evaluate(() => document.querySelector('#vrQr').innerHTML.length + ':' + document.querySelector('#vrQr path').getAttribute('d').length);
  await pc.evaluate(() => document.querySelector('input[name=vrComando][value=controle]').click()); await pc.waitForFunction(() => /comando=controle$/.test(document.querySelector('#vrUrl').textContent), null, { timeout: 15000 }).catch(() => {});
  const urlC = await pc.evaluate(() => document.querySelector('#vrUrl').textContent), qr1 = await pc.evaluate(() => document.querySelector('#vrQr').innerHTML.length + ':' + document.querySelector('#vrQr path').getAttribute('d').length);
  await pc.locator('#vrQr').screenshot({ path: `${pasta}/qr-controle.png` });
  await pc.evaluate(() => document.querySelector('input[name=vrComando][value=olhar]').click()); await pc.waitForFunction(() => /comando=olhar$/.test(document.querySelector('#vrUrl').textContent), null, { timeout: 15000 }).catch(() => {});
  ok(/comando=controle$/.test(urlC) && qr0 !== qr1 && /comando=olhar$/.test(await pc.evaluate(() => document.querySelector('#vrUrl').textContent)), 'na janela do PC escolhe-se o comando (olhar ou controle): o endereço e o QR Code mudam junto');
  ok(await pc.evaluate(() => document.querySelector('#vrEspelho').disabled && document.querySelector('#btEspelho').hidden), 'sem ninguém em realidade virtual, o botão do espelho fica desligado');
  // ---------- celular (emulado): 800x360 deitado, toque, tela de 2x
  const cx = await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true });
  const p = await cx.newPage(); p.on('pageerror', (e) => erros.push('celular: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') erros.push('celular console: ' + m.text()); });
  await p.addInitScript(() => { window.__pads = []; navigator.getGamepads = () => window.__pads; });       // controle Bluetooth de mentira
  await p.route('**/vr.js', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()) + GANCHO }); });
  await p.goto(jan.url.replace(/\d+\.\d+\.\d+\.\d+/, CFG.ip), { waitUntil: 'load' });
  await p.waitForFunction(() => window.__vr && window.__vr.dados() && window.__vr.cena.pronto(), null, { timeout: 240000 }); await p.waitForTimeout(600);
  await p.waitForFunction(() => !document.querySelector('#btEntrar').disabled, null, { timeout: 20000 }).catch(() => {});
  const st = await p.evaluate(() => [...document.querySelectorAll('.estado li')].map((l) => l.className + '|' + l.textContent));
  if (!(st[0].startsWith('ok|') && st[1].startsWith('ok|'))) console.log('  (luzes do preparo: ' + st.join(' / ') + ')');
  ok(st[0].startsWith('ok|') && st[1].startsWith('ok|') && !(await p.evaluate(() => document.querySelector('#btEntrar').disabled)), 'celular: página abre por HTTPS, liga no simulador, carrega a bancada e libera o botão Entrar');
  ok(/^ok\|Pelo olhar você aciona botoeiras/.test(st[3]), 'a tela de preparo diz o que o óculos pode fazer (interação ligada)');
  await pc.waitForTimeout(2300); ok(/1 celular ligado/.test(await pc.evaluate(() => document.querySelector('#vrLigados').textContent)), 'a janela do PC mostra "1 celular ligado agora"');
  await p.screenshot({ path: `${pasta}/cel-preparo.jpg`, type: 'jpeg', quality: 85 });
  await p.evaluate(() => { window.__vr.parar(true); window.__vr.giroFixo(90); });
  await p.evaluate(() => document.querySelector('#btEntrar').click()); await p.waitForTimeout(500);
  const giro = (a, be, g) => p.evaluate(([a, be, g]) => { window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: be, gamma: g })); window.__vr.desenhar(12, 16); const o = window.__vr.olhar(), r = window.__vr.rig; return { yaw: o.yaw, pitch: o.pitch, corpo: r.rotation.y, x: r.position.x, z: r.position.z }; }, [a, be, g]);
  const des = (n = 10, ms = 100) => p.evaluate(([n, ms]) => { window.__vr.desenhar(n, ms); const o = window.__vr.olhar(), r = window.__vr.rig; return { yaw: o.yaw, pitch: o.pitch, corpo: r.rotation.y, x: r.position.x, z: r.position.z, y: r.position.y }; }, [n, ms]);
  const e0 = await p.evaluate(() => window.__vr.estado()); ok(e0.modo === 'vr' && (await p.evaluate(() => document.querySelector('#preparo').hidden)), 'toque em "Entrar com o óculos": some o preparo e a cena passa a dois olhos');
  // giroscópio: celular deitado (tela girada 90°), em pé na frente do rosto
  const a0 = await giro(0, 0, -90), a1 = await giro(30, 0, -90), a2 = await giro(0, 0, -60), a3 = await giro(0, 0, -120 + 180 - 180 /* = -120 */);
  const dif = (x, y) => { let d = x - y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d * G; };
  ok(a0.pitch * G > -2 && a0.pitch * G < 2, `giroscópio: celular deitado e em pé = olhar no horizonte (inclinação ${(a0.pitch * G).toFixed(1)}°)`);
  ok(Math.abs(dif(a1.yaw, a0.yaw) - 30) < 1.5 && Math.abs(a1.pitch * G) < 2, `girar a cabeça 30° para a esquerda gira a cena 30° (${dif(a1.yaw, a0.yaw).toFixed(1)}°), sem mexer na inclinação`);
  ok(Math.abs(Math.abs(a2.pitch * G) - 30) < 1.5 && Math.abs(Math.abs(a3.pitch * G) - 30) < 1.5 && Math.sign(a2.pitch) !== Math.sign(a3.pitch), `inclinar o celular 30° para cima e para baixo inclina o olhar ${(a2.pitch * G).toFixed(1)}° e ${(a3.pitch * G).toFixed(1)}°`);
  const cams = await p.evaluate(() => { const c = window.__vr.cabeca.children.filter((x) => x.isCamera); return c.map((k) => ({ x: k.position.x, d: k.projectionMatrix.elements[8], fov: k.fov, asp: k.aspect })); });
  ok(Math.abs(cams[0].x + 0.032) < 1e-6 && Math.abs(cams[1].x - 0.032) < 1e-6 && cams[0].d < 0 && cams[1].d > 0 && Math.abs(cams[0].d + cams[1].d) < 1e-9 && Math.abs(cams[0].asp - 400 / 360) < 0.01, `dois olhos a 64 mm, cada imagem deslocada para o centro da lente (${(cams[1].d * 100).toFixed(1)} % da meia tela), campo de visão ${cams[0].fov}°`);
  await giro(0, 0, -90); await p.screenshot({ path: `${pasta}/cel-vr.jpg`, type: 'jpeg', quality: 85 });
  // ---- espelho do óculos na tela do PC
  ok((await p.evaluate(() => window.__vr.estado().comando)) === 'olhar' && (await p.evaluate(() => document.querySelector('input[name=comando][value=olhar]').checked)), 'o celular abre com o comando escolhido no PC (olhar) já marcado');
  const cabecaCel = () => p.evaluate(() => { const c = window.__vr.cabeca; c.updateWorldMatrix(true, false); const q = c.getWorldQuaternion(new c.quaternion.constructor()); return { p: [c.matrixWorld.elements[12], c.matrixWorld.elements[13], c.matrixWorld.elements[14]], q: q.toArray() }; });
  const empurra = async () => { for (let i = 0; i < 4; i++) { await p.evaluate(() => window.__vr.desenhar(2, 16)); await p.waitForTimeout(140); } };
  const camPc = async () => { await pc.waitForTimeout(250); return pc.evaluate(() => { window.__sim.cena.desenhar(10, 60); return window.__sim.cena.camPose(); }); };
  const perto = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < 0.03 && Math.abs(a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3]) > 0.9995;
  const antesEsp = await pc.evaluate(() => { document.querySelector('#vrFechar').click(); window.__sim.cena.desenhar(2, 16); return window.__sim.cena.camPose(); });
  await empurra(); await pc.waitForFunction(() => !document.querySelector('#btEspelho').hidden, null, { timeout: 8000 }).catch(() => {});
  ok(await pc.evaluate(() => !document.querySelector('#btEspelho').hidden && !document.querySelector('#vrEspelho').disabled), 'com um óculos em realidade virtual, aparece na tela do PC o botão "Ver o que o óculos vê"');
  await pc.evaluate(() => document.querySelector('#btEspelho').click()); await empurra(); const e1 = await camPc(), c1e = await cabecaCel(); if (!perto(e1, c1e)) console.log('  (PC ' + JSON.stringify(e1) + ' | celular ' + JSON.stringify(c1e) + ')');
  await empurra(); await pc.waitForTimeout(200); const barraEsp = await pc.evaluate(() => (document.querySelector('#espBarra').hidden ? '(oculta) ' : '') + document.querySelector('#espTxt').textContent); if (!/olhar/.test(barraEsp)) console.log('  (faixa: ' + barraEsp + ')');
  ok(perto(e1, c1e) && !barraEsp.startsWith('(oculta)') && /comando pelo olhar/.test(barraEsp), 'espelho ligado: a câmera da tela do PC fica na cabeça da pessoa (mesma posição e mesma direção) e a faixa diz o ponto e o comando');
  await giro(40, 0, -70); await empurra(); const e2 = await camPc(), c2e = await cabecaCel(); ok(perto(e2, c2e) && !perto(e2, e1), 'a pessoa vira a cabeça 40° e olha para baixo: a tela do PC acompanha');
  await empurra(); await pc.evaluate(() => window.__sim.cena.desenhar(2, 16)); await pc.screenshot({ path: `${pasta}/espelho.jpg`, type: 'jpeg', quality: 85 });
  // motor por dentro: a pessoa abre no óculos e a tela do PC (espelho) mostra junto
  await p.evaluate(() => window.__vr.acao('motor')); await empurra(); await pc.waitForTimeout(400); const cOn = await pc.evaluate(() => window.__sim.cena.aberto), cCel = await p.evaluate(() => window.__vr.estado().aberto), fx = await pc.evaluate(() => document.querySelector('#espTxt').textContent);
  await pc.evaluate(() => window.__sim.cena.desenhar(2, 16)); await pc.screenshot({ path: `${pasta}/espelho-motor.jpg`, type: 'jpeg', quality: 85 });
  await p.evaluate(() => window.__vr.acao('motor')); await empurra(); await pc.waitForTimeout(400);
  if (!(cOn && cCel && /motor aberto/.test(fx))) console.log('  (motor: PC ' + cOn + ' celular ' + cCel + ' faixa ' + fx + ')');
  ok(cOn && cCel && /motor aberto/.test(fx) && !(await pc.evaluate(() => window.__sim.cena.aberto)) && !(await p.evaluate(() => window.__vr.estado().aberto)), 'a pessoa abre o motor por dentro: abre no óculos e no espelho da tela do PC (e fecha quando ela fecha)');
  await pc.evaluate(() => document.querySelector('#espSair').click()); const e3 = await pc.evaluate(() => { window.__sim.cena.desenhar(3, 16); return window.__sim.cena.camPose(); });
  ok(Math.hypot(e3.p[0] - antesEsp.p[0], e3.p[1] - antesEsp.p[1], e3.p[2] - antesEsp.p[2]) < 0.02 && (await pc.evaluate(() => document.querySelector('#espBarra').hidden)), '"Sair do espelho" devolve a câmera do PC para onde estava');
  await giro(0, 0, -90);
  // controle: joystick para frente anda na direção do olhar; para o lado gira 30°; botões
  const pad = (axes, bot = []) => p.evaluate(([axes, bot]) => { const bs = []; for (let i = 0; i < 16; i++) bs.push({ pressed: bot.includes(i), value: bot.includes(i) ? 1 : 0 }); window.__pads = [{ index: 0, id: 'VR BOX (teste)', axes, buttons: bs }]; }, [axes, bot]);
  await p.evaluate(() => window.__vr.livre());   // canto da sala, de frente para o lado mais comprido: 5,5 m livres para andar
  const i0 = await des(1, 16); await pad([0, -1]); const i1 = await des(10, 100); await pad([0, 0]);
  const dist = Math.hypot(i1.x - i0.x, i1.z - i0.z), h = i0.corpo + i0.yaw, esperado = [-Math.sin(h), -Math.cos(h)], dir = [(i1.x - i0.x) / dist, (i1.z - i0.z) / dist];
  ok(Math.abs(dist - 1.4) < 0.08 && dir[0] * esperado[0] + dir[1] * esperado[1] > 0.999, `joystick para frente por 1 s: anda ${dist.toFixed(2)} m (passo de 1,4 m/s) na direção do olhar`);
  await pad([0, -1], [7]); const i2 = await des(10, 100); await pad([0, 0]); ok(Math.abs(Math.hypot(i2.x - i1.x, i2.z - i1.z) - 3.2) < 0.15, 'com o gatilho apertado, corre (3,2 m/s)');
  await pad([1, 0]); const g1 = await des(5, 100); await pad([0, 0]); const g2 = await des(2, 100); await pad([-1, 0]); const g3 = await des(2, 100); await pad([0, 0]); await des(1, 16);
  ok(Math.abs(dif(g1.corpo, i2.corpo) + 30) < 0.01 && Math.abs(dif(g2.corpo, g1.corpo)) < 0.01 && Math.abs(dif(g3.corpo, g2.corpo) - 30) < 0.01, 'joystick para o lado: gira o corpo um salto de 30° por toque (segurar não fica girando)');
  const b0 = await p.evaluate(() => window.__vr.estado()); await pad([0, 0], [0]); await des(1, 16); await pad([0, 0]); await des(1, 16); const b1 = await p.evaluate(() => window.__vr.estado());
  await pad([0, 0], [1]); await des(1, 16); await pad([0, 0]); await des(1, 16); const b2 = await p.evaluate(() => window.__vr.estado());
  await pad([0, 0], [6]); await des(2, 50); await pad([0, 0]); await des(1, 16); const b3 = await p.evaluate(() => window.__vr.estado());
  ok(b0.pontoLivre && b1.pontoAt === (b0.pontoAt + 1) % CFG.nPontos && !b1.pontoLivre && b2.comPainel === !b1.comPainel && b3.comMotor && b3.aberto, 'botões: A vai ao próximo ponto de observação, B liga e desliga o painel, o botão 6 abre o motor por dentro');
  await pad([0, 0], [6]); await des(1, 16); await pad([0, 0]); await pad([0, 0], [1]); await des(1, 16); await pad([0, 0]); await des(2, 16);
  await p.evaluate(() => { window.__vr.irPonto(3, true); window.__vr.livre(); }); await des(2, 16);   // sai de perto do quadro (ali o olhar aciona) e volta para o espaço livre
  // teclado (controle em modo teclado) e andar com o olhar
  const k0 = await des(1, 16); await p.keyboard.down('ArrowUp'); const k1 = await des(10, 100); await p.keyboard.up('ArrowUp'); ok(Math.abs(Math.hypot(k1.x - k0.x, k1.z - k0.z) - 1.4) < 0.08, 'seta para cima (controle que funciona como teclado): anda igual');
  // ---- sem controle: menu do olhar. Cabeça a -66° abre o menu; olhar um botão por 1,1 s escolhe
  const mirar = (yawGraus, pitchGraus) => giro(yawGraus, 0, -90 - pitchGraus);      // celular deitado: alpha = guinada, gamma = -90 - inclinação
  const est = () => p.evaluate(() => window.__vr.estado());
  const noBotao = (col, fil, yaw0 = 0) => { const e = -62 / G, x = col * 0.37, y = fil * 0.125, v = [x, 1.15 * Math.sin(e) + y * Math.cos(e), -1.15 * Math.cos(e) + y * Math.sin(e)]; return mirar(yaw0 + Math.atan2(-v[0], -v[2]) * G, Math.atan2(v[1], Math.hypot(v[0], v[2])) * G); };
  await mirar(0, 0); const m0 = await est(); await mirar(0, -62); await des(15, 100); const m1 = await est();
  ok(!m0.menu && m1.menu && m1.foco === '' && m1.comPainel === m0.comPainel && m1.pontoAt === m0.pontoAt && !m0.comPainel, 'o painel começa oculto; olhar para os pés abre o menu do olhar, e só olhar para baixo não escolhe nada (o centro é um vão)');
  await p.screenshot({ path: `${pasta}/cel-menu.jpg`, type: 'jpeg', quality: 86 });
  await noBotao(0, 1); await des(8, 100); const m2 = await est(); await des(10, 100); const m3 = await est(); await des(15, 100); const m3b = await est();
  ok(m2.foco === 'painel' && !m2.comPainel && m3.comPainel && m3b.comPainel, 'ficar olhando o botão Painel por 1,1 s liga o painel (antes disso não), e não repete enquanto o olhar não sai dele');
  await noBotao(-1, 1); await des(13, 100); const m4 = await est(); ok(m4.pontoAt === (m3.pontoAt + 1) % CFG.nPontos, 'botão Próximo ponto');
  await mirar(0, 0); await p.evaluate(() => window.__vr.livre()); await des(2, 16); await mirar(0, -62); await des(3, 50);   // espaço livre para o teste de andar pelo olhar
  await noBotao(1, 1); await des(13, 100); const m5 = await est(); const q0 = await des(10, 100), q1 = await des(1, 16);
  ok(m5.andando && Math.hypot(q1.x - q0.x, q1.z - q0.z) < 0.01, 'botão Andar liga o andar; com o menu aberto o corpo espera parado');
  await mirar(40, 0); await des(2, 16); const w0 = await des(1, 16), w1 = await des(10, 100), m6 = await est();
  ok(!m6.menu && Math.abs(Math.hypot(w1.x - w0.x, w1.z - w0.z) - 1.19) < 0.08, 'levantou a cabeça: o menu some e o corpo anda para onde você olha (1,2 m/s)');
  await mirar(40, -62); await des(3, 50); const m7 = await est(); await noBotao(1, 1, 40); await des(13, 100); const m8 = await est(), w2 = await des(1, 16); await mirar(40, 0); const w3 = await des(10, 100);
  ok(m7.menu && m7.foco === '' && !m8.andando && Math.hypot(w3.x - w2.x, w3.z - w2.z) < 0.01, 'olhar para os pés de novo (o menu abre onde a cabeça baixou) e escolher Parar: o corpo para');
  await mirar(0, -62); await des(3, 50); await noBotao(1, -1); await des(13, 100); const m9 = await est(); await mirar(0, -62); await des(2, 50); await noBotao(1, -1); await des(13, 100); const m10 = await est();
  ok(m9.comMotor && m9.aberto && !m10.comMotor && !m10.aberto, 'botão Motor abre e fecha o motor');
  await noBotao(0, -1); await des(13, 100); const m11 = await est(); await mirar(0, -62); await des(2, 50); await noBotao(0, -1); await des(13, 100); await noBotao(0, 1); await des(13, 100); const m11b = await est();
  await mirar(0, -30); await des(3, 50); await mirar(0, 0); await des(3, 50); const m12 = await est();
  ok(!m11.comEtiquetas && m12.comEtiquetas && !m11b.comPainel && !m12.menu, 'botão Etiquetas oculta e mostra; Painel oculta de novo; o menu fecha quando a cabeça levanta');
  // o botão que já está na mira quando o menu abre não dispara: baixa a cabeça direto na fileira de cima (-56°) e fica lá 2 s
  await mirar(0, -56); await des(20, 100); const m13 = await est(); ok(m13.menu && m13.foco === 'painel' && !m13.comPainel, 'baixar a cabeça e parar em cima de um botão não escolhe nada (ele só vale depois que o olhar sai e volta)');
  await mirar(0, 0); await des(3, 50);
  // ================= a bancada do PC aparece ao vivo no celular =================
  const cel = () => p.evaluate(() => { const r = window.__vr.dados(); return r ? { cabos: r.wires.length, n: r.motor.n, estado: r.ssw.state, chave: r.bench.chaveGeral, interage: r.vrInterage, ex: r.ex } : null; });
  const ateCel = async (f, ms = 4000) => { const t0 = Date.now(); let r = await cel(); while (!(r && f(r)) && Date.now() - t0 < ms) { await espera(150); r = await cel(); } return r; };
  const pcA = await R(), celA = await ateCel((r) => r.cabos === pcA.cabos);
  ok(pcA.cabos > 5 && celA && celA.cabos === pcA.cabos && celA.chave === false && /chave seletora|seletora/i.test(celA.ex || ''), `o celular mostra a bancada desta tela: os ${pcA.cabos} cabos do gabarito, a chave geral desligada e o exercício`);
  // ================= interação pelo olhar =================
  // mira: aponta a cabeça (giroscópio de mentira) para uma peça do quadro
  const mirarEm = async (id) => { const d = await p.evaluate((id) => ({ c: window.__vr.centro(id), cab: window.__vr.cab() }), id); if (!d.c) return null; const dx = d.c[0] - d.cab.p[0], dy = d.c[1] - d.cab.p[1], dz = d.c[2] - d.cab.p[2];
    const z = await mirar(0, 0), desvio = -z.yaw * G;   /* guinada do giroscópio que dá olhar().yaw = 0 */ return mirar((Math.atan2(-dx, -dz) - d.cab.corpo) * G + desvio, Math.atan2(dy, Math.hypot(dx, dz)) * G); };
  const fora = async () => { await mirar(0, 0); await des(3, 50); }, ir = async (i) => { await mirar(0, 0); await p.evaluate((i) => window.__vr.irPonto(i, true), i); await des(4, 50); };
  const SEL = await pc.evaluate(() => Object.values(window.KIT.actuators).find((a) => a.type === 'selector').id), PB = await pc.evaluate(() => Object.values(window.KIT.actuators).find((a) => a.type === 'pb').id);
  await ir(1); const s0 = await est(), r0 = await R();
  ok(s0.alvo === '' && !s0.anel && !s0.destaque && !r0.chave && !r0.emg, 'no ponto do comando da bancada, olhar reto não escolhe nada');
  // chave geral: 0,9 s para ligar; não repete enquanto o olhar não sai
  await mirarEm('bancada:chave'); await des(5, 100); const s1 = await est(), r1 = await R(); await des(5, 100); const r1b = await ate((r) => r.chave); await des(14, 100); await espera(400); const r1c = await R();
  ok(s1.alvo === 'bancada:chave' && /Chave geral · ligar/.test(s1.txtAlvo) && s1.destaque && s1.anel && !r1.chave && r1b.chave && r1c.chave, 'olhar a chave geral por 0,9 s liga a bancada (antes disso não) e não repete enquanto o olhar não sai');
  await p.screenshot({ path: `${pasta}/cel-chave.jpg`, type: 'jpeg', quality: 86 });
  // emergência da bancada: 0,9 s para acionar e 0,5 s para soltar
  await fora(); await mirarEm('bancada:emergencia'); await des(11, 100); const r2 = await ate((r) => r.emg); await fora(); await mirarEm('bancada:emergencia'); await des(3, 100); await espera(400); const r2b = await R(); await des(3, 100); const r2c = await ate((r) => !r.emg); await fora();
  ok(r2.emg && r2b.emg && !r2c.emg, 'emergência da bancada: aciona com 0,9 s de olhar e solta com 0,5 s (com 0,3 s ainda não)');
  // disjuntor: armado, não é alvo; desarmado (a tela do PC derruba), o olhar rearma
  await mirarEm('bancada:rearme'); await des(12, 100); const s3 = await est(); await fora();
  await pc.evaluate(() => { window.APP_API.engine().bench.disjuntor = false; }); await ate((r) => !r.disj); await ateCel((r) => r.cabos > 0, 600);
  await mirarEm('bancada:rearme'); await des(4, 100); await espera(500); await des(8, 100); const r3 = await ate((r) => r.disj); await fora();
  ok(s3.alvo === '' && r3.disj && r3.dr, 'disjuntor: armado não é alvo; desarmado, 0,9 s de olhar rearma o disjuntor e o DR');
  // seletora: gira para 1 e o motor parte pela SSW-05 (o gabarito do exercício 2 liga a seletora em D1)
  await ir(4); const s4 = await est();
  await mirarEm('act:' + SEL); await des(11, 100); const r4 = await ate((r) => r.act[SEL] === true); await fora(); const r4b = await ate((r) => r.n > 200, 15000), c4 = await ateCel((r) => r.n > 200, 4000);
  ok(s4.alvo === '' && r4.act[SEL] === true && r4b.n > 200 && c4 && c4.n > 200, `seletora ${SEL}: 0,9 s de olhar gira para 1, a SSW-05 parte o motor (${r4b.n} rpm na tela do PC e ${c4 ? c4.n : '?'} rpm no celular)`);
  await p.evaluate(() => window.__vr.desenhar(3, 60)); await p.screenshot({ path: `${pasta}/cel-seletora.jpg`, type: 'jpeg', quality: 86 });
  await mirarEm('act:' + SEL); await des(11, 100); const r4c = await ate((r) => r.act[SEL] === false); await fora();
  ok(r4c.act[SEL] === false, `seletora ${SEL}: olhar de novo volta para 0`);
  // botoeira: fica apertada enquanto o olhar fica nela (um pedido por quadro, como o celular faz), e solta quando o olhar sai
  await mirarEm('act:' + PB); await des(5, 100); const r5 = await R(); await des(5, 100); const r5b = await ate((r) => r.act[PB] === true); let segurou = true;
  for (let i = 0; i < 7; i++) { await des(1, 260); await espera(120); if (!(await R()).act[PB]) segurou = false; } const s5 = await est();
  await p.screenshot({ path: `${pasta}/cel-botoeira.jpg`, type: 'jpeg', quality: 86 });
  await fora(); const r5c = await ate((r) => r.act[PB] === false);
  ok(!r5.act[PB] && r5b.act[PB] === true && segurou && s5.preso && /segure o olhar/.test(s5.txtAlvo) && r5c.act[PB] === false, `botoeira ${PB}: aperta com 0,9 s, fica apertada enquanto a pessoa olha e solta quando o olhar sai`);
  // se o celular para de renovar (perdeu o Wi-Fi com o botão apertado), quem solta é o servidor
  await mirarEm('act:' + PB); await des(11, 100); const r6 = await ate((r) => r.act[PB] === true); const r6b = await ate((r) => r.act[PB] === false, 4000); await fora();
  ok(r6.act[PB] === true && r6b.act[PB] === false, 'botoeira apertada sem renovação (celular parado): o servidor solta sozinho em 1 s');
  // RESET da SSW-05
  await ir(2); await mirarEm('ssw:reset'); await des(11, 100); const r7 = await ate((r) => r.reset); await des(1, 260); await fora(); const r7b = await ate((r) => !r.reset);
  ok(r7.reset && !r7b.reset, 'RESET da SSW-05: aperta com 0,9 s de olhar e solta quando o olhar sai');
  // emergência do módulo
  await ir(3); await mirarEm('act:EMG'); await des(11, 100); const r8 = await ate((r) => r.act.EMG === true); await p.screenshot({ path: `${pasta}/cel-emergencia.jpg`, type: 'jpeg', quality: 86 }); await fora(); await mirarEm('act:EMG'); await des(7, 100); const r8b = await ate((r) => r.act.EMG === false); await fora();
  ok(r8.act.EMG === true && r8b.act.EMG === false, 'emergência do módulo: aciona com 0,9 s e solta com 0,5 s');
  // botão C do controle: aciona na hora o que está na mira
  await ir(4); await mirarEm('act:' + SEL); await des(2, 50); await pad([0, 0], [2]); await des(1, 16); await pad([0, 0]); await des(1, 16); const r9 = await ate((r) => r.act[SEL] === true); await fora(); await mirarEm('act:' + SEL); await des(11, 100); const r9b = await ate((r) => r.act[SEL] === false); await fora();
  ok(r9.act[SEL] === true && r9b.act[SEL] === false, 'com o controle, o botão C aciona na hora o que está na mira (seletora), sem esperar; pelo olhar ela volta');
  // com o menu do olhar aberto, nenhum alvo vale; de longe também não
  await mirar(0, -62); await des(15, 100); const s10 = await est(); await fora();
  await ir(0); await mirarEm('act:EMG'); await des(14, 100); const s11 = await est(), r11 = await R(); await fora();
  ok(s10.menu && s10.alvo === '' && s11.alvo === '' && !s11.destaque && r11.act.EMG === false, 'com o menu do olhar aberto os alvos não acionam; da entrada da sala (longe do quadro) também não');
  // a caixa "O que o óculos pode fazer" desligada na tela do PC: nada aciona e o servidor recusa
  await pc.evaluate(() => { const c = document.querySelector('#vrInterage'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await ateCel((r) => r.interage === false, 4000);
  await ir(4); const stAg = await p.evaluate(() => document.querySelector('#stAgir').className + '|' + document.querySelector('#stAgir').textContent);
  await mirarEm('act:' + SEL); await des(14, 100); await espera(700); const r15 = await R(), s15 = await est();
  const rec = await p.evaluate((id) => fetch('/api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cmd: 'act', id, v: true }) }).then((r) => r.status), SEL);
  ok(/^esp\|Você só observa/.test(stAg) && s15.alvo === '' && r15.act[SEL] === false && rec === 403, 'caixa desmarcada na tela do PC: nada aciona, o servidor recusa (403) e a tela de preparo diz "você só observa"');
  await pc.evaluate(() => { const c = document.querySelector('#vrInterage'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await ateCel((r) => r.interage !== false, 4000); await des(12, 100); await espera(500); const r16 = await R();
  await fora(); await mirarEm('act:' + SEL); await des(11, 100); const r17 = await ate((r) => r.act[SEL] === true); await fora(); await mirarEm('act:' + SEL); await des(11, 100); const r18 = await ate((r) => r.act[SEL] === false); await fora();
  ok(r16.act[SEL] === false && r17.act[SEL] === true && r18.act[SEL] === false, 'marcada de novo, a interação volta: o que já estava na mira não conta; saindo e voltando o olhar, a seletora gira e volta');
  // fora da lista fechada: relé, cabo, trimpot e dip não passam (pedidos feitos direto, como um celular adulterado faria)
  const forasta = await p.evaluate(() => Promise.all([{ cmd: 'act', id: 'KA1', v: true }, { cmd: 'cabo', a: 'L1', b: 'SSW.1L1' }, { cmd: 'trim', id: 'accel', v: 1 }, { cmd: 'dip', i: 0, v: false }, { cmd: 'bancada', oq: 'rede', v: '220/127' }, { cmd: 'act', id: 'XX', v: true }, {}].map((d) => fetch('/api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.status))));
  const r19 = await R();
  ok(forasta.every((s) => s === 403) && !r19.act.KA1 && r19.cabos === pcA.cabos, `fora da lista o servidor recusa: relé, cabo, trimpot, dip-switch e rede (${forasta.join(' ')})`);
  // a tela do PC desliga a chave geral: o celular acompanha
  await pc.evaluate(() => window.APP_API.engine().setBench({ chaveGeral: false })); const c20 = await ateCel((r) => r.chave === false, 4000);
  ok(c20 && c20.chave === false, 'o que se faz na tela do PC (desligar a chave geral) chega ao celular');
  // celular em pé = aviso para deitar; sair
  await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(800); const emPe = await p.evaluate(() => !document.querySelector('#avisoDeitar').hidden); await p.setViewportSize({ width: 800, height: 360 }); await p.waitForTimeout(800);
  ok(emPe && (await p.evaluate(() => document.querySelector('#avisoDeitar').hidden)), 'celular em pé durante a realidade virtual: aparece "Vire o celular deitado"');
  await p.evaluate(() => window.__vr.sair()); ok(!(await p.evaluate(() => document.querySelector('#preparo').hidden)) && (await p.evaluate(() => window.__vr.estado().modo)) === null, 'Sair volta para a tela de preparo');
  await pc.waitForTimeout(700); ok((await pc.evaluate(() => fetch('/api/vr').then((r) => r.json()).then((j) => j.emVR))) === 0 && (await pc.evaluate(() => document.querySelector('#btEspelho').hidden)), 'ao sair, o óculos some da lista do PC na hora e o botão do espelho se esconde');
  // escolhendo "Pelo controle" na tela de preparo: olhar para os pés não abre menu nenhum
  await p.evaluate(() => document.querySelector('input[name=comando][value=controle]').click()); const li = await p.evaluate(() => [...document.querySelectorAll('.passos [data-so]')].map((l) => l.dataset.so + ':' + l.hidden).join());
  await p.evaluate(() => document.querySelector('#btEntrar').click()); await p.waitForTimeout(400); await giro(0, 0, -90); await giro(0, 0, -90 + 62); await des(15, 100); const semMenu = await p.evaluate(() => window.__vr.estado());
  ok(li === 'olhar:true,controle:false' && semMenu.modo === 'vr' && semMenu.comando === 'controle' && !semMenu.menu, 'com "Pelo controle" escolhido no preparo, a instrução muda e olhar para os pés não abre o menu');
  await giro(0, 0, -90); await p.evaluate(() => { window.__vr.sair(); document.querySelector('input[name=comando][value=olhar]').click(); });
  // o celular só manda a pose e os pedidos da lista fechada
  const txt = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8'); ok((txt.match(/method:\s*'POST'/g) || []).length === 2 && /fetch\('\/api\/vr\/pose'/.test(txt) && /fetch\('\/api\/vr\/comando'/.test(txt) && !/\.send\(/.test(txt) && !/window\.__/.test(txt), 'a página do celular só tem dois envios: a pose da cabeça e o pedido da lista fechada (api/vr/comando); pela corrente de eventos ela só recebe');
  console.log('erros de página:', erros.filter((e) => !ruido.test(e)).length ? erros.filter((e) => !ruido.test(e)).join('\n') : 'nenhum'); if (erros.filter((e) => !ruido.test(e)).length) falhas++;
  console.log(`\n${feitas} verificações, ${falhas} falha(s)`); acabou = true; await b.close(); fim(); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO no roteiro: ' + (e.stack || e.message).slice(0, 600)); process.exit(1); });
