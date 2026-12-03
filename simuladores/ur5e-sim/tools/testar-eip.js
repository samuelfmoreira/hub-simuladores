/*
 * Teste de conformidade do adapter EtherNet/IP do simulador, feito por fora (soquetes
 * de verdade, como um CLP faria). Não usa nenhum código do simulador.
 *   node tools/testar-eip.js [ip do simulador] [porta http]
 * O simulador precisa estar rodando e SEM outro scanner conectado (desconecte o CLP virtual).
 * O teste recebe os dados T->O na porta UDP 2223, então pode rodar no mesmo PC.
 */
'use strict';
const net = require('net');
const dgram = require('dgram');
const http = require('http');

const IP = process.argv[2] || '127.0.0.1', HTTP = +process.argv[3] || 3010, PORTA_TO = 2223;
let ok = 0, falhas = 0;
const passou = (c, nome, det = '') => { if (c) ok++; else falhas++; console.log(`  ${c ? '✓' : '✗ FALHOU'} ${nome}${det ? '  — ' + det : ''}`); };
const espera = (ms) => new Promise(r => setTimeout(r, ms));
const hex = (b) => [...b].map(x => x.toString(16).padStart(2, '0')).join(' ');

const { Cliente, forwardOpen, cpf, lerCpf, sockaddr, encap, CHAVE, CM } = require('./lib-originador.js');
Cliente.IP = IP;

function api() { return new Promise((res, rej) => http.get({ host: IP, port: HTTP, path: '/api/eip' }, (r) => { let s = ''; r.on('data', d => s += d); r.on('end', () => { try { res(JSON.parse(s)); } catch (e) { rej(e); } }); }).on('error', rej)); }

