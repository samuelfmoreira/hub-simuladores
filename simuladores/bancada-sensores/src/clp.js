'use strict';
/**
 * CLP virtual da bancada, com os endereços do SIMATIC S7-1200 usado como referência:
 *   CPU 1212C DC/DC/DC: entradas I0.0 a I0.7 e saídas Q0.0 a Q0.5 · SM 1221: entradas I8.0 a I8.7
 *   memórias M0.0 a M0.7 · 4 temporizadores TON (T1 a T4) · 4 contadores CTU (C1 a C4)
 * Programa em Ladder simplificado (não é o TIA Portal), varredura de 20 ms.
 *
 * Programa = lista de degraus. Cada degrau:
 *   { com: 'comentário', itens: [ contato | { par: [ [contato...], [contato...] ] } ], out: saída }
 *   contato = { t: 'na' | 'nf' | 'p', e: 'I0.2' }           (p = borda de subida, vale 1 por uma varredura)
 *   saída   = { t: 'bobina' | 'set' | 'reset', e: 'Q0.0' }
 *           | { t: 'ton', e: 'T1', pt: 1.5 }                 (segundos)
 *           | { t: 'ctu', e: 'C1', pv: 3 }  |  { t: 'rstc', e: 'C1' }
 * Os itens ficam em série; dentro de um "par" os ramos ficam em paralelo e os contatos de cada ramo em série.
 */

const VARREDURA = 0.02;
const RE_CONTATO = /^(I[08]\.[0-7]|Q0\.[0-5]|M0\.[0-7]|T[1-4]|C[1-4])$/;
const RE_BIT = /^(Q0\.[0-5]|M0\.[0-7])$/;
const LIM = { degraus: 24, itens: 8, ramos: 4, contatos: 6 };

function validar(prog) {
  if (!Array.isArray(prog)) throw new Error('programa inválido');
  if (prog.length > LIM.degraus) throw new Error(`no máximo ${LIM.degraus} networks`);
  const contato = (c) => {
    if (!c || !['na', 'nf', 'p'].includes(c.t) || !RE_CONTATO.test(c.e)) throw new Error(`contato inválido: ${JSON.stringify(c)}`);
    return { t: c.t, e: c.e };
  };
  return prog.map((d) => {
    const itens = (d.itens || []).map((it) => {
      if (it && Array.isArray(it.par)) {
        if (it.par.length < 2 || it.par.length > LIM.ramos) throw new Error(`ramo paralelo com 2 a ${LIM.ramos} linhas`);
        return { par: it.par.map((ramo) => { if (!ramo.length || ramo.length > LIM.contatos) throw new Error('ramo paralelo vazio ou longo demais'); return ramo.map(contato); }) };
      }
      return contato(it);
    });
    if (itens.length > LIM.itens) throw new Error(`no máximo ${LIM.itens} elementos em série por network`);
    const o = d.out || {};
    let out;
    if (['bobina', 'set', 'reset'].includes(o.t)) { if (!RE_BIT.test(o.e)) throw new Error(`a saída ${o.t} precisa de um endereço Q ou M`); out = { t: o.t, e: o.e }; }
    else if (o.t === 'ton') { if (!/^T[1-4]$/.test(o.e)) throw new Error('temporizador: use T1 a T4'); out = { t: 'ton', e: o.e, pt: Math.max(0.1, Math.min(999, Math.round(Number(o.pt) * 10) / 10 || 1)) }; }
    else if (o.t === 'ctu') { if (!/^C[1-4]$/.test(o.e)) throw new Error('contador: use C1 a C4'); out = { t: 'ctu', e: o.e, pv: Math.max(1, Math.min(9999, Math.round(Number(o.pv)) || 1)) }; }
    else if (o.t === 'rstc') { if (!/^C[1-4]$/.test(o.e)) throw new Error('zerar contador: use C1 a C4'); out = { t: 'rstc', e: o.e }; }
    else throw new Error('todo network precisa terminar em uma saída');
    return { com: String(d.com || '').slice(0, 90), itens, out };
  });
}

class Clp {
  constructor(prog) {
    this.run = true;
    this.I = Array(16).fill(false); this.Q = Array(6).fill(false); this.M = Array(8).fill(false);
    this.T = Array.from({ length: 4 }, () => ({ et: 0, q: false, pt: 0, usado: false }));
    this.C = Array.from({ length: 4 }, () => ({ cv: 0, q: false, pv: 0, ant: false, usado: false }));
    this.bordas = new Map();
    this.live = []; this.avisos = []; this.acum = 0; this.ciclos = 0;
    this.carregar(prog || []);
  }

