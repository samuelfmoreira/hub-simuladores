/* Laboratório de Acionamentos - osciloscópio digital de 4 canais: aquisição, disparo e medidas.
 * Cada canal lê tensão (ponteira diferencial) ou corrente (garra num fio). O sinal sai do circuito resolvido: contínuo + fundamental +
 * harmônicas da rede + pulsos do retificador do inversor + PWM + ondas recortadas pelos tiristores da soft-starter + transitório da partida. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, C = () => SIM.C, PI2 = 2 * Math.PI, W60 = PI2 * 60, G120 = PI2 / 3;
  const TB = [5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2], VD = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500], AD = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50], NX = 12, NY = 8, COLS = 600, LENTO = 11;
  const canal0 = (on, tipo, v) => ({ on, tipo, v, y: 0, ac: 'CC', inv: false, filtro: false });
  SIM.OSC0 = () => ({ a1: null, b1: null, a2: null, b2: null, a3: null, b3: null, a4: null, b4: null, g1: null, g2: null, g3: null, g4: null, tb: 9, pos: 0, parado: false, ch: [canal0(true, 'V', 7), canal0(true, 'V', 7), canal0(false, 'V', 7), canal0(false, 'I', 5)], trig: { f: 0, n: 0, b: 1, m: 'AUTO' }, mat: '', matV: 7, xy: false, fft: 0, cur: { m: 0, a: -2, b: 2, ch: 0 }, media: 1, pers: false, med: ['ef', 'freq', 'fase'] });
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), div = (ch) => (ch.tipo === 'I' ? AD : VD)[lim(ch.v, 0, (ch.tipo === 'I' ? AD : VD).length - 1)];

  // ---------------------------------------------------------------- formas de onda que não são senoides
  const pulso = (h) => { const w = 0.62; let s = 0; const n = 24; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; s += Math.cos(x * Math.PI / w) * Math.cos(h * x); } return s * w / n; };      // meia senoide de 36° de condução
  /** harmônicas (3, 5, 7...) da rede e das correntes de entrada dos conversores: um circuito resolvido por frequência */
  function harmonicas(b) {
    const { mul, pol, ang, mod, inv2 } = C(), GR = [], V = {}, base = b.els, extra = []; const r = b.porTipo('rede'); if (!r || !(r.fE || []).length) return { GR, V, els: base };
    const cfw = b.comps.filter((c) => c.tipo === 'cfw' && c.in && c.in.some((e) => e.I && e.I.rede && mod(e.I.rede) > 0.02)), ssw = b.comps.filter((c) => c.tipo === 'ssw' && c.gr), hs = cfw.length || ssw.length ? [3, 5, 7, 9, 11, 13, 15, 17, 19, 23, 25, 29] : [5, 7];
    for (const h of hs) { const id = 'h' + h, gr = { id, w: h * W60, h }, el = [], m = { 5: [0.017, Math.PI], 7: [0.011, 0], 11: [0.004, Math.PI] }[h];
      if (m) for (const e of r.fE) el.push({ k: 'I', a: e.a, b: e.b, gr: id, i: mul(pol(mod(e.v) * m[0], -h * e.fase * G120 + m[1]), inv2(e.r, e.x * h)) });
      for (const c of cfw) { const tri = c.dev.ent.fases >= 3, q = pulso(h) / pulso(1) * (tri ? Math.cos(h * Math.PI / 6) / Math.cos(Math.PI / 6) : 1); if (Math.abs(q) < 1e-3) continue; c.in.forEach((e, k) => { const i = e.I && e.I.rede; if (i && mod(i) > 0.02) el.push({ k: 'I', a: e.b, b: e.a, gr: id, i: pol(mod(i) * q, h * ang(i)) }); }); }
      for (const c of ssw) { const w = ondaSSW(b, c); if (w) c.in.forEach((e, k) => { const q = w.har(k, h); if (mod(q) > 1e-3) el.push({ k: 'I', a: e.b, b: e.a, gr: id, i: q }); }); }
      if (!el.length) continue; V[id] = SIM.resolveGrupo(b.nos, base.concat(el), gr, b.pe); GR.push(gr); extra.push(...el); }
    return { GR, V, els: base.concat(extra) };
  }
  /** soft-starter em rampa: simula alguns ciclos da ponte de tiristores com o motor (R, L e f.c.e.m.) e acha o ângulo de disparo que dá a tensão pedida */
  function ondaSSW(b, c) {
    if (!c.gr) return null; const { mod, ang, sub, mul } = C(), U = c.vin, I = c.out.map((e) => (e.I && e.I[c.id] ? [-e.I[c.id][0], -e.I[c.id][1]] : [0, 0])), chave = c.dev.k.toFixed(2) + I.map((i) => i[0].toFixed(1) + i[1].toFixed(1)).join(); if (c._onda && c._onda.chave === chave) return c._onda;
    const N = 360, R = 4.2, X = 6.6, L = X / W60, dt = 1 / 60 / N, vk = U.map((u) => [mod(u) * Math.SQRT2, ang(u)]), Ek = c.out.map((e, k) => { const q = sub(e.v, mul([R, X], I[k])); return [mod(q) * Math.SQRT2, ang(q)]; }), alvo = c.dev.k;
    const roda = (al) => { const i = [0, 0, 0], on = [0, 0, 0], v = [0, 1, 2].map(() => new Float32Array(N)), ii = [0, 1, 2].map(() => new Float32Array(N)), T = 6;
      for (let n = 0; n < N * T; n++) { const th = n / N * PI2, vs = vk.map(([m, a]) => m * Math.cos(th + a)), es = Ek.map(([m, a]) => m * Math.cos(th + a)), d = vs.map((x, k) => x - es[k]);
        const gate = vk.map(([, a], k) => { const f = (((th + a + Math.PI / 2) % PI2) + PI2) % PI2; return f < Math.PI ? (f >= al ? 1 : 0) : (f - Math.PI >= al ? -1 : 0); });      // f = 0 na passagem por zero subindo
        // fase T (k = 2) passa direto; R e S só conduzem depois do disparo
        const S = () => [0, 1, 2].filter((k) => k === 2 || on[k]), med = (Q) => Q.reduce((s, k) => s + d[k], 0) / Q.length; let vn = med(S());
        for (const k of [0, 1]) if (!on[k] && gate[k] && (d[k] - vn) * gate[k] > 2) { on[k] = gate[k]; vn = med(S()); }
        const Q = S(); if (Q.length > 1) { for (const k of Q) i[k] += (d[k] - vn - R * i[k]) / L * dt; for (const k of [0, 1]) if (on[k] && i[k] * on[k] < 0) { i[k] = 0; on[k] = 0; } i[2] = -(i[0] + i[1]); vn = med(S()); } else i[2] = 0;
        if (n >= N * (T - 1)) { const q = n - N * (T - 1); for (let k = 0; k < 3; k++) { v[k][q] = on[k] || k === 2 ? vs[k] : vn + es[k]; ii[k][q] = i[k]; } } }
      return { v, i: ii }; };
    const fund = (w) => { let re = 0, im = 0; for (let n = 0; n < N; n++) { re += w[n] * Math.cos(n / N * PI2); im -= w[n] * Math.sin(n / N * PI2); } return Math.hypot(re, im) * Math.SQRT2 / N; };
    let a = 0.3, z = 2.8, w = null; const lin = new Float32Array(N), U02 = mod(sub(U[0], U[2])); for (let t = 0; t < 7; t++) { const m = (a + z) / 2; w = roda(m); for (let n = 0; n < N; n++) lin[n] = w.v[0][n] - w.v[2][n]; if (fund(lin) > alvo * U02) a = m; else z = m; }
    w.alfa = (a + z) / 2 * 180 / Math.PI; w.N = N; w.chave = chave; w.har = (k, h) => { let re = 0, im = 0; for (let n = 0; n < N; n++) { re += w.i[k][n] * Math.cos(h * n / N * PI2); im -= w.i[k][n] * Math.sin(h * n / N * PI2); } return [re * Math.SQRT2 / N, im * Math.SQRT2 / N]; }; c._onda = w; c.alfa = w.alfa; return w;
  }
  /** coeficientes reais das três pernas do conversor: d = Σ t·u e Σ t = cm */
  function coefs(U, d, cm) { const A = [U.map((u) => u[0]), U.map((u) => u[1]), [1, 1, 1].map(() => Math.max(1, C().mod(U[0]) + C().mod(U[1])) / 2)], y = [d[0], d[1], cm * A[2][0]], M = new Float64Array(9), z = new Float64Array(9), r = new Float64Array(3), ri = new Float64Array(3), e = A[2][0] ** 2 * 1e-7 + 1e-12;
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i * 3 + j] = A[0][i] * A[0][j] + A[1][i] * A[1][j] + A[2][i] * A[2][j] + (i === j ? e : 0); r[i] = A[0][i] * y[0] + A[1][i] * y[1] + A[2][i] * y[2]; } SIM.gauss(3, M, z, r, ri); return Array.from(r); }

  /** monta a descrição do sinal de um canal neste instante: { cc, h: [{ gr, A, ph }], p: [{ c, t, tipo }] , off } */
  function descreve(b, o, n, H) {
    const { sub, mod, ang } = C(), ch = o.ch[n], d = { cc: 0, h: [], p: [], off: 0, on: false, f: 0 }, põeH = (gr, q) => { const m = mod(q); if (m > 1e-6) d.h.push({ gr, A: m * Math.SQRT2, ph: ang(q) }); };
    if (ch.tipo === 'V') { const a = o['a' + (n + 1)], z = o['b' + (n + 1)]; if (!a || !z) return d; d.on = true; const na = b.nos.acha(a), nz = b.nos.acha(z);
      for (const gr of b.grupos) { const q = sub(b.v(gr.id, a), b.v(gr.id, z)); if (gr.w === 0) { d.cc = q[0]; continue; } const c = b.comp(gr.id); if (c) { const M = b.V[gr.id], cm = (M.has(na) && na !== b.nos.acha(b.pe) ? 1 : 0) - (M.has(nz) && nz !== b.nos.acha(b.pe) ? 1 : 0); if (mod(q) > 0.01 || cm) { d.p.push({ c, tipo: 'v', t: coefs(c.out.map((e) => e.v), q, cm) }); d.f = gr.w / PI2; } } else põeH(gr, q); }
      if (H) for (const gr of H.GR) { const M = H.V[gr.id]; põeH(gr, sub(M.get(na) || [0, 0], M.get(nz) || [0, 0])); } }
    else { const id = o['g' + (n + 1)]; if (!id) return d; d.on = true; const els = b.els; if (H) b.els = H.els; const I = b.correnteFio(id, H ? b.grupos.concat(H.GR) : b.grupos); b.els = els;
      for (const k in I) { if (k === 'cc') { d.cc = I[k][0]; continue; } const c = b.comp(k); if (c) { if (mod(I[k]) > 1e-3) { d.p.push({ c, tipo: 'i', t: coefs(c.out.map((e) => (e.I && e.I[k] ? [-e.I[k][0], -e.I[k][1]] : [0, 0])), I[k], 0) }); d.f = c.gr.w / PI2; } } else põeH(k === 'rede' ? b.grupos[1] : H.GR.find((q) => q.id === k), I[k]); }
      if (b.trans) { d.off = b.trans.fio(id); } }
    if (!d.f && d.h.some((x) => x.gr.id === 'rede')) d.f = 60; d.f2 = d.f; return d;
  }
  // instante tau (s, relativo ao agora): valor do canal
  const fase = (b, gr) => (gr.h ? gr.h : 1) * b.fase60;
  function pernas(b, c, k, tipo, tau, ch, rip) {
    if (c.tipo === 'ssw') { const w = c._w; if (!w) return 0; const N = w.N, x = (((b.fase60 + W60 * tau) / PI2 % 1) + 1) % 1 * N, i = Math.floor(x), f = x - i, A = w[tipo][k]; return A[i % N] * (1 - f) + A[(i + 1) % N] * f; }
    const v = c.dev, gr = c.gr, th = (c.th || 0) + gr.w * tau - gr.sg * k * G120; if (tipo === 'v') { const amp = v.sai.v * Math.SQRT2 / Math.sqrt(3), s = Math.sin(th); if (ch.filtro) return amp * s; const ud = v.ud, x = (((b.t + tau) * v.P[297]) % 1 + 1) % 1, tri = x < 0.5 ? 4 * x - 1 : 3 - 4 * x; return amp / (ud / 2) * s > tri ? ud / 2 : -ud / 2; }
    const q = c.out[k].I && c.out[k].I[c.id]; if (!q) return 0; const m = Math.hypot(q[0], q[1]) * Math.SQRT2; return -m * Math.cos((c.th || 0) + gr.w * tau + Math.atan2(q[1], q[0])) * 1 + (rip && !ch.filtro ? rip(k, tau) : 0);
  }
  function ondulacao(b, c, t0, t1) {      // ondulação da corrente pelo PWM: integra (v da perna - fundamental) / L de dispersão
    const n = Math.min(24000, Math.max(200, Math.round((t1 - t0) / 5e-6))), dt = (t1 - t0) / n, R = [0, 1, 2].map(() => new Float32Array(n + 1)), L = 0.0165, x = [0, 0, 0], F = { filtro: true }, U = { filtro: false }, ini = -Math.min(1500, n); if ((t1 - t0) / n > 3e-5) return null;
    for (let i = ini; i <= n; i++) { const t = t0 + i * dt, v = [0, 1, 2].map((k) => pernas(b, c, k, 'v', t, U)), m = (v[0] + v[1] + v[2]) / 3; for (let k = 0; k < 3; k++) { x[k] += ((v[k] - m - pernas(b, c, k, 'v', t, F)) / L - x[k] / 0.0012) * dt; if (i >= 0) R[k][i] = x[k]; } }
    return (k, tau) => { const i = Math.round((tau - t0) / dt); return i >= 0 && i <= n ? R[k][i] : 0; };
  }
  const ruido = (() => { let s = 1234567; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff - 0.5; }; })();
  function valor(b, d, tau, ch, rip) { let v = d.cc; for (const q of d.h) v += q.A * Math.cos(fase(b, q.gr) + q.gr.w * tau + q.ph); for (const p of d.p) for (let k = 0; k < 3; k++) if (Math.abs(p.t[k]) > 1e-3) v += p.t[k] * pernas(b, p.c, k, p.tipo, tau, ch, rip && rip[p.c.id]); if (d.off && b.trans) v += d.off * Math.exp(-(tau + (b.t - b.trans.t0)) / 0.014); return v; }

  /** uma tela inteira (tempo por divisão até 10 ms): regime no instante atual, com o disparo procurado na onda */
  function quadroRapido(b, o) {
    const H = harmonicas(b); for (const c of b.comps) if (c.tipo === 'ssw') c._w = c.gr ? ondaSSW(b, c) : null;
    const tb = TB[o.tb], jan = tb * NX, D = o.ch.map((ch, n) => (ch.on || o.trig.f === n ? descreve(b, o, n, H) : { on: false, f: 0, h: [], p: [], cc: 0 })), tr = o.trig, F = { filtro: true };
    let t0 = -jan / 2, disp = false; const f = tr.f === 'rede' ? 60 : (D[tr.f] || {}).f || Math.max(0, ...D.map((d) => d.f)) || 0;
    if (f > 0.05) { const T = 1 / f, ref = tr.f === 'rede' ? (t) => 180 * Math.cos(b.fase60 + W60 * t) : (t) => { const ch = o.ch[tr.f], d = D[tr.f]; return (ch.inv ? -1 : 1) * (valor(b, d, t, F, null) - (ch.ac === 'CA' ? d.cc : 0)); }, n = 400; let at = tr.b * (ref(0) - tr.n); for (let i = 1; i <= n * 1.02; i++) { const t = i * T / n, a = tr.b * (ref(t) - tr.n); if (at < 0 && a >= 0) { t0 = t - T / n * a / (a - at) - jan / 2; disp = true; break; } at = a; } }
    if (tr.m === 'NORM' && !disp && f >= 0) return Object.assign(o._q || vazio(o), { espera: true });
    if (!disp) t0 = -jan / 2 + (ruido() * (f ? 1 / f : 0.01)); t0 -= (o.pos || 0) * tb;
    const rip = {}; for (const c of b.comps) if (c.tipo === 'cfw' && c.gr && D.some((d, i) => !o.ch[i].filtro && d.p.some((p) => p.c === c && p.tipo === 'i'))) rip[c.id] = ondulacao(b, c, t0, t0 + jan);
    const q = { tb, jan, t0, disp, f, lento: false, canais: [], alfa: b.comps.filter((c) => c.tipo === 'ssw' && c._w).map((c) => c._w.alfa)[0] };
    const nPWM = D.some((d) => d.p.length) ? 6 : 2;
    o.ch.forEach((ch, n) => { const d = D[n], c = { n, on: ch.on && d.on, tipo: ch.tipo, min: new Float32Array(COLS), max: new Float32Array(COLS), f: d.f, pwm: d.p.some((p) => p.c.tipo === 'cfw' && !ch.filtro) }; q.canais.push(c); if (!c.on) return;
      const sub = c.pwm || d.p.length ? nPWM : 2, dt = jan / COLS / sub, esc = div(ch), s = ch.inv ? -1 : 1, cc = ch.ac === 'CA' ? d.cc : 0; let ant = null, ult = 0;
      for (let x = 0; x < COLS; x++) { let mn = Infinity, mx = -Infinity; for (let k = 0; k < sub; k++) { let v = ch.ac === 'GND' ? 0 : s * (valor(b, d, t0 + (x * sub + k) * dt, ch, rip) - cc); v += ruido() * esc * (o.media > 1 ? 0.045 / Math.sqrt(o.media) : o.media === 0 ? 0.075 : 0.045); v = Math.round(v / esc * 32) / 32 * esc; ult = v; if (v < mn) mn = v; if (v > mx) mx = v; } if (ant !== null) { if (ant < mn) mn = Math.min(mn, ant); if (ant > mx) mx = Math.max(mx, ant); } ant = c.pwm ? ult : null; c.min[x] = mn; c.max[x] = mx; }
      c.med = medidas(b, d, ch, rip, d.f, t0); });
    // fase entre canais: ângulo da fundamental (projeção em seno e cosseno num número inteiro de ciclos)
    return q;
  }
  function medidas(b, d, ch, rip, f, t0) { const T = f > 0.1 ? 1 / f : 0.02, n = d.p.length && !ch.filtro ? 1600 : 360; let s = 0, s2 = 0, mn = Infinity, mx = -Infinity, re = 0, im = 0; for (let i = 0; i < n; i++) { const t = t0 + i / n * T, v = (ch.inv ? -1 : 1) * (valor(b, d, t, ch, rip) - (ch.ac === 'CA' ? d.cc : 0)); s += v; s2 += v * v; if (v < mn) mn = v; if (v > mx) mx = v; const a = PI2 * i / n; re += v * Math.cos(a); im -= v * Math.sin(a); }
    return { ef: Math.sqrt(s2 / n), media: s / n, max: mx, min: mn, pp: mx - mn, freq: f, fase: Math.atan2(im, re), fund: Math.hypot(re, im) * Math.SQRT2 / n, t0 }; }
  /** valor eficaz, médio, picos e frequência da onda entre dois bornes ou num fio (multímetro e alicate). filtro = modo VFD */
  SIM.amostraOnda = function (b, s, filtro) { const ch = { on: true, tipo: s.fio ? 'I' : 'V', v: 7, y: 0, ac: 'CC', inv: false, filtro: !!filtro }, o = { ch: [ch], a1: s.a, b1: s.b, g1: s.fio }; for (const c of b.comps) if (c.tipo === 'ssw') c._w = c.gr ? ondaSSW(b, c) : null; const d = descreve(b, o, 0, harmonicas(b)); d.off = 0; if (!d.on) return { ef: 0, ac: 0, cc: 0, max: 0, min: 0, f: 0 };
    const p = d.p.find((q) => q.c.tipo === 'cfw'), m = medidas(b, d, ch, null, d.f, 0); return { ef: m.ef, cc: m.media, ac: Math.sqrt(Math.max(0, m.ef ** 2 - m.media ** 2)), max: m.max, min: m.min, f: m.ef < 0.005 ? 0 : p && !filtro && p.tipo === 'v' ? p.c.dev.P[297] : d.f || 0, fund: m.fund }; };
  const vazio = (o) => ({ tb: TB[o.tb], jan: TB[o.tb] * NX, t0: 0, f: 0, canais: o.ch.map((ch, n) => ({ n, on: false, tipo: ch.tipo, min: new Float32Array(COLS), max: new Float32Array(COLS) })) });

  // ---------------------------------------------------------------- tempo longo (20 ms/div para cima): grava de verdade, quadro a quadro da simulação
  /** chamado a cada passo da simulação */
  SIM.oscPasso = function (b, c, dt) {
    transitorio(b); const o = c.st; if (!o.ch || o.tb < LENTO || o.parado) { c.hist = null; return; }
    const tb = TB[o.tb], dc = tb * NX / COLS, H = c.hist && c.hist.tb === o.tb ? c.hist : (c.hist = { tb: o.tb, x: 0, t: 0, i: 0, min: o.ch.map(() => new Float32Array(COLS)), max: o.ch.map(() => new Float32Array(COLS)), arm: o.trig.m === 'SINGLE', falta: 0, ant: null, fresco: true });
    for (const k of b.comps) if (k.tipo === 'ssw') k._w = k.gr ? ondaSSW(b, k) : null;
    if (!H.D || b.t - H.tD > 0.004 || b.sujo) { H.D = o.ch.map((ch, n) => (ch.on ? descreve(b, o, n, null) : null)); H.tD = b.t; H.mud = (H.mud || 0) + 1; }
    const sub = Math.max(1, Math.min(8, Math.round(dt / dc * 3)));
    for (let s = 0; s < sub; s++) { const tau = -dt + (s + 1) * dt / sub; H.t += dt / sub; const novo = H.t >= dc || H.fresco; if (novo) { while (H.t >= dc) { H.t -= dc; H.i++; } H.fresco = false; }
      const x = H.i % COLS; o.ch.forEach((ch, n) => { const d = H.D[n]; let v = d && d.on && ch.ac !== 'GND' ? (ch.inv ? -1 : 1) * (valor(b, d, tau, Object.assign({}, ch, { filtro: ch.filtro }), null) - (ch.ac === 'CA' ? d.cc : 0)) : 0; if (d && d.on) v += ruido() * div(ch) * 0.05; if (novo || H.min[n][x] > v) H.min[n][x] = v; if (novo || H.max[n][x] < v) H.max[n][x] = v;
        if (o.trig.f === n && H.arm && d && d.on) { const a = o.trig.b * (v - o.trig.n); if (H.ant !== null && H.ant < 0 && a >= 0 && H.i > 30) { H.arm = false; H.falta = Math.round(COLS * 0.8); H.iT = H.i; } H.ant = a; } });
      if (novo && H.falta > 0 && --H.falta === 0) { o._q = quadroLento(b, o, H); o.parado = true; b.sujoOsc = true; b.evento('Osciloscópio: captura única feita.'); c.hist = null; return; } }
  };
  function quadroLento(b, o, H) { const tb = TB[o.tb], q = { tb, jan: tb * NX, t0: 0, f: 0, lento: true, disp: true, espera: o.trig.m === 'SINGLE' && H.arm, canais: o.ch.map((ch, n) => { const c = { n, on: ch.on && !!(H.D && H.D[n] && H.D[n].on), tipo: ch.tipo, min: new Float32Array(COLS), max: new Float32Array(COLS), f: H.D && H.D[n] ? H.D[n].f : 0 }; const cheia = H.i >= COLS; let mx = -Infinity, mn = Infinity; for (let x = 0; x < COLS; x++) { const i = cheia ? (H.i + 1 + x) % COLS : x; const ok = cheia || x <= H.i; c.min[x] = ok ? H.min[n][i] : NaN; c.max[x] = ok ? H.max[n][i] : NaN; if (ok) { mx = Math.max(mx, H.max[n][i]); mn = Math.min(mn, H.min[n][i]); } }
      if (c.on) { const d = H.D[n]; c.med = d.h.length || d.p.length || d.cc ? medidas(b, d, ch, null, d.f, 0) : { ef: 0, media: 0, max: 0, min: 0, pp: 0, freq: 0, fase: 0, fund: 0 }; c.med.max = mx; c.med.min = mn; c.med.pp = mx - mn; } return c; }) }; return q; }
  /** corrente contínua que decai quando o motor é ligado: a corrente não pode saltar, então a primeira onda sai deslocada */
  function transitorio(b) { const M = b.comps.filter((c) => c.dev && c.dev.D && c.e); for (const c of M) { const on = !!(c.e.I && c.e.I.rede && c.alim && c.alim.via === 'rede'); if (on && !c.onA) { const v = c.e.I.rede.map((i) => -Math.SQRT2 * (i[0] * Math.cos(b.fase60) - i[1] * Math.sin(b.fase60))); b.trans = { t0: b.t, m: c, v, nos: null }; } c.onA = on; }
    const T = b.trans; if (T) { if (b.t - T.t0 > 0.1) { b.trans = null; return; } if (!T.fio) T.fio = (id) => { if (T.nos !== b.nos) { T.nos = b.nos; T.c = {}; T.el = b.els.filter((e) => e !== T.m.e).concat(T.m.e.portas.map(([x, y], j) => ({ k: 'I', a: y, b: x, i: [T.v[j], 0], gr: 'off' }))); SIM.resolveGrupo(b.nos, T.el, { id: 'off', w: 0 }, b.pe); } if (!(id in T.c)) { const e = b.els; b.els = T.el; const r = b.correnteFio(id, [{ id: 'off', w: 0 }]).off; b.els = e; T.c[id] = r ? r[0] : 0; } return T.c[id]; }; } }

  /** o que a tela mostra agora */
  SIM.quadroOsc = function (b) { const c = b.porTipo('osc'); if (!c || !b.nos) return null; const o = c.st; if (o.parado && o._q) return o._q; if (b.sujo) return o._q || vazio(o); let q;
    if (o.tb >= LENTO) q = c.hist ? quadroLento(b, o, c.hist) : vazio(o); else { q = quadroRapido(b, o); if (o.trig.m === 'SINGLE' && (q.disp || !q.f)) { o._q = q; o.parado = true; } }
    q.mat = matematica(o, q); return (o._q = q); };
  function matematica(o, q) { if (!o.mat) return null; const [x, op, y] = [+o.mat[0] - 1, o.mat[1], +o.mat[2] - 1], a = q.canais[x], b = q.canais[y]; if (!a || !b || !a.on || !b.on) return null; const m = new Float32Array(COLS); let s = 0, n = 0; const T = q.f ? Math.max(1, Math.floor(q.jan * q.f + 1e-6)) / q.f : q.jan; for (let i = 0; i < COLS; i++) { const u = (a.min[i] + a.max[i]) / 2, v = (b.min[i] + b.max[i]) / 2; m[i] = op === '*' ? u * v : op === '-' ? u - v : op === '/' ? (Math.abs(v) > 0.02 * Math.max(1e-6, b.med ? b.med.max - b.med.min : 1) ? u / v : NaN) : u + v; if (i / COLS * q.jan < T) { s += m[i]; n++; } } return { op, v: m, media: s / n, un: op === '*' ? 'W' : op === '/' ? (a.tipo === 'V' && b.tipo === 'I' ? 'Ω' : '') : a.tipo === 'I' ? 'A' : 'V' }; }
  /** defasagem do canal b em relação ao a, em graus (-180 a 180): negativa = b atrasado */
  SIM.faseOsc = function (q, a, b) { const x = q && q.canais[a], y = q && q.canais[b]; if (!x || !y || !x.on || !y.on || !x.med || !y.med || !(x.f > 0.1) || Math.abs(x.f - y.f) > 0.01 || x.med.fund < 0.01 || y.med.fund < 0.002) return null; let d = (y.med.fase - x.med.fase) * 180 / Math.PI; while (d > 180) d -= 360; while (d <= -180) d += 360; return d; };
  /** AUTO: 2 a 3 ciclos na tela e a onda ocupando a sua faixa */
  SIM.autoOsc = function (b) { const c = b.porTipo('osc'), o = c.st, H = harmonicas(b), D = o.ch.map((ch, n) => descreve(b, o, n, H)), L = o.ch.map((ch, n) => n).filter((n) => D[n].on); if (!L.length) return; const f = Math.max(0, ...L.map((n) => D[n].f)), k = L.length; for (const w of b.comps) if (w.tipo === 'ssw') w._w = w.gr ? ondaSSW(b, w) : null;
    o.ch.forEach((ch, n) => { ch.on = L.includes(n); if (!ch.on) return; ch.ac = 'CC'; const m = medidas(b, D[n], ch, null, D[n].f, 0), pk = Math.max(Math.abs(m.max), Math.abs(m.min), 0.01), E = ch.tipo === 'I' ? AD : VD, sob = L.every((q) => Math.abs(D[q].cc) < 1) && k <= 4; const i = E.findIndex((x) => x >= pk / (sob ? 3.2 : 1.7)); ch.v = i < 0 ? E.length - 1 : i; ch.y = sob ? 0 : 2 - L.indexOf(n) * 2; });
    const a = f ? 2.6 / f / NX : 0.002, i = TB.findIndex((x) => x >= a); o.tb = Math.min(LENTO - 1, i < 0 ? 9 : i); o.pos = 0; o.trig = { f: L[0], n: 0, b: 1, m: 'AUTO' }; o.parado = false; o._q = null; o.xy = false; o.fft = 0; };
  Object.assign(SIM, { OSC_TB: TB, OSC_V: VD, OSC_A: AD, OSC_NX: NX, OSC_NY: NY, OSC_COLS: COLS, OSC_LENTO: LENTO, oscDiv: div, ondaSSW });
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
