'use strict';
/**
 * Rede com o CLP: adapter EtherNet/IP (TCP/UDP 44818, UDP 2222) e servidor Modbus TCP (502), os dois no IP do robô
 * (SIM_IP, na placa SIM-HUB) e com os MESMOS sinais de src/mapa-rede.js.
 *
 * No robô real o YRC1000 fala EtherNet/IP pela placa de CPU (função EtherNet/IP adapter) e os bytes trocados aparecem
 * como E/S externas, que o ladder de E/S concorrente liga aos sinais específicos (EXTERNAL START, RUNNING...) e às
 * E/S de uso geral. O YRC1000 não tem Modbus TCP servidor de fábrica: aqui ele existe para quem treina com Modbus
 * no CODESYS, com o mesmo mapa (está dito no guia).
 * Estado seguro: se a conexão cair ou o CLP for para STOP, os sinais do CLP vão a zero e o robô para.
 */
const net = require('net');
const { EnipAdapter } = require('./eip/adapter');
const MR = require('./mapa-rede');

const ID = { vendor: 0x002C, deviceType: 0x0C, productCode: 0x1025, major: 1, minor: 1, serial: 0x00251000, name: 'YRC1000 SIM (simulador)' };   // 44 = Yaskawa Electric na ODVA

class Rede {
  constructor(nucleo, { ip = '0.0.0.0', portaModbus = 502, log = () => {} } = {}) {
    this.n = nucleo; this.ip = ip; this.portaModbus = portaModbus; this.log = log;
    this.eip = { aberto: false, run: false, rx: 0, desc: '' }; this.mb = { clientes: 0, telegramas: 0, ult: 0, ativo: false, porta: portaModbus };
    this.hr0 = 0;
    const self = this, IW = MR.BYTES_ROBO / 2, OW = MR.BYTES_CLP / 2, saida = Buffer.alloc(MR.BYTES_CLP);
    this.dev = {
      netGen: 0, comm: { applied: { dhcp: false, ip: ip === '0.0.0.0' ? null : ip, cidr: 24, rate: 0 }, ioRun: false, ioTimedOut: false },
      linkUp: () => true, netReady: () => true, netTx: () => {},
      ioSizes: () => ({ inWords: IW, outWords: OW }),
      inputWords: () => { const b = self.n.redeSaidas(), w = []; for (let i = 0; i < IW; i++) w.push(b.readInt16LE(i * 2)); return w; },
      get out() { const w = []; for (let i = 0; i < OW; i++) w.push(saida.readInt16LE(i * 2)); return w; }, outExtra: [],
      netIoOpen: (desc) => { self.eip.aberto = true; self.eip.desc = desc; self.dev.comm.ioTimedOut = false; log(`EtherNet/IP: o CLP abriu a conexão de I/O (${desc})`); },
      netIoData: (words, run) => {
        self.eip.rx++; self.dev.comm.ioRun = !!run;
        if (run) { for (let i = 0; i < OW; i++) saida.writeInt16LE((words[i] || 0) << 16 >> 16, i * 2); self.n.redeEscrever('eip', saida); }
        else if (self.eip.run) self.n.redeCaiu('eip', 'CLP em STOP');
        self.eip.run = !!run;
      },
      netIoClose: (motivo) => { self.eip.aberto = false; self.eip.run = false; self.dev.comm.ioRun = false; self.dev.comm.ioTimedOut = motivo === 'timeout'; saida.fill(0); self.n.redeCaiu('eip', motivo === 'timeout' ? 'tempo esgotado' : 'conexão fechada'); log(`EtherNet/IP: conexão de I/O encerrada (${motivo})`); },
      currentAlarm: () => 0, fault: false, controlReset: () => {}, def: () => null, get: () => 0, write: () => ({ ok: false, code: 'NOEXIST' }),
    };
    this.adapter = new EnipAdapter(this.dev, { bindAddress: ip, hostIp: ip === '0.0.0.0' ? null : ip, identity: ID });
    this.adapter.on('info', (t) => log('EtherNet/IP: ' + t));
    nucleo.estadoRede = () => ({ ip: this.ip, eip: { aberto: this.eip.aberto, run: this.eip.run, rx: this.eip.rx }, modbus: { porta: this.mb.porta, clientes: this.mb.clientes, telegramas: this.mb.telegramas, ativo: this.mb.ativo } });
  }

  iniciar() {
    try { this.adapter.start(); this.log(`EtherNet/IP pronto em ${this.ip === '0.0.0.0' ? 'todas as placas' : this.ip} (TCP/UDP 44818, UDP 2222): ${MR.BYTES_CLP} bytes do CLP, ${MR.BYTES_ROBO} bytes para o CLP`); }
    catch (e) { this.log(`EtherNet/IP não iniciou: ${e.message}`); }
    this.iniciarModbus(this.portaModbus);
    this.vigia = setInterval(() => { if (this.mb.ativo && Date.now() - this.mb.ult > 2000) { this.mb.ativo = false; this.n.redeCaiu('modbus', 'sem telegramas há 2 s'); } }, 250);
  }
  parar() { clearInterval(this.vigia); try { this.adapter.stop(); } catch (_) { /* */ } try { this.srv.close(); } catch (_) { /* */ } }

