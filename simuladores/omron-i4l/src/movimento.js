'use strict';
/**
 * Gerador de trajetória: movimento por juntas e em linha reta, perfil trapezoidal, trajetória contínua
 * (o próximo movimento começa a acelerar enquanto o atual desacelera, como no V+), parada controlada e jog.
 */
const C = require('./cinematica');
const K = require('./modelos');

function perfil(d, v, aAc, aDc) {          // tempos de um eixo: distância d, velocidade v, acelerações
  d = Math.abs(d);
  if (d < 1e-9) return { T: 0, ta: 0, td: 0 };
  let ta = v / aAc, td = v / aDc; const dAD = v * (ta + td) / 2;
  if (d >= dAD) return { T: ta + td + (d - dAD) / v, ta, td };
  const vp = Math.sqrt(2 * d * aAc * aDc / (aAc + aDc));
  ta = vp / aAc; td = vp / aDc; return { T: ta + td, ta, td };
}
function sDe(seg) {                         // fração percorrida 0..1 no tempo seg.t
  const { T, ta, td } = seg; const t = Math.min(Math.max(seg.t, 0), T);
  if (T <= 0) return 1;
  const v = 1 / (T - ta / 2 - td / 2);
  if (t < ta) return 0.5 * v * t * t / ta;
  if (t <= T - td) return v * (t - ta / 2);
  const r = T - t; return 1 - 0.5 * v * r * r / td;
}

class Movimento {
  constructor(dono) {
    this.dono = dono;                 // dá: M (modelo), lim (limites), manual (bool), velMonitor (%)
    this.q = [0, 0, 0, 0];
    this.cur = null; this.prox = null;
    this.parando = 0;                 // > 0: fator de tempo caindo até zero (parada controlada)
    this.assenta = 0;                 // tempo de acomodação depois de parar
    this.jog = null; this.vj = [0, 0, 0, 0];
    this.velTcp = 0; this.nMov = 0;
    this._ant = null;
  }
  get ocupado() { return !!(this.cur || this.prox) || this.assenta > 0; }
  get filaCheia() { return !!this.prox; }
  /** destino final já planejado (ou a posição atual) */
  qFinal() { return (this.prox || this.cur) ? (this.prox || this.cur).q1.slice() : this.q.slice(); }
  progresso() { return this.cur ? Math.min(100, 100 * sDe(this.cur)) : 100; }
  restante() { return this.cur ? Math.max(0, this.cur.T - this.cur.t) : 0; }

