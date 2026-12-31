/* Laboratório de Acionamentos - máquina de indução por campos girantes. Cada enrolamento tem espiras (n) e um ângulo no estator;
 * a força magnetomotriz se divide num campo para a frente (escorregamento s) e num campo para trás (2 - s). Por isso falta de fase,
 * estrela na rede errada, motor monofásico com capacitor e Dahlander saem da mesma conta, sem regra especial. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (!SIM.C && typeof require !== 'undefined') require('./malha.js');
  const { inv2, mul, som, pol } = SIM.C, P2 = Math.PI * 2, G120 = P2 / 3;
  // ajustado à placa do W22 IR3 1 cv: 2,98 A · 1725 rpm · cos φ 0,80 · 82,6 % · Ip/In 7,2 (valores por enrolamento, ligação em triângulo 220 V)
  const W22 = { r1: 10.2, x1: 16.1, xm: 201, rfe: 5600, r2: 5.55, x2: 1.0, kx: 0.80 };
  const MOTORES = {
    motor: { nome: 'W22 1 cv, 4 polos', fl0: 189, In: 2.98, InY: 1.72, rpm: 1725, polos: 4, kw: 0.75, Tn: 4.152, J: 0.0035, enr: [['U1', 'U2'], ['V1', 'V2'], ['W1', 'W2']], coils: [0, 1, 2].map(() => ({ r: W22.r1, x: W22.x1 })),
      campos: [{ p: 4, esc: 1 / 3, z: W22, n: [1, 1, 1], th: [0, G120, 2 * G120] }] },
    motorm: { nome: 'Monofásico 1/2 cv, 4 polos, capacitor de partida', fl0: 183, In: 4.3, rpm: 1720, polos: 4, kw: 0.37, Tn: 2.05, J: 0.0032, enr: [['1', '2'], ['3', '4'], ['5', '6']], coils: [{ r: 1.35, x: 2.1 }, { r: 1.35, x: 2.1 }, { r: 4.2, x: 3.2, aux: true }],
      campos: [{ p: 4, esc: 0.5, z: { xm: 96, rfe: 1800, r2: 5.4, x2: 4.8, kx: 0.2 }, n: [0.5, 0.5, 0.62], th: [0, 0, -Math.PI / 2] }], cap: 230e-6 },
    motord: { nome: 'Dahlander 0,63/0,8 kW, 4/2 polos', fl0: 100, In: 2.9, rpm: 1715, polos: 4, kw: 0.63, Tn: 3.5, J: 0.0035, enr: [['1U', '2U'], ['2U', '1V'], ['1V', '2V'], ['2V', '1W'], ['1W', '2W'], ['2W', '1U']], coils: Array.from({ length: 6 }, () => ({ r: 5.4, x: 8.2 })),
      campos: [{ p: 4, esc: 1 / 12, z: { xm: 190, rfe: 5200, r2: 6.2, x2: 1.2, kx: 0.75 }, n: [1, 1, 1, 1, 1, 1], th: [0, 0, G120, G120, 2 * G120, 2 * G120] },
        { p: 2, esc: 1 / 9, z: { xm: 215, rfe: 5200, r2: 8.4, x2: 1.6, kx: 0.7 }, n: [-1, 1, -1, 1, -1, 1], th: [0, 0, G120, G120, 2 * G120, 2 * G120] }] },
  };
  const zRotor = (z, s, k) => { const fs = Math.min(2, Math.abs(s)) * k; return [z.r2 / (Math.abs(s) < 1e-5 ? 1e-5 : s), z.x2 * k * (1 - z.kx * Math.min(1, fs) * 0.8)]; };
  const zCampo = (z, s, k, sat = 1) => { const z2 = zRotor(z, s, k), xm = z.xm / (1 + 7 * Math.max(0, sat - 1.12)), ym = som([1 / (z.rfe * Math.max(0.05, k)), 0], [0, -1 / (xm * k)]), y2 = inv2(z2[0], z2[1]), y = som(ym, y2); return { z: inv2(y[0], y[1]), g2: y2[0] }; };

  class Motor {
    constructor(tipo = 'motor') { this.tipo = tipo; this.D = MOTORES[tipo]; this.placa = this.D; this.w = 0; this.ang = 0; this.carga = 0.3; this.volante = false; this.travado = false; this.cent = true; this.torque = 0; this.i = 0; this.ia = 0; this.pe = 0; this.phi = 0; this.fs = 0; this.fe = 0; this.temp = 25; this.g = {}; }
    get rpm() { return this.w * 60 / P2; }
    get hzRotor() { return this.w * this.D.polos / 2 / P2; }
    /** admitâncias entre os enrolamentos para o grupo de frequência w (rad/s), com o rotor na velocidade atual */
    Y(gr) {
      const D = this.D, m = D.enr.length, re = new Float64Array(m * m), im = new Float64Array(m * m), Zr = new Float64Array(m * m), Zi = new Float64Array(m * m);
      if (gr.w === 0) { for (let i = 0; i < m; i++) re[i * m + i] = D.coils[i].aux ? 1e-7 : 1 / D.coils[i].r; return { re, im }; }
      const k = Math.abs(gr.w) / 377, neg = gr.neg ? -1 : 1, cs = D.campos.map((c) => { const wr = this.w * c.p / 2, s = (gr.w - neg * wr) / gr.w; return { c, f: zCampo(c.z, s, k, this.phi), b: zCampo(c.z, 2 - s, k, this.phi) }; });
      const corr = 1 - 0.6 * W22.kx * Math.min(1, Math.abs(1 - Math.abs(this.w) / 188.5)) * (k > 0.5 ? 1 : k);            // saturação das dispersões com corrente alta (partida)
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { let zr = 0, zi = 0; if (i === j) { zr = D.coils[i].r; zi = D.coils[i].x * k * corr; if (D.coils[i].aux) { if (this.cent) zi -= 1 / (Math.abs(gr.w) * D.cap); else { zr = 1e6; } } }
        for (const { c, f, b } of cs) { const d = neg * (c.th[i] - c.th[j]), q = c.n[i] * c.n[j] * c.esc, a = mul(pol(q, -d), f.z), e = mul(pol(q, d), b.z); zr += a[0] + e[0]; zi += a[1] + e[1]; } Zr[i * m + j] = zr; Zi[i * m + j] = zi; }
      for (let j = 0; j < m; j++) { const br = new Float64Array(m), bi = new Float64Array(m); br[j] = 1; SIM.gauss(m, Zr.slice(), Zi.slice(), br, bi); for (let i = 0; i < m; i++) { re[i * m + j] = br[i]; im[i * m + j] = bi[i]; } }
      return { re, im };
    }
    /** depois de resolver o circuito: conjugado e potência de um grupo, a partir das correntes nos enrolamentos */
    recebe(gr, I, V) {
      if (!I || gr.w === 0) { delete this.g[gr.id]; return; }
      const D = this.D, k = Math.abs(gr.w) / 377, neg = gr.neg ? -1 : 1; let te = 0, pe = 0, imax = 0, fl = 0, sg = 0;
      for (const c of D.campos) { let Ff = [0, 0], Fb = [0, 0]; I.forEach((q, i) => { const n = c.n[i], d = neg * c.th[i]; Ff = som(Ff, mul(pol(n, d), q)); Fb = som(Fb, mul(pol(n, -d), q)); });
        const ws = Math.abs(gr.w) / (c.p / 2), s = (gr.w - neg * this.w * c.p / 2) / gr.w, f = zCampo(c.z, s, k, this.phi), b = zCampo(c.z, 2 - s, k, this.phi), uf = SIM.C.mod(mul(f.z, Ff)) * c.esc, ub = SIM.C.mod(mul(b.z, Fb)) * c.esc;
        te += neg * (uf * uf * f.g2 - ub * ub * b.g2) / c.esc / ws; const cf = Math.max(uf, ub); if (cf > fl) { fl = cf; sg = uf >= ub ? neg : -neg; this.pAt = c.p; } }
      I.forEach((q, i) => { pe += V[i][0] * q[0] + V[i][1] * q[1]; if (!D.coils[i].aux) imax = Math.max(imax, SIM.C.mod(q)); });
      this.g[gr.id] = { te, pe, i: imax, fl: fl / k, sg, f: Math.abs(gr.w) / P2, v: Math.max(...V.map(SIM.C.mod)) };
    }
    zeraGrupos(vivos) { for (const id in this.g) if (!vivos.has(id)) delete this.g[id]; }
    passo(dt, cc) {
      let te = 0, pe = 0, i2 = 0, best = null; for (const id in this.g) { const q = this.g[id]; te += q.te; pe += q.pe; i2 += q.i * q.i; if (!best || q.fl > best.fl) best = q; }
      if (cc > 0) { const icc = cc * 220 / 6.8; te -= this.D.Tn * 0.5 * (icc / this.D.In) ** 2 * Math.tanh(this.w / 12); i2 += icc * icc / 3; pe += 6.8 * icc * icc; }
      const Tn = this.D.Tn, j = this.D.J + (this.volante ? 0.03 : 0), tF = this.travado ? 60 : 0.1 + this.carga * (Tn - 0.245);
      if (Math.abs(this.w) < 0.3 && Math.abs(te) <= tF) this.w = 0;
      else { const w0 = this.w; this.w += (te - Math.sign(this.w || te) * tF - 0.0008 * this.w) / j * dt; if (w0 !== 0 && Math.sign(w0) !== Math.sign(this.w) && Math.abs(te) <= tF) this.w = 0; }
      this.ang += this.w * dt; this.torque = te; this.pe = pe; this.i = Math.sqrt(i2);
      const fr = this.hzRotor; if (best) { this.fe = best.f * best.sg; this.fs = this.fe - fr; this.phi += (Math.min(2.2, best.fl / this.D.fl0) - this.phi) * 0.35; } else { this.fe = this.fs = this.phi = 0; }
      if (this.D.cap) { const n = Math.abs(this.rpm); if (this.cent && n > 1350) { this.cent = false; this.mudou = true; } else if (!this.cent && n < 900) { this.cent = true; this.mudou = true; } }
      const rel = this.i / (this.D.enr.length === 3 && this.tipo === 'motor' ? this.D.InY : this.D.In); this.temp += (25 + 80 * rel * rel - this.temp) * dt / 420;
    }
  }
  SIM.Motor = Motor; SIM.MOTORES = MOTORES;
  SIM.PLACA = { modelo: 'W22 IR3 Premium', kw: 0.75, cv: 1, v: 220, vY: 380, i: 2.98, iY: 1.72, rpm: 1725, hz: 60, cos: 0.80, rend: 82.6, fs: 1.25, polos: 4, ipIn: 7.2 }; SIM.RS_MOTOR = 3.4;
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
