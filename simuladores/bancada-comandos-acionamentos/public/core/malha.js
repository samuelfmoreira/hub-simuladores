/* Laboratório de Acionamentos - núcleo elétrico: análise nodal em fasores (números complexos).
 * Fios e contatos fechados unem bornes no mesmo NÓ. O que tem impedância (R, L, C, bobina, enrolamento, medição) e as fontes
 * entram numa matriz Y·V = I, resolvida uma vez para cada GRUPO de frequência: 'cc' (0 Hz), 'rede' (60 Hz), as harmônicas da
 * rede e a saída de cada conversor. O valor real é a soma dos grupos (superposição). Sem relógio e sem sorteio. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  const inv2 = (r, x) => { const d = r * r + x * x || 1e-30; return [r / d, -x / d]; };
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const som = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mod = (a) => Math.hypot(a[0], a[1]);
  const pol = (m, th) => [m * Math.cos(th), m * Math.sin(th)], ang = (a) => Math.atan2(a[1], a[0]);

  /** Resolve A·x = b (complexo, denso, pivô parcial). A e b são destruídos. */
  function gauss(n, Ar, Ai, br, bi) {
    for (let c = 0; c < n; c++) {
      let p = c, m = -1; for (let r = c; r < n; r++) { const k = r * n + c, q = Ar[k] * Ar[k] + Ai[k] * Ai[k]; if (q > m) { m = q; p = r; } }
      if (m < 1e-30) continue;
      if (p !== c) { for (let j = c; j < n; j++) { const a = c * n + j, b = p * n + j; let t = Ar[a]; Ar[a] = Ar[b]; Ar[b] = t; t = Ai[a]; Ai[a] = Ai[b]; Ai[b] = t; } let t = br[c]; br[c] = br[p]; br[p] = t; t = bi[c]; bi[c] = bi[p]; bi[p] = t; }
      const kc = c * n + c, dr = Ar[kc], di = Ai[kc], d = dr * dr + di * di;
      for (let r = c + 1; r < n; r++) { const k = r * n + c, xr = Ar[k], xi = Ai[k]; if (xr === 0 && xi === 0) continue; const fr = (xr * dr + xi * di) / d, fi = (xi * dr - xr * di) / d;
        for (let j = c + 1; j < n; j++) { const a = c * n + j, b = r * n + j, ur = Ar[a], ui = Ai[a]; if (ur !== 0 || ui !== 0) { Ar[b] -= fr * ur - fi * ui; Ai[b] -= fr * ui + fi * ur; } }
        br[r] -= fr * br[c] - fi * bi[c]; bi[r] -= fr * bi[c] + fi * br[c]; }
    }
    for (let r = n - 1; r >= 0; r--) { let sr = br[r], si = bi[r]; for (let j = r + 1; j < n; j++) { const k = r * n + j; sr -= Ar[k] * br[j] - Ai[k] * bi[j]; si -= Ar[k] * bi[j] + Ai[k] * br[j]; }
      const k = r * n + r, dr = Ar[k], di = Ai[k], d = dr * dr + di * di; if (d < 1e-30) { br[r] = bi[r] = 0; } else { br[r] = (sr * dr + si * di) / d; bi[r] = (si * dr - sr * di) / d; } }
  }

  /** União de bornes em nós. */
  class Nos {
    constructor() { this.pai = new Map(); this.arestas = []; }
    acha(k) { const P = this.pai; if (!P.has(k)) { P.set(k, k); return k; } let r = k; while (P.get(r) !== r) r = P.get(r); while (P.get(k) !== r) { const q = P.get(k); P.set(k, r); k = q; } return r; }
    une(a, b, id) { this.arestas.push([a, b, id]); const x = this.acha(a), y = this.acha(b); if (x !== y) this.pai.set(x, y); }
  }

  /* Elementos:
   *  { k:'Z', a, b, r, l, c }          impedância em série r + jwl + 1/(jwc) (c ausente = curto; em cc com c = aberto)
   *  { k:'Y', a, b, y:[g,b] , so }     admitância dada (só no grupo "so")
   *  { k:'E', a, b, v:[re,im], r, x, gr } fonte de tensão (+ em a) com impedância série; em outros grupos só a impedância
   *  { k:'I', a, b, i:[re,im], gr }    fonte de corrente: injeta em a, retira de b
   *  { k:'P', portas:[[a,b]...], Y:(grupo)=>{re,im}|null }   multiporta (motores)
   *  { k:'T', enr:[{a,b,n,r,x}], xm }  transformador: enrolamentos com n espiras (em volts por volt de núcleo)
   *  Depois de resolver, cada elemento guarda a corrente do grupo em el.I[id] (de a para b); em 'P', um vetor por porta. */
  function resolve(nos, els, gr, terra, extraV) {
    const w = gr.w, idx = new Map(), N = (k) => nos.acha(k), T0 = terra ? N(terra) : null;
    // alcance: só os nós ligados às fontes deste grupo
    const viz = new Map(), liga = (a, b) => { if (a === T0 || b === T0) return; if (!viz.has(a)) viz.set(a, []); if (!viz.has(b)) viz.set(b, []); viz.get(a).push(b); viz.get(b).push(a); }, fila = [], ativos = [];
    for (const e of els) {
      if (e.off || (e.so && e.so !== gr.id && e.so !== gr.base)) continue; let nn;
      if (e.k === 'P') nn = e.portas.flat().map(N); else if (e.k === 'T') { nn = e.enr.flatMap((q) => [N(q.a), N(q.b)]); } else nn = [N(e.a), N(e.b)];
      if (e.k === 'Z' && w === 0 && e.c) continue;
      if (e.k === 'P' && !(e._Y = e.Y(gr))) continue;
      e._n = nn; ativos.push(e);
      if (e.k === 'I') { if (e.gr === gr.id) fila.push(nn[0], nn[1]); continue; }
      if (e.k === 'T' && w === 0) { for (let i = 0; i < nn.length; i += 2) liga(nn[i], nn[i + 1]); }
      else for (let i = 1; i < nn.length; i++) liga(nn[0], nn[i]);
      if (nn.length === 2 && nn[0] !== nn[1] && (nn[0] === T0 || nn[1] === T0)) { /* ligado ao terra: não propaga */ }
      if (e.k === 'E' && e.gr === gr.id) fila.push(nn[0], nn[1]);
    }
    if (extraV) for (const k of extraV) fila.push(N(k));
    const V = new Map(); if (T0 !== null) V.set(T0, [0, 0]); if (!fila.length) { for (const e of ativos) { e.I = e.I || {}; delete e.I[gr.id]; } return V; }
    while (fila.length) { const k = fila.pop(); if (k === T0 || idx.has(k)) continue; idx.set(k, idx.size); const L = viz.get(k); if (L) for (const q of L) if (!idx.has(q)) fila.push(q); }
    const tr = ativos.filter((e) => e.k === 'T' && w > 0 && e._n.some((k) => idx.has(k))); tr.forEach((e) => { e._e = idx.size; idx.set(e, e._e); });
    const n = idx.size, Ar = new Float64Array(n * n), Ai = new Float64Array(n * n), br = new Float64Array(n), bi = new Float64Array(n), I = (k) => (k === T0 ? -1 : idx.has(k) ? idx.get(k) : -2);
    for (let i = 0; i < n; i++) Ar[i * n + i] = 1e-9;
    const cond = (a, b, y) => { if (a >= 0) { Ar[a * n + a] += y[0]; Ai[a * n + a] += y[1]; } if (b >= 0) { Ar[b * n + b] += y[0]; Ai[b * n + b] += y[1]; } if (a >= 0 && b >= 0 && a !== b) { Ar[a * n + b] -= y[0]; Ai[a * n + b] -= y[1]; Ar[b * n + a] -= y[0]; Ai[b * n + a] -= y[1]; } else if (a >= 0 && a === b) { Ar[a * n + a] -= 2 * y[0]; Ai[a * n + a] -= 2 * y[1]; } };
    const inj = (a, b, i) => { if (a >= 0) { br[a] += i[0]; bi[a] += i[1]; } if (b >= 0) { br[b] -= i[0]; bi[b] -= i[1]; } };
    for (const e of ativos) {
      const nn = e._n; if (!nn.some((k) => idx.has(k))) { e._on = false; continue; } e._on = true;
      if (e.k === 'Z') { e._y = inv2(e.r || 1e-6, w * (e.l || 0) - (e.c ? 1 / (w * e.c) : 0)); cond(I(nn[0]), I(nn[1]), e._y); }
      else if (e.k === 'Y') { e._y = e.y; cond(I(nn[0]), I(nn[1]), e.y); }
      else if (e.k === 'E') { e._y = inv2(e.r, w ? (e.x || 0) * (gr.h || 1) : 0); cond(I(nn[0]), I(nn[1]), e._y); if (e.gr === gr.id) inj(I(nn[0]), I(nn[1]), mul(e.v, e._y)); }
      else if (e.k === 'I') { if (e.gr === gr.id) inj(I(nn[0]), I(nn[1]), e.i); }
      else if (e.k === 'P') { const m = e.portas.length, Y = e._Y; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const yr = Y.re[i * m + j], yi = Y.im[i * m + j]; if (!yr && !yi) continue;
        for (const [ki, si] of [[2 * i, 1], [2 * i + 1, -1]]) { const a = I(nn[ki]); if (a < 0) continue; for (const [kj, sj] of [[2 * j, 1], [2 * j + 1, -1]]) { const b = I(nn[kj]); if (b < 0) continue; Ar[a * n + b] += si * sj * yr; Ai[a * n + b] += si * sj * yi; } } } }
      else if (e.k === 'T') { if (w === 0) e.enr.forEach((q, i) => cond(I(nn[2 * i]), I(nn[2 * i + 1]), [1 / q.r, 0])); else { const c = e._e; Ai[c * n + c] -= 1 / (e.xm * w / 377); Ar[c * n + c] += 1 / e.rfe;
        e.enr.forEach((q, i) => { const y = inv2(q.r, q.x * w / 377), a = I(nn[2 * i]), b = I(nn[2 * i + 1]), t = q.n; cond(a, b, y); for (const [p, s] of [[a, 1], [b, -1]]) if (p >= 0) { Ar[p * n + c] -= s * t * y[0]; Ai[p * n + c] -= s * t * y[1]; Ar[c * n + p] -= s * t * y[0]; Ai[c * n + p] -= s * t * y[1]; } Ar[c * n + c] += t * t * y[0]; Ai[c * n + c] += t * t * y[1]; }); } }
    }
    gauss(n, Ar, Ai, br, bi);
    for (const [k, i] of idx) if (typeof k === 'string') V.set(k, [br[i], bi[i]]);
    const VV = (k) => V.get(k) || [0, 0];
    for (const e of ativos) { e.I = e.I || {}; const nn = e._n; if (!e._on) { delete e.I[gr.id]; continue; }
      if (e.k === 'Z' || e.k === 'Y') e.I[gr.id] = mul(sub(VV(nn[0]), VV(nn[1])), e._y);
      else if (e.k === 'E') { const dv = sub(VV(nn[0]), VV(nn[1])); e.I[gr.id] = mul(e.gr === gr.id ? sub(dv, e.v) : dv, e._y); }        // de a para b por dentro da fonte (fornecendo: negativa)
      else if (e.k === 'I') { if (e.gr === gr.id) e.I[gr.id] = [-e.i[0], -e.i[1]]; }
      else if (e.k === 'P') { const m = e.portas.length, Y = e._Y, dv = e.portas.map((_, j) => sub(VV(nn[2 * j]), VV(nn[2 * j + 1]))); e.dV = e.dV || {}; e.dV[gr.id] = dv; e.I[gr.id] = dv.map((_, i) => { let s = [0, 0]; for (let j = 0; j < m; j++) s = som(s, mul([Y.re[i * m + j], Y.im[i * m + j]], dv[j])); return s; }); }
      else if (e.k === 'T') { const ec = w ? [br[e._e], bi[e._e]] : [0, 0]; e.I[gr.id] = e.enr.map((q, i) => { const y = w ? inv2(q.r, q.x * w / 377) : [1 / q.r, 0]; return mul(sub(sub(VV(nn[2 * i]), VV(nn[2 * i + 1])), [q.n * ec[0], q.n * ec[1]]), y); }); }
    }
    return V;
  }

  /** Corrente que passa em cada fio ou contato fechado de um nó: a do circuito resistivo formado por eles (fios iguais). Devolve Map(id do fio) -> [re, im] do borne a para o b. */
  function correntesNoNo(nos, raiz, inj) {
    const T = [], ix = new Map(), ar = nos.arestas.filter(([a]) => nos.acha(a) === raiz); for (const [a, b] of ar) for (const k of [a, b]) if (!ix.has(k)) { ix.set(k, T.length); T.push(k); }
    const n = T.length, Ar = new Float64Array(n * n), Ai = new Float64Array(n * n), br = new Float64Array(n), bi = new Float64Array(n);
    for (const [a, b] of ar) { const i = ix.get(a), j = ix.get(b); if (i === j) continue; Ar[i * n + i]++; Ar[j * n + j]++; Ar[i * n + j]--; Ar[j * n + i]--; }
    T.forEach((k, i) => { const q = inj.get(k); if (q) { br[i] -= q[0]; bi[i] -= q[1]; } Ar[i * n + i] += 1e-9; });      // inj = corrente que sai do borne para dentro dos elementos
    gauss(n, Ar, Ai, br, bi); const out = new Map(); for (const [a, b, id] of ar) if (id !== undefined) { const i = ix.get(a), j = ix.get(b); out.set(id, [br[i] - br[j], bi[i] - bi[j]]); } return out;
  }
  SIM.C = { inv2, mul, som, sub, mod, pol, ang }; SIM.gauss = gauss; SIM.Nos = Nos; SIM.resolveGrupo = resolve; SIM.correntesNoNo = correntesNoNo;
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
