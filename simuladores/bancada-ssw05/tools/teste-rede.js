/**
 * TESTE DE REDE da realidade virtual da bancada SSW05: sobe o server.js de verdade (SIM_SEM_GRAVAR=1: nada é gravado em data/) e
 * confere, por HTTP e HTTPS, a porta do celular, o certificado, o caminho do estado (tela do PC -> servidor -> celular), a pose do
 * espelho e a LISTA FECHADA de comandos do óculos, com a trava da tela do PC. Aqui o próprio teste faz o papel da tela do PC
 * (publica o pacote da cena e o retrato) e o papel do celular. Não precisa de navegador.
 * Uso: node tools/teste-rede.js
 * Não dá para testar daqui: a recusa a um pedido que vem de OUTRO computador (o teste roda no mesmo PC do simulador).
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const IP = '127.0.0.1', PT = 3946, PV = 8946, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: IP, port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';
      resp.on('data', (d) => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert, cab: resp.headers }); });
    });
    r.on('error', rej); if (dados) r.write(dados); r.end();
  });
}
/** corrente de eventos (SSE): guarda o último dado de cada evento e a lista dos comandos "c" */
function corrente(seguro, caminho) {
  const c = { ult: {}, cmds: [], req: null };
  c.req = (seguro ? https : http).get({ host: IP, port: seguro ? PV : PT, path: caminho, rejectUnauthorized: false }, (r) => { let buf = ''; c.status = r.statusCode; r.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const bloco = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (/^event: (.+)$/m.exec(bloco) || [])[1], dt = (/^data: (.+)$/m.exec(bloco) || [])[1]; if (ev && dt) { try { const j = JSON.parse(dt); c.ult[ev] = j; if (ev === 'c') c.cmds.push(j); } catch { /* pedaço */ } } } }); });
  c.req.on('error', () => {}); return c;
}
const cmd = (d) => pedir(true, 'POST', '/api/vr/comando', d);
const FIXOS = { rev: 1, css: '', defs: '', mods: { BANCADA: '<g/>' }, ssw: '', L: {}, layout: { BANCADA: { cx: 380, cy: 85, rot: 0 } }, jackPos: { 'FONTE.L1': [800, 60] }, atuadores: { S1: 'pb', SEL1: 'selector', EMG: 'estop' } };
const RETRATO = { rev: 1, t: 1, vrInterage: true, wires: [{ id: 'w1', a: 'FONTE.L1', b: 'SSW.1L1', color: 'preto', bx: 0, by: 0 }], trim: {}, dip: [], resetBtn: false, act: {}, dmg: { coils: [], lamps: [] }, bench: { chaveGeral: false, disjuntor: true, dr: true, emergencia: false, on: false }, leds: {}, lamps: {}, motor: { n: 0, dir: 1, I: 0, V: 0 }, ssw: { state: 'off', ramp: 0, fault: null }, ex: 'teste', rede: '380/220' };
(async () => {
  const tinhaData = fs.existsSync(path.join(RAIZ, 'data'));
  const sobe = (env) => spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PT), SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1', ...env }, stdio: 'ignore' });
  let srv = sobe({});
  try {
    await espera(2200);
    console.log('Tela do simulador');
    const tela = await pedir(false, 'GET', '/');
    ok(tela.status === 200 && /id="btVR"/.test(tela.texto) && /id="vrFundo"/.test(tela.texto) && /id="vrInterage"[^>]*checked/.test(tela.texto) && /vendor\/qrcode-generator\/qrcode\.js/.test(tela.texto) && /tela-vr-ssw\.js/.test(tela.texto), 'a tela abre e traz o botão Realidade virtual, a janela do QR Code, a caixa "O que o óculos pode fazer" (marcada) e o gerador de QR Code do próprio pacote');
    const qr = await pedir(false, 'GET', '/vendor/qrcode-generator/qrcode.js'), tres = await pedir(false, 'GET', '/vendor/three/three.module.js'), amb = await pedir(false, 'GET', '/vendor/three-jsm/environments/RoomEnvironment.js'), ponte = await pedir(false, 'GET', '/js/tela-vr-ssw.js'), mod = await pedir(false, 'GET', '/js/tela-vr.js');
    ok(qr.status === 200 && qr.texto.length > 10000 && tres.status === 200 && tres.texto.length > 300000 && amb.status === 200 && ponte.status === 200 && mod.status === 200, 'o gerador de QR Code, o three.js e os módulos da realidade virtual saem do próprio PC (funciona sem internet)');
    ok(!tela.cab['set-cookie'] === false && fs.existsSync(path.join(RAIZ, 'data')) === tinhaData, 'a tela do aluno continua ganhando a sua sessão (cookie), e com SIM_SEM_GRAVAR=1 nada vai para o disco');

    console.log('Realidade virtual');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && /id="stAgir"/.test(pag.texto) && /importmap/.test(pag.texto) && !pag.cab['set-cookie'] && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade), e o celular não vira "aluno" (sem sessão)');
    const loc = (await pedir(false, 'GET', '/api/vr/local')).j, locCel = (await pedir(true, 'GET', '/api/vr/local')).j;
    ok(loc && loc.local === true && locCel && locCel.local === false, 'a tela aberta neste PC é reconhecida como local (é ela que publica); a página do celular, não');

    console.log('O caminho do estado: tela do PC -> servidor -> celular');
    const semFixos = await pedir(true, 'GET', '/api/vr/fixos'), semTela = await cmd({ cmd: 'act', id: 'S1', v: true });
    ok(semFixos.status === 503 && semTela.status === 503, 'antes de a tela do PC abrir: o celular fica esperando o pacote da cena (503) e nenhum comando passa (503)');
    const fCel = await pedir(true, 'POST', '/api/vr/fixos', FIXOS), eCel = await pedir(true, 'POST', '/api/vr/estado?tela=celular1', RETRATO), tCel0 = await pedir(true, 'GET', '/api/vr/tela');
    ok(fCel.status === 403 && eCel.status === 403 && tCel0.status === 403 && (await pedir(true, 'GET', '/api/vr/fixos')).status === 503, 'pela porta do celular não se publica pacote nem retrato, nem se ouvem os comandos da tela (403)');
    const f1 = await pedir(false, 'POST', '/api/vr/fixos', FIXOS), f2 = await pedir(false, 'POST', '/api/vr/fixos', { mods: 1 }), f3 = await pedir(true, 'GET', '/api/vr/fixos');
    ok(f1.status === 200 && f2.status === 400 && f3.status === 200 && f3.j.rev === 1 && f3.j.atuadores.S1 === 'pb', 'a tela do PC guarda o pacote da cena no servidor (pacote torto é recusado) e o celular o recebe');
    const pc = corrente(false, '/api/vr/tela'), cel = corrente(true, '/api/vr/eventos?vr=1'); await espera(500);
    const e1 = await pedir(false, 'POST', '/api/vr/estado?tela=teste01', RETRATO); await espera(300);
    ok(e1.status < 300 && cel.ult.e && cel.ult.e.wires.length === 1 && cel.ult.e.ex === 'teste' && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1 && pc.ult.n && pc.ult.n.celulares === 1, 'o retrato publicado pela tela chega ao celular; a janela conta 1 celular e a tela é avisada (só publica com celular ligado)');
    const e2 = await pedir(false, 'POST', '/api/vr/estado?tela=outra02', RETRATO), e3 = await pedir(false, 'POST', '/api/vr/estado?tela=teste01', '{torto');
    ok(e2.status === 409 && e3.status >= 400, 'uma segunda janela do simulador não consegue publicar por cima da primeira (409); retrato torto é recusado');
    const pose = { id: 'teste01', p: [-0.47, 1.66, 0.72], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste · motor aberto', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(400);
    ok(r1.status < 300 && Array.isArray(pc.ult.v) && pc.ult.v.some((x) => x.id === 'teste01' && / · motor aberto$/.test(x.ponto)) && r2.status >= 400 && pc.cmds.length === 0, 'a pose enviada chega à tela do PC (espelho, com a marca "motor aberto"); pose malformada é recusada; mandar pose não comanda nada');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!pc.ult.v.some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');

    console.log('O que o óculos pode fazer (lista fechada)');
    const ult = () => pc.cmds[pc.cmds.length - 1] || {};
    const a1 = await cmd({ cmd: 'act', id: 'SEL1', v: true }); await espera(150); const c1 = ult();
    const a2 = await cmd({ cmd: 'act', id: 'EMG', v: true }); await espera(150); const c2 = ult(); await cmd({ cmd: 'act', id: 'EMG', v: false });
    ok(a1.status === 200 && c1.cmd === 'act' && c1.id === 'SEL1' && c1.v === true && a2.status === 200 && c2.id === 'EMG' && c2.v === true, 'seletora e emergência do módulo: o pedido é conferido e repassado à tela do PC, que executa');
    const b1 = await cmd({ cmd: 'bancada', oq: 'chave', v: true }), b2 = await cmd({ cmd: 'bancada', oq: 'emergencia', v: true }), b3 = await cmd({ cmd: 'bancada', oq: 'rearme' }); await espera(200); const tres3 = pc.cmds.slice(-3).map((c) => c.oq + (c.v === undefined ? '' : ':' + c.v)).join(' ');
    ok(b1.status === 200 && b2.status === 200 && b3.status === 200 && tres3 === 'chave:true emergencia:true rearme', 'chave geral, emergência da bancada e rearme do disjuntor/DR');
    // botoeira: de segurar. O celular renova; quem solta é o servidor
    const n0 = pc.cmds.length, s1 = await cmd({ cmd: 'act', id: 'S1', v: true }); await espera(150); const ap = ult(); await espera(400); await cmd({ cmd: 'act', id: 'S1', v: true }); await espera(400); await cmd({ cmd: 'act', id: 'S1', v: true }); await espera(300);
    const meio = pc.cmds.length - n0; await espera(1300); const fimB = ult();
    ok(s1.status === 200 && ap.id === 'S1' && ap.v === true && meio === 1 && fimB.id === 'S1' && fimB.v === false && pc.cmds.length - n0 === 2, 'botoeira: aperta uma vez, as renovações só mantêm (não apertam de novo) e, sem renovação, o servidor solta em 1 s');
    const t0 = Date.now(); await cmd({ cmd: 'reset', v: true }); await cmd({ cmd: 'reset', v: false }); await espera(120); const cedo = ult().cmd === 'reset' && ult().v === false; await espera(500); const depois = ult();
    ok(!cedo && depois.cmd === 'reset' && depois.v === false && Date.now() - t0 >= 400, 'RESET da SSW-05: mesmo com um toque curtíssimo, fica apertado pelo tempo mínimo (0,4 s) antes de soltar');
    const fora = [{ cmd: 'act', id: 'KA1', v: true }, { cmd: 'act', id: 'S1' }, { cmd: 'act', id: 'S1', v: 'sim' }, { cmd: 'act', id: '../x', v: true }, { cmd: 'cabo', a: 'FONTE.L1', b: 'SSW.1L1' }, { cmd: 'trim', id: 'accel', v: 20 }, { cmd: 'dip', i: 0, v: false }, { cmd: 'bancada', oq: 'rede', v: '220/127' }, { cmd: 'bancada', oq: 'rearme', v: true }, { cmd: 'reset' }, {}, []];
    const nAntes = pc.cmds.length, rf = []; for (const d of fora) rf.push((await cmd(d)).status);
    const grande = await cmd({ cmd: 'act', id: 'S1', v: true, lixo: 'x'.repeat(900) }).catch(() => ({ status: 599 })), torto = await cmd('{isto não é json'); await espera(200);
    ok(rf.every((s) => s === 403) && grande.status >= 400 && torto.status >= 400 && pc.cmds.length === nAntes, `fora da lista o servidor recusa e nada chega à tela: relé, cabo, trimpot, dip-switch, rede (${rf.join(' ')}); corpo grande demais e texto torto também`);

    console.log('Trava da tela do PC (caixa desmarcada)');
    const tr1 = await pedir(false, 'POST', '/api/vr/trava', { interage: false }), tCel = await pedir(true, 'POST', '/api/vr/trava', { interage: true }).catch(() => ({ status: 599 }));
    const nT = pc.cmds.length, x1 = await cmd({ cmd: 'act', id: 'SEL1', v: false }), x2 = await cmd({ cmd: 'bancada', oq: 'chave', v: false }); await espera(200);
    ok(tr1.status === 200 && tr1.j.interage === false && tCel.status === 403 && x1.status === 403 && x2.status === 403 && pc.cmds.length === nT, 'com a caixa desmarcada todo pedido do óculos é recusado (403) e nada chega à tela; pela porta do celular não se consegue religar a caixa (403)');
    const tr2 = await pedir(false, 'POST', '/api/vr/trava', { interage: true }), x3 = await cmd({ cmd: 'act', id: 'SEL1', v: false });
    ok(tr2.j.interage === true && x3.status === 200, 'marcada de novo, os pedidos voltam a valer');

    console.log('Página do celular e guia');
    const txt = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8');
    ok((txt.match(/method:\s*'POST'/g) || []).length === 2 && /fetch\('\/api\/vr\/pose'/.test(txt) && /fetch\('\/api\/vr\/comando'/.test(txt) && !/\.send\(/.test(txt), 'a página do celular só tem dois envios: a pose da cabeça e o pedido da lista fechada');
    ok(!/window\.__/.test(txt) && !/gancho/i.test(txt), 'a página do celular não leva gancho de teste');
    const nomes = [...txt.matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length === 8 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.req.destroy(); await espera(500);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
    pc.req.destroy();

    console.log('Realidade virtual desligada (SIM_SEM_VR=1)');
    srv.kill(); await espera(900); srv = sobe({ SIM_SEM_VR: '1' }); await espera(2200);
    const semVr = (await pedir(false, 'GET', '/api/vr')).j, semPorta = await pedir(true, 'GET', '/vr.html').then(() => false, () => true);
    ok(semVr && !semVr.ok && semPorta && (await pedir(false, 'GET', '/')).status === 200, 'com SIM_SEM_VR=1 a porta HTTPS não abre, a tela continua funcionando e a janela explica o motivo');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + (e.stack || e.message)); }
  srv.kill(); await espera(300);
  ok(tinhaData || !fs.existsSync(path.join(RAIZ, 'data')), 'nada foi gravado na pasta do simulador (SIM_SEM_GRAVAR=1)');
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
