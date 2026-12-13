'use strict';
/**
 * Cinemática do Yaskawa MOTOMAN GP25 (YR-1-06VXH25-A00), em mm e graus.
 *
 * Fontes:
 *  - ficha técnica Yaskawa MOTOMAN GP25: carga 25 kg, alcance horizontal 1730 mm, vertical 3089 mm, repetibilidade
 *    ±0,02 mm; faixas S ±180°, L +155°/−105°, U +160°/−86°, R ±200°, B ±150°, T ±455°; velocidades máximas
 *    S 210, L 210, U 265, R 420, B 420, T 885 °/s;
 *  - pacote motoman_gp25_support da ROS-Industrial (mantido com a Yaskawa Motoman): cotas das juntas
 *    505 / 150 / 760 / 795 + 200 / 100 mm, sentidos dos eixos e o frame tool0 (Rx 180°, Ry −90°).
 *    Conferência das cotas: 150 + 760 + raiz(795² + 200²) = 1729,8 mm = alcance de 1730 mm da ficha.
 *
 * Convenções Yaskawa:
 *  - coordenadas do ROBÔ (ROBOT): origem no cruzamento do eixo S com o plano do eixo L (505 mm acima da base de fixação),
 *    X para a frente, Y para a esquerda, Z para cima;
 *  - posição zero (todos os pulsos em 0): braço L na vertical, antebraço U na horizontal, flange apontando para a frente;
 *  - S+ gira para a esquerda (anti-horário visto de cima), L+ inclina o braço para a frente, U+ levanta o antebraço,
 *    B+ levanta o punho;
 *  - orientação Rx, Ry, Rz = giros em torno de X, Y, Z fixos (R = Rz·Ry·Rx). Na posição zero a tela mostra
 *    Rx 180°, Ry −90°, Rz 0° com a ferramenta 0 (flange).
 * Nos frames internos os campos a, b, c são Rz, Ry, Rx (a mesma matriz), para reaproveitar o planejador de movimento.
 * Sem Math.random / Date.now: o mesmo cálculo roda no Node (núcleo) e nos testes.
 */
const D2R = Math.PI / 180, R2D = 180 / Math.PI;

const ROBO = {
  modelo: 'MOTOMAN GP25', tipo: 'YR-1-06VXH25-A00', familia: 'GP (General Purpose)', controlador: 'YRC1000', software: 'YAS4.xx (arco)',
  h0: 505, a1: 150, l2: 760, a3: 200, l4: 795, d6: 100,                  // cotas (mm); h0 = altura da origem ROBOT sobre a base de fixação
  lim: [[-180, 180], [-105, 155], [-86, 160], [-200, 200], [-150, 150], [-455, 455]],   // limites de pulso (°)
  vmax: [210, 210, 265, 420, 420, 885],                                  // °/s
  home: [0, -25, -10, 0, -70, 0],                                        // posição de trabalho (work home): tocha recolhida, bocal para baixo
  zero: [0, 0, 0, 0, 0, 0],
  nomes: ['S', 'L', 'U', 'R', 'B', 'T'],
  // pulsos por grau: valores REPRESENTATIVOS (os reais são parâmetros de cada robô e não estão na ficha pública)
  ppg: [1435.4, 1300.4, 1422.2, 969.9, 980.2, 454.7],
  cargaNominal: 25, alcance: 1730,
};

// ---------------------------------------------------------------- matrizes 3x3 (linha a linha) e vetores
const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
function rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
function mm(A, B) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return r;
}
function mv(A, v) { return [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]; }
function tr(A) { return [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]]; }
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norma = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const n = norma(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

// ---------------------------------------------------------------- frames {p, R}; a, b, c = Rz, Ry, Rx
function abcR(a, b, c) { return mm(mm(rotZ(a * D2R), rotY(b * D2R)), rotX(c * D2R)); }
function Rabc(R) {
  const cb = Math.hypot(R[0], R[3]);
  if (cb < 1e-9) { const b = R[6] < 0 ? 90 : -90; return [0, b, Math.atan2(R[6] < 0 ? R[1] : -R[1], R[4]) * R2D]; }
  return [Math.atan2(R[3], R[0]) * R2D, Math.atan2(-R[6], cb) * R2D, Math.atan2(R[7], R[8]) * R2D];
}
function frame(x = 0, y = 0, z = 0, a = 0, b = 0, c = 0) { return { p: [x, y, z], R: abcR(a, b, c) }; }
function fMul(F, G) { return { p: add(F.p, mv(F.R, G.p)), R: mm(F.R, G.R) }; }
function fInv(F) { const Rt = tr(F.R); return { p: esc(mv(Rt, F.p), -1), R: Rt }; }
function fParaPos(F) { const [a, b, c] = Rabc(F.R); return { x: F.p[0], y: F.p[1], z: F.p[2], a, b, c }; }
function posParaF(P) { return frame(P.x, P.y, P.z, P.a, P.b, P.c); }
/** frame a partir do eixo Z (direção de aproximação) e de uma dica para o eixo X */
function frameZX(p, z, xDica) { const Z = unit(z); let X = sub(xDica, esc(Z, dot(xDica, Z))); if (norma(X) < 1e-6) X = Math.abs(Z[2]) < 0.9 ? cruz([0, 0, 1], Z) : [1, 0, 0]; X = unit(X); const Y = cruz(Z, X); return { p: p.slice(), R: [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]] }; }