  _vel(o) {
    const mon = (o.monitor != null ? o.monitor : this.dono.velMonitor) / 100;
    return { mon, f: Math.max(0.0001, (o.vel != null ? o.vel : 100) / 100) * mon, ac: Math.max(0.01, (o.acc || 100) / 100), dc: Math.max(0.01, (o.dec || 100) / 100) };
  }
  /** movimento por juntas até q1 */
  planJuntas(q1, o = {}) {
    const M = this.dono.M, L = this.dono.lim, q0 = this.qFinal();
    const f = C.foraDeFaixa(q1, L); if (f) return { erro: 'faixa', junta: f };
    const { f: fv, ac, dc } = this._vel(o);
    let g = { T: 0, ta: 0, td: 0 };
    for (let i = 0; i < 4; i++) {
      const p = perfil(q1[i] - q0[i], K.VEL_MAX[i] * Math.min(fv, 1), K.ACEL_JUNTA_100[i] * ac, K.ACEL_JUNTA_100[i] * dc);
      if (p.T > g.T) g = p;
    }
    const seg = { tipo: 'juntas', q0, q1: q1.slice(), T: g.T, ta: g.ta, td: g.td, t: 0, blend: o.blend !== false, n: ++this.nMov };
    seg.qEm = (s) => q0.map((v, i) => v + (q1[i] - v) * s);
    this._ajustes(seg, o, M);
    return { seg };
  }
  /** movimento em linha reta da FLANGE até loc1 (location da flange) */
  planLinear(loc1, o = {}) {
    const M = this.dono.M, L = this.dono.lim, q0 = this.qFinal();
    const righty = q0[1] >= 0;
    const loc0 = C.direta(M, q0);
    const r = C.inversa(M, loc1, righty, q0, L);
    if (r.erro === 'alcance') return { erro: 'alcance' };
    if (r.erro) return { erro: 'faixa', junta: r.junta };
    const q1 = r.q;
    const fi0 = q0[0] + q0[1] - q0[3], fi1 = q1[0] + q1[1] - q1[3];
    const dx = loc1.x - loc0.x, dy = loc1.Y - loc0.Y, dz = loc1.z - loc0.z, dist = Math.hypot(dx, dy, dz);
    const qEm = (s) => {
      const x = loc0.x + dx * s, y = loc0.Y + dy * s;
      let c2 = (x * x + y * y - M.L1 * M.L1 - M.L2 * M.L2) / (2 * M.L1 * M.L2);
      if (c2 > 1 || c2 < -1) { if (Math.abs(c2) > 1.0005) return null; c2 = Math.max(-1, Math.min(1, c2)); }
      let j2 = Math.acos(c2) / C.D; if (!righty) j2 = -j2;
      let j1 = (Math.atan2(y, x) - Math.atan2(M.L2 * Math.sin(j2 * C.D), M.L1 + M.L2 * Math.cos(j2 * C.D))) / C.D;
      j1 = q0[0] + C.norm180(j1 - q0[0]);
      return [j1, j2, q0[2] + (q1[2] - q0[2]) * s, j1 + j2 - (fi0 + (fi1 - fi0) * s)];
    };
    for (let k = 1; k < 16; k++) {            // o caminho inteiro tem de caber no envelope
      const q = qEm(k / 16); if (!q) return { erro: 'alcance' };
      const fx = C.foraDeFaixa(q, L); if (fx) return { erro: 'faixa', junta: fx };
    }
    const { f: fv, mon, ac, dc } = this._vel(o);
    const v = o.mmps ? Math.max(0.01, o.mmps * mon) : K.VEL_CART_100 * fv;
    let g = perfil(dist, v, K.ACEL_CART_100 * ac, K.ACEL_CART_100 * dc);
    const pr = perfil(fi1 - fi0, K.VEL_ROT_100 * (o.mmps ? mon : fv), 9000 * ac, 9000 * dc);
    if (pr.T > g.T) g = pr;
    const seg = { tipo: 'reta', q0, q1, T: g.T, ta: g.ta, td: g.td, t: 0, blend: o.blend !== false, qEm: (s) => qEm(s) || q1, n: ++this.nMov };
    this._ajustes(seg, o, M);
    return { seg };
  }
  /** respeita a velocidade máxima de cada junta, os 250 mm/s do modo Manual e o DURATION */
  _ajustes(seg, o, M) {
    if (seg.T <= 0) return;
    const N = 40, h = seg.T / N;                          // velocidade real de cada junta ao longo do tempo
    let k = 1, ant = seg.qEm(0), pa = C.direta(M, ant);
    for (let i = 1; i <= N; i++) {
      const q = seg.qEm(sDe({ T: seg.T, ta: seg.ta, td: seg.td, t: i * h })), p = C.direta(M, q);
      for (let j = 0; j < 4; j++) k = Math.max(k, Math.abs(q[j] - ant[j]) / h / K.VEL_MAX[j]);
      if (this.dono.manual) k = Math.max(k, Math.hypot(p.x - pa.x, p.Y - pa.Y, p.z - pa.z) / h / K.VEL_MANUAL);
      ant = q; pa = p;
    }
    if (o.dur && o.dur > seg.T * k) k = o.dur / seg.T;
    if (k > 1.0001) { seg.T *= k; seg.ta *= k; seg.td *= k; }
  }
  enfileira(seg) {
    this.jog = null;
    if (seg.T <= 1e-6) { if (!this.cur) this.q = seg.q1.slice(); return; }
    if (!this.cur) this.cur = seg; else this.prox = seg;
    this.assenta = 0;
  }
  /** parada controlada (E-stop, ABORT, High Power desligado): desacelera no próprio caminho */
  parar(tempo = 0.12) {
    this.jog = null; this.vj = [0, 0, 0, 0];
    if (this.cur || this.prox) { if (!this.parando) this.parando = 1; this._tPar = tempo; } else this.assenta = 0;
  }
  limpar() { this.cur = this.prox = null; this.parando = 0; this.assenta = 0; this.jog = null; this.vj = [0, 0, 0, 0]; }

