/*
 * ============================================================================
 *  ETHERNET/IP DO UR5e  —  ADAPTER (o robô) + SCANNER (CLP virtual de teste)
 * ============================================================================
 *  O robô UR é somente ADAPTER (servidor) EtherNet/IP e só aceita mensagens
 *  IMPLÍCITAS (classe 1, "I/O"). Dados do EDS oficial da UR:
 *     Vendor 1399 "Universal Robots A/S", Product Type 43 (Generic Device),
 *     Product Code 1, Revisão 1.1, Nome "Universal Robot"
 *     Assembly 100 (0x64): T->O, robô -> CLP, 480 bytes
 *     Assembly 112 (0x70): O->T, CLP -> robô, 224 bytes
 *     Configuração: instância 1 (sem dados)
 *     Conexões: 1 "Exclusive Owner" 20 04 24 01 2C 70 2C 64
 *               2 "Input Only"      20 04 24 01 2C FE 2C 64
 *               3 "Listen Only"     20 04 24 01 2C FF 2C 64
 *     RPI válido: 2 ms a 3200 ms. Máx. 2 conexões de I/O.
 *  Leiaute dos bytes conforme "eip-iomessage.pdf" (UR, guia EtherNet/IP).
 *  Todos os valores em little-endian (padrão CIP).
 *
 *  Portas: TCP 44818 (encapsulamento / Forward Open), UDP 44818 (ListIdentity),
 *          UDP 2222 (dados de I/O cíclicos).
 * ============================================================================
 */
'use strict';
const net = require('net');
const dgram = require('dgram');
const os = require('os');
const EventEmitter = require('events');

const VENDOR = 1399, TIPO_DISP = 43, COD_PROD = 1, REV = [1, 1], NOME = 'Universal Robot';
const TAM_T2O = 480, TAM_O2T = 224;
const ASM_T2O = 100, ASM_O2T = 112, ASM_CFG = 1, ASM_HB_INPUT = 0xFE, ASM_HB_LISTEN = 0xFF;
const PORTA_ENCAP = 44818, PORTA_IO = 2222;

const CMD = { NOP: 0x00, LIST_SERVICES: 0x04, LIST_IDENTITY: 0x63, LIST_INTERFACES: 0x64, REGISTER_SESSION: 0x65, UNREGISTER_SESSION: 0x66, SEND_RR_DATA: 0x6F, SEND_UNIT_DATA: 0x70 };

