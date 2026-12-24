'use strict';
/**
 * S7-1200 virtual com analógicas (módulo comum do HUB: igual nos simuladores que têm o "S7-1200 virtual · Ladder").
 *
 *   CPU 1212C DC/DC/DC   entradas I0.0 a I0.7 · saídas Q0.0 a Q0.5
 *   SM 1234 4AI/2AQ      entradas IW96, IW98, IW100, IW102 · saídas QW96, QW98   (4 mA = 0, 20 mA = 27648; fio partido = 32767)
 *   Memórias             M0.0 a M1.7 (Bool) · MW10 a MW18 (Int) · MD20 a MD64 (Real)
 *   Blocos               T1 a T8 (TON/TOF) · C1 a C4 (CTU) · PID1 e PID2 (PID_Compact simplificado)
 *
 * Ladder simplificado (não é o TIA Portal), varredura de 20 ms. Programa = lista de networks:
 *   { com, itens: [ contato | { par: [[contato...], [contato...]] } ], out }
 *   contato = { t: 'na'|'nf'|'p', e: 'I0.2' } | { t: 'cmp', op: '>=', a: 'MD20', b: 80 }
 *   out     = { t: 'bobina'|'set'|'reset', e } | { t: 'ton'|'tof', e: 'T1', pt } | { t: 'ctu', e: 'C1', pv } | { t: 'rstc', e: 'C1' }
 *           | { t: 'norm'|'scale', in, min, max, out } | { t: 'move', in, out } | { t: 'mat', op: '+', a, b, out }
 *           | { t: 'pid', e: 'PID1', sp, pv, out, kp, ti, td, inv }
 */
const VARREDURA = 0.02, CICLO_PID = 0.1, FUNDO = 27648;
const pares = (a, b, p) => Array.from({ length: Math.floor((b - a) / p) + 1 }, (_, i) => a + i * p);
const ENDS = {
  I: pares(0, 7, 1).map((i) => `I0.${i}`), Q: pares(0, 5, 1).map((i) => `Q0.${i}`), M: pares(0, 15, 1).map((i) => `M${i >> 3}.${i & 7}`),
  IW: pares(96, 102, 2).map((i) => `IW${i}`), QW: pares(96, 98, 2).map((i) => `QW${i}`), MW: pares(10, 18, 2).map((i) => `MW${i}`), MD: pares(20, 64, 4).map((i) => `MD${i}`),
  T: pares(1, 8, 1).map((i) => `T${i}`), C: pares(1, 4, 1).map((i) => `C${i}`), PID: ['PID1', 'PID2'],
};
const BIT_LE = new Set([...ENDS.I, ...ENDS.Q, ...ENDS.M, ...ENDS.T, ...ENDS.C]), BIT_ESC = new Set([...ENDS.Q, ...ENDS.M]);
const NUM_LE = new Set([...ENDS.IW, ...ENDS.QW, ...ENDS.MW, ...ENDS.MD]), NUM_ESC = new Set([...ENDS.QW, ...ENDS.MW, ...ENDS.MD]);
const OPS_CMP = ['>=', '<=', '>', '<', '==', '<>'], OPS_MAT = ['+', '-', '*', '/'];
const LIM = { degraus: 40, itens: 8, ramos: 4, contatos: 6 };
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

