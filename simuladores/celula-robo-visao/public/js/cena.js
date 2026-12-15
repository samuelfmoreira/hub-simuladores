/* =====================================================================
   CENA 3D DA CÉLULA (three.js). Unidade: milímetro.
   Célula (X, Y, Z)  ->  three (x, y, z) = (X, Z, Y)
   ===================================================================== */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { criarRobo } from "./robo.js";
import { criarRoboCad } from "./robo-cad.js";
import { criarGalpao } from "./galpao.js";

const { GEO, PRODUTOS } = window.COMUM;
const VIMG = window.CVXV;
const rad = (g) => (g * Math.PI) / 180;

// ---------------------------------------------------------------------
// Materiais
// ---------------------------------------------------------------------
const mat = (cor, o = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, metalness: 0.1, ...o });
const M = {
  piso: mat(0x9aa0a6, { roughness: 0.9 }),
  mesa: mat(0xd9dcdf, { roughness: 0.45, metalness: 0.3 }),
  base: mat(0x2f3a45, { roughness: 0.7 }),
  aluminio: mat(0xc8ccd0, { roughness: 0.35, metalness: 0.85 }),
  aco: mat(0x8d949b, { roughness: 0.3, metalness: 0.9 }),
  preto: mat(0x1b1d20, { roughness: 0.55 }),
  borracha: mat(0x24272a, { roughness: 0.95 }),
  robo: mat(0xf2f3f4, { roughness: 0.35, metalness: 0.15 }),
  roboJunta: mat(0x30343a, { roughness: 0.5, metalness: 0.4 }),
  laranja: mat(0xf07a12, { roughness: 0.5 }),
  azul: mat(0x1d4f91, { roughness: 0.45, metalness: 0.2 }),
  vermelho: mat(0xc62828, { roughness: 0.5 }),
  amarelo: mat(0xf2c200, { roughness: 0.5 }),
  bandeja: mat(0x23272c, { roughness: 0.75 }),
  berco: mat(0x15181b, { roughness: 0.9 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xcfe6f7, transparent: true, opacity: 0.06, roughness: 0.08, metalness: 0, envMapIntensity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
  vidroPorta: new THREE.MeshPhysicalMaterial({ color: 0xe9eef2, transparent: true, opacity: 0.07, roughness: 0.08, envMapIntensity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
};

function caixa(w, h, d, m, x = 0, y = 0, z = 0, pai) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  if (pai) pai.add(o);
  return o;
}
function cilindro(r, h, m, x = 0, y = 0, z = 0, pai, seg = 28, r2) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg), m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  if (pai) pai.add(o);
  return o;
}

// Perfil de alumínio estrutural: canal em T ao longo do comprimento, tampas pretas nas pontas
const texPerfil = (deitado) => {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, "#b9bec3"); g.addColorStop(0.5, "#d6dadd"); g.addColorStop(1, "#b4b9be"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#3a3f45"; x.fillRect(26, 0, 12, 64); x.fillStyle = "#8d949b"; x.fillRect(24, 0, 2, 64); x.fillRect(38, 0, 2, 64); x.fillStyle = "#17191c"; x.fillRect(29, 0, 6, 64);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  if (deitado) { tx.center.set(0.5, 0.5); tx.rotation = Math.PI / 2; }
  return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.34, metalness: 0.8 });
};
const PERF_V = texPerfil(false), PERF_H = texPerfil(true), PERF_TAMPA = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 });
function perfil(w, h, d, x = 0, y = 0, z = 0, pai) {
  let mats;                                                   // ordem das faces: +x, -x, +y, -y, +z, -z
  if (h >= w && h >= d) mats = [PERF_V, PERF_V, PERF_TAMPA, PERF_TAMPA, PERF_V, PERF_V];
  else if (w >= d) mats = [PERF_TAMPA, PERF_TAMPA, PERF_H, PERF_H, PERF_H, PERF_H];
  else mats = [PERF_H, PERF_H, PERF_V, PERF_V, PERF_TAMPA, PERF_TAMPA];
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  if (pai) pai.add(o);
  return o;
}

// ---------------------------------------------------------------------
// Texturas das peças: a MESMA imagem que o CV-X gera (cena + defeito)
// ---------------------------------------------------------------------
const cacheTex = new Map();
function imagemCanvas(desc, recorte) {
  const img = VIMG.gerarCena(desc);
  const [u, v, w, h] = recorte || [-320, -240, 640, 480];
  const x0 = Math.round(320 + u), y0 = Math.round(240 + v);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const id = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * img.w + (x0 + x)) * 3, o = (y * w + x) * 4;
    id.data[o] = img.d[i]; id.data[o + 1] = img.d[i + 1]; id.data[o + 2] = img.d[i + 2]; id.data[o + 3] = 255;
  }
  ctx.putImageData(id, 0, 0);
  return c;
}
function texturaPeca(produto, defeitos) {
  const chave = produto + "|" + defeitos.join(",");
  if (!cacheTex.has(chave)) {
    const d = {}; defeitos.forEach((k) => { d[k] = true; });
    const P = PRODUTOS[produto];
    const rec = P.redondo ? [-160, -160, 320, 320] : P.recorte;
    const t = new THREE.CanvasTexture(imagemCanvas({ cena: produto, semente: 7, pose: {}, defeitos: d, dados: {}, camera: { obturador: "1/1000", sensibilidade: 1.08 } }, rec));
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    cacheTex.set(chave, t);
  }
  return cacheTex.get(chave);
}

const COR_LADO = { placa: 0x0c5a30, etiqueta: 0xb89a6a, tampas: 0x5c5f63, blister: 0xaab0b6, flange: 0x2a2c30 };
function criarPeca(p) {
  const P = PRODUTOS[p.p], g = new THREE.Group();
  const topo = new THREE.MeshStandardMaterial({ map: texturaPeca(p.p, p.d), roughness: p.p === "blister" ? 0.3 : 0.6, metalness: p.p === "blister" ? 0.5 : 0.05 });
  const lado = mat(COR_LADO[p.p] || 0x666666, { roughness: 0.7 });
  let corpo;
  if (P.redondo) corpo = new THREE.Mesh(new THREE.CylinderGeometry(P.w / 2, P.w / 2, P.esp, 48), [lado, topo, lado]);
  else corpo = new THREE.Mesh(new THREE.BoxGeometry(P.w, P.esp, P.h), [lado, lado, topo, lado, lado, lado]);
  corpo.position.y = P.esp / 2; corpo.castShadow = true; corpo.receiveShadow = true;
  g.add(corpo);
  if (p.p === "placa") {
    // relevo dos componentes maiores (o resto é a textura)
    const semCap = p.d.includes("semCapacitor");
    if (!semCap) cilindro(8.2, 11, mat(0x2a3a8c, { roughness: 0.35, metalness: 0.3 }), 30, P.esp + 5.5, -15, g, 24);
    const ci = caixa(30, 2.6, 18, M.preto, -10, P.esp + 1.3, 5, g);
    if (p.d.includes("chipGirado")) ci.rotation.y = Math.PI / 2;
    caixa(50, 7, 14, mat(0xe9e7df, { roughness: 0.5 }), -17.5, P.esp + 3.5, 24.5, g);
    for (let i = 0; i < 8; i++) caixa(1.6, 2.2, 9, mat(0xc9a43a, { roughness: 0.3, metalness: 0.9 }), -38.5 + i * 6, P.esp + 4.2, 26.5, g).castShadow = false;
    [[-48.75, -31.25], [48.75, -31.25], [-48.75, 31.25], [48.75, 31.25]].forEach(([x, z], i) => {
      if (i === 3 && p.d.includes("semParafuso")) return;
      cilindro(2.9, 1.4, M.aco, x, P.esp + 0.7, z, g, 14).castShadow = false;
    });
  }
  // contorno vermelho quando fica mal encaixada
  const aviso = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(P.w + 5, P.esp + 4, P.h + 5)), new THREE.LineBasicMaterial({ color: 0xff2020 }));
  aviso.position.y = P.esp / 2; aviso.visible = false;
  g.add(aviso);
  g.userData = { aviso, produto: p.p, chave: p.d.join(",") };
  return g;
}

// ---------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------
/**
 * @param canvas  onde desenhar
 * @param vr      só na página do celular (realidade virtual): { leve, pixelRatio, quadro(dt, t) }.
 *                A cena é a mesma da tela do PC; muda quem faz o desenho final (um olho de cada vez, em vr.js).
 */