(async () => {
  console.log(`\nTeste do adapter EtherNet/IP em ${IP}\n`);
  // ---------- 1. descoberta por UDP ----------
  console.log('1. Descoberta (ListIdentity por UDP 44818)');
  const u = dgram.createSocket('udp4');
  const id = await new Promise((res) => { const t = setTimeout(() => res(null), 1500); u.once('message', (m) => { clearTimeout(t); res(m); }); u.send(encap(0x63, 0, Buffer.alloc(0)), 44818, IP); });
  u.close();
  if (id) {
    const it = lerCpf(id, 24)[0].d, nome = it.subarray(33, 33 + it[32]).toString();
    passou(it.readUInt16LE(18) === 1399 && it.readUInt16LE(20) === 43 && it.readUInt16LE(22) === 1, 'identidade Vendor 1399 / Tipo 43 / Código 1', `nome "${nome}", revisão ${it[24]}.${it[25]}`);
    passou(nome === 'Universal Robot', 'nome do produto "Universal Robot"');
  } else passou(false, 'resposta ao ListIdentity');

  // ---------- 2. sessão e mensagens explícitas ----------
  console.log('2. Sessão TCP e mensagens explícitas');
  const c = new Cliente();
  passou((await c.abrir()) > 0, 'RegisterSession');
  let r = await c.mr(0x01, [0x20, 0x01, 0x24, 0x01]);
  passou(r.status === 0 && r.dados.readUInt16LE(0) === 1399, 'Identity: Get_Attributes_All');
  r = await c.mr(0x0E, [0x20, 0x01, 0x24, 0x01, 0x30, 0x07]);
  passou(r.status === 0 && r.dados.subarray(1, 1 + r.dados[0]).toString() === 'Universal Robot', 'Identity: Get_Attribute_Single (nome)');
  r = await c.mr(0x0E, [0x20, 0xF5, 0x24, 0x01, 0x30, 0x05]);
  const ipLido = r.status === 0 ? [r.dados[3], r.dados[2], r.dados[1], r.dados[0]].join('.') : '';
  passou(r.status === 0 && r.dados.length >= 22, 'TCP/IP Interface: configuração (atributo 5)', 'IP ' + ipLido);
  r = await c.mr(0x0E, [0x20, 0xF6, 0x24, 0x01, 0x30, 0x03]);
  passou(r.status === 0 && r.dados.length === 6, 'Ethernet Link: endereço MAC (atributo 3)', hex(r.dados).replace(/ /g, ':'));
  r = await c.mr(0x0E, [0x20, 0x04, 0x24, 0x64, 0x30, 0x03]);
  const d0 = await api();
  passou(d0.permitirExplicito ? r.status === 0 : r.status === 0x08, d0.permitirExplicito ? 'Assembly 100 por mensagem explícita (opção didática ligada)' : 'Assembly 100 por mensagem explícita é recusado, como no UR real (0x08)');

  // ---------- 3. Forward Open recusados ----------
  console.log('3. Forward Open com erro de configuração (o adapter deve recusar e explicar)');
  const so = [[0x8001, sockaddr(PORTA_TO)]];
  const tenta = async (nome, op, esperado) => { const x = await c.mr(op.grande ? 0x5B : 0x54, CM, forwardOpen(Object.assign({ idTO: 0x7100, serial: 0x900 + ok + falhas, rpi: 20, tamOT: 230, tamTO: 482, pOT: 112 }, op)), so); passou(x.status === 1 && x.ext === esperado, nome, `resposta 0x${x.status.toString(16)}/0x${x.ext.toString(16).padStart(4, '0')}`); };
  await tenta('tamanho de saída errado (200 bytes)', { tamOT: 206 }, 0x0127);
  await tenta('tamanho de entrada errado (400 bytes)', { tamTO: 402 }, 0x0128);
  await tenta('instância de saída errada (150)', { pOT: 150 }, 0x0117);
  await tenta('chave eletrônica de outro fabricante', { chave: CHAVE(1, 12, 55) }, 0x0114);
  await tenta('RPI de 1 ms (fora da faixa)', { rpi: 1 }, 0x0111);
  await tenta('Listen Only sem conexão principal', { pOT: 255, tamOT: 2 }, 0x0119);

  // ---------- 4. Exclusive Owner: troca de dados ----------
  console.log('4. Conexão Exclusive Owner (classe 1) e troca cíclica de dados');
  const udp = dgram.createSocket('udp4');
  await new Promise(res => udp.bind(PORTA_TO, res));
  let t2o = null, nT2O = 0, idTOesperado = 0;
  udp.on('message', (m) => { const it = lerCpf(m, 0), e = it.find(i => i.t === 0x8002), dd = it.find(i => i.t === 0xB1); if (e && dd && e.d.readUInt32LE(0) === idTOesperado) { t2o = dd.d.subarray(2); nT2O++; } });
  const RPI = 10;
  r = await c.mr(0x54, CM, forwardOpen({ idTO: 0x7001, serial: 0x1001, rpi: RPI, tamOT: 230, tamTO: 482, pOT: 112, chave: CHAVE() }), so);
  passou(r.status === 0, 'Forward Open aceito (com chave eletrônica 1399/43/1 rev 1.1)');
  const idOT = r.dados.readUInt32LE(0); idTOesperado = r.dados.readUInt32LE(4);
  const o2t = Buffer.alloc(224);
  o2t[8] = 0x40;                                   // máscara: o CLP comanda só a DO6
  o2t.writeUInt32LE(0, 24); o2t.writeInt32LE(4321, 32 + 5 * 4); o2t.writeFloatLE(1.5, 128 + 2 * 4);   // input_int_reg[5] e input_float_reg[2]
  let seq = 0, run = 1;
  const enviar = () => { seq++; const e = Buffer.alloc(8); e.writeUInt32LE(idOT, 0); e.writeUInt32LE(seq, 4); const h = Buffer.alloc(6); h.writeUInt16LE(seq & 0xffff, 0); h.writeUInt32LE(run, 2); udp.send(cpf([[0x8002, e], [0xB1, Buffer.concat([h, o2t])]]), 2222, IP); };
  let tm = setInterval(enviar, RPI);
  await espera(600);
  passou(nT2O > 30 && t2o && t2o.length === 480, 'recebendo o Assembly 100 (480 bytes) no RPI pedido', `${nT2O} pacotes em 0,6 s`);
  o2t[10] = 0x40; await espera(150);
  passou(t2o && (t2o[34] & 0x40) === 0x40, 'CLP liga a DO6 (máscara + valor) e lê de volta no byte 34');
  o2t[10] = 0; await espera(150);
  passou(t2o && (t2o[34] & 0x40) === 0, 'CLP desliga a DO6');
  let d = await api();
  const cx = d.conexoes.find(x => x.tipo === 'owner');
  passou(!!cx && cx.run === true && cx.cabecalhoRunIdle === true, 'adapter enxerga o CLP em RUN (cabeçalho Run/Idle de 32 bits)');
  passou(!!cx && cx.medidas.n > 20 && Math.abs(cx.medidas.media - RPI) < 4, 'RPI medido pelo adapter', cx ? `média ${cx.medidas.media.toFixed(2)} ms, mín ${cx.medidas.min.toFixed(2)}, máx ${cx.medidas.max.toFixed(2)}, jitter ${cx.medidas.jitter.toFixed(2)}` : '');
  passou(d.o2t && Buffer.from(d.o2t).readInt32LE(32 + 5 * 4) === 4321 && Math.abs(Buffer.from(d.o2t).readFloatLE(128 + 2 * 4) - 1.5) < 1e-6, 'input_int_reg[5] = 4321 e input_float_reg[2] = 1.5 chegaram ao robô');
  seq += 3; await espera(80); d = await api();
  passou(d.conexoes[0] && d.conexoes[0].perdidos === 3, 'adapter conta pacotes perdidos pelo número de sequência', `perdidos = ${d.conexoes[0] && d.conexoes[0].perdidos}`);
  run = 0; o2t[10] = 0x40; await espera(200); d = await api();
  passou(d.conexoes[0] && d.conexoes[0].run === false && t2o && (t2o[34] & 0x40) === 0, 'CLP em IDLE (programa parado): o robô ignora os dados de saída');
  run = 1; o2t[10] = 0; await espera(100);

  // ---------- 5. regras de propriedade ----------
  console.log('5. Regras de propriedade e número de conexões');
  const c2 = new Cliente(); await c2.abrir();
  r = await c2.mr(0x54, CM, forwardOpen({ idTO: 0x7002, serial: 0x1002, rpi: 20, tamOT: 230, tamTO: 482, pOT: 112 }), so);
  passou(r.status === 1 && r.ext === 0x0106, 'segundo Exclusive Owner é recusado (conflito de propriedade 0x0106)');
  r = await c2.mr(0x54, CM, forwardOpen({ idTO: 0x7003, serial: 0x1003, rpi: 50, tamOT: 2, tamTO: 482, pOT: 254 }), so);
  passou(r.status === 0, 'Input Only aceito junto com o Exclusive Owner');
  const idOT2 = r.status === 0 ? r.dados.readUInt32LE(0) : 0; let s2 = 0;
  const tm2 = setInterval(() => { s2++; const e = Buffer.alloc(8); e.writeUInt32LE(idOT2, 0); e.writeUInt32LE(s2, 4); udp.send(cpf([[0x8002, e], [0xB1, Buffer.from([s2 & 255, (s2 >> 8) & 255])]]), 2222, IP); }, 50);
  r = await c2.mr(0x54, CM, forwardOpen({ idTO: 0x7004, serial: 0x1004, rpi: 50, tamOT: 2, tamTO: 482, pOT: 255 }), so);
  passou(r.status === 1 && r.ext === 0x0113, 'terceira conexão é recusada (máximo de 2 conexões de I/O, 0x0113)');
  // Forward Close do Input Only
  const fc = (serial) => { const b = Buffer.alloc(12 + 8); b[0] = 0x0A; b[1] = 0x0E; b.writeUInt16LE(serial, 2); b.writeUInt16LE(0x00AB, 4); b.writeUInt32LE(0x12345678, 6); b[10] = 4; Buffer.from([0x20, 0x04, 0x24, 0x01, 0x2C, 0x70, 0x2C, 0x64]).copy(b, 12); return b; };
  clearInterval(tm2);
  r = await c2.mr(0x4E, CM, fc(0x1003));
  passou(r.status === 0, 'Forward Close do Input Only');
  c2.fechar();

  // ---------- 6. reabertura e timeout ----------
  console.log('6. Reabertura pelo mesmo scanner e perda de conexão');
  r = await c.mr(0x54, CM, forwardOpen({ idTO: 0x7001, serial: 0x1001, rpi: RPI, tamOT: 230, tamTO: 482, pOT: 112 }), so);
  passou(r.status === 0, 'mesmo scanner reabre a mesma conexão (CLP reiniciado) sem ser recusado');
  clearInterval(tm);
  const idOTb = r.status === 0 ? r.dados.readUInt32LE(0) : idOT; idTOesperado = r.status === 0 ? r.dados.readUInt32LE(4) : idTOesperado;
  let sb = 0; const tmb = setInterval(() => { sb++; const e = Buffer.alloc(8); e.writeUInt32LE(idOTb, 0); e.writeUInt32LE(sb, 4); const h = Buffer.alloc(6); h.writeUInt16LE(sb & 0xffff, 0); h.writeUInt32LE(1, 2); udp.send(cpf([[0x8002, e], [0xB1, Buffer.concat([h, o2t])]]), 2222, IP); }, RPI);
  await espera(300);
  clearInterval(tmb);                                 // "cabo desconectado": para de enviar
  await espera(400); d = await api();
  passou(d.conexoes.length === 0 && d.contadores.timeouts >= 1, 'sem dados do CLP, a conexão cai por timeout (RPI × multiplicador)', `timeouts = ${d.contadores.timeouts}`);
  const ult = d.monitor.filter(m => m.nivel === 'erro').pop();
  passou(!!ult && !!ult.dica, 'o monitor explica o que conferir', ult ? ult.dica : '');

  // ---------- 7. Large Forward Open ----------
  console.log('7. Large Forward Open (0x5B) e conexão sem cabeçalho Run/Idle');
  r = await c.mr(0x5B, CM, forwardOpen({ grande: true, idTO: 0x7005, serial: 0x1005, rpi: 20, tamOT: 226, tamTO: 482, pOT: 112 }), so);
  passou(r.status === 0, 'Large Forward Open aceito (saída de 224 bytes sem cabeçalho)');
  if (r.status === 0) { r = await c.mr(0x4E, CM, fc(0x1005)); passou(r.status === 0, 'Forward Close'); }
  udp.close(); c.fechar();
  console.log(`\nResultado: ${ok} verificações passaram, ${falhas} falharam.\n`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO no teste:', e.message); process.exit(2); });