function validar(prog) {
  if (!Array.isArray(prog)) throw new Error('programa inválido');
  if (prog.length > LIM.degraus) throw new Error(`no máximo ${LIM.degraus} networks`);
  const oper = (v, q) => {                                             // operando numérico: endereço ou constante
    if (typeof v === 'string' && NUM_LE.has(v)) return v;
    const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
    if (v === '' || v === null || v === undefined || !Number.isFinite(n) || Math.abs(n) > 1e9) throw new Error(`${q}: use um endereço (IW, QW, MW, MD) ou um número`);
    return n;
  };
  const dest = (v) => { if (!NUM_ESC.has(v)) throw new Error('OUT: use QW, MW ou MD'); return v; };
  const contato = (c) => {
    if (c && c.t === 'cmp') { if (!OPS_CMP.includes(c.op)) throw new Error('comparação inválida'); return { t: 'cmp', op: c.op, a: oper(c.a, 'comparação'), b: oper(c.b, 'comparação') }; }
    if (!c || !['na', 'nf', 'p'].includes(c.t) || !BIT_LE.has(c.e)) throw new Error('contato inválido');
    return { t: c.t, e: c.e };
  };
  return prog.map((d) => {
    const itens = ((d && d.itens) || []).map((it) => {
      if (it && Array.isArray(it.par)) {
        if (it.par.length < 2 || it.par.length > LIM.ramos) throw new Error(`ramo paralelo com 2 a ${LIM.ramos} linhas`);
        return { par: it.par.map((r) => { if (!Array.isArray(r) || !r.length || r.length > LIM.contatos) throw new Error('ramo paralelo vazio ou longo demais'); return r.map(contato); }) };
      }
      return contato(it);
    });
    if (itens.length > LIM.itens) throw new Error(`no máximo ${LIM.itens} elementos em série por network`);
    const o = (d && d.out) || {}, bloco = (l, q) => { if (!ENDS[l].includes(o.e)) throw new Error(`${q}: endereço inválido`); return o.e; };
    const num = (v, a, b, p) => { const n = Number(v); return lim(Number.isFinite(n) ? n : p, a, b); };
    let out;
    switch (o.t) {
      case 'bobina': case 'set': case 'reset': if (!BIT_ESC.has(o.e)) throw new Error('a saída precisa de um endereço Q ou M'); out = { t: o.t, e: o.e }; break;
      case 'ton': case 'tof': out = { t: o.t, e: bloco('T', 'temporizador'), pt: Math.round(num(o.pt, 0.1, 999, 1) * 10) / 10 }; break;
      case 'ctu': out = { t: 'ctu', e: bloco('C', 'contador'), pv: Math.round(num(o.pv, 1, 9999, 1)) }; break;
      case 'rstc': out = { t: 'rstc', e: bloco('C', 'contador') }; break;
      case 'norm': case 'scale': out = { t: o.t, in: oper(o.in, 'VALUE'), min: oper(o.min, 'MIN'), max: oper(o.max, 'MAX'), out: dest(o.out) }; break;
      case 'move': out = { t: 'move', in: oper(o.in, 'IN'), out: dest(o.out) }; break;
      case 'mat': if (!OPS_MAT.includes(o.op)) throw new Error('operação inválida'); out = { t: 'mat', op: o.op, a: oper(o.a, 'IN1'), b: oper(o.b, 'IN2'), out: dest(o.out) }; break;
      case 'pid': out = { t: 'pid', e: bloco('PID', 'PID'), sp: oper(o.sp, 'Setpoint'), pv: oper(o.pv, 'Input'), out: dest(o.out), kp: num(o.kp, 0, 1000, 1), ti: num(o.ti, 0, 9999, 20), td: num(o.td, 0, 999, 0), inv: !!o.inv }; break;
      default: throw new Error('todo network precisa terminar em uma instrução de saída');
    }
    return { com: String((d && d.com) || '').slice(0, 90), itens, out };
  });
}

/** Corrente no canal (mA) para a palavra do cartão, na faixa 4–20 mA (tabela do manual do S7-1200). */
function maParaPalavra(mA) { if (!(mA >= 1.185) || mA > 22.81) return 32767; return Math.round((mA - 4) / 16 * FUNDO / 8) * 8; }
/** Palavra da saída analógica para corrente (mA). */
const palavraParaMa = (w) => lim(4 + 16 * w / FUNDO, 0, 22.81);

class Clp {
  constructor(prog, iniciais) {
    this.run = true; this.on = false; this.b = {}; this.n = {}; this.iniciais = {};
    for (const e of [...ENDS.I, ...ENDS.Q, ...ENDS.M]) this.b[e] = false;
    for (const e of NUM_LE) this.n[e] = 0;
    this.T = {}; ENDS.T.forEach((t) => { this.T[t] = { et: 0, q: false, pt: 0, usado: false }; });
    this.C = {}; ENDS.C.forEach((c) => { this.C[c] = { cv: 0, q: false, pv: 0, ant: false, usado: false }; });
    this.P = {}; ENDS.PID.forEach((p) => { this.P[p] = { i: 0, y: 0, ant: null, acum: 0, on: false, usado: false }; });
    this.bordas = new Map(); this.live = []; this.avisos = []; this.acum = 0; this.ciclos = 0;
    this.definirIniciais(iniciais); this.carregar(prog || []);
  }

  /** Valor inicial das memórias numéricas (o "Start value" do DB): vale ao ligar a CPU e quando o aluno muda na tabela. */
  definirIniciais(v) { for (const [e, x] of Object.entries(v || {})) if (/^M[WD]/.test(e) && NUM_LE.has(e) && Number.isFinite(Number(x))) { this.iniciais[e] = Number(x); this.escNum(e, Number(x)); } }

