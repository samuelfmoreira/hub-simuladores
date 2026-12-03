/*
 * ============================================================================
 *  SERVIDOR MODBUS TCP DO UR5e  (porta 502 — "MODBUS Server" da UR)
 * ============================================================================
 *  Mapa de endereços conforme o documento oficial da UR "ModBus Server Data"
 *  (artigo de suporte "Modbus Server - 16377"). Endereçamento base 0.
 *  O "Unit Identifier / Slave ID" é IGNORADO (igual ao robô real).
 *  Para clientes Siemens, o endereço x também é refletido em 10000+x,
 *  20000+x, 30000+x e 40000+x, e o endereço 0 também em 9999.
 *
 *  Funções aceitas: 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x0F, 0x10
 *  (registradores de 16 bits: 0x03/0x04/0x06/0x10 — bits: 0x01/0x02/0x05/0x0F)
 * ============================================================================
 */
'use strict';
const net = require('net');
const { MODO_SEG } = require('./robo.js');

const TWO_PI = 2 * Math.PI;
const i16 = (v) => { v = Math.round(v); v = Math.max(-32768, Math.min(32767, v)); return v & 0xffff; };
const u16 = (v) => Math.max(0, Math.min(65535, Math.round(v))) & 0xffff;

class ModbusServidorUR {
  constructor(robo, opcoes = {}) {
    this.robo = robo;
    this.porta = opcoes.porta || 502;
    this.host = opcoes.host || '0.0.0.0';
    this.clientes = new Map();
    this.monitor = [];       // últimas transações (para o "Monitor" didático)
    this.totalReq = 0;
    this.portaReal = null;
    robo.modbusServidor = this;
  }

  iniciar(cb) {
    const tentar = (porta, fallback) => {
      const srv = net.createServer((s) => this._conexao(s));
      srv.on('error', (e) => {
        if ((e.code === 'EACCES' || e.code === 'EADDRINUSE') && fallback) {
          console.log(`[Modbus] Porta ${porta} indisponível (${e.code}). Usando ${fallback}.`);
          tentar(fallback, null);
        } else { console.log('[Modbus] Erro no servidor:', e.message); this.erro = e.message; if (cb) cb(e); }
      });
      srv.listen(porta, this.host, () => {
        this.portaReal = porta; this.srv = srv;
        console.log(`[Modbus] Servidor Modbus TCP do robô em ${this.host}:${porta}`);
        this.robo.registrar('info', `Servidor MODBUS TCP ativo na porta ${porta}.`, 'Modbus');
        if (cb) cb(null, porta);
      });
    };
    tentar(this.porta, this.porta === 502 ? 5020 : null);
  }

