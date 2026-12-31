/* Laboratório de Acionamentos - aparelhos em 3D, parte 5 (medida real, mm): relés de interface Finder 38.51 e 38.81, de 88,4 x 72,1 x 6,2 mm.
 * A base azul 93.01 é uma só; muda o relé de encaixe. Na bancada ele fica de lado, para a face impressa e o interior ficarem à vista; no painel
 * elétrico vai no trilho, de frente, com os 6,2 mm de largura. Forma, bornes e impressão conferidos na foto do fabricante; a marca é letra comum.
 * O interior (bobina e lâmina, ou LED, sensor e semicondutor) é um desenho didático nas medidas do relé de 28 x 5 x 15 mm. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, base = SIM.criaAparelhos;
  SIM.criaAparelhos = function (T, P3, H) {
    const A = base(T, P3, H), { txt, ctlG } = H, { M, junta, etiqueta, verniz, gCil } = P3, MM = 0.001, PI = Math.PI;
    const escr = (c, s, px, x, y, cor = '#eef4fa', peso = 600, al = 'center') => { c.textAlign = al; txt(c, s, px, x, y, cor, peso); c.textAlign = 'center'; }, tr = { transparent: true, depthWrite: false }, U = (a) => a - 44.2, V0 = -40;
    const cache = {};
    /** contorno [a, v] cortado numa chapa de espessura e, centrada em z */
    const chapa = (n, pts, e, b = 0.35) => cache[n] || (cache[n] = (() => { const s = new T.Shape(); pts.forEach(([a, v], i) => (i ? s.lineTo(U(a), v + V0) : s.moveTo(U(a), v + V0))); s.closePath(); const q = new T.ExtrudeGeometry(s, { depth: e - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 1 }); q.translate(0, 0, -(e - 2 * b) / 2); return q; })());
    const CORPO = [[11, 0], [11, 10], [2.6, 11], [1.6, 12.4], [1.6, 17], [11, 18.6], [11, 20.8], [1, 21.2], [0, 22.4], [0, 37.4], [1, 38.6], [9.5, 38.8], [17.5, 41.4], [17.5, 43.4], [9.4, 43.8], [8.5, 45], [8.5, 56.6], [9.5, 57.7], [16, 57.7], [16, 71.2], [16.8, 72], [24, 72], [24, 55.8], [53.4, 55.8], [53.4, 73.4], [62.4, 73.4], [63, 72.6], [63, 52.3], [69, 52.3], [70, 51.2], [70, 38], [62.5, 36.6], [62.5, 34], [78, 34], [79, 33], [79, 19], [71.5, 17.6], [71.5, 14.6], [87.4, 14.6], [88.4, 13.6], [88.4, 0], [62.4, 0], [62.4, 7.4], [26, 7.4], [26, 0]];
    const CLIPE = [[54, 71], [54, 76.4], [51.6, 77], [49, 80.6], [47.8, 79.8], [49.6, 74.6], [50.6, 73.4], [61.8, 73.4], [62.6, 74.4], [62.6, 81.6], [60.6, 83.4], [58.4, 81.4], [58.4, 77.2], [56.4, 76.4], [56.4, 71]];
    const TRILHO = [[26.7, 7.4], [30.7, 7.4], [30.7, 1], [57.7, 1], [57.7, 7.4], [61.7, 7.4], [61.7, 6.4], [58.7, 6.4], [58.7, 0], [29.7, 0], [29.7, 6.4], [26.7, 6.4]];
    const prata = verniz(0xd9dde0, { metalness: 0.95, roughness: 0.22 }), cobre = verniz(0xb4622a, { metalness: 0.85, roughness: 0.3, clearcoat: 0.3 }), ferro = verniz(0x9aa0a5, { metalness: 0.9, roughness: 0.38 }), nylon = verniz(0xe9e6da, { roughness: 0.5 }), pcb = verniz(0x1e6b3c, { roughness: 0.45, clearcoat: 0.5 }), chip = verniz(0x15171a, { roughness: 0.42 }), estanho = verniz(0xc9ced2, { metalness: 0.9, roughness: 0.3 });
    const X0 = (a, v) => [U(a), v + V0];

    function rele(c) {
      const gr = new T.Group(), s0 = c.st, enc = s0.enc || (c.tipo === 'rie' ? 'ac' : 'emr'), sol = enc !== 'emr', E = SIM.ENCAIXES[enc];
      // materiais só deste relé: ficam translúcidos quando a pessoa pede para ver por dentro
      const AZ = new T.MeshPhysicalMaterial({ color: 0x2f7ccc, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4, transparent: true, opacity: 1 }), PR = new T.MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4, transparent: true, opacity: 1 }), DE = new T.MeshStandardMaterial({ color: 0x0d2743, roughness: 0.8, transparent: true, opacity: 1 });
      const j = junta(), poeJ = (J, w, h, d, m, a, v, z = -d / 2, rz = 0) => J.caixa(w, h, d, m, U(a), v + V0, z, 0, 0, rz);

      // ---- base: corpo, bocas dos fios, parafusos e pé preto do trilho
      j.poe(chapa('corpo', CORPO, 6.2), AZ);
      for (const [a, v] of [[0, 30], [8.5, 50.4], [70, 45.4], [79, 27.4], [88.4, 7.6]]) { const d = a < 40 ? 1 : -1; poeJ(j, 0.5, 5.4, 4.2, DE, a + d * 0.12, v); poeJ(j, 0.7, 3.6, 2.8, M.latao, a + d * 0.2, v); }                                     // entrada do fio, na lateral de cada degrau
      for (const [a, v] of [[4.9, 38.7], [12.6, 57.7], [66.4, 52.3], [74.6, 34], [83.6, 14.6]]) { j.poe(gCil(2.2, 0.5, 20), DE, ...X0(a, v - 0.24), 0, -PI / 2); j.poe(gCil(1.85, 0.6, 18), M.zinco, ...X0(a, v - 0.2), 0, -PI / 2); poeJ(j, 3, 0.3, 0.5, M.fundo, a, v + 0.36); }                         // parafuso no topo do degrau
      for (const [a, v] of [[21.5, 63], [18.4, 62], [11, 33], [22.5, 14], [66, 45], [75.4, 24.6], [83, 8], [57.6, 66], [33, 53.4]]) { poeJ(j, 1.5, 1.5, 6.3, DE, a, v); }                                                                                     // furos do molde
      poeJ(j, 8.4, 8.6, 5.4, M.preto, 6.8, 5.2); poeJ(j, 3, 2, 5.4, M.preto, 3.6, 10.2);
      const gB = j.fecha(); gr.add(gB);
      const f1 = etiqueta(88, 74, (x) => {                                                                                                                                                                                         // impressão branca da lateral
        x.clearRect(-46, -40, 92, 80); const X = U, Y = (v) => 37 - v, li = (...p) => { x.beginPath(); p.forEach(([a, v], i) => (i ? x.lineTo(X(a), Y(v)) : x.moveTo(X(a), Y(v)))); x.stroke(); }, bola = (a, v) => { x.beginPath(); x.arc(X(a), Y(v), 0.62, 0, 7); x.stroke(); }, t = (s, px, a, v, al, p) => escr(x, s, px, X(a), Y(v), '#e8f1fa', p || 500, al || 'center'); x.strokeStyle = '#dbe8f5'; x.lineWidth = 0.22;
        t('finder', 4.4, 41, 50.4, 'center', 800); t('SOQUETE', 1.5, 57, 40.6); t('93.01.7.024', 2.5, 57, 37.8, 'center', 700); t('6 A 250 V~', 1.4, 57, 34.8);
        t('A1', 2.1, 13.6, 50); bola(14, 46.8); li([14.7, 46.8], [22.4, 46.8], [22.4, 37], [20.6, 37]); t('BOBINA', 1.6, 15.4, 34.6); t('A2', 2.1, 5.4, 29.4); bola(5.6, 26.2); li([6.3, 26.2], [13.4, 26.2], [13.4, 16.4], [11.8, 16.4]);
        t('14', 2, 66.4, 45.6); bola(66.4, 42.8); t('NA', 1.5, 66.2, 40.2); li([65.7, 42.8], [60, 42.8], [60, 31.4], [61.6, 31.4]); t('11 (13+)', 1.9, 74, 27.4); bola(74.6, 24.8); t('COM', 1.5, 74.4, 22.2); li([73.9, 24.8], [68.6, 24.8], [68.6, 13], [70.2, 13]); t('12', 2, 83.6, 8.6); bola(83.6, 6); t('NF', 1.5, 83.4, 3.2); li([82.9, 6], [77.6, 6], [77.6, 10.4]);
        // esquema: proteção e LED na base, relé de encaixe em cima
        x.setLineDash([1, 0.7]); x.strokeRect(X(21), Y(27.4), 26.5, 16.4); x.strokeRect(X(30), Y(47), 15.5, 8.4); x.strokeRect(X(30), Y(37.6), 15.5, 7.4); x.setLineDash([]); x.strokeRect(X(23), Y(25.6), 13.6, 9.6); t('PROTEÇÃO', 1.5, 29.8, 22.6); t('E LED', 1.5, 29.8, 19.6); t('A1', 1.4, 19.2, 24.6); t('A2', 1.4, 19.2, 17.4); li([20.6, 24], [23, 24]); li([20.6, 17.6], [23, 17.6]); li([33, 25.6], [33, 30.2]); li([35, 25.6], [35, 30.2]);
        x.strokeRect(X(32.4), Y(44.6), 3.4, 3.4); li([32.4, 41.2], [35.8, 44.6]); li([41, 45.8], [41, 40], [43, 38.6]); li([43.4, 45.8], [43.4, 43]); t('RELÉ', 1.2, 27.4, 43.4); li([33, 35.6], [33, 31.6]); li([32, 34.4], [34, 34.4], [33, 32.8], [32, 34.4]); li([32, 32.8], [34, 32.8]); li([35.4, 34], [37.4, 34]); li([35.4, 32.8], [37.4, 32.8]); li([41, 36.4], [41, 34.8], [42.6, 34.8], [42.6, 32.4], [41, 32.4], [41, 31]); t('SSR', 1.2, 27.4, 34);
        t('14', 1.3, 50, 26); t('11 (13+)', 1.3, 52.4, 21.4); t('12', 1.3, 50, 16.6); li([41, 27.4], [41, 25.6], [48.2, 25.6]); li([43.4, 27.4], [43.4, 21], [48.2, 21]); li([39.4, 27.4], [39.4, 16.2], [48.2, 16.2]);
      }, 0, 0.1, 13, tr); f1.position.set(0, (37 + V0) * MM, 3.14 * MM); gr.add(f1);
      const topo = (s, a, v, w, px, al = 1) => { const m = etiqueta(w, 5.6, (x) => { x.clearRect(-w, -4, 2 * w, 8); x.save(); x.rotate(-PI / 2); escr(x, s, px, 0, 0, '#eef4fa', 700); x.restore(); }, 0, 0.1, 18, tr); m.rotation.x = -PI / 2; m.position.set(U(a) * MM, (v + V0 + 0.42) * MM, 0); void al; gr.add(m); return m; };       // número gravado em cima do degrau: é o que se lê com o relé no trilho
      const tp = [topo('A2', 1.6, 38.4, 2, 1.9), topo('A1', 9.9, 57.4, 2, 1.9), topo('14', 69, 51.9, 1.8, 1.8), topo('11', 78, 33.6, 1.8, 1.8), topo('12', 87.2, 14.2, 1.8, 1.8), topo('24 V⎓', 17.2, 71.7, 2, 1.7)]; void tp;
      const led = new T.MeshPhysicalMaterial({ color: 0x0f3a1f, emissive: 0x2bff62, emissiveIntensity: 0, roughness: 0.15, clearcoat: 1 }), dm = new T.Mesh(new T.SphereGeometry(1.75 * MM, 20, 14), led); dm.scale.y = 1.25; dm.position.set(U(20.6) * MM, (72 + V0) * MM, 0); gr.add(dm);

      // ---- trilhas de latão por dentro da base (aparecem no corte)
      const t1 = junta(), via = (p, z, m) => { for (let i = 0; i < p.length - 1; i++) { const [a, v] = p[i], [b, w] = p[i + 1], L = Math.hypot(b - a, w - v); t1.caixa(L + 0.9, 0.9, 0.7, m, U((a + b) / 2), (v + w) / 2 + V0, z, 0, 0, Math.atan2(w - v, b - a)); } };
      via([[4.9, 37], [4.9, 24], [22, 24], [22, 50], [27.5, 54.5], [27.5, 57]], 1, M.latao); via([[12.6, 56], [12.6, 47], [19, 47], [19, 58], [20.6, 70]], -1.6, M.latao); via([[20.6, 66], [23, 52], [31.5, 52], [31.5, 57]], -1.6, M.latao); via([[66.4, 51], [66.4, 46], [51.4, 46], [51.4, 57]], 1, M.latao); via([[74.6, 32], [74.6, 28], [48, 28], [48, 57]], -0.3, M.latao); if (!sol) via([[83.6, 13], [83.6, 10], [45, 10], [45, 57]], -1.9, M.latao);
      poeJ(t1, 11, 7, 0.8, pcb, 24, 46, -2.4); poeJ(t1, 2.4, 1.1, 0.8, chip, 22, 47, -1.6); poeJ(t1, 1.6, 0.9, 0.8, nylon, 26, 45, -1.6); poeJ(t1, 2, 1.2, 1, chip, 25.6, 47.8, -1.6); const gT = t1.fecha(false); gr.add(gT);                                                                          // plaquinha de proteção e indicação

      // ---- relé de encaixe
      const gRe = new T.Group(); gr.add(gRe); const jr = junta(); jr.poe(chapa('casca', [[24.4, 56.2], [24.4, 73], [53, 73], [53, 56.2]], 5, 0.3), PR); const casca = jr.fecha(); ctlG(casca, c.id, 'rcorte'); gRe.add(casca);
      const f2 = etiqueta(28, 16, (x) => { x.clearRect(-15, -9, 30, 18); const b = '#e9ebec', t = (s, px, a, y, al, p) => escr(x, s, px, a, y, b, p || 500, al || 'left'); t('finder', 3.1, -13, -5.4, 'left', 800); t(E.ref, 2, -13, -2); if (sol) { t('+A1  A2−   24 V⎓', 1.9, -13, 1.4); t(enc === 'dc' ? '13+ 14   6 A 24 V⎓' : '13  14   2 A 240 V~', 1.9, -13, 4.8, 'left', 700); t('SSR', 3, 12.6, -5.2, 'right', 800); } else { t('bobina 24 V⎓', 1.9, -13, 1.4); t('6 A 250 V~', 2.1, -13, 4.8, 'left', 700); t('EMR', 3, 12.6, -5.2, 'right', 800); x.strokeStyle = b; x.lineWidth = 0.3; x.beginPath(); x.moveTo(9, 6.4); x.lineTo(9, 3.8); x.lineTo(7.2, 1.2); x.moveTo(6.6, -0.6); x.lineTo(6.6, 1.4); x.lineTo(8, 1.4); x.moveTo(11, -0.6); x.lineTo(11, 1.6); x.stroke(); } }, 0, 0.1, 18, tr); f2.position.set(U(38.7) * MM, (64.6 + V0) * MM, 2.54 * MM); gRe.add(f2);
      const f3 = etiqueta(27, 4.4, (x) => { x.clearRect(-14, -3, 28, 6); escr(x, sol ? 'SSR' : 'EMR', 1.9, -12, 0.1, '#e9ebec', 700, 'left'); escr(x, E.ref, 2, 12.6, 0.1, '#e9ebec', 500, 'right'); }, 0, 0.1, 18, tr); f3.rotation.x = -PI / 2; f3.position.set(U(38.7) * MM, (73.05 + V0) * MM, 0); gRe.add(f3);
      const jp = junta(); for (const a of sol ? [27.5, 31.5, 48, 51.4] : [27.5, 31.5, 45, 48, 51.4]) poeJ(jp, 0.7, 4.6, 0.5, estanho, a, 54); gRe.add(jp.fecha(false));

      const ji = junta(), gI = new T.Group(); gRe.add(gI); let upI;
      if (!sol) {                                                                                                                                                                                                                  // mecânico: bobina, núcleo, armadura, empurrador e lâmina com contatos de prata
        ji.poe(gCil(1.95, 12.4, 26), cobre, ...X0(26.6, 61.4), 0, 0, PI / 2); for (const a of [26.2, 39]) ji.poe(gCil(2.25, 0.7, 22), nylon, ...X0(a, 61.4), 0, 0, PI / 2); ji.poe(gCil(0.9, 15, 14), ferro, ...X0(25.6, 61.4), 0, 0, PI / 2); poeJ(ji, 1, 9.4, 3.4, ferro, 25.8, 65); poeJ(ji, 15, 1, 3.4, ferro, 32.8, 69.4);
        poeJ(ji, 0.7, 13.6, 2.4, M.latao, 45, 63.6); poeJ(ji, 0.7, 13.6, 2.4, M.latao, 51.4, 63.6); ji.poe(gCil(0.95, 0.8, 16), prata, ...X0(45.3, 69.6), 0, 0, PI / 2); ji.poe(gCil(0.95, 0.8, 16), prata, ...X0(50.3, 69.6), 0, 0, PI / 2); gI.add(ji.fecha(false));
        const am = new T.Group(), q = junta(); q.caixa(0.9, 13.4, 3.2, ferro, 0, -4.4, -1.6); am.add(q.fecha(false)); am.position.set(U(41.5) * MM, (69.4 + V0) * MM, 0); gI.add(am);
        const em = new T.Group(), q2 = junta(); q2.caixa(5.6, 1, 2, nylon, 0, 0, -1); em.add(q2.fecha(false)); em.position.set(U(44.8) * MM, (71 + V0) * MM, 0); gI.add(em);
        const la = new T.Group(), q3 = junta(); q3.caixa(0.5, 12.6, 2.2, M.latao, 0, 6.3, -1.1); q3.poe(gCil(0.95, 0.7, 16), prata, 0.2, 12.2, 0, 0, PI / 2); q3.poe(gCil(0.95, 0.7, 16), prata, -0.9, 12.2, 0, 0, PI / 2); la.add(q3.fecha(false)); la.position.set(U(48) * MM, (57.4 + V0) * MM, 0); gI.add(la);
        const fk = new T.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0, depthWrite: false }), arc = new T.Mesh(new T.SphereGeometry(0.9 * MM, 10, 8), fk); arc.position.set(U(49.8) * MM, (69.6 + V0) * MM, 0); gI.add(arc); let n = 0, ant = null, br = 0;
        upI = (s, q4) => { const alvo = s.solda || s.fechado ? 1 : s.voo ? 0.5 : 0; n += (alvo - n) * 0.55; la.rotation.z = 0.13 - n * 0.25; am.rotation.z = 0.15 * (1 - n); em.position.x = (U(44.8) + n * 1.2) * MM; if (ant !== null && ant !== !!s.fechado && (q4.i || 0) > 0.02) br = Math.min(1, 0.4 + q4.i / 4); ant = !!s.fechado; br *= 0.8; fk.opacity = br; arc.scale.setScalar(0.6 + br); };
      } else {                                                                                                                                                                                                                     // estado sólido: LED, isolamento transparente, sensor de luz e o semicondutor de saída
        poeJ(ji, 27.4, 14.6, 0.8, pcb, 38.7, 64.8, -2.1); for (const [a, v, L, r] of [[29, 59, 6, 0], [30.4, 66, 5, 0], [42.4, 60, 6, 0], [47, 58.6, 8, 0], [49.6, 63, 7, PI / 2]]) poeJ(ji, L, 0.5, 0.1, cobre, a, v, -1.3, r);
        poeJ(ji, 2.2, 2.6, 1.4, chip, 28.6, 69, -1.3); poeJ(ji, 1, 1.9, 1, nylon, 28.4, 62.4, -1.3); poeJ(ji, 0.35, 5.4, 3, estanho, 33, 65, -1.2); poeJ(ji, 0.35, 5.4, 3, estanho, 39.6, 65, -1.2); poeJ(ji, 0.5, 2.6, 2.2, verniz(0x23364a, { roughness: 0.2, clearcoat: 0.8 }), 39.2, 65, -0.8);
        poeJ(ji, 8.4, 9.4, 0.8, estanho, 46.6, 66, -1.3); poeJ(ji, 7.2, 6.8, 2, chip, 46.6, 65.2, -0.6); for (let i = 0; i < 3; i++) poeJ(ji, 0.7, 2.6, 0.4, estanho, 44.4 + i * 2.2, 60.8, -0.6); if (enc === 'ac') { ji.poe(gCil(0.8, 4.4, 14), nylon, ...X0(47.6, 58.8), 0, 0, PI / 2); poeJ(ji, 0.5, 1.7, 1.7, M.zinco, 49.8, 58.8); poeJ(ji, 1.4, 4.2, 2.6, verniz(0xc98f1d, { roughness: 0.4 }), 41.8, 70.2, -1.2); }
        gI.add(ji.fecha(false)); const lz = new T.MeshStandardMaterial({ color: 0x5a1212, emissive: 0xff2a18, emissiveIntensity: 0, roughness: 0.25 }), em = new T.Mesh(new T.SphereGeometry(1.1 * MM, 16, 12), lz); em.position.set(U(33.8) * MM, (65 + V0) * MM, 0.3 * MM); gI.add(em);
        const vi = new T.Mesh(new T.BoxGeometry(6 * MM, 5 * MM, 2.8 * MM), new T.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false })); vi.position.set(U(36.3) * MM, (65 + V0) * MM, 0.3 * MM); gI.add(vi);
        const fx = new T.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), feixe = new T.Mesh(new T.CylinderGeometry(1.7 * MM, 0.6 * MM, 4.6 * MM, 18, 1, true), fx); feixe.rotation.z = -PI / 2; feixe.position.set(U(36.7) * MM, (65 + V0) * MM, 0.3 * MM); gI.add(feixe);
        const cd = new T.MeshBasicMaterial({ color: 0xffa21f, transparent: true, opacity: 0, depthWrite: false }), ch = new T.Mesh(new T.PlaneGeometry(5.2 * MM, 4.6 * MM), cd); ch.position.set(U(46.6) * MM, (65.2 + V0) * MM, 1.48 * MM); gI.add(ch); let n = 0, k = 0, t = 0;
        upI = (s, q4) => { const on = s.fechado || s.solda || s.rev, li = s.fora || SIM.banc && SIM.banc.defeito && SIM.banc.defeito('bob', c.id) ? 0 : s.led || 0; t += 0.05; n += (li - n) * 0.5; k += ((on ? 1 : 0) - k) * 0.4; lz.emissiveIntensity = n * 2.6; fx.opacity = n * (0.34 + 0.08 * Math.sin(t * 6)); cd.color.setHex(s.solda ? 0xff3010 : 0xffa21f); cd.opacity = k * ((q4.i || 0) > 0.005 ? 0.62 : 0.22); };
      }

      // ---- trava preta que segura e expulsa o relé
      const gC = new T.Group(), jc = junta(); jc.poe(chapa('clipe', CLIPE, 5.2, 0.4), M.pretoBr); const cl = jc.fecha(); cl.position.set(-U(60) * MM, -(74 + V0) * MM, 0); gC.add(ctlG(cl, c.id, 'rclip')); gC.position.set(U(60) * MM, (74 + V0) * MM, 0); gr.add(gC);
      let k = 0, e = 0; const foscos = [AZ, PR, DE];
      const upd = (s, q) => { q = q || c; led.emissiveIntensity += ((s.led || 0) * 1.7 - led.emissiveIntensity) * 0.6; led.color.setHex(s.led > 0.4 ? 0x2fae55 : 0x0f3a1f); upI(s, q); e += ((s.fora ? 1 : 0) - e) * 0.25; gRe.position.set(-e * 1.2 * MM, e * 7 * MM, 0); gRe.rotation.z = e * 0.07; gC.rotation.z = -e * 0.62;
        const v = s.corte ? 1 : 0; if (Math.abs(v - k) > 0.004 || k !== upd.k) { k += (v - k) * 0.3; if (Math.abs(v - k) < 0.02) k = v; upd.k = k; for (const m of foscos) { m.opacity = 1 - k * (m === DE ? 1 : m === PR ? 0.86 : 0.83); m.depthWrite = k < 0.5; } f1.material.opacity = f2.material.opacity = 1 - k; f1.visible = f2.visible = k < 0.98; gI.visible = gT.visible = k > 0.02; gB.children.forEach((o) => { if (o.material === AZ || o.material === DE) o.castShadow = k < 0.5; }); } };
      upd.k = -1; gI.visible = gT.visible = false;
      const B = { A1: [12.6, 57.7], A2: [4.9, 38.7], 14: [66.4, 52.3], 11: [74.6, 34], 12: [83.6, 14.6] };
      return { gr, upd, B };
    }
    /** no trilho: a frente é o topo do relé. De lado (bancada, ficha e "ver de perto"): a face impressa olha para a pessoa, com um pedaço de trilho */
    const monta = (c) => { const r = rele(c), gr = new T.Group(); r.gr.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0))); r.gr.position.z = (-V0) * MM; gr.add(r.gr); const J = junta(); P3.trilhoDIN(J, 12); gr.add(J.fecha());
      const b = {}; for (const t in r.B) { const [a, v] = r.B[t]; b[t] = [0, -U(a), v + 0.6, a < 44 ? 1 : -1]; }
      return { gr, w: 6.2, h: 88.4, p: 80, bornes: b, upd: r.upd, lado() { const g2 = new T.Group(), J2 = junta(); r.gr.quaternion.identity(); r.gr.position.set(0, 0, 9 * MM); g2.add(r.gr); J2.poe(chapa('trilho', TRILHO, 17, 0), M.zinco, 0, 0, 8.6); for (const a of [34, 54]) J2.caixa(3, 3, 0.8, M.zinco, U(a), V0 + 2, 0); g2.add(J2.fecha()); return Object.assign(this, { gr: g2, w: 88.4, h: 84, p: 18, deLado: true }); } }; };
    A.ri = monta; A.rie = monta; return A;
  };

  // ---------------------------------------------------------------- serigrafia da placa: o circuito que está dentro do relé
  const placa = (x, c) => {
    const st = (c && c.st) || {}, enc = st.enc || (c && c.tipo === 'rie' ? 'ac' : 'emr'), sol = enc !== 'emr', W = '#1c2530', y1 = 78, t = (s, px, X, Y, cor = '#3a4753', p = 700) => { x.font = `${p} ${px}px Arial, Helvetica, sans-serif`; x.fillStyle = cor; x.textAlign = 'center'; x.fillText(s, X, Y); }, li = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    x.strokeStyle = W; x.lineWidth = 1.2; x.lineJoin = 'round'; x.setLineDash([3, 2.4]); x.strokeStyle = '#8f979d'; x.strokeRect(-68, 35, 140, 32); x.setLineDash([]); x.strokeStyle = W;
    t(sol ? 'ENTRADA 24 V⎓' : 'BOBINA 24 V⎓', 5, -42.5, 30.4, '#c62828'); t(sol ? (enc === 'dc' ? 'SAÍDA 6 A 24 V⎓' : 'SAÍDA 2 A 240 V~') : 'CONTATO 6 A 250 V~', 5, 36, 30.4, '#1e56b0');
    if (sol) {
      li([-56, y1], [-56, 44], [-42.5, 44], [-42.5, 46]); li([-29, y1], [-29, 60], [-42.5, 60], [-42.5, 56]); li([-48, 46], [-37, 46], [-42.5, 55], [-48, 46]); li([-48, 55.6], [-37, 55.6]);
      for (const k of [0, 5]) { li([-33 + 0, 47 + k], [-22, 47 + k]); li([-25, 45 + k], [-22, 47 + k], [-25, 49 + k]); }
      li([34, y1], [34, 62], [26, 62], [26, 57]); li([60, y1], [60, 40], [26, 40], [26, 44]);
      if (enc === 'dc') { li([26, 44], [26, 46], [21, 46]); li([26, 57], [26, 55], [21, 55]); li([20, 44], [20, 57]); li([16, 45], [16, 56]); li([26, 50.5], [21, 50.5]); t('MOSFET', 4.6, 43, 53); }
      else { li([18, 44], [34, 44]); li([18, 57], [34, 57]); li([18, 57], [22, 44.4], [26, 57]); li([26, 44], [30, 56.6], [34, 44]); li([18, 57], [12, 62]); t('TRIAC', 4.6, 47, 53); }
      t('sem NF', 4.4, 8, 74, '#8b949b', 400);
    } else {
      li([-56, y1], [-56, 50], [-51, 50]); li([-29, y1], [-29, 50], [-34, 50]); x.strokeRect(-51, 43, 17, 14); li([-47, 57], [-38, 43]); x.setLineDash([2.4, 2]); li([-34, 47], [26, 47]); x.setLineDash([]);
      li([34, y1], [34, 60], [st.x ? 40 : 26, 42]); li([8, y1], [8, 40], [25, 40], [25, 43.5]); li([60, y1], [60, 40], [43, 40], [43, 43.5]); x.beginPath(); x.arc(34, 60, 1.6, 0, 7); x.fillStyle = W; x.fill();
    }
    x.textAlign = 'center'; t(sol ? 'toque no relé para ver por dentro · puxe a trava para soltar' : 'toque no relé para ver por dentro · puxe a trava para soltar', 4.4, 0, 111, '#59646e', 400);
  };
  Object.assign(SIM.MOD2, { ri: [0, 36, 1.4, placa], rie: [0, 36, 1.4, placa] }); Object.assign(SIM.CURTO2, { ri: 'Relé de interface mecânico', rie: 'Relé de interface estado sólido' }); SIM.SEM_TRACO2.push('ri', 'rie');
})(typeof globalThis !== 'undefined' ? globalThis : this);
