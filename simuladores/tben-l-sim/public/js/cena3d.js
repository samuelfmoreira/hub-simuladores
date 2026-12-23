// Cena 3D da célula de paletização do TBEN-L-SIM.
// Uma fonte de verdade: a tela do PC (app.js) e a página do celular (vr.js) montam a MESMA cena com criarCena().
// - unidades em metros, Y para cima. As cotas do processo (alturas, posições do elevador e das esteiras) são as do núcleo (src/core/sim.js);
// - o galpão é desenhado por dentro (paredes e telhado só têm a face interna): de fora, a câmera enxerga através deles;
// - peças fixas são juntadas por material (poucas chamadas de desenho, para rodar em PC de escola sem placa de vídeo);
// - o motor do elevador é o desenho do Samuel (motor de indução, STEP convertido em modelos/motor-inducao.bin).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const GEO = Object.freeze({ BELT_Y: 1.4, END_X: -1.4, PLAT_Z: 1.0, OUT_Z: 4.15, B1X: -1.21, TOP: 1.25, BOTTOM: 0.15, PAL_H: 0.15 });
const { BELT_Y, END_X, PLAT_Z, OUT_Z, B1X } = GEO;
const PI = Math.PI;
const GALPAO = { x0: -10, x1: 6, z0: -4.5, z1: 8.5, h: 7.6 };

// ------------------------------------------------------------------ utilidades
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvasTex(w, h, desenhar, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); desenhar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.dados ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
  t.userData.canvas = c; return t;
}
function caixaRed(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const T4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler(), S4 = new THREE.Vector3(1, 1, 1), P4 = new THREE.Vector3();
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, ordem = 'XYZ') => T4.compose(P4.set(x, y, z), Q4.setFromEuler(E4.set(rx, ry, rz, ordem)), S4);

/** "kit": junta peças fixas por material e fecha num punhado de malhas (uma por material) */
function kit() {
  const por = new Map();
  const add = (g, m, M) => { if (M) g.applyMatrix4(M); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!por.has(m)) por.set(m, []); por.get(m).push(g); return g; };
  return {
    box: (w, h, d, m, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), m, mtx(x, y, z, rx, ry, rz)),
    rbox: (w, h, d, r, m, x, y, z, rx, ry, rz) => add(new RoundedBoxGeometry(w, h, d, 2, r), m, mtx(x, y, z, rx, ry, rz)),
    /** cilindro com eixo em 'x', 'y' ou 'z' */
    cyl(r, len, m, eixo, x, y, z, seg = 18, r2) { const g = new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg); if (eixo === 'x') g.rotateZ(-PI / 2); if (eixo === 'z') g.rotateX(PI / 2); g.translate(x, y, z); return add(g, m); },
    tubo(pts, r, m, seg = 6, tens = 0.35) { const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), false, 'catmullrom', tens); return add(new THREE.TubeGeometry(c, Math.max(8, Math.round(c.getLength() / 0.03)), r, seg, false), m); },
    geo: (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => add(g, m, mtx(x, y, z, rx, ry, rz)),
    fechar(pai, sombra = true) { for (const [m, l] of por) { const ms = new THREE.Mesh(mergeGeometries(l, false), m); ms.castShadow = sombra && !m.transparent; ms.receiveShadow = !m.transparent; ms.matrixAutoUpdate = false; ms.updateMatrix(); pai.add(ms); } por.clear(); }
  };
}

/**
 * Monta a cena.
 * @param {HTMLElement} host   elemento que recebe o canvas
 * @param {object} api         { aoClicar(porta) } (tela do PC)
 * @param {object|null} vr     gancho de realidade virtual: { leve, pixelRatio, quadro(dt, t) } (página do celular)
 */
