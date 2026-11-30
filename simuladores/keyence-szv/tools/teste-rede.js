'use strict';
// Teste de rede: sobe o simulador em 127.0.0.1, transfere a configuração com EtherNet/IP e faz o papel do CLP.
const { spawn } = require('child_process');
const http = require('http');
const net = require('net');
const path = require('path');
const fs = require('fs');
const SZV = require('../public/core/szv-comum');
const { VirtualScanner } = require('../src/eip/scanner');
const C = require('../src/eip/cip');
const PORTA = 39240;
const raiz = path.join(__dirname, '..');
fs.rmSync(path.join(raiz, 'data'), { recursive: true, force: true });
const proc = spawn(process.execPath, ['server.js'], { cwd: raiz, env: Object.assign({}, process.env, { SIM_HTTP_PORT: PORTA, SIM_IP: '127.0.0.1', SIM_MODBUS: 15502, HUB: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
proc.stdout.on('data', (d) => process.env.VERBOSO && process.stdout.write(d));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (corpo) => new Promise((ok, f) => {
  const d = JSON.stringify(corpo);
  const r = http.request({ host: '127.0.0.1', port: PORTA, path: '/api/comando', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); });
  r.on('error', f); r.end(d);
});
const estado = () => new Promise((ok) => http.get(`http://127.0.0.1:${PORTA}/api/estado`, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); }));
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
function modbus(pdu) {
  return new Promise((res, rej) => {
    const s = net.connect(15502, '127.0.0.1', () => { const h = Buffer.alloc(7); h.writeUInt16BE(1, 0); h.writeUInt16BE(pdu.length + 1, 4); h[6] = 1; s.write(Buffer.concat([h, pdu])); });
    s.on('data', (d) => { s.destroy(); res(d.subarray(7)); }); s.on('error', rej);
  });
}
(async () => {
  await espera(9500);                                   // partida de 8 s do SZ-V
  const sc = new VirtualScanner();
  let recusou = false;
  try { await sc.connect('127.0.0.1'); await sc.listIdentity(); } catch (e) { recusou = true; }
  sc.disconnect();
  ok(recusou, 'sem configuração (protocolo UDP de fábrica) o SZ-V não responde EtherNet/IP');
  const cfg = SZV.configExemplo(); cfg.com.proto = 'eip'; cfg.com.aplicar = true; cfg.com.ip = [127, 0, 0, 1];
  ok((await api({ c: 'pc', op: 'login', senha: '1111' })).ok, 'login com a senha 1111');
  ok((await api({ c: 'pc', op: 'transferir', cfg })).ok, 'transferência aceita');
  await espera(2300);
  const ap = await api({ c: 'pc', op: 'aprovar', aceito: true });
  ok(ap.ok, 'configuração aprovada, código ' + ap.crc);
  await espera(500);
  const s1 = new VirtualScanner(); await s1.connect('127.0.0.1');
  const id = await s1.listIdentity();
  ok(id.vendor === 367 && id.productCode === 2600 && id.name === 'SZ-V Series', `ListIdentity: vendor ${id.vendor}, produto ${id.productCode}, "${id.name}"`);
  // conexão Status data (Input Only) com os pontos do EDS: 20 04 24 01 2C FE 2C 64
  const abrir = async (sc, ot, to, inW, outW) => {
    const dgram = require('dgram'), crypto = require('crypto');
    sc.udp = dgram.createSocket('udp4'); await new Promise((r) => sc.udp.bind(0, r)); sc.udp.on('message', (m) => sc.onUdp(m));
    const otSize = outW ? outW * 2 + 6 : 2, toSize = inW * 2 + 2;
    sc.connSerial = crypto.randomBytes(2).readUInt16LE(0);
    const cam = Buffer.from([0x20, 0x04, 0x24, 1, 0x2C, ot, 0x2C, to]);
    const d = Buffer.alloc(36 + cam.length); let o = 0;
    d[o++] = 10; d[o++] = 14; o += 4; d.writeUInt32LE(99, o); o += 4; d.writeUInt16LE(sc.connSerial, o); o += 2; d.writeUInt16LE(sc.vendor, o); o += 2; d.writeUInt32LE(sc.serial, o); o += 4;
    d[o] = 2; o += 4; d.writeUInt32LE(20000, o); o += 4; d.writeUInt16LE((2 << 13) | otSize, o); o += 2; d.writeUInt32LE(20000, o); o += 4; d.writeUInt16LE((2 << 13) | toSize, o); o += 2;
    d[o++] = 1; d[o++] = cam.length / 2; cam.copy(d, o);
    const r = await sc.sendRR(Buffer.concat([Buffer.from([C.SVC.ForwardOpen, 2, 0x20, 6, 0x24, 1]), d]), 'FO', [{ type: C.ITEM.SOCKADDR_TO, data: C.sockaddr(sc.udp.address().port, '0.0.0.0') }]);
    if (r.gs) return { ok: false, ext: r.ext };
    sc.io = { otId: r.data.readUInt32LE(0), toId: r.data.readUInt32LE(4), rpiMs: 20, inWords: inW, outWords: outW, seq: 0, encSeq: 0, dest: { ip: '127.0.0.1', port: 2222 }, rx: 0, tx: 0, lastRx: Date.now() };
    sc.out = new Array(outW).fill(0); sc.ioTimer = setInterval(() => sc.sendIo(), 20);
    return { ok: true };
  };
  const errado = await abrir(s1, 0xFE, 100, 10, 0);
  ok(!errado.ok && errado.ext[0] === 0x0109, `tamanho errado na Status data: recusado 0x0109, adapter espera ${errado.ext[1]} bytes`);
  ok((await abrir(s1, 0xFE, 100, 20, 0)).ok, 'Forward Open "Status data" (Input Only, 40 bytes, O→T 0xFE) aceito');
  const s2 = new VirtualScanner(); await s2.connect('127.0.0.1');
  ok((await abrir(s2, 111, 101, 50, 34)).ok, 'Forward Open "Measurement data (Head1)" (111 → 68 bytes, 101 → 100 bytes) aceito');
  s2.out = [5, 476, 26, 926].concat(new Array(30).fill(0));
  await espera(900);
  const w = s1.inputs.map((x) => x & 0xFFFF), m = s2.inputs.map((x) => x & 0xFFFF);
  ok(w.length === 20 && w[6] === 1 && w[8] === 0 && w[9] === parseInt(ap.crc, 16), `Status data: estado ${w[6]} (Normal), banco ${w[8]}, código ${w[9].toString(16).toUpperCase()}`);
  ok((w[0] & 1) === 0 && (w[0] & 0x100) && (w[0] & 0x200), 'Status data palavra 0: OSSD 0, Interlock 1, Interlock-reset-ready 1 (Manual/Manual)');
  ok(m.length === 50 && m[10] === 5 && m[11] === 7000 && m[12] === 6000 && m[13] === 6000, `Measurement data: conjunto ${m[10]}, feixe 476 = ${m[11]} mm, 26 = ${m[12]} mm, 926 = ${m[13]} mm`);
  // mensagem explícita: classe 0x6D instância 0 atributo 106 (Operating Status)
  const r6 = await s1.sendRR(Buffer.from([0x0E, 3, 0x20, 0x6D, 0x24, 0x00, 0x30, 106]), 'Get 6D/0/106');
  ok(r6.gs === 0 && r6.data.readUInt16LE(0) === 1, 'explícita 0x6D/0/106 (Operating Status) = 1');
  // Modbus: reset pela botoeira e leitura das entradas da célula
  await api({ c: 'botao', id: 'reset', v: true }); await espera(300); await api({ c: 'botao', id: 'reset', v: false }); await espera(400);
  const w2 = s1.inputs.map((x) => x & 0xFFFF);
  ok((w2[0] & 1) === 1 && (w2[1] & 0x0D) === 0x0D, `depois do reset: OSSD 1, zonas sem detecção (palavra 1 = ${w2[1]})`);
  const di = await modbus(Buffer.from([2, 0, 0, 0, 7]));
  ok(di[0] === 2 && (di[2] & 0x16) === 0x16, `Modbus FC02: S2 NF=1, S0 NF=1, KM_Potencia=1 (byte ${di[2].toString(2)})`);
  await api({ c: 'celulaModo', v: 'clp' });
  const wc = await modbus(Buffer.from([5, 0, 5, 0xFF, 0]));
  ok(wc[0] === 5, 'Modbus FC05 Robo_Habilita = 1');
  const pollar = setInterval(() => modbus(Buffer.from([1, 0, 0, 0, 7])).catch(() => {}), 200);
  await espera(800);
  let e = await estado();
  ok(e.maq.rodando && e.celula.modo === 'clp', 'robô em ciclo comandado pelo CLP');
  await api({ c: 'mover', id: 'peca', x: 0, y: 900 }); await espera(600);
  e = await estado();
  ok(!e.ossd && !e.maq.rodando && (s1.inputs[1] & 1) === 0, 'corpo de prova na zona: OSSD OFF, robô para (potência cortada), bit Protection Zone A = 0');
  clearInterval(pollar); await espera(1500);
  e = await estado();
  ok(!e.celula.coils.Robo_Habilita, 'CLP parou de falar Modbus: coils zeradas');
  for (const s of [s1, s2]) { await s.forwardClose(); s.disconnect(); }
  proc.kill('SIGTERM'); await espera(500);
  console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); proc.kill(); process.exit(1); });
