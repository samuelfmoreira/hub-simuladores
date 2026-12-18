'use strict';
/**
 * Veste o simulador com o adapter EtherNet/IP do HUB (src/eip/adapter.js): o CLP (scanner) troca
 * 34 bytes de entrada (T->O) e 10 bytes de saída (O->T) do ROBÔ: saídas digitais, estado, posição e soft signals
 * (tabelas EIP_* de src/tags.js). O processo (esteiras, sensores) não está aqui: ele fala Modbus TCP.
 */
const { EnipAdapter } = require('./adapter');
const TG = require('../tags');

function criaEip(nucleo, o = {}) {
  const log = o.log || (() => {});
  const dev = {
    netGen: 0,
    comm: { applied: { dhcp: true, ip: null, cidr: 24, rate: 0 }, ioRun: false, ioTimedOut: false },
    linkUp: () => true, netReady: () => true, netTx: () => {},
    ioSizes: () => ({ inWords: TG.EIP_IN_WORDS, outWords: TG.EIP_OUT_WORDS }),
    inputWords: () => TG.palavrasEntrada(nucleo.dadosEntrada().eip),
    get out() { const p = nucleo.plc.eip; let w0 = 0; p.bitsS.forEach((b, i) => { if (b) w0 |= 1 << i; }); return [w0 > 32767 ? w0 - 65536 : w0].concat(p.regS); },
    outExtra: [],
    netIoOpen: (desc) => { dev.comm.ioTimedOut = false; nucleo.plc.eip.aberta = true; log(`EtherNet/IP: o CLP abriu a conexão de I/O (${desc})`); },
    netIoData: (words, run) => {
      dev.comm.ioRun = !!run; nucleo.eipSaida(words, run);     // CLP em STOP: estado seguro
    },
    netIoClose: (motivo) => { dev.comm.ioRun = false; dev.comm.ioTimedOut = motivo === 'timeout'; nucleo.plc.eip.aberta = false; if (!nucleo.plc.demo) { nucleo.plc.eip.bitsS.fill(false); nucleo.plc.eip.tRede = -9; } log(`EtherNet/IP: conexão de I/O encerrada (${motivo}); soft signals do CLP zerados`); },
    currentAlarm: () => 0, fault: false, controlReset: () => {},
    def: () => null, get: () => 0, write: () => ({ ok: false, code: 'NOEXIST' }),
  };
  const ad = new EnipAdapter(dev, {
    bindAddress: o.ip || '0.0.0.0', hostIp: o.ip && o.ip !== '0.0.0.0' ? o.ip : null,
    identity: { vendor: 0x04D2, deviceType: 0x0C, productCode: 0x0358, major: 1, minor: 1, serial: 0x1A4C0358, name: 'i4L-SIM robo (simulador didatico)' },
  });
  ad.on('info', (t) => log('EtherNet/IP: ' + t));
  ad.on('error', (e) => log(`EtherNet/IP: ${e.code === 'EADDRINUSE' ? 'porta ' + (e.port || '') + ' já está em uso neste IP (outro simulador EtherNet/IP sem IP próprio?)' : e.message}`));
  return { adapter: ad, dev, iniciar() { try { ad.start(); log(`EtherNet/IP pronto em ${o.ip && o.ip !== '0.0.0.0' ? o.ip : 'todas as placas'} (TCP 44818, UDP 2222): ${TG.EIP_IN_WORDS * 2} bytes de entrada, ${TG.EIP_OUT_WORDS * 2} bytes de saída`); } catch (e) { log(`EtherNet/IP não iniciou: ${e.message}`); } }, parar() { try { ad.stop(); } catch (_) { /* parado */ } } };
}
module.exports = { criaEip };