export function criarCena(host, api = {}, vr = null) {
  const leve = !!(vr && vr.leve);
  const renderer = new THREE.WebGLRenderer({ antialias: !leve, preserveDrawingBuffer: !vr, powerPreference: 'high-performance' });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !leve; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.display = 'block'; renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  host.prepend(renderer.domElement);
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0xc8cfd5); cena.fog = new THREE.Fog(0xc8cfd5, 34, 90);
  const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; cena.environmentIntensity = 0.5; pm.dispose();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.03, 120);
  camera.position.set(3.4, 4.2, 6.6);
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.target.set(-2.2, 1.0, 1.2); ctl.enableDamping = true; ctl.maxPolarAngle = PI * 0.495; ctl.minDistance = 0.6; ctl.maxDistance = 18; ctl.enabled = !vr;

  // ------------------------------------------------------------------ luz: céu do galpão, luminárias (luz principal com sombra) e a claridade das janelas
  cena.add(new THREE.HemisphereLight(0xf3f6ff, 0x6d6458, 0.85));
  const sol = new THREE.DirectionalLight(0xfff3e2, 2.3);
  sol.position.set(4.5, 11, 6.5); sol.target.position.set(-2.4, 0, 1.0); cena.add(sol.target);
  sol.castShadow = !leve; sol.shadow.mapSize.set(vr ? 1024 : 2048, vr ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -9.5, right: 8, top: 7.5, bottom: -7.5, near: 2, far: 30 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
  cena.add(sol);
  const janela = new THREE.DirectionalLight(0xdbe8ff, 0.55); janela.position.set(-9, 6, -3); cena.add(janela);

  // ------------------------------------------------------------------ texturas desenhadas aqui (nada baixado da web)
  const texPiso = canvasTex(1024, 1024, (g, w, h) => {
    const r = rnd(7); g.fillStyle = '#8c948f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) { const s = 8 + r() * 70; g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '38,44,40'},${0.02 + r() * 0.035})`; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.4 + r() * 0.6), r() * PI, 0, 2 * PI); g.fill(); }
    for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; g.fillRect(r() * w, r() * h, 1.6, 1.6); }
    g.lineWidth = 2; for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(25,25,25,${0.04 + r() * 0.05})`; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.bezierCurveTo(x + r() * 260 - 130, y + r() * 260 - 130, x + r() * 360 - 180, y + r() * 360 - 180, x + r() * 480 - 240, y + r() * 480 - 240); g.stroke(); }
    g.fillStyle = 'rgba(22,26,24,.6)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);           // junta serrada do piso, a cada 4 m
  }, { rep: [4, 3.25] });
  const texParede = canvasTex(2048, 1024, (g, w, h) => {
    const yM = (m) => h - (m / GALPAO.h) * h, r = rnd(11), passo = (w / 8) * 0.25;
    for (let x = 0; x < w; x += passo) { const gr = g.createLinearGradient(x, 0, x + passo, 0); gr.addColorStop(0, '#bfc5ca'); gr.addColorStop(0.15, '#eef1f3'); gr.addColorStop(0.3, '#cbd1d6'); gr.addColorStop(1, '#d5dade'); g.fillStyle = gr; g.fillRect(x, 0, passo, h); }
    g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = yM(4.95); y > 0; y -= (h / GALPAO.h) * 1.2) g.fillRect(0, y, w, 2);
    g.fillStyle = '#eaf2f8'; g.fillRect(0, yM(6.1), w, yM(5.0) - yM(6.1));
    g.fillStyle = '#8e979e'; for (let x = 0; x <= w; x += (w / 8) * 1.5) g.fillRect(x - 5, yM(6.15), 10, yM(4.95) - yM(6.15)); g.fillRect(0, yM(6.15), w, 9); g.fillRect(0, yM(5.02), w, 9);
    const y12 = yM(1.2); g.fillStyle = '#a9a69f'; g.fillRect(0, y12, w, h - y12);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '50,48,44'},${0.05 + r() * 0.08})`; g.fillRect(r() * w, y12 + r() * (h - y12), 2, 2); }
    g.fillStyle = 'rgba(40,40,40,.35)'; for (let x = 0; x <= w; x += w / 4) g.fillRect(x - 2, y12, 4, h - y12); g.fillRect(0, y12, w, 5);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 10, w, 10);
  });
  texParede.wrapS = THREE.RepeatWrapping;
  const texJanela = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h - (6.1 / GALPAO.h) * h, w, (1.1 / GALPAO.h) * h); }, { dados: true });
  texJanela.wrapS = THREE.RepeatWrapping;
  const texTelhado = canvasTex(1024, 512, (g, w, h) => {
    const r = rnd(5); for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#c9cdd0' : '#dadde0'; g.fillRect(x, 0, 16, h); }
    g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(w * 0.42, 0, w * 0.16, h);                    // faixa de telha translúcida
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 2, 2); }
  }, { rep: [2, 1] });
  const texTelhadoLuz = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w * 0.42, 0, w * 0.16, h); }, { dados: true, rep: [2, 1] });
  const texRolete = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9aa1a8'); gr.addColorStop(0.5, '#e3e6e8'); gr.addColorStop(1, '#a3aab0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,44,48,.55)'; g.fillRect(0, 0, w, 10); g.fillRect(0, h / 2, w, 3); });
  const texPapelaoLado = canvasTex(256, 256, (g, w, h) => {
    const r = rnd(3); g.fillStyle = '#c29a62'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,240,210' : '90,60,25'},${0.04 + r() * 0.07})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.strokeStyle = 'rgba(60,40,15,.8)'; g.lineWidth = 6; g.lineCap = 'round';
    for (const x of [40, 72]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 28); g.moveTo(x - 12, 42); g.lineTo(x, 28); g.lineTo(x + 12, 42); g.stroke(); }
    g.fillStyle = '#efe8d8'; g.fillRect(140, 150, 96, 70); g.fillStyle = '#222'; for (let i = 0; i < 14; i++) g.fillRect(146 + i * 6, 158, i % 3 ? 2 : 4, 34); g.font = 'bold 13px Arial'; g.fillText('PAL01 · 30 kg', 146, 210);
    g.fillStyle = 'rgba(60,40,15,.7)'; g.font = 'bold 20px Arial'; g.fillText('FRÁGIL', 26, 232);
  });
  const texPapelaoTopo = canvasTex(256, 256, (g, w, h) => {
    const r = rnd(4); g.fillStyle = '#c69e66'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,240,210' : '90,60,25'},${0.04 + r() * 0.07})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.fillStyle = 'rgba(70,45,15,.5)'; g.fillRect(0, h / 2 - 1, w, 2);                                  // encontro das abas
    const gr = g.createLinearGradient(0, h / 2 - 26, 0, h / 2 + 26); gr.addColorStop(0, 'rgba(214,190,140,.95)'); gr.addColorStop(0.5, 'rgba(236,214,166,.95)'); gr.addColorStop(1, 'rgba(208,184,134,.95)'); g.fillStyle = gr; g.fillRect(0, h / 2 - 26, w, 52);
  });
  const texMadeira = canvasTex(256, 64, (g, w, h) => { const r = rnd(9); g.fillStyle = '#b58e5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '120,80,40' : '220,190,140'},${0.15 + r() * 0.25})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 30 + i) * 2); g.stroke(); } g.fillStyle = 'rgba(70,50,25,.6)'; for (const x of [18, 128, 238]) { g.beginPath(); g.arc(x, 20, 2.4, 0, 7); g.arc(x, 44, 2.4, 0, 7); g.fill(); } });
  const texListras = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8b400'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; for (let i = -w; i < w * 2; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - h, h); g.lineTo(i - h, h); g.fill(); } }, { rep: [1, 1] });
  const texCorrente = canvasTex(32, 128, (g, w, h) => { g.fillStyle = '#262a2e'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = '#7b8288'; caixaRed(g, 4, y + 3, w - 8, 26, 9); g.fill(); g.fillStyle = '#2a2e33'; g.beginPath(); g.arc(w / 2, y + 9, 4, 0, 7); g.arc(w / 2, y + 23, 4, 0, 7); g.fill(); } }, { rep: [1, 1] });
  const texBrilho = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const texFluxo = canvasTex(64, 8, (g, w, h) => { g.fillStyle = '#0d2a14'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { rep: [1, 1] });

  // ------------------------------------------------------------------ materiais (PBR)
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    piso: std({ map: texPiso, color: 0xffffff, roughness: 0.62, metalness: 0.0 }),
    fora: std({ color: 0x7c817d, roughness: 0.95 }),
    parede: std({ map: texParede, emissiveMap: texJanela, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.72, metalness: 0.15 }),
    telhado: std({ map: texTelhado, emissiveMap: texTelhadoLuz, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.8, metalness: 0.2 }),
    estrutura: std({ color: 0x8a9197, roughness: 0.55, metalness: 0.55 }),
    aluminio: std({ color: 0xc8cdd2, roughness: 0.32, metalness: 0.85 }),
    galv: std({ color: 0xb4b9bd, roughness: 0.45, metalness: 0.8 }),
    inox: std({ color: 0xd9dcdf, roughness: 0.22, metalness: 0.92 }),
    aco: std({ color: 0x9ea4aa, roughness: 0.35, metalness: 0.9 }),
    acoEscuro: std({ color: 0x3b4046, roughness: 0.5, metalness: 0.6 }),
    rolete: std({ map: texRolete, roughness: 0.28, metalness: 0.9 }),
    amarelo: std({ color: 0xf0b100, roughness: 0.42, metalness: 0.15 }),
    cinza7035: std({ color: 0xc8cac5, roughness: 0.5, metalness: 0.1 }),
    grafite: std({ color: 0x4a5056, roughness: 0.5, metalness: 0.35 }),
    verdeWEG: std({ color: 0x2f5c34, roughness: 0.42, metalness: 0.25 }),
    preto: std({ color: 0x1b1d1f, roughness: 0.55, metalness: 0.05 }),
    borracha: std({ color: 0x141618, roughness: 0.9, metalness: 0.0 }),
    cabo: std({ color: 0x2b2e31, roughness: 0.62, metalness: 0.0 }),
    caboEth: std({ color: 0x2c8c6b, roughness: 0.55, metalness: 0.0 }),
    caboCinza: std({ color: 0x6d7378, roughness: 0.6, metalness: 0.0 }),
    tuboAr: std({ color: 0x2a6fc9, roughness: 0.4, metalness: 0.0 }),
    latao: std({ color: 0xcfd4d8, roughness: 0.28, metalness: 0.95 }),
    vidro: new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
    acrilico: new THREE.MeshStandardMaterial({ color: 0x1c2a30, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55 }),
    madeira: std({ map: texMadeira, roughness: 0.85, metalness: 0.0 }),
    listras: std({ map: texListras, roughness: 0.6, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2 }),
    faixa: std({ color: 0xe6b800, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
    branco: std({ color: 0xeef0f1, roughness: 0.4, metalness: 0.0 }),
    vermelho: std({ color: 0xc0281e, roughness: 0.4, metalness: 0.05 }),
    corrente: std({ map: texCorrente, roughness: 0.4, metalness: 0.85 }),
    fitaRolo: std({ color: 0xb88a4e, roughness: 0.5, metalness: 0.0 }),
    reflexivo: std({ color: 0xe9eef2, roughness: 0.25, metalness: 0.3 }),
    cortina: new THREE.MeshStandardMaterial({ color: 0xcfe0e6, roughness: 0.2, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
  };
  texCorrente.wrapT = THREE.RepeatWrapping;
  const papelao = [std({ map: texPapelaoLado, roughness: 0.88 }), std({ map: texPapelaoLado, roughness: 0.88 }), std({ map: texPapelaoTopo, roughness: 0.85 }), std({ color: 0xa88454, roughness: 0.9 }), std({ map: texPapelaoLado, roughness: 0.88 }), std({ map: texPapelaoLado, roughness: 0.88 })];
  const papelaoRuim = papelao.map((m) => { const c = m.clone(); c.color = new THREE.Color(0xe0a59c); return c; });
  /** LED: material próprio, aceso por cor */
  const led = (cor = 0x30d860) => std({ color: 0x1a1c1e, emissive: cor, emissiveIntensity: 0, roughness: 0.3 });
  const acende = (m, on, cor) => { if (cor !== undefined && m.emissive.getHex() !== cor) m.emissive.setHex(cor); m.emissiveIntensity = on ? 2.2 : 0; m.color.setHex(on ? 0x404040 : 0x1a1c1e); };

  /** etiqueta de identificação (placa amarela gravada, como as da máquina) */
  function placa(txt, w = 0.16, h = 0.04, cor = '#f2c200', tinta = '#111') {
    const t = canvasTex(512, Math.round((512 * h) / w), (g, W, H) => { g.fillStyle = cor; caixaRed(g, 0, 0, W, H, 18); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; caixaRed(g, 6, 6, W - 12, H - 12, 14); g.stroke(); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = H * 0.62; g.font = `700 ${f}px Arial`; while (g.measureText(txt).width > W - 40 && f > 10) { f -= 2; g.font = `700 ${f}px Arial`; } g.fillText(txt, W / 2, H / 2 + 2); });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.4, metalness: 0.1 }));
  }
  /** visor de LCD/LED pequeno: devolve o mesh e um desenhar(texto) */
  function visor(w, h, px = 256) {
    const t = canvasTex(px, Math.round((px * h) / w), (g, W, H) => { g.fillStyle = '#0b1a12'; g.fillRect(0, 0, W, H); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    let ant = ''; m.userData.desenhar = (linhas, cor = '#7dff9e') => { const k = linhas.join('|') + cor; if (k === ant) return; ant = k; const c = t.userData.canvas, g = c.getContext('2d'); g.fillStyle = '#071510'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = cor; g.textBaseline = 'middle'; const lh = c.height / linhas.length; linhas.forEach((l, i) => { g.font = `${i === 0 ? 700 : 500} ${Math.round(lh * 0.62)}px ui-monospace, Consolas, monospace`; g.fillText(l, 8, lh * (i + 0.55)); }); t.needsUpdate = true; };
    return m;
  }

  const clicaveis = [];
  /** caixa invisível que leva o clique do mouse para a porta do equipamento */
  function alvoClique(w, h, d, x, y, z, porta, pai = cena) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); o.visible = false; o.position.set(x, y, z); o.userData.port = porta; pai.add(o); clicaveis.push(o); return o; }

  const K = kit(), KT = kit(), KS = kit();   // KS: peças que não fazem sombra (pilares junto das paredes)
  const grupoTeto = new THREE.Group(); cena.add(grupoTeto);    // tesouras, terças e luminárias: somem quando a câmera do PC sobe acima do telhado

  // ================================================================== GALPÃO
  {
    const L = GALPAO, lx = L.x1 - L.x0, lz = L.z1 - L.z0, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(lx, lz), M.piso); piso.rotation.x = -PI / 2; piso.position.set(cx, 0, cz); piso.receiveShadow = true; cena.add(piso);
    const fora = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), M.fora); fora.rotation.x = -PI / 2; fora.position.y = -0.004; cena.add(fora);
    // paredes com face só para dentro: de fora a câmera enxerga a célula através delas
    const parede = (len, x, z, ry) => { const g = new THREE.PlaneGeometry(len, L.h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / 8)); const m = new THREE.Mesh(g, M.parede); m.position.set(x, L.h / 2, z); m.rotation.y = ry; m.receiveShadow = true; cena.add(m); };
    parede(lx, cx, L.z0, 0); parede(lx, cx, L.z1, PI); parede(lz, L.x0, cz, PI / 2); parede(lz, L.x1, cz, -PI / 2);
    const teto = new THREE.Mesh(new THREE.PlaneGeometry(lx, lz), M.telhado); teto.rotation.x = PI / 2; teto.position.set(cx, L.h, cz); cena.add(teto);
    // pilares (perfil I) e tesouras de aço a cada 4 m
    for (let x = L.x0; x <= L.x1 + 0.01; x += 4) for (const z of [L.z0 + 0.16, L.z1 - 0.16]) { KS.box(0.3, L.h, 0.012, M.estrutura, x, L.h / 2, z - 0.14); KS.box(0.3, L.h, 0.012, M.estrutura, x, L.h / 2, z + 0.14); KS.box(0.012, L.h, 0.28, M.estrutura, x, L.h / 2, z); KS.box(0.5, 0.02, 0.5, M.galv, x, 0.01, z); }
    for (let x = L.x0 + 4; x < L.x1 - 0.01; x += 4) {
      KT.box(0.14, 0.12, lz, M.estrutura, x, L.h - 0.06, cz); KT.box(0.12, 0.1, lz, M.estrutura, x, L.h - 0.86, cz);
      for (let z = L.z0, i = 0; z < L.z1 - 0.01; z += 1.3, i++) { const a = Math.atan2(1.3, 0.7); KT.box(0.05, Math.hypot(1.3, 0.7), 0.05, M.estrutura, x, L.h - 0.46, z + 0.65, i % 2 ? a : -a); KT.box(0.05, 0.7, 0.05, M.estrutura, x, L.h - 0.46, z); }
    }
    for (let z = L.z0 + 2; z < L.z1; z += 2.6) KT.box(lx, 0.08, 0.06, M.estrutura, cx, L.h - 0.02, z);  // terças
    // luminárias de LED de alto pé-direito (o brilho é só material: não custam luz extra)
    const difusor = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 2.4, roughness: 0.4 });
    const corpo = new THREE.LatheGeometry([new THREE.Vector2(0.06, 0.12), new THREE.Vector2(0.13, 0.11), new THREE.Vector2(0.24, 0.02), new THREE.Vector2(0.25, 0)], 28);
    for (const x of [-7.5, -3.5, 0.5, 4.5]) for (const z of [-1.4, 4.2]) {
      KT.geo(corpo.clone(), M.grafite, x, 6.45, z); KT.cyl(0.235, 0.01, difusor, 'y', x, 6.445, z, 28); KT.cyl(0.004, L.h - 6.57, M.aco, 'y', x, (L.h + 6.57) / 2, z, 6);
    }
    // cortina de tiras na passagem da fechadora pela parede esquerda e um portão de doca na parede da frente
    K.box(0.06, 2.3, 1.3, M.amarelo, L.x0 + 0.04, 1.15, 0); for (let z = -0.5; z <= 0.51; z += 0.2) K.box(0.004, 1.0, 0.19, M.cortina, L.x0 + 0.08, 1.75, z);
    K.box(0.9, 0.04, 0.06, M.amarelo, L.x0 + 0.45, 2.28, -0.62); K.box(0.9, 0.04, 0.06, M.amarelo, L.x0 + 0.45, 2.28, 0.62);
    KS.box(4.2, 4.6, 0.04, M.grafite, 1.2, 2.3, L.z1 - 0.03); for (let y = 0.25; y < 4.6; y += 0.22) KS.box(4.1, 0.012, 0.05, M.estrutura, 1.2, y, L.z1 - 0.06);
    // pintura do piso: faixa de circulação (amarela) em volta da célula e área zebrada sob o elevador e a saída de pallets
    const faixa = (x0, z0, x1, z1) => { const w = Math.abs(x1 - x0) || 0.08, d = Math.abs(z1 - z0) || 0.08; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.faixa); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, 0.003, (z0 + z1) / 2); m.receiveShadow = true; cena.add(m); };
    faixa(-8.3, -2.2, 0.9, -2.2); faixa(-8.3, 5.4, 0.9, 5.4); faixa(-8.3, -2.2, -8.3, 5.4); faixa(0.9, -2.2, 0.9, 5.4);
    const zeb = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.5), M.listras); zeb.material.map.repeat.set(1.9 / 0.5, 4.5 / 0.5); zeb.rotation.x = -PI / 2; zeb.position.set(-1.4, 0.002, 2.6); zeb.receiveShadow = true; cena.add(zeb);
    // extintor (com placa) no pilar da direita
    K.cyl(0.08, 0.5, M.vermelho, 'y', L.x1 - 0.32, 0.52, 1.6, 20); K.cyl(0.03, 0.08, M.preto, 'y', L.x1 - 0.32, 0.81, 1.6); K.box(0.04, 0.12, 0.08, M.preto, L.x1 - 0.32, 0.86, 1.6);
    const px = placa('EXTINTOR', 0.32, 0.12, '#c8281e', '#fff'); px.position.set(L.x1 - 0.17, 1.6, 1.6); px.rotation.y = -PI / 2; cena.add(px);
    // pilha de pallets vazios (reserva do dispensador)
    for (let i = 0; i < 6; i++) palletGeo(K, 2.0, i * 0.15, -3.2);
  }
  /** pallet de 9 blocos (0,9 x 0,9 x 0,15 m) */
  function palletGeo(k, x, y, z) {
    for (const zz of [-0.4, -0.2, 0, 0.2, 0.4]) k.box(0.9, 0.022, 0.1, M.madeira, x, y + 0.139, z + zz);
    for (const xx of [-0.38, 0, 0.38]) { k.box(0.1, 0.022, 0.9, M.madeira, x + xx, y + 0.117, z); for (const zz of [-0.38, 0, 0.38]) k.box(0.1, 0.084, 0.12, M.madeira, x + xx, y + 0.064, z + zz); }
    for (const xx of [-0.38, 0, 0.38]) k.box(0.1, 0.022, 0.9, M.madeira, x + xx, y + 0.011, z);
  }

  // ================================================================== FECHADORA DE CAIXAS (máquina anterior: é de lá que as caixas chegam)
  const fech = { x0: -7.65, x1: -6.15 };
  {
    const xc = (fech.x0 + fech.x1) / 2, lx = fech.x1 - fech.x0;
    K.rbox(lx, 1.28, 0.84, 0.02, M.cinza7035, xc, 0.66, 0, 0); K.box(lx - 0.1, 0.006, 0.6, M.grafite, xc, 0.66, 0.421);   // base com porta
    for (const [x, z] of [[fech.x0 + 0.08, -0.32], [fech.x0 + 0.08, 0.32], [fech.x1 - 0.08, -0.32], [fech.x1 - 0.08, 0.32]]) K.cyl(0.03, 0.04, M.borracha, 'y', x, 0.01, z);
    for (const x of [fech.x0 + 0.03, fech.x1 - 0.03]) for (const z of [-0.42, 0.42]) K.box(0.045, 1.15, 0.045, M.aluminio, x, 1.875, z);
    for (const z of [-0.42, 0.42]) K.box(lx, 0.045, 0.045, M.aluminio, xc, 2.45, z);
    for (const x of [fech.x0 + 0.03, fech.x1 - 0.03]) K.box(0.045, 0.045, 0.84, M.aluminio, x, 2.45, 0);
    for (const z of [-0.42, 0.42]) K.box(lx - 0.06, 0.95, 0.006, M.vidro, xc, 1.9, z);       // portas de policarbonato
    K.box(lx - 0.06, 0.006, 0.8, M.vidro, xc, 2.47, 0);
    for (let x = fech.x0 + 0.06; x < fech.x1 - 0.03; x += 0.075) K.cyl(0.025, 0.62, M.rolete, 'z', x, 1.375, 0, 14);
    for (const z of [-0.32, 0.32]) K.box(lx, 0.12, 0.006, M.aluminio, xc, 1.335, z);
    for (const z of [-0.23, 0.23]) { K.box(lx - 0.25, 0.16, 0.05, M.borracha, xc, 1.55, z); for (const x of [fech.x0 + 0.17, fech.x1 - 0.17]) K.cyl(0.05, 0.17, M.aluminio, 'y', x, 1.55, z, 18); K.box(lx - 0.2, 0.22, 0.05, M.cinza7035, xc, 1.55, z * 1.45); }
    K.rbox(lx - 0.25, 0.16, 0.42, 0.02, M.grafite, xc, 1.96, 0); K.box(lx - 0.3, 0.02, 0.36, M.amarelo, xc, 1.875, 0); K.cyl(0.09, 0.05, M.fitaRolo, 'z', xc + 0.3, 2.2, 0, 24); K.cyl(0.04, 0.052, M.galv, 'z', xc + 0.3, 2.2, 0, 16); K.box(0.04, 0.2, 0.02, M.galv, xc + 0.3, 2.12, 0.03);
    for (const x of [xc - 0.35, xc + 0.35]) { K.cyl(0.04, 0.12, M.grafite, 'y', x, 2.1, 0.12, 18); K.cyl(0.03, 0.1, M.verdeWEG, 'y', x, 2.21, 0.12, 18); }
    for (const x of [fech.x0 + 0.22, fech.x1 - 0.22]) K.box(0.03, 0.3, 0.03, M.aco, x, 2.25, 0.12);
    // entrada da fechadora: rolos livres até a cortina da parede
    for (let x = -9.92; x < fech.x0 - 0.02; x += 0.1) K.cyl(0.025, 0.62, M.rolete, 'z', x, 1.375, 0, 12);
    for (const z of [-0.32, 0.32]) K.box(-9.95 - fech.x0 + 0.02, 0.12, 0.04, M.aluminio, (-9.95 + fech.x0) / 2, 1.335, z);
    for (const x of [-9.4, -8.2]) for (const z of [-0.28, 0.28]) K.box(0.045, 1.28, 0.045, M.aluminio, x, 0.64, z);
    const pf = placa('FECHADORA DE CAIXAS FC-01', 0.6, 0.07, '#2c3e50', '#fff'); pf.position.set(xc, 2.36, 0.4435); cena.add(pf);
    // caixa de comando da fechadora (no lado da frente): chave de produção e lâmpada
    K.rbox(0.24, 0.2, 0.1, 0.01, M.cinza7035, -6.55, 1.12, 0.47); K.box(0.04, 0.2, 0.04, M.aluminio, -6.55, 0.95, 0.44);
    const pc = placa('PRODUÇÃO', 0.12, 0.024, '#eef0f1'); pc.position.set(-6.6, 1.2, 0.522); cena.add(pc);
  }
  const fechSel = new THREE.Group(); fechSel.position.set(-6.6, 1.11, 0.522); cena.add(fechSel);
  { const k = kit(); k.cyl(0.022, 0.012, M.preto, 'z', 0, 0, 0.006, 20); k.box(0.012, 0.04, 0.016, M.preto, 0, 0, 0.02); k.box(0.003, 0.012, 0.003, M.branco, 0, 0.014, 0.029); k.fechar(fechSel); }
  const ledFech = led(0x30e060); { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 16).rotateX(PI / 2), ledFech); l.position.set(-6.49, 1.11, 0.53); cena.add(l); }
  const alvoFech = new THREE.Object3D(); alvoFech.position.set(-6.55, 1.12, 0.53); cena.add(alvoFech);

  // ================================================================== C1: TRANSPORTADOR DE ROLOS MOTORIZADOS (MDR)
  const c1 = { x0: -6.25, x1: -1.15 };
  let rolosC1 = null, rolosC2 = null;
  {
    const xc = (c1.x0 + c1.x1) / 2, lx = c1.x1 - c1.x0;
    for (const s of [-1, 1]) { const z = s * 0.315; K.box(lx, 0.125, 0.005, M.aluminio, xc, 1.333, z); K.box(lx, 0.005, 0.04, M.aluminio, xc, 1.395, z + s * 0.018); K.box(lx, 0.005, 0.04, M.aluminio, xc, 1.272, z + s * 0.018); }
    for (const x of [-6.0, -4.6, -3.2, -1.6]) {
      for (const z of [-0.27, 0.27]) { K.box(0.05, 1.25, 0.05, M.aluminio, x, 0.645, z); K.box(0.1, 0.012, 0.1, M.galv, x, 0.026, z); K.cyl(0.012, 0.02, M.aco, 'y', x, 0.01, z, 10); }
      K.box(0.04, 0.04, 0.54, M.aluminio, x, 0.25, 0); K.box(0.04, 0.04, 0.54, M.aluminio, x, 1.2, 0);
    }
    for (const [xa, xb] of [[-6.0, -4.6], [-4.6, -3.2], [-3.2, -1.6]]) { const L2 = Math.hypot(xb - xa, 0.9); K.box(0.03, L2, 0.03, M.aluminio, (xa + xb) / 2, 0.72, -0.27, 0, 0, Math.atan2(xb - xa, 0.9)); }
    // rolos: instanciados, giram com a velocidade da esteira (o MDR de cada zona tem o cabo saindo pelo lado)
    const n = Math.floor((lx - 0.06) / 0.075) + 1;
    rolosC1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 16).rotateX(PI / 2), M.rolete, n); rolosC1.castShadow = rolosC1.receiveShadow = true;
    rolosC1.userData = { xs: Array.from({ length: n }, (_, i) => c1.x0 + 0.04 + i * 0.075), y: 1.375, ang: 0 }; cena.add(rolosC1);
    for (const x of [-5.83, -4.48, -3.13, -1.78]) { K.cyl(0.006, 0.1, M.cabo, 'z', x, 1.365, -0.36, 8); K.rbox(0.05, 0.03, 0.02, 0.004, M.preto, x, 1.34, -0.33); }
    // guias laterais (abertas no fim do lado da frente, por onde o empurrador passa a caixa)
    for (const z of [-0.275, 0.275]) { const xb = -1.68; K.cyl(0.008, xb - c1.x0, M.inox, 'x', (c1.x0 + xb) / 2, 1.47, z, 10); for (let x = c1.x0 + 0.15; x < xb; x += 0.7) { K.box(0.02, 0.09, 0.012, M.inox, x, 1.43, z * 1.1); K.box(0.02, 0.012, 0.05, M.inox, x, 1.39, z * 1.1 + Math.sign(z) * 0.02); } }
    // batente do fim da esteira e chapa de transferência para o pallet
    K.box(0.03, 0.22, 0.64, M.amarelo, END_X + 0.23, BELT_Y + 0.09, 0); K.box(0.012, 0.16, 0.5, M.borracha, END_X + 0.209, BELT_Y + 0.1, 0);
    K.box(0.5, 0.004, 0.2, M.inox, END_X, BELT_Y - 0.002, 0.42); K.box(0.5, 0.004, 0.03, M.inox, END_X, BELT_Y - 0.014, 0.318, 0.6);
    // bandeja de cabos (aramada) sob a esteira, do lado de trás
    for (const z of [-0.45, -0.55]) K.cyl(0.003, 5.1, M.galv, 'x', -3.7, 0.95, z, 6);
    for (let x = -6.25; x < -1.13; x += 0.1) { K.box(0.006, 0.006, 0.1, M.galv, x, 0.9, -0.5); K.box(0.006, 0.05, 0.006, M.galv, x, 0.925, -0.45); K.box(0.006, 0.05, 0.006, M.galv, x, 0.925, -0.55); }
    for (const x of [-6.0, -4.6, -3.2, -1.6]) K.box(0.03, 0.03, 0.3, M.galv, x, 0.89, -0.4);
    // cartão de comando MDR (porta X0), no lado da frente
    K.rbox(0.2, 0.08, 0.035, 0.006, M.preto, -6.0, 1.3, 0.345); const p0 = placa('C1', 0.06, 0.025); p0.position.set(-6.05, 1.3, 0.3632); cena.add(p0);
    const pC1 = placa('C1 · ESTEIRA DE ENTRADA (MDR)', 0.42, 0.045); pC1.position.set(-4.0, 1.333, 0.3185); cena.add(pC1);
  }
  const ledC1 = [led(0x30e060), led(0xff3b2f)]; ledC1.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.004), m); o.position.set(-5.93 + i * 0.015, 1.32, 0.3645); cena.add(o); });
  alvoClique(c1.x1 - c1.x0, 0.2, 0.7, (c1.x0 + c1.x1) / 2, 1.33, 0, 0); alvoClique(0.24, 0.12, 0.06, -6.0, 1.3, 0.35, 0);

  // ================================================================== B1: SENSOR LASER DE ALTURA (800 mm acima dos rolos)
  function corpoLaser(k, x, y, z) {
    k.rbox(0.07, 0.095, 0.055, 0.006, M.grafite, x, y, z); k.box(0.05, 0.004, 0.035, M.acrilico, x, y - 0.048, z);
    k.box(0.074, 0.012, 0.058, M.preto, x, y + 0.042, z); k.cyl(0.0075, 0.03, M.latao, 'y', x + 0.02, y + 0.062, z, 14); k.cyl(0.008, 0.032, M.preto, 'y', x + 0.02, y + 0.09, z, 14);
  }
  {
    K.box(0.04, 2.36, 0.04, M.aluminio, -1.03, 1.18, -0.5); K.box(0.12, 0.01, 0.12, M.galv, -1.03, 0.005, -0.5);
    K.box(0.04, 0.04, 0.52, M.aluminio, -1.03, 2.34, -0.24); K.box(0.22, 0.04, 0.04, M.aluminio, -1.12, 2.34, 0.0);
    corpoLaser(K, B1X, 2.2475, 0); K.box(0.004, 0.06, 0.04, M.galv, B1X - 0.037, 2.27, 0);
    K.tubo([[B1X + 0.02, 2.31, 0], [B1X + 0.03, 2.36, 0.0], [-1.03, 2.37, -0.03], [-1.03, 2.37, -0.45], [-1.01, 2.2, -0.52], [-1.01, 1.2, -0.52], [-1.02, 0.97, -0.5]], 0.0032, M.cabo);
    const p = placa('B1', 0.05, 0.022); p.position.set(B1X, 2.235, 0.0282); cena.add(p);
  }
  const ledB1 = [led(0x30e060), led(0xffb020)]; ledB1.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.004), m); o.position.set(B1X - 0.02 + i * 0.014, 2.275, 0.0285); cena.add(o); });
  alvoClique(0.12, 0.14, 0.1, B1X, 2.25, 0, 1);

  // ================================================================== Y1: EMPURRADOR PNEUMÁTICO + TERMINAL DE VÁLVULAS
  const emp = { y: BELT_Y + 0.12, capZ: -0.42, tz: 1.2, pAnt: 0 };
  const grupoRod = new THREE.Group(), grupoPlaca = new THREE.Group(); cena.add(grupoRod, grupoPlaca);
  {
    const y = emp.y;
    K.rbox(0.068, 0.068, 1.3, 0.008, M.aluminio, END_X, y, -1.1); K.rbox(0.078, 0.078, 0.05, 0.006, M.grafite, END_X, y, -0.445); K.rbox(0.078, 0.078, 0.05, 0.006, M.grafite, END_X, y, -1.765);
    for (const dx of [-0.028, 0.028]) for (const dy of [-0.028, 0.028]) K.cyl(0.004, 1.34, M.aco, 'z', END_X + dx, y + dy, -1.1, 8);
    K.rbox(0.3, 0.11, 0.08, 0.008, M.aluminio, END_X, y, -0.47);                                    // bloco de guias
    for (const [z, h] of [[-0.62, y - 0.04], [-1.68, y - 0.04]]) { K.box(0.06, h, 0.06, M.grafite, END_X, h / 2, z); K.box(0.18, 0.012, 0.18, M.galv, END_X, 0.006, z); K.box(0.12, 0.012, 0.1, M.galv, END_X, h, z); }
    K.box(0.04, 0.04, 1.12, M.grafite, END_X, 0.3, -1.12);
    // sensores magnéticos de fim de curso (I0 recuado, I1 avançado), presos na ranhura do perfil
    for (const z of [-0.52, -1.68]) { K.box(0.012, 0.01, 0.03, M.preto, END_X, y + 0.039, z); K.tubo([[END_X, y + 0.042, z - 0.02], [END_X + 0.03, y + 0.05, z - 0.06], [END_X + 0.06, y - 0.03, z - 0.06]], 0.002, M.cabo); }
    // terminal de válvulas VT4 (Y1) na coluna de trás, com unidade de conservação (filtro e regulador)
    K.rbox(0.18, 0.1, 0.09, 0.008, M.grafite, -1.12, 1.24, -1.68); for (let i = 0; i < 4; i++) { K.box(0.032, 0.06, 0.07, M.preto, -1.185 + i * 0.043, 1.32, -1.68); K.box(0.02, 0.03, 0.028, M.preto, -1.185 + i * 0.043, 1.36, -1.66); }
    K.cyl(0.0075, 0.03, M.latao, 'x', -1.02, 1.24, -1.68, 14); K.cyl(0.008, 0.035, M.preto, 'x', -0.99, 1.24, -1.68, 14);
    K.box(0.06, 0.06, 0.012, M.galv, -1.12, 1.24, -1.725); K.box(0.06, 0.012, 0.08, M.galv, -1.12, 1.21, -1.69);
    K.tubo([[-1.14, 1.32, -1.64], [-1.2, 1.45, -1.55], [-1.32, y + 0.035, -1.73], [END_X, y + 0.04, -1.745]], 0.004, M.tuboAr);
    K.tubo([[-1.097, 1.32, -1.64], [-1.05, 1.5, -1.3], [-1.2, y + 0.05, -0.6], [-1.36, y + 0.04, -0.46]], 0.004, M.tuboAr);
    K.box(0.05, 1.6, 0.05, M.grafite, -0.86, 0.8, -1.68); K.rbox(0.06, 0.16, 0.06, 0.008, M.grafite, -0.86, 1.25, -1.63); K.cyl(0.03, 0.08, M.acrilico, 'y', -0.86, 1.14, -1.63, 18);
    K.cyl(0.025, 0.012, M.preto, 'z', -0.86, 1.36, -1.597, 24); K.cyl(0.021, 0.003, M.branco, 'z', -0.86, 1.36, -1.59, 24);
    K.tubo([[-0.86, 1.33, -1.63], [-0.95, 1.33, -1.66], [-1.0, 1.27, -1.68]], 0.004, M.tuboAr); K.cyl(0.0125, 4.5, M.galv, 'y', -0.86, 1.63 + 2.25, -1.70, 12); K.cyl(0.03, 0.08, M.galv, 'y', -0.86, 1.42, -1.70, 14); K.cyl(0.0125, 2.62, M.galv, 'z', -0.86, 6.13, -3.0, 12);
    K.cyl(0.025, 14.6, M.galv, 'x', -2.4, 6.13, -4.31, 16); for (let x = -9.4; x < 5; x += 2) K.box(0.03, 0.12, 0.17, M.estrutura, x, 6.13, -4.4);
    K.cyl(0.018, 0.05, M.vermelho, 'y', -0.86, 1.75, -1.70, 14);
    const p = placa('Y1 · EMPURRADOR', 0.2, 0.034); p.position.set(END_X, 1.2, -0.5885); cena.add(p);
  }
  {   // haste, guias e a placa do empurrador (andam)
    const kr = kit(); kr.cyl(0.01, 1, M.inox, 'y', 0, 0.5, 0, 14); kr.fechar(grupoRod); grupoRod.rotation.x = PI / 2; grupoRod.position.set(END_X, emp.y, emp.capZ);
    const kp = kit(); kp.rbox(0.42, 0.18, 0.03, 0.006, M.amarelo, 0, 0, -0.015); kp.box(0.4, 0.16, 0.006, M.branco, 0, 0, 0.003); kp.box(0.06, 0.06, 0.02, M.grafite, 0, 0, -0.04);
    for (const dx of [-0.1, 0.1]) kp.cyl(0.008, 1.45, M.inox, 'z', dx, 0, -0.75, 12); kp.fechar(grupoPlaca);
  }
  const ledY1 = [led(0xffb020), led(0xffb020)]; ledY1.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.004), m); o.position.set(-1.185 + i * 0.043, 1.36, -1.645); cena.add(o); });
  alvoClique(0.2, 0.25, 1.5, END_X, emp.y, -1.05, 2); alvoClique(0.22, 0.2, 0.12, -1.12, 1.27, -1.68, 2);

  // ================================================================== TBEN-L-SIM e hub K1 na placa de montagem (atrás da esteira, de frente para +x)
  const tb = { x: -3.0, y: 1.25, z: -0.62 };
  const portaPos = [];            // posição do soquete M12 de cada porta (X0..X7)
  const plugues = [];             // conector de cada porta: sai da porta quando o cabo é desconectado
  {
    K.box(0.08, 2.62, 0.08, M.grafite, -3.045, 1.31, -0.78); K.box(0.2, 0.012, 0.2, M.galv, -3.045, 0.006, -0.78);
    K.box(0.004, 0.42, 0.52, M.galv, tb.x - 0.002, tb.y, -0.78);
    for (const [y, z] of [[1.43, -0.98], [1.43, -0.58], [1.07, -0.98], [1.07, -0.58]]) K.cyl(0.006, 0.006, M.inox, 'x', tb.x + 0.001, y, z, 10);
    // módulo: 60,4 x 230,5 x 38,8 mm, PA6-GF30 preto (datasheet do TBEN-L)
    K.rbox(0.0388, 0.2305, 0.0604, 0.004, M.preto, tb.x + 0.0194, tb.y, tb.z);
    for (const dy of [-0.104, 0.104]) K.cyl(0.0045, 0.004, M.inox, 'x', tb.x + 0.039, tb.y + dy, tb.z, 12);
    const fr = canvasTex(256, 1024, (g, w, h) => {
      g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2d30'; g.lineWidth = 3; caixaRed(g, 10, 10, w - 20, h - 20, 26); g.stroke();
      g.fillStyle = '#e8eaeb'; g.textAlign = 'center'; g.font = '700 30px Arial'; g.fillText('TBEN-L-SIM', w / 2, 178); g.font = '600 22px Arial'; g.fillText('8IOL', w / 2, 206);
      g.font = '700 22px Arial'; for (let i = 0; i < 8; i++) g.fillText('X' + i, i < 4 ? 66 : 190, 392 + (i % 4) * 136);
      g.font = '600 20px Arial'; g.fillText('P1', 66, 132); g.fillText('P2', 190, 132); g.fillText('X1', 66, 900); g.fillText('X2', 190, 900); g.font = '600 15px Arial'; g.fillText('PWR   BUS   ERR', w / 2, 272);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.0604, 0.2305), std({ map: fr, roughness: 0.5 })); face.rotation.y = PI / 2; face.position.set(tb.x + 0.0389, tb.y, tb.z); cena.add(face);
    const yFila = (r) => tb.y + 0.2305 / 2 - ((330 + r * 136) / 1024) * 0.2305, zCol = (c) => tb.z + (c ? 1 : -1) * 0.0146;
    for (let i = 0; i < 8; i++) { const c = i < 4 ? 0 : 1, r = i % 4, y = yFila(r), z = zCol(c); portaPos.push(new THREE.Vector3(tb.x + 0.04, y, z)); K.cyl(0.0085, 0.008, M.latao, 'x', tb.x + 0.0428, y, z, 16); }
    for (const [c, y] of [[0, tb.y + 0.098], [1, tb.y + 0.098]]) K.cyl(0.0085, 0.008, M.latao, 'x', tb.x + 0.0428, y, zCol(c), 16);   // P1, P2 (Ethernet)
    for (const [c, y] of [[0, tb.y - 0.098], [1, tb.y - 0.098]]) K.cyl(0.0105, 0.01, M.latao, 'x', tb.x + 0.0438, y, zCol(c), 16);   // X1, X2 (7/8")
    // cabos que chegam da bandeja (do painel elétrico): Ethernet em P1 e alimentação em X1
    const yP = tb.y + 0.098, yX = tb.y - 0.098;
    K.cyl(0.0085, 0.045, M.caboEth, 'x', tb.x + 0.068, yP, zCol(0), 14); K.tubo([[tb.x + 0.09, yP, zCol(0)], [tb.x + 0.11, yP + 0.06, zCol(0) - 0.02], [tb.x + 0.06, yP + 0.25, -0.73], [-3.0, 2.0, -0.78], [-3.0, 2.58, -0.8]], 0.0035, M.caboEth);
    K.cyl(0.0125, 0.05, M.preto, 'x', tb.x + 0.07, yX, zCol(0), 16); K.tubo([[tb.x + 0.095, yX, zCol(0)], [tb.x + 0.12, yX - 0.07, zCol(0) - 0.03], [tb.x + 0.05, 0.98, -0.73], [-2.99, 1.3, -0.84], [-2.99, 2.0, -0.83], [-2.99, 2.58, -0.83]], 0.0055, M.caboCinza);
    K.cyl(0.009, 0.012, M.preto, 'x', tb.x + 0.046, yP, zCol(1), 14); K.cyl(0.011, 0.014, M.preto, 'x', tb.x + 0.048, yX, zCol(1), 14);      // tampas de proteção nas portas sem uso
    const pa = placa('A1 · TBEN-L-SIM', 0.17, 0.03); pa.rotation.y = PI / 2; pa.position.set(tb.x + 0.003, tb.y + 0.17, tb.z - 0.02); cena.add(pa);
    // hub de entradas K1 (DI16-IOL), 8 soquetes M12 duplos
    const hz = -0.92; K.rbox(0.032, 0.2, 0.06, 0.004, M.preto, tb.x + 0.016, tb.y, hz);
    for (let r = 0; r < 4; r++) for (const c of [-1, 1]) { K.cyl(0.0075, 0.007, M.latao, 'x', tb.x + 0.035, tb.y + 0.055 - r * 0.04, hz + c * 0.015, 14); }
    K.cyl(0.0075, 0.007, M.latao, 'x', tb.x + 0.035, tb.y + 0.09, hz, 14);
    const ph = placa('K1 · HUB DI16', 0.13, 0.026); ph.rotation.y = PI / 2; ph.position.set(tb.x + 0.003, tb.y - 0.16, hz); cena.add(ph);
    // cabos do hub para os sensores e botões (vão pela bandeja de baixo)
    for (let r = 0; r < 4; r++) for (const c of [-1, 1]) { const y = tb.y + 0.055 - r * 0.04, z = hz + c * 0.015; K.cyl(0.0075, 0.03, M.preto, 'x', tb.x + 0.052, y, z, 10); K.tubo([[tb.x + 0.067, y, z], [tb.x + 0.09, y - 0.03, z + c * 0.01], [tb.x + 0.08, 1.0, -0.86 + c * 0.03], [tb.x + 0.05, 0.94, -0.62 + c * 0.02], [tb.x + 0.2, 0.93, -0.52]], 0.0025, M.cabo, 5); }
    for (const [pts] of [[[[-1.2, 0.93, -0.52], [-1.15, 0.5, -0.42], [-1.1, 0.03, -0.37], [-0.7, 0.03, -0.37], [-0.68, 0.03, -0.2], [-0.68, 0.03, 0.85]]], [[[-1.2, 0.93, -0.52], [-1.3, 1.1, -0.56], [-1.33, 1.5, -0.56]]]]) K.tubo(pts, 0.003, M.cabo);
  }
  const ledTb = { pwr: led(0x30e060), bus: led(0x30e060), err: led(0xff3b2f), c: [], e: [] };
  {
    const mk = (m, y, z, s = 0.006) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.002, s, s), m); o.position.set(tb.x + 0.0395, y, z); cena.add(o); };
    mk(ledTb.pwr, tb.y + 0.2305 / 2 - (248 / 1024) * 0.2305, tb.z - 0.018); mk(ledTb.bus, tb.y + 0.2305 / 2 - (248 / 1024) * 0.2305, tb.z); mk(ledTb.err, tb.y + 0.2305 / 2 - (248 / 1024) * 0.2305, tb.z + 0.018);
    for (let i = 0; i < 8; i++) { const p = portaPos[i], c = i < 4 ? -1 : 1; ledTb.c[i] = led(0x30e060); ledTb.e[i] = led(0xff3b2f); mk(ledTb.c[i], p.y + 0.012, p.z + c * 0.012, 0.005); mk(ledTb.e[i], p.y - 0.012, p.z + c * 0.012, 0.005); }
  }
  const ledK1 = Array.from({ length: 10 }, () => led(0xffb020));
  ledK1.forEach((m, i) => { const r = Math.floor(i / 2) % 5, c = i % 2 ? 1 : -1, o = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.005, 0.005), m); o.position.set(tb.x + 0.0325, tb.y + 0.073 - r * 0.04 + (r === 4 ? 0.006 : 0), -0.92 + c * 0.026); cena.add(o); });
  for (let i = 0; i < 8; i++) alvoClique(0.05, 0.03, 0.03, portaPos[i].x + 0.02, portaPos[i].y, portaPos[i].z, i);
  alvoClique(0.06, 0.22, 0.07, tb.x + 0.02, tb.y, -0.92, 3);
  const alvoTben = new THREE.Object3D(); alvoTben.position.set(tb.x + 0.04, tb.y, -0.77); cena.add(alvoTben);

  // ================================================================== ELEVADOR: pórtico, motorredutor (motor do Samuel), inversor M1 e laser B2
  const elev = { xa: -2.03, xb: -0.77, topo: 2.9 };
  const correnteMov = [];         // tramos de corrente que acompanham o carro
  let eixoTopo = null;
  {
    for (const x of [elev.xa, elev.xb]) { K.box(0.1, elev.topo, 0.1, M.amarelo, x, elev.topo / 2, PLAT_Z); K.box(0.26, 0.016, 0.26, M.amarelo, x, 0.008, PLAT_Z); for (const dx of [-0.1, 0.1]) for (const dz of [-0.1, 0.1]) K.cyl(0.01, 0.03, M.aco, 'y', x + dx, 0.02, PLAT_Z + dz, 8); }
    K.box(1.36, 0.1, 0.1, M.amarelo, (elev.xa + elev.xb) / 2, 2.95, PLAT_Z);
    for (const [x, s] of [[elev.xa, 1], [elev.xb, -1]]) K.box(0.05, 0.42, 0.05, M.amarelo, x + s * 0.14, 2.76, PLAT_Z, 0, 0, s * PI / 4);
    for (const x of [-1.98, -0.82]) { K.rbox(0.07, 0.07, 0.11, 0.006, M.grafite, x, 2.82, PLAT_Z); }
    K.box(0.014, 1.3, 0.04, M.corrente, -1.95, 2.15, PLAT_Z - 0.075); K.box(0.014, 1.3, 0.04, M.corrente, -0.85, 2.15, PLAT_Z - 0.075);
    // redutor do motorredutor, braço de reação e proteção do acoplamento
    K.rbox(0.16, 0.22, 0.17, 0.014, M.verdeWEG, -0.53, 2.8, PLAT_Z); K.cyl(0.07, 0.02, M.verdeWEG, 'z', -0.53, 2.8, PLAT_Z + 0.095, 24); K.box(0.04, 0.22, 0.02, M.galv, -0.62, 2.72, PLAT_Z - 0.09, 0, 0, 0.5);
    for (const [x, z] of [[-0.53, PLAT_Z + 0.105]]) for (let a = 0; a < 6; a++) K.cyl(0.005, 0.02, M.aco, 'z', x + Math.cos(a) * 0.06, 2.8 + Math.sin(a) * 0.06, z, 8);
    // inversor M1 (descentralizado, IP66) na face de fora da coluna da direita, com cabo de força até o motor
    K.rbox(0.12, 0.25, 0.17, 0.012, M.cinza7035, elev.xb + 0.11, 1.72, PLAT_Z); K.box(0.004, 0.2, 0.15, M.grafite, elev.xb + 0.172, 1.72, PLAT_Z);
    for (const dz of [-0.04, 0, 0.04]) K.cyl(0.009, 0.02, M.preto, 'y', elev.xb + 0.11, 1.585, PLAT_Z + dz, 12);
    K.tubo([[elev.xb + 0.11, 1.58, PLAT_Z + 0.04], [elev.xb + 0.11, 1.53, PLAT_Z + 0.1], [elev.xb + 0.07, 1.62, PLAT_Z + 0.11], [elev.xb + 0.07, 2.5, PLAT_Z + 0.11], [-0.55, 2.98, PLAT_Z + 0.2], [-0.455, 2.93, PLAT_Z + 0.239]], 0.006, M.preto);
    // fim de curso inferior (I2) e superior (I3) na coluna da direita, presença de pallet (I4) no carro
    for (const y of [0.2, 1.36]) { K.rbox(0.032, 0.06, 0.03, 0.004, M.vermelho, elev.xb - 0.03, y, PLAT_Z + 0.068); K.box(0.004, 0.04, 0.004, M.aco, elev.xb - 0.045, y + 0.03, PLAT_Z + 0.08); K.cyl(0.008, 0.008, M.preto, 'z', elev.xb - 0.045, y + 0.05, PLAT_Z + 0.085, 12); }
    K.tubo([[elev.xb - 0.03, 0.17, PLAT_Z + 0.068], [elev.xb + 0.06, 0.12, PLAT_Z + 0.05], [elev.xb + 0.08, 0.06, PLAT_Z - 0.1]], 0.0028, M.cabo);
    K.tubo([[elev.xb - 0.03, 1.33, PLAT_Z + 0.068], [elev.xb + 0.06, 1.25, PLAT_Z + 0.06], [elev.xb + 0.062, 0.2, PLAT_Z + 0.06], [elev.xb + 0.08, 0.06, PLAT_Z - 0.1]], 0.0028, M.cabo);
    // B2: laser de posição do elevador, no braço do alto, mirando a placa refletora do carro
    K.box(0.04, 0.04, 0.6, M.aluminio, -0.9, 3.02, PLAT_Z + 0.27); corpoLaser(K, -0.9, 2.9475, 1.5);
    const p2 = placa('B2', 0.05, 0.022); p2.position.set(-0.9, 2.935, 1.5282); cena.add(p2);
    const pm1 = placa('M1 · ELEVADOR', 0.2, 0.034); pm1.position.set((elev.xa + elev.xb) / 2, 2.95, PLAT_Z + 0.0505); cena.add(pm1);
    const pi = placa('M1', 0.06, 0.024); pi.rotation.y = PI / 2; pi.position.set(elev.xb + 0.1725, 1.87, PLAT_Z); cena.add(pi);
    // cabos IO-Link que sobem pela coluna (inversor e B2) e a canaleta de piso
    K.box(0.12, 0.012, 2.3, M.galv, -0.66, 0.006, 0.7); K.box(0.004, 0.02, 2.3, M.galv, -0.72, 0.012, 0.7); K.box(0.004, 0.02, 2.3, M.galv, -0.6, 0.012, 0.7); K.box(0.9, 0.012, 0.12, M.galv, -0.72, 0.006, -0.36); K.box(0.9, 0.02, 0.004, M.galv, -0.72, 0.012, -0.42); K.box(0.9, 0.02, 0.004, M.galv, -0.72, 0.012, -0.3);
  }
  eixoTopo = new THREE.Group(); eixoTopo.position.set(0, 2.82, PLAT_Z); cena.add(eixoTopo);
  { const k = kit(); k.cyl(0.016, 1.55, M.aco, 'x', -1.3, 0, 0, 14); for (const x of [-1.95, -0.85]) { k.cyl(0.075, 0.02, M.acoEscuro, 'x', x, 0, 0, 26); for (let a = 0; a < 5; a++) k.box(0.022, 0.012, 0.012, M.aco, x, Math.cos((a / 5) * 2 * PI) * 0.045, Math.sin((a / 5) * 2 * PI) * 0.045); } k.fechar(eixoTopo); }
  for (const x of [-1.95, -0.85]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1, 0.04), M.corrente); m.position.set(x, 0, PLAT_Z + 0.075); m.castShadow = true; cena.add(m); correnteMov.push(m); }
  const visorM1 = visor(0.07, 0.035); visorM1.rotation.y = PI / 2; visorM1.position.set(elev.xb + 0.1745, 1.77, PLAT_Z); cena.add(visorM1);
  const ledM1 = [led(0x30e060), led(0xffb020), led(0xff3b2f)]; ledM1.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.008, 0.008), m); o.position.set(elev.xb + 0.175, 1.72, PLAT_Z - 0.03 + i * 0.03); cena.add(o); });
  const ledB2 = [led(0x30e060), led(0xffb020)]; ledB2.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.004), m); o.position.set(-0.92 + i * 0.014, 2.975, 1.5285); cena.add(o); });
  // motor de indução do Samuel (STEP convertido): eixo para o redutor (-z), caixa de ligação para cima
  const motor = new THREE.Group(); motor.position.set(-0.53, 2.8, PLAT_Z + 0.105 + 0.134); motor.rotation.set(-PI / 2, PI / 2, 0, 'YXZ'); motor.scale.setScalar(0.0001); cena.add(motor);
  let carregou = false;
  fetch(new URL('../modelos/motor-inducao.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error('modelo do motor: ' + r.status); return r.arrayBuffer(); }).then((buf) => {
    const dv = new DataView(buf), n = dv.getUint32(0, true), mats = { pintura: M.verdeWEG, aco: M.aco, borracha: M.borracha, placa: M.inox };
    let off = 4 + n * 20; const grupos = [];
    for (let i = 0; i < n; i++) { const b = 4 + i * 20; const nome = new TextDecoder().decode(new Uint8Array(buf, b, 12)).replace(/\0+$/, ''); grupos.push([nome, dv.getUint32(b + 12, true), dv.getUint32(b + 16, true)]); }
    for (const [nome, nv, ni] of grupos) {
      const pos = new Float32Array(new Int16Array(buf.slice(off, off + nv * 6))); off += nv * 6; const idx = new Uint16Array(buf.slice(off, off + ni * 2)); off += ni * 2; if (off % 4) off += 4 - (off % 4);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mats[nome] || M.aco); m.castShadow = true; m.receiveShadow = true; motor.add(m);
    }
    carregou = true;
  }).catch((e) => { console.warn(e); K2.cyl(0.1, 0.38, M.verdeWEG, 'z', -0.53, 2.8, PLAT_Z + 0.29, 28); K2.fechar(cena); carregou = true; });
  const K2 = kit();
  setTimeout(() => { carregou = true; }, 8000);
  alvoClique(0.3, 3.0, 0.2, elev.xa, 1.5, PLAT_Z, 4); alvoClique(0.3, 3.0, 0.2, elev.xb, 1.5, PLAT_Z, 4); alvoClique(0.3, 0.3, 0.55, -0.53, 2.8, PLAT_Z + 0.2, 4); alvoClique(0.16, 0.3, 0.2, elev.xb + 0.11, 1.72, PLAT_Z, 4);
  alvoClique(0.12, 0.14, 0.1, -0.9, 2.95, 1.5, 5);

  // ---- carro do elevador (anda com a altura vinda do núcleo)
  const carro = new THREE.Group(); cena.add(carro);
  {
    const k = kit();
    for (const s of [-1, 1]) { k.box(1.1, 0.08, 0.05, M.grafite, 0, -0.08, s * 0.53); k.box(0.05, 0.08, 1.1, M.grafite, s * 0.53, -0.08, 0); }
    for (let z = -0.45; z <= 0.451; z += 0.15) { k.cyl(0.03, 1.0, M.rolete, 'x', 0, -0.03, z, 16); }
    for (const s of [-1, 1]) {
      for (const sz of [-1, 1]) { k.box(0.17, 0.5, 0.01, M.amarelo, s * 0.62, -0.1, sz * 0.058); }
      for (const y of [-0.3, 0.1]) for (const sz of [-1, 1]) k.cyl(0.022, 0.03, M.preto, 'z', s * 0.63, y, sz * 0.069, 16);
      k.box(0.05, 0.05, 0.03, M.grafite, s * 0.55, 0.13, 0.075);
    }
    k.box(0.12, 0.004, 0.1, M.reflexivo, 0.5, 0.003, 0.5); k.box(0.12, 0.002, 0.1, M.amarelo, 0.5, 0.0005, 0.5);
    k.rbox(0.03, 0.05, 0.04, 0.004, M.grafite, -0.56, 0.06, -0.4); k.box(0.02, 0.05, 0.04, M.reflexivo, 0.56, 0.06, -0.4);   // presença de pallet (I4)
    k.box(0.02, 0.04, 0.02, M.preto, 0.6, -0.04, 0.065);                                                                    // came dos fins de curso
    k.fechar(carro);
    alvoClique(1.2, 0.2, 1.2, 0, -0.05, 0, 4, carro);
  }

  // ================================================================== C2: TRANSPORTADOR DE PALLETS (saída)
  {
    for (const s of [-1, 1]) { const x = -1.4 + s * 0.52; K.box(0.006, 0.12, 3.15, M.grafite, x, 0.1, 3.17); K.box(0.05, 0.006, 3.15, M.grafite, x + s * 0.022, 0.157, 3.17); K.box(0.05, 0.006, 3.15, M.grafite, x + s * 0.022, 0.043, 3.17); for (let z = 1.7; z < 4.75; z += 0.75) { K.box(0.06, 0.04, 0.06, M.grafite, x, 0.02, z); } }
    const n = Math.floor((4.68 - 1.65) / 0.15) + 1;
    rolosC2 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 18).rotateZ(PI / 2), M.rolete, n); rolosC2.castShadow = rolosC2.receiveShadow = true;
    rolosC2.userData = { zs: Array.from({ length: n }, (_, i) => 1.65 + i * 0.15), y: 0.12, ang: 0 }; cena.add(rolosC2);
    K.box(1.1, 0.25, 0.04, M.amarelo, -1.4, 0.2, 4.72); K.box(1.0, 0.18, 0.012, M.borracha, -1.4, 0.21, 4.695);
    K.rbox(0.2, 0.08, 0.035, 0.006, M.preto, -0.86, 0.12, 1.8, 0, PI / 2); const p6 = placa('C2', 0.06, 0.025); p6.rotation.y = PI / 2; p6.position.set(-0.8418, 0.12, 1.76); cena.add(p6);
    const pc2 = placa('C2 · SAÍDA DE PALLETS', 0.36, 0.045); pc2.rotation.y = PI / 2; pc2.position.set(-0.8775, 0.1, 3.2); cena.add(pc2);
    // sensor de fim da saída (I5): barreira com refletor
    K.box(0.04, 0.42, 0.04, M.aluminio, -0.8, 0.21, OUT_Z - 0.1); K.rbox(0.03, 0.05, 0.04, 0.004, M.grafite, -0.8, 0.3, OUT_Z - 0.1); K.box(0.04, 0.42, 0.04, M.aluminio, -2.0, 0.21, OUT_Z - 0.1); K.box(0.004, 0.06, 0.05, M.reflexivo, -1.978, 0.3, OUT_Z - 0.1);
    K.tubo([[-0.8, 0.27, OUT_Z - 0.1], [-0.76, 0.12, OUT_Z - 0.1], [-0.66, 0.02, OUT_Z - 0.4], [-0.66, 0.02, 1.8]], 0.0028, M.cabo);
  }
  const ledC2 = [led(0x30e060), led(0xff3b2f)]; ledC2.forEach((m, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.008), m); o.position.set(-0.8415, 0.14, 1.84 - i * 0.015); cena.add(o); });
  alvoClique(1.15, 0.2, 3.15, -1.4, 0.1, 3.17, 6); alvoClique(0.06, 0.12, 0.24, -0.86, 0.12, 1.8, 6);

  // ================================================================== H1: TORRE SINALEIRA
  const lampadas = {};
  {
    K.box(0.16, 0.012, 0.16, M.galv, -0.2, 0.006, -0.8); K.cyl(0.0125, 1.58, M.aluminio, 'y', -0.2, 0.8, -0.8, 14); K.cyl(0.036, 0.035, M.preto, 'y', -0.2, 1.6, -0.8, 28);
    const lente = (cor, y, nome) => { const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.05, roughness: 0.25, transparent: true, opacity: 0.88 }); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.062, 28), m); o.position.set(-0.2, y, -0.8); cena.add(o);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(0.34, 0.34, 1); glow.position.copy(o.position); cena.add(glow);
      K.cyl(0.0365, 0.004, M.preto, 'y', -0.2, y + 0.033, -0.8, 28); lampadas[nome] = { m, glow }; };
    lente(0x2fd25f, 1.65, 'g'); lente(0xffc21a, 1.716, 'y'); lente(0xff3b30, 1.782, 'r');
    K.cyl(0.035, 0.05, M.preto, 'y', -0.2, 1.84, -0.8, 28); for (let a = 0; a < 8; a++) K.box(0.004, 0.03, 0.012, M.grafite, -0.2 + Math.cos((a * PI) / 4) * 0.035, 1.84, -0.8 + Math.sin((a * PI) / 4) * 0.035, 0, -(a * PI) / 4);
    K.cyl(0.03, 0.01, M.preto, 'y', -0.2, 1.87, -0.8, 28);
    const ph = placa('H1', 0.05, 0.022); ph.position.set(-0.2, 1.45, -0.787); cena.add(ph);
  }
  alvoClique(0.1, 1.9, 0.1, -0.2, 0.95, -0.8, 7);

  // ================================================================== PAINEL DE OPERAÇÃO (botoeira), preso no pé da esteira, de frente para +z
  const botoes = {};
  const pn = { x: -3.0, y: 1.1, z: 0.52 };
  {
    K.box(0.05, 0.05, 0.25, M.galv, -3.2, 1.1, 0.4); K.rbox(0.42, 0.24, 0.12, 0.012, M.cinza7035, pn.x, pn.y, pn.z - 0.06);
    K.box(0.4, 0.22, 0.003, M.grafite, pn.x, pn.y, pn.z + 0.0015);
    const pl = canvasTex(1024, 512, (g, w, h) => {
      g.fillStyle = '#3d4349'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9ecee'; g.font = '700 40px Arial'; g.textAlign = 'center'; g.fillText('PAINEL DE OPERAÇÃO · PALETIZAÇÃO', w / 2, 58);
      g.fillStyle = '#f2c200'; g.beginPath(); g.arc(150, 300, 118, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '700 30px Arial'; g.fillText('EMERGÊNCIA', 150, 470);
      g.fillStyle = '#e9ecee'; g.font = '700 32px Arial'; [['PARTIR', 420], ['PARAR', 620], ['REARMAR', 820]].forEach(([t, x]) => g.fillText(t, x, 440));
      g.fillStyle = '#c8cdd1'; [420, 620, 820].forEach((x) => { g.beginPath(); g.arc(x, 300, 62, 0, 7); g.fill(); });
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), std({ map: pl, roughness: 0.45 })); face.position.set(pn.x, pn.y, pn.z + 0.0035); cena.add(face);
    K.tubo([[pn.x, pn.y - 0.12, pn.z - 0.06], [pn.x + 0.02, pn.y - 0.2, pn.z - 0.1], [pn.x, 0.95, 0.2], [-3.0, 0.94, -0.3], [-2.95, 0.94, -0.48]], 0.004, M.cabo);
  }
  const uX = (px) => pn.x - 0.2 + (px / 1024) * 0.4, uY = (py) => pn.y + 0.1 - (py / 512) * 0.2;
  function botao(nome, cor, px, py) {
    const g = new THREE.Group(); g.position.set(uX(px), uY(py), pn.z + 0.004); cena.add(g);
    const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, emissive: cor, emissiveIntensity: 0 });
    const k = kit(); k.cyl(0.017, 0.008, M.inox, 'z', 0, 0, 0.004, 24); k.fechar(g);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.012, 24).rotateX(PI / 2), m); cap.position.z = 0.012; g.add(cap);
    botoes[nome] = { g, cap, m };
  }
  botao('partir', 0x1f9a44, 420, 300); botao('parar', 0xc9332a, 620, 300); botao('rearmar', 0x2c67a8, 820, 300);
  {
    const g = new THREE.Group(); g.position.set(uX(150), uY(300), pn.z + 0.004); cena.add(g);
    const k = kit(); k.cyl(0.024, 0.02, M.amarelo, 'z', 0, 0, 0.01, 28); k.fechar(g);
    const cog = new THREE.Group(); g.add(cog);
    const m = new THREE.MeshStandardMaterial({ color: 0xd2231a, roughness: 0.35 });
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.03, 28, 14, 0, 2 * PI, 0, PI / 2).rotateX(PI / 2), m); cab.position.z = 0.035; cab.scale.set(1, 1, 0.55); cog.add(cab);
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 20).rotateX(PI / 2), m); haste.position.z = 0.027; cog.add(haste);
    botoes.emergencia = { g, cap: cog, m };
  }
  alvoClique(0.44, 0.26, 0.16, pn.x, pn.y, pn.z - 0.05, 3);
  const alvoPainel = new THREE.Object3D(); alvoPainel.position.set(pn.x, pn.y, pn.z + 0.02); cena.add(alvoPainel);

  // ================================================================== PAINEL ELÉTRICO e leito de cabos até o remoto
  {
    K.rbox(0.8, 2.0, 0.4, 0.01, M.cinza7035, -3.0, 1.1, -4.25); K.box(0.8, 0.1, 0.4, M.grafite, -3.0, 0.05, -4.25); K.box(0.006, 1.8, 0.004, M.grafite, -3.0, 1.12, -4.048);
    for (const x of [-3.12, -2.88]) { K.rbox(0.03, 0.14, 0.03, 0.006, M.preto, x, 1.15, -4.04); }
    const pq = placa('QGC-01 · CLP (CODESYS)', 0.5, 0.06, '#eef0f1'); pq.position.set(-3.0, 1.85, -4.0485); cena.add(pq);
    const av = canvasTex(256, 224, (g, w, h) => { g.fillStyle = '#f2c200'; g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w - 10, h - 10); g.lineTo(10, h - 10); g.closePath(); g.fill(); g.lineWidth = 14; g.strokeStyle = '#111'; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(140, 70); g.lineTo(100, 140); g.lineTo(130, 140); g.lineTo(112, 190); g.lineTo(160, 120); g.lineTo(130, 120); g.closePath(); g.fill(); });
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.105), std({ map: av, transparent: true, alphaTest: 0.5 })); tri.position.set(-3.0, 1.6, -4.0485); cena.add(tri);
    for (let z = -4.2; z <= -0.79; z += 0.3) K.box(0.3, 0.012, 0.025, M.galv, -3.0, 2.58, z);
    for (const s of [-1, 1]) K.box(0.004, 0.06, 3.45, M.galv, -3.0 + s * 0.15, 2.6, -2.5);
    K.box(0.06, 2.6, 0.06, M.grafite, -3.0, 1.3, -2.55); K.box(0.16, 0.012, 0.16, M.galv, -3.0, 0.006, -2.55); K.box(0.3, 0.04, 0.04, M.grafite, -3.0, 2.555, -2.55);
    K.box(0.3, 0.5, 0.06, M.galv, -3.0, 2.35, -4.1); K.tubo([[-3.04, 2.0, -4.2], [-3.04, 2.3, -4.1], [-3.04, 2.6, -3.8], [-3.0, 2.6, -1.0], [-3.0, 2.58, -0.8]], 0.0035, M.caboEth); K.tubo([[-2.96, 2.0, -4.2], [-2.96, 2.3, -4.1], [-2.96, 2.61, -3.8], [-2.99, 2.61, -1.0], [-2.99, 2.58, -0.83]], 0.0055, M.caboCinza);
  }

  K.fechar(cena); KT.fechar(grupoTeto, false); KS.fechar(cena, false);

  // ================================================================== CABOS IO-LINK DAS 8 PORTAS (um material por porta, para o modo "Sinais IO-Link")
  const ROTA = {
    0: [[-2.86, 0.98, -0.6], [-2.9, 0.935, -0.5], [-5.95, 0.935, -0.5], [-6.0, 1.05, -0.2], [-6.0, 1.15, 0.25], [-6.0, 1.26, 0.345]],
    1: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.5], [-1.2, 0.935, -0.5], [-1.04, 1.0, -0.5]],
    2: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.49], [-1.17, 0.935, -0.49], [-1.0, 0.9, -0.9], [-0.97, 1.12, -1.6], [-0.97, 1.24, -1.68]],
    3: [[-2.93, 1.33, -0.68], [-2.94, 1.4, -0.85], [-2.96, 1.36, -0.92]],
    4: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.51], [-1.2, 0.935, -0.51], [-1.14, 0.5, -0.45], [-1.1, 0.025, -0.37], [-0.7, 0.025, -0.36], [-0.66, 0.025, -0.25], [-0.66, 0.025, 0.85], [-0.69, 0.3, 0.95], [-0.7, 1.5, 0.95], [-0.66, 1.585, 0.96]],
    5: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.52], [-1.2, 0.935, -0.52], [-1.145, 0.5, -0.46], [-1.1, 0.025, -0.36], [-0.7, 0.025, -0.355], [-0.665, 0.025, -0.25], [-0.665, 0.025, 0.86], [-0.74, 0.1, 0.935], [-0.75, 2.6, 0.94], [-0.78, 3.02, 0.98], [-0.88, 3.048, 1.3], [-0.88, 3.05, 1.48]],
    6: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.53], [-1.2, 0.935, -0.53], [-1.15, 0.5, -0.47], [-1.1, 0.025, -0.35], [-0.7, 0.025, -0.35], [-0.67, 0.025, -0.25], [-0.67, 0.025, 1.6], [-0.75, 0.04, 1.75], [-0.84, 0.1, 1.79]],
    7: [[-2.86, 0.98, -0.6], [-2.8, 0.935, -0.54], [-1.2, 0.935, -0.54], [-1.155, 0.5, -0.48], [-1.1, 0.025, -0.38], [-0.4, 0.025, -0.37], [-0.3, 0.03, -0.62], [-0.225, 0.1, -0.79], [-0.225, 1.55, -0.79]],
  };
  const cabos = [], texCabo = [];
  for (let i = 0; i < 8; i++) {
    const p = portaPos[i], c = i < 4 ? -1 : 1;
    const pts = [[p.x + 0.06, p.y - 0.005, p.z], [p.x + 0.075, p.y - 0.05, p.z + c * 0.005]];
    for (const q of ROTA[i]) pts.push(q);
    if (i === 3) pts.splice(0, 2, [p.x + 0.06, p.y + 0.005, p.z], [p.x + 0.075, p.y + 0.04, p.z - 0.01]);
    const curva = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.3);
    const t = texFluxo.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(2, curva.getLength() / 0.22), 1); texCabo.push(t);
    const mat = std({ color: 0x2b2e31, roughness: 0.6, emissiveMap: t, emissive: 0x000000, emissiveIntensity: 0 });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curva, Math.max(20, Math.round(curva.getLength() / 0.03)), 0.0034, 6, false), mat); mesh.castShadow = true; cena.add(mesh);
    cabos.push({ mesh, mat });
    // conector M12 (porca de latão e corpo preto) e o primeiro trecho do cabo: andam juntos quando o cabo é tirado da porta
    const g = new THREE.Group(); g.position.copy(p); cena.add(g); const k = kit();
    k.cyl(0.009, 0.014, M.latao, 'x', 0.009, 0, 0, 16); k.cyl(0.0075, 0.03, M.preto, 'x', 0.03, 0, 0, 14); k.cyl(0.005, 0.016, M.preto, 'x', 0.052, 0, 0, 10, 0.0068);
    k.fechar(g); plugues.push(g); g.userData.base = p.clone();
  }

  // ================================================================== OBJETOS DINÂMICOS: caixas, pallets, lasers
  const caixas = new Map(), pallets = new Map(), geoCaixa = new Map();
  const geoPallet = (() => { const k = kit(); const g = new THREE.Group(); palletGeo(k, 0, 0, 0); k.fechar(g); return g; })();
  function novaCaixa(h) {
    const key = Math.round(h * 1000); if (!geoCaixa.has(key)) geoCaixa.set(key, new RoundedBoxGeometry(0.4, h, 0.4, 2, 0.006));
    const m = new THREE.Mesh(geoCaixa.get(key), papelao); m.castShadow = m.receiveShadow = true; cena.add(m); return m;
  }
  const feixe = (cor) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 6), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: cor, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.set(0.03, 0.03, 1); cena.add(m, s); return { m, s }; };
  const laser1 = feixe(0xff2a2a), laser2 = feixe(0xff2a2a);

  // ================================================================== ESTADO, SUAVIZAÇÃO E DESENHO
  let S = null, opSinais = false, pausado = false, esp = null, espVolta = null, anim = null;
  const alvo = { platY: GEO.TOP, p: 0 }, vis = { platY: GEO.TOP, p: 0, plateZ: -0.22 };
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), eixoZ = new THREE.Vector3(0, 0, 1), eixoX = new THREE.Vector3(1, 0, 0), um = new THREE.Vector3(1, 1, 1);
  const bit = (a, i) => !!(a && (a[i >> 3] >> (i & 7)) & 1);
  const u16 = (a, o) => (a ? (a[o] << 8) | a[o + 1] : 0);

  function atualizar(s) {
    S = s; const w = s.world;
    alvo.platY = w.platY; alvo.p = w.p;
    if (w.p > 0.001 && emp.pAnt <= 0.001) emp.tz = (w.count % 4) < 2 ? 1.2 : 0.8;
    emp.pAnt = w.p;
    // caixas: as novas que saem da fechadora entram deslizando de dentro dela
    const vistas = new Set();
    for (const it of w.boxes) {
      let c = caixas.get(it[0]);
      if (!c) { c = { m: novaCaixa(it[4]), pos: new THREE.Vector3(it[1], it[2], it[3]), rot: it[6] || 0 }; if (it[1] < -5.9 && Math.abs(it[3]) < 0.01) c.pos.x = -6.75; caixas.set(it[0], c); }
      c.alvo = [it[1], it[2], it[3], it[6] || 0]; c.ruim = !!it[5]; vistas.add(it[0]);
    }
    for (const [id, c] of caixas) if (!vistas.has(id)) { cena.remove(c.m); caixas.delete(id); }
    const vp = new Set();
    for (const it of w.pallets) { let p = pallets.get(it[0]); if (!p) { const g = geoPallet.clone(); cena.add(g); p = { g, pos: new THREE.Vector3(it[1], it[2], it[3]) }; pallets.set(it[0], p); } p.alvo = [it[1], it[2], it[3]]; vp.add(it[0]); }
    for (const [id, p] of pallets) if (!vp.has(id)) { cena.remove(p.g); pallets.delete(id); }
  }

  /** LEDs das portas: as mesmas regras da tela 2D */
  function ledsPorta(st) {
    const c = { OPERATE: 'g', STARTUP: 'gb', PREOPERATE: 'gb', SEM_DEVICE: 'gb', ERRO_VALIDACAO: 'g', CURTO: '', DESATIVADA: '' }[st.state] || '';
    const e = st.state === 'CURTO' ? 'r' : st.state === 'ERRO_VALIDACAO' ? 'rb' : st.conn && st.status ? 'r' : '';
    return { c, e };
  }
  const COR_SINAL = { OPERATE: 0x37e06a, STARTUP: 0xffc21a, PREOPERATE: 0xffc21a, ERRO_VALIDACAO: 0xff3b30, SEM_DEVICE: 0xff3b30, CURTO: 0xff3b30, DESATIVADA: 0x000000 };
  const ENTRA = [true, true, true, true, true, true, true, false];     // o brilho corre para o TBEN (dados de entrada) ou para o device (só saída)

  function atualizaVisual(dt, t) {
    const k = 1 - Math.exp(-dt * 14), pisca = t % 1 < 0.5;
    vis.platY += (alvo.platY - vis.platY) * k; const dy = vis.platY - (vis.platYAnt ?? vis.platY); vis.platYAnt = vis.platY;
    vis.p += (alvo.p - vis.p) * k;
    carro.position.set(END_X, vis.platY, PLAT_Z);
    // corrente e eixo do topo acompanham o carro
    eixoTopo.rotation.x -= dy / 0.075; texCorrente.offset.y += dy * 2.0;
    for (const m of correnteMov) { const yb = vis.platY + 0.15, L = Math.max(0.02, 2.8 - yb); m.scale.y = L; m.position.y = yb + L / 2; }
    // empurrador: a placa acompanha a traseira da caixa empurrada
    const e = vis.p * vis.p * (3 - 2 * vis.p); vis.plateZ = emp.tz * e - 0.22;
    grupoPlaca.position.set(END_X, emp.y, vis.plateZ); const L = Math.max(0.02, vis.plateZ - 0.036 - emp.capZ); grupoRod.scale.set(1, L, 1);
    for (const c of caixas.values()) { if (!c.alvo) continue; const kk = c.pos.distanceTo(tmpV.set(c.alvo[0], c.alvo[1], c.alvo[2])) > 1.5 ? 1 : 1 - Math.exp(-dt * (c.pos.x < -5.9 ? 5 : 16)); c.pos.lerp(tmpV, kk); c.rot += (c.alvo[3] - c.rot) * kk; c.m.position.copy(c.pos); c.m.rotation.x = c.rot; c.m.material = c.ruim ? papelaoRuim : papelao; }
    for (const p of pallets.values()) { if (!p.alvo) continue; p.pos.lerp(tmpV.set(p.alvo[0], p.alvo[1], p.alvo[2]), k); p.g.position.copy(p.pos); }
    if (!S) return;
    const w = S.world, IN = S.io.IN, OUT = S.io.OUT;
    // rolos: a velocidade vem do controlador de rolos (dados de processo da porta)
    const v1 = (IN[0] && bit(IN[0], 0) ? IN[0][1] / 100 : 0) * 0.5 * (bit(OUT[0], 1) ? -1 : 1), v2 = (IN[6] && bit(IN[6], 0) ? IN[6][1] / 100 : 0) * 0.4 * (bit(OUT[6], 1) ? -1 : 1);
    rolosC1.userData.ang -= (v1 / 0.025) * dt; rolosC2.userData.ang += (v2 / 0.03) * dt;
    { const u = rolosC1.userData; tmpQ.setFromAxisAngle(eixoZ, u.ang); u.xs.forEach((x, i) => { rolosC1.setMatrixAt(i, tmpM.compose(tmpV.set(x, u.y, 0), tmpQ, um)); }); rolosC1.instanceMatrix.needsUpdate = true; }
    { const u = rolosC2.userData; tmpQ.setFromAxisAngle(eixoX, u.ang); u.zs.forEach((z, i) => { rolosC2.setMatrixAt(i, tmpM.compose(tmpV.set(-1.4, u.y, z), tmpQ, um)); }); rolosC2.instanceMatrix.needsUpdate = true; }
    // lasers
    laser1.m.visible = laser1.s.visible = !!w.laser1; if (w.laser1) { const y0 = 2.2, y1 = 2.2 - w.dist1 / 1000; laser1.m.position.set(B1X, (y0 + y1) / 2, 0); laser1.m.scale.y = y0 - y1; laser1.s.position.set(B1X, y1 + 0.002, 0); }
    laser2.m.visible = laser2.s.visible = !!w.laser2; if (w.laser2) { const y0 = 2.9, y1 = vis.platY + 0.006; laser2.m.position.set(-0.9, (y0 + y1) / 2, 1.5); laser2.m.scale.y = y0 - y1; laser2.s.position.set(-0.9, y1 + 0.002, 1.5); }
    // torre
    for (const [nome, b] of [['g', 1], ['y', 2], ['r', 4]]) { const l = lampadas[nome], on = !!(w.lamps & b); l.m.emissiveIntensity = on ? 3.2 : 0.05; l.glow.material.opacity = on ? 0.55 : 0; }
    // TBEN: LEDs por porta, PWR, BUS e ERR
    let algumErro = false;
    S.ports.forEach((st, i) => {
      const { c, e: er } = ledsPorta(st); acende(ledTb.c[i], c === 'g' || (c === 'gb' && pisca)); acende(ledTb.e[i], er === 'r' || (er === 'rb' && pisca));
      if (er || (st.state !== 'OPERATE' && st.state !== 'DESATIVADA')) algumErro = true;
      // conector: dentro da porta, ou tirado e pendurado no cabo
      const g = plugues[i], fora = !!st.disc, alvoX = fora ? 0.05 : 0, alvoR = fora ? -1.1 : 0;
      g.position.x += (g.userData.base.x + alvoX - g.position.x) * k; g.position.y += (g.userData.base.y - (fora ? 0.03 : 0) - g.position.y) * k; g.rotation.z += (alvoR - g.rotation.z) * k;
      // modo "Sinais IO-Link": o cabo acende na cor do estado da porta e o brilho corre
      const cm = cabos[i].mat, cor = COR_SINAL[st.state] ?? 0;
      if (opSinais && cor) { cm.emissive.setHex(cor); cm.emissiveIntensity = st.state === 'OPERATE' ? 1.6 : pisca ? 1.8 : 0.2; texCabo[i].offset.x += (ENTRA[i] ? 1 : -1) * dt * (st.state === 'OPERATE' ? 2.2 : 0.4); } else cm.emissiveIntensity = 0;
    });
    acende(ledTb.pwr, true); acende(ledTb.err, algumErro);
    const pn2 = S.pn; acende(ledTb.bus, !!(pn2 && (pn2.ar || pisca)) && !!(pn2 && pn2.ipc !== false));
    // hub K1: uma luz por entrada
    ledK1.forEach((m, i) => acende(m, bit(IN[3], i)));
    // devices
    acende(ledC1[0], bit(IN[0], 0)); acende(ledC1[1], bit(IN[0], 1)); acende(ledC2[0], bit(IN[6], 0)); acende(ledC2[1], bit(IN[6], 1));
    acende(ledB1[0], S.ports[1].state === 'OPERATE' && !S.ports[1].fx); acende(ledB1[1], bit(IN[1], 17)); acende(ledB2[0], S.ports[5].state === 'OPERATE' && !S.ports[5].fx); acende(ledB2[1], bit(IN[5], 17));
    acende(ledY1[0], bit(OUT[2], 0)); acende(ledY1[1], bit(OUT[2], 1));
    const st4 = IN[4] || [], pronto = bit(st4, 0), movendo = bit(st4, 1), falha = bit(st4, 2), vel = u16(st4, 2);
    acende(ledM1[0], pronto); acende(ledM1[1], movendo); acende(ledM1[2], falha && pisca);
    visorM1.userData.desenhar(S.ports[4].state !== 'OPERATE' ? ['----', 'sem IO-Link'] : falha ? [`F${String(st4[1] || 21).padStart(2, '0')}`, 'FALHA'] : [`${vel} mm/s`, movendo ? (bit(OUT[4], 1) ? 'SUBINDO' : 'DESCENDO') : pronto ? 'PRONTO' : 'PARADO'], falha ? '#ff8a7a' : '#7dff9e');
    // painel de operação e fechadora
    const pb = S.pb || {};
    for (const n of ['partir', 'parar', 'rearmar']) { const b = botoes[n], on = !!pb[{ partir: 'start', parar: 'stop', rearmar: 'reset' }[n]]; b.cap.position.z += ((on ? 0.006 : 0.012) - b.cap.position.z) * Math.min(1, dt * 30); b.m.emissiveIntensity = on ? 0.35 : 0; }
    { const b = botoes.emergencia; b.cap.position.z += ((S.estop ? -0.008 : 0) - b.cap.position.z) * Math.min(1, dt * 20); }
    fechSel.rotation.z += ((S.feed ? -PI / 4 : PI / 4) - fechSel.rotation.z) * Math.min(1, dt * 12); acende(ledFech, !!S.feed);
  }

  // ------------------------------------------------------------------ cliques (só na tela do PC)
  if (!vr) {
    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let ab = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { ab = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!ab || Math.hypot(e.clientX - ab[0], e.clientY - ab[1]) > 5) return;
      const r = renderer.domElement.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(clicaveis, false)[0]; if (hit && api.aoClicar) api.aoClicar(hit.object.userData.port);
    });
    ['pointerdown', 'wheel'].forEach((ev) => renderer.domElement.addEventListener(ev, () => { anim = null; if (api.aoMexer) api.aoMexer(); }, { passive: true }));
  }

  // ------------------------------------------------------------------ vistas prontas (tela do PC)
  const VISTAS = {
    geral: [[3.4, 4.2, 6.6], [-2.2, 1.0, 1.2]], tben: [[-1.95, 1.65, -0.35], [-3.0, 1.2, -0.78]], painel: [[-2.75, 1.65, 1.55], [-3.0, 1.1, 0.5]],
    elevador: [[1.1, 2.3, 3.4], [-1.4, 1.3, 1.1]], fechadora: [[-5.3, 2.3, 2.6], [-6.9, 1.6, 0.2]], alto: [[2.2, 10.5, 6.2], [-2.6, 0.5, 0.6]],
  };
  function vista(nome, imediato) { const v = VISTAS[nome]; if (!v) return; anim = { t: imediato ? 1 : 0, p0: camera.position.clone(), a0: ctl.target.clone(), p1: new THREE.Vector3(...v[0]), a1: new THREE.Vector3(...v[1]) }; if (imediato) { camera.position.copy(anim.p1); ctl.target.copy(anim.a1); ctl.update(); anim = null; } }

  // ------------------------------------------------------------------ laço
  function tamanho() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  if (window.ResizeObserver) new ResizeObserver(tamanho).observe(host); else window.addEventListener('resize', tamanho);
  tamanho();
  let tAnt = performance.now() / 1000;
  function desenharQuadro(dt, t) {
    atualizaVisual(dt, t);
    grupoTeto.visible = !!vr || !!esp || camera.position.y < GALPAO.h - 0.15;
    if (vr) { vr.quadro(dt, t); return; }
    if (esp) { anim = null; const kq = Math.min(1, 14 * dt); camera.position.lerp(esp.p, kq); camera.quaternion.slerp(esp.q, kq); if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } }
    else { if (anim) { anim.t = Math.min(1, anim.t + dt / 0.9); const s = anim.t * anim.t * (3 - 2 * anim.t); camera.position.lerpVectors(anim.p0, anim.p1, s); ctl.target.lerpVectors(anim.a0, anim.a1, s); if (anim.t >= 1) anim = null; } ctl.update(); }
    renderer.render(cena, camera);
  }
  function laco() { requestAnimationFrame(laco); if (pausado) return; const t = performance.now() / 1000, dt = Math.min(0.1, t - tAnt); tAnt = t; desenharQuadro(dt, t); }
  requestAnimationFrame(laco);

  const api2 = {
    canvas: renderer.domElement, camera, controles: ctl,
    atualizar, vista,
    pronto: () => carregou,
    opcao(nome, v) { if (nome === 'sinais') opSinais = !!v; },
    sinais(v) { opSinais = !!v; }, temSinais: () => opSinais,
    parar(on) { pausado = !!on; tAnt = performance.now() / 1000; },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { const t = performance.now() / 1000; desenharQuadro(ms / 1000, t); } },
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: ctl.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; ctl.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      ctl.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    tres: { THREE, cena, renderer, mundo: cena, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },
    /** pontos que a página do óculos usa para a interação */
    alvos: { painel: alvoPainel, botoes, fechadora: alvoFech, tben: alvoTben, portas: plugues },
    estado: () => S,
    GALPAO,
  };
  return api2;
}
