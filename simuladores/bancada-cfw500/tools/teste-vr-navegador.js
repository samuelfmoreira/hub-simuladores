'use strict';
/* Teste da realidade virtual pelo navegador: a tela do PC e um celular emulado, pareados, operando a mesma bancada.
 *
 * Precisa do Playwright e do Chrome (não vão no pacote: é ferramenta de quem desenvolve). Com o simulador de pé:
 *     SIM_HTTP_PORT=3953 HUB=1 SIM_SEM_GRAVAR=1 node server.js &
 *     node tools/teste-vr-navegador.js <pasta das fotos> 3953
 * A última linha deve dizer "0 falha(s)" e nenhum "ERRO DE PÁGINA" pode aparecer. Demora alguns minutos (o 3D é desenhado por software).
 * O que NÃO dá para conferir aqui: celular, óculos e controle de verdade, iPhone, Wi-Fi real. */
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); } catch (e2) { console.log('Playwright não encontrado: npm i -D playwright'); process.exit(2); } }
const PASTA = path.resolve(process.argv[2] || '/tmp/fotos-vr'), PORTA = Number(process.argv[3]) || 3053, VR = PORTA + 5000;
fs.mkdirSync(PASTA, { recursive: true });
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors', '--disable-background-networking', '--disable-sync', '--no-first-run'];
let n = 0, falhas = 0, errosPagina = 0; const ok = (c, m, extra) => { n++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}${extra !== undefined && !c ? '  [' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) + ']' : ''}`); if (!c) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const perto = (a, b, t) => Math.abs(a - b) <= t;

(async () => {
  const nav = await chromium.launch({ channel: 'chrome', args: ARGS });
  const ouve = (nome, p) => { p.on('pageerror', (e) => { errosPagina++; console.log(nome, 'ERRO DE PÁGINA:', e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_CERT|net::ERR/.test(m.text())) console.log(nome, 'console:', m.text()); }); };
  const pc = await (await nav.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); ouve('PC', pc);
  const P = (f, a) => pc.evaluate(f, a);
  const fotoPc = async (nome) => { const u = await P(() => { SIM.cena.desenhar(2, 16); return SIM.cena.dom.toDataURL('image/jpeg', 0.88); }); fs.writeFileSync(path.join(PASTA, nome), Buffer.from(u.split(',')[1], 'base64')); };
  /** espera o eco chegar ao PC: os comandos viajam pelo servidor */
  const noPc = async (f, a, ms = 5000) => { const t0 = Date.now(); for (;;) { const r = await P(f, a); if (r || Date.now() - t0 > ms) return r; await espera(120); } };

  // ------------------------------------------------------------------ tela do PC
  console.log('\nTela do PC: botão, janela do QR Code e Exibir');
  await pc.goto(`http://127.0.0.1:${PORTA}/?hubRestaurar=1`); await pc.waitForFunction(() => window.SIM && SIM.cena && SIM.banc, null, { timeout: 90000 });
  await P(() => { SIM.banc.montagem('pot'); SIM.cena.reconstruir(); SIM.banc.acao('RP1', { pos: 0.4 }); SIM.banc.acao('K3', { on: true }); const m = SIM.banc.porTipo('multi'); SIM.banc.acao(m.id, { modo: 1, pv: 'A1.R', pc: 'A1.S' }); });
  ok(await P(() => !!document.querySelector('#btVR') && !document.querySelector('#btVR').hidden && document.querySelector('#btEspelho').hidden && !!document.querySelector('#btExibir')), 'a tela tem os botões Realidade virtual e Exibir; o do espelho fica escondido até alguém entrar');
  await P(() => document.querySelector('#btVR').click()); await pc.waitForFunction(() => document.querySelector('#vrUrl').textContent || !document.querySelector('#vrErro').hidden, null, { timeout: 15000 });
  const url = await P(() => document.querySelector('#vrUrl').textContent), sala = (url.match(/[?&]s=([a-z0-9]+)/) || [])[1] || '';
  ok(new RegExp(`^https://[0-9.]+:${VR}/vr\\.html\\?comando=olhar&s=[a-z0-9]{8}$`).test(url), 'a janela mostra o endereço HTTPS com o tipo de comando e o código desta bancada', url);
  ok(await P(() => !!document.querySelector('#vrQr svg') && document.querySelector('#vrEspelho').disabled && /Nenhum celular/.test(document.querySelector('#vrLigados').textContent)), 'QR Code desenhado; nenhum celular ligado ainda; espelho desligado');
  await pc.locator('#vrQr').screenshot({ path: path.join(PASTA, 'qr.png') }); await pc.screenshot({ path: path.join(PASTA, 'janela-qr.png') });
  fs.writeFileSync(path.join(PASTA, 'endereco.txt'), url);
  await P(() => document.querySelector('input[name=vrComando][value=controle]').click());
  ok(await noPc(() => /comando=controle/.test(document.querySelector('#vrUrl').textContent)), 'a escolha "pelo controle" entra no endereço do QR Code');
  await P(() => document.querySelector('input[name=vrComando][value=olhar]').click()); await noPc(() => /comando=olhar/.test(document.querySelector('#vrUrl').textContent));

  // ------------------------------------------------------------------ o celular abre a mesma bancada
  console.log('\nCelular: a mesma bancada da tela do PC');
  const ctxCel = await nav.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true });
  await ctxCel.addInitScript(() => { window.__pads = []; navigator.getGamepads = () => window.__pads; });
  const cel = await ctxCel.newPage(); ouve('CEL', cel);
  const C = (f, a) => cel.evaluate(f, a);
  const fotoCel = async (nome) => { const u = await C(() => { __vr.desenhar(1, 16); return __vr.cena.dom.toDataURL('image/jpeg', 0.88); }); fs.writeFileSync(path.join(PASTA, nome), Buffer.from(u.split(',')[1], 'base64')); };
  const abreCel = async (comando) => { await cel.goto(`https://127.0.0.1:${VR}/vr.html?comando=${comando}&s=${sala}&gancho`); await cel.waitForFunction(() => window.__vr && __vr.estado().carregada && !__vr.estado().demo, null, { timeout: 120000 }); };
  await abreCel('olhar');
  await cel.screenshot({ path: path.join(PASTA, 'cel-preparo.png') });
  const igual = await C(() => { const b = __vr.banc, m = b.porTipo('multi'); return { comps: b.comps.length, fios: b.fios.length, k3: b.comp('K3').st.on, pot: b.comp('RP1').st.pos, modo: m.st.modo, pv: m.st.pv, sig: __vr.estado().sig }; });
  const noPcIg = await P(() => { const b = SIM.banc; return { comps: b.comps.length, fios: b.fios.length, sig: SIM.assinaturaMontagem(b) }; });
  ok(igual.comps === noPcIg.comps && igual.fios === noPcIg.fios && igual.sig === noPcIg.sig, 'o celular carregou a montagem do PC: mesmos componentes, mesmos fios, mesma posição', igual);
  ok(igual.k3 === true && perto(igual.pot, 0.4, 1e-6) && igual.modo === 1 && igual.pv === 'A1.R', 'chaves, potenciômetro, função do multímetro e pontas de prova vieram como estavam no PC', igual);
  ok(await noPc(() => /1 celular ligado/.test(document.querySelector('#vrLigados').textContent)), 'a janela do PC conta 1 celular ligado a esta bancada');
  ok(await C(() => !document.querySelector('#btEntrar').disabled && /Sua bancada do PC/.test(document.querySelector('#stSim').textContent) && document.querySelector('input[name=comando][value=olhar]').checked), 'tela de preparo: bancada carregada, Entrar liberado, comando pelo olhar marcado');
  ok(await C(() => !__vr.cfg.painel && !document.querySelector('#cPainel').checked && document.querySelector('#cEtiq').checked && document.querySelector('#cCartao').checked && document.querySelector('#cEscuro').checked), 'o painel de informações começa oculto; etiquetas, explicação das peças e fundo escuro são caixas de marcar');

  // ------------------------------------------------------------------ entrar e operar pela mira do olhar
  console.log('\nÓculos, comando pelo olhar: a mira aciona a bancada');
  await C(async () => { await __vr.entrar('vr'); __vr.parar(true); __vr.irPonto(0, true); __vr.desenhar(110, 16); });
  await P(() => document.querySelector('#vrFechar').click());
  const mira = (id, tipo, quadros) => C(([id, tipo, quadros]) => { const c = __vr.cena.comandos().find((k) => k.u.id === id && k.u.tipo === tipo); __vr.mirarEm(c.p.x, c.p.y, c.p.z); __vr.desenhar(quadros, 16); const e = __vr.estado(); return { alvo: e.alvo, txt: e.alvoTxt, preso: e.preso, t: e.tOlhar }; }, [id, tipo, quadros]);
  const miraBt = (txt, quadros) => C(([txt, quadros]) => { const b = __vr.uis.find((u) => u.txt().replace(/\n/g, ' ') === txt && (function v(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; })(u.m)); if (!b) return null; __vr.mirarUI(b); __vr.desenhar(quadros, 16); const e = __vr.estado(); return { alvo: e.alvo, txt: e.alvoTxt, preso: e.preso }; }, [txt, quadros]);
  const longe = (quadros = 20) => C((q) => { __vr.mirarEm(0, 2.75, 0); __vr.desenhar(q, 16); }, quadros);
  const E = () => C(() => __vr.estado());
  ok((await E()).modo === 'vr', 'entrou com os dois olhos'); await fotoCel('cel-vr.jpg');
  let r = await mira('X1', 'geral', 30);
  ok(r.alvo === 'geral:X1' && r.t > 0.2 && await C(() => !__vr.banc.comp('X1').st.ligada), 'olhar a chave geral por menos tempo que o ajustado não aciona (a mira mostra o anel enchendo)', r);
  r = await mira('X1', 'geral', 60);
  ok(await C(() => __vr.banc.comp('X1').st.ligada) && /LIGADA/.test(r.txt), 'manter o olhar na chave geral liga a rede', r);
  await mira('X1', 'geral', 150);
  ok(await C(() => __vr.banc.comp('X1').st.ligada), 'continuar olhando não aciona de novo (só depois de o olhar sair e voltar)');
  await longe(); await mira('Q1', 'alav', 90); await longe(140);
  ok(await C(() => __vr.banc.comp('Q1').st.fechado && __vr.banc.inv.vivo), 'disjuntor ligado pelo olhar: o inversor do óculos energiza');
  ok(await noPc(() => SIM.banc.comp('X1').st.ligada && SIM.banc.comp('Q1').st.fechado && SIM.banc.inv.vivo), 'a tela do PC acompanhou: rede ligada, disjuntor ligado, inversor energizado');
  // botão pulsador: fica apertado enquanto o olhar está nele
  r = await mira('S1', 'btn', 90);
  ok(r.preso === 'btn:S1' && await C(() => __vr.banc.comp('S1').st.ap === true), 'botão pulsador S1 apertado enquanto o olhar fica nele', r);
  ok(await noPc(() => SIM.banc.comp('S1').st.ap === true), 'S1 aparece apertado também na tela do PC'); await fotoCel('cel-botao.jpg');
  await longe(12);
  ok(await C(() => __vr.banc.comp('S1').st.ap === false) && await noPc(() => SIM.banc.comp('S1').st.ap === false), 'tirar o olhar solta o botão, nos dois lados');
  // chave seletora
  await mira('K2', 'sel', 90); await longe();
  ok(await C(() => __vr.banc.comp('K2').st.on === true) && await noPc(() => SIM.banc.comp('K2').st.on === true), 'chave seletora K2 muda de posição pelo olhar, nos dois lados');
  await mira('K2', 'sel', 90); await longe();
  ok(await C(() => __vr.banc.comp('K2').st.on === false), 'olhar de novo volta a chave K2 para 0');
  // emergência com trava
  await mira('S0', 'emerg', 90); await longe();
  const em1 = await C(() => __vr.banc.comp('S0').st.ap); await mira('S0', 'emerg', 90); await longe();
  ok(em1 === true && await C(() => __vr.banc.comp('S0').st.ap === false), 'botão de emergência: um olhar aciona e trava, outro destrava');
  // potenciômetro: − e + ao lado do botão
  r = await mira('RP1', 'pot', 20);
  ok(r.alvo === 'pot:RP1' && (await E()).ajuste, 'olhar o potenciômetro faz aparecer − e + ao lado dele', r); await fotoCel('cel-ajuste.jpg');
  await miraBt('+', 150); const pot1 = await C(() => __vr.banc.comp('RP1').st.pos);
  ok(pot1 > 0.5 && pot1 < 0.95, 'manter o olhar no + aumenta o potenciômetro aos poucos', pot1);
  await longe(10); const pot2 = await C(() => __vr.banc.comp('RP1').st.pos);
  ok(await noPc((p) => Math.abs(SIM.banc.comp('RP1').st.pos - p) < 0.002, pot2), 'o potenciômetro da tela do PC ficou no mesmo valor', pot2);
  await mira('RP1', 'pot', 20); await miraBt('−', 115); await longe(130);
  ok(await C((p) => __vr.banc.comp('RP1').st.pos < p - 0.05, pot2) && !(await E()).ajuste, 'o − diminui; depois de 2 s sem olhar, − e + somem');

  // ------------------------------------------------------------------ painéis ampliados
  console.log('\nInversor, multímetro e osciloscópio ampliados');
  r = await mira('A1', 'lcd', 90);
  ok((await E()).painelAmp === 'hmi', 'olhar o inversor abre a HMI ampliada na frente da pessoa', r); await C(() => __vr.desenhar(40, 16)); await fotoCel('cel-hmi.jpg');
  await miraBt('I  gira', 100); await C(() => { __vr.mirarUI(__vr.pf.sub.hmi.tela ? { m: __vr.pf.sub.hmi.tela } : null); __vr.desenhar(260, 16); });
  ok(await C(() => __vr.banc.inv.runHMI === true && Math.abs(__vr.banc.inv.fOut) > 1), 'tecla I da HMI ampliada: o motor do óculos parte (modo local)', await C(() => [__vr.banc.inv.runHMI, __vr.banc.inv.fOut]));
  ok(await noPc(() => SIM.banc.inv.runHMI === true && Math.abs(SIM.banc.motor.rpm) > 20, null, 9000), 'o motor da tela do PC também partiu');
  const ref0 = await C(() => __vr.banc.inv.P[121]); await miraBt('▲', 190); const ref1 = await C(() => __vr.banc.inv.P[121]);
  ok(ref1 > ref0 + 0.5, 'tecla ▲ segurada pelo olhar sobe a referência (com repetição, como no inversor)', [ref0, ref1]);
  await C(() => { __vr.mirarUI({ m: __vr.pf.sub.hmi.tela }); __vr.desenhar(20, 16); }); const ref2 = await C(() => __vr.banc.inv.P[121]);
  ok(await noPc((v) => Math.abs(SIM.banc.inv.P[121] - v) < 0.05, ref2), 'ao soltar, a referência da tela do PC fica igual à do óculos', ref2);
  await miraBt('O  para', 100); await C(() => { __vr.mirarUI({ m: __vr.pf.sub.hmi.tela }); __vr.desenhar(40, 16); });
  ok(await C(() => __vr.banc.inv.runHMI === false) && await noPc(() => SIM.banc.inv.runHMI === false), 'tecla O para o motor nos dois lados');
  await miraBt('Fechar', 100); ok((await E()).painelAmp === '', 'o botão Fechar tira a HMI da frente');
  await longe(); await mira('P1', 'mmknob', 90);
  ok((await E()).painelAmp === 'multi', 'olhar o multímetro abre o multímetro ampliado'); await C(() => __vr.desenhar(30, 16)); await fotoCel('cel-multimetro.jpg');
  ok(await C(() => /22\d/.test(__vr.banc.leitura.txt)), 'o multímetro do óculos lê a rede onde as pontas estavam no PC (R e S: 220 V)', await C(() => __vr.banc.leitura.txt));
  await miraBt('V⎓', 100);
  ok(await C(() => __vr.banc.porTipo('multi').st.modo === 2) && await noPc(() => SIM.banc.porTipo('multi').st.modo === 2), 'trocar a função do multímetro pelo olhar muda nos dois lados');
  await miraBt('V~', 100); await miraBt('Fechar', 100); await longe();
  await C(() => { __vr.mirarEm(-0.3, 1.5, 0); __vr.desenhar(4, 16); __vr.abrePainel('osc'); __vr.desenhar(40, 16); });
  ok((await E()).painelAmp === 'osc', 'osciloscópio ampliado abre'); await fotoCel('cel-osciloscopio.jpg');
  const tb0 = await C(() => __vr.banc.porTipo('osc').st.tb); await miraBt('Tempo +', 100);
  ok(await C((t) => __vr.banc.porTipo('osc').st.tb !== t, tb0) && await noPc((t) => SIM.banc.porTipo('osc').st.tb !== t, tb0), 'o botão Tempo + do osciloscópio ampliado age nos dois lados');
  await miraBt('Fechar', 100); await longe();

  // ------------------------------------------------------------------ o motor aberto
  console.log('\nMotor aberto diante de quem olha');
  await C(() => { __vr.irPonto(0, true); const b = __vr.banc; b.inv.set(121, 30); }); await miraBtOuNada();
  async function miraBtOuNada() { /* nada: só para manter a ordem de leitura */ }
  await C(() => { const mt = __vr.banc.porTipo('motor'); __vr.mirarEm(mt.x - 0.05, 0.8 + 0.12, mt.y + 0.1); __vr.desenhar(90, 16); });
  let m = (await E()).motor;
  ok(m.on && m.vr && m.vr.esc > 1 && m.alvo === 1, 'olhar o motor abre a vista explodida, maior, no lugar pedido pelo óculos', m.vr);
  await C(() => __vr.desenhar(140, 16)); m = (await E()).motor; const cabeca = await C(() => { const v = new THREE.Vector3(); __vr.cabeca.getWorldPosition(v); return v.toArray(); });
  const dM = Math.hypot(m.vr.x - cabeca[0], m.vr.z - cabeca[2]);
  ok(perto(m.t, 1, 0.01) && dM > 0.9 && dM < 1.5 && m.vr.z >= 0.55, 'o motor termina de abrir a cerca de 1 m da pessoa, à frente do painel (sem encostar nos componentes)', { t: m.t, dM, z: m.vr.z });
  ok(await noPc(() => { const e = SIM.cena.motor.estado(); return e.on && e.vr && e.alvo === 1; }), 'a tela do PC abriu o motor no mesmo lugar (para o espelho mostrar igual)');
  await fotoCel('cel-motor.jpg');
  await C(() => { const v = __vr.cena.vistaDe(__vr.banc.porTipo('motor').id), Pp = v.cad.partes['05'], c = new THREE.Vector3(); Pp.caixa.getCenter(c); Pp.grupo.localToWorld(c); __vr.mirarEm(c.x, c.y, c.z); __vr.desenhar(30, 16); });
  const eP = await E(); ok(eP.alvo === 'peca:05' && eP.motor.sel === '05', 'olhar uma peça (o núcleo do rotor) destaca a peça e mostra o nome dela', eP.alvoTxt); await fotoCel('cel-motor-peca.jpg');
  await miraBt('Campo magnético', 100); ok((await E()).motor.campo === true, 'botão Campo magnético liga o campo girante');
  await miraBt('Fundo escuro: ligado', 100); ok((await E()).motor.escuro === false && await C(() => __vr.cfg.escuro === false), 'botão Fundo escuro desliga a penumbra e as luzes baixas, e o celular guarda a escolha'); await C(() => __vr.desenhar(20, 16)); await fotoCel('cel-motor-claro.jpg');
  await longe(6); await miraBt('Fundo escuro: desligado', 100); ok((await E()).motor.escuro === true, 'e liga de novo');
  await miraBt('Explicação: ligada', 100); ok(await C(() => __vr.cfg.cartao === false && !__vr.mb.cartao.m.visible), 'botão Explicação oculta a caixa de texto em cima do motor');
  await longe(6); await miraBt('Explicação: oculta', 100); ok(await C(() => __vr.cfg.cartao === true && __vr.mb.cartao.m.visible), 'e mostra de novo');
  await miraBt('Meio aberto', 100); ok((await E()).motor.alvo === 0.5, 'botão Meio aberto');
  await miraBt('Fechar o motor', 100); await C(() => __vr.desenhar(120, 16));
  ok(!(await E()).motor.on && await noPc(() => !SIM.cena.motor.estado().on), 'Fechar o motor monta o motor de volta, nos dois lados');

  // ------------------------------------------------------------------ menu do olhar e pontos
  console.log('\nMenu do olhar, pontos de observação e andar');
  await C(() => { __vr.irPonto(0, true); __vr.desenhar(5, 16); });
  const olhaMenu = (col, fil, quadros) => C(([col, fil, quadros]) => { const E = -62 * Math.PI / 180, R = 1.15, x = col * 0.37, y = fil * 0.125, v = new THREE.Vector3(x, R * Math.sin(E) + y * Math.cos(E), -R * Math.cos(E) + y * Math.sin(E)).normalize(); const o = __vr.olhar(), yawM = __vr.estado().menu ? null : o.yaw;
    const h = new THREE.Vector3(); __vr.cabeca.getWorldPosition(h); const base = window.__yawMenu !== undefined ? window.__yawMenu : o.yaw; window.__yawMenu = base; void yawM;
    const d = v.applyAxisAngle(new THREE.Vector3(0, 1, 0), base + __vr.rig.rotation.y); __vr.mirarEm(h.x + d.x, h.y + d.y, h.z + d.z); __vr.desenhar(quadros, 16); const e = __vr.estado(); return { menu: e.menu, foco: e.foco, ponto: e.pontoAt }; }, [col, fil, quadros]);
  await C(() => { delete window.__yawMenu; }); r = await olhaMenu(0, 0, 100);
  ok(r.menu && r.foco === '' && r.ponto === 0, 'olhar para os pés abre o menu; o centro é um vão e não escolhe nada', r); await fotoCel('cel-menu.jpg');
  r = await olhaMenu(-1, 1, 90); ok(r.ponto === 1, 'ficar olhando "Próximo ponto" troca de ponto', r);
  await C(() => { delete window.__yawMenu; __vr.mirarEm(0.1, 1.5, 0); __vr.desenhar(10, 16); });
  ok(!(await E()).menu, 'levantar a cabeça fecha o menu');
  await C(() => { delete window.__yawMenu; }); await olhaMenu(0, 0, 30); r = await olhaMenu(0, 1, 90); ok((await E()).comPainel === true, 'menu: Painel liga o painel de informações');
  await C(() => { delete window.__yawMenu; __vr.mirarEm(-3, 1.5, 1.0); __vr.desenhar(30, 16); }); await fotoCel('cel-painel.jpg'); await C(() => __vr.acao('painel'));
  const nPontos = await C(() => __vr.pontos().length); let pontosOk = true; const vistos = [];
  for (let i = 0; i < nPontos; i++) { const p = await C((i) => { __vr.irPonto(i, true); __vr.desenhar(3, 16); const A = __vr.cena.salaArea(), x = __vr.rig.position.x, z = __vr.rig.position.z; return { nome: __vr.pontos()[i].nome, x, z, dentro: x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1 && !(x > A.banc.x0 && x < A.banc.x1 && z < A.banc.z1) }; }, i); vistos.push(p.nome); if (!p.dentro) { pontosOk = false; console.log('     ponto fora da área de andar:', p); } }
  ok(nPontos >= 5 && nPontos <= 8 && pontosOk, `${nPontos} pontos de observação, todos dentro da área em que se pode andar`, vistos);
  fs.writeFileSync(path.join(PASTA, 'pontos.json'), JSON.stringify(vistos));

  // ------------------------------------------------------------------ o que se faz no PC chega ao óculos
  console.log('\nDa tela do PC para o óculos');
  await P(() => SIM.banc.acao('K4', { on: true })); await espera(700); await C(() => __vr.desenhar(3, 16));
  ok(await C(() => __vr.banc.comp('K4').st.on === true), 'chave K4 mudada na tela do PC muda no óculos');
  await P(() => SIM.banc.inv.set(100, 7.5)); await espera(700); await C(() => __vr.desenhar(3, 16));
  ok(await C(() => __vr.banc.inv.P[100] === 7.5), 'parâmetro gravado na tela do PC (P0100 = 7,5 s) chega ao óculos');
  const sig0 = (await E()).sig; await P(() => { SIM.banc.addFio('H2.X1', 'A1.c9', 'vermelho'); SIM.cena.sincFios(); }); await espera(1500); await C(() => __vr.desenhar(3, 16));
  const eN = await E(); ok(eN.sig !== sig0 && await C(() => __vr.banc.fios.some((f) => f.a === 'H2.X1' && f.b === 'A1.c9')) && eN.modo === 'vr', 'fio novo ligado na tela do PC: o óculos recebe a bancada nova sem sair da realidade virtual');
  ok(await C(() => __vr.banc.comp('X1').st.ligada && __vr.banc.inv.vivo && __vr.banc.inv.P[100] === 7.5), 'a bancada recarregada volta energizada e com os mesmos parâmetros');

  // ------------------------------------------------------------------ espelho do óculos
  console.log('\nEspelho do óculos na tela do PC');
  await C(() => { __vr.irPonto(0, true); __vr.mirarEm(0.2, 1.3, 0); }); for (let i = 0; i < 6; i++) { await C(() => __vr.desenhar(6, 16)); await espera(140); }
  ok(await noPc(() => !document.querySelector('#btEspelho').hidden), 'com alguém de óculos, aparece o botão "Ver o que o óculos vê"');
  await P(() => document.querySelector('#btEspelho').click()); for (let i = 0; i < 6; i++) { await C(() => __vr.desenhar(6, 16)); await espera(140); await P(() => SIM.cena.desenhar(20, 16)); }
  const poseC = await C(() => { const v = new THREE.Vector3(); __vr.cabeca.getWorldPosition(v); return v.toArray(); }), poseP = await P(() => SIM.cena.camPose().p);
  ok(await P(() => SIM.cena.espelhando() && !document.querySelector('#espBarra').hidden) && Math.hypot(poseC[0] - poseP[0], poseC[1] - poseP[1], poseC[2] - poseP[2]) < 0.05, 'espelho ligado: a câmera da tela do PC vai para a cabeça de quem está de óculos', { poseC, poseP });
  // o celular pausado para de mandar pose e em 3 s some do espelho: empurra quadros nele logo antes de ler a faixa
  let faixa = ''; for (let i = 0; i < 8 && !/De frente/.test(faixa); i++) { await C(() => __vr.desenhar(6, 16)); await espera(260); faixa = await P(() => document.querySelector('#espTxt').textContent); }
  ok(/De frente para a bancada/.test(faixa) && /olhar/.test(faixa), 'a faixa do espelho diz o ponto de observação e o comando', faixa);
  await fotoPc('espelho.jpg');
  await P(() => document.querySelector('[data-vista=geral]').click()); await P(() => SIM.cena.desenhar(5, 16));
  ok(await P(() => !SIM.cena.espelhando() && document.querySelector('#espBarra').hidden), 'escolher uma vista na tela do PC sai do espelho');
  // Exibir: ocultar e reexibir o que fica sobre a cena
  await P(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', code: 'KeyP', bubbles: true }))); await espera(150);
  const oc1 = await P(() => [getComputedStyle(document.querySelector('#vistas')).display, getComputedStyle(document.querySelector('#ferr')).display, document.querySelector('#btExibir').textContent]);
  await P(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', code: 'KeyP', bubbles: true }))); await espera(150);
  const oc2 = await P(() => [getComputedStyle(document.querySelector('#vistas')).display, getComputedStyle(document.querySelector('#ferr')).display, document.querySelector('#btExibir').textContent]);
  ok(oc1[0] === 'none' && oc1[1] === 'none' && /Exibir \(\d+\)/.test(oc1[2]) && oc2[0] !== 'none' && oc2[1] !== 'none' && oc2[2] === 'Exibir', 'tecla P limpa o que fica sobre a cena (o botão Exibir conta) e P de novo traz tudo de volta', [oc1, oc2]);

  // ------------------------------------------------------------------ comando pelo controle e giroscópio (página aberta de novo)
  console.log('\nComando pelo controle Bluetooth e giroscópio (emulados)');
  await C(() => __vr.sair()); await abreCel('controle');
  await C(async () => { await __vr.entrar('vr'); __vr.parar(true); __vr.irPonto(0, true); __vr.desenhar(110, 16); });
  ok((await E()).comando === 'controle', 'a página abre com o comando "pelo controle" que veio no endereço');
  r = await mira('S1', 'btn', 150);
  ok(r.alvo === 'btn:S1' && r.preso === '' && await C(() => __vr.banc.comp('S1').st.ap === false), 'com o controle escolhido, só olhar não aciona nada', r);
  const pad = (bot, eixos) => C(([bot, eixos]) => { window.__pads = [{ id: 'controle de teste', index: 0, axes: eixos || [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: (bot || []).includes(i), value: (bot || []).includes(i) ? 1 : 0 })) }]; }, [bot, eixos]);
  await pad([0]); await C(() => __vr.desenhar(8, 16));
  ok(await C(() => __vr.banc.comp('S1').st.ap === true) && (await E()).preso === 'btn:S1', 'botão A do controle aperta o que está na mira (S1) e segura');
  await pad([]); await C(() => __vr.desenhar(4, 16));
  ok(await C(() => __vr.banc.comp('S1').st.ap === false), 'soltar o botão A solta o S1');
  await C(() => { __vr.irPonto(0, true); __vr.mirarEm(0, 1.6, 0); __vr.desenhar(3, 16); }); const z0 = await C(() => __vr.rig.position.z);
  await pad([], [0, -1, 0, 0]); await C(() => __vr.desenhar(240, 16)); await pad([]); const pos1 = await C(() => ({ x: __vr.rig.position.x, z: __vr.rig.position.z, banc: __vr.cena.salaArea().banc }));
  ok(pos1.z < z0 - 0.3 && pos1.z >= pos1.banc.z1 - 1e-6, 'o joystick anda para a frente e para na borda da bancada (não atravessa)', pos1);
  await pad([1]); await C(() => __vr.desenhar(3, 16)); await pad([]); await C(() => __vr.desenhar(3, 16));
  ok((await E()).pontoAt === 1, 'botão B troca de ponto de observação');
  await pad([2]); await C(() => __vr.desenhar(3, 16)); await pad([]); await C(() => __vr.desenhar(60, 16));
  ok((await E()).motor.on, 'botão C abre o motor'); await pad([2]); await C(() => __vr.desenhar(3, 16)); await pad([]); await C(() => __vr.desenhar(90, 16));
  // giroscópio: celular deitado diante do rosto; guinada de 30° tem de girar a cabeça 30°
  await C(() => { __vr.giroFixo(90); window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: -90 })); __vr.desenhar(40, 16); }); const y0 = await C(() => __vr.olhar());
  await C(() => { window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 30, beta: 0, gamma: -90 })); __vr.desenhar(60, 16); }); const y1 = await C(() => __vr.olhar());
  let dy = (y1.yaw - y0.yaw) * 180 / Math.PI; while (dy > 180) dy -= 360; while (dy < -180) dy += 360;
  ok((await E()).temGiro && perto(Math.abs(dy), 30, 1.5) && Math.abs(y1.pitch) < 0.05, 'giroscópio: girar o celular 30° gira a cabeça 30° na cena, sem inclinar', { dy, pitch: y1.pitch });

  // ------------------------------------------------------------------ sair
  console.log('\nSair');
  await C(() => __vr.sair()); await cel.close();
  ok(await noPc(() => /Nenhum celular/.test((SIM.vrSala().oculos === 0 ? 'Nenhum celular' : '')), null, 6000), 'o celular fechou: a tela do PC volta a contar zero óculos nesta bancada');
  const fim = await P(() => ({ motor: SIM.cena.motor.estado().on, esp: SIM.cena.espelhando() })); ok(!fim.motor && !fim.esp, 'a tela do PC fica como estava: motor montado e câmera normal', fim);

  await nav.close();
  console.log(`\n${n} verificações, ${falhas} falha(s)${errosPagina ? `, ${errosPagina} ERRO(S) DE PÁGINA` : ', nenhum erro de página'}`);
  process.exit(falhas || errosPagina ? 1 : 0);
})().catch((e) => { console.error('O teste parou:', e); process.exit(1); });
