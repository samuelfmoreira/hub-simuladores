// ============================================================================
//  instrumento3d.js — O TR66 sozinho, em 3D, com corte e vista explodida
// ----------------------------------------------------------------------------
//  Mesmas medidas do desenho 2D (em metros aqui). y = 0 é a face de vedação do
//  flange: a haste desce até -U, a extensão sobe até T, o pescoço vai até T+N
//  e o cabeçote fica em cima.
//
//  Peças (cada uma é um grupo, para a vista explodida):
//    poço      barra usinada: haste cônica, flange com furos, extensão com rosca
//    pescoço   niple (N) ou niple-união-niple (NUN)
//    corpo     cabeçote TA30H, parte azul, com prensa-cabo
//    inserto   placa com molas, bainha Ø 6 mm com o Pt100 na ponta e o
//              transmissor TMT182 montado em cima (é ele que sai para trocar)
//    tampa     tampa rosqueada cinza, estriada
//
//  Corte: um plano em z = 0 remove a metade da frente. As faces cortadas são
//  desenhadas por cima com hachura, como num desenho técnico.
// ============================================================================

import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const n1 = (v, d = 0) => (v == null || !isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
const PLANO = new THREE.Plane(V3(0, 0, -1), 0);          // mantém z <= 0
const LARG_ROTULO = 160;                                 // largura (px) da faixa de cada nome na tela

let renderer, cena, camera, controles, relogio, raiz, recipiente;
let E = null, chave = '', pronto = false;
let corte = false, explodir = false, nomes = true, kExp = 0;
let partes = {}, rotulos = [], cortaveis = [], faces = [], elemento = null, alturaTotal = 0.5, animCam = null;

// ---------------------------------------------------------------------------
//  Materiais
// ---------------------------------------------------------------------------
const M = {};
function hachura() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#3d464d'; g.lineWidth = 4;
  for (const d of [-32, 0, 32]) { g.beginPath(); g.moveTo(d, 32); g.lineTo(d + 32, 0); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(140, 140); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function criarMateriais() {
  const S = (o, corta = true) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); if (corta) cortaveis.push(m); return m; };
  const h = hachura();
  M.inox = S({ color: 0xc9d0d5, metalness: 1, roughness: 0.25 });
  M.inoxFosco = S({ color: 0xb2bac0, metalness: 1, roughness: 0.45 });
  M.furo = S({ color: 0x8e979d, metalness: 0.9, roughness: 0.6 });
  M.azul = S({ color: 0x3481b8, metalness: 0.3, roughness: 0.42 });
  M.cinza = S({ color: 0xcbd0cc, metalness: 0.25, roughness: 0.5 });
  M.borracha = S({ color: 0x191b1d, roughness: 0.9, metalness: 0 });
  M.plaqueta = S({ color: 0xffffff, roughness: 0.45, metalness: 0.1 });
  // peças internas: nunca são cortadas
  M.placa = S({ color: 0xd3d8dc, metalness: 1, roughness: 0.35 }, false);
  M.bainha = S({ color: 0xbfc7cc, metalness: 1, roughness: 0.3 }, false);
  M.elemento = S({ color: 0xf0803c, emissive: 0xf0803c, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.4 }, false);
  M.transm = S({ color: 0x23282c, metalness: 0.2, roughness: 0.55 }, false);
  M.parafuso = S({ color: 0xe0e4e7, metalness: 1, roughness: 0.3 }, false);
  M.latao = S({ color: 0xc9a54a, metalness: 1, roughness: 0.35 }, false);
  M.fioV = S({ color: 0xc0392b, roughness: 0.6, metalness: 0 }, false);
  M.fioB = S({ color: 0xf0f0ec, roughness: 0.6, metalness: 0 }, false);
  M.fioP = S({ color: 0x1b1d1f, roughness: 0.6, metalness: 0 }, false);
  M.fioA = S({ color: 0x2a5d9a, roughness: 0.6, metalness: 0 }, false);
  // faces de corte (hachuradas)
  const F = (cor) => new THREE.MeshStandardMaterial({ color: cor, map: h, metalness: 0.1, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.fInox = F(0xaab4bb); M.fAzul = F(0x4f97cf); M.fCinza = F(0xb4bab6); M.fPreto = F(0x4a4f54);
}

// ---------------------------------------------------------------------------
//  Peças básicas
// ---------------------------------------------------------------------------
function malha(g, m) { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; }
function cil(r, h, m, y, seg = 40, rTopo = r, aberto = false) { const o = malha(new THREE.CylinderGeometry(rTopo, r, h, seg, 1, aberto), m); o.position.y = y + h / 2; return o; }
function torno(pts, m, seg = 64) { return malha(new THREE.LatheGeometry(pts.map((p) => V2(p[0], p[1])), seg), m); }
// face de corte a partir do contorno da metade direita (r, y); espelha para a esquerda
function faceCorte(grupo, pts, m, lados = [1, -1]) {
  const sh = new THREE.Shape(pts.map((p) => V2(p[0], p[1])));
  for (const s of lados) { const o = new THREE.Mesh(new THREE.ShapeGeometry(sh), m); o.scale.x = s; o.visible = false; grupo.add(o); faces.push(o); }
}
function retCorte(grupo, r0, r1, y0, y1, m) { faceCorte(grupo, [[r0, y0], [r1, y0], [r1, y1], [r0, y1]], m); }
function fio(grupo, pts, m, r = 0.0009) { grupo.add(malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6), m)); }

