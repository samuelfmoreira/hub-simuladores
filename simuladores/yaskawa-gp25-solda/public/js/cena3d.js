// Estação de solda MIG/MAG de carroceria em 3D (three.js local), com o MOTOMAN GP25 em geometria CAD.
// Tudo é modelado em mm no sistema ROBOT do GP25 (Z para cima, origem no cruzamento S/L) dentro do grupo "mundo", que é girado para
// o sistema do three.js (Y para cima) e reduzido para metros. A geometria da célula (carroceria, cordões, cerca, linha) vem do núcleo
// em /api/geo: é a mesma que a física e a colisão usam.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { criarCarroceria } from './carroceria.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const D2R = Math.PI / 180;
const COR = { azulY: 0x0f5fb4, escuro: 0x2b2f33, grafite: 0x454c52, aco: 0xb9bec2, alu: 0xd4d8db, amarelo: 0xf2c200, azul: 0x2d6fb7, verde: 0x2fa84a, verm: 0xc8281e, chapa: 0xb3b9be };

// vr (opcional): a página de realidade virtual usa esta mesma cena, mas desenha por conta própria (dois olhos) e dispensa o que só serve à tela do PC.
//   { leve, pixelRatio, quadro(dt, t) }  ->  sem pós-processamento, sem rótulos HTML, sem órbita do mouse; quadro() é chamado no lugar do desenho normal.
export function criarCena(host, api, vr = null) {
  const renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr, powerPreference: 'high-performance' });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  host.appendChild(renderer.domElement);
  const rot2d = new CSS2DRenderer(); rot2d.domElement.className = 'p3d-labels'; host.appendChild(rot2d.domElement);
  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xd9dedd); cena.fog = new THREE.Fog(0xd9dedd, 26, 62);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 90);
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enabled = !vr; if (vr) rot2d.domElement.style.display = 'none';
  ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.495; ctl.minDistance = 0.3; ctl.maxDistance = 20;
  // reflexos: em vez de um estúdio genérico, o metal reflete um galpão (teto escuro com fileiras de luminárias, janelas altas, piso claro).
  // É isso que dá as faixas de luz correndo pela chapa da carroceria e pelo verniz do robô.
  function ambienteFabrica() {
    const s = new THREE.Scene(), cubo = new THREE.BoxGeometry(1, 1, 1), bas = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
    const por = (m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(cubo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); s.add(o); return o; };
    por(bas(0xb9bec2, 0.7), 34, 14, 46, 0, 6, 0); por(bas(0x3a3f45), 34, 0.2, 46, 0, 12.6, 0); por(bas(0xa9aca6, 0.75), 34, 0.2, 46, 0, -0.9, 0);
    for (const x of [-11, -5.5, 0, 5.5, 11]) for (const z of [-17, -8.5, 0, 8.5, 17]) por(bas(0xfff8ee, 10), 0.5, 0.06, 5.2, x, 12.3, z);
    for (const z of [-15, -5, 5, 15]) { por(bas(0xcfe2ff, 4), 0.06, 2.2, 6.5, -16.8, 9.2, z); por(bas(0xfff1dc, 2), 0.06, 2.2, 6.5, 16.8, 9.2, z); }
    por(bas(0x2c5fa8, 0.9), 0.06, 5, 9, 16.7, 2.5, -3); por(bas(0xe2b800, 0.9), 9, 3, 0.06, -4, 1.5, -22.7); por(bas(0x7a2a12, 0.9), 6, 4, 0.06, 6, 2, 22.7);
    return s; }
  { const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(ambienteFabrica(), 0.015).texture; pm.dispose(); void RoomEnvironment; }
  // pós-processamento (opção "Alta qualidade"): sombra de contato nos encontros das peças (GTAO), brilho do arco e das luminárias (bloom) e saída com mapa de tons
  let composer = null, gtao = null, bloom = null;
  function criaComposer() {
    try {
      const w = host.clientWidth || 2, h = host.clientHeight || 2, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(cena, camera));
      gtao = new GTAOPass(cena, camera, w, h); gtao.blendIntensity = 1.0; gtao.normalMaterial.side = THREE.DoubleSide;        // chapas de dupla face (teto, assoalho) entram na profundidade: sem isso a sombra de contato do que está embaixo "vazava" pelo teto gtao.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      // vidro, tela do gradil, fumaça, linhas e pontos não entram na conta da sombra de contato
      gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse((o) => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material && (o.material.transparent || o.material.isMeshBasicMaterial))) o.visible = false; }); };
      composer.addPass(gtao); bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.42, 1.7); composer.addPass(bloom); composer.addPass(new OutputPass());
    } catch (e) { console.warn('pós-processamento indisponível', e); composer = null; }
  }
  if (!vr) criaComposer();
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8f948c, 0.55));
  const sol = new THREE.DirectionalLight(0xfff6ea, 2.3); sol.position.set(-2.5, 10, 3.5); sol.castShadow = true; sol.shadow.mapSize.set(vr ? 2048 : 4096, vr ? 2048 : 4096);
  Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 28 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; sol.shadow.radius = 5; cena.add(sol); sol.target.position.set(2, 0, 0); cena.add(sol.target);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); fill.position.set(4, 4, -6); cena.add(fill);

  let PISO = -1105, G = null;
  const mundo = new THREE.Group(); mundo.rotation.x = -Math.PI / 2; mundo.scale.setScalar(0.001); mundo.position.y = -PISO / 1000; cena.add(mundo);
  const paraThree = (p) => new THREE.Vector3(p[0] / 1000, (p[2] - PISO) / 1000, -p[1] / 1000);
  const deThree = (v) => [v.x * 1000, -v.z * 1000, v.y * 1000 + PISO];

  // ---------------------------------------------------------------- utilidades de modelagem (mm, Z para cima)
  const mats = {};
  const mat = (cor, o = {}) => { const k = cor + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6 }, o))); };
  const som = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const cx = (lx, ly, lz, m, x = 0, y = 0, z = 0, pai) => { const o = som(new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m)); o.position.set(x, y, z); if (pai) pai.add(o); return o; };
  const cil = (r, h, m, eixo = 'z', x = 0, y = 0, z = 0, pai, r2, seg = 32) => { const g = new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg); if (eixo === 'z') g.rotateX(Math.PI / 2); else if (eixo === 'x') g.rotateZ(-Math.PI / 2); const o = som(new THREE.Mesh(g, m)); o.position.set(x, y, z); if (pai) pai.add(o); return o; };
  const grupo = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (pai) pai.add(g); return g; };
  const v3 = (q) => new THREE.Vector3(...q);
  const tubo = (pts, r, m, pai, seg = 60) => { const t = som(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), false, 'catmullrom', 0.25), seg, r, 10), m)); (pai || mundo).add(t); return t; };
  const ROTS = [], vRot = new THREE.Vector3();
  function rotulo(txt, cls = '') { const d = document.createElement('div'); d.className = 'rotulo ' + cls; d.innerHTML = txt; const o = new CSS2DObject(d); o.userData.div = d; ROTS.push(o); return o; }
  function texto(txt, w, h, { cor = '#fff', fundo = null, fonte = 'bold 64px Arial', lp = 512, ap = 128 } = {}) {
    const c = document.createElement('canvas'); c.width = lp; c.height = ap; const g = c.getContext('2d'); if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, lp, ap); }
    g.fillStyle = cor; g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, lp / 2, ap / 2 + 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !fundo, toneMapped: false }));
  }
  function placa(desenho, w, h, lp = 256, ap = 256) { const c = document.createElement('canvas'); c.width = lp; c.height = ap; desenho(c.getContext('2d'), lp, ap); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: true })); }
  const perigo = (g, L, A) => { g.fillStyle = '#f7c600'; g.beginPath(); g.moveTo(L / 2, 8); g.lineTo(L - 8, A - 8); g.lineTo(8, A - 8); g.closePath(); g.fill(); g.lineWidth = 14; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#111'; g.fillRect(L / 2 - 10, 80, 20, 90); g.beginPath(); g.arc(L / 2, 200, 13, 0, 7); g.fill(); };
  const obrig = (tit, txt) => (g, L, A) => { g.fillStyle = '#fff'; g.fillRect(0, 0, L, A); g.fillStyle = '#0b57a4'; g.beginPath(); g.arc(L / 2, 96, 84, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.fillText(tit, L / 2, 106); g.fillStyle = '#111'; g.font = 'bold 21px Arial'; txt.split('|').forEach((l, i) => g.fillText(l, L / 2, 206 + i * 24)); };
  // plano vertical (placa, texto) virado para a direção "n" = '-x' | '+x' | '-y' | '+y'
  const virar = (m, n) => { m.rotation.set(Math.PI / 2, n === '-x' ? -Math.PI / 2 : n === '+x' ? Math.PI / 2 : n === '+y' ? Math.PI : 0, 0); return m; };

  const clicaveis = [], luzes = {}, din = {}, J = [];
  let robo, flange, tocha, folhaPorta = null, portaVis = 0, cadPronto = false;
  const triTcp = triade(70), triWorld = triade(180), triUser = triade(140);
  function triade(t) { const g = new THREE.Group(); [[0xe53935, [1, 0, 0]], [0x2e9e3f, [0, 1, 0]], [0x2a62d6, [0, 0, 1]]].forEach(([c, d]) => { const m = new THREE.MeshBasicMaterial({ color: c, depthTest: false, toneMapped: false }); const h = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.022, t * 0.022, t, 8), m), p = new THREE.Mesh(new THREE.ConeGeometry(t * 0.06, t * 0.2, 10), m); h.renderOrder = p.renderOrder = 5;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)); h.quaternion.copy(q); p.quaternion.copy(q); h.position.set(...d.map((v) => v * t / 2)); p.position.set(...d.map((v) => v * t * 1.08)); g.add(h, p); }); return g; }
  const texTela = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#1c1f22'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();

  // ================================================================ montagem (depois de receber a geometria)
  fetch('api/geo').then((r) => r.json()).then((geo) => { G = geo; PISO = geo.piso; mundo.position.y = -PISO / 1000; montar(); vista('geral', true); }).catch((e) => console.error('geometria da célula não carregou', e));

  function montar() {
    galpao(); linhaSkids(); cerca(); robos(); equipamentos(); estacao(); corpos(); efeitos();
    // o que fica no alto (tesouras do telhado, luminárias, coifas e dutos) não projeta sombra: a luz do galpão vem de muitas luminárias, e a sombra dura dessas peças riscava o teto da carroceria
    din.gTeto.traverse((o) => { o.castShadow = false; });
    mundo.add(triWorld); triWorld.position.set(0, 0, 0);
    mundo.add(triUser);
  }

  // ---------------------------------------------------------------- galpão
  function galpao() {
    const cp = document.createElement('canvas'); cp.width = cp.height = 1024; const gp = cp.getContext('2d'); gp.fillStyle = '#b1b5b0'; gp.fillRect(0, 0, 1024, 1024);
    let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 26000; i++) { const v = 150 + rnd() * 60; gp.fillStyle = `rgba(${v},${v + 3},${v},0.10)`; gp.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 3, 1 + rnd() * 3); }
    for (let i = 0; i < 90; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 30 + rnd() * 120, gr = gp.createRadialGradient(x, y, 0, x, y, r), e = rnd() > 0.5 ? 255 : 70; gr.addColorStop(0, `rgba(${e},${e},${e},0.05)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); gp.fillStyle = gr; gp.fillRect(x - r, y - r, 2 * r, 2 * r); }
    gp.strokeStyle = 'rgba(70,74,72,0.55)'; gp.lineWidth = 2.5; for (const q of [1, 513]) { gp.beginPath(); gp.moveTo(q, 0); gp.lineTo(q, 1024); gp.moveTo(0, q); gp.lineTo(1024, q); gp.stroke(); }
    const tp = new THREE.CanvasTexture(cp); tp.wrapS = tp.wrapT = THREE.RepeatWrapping; tp.repeat.set(7, 7); tp.colorSpace = THREE.SRGBColorSpace; tp.anisotropy = 8;
    const p = som(new THREE.Mesh(new THREE.PlaneGeometry(44000, 44000), new THREE.MeshPhysicalMaterial({ map: tp, roughness: 0.48, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.55 }))); p.position.set(1000, -1000, PISO); p.castShadow = false; mundo.add(p);
    // paredes de painel metálico com rodapé de alvenaria e faixa de janelas
    const cw = document.createElement('canvas'); cw.width = 512; cw.height = 512; const gw = cw.getContext('2d'); gw.fillStyle = '#d9dcda'; gw.fillRect(0, 0, 512, 512); gw.fillStyle = '#8c9190'; gw.fillRect(0, 420, 512, 92); gw.fillStyle = '#cfd9e3'; gw.fillRect(0, 40, 512, 70);
    gw.strokeStyle = 'rgba(90,96,98,0.5)'; gw.lineWidth = 2; for (let x = 0; x <= 512; x += 64) { gw.beginPath(); gw.moveTo(x, 110); gw.lineTo(x, 420); gw.stroke(); } gw.strokeStyle = 'rgba(70,80,90,0.7)'; for (let x = 0; x <= 512; x += 128) { gw.beginPath(); gw.moveTo(x, 40); gw.lineTo(x, 110); gw.stroke(); } gw.strokeRect(0, 40, 512, 70);
    const tw = new THREE.CanvasTexture(cw); tw.wrapS = THREE.RepeatWrapping; tw.repeat.set(7, 1); tw.colorSpace = THREE.SRGBColorSpace;
    const H = 8000, X0 = -11000, X1 = 13000, Y0 = -20000, Y1 = 18000, aco = mat(0x56606a, { roughness: 0.55, metalness: 0.5 });
    const parede = (x, y, larg, n) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(larg, H), new THREE.MeshStandardMaterial({ map: tw, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.3 })); virar(w, n); w.position.set(x, y, PISO + H / 2); w.receiveShadow = true; mundo.add(w); };
    parede((X0 + X1) / 2, Y1, X1 - X0, '-y'); parede((X0 + X1) / 2, Y0, X1 - X0, '+y'); parede(X1, (Y0 + Y1) / 2, Y1 - Y0, '-x'); parede(X0, (Y0 + Y1) / 2, Y1 - Y0, '+x');
    for (let y = Y0 + 2000; y < Y1; y += 6000) for (const x of [X0 + 150, X1 - 150]) cx(280, 280, H, mat(0x4f5960, { roughness: 0.6, metalness: 0.4 }), x, y, PISO + H / 2, mundo);
    const gT = din.gTeto = grupo(mundo);            // tudo o que fica no alto some quando a câmera sobe acima das luminárias (vista de cima)
    const teto = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Y1 - Y0), new THREE.MeshStandardMaterial({ color: 0xc9cdcb, roughness: 0.9, side: THREE.BackSide })); teto.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, PISO + H); gT.add(teto);
    for (let y = Y0 + 2000; y < Y1; y += 6000) { cx(X1 - X0, 200, 380, aco, (X0 + X1) / 2, y, PISO + H - 480, gT); cx(X1 - X0, 130, 70, aco, (X0 + X1) / 2, y, PISO + H - 1250, gT); for (let x = X0 + 1500; x < X1; x += 3000) { const d = cx(80, 80, 1050, aco, x, y, PISO + H - 860, gT); d.rotation.y = (x / 3000) % 2 ? 0.6 : -0.6; } }
    const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 2.2, toneMapped: false });
    for (let x = -7000; x <= 10000; x += 4250) for (let y = -15000; y <= 15000; y += 5000) { cx(1500, 360, 80, mat(0x3a4046, { metalness: 0.5 }), x, y, PISO + H - 1500, gT); cx(1430, 300, 8, led, x, y, PISO + H - 1544, gT); for (const d of [-600, 600]) cil(6, 1000, aco, 'z', x + d, y, PISO + H - 1000, gT, undefined, 8); }
    // corredor de pedestres e faixas de segurança
    const faixa = (x, y, lx, ly, cor, op = 1) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(lx, ly), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7, transparent: op < 1, opacity: op })); f.position.set(x, y, PISO + 1.4); f.receiveShadow = true; mundo.add(f); return f; };
    faixa(-4400, -1000, 1500, 36000, 0x2f8f57, 0.92); faixa(-3620, -1000, 80, 36000, 0xf4f4ee); faixa(-5180, -1000, 80, 36000, 0xf4f4ee);
    const C = G.cerca; for (const [x, y, lx, ly] of [[(C.x0 + C.x1) / 2, C.y0 - 260, C.x1 - C.x0 + 520, 80], [(C.x0 + C.x1) / 2, C.y1 + 260, C.x1 - C.x0 + 520, 80], [C.x0 - 260, (C.y0 + C.y1) / 2, 80, C.y1 - C.y0 + 520], [C.x1 + 260, (C.y0 + C.y1) / 2, 80, C.y1 - C.y0 + 520]]) faixa(x, y, lx, ly, COR.amarelo);
    // porta-paletes com caixas de peças estampadas, racks de componentes e outra célula ao fundo
    const azul = mat(0x1f4fa0, { roughness: 0.5, metalness: 0.3 }), lj = mat(0xe8641a, { roughness: 0.5, metalness: 0.2 }), cxm = mat(0x7b8791, { roughness: 0.6, metalness: 0.5 }), mad = mat(0xa9844f, { roughness: 0.95 });
    for (let m = 0; m < 5; m++) { const y0 = -14000 + m * 3000, xf = -9800;
      for (const dy of [0, 2900]) for (const dx of [-550, 550]) cx(90, 110, 5600, azul, xf + dx, y0 + dy, PISO + 2800, mundo);
      for (const nz of [1700, 3400, 5100]) for (const dx of [-550, 550]) cx(60, 2900, 140, lj, xf + dx, y0 + 1450, PISO + nz, mundo);
      for (const nz of [0, 1700, 3400]) for (const k of [0, 1]) if ((m + k + nz / 1700) % 3 !== 0) { const g = grupo(mundo, xf, y0 + 760 + k * 1400, PISO + nz + (nz ? 70 : 0)); cx(1000, 1200, 140, mad, 0, 0, 70, g); cx(980, 1180, 760, cxm, 0, 0, 520, g); cx(990, 1190, 50, mat(0x3f4a54, { metalness: 0.5 }), 0, 0, 925, g); } }
    // racks de peças estampadas perto da linha (laterais, portas) e empilhadeira parada
    for (let i = 0; i < 3; i++) { const g = grupo(mundo, 7600, -9000 + i * 3300, PISO), tub = mat(0x1f4fa0, { roughness: 0.5, metalness: 0.4 }); g.rotation.z = 0.04 * (i - 1);
      cx(2400, 1300, 120, tub, 0, 0, 60, g); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cx(80, 80, 1700, tub, sx * 1150, sy * 600, 900, g); for (const sy of [-1, 1]) cx(2400, 70, 70, tub, 0, sy * 600, 1720, g);
      for (let k = 0; k < 7; k++) { const pç = cx(40, 1000, 1150, mat(COR.chapa, { metalness: 0.85, roughness: 0.4 }), -900 + k * 300, 0, 740, g); pç.rotation.y = 0.12; } }
    { const g = grupo(mundo, 9300, 3600, PISO), am = mat(0xf2b600, { roughness: 0.45, metalness: 0.2 }), pt = mat(0x1d2023, { roughness: 0.7 }); g.rotation.z = 2.5;
      cx(1700, 1050, 700, am, 0, 0, 620, g); cx(1100, 1000, 500, pt, -150, 0, 1150, g); for (const sy of [-1, 1]) { cil(280, 220, pt, 'y', 520, sy * 470, 280, g); cil(220, 200, pt, 'y', -560, sy * 430, 220, g); cx(60, 60, 2200, pt, 880, sy * 300, 1250, g); cx(1100, 110, 45, mat(0x3a3f43, { metalness: 0.6 }), 1480, sy * 260, 60, g); }
      cx(900, 950, 60, pt, -150, 0, 2150, g); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cx(50, 50, 750, pt, -150 + sx * 420, sy * 440, 1790, g); }
    // extintor e quadro de avisos
    { const ex = grupo(mundo, C.x0 - 120, C.y0 + 250, PISO); cil(80, 520, mat(0xc4161c, { roughness: 0.3, metalness: 0.3 }), 'z', 0, 0, 460, ex); cil(42, 90, mat(0x17191b), 'z', 0, 0, 765, ex); cx(260, 30, 330, mat(0xc4161c), 0, -40, 1650, ex); }
  }

  // ---------------------------------------------------------------- linha de skids (transportador de roletes) e estações vizinhas
  function linhaSkids() {
    const L = G.linha, xc = G.car.xc, Y0 = -19000, Y1 = 17000, zT = L.topo, r = 44, azulE = mat(0x1d57a5, { roughness: 0.42, metalness: 0.3 }), cz = mat(0x4a5158, { roughness: 0.5, metalness: 0.4 });
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const k = c.getContext('2d'); k.fillStyle = '#b4babe'; k.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 26; i++) { k.fillStyle = i % 5 === 0 ? 'rgba(40,44,48,.22)' : `rgba(255,255,255,${0.05 + (i % 3) * 0.06})`; k.fillRect(i * 10 + (i % 4), 0, 2 + (i % 3), 32); }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; din.texRolo = tx;
    // dois trilhos de roletes (um por longarina do skid)
    const geo = new THREE.CylinderGeometry(r, r, 200, 20); geo.rotateZ(-Math.PI / 2); const n = Math.floor((Y1 - Y0) / 420), M = new THREE.Matrix4();
    for (const s of [-1, 1]) { const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: tx, metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9 }), n); for (let i = 0; i < n; i++) { M.makeTranslation(xc + s * 450, Y0 + 210 + i * 420, zT - r); im.setMatrixAt(i, M); } im.castShadow = im.receiveShadow = true; mundo.add(im);
      for (const d of [-125, 125]) cx(30, Y1 - Y0, 150, azulE, xc + s * 450 + d, (Y0 + Y1) / 2, zT - 80, mundo); }
    for (let y = Y0 + 600; y < Y1; y += 1680) { cx(1240, 80, 80, cz, xc, y, zT - 200, mundo); for (const s of [-1, 1]) { cx(80, 80, zT - 160 - PISO, cz, xc + s * 580, y, (zT - 160 + PISO) / 2, mundo); cx(180, 140, 12, mat(COR.escuro), xc + s * 580, y, PISO + 6, mundo); } }
    for (let y = Y0 + 1440; y < Y1; y += 3360) { cx(160, 260, 200, mat(0x1d57a5), xc + 760, y, zT - 190, mundo); cil(75, 240, mat(0x3a3f43), 'x', xc + 930, y, zT - 190, mundo); cil(80, 20, mat(0x2a2d30), 'x', xc + 1056, y, zT - 190, mundo); cx(120, 90, 70, mat(0x3a3f43), xc + 900, y, zT - 90, mundo);     // motorredutores com caixa de ligação
      cx(60, 1500, 150, mat(COR.amarelo, { roughness: 0.5 }), xc + 640, y, zT - 70, mundo); }                                                                                                    // proteção da corrente
    // sensores de posição do skid em suportes, calha de cabos ao longo da linha e emendas dos trechos
    for (let y = Y0 + 900; y < Y1; y += 2100) { cx(40, 40, 260, mat(COR.alu, { metalness: 0.6 }), xc - 640, y, zT - 40, mundo); cx(60, 36, 36, mat(COR.amarelo), xc - 612, y, zT + 70, mundo); cil(5, 5, new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffa21a, emissiveIntensity: 0.9 }), 'z', xc - 640, y, zT + 93, mundo, undefined, 8); }
    cx(120, Y1 - Y0, 60, mat(0xb9c0c5, { metalness: 0.8, roughness: 0.4 }), xc - 700, (Y0 + Y1) / 2, PISO + 120, mundo); for (const [dx, cor] of [[-25, 0x15171a], [5, 0x15171a], [30, 0xd97706]]) cil(10, Y1 - Y0, mat(cor, { roughness: 0.6 }), 'y', xc - 700 + dx, (Y0 + Y1) / 2, PISO + 162, mundo, undefined, 8);
    for (let y = Y0 + 600; y < Y1; y += 1680) cx(60, 60, 120 + 0, mat(0x4a5158), xc - 700, y, PISO + 60, mundo);
    // estações vizinhas: cabines fechadas com chapa e cortina de solda, por onde a carroceria chega e sai
    const cab = (ya, yb, nome) => { const g = grupo(mundo, xc, (ya + yb) / 2, PISO), comp = Math.abs(yb - ya), ch = mat(0xd7dbdd, { roughness: 0.5, metalness: 0.3 }), est = mat(0x39424a, { roughness: 0.5, metalness: 0.4 });
      for (const s of [-1, 1]) { cx(60, comp, 2600, ch, s * 1700, 0, 1300, g); for (let y = -comp / 2; y <= comp / 2 + 1; y += comp / 4) cx(120, 120, 2700, est, s * 1700, y, 1350, g); }
      cx(3520, comp, 60, ch, 0, 0, 2630, g); for (const sy of [-1, 1]) { cx(560, 60, 2600, ch, -1430, sy * comp / 2, 1300, g); cx(560, 60, 2600, ch, 1430, sy * comp / 2, 1300, g); cx(2300, 60, 500, ch, 0, sy * comp / 2, 2350, g);
        const tiras = new THREE.Mesh(new THREE.PlaneGeometry(2300, 2100), new THREE.MeshStandardMaterial({ color: 0x7a2a12, transparent: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 0.4 })); tiras.rotation.x = Math.PI / 2; tiras.position.set(0, sy * (comp / 2 - 40), 1050); g.add(tiras); }
      const t = texto(nome, 1700, 240, { cor: '#fff', fundo: '#1f4f9c', fonte: 'bold 56px Arial', lp: 1024, ap: 144 }); virar(t, '-x'); t.position.set(-1734, 0, 2250); g.add(t); };
    cab(-18600, -13200, 'ESTAÇÃO 30 · GEOMETRIA'); cab(8200, 14500, 'ESTAÇÃO 50 · RESPOT');
  }

  // ---------------------------------------------------------------- cerca: gradil com cortina de solda, porta e aberturas da linha com cortina de luz
  function cerca() {
    const C = G.cerca, V = G.vao, alt = C.alt, qd = mat(0x17191b, { roughness: 0.5, metalness: 0.3 });
    const mTela = () => { const t = texTela.clone(); t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }); };
    const mSolda = new THREE.MeshPhysicalMaterial({ color: 0xb8430c, transparent: true, opacity: 0.16, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false });   // anteparo de solda translúcido (filtra o clarão)
    function trecho(ax, a0, a1, fixo, porta) {
      const g = grupo(mundo), n = Math.max(1, Math.round((a1 - a0) / 1000)), passo = (a1 - a0) / n, pos = (a) => (ax === 'x' ? [a, fixo] : [fixo, a]);
      for (let i = 0; i <= n; i++) { const [x, y] = pos(a0 + i * passo); cx(60, 60, alt, mat(COR.amarelo, { roughness: 0.6 }), x, y, PISO + alt / 2, g); cx(160, 160, 10, mat(COR.escuro), x, y, PISO + 5, g); }
      for (let i = 0; i < n; i++) {
        const cc = a0 + (i + 0.5) * passo, [x, y] = pos(cc), ehPorta = porta !== undefined && Math.abs(cc - porta) < passo / 2;
        const pai = ehPorta ? (folhaPorta = grupo(g, x, y - passo / 2 + 30, 0)) : grupo(g), ox = ehPorta ? 0 : x, oy = ehPorta ? passo / 2 - 30 : y, hT = alt - 260;
        const tela = new THREE.Mesh(new THREE.PlaneGeometry(passo - 70, hT), mTela()); tela.material.map.repeat.set((passo - 70) / 40, hT / 40); tela.rotation.set(Math.PI / 2, ax === 'x' ? 0 : Math.PI / 2, 0); tela.position.set(ox, oy, PISO + 160 + hT / 2); pai.add(tela);
        const ant = new THREE.Mesh(new THREE.PlaneGeometry(passo - 90, 1500), mSolda); ant.rotation.copy(tela.rotation); ant.position.set(ox + (ax === 'x' ? 0 : 6), oy + (ax === 'x' ? 6 : 0), PISO + 200 + 750); pai.add(ant);
        for (const z of [PISO + 160, PISO + alt - 100]) cx(ax === 'x' ? passo - 60 : 30, ax === 'x' ? 30 : passo - 60, 30, qd, ox, oy, z, pai);
        for (const sd of [-1, 1]) cx(24, 24, hT, qd, ox + (ax === 'x' ? sd * (passo / 2 - 42) : 0), oy + (ax === 'x' ? 0 : sd * (passo / 2 - 42)), PISO + 160 + hT / 2, pai);
        if (ehPorta) { tela.userData.acao = 'porta'; const pux = cx(28, 130, 28, mat(COR.escuro), -34, passo - 130, PISO + 1050, pai); pux.userData.acao = 'porta'; const chave = cx(66, 44, 130, mat(COR.verm), 22, passo - 46, PISO + 1250, pai); chave.userData.acao = 'porta'; clicaveis.push(tela, pux, chave); }
      }
      return g;
    }
    const lx0 = trecho('y', C.y0, C.y1, C.x0, -1650); trecho('y', C.y0, C.y1, C.x1);
    for (const y of [C.y0, C.y1]) { trecho('x', C.x0, V.x0, y); trecho('x', V.x1, C.x1, y); }
    // sinalização
    const s1 = placa(perigo, 320, 280); virar(s1, '-x'); s1.position.set(C.x0 - 36, -700, PISO + 1350); lx0.add(s1);
    const s2 = placa(obrig('EPI', 'MÁSCARA DE SOLDA|OBRIGATÓRIA'), 320, 320); virar(s2, '-x'); s2.position.set(C.x0 - 36, -250, PISO + 1350); lx0.add(s2);
    const s3 = placa(obrig('!', 'ACESSO SÓ COM|ROBÔ EM TEACH'), 320, 320); virar(s3, '-x'); s3.position.set(C.x0 - 36, 200, PISO + 1350); lx0.add(s3);
    // cortinas de luz nas duas aberturas da linha: emissor e receptor encostados nos postes, feixes sempre desenhados, sensores de muting e lâmpada branca
    din.cort = {};
    for (const [k, y, ac] of [['e', C.y0, 'invadirEnt'], ['s', C.y1, 'invadirSai']]) {
      const g = grupo(mundo), fora = k === 'e' ? -1 : 1;
      for (const x of [V.x0 + 60, V.x1 - 60]) { cx(70, 70, 1960, mat(COR.amarelo, { roughness: 0.4 }), x, y, PISO + 1080, g); cx(40, 30, 1800, mat(0x1b1d1f, { roughness: 0.3 }), x + (x < G.car.xc ? 38 : -38), y, PISO + 1080, g); cx(180, 180, 12, mat(COR.escuro), x, y, PISO + 6, g); }
      const pts = []; for (let z = 240; z <= 1920; z += 120) pts.push(new THREE.Vector3(V.x0 + 100, y, PISO + z), new THREE.Vector3(V.x1 - 100, y, PISO + z));
      const feixe = new THREE.LineBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.7 }); g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), feixe));
      const zona = new THREE.Mesh(new THREE.PlaneGeometry(V.x1 - V.x0 - 200, 1700), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false })); zona.rotation.x = Math.PI / 2; zona.position.set(G.car.xc, y, PISO + 1080); zona.userData.acao = ac; g.add(zona); clicaveis.push(zona);
      const lamp = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }); cil(42, 90, lamp, 'z', V.x0 + 60, y, PISO + 2110, g); cil(46, 20, mat(COR.escuro), 'z', V.x0 + 60, y, PISO + 2055, g);
      const leds = []; for (const d of [-300, 300]) { const m = new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffa21a, emissiveIntensity: 0 }); leds.push(m);
        for (const x of [V.x0 - 60, V.x1 + 60]) { cx(50, 50, 760, mat(0x8a9297, { metalness: 0.6 }), x, y + d, PISO + 380, g); cx(60, 44, 44, mat(COR.amarelo), x + (x < G.car.xc ? 30 : -30), y + d, PISO + 720, g); cil(7, 6, m, 'z', x, y + d, PISO + 765, g, undefined, 10); cx(150, 150, 10, mat(COR.escuro), x, y + d, PISO + 5, g); } }
      const r = rotulo(`<b>Cortina de luz · ${k === 'e' ? 'entrada' : 'saída'} da linha</b><span>ativa</span>`); r.position.set(V.x0 - 60, y + fora * 200, PISO + 2300); g.add(r);
      din.cort[k] = { feixe, zona: zona.material, lamp, leds, r };
    }
  }

  // ---------------------------------------------------------------- robôs GP25 sobre pedestal, tocha e alimentador
  // R1 é o robô do aluno. R2, do outro lado da linha, repete espelhado o que o R1 faz (solda os mesmos cordões na lateral oposta): é só visual.
  const ROBOS = [];
  function criaRobo(pai, nome) {
    const bz = G.baseZ, pe = mat(0x2d3236, { roughness: 0.42, metalness: 0.35 }), A_ = mat(COR.aco, { metalness: 0.75, roughness: 0.3 }), R = { J: [], nome, pai, cabos: {} }, Jx = R.J;
    // pedestal de aço de 600 mm: sapata chumbada, coluna com nervuras, mesa de fixação e plaqueta
    cx(760, 760, 30, pe, -30, 0, PISO + 15, pai); cx(440, 440, bz - PISO - 60, pe, -30, 0, (PISO + bz - 30) / 2, pai); cx(640, 520, 30, pe, -70, 0, bz - 15, pai);
    for (let i = 0; i < 4; i++) { const r = cx(240, 16, 320, pe, 0, 0, PISO + 190, pai), a = i * Math.PI / 2 + Math.PI / 4; r.position.x = -30 + Math.cos(a) * 300; r.position.y = Math.sin(a) * 300; r.rotation.z = a; }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { cil(16, 14, A_, 'z', -30 + sx * 330, sy * 330, PISO + 37, pai, undefined, 6); cil(9, 30, A_, 'z', -30 + sx * 330, sy * 330, PISO + 45, pai, undefined, 8); cil(11, 18, A_, 'z', -70 + sx * 270, sy * 210, bz + 6, pai, undefined, 6); }
    { const t = texto(nome, 150, 60, { cor: '#111', fundo: '#f2c200', fonte: 'bold 80px Arial', lp: 320, ap: 128 }); virar(t, '-y'); t.position.set(-30, -222, PISO + 420); pai.add(t); }
    R.robo = grupo(pai, 0, 0, bz);
    Jx[0] = grupo(R.robo, 0, 0, 505); Jx[1] = grupo(Jx[0], 150, 0, 0); Jx[2] = grupo(Jx[1], 0, 0, 760); Jx[3] = grupo(Jx[2], 795, 0, 200); Jx[4] = grupo(Jx[3]); Jx[5] = grupo(Jx[4]);
    R.flange = new THREE.Group(); R.flange.matrixAutoUpdate = false; R.flange.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)).setPosition(100, 0, 0); Jx[5].add(R.flange);
    // ---- tocha MIG/MAG robótica (coordenadas da flange: Z para fora, X "para cima" na posição zero): flange isolante, sensor anticolisão,
    // corpo com entrada do cabo, pescoço de cobre a 35°, bocal e bico de contato; o arame sai pelo eixo Z da ferramenta
    const tc = R.tocha = grupo(R.flange), T = G.tocha, pto = mat(0x17191b, { roughness: 0.5, metalness: 0.3 }), cobre = mat(0xb87333, { metalness: 0.9, roughness: 0.35 }), crom = mat(0xd9dde0, { metalness: 0.95, roughness: 0.18 });
    cil(50, 14, A_, 'z', 0, 0, 7, tc); for (let i = 0; i < 6; i++) cil(5, 5, pto, 'z', 38 * Math.cos(i * 1.047), 38 * Math.sin(i * 1.047), 16, tc, undefined, 6);
    cil(46, 10, mat(0x7a4a1c, { roughness: 0.6 }), 'z', 0, 0, 19, tc); cil(40, 46, pto, 'z', 0, 0, 47, tc); cil(42, 6, mat(COR.amarelo), 'z', 0, 0, 58, tc); cil(30, 12, A_, 'z', 0, 0, 76, tc); cil(6, 26, pto, 'x', 46, 0, 44, tc, undefined, 8);
    cx(64, 56, 76, pto, 8, 0, 118, tc); cx(20, 60, 30, mat(0xc4161c), 34, 0, 150, tc); cil(22, T.reto - 150, pto, 'z', 0, 0, (150 + T.reto) / 2, tc); for (const z of [176, 196, 216]) cil(23.5, 5, mat(0x2a2d30), 'z', 0, 0, z, tc); cil(26, 22, crom, 'z', 0, 0, T.reto - 8, tc);
    const pesc = grupo(tc, 0, 0, T.reto); pesc.rotation.y = -T.ang * D2R;                    // a partir daqui o eixo Z é o do arame
    cil(12, 70, cobre, 'z', 0, 0, 35, pesc); cil(16, 14, crom, 'z', 0, 0, 74, pesc); cil(17, 5, pto, 'z', 0, 0, 83, pesc); cil(13, 44, crom, 'z', 0, 0, 100, pesc, 11.5); cil(5, 10, cobre, 'z', 0, 0, 127, pesc, 3.2, 12);
    R.arame = cil(0.9, 1, mat(0xc9862b, { metalness: 0.9, roughness: 0.3 }), 'z', 0, 0, 0, pesc, undefined, 8); R.arameBase = 131;
    // ---- alimentador de arame sobre o braço U (4 roletes), com a entrada do conduíte e o motor
    const al = grupo(Jx[2], 40, 0, 300), azf = mat(0x1d57a5, { roughness: 0.4, metalness: 0.3 }); cx(300, 190, 14, pto, 0, 0, -20, al); cx(300, 170, 150, azf, 0, 0, 60, al); cx(230, 176, 90, pto, -10, 0, 70, al); cil(20, 30, crom, 'x', 165, 0, 60, al); cil(16, 30, crom, 'x', -165, 0, 60, al);
    cil(52, 90, mat(0x2a2d30, { metalness: 0.5 }), 'y', -60, 130, 60, al); cx(60, 8, 60, new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.5, roughness: 0.1 }), 60, -88, 70, al); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cil(7, 10, A_, 'z', sx * 130, sy * 80, -10, al, undefined, 6);
    const tAl = texto('ALIMENTADOR', 210, 40, { cor: '#fff', fonte: 'bold 44px Arial', lp: 640, ap: 100 }); virar(tAl, '-y'); tAl.position.set(-30, -86, 104); al.add(tAl);
    // abraçadeiras do pacote de cabos no braço L e no antebraço
    for (const z of [180, 520]) { cx(60, 30, 80, pto, 0, -265, z, Jx[1]); cil(34, 30, mat(0x2a2d30), 'y', 0, -292, z, Jx[1], undefined, 14); }
    R.ancFeeder = grupo(al, 180, 0, 60); R.ancFeederTras = grupo(al, -180, 0, 60); R.ancTocha = grupo(tc, 46, 0, 118); R.ancL1 = grupo(Jx[1], 0, -300, 180); R.ancL2 = grupo(Jx[1], 0, -300, 520); R.ancBase = grupo(Jx[0], -150, -235, -200);
    // caixa de conectores atrás da base (cabo do robô) e entrada de ar
    cx(60, 190, 120, pto, -372, 0, bz + 110, pai); cil(26, 40, mat(0x8a9297, { metalness: 0.8, roughness: 0.3 }), 'x', -420, -30, bz + 110, pai); cil(12, 30, mat(0xc9a227, { metalness: 0.8 }), 'x', -415, 50, bz + 90, pai, undefined, 10);
    ROBOS.push(R); return R;
  }
  // casca de laranja da pintura a pó: relevo muito fino, só para o reflexo não ficar de espelho perfeito (o CAD não tem UV: mapeamento em caixa)
  let txPint = null;
  function texPintura() { if (txPint) return txPint; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); let sd = 99; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 2600; i++) { const x = rnd() * 256, y = rnd() * 256, r = 3 + rnd() * 6, v = rnd() > 0.5 ? 255 : 0, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},0.16)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    txPint = new THREE.CanvasTexture(c); txPint.wrapS = txPint.wrapT = THREE.RepeatWrapping; return txPint; }
  function uvCaixa(ge, esc) { const p = ge.attributes.position, n = ge.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ax >= ay && ax >= az) { uv[i * 2] = y / esc; uv[i * 2 + 1] = z / esc; } else if (ay >= az) { uv[i * 2] = x / esc; uv[i * 2 + 1] = z / esc; } else { uv[i * 2] = x / esc; uv[i * 2 + 1] = y / esc; } } ge.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  function carregaCad() {
    const pintura = {};
    const matRobo = (c) => { const k = c.join(','); if (pintura[k]) return pintura[k]; let m;
      if (c[2] > 0.3 && c[0] < 0.1) m = new THREE.MeshPhysicalMaterial({ color: COR.azulY, roughness: 0.42, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.09, envMapIntensity: 1.0, bumpMap: texPintura(), bumpScale: 0.35 });      // azul Yaskawa
      else if (c[0] > 0.6) m = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.35, metalness: 0.75, envMapIntensity: 0.8 });                                                        // tubo do antebraço / tampas
      else if (c[0] > 0.1) m = new THREE.MeshStandardMaterial({ color: 0x9aa1a6, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.9 });                                                          // flange
      else m = new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.9, bumpMap: texPintura(), bumpScale: 0.5 });                                 // tampas e motores pretos
      return (pintura[k] = m); };
    fetch('modelos/gp25.bin').then((r) => r.arrayBuffer()).then((buf) => {
      const n = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), ini = 4 + n;
      for (const e of cab.elos) for (const g of e.grupos) {
        const q = new Int16Array(buf, ini + g.oPos, g.nv * 3), nq = new Int8Array(buf, ini + g.oNor, g.nv * 3), pos = new Float32Array(g.nv * 3), nor = new Float32Array(g.nv * 3);
        for (let i = 0; i < pos.length; i++) { pos[i] = (q[i] + 32768) / 65535 * g.tam[i % 3] + g.min[i % 3]; nor[i] = nq[i] / 127; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setIndex(new THREE.BufferAttribute(g.idx === 'u16' ? new Uint16Array(buf, ini + g.oIdx, g.ni) : new Uint32Array(buf, ini + g.oIdx, g.ni), 1)); uvCaixa(geo, 0.06);
        for (const R of ROBOS) { const pais = { base: R.robo, s: R.J[0], l: R.J[1], u: R.J[2], r: R.J[3], b: R.J[4], t: R.J[5] }, me = som(new THREE.Mesh(geo, matRobo(g.cor))); me.userData.cad = true; pais[e.nome].add(me); }
      }
      // etiquetas coladas na carcaça (posição achada por raio no próprio CAD)
      const eixo = (nm) => (c, L, A) => { c.fillStyle = '#f4f6f7'; c.beginPath(); c.roundRect(2, 2, L - 4, A - 4, 14); c.fill(); c.strokeStyle = '#101214'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#101214'; c.font = 'bold 62px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, L / 2, A / 2 + 3); c.font = 'bold 44px Arial'; c.fillText('−', 34, A / 2); c.fillText('+', L - 34, A / 2); };
      const logo = (c, L, A) => { c.clearRect(0, 0, L, A); c.fillStyle = '#ffffff'; c.font = '900 76px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('YASKAWA', L / 2, A / 2 + 4); };
      const tipo = (c, L, A) => { const gr = c.createLinearGradient(0, 0, L, A); gr.addColorStop(0, '#9aa1a6'); gr.addColorStop(0.5, '#c2c7cb'); gr.addColorStop(1, '#8b9297'); c.fillStyle = gr; c.fillRect(0, 0, L, A); c.strokeStyle = '#555c62'; c.lineWidth = 3; c.strokeRect(3, 3, L - 6, A - 6);
        c.fillStyle = '#15181a'; c.font = '900 40px Arial'; c.fillText('YASKAWA', 18, 48); c.font = 'bold 25px Arial'; c.fillText('MOTOMAN-GP25', 18, 92); c.font = '21px Arial'; c.fillText('TYPE  YR-1-06VXH25-A00', 18, 128); c.fillText('PAYLOAD  25 kg', 18, 158); c.fillText('MASS  250 kg', 18, 188); c.fillText('simulador didático', 18, 226); };
      for (const R of ROBOS) { const Jx = R.J;
        etiqueta(R.robo, [-100, -900, 110], [0, 1, 0], 150, 110, [0, 0, 1], tipo, 336, 256); etiqueta(R.robo, [-900, 60, 120], [1, 0, 0], 60, 52, [0, 0, 1], perigo);
        etiqueta(Jx[0], [60, -900, 60], [0, 1, 0], 86, 36, [0, 0, 1], eixo('S'), 256, 108); etiqueta(Jx[1], [0, 900, 380], [0, -1, 0], 86, 36, [0, 0, 1], eixo('L'), 256, 108);
        etiqueta(Jx[2], [90, -900, 60], [0, 1, 0], 80, 34, [1, 0, 0], eixo('U'), 256, 108); etiqueta(Jx[3], [-80, 900, 0], [0, -1, 0], 46, 20, [1, 0, 0], eixo('R'), 256, 108); etiqueta(Jx[4], [20, -900, 0], [0, 1, 0], 46, 20, [1, 0, 0], eixo('B'), 256, 108); }
      cadPronto = true;
    }).catch((e) => console.error('modelo do robô não carregou', e));
  }
  function etiqueta(pai, orig, dir, w, h, cima, desenho, lp = 256, ap = 256) {
    pai.updateWorldMatrix(true, true); const d0 = new THREE.Vector3(...dir);
    const hit = new THREE.Raycaster(new THREE.Vector3(...orig).applyMatrix4(pai.matrixWorld), d0.clone().transformDirection(pai.matrixWorld), 0, 8).intersectObjects(pai.children.filter((c) => c.userData.cad), false)[0]; if (!hit) return null;
    const n = hit.face.normal.clone().normalize(); if (n.dot(d0) > 0) n.negate(); if (-n.dot(d0) < 0.75) n.copy(d0).negate();
    const p = pai.worldToLocal(hit.point.clone()).addScaledVector(n, 0.8 / 1000 / pai.getWorldScale(new THREE.Vector3()).x), up = new THREE.Vector3(...cima); up.addScaledVector(n, -up.dot(n)).normalize();
    const m = placa(desenho, w, h, lp, ap); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.roughness = 0.45; m.castShadow = false;
    m.matrixAutoUpdate = false; m.matrix.makeBasis(new THREE.Vector3().crossVectors(up, n), up, n).setPosition(p); pai.add(m); return m;
  }
  function robos() {
    const r1 = criaRobo(mundo, 'R1'); robo = r1.robo; flange = r1.flange; tocha = r1.tocha; J.push(...r1.J);
    tocha.add(triTcp); din.rTcp = rotulo('<b>TCP</b>'); tocha.add(din.rTcp); din.rArco = rotulo('<b>Arco</b><span>0 A</span>', 'alarme'); din.rArco.visible = false; tocha.add(din.rArco);
    din.gEsp = grupo(mundo, 2 * G.car.xc, 0, 0); din.gEsp.rotation.z = Math.PI;        // do outro lado da linha, virado para a carroceria
    criaRobo(din.gEsp, 'R2'); const r = rotulo('<b>R2</b><span>espelha o R1 na lateral oposta</span>'); r.position.set(0, 0, 1500); din.gEsp.add(r);
    din.mCabo = mat(0x1b1d1f, { roughness: 0.75 }); carregaCad();
  }

  // ---------------------------------------------------------------- equipamentos de cada robô, fora do gradil: controlador, fonte, barrica de arame e gás
  // "pai" tem o robô na origem; no R2 o conjunto inteiro fica girado 180°, do outro lado da célula
  function kitRobo(pai, nome) {
    const X = G.cerca.x0 - 420, CX0 = G.cerca.x0, bz = G.baseZ, pto = mat(0x1b1d1f, { roughness: 0.6 }), plg = mat(0x2a2d30, { roughness: 0.45, metalness: 0.4 }), galv = mat(0xaab1b6, { metalness: 0.75, roughness: 0.35 }), A_ = mat(COR.aco, { metalness: 0.75, roughness: 0.3 });
    // ---- controlador YRC1000 (598 x 490 x 427 mm) sobre base, com o pendant no gancho e a chave geral
    { const g = grupo(pai, X, 500, PISO); cx(560, 660, 620, mat(COR.grafite), 0, 0, 310, g); cx(427, 598, 490, mat(0xe9ebec, { roughness: 0.4, metalness: 0.2 }), 0, 0, 865, g); cx(6, 560, 450, mat(0xdfe2e4, { roughness: 0.35 }), -216, 0, 865, g);
      for (const sy of [-1, 1]) { cx(440, 6, 500, mat(0xd3d7d9, { roughness: 0.4 }), 0, sy * 302, 865, g); for (let i = 0; i < 9; i++) cx(180, 3, 8, mat(0x6e767c), 60, sy * 306, 700 + i * 18, g); }
      cx(8, 598, 60, mat(COR.azulY), -214, 0, 1085, g); const lg = texto('YASKAWA   YRC1000', 430, 52, { cor: '#fff', fonte: 'bold 46px Arial', lp: 860, ap: 104 }); virar(lg, '-x'); lg.position.set(-219, 0, 1085); g.add(lg);
      const tn = texto(nome, 90, 50, { cor: '#111', fundo: '#f2c200', fonte: 'bold 80px Arial', lp: 256, ap: 128 }); virar(tn, '-x'); tn.position.set(-220, -230, 1030); g.add(tn);
      cil(34, 20, mat(0xf2c200), 'x', -224, -200, 930, g); const ch = cx(26, 20, 70, mat(0xc4161c), -240, -200, 930, g); ch.rotation.x = 0.5; cil(26, 16, mat(COR.verm), 'x', -228, 210, 960, g); cil(34, 6, mat(COR.amarelo), 'x', -221, 210, 960, g);
      for (const [y, c] of [[100, 0x1fb34a], [150, 0xf2f2f0]]) cil(11, 10, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 }), 'x', -222, y, 960, g, undefined, 12);
      cx(40, 150, 300, mat(0x3a4046), -240, 40, 790, g); cx(26, 110, 190, mat(0x1b1d1f), -262, 40, 820, g); cx(6, 80, 60, new THREE.MeshStandardMaterial({ color: 0x0c2a44, emissive: 0x2b7cc9, emissiveIntensity: 0.7 }), -276, 40, 860, g); cil(14, 8, mat(COR.verm), 'x', -278, 80, 900, g, undefined, 12);
      tubo([[X - 262, 0, PISO + 730], [X - 310, -40, PISO + 520], [X - 270, -110, PISO + 430], [X - 215, -160, PISO + 640]].map((q) => [q[0], q[1] + 500, q[2]]), 7, pto, pai, 30);
      // cabo do robô: sai por trás do controlador, passa sob o gradil, corre no passa-cabos e sobe até a caixa de conectores atrás da base
      tubo([[X + 214, 440, PISO + 700], [X + 250, 440, PISO + 400], [X + 262, 436, PISO + 60], [X + 300, 420, PISO + 19], [CX0 + 200, 330, PISO + 19], [-900, 120, PISO + 19], [-560, -20, PISO + 19], [-470, -30, PISO + 60], [-452, -30, PISO + 300], [-450, -30, bz + 40], [-446, -30, bz + 96], [-428, -30, bz + 110]], 17, pto, pai, 120);
      cil(22, 34, plg, 'x', X + 228, 440, PISO + 700, pai);
      { const A = [CX0 + 120, 352], B = [-640, 12], Lc = Math.hypot(B[0] - A[0], B[1] - A[1]), pc = grupo(pai, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, PISO); pc.rotation.z = Math.atan2(B[1] - A[1], B[0] - A[0]);
        cx(Lc, 220, 40, mat(0x17191b, { roughness: 0.85 }), 0, 0, 20, pc); cx(Lc, 120, 4, mat(0xf2c200, { roughness: 0.6 }), 0, 0, 41, pc); for (const s of [-1, 1]) { const r = cx(Lc, 60, 8, mat(0x17191b, { roughness: 0.85 }), 0, s * 132, 17, pc); r.rotation.x = s * -0.55; } } }
    // ---- fonte de solda MIG/MAG sobre carrinho, com o cabo de corrente e o cabo obra
    { const g = grupo(pai, X, 1500, PISO), az = mat(COR.azulY, { roughness: 0.4, metalness: 0.3 });
      cx(700, 460, 60, mat(COR.grafite), 0, 0, 130, g); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cil(50, 40, pto, 'y', sx * 270, sy * 200, 50, g, undefined, 16);
      cx(640, 400, 640, az, 0, 0, 480, g); cx(660, 420, 30, mat(0x15171a), 0, 0, 815, g); for (const sy of [-1, 1]) cil(14, 560, A_, 'x', 0, sy * 150, 870, g, undefined, 10);
      cx(8, 360, 250, mat(0x15171a, { roughness: 0.3 }), -324, 0, 600, g); cx(4, 150, 60, new THREE.MeshStandardMaterial({ color: 0x08240f, emissive: 0x35e06a, emissiveIntensity: 0.9 }), -329, -70, 650, g);
      const led = new THREE.MeshStandardMaterial({ color: 0x241008, emissive: 0xff7a1a, emissiveIntensity: 0 }); cx(4, 60, 60, led, -329, 90, 650, g); (din.ledFonte = din.ledFonte || []).push(led); for (const y of [-120, -60, 0]) cil(16, 14, mat(0x2a2d30), 'x', -332, y, 540, g, undefined, 14);
      for (const y of [-110, 110]) cil(26, 24, mat(0xb87333, { metalness: 0.9, roughness: 0.3 }), 'x', -332, y, 280, g); for (let i = 0; i < 7; i++) cx(4, 330, 8, mat(0x0b3f7c), -322, 0, 380 + i * 16, g);
      const tf = texto('FONTE MIG/MAG 350 A', 380, 44, { cor: '#fff', fonte: 'bold 44px Arial', lp: 900, ap: 104 }); virar(tf, '-x'); tf.position.set(-325, 0, 760); g.add(tf);
      // cabo de corrente e mangueira de gás: da fonte, por baixo do gradil, no piso até o pedestal e sobem pelo robô até o alimentador (trecho móvel desenhado a cada quadro)
      tubo([[X + 320, 1420, PISO + 300], [X + 380, 1400, PISO + 120], [X + 420, 1380, PISO + 16], [CX0 + 200, 1200, PISO + 16], [-900, 620, PISO + 16], [-520, 260, PISO + 16], [-420, 180, PISO + 60], [-400, 170, PISO + 500], [-380, 165, bz + 60], [-330, 150, bz + 240]], 14, mat(0x101113, { roughness: 0.7 }), pai, 110);
      // cabo obra (negativo): da fonte até o borne de aterramento no trilho do transportador
      tubo([[X + 320, 1610, PISO + 280], [X + 400, 1640, PISO + 60], [X + 460, 1660, PISO + 14], [CX0 + 300, 1900, PISO + 14], [200, 2300, PISO + 14], [1100, 2380, PISO + 14], [1380, 2380, PISO + 60], [1425, 2380, PISO + 250]], 11, mat(0x101113, { roughness: 0.7 }), pai, 90);
      cx(60, 80, 40, mat(0xb87333, { metalness: 0.9, roughness: 0.3 }), 1432, 2380, PISO + 262, pai); }
    // ---- barrica de arame (250 kg) com cúpula e conduíte até a base do robô; barrica reserva ao lado
    { const g = grupo(pai, X, 2500, PISO); for (const dx of [0, -620]) { cil(260, 820, mat(0x8a6a3c, { roughness: 0.85 }), 'z', dx, 0, 410, g); cil(264, 40, mat(0x23282c), 'z', dx, 0, 20, g); cil(264, 30, mat(0x23282c), 'z', dx, 0, 800, g); cil(266, 14, mat(0x6e767c, { metalness: 0.7 }), 'z', dx, 0, 300, g); cil(266, 14, mat(0x6e767c, { metalness: 0.7 }), 'z', dx, 0, 560, g); }
      cil(262, 40, mat(0x3a2a1c), 'z', -620, 0, 835, g);
      const cup = som(new THREE.Mesh(new THREE.ConeGeometry(262, 300, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide }))); cup.rotation.x = Math.PI / 2; cup.position.z = 970; g.add(cup);
      const tb = texto('ARAME ER70S-6 Ø1,0', 420, 60, { cor: '#111', fundo: '#f3f3f1', fonte: 'bold 44px Arial', lp: 760, ap: 100 }); virar(tb, '-x'); tb.position.set(-264, 0, 480); g.add(tb);
      tubo([[X, 2500, PISO + 1115], [X + 40, 2480, PISO + 1500], [X + 260, 2380, PISO + 1380], [X + 400, 2300, PISO + 500], [X + 430, 2280, PISO + 20], [CX0 + 220, 2000, PISO + 12], [-1000, 900, PISO + 12], [-560, 330, PISO + 12], [-440, 210, PISO + 60], [-420, 195, PISO + 500], [-395, 180, bz + 60], [-340, 160, bz + 240]], 8, mat(0x2a62d6, { roughness: 0.5 }), pai, 120); }
    // ---- gás de proteção: descida da rede (Ar + CO2) com válvula, regulador e fluxômetro presos por fora do gradil, mangueira até a fonte
    { const y = 2050, x = CX0 - 60; cil(13, 5600, galv, 'z', x - 30, y, PISO + 4400, pai, undefined, 10); cx(10, 260, 360, mat(0x8a9297, { metalness: 0.6 }), x + 8, y, PISO + 1500, pai); cx(70, 120, 90, mat(0xb8860b, { metalness: 0.8, roughness: 0.3 }), x - 30, y, PISO + 1560, pai); cx(20, 90, 14, mat(COR.amarelo), x - 30, y, PISO + 1690, pai);
      cil(34, 16, mat(0xf2f2f0), 'x', x - 70, y, PISO + 1600, pai); cil(30, 10, mat(0x17191b), 'x', x - 66, y, PISO + 1600, pai); cil(12, 180, new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.6, roughness: 0.1 }), 'z', x - 30, y + 60, PISO + 1700, pai, undefined, 12);
      const tg = texto('Ar + CO2', 200, 50, { cor: '#111', fundo: '#f2c200', fonte: 'bold 52px Arial', lp: 420, ap: 104 }); virar(tg, '-x'); tg.position.set(x - 48, y, PISO + 1900); pai.add(tg);
      tubo([[x - 30, y, PISO + 1515], [x - 60, y - 40, PISO + 1300], [x - 200, y - 200, PISO + 900], [X + 100, 1700, PISO + 820], [X + 40, 1560, PISO + 800]], 6, mat(0x1f9a3a, { roughness: 0.5 }), pai, 50); }
  }
  function equipamentos() {
    const C = G.cerca, cinza = mat(0xd9dcdb, { roughness: 0.42, metalness: 0.25 }), X = C.x0 - 420, xc = G.car.xc, galv = mat(0xaab1b6, { metalness: 0.75, roughness: 0.35 });
    kitRobo(mundo, 'R1'); kitRobo(din.gEsp, 'R2');
    // ---- coluna de comando de 2,0 m (dispositivos na altura do operador), ao lado da porta
    { const painel = grupo(mundo, X + 60, -820, PISO), face = -158, zc = (h) => h * 1000;
      cx(320, 520, 100, mat(COR.escuro), 0, 0, 50, painel); cx(300, 500, 1850, cinza, 0, 0, 1025, painel); cx(6, 460, 1500, mat(0xcfd3d2, { roughness: 0.4 }), -152, 0, 1100, painel); for (const z of [300, 1700]) cx(10, 16, 90, mat(0x17191b), -156, 215, z, painel);
      const bot = (y, h, cor, r = 16, acao, emis) => { cil(r + 6, 6, mat(COR.aco, { metalness: 0.8, roughness: 0.3 }), 'x', face, y, zc(h), painel); const b = cil(r, 16, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, emissive: emis ? cor : 0x000000, emissiveIntensity: 0 }), 'x', face - 8, y, zc(h), painel); if (acao) { b.userData.acao = acao; clicaveis.push(b); } return b; };
      cil(46, 4, mat(COR.amarelo), 'x', face, -130, zc(1.10), painel); const cog = bot(-130, 1.10, COR.verm, 20, 'emergCel'); cog.scale.x = 2.2; luzes.cog = cog;
      luzes.reset = bot(20, 0.95, 0x2f6fd0, 16, 'protOk', true); bot(130, 0.95, 0x1f9a3a, 16, 'partida');
      luzes.aut = bot(-130, 1.33, 0x1f9a3a, 14, null, true); luzes.prot = bot(0, 1.33, 0xf0f0f0, 14, null, true); luzes.falha = bot(130, 1.33, COR.verm, 14, null, true);
      const pl = (t, y, h, w = 150) => { const m = texto(t, w, 30, { cor: '#111', fundo: '#f3f3f1', fonte: 'bold 38px Arial', lp: Math.round(512 * w / 150), ap: 100 }); virar(m, '-x'); m.position.set(face - 2, y, zc(h)); painel.add(m); };
      pl('EMERGÊNCIA', -130, 1.02); pl('RESET PROTEÇÃO', 20, 0.89, 120); pl('PARTIDA', 130, 0.89, 90); pl('AUTOMÁTICO', -130, 1.27, 110); pl('PROTEÇÃO OK', 0, 1.27, 110); pl('FALHA', 130, 1.27, 90); pl('EST. 40 · SOLDA MAG · GP25', 0, 1.78, 400);
      cil(22, 60, mat(COR.escuro), 'z', 0, 0, 1980, painel);
      const col = (cor, z) => { const m = new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: 0.85, emissive: cor, emissiveIntensity: 0, roughness: 0.3 }); cil(34, 70, m, 'z', 0, 0, z, painel); return m; };
      luzes.cVerm = col(COR.verm, 2190); luzes.cAmar = col(0xf2b600, 2118); luzes.cVerde = col(0x1fb34a, 2046);
      // eletroduto da coluna até a eletrocalha
      cil(16, 2250 - 2000 + 700, galv, 'z', 100, 0, 2000 + 475, painel, undefined, 10); }
    // ---- eletrocalha perfurada em volta da célula (acima do gradil), com as descidas para os controladores, e a rede de ar comprimido
    { const z = PISO + 2950, ec = mat(0xb9c0c5, { metalness: 0.8, roughness: 0.4 }), ar = mat(0x1d6fd0, { roughness: 0.4, metalness: 0.2 }), x0 = C.x0 - 260, x1 = C.x1 + 260, y0 = C.y0 - 0, y1 = C.y1 + 0;
      const calha = (xa, ya, xb, yb) => { const L = Math.hypot(xb - xa, yb - ya), g = grupo(mundo, (xa + xb) / 2, (ya + yb) / 2, z); g.rotation.z = Math.atan2(yb - ya, xb - xa); cx(L, 200, 6, ec, 0, 0, 0, g); for (const s of [-1, 1]) cx(L, 6, 60, ec, 0, s * 100, 30, g); for (let d = -L / 2 + 300; d < L / 2; d += 1500) { cil(7, 5050 - 2950, galv, 'z', d, 0, (8000 - 2950) / 2, g, undefined, 6); cx(40, 260, 30, galv, d, 0, -18, g); }
        for (const [dy, cor, r] of [[-50, 0x15171a, 14], [-15, 0x15171a, 10], [20, 0x2a62d6, 8], [50, 0xd97706, 9]]) cil(r, L - 40, mat(cor, { roughness: 0.6 }), 'x', 0, dy, 6 + r, g, undefined, 8); };
      calha(x0, y0, x0, y1); calha(x1, y0, x1, y1);
      for (const [x, y] of [[x0, 500], [x1, -500]]) { cx(120, 60, 2950 - 1130, ec, x - (x < xc ? 0 : 0), y, PISO + (2950 + 1130) / 2, mundo); }
      // rede de ar comprimido: tubo azul ao longo da célula, a 3,3 m, com válvula de esfera em cada descida
      cil(22, y1 - y0 + 1200, ar, 'y', x0 - 160, (y0 + y1) / 2, PISO + 3300, mundo, undefined, 12); for (let y = y0; y <= y1; y += 2030) { cil(6, 4700, galv, 'z', x0 - 160, y, PISO + 3300 + 2350, mundo, undefined, 6); } }
    // ---- exaustão de fumos: uma coifa sobre cada lado da carroceria, braços até o duto principal que segue para a parede
    { const ch = mat(0xc9ced2, { metalness: 0.7, roughness: 0.4 }), mC = new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), zH = PISO + 3250;
      for (const x of [G.xs - 100, 2 * xc - G.xs + 100]) { const g = grupo(din.gTeto, x, -100, zH); const coifa = som(new THREE.Mesh(new THREE.CylinderGeometry(190, 900, 420, 4, 1, true), mC)); coifa.rotation.set(Math.PI / 2, Math.PI / 4, 0); g.add(coifa); cx(1290, 1290, 30, ch, 0, 0, -215, g).material = mC; cil(170, 1500, ch, 'z', 0, 0, 950, g, undefined, 20); cil(180, 40, mat(0x6e767c, { metalness: 0.7 }), 'z', 0, 0, 240, g, undefined, 20); }
      const gd = grupo(din.gTeto, xc, -100, zH + 1750); cil(240, 2 * (xc - G.xs) + 700, ch, 'x', 0, 0, 0, gd, undefined, 22); cil(260, 12000, ch, 'y', 0, -6200 + 100, 0, gd, undefined, 22); for (let y = -1500; y > -12000; y -= 2500) { cil(266, 50, mat(0x6e767c, { metalness: 0.7 }), 'y', 0, y, 0, gd, undefined, 22); for (const s of [-1, 1]) cil(6, 2800, galv, 'z', s * 200, y, 1500, gd, undefined, 6); } }
    // ---- em volta: armário de consumíveis, bancada, carrinho de bocais, lixeira de sucata, quadro de gestão à vista
    { const g = grupo(mundo, X - 60, -2700, PISO), am = mat(0x2f6fb5, { roughness: 0.5, metalness: 0.3 }); cx(500, 1000, 1900, am, 0, 0, 950, g); cx(6, 480, 1800, mat(0x27609f), -252, -250, 950, g); cx(6, 480, 1800, mat(0x27609f), -252, 250, 950, g); for (const y of [-30, 30]) cx(14, 16, 160, mat(COR.aco, { metalness: 0.8 }), -262, y, 1000, g);
      const t = texto('CONSUMÍVEIS DE SOLDA', 800, 80, { cor: '#fff', fonte: 'bold 60px Arial', lp: 1100, ap: 120 }); virar(t, '-x'); t.position.set(-257, 0, 1750); g.add(t); }
    { const g = grupo(mundo, X - 900, -1750, PISO), al = mat(COR.alu, { metalness: 0.6, roughness: 0.35 }); cx(700, 1500, 40, mat(0x6b4a2a, { roughness: 0.8 }), 0, 0, 880, g); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cx(50, 50, 860, al, sx * 300, sy * 700, 430, g); cx(640, 1440, 20, al, 0, 0, 250, g);
      cx(180, 260, 150, mat(0xc4161c), 100, -450, 975, g); cx(300, 200, 90, mat(0x2a2d30), -120, 300, 945, g); for (let i = 0; i < 5; i++) cil(18, 70, mat(0xb87333, { metalness: 0.9, roughness: 0.35 }), 'z', -220 + i * 55, 0, 935, g, undefined, 12); cil(60, 110, mat(0x1d57a5), 'z', 180, 520, 955, g); cx(500, 30, 600, mat(0x2a2d30), 330, 0, 1300, g).rotation.z = Math.PI / 2;
      const q = placa((c2, L, A) => { c2.fillStyle = '#fff'; c2.fillRect(0, 0, L, A); c2.fillStyle = '#1f4f9c'; c2.fillRect(0, 0, L, 56); c2.fillStyle = '#fff'; c2.font = 'bold 34px Arial'; c2.fillText('EST. 40 · SOLDA MAG · GESTÃO À VISTA', 16, 40); c2.strokeStyle = '#999'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c2.strokeRect(20 + i * 250, 80 + j * 210, 230, 190); c2.fillStyle = ['#2fa84a', '#f2c200', '#c8281e', '#2d6fb7'][(i + j) % 4]; for (let k = 0; k < 6; k++) c2.fillRect(34 + i * 250 + k * 34, 250 + j * 210 - (20 + ((i * 7 + k * 13 + j * 5) % 9) * 14), 22, 20 + ((i * 7 + k * 13 + j * 5) % 9) * 14); } }, 1500, 750, 1024, 512);
      const gq = grupo(mundo, X - 1500, 900, PISO); virar(q, '-x'); q.position.set(-22, 0, 1500); gq.add(q); cx(40, 1560, 810, mat(0xf3f3f1), 0, 0, 1500, gq); for (const sy of [-1, 1]) { cx(50, 50, 1900, al, 10, sy * 760, 950, gq); cx(500, 60, 30, al, 10, sy * 760, 15, gq); } }
    { const g = grupo(mundo, X - 250, 3300, PISO), vd = mat(0x2f8f57, { roughness: 0.6 }); cx(700, 900, 700, vd, 0, 0, 400, g); cx(660, 860, 20, mat(0x1d2023), 0, 0, 745, g); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cil(60, 50, mat(0x1d2023), 'y', sx * 250, sy * 380, 60, g, undefined, 14);
      const t = texto('SUCATA METÁLICA', 620, 80, { cor: '#fff', fonte: 'bold 60px Arial', lp: 900, ap: 120 }); virar(t, '-x'); t.position.set(-352, 0, 450); g.add(t); for (let i = 0; i < 9; i++) { const p = cx(240 - i * 12, 300 - i * 20, 6, mat(COR.chapa, { metalness: 0.85, roughness: 0.4 }), -150 + (i * 97) % 300, -250 + (i * 61) % 500, 760 + i * 9, g); p.rotation.set(0.2 * ((i * 7) % 5 - 2), 0.15 * ((i * 3) % 5 - 2), i); } }
    // balizadores de proteção nos cantos do gradil
    for (const [x, y] of [[C.x0 - 330, C.y0 - 330], [C.x0 - 330, C.y1 + 330], [C.x1 + 330, C.y0 - 330], [C.x1 + 330, C.y1 + 330]]) { cil(70, 900, mat(COR.amarelo, { roughness: 0.5 }), 'z', x, y, PISO + 450, mundo, undefined, 14); cil(72, 110, mat(0x17191b), 'z', x, y, PISO + 700, mundo, undefined, 14); cil(110, 14, mat(0x17191b), 'z', x, y, PISO + 7, mundo, undefined, 14); }
  }

  // ---------------------------------------------------------------- estação: grampos, batente, sensores, leitor do skid, limpeza da tocha, pino de calibração, iluminação
  function estacao() {
    const xs = G.xs, z0 = G.z0, u0 = G.car.u0, xc = G.car.xc, az = mat(0x1d57a5, { roughness: 0.42, metalness: 0.3 }), al = mat(COR.alu, { metalness: 0.6, roughness: 0.35 }), pto = mat(0x1b1d1f, { roughness: 0.5 }), A_ = mat(COR.aco, { metalness: 0.8, roughness: 0.3 }), cobre = mat(0xb87333, { metalness: 0.9, roughness: 0.35 }), zT = G.linha.topo;
    // ---- base de ferramental da estação: duas vigas ao longo da linha onde os grampos são fixados, com ilha de válvulas
    for (const s of [-1, 1]) { const xb = xc + s * (G.car.meia + 125); cx(260, 2500, 40, mat(COR.grafite), xb, 1000, PISO + 20, mundo); cx(200, 2440, 12, mat(COR.amarelo, { roughness: 0.6 }), xb, 1000, PISO + 46, mundo);
      cx(120, 420, 200, mat(0x2a2d30), xb + s * 40, -500, PISO + 240, mundo); cx(90, 380, 90, az, xb + s * 40, -500, PISO + 385, mundo); for (let i = 0; i < 6; i++) { cil(9, 20, new THREE.MeshStandardMaterial({ color: 0x1b2a1d, emissive: 0x35e06a, emissiveIntensity: 0.5 }), 'z', xb + s * 40, -650 + i * 60, PISO + 440, mundo, undefined, 8); }
      cx(100, 100, 140, mat(COR.grafite), xb + s * 40, -500, PISO + 70, mundo); }
    din.gramp = [];
    for (const [u, h] of G.grampos) for (const s of [-1, 1]) {                    // s = -1: lado do robô; +1: lado oposto
      const xf = s < 0 ? xs : 2 * xc - xs, g = grupo(mundo, xf + s * 125, u - u0, PISO), hp = z0 + h - PISO;
      cx(240, 200, 16, pto, 0, 0, 54, g); for (const a of [-1, 1]) for (const b of [-1, 1]) cil(9, 12, A_, 'z', a * 95, b * 75, 66, g, undefined, 6);
      cx(130, 110, hp - 160, mat(COR.grafite), 0, 0, 62 + (hp - 160) / 2, g); cx(150, 130, 16, pto, 0, 0, hp - 92, g); cx(110, 96, 110, az, 0, 0, hp - 30, g);                      // coluna, placa e corpo do grampo
      cil(30, 190, al, 'z', s * 62, 0, hp - 130, g); cil(12, 60, A_, 'z', s * 62, 0, hp - 10, g, undefined, 10); cx(46, 46, 16, pto, s * 62, 0, hp - 228, g);                           // cilindro pneumático
      for (const dz of [-60, -190]) { cil(5, 16, mat(0xc9a227, { metalness: 0.8 }), 'y', s * 62, 34, hp + dz, g, undefined, 8); }
      tubo([[s * 62, 40, hp - 60], [s * 62, 70, hp - 120], [s * 40, 80, hp - 300], [s * 30, 84, 70]], 4, mat(0x1d6fd0, { roughness: 0.4 }), g, 16); tubo([[s * 62, 40, hp - 190], [s * 70, 66, hp - 260], [s * 50, 90, hp - 400], [s * 44, 96, 70]], 4, mat(0x1d6fd0, { roughness: 0.4 }), g, 16);
      cx(24, 20, 44, mat(COR.amarelo), -s * 20, 58, hp - 20, g); cil(4, 4, new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffa21a, emissiveIntensity: 0.8 }), 'y', -s * 20, 70, hp - 10, g, undefined, 8);                 // sensor de fim de curso
      cx(60, 70, 26, A_, -s * 60, 0, hp - 14, g); cx(40, 60, 20, cobre, -s * 100, 0, hp - 6, g);                                                                                       // apoio fixo sob a soleira
      const braco = grupo(g, -s * 20, 0, hp + 30); cx(30, 70, 130, mat(0xc9ced2, { metalness: 0.8, roughness: 0.3 }), 0, 0, -30, braco); cx(96, 56, 30, mat(0xc9ced2, { metalness: 0.8, roughness: 0.3 }), -s * 50, 0, -80, braco); cx(40, 50, 22, cobre, -s * 86, 0, -62, braco); cil(11, 80, A_, 'y', 0, 0, 0, braco, undefined, 12);
      din.gramp.push({ braco, s }); }
    din.rGramp = rotulo('<b>Grampos · OT#(1)</b><span>abertos</span>'); din.rGramp.position.set(xs - 220, G.grampos[1][0] - u0, z0 + 320); mundo.add(din.rGramp);
    // ---- batente pneumático do skid, travas laterais, sensor de presença B1 e leitor de identificação da carroceria
    const yB = G.car.comp - u0 + 80; cx(200, 60, 160, mat(COR.amarelo), xc, yB, zT + 60, mundo); cx(160, 160, 160, mat(COR.grafite), xc, yB + 100, zT - 100, mundo); cil(34, 220, al, 'y', xc, yB + 200, zT - 100, mundo);
    for (const s of [-1, 1]) { cx(90, 220, 120, az, xc + s * 330, 900, zT - 150, mundo); cx(40, 120, 150, A_, xc + s * 330, 900, zT - 30, mundo); }
    cx(50, 50, zT + 260 - PISO, al, xc - 760, yB - 600, (zT + 260 + PISO) / 2, mundo); cx(70, 50, 50, mat(COR.amarelo), xc - 730, yB - 600, zT + 240, mundo); cx(160, 130, 10, pto, xc - 760, yB - 600, PISO + 5, mundo);
    din.ledB1 = new THREE.MeshStandardMaterial({ color: 0x402020, emissive: 0xff3b1f, emissiveIntensity: 0 }); cil(7, 6, din.ledB1, 'z', xc - 760, yB - 600, zT + 292, mundo, undefined, 10);
    din.rB1 = rotulo('<b>B1 · IN#(1)</b><span>carroceria na estação</span>'); din.rB1.position.set(xc - 900, yB - 600, zT + 480); mundo.add(din.rB1);
    cx(50, 50, zT + 60 - PISO, al, xc + 760, 300, (zT + 60 + PISO) / 2, mundo); cx(40, 160, 110, mat(0x2a2d30), xc + 722, 300, zT + 30, mundo); cx(8, 120, 70, new THREE.MeshStandardMaterial({ color: 0x0c2a44, emissive: 0x2b7cc9, emissiveIntensity: 0.7 }), xc + 700, 300, zT + 30, mundo);
    { const t = texto('LEITOR ID SKID', 240, 34, { cor: '#fff', fundo: '#1f4f9c', fonte: 'bold 40px Arial', lp: 600, ap: 96 }); virar(t, '+x'); t.position.set(xc + 790, 300, zT + 130); mundo.add(t); }
    // ---- estações de limpeza da tocha (uma por robô): fresa do bocal, bico de antirrespingo e cortador de arame, em pedestal
    din.fresas = [];
    for (const esp of [false, true]) { const [lx0, ly, lz] = G.limpeza.p, lx = esp ? 2 * xc - lx0 : lx0, sx = esp ? -1 : 1, g = grupo(mundo, lx, ly, PISO), topo = lz - 60 - PISO;
      cx(300, 300, 16, pto, 0, 0, 8, g); for (const a of [-1, 1]) for (const b of [-1, 1]) cil(9, 12, A_, 'z', a * 120, b * 120, 20, g, undefined, 6); cx(110, 110, topo - 16, mat(COR.grafite), 0, 0, 8 + (topo - 16) / 2, g); cx(280, 280, 140, az, 0, 0, topo - 70, g); cx(284, 284, 10, pto, 0, 0, topo + 2, g);
      cil(34, 60, al, 'z', 0, 0, topo + 30, g); cil(14, 52, mat(0x15171a), 'z', 0, 0, topo + 34, g); din.fresas.push(cil(9, 40, mat(0xd9dde0, { metalness: 0.95, roughness: 0.2 }), 'z', 0, 0, topo + 20, g, 3, 6)); for (const a of [-1, 1]) cx(16, 40, 50, A_, a * 40, 0, topo + 44, g);
      cx(60, 60, 90, mat(0xc4161c), sx * 105, -80, topo + 45, g); cil(6, 60, al, 'x', sx * 70, -80, topo + 70, g, undefined, 8); cil(24, 70, new THREE.MeshPhysicalMaterial({ color: 0xf2e6a0, transparent: true, opacity: 0.6, roughness: 0.1 }), 'z', sx * 105, -80, topo + 125, g, undefined, 12);   // reservatório do antirrespingo
      cx(70, 46, 60, mat(0x8a9297, { metalness: 0.7 }), -sx * 100, 80, topo + 30, g); cx(30, 8, 40, A_, -sx * 100, 62, topo + 70, g);                                                   // cortador de arame
      const led = new THREE.MeshStandardMaterial({ color: 0x1b2a1d, emissive: 0x35e06a, emissiveIntensity: 0 }); cx(40, 6, 26, led, 0, -143, topo - 50, g); (din.ledLimp = din.ledLimp || []).push(led);
      const tl = texto('LIMPEZA DA TOCHA', 250, 36, { cor: '#fff', fonte: 'bold 40px Arial', lp: 700, ap: 96 }); virar(tl, '-y'); tl.position.set(0, -141, topo - 100); g.add(tl);
      cx(260, 220, 160, mat(0x3a4046), 0, 60, 120, g);                                                                                                                               // coletor de respingo
      if (!esp) { din.rLimp = rotulo('<b>Limpeza · OT#(3)</b><span>parada</span>'); din.rLimp.position.set(0, 0, topo + 330); g.add(din.rLimp); }
      // ar comprimido da fresa: mangueira que corre no piso e sobe até a descida da rede, presa por fora do gradil
      const xg = esp ? G.cerca.x1 : G.cerca.x0, d = esp ? -1 : 1;
      tubo([[lx, ly + 150, PISO + topo - 70], [lx - d * 40, ly + 260, PISO + 300], [lx - d * 100, ly + 420, PISO + 10], [lx - d * 1100, 2000, PISO + 10], [xg + d * 60, 2700, PISO + 10], [xg + d * 20, 2720, PISO + 200], [xg - d * 30, 2720, PISO + 1200]], 7, mat(0x1d6fd0, { roughness: 0.4 }), mundo, 70);
      cil(11, 4700, mat(0xaab1b6, { metalness: 0.75, roughness: 0.35 }), 'z', xg - d * 40, 2720, PISO + 3550, mundo, undefined, 10); cx(60, 120, 120, mat(0x2d6fb7, { metalness: 0.3 }), xg - d * 40, 2720, PISO + 1180, mundo); for (const dy of [-34, 34]) cil(24, 100, new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.6, roughness: 0.1 }), 'z', xg - d * 40, 2720 + dy, PISO + 1070, mundo, undefined, 12); }
    // ---- pino de referência para calibrar o TCP
    { const [px, py, pz] = G.pino, g = grupo(mundo, px, py, PISO); cx(200, 200, 14, pto, 0, 0, 7, g); for (const a of [-1, 1]) for (const b of [-1, 1]) cil(8, 10, A_, 'z', a * 78, b * 78, 18, g, undefined, 6); cx(44, 44, pz - 60 - PISO, mat(COR.grafite), 0, 0, (pz - 60 - PISO) / 2 + 7, g); cx(70, 70, 12, A_, 0, 0, pz - 62 - PISO, g); cil(10, 60, mat(0xd9dde0, { metalness: 0.95, roughness: 0.2 }), 'z', 0, 0, pz - 30 - PISO, g, 0.4, 16);
      din.rPino = rotulo('<b>Pino de referência</b><span></span>'); din.rPino.position.set(0, 0, pz + 150 - PISO); g.add(din.rPino); }
    // ---- iluminação da estação: barras de LED nos postes do gradil, viradas para a carroceria
    for (const x of [G.cerca.x0 + 60, G.cerca.x1 - 60]) for (const y of [-1300, 800, 2500]) { cx(40, 900, 60, mat(0x3a4046), x, y, PISO + 2150, mundo); cx(8, 860, 44, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 1.6, toneMapped: false }), x + (x < xc ? 22 : -22), y, PISO + 2146, mundo); }
    // ---- respingos de solda no piso, dos dois lados da carroceria
    { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c2 = cv.getContext('2d'); let sd = 31; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, r = 250 * Math.pow(rnd(), 0.7), x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a) * 1.0; c2.fillStyle = `rgba(${30 + rnd() * 40},${26 + rnd() * 30},${22 + rnd() * 20},${0.25 + rnd() * 0.5 * (1 - r / 260)})`; c2.beginPath(); c2.arc(x, y, 0.6 + rnd() * 2.2, 0, 7); c2.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; for (const x of [xs - 330, 2 * xc - xs + 330]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 3400), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(x, 100, PISO + 2.2); mundo.add(m); } }
  }

  // ---------------------------------------------------------------- carroceria (body-in-white) sobre skid
  let protoCar = null; const carros = {};
  function geoCarroceria() {
    const g = new THREE.Group(), car = G.car, z0 = G.z0, zt = G.linha.topo;
    g.add(criarCarroceria(THREE, G));
    // skid: duas longarinas tubulares que rolam nos trilhos, travessas, quatro apoios com pino sob a soleira, batentes e a etiqueta de identificação
    const sk = mat(0xd96a12, { roughness: 0.5, metalness: 0.3 }), aco = mat(COR.aco, { metalness: 0.8, roughness: 0.3 }), pt = mat(0x17191b, { roughness: 0.6 });
    for (const s of [-1, 1]) { cx(160, 4560, 90, sk, car.xc + s * 450, 2250 - car.u0, zt + 45, g); for (const u of [-40, 4540]) cx(164, 20, 94, pt, car.xc + s * 450, u - car.u0, zt + 45, g); cx(20, 3900, 50, sk, car.xc + s * 540, 2250 - car.u0, zt + 60, g); }
    for (const u of [350, 1800, 2400, 2950, 4150]) { cx(1060, 100, 70, sk, car.xc, u - car.u0, zt + 55, g); for (const s of [-1, 1]) cx(120, 140, 8, sk, car.xc + s * 450, u - car.u0, zt + 94, g); }
    for (const u of [1800, 2950]) for (const s of [-1, 1]) { const x = car.xc + s * (car.meia - 110); cx(90, 90, z0 - zt - 96, sk, x, u - car.u0, (z0 + zt + 84) / 2, g); cx(440, 100, 60, sk, car.xc + s * (car.meia - 300), u - car.u0, zt + 70, g);
      cx(130, 130, 12, aco, x, u - car.u0, z0 - 8, g); cil(20, 46, aco, 'z', x, u - car.u0, z0 + 10, g, 9, 12); }
    for (const s of [-1, 1]) cx(8, 300, 84, pt, car.xc + s * 532, 2400 - car.u0, zt + 46, g);
    { const t = texto('SKID 0417', 270, 70, { cor: '#111', fundo: '#f2c200', fonte: 'bold 60px Arial', lp: 512, ap: 132 }); virar(t, '+x'); t.position.set(car.xc + 537, 2400 - car.u0, zt + 46); g.add(t); const t2 = t.clone(); virar(t2, '-x'); t2.position.x = car.xc - 537; g.add(t2); }
    return g;
  }
  function corpos() {
    protoCar = geoCarroceria();
    // marcas das juntas e cordões soldados ficam em um grupo que acompanha a carroceria da estação (R1 de um lado, R2 espelhado do outro)
    din.gJuntas = new THREE.Group(); mundo.add(din.gJuntas); const X2 = 2 * G.car.xc;
    for (const c of G.cordoes) for (const esp of [false, true]) { const sx = esp ? -1 : 1, pts = c.pts.map((p) => new THREE.Vector3(esp ? X2 - p[0] - c.normal[0] * -1.4 : p[0] + c.normal[0] * 1.4, p[1] + c.normal[1] * 1.4, p[2] + c.normal[2] * 1.4)), ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xffd400, dashSize: 14, gapSize: 9 })); ln.computeLineDistances(); din.gJuntas.add(ln);
      if (esp) continue; void sx; const m = c.pts[Math.floor(c.pts.length / 2)], r = rotulo(`<b>${c.id}</b><span>${c.nome} · ${c.len} mm</span>`, 'ponto'); r.position.set(m[0] + c.normal[0] * 90, m[1] + c.normal[1] * 90, m[2] + c.normal[2] * 90 + 40); din.gJuntas.add(r); c.rot = r; }
    // cordão de solda: escamas sobrepostas (uma a cada 2 mm), zona afetada pelo calor na chapa, respingos colados e a brasa do metal ainda quente
    const esf = new THREE.SphereGeometry(1, 12, 8), fc = (o) => { o.count = 0; o.frustumCulled = false; din.gJuntas.add(o); return o; };
    din.cordao = fc(new THREE.InstancedMesh(esf, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.4, envMapIntensity: 1.0 }), 3200));
    const cvZ = document.createElement('canvas'); cvZ.width = cvZ.height = 64; { const xz = cvZ.getContext('2d'), gz = xz.createRadialGradient(32, 32, 0, 32, 32, 32); gz.addColorStop(0, 'rgba(255,255,255,1)'); gz.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gz.addColorStop(1, 'rgba(255,255,255,0)'); xz.fillStyle = gz; xz.fillRect(0, 0, 64, 64); }
    din.zac = fc(new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: 0xffffff, map: new THREE.CanvasTexture(cvZ), transparent: true, opacity: 0.085, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 6400));
    din.resp = fc(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.5 }), 2400));
    din.brasa = fc(new THREE.InstancedMesh(esf, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 500));
  }
  const visto = new Map(); let cordaoIni = false, quentes = [], diagAnt = false;
  const CORES_DIAG = { 1: 0x6f777e, 2: 0xff5a1f, 3: 0x4aa3ff, 4: 0x15171a, 5: 0xffb000, 6: 0xd7b7ff, 7: 0xff2f6d };
  function atualizaCordao(d) {
    din.ultCordao = d; diagAnt = !!op.diag;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), cor = new THREE.Color(), X2 = 2 * G.car.xc, agora = performance.now(), Z = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
    const novos = new Map(); quentes = []; let n = 0, nz = 0, nr = 0;
    // hora em que cada ponto foi depositado: os que chegam juntos (tela ocupada, aba em segundo plano) são espalhados para trás pelo tempo que o robô levou entre eles
    { const ined = []; for (const p of d.pts) { const k = p[4] + ':' + p[0] + ':' + p[1] + ':' + p[2]; if (!visto.has(k)) ined.push(k); } const dtP = 2000 / Math.max(5, (Rr && Rr.vTcp) || 10); ined.forEach((k, j) => visto.set(k, cordaoIni ? agora - (ined.length - 1 - j) * dtP : -1e9)); }
    const h = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };      // pseudoaleatório fixo por ponto: a escama não "ferve" a cada atualização
    const por = (p, nrm, qd, i, chave) => {
      const t0 = visto.has(chave) ? visto.get(chave) : (cordaoIni ? agora : -1e9); novos.set(chave, t0);
      for (const esp of [false, true]) {
        if (n >= 3200) return; const nx = esp ? -nrm[0] : nrm[0], px = esp ? X2 - p[0] : p[0], j = i + (esp ? 0.5 : 0); nv.set(nx, nrm[1], nrm[2]); q.setFromUnitVectors(Z, nv);
        // a forma da escama conta o que aconteceu: boa (convexa e regular), fria (estreita e alta, sem molhar a chapa), furo (cratera escura), ângulo errado (larga e chata), porosa (com furinhos)
        let r = 4.3 * (0.9 + 0.2 * h(j, 1)), alt = 0.5, tom = 0.2 + 0.1 * h(j, 2);
        if (qd === 3) { r *= 0.66; alt = 1.0; tom *= 0.78; } else if (qd === 4) { r *= 1.4; alt = 0.1; tom = 0.05; } else if (qd === 5) { r *= 1.18; alt = 0.28; } else if (qd === 6) tom *= 0.72; else if (qd === 7) alt = 0.62;
        pv.set(px + nx * 0.6, p[1] + nrm[1] * 0.6, p[2] + nrm[2] * 0.6); sv.set(r, r, r * alt); M.compose(pv, q, sv); din.cordao.setMatrixAt(n, M);
        if (op.diag) cor.setHex(CORES_DIAG[qd] || 0x6f777e); else cor.setRGB(tom * 0.96, tom * 0.98, tom);
        din.cordao.setColorAt(n, cor); if (agora - t0 < 5200 && quentes.length < 500) quentes.push({ t0, x: pv.x, y: pv.y, z: pv.z, r: r * 1.12 }); n++;
        // zona afetada pelo calor: auréola azulada larga e, colada ao cordão, a faixa palha/arroxeada do revenido
        for (const [rz, c2, dz] of [[19, 0x2f456f, 0.25], [11, 0x4a3220, 0.4]]) { if (nz >= 6400) break; pv.set(px + nx * dz, p[1] + nrm[1] * dz, p[2] + nrm[2] * dz); const e = rz * (0.9 + 0.22 * h(j, 9 + rz)); sv.set(e, e, 1); M.compose(pv, q, sv); din.zac.setMatrixAt(nz, M); din.zac.setColorAt(nz, cor.setHex(qd === 4 ? 0x0c0d10 : c2)); nz++; }
        // respingos colados em volta (poucos com a solda boa, muitos com defeito) e os poros
        t1.set(0, 0, 1).cross(nv); if (t1.lengthSq() < 0.01) t1.set(0, 1, 0).cross(nv); t1.normalize(); t2.copy(nv).cross(t1);
        for (let k = 0; k < 2; k++) if (nr < 2400 && h(j, 20 + k) < (qd === 1 ? 0.13 : 0.5)) { const a = 6.283 * h(j, 30 + k), dd = 7 + 15 * h(j, 40 + k), rr = 0.55 + 1.1 * h(j, 50 + k) * h(j, 51 + k);
          pv.set(px + nx * rr * 0.6 + (t1.x * Math.cos(a) + t2.x * Math.sin(a)) * dd, p[1] + nrm[1] * rr * 0.6 + (t1.y * Math.cos(a) + t2.y * Math.sin(a)) * dd, p[2] + nrm[2] * rr * 0.6 + (t1.z * Math.cos(a) + t2.z * Math.sin(a)) * dd); sv.set(rr, rr, rr * 0.8); M.compose(pv, q, sv); din.resp.setMatrixAt(nr, M); din.resp.setColorAt(nr, cor.setRGB(0.3, 0.31, 0.33)); nr++; }
        if (qd === 6) for (let k = 0; k < 2; k++) if (nr < 2400) { const a = 6.283 * h(j, 60 + k), dd = 2.6 * h(j, 62 + k), rr = 0.5 + 0.5 * h(j, 64 + k);
          pv.set(px + nx * (r * alt + 0.5) + (t1.x * Math.cos(a) + t2.x * Math.sin(a)) * dd, p[1] + nrm[1] * (r * alt + 0.5) + (t1.y * Math.cos(a) + t2.y * Math.sin(a)) * dd, p[2] + nrm[2] * (r * alt + 0.5) + (t1.z * Math.cos(a) + t2.z * Math.sin(a)) * dd); sv.set(rr, rr, rr * 0.5); M.compose(pv, q, sv); din.resp.setMatrixAt(nr, M); din.resp.setColorAt(nr, cor.setRGB(0.015, 0.015, 0.02)); nr++; }
      }
    };
    for (const p of d.pts) por(p, G.cordoes[p[4]].normal, p[3], p[0] * 0.37 + p[1] * 1.13 + p[2] * 2.71 + p[4] * 17, p[4] + ':' + p[0] + ':' + p[1] + ':' + p[2]);
    for (const sp of d.soltos) por(sp.p, sp.n, 2, sp.p[0] * 0.41 + sp.p[1] * 1.07 + sp.p[2] * 2.3 + 99, 's' + sp.p.join(':'));
    visto.clear(); novos.forEach((v, k) => visto.set(k, v)); cordaoIni = true;
    for (const [o, c] of [[din.cordao, n], [din.zac, nz], [din.resp, nr]]) { o.count = c; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
  // brasa: o metal recém-depositado sai branco-amarelado, passa por laranja e vermelho e apaga em uns 5 s
  const mB = new THREE.Matrix4(), cB = new THREE.Color(), qB = new THREE.Quaternion(), pB = new THREE.Vector3(), sB = new THREE.Vector3();
  const RAMPA = [[0, 3.4, 2.6, 1.5], [0.3, 2.5, 1.15, 0.26], [0.9, 1.55, 0.44, 0.06], [1.9, 0.8, 0.13, 0.01], [3.2, 0.26, 0.02, 0], [4.4, 0.05, 0, 0], [5.2, 0, 0, 0]];
  function brasas() {
    if (!din.brasa) return; const ag = performance.now(); let k = 0;
    for (const b of quentes) { const id = (ag - b.t0) / 1000; if (id >= 5.2 || k >= 500) continue; let a = RAMPA[0], c = RAMPA[RAMPA.length - 1]; for (let i = 0; i < RAMPA.length - 1; i++) if (id >= RAMPA[i][0] && id < RAMPA[i + 1][0]) { a = RAMPA[i]; c = RAMPA[i + 1]; break; }
      const f = (id - a[0]) / (c[0] - a[0] || 1); cB.setRGB(a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f, a[3] + (c[3] - a[3]) * f); pB.set(b.x, b.y, b.z); sB.setScalar(b.r * (0.72 + 0.18 * Math.max(0, 1 - id))); mB.compose(pB, qB, sB); din.brasa.setMatrixAt(k, mB); din.brasa.setColorAt(k, cB); k++; }
    din.brasa.count = k; if (k) { din.brasa.instanceMatrix.needsUpdate = true; din.brasa.instanceColor.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- arco elétrico: clarão, fagulhas e fumaça
  function efeitos() {
    const tex = (fn, w = 128, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const radial = (x, w, paradas) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [o, c] of paradas) g.addColorStop(o, c); x.fillStyle = g; x.fillRect(0, 0, w, w); };
    const txP = tex((x, w) => radial(x, w, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]), 64, 64);
    // clarão do arco: miolo branco estourado e auréola azul que cai devagar
    const txClarao = tex((x, w) => radial(x, w, [[0, 'rgba(255,255,255,1)'], [0.07, 'rgba(240,247,255,0.96)'], [0.2, 'rgba(160,200,255,0.45)'], [0.48, 'rgba(95,145,255,0.11)'], [1, 'rgba(60,100,255,0)']]), 256, 256);
    // raios de ofuscamento (como a lente da câmera vê o arco)
    const txRaio = tex((x, w, h) => { x.translate(w / 2, h / 2); for (const [ang, L, a, e] of [[0, 1, 0.95, 1.6], [Math.PI / 2, 0.6, 0.7, 1.4], [Math.PI / 4, 0.34, 0.35, 1], [-Math.PI / 4, 0.34, 0.35, 1], [Math.PI / 8, 0.22, 0.2, 0.8], [-Math.PI / 8 * 3, 0.22, 0.2, 0.8]]) { x.save(); x.rotate(ang); const g = x.createLinearGradient(-w / 2 * L, 0, w / 2 * L, 0); g.addColorStop(0, 'rgba(150,190,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(150,190,255,0)'); x.fillStyle = g; x.fillRect(-w / 2 * L, -e, w * L, 2 * e); x.restore(); } }, 512, 512);
    // baforada de fumo: várias manchas macias sobrepostas
    const txFumo = tex((x, w) => { let sd = 5; const rd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < 16; i++) { const cx0 = w / 2 + (rd() - 0.5) * w * 0.42, cy0 = w / 2 + (rd() - 0.5) * w * 0.42, r = w * (0.16 + rd() * 0.2), g = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, r); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); } }, 128, 128);
    din.arcos = [0, 1].map(() => {
      const g = new THREE.Group(); g.visible = false; mundo.add(g);
      const nucleo = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdcecff).multiplyScalar(9), toneMapped: false })); g.add(nucleo);
      const poca = new THREE.Mesh(new THREE.SphereGeometry(5.6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.6, 0.2).multiplyScalar(4), toneMapped: false })); g.add(poca);
      const sp = (t, tam, k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(0xcfe2ff).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.scale.set(tam, tam, 1); g.add(m); return m; };
      const clarao = sp(txClarao, 70, 0.9), raios = sp(txRaio, 260, 0.7), nevoa = sp(txClarao, 360, 0.6); nevoa.material.opacity = 0.03;
      const luz = new THREE.PointLight(0xc4dcff, 0, 6.5, 1.7); cena.add(luz);
      return { g, nucleo, poca, clarao, raios, nevoa, luz };
    });
    // fagulhas: cada uma é um risco (rastro do movimento) com a cabeça brilhante; caem com a gravidade real, quicam no piso e esfriam do branco ao vermelho
    const N = 280, F = din.fag = { N, p: new Float32Array(N * 3), v: new Float32Array(N * 3), vida: new Float32Array(N), vida0: new Float32Array(N).fill(1), q: new Uint8Array(N), seg: new Float32Array(N * 6), cs: new Float32Array(N * 6), cc: new Float32Array(N * 3) };
    F.seg.fill(-1e5); F.p.fill(-1e5);
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(F.seg, 3)); gl.setAttribute('color', new THREE.BufferAttribute(F.cs, 3));
    din.fagL = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); din.fagL.frustumCulled = false; mundo.add(din.fagL);
    const gp2 = new THREE.BufferGeometry(); gp2.setAttribute('position', new THREE.BufferAttribute(F.p, 3)); gp2.setAttribute('color', new THREE.BufferAttribute(F.cc, 3));
    din.fagP = new THREE.Points(gp2, new THREE.PointsMaterial({ map: txP, vertexColors: true, size: 0.017, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); din.fagP.frustumCulled = false; mundo.add(din.fagP);
    // fumos de solda: baforadas que nascem pequenas, sobem, giram, crescem e somem
    din.fumo = []; for (let i = 0; i < 70; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: txFumo, color: 0xb4bec8, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; mundo.add(m); din.fumo.push({ m, vida: 0, vida0: 1, v: [0, 0, 0], gira: 0 }); }
  }
  // som do arco (opção "Som do arco"): chiado com estalos, modulado como o curto-circuito do MIG/MAG
  let audio = null, somLigado = false;
  function criaAudio() { if (audio) return; try { const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC(), len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), dd = buf.getChannelData(0);
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1, est = Math.random() < 0.004 ? (Math.random() * 2 - 1) * 3 : 0; dd[i] = (w * 0.55 + est) * (0.6 + 0.4 * Math.sin(i * 2 * Math.PI * 100 / ctx.sampleRate)); }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.6; const g = ctx.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(); audio = { ctx, g }; } catch (e) { audio = null; } }
  function somArco(on) { if (!audio || on === somLigado) return; somLigado = on; try { if (on && audio.ctx.state === 'suspended') audio.ctx.resume(); audio.g.gain.setTargetAtTime(on ? 0.16 : 0, audio.ctx.currentTime, 0.03); } catch (e) { /* sem áudio */ } }

  // ---------------------------------------------------------------- pontos ensinados e rastro do TCP
  const gPontos = new THREE.Group(); mundo.add(gPontos);
  const linhaPts = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0x1f6fd6, dashSize: 26, gapSize: 16 })); mundo.add(linhaPts);
  function pontos(lista) {
    while (gPontos.children.length) { const o = gPontos.children.pop(); if (o.userData.div) o.userData.div.remove(); }
    for (const p of lista) { const m = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), new THREE.MeshBasicMaterial({ color: p.k === 'MOVJ' ? 0x1f6fd6 : p.k === 'MOVL' ? 0x16a34a : 0xd97706 })); m.position.set(...p.w); gPontos.add(m); }
    linhaPts.geometry.dispose(); linhaPts.geometry = new THREE.BufferGeometry().setFromPoints(lista.map((p) => new THREE.Vector3(...p.w))); linhaPts.computeLineDistances();
  }
  const MAXR = 5000, bufR = new Float32Array(MAXR * 3), geoR = new THREE.BufferGeometry(); geoR.setAttribute('position', new THREE.BufferAttribute(bufR, 3)); let nR = 0, ultR = null;
  const linhaR = new THREE.Line(geoR, new THREE.LineBasicMaterial({ color: 0x1565c0 })); linhaR.frustumCulled = false; linhaR.visible = false; mundo.add(linhaR);
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(1730, 36, 18), new THREE.MeshBasicMaterial({ color: COR.azulY, wireframe: true, transparent: true, opacity: 0.14 })); envelope.rotation.x = Math.PI / 2; envelope.visible = false; mundo.add(envelope);

  // ---------------------------------------------------------------- câmera e vistas
  const VISTAS = { geral: { pos: [-6600, -7600, 4300], alvo: [900, 300, -500] }, robo: { pos: [-1250, -2300, 650], alvo: [250, 0, -150] }, processo: { pos: [-950, -1750, 700], alvo: [1150, -150, -150] }, cima: { pos: [900, 380, 9800], alvo: [900, 400, 0] }, painel: { pos: [-5200, -1700, 700], alvo: [-2060, -820, 100] }, linha: { pos: [5400, -9000, 2600], alvo: [1900, -500, -300] } };
  let anim = null, tQuadro = 0, esp = null, espVolta = null;      // esp: pose da cabeça de quem está de óculos (espelho na tela do PC)
  function vista(nome, ja) {
    let v = typeof nome === 'object' ? nome : VISTAS[nome];           // nome de vista pronta ou { pos, alvo } em mm no sistema ROBOT
    if (nome === 'ferramenta' && tocha) { const p = new THREE.Vector3(); triTcp.getWorldPosition(p); const a = deThree(p); v = { pos: [a[0] - 620, a[1] - 560, a[2] + 320], alvo: [a[0], a[1], a[2]] }; }
    if (!v) return; const pos = paraThree(v.pos), alvo = paraThree(v.alvo);
    if (ja) { camera.position.copy(pos); ctl.target.copy(alvo); anim = null; } else anim = { de: camera.position.clone(), para: pos, alvoDe: ctl.target.clone(), alvoPara: alvo, t: 0 };
  }
  function redimensionar() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h); if (composer) composer.setSize(w, h); rot2d.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(redimensionar).observe(host); redimensionar();

  // clique nos elementos da célula
  const raio = new THREE.Raycaster(); let down = null;
  const apontar = (e) => { const r = renderer.domElement.getBoundingClientRect(); raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera); return raio.intersectObjects(clicaveis, false)[0]; };
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const h = apontar(e); if (h && h.object.userData.acao) api.acao(h.object.userData.acao); });
  const DICAS = { porta: 'Porta da célula: clique para abrir ou fechar', emergCel: 'Emergência da célula: clique para apertar ou destravar', protOk: 'RESET PROTEÇÃO: confirma a porta fechada e as cortinas livres', partida: 'PARTIDA: pulso em IN#(5)', invadirEnt: 'Cortina de luz da entrada da linha: clique para simular uma pessoa cruzando o feixe', invadirSai: 'Cortina de luz da saída da linha: clique para simular uma pessoa cruzando o feixe' };
  const dica3d = document.createElement('div'); dica3d.className = 'dica3d'; dica3d.hidden = true; host.appendChild(dica3d); let tMov = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const agora = performance.now(); if (agora - tMov < 70) return; tMov = agora; if (e.buttons) { dica3d.hidden = true; return; }
    const h = apontar(e), a = h && h.object.userData.acao, r = renderer.domElement.getBoundingClientRect(); renderer.domElement.style.cursor = a ? 'pointer' : '';
    if (a) { dica3d.textContent = DICAS[a] || ''; dica3d.style.left = (e.clientX - r.left + 14) + 'px'; dica3d.style.top = (e.clientY - r.top + 14) + 'px'; dica3d.hidden = false; } else dica3d.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { dica3d.hidden = true; });

  // ---------------------------------------------------------------- estado -> cena
  const vZa = new THREE.Vector3(0, 0, 1), vNa = new THREE.Vector3();
  let Rr = null, Ll = null, qVis = null, op = { pontos: true, rastro: false, eixos: true, rotulos: true, envelope: false, qualidade: true, diag: false, som: false }, cordaoVer = -1, pisca = 0, tCabo = 0, parado = false;
  function cabo(R, nome, pts, r) { const cb = R.cabos; if (cb[nome]) { mundo.remove(cb[nome]); cb[nome].geometry.dispose(); } cb[nome] = som(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), false, 'catmullrom', 0.4), 36, r, 8), din.mCabo)); mundo.add(cb[nome]); }
  const wp = (o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return deThree(v); };
  const grupoTmp = (Rb) => Rb.ancChao || (Rb.ancChao = grupo(Rb.pai, -330, 155, G.baseZ + 240));
  let sdF = 11; const rnd = () => { sdF = (sdF * 16807) % 2147483647; return sdF / 2147483647; };
  function quadro(t) {
    if (!parado) requestAnimationFrame(quadro);
    const dtq = Math.min(0.1, (t - tQuadro) / 1000 || 0.016); tQuadro = t;
    if (Rr && G && robo) {
      if (!qVis) qVis = Rr.q.slice(); let mexeu = false; for (let i = 0; i < 6; i++) { const d = (Rr.q[i] - qVis[i]) * 0.55; if (Math.abs(d) > 1e-4) mexeu = true; qVis[i] += d; }
      ROBOS.forEach((Rb, k) => { const e = k ? -1 : 1, Jx = Rb.J; Jx[0].rotation.z = e * qVis[0] * D2R; Jx[1].rotation.y = qVis[1] * D2R; Jx[2].rotation.y = -qVis[2] * D2R; Jx[3].rotation.x = -e * qVis[3] * D2R; Jx[4].rotation.y = -qVis[4] * D2R; Jx[5].rotation.x = -e * qVis[5] * D2R; });
      const c = Rr.cel; pisca = (t / 400) % 2 < 1;
      // cabos que acompanham o braço (redesenhados quando o robô se move)
      if ((mexeu || !ROBOS[0].cabos.tocha) && t - tCabo > 50) { tCabo = t; mundo.updateWorldMatrix(true, true);
        for (const Rb of ROBOS) {
          const a = wp(Rb.ancFeeder), b = wp(Rb.ancTocha), pr = wp(Rb.J[3]), m = [(a[0] + b[0]) / 2 + (pr[0] - a[0]) * 0.1, (a[1] + b[1]) / 2 + (pr[1] - a[1]) * 0.1, Math.max(a[2], b[2]) + 190];
          cabo(Rb, 'tocha', [a, [a[0] + (m[0] - a[0]) * 0.45, a[1] + (m[1] - a[1]) * 0.45, a[2] + 140], m, [b[0] + (m[0] - b[0]) * 0.3, b[1] + (m[1] - b[1]) * 0.3, b[2] + 110], b], 13);
          // pacote de cabos: do piso, pela torre S, preso em duas abraçadeiras no braço L, até a traseira do alimentador
          const e = wp(Rb.ancFeederTras), f = wp(Rb.ancBase), l1 = wp(Rb.ancL1), l2 = wp(Rb.ancL2), ch = wp(grupoTmp(Rb)); cabo(Rb, 'braco', [ch, [f[0] + (ch[0] - f[0]) * 0.3, f[1] + (ch[1] - f[1]) * 0.3, f[2] - 60], f, l1, l2, [(l2[0] + e[0]) / 2, (l2[1] + e[1]) / 2, Math.max(l2[2], e[2]) + 150], e], 16); } }
      // carrocerias na linha
      const vivos = {}; for (const b of c.corpos) { vivos[b.id] = 1; const m = carros[b.id] || (carros[b.id] = (() => { const k = protoCar.clone(); mundo.add(k); return k; })()); m.position.y = b.dy; }
      for (const k in carros) if (!vivos[k]) { mundo.remove(carros[k]); delete carros[k]; }
      const ativa = c.corpos[0]; din.gJuntas.position.y = ativa ? ativa.dy : 0; din.gJuntas.visible = !!ativa && ativa.dy > -3000;
      if (din.texRolo) din.texRolo.offset.x = c.transf ? (t / 300) % 1 : din.texRolo.offset.x;
      // grampos, sensores e limpeza
      for (const g of din.gramp) g.braco.rotation.y = g.s * (1 - c.gramp) * 1.3;
      din.rGramp.userData.div.lastChild.textContent = c.gramp >= 0.99 ? 'fechados · IN#(2)' : c.gramp <= 0.01 ? 'abertos · IN#(3)' : 'movendo'; din.rGramp.userData.div.classList.toggle('on', c.gramp >= 0.99);
      din.ledB1.emissiveIntensity = Rr.IN[0] ? 2 : 0; din.rB1.userData.div.classList.toggle('on', !!Rr.IN[0]);
      for (const l of din.ledLimp) l.emissiveIntensity = c.limp > 0 ? (pisca ? 2.4 : 0.4) : c.limp < 0 ? 2.2 : 0; if (c.limp > 0) for (const f of din.fresas) f.rotation.z += 0.9;
      din.rLimp.userData.div.lastChild.textContent = c.limp > 0 ? `limpando · ${c.limp.toFixed(1)} s` : c.limp < 0 ? 'concluída · IN#(4)' : `parada · respingo no bocal ${c.resp} %`; din.rLimp.userData.div.classList.toggle('on', c.limp < 0); din.rLimp.userData.div.classList.toggle('alarme', c.resp >= 100);
      // cortinas de luz
      for (const k of ['e', 's']) { const K = c.cort[k], D = din.cort[k]; D.feixe.opacity = K.i ? (pisca ? 1 : 0.3) : K.m ? 0.12 : 0.7; D.zona.opacity = K.i ? 0.18 : 0.05; D.lamp.emissiveIntensity = K.m ? 2.6 : 0; (K.ms || []).forEach((v, i) => { if (D.leds[i]) D.leds[i].emissiveIntensity = v ? 2.2 : 0; });
        D.r.userData.div.lastChild.textContent = K.m ? 'muting: carroceria atravessando (lâmpada branca)' : K.i ? 'INTERROMPIDA · proteção aberta' : !Rr.protOk ? 'livre · falta o RESET PROTEÇÃO' : 'ativa · protege a passagem'; D.r.userData.div.classList.toggle('on', !K.i && Rr.protOk); D.r.userData.div.classList.toggle('alarme', !!K.i); }
      portaVis += ((Rr.porta ? 0 : 1) - portaVis) * 0.12; if (folhaPorta) folhaPorta.rotation.z = -portaVis * 1.75;
      // arame, arco, fagulhas e fumaça
      const st = Math.max(0.5, c.arame); for (const Rb of ROBOS) { Rb.arame.scale.z = st; Rb.arame.position.z = Rb.arameBase + st / 2; }
      const tcpW = new THREE.Vector3(); triTcp.getWorldPosition(tcpW); const tcpM = deThree(tcpW), aceso = !!c.arco, X2 = 2 * G.car.xc, tcp2 = [X2 - tcpM[0], tcpM[1], tcpM[2]];
      for (const l of din.ledFonte) l.emissiveIntensity = aceso ? 2.5 : 0;
      // normal da junta mais próxima: é para fora dela que a poça espirra
      let nJ = [-1, 0, 0]; if (aceso) { let dm = 1e9; for (const cd of G.cordoes) for (const pt of [cd.pts[0], cd.pts[cd.pts.length - 1], cd.pts[cd.pts.length >> 1]]) { const d2 = Math.hypot(pt[0] - tcpM[0], pt[1] - tcpM[1], pt[2] - tcpM[2]); if (d2 < dm) { dm = d2; nJ = cd.normal; } } }
      const tArc = performance.now() / 1000;
      din.arcos.forEach((A, k) => {
        const p = k ? tcp2 : tcpM, nx = k ? -nJ[0] : nJ[0]; A.g.visible = aceso; if (!aceso) { A.luz.intensity = A.luz.intensity > 0.05 ? A.luz.intensity * 0.6 : 0; return; }
        const f = 0.5 + 0.5 * rnd(), pul = 0.72 + 0.28 * Math.sin(tArc * 2 * Math.PI * 47 + k * 2);          // tremido aleatório do arco + ondulação da transferência
        A.g.position.set(p[0] + nx * 1.5, p[1] + nJ[1] * 1.5, p[2] + nJ[2] * 1.5); A.poca.quaternion.setFromUnitVectors(vZa, vNa.set(nx, nJ[1], nJ[2])); A.poca.scale.set(1 + 0.25 * rnd(), 1 + 0.25 * rnd(), 0.34);
        A.nucleo.scale.setScalar(0.7 + 0.7 * f); const s1 = 48 + 42 * f * pul; A.clarao.scale.set(s1, s1, 1); A.clarao.material.opacity = 0.5 + 0.4 * f; const s2 = 150 + 150 * f * pul; A.raios.scale.set(s2, s2, 1); A.raios.material.opacity = 0.14 + 0.26 * f * pul; A.raios.material.rotation = 0.06 * Math.sin(tArc * 2.3 + k);
        A.nevoa.material.opacity = 0.02 + 0.025 * f; A.luz.intensity = (0.9 + 1.5 * f) * pul; A.luz.position.copy(paraThree([p[0] + nx * 140, p[1] + nJ[1] * 140, p[2] + nJ[2] * 140])); });
      { const F = din.fag; let vivos = 0;
        for (let i = 0; i < F.N; i++) { const a = i * 3, s6 = i * 6;
          if (F.vida[i] <= 0) {
            if (aceso && rnd() < 0.2) { const e2 = i & 1, p = e2 ? tcp2 : tcpM, sx = e2 ? -1 : 1, vn = 250 + 1700 * rnd() * rnd(), vt = 950; F.vida0[i] = F.vida[i] = 0.3 + 1.2 * rnd() * rnd(); F.q[i] = 0;
              F.p[a] = p[0]; F.p[a + 1] = p[1]; F.p[a + 2] = p[2]; F.v[a] = sx * nJ[0] * vn + (rnd() - 0.5) * vt; F.v[a + 1] = nJ[1] * vn + (rnd() - 0.5) * vt; F.v[a + 2] = nJ[2] * vn + (rnd() - 0.25) * vt; }
            else { if (F.p[a + 2] > -9e4) { F.p[a + 2] = -1e5; for (let k = 0; k < 6; k++) F.seg[s6 + k] = -1e5; } continue; } }
          F.vida[i] -= dtq; F.v[a + 2] -= 9810 * dtq; const ar = Math.max(0, 1 - 0.9 * dtq); F.v[a] *= ar; F.v[a + 1] *= ar; for (let k = 0; k < 3; k++) F.p[a + k] += F.v[a + k] * dtq;
          if (F.p[a + 2] < PISO + 3) { F.p[a + 2] = PISO + 3; if (F.q[i] < 2 && Math.abs(F.v[a + 2]) > 250) { F.v[a + 2] *= -0.32; F.v[a] *= 0.55; F.v[a + 1] *= 0.55; F.q[i]++; } else { F.v[a] *= 0.8; F.v[a + 1] *= 0.8; F.v[a + 2] = 0; } }
          const fr = Math.max(0, F.vida[i] / F.vida0[i]), b = 7 * fr * fr + 0.35 * fr, cr = b, cg = b * (0.22 + 0.62 * fr), cb = b * (0.04 + 0.5 * fr * fr * fr);
          for (let k = 0; k < 3; k++) { F.seg[s6 + k] = F.p[a + k]; F.seg[s6 + 3 + k] = F.p[a + k] - F.v[a + k] * 0.022; }
          F.cs[s6] = cr; F.cs[s6 + 1] = cg; F.cs[s6 + 2] = cb; F.cs[s6 + 3] = cr * 0.12; F.cs[s6 + 4] = cg * 0.08; F.cs[s6 + 5] = cb * 0.05; F.cc[a] = cr; F.cc[a + 1] = cg; F.cc[a + 2] = cb; vivos++; }
        for (const o of [din.fagL, din.fagP]) { o.visible = vivos > 0; o.geometry.attributes.position.needsUpdate = true; o.geometry.attributes.color.needsUpdate = true; }
        for (const u of din.fumo) {
          if (u.vida <= 0) { if (aceso && rnd() < 0.1) { const e2 = rnd() < 0.5, p = e2 ? tcp2 : tcpM; u.vida0 = u.vida = 2.6 + 1.9 * rnd(); u.m.position.set(p[0] + (rnd() - 0.5) * 20, p[1] + (rnd() - 0.5) * 20, p[2] + 14); u.v = [(rnd() - 0.5) * 90 + (e2 ? -1 : 1) * nJ[0] * 70, (rnd() - 0.5) * 90, 250 + 260 * rnd()]; u.m.material.rotation = rnd() * 6.28; u.gira = (rnd() - 0.5) * 0.9; u.m.visible = true; } else { u.m.visible = false; continue; } }
          u.vida -= dtq; const fr = 1 - Math.max(0, u.vida) / u.vida0; u.v[0] += (rnd() - 0.5) * 240 * dtq; u.v[1] += (rnd() - 0.5) * 240 * dtq; u.v[2] *= Math.max(0, 1 - 0.25 * dtq);
          u.m.position.x += u.v[0] * dtq; u.m.position.y += u.v[1] * dtq; u.m.position.z += u.v[2] * dtq; const tam = 36 + 500 * Math.pow(fr, 0.8); u.m.scale.set(tam, tam, 1); u.m.material.opacity = 0.36 * Math.min(1, fr * 7) * (1 - fr) * (1 - fr); u.m.material.rotation += u.gira * dtq; }
      }
      brasas(); somArco(aceso && !!op.som);
      din.rArco.visible = aceso && op.rotulos; if (aceso) { din.rArco.position.set(G.tochaTcp ? 0 : -60, 0, 300); din.rArco.userData.div.lastChild.textContent = `${c.a} A · ${c.v.toFixed(1)} V · ${(Rr.vTcp * 6).toFixed(0)} cm/min`; }
      // luzes do painel
      const falha = Rr.emerg || Rr.emergCel || Rr.col || Rr.al > 0;
      luzes.cVerm.emissiveIntensity = falha ? 1.6 : 0; luzes.cAmar.emissiveIntensity = Rr.OT[4] ? 1.6 : 0; luzes.cVerde.emissiveIntensity = Rr.OT[3] ? 1.6 : 0;
      luzes.aut.material.emissiveIntensity = Rr.modo !== 'TEACH' ? 1.2 : 0; luzes.prot.material.emissiveIntensity = Rr.porta && Rr.protOk ? 1.0 : 0; luzes.falha.material.emissiveIntensity = falha ? 1.4 : 0;
      luzes.reset.material.emissiveIntensity = Rr.porta && !Rr.protOk && pisca ? 1.4 : 0; luzes.cog.position.x = Rr.emergCel ? -158 : -166;
      if (Ll) {
        const tl = Ll.tools[Rr.tool]; triTcp.position.set(tl.x, tl.y, tl.z); triTcp.rotation.set(tl.rx * D2R, tl.ry * D2R, tl.rz * D2R, 'ZYX'); din.rTcp.position.set(tl.x + 110, tl.y, tl.z + 10); din.rTcp.userData.div.firstChild.textContent = `TCP · TOOL ${String(Rr.tool).padStart(2, '0')} ${tl.nome}`;
        const uf = Ll.ufs[Rr.user]; triUser.position.set(uf.x, uf.y, uf.z); triUser.rotation.set(uf.rx * D2R, uf.ry * D2R, uf.rz * D2R, 'ZYX'); triUser.visible = op.eixos && Rr.coord === 'USER';
        for (const cd of G.cordoes) { const a = Ll.av && Ll.av.cordoes && Ll.av.cordoes.find((x) => x.id === cd.id); if (a && cd.rot) { cd.rot.userData.div.lastChild.textContent = a.feito > 0 ? `${cd.nome} · ${(a.bom * 100).toFixed(0)} % conforme` : `${cd.nome} · ${cd.len} mm`; cd.rot.userData.div.classList.toggle('on', a.ok); } }
      }
      { const d = Math.hypot(tcpM[0] - G.pino[0], tcpM[1] - G.pino[1], tcpM[2] - G.pino[2]); din.rPino.userData.div.lastChild.textContent = d < 300 ? `TCP ativo → ponta: ${d.toFixed(1)} mm` : ''; din.rPino.userData.div.classList.toggle('on', d < 1.5); din.rPino.visible = op.rotulos && d < 900; }
      if (op.rastro) { const w = tcpM; if (!ultR || Math.hypot(w[0] - ultR[0], w[1] - ultR[1], w[2] - ultR[2]) > 3) { if (nR >= MAXR) { bufR.copyWithin(0, 3); nR--; } bufR.set(w, nR * 3); nR++; ultR = w; geoR.attributes.position.needsUpdate = true; geoR.setDrawRange(0, nR); } }
    }
    if (din.gTeto) din.gTeto.visible = camera.position.y < 6.2;
    if (anim) { anim.t = Math.min(1, anim.t + dtq * 1.5); const k = 1 - Math.pow(1 - anim.t, 3); camera.position.lerpVectors(anim.de, anim.para, k); ctl.target.lerpVectors(anim.alvoDe, anim.alvoPara, k); if (anim.t >= 1) anim = null; }
    if (vr) { vr.quadro(dtq, t); return; }                       // realidade virtual: quem desenha (um olho de cada vez) é a página vr.js
    if (esp) { anim = null; const k = Math.min(1, 14 * dtq); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k); if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } } else ctl.update();   // espelho do óculos: a câmera é a cabeça da pessoa
    if (composer && op.qualidade) composer.render(); else renderer.render(cena, camera);
    medeQuadro(t);
    // de longe os rótulos se amontoam e não dá para ler: cada um só aparece com a câmera a menos de 7,5 m dele
    for (const o of ROTS) o.userData.div.classList.toggle('longe', o.getWorldPosition(vRot).distanceTo(camera.position) > 7.5);
    rot2d.render(cena, camera);
  }
  requestAnimationFrame(quadro);
  // se o computador não aguenta a alta qualidade (média acima de 55 ms por quadro), ela desliga sozinha e avisa
  let tAnt = 0, somaQ = 0, nQ = 0;
  function medeQuadro(t) { if (parado || !op.qualidade || !composer) { tAnt = 0; return; } if (tAnt) { somaQ += Math.min(400, t - tAnt); nQ++; } tAnt = t;
    if (nQ >= 90) { if (somaQ / nQ > 55) { op.qualidade = false; const c = document.getElementById('opQualidade'); if (c) c.checked = false; if (api.dica) api.dica('A opção "Alta qualidade" foi desligada porque este computador ficou lento com ela. Dá para religar na lista de opções da cena.'); } somaQ = 0; nQ = 0; } }
  function aplicaOp() { if (op.som) criaAudio(); else somArco(false); if (din.ultCordao && !!op.diag !== diagAnt) atualizaCordao(din.ultCordao); gPontos.visible = linhaPts.visible = op.pontos; linhaR.visible = op.rastro; triTcp.visible = triWorld.visible = op.eixos; envelope.visible = op.envelope; rot2d.domElement.style.display = op.rotulos ? '' : 'none'; if (!op.rastro) { nR = 0; ultR = null; geoR.setDrawRange(0, 0); } }
  aplicaOp();

  return {
    rapido(r) { Rr = r; if (G && din.cordao && r.cel.cordaoVer !== cordaoVer) { cordaoVer = r.cel.cordaoVer; fetch('api/cordao').then((x) => x.json()).then(atualizaCordao).catch(() => {}); } },
    lento(l) { const antes = Ll; Ll = l; if (!antes || JSON.stringify(antes.pontos) !== JSON.stringify(l.pontos)) pontos(l.pontos); },
    vista, olhar(pos, alvo) { camera.position.copy(paraThree(pos)); ctl.target.copy(paraThree(alvo)); anim = null; }, opcao(k, v) { op[k] = v; aplicaOp(); }, canvas: renderer.domElement,
    pronto: () => !!(G && robo && cadPronto), geo: () => G,
    // para a realidade virtual: a cena, o renderizador e as conversões entre mm do robô e metros da cena
    tres: { THREE, cena, renderer, mundo, paraThree, deThree }, tcp() { const v = new THREE.Vector3(); triTcp.getWorldPosition(v); return v; },
    // máscara de solda da realidade virtual: o arco e as fagulhas são desenhados DEPOIS do filtro escuro, como se vê por uma máscara de verdade
    // espelho do óculos: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: ctl.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; ctl.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) }; ctl.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    arcoPorCima(ordem) { for (const A of din.arcos || []) A.g.traverse((o) => { o.renderOrder = ordem; }); for (const o of [din.fagL, din.fagP]) if (o) o.renderOrder = ordem; },
    // para os roteiros de prints: congela o laço de desenho e desenha um quadro sob pedido
    parar(on) { const era = parado; parado = !!on; if (era && !parado) requestAnimationFrame(quadro); }, desenhar(n = 1, passoMs = 0) { for (let i = 0; i < n; i++) quadro(passoMs ? tQuadro + passoMs : performance.now()); },
  };
}
