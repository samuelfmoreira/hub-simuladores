'use strict';
// Teste de rede da realidade virtual da Estação TQ-01 (só Node): sobe o servidor de verdade numa porta de teste e confere
// a porta HTTPS, o certificado, o estado que o celular recebe, o espelho (poses) e o canal de comandos do óculos (lista fechada e trava).
// Uso: node tools/teste-vr-rede.js        (termina em "N verificações, 0 falha(s)")
const { spawn } = require('child_process');
const http = require('http'), https = require('https'), path = require('path');
const WebSocket = require('ws');

const RAIZ = path.join(__dirname, '..'), PORTA = 3951, PORTA_VR = PORTA + 5000;
let nOk = 0, nFalha = 0;
const ok = (cond, txt, det = '') => { if (cond) { nOk++; console.log('  ok   ' + txt); } else { nFalha++; console.log('  FALHA ' + txt + (det ? ' → ' + det : '')); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((resolve, reject) => {
    const dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const req = (seguro ? https : http).request({ host: '127.0.0.1', port: seguro ? PORTA_VR : PORTA, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (res) => {
      const cert = seguro && res.socket.getPeerCertificate ? res.socket.getPeerCertificate() : null;   // lido no começo da resposta: no fim o soquete pode já ter fechado
      let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (e) { /* não é JSON */ } resolve({ cod: res.statusCode, texto: t, j, cert }); });
    });
    req.on('error', reject); if (dados) req.write(dados); req.end();
  });
}
const estado = async () => (await pedir(false, 'GET', '/api/estado')).j;
const comando = (d) => pedir(true, 'POST', '/api/vr/comando', d);
function abrirWs(url) { return new Promise((resolve, reject) => { const w = new WebSocket(url, { rejectUnauthorized: false }); const msgs = []; w.on('message', (m) => { try { msgs.push(JSON.parse(m)); } catch (e) { /* ignora */ } }); w.on('open', () => resolve({ w, msgs })); w.on('error', reject); }); }

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: Object.assign({}, process.env, { SIM_HTTP_PORT: String(PORTA), HOST: '127.0.0.1', SIM_SEM_GRAVAR: '1', SIM_VR_PORT: '' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let saida = ''; srv.stdout.on('data', (d) => { saida += d; }); srv.stderr.on('data', (d) => { saida += d; });
  const fim = async (cod) => { try { srv.kill('SIGTERM'); } catch (e) { /* já saiu */ } await espera(600); console.log(`\n${nOk + nFalha} verificações, ${nFalha} falha(s)`); process.exit(cod ?? (nFalha ? 1 : 0)); };
  try {
    for (let i = 0; i < 60 && !/realidade virtual pronta/.test(saida); i++) await espera(200);
    if (!/realidade virtual pronta/.test(saida)) { console.log(saida); ok(false, 'o servidor subiu com a realidade virtual'); return fim(1); }

    console.log('Porta HTTPS, certificado e página do celular');
    const v0 = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v0 && v0.ok && v0.porta === PORTA_VR && v0.portaTela === PORTA && Array.isArray(v0.ips) && v0.conectados === 0, '/api/vr informa a porta HTTPS (tela + 5000), os endereços do PC e nenhum celular ligado', JSON.stringify(v0));
    const pg = await pedir(true, 'GET', '/vr.html');
    const validoAte = pg.cert && pg.cert.valid_to ? new Date(pg.cert.valid_to).getTime() : 0;
    ok(pg.cod === 200 && /Realidade virtual/.test(pg.texto) && pg.cert && /127\.0\.0\.1/.test(String(pg.cert.subjectaltname || '')) && validoAte > Date.now(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está dentro da validade)', pg.cert ? String(pg.cert.subjectaltname) : 'sem certificado');
    const glb = await pedir(true, 'GET', '/assets/motor-inducao.glb');
    ok(glb.cod === 200 && glb.texto.length > 100000, 'o motor 3D (motor-inducao.glb) é servido pela porta HTTPS');

    console.log('Estado ao vivo e contagem de celulares');
    const cel = await abrirWs(`wss://127.0.0.1:${PORTA_VR}/?vr=1`); await espera(400);
    const comEstado = cel.msgs.filter((m) => m.estado);
    ok(comEstado.length >= 3 && typeof comEstado[0].estado.h === 'number' && comEstado[0].estado.vrInterage === true, 'o celular recebe o estado ao vivo por wss:// (com vrInterage)', `${comEstado.length} mensagens`);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'a janela do QR Code conta 1 celular ligado');
    const antes = await estado();
    cel.w.send(JSON.stringify({ tipo: 'cogumelo', acionado: true })); cel.w.send(JSON.stringify({ tipo: 'cons', valor: 0 })); cel.w.send(JSON.stringify({ tipo: 'set_vr', interage: false })); await espera(400);
    const depoisWs = await estado();
    ok(depoisWs.quadro.S0 === antes.quadro.S0 && depoisWs.cons === antes.cons && depoisWs.vrInterage === true, 'o que um celular de óculos manda pelo WebSocket é ignorado (ele só escuta)');

    console.log('Espelho do óculos (poses)');
    const pc = await abrirWs(`ws://127.0.0.1:${PORTA}/`); await espera(300);
    ok(pc.msgs.some((m) => Array.isArray(m.v) && m.v.length === 0) && pc.msgs.some((m) => m.logs), 'a tela do PC recebe o registro e a lista de poses (vazia) ao ligar');
    const pose = { id: 'teste01', p: [1, 1.65, 6.2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Entrada do galpão, visão geral', comando: 'olhar', painel: false, menu: false, andando: false };
    const rp = await pedir(true, 'POST', '/api/vr/pose', pose); await espera(250);
    const chegou = pc.msgs.filter((m) => Array.isArray(m.v) && m.v.length === 1).pop();
    ok(rp.cod === 200 && chegou && chegou.v[0].id === 'teste01' && chegou.v[0].ponto === pose.ponto, 'a pose enviada chega à tela do PC (mensagem v)');
    ok((await pedir(true, 'POST', '/api/vr/pose', { id: 'x', p: 'abc' })).cod === 400 && (await pedir(true, 'POST', '/api/vr/pose', '{isto não é json')).cod === 400, 'pose malformada é recusada');
    const e2 = await estado();
    ok(e2.quadro.S0 === antes.quadro.S0 && e2.quadro.S4 === antes.quadro.S4 && e2.quadro.q1 === antes.quadro.q1 && e2.cons === antes.cons && e2.ihm.vel === antes.ihm.vel && e2.ihm.sp === antes.ihm.sp, 'mandar pose não mexe em nada da estação');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(250);
    ok(pc.msgs.filter((m) => Array.isArray(m.v)).pop().v.length === 0, 'quem sai some da lista na hora');

    console.log('Comandos do óculos: lista fechada');
    let r = await comando({ tipo: 'botao', nome: 'S1' }); await espera(150); let e = await estado();
    ok(r.cod === 200 && e.quadro.S1 === true, 'botão S1 (Liga B-01): aceito e apertado'); await espera(700); e = await estado();
    ok(e.quadro.S1 === false, 'o botão de impulso é solto pelo próprio servidor (0,6 s)');
    r = await comando({ tipo: 'botao', nome: 'S2' }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S2 === true, 'botão S2 (Desliga B-01): aceito');
    r = await comando({ tipo: 'botao', nome: 'S3' }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S3 === true, 'botão S3 (Reset): aceito'); await espera(700);
    r = await comando({ tipo: 'emergencia', valor: true }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S0 === true, 'emergência S0: aciona');
    r = await comando({ tipo: 'emergencia', valor: false }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S0 === false, 'emergência S0: destrava');
    r = await comando({ tipo: 'seletor', pos: 'auto' }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S4 === 'auto', 'seletor S4: automático');
    r = await comando({ tipo: 'seletor', pos: 'manual' }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.S4 === 'manual', 'seletor S4: manual');
    r = await comando({ tipo: 'disjuntor', on: false }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.q1 === false, 'disjuntor Q1: desliga');
    r = await comando({ tipo: 'disjuntor', on: true }); await espera(120); ok(r.cod === 200 && (await estado()).quadro.q1 === true, 'disjuntor Q1: liga');
    const vel0 = (await estado()).ihm.vel; r = await comando({ tipo: 'ihm', campo: 'vel', passo: 1 }); await espera(120); e = await estado();
    ok(r.cod === 200 && e.ihm.vel === Math.min(100, Math.round((vel0 + 10) / 5) * 5), 'IHM: velocidade +10 %', `${vel0} → ${e.ihm.vel}`);
    r = await comando({ tipo: 'ihm', campo: 'vel', passo: -1 }); await espera(120); ok(r.cod === 200 && (await estado()).ihm.vel === vel0, 'IHM: velocidade −10 %');
    const sp0 = (await estado()).ihm.sp; r = await comando({ tipo: 'ihm', campo: 'sp', passo: -1 }); await espera(120); e = await estado();
    ok(r.cod === 200 && Math.abs(e.ihm.sp - (sp0 - 0.1)) < 1e-6, 'IHM: setpoint −10 cm', `${sp0} → ${e.ihm.sp}`);
    r = await comando({ tipo: 'ihm', campo: 'sp', passo: 1 }); await espera(120); ok(r.cod === 200 && Math.abs((await estado()).ihm.sp - sp0) < 1e-6, 'IHM: setpoint +10 cm');
    const c0 = (await estado()).cons; r = await comando({ tipo: 'hv', passo: -1 }); await espera(120); e = await estado();
    ok(r.cod === 200 && Math.abs(e.cons - Math.max(0, c0 - 0.2)) < 1e-6, 'HV-01: fecha 20 %', `${c0} → ${e.cons}`);
    r = await comando({ tipo: 'hv', passo: 1 }); await espera(120); ok(r.cod === 200 && Math.abs((await estado()).cons - c0) < 1e-6, 'HV-01: abre 20 %');
    for (let i = 0; i < 8; i++) await comando({ tipo: 'hv', passo: 1 }); await espera(120); ok((await estado()).cons === 1, 'HV-01 não passa de 100 %');
    for (let i = 0; i < 8; i++) await comando({ tipo: 'hv', passo: -1 }); await espera(120); ok((await estado()).cons === 0, 'HV-01 não passa de 0 %');
    await pedir(false, 'GET', '/api/estado'); for (let i = 0; i < 3; i++) await comando({ tipo: 'hv', passo: 1 });

    console.log('Comandos do óculos: o que fica de fora e a trava');
    const fora = [{ tipo: 'nivel', h: 3 }, { tipo: 'falha', nome: 'fioRompido', on: true }, { tipo: 'param', n: 100, v: 0.1 }, { tipo: 'tecla', tecla: 'I', pressionada: true }, { tipo: 'cons', valor: 0 }, { tipo: 'btn', id: 'S1', down: true }, { tipo: 'reset' }, { tipo: 'comissionar' },
      { tipo: 'botao', nome: 'S9' }, { tipo: 'botao', nome: 'constructor' }, { tipo: 'emergencia', valor: 'sim' }, { tipo: 'seletor', pos: 'remoto' }, { tipo: 'disjuntor' }, { tipo: 'ihm', campo: 'vel', passo: 50 }, { tipo: 'ihm', campo: 'nivel', passo: 1 }, { tipo: 'hv', passo: 0.5 }, {}];
    const e3 = await estado(); let recusados = 0; for (const d of fora) if ((await comando(d)).cod === 403) recusados++; await espera(150); const e4 = await estado();
    ok(recusados === fora.length, `comando fora da lista ou com valor fora do conjunto responde 403 (${fora.length} tentativas)`, `${recusados} recusados`);
    ok(Math.abs(e4.h - e3.h) < 0.02 && e4.quadro.S1 === false && e4.cons === e3.cons && e4.ihm.vel === e3.ihm.vel && e4.sensores['LT-01'].st === 'ok', 'os comandos recusados não mudaram nada (nível, falhas, consumo, IHM)');
    ok((await comando('{não é json')).cod === 403 && (await comando('x'.repeat(900)).catch(() => ({ cod: 0 }))).cod !== 200, 'pedido malformado ou grande demais é recusado');
    ok((await pedir(false, 'POST', '/api/vr/comando', { tipo: 'botao', nome: 'S1' })).cod === 200, 'a rota de comandos também responde pela porta HTTP (prévia no próprio PC)'); await espera(750);
    pc.w.send(JSON.stringify({ tipo: 'set_vr', interage: false })); await espera(200);
    const e5 = await estado(); let travados = 0; const lista = [{ tipo: 'botao', nome: 'S1' }, { tipo: 'emergencia', valor: true }, { tipo: 'seletor', pos: 'auto' }, { tipo: 'disjuntor', on: false }, { tipo: 'ihm', campo: 'vel', passo: 1 }, { tipo: 'hv', passo: -1 }];
    for (const d of lista) if ((await comando(d)).cod === 403) travados++; await espera(150); const e6 = await estado();
    ok(e5.vrInterage === false && travados === lista.length && e6.quadro.S1 === false && e6.quadro.S0 === false && e6.quadro.S4 === e5.quadro.S4 && e6.quadro.q1 === true && e6.ihm.vel === e5.ihm.vel && e6.cons === e5.cons, 'com a trava desligada na tela do PC, tudo responde 403 e nada muda');
    pc.w.send(JSON.stringify({ tipo: 'set_vr', interage: true })); await espera(200);
    ok((await estado()).vrInterage === true && (await comando({ tipo: 'seletor', pos: 'manual' })).cod === 200, 'religada, volta a valer');
    ok(/Óculos: botão Liga B-01 \(S1\) do painel\./.test(saida) && /Óculos: HV-01 em/.test(saida) && /Realidade virtual: o óculos só observa\./.test(saida), 'cada comando aceito fica no registro com o prefixo "Óculos:"');

    cel.w.close(); await espera(300);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'quando o celular sai, a contagem volta a zero');
    pc.w.close();

    console.log('Pontos de observação e guia');
    const fs = require('fs'), vrjs = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8'), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');   // a tabela é gerada do vr.js por tools/gerar-guia.py
    const pontos = [...vrjs.matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]);
    ok(pontos.length >= 5 && pontos.every((n) => guia.includes(n)), `todo ponto de observação do vr.js está no guia (${pontos.length} pontos)`, pontos.filter((n) => !guia.includes(n)).join(' | '));
    const posts = [...vrjs.matchAll(/fetch\('([^']+)', \{ method: 'POST'/g)].map((m) => m[1]).sort();
    ok(posts.length === 2 && posts[0] === 'api/vr/comando' && posts[1] === 'api/vr/pose' && !/\.send\(/.test(vrjs), 'o vr.js só tem dois envios (pose e api/vr/comando) e não escreve no WebSocket', posts.join(', '));
  } catch (e) { ok(false, 'o roteiro terminou sem erro', e && e.stack ? e.stack : String(e)); }
  return fim();
})();