function ipLocal(preferido) {
  if (preferido && preferido !== '0.0.0.0') return preferido;
  for (const lista of Object.values(os.networkInterfaces())) for (const a of lista) if (a.family === 'IPv4' && !a.internal) return a.address;
  return '127.0.0.1';
}
// dados da interface de rede que tem o IP anunciado (para os objetos TCP/IP Interface e Ethernet Link)
function interfaceDe(ip) {
  for (const lista of Object.values(os.networkInterfaces())) for (const a of lista) if (a.family === 'IPv4' && a.address === ip) return { mascara: a.netmask || '255.255.255.0', mac: a.mac || '00:00:00:00:00:00' };
  return { mascara: '255.0.0.0', mac: '02:00:00:00:00:01' };
}
function ipParaU32(ip) { return ip.split('.').reduce((a, b) => ((a << 8) >>> 0) + (+b), 0) >>> 0; }
function u32ParaIp(v) { return [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.'); }

function encap(cmd, sessao, status, contexto, dados) {
  const h = Buffer.alloc(24);
  h.writeUInt16LE(cmd, 0); h.writeUInt16LE(dados.length, 2); h.writeUInt32LE(sessao >>> 0, 4); h.writeUInt32LE(status, 8);
  (contexto || Buffer.alloc(8)).copy(h, 12, 0, 8); h.writeUInt32LE(0, 20);
  return Buffer.concat([h, dados]);
}
function cpf(itens) {
  const partes = [Buffer.from([itens.length & 255, itens.length >> 8])];
  for (const it of itens) {
    const h = Buffer.alloc(4); h.writeUInt16LE(it.tipo, 0); h.writeUInt16LE(it.dados.length, 2);
    partes.push(h, it.dados);
  }
  return Buffer.concat(partes);
}
function lerCpf(b, off = 0) {
  const n = b.readUInt16LE(off); off += 2;
  const itens = [];
  for (let i = 0; i < n; i++) {
    const tipo = b.readUInt16LE(off), len = b.readUInt16LE(off + 2);
    itens.push({ tipo, dados: b.subarray(off + 4, off + 4 + len) }); off += 4 + len;
  }
  return itens;
}
function sockaddr(ip, porta) {
  const s = Buffer.alloc(16);
  s.writeUInt16BE(2, 0); s.writeUInt16BE(porta, 2); s.writeUInt32BE(ipParaU32(ip), 4);
  return s;
}
// Analisa caminho EPATH (segmentos lógicos e chave eletrônica)
function lerCaminho(p) {
  const r = { classe: null, instancia: null, atributo: null, pontos: [], chave: null, dadosCfg: null };
  let i = 0;
  while (i < p.length) {
    const s = p[i];
    if (s === 0x20) { r.classe = p[i + 1]; i += 2; }
    else if (s === 0x21) { r.classe = p.readUInt16LE(i + 2); i += 4; }
    else if (s === 0x24) { r.instancia = p[i + 1]; i += 2; }
    else if (s === 0x25) { r.instancia = p.readUInt16LE(i + 2); i += 4; }
    else if (s === 0x2C) { r.pontos.push(p[i + 1]); i += 2; }
    else if (s === 0x2D) { r.pontos.push(p.readUInt16LE(i + 2)); i += 4; }
    else if (s === 0x30) { r.atributo = p[i + 1]; i += 2; }
    else if (s === 0x31) { r.atributo = p.readUInt16LE(i + 2); i += 4; }
    else if (s === 0x34) { r.chave = { vendor: p.readUInt16LE(i + 2), tipo: p.readUInt16LE(i + 4), produto: p.readUInt16LE(i + 6), maior: p[i + 8] & 0x7f, compat: !!(p[i + 8] & 0x80), menor: p[i + 9] }; i += 10; }
    else if (s === 0x80) { const nw = p[i + 1]; r.dadosCfg = p.subarray(i + 2, i + 2 + nw * 2); i += 2 + nw * 2; }
    else if ((s & 0xE0) === 0x00) { i += 2; } // segmento de porta (rota) — ignorado
    else break;
  }
  return r;
}
function respMR(servico, status, extra, dados) {
  const ext = extra != null ? (Array.isArray(extra) ? extra : [extra]) : [];
  const h = Buffer.alloc(4 + ext.length * 2);
  h[0] = servico | 0x80; h[1] = 0; h[2] = status; h[3] = ext.length;
  ext.forEach((e, k) => h.writeUInt16LE(e, 4 + k * 2));
  return Buffer.concat([h, dados || Buffer.alloc(0)]);
}

// ============================================================================
//  Hub UDP 2222 compartilhado (adapter e scanner no mesmo processo)
// ============================================================================
class HubIO extends EventEmitter {
  constructor(host) {
    super();
    this.host = host || '0.0.0.0';
    this.rotas = new Map(); // connId -> fn(dadosItem, rinfo, seqEncap)
    this.sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.sock.on('message', (m, rinfo) => this._msg(m, rinfo));
    this.sock.on('error', (e) => { console.log('[EIP] UDP 2222:', e.message); this.erro = e.message; });
  }
  iniciar(cb) { this.sock.bind(PORTA_IO, this.host, () => { try { this.sock.setBroadcast(true); this.sock.setMulticastTTL(1); } catch (e) { /* */ } if (cb) cb(); }); }
  rota(id, fn) { this.rotas.set(id >>> 0, fn); }
  semRota(id) { this.rotas.delete(id >>> 0); }
  entrarMulticast(g) { try { this.sock.addMembership(g); } catch (e) { /* */ } }
  enviar(buf, porta, ip) { this.sock.send(buf, porta, ip); }
  _msg(m, rinfo) {
    try {
      const itens = lerCpf(m);
      const end = itens.find(i => i.tipo === 0x8002);
      const dad = itens.find(i => i.tipo === 0x00B1);
      if (!end || !dad) return;
      const id = end.dados.readUInt32LE(0), seq = end.dados.readUInt32LE(4);
      const fn = this.rotas.get(id);
      if (fn) fn(dad.dados, rinfo, seq);
    } catch (e) { /* pacote inválido */ }
  }
}

// ============================================================================
//  ASSEMBLIES DO UR (montagem e interpretação)
// ============================================================================
function montarT2O(robo) {
  const b = Buffer.alloc(TAM_T2O);
  const io = robo.io, rg = robo.reg;
  const bits = (arr) => arr.reduce((a, v, i) => a | (v ? 1 << i : 0), 0);
  const tm = robo.tempoMaquina();
  b[0] = robo.versao.maior; b[1] = robo.versao.menor;
  b[4] = robo.modoRobo; b[5] = tm.s; b.writeUInt16LE(tm.ms, 6);
  b[8] = tm.min; b[9] = tm.h; b.writeUInt16LE(tm.d & 0xffff, 10);
  b.writeFloatLE(robo.correnteRobo || 0, 12);
  b.writeUInt32LE(robo.bitsStatusRobo(), 16);
  b.writeFloatLE(robo.slider * robo.escalaSeg, 20);
  b[24] = robo.modoSeg;
  b.writeUInt32LE(robo.bitsStatusSeg(), 28);
  b[32] = bits(io.di); b[33] = bits(io.ci); b[34] = bits(io.do); b[35] = bits(io.co);
  b.writeUInt32LE((io.ai[0].dom === 'V' ? 1 : 0) | (io.ai[1].dom === 'V' ? 2 : 0) | (io.ao[0].dom === 'V' ? 4 : 0) | (io.ao[1].dom === 'V' ? 8 : 0), 36);
  const an = (a) => (a.dom === 'V' ? a.v : a.v / 1000);
  b.writeFloatLE(an(io.ai[0]), 40); b.writeFloatLE(an(io.ai[1]), 44);
  b.writeFloatLE(an(io.ao[0]), 48); b.writeFloatLE(an(io.ao[1]), 52);
  b.writeFloatLE(robo.correnteIO, 56);
  // 60..75: Euromap67 (não instalado) = 0
  b[76] = robo.modoFerramenta;
  b[80] = bits(io.tdi); b[81] = bits(io.tdo); b[82] = (io.tai[0].dom === 'V' ? 1 : 0) | (io.tai[1].dom === 'V' ? 2 : 0);
  b.writeFloatLE(an(io.tai[0]), 84); b.writeFloatLE(an(io.tai[1]), 88);
  b.writeFloatLE(io.tensaoFerramenta, 92);
  b.writeFloatLE(robo.correnteFerramenta || 0, 96);
  for (let i = 0; i < 6; i++) {
    b.writeFloatLE(robo.q[i], 100 + i * 4);
    b.writeFloatLE(robo.qd[i], 124 + i * 4);
    b.writeFloatLE(robo.correntes[i], 148 + i * 4);
    b.writeFloatLE(robo.temperaturas[i], 172 + i * 4);
  }
  for (let i = 0; i < 4; i++) b[196 + i] = robo.modosJunta[i];
  b[200] = robo.modosJunta[4]; b[201] = robo.modosJunta[5];
  const p = robo.poseTcp();
  for (let i = 0; i < 6; i++) b.writeFloatLE(p[i], 204 + i * 4);
  for (let i = 0; i < 6; i++) b.writeFloatLE(robo.velTcp[i] || 0, 228 + i * 4);
  for (let i = 0; i < 6; i++) b.writeFloatLE(robo.forcaTcp[i] || 0, 252 + i * 4);
  b.writeFloatLE(Math.hypot(robo.forcaTcp[0], robo.forcaTcp[1], robo.forcaTcp[2]), 276);
  let lo = 0, hi = 0;
  for (let i = 0; i < 32; i++) { if (rg.outBool[i]) lo |= (1 << i); if (rg.outBool[32 + i]) hi |= (1 << i); }
  b.writeUInt32LE(lo >>> 0, 280); b.writeUInt32LE(hi >>> 0, 284);
  for (let i = 0; i < 24; i++) b.writeInt32LE(rg.outInt[i] | 0, 288 + i * 4);
  for (let i = 0; i < 24; i++) b.writeFloatLE(rg.outFloat[i], 384 + i * 4);
  return b;
}

function aplicarO2T(robo, d) {
  if (d.length < TAM_O2T) return;
  const io = robo.io, rg = robo.reg;
  if (d.readUInt32LE(0) & 1) robo.slider = Math.max(0, Math.min(1, d.readFloatLE(4)));
  const mStd = d[8], mCfg = d[9], vStd = d[10], vCfg = d[11];
  for (let i = 0; i < 8; i++) {
    if (mStd & (1 << i)) robo.setSaida('do', i, !!(vStd & (1 << i)), 'ethernetip');
    if (mCfg & (1 << i)) robo.setSaida('co', i, !!(vCfg & (1 << i)), 'ethernetip');
  }
  const aom = d[12], aot = d[13], tdom = d[14], tdo = d[15];
  for (let i = 0; i < 2; i++) {
    if (aom & (1 << i)) { const dom = (aot & (1 << i)) ? 'V' : 'mA'; const f = Math.max(0, Math.min(1, d.readFloatLE(16 + i * 4))); robo.setAnalogica(i, dom === 'V' ? f * 10 : 4 + f * 16, dom); }
    if (tdom & (1 << i)) robo.setSaida('tdo', i, !!(tdo & (1 << i)), 'ethernetip');
  }
  const lo = d.readUInt32LE(24), hi = d.readUInt32LE(28);
  for (let i = 0; i < 32; i++) { rg.inBool[i] = !!(lo & (1 << i)); rg.inBool[32 + i] = !!(hi & (1 << i)); }
  for (let i = 0; i < 24; i++) rg.inInt[i] = d.readInt32LE(32 + i * 4);
  for (let i = 0; i < 24; i++) rg.inFloat[i] = d.readFloatLE(128 + i * 4);
}

// Interpretação do T->O para o "CLP virtual" (didático)
function decodificarT2O(b) {
  const f = (o) => b.readFloatLE(o);
  const tm = { s: b[5], ms: b.readUInt16LE(6), min: b[8], h: b[9], d: b.readUInt16LE(10) };
  return {
    versao: `${b[0]}.${b[1]}`, modoRobo: b[4], tempo: tm, correnteRobo: f(12), statusRobo: b.readUInt32LE(16), slider: f(20),
    modoSeg: b[24], statusSeg: b.readUInt32LE(28), di: b[32], ci: b[33], do: b[34], co: b[35], tiposAnalog: b.readUInt32LE(36),
    ai: [f(40), f(44)], ao: [f(48), f(52)], correnteIO: f(56), modoFerramenta: b[76], tdi: b[80], tdo: b[81],
    tensaoFerramenta: f(92), correnteFerramenta: f(96),
    q: [0, 1, 2, 3, 4, 5].map(i => f(100 + i * 4)), qd: [0, 1, 2, 3, 4, 5].map(i => f(124 + i * 4)),
    correntes: [0, 1, 2, 3, 4, 5].map(i => f(148 + i * 4)), temperaturas: [0, 1, 2, 3, 4, 5].map(i => f(172 + i * 4)),
    modosJunta: [b[196], b[197], b[198], b[199], b[200], b[201]],
    pose: [0, 1, 2, 3, 4, 5].map(i => f(204 + i * 4)), velTcp: [0, 1, 2, 3, 4, 5].map(i => f(228 + i * 4)),
    forca: [0, 1, 2, 3, 4, 5].map(i => f(252 + i * 4)), forcaEscalar: f(276),
    boolOut: [b.readUInt32LE(280), b.readUInt32LE(284)],
    intOut: Array.from({ length: 24 }, (_, i) => b.readInt32LE(288 + i * 4)),
    floatOut: Array.from({ length: 24 }, (_, i) => f(384 + i * 4)),
  };
}
function codificarO2T(o) {
  const b = Buffer.alloc(TAM_O2T);
  b.writeUInt32LE(o.mascaraSlider ? 1 : 0, 0); b.writeFloatLE(o.slider ?? 1, 4);
  b[8] = o.mascaraDO || 0; b[9] = o.mascaraCO || 0; b[10] = o.do || 0; b[11] = o.co || 0;
  b[12] = o.mascaraAO || 0; b[13] = o.tipoAO || 0; b[14] = o.mascaraTDO || 0; b[15] = o.tdo || 0;
  b.writeFloatLE(o.ao0 || 0, 16); b.writeFloatLE(o.ao1 || 0, 20);
  b.writeUInt32LE((o.boolIn0 || 0) >>> 0, 24); b.writeUInt32LE((o.boolIn1 || 0) >>> 0, 28);
  for (let i = 0; i < 24; i++) b.writeInt32LE((o.intIn && o.intIn[i]) | 0, 32 + i * 4);
  for (let i = 0; i < 24; i++) b.writeFloatLE((o.floatIn && o.floatIn[i]) || 0, 128 + i * 4);
  return b;
}

// ============================================================================
//  ADAPTER (o robô)
// ============================================================================
class AdapterEIP extends EventEmitter {
  constructor(robo, hub, opcoes = {}) {
    super();
    this.robo = robo; this.hub = hub;
    this.host = opcoes.host || '0.0.0.0';
    this.ip = ipLocal(this.host);
    this.sessoes = new Map(); this.prox = 1;
    this.conexoes = [];
    this.monitor = [];
    this._nextId = (Math.random() * 0xffff) << 16 >>> 0;
    this._mcast = 1;
    this.cont = { foAceitos: 0, foRecusados: 0, timeouts: 0, explicitas: 0, sessoes: 0, listIdentity: 0 };
    this.serial = (parseInt(robo.serial.slice(-8), 10) >>> 0) || 0x00C0FFEE;
  }

  iniciar(cb) {
    this.srv = net.createServer((s) => this._tcp(s));
    this.srv.on('error', (e) => { console.log('[EIP] TCP 44818:', e.message); this.erro = e.message; });
    this.srv.listen(PORTA_ENCAP, this.host, () => {
      console.log(`[EIP] Adapter EtherNet/IP do robô em ${this.host}:44818 (IP anunciado ${this.ip})`);
      this.robo.registrar('info', 'Adapter EtherNet/IP ativo (TCP 44818 / UDP 2222).', 'EtherNet/IP');
      if (cb) cb();
    });
    this.udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.udp.on('error', (e) => console.log('[EIP] UDP 44818:', e.message));
    this.udp.on('message', (m, r) => {
      if (!this.robo.fieldbus.eip.habilitado || m.length < 24) return;
      const cmd = m.readUInt16LE(0);
      if (cmd === CMD.LIST_IDENTITY) { this.cont.listIdentity++; this.udp.send(encap(CMD.LIST_IDENTITY, 0, 0, m.subarray(12, 20), this._listIdentity()), r.port, r.address); }
    });
    this.udp.bind(PORTA_ENCAP, this.host, () => { try { this.udp.setBroadcast(true); } catch (e) { /* */ } });
    this._vigia = setInterval(() => this._verificarTimeouts(), 20);
  }

  // monitor do adapter: nivel 'ok' | 'erro' | 'info'; dica = o que conferir no CLP quando algo é recusado
  _registrar(msg, nivel = 'info', dica) { this.monitor.push({ t: Date.now(), msg, nivel, dica }); if (this.monitor.length > 80) this.monitor.shift(); }

  _identidadeDados() {
    const owned = this.conexoes.some(c => c.tipo === 'owner');
    const nome = Buffer.from(NOME, 'ascii');
    const b = Buffer.alloc(15 + nome.length);
    b.writeUInt16LE(VENDOR, 0); b.writeUInt16LE(TIPO_DISP, 2); b.writeUInt16LE(COD_PROD, 4);
    b[6] = REV[0]; b[7] = REV[1];
    b.writeUInt16LE((owned ? 0x0001 : 0) | 0x0004 | (owned ? 0x0060 : 0x0030), 8);
    b.writeUInt32LE(this.serial, 10);
    b[14] = nome.length; nome.copy(b, 15);
    return b;
  }
  _listIdentity() {
    const id = this._identidadeDados();
    const d = Buffer.concat([Buffer.from([1, 0]), sockaddr(this.ip, PORTA_ENCAP), id, Buffer.from([3])]);
    return cpf([{ tipo: 0x0C, dados: d }]);
  }

  _tcp(sock) {
    const remoto = sock.remoteAddress.replace('::ffff:', '');
    if (!this.robo.fieldbus.eip.habilitado) { sock.destroy(); return; }
    let buf = Buffer.alloc(0);
    sock.setNoDelay(true);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 24) {
        const len = buf.readUInt16LE(2);
        if (buf.length < 24 + len) break;
        const pkt = buf.subarray(0, 24 + len); buf = buf.subarray(24 + len);
        const r = this._encap(pkt, remoto, sock);
        if (r) sock.write(r);
      }
    });
    sock.on('error', () => {});
    sock.on('close', () => { for (const [k, v] of this.sessoes) if (v.sock === sock) this.sessoes.delete(k); });
  }

  _encap(p, remoto, sock) {
    const cmd = p.readUInt16LE(0), sess = p.readUInt32LE(4), ctx = p.subarray(12, 20), dados = p.subarray(24);
    switch (cmd) {
      case CMD.NOP: return null;
      case CMD.LIST_IDENTITY: return encap(cmd, 0, 0, ctx, this._listIdentity());
      case CMD.LIST_SERVICES: {
        const n = Buffer.alloc(20); n.writeUInt16LE(1, 0); n.writeUInt16LE(0x0120, 2); n.write('Communications', 4, 'ascii');
        return encap(cmd, 0, 0, ctx, cpf([{ tipo: 0x100, dados: n }]));
      }
      case CMD.LIST_INTERFACES: return encap(cmd, 0, 0, ctx, Buffer.from([0, 0]));
      case CMD.REGISTER_SESSION: {
        const h = this.prox++ >>> 0;
        this.sessoes.set(h, { remoto, sock }); this.cont.sessoes++;
        this._registrar(`RegisterSession de ${remoto} -> sessão 0x${h.toString(16)}`);
        return encap(cmd, h, 0, ctx, Buffer.from([1, 0, 0, 0]));
      }
      case CMD.UNREGISTER_SESSION: this.sessoes.delete(sess); sock.end(); return null;
      case CMD.SEND_RR_DATA: {
        if (!this.sessoes.has(sess)) return encap(cmd, sess, 0x64, ctx, Buffer.alloc(0)); // sessão inválida
        const itens = lerCpf(dados, 6);
        const msg = itens.find(i => i.tipo === 0x00B2);
        if (!msg) return encap(cmd, sess, 0x03, ctx, Buffer.alloc(0));
        const extras = { sockOT: null, sockTO: itens.find(i => i.tipo === 0x8001) };
        const { resp, itensExtra } = this._mr(msg.dados, remoto, extras);
        const corpo = Buffer.concat([Buffer.alloc(6), cpf([{ tipo: 0, dados: Buffer.alloc(0) }, { tipo: 0x00B2, dados: resp }, ...(itensExtra || [])])]);
        return encap(cmd, sess, 0, ctx, corpo);
      }
      case CMD.SEND_UNIT_DATA: { // mensagens conectadas (classe 3): o UR não suporta
        return encap(cmd, sess, 0x01, ctx, Buffer.alloc(0));
      }
      default: return encap(cmd, sess, 0x01, ctx, Buffer.alloc(0));
    }
  }

  _mr(m, remoto, extras) {
    const servico = m[0], nw = m[1];
    const caminho = lerCaminho(m.subarray(2, 2 + nw * 2));
    const dados = m.subarray(2 + nw * 2);
    // Unconnected Send (0x52) para o Connection Manager: desembrulha a mensagem interna
    if (servico === 0x52 && caminho.classe === 6) {
      const tam = dados.readUInt16LE(2);
      return this._mr(dados.subarray(4, 4 + tam), remoto, extras);
    }
    if (caminho.classe === 6 && (servico === 0x54 || servico === 0x5B)) return this._forwardOpen(servico, dados, remoto, extras);
    if (caminho.classe === 6 && servico === 0x4E) return { resp: this._forwardClose(dados, remoto) };
    this.cont.explicitas++;
    const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; }, u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
    const cipStr = (t) => { const x = Buffer.from(t, 'ascii'); return Buffer.concat([u16(x.length), x, Buffer.alloc(x.length % 2)]); };
    // atributos de classe (instância 0): revisão e maior instância
    const deClasse = (rev, maxInst) => {
      if (servico !== 0x0E) return { resp: respMR(servico, 0x08) };
      const m = { 1: u16(rev), 2: u16(maxInst), 3: u16(maxInst), 6: u16(7), 7: u16(7) }[caminho.atributo];
      return { resp: m ? respMR(servico, 0, null, m) : respMR(servico, 0x14) };
    };
    const atributos = (mapa, todos) => {
      if (servico === 0x01) return { resp: respMR(servico, 0, null, Buffer.concat(todos.map(k => mapa[k]))) };
      if (servico === 0x0E) return { resp: mapa[caminho.atributo] ? respMR(servico, 0, null, mapa[caminho.atributo]) : respMR(servico, 0x14) };
      return { resp: respMR(servico, 0x08) };
    };
    if (caminho.classe === 1) { // Identity
      if (caminho.instancia === 0) return deClasse(1, 1);
      if (caminho.instancia !== 1) return { resp: respMR(servico, 0x05) };
      if (servico === 0x01) return { resp: respMR(servico, 0, null, Buffer.concat([this._identidadeDados(), Buffer.from([3])])) };
      if (servico === 0x0E) {
        const id = this._identidadeDados();
        const a = caminho.atributo;
        const mapa = { 1: id.subarray(0, 2), 2: id.subarray(2, 4), 3: id.subarray(4, 6), 4: id.subarray(6, 8), 5: id.subarray(8, 10), 6: id.subarray(10, 14), 7: id.subarray(14), 8: Buffer.from([3]) };
        if (mapa[a]) return { resp: respMR(servico, 0, null, mapa[a]) };
        return { resp: respMR(servico, 0x14) };
      }
      if (servico === 0x05) { this._registrar(`Reset do objeto Identity pedido por ${remoto} (aceito, sem efeito no simulador)`); return { resp: respMR(servico, 0) }; }
      return { resp: respMR(servico, 0x08) };
    }
    if (caminho.classe === 4) { // Assembly — o UR não suporta mensagens explícitas
      if (!this.robo.fieldbus.permitirExplicito) {
        this._registrar(`Mensagem explícita 0x${servico.toString(16)} no Assembly ${caminho.instancia} recusada (UR só aceita I/O implícito)`, 'erro', 'O robô UR troca os dados só pela conexão de I/O (classe 1). Use a conexão Exclusive Owner em vez de MSG / Get_Attribute_Single.');
        return { resp: respMR(servico, 0x08) };
      }
      if (caminho.instancia === 0) return deClasse(2, ASM_O2T);
      const tamanho = { [ASM_T2O]: TAM_T2O, [ASM_O2T]: TAM_O2T, [ASM_CFG]: 0 }[caminho.instancia];
      if (tamanho == null) return { resp: respMR(servico, 0x05) };
      if (servico === 0x0E && caminho.atributo === 4) return { resp: respMR(servico, 0, null, u16(tamanho)) };
      if (servico === 0x0E && caminho.atributo === 3) {
        if (caminho.instancia === ASM_T2O) return { resp: respMR(servico, 0, null, montarT2O(this.robo)) };
        if (caminho.instancia === ASM_O2T) return { resp: respMR(servico, 0, null, this._ultimoO2T || Buffer.alloc(TAM_O2T)) };
        return { resp: respMR(servico, 0, null, Buffer.alloc(0)) };
      }
      if (servico === 0x10 && caminho.atributo === 3 && caminho.instancia === ASM_O2T) {
        if (this.conexoes.some(c => c.tipo === 'owner')) return { resp: respMR(servico, 0x10) }; // estado de dispositivo em conflito
        if (dados.length !== TAM_O2T) return { resp: respMR(servico, dados.length < TAM_O2T ? 0x13 : 0x15) };
        aplicarO2T(this.robo, dados); this._ultimoO2T = Buffer.from(dados);
        return { resp: respMR(servico, 0) };
      }
      return { resp: respMR(servico, 0x08) };
    }
    if (caminho.classe === 0xF5) { // TCP/IP Interface: endereço IP, máscara e nome (usado por ferramentas de rede)
      if (caminho.instancia === 0) return deClasse(4, 1);
      if (caminho.instancia !== 1) return { resp: respMR(servico, 0x05) };
      const itf = interfaceDe(this.ip), le = (ip) => u32(ipParaU32(ip));
      return atributos({
        1: u32(1),                                                  // estado: configuração válida
        2: u32(0x10),                                               // capacidade: configuração ajustável
        3: u32(0),                                                  // controle: endereço fixo
        4: Buffer.concat([u16(2), Buffer.from([0x20, 0xF6, 0x24, 0x01])]),   // objeto do enlace físico
        5: Buffer.concat([le(this.ip), le(itf.mascara), u32(0), u32(0), u32(0), cipStr('')]),
        6: cipStr('ur5e-sim'),
      }, [1, 2, 3, 4, 5, 6]);
    }
    if (caminho.classe === 0xF6) { // Ethernet Link: velocidade, estado do enlace e endereço MAC
      if (caminho.instancia === 0) return deClasse(4, 1);
      if (caminho.instancia !== 1) return { resp: respMR(servico, 0x05) };
      const mac = Buffer.from(interfaceDe(this.ip).mac.split(':').map(x => parseInt(x, 16)));
      return atributos({ 1: u32(1000), 2: u32(0x0F), 3: mac }, [1, 2, 3]);
    }
    if (caminho.classe === 2) { // Message Router
      if (caminho.instancia === 0) return deClasse(1, 1);
      return { resp: respMR(servico, 0x08) };
    }
    if (caminho.classe === 6) { // Connection Manager (os serviços de conexão foram tratados acima)
      if (caminho.instancia === 0) return deClasse(1, 1);
      return { resp: respMR(servico, 0x08) };
    }
    return { resp: respMR(servico, 0x05) };
  }

  _erroFO(servico, cod, d, motivo, remoto, dica) {
    const r = Buffer.alloc(10);
    r.writeUInt16LE(d.serial, 0); r.writeUInt16LE(d.vendor, 2); r.writeUInt32LE(d.origSerial, 4); r[8] = 0; r[9] = 0;
    this.cont.foRecusados++;
    this._registrar(`Forward Open de ${remoto} RECUSADO: ${motivo} (0x01/0x${cod.toString(16).padStart(4, '0')})`, 'erro', dica);
    this.robo.registrar('aviso', `EtherNet/IP: Forward Open recusado — ${motivo}`, 'EtherNet/IP');
    return { resp: respMR(servico, 0x01, cod, r) };
  }

  _forwardOpen(servico, d, remoto, extras) {
    const grande = servico === 0x5B;
    let o = 0;
    const fo = {};
    fo.tick = d[o]; fo.ticks = d[o + 1]; o += 2;
    fo.idOT = d.readUInt32LE(o); o += 4; fo.idTO = d.readUInt32LE(o); o += 4;
    fo.serial = d.readUInt16LE(o); o += 2; fo.vendor = d.readUInt16LE(o); o += 2; fo.origSerial = d.readUInt32LE(o); o += 4;
    fo.mult = d[o]; o += 4;
    fo.rpiOT = d.readUInt32LE(o); o += 4;
    fo.parOT = grande ? d.readUInt32LE(o) : d.readUInt16LE(o); o += grande ? 4 : 2;
    fo.rpiTO = d.readUInt32LE(o); o += 4;
    fo.parTO = grande ? d.readUInt32LE(o) : d.readUInt16LE(o); o += grande ? 4 : 2;
    fo.trigger = d[o]; o += 1;
    const nw = d[o]; o += 1;
    const cam = lerCaminho(d.subarray(o, o + nw * 2));
    const tamOT = grande ? fo.parOT & 0xffff : fo.parOT & 0x1ff;
    const tamTO = grande ? fo.parTO & 0xffff : fo.parTO & 0x1ff;
    const tipoTO = grande ? (fo.parTO >>> 29) & 3 : (fo.parTO >> 13) & 3; // 1 multicast, 2 ponto-a-ponto
    this._registrar(`Forward Open de ${remoto}: caminho classe ${cam.classe} inst ${cam.instancia} pontos [${cam.pontos.join(', ')}], O->T ${tamOT} B @ ${fo.rpiOT / 1000} ms, T->O ${tamTO} B @ ${fo.rpiTO / 1000} ms ${tipoTO === 1 ? 'multicast' : 'unicast'}`);

    if (!this.robo.fieldbus.eip.habilitado) return this._erroFO(servico, 0x0106, fo, 'adapter desabilitado na Instalação', remoto, 'No pendant: Instalação > Fieldbus > EtherNet/IP > marque "Habilitar EtherNet/IP Adapter".');
    if (cam.chave && (cam.chave.vendor || cam.chave.produto)) {
      if ((cam.chave.vendor && cam.chave.vendor !== VENDOR) || (cam.chave.produto && cam.chave.produto !== COD_PROD)) return this._erroFO(servico, 0x0114, fo, `chave eletrônica não confere (vendor ${cam.chave.vendor}, produto ${cam.chave.produto}; esperado 1399/1)`, remoto, 'O CLP está configurado com o EDS de outro equipamento. Instale o EDS do simulador (Vendor 1399, Product Code 1) ou desligue a verificação de identidade (keying).');
      if (cam.chave.tipo && cam.chave.tipo !== TIPO_DISP) return this._erroFO(servico, 0x0115, fo, 'tipo de dispositivo não confere (esperado 43)', remoto, 'Use o EDS do simulador (Device Type 43) ou desligue a verificação de identidade (keying) no CLP.');
      if (cam.chave.maior && cam.chave.maior !== REV[0] && !cam.chave.compat) return this._erroFO(servico, 0x0116, fo, 'revisão não confere (esperado 1.1)', remoto, 'No CLP, ajuste a revisão para 1.x ou use "Compatible module" / verificação por compatibilidade.');
    }
    if (cam.classe !== 4) return this._erroFO(servico, 0x0315, fo, 'segmento de caminho inválido (esperado Assembly classe 4)', remoto, 'O caminho da conexão deve ser 20 04 24 01 2C 70 2C 64 (classe Assembly, configuração 1, saída 112, entrada 100).');
    if (cam.instancia !== ASM_CFG && cam.instancia != null) return this._erroFO(servico, 0x0315, fo, `instância de configuração ${cam.instancia} inválida (use 1)`, remoto, 'No CLP, a instância de CONFIGURAÇÃO é 1, com tamanho 0.');
    let pOT, pTO;
    if (cam.pontos.length >= 2) { pOT = cam.pontos[0]; pTO = cam.pontos[1]; }
    else return this._erroFO(servico, 0x0315, fo, 'faltam os pontos de conexão (esperado 2C 70 2C 64)', remoto, 'Informe as duas instâncias: saída (O->T) 112 e entrada (T->O) 100.');
    if (pTO !== ASM_T2O) return this._erroFO(servico, 0x0117, fo, `ponto de conexão T->O ${pTO} inválido (use 100)`, remoto, 'No CLP, a instância de ENTRADA (Input / T->O) é 100, com 480 bytes.');
    let tipo;
    if (pOT === ASM_O2T) tipo = 'owner';
    else if (pOT === ASM_HB_INPUT) tipo = 'input';
    else if (pOT === ASM_HB_LISTEN) tipo = 'listen';
    else return this._erroFO(servico, 0x0117, fo, `ponto de conexão O->T ${pOT} inválido (use 112, 254 ou 255)`, remoto, 'No CLP, a instância de SAÍDA (Output / O->T) é 112, com 224 bytes. Para só ler o robô use Input Only (254).');
    if (fo.rpiOT < 2000 || fo.rpiOT > 3200000 || fo.rpiTO < 2000 || fo.rpiTO > 3200000) return this._erroFO(servico, 0x0111, fo, 'RPI fora da faixa (2 ms a 3200 ms)', remoto, 'Ajuste o RPI no CLP. Para treinar, 10 a 20 ms funciona bem.');
    // tamanhos (com ou sem contador de sequência de 2 bytes e cabeçalho Run/Idle de 4 bytes)
    let headerOT = false;
    if (tipo === 'owner') {
      const ok = [TAM_O2T, TAM_O2T + 2, TAM_O2T + 4, TAM_O2T + 6];
      if (!ok.includes(tamOT)) return this._erroFO(servico, 0x0127, fo, `tamanho O->T ${tamOT} inválido (dados 224 B + 2 seq + 4 Run/Idle = 230)`, remoto, 'No CLP, o tamanho da SAÍDA deve ser 224 bytes (em palavras de 16 bits: 112; em DINT: 56).');
      headerOT = tamOT === TAM_O2T + 6 || tamOT === TAM_O2T + 4;
    } else if (![0, 2, 4, 6].includes(tamOT)) return this._erroFO(servico, 0x0127, fo, `tamanho O->T ${tamOT} inválido para heartbeat`, remoto, 'Em Input Only / Listen Only a saída do CLP tem tamanho 0.');
    if (![TAM_T2O, TAM_T2O + 2, TAM_T2O + 6].includes(tamTO)) return this._erroFO(servico, 0x0128, fo, `tamanho T->O ${tamTO} inválido (dados 480 B + 2 seq = 482)`, remoto, 'No CLP, o tamanho da ENTRADA deve ser 480 bytes (em palavras de 16 bits: 240; em DINT: 120).');
    // conflitos
    const dup = this.conexoes.find(c => c.serial === fo.serial && c.vendor === fo.vendor && c.origSerial === fo.origSerial);
    if (dup && dup.remoto === remoto) this._fechar(dup, 'reaberta pelo mesmo scanner', true);         // o CLP reiniciou e pediu a mesma conexão de novo
    else if (dup) return this._erroFO(servico, 0x0100, fo, 'conexão duplicada', remoto, 'Outro scanner já usa o mesmo número de série de conexão.');
    if (tipo === 'owner' && this.conexoes.some(c => c.tipo === 'owner')) return this._erroFO(servico, 0x0106, fo, 'conflito de propriedade (já existe um Exclusive Owner)', remoto, 'Só um CLP pode comandar o robô. Desconecte o CLP virtual (página CLP virtual) ou o outro CLP antes de conectar este.');
    if (tipo === 'listen' && !this.conexoes.some(c => c.tipo !== 'listen')) return this._erroFO(servico, 0x0119, fo, 'Listen Only sem conexão principal aberta', remoto, 'Listen Only só funciona enquanto outro CLP mantém uma conexão Exclusive Owner ou Input Only.');
    if (this.conexoes.length >= 2) return this._erroFO(servico, 0x0113, fo, 'número máximo de conexões de I/O (2) atingido', remoto, 'O robô aceita no máximo 2 conexões de I/O ao mesmo tempo.');

    const idOT = (this._nextId++) >>> 0;
    let idTO = fo.idTO >>> 0, multicast = null;
    if (tipoTO === 1) { idTO = (this._nextId++) >>> 0; multicast = `239.192.1.${this._mcast++ % 250 + 1}`; }
    let portaDestino = PORTA_IO;
    if (extras.sockTO && extras.sockTO.dados.length >= 4) portaDestino = extras.sockTO.dados.readUInt16BE(2) || PORTA_IO;
    const con = {
      tipo, idOT, idTO, serial: fo.serial, vendor: fo.vendor, origSerial: fo.origSerial,
      rpiOT: fo.rpiOT, rpiTO: fo.rpiTO, timeoutMs: (fo.rpiOT / 1000) * (4 << fo.mult), headerOT, tamTO,
      remoto, porta: portaDestino, multicast, seqCip: 0, seqEnc: 0, ultimoRx: Date.now(), rx: 0, tx: 0, run: false, desde: Date.now(),
      grande, tamOT, chave: cam.chave, mult: 4 << fo.mult,
      // medidas da rede: intervalo real entre pacotes O->T (últimos 200), perdas e atrasos
      est: { janela: [], tAnt: 0, seqAnt: null, perdidos: 0, atrasados: 0, foraDeOrdem: 0, bytesRx: 0, bytesTx: 0, trocasRun: 0 },
    };
    this.conexoes.push(con); this.cont.foAceitos++;
    this.hub.rota(idOT, (dados, rinfo, seq) => this._rxIO(con, dados, rinfo, seq));
    con.timer = setInterval(() => this._txIO(con), Math.max(1, fo.rpiTO / 1000));
    this._atualizarStatus();
    const nomeTipo = { owner: 'Exclusive Owner', input: 'Input Only', listen: 'Listen Only' }[tipo];
    this.robo.registrar('info', `EtherNet/IP: conexão ${nomeTipo} aberta por ${remoto} (RPI ${fo.rpiTO / 1000} ms).`, 'EtherNet/IP');
    this._registrar(`Forward Open ACEITO: ${nomeTipo}, O->T id 0x${idOT.toString(16)}, T->O id 0x${idTO.toString(16)}${multicast ? ' multicast ' + multicast : ''}${grande ? ' (Large Forward Open)' : ''}`, 'ok');

    const r = Buffer.alloc(26);
    r.writeUInt32LE(idOT, 0); r.writeUInt32LE(idTO, 4); r.writeUInt16LE(fo.serial, 8); r.writeUInt16LE(fo.vendor, 10); r.writeUInt32LE(fo.origSerial, 12);
    r.writeUInt32LE(fo.rpiOT, 16); r.writeUInt32LE(fo.rpiTO, 20); r[24] = 0; r[25] = 0;
    const itensExtra = multicast ? [{ tipo: 0x8001, dados: sockaddr(multicast, PORTA_IO) }] : [];
    return { resp: respMR(servico, 0, null, r), itensExtra };
  }

  _forwardClose(d, remoto) {
    const serial = d.readUInt16LE(2), vendor = d.readUInt16LE(4), origSerial = d.readUInt32LE(6);
    const c = this.conexoes.find(x => x.serial === serial && x.vendor === vendor && x.origSerial === origSerial);
    const r = Buffer.alloc(10); r.writeUInt16LE(serial, 0); r.writeUInt16LE(vendor, 2); r.writeUInt32LE(origSerial, 4);
    if (!c) return respMR(0x4E, 0x01, 0x0107, r);
    this._fechar(c, 'Forward Close');
    return respMR(0x4E, 0, null, r);
  }

  _fechar(c, motivo, reabrindo) {
    clearInterval(c.timer);
    this.hub.semRota(c.idOT);
    this.conexoes = this.conexoes.filter(x => x !== c);
    const tm = motivo.startsWith('timeout');
    if (tm) this.cont.timeouts++;
    this._registrar(`Conexão ${c.tipo} de ${c.remoto} encerrada: ${motivo}`, tm ? 'erro' : 'info', tm ? 'O CLP parou de enviar dados: cabo ou rede, CLP em STOP sem manter a conexão, ou firewall bloqueando a porta UDP 2222.' : undefined);
    this.robo.registrar(tm ? 'aviso' : 'info', `EtherNet/IP: conexão de ${c.remoto} encerrada (${motivo}).`, 'EtherNet/IP');
    if (!reabrindo && c.tipo !== 'listen' && !this.conexoes.some(x => x.tipo !== 'listen')) {
      for (const x of this.conexoes.slice()) this._fechar(x, 'conexão principal fechada');
    }
    this._atualizarStatus();
    if (motivo.startsWith('timeout') && c.tipo === 'owner') this._perdaConexao();
  }

  _perdaConexao() {
    const acao = this.robo.fieldbus.eip.acaoPerda;
    const p = this.robo.programa;
    if (p.estado !== 'executando') return;
    if (acao === 'pausar') { p.pausar('perda da conexão EtherNet/IP'); this.robo.popup('aviso', 'EtherNet/IP', 'Conexão com o Scanner EtherNet/IP perdida. Programa pausado.'); }
    else if (acao === 'parar') { p.parar('perda da conexão EtherNet/IP', true); this.robo.popup('erro', 'EtherNet/IP', 'Conexão com o Scanner EtherNet/IP perdida. Programa parado.'); }
  }

  _rxIO(c, dados, rinfo, seq) {
    c.ultimoRx = Date.now(); c.rx++;
    const e = c.est, agora = Number(process.hrtime.bigint()) / 1e6;
    if (e.tAnt) { const dt = agora - e.tAnt; e.janela.push(dt); if (e.janela.length > 200) e.janela.shift(); if (dt > (c.rpiOT / 1000) * 2.5 + 2) e.atrasados++; }
    e.tAnt = agora; e.bytesRx += dados.length;
    if (seq != null) {                                      // número de sequência do encapsulamento: acusa pacotes perdidos
      if (e.seqAnt != null) { const d = (seq - e.seqAnt) >>> 0; if (d > 1 && d < 0x80000000) e.perdidos += d - 1; else if (d === 0 || d >= 0x80000000) e.foraDeOrdem++; }
      e.seqAnt = seq;
    }
    if (c.tipo !== 'owner') return;
    let o = 2; // contador de sequência CIP
    let run = true;
    if (c.headerOT && dados.length >= 6 + TAM_O2T) { run = !!(dados.readUInt32LE(2) & 1); o = 6; }
    else if (dados.length === TAM_O2T) o = 0;
    if (c.run !== run && c.rx > 1) { c.est.trocasRun++; this._registrar(`CLP ${c.remoto} passou para ${run ? 'RUN' : 'IDLE (programa parado)'}`, run ? 'ok' : 'info', run ? undefined : 'Em IDLE o robô mantém a conexão, mas ignora os dados de saída do CLP.'); }
    c.run = run;
    if (!run) return; // modo Idle: dados não são aplicados
    const d = dados.subarray(o, o + TAM_O2T);
    this._ultimoO2T = Buffer.from(d);
    aplicarO2T(this.robo, d);
  }

  _txIO(c) {
    const dados = montarT2O(this.robo);
    c.seqCip = (c.seqCip + 1) & 0xffff; c.seqEnc = (c.seqEnc + 1) >>> 0;
    const end = Buffer.alloc(8); end.writeUInt32LE(c.idTO, 0); end.writeUInt32LE(c.seqEnc, 4);
    const partes = [Buffer.from([c.seqCip & 255, c.seqCip >> 8])];
    if (c.tamTO === TAM_T2O + 6) partes.push(Buffer.from([1, 0, 0, 0]));
    partes.push(dados);
    const pkt = cpf([{ tipo: 0x8002, dados: end }, { tipo: 0x00B1, dados: Buffer.concat(partes) }]);
    this.hub.enviar(pkt, c.multicast ? PORTA_IO : c.porta, c.multicast || c.remoto);
    c.tx++; c.est.bytesTx += pkt.length;
  }

  _verificarTimeouts() {
    const agora = Date.now();
    for (const c of this.conexoes.slice()) {
      if (agora - c.ultimoRx > Math.max(c.timeoutMs, 40)) this._fechar(c, `timeout (${Math.round(c.timeoutMs)} ms sem dados O->T)`);
    }
  }

  _atualizarStatus() {
    const e = this.robo.fieldbus.eip;
    e.scanners = this.conexoes.map(c => ({ ip: c.remoto, tipo: c.tipo, rpi: c.rpiTO / 1000 }));
    e.status = !e.habilitado ? 'desabilitado' : this.conexoes.length ? 'conectado' : 'sem conexão';
  }

  _medidas(c) {
    const j = c.est.janela, n = j.length;
    if (!n) return { n: 0 };
    let soma = 0, min = Infinity, max = 0;
    for (const v of j) { soma += v; if (v < min) min = v; if (v > max) max = v; }
    const media = soma / n; let q = 0; for (const v of j) q += (v - media) * (v - media);
    return { n, media, min, max, jitter: Math.sqrt(q / n) };
  }
  estado() {
    this._atualizarStatus();
    return {
      ip: this.ip, erro: this.erro, status: this.robo.fieldbus.eip.status,
      conexoes: this.conexoes.map(c => ({ tipo: c.tipo, remoto: c.remoto, rpiOT: c.rpiOT / 1000, rpiTO: c.rpiTO / 1000, rx: c.rx, tx: c.tx, run: c.run, multicast: c.multicast, desde: c.desde, idOT: c.idOT, idTO: c.idTO })),
      monitor: this.monitor.slice(-25),
      ultimoO2T: this._ultimoO2T ? [...this._ultimoO2T.subarray(0, 48)] : null,
    };
  }
  // tudo o que a página de diagnóstico mostra (public/eip.html)
  diagnostico() {
    this._atualizarStatus();
    const itf = interfaceDe(this.ip);
    return {
      habilitado: this.robo.fieldbus.eip.habilitado, status: this.robo.fieldbus.eip.status, acaoPerda: this.robo.fieldbus.eip.acaoPerda, permitirExplicito: this.robo.fieldbus.permitirExplicito,
      ip: this.ip, mascara: itf.mascara, mac: itf.mac, erro: this.erro, sessoesAbertas: this.sessoes.size, contadores: this.cont,
      identidade: { vendor: VENDOR, tipo: TIPO_DISP, produto: COD_PROD, revisao: REV.join('.'), nome: NOME, serie: this.serial },
      conexoes: this.conexoes.map(c => ({
        tipo: c.tipo, remoto: c.remoto, porta: c.porta, rpiOT: c.rpiOT / 1000, rpiTO: c.rpiTO / 1000, timeoutMs: c.timeoutMs, mult: c.mult, rx: c.rx, tx: c.tx, run: c.run, multicast: c.multicast,
        desde: c.desde, idOT: c.idOT, idTO: c.idTO, tamOT: c.tamOT, tamTO: c.tamTO, cabecalhoRunIdle: c.headerOT, grande: c.grande, chave: c.chave, semDadosMs: Date.now() - c.ultimoRx,
        medidas: this._medidas(c), perdidos: c.est.perdidos, atrasados: c.est.atrasados, foraDeOrdem: c.est.foraDeOrdem, bytesRx: c.est.bytesRx, bytesTx: c.est.bytesTx, trocasRun: c.est.trocasRun,
      })),
      monitor: this.monitor.slice(-60),
      t2o: [...montarT2O(this.robo)], o2t: this._ultimoO2T ? [...this._ultimoO2T] : null, t: Date.now(),
    };
  }
}

