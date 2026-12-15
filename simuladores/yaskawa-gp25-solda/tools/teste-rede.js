'use strict';
// Teste da rede PELA REDE, de outro processo: sobe o simulador e faz o papel do CLP por Modbus TCP e por EtherNet/IP,
// rodando a MESMA sequência do docs/PRG_ROBO.st (portada linha a linha para JS, ciclo de 20 ms), em modo REMOTE do YRC1000.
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
  S.Ext_Hold = op.Cmd_Parar; S.Proibir_Solda = !!op.Cmd_Sem_Arco; S.Num_Job = op.Num_Programa;
  if (M.Passo !== M.PassoAnt) M.et = 0; else M.et += 20; M.PassoAnt = M.Passo;
  const Pisca = (M.et % 600) < 300; S.Ext_Servo_On = false; S.Ext_Start = false; S.Alarm_Reset = false; S.Call_Master_Job = false;
  if (!E.Remote_Sel) M.Passo = 0;
  switch (M.Passo) {
    case 0: if (E.Remote_Sel) M.Passo = 1; break;
    case 1: if (!E.Alarm_Occur) M.Passo = 2; else S.Alarm_Reset = Pisca; break;
    case 2: if (E.Alarm_Occur) M.Passo = 1; else if (E.Servo_On) M.Passo = 3; else S.Ext_Servo_On = Pisca; break;
    case 3: if (!E.Servo_On) M.Passo = 1; else if (E.Top_Master_Job) M.Passo = 4; else S.Call_Master_Job = Pisca; break;
    case 4: M.Retomar = false; if (!E.Servo_On || E.Alarm_Occur) M.Passo = 1; else if (E.Running) M.Passo = 5; else if (op.Cmd_Partir && !M.Feito && !op.Cmd_Parar) S.Ext_Start = Pisca; break;
    case 5: if (!E.Servo_On || E.Alarm_Occur) M.Passo = 1; else if (E.Hold_Status) M.Retomar = true; else if (E.Running) M.Retomar = false; else if (M.Retomar) S.Ext_Start = Pisca; else if (M.et > 500) { M.Feito = true; M.Passo = 3; } break;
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
    await cmd({ tipo: 'modo', m: 'REMOTE' });
    const novaM = () => ({ Passo: 0, PassoAnt: -1, et: 0, Feito: false, Retomar: false });

    console.log('Modbus TCP (o CLP é cliente, o robô é servidor)');
    const mb = modbus(MB); await mb.pronto;
    const lerMb = async () => { const b = Buffer.alloc(MR.BYTES_ROBO); (await mb.lerBits(2, 0, 40)).copy(b); const ir = await mb.lerRegs(4, 0, 10); b[5] = ir[0]; b.writeInt16LE(ir[1], 6); return { E: desempacota(b), ir }; };
    const escMb = async (S) => { const o = empacota(S); await mb.escreverCoils(0, Buffer.from([o[0]]), 8); await mb.escreverReg(0, S.Num_Job); };
    const M = novaM(), op = { Cmd_Partir: true, Cmd_Parar: false, Num_Programa: 2 }; let E = {}, ir = [], viuRun = false, t0 = Date.now(), fim = false, jobVisto = 0, viuHold = false, seguiu = false, tHold = 0;
    while (Date.now() - t0 < 60000 && !fim) {
      ({ E, ir } = await lerMb()); const S = {}; prgRobo(E, S, M, op); await escMb(S);
      if (E.Running) { viuRun = true; jobVisto = E.Num_Job_Atual; if (!tHold && Date.now() - t0 > 4000) { op.Cmd_Parar = true; tHold = Date.now(); } }
      if (tHold && E.Hold_Status && !E.Running) viuHold = true; if (viuHold && Date.now() - tHold > 1500) op.Cmd_Parar = false; if (viuHold && !op.Cmd_Parar && E.Running) seguiu = true;
      if (viuRun && seguiu && !E.Running && M.Passo === 4 && M.Feito) fim = true; await espera(20);
    }
    let st = await estado();
    ok(viuRun && fim && jobVisto === 2, `sequência do PRG_ROBO por Modbus: apaga alarmes, liga o servo, chama o mestre, parte e o job 2 (LIMPA-TOCHA) roda até o fim (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    ok(viuHold && seguiu, 'Cmd_Parar no meio do job: Ext_Hold para o robô; ao soltar, o PRG_ROBO manda Ext_Start e o job continua de onde parou');
    ok(E.Remote_Sel && E.Servo_On && E.Estop_Ok && E.Protecao_Ok && E.Gas_Ok && E.Arame_Ok && E.Transportador_Parado, 'o CLP lê o estado e o processo: Remote_Sel, Servo_On, Estop_Ok, Protecao_Ok, Gas_Ok, Arame_Ok, Transportador_Parado');
    ok(Math.abs(ir[2] - st.pos[0]) <= 1 && Math.abs(ir[4] - st.pos[2]) <= 1, `input registers 2..4 = TCP em mm (${ir.slice(2, 5).join(', ')})`);
    const exc = await mb.cru(Buffer.from([3, 0, 9, 0, 1])); ok(exc[0] === 0x83 && exc[1] === 2, 'endereço que não existe: exceção 2');
    op.Cmd_Partir = false; for (let i = 0; i < 5; i++) { ({ E } = await lerMb()); const S = {}; prgRobo(E, S, M, op); await escMb(S); await espera(20); }
    op.Cmd_Partir = true; t0 = Date.now(); let rodou = false;
    while (Date.now() - t0 < 8000 && !rodou) { ({ E } = await lerMb()); const S = {}; prgRobo(E, S, M, op); await escMb(S); if (E.Running) rodou = true; await espera(20); }
    ok(rodou, 'nova borda de Cmd_Partir: o robô roda o job outra vez'); await espera(800); mb.fechar(); await espera(2700); st = await estado();
    ok(st.E !== 'rodando' && !st.movendo && st.rede.fonte === null, 'cliente Modbus sumiu por 2 s no meio do job: sinais zerados e robô parado (estado seguro)');

    console.log('\nEtherNet/IP (o CLP é scanner, o robô é adapter)');
    await cmd({ tipo: 'modo', m: 'TEACH' }); await cmd({ tipo: 'irHome' }); await cmd({ tipo: 'celula', acao: 'pedir' }); await espera(13000); await cmd({ tipo: 'modo', m: 'REMOTE' });
    const sc = new VirtualScanner(); await sc.connect('127.0.0.2', 44818); const id = await sc.listIdentity();
    ok(/YRC1000/.test(JSON.stringify(id)), `ListIdentity responde: ${JSON.stringify(id).slice(0, 110)}`);
    await sc.forwardOpen({ inWords: MR.BYTES_ROBO / 2, outWords: MR.BYTES_CLP / 2, rpiMs: 20 });
    const lerEip = () => { const b = Buffer.alloc(MR.BYTES_ROBO); (sc.inputs || []).forEach((w, i) => { if (i < 4) b.writeUInt16LE(w & 0xffff, i * 2); }); return desempacota(b); };
    const escEip = (S) => { const o = empacota(S); sc.out = [o.readUInt16LE(0), o.readUInt16LE(2)]; };
    const M2 = novaM(), op2 = { Cmd_Partir: true, Cmd_Parar: false, Num_Programa: 3 }; viuRun = false; fim = false; t0 = Date.now(); let viuArco = false, meio = null, tArco = 0;
    // meio = amostra tirada 0,4 s depois de o arco abrir (no instante exato da abertura o robô ainda está parado por um passo de 2 ms)
    while (Date.now() - t0 < 90000 && !fim) {
      E = lerEip(); const S = {}; prgRobo(E, S, M2, op2); escEip(S);
      if (E.Running) viuRun = true; if (E.Arc_On) { viuArco = true; if (!tArco) tArco = Date.now(); if (!meio && Date.now() - tArco > 400) meio = Object.assign({}, E); } if (viuRun && !E.Running && M2.Passo === 4 && M2.Feito) fim = true; await espera(20);
    }
    st = await estado();
    if (!(viuRun && fim)) console.log('      diagnóstico:', JSON.stringify(sc.view()), 'passo', M2.Passo, st.E, st.modo, JSON.stringify(st.alarmes));
    ok(viuRun && fim && viuArco && st.nCol === 0, `sequência do PRG_ROBO por EtherNet/IP (RPI 20 ms): job 3 (CORDAO-SOLEIRA) abre o arco e termina (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    ok(meio && meio.Num_Job_Atual === 3 && meio.Carroceria_Na_Estacao && !meio.Rob_Parado, 'durante o cordão o CLP vê Arc_On, Num_Job_Atual = 3, Carroceria_Na_Estacao e o robô em movimento');
    op2.Cmd_Partir = false; for (let i = 0; i < 5; i++) { E = lerEip(); const S = {}; prgRobo(E, S, M2, op2); escEip(S); await espera(30); }
    op2.Cmd_Partir = true; op2.Cmd_Sem_Arco = true; rodou = false; t0 = Date.now(); let arcoProibido = false;
    while (Date.now() - t0 < 12000) { E = lerEip(); const S = {}; prgRobo(E, S, M2, op2); escEip(S); if (E.Running) rodou = true; if (E.Arc_On) arcoProibido = true; if (rodou && Date.now() - t0 > 9000) break; await espera(20); }
    ok(rodou && !arcoProibido, 'Cmd_Sem_Arco (Proibir_Solda = 1): o job roda de novo sem abrir o arco');
    sc.disconnect(); await espera(900); st = await estado();
    ok(st.E !== 'rodando' && st.rede.fonte === null && !st.movendo, 'cabo EtherNet/IP "arrancado" no meio do job: o robô para (estado seguro)');
    // ---- realidade virtual: a mesma tela por HTTPS (porta da tela + 5000), com certificado próprio
    const https = require('https'), VR = HTTP + 5000;
    const pega = (mod, url, op = {}) => new Promise((res, rej) => mod.get(url, op, (x) => { let b = ''; const cert = x.socket && x.socket.getPeerCertificate ? x.socket.getPeerCertificate() : null; x.on('data', (k) => b += k); x.on('end', () => res({ cod: x.statusCode, corpo: b, cert })); }).on('error', rej));
    const inf = JSON.parse((await pega(http, `http://127.0.0.1:${HTTP}/api/vr`)).corpo);
    ok(inf.ok && inf.porta === VR && Array.isArray(inf.ips) && inf.conectados === 0, `realidade virtual: /api/vr informa a porta HTTPS ${VR}, os endereços deste PC e nenhum celular ligado`);
    const pg = await pega(https, `https://127.0.0.1:${VR}/vr.html`, { rejectUnauthorized: false });
    ok(pg.cod === 200 && pg.corpo.includes('js/vr.js') && pg.cert && /IP Address:127\.0\.0\.1/.test(pg.cert.subjectaltname || '') && new Date(pg.cert.valid_to) > new Date(), 'a página vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e para os IPs do PC, dentro da validade)');
    const fluxo = await new Promise((res, rej) => { const r = https.get(`https://127.0.0.1:${VR}/api/eventos?vr=1`, { rejectUnauthorized: false }, (x) => { let b = ''; x.on('data', (k) => { b += k; if (b.includes('event: r')) res({ req: r, b }); }); }); r.on('error', rej); setTimeout(() => rej(new Error('sem eventos por HTTPS')), 4000); });
    const durante = JSON.parse((await pega(http, `http://127.0.0.1:${HTTP}/api/vr`)).corpo).conectados; fluxo.req.destroy(); await espera(300);
    const depois = JSON.parse((await pega(http, `http://127.0.0.1:${HTTP}/api/vr`)).corpo).conectados;
    ok(fluxo.b.includes('event: l') && durante === 1 && depois === 0, 'o celular recebe o estado ao vivo por HTTPS e a janela do QR Code conta 1 celular ligado (e volta a 0 quando ele sai)');
    // espelho do óculos: o celular manda a pose da cabeça e a tela do PC recebe no evento "v"
    const posta = (corpo) => new Promise((res, rej) => { const d = JSON.stringify(corpo), r = https.request({ host: '127.0.0.1', port: VR, path: '/api/vr/pose', method: 'POST', rejectUnauthorized: false, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, (x) => { x.resume(); x.on('end', () => res(x.statusCode)); }); r.on('error', rej); r.end(d); });
    const escuta = await new Promise((res, rej) => { let b = ''; const r = http.get(`http://127.0.0.1:${HTTP}/api/eventos`, (x) => { x.on('data', (k) => { b += k; }); res({ req: r, txt: () => b }); }); r.on('error', rej); });
    const antesPose = await estado(), c1 = await posta({ id: 'oculos01', p: [1.5, 1.65, -2], q: [0, 0.7071, 0, 0.7071], fov: 70, modo: 'vr', ponto: 'Dentro da célula', comando: 'olhar', mascara: true }), c2 = await posta({ id: '!!', p: [0, 0, 0], q: [0, 0, 0, 1] }), c3 = await posta({ id: 'oculos02', p: 'x', q: [0, 0, 0, 1] });
    await espera(200); const vs = [...escuta.txt().matchAll(/event: v\ndata: (.*)\n/g)].map((m) => JSON.parse(m[1])), ult = vs[vs.length - 1] || [], emVR = JSON.parse((await pega(http, `http://127.0.0.1:${HTTP}/api/vr`)).corpo).emVR, depoisPose = await estado();
    ok(c1 === 200 && c2 === 400 && c3 === 400 && ult.length === 1 && ult[0].id === 'oculos01' && ult[0].p[1] === 1.65 && ult[0].mascara === true && ult[0].ponto === 'Dentro da célula' && emVR === 1, 'espelho: a pose da cabeça enviada pelo celular chega à tela do PC (evento "v"); pose malformada é recusada');
    ok(antesPose.E === depoisPose.E && antesPose.modo === depoisPose.modo && antesPose.job === depoisPose.job && JSON.stringify(antesPose.q) === JSON.stringify(depoisPose.q), 'mandar a pose não mexe em nada do robô (modo, job, estado e juntas iguais)');
    await posta({ id: 'oculos01', fim: true }); await espera(200); const v2 = [...escuta.txt().matchAll(/event: v\ndata: (.*)\n/g)].map((m) => JSON.parse(m[1])); escuta.req.destroy();
    ok(v2[v2.length - 1].length === 0, 'quando o celular sai da realidade virtual, ele some da lista na hora');
  } catch (e) { console.log('FALHA  erro no teste:', e.stack || e.message); falhas++; }
  await new Promise((r) => { srv.on('exit', r); srv.kill(); setTimeout(r, 2000); });
  console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
