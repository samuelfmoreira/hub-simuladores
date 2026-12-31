/* Laboratório de Acionamentos - o diagrama desenhado pela pessoa. Aqui fica o modelo, sem tela: quais símbolos cada componente tem, onde ficam os
 * pinos, o que cada fio liga e como o desenho vira montagem (componentes, fileiras e fios). Também faz a volta: a bancada vira desenho editável.
 * Desenho = { v, p: [{ u, id, tipo, cor, k, x, y }], f: [{ u, a, b, m }] }. k: 'F' força, 0..n símbolo de comando, 'B' bloco com o resto dos bornes,
 * 'R.L1' ponto da rede. Ponta do fio: [u da peça, borne] ou { f: u do fio, x, y } quando entra no meio de outro fio. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, { TIPOS } = SIM, G = 10, BL = SIM.DIAG_BL, EL = SIM.DIAG_EL;
  const NOMES = { bob: 'Bobina', bobt: 'Bobina com tempo', na: 'Contato NA', nf: 'Contato NF', lamp: 'Lâmpada', sir: 'Sirene', fus: 'Fusível', dj: 'Polo', fte: 'Entrada da fonte', tra: 'Primário', ele: 'Alimentação', di: 'Entrada', dix: 'Entrada digital', trn: 'Saída a transistor', oss: 'Saída OSSD', elet: 'Eletrodo', res: 'Resistor', ind: 'Indutor', cap: 'Capacitor', volt: 'Voltímetro', cxa: 'Sinal analógico', tx: 'Transmissor de 4 a 20 mA', amp: 'Amperímetro' };
  const REDE = ['L1', 'L2', 'L3', 'N', 'PE'], noDes = (t) => !!TIPOS[t] && !['multi', 'alic', 'osc', 'fasi', 'rede'].includes(t), solto = (q) => q.tipo === 'rede' || q.tipo === 'ref';        // 'ref' = "este fio vai no borne tal", k = 'T.Q1.4'
  const altF = (t) => ({ cfw: 120, ssw: 120, atrafo: 100, rt: 50, medidor: 60 }[t] || (/^motor/.test(t) ? 100 : 60));
  /** símbolos que um tipo oferece: [{ k, nome, pinos }] */
  function simbolos(tipo) {
    if (tipo === 'rede') return REDE.map((t) => ({ k: 'R.' + t, nome: t }));
    const S = [], us = new Set(), B = BL[tipo], L = EL[tipo] || []; if (B) { S.push({ k: 'F', nome: 'Força ' + (/^motor/.test(tipo) ? '' : B[0].join('-')) }); [...B[0], ...B[1]].forEach((p) => us.add(p)); if (/^motor/.test(tipo)) us.add('PE'); }
    L.forEach(([s, a, z], i) => { if (!z) return; S.push({ k: i, nome: `${NOMES[s] || s} ${a}-${z}`, s }); us.add(a); us.add(z); }); if (TIPOS[tipo].term.some((t) => !us.has(t.id))) S.push({ k: 'B', nome: 'Outros bornes' }); return S;
  }
  const sobra = (tipo) => { const us = new Set(); for (const s of simbolos(tipo)) if (s.k !== 'B') pinosDe({ tipo, k: s.k, x: 0, y: 0 }).forEach((p) => us.add(p.t)); return TIPOS[tipo].term.map((t) => t.id).filter((t) => !us.has(t)); };
  /** o que aparece quando a pessoa arrasta o componente para a folha: [k, dx, dy] */
  function kit(tipo, cor) {
    if (tipo === 'bot') return [[cor === 'vermelho' ? 1 : 0, 0, 0]]; if (/^cont/.test(tipo)) return [['F', 0, 0], [0, 140, 30]]; if (tipo === 'rt') return [['F', 0, 0], [0, 140, 30]]; if (tipo === 'emergs' || tipo === 'cabo' || tipo === 'porta') return [[0, 0, 0], [1, 50, 0]];
    const S = simbolos(tipo), R = []; if (BL[tipo]) { R.push(['F', 0, 0]); if (S.some((s) => s.k === 'B') && tipo !== 'cfw') R.push(['B', 180, 0]); if (tipo === 'ssw') R.push([0, 170, 60]); return R; } if (/^(tr|ty|rfase|rtens|nivel)$/.test(tipo)) { const f = S[0]; R.push([f.k, 0, 0]); const c = S.find((s) => s.s === 'na'); if (c && c !== f) R.push([c.k, 70, 0]); if (S.some((s) => s.k === 'B')) R.push(['B', 150, 0]); return R; }
    if (S.some((s) => s.k === 'B')) { if (S.length > 1) R.push([S[0].k, 0, 0]); R.push(['B', S.length > 1 ? 70 : 0, 0]); return R; } if (tipo === 'disj2') return [[0, 0, 0], [1, 50, 0]]; if (tipo === 'torre') return S.map((s, i) => [s.k, i * 50, 0]); return [[S[0].k, 0, 0]];
  }
  /** pinos de uma peça: [{ t borne, x, y, d }] com d = para onde o fio sai: 1 baixo, -1 cima, 2 direita */
  function pinosDe(q) {
    const { tipo, k, x, y } = q; if (tipo === 'ref') return [{ t: 'p', x, y, d: q.cor === 'baixo' ? -1 : 1 }]; if (typeof k === 'string' && k[0] === 'R') { const t = k.slice(2), b = t === 'N' || t === 'PE'; return [{ t, x, y, d: b ? -1 : 1 }]; }
    if (k === 'F') { const B = BL[tipo], h = altF(tipo), P = []; if (tipo === 'atrafo') { B[0].forEach((t, i) => P.push({ t, x: x + i * 40, y, d: -1 })); B[1].forEach((t, i) => P.push({ t, x: x - 10 + Math.floor(i / 2) * 40 + (i % 2) * 20, y: y + h, d: 1 })); return P; } B[0].forEach((t, i) => P.push({ t, x: x + i * 30, y, d: -1 })); B[1].forEach((t, i) => P.push({ t, x: x + i * 30, y: y + h, d: 1 })); if (/^motor/.test(tipo)) P.push({ t: 'PE', x: x + 90, y: y + 50, d: 2 }); return P; }
    if (k === 'B') { const T2 = sobra(tipo), n = Math.ceil(T2.length / 2), c = T2.slice(0, n), b = T2.slice(n); return [...c.map((t, i) => ({ t, x: x + i * 30, y, d: -1 })), ...b.map((t, i) => ({ t, x: x + i * 30, y: y + 60, d: 1 }))]; }
    const e = EL[tipo][k]; return [{ t: e[1], x, y: y - 20, d: -1 }, { t: e[2], x, y: y + 20, d: 1 }];
  }
  /** retângulo ocupado: [x0, y0, x1, y1] */
  function caixaDe(q) { const { tipo, k, x, y } = q; if (tipo === 'ref') return q.cor === 'baixo' ? [x - 22, y - 2, x + 22, y + 24] : [x - 22, y - 24, x + 22, y + 2]; if (typeof k === 'string' && k[0] === 'R') return [x - 14, y - (k === 'R.N' || k === 'R.PE' ? 2 : 24), x + 14, y + (k === 'R.N' || k === 'R.PE' ? 24 : 2)]; if (k === 'F') return [x - 60, y - 4, x + 30 * Math.max(3, BL[tipo][0].length) + (/^motor/.test(tipo) ? 14 : tipo === 'cfw' || tipo === 'ssw' ? 24 : 4), y + altF(tipo) + 4]; if (k === 'B') { const n = Math.ceil(sobra(tipo).length / 2); return [x - 18, y - 4, x + (n - 1) * 30 + 18, y + 64]; } return [x - 28, y - 24, x + 46, y + 24]; }

  // ---------------------------------------------------------------- fios do desenho
  const peca = (D, u) => D.p.find((q) => q.u === u), fio = (D, u) => D.f.find((q) => q.u === u);
  const novoU = (D) => 1 + Math.max(0, ...D.p.map((q) => q.u), ...D.f.map((q) => q.u));
  /** lugar de uma ponta: { x, y, d } (d = 0 quando entra no meio de um fio) */
  function lugar(D, e, vis = 0) { if (Array.isArray(e)) { const q = peca(D, e[0]), p = q && pinosDe(q).find((z) => z.t === e[1]); return p || null; } const f = fio(D, e.f); if (!f || vis > 8) return null; const R = rota(D, f, vis + 1); if (!R) return null; return { ...perto(R, e.x, e.y), d: 0 }; }
  /** ponto do traçado mais perto de (x, y) */
  function perto(R, x, y) { let m = null; for (let i = 0; i + 1 < R.length; i++) { const [x1, y1] = R[i], [x2, y2] = R[i + 1], L = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L)), px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t, d = Math.hypot(px - x, py - y); if (!m || d < m.dist) m = { x: Math.round(px), y: Math.round(py), dist: d, i }; } return m; }
  /** traçado em ângulo reto. m = deslocamento da travessa, que a pessoa pode arrastar */
  function rota(D, f, vis = 0) {
    const a = lugar(D, f.a, vis), b = lugar(D, f.b, vis); if (!a || !b) return null; return rotaEntre(a, b, f.m || 0);
  }
  function rotaEntre(a, b, m = 0) {
    if (!a.d && b.d) return rotaEntre(b, a, m).reverse(); const E = 14, P = [[a.x, a.y]], fim = [b.x, b.y];
    if (!b.d) { if (a.d === 2 || !a.d) { P.push([b.x, a.y]); } else if ((b.y - a.y) * a.d > 6) P.push([a.x, b.y]); else { const y = a.y + a.d * E; P.push([a.x, y], [b.x, y]); } P.push(fim); return limpa(P); }
    if (a.d === 2 || b.d === 2) { if (b.d === 2 && a.d !== 2) return rotaEntre(b, a, m).reverse(); const x = Math.max(a.x + E, b.d === 2 ? b.x + E : b.x) + m; P.push([x, a.y]); if (b.d === 2) P.push([x, b.y]); else if (x !== b.x) { const y = b.y + b.d * E; P.push([x, y], [b.x, y]); } P.push(fim); return limpa(P); }
    const ya = a.y + a.d * E, yb = b.y + b.d * E;
    if (a.d !== b.d && (b.y - a.y) * a.d >= 2 * 8) { const y = Math.round((a.y + b.y) / 2) + m; if (a.x !== b.x || m) P.push([a.x, y], [b.x, y]); P.push(fim); return limpa(P); }
    if (a.d === b.d) { const y = (a.d < 0 ? Math.min(ya, yb) : Math.max(ya, yb)) + m; P.push([a.x, y], [b.x, y], fim); return limpa(P); }
    const x = (Math.abs(a.x - b.x) < 40 ? Math.max(a.x, b.x) + 50 : Math.round((a.x + b.x) / 2)) + m; P.push([a.x, ya], [x, ya], [x, yb], [b.x, yb], fim); return limpa(P);
  }
  const limpa = (P) => P.filter((p, i) => !i || p[0] !== P[i - 1][0] || p[1] !== P[i - 1][1]);
  /** borne de verdade no fim de uma ponta: "K1.13" */
  function borne(D, e, vis = 0) { if (Array.isArray(e)) { const q = peca(D, e[0]); return q ? (q.tipo === 'ref' ? q.k.slice(2) || null : (q.tipo === 'rede' ? 'X1.' : q.id + '.') + e[1]) : null; } const f = fio(D, e.f); return f && vis < 9 ? borne(D, f.a, vis + 1) || borne(D, f.b, vis + 1) : null; }

  // ---------------------------------------------------------------- do desenho para a montagem
  const FILA = { rede: 0, disj: 0, disj1: 0, disj2: 0, dr: 0, fus3: 0, fus1: 0, dmotor: 0, trafo: 0, fonte: 0, atrafo: 3, cfw: 3, ssw: 3, cont: 1, cont2: 1, rt: 1, ka: 1, ka2: 1 }, filaDe = (t) => FILA[t] ?? (TIPOS[t].plano === 'mesa' ? 9 : /^(tr|ty|rfase|rtens|nivel|cpd|cpls|csd)$/.test(t) ? 2 : 4);
  /** componentes do desenho, na ordem em que apareceram */
  const componentes = (D) => { const M = new Map(); for (const q of D.p) if (!solto(q)) { if (!M.has(q.id)) M.set(q.id, { id: q.id, tipo: q.tipo, cor: q.cor || '', st: q.st, pecas: [] }); M.get(q.id).pecas.push(q); } return [...M.values()]; };
  /** { pecas: texto do arranjo, fios: [[a, b]], ajustes, avisos, erros } */
  function montagem(D, tensao = 220) {
    const C = componentes(D), avisos = [], erros = [], fios = [], ja = new Set(), us = new Set(); if (!C.length) erros.push('A folha está vazia. Arraste um componente da lista.');
    for (const f of D.f) { const a = borne(D, f.a), b = borne(D, f.b); if (!a || !b || a === b) continue; const k = [a, b].sort().join('|'); if (ja.has(k)) continue; ja.add(k); fios.push([a, b]); us.add(a); us.add(b); }
    for (const q of D.p) if (q.tipo === 'ref') { const [id, t] = q.k.slice(2).split('.'), c = C.find((z) => z.id === id); if (!c || !TIPOS[c.tipo].term.some((z) => z.id === t)) { for (let i = fios.length - 1; i >= 0; i--) if (fios[i].includes(q.k.slice(2))) fios.splice(i, 1); avisos.push(q.k.length > 2 ? `A referência ${id}:${t} não existe no desenho.` : 'Há uma referência sem borne escolhido.'); } }
    if (C.length && !fios.length) erros.push('Nenhum fio desenhado. Puxe de um pino até o outro.'); if (fios.length && ![...us].some((r) => /^X1\.L/.test(r))) avisos.push('Nenhum fio sai da rede (L1, L2 ou L3): a montagem não vai ter energia.');
    for (const c of C) { if (![...us].some((r) => r.startsWith(c.id + '.'))) avisos.push(`${c.id} está sem nenhum fio.`); if (/^cont|^ka/.test(c.tipo) && [...us].some((r) => r.startsWith(c.id + '.')) && !(us.has(c.id + '.A1') && us.has(c.id + '.A2'))) avisos.push(`${c.id}: a bobina A1-A2 não está ligada, ela não vai fechar.`);
      if (c.tipo === 'motor' && us.has(c.id + '.U1') && !['U2', 'V2', 'W2'].some((t) => us.has(c.id + '.' + t))) { const L = tensao === 380 ? [['W2', 'U2'], ['U2', 'V2']] : [['U1', 'W2'], ['V1', 'U2'], ['W1', 'V2']]; L.forEach(([a, b]) => fios.push([c.id + '.' + a, c.id + '.' + b])); avisos.push(`${c.id}: as pontas U2, V2 e W2 estavam soltas. Fechei em ${tensao === 380 ? 'estrela' : 'triângulo'} para ${tensao} V.`); } if (c.tipo === 'motor' && us.has(c.id + '.U1') && !us.has(c.id + '.PE')) avisos.push(`${c.id}: carcaça sem o fio terra (PE).`); }
    if (tensao === 220 && [...us].includes('X1.N') && C.some((c) => /^(cont2|ka2|lamp|tr|ty)$/.test(c.tipo)) && !C.some((c) => /^(res|ind|cap|inc|medidor|motorm)$/.test(c.tipo))) avisos.push('O comando volta pelo neutro. Com a rede em 220 V isso dá só 127 V na bobina, e ela não fecha. Troque a rede para 380 V na aba Bancada ou ligue o retorno em outra fase.');
    // fileiras: proteção em cima, contatoras, relés, drives, botões e sinais. Quebra a fileira comprida para caber na bancada
    const F = {}; for (const c of C) (F[filaDe(c.tipo)] = F[filaDe(c.tipo)] || []).push(c); const pal = (c) => `${c.id}:${c.tipo}${c.cor ? '.' + c.cor : ''}`, R = [], larg = (l) => l.reduce((s, c) => s + TIPOS[c.tipo].w + 26, 0); let cab = 266, L = ['X1'];
    for (const n of Object.keys(F).map(Number).sort((a, b) => a - b)) { if (n === 9) continue; let l = [], w = 0; if (n === 0) { l = L; w = cab; } const max = Math.max(1700, Math.min(3200, larg(F[n]) / 2 + 200)); for (const c of F[n]) { const q = TIPOS[c.tipo].w + 26; if (w + q > max && l.length) { R.push(l); l = []; w = 0; } l.push(pal(c)); w += q; } if (n === 0) L = null; R.push(l); if (n === 0) cab = 0; }
    if (L) R.unshift(L); if (F[9]) R.push(F[9].map(pal)); const forca = (r) => { const [id, t] = r.split('.'), c = C.find((q) => q.id === id), B = c && BL[c.tipo]; return id === 'X1' || (B && (B[0].includes(t) || B[1].includes(t))); }; fios.sort((p, q) => (forca(p[0]) && forca(p[1]) ? 0 : 1) - (forca(q[0]) && forca(q[1]) ? 0 : 1));
    return { pecas: R.map((l) => l.join(' ')).join(' | '), fios, ajustes: C.filter((c) => c.st).map((c) => [c.id, c.st]), avisos, erros };
  }

  // ---------------------------------------------------------------- da bancada para o desenho
  function deBancada(b) {
    const D = { v: 1, p: [], f: [] }, LAY = SIM.layoutDiagrama(b), r = (v) => Math.round(v / G) * G, xF = 60, FW = LAY.wF ? r(LAY.wF) + 80 : 0; let maxY = 0;
    const põe = (c, k, x, y) => { const q = { u: novoU(D), id: c.id, tipo: c.tipo, cor: c.cor || '', k, x: r(x), y: r(y) }; const n = D.p.filter((z) => z.id === c.id); const base = n[0]; void base; D.p.push(q); maxY = Math.max(maxY, caixaDe(q)[3]); return q; }, livre = () => ({ x: 80 + (D.p.length % 9) * 100, y: maxY + 90 });
    const EY = 1.25; for (const q of LAY.p) { const c = b.comp(q.id); if (!c) continue; if (q.k === 'F') põe(c, 'F', q.x + xF, 80 + q.y * 1.1); else { const i = (EL[c.tipo] || []).findIndex((e) => e[1] === q.pa && e[2] === q.pb || e[1] === q.pb && e[2] === q.pa); if (i >= 0) põe(c, i, FW + 60 + q.x, 70 + q.y * EY); } }
    const falta = []; for (const f of b.fios) for (const s of [f.a, f.b]) { const [id, t] = s.split('.'); if (id === 'X1' || falta.includes(s)) continue; if (!D.p.some((q) => q.id === id && pinosDe(q).some((p) => p.t === t))) falta.push(s); }
    for (const s of falta) { const [id, t] = s.split('.'), c = b.comp(id); if (!noDes(c.tipo) || D.p.some((q) => q.id === id && pinosDe(q).some((p) => p.t === t))) continue; const z = simbolos(c.tipo).find((k) => pinosDe({ tipo: c.tipo, k: k.k, x: 0, y: 0 }).some((p) => p.t === t)); if (z) { const l = livre(); põe(c, z.k, l.x, Math.min(l.y, maxY + 90)); } }
    const ACHA = (s) => { const [id, t] = s.split('.'); const q = D.p.find((z) => z.id === id && pinosDe(z).some((p) => p.t === t)); return q ? [q.u, t] : null; }, rail = {};
    for (const f of b.fios) { let A = f.a, B = f.b; if (B.startsWith('X1.')) [A, B] = [B, A]; const y = ACHA(B); if (!y && !B.startsWith('X1.')) continue; if (A.startsWith('X1.')) { if (B.startsWith('X1.')) continue; const p = lugar(D, y), t = A.slice(3), baixo = t === 'N' || t === 'PE', k = t + p.x, q = rail[k] || { u: novoU(D), id: 'X1', tipo: 'rede', cor: '', k: 'R.' + t, x: p.d === 2 ? p.x + 30 : p.x, y: r(p.d === 2 ? p.y + 60 : baixo ? p.y + (p.d > 0 ? 40 : 60) : p.y - (p.d < 0 ? 40 : 60)) }; if (!rail[k]) { rail[k] = q; D.p.push(q); } D.f.push({ u: novoU(D), a: [q.u, t], b: y, m: 0 }); } else { const x = ACHA(A); if (!x) continue; let de = x, para = y; const p = lugar(D, x), q = lugar(D, y), kx = peca(D, x[0]).k, ky = peca(D, y[0]).k, longe = (kx === 'F') !== (ky === 'F') && peca(D, x[0]).id !== peca(D, y[0]).id;
      if (longe) { const nF = kx === 'F' ? q : p, alvo = kx === 'F' ? A : B, e = kx === 'F' ? y : x, bx = nF.d > 0, k = 'T.' + alvo, chave = k + e.join(); if (!rail[chave]) { let X = nF.x, Y = r(bx ? nF.y + 40 : nF.y - 40); for (let n = 0; n < 9; n++) { const c = caixaDe({ tipo: 'ref', cor: bx ? 'baixo' : '', k, x: X, y: Y }); if (!D.p.some((z) => { const d = caixaDe(z); return c[0] < d[2] && c[2] > d[0] && c[1] < d[3] && c[3] > d[1]; })) break; X += 50; } rail[chave] = { u: novoU(D), id: 'ref', tipo: 'ref', cor: bx ? 'baixo' : '', k, x: X, y: Y }; D.p.push(rail[chave]); } de = [rail[chave].u, 'p']; para = e; } D.f.push({ u: novoU(D), a: de, b: para, m: 0 }); } }
    // travessas que caíram na mesma altura se afastam um pouco, para o desenho ficar legível
    const S2 = [], trechos = (R) => R.slice(1).map((p, i) => [R[i], p]).filter((_, i, z) => i > 0 && i < z.length - 1), cobre = ([a, c], [e, h]) => { const hz = a[1] === c[1], hz2 = e[1] === h[1]; if (hz !== hz2) return false; const [i1, i2] = hz ? [0, 1] : [1, 0]; return Math.abs(a[i2] - e[i2]) < 6 && Math.min(a[i1], c[i1]) < Math.max(e[i1], h[i1]) + 3 && Math.max(a[i1], c[i1]) > Math.min(e[i1], h[i1]) - 3; };
    for (const f of D.f) { let R = null; for (const m of [0, 8, -8, 16, -16, 24, -24, 32, -32]) { f.m = m; R = rota(D, f); if (!R || R.length < 4) { f.m = 0; break; } if (!trechos(R).some((t) => S2.some((z) => z[2] !== borne(D, f.a) && z[2] !== borne(D, f.b) && cobre(t, z)))) break; } if (R) for (const t of trechos(R)) S2.push([...t, borne(D, f.a)]); }
    const st = {}; for (const q of D.p) if (!solto(q)) { const s = b.comp(q.id).st, o = {}; for (const k of ['v', 'aj', 'in', 't', 'modo', 'lim']) if (k in s && typeof s[k] !== 'object') o[k] = s[k]; if (!st[q.id] && Object.keys(o).length) { q.st = st[q.id] = o; } } return D;
  }
  SIM.DES = { solto, G, NOMES, REDE, noDes, altF, simbolos, sobra, kit, pinosDe, caixaDe, peca, fio, novoU, lugar, perto, rota, rotaEntre, borne, componentes, montagem, deBancada };
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
