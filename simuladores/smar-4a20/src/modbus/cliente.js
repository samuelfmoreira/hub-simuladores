/**
 * CLIENTE MODBUS TCP — escrito à mão, sem dependência.
 * Uma pergunta por vez: cada pedido espera a resposta (ou o tempo esgotar) antes do próximo.
 *
 * Quadro Modbus TCP:  [transação 2][protocolo 2 = 0][tamanho 2][unidade 1][função 1][dados…]
 * Resposta de erro:   função + 0x80 e 1 byte com o código da EXCEÇÃO (1 função, 2 endereço, 3 valor…).
 */
'use strict';
const net = require('net');

class ClienteModbus {
  constructor() { this.sock = null; this.tid = 0; this.pend = null; this.buf = Buffer.alloc(0); this.unidade = 1; this.tempo = 1000; this.aoFechar = null; }

  conectar(ip, porta, { unidade = 1, tempo = 1000 } = {}) {
    this.unidade = unidade; this.tempo = tempo;
    return new Promise((ok, erro) => {
      const s = net.createConnection({ host: ip, port: porta });
      const limite = setTimeout(() => { s.destroy(); erro(new Error(`sem resposta de ${ip}:${porta}`)); }, 3000);
      s.once('connect', () => { clearTimeout(limite); s.setNoDelay(true); this.sock = s; ok(); });
      s.once('error', e => { clearTimeout(limite); if (!this.sock) erro(e); });
      s.on('data', d => this.receber(d));
      s.on('close', () => { if (this.sock === s) { this.sock = null; this.falhar(new Error('conexão fechada pelo CLP')); this.aoFechar?.(); } });
    });
  }

  fechar() { const s = this.sock; this.sock = null; this.falhar(new Error('conexão encerrada')); if (s) s.destroy(); }
  falhar(e) { const p = this.pend; if (p) { this.pend = null; clearTimeout(p.limite); p.erro(e); } }

  receber(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 8) {
      const tam = this.buf.readUInt16BE(4);
      if (this.buf.length < 6 + tam) return;
      const q = this.buf.subarray(0, 6 + tam); this.buf = this.buf.subarray(6 + tam);
      const p = this.pend;
      if (!p || q.readUInt16BE(0) !== p.tid) continue;              // resposta atrasada de um pedido que já desistiu
      this.pend = null; clearTimeout(p.limite);
      if (q[7] & 0x80) { const e = new Error(`exceção Modbus ${q[8]}`); e.excecao = q[8]; p.erro(e); } else p.ok(q.subarray(7));
    }
  }

  /** Envia uma PDU (função + dados) e devolve a PDU da resposta. */
  pedir(pdu) {
    return new Promise((ok, erro) => {
      if (!this.sock) return erro(new Error('sem conexão'));
      if (this.pend) return erro(new Error('pedido anterior ainda em andamento'));
      const tid = this.tid = (this.tid + 1) & 0xFFFF;
      const cab = Buffer.alloc(7); cab.writeUInt16BE(tid, 0); cab.writeUInt16BE(0, 2); cab.writeUInt16BE(pdu.length + 1, 4); cab[6] = this.unidade;
      const limite = setTimeout(() => { if (this.pend?.tid === tid) { this.pend = null; const e = new Error('tempo esgotado'); e.tempo = true; erro(e); } }, this.tempo);
      this.pend = { tid, ok, erro, limite };
      this.sock.write(Buffer.concat([cab, pdu]));
    });
  }

  /** FC1 (coils) ou FC2 (discrete inputs) → vetor de booleanos */
  async lerBits(fc, endereco, n) {
    const p = Buffer.from([fc, endereco >> 8, endereco & 255, n >> 8, n & 255]);
    const r = await this.pedir(p);
    return Array.from({ length: n }, (_, i) => !!(r[2 + (i >> 3)] & (1 << (i & 7))));
  }
  /** FC3 (holding) ou FC4 (input registers) → vetor de palavras de 16 bits */
  async lerRegistros(fc, endereco, n) {
    const r = await this.pedir(Buffer.from([fc, endereco >> 8, endereco & 255, n >> 8, n & 255]));
    return Array.from({ length: n }, (_, i) => r.readUInt16BE(2 + i * 2));
  }
  /** FC15: escreve várias coils */
  escreverCoils(endereco, bits) {
    const nb = Math.ceil(bits.length / 8), p = Buffer.alloc(6 + nb);
    p[0] = 15; p.writeUInt16BE(endereco, 1); p.writeUInt16BE(bits.length, 3); p[5] = nb;
    bits.forEach((b, i) => { if (b) p[6 + (i >> 3)] |= 1 << (i & 7); });
    return this.pedir(p);
  }
  /** FC16: escreve vários holding registers */
  escreverRegistros(endereco, palavras) {
    const p = Buffer.alloc(6 + palavras.length * 2);
    p[0] = 16; p.writeUInt16BE(endereco, 1); p.writeUInt16BE(palavras.length, 3); p[5] = palavras.length * 2;
    palavras.forEach((w, i) => p.writeUInt16BE(w & 0xFFFF, 6 + i * 2));
    return this.pedir(p);
  }
}

module.exports = { ClienteModbus };
