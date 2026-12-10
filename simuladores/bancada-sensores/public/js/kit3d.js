// Kit de modelagem 3D da bancada: texturas feitas em canvas, materiais, peças básicas (perfil de alumínio, caixa de
// cantos arredondados, tubo, torneado) e os modelos dos sensores em escala real. É usado pela cena da bancada e pela
// janela "Sensor em detalhe", cada uma com o seu próprio kit (cada renderizador tem os seus materiais). Os sensores ficam em sensores3d.js.
import * as THREE from 'three';
import { criarSensores } from './sensores3d.js';

export const CORES_LED = { laranja: 0xff8a1e, verde: 0x35d04a, amarelo: 0xffd21e, vermelho: 0xff3b30, azul: 0x2f8bff };

export function criarKit(raiz) {
  // ---------------------------------------------------------------- texturas
  function textura(desenha, w = 256, h = 256, rep = null) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; desenha(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  let semente = 7; const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };   // ruído sempre igual
  const ruido = (g, W, H, n, a, claro = 255) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${claro},${claro},${claro},${rnd() * a})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); } };
  const escovado = (cor, rep) => textura((g, W, H) => { g.fillStyle = cor; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const v = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.05})`; g.fillRect(0, rnd() * H, W, 1); } }, 64, 256, rep);
  const tex = {
    piso: textura((g, W, H) => { g.fillStyle = '#aeb3ae'; g.fillRect(0, 0, W, H); ruido(g, W, H, 9000, 0.10); ruido(g, W, H, 9000, 0.10, 40); }, 512, 512, [10, 10]),
    correia: textura((g, W, H) => { g.fillStyle = '#1f4a30'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.05)'; for (let i = -H; i < W; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); g.beginPath(); g.moveTo(i + H, 0); g.lineTo(i, H); g.stroke(); } ruido(g, W, H, 1500, 0.06); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 3, H); }, 256, 64, [10, 1]),
    papelao: textura((g, W, H) => { g.fillStyle = '#b48d5c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { const c = rnd() > 0.5; g.fillStyle = `rgba(${c ? 90 : 230},${c ? 60 : 200},${c ? 20 : 140},${rnd() * 0.10})`; g.fillRect(rnd() * W, rnd() * H, 30 + rnd() * 60, 1); } g.fillStyle = 'rgba(232,214,170,.92)'; g.fillRect(0, H * 0.42, W, H * 0.16); g.strokeStyle = 'rgba(60,40,20,.55)'; g.lineWidth = 3; g.strokeRect(W * 0.62, H * 0.66, W * 0.2, H * 0.22); g.beginPath(); g.moveTo(W * 0.72, H * 0.84); g.lineTo(W * 0.72, H * 0.70); g.lineTo(W * 0.67, H * 0.75); g.moveTo(W * 0.72, H * 0.70); g.lineTo(W * 0.77, H * 0.75); g.stroke(); }, 256, 256),
    rosca: textura((g, W, H) => { g.fillStyle = '#c9c5b6'; g.fillRect(0, 0, W, H); for (let i = 0; i < H; i += 4) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, i, W, 1.4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, i + 2, W, 1); } }, 16, 64, [1, 14]),
    canaleta: textura((g, W, H) => { g.fillStyle = '#a3aaad'; g.fillRect(0, 0, W, H); g.fillStyle = '#5c6367'; for (let i = 4; i < W; i += 16) g.fillRect(i, H * 0.28, 7, H * 0.72); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, W, 2); }, 128, 32, [8, 1]),
    furos: textura((g, W, H) => { g.fillStyle = '#cdd1cd'; g.fillRect(0, 0, W, H); ruido(g, W, H, 600, 0.05, 0); g.fillStyle = '#9ea39f'; for (let x = 8; x < W; x += 16) for (let y = 8; y < H; y += 16) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }, 128, 128, [5, 6]),
    galvanizado: textura((g, W, H) => { g.fillStyle = '#b4b9ba'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 8 + rnd() * 26, v = rnd() > 0.5 ? 255 : 60; g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.05})`; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rnd(); g.lineTo(x + Math.cos(a) * r * (0.6 + rnd() * 0.6), y + Math.sin(a) * r * (0.6 + rnd() * 0.6)); } g.fill(); } }, 512, 512, [2, 2.5]),
    rotuloGarrafa: textura((g, W, H) => { g.fillStyle = '#eaf4fb'; g.fillRect(0, 0, W, H); g.fillStyle = '#1565ad'; g.fillRect(0, 0, W, H * 0.16); g.fillRect(0, H * 0.84, W, H * 0.16); for (let k = 0; k < 2; k++) { const x0 = k * W / 2; g.fillStyle = '#1565ad'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText('ÁGUA', x0 + W / 4, H * 0.55); g.font = '14px Arial'; g.fillText('mineral natural · 500 ml', x0 + W / 4, H * 0.74); } }, 512, 96),
    etiquetaCaixa: textura((g, W, H) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181a'; g.font = '700 16px Arial'; g.fillText('LOTE 2412', 8, 20); g.font = '11px Arial'; g.fillText('PEÇA DE TESTE · 1 UN', 8, 36); let x = 8; while (x < W - 10) { const w = 1 + Math.floor(rnd() * 3); g.fillRect(x, 46, w, 30); x += w + 1 + Math.floor(rnd() * 3); } }, 160, 104),
    refletor: textura((g, W, H) => { g.fillStyle = '#efe6a2'; g.fillRect(0, 0, W, H); for (let j = 0; j < H; j += 9) for (let i = 0; i < W; i += 10) { const x = i + (Math.round(j / 9) % 2 ? 5 : 0); const gr = g.createRadialGradient(x, j, 0.5, x, j, 5); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(1, '#c4b45a'); g.fillStyle = gr; g.beginPath(); g.arc(x, j, 4.6, 0, 7); g.fill(); } }, 128, 128),
  };
  /** Etiqueta com texto (plaquetas, nomes impressos nos aparelhos). linhas = [[texto, tamanho, peso], ...]; tamanho até 1 = fração da altura. */
  function rotuloTex(linhas, w, h, fundo, tinta, opt = {}) {
    const k = 256 / Math.max(w, h);
    return textura((g, W, H) => { g.fillStyle = fundo; g.fillRect(0, 0, W, H); if (opt.faixa) { g.fillStyle = opt.faixa; g.fillRect(0, H - 6, W, 6); } g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
      linhas.forEach(([t, tam, peso], i) => { g.font = `${peso || 700} ${Math.round(tam <= 1 ? tam * H : tam)}px Arial, Helvetica, sans-serif`; g.fillText(t, W / 2, (H / (linhas.length + 1)) * (i + 1) + 1, W - 6); }); }, Math.max(32, Math.round(w * k)), Math.max(16, Math.round(h * k)));
  }

  // ---------------------------------------------------------------- materiais
  const M = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.6, metalness: 0.0 }, o));
  const mat = {
    alu: M(0xd9dcda, { metalness: 0.85, roughness: 0.34, map: escovado('#e4e6e4', [1, 3]) }), aluEsc: M(0x30353a, { metalness: 0.3, roughness: 0.6 }),
    aco: M(0xc5c9cc, { metalness: 0.95, roughness: 0.26 }), inox: M(0xd9dde0, { metalness: 1, roughness: 0.14 }), zinco: M(0xb8bcbc, { metalness: 0.9, roughness: 0.42 }),
    preto: M(0x16181a, { roughness: 0.5 }), borracha: M(0x1a1b1d, { roughness: 0.92 }), plastEsc: M(0x2b2f33, { roughness: 0.42 }), plastCinza: M(0xd5d8d6, { roughness: 0.5 }),
    cabo: M(0x4a4e52, { roughness: 0.65 }), caboPreto: M(0x151618, { roughness: 0.55 }), ral: M(0xcbd0cc, { roughness: 0.65 }), lente: M(0x4a0d10, { roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.92 }),
    niquel: M(0xd2cebf, { metalness: 0.95, roughness: 0.25, map: tex.rosca }), latao: M(0xc8a84a, { metalness: 0.95, roughness: 0.3 }), azulSick: M(0x1565ad, { roughness: 0.38 }),
    pu: M(0x1e63c9, { roughness: 0.35, transparent: true, opacity: 0.9 }), vidro: M(0xdfe9ee, { roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  };

  // ---------------------------------------------------------------- peças básicas
  function malha(geo, m, x, y, z, pai = raiz, sombra = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; pai.add(o); return o; }
  /** Sextavados e oitavados têm faces planas: sem isto a luz é espalhada de uma face para a outra e a peça parece torcida. */
  function facetar(g, seg) { if (seg > 8) return g; const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return f; }
  const caixa = (w, h, d, m, x, y, z, pai) => malha(new THREE.BoxGeometry(w, h, d), m, x, y, z, pai);
  function cil(r, h, m, x, y, z, eixo = 'y', pai = raiz, seg = 28, r2 = r) { const o = malha(facetar(new THREE.CylinderGeometry(r2, r, h, seg), seg), m, x, y, z, pai); if (eixo === 'z') o.rotation.x = Math.PI / 2; if (eixo === 'x') o.rotation.z = Math.PI / 2; return o; }
  /** Geometria de caixa com as arestas arredondadas (carcaças de plástico e de zamak). */
  function geoR(w, h, d, r) {
    const b = Math.min(r * 0.6, d * 0.2, w * 0.2, h * 0.2), W = w - 2 * b, H = h - 2 * b, x = -W / 2, y = -H / 2, q = Math.max(0.0001, r - b), s = new THREE.Shape();
    s.moveTo(x + q, y); s.lineTo(x + W - q, y); s.quadraticCurveTo(x + W, y, x + W, y + q); s.lineTo(x + W, y + H - q); s.quadraticCurveTo(x + W, y + H, x + W - q, y + H); s.lineTo(x + q, y + H); s.quadraticCurveTo(x, y + H, x, y + H - q); s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -(d - 2 * b) / 2);
    // coordenadas de textura de 0 a 1 em cada face (as originais saem em metros e esticavam a textura em ondas)
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) / w + 0.5, Y = p.getY(i) / h + 0.5, Z = p.getZ(i) / d + 0.5, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (az >= ax && az >= ay) u.setXY(i, X, Y); else if (ax >= ay) u.setXY(i, Z, Y); else u.setXY(i, X, Z); }
    return g;
  }
  const caixaR = (w, h, d, r, m, x, y, z, pai) => malha(geoR(w, h, d, r), m, x, y, z, pai);
  function tubo(pts, r, m, pai = raiz, seg = 8) { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.35), Math.max(16, pts.length * 10), r, seg), m); o.castShadow = true; pai.add(o); return o; }
  /** Torneado. As quinas do perfil (mais de 30°) ficam vivas: o ponto da quina entra duas vezes e cada lado recebe a sua própria luz. liso = true arredonda tudo (garrafa). */
  function torno(perfilPts, m, x, y, z, pai = raiz, seg = 36, liso = false) {
    if (!liso) { const q = []; perfilPts.forEach((p, i) => { q.push(p); const a = perfilPts[i - 1], b = perfilPts[i + 1]; if (!a || !b) return; const g = Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])), d = Math.min(g, Math.PI * 2 - g); if (d > 0.52) q.push(p); }); perfilPts = q; }
    return malha(new THREE.LatheGeometry(perfilPts.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, x, y, z, pai); }
  function plaqueta(t, w, h, x, y, z, pai = raiz, ry = 0, rx = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); pai.add(o); return o; }
  function led(cor, r, x, y, z, pai, forma = 'esfera') { const m = new THREE.MeshStandardMaterial({ color: 0x4a4d50, emissive: cor, emissiveIntensity: 0, roughness: 0.25 }); const o = new THREE.Mesh(forma === 'esfera' ? new THREE.SphereGeometry(r, 12, 8) : new THREE.BoxGeometry(r * 2.4, r * 1.3, r * 0.6), m); o.position.set(x, y, z); pai.add(o); o.userData.cor = cor; return o; }
  function acende(o, on, forca = 1.7) { if (!o) return; o.material.emissiveIntensity = on ? forca * (o.userData.forca || 1) : 0; o.material.color.setHex(on ? o.userData.cor : o.userData.apagado || 0x4a4d50); }
  /** Perfil de alumínio com canal em T (um risco escuro em cada face comprida). eixo = direção do comprimento. */
  function perfil(sx, sy, comp, eixo, x, y, z, pai = raiz) {
    const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g);
    const dims = eixo === 'x' ? [comp, sy, sx] : eixo === 'y' ? [sx, comp, sy] : [sx, sy, comp];
    caixa(dims[0], dims[1], dims[2], mat.alu, 0, 0, 0, g);
    const risco = (w, h, d, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.aluEsc); o.position.set(px, py, pz); g.add(o); };
    const e = 0.0006, c = comp - 0.004, canais = (lado) => (lado >= 0.07 ? [-lado / 4, lado / 4] : [0]);
    if (eixo === 'x') { for (const o of canais(sy)) { risco(c, 0.008, e, 0, o, sx / 2); risco(c, 0.008, e, 0, o, -sx / 2); } for (const o of canais(sx)) { risco(c, e, 0.008, 0, sy / 2, o); risco(c, e, 0.008, 0, -sy / 2, o); } }
    else if (eixo === 'y') { for (const o of canais(sx)) { risco(0.008, c, e, o, 0, sy / 2); risco(0.008, c, e, o, 0, -sy / 2); } for (const o of canais(sy)) { risco(e, c, 0.008, sx / 2, 0, o); risco(e, c, 0.008, -sx / 2, 0, o); } }
    else { for (const o of canais(sx)) { risco(0.008, e, c, o, sy / 2, 0); risco(0.008, e, c, o, -sy / 2, 0); } for (const o of canais(sy)) { risco(e, 0.008, c, sx / 2, o, 0); risco(e, 0.008, c, -sx / 2, o, 0); } }
    const f = 0.0008, tampa = eixo === 'x' ? [0.003, sy + f, sx + f] : eixo === 'y' ? [sx + f, 0.003, sy + f] : [sx + f, sy + f, 0.003];        // um pouco maiores que o perfil: no mesmo tamanho as duas superfícies brigavam e piscavam
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(...tampa), mat.plastEsc); o.position.set(eixo === 'x' ? s * comp / 2 : 0, eixo === 'y' ? s * comp / 2 : 0, eixo === 'z' ? s * comp / 2 : 0); g.add(o); }
    return g;
  }
  const parafuso = (x, y, z, pai, eixo = 'y', r = 0.004) => cil(r, 0.003, mat.zinco, x, y, z, eixo, pai, 6);

  /** Ambiente claro para os metais refletirem (uma "sala" com luminárias). */
  function ambiente(renderer, cena) {
    const sala = new THREE.Scene(), b = (w, h, d, cor, x, y, z, lado = THREE.FrontSide) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: cor, side: lado })); o.position.set(x, y, z); sala.add(o); };
    b(12, 7, 12, 0xa9aeaa, 0, 2, 0, THREE.BackSide); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, 1.5); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, -1.8); b(0.1, 3, 6, 0xf4f6f2, -5.6, 2.5, 0); b(0.1, 2.5, 5, 0xdfe8f2, 5.6, 2.8, 0); b(8, 3, 0.1, 0xecede8, 0, 2.6, 5.6); b(12, 0.1, 12, 0x6f746e, 0, -1.3, 0);
    const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(sala, 0.035).texture; pm.dispose();
  }
  /** Garrafa PET de 500 ml (65 x 173 mm), montada no grupo g com o fundo em y = -h/2. O rótulo é uma luva ABERTA por fora da garrafa:
   *  sem tampas, senão o desenho do rótulo aparece como um disco dentro dela. Usada na esteira e no estúdio. */
  const perfilGarrafa = [[0.0001, 0.0075], [0.008, 0.0071], [0.015, 0.0056], [0.0205, 0.0028], [0.0235, 0.0009], [0.0255, 0.0005], [0.0275, 0.0009], [0.0302, 0.0032], [0.0318, 0.0068], [0.0325, 0.012], [0.0325, 0.05], [0.0305, 0.058], [0.0325, 0.066], [0.0325, 0.105], [0.028, 0.125], [0.018, 0.142], [0.0128, 0.15], [0.0128, 0.163]];
  function garrafa(g, h, cheia) {
    const y0 = -h / 2, pet = new THREE.MeshPhysicalMaterial({ color: 0xcfe9f4, roughness: 0.06, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 });
    torno(perfilGarrafa, pet, 0, y0, 0, g, 64, true);
    for (const yy of [0.0525, 0.1055]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.0325, 0.0005, 6, 48), pet); a.rotation.x = Math.PI / 2; a.position.y = y0 + yy; g.add(a); }      // frisos da garrafa: anéis, não discos
    const luva = (r, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.032, 48, 1, true), m); o.position.y = y0 + 0.0855; g.add(o); return o; };
    luva(0.0329, M(0xffffff, { map: tex.rotuloGarrafa, roughness: 0.5 })).castShadow = true;                                                    // frente do rótulo, impressa
    luva(0.03285, new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.7, side: THREE.BackSide }));                                     // verso do rótulo, branco, visto através da garrafa
    const azul = M(0x1565ad, { roughness: 0.4 }); cil(0.0145, 0.014, azul, 0, y0 + 0.166, 0, 'y', g, 28); cil(0.0155, 0.003, azul, 0, y0 + 0.1565, 0, 'y', g, 28);
    { const est = M(0x124f88); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; caixa(0.0012, 0.012, 0.0012, est, Math.cos(a) * 0.0147, y0 + 0.166, Math.sin(a) * 0.0147, g); } }
    if (cheia) torno(perfilGarrafa.slice(0, 15).map(([r, y]) => [Math.max(0.0001, r - 0.0012), y + 0.0012]).concat([[0.0262, 0.1262], [0.0001, 0.1262]]), new THREE.MeshPhysicalMaterial({ color: 0x4f9ddc, roughness: 0.05, transparent: true, opacity: 0.62, depthWrite: false, clearcoat: 1 }), 0, y0, 0, g, 64);
    g.traverse((o) => { if (o.isMesh && o.material.transparent) o.castShadow = false; });
  }
  const pontos = {}, texPonto = (cor) => pontos[cor] || (pontos[cor] = textura((g, W, H) => { const c = new THREE.Color(cor).getStyle().replace('rgb(', 'rgba(').replace(')', ''), gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.24, 'rgba(255,255,255,1)'); gr.addColorStop(0.42, c + ',1)'); gr.addColorStop(0.66, c + ',.85)'); gr.addColorStop(1, c + ',0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, 64, 64));
  /** Luz andando de A até B: pontos que correm em fila. Desenho didático (na vida real não se vê a luz andar). mover(A, B, tempo, força 0..1). */
  function luzAndando(cor, pai, tam = 0.021, passo = 0.024, n = 40) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const o = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: texPonto(cor), transparent: true, depthWrite: false }));        /* mistura comum: na soma de luz os pontos somem em cima da mesa clara */ o.frustumCulled = false; o.raycast = () => {}; pai.add(o);
    o.mover = (A, B, t, forca) => { const L = A.distanceTo(B); o.visible = forca > 0.02 && L > 0.004; if (!o.visible) return; const q = Math.min(n, Math.max(2, Math.round(L / passo))); geo.setDrawRange(0, q);
      for (let i = 0; i < q; i++) { const k = (i / q + (t * 0.16) / L) % 1; pos[i * 3] = A.x + (B.x - A.x) * k; pos[i * 3 + 1] = A.y + (B.y - A.y) * k; pos[i * 3 + 2] = A.z + (B.z - A.z) * k; } geo.attributes.position.needsUpdate = true; o.material.opacity = forca; };
    return o;
  }
  /** Ondas do campo (indutivo e capacitivo): três anéis que sobem pela meia esfera de detecção, da face até a ponta. */
  function ondasCampo(pai) {
    const g = new THREE.Group(); pai.add(g); const aneis = [0, 1, 2].map(() => { const a = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0x35d04a, transparent: true, opacity: 0, depthWrite: false })); a.raycast = () => {}; g.add(a); return a; });
    g.mover = (raio, t, forca, cor) => { g.visible = forca > 0.02; if (!g.visible) return; aneis.forEach((a, i) => { const k = (t * 0.55 + i / 3) % 1, f = k * Math.PI / 2; a.position.z = -raio * Math.sin(f); a.scale.setScalar(Math.max(0.0002, raio * Math.cos(f))); a.material.opacity = forca * Math.sin(Math.PI * k) * 0.95; a.material.color.setHex(cor); }); };
    return g;
  }
  const kit = { luzAndando, ondasCampo, facetar, THREE, textura, escovado, tex, rotuloTex, M, mat, malha, caixa, cil, geoR, caixaR, tubo, torno, plaqueta, led, acende, perfil, parafuso, ambiente, garrafa };
  return Object.assign(kit, criarSensores(kit, CORES_LED));        // corpoSensor, amplificador, refletor, emissor
}
