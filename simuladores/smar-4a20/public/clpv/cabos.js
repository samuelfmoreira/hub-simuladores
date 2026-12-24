// Cabos de painel com cara de cabo de verdade: capa de PVC, terminal ilhós com colarinho, anilha escrita e curva com raio.
// O caminho é uma lista de pontos; os cantos são arredondados como fio dobrado à mão.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Arredonda os cantos de um caminho: raio r (m), n pontos por canto. */
export function arredonda(pts, r = 0.009, n = 5) {
  const P = pts.map((p) => (p.isVector3 ? p : V(...p))), s = [P[0].clone()];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], u = a.clone().sub(b), v = c.clone().sub(b), lu = u.length(), lv = v.length(); if (lu < 1e-6 || lv < 1e-6) continue;
    const k = Math.min(r, lu * 0.48, lv * 0.48), A = b.clone().addScaledVector(u, k / lu), B = b.clone().addScaledVector(v, k / lv);
    for (let j = 0; j <= n; j++) { const t = j / n, q = 1 - t; s.push(V(q * q * A.x + 2 * q * t * b.x + t * t * B.x, q * q * A.y + 2 * q * t * b.y + t * t * B.y, q * q * A.z + 2 * q * t * b.z + t * t * B.z)); }
  }
  s.push(P[P.length - 1].clone()); return s;
}
/** Curva solta (cabo pendurado, ponta de prova): passa pelos pontos com Catmull-Rom. */
export const solta = (pts, n = 40) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), false, 'centripetal').getPoints(n);
/** Tubo que segue os pontos dados (os pontos podem ter espaçamento desigual: mais nos cantos, menos nas retas). */
export function geoTubo(P, r, lados = 8) {
  const n = P.length, pos = new Float32Array(n * (lados + 1) * 3), nor = new Float32Array(n * (lados + 1) * 3), uv = new Float32Array(n * (lados + 1) * 2), idx = [], T = V(), N = V(), B = V(), ant = V(), q = new THREE.Quaternion(); let L = 0;
  const tang = (i, o) => o.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); tang(0, T); N.set(0, 0, 1); if (Math.abs(T.z) > 0.9) N.set(1, 0, 0); N.addScaledVector(T, -N.dot(T)).normalize(); ant.copy(T);
  for (let i = 0; i < n; i++) {
    tang(i, T); if (i) { q.setFromUnitVectors(ant, T); N.applyQuaternion(q); N.addScaledVector(T, -N.dot(T)).normalize(); L += P[i].distanceTo(P[i - 1]); } ant.copy(T); B.crossVectors(T, N);
    for (let j = 0; j <= lados; j++) { const a = (j / lados) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * (lados + 1) + j, nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s; nor.set([nx, ny, nz], k * 3); pos.set([P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r], k * 3); uv.set([L / (r * 6.28), j / lados], k * 2); }
    if (i) for (let j = 0; j < lados; j++) { const a = (i - 1) * (lados + 1) + j, b = i * (lados + 1) + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Junta várias geometrias indexadas numa só (tudo o que é fixo no painel vira poucas malhas). */
export function junta(gs) {
  let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let a = 0, b = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, a * 3); nor.set(g.attributes.normal.array, a * 3); uv.set(g.attributes.uv.array, a * 2); const I = g.index.array; for (let i = 0; i < I.length; i++) idx[b + i] = I[i] + a; a += g.attributes.position.count; b += I.length; g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
/** Materiais e acessórios: criarCabos(kit) devolve pvc(cor), terra, ilhos(pai,x,y,z,s,cor), anilha(pai,ponto,texto). */
export function criarCabos(K) {
  const cache = new Map(), pvc = (cor) => { if (!cache.has(cor)) cache.set(cor, new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 })); return cache.get(cor); };
  const texTerra = K.textura((g, W, H) => { g.fillStyle = '#e3c400'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f8f38'; g.fillRect(0, 0, W, H * 0.62); }, 16, 32, [1, 1]), terra = new THREE.MeshPhysicalMaterial({ map: texTerra, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const estanho = new THREE.MeshStandardMaterial({ color: 0xd8dadb, metalness: 0.95, roughness: 0.28 }), gPino = new THREE.CylinderGeometry(0.00075, 0.00085, 0.0085, 10), gCol = new THREE.CylinderGeometry(0.00125, 0.00185, 0.0062, 14), gAn = new THREE.CylinderGeometry(0.00205, 0.00205, 0.0125, 16);
  /** Terminal ilhós: pino estanhado que entra no borne e colarinho colorido. s = 1 (fio sai para cima) ou -1. */
  function ilhos(pai, x, y, z, s, cor) { const p = new THREE.Mesh(gPino, estanho), c = new THREE.Mesh(gCol, pvc(cor)); p.position.set(x, y + s * 0.0005, z); c.position.set(x, y + s * 0.0062, z); if (s < 0) c.rotation.z = Math.PI; p.castShadow = c.castShadow = true; pai.add(p, c); return [p, c]; }
  const rot = new Map();
  function texto(t) { if (!rot.has(t)) { const tx = K.textura((g, W, H) => { g.fillStyle = '#f7f6ee'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5); g.fillStyle = '#15171a'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const u of [0, 0.5, 1]) { g.save(); g.translate(u * W, H / 2); g.rotate(-Math.PI / 2); g.font = `700 ${t.length > 4 ? 32 : 40}px Arial, Helvetica, sans-serif`; g.fillText(t, 0, 2, H - 16); g.restore(); } }, 192, 128); tx.wrapS = THREE.RepeatWrapping; rot.set(t, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 })); } return rot.get(t); }
  /** Anilha de identificação no fio, com o número escrito. dir = direção do fio naquele ponto. */
  function anilha(pai, p, t, dir) { const m = new THREE.Mesh(gAn, texto(t)); m.position.copy(p); if (dir) m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.y < 0 ? dir.clone().negate() : dir); m.castShadow = true; pai.add(m); return m; }
  return { pvc, terra, estanho, ilhos, anilha };
}
