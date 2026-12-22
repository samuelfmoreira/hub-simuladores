// Utilitários da cena 3D da Estação TQ-01: texturas feitas na hora (sem arquivo de imagem),
// tubulação com curvas e flanges de verdade, e a junção das peças fixas para a cena rodar leve.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

// ---------------------------------------------------------------- sorteio repetível (a cena sai igual toda vez)
export function sorteio(semente = 1) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function tela(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; }
function textura(cv, { rep = [1, 1], cor = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = aniso;
  if (cor) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// granulado fino + manchas largas; base e variação em tons de cinza ou cor
function granular(c, w, h, rnd, { grao = 18, manchas = 26, escuro = 0.10, claro = 0.08 } = {}) {
  const img = c.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = (rnd() - 0.5) * grao; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  c.putImageData(img, 0, 0);
  for (let k = 0; k < manchas; k++) {
    const x = rnd() * w, y = rnd() * h, r = (0.06 + rnd() * 0.22) * w, esc = rnd() < 0.6;
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {       // repete nas bordas: a textura emenda sem costura
      const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, esc ? `rgba(40,42,40,${escuro * (0.4 + rnd() * 0.6)})` : `rgba(255,255,250,${claro * (0.4 + rnd() * 0.6)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
  }
}

// piso de concreto polido: placas de 4 m com junta serrada, manchas e pequenos riscos
export function texPiso(rep) {
  const W = 1024, [cv, c] = tela(W, W), rnd = sorteio(11);
  c.fillStyle = '#a7a9a3'; c.fillRect(0, 0, W, W); granular(c, W, W, rnd, { grao: 16, manchas: 40, escuro: 0.13 });
  c.strokeStyle = 'rgba(60,62,58,0.16)'; c.lineWidth = 1;
  for (let k = 0; k < 26; k++) { const x = rnd() * W, y = rnd() * W, l = 20 + rnd() * 90, a = rnd() * 6.28; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  c.strokeStyle = 'rgba(52,54,50,0.75)'; c.lineWidth = 5; c.strokeRect(0, 0, W, W);                    // junta de dilatação (borda da placa)
  c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 2; c.strokeRect(5, 5, W - 10, W - 10);
  return textura(cv, { rep });
}
// parede de bloco de concreto pintado (bloco de 39 × 19 cm, junta de 1 cm): a tela vale 1,6 m × 1,6 m
export function texParede(rep, corBase = '#e3e5df') {
  const W = 512, [cv, c] = tela(W, W), rnd = sorteio(23);
  c.fillStyle = corBase; c.fillRect(0, 0, W, W); granular(c, W, W, rnd, { grao: 9, manchas: 12, escuro: 0.05, claro: 0.05 });
  const bw = W / 4, bh = W / 8;
  for (let lin = 0; lin < 8; lin++) for (let col = -1; col < 5; col++) {
    const x = col * bw + (lin % 2 ? bw / 2 : 0), y = lin * bh;
    c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.035})`; c.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    c.strokeStyle = 'rgba(70,72,68,0.17)'; c.lineWidth = 2; c.strokeRect(x, y, bw, bh);
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 2, y + bh - 2); c.lineTo(x + 2, y + 2); c.lineTo(x + bw - 2, y + 2); c.stroke();
  }
  return textura(cv, { rep });
}
// concreto aparente (reservatório, bases): marcas das fôrmas e furos dos tirantes
export function texConcreto(rep, corBase = '#a3a59f') {
  const W = 512, [cv, c] = tela(W, W), rnd = sorteio(37);
  c.fillStyle = corBase; c.fillRect(0, 0, W, W); granular(c, W, W, rnd, { grao: 22, manchas: 22, escuro: 0.12 });
  c.strokeStyle = 'rgba(50,52,48,0.28)'; c.lineWidth = 2; for (let y = 0; y <= W; y += W / 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (let x = 0; x <= W; x += W / 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, W); c.stroke(); }
  c.fillStyle = 'rgba(40,42,40,0.45)'; for (const [x, y] of [[64, 64], [192, 64], [320, 64], [448, 64], [64, 320], [192, 320], [320, 320], [448, 320]]) { c.beginPath(); c.arc(x, y, 5, 0, 6.3); c.fill(); }
  for (let k = 0; k < 9; k++) { const x = rnd() * W, g = c.createLinearGradient(x, 0, x, W * (0.3 + rnd() * 0.5)); g.addColorStop(0, 'rgba(60,62,58,0.16)'); g.addColorStop(1, 'rgba(60,62,58,0)'); c.fillStyle = g; c.fillRect(x, 0, 6 + rnd() * 16, W); }
  return textura(cv, { rep });
}
// aço escovado: riscos finos numa direção, para o mapa de rugosidade (cinza = rugosidade)
export function texEscovado(rep, vertical = false) {
  const W = 512, [cv, c] = tela(W, W), rnd = sorteio(51);
  c.fillStyle = '#8c8c8c'; c.fillRect(0, 0, W, W);
  for (let k = 0; k < 1500; k++) {
    const a = rnd() * W, b = rnd() * W, l = 30 + rnd() * 240, v = 110 + Math.floor(rnd() * 80);
    c.strokeStyle = `rgba(${v},${v},${v},0.35)`; c.lineWidth = 1; c.beginPath();
    if (vertical) { c.moveTo(a, b); c.lineTo(a, b + l); } else { c.moveTo(a, b); c.lineTo(a + l, b); } c.stroke();
  }
  return textura(cv, { rep, cor: false });
}
// chapa de teto / telha trapezoidal vista por baixo
export function texTelha(rep) {
  const W = 256, [cv, c] = tela(W, W);
  const g = c.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 8; i++) { g.addColorStop(i / 8, i % 2 ? '#c9ccc7' : '#a9ada8'); }
  c.fillStyle = g; c.fillRect(0, 0, W, W);
  return textura(cv, { rep });
}
// ondas da água: mapa de normais calculado de uma soma de ondas (emenda sem costura)
export function texOndas(rep) {
  const W = 256, [cv, c] = tela(W, W), img = c.createImageData(W, W), d = img.data, k = (Math.PI * 2) / W;
  const alt = (x, y) => Math.sin(x * k * 3 + y * k * 1) * 0.5 + Math.sin(x * k * 5 - y * k * 4) * 0.28 + Math.sin(-x * k * 2 + y * k * 7) * 0.22 + Math.sin(x * k * 9 + y * k * 6) * 0.12;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = (alt(x + 1, y) - alt(x - 1, y)) * 2.2, dy = (alt(x, y + 1) - alt(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return textura(cv, { rep, cor: false, aniso: 4 });
}
// brilho de LED aceso (sprite aditivo)
export function texBrilho() {
  const W = 128, [cv, c] = tela(W, W), g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, W); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- tubulação
const CIMA = new THREE.Vector3(0, 1, 0);
// curva de 90° entre dois trechos retos (raio longo, 1,5 × diâmetro)
class Curva90 extends THREE.Curve {
  constructor(canto, d1, d2, R) { super(); this.c = canto.clone().addScaledVector(d1, -R).addScaledVector(d2, R); this.d1 = d1.clone(); this.d2 = d2.clone(); this.R = R; }
  getPoint(t, alvo = new THREE.Vector3()) { const a = t * Math.PI / 2; return alvo.copy(this.c).addScaledVector(this.d1, this.R * Math.sin(a)).addScaledVector(this.d2, -this.R * Math.cos(a)); }
}
/**
 * Monta um tubo passando pelos pontos, com curvas de raio longo nos cantos.
 * Devolve { grupo, caminho } — o caminho serve para animar o fluxo e para pôr flanges e suportes.
 */
export function tubo(pontos, r, material, { seg = 20, raioCurva = null } = {}) {
  const g = new THREE.Group(), v = pontos.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p))), caminho = new THREE.CurvePath();
  const R = raioCurva ?? r * 3;
  let ini = v[0].clone();
  for (let i = 0; i < v.length - 1; i++) {
    const a = v[i], b = v[i + 1], d1 = b.clone().sub(a).normalize(), ultimo = i === v.length - 2;
    const fim = ultimo ? b.clone() : b.clone().addScaledVector(d1, -R);
    const comp = ini.distanceTo(fim);
    if (comp > 1e-4) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, comp, seg, 1, true), material);
      c.position.copy(ini).add(fim).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(CIMA, d1); g.add(c);
      caminho.add(new THREE.LineCurve3(ini.clone(), fim.clone()));
    }
    if (!ultimo) {
      const d2 = v[i + 2].clone().sub(b).normalize(), arco = new Curva90(b, d1, d2, R);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(arco, 10, r, seg, false), material));
      caminho.add(arco);
      // solda de topo nas duas pontas da curva
      for (const t of [0, 1]) { const s = new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, r * 0.05, 5, seg), material); s.position.copy(arco.getPoint(t)); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t ? d2 : d1); g.add(s); }
      ini = b.clone().addScaledVector(d2, R);
    }
  }
  return { grupo: g, caminho };
}
// par de flanges com junta e parafusos, no ponto p, com o eixo na direção d
export function flange(p, d, r, mats, { n = 8, esp = null } = {}) {
  const g = new THREE.Group(), R = r * 2.15, e = esp ?? Math.max(0.016, r * 0.42);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(R, R, e, 28), mats.flange); f.position.y = s * (e / 2 + 0.002); g.add(f); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.12, e * 0.9, 20), mats.flange); c.position.y = s * (e * 1.4); g.add(c); }
  const junta = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.004, 24), mats.junta); g.add(junta);
  const rp = r * 1.68, rb = Math.max(0.007, r * 0.17);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2, x = Math.cos(a) * rp, z = Math.sin(a) * rp;
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(rb * 0.55, rb * 0.55, e * 2 + 0.03, 6), mats.parafuso); haste.position.set(x, 0, z); g.add(haste);
    for (const s of [-1, 1]) { const porca = new THREE.Mesh(new THREE.CylinderGeometry(rb, rb, rb * 0.9, 6), mats.parafuso); porca.position.set(x, s * (e + 0.004 + rb * 0.45), z); g.add(porca); }
  }
  g.position.copy(p); g.quaternion.setFromUnitVectors(CIMA, d.clone().normalize());
  return g;
}
// suporte de tubo apoiado no piso: sapata, coluna e berço com abraçadeira em U
export function suporteDePiso(p, r, mats, { eixo = 'x' } = {}) {
  const g = new THREE.Group(), h = p.y - r;
  const sap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.16), mats.aco); sap.position.y = 0.005; g.add(sap);
  for (const [x, z] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6), mats.parafuso); b.position.set(x, 0.016, z); g.add(b); }
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.05, Math.max(0.02, h - 0.02), 0.05), mats.aco); col.position.y = 0.01 + Math.max(0.02, h - 0.02) / 2; g.add(col);
  const berco = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, 0.012, 0.06), mats.aco); berco.position.y = h - 0.006; g.add(berco);
  const u = new THREE.Mesh(new THREE.TorusGeometry(r + 0.006, 0.006, 6, 16, Math.PI), mats.parafuso); u.position.y = h + r; u.rotation.y = 0; g.add(u);
  for (const s of [-1, 1]) { const perna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, r + 0.012, 6), mats.parafuso); perna.position.set(s * (r + 0.006), h + r / 2 - 0.006, 0); g.add(perna); }
  g.position.set(p.x, 0, p.z); if (eixo === 'x') g.rotation.y = Math.PI / 2;
  return g;
}
// parafuso sextavado em pé (chumbador, parafuso de fixação)
export function sextavado(r, h, mat) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.8, 6), mat); c.position.y = h + r * 0.4; g.add(c); const a = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r * 1.5, r * 0.18, 12), mat); a.position.y = h + r * 0.09 - r * 0.1; g.add(a); return g; }

