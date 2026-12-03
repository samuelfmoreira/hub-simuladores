/*
 * Originador EtherNet/IP mínimo (o papel do CLP), usado pelos testes em tools/.
 * Fala com o adapter por soquetes de verdade e não usa nenhum código do simulador.
 */
'use strict';
const net = require('net');

function encap(cmd, sessao, dados) { const h = Buffer.alloc(24); h.writeUInt16LE(cmd, 0); h.writeUInt16LE(dados.length, 2); h.writeUInt32LE(sessao, 4); return Buffer.concat([h, dados]); }
function cpf(itens) { const p = [Buffer.from([itens.length, 0])]; for (const [t, d] of itens) { const h = Buffer.alloc(4); h.writeUInt16LE(t, 0); h.writeUInt16LE(d.length, 2); p.push(h, d); } return Buffer.concat(p); }
function lerCpf(b, o) { const n = b.readUInt16LE(o); o += 2; const r = []; for (let i = 0; i < n; i++) { const t = b.readUInt16LE(o), l = b.readUInt16LE(o + 2); r.push({ t, d: b.subarray(o + 4, o + 4 + l) }); o += 4 + l; } return r; }

class Cliente {
  async abrir() {
    this.s = net.connect({ host: Cliente.IP, port: 44818 });
    await new Promise((r, j) => { this.s.once('connect', r); this.s.once('error', j); });
    this.buf = Buffer.alloc(0); this.fila = [];
    this.s.on('data', (d) => { this.buf = Buffer.concat([this.buf, d]); while (this.buf.length >= 24 && this.buf.length >= 24 + this.buf.readUInt16LE(2)) { const n = 24 + this.buf.readUInt16LE(2), p = this.buf.subarray(0, n); this.buf = this.buf.subarray(n); const f = this.fila.shift(); if (f) f(p); } });
    const r = await this.req(0x65, Buffer.from([1, 0, 0, 0]), 0);
    this.sessao = r.readUInt32LE(4);
    return this.sessao;
  }
  req(cmd, dados, sessao) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('sem resposta TCP')), 2000); this.fila.push((p) => { clearTimeout(t); res(p); }); this.s.write(encap(cmd, sessao == null ? this.sessao : sessao, dados)); }); }
  // mensagem explícita não conectada; devolve { status, ext, dados }
  async mr(servico, caminho, dados = Buffer.alloc(0), itensExtras = []) {
    const m = Buffer.concat([Buffer.from([servico, caminho.length / 2]), Buffer.from(caminho), dados]);
    const r = await this.req(0x6F, Buffer.concat([Buffer.alloc(6), cpf([[0, Buffer.alloc(0)], [0xB2, m], ...itensExtras])]));
    const itens = lerCpf(r, 30), x = itens.find(i => i.t === 0xB2).d;
    return { status: x[2], ext: x[3] ? x.readUInt16LE(4) : 0, dados: x.subarray(4 + x[3] * 2), itens };
  }
  fechar() { this.s.destroy(); }
}

// monta um Forward Open (0x54) ou Large Forward Open (0x5B)
function forwardOpen(op) {
  const grande = !!op.grande, b = Buffer.alloc(grande ? 40 : 36); let o = 0;
  b[o++] = 0x0A; b[o++] = 0x0E;
  b.writeUInt32LE(0, o); o += 4; b.writeUInt32LE(op.idTO, o); o += 4;
  b.writeUInt16LE(op.serial, o); o += 2; b.writeUInt16LE(0x00AB, o); o += 2; b.writeUInt32LE(0x12345678, o); o += 4;
  b[o] = op.mult == null ? 1 : op.mult; o += 4;
  const par = (tam, tipo) => (grande ? ((tipo << 29) | tam) >>> 0 : (tipo << 13) | tam);
  b.writeUInt32LE(op.rpi * 1000, o); o += 4; if (grande) { b.writeUInt32LE(par(op.tamOT, 2), o); o += 4; } else { b.writeUInt16LE(par(op.tamOT, 2), o); o += 2; }
  b.writeUInt32LE(op.rpi * 1000, o); o += 4; if (grande) { b.writeUInt32LE(par(op.tamTO, 2), o); o += 4; } else { b.writeUInt16LE(par(op.tamTO, 2), o); o += 2; }
  b[o++] = 0x01;
  const cam = Buffer.from([...(op.chave || []), 0x20, 0x04, 0x24, op.cfg == null ? 1 : op.cfg, 0x2C, op.pOT, 0x2C, op.pTO == null ? 100 : op.pTO]);
  b[o++] = cam.length / 2;
  return Buffer.concat([b.subarray(0, o), cam]);
}
const sockaddr = (porta) => { const s = Buffer.alloc(16); s.writeUInt16BE(2, 0); s.writeUInt16BE(porta, 2); return s; };
const CHAVE = (vendor = 1399, tipo = 43, prod = 1, maior = 1, menor = 1) => { const k = Buffer.alloc(10); k[0] = 0x34; k[1] = 4; k.writeUInt16LE(vendor, 2); k.writeUInt16LE(tipo, 4); k.writeUInt16LE(prod, 6); k[8] = maior | 0x80; k[9] = menor; return [...k]; };
const CM = [0x20, 0x06, 0x24, 0x01];


Cliente.IP = '127.0.0.1';
module.exports = { Cliente, forwardOpen, cpf, lerCpf, sockaddr, encap, CHAVE, CM };
