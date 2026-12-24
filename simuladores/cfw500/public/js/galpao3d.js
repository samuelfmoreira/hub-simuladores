// Galpão industrial moderno para as cenas 3D (metros, Y para cima): piso epóxi, parede de painel termoisolante com embasamento,
// colunas e vigas de aço, janelas altas, luminárias LED, tubovia, eletrocalha, sinalização de segurança, porta-paletes.
// simples: true usa material leve (sem reflexo do ambiente) no galpão: é o que vai para o óculos, para o celular desenhar rápido.
// Não depende de arquivo de imagem: tudo é desenhado na hora. A mesma peça serve à tela do PC e ao óculos.
export function criarGalpao(THREE, { mergeGeometries, aniso = 8, simples = false } = {}) {
  const g3 = () => new THREE.Group();
  // ------------------------------------------------------------- texturas
  const sorteio = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  function tex(w, h, desenha, { rep, cor = true } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenha(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = aniso; if (cor) t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  // piso epóxi autonivelante: cor uniforme, granulado muito fino e leve desgaste (a tela vale 5 × 5 m)
  const epoxi = (cor, rep, semente = 5, junta = true) => tex(1024, 1024, (c, W) => {
    const r = sorteio(semente); c.fillStyle = cor; c.fillRect(0, 0, W, W);
    const im = c.getImageData(0, 0, W, W), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * 7; d[i] += v; d[i + 1] += v; d[i + 2] += v; } c.putImageData(im, 0, 0);
    for (let k = 0; k < 18; k++) { const x = r() * W, y = r() * W, q = 120 + r() * 260, e = r() < 0.5; for (const [dx, dy] of [[0, 0], [W, 0], [-W, 0], [0, W], [0, -W]]) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); g.addColorStop(0, e ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } }
    c.lineWidth = 1; for (let k = 0; k < 22; k++) { c.strokeStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; const x = r() * W, y = r() * W, a = r() * 6.28, l = 20 + r() * 110; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    if (junta) { c.strokeStyle = 'rgba(20,24,28,0.55)'; c.lineWidth = 3; c.strokeRect(0, 0, W, W); }
  }, { rep });
  // rugosidade do epóxi: quase espelhado, com áreas mais foscas pelo uso
  const epoxiRug = (rep) => tex(512, 512, (c, W) => { const r = sorteio(77); c.fillStyle = '#5a5a5a'; c.fillRect(0, 0, W, W); for (let k = 0; k < 46; k++) { const x = r() * W, y = r() * W, q = 30 + r() * 120; for (const [dx, dy] of [[0, 0], [W, 0], [-W, 0], [0, W], [0, -W]]) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q), v = r() < 0.6 ? 150 : 50; g.addColorStop(0, `rgba(${v},${v},${v},0.28)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(0, 0, W, W); } } }, { rep, cor: false });
  // painel termoisolante com microfrisos horizontais e junta a cada 1 m (a tela vale 1 × 1 m; painel deitado)
  const painelTex = (cor, rep) => tex(256, 256, (c, W) => {
    c.fillStyle = cor; c.fillRect(0, 0, W, W);
    for (let y = 0; y < W; y += 32) { c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(0, y, W, 3); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, y + 3, W, 2); }
    c.fillStyle = 'rgba(20,26,30,0.55)'; c.fillRect(0, 0, W, 5); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(0, 5, W, 2);
  }, { rep });
  const telhaTex = (cor, rep) => tex(128, 32, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#0004'); g.addColorStop(0.12, '#0002'); g.addColorStop(0.2, '#fff5'); g.addColorStop(0.7, '#fff3'); g.addColorStop(0.85, '#0003'); g.addColorStop(1, '#0004'); c.fillStyle = cor; c.fillRect(0, 0, W, H); c.fillStyle = g; c.fillRect(0, 0, W, H); }, { rep });
  const zebraTex = (rep) => tex(128, 32, (c, W, H) => { c.fillStyle = '#f2b705'; c.fillRect(0, 0, W, H); c.fillStyle = '#16191b'; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 64, H); c.lineTo(i * 64 + 32, 0); c.lineTo(i * 64 + 64, 0); c.lineTo(i * 64 + 32, H); c.fill(); } }, { rep });

  // ------------------------------------------------------------- materiais
  const guardados = new Map();                                        // material igual é o mesmo material: as peças se juntam em menos malhas
  function std(cor, o = {}) {
    const k = o.map || o.roughnessMap ? null : `${new THREE.Color(cor).getHexString()}|${JSON.stringify(o)}`; if (k && guardados.has(k)) return guardados.get(k);
    let m;
    if (simples) { const c = new THREE.Color(cor); m = new THREE.MeshLambertMaterial({ color: c, map: o.map || null, side: o.side ?? THREE.FrontSide, emissive: o.map ? 0xffffff : c, emissiveMap: o.map || null, emissiveIntensity: 0.27 }); }
    else m = new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.2 }, o));
    if (k) guardados.set(k, m); return m;
  }
  const M = {
    aco: std(0x39424b, { roughness: 0.48, metalness: 0.45 }), acoAzul: std(0x17457f, { roughness: 0.42, metalness: 0.35 }), galv: std(0xb4babe, { roughness: 0.42, metalness: 0.85 }),
    amarelo: std(0xf0b400, { roughness: 0.45, metalness: 0.1 }), preto: std(0x181b1e, { roughness: 0.6 }), branco: std(0xeef1f2, { roughness: 0.5, metalness: 0.05 }), vermelho: std(0xc3231b, { roughness: 0.35, metalness: 0.1 }),
    caixilho: std(0x2b3238, { roughness: 0.4, metalness: 0.5 }), vidroLuz: new THREE.MeshBasicMaterial({ color: 0xe4f0fa }), led: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    laranja: std(0xe2611b, { roughness: 0.45, metalness: 0.2 }), madeira: std(0xc49a66, { roughness: 0.9, metalness: 0 }), papelao: std(0xb98f5e, { roughness: 0.92, metalness: 0 }), plastAzul: std(0x1f5fb0, { roughness: 0.5, metalness: 0 }), plastCinza: std(0x7f8a92, { roughness: 0.55, metalness: 0 }),
  };
  const cx = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
  const cil = (r, h, m, x = 0, y = 0, z = 0, eixo = 'y', seg = 20, r2 = r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), m); if (eixo === 'x') o.rotation.z = Math.PI / 2; if (eixo === 'z') o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
  const plano = (w, h, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; return o; };

  /** junta as peças de mesmo material (poucas malhas = cena leve) */
  function fundir(grupo, { sombra = false, recebe = true } = {}) {
    grupo.updateMatrixWorld(true); const inv = grupo.matrixWorld.clone().invert(), porMat = new Map(), soltas = [];
    grupo.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; let q = o.geometry.clone(); if (q.index) q = q.toNonIndexed(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (!porMat.has(o.material)) porMat.set(o.material, []); porMat.get(o.material).push(q); soltas.push(o); });
    soltas.forEach((o) => o.removeFromParent());
    for (const [m, gs] of porMat) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.castShadow = sombra && !m.isMeshBasicMaterial; o.receiveShadow = recebe; grupo.add(o); }
    return grupo;
  }

  // ------------------------------------------------------------- piso e pinturas de piso
  function piso(x0, x1, z0, z1, cor = '#6d777e', passo = 5) {
    const w = x1 - x0, d = z1 - z0, rep = [w / passo, d / passo];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), simples ? std(0xffffff, { map: epoxi(cor, rep) }) : new THREE.MeshStandardMaterial({ map: epoxi(cor, rep), roughnessMap: epoxiRug(rep), roughness: 0.95, metalness: 0.0, envMapIntensity: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; return m;
  }
  function pintura(x0, x1, z0, z1, cor, y = 0.002, rug = 0.42) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), typeof cor === 'object' ? cor : std(cor, { roughness: rug, metalness: 0, envMapIntensity: 0.55 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; return m;
  }
  /** moldura pintada no piso: 'zebra' (amarelo e preto) ou uma cor */
  function moldura(x0, x1, z0, z1, larg = 0.08, cor = 'zebra', y = 0.004) {
    const g = g3(), w = x1 - x0, d = z1 - z0;
    const faixa = (a, b, horizontal) => { const c = horizontal ? w : d; const m = cor === 'zebra' ? std(0xffffff, { map: zebraTex([c / 0.32, 1]), roughness: 0.75, metalness: 0, envMapIntensity: 0.35 }) : std(cor, { roughness: 0.75, metalness: 0, envMapIntensity: 0.35 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(c, larg), m); p.rotation.set(-Math.PI / 2, 0, horizontal ? 0 : Math.PI / 2); p.position.set(a, y, b); p.receiveShadow = true; g.add(p); };
    faixa((x0 + x1) / 2, z0 + larg / 2, true); faixa((x0 + x1) / 2, z1 - larg / 2, true); faixa(x0 + larg / 2, (z0 + z1) / 2, false); faixa(x1 - larg / 2, (z0 + z1) / 2, false); return g;
  }
  let pedMat = null;
  /** corredor de pedestres: faixa verde com bordas brancas e o boneco pintado */
  function corredor(x0, x1, z0, z1, y = 0.002) {
    const g = g3(); g.add(pintura(x0, x1, z0, z1, 0x2c7a4b, y, 0.45)); for (const z of [z0, z1]) g.add(pintura(x0, x1, z - 0.05, z + 0.05, 0xf1f3f0, y + 0.002, 0.5));
    const mPed = pedMat = pedMat || new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, map: tex(256, 256, (c) => { c.fillStyle = '#f4f6f3'; c.beginPath(); c.arc(128, 40, 22, 0, 7); c.fill(); c.lineCap = 'round'; c.strokeStyle = '#f4f6f3'; c.lineWidth = 26; c.beginPath(); c.moveTo(128, 82); c.lineTo(122, 150); c.stroke(); c.lineWidth = 17; c.beginPath(); c.moveTo(124, 88); c.lineTo(88, 126); c.moveTo(130, 88); c.lineTo(166, 120); c.moveTo(120, 152); c.lineTo(86, 226); c.moveTo(126, 152); c.lineTo(160, 184); c.lineTo(168, 228); c.stroke(); }) });
    for (let x = x0 + 3; x < x1 - 1; x += 6) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), mPed); p.rotation.x = -Math.PI / 2; p.position.set(x, y + 0.003, (z0 + z1) / 2); p.receiveShadow = true; g.add(p); }
    return g;
  }

  // ------------------------------------------------------------- fechamento
  let ceuMat = null; const paineis = {}; const painelMat = (cor) => paineis[cor] = paineis[cor] || std(0xffffff, { map: painelTex(cor, [1, 1]), roughness: 0.5, metalness: 0.12 });
  /** parede com embasamento de concreto pintado, painel termoisolante, faixa colorida e janela alta corrida. Corre em X de x0 a x1, com a face em z=0 olhando para +Z */
  function parede(x0, x1, h, { base = 1.1, corBase = 0x4b555d, cor = '#e6eaec', corFaixa = 0x17457f, janela = null, faixa = true, vaos = [] } = {}) {
    const g = g3(), w = x1 - x0, xm = (x0 + x1) / 2;
    const trechos = (y0, y1, fazer) => { let a = x0; const v = vaos.filter((q) => q.h > y0).sort((p, q) => p.x0 - q.x0); for (const q of v) { if (q.x0 > a) fazer(a, q.x0, y0, y1); if (q.h < y1) fazer(q.x0, q.x1, q.h, y1); a = q.x1; } if (a < x1) fazer(a, x1, y0, y1); };
    const mBase = std(corBase, { roughness: 0.8, metalness: 0 });
    trechos(0, base, (a, b, y0, y1) => g.add(cx(b - a, y1 - y0, 0.26, mBase, (a + b) / 2, (y0 + y1) / 2, -0.1)));
    const mp = painelMat(cor); const pain = (a, b, y0, y1) => { if (y1 - y0 < 0.01) return; const o = cx(b - a, y1 - y0, 0.2, mp, (a + b) / 2, (y0 + y1) / 2, -0.1), uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (b - a), uv.getY(i) * (y1 - y0)); g.add(o); };
    if (janela) { trechos(base, janela.y0, pain); trechos(janela.y1, h, pain); } else trechos(base, h, pain);
    trechos(base - 0.02, base + 0.02, (a, b) => g.add(cx(b - a, 0.03, 0.05, M.galv, (a + b) / 2, base + 0.01, 0.03)));
    if (faixa) trechos(base + 0.35, base + 0.6, (a, b, y0, y1) => { if (y1 <= base + 0.601) g.add(cx(b - a, 0.25, 0.01, std(corFaixa, { roughness: 0.45, metalness: 0.15 }), (a + b) / 2, base + 0.475, 0.003)); });
    if (janela) {
      const { y0, y1 } = janela, hj = y1 - y0;
      const ceu = ceuMat = ceuMat || new THREE.MeshBasicMaterial({ map: tex(16, 256, (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#b9d9f2'); q.addColorStop(0.7, '#e6f1f8'); q.addColorStop(1, '#f3f6f6'); c.fillStyle = q; c.fillRect(0, 0, W, H); }) });
      g.add(plano(w, hj, ceu, xm, (y0 + y1) / 2, -0.1));
      for (const y of [y0, y1]) g.add(cx(w, 0.06, 0.22, M.caixilho, xm, y, -0.08));
      for (let x = x0; x <= x1 + 0.01; x += w / Math.round(w / 1.4)) g.add(cx(0.05, hj, 0.1, M.caixilho, x, (y0 + y1) / 2, -0.05));
    }
    return g;
  }
  let zebraCol = null;
  /** coluna de aço perfil H, com chapa de base, chumbadores e proteção contra impacto */
  function coluna(h, { lado = 0.26, mat = M.aco, protecao = true } = {}) {
    const g = g3(); g.add(cx(lado, h, 0.018, mat, 0, h / 2, lado / 2), cx(lado, h, 0.018, mat, 0, h / 2, -lado / 2), cx(0.012, h, lado, mat, 0, h / 2, 0));
    g.add(cx(lado + 0.16, 0.025, lado + 0.16, mat, 0, 0.0125, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cil(0.014, 0.05, M.galv, a * (lado / 2 + 0.045), 0.045, b * (lado / 2 + 0.045), 'y', 6));
    if (protecao) { const m = zebraCol = zebraCol || std(0xffffff, { roughness: 0.65, metalness: 0, map: tex(64, 64, (c, W) => { c.fillStyle = '#f2b705'; c.fillRect(0, 0, W, W); c.strokeStyle = '#16191b'; c.lineWidth = 23; for (const k of [-64, 0, 64]) { c.beginPath(); c.moveTo(k - 20, W + 20); c.lineTo(k + W + 20, -20); c.stroke(); } }, { rep: [1.2, 4] }) }); for (const [w, d, x, z] of [[lado + 0.03, 0.02, 0, lado / 2 + 0.02], [0.02, lado + 0.05, lado / 2 + 0.01, 0], [0.02, lado + 0.05, -lado / 2 - 0.01, 0]]) g.add(cx(w, 1.0, d, m, x, 0.55, z)); }
    return g;
  }
  /** viga I que corre em X ('x') ou em Z ('z') */
  function vigaI(comp, alt = 0.4, eixo = 'z', mat = M.aco) { const g = g3(), a = 0.2; g.add(cx(a, 0.02, comp, mat, 0, alt / 2, 0), cx(a, 0.02, comp, mat, 0, -alt / 2, 0), cx(0.014, alt, comp, mat)); if (eixo === 'x') g.rotation.y = Math.PI / 2; return g; }
  /** cobertura: telha clara com faixas translúcidas, vigas, terças e luminárias LED */
  function cobertura(x0, x1, z0, z1, h, { porticos = [], luzes = [], yLuz = h - 0.9 } = {}) {
    const g = g3(), w = x1 - x0, d = z1 - z0, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: telhaTex('#cfd5d8', [w / 0.3, 1]), roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide, emissive: 0xaab4ba, emissiveIntensity: 0.22 })); t.rotation.x = Math.PI / 2; t.position.set(xm, h + 0.36, zm); g.add(t);
    for (const x of porticos) { const v = vigaI(d, 0.4); v.position.set(x, h - 0.04, zm); g.add(v); }
    for (let z = z0 + 0.6; z < z1; z += 1.7) g.add(cx(w, 0.14, 0.06, M.galv, xm, h + 0.27, z));
    for (let k = 0; k < porticos.length - 1; k++) { const zl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, d * 0.8), M.vidroLuz); zl.rotation.x = Math.PI / 2; zl.position.set((porticos[k] + porticos[k + 1]) / 2, h + 0.352, zm); g.add(zl); }
    for (const [x, z] of luzes) g.add(luminaria(x, yLuz, z, h - yLuz));
    return g;
  }
  /** luminária LED industrial (tipo UFO) pendurada por corrente */
  function luminaria(x, y, z, cabo = 0.8) { const g = g3(); g.add(cil(0.17, 0.05, M.preto, 0, 0.02, 0, 'y', 28), cil(0.1, 0.08, M.preto, 0, 0.08, 0, 'y', 20, 0.075), cil(0.15, 0.006, M.led, 0, -0.008, 0, 'y', 28), cil(0.006, cabo, M.galv, 0, cabo / 2 + 0.1, 0, 'y', 6)); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, f = cx(0.05, 0.03, 0.004, M.preto, Math.cos(a) * 0.13, 0.06, Math.sin(a) * 0.13); f.rotation.y = -a; g.add(f); } g.position.set(x, y, z); return g; }

  // ------------------------------------------------------------- utilidades de parede
  /** tubovia presa à parede: cores pela NBR 6493 (verde água, azul ar comprimido, vermelho incêndio), com setas e mãos-francesas */
  function tubovia(x0, x1, y, z, { tubos = [[0.045, 0x1e8a4c, 'ÁGUA'], [0.03, 0x1c5fae, 'AR COMPRIMIDO'], [0.055, 0xb9241c, 'INCÊNDIO']], calha = true, passo = 2.75 } = {}) {
    const g = g3(), w = x1 - x0, xm = (x0 + x1) / 2; let zz = 0.18;
    tubos.forEach(([r, cor, nome], i) => {
      const m = std(cor, { roughness: 0.38, metalness: 0.25 }); g.add(cil(r, w, m, xm, y + r + 0.03, z + zz, 'x', 20));
      const et = tex(384, 64, (c, W, H) => { c.fillStyle = '#f4f5f2'; c.fillRect(0, 0, W, H); c.fillStyle = `#${cor.toString(16).padStart(6, '0')}`; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${nome}  ►`, W / 2, H / 2 + 2); }), mEt = std(0xffffff, { map: et, roughness: 0.6 });
      for (let x = x0 + 1.2 + i * 0.5; x < x1; x += 5.5) { g.add(plano(0.42, 0.07 * Math.min(1, r / 0.04), mEt, x, y + r + 0.03, z + zz + r + 0.003)); }
      for (let x = x0 + passo; x < x1; x += passo * 2) g.add(cil(r + 0.022, 0.03, m, x + 0.4 + i * 0.1, y + r + 0.03, z + zz, 'x', 20));
      zz += r * 2 + 0.1;
    });
    if (calha) { const yc = y + 0.32; g.add(cx(w, 0.008, 0.3, M.galv, xm, yc, z + 0.22), cx(w, 0.08, 0.006, M.galv, xm, yc + 0.04, z + 0.37), cx(w, 0.08, 0.006, M.galv, xm, yc + 0.04, z + 0.07)); [0x1b1d1f, 0x2b2f33, 0x8a4b16].forEach((c, i) => g.add(cil(0.014, w, std(c, { roughness: 0.8, metalness: 0 }), xm, yc + 0.02, z + 0.14 + i * 0.05, 'x', 8))); }
    for (let x = x0 + passo / 2; x < x1; x += passo) { g.add(cx(0.05, 0.05, zz + 0.06, M.galv, x, y, z + zz / 2 + 0.02)); const d = cx(0.035, 0.035, zz * 1.15, M.galv, x, y - 0.17, z + zz / 2 - 0.05); d.rotation.x = -0.72; g.add(d); if (calha) g.add(cx(0.05, 0.04, 0.4, M.galv, x, y + 0.3, z + 0.2), cx(0.04, 0.34, 0.04, M.galv, x, y + 0.16, z + 0.03)); }
    return g;
  }
  /** placa de sinalização: tipo 'obrig' (azul), 'aviso' (amarelo), 'saida' (verde), 'incendio' (vermelho) */
  function placa(tipo, linhas, w = 0.4, h = 0.28) {
    const C = { obrig: ['#0f57a5', '#fff'], aviso: ['#f7c600', '#14181b'], saida: ['#0f8a43', '#fff'], incendio: ['#c5221b', '#fff'], nome: ['#12355f', '#fff'], branca: ['#f5f6f4', '#1a2126'] }[tipo];
    const H = 256, W = Math.round(H * w / h);
    const t = tex(W, H, (c) => { c.fillStyle = C[0]; c.fillRect(0, 0, W, H); c.strokeStyle = C[1]; c.lineWidth = 5; c.strokeRect(9, 9, W - 18, H - 18); c.fillStyle = C[1]; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = linhas.length; linhas.forEach((l, i) => { let s = Math.min(92, (H - 50) / n * 0.82) * (i === 0 ? 1 : 0.8); c.font = `bold ${s}px Arial`; const m = c.measureText(l).width; if (m > W - 50) { s *= (W - 50) / m; c.font = `bold ${s}px Arial`; } c.fillText(l, W / 2, 25 + (H - 50) * (i + 0.5) / n + 3); }); });
    const g = g3(); g.add(cx(w, h, 0.008, M.branco, 0, 0, 0.004), plano(w, h, new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.05 }), 0, 0, 0.0095)); return g;
  }
  /** extintor na parede, com a placa e o quadrado vermelho no piso */
  function extintor() {
    const g = g3(); const corpo = cil(0.075, 0.42, M.vermelho, 0, 1.0, 0.11, 'y', 24); g.add(corpo); const o = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.vermelho); o.position.set(0, 1.21, 0.11); g.add(o);
    g.add(cil(0.02, 0.06, M.galv, 0, 1.305, 0.11), cx(0.03, 0.02, 0.13, M.preto, 0, 1.345, 0.14), cx(0.03, 0.012, 0.13, M.preto, 0, 1.375, 0.14)); const man = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 8, 20, Math.PI * 0.9), M.preto); man.position.set(0.08, 1.17, 0.11); man.rotation.z = -Math.PI / 2; g.add(man);
    const rot = plano(0.1, 0.16, new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(128, 200, (c, W, H) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#c5221b'; c.fillRect(0, 0, W, 44); c.fillStyle = '#fff'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('PÓ ABC', W / 2, 33); c.fillStyle = '#222'; c.font = 'bold 60px Arial'; c.fillText('6 kg', W / 2, 120); }) }), 0, 1.0, 0.187); g.add(rot);
    const p = placa('incendio', ['EXTINTOR', 'PÓ ABC'], 0.3, 0.2); p.position.set(0, 1.85, 0.01); g.add(p); g.add(cx(0.04, 0.05, 0.05, M.galv, 0, 1.18, 0.02));
    g.add(pintura(-0.45, 0.45, 0.05, 0.95, 0xb9241c, 0.003), moldura(-0.45, 0.45, 0.05, 0.95, 0.08, 0xf2c200, 0.005)); return g;
  }
  /** porta corta-fogo de saída, com barra antipânico e placa luminosa */
  function portaSaida() {
    const g = g3(); g.add(cx(1.1, 2.2, 0.05, M.caixilho, 0, 1.1, 0.02), cx(0.98, 2.1, 0.05, std(0x8d979e, { roughness: 0.45, metalness: 0.35 }), 0, 1.06, 0.04), cx(0.8, 0.045, 0.05, M.vermelho, 0, 1.0, 0.1), cx(0.06, 0.12, 0.05, M.preto, -0.4, 1.0, 0.085), cx(0.06, 0.12, 0.05, M.preto, 0.4, 1.0, 0.085), cx(0.22, 0.5, 0.012, std(0x9fc4dc, { roughness: 0.1, metalness: 0.3 }), 0.2, 1.62, 0.066));
    const t = tex(400, 140, (c, W, H) => { c.fillStyle = '#0f9a49'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 84px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAÍDA', W / 2, H / 2 + 5); }); g.add(cx(0.52, 0.2, 0.05, M.preto, 0, 2.42, 0.04), plano(0.48, 0.17, new THREE.MeshBasicMaterial({ map: t }), 0, 2.42, 0.067)); return g;
  }
  /** monovia com talha elétrica: viga I no alto, carro, corpo da talha, corrente e gancho */
  function talha(comp, { cap = '500 kg', recuo = 0, queda = 1.0 } = {}) {
    const g = g3(), mv = std(0xf0b400, { roughness: 0.42, metalness: 0.2 }); const v = vigaI(comp, 0.22, 'z', mv); g.add(v);
    const c = g3(); c.position.z = recuo; for (const a of [-1, 1]) { c.add(cx(0.012, 0.2, 0.22, M.aco, a * 0.12, -0.1, 0)); for (const b of [-1, 1]) c.add(cil(0.035, 0.03, M.galv, a * 0.09, -0.075, b * 0.07, 'x')); }
    c.add(cx(0.26, 0.02, 0.1, M.aco, 0, -0.2, 0), cil(0.1, 0.34, std(0x1c5fae, { roughness: 0.4, metalness: 0.25 }), 0, -0.34, 0, 'x', 28), cil(0.105, 0.05, M.preto, 0.18, -0.34, 0, 'x', 28), cx(0.16, 0.2, 0.17, M.aco, -0.06, -0.34, 0.03));
    c.add(plano(0.2, 0.07, new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(256, 90, (k, W, H) => { k.fillStyle = '#f5f5f0'; k.fillRect(0, 0, W, H); k.fillStyle = '#111'; k.font = 'bold 62px Arial'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(cap, W / 2, H / 2 + 3); }) }), 0.03, -0.33, 0.117));
    c.add(cil(0.006, queda, M.galv, 0.02, -0.44 - queda / 2, 0, 'y', 6), cil(0.03, 0.09, M.amarelo, 0.02, -0.48 - queda, 0)); const gn = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 18, Math.PI * 1.45), M.galv); gn.position.set(0.02, -0.575 - queda, 0); gn.rotation.z = Math.PI * 0.8; c.add(gn);
    c.add(cil(0.007, 1.9, M.preto, -0.12, -1.35, 0.06, 'y', 6), cx(0.05, 0.16, 0.04, M.amarelo, -0.12, -2.35, 0.06)); g.add(c); return g;
  }
  /** guarda-corpo tubular amarelo seguindo pontos [x, z] à altura y */
  function guardaCorpo(pts, y, { fechado = false, alt = 1.1 } = {}) {
    const g = g3(), P = fechado ? [...pts, pts[0]] : pts;
    for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], c = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(c / 1.1)); const s = g3(); s.position.set(a[0], y, a[1]); s.rotation.y = ang; for (const [yy, r] of [[alt, 0.021], [alt * 0.52, 0.015]]) s.add(cil(r, c, M.amarelo, 0, yy, c / 2, 'z', 12)); s.add(cx(0.006, 0.12, c, M.amarelo, 0, 0.07, c / 2)); for (let k = 0; k < n + (i === P.length - 2 && !fechado ? 1 : 0); k++) s.add(cil(0.021, alt, M.amarelo, 0, alt / 2, k * c / n, 'y', 12), cx(0.09, 0.01, 0.09, M.amarelo, 0, 0.005, k * c / n)); g.add(s); }
    return g;
  }
  /** porta-paletes: montantes azuis, longarinas laranja, paletes com cargas variadas. Corre em X a partir da origem */
  function portaPaletes(modulos = 3, niveis = 3, { vao = 2.7, prof = 1.0, altNivel = 1.65, semente = 3 } = {}) {
    const g = g3(), r = sorteio(semente), H = niveis * altNivel + 0.4;
    for (let i = 0; i <= modulos; i++) { const x = i * vao; for (const z of [0, prof]) { g.add(cx(0.09, H, 0.07, M.acoAzul, x, H / 2, z), cx(0.13, 0.015, 0.12, M.acoAzul, x, 0.008, z)); } for (let y = 0.3; y < H - 0.5; y += 0.8) { const d = cx(0.03, 0.03, Math.hypot(prof, 0.8), M.acoAzul, x, y + 0.4, prof / 2); d.rotation.x = (Math.round(y / 0.8) % 2 ? 1 : -1) * Math.atan2(0.8, prof); g.add(d); } g.add(cx(0.14, 0.42, 0.05, M.amarelo, x, 0.24, prof + 0.08)); }
    const filme = std(0xcdd6da, { roughness: 0.25, metalness: 0.05, transparent: false });
    for (let i = 0; i < modulos; i++) for (let n = 0; n < niveis; n++) {
      const y = n * altNivel; if (n) for (const z of [0.01, prof - 0.01]) g.add(cx(vao - 0.09, 0.12, 0.05, M.laranja, (i + 0.5) * vao, y - 0.06, z));
      for (const k of [0, 1]) { if (r() < 0.1) continue; const x = i * vao + 0.72 + k * 1.27, yb = y + 0.002; for (const dz of [0.08, 0.5, 0.92]) g.add(cx(1.1, 0.09, 0.1, M.madeira, x, yb + 0.05, dz * prof)); g.add(cx(1.12, 0.03, prof * 0.98, M.madeira, x, yb + 0.115, prof / 2)); const yc = yb + 0.13, t = r();
        if (t < 0.5) { const nh = 2 + Math.floor(r() * 2), hc = 0.36; for (let a = 0; a < nh; a++) for (let b = 0; b < 3; b++) g.add(cx(0.345, hc - 0.012, prof * 0.9, M.papelao, x - 0.36 + b * 0.36, yc + hc * (a + 0.5), prof / 2)); }
        else if (t < 0.8) { const m = r() < 0.5 ? M.plastAzul : M.plastCinza, nh = 3 + Math.floor(r() * 2); for (let a = 0; a < nh; a++) for (const b of [-0.28, 0.28]) { g.add(cx(0.53, 0.2, prof * 0.86, m, x + b, yc + 0.24 * a + 0.1, prof / 2), cx(0.56, 0.035, prof * 0.9, m, x + b, yc + 0.24 * a + 0.21, prof / 2)); } }
        else g.add(cx(1.04, 0.95, prof * 0.88, filme, x, yc + 0.475, prof / 2)); }
    }
    return g;
  }
  const telas = {};
  /** cerca de proteção de máquina: postes amarelos com sapata e tela preta. Corre em X a partir da origem */
  function cerca(comp, { alt = 1.9, modulo = 1.4 } = {}) {
    const g = g3(), n = Math.max(1, Math.round(comp / modulo)), p = comp / n; const kT = p.toFixed(3), tela = telas[kT] ? telas[kT].map : tex(256, 256, (c, W) => { c.clearRect(0, 0, W, W); c.strokeStyle = '#1a1d20'; c.lineWidth = 7; for (let i = 0; i <= 4; i++) { const a = i * W / 4; c.beginPath(); c.moveTo(a, 0); c.lineTo(a, W); c.moveTo(0, a); c.lineTo(W, a); c.stroke(); } }, { rep: [p / 0.16, (alt - 0.25) / 0.16] });
    const mt = telas[kT] = telas[kT] || new THREE.MeshStandardMaterial({ map: tela, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6 });
    for (let i = 0; i <= n; i++) g.add(cx(0.06, alt, 0.06, M.amarelo, i * p, alt / 2, 0), cx(0.16, 0.012, 0.16, M.amarelo, i * p, 0.006, 0));
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * p; g.add(plano(p - 0.08, alt - 0.25, mt, x, 0.2 + (alt - 0.25) / 2, 0)); for (const y of [0.2, alt - 0.05]) g.add(cx(p - 0.07, 0.025, 0.025, M.preto, x, y, 0)); for (const a of [-1, 1]) g.add(cx(0.025, alt - 0.25, 0.025, M.preto, x + a * (p / 2 - 0.045), 0.2 + (alt - 0.25) / 2, 0)); }
    return g;
  }
  /** ambiente de reflexos: galpão escurecido com fileiras de LED e janelas claras (dá brilho de verdade ao inox e ao epóxi) */
  function ambiente(renderer, { forca = 1 } = {}) {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); const b = (cor, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(k * forca), side: THREE.DoubleSide });
    const sala = new THREE.Mesh(new THREE.BoxGeometry(24, 8, 16), [b('#aeb8bf', 0.75), b('#aeb8bf', 0.75), b('#c4ccd1', 0.8), b('#565f66', 0.55), b('#b6bfc5', 0.8), b('#a9b3ba', 0.7)]); sala.position.y = 2.6; s.add(sala);
    for (const x of [-8, -4, 0, 4, 8]) for (const z of [-4.5, 0, 4.5]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.4), b('#ffffff', 9)); l.rotation.x = Math.PI / 2; l.position.set(x, 6.3, z); s.add(l); }
    for (const z of [-7.9, 7.9]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.2), b('#dcecfa', 3.2)); j.position.set(0, 5, z); s.add(j); }
    const t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
  }
  return { M, std, cx, cil, plano, tex, fundir, piso, pintura, moldura, corredor, parede, coluna, vigaI, cobertura, luminaria, tubovia, placa, extintor, portaSaida, talha, guardaCorpo, portaPaletes, cerca, ambiente, zebraTex, epoxi };
}
