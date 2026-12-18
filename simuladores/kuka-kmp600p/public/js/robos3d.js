// Robô cartesiano de extração da injetora (3 eixos + giro do punho), em escala real. É desenho próprio de um robô de extração típico.
// Os robôs articulados (KR 10, GP25 e UR5e) vêm dos simuladores do HUB: ver robos-hub3d.js.
import * as THREE from 'three';
import { COR, mat, novo, luz, metal, pintado, plastico, som, caixa, caixaR, cil, cilX, cilZ, cone, tubo, torno, placa, parafusos, fundir } from './util3d.js';

const mLar = () => pintado(COR.laranja, 0.36), mEsc = () => plastico(0x1d1f21, 0.5), mMotor = () => mat(0x2a2d30, { metalness: 0.4, roughness: 0.45 }), mAlu = () => metal(0xc3c8cc, 0.35), mCromo = () => metal(0xdfe3e6, 0.12);
// contorno de um elo fundido: círculo r0 na origem, círculo r1 em x = L, ligados pelas tangentes
function elo(L, r0, r1, esp, m, n = 14) {
  const s = new THREE.Shape(), b = Math.asin((r0 - r1) / L);
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + b + (Math.PI - 2 * b) * i / n; const x = r0 * Math.cos(a), y = r0 * Math.sin(a); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - b + (Math.PI + 2 * b) * i / n; s.lineTo(L + r1 * Math.cos(a), r1 * Math.sin(a)); }
  s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -esp / 2);
  return som(new THREE.Mesh(g, m));
}
const motor = (r, h, eixo, x, y, z) => { const g = new THREE.Group(); g.add(cil(r, h, mMotor(), 0, 0, 0, 20)); g.add(cil(r * 1.04, h * 0.16, mat(0x8c1512, { roughness: 0.5 }), 0, h * 0.5, 0, 20)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.add(caixa(0.004, h * 0.6, r * 0.16, mMotor(), (r + 0.003) * Math.cos(a), -h * 0.05, (r + 0.003) * Math.sin(a))).children.at(-1).rotation.y = -a; } g.add(caixaR(r * 0.9, r * 0.7, r * 0.9, mEsc(), r * 0.9, h * 0.25, 0, 0.006)); if (eixo === 'x') g.rotation.z = -Math.PI / 2; if (eixo === 'z') g.rotation.x = Math.PI / 2; if (eixo === '-z') g.rotation.x = -Math.PI / 2; g.position.set(x, y, z); return g; };

