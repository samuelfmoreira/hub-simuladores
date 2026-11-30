'use strict';
/**
 * Servidor Modbus TCP das E/S da CÉLULA (botoeiras, torre luminosa, robô) — modo "com comunicação".
 * Não é do SZ-V (o SZ-V fala EtherNet/IP): faz o papel do cartão de E/S do CLP na célula.
 * Endereços base 0, uma variável por endereço (padrão do HUB, sem vetores):
 *   Coils (FC01/05/15)             CLP -> célula   0 Torre_Verde ... 6 Robo_VelReduzida
 *   Discrete inputs (FC02)         célula -> CLP   0 S1_Partida ... 6 Robo_NaHome
 *   Input register 0 (FC04)        célula -> CLP   Robo_Ciclos (contador de ciclos completos)
 *   Holding registers 0..19 (FC03) espelho da "Status data" do SZ-V (só leitura), para quem não usa EtherNet/IP
 */
const net = require('net');

class ServidorModbus {
  constructor(nucleo, { porta = 502, ip = '0.0.0.0', log = () => {} } = {}) {
    this.n = nucleo; this.porta = porta; this.ip = ip; this.log = log; this.clientes = new Set(); this.telegramas = 0;
  }
  iniciar() {
    const abrir = () => {
      this.srv = net.createServer((s) => this.novo(s));
      this.srv.on('error', (e) => {
        if ((e.code === 'EACCES' || e.code === 'EADDRINUSE') && this.porta === 502) { this.log(`Modbus: porta 502 indisponível (${e.code}), usando 5020`); this.porta = 5020; abrir(); }
        else this.log(`Modbus TCP: ${e.code === 'EADDRNOTAVAIL' ? 'o IP ' + this.ip + ' não existe neste PC' : e.message}`);
      });
      this.srv.listen(this.porta, this.ip, () => this.log(`Modbus TCP (E/S da célula) em ${this.ip === '0.0.0.0' ? 'todas as placas' : this.ip}:${this.porta}`));
    };
    abrir();
  }
  parar() { for (const c of this.clientes) c.destroy(); try { this.srv.close(); } catch (_) { /* */ } }
  novo(s) {
    if (this.clientes.size >= 4) { s.destroy(); return; }
    this.clientes.add(s); this.n.celula.clientesModbus = this.clientes.size;
    const peer = String(s.remoteAddress).replace('::ffff:', '');
    this.log(`Modbus: CLP conectado (${peer})`);
    let acc = Buffer.alloc(0);
    s.on('data', (d) => {
      acc = Buffer.concat([acc, d]);
      while (acc.length >= 7) {
        const len = acc.readUInt16BE(4); if (acc.length < 6 + len) break;
        const quadro = acc.subarray(0, 6 + len); acc = acc.subarray(6 + len);
        const resp = this.tratar(quadro);
        if (resp) s.write(resp);
      }
    });
    const fim = () => { if (this.clientes.delete(s)) { this.n.celula.clientesModbus = this.clientes.size; this.log(`Modbus: CLP desconectado (${peer})`); } };
    s.on('close', fim); s.on('error', fim);
  }
  tratar(q) {
    const tid = q.readUInt16BE(0), uid = q[6], fc = q[7], pdu = q.subarray(8);
    const resp = (corpo) => { const h = Buffer.alloc(7); h.writeUInt16BE(tid, 0); h.writeUInt16BE(0, 2); h.writeUInt16BE(corpo.length + 1, 4); h[6] = uid; return Buffer.concat([h, corpo]); };
    const exc = (c) => resp(Buffer.from([fc | 0x80, c]));
    this.telegramas++; this.n.modbusTelegrama();
    const n = this.n;
    const bits = (ini, qtd, ler) => {
      const nb = Math.ceil(qtd / 8), b = Buffer.alloc(2 + nb); b[0] = fc; b[1] = nb;
      for (let i = 0; i < qtd; i++) { const v = ler(ini + i); if (v === null) return null; if (v) b[2 + (i >> 3)] |= 1 << (i & 7); }
      return b;
    };
    const regs = (ini, qtd, ler) => {
      const b = Buffer.alloc(2 + qtd * 2); b[0] = fc; b[1] = qtd * 2;
      for (let i = 0; i < qtd; i++) { const v = ler(ini + i); if (v === null) return null; b.writeUInt16BE(v & 0xFFFF, 2 + i * 2); }
      return b;
    };
    try {
      switch (fc) {
        case 1: case 2: {
          const ini = pdu.readUInt16BE(0), qtd = pdu.readUInt16BE(2);
          if (qtd < 1 || qtd > 2000) return exc(3);
          const b = bits(ini, qtd, (a) => (fc === 1 ? n.lerCoil(a) : n.lerEntradaCelula(a)));
          return b ? resp(b) : exc(2);
        }
        case 3: case 4: {
          const ini = pdu.readUInt16BE(0), qtd = pdu.readUInt16BE(2);
          if (qtd < 1 || qtd > 125) return exc(3);
          const st = fc === 3 ? n.assembly100() : null;
          const b = regs(ini, qtd, (a) => (fc === 3 ? (a < 20 ? st[a] : null) : (a === 0 ? n.celula.ciclos : null)));
          return b ? resp(b) : exc(2);
        }
        case 5: {
          const a = pdu.readUInt16BE(0), v = pdu.readUInt16BE(2);
          if (v !== 0 && v !== 0xFF00) return exc(3);
          if (!n.escreverCoil(a, v === 0xFF00)) return exc(2);
          return resp(Buffer.concat([Buffer.from([fc]), pdu.subarray(0, 4)]));
        }
        case 15: {
          const ini = pdu.readUInt16BE(0), qtd = pdu.readUInt16BE(2);
          for (let i = 0; i < qtd; i++) if (n.lerCoil(ini + i) === null) return exc(2);
          for (let i = 0; i < qtd; i++) n.escreverCoil(ini + i, (pdu[5 + (i >> 3)] >> (i & 7)) & 1);
          return resp(Buffer.concat([Buffer.from([fc]), pdu.subarray(0, 4)]));
        }
        case 6: case 16: return exc(2);          // não há holding register gravável
        default: return exc(1);
      }
    } catch (_) { return exc(3); }
  }
}
module.exports = { ServidorModbus };
