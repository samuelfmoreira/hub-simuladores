/**
 * CLP de teste em separado (o mesmo do botão "CLP de teste interno" da aba Rede):
 *   node tools/clp-teste.js [porta] [formato]      ex.: node tools/clp-teste.js 5020 uA
 * No simulador: aba Rede → IP 127.0.0.1, a porta escolhida → Conectar.
 */
'use strict';
const { ClpDeTeste } = require('../src/clp-teste');
const porta = Number(process.argv[2]) || 5020, formato = process.argv[3] || 'uA';
const t = new ClpDeTeste();
t.iniciar(formato, [['0.0.0.0', porta]]).then(o => {
  console.log(`CLP de teste escutando em ${o.host}:${o.porta} (formato ${formato}).`);
  setInterval(() => { const c = t.clp, p = c.pv; console.log(`RUN=${c.run ? 1 : 0} nivel=${p.nivel.toFixed(1)} % vazao=${p.vazao.toFixed(1)} m3/h temp=${p.temp.toFixed(1)} C | LV=${c.out.lv.toFixed(0)} % TV=${c.out.tv.toFixed(0)} % ${c.alarme}`); }, 5000);
}).catch(e => { console.log('Nao foi possivel abrir a porta:', e.message); process.exit(1); });
