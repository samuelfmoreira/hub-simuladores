// Processo em 3D (three.js local, funciona sem internet): tanque TQ-01 em corte, transmissor LT-01, feixe, pulsos e
// painel do CLP. Tudo é animado pelo estado que vem do servidor (objeto V montado em app.js); aqui não há física.
// Dimensões reais: sensor pelas cotas do desenho dimensional do VEGASON 61 (mm), coluna de comando de 2,0 m com a
// IHM na altura dos olhos (1,62 m) e sinaleiros de 22 mm a 1,33 m. Sem boneco na cena.
// v1.4.0: mais realismo (aço inox com reflexo, piso de concreto, galpão, escada e plataforma no teto, válvulas com volante,
// coluna de comando com porta e fecho) sem mudar a disposição, as câmeras nem as medidas. E o gancho de realidade virtual:
// a página do celular (vr.js) usa ESTA mesma função, com o parâmetro vr.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { criarIndustria } from './industria3d.js';       // flanges ASME B16.5, válvulas, bomba ISO 2858 e suportes com medidas de norma
import { criarMedicao } from '../clpv/medir.js';         // multímetro no próprio instrumento
import { criarMotor } from './motor3d.js';               // motor de indução (desenho do Samuel)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rad = (d) => d * Math.PI / 180;
const fmt = (v, n = 2) => v.toFixed(n).replace('.', ',').replace('-', '−');

export const G = { R: 1.0, yb: 0.30, roof: 3.05, E: 3.0, sx: 0.30, obsD: 1.20, obsEdge: 0.07, zonaMorta: 0.25, feixe: 11 };
const HALF = rad(G.feixe / 2);
const FACE_Y = G.yb + G.E;
const ROOF_Y = G.yb + G.roof;
const SINALEIROS = [
  { tag: 'LALL_01', txt: 'LALL', cor: 0xa82219, luz: 0xff3b2e },
  { tag: 'LAL_01', txt: 'LAL', cor: 0xb07a00, luz: 0xffc21a },
  { tag: 'LAH_01', txt: 'LAH', cor: 0xb07a00, luz: 0xffc21a },
  { tag: 'LAHH_01', txt: 'LAHH', cor: 0xa82219, luz: 0xff3b2e },
  { tag: 'Falha_LT01', txt: 'FALHA', cor: 0x1b4f9c, luz: 0x3d8bff },
];

const CAMS = {
  geral: { p: [4.3, 3.3, 5.7], t: [0.4, 1.8, 0] },
  sensor: { p: [1.2, 3.98, 1.25], t: [0.32, 3.4, 0] },
  feixe: { p: [2.9, 3.15, 4.3], t: [0.3, 2.3, 0] },
  topo: { p: [0.3, 7.9, 0.45], t: [0.3, 1.3, 0] },
  painel: { p: [2.74, 1.6, 1.62], t: [2.35, 1.53, 0.28] },
  medir: { p: [G.sx + 0.05, FACE_Y + 0.52, 0.52], t: [G.sx - 0.01, FACE_Y + 0.175, 0.02] },        // compartimento aberto, com o multímetro apoiado no teto do tanque
  visor: { p: [G.sx, FACE_Y + 0.276 + 0.15, 0.028], t: [G.sx, FACE_Y + 0.276, 0] },       // de cima, a um palmo do módulo do transmissor
};

