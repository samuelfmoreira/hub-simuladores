// Base do desenho 3D: materiais em cache, formas de apoio, reflexos de ambiente e fusão das malhas paradas.
// Tudo em metros. Nada aqui depende do estado do simulador.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const COR = {
  casca: 0xdfe2e4, cascaEsc: 0xb9bec2, faixa: 0x4a4e52, placa: 0x34373a, laranja: 0xf26a1b, preto: 0x17191b, aco: 0x9aa1a6, acoEsc: 0x3f474d, inox: 0xc9ced1,
  amarelo: 0xf0c400, vermelho: 0xc8201c, borracha: 0x202224, azul: 0x1f5fb4, verde: 0x2f9e5b, verdeMaq: 0x2c8c86, cinzaMaq: 0xdcdfe0, cobre: 0xb98a3c, madeira: 0xc19a5b, papelao: 0xb98b56,
};

// ---- materiais: um por combinação de cor e acabamento (quem precisa mudar o material em tempo real cria o seu com "novo")
const cacheMat = new Map();
export function mat(cor, o = {}) {
  const k = cor + '|' + JSON.stringify(o); let m = cacheMat.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.55 }, o)); cacheMat.set(k, m); }
  return m;
}
export const novo = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.55 }, o));
export const luz = (cor, emis, o = {}) => novo(cor, Object.assign({ emissive: emis, emissiveIntensity: 0, roughness: 0.35 }, o));   // lâmpada (liga pela emissiveIntensity)
export const metal = (cor = COR.aco, r = 0.32) => mat(cor, { metalness: 0.85, roughness: r, envMapIntensity: 0.9 });
export const pintado = (cor, r = 0.42) => mat(cor, { metalness: 0.12, roughness: r, envMapIntensity: 0.7 });
export const plastico = (cor, r = 0.6) => mat(cor, { metalness: 0, roughness: r, envMapIntensity: 0.4 });
export const vidro = (cor = 0x9fc4d8, op = 0.3) => mat(cor, { roughness: 0.06, metalness: 0.2, transparent: true, opacity: op, envMapIntensity: 1.2, depthWrite: false });