function rotulo(grupo, x, y, texto, soAberto = false) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 64;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
  s.center.set(0, 0.5); s.scale.set(0.12, 0.02, 1); s.position.set(x + 0.022, y, 0); s.renderOrder = 10;
  const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(x, y, 0), V3(x + 0.02, y, 0)]), new THREE.LineBasicMaterial({ color: 0x20262b, depthTest: false }));
  linha.renderOrder = 9; grupo.add(s, linha);
  rotulos.push({ s, linha, c, t, texto, ult: '', soAberto, x, y, g: grupo, wpx: 150 });
}
function pintarRotulos() {
  for (const r of rotulos) {
    const vis = nomes && (!r.soAberto || corte || explodir); r.s.visible = r.linha.visible = vis; if (!vis) continue;
    const txt = r.texto(E); if (txt === r.ult) continue; r.ult = txt;
    const g = r.c.getContext('2d'); g.clearRect(0, 0, 384, 64); g.font = '600 30px system-ui, sans-serif';
    const w = Math.min(378, g.measureText(txt).width + 24);
    r.wpx = (w / 384) * LARG_ROTULO;                 // largura real na tela, em pixels
    g.fillStyle = 'rgba(244,241,234,.94)'; g.strokeStyle = '#20262b'; g.lineWidth = 2; g.beginPath(); g.roundRect(2, 8, w, 48, 8); g.fill(); g.stroke();
    g.fillStyle = '#20262b'; g.fillText(txt, 13, 43, 354); r.t.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
//  Montagem do instrumento
// ---------------------------------------------------------------------------
function construir(e) {
  if (raiz) { cena.remove(raiz); raiz.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  raiz = new THREE.Group(); cena.add(raiz); rotulos = []; faces = []; partes = {};
  const geo = e.geo, fl = geo.flange, mm = 0.001, sen = e.sensorTipo, fios = e.sensorFios;
  const U = geo.U * mm, T = geo.T * mm, N = geo.N * mm, rD1 = geo.D1 / 2 * mm, rQ1 = geo.Q1 / 2 * mm, rQ2 = geo.Q2 / 2 * mm, rDf = geo.Df / 2 * mm;
  const f = fl.f * mm, b = fl.b * mm, rFl = fl.D / 2 * mm, rRF = fl.d / 2 * mm, c = 0.002, fundo = 0.006, rRosca = 0.0107, pRosca = 0.016;
  const G = (nome) => { const g = new THREE.Group(); raiz.add(g); partes[nome] = g; return g; };

  // ======================= POÇO TERMOMÉTRICO =======================
  const gP = G('poco');
  // pele externa: haste cônica (U), ressalto do flange (RF) e extensão (T)
  gP.add(torno([[0, -U], [rQ2 - c, -U], [rQ2, -U + c], [rQ1, 0], [rRF, 0], [rRF, f], [rD1, f], [rD1, T - c], [rD1 - c, T], [rRosca, T]], M.inox, 72));
  // corpo do flange com os furos dos prisioneiros (ASME B16.5)
  const anel = new THREE.Shape(); anel.absarc(0, 0, rFl, 0, Math.PI * 2, false);
  const miolo = new THREE.Path(); miolo.absarc(0, 0, rD1 - 0.0005, 0, Math.PI * 2, true); anel.holes.push(miolo);
  for (let i = 0; i < fl.furos; i++) { const a = ((i + 0.5) / fl.furos) * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * fl.K / 2 * mm, Math.sin(a) * fl.K / 2 * mm, fl.L / 2 * mm, 0, Math.PI * 2, true); anel.holes.push(h); }
  const flg = malha(new THREE.ExtrudeGeometry(anel, { depth: b - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 48 }), M.inox);
  flg.rotation.x = -Math.PI / 2; flg.position.y = f + 0.001; gP.add(flg);
  const solda = malha(new THREE.TorusGeometry(rD1 + 0.0015, 0.0028, 8, 48), M.inoxFosco); solda.rotation.x = Math.PI / 2; solda.position.y = f + b + 0.001; gP.add(solda);
  // por dentro: furo Df até perto da ponta e rosca ½" NPT fêmea no topo
  gP.add(cil(rDf, T - pRosca + U - fundo, M.furo, -U + fundo, 32, rDf, true));
  gP.add(cil(rDf, 0.0004, M.furo, -U + fundo, 32));
  gP.add(cil(rRosca, pRosca, M.furo, T - pRosca, 32, rRosca, true));
  const degrau = malha(new THREE.RingGeometry(rDf, rRosca, 32), M.furo); degrau.rotation.x = -Math.PI / 2; degrau.position.y = T - pRosca; gP.add(degrau);
  faceCorte(gP, [[0, -U], [rQ2 - c, -U], [rQ2, -U + c], [rQ1, 0], [rRF, 0], [rRF, f], [rFl, f], [rFl, f + b], [rD1, f + b], [rD1, T - c], [rD1 - c, T], [rRosca, T], [rRosca, T - pRosca], [rDf, T - pRosca], [rDf, -U + fundo], [0, -U + fundo]], M.fInox);
  rotulo(gP, rFl, f + b / 2, () => `Flange ${fl.desc.replace('Flange ', '').split(' RF')[0]}`);
  rotulo(gP, rD1, f + b + (T - f - b) * 0.6, () => `Extensão · T ${geo.T}`);
  rotulo(gP, (rQ1 + rQ2) / 2, -U * 0.45, () => `Poço · U ${geo.U} · Ø ${geo.Q1}→${geo.Q2}`);

  // ======================= PESCOÇO =======================
  const gN = G('pescoco'), rNe = 0.01065, rNi = 0.0075, y0n = T - 0.012, y1n = T + N + 0.008;
  gN.add(cil(rNe, y1n - y0n, M.inoxFosco, y0n, 32, rNe, true), cil(rNi, y1n - y0n, M.furo, y0n, 24, rNi, true));
  for (const y of [y0n, y1n]) { const a = malha(new THREE.RingGeometry(rNi, rNe, 32), M.inoxFosco); a.rotation.x = -Math.PI / 2; a.position.y = y; gN.add(a); }
  // filetes da rosca NPT nas duas pontas (anéis finos)
  for (const [ya, yb] of [[y0n, T], [T + N, y1n]]) for (let y = ya + 0.001; y < yb; y += 0.0018) { const r = malha(new THREE.TorusGeometry(rNe, 0.00045, 4, 28), M.inoxFosco); r.rotation.x = Math.PI / 2; r.position.y = y; gN.add(r); }
  retCorte(gN, rNi, rNe, y0n, y1n, M.fInox);
  const sext = (r, h, y) => { gN.add(cil(r, h, M.inox, y, 6)); retCorte(gN, rNe, r * 0.866, y, y + h, M.fInox); };
  if (geo.tipoPescoco === 'NUN') {
    const ym = T + N / 2;
    sext(0.0175, 0.012, T + 0.010); sext(0.0175, 0.012, T + N - 0.022);
    sext(0.0185, 0.013, ym - 0.024); sext(0.0245, 0.022, ym - 0.011); sext(0.0185, 0.013, ym + 0.011);
    rotulo(gN, 0.0245, ym, () => `Pescoço NUN · N ${geo.N}`);
  } else { sext(0.0175, 0.014, T + N - 0.024); rotulo(gN, 0.0175, T + N - 0.017, () => `Pescoço N · ${geo.N}`); }

  // ======================= CORPO DO CABEÇOTE TA30H =======================
  const gC = G('corpo'), yH = T + N; gC.position.y = 0;
  const pCorpo = [[0.016, 0], [0.016, 0.008], [0.030, 0.012], [0.041, 0.021], [0.046, 0.032], [0.047, 0.046], [0.043, 0.046], [0.042, 0.033], [0.037, 0.024], [0.027, 0.017], [0.0125, 0.014], [0.0125, 0]].map((p) => [p[0], p[1] + yH]);
  gC.add(torno([...pCorpo, pCorpo[0]], M.azul, 72));
  faceCorte(gC, pCorpo, M.fAzul);
  // bloco da entrada de cabo e prensa-cabo (eixo a 20,5 mm da base)
  const bloco = malha(new THREE.BoxGeometry(0.03, 0.03, 0.036), M.azul); bloco.position.set(-0.044, yH + 0.021, 0); gC.add(bloco);
  faceCorte(gC, [[-0.059, yH + 0.006], [-0.0425, yH + 0.006], [-0.0425, yH + 0.036], [-0.059, yH + 0.036]], M.fAzul, [1]);     // só do lado do prensa-cabo
  const ex = (o, x) => { o.rotation.z = Math.PI / 2; o.position.set(x, yH + 0.0205, 0); gC.add(o); return o; };
  ex(malha(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 6), M.inox), -0.066);
  ex(malha(new THREE.CylinderGeometry(0.0105, 0.0105, 0.012, 20), M.inoxFosco), -0.079);
  ex(malha(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 20), M.borracha), -0.088);
  // cabo do laço: sai do prensa-cabo, faz a curva e desce. Termina inteiro, com a capa
  // decapada e os dois condutores (+ azul, − preto) com terminais tubulares.
  const yC = yH + 0.0205, yPonta = yC - 0.2;
  gC.add(malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.09, yC, 0), V3(-0.104, yC - 0.001, 0), V3(-0.116, yC - 0.012, 0), V3(-0.121, yC - 0.035, 0), V3(-0.121, yC - 0.1, 0.002), V3(-0.12, yPonta, 0.004)]), 48, 0.0045, 12), M.borracha));
  const capa = cil(0.0052, 0.012, M.borracha, yPonta - 0.004, 14); capa.position.x = -0.12; capa.position.z = 0.004; gC.add(capa);      // termo-retrátil no fim da capa
  for (const [dx, m] of [[-0.004, M.fioA], [0.004, M.fioP]]) {
    fio(gC, [V3(-0.12 + dx * 0.4, yPonta - 0.002, 0.004), V3(-0.12 + dx, yPonta - 0.016, 0.004), V3(-0.12 + dx * 1.6, yPonta - 0.034, 0.004)], m, 0.0013);
    const term = cil(0.0011, 0.008, M.parafuso, yPonta - 0.042, 8); term.position.x = -0.12 + dx * 1.6; term.position.z = 0.004; gC.add(term);
    const luva = cil(0.0019, 0.004, m, yPonta - 0.036, 8); luva.position.x = -0.12 + dx * 1.6; luva.position.z = 0.004; gC.add(luva);
  }
  // anel de vedação
  const pAnel = [[0.043, 0.046], [0.048, 0.046], [0.048, 0.051], [0.043, 0.051]].map((p) => [p[0], p[1] + yH]);
  gC.add(torno([...pAnel, pAnel[0]], M.borracha, 64)); faceCorte(gC, pAnel, M.fPreto);
  // plaqueta de identificação
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const x = cv.getContext('2d');
  x.fillStyle = '#e8ebed'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#16191b'; x.textAlign = 'center';
  x.font = '700 40px system-ui'; x.fillText('Omnigrad S', 128, 50); x.font = '34px system-ui'; x.fillText('TR66 · Ex d', 128, 96); x.fillText(e.tx.p.tag || e.cfg.tag, 128, 140);
  const tp = new THREE.CanvasTexture(cv); tp.colorSpace = THREE.SRGBColorSpace; tp.anisotropy = 8;
  const mp = M.plaqueta.clone(); mp.map = tp; cortaveis.push(mp);
  const plq = malha(new THREE.PlaneGeometry(0.034, 0.021), mp); plq.position.set(0.004, yH + 0.0262, 0.0448); plq.rotation.x = 0.38; gC.add(plq);
  rotulo(gC, 0.047, yH + 0.03, (s) => `Cabeçote · ${n1(s.tr.tCabecote)} °C`);

  // ======================= INSERTO + TRANSMISSOR =======================
  const gI = G('inserto'), yPl = yH + 0.041, yFim = -U + fundo;
  gI.add(cil(0.021, 0.003, M.placa, yPl - 0.003, 40));                                      // placa Ø 42
  gI.add(cil(0.0045, 0.01, M.placa, yPl - 0.013, 20));                                      // bucha da bainha
  for (const sx of [-1, 1]) {                                                               // parafusos M4 com mola (Ø 33 entre centros)
    const px = sx * 0.0165;
    const cab = cil(0.0035, 0.0022, M.parafuso, yPl, 12); cab.position.x = px; gI.add(cab);
    const has = cil(0.0018, 0.02, M.parafuso, yPl - 0.02, 8); has.position.x = px; gI.add(has);
    for (let i = 0; i < 6; i++) { const esp = malha(new THREE.TorusGeometry(0.003, 0.0005, 5, 14), M.parafuso); esp.rotation.x = Math.PI / 2 + 0.25; esp.position.set(px, yPl - 0.005 - i * 0.0022, 0); gI.add(esp); }
  }
  const compEl = sen === 'TF' ? 0.01 : 0.028;                                               // região sensível: filme fino é curto
  gI.add(cil(0.003, yPl - 0.003 - yFim - compEl, M.bainha, yFim + compEl, 20));
  elemento = cil(0.003, compEl, M.elemento, yFim, 20); gI.add(elemento);
  // transmissor de cabeçote sobre a placa, com 6 bornes
  const yT0 = yPl, hT = 0.02;
  gI.add(cil(0.022, hT, M.transm, yT0, 48));
  const ct = document.createElement('canvas'); ct.width = ct.height = 256; const g2 = ct.getContext('2d');
  g2.fillStyle = '#e9ecee'; g2.beginPath(); g2.arc(128, 128, 126, 0, 7); g2.fill(); g2.fillStyle = '#16191b'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.font = '700 22px system-ui'; g2.fillText('iTEMP', 128, 92); g2.font = '18px system-ui'; g2.fillText('TMT182', 128, 164);
  const borne = { 1: 28, 2: -28, 6: 125, 5: 160, 4: 200, 3: 235 }, pos = {};
  g2.font = '700 22px system-ui';
  for (const k in borne) { const a = borne[k] * Math.PI / 180; pos[k] = [Math.cos(a) * 0.016, -Math.sin(a) * 0.016]; g2.fillText(k, 128 + Math.cos(a) * 62, 128 - Math.sin(a) * 62); }
  const tt = new THREE.CanvasTexture(ct); tt.colorSpace = THREE.SRGBColorSpace;
  const tampaT = new THREE.Mesh(new THREE.CircleGeometry(0.0215, 48), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6 })); tampaT.rotation.x = -Math.PI / 2; tampaT.position.y = yT0 + hT + 0.0002; gI.add(tampaT);
  const furoT = new THREE.Mesh(new THREE.CircleGeometry(0.004, 20), new THREE.MeshBasicMaterial({ color: 0x0c0e10 })); furoT.rotation.x = -Math.PI / 2; furoT.position.y = yT0 + hT + 0.0004; gI.add(furoT);
  const yB = yT0 + hT;
  for (const k in borne) { const p = cil(0.003, 0.0018, M.parafuso, yB, 10); p.position.x = pos[k][0]; p.position.z = pos[k][1]; gI.add(p); }
  // fios do Pt100: vermelhos nos bornes 5 e 6, brancos no 3 (e no 4, se o inserto tiver 4 fios)
  const sobe = (k, m, dx) => fio(gI, [V3(dx, yB - 0.004, 0), V3(dx, yB + 0.006, 0), V3(pos[k][0] * 0.55, yB + 0.009, pos[k][1] * 0.55), V3(pos[k][0], yB + 0.002, pos[k][1])], m);
  sobe(6, M.fioV, -0.001); sobe(5, M.fioV, 0.001); sobe(3, M.fioB, 0); if (fios === 4) sobe(4, M.fioB, 0.0015);
  // par do laço 4...20 mA: dos bornes 1 (+) e 2 (−) até o prensa-cabo
  const desce = (k, m, dz) => fio(gI, [V3(pos[k][0], yB + 0.002, pos[k][1]), V3(pos[k][0] * 1.1, yB + 0.012, pos[k][1] * 1.3), V3(-0.012, yB + 0.014, dz), V3(-0.03, yB - 0.004, dz), V3(-0.04, yH + 0.0205, dz * 0.3)], m, 0.001);
  desce(1, M.fioA, 0.006); desce(2, M.fioP, -0.006);
  rotulo(gI, 0.022, yT0 + hT / 2, () => `TMT182 · ${n1(E.tr.mA, 2)} mA`, true);
  rotulo(gI, 0.004, yH - N * 0.35, () => `Inserto Ø 6 · IL ${geo.IL}`, true);
  rotulo(gI, 0.004, yFim + compEl / 2, (s) => `Pt100 ${sen} · ${s.tr.rSensor == null ? 'aberto' : n1(s.tr.tElemento, 1) + ' °C'}`, true);

  // ======================= TAMPA =======================
  const gT = G('tampa');
  const pTampa = [[0.045, 0.051], [0.045, 0.060], [0.0392, 0.060], [0.0392, 0.084], [0.033, 0.0885], [0, 0.0895], [0, 0.0865], [0.031, 0.0855], [0.036, 0.081], [0.036, 0.060], [0.041, 0.057], [0.041, 0.051]].map((p) => [p[0], p[1] + yH]);
  gT.add(torno([...pTampa, pTampa[0]], M.cinza, 72)); faceCorte(gT, pTampa, M.fCinza);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = malha(new THREE.BoxGeometry(0.0034, 0.022, 0.0026), M.cinza); r.position.set(Math.sin(a) * 0.0398, yH + 0.072, Math.cos(a) * 0.0398); r.rotation.y = a; gT.add(r); }
  const trava = malha(new THREE.TorusGeometry(0.011, 0.0012, 6, 20), M.borracha); trava.position.set(-0.05, yH + 0.052, 0); gT.add(trava);
  rotulo(gT, 0.045, yH + 0.07, () => 'Tampa TA30H');

  alturaTotal = U + T + N + 0.0895;
  raiz.userData = { yBase: -U, yTopo: T + N + 0.0895 };
  aplicar(); enquadrar(false);
}

