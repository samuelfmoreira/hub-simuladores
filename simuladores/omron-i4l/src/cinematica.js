'use strict';
/**
 * Cinemática do SCARA i4L e transformações do V+ (X, Y, Z, yaw, pitch, roll em Euler ZYZ, graus).
 * Juntas: q = [J1 graus, J2 graus, J3 mm (positivo desce), J4 graus (positivo horário visto de cima)].
 * World: origem no centro da base, no plano de fixação; X para a frente, Z para cima.
 * Flange com a ferramenta para baixo: TRANS(x, y, z, 0, 180, r), com r = 180 − (J1 + J2 − J4).
 */
const D = Math.PI / 180;
const norm180 = (a) => { a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; };

// ---- matrizes 4x4 homogêneas, guardadas como {R:[9], p:[3]}
function matDeTrans(t) {
  const cy = Math.cos(t.y * D), sy = Math.sin(t.y * D), cp = Math.cos(t.p * D), sp = Math.sin(t.p * D), cr = Math.cos(t.r * D), sr = Math.sin(t.r * D);
  // R = Rz(y) · Ry(p) · Rz(r)
  return { R: [cy * cp * cr - sy * sr, -cy * cp * sr - sy * cr, cy * sp,
               sy * cp * cr + cy * sr, -sy * cp * sr + cy * cr, sy * sp,
               -sp * cr, sp * sr, cp], p: [t.x, t.Y, t.z] };
}
function transDeMat(m) {
  const R = m.R; let y, p, r;
  const sp = Math.hypot(R[2], R[5]);
  if (sp < 1e-9) {                       // p = 0 ou 180: yaw e roll se confundem; o V+ põe tudo no roll
    y = 0;
    if (R[8] > 0) { p = 0; r = Math.atan2(R[3], R[0]) / D; }
    else { p = 180; r = Math.atan2(R[3], -R[0]) / D; }
  } else { p = Math.atan2(sp, R[8]) / D; y = Math.atan2(R[5], R[2]) / D; r = Math.atan2(R[7], -R[6]) / D; }
  return T(m.p[0], m.p[1], m.p[2], y, p, r);
}
function mul(a, b) {
  const A = a.R, B = b.R, R = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  const p = [0, 1, 2].map((i) => A[i * 3] * b.p[0] + A[i * 3 + 1] * b.p[1] + A[i * 3 + 2] * b.p[2] + a.p[i]);
  return { R, p };
}
function inv(a) {
  const A = a.R, R = [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
  return { R, p: [0, 1, 2].map((i) => -(R[i * 3] * a.p[0] + R[i * 3 + 1] * a.p[1] + R[i * 3 + 2] * a.p[2])) };
}
/** location do V+ */
function T(x = 0, Y = 0, z = 0, y = 0, p = 0, r = 0) { return { t: 'trans', x, Y, z, y, p, r }; }
const NULO = () => T(0, 0, 0, 0, 0, 0);
const compor = (a, b) => transDeMat(mul(matDeTrans(a), matDeTrans(b)));
const inverso = (a) => transDeMat(inv(matDeTrans(a)));
const ehNulo = (t) => !t || (Math.abs(t.x) + Math.abs(t.Y) + Math.abs(t.z) + Math.abs(t.y) + Math.abs(t.p) + Math.abs(t.r)) < 1e-9;

/** direta: juntas -> location da flange */
function direta(M, q) {
  const a1 = q[0] * D, a12 = (q[0] + q[1]) * D;
  const phi = q[0] + q[1] - q[3];
  return T(M.L1 * Math.cos(a1) + M.L2 * Math.cos(a12), M.L1 * Math.sin(a1) + M.L2 * Math.sin(a12), M.zTopo - q[2], 0, 180, norm180(180 - phi));
}
/** posição do cotovelo (eixo da junta 2), para desenho e colisão */
function cotovelo(M, q) { return [M.L1 * Math.cos(q[0] * D), M.L1 * Math.sin(q[0] * D)]; }

/**
 * inversa: location da flange -> juntas. righty = true (cotovelo do lado −Y com o braço em +X: J2 > 0).
 * qRef = juntas atuais (escolhe a volta de J4 mais próxima). Devolve { q } ou { erro, junta }.
 */
function inversa(M, loc, righty, qRef, lim) {
  const m = matDeTrans(loc);
  const x = m.p[0], y = m.p[1], z = m.p[2];
  const phi = Math.atan2(m.R[3], m.R[0]) / D;          // direção do eixo X da ferramenta no plano
  const r2 = x * x + y * y;
  let c2 = (r2 - M.L1 * M.L1 - M.L2 * M.L2) / (2 * M.L1 * M.L2);
  if (c2 > 1 + 1e-9 || c2 < -1 - 1e-9) return { erro: 'alcance' };
  c2 = Math.max(-1, Math.min(1, c2));
  let j2 = Math.acos(c2) / D; if (!righty) j2 = -j2;
  const j1 = norm180((Math.atan2(y, x) - Math.atan2(M.L2 * Math.sin(j2 * D), M.L1 + M.L2 * Math.cos(j2 * D))) / D);
  const j3 = M.zTopo - z;
  let j4 = j1 + j2 - phi;
  const ref = qRef ? qRef[3] : 0;
  j4 = ref + norm180(j4 - ref);                          // volta mais próxima da atual
  const L = lim || limites(M);
  if (j4 > L[3][1]) j4 -= 360; if (j4 < L[3][0]) j4 += 360;
  const q = [j1, j2, j3, j4];
  const f = foraDeFaixa(q, L);
  if (f) return { erro: 'faixa', junta: f, q };
  return { q };
}
function limites(M, batentes) {
  const b = batentes || {};
  return [[-(b.j1 || M.limJ1), (b.j1 || M.limJ1)], [-(b.j2 || M.limJ2), (b.j2 || M.limJ2)], [0, M.curso - (b.j3 || 0)], [-M.limJ4, M.limJ4]];
}
function foraDeFaixa(q, L) {
  for (let i = 0; i < 4; i++) if (q[i] < L[i][0] - 1e-6 || q[i] > L[i][1] + 1e-6) return i + 1;
  return 0;
}
/** DECOMPOSE: [x, y, z, yaw, pitch, roll] */
const decompor = (t) => [t.x, t.Y, t.z, t.y, t.p, t.r];
const distancia = (a, b) => Math.hypot(a.x - b.x, a.Y - b.Y, a.z - b.z);

module.exports = { D, norm180, T, NULO, compor, inverso, ehNulo, direta, inversa, cotovelo, limites, foraDeFaixa, decompor, distancia, matDeTrans, transDeMat, mul, inv };
