// Teste da realidade virtual do SCA06 pelo navegador: a janela do QR Code na tela do PC e a página do celular (giroscópio e
// controle de mentira), incluindo a interação pelo olhar (painel de comando do óculos) e a caixa que desliga tudo.
// Saiu do roteiro da skill realidade-virtual-simuladores (Yaskawa GP25) e do CFW500 em rede EtherNet/IP.
//
// Sobe sozinho o simulador (SIM_SEM_GRAVAR=1: nada é gravado em data/). Feche outro SCA06 aberto neste PC antes.
// Uso:   node tools/teste-vr-navegador.js <pasta para as fotos>
// O gancho de teste do celular é posto pelo Playwright no fim do vr.js: o pacote não leva gancho novo (a tela do PC já tinha o
// window.__bench, de uso em aula). Demora: com o desenho por software, de 5 a 15 minutos. Rode em segundo plano, gravando a saída.
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CFG = { ip: '127.0.0.1', porta: Number(process.env.PORTA_TESTE) || 3964, modbus: 1564, nPontos: 7 };   // PORTA_TESTE=3060 serve para a figura da janela do QR Code sair com a porta de verdade
const PORTA_VR = CFG.porta + 5000, RAIZ = path.join(__dirname, '..');
const GANCHO = "\nwindow.__vr = { cena, rig, cabeca, cfg, PONTOS, olhar, entrar, sair, acao, irPonto, agir, estado: () => ({ modo, comando: cfg.comando, id: meuId, pontoAt, pontoLivre, temGiro, comPainel, comMotor, comEtiquetas, andando, menu: menu.on, foco: menu.foco >= 0 ? menu.bt[menu.foco].id : '', fps, R: !!R, painel: painel.visible, aberto: cena.aberto, etiquetas: [tgDrive, tgMotor, tgDisco, tgRede].filter((e) => e.s.visible).length, comando3d: !!(pcG && pcG.visible && pcG.parent), alvo: agir.alvo ? agir.alvo.id : '', rep: !!agir.rep, anel: !!anel, destaque: !!(destaque && destaque.visible), toast, rigTh: cena.rig.th }), dados: () => R, giroFixo(v) { orientFixa = v; }, parar: (on) => cena.parar(on), desenhar: (n, ms) => cena.desenhar(n, ms),"
  + " centro(id) { const z = TECLAS.concat(CHAVES).find((q) => q.id === id); if (!z || !pcM) return null; const g = alvoGeo(z); return pcM.localToWorld(new THREE.Vector3(g.cx, g.cy, 0)).toArray(); },"
  + " cab() { const v = new THREE.Vector3(); cabeca.getWorldPosition(v); return { p: v.toArray(), corpo: rig.rotation.y }; },"
  + " livre() { const o = olhar(); rig.position.x = -2.6; rig.position.z = 3.9; rig.rotation.y = -Math.PI / 2 - o.yaw; } };\n";