// ---------------------------------------------------------------------------
//  Corte, explosão e câmera
// ---------------------------------------------------------------------------
function aplicar() {
  for (const m of cortaveis) { m.clippingPlanes = corte ? [PLANO] : []; m.needsUpdate = true; }
  for (const f of faces) f.visible = corte;
}
const DESLOC = { poco: 0, pescoco: 0.05, corpo: 0.11, inserto: 0.31, tampa: 0.42 };
function posicionar() {
  for (const k in partes) partes[k].position.y = DESLOC[k] * kExp;
}
// Enquadra o conjunto inteiro (cabo à esquerda, instrumento, nomes à direita) e o
// deixa centralizado no quadro. Os nomes têm tamanho fixo em pixels; o instrumento
// é que cresce ou encolhe para tudo caber.
function enquadrar(suave = true) {
  if (!raiz || !recipiente) return;
  const w = recipiente.clientWidth, h = recipiente.clientHeight; if (!w || !h) return;
  const y0 = raiz.userData.yBase, y1 = raiz.userData.yTopo + (explodir ? DESLOC.tampa : 0), H = y1 - y0, meio = (y0 + y1) / 2;
  const tg = Math.tan((camera.fov * Math.PI) / 360), ang = corte ? 0.12 : 0.6, c = Math.cos(ang);
  // nomes com tamanho constante na tela
  const sx = (LARG_ROTULO * 2 * tg) / h; rotulos.forEach((r) => r.s.scale.set(sx, sx / 6, 1));
  pintarRotulos();
  const vis = rotulos.filter((r) => r.s.visible);
  const esq = 0.127 * c;                                        // até onde o cabo vai (m)
  const direita = (s) => { let R = 0.082 * c * s; for (const r of vis) R = Math.max(R, (r.x + 0.022) * c * s + r.wpx + 8); return R; };
  const largura = (s) => esq * s + direita(s);
  let s = (h * 0.9) / H;                                        // escala (px por metro) que enche a altura
  if (largura(s) > w - 14) { let a = 40, b = s; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (largura(m) > w - 14) b = m; else a = m; } s = a; }
  const d = h / (2 * tg * s);
  // nomes muito próximos (tampa, transmissor e cabeçote no corte) são afastados na vertical
  const sep = 30 / s, nomeDe = (g) => Object.keys(partes).find((k) => partes[k] === g);
  const ordem = vis.map((r) => ({ r, yw: r.y + (explodir ? DESLOC[nomeDe(r.g)] : 0) })).sort((a, b) => a.yw - b.yw);
  let ant = -Infinity;
  for (const o of ordem) {
    const y = Math.max(o.yw, ant + sep); ant = y;
    const yl = o.r.y + (y - o.yw);
    o.r.s.position.y = yl; o.r.linha.geometry.setFromPoints([V3(o.r.x, o.r.y, 0), V3(o.r.x + 0.02, yl, 0)]);
  }
  // centraliza o conjunto sem tirar o eixo de giro de cima do instrumento
  const eixoPx = (w - largura(s)) / 2 + esq * s;
  camera.setViewOffset(w, h, w / 2 - eixoPx, 0, w, h); camera.updateProjectionMatrix();
  const a1 = V3(0, meio, 0), p1 = V3(Math.sin(ang) * d, meio + H * 0.06, Math.cos(ang) * d);
  if (!suave) { camera.position.copy(p1); controles.target.copy(a1); animCam = null; return; }
  animCam = { t: 0, p0: camera.position.clone(), p1, a0: controles.target.clone(), a1 };
}