  carregar(prog) {
    this.prog = validar(prog); this.bordas.clear(); this.avisos = [];
    for (const g of [this.T, this.C, this.P]) for (const k of Object.keys(g)) g[k].usado = false;
    const visto = {}, repete = (e, i, q) => { if (visto[e] !== undefined) this.avisos.push(`${q} ${e} aparece nos networks ${visto[e] + 1} e ${i + 1}: vale o último`); visto[e] = i; };
    this.prog.forEach((d, i) => {
      const o = d.out;
      if (o.t === 'ton' || o.t === 'tof') { repete(o.e, i, 'o temporizador'); this.T[o.e].usado = true; this.T[o.e].pt = o.pt; }
      else if (o.t === 'ctu') { repete(o.e, i, 'o contador'); this.C[o.e].usado = true; this.C[o.e].pv = o.pv; }
      else if (o.t === 'pid') { repete(o.e, i, 'o bloco'); this.P[o.e].usado = true; }
      else if (o.t === 'bobina') repete(o.e, i, 'a bobina');
    });
    for (const t of Object.values(this.T)) if (!t.usado) { t.et = 0; t.q = false; }
    for (const c of Object.values(this.C)) if (!c.usado) { c.cv = 0; c.q = false; c.ant = false; }
    const escreve = new Set(this.prog.map((d) => d.out.e || d.out.out).concat(this.prog.map((d) => d.out.out)));
    for (const e of ENDS.Q) if (!escreve.has(e)) this.b[e] = false;
    for (const e of ENDS.QW) if (!escreve.has(e)) this.n[e] = 0;
    this.live = this.prog.map(() => ({ it: [], pw: [], out: false }));
  }

  lerBit(e) { if (e[0] === 'T') return this.T[e].q; if (e[0] === 'C') return this.C[e].q; return !!this.b[e]; }
  num(v) { return typeof v === 'number' ? v : this.n[v]; }
  escNum(e, v) { if (!Number.isFinite(v)) return; this.n[e] = e.startsWith('MD') ? Math.fround(v) : lim(Math.round(v), -32768, 32767); }

  contato(c, chave) {
    if (c.t === 'cmp') { const a = this.num(c.a), b = this.num(c.b); switch (c.op) { case '>=': return a >= b; case '<=': return a <= b; case '>': return a > b; case '<': return a < b; case '==': return a === b; default: return a !== b; } }
    const v = this.lerBit(c.e);
    if (c.t === 'na') return v; if (c.t === 'nf') return !v;
    const ant = this.bordas.get(chave) || false; this.bordas.set(chave, v); return v && !ant;
  }

  varrer() {
    this.ciclos++;
    this.prog.forEach((d, r) => {
      const lv = this.live[r]; lv.it = []; lv.pw = []; let p = true;
      d.itens.forEach((it, i) => {
        if (it.par) { const rs = it.par.map((ramo, b) => ramo.map((c, k) => this.contato(c, `${r}:${i}:${b}:${k}`))); lv.it.push(rs); p = p && rs.some((x) => x.every(Boolean)); }
        else { const v = this.contato(it, `${r}:${i}`); lv.it.push(v); p = p && v; }
        lv.pw.push(p);
      });
      lv.out = p; const o = d.out;
      switch (o.t) {
        case 'bobina': this.b[o.e] = p; break;
        case 'set': if (p) this.b[o.e] = true; break;
        case 'reset': if (p) this.b[o.e] = false; break;
        case 'ton': { const t = this.T[o.e]; if (p) { t.et = Math.min(o.pt, t.et + VARREDURA); t.q = t.et >= o.pt - 1e-9; } else { t.et = 0; t.q = false; } break; }
        case 'tof': { const t = this.T[o.e]; if (p) { t.et = 0; t.q = true; } else if (t.q) { t.et = Math.min(o.pt, t.et + VARREDURA); if (t.et >= o.pt - 1e-9) t.q = false; } break; }
        case 'ctu': { const c = this.C[o.e]; if (p && !c.ant && c.cv < 9999) c.cv++; c.ant = p; c.q = c.cv >= o.pv; break; }
        case 'rstc': { const c = this.C[o.e]; if (p) { c.cv = 0; c.q = false; } break; }
        case 'norm': if (p) { const a = this.num(o.min), b = this.num(o.max); if (b !== a) this.escNum(o.out, (this.num(o.in) - a) / (b - a)); } break;
        case 'scale': if (p) { const a = this.num(o.min), b = this.num(o.max); this.escNum(o.out, a + this.num(o.in) * (b - a)); } break;
        case 'move': if (p) this.escNum(o.out, this.num(o.in)); break;
        case 'mat': if (p) { const a = this.num(o.a), b = this.num(o.b); this.escNum(o.out, o.op === '+' ? a + b : o.op === '-' ? a - b : o.op === '*' ? a * b : b === 0 ? NaN : a / b); } break;
        case 'pid': this.pid(o, p); break;
      }
    });
  }