// quaternions para interpolar a orientação (MOVL / MOVC)
function Rquat(R) {
  const t = R[0] + R[4] + R[8]; let w, x, y, z;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (R[7] - R[5]) / s; y = (R[2] - R[6]) / s; z = (R[3] - R[1]) / s; }
  else if (R[0] > R[4] && R[0] > R[8]) { const s = Math.sqrt(1 + R[0] - R[4] - R[8]) * 2; w = (R[7] - R[5]) / s; x = s / 4; y = (R[1] + R[3]) / s; z = (R[2] + R[6]) / s; }
  else if (R[4] > R[8]) { const s = Math.sqrt(1 + R[4] - R[0] - R[8]) * 2; w = (R[2] - R[6]) / s; x = (R[1] + R[3]) / s; y = s / 4; z = (R[5] + R[7]) / s; }
  else { const s = Math.sqrt(1 + R[8] - R[0] - R[4]) * 2; w = (R[3] - R[1]) / s; x = (R[2] + R[6]) / s; y = (R[5] + R[7]) / s; z = s / 4; }
  return [w, x, y, z];
}
function quatR(q) {
  const [w, x, y, z] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
function unitQ(q) { const n = Math.hypot(...q) || 1; return q.map((v) => v / n); }
function slerp(Ra, Rb, t) {
  const a = Rquat(Ra); let b = Rquat(Rb);
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > 0.9999) return quatR(unitQ(a.map((v, i) => v + (b[i] - v) * t)));
  const th = Math.acos(d), s = Math.sin(th), ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
  return quatR(a.map((v, i) => v * ka + b[i] * kb));
}
function anguloEntre(Ra, Rb) { const R = mm(tr(Ra), Rb); return Math.acos(Math.max(-1, Math.min(1, (R[0] + R[4] + R[8] - 1) / 2))) * R2D; }
function rotEixo(eixo, angRad) {       // Rodrigues
  const [x, y, z] = unit(eixo), c = Math.cos(angRad), s = Math.sin(angRad), C = 1 - c;
  return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C];
}

// frame tool0 (flange) em relação ao elo T: Rx 180°, Ry −90° (como no controlador)
const RF = mm(rotY(-Math.PI / 2), rotX(Math.PI)), RFt = tr(RF);

// ---------------------------------------------------------------- cinemática direta
/** q = [S, L, U, R, B, T] em graus -> frame da flange (tool0) em ROBOT (+ ombro, cotovelo e punho para colisão) */
function direta(q) {
  const g = ROBO, R1 = rotZ(q[0] * D2R);
  const p2 = mv(R1, [g.a1, 0, 0]);
  const R2 = mm(R1, rotY(q[1] * D2R));
  const p3 = add(p2, mv(R2, [0, 0, g.l2]));
  const R3 = mm(R1, rotY((q[1] - q[2]) * D2R));
  const pw = add(p3, mv(R3, [g.l4, 0, g.a3]));
  const R6 = mm(mm(mm(R3, rotX(-q[3] * D2R)), rotY(-q[4] * D2R)), rotX(-q[5] * D2R));
  const pf = add(pw, mv(R6, [g.d6, 0, 0]));
  return { p: pf, R: mm(R6, RF), ombro: p2, cotovelo: p3, punho: pw, R3 };
}

const dentro = (q) => q.every((v, i) => v >= ROBO.lim[i][0] - 1e-6 && v <= ROBO.lim[i][1] + 1e-6);
function aproximar(v, ref, lim) {      // soma voltas de 360° para ficar perto da referência, dentro do limite
  while (v - ref > 180) v -= 360; while (v - ref < -180) v += 360;
  if (v > lim[1] && v - 360 >= lim[0]) v -= 360; if (v < lim[0] && v + 360 <= lim[1]) v += 360;
  return v;
}

