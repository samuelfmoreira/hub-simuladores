/*
 * Cabos e mangueiras sobre a mesa, do jeito que se monta numa célula de verdade:
 *  - nada flutua nem atravessa o tampo: o trecho que chega à mesa fica apoiado nela;
 *  - o cabo termina num PASSA-CABOS (furo no tampo com anel de borracha) e desce
 *    para a canaleta embaixo da mesa, em vez de acabar "cortado" em cima da mesa;
 *  - abraçadeiras com base adesiva prendem os trechos longos.
 */
import { THREE, tubo, cil, cx, semSombra } from './base.js';
import { MAT } from './materiais.js';

const ANEL = MAT.plasticoPreto;
const FURO = MAT.breu;

// pts: do equipamento até o centro do passa-cabos (último ponto). zMesa: tampo no sistema local.
// opcoes.abracadeiras: índices de pontos (de pts) onde vai uma abraçadeira apoiada na mesa.
// opcoes.passa = false: só apoia na mesa (para quem já entra em outra peça, como uma canaleta).
// abraçadeira (cinta plástica) bem justa em volta de um perfil ou haste e do cabo: retângulo [x0,x1]×[y0,y1] na altura z
export function cinta(x0, x1, y0, y1, z, e = 0.0009, h = 0.0035) {
  const g = new THREE.Group(), w = x1 - x0, d = y1 - y0;
  g.add(cx(w + 2 * e, e, h, MAT.plasticoPreto, [(x0 + x1) / 2, y0 - e / 2, z])); g.add(cx(w + 2 * e, e, h, MAT.plasticoPreto, [(x0 + x1) / 2, y1 + e / 2, z]));
  g.add(cx(e, d, h, MAT.plasticoPreto, [x0 - e / 2, (y0 + y1) / 2, z])); g.add(cx(e, d, h, MAT.plasticoPreto, [x1 + e / 2, (y0 + y1) / 2, z]));
  g.add(cx(0.003, 0.004, h * 1.1, MAT.plasticoPreto, [x1 + e + 0.0015, (y0 + y1) / 2, z]));       // cabeça da cinta
  return g;
}
export function caboMesa(pts, r, mat, opcoes = {}) {
  const { zMesa = 0, passa = true, abracadeiras = [], seg = 40 } = opcoes;
  const g = new THREE.Group();
  const P = pts.map(p => [p[0], p[1], Math.max(p[2], zMesa + r)]);
  if (passa) {
    const [ex, ey] = P[P.length - 1], a = P[P.length - 2];
    const dx = ex - a[0], dy = ey - a[1], n = Math.hypot(dx, dy) || 1;
    P[P.length - 1] = [ex - dx / n * 0.014, ey - dy / n * 0.014, zMesa + r];     // chega deitado…
    P.push([ex - dx / n * 0.003, ey - dy / n * 0.003, zMesa + r * 0.4], [ex, ey, zMesa - 0.02], [ex, ey, zMesa - 0.06]);   // …e desce pelo furo
    const R = Math.max(0.008, r * 2.8);
    const anel = new THREE.Mesh(new THREE.TorusGeometry(R, Math.max(0.0018, R * 0.22), 8, 28), ANEL);
    anel.position.set(ex, ey, zMesa + 0.0012); anel.castShadow = false; anel.receiveShadow = true; g.add(anel);
    g.add(semSombra(cil(R * 0.97, 0.0012, FURO, 'z', [ex, ey, zMesa + 0.0004], 24)));
  }
  g.add(tubo(P, r, mat, seg));
  for (const i of abracadeiras) {
    const p = P[i], q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(i - 1, 0)];
    const ang = Math.atan2(q[1] - o[1], q[0] - o[0]);
    const b = new THREE.Group(); b.position.set(p[0], p[1], zMesa); b.rotation.z = ang;
    b.add(cx(0.014, 0.014, 0.0025, MAT.plasticoPreto, [0, 0, 0.00125], 0.001));                       // base adesiva
    const cinta = new THREE.Mesh(new THREE.TorusGeometry(r + 0.0009, 0.0008, 6, 16), MAT.plasticoPreto);
    cinta.rotation.y = Math.PI / 2;                                   // anel em volta do cabo (perpendicular a ele)
    cinta.position.set(0, 0, 0.0025 + r); b.add(cinta);
    b.add(cx(0.0035, 0.004, 0.003, MAT.plasticoPreto, [0, r + 0.0018, 0.0035 + r * 0.4]));           // cabeça da cinta
    g.add(b);
  }
  return g;
}
