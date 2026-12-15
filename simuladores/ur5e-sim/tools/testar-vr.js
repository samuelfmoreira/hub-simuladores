// Teste de rede da realidade virtual (só Node, sem navegador): a porta HTTPS, o certificado, o celular que só observa e o espelho do óculos.
//
// Antes: suba o simulador (node server.js) e deixe de pé, com a célula parada. Feche a página vr.html em outros aparelhos (o teste conta os celulares).
// Uso:   node tools/testar-vr.js [porta da tela, padrão 3010] [porta da realidade virtual, padrão tela + 5000]
//
// O "celular" do teste é um cliente socket.io que entra por HTTPS com vr=1, como a página vr.html faz.
'use strict';
const http = require('http'), https = require('https');
const { io } = require('socket.io-client');
const PORTA = Number(process.argv[2]) || 3010, PORTA_VR = Number(process.argv[3]) || PORTA + 5000;
let falhas = 0, feitas = 0;
const ok = (c, m, extra) => { feitas++; console.log(`  ${c ? '✓' : '✗ FALHA'} ${m}${extra ? '  — ' + extra : ''}`); if (!c) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pede = (mod, op, corpo) => new Promise((res, rej) => {
  const r = mod.request(Object.assign({ host: '127.0.0.1', rejectUnauthorized: false }, op), (resp) => {
    const cert = resp.socket.getPeerCertificate ? resp.socket.getPeerCertificate() : null;       // lido no começo da resposta: no fim o soquete pode já ter fechado
    let t = ''; resp.on('data', (c) => { t += c; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (_) { /* não é JSON */ } res({ cod: resp.statusCode, tipo: resp.headers['content-type'] || '', txt: t, j, cert }); });
  });
  r.on('error', rej); r.setTimeout(8000, () => r.destroy(new Error('tempo esgotado')));
  if (corpo !== undefined) { r.setHeader('Content-Type', 'application/json'); r.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo)); } else r.end();
});
const apiVr = () => pede(http, { port: PORTA, path: '/api/vr' }).then((r) => r.j);
const pose = (d) => pede(https, { port: PORTA_VR, path: '/api/vr/pose', method: 'POST' }, d);
const retrato = (e) => JSON.stringify([e.modoRobo, e.modoSeg, e.programa.estado, e.programa.nome, e.q.map((v) => v.toFixed(4)), e.slider, e.salvaguarda, e.emergenciaPendant, e.celula.processo, e.celula.produzidas, e.remoto]);

