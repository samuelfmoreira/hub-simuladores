/*
 * ============================================================================
 *  CINEMÁTICA DO UR5e  (arquivo compartilhado: servidor Node.js e navegador)
 * ============================================================================
 *  Parâmetros de Denavit-Hartenberg (DH) OFICIAIS da Universal Robots (UR5e):
 *
 *     junta |   theta   |   d [m]   |   a [m]   |  alpha [rad]
 *     ------+-----------+-----------+-----------+-------------
 *       1   |  q1 (Base)|  0.1625   |  0        |   +pi/2
 *       2   |  q2 (Omb.)|  0        | -0.425    |    0
 *       3   |  q3 (Cot.)|  0        | -0.3922   |    0
 *       4   |  q4 (Pu1) |  0.1333   |  0        |   +pi/2
 *       5   |  q5 (Pu2) |  0.0997   |  0        |   -pi/2
 *       6   |  q6 (Pu3) |  0.0996   |  0        |    0
 *
 *  Com todas as juntas em 0 o TCP (sem offset) fica em
 *  X = -817.2 mm, Y = -232.9 mm, Z = 62.8 mm  — exatamente como na PolyScope.
 *
 *  A orientação do TCP é dada como "vetor de rotação" (eixo-ângulo: rx, ry, rz),
 *  que é o formato usado pela UR em URScript, Modbus (403-405) e EtherNet/IP.
 * ============================================================================
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Cinematica = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DH = {
    d: [0.1625, 0, 0, 0.1333, 0.0997, 0.0996],
    a: [0, -0.425, -0.3922, 0, 0, 0],
    alpha: [Math.PI / 2, 0, 0, Math.PI / 2, -Math.PI / 2, 0],
  };

  const NOMES_JUNTAS = ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'];

  // ---------- Matrizes 4x4 (vetor de 16 posições, linha a linha) ----------
  function ident() { return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
  function mul(A, B) {
    const C = new Array(16);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += A[i * 4 + k] * B[k * 4 + j];
        C[i * 4 + j] = s;
      }
    return C;
  }
  // Transformação DH padrão: Rz(theta) * Tz(d) * Tx(a) * Rx(alpha)
  function dhMat(theta, d, a, alpha) {
    const ct = Math.cos(theta), st = Math.sin(theta);
    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    return [
      ct, -st * ca,  st * sa, a * ct,
      st,  ct * ca, -ct * sa, a * st,
      0,   sa,       ca,      d,
      0,   0,        0,       1,
    ];
  }
  function inv(T) { // inversa de transformação homogênea
    const R = [T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]];
    const p = [T[3], T[7], T[11]];
    const Rt = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
    const q = [
      -(Rt[0] * p[0] + Rt[1] * p[1] + Rt[2] * p[2]),
      -(Rt[3] * p[0] + Rt[4] * p[1] + Rt[5] * p[2]),
      -(Rt[6] * p[0] + Rt[7] * p[1] + Rt[8] * p[2]),
    ];
    return [Rt[0], Rt[1], Rt[2], q[0], Rt[3], Rt[4], Rt[5], q[1], Rt[6], Rt[7], Rt[8], q[2], 0, 0, 0, 1];
  }

  // ---------- Vetor de rotação  <->  matriz ----------
  function rotvecParaMat(rx, ry, rz) {
    const th = Math.hypot(rx, ry, rz);
    if (th < 1e-12) return [1,0,0, 0,1,0, 0,0,1];
    const x = rx / th, y = ry / th, z = rz / th;
    const c = Math.cos(th), s = Math.sin(th), C = 1 - c;
    return [
      c + x * x * C,     x * y * C - z * s, x * z * C + y * s,
      y * x * C + z * s, c + y * y * C,     y * z * C - x * s,
      z * x * C - y * s, z * y * C + x * s, c + z * z * C,
    ];
  }
  function matParaRotvec(R) { // R 3x3 (9)
    const tr = R[0] + R[4] + R[8];
    let cosT = (tr - 1) / 2;
    cosT = Math.max(-1, Math.min(1, cosT));
    const th = Math.acos(cosT);
    if (th < 1e-9) return [0, 0, 0];
    if (Math.PI - th < 1e-6) { // perto de 180°: usa diagonal
      const xx = Math.sqrt(Math.max(0, (R[0] + 1) / 2));
      const yy = Math.sqrt(Math.max(0, (R[4] + 1) / 2));
      const zz = Math.sqrt(Math.max(0, (R[8] + 1) / 2));
      let x = xx, y = yy, z = zz;
      if (xx >= yy && xx >= zz) { y = (R[1] + R[3]) / (4 * xx); z = (R[2] + R[6]) / (4 * xx); }
      else if (yy >= zz) { x = (R[1] + R[3]) / (4 * yy); z = (R[5] + R[7]) / (4 * yy); }
      else { x = (R[2] + R[6]) / (4 * zz); y = (R[5] + R[7]) / (4 * zz); }
      const n = Math.hypot(x, y, z);
      return [x / n * th, y / n * th, z / n * th];
    }
    const k = th / (2 * Math.sin(th));
    return [(R[7] - R[5]) * k, (R[2] - R[6]) * k, (R[3] - R[1]) * k];
  }
  function poseParaMat(p) {
    const R = rotvecParaMat(p[3], p[4], p[5]);
    return [R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1];
  }
  function matParaPose(T) {
    const r = matParaRotvec([T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]]);
    return [T[3], T[7], T[11], r[0], r[1], r[2]];
  }

  // ---------- Cinemática direta ----------
  // Retorna os 7 referenciais (0 = base ... 6 = flange) e a pose do TCP.
  function direta(q, tcp) {
    const frames = [ident()];
    let T = ident();
    for (let i = 0; i < 6; i++) {
      T = mul(T, dhMat(q[i], DH.d[i], DH.a[i], DH.alpha[i]));
      frames.push(T);
    }
    const Ttcp = tcp ? mul(T, poseParaMat(tcp)) : T;
    return { frames, flange: T, tcp: Ttcp, pose: matParaPose(Ttcp) };
  }

  // ---------- Jacobiano geométrico (6x6) no TCP ----------
  function jacobiano(q, tcp) {
    const fk = direta(q, tcp);
    const pe = [fk.tcp[3], fk.tcp[7], fk.tcp[11]];
    const J = [];
    for (let i = 0; i < 6; i++) {
      const F = fk.frames[i];
      const z = [F[2], F[6], F[10]];
      const o = [F[3], F[7], F[11]];
      const r = [pe[0] - o[0], pe[1] - o[1], pe[2] - o[2]];
      J.push([
        z[1] * r[2] - z[2] * r[1],
        z[2] * r[0] - z[0] * r[2],
        z[0] * r[1] - z[1] * r[0],
        z[0], z[1], z[2],
      ]); // coluna i
    }
    return { J, fk };
  }

  function det6(M) { // determinante por eliminação (cópia)
    const A = M.map(r => r.slice());
    let d = 1;
    for (let c = 0; c < 6; c++) {
      let p = c;
      for (let r = c + 1; r < 6; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-14) return 0;
      if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; d = -d; }
      d *= A[c][c];
      for (let r = c + 1; r < 6; r++) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 6; k++) A[r][k] -= f * A[c][k];
      }
    }
    return d;
  }
  function resolve6(A, b) { // Gauss com pivotamento
    const M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < 6; c++) {
      let p = c;
      for (let r = c + 1; r < 6; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[p], M[c]] = [M[c], M[p]];
      const piv = M[c][c] || 1e-12;
      for (let r = 0; r < 6; r++) {
        if (r === c) continue;
        const f = M[r][c] / piv;
        for (let k = c; k < 7; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map((r, i) => r[6] / (r[i] || 1e-12));
  }

  // Medida de singularidade: |det(J)| (0 = singular)
  function manipulabilidade(q, tcp) {
    const { J } = jacobiano(q, tcp);
    const Jr = [0, 1, 2, 3, 4, 5].map(l => J.map(col => col[l])); // linhas
    return Math.abs(det6(Jr));
  }

  // ---------- Cinemática inversa numérica (mínimos quadrados amortecidos) ----------
  // Parte de 'semente' (posição atual) e converge para a solução mais próxima,
  // como o controlador faz em movimentos lineares.
  function inversa(alvoPose, semente, tcp, opts) {
    opts = opts || {};
    const maxIt = opts.maxIt || 200, tol = opts.tol || 1e-7;
    const Talvo = poseParaMat(alvoPose);
    let q = semente.slice();
    for (let it = 0; it < maxIt; it++) {
      const { J, fk } = jacobiano(q, tcp);
      const T = fk.tcp;
      const ep = [Talvo[3] - T[3], Talvo[7] - T[7], Talvo[11] - T[11]];
      // erro de orientação: R_alvo * R_atual^T  -> vetor de rotação
      const Ra = [Talvo[0], Talvo[1], Talvo[2], Talvo[4], Talvo[5], Talvo[6], Talvo[8], Talvo[9], Talvo[10]];
      const Rc = [T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]];
      const Re = [];
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          Re.push(Ra[i * 3] * Rc[j * 3] + Ra[i * 3 + 1] * Rc[j * 3 + 1] + Ra[i * 3 + 2] * Rc[j * 3 + 2]);
      const eo = matParaRotvec(Re);
      const e = ep.concat(eo);
      const nerr = Math.hypot(...e);
      if (nerr < tol) return { q, ok: true, erro: nerr, it };
      // DLS: dq = J^T (J J^T + l^2 I)^-1 e
      const lam = opts.lambda !== undefined ? opts.lambda : 0.02;
      const JJt = [];
      for (let r = 0; r < 6; r++) {
        JJt.push([]);
        for (let c = 0; c < 6; c++) {
          let s = 0;
          for (let k = 0; k < 6; k++) s += J[k][r] * J[k][c];
          JJt[r].push(s + (r === c ? lam * lam : 0));
        }
      }
      const y = resolve6(JJt, e);
      let maxStep = 0;
      const dq = [];
      for (let k = 0; k < 6; k++) {
        let s = 0;
        for (let r = 0; r < 6; r++) s += J[k][r] * y[r];
        dq.push(s);
        maxStep = Math.max(maxStep, Math.abs(s));
      }
      const lim = opts.passoMax || 0.3;
      const f = maxStep > lim ? lim / maxStep : 1;
      for (let k = 0; k < 6; k++) q[k] += dq[k] * f;
    }
    const fk = direta(q, tcp);
    const pe = fk.pose;
    const err = Math.hypot(pe[0] - alvoPose[0], pe[1] - alvoPose[1], pe[2] - alvoPose[2]);
    return { q, ok: err < 1e-4, erro: err, it: maxIt };
  }

  // Interpolação de orientação (slerp via vetor de rotação relativo)
  function interpolaPose(p0, p1, s) {
    const R0 = rotvecParaMat(p0[3], p0[4], p0[5]);
    const R1 = rotvecParaMat(p1[3], p1[4], p1[5]);
    // Rrel = R0^T R1
    const Rrel = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        Rrel.push(R0[i] * R1[j] + R0[3 + i] * R1[3 + j] + R0[6 + i] * R1[6 + j]);
    const v = matParaRotvec(Rrel);
    const Rs = rotvecParaMat(v[0] * s, v[1] * s, v[2] * s);
    const R = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        R.push(R0[i * 3] * Rs[j] + R0[i * 3 + 1] * Rs[3 + j] + R0[i * 3 + 2] * Rs[6 + j]);
    const rv = matParaRotvec(R);
    return [
      p0[0] + (p1[0] - p0[0]) * s,
      p0[1] + (p1[1] - p0[1]) * s,
      p0[2] + (p1[2] - p0[2]) * s,
      rv[0], rv[1], rv[2],
    ];
  }
  function anguloEntre(p0, p1) {
    const R0 = rotvecParaMat(p0[3], p0[4], p0[5]);
    const R1 = rotvecParaMat(p1[3], p1[4], p1[5]);
    let tr = 0;
    for (let i = 0; i < 3; i++) tr += R0[i] * R1[i] + R0[3 + i] * R1[3 + i] + R0[6 + i] * R1[6 + i];
    return Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
  }

  // Compor pose: p1 * p2 (pose_trans da URScript)
  function poseTrans(p1, p2) { return matParaPose(mul(poseParaMat(p1), poseParaMat(p2))); }

  return {
    DH, NOMES_JUNTAS, ident, mul, inv, dhMat, direta, inversa, jacobiano, manipulabilidade,
    rotvecParaMat, matParaRotvec, poseParaMat, matParaPose, interpolaPose, anguloEntre, poseTrans,
  };
});