// ---------------------------------------------------------------- junta as peças fixas de mesmo material numa malha só
// Quem tem userData.dyn (ou está dentro de um grupo com dyn) fica de fora: é peça que se mexe, acende ou é clicada.
export function fundir(raiz) {
  raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), porMat = new Map();
  const dinamico = (o) => { for (let p = o; p && p !== raiz; p = p.parent) if (p.userData && p.userData.dyn) return true; return false; };
  raiz.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || dinamico(o) || !o.visible) return;
    for (let p = o.parent; p && p !== raiz; p = p.parent) if (!p.visible) return;
    const k = o.material.uuid + (o.castShadow ? 's' : 'n') + (o.receiveShadow ? 'r' : 'n'); if (!porMat.has(k)) porMat.set(k, []); porMat.get(k).push(o);
  });
  let antes = 0, depois = 0;
  for (const lista of porMat.values()) {
    antes += lista.length; if (lista.length < 2) { depois += lista.length; continue; }
    const geos = lista.map((m) => {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return g;
    });
    const junto = mergeGeometries(geos, false); if (!junto) { depois += lista.length; continue; }
    const malha = new THREE.Mesh(junto, lista[0].material); malha.castShadow = lista[0].castShadow; malha.receiveShadow = lista[0].receiveShadow; malha.userData.fundida = lista.length;
    for (const m of lista) { m.parent.remove(m); m.geometry.dispose(); }
    for (const g of geos) g.dispose();
    raiz.add(malha); depois++;
  }
  return { antes, depois };
}