// ============================================================================
//  SCANNER (CLP virtual) — usado pela página "CLP virtual" e pela ferramenta de teste
// ============================================================================
class ScannerEIP extends EventEmitter {
  constructor(hub) {
    super();
    this.hub = hub;
    this.estadoTxt = 'desconectado';
    this.o2t = codificarO2T({});
    this.t2o = null; this.rxCont = 0; this.run = true;
  }
  _req(cmd, dados) {
    return new Promise((res, rej) => {
      const ctx = Buffer.alloc(8); ctx.writeUInt32LE((Math.random() * 0xffffffff) >>> 0, 0);
      const pkt = encap(cmd, this.sessao || 0, 0, ctx, dados);
      const t = setTimeout(() => { this.sock.removeListener('data', ouvir); rej(new Error('timeout na resposta TCP')); }, 3000);
      let buf = Buffer.alloc(0);
      const ouvir = (d) => {
        buf = Buffer.concat([buf, d]);
        if (buf.length < 24 || buf.length < 24 + buf.readUInt16LE(2)) return;
        clearTimeout(t); this.sock.removeListener('data', ouvir); res(buf);
      };
      this.sock.on('data', ouvir);
      this.sock.write(pkt);
    });
  }
  async conectar(host, op = {}) {
    if (this.sock) await this.desconectar();
    this.host = host;
    const rpi = (op.rpi || 20) * 1000;
    this.estadoTxt = 'conectando';
    // [HUB] Com o robô num IP próprio (SIM_IP), o CLP virtual sai por esse mesmo IP. Assim o adapter devolve o I/O cíclico
    // para o endereço em que a porta UDP 2222 está aberta; sem isso o sistema podia escolher outro endereço de origem e o CLP virtual não recebia nada.
    const origem = this.hub && this.hub.host && this.hub.host !== '0.0.0.0' && host === this.hub.host ? { localAddress: this.hub.host } : {};
    this.sock = net.connect({ host, port: PORTA_ENCAP, ...origem });
    await new Promise((res, rej) => { this.sock.once('connect', res); this.sock.once('error', rej); });
    this.sock.on('error', () => {});
    let r = await this._req(CMD.REGISTER_SESSION, Buffer.from([1, 0, 0, 0]));
    if (r.readUInt32LE(8) !== 0) throw new Error('RegisterSession recusado');
    this.sessao = r.readUInt32LE(4);
    // identidade
    try {
      r = await this._req(CMD.LIST_IDENTITY, Buffer.alloc(0));
      const it = lerCpf(r, 24)[0].dados;
      const nl = it[32];
      this.identidade = { vendor: it.readUInt16LE(18), tipo: it.readUInt16LE(20), produto: it.readUInt16LE(22), rev: `${it[24]}.${it[25]}`, serial: it.readUInt32LE(28).toString(16), nome: it.subarray(33, 33 + nl).toString() };
    } catch (e) { /* opcional */ }
    // Forward Open
    const tipo = op.tipo || 'owner';
    const pOT = tipo === 'owner' ? ASM_O2T : tipo === 'input' ? ASM_HB_INPUT : ASM_HB_LISTEN;
    const tamOT = tipo === 'owner' ? TAM_O2T + 6 : 0;
    const tamTO = TAM_T2O + 2;
    this.idTO = ((Math.random() * 0xffffff) | 0x10000000) >>> 0;
    this.serial = (Math.random() * 0xffff) | 0; this.origSerial = 0x5A5A0001;
    const fo = Buffer.alloc(36);
    let o = 0;
    fo[o++] = 0x0A; fo[o++] = 0x0E;
    fo.writeUInt32LE(0, o); o += 4; fo.writeUInt32LE(this.idTO, o); o += 4;
    fo.writeUInt16LE(this.serial, o); o += 2; fo.writeUInt16LE(0x1234, o); o += 2; fo.writeUInt32LE(this.origSerial, o); o += 4;
    fo[o] = 2; o += 4; // multiplicador de timeout x16
    fo.writeUInt32LE(rpi, o); o += 4; fo.writeUInt16LE(0x4000 | 0x0400 * 0 | tamOT, o); o += 2; // P2P, fixo
    fo.writeUInt32LE(rpi, o); o += 4; fo.writeUInt16LE((op.multicast ? 0x2000 : 0x4000) | tamTO, o); o += 2;
    fo[o++] = 0x01; // classe 1, gatilho cíclico
    const cam = Buffer.from([0x20, 0x04, 0x24, ASM_CFG, 0x2C, pOT, 0x2C, ASM_T2O]);
    fo[o++] = cam.length / 2;
    const mr = Buffer.concat([Buffer.from([0x54, 0x02, 0x20, 0x06, 0x24, 0x01]), fo.subarray(0, o), cam]);
    const corpo = Buffer.concat([Buffer.alloc(6), cpf([{ tipo: 0, dados: Buffer.alloc(0) }, { tipo: 0xB2, dados: mr }])]);
    r = await this._req(CMD.SEND_RR_DATA, corpo);
    const itens = lerCpf(r, 30);
    const resp = itens.find(i => i.tipo === 0xB2).dados;
    if (resp[2] !== 0) {
      const ext = resp[3] ? resp.readUInt16LE(4) : 0;
      this.estadoTxt = 'erro';
      throw new Error(`Forward Open recusado: status 0x${resp[2].toString(16)} / 0x${ext.toString(16).padStart(4, '0')}`);
    }
    const d = resp.subarray(4 + resp[3] * 2);
    this.idOT = d.readUInt32LE(0); this.idTOResp = d.readUInt32LE(4);
    const sa = itens.find(i => i.tipo === 0x8001);
    if (sa) { this.multicast = u32ParaIp(sa.dados.readUInt32BE(4)); this.hub.entrarMulticast(this.multicast); }
    this.tipo = tipo; this.rpi = rpi / 1000;
    this.hub.rota(this.idTOResp, (dados) => {
      this.t2o = dados.subarray(2, 2 + TAM_T2O); this.rxCont++; this.ultimoRx = Date.now();
      this.emit('t2o', this.t2o);
    });
    this.seq = 0; this.seqEnc = 0;
    this.timer = setInterval(() => this._enviarO2T(), this.rpi);
    this.estadoTxt = 'conectado';
    this.ultimoRx = Date.now();
    this._vigia = setInterval(() => {
      if (this.estadoTxt === 'conectado' && Date.now() - this.ultimoRx > Math.max(200, this.rpi * 16)) { this.estadoTxt = 'timeout T->O'; this.emit('timeout'); }
      else if (this.estadoTxt === 'timeout T->O' && Date.now() - this.ultimoRx < 100) this.estadoTxt = 'conectado';
    }, 50);
    return { idOT: this.idOT, idTO: this.idTOResp, identidade: this.identidade, multicast: this.multicast };
  }
  _enviarO2T() {
    this.seq = (this.seq + 1) & 0xffff; this.seqEnc = (this.seqEnc + 1) >>> 0;
    const end = Buffer.alloc(8); end.writeUInt32LE(this.idOT, 0); end.writeUInt32LE(this.seqEnc, 4);
    let dados;
    if (this.tipo === 'owner') {
      const h = Buffer.alloc(6); h.writeUInt16LE(this.seq, 0); h.writeUInt32LE(this.run ? 1 : 0, 2);
      dados = Buffer.concat([h, this.o2t]);
    } else dados = Buffer.from([this.seq & 255, this.seq >> 8]);
    this.hub.enviar(cpf([{ tipo: 0x8002, dados: end }, { tipo: 0xB1, dados }]), PORTA_IO, this.host);
  }
  definirO2T(obj) { this.o2t = codificarO2T(obj); }
  async desconectar() {
    clearInterval(this.timer); clearInterval(this._vigia);
    if (this.sock && this.sessao && this.idOT !== undefined) {
      try {
        const fc = Buffer.alloc(12 + 8);
        fc[0] = 0x0A; fc[1] = 0x0E; fc.writeUInt16LE(this.serial, 2); fc.writeUInt16LE(0x1234, 4); fc.writeUInt32LE(this.origSerial, 6);
        fc[10] = 4; fc[11] = 0; Buffer.from([0x20, 0x04, 0x24, 0x01, 0x2C, 0x70, 0x2C, 0x64]).copy(fc, 12);
        const mr = Buffer.concat([Buffer.from([0x4E, 0x02, 0x20, 0x06, 0x24, 0x01]), fc]);
        await this._req(CMD.SEND_RR_DATA, Buffer.concat([Buffer.alloc(6), cpf([{ tipo: 0, dados: Buffer.alloc(0) }, { tipo: 0xB2, dados: mr }])]));
        await this._req(CMD.UNREGISTER_SESSION, Buffer.alloc(0)).catch(() => {});
      } catch (e) { /* */ }
    }
    if (this.idTOResp) this.hub.semRota(this.idTOResp);
    if (this.sock) this.sock.destroy();
    this.sock = null; this.sessao = null; this.idOT = undefined; this.t2o = null;
    this.estadoTxt = 'desconectado';
  }
  estado() { return { estado: this.estadoTxt, host: this.host, tipo: this.tipo, rpi: this.rpi, rx: this.rxCont, identidade: this.identidade, multicast: this.multicast, t2o: this.t2o ? decodificarT2O(this.t2o) : null, t2oBytes: this.t2o ? [...this.t2o.subarray(0, 64)] : null, run: this.run }; }
}

module.exports = { AdapterEIP, ScannerEIP, HubIO, montarT2O, aplicarO2T, decodificarT2O, codificarO2T, ipLocal, TAM_T2O, TAM_O2T };