  // ---------------------------------------------------------------- servidor Modbus TCP (funções 1, 2, 3, 4, 5, 6, 15, 16)
  iniciarModbus(porta) {
    this.srv = net.createServer((s) => this.cliente(s));
    this.srv.on('error', (e) => { if ((e.code === 'EADDRINUSE' || e.code === 'EACCES') && porta === 502) { this.log(`Modbus TCP: porta 502 indisponível (${e.code}), usando 5020`); this.iniciarModbus(5020); } else this.log(`Modbus TCP: ${e.message}`); });
    this.srv.listen(porta, this.ip, () => { this.mb.porta = porta; this.log(`Servidor Modbus TCP pronto em ${this.ip === '0.0.0.0' ? 'todas as placas' : this.ip}:${porta}`); });
  }
  cliente(s) {
    this.mb.clientes++; this.log(`Modbus TCP: cliente conectado (${s.remoteAddress})`); let buf = Buffer.alloc(0);
    s.on('data', (d) => { buf = Buffer.concat([buf, d]); while (buf.length >= 8) { const len = buf.readUInt16BE(4); if (buf.length < 6 + len) break; const adu = buf.subarray(0, 6 + len); buf = buf.subarray(6 + len); const r = this.responder(adu.subarray(7)); const cab = Buffer.from(adu.subarray(0, 7)); cab.writeUInt16BE(r.length + 1, 4); s.write(Buffer.concat([cab, r])); } });
    const fim = () => { this.mb.clientes = Math.max(0, this.mb.clientes - 1); }; s.on('close', fim); s.on('error', () => {});
  }
  responder(pdu) {
    const fc = pdu[0], exc = (c) => Buffer.from([fc | 0x80, c]); this.mb.telegramas++; this.mb.ult = Date.now();
    if (pdu.length < 5) return exc(3);
    const end = pdu.readUInt16BE(1), qt = pdu.readUInt16BE(3), n = this.n;
    const clp = Buffer.from(n.rede.clp), bitsClp = MR.BYTES_CLP * 8, bitsRobo = 40;
    const escreve = () => { this.mb.ativo = true; n.redeEscrever('modbus', clp); };
    const bits = (ler, max) => { if (qt < 1 || qt > 2000 || end + qt > max) return exc(2); const o = Buffer.alloc(2 + Math.ceil(qt / 8)); o[0] = fc; o[1] = o.length - 2; for (let i = 0; i < qt; i++) if (ler(end + i)) o[2 + (i >> 3)] |= 1 << (i & 7); return o; };
    const regs = (ler, max) => { if (qt < 1 || qt > 125 || end + qt > max) return exc(2); const o = Buffer.alloc(2 + qt * 2); o[0] = fc; o[1] = qt * 2; for (let i = 0; i < qt; i++) o.writeInt16BE(ler(end + i), 2 + i * 2); return o; };
    if (fc === 1) return bits((i) => MR.lerBits(clp, i), bitsClp);
    if (fc === 2) { const b = n.redeSaidas(); return bits((i) => MR.lerBits(b, i), bitsRobo); }
    if (fc === 3) return regs(() => MR.lerBits(clp, 8, 8), MR.MB_HR.length);
    if (fc === 4) { const P = n.posAtual(0), sg = n.sinais(), v = [sg.Running ? n.clp('Num_Job') : 0, n.contador(), Math.round(P.x), Math.round(P.y), Math.round(P.z), Math.round(n.vTcp), Math.round(n.cel.arco.a), Math.round(n.cel.arco.v * 10), n.pc, n.cel.aprovadas]; return regs((i) => Math.max(-32768, Math.min(32767, v[i])), MR.MB_IR.length); }
    if (fc === 5) { if (end >= bitsClp) return exc(2); MR.porBits(clp, end, 1, qt === 0xFF00 ? 1 : 0); escreve(); return Buffer.from(pdu.subarray(0, 5)); }
    if (fc === 6) { if (end >= MR.MB_HR.length) return exc(2); if (qt > 255) return exc(3); MR.porBits(clp, 8, 8, qt); escreve(); return Buffer.from(pdu.subarray(0, 5)); }
    if (fc === 15) { if (qt < 1 || end + qt > bitsClp || pdu.length < 6 + Math.ceil(qt / 8)) return exc(2); for (let i = 0; i < qt; i++) MR.porBits(clp, end + i, 1, (pdu[6 + (i >> 3)] >> (i & 7)) & 1); escreve(); return Buffer.from(pdu.subarray(0, 5)); }
    if (fc === 16) { if (qt !== 1 || end !== 0 || pdu.length < 8) return exc(2); const v = pdu.readUInt16BE(6); if (v > 255) return exc(3); MR.porBits(clp, 8, 8, v); escreve(); return Buffer.from(pdu.subarray(0, 5)); }
    return exc(1);
  }
}
module.exports = { Rede, ID };