export function criarCena(canvas, vr = null) {
  const METRO = 1000;                    // unidades da cena por metro (a cena trabalha em mm)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve), powerPreference: "high-performance" });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0xaab4bc);
  cena.fog = new THREE.Fog(0xaab4bc, 9000, 70000);          // névoa leve: só dá profundidade ao fundo do galpão
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(38, 1, 20, 45000);
  const ctrl = new OrbitControls(camera, canvas);
  ctrl.enableDamping = true; ctrl.dampingFactor = 0.08;
  ctrl.maxPolarAngle = Math.PI * 0.495; ctrl.minDistance = 250; ctrl.maxDistance = 4200;
  ctrl.enabled = !vr;                    // no óculos quem manda na câmera é a cabeça

  cena.add(new THREE.HemisphereLight(0xdfe9f5, 0x39414a, 0.55));
  const sol = new THREE.DirectionalLight(0xffffff, 2.1);
  sol.position.set(-700, 1900, 1100);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -1300, right: 1300, top: 1100, bottom: -1100, near: 200, far: 4200 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 1.2;
  cena.add(sol);

  // ---------------- qualidade da imagem ----------------
  // "alta": oclusão de ambiente (sombra de contato nos cantos e sob as peças) e brilho nas luzes.
  // "normal": só o desenho direto, para PCs mais simples. Se a alta ficar lenta, a cena troca sozinha.
  const pedido = new URLSearchParams(location.search).get("q");
  let guardada = null;
  try {
    guardada = localStorage.getItem("celula.qualidade");
    // "normal" gravado pela medição antiga (que contava o engasgo da abertura): mede de novo, uma vez
    if (guardada === "normal" && !["manual", "auto2"].includes(localStorage.getItem("celula.qualidadeOrigem"))) guardada = null;
  } catch (e) { /* sem armazenamento */ }
  let qualidade = vr ? "normal" : pedido || guardada || "alta", composer = null, medida = { n: 0, soma: 0, ant: 0, feita: !!pedido || !!window.__filme || !!vr };
  function montarPos() {
    if (composer) { composer.dispose(); composer = null; }
    if (vr || qualidade !== "alta") return;        // no celular: caro demais, e o passe de tela cheia não respeita a meia tela de cada olho
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight);
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType }));
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    composer.addPass(new RenderPass(cena, camera));
    const ao = new GTAOPass(cena, camera, w, h);
    ao.updateGtaoMaterial({ radius: 60, distanceExponent: 1.5, thickness: 1.4, scale: 1.15, samples: 8, screenSpaceRadius: false });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    ao.blendIntensity = 0.85;
    composer.addPass(ao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.35, 2.6));
    composer.addPass(new OutputPass());
  }
  function definirQualidade(q, automatico) {
    qualidade = q === "normal" ? "normal" : "alta";
    if (!automatico) medida.feita = true;
    try { localStorage.setItem("celula.qualidade", qualidade); localStorage.setItem("celula.qualidadeOrigem", automatico ? "auto2" : "manual"); } catch (e) { /* sem armazenamento */ }
    montarPos();
    if (api.aoQualidade) api.aoQualidade(qualidade, !!automatico);
  }

  const Zm = GEO.mesa.z;                 // topo da mesa (altura three)
  const PISO = Zm - 780;

  // ---------------- ajudantes: tubo curvo, placa com desenho, triângulo de aviso ----------------
  const tuboCurvo = (pts, r, m, pai = cena, seg = 24) => {
    const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, r, 8), m);
    o.castShadow = true; pai.add(o); return o;
  };
  const placa = (w, h, desenhar, res = 4) => {
    const c = document.createElement("canvas"); c.width = Math.round(w * res); c.height = Math.round(h * res);
    desenhar(c.getContext("2d"), c.width, c.height);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55, transparent: true }));
  };
  const triangulo = (c, x, y, l) => {
    c.fillStyle = "#f2c200"; c.beginPath(); c.moveTo(x, y - l * 0.5); c.lineTo(x + l * 0.56, y + l * 0.45); c.lineTo(x - l * 0.56, y + l * 0.45); c.closePath(); c.fill();
    c.lineWidth = l * 0.07; c.strokeStyle = "#1b1d20"; c.lineJoin = "round"; c.stroke();
    c.fillStyle = "#1b1d20"; c.fillRect(x - l * 0.04, y - l * 0.2, l * 0.08, l * 0.36); c.beginPath(); c.arc(x, y + l * 0.3, l * 0.055, 0, 7); c.fill();
  };

  // ---------------- piso e base da máquina ----------------
  const cvPiso = document.createElement("canvas"); cvPiso.width = cvPiso.height = 512;
  { const c = cvPiso.getContext("2d"); c.fillStyle = "#8f979d"; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) { const v = 120 + Math.random() * 60; c.fillStyle = `rgba(${v},${v + 4},${v + 8},${0.10 + Math.random() * 0.22})`; c.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    c.strokeStyle = "rgba(60,66,72,.5)"; c.lineWidth = 2; c.strokeRect(0, 0, 512, 512); }           // junta de dilatação
  const texPiso = new THREE.CanvasTexture(cvPiso); texPiso.wrapS = texPiso.wrapT = THREE.RepeatWrapping; texPiso.repeat.set(9, 9); texPiso.colorSpace = THREE.SRGBColorSpace; texPiso.anisotropy = 8;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(27000, 27000), new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.38, metalness: 0.05 }));
  piso.rotation.x = -Math.PI / 2; piso.position.y = PISO; piso.receiveShadow = true;
  cena.add(piso);
  // o galpão da fábrica em volta da célula (galpao.js): estrutura, paredes, estação anterior da linha, utilidades, porta-paletes e sinalização
  criarGalpao(cena, PISO);
  // faixa de segurança amarela no piso
  const faixa = new THREE.Mesh(new THREE.RingGeometry(1, 1.04, 4), new THREE.MeshBasicMaterial({ color: 0xf2c200 }));
  const mw = GEO.mesa.x1 - GEO.mesa.x0, md = GEO.mesa.y1 - GEO.mesa.y0, mcx = (GEO.mesa.x0 + GEO.mesa.x1) / 2, mcy = (GEO.mesa.y0 + GEO.mesa.y1) / 2;
  [[mw + 520, 40, 0, md / 2 + 240], [mw + 520, 40, 0, -md / 2 - 240], [40, md + 520, mw / 2 + 240, 0], [40, md + 520, -mw / 2 - 240, 0]].forEach(([w, d, x, z]) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), faixa.material);
    f.rotation.x = -Math.PI / 2; f.position.set(mcx + x, PISO + 2, mcy + z); cena.add(f);
  });
  { const c = document.createElement("canvas"); c.width = 512; c.height = 512; const q = c.getContext("2d"); q.fillStyle = "#cfd3d6"; q.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = 170 + Math.random() * 70; q.strokeStyle = `rgba(${v},${v + 2},${v + 5},${0.05 + Math.random() * 0.12})`; q.lineWidth = Math.random() < 0.08 ? 2 : 1; const y = Math.random() * 512, x = Math.random() * 512, l = 60 + Math.random() * 260; q.beginPath(); q.moveTo(x, y); q.lineTo(x + l, y); q.stroke(); }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 2); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const topo = new THREE.MeshStandardMaterial({ map: tx, color: 0xb9bdc1, roughness: 0.48, metalness: 0.5 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(mw, 30, md), [M.mesa, M.mesa, topo, M.mesa, M.mesa, M.mesa]); m.position.set(mcx, Zm - 15, mcy); m.receiveShadow = true; m.castShadow = true; cena.add(m); }
  caixa(mw - 20, 700, md - 20, M.base, mcx, Zm - 380, mcy, cena);
  caixa(mw + 10, 50, md + 10, M.preto, mcx, PISO + 25, mcy, cena);
  // portas do armário da base (detalhe)
  for (let i = 0; i < 4; i++) caixa(mw / 4 - 30, 560, 6, mat(0x3a4653, { roughness: 0.6, metalness: 0.2 }), GEO.mesa.x0 + mw / 8 + i * (mw / 4), Zm - 390, GEO.mesa.y1 - 8, cena);

  // ---------------- esteira principal (transportador de correia) ----------------
  const E = GEO.esteira, compE = E.x1 - E.x0, cxE = (E.x0 + E.x1) / 2;
  const R_TAMBOR = 23, Y_EIXO = -R_TAMBOR - 2, ZL = E.larg / 2;
  // correia de PVC: trama fina, bordas e emenda vulcanizada em diagonal (uma por volta da textura)
  const cvB = document.createElement("canvas"); cvB.width = 512; cvB.height = 256;
  { const c = cvB.getContext("2d"); c.fillStyle = "#26292d"; c.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 512; x += 4) { c.fillStyle = (x + y) % 8 ? "#2b2e33" : "#22252a"; c.fillRect(x, y, 2, 2); }
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; c.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 30, 1); }       // riscos de uso
    c.fillStyle = "#1c1e21"; c.fillRect(0, 0, 512, 5); c.fillRect(0, 251, 512, 5);
    c.strokeStyle = "rgba(70,75,82,.9)"; c.lineWidth = 3; c.beginPath(); c.moveTo(200, 0); c.lineTo(260, 256); c.stroke(); }
  const texB = new THREE.CanvasTexture(cvB); texB.wrapS = texB.wrapT = THREE.RepeatWrapping; texB.repeat.set(compE / 1200, 1); texB.colorSpace = THREE.SRGBColorSpace; texB.anisotropy = 8;
  const matCorreia = new THREE.MeshStandardMaterial({ map: texB, roughness: 0.82, metalness: 0.02 });
  const PASSO_TEX = 1200;                                                                       // mm de correia por volta da textura
  { const c = new THREE.Mesh(new THREE.BoxGeometry(compE, 3, E.larg - 4), [M.borracha, M.borracha, matCorreia, M.borracha, M.borracha, M.borracha]); c.position.set(cxE, -1.5, 0); c.receiveShadow = true; cena.add(c); }
  caixa(compE - 20, 3, E.larg - 2, mat(0xc6cbce, { roughness: 0.3, metalness: 0.9 }), cxE, -4.6, 0, cena);                    // mesa de deslizamento (inox)
  caixa(compE, 3, E.larg - 4, M.borracha, cxE, Y_EIXO - R_TAMBOR - 1.5, 0, cena).castShadow = false;                            // retorno da correia
  // longarinas de perfil, travessas e pés reguláveis
  [-1, 1].forEach((s) => perfil(compE - 36, 56, 30, cxE, -34, s * (ZL + 15), cena));
  for (let x = E.x0 + 110; x < E.x1 - 60; x += 240) {
    perfil(30, 30, E.larg, x, -44, 0, cena).castShadow = false;
    [-1, 1].forEach((s) => { perfil(30, 30, 30, x, Zm + 18, s * (ZL + 15), cena); caixa(60, 5, 46, M.aco, x, Zm + 2.5, s * (ZL + 15), cena); [-20, 20].forEach((d) => cilindro(4, 4, M.preto, x + d, Zm + 7, s * (ZL + 15), cena, 6)); });
  }
  // guias laterais de inox em suportes reguláveis com manípulo
  [-1, 1].forEach((s) => {
    caixa(compE - 90, 16, 2.5, mat(0xc6cbce, { roughness: 0.28, metalness: 0.92 }), cxE - 10, 13, s * (ZL - 1), cena);
    for (let x = E.x0 + 60; x < E.x1 - 40; x += 215) {
      caixa(14, 34, 4, M.aco, x, 4, s * (ZL + 2.5), cena); caixa(14, 4, 26, M.aco, x, -8, s * (ZL + 14), cena);
      const k = cilindro(8, 9, M.preto, x, 10, s * (ZL + 9), cena, 8); k.rotation.x = Math.PI / 2;
    }
  });
  // tambores: giram com a correia (o de saída é o motriz; o de entrada tem esticador)
  const tambores = [];
  [E.x0, E.x1].forEach((x, i) => {
    const g = new THREE.Group(); g.position.set(x, Y_EIXO, 0); cena.add(g);
    const tb = cilindro(R_TAMBOR, E.larg - 4, i ? mat(0x1a1b1d, { roughness: 0.95 }) : M.borracha, 0, 0, 0, g, 36); tb.rotation.x = Math.PI / 2;
    const ex = cilindro(9, E.larg + 96, M.aco, 0, 0, 0, g, 18); ex.rotation.x = Math.PI / 2;
    [-1, 1].forEach((s) => { const d = cilindro(R_TAMBOR - 3, 3, M.aco, 0, 0, s * (ZL - 1.2), g, 28); d.rotation.x = Math.PI / 2; for (let k = 0; k < 3; k++) { const a = k * 2.094; const p = cilindro(2.6, 3, M.preto, Math.cos(a) * 13, Math.sin(a) * 13, s * (ZL + 0.4), g, 6); p.rotation.x = Math.PI / 2; } caixa(4, 3, 14, M.preto, 0, 9.5, s * (ZL + 44), g); });
    tambores.push(g);
    // mancais flangeados e, na entrada, esticador de fuso
    [-1, 1].forEach((s) => {
      const mz = s * (ZL + 34);
      caixa(52, 46, 14, mat(0x2f6e4a, { roughness: 0.5, metalness: 0.35 }), x, Y_EIXO, mz, cena);
      const an = cilindro(15, 16, mat(0x2f6e4a, { roughness: 0.5, metalness: 0.35 }), x, Y_EIXO, mz, cena, 20); an.rotation.x = Math.PI / 2;
      [[-19, 16], [19, 16], [-19, -16], [19, -16]].forEach(([a, b]) => { const p = cilindro(3.2, 17, M.aco, x + a, Y_EIXO + b, mz, cena, 6); p.rotation.x = Math.PI / 2; });
      { const gr = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), mat(0xb08d3c, { metalness: 0.9, roughness: 0.4 })); gr.position.set(x, Y_EIXO + 24.5, mz); cena.add(gr); }   // graxeira
      if (i === 0) { const f = cilindro(4, 90, M.aco, x + 62, Y_EIXO, mz, cena, 10); f.rotation.z = Math.PI / 2; caixa(10, 30, 14, M.aco, x + 104, Y_EIXO, mz, cena); [86, 112].forEach((d) => { const n = cilindro(7.5, 6, M.aco, x + d, Y_EIXO, mz, cena, 6); n.rotation.z = Math.PI / 2; }); }
    });
  });
  // ---------------------------------------------------------------------------------------------------------
  // MOTORREDUTOR do tambor de saída: redutor de rosca sem fim de eixo oco, montado no próprio eixo do tambor
  // e travado por braço de torque; motor de indução trifásico flangeado (B14), com aletas, tampa defletora,
  // caixa de ligação e plaqueta. A ponta do eixo (com chaveta e arruela de retenção) gira com a correia.
  // ---------------------------------------------------------------------------------------------------------
  const acoplamento = new THREE.Group();
  { const xM = E.x1, zR = ZL + 84, yW = Y_EIXO + 38;                        // eixo de saída em (xM, Y_EIXO); rosca sem fim 38 mm acima
    const fund = new THREE.MeshStandardMaterial({ color: 0xb4b9be, roughness: 0.58, metalness: 0.62 });              // alumínio injetado
    const tinta = new THREE.MeshPhysicalMaterial({ color: 0x1b4c93, roughness: 0.42, metalness: 0.15, clearcoat: 0.45, clearcoatRoughness: 0.35 });
    const tintaEsc = new THREE.MeshPhysicalMaterial({ color: 0x163f7c, roughness: 0.48, metalness: 0.15, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    const zinc = mat(0xc6cbce, { roughness: 0.3, metalness: 0.92 }), latao = mat(0xb08d3c, { roughness: 0.4, metalness: 0.9 });
    const arred = (w, h, d, r, m, x, y, z, pai = cena) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; pai.add(o); return o; };
    const cz = (r, l, m, x, y, z, seg = 28, r2) => { const o = cilindro(r, l, m, x, y, z, cena, seg, r2); o.rotation.x = Math.PI / 2; return o; };      // eixo em Z
    const cx = (r, l, m, x, y, z, seg = 28, r2) => { const o = cilindro(r, l, m, x, y, z, cena, seg, r2); o.rotation.z = -Math.PI / 2; return o; };     // eixo em X
    const sext = (r, l, m, x, y, z, eixo) => { const o = cilindro(r, l, m, x, y, z, cena, 6); if (eixo === "z") o.rotation.x = Math.PI / 2; if (eixo === "x") o.rotation.z = Math.PI / 2; return o; };

    // ---------- redutor ----------
    const yC = Y_EIXO + 16, HW = 88, HH = 112, HD = 64;
    arred(HW, HH, HD, 9, fund, xM, yC, zR);
    // nervuras de refrigeração nas quatro faces laterais e reforços em cruz
    for (let k = -3; k <= 3; k++) { if (k === 0) continue; caixa(3, HH - 26, HD + 5, fund, xM + k * 11.5, yC, zR, cena).castShadow = false; }
    for (let k = -4; k <= 4; k++) { caixa(HW + 5, 3, HD - 12, fund, xM, yC + k * 11, zR, cena).castShadow = false; }
    // flanges de saída dos dois lados: tampa, anel de vedação, parafusos e furo do eixo oco
    [-1, 1].forEach((s) => {
      cz(34, 7, fund, xM, Y_EIXO, zR + s * (HD / 2 + 2.5), 36);
      cz(24, 3, mat(0x2a2c2f, { roughness: 0.7 }), xM, Y_EIXO, zR + s * (HD / 2 + 6.2), 32);                               // retentor
      cz(15, 3.4, zinc, xM, Y_EIXO, zR + s * (HD / 2 + 6.6), 28);                                                           // bucha do eixo oco
      for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.52; sext(3.4, 4, M.aco, xM + Math.cos(a) * 28.5, Y_EIXO + Math.sin(a) * 28.5, zR + s * (HD / 2 + 7), "z"); }
    });
    // entrada (lado do motor): flange B14 redonda com quatro parafusos; do outro lado, tampa do mancal da rosca
    cx(41, 10, fund, xM - HW / 2 - 4, yW, zR, 36);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => sext(3.6, 5, M.aco, xM - HW / 2 - 10.5, yW + a * 26, zR + b * 26, "x"));
    cx(21, 8, fund, xM + HW / 2 + 3, yW, zR, 28); cx(13, 3, zinc, xM + HW / 2 + 8, yW, zR, 24);
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; sext(2.6, 4, M.aco, xM + HW / 2 + 8, yW + Math.cos(a) * 16, zR + Math.sin(a) * 16, "x"); }
    // bujões: respiro em cima, visor de nível de lado e dreno embaixo
    sext(5.5, 5, latao, xM + 18, yC + HH / 2 + 2, zR, "y"); cilindro(3, 5, latao, xM + 18, yC + HH / 2 + 6, zR, cena, 10);
    cx(6.5, 4, latao, xM + HW / 2 + 2, Y_EIXO - 6, zR + 16, 6); cx(4.4, 1.2, new THREE.MeshPhysicalMaterial({ color: 0xc98a1a, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.85 }), xM + HW / 2 + 4.3, Y_EIXO - 6, zR + 16, 16);
    sext(5, 4, M.aco, xM - 14, yC - HH / 2 - 1.5, zR, "y");
    // pés com furos de fixação (não usados: o redutor é pendurado no eixo)
    [-1, 1].forEach((s) => { arred(HW + 6, 9, 14, 2.5, fund, xM, yC - HH / 2 + 4.5, zR + s * (HD / 2 + 4)); [-30, 30].forEach((d) => cilindro(4.2, 9.4, mat(0x1b1d20), xM + d, yC - HH / 2 + 4.5, zR + s * (HD / 2 + 4), cena, 12)); });
    // braço de torque: chapa presa ao redutor e à longarina, com bucha de borracha
    caixa(26, 7, zR - HD / 2 - (ZL + 30) + 26, zinc, xM - 30, yC - HH / 2 + 12, (zR - HD / 2 + ZL + 30) / 2 - 2, cena);
    caixa(26, 30, 6, zinc, xM - 30, yC - HH / 2 + 24, ZL + 33, cena);
    cz(8, 9, M.borracha, xM - 30, yC - HH / 2 + 28, ZL + 38, 16); sext(5.5, 5, M.aco, xM - 30, yC - HH / 2 + 28, ZL + 44, "z");
    sext(5, 5, M.aco, xM - 30, yC - HH / 2 + 17, zR - HD / 2 + 4, "y");
    // plaqueta do redutor
    { const pl = placa(46, 26, (c, w, h) => { c.fillStyle = "#d9dcde"; c.fillRect(0, 0, w, h); c.strokeStyle = "#4a5056"; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); c.fillStyle = "#1b4c93"; c.fillRect(2, 2, w - 4, h * 0.24); c.fillStyle = "#fff"; c.font = `bold ${h * 0.18}px Arial`; c.textBaseline = "middle"; c.fillText("REDUTOR ROSCA SEM FIM", w * 0.04, h * 0.14);
        c.fillStyle = "#17191b"; c.font = `${h * 0.15}px Arial`; ["Tam. 040      i = 30 : 1", "n₂ = 56 min⁻¹   M₂ = 24 Nm", "Óleo ISO VG 320   0,3 L"].forEach((l, i) => c.fillText(l, w * 0.05, h * (0.42 + i * 0.2)));
        [[0.04, 0.9], [0.96, 0.9]].forEach(([a, b]) => { c.fillStyle = "#8a9096"; c.beginPath(); c.arc(w * a, h * b, h * 0.035, 0, 7); c.fill(); }); }, 10);
      pl.position.set(xM, yC + 30, zR + HD / 2 + 3.2); cena.add(pl); }
    // ponta do eixo do tambor atravessando o eixo oco: chaveta, arruela e parafuso de retenção (gira)
    acoplamento.position.set(xM, Y_EIXO, zR + HD / 2 + 8.4); cena.add(acoplamento);
    { const e = cilindro(10.5, 5, M.aco, 0, 0, 1, acoplamento, 24); e.rotation.x = Math.PI / 2;
      caixa(4.4, 5.5, 5.2, mat(0x2a2c2f, { metalness: 0.7, roughness: 0.4 }), 0, 9.6, 1, acoplamento);                      // chaveta
      const ar = cilindro(8.2, 1.6, zinc, 0, 0, 4.2, acoplamento, 20); ar.rotation.x = Math.PI / 2;
      const pf = cilindro(4.6, 4, mat(0x2a2c2f, { metalness: 0.7, roughness: 0.4 }), 0, 0, 6.6, acoplamento, 6); pf.rotation.x = Math.PI / 2; }

    // ---------- motor ----------
    const x0M = xM - HW / 2 - 9, RC = 31, LC = 96;                           // face da flange; raio e comprimento da carcaça
    cx(40, 9, tinta, x0M - 4.5, yW, zR, 40);                                 // tampa dianteira (flange)
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => sext(3.2, 4, M.aco, x0M - 9.5, yW + a * 26, zR + b * 26, "x"));
    cx(RC - 2.5, LC, tintaEsc, x0M - 9 - LC / 2, yW, zR, 40);            // fundo entre as aletas (mais escuro, na sombra)
    // aletas longitudinais em toda a volta, menos sob a caixa de ligação
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2 + 0.06;
      if (Math.sin(a) > 0.82) continue;
      const f = caixa(LC - 6, 10.5, 2.6, tinta, x0M - 9 - LC / 2, yW + Math.sin(a) * (RC + 1.2), zR + Math.cos(a) * (RC + 1.2), cena); f.rotation.x = Math.PI / 2 - a;
    }
    cx(34.5, 8, tinta, x0M - 9 - LC - 4, yW, zR, 40);                        // tampa traseira
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785; sext(2.6, 3, M.aco, x0M - 9 - LC - 8.4, yW + Math.sin(a) * 30, zR + Math.cos(a) * 30, "x"); }   // tirantes
    // tampa defletora com grade perfurada e três parafusos
    const xV = x0M - 9 - LC - 8 - 19;
    cx(37, 38, tintaEsc, xV, yW, zR, 40); cx(36, 3, tintaEsc, xV - 19.6, yW, zR, 40, 33);
    { const gr = placa(68, 68, (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = "#163f7c"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.5, 0, 7); c.fill();
        c.fillStyle = "#07090c";                                             // furos oblongos em anéis
        [[0.11, 6], [0.2, 10], [0.29, 14], [0.38, 18]].forEach(([r, n]) => { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r * 9; c.save(); c.translate(w / 2 + Math.cos(a) * w * r, w / 2 + Math.sin(a) * w * r); c.rotate(a + Math.PI / 2); c.beginPath(); c.roundRect(-w * 0.032, -w * 0.016, w * 0.064, w * 0.032, w * 0.016); c.fill(); c.restore(); } });
        c.beginPath(); c.arc(w / 2, w / 2, w * 0.045, 0, 7); c.fill(); }, 8);
      gr.position.set(xV - 21.3, yW, zR); gr.rotation.y = -Math.PI / 2; cena.add(gr); }
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 1.57; const pz = cilindro(2.6, 2.4, zinc, xV + 6, yW + Math.sin(a) * 37.6, zR + Math.cos(a) * 37.6, cena, 10); pz.rotation.x = -a + Math.PI / 2; }
    // caixa de ligação: base fundida, tampa com quatro parafusos e junta, prensa-cabo e cabo de força
    const xB = x0M - 9 - LC * 0.42, yB = yW + RC + 11;
    arred(50, 22, 46, 4, tinta, xB, yB, zR); caixa(52, 1.6, 48, M.borracha, xB, yB + 11.6, zR, cena).castShadow = false; arred(52, 7, 48, 3, tinta, xB, yB + 15.5, zR);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => cilindro(2.4, 2, zinc, xB + a * 21, yB + 19.6, zR + b * 19, cena, 10));
    sext(8.6, 5, zinc, xB, yB - 1, zR + 25.5, "z"); cz(6.6, 10, zinc, xB, yB - 1, zR + 31, 14); cz(5.2, 6, M.preto, xB, yB - 1, zR + 38, 12);
    tuboCurvo([[xB, yB - 1, zR + 40], [xB, yB - 6, zR + 62], [xB - 10, yB - 50, zR + 74], [xB - 34, Zm + 34, zR + 60], [xB - 70, Zm + 5, zR + 26]], 4.2, mat(0x1b1d20, { roughness: 0.7 }), cena, 32);
    // plaqueta rebitada na carcaça, do lado do operador
    { const pl = placa(48, 30, (c, w, h) => { c.fillStyle = "#d4d7d9"; c.fillRect(0, 0, w, h); c.strokeStyle = "#4a5056"; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
        c.fillStyle = "#17191b"; c.font = `bold ${h * 0.17}px Arial`; c.textBaseline = "middle"; c.fillText("MOTOR DE INDUÇÃO 3~", w * 0.05, h * 0.14);
        c.font = `${h * 0.125}px Arial`; ["0,18 kW   4 polos   IP55", "220/380 V   Δ/Y   60 Hz", "0,98/0,57 A   1680 min⁻¹", "cos φ 0,68   Isol. F   S1"].forEach((l, i) => c.fillText(l, w * 0.05, h * (0.36 + i * 0.155)));
        [[0.035, 0.1], [0.965, 0.1], [0.035, 0.9], [0.965, 0.9]].forEach(([a, b]) => { c.fillStyle = "#8a9096"; c.beginPath(); c.arc(w * a, h * b, h * 0.03, 0, 7); c.fill(); }); }, 10);
      caixa(50, 32, 5, tinta, x0M - 9 - LC * 0.5, yW - 4, zR + RC + 2.2, cena).castShadow = false;
      pl.position.set(x0M - 9 - LC * 0.5, yW - 4, zR + RC + 4.9); cena.add(pl); }
    // aterramento
    sext(3, 3, latao, x0M - 16, yW - RC - 2.5, zR + 8, "y");
  }
  // saída da máquina anterior: carenagem de inox com cortina de tiras
  { const inox = mat(0xbfc5c9, { roughness: 0.32, metalness: 0.85 }), xT = E.x0 - 6, wT = 170, hT = 150;
    caixa(wT, 6, E.larg + 90, inox, xT, hT, 0, cena);
    [-1, 1].forEach((s) => caixa(wT, hT + 60, 6, inox, xT, hT / 2 - 30, s * (ZL + 42), cena));
    caixa(6, hT - 46, E.larg + 84, inox, xT - wT / 2 + 3, hT / 2 + 23, 0, cena);
    caixa(8, 14, E.larg + 84, M.amarelo, xT + wT / 2 - 4, hT - 12, 0, cena);
    for (let z = -ZL + 8; z < ZL; z += 22) { const tira = new THREE.Mesh(new THREE.PlaneGeometry(20, hT - 34), new THREE.MeshPhysicalMaterial({ color: 0xf2d98a, transparent: true, opacity: 0.32, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false })); tira.position.set(xT + wT / 2 - 10, (hT - 20) / 2 + 12, z); tira.rotation.y = Math.PI / 2; cena.add(tira); }
    const pl = placa(120, 30, (c, w, h) => { c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = `bold ${h * 0.5}px Arial`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ENTRADA DE PLACAS", w / 2, h / 2); });
    pl.position.set(xT, hT - 30, ZL + 45.4); cena.add(pl); }

  // ---------------- sensores fotoelétricos M18 (retrorreflexivos) ----------------
  const sensores = {};
  const cvRefl = document.createElement("canvas"); cvRefl.width = cvRefl.height = 64;
  { const c = cvRefl.getContext("2d"); c.fillStyle = "#f3e9c8"; c.fillRect(0, 0, 64, 64); c.strokeStyle = "#c9b574"; c.lineWidth = 1;
    for (let y = 0; y < 72; y += 8) for (let x = (y / 8) % 2 ? -4 : 0; x < 72; x += 8) { c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + 4.4 * Math.cos(k * Math.PI / 3), y + 4.4 * Math.sin(k * Math.PI / 3)); c.closePath(); c.stroke(); } }
  const matRefl = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cvRefl), roughness: 0.25, metalness: 0.3 }); matRefl.map.colorSpace = THREE.SRGBColorSpace;
  const matRosca = mat(0xb9bfc4, { roughness: 0.32, metalness: 0.9 });
  [["S1", GEO.s1], ["S2", GEO.s2], ["S3", GEO.s3]].forEach(([n, x]) => {
    const g = new THREE.Group(), zs = -(E.larg / 2 + 34), ys = 20;
    caixa(30, 4, 44, M.aco, 0, -4, zs - 6, g); caixa(30, 46, 4, M.aco, 0, 17, zs - 26, g);          // suporte em L
    const corpo = cilindro(9, 62, matRosca, 0, ys, zs - 14, g, 20); corpo.rotation.x = Math.PI / 2;
    for (let k = 0; k < 14; k++) { const a = cilindro(9.5, 1.2, mat(0x8e959b, { roughness: 0.4, metalness: 0.9 }), 0, ys, zs + 12 - k * 3.4, g, 16); a.rotation.x = Math.PI / 2; a.castShadow = false; }
    [zs - 22, zs - 31].forEach((z) => { const p = cilindro(14, 5, M.aco, 0, ys, z, g, 6); p.rotation.x = Math.PI / 2; });   // porcas
    const lente = cilindro(7.5, 2, mat(0x5a0d0d, { roughness: 0.15 }), 0, ys, zs + 17.5, g, 20); lente.rotation.x = Math.PI / 2;
    const tras = cilindro(8.6, 9, M.preto, 0, ys, zs - 49, g, 20); tras.rotation.x = Math.PI / 2;
    const led = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 12), new THREE.MeshStandardMaterial({ color: 0x3a2a05, emissive: 0xffa000, emissiveIntensity: 0 }));
    led.position.set(0, ys + 8, zs - 49); g.add(led);
    caixa(4, 30, 4, M.aco, 0, 12, E.larg / 2 + 22, g);                                                 // haste do refletor
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), matRefl); refl.position.set(0, ys + 4, E.larg / 2 + 19.4); refl.rotation.y = Math.PI; g.add(refl);
    caixa(38, 34, 4, M.preto, 0, ys + 4, E.larg / 2 + 22, g);
    const feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, E.larg + 34, 8), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.5 }));
    feixe.rotation.x = Math.PI / 2; feixe.position.set(0, ys, 2); g.add(feixe);
    g.position.x = x; cena.add(g);
    sensores[n] = { led, feixe };
  });

  // ---------------- câmera, lente, iluminação anelar, suporte e controlador ----------------
  const C = GEO.camera;
  perfil(46, C.z + 80 - Zm, 46, C.x - 150, (C.z + 80 + Zm) / 2, -190, cena);
  caixa(70, 8, 70, M.aco, C.x - 150, Zm + 4, -190, cena);
  perfil(40, 40, 230, C.x - 150, C.z + 50, -86, cena);
  perfil(190, 40, 40, C.x - 66, C.z + 50, 0, cena);
  [[C.x - 150, -167], [C.x - 127, 0]].forEach(([x, z]) => caixa(44, 44, 6, M.aco, x, C.z + 50, z + 22, cena));     // cantoneiras
  // placa de fixação com rasgos de ajuste
  caixa(64, 6, 70, M.aco, C.x, C.z + 27, 0, cena); caixa(6, 70, 60, M.aco, C.x - 29, C.z - 5, 0, cena);
  [-16, 16].forEach((z) => caixa(3, 40, 6, M.preto, C.x - 32.2, C.z - 8, z, cena));
  // corpo da câmera: carcaça clara com aletas laterais e conectores M12 em cima
  const corpoCam = caixa(46, 62, 46, mat(0xe9eaeb, { roughness: 0.32, metalness: 0.25 }), C.x, C.z - 8, 0, cena);
  for (let y = -30; y <= 14; y += 6) caixa(49, 2.2, 40, mat(0xd2d5d8, { roughness: 0.4, metalness: 0.4 }), C.x, C.z - 8 + y, 0, cena).castShadow = false;
  caixa(47, 9, 47, M.azul, C.x, C.z + 21, 0, cena);
  [[-11, 0x1b1d20], [11, 0x1b1d20]].forEach(([x]) => { cilindro(6, 12, M.aco, C.x + x, C.z + 31, -6, cena, 14); cilindro(4.4, 12, M.preto, C.x + x, C.z + 42, -6, cena, 12); });
  { const l = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: 0x2cff60, emissiveIntensity: 2 })); l.position.set(C.x + 14, C.z + 6, 23.4); cena.add(l); }
  // lente C-mount: rosca, anéis de foco e de íris recartilhados, parafusos de trava
  cilindro(15, 8, M.aco, C.x, C.z - 43, 0, cena, 28);
  cilindro(17.5, 14, M.preto, C.x, C.z - 54, 0, cena, 32);
  cilindro(19, 9, mat(0x2b2e32, { roughness: 0.75 }), C.x, C.z - 65.5, 0, cena, 40);
  cilindro(17.5, 10, M.preto, C.x, C.z - 75, 0, cena, 32);
  cilindro(19, 8, mat(0x2b2e32, { roughness: 0.75 }), C.x, C.z - 84, 0, cena, 40);
  cilindro(16.5, 6, M.preto, C.x, C.z - 91, 0, cena, 32);
  [-65.5, -84].forEach((y) => { const p = cilindro(1.8, 6, M.aco, C.x + 20, C.z + y, 0, cena, 8); p.rotation.z = Math.PI / 2; });
  cilindro(12.5, 1, new THREE.MeshPhysicalMaterial({ color: 0x0b1020, roughness: 0.05, metalness: 0.4, clearcoat: 1 }), C.x, C.z - 94.2, 0, cena, 28);
  // iluminação anelar: carcaça de alumínio anodizado, difusor leitoso e hastes de fixação
  const yAnel = C.z - 112;
  { const carc = new THREE.Mesh(new THREE.LatheGeometry([[30, 0], [68, 0], [68, 22], [62, 26], [34, 26], [30, 22]].map(([r, y]) => new THREE.Vector2(r, y)), 56), mat(0x1a1c1f, { roughness: 0.38, metalness: 0.75 }));
    carc.position.set(C.x, yAnel, 0); carc.castShadow = true; cena.add(carc); }
  const anelLuz = new THREE.Mesh(new THREE.RingGeometry(33, 65, 56), new THREE.MeshStandardMaterial({ color: 0xf2f4f8, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6, side: THREE.DoubleSide }));
  anelLuz.rotation.x = Math.PI / 2; anelLuz.position.set(C.x, yAnel - 0.4, 0); cena.add(anelLuz);
  [[-1, 0], [1, 0]].forEach(([s]) => { caixa(5, 40, 14, M.aco, C.x + s * 26, yAnel + 44, 20, cena); });
  caixa(60, 5, 14, M.aco, C.x, yAnel + 62, 20, cena);
  { const cn = cilindro(5.5, 12, M.aco, C.x + 62, yAnel + 14, -30, cena, 12); cn.rotation.x = Math.PI / 2; }
  const luzCam = new THREE.SpotLight(0xffffff, 0, 900, 0.36, 0.5, 0.6);
  luzCam.position.set(C.x, yAnel, 0); luzCam.target.position.set(C.x, 0, 0); cena.add(luzCam, luzCam.target);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(118, yAnel - 2, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  cone.rotation.y = Math.PI / 4; cone.scale.z = 0.75; cone.position.set(C.x, (yAnel - 2) / 2, 0); cena.add(cone);
  // moldura do campo da imagem na correia
  const fov = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(160, 120)), new THREE.LineBasicMaterial({ color: 0x35d0ff, transparent: true, opacity: 0.8 }));
  fov.rotation.x = -Math.PI / 2; fov.position.set(C.x, 0.6, 0); cena.add(fov);

  // ---------------- caixa de refugo (contentor plástico vermelho) ----------------
  const R = GEO.refugo;
  const zf = R.zFundo;
  { const pl = mat(0xc8201f, { roughness: 0.45, metalness: 0.02 }), hC = 78;
    caixa(R.w, 4, R.h, pl, R.x, zf - 2, 0, cena);
    [[R.w, hC, 4, 0, R.h / 2], [R.w, hC, 4, 0, -R.h / 2], [4, hC, R.h, R.w / 2, 0], [4, hC, R.h, -R.w / 2, 0]].forEach(([w, h, d, x, z]) => caixa(w, h, d, pl, R.x + x, zf + hC / 2 - 4, z, cena));
    [[R.w + 10, 7, 9, 0, R.h / 2 + 1], [R.w + 10, 7, 9, 0, -R.h / 2 - 1], [9, 7, R.h + 10, R.w / 2 + 1, 0], [9, 7, R.h + 10, -R.w / 2 - 1, 0]].forEach(([w, h, d, x, z]) => caixa(w, h, d, pl, R.x + x, zf + hC - 6, z, cena));   // aba
    for (let z = -R.h / 2 + 24; z < R.h / 2; z += 26) caixa(3, hC - 16, 5, pl, R.x + R.w / 2 + 3, zf + hC / 2 - 10, z, cena).castShadow = false;                 // nervuras
    for (let x = -R.w / 2 + 18; x < R.w / 2; x += 20) caixa(5, hC - 16, 3, pl, R.x + x, zf + hC / 2 - 10, R.h / 2 + 3, cena).castShadow = false;
    const c = document.createElement("canvas"); c.width = 256; c.height = 96; const q = c.getContext("2d");
    q.fillStyle = "#fff"; q.fillRect(0, 0, 256, 96); q.strokeStyle = "#111"; q.lineWidth = 6; q.strokeRect(3, 3, 250, 90); q.fillStyle = "#b3152a"; q.font = "bold 54px Arial"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("REFUGO", 128, 52);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const et = new THREE.Mesh(new THREE.PlaneGeometry(64, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 })); et.position.set(R.x, zf + 40, R.h / 2 + 5.2); cena.add(et); }
  const rampa = caixa(46, 3, R.h - 24, mat(0xc6cbce, { roughness: 0.26, metalness: 0.92 }), E.x1 + 26, -30, 0, cena); rampa.rotation.z = -0.75;
  [-1, 1].forEach((s) => { const l = caixa(46, 14, 3, mat(0xc6cbce, { roughness: 0.26, metalness: 0.92 }), E.x1 + 28, -25, s * (R.h / 2 - 12), cena); l.rotation.z = -0.75; });

  // ---------------- transportador de bandejas (roletes motorizados) ----------------
  const B = GEO.bandeja;
  const y0B = B.yEntrada - B.h / 2 + 40, y1B = B.ySaida + B.h / 2 + 10, compB = y1B - y0B, XL = B.w / 2 + 16, Y_ROL = -24;
  [-1, 1].forEach((s) => { perfil(30, 56, compB, B.x + s * (XL + 6), -34, (y0B + y1B) / 2, cena); caixa(3, 16, compB - 20, mat(0xc6cbce, { roughness: 0.28, metalness: 0.92 }), B.x + s * (B.w / 2 + 3), 2, (y0B + y1B) / 2, cena); });
  const roletes = [], matRolo = mat(0xc2c8cc, { roughness: 0.22, metalness: 0.95 });
  for (let z = y0B + 28; z < y1B - 10; z += 42) {
    const g = new THREE.Group(); g.position.set(B.x, Y_ROL, z); cena.add(g);
    const r = cilindro(10, B.w + 8, matRolo, 0, 0, 0, g, 18); r.rotation.z = Math.PI / 2; r.castShadow = false;
    [-1, 1].forEach((s) => { const t2 = cilindro(10.2, 5, M.preto, s * (B.w / 2 + 6), 0, 0, g, 18); t2.rotation.z = Math.PI / 2; t2.castShadow = false; const h6 = cilindro(4, 12, M.aco, s * (B.w / 2 + 13), 0, 0, g, 6); h6.rotation.z = Math.PI / 2; h6.castShadow = false; });
    caixa(1.2, 20.6, 1.2, M.preto, B.w / 2 + 8.8, 0, 0, g).castShadow = false;                      // marca que deixa ver o giro
    roletes.push(g);
  }
  caixa(14, 40, compB - 30, M.amarelo, B.x + XL + 26, -30, (y0B + y1B) / 2, cena);                   // proteção da transmissão
  for (let z = y0B + 80; z < y1B; z += 300) {
    if (z > GEO.mesa.y0 + 28) [-1, 1].forEach((s) => { perfil(30, -Zm - 62, 30, B.x + s * (XL + 6), (Zm - 62) / 2, z, cena); caixa(56, 5, 56, M.aco, B.x + s * (XL + 6), Zm + 2.5, z, cena); });      // pés curtos, sobre a mesa
    else if (z > GEO.mesa.y0 - 120) {            // o transportador passa da mesa para trás: ali o cavalete vai até o piso (sapatas chumbadas e travessa)
      [-1, 1].forEach((s) => { const x = B.x + s * (XL + 6); perfil(30, -62 - PISO, 30, x, (PISO - 62) / 2, z, cena); caixa(96, 8, 96, M.aco, x, PISO + 4, z, cena);
        [[-34, -34], [34, -34], [-34, 34], [34, 34]].forEach(([a, b]) => cilindro(6, 8, M.preto, x + a, PISO + 12, z + b, cena, 6)); });
      perfil(2 * (XL + 6) - 30, 30, 30, B.x, PISO + 260, z, cena);
    }                                            // mais para trás fica em balanço (380 mm), sem pé: embaixo está o armário do controlador do robô
  }
  { const cinza = mat(0x55606b, { roughness: 0.5, metalness: 0.35 }), azul = mat(0x1f4f96, { roughness: 0.45, metalness: 0.25 }), zM = y0B + 70, xM = B.x + XL + 62;
    caixa(54, 60, 50, cinza, xM, -34, zM, cena); { const c = cilindro(24, 70, azul, xM, -34, zM + 62, cena, 24); c.rotation.x = Math.PI / 2; const v = cilindro(26, 18, M.preto, xM, -34, zM + 104, cena, 24); v.rotation.x = Math.PI / 2; }
    for (let k = 0; k < 7; k++) { const f = cilindro(26, 2, azul, xM, -34, zM + 34 + k * 9, cena, 24); f.rotation.x = Math.PI / 2; f.castShadow = false; }
    caixa(30, 16, 30, mat(0x394450), xM, -4, zM + 60, cena); }
  // batente pneumático da posição de carga: corpo, haste com rolete, conexões e sensor de bandeja
  const batente = new THREE.Group(); batente.position.set(B.x, 0, B.yCarga + B.h / 2 + 12); cena.add(batente);
  caixa(44, 40, 30, mat(0xcfd3d7, { roughness: 0.35, metalness: 0.85 }), B.x, -52, B.yCarga + B.h / 2 + 12, cena);
  [-12, 12].forEach((x) => { cilindro(3.5, 8, mat(0xb08d3c, { metalness: 0.9, roughness: 0.4 }), B.x + x, -52, B.yCarga + B.h / 2 + 31, cena, 6).rotation.x = Math.PI / 2; tuboCurvo([[B.x + x, -52, B.yCarga + B.h / 2 + 35], [B.x + x, -58, B.yCarga + B.h / 2 + 60], [B.x + x * 2, Zm + 4, B.yCarga + B.h / 2 + 70]], 2.2, mat(0x2f7fd6, { roughness: 0.5 }), cena, 14); });
  cilindro(6, 44, M.aco, 0, -22, 0, batente, 14); caixa(30, 14, 10, M.amarelo, 0, 4, 0, batente);
  { const r = cilindro(7, 26, M.preto, 0, 6, -7, batente, 14); r.rotation.z = Math.PI / 2; }
  { const s = cilindro(6, 40, mat(0xb9bfc4, { roughness: 0.32, metalness: 0.9 }), B.x - XL - 2, -6, B.yCarga - 60, cena, 14); s.rotation.z = Math.PI / 2; const f = cilindro(6.1, 6, mat(0xe08a1c), B.x - XL + 19, -6, B.yCarga - 60, cena, 14); f.rotation.z = Math.PI / 2;
    tuboCurvo([[B.x - XL - 22, -6, B.yCarga - 60], [B.x - XL - 44, -20, B.yCarga - 66], [B.x - XL - 40, Zm + 4, B.yCarga - 80]], 2, M.preto, cena, 12); }

  // ---------------- bandejas (criadas sob demanda) ----------------
  const bandejas = new Map();
  function criarBandeja() {
    const g = new THREE.Group();
    caixa(B.w, 16, B.h, M.bandeja, 0, -8 + B.zPiso - 2, 0, g);
    for (let n = 1; n <= 6; n++) {
      const b = window.COMUM.berco(n);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(128, 92), M.berco);
      f.rotation.x = -Math.PI / 2; f.position.set(b.lx, B.zPiso - 1.6, b.ly); f.receiveShadow = true; g.add(f);
      const borda = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(128, 92)), new THREE.LineBasicMaterial({ color: 0x8a9199 }));
      borda.rotation.x = -Math.PI / 2; borda.position.set(b.lx, B.zPiso - 1.2, b.ly); g.add(borda);
    }
    [[B.w, 12, 6, 0, B.h / 2 - 3], [B.w, 12, 6, 0, -B.h / 2 + 3], [6, 12, B.h, B.w / 2 - 3, 0], [6, 12, B.h, -B.w / 2 + 3, 0]].forEach(([w, h, d, x, z]) => caixa(w, h, d, M.bandeja, x, B.zPiso + 2, z, g));
    cena.add(g);
    return g;
  }

  // ---------------- robô articulado de 6 eixos (robo.js) ----------------
  const RB = GEO.robo;
  // modelo CAD; se os arquivos de public/modelos faltarem, entra o robô desenhado por código (robo.js)
  let roboPronto = false;
  let robo = criarRoboCad(cena, GEO, Zm, () => { robo = criarRobo(cena, GEO, Zm); roboPronto = true; });
  const tcpV = new THREE.Vector3(RB.home.x, RB.home.z, RB.home.y);          // centro das ventosas, em unidades da cena

  // ---------------- sinaleiro, botoeira e monitor ----------------
  const torre = new THREE.Group(); torre.position.set(GEO.mesa.x0 + 70, Zm, GEO.mesa.y1 - 70); cena.add(torre);
  cilindro(30, 10, M.preto, 0, 5, 0, torre, 24); cilindro(8, 300, M.aco, 0, 160, 0, torre, 16); cilindro(27, 26, M.preto, 0, 318, 0, torre, 28);
  const lampadas = {};
  [["LAMP_VERDE", 0x18c13c, 352], ["LAMP_AMARELA", 0xffc400, 394], ["LAMP_VERMELHA", 0xff2a1e, 436]].forEach(([n, cor, y]) => {
    const m = new THREE.MeshPhysicalMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.05, roughness: 0.18, transmission: 0, transparent: true, opacity: 0.9, clearcoat: 0.8 });
    cilindro(24.5, 36, m, 0, y, 0, torre, 32);
    for (let k = -14; k <= 14; k += 4) { const r = cilindro(25.3, 1.1, m, 0, y + k, 0, torre, 32); r.castShadow = false; }        // lente estriada
    cilindro(26, 6, M.preto, 0, y - 21, 0, torre, 28); lampadas[n] = m;
  });
  cilindro(26, 6, M.preto, 0, 457, 0, torre, 28); cilindro(23, 8, M.preto, 0, 464, 0, torre, 28, 14);
  const luzTorre = new THREE.PointLight(0xffffff, 0, 700, 1.6); luzTorre.position.set(0, 380, 0); torre.add(luzTorre);

  const botoeira = new THREE.Group(); botoeira.position.set(GEO.mesa.x0 + 230, Zm, GEO.mesa.y1 - 46); cena.add(botoeira);
  caixa(190, 70, 60, mat(0xe3e5e7, { roughness: 0.4, metalness: 0.4 }), 0, 35, 0, botoeira);
  const btoes = {};
  [["liga", 0x1fae3c, -62], ["desliga", 0x1d1f22, -22], ["reset", 0x1f6fd6, 18]].forEach(([n, cor, x]) => {
    const b = cilindro(13, 12, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.15, roughness: 0.4 }), x, 76, 0, botoeira, 20);
    b.userData.acao = n; btoes[n] = b;
  });
  cilindro(21, 6, M.amarelo, 62, 73, 0, botoeira, 24);
  const cogumelo = cilindro(15, 20, new THREE.MeshStandardMaterial({ color: 0xd91414, roughness: 0.35 }), 62, 86, 0, botoeira, 24, 19);
  cogumelo.userData.acao = "emergencia"; btoes.emergencia = cogumelo;

  // monitor: mostra a foto que a câmera tirou
  const cvMon = document.createElement("canvas"); cvMon.width = 640; cvMon.height = 540;
  const texMon = new THREE.CanvasTexture(cvMon); texMon.colorSpace = THREE.SRGBColorSpace;
  const monitor = new THREE.Group(); monitor.position.set(-430, Zm, -330); monitor.rotation.y = 0.5; cena.add(monitor);
  cilindro(12, 420, M.aco, 0, 210, 0, monitor, 16);
  caixa(120, 12, 90, M.preto, 0, 6, 0, monitor);
  caixa(330, 286, 26, M.preto, 0, 520, 0, monitor);
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(306, 258), new THREE.MeshBasicMaterial({ map: texMon, toneMapped: false }));
  tela.position.set(0, 522, 13.6); monitor.add(tela);
  function desenharMonitor(insp, titulo) {
    const c = cvMon.getContext("2d");
    c.fillStyle = "#17191c"; c.fillRect(0, 0, 640, 540);
    c.fillStyle = "#c0c0c0"; c.fillRect(0, 0, 640, 56);                                         // barra do programa
    c.fillStyle = "#fff"; c.fillRect(6, 8, 300, 26); c.strokeStyle = "#555"; c.lineWidth = 1; c.strokeRect(6.5, 8.5, 300, 26);
    c.fillStyle = "#111"; c.font = "16px Arial"; c.textBaseline = "middle"; c.textAlign = "left";
    c.fillText(insp && insp.programa ? `Conf.${String(insp.programa).padStart(3, "0")}  ${insp.nome || ""}` : (titulo === "interna" ? "Inspeção interna" : "Conf.---"), 14, 22);
    c.fillStyle = !insp ? "#b1b2b2" : insp.ok ? "#87bb0c" : "#fd2d2d"; c.fillRect(540, 0, 100, 56);
    c.fillStyle = "#fff"; c.font = "11px Arial"; c.fillText("Status Total", 548, 12); c.font = "bold 30px Arial"; c.fillText(!insp ? "--" : insp.ok ? "OK" : "NG", 562, 36);
    c.fillStyle = "#3d5174"; c.fillRect(0, 56, 640, 8);
    if (insp && insp.desc) {
      try { c.drawImage(imagemCanvas(insp.desc), 6, 72, 416, 312); } catch (e) { /* cena desconhecida */ }
      c.lineWidth = 3; c.strokeStyle = "#dfb61c"; c.strokeRect(5, 71, 418, 314);
      // lista de ferramentas com o julgamento
      c.fillStyle = "#2d4164"; c.fillRect(430, 72, 204, 22); c.fillStyle = "#fff"; c.font = "bold 12px Arial"; c.fillText("Ferramenta", 438, 84); c.fillText("Julg.", 596, 84);
      const lista = insp.ferr && insp.ferr.length ? insp.ferr : [{ id: "T100", nome: "Inspeção", ok: insp.ok }];
      lista.slice(0, 11).forEach((f, i) => {
        const y = 96 + i * 26;
        const g = c.createLinearGradient(0, y, 0, y + 24); g.addColorStop(0, f.ok ? "#9aca5b" : "#fb2165"); g.addColorStop(1, f.ok ? "#3b6d34" : "#da0044");
        c.fillStyle = g; c.fillRect(430, y, 204, 24);
        c.fillStyle = "#fff"; c.font = "11px Arial"; c.fillText(`${f.id} ${f.nome || ""}`.slice(0, 26), 436, y + 12); c.font = "bold 12px Arial"; c.fillText(f.ok ? "OK" : "NG", 606, y + 12);
      });
      // valores medidos
      c.fillStyle = "#242424"; c.fillRect(0, 392, 640, 148);
      c.fillStyle = "#9fb4c8"; c.font = "13px Arial"; c.fillText("Posição X", 14, 414); c.fillText("Posição Y", 14, 444); c.fillText("Ângulo", 14, 474); c.fillText("Correção do robô", 250, 414);
      c.fillStyle = "#fff"; c.font = "bold 20px Consolas, monospace";
      const tem = insp.x !== null && insp.x !== undefined;
      c.fillText(tem ? insp.x.toFixed(3) : "--------", 110, 414); c.fillText(tem ? insp.y.toFixed(3) : "--------", 110, 444); c.fillText(tem ? insp.ang.toFixed(3) : "--------", 110, 474);
      if (tem && insp.cx !== null && insp.cx !== undefined) {
        const mx = (insp.cx - 320) * GEO.mmPorPx, my = (insp.cy - 240) * GEO.mmPorPx;
        c.fillStyle = "#7fe08a"; c.fillText(`X ${mx >= 0 ? "+" : ""}${mx.toFixed(1)} mm`, 250, 444); c.fillText(`Y ${my >= 0 ? "+" : ""}${my.toFixed(1)} mm`, 250, 474); c.fillText(`${insp.ang >= 0 ? "+" : ""}${insp.ang.toFixed(1)}°`, 430, 444);
      }
      c.fillStyle = "#8a96a3"; c.font = "12px Arial"; c.fillText(titulo === "interna" ? "Inspeção interna (CV-X480 desligado)" : "CV-X480 · EtherNet/IP", 14, 518);
      c.fillStyle = "#1f5fae"; c.fillRect(520, 496, 108, 34); c.fillStyle = "#fff"; c.font = "bold 14px Arial"; c.fillText("▶ Exec", 548, 514);
    } else {
      c.fillStyle = "#6f7a86"; c.font = "24px Arial"; c.textAlign = "center";
      c.fillText("Aguardando a primeira inspeção", 320, 290); c.textAlign = "left";
    }
    texMon.needsUpdate = true;
  }
  desenharMonitor(null);

  // ---------------- proteção (perfis de alumínio + policarbonato) ----------------
  const prot = new THREE.Group(); cena.add(prot);
  const px0 = GEO.mesa.x0 + 150, px1 = GEO.mesa.x1 - 10, pz0 = GEO.mesa.y0 + 10, pz1 = GEO.mesa.y1 - 110, pH = 720, pxm = -340;
  [[px0, pz0], [px1, pz0], [px0, pz1], [px1, pz1], [pxm, pz1], [pxm, pz0]].forEach(([x, z]) => perfil(30, pH, 30, x, Zm + pH / 2, z, prot));
  [[px1 - px0, (px0 + px1) / 2, pz0], [px1 - px0, (px0 + px1) / 2, pz1]].forEach(([w, x, z]) => perfil(w, 30, 30, x, Zm + pH, z, prot));
  [[pz1 - pz0, px0], [pz1 - pz0, px1]].forEach(([d, x]) => perfil(30, 30, d, x, Zm + pH, (pz0 + pz1) / 2, prot));
  const painel = (w, h, x, y, z, ry, m = M.vidro) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; prot.add(p); return p; };
  painel(px1 - px0, pH - 30, (px0 + px1) / 2, Zm + pH / 2, pz0, 0);
  painel(pz1 - pz0, pH - 250, px0, Zm + pH / 2 + 110, (pz0 + pz1) / 2, Math.PI / 2);
  painel(pz1 - pz0 - B.w - 80, pH - 30, px1, Zm + pH / 2, (pz0 + pz1) / 2 - 20, Math.PI / 2).visible = false;
  painel(B.x - B.w / 2 - 40 - pxm, pH - 30, (pxm + B.x - B.w / 2 - 40) / 2, Zm + pH / 2, pz1, 0);
  perfil(30, pH, 30, B.x - B.w / 2 - 40, Zm + pH / 2, pz1, prot);
  // porta frontal (lado do operador, metade esquerda)
  const porta = new THREE.Group(); porta.position.set(px0 + 15, Zm, pz1); prot.add(porta);
  const larguraPorta = pxm - px0 - 30;
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(larguraPorta, pH - 40), M.vidroPorta); folha.position.set(larguraPorta / 2, pH / 2, 0); porta.add(folha);
  caixa(larguraPorta, 22, 16, M.amarelo, larguraPorta / 2, pH - 20, 0, porta);
  caixa(larguraPorta, 22, 16, M.amarelo, larguraPorta / 2, 20, 0, porta);
  caixa(18, 120, 26, M.preto, larguraPorta - 20, pH / 2, 14, porta);
  folha.userData.acao = "porta";

  // =====================================================================
  // DETALHES DA CÉLULA
  // =====================================================================
  // ---- estrutura: cantoneiras, tampas dos perfis, pés ----
  [[px0, pz0], [px1, pz0], [px0, pz1], [px1, pz1]].forEach(([x, z]) => {
    caixa(34, 5, 34, M.preto, x, Zm + pH + 17.5, z, prot);
    const sx = x === px0 ? 1 : -1, sz = z === pz0 ? 1 : -1;
    caixa(44, 44, 8, M.aco, x + sx * 37, Zm + pH - 37, z, prot); caixa(8, 44, 44, M.aco, x, Zm + pH - 37, z + sz * 37, prot);
    caixa(60, 8, 60, M.aco, x, Zm + 4, z, prot);
  });
  [[-700, -400], [0, -400], [650, -400], [-700, 340], [0, 340], [650, 340]].forEach(([x, z]) => { cilindro(34, 26, M.aco, mcx + x - mcx, PISO + 13, z, cena, 20); cilindro(9, 60, M.aco, x, PISO + 50, z, cena, 10); });

  // ---- porta: puxador, dobradiças, chave de segurança e aviso ----
  caixa(14, 220, 14, M.aco, larguraPorta - 44, pH / 2, 30, porta);
  [pH / 2 - 95, pH / 2 + 95].forEach((y) => caixa(14, 14, 30, M.aco, larguraPorta - 44, y, 16, porta));
  [120, pH - 120].forEach((y) => { cilindro(9, 70, M.aco, px0 + 15, Zm + y, pz1 + 4, prot, 12); });
  caixa(34, 96, 40, M.amarelo, pxm, Zm + pH - 130, pz1 + 34, prot);                       // chave de intertravamento
  caixa(30, 20, 36, M.preto, pxm, Zm + pH - 72, pz1 + 34, prot);
  caixa(26, 54, 18, M.vermelho, larguraPorta - 26, pH - 130, 22, porta);                  // atuador na folha
  { const s = placa(170, 120, (c, w, h) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1b1d20"; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = "#f2c200"; c.fillRect(6, 6, w - 12, h * 0.3); c.fillStyle = "#1b1d20"; c.font = `bold ${h * 0.2}px Arial`; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("ATENÇÃO", w / 2, h * 0.18); triangulo(c, w * 0.17, h * 0.63, h * 0.42);
      c.textAlign = "left"; c.font = `bold ${h * 0.115}px Arial`; c.fillText("Robô em movimento", w * 0.32, h * 0.5);
      c.font = `${h * 0.095}px Arial`; c.fillText("Só abra a porta com", w * 0.32, h * 0.68); c.fillText("a célula parada", w * 0.32, h * 0.81);
    }); s.position.set(larguraPorta / 2, pH / 2 + 40, 1.5); porta.add(s); }

  // ---- unidade de tratamento de ar (filtro, regulador, manômetro) ----
  { const g = new THREE.Group(); g.position.set(px0 + 2, Zm + 200, pz1 - 150); g.rotation.y = -Math.PI / 2; prot.add(g);
    caixa(130, 14, 10, M.aco, 0, 50, -6, g);
    [-34, 34].forEach((x, i) => {
      perfil(46, 46, 46, x, 26, 22, g);
      cilindro(19, 62, new THREE.MeshPhysicalMaterial({ color: i ? 0xd9ecff : 0xcfe6ff, transparent: true, opacity: 0.55, roughness: 0.1 }), x, -28, 22, g, 20);
      cilindro(20, 8, M.preto, x, -62, 22, g, 20);
    });
    cilindro(17, 30, M.preto, 34, 62, 22, g, 20);                                          // botão do regulador
    const man = placa(40, 40, (c, w) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.48, 0, 7); c.fill(); c.lineWidth = w * 0.05; c.strokeStyle = "#1b1d20"; c.stroke();
      for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + (i * Math.PI * 1.5) / 10; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.34, w / 2 + Math.sin(a) * w * 0.34); c.lineTo(w / 2 + Math.cos(a) * w * 0.42, w / 2 + Math.sin(a) * w * 0.42); c.lineWidth = w * 0.02; c.stroke(); }
      c.strokeStyle = "#d91414"; c.lineWidth = w * 0.035; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w * 0.72, w * 0.27); c.stroke(); }, 8);
    man.position.set(0, 30, 49); g.add(man); cilindro(22, 12, M.preto, 0, 30, 42, g, 24).rotation.x = Math.PI / 2;
    tuboCurvo([[-62, 26, 22], [-90, 20, 22], [-100, -60, 22], [-100, -200, 10]], 5, mat(0x2f7fd6, { roughness: 0.5 }), g);
    tuboCurvo([[62, 26, 22], [92, 10, 22], [110, -80, 60], [160, -196, 120]], 5, mat(0x2f7fd6, { roughness: 0.5 }), g);
  }

  // ---- câmera: cabos até a coluna ----
  // controlador do sistema de visão, preso na coluna da câmera
  const XCT = C.x - 150 - 62, YCT = Zm + 215, ZCT = -190;
  { const g = new THREE.Group(); g.position.set(XCT, YCT, ZCT); cena.add(g);
    caixa(8, 190, 120, M.aco, 35, 0, 0, g);                                                    // placa de montagem
    caixa(62, 160, 112, mat(0xe4e6e8, { roughness: 0.4, metalness: 0.15 }), 0, 0, 0, g);
    caixa(64, 16, 114, M.azul, 0, 72, 0, g);
    for (let y = -60; y < 60; y += 7) caixa(58, 2, 2, mat(0x9aa1a8), 0, y, -56.6, g).castShadow = false;          // aletas de ventilação
    const fr = placa(60, 150, (c, w, h) => {
      c.fillStyle = "#eceef0"; c.fillRect(0, 0, w, h); c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h * 0.1);
      c.fillStyle = "#fff"; c.font = `bold ${h * 0.055}px Arial`; c.textBaseline = "middle"; c.fillText("CV-X480", w * 0.08, h * 0.052);
      const led = (x, y, cor, txt) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, w * 0.035, 0, 7); c.fill(); c.fillStyle = "#30363c"; c.font = `${h * 0.032}px Arial`; c.fillText(txt, x + w * 0.07, y); };
      led(w * 0.12, h * 0.16, "#22c55e", "POWER"); led(w * 0.12, h * 0.21, "#22c55e", "RUN"); led(w * 0.6, h * 0.16, "#8a9198", "ERROR"); led(w * 0.6, h * 0.21, "#f5b400", "LINK");
      c.fillStyle = "#30363c"; c.font = `${h * 0.03}px Arial`;
      [["CAMERA 1", 0.3], ["CAMERA 2", 0.42], ["CAMERA 3", 0.54], ["CAMERA 4", 0.66]].forEach(([n, y], i) => { c.fillStyle = "#30363c"; c.fillText(n, w * 0.08, h * (y - 0.045)); c.fillStyle = "#2a2e33"; c.beginPath(); c.arc(w * 0.26, h * y, w * 0.13, 0, 7); c.fill(); c.fillStyle = i ? "#5c646c" : "#c9a43a"; c.beginPath(); c.arc(w * 0.26, h * y, w * 0.07, 0, 7); c.fill(); });
      c.fillStyle = "#30363c"; c.fillText("ETHERNET", w * 0.55, h * 0.255); c.fillText("USB", w * 0.55, h * 0.495); c.fillText("24 V DC", w * 0.08, h * 0.76);
      [0.3, 0.4].forEach((y) => { c.fillStyle = "#16181b"; c.fillRect(w * 0.55, h * y, w * 0.3, h * 0.07); c.fillStyle = "#22c55e"; c.fillRect(w * 0.57, h * (y + 0.005), w * 0.05, h * 0.012); c.fillStyle = "#f5b400"; c.fillRect(w * 0.78, h * (y + 0.005), w * 0.05, h * 0.012); });
      c.fillStyle = "#16181b"; c.fillRect(w * 0.55, h * 0.53, w * 0.22, h * 0.035); c.fillRect(w * 0.55, h * 0.59, w * 0.22, h * 0.035);
      c.fillStyle = "#1f8f4a"; c.fillRect(w * 0.08, h * 0.8, w * 0.84, h * 0.09); c.fillStyle = "#c9cdd1"; for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(w * (0.14 + k * 0.103), h * 0.845, w * 0.03, 0, 7); c.fill(); }
    }, 6);
    fr.position.set(0, -4, 56.4); g.add(fr);
    cilindro(9, 16, M.aco, -14.4, 23, 62, g, 16).rotation.x = Math.PI / 2;                      // conector da câmera 1
    caixa(16, 12, 16, M.preto, 9, 27, 62, g); }
  // cabos: câmera -> controlador, iluminação -> controlador, Ethernet e alimentação descendo para a mesa
  tuboCurvo([[C.x - 11, C.z + 48, -6], [C.x - 14, C.z + 84, -20], [C.x - 100, C.z + 96, -120], [C.x - 172, C.z + 40, -150], [XCT - 14, YCT + 120, ZCT + 100], [XCT - 14.4, YCT + 23, ZCT + 72]], 4.2, M.preto, cena, 48);
  tuboCurvo([[C.x + 62, yAnel + 14, -38], [C.x + 40, yAnel + 60, -80], [C.x - 90, C.z + 84, -150], [C.x - 176, C.z + 20, -160], [XCT + 4, YCT + 130, ZCT + 96], [XCT + 2, YCT + 96, ZCT + 62]], 3, mat(0x3a3f45), cena, 44);
  tuboCurvo([[XCT + 9, YCT + 27, ZCT + 70], [XCT + 12, YCT - 30, ZCT + 96], [XCT + 6, YCT - 150, ZCT + 76], [XCT + 2, Zm + 4, ZCT + 64]], 2.8, mat(0x0e8a76, { roughness: 0.6 }), cena, 28);
  tuboCurvo([[XCT - 8, YCT - 62, ZCT + 58], [XCT - 14, YCT - 110, ZCT + 78], [XCT - 10, Zm + 4, ZCT + 50]], 3.4, M.preto, cena, 20);

  // ---- sensores: cabos ----
  [GEO.s1, GEO.s2, GEO.s3].forEach((x) => tuboCurvo([[x, 10, -(E.larg / 2 + 34)], [x - 6, -30, -(E.larg / 2 + 44)], [x - 10, Zm + 4, -(E.larg / 2 + 40)]], 2.2, M.preto, cena, 12));

  // ---- armário da base: fechos, chave geral e plaqueta ----
  for (let i = 0; i < 4; i++) { const x = GEO.mesa.x0 + mw / 8 + i * (mw / 4); cilindro(9, 8, M.aco, x + (i % 2 ? -150 : 150), Zm - 390, GEO.mesa.y1 - 2, cena, 16).rotation.x = Math.PI / 2; }
  caixa(86, 86, 6, M.amarelo, GEO.mesa.x0 + 120, Zm - 190, GEO.mesa.y1 - 2, cena);
  { const k = cilindro(26, 20, M.vermelho, GEO.mesa.x0 + 120, Zm - 190, GEO.mesa.y1 + 10, cena, 24); k.rotation.x = Math.PI / 2; caixa(12, 56, 16, M.vermelho, GEO.mesa.x0 + 120, Zm - 190, GEO.mesa.y1 + 20, cena); }
  { const pl = placa(260, 70, (c, w, h) => { c.fillStyle = "#dfe3e7"; c.fillRect(0, 0, w, h); c.strokeStyle = "#5a636c"; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = "#1b2d44"; c.font = `bold ${h * 0.34}px Arial`; c.textBaseline = "middle"; c.fillText("CÉLULA 07 · INSPEÇÃO E PALETIZAÇÃO", w * 0.04, h * 0.33);
      c.font = `${h * 0.22}px Arial`; c.fillStyle = "#3d4650"; c.fillText("Sistema de Visão CV-X480 · Robô de 6 eixos · 24 Vcc / 6 bar", w * 0.04, h * 0.72); });
    pl.position.set(GEO.mesa.x0 + 330, Zm - 150, GEO.mesa.y1 + 1.5); cena.add(pl); }
  // faixa zebrada na borda da mesa (lado do operador)
  { const z = placa(mw, 26, (c, w, h) => { c.fillStyle = "#f2c200"; c.fillRect(0, 0, w, h); c.fillStyle = "#1b1d20"; for (let x = -h; x < w; x += h * 2) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.lineTo(x + h * 2, 0); c.lineTo(x + h, h); c.closePath(); c.fill(); } }, 2);
    z.position.set(mcx, Zm - 15, GEO.mesa.y1 + 0.6); cena.add(z); }

  // ---- controlador do robô (fora da célula) e cabos ----
  { const g = new THREE.Group(); g.position.set(RB.x + 40, PISO, GEO.mesa.y0 - 420); cena.add(g);
    caixa(560, 640, 440, mat(0xe6e8ea, { roughness: 0.5, metalness: 0.2 }), 0, 350, 0, g);
    caixa(560, 30, 440, M.preto, 0, 15, 0, g);
    caixa(520, 590, 6, mat(0xd7dadd, { roughness: 0.5, metalness: 0.25 }), 0, 350, 222, g);          // porta
    caixa(90, 90, 6, M.amarelo, -180, 520, 227, g); { const k = cilindro(24, 26, M.vermelho, -180, 520, 240, g, 20); k.rotation.x = Math.PI / 2; }
    [[0x22c55e, -60], [0xf5b400, -20], [0xff3b30, 20]].forEach(([cor, x]) => { const l = cilindro(11, 10, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: cor === 0x22c55e ? 1.6 : 0.05 }), x, 540, 229, g, 16); l.rotation.x = Math.PI / 2; });
    for (let y = 120; y < 240; y += 16) caixa(300, 6, 4, M.preto, 60, y, 226, g);                     // grade de ventilação
    const et = placa(200, 60, (c, w, h) => { c.fillStyle = "#f4f5f6"; c.fillRect(0, 0, w, h); c.fillStyle = "#f07a12"; c.fillRect(0, 0, w * 0.06, h); c.fillStyle = "#1b1d20"; c.font = `bold ${h * 0.42}px Arial`; c.textBaseline = "middle"; c.fillText("R6-700", w * 0.12, h * 0.38); c.font = `${h * 0.2}px Arial`; c.fillStyle = "#555b63"; c.fillText("Controlador do robô", w * 0.12, h * 0.76); });
    et.position.set(110, 520, 226); g.add(et);
    // traseira do armário (de óculos a pessoa dá a volta na célula): tampa aparafusada, venezianas, grade do ventilador e plaqueta
    caixa(500, 570, 5, mat(0xd7dadd, { roughness: 0.5, metalness: 0.25 }), 0, 345, -221, g);
    [[-236, 76], [236, 76], [-236, 614], [236, 614], [0, 76], [0, 614]].forEach(([x, y]) => { const pf = cilindro(6, 4, M.aco, x, y, -225, g, 6); pf.rotation.x = Math.PI / 2; pf.castShadow = false; });
    for (let y = 110; y < 230; y += 15) caixa(330, 6, 5, M.preto, 0, y, -224, g).castShadow = false;
    { const gr = placa(150, 150, (c, w) => { c.fillStyle = "#23272b"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.5, 0, 7); c.fill(); c.strokeStyle = "#aeb5bb"; c.lineWidth = w * 0.02;
        for (let k = 1; k <= 5; k++) { c.beginPath(); c.arc(w / 2, w / 2, w * 0.085 * k, 0, 7); c.stroke(); }
        [[0.5, 0.04, 0.5, 0.96], [0.04, 0.5, 0.96, 0.5]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(w * a, w * b); c.lineTo(w * d, w * e); c.stroke(); }); c.fillStyle = "#aeb5bb"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.07, 0, 7); c.fill(); }, 2);
      gr.position.set(-150, 500, -224.5); gr.rotation.y = Math.PI; g.add(gr); }
    { const pl = placa(190, 110, (c, w, h) => { c.fillStyle = "#d9dcde"; c.fillRect(0, 0, w, h); c.strokeStyle = "#4a5056"; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = "#f07a12"; c.fillRect(3, 3, w - 6, h * 0.22);
        c.fillStyle = "#fff"; c.font = `bold ${h * 0.15}px Arial`; c.textBaseline = "middle"; c.fillText("CONTROLADOR R6-700", w * 0.05, h * 0.125);
        c.fillStyle = "#17191b"; c.font = `${h * 0.12}px Arial`; ["Robô de 6 eixos · 3 kg", "3~ 220 V · 60 Hz · 2,5 kVA", "IP54 · EtherNet/IP · Modbus TCP"].forEach((l, i) => c.fillText(l, w * 0.05, h * (0.4 + i * 0.2))); }, 4);
      pl.position.set(140, 500, -224.5); pl.rotation.y = Math.PI; g.add(pl); }
    const corr = mat(0x1b1d20, { roughness: 0.85 });
    tuboCurvo([[-200, 670, 60], [-210, 760, 160], [-215, 760, 330], [-225, 700, 420]], 20, corr, g, 30);
    tuboCurvo([[-140, 670, 60], [-150, 740, 170], [-150, 735, 330], [-165, 690, 420]], 14, corr, g, 30);
  }

  // ---- teach pendant pendurado na coluna da frente ----
  { const g = new THREE.Group(); g.position.set(px1 + 22, Zm + 330, pz1 - 6); g.rotation.y = Math.PI / 2; prot.add(g);
    caixa(40, 16, 26, M.aco, 0, 62, -6, g);
    caixa(176, 118, 26, mat(0x2b2f34, { roughness: 0.6 }), 0, 0, 12, g);
    caixa(196, 60, 30, mat(0x2b2f34, { roughness: 0.6 }), 0, -8, 9, g);
    const tl = placa(112, 72, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1c3f6e"); gr.addColorStop(1, "#0f2748"); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffffff"; c.font = `bold ${h * 0.14}px Arial`; c.fillText("R6-700  AUTO", w * 0.05, h * 0.18); c.fillStyle = "#39d353"; c.fillRect(w * 0.05, h * 0.27, w * 0.9, h * 0.1);
      c.fillStyle = "#cfe0f5"; c.font = `${h * 0.1}px Arial`; ["PROG  PALETIZA_PCB", "A1  -48.2   A4    0.0", "A2   61.7   A5  -72.4", "A3  -68.9   A6   12.5"].forEach((l, i) => c.fillText(l, w * 0.05, h * (0.52 + i * 0.13))); }, 6);
    tl.material = new THREE.MeshBasicMaterial({ map: tl.material.map, toneMapped: false }); tl.position.set(-18, 4, 25.6); g.add(tl);
    cilindro(13, 14, M.vermelho, 66, 34, 30, g, 20).rotation.x = Math.PI / 2; cilindro(17, 4, M.amarelo, 66, 34, 24, g, 20).rotation.x = Math.PI / 2;
    [[58, 4], [74, 4], [58, -16], [74, -16], [58, -36], [74, -36]].forEach(([x, y]) => caixa(11, 11, 4, mat(0x9aa3ac), x, y, 26, g));
    tuboCurvo([[0, -60, 10], [10, -130, 30], [-20, -230, 10], [0, -318, -18]], 5, M.preto, g, 24);
  }

  // ---- calha de cabos sobre a mesa (dos sensores e da câmera até o armário) ----
  caixa(640, 34, 44, mat(0x9ea6ae, { roughness: 0.6, metalness: 0.4 }), -330, Zm + 17, -(E.larg / 2 + 62), cena);
  for (let x = -630; x < -20; x += 22) caixa(3, 30, 46, mat(0x6f7780), x, Zm + 18, -(E.larg / 2 + 62), cena).castShadow = false;

  // ---------------- peças ----------------
  const pecas = new Map();
  let ant = null, cur = null, tCur = 0, intervalo = 50;
  let flash = 0, vista = "geral";

  const VISTAS = {
    geral: [[-980, 1120, 2250], [60, 60, -70]],
    camera: [[-210, 330, 270], [40, 120, -40]],
    robo: [[720, 400, 250], [270, 150, -330]],
    bandeja: [[800, 430, 30], [545, 0, -250]],
    motor: [[60, 200, 296], [205, -5, 190]],
    topo: [[60, 2950, 260], [60, 0, 0]],
    operador: [[-250, 560, 2300], [60, 150, -60]],
    fabrica: [[2050, 620, 3150], [-350, 260, -250]],       // a célula dentro da linha, com o galpão ao fundo
  };

  function irPara(nome, imediato) {
    const v = VISTAS[nome]; if (!v) return;
    vista = nome;
    alvoCam = { p: new THREE.Vector3(...v[0]), t: new THREE.Vector3(...v[1]), k: imediato ? 1 : 0 };
    if (imediato) { camera.position.copy(alvoCam.p); ctrl.target.copy(alvoCam.t); alvoCam = null; }
  }
  let alvoCam = null;
  irPara("geral", true);
  ctrl.addEventListener("start", () => { alvoCam = null; });

  function receber(r) { ant = cur; cur = r; const agora = performance.now(); if (ant) intervalo = Math.min(200, Math.max(30, agora - tCur)); tCur = agora; }

  const mix = (a, b, k) => a + (b - a) * k;
  let filme = null;                    // câmera virtual: quadro a quadro, para gravar vídeo
  let esp = null, espVolta = null;     // espelho do óculos: a câmera desta tela vai para a cabeça de quem está de óculos
  let parado = false, tQuadro = 0;     // parado: laço pausado (só para teste e foto)
  function desenhar(dtFixo) {
    const tAgora = performance.now(), dtq = typeof dtFixo === "number" ? dtFixo : Math.min(0.1, Math.max(0, (tAgora - tQuadro) / 1000)); tQuadro = tAgora;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
      if (composer) composer.setSize(w, h);
    }
    if (alvoCam && !esp) {
      camera.position.lerp(alvoCam.p, 0.09); ctrl.target.lerp(alvoCam.t, 0.09);
      if (camera.position.distanceTo(alvoCam.p) < 4) alvoCam = null;
    }
    if (esp) {                         // as poses chegam 15 vezes por segundo e o desenho é a 60: a câmera persegue a cabeça com suavidade
      alvoCam = null; const k = Math.min(1, 14 * dtq); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); }
    } else if (!filme && !vr) ctrl.update();
    if (cur) {
      const a = ant || cur;
      const k = Math.min(1, ((filme ? filme.t : performance.now()) - tCur) / intervalo);
      // esteira
      const posB = mix(a.esteira.pos, cur.esteira.pos, k);
      texB.offset.x = -(posB / PASSO_TEX) % 1;
      tambores.forEach((g) => { g.rotation.z = -posB / R_TAMBOR; });
      acoplamento.rotation.z = -posB / R_TAMBOR;
      // peças
      const antes = new Map(a.pecas.map((p) => [p.i, p]));
      const vivos = new Set();
      for (const p of cur.pecas) {
        vivos.add(p.i);
        let g = pecas.get(p.i);
        if (g && (g.userData.produto !== p.p || g.userData.chave !== p.d.join(","))) { cena.remove(g); g = null; }
        if (!g) { g = criarPeca(p); pecas.set(p.i, g); cena.add(g); }
        const q = antes.get(p.i) || p;
        const mesmo = q.s === p.s || (q.s !== "refugo" && p.s !== "refugo");
        g.position.set(mesmo ? mix(q.x, p.x, k) : p.x, mesmo ? mix(q.z, p.z, k) : p.z, mesmo ? mix(q.y, p.y, k) : p.y);
        g.rotation.set(p.s === "bandeja" && p.m ? 0.085 : 0, -rad(mix(q.a, p.a, k)), p.s === "caindo" || p.s === "refugo" ? -p.k * 1.25 : 0);
        g.userData.aviso.visible = p.s === "bandeja" && !!p.m;
      }
      for (const [id, g] of pecas) if (!vivos.has(id)) { cena.remove(g); pecas.delete(id); }
      // bandejas
      const vivas = new Set();
      const antB = new Map(a.bandejas.map((b) => [b.i, b]));
      for (const b of cur.bandejas) {
        vivas.add(b.i);
        if (!bandejas.has(b.i)) bandejas.set(b.i, criarBandeja());
        const q = antB.get(b.i) || b;
        bandejas.get(b.i).position.set(B.x, 0, mix(q.y, b.y, k));
      }
      for (const [id, g] of bandejas) if (!vivas.has(id)) { cena.remove(g); bandejas.delete(id); }
      const girando = cur.bandejas.some((b) => b.e === "saindo" || b.e === "entrando");
      if (girando) roletes.forEach((r) => { r.rotation.x += 0.13; });
      batente.position.y += ((girando ? -26 : 0) - batente.position.y) * 0.2;                    // o batente desce para a bandeja passar
      // robô
      tcpV.set(mix(a.robo.x, cur.robo.x, k), mix(a.robo.z, cur.robo.z, k), mix(a.robo.y, cur.robo.y, k));
      robo.posicionar(tcpV.x, tcpV.z, tcpV.y, mix(a.robo.a, cur.robo.a, k));
      // sensores, lâmpadas e luz da câmera
      const E = cur.E, S = cur.S, nomeE = window.COMUM.BITS_MAQUINA, nomeS = window.COMUM.BITS_CLP;
      const bit = (lista, vals, n) => vals[lista.findIndex((x) => x.nome === n)] === 1;
      [["S1", "S1_ENTRADA"], ["S2", "S2_INSPECAO"], ["S3", "S3_REFUGO"]].forEach(([s, n]) => {
        const on = bit(nomeE, E, n);
        sensores[s].led.material.emissiveIntensity = on ? 2.2 : 0; sensores[s].feixe.material.opacity = on ? 0.15 : 0.55;
      });
      robo.vacuo(!!cur.robo.vac, bit(nomeE, E, "ROBO_VACUO_OK"));
      let corTorre = null;
      for (const n of ["LAMP_VERDE", "LAMP_AMARELA", "LAMP_VERMELHA"]) {
        const on = bit(nomeS, S, n);
        lampadas[n].emissiveIntensity = on ? 2.4 : 0.04;
        if (on) corTorre = lampadas[n].color;
      }
      luzTorre.intensity = corTorre ? 22000 : 0; if (corTorre) luzTorre.color.copy(corTorre);
      const luz = bit(nomeS, S, "ILUMINACAO");
      flash = Math.max(0, flash - 0.06);
      anelLuz.material.emissiveIntensity = (luz ? 1.6 : 0) + flash * 5;
      luzCam.intensity = (luz ? 70 : 0) + flash * 260;
      cone.material.opacity = (luz ? 0.05 : 0) + flash * 0.22;
      // porta e emergência
      const alvoPorta = cur.op.portaAberta ? -1.9 : 0;
      porta.rotation.y += (alvoPorta - porta.rotation.y) * 0.12;
      cogumelo.position.y += ((cur.op.emergencia ? 79 : 86) - cogumelo.position.y) * 0.3;
    }
    if (vr) { vr.quadro(dtq, tAgora); return; }       // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (composer) composer.render(); else renderer.render(cena, camera);
    // Mede a qualidade alta depois que a abertura assentou (2,5 s: texturas, modelo do robô, primeiras sombras).
    // Se a média passar de 50 ms por quadro em 60 quadros (ou em 4 s), volta para a normal.
    if (!medida.feita && qualidade === "alta") {
      const agora = performance.now();
      if (!medida.t0) medida.t0 = agora;
      else if (agora - medida.t0 > 2500) {
        if (!medida.ant) medida.ant = agora; else medida.n++;
        const passou = agora - medida.ant;
        if (medida.n >= 60 || (passou >= 4000 && medida.n >= 2)) { medida.feita = true; if (passou / medida.n > 50) definirQualidade("normal", true); }
      }
    }
  }
  function quadro() { if (!filme && !parado) desenhar(); requestAnimationFrame(quadro); }
  montarPos();
  requestAnimationFrame(quadro);

  // clique nos botões e na porta dentro do 3D
  const raio = new THREE.Raycaster(), ponto = new THREE.Vector2();
  let baixo = null;
  canvas.addEventListener("pointerdown", (e) => { baixo = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!baixo || Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 5) return;
    const b = canvas.getBoundingClientRect();
    ponto.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    raio.setFromCamera(ponto, camera);
    const alvo = raio.intersectObjects([...Object.values(btoes), folha], false)[0];
    if (alvo && api.aoAcionar) api.aoAcionar(alvo.object.userData.acao);
  });

  /**
   * Câmera virtual para vídeo. Reproduz retratos gravados (cada um com "ts" em ms) e move a câmera por um
   * caminho suave entre os pontos { t, p:[x,y,z], a:[x,y,z], fov }. Devolve o quadro como JPEG.
   */
  function quadroFilme(tMs, retratos, pontos, eventos) {
    if (!filme) { filme = { t: 0, i: 0, ev: 0, cp: null }; ctrl.enabled = false; }
    if (!filme.cp) {
      filme.cp = { p: new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q.p)), false, "centripetal"), a: new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q.a)), false, "centripetal") };
    }
    filme.t = tMs;
    while (filme.i < retratos.length - 1 && retratos[filme.i + 1].ts <= tMs) filme.i++;
    cur = retratos[filme.i]; ant = retratos[Math.max(0, filme.i - 1)];
    tCur = cur.ts; intervalo = Math.max(20, cur.ts - ant.ts);
    while (eventos && filme.ev < eventos.length && eventos[filme.ev].ts <= tMs) { if (eventos[filme.ev].tipo === "flash") flash = 1; filme.ev++; }
    // posição no caminho: interpola o parâmetro entre os pontos vizinhos, com suavização
    let j = 0; while (j < pontos.length - 2 && pontos[j + 1].t <= tMs) j++;
    const A = pontos[j], Bp = pontos[j + 1];
    let k = Math.max(0, Math.min(1, (tMs - A.t) / Math.max(1, Bp.t - A.t)));
    k = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
    const u = (j + k) / (pontos.length - 1);
    camera.position.copy(filme.cp.p.getPoint(u));
    camera.fov = (A.fov || 38) + ((Bp.fov || 38) - (A.fov || 38)) * k; camera.updateProjectionMatrix();
    camera.lookAt(filme.cp.a.getPoint(u));
    desenhar();
    return canvas.toDataURL("image/jpeg", 0.95);
  }

  const api = {
    quadroFilme,
    qualidade: (q) => (q ? definirQualidade(q) : qualidade),
    aoQualidade: null,
    receber, irPara,
    piscar() { flash = 1; },
    monitor: desenharMonitor,
    protecao(v) { prot.visible = v; },
    campo(v) { fov.visible = v; },
    imagemCanvas,
    aoAcionar: null,

    // ---------------- realidade virtual: usado por vr.js (celular) e por tela-vr.js (espelho na tela do PC) ----------------
    canvas,
    pronto: () => roboPronto || robo.pronto === true,            // modelo do robô carregado
    rapido: receber,
    opcao(nome, v) {
      if (nome === "protecao") prot.visible = !!v; else if (nome === "campo") fov.visible = !!v;
      else if (nome === "qualidade") { qualidade = v ? "alta" : "normal"; medida.feita = true; montarPos(); }      // sem gravar a escolha: é para teste e foto
    },
    parar(v) { parado = !!v; },                                    // só para teste e foto
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) desenhar(ms / 1000); },
    telaMonitor: cvMon,                                            // o desenho do monitor (última foto do Sistema de Visão)
    // a cena trabalha em mm: (X, Y, Z) da célula = (x, z, y) do three. "metro" e "piso" situam quem trabalha em metros (a pessoa de óculos)
    tres: { THREE, cena, renderer, metro: METRO, piso: PISO, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },
    tcp: () => tcpV.clone(),                                       // centro das ventosas do robô, em unidades da cena
    camPose: () => ({ p: camera.position.toArray().map((v) => v / METRO), q: camera.quaternion.toArray(), fov: camera.fov }),
    /** Espelho do óculos. pose = { p: [x, y, z] em METROS, q: [x, y, z, w], fov }; null devolve a câmera de antes. */
    espelho(pose) {
      if (!pose) {
        if (esp && espVolta) { camera.position.copy(espVolta.pos); ctrl.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); }
        esp = null; espVolta = null; ctrl.enabled = !vr; return;
      }
      const novo = !esp;
      if (novo) espVolta = { pos: camera.position.clone(), alvo: ctrl.target.clone(), fov: camera.fov };
      esp = { p: new THREE.Vector3().fromArray(pose.p).multiplyScalar(METRO), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      ctrl.enabled = false; alvoCam = null;
      if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
  };
  return api;
}
