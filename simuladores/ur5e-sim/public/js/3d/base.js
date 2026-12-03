/*
 * Base da vista 3D: three.js, utilidades de geometria e rótulos.
 * Convenção: Z para cima, metros, origem na base do robô (igual ao controlador).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
export { THREE };
export const K = window.Cinematica;
export const PI = Math.PI;
export const CAMADA_ROTULOS = 1;      // rótulos e marcadores ficam em uma camada à parte (desenhados depois da oclusão de ambiente)

function sombra(m, lanca = true) { m.castShadow = lanca; m.receiveShadow = true; return m; }

// caixa (r > 0 = cantos arredondados)
export function cx(sx, sy, sz, mat, pos = [0, 0, 0], r = 0) {
  const g = r > 0 ? new RoundedBoxGeometry(sx, sy, sz, 3, Math.min(r, sx / 2.01, sy / 2.01, sz / 2.01)) : new THREE.BoxGeometry(sx, sy, sz);
  const m = sombra(new THREE.Mesh(g, mat));
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}
// cilindro ao longo do eixo indicado (r2 = raio da outra ponta, para cones)
export function cil(r, h, mat, eixo = 'z', pos = [0, 0, 0], seg = 28, r2) {
  const m = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg), mat));
  if (eixo === 'z') m.rotation.x = PI / 2; else if (eixo === 'x') m.rotation.z = -PI / 2;
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}
export function esfera(r, mat, pos = [0, 0, 0], seg = 20) { const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat)); m.position.set(...pos); return m; }
// tubo flexível (cabo, mangueira) passando pelos pontos dados
export function tubo(pts, r, mat, seg = 48) {
  const curva = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  return sombra(new THREE.Mesh(new THREE.TubeGeometry(curva, seg, r, 8), mat));
}
// parafuso de cabeça cilíndrica (Allen) apontando para +Z
export function parafuso(mat, pos, r = 0.004, h = 0.004) { return cil(r, h, mat, 'z', [pos[0], pos[1], pos[2] + h / 2], 10); }
export function grupo(pos, ...filhos) { const g = new THREE.Group(); if (pos) g.position.set(pos[0], pos[1], pos[2]); for (const f of filhos.flat()) if (f) g.add(f); return g; }
export function setM(obj, T) { obj.matrix.set(T[0], T[1], T[2], T[3], T[4], T[5], T[6], T[7], T[8], T[9], T[10], T[11], 0, 0, 0, 1); obj.matrixWorldNeedsUpdate = true; }
// marca um objeto (e filhos) para ficar fora do cálculo de oclusão de ambiente (vidros, rótulos, feixes)
export function semAO(o) { o.traverse(x => { x.userData.semAO = true; }); return o; }
export function semSombra(o) { o.traverse(x => { x.castShadow = false; }); return o; }

// textura a partir de um desenho em canvas
export function tela(w, h, desenhar, repetir = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// rótulo flutuante (sempre de frente para a câmera)
export function rotulo(txt, escala = 1) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = '600 30px Segoe UI, Arial'; const w = Math.ceil(g.measureText(txt).width) + 28;
  c.width = w; c.height = 46;
  g.font = '600 30px Segoe UI, Arial'; g.fillStyle = 'rgba(20,24,28,.82)'; g.beginPath(); g.roundRect(0, 0, w, 46, 10); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, 14, 24);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
  sp.scale.set(w / 46 * 0.034 * escala, 0.034 * escala, 1); sp.renderOrder = 10; sp.userData.semAO = true; sp.layers.set(CAMADA_ROTULOS);
  return sp;
}
// placa plana com um desenho (painéis, etiquetas, telas). Normal em +Z; gire o objeto para posicionar.
export function placa(w, h, textura, emissiva = false) {
  const mat = emissiva
    ? new THREE.MeshStandardMaterial({ map: textura, emissiveMap: textura, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.35 })
    : new THREE.MeshStandardMaterial({ map: textura, roughness: 0.55 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.receiveShadow = true;
  return m;
}

// Junta as malhas paradas de um grupo em poucas malhas grandes (uma por material), para a
// placa de vídeo desenhar a cena com muito menos chamadas. Subárvores marcadas com
// userData.dinamico (peças que giram, mangueiras redesenhadas…) e as de "excluir" ficam de fora.
export function fundir(raiz, excluir = []) {
  raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), lotes = new Map();
  const visita = (o) => {
    if (o !== raiz && (o.userData.dinamico || excluir.includes(o) || !o.visible)) return;
    const g = o.geometry;
    if (o.isMesh && !o.isInstancedMesh && !o.children.length && !Array.isArray(o.material) && g && g.attributes.position && g.attributes.normal && g.attributes.uv) {
      const k = o.material.uuid + (o.castShadow ? 'c' : '-') + (o.receiveShadow ? 'r' : '-') + (o.userData.semAO ? 'a' : '-') + (o.renderOrder || 0);
      if (!lotes.has(k)) lotes.set(k, []);
      lotes.get(k).push(o);
    }
    for (const c of o.children) visita(c);
  };
  visita(raiz);
  const M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const lista of lotes.values()) {
    if (lista.length < 2) continue;
    let nv = 0, ni = 0;
    for (const m of lista) { const p = m.geometry.attributes.position.count; nv += p; ni += m.geometry.index ? m.geometry.index.count : p; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    for (const m of lista) {
      M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M); pos[(ov + i) * 3] = v.x; pos[(ov + i) * 3 + 1] = v.y; pos[(ov + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor[(ov + i) * 3] = v.x; nor[(ov + i) * 3 + 1] = v.y; nor[(ov + i) * 3 + 2] = v.z;
        uv[(ov + i) * 2] = u.getX(i); uv[(ov + i) * 2 + 1] = u.getY(i);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.getX(i) + ov; else for (let i = 0; i < p.count; i++) idx[oi++] = ov + i;
      ov += p.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const a = lista[0], junto = new THREE.Mesh(geo, a.material);
    junto.castShadow = a.castShadow; junto.receiveShadow = a.receiveShadow; junto.renderOrder = a.renderOrder; if (a.userData.semAO) junto.userData.semAO = true;
    for (const m of lista) { m.parent.remove(m); m.geometry.dispose(); }
    raiz.add(junto);
  }
  return raiz;
}