  _conexao(sock) {
    const id = `${sock.remoteAddress.replace('::ffff:', '')}:${sock.remotePort}`;
    const info = { id, desde: Date.now(), req: 0, ultimo: Date.now() };
    this.clientes.set(id, info);
    this.robo.registrar('info', `Cliente Modbus conectado: ${id}`, 'Modbus');
    let buf = Buffer.alloc(0);
    sock.setNoDelay(true);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 7) {
        const len = buf.readUInt16BE(4);
        if (buf.length < 6 + len) break;
        const quadro = buf.subarray(0, 6 + len);
        buf = buf.subarray(6 + len);
        if (!this.robo.fieldbus.modbusServidor.habilitado) continue;
        const resp = this._tratar(quadro, info);
        if (resp) sock.write(resp);
      }
    });
    const fim = () => { if (this.clientes.delete(id)) this.robo.registrar('info', `Cliente Modbus desconectado: ${id}`, 'Modbus'); };
    sock.on('close', fim);
    sock.on('error', fim);
  }

  _tratar(q, info) {
    const tid = q.readUInt16BE(0), uid = q.readUInt8(6), fc = q.readUInt8(7);
    const pdu = q.subarray(8);
    info.req++; info.ultimo = Date.now(); this.totalReq++;
    let resp;
    let desc = '';
    const exc = (code) => { resp = Buffer.from([fc | 0x80, code]); desc += ` -> EXCEÇÃO ${code}`; };
    try {
      if (fc === 0x03 || fc === 0x04) {
        const a = pdu.readUInt16BE(0), n = pdu.readUInt16BE(2);
        desc = `${fc === 3 ? 'Ler Holding' : 'Ler Input'} reg ${a} x${n}`;
        if (n < 1 || n > 125) exc(3);
        else {
          resp = Buffer.alloc(2 + n * 2);
          resp[0] = fc; resp[1] = n * 2;
          const vals = [];
          for (let i = 0; i < n; i++) { const v = this.lerRegistrador(this._norm(a + i)); vals.push(v); resp.writeUInt16BE(v, 2 + i * 2); }
          desc += ` = [${vals.slice(0, 8).join(', ')}${n > 8 ? ', ...' : ''}]`;
        }
      } else if (fc === 0x06) {
        const a = pdu.readUInt16BE(0), v = pdu.readUInt16BE(2);
        desc = `Escrever reg ${a} = ${v}`;
        const ok = this.escreverRegistrador(this._norm(a), v);
        if (!ok) desc += ' (somente leitura: ignorado)';
        resp = Buffer.from(pdu.subarray(0, 4)); resp = Buffer.concat([Buffer.from([fc]), resp]);
      } else if (fc === 0x10) {
        const a = pdu.readUInt16BE(0), n = pdu.readUInt16BE(2);
        desc = `Escrever ${n} reg a partir de ${a}`;
        if (n < 1 || n > 123) exc(3);
        else {
          for (let i = 0; i < n; i++) this.escreverRegistrador(this._norm(a + i), pdu.readUInt16BE(5 + i * 2));
          resp = Buffer.alloc(5); resp[0] = fc; resp.writeUInt16BE(a, 1); resp.writeUInt16BE(n, 3);
        }
      } else if (fc === 0x01 || fc === 0x02) {
        const a = pdu.readUInt16BE(0), n = pdu.readUInt16BE(2);
        desc = `${fc === 1 ? 'Ler Coils' : 'Ler Entradas discretas'} ${a} x${n}`;
        if (n < 1 || n > 2000) exc(3);
        else {
          const nb = Math.ceil(n / 8);
          resp = Buffer.alloc(2 + nb); resp[0] = fc; resp[1] = nb;
          for (let i = 0; i < n; i++) if (this.lerBit(this._norm(a + i))) resp[2 + (i >> 3)] |= 1 << (i & 7);
        }
      } else if (fc === 0x05) {
        const a = pdu.readUInt16BE(0), v = pdu.readUInt16BE(2);
        desc = `Escrever coil ${a} = ${v === 0xff00 ? 1 : 0}`;
        if (v !== 0xff00 && v !== 0x0000) exc(3);
        else { this.escreverBit(this._norm(a), v === 0xff00); resp = Buffer.concat([Buffer.from([fc]), pdu.subarray(0, 4)]); }
      } else if (fc === 0x0f) {
        const a = pdu.readUInt16BE(0), n = pdu.readUInt16BE(2);
        desc = `Escrever ${n} coils a partir de ${a}`;
        for (let i = 0; i < n; i++) this.escreverBit(this._norm(a + i), !!(pdu[5 + (i >> 3)] & (1 << (i & 7))));
        resp = Buffer.alloc(5); resp[0] = fc; resp.writeUInt16BE(a, 1); resp.writeUInt16BE(n, 3);
      } else { desc = `Função 0x${fc.toString(16)}`; exc(1); }
    } catch (e) { exc(3); }
    this.monitor.push({ t: Date.now(), cli: info.id, fc, uid, desc });
    if (this.monitor.length > 60) this.monitor.shift();
    const out = Buffer.alloc(7 + resp.length);
    out.writeUInt16BE(tid, 0); out.writeUInt16BE(0, 2); out.writeUInt16BE(resp.length + 1, 4); out[6] = uid;
    resp.copy(out, 7);
    return out;
  }

  _norm(a) {
    if (a === 9999) return 0;
    if (a >= 10000 && a < 50000) return a % 10000;
    return a;
  }

  // ------------------------------------------------------------------
  //  REGISTRADORES DE 16 BITS
  // ------------------------------------------------------------------
  _escalaAI(a) { return a.dom === 'V' ? u16(a.v / 10 * 65535) : u16((a.v - 4) / 16 * 65535); }

  lerRegistrador(a) {
    const r = this.robo, io = r.io, st = r;
    const bits = (arr) => arr.reduce((acc, b, i) => acc | (b ? 1 << i : 0), 0);
    if (a >= 128 && a <= 255) return r.reg.porta[a - 128] & 0xffff;
    switch (a) {
      case 0: return bits(io.di) | (io.tdi[0] ? 1 << 8 : 0) | (io.tdi[1] ? 1 << 9 : 0);
      case 1: return bits(io.do) | (io.tdo[0] ? 1 << 8 : 0) | (io.tdo[1] ? 1 << 9 : 0);
      case 2: case 3: return 0;
      case 4: return this._escalaAI(io.ai[0]);   case 5: return io.ai[0].dom === 'V' ? 1 : 0;
      case 6: return this._escalaAI(io.ai[1]);   case 7: return io.ai[1].dom === 'V' ? 1 : 0;
      case 8: return this._escalaAI(io.tai[0]);  case 9: return io.tai[0].dom === 'V' ? 1 : 0;
      case 10: return this._escalaAI(io.tai[1]); case 11: return io.tai[1].dom === 'V' ? 1 : 0;
      case 16: return this._escalaAI(io.ao[0]);  case 17: return io.ao[0].dom === 'V' ? 1 : 0;
      case 18: return this._escalaAI(io.ao[1]);  case 19: return io.ao[1].dom === 'V' ? 1 : 0;
      case 20: return io.tensaoFerramenta;
      case 21: return bits(io.tdi);
      case 22: return bits(io.tdo);
      case 30: return bits(io.ci);
      case 31: return bits(io.co);
      case 256: return r.versao.maior;
      case 257: return r.versao.menor;
      case 258: return st.modoRobo;
      case 260: return st.modoRobo >= 4 ? 1 : 0;
      case 261: return st.modoSeg === MODO_SEG.PROTECTIVE_STOP ? 1 : 0;
      case 262: return r.emergenciaAtiva() ? 1 : 0;
      case 263: return r.botaoTeach ? 1 : 0;
      case 264: return r.botaoPower ? 1 : 0;
      case 265: return (r.bitsStatusSeg() & 1024) ? 1 : 0;
      case 266: return st.modoSeg;
      case 450: return u16(r.correnteRobo * 1000);
      case 451: return u16(r.correnteIO * 1000);
      case 768: return r.modoFerramenta;
      case 769: return u16(r.temperaturaFerramenta || 0);
      case 770: return u16((r.correnteFerramenta || 0) * 1000);
    }
    if (a >= 270 && a <= 275) { const q = r.q[a - 270]; const m = ((q % TWO_PI) + TWO_PI) % TWO_PI; return u16(m * 1000) % 6284; }
    if (a >= 280 && a <= 285) return i16(r.qd[a - 280] * 1000);
    if (a >= 290 && a <= 295) return i16(r.correntes[a - 290] * 1000);
    if (a >= 300 && a <= 305) return u16(r.temperaturas[a - 300]);
    if (a >= 310 && a <= 315) return r.modosJunta[a - 310];
    if (a >= 320 && a <= 325) return Math.floor(r.q[a - 320] / TWO_PI) & 0xffff; // nº de voltas (-1 = 65535)
    if (a >= 400 && a <= 405) { const p = r.poseTcp(); return a <= 402 ? i16(p[a - 400] * 10000) : i16(p[a - 400] * 1000); }
    if (a >= 410 && a <= 415) { const v = r.velTcp; return a <= 412 ? i16(v[a - 410] * 1000) : i16((v[a - 410] || 0) * 1000); }
    if (a >= 420 && a <= 425) { const t = r.tcpOffset; return a <= 422 ? i16(t[a - 420] * 1000) : i16(t[a - 420] * 1000); }
    return 0;
  }

  escreverRegistrador(a, v) {
    const r = this.robo, io = r.io;
    if (a >= 128 && a <= 255) { r.reg.porta[a - 128] = v & 0xffff; return true; }
    const setBits = (tipo, n, val) => { for (let i = 0; i < n; i++) r.setSaida(tipo, i, !!(val & (1 << i)), 'modbus'); };
    switch (a) {
      case 1: setBits('do', 8, v); r.setSaida('tdo', 0, !!(v & 256), 'modbus'); r.setSaida('tdo', 1, !!(v & 512), 'modbus'); return true;
      case 5: io.ai[0].dom = v ? 'V' : 'mA'; return true;
      case 7: io.ai[1].dom = v ? 'V' : 'mA'; return true;
      case 9: io.tai[0].dom = v ? 'V' : 'mA'; return true;
      case 11: io.tai[1].dom = v ? 'V' : 'mA'; return true;
      case 16: r.setAnalogica(0, io.ao[0].dom === 'V' ? v / 65535 * 10 : 4 + v / 65535 * 16); return true;
      case 17: io.ao[0].dom = v ? 'V' : 'mA'; return true;
      case 18: r.setAnalogica(1, io.ao[1].dom === 'V' ? v / 65535 * 10 : 4 + v / 65535 * 16); return true;
      case 19: io.ao[1].dom = v ? 'V' : 'mA'; return true;
      case 20: if ([0, 12, 24].includes(v)) io.tensaoFerramenta = v; return true;
      case 22: setBits('tdo', 2, v); return true;
      case 31: setBits('co', 8, v); return true;
    }
    return false;
  }

  // ------------------------------------------------------------------
  //  MAPA DE BITS (coils / entradas discretas)
  // ------------------------------------------------------------------
  lerBit(a) {
    const r = this.robo;
    if (a <= 15) return !!(this.lerRegistrador(0) & (1 << a));
    if (a <= 31) return !!(this.lerRegistrador(1) & (1 << (a - 16)));
    if (a >= 128 && a <= 135) return r.io.ci[a - 128];
    if (a >= 136 && a <= 143) return r.io.co[a - 136];
    if (a >= 260 && a <= 265) return !!this.lerRegistrador(a);
    if (a >= 300 && a <= 427) return r.reg.inBool[a - 300];
    if (a >= 500 && a <= 627) return r.reg.outBool[a - 500];
    return false;
  }
  escreverBit(a, v) {
    const r = this.robo;
    if (a >= 16 && a <= 23) return r.setSaida('do', a - 16, v, 'modbus');
    if (a === 24 || a === 25) return r.setSaida('tdo', a - 24, v, 'modbus');
    if (a >= 136 && a <= 143) return r.setSaida('co', a - 136, v, 'modbus');
    if (a >= 300 && a <= 427) { r.reg.inBool[a - 300] = v; return true; }
    if (a >= 500 && a <= 627) { r.reg.outBool[a - 500] = v; return true; }
    return false;
  }

  estado() {
    return { porta: this.portaReal, habilitado: this.robo.fieldbus.modbusServidor.habilitado, clientes: [...this.clientes.values()], totalReq: this.totalReq, monitor: this.monitor.slice(-25) };
  }
}

module.exports = { ModbusServidorUR };
