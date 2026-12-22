// Casa de bombas de incêndio em 3D (three.js), animada pelo estado do simulador.
// A mesma função serve à tela do PC e à página de realidade virtual do celular (terceiro parâmetro "vr").
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';

const KGF = 1 / 0.980665;
const C = { fireRed: 0xa3171c, steel: 0xc3c7c2, darkSteel: 0x3a4146, panel: 0xd9dbd5, yellow: 0xe2a90f, base: 0x39424a };

/**
 * @param {HTMLElement} host
 * @param {object} [api]  onHydrantToggle(), onAction(acao): só a tela do PC usa
 * @param {object} [vr]   página do celular: { leve, pixelRatio, quadro(dt, t) }. Com ele a cena não desenha sozinha: quem desenha é o vr.js.
 */
export function createProcess3D(host, { onHydrantToggle, onAction } = {}, vr = null) {
  const leve = !!(vr && vr.leve);
  // ---------------------------------------------------------------- Renderizadores
  const renderer = new THREE.WebGLRenderer({ antialias: !leve, powerPreference: 'high-performance', preserveDrawingBuffer: !vr && !!window.__capture });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !leve;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'p3d-labels';
  host.appendChild(labels.domElement);
  if (vr) labels.domElement.style.display = 'none';     // no óculos as etiquetas são sprites (vr.js): HTML não aparece em dois olhos

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(7.5, 7, 12.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.8, 1.2, -0.6);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.2;
  controls.maxDistance = 28;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.enabled = !vr;                                // no óculos quem manda na câmera é a cabeça

  // ---------------------------------------------------------------- Texturas feitas aqui mesmo (nada vem da internet)
  let semente = 20260;
  const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };
  function tela(w, h, pintar, { rep = [1, 1], cor = true } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    pintar(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
    t.anisotropy = leve ? 2 : 8;
    return t;
  }
  const graos = (c, w, h, n, tons, a0, a1, r0 = 0.6, r1 = 1.6) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${tons[(rnd() * tons.length) | 0]},${a0 + rnd() * (a1 - a0)})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, r0 + rnd() * (r1 - r0), 0, 7); c.fill(); } };
  const manchas = (c, w, h, n, tom, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 120, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${tom},${a})`); g.addColorStop(1, `rgba(${tom},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  // piso: concreto polido com juntas de dilatação a cada 4 m (a textura cobre 4 m x 4 m)
  const texPiso = tela(1024, 1024, (c, w, h) => {
    c.fillStyle = '#a9aba6'; c.fillRect(0, 0, w, h);
    manchas(c, w, h, 26, '120,122,118', 0.16); manchas(c, w, h, 18, '196,197,192', 0.18);
    graos(c, w, h, 9000, ['70,72,70', '150,152,148', '205,206,200'], 0.05, 0.22);
    c.strokeStyle = 'rgba(60,62,60,.55)'; c.lineWidth = 5; c.strokeRect(0, 0, w, h);
    c.strokeStyle = 'rgba(225,226,220,.35)'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8);
  }, { rep: [41, 41] });
  const texPisoRel = leve ? null : tela(512, 512, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); graos(c, w, h, 5200, ['40,40,40', '200,200,200'], 0.1, 0.35, 0.5, 1.4); c.strokeStyle = '#202020'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); }, { rep: [41, 41], cor: false });
  // parede: reboco pintado, com barra de tinta epóxi cinza até 1,2 m
  const texParede = (larg, alt) => tela(1024, 1024, (c, w, h) => {
    c.fillStyle = '#d9d8d0'; c.fillRect(0, 0, w, h);
    manchas(c, w, h, 16, '190,189,180', 0.2); graos(c, w, h, 5000, ['180,180,172', '240,240,234'], 0.05, 0.2, 0.5, 1.2);
    const yb = h * (1 - 1.2 / alt); c.fillStyle = '#7d8683'; c.fillRect(0, yb, w, h - yb); graos(c, w, yb + (h - yb), 2500, ['95,104,101', '140,150,146'], 0.05, 0.18);
    c.fillStyle = '#5d6663'; c.fillRect(0, yb, w, 5); c.fillStyle = 'rgba(40,44,42,.35)'; c.fillRect(0, h - 26, w, 26);
  }, { rep: [larg / 7, 1] });
  // telha metálica ondulada (cobertura), vista por baixo
  // (textura de telha: não usada na casa de bombas de laje; fica para um telheiro, se um dia houver)
  const texTelhaFn = () => tela(256, 256, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + Math.round(60 * Math.sin((x / w) * Math.PI * 2 * 8)); c.fillStyle = `rgb(${v},${v + 2},${v + 4})`; c.fillRect(x, 0, 1, h); } c.fillStyle = 'rgba(60,70,80,.25)'; c.fillRect(0, h - 3, w, 3); }, { rep: [9, 6] }); void texTelhaFn;
  // chapa do reservatório: virolas soldadas e leve escorrido
  const texTanque = tela(1024, 512, (c, w, h) => {
    c.fillStyle = '#b3b8b4'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = rnd() * w; c.fillStyle = `rgba(${rnd() < 0.5 ? '90,96,94' : '215,220,216'},${0.04 + rnd() * 0.07})`; c.fillRect(x, 0, 1 + rnd() * 3, h); }
    c.strokeStyle = 'rgba(70,76,74,.55)'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(0, (h * k) / 4); c.lineTo(w, (h * k) / 4); c.stroke(); }
    for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { const x = ((j + (k % 2) * 0.5) * w) / 6; c.beginPath(); c.moveTo(x, (h * k) / 4); c.lineTo(x, (h * (k + 1)) / 4); c.stroke(); }
  }, { rep: [1, 1] });
  // chapa perfurada da proteção do acoplamento
  const texFuros = tela(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#000'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(x * 32 + (y % 2 ? 24 : 8), y * 32 + 16, 9, 0, 7); c.fill(); } }, { rep: [7, 5], cor: false });

  // ---------------------------------------------------------------- Ambiente (reflexos dos metais) e fundo
  { const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
    const luz = (r, g, b) => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.setRGB(r, g, b); return m; };
    const sala = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24), luz(0.42, 0.43, 0.45)); sala.material.side = THREE.BackSide; s.add(sala);
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), luz(0.3, 0.3, 0.29)); chao.rotation.x = -Math.PI / 2; chao.position.y = -5.9; s.add(chao);
    for (const [x, z] of [[-6, -4], [0, -4], [6, -4], [-6, 4], [0, 4], [6, 4]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), luz(7, 7, 6.6)); p.rotation.x = Math.PI / 2; p.position.set(x, 5.9, z); s.add(p); }
    const jan = new THREE.Mesh(new THREE.PlaneGeometry(14, 4), luz(3.2, 3.5, 4)); jan.position.set(0, 1.5, 11.9); s.add(jan);
    const jan2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 3), luz(1.6, 1.6, 1.5)); jan2.rotation.y = Math.PI / 2; jan2.position.set(-11.9, 1, 0); s.add(jan2);
    scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose(); s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  { const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#7fa6cf'); g.addColorStop(0.3, '#a9c4dd'); g.addColorStop(0.5, '#d9e2e6'); g.addColorStop(0.52, '#cfd3cf'); g.addColorStop(1, '#bfc2bd'); c.fillStyle = g; c.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(82, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); ceu.renderOrder = -10; scene.add(ceu);
    scene.background = new THREE.Color(0xd9e2e6); }
  scene.fog = new THREE.Fog(0xd3dadb, 42, 135);

  // ---------------------------------------------------------------- Luzes
  scene.add(new THREE.HemisphereLight(0xf4f7fa, 0x8d8a80, 0.42));
  const sun = new THREE.DirectionalLight(0xfff4e2, 2.3);
  sun.position.set(7, 15, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(vr ? 1024 : 2048, vr ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 11, top: 10, bottom: -8, near: 1, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.45);
  fill.position.set(-10, 6, -2);
  scene.add(fill);

  // ---------------------------------------------------------------- Materiais
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.15 }, o));
  const M = {
    red: mat(C.fireRed, { roughness: 0.34, metalness: 0.1 }),
    steel: mat(0xd0d4d2, { roughness: 0.22, metalness: 0.95 }),
    inox: mat(0xc9cdcd, { roughness: 0.32, metalness: 0.9 }),
    galv: mat(0x9ea5a6, { roughness: 0.5, metalness: 0.75 }),
    dark: mat(C.darkSteel, { roughness: 0.55, metalness: 0.45 }),
    ferro: mat(0x2b3034, { roughness: 0.7, metalness: 0.35 }),
    base: mat(C.base, { roughness: 0.5, metalness: 0.35 }),
    concrete: mat(0xb4b5af, { roughness: 0.92, metalness: 0, map: tela(256, 256, (c, w, h) => { c.fillStyle = '#b9bab4'; c.fillRect(0, 0, w, h); graos(c, w, h, 2600, ['120,121,116', '215,215,208'], 0.06, 0.25); }) }),
    yellow: mat(C.yellow, { roughness: 0.5 }),
    faixa: mat(0xe9bb12, { roughness: 0.75, metalness: 0 }),
    guard: mat(C.yellow, { roughness: 0.45, metalness: 0.3, alphaMap: texFuros, alphaTest: 0.5, side: THREE.DoubleSide }),
    panel: mat(C.panel, { roughness: 0.48, metalness: 0.25 }),
    porta: mat(0xe2e4de, { roughness: 0.42, metalness: 0.25 }),
    black: mat(0x17191b, { roughness: 0.55, metalness: 0.1 }),
    borracha: mat(0x101112, { roughness: 0.9, metalness: 0 }),
    brass: mat(0xb38a36, { roughness: 0.3, metalness: 0.92 }),
    cromo: mat(0xe6e8ea, { roughness: 0.12, metalness: 1 }),
    branco: mat(0xf0f0ea, { roughness: 0.5, metalness: 0.05 }),
    kp: mat(0xdcdcd4, { roughness: 0.45, metalness: 0.1 }),
    vidro: new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false }),
    water: new THREE.MeshStandardMaterial({ color: 0x1565c0, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0, emissive: 0x0d47a1, emissiveIntensity: 0.3 }),
    flow: new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x1e88e5, emissiveIntensity: 0.9, roughness: 0.3 }),
    // motor (cores do desenho CAD)
    motorAzul: mat(0x000000, { roughness: 0.36, metalness: 0.25 }),
    motorPreto: mat(0x121315, { roughness: 0.6, metalness: 0.15 }),
    motorEixo: mat(0xb9bec4, { roughness: 0.25, metalness: 0.95 }),
    motorParaf: mat(0x8f979d, { roughness: 0.35, metalness: 0.9 }),
    motorPrensa: mat(0x55575c, { roughness: 0.5, metalness: 0.4 }),
    motorPlaca: mat(0xc9ccd2, { roughness: 0.3, metalness: 0.9 }),
  };
  for (const m of Object.values(M)) m.envMapIntensity = 0.8;
  M.motorAzul.color.setRGB(0.0, 0.105, 0.33);            // azul do desenho (um pouco mais vivo que o do arquivo, para não fechar na sombra)
  const sombra = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
  const fixo = new THREE.Group(); scene.add(fixo);       // tudo que não se mexe: no fim é fundido por material (poucos desenhos por quadro)
  const add = (o, parent = fixo) => { parent.add(sombra(o)); return o; };
  const vivo = (o) => { o.userData.vivo = true; return o; };   // peça que se mexe ou muda de cor: fica fora da fusão
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (r, h, m, seg = 28, r2) => new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r, r, h, seg), m);
  const em = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const EY = new THREE.Vector3(0, 1, 0);
  /** cilindro entre dois pontos */
  function barra(a, b, r, m, seg = 14) { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), c = cyl(r, va.distanceTo(vb), m, seg); c.position.copy(va).add(vb).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(EY, vb.clone().sub(va).normalize()); return c; }
  /** tubo fino curvo passando pelos pontos (mangueira, eletroduto flexível, sifão) */
  function curva(pts, r, m, seg = 40) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 10, false), m); }
  /** coroa de parafusos em volta de um eixo */
  function parafusos(g, centro, eixo, raio, n, r = 0.014, comp = 0.05, m = M.galv) {
    const q = new THREE.Quaternion().setFromUnitVectors(EY, new THREE.Vector3(...eixo).normalize());
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2, p = cyl(r, comp, m, 6); p.position.set(Math.cos(a) * raio, 0, Math.sin(a) * raio).applyQuaternion(q).add(new THREE.Vector3(...centro)); p.quaternion.copy(q); g.add(p); }
  }

  // ---------------------------------------------------------------- Piso, parede do fundo, faixas
  // A casa de bombas é um compartimento exclusivo (como pedem a NBR 16704 e a NFPA 20): paredes de alvenaria, laje, porta corta-fogo
  // com acesso direto de fora, ventilação, iluminação e dreno. O reservatório e o hidrante ficam do lado de fora, no pátio cercado.
  const ALT_PAREDE = 4.6, CASA = { x0: -6.3, x1: 7.5, z0: -5, z1: 4.2, e: 0.2 }, X_HID = 8.2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(164, 164), mat(0xffffff, { map: texPiso, bumpMap: texPisoRel, bumpScale: 0.6, roughness: 0.8, metalness: 0, envMapIntensity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; vivo(floor); scene.add(floor);
  const LARG_CASA = CASA.x1 - CASA.x0 + CASA.e, XC_CASA = (CASA.x0 + CASA.x1) / 2;
  const matParede = mat(0xffffff, { map: texParede(LARG_CASA, ALT_PAREDE), roughness: 0.9, metalness: 0, envMapIntensity: 0.5 });
  const wall = box(LARG_CASA, ALT_PAREDE, 0.25, matParede); wall.position.set(XC_CASA, ALT_PAREDE / 2, -5); vivo(wall); wall.receiveShadow = true; scene.add(wall);
  add(em(box(LARG_CASA - 0.2, 0.12, 0.29, mat(0x5d6663, { roughness: 0.8 })), XC_CASA, 0.06, -5));                          // rodapé
  // piso da casa de bombas: pintura epóxi cinza, com ralo
  { const t = tela(512, 512, (c, w, h) => { c.fillStyle = '#9aa39f'; c.fillRect(0, 0, w, h); manchas(c, w, h, 12, '130,140,136', 0.2); graos(c, w, h, 3000, ['120,128,125', '190,198,194'], 0.04, 0.14); }, { rep: [4, 3] });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(CASA.x1 - CASA.x0 - CASA.e, CASA.z1 - CASA.z0 - 0.2), mat(0xffffff, { map: t, roughness: 0.42, metalness: 0.02, envMapIntensity: 0.6 })); p.rotation.x = -Math.PI / 2; p.position.set(XC_CASA, 0.002, (CASA.z0 + CASA.z1) / 2 + 0.02); p.receiveShadow = true; vivo(p); scene.add(p);
    add(em(box(0.42, 0.012, 0.42, M.ferro), 1.1, 0.008, 0.45)); for (let i = 0; i < 6; i++) fixo.add(em(box(0.36, 0.014, 0.022, M.galv), 1.1, 0.014, 0.3 + i * 0.06)); }
  const stripe = (x, z, w, d) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.faixa); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.004, z); s.receiveShadow = true; fixo.add(s); };
  // placa de identificação da casa de bombas e sinalização, na parede do fundo
  function placaParede(txt, sub, x, y, w, h, bg = '#a3171c', fg = '#fff') {
    const t = tela(1024, Math.round((1024 * h) / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `700 ${Math.round(H * (sub ? 0.3 : 0.42))}px Arial, sans-serif`; c.fillText(txt, W / 2, sub ? H * 0.38 : H / 2); if (sub) { c.font = `500 ${Math.round(H * 0.17)}px Arial, sans-serif`; c.fillText(sub, W / 2, H * 0.72); } });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    add(em(box(w + 0.04, h + 0.04, 0.015, M.galv), x, y, -4.867)); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(0xffffff, { map: t, roughness: 0.6, metalness: 0 })); p.position.set(x, y, -4.857); vivo(p); scene.add(p);
  }
  placaParede('CASA DE BOMBAS DE INCÊNDIO', 'SISTEMA DE PREVENÇÃO E COMBATE A INCÊNDIO', 1.1, 3.98, 3.9, 0.74);

  // ---------------------------------------------------------------- Tubulação
  /** linha de pontos com curvas arredondadas (raio de curvatura proporcional ao tubo) */
  function caminho(points, raioCurva) {
    const v = points.map((p) => new THREE.Vector3(...p)), path = new THREE.CurvePath(); let ini = v[0].clone();
    for (let i = 1; i < v.length; i++) {
      const b = v[i];
      if (i < v.length - 1) {
        const d1 = b.clone().sub(v[i - 1]), d2 = v[i + 1].clone().sub(b), R = Math.min(raioCurva, d1.length() * 0.45, d2.length() * 0.45);
        const p1 = b.clone().addScaledVector(d1.normalize(), -R), p2 = b.clone().addScaledVector(d2.normalize(), R);
        path.add(new THREE.LineCurve3(ini, p1)); path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2)); ini = p2;
      } else path.add(new THREE.LineCurve3(ini, b));
    }
    return path;
  }
  /** par de flanges com junta e parafusos, no ponto p, ao longo da tangente tg */
  function flange(g, p, tg, r, m = M.red) {
    const q = new THREE.Quaternion().setFromUnitVectors(EY, tg), R = r * 1.62, e = Math.max(0.028, r * 0.2);
    for (const s of [-1, 1]) { const f = cyl(R, e, m, 28); f.position.copy(p).addScaledVector(tg, s * (e / 2 + 0.004)); f.quaternion.copy(q); g.add(f); }
    const j = cyl(R * 0.97, 0.008, M.borracha, 28); j.position.copy(p); j.quaternion.copy(q); g.add(j);
    parafusos(g, p.toArray(), tg.toArray(), r * 1.33, r > 0.12 ? 8 : 6, Math.max(0.009, r * 0.075), 2 * e + 0.05);
  }
  function pipe(points, r, m = M.red, { flanges = [], tampas = [] } = {}) {
    const g = new THREE.Group(), path = caminho(points, r * 1.7);
    for (const c of path.curves) {
      if (c.isLineCurve3) { if (c.v1.distanceTo(c.v2) > 1e-4) g.add(barra(c.v1.toArray(), c.v2.toArray(), r, m, 24)); }
      else g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, r, 24, false), m));
    }
    flanges.forEach((t) => flange(g, path.getPointAt(t), path.getTangentAt(t).normalize(), r, m));
    tampas.forEach((t) => { const p = path.getPointAt(t), tg = path.getTangentAt(t).normalize().multiplyScalar(t < 0.5 ? -1 : 1); flange(g, p, tg, r, m); const cap = cyl(r * 1.62, 0.03, m, 28); cap.position.copy(p).addScaledVector(tg, 0.05); cap.quaternion.setFromUnitVectors(EY, tg); g.add(cap); });
    add(g);
    return path;
  }
  // Marcadores de fluxo (setas luminosas que andam sobre o tubo)
  const flowMarkers = []; let comFluxo = true;
  function flowOn(path, r, spacing = 0.7) {
    const len = path.getLength(), n = Math.max(2, Math.floor(len / spacing));
    const geo = new THREE.ConeGeometry(r * 0.42, r * 1.05, 10);
    const list = [];
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, M.flow); m.visible = false; scene.add(m); list.push(m); }
    const fm = { path, r, list, phase: 0, speed: 0 };
    flowMarkers.push(fm);
    return fm;
  }
  const up = new THREE.Vector3(0, 1, 0);
  function animFlow(fm, dt) {
    const on = comFluxo && fm.speed > 0.02;
    fm.phase = (fm.phase + dt * fm.speed * 0.25) % 1;
    fm.list.forEach((m, i) => {
      m.visible = on;
      if (!on) return;
      const t = Math.min(0.9995, (i / fm.list.length + fm.phase) % 1);
      const p = fm.path.getPointAt(t); if (!p) { m.visible = false; return; }
      const tg = fm.path.getTangentAt(t).normalize();
      const side = Math.abs(tg.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : up;
      m.position.copy(p).addScaledVector(side, fm.r + 0.03);
      m.quaternion.setFromUnitVectors(up, tg);
    });
  }
  /** suporte de piso para tubo horizontal: pedestal de concreto com berço de aço */
  function berco(x, z, yTubo, r, aoLongoZ = false) { const h = yTubo - r - 0.02;
    if (h > 0.6) { add(em(box(0.26, 0.02, 0.26, M.base), x, 0.01, z)); const gp = new THREE.Group(); parafusos(gp, [x, 0.03, z], [0, 1, 0], 0.15, 4, 0.012, 0.05); add(gp); add(em(box(0.1, h - 0.07, 0.1, M.base), x, 0.02 + (h - 0.07) / 2, z)); }
    else add(em(box(0.34, h - 0.05, 0.3, M.concrete), x, (h - 0.05) / 2, z));
    add(em(box(0.3, 0.05, 0.34, M.base), x, h - 0.025, z)); const u = new THREE.Mesh(new THREE.TorusGeometry(r + 0.012, 0.012, 8, 20, Math.PI), M.galv); u.position.set(x, yTubo, z); if (!aoLongoZ) u.rotation.y = Math.PI / 2; add(u); }
  /** pedestal de aço com braço em balanço para o barrilete (poste atrás do tubo, braço por baixo, abraçadeira em U) */
  function poste(x, zTubo, yTubo, r, altExtra = 0) {
    const zp = zTubo - 0.46, yb = yTubo - r - 0.05, g = new THREE.Group();
    g.add(em(box(0.26, 0.02, 0.26, M.base), x, 0.01, zp)); parafusos(g, [x, 0.03, zp], [0, 1, 0], 0.15, 4, 0.012, 0.05);
    g.add(em(box(0.1, yb + altExtra, 0.1, M.base), x, (yb + altExtra) / 2, zp));
    g.add(em(box(0.09, 0.08, 0.78, M.base), x, yb, zTubo - 0.1));
    const esc = barra([x, yb - 0.38, zp + 0.05], [x, yb - 0.04, zTubo - 0.02], 0.022, M.base, 8); g.add(esc);
    const u = new THREE.Mesh(new THREE.TorusGeometry(r + 0.012, 0.012, 8, 22, Math.PI), M.galv); u.position.set(x, yTubo, zTubo); u.rotation.y = Math.PI / 2; g.add(u);
    for (const s of [-1, 1]) g.add(em(cyl(0.012, r + 0.1, M.galv, 6), x, yTubo - (r + 0.1) / 2, zTubo + s * (r + 0.012)));
    add(g); return { x, z: zp, topo: yb + altExtra };
  }

  // ---------------------------------------------------------------- Reservatório
  const tank = new THREE.Group();
  tank.add(em(cyl(2.35, 0.18, M.concrete, 48), 0, 0.09, 0));
  const shell = cyl(2.1, 4.85, mat(0xffffff, { map: texTanque, roughness: 0.42, metalness: 0.72 }), 64); shell.position.y = 2.6; tank.add(shell);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.16, 0.55, 64), mat(0xa9ada9, { metalness: 0.72, roughness: 0.4 })); roof.position.y = 5.3; tank.add(roof);
  tank.add(em(cyl(0.12, 0.3, M.galv, 16), 0, 5.65, 0)); tank.add(em(cyl(0.2, 0.05, M.galv, 16), 0, 5.82, 0));                       // respiro
  for (const y of [0.2, 5.02]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(2.11, 0.035, 8, 64), M.dark); ring.rotation.x = Math.PI / 2; ring.position.y = y; tank.add(ring); }
  tank.add(em(cyl(0.34, 0.08, M.galv, 24), 0.9, 5.2, 0.9)); parafusos(tank, [0.9, 5.25, 0.9], [0, 1, 0], 0.29, 10, 0.012, 0.03);   // boca de visita
  // escada marinheiro com guarda-corpo
  for (let y = 0.5; y < 5.3; y += 0.3) tank.add(em(cyl(0.014, 0.46, M.galv, 8), 0, y, 2.3).rotateZ(Math.PI / 2));
  [-0.23, 0.23].forEach((x) => { tank.add(em(cyl(0.02, 5.4, M.galv, 8), x, 2.7, 2.3)); });
  for (const y of [1.2, 3.0, 4.8]) [-0.23, 0.23].forEach((x) => tank.add(barra([x, y, 2.3], [x, y, 2.1], 0.014, M.galv, 6)));
  for (let y = 2.3; y < 5.5; y += 0.75) { const aro = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 24, Math.PI), M.yellow); aro.rotation.x = Math.PI / 2; aro.position.set(0, y, 2.3); tank.add(aro); }
  for (const a of [0.35, 1.2, Math.PI / 2, Math.PI - 1.2, Math.PI - 0.35]) tank.add(em(cyl(0.01, 3.25, M.yellow, 6), Math.cos(a) * 0.36, 3.9, 2.3 + Math.sin(a) * 0.36));
  // visor de nível
  tank.add(em(cyl(0.05, 4, M.vidro, 12), 1.5, 2.6, 1.53)); tank.add(em(cyl(0.036, 3.3, M.water, 12), 1.5, 2.25, 1.53));
  for (const y of [0.62, 4.58]) { tank.add(barra([1.5, y, 1.53], [1.42, y, 1.48], 0.03, M.brass, 10)); tank.add(em(cyl(0.06, 0.08, M.brass, 12), 1.5, y, 1.53)); }
  tank.position.set(-9.0, 0, -1.6);
  add(tank);

  // ---------------------------------------------------------------- Bombas
  const Y_SUC = 0.62, Z_SUC = -1.7, Y_DIS = 2.9, Z_DIS = -0.75;
  const sucPath = pipe([[-6.92, Y_SUC, Z_SUC], [4.6, Y_SUC, Z_SUC]], 0.2, M.red, { flanges: [0.024, 0.099, 0.13, 0.388, 0.674], tampas: [1] });
  const sucFlow = flowOn(sucPath, 0.2, 0.9);
  for (const x of [-4.95, -1.9, 1.1, 4.25]) berco(x, Z_SUC, Y_SUC, 0.2);
  // válvula de gaveta na saída do reservatório (haste ascendente e volante)
  { const g = new THREE.Group(); g.add(em(cyl(0.26, 0.3, M.red, 24), 0, 0, 0).rotateZ(Math.PI / 2)); g.add(em(box(0.2, 0.3, 0.3, M.red), 0, 0.3, 0)); g.add(em(cyl(0.2, 0.04, M.red, 20), 0, 0.46, 0));
    g.add(em(cyl(0.022, 0.5, M.inox, 8), 0, 0.72, 0)); const w = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 8, 28), M.red); w.rotation.x = Math.PI / 2; w.position.y = 0.9; g.add(w);
    for (let i = 0; i < 3; i++) g.add(em(box(0.37, 0.018, 0.022, M.red), 0, 0.9, 0).rotateY((i * Math.PI) / 3)); g.position.set(-5.6, Y_SUC, Z_SUC); add(g); }
  const rotors = {};
  const motores = [];                                    // encaixes do motor (o desenho CAD chega depois, por rede)
  /** onde entra um motor: grupo já posicionado e orientado; "escala" converte o desenho (metros reais) para o tamanho da bomba */
  function encaixeMotor(parent, pos, rot, escala) { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.scale.setScalar(escala); vivo(g); const gira = new THREE.Group(); g.add(gira); parent.add(g); const e = { g, gira, escala }; motores.push(e); return e; }
  /** eletroduto flexível do prensa-cabo do motor até um eletroduto que sai do piso */
  function alimentacao(de, ate) { add(curva([de, [de[0] + (ate[0] - de[0]) * 0.55, de[1] + 0.05, de[2] + (ate[2] - de[2]) * 0.5], [ate[0], (de[1] + ate[1]) / 2 + 0.1, ate[2]], [ate[0], ate[1], ate[2]]], 0.028, M.galv, 36)); add(em(cyl(0.034, ate[1], M.galv, 12), ate[0], ate[1] / 2, ate[2])); add(em(cyl(0.045, 0.05, M.galv, 12), ate[0], ate[1], ate[2])); }

  function mainPump(x, key, title) {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    g.add(em(box(1.5, 0.22, 3.0, M.concrete), 0, 0.11, 0.35));
    // base metálica: longarinas em U, travessas e chumbadores
    for (const s of [-1, 1]) g.add(em(box(0.1, 0.14, 2.7, M.base), s * 0.5, 0.29, 0.35));
    for (const z of [-0.9, -0.2, 0.55, 1.6]) g.add(em(box(1.0, 0.1, 0.12, M.base), 0, 0.27, z));
    g.add(em(box(1.0, 0.02, 2.5, M.base), 0, 0.345, 0.35));
    for (const s of [-1, 1]) for (const z of [-0.85, 0.35, 1.55]) { g.add(em(cyl(0.016, 0.12, M.galv, 6), s * 0.62, 0.27, z)); g.add(em(box(0.16, 0.02, 0.12, M.base), s * 0.6, 0.23, z)); }
    // carcaça da bomba (voluta), bocal de sucção axial e descarga para cima
    const perfil = [[0.16, -0.21], [0.3, -0.2], [0.43, -0.15], [0.475, -0.06], [0.475, 0.06], [0.43, 0.15], [0.3, 0.185], [0.15, 0.185]].map(([r, y]) => new THREE.Vector2(r, y));
    const volute = new THREE.Mesh(new THREE.LatheGeometry(perfil, 48), M.red); volute.rotation.x = Math.PI / 2; volute.position.set(0, 0.88, -0.75); g.add(volute);
    g.add(em(cyl(0.3, 0.05, M.red, 36), 0, 0.88, -0.555).rotateX(Math.PI / 2)); parafusos(g, [0, 0.88, -0.535], [0, 0, 1], 0.26, 10, 0.014, 0.04);
    g.add(em(box(0.5, 0.2, 0.26, M.red), 0, 0.46, -0.75)); g.add(em(box(0.62, 0.04, 0.34, M.red), 0, 0.375, -0.75));
    g.add(em(cyl(0.17, 0.2, M.red, 24), 0, 0.88, -1.04).rotateX(Math.PI / 2));
    g.add(em(cyl(0.15, 0.3, M.red, 24), 0, 1.44, -0.75));
    g.add(em(cyl(0.02, 0.05, M.brass, 8), 0.3, 0.52, -0.62));                                     // bujão de dreno
    // suporte de mancais, eixo e acoplamento
    g.add(em(cyl(0.135, 0.42, M.dark, 24), 0, 0.88, -0.32).rotateX(Math.PI / 2)); g.add(em(cyl(0.17, 0.05, M.dark, 24), 0, 0.88, -0.5).rotateX(Math.PI / 2)); g.add(em(cyl(0.17, 0.05, M.dark, 24), 0, 0.88, -0.13).rotateX(Math.PI / 2));
    g.add(em(box(0.24, 0.42, 0.22, M.dark), 0, 0.57, -0.3)); g.add(em(box(0.4, 0.03, 0.3, M.dark), 0, 0.37, -0.3));
    g.add(em(cyl(0.03, 0.06, M.brass, 10), 0.14, 0.9, -0.32).rotateZ(Math.PI / 2));               // visor de óleo
    const rotor = vivo(new THREE.Group()); rotor.position.set(0, 0.88, 0.2);
    rotor.add(em(cyl(0.045, 0.72, M.steel, 16), 0, 0, -0.06).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) rotor.add(em(cyl(0.115, 0.085, M.dark, 24), 0, 0, s * 0.062).rotateX(Math.PI / 2));
    rotor.add(em(cyl(0.122, 0.036, M.borracha, 24), 0, 0, 0).rotateX(Math.PI / 2));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; rotor.add(em(cyl(0.014, 0.23, M.galv, 6), Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0).rotateX(Math.PI / 2)); }
    rotor.add(em(box(0.03, 0.05, 0.2, M.yellow), 0, 0.118, 0));                                    // marca para se ver o giro
    sombra(rotor); g.add(rotor);
    // proteção do acoplamento: chapa perfurada em arco, com abas na base
    const arco = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 28, 1, true, 0, Math.PI), M.guard); arco.quaternion.setFromAxisAngle(new THREE.Vector3(1, 1, 1).normalize(), (2 * Math.PI) / 3); arco.position.set(0, 0.88, 0.2);   // eixo do arco = eixo da bomba; metade de cima g.add(arco);
    for (const s of [-1, 1]) { const lat = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.5), M.guard); lat.rotation.y = Math.PI / 2; lat.position.set(s * 0.2, 0.63, 0.2); g.add(lat); g.add(em(box(0.06, 0.015, 0.46, M.yellow), s * 0.22, 0.365, 0.2)); }
    // motor: desenho CAD do motor de indução (ponta de eixo voltada para a bomba) sobre pés e calço
    const mot = encaixeMotor(g, [0, 0.88, 0.93], [0, Math.PI, 0], 3.6);
    g.add(em(box(0.66, 0.1, 0.98, M.base), 0, 0.405, 0.99));
    for (const s of [-1, 1]) { g.add(em(box(0.13, 0.06, 0.82, M.motorAzul), s * 0.25, 0.485, 0.99)); const n = box(0.05, 0.19, 0.74, M.motorAzul); n.position.set(s * 0.225, 0.585, 0.99); n.rotation.z = s * 0.42; g.add(n);
      for (const z of [0.66, 1.32]) g.add(em(cyl(0.02, 0.05, M.galv, 6), s * 0.27, 0.53, z)); }
    add(g);
    alimentacao([x + 0.265, 1.31, 0.93], [x + 0.66, 0.42, 1.25]);
    // sucção e recalque
    const s = pipe([[x, Y_SUC, Z_SUC], [x, 0.88, Z_SUC], [x, 0.88, -1.14]], 0.16, M.red, { flanges: [0.97] });
    const d = pipe([[x, 1.59, Z_DIS], [x, Y_DIS, Z_DIS]], 0.14, M.red, { flanges: [0.02, 0.205, 0.42, 0.625, 0.81] });
    // válvula de retenção (portinhola) e válvula de gaveta com volante, na subida do recalque
    { const v = new THREE.Group(); v.add(em(cyl(0.19, 0.24, M.red, 24), 0, 0, 0)); v.add(em(cyl(0.15, 0.2, M.red, 20), 0, 0.02, 0.17).rotateX(Math.PI / 2)); v.add(em(cyl(0.17, 0.03, M.red, 20), 0, 0.02, 0.28).rotateX(Math.PI / 2)); parafusos(v, [0, 0.02, 0.3], [0, 0, 1], 0.135, 6, 0.011, 0.03);
      v.position.set(x, 2.0, Z_DIS); add(v); }
    { const v = new THREE.Group(); v.add(em(cyl(0.2, 0.2, M.red, 24), 0, 0, 0)); v.add(em(box(0.3, 0.22, 0.22, M.red), 0.22, 0, 0)); v.add(em(cyl(0.15, 0.035, M.red, 20), 0.39, 0, 0).rotateZ(Math.PI / 2));
      v.add(em(cyl(0.02, 0.36, M.inox, 8), 0.58, 0, 0).rotateZ(Math.PI / 2)); for (const z of [-0.07, 0.07]) v.add(barra([0.4, 0, z], [0.62, 0, z * 0.5], 0.012, M.red, 6));
      v.position.set(x, 2.53, Z_DIS); add(v); }
    const wheel = vivo(new THREE.Group()); { const w = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 26), M.red); w.rotation.y = Math.PI / 2; wheel.add(w); for (let i = 0; i < 3; i++) wheel.add(em(box(0.018, 0.31, 0.02, M.red), 0, 0, 0).rotateX((i * Math.PI) / 3)); wheel.add(em(cyl(0.035, 0.04, M.red, 10), 0, 0, 0).rotateZ(Math.PI / 2)); }
    wheel.position.set(x + 0.74, 2.53, Z_DIS); sombra(wheel); scene.add(wheel);
    rotors[key] = { rotor, mot, flowS: flowOn(s, 0.16, 0.5), flowD: flowOn(d, 0.14, 0.5), angle: 0 };
    stripe(x, -1.25, 1.9, 0.06); stripe(x, 1.95, 1.9, 0.06); stripe(x - 0.95, 0.35, 0.06, 3.26); stripe(x + 0.95, 0.35, 0.06, 3.26);
    rotors[key].label = label(`${title}`, new THREE.Vector3(x, 1.95, 1.2));
    return g;
  }

  function jockeyPump(x) {
    const g = new THREE.Group(); g.position.set(x, 0, -0.4);
    g.add(em(box(0.9, 0.2, 0.9, M.concrete), 0, 0.1, 0));
    // bomba vertical multiestágio em linha: base fundida com bocais opostos, camisa de inox, tirantes, lanterna e motor
    g.add(em(box(0.5, 0.04, 0.36, M.ferro), 0, 0.22, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(em(cyl(0.014, 0.07, M.galv, 6), sx * 0.21, 0.25, sz * 0.14));
    g.add(em(cyl(0.2, 0.22, M.ferro, 28), 0, 0.33, 0)); g.add(em(cyl(0.085, 0.46, M.ferro, 20), 0, 0.3, 0).rotateZ(Math.PI / 2));
    g.add(em(cyl(0.16, 0.9, M.inox, 32), 0, 0.89, 0));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.add(em(cyl(0.013, 0.98, M.galv, 6), Math.cos(a) * 0.205, 0.9, Math.sin(a) * 0.205)); }
    g.add(em(cyl(0.225, 0.07, M.ferro, 28), 0, 1.375, 0)); g.add(em(cyl(0.02, 0.04, M.brass, 8), 0.17, 1.43, 0.08));
    // lanterna aberta (vê-se o acoplamento girando) e flange do motor
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.add(em(box(0.05, 0.24, 0.05, M.ferro), Math.cos(a) * 0.17, 1.53, Math.sin(a) * 0.17)); }
    g.add(em(cyl(0.225, 0.04, M.ferro, 28), 0, 1.66, 0));
    const acop = vivo(new THREE.Group()); acop.position.set(0, 1.53, 0); acop.add(em(cyl(0.03, 0.3, M.steel, 12), 0, 0, 0)); acop.add(em(cyl(0.062, 0.15, M.galv, 16), 0, 0, 0));
    for (const s of [-1, 1]) acop.add(em(cyl(0.012, 0.03, M.ferro, 6), s * 0.062, 0.03, 0).rotateZ(Math.PI / 2)); sombra(acop); g.add(acop);
    const mot = encaixeMotor(g, [0, 1.975, 0], [Math.PI / 2, 0, 0], 2.2);
    add(g);
    alimentacao([x - 0.165, 1.975, -0.136], [x - 0.36, 0.42, -0.02]);
    const s = pipe([[x - 0.55, Y_SUC, Z_SUC], [x - 0.55, Y_SUC, -0.4], [x - 0.55, 0.3, -0.4], [x - 0.2, 0.3, -0.4]], 0.08, M.red, { flanges: [0.3, 0.94] });
    const d = pipe([[x + 0.2, 0.3, -0.4], [x + 0.55, 0.3, -0.4], [x + 0.55, Y_DIS, -0.4], [x + 0.55, Y_DIS, Z_DIS]], 0.08, M.red, { flanges: [0.05, 0.373, 0.433, 0.536, 0.594] });
    { const v = new THREE.Group(); v.add(em(cyl(0.115, 0.17, M.red, 20), 0, 0, 0)); v.add(em(cyl(0.09, 0.12, M.red, 16), 0, 0.01, 0.1).rotateX(Math.PI / 2)); v.position.set(x + 0.55, 1.28, -0.4); add(v); }     // retenção
    { const v = new THREE.Group(); v.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), M.red)); v.add(em(cyl(0.02, 0.12, M.inox, 8), 0, 0, 0.14).rotateX(Math.PI / 2)); v.add(em(box(0.035, 0.02, 0.26, M.yellow), 0, 0.09, 0.2).rotateX(-0.5)); v.position.set(x + 0.55, 1.85, -0.4); add(v); }   // esfera com alavanca
    rotors.jockey = { rotor: acop, mot, flowS: flowOn(s, 0.08, 0.35), flowD: flowOn(d, 0.08, 0.4), angle: 0, vertical: true };
    stripe(x, -0.4, 1.4, 0.06); stripe(x, -0.4 + 0.7, 1.4, 0.06); stripe(x, -0.4 - 0.7, 1.4, 0.06); stripe(x - 0.7, -0.4, 0.06, 1.46); stripe(x + 0.7, -0.4, 0.06, 1.46);
    rotors.jockey.label = label('Jockey', new THREE.Vector3(x, 0.05, 0.62), 'below'); // no piso, à frente da base: não cobre a bomba
  }

  // ---------------------------------------------------------------- Rótulos
  function label(text, pos, cls = '') {
    const d = document.createElement('div');
    d.className = `p3d-tag ${cls}`;
    d.innerHTML = `<b>${text}</b><span></span>`;
    const o = new CSS2DObject(d);
    o.position.copy(pos);
    scene.add(o);
    return { o, el: d, sub: d.querySelector('span') };
  }

  jockeyPump(-3.6);
  mainPump(-0.6, 'main1', 'Bomba 01');
  mainPump(2.8, 'main2', 'Bomba 02');

  // Barrilete de recalque e hidrante
  const disPath = pipe([[-3.4, Y_DIS, Z_DIS], [X_HID, Y_DIS, Z_DIS], [X_HID, 1.2, Z_DIS], [X_HID, 1.2, 1.82]], 0.17, M.red, { flanges: [0.14, 0.455, 0.709, 0.86], tampas: [0] });
  const disFlow = flowOn(disPath, 0.17, 0.8);
  for (const x of [-1.9, 1.1, 4.3]) poste(x, Z_DIS, Y_DIS, 0.17);
  const posteInstr = poste(6.55, Z_DIS, Y_DIS, 0.17, 0.75);
  berco(X_HID, 0.75, 1.2, 0.17, true);
  // hidrante: válvula angular de latão com volante, adaptador e esguicho
  const hv = new THREE.Group(); hv.position.set(X_HID, 1.2, 2.05);
  hv.add(em(cyl(0.2, 0.05, M.red, 24), 0, 0, -0.2).rotateX(Math.PI / 2));
  hv.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 18), M.brass)); hv.add(em(cyl(0.12, 0.3, M.brass, 20), 0, 0, -0.1).rotateX(Math.PI / 2));
  hv.add(em(cyl(0.1, 0.16, M.brass, 20), 0, 0.2, 0)); hv.add(em(cyl(0.13, 0.03, M.brass, 6), 0, 0.29, 0)); hv.add(em(cyl(0.022, 0.34, M.inox, 8), 0, 0.42, 0));
  hv.add(em(cyl(0.105, 0.16, M.brass, 20), 0, 0, 0.24).rotateX(Math.PI / 2)); hv.add(em(cyl(0.125, 0.06, M.brass, 8), 0, 0, 0.33).rotateX(Math.PI / 2));
  const nozzle = cyl(0.1, 0.36, M.brass, 20, 0.042); nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0, 0.52); hv.add(nozzle);
  hv.add(em(cyl(0.05, 0.025, M.brass, 16), 0, 0, 0.7).rotateX(Math.PI / 2)); hv.add(em(cyl(0.03, 0.004, M.borracha, 16), 0, 0, 0.7135).rotateX(Math.PI / 2));
  add(hv);
  const hvWheel = vivo(new THREE.Group()); { const w = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 10, 30), M.red); w.rotation.x = Math.PI / 2; hvWheel.add(w); for (let i = 0; i < 3; i++) hvWheel.add(em(box(0.39, 0.02, 0.026, M.red), 0, 0, 0).rotateY((i * Math.PI) / 3)); hvWheel.add(em(cyl(0.04, 0.05, M.red, 10), 0, 0, 0)); }
  hvWheel.position.set(X_HID, 1.2 + 0.58, 2.05); sombra(hvWheel); scene.add(hvWheel);
  const hvHit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hvHit.position.set(X_HID, 1.5, 2.1); vivo(hvHit); scene.add(hvHit);
  const hydLabel = label('Hidrante', new THREE.Vector3(X_HID, 2.25, 2.1), 'warn');
  // canaleta com grelha onde o jato do teste cai
  add(em(box(0.62, 0.012, 7.4, M.ferro), X_HID, 0.006, 7.0));
  for (let z = 3.4; z < 10.7; z += 0.085) fixo.add(em(box(0.56, 0.014, 0.022, M.galv), X_HID, 0.014, z));
  for (const s of [-1, 1]) fixo.add(em(box(0.03, 0.016, 7.4, M.galv), X_HID + s * 0.295, 0.014, 7.0));

  // Jato do hidrante (partículas)
  const NP = leve ? 1400 : 2600;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  // gota com borda suave (textura radial): miolo claro e borda azul, para aparecer tanto no piso quanto contra a parede
  const dropCv = document.createElement('canvas'); dropCv.width = dropCv.height = 64;
  { const c = dropCv.getContext('2d'); const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(225,240,255,1)'); g.addColorStop(0.35, 'rgba(120,180,240,0.95)'); g.addColorStop(0.7, 'rgba(30,105,200,0.7)'); g.addColorStop(1, 'rgba(10,60,150,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  const dropTex = new THREE.CanvasTexture(dropCv);
  const pMat = new THREE.PointsMaterial({ map: dropTex, color: 0xffffff, size: 0.15, transparent: true, opacity: 0.95, depthWrite: false, alphaTest: 0.02 });
  const spray = new THREE.Points(pGeo, pMat); spray.frustumCulled = false; scene.add(spray);
  for (let i = 0; i < NP; i++) { pLife[i] = 0; pPos[i * 3 + 1] = -10; }
  const nozzleTip = new THREE.Vector3(X_HID, 1.2, 2.76);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x27435c, transparent: true, opacity: 0, roughness: 0.03, metalness: 0.2, envMapIntensity: 1.6, depthWrite: false });
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 48), puddleMat);
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(X_HID, 0.022, 6.6); puddle.scale.setScalar(0.01); scene.add(puddle);
  let wet = 0;
  let emitAcc = 0;
  function animSpray(dt, hyd, pBar) {
    const rate = hyd > 0 && pBar > 0.1 ? (leve ? 800 : 1500) * (hyd / 100) : 0;
    const v0 = 1.5 + Math.sqrt(Math.max(0, pBar)) * 2.6; // jato mais forte com mais pressão
    emitAcc += rate * dt;
    for (let i = 0; i < NP; i++) {
      if (pLife[i] > 0) {
        pLife[i] -= dt;
        pVel[i * 3 + 1] -= 9.8 * dt;
        pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
        if (pPos[i * 3 + 1] < 0.03) { pPos[i * 3 + 1] = 0.03; pVel[i * 3 + 1] = 0; pVel[i * 3] *= 0.6; pVel[i * 3 + 2] *= 0.6; }
        if (pLife[i] <= 0) pPos[i * 3 + 1] = -10;
      } else if (emitAcc >= 1) {
        emitAcc -= 1;
        pLife[i] = 1.15;
        pVel[i * 3] = (Math.random() - 0.5) * 0.35; pVel[i * 3 + 1] = 1.2 + (Math.random() - 0.5) * 0.4; pVel[i * 3 + 2] = v0 * (0.92 + Math.random() * 0.16);
        const f = Math.random() * dt; // espalha a emissão dentro do quadro (jato contínuo)
        pPos[i * 3] = nozzleTip.x + pVel[i * 3] * f; pPos[i * 3 + 1] = nozzleTip.y + pVel[i * 3 + 1] * f; pPos[i * 3 + 2] = nozzleTip.z + pVel[i * 3 + 2] * f;
      }
    }
    if (emitAcc > 300) emitAcc = 300;
    pGeo.attributes.position.needsUpdate = true;
    // poça: cresce enquanto o hidrante joga água e seca devagar quando fecha
    wet = Math.min(1, Math.max(0, wet + (rate > 0 ? dt * 0.12 * (hyd / 100) : -dt * 0.02)));
    puddle.scale.setScalar(0.01 + wet * 2.2); puddleMat.opacity = wet * 0.72;
    hvWheel.rotation.y += ((hyd / 100) * Math.PI * 3 - hvWheel.rotation.y) * Math.min(1, 4 * dt);   // o volante gira ao abrir e fechar
  }

  // Manômetro (mostrador desenhado em canvas)
  const gcv = document.createElement('canvas'); gcv.width = gcv.height = 256;
  const gtx = new THREE.CanvasTexture(gcv); gtx.colorSpace = THREE.SRGBColorSpace;
  let gaugeShown = -1;
  function drawGauge(p) {
    const c = gcv.getContext('2d'), cx = 128, cy = 128;
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#fbfbf7'; c.beginPath(); c.arc(cx, cy, 124, 0, Math.PI * 2); c.fill();
    const ang = (v) => (-225 + (v / 16) * 270) * Math.PI / 180;
    c.strokeStyle = '#1b2125'; c.fillStyle = '#1b2125'; c.font = 'bold 20px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let v = 0; v <= 16; v++) {
      const a = ang(v), r1 = 110, r2 = v % 2 ? 100 : 92;
      c.lineWidth = v % 2 ? 2 : 4;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke();
      if (v % 4 === 0) c.fillText(String(v), cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
    }
    c.font = '16px Arial'; c.fillText('bar', cx, cy + 46);
    const a = ang(Math.min(16, Math.max(0, p)));
    c.strokeStyle = '#c0392b'; c.lineWidth = 6; c.beginPath(); c.moveTo(cx - Math.cos(a) * 18, cy - Math.sin(a) * 18); c.lineTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96); c.stroke();
    c.fillStyle = '#3c444a'; c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2); c.fill();
    gtx.needsUpdate = true;
  }
  drawGauge(0);
  // tomada no barrilete, válvula de bloqueio, sifão ("rabo de porco") e caixa de inox com visor
  { const x = 5.2, y0 = Y_DIS + 0.17; add(em(cyl(0.03, 0.1, M.brass, 10), x, y0 + 0.04, Z_DIS)); add(em(box(0.07, 0.06, 0.06, M.brass), x, y0 + 0.12, Z_DIS)); add(em(box(0.02, 0.012, 0.12, M.red), x, y0 + 0.165, Z_DIS + 0.03));
    add(curva([[x, y0 + 0.15, Z_DIS], [x, y0 + 0.22, Z_DIS], [x + 0.07, y0 + 0.27, Z_DIS], [x, y0 + 0.33, Z_DIS], [x - 0.07, y0 + 0.27, Z_DIS], [x, y0 + 0.22, Z_DIS + 0.02], [x, y0 + 0.36, Z_DIS], [x, y0 + 0.44, Z_DIS]], 0.014, M.inox, 48));
    add(em(box(0.05, 0.05, 0.05, M.brass), x, y0 + 0.455, Z_DIS)); }
  add(em(cyl(0.3, 0.11, M.inox, 40), 5.2, Y_DIS + 0.92, Z_DIS + 0.01).rotateX(Math.PI / 2));
  { const aro = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 10, 44), M.cromo); aro.position.set(5.2, Y_DIS + 0.92, Z_DIS + 0.07); add(aro); }
  const gFace = new THREE.Mesh(new THREE.CircleGeometry(0.275, 40), new THREE.MeshBasicMaterial({ map: gtx, toneMapped: false })); gFace.position.set(5.2, Y_DIS + 0.92, Z_DIS + 0.068); vivo(gFace); scene.add(gFace);
  { const v = new THREE.Mesh(new THREE.CircleGeometry(0.275, 40), M.vidro); v.position.set(5.2, Y_DIS + 0.92, Z_DIS + 0.078); vivo(v); scene.add(v); }
  // um rótulo só para manômetro, PJ e PB, acima deles: não cobre os instrumentos
  const instrLabel = label('Instrumentos', new THREE.Vector3(6.1, Y_DIS + 1.75, Z_DIS), 'small');

  // Pressostatos (tipo KP): caixa, tampa, botão de ajuste em cima, plaqueta e eletroduto flexível até a caixa de passagem do poste
  const pss = {};
  add(em(box(0.2, 0.24, 0.12, M.galv), posteInstr.x, posteInstr.topo - 0.14, posteInstr.z + 0.11)); add(em(box(0.16, 0.2, 0.01, M.dark), posteInstr.x, posteInstr.topo - 0.14, posteInstr.z + 0.172));
  add(em(cyl(0.022, posteInstr.topo - 0.26, M.galv, 10), posteInstr.x + 0.072, (posteInstr.topo - 0.26) / 2, posteInstr.z + 0.085));
  [['PJ', 6.15], ['PB', 6.95]].forEach(([n, x]) => {
    const yb = Y_DIS + 0.17;
    add(em(cyl(0.022, 0.46, M.inox, 10), x, yb + 0.23, Z_DIS)); add(em(cyl(0.04, 0.05, M.brass, 6), x, yb + 0.03, Z_DIS)); add(em(cyl(0.05, 0.05, M.brass, 12), x, yb + 0.47, Z_DIS));
    add(em(box(0.3, 0.38, 0.17, M.kp), x, yb + 0.69, Z_DIS)); add(em(box(0.27, 0.33, 0.02, M.branco), x, yb + 0.69, Z_DIS + 0.092));
    add(em(cyl(0.035, 0.05, M.black, 14), x - 0.07, yb + 0.905, Z_DIS)); add(em(cyl(0.028, 0.04, M.black, 14), x + 0.07, yb + 0.9, Z_DIS));
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.09), mat(0xffffff, { map: plateTex([n], { w: 256, h: 104, bg: '#a3171c', fg: '#ffffff', size: 64, border: '#7a1418' }), roughness: 0.6 })); tag.position.set(x, yb + 0.62, Z_DIS + 0.103); vivo(tag); scene.add(tag);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000 }));
    led.position.set(x + 0.09, yb + 0.8, Z_DIS + 0.1); vivo(led); scene.add(led);
    add(em(cyl(0.022, 0.05, M.motorPrensa, 10), x, yb + 0.69, Z_DIS - 0.105).rotateX(Math.PI / 2));
    { const px = posteInstr.x + Math.sign(x - posteInstr.x) * 0.05, zc = posteInstr.z + 0.11, yt = posteInstr.topo - 0.02;
      add(curva([[x, yb + 0.69, Z_DIS - 0.12], [x + (px - x) * 0.35, yb + 0.66, Z_DIS - 0.26], [px, yt + 0.12, zc], [px, yt, zc]], 0.016, M.galv, 28)); add(em(cyl(0.022, 0.03, M.motorPrensa, 10), px, yt + 0.01, zc)); }
    pss[n] = { led };
  });

  // ---------------------------------------------------------------- Painel de comando: espelho do painel de operação 2D (mesma disposição e plaquetas), operável em 3D
  const interactive = [];
  function plateTex(lines, { w = 512, h = 144, bg = '#f6f6f1', fg = '#1b2125', size = 44, sub = 30, border = '#a5a99f' } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = border; c.lineWidth = 5; c.strokeRect(2.5, 2.5, w - 5, h - 5);
    c.fillStyle = '#9a9e96'; [[18, h / 2], [w - 18, h / 2]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 ${size}px Arial, sans-serif`;
    c.fillText(lines[0], w / 2, lines[1] ? h * 0.38 : h / 2);
    if (lines[1]) { c.font = `${sub}px Arial, sans-serif`; c.fillStyle = '#5d666c'; c.fillText(lines[1], w / 2, h * 0.75); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = leve ? 2 : 8;
    return t;
  }
  function plate(parent, lines, x, y, w = 0.42, h = 0.11, opts) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: plateTex(lines, opts), roughness: 0.55, metalness: 0.1 }));
    m.position.set(x, y, 0.2372); vivo(m); parent.add(m); return m;
  }
  /** armário de chapa: corpo, porta com friso, dobradiças, fecho e rodapé */
  function armario(g, larg, alt, prof, y0 = 0.2) {
    g.add(em(box(larg, alt, prof, M.panel), 0, y0 + alt / 2, 0)); g.add(em(box(larg - 0.06, alt - 0.06, 0.02, M.porta), 0, y0 + alt / 2, prof / 2 + 0.001));
    g.add(em(box(larg + 0.02, 0.03, prof + 0.04, M.panel), 0, y0 + alt + 0.015, 0.01));                                                            // pingadeira
    g.add(em(box(larg, y0, prof - 0.04, M.ferro), 0, y0 / 2, -0.01));
    for (const y of [0.25, 0.5, 0.75]) g.add(em(cyl(0.014, 0.09, M.cromo, 10), larg / 2 - 0.015, y0 + alt * y, prof / 2 + 0.012));
    for (const y of [0.3, 0.72]) { g.add(em(cyl(0.03, 0.02, M.cromo, 16), -larg / 2 + 0.09, y0 + alt * y, prof / 2 + 0.02).rotateX(Math.PI / 2)); g.add(em(box(0.016, 0.05, 0.012, M.black), -larg / 2 + 0.09, y0 + alt * y, prof / 2 + 0.034)); }
  }
  const pnl = new THREE.Group(); pnl.position.set(-4.8, 0, -4.55);
  armario(pnl, 2.5, 2.2, 0.45);
  const titulo = plate(pnl, ['SISTEMA DE INCÊNDIO — PAINEL DE OPERAÇÃO'], 0, 2.24, 1.7, 0.1, { w: 1536, h: 90, bg: '#a51e22', fg: '#ffffff', size: 46, border: '#7a1418' }); titulo.position.z = 0.2372;
  const COLX = [-0.84, -0.28, 0.28, 0.84];
  const lampSlots = []; // índice = posição em sim.lamps
  const knobs3d = {}; const btns3d = {};
  const LAMP_COL = [0x46e36d, 0x46e36d, 0xff3b2f, 0xff3b2f, 0xff3b2f, 0x46e36d, 0x46e36d, 0x46e36d];
  const brilhoTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const colar = (x, y, r) => { pnl.add(em(cyl(r, 0.022, M.cromo, 32), x, y, 0.246).rotateX(Math.PI / 2)); const a = new THREE.Mesh(new THREE.TorusGeometry(r - 0.006, 0.007, 8, 32), M.cromo); a.position.set(x, y, 0.258); pnl.add(a); };
  function lamp(x, y, idx, lines) {
    colar(x, y, 0.07);
    const lensMat = new THREE.MeshStandardMaterial({ color: LAMP_COL[idx], emissive: 0x000000, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.94 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
    lens.scale.y = 0.62; lens.rotation.x = Math.PI / 2; lens.position.set(x, y, 0.257); vivo(lens); pnl.add(lens);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: LAMP_COL[idx], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.scale.set(0.34, 0.34, 1); halo.position.set(x, y, 0.3); pnl.add(halo);
    lampSlots[idx] = { m: lensMat, halo: halo.material };
    plate(pnl, lines, x, y - 0.145);
  }
  function selector(x, y, name, vals, labels, lines) {
    colar(x, y, 0.085);
    const knob = vivo(new THREE.Group()); knob.position.set(x, y, 0.262);
    knob.add(em(cyl(0.064, 0.03, M.black, 32), 0, 0, 0.012).rotateX(Math.PI / 2));
    knob.add(em(box(0.036, 0.13, 0.036, M.black), 0, 0, 0.04)); knob.add(em(box(0.012, 0.055, 0.004, M.branco), 0, 0.034, 0.0595));
    pnl.add(sombra(knob));
    const pos = plate(pnl, [labels.join('      ')], x, y + 0.14, 0.42, 0.06, { w: 512, h: 72, bg: '#dfe1db', border: '#dfe1db', size: 34 });
    pos.material.transparent = true;
    plate(pnl, lines, x, y - 0.165);
    const hit = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, y, 0.31); hit.userData = { kind: 'selector', name, vals, vivo: true }; pnl.add(hit); interactive.push(hit);
    knobs3d[name] = { knob, vals, labels, x, y };
  }
  function pushButton(x, y, name, green, lines) {
    colar(x, y, 0.08);
    const cap = cyl(0.058, 0.04, mat(green ? 0x1f8a45 : 0xc0221c, { roughness: 0.3, metalness: 0.05 }), 32);
    cap.rotation.x = Math.PI / 2; cap.position.set(x, y, 0.276); cap.castShadow = true; pnl.add(cap);
    plate(pnl, lines, x, y - 0.14);
    cap.userData = { kind: 'button', name, vivo: true }; interactive.push(cap);
    btns3d[name] = { cap, x, y };
  }
  // Coluna 1: seleção
  plate(pnl, ['Seleção de bombas'], COLX[0], 1.96, 0.5, 0.08, { w: 512, h: 80, bg: '#dfe1db', border: '#dfe1db', size: 40 });
  lamp(COLX[0], 1.76, 0, ['Bomba 01 selecionada', 'LB1_S']);
  lamp(COLX[0], 1.47, 1, ['Bomba 02 selecionada', 'LB2_S']);
  selector(COLX[0], 1.08, 'B_SEL', ['B1', '0', 'B2'], ['B01', '0', 'B02'], ['Seleção de bombas', 'B_SEL']);
  // Colunas das bombas
  [['Bomba 01', 2, 5, 'B1_MA', 'B1_L', 'B1_D', 'LB1'], ['Bomba 02', 3, 6, 'B2_MA', 'B2_L', 'B2_D', 'LB2'], ['Bomba jockey', 4, 7, 'BJ_MA', 'BJ_L', 'BJ_D', 'LBJ']].forEach(([t, iL, iD, ma, on, off, lb], c) => {
    const x = COLX[c + 1];
    plate(pnl, [t], x, 1.96, 0.5, 0.08, { w: 512, h: 80, bg: '#dfe1db', border: '#dfe1db', size: 40 });
    lamp(x, 1.76, iL, ['Em operação', `${lb}_L`]);
    lamp(x, 1.47, iD, ['Desligada', `${lb}_D`]);
    selector(x, 1.08, ma, ['A', '0', 'M'], ['Auto', '0', 'Man'], ['Manual / automático', ma]);
    pushButton(x, 0.73, on, true, ['Liga local', `${on} · NA`]);
    pushButton(x, 0.44, off, false, ['Desliga local', `${off} · NF`]);
  });
  add(pnl);
  // Quadro elétrico ao lado (onde ficam as soft-starters), fechado: dá o contexto da instalação
  { const q = new THREE.Group(); q.position.set(-2.72, 0, -4.55); armario(q, 1.1, 2.2, 0.45);
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.1), mat(0xffffff, { map: plateTex(['QUADRO ELÉTRICO · SS_01 · SS_02'], { w: 1024, h: 128, bg: '#f6f6f1', size: 50 }), roughness: 0.55 })); p1.position.set(0, 2.24, 0.2372); vivo(p1); q.add(p1);
    const tri = tela(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#f2c200'; c.strokeStyle = '#111'; c.lineWidth = 14; c.lineJoin = 'round'; c.beginPath(); c.moveTo(128, 22); c.lineTo(238, 222); c.lineTo(18, 222); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.moveTo(140, 70); c.lineTo(96, 142); c.lineTo(124, 142); c.lineTo(108, 200); c.lineTo(160, 122); c.lineTo(130, 122); c.closePath(); c.fill(); });
    tri.wrapS = tri.wrapT = THREE.ClampToEdgeWrapping; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshStandardMaterial({ map: tri, transparent: true, roughness: 0.6 })); s.position.set(0, 1.75, 0.2372); vivo(s); q.add(s);
    for (let i = 0; i < 7; i++) q.add(em(box(0.5, 0.012, 0.012, M.ferro), 0, 0.42 + i * 0.035, 0.238));                                              // veneziana
    add(q); }
  // eletrocalha na parede, descidas e subidas dos quadros (nenhum cabo fica solto)
  { const y = 3.3, z = -4.8; add(em(box(13.0, 0.012, 0.15, M.galv), 0.75, y, z)); for (const s of [-1, 1]) add(em(box(13.0, 0.07, 0.008, M.galv), 0.75, y + 0.035, z + s * 0.075));
    for (let x = -5.4; x <= 7.1; x += 1.25) { add(em(box(0.04, 0.2, 0.012, M.galv), x, y - 0.1, -4.868)); add(em(box(0.04, 0.012, 0.16, M.galv), x, y - 0.012, z)); }
    for (const x of [-5.45, -4.15, -3.0, -2.45]) add(em(cyl(0.024, y - 2.43, M.galv, 10), x, 2.43 + (y - 2.43) / 2, -4.72));
    for (const x of [-3.41, -0.6, 2.8, 6.55]) { add(em(cyl(0.024, y, M.galv, 10), x, y / 2, -4.84)); for (const yy of [0.6, 1.8, 3.0]) add(em(box(0.09, 0.03, 0.03, M.galv), x, yy, -4.85)); } }
  // extintor ao lado do quadro
  { const e = new THREE.Group(); e.add(em(cyl(0.085, 0.42, M.red, 20), 0, 0.21, 0)); e.add(em(new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 10, 0, 7, 0, Math.PI / 2), M.red), 0, 0.42, 0)); e.add(em(cyl(0.02, 0.07, M.cromo, 10), 0, 0.53, 0)); e.add(em(box(0.11, 0.02, 0.03, M.black), 0.03, 0.57, 0));
    e.add(curva([[0, 0.52, 0.02], [0.1, 0.5, 0.05], [0.12, 0.3, 0.06], [0.1, 0.16, 0.05]], 0.01, M.borracha, 16)); e.position.set(-1.55, 0.95, -4.76); add(e); add(em(box(0.22, 0.05, 0.02, M.galv), -1.55, 1.2, -4.86)); }
  label('Painel de operação', new THREE.Vector3(-4.8, 2.72, -4.3), 'small');
  const pLabel = label('Pressão', new THREE.Vector3(1.6, Y_DIS + 0.55, Z_DIS), 'big');
  label('Reservatório', new THREE.Vector3(-9.0, 6.2, -1.6), 'small');

  // ---------------------------------------------------------------- A casa de bombas fechada (paredes laterais, parede da frente com a porta, laje): só aparece para quem está DENTRO
  // Na tela do PC a câmera olha de fora, pela frente: ali a casa fica em corte, só com a parede do fundo. De óculos (e no espelho) ela está sempre inteira,
  // porque a pessoa entra, sai para o pátio e olha para todos os lados.
  const predio = new THREE.Group(); predio.userData.caixa = { x0: CASA.x0 + 0.1, x1: CASA.x1 - 0.1, z0: CASA.z0 + 0.1, z1: CASA.z1 - 0.1, y1: ALT_PAREDE }; vivo(predio);
  const patioVR = new THREE.Group(); vivo(patioVR);          // o lado da frente da cerca: ficaria entre a câmera do PC e a cena
  { const comp = CASA.z1 - CASA.z0, zc = (CASA.z0 + CASA.z1) / 2, H = ALT_PAREDE, mp = (l) => mat(0xffffff, { map: texParede(l, H), roughness: 0.9, metalness: 0, envMapIntensity: 0.5 });
    const matFora = mat(0xd6d2c6, { roughness: 0.92, metalness: 0 }), matLaje = mat(0xbdbdb6, { roughness: 0.9, metalness: 0 }), matPorta = mat(0x8e1b1b, { roughness: 0.45, metalness: 0.35 });
    // paredes laterais: face de dentro pintada (com barra), face de fora em reboco
    for (const s of [-1, 1]) { const x = s < 0 ? CASA.x0 : CASA.x1;
      const pi = new THREE.Mesh(new THREE.PlaneGeometry(comp - 0.2, H), mp(comp)); pi.rotation.y = -s * Math.PI / 2; pi.position.set(x - s * (CASA.e / 2 + 0.001), H / 2, zc + 0.02); predio.add(pi);
      predio.add(em(box(CASA.e, H, comp + 0.25, matFora), x, H / 2, zc - 0.03));
      // veneziana de ventilação permanente, no alto (dos dois lados da parede)
      for (const f of [-1, 1]) { predio.add(em(box(0.03, 0.62, 1.3, M.galv), x + f * (CASA.e / 2 + 0.012), 3.75, 1.6)); for (let i = 0; i < 8; i++) predio.add(em(box(0.03, 0.035, 1.2, M.ferro), x + f * (CASA.e / 2 + 0.03), 3.5 + i * 0.07, 1.6)); } }
    // parede da frente, com o vão da porta corta-fogo (abre para fora, direto para o pátio)
    const XP = 4.9, LP = 1.0, AP = 2.15, zf = CASA.z1, larg = CASA.x1 - CASA.x0;
    for (const [x0, x1, y0, y1] of [[CASA.x0, XP - LP / 2, 0, H], [XP + LP / 2, CASA.x1, 0, H], [XP - LP / 2, XP + LP / 2, AP, H]]) predio.add(em(box(x1 - x0, y1 - y0, CASA.e, matFora), (x0 + x1) / 2, (y0 + y1) / 2, zf));
    { const tf = texParede(larg, H); for (const [x0, x1, y0, y1] of [[CASA.x0, XP - LP / 2, 0, H], [XP + LP / 2, CASA.x1, 0, H]]) { const g = new THREE.PlaneGeometry(x1 - x0 - 0.1, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (x0 + uv.getX(i) * (x1 - x0)) / larg);
        const pl = new THREE.Mesh(g, mat(0xffffff, { map: tf, roughness: 0.9, metalness: 0, envMapIntensity: 0.5 })); pl.rotation.y = Math.PI; pl.position.set((x0 + x1) / 2, H / 2, zf - CASA.e / 2 - 0.001); predio.add(pl); } tf.repeat.set(larg / 7, 1); }
    predio.add(em(box(LP, AP, 0.055, matPorta), XP, AP / 2, zf)); for (const s of [-1, 1]) predio.add(em(box(0.06, AP + 0.06, CASA.e + 0.04, M.ferro), XP + s * (LP / 2 + 0.03), AP / 2, zf)); predio.add(em(box(LP + 0.12, 0.06, CASA.e + 0.04, M.ferro), XP, AP + 0.03, zf));
    predio.add(em(box(0.8, 0.04, 0.05, M.cromo), XP, 1.02, zf - 0.07)); predio.add(em(box(0.035, 0.16, 0.06, M.cromo), XP - 0.38, 1.05, zf + 0.06));                 // barra antipânico (dentro) e puxador (fora)
    for (const y of [0.3, 1.1, 1.9]) predio.add(em(cyl(0.016, 0.11, M.cromo, 8), XP + LP / 2 - 0.01, y, zf + 0.04));
    const placa = (txt, sub, w, h, bg, x, y, z, ry) => { const t = tela(1024, Math.round((1024 * h) / w), (c, W, Hh) => { c.fillStyle = bg; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(12, 12, W - 24, Hh - 24); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 ${Math.round(Hh * (sub ? 0.3 : 0.5))}px Arial, sans-serif`; c.fillText(txt, W / 2, sub ? Hh * 0.36 : Hh / 2 + 4); if (sub) { c.font = `600 ${Math.round(Hh * 0.15)}px Arial, sans-serif`; c.fillText(sub, W / 2, Hh * 0.72); } }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); pl.position.set(x, y, z); pl.rotation.y = ry; predio.add(pl); };
    placa('CASA DE BOMBAS DE INCÊNDIO', 'ACESSO RESTRITO · MANTENHA A PORTA FECHADA', 2.4, 0.5, '#a3171c', XP - 2.1, 2.55, zf + CASA.e / 2 + 0.004, 0);
    placa('SAÍDA', '', 0.6, 0.2, '#12833f', XP, AP + 0.26, zf - CASA.e / 2 - 0.004, Math.PI);
    // laje de cobertura, com beiral, vigas por baixo e luminárias herméticas acesas
    predio.add(em(box(larg + 0.9, 0.18, comp + 0.9, matLaje), XC_CASA, H + 0.09, zc)); predio.add(em(box(larg + 0.96, 0.1, comp + 0.96, M.galv), XC_CASA, H + 0.23, zc));
    for (const x of [-1.7, 2.9]) predio.add(em(box(0.2, 0.4, comp - 0.2, matLaje), x, H - 0.2, zc));
    const matLuz = new THREE.MeshBasicMaterial({ color: 0xfff8e6, toneMapped: false });
    for (const x of [-4.2, 0.6, 5.3]) for (const z of [-2.6, 1.6]) { predio.add(em(box(1.3, 0.07, 0.16, M.galv), x, H - 0.035, z)); predio.add(em(box(1.22, 0.02, 0.11, matLuz), x, H - 0.08, z)); }
    predio.add(em(box(0.34, 0.12, 0.08, M.branco), XP - 1.1, 2.6, zf - CASA.e / 2 - 0.04)); for (const s of [-1, 1]) predio.add(em(cyl(0.045, 0.03, matLuz, 12), XP - 1.1 + s * 0.09, 2.6, zf - CASA.e / 2 - 0.085).rotateX(Math.PI / 2));   // bloco de iluminação de emergência
    // passagens dos tubos pela parede (colarinhos de vedação)
    for (const [x, y, z, r] of [[CASA.x0, Y_SUC, Z_SUC, 0.2], [CASA.x1, Y_DIS, Z_DIS, 0.17]]) for (const f of [-1, 1]) predio.add(em(cyl(r + 0.09, 0.02, M.ferro, 24), x + f * (CASA.e / 2 + 0.01), y, z).rotateZ(Math.PI / 2));
    scene.add(predio); predio.visible = !!vr;
    // pátio de utilidades, cercado (área reservada da fábrica): alambrado no fundo e nas laterais; na frente, o portão
    const texTela = tela(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = 'rgba(120,128,128,1)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(32, 64); c.closePath(); c.stroke(); });
    const cerca = (x0, z0, x1, z1, g) => { const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(-(z1 - z0), x1 - x0), t = texTela.clone(); t.needsUpdate = true; t.repeat.set(L / 0.12, 2.1 / 0.12);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.1), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 })); m.position.set((x0 + x1) / 2, 1.05, (z0 + z1) / 2); m.rotation.y = ang; g.add(m);
      const n = Math.max(1, Math.round(L / 2.5)); for (let i = 0; i <= n; i++) g.add(em(cyl(0.035, 2.3, M.galv, 8), x0 + ((x1 - x0) * i) / n, 1.15, z0 + ((z1 - z0) * i) / n)); g.add(barra([x0, 2.12, z0], [x1, 2.12, z1], 0.02, M.galv, 6)); };
    const PX0 = -14, PX1 = 13, PZ0 = -7.2, PZ1 = 12.2, gp = new THREE.Group(); vivo(gp);
    cerca(PX0, PZ0, PX1, PZ0, gp); cerca(PX0, PZ0, PX0, PZ1, gp); cerca(PX1, PZ0, PX1, PZ1, gp); scene.add(gp);
    cerca(PX0, PZ1, 1.5, PZ1, patioVR); cerca(5.5, PZ1, PX1, PZ1, patioVR); cerca(1.5, PZ1, 5.5, PZ1, patioVR);
    { const t = tela(1024, 256, (c, W, Hh) => { c.fillStyle = '#f2c200'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#111'; c.lineWidth = 10; c.strokeRect(10, 10, W - 20, Hh - 20); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 84px Arial'; c.fillText('ÁREA RESTRITA', W / 2, 92); c.font = '600 50px Arial'; c.fillText('BOMBAS DE INCÊNDIO · SÓ PESSOAL AUTORIZADO', W / 2, 184); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })); pl.position.set(3.5, 1.55, PZ1 - 0.02); patioVR.add(pl); }
    scene.add(patioVR); patioVR.visible = !!vr;
    // a fábrica: a casa de bombas fica à parte dela, num canto do terreno (pátio de utilidades). Prédio principal ao fundo, ala lateral à esquerda,
    // muro de divisa à direita e a rua interna na frente. Nada disso faz sombra nem entra na fusão: é cenário.
    const fab = new THREE.Group(); vivo(fab);
    const texChapa = (rx) => tela(128, 64, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 206 + Math.round(16 * Math.sin((x / w) * Math.PI * 2 * 4)); c.fillStyle = `rgb(${v},${v + 2},${v + 3})`; c.fillRect(x, 0, 1, h); } }, { rep: [rx, 1] });
    const matBase = mat(0x8d9494, { roughness: 0.9, metalness: 0 }), matFaixa = mat(0x1f4f86, { roughness: 0.5, metalness: 0.3 }), matCx = mat(0x2b3138, { roughness: 0.5, metalness: 0.5 });
    const matVidro = mat(0x29465c, { roughness: 0.08, metalness: 0.9, envMapIntensity: 1.4 }), matPortao = mat(0xffffff, { map: tela(64, 256, (c, w, h) => { for (let y = 0; y < h; y++) { const v = 168 + Math.round(34 * Math.sin((y / h) * Math.PI * 2 * 22)); c.fillStyle = `rgb(${v},${v + 3},${v + 6})`; c.fillRect(0, y, w, 1); } }), roughness: 0.45, metalness: 0.6 });
    /** fachada voltada para +z: corpo em chapa nervurada, base de alvenaria, faixa de janelas, platibanda na cor da empresa */
    function galpao(g, x0, x1, zFrente, prof, alt) {
      const L = x1 - x0, xc = (x0 + x1) / 2;
      g.add(em(box(L, alt, prof, mat(0xffffff, { map: texChapa(L / 1.1), roughness: 0.55, metalness: 0.35 })), xc, alt / 2, zFrente - prof / 2));
      g.add(em(box(L + 0.1, 1.2, 0.16, matBase), xc, 0.6, zFrente + 0.03)); g.add(em(box(L + 0.3, 1.15, prof + 0.3, matFaixa), xc, alt - 0.35, zFrente - prof / 2)); g.add(em(box(L + 0.4, 0.12, prof + 0.4, M.galv), xc, alt + 0.28, zFrente - prof / 2));
      for (let x = x0 + 3.2; x < x1 - 3; x += 6.4) { g.add(em(box(4.6, 1.5, 0.1, matCx), x, alt - 2.6, zFrente + 0.03)); g.add(em(box(4.4, 1.3, 0.1, matVidro), x, alt - 2.6, zFrente + 0.06)); for (const dx of [-1.1, 0, 1.1]) g.add(em(box(0.06, 1.3, 0.1, matCx), x + dx, alt - 2.6, zFrente + 0.08)); }
    }
    function doca(g, x, z, larg = 4.4, alt = 4.6) { g.add(em(box(larg + 0.4, alt + 0.3, 0.2, matCx), x, (alt + 0.3) / 2, z + 0.04)); const p = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), matPortao); p.position.set(x, alt / 2, z + 0.15); g.add(p);
      for (const s of [-1, 1]) { g.add(em(cyl(0.09, 1.0, M.yellow, 12), x + s * (larg / 2 + 0.5), 0.5, z + 1.1)); g.add(em(cyl(0.092, 0.12, M.ferro, 12), x + s * (larg / 2 + 0.5), 0.72, z + 1.1)); } }
    const ZF = -15, HF = 10.5;
    galpao(fab, -22, 46, ZF, 34, HF);
    for (const x of [-15.5, 16.5, 29.5]) doca(fab, x, ZF);
    // entrada de pessoas com marquise, e o letreiro da empresa na platibanda
    fab.add(em(box(1.9, 2.3, 0.12, matCx), 9.8, 1.15, ZF + 0.05)); fab.add(em(box(1.7, 2.1, 0.1, matVidro), 9.8, 1.1, ZF + 0.09)); fab.add(em(box(3.2, 0.14, 1.5, matFaixa), 9.8, 2.6, ZF + 0.75)); for (const s of [-1, 1]) fab.add(em(cyl(0.04, 2.55, M.galv, 8), 9.8 + s * 1.45, 1.275, ZF + 1.4));
    { const t = tela(2048, 256, (c, w, h) => { c.fillStyle = '#1f4f86'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(70, 200); c.lineTo(70, 96); c.lineTo(130, 136); c.lineTo(130, 96); c.lineTo(190, 136); c.lineTo(190, 60); c.lineTo(226, 60); c.lineTo(226, 200); c.closePath(); c.fill();
        c.textBaseline = 'middle'; c.font = '700 150px Arial, sans-serif'; c.fillText('INDÚSTRIA', 280, 122); c.font = '500 64px Arial, sans-serif'; c.fillText('UNIDADE FABRIL · PRODUÇÃO', 1150, 134); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.15), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); pl.position.set(1.0, HF - 0.35, ZF + 0.165); fab.add(pl); }
    for (const x of [-12, 4, 20, 36]) { fab.add(em(cyl(0.7, 0.5, M.galv, 16), x, HF + 0.6, ZF - 9)); fab.add(em(new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 8, 0, 7, 0, Math.PI / 2), M.galv), x, HF + 0.85, ZF - 9)); }    // exaustores no telhado
    // ala lateral (à esquerda do pátio), de frente para +x
    { const ala = new THREE.Group(); galpao(ala, -16, 30, 0, 22, 8.6); doca(ala, 14, 0); ala.rotation.y = Math.PI / 2; ala.position.set(-24, 0, 0); fab.add(ala); }
    // muro de divisa à direita, com pilaretes, e a rua interna na frente (com meio-fio e faixa)
    fab.add(em(box(0.22, 2.7, 62, mat(0xc9c6bb, { roughness: 0.95, metalness: 0 })), 24, 1.35, 14)); for (let z = -15; z <= 45; z += 4) fab.add(em(box(0.34, 2.9, 0.34, matBase), 24, 1.45, z)); fab.add(em(box(0.34, 0.08, 62, matBase), 24, 2.74, 14));
    { const rua = new THREE.Mesh(new THREE.PlaneGeometry(48, 8), mat(0x4a4d50, { roughness: 0.95, metalness: 0 })); rua.rotation.x = -Math.PI / 2; rua.position.set(0, 0.004, 18.6); fab.add(rua);
      for (const z of [14.5, 22.7]) fab.add(em(box(48, 0.14, 0.2, mat(0xb9bbb5, { roughness: 0.9 })), 0, 0.07, z)); for (let x = -22; x < 23; x += 3) fab.add(em(box(1.5, 0.006, 0.14, M.faixa), x, 0.008, 18.6)); }
    scene.add(fab); }

  // ---------------------------------------------------------------- Fusão do que é fixo: uma malha por material (o celular agradece)
  (function fundir(raiz) {
    raiz.updateMatrixWorld(true);
    const porMat = new Map(), tirar = [];
    raiz.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      for (let p = o; p && p !== raiz.parent; p = p.parent) if (p.userData && p.userData.vivo) return;
      const g0 = o.geometry; if (!g0.attributes.position || !g0.attributes.normal) return;
      const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(o.matrixWorld);
      if (!porMat.has(o.material)) porMat.set(o.material, []);
      porMat.get(o.material).push(g); tirar.push(o);
    });
    for (const o of tirar) { o.parent.remove(o); o.geometry.dispose(); }
    for (const [m, lista] of porMat) {
      let n = 0; for (const g of lista) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let k = 0;
      for (const g of lista) { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(G, m); mesh.castShadow = !m.transparent; mesh.receiveShadow = true; scene.add(mesh);
    }
  })(fixo);

  // ---------------------------------------------------------------- Motor: o desenho CAD (motor de indução, gaiola de esquilo) convertido para malha leve
  let carregou = false;
  const MAT_MOTOR = { pintura: M.motorAzul, defletora: M.motorPreto, borracha: M.borracha, parafuso: M.motorParaf, prensa: M.motorPrensa, placa: M.motorPlaca, eixo: M.motorEixo, ventilador: M.motorPreto };
  function montaMotores(cab, buf) {
    const partes = cab.grupos.map((gr) => {
      const q = new Uint16Array(buf, gr.pos, gr.verts * 3), pos = new Float32Array(gr.verts * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = cab.min[i % 3] + q[i] * cab.passo;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, gr.nor, gr.verts * 3), 3, true));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, gr.idx, gr.tris * 3), 1));
      return { g, gr };
    });
    const texPlaca = tela(512, 240, (c, w, h) => { c.fillStyle = '#cfd2d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#30343a'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#1b1e22'; c.textBaseline = 'middle';
      c.font = '700 34px Arial'; c.fillText('MOTOR DE INDUÇÃO TRIFÁSICO', 22, 42); c.font = '26px Arial'; ['3~   60 Hz   IP55   Isol. F', '220/380 V   Δ/Y   1770 rpm', 'Regime S1   FS 1,15   Cat. N'].forEach((t, i) => c.fillText(t, 22, 98 + i * 46)); });
    texPlaca.wrapS = texPlaca.wrapT = THREE.ClampToEdgeWrapping;
    for (const e of motores) {
      for (const { g, gr } of partes) { const m = new THREE.Mesh(g, MAT_MOTOR[gr.nome] || M.dark); m.castShadow = true; m.receiveShadow = true; (gr.gira ? e.gira : e.g).add(m); }
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.026), new THREE.MeshStandardMaterial({ map: texPlaca, roughness: 0.35, metalness: 0.6 })); pl.position.set(0, 0.12, 0.0493); e.g.add(pl);
    }
  }
  function motorReserva() {     // se o arquivo do motor não chegar: um motor simples, para a cena nunca ficar sem motor
    for (const e of motores) { const c = cyl(0.1, 0.33, M.motorAzul, 32); c.rotation.x = Math.PI / 2; c.position.z = -0.03; c.castShadow = true; e.g.add(c); const x = cyl(0.014, 0.42, M.motorEixo, 12); x.rotation.x = Math.PI / 2; e.gira.add(x); e.g.add(em(box(0.096, 0.05, 0.096, M.motorAzul), 0, 0.12, 0)); }
  }
  (async () => {
    try {
      const cab = await (await fetch(new URL('../models/motor.json', import.meta.url))).json();
      const buf = await (await fetch(new URL('../models/motor.bin', import.meta.url))).arrayBuffer();
      montaMotores(cab, buf);
    } catch (e) { console.warn('Motor 3D: não consegui carregar o desenho; usando o motor simples.', e); motorReserva(); }
    carregou = true;
  })();

  // ---------------------------------------------------------------- Interação (só na tela do PC; no óculos é pelo olhar, no vr.js)
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function rayFrom(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function pickAt(ev) {
    rayFrom(ev);
    const hits = ray.intersectObjects([hvHit, ...interactive], false);
    return hits.length ? hits[0] : null;
  }
  let downAt = null;
  let held = null; // botoeira pressionada
  const release = () => {
    if (held) { onAction?.({ type: 'button', name: held, value: false }); held = null; }
    controls.enabled = !vr && !esp;
  };
  if (!vr) {
    renderer.domElement.addEventListener('pointerdown', (e) => {
      downAt = [e.clientX, e.clientY];
      const h = pickAt(e);
      if (h && h.object.userData.kind === 'button') {
        controls.enabled = false;
        held = h.object.userData.name;
        onAction?.({ type: 'button', name: held, value: true });
      }
    });
    renderer.domElement.addEventListener('pointerup', (e) => {
      const wasHeld = !!held;
      release();
      if (wasHeld || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
      const h = pickAt(e);
      if (!h) return;
      if (h.object === hvHit) { onHydrantToggle?.(); return; }
      const u = h.object.userData;
      if (u.kind === 'selector') {
        const center = new THREE.Vector3(); h.object.getWorldPosition(center);
        const dir = h.point.x < center.x ? -1 : 1;
        const i = Math.max(0, u.vals.indexOf(S?.panel[u.name] ?? '0'));
        const j = Math.min(u.vals.length - 1, Math.max(0, i + dir));
        if (j !== i) onAction?.({ type: 'selector', name: u.name, value: u.vals[j] });
      }
    });
    renderer.domElement.addEventListener('pointerleave', release);
    renderer.domElement.addEventListener('pointermove', (e) => { if (!held) renderer.domElement.style.cursor = pickAt(e) ? 'pointer' : 'grab'; });
  }

  const VIEWS = {
    geral: [[7.5, 7, 12.5], [0.8, 1.2, -0.6]],
    bombas: [[1.9, 3.1, 6.0], [0.4, 1.05, -0.4]],
    hidrante: [[11.8, 3.0, 6.3], [7.9, 1.4, 0.9]],
    painel: [[-4.8, 1.4, -1.25], [-4.8, 1.28, -4.4]],
  };
  let tween = null;
  function goTo(pos, target, dur = 0.9) {
    tween = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...target) };
  }
  function goView(name, dur) {
    const v = VIEWS[name]; if (!v) return;
    goTo(v[0], v[1], dur);
  }

  // ---------------------------------------------------------------- Laço
  let S = null;
  let visible = true, parado = false;
  let esp = null, espVolta = null;                       // espelho do óculos: a câmera desta tela persegue a cabeça de quem está de óculos
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0.01 });
  io.observe(host);
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); labels.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  let last = performance.now();
  const fmt = (v, d = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

  function passo(dt, now) {
    if (tween && !esp) {
      tween.t = Math.min(1, tween.t + dt / (tween.dur || 0.9));
      const k = tween.t < 0.5 ? 2 * tween.t * tween.t : 1 - Math.pow(-2 * tween.t + 2, 2) / 2;
      camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
      if (tween.t >= 1) tween = null;
    }
    if (S) {
      const sp = { jockey: S.jockeySpeed, main1: S.ssw[0].speed, main2: S.ssw[1].speed };
      const dirJ = S.jockeyLink?.reverse ? -1 : 1;
      for (const [k, r] of Object.entries(rotors)) {
        // sentido de giro: jockey com fases trocadas; principais com sequência invertida sem a proteção PHASE SEQ
        const dir = k === 'jockey' ? dirJ : (S.ssw[k === 'main1' ? 0 : 1].reverse ? -1 : 1);
        r.angle += sp[k] * dt * Math.PI * 2 * 5 * dir;
        if (r.vertical) r.rotor.rotation.y = r.angle; else r.rotor.rotation.z = r.angle;
        r.mot.gira.rotation.z = -r.angle;                // eixo e ventilador do motor giram junto com o acoplamento
        const fl = S.flows[k];
        r.flowS.speed = fl > 0.01 ? 0.6 + fl * 1.5 : 0;
        r.flowD.speed = r.flowS.speed;
      }
      const totalIn = S.flows.jockey + S.flows.main1 + S.flows.main2;
      sucFlow.speed = totalIn > 0.01 ? 0.5 + totalIn : 0;
      disFlow.speed = S.flows.out > 0.05 || totalIn > 0.01 ? 0.5 + Math.max(S.flows.out, totalIn) : 0;
      animSpray(dt, S.process.hydrant, S.pressure);
    }
    flowMarkers.forEach((f) => animFlow(f, dt));
    if (vr) { vr.quadro(dt, now); return; }              // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (esp) { tween = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } } else controls.update();
    { const c = predio.userData.caixa, p = esp ? esp.p : camera.position; predio.visible = !!esp || (p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1 && p.y < c.y1); patioVR.visible = !!esp; }
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (parado || !visible || document.hidden) return;
    passo(dt, now);
  }
  requestAnimationFrame(frame);

  const mundo = (obj, x, y, z) => obj.localToWorld(new THREE.Vector3(x, y, z));
  return {
    goView,
    goTo,
    setLabels(on) { labels.domElement.style.display = on && !vr ? '' : 'none'; },
    update(sim) {
      S = sim;
      const s0 = sim.ssw[0], s1 = sim.ssw[1];
      const st = (s) => (s.fault ? 'erro' : s.state === 'accel' ? 'acelerando' : s.state === 'decel' ? 'desacelerando' : s.state === 'run' ? 'by-pass' : 'parada');
      rotors.main1.label.sub.textContent = `${fmt(s0.speed * 100)} % · ${fmt(s0.currentA, 1)} A · ${st(s0)}`;
      rotors.main2.label.sub.textContent = `${fmt(s1.speed * 100)} % · ${fmt(s1.currentA, 1)} A · ${st(s1)}`;
      rotors.jockey.label.sub.textContent = sim.jockeySpeed > 0.05 ? `${fmt(sim.jockeySpeed * 100)} %${sim.jockeyLink?.reverse ? ' · invertida' : ''}` : (sim.jockeyLink?.wired ? 'parada' : 'motor desligado do painel');
      [rotors.main1, rotors.main2, rotors.jockey].forEach((r, i) => r.label.el.classList.toggle('on', [s0.speed, s1.speed, sim.jockeySpeed][i] > 0.05));
      pLabel.el.querySelector('b').textContent = `${fmt(sim.pressure, 2)} bar`;
      pLabel.sub.textContent = `${fmt(sim.pressure * KGF, 2)} kgf/cm²`;
      hydLabel.sub.textContent = sim.process.hydrant > 0 ? `aberto ${fmt(sim.process.hydrant)} % · clique para fechar` : 'fechado · clique para abrir';
      hydLabel.el.classList.toggle('on', sim.process.hydrant > 0);
      ['PJ', 'PB'].forEach((n) => {
        const c = sim.pressostats[n].closed;
        pss[n].led.material.emissive.setHex(c ? 0x39c463 : 0x000000);
        pss[n].led.material.color.setHex(c ? 0x39c463 : 0x555555);
      });
      sim.lamps.forEach((on, i) => { const l = lampSlots[i]; if (!l) return; l.m.emissive.setHex(on ? LAMP_COL[i] : 0x000000); l.m.emissiveIntensity = on ? 1.15 : 0; l.m.color.setHex(on ? LAMP_COL[i] : (LAMP_COL[i] === 0xff3b2f ? 0x5a1d1a : 0x1f4a2a)); l.halo.opacity = on ? 0.38 : 0; });
      Object.entries(knobs3d).forEach(([n, k]) => { const i = k.vals.indexOf(sim.panel[n]); k.knob.rotation.z = -(i - 1) * Math.PI / 4; });
      Object.entries(btns3d).forEach(([n, b]) => { b.cap.position.z = sim.buttons[n] ? 0.262 : 0.276; });
      if (Math.abs(sim.pressure - gaugeShown) > 0.03) { gaugeShown = sim.pressure; drawGauge(sim.pressure); }
      instrLabel.sub.textContent = `manômetro ${fmt(sim.pressure, 1)} bar · PJ ${sim.pressostats.PJ.closed ? 'fechado' : 'aberto'} · PB ${sim.pressostats.PB.closed ? 'fechado' : 'aberto'}`;
    },

    // ------------------------------------------------------------ o que a realidade virtual, o espelho e os testes usam
    canvas: renderer.domElement,
    /** true quando o desenho do motor já chegou (ou a reserva entrou): a página do celular só libera o botão Entrar depois disso */
    pronto: () => carregou,
    /** liga e desliga o que só serve de apoio: 'rotulos' (HTML, só na tela do PC) e 'fluxo' (setas de fluxo nos tubos) */
    opcao(nome, on) { if (nome === 'rotulos') this.setLabels(on); else if (nome === 'fluxo') comFluxo = !!on; },
    /** só para teste e foto: para o laço e avança quadros à mão */
    parar(on) { parado = !!on; last = performance.now(); },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) passo(ms / 1000, performance.now()); },
    tres: { THREE, cena: scene, renderer, camera, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    /** espelho do óculos: pose = { p: [x, y, z], q: [x, y, z, w], fov }; null devolve a câmera de antes */
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controls.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controls.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controls.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      controls.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    /** pontos da cena que o óculos usa (em metros, no mundo): comandos do painel, volante do hidrante e onde prender as etiquetas */
    alvos() {
      const sel = {}, bot = {};
      for (const [n, k] of Object.entries(knobs3d)) sel[n] = { pos: mundo(pnl, k.x, k.y, 0.3), vals: k.vals, nomes: k.labels };
      for (const [n, b] of Object.entries(btns3d)) bot[n] = mundo(pnl, b.x, b.y, 0.3);
      return { painel: mundo(pnl, 0, 1.2, 0.24), seletores: sel, botoes: bot, hidrante: hvWheel.position.clone(),
        etiquetas: { main1: new THREE.Vector3(-0.6, 2.05, 0.9), main2: new THREE.Vector3(2.8, 2.05, 0.9), jockey: new THREE.Vector3(-3.6, 2.75, -0.4), pressao: new THREE.Vector3(5.2, Y_DIS + 1.55, Z_DIS), hidrante: new THREE.Vector3(X_HID, 2.3, 2.05) } };
    },
  };
}
