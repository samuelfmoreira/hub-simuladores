// Carroceria em chapa nua (body-in-white) de um SEDÃ de três volumes e quatro portas, nas proporções do VW Jetta GLI (geração 7: 4747 x 1799 x 1455 mm,
// entre-eixos 2681 mm). Desenho próprio a partir das cotas públicas, gerado da MESMA geometria que a física usa (contorno da lateral, vãos das portas,
// caixas de roda e inclinação da lateral vêm do núcleo em /api/geo). Não é o CAD da Volkswagen.
// Sistema local do grupo: x = w (largura, 0 = face externa da lateral do lado do robô), y = u (comprimento, 0 = traseira), z = h (altura sobre a soleira).
// Peças: laterais externa e interna com retorno de flange nos vãos, colunas A/B/C e longarina do teto em seção fechada, teto com vincos e arcos,
// assoalho estampado com túnel, degrau do banco e poço do estepe, travessas, caixas de roda, anteparo do banco traseiro e prateleira (tampão),
// canaletas do vão do porta-malas, painel traseiro, painel corta-fogo, caixa de ar, torres de suspensão, longarinas, painel frontal e travessa do
// para-choque, reforços de dobradiça, furos de alívio e as fileiras de pontos de solda das estações anteriores.
export function criarCarroceria(THREE, G) {
  const car = G.car, W = 2 * car.meia, T = G.tumb, TETO = car.teto, DECK = car.deck;
  const off = (h) => { const d = Math.min(h, TETO) - T.h0; return d <= 0 ? 0 : T.a * d + T.b * d * d; };
  const g = new THREE.Group(); g.position.set(G.xs, -car.u0, G.z0);
  // chapa nua: metal de verdade (metalness 1), com a textura fina da laminação/galvanização no brilho e no relevo. Sem UV de modelagem: mapeamento em caixa.
  const texAco = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, 512, 512); let sd = 41; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 5200; i++) { const v = 150 + rnd() * 105 | 0; x.fillStyle = `rgba(${v},${v},${v},0.22)`; x.fillRect(rnd() * 512, rnd() * 512, 20 + rnd() * 130, 1); }                                  // riscos da laminação
    for (let i = 0; i < 900; i++) { const px = rnd() * 512, py = rnd() * 512, r = 6 + rnd() * 22, v = rnd() > 0.5 ? 235 : 150, g2 = x.createRadialGradient(px, py, 0, px, py, r); g2.addColorStop(0, `rgba(${v},${v},${v},0.20)`); g2.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g2; x.fillRect(px - r, py - r, 2 * r, 2 * r); }   // flor do zinco e manchas de óleo
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })();
  const mk = (cor, rug, extra = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: cor, metalness: 1, roughness: rug, roughnessMap: texAco, bumpMap: texAco, bumpScale: 0.1, envMapIntensity: 1.0, side: THREE.DoubleSide }, extra));
  // painéis externos galvanizados (claros), internos um pouco mais foscos, reforços em aço estampado a quente (cinza-azulado escuro, como numa carroceria de verdade) e assoalho
  const mExt = mk(0xb2b7bc, 0.7), mInt = mk(0x9fa5ab, 0.8), mRef = mk(0x6c737c, 0.85, { envMapIntensity: 0.9 }), mAssoalho = mk(0xa3a9af, 0.85), mFuro = new THREE.MeshBasicMaterial({ color: 0x1a1d20 }), mPonto = new THREE.MeshStandardMaterial({ color: 0x4f565d, metalness: 0.9, roughness: 0.55 });
  const uvCaixa = (ge) => { if (!ge.attributes.normal) ge.computeVertexNormals(); const p = ge.attributes.position, n = ge.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
      if (ax >= ay && ax >= az) { uv[i * 2] = Y / 420; uv[i * 2 + 1] = Z / 420; } else if (ay >= az) { uv[i * 2] = X / 420; uv[i * 2 + 1] = Z / 420; } else { uv[i * 2] = Y / 420; uv[i * 2 + 1] = X / 420; } } ge.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
  const som = (m) => { m.castShadow = true; m.receiveShadow = true; if (m.geometry && !m.isInstancedMesh) uvCaixa(m.geometry); g.add(m); return m; };
  const lw = (s, wn, h) => (s < 0 ? wn + off(h) : W - wn - off(h));               // posição em w de um ponto a "wn" da face externa, do lado s (−1 robô, +1 oposto)

  // ---------------------------------------------------------------- utilidades
  const sinalArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
  function recuar(pol, d) {                    // polígono deslocado "d" para dentro
    const n = pol.length, sg = sinalArea(pol) > 0 ? 1 : -1, o = [];
    for (let i = 0; i < n; i++) {
      const a = pol[(i + n - 1) % n], p = pol[i], b = pol[(i + 1) % n];
      let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1; e1 = [e1[0] / l1, e1[1] / l1]; e2 = [e2[0] / l2, e2[1] / l2];
      const n1 = [-e1[1] * sg, e1[0] * sg], n2 = [-e2[1] * sg, e2[0] * sg]; let bx = n1[0] + n2[0], by = n1[1] + n2[1]; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
      const k = d / Math.max(0.35, bx * n1[0] + by * n1[1]); o.push([p[0] + bx * k, p[1] + by * k]);
    }
    return o;
  }
  function forma(contorno, furos) { const sh = new THREE.Shape(); contorno.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); for (const f of furos) { const h = new THREE.Path(); f.forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); sh.holes.push(h); } return sh; }
  /** chapa da lateral: extrusão do perfil (u, h) assentada em w com a inclinação da lateral */
  function chapaPerfil(sh, w0, esp, chanfro, s, m) {
    const e = new THREE.ExtrudeGeometry(sh, { depth: esp, bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 2 }), p = e.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), h = p.getY(i); a[i * 3] = lw(s, w0 + chanfro + p.getZ(i), h); a[i * 3 + 1] = u; a[i * 3 + 2] = h; }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(a, 3)); ge.computeVertexNormals(); e.dispose(); return som(new THREE.Mesh(ge, m));
  }
  /** fita entre duas profundidades ao longo de um polígono (retorno de flange dos vãos e bordas) */
  function fita(pol, wa, wb, s, m, fechado = true) {
    const pos = [], n = pol.length, fim = fechado ? n : n - 1;
    for (let i = 0; i < fim; i++) { const p = pol[i], q = pol[(i + 1) % n]; const A = [lw(s, wa, p[1]), p[0], p[1]], B = [lw(s, wb, p[1]), p[0], p[1]], C = [lw(s, wa, q[1]), q[0], q[1]], D = [lw(s, wb, q[1]), q[0], q[1]]; pos.push(...A, ...B, ...C, ...C, ...B, ...D); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.computeVertexNormals(); return som(new THREE.Mesh(ge, m));
  }
  /** superfície em grade: fn(s, t) -> [w, u, h] */
  function grade(fn, ns, nt, m) {
    const pos = [], idx = [];
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) pos.push(...fn(i / ns, j / nt));
    for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + nt + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setIndex(idx); ge.computeVertexNormals(); return som(new THREE.Mesh(ge, m));
  }
  const cx = (w0, w1, u0, u1, h0, h1, m) => { const o = som(new THREE.Mesh(new THREE.BoxGeometry(Math.abs(w1 - w0), Math.abs(u1 - u0), Math.abs(h1 - h0)), m)); o.position.set((w0 + w1) / 2, (u0 + u1) / 2, (h0 + h1) / 2); return o; };
  /** seção fechada (coluna, longarina) ao longo de um trecho no plano (u, h), do lado s, a "wn" da face externa */
  function secao(s, a, b, largura, fundo, wn, m) {
    const du = b[0] - a[0], dh = b[1] - a[1], L = Math.hypot(du, dh), hm = (a[1] + b[1]) / 2, o = som(new THREE.Mesh(new THREE.BoxGeometry(fundo, L, largura), m));
    o.position.set(lw(s, wn + fundo / 2, hm), (a[0] + b[0]) / 2, hm); o.rotation.x = Math.atan2(dh, du); o.rotation.y = -s * Math.atan((off(b[1]) - off(a[1])) / (Math.abs(dh) || 1e9)) * (dh >= 0 ? 1 : -1) * Math.cos(o.rotation.x) * 0; return o;
  }
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // discos (furos de alívio, pontos de solda) em lote
  const lote = { furo: [], ponto: [] };
  const disco = (tipo, w, u, h, n, r) => lote[tipo].push({ w, u, h, n, r });
  function fecharLotes() {
    const base = new THREE.CircleGeometry(1, 14), M = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    for (const [tipo, m] of [['furo', mFuro], ['ponto', mPonto]]) { const L = lote[tipo]; if (!L.length) continue; const im = new THREE.InstancedMesh(base, m, L.length);
      L.forEach((d, i) => { const n = new THREE.Vector3(...d.n).normalize(); q.setFromUnitVectors(z, n); M.compose(new THREE.Vector3(d.w + n.x * 0.9, d.u + n.y * 0.9, d.h + n.z * 0.9), q, new THREE.Vector3(d.r, d.r, 1)); im.setMatrixAt(i, M); }); im.frustumCulled = false; g.add(im); }
  }
  /** pontos de solda a cada "passo" ao longo de uma poligonal */
  function pontosAoLongo(pol, passo, fn, fechado = true) {
    let resto = passo / 2; const n = pol.length, fim = fechado ? n : n - 1;
    for (let i = 0; i < fim; i++) { const p = pol[i], q = pol[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let d = resto; while (d < L) { fn(p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L); d += passo; } resto = d - L; }
  }

  // ---------------------------------------------------------------- laterais (body side) dos dois lados
  const vaos = Object.values(G.vaos), vaosInt = vaos.map((v) => recuar(v, 30));
  const shExt = forma(G.contorno, vaos), shInt = forma(recuar(G.contorno, 6), vaosInt);
  for (const s of [-1, 1]) {
    chapaPerfil(shExt, 0, 8, 5, s, mExt);                               // painel externo (0 a 18 mm)
    chapaPerfil(shInt, 44, 5, 3, s, mInt);                              // painel interno (44 a 55 mm), com o vão 30 mm menor: é o flange onde vai a borracha da porta
    for (const v of vaos) fita(v, 12, 46, s, mInt);                     // retorno do vão: fecha a seção entre o painel externo e o interno
    fita(G.contorno, 12, 50, s, mInt);                                  // borda de fora da lateral
    // pontos de solda das estações anteriores: no flange dos vãos das portas, no pé da soleira e em volta do vidro lateral
    for (const v of vaos) pontosAoLongo(recuar(v, 15), 52, (u, h) => disco('ponto', lw(s, 44, h), u, h, [s, 0, 0], 4.6));
    // seções fechadas por dentro: longarina do teto, colunas A, B e C, coluna da dobradiça e caixa da soleira
    secao(s, [1500, 1218], [2900, 1218], 56, 70, 55, mRef);
    secao(s, [2310, 150], [2310, 640], 100, 60, 55, mRef); secao(s, [2310, 640], [2310, 1190], 60, 60, 55, mRef);
    secao(s, [800, 925], [1430, 1200], 110, 55, 55, mRef); secao(s, [2965, 1150], [3350, 835], 66, 55, 55, mRef); secao(s, [3300, 150], [3300, 770], 110, 70, 55, mRef);
    cx(lw(s, 55, 70), lw(s, 150, 70), 1420, 3320, 4, 132, mRef);
    cx(lw(s, 18, 0), lw(s, 26, 0), 1420, 3275, -24, 2, mInt); pontosAoLongo([[1440, -12], [3260, -12]], 55, (u, h) => disco('ponto', lw(s, 17, 0), u, h, [s, 0, 0], 4.4), false);   // flange da soleira (onde o grampo aperta)
    // furos de alívio da coluna B e da longarina do teto, reforços e pinos das dobradiças, batente da fechadura
    for (const h of [330, 520]) disco('furo', lw(s, 56, h), 2310, h, [s, 0, 0], 22);
    for (const u of [1650, 1950, 2500, 2760]) disco('furo', lw(s, 56, 1218), u, 1218, [s, 0, 0], 14);
    for (const [u, hs] of [[2325, [330, 760]], [3290, [330, 700]]]) for (const h of hs) { cx(lw(s, 20, h), lw(s, 26, h), u - 34, u + 34, h - 48, h + 48, mRef); for (const dh of [-26, 26]) disco('furo', lw(s, 19, h), u, h + dh, [s, 0, 0], 7); }
    for (const u of [2272, 1422]) { cx(lw(s, 20, 580), lw(s, 26, 580), u - 16, u + 16, 540, 620, mRef); disco('furo', lw(s, 19, 580), u, 580, [s, 0, 0], 9); }
    // vinco de caráter da lateral (linha das maçanetas), do para-lama traseiro até a coluna da dobradiça, interrompido nos vãos das portas
    for (const [ua, ub] of [[60, 1385]]) { const pos = []; const hv = (u) => 742 + 48 * (1 - u / 3330); for (let u = ua; u < ub; u += 20) { const u2 = Math.min(ub, u + 20), ha = hv(u), hb = hv(u2);
        const P = (uu, hh, d) => [lw(s, -d, hh), uu, hh]; pos.push(...P(u, ha - 14, 0), ...P(u2, hb - 14, 0), ...P(u, ha, 5), ...P(u, ha, 5), ...P(u2, hb - 14, 0), ...P(u2, hb, 5), ...P(u, ha, 5), ...P(u2, hb, 5), ...P(u, ha + 9, 0), ...P(u, ha + 9, 0), ...P(u2, hb, 5), ...P(u2, hb + 9, 0)); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.computeVertexNormals(); som(new THREE.Mesh(ge, mExt)); }
    // aba da caixa de roda traseira (borda dobrada), caixa de roda interna e parede interna do porta-malas
    { const r = G.rodas[0], pts = []; for (let a = 10; a <= 170; a += 5) pts.push([r.c[0] + r.r * Math.cos(a * Math.PI / 180), r.c[1] + r.r * Math.sin(a * Math.PI / 180)]); fita(pts, 2, 36, s, mExt, false);
      grade((ss, tt) => { const a = (8 + 164 * ss) * Math.PI / 180, wn = 36 + 270 * tt; return [lw(s, wn, 0), r.c[0] + (r.r + 4) * Math.cos(a), r.c[1] + (r.r + 4) * Math.sin(a)]; }, 22, 3, mInt);
      grade((ss, tt) => { const a = (8 + 164 * ss) * Math.PI / 180, rr = (r.r + 4) * (1 - tt * 0.999); return [lw(s, 306, 0), r.c[0] + rr * Math.cos(a), r.c[1] + rr * Math.sin(a)]; }, 22, 2, mInt);
      grade((ss, tt) => { const u = 50 + 640 * ss, h = 250 + 610 * tt; return [lw(s, 60 + 10 * Math.sin(Math.PI * ss * 3) * Math.sin(Math.PI * tt), 0), u, h]; }, 18, 8, mInt);
      for (const [u, h] of [[200, 560], [420, 620]]) disco('furo', lw(s, 62, 0), u, h, [-s, 0, 0], 34); }
    // canaleta de água do vão do porta-malas (onde assenta a borracha da tampa) e dobradiça da tampa
    cx(lw(s, 60, DECK), lw(s, 170, DECK), 70, 700, DECK - 42, DECK - 8, mRef); cx(lw(s, 160, DECK), lw(s, 172, DECK), 70, 700, DECK - 42, DECK + 6, mInt);
    pontosAoLongo([[100, 0], [680, 0]], 58, (u) => disco('ponto', lw(s, 115, DECK), u, DECK - 7.5, [0, 0, 1], 4.4), false);
    cx(lw(s, 100, DECK), lw(s, 150, DECK), 600, 690, DECK - 8, DECK + 26, mRef); disco('furo', lw(s, 125, DECK), 645, DECK + 27, [0, 0, 1], 9);
  }
  // bocal de abastecimento (só do lado oposto ao robô)
  disco('furo', lw(1, -1, 720), 870, 720, [1, 0, 0], 78); cx(lw(1, 0, 720), lw(1, 40, 720), 820, 920, 670, 770, mRef);

  // ---------------------------------------------------------------- teto: painel com vincos longitudinais, arcos e travessas (do vidro traseiro ao para-brisa)
  const topoPts = G.contorno.filter((p) => p[1] >= 1205 && p[0] > 1200 && p[0] < 2990).sort((a, b) => a[0] - b[0]);
  const topo = (u) => { for (let i = 0; i < topoPts.length - 1; i++) if (u <= topoPts[i + 1][0]) { const a = topoPts[i], b = topoPts[i + 1]; return a[1] + (b[1] - a[1]) * Math.max(0, (u - a[0]) / (b[0] - a[0] || 1)); } return topoPts[topoPts.length - 1][1]; };
  const uT0 = topoPts[0][0], uT1 = topoPts[topoPts.length - 1][0], uV0 = uT0 + 260, uV1 = uT1 - 300;
  grade((ss, tt) => { const u = uT0 + (uT1 - uT0) * ss, ht = topo(u), w0 = off(ht) + 6, w = w0 + (W - 2 * w0) * tt, d = Math.min(w - w0, W - w0 - w), abaula = 24 * smooth((d - 130) / 420);
    let vinco = 0; if (u > uV0 && u < uV1) for (const f of [0.26, 0.38, 0.5, 0.62, 0.74]) { const x = (tt - f) * (W - 2 * w0) / 34; if (Math.abs(x) < 1) vinco -= 6 * (0.5 + 0.5 * Math.cos(Math.PI * x)) * smooth((u - uV0) / 90) * smooth((uV1 - u) / 90); }
    const canal = d > 52 && d < 96 ? -5 * Math.sin(Math.PI * (d - 52) / 44) : 0;                         // canaleta do teto (onde vai o friso), ao lado da junta com a lateral
    return [w, u, ht + abaula + vinco + canal - 0.6]; }, 60, 96, mExt);
  for (const u of [1560, 1940, 2320, 2680]) { const ht = topo(u), w0 = off(ht) + 60; cx(w0, W - w0, u - 34, u + 34, ht - 34, ht - 12, mRef); for (let k = 1; k < 8; k++) disco('furo', w0 + (W - 2 * w0) * k / 8, u, ht - 35, [0, 0, -1], 15); }
  for (const u of [uT0 + 40, uT1 - 50]) { const ht = topo(u), w0 = off(ht) + 50; cx(w0, W - w0, u - 45, u + 45, ht - 52, ht - 8, mRef); for (let k = 1; k < 10; k++) disco('ponto', w0 + (W - 2 * w0) * k / 10, u + (u < 2000 ? -30 : 30), ht - 7.5, [0, 0, 1], 4.4); }
  // pontos de solda da junta do teto (fora do trecho que esta estação solda com o cordão C3)
  for (const s of [-1, 1]) pontosAoLongo([[uT0 + 60, 0], [uT1 - 60, 0]], 60, (u) => { if (s < 0 && u > 1600 && u < 2000) return; const ht = topo(u); disco('ponto', lw(s, 74, ht), u, ht - 4.5, [0, 0, 1], 4.4); }, false);

  // ---------------------------------------------------------------- assoalho estampado: túnel, nervuras, degrau do banco traseiro, assoalho do porta-malas e poço do estepe
  const piso = (u, w) => {
    let h = u < 900 ? 245 : u < 1000 ? 245 + 65 * smooth((u - 900) / 100) : u < 1460 ? 310 : u < 1570 ? 310 - 252 * smooth((u - 1460) / 110) : u < 3290 ? 58 : 58 + 290 * smooth((u - 3290) / 130);
    const c = w - W / 2, tun = 150 * smooth((u - 1600) / 200) * Math.exp(-(c * c) / (125 * 125)); h = Math.max(h, 58 + tun);
    if (u > 1660 && u < 3220 && Math.abs(c) > 230 && Math.abs(c) < W / 2 - 190) h += 5 * Math.sin(2 * Math.PI * c / 150) * smooth((u - 1660) / 80) * smooth((3220 - u) / 80);
    if (u < 880) { const r = Math.hypot(u - 470, c); h -= 125 * smooth((330 - r) / 60); if (r > 330 && Math.abs(c) < W / 2 - 260 && u > 120) h += 4 * Math.sin(2 * Math.PI * c / 120) * smooth((r - 330) / 60); }
    if (u > 1040 && u < 1420 && Math.abs(c) > 120 && Math.abs(c) < W / 2 - 330) h += 4 * Math.sin(2 * Math.PI * u / 95);          // nervuras sob o banco traseiro (onde fica o tanque)
    return h; };
  grade((ss, tt) => { const u = 40 + 3390 * ss, w = 118 + (W - 236) * tt; return [w, u, piso(u, w)]; }, 120, 64, mAssoalho);
  for (const u of [2050, 2680]) for (const s of [-1, 1]) { const wa = W / 2 + s * 150, wb = W / 2 + s * (W / 2 - 150); cx(wa, wb, u - 45, u + 45, 58, 118, mRef); for (let k = 1; k < 4; k++) disco('furo', wa + (wb - wa) * k / 4, u, 119, [0, 0, 1], 13); }   // travessas dos bancos
  cx(130, W - 130, 1440, 1500, 60, 310, mRef); cx(130, W - 130, 40, 100, 130, 300, mRef); cx(140, W - 140, 930, 1000, 250, 308, mRef);
  for (const s of [-1, 1]) { cx(W / 2 + s * 380, W / 2 + s * 470, 60, 1540, 135, 243, mRef); cx(W / 2 + s * 380, W / 2 + s * 470, 1540, 3340, -20, 56, mRef); for (const u of [1750, 2250, 2750, 3150]) disco('furo', W / 2 + s * 425, u, -21, [0, 0, -1], 14); }   // longarinas
  for (const [u, c] of [[1800, 300], [2400, 300], [3050, 300], [760, 520], [180, 520]]) for (const s of [-1, 1]) disco('furo', W / 2 + s * c, u, piso(u, W / 2 + s * c) + 0.5, [0, 0, 1], 17);     // bujões de drenagem

  // ---------------------------------------------------------------- anteparo do banco traseiro e prateleira traseira (tampão): o que separa o habitáculo do porta-malas no sedã
  cx(140, W - 140, 1000, 1022, 308, 372, mRef); cx(140, W - 140, 992, 1022, DECK - 70, DECK - 14, mRef); for (const s of [-1, 1]) cx(W / 2 + s * (W / 2 - 140), W / 2 + s * (W / 2 - 250), 1000, 1022, 372, DECK - 70, mRef);
  cx(W / 2 - 36, W / 2 + 36, 1000, 1022, 372, DECK - 70, mRef); for (const h of [470, 600, 730]) disco('furo', W / 2, 999, h, [0, -1, 0], 20);
  for (const s of [-1, 1]) { const b = som(new THREE.Mesh(new THREE.BoxGeometry(40, 18, 640), mRef)); b.position.set(W / 2 + s * 360, 1011, (372 + DECK - 70) / 2); b.rotation.y = s * 0.62; }                 // diagonais do anteparo
  grade((ss, tt) => { const u = 705 + 300 * ss, w = 150 + (W - 300) * tt, c = w - W / 2; return [w, u, DECK - 14 - 8 * ss + 5 * Math.sin(Math.PI * ss) * (Math.abs(c) < 300 ? 1 : 0.2)]; }, 10, 30, mInt);
  for (const s of [-1, 1]) { disco('furo', W / 2 + s * 420, 860, DECK - 15, [0, 0, 1], 82); disco('furo', W / 2 + s * 180, 800, DECK - 12, [0, 0, 1], 22); } disco('furo', W / 2, 900, DECK - 14, [0, 0, 1], 30);
  cx(150, W - 150, 690, 740, DECK - 30, DECK + 12, mRef); for (let k = 1; k < 12; k++) disco('ponto', 150 + (W - 300) * k / 12, 715, DECK + 13, [0, 0, 1], 4.4);                                           // travessa inferior do vidro traseiro

  // ---------------------------------------------------------------- frente: corta-fogo, caixa de ar, torres de suspensão, longarinas, painel frontal e travessa do para-choque
  const UF = G.rodas[1].c[0], FW = 3410, FR = UF + 610;                                                // centro da roda dianteira, plano do corta-fogo e plano do painel frontal
  grade((ss, tt) => { const w = 118 + (W - 236) * ss, h = 345 + 430 * tt, c = w - W / 2; return [w, FW + 22 * Math.sin(Math.PI * tt) + 14 * Math.exp(-(c * c) / (300 * 300)) * Math.sin(Math.PI * tt), h]; }, 40, 12, mInt);
  cx(118, W - 118, FW - 5, FW + 125, 760, 792, mRef); cx(118, W - 118, FW + 110, FW + 130, 690, 792, mInt); disco('furo', W / 2 - 370, FW - 1, 600, [0, -1, 0], 62); disco('furo', W / 2 - 370, FW + 27, 600, [0, 1, 0], 62); disco('furo', W / 2 + 330, FW + 27, 520, [0, 1, 0], 30); for (let k = 0; k < 9; k++) disco('furo', 260 + (W - 520) * k / 8, FW + 60, 793, [0, 0, 1], 16);
  for (const s of [-1, 1]) {
    const r = G.rodas[1], wc = W / 2 + s * 560;
    grade((ss, tt) => { const a = (4 + 172 * ss) * Math.PI / 180, wn = 150 + 250 * tt; return [s < 0 ? wn : W - wn, r.c[0] + (r.r + 10) * Math.cos(a), r.c[1] + (r.r + 10) * Math.sin(a)]; }, 22, 3, mInt);         // caixa de roda dianteira
    const tor = som(new THREE.Mesh(new THREE.CylinderGeometry(92, 128, 300, 22, 1, true), mRef)); tor.rotation.x = Math.PI / 2; tor.position.set(wc, UF, 560); const tp = som(new THREE.Mesh(new THREE.RingGeometry(34, 94, 22), mRef)); tp.position.set(wc, UF, 710);
    for (let k = 0; k < 3; k++) disco('furo', wc + 62 * Math.cos(k * 2.094 + 0.5), UF + 62 * Math.sin(k * 2.094 + 0.5), 711, [0, 0, 1], 8);
    cx(s < 0 ? 118 : W - 118, s < 0 ? 132 : W - 132, 3330, FR, 400, 700, mInt); cx(s < 0 ? 100 : W - 100, s < 0 ? 190 : W - 190, 3330, FR + 10, 690, 760, mRef);                                                       // avental e longarina superior
    for (let k = 0; k < 14; k++) disco('ponto', s < 0 ? 145 : W - 145, 3400 + k * 68, 761, [0, 0, 1], 4.4);
    cx(W / 2 + s * 380, W / 2 + s * 470, FW - 15, FR + 50, 300, 420, mRef); for (const u of [UF - 130, UF + 60, UF + 250, UF + 440]) cx(W / 2 + s * 376, W / 2 + s * 474, u - 5, u + 5, 296, 424, mRef); cx(W / 2 + s * 390, W / 2 + s * 460, FR + 50, FR + 150, 310, 410, mInt);   // longarina inferior com gatilhos de deformação e crash box
    cx(W / 2 + s * 420, W / 2 + s * 470, FR + 10, FR + 50, 250, 740, mRef); cx(W / 2 + s * 470, W / 2 + s * 790, FR + 20, FR + 40, 480, 720, mInt); disco('furo', W / 2 + s * 630, FR + 41, 600, [0, 1, 0], 85); disco('furo', W / 2 + s * 630, FR + 19, 600, [0, -1, 0], 85);   // montante do painel frontal e alojamento do farol
  }
  cx(W / 2 - 470, W / 2 + 470, FR + 10, FR + 60, 700, 745, mRef); cx(W / 2 - 470, W / 2 + 470, FR + 10, FR + 60, 240, 290, mRef); cx(W / 2 - 22, W / 2 + 22, FR + 20, FR + 48, 290, 700, mRef);
  for (let k = 0; k < 7; k++) disco('furo', W / 2 - 390 + 130 * k, FR + 35, 746, [0, 0, 1], 11);
  for (const d of [150, 100]) grade((ss, tt) => { const c = -640 + 1280 * ss; return [W / 2 + c, FR + d - 40 + 75 * (1 - (c / 640) * (c / 640)), 300 + 120 * tt]; }, 16, 1, mRef);                                 // travessa do para-choque (curva)

  // ---------------------------------------------------------------- traseira: painel traseiro com os alojamentos das lanternas, soleira do porta-malas e travessa
  grade((ss, tt) => { const w = 120 + (W - 240) * ss, h = 250 + 400 * tt; return [w, 26 + 10 * Math.sin(Math.PI * tt), h]; }, 30, 8, mExt);
  cx(150, W - 150, 20, 90, 640, 690, mRef); for (let k = 0; k < 11; k++) disco('ponto', 240 + (W - 480) * k / 10, 22, 665, [0, -1, 0], 4.4); disco('furo', W / 2, 21, 668, [0, -1, 0], 14);
  for (const s of [-1, 1]) { cx(W / 2 + s * (W / 2 - 120), W / 2 + s * (W / 2 - 330), 22, 40, 650, DECK - 10, mExt); cx(W / 2 + s * (W / 2 - 150), W / 2 + s * (W / 2 - 310), 34, 80, 690, DECK - 40, mInt);
    disco('furo', W / 2 + s * (W / 2 - 225), 21, 770, [0, -1, 0], 46); for (const dh of [-70, 70]) disco('furo', W / 2 + s * (W / 2 - 225), 21, 770 + dh, [0, -1, 0], 7);
    disco('furo', W / 2 + s * 430, 24, 430, [0, -1, 0], 30); }

  fecharLotes();
  return g;
}