function iniciar(container) {
  recipiente = container;
  relogio = new THREE.Clock();
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);
  cena = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; cena.environmentIntensity = 0.85;
  camera = new THREE.PerspectiveCamera(28, 1, 0.01, 20);
  controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true; controles.dampingFactor = 0.08; controles.minDistance = 0.08; controles.maxDistance = 4;
  controles.addEventListener('start', () => { animCam = null; });
  const luz = new THREE.DirectionalLight(0xffffff, 2.2); luz.position.set(0.6, 1.4, 0.9); luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024); Object.assign(luz.shadow.camera, { left: -0.5, right: 0.5, top: 1.2, bottom: -0.6, near: 0.1, far: 4 }); luz.shadow.bias = -0.0005;
  cena.add(luz, new THREE.HemisphereLight(0xffffff, 0xb9b3a4, 0.6));
  criarMateriais();
  new ResizeObserver(() => {
    const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix(); enquadrar(false);
  }).observe(container);
  renderer.setAnimationLoop(quadro);
  pronto = true;
  if (E) atualizar(E);
}

let tLento = 0;
function quadro() {
  const dt = Math.min(relogio.getDelta(), 0.1);
  if (!renderer.domElement.offsetParent || !raiz) return;      // escondido: não gasta placa de vídeo
  const alvoK = explodir ? 1 : 0;
  if (Math.abs(alvoK - kExp) > 0.001) { kExp += (alvoK - kExp) * Math.min(1, dt * 5); posicionar(); } else if (kExp !== alvoK) { kExp = alvoK; posicionar(); }
  if (animCam) {
    animCam.t = Math.min(1, animCam.t + dt / 0.8); const k = animCam.t * animCam.t * (3 - 2 * animCam.t);
    camera.position.lerpVectors(animCam.p0, animCam.p1, k); controles.target.lerpVectors(animCam.a0, animCam.a1, k); if (animCam.t >= 1) animCam = null;
  }
  controles.update();
  tLento += dt;
  if (tLento > 0.3 && E) {
    tLento = 0;
    const cor = E.tr.rSensor == null ? '#666666' : window.corTemp(E.tr.tElemento);
    M.elemento.color.set(cor); M.elemento.emissive.set(cor);
    pintarRotulos();
  }
  renderer.render(cena, camera);
}

function atualizar(e) {
  E = e; if (!pronto) return;
  e.sensorFios = e.sensorFios || 3;
  const k = JSON.stringify([e.geo, e.sensorTipo, e.sensorFios, e.tx.p.tag, e.cfg.tag]);
  if (k !== chave) { chave = k; construir(e); posicionar(); }
}

window.Inst3D = {
  iniciar, atualizar,
  corte: (b) => { corte = b; aplicar(); enquadrar(); },
  explodir: (b) => { explodir = b; enquadrar(); },
  nomes: (b) => { nomes = b; enquadrar(); },
  centralizar: () => enquadrar(),
  get pronto() { return pronto; },
};
window.dispatchEvent(new Event('inst3d-pronto'));
