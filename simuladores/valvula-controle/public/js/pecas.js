// Peças do conjunto: válvula globo, atuador de diafragma, posicionador e filtro regulador.
// Escala: 1 unidade = 1 mm. Origem do conjunto: linha de centro da tubulação, eixo da haste em Y.
import * as THREE from 'three';
import { criarIndustria } from './industria3d.js';          // peças com medidas de norma, em metros
export const I = criarIndustria(THREE);
/** Peça da biblioteca (metros) pronta para a cena em milímetros. */
export const emMm = (g, manter) => { I.fundir(g, manter); const o = new THREE.Group(); o.scale.setScalar(1000); o.add(g); return o; };

export const CURSO = 19.05;                                   // mm (3/4")
export const plano = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);   // plano de corte (desligado = longe)

const D = THREE.DoubleSide;
const std = (cor, o) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, side: D }, o));
const fis = (cor, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color: cor, side: D }, o));
export const M = {
  azul: fis(0x1b5cc0, { roughness: 0.34, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
  azulC: fis(0x1b5cc0, { roughness: 0.34, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.3, clippingPlanes: [plano] }),
  secao: std(0x9aa4ae, { roughness: 0.55, metalness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  borrachaC: std(0x0e0f10, { roughness: 0.92, metalness: 0, clippingPlanes: [plano] }),
  cinza: std(0xc4c9cc, { roughness: 0.5, metalness: 0.3 }),
  cinzaEsc: std(0x4a4f55, { roughness: 0.6, metalness: 0.4 }),
  inox: std(0xd4d8dc, { roughness: 0.22, metalness: 0.95 }),
  inoxC: std(0xd4d8dc, { roughness: 0.22, metalness: 0.95, clippingPlanes: [plano] }),
  verdeC: std(0x1c8a47, { roughness: 0.42, metalness: 0.15, clippingPlanes: [plano] }),
  aco: std(0x7d838a, { roughness: 0.42, metalness: 0.9 }),
  zinco: std(0xbfa85a, { roughness: 0.32, metalness: 0.85 }),
  latao: std(0xc8a548, { roughness: 0.3, metalness: 0.92 }),
  cobre: std(0xb8693a, { roughness: 0.4, metalness: 0.85 }),
  preto: std(0x17191c, { roughness: 0.55, metalness: 0.1 }),
  borracha: std(0x0e0f10, { roughness: 0.92, metalness: 0 }),
  vermelho: std(0xc8201e, { roughness: 0.45, metalness: 0.05 }),
  verde: std(0x1f9d4a, { roughness: 0.4, metalness: 0.05 }),
  amarelo: std(0xf0b400, { roughness: 0.5, metalness: 0.05 }),
  branco: std(0xd6dadd, { roughness: 0.65, metalness: 0 }),
  ptfe: std(0xf6f6f2, { roughness: 0.4, metalness: 0 }),
  pu: std(0x2b8fe6, { roughness: 0.3, metalness: 0 }),
  aluminio: std(0xc9cdd1, { roughness: 0.38, metalness: 0.85 }),
  vidro: fis(0xffffff, { roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
  agua: std(0x2f9be8, { roughness: 0.08, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false }),
  ar: std(0x3aa0ff, { roughness: 0.6, transparent: true, opacity: 0.45, depthWrite: false, emissive: 0x10305a }),
  fioV: std(0xd42a22, { roughness: 0.5 }), fioP: std(0x151515, { roughness: 0.5 }),
};

for (const m of [M.azul, M.azulC]) { m.bumpMap = I.M.concreto.bumpMap; m.bumpScale = 0.5; m.roughness = 0.42; m.clearcoat = 0.35; }   // pintura sobre fundido
// ---------- ajudantes ----------
export const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
export const em = (o, x, y, z, rx, ry, rz) => { o.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); return o; };
export const torno = (pts, mat, seg) => sombra(new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg || 48), mat));
export const cil = (r, h, mat, seg, r2) => sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 32), mat));
export const cilX = (r, h, mat, seg) => { const m = cil(r, h, mat, seg); m.rotation.z = Math.PI / 2; return m; };
export const cilZ = (r, h, mat, seg) => { const m = cil(r, h, mat, seg); m.rotation.x = Math.PI / 2; return m; };
export const caixa = (w, h, d, mat) => sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
export const grupo = (...f) => { const g = new THREE.Group(); f.forEach((o) => o && g.add(o)); return g; };
export function tubo(pts, r, mat, seg) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  return sombra(new THREE.Mesh(new THREE.TubeGeometry(c, seg || 48, r, 10, false), mat));
}
export function mola(raio, altura, voltas, fio, mat) {
  const pts = []; const N = voltas * 24;
  for (let i = 0; i <= N; i++) { const a = i / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * raio, altura * i / N, Math.sin(a) * raio)); }
  return sombra(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, fio, 8, false), mat));
}
// face de corte: polígono (x, y) extrudado para trás do plano z = 0
export function faceCorte(pts, prof, mat, espelhar) {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: prof || 2, bevelEnabled: false });
  const m = new THREE.Mesh(g, mat || M.secao); m.position.z = -(prof || 2);
  const gr = grupo(m);
  if (espelhar) { const m2 = m.clone(); m2.scale.x = -1; gr.add(m2); }
  gr.userData.soCorte = true; gr.visible = false; return gr;
}
export function textura(w, h, desenhar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); desenhar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g }; return t;
}
export function placa(w, h, tex, o) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.6, metalness: 0.1 }, o)));
}
const sext = (r, h, mat) => cil(r, h, mat, 6);

