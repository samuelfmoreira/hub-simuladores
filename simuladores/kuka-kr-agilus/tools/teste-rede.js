'use strict';
// Teste da rede PELA REDE, de outro processo: sobe o simulador e faz o papel do CLP por Modbus TCP e por EtherNet/IP,
// rodando a MESMA sequência do docs/PRG_ROBO.st (portada linha a linha para JS, ciclo de 20 ms).
// node tools/teste-rede.js   -> termina com "0 falha(s)".  O robô fica em 127.0.0.2 e o "CLP" em 127.0.0.1, como dois IPs da SIM-HUB.
const { spawn } = require('child_process'), net = require('net'), http = require('http'), path = require('path');
const MR = require('../src/mapa-rede'), { VirtualScanner } = require('../src/eip/scanner');
const HTTP = 3393, MB = 15020; let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cmd = (c) => new Promise((res, rej) => { const d = JSON.stringify(c), r = http.request({ host: '127.0.0.1', port: HTTP, path: '/api/comando', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, (x) => { let b = ''; x.on('data', (k) => b += k); x.on('end', () => res(JSON.parse(b))); }); r.on('error', rej); r.end(d); });
const estado = () => new Promise((res, rej) => http.get(`http://127.0.0.1:${HTTP}/api/estado`, (x) => { let b = ''; x.on('data', (k) => b += k); x.on('end', () => res(JSON.parse(b))); }).on('error', rej));

// ---- PRG_ROBO.st em JS (um ciclo de 20 ms). E = entradas (robô -> CLP), S = saídas (CLP -> robô), M = memória
function prgRobo(E, S, M, op) {
  S.Mov_Enable = !op.Cmd_Parar; S.Drives_Off = true; S.Pgno = op.Num_Programa;
  if (M.Passo !== M.PassoAnt) M.et = 0; else M.et += 20; M.PassoAnt = M.Passo;
  const Pisca = (M.et % 600) < 300; S.Drives_On = false; S.Conf_Mess = false; S.Ext_Start = false; S.Pgno_Valid = false;
  if (!E.Modo_Ext) M.Passo = 0;
  switch (M.Passo) {
    case 0: if (E.Modo_Ext) M.Passo = 1; break;
    case 1: if (E.Peri_Rdy) M.Passo = 2; else S.Drives_On = Pisca; break;
    case 2: if (!E.Stopmess) M.Passo = 3; else S.Conf_Mess = Pisca; break;
    case 3: if (E.Pro_Act) M.Passo = 4; else S.Ext_Start = Pisca; break;
    case 4: if (!E.Peri_Rdy || E.Stopmess) M.Passo = 1; else if (E.Pgno_Req && op.Cmd_Partir && !M.Feito && M.et > 300) M.Passo = 5; break;
    case 5: S.Pgno_Valid = true; if (E.Appl_Run || M.et > 1000) { M.Feito = true; M.Passo = 6; } break;
    case 6: if (!E.Peri_Rdy || E.Stopmess) M.Passo = 1; else if (!E.Appl_Run && E.Pgno_Req) M.Passo = 4; else if (!E.Appl_Run && M.et > 500) S.Ext_Start = Pisca; break;
  }
  if (!op.Cmd_Partir) M.Feito = false;
}
const empacota = (S) => { const b = Buffer.alloc(MR.BYTES_CLP); for (const t of MR.DO_CLP) MR.porBits(b, t.bit, t.bits || 1, t.bits ? S[t.n] | 0 : (S[t.n] ? 1 : 0)); return b; };
const desempacota = (b) => { const E = {}; for (const t of MR.DO_ROBO) E[t.n] = t.bits === 16 ? b.readInt16LE(t.bit >> 3) : t.bits ? MR.lerBits(b, t.bit, t.bits) : !!MR.lerBits(b, t.bit); return E; };

// ---- cliente Modbus TCP mínimo
function modbus(porta) {
  const s = net.connect(porta, '127.0.0.2'); let tid = 0, buf = Buffer.alloc(0); const fila = [];
  s.on('data', (d) => { buf = Buffer.concat([buf, d]); while (buf.length >= 8 && buf.length >= 6 + buf.readUInt16BE(4)) { const n = 6 + buf.readUInt16BE(4); fila.shift()(buf.subarray(7, n)); buf = buf.subarray(n); } });
  const req = (pdu) => new Promise((res) => { const h = Buffer.alloc(7); h.writeUInt16BE(++tid & 0xffff, 0); h.writeUInt16BE(pdu.length + 1, 4); h[6] = 1; fila.push(res); s.write(Buffer.concat([h, pdu])); });
  return { pronto: new Promise((r) => s.on('connect', r)), fechar: () => s.destroy(),
    lerBits: async (fc, end, qt) => { const r = await req(Buffer.from([fc, end >> 8, end & 255, qt >> 8, qt & 255])); return r.subarray(2); },
    lerRegs: async (fc, end, qt) => { const r = await req(Buffer.from([fc, end >> 8, end & 255, qt >> 8, qt & 255])); const o = []; for (let i = 0; i < qt; i++) o.push(r.readInt16BE(2 + i * 2)); return o; },
    escreverCoils: (end, bytes, qt) => req(Buffer.concat([Buffer.from([15, end >> 8, end & 255, qt >> 8, qt & 255, bytes.length]), bytes])),
    escreverReg: (end, v) => req(Buffer.from([6, end >> 8, end & 255, v >> 8, v & 255])), cru: req };
}

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { SIM_IP: '127.0.0.2', SIM_HTTP_PORT: String(HTTP), SIM_MODBUS: String(MB), HUB: '1', SIM_SEM_GRAVAR: '1' }), stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await estado(); break; } catch (_) { await espera(100); } }
    const prepara = async (cen) => { await cmd({ tipo: 'cenario', id: cen }); await cmd({ tipo: 'chave', on: true }); await cmd({ tipo: 'modo', m: 'EXT' }); await cmd({ tipo: 'chave', on: false }); };

    console.log('Modbus TCP (o CLP é cliente, o robô é servidor)');
    await prepara('pickplace'); const mb = modbus(MB); await mb.pronto;
    const M = { Passo: 0, PassoAnt: -1, et: 0, Feito: false }, op = { Cmd_Partir: true, Cmd_Parar: false, Num_Programa: 2 }; let E = {}, viuRun = false, t0 = Date.now(), fim = false;
    while (Date.now() - t0 < 60000 && !fim) {
      const b = Buffer.alloc(MR.BYTES_ROBO); (await mb.lerBits(2, 0, 40)).copy(b); const ir = await mb.lerRegs(4, 0, 8); b[5] = ir[0]; b.writeInt16LE(ir[1], 6); E = desempacota(b);
      const S = {}; prgRobo(E, S, M, op); const o = empacota(S); await mb.escreverCoils(0, Buffer.from([o[0]]), 8); await mb.escreverReg(0, S.Pgno);
      if (E.Appl_Run) viuRun = true; if (viuRun && !E.Appl_Run && E.Pgno_Req) fim = true; await espera(20);
    }
    let st = await estado();
    ok(viuRun && fim && st.av.nosNinhos === 4, `sequência do PRG_ROBO por Modbus: liga, confirma, parte, manda PGNO 2 e o robô enche os 4 ninhos (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    ok(E.Contador_Pecas === 4 && E.Modo_Ext && E.Peri_Rdy && E.User_Saf && E.Alarm_Stop, `o CLP lê o estado e o processo: Contador_Pecas = ${E.Contador_Pecas}, Modo_Ext, Peri_Rdy, User_Saf, Alarm_Stop`);
    const ir = await mb.lerRegs(4, 2, 3); ok(Math.abs(ir[0] - st.pos.x) <= 1 && Math.abs(ir[2] - st.pos.z) <= 1, `input registers 2..4 = TCP em mm (${ir.join(', ')})`);
    const exc = await mb.cru(Buffer.from([3, 0, 9, 0, 1])); ok(exc[0] === 0x83 && exc[1] === 2, 'endereço que não existe: exceção 2');
    await cmd({ tipo: 'celula', acao: 'repor' }); op.Cmd_Partir = false; for (let i = 0; i < 5; i++) { const S = {}; prgRobo(E, S, M, op); await mb.escreverCoils(0, Buffer.from([empacota(S)[0]]), 8); await espera(20); }
    op.Cmd_Partir = true; t0 = Date.now(); let rodou = false;
    while (Date.now() - t0 < 8000 && !rodou) { const b = Buffer.alloc(MR.BYTES_ROBO); (await mb.lerBits(2, 0, 40)).copy(b); E = desempacota(b); const S = {}; prgRobo(E, S, M, op); await mb.escreverCoils(0, Buffer.from([empacota(S)[0]]), 8); if (E.Appl_Run) rodou = true; await espera(20); }
    ok(rodou, 'nova borda de Cmd_Partir: o robô roda o programa outra vez'); mb.fechar(); await espera(2600); st = await estado();
    ok(st.R !== 'rodando' && st.rede.fonte === null && st.msgs.some((m) => m.num === 203), 'cliente Modbus sumiu por 2 s: sinais zerados, robô parado, KSS00203 (estado seguro)');

    console.log('\nEtherNet/IP (o CLP é scanner, o robô é adapter)');
    await cmd({ tipo: 'celula', acao: 'repor' }); await cmd({ tipo: 'prog.cancelar' }); await cmd({ tipo: 'chave', on: true }); await cmd({ tipo: 'modo', m: 'T1' }); await cmd({ tipo: 'chave', on: false }); await cmd({ tipo: 'irHome' }); await cmd({ tipo: 'msgTodas' }); await prepara('paletizacao');
    const sc = new VirtualScanner(); await sc.connect('127.0.0.2', 44818); const id = await sc.listIdentity();
    ok(/KR C4/.test(JSON.stringify(id)), `ListIdentity responde: ${JSON.stringify(id).slice(0, 90)}`);
    await sc.forwardOpen({ inWords: MR.BYTES_ROBO / 2, outWords: MR.BYTES_CLP / 2, rpiMs: 20 });
    const M2 = { Passo: 0, PassoAnt: -1, et: 0, Feito: false }, op2 = { Cmd_Partir: true, Cmd_Parar: false, Num_Programa: 3 }; viuRun = false; fim = false; t0 = Date.now(); let meio = null;
    while (Date.now() - t0 < 90000 && !fim) {
      const b = Buffer.alloc(MR.BYTES_ROBO); (sc.inputs || []).forEach((w, i) => { if (i < 4) b.writeUInt16LE(w & 0xffff, i * 2); }); E = desempacota(b);
      const S = {}; prgRobo(E, S, M2, op2); const o = empacota(S); sc.out = [o.readUInt16LE(0), o.readUInt16LE(2)];
      if (E.Appl_Run) viuRun = true; if (viuRun && E.Contador_Pecas === 6 && !meio) meio = Object.assign({}, E); if (viuRun && !E.Appl_Run && E.Pgno_Req) fim = true; await espera(20);
    }
    st = await estado();
    if (!(viuRun && fim)) console.log('      diagnóstico:', JSON.stringify(sc.view()), JSON.stringify(st.rede.estado), 'passo', M2.Passo, st.msgs.map((m) => m.texto), st.R, st.modo);
    ok(viuRun && fim && st.av.noPalete === 12 && st.nCol === 0, `sequência do PRG_ROBO por EtherNet/IP (RPI 20 ms): PGNO 3 paletiza as 12 caixas (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    ok(meio && meio.Pgno_Atual === 3 && meio.Esteira_Ligada, 'durante o ciclo o CLP vê Pgno_Atual = 3, Esteira_Ligada e o contador subindo');
    await cmd({ tipo: 'celula', acao: 'repor' }); op2.Cmd_Partir = false; for (let i = 0; i < 5; i++) { const S = {}; prgRobo(E, S, M2, op2); const o = empacota(S); sc.out = [o.readUInt16LE(0), o.readUInt16LE(2)]; await espera(30); }
    op2.Cmd_Partir = true; rodou = false; t0 = Date.now();
    while (Date.now() - t0 < 8000 && !rodou) { const b = Buffer.alloc(MR.BYTES_ROBO); sc.inputs.forEach((w, i) => { if (i < 4) b.writeUInt16LE(w & 0xffff, i * 2); }); E = desempacota(b); const S = {}; prgRobo(E, S, M2, op2); const o = empacota(S); sc.out = [o.readUInt16LE(0), o.readUInt16LE(2)]; if (E.Appl_Run) rodou = true; await espera(20); }
    await espera(1500); sc.disconnect(); await espera(700); st = await estado();
    ok(rodou && st.R !== 'rodando' && st.rede.fonte === null && !st.movendo, 'cabo EtherNet/IP "arrancado" no meio do ciclo: o robô para (estado seguro)');

    // ---------------------------------------------------------------- realidade virtual: porta HTTPS para o celular (porta da tela + 5000). O celular só observa.
    console.log('\nRealidade virtual (HTTPS para o celular; o celular só observa)');
    const https = require('https'), PVR = HTTP + 5000;
    const pega = (mod, porta, caminho, op = {}) => new Promise((res, rej) => { const d = op.corpo === undefined ? null : (typeof op.corpo === 'string' ? op.corpo : JSON.stringify(op.corpo));
      const r = mod.request({ host: '127.0.0.1', port: porta, path: caminho, method: d === null ? 'GET' : 'POST', rejectUnauthorized: false, headers: d === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, (x) => {
        const cert = x.socket && x.socket.getPeerCertificate ? x.socket.getPeerCertificate() : null; let b = ''; x.on('data', (k) => b += k); x.on('end', () => res({ cod: x.statusCode, txt: b, cert })); }); r.on('error', rej); r.end(d); });
    const infoVR = async () => JSON.parse((await pega(http, HTTP, '/api/vr')).txt);
    // corrente de eventos (SSE): devolve o que chegou de cada evento e um jeito de fechar
    const corrente = (mod, porta, caminho) => new Promise((res, rej) => { const ev = {}; const r = mod.get({ host: '127.0.0.1', port: porta, path: caminho, rejectUnauthorized: false }, (x) => { let b = '';
      x.on('data', (k) => { b += k; let i; while ((i = b.indexOf('\n\n')) >= 0) { const bl = b.slice(0, i); b = b.slice(i + 2); const n = (bl.match(/^event: (.*)$/m) || [])[1], d = (bl.match(/^data: (.*)$/m) || [])[1]; if (n) (ev[n] = ev[n] || []).push(d); } });
      res({ ev, cod: x.statusCode, fechar: () => r.destroy() }); }); r.on('error', rej); });
    const v0 = await infoVR();
    ok(v0.ok && v0.porta === PVR && v0.portaTela === HTTP && Array.isArray(v0.ips) && v0.conectados === 0 && v0.emVR === 0, `/api/vr informa a porta HTTPS ${v0.porta} (tela + 5000), os endereços deste PC (${v0.ips.map((x) => x.ip).join(', ') || 'nenhum'}) e nenhum celular ligado`);
    const pg = await pega(https, PVR, '/vr.html'), ct = pg.cert || {}, validade = new Date(ct.valid_to).getTime() - Date.now();
    ok(pg.cod === 200 && /id="btEntrar"/.test(pg.txt) && /IP Address:127\.0\.0\.1/.test(ct.subjectaltname || '') && validade > 300 * 864e5 && validade < 400 * 864e5, `vr.html sai por HTTPS com o certificado próprio do simulador (vale para 127.0.0.1 e os IPs do PC, por mais ${Math.round(validade / 864e5)} dias)`);
    const cel = await corrente(https, PVR, '/api/eventos?vr=1'), tela = await corrente(http, HTTP, '/api/eventos'); await espera(400);
    const v1 = await infoVR(); cel.fechar(); await espera(300); const v2 = await infoVR();
    ok(cel.cod === 200 && (cel.ev.r || []).length > 3 && (cel.ev.l || []).length >= 1 && JSON.parse(cel.ev.r[0]).cel.id && v1.conectados === 1 && v2.conectados === 0, 'o celular recebe o estado ao vivo por HTTPS (eventos "r" e "l") e a janela conta 1 celular ligado; quando ele sai, volta a 0');
    const antes = await estado(), pose = { id: 'teste01', p: [-3.3, 1.65, 3], q: [0, 0.3827, 0, 0.9239], fov: 80, modo: 'vr', ponto: 'Corredor, visão geral da célula', comando: 'olhar', mascara: true };
    const r1 = await pega(https, PVR, '/api/vr/pose', { corpo: pose }), r2 = await pega(https, PVR, '/api/vr/pose', { corpo: { id: 'x', p: [1, 2], q: [0, 0, 0, 1] } }), r3 = await pega(https, PVR, '/api/vr/pose', { corpo: '{isto não é json' });
    await espera(200); const vs = (tela.ev.v || []).map((d) => JSON.parse(d)), chegou = vs.find((l) => l.some((x) => x.id === 'teste01'));
    ok(r1.cod === 200 && r2.cod === 400 && r3.cod === 400 && chegou && chegou[0].ponto === pose.ponto && chegou[0].mascara === true && Math.abs(chegou[0].p[0] + 3.3) < 1e-6, 'a pose da cabeça enviada pelo celular chega à tela do PC no evento "v" (espelho do óculos); pose malformada é recusada');
    for (let i = 0; i < 20; i++) { pose.p[0] += 0.05; await pega(https, PVR, '/api/vr/pose', { corpo: pose }); } const depois = await estado(), igual = (k) => JSON.stringify(antes[k]) === JSON.stringify(depois[k]);
    ok(['modo', 'R', 'pc', 'q', 'drives', 'driveCmd', 'emerg', 'emergCel', 'porta', 'protOk', 'IN', 'OUT', 'sel'].every(igual) && antes.cel.id === depois.cel.id && (await infoVR()).emVR === 1, 'mandar 20 poses não mexe em nada do robô nem da célula (modo, programa, juntas, acionamentos, proteções, entradas e saídas iguais antes e depois)');
    await pega(https, PVR, '/api/vr/pose', { corpo: { id: 'teste01', fim: true } }); const v3 = await infoVR(); await espera(150); tela.fechar();
    ok(v3.emVR === 0 && JSON.parse(tela.ev.v[tela.ev.v.length - 1]).length === 0, 'quem sai da realidade virtual some da lista na hora (e a tela do PC é avisada)');
  } catch (e) { console.log('FALHA  erro no teste:', e.stack || e.message); falhas++; }
  await new Promise((r) => { srv.on('exit', r); srv.kill(); setTimeout(r, 2000); });
  console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
