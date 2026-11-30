'use strict';
/**
 * Fachada: veste o núcleo do SZ-V com a interface que o adapter EtherNet/IP espera.
 * Dados conforme o EDS oficial Keyence_2600_0101.eds e o SZ-V32N Communications Manual (558GB, cap. 3).
 */
const { EnipAdapter } = require('./adapter');

const ASSEMBLIES = {
  100: { dir: 'in', words: 20, soEntrada: true, nome: 'Status data' },
  101: { dir: 'in', words: 50, nome: 'Measurement data (Head1) - entrada' },
  102: { dir: 'in', words: 50, nome: 'Measurement data (Head2) - entrada' },
  103: { dir: 'in', words: 50, nome: 'Measurement data (Head3) - entrada' },
  111: { dir: 'out', words: 34, par: 101, nome: 'Measurement data (Head1) - saída' },
  112: { dir: 'out', words: 34, par: 102, nome: 'Measurement data (Head2) - saída' },
  113: { dir: 'out', words: 34, par: 103, nome: 'Measurement data (Head3) - saída' },
};

function criarEip(nucleo, { ip, log }) {
  const saidas = { 111: new Array(34).fill(0), 112: new Array(34).fill(0), 113: new Array(34).fill(0) };
  const conexoes = new Map();
  const mask2cidr = (m) => m.reduce((a, o) => a + o.toString(2).split('1').length - 1, 0);
  const atualizarRede = () => {
    const lista = [...conexoes.values()];
    nucleo.rede.eipConexoes = lista.length;
    nucleo.rede.eipOwner = lista.some((c) => c.role === 'owner');
    nucleo.rede.eipStatus = lista.some((c) => c.toPoint === 100);
    nucleo.rede.eipPeer = lista.length ? lista[0].ip : '';
    if (!nucleo.rede.eipOwner) nucleo.rede.eipRun = false;
  };
  const dev = {
    netGen: 0,
    get comm() {
      return { applied: { dhcp: false, ip: nucleo.eth.ip.join('.'), cidr: mask2cidr(nucleo.eth.mask), gw: nucleo.eth.gw.join('.'), rate: 0 }, ioRun: nucleo.rede.eipRun, ioTimedOut: false };
    },
    linkUp: () => nucleo.energia,
    netReady: () => nucleo.eipPronto(ip),
    netTx: () => { nucleo.rede.tx = (nucleo.rede.tx || 0) + 1; },
    hostName: () => nucleo.eth.nome || 'SZ-V',
    assemblies: () => ASSEMBLIES,
    inputWords: (inst) => {
      if (inst === 100) return nucleo.assembly100();
      if (inst === 101) return nucleo.assembly101(saidas[111]);
      const w = new Array(50).fill(0); return w;             // cabeças 2 e 3 não conectadas: dado inválido
    },
    outputWords: (inst) => saidas[inst] || [],
    outExtra: [],
    netIoOpen: (desc, c) => { conexoes.set(c.otId, c); atualizarRede(); log(`EtherNet/IP: conexão aberta (${desc})`); },
    netIoData: (words, run, otPoint) => {
      const alvo = saidas[otPoint]; if (!alvo) return;
      for (let i = 0; i < alvo.length; i++) alvo[i] = (words[i] || 0) & 0xFFFF;
      nucleo.rede.eipRun = !!run;
    },
    netIoClose: (motivo, c) => { conexoes.delete(c.otId); atualizarRede(); log(`EtherNet/IP: conexão encerrada (${motivo})`); },
    currentAlarm: () => (nucleo.erroPrincipal(true) && !nucleo.erroPrincipal(false) ? 1 : 0),
    get fault() { return !!nucleo.erroPrincipal(false); },
    controlReset: () => {},
    def: () => null, get: () => 0, write: () => ({ ok: false, code: 'NOEXIST' }),
    // Objeto 0x6D (Communications Manual 3-5, "Parameter list")
    atributoSZV: (inst, attr) => {
      if (nucleo.fase === 'startup') return null;
      const w = nucleo.assembly100();
      if (inst === 0) {
        const tab = {
          100: w[0] & 1, 101: ((w[0] >> 8) & 1) | (((w[0] >> 9) & 1) << 1) | (((w[0] >> 10) & 1) << 2), 102: 0,
          103: nucleo.cfg && nucleo.cfg.prot.modo === 'standard' ? 1 : 0, 104: w[3], 105: w[4], 106: w[6], 107: w[8], 108: w[9],
          109: w[7], 110: nucleo.erroPrincipal(false) ? parseInt(nucleo.erroPrincipal(false), 16) : 0,
          111: nucleo.alertasAtivos()[0] ? parseInt(nucleo.alertasAtivos()[0], 16) : 0, 112: 0, 113: 0, 114: 1,
        };
        return tab[attr];
      }
      if (inst === 1) { if (attr === 200) return w[1] & 0xFF; if (attr === 201) return nucleo.contScans || 0; }
      if (inst === 2 || inst === 3) { if (attr === 200) return 0; if (attr === 201) return 0; }
      return undefined;
    },
  };
  const adapter = new EnipAdapter(dev, {
    bindAddress: ip, hostIp: ip !== '0.0.0.0' ? ip : null, maxIo: 6,
    identity: { vendor: 367, deviceType: 43, productCode: 2600, major: 1, minor: 1, serial: 0x41A27C93, name: 'SZ-V Series' },
  });
  adapter.on('info', (t) => log('EtherNet/IP: ' + t));
  adapter.on('warn', (t) => log('EtherNet/IP (aviso): ' + t));
  adapter.on('error', (e) => log(`EtherNet/IP: ${e.code === 'EADDRINUSE' ? 'porta 44818/2222 já em uso neste IP' : e.code === 'EADDRNOTAVAIL' ? 'o IP ' + ip + ' não existe neste PC (configure a rede virtual no HUB)' : e.message}`));
  const pacotes = [];
  adapter.on('log', (p) => { pacotes.push(p); if (pacotes.length > 60) pacotes.shift(); });
  return { adapter, dev, ASSEMBLIES, saidas, pacotes, conexoes: () => adapter.connectionsView() };
}

module.exports = { criarEip, ASSEMBLIES };
