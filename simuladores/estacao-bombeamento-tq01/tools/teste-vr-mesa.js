// Teste da MESA DE COMANDOS do óculos (núcleo vr-nucleo/): o inversor CFW500 e o painel operados de dentro da realidade virtual.
// A tela do PC e dois "celulares" (um comandado pelo PC, outro pelo olhar) rodam no Chrome; o simulador sobe sozinho.
// Uso: node tools/teste-vr-mesa.js [pasta das fotos] [porta]        (precisa do Playwright e do Chrome)
// O que ele NÃO prova: o óculos de verdade, o Safari do iPhone, o Wi-Fi da sala, o Windows.
const { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const RAIZ = path.join(__dirname, '..'), FOTOS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'vrmesa-')), PORTA = Number(process.argv[3] || 3958); fs.mkdirSync(FOTOS, { recursive: true });
const HTTP = `http://127.0.0.1:${PORTA}`, HTTPS = `https://127.0.0.1:${PORTA + 5000}`;
let n = 0, f = 0; const ok = (c, t) => { n++; if (!c) f++; console.log((c ? '  ok    ' : '  FALHA ') + t); };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) { /* a página ainda está carregando */ } await espera(120); } return false; };
const estado = async () => (await fetch(HTTP + '/api/estado')).json();
const acao = async (d) => { const r = await fetch(HTTP + '/api/vr/acao', { method: 'POST', body: JSON.stringify(d) }); return { cod: r.status, ...(await r.json()) }; };
// só no teste: um gancho para apontar a cabeça (o pacote não tem gancho nenhum)
const GANCHO = `
window.__mira = { nucleo, mesa: nucleo.mesa,
  est: () => { const e = nucleo.mesa.estado(), P = e.M && e.M.paginas[e.pag]; return { pag: e.pag, foco: e.foco, aberta: e.aberta, aba: e.aba, seg: e.seg, rede: e.rede, aviso: e.aviso, ok: e.M ? e.M.ok : null, paginas: e.M ? e.M.paginas.map((p) => p.nome) : null, lcd: P && P.lcd, visor: P && P.visor, itens: P ? P.itens : [], ids: nucleo.mesa.lista() }; },
  em(p) { cabeca.getWorldPosition(headPos); const dx = p.x - headPos.x, dy = p.y - headPos.y, dz = p.z - headPos.z; olharYaw = Math.atan2(-dx, -dz) - rig.rotation.y; olharPitch = Math.atan2(dy, Math.hypot(dx, dz)); },
  no(id) { const c = nucleo.mesa.centro(id); if (c) this.em(c); return !!c; },
  naAba() { olharPitch = -44 * Math.PI / 180; },
  frente() { olharPitch = 0; }, cima() { olharPitch = 0.6; },   /* cima: fora da mesa E fora dos alvos da cena */ lado(a) { olharYaw += a; olharPitch = 0; },
  alvos: () => agir.alvos.map((a) => a.id), corpo: () => rig.rotation.y };`;

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PORTA), PORT: String(PORTA), SIM_SEM_GRAVAR: '1', HUB: '1', OPEN_BROWSER: '0', SIM_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'vrmesa-d-')) }, stdio: 'ignore' });
  const b = await pw.chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  const foto = (p, nome) => p.screenshot({ path: path.join(FOTOS, nome + '.jpg'), type: 'jpeg', quality: 90 });
  try {
    await ate(() => fetch(HTTP).then((r) => r.ok), 15000);
    const celular = async (comando, tam = { width: 760, height: 360 }) => {
      const c = await b.newContext({ viewport: { width: 390, height: 780 }, userAgent: IPHONE, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true, deviceScaleFactor: 2 }), p = await c.newPage(); p.setDefaultTimeout(120000);
      p.erros = []; p.acoes = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('request', (r) => { if (/vr\/acao/.test(r.url())) p.acoes.push({ t: Date.now(), ...JSON.parse(r.postData()) }); });
      await p.route('**/js/vr.js', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()) + GANCHO }); });
      await p.goto(`${HTTPS}/vr.html?comando=${comando}`); await p.waitForFunction(() => !document.querySelector('#btMono').disabled);
      p.entra = async (bt = '#btMono') => { await p.setViewportSize(tam); await p.click(bt); await p.waitForFunction(() => window.__mira && document.querySelector('#preparo').hidden); await espera(1500); };
      p.m = () => p.evaluate(() => window.__mira.est()); p.no = (id) => p.evaluate((i) => window.__mira.no(i), id);
      return p;
    };
    const telaPC = async (ctx) => { const pc = await ctx.newPage(); pc.setDefaultTimeout(120000); pc.erros = []; pc.on('pageerror', (e) => pc.erros.push(e.message)); await pc.goto(HTTP); await pc.waitForFunction(() => document.querySelector('#inversor .tc[data-k=up]') && document.querySelector('#doorHost .pb.mush')); return pc; };
    const apertada = (pc, k) => pc.evaluate((k) => document.querySelector(`#inversor .tc[data-k=${k}]`).classList.contains('apertada'), k);
    const hmi = async () => (await estado()).inv.hmi;

    console.log('1. A tela do PC publica a mesa; o óculos recebe');
    const cp = await b.newContext({ viewport: { width: 1440, height: 860 } }), pc = await telaPC(cp);
    let p = await celular('pc');
    ok(await ate(async () => { const m = await p.evaluate(() => window.__mira.est()); return m.paginas && m.paginas.length === 2; }, 15000), 'a mesa chega ao celular com duas páginas: ' + (await p.m()).paginas);
    let m = await p.m(); ok(/Inversor CFW500/.test(m.paginas[0]) && m.paginas[1] === 'Painel' && m.ok === true, 'páginas "Inversor CFW500" e "Painel", comandos ligados');
    ok(m.itens.length === 9 && m.itens.every((i) => i.tipo === 'segura') && ['back', 'up', 'down', 'enter', 'giro', 'locrem', 'jog', 'stop', 'start'].every((k) => m.itens.some((i) => i.id === k)), 'as 9 teclas do inversor, todas de segurar');
    await ate(async () => (await hmi()).ligado && !(await hmi()).boot, 15000); await ate(async () => (await p.m()).lcd.pri === (await hmi()).principal);
    m = await p.m(); const h0 = await hmi(); ok(m.lcd && m.lcd.pri === h0.principal && m.lcd.sec === h0.secundario && ['LOC', 'REM', 'RUN', 'CONF', 'SUB'].every((s) => m.lcd.selos.some((x) => x[0] === s)), `o display da mesa é o do inversor: "${m.lcd.pri}" / "${m.lcd.sec}" ${m.lcd.un}, com LOC, REM, RUN, CONF e SUB`);

    console.log('2. Pelo PC: tecla C abre a mesa; só o clique aciona');
    await pc.click('#btVR'); await pc.check('input[name=vrComando][value=pc]'); await pc.click('#vrPC'); await p.entra();
    ok(await ate(async () => p.evaluate(() => window.__mira.nucleo.soNoClique())), 'o óculos está no modo pelo PC'); ok(!(await p.m()).aberta, 'a mesa começa fechada: nada por cima da cena');
    await pc.keyboard.press('c'); ok(await ate(async () => (await p.m()).aberta), 'tecla C no PC abre a mesa'); await espera(1200); await foto(p, 'mesa-inversor-um-olho');
    ok(await ate(async () => (await p.m()).ids.includes('enter')) && (await p.m()).ids.includes('#x'), 'a mesa mostra as teclas e o botão Fechar');
    await p.no('enter'); ok(await ate(async () => (await p.m()).foco === 'enter'), 'apontar a cabeça para MENU/ENTER põe a tecla na mira'); const a0 = p.acoes.length; await espera(3000);
    ok(p.acoes.length === a0 && (await hmi()).nivel === 'monitor', 'só olhar (3 s) não aciona nada: no modo pelo PC quem aciona é o clique');
    await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).nivel === 'menu'), 'Espaço aperta MENU/ENTER: o inversor sai da monitoração e entra no menu');
    ok(await ate(async () => !(await apertada(pc, 'enter'))), 'um toque rápido é um pulso: a tecla solta sozinha');
    await espera(400); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).nivel === 'lista'), 'ENTER de novo entra na lista de parâmetros'); const par0 = (await hmi()).principal;
    await p.no('up'); await ate(async () => (await p.m()).foco === 'up'); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).principal !== par0), `▲ muda de parâmetro: ${par0} → ${(await hmi()).principal}`);
    await p.no('down'); await ate(async () => (await p.m()).foco === 'down'); await espera(300); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).principal === par0), `▼ volta para ${par0}`);
    await p.no('enter'); await ate(async () => (await p.m()).foco === 'enter'); await espera(300); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).nivel === 'edicao'), 'ENTER entra no parâmetro: o valor fica em edição'); const v0 = (await hmi()).principal;
    await p.no('up'); await ate(async () => (await p.m()).foco === 'up'); await espera(300); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).principal !== v0), `▲ muda o valor: ${v0} → ${(await hmi()).principal}`);
    ok(await ate(async () => (await p.m()).lcd.pri === (await hmi()).principal), 'e o display dentro do óculos acompanha: ' + (await p.m()).lcd.pri); await espera(600); await foto(p, 'mesa-inversor-editando');
    ok(await pc.evaluate(() => document.querySelector('#vrFundo').hidden), 'nada disso abriu janela na tela do PC');

    console.log('3. Botão de segurar');
    await pc.keyboard.down('Space'); ok(await ate(() => apertada(pc, 'up')), 'Espaço apertado: a tecla ▲ fica apertada na tela do PC'); const v1 = (await hmi()).principal;
    ok(await ate(async () => (await hmi()).principal !== v1, 6000), 'segurando, o inversor repete sozinho: o valor continua mudando'); ok(await ate(async () => (await p.m()).seg === 'up', 3000), 'a mesa mostra a tecla apertada');
    await p.no('back'); ok(await ate(async () => !(await apertada(pc, 'up'))), 'tirou a mira com o Espaço ainda apertado: a tecla solta'); await pc.keyboard.up('Space'); await espera(500);
    await p.no('down'); await ate(async () => (await p.m()).foco === 'down'); await pc.keyboard.down('Space'); ok(await ate(() => apertada(pc, 'down')), 'segurando ▼…');
    await p.context().setOffline(true); ok(await ate(async () => !(await apertada(pc, 'down')), 6000), '…a rede do celular caiu: a tecla solta sozinha em cerca de 1 s'); await pc.keyboard.up('Space');
    await p.context().setOffline(false); ok(await ate(async () => (await p.m()).rede && (await p.m()).paginas, 20000), 'a rede voltou: a mesa volta a receber');
    await p.no('back'); await ate(async () => (await p.m()).foco === 'back'); await espera(300); await pc.keyboard.press('Space'); await espera(700); await pc.keyboard.press('Space'); await espera(700); await pc.keyboard.press('Space'); ok(await ate(async () => (await hmi()).nivel === 'monitor'), 'BACK/ESC volta até a monitoração');

    console.log('4. Mesa e cena');
    await pc.keyboard.press('c'); ok(await ate(async () => !(await p.m()).aberta), 'C de novo fecha a mesa'); await espera(900); await foto(p, 'mesa-fechada');
    await pc.keyboard.press('c'); await ate(async () => (await p.m()).aberta); await p.evaluate(() => window.__mira.lado(2)); await espera(600); await pc.keyboard.press('c'); await espera(600);
    ok((await p.m()).aberta && await ate(async () => { await p.no('enter'); await espera(200); return (await p.m()).foco === 'enter'; }), 'a pessoa virou para longe da mesa: C traz a mesa para a frente em vez de fechar');
    await p.evaluate(() => window.__mira.frente()); await espera(400); ok(!(await p.m()).foco && !(await p.evaluate(() => window.__mira.nucleo.naMesa())), 'olhando para a frente a mira está fora da mesa: a cena à frente fica livre');
    await pc.keyboard.press('Enter'); await ate(async () => (await p.evaluate(() => window.__mira.alvos())).length > 0, 9000); await espera(1500); if ((await p.m()).aberta) { await pc.keyboard.press('c'); await ate(async () => !(await p.m()).aberta, 4000); } await espera(500); if (!(await p.m()).aberta) { await pc.keyboard.press('c'); await ate(async () => (await p.m()).aberta, 6000); } await espera(800);
    ok(await ate(async () => { await p.no('enter'); await espera(300); return (await p.evaluate(() => window.__mira.alvos())).length === 0; }, 8000), 'no painel de operação, com a mira na mesa: os alvos da cena que ficam atrás não contam');
    await p.evaluate(() => window.__mira.frente()); ok(await ate(async () => (await p.evaluate(() => window.__mira.alvos())).length > 0), 'mira fora da mesa: os alvos do painel voltam');
    // página Painel pelo PC
    await p.no('#p1'); await ate(async () => (await p.m()).foco === '#p1'); await pc.keyboard.press('Space'); ok(await ate(async () => (await p.m()).pag === 1 && (await p.m()).ids.includes('S0')), 'clicar na aba "Painel" troca de página'); await espera(900); await foto(p, 'mesa-painel-um-olho');
    m = await p.m(); ok(['S1', 'S2', 'S3', 'S0', 'S4', 'Q1'].every((k) => m.itens.some((i) => i.id === k)) && ['vel', 'sp', 'hv'].every((k) => m.itens.some((i) => i.id === k && i.tipo === 'num')), 'Painel: S1, S2, S3, S0, S4, Q1 e os três ajustes (velocidade, setpoint, HV-01)');
    const clicaEm = async (id) => { await p.no(id); await ate(async () => (await p.m()).foco === id); await espera(250); await pc.keyboard.press('Space'); };
    await clicaEm('S0'); ok(await ate(async () => (await estado()).quadro.S0 === true), 'S0: a emergência trava'); ok(await ate(async () => (await p.m()).itens.find((i) => i.id === 'S0').on === true && /TRAVADA/.test((await p.m()).itens.find((i) => i.id === 'S0').val)), 'e a mesa mostra "TRAVADA"');
    await espera(500); await clicaEm('S0'); ok(await ate(async () => (await estado()).quadro.S0 === false), 'S0 de novo: destrava');
    const s4 = (await estado()).quadro.S4; await clicaEm('S4'); ok(await ate(async () => (await estado()).quadro.S4 !== s4), `S4: o seletor muda de ${s4} para ${(await estado()).quadro.S4}`); await espera(400); await clicaEm('S4'); await ate(async () => (await estado()).quadro.S4 === s4);
    await clicaEm('Q1'); ok(await ate(async () => (await estado()).quadro.q1 === false), 'Q1: o disjuntor desliga'); await clicaEm('#p0'); ok(await ate(async () => (await p.m()).pag === 0 && (await p.m()).lcd && (await p.m()).lcd.apagado === true), 'e o display do inversor apaga na mesa'); await clicaEm('#p1'); await ate(async () => (await p.m()).pag === 1); await clicaEm('Q1'); ok(await ate(async () => (await estado()).quadro.q1 === true), 'Q1 de novo: religa');
    const vel = (await estado()).ihm.vel; await clicaEm('vel+'); ok(await ate(async () => (await estado()).ihm.vel === Math.min(100, Math.round((vel + 10) / 10) * 10)), `velocidade da IHM +: ${vel} → ${(await estado()).ihm.vel} % (digitado no teclado da IHM da tela)`);
    const sp = (await estado()).ihm.sp; await clicaEm('sp-'); ok(await ate(async () => Math.abs((await estado()).ihm.sp - (sp - 0.1)) < 0.001), `setpoint da IHM −: ${sp} → ${(await estado()).ihm.sp} m`); ok(await pc.evaluate(() => document.querySelector('#ihmKeypad').hidden), 'o teclado da IHM fechou sozinho');
    const hv = (await estado()).cons; await clicaEm('hv+'); ok(await ate(async () => Math.abs((await estado()).cons - Math.min(1, Math.round((hv + 0.2) * 5) / 5)) < 0.001), `HV-01 +: ${Math.round(hv * 100)} → ${Math.round((await estado()).cons * 100)} %`);
    await p.no('S1'); await ate(async () => (await p.m()).foco === 'S1'); await pc.keyboard.down('Space'); ok(await ate(async () => (await estado()).di[0] === true), 'S1 segurado: a entrada ED00 do CLP liga'); await pc.keyboard.up('Space'); ok(await ate(async () => (await estado()).di[0] === false), 'soltou: desliga');
    await clicaEm('#x'); ok(await ate(async () => !(await p.m()).aberta), 'clicar em "Fechar" fecha a mesa'); ok(!p.erros.length && !pc.erros.length, 'sem erro de página ' + p.erros + pc.erros);

    console.log('5. Com os dois olhos');
    await p.evaluate(() => document.querySelector('#btSair').click()); await espera(800); await p.entra('#btEntrar'); await pc.keyboard.press('c'); await ate(async () => (await p.m()).aberta); await espera(1500); await p.evaluate(() => { window.__mira.frente(); }); await espera(800); await foto(p, 'mesa-dois-olhos-olhando-a-frente');
    const alvo2 = (await p.m()).ids.find((i) => i[0] !== '#'); const fo = await ate(async () => { await p.no(alvo2); await espera(300); return (await p.m()).foco === alvo2; }, 9000); await foto(p, 'mesa-dois-olhos'); ok(fo, 'com os dois olhos a mira acha a tecla do mesmo jeito'); await pc.keyboard.press('c'); await p.context().close();

    console.log('6. Pelo olhar: 0,9 s olhando aciona');
    await pc.evaluate(() => document.querySelector('.pc-parar').click()); p = await celular('olhar'); await p.entra(); await ate(async () => (await p.m()).paginas);
    ok(!(await p.m()).aba && !(await p.m()).aberta, 'olhando para a frente não há aba nem mesa por cima da cena');
    await p.evaluate(() => window.__mira.naAba()); let t0 = Date.now(); ok(await ate(async () => (await p.m()).aba, 4000), 'baixar um pouco o olhar mostra a aba "Comandos"'); await foto(p, 'aba-comandos');
    ok(await ate(async () => (await p.m()).aberta, 9000), `ficar olhando a aba abre a mesa (${((Date.now() - t0) / 1000).toFixed(1)} s)`); ok(Date.now() - t0 > 850, 'não antes de 0,9 s'); await espera(1500); const a1 = p.acoes.length;
    ok(p.acoes.length === a1 && (await hmi()).nivel === 'monitor', 'o botão que já estava na mira quando a mesa abriu não é acionado');
    await p.no('enter'); t0 = Date.now(); ok(await ate(() => p.acoes.length > a1, 9000) && p.acoes[a1].id === 'enter' && p.acoes[a1].f === 's', 'olhar MENU/ENTER aciona a tecla'); const dt = p.acoes[a1].t - t0; ok(dt > 850, `depois de 0,9 s de olhar (${(dt / 1000).toFixed(2)} s nesta máquina)`);
    ok(await ate(async () => (await hmi()).nivel === 'menu'), 'o inversor entrou no menu'); ok(await ate(() => apertada(pc, 'enter')), 'enquanto o olhar fica, a tecla fica apertada'); await p.no('back'); ok(await ate(async () => !(await apertada(pc, 'enter'))), 'tirou o olhar: soltou');
    ok(await ate(async () => (await hmi()).nivel === 'monitor', 9000), 'e olhar BACK/ESC volta à monitoração'); await p.evaluate(() => window.__mira.cima()); await espera(500);
    await p.no('#p1'); ok(await ate(async () => (await p.m()).pag === 1, 9000), 'olhar a aba "Painel" troca de página'); await ate(async () => (await p.m()).ids.includes('hv+'));
    const c0 = (await estado()).cons; await p.no('hv-'); ok(await ate(async () => (await estado()).cons < c0 - 0.05, 9000), `olhar o "−" da HV-01 fecha a válvula: ${Math.round(c0 * 100)} → ${Math.round((await estado()).cons * 100)} %`); const c1 = (await estado()).cons; ok(await ate(async () => (await estado()).cons < c1 - 0.05, 9000), 'continuar olhando repete'); await p.evaluate(() => window.__mira.cima()); await espera(400);
    await p.no('S0'); ok(await ate(async () => (await estado()).quadro.S0 === true, 9000), 'olhar a emergência S0 trava'); await espera(3000); ok((await estado()).quadro.S0 === true, 'continuar olhando 3 s não aciona de novo (só depois de tirar o olhar)');
    await p.evaluate(() => window.__mira.cima()); await espera(500); await p.no('S0'); ok(await ate(async () => (await estado()).quadro.S0 === false, 9000), 'tirar o olhar e voltar: destrava'); await foto(p, 'mesa-painel-olhar');

    console.log('7. A caixa "O que o óculos pode fazer"');
    await pc.click('#btVR'); await pc.uncheck('#vrInterage'); ok(await ate(async () => (await p.m()).ok === false && /desligados na tela do PC/.test((await p.m()).aviso)), 'desmarcar a caixa desliga a mesa: ' + (await p.m()).aviso); await espera(700); await foto(p, 'mesa-desligada');
    let r = await acao({ id: 'S0', f: 't' }); ok(r.cod === 403 && (await estado()).quadro.S0 === false, 'e o servidor recusa o comando, mesmo pedido direto: ' + r.erro);
    await pc.check('#vrInterage'); ok(await ate(async () => (await p.m()).ok === true && (await p.m()).ids.includes('S0')), 'marcar de novo religa'); await pc.click('#vrFechar');
    r = await acao({ id: 'falha.inversor', f: 't' }); ok(r.cod === 403, 'o que não está na mesa é recusado (lista fechada): ' + r.erro); r = await acao({ id: 'S0', f: 'q' }); ok(r.cod === 400, 'pedido malformado é recusado');
    r = await fetch(HTTP + '/api/vr/comando', { method: 'POST', body: JSON.stringify({ tipo: 'nivel', h: 3 }) }); ok(r.status === 403, 'a lista fechada dos alvos da cena (/api/vr/comando) continua valendo');

    console.log('8. O simulador aberto em duas abas');
    await p.evaluate(() => window.__mira.cima()); await espera(600);   // o olhar sai da mesa: daqui em diante os comandos vêm só do teste
    const pc2 = await telaPC(cp); const quem = []; pc2.on('console', (c) => { if (c.text() === 'EXEC2') quem.push(2); }); await pc2.evaluate(() => document.querySelector('#doorHost .pb.mush').addEventListener('click', () => console.log('EXEC2'))); await espera(1500); ok(await ate(async () => (await p.m()).ok === true && (await p.m()).paginas.length === 2), 'com a segunda aba aberta a mesa continua no óculos');
    ok((await estado()).quadro.S0 === false, 'a emergência começa solta (religar a mesa com o olhar parado nela não acionou nada)'); r = await acao({ id: 'S0', f: 't' }); ok(r.ok && await ate(async () => (await estado()).quadro.S0 === true), 'um comando do óculos…'); await espera(1200); ok((await estado()).quadro.S0 === true, '…é executado uma vez só (se as duas abas executassem, a emergência travaria e destravaria)');
    
    ok(quem.length === 1, 'quem executou foi a última aba aberta'); await pc.bringToFront(); await pc.click('h1'); await espera(1200); r = await acao({ id: 'S0', f: 't' }); ok(r.ok && await ate(async () => (await estado()).quadro.S0 === false), 'cliquei na primeira aba: ela passa a executar (uma vez só)'); await espera(1000); ok((await estado()).quadro.S0 === false, 'e continua uma vez só');
    await pc.close(); ok(await ate(async () => { const x = await acao({ id: 'S0', f: 't' }); await espera(600); return x.ok && (await estado()).quadro.S0 === true; }, 9000), 'fechei a aba que executava: a outra assume');
    await acao({ id: 'S0', f: 't' }); await ate(async () => (await estado()).quadro.S0 === false);
    await pc2.close(); ok(await ate(async () => (await p.m()).paginas === null && /Abra o simulador/.test((await p.m()).aviso)), 'fechei a tela do PC: o óculos avisa "' + (await p.m()).aviso + '"');
    r = await acao({ id: 'S0', f: 't' }); ok(r.cod === 409, 'e o comando é recusado: ' + r.erro);
    ok(!p.erros.length && !pc.erros.length && !pc2.erros.length, 'sem erro de página ' + p.erros + pc.erros + pc2.erros);
  } catch (e) { f++; console.log('  FALHA  parou: ' + e.message.slice(0, 600)); }
  await b.close(); srv.kill(); console.log(`\n${n} verificações, ${f} falha(s). Fotos em ${FOTOS}`); process.exit(f ? 1 : 0);
})();
