'use strict';
// Gera as séries do processo usadas nas figuras do guia (partida, degraus de referência, on/off com histerese,
// vazão × frequência) rodando o motor físico. Saída: JSON em stdout ou no arquivo do 1º argumento.
// Uso: node tools/gerar-figuras-guia.js /tmp/series.json  ->  python3 tools/gerar-figuras-guia.py /tmp/series.json
const fs = require('fs'), path = require('path');
const EEPROM = path.join(__dirname, '..', 'server', 'data', 'eeprom.json');
const tinhaEeprom = fs.existsSync(EEPROM) ? fs.readFileSync(EEPROM) : null;
try { fs.unlinkSync(EEPROM); } catch (e) { /* sem EEPROM */ }
const { createPhysics } = require('../server/physics');
const { SD } = require('../server/catalog');
const FUNDO = 32767, conta = (pct) => Math.round(pct / 100 * FUNDO);   // % -> contagem do D/A (Ref_Bruto)
function roda(ph, seg, amostra, cb) { const n = Math.round(seg / 0.02); for (let i = 0; i < n; i++) { ph.tick(0.02); if (i % Math.round(amostra / 0.02) === 0) cb(ph.estado()); } }
const out = {};
// 1) partida: parado 5 s, gira com 75 % (Ref_Bruto = 24575)
{ const ph = createPhysics({ ruido: false }); const s = []; const d = new Array(16).fill(false);
  roda(ph, 5, 0.1, (e) => s.push([e.t, e.inv.fHz, e.qIn, e.h, e.iMot]));
  d[SD.INV_RUN] = true; ph.setDO(d); ph.setAO([conta(75), 0], null);
  roda(ph, 25, 0.1, (e) => s.push([e.t, e.inv.fHz, e.qIn, e.h, e.iMot])); out.partida = s; }
// 2) degraus de referência com consumo 60 %
{ const ph = createPhysics({ ruido: false }); const d = new Array(16).fill(false); d[SD.INV_RUN] = true; ph.setDO(d); const s = [];
  for (const pct of [40, 60, 75, 100, 0]) { ph.setAO([conta(pct), 0], null); roda(ph, 180, 1, (e) => s.push([e.t, pct, e.inv.fHz, e.qIn, e.qOut, e.h])); } out.degraus = s; }
// 3) liga-desliga com histerese ± 10 cm em torno de 1,50 m, velocidade 80 %, consumo 80 % (igual ao exercício 4)
{ const ph = createPhysics({ ruido: true, params: { hInicial: 1.5 } }); ph.comando({ tipo: 'cons', valor: 0.8 });
  const d = new Array(16).fill(false); let enche = false; const s = [];
  roda(ph, 1500, 1, (e) => { const n = Math.round(e.sensores['LT-01'].eng * 100) / 100; if (n <= 1.40) enche = true; if (n >= 1.60) enche = false; d[SD.INV_RUN] = enche; ph.setDO(d); ph.setAO([conta(80), 0], null); s.push([e.t, e.h, e.inv.fHz, e.qIn, e.qOut]); });
  out.onoff = s; }
// 4) vazão × frequência (estático, tanque em 1,5 m)
{ const q = []; const H0 = 32, Kb = 0.0444, Ks = 0.02, Hest = 7.5; for (let f = 0; f <= 60; f += 1) { const Hb0 = H0 * (f / 60) ** 2; q.push([f, Hb0 > Hest ? Math.sqrt((Hb0 - Hest) / (Kb + Ks)) : 0]); } out.qf = q; }
try { fs.unlinkSync(EEPROM); } catch (e) { /* ok */ }
if (tinhaEeprom) fs.writeFileSync(EEPROM, tinhaEeprom);
const destino = process.argv[2]; const txt = JSON.stringify(out);
if (destino) fs.writeFileSync(destino, txt); else process.stdout.write(txt);
