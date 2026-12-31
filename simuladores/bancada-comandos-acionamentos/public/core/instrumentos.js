/* Laboratório de Acionamentos - instrumentos de medida: multímetro Minipa ET-2517A, alicate amperímetro ET-3367C e fasímetro MFA-862.
 * Posições da chave, faixas, contagens, fusíveis e LEDs das propostas técnicas e dos manuais citados em docs/fontes.md. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, { TIPOS } = SIM, mod = (q) => Math.hypot(q[0], q[1]), PI2 = 2 * Math.PI;

  // ================================================================ multímetro: a função (modo) e a posição da chave
  const N = ['OFF', 'V~', 'V⎓', 'Ω', '•)))', 'mV⎓', 'mV~', 'nS', 'Temp', 'Cap', 'Diodo', 'A~', 'A⎓', '', '', 'µA⎓', 'µA~', 'Hz', 'V⎓+~', 'Hz lógico', 'D%'];
  /** posições na ordem do aparelho; a tecla SELECT anda dentro de cada uma */
  SIM.MM_POS = [{ t: 'OFF', m: [0] }, { t: 'V~', m: [1, 17] }, { t: 'V⎓', m: [2, 18] }, { t: 'mV⎓', m: [5, 19, 20] }, { t: 'mV~', m: [6] }, { t: 'Ω •)))', m: [3, 4, 7] }, { t: 'Temp', m: [8] }, { t: 'Cap ▸|', m: [9, 10] }, { t: 'A mA', m: [12, 11] }, { t: 'µA', m: [15, 16] }];
  SIM.MODOS_MULTI = N; SIM.mmPos = (m) => Math.max(0, SIM.MM_POS.findIndex((p) => p.m.includes(m)));
  SIM.mmLimpo = () => ({ jk: 'V', h: 0, ef: 0, cr: 0, rec: 0, rel: null, rg: null });
  const V = [[10, 1, 3, 'V'], [100, 1, 2, 'V'], [1000, 1, 1, 'V']], MV = [[0.06, 1e3, 2, 'mV'], [0.6, 1e3, 1, 'mV']], R = [[600, 1, 1, 'Ω'], [6e3, 1e-3, 3, 'kΩ'], [6e4, 1e-3, 2, 'kΩ'], [6e5, 1e-3, 1, 'kΩ'], [6e6, 1e-6, 3, 'MΩ'], [6e7, 1e-6, 2, 'MΩ']], F = [[6e-8, 1e9, 2, 'nF'], [6e-7, 1e9, 1, 'nF'], [6e-6, 1e6, 3, 'µF'], [6e-5, 1e6, 2, 'µF'], [6e-4, 1e6, 1, 'µF'], [6e-3, 1e3, 3, 'mF'], [2.5e-2, 1e3, 2, 'mF']];
  const AM = [[6, 1, 3, 'A'], [10, 1, 2, 'A']], MA = [[0.06, 1e3, 2, 'mA'], [0.6, 1e3, 1, 'mA']], UA = [[6e-4, 1e6, 1, 'µA'], [6e-3, 1e6, 0, 'µA']], HZ = [[100, 1, 2, 'Hz'], [1000, 1, 1, 'Hz'], [1e4, 1e-3, 3, 'kHz'], [1e5, 1e-3, 2, 'kHz'], [1e6, 1e-3, 1, 'kHz']];
  /** escolhe a faixa (automática ou presa) e escreve o número como o visor */
  function escreve(v, T, rg) { const a = Math.abs(v), k = rg === null || rg === undefined ? T.findIndex((f) => a * f[1] < f[0] * f[1] - 0.5 * 10 ** -f[2]) : Math.min(rg, T.length - 1), f = T[k < 0 ? T.length - 1 : k], ol = k < 0 || a > f[0] * 1.001; return { k: k < 0 ? T.length - 1 : k, txt: ol ? 'OL' : (v * f[1]).toFixed(f[2]), un: f[3], ol, res: 10 ** -f[2] / f[1], cheio: f[0] }; }
  const ruido = (b, s) => { const x = Math.sin(Math.floor(b.t * 5) * 12.9898 + s * 78.233) * 43758.5453, q = x - Math.floor(x); return q < 0.2 ? -1 : q > 0.8 ? 1 : 0; };        // o último dígito dança

  // ================================================================ sinal entre dois pontos ou num fio
  const conversor = (b) => b.comps.some((c) => c.tipo === 'cfw' || c.tipo === 'ssw');
  /** { ef, ac, cc, max, min, f }: valor eficaz verdadeiro e picos. Com inversor ou soft-starter usa a onda do osciloscópio; senão, os fasores */
  function sinal(b, s, vfd) {
    let q; if (conversor(b) && SIM.amostraOnda) { const ch = JSON.stringify([s, vfd]), C = b._am || (b._am = {}); q = C[ch]; if (!q || b.t - q.t > 0.18 || b.t < q.t) { const w = SIM.amostraOnda(b, s, vfd); if (Object.keys(C).length > 12) b._am = {}; q = (b._am || C)[ch] = Object.assign(w, { t: b.t }); } return q; }
    if (s.fio) { const o = b.correnteFio(s.fio), cc = o.cc ? o.cc[0] : 0; let a = 0; for (const k in o) if (k !== 'cc') a += mod(o[k]) ** 2; a = Math.sqrt(a); return { ef: Math.hypot(a, cc), ac: a, cc, max: cc + a * Math.SQRT2, min: cc - a * Math.SQRT2, f: a > 0.005 ? 60 : 0 }; }
    const a = b.vca(s.a, s.b), cc = b.vcc2(s.a, s.b); return { ef: Math.hypot(a, cc), ac: a, cc, max: cc + a * Math.SQRT2, min: cc - a * Math.SQRT2, f: a > 0.05 ? 60 : 0 };
  }
  /** resistência vista entre dois bornes, com o circuito sem tensão */
  function ohms(b, a, c) { if (b.mesmo(a, c)) return 0; const S = SIM.resolveGrupo(b.nos, b.els.filter((e) => !e.bobX && !e.inst).concat([{ k: 'I', a, b: c, i: [0.001, 0], gr: 'ohm' }, { k: 'Z', a, b: c, r: 5e9 }]), { id: 'ohm', w: 0 }, b.pe); return ((S.get(b.nos.acha(a)) || [0])[0] - (S.get(b.nos.acha(c)) || [0])[0]) / 0.001; }
  function farads(b, a, c) { if (b.mesmo(a, c)) return Infinity; const w = PI2 * 10, S = SIM.resolveGrupo(b.nos, b.els.filter((e) => !e.bobX && !e.inst).concat([{ k: 'I', a, b: c, i: [0.001, 0], gr: 'fcap' }, { k: 'Z', a, b: c, r: 5e9 }]), { id: 'fcap', w }, b.pe), p = S.get(b.nos.acha(a)) || [0, 0], q = S.get(b.nos.acha(c)) || [0, 0], v = [p[0] - q[0], p[1] - q[1]], m = v[0] ** 2 + v[1] ** 2; return m < 1e-18 ? Infinity : -v[1] * 0.001 / m / w; }
  const temTensao = (b, a, c) => b.vca(a, c) > 1 || Math.abs(b.vcc2(a, c)) > 0.3;

  // ================================================================ ET-2517A
  Object.assign(TIPOS.multi, { nome: 'Multímetro Minipa ET-2517A true RMS', w: 103, h: 208, st0: () => Object.assign({ modo: 0, pv: null, pc: null, fA: 0, fm: 0, tp: null, mao: null, perto: null }, SIM.mmLimpo()),
    pos(c, b, dt) { const s = c.st, e = c.eA; if (s.jk === 'V' || !e || !e.I) { c.qF = 0; return; } let i = 0; for (const k in e.I) i += mod(e.I[k]) ** 2; i = Math.sqrt(i); const In = s.jk === 'A' ? 11 : 0.44, r = i / In; c.qF = r > 1.3 ? (c.qF || 0) + r * r * dt : 0; if (c.qF > 0.4) { c.qF = 0; s[s.jk === 'A' ? 'fA' : 'fm'] = 1; b.sujo = true; b.evento(`${c.id}: queimou o fusível de ${s.jk === 'A' ? '11 A' : '0,44 A'} do multímetro. A ponta estava no borne de corrente.`); } } });
  /** o que os instrumentos põem no circuito: 10 MΩ nas tensões e quase um curto nos bornes de corrente (o fusível é a única proteção) */
  SIM.cargasInstr = function (b, els) {
    const p = (e) => { e.inst = true; els.push(e); return e; }, m = b.porTipo('multi'), a = b.porTipo('alic'), f = b.porTipo('fasi');
    if (m) { const s = m.st; m.eA = null; if (s.pv && s.pc && s.jk && s.jk !== 'V') { if (!s[s.jk === 'A' ? 'fA' : 'fm']) m.eA = p({ k: 'Z', a: s.pv, b: s.pc, r: s.jk === 'A' ? 0.04 : SIM.mmPos(s.modo) === 9 ? 80 : 1.5 }); } else if (s.pv && s.pc && [1, 2, 5, 6, 17, 18, 19, 20].includes(s.modo)) p({ k: 'Z', a: s.pv, b: s.pc, r: 1e7 }); }
    if (a && a.st.apv && a.st.apc) { if (a.st.pos === 3) p({ k: 'Z', a: a.st.apv, b: a.st.apc, r: 1e7 }); else if (a.st.pos === 2) p({ k: 'Z', a: a.st.apv, b: a.st.apc, r: 3e5 }); }
    if (f) { const L = ['f1', 'f2', 'f3'].filter((k) => f.st[k]); if (L.length > 1) for (const k of L) p({ k: 'Z', a: f.st[k], b: f.id + '.est', r: 3e5 }); }
  };
  /** leitura do multímetro */
  SIM.leMulti = function (b) {
    const c = b.porTipo('multi'), s = c ? c.st : { modo: 0 }, m = s.modo, L = { txt: '', un: '', bip: false, modo: N[m] || 'OFF', pos: SIM.mmPos(m), sim: [], barra: 0 }; if (!m || !c) return L; const a = s.pv, z = s.pc, ok = !!(a && z), jk = s.jk || 'V', cor = m === 11 || m === 12 || m === 15 || m === 16;
    if (s.h && c.hold && c.hold.modo === L.modo) return c.hold;
    if (s.ef) { const v = a ? b.vca(a, b.pe) : 0, n = v > 250 ? 5 : v > 124 ? 4 : v > 59 ? 3 : v > 23 ? 2 : v > 10 ? 1 : 0; return Object.assign(L, { txt: n ? '-'.repeat(Math.min(n, 4)) : 'EF', un: '', efn: n, v, bip: n > 0, barra: n * 8, sim: ['EF'] }); }
    if (jk !== 'V' && !cor) return Object.assign(L, { txt: 'InEr', bip: true, aviso: 'Alarme de ponta: a vermelha está num borne de corrente. Volte para VΩ antes de medir.' });
    let v = 0, T = V, tip = '', q = null, sinc = 0;
    if ([1, 2, 5, 6, 17, 18, 19, 20].includes(m)) { q = ok ? sinal(b, { a, b: z }) : { ef: 0, ac: 0, cc: 0, max: 0, min: 0, f: 0 }; T = m === 5 || m === 6 ? MV : V; v = m === 1 || m === 6 ? q.ac : m === 18 ? q.ef : q.cc; tip = m === 1 || m === 6 ? '~' : m === 18 ? '⎓~' : '⎓'; if (m === 17 || m === 19) { T = HZ; v = q.f; tip = ''; } if (m === 20) { T = null; v = q.f ? 50 : 0; } sinc = 1; }
    else if (cor) { const e = c.eA, uA = m > 12, borne = uA ? 'mA' : null; T = uA ? UA : jk === 'mA' ? MA : AM; tip = m === 12 || m === 15 ? '⎓' : '~'; if (jk === 'V') L.aviso = 'Para medir corrente, passe a ponta vermelha para o borne A (ou mA µA) e ponha o multímetro em série.'; else if (s[jk === 'A' ? 'fA' : 'fm']) L.aviso = `Fusível de ${jk === 'A' ? '11 A' : '0,44 A'} queimado: a corrente não passa. Troque na aba Medir.`; else if (borne && jk !== 'mA') L.aviso = 'A faixa µA usa o borne mA µA.';
      if (e && e.I) { let x = 0; for (const k in e.I) if (k !== 'cc') x += mod(e.I[k]) ** 2; const cc = e.I.cc ? e.I.cc[0] : 0; x = Math.sqrt(x); q = { ac: x, cc, max: cc + x * Math.SQRT2, min: cc - x * Math.SQRT2, f: x > 1e-5 ? 60 : 0 }; v = tip === '~' ? x : cc; } if (borne && jk !== 'mA') v = 0; sinc = 1; }
    else if (m === 8) { const M = s.tp && b.comp(s.tp); if (!M || !M.dev) return Object.assign(L, { txt: 'OL', un: '°C', aviso: 'Encoste o termopar no motor (aba Medir).' }); v = M.dev.temp; return Object.assign(L, { txt: String(Math.round(v)), un: '°C', v, sim: ['AUTO'] }); }
    else { if (ok && temTensao(b, a, z)) return Object.assign(L, { txt: 'OL', un: m === 9 ? 'nF' : 'Ω', erro: true, bip: false }); if (m === 9) { v = ok ? farads(b, a, z) : 0; T = F; if (v < 0 || !Number.isFinite(v)) return Object.assign(L, { txt: 'OL', un: 'µF', v: Infinity }); } else { const r = ok ? ohms(b, a, z) : Infinity; v = r; T = R;
      if (m === 4) { L.bip = r < 30; T = R.slice(0, 1); } if (m === 10) { const u = r * 4e-4; return Object.assign(L, { v: u, txt: u > 2 ? 'OL' : u.toFixed(3), un: 'V', bip: r < 30 }); } if (m === 7) { const n = 1e9 / r; return Object.assign(L, { v: n, txt: n > 99.99 ? 'OL' : n.toFixed(2), un: 'nS' }); } } }
    if (m === 20) return Object.assign(L, { v, txt: v.toFixed(2), un: '%' });
    if (s.cr && q) { v = s.cr === 1 ? q.max : q.min; L.sim.push('C', s.cr === 1 ? 'MAX' : 'MIN'); } if (s.rec) { const Q = c.rec || (c.rec = { mx: v, mn: v, s: 0, n: 0 }); if (!b.sujo && b.t - (Q.t || 0) > 0.05) { Q.t = b.t; Q.mx = Math.max(Q.mx, v); Q.mn = Math.min(Q.mn, v); Q.s += v; Q.n++; } v = [0, Q.mx, Q.mn, Q.mx - Q.mn, Q.n ? Q.s / Q.n : v][s.rec]; L.sim.push('R', ['', 'MAX', 'MIN', 'MAX-MIN', 'AVG'][s.rec]); }
    if (s.rel !== null && s.rel !== undefined) { v -= s.rel; L.sim.push('Δ'); } L.v = v; let w = escreve(v, T, s.rg); if (sinc && !s.cr && !s.rec && !w.ol && Math.abs(v) > w.res * 20) w = escreve(v + ruido(b, 1) * w.res, T, s.rg !== null && s.rg !== undefined ? s.rg : w.k);
    Object.assign(L, { txt: w.txt, un: w.un, k: w.k, td: tip, esc: T === V || T === HZ ? 10 : 6, barra: w.ol ? 41 : Math.round(41 * Math.min(1, Math.abs(v) / w.cheio)) }); if (s.rg === null || s.rg === undefined) L.sim.push('AUTO'); if (q && tip.includes('~') && q.ac > 0.0001) { const h = escreve(q.f, HZ, null); L.seg = { txt: h.txt, un: h.un }; } if (!ok && T === R) { L.txt = 'OL'; L.un = m === 4 ? 'Ω' : 'MΩ'; } return L;
  };
  /** teclas. longo = segurou 1 s */
  SIM.teclaMulti = function (b, k, longo) {
    const c = b.porTipo('multi'), s = c.st, m = s.modo; if (!m) return; const L = b.leitura; if (s.h && k !== 'HOLD') return; const o = {};
    if (k === 'SELECT') { const P = SIM.MM_POS[SIM.mmPos(m)].m; Object.assign(o, { modo: P[(P.indexOf(m) + 1) % P.length], rg: null, rel: null, cr: 0, rec: 0 }); c.rec = null; } else if (k === 'RANGE') o.rg = longo ? null : s.rg === null || s.rg === undefined ? (L.k || 0) : (s.rg + 1) % ({ 3: 6, 4: 1, 5: 2, 6: 2, 9: 7, 11: 2, 12: 2, 15: 2, 16: 2, 17: 5, 19: 5 }[m] || 3);
    else if (k === 'REL') o.rel = s.rel === null || s.rel === undefined ? (Number.isFinite(L.v) ? L.v : null) : null; else if (k === 'HOLD') { if (longo) Object.assign(o, { ef: s.ef ? 0 : 1, h: 0 }); else { o.h = s.h ? 0 : 1; c.hold = o.h ? Object.assign({}, L, { sim: [...L.sim, 'H'], bip: false }) : null; } } else if (k === 'CREST') o.cr = longo ? 0 : ((s.cr || 0) + 1) % 3; else if (k === 'REC') { if (longo) { o.rec = 0; c.rec = null; } else { o.rec = s.rec ? s.rec % 4 + 1 : 1; if (!s.rec) c.rec = null; } }
    b.acao(c.id, o); return o;
  };
  /** gira a chave para a posição p */
  SIM.giraMulti = (b, p) => { const c = b.porTipo('multi'), P = SIM.MM_POS[(p + SIM.MM_POS.length) % SIM.MM_POS.length]; c.rec = c.hold = null; b.acao(c.id, { modo: P.m[0], h: 0, ef: 0, cr: 0, rec: 0, rel: null, rg: null }); };

  // ================================================================ ET-3367C
  SIM.AL_POS = ['OFF', 'µA⎓', 'LoZ V', 'V', 'Ω •))) Cap', 'TEMP', '60/600 A', '1000 A', 'NCV'];
  const VA = [[6, 1, 3, 'V'], [60, 1, 2, 'V'], [600, 1, 1, 'V'], [1000, 1, 0, 'V']], A6 = [[60, 1, 2, 'A'], [600, 1, 1, 'A']], A1 = [[1000, 1, 0, 'A']];
  Object.assign(TIPOS.alic, { nome: 'Alicate amperímetro Minipa ET-3367C true RMS', w: 100, h: 240, st0: () => ({ fio: null, ft: null, seg: false, pos: 6, fn: 0, vfd: 0, hz: 0, rg: null, rel: null, h: 0, luz: 0, n: 1, apv: null, apc: null, tp: null, mao: null, perto: null }) });
  SIM.leAlic = function (b) {
    const c = b.porTipo('alic'), s = c ? c.st : { pos: 0 }, p = s.pos === undefined ? 6 : s.pos, L = { txt: '', un: '', bip: false, modo: SIM.AL_POS[p], pos: p, sim: [], barra: 0 }; if (!p || !c) return L; if (s.h && c.hold && c.hold.pos === p) return c.hold; if (s.vfd) L.sim.push('VFD');
    const fio = s.fio && !(c.abQ && (g.performance ? performance.now() : 0) - c.abQ < 900) && b.fios.some((f) => f.id === s.fio) ? s.fio : null, a = s.apv, z = s.apc, ok = !!(a && z); let v = 0, T = A6, q = null, tip = s.fn ? 'DC' : 'AC';
    if (p === 8) { const f = fio && b.fios.find((x) => x.id === fio), u = f ? b.vca(f.a, b.pe) : 0, n = u > 90 ? Math.min(4, Math.ceil(u / 80)) : 0; return Object.assign(L, { txt: n ? '-'.repeat(n) : 'EF', un: '', bip: n > 0, v: u, sim: ['NCV'], barra: n * 15, aviso: fio ? '' : 'Encoste a ponta da garra num fio.' }); }
    if (p === 6 || p === 7) { q = fio ? sinal(b, { fio }, !!s.vfd) : { ac: 0, cc: 0, f: 0 }; v = (s.fn ? q.cc : q.ac) * (s.n || 1); T = p === 6 ? A6 : A1; if (s.fio && !s.fn && q.ac > 0.01 && q.ac * (s.n || 1) < 2) L.aviso = 'Abaixo de 2 A a precisão não é garantida: dê mais voltas do fio na garra e divida.'; }
    else if (p === 3 || p === 2) { q = ok ? sinal(b, { a, b: z }, !!s.vfd) : { ac: 0, cc: 0, f: 0 }; T = VA; v = s.fn ? q.cc : q.ac; if (p === 2) L.sim.push('LoZ'); }
    else if (p === 4) { tip = ''; if (ok && temTensao(b, a, z)) return Object.assign(L, { txt: 'OL', un: 'Ω', erro: true }); if (s.fn === 2) { v = ok ? farads(b, a, z) : 0; if (v < 0 || !Number.isFinite(v)) return Object.assign(L, { txt: 'OL', un: 'µF' }); T = F; } else { v = ok ? ohms(b, a, z) : Infinity; if (s.fn === 1) { L.bip = v < 30; L.sim.push('•)))'); T = R.slice(0, 1); } else T = R; } }
    else if (p === 5) { const M = s.tp && b.comp(s.tp); if (!M || !M.dev) return Object.assign(L, { txt: 'OL', un: '°C', aviso: 'Encoste o termopar no motor.' }); return Object.assign(L, { txt: String(Math.round(s.fn ? M.dev.temp * 1.8 + 32 : M.dev.temp)), un: s.fn ? '°F' : '°C', v: M.dev.temp }); } else { tip = 'DC'; T = [[2e-4, 1e6, 1, 'µA']]; }
    if (s.rel !== null && s.rel !== undefined) { v -= s.rel; L.sim.push('REL'); } L.v = v; let w = escreve(v, T, s.rg); if (q && !w.ol && Math.abs(v) > w.res * 20) w = escreve(v + ruido(b, 2) * w.res, T, s.rg !== null && s.rg !== undefined ? s.rg : w.k); Object.assign(L, { txt: w.txt, un: w.un, k: w.k, td: tip, barra: w.ol ? 60 : 60 * Math.min(1, Math.abs(v) / w.cheio) }); if (tip) L.sim.push(tip); if (s.rg === null || s.rg === undefined) L.sim.push('AUTO');
    if (q && q.f && !s.fn && s.hz) { const h = escreve(q.f, HZ, null); L.seg = s.hz === 1 ? { txt: h.txt, un: h.un } : { txt: '50.0', un: '%' }; } return L;
  };
  SIM.teclaAlic = function (b, k, longo) { const c = b.porTipo('alic'), s = c.st, L = b.leituraAl || {}, p = s.pos, o = {}; if (!p || (s.h && k !== 'HOLD')) return; if (k === 'FUNC') { if (longo) { if ([3, 6, 7].includes(p)) o.vfd = s.vfd ? 0 : 1; } else Object.assign(o, { fn: ((s.fn || 0) + 1) % (p === 4 ? 3 : 2), rel: null, rg: null }); } else if (k === 'HOLD') { if (longo) o.luz = s.luz ? 0 : 1; else { o.h = s.h ? 0 : 1; c.hold = o.h ? Object.assign({}, L, { sim: [...L.sim, 'H'], bip: false }) : null; } } else if (k === 'RAN') o.rg = longo ? null : s.rg === null || s.rg === undefined ? (L.k || 0) : (s.rg + 1) % ({ 2: 4, 3: 4, 4: 6, 6: 2 }[p] || 1); else if (k === 'HZ') o.hz = ((s.hz || 0) + 1) % 3; else if (k === 'REL') o.rel = s.rel === null || s.rel === undefined ? (Number.isFinite(L.v) ? L.v : null) : null; b.acao(c.id, o); return o; };
  /** as ponteiras do alicate ficam plugadas; só saem de cena com a garra num fio, medindo corrente */
  SIM.alicPontas = (s) => !!(s.apv || s.apc) || [1, 2, 3, 4].includes(s.pos) || !(s.fio || s.mao);
  SIM.giraAlic = (b, p) => { const c = b.porTipo('alic'), n = SIM.AL_POS.length; c.hold = null; b.acao(c.id, { pos: (p + n) % n, fn: 0, vfd: 0, hz: 0, rg: null, rel: null, h: 0 }); };

  // ================================================================ MFA-862
  TIPOS.fasi = { nome: 'Fasímetro Minipa MFA-862', pre: 'P', w: 71, h: 123, plano: 'mesa', unico: true, st0: () => ({ on: false, f1: null, f2: null, f3: null, mot: null, mao: null, perto: null }), term: [] };
  /** só indica com a tecla ON apertada: L1, L2 e L3 pela tensão de cada garra, R ou L pela ordem; sem contato, pelo campo do motor */
  SIM.leFasi = function (b) {
    const c = b.porTipo('fasi'), L = { on: false, f: [0, 0, 0], dir: '', txt: '' }; if (!c || !c.st.on) return L; const s = c.st; L.on = true; const K = ['f1', 'f2', 'f3'].filter((k) => s[k]);
    if (s.mot) { const M = b.comp(s.mot); if (K.length) { L.txt = 'Tire as três garras para medir sem contato.'; return L; } if (M && M.dev && M.alim && M.alim.via && Math.abs(M.dev.rpm) > 20) { L.dir = M.dev.rpm > 0 ? 'R' : 'L'; L.txt = `Campo girando para a ${L.dir === 'R' ? 'direita (horário)' : 'esquerda (anti-horário)'}.${M.alim.via === 'inv' ? ' Com inversor o manual avisa que a indicação pode sair errada.' : ''}`; } else L.txt = 'Sem campo girante.'; return L; }
    if (K.length < 2) { L.txt = 'Prenda as garras L1, L2 e L3 nas fases.'; return L; } const e = b.v('rede', c.id + '.est'), v = ['f1', 'f2', 'f3'].map((k) => { const q = s[k] ? b.v('rede', s[k]) : e; return [q[0] - e[0], q[1] - e[1]]; }); L.f = v.map((q) => (mod(q) > 40 ? 1 : 0));
    const n = L.f[0] + L.f[1] + L.f[2]; if (n === 3) { const x = v[0][0] * v[1][1] - v[0][1] * v[1][0]; L.dir = x < 0 ? 'R' : 'L'; L.txt = L.dir === 'R' ? 'Três fases presentes, sequência direita (L1-L2-L3).' : 'Três fases presentes, sequência esquerda: duas estão trocadas.'; } else L.txt = n ? `Falta ${L.f.map((q, i) => (q ? '' : 'L' + (i + 1))).filter(Boolean).join(' e ')}.` : 'Sem tensão (menos de 90 V).'; return L;
  };
  // ================================================================ levar o instrumento até o componente
  SIM.ehInstr = (t) => t === 'multi' || t === 'alic' || t === 'fasi';
  /** lugar mais perto do componente onde o instrumento cabe: { mao: {x, y} } no painel, sem tampar módulo, ou { x, y } na mesa, ao lado do motor */
  SIM.lugarPerto = function (b, tipo, id) {
    const c = b.comp(id), d = TIPOS[tipo]; if (!c || !d || SIM.ehInstr(c.tipo)) return null; const q = TIPOS[c.tipo], L = b.limites, w = d.w / 2000, h = d.h / 2000;
    if (q.plano === 'mesa') return { mao: null, x: Math.max(L.mesa[0] + 0.05, Math.min(L.mesa[1] - 0.05, +(c.x - (q.maq ? 0.34 : 0.3)).toFixed(3))), y: 0.52 };
    const l = L.painel, W = q.w / 2000, H = q.h / 2000, outro = (x, y) => b.comps.some((k) => k.tipo !== tipo && SIM.ehInstr(k.tipo) && k.st.mao && Math.abs(k.st.mao.x - x) < w + TIPOS[k.tipo].w / 2000 && Math.abs(k.st.mao.y - y) < h + TIPOS[k.tipo].h / 2000); let m = null, dm = 1e9;
    for (let y = l[2] + h; y <= l[3] - h + 1e-9; y += 0.02) for (let x = l[0] + w; x <= l[1] - w + 1e-9; x += 0.02) { const gx = Math.max(0, Math.abs(x - c.x) - w - W), gy = Math.max(0, Math.abs(y - c.y) - h - H), k = Math.hypot(gx, gy) + 0.12 * Math.hypot(x - c.x, y - c.y); if (k < dm && !b.ocupado(tipo, x, y) && !outro(x, y)) { dm = k; m = { x: +x.toFixed(3), y: +y.toFixed(3) }; } }
    if (m && dm < 0.6) return { mao: m }; const s = c.x > 0 ? -1 : 1; return { mao: { x: +Math.max(l[0] + w, Math.min(l[1] - w, c.x + s * (W + w + 0.01))).toFixed(3), y: +Math.max(l[2] + h, Math.min(l[3] - h, c.y)).toFixed(3) } };
  };
  /** leva (id do componente) ou devolve à mesa (sem id) */
  SIM.levaInstr = function (b, tipo, id) { const c = b.porTipo(tipo); if (!c) return false; const p = id ? SIM.lugarPerto(b, tipo, id) : { mao: null, ...b.casaInstr(tipo) }; if (!p) return false; if (p.x !== undefined) { c.x = p.x; c.y = p.y; } b.acao(c.id, { mao: p.mao || null, perto: id || null }); return true; };
  /** se ele está junto de um componente e as pontas foram para outro, longe, ele vai atrás */
  SIM.segueInstr = function (b, tipo) { const c = b.porTipo(tipo); if (!c || !c.st.perto) return false; const id = SIM.medindo(b, tipo); if (!id || id === c.st.perto || id === c.ultMed) return false; c.ultMed = id; const k = b.comp(id), m = c.st.mao; if (!k || SIM.ehInstr(k.tipo)) return false; if (m && TIPOS[k.tipo].plano === 'painel' && Math.abs(m.x - k.x) < (TIPOS[k.tipo].w + TIPOS[tipo].w) / 2000 + 0.12 && Math.abs(m.y - k.y) < (TIPOS[k.tipo].h + TIPOS[tipo].h) / 2000 + 0.06) return false; return id; };
  /** componente que o instrumento está medindo agora */
  SIM.medindo = function (b, tipo) { const s = (b.porTipo(tipo) || { st: {} }).st, r = tipo === 'multi' ? s.pv || s.pc : tipo === 'alic' ? s.apv || s.apc : s.f1 || s.f2 || s.f3; return r ? r.split('.')[0] : null; };
  SIM.leInstrumentos = (b) => { b.leitura = SIM.leMulti(b); b.leituraAl = SIM.leAlic(b); b.leituraFa = SIM.leFasi(b); const a = b.porTipo('alic'); b.iAlic = a && a.st.fio && [6, 7].includes(a.st.pos) && !a.st.fn ? b.leituraAl.v : 0; };
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
