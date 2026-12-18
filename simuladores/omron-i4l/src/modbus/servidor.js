'use strict';
/**
 * Servidor Modbus TCP do simulador (o CLP é o mestre/cliente). Sem dependências.
 * Funções 01, 02, 03, 04, 05, 06, 15, 16. Exceções: 1 função inválida, 2 endereço inválido, 3 valor inválido.
 * Só o PROCESSO (esteiras, sensores, botoeiras, sinaleiros) está neste mapa; o robô fala EtherNet/IP.
 * Mapa em src/tags.js: coils = CLP -> simulador · discrete inputs = simulador -> CLP · input/holding registers (INT).
 */
const net = require('net');
const TG = require('../tags');

class ServidorModbus {
  constructor(nucleo, o = {}) { this.n = nucleo; this.porta = o.porta || 502; this.ip = o.ip || '0.0.0.0'; this.log = o.log || (() => {}); this.clientes = new Set(); this.reqs = 0; this.exc = 0; }
  iniciar() {
    this.srv = net.createServer((s) => this.novo(s));
    this.srv.on('error', (e) => {
      if ((e.code === 'EACCES' || e.code === 'EADDRINUSE') && !this.tentou) { this.tentou = true; this.log(`Modbus TCP: porta ${this.porta} indisponível (${e.code}); usando 5020`); this.porta = 5020; this.srv.listen(this.porta, this.ip); }
      else this.log(`Modbus TCP: ${e.message}`);
    });
    this.srv.listen(this.porta, this.ip, () => this.log(`Servidor Modbus TCP em ${this.ip === '0.0.0.0' ? 'todas as placas' : this.ip}:${this.porta} (Unit ID qualquer)`));
  }
  parar() { for (const c of this.clientes) c.destroy(); try { this.srv.close(); } catch (_) { /* já fechado */ } }
  novo(s) {
    const quem = `${s.remoteAddress}`.replace('::ffff:', ''); this.clientes.add(s); s.setNoDelay(true);
    this.log(`Modbus TCP: CLP conectou (${quem})`);
    let acc = Buffer.alloc(0);
    s.on('data', (d) => {
      acc = Buffer.concat([acc, d]);
      while (acc.length >= 8) {
        const len = acc.readUInt16BE(4); if (acc.length < 6 + len) break;
        const adu = acc.subarray(0, 6 + len); acc = acc.subarray(6 + len);
        const pdu = this.trata(adu.subarray(7), 'Modbus TCP ' + quem);
        const r = Buffer.alloc(7 + pdu.length); adu.copy(r, 0, 0, 4); r.writeUInt16BE(pdu.length + 1, 4); r[6] = adu[6]; pdu.copy(r, 7); s.write(r);
      }
    });
    const fim = () => { if (this.clientes.delete(s)) this.log(`Modbus TCP: CLP desconectou (${quem})`); };
    s.on('close', fim); s.on('error', fim);
  }
  trata(p, origem) {
    const fc = p[0], ex = (c) => { this.exc++; return Buffer.from([fc | 0x80, c]); };
    this.reqs++; this.n.mbViva(origem);
    if (p.length < 5) return ex(3);
    const end = p.readUInt16BE(1), qtd = p.readUInt16BE(3), d = this.n.dadosEntrada().mb, pl = this.n.plc.mb;
    const bits = (fonte, max) => { if (qtd < 1 || qtd > 2000) return ex(3); if (end + qtd > max) return ex(2); const b = Buffer.alloc(2 + Math.ceil(qtd / 8)); b[0] = fc; b[1] = b.length - 2; for (let i = 0; i < qtd; i++) if (fonte[end + i]) b[2 + (i >> 3)] |= 1 << (i & 7); return b; };
    const regs = (fonte, max) => { if (qtd < 1 || qtd > 125) return ex(3); if (end + qtd > max) return ex(2); const b = Buffer.alloc(2 + qtd * 2); b[0] = fc; b[1] = qtd * 2; for (let i = 0; i < qtd; i++) b.writeInt16BE(fonte[end + i] || 0, 2 + i * 2); return b; };
    switch (fc) {
      case 1: return bits(pl.bitsS, TG.MB_N_BITS_S);
      case 2: return bits(d.bitsE, TG.MB_N_BITS_E);
      case 3: return regs(pl.regS, TG.MB_REG_S.length);
      case 4: return regs(d.regE, TG.MB_REG_E.length);
      case 5: if (end >= TG.MB_N_BITS_S) return ex(2); if (qtd !== 0xFF00 && qtd !== 0) return ex(3); this.n.escreveCoil(end, qtd === 0xFF00, origem); return p.subarray(0, 5);
      case 6: if (end >= TG.MB_REG_S.length) return ex(2); this.n.escreveReg(end, qtd, origem); return p.subarray(0, 5);
      case 15: { if (qtd < 1 || end + qtd > TG.MB_N_BITS_S) return ex(2); if (p.length < 6 + Math.ceil(qtd / 8)) return ex(3); for (let i = 0; i < qtd; i++) this.n.escreveCoil(end + i, !!(p[6 + (i >> 3)] & (1 << (i & 7))), origem); return p.subarray(0, 5); }
      case 16: { if (qtd < 1 || end + qtd > TG.MB_REG_S.length) return ex(2); if (p.length < 6 + qtd * 2) return ex(3); for (let i = 0; i < qtd; i++) this.n.escreveReg(end + i, p.readUInt16BE(6 + i * 2), origem); return p.subarray(0, 5); }
      default: return ex(1);
    }
  }
}
module.exports = { ServidorModbus };
