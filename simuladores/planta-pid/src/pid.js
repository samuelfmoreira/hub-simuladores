'use strict';
// Controlador PID na forma ISA (padrão):  u = Kc·[ e + (1/Ti)·∫e·dt − Td·d(PV)/dt ]  + polarização
//  - PV, SP e saída em % (0 a 100). Kc em %/%. Ti e Td em segundos (Ti = 0 desliga a integral; Td = 0 desliga a derivada).
//  - derivada sobre a PV (não dá "chute" na troca de SP), com filtro de primeira ordem Td/N (N = 8);
//  - anti-windup: a integral para de crescer quando a saída satura no sentido do erro;
//  - transferência sem tranco: em MANUAL a integral acompanha a saída, então ao passar para AUTOMÁTICO a saída parte de onde estava.
const N_FILTRO = 8;
class PID {
  constructor(c = {}) { this.kc = c.kc ?? 1; this.ti = c.ti ?? 10; this.td = c.td ?? 0; this.acao = c.acao || 'reversa'; this.min = 0; this.max = 100; this.i = 0; this.d = 0; this.pvAnt = null; this.u = 0; this.p = 0; }
  /** Em manual (ou rastreando outra saída): prepara a integral para a volta ao automático. */
  rastrear(u, sp, pv) { this.u = Math.max(this.min, Math.min(this.max, u)); const e = this.erro(sp, pv); this.i = this.u - this.kc * e; this.d = 0; this.pvAnt = pv; this.p = this.kc * e; return this.u; }
  erro(sp, pv) { return this.acao === 'direta' ? pv - sp : sp - pv; }       // reversa: PV sobe → saída desce (o caso mais comum)
  passo(sp, pv, dt) {
    const e = this.erro(sp, pv), sinal = this.acao === 'direta' ? 1 : -1;
    this.p = this.kc * e;
    if (this.td > 0 && this.pvAnt != null) { const tf = this.td / N_FILTRO, bruto = sinal * this.kc * this.td * (pv - this.pvAnt) / dt; this.d += (bruto - this.d) * dt / (tf + dt); } else this.d = 0;
    this.pvAnt = pv;
    let u = this.p + this.i + this.d;
    const satAlta = u >= this.max && e > 0, satBaixa = u <= this.min && e < 0;
    if (this.ti > 0 && !satAlta && !satBaixa) this.i += this.kc * e * dt / this.ti;
    if (this.ti <= 0) this.i = 0;
    this.i = Math.max(this.min - 100, Math.min(this.max + 100, this.i));
    u = this.p + this.i + this.d;
    this.u = Math.max(this.min, Math.min(this.max, u));
    return this.u;
  }
}

// ---------------------------------------------------------------- identificação e sintonia
/** Curva de reação (degrau em malha aberta) → modelo de primeira ordem com tempo morto, pelo método dos dois pontos (28,3 % e 63,2 %). */
function identificar(amostras, dMV) {            // amostras: [{t, pv}] com pv em %, t em s a partir do degrau
  if (!amostras || amostras.length < 8 || !dMV) return null;
  const n = amostras.length, pv0 = amostras[0].pv, fim = amostras.slice(Math.max(0, n - Math.max(4, Math.floor(n / 10)))), pvF = fim.reduce((s, a) => s + a.pv, 0) / fim.length;
  const dPV = pvF - pv0; if (Math.abs(dPV) < 0.5) return null;
  const cruza = (fr) => { const alvo = pv0 + fr * dPV; for (let i = 1; i < n; i++) { const a = amostras[i - 1], b = amostras[i]; if ((a.pv - alvo) * (b.pv - alvo) <= 0 && a.pv !== b.pv) return a.t + (b.t - a.t) * (alvo - a.pv) / (b.pv - a.pv); } return null; };
  const t28 = cruza(0.283), t63 = cruza(0.632); if (t28 == null || t63 == null || t63 <= t28) return null;
  const tau = 1.5 * (t63 - t28), teta = Math.max(0.05, t63 - tau);
  return { K: dPV / dMV, tau, teta, t28, t63, pv0, pvF, dMV };
}
/** Regras clássicas a partir de K, τ e θ. Devolve { regra: { P, PI, PID } } com { kc, ti, td }. */
function regras(m) {
  if (!m) return null; const K = Math.abs(m.K), T = m.tau, L = m.teta, r = L / T, a = (x) => Math.round(x * 1000) / 1000;
  const zn = { P: { kc: a(T / (K * L)), ti: 0, td: 0 }, PI: { kc: a(0.9 * T / (K * L)), ti: a(L / 0.3), td: 0 }, PID: { kc: a(1.2 * T / (K * L)), ti: a(2 * L), td: a(0.5 * L) } };
  const chr = { P: { kc: a(0.3 * T / (K * L)), ti: 0, td: 0 }, PI: { kc: a(0.35 * T / (K * L)), ti: a(1.2 * T), td: 0 }, PID: { kc: a(0.6 * T / (K * L)), ti: a(T), td: a(0.5 * L) } };
  const cc = { P: { kc: a((1 / (K * r)) * (1 + r / 3)), ti: 0, td: 0 }, PI: { kc: a((1 / (K * r)) * (0.9 + r / 12)), ti: a(L * (30 + 3 * r) / (9 + 20 * r)), td: 0 }, PID: { kc: a((1 / (K * r)) * (4 / 3 + r / 4)), ti: a(L * (32 + 6 * r) / (13 + 8 * r)), td: a(L * 4 / (11 + 2 * r)) } };
  const lam = Math.max(T, 3 * L), imc = { PI: { kc: a(T / (K * (lam + L))), ti: a(T), td: 0 }, PID: { kc: a((T + L / 2) / (K * (lam + L / 2))), ti: a(T + L / 2), td: a(T * L / (2 * T + L)) } };
  return { 'Ziegler-Nichols': zn, 'CHR (sem sobressinal)': chr, 'Cohen-Coon': cc, 'IMC / lambda': imc };
}
/** Método do relé (Åström e Hägglund): amplitude do relé d (% de saída) e da oscilação a (% de PV) → ganho e período críticos. */
function doRele(d, a, pu) {
  if (!(a > 0) || !(pu > 0)) return null; const ku = 4 * d / (Math.PI * a), r = (x) => Math.round(x * 1000) / 1000;
  return { ku: r(ku), pu: r(pu), regras: { 'Ziegler-Nichols': { P: { kc: r(0.5 * ku), ti: 0, td: 0 }, PI: { kc: r(0.45 * ku), ti: r(pu / 1.2), td: 0 }, PID: { kc: r(0.6 * ku), ti: r(pu / 2), td: r(pu / 8) } }, 'Tyreus-Luyben': { PI: { kc: r(ku / 3.2), ti: r(2.2 * pu), td: 0 }, PID: { kc: r(ku / 2.2), ti: r(2.2 * pu), td: r(pu / 6.3) } } } };
}
module.exports = { PID, identificar, regras, doRele };