  carregar(prog) {
    this.prog = validar(prog);
    this.bordas.clear();
    this.T.forEach((t) => { t.usado = false; t.pt = 0; }); this.C.forEach((c) => { c.usado = false; c.pv = 0; });
    const bobinas = {}; this.avisos = [];
    this.prog.forEach((d, i) => {
      const o = d.out;
      if (o.t === 'ton') { const t = this.T[+o.e[1] - 1]; if (t.usado) this.avisos.push(`${o.e} aparece em mais de um network`); t.usado = true; t.pt = o.pt; }
      if (o.t === 'ctu') { const c = this.C[+o.e[1] - 1]; if (c.usado) this.avisos.push(`${o.e} aparece em mais de um network`); c.usado = true; c.pv = o.pv; }
      if (o.t === 'bobina') { if (bobinas[o.e] !== undefined) this.avisos.push(`bobina ${o.e} repetida nos networks ${bobinas[o.e] + 1} e ${i + 1}: vale a última`); bobinas[o.e] = i; }
    });
    this.T.forEach((t) => { if (!t.usado) { t.et = 0; t.q = false; } });
    this.C.forEach((c) => { if (!c.usado) { c.cv = 0; c.q = false; c.ant = false; } });
    this.live = this.prog.map(() => ({ it: [], pw: [], out: false }));
  }

  ler(e) {
    const n = +e[e.length - 1];
    switch (e[0]) {
      case 'I': return this.I[e[1] === '8' ? 8 + n : n];
      case 'Q': return this.Q[n];
      case 'M': return this.M[n];
      case 'T': return this.T[n - 1].q;
      case 'C': return this.C[n - 1].q;
      default: return false;
    }
  }
  escrever(e, v) { const n = +e[e.length - 1]; if (e[0] === 'Q') this.Q[n] = v; else this.M[n] = v; }

  contato(c, chave) {
    const v = this.ler(c.e);
    if (c.t === 'na') return v;
    if (c.t === 'nf') return !v;
    const ant = this.bordas.get(chave) || false; this.bordas.set(chave, v);
    return v && !ant;
  }

  /** Uma varredura: lê as entradas já copiadas em this.I, resolve os degraus de cima para baixo. */
  varrer() {
    this.ciclos++;
    this.prog.forEach((d, r) => {
      const lv = this.live[r]; lv.it = []; lv.pw = [];
      let p = true;
      d.itens.forEach((it, i) => {
        if (it.par) {
          const ramos = it.par.map((ramo, b) => ramo.map((c, k) => this.contato(c, `${r}:${i}:${b}:${k}`)));
          lv.it.push(ramos);
          p = p && ramos.some((ramo) => ramo.every(Boolean));
        } else {
          const v = this.contato(it, `${r}:${i}`);
          lv.it.push(v); p = p && v;
        }
        lv.pw.push(p);
      });
      lv.out = p;
      const o = d.out;
      if (o.t === 'bobina') this.escrever(o.e, p);
      else if (o.t === 'set') { if (p) this.escrever(o.e, true); }
      else if (o.t === 'reset') { if (p) this.escrever(o.e, false); }
      else if (o.t === 'ton') { const t = this.T[+o.e[1] - 1]; if (p) { t.et = Math.min(o.pt, t.et + VARREDURA); t.q = t.et >= o.pt - 1e-9; } else { t.et = 0; t.q = false; } }
      else if (o.t === 'ctu') { const c = this.C[+o.e[1] - 1]; if (p && !c.ant && c.cv < 9999) c.cv++; c.ant = p; c.q = c.cv >= o.pv; }
      else if (o.t === 'rstc') { const c = this.C[+o.e[1] - 1]; if (p) { c.cv = 0; c.q = false; } }
    });
  }

  /** Avança o tempo. energizado = CLP alimentado; entradas = estado elétrico das 8 entradas. */
  passo(dt, energizado, entradas) {
    if (!energizado || !this.run) {
      this.Q.fill(false);
      if (!energizado) { this.I.fill(false); this.M.fill(false); this.T.forEach((t) => { t.et = 0; t.q = false; }); this.bordas.clear(); }
      else for (let i = 0; i < 16; i++) this.I[i] = !!entradas[i];
      this.live.forEach((lv) => { lv.out = false; lv.pw = lv.pw.map(() => false); });
      this.acum = 0;
      return;
    }
    this.acum += dt;
    while (this.acum >= VARREDURA - 1e-9) {
      this.acum -= VARREDURA;
      for (let i = 0; i < 16; i++) this.I[i] = !!entradas[i];
      this.varrer();
    }
  }
}

