/**
 * SERVIDOR MODBUS TCP mínimo — escrito à mão, sem dependência. É usado pelo CLP de teste interno.
 * Quatro áreas (vetores). Área ausente (null) ou endereço fora do vetor responde EXCEÇÃO 2.
 *   coils        FC1 lê · FC5 / FC15 escrevem        entradasBit  FC2 lê
 *   holding      FC3 lê · FC6 / FC16 escrevem        entradasReg  FC4 lê
 */
'use strict';
const net = require('net');

class ServidorModbus {
  constructor(areas) { this.a = areas; this.srv = null; this.socks = new Set(); }

  ouvir(host, porta) {
    return new Promise((ok, erro) => {
      const srv = net.createServer(s => {
        this.socks.add(s); let buf = Buffer.alloc(0);
        s.on('data', d => {
          buf = Buffer.concat([buf, d]);
          while (buf.length >= 8) {
            const tam = buf.readUInt16BE(4);
            if (buf.length < 6 + tam) return;
            const q = buf.subarray(0, 6 + tam); buf = buf.subarray(6 + tam);
            const r = this.responder(q.subarray(7));
            const cab = Buffer.from(q.subarray(0, 7)); cab.writeUInt16BE(r.length + 1, 4);
            s.write(Buffer.concat([cab, r]));
          }
        });
        s.on('error', () => {}); s.on('close', () => this.socks.delete(s));
      });
      srv.once('error', erro);
      srv.listen(porta, host, () => { this.srv = srv; srv.removeListener('error', erro); ok(); });
    });
  }
  fechar() { for (const s of this.socks) s.destroy(); this.srv?.close(); this.srv = null; }

  responder(p) {
    const fc = p[0], exc = c => Buffer.from([fc | 0x80, c]);
    const fora = (v, e, n) => !v || n < 1 || e + n > v.length;
    try {
      const e = p.readUInt16BE(1);
      if (fc === 1 || fc === 2) {
        const v = fc === 1 ? this.a.coils : this.a.entradasBit, n = p.readUInt16BE(3);
        if (fora(v, e, n)) return exc(2);
        const r = Buffer.alloc(2 + Math.ceil(n / 8)); r[0] = fc; r[1] = r.length - 2;
        for (let i = 0; i < n; i++) if (v[e + i]) r[2 + (i >> 3)] |= 1 << (i & 7);
        return r;
      }
      if (fc === 3 || fc === 4) {
        const v = fc === 3 ? this.a.holding : this.a.entradasReg, n = p.readUInt16BE(3);
        if (fora(v, e, n)) return exc(2);
        const r = Buffer.alloc(2 + n * 2); r[0] = fc; r[1] = n * 2;
        for (let i = 0; i < n; i++) r.writeUInt16BE(v[e + i] & 0xFFFF, 2 + i * 2);
        return r;
      }
      if (fc === 5) { if (fora(this.a.coils, e, 1)) return exc(2); this.a.coils[e] = p.readUInt16BE(3) === 0xFF00; return Buffer.from(p.subarray(0, 5)); }
      if (fc === 6) { if (fora(this.a.holding, e, 1)) return exc(2); this.a.holding[e] = p.readUInt16BE(3); return Buffer.from(p.subarray(0, 5)); }
      if (fc === 15) {
        const n = p.readUInt16BE(3); if (fora(this.a.coils, e, n)) return exc(2);
        for (let i = 0; i < n; i++) this.a.coils[e + i] = !!(p[6 + (i >> 3)] & (1 << (i & 7)));
        return Buffer.from(p.subarray(0, 5));
      }
      if (fc === 16) {
        const n = p.readUInt16BE(3); if (fora(this.a.holding, e, n)) return exc(2);
        for (let i = 0; i < n; i++) this.a.holding[e + i] = p.readUInt16BE(6 + i * 2);
        return Buffer.from(p.subarray(0, 5));
      }
      return exc(1);
    } catch { return exc(3); }
  }
}

module.exports = { ServidorModbus };
