/*
 * ============================================================================
 *  MESTRE MODBUS TCP mínimo (usado pelo CLP virtual no modo "CLP comanda a célula")
 * ============================================================================
 *  Uma conexão, uma requisição por vez (fila). Reconecta sozinho.
 *  Endereços base 0. Funções: 01, 02, 03, 04, 05, 06, 0F, 10.
 * ============================================================================
 */
'use strict';
const net = require('net');

class MestreModbus {
  constructor(host, porta, uid = 1) {
    this.host = host; this.porta = porta; this.uid = uid;
    this.sock = null; this.conectado = false; this.tid = 0;
    this.fila = []; this.atual = null; this.buf = Buffer.alloc(0);
    this.erro = null; this.fechado = false;
  }

  conectar() {
    if (this.sock || this.fechado) return;
    const s = net.createConnection({ host: this.host, port: this.porta });
    this.sock = s; s.setNoDelay(true);
    s.on('connect', () => { this.conectado = true; this.erro = null; this._proxima(); });
    s.on('data', (d) => this._dados(d));
    const fim = (e) => {
      if (e) this.erro = e.message;
      this.conectado = false; this.sock = null; this.buf = Buffer.alloc(0);
      if (this.atual) { clearTimeout(this.atual.to); this.atual.rej(new Error(this.erro || 'conexão encerrada')); this.atual = null; }
      for (const r of this.fila.splice(0)) r.rej(new Error('sem conexão'));
      if (!this.fechado) setTimeout(() => this.conectar(), 1000);
    };
    s.on('error', fim); s.on('close', () => fim());
  }
  fechar() { this.fechado = true; if (this.sock) this.sock.destroy(); }

  _req(fc, dados) {
    return new Promise((res, rej) => {
      if (!this.conectado) { this.conectar(); return rej(new Error('sem conexão')); }
      this.fila.push({ fc, dados, res, rej });
      this._proxima();
    });
  }
  _proxima() {
    if (this.atual || !this.conectado || !this.fila.length) return;
    const r = this.atual = this.fila.shift();
    r.tid = this.tid = (this.tid + 1) & 0xffff;
    const pdu = Buffer.concat([Buffer.from([r.fc]), r.dados]);
    const h = Buffer.alloc(7); h.writeUInt16BE(r.tid, 0); h.writeUInt16BE(0, 2); h.writeUInt16BE(pdu.length + 1, 4); h[6] = this.uid;
    r.to = setTimeout(() => { if (this.atual === r) { this.atual = null; r.rej(new Error('tempo esgotado')); this._proxima(); } }, 1000);
    this.sock.write(Buffer.concat([h, pdu]));
  }
  _dados(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 7) {
      const len = this.buf.readUInt16BE(4);
      if (this.buf.length < 6 + len) return;
      const tid = this.buf.readUInt16BE(0), pdu = this.buf.subarray(7, 6 + len);
      this.buf = this.buf.subarray(6 + len);
      const r = this.atual;
      if (!r || r.tid !== tid) continue;
      clearTimeout(r.to); this.atual = null;
      if (pdu[0] & 0x80) r.rej(new Error('exceção Modbus ' + pdu[1])); else r.res(pdu);
      this._proxima();
    }
  }

  static _ab(a, n) { const b = Buffer.alloc(4); b.writeUInt16BE(a, 0); b.writeUInt16BE(n, 2); return b; }
  async lerBits(fc, a, n) {
    const p = await this._req(fc, MestreModbus._ab(a, n));
    return Array.from({ length: n }, (_, i) => !!(p[2 + (i >> 3)] & (1 << (i & 7))));
  }
  lerCoils(a, n) { return this.lerBits(0x01, a, n); }
  lerEntradas(a, n) { return this.lerBits(0x02, a, n); }
  async lerRegs(fc, a, n) { const p = await this._req(fc, MestreModbus._ab(a, n)); return Array.from({ length: n }, (_, i) => p.readUInt16BE(2 + i * 2)); }
  lerHolding(a, n) { return this.lerRegs(0x03, a, n); }
  lerInput(a, n) { return this.lerRegs(0x04, a, n); }
  escreverCoil(a, v) { const b = Buffer.alloc(4); b.writeUInt16BE(a, 0); b.writeUInt16BE(v ? 0xff00 : 0, 2); return this._req(0x05, b); }
  escreverCoils(a, vals) {
    const nb = Math.ceil(vals.length / 8), b = Buffer.alloc(5 + nb);
    b.writeUInt16BE(a, 0); b.writeUInt16BE(vals.length, 2); b[4] = nb;
    vals.forEach((v, i) => { if (v) b[5 + (i >> 3)] |= 1 << (i & 7); });
    return this._req(0x0f, b);
  }
  escreverRegs(a, vals) {
    const b = Buffer.alloc(5 + vals.length * 2);
    b.writeUInt16BE(a, 0); b.writeUInt16BE(vals.length, 2); b[4] = vals.length * 2;
    vals.forEach((v, i) => b.writeUInt16BE(v & 0xffff, 5 + i * 2));
    return this._req(0x10, b);
  }
}

module.exports = { MestreModbus };
