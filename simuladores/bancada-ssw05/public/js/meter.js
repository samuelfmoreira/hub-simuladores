/* =====================================================================
   METER.JS — Multímetro virtual
   - Janela arrastável sobreposta à bancada (2D e 3D)
   - Pontas de prova: arraste no painel 2D até um borne, ou use os botões
     "Ponta vermelha/preta" e clique no borne (funciona também no 3D)
   - Funções: V~ (true RMS), V⎓ (com polaridade), Ω/continuidade
   - Ω: análise nodal das resistências (bobinas, lâmpadas, enrolamentos)
     com os contatos no estado atual — exige a bancada desenergizada
   ===================================================================== */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const API = () => window.APP_API;
  const NS = 'http://www.w3.org/2000/svg';

  /* Resistências aproximadas dos componentes do kit */
  const R_ELEM = { coil: 192, lamp: 1500, winding: 18.6 };

  const M = {
    clampWire: null, fuse: false, linkSince: 0, tripRef: false,
    visible: false, mode: 'vac', hold: false, held: null, assign: null,
    probe: { red: { jack: null, free: null }, black: { jack: null, free: null } },
    lastTxt: '', lastT: 0, sig3d: ''
  };

  /* ---------------- janelas arrastáveis (usado também pelo gráfico) ---------------- */
  function makeDraggable(el, handle, bounds, key) {
    let d = null;
    const box = () => (bounds || el.offsetParent || document.body);
    const clamp = () => {
      if (el.classList.contains('hidden') || !el.offsetParent) return;
      const b = box().getBoundingClientRect(), r = el.getBoundingClientRect();
      if (!b.width) return;
      let x = r.left - b.left, y = r.top - b.top;
      x = Math.max(0, Math.min(b.width - Math.min(r.width, b.width), x)); y = Math.max(0, Math.min(b.height - Math.min(r.height, b.height), y));
      el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto';
    };
    // posição/tamanho salvos neste navegador
    try { const sv = key && JSON.parse(localStorage.getItem('ssw05.win.' + key) || 'null'); if (sv) { Object.assign(el.style, { left: sv.x + 'px', top: sv.y + 'px', right: 'auto', bottom: 'auto' }); if (sv.w) el.style.width = sv.w + 'px'; if (sv.h) el.style.height = sv.h + 'px'; } } catch (e) { /* sem armazenamento */ }
    const save = () => { if (!key) return; try { const r = el.getBoundingClientRect(), b = box().getBoundingClientRect(); localStorage.setItem('ssw05.win.' + key, JSON.stringify({ x: r.left - b.left, y: r.top - b.top, w: el.classList.contains('min') ? null : r.width, h: el.classList.contains('min') ? null : r.height })); } catch (e) { /* ignore */ } };
    el.addEventListener('pointerdown', () => { window.__topZ = (window.__topZ || 40) + 1; el.style.zIndex = window.__topZ; }, true);
    const grip = el.querySelector('.fw-grip');
    handle.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || ev.target.closest('button,input,select,option,.no-drag')) return;
      const r = el.getBoundingClientRect(), resizing = !!(grip && ev.target.closest('.fw-grip'));
      d = { id: ev.pointerId, dx: ev.clientX - r.left, dy: ev.clientY - r.top, resizing, w0: r.width, h0: r.height, x0: ev.clientX, y0: ev.clientY };
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      ev.preventDefault(); ev.stopPropagation();
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', ev => {
      if (!d || ev.pointerId !== d.id) return;
      const b = box().getBoundingClientRect(), r = el.getBoundingClientRect();
      if (d.resizing) {
        el.style.width = Math.max(300, Math.min(b.width, d.w0 + ev.clientX - d.x0)) + 'px';
        el.style.height = Math.max(150, Math.min(b.height, d.h0 + ev.clientY - d.y0)) + 'px';
        return;
      }
      let x = ev.clientX - d.dx - b.left, y = ev.clientY - d.dy - b.top;
      x = Math.max(-r.width + 80, Math.min(b.width - 80, x)); y = Math.max(0, Math.min(b.height - 30, y));
      el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto';
    });
    const end = ev => { if (d && ev.pointerId === d.id) { d = null; el.classList.remove('dragging'); try { el.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ } save(); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    window.addEventListener('resize', clamp);
    return { clamp, save };
  }
  window.makeDraggable = makeDraggable;

  /* ---------------- medição ---------------- */
  function netOf(r, term) { return r.nets.get(r.uf.find(term)); }
  function potentials(n) {
    const ac = n.phasor ? n.phasor : (n.dcV !== null || n.pe ? { re: 0, im: 0 } : null);
    const dc = n.dcV !== null ? n.dcV : (n.phasor || n.pe ? 0 : null);
    return { ac, dc };
  }
  function hasSource(n) { return n.ac.size > 0 || n.dc.size > 0 || n.t.size > 0; }

  /* União de bornes pelo estado real (cabos, contatos, relés, condução da SSW). */
  function buildFind(E, opts) {
    const K = window.KIT, p = new Map();
    const find = x => { if (!p.has(x)) p.set(x, x); let r = x; while (p.get(r) !== r) r = p.get(r); let c = x; while (p.get(c) !== r) { const n = p.get(c); p.set(c, r); c = n; } return r; };
    const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) p.set(ra, rb); };
    Object.keys(K.jacks).forEach(find);
    K.links.forEach(([a, b]) => union(a, b));
    E.wires.forEach(w => { if (w.id !== opts.excludeWire) union(w.a, w.b); });
    if (opts.meter && E.meterLink) union(E.meterLink[0], E.meterLink[1]);
    K.devices.forEach(d => { if (d.type !== 'contact') return; const st = !!E.act[d.act]; if (d.kind === 'NA' ? st : !st) union(d.a, d.b); });
    if (E.ssw.relayOp) union('SSW.13', 'SSW.1423');
    if (E.ssw.relayFull) union('SSW.1423', 'SSW.24');
    if (E.ssw.elec && !E.damage.ssw && (E.ssw.ramp > 0.001 || E.ssw.bypass)) [['SSW.1L1', 'SSW.2T1'], ['SSW.3L2', 'SSW.4T2'], ['SSW.5L3', 'SSW.6T3']].forEach(([a, b]) => union(a, b));
    return find;
  }
  const cz = () => ({ re: 0, im: 0 });
  const csub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
  const cadd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
  const cscale = (a, k) => ({ re: a.re * k, im: a.im * k });
  const cmag = a => Math.hypot(a.re, a.im);

  /* Correntes em cada carga do kit (fasor CA e valor CC), sentido p → q. */
  function elementCurrents(E) {
    const K = window.KIT, r = E.nets; if (!r) return [];
    const findFull = buildFind(E, { meter: true });
    const srcGroups = new Set(Object.entries(K.sources).filter(([, s]) => s !== 'PE').map(([t]) => findFull(t)));
    const P = term => { const n = netOf(r, term); if (n.phasor) return n.phasor; const m = /^MOTOR\.([UVW][12])$/.exec(term); if (m && E.motor.pot && E.motor.pot[m[1]]) return E.motor.pot[m[1]]; return n.pe ? cz() : null; };
    const D = term => { const n = netOf(r, term); return n.dcV !== null ? n.dcV : null; };
    const el = [];
    const dcEl = (p, q, R) => { const a = D(p), b = D(q); if (a !== null && b !== null) el.push({ p, q, ac: cz(), dc: (a - b) / R }); };
    const acEl = (p, q, R) => { const a = P(p), b = P(q); if (a && b) el.push({ p, q, ac: cscale(csub(a, b), 1 / R), dc: 0 }); };
    K.devices.forEach(d => {
      if (d.type === 'coil' && !E.damage.coils[d.id]) dcEl(d.a, d.b, R_ELEM.coil);
      if (d.type === 'lamp' && !E.damage.lamps[d.id]) dcEl(d.a, d.b, R_ELEM.lamp);
    });
    if (E.ssw.elec) { acEl('SSW.A1', 'SSW.A2', 11000); acEl('SSW.D1', 'SSW.A2', 36000); acEl('SSW.D2', 'SSW.A2', 36000); }
    // enrolamentos do motor: corrente do modelo, atrasada de φ em relação à tensão do enrolamento
    const M = E.motor, wind = [['MOTOR.U1', 'MOTOR.U2'], ['MOTOR.V1', 'MOTOR.V2'], ['MOTOR.W1', 'MOTOR.W2']];
    const att = new Map(); // quantas cargas tocam cada nó (para achar ponta solta)
    wind.forEach(([a, b]) => { [a, b].forEach(t => { const g = findFull(t); att.set(g, (att.get(g) || 0) + 1); }); });
    if (!M.damaged && M.Iw > 0.001) wind.forEach(([a, b]) => {
      const pa = P(a), pb = P(b); if (!pa || !pb) return;
      const ga = findFull(a), gb = findFull(b);
      const loose = g => !srcGroups.has(g) && att.get(g) === 1; // ponta ligada só a este enrolamento
      if (loose(ga) || loose(gb)) return;
      const v = csub(pa, pb), vm = cmag(v); if (vm < 1) return;
      const ph = Math.atan2(v.im, v.re) - (M.phi || 0);
      el.push({ p: a, q: b, ac: { re: M.Iw * Math.cos(ph), im: M.Iw * Math.sin(ph) }, dc: 0 });
    });
    return el;
  }

  /* Corrente que passa de a para b através de um caminho (fio retirado da conta, ou o próprio amperímetro). */
  function pathCurrent(E, a, b, opts) {
    const K = window.KIT;
    const find = buildFind(E, opts), ga = find(a), gb = find(b);
    if (ga === gb) return { indet: 'paralelo' };
    const src = g => Object.entries(K.sources).some(([t, s]) => s !== 'PE' && find(t) === g);
    const els = elementCurrents(E);
    const leaving = g => els.reduce((acc, e) => { const fp = find(e.p) === g, fq = find(e.q) === g; if (fp && !fq) return { ac: cadd(acc.ac, e.ac), dc: acc.dc + e.dc }; if (fq && !fp) return { ac: csub(acc.ac, e.ac), dc: acc.dc - e.dc }; return acc; }, { ac: cz(), dc: 0 });
    if (!src(gb)) return leaving(gb);
    if (!src(ga)) { const l = leaving(ga); return { ac: cscale(l.ac, -1), dc: -l.dc }; }
    return { indet: 'fontes' };
  }

  function fmtA(v) { const a = Math.abs(v); if (a < 0.0005) return '0.000'; return (v < 0 ? '-' : '') + (a < 10 ? a.toFixed(3) : a.toFixed(2)); }
  function ampReading(res) {
    if (res.indet) return null;
    const ac = cmag(res.ac), dc = res.dc;
    if (Math.abs(dc) > ac) return { txt: fmtA(jit(dc)), unit: 'A⎓', dc: true };
    return { txt: fmtA(jit(ac)), unit: 'A~' };
  }

  function measure() {
    const E = API().engine(), r = E.nets;
    const red = M.probe.red.jack, black = M.probe.black.jack;
    if (M.mode === 'off') return { txt: '', unit: '', note: '' };
    if (M.mode === 'clamp') {
      const w = M.clampWire && E.wires.find(x => x.id === M.clampWire);
      if (!w) { M.clampWire = null; return { txt: '0.000', unit: 'A~', note: 'Toque em um fio para abraçá-lo com o alicate' }; }
      const res = pathCurrent(E, w.a, w.b, { excludeWire: w.id, meter: true });
      if (res.indet) return { txt: '----', unit: 'A', note: res.indet === 'paralelo' ? 'Há outro caminho em paralelo com este fio: a corrente se divide. Abrace outro fio.' : 'Corrente indeterminada neste fio.' };
      const rd = ampReading(res);
      return Object.assign(rd, { note: `Alicate em: ${window.KIT.nomeBorne(w.a)} ↔ ${window.KIT.nomeBorne(w.b)}` });
    }
    if (M.mode === 'amp' && M.fuse) return { txt: 'FUSE', unit: '', note: 'Fusível do amperímetro queimou: ele foi ligado em paralelo com uma fonte (curto). Ligue em SÉRIE e troque o fusível.', warn: true };
    if (!red || !black || !r) return { txt: M.mode === 'ohm' ? 'O.L' : '0.0', unit: unitOf(), note: !red || !black ? 'Conecte as duas pontas de prova' : '' };
    const na = netOf(r, red), nb = netOf(r, black), pa = potentials(na), pb = potentials(nb);
    if (M.mode === 'amp') {
      const res = pathCurrent(E, red, black, { meter: false });
      if (res.indet === 'paralelo') return { txt: '0.000', unit: 'A', note: 'As pontas estão no mesmo ponto do circuito. O amperímetro entra em SÉRIE: tire um fio e coloque as pontas no lugar dele.' };
      if (res.indet) return { txt: '----', unit: 'A', note: 'Leitura indeterminada nesta ligação.' };
      return Object.assign(ampReading(res), { note: 'Amperímetro em série (ponta vermelha na entrada A)' });
    }
    if (M.mode === 'vac') {
      const v = (pa.ac && pb.ac) ? Math.hypot(pa.ac.re - pb.ac.re, pa.ac.im - pb.ac.im) : 0;
      return { txt: fmtV(jit(v)), unit: 'V~', note: v > 0.5 && pa.dc !== null && pb.dc !== null && na.dc.size + nb.dc.size > 0 && !(na.ac.size || nb.ac.size || na.t.size || nb.t.size) ? 'Tensão contínua: use a escala V⎓' : '' };
    }
    if (M.mode === 'vdc') {
      const v = (pa.dc !== null && pb.dc !== null) ? pa.dc - pb.dc : 0;
      const acThere = (na.ac.size || nb.ac.size || na.t.size || nb.t.size) && pa.ac && pb.ac && Math.hypot(pa.ac.re - pb.ac.re, pa.ac.im - pb.ac.im) > 1;
      return { txt: fmtV(jit(v)), unit: 'V⎓', note: acThere ? 'Há tensão alternada aqui: use a escala V~' : (v < -0.5 ? 'Valor negativo: pontas invertidas (vermelha no −)' : '') };
    }
    // ohm
    if (E.benchOn() && (hasSource(na) || hasSource(nb))) return { txt: '----', unit: 'Ω', note: 'Circuito energizado! Desligue a chave geral antes de medir resistência.', warn: true };
    const R = resistance(E, r, red, black);
    if (!isFinite(R)) return { txt: 'O.L', unit: 'Ω', note: 'Circuito aberto (sem continuidade)' };
    return { txt: R >= 1000 ? (R / 1000).toFixed(2) : R.toFixed(1), unit: R >= 1000 ? 'kΩ' : 'Ω', beep: R < 10, note: R < 10 ? 'Continuidade' : '' };
  }

  function resistance(E, r, a, b) {
    const ra = r.uf.find(a), rb = r.uf.find(b);
    if (ra === rb) return 0;
    const K = window.KIT, edges = [];
    K.devices.forEach(d => {
      if (d.type === 'coil' && !E.damage.coils[d.id]) edges.push([r.uf.find(d.a), r.uf.find(d.b), R_ELEM.coil]);
      if (d.type === 'lamp' && !E.damage.lamps[d.id]) edges.push([r.uf.find(d.a), r.uf.find(d.b), R_ELEM.lamp]);
    });
    if (!E.motor.damaged) [['MOTOR.U1', 'MOTOR.U2'], ['MOTOR.V1', 'MOTOR.V2'], ['MOTOR.W1', 'MOTOR.W2']].forEach(([x, y]) => edges.push([r.uf.find(x), r.uf.find(y), R_ELEM.winding]));
    const E2 = edges.filter(e => e[0] !== e[1]);
    const adj = new Map(); E2.forEach(([x, y]) => { (adj.get(x) || adj.set(x, []).get(x)).push(y); (adj.get(y) || adj.set(y, []).get(y)).push(x); });
    const seen = new Set([ra]), q = [ra];
    while (q.length) { const v = q.shift(); (adj.get(v) || []).forEach(w => { if (!seen.has(w)) { seen.add(w); q.push(w); } }); }
    if (!seen.has(rb)) return Infinity;
    const nodes = [...seen].filter(v => v !== rb), idx = new Map(nodes.map((v, i) => [v, i])), n = nodes.length;
    const G = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    E2.forEach(([x, y, R]) => {
      if (!seen.has(x)) return; const g = 1 / R, ix = idx.get(x), iy = idx.get(y);
      if (ix !== undefined) G[ix][ix] += g; if (iy !== undefined) G[iy][iy] += g;
      if (ix !== undefined && iy !== undefined) { G[ix][iy] -= g; G[iy][ix] -= g; }
    });
    G[idx.get(ra)][n] = 1;
    for (let c = 0; c < n; c++) {
      let pv = c; for (let k = c + 1; k < n; k++) if (Math.abs(G[k][c]) > Math.abs(G[pv][c])) pv = k;
      [G[c], G[pv]] = [G[pv], G[c]]; const piv = G[c][c]; if (Math.abs(piv) < 1e-12) continue;
      for (let k = 0; k < n; k++) { if (k === c) continue; const f = G[k][c] / piv; if (f) for (let j = c; j <= n; j++) G[k][j] -= f * G[c][j]; }
    }
    const i = idx.get(ra); return G[i][n] / G[i][i];
  }
  function unitOf() { return { vac: 'V~', vdc: 'V⎓', ohm: 'Ω', amp: 'A', clamp: 'A~', off: '' }[M.mode]; }
  function jit(v) { return Math.abs(v) < 0.0005 ? 0 : v * (1 + (Math.random() - 0.5) * 0.003); }
  function fmtV(v) { const a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 100 ? a.toFixed(1) : a.toFixed(2)); }

  /* ---------------- desenho das pontas/cabos/alicate no 2D ---------------- */
  function meterAnchors() {
    const svg = API().svg(); if (!svg) return null;
    const pt = el => { const r = el.getBoundingClientRect(); return API().clientToScene(r.left + r.width / 2, r.top + r.height / 2); };
    return { red: pt($(M.mode === 'amp' ? '#meter-jack-a' : '#meter-jack-v')), black: pt($('#meter-jack-com')) };
  }
  function probePos(which, anchors) {
    const P = M.probe[which];
    if (P.jack) return API().jackPos(P.jack);
    if (P.free) return P.free;
    // pendurada abaixo da janela do multímetro (nunca escondida atrás dela)
    const r = $('#meter').getBoundingClientRect();
    const bottom = API().clientToScene(r.left + r.width / 2, r.bottom + 70);
    const a = anchors[which];
    return { x: a.x + (which === 'red' ? 26 : -26), y: Math.max(a.y + 90, bottom.y) };
  }
  function draw2D() {
    const g = $('#probes'); if (!g) return;
    if (!M.visible || API().is3D() || document.body.classList.contains('editing-layout')) { if (g.innerHTML) g.innerHTML = ''; return; }
    let h = '';
    if (M.mode === 'clamp') {
      const mid = M.clampWire && API().wireMid(M.clampWire);
      if (mid) h += `<g class="clamp" transform="translate(${mid.x},${mid.y})"><path d="M-22,-4 A22,22 0 1 1 22,-4" fill="none" stroke="#f2c230" stroke-width="7" stroke-linecap="round"/><path d="M-22,-4 A22,22 0 1 1 22,-4" fill="none" stroke="#2b2b2b" stroke-width="2"/><rect x="-9" y="14" width="18" height="34" rx="4" fill="#f2c230" stroke="#2b2b2b"/><text y="40" text-anchor="middle" font-size="9" font-weight="700" fill="#2b2b2b">A</text></g>`;
      h = window.fixSvgText ? window.fixSvgText(h) : h;
      if (g.innerHTML !== h) g.innerHTML = h;
      return;
    }
    const A = meterAnchors(); if (!A) return;
    ['black', 'red'].forEach(k => {
      const a = A[k], p = probePos(k, A), col = k === 'red' ? '#d32b22' : '#1c1c1c';
      const d = Math.hypot(p.x - a.x, p.y - a.y), sag = 20 + d * 0.25;
      const sel = M.assign === k;
      h += `<path d="M${a.x},${a.y} C${a.x},${a.y + sag} ${p.x - 20},${p.y - 60 + sag * 0.3} ${p.x - 14},${p.y - 34}" class="probe-lead" style="stroke:${col}"/>`;
      h += `<g class="probe${sel ? ' assigning' : ''}" data-probe="${k}" transform="translate(${p.x},${p.y})">
        <line x1="0" y1="0" x2="-5" y2="-12" stroke="#c9cbcc" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M-4,-10 L-9,-13 L-18,-36 L-12,-39 L-3,-16 Z" fill="${col}" stroke="${sel ? '#ffd43b' : '#000'}" stroke-width="${sel ? 2 : .8}"/>
        <circle r="${M.probe[k].jack ? 5 : 4}" fill="none" stroke="${M.probe[k].jack ? '#ffd43b' : col}" stroke-width="2"/>
        <circle cx="-10" cy="-22" r="26" fill="transparent"/><title>Ponta ${k === 'red' ? 'vermelha' : 'preta (COM)'} — arraste até um borne ou toque nela e depois toque no borne</title></g>`;
    });
    g.innerHTML = h;
  }

  /* ---------------- UI ---------------- */
  const KNOB = { off: -75, vac: -45, vdc: -15, ohm: 15, amp: 45, clamp: 75 };
  function setMode(m) {
    M.mode = m; M.hold = false;
    document.querySelectorAll('.mm-pos').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    $('#mm-knob-ptr').setAttribute('transform', `rotate(${KNOB[m]})`);
    $('#mm-hold').classList.remove('active');
    $('#meter-jack-a').classList.toggle('in-use', m === 'amp');
    $('#meter-jack-v').classList.toggle('in-use', m !== 'amp' && m !== 'clamp' && m !== 'off');
    if (m !== 'amp') { const E = API() && API().engine(); if (E) E.meterLink = null; }
    if (m === 'clamp' && API()) API().toast('Alicate: toque em qualquer fio para medir a corrente que passa por ele.', 'ok');
    render(true);
  }
  function render(force) {
    const now = performance.now();
    if (!force && now - M.lastT < 250) return; M.lastT = now;
    let r = measure();
    if (M.hold && M.held) r = M.held; else M.held = r;
    const lcd = $('#mm-lcd-val'), unit = $('#mm-lcd-unit');
    if (lcd.textContent !== r.txt) lcd.textContent = r.txt;
    if (unit.textContent !== (r.unit || '')) unit.textContent = r.unit || '';
    $('#mm-beep').classList.toggle('on', !!r.beep);
    $('#mm-hold-ind').classList.toggle('on', M.hold);
    const note = $('#mm-note'); const n = M.assign ? `Toque no borne para a ponta ${M.assign === 'red' ? 'vermelha' : 'preta'} (Esc cancela)` : (r.note || '');
    if (note.textContent !== n) { note.textContent = n; note.className = 'mm-note' + (r.warn ? ' warn' : ''); }
    $('#mm-lcd').classList.toggle('off', M.mode === 'off');
    $('#mm-fuse').classList.toggle('hidden', !M.fuse);
  }
  /* amperímetro em série: as pontas viram um condutor (0 Ω) no circuito */
  function updateLink() {
    const E = API() && API().engine(); if (!E) return;
    const want = M.visible && M.mode === 'amp' && !M.fuse && M.probe.red.jack && M.probe.black.jack ? [M.probe.red.jack, M.probe.black.jack] : null;
    const cur = E.meterLink;
    if (JSON.stringify(cur) !== JSON.stringify(want)) { E.meterLink = want; M.linkSince = E.t; M.tripRef = !!E.bench.tripMsg && (!E.bench.disjuntor || !E.bench.dr); }
    // curto pelo amperímetro → fusível
    if (want && !M.fuse && (!E.bench.disjuntor || E.bench.dcProt) && E.t - M.linkSince < 2 && !M.tripRef) {
      M.fuse = true; E.meterLink = null;
      API().toast('O amperímetro foi ligado em paralelo com a fonte: curto-circuito! O fusível do multímetro queimou e o disjuntor desarmou. Amperímetro se liga em SÉRIE.', 'err');
    }
  }
  function sync3D() {
    const sig = (M.visible && M.mode !== 'clamp' ? 1 : 0) + '|' + M.probe.red.jack + '|' + M.probe.black.jack;
    if (sig === M.sig3d || !window.View3D || !window.View3D.isReady()) return; M.sig3d = sig;
    const on = M.visible && M.mode !== 'clamp';
    window.View3D.setProbes(on ? M.probe.red.jack : null, on ? M.probe.black.jack : null);
  }
  function show(on) {
    if (on && window.APP_API && window.APP_API.showPainel) window.APP_API.showPainel();
    M.visible = on; $('#meter').classList.toggle('hidden', !on); $('#btn-meter').classList.toggle('active', on);
    if (on) { const el = $('#meter'); el.classList.remove('min'); window.__topZ = (window.__topZ || 40) + 1; el.style.zIndex = window.__topZ; requestAnimationFrame(() => M.drag && M.drag.clamp()); }
    if (!on) { cancelAssign(); const E = API() && API().engine(); if (E) E.meterLink = null; }
    draw2D(); M.sig3d = '';
  }
  function cancelAssign() { M.assign = null; document.querySelectorAll('.mm-assign').forEach(b => b.classList.remove('active')); }
  function startAssign(w) { cancelAssign(); M.assign = w; const b = document.querySelector(`.mm-assign[data-probe="${w}"]`); if (b) b.classList.add('active'); render(true); draw2D(); }

  function init() {
    const el = $('#meter');
    M.drag = makeDraggable(el, el, $('#tab-painel'), 'meter');
    $('#mm-min').addEventListener('click', () => { el.classList.toggle('min'); M.drag.save(); });
    document.querySelectorAll('.mm-pos').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $('#mm-hold').addEventListener('click', () => { M.hold = !M.hold; $('#mm-hold').classList.toggle('active', M.hold); render(true); });
    document.querySelectorAll('.mm-assign').forEach(b => b.addEventListener('click', () => { const w = b.dataset.probe; if (M.assign === w) { cancelAssign(); render(true); return; } startAssign(w); }));
    $('#mm-release').addEventListener('click', () => { M.probe.red = { jack: null, free: null }; M.probe.black = { jack: null, free: null }; M.clampWire = null; cancelAssign(); render(true); });
    $('#mm-fuse').addEventListener('click', () => { M.fuse = false; render(true); API().toast('Fusível do multímetro trocado.', 'ok'); });
    $('#mm-close').addEventListener('click', () => show(false));
    $('#btn-meter').addEventListener('click', () => show(!M.visible));
    setMode('vac');
  }

  window.Meter = {
    init, show,
    frame() { updateLink(); if (!M.visible) { sync3D(); return; } draw2D(); render(false); sync3D(); },
    detach(which) { M.probe[which].jack = null; },
    moveFree(which, p) { M.probe[which].jack = null; M.probe[which].free = { x: p.x, y: p.y }; draw2D(); },
    drop(which, jack, p) { if (jack) { M.probe[which].jack = jack; M.probe[which].free = null; } else M.probe[which].free = { x: p.x, y: p.y }; cancelAssign(); draw2D(); render(true); },
    tapProbe(which) { if (M.assign === which) { cancelAssign(); render(true); } else startAssign(which); draw2D(); },
    assigning: () => !!(M.visible && M.assign),
    assignTo(id) { const w = M.assign; M.probe[w].jack = id; M.probe[w].free = null; cancelAssign(); render(true); draw2D(); API().toast(`Ponta ${w === 'red' ? 'vermelha' : 'preta'} em ${window.KIT.nomeBorne(id)}`, 'ok'); },
    cancelAssign() { cancelAssign(); if (M.visible) render(true); },
    wantsWire: () => !!(M.visible && M.mode === 'clamp'),
    clampWire(id) { M.clampWire = id; render(true); draw2D(); },
    _measure: measure, _path: pathCurrent, _state: M
  };
})();