// vr (só a página do celular): { leve, pixelRatio, quadro(dt, t) }. Com ele não há mouse, rótulos HTML nem detalhe no canto,
// e quem desenha cada quadro (um olho de cada vez) é o vr.js.
export function criarCena({ view, canvas, labelsEl = null, insetEl = null, reduzido = false, aoMudarCamera = () => {}, aoTecla = () => {}, vr = null }) {
  const T3 = {}, labels = [];
  let tween = null, esp = null, espVolta = null, parado = false, comSom = true;   // comSom: feixe, ondas, zona morta e cotas à vista (desligado = como se vê na fábrica)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve) });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  const scene = new THREE.Scene();
  const BG = 0xdfe3df;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 20, 50);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }   // reflexos do aço inox e dos tubos
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 120);
  camera.position.set(...CAMS.geral.p);
  const camInset = new THREE.PerspectiveCamera(30, 1, 0.02, 30);
  camInset.position.set(G.sx + 0.38, FACE_Y + 0.46, 0.60);
  camInset.lookAt(G.sx + 0.012, FACE_Y + 0.118, 0);

  const controls = new OrbitControls(camera, canvas);
  controls.enabled = !vr;
  controls.target.set(...CAMS.geral.t);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 0.1; controls.maxDistance = 18; controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.addEventListener('start', () => { tween = null; aoMudarCamera(null); });
  if (vr && labelsEl) labelsEl.style.display = 'none';

  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9aea6, 0.85));
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.1);
  sun.position.set(5, 9.5, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -3, near: 1, far: 30 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.45); fill.position.set(-6, 4, -3); scene.add(fill);   // luz rebatida das paredes do galpão

  // ---------------------------------------------------------------- ajudantes
  function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
  const I = criarIndustria(THREE), V3 = (x, y, z) => new THREE.Vector3(x, y, z), animar = [];
  const cylG = (r1, r2, h, seg = 32, open = false) => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
  function tube(points, r, mat) { return I.tubo(points.map((p) => V3(...p)), r, mat, { solda: r > 0.025 ? mat : false, lados: r < 0.012 ? 12 : 24 }); }   // curvas de raio longo e cordões de solda
  function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return { c, g: c.getContext('2d'), tex }; }
  function addLabel(cls, text, pos, anchor = 'c') { const el = document.createElement('div'); el.className = 'lb ' + cls; el.textContent = text; if (labelsEl) labelsEl.appendChild(el); const L = { el, pos: new THREE.Vector3(...pos), anchor, show: true, text }; labels.push(L); return L; }
  function setText(L, t) { if (L.text !== t) { L.text = t; L.el.textContent = t; } }
  function makeDim(color) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color });
    const bar = new THREE.Mesh(cylG(0.008, 0.008, 1, 8), mat);
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 12), mat), b = a.clone(); b.rotation.x = Math.PI;
    g.add(bar, a, b);
    g.set = (x, z, y0, y1) => {
      const h = y1 - y0; g.visible = h > 0.03; if (!g.visible) return;
      const s = Math.min(1, h / 0.3);
      bar.scale.y = h; bar.position.set(x, (y0 + y1) / 2, z);
      a.scale.setScalar(s); b.scale.setScalar(s);
      a.position.set(x, y1 - 0.05 * s, z); b.position.set(x, y0 + 0.05 * s, z);
    };
    return g;
  }
  const capGeo = (theta) => new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, theta);

  // ---------------------------------------------------------------- texturas desenhadas aqui (sem arquivo e sem internet)
  let semente = 11; const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  function texDe(w, h, desenha, rep = [1, 1], cor = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; desenha(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
  }
  // concreto polido do piso: placas de 2 m com junta serrada, manchas suaves e grão
  const texPiso = texDe(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c9ccc6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, r); const a = 0.035 + rnd() * 0.05, esc = rnd() < 0.55;
      gr.addColorStop(0, esc ? `rgba(120,124,118,${a})` : `rgba(240,242,236,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const n = (rnd() - 0.5) * 16; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    g.strokeStyle = 'rgba(70,74,70,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);          // junta nas bordas: a textura vale 2 m × 2 m
  }, [20, 20]);
  // aço inox escovado: riscos finos no sentido da chapa
  const texEscovado = (vertical) => texDe(256, 256, (g, w, h) => {
    g.fillStyle = '#b8bec2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 150 + rnd() * 90; g.strokeStyle = `rgba(${v},${v + 3},${v + 6},${0.08 + rnd() * 0.18})`; g.lineWidth = 0.5 + rnd(); const p = rnd() * (vertical ? w : h), l = 30 + rnd() * 200, q = rnd() * (vertical ? h : w);
      g.beginPath(); if (vertical) { g.moveTo(p, q); g.lineTo(p, q + l); } else { g.moveTo(q, p); g.lineTo(q + l, p); } g.stroke(); }
  }, [3, 1], false);

  // ---------------------------------------------------------------- materiais
  const mFloor = new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.78, metalness: 0 });
  const mConcrete = new THREE.MeshStandardMaterial({ color: 0xa9ada6, roughness: 0.92, map: texDe(256, 256, (g, w, h) => { g.fillStyle = '#d0d2cc'; g.fillRect(0, 0, w, h); const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const n = (rnd() - 0.5) * 40; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0); }, [4, 1]) });
  const escovado = texEscovado(false);
  const mSteel = new THREE.MeshStandardMaterial({ color: 0xe9edef, metalness: 0.62, roughness: 0.38, roughnessMap: escovado, envMapIntensity: 1.35, side: THREE.DoubleSide });   // costado em aço inox AISI 304 escovado
  const mSteelDark = new THREE.MeshStandardMaterial({ color: 0x9aa4ab, metalness: 0.7, roughness: 0.4 });
  const mPipe = new THREE.MeshStandardMaterial({ color: 0xd9dee1, metalness: 0.85, roughness: 0.26, envMapIntensity: 1.1 });         // tubulação de inox
  const mGlass = new THREE.MeshStandardMaterial({ color: 0xa8cadb, transparent: true, opacity: 0.1, roughness: 0.22, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.7 });
  const mRoof = new THREE.MeshStandardMaterial({ color: 0xb9cbd6, transparent: true, opacity: 0.2, roughness: 0.25, depthWrite: false, envMapIntensity: 0.7 });
  const mLiquid = new THREE.MeshStandardMaterial({ color: 0x1f6fb8, transparent: true, opacity: 0.72, roughness: 0.08, metalness: 0.05, envMapIntensity: 0.8 });
  const mSurf = new THREE.MeshStandardMaterial({ color: 0x3f8fd6, transparent: true, opacity: 0.9, roughness: 0.14, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  const mBody = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.48, envMapIntensity: 0.6 });            // transdutor e conexão em PVDF
  const mHouse = new THREE.MeshPhysicalMaterial({ color: 0xf2bf00, metalness: 0, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.8 }), mLid = mHouse, mPreto = new THREE.MeshStandardMaterial({ color: 0x191b1d, roughness: 0.5, envMapIntensity: 0.8 });            // invólucro plástico amarelo da linha plics e as partes pretas (fotos do produto)
  const mCabinet = new THREE.MeshStandardMaterial({ color: 0xd6d8d0, roughness: 0.42, metalness: 0.15, envMapIntensity: 0.6 });   // chapa pintada RAL 7035
  const mFundido = I.tinta(0x6f7a80, { metalness: 0.3 });
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.55 });
  const mRed = new THREE.MeshStandardMaterial({ color: 0xc0261c, roughness: 0.42, metalness: 0.1 });                  // volantes das válvulas
  const mGalv = new THREE.MeshStandardMaterial({ color: 0xaeb5b9, metalness: 0.65, roughness: 0.42 });              // guarda-corpo e escada em aço galvanizado (o nome ficou)
  const mGrating = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.5,             // piso de grade: barras claras sobre o vão escuro (sem transparência, que tremia de longe)
    map: texDe(128, 128, (g, w, h) => { g.fillStyle = '#4a5054'; g.fillRect(0, 0, w, h); g.fillStyle = '#a3abaf'; for (let i = 0; i < 8; i++) { g.fillRect(i * 16, 0, 5, h); g.fillRect(0, i * 32, w, 3); } }, [6, 12], true) });
  const TX = 0xe0650a, RX = 0x0a8794, BAD = 0xc5271d;

  // ---------------------------------------------------------------- piso e base
  const floor = mesh(new THREE.CircleGeometry(40, 72), mFloor); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; scene.add(floor);
  const mark = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.8, 96), new THREE.MeshStandardMaterial({ color: 0xe8b40c, roughness: 0.6 }));   // faixa de demarcação pintada no piso
  mark.rotation.x = -Math.PI / 2; mark.position.y = 0.004; mark.receiveShadow = true; scene.add(mark);
  scene.add(mesh(cylG(1.28, 1.3, G.yb - 0.02, 64), mConcrete, 0, (G.yb - 0.02) / 2, 0));
  { const ch = mesh(cylG(1.3, 1.3, 0.012, 64), new THREE.MeshStandardMaterial({ color: 0x9a9e98, roughness: 0.95 }), 0, G.yb - 0.026, 0); scene.add(ch); }   // chanfro da base
  for (let i = 0; i < 8; i++) {                       // chumbadores do fundo do tanque (cadeiras de ancoragem)
    const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.cos(a) * 1.11, z = Math.sin(a) * 1.11;
    const c = mesh(new THREE.BoxGeometry(0.06, 0.08, 0.05), mSteelDark, x, G.yb + 0.04, z); c.rotation.y = -a; scene.add(c);
    scene.add(mesh(cylG(0.009, 0.009, 0.05, 10), mSteelDark, Math.cos(a) * 1.15, G.yb + 0.025, Math.sin(a) * 1.15));
    scene.add(mesh(cylG(0.016, 0.016, 0.012, 6), mSteelDark, Math.cos(a) * 1.15, G.yb + 0.006, Math.sin(a) * 1.15));
  }

  // ---------------------------------------------------------------- galpão: paredes, cobertura e luminárias, só quando a câmera está dentro dele
  // (de óculos e no espelho a pessoa está sempre dentro; na vista de cima da tela do PC ele some e o tanque continua à vista)
  const GALPAO = { x0: -9, x1: 10, z0: -8, z1: 11, y1: 7.2 };
  T3.galpao = new THREE.Group(); scene.add(T3.galpao);
  { const W = GALPAO.x1 - GALPAO.x0, D = GALPAO.z1 - GALPAO.z0, H = 6.4, cx = (GALPAO.x0 + GALPAO.x1) / 2, cz = (GALPAO.z0 + GALPAO.z1) / 2;
    const telha = (larg) => texDe(512, 256, (g, w, h) => { g.fillStyle = '#e3e6e2'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#c9cdc9'); gr.addColorStop(0.3, '#f0f2ef'); gr.addColorStop(0.55, '#d6dad6'); gr.addColorStop(1, '#c4c8c4'); g.fillStyle = gr; g.fillRect(x, 0, 32, h); } }, [larg / 4, 1]);
    const bloco = (larg) => texDe(512, 256, (g, w, h) => { g.fillStyle = '#b9bdb7'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,94,90,.45)'; g.lineWidth = 3; for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? 64 : 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }, [larg / 2, 0.6]);
    const parede = (larg, x, z, ry) => {
      const mT = new THREE.MeshStandardMaterial({ map: telha(larg), roughness: 0.55, metalness: 0.25, envMapIntensity: 0.5 });
      const mB = new THREE.MeshStandardMaterial({ map: bloco(larg), roughness: 0.9 });
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(larg, 1.2), mB); b.position.y = 0.6; g.add(b);                 // mureta de blocos
      const t = new THREE.Mesh(new THREE.PlaneGeometry(larg, H - 1.2), mT); t.position.y = 1.2 + (H - 1.2) / 2; g.add(t);   // fechamento em telha metálica
      const jan = new THREE.Mesh(new THREE.PlaneGeometry(larg - 1, 0.7), new THREE.MeshBasicMaterial({ color: 0xf3f8fb, toneMapped: false })); jan.position.set(0, H - 1.0, 0.01); g.add(jan);   // faixa de telha translúcida
      for (let k = -larg / 2 + 0.5; k <= larg / 2 - 0.4; k += 5) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, 0.25), new THREE.MeshStandardMaterial({ color: 0x8a9398, roughness: 0.6, metalness: 0.3 })); p.position.set(k, H / 2, 0.13); g.add(p); }   // pilares
      T3.galpao.add(g);
    };
    parede(W, cx, GALPAO.z0, 0); parede(W, cx, GALPAO.z1, Math.PI); parede(D, GALPAO.x0, cz, Math.PI / 2); parede(D, GALPAO.x1, cz, -Math.PI / 2);
    const cob = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: telha(W), roughness: 0.8, metalness: 0, emissive: 0x4a4e4b, side: THREE.DoubleSide }));   // por baixo, a manta da cobertura clara, iluminada pelas luminárias
    cob.rotation.x = Math.PI / 2; cob.position.set(cx, H + 0.35, cz); T3.galpao.add(cob);
    const mTr = new THREE.MeshStandardMaterial({ color: 0x8d979d, roughness: 0.55, metalness: 0.3, emissive: 0x23272a });
    for (let z = GALPAO.z0 + 0.5; z < GALPAO.z1; z += 5) {                // tesouras da cobertura (banzo inferior, superior e montantes)
      const tr = new THREE.Group(); tr.position.set(cx, H, z);
      tr.add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.1), mTr));
      const sup = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, 0.1), mTr); sup.position.y = 0.3; tr.add(sup);
      for (let x = -W / 2; x <= W / 2; x += 1.9) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), mTr); m.position.set(x, 0.15, 0); tr.add(m); }
      T3.galpao.add(tr);
    }
    for (let x = GALPAO.x0 + 1; x < GALPAO.x1; x += 2.4) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, D), mTr); t.position.set(x, H + 0.32, cz); T3.galpao.add(t); }   // terças
    const mLum = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    for (const [x, z] of [[-4, -3], [3.5, -3], [-4, 4], [3.5, 4], [-0.2, 0.5]]) {       // luminárias industriais (campânula) penduradas na tesoura
      const l = new THREE.Group(); l.position.set(x, H - 0.75, z);
      { const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), mTr); cabo.position.y = 0.375; l.add(cabo); }
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.26, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x9ba4aa, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide })); l.add(c);
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), mLum); d.rotation.x = Math.PI / 2; d.position.y = -0.1; l.add(d);
      T3.galpao.add(l);
    }
    T3.galpao.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  }

  // ---------------------------------------------------------------- tanque em corte: costado atrás, visor na frente
  const Rw = G.R + 0.012, Hs = G.roof, yMid = G.yb + Hs / 2;
  { const sh = mesh(new THREE.CylinderGeometry(Rw, Rw, Hs, 72, 1, true, rad(85), rad(190)), mSteel, 0, yMid, 0); sh.receiveShadow = false; scene.add(sh); }
  const glass = mesh(new THREE.CylinderGeometry(Rw, Rw, Hs, 72, 1, true, rad(-85), rad(170)), mGlass, 0, yMid, 0, false); glass.renderOrder = 6; scene.add(glass);
  scene.add(mesh(cylG(Rw + 0.02, Rw + 0.02, 0.02, 72), mSteelDark, 0, G.yb - 0.01, 0));
  for (const y of [G.yb + 0.012, ROOF_Y]) { const t = mesh(new THREE.TorusGeometry(Rw + 0.006, 0.016, 10, 96), mSteelDark, 0, y, 0); t.rotation.x = Math.PI / 2; scene.add(t); }
  for (const a of [-85, 85]) scene.add(mesh(cylG(0.016, 0.016, Hs, 10), mSteelDark, Rw * Math.sin(rad(a)), yMid, Rw * Math.cos(rad(a))));
  const roof = mesh(cylG(Rw + 0.01, Rw + 0.01, 0.006, 72), mRoof, 0, ROOF_Y + 0.003, 0, false); roof.renderOrder = 7; scene.add(roof);
  { const R = Rw + 0.01, zc = 0.075, a0 = Math.asin(zc / R), sh = new THREE.Shape(), fu = new THREE.Path(); sh.absarc(0, 0, R, -a0, Math.PI + a0); sh.closePath(); fu.absarc(G.sx, 0, 0.024, 0, Math.PI * 2, true); sh.holes.push(fu);          // teto em corte: chapa de aço atrás, com o furo da luva
    const q = new THREE.ExtrudeGeometry(sh, { depth: 0.0056, bevelEnabled: false, curveSegments: 72 }); q.rotateX(-Math.PI / 2); T3.tetoChapa = mesh(q, mSteel, 0, ROOF_Y + 0.0004, 0); scene.add(T3.tetoChapa); }
  for (let i = 0; i <= 6; i++) scene.add(mesh(new THREE.BoxGeometry(0.07, 0.006, 0.006), mBlack, Rw * Math.sin(rad(-83)) + 0.03, G.yb + i * 0.5, Rw * Math.cos(rad(-83)) + 0.012, false));
  // cordões de solda do costado: anéis entre as chapas (a cada 1 m) e as costuras verticais, só na parte de aço
  const mSolda = new THREE.MeshStandardMaterial({ color: 0xc9ced1, metalness: 0.6, roughness: 0.55 });
  for (const y of [G.yb + 1.0, G.yb + 2.0]) { const o = new THREE.Group(); o.position.y = y; o.rotation.y = rad(185); const t = mesh(new THREE.TorusGeometry(Rw + 0.002, 0.0035, 6, 80, rad(190)), mSolda, 0, 0, 0, false); t.rotation.x = Math.PI / 2; o.add(t); scene.add(o); }   // arco de 190° atrás, como o costado
  for (const [a, y0, y1] of [[150, 0, 1], [215, 1, 2], [125, 2, Hs]]) scene.add(mesh(cylG(0.0035, 0.0035, y1 - y0, 6), mSolda, (Rw + 0.002) * Math.sin(rad(a)), G.yb + (y0 + y1) / 2, (Rw + 0.002) * Math.cos(rad(a)), false));
  // boca de visita e respiro no teto (atrás, longe do feixe), plataforma de grade com guarda-corpo e escada com gaiola até o transmissor
  { const bv = mesh(cylG(0.25, 0.25, 0.12, 40), mSteel, -0.35, ROOF_Y + 0.06, -0.58); scene.add(bv); scene.add(mesh(cylG(0.29, 0.29, 0.022, 40), mSteelDark, -0.35, ROOF_Y + 0.131, -0.58));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; scene.add(mesh(cylG(0.009, 0.009, 0.03, 6), mSteelDark, -0.35 + 0.27 * Math.cos(a), ROOF_Y + 0.15, -0.58 + 0.27 * Math.sin(a), false)); }
    scene.add(tube([[-0.75, ROOF_Y, 0.45], [-0.75, ROOF_Y + 0.32, 0.45], [-0.75, ROOF_Y + 0.42, 0.53], [-0.75, ROOF_Y + 0.34, 0.6]], 0.032, mPipe)); }   // respiro em pescoço de ganso
  const PLAT = { x0: 0.02, x1: 0.62, z0: -1.2, z1: -0.16 };                   // plataforma: do topo da escada até o lado do transmissor (em balanço sobre a borda)
  { const y = ROOF_Y + 0.035, w = PLAT.x1 - PLAT.x0, d = PLAT.z1 - PLAT.z0, cx = (PLAT.x0 + PLAT.x1) / 2, cz = (PLAT.z0 + PLAT.z1) / 2;
    const gr = mesh(new THREE.BoxGeometry(w, 0.03, d), mGrating, cx, y, cz); gr.material.map.repeat.set(w * 6, d * 6); scene.add(gr);
    for (const x of [PLAT.x0, PLAT.x1]) scene.add(mesh(new THREE.BoxGeometry(0.008, 0.1, d), mGalv, x, y + 0.035, cz));                      // rodapé
    for (const [x, z] of [[PLAT.x0, PLAT.z0], [PLAT.x0, PLAT.z1], [PLAT.x1, PLAT.z0], [PLAT.x1, PLAT.z1]]) scene.add(mesh(cylG(0.02, 0.02, 1.1, 12), mGalv, x, y + 0.55, z));
    for (const x of [PLAT.x0, PLAT.x1]) for (const h of [0.55, 1.1]) scene.add(tube([[x, y + h, PLAT.z0], [x, y + h, PLAT.z1]], 0.019, mGalv));   // corrimão e travessa intermediária
    for (const z of [-0.9, PLAT.z1]) for (const x of [PLAT.x0, PLAT.x1]) scene.add(mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), mSteelDark, x, ROOF_Y + 0.012, z));   // apoios soldados no teto
    for (const x of [PLAT.x0 + 0.03, PLAT.x1 - 0.03]) scene.add(tube([[x, ROOF_Y + 0.02, PLAT.z0 + 0.02], [x, ROOF_Y - 0.32, -0.975]], 0.012, mSteelDark));   // mão-francesa do balanço até o costado
    scene.add(tube([[PLAT.x0, y + 1.1, PLAT.z1], [PLAT.x1, y + 1.1, PLAT.z1]], 0.019, mGalv));   // corrimão de fechamento junto ao transmissor (acima da cabeça de quem se agacha)
  }
  { const zE = -(Rw + 0.22), xs = [0.12, 0.52], yTopo = ROOF_Y + 1.1;     // escada marinheiro com gaiola, atrás do tanque (fora das vistas da tela do PC)
    for (const x of xs) scene.add(mesh(new THREE.BoxGeometry(0.05, yTopo, 0.012), mGalv, x, yTopo / 2, zE));
    for (let y = 0.3; y < ROOF_Y + 0.05; y += 0.3) { const d = mesh(cylG(0.012, 0.012, xs[1] - xs[0], 10), mGalv, (xs[0] + xs[1]) / 2, y, zE); d.rotation.z = Math.PI / 2; scene.add(d); }   // degraus
    for (const y of [0.6, 1.5, 2.4, ROOF_Y - 0.1]) { scene.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.24), mGalv, xs[0], y, zE + 0.12)); scene.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.24), mGalv, xs[1], y, zE + 0.12)); }   // suportes ao costado
    for (let y = 2.3; y <= yTopo; y += 0.55) { const ar = mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 32, Math.PI), mGalv, (xs[0] + xs[1]) / 2, y, zE); ar.rotation.set(Math.PI / 2, 0, Math.PI); scene.add(ar); }   // gaiola (arcos)
    for (const a of [0.25, 0.5, 0.75]) { const x = (xs[0] + xs[1]) / 2 + Math.cos(Math.PI * a) * 0.36, z = zE - Math.sin(Math.PI * a) * 0.36; scene.add(mesh(new THREE.BoxGeometry(0.03, yTopo - 2.3, 0.012), mGalv, x, 2.3 + (yTopo - 2.3) / 2, z)); }
  }

  // ---------------------------------------------------------------- líquido e espuma
  const liqGeo = cylG(0.985, 0.985, 1, 64); liqGeo.translate(0, 0.5, 0);
  T3.liquid = mesh(liqGeo, mLiquid, 0, G.yb, 0, false); T3.liquid.renderOrder = 1; scene.add(T3.liquid);
  T3.surfGeo = new THREE.RingGeometry(0.0001, 0.985, 64, 14);
  T3.surf = mesh(T3.surfGeo, mSurf, 0, 0, 0, false); T3.surf.rotation.x = -Math.PI / 2; T3.surf.renderOrder = 1; scene.add(T3.surf);
  const NF = 340;
  T3.foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfbfcfa, roughness: 0.9 }), NF);
  { const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < NF; i++) { const r = 0.93 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2, s = 0.035 + rnd() * 0.05; ps.set(r * Math.cos(a), s * 0.25, r * Math.sin(a)); sc.set(s, s * 0.7, s); mtx.compose(ps, q, sc); T3.foam.setMatrixAt(i, mtx); } }
  T3.foam.castShadow = false; scene.add(T3.foam);
  T3.foamSlab = mesh(cylG(0.98, 0.98, 1, 48), new THREE.MeshStandardMaterial({ color: 0xf2f5f3, roughness: 0.95, transparent: true, opacity: 0.9 }), 0, 0, 0, false); T3.foamSlab.renderOrder = 2; scene.add(T3.foamSlab);

  // ---------------------------------------------------------------- sensor: cotas do desenho dimensional (mm → m), a partir da face
  const sen = new THREE.Group(); sen.position.set(G.sx, FACE_Y, 0); scene.add(sen);
  sen.add(mesh(cylG(0.0195, 0.0195, 0.066, 40), mPreto, 0, 0.033, 0));                        // transdutor Ø39 × 66
  T3.faceMat = new THREE.MeshStandardMaterial({ color: 0x59636c, roughness: 0.4, emissive: TX, emissiveIntensity: 0 });
  sen.add(mesh(cylG(0.0172, 0.0172, 0.0012, 40), T3.faceMat, 0, -0.0004, 0, false));
  sen.add(mesh(cylG(0.0232, 0.0232, 0.022, 40), mPreto, 0, 0.077, 0));                       // rosca G1½, 22 mm
  for (let i = 0; i < 8; i++) { const t = mesh(new THREE.TorusGeometry(0.0234, 0.0011, 6, 40), mPreto, 0, 0.0675 + i * 0.0027, 0); t.rotation.x = Math.PI / 2; sen.add(t); }
  const pecaS = (r1, r2, h, m, y, n = 56) => sen.add(mesh(new THREE.CylinderGeometry(r1, r2, h, n), m, 0, y, 0));
  pecaS(0.03464, 0.03464, 0.02, mPreto, 0.098, 6); pecaS(0.037, 0.0345, 0.006, mPreto, 0.111); pecaS(0.037, 0.037, 0.034, mPreto, 0.131); pecaS(0.0345, 0.037, 0.005, mPreto, 0.1505);      // sextavado de 60 mm e corpo Ø74; total 155 mm
  for (const sg of [-1, 1]) sen.add(mesh(cylG(0.0032, 0.0032, 0.002, 14), I.M.latao, Math.cos(0.9 * sg) * 0.0295, 0.1532, Math.sin(0.9 * sg) * 0.0295));
  pecaS(0.021, 0.021, 0.012, mHouse, 0.16, 40); sen.add(I.torno([[0.021, 0.164], ...I.macio([[0.0225, 0.168], [0.031, 0.1735], [0.0375, 0.181]]), [0.0385, 0.19], [0.0385, 0.236]], mHouse, 56));     // pescoço e carcaça Ø77, 112 + 9 mm (tampa com visor)
  // etiqueta de identificação preta, na carcaça
  { const w = 0.056, h = 0.036, a = w / 0.0388, t = canvasTex(512, 329), q = t.g; q.fillStyle = '#15171a'; q.fillRect(0, 0, 512, 329); q.fillStyle = '#f1f2ee'; q.textBaseline = 'middle'; q.font = '800 40px Arial'; q.fillText('VEGASON 61', 22, 40); q.font = '500 23px Arial'; ['4 ... 20 mA HART · 14 ... 36 V', 'range: 0,25 ... 5 m · IP66/67', 'TAG: LT-01'].forEach((x, i) => q.fillText(x, 22, 88 + i * 33)); q.font = '900 34px Arial'; q.fillText('VEGA', 22, 300); q.font = '500 19px Arial'; q.fillText('77761 Schiltach/Germany', 150, 302); t.tex.needsUpdate = true;
    sen.add(mesh(new THREE.CylinderGeometry(0.0388, 0.0388, h, 24, 1, true, -a / 2, a), new THREE.MeshStandardMaterial({ map: t.tex, roughness: 0.55 }), 0, 0.209, 0, false)); }
  // tampa com o módulo de ajuste: sai inteira quando se abre o compartimento dos bornes
  const tampaS = new THREE.Group(); sen.add(tampaS); T3.tampaS = tampaS;
  tampaS.add(I.torno([[0.0385, 0.234], [0.0408, 0.236], [0.0408, 0.266], [0.0395, 0.2705], [0.0368, 0.272], [0.0355, 0.2712], [0.0352, 0.268]], mLid, 64), mesh(cylG(0.0354, 0.0354, 0.003, 48), mPreto, 0, 0.2667, 0));
  for (let k = 0; k < 4; k++) for (let i = -2; i <= 2; i++) { const a = k * Math.PI / 2 + 0.4 + i * 0.16, e = i % 2 ? 0 : 0.003; tampaS.add(mesh(new THREE.CapsuleGeometry(0.0019, 0.026 + e, 3, 8), mLid, Math.cos(a) * 0.0408, 0.255 + e / 2, Math.sin(a) * 0.0408)); }      // estrias da tampa, em grupos
  { const vd = mesh(new THREE.CircleGeometry(0.0355, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.1, depthWrite: false }), 0, 0.2706, 0, false); vd.rotation.x = -Math.PI / 2; vd.renderOrder = 9; tampaS.add(vd); }          // janela
  T3.disp = canvasTex(512, 512);             // o módulo de visualização e configuração, desenhado e clicável
  T3.dispMesh = mesh(new THREE.CircleGeometry(0.0353, 56), new THREE.MeshBasicMaterial({ map: T3.disp.tex, toneMapped: false }), 0, 0.2688, 0, false); T3.dispMesh.rotation.x = -Math.PI / 2; tampaS.add(T3.dispMesh);
  // compartimento dos bornes (aparece com a tampa fora): régua com 1 (+) e 2 (−) do laço, bornes do display externo, terra e os fios do cabo
  const comp = new THREE.Group(); comp.visible = false; sen.add(comp); const mCin = new THREE.MeshStandardMaterial({ color: 0x4c545a, roughness: 0.7 }), mBloco = new THREE.MeshStandardMaterial({ color: 0xe9ebe7, roughness: 0.5 }), mIn = I.M.usinado, fioC = (pts, cor, r = 0.0012) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V3(...q))), 40, r, 8), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55 })); o.castShadow = true; comp.add(o); return o; };
  comp.add(mesh(cylG(0.0355, 0.0355, 0.001, 44), mCin, 0, 0.2356, 0)); { const a = mesh(new THREE.CylinderGeometry(0.0385, 0.0385, 0.007, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2bf00, roughness: 0.45, side: THREE.DoubleSide }), 0, 0.2385, 0); comp.add(a); for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.0386, 0.0006, 6, 48), mHouse, 0, 0.2365 + i * 0.002, 0); t.rotation.x = Math.PI / 2; comp.add(t); } }
  comp.add(mesh(new THREE.BoxGeometry(0.054, 0.0085, 0.017), mBloco, 0, 0.2402, 0)); const bx = [-0.0195, -0.0105, 0.0015, 0.0085, 0.0155, 0.0225]; bx.forEach((x, i) => { comp.add(mesh(cylG(0.0028, 0.0028, 0.002, 16), mIn, x, 0.2447, 0)); const f = mesh(new THREE.BoxGeometry(0.0042, 0.0004, 0.0007), mBlack, x, 0.2458, 0); f.rotation.y = 0.5 + i; comp.add(f); comp.add(mesh(new THREE.BoxGeometry(0.0046, 0.0045, 0.002), mCin, x, 0.2396, 0.0083)); });
  { const g = mesh(cylG(0.003, 0.003, 0.004, 6), mIn, 0.012, 0.238, -0.022); comp.add(g); }
  T3.bVega = { 1: [bx[0], 0.2462, 0], 2: [bx[1], 0.2462, 0], 5: [bx[2], 0.2462, 0], 6: [bx[3], 0.2462, 0] };
  fioC([[0.033, 0.237, 0.02], [0.02, 0.246, 0.025], [0.0, 0.247, 0.02], [bx[1], 0.2405, 0.0095]], 0x1f4fae); T3.alcaVega = new THREE.CatmullRomCurve3([[0.033, 0.237, 0.016], [0.026, 0.252, 0.03], [0.006, 0.283, 0.044], [-0.018, 0.29, 0.042], [-0.028, 0.262, 0.026], [bx[0], 0.2405, 0.0095]].map((q) => V3(...q)));
  { const o = new THREE.Mesh(new THREE.TubeGeometry(T3.alcaVega, 50, 0.0012, 8), new THREE.MeshStandardMaterial({ color: 0xc0281f, roughness: 0.55 })); o.castShadow = true; comp.add(o); }
  T3.compVega = comp;
  // as duas entradas M20 lado a lado (prensa-cabo e bujão pretos) e o borne de terra entre elas
  { const sh = new THREE.Shape(), a = 0.0242, c = 0.0142, r = 0.0088; sh.absarc(a - r, c - r, r, 0, Math.PI / 2); sh.absarc(-a + r, c - r, r, Math.PI / 2, Math.PI); sh.absarc(-a + r, -c + r, r, Math.PI, Math.PI * 1.5); sh.absarc(a - r, -c + r, r, Math.PI * 1.5, Math.PI * 2); const q = new THREE.ExtrudeGeometry(sh, { depth: 0.0224, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2 }); q.translate(0, 0, 0.0288); const o = mesh(q, mHouse, 0, 0.21, 0); o.rotation.y = Math.PI / 2; sen.add(o); }
  const pz = (r, h, n, x, z, m = mPreto, y = 0.21) => { const o = mesh(new THREE.CylinderGeometry(r, r, h, n), m, x, y, z); o.rotation.z = Math.PI / 2; sen.add(o); return o; };
  pz(0.0128, 0.007, 6, 0.0555, -0.0145); pz(0.0118, 0.004, 24, 0.061, -0.0145); pz(0.0128, 0.007, 6, 0.0555, 0.0145); pz(0.0108, 0.01, 20, 0.064, 0.0145); T3.prensa = pz(0.0126, 0.013, 6, 0.0745, 0.0145); pz(0.0085, 0.006, 18, 0.083, 0.0145);      // T3.prensa: por onde entra o cabo do laço 4–20 mA
  pz(0.0036, 0.006, 6, 0.054, 0, I.M.zinco, 0.197); pz(0.0052, 0.0012, 16, 0.0525, 0, I.M.zinco, 0.197);
  // luva roscada G1½ soldada no teto: a ponta do transdutor fica 50 mm para dentro do tanque
  scene.add(mesh(cylG(0.034, 0.034, FACE_Y + 0.088 - (ROOF_Y + 0.006), 40), mSteelDark, G.sx, (FACE_Y + 0.088 + ROOF_Y + 0.006) / 2, 0));
  // cabo de 2 fios e eletroduto até a coluna de comando
  scene.add(tube([[G.sx + 0.085, FACE_Y + 0.21, 0.0145], [G.sx + 0.15, FACE_Y + 0.21, 0.0145], [G.sx + 0.15, ROOF_Y + 0.02, 0.0145]], 0.0038, mBlack));
  scene.add(tube([[G.sx + 0.15, ROOF_Y + 0.02, 0.0145], [1.09, ROOF_Y + 0.02, 0.0145], [1.09, 0.05, 0.0145], [2.06, 0.05, 0.0145], [2.06, 0.3, 0.0145]], 0.0095, mPipe));

  // ---------------------------------------------------------------- feixe, zona morta, pegada
  const coneGeo = new THREE.ConeGeometry(1, 1, 56, 1, true); coneGeo.translate(0, -0.5, 0);
  T3.cone = mesh(coneGeo, new THREE.MeshBasicMaterial({ color: TX, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false }), G.sx, FACE_Y, 0, false); T3.cone.renderOrder = 3; scene.add(T3.cone);
  T3.foot = mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: TX, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), G.sx, 0, 0, false);
  T3.foot.rotation.x = -Math.PI / 2; T3.foot.renderOrder = 4; scene.add(T3.foot);
  T3.dz = mesh(cylG(0.13, 0.13, G.zonaMorta, 40), new THREE.MeshBasicMaterial({ color: BAD, transparent: true, opacity: 0.16, depthWrite: false }), G.sx, FACE_Y - G.zonaMorta / 2, 0, false); T3.dz.renderOrder = 3; scene.add(T3.dz);
  { const r = mesh(new THREE.TorusGeometry(0.13, 0.004, 6, 48), new THREE.MeshBasicMaterial({ color: BAD }), G.sx, FACE_Y - G.zonaMorta, 0, false); r.rotation.x = Math.PI / 2; scene.add(r); T3.dzAnel = r; }

  // ---------------------------------------------------------------- frentes de onda
  const capDown = capGeo(HALF), capUp = capGeo(HALF), capFalse = capGeo(0.55);
  const wm = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  T3.down = []; T3.up = []; T3.fal = [];
  for (let i = 0; i < 3; i++) {
    const d = mesh(capDown, wm(TX), G.sx, FACE_Y, 0, false); d.rotation.x = Math.PI; d.renderOrder = 5; scene.add(d); T3.down.push(d);
    const u = mesh(capUp, wm(RX), G.sx, 0, 0, false); u.renderOrder = 5; scene.add(u); T3.up.push(u);
    const f = mesh(capFalse, wm(BAD), G.sx + G.obsEdge, FACE_Y - G.obsD, 0, false); f.renderOrder = 5; scene.add(f); T3.fal.push(f);
  }

  // ---------------------------------------------------------------- nível indicado (quando difere do real)
  T3.ghost = new THREE.Group();
  { const gd = mesh(new THREE.CircleGeometry(0.985, 64), new THREE.MeshBasicMaterial({ color: TX, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, false); gd.rotation.x = -Math.PI / 2; gd.renderOrder = 4;
    const gr = mesh(new THREE.TorusGeometry(0.985, 0.008, 6, 96), new THREE.MeshBasicMaterial({ color: TX }), 0, 0, 0, false); gr.rotation.x = Math.PI / 2;
    T3.ghost.add(gd, gr); scene.add(T3.ghost); }

  // ---------------------------------------------------------------- obstáculo: tubo horizontal a 1,20 m do sensor
  T3.obs = mesh(cylG(0.03, 0.03, 1.78, 20), mSteelDark, G.sx + G.obsEdge + 0.03, FACE_Y - G.obsD - 0.03, 0); T3.obs.rotation.x = Math.PI / 2; scene.add(T3.obs);

  // ---------------------------------------------------------------- entrada (fora do feixe) e saída, cada uma com válvula de volante
  // As duas válvulas são de haste ascendente: aberta, a haste sobe acima do volante (dá para ver de longe se está aberta).
  const inX = -0.55, inZ = -0.25;
  scene.add(tube([[inX, ROOF_Y - 0.06, inZ], [inX, ROOF_Y + 0.45, inZ], [-1.45, ROOF_Y + 0.45, inZ], [-1.45, 0.78, inZ], [-3.1, 0.78, inZ], [-3.1, 0.62, inZ]], 0.04, mPipe));   // vem da bomba B-01
  const flange = (x, y, z, eixo) => { const f = I.flangeEm(V3(x, y, z), V3(eixo === 'x' ? 1 : 0, eixo === 'y' ? 1 : 0, eixo === 'z' ? 1 : 0), 0, mPipe, { DN: 80, r: 0.04 }); I.fundir(f); scene.add(f); };
  flange(inX, ROOF_Y + 0.1, inZ, 'y');                 // bocal de entrada no teto
  const stGeo = cylG(0.028, 0.034, 1, 16); stGeo.translate(0, -0.5, 0);
  T3.stream = mesh(stGeo, new THREE.MeshStandardMaterial({ color: 0x4d9be2, transparent: true, opacity: 0.8, roughness: 0.1, envMapIntensity: 1.2 }), inX, ROOF_Y - 0.06, inZ, false); T3.stream.renderOrder = 2; scene.add(T3.stream);
  function valvula(x, y, z, eixo, volanteParaZ) {        // gaveta de haste ascendente DN 80 classe 150 (face a face ASME B16.10)
    const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g); if (volanteParaZ) g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)));
    const v = I.valvulaGaveta(80, { mat: mFundido, flange: mPipe, rTubo: 0.04 }); I.fundir(v.g, [v.volante, v.haste]); I.fundir(v.volante); g.add(v.g);
    const volante = new THREE.Group(); volante.position.copy(v.volante.position); v.volante.position.set(0, 0, 0); v.g.add(volante); volante.add(v.volante); v.mover(0);
    return { g, volante, haste: v.haste, mover: v.mover, aberta: 0 };
  }
  const oy = G.yb + 0.14, oz = -0.55;
  scene.add(tube([[0.86, oy, oz], [1.75, oy, oz], [1.75, 0.02, oz]], 0.04, mPipe));
  flange(1.75, 0.09, oz, 'y'); flange(1.0, oy, oz, 'x'); { const s = I.suporte(oy, 0.04, {}); s.position.set(1.53, 0, oz); I.fundir(s); scene.add(s); }
  T3.valvSaida = valvula(1.3, oy, oz, 'x', false);
  T3.wheel = T3.valvSaida.volante;                       // (nome antigo, usado na animação)
  T3.valvEntrada = valvula(-1.45, 1.15, inZ, 'y', true);
  // abraçadeiras e suportes da tubulação até o piso
  for (const h of [1.6, 2.35, 3.2]) { scene.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.12), mSteelDark, -1.45, h, inZ - 0.06)); const ab = mesh(new THREE.TorusGeometry(0.046, 0.007, 6, 20), mSteelDark, -1.45, h, inZ); ab.rotation.x = Math.PI / 2; scene.add(ab); }
  scene.add(mesh(new THREE.BoxGeometry(0.06, ROOF_Y + 0.45, 0.06), mSteelDark, -1.45, (ROOF_Y + 0.45) / 2, inZ - 0.12));   // poste de apoio atrás da linha de entrada
  scene.add(mesh(new THREE.BoxGeometry(0.16, 0.01, 0.16), mSteelDark, -1.45, 0.005, inZ - 0.12));

  // ---------------------------------------------------------------- bomba B-01 (ISO 2858 65-40-160) com o motor de indução, e o reservatório TQ-02 de onde ela puxa
  { const g = new THREE.Group(); g.position.set(-3.1, 0, inZ); scene.add(g); const hC = 0.1, b = I.bomba({ tamanho: '65-40-160', cor: 0x1f5f9c, tag: 'B-01', placa: ['B-01  ENCHIMENTO', 'ISO 2858  65-40-160', 'Ø 160 mm', '1750 rpm'], hBase: 0.1, motor: { comp: 0.41, larg: 0.2, altura: 0.1, pes: [0.29, 0.6] } });
    b.g.position.y = hC; I.fundir(b.g, b.giram); g.add(b.g); const y = hC + b.hEixo, x = new THREE.Group(); g.add(x); x.add(mesh(new THREE.BoxGeometry(1.15, hC, 0.52), mConcrete, 0.42, hC / 2, 0));
    x.add(I.flangeEm(V3(0, y + b.h2, 0), V3(0, 1, 0), 0, mPipe, { DN: 40, solto: true, contra: 0.0175, pescoco: 0.014 }), I.reducao(V3(0, y + b.h2 + 0.034, 0), V3(0, y + b.h2 + 0.13, 0), 0.02415, 0.04, mPipe));
    x.add(I.flangeEm(V3(-b.a, y, 0), V3(-1, 0, 0), 0, mPipe, { DN: 65, solto: true, contra: 0.0223, pescoco: 0.02 }), I.reducao(V3(-b.a - 0.044, y, 0), V3(-b.a - 0.12, y, 0), 0.0365, 0.04, mPipe), I.tubo([V3(-b.a - 0.12, y, 0), V3(-1.35, y, 0)], 0.04, mPipe));
    const v = I.valvulaGaveta(80, { mat: mFundido, flange: mPipe, rTubo: 0.04 }); v.g.position.set(-0.62, y, 0); v.mover(1); x.add(v.g); x.add(I.flangeEm(V3(-1.12, y, 0), V3(1, 0, 0), 0, mPipe, { DN: 80, r: 0.04 })); { const s = I.suporte(y, 0.04, {}); s.position.x = -0.92; x.add(s); const s2 = I.suporte(0.78, 0.04, {}); s2.position.x = 1.17; s2.position.z = 0; x.add(s2); }
    { const m = I.manometro(0.05, true, { fim: 6 }); m.g.position.set(0.32, 0.78 + 0.04 + 0.12, 0); x.add(m.g, I.tubo([V3(0.32, 0.78, 0), V3(0.32, 0.855, 0)], 0.009, mPipe, { solda: false })); const u = { g: m, p: 0 }; I.fundir(m.g, [m.ponteiro]); animar.push((dt, on) => { u.p += ((on ? 3.4 : 0.35) - u.p) * Math.min(1, dt * 1.6); m.valor(u.p); }); x.updateMatrixWorld(true); I.fundir(x, [m.ponteiro]); }
    // reservatório TQ-02, em inox, com pés, anéis, boca de visita e plaqueta
    const t = new THREE.Group(); t.position.set(-2.1, 0, 0); g.add(t); const R = 0.72; t.add(I.torno([[0, 0.42], [R * 0.5, 0.45], [R * 0.85, 0.52], [R, 0.64], [R, 2.35], [R * 0.85, 2.47], [R * 0.5, 2.54], [0, 2.57]], mSteel, 56)); for (const h of [0.68, 1.5, 2.31]) { const a = mesh(new THREE.TorusGeometry(R + 0.004, 0.012, 8, 64), mSteelDark, 0, h, 0); a.rotation.x = Math.PI / 2; t.add(a); }
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x0 = Math.cos(a) * R * 0.86, z0 = Math.sin(a) * R * 0.86; t.add(mesh(cylG(0.045, 0.045, 0.62, 20), mSteelDark, x0, 0.31, z0), mesh(cylG(0.09, 0.09, 0.012, 24), mSteelDark, x0, 0.006, z0)); } t.add(I.torno([[0, 2.5], [0.2, 2.5], [0.2, 2.62], [0.24, 2.62], [0.24, 2.66], [0, 2.66]], mSteelDark, 40)); { const q = new THREE.Group(); I.parafusos(q, 12, 0.22, 0.012, 0.06, 2.64, [2.67]); t.add(q); }
    t.add(I.tubo([V3(0.75, y, 0), V3(0.0, y, 0), V3(0, 0.44, 0)], 0.04, mPipe)); const pl = I.placa(['TQ-02', 'RESERVATÓRIO', '0,9 m³  AISI 304'], 0.34, 0.2); pl.position.set(0.25, 1.55, 0.0); { const a = 0.35; pl.position.set(Math.sin(a) * (R + 0.006), 1.7, Math.cos(a) * (R + 0.006)); pl.rotation.y = a; } t.add(pl); I.fundir(t);
    const mg = new THREE.Group(); mg.rotation.y = Math.PI; mg.position.set(b.xMotor + 0.2, y, 0); g.add(mg); let mot = null, vel = 0, ang = 0; criarMotor().then((m) => { mot = m; mg.add(m.grupo); }).catch((e) => console.warn('motor', e.message));
    // eletroduto do motor, com cabo flexível até o prensa-cabo da caixa de ligação
    { const q = new THREE.Group(), gx = b.xMotor + 0.2, gy = y + 0.119; q.add(I.tubo([V3(gx, 0, -0.42), V3(gx, gy - 0.02, -0.42)], 0.0125, mGalv, { solda: false }), new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(gx, gy - 0.02, -0.42), V3(gx, gy + 0.05, -0.4), V3(gx, gy + 0.06, -0.3), V3(gx, gy + 0.005, -0.17), V3(gx, gy, -0.07)]), 40, 0.0095, 12), mBlack)); I.fundir(q); g.add(q); }
    animar.push((dt, on) => { vel += ((on ? 30 : 0) - vel) * Math.min(1, dt * 1.8); if (vel > 0.05) { ang += vel * dt; b.giraDe(ang); if (mot) mot.girar(-ang); } }); T3.bomba = g;
    addLabel('quiet', 'B-01', [-2.7, 1.15, inZ]);
  }

  // ---------------------------------------------------------------- a fábrica em volta: ponte de tubulação, tanques, corredor pintado, avisos e utilidades (some na vista de cima, com o galpão)
  { const g = new THREE.Group(); T3.galpao.add(g); const cor = (c, m = 0.15, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), az = cor(0x2b4f73, 0.3), am = cor(0xf0b800, 0.05), vd = cor(0x2d7a52, 0.02, 0.65), tv = cor(0x1c8a47), ta = cor(0x1a63c4), ti = cor(0xc9ced2, 0.85, 0.32), pt = cor(0x23272b), box = (w, h, d, m, x, y, z) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z); g.add(o); return o; }, tub = (pts, r, m) => { const o = tube(pts, r, m); g.add(o); return o; };
    for (const [w, d, x, z, m, y] of [[19, 1.3, 0.5, 7.4, vd, 0.006], [19, 0.09, 0.5, 6.7, am, 0.007], [19, 0.09, 0.5, 8.1, am, 0.007]]) { const p = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z); p.rotation.x = -Math.PI / 2; g.add(p); }
    const H = (x, z, h) => { box(0.18, h, 0.012, az, x, h / 2, z - 0.084); box(0.18, h, 0.012, az, x, h / 2, z + 0.084); box(0.01, h, 0.16, az, x, h / 2, z); box(0.34, 0.02, 0.34, az, x, 0.01, z); const q = new THREE.Group(); I.parafusos(q, 4, 0.18, 0.02, 0.06, 0.03, [0.03]); q.position.set(x, 0, z); g.add(q); };
    for (const x of [-7.5, -3.75, 0, 3.75, 7.5]) { for (const z of [-5.1, -6.5]) H(x, z, 3.9); for (const y of [3.1, 3.85]) box(0.14, 0.16, 1.6, az, x, y, -5.8); } for (const y of [3.85]) for (const z of [-5.1, -6.5]) box(15.2, 0.16, 0.12, az, 0, y, z);
    [[3.27, -5.35, 0.084, tv], [3.24, -5.62, 0.057, tv], [3.23, -5.86, 0.045, ta], [3.29, -6.2, 0.11, ti], [4.02, -5.4, 0.084, ti], [3.99, -5.7, 0.057, am]].forEach(([y, z, r, m]) => tub([[-8.8, y, z], [9.8, y, z]], r, m)); box(18.6, 0.008, 0.3, mGalv, 0.5, 3.95, -6.15); for (const z of [-6, -6.3]) box(18.6, 0.08, 0.006, mGalv, 0.5, 3.99, z);
    for (const [x, R, h, tag] of [[-6.6, 0.95, 3.4, 'TQ-05'], [5.0, 1.0, 3.3, 'TQ-03'], [7.6, 1.0, 3.3, 'TQ-04']]) { const z = x < 0 ? -2.6 : -3.4, t = new THREE.Group(); t.position.set(x, 0, z); g.add(t); t.add(I.torno([[0, 0.5], [R * 0.5, 0.53], [R * 0.87, 0.62], [R, 0.78], [R, h - 0.3], [R * 0.87, h - 0.14], [R * 0.5, h - 0.04], [0, h]], ti, 48)); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; t.add(mesh(cylG(0.055, 0.055, 0.8, 18), az, Math.cos(a) * R * 0.85, 0.4, Math.sin(a) * R * 0.85), mesh(cylG(0.11, 0.11, 0.015, 20), az, Math.cos(a) * R * 0.85, 0.008, Math.sin(a) * R * 0.85)); } for (const y of [0.85, h * 0.55, h - 0.36]) { const a = mesh(new THREE.TorusGeometry(R + 0.004, 0.013, 8, 56), mSteelDark, 0, y, 0); a.rotation.x = Math.PI / 2; t.add(a); }
      const pl = I.placa([tag, 'PRODUTO'], 0.5, 0.24); pl.position.set(0, 2.0, R + 0.01); t.add(pl); t.add(tube([[0, h - 0.02, 0], [0, h + 0.35, 0], [0, h + 0.35, -1.9]], 0.045, ti)); const vv = I.valvulaGaveta(80, { mat: mFundido, flange: ti }); vv.g.rotation.y = -Math.PI / 2; vv.g.position.set(0, 0.3, R + 0.28); t.add(vv.g, tube([[0, 0.52, 0], [0, 0.3, 0], [0, 0.3, R + 0.16]], 0.04, ti), tube([[0, 0.3, R + 0.4], [0, 0.3, R + 0.62], [0, 0, R + 0.62]], 0.04, ti)); }
    const letr = (linhas, w, h, fundo, tinta, x, y, z, ry = 0) => { const o = I.tex((c, W, A) => { c.fillStyle = fundo; c.fillRect(0, 0, W, A); c.strokeStyle = tinta; c.lineWidth = 8; c.strokeRect(12, 12, W - 24, A - 24); c.fillStyle = tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; linhas.forEach((l, i) => { let f = (A - 40) / linhas.length * 0.68; c.font = `700 ${f}px Arial`; while (c.measureText(l).width > W - 60) c.font = `700 ${f -= 2}px Arial`; c.fillText(l, W / 2, 20 + (A - 40) * (i + 0.53) / linhas.length); }); }, 512, Math.round(512 * h / w)); o.colorSpace = THREE.SRGBColorSpace; const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: o, roughness: 0.6 }), x, y, z, false); m.rotation.y = ry; g.add(m); };
    letr(['USO OBRIGATÓRIO', 'CAPACETE · ÓCULOS', 'PROTETOR AURICULAR'], 1.7, 0.9, '#0b4ea2', '#ffffff', 3.4, 4.9, -7.95); letr(['ÁREA DE TANCAGEM', 'MEDIÇÃO DE NÍVEL'], 2.4, 0.7, '#0f5c2e', '#ffffff', -1.5, 4.9, -7.95); letr(['ATENÇÃO', 'PISO ESCORREGADIO'], 1.3, 0.7, '#ffd400', '#111111', -8.95, 2.6, 1.5, Math.PI / 2);
    { const e = new THREE.Group(); e.position.set(3.75, 0, -4.86); g.add(e); e.add(I.torno([[0, 1.0], [0.06, 1.0], [0.075, 1.02], [0.075, 1.4], [0.06, 1.46], [0.025, 1.49], [0.025, 1.53], [0, 1.53]], cor(0xc4211b, 0.1, 0.35), 28), mesh(new THREE.BoxGeometry(0.03, 0.03, 0.12), pt, 0, 1.55, 0.03), new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.02, 1.53, 0), V3(0.12, 1.45, 0.02), V3(0.1, 1.2, 0.05), V3(0.085, 1.1, 0.05)]), 24, 0.011, 8), pt)); }
    // eletrocalha do painel: sobe da coluna de comando até a ponte
    box(0.22, 3.1, 0.07, mGalv, 2.35, 3.55, 0.02); box(0.22, 0.07, 6.1, mGalv, 2.35, 5.08, -3.0); for (const z of [-1.5, -4]) box(0.02, 1.3, 0.02, mGalv, 2.35, 5.7, z);
    I.fundir(g); g.traverse((o) => { o.castShadow = false; }); }

  // ---------------------------------------------------------------- coluna de comando de 2,0 m (painel do CLP)
  const cx = 2.35, cz = 0.1, front = cz + 0.175;
  scene.add(mesh(new THREE.BoxGeometry(0.6, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.6 }), cx, 0.05, cz));   // soleira (base) do painel
  scene.add(mesh(new THREE.BoxGeometry(0.6, 1.9, 0.35), mCabinet, cx, 1.05, cz));
  scene.add(mesh(new THREE.BoxGeometry(0.54, 1.78, 0.008), new THREE.MeshStandardMaterial({ color: 0xdcded7, roughness: 0.4, metalness: 0.15, envMapIntensity: 0.6 }), cx, 1.05, front + 0.004, false));   // porta
  for (const y of [0.32, 1.78]) scene.add(mesh(cylG(0.009, 0.009, 0.07, 10), mSteelDark, cx - 0.276, y, front + 0.01, false));                 // dobradiças
  { const f = new THREE.Group(); f.position.set(cx + 0.235, 1.05, front + 0.012); scene.add(f);                                                 // fecho de 1/4 de volta com manopla
    f.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.012), mBlack)); f.add(mesh(new THREE.BoxGeometry(0.022, 0.06, 0.022), mBlack, 0, 0, 0.014)); }
  { const vent = (x) => { const v = texDe(64, 128, (g, w, h) => { g.fillStyle = '#d6d8d0'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) { g.fillStyle = '#5c6066'; g.fillRect(6, y, w - 12, 5); } });   // venezianas laterais
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), new THREE.MeshStandardMaterial({ map: v, roughness: 0.6 })); m.position.set(x, 1.55, cz); m.rotation.y = x > cx ? Math.PI / 2 : -Math.PI / 2; scene.add(m); };
    vent(cx + 0.301); vent(cx - 0.301); }
  { const av = canvasTex(256, 224); const g = av.g; g.fillStyle = '#f2c200'; g.beginPath(); g.moveTo(128, 10); g.lineTo(246, 214); g.lineTo(10, 214); g.closePath(); g.fill(); g.lineWidth = 12; g.strokeStyle = '#111'; g.stroke();   // aviso de risco elétrico
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(140, 62); g.lineTo(96, 140); g.lineTo(126, 140); g.lineTo(110, 196); g.lineTo(162, 116); g.lineTo(132, 116); g.lineTo(150, 62); g.closePath(); g.fill(); av.tex.needsUpdate = true;
    scene.add(mesh(new THREE.PlaneGeometry(0.07, 0.061), new THREE.MeshBasicMaterial({ map: av.tex, transparent: true, toneMapped: false }), cx, 0.62, front + 0.009, false)); }
  T3.painel = new THREE.Group(); scene.add(T3.painel);            // sinaleiros e plaquetas: só aparecem com o retorno do CLP ligado
  scene.add(mesh(new THREE.BoxGeometry(0.215, 0.172, 0.012), mBlack, cx, 1.62, front + 0.012, false));         // IHM de 7" (184 × 141 mm), sempre no painel
  T3.ihm = canvasTex(736, 564);
  T3.ihmMesh = mesh(new THREE.PlaneGeometry(0.184, 0.141), new THREE.MeshBasicMaterial({ map: T3.ihm.tex, toneMapped: false }), cx, 1.62, front + 0.0185, false); scene.add(T3.ihmMesh);
  T3.lamp = {};
  const plaquetas = canvasTex(920, 70);
  plaquetas.g.fillStyle = '#d7d9d2'; plaquetas.g.fillRect(0, 0, 920, 70);
  SINALEIROS.forEach((s, i) => {
    const x = cx + (i - 2) * 0.092;
    const bz = mesh(cylG(0.015, 0.015, 0.006, 24), mSteelDark, x, 1.33, front + 0.01, false); bz.rotation.x = Math.PI / 2; T3.painel.add(bz);
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(s.cor).multiplyScalar(0.45), emissive: s.luz, emissiveIntensity: 0, roughness: 0.35, toneMapped: false });   // apagado escuro; aceso, a cor do sinaleiro sem a correção de tom (não desbota)
    const l = mesh(cylG(0.011, 0.011, 0.012, 24), m, x, 1.33, front + 0.016, false); l.rotation.x = Math.PI / 2; T3.painel.add(l);
    T3.lamp[s.tag] = m;
    const px = 460 + (i - 2) * 184;                                    // plaqueta gravada sob cada sinaleiro
    plaquetas.g.fillStyle = '#f6f6f2'; plaquetas.g.fillRect(px - 72, 10, 144, 50);
    plaquetas.g.fillStyle = '#13212e'; plaquetas.g.font = '700 34px Arial'; plaquetas.g.textAlign = 'center'; plaquetas.g.textBaseline = 'middle'; plaquetas.g.fillText(s.txt, px, 37);
  });
  plaquetas.tex.needsUpdate = true;
  T3.painel.add(mesh(new THREE.PlaneGeometry(0.46, 0.035), new THREE.MeshBasicMaterial({ map: plaquetas.tex, toneMapped: false }), cx, 1.285, front + 0.009, false));
  { const plate = canvasTex(480, 110);
    plate.g.fillStyle = '#f4f5f2'; plate.g.fillRect(0, 0, 480, 110); plate.g.fillStyle = '#13212e'; plate.g.font = '700 58px Arial'; plate.g.textAlign = 'center'; plate.g.textBaseline = 'middle'; plate.g.fillText('TQ-01 · LT-01', 240, 58); plate.tex.needsUpdate = true;
    scene.add(mesh(new THREE.PlaneGeometry(0.22, 0.055), new THREE.MeshBasicMaterial({ map: plate.tex, toneMapped: false }), cx, 1.9, front + 0.009, false)); }

  // ---------------------------------------------------------------- cotas
  const zc = 0.62, xE = -1.75, xD = -1.24, ink = 0x13212e;
  T3.dimE = makeDim(ink); T3.dimD = makeDim(TX); T3.dimL = makeDim(0x2b7bcc); scene.add(T3.dimE, T3.dimD, T3.dimL);
  T3.dimE.set(xE, zc, G.yb, FACE_Y);
  const lead = (y, x0) => mesh(new THREE.BoxGeometry(-0.8 - x0, 0.005, 0.005), new THREE.MeshBasicMaterial({ color: ink }), (x0 - 0.8) / 2, y, zc, false);
  T3.leads = [lead(FACE_Y, xE - 0.08), lead(G.yb, xE - 0.08)]; scene.add(...T3.leads);
  T3.leadL = lead(1, xD - 0.1); scene.add(T3.leadL);

  // ---------------------------------------------------------------- rótulos
  const lb = {
    tag: addLabel('tag', 'LT 01', [G.sx, FACE_Y + 0.46, 0]),
    E: addLabel('', 'E = 3,000 m', [xE, G.yb + G.E * 0.5, zc], 'r'),
    D: addLabel('tx', '', [xD, 0, zc]),
    L: addLabel('rx', '', [xD, 0, zc]),
    dz: addLabel('bad', 'Zona morta 0,25 m', [G.sx + 0.15, FACE_Y - 0.125, 0], 'l'),
    foot: addLabel('tx', '', [G.sx, 0, 0], 'l'),
    obs: addLabel('bad', 'Obstáculo no feixe', [G.sx + G.obsEdge + 0.03, FACE_Y - G.obsD - 0.03, 0.82], 'l'),
    ghost: addLabel('tx', 'Nível indicado', [-0.5, 0, 0.87]),
    inl: addLabel('quiet', 'Entrada', [-1.0, ROOF_Y + 0.6, inZ]),
    out: addLabel('quiet', 'Saída', [1.3, oy + 0.4, oz]),
    clp: addLabel('quiet', 'Painel do CLP', [cx, 2.13, cz]),
  };

  // marcas didáticas (feixe, ondas, cotas) e telas: cores exatas, sem a correção de tom da cena
  scene.traverse((o) => { const m = o.material; if (m && m.isMeshBasicMaterial) m.toneMapped = false; });

  function resize() { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(view); resize();

  function ir(name, instant = false) {
    const c = CAMS[name]; if (!c) return;
    const t = new THREE.Vector3(...c.t), p = new THREE.Vector3(...c.p);
    const m = clamp(1.3 / camera.aspect, 1, 2.3);            // em telas estreitas, afasta a câmera
    p.sub(t).multiplyScalar(m).add(t);
    aoMudarCamera(name);
    if (instant || reduzido) { camera.position.copy(p); controls.target.copy(t); tween = null; return; }
    tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p, t1: t, k: 0 };
  }

  // ---------------------------------------------------------------- multímetro no próprio LT-01: tampa fora, bornes 1 e 2 à vista
  let medicao = null, tOff = 0, medAberto = false;
  function montarMedicao(botao) {
    const W = (q) => sen.localToWorld(V3(...q)), yTeto = ROOF_Y + 0.006, num = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
    medicao = criarMedicao({ titulo: 'Multímetro no LT-01 (VEGASON)', host: view, css: 'left:auto;right:12px;bottom:58px', canvas, raiz: scene, camera: () => camera, botao, chao: () => yTeto,
      medidor: () => ({ p: V3(G.sx - 0.15, yTeto + 0.083, 0.05), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.36, 0.3, 0, 'YXZ')) }),
      bornes: () => [['1', '1 +', '1 (+) laço 4–20 mA'], ['2', '2 −', '2 (−) laço 4–20 mA'], ['5', '5', '5 · display externo'], ['6', '6', '6 · display externo']].map(([id, curto, nome]) => ({ id, curto, nome, p: W(T3.bVega[id]), n: V3(0, 1, 0), etq: V3(0, 0, id === '5' || id === '6' ? -1 : 1) })),
      fio: () => ({ p: W(T3.alcaVega.getPoint(0.47).toArray()), y: T3.alcaVega.getTangent(0.47), z: V3(0.1, 0.8, 0.7) }),
      funcoes: [['V', 'Tensão'], ['mA', 'Corrente']], padrao: { V: ['1', '2'] },
      abrir(on) { medAberto = on; view.classList.toggle('medindo', on); }, olhar(on) { ir(on ? 'medir' : 'sensor'); },
      ler(f, a, b) {
        const m = ultV || {}, i = m.mA || 0, vivo = i > 0.5, ru = Math.random() - 0.5, u = vivo ? 24 - i * 0.25 : 0;
        if (f === 'mA') return { txt: num(vivo ? i + ru * 0.006 : 0), un: 'mA', max: 24, nota: 'Alicate de miliampère no fio + do laço: mede sem abrir o circuito.', aviso: vivo ? '' : 'Sem corrente: cabo do laço rompido.' };
        const l = (q) => q === '1' || q === '2', v = a === b || !l(a) || !l(b) ? 0 : a === '1' ? u : -u;
        return { txt: num(v ? v + ru * 0.008 : 0), un: 'V', max: 30, nota: l(a) && l(b) ? 'Fonte de 24 V menos a queda na carga de 250 Ω. Quanto maior a corrente, menor a tensão aqui.' : 'Os bornes 5 e 6 são só do display externo: nada ligado neles.', aviso: a === b ? 'As duas pontas estão no mesmo borne.' : !vivo ? 'Sem tensão: o cabo do laço está rompido.' : '' };
      } });
    return medicao;
  }
  // ---------------------------------------------------------------- telas desenhadas: display do sensor e IHM do painel
  // ---------------------------------------------------------------- módulo do transmissor desenhado na tampa do sensor
  // A mesma tela do módulo da Bancada (V.tela vem de modulo.tela()). As teclas são clicáveis na própria cena.
  const TECLAS = [['esc', 'ESC', 125], ['mais', '+', 212], ['seta', '->', 299], ['ok', 'OK', 386]], TECLA_Y = 400, TECLA_R = 36;
  const LCD = { x: 96, y: 106, w: 320, h: 206 };
  function desenharModulo3D(V) {
    const { g, tex } = T3.disp, T = V.tela || { linhas: [] }, mono = 'ui-monospace, Consolas, monospace';
    g.clearRect(0, 0, 512, 512);
    g.fillStyle = '#141619'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); g.fillStyle = '#f7d500'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 54px Arial'; g.fillText('VEGA', 256, 62); g.fillStyle = '#3b4147'; g.beginPath(); g.roundRect(LCD.x - 14, LCD.y - 12, LCD.w + 28, LCD.h + 24, 12); g.fill();      // módulo PLICSCOM: fundo preto, marca e teclas amarelas
    const fundo = !V.ligado ? '#566158' : T.luz ? '#dfeec4' : '#b9c6b2', tinta = '#141c18';
    g.fillStyle = fundo; g.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    if (V.ligado) {
      g.fillStyle = tinta; g.textBaseline = 'middle';
      g.font = `700 17px ${mono}`; g.textAlign = 'left'; g.fillText(String(T.titulo || '').slice(0, 27), LCD.x + 8, LCD.y + 15);
      g.textAlign = 'right'; g.fillText(T.num || '', LCD.x + LCD.w - 8, LCD.y + 15);
      g.fillRect(LCD.x + 6, LCD.y + 27, LCD.w - 12, 1.5);
      const y0 = LCD.y + 32, altura = LCD.h - 38, cx = LCD.x + LCD.w / 2, pisca = Math.floor(performance.now() / 500) % 2 === 0;
      if (T.lista) {
        const hL = Math.min(28, altura / T.lista.itens.length); let y = y0 + (altura - hL * T.lista.itens.length) / 2;
        g.font = `700 ${Math.round(hL * 0.68)}px ${mono}`; g.textAlign = 'left';
        T.lista.itens.forEach((x, k) => { const sel = k === T.lista.sel; if (sel) { g.fillStyle = tinta; g.fillRect(LCD.x + 6, y, LCD.w - 12, hL); } g.fillStyle = sel ? fundo : tinta; g.fillText((sel ? '> ' : '  ') + x, LCD.x + 10, y + hL / 2 + 1); y += hL; });
      } else if (T.curva === 'eco' || T.curva === 'falso') {
        const X = (x) => LCD.x + 10 + x / 3.5 * (LCD.w - 20), Y = (d) => y0 + altura - 16 - Math.min(100, Math.max(0, d)) / 100 * (altura - 22);
        g.strokeStyle = tinta; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(3.5), Y(0)); g.stroke();
        g.font = `600 12px ${mono}`; g.textAlign = 'center'; for (let x = 0; x <= 3; x++) g.fillText(String(x), X(x), y0 + altura - 6);
        g.beginPath();
        for (let k = 0; k <= 175; k++) { const x = k * 0.02; let d = 0; if (T.curva === 'eco') d = (V.curva || [])[k] || 0; else for (const fz of V.falsos || []) d = Math.max(d, fz.a * Math.exp(-(((x - fz.x) / 0.05) ** 2))); k ? g.lineTo(X(x), Y(d)) : g.moveTo(X(x), Y(d)); }
        g.lineWidth = 2; g.stroke();
      } else {
        const linhas = [];
        for (const l of T.linhas || []) {           // linhas pequenas e compridas quebram em duas
          if (l.p && l.t.length > 34 && l.cur === undefined) { const meio = l.t.lastIndexOf(' ', 34); linhas.push(Object.assign({}, l, { t: l.t.slice(0, meio) }), Object.assign({}, l, { t: l.t.slice(meio + 1) })); } else linhas.push(l);
        }
        const hDe = (l) => (l.g ? 48 : l.p ? 20 : 28), total = linhas.reduce((s, l) => s + hDe(l), 0) + (T.barra !== null && T.barra !== undefined ? 22 : 0);
        let y = y0 + Math.max(0, (altura - total) / 2);
        for (const l of linhas) {
          const h = hDe(l); g.font = `${l.p ? 600 : 700} ${l.g ? 40 : l.p ? 15 : 22}px ${mono}`;
          const w = g.measureText(l.t).width, x = l.e ? LCD.x + 10 : l.d ? LCD.x + LCD.w - 10 - w : cx - w / 2;
          if (!(l.pisca && !pisca)) {
            g.textAlign = 'left'; g.fillStyle = tinta; g.fillText(l.t, x, y + h / 2 + 1);
            if (l.cur !== undefined && pisca) { const antes = g.measureText(l.t.slice(0, l.cur)).width, wc = g.measureText(l.t[l.cur] || ' ').width; g.fillRect(x + antes - 1, y + 2, wc + 2, h - 4); g.fillStyle = fundo; g.fillText(l.t[l.cur] === ' ' ? '_' : l.t[l.cur], x + antes, y + h / 2 + 1); }
          }
          y += h;
        }
        if (T.barra !== null && T.barra !== undefined) { g.strokeStyle = tinta; g.lineWidth = 2; g.strokeRect(LCD.x + 40, y + 5, LCD.w - 80, 13); g.fillStyle = tinta; g.fillRect(LCD.x + 40, y + 5, (LCD.w - 80) * T.barra, 13); }
      }
    }
    for (const [, rot, x] of TECLAS) {
      { const y0 = TECLA_Y - 30; g.fillStyle = '#f7d500'; g.beginPath(); g.moveTo(x - 36, y0); g.lineTo(x + 36, y0); g.lineTo(x + 36, y0 + 34); g.quadraticCurveTo(x + 28, y0 + 62, x, y0 + 62); g.quadraticCurveTo(x - 28, y0 + 62, x - 36, y0 + 34); g.closePath(); g.fill(); }
      g.fillStyle = '#141c18'; g.font = '700 22px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rot, x, TECLA_Y + 1);
    }
    tex.needsUpdate = true;
  }
  // clique (sem arrastar) numa tecla desenhada na tampa do sensor
  const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
  function teclaEm(ev) {
    const r = canvas.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
    const hit = raio.intersectObject(T3.dispMesh, false)[0];
    if (!hit || !hit.uv) return null;
    const px = hit.uv.x * 512, py = (1 - hit.uv.y) * 512;
    const k = TECLAS.find(([, , x]) => Math.hypot(px - x, py - TECLA_Y) <= TECLA_R + 6);
    return k ? k[0] : 'visor';
  }
  let toque = null;
  if (!vr) {                                         // no óculos não há mouse: as teclas se apertam pelo olhar (vr.js)
    canvas.addEventListener('pointerdown', (ev) => { toque = { x: ev.clientX, y: ev.clientY }; });
    canvas.addEventListener('pointerup', (ev) => {
      if (!toque || Math.hypot(ev.clientX - toque.x, ev.clientY - toque.y) > 6) { toque = null; return; }
      toque = null;
      const k = teclaEm(ev);
      if (k && k !== 'visor') aoTecla(k);
    });
    canvas.addEventListener('pointermove', (ev) => { if (ev.buttons || esp) return; const k = teclaEm(ev); canvas.style.cursor = k && k !== 'visor' ? 'pointer' : ''; });
  }

  function telas(V) {
    desenharModulo3D(V);
    { const { g, tex } = T3.ihm, W = 736, H = 564, c = V.clp; g.fillStyle = '#0f1d29'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1d3954'; g.fillRect(0, 0, W, 72);
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 36px Arial'; g.fillText('TQ-01  NÍVEL  LT-01', 26, 38);
      g.strokeStyle = '#8fa3b5'; g.lineWidth = 5; g.strokeRect(46, 112, 150, 392);
      // com o retorno do CLP ligado, a IHM mostra o que o CLP calculou; desligado, mostra o valor que o transmissor envia
      const local = !V.retorno, valor = local ? (V.valido ? V.pct : null) : (c && typeof c.Nivel_Pct === 'number' ? c.Nivel_Pct : null);
      const tem = valor !== null;
      if (tem) { const p = clamp(valor / 100, 0, 1); g.fillStyle = '#2b7bcc'; g.fillRect(49, 501 - 386 * p, 144, 386 * p); }
      g.textAlign = 'right';
      g.fillStyle = '#fff'; g.font = '700 118px Arial'; g.fillText(tem ? fmt(valor, 1) : '—', 640, 190);
      g.fillStyle = '#8fa3b5'; g.font = '700 48px Arial'; g.fillText('%', 706, 204);
      g.font = '700 38px Arial';
      if (local) {
        g.fillStyle = V.valido ? '#fff' : '#ff5a4d'; g.font = '600 46px Arial';
        g.fillText(fmt(V.mA, 2) + ' mA', 706, 304);
        g.fillText('bruto ' + String(V.bruto).replace('-', '−'), 706, 366);
        g.fillStyle = '#8fa3b5'; g.font = '600 30px Arial'; g.fillText(V.erro ? V.erro + ' · transmissor em falha' : V.ligado ? 'valor enviado ao CLP' : 'laço aberto', 706, 440);
      } else if (!c) { g.fillStyle = '#ffb547'; g.fillText('SEM COMUNICAÇÃO', 706, 320); g.fillText('COM O CLP', 706, 372); }
      else {
        const ativos = SINALEIROS.filter((s) => c[s.tag]).map((s) => s.txt);
        g.fillStyle = ativos.length ? '#ff5a4d' : '#3ddc84';
        g.fillText(ativos.length ? ativos.join('  ') : 'SEM ALARMES', 706, 320);
        g.fillStyle = '#8fa3b5'; g.font = '600 30px Arial'; g.fillText('valor calculado no CLP', 706, 384);
      }
      tex.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- quadro
  const v3 = new THREE.Vector3();
  let ultV = null, ultP = { s: 0, wait: 1 };
  function quadro(dt, t, V, P) {
    if (V) { ultV = V; ultP = P; } else { V = ultV; P = ultP; }
    if (parado || !V) return;
    if (vr) { /* no óculos a câmera é a cabeça (vr.js) */ }
    else if (esp) {          // espelho do óculos: a câmera desta tela persegue a cabeça de quem está de óculos (as poses chegam a 15 por segundo)
      tween = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); }
    } else {
      if (tween) {
        tween.k = Math.min(1, tween.k + dt / 0.9);
        const e = tween.k < 0.5 ? 4 * tween.k ** 3 : 1 - Math.pow(-2 * tween.k + 2, 3) / 2;
        camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e);
        if (tween.k >= 1) tween = null;
      }
      controls.update();
    }
    { const p = camera.position, c = GALPAO;       // galpão: só para quem está dentro dele
      T3.galpao.visible = !!vr || !!esp || (p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1 && p.y < c.y1); }

    const dT = G.E - V.nivel, ySurf = G.yb + V.nivel;
    T3.liquid.scale.y = Math.max(0.002, V.nivel);
    T3.surf.position.y = ySurf + 0.002;
    if (!reduzido) {
      const sp = T3.surfGeo.attributes.position, A0 = V.vazao !== 0 ? 0.006 : 0.0022;
      for (let i = 0; i < sp.count; i++) {
        const x = sp.getX(i), y = sp.getY(i);
        let z = A0 * Math.sin(5 * x + 2.1 * t) * Math.cos(4 * y - 1.7 * t);
        if (V.vazao > 0) { const d = Math.hypot(x - inX, y + inZ); z += 0.022 * Math.exp(-d * 1.7) * Math.sin(15 * d - 9 * t); }
        sp.setZ(i, z);
      }
      sp.needsUpdate = true; T3.surfGeo.computeVertexNormals();
    }
    const f = V.espuma / 100;
    T3.foam.count = Math.round(NF * Math.min(1, f * 1.15));
    T3.foam.visible = f > 0.01; T3.foam.position.y = ySurf + 0.1 * f; T3.foam.scale.set(1, 0.5 + f, 1);
    T3.foamSlab.visible = f > 0.03; T3.foamSlab.scale.y = Math.max(0.001, 0.11 * f); T3.foamSlab.position.y = ySurf + 0.055 * f;

    const rc = dT * Math.tan(HALF);
    T3.cone.visible = T3.foot.visible = V.ligado;
    T3.cone.scale.set(rc, dT, rc);
    T3.foot.scale.setScalar(rc); T3.foot.position.y = ySurf + 0.006 + 0.11 * f;

    // frentes de onda (P.s é a distância percorrida pelo pulso, em câmera lenta)
    const show = V.ligado && P.wait <= 0;
    const flash = show && P.s < 0.14 ? 1 : 0;
    const stop = V.sel ? 2 * V.sel.dReal : -1;
    const got = show && stop > 0 && Math.abs(P.s - stop) < 0.12 ? 1 : 0;
    T3.faceMat.emissive.setHex(got ? (V.sel.tipo === 'nivel' ? RX : BAD) : TX);
    T3.faceMat.emissiveIntensity = Math.max(flash, got) * 2.2;
    for (let i = 0; i < 3; i++) {
      const r = P.s - i * 0.055;
      const d = T3.down[i]; d.visible = show && r > 0.02 && r < dT; if (d.visible) { d.scale.setScalar(r); d.material.opacity = 0.62 - 0.1 * (r / 3); }
      const u = T3.up[i]; u.visible = show && r > dT && r < 2 * dT;
      if (u.visible) { u.position.y = FACE_Y - 2 * dT; u.scale.setScalar(r); u.material.opacity = Math.max(0.05, 0.55 * (1 - f * 0.92)); }
      const fa = T3.fal[i], rf = r - G.obsD; fa.visible = show && V.ecoFalso && rf > 0.02 && rf < G.obsD; if (fa.visible) { fa.scale.setScalar(rf); fa.material.opacity = 0.5 * (1 - rf / G.obsD * 0.5); }
    }

    T3.stream.visible = V.vazao > 0; if (V.vazao > 0) T3.stream.scale.y = Math.max(0.01, ROOF_Y - 0.06 - ySurf);
    for (const f of animar) f(reduzido ? 0 : dt, V.vazao > 0);
    { const al = medAberto ? 1 : 0; if (Math.abs(al - tOff) > 0.001) tOff += (al - tOff) * Math.min(1, dt * 5); const s = tOff * tOff * (3 - 2 * tOff); T3.compVega.visible = tOff > 0.03; T3.tampaS.position.set(-0.02 * s, 0.09 * Math.sin(Math.PI * s) + (ROOF_Y + 0.006 - FACE_Y - 0.235) * s, 0.145 * s); T3.tampaS.rotation.y = s * 4; }
    if (medicao) medicao.passo(dt);
    for (const [vv, alvo] of [[T3.valvSaida, V.vazao < 0 ? 1 : 0], [T3.valvEntrada, V.vazao > 0 ? 1 : 0]]) {   // volante gira enquanto a haste sobe ou desce
      const ant = vv.aberta; vv.aberta += clamp(alvo - vv.aberta, -dt / 1.4, dt / 1.4);
      vv.mover(vv.aberta); if (!reduzido) vv.volante.rotation.y += (vv.aberta - ant) * 18;
    }
    T3.obs.visible = !!V.obstaculo;

    // nível indicado e cotas
    const yInd = G.yb + clamp(V.L, 0, G.E);
    const ghost = V.valido && Math.abs(V.L - V.nivel) > 0.02;
    T3.ghost.visible = ghost; T3.ghost.position.y = yInd;
    T3.dimD.visible = T3.dimL.visible = T3.leadL.visible = V.valido;
    if (V.valido) { T3.dimD.set(xD, zc, yInd, FACE_Y); T3.dimL.set(xD, zc, G.yb, yInd); T3.leadL.position.y = yInd; }

    // sinaleiros: acendem só com o que o CLP manda
    T3.painel.visible = !!V.retorno;
    for (const s of SINALEIROS) T3.lamp[s.tag].emissiveIntensity = V.clp && V.clp[s.tag] ? 1.0 : 0;

    if (!comSom) for (const o of [T3.cone, T3.foot, T3.dz, T3.dzAnel, T3.ghost, T3.dimE, T3.dimD, T3.dimL, T3.leadL, ...T3.leads, ...T3.down, ...T3.up, ...T3.fal]) o.visible = false;   // "som invisível": como na fábrica
    if (vr) { vr.quadro(dt, t); return; }          // realidade virtual: quem desenha (um olho de cada vez) é o vr.js

    // rótulos
    const fromTop = camera.position.y - controls.target.y > 0.9 * camera.position.distanceTo(controls.target);
    T3.tetoChapa.visible = !(fromTop && camera.position.y > ROOF_Y + 1.8);           // na vista de cima, o teto sai da frente para mostrar o alcance do feixe
    lb.D.show = lb.L.show = V.valido && !fromTop; lb.E.show = lb.dz.show = !fromTop;
    lb.D.pos.y = (yInd + FACE_Y) / 2; lb.L.pos.y = (G.yb + yInd) / 2;
    setText(lb.D, `D = ${fmt(V.D, 3)} m`); setText(lb.L, `L = ${fmt(V.L, 3)} m`);
    if (V.valido && FACE_Y - yInd < 0.22) lb.D.pos.y = FACE_Y + 0.14;
    if (V.valido && yInd - G.yb < 0.22) lb.L.pos.y = G.yb - 0.14;
    lb.foot.pos.set(G.sx + rc + 0.06, ySurf + 0.02, 0.0); setText(lb.foot, `Ø ${fmt(2 * rc, 2)} m`); lb.foot.show = V.ligado && rc > 0.05;
    lb.obs.show = !!V.obstaculo && !fromTop;
    lb.ghost.show = ghost && !fromTop; lb.ghost.pos.y = yInd;
    setText(lb.tag, V.ligado ? 'LT 01' : 'LT 01 sem alimentação');

    // desenha: cena e detalhe do sensor no canto
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camera);
    if (!insetEl || !labelsEl) return;
    const ir_ = insetEl.getBoundingClientRect(), vrect = view.getBoundingClientRect();
    const iw = ir_.width - 4, ih = ir_.height - 4 - 22, ix = ir_.left - vrect.left + 2, iy = h - (ir_.top - vrect.top + 2) - ih;
    if (iw > 20 && ih > 20) {
      camInset.aspect = iw / ih; camInset.updateProjectionMatrix();
      renderer.setScissorTest(true); renderer.setScissor(ix, iy, iw, ih); renderer.setViewport(ix, iy, iw, ih);
      const fog = scene.fog; scene.fog = null; T3.dz.visible = false;
      renderer.render(scene, camInset);
      scene.fog = fog; T3.dz.visible = true; renderer.setScissorTest(false);
    }
    // projeta os rótulos
    const ix0 = ir_.left - vrect.left, iy1 = ir_.bottom - vrect.top;
    for (const L of labels) {
      v3.copy(L.pos).project(camera);
      const x = (v3.x * 0.5 + 0.5) * w, y = (-v3.y * 0.5 + 0.5) * h;
      const vis = L.show && v3.z < 1 && x > -40 && x < w + 40 && y > -20 && y < h + 20 && !(x > ix0 - 30 && y < iy1 + 12);
      L.el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      const ax = L.anchor === 'l' ? '8px' : L.anchor === 'r' ? 'calc(-100% - 8px)' : '-50%';
      L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${ax},-50%)`;
    }
  }

  // posição na página de uma tecla desenhada no visor do sensor (para os testes automáticos)
  function posTecla(nome) {
    const k = TECLAS.find((t) => t[0] === nome), p = new THREE.Vector3((k[2] / 512 * 2 - 1) * 0.0353, ((1 - TECLA_Y / 512) * 2 - 1) * 0.0353, 0);
    T3.dispMesh.localToWorld(p); p.project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (-p.y * 0.5 + 0.5) * r.height };
  }
  // ---------------------------------------------------------------- realidade virtual e testes
  // espelho do óculos: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes
  function espelho(pose) {
    if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controls.target.clone(), fov: camera.fov };
    if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controls.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); camera.lookAt(controls.target); } esp = null; controls.enabled = !vr; return; }
    const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
    controls.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
  }
  const tres = { THREE, cena: scene, renderer, mundo: scene, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] };   // pontos em planta: [x, z] em metros
  return { quadro, telas, ir, posTecla, espelho, tres, canvas,
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    pronto: () => true,
    parar(v) { parado = !!v; },
    /** para os testes e as fotos: com o laço parado, desenha n quadros com o último estado */
    desenhar(n = 1, ms = 16) { const v0 = parado; parado = false; for (let i = 0; i < n; i++) quadro(ms / 1000, performance.now() / 1000, ultV, ultP); parado = v0; },
    opcao(nome, on) { if (nome === 'rotulos' && labelsEl) labelsEl.style.display = on ? '' : 'none'; if (nome === 'som') { comSom = !!on; if (comSom) { T3.dimE.visible = T3.dzAnel.visible = T3.dz.visible = true; for (const l of T3.leads) l.visible = true; } } },
    // o que o vr.js precisa enxergar: visor do transmissor, IHM e as duas válvulas (para mirar com o olhar)
    montarMedicao, medicao: () => medicao,
    pecas: { visor: T3.dispMesh, texVisor: T3.disp.tex, texIhm: T3.ihm.tex, ihm: T3.ihmMesh, valvEntrada: T3.valvEntrada.volante, valvSaida: T3.valvSaida.volante, prensa: T3.prensa, galpao: GALPAO, plat: PLAT } };
}