// ============================================================================ robô cartesiano de extração (3 eixos + giro do punho), montado sobre a injetora
// origem: início da viga, face de baixo. A viga corre em +x; o braço vertical desce em -y; o eixo de avanço vai em +z.
export function criarCartesiano({ comp = 2.6 }) {
  const g = new THREE.Group(), alu = mAlu(), esc = mEsc(), lar = mLar(), fx = new THREE.Group(); g.add(fx);
  fx.add(caixaR(comp, 0.17, 0.14, alu, comp / 2, 0.085, 0, 0.01)); for (const yy of [0.03, 0.14]) fx.add(caixa(comp - 0.06, 0.016, 0.012, mCromo(), comp / 2, yy, 0.074)); fx.add(caixa(comp - 0.06, 0.02, 0.014, mat(0x4a4e52, { metalness: 0.7, roughness: 0.4 }), comp / 2, 0.085, 0.074));
  for (const xx of [0, comp]) fx.add(caixaR(0.03, 0.2, 0.17, lar, xx, 0.085, 0, 0.008));
  fx.add(caixa(comp - 0.1, 0.012, 0.11, alu, comp / 2, 0.176, -0.02)); fx.add(caixaR(comp * 0.55, 0.05, 0.085, plastico(0x16181a, 0.6), comp * 0.32, 0.207, -0.02, 0.012));
  fx.add(caixaR(0.3, 0.34, 0.16, pintado(0xe6e8ea, 0.4), 0.2, 0.06, -0.16, 0.012)); { const e = placa('X-01 · EXTRAÇÃO', 0.26, 0.05, '#fff', '#f26a1b'); e.position.set(0.2, 0.1, -0.2415); e.rotation.y = Math.PI; fx.add(e); }
  fundir(fx);
  const carro = new THREE.Group(); g.add(carro); const c1 = new THREE.Group(); carro.add(c1);
  c1.add(caixaR(0.3, 0.24, 0.035, lar, 0, 0.085, 0.1, 0.008)); c1.add(motor(0.04, 0.14, 'y', -0.1, 0.27, 0.1)); c1.add(caixaR(0.11, 0.09, 0.78, alu, 0, 0.25, 0.44, 0.008)); for (const s of [-1, 1]) c1.add(caixa(0.012, 0.014, 0.7, mCromo(), s * 0.04, 0.2, 0.46));
  c1.add(caixaR(0.07, 0.04, 0.5, plastico(0x16181a, 0.6), 0.09, 0.3, 0.42, 0.01)); c1.add(tubo([[0.09, 0.3, 0.16], [0.12, 0.33, 0.06], [0.1, 0.24, -0.02], [0.05, 0.21, -0.02]], 0.016, plastico(0x16181a, 0.6)));
  fundir(c1);
  const avanco = new THREE.Group(); carro.add(avanco); const k1 = new THREE.Group(); avanco.add(k1);
  k1.add(caixaR(0.2, 0.3, 0.16, lar, 0, 0.1, 0, 0.012)); k1.add(motor(0.04, 0.13, 'y', 0.06, 0.31, 0.02)); fundir(k1);
  const e1 = new THREE.Group(), e2 = new THREE.Group(); avanco.add(e1, e2);                                     // dois estágios telescópicos
  e1.add(caixaR(0.1, 1.05, 0.1, alu, 0, 0.42, 0, 0.008)); e1.add(caixa(0.012, 1.0, 0.03, mCromo(), 0, 0.42, 0.052)); e1.add(caixaR(0.05, 0.9, 0.03, plastico(0x16181a, 0.6), 0.07, 0.45, 0, 0.008));
  e2.add(caixaR(0.07, 1.05, 0.07, mat(0xaeb4b8, { metalness: 0.8, roughness: 0.3 }), 0, 0.42, 0, 0.006));
  const pulso = new THREE.Group(); pulso.position.y = -0.1; e2.add(pulso); pulso.add(caixaR(0.09, 0.07, 0.09, esc, 0, 0.04, 0, 0.01));
  const eoat = new THREE.Group(); pulso.add(eoat);                                                               // gira 90°: pega de lado no molde, solta de cima na esteira
  eoat.add(caixaR(0.06, 0.02, 0.06, alu, 0, -0.005, 0, 0.004)); eoat.add(caixaR(0.26, 0.018, 0.02, alu, 0, -0.022, 0, 0.004)); eoat.add(caixaR(0.02, 0.018, 0.2, alu, 0, -0.022, 0, 0.004));
  for (const [vx, vz] of [[-0.1, 0], [0.1, 0], [0, -0.08], [0, 0.08]]) { eoat.add(cil(0.006, 0.04, mCromo(), vx, -0.045, vz, 8)); eoat.add(cone(0.01, 0.02, 0.018, plastico(0x1e5fd0, 0.5), vx, -0.072, vz, 14)); }
  eoat.add(tubo([[0.1, -0.03, 0], [0.07, 0.05, 0.05], [0.04, 0.12, 0.04]], 0.004, plastico(0x1e7bff, 0.5)));
  const mao = new THREE.Group(); mao.position.y = -0.082; eoat.add(mao);
  // xc: posição do carro na viga; zk: avanço; yd: quanto a ventosa desce abaixo da viga; giro: 0 = ventosas para baixo, 1 = ventosas de lado (-x)
  function mover(xc, zk, yd, giro) { carro.position.x = xc; avanco.position.z = 0.16 + zk; const d = Math.max(0, yd - 0.182); e1.position.y = -d / 2; e2.position.y = -d; eoat.rotation.z = -giro * Math.PI / 2; }
  mover(0.4, 0, 0.2, 0);
  return { grupo: g, mover, mao };
}
