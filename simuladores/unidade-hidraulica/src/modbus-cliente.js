'use strict';
/**
 * Cliente (mestre) Modbus TCP mínimo, escrito à mão, sem dependências.
 * Um pedido por vez, com tempo limite. Exceção do CLP vira erro com .modbusCode (2 = endereço ilegal).
 */
const net = require('net');

class ClienteModbus {
  constructor({ host, port = 502, unitId = 1, timeoutMs = 1000, aoFechar = () => {} } = {}) {
    this.o = { host, port, unitId, timeoutMs }; this.aoFechar = aoFechar;
    this.socket = null; this.conectado = false; this.tid = 0; this.rx = Buffer.alloc(0); this.espera = null; this.fila = Promise.resolve();
  }
  conectar() {
    return new Promise((resolve, reject) => {
      const s = net.createConnection({ host: this.o.host, port: this.o.port }); this.socket = s; s.setNoDelay(true);
      let decidido = false;
      const t = setTimeout(() => s.destroy(new Error(`sem resposta de ${this.o.host}:${this.o.port}`)), 2000);
      s.once('connect', () => { decidido = true; clearTimeout(t); this.conectado = true; resolve(); });
      s.on('data', (d) => this.receber(d));
      s.on('error', (e) => { if (!decidido) { decidido = true; clearTimeout(t); reject(e); } });
      s.on('close', () => {
        clearTimeout(t); const estava = this.conectado; this.conectado = false; this.socket = null;
        if (this.espera) { const w = this.espera; this.espera = null; clearTimeout(w.t); w.reject(new Error('conexão encerrada')); }
        if (!decidido) { decidido = true; reject(new Error('conexão recusada')); }
        if (estava) this.aoFechar();
      });
    });
  }
  fechar() { if (this.socket) this.socket.destroy(); }
  receber(d) {
    this.rx = Buffer.concat([this.rx, d]);
    while (this.rx.length >= 8) {
      const len = this.rx.readUInt16BE(4); if (len < 2 || len > 260) { this.fechar(); return; }
      if (this.rx.length < 6 + len) return;
      const q = this.rx.subarray(0, 6 + len); this.rx = this.rx.subarray(6 + len);
      const w = this.espera; if (!w || q.readUInt16BE(0) !== w.tid) continue;
      this.espera = null; clearTimeout(w.t);
      if (q[7] & 0x80) { const e = new Error(`exceção Modbus ${q[8]}`); e.modbusCode = q[8]; w.reject(e); } else w.resolve(q.subarray(8));
    }
  }
  /** Envia um pedido e devolve os dados da resposta (sem o código da função). */
  pedir(fc, corpo) {
    const fazer = () => new Promise((resolve, reject) => {
      if (!this.conectado) return reject(new Error('sem conexão com o CLP'));
      const tid = this.tid = (this.tid + 1) & 0xFFFF, h = Buffer.alloc(8);
      h.writeUInt16BE(tid, 0); h.writeUInt16BE(0, 2); h.writeUInt16BE(corpo.length + 2, 4); h[6] = this.o.unitId; h[7] = fc;
      this.espera = { tid, resolve, reject, t: setTimeout(() => { this.espera = null; const e = new Error('o CLP não respondeu a tempo'); e.timeout = true; reject(e); }, this.o.timeoutMs) };
      this.socket.write(Buffer.concat([h, corpo]));
    });
    const p = this.fila.then(fazer, fazer); this.fila = p.catch(() => {}); return p;
  }
  async lerBits(fc, a, n) { const d = await this.pedir(fc, Buffer.from([a >> 8, a & 255, n >> 8, n & 255])); const v = []; for (let i = 0; i < n; i++) v.push((d[1 + (i >> 3)] >> (i & 7)) & 1); return v; }
  escreverCoils(a, bits) {
    const n = bits.length, nb = Math.ceil(n / 8), b = Buffer.alloc(5 + nb); b.writeUInt16BE(a, 0); b.writeUInt16BE(n, 2); b[4] = nb;
    bits.forEach((v, i) => { if (v) b[5 + (i >> 3)] |= 1 << (i & 7); });
    return this.pedir(15, b);
  }
  escreverRegs(a, vals) {
    const n = vals.length, b = Buffer.alloc(5 + n * 2); b.writeUInt16BE(a, 0); b.writeUInt16BE(n, 2); b[4] = n * 2;
    vals.forEach((v, i) => b.writeUInt16BE(v & 0xFFFF, 5 + i * 2));
    return this.pedir(16, b);
  }
}
module.exports = { ClienteModbus };
