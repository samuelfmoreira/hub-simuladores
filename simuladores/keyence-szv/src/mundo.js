'use strict';
/**
 * O "mundo" visto pelo plano de detecção do SZ-V (corte horizontal a ~0,15 m do piso), em mm.
 * Coordenadas = as do scanner (origem da zona de proteção, x à direita, y para a frente).
 * Na cena 3D: x(3D) = x/1000, z(3D) = -y/1000 (a célula do robô fica atrás do scanner, em y < 0).
 *
 * Fixos: paredes do galpão, coluna de comando, coluna de aço, palete, pernas da mesa, montantes da cerca.
 * Móveis (arrastados pelo aluno): corpo de prova Ø70 mm (a peça de teste do manual) e um carrinho.
 * Pessoa (modo "Andar" da tela, opção "o scanner me enxerga"): duas pernas de Ø110 mm (cano da bota), afastadas 184 mm, viradas para onde ela olha.
 * Visitantes (realidade virtual no celular, entrada "como pessoa"): as mesmas duas pernas, uma dupla por óculos (até 8 ao mesmo tempo).
 */
const SZV = require('../public/core/szv-comum');
const COL = require('../public/core/szv-colisao');

const ret = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
const MAX_VISITANTES = 8;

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
    this.pessoa = null;                                         // { c: [x, y], ang } enquanto alguém anda pela cena como pessoa; não é gravada
    this.visitantes = new Map();                                // id do óculos -> { id, c: [x, y], ang }: quem anda de óculos como pessoa; não é gravado
  }
  // A tela manda a posição dos pés e para onde a pessoa olha (ang em rad, 0 = +x, 90° = +y). Fica sempre dentro do galpão.
  pessoaEm(x, y, ang) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const g = COL.GALPAO, r = COL.FORMAS.pessoa.r;
    this.pessoa = { c: [Math.round(Math.max(g.x1 + r, Math.min(g.x2 - r, x))), Math.round(Math.max(g.y1 + r, Math.min(g.y2 - r, y)))], ang: Number.isFinite(ang) ? ang : Math.PI / 2 };
    return true;
  }
  pessoaSai() { this.pessoa = null; }
  // Quem anda de óculos (realidade virtual): mesma regra da pessoa da tela. No máximo MAX_VISITANTES; os demais ficam só olhando.
  visitanteEm(id, x, y, ang) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || (!this.visitantes.has(id) && this.visitantes.size >= MAX_VISITANTES)) return false;
    const g = COL.GALPAO, r = COL.FORMAS.pessoa.r, v = this.visitantes.get(id);
    this.visitantes.set(id, { id, c: [Math.round(Math.max(g.x1 + r, Math.min(g.x2 - r, x))), Math.round(Math.max(g.y1 + r, Math.min(g.y2 - r, y)))], ang: Number.isFinite(ang) ? ang : (v ? v.ang : Math.PI / 2) });
    return true;
  }
  visitanteSai(id) { return this.visitantes.delete(id); }
  // Coloca (botões da tela, dados gravados) ou arrasta (mouse no 3D) um móvel. Nada atravessa nada: a regra é a de
  // public/core/szv-colisao.js, a mesma que a tela usa. Devolve true se o objeto mudou de lugar.
  mover(id, x, y, arrasto = false) {
    const m = this.moveis[id]; if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const outros = {}; for (const [k, o] of Object.entries(this.moveis)) if (k !== id) outros[k] = o.c;
    const alvo = [Math.round(x), Math.round(y)];
    const novo = arrasto ? COL.arrastar(id, m.c, alvo, outros) : (COL.livre(id, alvo[0], alvo[1], outros) ? alvo : null);
    if (!novo) { this.ultimoImpedimento = COL.impedimento(id, alvo[0], alvo[1], outros); return false; }
    const mudou = novo[0] !== m.c[0] || novo[1] !== m.c[1]; m.c = novo; this.ultimoImpedimento = null;
    return mudou;
  }
  figuras() {
    const f = this.cacheFixos.slice();
    for (const m of Object.values(this.moveis)) {
      if (m.tipo === 'circulo') f.push({ tipo: 'circulo', c: m.c, r: m.r, movel: m.id });
      else f.push({ tipo: 'poli', pts: ret(m.c[0] - m.w / 2, m.c[1] - m.h / 2, m.c[0] + m.w / 2, m.c[1] + m.h / 2), movel: m.id });
    }
    const pernas = (p) => {                                     // pernas à esquerda e à direita de quem anda
      const [x, y] = p.c, dx = -Math.sin(p.ang) * 92, dy = Math.cos(p.ang) * 92;
      f.push({ tipo: 'circulo', c: [x + dx, y + dy], r: 55, movel: 'pessoa' }, { tipo: 'circulo', c: [x - dx, y - dy], r: 55, movel: 'pessoa' });
    };
    if (this.pessoa) pernas(this.pessoa);
    for (const v of this.visitantes.values()) pernas(v);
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

module.exports = { Mundo, FIXOS, MAX_VISITANTES };