// ---------------------------------------------------------------- cinemática inversa (analítica, 8 soluções)
/** frame da flange -> eixos mais próximos de qRef. Devolve { q } ou { erro: 'alcance' | 'limite', eixo, sinal } */
function inversa(F, qRef) {
  const g = ROBO, R6 = mm(F.R, RFt);
  const pw = sub(F.p, mv(R6, [g.d6, 0, 0]));
  const L1 = g.l2, L2 = Math.hypot(g.l4, g.a3), phi = Math.atan2(g.a3, g.l4);
  const th = Math.atan2(pw[1], pw[0]);
  let melhor = null, quaseLim = null, algumAlcance = false;
  for (const frente of [true, false]) {
    const t1 = frente ? th : th + Math.PI;
    const s = aproximar(t1 * R2D, qRef[0], g.lim[0]);
    const r = pw[0] * Math.cos(t1) + pw[1] * Math.sin(t1) - g.a1, h = pw[2];
    const cg = (r * r + h * h - L1 * L1 - L2 * L2) / (2 * L1 * L2);
    if (cg < -1 || cg > 1) continue;
    algumAlcance = true;
    for (const sg of [-1, 1]) {
      const gam = sg * Math.acos(cg);                                // ângulo do braço L até o vetor do antebraço
      const e1 = Math.atan2(h, r) - Math.atan2(L2 * Math.sin(gam), L1 + L2 * Math.cos(gam));   // elevação do braço L
      const l = aproximar(90 - e1 * R2D, qRef[1], g.lim[1]);
      const u = aproximar(90 + (gam - phi) * R2D, qRef[2], g.lim[2]);
      const R3 = mm(rotZ(t1), rotY((l - u) * D2R));
      const W = mm(tr(R3), R6);                                      // = Rx(−R)·Ry(−B)·Rx(−T)
      const sb = Math.hypot(W[1], W[2]);
      const cand = [];
      if (sb < 1e-7) {                                               // singularidade do punho (B = 0): R e T somam
        const tot = Math.atan2(W[7], W[4]) * R2D;                    // = −(R + T)
        cand.push([qRef[3], 0, -tot - qRef[3]]);
      } else {
        cand.push([-Math.atan2(W[3], -W[6]) * R2D, -Math.atan2(sb, W[0]) * R2D, -Math.atan2(W[1], W[2]) * R2D]);
        cand.push([-Math.atan2(-W[3], W[6]) * R2D, Math.atan2(sb, W[0]) * R2D, -Math.atan2(-W[1], -W[2]) * R2D]);
      }
      for (const c of cand) {
        const q = [s, l, u, aproximar(c[0], qRef[3], g.lim[3]), c[1], aproximar(c[2], qRef[5], g.lim[5])];
        let custo = 0; for (let i = 0; i < 6; i++) custo += Math.abs(q[i] - qRef[i]) * (i < 3 ? 2 : 1);
        if (dentro(q)) { if (!melhor || custo < melhor.custo) melhor = { q, custo }; }
        else if (!quaseLim || custo < quaseLim.custo) {
          const i = q.findIndex((v, k) => v < g.lim[k][0] - 1e-6 || v > g.lim[k][1] + 1e-6);
          quaseLim = { custo, eixo: i + 1, sinal: q[i] > g.lim[i][1] ? '+' : '-' };
        }
      }
    }
  }
  if (melhor) return { q: melhor.q };
  if (!algumAlcance) return { erro: 'alcance' };
  return { erro: 'limite', eixo: quaseLim ? quaseLim.eixo : 0, sinal: quaseLim ? quaseLim.sinal : '' };
}

/** "TYPE" (figura) da posição cartesiana, como o controlador mostra: FRONT/BACK, UP/DOWN, FLIP/NO FLIP */
function figura(q) {
  const f = direta(q), t1 = q[0] * D2R;
  const xl = f.punho[0] * Math.cos(t1) + f.punho[1] * Math.sin(t1);
  return { front: xl >= 0, up: q[2] < 90 - Math.atan2(ROBO.a3, ROBO.l4) * R2D, flip: q[4] >= 0, r180: Math.abs(q[3]) < 180, t180: Math.abs(q[5]) < 180, s180: Math.abs(q[0]) < 180 };
}
const pulsos = (q) => q.map((v, i) => Math.round(v * ROBO.ppg[i]));

/** círculo por 3 pontos: centro, normal, raio e ângulos de p0 a p1 e a p2 (rad). null se colineares */
function circulo(p0, p1, p2) {
  const a = sub(p1, p0), b = sub(p2, p0), n = cruz(a, b), n2 = dot(n, n);
  if (n2 < 1e-6) return null;
  const c = add(p0, esc(add(esc(cruz(n, a), dot(b, b)), esc(cruz(b, n), dot(a, a))), 1 / (2 * n2)));
  const nu = unit(n), r0 = sub(p0, c), raio = norma(r0);
  const ang = (p) => { const v = sub(p, c); let t = Math.atan2(dot(cruz(r0, v), nu), dot(r0, v)); if (t < 0) t += 2 * Math.PI; return t; };
  return { c, n: nu, raio, r0, ang1: ang(p1), ang: ang(p2) };
}

module.exports = { ROBO, D2R, R2D, I3, rotX, rotY, rotZ, mm, mv, tr, add, sub, esc, dot, cruz, norma, unit, abcR, Rabc, frame, frameZX, fMul, fInv, fParaPos, posParaF,
  slerp, anguloEntre, rotEixo, direta, inversa, dentro, figura, pulsos, circulo };