const pasta = process.argv[2]; if (!pasta) { console.log('uso: node tools/teste-vr-navegador.js <pasta para as fotos>'); process.exit(2); } fs.mkdirSync(pasta, { recursive: true });
let falhas = 0, feitas = 0; const ok = (c, m) => { feitas++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const G = 180 / Math.PI, espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const sim = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(CFG.porta), SIM_IP: CFG.ip, SIM_MODBUS: String(CFG.modbus), SIM_VR_PORT: String(PORTA_VR), SIM_SEM_GRAVAR: '1' }, stdio: 'ignore' });
  await espera(2500);
  const fim = () => { try { sim.kill(); } catch (_) { /* já saiu */ } };
  process.on('exit', fim);
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  const erros = [], ruido = /agent-proxy|accounts\.google|favicon|fonts\.g|ERR_TUNNEL|ERR_CONNECTION|ERR_FAILED|status of 403/;   // o 403 é o pedido recusado de propósito, com a trava
  // ---------- tela do PC: botão e janela do QR Code
  const pc = await (await b.newContext({ viewport: { width: 1500, height: 860 } })).newPage(); pc.on('pageerror', (e) => erros.push('PC: ' + e.message));
  await pc.route('**fonts.googleapis.com/**', (r) => r.abort()); await pc.route('**fonts.gstatic.com/**', (r) => r.abort());
  await pc.goto(`http://${CFG.ip}:${CFG.porta}/`, { waitUntil: 'domcontentloaded' }); await pc.waitForFunction(() => window.__bench && window.__bench.v && !document.querySelector('#btVR').hidden, null, { timeout: 120000 });
  await pc.evaluate(() => { window.__sim = { cena: window.__bench.cenaVR() }; });
  // estado da bancada visto pela tela do PC; "ate" espera uma condição (o desenho por software atrasa as mensagens da rede)
  const R = () => pc.evaluate(() => { const v = window.__bench.v; return { rpm: v.rpm, sto: v.bench.sto, stop: v.bench.stopButton, power: v.bench.power, cabo: v.bench.cablePlugged, link: v.link1, param: v.hmi.param, modo: v.hmi.mode, visor: v.hmi.cells.map((c) => c.ch).join(''), interage: document.querySelector('#vrInterage').checked }; });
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
  await p.waitForFunction(() => window.__vr && window.__vr.dados(), null, { timeout: 90000 }); await p.waitForTimeout(600);
  await p.waitForFunction(() => !document.querySelector('#btEntrar').disabled, null, { timeout: 10000 }).catch(() => {});
  const st = await p.evaluate(() => [...document.querySelectorAll('.estado li')].map((l) => l.className + '|' + l.textContent));
  if (!(st[0].startsWith('ok|') && st[1].startsWith('ok|'))) console.log('  (luzes do preparo: ' + st.join(' / ') + ')');
  ok(st[0].startsWith('ok|') && st[1].startsWith('ok|') && !(await p.evaluate(() => document.querySelector('#btEntrar').disabled)), 'celular: página abre por HTTPS, liga no simulador, carrega a bancada e libera o botão Entrar');
  ok(/^ok\|Pelo olhar você usa a HMI do drive/.test(st[3]), 'a tela de preparo diz o que o óculos pode fazer (interação ligada)');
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
  // motor aberto: a pessoa abre no óculos e a tela do PC (espelho) mostra junto
  await p.evaluate(() => window.__vr.acao('motor')); await empurra(); await pc.waitForTimeout(400); const cOn = await pc.evaluate(() => window.__sim.cena.aberto), cCel = await p.evaluate(() => window.__vr.estado().aberto), fx = await pc.evaluate(() => document.querySelector('#espTxt').textContent);
  await pc.evaluate(() => window.__sim.cena.desenhar(2, 16)); await pc.screenshot({ path: `${pasta}/espelho-motor.jpg`, type: 'jpeg', quality: 85 });
  await p.evaluate(() => window.__vr.acao('motor')); await empurra(); await pc.waitForTimeout(400);
  if (!(cOn && cCel && /motor aberto/.test(fx))) console.log('  (motor: PC ' + cOn + ' celular ' + cCel + ' faixa ' + fx + ')');
  ok(cOn && cCel && /motor aberto/.test(fx) && !(await pc.evaluate(() => window.__sim.cena.aberto)) && !(await p.evaluate(() => window.__vr.estado().aberto)), 'a pessoa abre o servomotor: abre no óculos e no espelho da tela do PC (e fecha quando ela fecha)');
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
  ok(b0.pontoLivre && b1.pontoAt === (b0.pontoAt + 1) % CFG.nPontos && !b1.pontoLivre && b2.comPainel === !b1.comPainel && b3.comMotor && b3.aberto, 'botões: A vai ao próximo ponto de observação, B liga e desliga o painel, o botão 6 abre o servomotor');
  await pad([0, 0], [6]); await des(1, 16); await pad([0, 0]); await pad([0, 0], [1]); await des(1, 16); await pad([0, 0]); await des(2, 16);
  await p.evaluate(() => { window.__vr.irPonto(3, true); window.__vr.livre(); }); await des(2, 16);   // sai do ponto do drive (ali o olhar aciona) e volta para o espaço livre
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
  // ================= interação pelo olhar =================
  // mira: aponta a cabeça (giroscópio de mentira) para um ponto do mundo
  const mirarEm = async (id) => { const d = await p.evaluate((id) => ({ c: window.__vr.centro(id), cab: window.__vr.cab() }), id); if (!d.c) return null; const dx = d.c[0] - d.cab.p[0], dy = d.c[1] - d.cab.p[1], dz = d.c[2] - d.cab.p[2];
    const z = await mirar(0, 0), desvio = -z.yaw * G;   /* guinada do giroscópio que dá olhar().yaw = 0 */ return mirar((Math.atan2(-dx, -dz) - d.cab.corpo) * G + desvio, Math.atan2(dy, Math.hypot(dx, dz)) * G); };
  const iDrive = 1, fora = async () => { await mirar(0, 0); await des(3, 50); };
  await mirar(0, 0); await p.evaluate((i) => window.__vr.irPonto(i, true), iDrive); await des(4, 50); const s0 = await est(), r0 = await R();
  ok(s0.comando3d && s0.alvo === '' && !s0.anel && !r0.sto && r0.power && r0.cabo, 'no ponto do drive aparece o painel de comando do óculos; olhar reto (para o drive de verdade) não escolhe nada');
  await p.screenshot({ path: `${pasta}/cel-drive.jpg`, type: 'jpeg', quality: 86 });
  // chegar já com um botão na mira não vale: a pessoa vem andando de longe (painel oculto) com a cabeça apontada para onde o botão vai aparecer
  await mirarEm('chave:sto'); const zP = await p.evaluate(() => { const r = window.__vr.rig; const z = r.position.z; r.position.z = z + 2; return z; }); await des(4, 50); const sLonge = await est();
  await p.evaluate((z) => { window.__vr.rig.position.z = z; }, zP); await des(16, 100); await espera(500); const s1 = await est(), r1 = await R();
  ok(!sLonge.comando3d && s1.comando3d && s1.alvo === '' && !s1.anel && !r1.sto, 'o botão que já está na mira quando o painel aparece não aciona (só depois que o olhar sai e volta)');
  await fora();
  // emergência: 0,9 s para acionar; não repete; 0,5 s para soltar
  await mirarEm('chave:sto'); await des(5, 100); const s2 = await est(), r2 = await R(); await des(5, 100); const r2b = await ate((r) => r.sto); await des(14, 100); await espera(400); const r2c = await R();
  ok(s2.alvo === 'chave:sto' && s2.destaque && s2.anel && !r2.sto && r2b.sto && r2c.sto, 'olhar "Emergência" por 0,9 s aciona o STO (antes disso não) e não repete enquanto o olhar não sai');
  await p.screenshot({ path: `${pasta}/cel-emergencia.jpg`, type: 'jpeg', quality: 86 });
  await fora(); await mirarEm('chave:sto'); await des(3, 100); await espera(400); const r3 = await R(); await des(3, 100); const r3b = await ate((r) => !r.sto); await fora();
  ok(r3.sto && !r3b.sto, 'soltar a emergência leva 0,5 s de olhar (com 0,3 s ainda não)');
  // HMI do SCA06: ▲ muda o parâmetro e repete enquanto a pessoa olha; P entra; Reset volta ao modo busca
  const h0 = await R(); await mirarEm('tecla:up'); await des(10, 100); const h1 = await ate((r) => r.param !== h0.param); const vistos = new Set([h1.param]); for (let i = 0; i < 8; i++) { await des(1, 300); await espera(120); vistos.add((await R()).param); }
  const s4 = await est(); await fora(); await espera(500); const h2 = await R(); await espera(700); const h3 = await R();
  ok(h1.param !== h0.param && s4.rep && vistos.size >= 4 && h3.param === h2.param, `tecla ▲: o parâmetro muda e segue subindo enquanto a pessoa olha (${[...vistos].slice(0, 5).join(', ')}…); para quando o olhar sai`);
  await p.screenshot({ path: `${pasta}/cel-hmi.jpg`, type: 'jpeg', quality: 86 });
  await mirarEm('tecla:prog'); await des(10, 100); const h4 = await ate((r) => r.modo !== 'busca'); await des(10, 100); await espera(400); const h4b = await R(); await fora();
  ok(h4.modo !== 'busca' && h4b.modo === h4.modo, `tecla P: entra no parâmetro (modo "${h4.modo}") e não repete`);
  await mirarEm('tecla:reset'); await des(10, 100); await espera(1800); const h5 = await ate((r) => r.modo === 'busca', 4000); await fora();
  ok(h5.modo === 'busca', 'tecla Reset: o controle reinicia e a HMI volta ao modo busca');
  // disjuntor e cabo de rede
  await mirarEm('chave:power'); await des(10, 100); const d1 = await ate((r) => !r.power); await fora(); await mirarEm('chave:power'); await des(6, 100); const d2 = await ate((r) => r.power); await fora();
  ok(!d1.power && d2.power, 'disjuntor: desliga a potência com 0,9 s de olhar e religa com 0,5 s');
  await mirarEm('chave:cablePlugged'); await des(10, 100); const c1 = await ate((r) => !r.cabo && r.link === 'off'); await p.screenshot({ path: `${pasta}/cel-cabo.jpg`, type: 'jpeg', quality: 86 }); await fora(); await mirarEm('chave:cablePlugged'); await des(6, 100); const c2 = await ate((r) => r.cabo); await fora();
  ok(!c1.cabo && c1.link === 'off' && c2.cabo, 'cabo de rede: sai da porta XA171 (o link apaga) e volta');
  // botão C do controle: aciona na hora o que está na mira
  await mirarEm('chave:stopButton'); await des(2, 50); await pad([0, 0], [2]); await des(1, 16); await pad([0, 0]); await des(1, 16); const b6 = await ate((r) => r.stop); await fora(); await mirarEm('chave:stopButton'); await des(6, 100); const b7 = await ate((r) => !r.stop); await fora();
  ok(b6.stop && !b7.stop, 'com o controle, o botão C aciona na hora o que está na mira (botoeira STOP), sem esperar; pelo olhar ela volta');
  // com o menu do olhar aberto, nenhum alvo vale
  await mirar(0, -62); await des(15, 100); const s10 = await est(); await fora();
  ok(s10.menu && s10.alvo === '' && s10.comando3d, 'com o menu do olhar aberto, os alvos não acionam');
  await p.evaluate(() => window.__vr.irPonto(2, true)); await des(3, 50); const s11 = await est();
  ok(!s11.comando3d, 'longe do drive, o painel de comando some');
  // a caixa "O que o óculos pode fazer" desligada na tela do PC: nada aciona e o servidor recusa
  await pc.evaluate(() => { const c = document.querySelector('#vrInterage'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await espera(900);
  await p.evaluate((i) => window.__vr.irPonto(i, true), iDrive); await des(3, 50); const stAg = await p.evaluate(() => document.querySelector('#stAgir').className + '|' + document.querySelector('#stAgir').textContent);
  await fora(); await mirarEm('chave:sto'); await des(14, 100); await espera(700); const r15 = await R(), s15 = await est();
  const rec = await p.evaluate(() => fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'bancada', chave: 'sto', valor: true }) }).then((r) => r.status));
  await p.screenshot({ path: `${pasta}/cel-travado.jpg`, type: 'jpeg', quality: 86 });
  ok(/^esp\|Você só observa/.test(stAg) && s15.comando3d && s15.alvo === '' && !r15.sto && rec === 403, 'caixa desmarcada na tela do PC: o painel fica só de leitura, nada aciona, o servidor recusa (403) e a tela de preparo diz "você só observa"');
  await pc.evaluate(() => { const c = document.querySelector('#vrInterage'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await espera(900); await des(12, 100); await espera(500); const r16 = await R();
  await fora(); await mirarEm('chave:sto'); await des(11, 100); const r17 = await ate((r) => r.sto); await fora(); await mirarEm('chave:sto'); await des(7, 100); const r18 = await ate((r) => !r.sto); await fora();
  ok(!r16.sto && r17.sto && !r18.sto, 'marcada de novo, a interação volta: o que já estava na mira não conta; saindo e voltando o olhar, a emergência aciona e solta');
  // o professor gira o motor na mesa, na tela do PC: o óculos mostra igual
  const th0 = (await est()).rigTh; await pc.evaluate(() => window.__bench.rotateRig(15)); await espera(900); await des(3, 50); const th1 = (await est()).rigTh; await pc.evaluate(() => window.__bench.resetRig()); await espera(900); await des(3, 50); const th2 = (await est()).rigTh;
  ok(Math.abs((th1 - th0) * G - 15) < 0.1 && Math.abs(th2 - 0.45) < 0.001, 'girar o motor na mesa pela tela do PC gira no óculos também (15°); "Posição original" volta');
  // celular em pé = aviso para deitar; sair
  await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(800); const emPe = await p.evaluate(() => !document.querySelector('#avisoDeitar').hidden); await p.setViewportSize({ width: 800, height: 360 }); await p.waitForTimeout(800);
  ok(emPe && (await p.evaluate(() => document.querySelector('#avisoDeitar').hidden)), 'celular em pé durante a realidade virtual: aparece "Vire o celular deitado"');
  await p.evaluate(() => window.__vr.sair()); ok(!(await p.evaluate(() => document.querySelector('#preparo').hidden)) && (await p.evaluate(() => window.__vr.estado().modo)) === null, 'Sair volta para a tela de preparo');
  await pc.waitForTimeout(700); ok((await pc.evaluate(() => fetch('api/vr').then((r) => r.json()).then((j) => j.emVR))) === 0 && (await pc.evaluate(() => document.querySelector('#btEspelho').hidden)), 'ao sair, o óculos some da lista do PC na hora e o botão do espelho se esconde');
  // escolhendo "Pelo controle" na tela de preparo: olhar para os pés não abre menu nenhum
  await p.evaluate(() => document.querySelector('input[name=comando][value=controle]').click()); const li = await p.evaluate(() => [...document.querySelectorAll('.passos [data-so]')].map((l) => l.dataset.so + ':' + l.hidden).join());
  await p.evaluate(() => document.querySelector('#btEntrar').click()); await p.waitForTimeout(400); await giro(0, 0, -90); await giro(0, 0, -90 + 62); await des(15, 100); const semMenu = await p.evaluate(() => window.__vr.estado());
  ok(li === 'olhar:true,controle:false' && semMenu.modo === 'vr' && semMenu.comando === 'controle' && !semMenu.menu, 'com "Pelo controle" escolhido no preparo, a instrução muda e olhar para os pés não abre o menu');
  await giro(0, 0, -90); await p.evaluate(() => { window.__vr.sair(); document.querySelector('input[name=comando][value=olhar]').click(); });
  // o celular só manda a pose e os pedidos da lista fechada
  const txt = await p.evaluate(() => fetch('vr.js').then((r) => r.text())); ok((txt.match(/method:\s*'POST'/g) || []).length === 2 && /fetch\('api\/vr\/pose'/.test(txt) && /fetch\('api\/vr\/comando'/.test(txt) && !/\.send\(/.test(txt), 'a página do celular só tem dois envios: a pose da cabeça e o pedido da lista fechada (api/vr/comando); pelo WebSocket ela só recebe');
  console.log('erros de página:', erros.filter((e) => !ruido.test(e)).length ? erros.filter((e) => !ruido.test(e)).join('\n') : 'nenhum'); if (erros.filter((e) => !ruido.test(e)).length) falhas++;
  console.log(`\n${feitas} verificações, ${falhas} falha(s)`); await b.close(); fim(); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO no roteiro: ' + (e.stack || e.message).slice(0, 600)); process.exit(1); });