  passo(dt) {
    const M = this.dono.M;
    if (!this._ant) this._ant = C.direta(M, this.q);
    if (this.parando > 0) {
      this.parando -= dt / this._tPar; dt *= Math.max(this.parando, 0);
      if (this.parando <= 0) { this.cur = this.prox = null; this.parando = 0; }
    }
    if (this.cur) {
      const c = this.cur; c.t += dt;
      const p = this.prox;
      if (p) {
        if (!p.ini && c.blend && !this.parando && (c.T - c.t) <= Math.min(c.td, p.ta)) p.ini = true;
        else if (p.ini) p.t += dt;
      }
      let q = c.qEm(sDe(c));
      if (p && p.ini) { const qp = p.qEm(sDe(p)); q = q.map((v, i) => v + qp[i] - p.q0[i]); }
      this.q = q;
      if (c.t >= c.T) {
        if (p) { this.cur = p; p.ini = true; this.prox = null; }
        else { this.cur = null; this.q = c.q1.slice(); this.assenta = this.dono.fino === false ? 0.004 : 0.02; }
      }
    } else if (this.assenta > 0) this.assenta = Math.max(0, this.assenta - dt);
    else if (this.jog) this._jog(dt);
    const a = C.direta(M, this.q), b = this._ant;
    if (dt > 0) this.velTcp += ((Math.hypot(a.x - b.x, a.Y - b.Y, a.z - b.z) / dt) - this.velTcp) * 0.2;
    this._ant = a;
  }
  /** jog: { modo: 'joint'|'world'|'tool', eixo: 0..5 (X,Y,Z,RX,RY,RZ ou J1..J4), sinal: ±1, pct } */
  _jog(dt) {
    const j = this.jog, M = this.dono.M, L = this.dono.lim, pct = Math.max(1, Math.min(100, j.pct)) / 100;
    const alvo = [0, 0, 0, 0];
    this.limite = 0;
    if (j.modo === 'joint') {
      if (j.eixo > 3) return;
      alvo[j.eixo] = j.sinal * pct * [60, 60, K.VEL_MANUAL, 180][j.eixo];
      for (let i = 0; i < 4; i++) {
        this.vj[i] += (alvo[i] - this.vj[i]) * Math.min(1, dt / 0.06);
        let v = this.q[i] + this.vj[i] * dt;
        if (v < L[i][0]) { v = L[i][0]; this.vj[i] = 0; this.limite = i + 1; } else if (v > L[i][1]) { v = L[i][1]; this.vj[i] = 0; this.limite = i + 1; }
        this.q[i] = v;
      }
      return;
    }
    // world / tool: velocidade cartesiana da ponta (com a ferramenta)
    const e = j.eixo; if (e === 3 || e === 4) return;            // RX e RY não existem num robô de 4 eixos
    const vv = [0, 0, 0, 0]; vv[e === 5 ? 3 : e] = j.sinal * pct * (e === 5 ? 90 : K.VEL_MANUAL);
    for (let i = 0; i < 4; i++) this.vj[i] += (vv[i] - this.vj[i]) * Math.min(1, dt / 0.06);
    const tool = this.dono.tool, fl = C.direta(M, this.q), here = C.compor(fl, tool);
    let alvoLoc;
    if (j.modo === 'tool') alvoLoc = C.compor(here, C.T(this.vj[0] * dt, this.vj[1] * dt, this.vj[2] * dt, 0, 0, this.vj[3] * dt));
    else alvoLoc = Object.assign({}, here, { x: here.x + this.vj[0] * dt, Y: here.Y + this.vj[1] * dt, z: here.z + this.vj[2] * dt, r: here.r + this.vj[3] * dt });
    const r = C.inversa(M, C.compor(alvoLoc, C.inverso(tool)), this.q[1] >= 0, this.q, L);
    if (r.erro) { this.vj = [0, 0, 0, 0]; this.limite = r.junta || 9; return; }
    this.q = r.q;
  }
}
module.exports = { Movimento, perfil, sDe };