export const som = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const P = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export function caixa(w, h, d, m, x = 0, y = 0, z = 0) { return P(som(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)), x, y, z); }
export function caixaR(w, h, d, m, x = 0, y = 0, z = 0, r = 0.01, seg = 3) { return P(som(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), m)), x, y, z); }
export function cil(r, h, m, x = 0, y = 0, z = 0, seg = 24) { return P(som(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m)), x, y, z); }
export function cone(r0, r1, h, m, x = 0, y = 0, z = 0, seg = 24) { return P(som(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m)), x, y, z); }
export function cilX(r, h, m, x = 0, y = 0, z = 0, seg = 24) { const o = cil(r, h, m, x, y, z, seg); o.rotation.z = Math.PI / 2; return o; }
export function cilZ(r, h, m, x = 0, y = 0, z = 0, seg = 24) { const o = cil(r, h, m, x, y, z, seg); o.rotation.x = Math.PI / 2; return o; }
export function esfera(r, m, x = 0, y = 0, z = 0, seg = 18) { return P(som(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), m)), x, y, z); }
export function toro(R, r, m, x = 0, y = 0, z = 0, seg = 28) { return P(som(new THREE.Mesh(new THREE.TorusGeometry(R, r, 10, seg), m)), x, y, z); }
// mangueira, cabo ou tubo passando pelos pontos [[x, y, z], ...]
export function tubo(pts, r, m, liso = true, seg = 0) {
  const v = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curva = liso ? new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.35) : (() => { const c = new THREE.CurvePath(); for (let i = 0; i < v.length - 1; i++) c.add(new THREE.LineCurve3(v[i], v[i + 1])); return c; })();
  return som(new THREE.Mesh(new THREE.TubeGeometry(curva, seg || Math.max(8, v.length * (liso ? 8 : 2)), r, 8, false), m));
}
// peça de revolução: perfil [[raio, altura], ...]
export function torno(perfil, m, seg = 28) { return som(new THREE.Mesh(new THREE.LatheGeometry(perfil.map((p) => new THREE.Vector2(p[0], p[1])), seg), m)); }
// chapa com contorno [[x, z], ...] extrudada para cima (altura h a partir de y0)
export function prisma(contorno, h, m, y0 = 0, chanfro = 0.003) {
  const s = new THREE.Shape(); contorno.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1]))); s.closePath();
  // o chanfro cresce para fora: a altura é compensada aqui; quem chama desconta 2 x chanfro no contorno quando a medida externa importa
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, h - 2 * chanfro), bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 2 }); g.rotateX(-Math.PI / 2);
  const o = som(new THREE.Mesh(g, m)); o.position.y = y0 + chanfro; return o;
}
export function textura(w, h, desenhar, repetir) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repetir[0], repetir[1]); }
  return t;
}
// tela viva (IHM de máquina): devolve a malha e uma função para repintar
export function telaViva(w, h, pxW, pxH) {
  const c = document.createElement('canvas'); c.width = pxW; c.height = pxH; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return { malha: m, g: c.getContext('2d'), W: pxW, H: pxH, pronto() { t.needsUpdate = true; } };
}
// plaqueta com texto (identificação, aviso)
const cachePlaca = new Map();
export function placa(txt, w, h, cor = '#1c2226', fundo = '#f2f3f0', o = {}) {
  const k = [txt, Math.round(w / h * 100), cor, fundo, o.borda || '', o.icone || ''].join('|'); let t = cachePlaca.get(k);
  if (!t) {
    t = textura(Math.min(1024, Math.max(64, Math.round(128 * w / h))), 128, (c, W, H) => {
      c.fillStyle = fundo; c.fillRect(0, 0, W, H); if (o.borda) { c.strokeStyle = o.borda; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8); }
      let x0 = 0; if (o.icone === 'aviso') { c.fillStyle = '#17191b'; c.beginPath(); c.moveTo(64, 14); c.lineTo(116, 112); c.lineTo(12, 112); c.closePath(); c.fill(); c.fillStyle = '#f0c400'; c.beginPath(); c.moveTo(64, 32); c.lineTo(100, 102); c.lineTo(28, 102); c.closePath(); c.fill(); c.fillStyle = '#17191b'; c.font = '900 58px Arial'; c.textAlign = 'center'; c.fillText('!', 64, 98); x0 = 120; }
      const linhas = String(txt).split('\n'); let f = linhas.length > 1 ? 44 : 66; c.fillStyle = cor; c.textAlign = 'center'; c.textBaseline = 'middle';
      const cabe = () => linhas.every((l) => c.measureText(l).width <= (W - x0) * 0.92); c.font = `700 ${f}px Arial, Helvetica, sans-serif`; while (!cabe() && f > 10) { f -= 2; c.font = `700 ${f}px Arial, Helvetica, sans-serif`; }
      linhas.forEach((l, i) => c.fillText(l, x0 + (W - x0) / 2, H / 2 + 4 + (i - (linhas.length - 1) / 2) * f * 1.12));
    }); cachePlaca.set(k, t);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, envMapIntensity: 0.3 })); m.receiveShadow = true; return m;
}
// parafusos sextavados em lote (uma malha só): lista de [x, y, z] e eixo 'x' | 'y' | 'z'
export function parafusos(lista, r, m, eixo = 'y', h) {
  const g = new THREE.CylinderGeometry(r, r, h || r * 0.9, 6); if (eixo === 'x') g.rotateZ(Math.PI / 2); if (eixo === 'z') g.rotateX(Math.PI / 2);
  const im = new THREE.InstancedMesh(g, m, lista.length), mx = new THREE.Matrix4(); lista.forEach((p, i) => { mx.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, mx); }); im.castShadow = true; im.receiveShadow = true; return im;
}
// texturas de uso geral
export const texZebra = () => textura(128, 128, (c) => { c.fillStyle = '#f0c400'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#17191b'; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 64, 128); c.lineTo(i * 64 + 32, 128); c.lineTo(i * 64 + 160, 0); c.lineTo(i * 64 + 128, 0); c.fill(); } }, [1, 1]);
export const texTela = (cor = '#23272a', esp = 5) => textura(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = cor; c.lineWidth = esp; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.moveTo(0, 0); c.lineTo(0, 64); c.stroke(); }, [1, 1]);
export const texXadrez = () => textura(128, 128, (c) => { c.fillStyle = '#8a9196'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#a9b0b5'; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 32 + 16, y = j * 32 + 16, d = (i + j) % 2 ? 9 : -9; c.beginPath(); c.moveTo(x - 9, y - d); c.lineTo(x + 9, y + d); c.stroke(); } }, [1, 1]);

// ---- reflexos: um ambiente de estúdio pré-filtrado dá brilho de verdade a metal, pintura e vidro
export function ambiente(renderer, cena) { const p = new THREE.PMREMGenerator(renderer); cena.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); }

// ---- fusão: junta todas as malhas paradas de um grupo em uma malha por material (milhares de detalhes, poucas chamadas de desenho)
export function fundir(grupo) {
  grupo.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert(), lotes = new Map(), tirar = [];
  grupo.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.vivo) return;
    for (let p = o; p && p !== grupo.parent; p = p.parent) if (p.userData && (p.userData.clique || p.userData.vivo)) return;
    const a = o.geometry.attributes; if (!a.position || !a.normal || !a.uv) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); g.clearGroups();
    const k = o.material.uuid + (o.castShadow ? 's' : 'n') + (o.renderOrder || 0); if (!lotes.has(k)) lotes.set(k, { m: o.material, gs: [], sombra: o.castShadow, ordem: o.renderOrder || 0 }); lotes.get(k).gs.push(g); tirar.push(o);
  });
  for (const o of tirar) o.parent.remove(o);
  for (const l of lotes.values()) { const g = mergeGeometries(l.gs, false); if (!g) continue; const m = new THREE.Mesh(g, l.m); m.castShadow = l.sombra; m.receiveShadow = true; m.renderOrder = l.ordem; m.userData.fundida = true; grupo.add(m); for (const x of l.gs) x.dispose(); }
  return grupo;
}
// tampa injetada em PP (produto da injetora e componente do kit): aba, rebaixo, ressalto central e fundo oco. Centro na origem.
export const geoTampa = (() => { const g = new THREE.LatheGeometry([[0, 0.024], [0.016, 0.024], [0.02, 0.028], [0.03, 0.028], [0.034, 0.024], [0.05, 0.024], [0.054, 0.03], [0.06, 0.03], [0.0615, 0.027], [0.0615, 0.006], [0.058, 0], [0.054, 0], [0.054, 0.018], [0, 0.018]].map((p) => new THREE.Vector2(p[0], p[1])), 32); g.translate(0, -0.015, 0); g.computeVertexNormals(); return g; })();
export const suave = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export const faixa = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
export { THREE };
