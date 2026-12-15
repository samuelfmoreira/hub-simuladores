// Teste da realidade virtual pelo navegador: a janela do QR Code na tela do PC e a página do celular (giroscópio e controle de mentira).
// É o roteiro do módulo de realidade virtual do HUB (feito no Yaskawa GP25), adaptado ao Simulador UR5e: gancho da tela do PC, recurso
// "Alcance" no lugar da máscara de solda, carona na garra, troca de processo e campo do scanner de segurança.
//
// Antes: suba o simulador (node server.js) e deixe de pé. Precisa do Playwright e do Google Chrome (só para quem desenvolve; o simulador não usa).
// Uso:   node tools/testar-vr-navegador.js <pasta para as fotos> [porta da tela, padrão 3010]
// O teste põe o simulador no processo 1 (Pick & Place) com a solução carregada. Demora: com o desenho por software (sem placa de vídeo),
// de 5 a 15 minutos. Rode em segundo plano, gravando a saída em arquivo.
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const CFG = {
  porta: Number(process.argv[3]) || 3010,       // porta da tela do simulador (a da realidade virtual é esta + 5000)
  ganchoPc: '__cena3d',                         // gancho de diagnóstico da tela do PC (window.__cena3d.vista)
  nPontos: 7,                                   // quantos pontos de observação cada processo tem (js/vr-pontos.js)
  pontoCarona: 6,                               // índice do ponto "Carona na garra"
  carona: [-0.62, 0.12],                        // deslocamento x e z da carona no processo 1, em metros (caronaDe() de js/vr-pontos.js)
  opcaoPesada: 'qualidade',                     // opção da cena que desliga o pós-processamento
};
const PORTA_VR = CFG.porta + 5000;
const pasta = process.argv[2]; if (!pasta) { console.log('uso: node teste-vr-navegador.js <pasta para as fotos> [porta da tela]'); process.exit(2); } require('fs').mkdirSync(pasta, { recursive: true });
let falhas = 0, feitas = 0; const ok = (c, m) => { feitas++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const G = 180 / Math.PI;
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  const erros = [];
  // ---------- tela do PC: botão e janela do QR Code
  const pc = await (await b.newContext({ viewport: { width: 1500, height: 860 } })).newPage(); pc.on('pageerror', (e) => erros.push('PC: ' + e.message));
  await pc.addInitScript(([g, op]) => { window.__opPesada = op; Object.defineProperty(window, '__sim', { get: () => (window[g] ? { cena: window[g].vista, bruto: window[g] } : undefined), configurable: true }); }, [CFG.ganchoPc, CFG.opcaoPesada]);
  await pc.goto(`http://127.0.0.1:${CFG.porta}/`, { waitUntil: 'load' }); await pc.waitForFunction(() => window.__sim && window.__sim.cena.pronto(), null, { timeout: 120000 });
  // UR5e: o teste parte sempre do processo 1 (laboratório), com a solução carregada e a célula parada
  await pc.evaluate(() => { window.urCmd('stop', {}); window.urCmd('processo', { id: 'pickplace', modo: 'solucao' }); }); await pc.waitForFunction(() => window.__sim.cena.geo().processo === 'pickplace', null, { timeout: 60000 }); await pc.waitForTimeout(800);
  await pc.evaluate(() => { window.__sim.cena.parar(true); document.querySelector('#btVR').click(); }); const tJan = Date.now(); await pc.waitForFunction(() => document.querySelector('#vrUrl').textContent || !document.querySelector('#vrErro').hidden, null, { timeout: 30000 }).catch(() => {}); console.log('janela preenchida em', Date.now() - tJan, 'ms');
  const jan = await pc.evaluate(() => ({ aberta: !document.querySelector('#vrFundo').hidden, url: document.querySelector('#vrUrl').textContent, svg: !!document.querySelector('#vrQr svg'), lig: document.querySelector('#vrLigados').textContent, erro: document.querySelector('#vrErro').hidden ? '' : document.querySelector('#vrErro').textContent, passos: document.querySelectorAll('.vr-passos li').length }));
  ok(jan.aberta && jan.svg && new RegExp(`^https://\\d+\\.\\d+\\.\\d+\\.\\d+:${PORTA_VR}/vr\\.html\\?comando=olhar$`).test(jan.url) && !jan.erro && jan.passos === 5, `botão Realidade virtual abre a janela com QR Code, 5 passos e o endereço ${jan.url}`);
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
  const p = await cx.newPage(); p.on('pageerror', (e) => erros.push('celular: ' + e.message));
  // Com o desenho por software o celular de teste fica "congelado" por vários segundos seguidos. Quando isso passa de 20 s, o socket.io do servidor
  // dá a ligação por perdida e o celular religa sozinho; o navegador registra um "400" no pedido antigo. Isso é contado à parte: não é defeito.
  let religou = 0; p.on('console', (m) => { if (m.type() !== 'error') return; if (/Failed to load resource/.test(m.text()) && /\/socket\.io\/\?/.test((m.location() || {}).url || '')) religou++; else erros.push('celular console: ' + m.text() + ' ' + ((m.location() || {}).url || '')); });
  await p.addInitScript(() => { window.__pads = []; navigator.getGamepads = () => window.__pads; });       // controle Bluetooth de mentira
  await p.goto(jan.url.replace(/\d+\.\d+\.\d+\.\d+/, '127.0.0.1') + '&gancho', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__vr && window.__vr.cena.pronto(), null, { timeout: 120000 }); await p.waitForTimeout(600);
  await p.waitForFunction(() => !document.querySelector('#btEntrar').disabled, null, { timeout: 10000 }).catch(() => {});
  const st = await p.evaluate(() => [...document.querySelectorAll('.estado li')].map((l) => l.className + '|' + l.textContent));
  if (!(st[0].startsWith('ok|') && st[1].startsWith('ok|'))) console.log('  (luzes do preparo: ' + st.join(' / ') + ')');
  ok(st[0].startsWith('ok|') && st[1].startsWith('ok|') && !(await p.evaluate(() => document.querySelector('#btEntrar').disabled)), 'celular: página abre por HTTPS, liga no simulador, carrega a célula e libera o botão Entrar');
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
  const antesEsp = await pc.evaluate(() => { document.querySelector('#vrFechar').click(); if (window.__opPesada) window.__sim.cena.opcao(window.__opPesada, false); window.__sim.cena.desenhar(2, 16); return window.__sim.cena.camPose(); });
  await empurra(); await pc.waitForFunction(() => !document.querySelector('#btEspelho').hidden, null, { timeout: 8000 }).catch(() => {});
  ok(await pc.evaluate(() => !document.querySelector('#btEspelho').hidden && !document.querySelector('#vrEspelho').disabled), 'com um óculos em realidade virtual, aparece na tela do PC o botão "Ver o que o óculos vê"');
  await pc.evaluate(() => document.querySelector('#btEspelho').click()); await empurra(); const e1 = await camPc(), c1e = await cabecaCel(); if (!perto(e1, c1e)) console.log('  (PC ' + JSON.stringify(e1) + ' | celular ' + JSON.stringify(c1e) + ')');
  await empurra(); await pc.waitForTimeout(200); const barraEsp = await pc.evaluate(() => (document.querySelector('#espBarra').hidden ? '(oculta) ' : '') + document.querySelector('#espTxt').textContent); if (!/olhar/.test(barraEsp)) console.log('  (faixa: ' + barraEsp + ')');
  ok(perto(e1, c1e) && !barraEsp.startsWith('(oculta)') && /comando pelo olhar/.test(barraEsp), 'espelho ligado: a câmera da tela do PC fica na cabeça da pessoa (mesma posição e mesma direção) e a faixa diz o ponto e o comando');
  await giro(40, 0, -70); await empurra(); const e2 = await camPc(), c2e = await cabecaCel(); ok(perto(e2, c2e) && !perto(e2, e1), 'a pessoa vira a cabeça 40° e olha para baixo: a tela do PC acompanha');
  await empurra(); await pc.evaluate(() => window.__sim.cena.desenhar(2, 16)); await pc.screenshot({ path: `${pasta}/espelho.jpg`, type: 'jpeg', quality: 85 });
  // UR5e: recurso "Alcance" (esfera de 850 mm): quem está de óculos liga, e o espelho mostra a mesma esfera na tela do PC
  const esfera = () => pc.evaluate(() => { let v = false; window.__sim.bruto.cena.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 0.85 && o.parent.visible) v = true; }); return v; });
  await p.evaluate(() => window.__vr.acao('alcance')); await empurra(); await pc.waitForTimeout(300); const aOn = (await esfera()) && /alcance visível/.test(await pc.evaluate(() => document.querySelector('#espTxt').textContent)); await p.evaluate(() => window.__vr.acao('alcance')); await empurra(); await pc.waitForTimeout(300);
  ok(aOn && !(await esfera()) && (await pc.evaluate(() => document.querySelector('#espMascara').hidden)), 'a pessoa liga o "Alcance" do robô: a esfera aparece também no espelho da tela do PC (e some quando ela desliga)');
  await pc.evaluate(() => document.querySelector('#espSair').click()); const e3 = await pc.evaluate(() => { window.__sim.cena.desenhar(3, 16); return window.__sim.cena.camPose(); });
  ok(Math.hypot(e3.p[0] - antesEsp.p[0], e3.p[1] - antesEsp.p[1], e3.p[2] - antesEsp.p[2]) < 0.02 && (await pc.evaluate(() => document.querySelector('#espBarra').hidden)), '"Sair do espelho" devolve a câmera do PC para onde estava');
  await giro(0, 0, -90);
  // controle: joystick para frente anda na direção do olhar; para o lado gira 30°; botões
  const pad = (axes, bot = []) => p.evaluate(([axes, bot]) => { const bs = []; for (let i = 0; i < 16; i++) bs.push({ pressed: bot.includes(i), value: bot.includes(i) ? 1 : 0 }); window.__pads = [{ index: 0, id: 'VR BOX (teste)', axes, buttons: bs }]; }, [axes, bot]);
  const i0 = await des(1, 16); await pad([0, -1]); const i1 = await des(10, 100); await pad([0, 0]);
  const dist = Math.hypot(i1.x - i0.x, i1.z - i0.z), h = i0.corpo + i0.yaw, esperado = [-Math.sin(h), -Math.cos(h)], dir = [(i1.x - i0.x) / dist, (i1.z - i0.z) / dist];
  ok(Math.abs(dist - 1.4) < 0.08 && dir[0] * esperado[0] + dir[1] * esperado[1] > 0.999, `joystick para frente por 1 s: anda ${dist.toFixed(2)} m (passo de 1,4 m/s) na direção do olhar`);
  await pad([0, -1], [7]); const i2 = await des(10, 100); await pad([0, 0]); ok(Math.abs(Math.hypot(i2.x - i1.x, i2.z - i1.z) - 3.2) < 0.15, 'com o gatilho apertado, corre (3,2 m/s)');
  await pad([1, 0]); const g1 = await des(5, 100); await pad([0, 0]); const g2 = await des(2, 100); await pad([-1, 0]); const g3 = await des(2, 100); await pad([0, 0]); await des(1, 16);
  ok(Math.abs(dif(g1.corpo, i2.corpo) + 30) < 0.01 && Math.abs(dif(g2.corpo, g1.corpo)) < 0.01 && Math.abs(dif(g3.corpo, g2.corpo) - 30) < 0.01, 'joystick para o lado: gira o corpo um salto de 30° por toque (segurar não fica girando)');
  const b0 = await p.evaluate(() => window.__vr.estado()); await pad([0, 0], [0]); await des(1, 16); await pad([0, 0]); await des(1, 16); const b1 = await p.evaluate(() => window.__vr.estado());
  await pad([0, 0], [1]); await des(1, 16); await pad([0, 0]); await des(1, 16); const b2 = await p.evaluate(() => window.__vr.estado());
  await pad([0, 0], [2]); await des(8, 50); await pad([0, 0]); await des(1, 16); const b3 = await p.evaluate(() => window.__vr.estado());
  ok(b0.pontoLivre && b1.pontoAt === (b0.pontoAt + 1) % CFG.nPontos && !b1.pontoLivre && b2.comPainel === !b1.comPainel && b3.comAlcance, 'botões: A vai ao próximo ponto de observação, B liga e desliga o painel, C mostra o alcance do robô');
  await pad([0, 0], [2]); await des(1, 16); await pad([0, 0]); await pad([0, 0], [1]); await des(1, 16); await pad([0, 0]); await des(2, 16);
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
  await noBotao(1, 1); await des(13, 100); const m5 = await est(); const q0 = await des(10, 100), q1 = await des(1, 16);
  ok(m5.andando && Math.hypot(q1.x - q0.x, q1.z - q0.z) < 0.01, 'botão Andar liga o andar; com o menu aberto o corpo espera parado');
  await mirar(40, 0); await des(2, 16); const w0 = await des(1, 16), w1 = await des(10, 100), m6 = await est();
  ok(!m6.menu && Math.abs(Math.hypot(w1.x - w0.x, w1.z - w0.z) - 1.19) < 0.08, 'levantou a cabeça: o menu some e o corpo anda para onde você olha (1,2 m/s)');
  await mirar(40, -62); await des(3, 50); const m7 = await est(); await noBotao(1, 1, 40); await des(13, 100); const m8 = await est(), w2 = await des(1, 16); await mirar(40, 0); const w3 = await des(10, 100);
  ok(m7.menu && m7.foco === '' && !m8.andando && Math.hypot(w3.x - w2.x, w3.z - w2.z) < 0.01, 'olhar para os pés de novo (o menu abre onde a cabeça baixou) e escolher Parar: o corpo para');
  await mirar(0, -62); await des(3, 50); await noBotao(1, -1); await des(13, 100); const m9 = await est(); await mirar(0, -62); await des(2, 50); await noBotao(1, -1); await des(13, 100); const m10 = await est();
  ok(m9.comAlcance && !m10.comAlcance, 'botão Alcance mostra e oculta o alcance do robô');
  await noBotao(0, -1); await des(13, 100); const m11 = await est(); await mirar(0, -62); await des(2, 50); await noBotao(0, -1); await des(13, 100); await noBotao(0, 1); await des(13, 100); const m11b = await est();
  await mirar(0, -30); await des(3, 50); await mirar(0, 0); await des(3, 50); const m12 = await est();
  ok(!m11.comEtiquetas && m12.comEtiquetas && !m11b.comPainel && !m12.menu, 'botão Etiquetas oculta e mostra; Painel oculta de novo; o menu fecha quando a cabeça levanta');
  // o botão que já está na mira quando o menu abre não dispara: baixa a cabeça direto na fileira de cima (-56°) e fica lá 2 s
  await mirar(0, -56); await des(20, 100); const m13 = await est(); ok(m13.menu && m13.foco === 'painel' && !m13.comPainel, 'baixar a cabeça e parar em cima de um botão não escolhe nada (ele só vale depois que o olhar sai e volta)');
  await mirar(0, 0); await des(3, 50);
  // carona: ponto preso à ponta da ferramenta do robô (cena.tcp())
  if (CFG.pontoCarona >= 0) {
  await p.evaluate((i) => window.__vr.irPonto(i, true), CFG.pontoCarona); const c1 = await des(30, 100); const tcp = await p.evaluate(() => { const v = window.__vr.cena.tcp(); return [v.x, v.y, v.z]; });
  ok(Math.abs(c1.x - (tcp[0] + CFG.carona[0])) < 0.05 && Math.abs(c1.z - (tcp[2] + CFG.carona[1])) < 0.05, 'ponto "Carona na garra": o observador fica preso à ponta da ferramenta, do lado das máquinas da linha');
  await pad([0, -1]); const c2 = await des(5, 100); await pad([0, 0]); ok(Math.abs(c2.y) < 1e-6 && (await p.evaluate(() => window.__vr.estado().pontoLivre)), 'mexer o joystick na carona solta o observador e ele volta para o chão');
  }
  // ---- UR5e: campo do scanner de segurança. Entrar nele com o programa rodando só avisa; não aciona a salvaguarda do simulador.
  const doSim = () => pc.evaluate(() => new Promise((r) => { const f = (e) => { window.removeEventListener('ur-estado', f); r({ salva: e.detail.salvaguarda, seg: e.detail.modoSeg, prog: e.detail.programa.estado }); }; window.addEventListener('ur-estado', f); }));
  await pc.evaluate(() => window.urCmd('ajusteRapido', {})); for (let k = 0; k < 40 && (await doSim()).prog !== 'executando'; k++) await pc.waitForTimeout(500);
  await p.evaluate(() => { const v = window.__vr; v.irPonto(0, true); v.desenhar(3, 100); }); const s0 = await est();
  await giro(0, 0, -90); await pad([0, -1]); const s1p = await des(13, 100); await pad([0, 0]); await des(4, 100); const s1 = await est(), noSim = await doSim();
  if (!(s1.noCampo && !s0.noCampo)) console.log('  (antes ' + JSON.stringify(s0) + ' | depois ' + JSON.stringify(s1) + ' | corpo ' + JSON.stringify(s1p) + ')');
  ok(!s0.noCampo && s1.noCampo && noSim.salva === false && noSim.seg === 1 && noSim.prog === 'executando', 'andar para dentro do campo do scanner com o robô em ciclo só avisa quem está de óculos: o simulador continua em ciclo, sem salvaguarda');
  // ---- UR5e: o professor troca o processo na tela do PC: a cena do óculos é remontada, com os pontos e o piso do processo novo
  await pc.evaluate(() => { window.urCmd('stop', {}); window.urCmd('processo', { id: 'maquina', modo: 'solucao' }); });
  let t1 = null; for (let k = 0; k < 60 && !(t1 && t1.processo === 'maquina' && !t1.pontoLivre); k++) { await p.waitForTimeout(500); await p.evaluate(() => window.__vr.desenhar(2, 50)); t1 = await p.evaluate(() => Object.assign(window.__vr.estado(), { amb: window.__vr.cena.geo().ambiente, nome4: window.__vr.PONTOS[3].nome })); }
  ok(t1.processo === 'maquina' && t1.amb === 'fabrica' && t1.pontoAt === 0 && !t1.pontoLivre && /serra/.test(t1.nome4), `processo trocado no PC (CNC): o óculos passa para a fábrica, com os pontos desse processo, e a pessoa volta ao ponto 1 (ponto 4 = "${t1.nome4}")`);
  await pc.evaluate(() => window.urCmd('processo', { id: 'pickplace', modo: 'solucao' })); for (let k = 0; k < 60; k++) { await p.waitForTimeout(500); await p.evaluate(() => window.__vr.desenhar(2, 50)); if ((await p.evaluate(() => window.__vr.estado().processo)) === 'pickplace') break; }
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
  // o celular não manda comando nenhum
  const txt = await p.evaluate(() => fetch('js/vr.js').then((r) => r.text())); ok(!/\.emit\s*\(/.test(txt) && !/urCmd/.test(txt) && (txt.match(/method:\s*'POST'/g) || []).length === 1 && (txt.match(/fetch\(/g) || []).length === 1 && /fetch\('api\/vr\/pose'/.test(txt), 'a página do celular não tem nenhuma chamada de comando ao robô (nenhum emit, nenhum outro envio): só manda a pose da cabeça, para o espelho');
  // por HTTP comum, fora do próprio PC, o navegador bloqueia o giroscópio: a página avisa
  const ipPc = jan.url.match(/\d+\.\d+\.\d+\.\d+/)[0]; const q = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); await q.goto(`http://${ipPc}:${CFG.porta}/vr.html`, { waitUntil: 'load' }); await q.waitForTimeout(600);
  const semHttps = await q.evaluate(() => ({ seguro: window.isSecureContext, txt: document.querySelector('#stGiro').textContent, cls: document.querySelector('#stGiro').className }));
  ok(!semHttps.seguro && semHttps.cls === 'erro' && /QR Code/.test(semHttps.txt), 'aberta por http (sem o QR Code), a página avisa que o giroscópio está bloqueado e manda usar o QR Code');
  console.log('erros de página:', erros.length ? erros.join('\n') : 'nenhum'); if (erros.length) falhas++;
  if (religou) console.log(`(o celular de teste religou ao simulador ${religou} vez(es) por ter ficado congelado pelo desenho por software; não conta como falha)`);
  console.log(`\n${feitas} verificações, ${falhas} falha(s)`); await b.close(); process.exit(falhas ? 1 : 0);
})();