// ------------------------------------------------------------------ programas de exemplo
const c = (t, e) => ({ t, e });
const EXEMPLOS = [
  { id: 'selo', nome: 'Liga e desliga a esteira (selo)', texto: 'B1 liga, B2 desliga. O contato de Q0.0 em paralelo com B1 mantém a esteira ligada depois de soltar o botão.',
    prog: [
      { com: 'Esteira: B1 liga, B2 (NF) desliga, Q0.0 faz o selo', itens: [{ par: [[c('na', 'I0.0')], [c('na', 'Q0.0')]] }, c('na', 'I0.1')], out: { t: 'bobina', e: 'Q0.0' } },
      { com: 'Sinaleiro verde: esteira rodando', itens: [c('na', 'Q0.0')], out: { t: 'bobina', e: 'Q0.2' } },
    ] },
  { id: 'sinal', nome: 'Sensor acende o sinaleiro', texto: 'O mais simples possível: o sensor ligado em I0.2 acende o sinaleiro amarelo. Use para testar a ligação e o ajuste.',
    prog: [
      { com: 'Esteira: B1 liga, B2 (NF) desliga', itens: [{ par: [[c('na', 'I0.0')], [c('na', 'Q0.0')]] }, c('na', 'I0.1')], out: { t: 'bobina', e: 'Q0.0' } },
      { com: 'Sensor em I0.2 acende o amarelo', itens: [c('na', 'I0.2')], out: { t: 'bobina', e: 'Q0.4' } },
    ] },
  { id: 'contar', nome: 'Contar peças e parar no lote', texto: 'Cada peça que passa pelo sensor de I0.2 soma 1 em C1. Com 5 peças a esteira para e o vermelho acende. B1 zera e recomeça.',
    prog: [
      { com: 'Esteira: liga em B1, para com B2 ou com o lote completo (C1)', itens: [{ par: [[c('na', 'I0.0')], [c('na', 'Q0.0')]] }, c('na', 'I0.1'), c('nf', 'C1')], out: { t: 'bobina', e: 'Q0.0' } },
      { com: 'Conta uma peça a cada subida do sensor', itens: [c('na', 'I0.2')], out: { t: 'ctu', e: 'C1', pv: 5 } },
      { com: 'Lote completo: sinaleiro vermelho', itens: [c('na', 'C1')], out: { t: 'bobina', e: 'Q0.3' } },
      { com: 'B1 zera o contador para o próximo lote', itens: [c('p', 'I0.0')], out: { t: 'rstc', e: 'C1' } },
      { com: 'Sinaleiro verde: esteira rodando', itens: [c('na', 'Q0.0')], out: { t: 'bobina', e: 'Q0.2' } },
    ] },
  { id: 'separar', nome: 'Separar as peças de metal', texto: 'O sensor indutivo da estação E4 (em I0.2) vê o metal. Um temporizador espera a peça chegar ao expulsor e outro dá o tempo do golpe.',
    prog: [
      { com: 'Esteira: B1 liga, B2 (NF) desliga', itens: [{ par: [[c('na', 'I0.0')], [c('na', 'Q0.0')]] }, c('na', 'I0.1')], out: { t: 'bobina', e: 'Q0.0' } },
      { com: 'Metal na estação E4: guarda o pedido de expulsão', itens: [c('p', 'I0.2')], out: { t: 'set', e: 'M0.0' } },
      { com: 'Espera a peça andar da E4 até o expulsor', itens: [c('na', 'M0.0'), c('na', 'Q0.0')], out: { t: 'ton', e: 'T1', pt: 1.8 } },
      { com: 'Avança o expulsor Y1', itens: [c('na', 'T1')], out: { t: 'bobina', e: 'Q0.1' } },
      { com: 'Tempo do golpe', itens: [c('na', 'T1')], out: { t: 'ton', e: 'T2', pt: 0.4 } },
      { com: 'Fim do golpe: apaga o pedido', itens: [c('na', 'T2')], out: { t: 'reset', e: 'M0.0' } },
      { com: 'Sinaleiro verde: esteira rodando', itens: [c('na', 'Q0.0')], out: { t: 'bobina', e: 'Q0.2' } },
      { com: 'Sinaleiro amarelo: peça de metal a caminho', itens: [c('na', 'M0.0')], out: { t: 'bobina', e: 'Q0.4' } },
    ] },
];

module.exports = { Clp, validar, EXEMPLOS, VARREDURA, LIM };
