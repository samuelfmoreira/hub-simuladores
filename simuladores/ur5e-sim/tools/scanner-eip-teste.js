/*
 * Scanner EtherNet/IP de teste (linha de comando) para o simulador UR5e.
 * Abre uma conexão classe 1 (Exclusive Owner) e mostra os dados do Assembly 100.
 *   node tools/scanner-eip-teste.js [ip] [rpi_ms]
 * Obs.: usa a porta UDP 2222 — rode em OUTRO PC (ou com o simulador iniciado com --sem-eip para testar outro adapter).
 */
'use strict';
const { ScannerEIP, HubIO } = require('../src/eip.js');
const ip = process.argv[2] || '127.0.0.1';
const rpi = +(process.argv[3] || 20);
const hub = new HubIO('0.0.0.0');
hub.iniciar(async () => {
  const sc = new ScannerEIP(hub);
  try {
    const r = await sc.conectar(ip, { rpi, tipo: 'owner' });
    console.log('Conectado:', r);
    let n = 0;
    sc.definirO2T({ boolIn0: 0b10, intIn: [42], floatIn: [3.14] });
    const t = setInterval(() => {
      const e = sc.estado();
      if (!e.t2o) return;
      const d = e.t2o;
      console.log(`rx=${e.rx} modoRobo=${d.modoRobo} modoSeg=${d.modoSeg} q(deg)=${d.q.map(v => (v * 180 / Math.PI).toFixed(1)).join(',')} TCP(mm)=${d.pose.slice(0, 3).map(v => (v * 1000).toFixed(1)).join(',')} DI=${d.di.toString(2)} intOut0=${d.intOut[0]}`);
      if (++n >= 5) { clearInterval(t); sc.desconectar().then(() => process.exit(0)); }
    }, 400);
  } catch (e) { console.log('ERRO:', e.message); process.exit(1); }
});