(async () => {
  console.log(`\nRealidade virtual pela rede: tela em http://127.0.0.1:${PORTA}, celular em https://127.0.0.1:${PORTA_VR}\n`);
  // 1 ----------------------------------------------------------------------------------------------------
  console.log('1) O que a janela do QR Code pergunta ao simulador');
  const v0 = await apiVr();
  ok(v0 && v0.ok && v0.porta === PORTA_VR && v0.portaTela === PORTA && Array.isArray(v0.ips), '/api/vr informa a porta HTTPS da realidade virtual e os endereços deste PC', v0 ? `porta ${v0.porta}, endereços: ${v0.ips.map((x) => x.ip).join(', ') || 'nenhum'}` : 'sem resposta');
  ok(v0 && v0.conectados === 0 && v0.emVR === 0, 'nenhum celular ligado antes de o teste começar', v0 ? `ligados ${v0.conectados}, de óculos ${v0.emVR}` : '');

  // 2 ----------------------------------------------------------------------------------------------------
  console.log('2) A página do celular sai por HTTPS, com o certificado próprio');
  const pag = await pede(https, { port: PORTA_VR, path: '/vr.html' });
  const c = pag.cert || {}, alt = String(c.subjectaltname || ''), agora = Date.now();
  ok(pag.cod === 200 && /text\/html/.test(pag.tipo) && /id="btEntrar"/.test(pag.txt), 'vr.html é servida pela porta HTTPS');
  ok(/127\.0\.0\.1/.test(alt) && (v0.ips || []).every((x) => alt.includes(x.ip)), 'o certificado vale para 127.0.0.1 e para os endereços deste PC', alt);
  ok(new Date(c.valid_from).getTime() <= agora && new Date(c.valid_to).getTime() > agora + 86400000, 'o certificado está dentro da validade', `até ${c.valid_to}`);
  const tudo = await Promise.all(['/', '/js/vr.js', '/js/vr-pontos.js', '/js/cena3d.js', '/api/cena', '/socket.io/socket.io.js'].map((p) => pede(https, { port: PORTA_VR, path: p })));
  ok(tudo.every((r) => r.cod === 200), 'a mesma tela e a mesma API saem também pela porta HTTPS', tudo.map((r) => r.cod).join(' '));

  // 3 ----------------------------------------------------------------------------------------------------
  console.log('3) O celular recebe o estado ao vivo e a janela conta os celulares');
  const pc = io(`http://127.0.0.1:${PORTA}`, { transports: ['websocket'] });
  const posesPc = []; let estadoPc = null; pc.on('vr', (l) => posesPc.push(l)); pc.on('estado', (e) => { estadoPc = e; });
  await new Promise((r, j) => { pc.on('connect', r); pc.on('connect_error', j); });
  const cel = io(`https://127.0.0.1:${PORTA_VR}`, { transports: ['websocket'], query: { vr: 1 }, rejectUnauthorized: false });
  let nEstados = 0, estadoCel = null; cel.on('estado', (e) => { nEstados++; estadoCel = e; });
  await new Promise((r, j) => { cel.on('connect', r); cel.on('connect_error', j); });
  await espera(1200);
  ok(nEstados >= 20 && estadoCel && Array.isArray(estadoCel.q) && estadoCel.celula, 'o celular recebe o estado do robô e da célula por wss://, umas 30 vezes por segundo', `${nEstados} estados em 1,2 s`);
  const v1 = await apiVr(); ok(v1.conectados === 1, 'a janela do PC conta 1 celular ligado', `ligados ${v1.conectados}`);

  // 4 ----------------------------------------------------------------------------------------------------
  console.log('4) Espelho do óculos: a pose da cabeça chega à tela do PC');
  const P = { id: 'teste01ab', p: [-0.45, -3.3, 0.79], q: [0.7071, 0, 0, 0.7071], fov: 84, modo: 'vr', ponto: 'Frente da célula, visão geral · alcance visível', comando: 'olhar', painel: false, menu: false, andando: false };
  const r1 = await pose(P); await espera(250);
  const ult = posesPc[posesPc.length - 1] || [];
  ok(r1.cod === 200 && ult.length === 1 && ult[0].id === P.id && Math.abs(ult[0].p[1] + 3.3) < 1e-6 && ult[0].ponto === P.ponto, 'pose válida é aceita e aparece na tela do PC (evento "vr"), com o ponto de observação', JSON.stringify(ult[0] || {}).slice(0, 110));
  const ruins = await Promise.all([pose({ id: 'x', p: [0, 0, 0], q: [0, 0, 0, 1] }), pose({ id: 'teste02cd', p: [0, 0], q: [0, 0, 0, 1] }), pose('isto não é JSON')]);
  ok(ruins.every((r) => r.cod === 400), 'pose malformada é recusada (id curto, posição incompleta, corpo que não é JSON)', ruins.map((r) => r.cod).join(' '));
  ok((await apiVr()).emVR === 1, '/api/vr conta 1 pessoa de óculos');

  // 5 ----------------------------------------------------------------------------------------------------
  console.log('5) O celular só observa: nada do que ele manda mexe no robô, no programa ou na célula');
  await espera(200); const antes = retrato(estadoPc);
  for (let k = 0; k < 20; k++) await pose(Object.assign({}, P, { p: [-0.45 + k * 0.05, -3.3, 0.79], andando: true }));
  // um celular "malicioso" tenta usar o canal de comandos da tela do PC: o servidor não dá esse canal a quem entra com vr=1
  let respostas = 0; for (const m of [{ acao: 'slider', v: 0.37 }, { acao: 'ligar' }, { acao: 'salvaguarda', ativo: true }, { acao: 'emergencia', ativo: true }, { acao: 'play' }, { acao: 'processo', id: 'cola', modo: 'solucao' }, { acao: 'ajusteRapido' }]) cel.emit('cmd', m, () => { respostas++; });
  await espera(900);
  ok(retrato(estadoPc) === antes && respostas === 0, 'poses e tentativas de comando vindas do celular não mudam nada (modo, segurança, programa, juntas, velocidade, processo)', respostas ? `${respostas} comando(s) respondidos!` : 'nenhum comando foi atendido');
  // a tela do PC continua comandando normalmente (o canal de comandos não foi afetado)
  const sl0 = estadoPc.slider; const rc = await new Promise((r) => pc.emit('cmd', { acao: 'slider', v: 0.62 }, r)); await espera(200); const sl1 = estadoPc.slider;
  await new Promise((r) => pc.emit('cmd', { acao: 'slider', v: sl0 }, r)); await espera(200);
  ok(rc && rc.ok && Math.abs(sl1 - 0.62) < 1e-9 && Math.abs(estadoPc.slider - sl0) < 1e-9, 'a tela do PC continua comandando (velocidade mudou para 62% e voltou)');

  // 6 ----------------------------------------------------------------------------------------------------
  console.log('6) Quem sai some na hora');
  await pose({ id: P.id, fim: true }); await espera(250);
  ok((posesPc[posesPc.length - 1] || [0]).length === 0 && (await apiVr()).emVR === 0, 'ao sair da realidade virtual, a pessoa some da lista da tela do PC na hora');
  cel.close(); await espera(500);
  ok((await apiVr()).conectados === 0, 'celular que fecha a página deixa de contar');
  pc.close();

  console.log(`\n${feitas - falhas} ok, ${falhas} falha(s)\n`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('\n✗ FALHA: o teste não conseguiu rodar:', e.message, '\n  O simulador está de pé? (node server.js)'); process.exit(1); });
