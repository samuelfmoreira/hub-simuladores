/**
 * PEÇAS — materiais e primitivas compartilhados pela cena (cena.js) e pelo cenário industrial (industria.js).
 * Unidade: metro. Y para cima.
 */
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const EIXO_Y = V(0, 1, 0);
export const BASE = 0.6;                       // cota do fundo do tanque (m)

// ------------------------------------------------------------ materiais
export const mat = (cor, metal = 0.2, rug = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, metalness: metal, roughness: rug, ...extra });
export const ESC = 0.4;                      // os instrumentos foram modelados 2,5× maiores; ESC traz à escala real (carcaça ≈ Ø 110 mm)
export const M = {
  inox: mat(0xc9ced4, 0.9, 0.28), aco: mat(0x8d949c, 0.8, 0.45), escuro: mat(0x2b3037, 0.6, 0.55),
  azulSmar: mat(0x1d5fae, 0.35, 0.45), preto: mat(0x111417, 0.3, 0.6), piso: mat(0x4a4f55, 0.1, 0.9),
  agua: mat(0x2f7fd0, 0.0, 0.35), vapor: mat(0xb5bcc4, 0.85, 0.3), condensado: mat(0x7c858f, 0.8, 0.4),
  verde: mat(0x2e8b57, 0.3, 0.5), vermelho: mat(0xc0392b, 0.3, 0.5), amarelo: mat(0xe0b000, 0.2, 0.6),
  motor: mat(0x2f5f9e, 0.4, 0.5), cobre: mat(0xb87333, 0.9, 0.35), painel: mat(0xd9dcdf, 0.3, 0.6),
  celula: mat(0xc9ced4, 0.9, 0.28), corpoValv: mat(0x8d949c, 0.8, 0.45), ouro: mat(0xd4a017, 0.9, 0.3), placaCi: mat(0x1f7a3a, 0.2, 0.6),
  oleo: mat(0xf2c94c, 0, 0.2, { transparent: true, opacity: 0.35, depthWrite: false }),
  // ---- planta industrial
  tanque: mat(0xbfc5cc, 0.85, 0.36, { side: THREE.DoubleSide }),      // costado em inox escovado
  tuboAgua: mat(0x1f8a4c, 0.35, 0.5),                                 // água: verde (NBR 6493)
  aluminio: mat(0xd5d9de, 0.9, 0.32),                                 // isolamento térmico com capa de alumínio
  concreto: mat(0x777c81, 0.0, 0.95), estrutura: mat(0x3d5a80, 0.5, 0.55), seguranca: mat(0xf2c200, 0.2, 0.55),
  eletro: mat(0xa9b1b9, 0.75, 0.42), azulAr: mat(0x2d6cc0, 0.4, 0.5), armario: mat(0xd7d9d6, 0.3, 0.55), bomba: mat(0x1f4f8f, 0.45, 0.5),
};
// materiais que ficam translúcidos no Raio-X (o que está dentro já existe: só aparece)
export const RAIO_X = [M.azulSmar, M.celula, M.corpoValv, M.tanque];

// ------------------------------------------------------------ peças básicas
export function cil(r, h, m, seg = 28) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.castShadow = true; o.receiveShadow = true; return o; }
export function caixa(x, y, z, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); o.castShadow = true; o.receiveShadow = true; return o; }
export function esfera(r, m) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), m); o.castShadow = true; return o; }
/** cilindro entre dois pontos */
export function entre(a, b, r, m) {
  const d = b.clone().sub(a), o = cil(r, d.length(), m, 20);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(EIXO_Y, d.normalize());
  return o;
}
/** tubulação por uma lista de pontos (trechos retos + curvas esféricas) */
export function tubo(pts, r, m, grupo) {
  for (let i = 0; i < pts.length - 1; i++) {
    grupo.add(entre(pts[i], pts[i + 1], r, m));
    if (i > 0) { const j = esfera(r * 1.02, m); j.position.copy(pts[i]); grupo.add(j); }
  }
}
export function flange(p, eixo, r, m, grupo) {
  const f = cil(r, 0.035, m); f.position.copy(p); f.quaternion.setFromUnitVectors(EIXO_Y, eixo.clone().normalize()); grupo.add(f); return f;
}
