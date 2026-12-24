/**
 * PEÇAS — materiais e primitivas compartilhados pela cena (cena.js) e pelo cenário industrial (industria.js).
 * Unidade: metro. Y para cima.
 */
import * as THREE from 'three';
import { criarIndustria, B165 } from './industria3d.js';      // peças com medidas de norma (ASME B16.5, ISO 2858)
export const I = criarIndustria(THREE);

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
  celula: mat(0xc9ced4, 0.9, 0.28), corpoValv: mat(0x9aa2a8, 0.55, 0.48), ouro: mat(0xd4a017, 0.9, 0.3), placaCi: mat(0x1f7a3a, 0.2, 0.6),
  oleo: mat(0xf2c94c, 0, 0.2, { transparent: true, opacity: 0.35, depthWrite: false }),
  // ---- planta industrial
  tanque: mat(0xbfc5cc, 0.85, 0.36, { side: THREE.DoubleSide }),      // costado em inox escovado
  tuboAgua: I.tinta(0x1f8a4c, { bumpScale: 0.12 }),                                 // água: verde (NBR 6493)
  aluminio: mat(0xd5d9de, 0.9, 0.32),                                 // isolamento térmico com capa de alumínio
  concreto: mat(0x777c81, 0.0, 0.95), estrutura: mat(0x3d5a80, 0.5, 0.55), seguranca: mat(0xf2c200, 0.2, 0.55),
  eletro: mat(0xa9b1b9, 0.75, 0.42), azulAr: mat(0x2d6cc0, 0.4, 0.5), armario: mat(0xd7d9d6, 0.3, 0.55), bomba: I.tinta(0x1f4f8f),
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
/** tubulação por uma lista de pontos: trechos retos, curvas de raio longo e cordões de solda (só nos tubos de processo) */
export function tubo(pts, r, m, grupo, op = {}) { const g = I.tubo(pts, r, m, { solda: r < 0.02 || m === M.aluminio || m === M.cobre ? false : m, lados: r < 0.02 ? 12 : 28, ...op }); grupo.add(g); return g; }
/** par de flanges ASME B16.5 pelo diâmetro do disco (r); rTubo = raio do tubo que ele une */
export function flange(p, eixo, r, m, grupo, rTubo) {
  let DN = 50, e = 9; for (const k in B165) { const q = Math.abs(B165[k][1] / 2000 - r); if (q < e) { e = q; DN = +k; } }
  const f = I.flangeEm(p, eixo, 0, m, { DN, r: rTubo }); I.fundir(f); grupo.add(f); return f;
}
