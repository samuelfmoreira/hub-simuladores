'use strict';
/** Mede o "ciclo Adept" (sobe 25, anda 305, desce 25 e volta, 2 kg) no gerador de trajetória. */
const { Movimento } = require('../src/movimento'), C = require('../src/cinematica'), { MODELOS } = require('../src/modelos');
function cicloEm(nome, acel, vel, x) {
  const M = MODELOS[nome], d = { M, lim: C.limites(M), manual: false, velMonitor: 100, tool: C.NULO(), fino: false };
  const m = new Movimento(d), y0 = -152.5, P = (y, z) => C.T(x, y, z, 0, 180, 180);
  const r0 = C.inversa(M, P(y0, 100), true, [0, 0, 0, 0]); if (r0.erro) return NaN;
  m.q = r0.q;
  const pts = [P(y0, 125), P(y0 + 305, 125), P(y0 + 305, 100), P(y0 + 305, 125), P(y0, 125), P(y0, 100)];
  let t = 0, i = 0; const o = { vel, acc: acel, dec: acel };
  while ((i < pts.length || m.ocupado) && t < 9) {
    if (i < pts.length && !m.filaCheia) { const r = m.planLinear(pts[i], o); if (r.erro) return NaN; m.enfileira(r.seg); i++; }
    m.passo(0.001); t += 0.001;
  }
  return t;
}
/** melhor região do envelope (o catálogo avisa que o tempo não vale para qualquer caminho) */
function cicloAdept(nome, acel, vel = 100) {
  let melhor = Infinity, xm = 0;
  for (let x = 120; x <= MODELOS[nome].alcance - 20; x += 10) { const t = cicloEm(nome, acel, vel, x); if (t && t < melhor) { melhor = t; xm = x; } }
  return { t: melhor, x: xm };
}
module.exports = { cicloAdept, cicloEm };
if (require.main === module) for (const n of Object.keys(MODELOS)) console.log(n, [100, 200, 300, 400, 500, 700].map((a) => a + '%: ' + cicloAdept(n, a).t.toFixed(3) + ' s (x=' + cicloAdept(n, a).x + ')').join(' | '), '| catálogo', MODELOS[n].ciclo);
