// Estação de bombeamento TQ-01 em 3D (three.js), animada pelo estado do simulador.
// Escala real: 1 unidade = 1 metro. A mesma função monta a cena da tela do PC e a do óculos (parâmetro vr).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { criarGalpao } from './galpao3d.js';
import { texConcreto, texEscovado, texOndas, texBrilho, tubo, flange, suporteDePiso, sextavado, fundir } from './p3d-util.js';

const fmt = (v, d = 1) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const MOTOR_GLB = new URL('../assets/motor-inducao.glb', import.meta.url).href;

/**
 * host: elemento que recebe o desenho · onAction: comandos do clique (tela do PC)
 * vr: null na tela do PC; na página do óculos, { leve, pixelRatio, quadro(dt em s, t em ms) } — quem desenha é a página do óculos.
 */
export function createProcess3D(host, { onAction } = {}, vr = null) {
  // ---------------------------------------------------------------- Renderizadores
  const leve = !!(vr && vr.leve);
  const renderer = new THREE.WebGLRenderer({ antialias: !leve, powerPreference: 'high-performance', preserveDrawingBuffer: !vr });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !leve;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'p3d-labels';
  host.appendChild(labels.domElement);
  if (vr) labels.domElement.style.display = 'none';   // no óculos as etiquetas são feitas pela página do óculos

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc9d3da);
  scene.fog = new THREE.Fog(0xc9d3da, 34, 78);
  const G = criarGalpao(THREE, { mergeGeometries, aniso: vr ? 4 : 8, simples: !!vr });      // galpão industrial: piso, paredes, estrutura, utilidades e sinalização
  scene.environment = G.ambiente(renderer);                                   // reflexos de galpão com luminárias LED no inox e no epóxi
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = !vr;
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 0.5; controls.maxDistance = 30; controls.maxPolarAngle = Math.PI * 0.49;
  const CAMS = {
    geral: { pos: [1.7, 2.9, 7.0], tgt: [-0.35, 2.0, -1.6] },   // de dentro do galpão, na altura de um mezanino: cabe a estação inteira
    tanque: { pos: [5.6, 3.8, 3.2], tgt: [2.6, 2.0, -1.6] },
    bomba: { pos: [-0.75, 1.15, 1.25], tgt: [-2.2, 0.42, -0.5] },
    quadro: { pos: [7.2, 1.5, -2.6], tgt: [6.6, 1.25, -4.5] },
  };
  let camTarget = null;
  function setCamera(name) { const c = CAMS[name] || CAMS.geral; camTarget = { pos: new THREE.Vector3(...c.pos), tgt: new THREE.Vector3(...c.tgt), t: 0 }; }
  camera.position.set(...CAMS.geral.pos); controls.target.set(...CAMS.geral.tgt);

  // ---------------------------------------------------------------- Luzes
  scene.add(new THREE.HemisphereLight(0xf4f9ff, 0x59636c, 0.55));
  const sun = new THREE.DirectionalLight(0xfffaf2, 2.5);
  sun.position.set(6, 15, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.45); fill.position.set(-10, 6, -4); scene.add(fill);

  // ---------------------------------------------------------------- Materiais
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.15 }, o));
  const escovH = texEscovado([3, 2]), escovV = texEscovado([2, 2], true);
  const M = {
    pipe: mat(0x2a62a8, { roughness: 0.42, metalness: 0.35 }),                       // tubulação de água: aço pintado de azul
    flange: mat(0x25568f, { roughness: 0.45, metalness: 0.4 }),
    parafuso: mat(0xb9bdc0, { roughness: 0.36, metalness: 0.95 }),                   // aço zincado
    junta: mat(0x17191a, { roughness: 0.9, metalness: 0 }),
    pump: mat(0x1f5fa8, { roughness: 0.5, metalness: 0.3 }),                         // ferro fundido pintado
    inox: mat(0xd3d8dc, { roughness: 0.58, metalness: 0.95, roughnessMap: escovH, envMapIntensity: 1.15 }),  // costado do tanque
    inoxV: mat(0xd6dbde, { roughness: 0.5, metalness: 0.95, roughnessMap: escovV, envMapIntensity: 1.15 }),
    steel: mat(0xc3c7c2, { roughness: 0.3, metalness: 0.85 }),
    galv: mat(0xa9aeb0, { roughness: 0.5, metalness: 0.85 }),                        // eletroduto e suportes galvanizados
    aco: mat(0x5b646b, { roughness: 0.6, metalness: 0.45 }),                         // aço carbono pintado de cinza
    dark: mat(0x3c444a, { roughness: 0.6, metalness: 0.4 }),
    base: mat(0x4a5258, { roughness: 0.65, metalness: 0.4 }),
    black: mat(0x1b1e20, { roughness: 0.6 }),
    borracha: mat(0x141516, { roughness: 0.9, metalness: 0 }),
    brass: mat(0xb08d3c, { roughness: 0.35, metalness: 0.85 }),
    white: mat(0xe9e9e4, { roughness: 0.5 }),
    amarelo: mat(0xf2c200, { roughness: 0.55, metalness: 0.1 }),
    vermelho: mat(0xb3261e, { roughness: 0.45, metalness: 0.2 }),
    panel: mat(0xc6c9c4, { roughness: 0.5, metalness: 0.3 }),                      // chapa pintada RAL 7035
    cromo: mat(0xe6e8ea, { roughness: 0.16, metalness: 1 }),
    concreto: mat(0xffffff, { roughness: 0.92, metalness: 0, map: texConcreto([1, 1], '#b9bfc2'), envMapIntensity: 0.6 }),
    concretoBase: mat(0xffffff, { roughness: 0.9, metalness: 0, map: texConcreto([1, 1], '#c3c8ca'), envMapIntensity: 0.6 }),
    faixa: mat(0xf0c419, { roughness: 0.8 }),
    vidro: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, clearcoat: 1 }),
    water: new THREE.MeshStandardMaterial({ color: 0x2b84d6, transparent: true, opacity: 0.85, roughness: 0.15, emissive: 0x0d47a1, emissiveIntensity: 0.25 }),
    flow: new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x1e88e5, emissiveIntensity: 0.9, roughness: 0.3 }),
    jato: new THREE.MeshStandardMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0.7, roughness: 0.1 }),
  };
  const MF = { flange: M.flange, parafuso: M.parafuso, junta: M.junta, aco: M.aco };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (r, h, m, seg = 32, r2) => new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r, r, h, seg), m);
  const up = new THREE.Vector3(0, 1, 0);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const interactive = [];           // objetos clicáveis
  const alvos = {};                 // posição de cada comando no mundo (para a página do óculos)
  const sombrear = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
  const add = (o, parent = scene) => { parent.add(sombrear(o)); return o; };
  const dyn = (o) => { o.userData.dyn = true; return o; };

  // ---------------------------------------------------------------- Piso, parede do fundo, faixas
  const PRED = { x0: -11, x1: 11, z0: -5, z1: 8.5, y1: 6.4 };   // o galpão, para quem olha de dentro
  const XB = -2.2;                                                  // eixo da motobomba
  const stripe = (x, z, w, d) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.faixa); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.003, z); s.receiveShadow = true; scene.add(s); };
  // o que se vê sempre: piso, parede do fundo com a estrutura e as utilidades, e as pinturas de piso
  const fixo = new THREE.Group(); fixo.userData.dyn = true; scene.add(fixo);
  (() => {
    const { x0, x1, z0, z1, y1 } = PRED, por = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; fixo.add(o); return o; };
    fixo.add(G.piso(x0, x1, z0, z1, '#626d76'));
    fixo.add(G.corredor(x0, x1, 3.05, 4.35));                                                                      // corredor de pedestres
    fixo.add(G.pintura(-8.3, 5.2, -3.45, 1.75, 0x34475a, 0.0015, 0.36), G.moldura(-8.3, 5.2, -3.45, 1.75, 0.07, 0xf2c200, 0.0035));   // área do processo em epóxi azul
    fixo.add(G.moldura(6.05, 7.15, -4.3, -3.3, 0.08, 'zebra', 0.004));                                              // área livre na frente do quadro
    const muro = por(G.parede(x0, x1, y1, { base: 1.1, janela: { y0: 5.0, y1: 5.95 }, corBase: 0x4a545c }), 0, 0, z0); void muro;
    for (const x of [x0 + 0.2, -5.0, 5.4, x1 - 0.2]) por(G.coluna(y1), x, 0, z0 + 0.17);
    por(G.tubovia(x0 + 0.4, x1 - 0.4, 4.35, 0), 0, 0, z0);
    por(G.placa('nome', ['ESTAÇÃO DE BOMBEAMENTO', 'TQ-01 · B-01'], 2.5, 0.66), -2.2, 3.1, z0 + 0.01);
    por(G.placa('obrig', ['USO OBRIGATÓRIO', 'CAPACETE · ÓCULOS', 'BOTA DE SEGURANÇA'], 0.62, 0.42), 8.05, 1.95, z0 + 0.01);
    por(G.placa('aviso', ['⚡ CUIDADO', 'PARTIDA AUTOMÁTICA'], 0.5, 0.3), -3.1, 1.95, z0 + 0.01);
    por(G.extintor(), 4.55, 0, z0); por(G.portaSaida(), 9.3, 0, z0);
    por(G.talha(4.6, { recuo: 1.7, queda: 0.5 }), XB, y1 - 0.42, -2.4);                                             // monovia para tirar a motobomba na manutenção
  })();

  // ---------------------------------------------------------------- Tubulação e fluxo
  function linha(pontos, r, m = M.pipe, opt) { const t = tubo(pontos, r, m, opt); add(t.grupo); return t.caminho; }
  function flangeEm(caminho, t, r) { const p = caminho.getPointAt(t), d = caminho.getTangentAt(t); add(flange(p, d, r, MF)); }
  const flowMarkers = [];
  const flowGeo = new THREE.ConeGeometry(0.02, 0.07, 10);
  function flowOn(path, r, spacing = 0.5) {
    const len = path.getLength(), n = Math.max(2, Math.floor(len / spacing)), list = [];
    for (let i = 0; i < n; i++) { const m = dyn(new THREE.Mesh(flowGeo, M.flow)); m.visible = false; scene.add(m); list.push(m); }
    const fm = { path, r, list, phase: 0, speed: 0 }; flowMarkers.push(fm); return fm;
  }
  let fluxoVisivel = true;
  function animFlow(fm, dt) {
    const on = fluxoVisivel && fm.speed > 0.02;
    fm.phase = (fm.phase + dt * fm.speed * 0.25) % 1;
    fm.list.forEach((m, i) => {
      m.visible = on; if (!on) return;
      const t = (i / fm.list.length + fm.phase) % 1;
      const p = fm.path.getPointAt(t), tg = fm.path.getTangentAt(t);
      const side = Math.abs(tg.y) > 0.9 ? V(0, 0, 1) : up;
      m.position.copy(p).addScaledVector(side, fm.r + 0.04); m.quaternion.setFromUnitVectors(up, tg);
    });
  }
  // ---------------------------------------------------------------- Rótulos (tela do PC)
  function label(text, pos, cls = '') {
    const d = document.createElement('div'); d.className = `p3d-tag ${cls}`; d.innerHTML = `<b>${text}</b><span></span>`;
    const o = new CSS2DObject(d); o.position.copy(pos); scene.add(o);
    return { o, el: d, sub: d.querySelector('span'), b: d.querySelector('b') };
  }
  function plateTex(lines, { w = 512, h = 144, bg = '#f6f6f1', fg = '#1b2125', size = 44, sub = 30, border = '#a5a99f' } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = border; c.lineWidth = 5; c.strokeRect(2.5, 2.5, w - 5, h - 5);
    c.fillStyle = '#9a9e96'; [[18, h / 2], [w - 18, h / 2]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${size}px Arial, sans-serif`;
    const n = lines.length;
    if (n <= 2) { c.fillText(lines[0], w / 2, lines[1] ? h * 0.38 : h / 2); if (lines[1]) { c.font = `${sub}px Arial, sans-serif`; c.fillStyle = '#3a4247'; c.fillText(lines[1], w / 2, h * 0.75); } }
    else lines.forEach((t, i) => { c.font = `${i === 0 ? 600 : 400} ${i === 0 ? size : sub}px Arial, sans-serif`; c.fillStyle = i === 0 ? fg : '#3a4247'; c.fillText(t, w / 2, h * (i + 0.7) / (n + 0.4)); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const placa = (lines, w, h, opts) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: plateTex(lines, opts), roughness: 0.6, metalness: 0.2 }));

  // ---------------------------------------------------------------- Reservatório inferior (concreto, nível constante)
  const cap = new THREE.Group(); cap.position.set(-6.2, 0, -1.6);
  const CW = 3, CH = 2.6, CD = 3, T = 0.22;
  [[0, -CD / 2 + T / 2, CW, T], [0, CD / 2 - T / 2, CW, T]].forEach(([x, z, w, d]) => { const m = box(w, CH, d, M.concreto); m.position.set(x, CH / 2, z); cap.add(m); });
  [[-CW / 2 + T / 2, 0, T, CD - 2 * T], [CW / 2 - T / 2, 0, T, CD - 2 * T]].forEach(([x, z, w, d]) => { const m = box(w, CH, d, M.concreto); m.position.set(x, CH / 2, z); cap.add(m); });
  const capFundo = box(CW - 2 * T, 0.2, CD - 2 * T, M.concreto); capFundo.position.y = 0.1; cap.add(capFundo);
  // respaldo (pingadeira) no topo das paredes
  [[0, -CD / 2 + T / 2, CW + 0.06, T + 0.06], [0, CD / 2 - T / 2, CW + 0.06, T + 0.06], [-CW / 2 + T / 2, 0, T + 0.06, CD + 0.06], [CW / 2 - T / 2, 0, T + 0.06, CD + 0.06]].forEach(([x, z, w, d]) => { const m = box(w, 0.05, d, M.concretoBase); m.position.set(x, CH + 0.025, z); cap.add(m); });
  const capVol = box(CW - 2 * T, 2.0, CD - 2 * T, mat(0x1d5f9e, { roughness: 0.3, transparent: true, opacity: 0.9 })); capVol.position.y = 1.2; cap.add(capVol);
  const ondas = texOndas([1.6, 1.6]);
  const capAgua = dyn(new THREE.Mesh(new THREE.PlaneGeometry(CW - 2 * T, CD - 2 * T), new THREE.MeshStandardMaterial({ color: 0x2f7bb0, transparent: true, opacity: 0.9, roughness: 0.08, metalness: 0.2, normalMap: ondas, normalScale: new THREE.Vector2(0.22, 0.22) })));
  capAgua.rotation.x = -Math.PI / 2; capAgua.position.y = 2.205; capAgua.receiveShadow = true; cap.add(capAgua);
  add(cap);
  // guarda-corpo no topo, faixa de identificação e placa
  { const e = 1.44, gc = G.guardaCorpo([[-e, -e], [-e, e], [e, e], [e, -e]], CH + 0.05, { fechado: true }); gc.position.set(-6.2, 0, -1.6); gc.userData.dyn = true; G.fundir(gc, { sombra: true }); scene.add(gc);
    const fx = new THREE.Group(); fx.userData.dyn = true; fx.position.set(-6.2, 0, -1.6); const mF = G.std(0x17457f, { roughness: 0.5, metalness: 0.05 });
    for (const [w, d, x, z] of [[CW + 0.012, 0.01, 0, CD / 2 + 0.002], [0.01, CD + 0.012, CW / 2 + 0.002, 0]]) fx.add(G.cx(w, 0.42, d, mF, x, 2.02, z));
    const pr = G.placa('nome', ['RESERVATÓRIO', 'SUCÇÃO DA B-01'], 1.5, 0.4); pr.position.set(0, 2.02, CD / 2 + 0.006); fx.add(pr); G.fundir(fx); scene.add(fx); }
  // abastecimento do reservatório: tubo que vem da parede e entra por cima, com registro de boia
  const abast = linha([[-7.2, 3.1, -5.0], [-7.2, 3.1, -2.4], [-7.2, 2.45, -2.4]], 0.03, M.pipe);
  flangeEm(abast, 0.05, 0.03);
  const boiaG = new THREE.Group(); boiaG.position.set(-7.2, 2.42, -2.4); boiaG.add(box(0.07, 0.07, 0.09, M.brass)); const hasteB = cyl(0.006, 0.34, M.brass, 6); hasteB.rotation.x = Math.PI / 2 - 0.35; hasteB.position.set(0, -0.06, 0.2); boiaG.add(hasteB); const bola = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), mat(0xc96a1b, { roughness: 0.4 })); bola.position.set(0, -0.13, 0.37); boiaG.add(bola); add(boiaG);
  const capLabel = label('Reservatório', V(-6.2, 3.4, -1.6), 'small');

  // ---------------------------------------------------------------- Tanque TQ-01 (2 m², 3 m)
  const TQ = { x: 2.6, z: -1.6, r: 0.8, h: 3.0 }, Y0 = 0.5, TOPO = Y0 + TQ.h;
  const tank = new THREE.Group(); tank.position.set(TQ.x, 0, TQ.z);
  // pés tubulares com sapata, chumbadores e travamento
  [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]].forEach(([x, z]) => {
    const l = cyl(0.05, Y0 - 0.012, M.aco, 16); l.position.set(x, 0.012 + (Y0 - 0.012) / 2, z); tank.add(l);
    const s = box(0.2, 0.012, 0.2, M.aco); s.position.set(x, 0.006, z); tank.add(s);
    for (const [dx, dz] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) { const b = sextavado(0.009, 0.012, M.parafuso); b.position.set(x + dx, 0, z + dz); tank.add(b); }
    const g = box(0.012, 0.16, 0.16, M.aco); g.position.set(x * 0.93, Y0 - 0.1, z * 0.93); g.rotation.y = Math.atan2(x, z); tank.add(g);
  });
  [[0, 0.55, 1.1, 0], [0, -0.55, 1.1, 0], [0.55, 0, 1.1, Math.PI / 2], [-0.55, 0, 1.1, Math.PI / 2]].forEach(([x, z, w, a]) => { const t = box(w, 0.04, 0.04, M.aco); t.position.set(x, 0.2, z); t.rotation.y = a; tank.add(t); });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(TQ.r, TQ.r, TQ.h, 64, 1, true), M.inox); shell.position.y = Y0 + TQ.h / 2; tank.add(shell);
  const bottom = cyl(TQ.r + 0.015, 0.03, M.inox, 64); bottom.position.y = Y0 - 0.015; tank.add(bottom);
  const saia = cyl(TQ.r + 0.02, 0.05, M.inox, 64); saia.position.y = Y0 + 0.025; tank.add(saia);
  // teto cônico baixo (chapa calandrada) com aba
  const perfilTeto = [[TQ.r + 0.03, -0.02], [TQ.r + 0.03, 0.0], [TQ.r, 0.012], [0.55, 0.075], [0.25, 0.125], [0.0, 0.15]].map(([r, y]) => new THREE.Vector2(r, y));
  const roof = new THREE.Mesh(new THREE.LatheGeometry(perfilTeto, 64), M.inoxV); roof.position.y = TOPO; tank.add(roof);
  const hTeto = (rho) => TOPO + 0.15 * (1 - Math.min(1, rho / TQ.r));   // altura da chapa do teto a uma distância do centro
  // cintas de reforço e cordões de solda
  for (let y = 1.0; y < TOPO; y += 1.0) { const ring = new THREE.Mesh(new THREE.TorusGeometry(TQ.r + 0.012, 0.018, 8, 72), M.inoxV); ring.rotation.x = Math.PI / 2; ring.position.y = Y0 + y - 0.5; tank.add(ring); }
  [0, Math.PI].forEach((a) => { const s = box(0.012, TQ.h, 0.006, M.inoxV); s.position.set(Math.sin(a + 0.5) * (TQ.r + 0.002), Y0 + TQ.h / 2, Math.cos(a + 0.5) * (TQ.r + 0.002)); s.rotation.y = a + 0.5; tank.add(s); });
  // placa de identificação do tanque
  const plTq = placa(['TQ-01', 'Água · 6 m³ · 2 m² × 3 m'], 0.34, 0.12, { w: 768, h: 270, size: 96, sub: 44 }); plTq.position.set(Math.sin(-0.2) * (TQ.r + 0.02), 1.75, Math.cos(-0.2) * (TQ.r + 0.02)); plTq.rotation.y = -0.2; plTq.userData.dyn = true; tank.add(plTq);
  const plTqB = box(0.36, 0.14, 0.008, M.steel); plTqB.position.set(Math.sin(-0.2) * (TQ.r + 0.012), 1.75, Math.cos(-0.2) * (TQ.r + 0.012)); plTqB.rotation.y = -0.2; tank.add(plTqB);
  // escada marinheiro com gaiola de proteção: dois montantes, degraus e suportes até o costado
  const escada = new THREE.Group(); const AE = -0.85;   // ângulo em torno do tanque (frente-esquerda)
  escada.rotation.y = AE; tank.add(escada);
  const AFAST = TQ.r + 0.2, LARG = 0.45, ALT = TOPO + 1.1;   // sobe 1,1 m acima do teto (corrimão de chegada)
  [-LARG / 2, LARG / 2].forEach((x) => { const m = box(0.05, ALT, 0.012, M.amarelo); m.position.set(x, ALT / 2, AFAST); escada.add(m); });
  for (let y = 0.3; y <= TOPO + 0.05; y += 0.3) { const d = cyl(0.0125, LARG, M.galv, 10); d.rotation.z = Math.PI / 2; d.position.set(0, y, AFAST); escada.add(d); }
  for (let y = 0.6; y < TOPO; y += 1.0) [-LARG / 2, LARG / 2].forEach((x) => { const sup = box(0.04, 0.008, AFAST - TQ.r + 0.02, M.amarelo); sup.position.set(x, y, (AFAST + TQ.r) / 2); escada.add(sup); });
  [-LARG / 2, LARG / 2].forEach((x) => { const c = box(0.05, 0.012, AFAST - TQ.r + 0.12, M.amarelo); c.position.set(x, ALT, AFAST - (AFAST - TQ.r) / 2 - 0.05); escada.add(c); });
  for (let y = 2.2; y <= ALT - 0.05; y += 0.55) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.01, 6, 22, Math.PI), M.amarelo); a.rotation.x = Math.PI / 2; a.scale.set(LARG / 0.68 * 1.5, 1, 1); a.position.set(0, y, AFAST); escada.add(a); }
  [-1, -0.5, 0, 0.5, 1].forEach((k) => { const ang = Math.PI / 2 + k * 1.2, x = Math.cos(ang) * 0.34 * (LARG / 0.68 * 1.5), z = Math.sin(ang) * 0.34; const f = box(0.03, ALT - 2.2, 0.005, M.amarelo); f.position.set(x, 2.2 + (ALT - 2.2) / 2, AFAST + z); f.rotation.y = -k * 1.2; escada.add(f); });
  // guarda-corpo do teto (1,1 m, travessa a meia altura e rodapé), aberto na chegada da escada
  const GC = TQ.r - 0.02, amareloDS = M.amarelo.clone(); amareloDS.side = THREE.DoubleSide;
  const naEscada = (a) => { let d = a - AE; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) < 0.36; };
  for (let k = 0; k < 8; k++) {
    const a0 = (k + 0.5) / 8 * Math.PI * 2 - Math.PI;       // um montante a cada 45°; ângulo medido como no resto do tanque (x = sen, z = cos)
    const p = cyl(0.017, 1.1, M.amarelo, 10); p.position.set(Math.sin(a0) * GC, TOPO + 0.55, Math.cos(a0) * GC); tank.add(p);
    if (naEscada(a0 + Math.PI / 8)) continue;
    for (const [y, rr] of [[1.1, 0.017], [0.55, 0.013]]) {  // corrimão e travessa: arco de 45° entre dois montantes
      const t = new THREE.Mesh(new THREE.TorusGeometry(GC, rr, 6, 14, Math.PI / 4), M.amarelo); t.rotation.x = Math.PI / 2;
      const g = new THREE.Group(); g.rotation.y = a0 - Math.PI / 4; g.position.y = TOPO + y; g.add(t); tank.add(g);
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(GC + 0.004, GC + 0.004, 0.1, 10, 1, true, a0, Math.PI / 4), amareloDS); rod.position.y = TOPO + 0.06; tank.add(rod);
  }
  // visor de nível: tubo de vidro de 0 a 3 m, com bocais e registros, e a régua graduada ao lado
  const glassX = 0.7, glassZ = 0.55;
  const glass = dyn(cyl(0.03, TQ.h, M.vidro, 16)); glass.position.set(glassX, Y0 + TQ.h / 2, glassZ); glass.castShadow = false; tank.add(glass);
  const lvl = dyn(cyl(0.024, 1, M.water, 12)); lvl.position.set(glassX, Y0 + 0.5, glassZ); tank.add(lvl);
  const thV = Math.atan2(glassX, glassZ), rV = Math.hypot(glassX, glassZ);
  [0.06, TQ.h - 0.06].forEach((y) => {
    const g = new THREE.Group(); g.rotation.y = thV; g.position.set(0, Y0 + y, 0);
    const n = cyl(0.016, rV - TQ.r + 0.04, M.steel, 12); n.rotation.set(Math.PI / 2, 0, 0); n.position.set(0, 0, (rV + TQ.r) / 2 - 0.02); g.add(n);
    const reg = box(0.05, 0.05, 0.05, M.brass); reg.position.set(0, 0, rV - 0.045); g.add(reg); const man = box(0.012, 0.012, 0.07, M.vermelho); man.position.set(0.035, 0, rV - 0.045); g.add(man);
    const cab = cyl(0.036, 0.05, M.brass, 14); cab.position.set(0, 0, rV); g.add(cab); tank.add(g);
  });
  // régua graduada em escala real: 0 m no fundo do tanque, 3 m no topo; traço a cada 10 cm, número a cada 0,5 m
  const regua = (() => {
    const W = 256, H = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const yDe = (m) => H - (m / TQ.h) * H;
    c.fillStyle = '#f7f7f2'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1b2125'; c.fillStyle = '#1b2125';
    for (let cm = 0; cm <= TQ.h * 100; cm += 10) {
      const y = Math.min(H - 2, Math.max(2, yDe(cm / 100))), longo = cm % 50 === 0;
      c.lineWidth = longo ? 6 : 3; c.beginPath(); c.moveTo(0, y); c.lineTo(longo ? 110 : 60, y); c.stroke();
      if (longo) { c.font = 'bold 52px Arial'; c.textBaseline = cm === 0 ? 'bottom' : cm === TQ.h * 100 ? 'top' : 'middle'; c.fillText(`${(cm / 100).toFixed(1).replace('.', ',')}`, 122, y); }
    }
    [[2.8, 'HH'], [0.3, 'LL']].forEach(([m, t]) => { const y = yDe(m); c.strokeStyle = '#c0392b'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.fillStyle = '#c0392b'; c.font = 'bold 40px Arial'; c.textBaseline = 'bottom'; c.fillText(t, 150, y - 6); });
    c.fillStyle = '#1b2125'; c.font = 'bold 44px Arial'; c.textBaseline = 'middle'; c.save(); c.translate(225, H / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText('metros', 0, 0); c.restore();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    return dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.16, TQ.h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 })));
  })();
  const th = Math.atan2(glassX, glassZ);                    // a régua fica ao lado do visor, virada para fora do tanque
  regua.rotation.y = th;
  regua.position.set(glassX + Math.cos(th) * 0.13, Y0 + TQ.h / 2, glassZ - Math.sin(th) * 0.13);
  tank.add(regua);
  const reguaFundo = box(0.17, TQ.h + 0.02, 0.006, M.galv); reguaFundo.rotation.y = th; reguaFundo.position.copy(regua.position).addScaledVector(V(Math.sin(th), 0, Math.cos(th)), -0.005); tank.add(reguaFundo);
  // LT-01: transmissor de nível ultrassônico no bocal do teto (flange, corpo e cabeçote com prensa-cabo)
  const LTp = { x: 0.2, z: -0.2 }, yLT = hTeto(Math.hypot(LTp.x, LTp.z));
  const lt01 = new THREE.Group(); lt01.position.set(LTp.x, yLT, LTp.z);
  const ltBocal = cyl(0.05, 0.16, M.inoxV, 20); ltBocal.position.y = 0.05; lt01.add(ltBocal);
  lt01.add(flange(V(0, 0.13, 0), up, 0.05, { flange: M.inoxV, parafuso: M.parafuso, junta: M.junta }, { n: 4, esp: 0.012 }));
  const ltCorpo = cyl(0.036, 0.1, M.steel, 20); ltCorpo.position.y = 0.2; lt01.add(ltCorpo);
  const ltCab = cyl(0.055, 0.1, mat(0xe8c23a, { roughness: 0.45, metalness: 0.2 }), 24); ltCab.rotation.x = Math.PI / 2; ltCab.position.y = 0.3; lt01.add(ltCab);
  const ltTampa = cyl(0.05, 0.012, M.dark, 24); ltTampa.rotation.x = Math.PI / 2; ltTampa.position.set(0, 0.3, 0.056); lt01.add(ltTampa);
  const ltPrensa = cyl(0.012, 0.04, M.black, 10); ltPrensa.rotation.z = Math.PI / 2; ltPrensa.position.set(0.07, 0.3, 0); lt01.add(ltPrensa);
  tank.add(lt01);
  // boca de visita e respiro
  const BVp = { x: 0.12, z: 0.43 }, yBV = hTeto(Math.hypot(BVp.x, BVp.z));
  const bvN = cyl(0.2, 0.16, M.inoxV, 32); bvN.position.set(BVp.x, yBV + 0.04, BVp.z); tank.add(bvN);
  const bvT = cyl(0.235, 0.015, M.inoxV, 32); bvT.position.set(BVp.x, yBV + 0.127, BVp.z); tank.add(bvT);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const b = sextavado(0.008, 0, M.parafuso); b.position.set(BVp.x + Math.cos(a) * 0.215, yBV + 0.135, BVp.z + Math.sin(a) * 0.215); tank.add(b); }
  const bvAlca = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 12, Math.PI), M.steel); bvAlca.position.set(BVp.x, yBV + 0.135, BVp.z); tank.add(bvAlca);
  const resp = tubo([[-0.38, hTeto(0.55) - 0.02, -0.4], [-0.38, hTeto(0.55) + 0.22, -0.4], [-0.5, hTeto(0.55) + 0.22, -0.4], [-0.5, hTeto(0.55) + 0.12, -0.4]], 0.02, M.inoxV, { raioCurva: 0.05 }); tank.add(resp.grupo);
  // chaves de nível (boia lateral) no lado direito-traseiro do tanque, longe do visor e da régua
  const BA = 2.05, BX = Math.sin(BA) * (TQ.r + 0.06), BZ = Math.cos(BA) * (TQ.r + 0.06);
  const boia = (y) => {
    const g = new THREE.Group(); g.position.set(BX, Y0 + y, BZ); g.rotation.y = BA - Math.PI / 2;
    const corpo = box(0.11, 0.1, 0.09, mat(0x2f6fb5, { roughness: 0.45, metalness: 0.3 })); g.add(corpo);
    const tampa = box(0.012, 0.09, 0.08, M.dark); tampa.position.x = 0.06; g.add(tampa);
    const stub = cyl(0.022, 0.1, M.steel, 12); stub.rotation.z = Math.PI / 2; stub.position.x = -0.09; g.add(stub);
    const pr = cyl(0.01, 0.035, M.black, 8); pr.position.set(0.02, -0.065, 0); g.add(pr);
    const led = dyn(new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000 }))); led.position.set(0.068, 0.025, 0); g.add(led);
    tank.add(g); return led;
  };
  const ledHH = boia(2.8), ledLL = boia(0.3);
  add(tank);
  const tqLabel = label('TQ-01', V(TQ.x, TOPO + 1.25, TQ.z), 'big');
  const lshhLabel = label('LSHH-01', V(TQ.x + BX * 1.45, Y0 + 2.95, TQ.z + BZ * 1.45), 'small warn on');
  const lsllLabel = label('LSLL-01', V(TQ.x + BX * 1.45, Y0 + 0.45, TQ.z + BZ * 1.45), 'small warn on');
  // ladrão (extravasor): bocal em 2,95 m e tubo descendo até o ralo; jorra quando o tanque transborda
  const R_LAD = 0.0445, LA = -2.3, LX = Math.sin(LA), LZ = Math.cos(LA), rL = TQ.r + 0.22;
  const ladrao = linha([[TQ.x + LX * (TQ.r - 0.01), Y0 + 2.95, TQ.z + LZ * (TQ.r - 0.01)], [TQ.x + LX * rL, Y0 + 2.95, TQ.z + LZ * rL], [TQ.x + LX * rL, 0.12, TQ.z + LZ * rL]], R_LAD);
  flangeEm(ladrao, 0.03, R_LAD);
  [1.2, 2.6].forEach((y) => { const s = box(0.03, 0.03, rL - TQ.r, M.inoxV); s.position.set(TQ.x + LX * (TQ.r + rL) / 2, y, TQ.z + LZ * (TQ.r + rL) / 2); s.rotation.y = LA; add(s); const u = new THREE.Mesh(new THREE.TorusGeometry(R_LAD + 0.005, 0.006, 6, 16), M.parafuso); u.rotation.x = Math.PI / 2; u.position.set(TQ.x + LX * rL, y, TQ.z + LZ * rL); add(u); });
  const ralo = (x, z, w, d) => { const g = new THREE.Group(); const f = box(w, 0.012, d, M.dark); f.position.y = 0.004; g.add(f); const n = Math.round(w / 0.035); for (let i = 0; i < n; i++) { const b = box(0.012, 0.014, d - 0.04, M.galv); b.position.set(-w / 2 + (i + 0.5) * (w / n), 0.008, 0); g.add(b); } g.position.set(x, 0, z); add(g); };
  ralo(TQ.x + LX * rL, TQ.z + LZ * rL, 0.3, 0.3);
  const ladraoJato = dyn(cyl(0.03, 0.12, M.jato, 10)); ladraoJato.position.set(TQ.x + LX * rL, 0.06, TQ.z + LZ * rL); ladraoJato.visible = false; scene.add(ladraoJato);
  const ladraoLabel = label('TRANSBORDANDO', V(TQ.x + LX * 1.5, 1.2, TQ.z + LZ * 1.5), 'small warn on');

  // mureta de contenção em volta do tanque, com a borda amarela
  { const mu = new THREE.Group(); mu.userData.dyn = true; const X0 = 1.25, X1 = 3.72, Z0 = -2.95, Z1 = -0.28, e = 0.12, h = 0.16;
    for (const [w, d, x, z] of [[X1 - X0, e, (X0 + X1) / 2, Z0], [X1 - X0, e, (X0 + X1) / 2, Z1], [e, Z1 - Z0 + e, X0, (Z0 + Z1) / 2], [e, Z1 - Z0 + e, X1, (Z0 + Z1) / 2]]) mu.add(G.cx(w, h, d, M.concretoBase, x, h / 2, z), G.cx(w + 0.004, 0.02, d + 0.004, G.M.amarelo, x, h + 0.006, z));
    mu.add(G.pintura(X0, X1, Z0, Z1, 0x8d99a2, 0.004, 0.4)); G.fundir(mu, { sombra: true }); scene.add(mu); }

  // ---------------------------------------------------------------- Motobomba B-01 em escala real (motor de 1,5 kW, carcaça 100)
  // Bomba centrífuga de sucção axial e recalque para cima, sobre base comum com o motor; eixo único em YE.
  const R_SUC = 0.0445, R_DIS = 0.0365;                      // sucção DN80 e recalque DN65 (raio externo do tubo)
  const XP = -2.2, YE = 0.35, ZM = -0.213, ZV = -0.76, Z_SUC = -1.7, Y_DIS = 4.3;
  const pumpG = new THREE.Group(); pumpG.position.set(XP, 0, 0);
  const plinth = box(0.62, 0.14, 1.36, M.concretoBase); plinth.position.set(0, 0.07, -0.45); pumpG.add(plinth);
  const skid = box(0.44, 0.08, 1.2, M.base); skid.position.set(0, 0.18, -0.46); pumpG.add(skid);
  const skidAba = box(0.48, 0.012, 1.24, M.base); skidAba.position.set(0, 0.146, -0.46); pumpG.add(skidAba);
  [[-0.2, -1.0], [0.2, -1.0], [-0.2, 0.08], [0.2, 0.08]].forEach(([x, z]) => { const b = sextavado(0.012, 0.152, M.parafuso); b.position.set(x * 1.12, 0, z); pumpG.add(b); });
  // calços do motor (o pé do motor fica a 100 mm do eixo)
  [-0.08, 0.08].forEach((x) => { const c = box(0.07, 0.03, 0.2, M.base); c.position.set(x, 0.235, ZM); pumpG.add(c); });
  // carcaça em espiral (voluta) com bocal de recalque para cima
  const vol = new THREE.Shape(); const NV = 56;
  for (let i = 0; i <= NV; i++) { const a = Math.PI / 2 + (i / NV) * Math.PI * 2, r = 0.118 + 0.04 * (i / NV); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0) vol.moveTo(x, y); else vol.lineTo(x, y); }
  vol.lineTo(0.035, 0.2); vol.lineTo(-0.035, 0.2); vol.closePath();
  const voluta = new THREE.Mesh(new THREE.ExtrudeGeometry(vol, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 12 }), M.pump);
  voluta.position.set(0, YE, ZV - 0.035); pumpG.add(voluta);
  const bocalR = cyl(0.038, 0.06, M.pump, 20); bocalR.position.set(0, YE + 0.205, ZV); pumpG.add(bocalR);
  const tampaV = cyl(0.118, 0.03, M.pump, 36); tampaV.rotation.x = Math.PI / 2; tampaV.position.set(0, YE, ZV + 0.06); pumpG.add(tampaV);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; const b = cyl(0.009, 0.014, M.parafuso, 6); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * 0.1, YE + Math.sin(a) * 0.1, ZV + 0.08); pumpG.add(b); }
  const bocalS = cyl(0.05, 0.1, M.pump, 24); bocalS.rotation.x = Math.PI / 2; bocalS.position.set(0, YE, ZV - 0.09); pumpG.add(bocalS);
  const dreno = cyl(0.01, 0.02, M.brass, 6); dreno.position.set(0, YE - 0.17, ZV); pumpG.add(dreno);
  [-0.08, 0.08].forEach((x) => { const pe = box(0.05, YE - 0.118 - 0.22 + 0.02, 0.09, M.pump); pe.position.set(x, 0.22 + (YE - 0.118 - 0.22 + 0.02) / 2, ZV); pumpG.add(pe); const sp = box(0.09, 0.012, 0.11, M.pump); sp.position.set(x * 1.2, 0.226, ZV); pumpG.add(sp); const b = sextavado(0.008, 0.232, M.parafuso); b.position.set(x * 1.45, 0, ZV); pumpG.add(b); });
  // suporte de mancal: corpo com aletas, pé e copo de óleo
  const brg = cyl(0.058, 0.2, M.pump, 28); brg.rotation.x = Math.PI / 2; brg.position.set(0, YE, ZV + 0.175); pumpG.add(brg);
  const brgT = cyl(0.066, 0.02, M.pump, 28); brgT.rotation.x = Math.PI / 2; brgT.position.set(0, YE, ZV + 0.27); pumpG.add(brgT);
  for (const a of [-0.9, 0, 0.9]) { const al = box(0.01, 0.03, 0.17, M.pump); al.position.set(Math.sin(a) * 0.064, YE + Math.cos(a) * 0.064, ZV + 0.175); al.rotation.z = -a; pumpG.add(al); }
  const brgPe = box(0.11, YE - 0.05 - 0.22, 0.06, M.pump); brgPe.position.set(0, 0.22 + (YE - 0.05 - 0.22) / 2, ZV + 0.2); pumpG.add(brgPe);
  const brgSap = box(0.16, 0.012, 0.09, M.pump); brgSap.position.set(0, 0.226, ZV + 0.2); pumpG.add(brgSap);
  const copo = cyl(0.014, 0.035, M.brass, 12); copo.position.set(0, YE + 0.075, ZV + 0.16); pumpG.add(copo);
  // eixo da bomba e acoplamento elástico (giram), cobertos pelo protetor amarelo de chapa (NR-12)
  const rotor = dyn(new THREE.Group()); rotor.position.set(0, YE, 0);
  const eixoB = cyl(0.014, 0.09, M.steel, 14); eixoB.rotation.x = Math.PI / 2; eixoB.position.z = ZV + 0.325; rotor.add(eixoB);
  [-0.447, -0.397].forEach((z) => { const cubo = cyl(0.046, 0.042, M.dark, 24); cubo.rotation.x = Math.PI / 2; cubo.position.z = z; rotor.add(cubo); });
  const elast = cyl(0.05, 0.012, mat(0xc5521b, { roughness: 0.7 }), 6); elast.rotation.x = Math.PI / 2; elast.position.z = -0.422; rotor.add(elast);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const g = box(0.016, 0.016, 0.1, M.dark); g.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.422); rotor.add(g); }
  pumpG.add(rotor);
  const guardMat = mat(0xf2c200, { roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
  const guardTop = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.17, 24, 1, true, -Math.PI / 2, Math.PI), guardMat); guardTop.rotation.x = Math.PI / 2; guardTop.rotation.y = Math.PI; guardTop.position.set(0, YE, -0.422); pumpG.add(guardTop);
  [-0.085, 0.085].forEach((x) => { const side = box(0.003, YE - 0.22, 0.17, guardMat); side.position.set(x, 0.22 + (YE - 0.22) / 2, -0.422); pumpG.add(side); const aba = box(0.03, 0.003, 0.17, guardMat); aba.position.set(x * 1.18, 0.222, -0.422); pumpG.add(aba); });
  add(pumpG);
  // motor de indução: o desenho do Samuel (STEP convertido), em 1:1; o grupo "rotor" gira com o eixo
  const motorG = dyn(new THREE.Group()); motorG.position.set(XP, YE, ZM); motorG.rotation.y = Math.PI / 2; scene.add(motorG);
  let motorRotor = null, carregou = false;
  new GLTFLoader().load(MOTOR_GLB, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.envMapIntensity = 1; } });
    motorRotor = g.scene.getObjectByName('rotor'); motorG.add(g.scene);
    // placa de identificação com os dados que o simulador usa (sobre a plaqueta do desenho, na face da caixa de ligação)
    const pl = placa(['MOTOR DE INDUÇÃO TRIFÁSICO', '1,5 kW (2 cv) · 4 polos · 60 Hz', '1710 rpm · 4,3 A · IP55 · B-01'], 0.058, 0.027, { w: 768, h: 360, size: 46, sub: 40, bg: '#d9dcdf', border: '#8d9195' });
    pl.position.set(0.0496, 0.12, 0); pl.rotation.y = Math.PI / 2; motorG.add(pl);
    carregou = true;
  }, undefined, (e) => { console.warn('motor 3D não carregou:', e && e.message ? e.message : e); const c = cyl(0.1, 0.33, M.pump, 32); c.rotation.z = Math.PI / 2; motorG.add(sombrear(c)); carregou = true; });
  setTimeout(() => { carregou = true; }, 8000);
  // faixa amarela de segurança em volta da base
  fixo.add(G.moldura(XP - 0.82, XP + 0.82, -1.5, 0.75, 0.08, 'zebra', 0.005));
  const pumpLabel = label('B-01', V(XP, 1.05, -0.3));
  // sucção: sai afogada do reservatório, corre junto ao piso e entra na bomba pelo eixo
  const sucPath = linha([[-4.72, YE, Z_SUC], [XP, YE, Z_SUC], [XP, YE, ZV - 0.14]], R_SUC);
  [0.03, 0.45, 0.995].forEach((t) => flangeEm(sucPath, t, R_SUC));
  const colar = cyl(0.11, 0.02, M.concretoBase, 24); colar.rotation.z = Math.PI / 2; colar.position.set(-4.69, YE, Z_SUC); add(colar);
  add(suporteDePiso(V(-3.9, YE, Z_SUC), R_SUC, MF, { eixo: 'x' })); add(suporteDePiso(V(-2.75, YE, Z_SUC), R_SUC, MF, { eixo: 'x' }));
  const sucFlow = flowOn(sucPath, R_SUC, 0.45);
  // recalque: sobe da bomba, passa pela válvula de retenção e vai por cima até o teto do tanque
  const xIn = TQ.x - 0.3, yIn = hTeto(0.3) + 0.2;
  const disPath = linha([[XP, YE + 0.235, ZV], [XP, Y_DIS, ZV], [XP, Y_DIS, TQ.z], [xIn, Y_DIS, TQ.z], [xIn, yIn, TQ.z]], R_DIS);
  const tDis = (y) => (y - (YE + 0.235)) / disPath.getLength();
  [0.0005, tDis(0.78), tDis(0.98), tDis(2.6), 0.42, 0.72, 0.9995].forEach((t) => flangeEm(disPath, t, R_DIS));
  const chk = cyl(R_DIS * 1.75, 0.16, M.aco, 24); chk.position.set(XP, 0.88, ZV); add(chk);
  const chkT = cyl(0.04, 0.03, M.aco, 16); chkT.rotation.x = Math.PI / 2; chkT.position.set(XP, 0.9, ZV + 0.07); add(chkT);
  const chkSeta = placa(['▲ FLUXO'], 0.07, 0.03, { w: 256, h: 110, size: 44, bg: '#f2c200', border: '#f2c200' }); chkSeta.position.set(XP + 0.066, 0.88, ZV); chkSeta.rotation.y = Math.PI / 2; add(chkSeta);
  const bocalT = cyl(R_DIS * 1.25, 0.22, M.inoxV, 20); bocalT.position.set(xIn, yIn - 0.1, TQ.z); add(bocalT);
  // suportes do recalque: coluna com mãos-francesas na subida e um pórtico em T no trecho alto
  const colR = box(0.1, Y_DIS + 0.15, 0.1, M.aco); colR.position.set(XP - 0.45, (Y_DIS + 0.15) / 2, ZV); add(colR);
  const sapR = box(0.24, 0.014, 0.24, M.aco); sapR.position.set(XP - 0.45, 0.007, ZV); add(sapR);
  [1.6, 2.9, 4.05].forEach((y) => { const b = box(0.44, 0.04, 0.05, M.aco); b.position.set(XP - 0.2, y, ZV); add(b); const u = new THREE.Mesh(new THREE.TorusGeometry(R_DIS + 0.005, 0.006, 6, 16), M.parafuso); u.rotation.x = Math.PI / 2; u.position.set(XP, y, ZV); add(u); });
  const colT = box(0.1, Y_DIS - R_DIS - 0.012, 0.1, M.aco); colT.position.set(0.1, (Y_DIS - R_DIS - 0.012) / 2, TQ.z); add(colT);
  const sapT = box(0.26, 0.014, 0.26, M.aco); sapT.position.set(0.1, 0.007, TQ.z); add(sapT);
  [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]].forEach(([dx, dz]) => { const b = sextavado(0.01, 0.014, M.parafuso); b.position.set(0.1 + dx, 0, TQ.z + dz); add(b); });
  const trT = box(0.12, 0.012, 0.3, M.aco); trT.position.set(0.1, Y_DIS - R_DIS - 0.006, TQ.z); add(trT);
  const uT = new THREE.Mesh(new THREE.TorusGeometry(R_DIS + 0.005, 0.006, 6, 16, Math.PI), M.parafuso); uT.rotation.y = Math.PI / 2; uT.position.set(0.1, Y_DIS, TQ.z); add(uT);
  const disFlow = flowOn(disPath, R_DIS, 0.6);

  // ---------------------------------------------------------------- Saída do tanque: HV-01 (válvula manual de consumo) e ralo do consumidor
  const R_OUT = 0.0365, HVp = V(TQ.x + 1.6, 0.75, -0.6);
  const outPath = linha([[TQ.x + TQ.r - 0.01, 0.75, TQ.z], [HVp.x, 0.75, TQ.z], [HVp.x, 0.75, 0.6], [HVp.x, 0.3, 0.6]], R_OUT);
  const tOut = (z) => { const l1 = HVp.x - (TQ.x + TQ.r - 0.01) - 3 * R_OUT, arco = Math.PI / 2 * 3 * R_OUT; return (l1 + arco + (z - (TQ.z + 3 * R_OUT))) / outPath.getLength(); };
  [0.03, tOut(-0.705), tOut(-0.495)].forEach((t) => flangeEm(outPath, t, R_OUT));
  add(suporteDePiso(V(HVp.x - 0.45, 0.75, TQ.z), R_OUT, MF, { eixo: 'x' })); add(suporteDePiso(V(HVp.x, 0.75, -1.05), R_OUT, MF, { eixo: 'z' })); add(suporteDePiso(V(HVp.x, 0.75, 0.2), R_OUT, MF, { eixo: 'z' }));
  const outFlow = flowOn(outPath, R_OUT, 0.45);
  // válvula gaveta: corpo, castelo, haste e volante
  const hv = new THREE.Group(); hv.position.copy(HVp);
  const hvCorpo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), M.aco); hvCorpo.scale.set(0.85, 1.05, 1.15); hv.add(hvCorpo);
  const hvPesc = cyl(0.05, 0.19, M.aco, 20); hvPesc.rotation.x = Math.PI / 2; hv.add(hvPesc);
  const bonnet = cyl(0.05, 0.1, M.aco, 20, 0.04); bonnet.position.y = 0.12; hv.add(bonnet);
  const bonFl = cyl(0.062, 0.016, M.aco, 20); bonFl.position.y = 0.075; hv.add(bonFl);
  [-0.03, 0.03].forEach((x) => { const y = box(0.012, 0.16, 0.012, M.aco); y.position.set(x, 0.25, 0); hv.add(y); }); const ponte = box(0.085, 0.016, 0.03, M.aco); ponte.position.y = 0.335; hv.add(ponte);
  const stem = cyl(0.008, 0.28, M.steel, 10); stem.position.y = 0.3; hv.add(stem);
  const wheel = dyn(new THREE.Group()); wheel.position.y = 0.4; const rim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 10, 32), M.vermelho); rim.rotation.x = Math.PI / 2; wheel.add(rim);
  for (let i = 0; i < 2; i++) { const sp = box(0.2, 0.01, 0.016, M.vermelho); sp.rotation.y = i * Math.PI / 2; wheel.add(sp); } const cuboV = cyl(0.02, 0.025, M.vermelho, 12); wheel.add(cuboV); sombrear(wheel); hv.add(wheel);
  const hvHit = dyn(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); hvHit.position.y = 0.3; hvHit.userData.kind = 'hv'; hv.add(hvHit); interactive.push(hvHit);
  add(hv); hvHit.castShadow = false; hvHit.receiveShadow = false;
  const hvPl = placa(['HV-01', 'consumo'], 0.11, 0.045, { w: 512, h: 210, size: 80, sub: 46 }); hvPl.position.set(HVp.x + 0.09, 0.93, HVp.z); hvPl.rotation.y = Math.PI / 2; hvPl.userData.dyn = true; add(hvPl);
  const hvPlH = cyl(0.003, 0.14, M.steel, 6); hvPlH.position.set(HVp.x + 0.085, 0.86, HVp.z); hvPlH.rotation.z = -0.5; add(hvPlH);
  alvos.HV = V(HVp.x, HVp.y + 0.4, HVp.z);
  const hvLabel = label('HV-01', V(HVp.x, 1.55, HVp.z), 'small');
  ralo(HVp.x, 0.72, 0.5, 0.6);
  const jet = dyn(cyl(0.03, 1, M.jato, 12, 0.022)); jet.position.set(HVp.x, 0.2, 0.6); scene.add(jet);

  // ---------------------------------------------------------------- Quadro de comando (operável)
  // Coluna de comando em pé, 2,0 m, dispositivos na zona de operação (0,8 a 1,7 m) — altura de um operador de 1,75 m.
  // Botoeiras e sinaleiros de 22 mm em tamanho real; IHM de 10" (270 × 210 mm) no recorte da porta.
  const PNL = { x: 6.6, z: -4.55, w: 0.8, h: 2.0, d: 0.4 };
  const pnl = new THREE.Group(); pnl.position.set(PNL.x, 0, PNL.z);
  const cab = box(PNL.w, PNL.h - 0.1, PNL.d, M.panel); cab.position.y = 0.1 + (PNL.h - 0.1) / 2; pnl.add(cab);
  const teto = box(PNL.w + 0.03, 0.02, PNL.d + 0.04, M.panel); teto.position.set(0, PNL.h + 0.01, 0.005); pnl.add(teto);
  const porta = box(PNL.w - 0.05, PNL.h - 0.15, 0.022, mat(0xcfd2cd, { roughness: 0.48, metalness: 0.3 })); porta.position.set(0, 0.1 + (PNL.h - 0.1) / 2, PNL.d / 2 + 0.005); pnl.add(porta);
  const gaxeta = box(PNL.w - 0.035, PNL.h - 0.135, 0.008, M.borracha); gaxeta.position.set(0, 0.1 + (PNL.h - 0.1) / 2, PNL.d / 2 - 0.002); pnl.add(gaxeta);
  const plinthP = box(PNL.w, 0.1, PNL.d - 0.02, M.dark); plinthP.position.y = 0.05; pnl.add(plinthP);
  const ZF = PNL.d / 2 + 0.016; // face da porta
  // fechos de 1/4 de volta (lado esquerdo) e dobradiças (lado direito)
  [[-0.355, 1.6], [-0.355, 0.5]].forEach(([x, y]) => { const b = cyl(0.016, 0.008, M.cromo, 20); b.rotation.x = Math.PI / 2; b.position.set(x, y, ZF + 0.004); pnl.add(b); const f = box(0.006, 0.02, 0.004, M.black); f.position.set(x, y, ZF + 0.009); pnl.add(f); });
  [0.4, 1.05, 1.75].forEach((y) => { const d = cyl(0.009, 0.09, M.cromo, 12); d.position.set(PNL.w / 2 - 0.012, y, ZF - 0.004); pnl.add(d); });
  // veneziana de ventilação na lateral e olhais de içamento
  for (let i = 0; i < 6; i++) { const v = box(0.004, 0.012, 0.2, M.dark); v.position.set(-PNL.w / 2 - 0.002, 0.35 + i * 0.03, 0); pnl.add(v); }
  [-0.3, 0.3].forEach((x) => { const o = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), M.cromo); o.position.set(x, PNL.h + 0.04, -0.1); pnl.add(o); });
  function plateP(parent, lines, x, y, w = 0.22, h = 0.055, opts = { w: 640, h: 160, size: 50, sub: 37 }) { const m = placa(lines, w, h, opts); m.position.set(x, y, ZF + 0.002); m.userData.dyn = true; parent.add(m); return m; }
  plateP(pnl, ['ESTAÇÃO DE BOMBEAMENTO TQ-01 — PAINEL DE OPERAÇÃO'], 0, 1.9, 0.68, 0.05, { w: 1536, h: 110, bg: '#1b5e9e', fg: '#ffffff', size: 40, border: '#0f4075' });
  const lampMats = {}, lampGlow = {}, btns3d = {}; let knob3d = null, mush3d = null;
  const LAMP_COL = { H1: 0x46e36d, H2: 0xffb81c, H3: 0xff3b2f };
  const brilho = texBrilho();
  const aro = (x, y, r = 0.0145, e = 0.006) => { const a = cyl(r, e, M.cromo, 28); a.rotation.x = Math.PI / 2; a.position.set(x, y, ZF + e / 2); pnl.add(a); const p = cyl(r + 0.0025, 0.002, M.cromo, 28); p.rotation.x = Math.PI / 2; p.position.set(x, y, ZF + 0.001); pnl.add(p); };
  const marca = (nome, x, y, z = 0.03) => { alvos[nome] = V(PNL.x + x, y, PNL.z + ZF + z); };
  function lamp(x, y, name, lines) {
    aro(x, y);
    const lensMat = new THREE.MeshStandardMaterial({ color: LAMP_COL[name], emissive: 0x000000, roughness: 0.2, transparent: true, opacity: 0.94 });
    const lens = dyn(new THREE.Mesh(new THREE.SphereGeometry(0.0115, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lensMat)); lens.rotation.x = Math.PI / 2; lens.scale.z = 0.7; lens.position.set(x, y, ZF + 0.006); pnl.add(lens);
    const g = dyn(new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho, color: LAMP_COL[name], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }))); g.scale.set(0.085, 0.085, 1); g.position.set(x, y, ZF + 0.02); g.visible = false; pnl.add(g);
    lampMats[name] = lensMat; lampGlow[name] = g; plateP(pnl, lines, x, y - 0.055);
  }
  function pushButton(x, y, name, color, lines, big = false) {
    let cap;
    if (big) {
      const collar = cyl(0.045, 0.004, M.amarelo, 40); collar.rotation.x = Math.PI / 2; collar.position.set(x, y, ZF + 0.002); pnl.add(collar);
      aro(x, y, 0.017, 0.012);
      // cogumelo Ø 40 mm torneado: haste, saia e cabeça abaulada
      const perfil = [[0, 0], [0.011, 0], [0.011, 0.012], [0.02, 0.014], [0.02, 0.021], [0.017, 0.027], [0.009, 0.031], [0, 0.032]].map(([r, z]) => new THREE.Vector2(r, z));
      cap = dyn(new THREE.Mesh(new THREE.LatheGeometry(perfil, 36), mat(color, { roughness: 0.32 }))); cap.rotation.x = Math.PI / 2; cap.position.set(x, y, ZF + 0.012);
    } else {
      aro(x, y);
      const g = dyn(new THREE.Group()); const corpo = cyl(0.0115, 0.008, mat(color, { roughness: 0.35 }), 28); corpo.rotation.x = Math.PI / 2; g.add(corpo);
      const topo = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), corpo.material); topo.rotation.x = Math.PI / 2; topo.scale.z = 0.18; topo.position.z = 0.004; g.add(topo);
      g.position.set(x, y, ZF + 0.009); cap = g;
    }
    sombrear(cap); pnl.add(cap);
    plateP(pnl, lines, x, y - (big ? 0.085 : 0.055));
    const hit = dyn(new THREE.Mesh(new THREE.CircleGeometry(big ? 0.05 : 0.03, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); hit.position.set(x, y, ZF + 0.05); hit.userData.kind = big ? 'cogumelo' : 'button'; hit.userData.name = name; pnl.add(hit); interactive.push(hit);
    cap.userData.z0 = cap.position.z; btns3d[name] = cap; if (big) mush3d = cap; marca(name, x, y);
  }
  function selector(x, y, lines) {
    aro(x, y, 0.0155);
    const knob = dyn(new THREE.Group()); knob.position.set(x, y, ZF + 0.006);
    const body = cyl(0.0125, 0.012, M.black, 28); body.rotation.x = Math.PI / 2; body.position.z = 0.006; knob.add(body);
    const asa = box(0.009, 0.034, 0.012, M.black); asa.position.z = 0.016; knob.add(asa);
    const bar = box(0.003, 0.014, 0.002, M.white); bar.position.set(0, 0.009, 0.0225); knob.add(bar);
    sombrear(knob); pnl.add(knob); knob3d = knob;
    const pos = plateP(pnl, ['Man     Auto'], x, y + 0.042, 0.11, 0.022, { w: 512, h: 100, bg: '#cfd2cd', border: '#cfd2cd', size: 44 }); pos.material.transparent = true;
    plateP(pnl, lines, x, y - 0.06);
    const hit = dyn(new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); hit.position.set(x, y, ZF + 0.035); hit.userData.kind = 'selector'; pnl.add(hit); interactive.push(hit);
    marca('S4', x, y);
  }
  // IHM de 10" no recorte da porta (textura ao vivo); clique abre a IHM na tela
  const ihmCv = document.createElement('canvas'); ihmCv.width = 800; ihmCv.height = 480;
  const ihmTx = new THREE.CanvasTexture(ihmCv); ihmTx.colorSpace = THREE.SRGBColorSpace; ihmTx.anisotropy = 8;
  function drawIhm(st) {
    const c = ihmCv.getContext('2d');
    c.fillStyle = '#1c2125'; c.fillRect(0, 0, 800, 480);
    c.fillStyle = '#0f1d33'; c.fillRect(24, 56, 752, 390); c.strokeStyle = '#0a1424'; c.lineWidth = 4; c.strokeRect(24, 56, 752, 390);
    c.fillStyle = '#c9cfd4'; c.font = '600 20px Arial'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('ESTAÇÃO TQ-01 — OPERAÇÃO', 30, 30);
    c.fillStyle = st.con ? '#46e36d' : '#8fa0b3'; c.textAlign = 'right'; c.fillText(st.con ? '● CLP' : '● SEM CLP', 770, 30);
    c.fillStyle = '#8fb3e3'; c.font = '18px Arial'; c.textAlign = 'left'; c.fillText('NÍVEL DO TANQUE', 50, 90); c.fillText('AJUSTES DO OPERADOR', 420, 90);
    c.fillStyle = '#142a4a'; c.fillRect(50, 115, 90, 300); c.strokeStyle = '#8fb3e3'; c.lineWidth = 3; c.strokeRect(50, 115, 90, 300);
    const hN = st.nivel === null ? 0 : Math.max(0, Math.min(1, st.nivel / 3)); c.fillStyle = '#2b84d6'; c.fillRect(52, 115 + 298 - hN * 296, 86, hN * 296);
    c.strokeStyle = '#46e36d'; c.setLineDash([8, 6]); c.beginPath(); const ySp = 115 + 298 - Math.max(0, Math.min(1, st.sp / 3)) * 296; c.moveTo(44, ySp); c.lineTo(146, ySp); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#e0b140'; c.font = '14px Arial'; c.fillText('HH', 150, 115 + 298 - 0.933 * 296); c.fillText('LL', 150, 115 + 298 - 0.1 * 296);
    c.fillStyle = '#fff'; c.font = 'bold 64px Consolas, monospace'; c.fillText(st.nivel === null ? '—' : st.nivel.toFixed(2).replace('.', ','), 190, 230);
    c.fillStyle = '#c9cfd4'; c.font = '18px Arial'; c.fillText('metros', 192, 275);
    const campo = (y, lbl, sub, val, un) => { c.fillStyle = '#142a4a'; c.fillRect(420, y, 330, 86); c.strokeStyle = '#3d6bb0'; c.lineWidth = 3; c.strokeRect(420, y, 330, 86); c.fillStyle = '#e6e9ec'; c.font = '20px Arial'; c.textAlign = 'left'; c.fillText(lbl, 436, y + 32); c.fillStyle = '#8fa0b3'; c.font = '15px Arial'; c.fillText(sub, 436, y + 60); c.fillStyle = '#fff'; c.font = 'bold 40px Consolas, monospace'; c.textAlign = 'right'; c.fillText(val, 700, y + 44); c.fillStyle = '#c9cfd4'; c.font = '22px Arial'; c.fillText(un, 742, y + 46); };
    campo(115, 'Velocidade da bomba', 'modo manual', String(st.vel), '%'); campo(225, 'Setpoint de nível', 'modo automático', st.sp.toFixed(2).replace('.', ','), 'm');
    c.fillStyle = '#8fa0b3'; c.font = '15px Arial'; c.textAlign = 'left'; c.fillText('toque para digitar', 436, 350);
    ihmTx.needsUpdate = true;
  }
  drawIhm({ nivel: null, vel: 75, sp: 2, con: false });
  const IHM_Y = 1.62;
  const ihmFrame = box(0.29, 0.228, 0.014, mat(0x2b3134, { roughness: 0.45, metalness: 0.2 })); ihmFrame.position.set(0, IHM_Y, ZF + 0.005); pnl.add(ihmFrame);
  const ihmPlate = dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.197), new THREE.MeshBasicMaterial({ map: ihmTx, toneMapped: false }))); ihmPlate.position.set(0, IHM_Y, ZF + 0.0125); ihmPlate.userData.kind = 'ihm'; pnl.add(ihmPlate); interactive.push(ihmPlate);
  const ihmVidro = dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.197), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.04, metalness: 0, clearcoat: 1 }))); ihmVidro.position.set(0, IHM_Y, ZF + 0.0132); pnl.add(ihmVidro);
  marca('IHM', 0, IHM_Y, 0.013);
  plateP(pnl, ['IHM 10" · operador'], 0, IHM_Y - 0.15, 0.2, 0.03, { w: 800, h: 120, size: 44, sub: 30 });
  lamp(-0.22, 1.33, 'H1', ['Em operação', 'H1']); lamp(0, 1.33, 'H2', ['Alarme', 'H2']); lamp(0.22, 1.33, 'H3', ['Falha', 'H3']);
  selector(-0.22, 1.1, ['Manual / automático', 'S4']);
  pushButton(0.2, 1.1, 'S0', 0xc8201b, ['Emergência', 'S0 · NF'], true);
  pushButton(-0.22, 0.86, 'S1', 0x2c8f48, ['Liga B-01', 'S1 · NA']); pushButton(0, 0.86, 'S2', 0xb8241f, ['Desliga B-01', 'S2 · NF']); pushButton(0.22, 0.86, 'S3', 0x1d5fbf, ['Reset', 'S3 · NA']);
  // manopla rotativa do disjuntor-motor Q1 (alimentação do CFW500) na porta, clicável
  const q1Base = box(0.11, 0.11, 0.006, M.amarelo); q1Base.position.set(0, 0.6, ZF + 0.003); pnl.add(q1Base);
  const q1Knob = dyn(new THREE.Group()); q1Knob.position.set(0, 0.6, ZF + 0.006);
  const q1Hub = cyl(0.03, 0.014, M.vermelho, 28); q1Hub.rotation.x = Math.PI / 2; q1Hub.position.z = 0.007; q1Knob.add(q1Hub);
  const q1Bar = box(0.024, 0.1, 0.022, M.vermelho); q1Bar.position.z = 0.022; q1Knob.add(q1Bar);
  const q1Pt = box(0.006, 0.02, 0.002, M.white); q1Pt.position.set(0, 0.036, 0.034); q1Knob.add(q1Pt);
  sombrear(q1Knob); pnl.add(q1Knob);
  plateP(pnl, ['0          I'], 0, 0.672, 0.12, 0.022, { w: 512, h: 100, bg: '#f2c700', border: '#f2c700', size: 56 });
  plateP(pnl, ['Disjuntor CFW500', 'Q1'], 0, 0.515);
  const q1Hit = dyn(new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); q1Hit.position.set(0, 0.6, ZF + 0.06); q1Hit.userData.kind = 'q1'; pnl.add(q1Hit); interactive.push(q1Hit);
  marca('Q1', 0, 0.6);
  // sirene/sinalizador no topo da coluna
  const sirBase = cyl(0.04, 0.06, M.dark, 24); sirBase.position.set(0.25, PNL.h + 0.05, 0); pnl.add(sirBase);
  const sirene = dyn(cyl(0.045, 0.1, new THREE.MeshStandardMaterial({ color: 0xff3b2f, roughness: 0.25, transparent: true, opacity: 0.8, emissive: 0x000000 }), 24)); sirene.position.set(0.25, PNL.h + 0.13, 0); pnl.add(sirene);
  const sirTopo = cyl(0.047, 0.012, M.dark, 24); sirTopo.position.set(0.25, PNL.h + 0.186, 0); pnl.add(sirTopo);
  const sirGlow = dyn(new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho, color: 0xff3b2f, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }))); sirGlow.scale.set(0.5, 0.5, 1); sirGlow.position.set(0.25, PNL.h + 0.13, 0); sirGlow.visible = false; pnl.add(sirGlow);
  const horn = cyl(0.035, 0.08, M.dark, 20, 0.02); horn.rotation.x = Math.PI / 2; horn.position.set(-0.2, PNL.h + 0.07, 0.05); pnl.add(horn);
  const hornB = box(0.05, 0.05, 0.05, M.dark); hornB.position.set(-0.2, PNL.h + 0.045, 0); pnl.add(hornB);
  // prensa-cabos na base e eletrodutos até o campo (motor, LT-01 e chaves de nível)
  add(pnl);
  [...interactive].forEach((o) => { o.castShadow = false; o.receiveShadow = false; });
  for (const g of Object.values(lampGlow)) g.castShadow = false;
  const R_EL = 0.0125, condulete = (x, y, z) => { const c = box(0.05, 0.07, 0.05, M.galv); c.position.set(x, y, z); add(c); };
  const eletroduto = (pts) => linha(pts, R_EL, M.galv, { seg: 10, raioCurva: 0.07 });
  // os eletrodutos saem pela frente do rodapé do quadro e correm junto ao piso
  eletroduto([[PNL.x - 0.2, 0.03, PNL.z + PNL.d / 2 - 0.02], [PNL.x - 0.2, 0.03, -3.6], [XP + 0.45, 0.03, -3.6], [XP + 0.45, 0.03, ZM], [XP + 0.45, YE + 0.06, ZM]]);
  condulete(XP + 0.45, YE + 0.09, ZM);
  const flex = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(XP + 0.45, YE + 0.12, ZM), V(XP + 0.43, YE + 0.24, ZM), V(XP + 0.26, YE + 0.2, ZM), V(XP + 0.13, YE + 0.125, ZM), V(XP + 0.072, YE + 0.12, ZM)]), 24, 0.011, 8), M.borracha); add(flex);
  const xLT = TQ.x + 0.63, zLT = TQ.z - 0.63, yEL = TOPO + 0.62;
  eletroduto([[PNL.x, 0.03, PNL.z + PNL.d / 2 - 0.02], [PNL.x, 0.03, -3.4], [xLT, 0.03, -3.4], [xLT, 0.03, zLT], [xLT, yEL, zLT]]);
  condulete(xLT, yEL + 0.03, zLT);
  const flexLT = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(xLT, yEL + 0.05, zLT), V(xLT - 0.12, yEL + 0.12, zLT + 0.12), V(TQ.x + LTp.x + 0.2, yLT + 0.38, TQ.z + LTp.z - 0.06), V(TQ.x + LTp.x + 0.09, yLT + 0.3, TQ.z + LTp.z)]), 24, 0.009, 8), M.borracha); add(flexLT);
  [1.2, 2.4, 3.3].forEach((y) => { const s = box(0.03, 0.02, 0.1, M.galv); s.position.set(TQ.x + 0.6, y, TQ.z - 0.6); s.rotation.y = -Math.PI / 4; add(s); });
  const xLS = TQ.x + Math.sin(BA) * (TQ.r + 0.2), zLS = TQ.z + Math.cos(BA) * (TQ.r + 0.2);
  eletroduto([[PNL.x + 0.2, 0.03, PNL.z + PNL.d / 2 - 0.02], [PNL.x + 0.2, 0.03, -3.2], [xLS, 0.03, -3.2], [xLS, 0.03, zLS], [xLS, Y0 + 2.8 - 0.1, zLS]]);
  [0.3, 2.8].forEach((y) => { condulete(xLS, Y0 + y - 0.09, zLS); const f = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(xLS, Y0 + y - 0.09, zLS), V(xLS - Math.sin(BA) * 0.05, Y0 + y - 0.13, zLS - Math.cos(BA) * 0.05), V(TQ.x + BX + Math.sin(BA) * 0.02, Y0 + y - 0.09, TQ.z + BZ + Math.cos(BA) * 0.02)]), 12, 0.008, 8), M.borracha); add(f); });
  [1.3, 2.2].forEach((y) => { const s = box(0.03, 0.02, 0.2, M.galv); s.position.set(TQ.x + Math.sin(BA) * (TQ.r + 0.1), Y0 + y, TQ.z + Math.cos(BA) * (TQ.r + 0.1)); s.rotation.y = BA; add(s); });
  const pnlLabel = label('EMERGÊNCIA', V(6.6, 2.4, -4.3), 'small warn on');

  // ---------------------------------------------------------------- O galpão por dentro (só aparece para quem está dentro: óculos, espelho ou câmera lá dentro)
  const predio = new THREE.Group(); predio.userData.dyn = true;
  (() => {
    const { x0, x1, z0, z1, y1 } = PRED, L = z1 - z0, zm = (z0 + z1) / 2;
    const por = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; predio.add(o); return o; };
    por(G.parede(-L / 2, L / 2, y1, { janela: { y0: 5.0, y1: 5.95 }, corBase: 0x4a545c }), x0, 0, zm, Math.PI / 2);
    por(G.parede(-L / 2, L / 2, y1, { janela: { y0: 5.0, y1: 5.95 }, corBase: 0x4a545c }), x1, 0, zm, -Math.PI / 2);
    const PW = 4.2, PH = 4.0, xP = -5.5;                                                                             // frente com o portão de enrolar
    por(G.parede(x0, x1, y1, { corBase: 0x4a545c, vaos: [{ x0: -xP - PW / 2, x1: -xP + PW / 2, h: PH }] }), 0, 0, z1, Math.PI);
    const mPort = G.std(0xffffff, { roughness: 0.5, metalness: 0.4, map: G.tex(32, 64, (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#7d8890'); q.addColorStop(0.25, '#c3ccd2'); q.addColorStop(0.8, '#a6b0b7'); q.addColorStop(1, '#6f7a82'); c.fillStyle = q; c.fillRect(0, 0, W, H); }, { rep: [1, 34] }) });
    predio.add(G.cx(PW, PH, 0.04, mPort, xP, PH / 2, z1 + 0.05), G.cx(PW + 0.3, 0.34, 0.34, G.M.aco, xP, PH + 0.17, z1 - 0.1)); for (const k of [-1, 1]) predio.add(G.cx(0.1, PH, 0.12, G.M.amarelo, xP + k * (PW / 2 + 0.05), PH / 2, z1 - 0.03));
    for (const x of [x0 + 0.2, 5.4, x1 - 0.2]) por(G.coluna(y1), x, 0, z1 - 0.17, Math.PI);
    predio.add(G.cobertura(x0, x1, z0, z1, y1, { porticos: [x0 + 0.2, -5.0, 0.2, 5.4, x1 - 0.2], luzes: [-7.8, -2.6, 2.7, 8.1].flatMap((x) => [[x, -1.2], [x, 4.0]]), yLuz: y1 - 0.75 }));
    [-4.0, -3.0].forEach((z) => predio.add(G.cil(0.006, y1 - 3.1, G.M.galv, -7.2, 3.1 + (y1 - 3.1) / 2, z, 'y', 6)));     // tirantes do abastecimento
    G.fundir(predio); predio.visible = !!vr; scene.add(predio);
    G.fundir(fixo);
  })();

  // junta as peças fixas de mesmo material: a cena passa de centenas de malhas para poucas dezenas
  const fusao = fundir(scene);

  // ---------------------------------------------------------------- Interação (só na tela do PC)
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function pickAt(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(interactive, false);
    return hits.length ? hits[0] : null;
  }
  let S = null;
  if (!vr) {
    let downAt = null, held = null;
    const release = () => { if (held) { onAction?.({ tipo: 'btn', id: held, down: false }); held = null; } controls.enabled = !esp; };
    renderer.domElement.addEventListener('pointerdown', (e) => {
      downAt = [e.clientX, e.clientY];
      const h = pickAt(e);
      if (h && h.object.userData.kind === 'button') { controls.enabled = false; held = h.object.userData.name; onAction?.({ tipo: 'btn', id: held, down: true }); }
    });
    renderer.domElement.addEventListener('pointerup', (e) => {
      const wasHeld = !!held; release();
      if (wasHeld || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
      const h = pickAt(e); if (!h) return;
      const u = h.object.userData;
      if (u.kind === 'cogumelo') onAction?.({ tipo: 'cogumelo' });
      else if (u.kind === 'selector') { const center = new THREE.Vector3(); h.object.getWorldPosition(center); onAction?.({ tipo: 'seletor', pos: h.point.x < center.x ? 'manual' : 'auto' }); }
      else if (u.kind === 'hv') onAction?.({ tipo: 'cons', valor: (S?.cons ?? 0.6) > 0.05 ? 0 : 0.6 });
      else if (u.kind === 'ihm') onAction?.({ tipo: 'ui', acao: 'ihm' });
      else if (u.kind === 'q1') onAction?.({ tipo: 'disjuntor' });
    });
    renderer.domElement.addEventListener('pointerleave', release);
    renderer.domElement.addEventListener('pointermove', (e) => { const h = pickAt(e); renderer.domElement.style.cursor = h ? 'pointer' : ''; });
  }

  // ---------------------------------------------------------------- Estado e animação
  let rotAngle = 0, lastT = performance.now(), lastIhm = '', tAnim = 0, parado = false, esp = null, espVolta = null, gHV = 0.6;
  function update(s) {
    S = s;
    const hN = Math.max(0.02, Math.min(TQ.h, s.h)); lvl.scale.y = hN; lvl.position.y = Y0 + hN / 2;
    ledHH.material.emissive.set(s.di[7] ? 0xff3b2f : 0x000000); ledLL.material.emissive.set(s.di[8] ? 0xff3b2f : 0x000000);
    for (const [n, m] of Object.entries(lampMats)) { const on = !!s.quadro[n]; m.emissive.set(on ? LAMP_COL[n] : 0x000000); m.emissiveIntensity = on ? 1.6 : 0; lampGlow[n].visible = on; }
    const pisca = !!s.quadro.H4 && Math.floor(performance.now() / 250) % 2 === 1;
    sirene.material.emissive.set(pisca ? 0xff3b2f : 0x000000); sirene.material.emissiveIntensity = pisca ? 1.8 : 0; sirGlow.visible = pisca;
    for (const [n, cap] of Object.entries(btns3d)) { if (n === 'S0') continue; cap.position.z = cap.userData.z0 - (s.quadro[n] ? 0.004 : 0); }
    if (mush3d) mush3d.position.z = mush3d.userData.z0 - (s.quadro.S0 ? 0.008 : 0);
    if (knob3d) knob3d.rotation.z = s.quadro.S4 === 'auto' ? -0.6 : 0.6;
    q1Knob.rotation.z = s.quadro.q1 ? -Math.PI / 2 : 0;   // vertical = 0 (desligado), horizontal = I (ligado)
    sucFlow.speed = s.qIn / 12; disFlow.speed = s.qIn / 12; outFlow.speed = s.qOut / 8;
    jet.visible = s.qOut > 0.3; const esc = 0.5 + 0.5 * Math.min(1, s.qOut / 12); jet.scale.set(esc, 0.3, esc); jet.position.y = 0.15;
    const m = s.sensores['LT-01'];
    tqLabel.sub.innerHTML = `${fmt(s.h, 2)} m · ${Math.round(s.h / 3 * 100)} %<br>LT-01 ${m.st === 'ok' ? `${fmt(m.sinal, 2)} mA · bruto ${m.raw}` : m.st === 'fioRompido' ? 'FIO ROMPIDO · 0 mA' : m.st}`;
    tqLabel.el.className = `p3d-tag big warn ${m.st !== 'ok' ? 'on' : ''}`;
    lshhLabel.sub.textContent = 'nível muito alto'; lshhLabel.o.visible = !!s.di[7];
    ladraoJato.visible = !!s.transbordo; ladraoLabel.sub.textContent = 'água saindo pelo ladrão'; ladraoLabel.o.visible = !!s.transbordo;
    lsllLabel.sub.textContent = 'nível muito baixo'; lsllLabel.o.visible = !!s.di[8];
    const inv = s.inv;
    pumpLabel.sub.textContent = !inv.power ? 'sem alimentação (Q1 desligado)' : inv.falha ? `FALHA ${inv.codFalha}` : `${fmt(inv.fHz, 1)} Hz · ${fmt(s.iMot, 1)} A · ${fmt(s.qIn, 1)} m³/h · ${inv.rodando ? 'rodando' : 'parada'}`;
    pumpLabel.el.className = `p3d-tag ${inv.rodando ? 'on' : ''}`;
    capLabel.sub.textContent = 'sucção da bomba';
    hvLabel.sub.textContent = `consumo ${Math.round(s.cons * 100)} % · ${fmt(s.qOut, 1)} m³/h`;
    pnlLabel.sub.textContent = 'cogumelo S0 acionado · DI1 do inversor cortada'; pnlLabel.o.visible = !!s.quadro.S0;
    const ih = s.ihm || {}; const ik = `${ih.nivel}|${ih.vel}|${ih.sp}|${s.comm && s.comm.clpConectado}`; if (ik !== lastIhm) { lastIhm = ik; drawIhm({ nivel: (s.comm && s.comm.clpConectado && typeof ih.nivel === 'number') ? ih.nivel : null, vel: ih.vel ?? 75, sp: ih.sp ?? 2, con: !!(s.comm && s.comm.clpConectado) }); }
  }
  // tudo o que se mexe sozinho, a cada quadro
  function passo(dt) {
    tAnim += dt;
    ondas.offset.x = (tAnim * 0.006) % 1; ondas.offset.y = (tAnim * 0.011) % 1;
    if (S) {
      const w = (S.inv.fHz / 60) * 2 * Math.PI * 4; // rotação visual (não a real)
      rotAngle += w * dt; rotor.rotation.z = rotAngle; if (motorRotor) motorRotor.rotation.x = -rotAngle;
      if (Math.abs(S.cons - gHV) > 0.001) { wheel.rotation.y += (S.cons - gHV) * 40; gHV = S.cons; }   // o volante da HV-01 gira quando o consumo muda
      for (const fm of flowMarkers) animFlow(fm, dt);
    }
    // o galpão fechado só aparece para quem está dentro dele
    const p = esp ? esp.p : camera.position;
    predio.visible = !!vr || (p.x > PRED.x0 && p.x < PRED.x1 && p.z > PRED.z0 && p.z < PRED.z1 && p.y < PRED.y1);
  }
  function desenho(dt) {
    if (vr) { vr.quadro(dt, tAnim * 1000); return; }                    // óculos: quem desenha (um olho de cada vez) é a página do óculos
    if (esp) {                                                   // espelho: a câmera do PC persegue a cabeça de quem está de óculos
      camTarget = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); }
    } else {
      if (camTarget) { camTarget.t = Math.min(1, camTarget.t + dt / 0.6); const k = 1 - Math.pow(1 - camTarget.t, 3); camera.position.lerp(camTarget.pos, k * 0.35); controls.target.lerp(camTarget.tgt, k * 0.35); if (camTarget.t >= 1) camTarget = null; }
      controls.update();
    }
    renderer.render(scene, camera); if (labelsOn) labels.render(scene, camera);
  }
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (parado) return;
    passo(dt); desenho(dt);
  }
  let labelsOn = !vr;
  function resize() { const w = host.clientWidth || 800, h = host.clientHeight || 440; renderer.setSize(w, h, false); if (vr) return; labels.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host);
  resize(); requestAnimationFrame(loop);   // o primeiro quadro só depois que quem chamou terminou de montar (a página do óculos desenha por vr.quadro)
  function setLabels(v) { labelsOn = !!v && !vr; fluxoVisivel = !!v; labels.domElement.style.display = labelsOn ? '' : 'none'; }

  return {
    update, setCamera, setLabels, resize,
    // --- usados pela realidade virtual, pelo espelho do óculos e pelos roteiros de teste e de fotos
    canvas: renderer.domElement,
    pronto: () => carregou,
    opcao(nome, v) { if (nome === 'fluxo') fluxoVisivel = !!v; else if (nome === 'rotulos') setLabels(v); },
    parar(v) { parado = !!v; lastT = performance.now(); },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { passo(ms / 1000); desenho(ms / 1000); } },
    geo: () => ({ TQ: { ...TQ, y0: Y0, topo: TOPO }, PNL: { ...PNL, zf: PNL.z + ZF }, B01: { x: XP, y: YE, z: ZM }, HV: { x: HVp.x, y: HVp.y, z: HVp.z }, RES: { x: -6.2, z: -1.6, w: CW, d: CD, h: CH }, PRED, IHM: { y: IHM_Y, w: 0.262, h: 0.197 }, alvos, fusao }),
    ihmCanvas: ihmCv,
    tres: { THREE, cena: scene, renderer, camera, mundo: scene, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },   // pontos de planta: [x, z] (e a altura por último)
    tcp() { return new THREE.Vector3(TQ.x, Y0 + (S ? S.h : 1.5), TQ.z); },   // ponto de interesse que se move: a superfície da água no tanque
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    // espelho do óculos: pose = { p: [x, y, z], q: [x, y, z, w], fov }; null devolve a câmera de antes
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controls.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controls.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controls.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      controls.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
  };
}