// ---------- manômetro ----------
export function manometro(raio, max, unidade, sub) {
  const g = new THREE.Group();
  g.add(cilZ(raio, raio * 0.55, M.inox, 40));
  const dial = textura(256, 256, (c) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#111'; c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const N = max <= 4 ? max * 10 : max * 5;
    for (let k = 0; k <= N; k++) {
      const a = (-135 + 270 * k / N) * Math.PI / 180, gr = k % (N / max) === 0, md = k % (N / max / 2) === 0;
      const r1 = gr ? 92 : md ? 100 : 105; c.lineWidth = gr ? 4 : 2;
      c.beginPath(); c.moveTo(128 + r1 * Math.sin(a), 128 - r1 * Math.cos(a)); c.lineTo(128 + 114 * Math.sin(a), 128 - 114 * Math.cos(a)); c.stroke();
      if (gr) { c.font = 'bold 24px Arial'; c.fillText(String(k / (N / max)), 128 + 72 * Math.sin(a), 128 - 72 * Math.cos(a)); }
    }
    c.font = 'bold 17px Arial'; c.fillText(unidade, 128, 178); if (sub) { c.font = '13px Arial'; c.fillStyle = '#b00'; c.fillText(sub, 128, 198); }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.93, 40), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.6 })); face.position.z = raio * 0.28 + 0.2; g.add(face);
  const pont = new THREE.Group();
  const ag = new THREE.Mesh(new THREE.BoxGeometry(raio * 0.07, raio * 0.95, 0.5), new THREE.MeshStandardMaterial({ color: 0x111111 })); ag.position.y = raio * 0.3;
  pont.add(ag, em(cilZ(raio * 0.1, 1.2, M.preto, 16), 0, 0, 0)); pont.position.z = raio * 0.28 + 1.2; g.add(pont);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(raio * 0.97, raio * 0.07, 10, 40), M.inox); aro.position.z = raio * 0.28; g.add(aro);
  const vid = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.93, 32), M.vidro); vid.position.z = raio * 0.28 + 2.4; g.add(vid);
  g.userData.ponteiro = (v) => { pont.rotation.z = (135 - 270 * Math.min(Math.max(v / max, -0.02), 1.03)) * Math.PI / 180; };
  g.userData.ponteiro(0); return g;
}
function cotovelo(mat) {                                       // conexão rápida em cotovelo, 1/4" x tubo 6 mm
  const g = grupo(em(sext(6.5, 7, M.latao), 0, -3.5, 0), em(cil(6.2, 12, mat || M.preto, 16), 0, -12, 0));
  g.add(em(cilZ(6.2, 14, mat || M.preto, 16), 0, -16, 5), em(cilZ(4.6, 3, M.pu, 16), 0, -16, 13.5));
  return g;
}