  /** PID posicional, 0 a 100 %, integral que não acumula na saturação. Network sem energia: bloco inativo, saída 0. */
  pid(o, p) {
    const P = this.P[o.e]; P.on = p;
    if (!p) { P.i = 0; P.y = 0; P.ant = null; P.acum = 0; }
    else {
      P.acum += VARREDURA;
      if (P.ant === null || P.acum >= CICLO_PID - 1e-9) {
        const pv = this.num(o.pv), k = o.inv ? -1 : 1, e = (this.num(o.sp) - pv) * k, dt = CICLO_PID;
        const prop = o.kp * e, der = P.ant === null || !o.td ? 0 : -o.kp * o.td * (pv - P.ant) * k / dt, di = o.ti > 0 ? o.kp * e * dt / o.ti : 0;
        const y = prop + P.i + di + der; if ((y <= 100 || di < 0) && (y >= 0 || di > 0)) P.i += di;
        P.i = lim(P.i, -100, 200); P.y = lim(prop + P.i + der, 0, 100); P.ant = pv; P.acum = 0;
      }
    }
    this.escNum(o.out, /^QW/.test(o.out) ? P.y / 100 * FUNDO : P.y);
  }

  /** Avança o tempo. energizado = CPU alimentada; di = 8 entradas; aiMa = 4 correntes (mA), ou null com o cartão sem 24 V. */
  passo(dt, energizado, di, aiMa) {
    if (energizado && !this.on) { for (const e of [...ENDS.MW, ...ENDS.MD]) this.n[e] = 0; for (const [e, v] of Object.entries(this.iniciais)) this.escNum(e, v); }
    this.on = energizado;
    const copiar = () => { ENDS.I.forEach((e, i) => { this.b[e] = !!di[i]; }); ENDS.IW.forEach((e, i) => { this.n[e] = aiMa ? maParaPalavra(aiMa[i]) : 32767; }); };
    if (!energizado || !this.run) {
      ENDS.Q.forEach((e) => { this.b[e] = false; }); ENDS.QW.forEach((e) => { this.n[e] = 0; });
      for (const P of Object.values(this.P)) { P.i = 0; P.y = 0; P.ant = null; P.on = false; }
      if (!energizado) { for (const e of [...ENDS.I, ...ENDS.M]) this.b[e] = false; for (const e of ENDS.IW) this.n[e] = 0; for (const t of Object.values(this.T)) { t.et = 0; t.q = false; } this.bordas.clear(); } else copiar();
      this.live.forEach((lv) => { lv.out = false; lv.pw = lv.pw.map(() => false); }); this.acum = 0; return;
    }
    this.acum += dt;
    while (this.acum >= VARREDURA - 1e-9) { this.acum -= VARREDURA; copiar(); this.varrer(); }
  }

  retrato() {
    return { on: this.on, run: this.run, b: Object.fromEntries(Object.entries(this.b).map(([k, v]) => [k, v ? 1 : 0])), n: Object.fromEntries(Object.entries(this.n).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
      T: Object.fromEntries(Object.entries(this.T).filter(([, t]) => t.usado).map(([k, t]) => [k, [Math.round(t.et * 100) / 100, t.q ? 1 : 0]])), C: Object.fromEntries(Object.entries(this.C).filter(([, c]) => c.usado).map(([k, c]) => [k, [c.cv, c.q ? 1 : 0]])),
      P: Object.fromEntries(Object.entries(this.P).filter(([, p]) => p.usado).map(([k, p]) => [k, [Math.round(p.y * 10) / 10, p.on ? 1 : 0]])), live: this.live, avisos: this.avisos };
  }
}
module.exports = { Clp, validar, ENDS, OPS_CMP, OPS_MAT, LIM, VARREDURA, FUNDO, maParaPalavra, palavraParaMa };
