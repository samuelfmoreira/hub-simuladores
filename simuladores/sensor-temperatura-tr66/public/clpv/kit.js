// Peças básicas do painel 3D (texturas em canvas, caixas, fios, LEDs), as mesmas da bancada de sensores do HUB.
import * as THREE from 'three';
export const CORES_LED = { verde: 0x35d04a, amarelo: 0xffd21e, vermelho: 0xff3b30, azul: 0x2f8bff, branco: 0xf4f6ff };
export function criarKit(raiz) {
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
    canaleta: textura((g, W, H) => { g.fillStyle = '#a3aaad'; g.fillRect(0, 0, W, H); g.fillStyle = '#5c6367'; for (let i = 4; i < W; i += 16) g.fillRect(i, H * 0.28, 7, H * 0.72); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, W, 2); }, 128, 32, [8, 1]),
    galvanizado: textura((g, W, H) => { g.fillStyle = '#b4b9ba'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 8 + rnd() * 26, v = rnd() > 0.5 ? 255 : 60; g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.05})`; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rnd(); g.lineTo(x + Math.cos(a) * r * (0.6 + rnd() * 0.6), y + Math.sin(a) * r * (0.6 + rnd() * 0.6)); } g.fill(); } }, 512, 512, [2, 2.5]),
  };
  const M = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.6, metalness: 0.0 }, o));
  const mat = { inox: M(0xd9dde0, { metalness: 1, roughness: 0.14 }), zinco: M(0xb8bcbc, { metalness: 0.9, roughness: 0.42 }), preto: M(0x16181a, { roughness: 0.5 }), ral: M(0xcbd0cc, { roughness: 0.65 }) };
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
  function plaqueta(t, w, h, x, y, z, pai = raiz, ry = 0, rx = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); pai.add(o); return o; }
  function led(cor, r, x, y, z, pai, forma = 'esfera') { const m = new THREE.MeshStandardMaterial({ color: 0x4a4d50, emissive: cor, emissiveIntensity: 0, roughness: 0.25 }); const o = new THREE.Mesh(forma === 'esfera' ? new THREE.SphereGeometry(r, 12, 8) : new THREE.BoxGeometry(r * 2.4, r * 1.3, r * 0.6), m); o.position.set(x, y, z); pai.add(o); o.userData.cor = cor; return o; }
  function acende(o, on, forca = 1.7) { if (!o) return; o.material.emissiveIntensity = on ? forca * (o.userData.forca || 1) : 0; o.material.color.setHex(on ? o.userData.cor : o.userData.apagado || 0x4a4d50); }
  /** Ambiente claro para os metais refletirem (uma "sala" com luminárias). */
  function ambiente(renderer, cena) {
    const sala = new THREE.Scene(), b = (w, h, d, cor, x, y, z, lado = THREE.FrontSide) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: cor, side: lado })); o.position.set(x, y, z); sala.add(o); };
    b(12, 7, 12, 0xa9aeaa, 0, 2, 0, THREE.BackSide); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, 1.5); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, -1.8); b(0.1, 3, 6, 0xf4f6f2, -5.6, 2.5, 0); b(0.1, 2.5, 5, 0xdfe8f2, 5.6, 2.8, 0); b(8, 3, 0.1, 0xecede8, 0, 2.6, 5.6); b(12, 0.1, 12, 0x6f746e, 0, -1.3, 0);
    const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(sala, 0.035).texture; pm.dispose();
  }
  return { THREE, textura, tex, M, mat, malha, caixa, cil, geoR, caixaR, tubo, plaqueta, led, acende, ambiente };
}