// ---------- conjunto ----------
// distância do pino ao eixo da alavanca (mm) para cada marca gravada nela
export const MARCA_X = { 20: 38, 30: 50.5, 40: 63, 60: 80.5 };
export function criarConjunto() {
  const gV = new THREE.Group(), ref = {}, clicaveis = [], explode = [], soCorte = [];
  const exp = (g, x, y, z) => { g.userData.exp = new THREE.Vector3(x, y, z); g.userData.base = g.position.clone(); explode.push(g); return g; };
  const clic = (o, dados) => { o.userData.clique = dados; clicaveis.push(o); return o; };

  // ===== corpo globo 3/4" classe 150 =====
  const gCorpo = new THREE.Group(); gV.add(gCorpo);
  gCorpo.add(torno([[0, -62], [14, -62], [14, -40], [24, -32], [33.4, -22], [39, -8], [40, 0], [39, 8], [35, 19], [30, 26.5], [30, 40], [0, 40]], M.azulC, 56));
  for (const s of [-1, 1]) {
    gCorpo.add(em(cilX(22, 52, M.azulC, 40), s * 56, 0, 0), em(cilX(49.2, 12, M.azulC, 48), s * 86, 0, 0), em(cilX(25, 2, M.azulC, 40), s * 92.6, 0, 0));
  }
  gCorpo.add(em(caixa(86, 13, 86, M.azulC), 0, 46.5, 0));
  gCorpo.add(em(sext(9, 5, M.azul), 0, -64, 0));                                              // bujão de dreno
  const A = [[-92, 10], [-92, 49.2], [-80, 49.2], [-80, 22], [-33.4, 22], [-30, 26.5], [-30, 40], [-43, 40], [-43, 53], [-13, 53], [-13, 34], [-16, 34], [-22, 28], [-22, 14], [-9, 1], [-9, -5], [-36, 10]];
  const B = [[13, 53], [43, 53], [43, 40], [30, 40], [30, 26.5], [33.4, 22], [80, 22], [80, 49.2], [92, 49.2], [92, 10], [36, 10], [22, 28], [16, 34], [13, 34]];
  const C = [[92, -10], [92, -49.2], [80, -49.2], [80, -22], [33.4, -22], [24, -32], [14, -40], [14, -62], [-14, -62], [-14, -40], [-24, -32], [-33.4, -22], [-80, -22], [-80, -49.2], [-92, -49.2], [-92, -10], [-36, -10], [-22, -26], [-12, -31], [12, -31], [20, -27], [20, -22], [9, -5], [9, 1], [36, -10]];
  for (const pol of [A, B, C]) { const f = faceCorte(pol, 30); gCorpo.add(f); soCorte.push(f); }
  const passagem = [[-92, 10], [-36, 10], [-9, -5], [-9, 1], [-22, 14], [-22, 28], [-16, 34], [-13, 34], [-13, 50], [13, 50], [13, 34], [16, 34], [22, 28], [36, 10], [92, 10], [92, -10], [36, -10], [9, 1], [9, -5], [20, -22], [20, -27], [12, -31], [-12, -31], [-22, -26], [-36, -10], [-92, -10]];
  const agua = faceCorte(passagem, 22, M.agua); agua.position.z = -1; gCorpo.add(agua); soCorte.push(agua); ref.aguaCorpo = agua;
  gCorpo.add(torno([[9, -5], [12.6, -5], [12.6, 1.5], [10.2, 1.5], [9, 0.4]], M.inox, 40));    // anel da sede
  ref.sede = gCorpo.children[gCorpo.children.length - 1];
  exp(gCorpo, 0, -120, 0);

  // ===== castelo, gaxetas e preme-gaxeta =====
  const gCast = new THREE.Group(); gV.add(gCast);
  gCast.add(em(caixa(86, 14, 86, M.azulC), 0, 60, 0), torno([[0, 67], [19, 67], [19, 146], [16, 150], [0, 150]], M.azulC, 40));
  const fc = faceCorte([[6, 53.2], [43, 53.2], [43, 67], [19, 67], [19, 146], [16, 150], [11, 150], [11, 124], [6, 124]], 22, M.secao, true); gCast.add(fc); soCorte.push(fc);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = em(cil(5, 44, M.azul, 12), sx * 31, 60, sz * 31), b = em(sext(9.5, 9, M.azul), sx * 31, 72, sz * 31); a.userData.foraCorte = b.userData.foraCorte = sz > 0; gCast.add(a, b); }
  for (let i = 0; i < 5; i++) gCast.add(torno([[5.2, 124.5 + i * 5], [10.8, 124.5 + i * 5], [10.8, 128.6 + i * 5], [5.2, 128.6 + i * 5]], M.ptfe, 28));  // anéis de gaxeta
  ref.gaxeta = gCast.children[gCast.children.length - 3];
  const premeG = grupo(torno([[5.6, 149.5], [10.6, 149.5], [10.6, 153], [12, 153], [12, 174], [5.6, 174]], M.inox, 28), torno([[6, 174], [21, 174], [21, 183], [6, 183]], M.azul, 36));
  gCast.add(premeG); ref.preme = premeG;
  exp(gCast, 0, -30, 0);

  // ===== arcada (yoke) e tampa inferior do atuador =====
  const gArc = new THREE.Group(); gV.add(gArc);
  gArc.add(torno([[19.6, 104], [34, 104], [36, 112], [36, 150], [46, 150], [46, 158], [19.6, 158]], M.azul, 40));
  gArc.add(em(sext(30, 8, M.azul), 0, 99, 0));                                                  // contraporca da arcada
  for (const s of [-1, 1]) {
    gArc.add(em(caixa(15, 130, 32, M.azul), s * 48, 222, 0), em(caixa(22, 14, 36, M.azul), s * 46, 162, 0), em(caixa(22, 14, 36, M.azul), s * 46, 281, 0));
  }
  gArc.add(em(cil(56, 18, M.azul, 8), 0, 292, 0), em(sext(8, 9, M.latao), -24, 285, 26, Math.PI / 2));
  const regua = placa(18, 46, textura(72, 184, (c) => {
    c.fillStyle = '#d9dcdf'; c.fillRect(0, 0, 72, 184); c.fillStyle = '#111'; c.font = 'bold 11px Arial'; c.textAlign = 'center';
    c.fillText('CURSO 3/4"', 36, 14); c.fillText('ABRE', 26, 34); c.fillText('FECHA', 30, 176);
    for (let k = 0; k <= 4; k++) { const y = 46 + (4 - k) * 28; c.fillRect(34, y - 1, 38, 3); c.font = '10px Arial'; c.fillText(String(k * 25), 16, y + 4); if (k < 4) for (let j = 1; j < 5; j++) c.fillRect(54, y - 1 - j * 5.6, 18, 1.5); }
  }), { metalness: 0.5, roughness: 0.4 });
  gArc.add(em(regua, -31, 238.5, 16.6)); ref.regua = regua;
  const casInf = torno([[30, 300], [45, 303], [92, 330], [96, 338], [104, 338], [104, 344], [96, 344]], M.azulC, 64); gArc.add(casInf);
  const fInf = faceCorte([[12, 300], [30, 300], [45, 303], [92, 330], [96, 338], [104, 338], [104, 344], [91, 344], [89, 334.5], [43, 308], [12, 308]], 3, M.secao, true); gArc.add(fInf); soCorte.push(fInf);
  gArc.add(torno([[8.4, 296], [13, 296], [13, 310], [8.4, 310]], M.latao, 24));                    // bucha de vedação da haste
  const conAtu = cotovelo(); conAtu.position.set(-52, 320, -54);
  conAtu.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.72, 0, -0.69), new THREE.Vector3(0.69, 0, 0.72), new THREE.Vector3(0, -1, 0)));
  gArc.add(conAtu); ref.portaATU = conAtu;
  gArc.add(em(caixa(126, 96, 4, M.zinco), -103, 240, 17.5), em(sext(6, 5, M.aco), -48, 268, 21, Math.PI / 2), em(sext(6, 5, M.aco), -48, 212, 21, Math.PI / 2));   // suporte zincado do posicionador
  exp(gArc, 0, 60, 0);

  // ===== tampa superior, mola, diafragma =====
  const gSup = new THREE.Group(); gV.add(gSup);
  gSup.add(torno([[104, 346], [104, 352], [96, 352], [92, 362], [84, 384], [60, 399], [25, 405], [0, 406]], M.azulC, 64));
  const fSup = faceCorte([[104, 346], [104, 352], [96, 352], [92, 362], [84, 384], [60, 399], [25, 405], [0, 406], [0, 401.5], [24, 400.5], [57, 395], [80, 381.5], [88, 361], [92, 346]], 3, M.secao, true); gSup.add(fSup); soCorte.push(fSup);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.39, x = Math.cos(a) * 99, z = Math.sin(a) * 99;
    for (const o of [em(sext(7, 6, M.azul), x, 355, z), em(cil(3.6, 26, M.aco, 10), x, 345, z), em(sext(7, 6, M.azul), x, 335, z)]) { o.userData.foraCorte = z > 0; gSup.add(o); }
  }
  gSup.add(em(cil(5, 5, M.preto, 12), 34, 404, 10));                                             // respiro
  exp(gSup, 0, 215, 0);
  const gMola = new THREE.Group(); gV.add(gMola);
  const molaM = mola(40, 74, 5, 4.6, M.aco); gMola.add(molaM); ref.mola = molaM; gMola.position.y = 324; exp(gMola, 0, 165, 0);
  const gDiaf = new THREE.Group(); gV.add(gDiaf); ref.gDiaf = gDiaf; exp(gDiaf, 0, 128, 0);
  const borda = torno([[92, 344], [104, 344], [104, 346], [92, 346]], M.borrachaC, 64); gDiaf.add(borda);
  ref.diafMat = M.borrachaC; ref.arMat = M.ar.clone(); ref.arMat.clippingPlanes = [plano];

  // ===== haste do atuador + prato (anda com o curso) =====
  const gHasteA = new THREE.Group(); gV.add(gHasteA); ref.gHasteA = gHasteA;
  gHasteA.add(torno([[0, 320], [62, 320], [62, 324], [0, 324]], M.inox, 48), em(cil(8, 78, M.inox, 20), 0, 283, 0), em(sext(13, 8, M.aco), 0, 326, 0));
  exp(gHasteA, 0, 96, 0);
  // ===== obturador, haste da válvula e acoplamento =====
  const gObt = new THREE.Group(); gV.add(gObt); ref.gObt = gObt;
  gObt.add(torno([[0, -16], [3.6, -16], [7, -8], [8.7, 0], [12, 1.5], [12, 8], [5, 12], [0, 12]], M.inox, 40));
  gObt.add(em(cil(5, 216, M.inox, 16), 0, 118, 0));
  gObt.add(em(caixa(36, 24, 24, M.aco), 0, 234, 0), em(sext(8, 7, M.aco), 0, 219, 0), em(sext(8, 7, M.aco), 0, 249, 0));
  gObt.add(em(caixa(20, 2.5, 9, M.amarelo), -25, 238.5, 15));   // ponteiro do curso
  gObt.add(em(caixa(66, 9, 3, M.zinco), 26, 232.5, 21), em(caixa(14, 9, 9, M.aco), 6, 232.5, 15.5));   // chapa que leva o pino
  const pino = em(cilZ(3, 36, M.inox, 12), 6, 232.5, 39); gObt.add(pino); ref.pino = pino;
  ref.obturador = gObt.children[0];
  exp(gObt, 0, -62, 0);

  // ===== posicionador eletropneumático =====
  const gPos = new THREE.Group(); gV.add(em(gPos, -100.5, 240, 55)); ref.gPos = gPos;
  gPos.add(em(caixa(125, 105, 50, M.cinza), 0, 0, -11));
  gPos.add(em(caixa(118, 98, 2, M.cinzaEsc), 0, 0, 14.6));                                        // fundo da cavidade
  const tampa = new THREE.Group(); gPos.add(tampa); ref.tampa = tampa;
  tampa.add(em(caixa(125, 105, 20, M.cinza), 0, 0, 25), em(caixa(74, 60, 6, M.cinza), 12, -6, 37));
  for (let i = 0; i < 4; i++) tampa.add(em(caixa(20, 3.2, 4, M.cinza), -50, -30 + i * 9, 36), em(caixa(20, 3.2, 4, M.cinza), 52, -30 + i * 9, 36));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) tampa.add(em(cilZ(3.4, 3, M.inox, 12), sx * 56, sy * 46, 35.5));
  tampa.add(em(placa(66, 52, textura(330, 260, (c) => {
    c.fillStyle = '#e9ecef'; c.fillRect(0, 0, 330, 260); c.fillStyle = '#12306b'; c.font = 'bold 26px Arial'; c.fillText('POSICIONADOR', 16, 40);
    c.font = 'bold 19px Arial'; c.fillText('ELETROPNEUMÁTICO', 16, 66); c.fillStyle = '#222'; c.font = '17px Arial';
    c.fillText('Entrada: 4–20 mA CC', 16, 108); c.fillText('Impedância: 250 Ω', 16, 134); c.fillText('Suprimento: 1,4–7 kgf/cm²', 16, 160); c.fillText('Curso: 10–150 mm · IP66', 16, 186);
    c.fillStyle = '#12306b'; c.fillRect(16, 204, 298, 3); c.font = 'bold 15px Arial'; c.fillText('Tipo linear · simples ação', 16, 234);
  }), { metalness: 0.6, roughness: 0.35 }), 12, -6, 40.2));
  clic(tampa, { tipo: 'tampa', dica: 'Tampa do posicionador (abrir/fechar)' });
  // interior
  const motor = grupo(em(caixa(44, 34, 22, M.preto), -30, 24, 27), em(cilX(11, 30, M.cobre, 24), -30, 24, 40));
  const palheta = em(caixa(58, 2, 8, M.inox), 10, 34, 30); ref.palheta = palheta;
  const bico = em(cil(3, 9, M.latao, 12), 30, 27, 30);
  const rZero = clic(em(cil(9, 6, M.latao, 28), 46, 40, 30), { tipo: 'zero', dica: 'Ajuste de ZERO' }); ref.rZero = rZero;
  for (let i = 0; i < 14; i++) rZero.add(em(caixa(1.2, 6.2, 1.2, M.aco), Math.cos(i / 14 * 6.283) * 9, 0, Math.sin(i / 14 * 6.283) * 9));
  const rSpan = clic(em(cilZ(8, 6, M.latao, 28), 30, -2, 30), { tipo: 'span', dica: 'Ajuste de SPAN' }); ref.rSpan = rSpan;
  for (let i = 0; i < 12; i++) rSpan.add(em(caixa(1.2, 6.2, 1.2, M.aco), Math.cos(i / 12 * 6.283) * 8, 0, Math.sin(i / 12 * 6.283) * 8));
  const trava = clic(em(cilZ(4, 5, M.aco, 6), 46, -2, 30), { tipo: 'trava', dica: 'Parafuso de trava do span' }); ref.trava = trava;
  const molaR = mola(3.5, 24, 7, 0.7, M.aco); em(molaR, 30, 6, 30);
  const braco = em(caixa(8, 3, 6, M.aco), 46, 14, 26);
  const rele = grupo(em(caixa(64, 24, 20, M.aluminio), -4, -34, 26), em(cilZ(9, 4, M.aluminio, 20), -22, -34, 37));
  const am = clic(em(cilZ(5.5, 5, M.latao, 20), 16, -34, 38), { tipo: 'am', dica: 'Chave A/M (automático/manual)' }); ref.am = am;
  am.add(em(caixa(9, 5.4, 1.4, M.preto), 0, 0, 0));
  const etq = placa(30, 9, textura(150, 45, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 150, 45); c.fillStyle = '#ffd400'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('A ◄► M', 75, 32); }));
  const etZ = placa(18, 7, textura(108, 42, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 108, 42); c.fillStyle = '#fff'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('ZERO', 54, 31); }));
  const etS = placa(18, 7, textura(108, 42, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 108, 42); c.fillStyle = '#fff'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('SPAN', 54, 31); }));
  const interior = grupo(motor, palheta, bico, rZero, rSpan, trava, molaR, braco, rele, am, em(etq, 16, -45, 37.2), em(etZ, 46, 49, 16.2), em(etS, 30, -13, 16.2));
  interior.scale.z = 0.5; interior.position.z = 7.8;
  gPos.add(interior); ref.interior = interior;
  // caixa de ligação
  const jb = new THREE.Group(); gPos.add(em(jb, -82, 22, -4)); ref.jb = jb;
  const capa = new THREE.Group(); jb.add(capa); ref.capaJb = capa; capa.add(em(cilZ(34, 12, M.cinza, 8), 0, 0, 30));          // tampa roscada: sai quando se abre a caixa para medir
  { const d = new THREE.Group(); d.visible = false; jb.add(d); ref.dentroJb = d; const mb = std(0xe8eae6, { roughness: 0.5 }), fio = (pts, cor) => { const o = tubo(pts, 1.25, cor, 40); d.add(o); return o; };
    d.add(em(cilZ(27, 0.8, M.cinzaEsc, 40), 0, 0, 28.6), sombra(em(new THREE.Mesh(new THREE.CylinderGeometry(30.5, 30.5, 7, 44, 1, true), M.cinza), 0, 0, 30.5, Math.PI / 2)), em(caixa(34, 15, 7, mb), 0, 4, 32));
    for (const x of [-9, 9]) d.add(em(cilZ(3.4, 2, M.inox, 18), x, 5.5, 36.2), em(caixa(4.6, 0.8, 0.6, M.preto), x, 5.5, 37.3, 0, 0, 0.6), em(caixa(6, 3, 3, M.cinzaEsc), x, -2.6, 34)); d.add(em(cilZ(3.2, 4, M.inox, 6), 16, -14, 30.6), em(placa(30, 6, textura(150, 30, (c) => { c.fillStyle = '#e8eae6'; c.fillRect(0, 0, 150, 30); c.fillStyle = '#111'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('+', 30, 24); c.fillText('−', 120, 24); })), 0, 10.2, 35.7));
    fio([[4, -24, 29.5], [10, -17, 33], [11, -8, 36], [9, -2.6, 35.4]], M.fioP); ref.alcaJb = [[-4, -24, 29.5], [-9, -26, 42], [-20, -20, 60], [-24, -6, 62], [-18, 0, 48], [-9, -2.6, 35.4]]; fio(ref.alcaJb, M.fioV); d.add(tubo([[-30, -4, 24], [-40, -22, 30], [-50, -34, 34]], 0.7, M.aco, 20)); }
  jb.add(cilZ(31, 56, M.cinza, 40), em(cil(14, 30, M.cinza, 20), 0, -38, -6), em(cil(11, 10, M.preto, 16), 0, -57, -6));
  capa.add(em(placa(46, 46, textura(256, 256, (c) => {
    c.fillStyle = '#101010'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#f3c300'; c.textAlign = 'center';
    c.font = 'bold 34px Arial'; c.fillText('ATENÇÃO', 128, 78); c.font = 'bold 20px Arial'; c.fillText('NÃO ABRA', 128, 118); c.fillText('QUANDO', 128, 144); c.fillText('ENERGIZADO', 128, 170);
    c.font = '15px Arial'; c.fillText('4–20 mA  ( + ) ( − )', 128, 204);
  }), { transparent: true }), 0, 0, 36.3));
  // saídas de ar e manômetro OUT1
  gPos.add(em(caixa(24, 16, 26, M.cinza), -40, -60, -8), em(caixa(24, 16, 26, M.cinza), 25, -60, -8));
  gPos.add(em(placa(18, 8, textura(90, 40, (c) => { c.fillStyle = '#c4c9cc'; c.fillRect(0, 0, 90, 40); c.fillStyle = '#333'; c.font = 'bold 28px Arial'; c.textAlign = 'center'; c.fillText('SUP', 45, 30); })), -40, -60, 5.2));
  gPos.add(em(placa(20, 8, textura(100, 40, (c) => { c.fillStyle = '#c4c9cc'; c.fillRect(0, 0, 100, 40); c.fillStyle = '#333'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('OUT1', 50, 30); })), 25, -60, 5.2));
  const cSup = cotovelo(); gPos.add(em(cSup, -40, -68, -8)); ref.portaSUP = cSup;
  const cOut = cotovelo(); gPos.add(em(cOut, 25, -68, -8)); ref.portaOUT = cOut;
  const mOut = manometro(21, 10, 'kgf/cm²', 'OUT1'); gPos.add(em(mOut, -6, -80, 22), em(cil(4, 12, M.latao, 12), -6, -58, 18)); ref.mOut = mOut;
  // eixo e alavanca de realimentação
  const piv = new THREE.Group(); gPos.add(em(piv, 68.5, 2, -5)); ref.alavanca = piv;
  piv.add(em(cilZ(6, 14, M.inox, 16), 0, 0, -4));
  const barra = placa(104, 13, textura(416, 52, (c) => {
    c.fillStyle = '#d3d7da'; c.fillRect(0, 0, 416, 52); c.fillStyle = '#555'; c.fillRect(70, 21, 320, 9); c.fillStyle = '#111'; c.font = 'bold 15px Arial'; c.textAlign = 'center';
    [['10~20', 200], ['30', 250], ['40', 300], ['60', 370]].forEach(([t, x]) => { c.fillText(t, x, 14); c.fillRect(x - 1, 16, 2, 6); });
    for (let x = 80; x < 390; x += 10) c.fillRect(x, 46, 1.5, 6);
  }), { metalness: 0.85, roughness: 0.3, side: D }); piv.add(em(barra, 40, 0, 4));
  gPos.add(em(cilX(7, 8, M.inox, 16), 64, 2, -5));
  // suporte zincado
  exp(gPos, -150, 0, 120);

  // ===== filtro regulador =====
  const gFR = new THREE.Group(); gV.add(em(gFR, -118, 300, -56)); ref.gFR = gFR;
  gFR.add(em(caixa(42, 44, 42, M.preto), 0, 22, 0), em(cil(18, 10, M.preto, 24), 0, 49, 0), em(cil(20.5, 8, M.vermelho, 28), 0, 58, 0));
  const knob = clic(em(cil(17, 34, M.preto, 14), 0, 79, 0), { tipo: 'reg', dica: 'Regulador de pressão' }); gFR.add(knob); ref.knob = knob;
  gFR.add(em(cil(18.5, 52, M.vidro, 28), 0, -28, 0), em(cil(9, 26, M.ptfe, 16), 0, -16, 0), em(cil(19.5, 6, M.preto, 28), 0, -2, 0), em(cil(4, 10, M.inox, 10), 0, -58, 0), em(cil(16, 4, M.vidro, 28, 6), 0, -56, 0));
  const mSup = manometro(20, 10, 'kgf/cm²', 'SUPRIMENTO'); gFR.add(em(mSup, 0, 22, 27)); ref.mSup = mSup;
  const cIn = cotovelo(); cIn.rotation.z = -Math.PI / 2; gFR.add(em(cIn, -21, 22, 0)); ref.portaFRin = cIn;
  const cOutF = cotovelo(); cOutF.rotation.z = Math.PI / 2; gFR.add(em(cOutF, 21, 22, 0)); ref.portaFRout = cOutF;
  gFR.add(em(caixa(4, 60, 30, M.aco), 22, 30, 0), em(caixa(26, 4, 30, M.aco), 10, 45, 16, 0, 0.5));   // suporte
  exp(gFR, -170, 60, -150);

  return { gV, ref, clicaveis, explode, soCorte };
}

// diafragma e câmara de ar: refeitos quando a haste anda
export function refazerDiafragma(ref, x) {
  const g = ref.gDiaf, y = 320 + x * CURSO;
  if (ref.diaf) { g.remove(ref.diaf); ref.diaf.geometry.dispose(); g.remove(ref.arCam); ref.arCam.geometry.dispose(); }
  const d = y - 344, pts = [[62, y - 0.2], [70, y - 0.2], [80, y - 3 + d * 0.1], [87, 340 + d * 0.25], [92, 344.5], [92, 345.6], [86, 342.5 + d * 0.3], [79, y + 0.5 + d * 0.1], [70, y + 1.6], [0, y + 1.6]];
  ref.diaf = torno(pts, ref.diafMat, 56); g.add(ref.diaf);
  ref.arCam = torno([[13.5, 309], [43, 309.5], [88, 335.5], [89.5, 343], [80, y - 4 + d * 0.1], [66, y - 1], [13.5, y - 1]], ref.arMat, 48);
  ref.arCam.castShadow = false; ref.arCam.renderOrder = 2; ref.arCam.userData.soCorte = true; g.add(ref.arCam);
}
