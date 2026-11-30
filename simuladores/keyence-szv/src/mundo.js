'use strict';
/**
 * O "mundo" visto pelo plano de detecção do SZ-V (corte horizontal a ~0,15 m do piso), em mm.
 * Coordenadas = as do scanner (origem da zona de proteção, x à direita, y para a frente).
 * Na cena 3D: x(3D) = x/1000, z(3D) = -y/1000 (a célula do robô fica atrás do scanner, em y < 0).
 *
 * Fixos: paredes do galpão, coluna de comando, coluna de aço, palete, pernas da mesa, montantes da cerca.
 * Móveis (arrastados pelo aluno): corpo de prova Ø70 mm (a peça de teste do manual) e um carrinho.
 */
const SZV = require('../public/core/szv-comum');

const ret = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

const FIXOS = [
  { id: 'parede-frente', pts: [[-6000, 7000], [6000, 7000], [6000, 7200], [-6000, 7200]] },
  { id: 'parede-esq', pts: ret(-6200, -3600, -6000, 7200) },
  { id: 'parede-dir', pts: ret(6000, -3600, 6200, 7200) },
  { id: 'coluna-comando', pts: ret(-2700, 700, -1900, 1100) },
  { id: 'coluna-aco', pts: ret(3600, 3600, 4000, 4000) },
  { id: 'palete', pts: ret(-4500, 4300, -3300, 5300) },
  { id: 'cerca-esq', pts: ret(-1640, -3300, -1560, -200) },
  { id: 'cerca-dir', pts: ret(1560, -3300, 1640, -200) },
  { id: 'mesa-perna-e', pts: ret(-790, -280, -730, -220) },
  { id: 'mesa-perna-d', pts: ret(730, -280, 790, -220) },
];

class Mundo {
  constructor() {
    this.moveis = {
      peca: { id: 'peca', tipo: 'circulo', c: [2200, 3800], r: 35, nome: 'Corpo de prova Ø70 mm' },
      carro: { id: 'carro', tipo: 'ret', c: [-3300, 2500], w: 700, h: 500, nome: 'Carrinho' },
    };
    this.cacheFixos = FIXOS.map((o) => ({ tipo: 'poli', pts: o.pts }));
  }
  mover(id, x, y) {
    const m = this.moveis[id]; if (!m) return false;
    const lim = (v, a, b) => Math.max(a, Math.min(b, v));
    m.c = [lim(Math.round(x), -5800, 5800), lim(Math.round(y), 150, 6800)];
    return true;
  }
  figuras() {
    const f = this.cacheFixos.slice();
    for (const m of Object.values(this.moveis)) {
      if (m.tipo === 'circulo') f.push({ tipo: 'circulo', c: m.c, r: m.r, movel: m.id });
      else f.push({ tipo: 'poli', pts: ret(m.c[0] - m.w / 2, m.c[1] - m.h / 2, m.c[0] + m.w / 2, m.c[1] + m.h / 2), movel: m.id });
    }
    return f;
  }
  // Varredura: distância medida em cada feixe (mm, inteiro). 0 = nada devolveu luz até o alcance máximo.
  varrer(saida) {
    const fs = this.figuras();
    const d = saida || new Int32Array(SZV.N);
    for (let i = 0; i < SZV.N; i++) {
      let melhor = Infinity;
      for (const f of fs) { const it = SZV.intersecao(i, f); if (it && it[0] > 0 && it[0] < melhor) melhor = it[0]; }
      d[i] = melhor === Infinity || melhor > SZV.ALCANCE_MAX ? 0 : Math.round(melhor);
    }
    return d;
  }
  // qual objeto o feixe i atinge primeiro (para o histórico dizer o que foi detectado)
  objetoNoFeixe(i) {
    let melhor = Infinity, id = null;
    for (const f of this.figuras()) { const it = SZV.intersecao(i, f); if (it && it[0] > 0 && it[0] < melhor) { melhor = it[0]; id = f.movel || 'fixo'; } }
    return id;
  }
  retrato() { return { moveis: this.moveis, fixos: FIXOS }; }
}

module.exports = { Mundo, FIXOS };
