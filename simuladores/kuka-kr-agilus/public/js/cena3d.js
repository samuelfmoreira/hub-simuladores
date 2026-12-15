// Célula robotizada em 3D (three.js local), com o KR 10 R1100-2 em geometria CAD. Tudo é modelado em mm no sistema WORLD do robô (Z para cima) dentro do grupo
// "mundo", que é girado para o sistema do three.js (Y para cima) e reduzido para metros. Piso em Z = -700 (pedestal de 700 mm).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

const D2R = Math.PI / 180, PISO = -700;
const COR = { laranja: 0xf06a1c, escuro: 0x2b2f33, grafite: 0x454c52, aco: 0xb9bec2, alu: 0xd4d8db, piso: 0xcdd0ca, amarelo: 0xf2c200, azul: 0x2d6fb7, madeira: 0xc49a62, papelao: 0xc79a5b, verde: 0x2fa84a, verm: 0xc8281e, cinzaClaro: 0xdfe2e3, correia: 0x23272a };
const PLACA = { p: [480, -100, 30], abc: [20, -12, 0], lx: 300, ly: 200 };
const CONTORNO = [{ t: 'lin', de: [40, 40], ate: [220, 40] }, { t: 'arco', c: [220, 80], r: 40, a0: -90, a1: 0 }, { t: 'lin', de: [260, 80], ate: [260, 160] }, { t: 'lin', de: [260, 160], ate: [40, 160] }, { t: 'lin', de: [40, 160], ate: [40, 40] }];
const ECX = { x: 560, yIni: -3110, yPara: -400, larg: 340, topo: -100 }, MUT_S = [-2100, -1900, -1600, -1400], SEP_Y = -2200;
const PINO = [430, 330, 120], EST = { x: 560, y0: -1150, yPara: -330, larg: 160 }, NINHOS = [[480, 340], [600, 340], [480, 480], [600, 480]], RACK_IN = [[380, -430], [480, -430], [580, -430]], RACK_OUT = [[380, 430], [480, 430], [580, 430]];

// vr (opcional): a página de realidade virtual do celular (vr.js) usa esta MESMA cena. vr = { leve, pixelRatio, quadro(dt, t) }:
// a cena continua animando tudo a partir do estado, e quem desenha (um olho de cada vez) é vr.quadro.
export function criarCena(host, api, vr = null) {
  const renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr });   // guardar o desenho só serve às fotos da tela do PC
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);
  const rot2d = new CSS2DRenderer(); rot2d.domElement.className = 'p3d-labels'; host.appendChild(rot2d.domElement); if (vr) rot2d.domElement.style.display = 'none';   // rótulo HTML não aparece em dois olhos
  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xdfe3e2); cena.fog = new THREE.Fog(0xdfe3e2, 18, 46);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enabled = !vr;                                        // no óculos quem manda na câmera é a cabeça
  ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.495; ctl.minDistance = 0.25; ctl.maxDistance = 11;
  cena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;   // reflexos suaves de galpão iluminado
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8f948c, 0.55));
  const sol = new THREE.DirectionalLight(0xfff6ea, 2.4); sol.position.set(-1.6, 7.5, 2.2); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 0.5, far: 14 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02; sol.shadow.radius = 5; cena.add(sol);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55); fill.position.set(3, 3, -4); cena.add(fill);

  const mundo = new THREE.Group(); mundo.rotation.x = -Math.PI / 2; mundo.scale.setScalar(0.001); mundo.position.y = -PISO / 1000; cena.add(mundo);
  const paraThree = (p) => new THREE.Vector3(p[0] / 1000, (p[2] - PISO) / 1000, -p[1] / 1000);
  const deThree = (v) => [v.x * 1000, -v.z * 1000, v.y * 1000 + PISO];

  // ---------------------------------------------------------------- utilidades de modelagem (mm, Z para cima)
  const mats = {};
  const mat = (cor, o = {}) => { const k = cor + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6 }, o))); };
  const som = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const cx = (lx, ly, lz, m, x = 0, y = 0, z = 0, pai) => { const o = som(new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m)); o.position.set(x, y, z); if (pai) pai.add(o); return o; };
  const cil = (r, h, m, eixo = 'z', x = 0, y = 0, z = 0, pai, r2) => { const g = new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, 40); if (eixo === 'z') g.rotateX(Math.PI / 2); else if (eixo === 'x') g.rotateZ(-Math.PI / 2); const o = som(new THREE.Mesh(g, m)); o.position.set(x, y, z); if (pai) pai.add(o); return o; };
  const grupo = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (pai) pai.add(g); return g; };
  const porFrame = (o, p, abc) => { o.position.set(p[0], p[1], p[2]); o.rotation.set((abc[2] || 0) * D2R, (abc[1] || 0) * D2R, (abc[0] || 0) * D2R, 'ZYX'); };
  function rotulo(txt, cls = '') { const d = document.createElement('div'); d.className = 'rotulo ' + cls; d.innerHTML = txt; const o = new CSS2DObject(d); o.userData.div = d; return o; }
  function texto(txt, w, h, { cor = '#fff', fundo = null, fonte = 'bold 64px Arial', lp = 512, ap = 128 } = {}) {
    const c = document.createElement('canvas'); c.width = lp; c.height = ap; const g = c.getContext('2d'); if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, lp, ap); }
    g.fillStyle = cor; g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, lp / 2, ap / 2 + 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !fundo, toneMapped: false }));
  }
  function mesa(pai, x, y, lx, ly, topo) {                // bancada industrial: perfil de alumínio 45x45, tampo de aço pintado, prateleira e pés niveladores
    const g = grupo(pai), al = mat(0xc9ced2, { metalness: 0.75, roughness: 0.32 }), hp = topo - 30 - PISO - 30;
    cx(lx, ly, 6, mat(0x3c4650, { roughness: 0.55, metalness: 0.3 }), x, y, topo - 3, g); cx(lx + 6, ly + 6, 24, mat(0x23282c, { roughness: 0.6 }), x, y, topo - 18, g);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const px = x + sx * (lx / 2 - 30), py = y + sy * (ly / 2 - 30); cx(45, 45, hp, al, px, py, PISO + 30 + hp / 2, g); cil(9, 30, mat(0x8a9196, { metalness: 0.8 }), 'z', px, py, PISO + 15, g); cil(30, 8, mat(0x17191b, { roughness: 0.8 }), 'z', px, py, PISO + 4, g); }
    for (const sy of [-1, 1]) { cx(lx - 60, 45, 45, al, x, y + sy * (ly / 2 - 30), topo - 55, g); cx(lx - 60, 45, 45, al, x, y + sy * (ly / 2 - 30), PISO + 190, g); }
    for (const sx of [-1, 1]) { cx(45, ly - 60, 45, al, x + sx * (lx / 2 - 30), y, topo - 55, g); cx(45, ly - 60, 45, al, x + sx * (lx / 2 - 30), y, PISO + 190, g); }
    cx(lx - 110, ly - 110, 4, mat(0x9aa1a6, { metalness: 0.6, roughness: 0.45 }), x, y, PISO + 215, g);
    return g;
  }
  function placa(desenho, w, h, lp = 256, ap = 256) { const c = document.createElement('canvas'); c.width = lp; c.height = ap; desenho(c.getContext('2d'), lp, ap); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: true })); }
  const perigo = (g, L, A) => { g.fillStyle = '#f7c600'; g.beginPath(); g.moveTo(L / 2, 8); g.lineTo(L - 8, A - 8); g.lineTo(8, A - 8); g.closePath(); g.fill(); g.lineWidth = 14; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#111'; g.fillRect(L / 2 - 10, 80, 20, 90); g.beginPath(); g.arc(L / 2, 200, 13, 0, 7); g.fill(); };
  const obrig = (txt) => (g, L, A) => { g.fillStyle = '#fff'; g.fillRect(0, 0, L, A); g.fillStyle = '#0b57a4'; g.beginPath(); g.arc(L / 2, 96, 84, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.fillText('EPI', L / 2, 106); g.fillStyle = '#111'; g.font = 'bold 21px Arial'; txt.split('|').forEach((l, i) => g.fillText(l, L / 2, 206 + i * 24)); };

  // ---------------------------------------------------------------- piso, pedestal e cerca
  { // piso de epóxi industrial (textura procedural: granulado, manchas de uso e juntas a cada 3 m)
    const cp = document.createElement('canvas'); cp.width = cp.height = 1024; const gp = cp.getContext('2d'); gp.fillStyle = '#b3b7b2'; gp.fillRect(0, 0, 1024, 1024);
    let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 26000; i++) { const v = 150 + rnd() * 60; gp.fillStyle = `rgba(${v},${v + 3},${v},0.10)`; gp.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 3, 1 + rnd() * 3); }
    for (let i = 0; i < 90; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 30 + rnd() * 120, gr = gp.createRadialGradient(x, y, 0, x, y, r), e = rnd() > 0.5 ? 255 : 70; gr.addColorStop(0, `rgba(${e},${e},${e},0.05)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); gp.fillStyle = gr; gp.fillRect(x - r, y - r, 2 * r, 2 * r); }
    gp.strokeStyle = 'rgba(70,74,72,0.55)'; gp.lineWidth = 2.5; for (const q of [1, 513]) { gp.beginPath(); gp.moveTo(q, 0); gp.lineTo(q, 1024); gp.moveTo(0, q); gp.lineTo(1024, q); gp.stroke(); }
    const tp = new THREE.CanvasTexture(cp); tp.wrapS = tp.wrapT = THREE.RepeatWrapping; tp.repeat.set(4, 4); tp.colorSpace = THREE.SRGBColorSpace; tp.anisotropy = 8;
    const p = som(new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000), new THREE.MeshPhysicalMaterial({ map: tp, roughness: 0.48, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.55 })));
    // galpão: paredes de painel metálico com rodapé de alvenaria, pilares de aço e faixa de janelas no alto
    const cw = document.createElement('canvas'); cw.width = 512; cw.height = 512; const gw = cw.getContext('2d'); gw.fillStyle = '#d9dcda'; gw.fillRect(0, 0, 512, 512); gw.fillStyle = '#8c9190'; gw.fillRect(0, 410, 512, 102); gw.fillStyle = '#cfd9e3'; gw.fillRect(0, 40, 512, 70);
    gw.strokeStyle = 'rgba(90,96,98,0.5)'; gw.lineWidth = 2; for (let x = 0; x <= 512; x += 64) { gw.beginPath(); gw.moveTo(x, 110); gw.lineTo(x, 410); gw.stroke(); } gw.strokeStyle = 'rgba(70,80,90,0.7)'; for (let x = 0; x <= 512; x += 128) { gw.beginPath(); gw.moveTo(x, 40); gw.lineTo(x, 110); gw.stroke(); } gw.strokeRect(0, 40, 512, 70);
    const tw = new THREE.CanvasTexture(cw); tw.wrapS = THREE.RepeatWrapping; tw.repeat.set(4, 1); tw.colorSpace = THREE.SRGBColorSpace;
    const parede = (x, y, rz) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(24000, 6000), new THREE.MeshStandardMaterial({ map: tw, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.3 })); w.rotation.set(Math.PI / 2, rz, 0); w.position.set(x, y, PISO + 3000); w.receiveShadow = true; mundo.add(w);
      for (let i = -2; i <= 2; i++) { const c = cx(260, 260, 6000, mat(0x4f5960, { roughness: 0.6, metalness: 0.4 }), 0, 0, PISO + 3000, mundo); c.position.x = x + (rz === 0 || Math.abs(rz) === Math.PI ? i * 4800 : (x > 0 ? -140 : 140)); c.position.y = y + (rz === 0 || Math.abs(rz) === Math.PI ? (y > 0 ? -140 : 140) : i * 4800); } };
    parede(0, 6500, Math.PI); parede(7500, 0, -Math.PI / 2); parede(0, -9500, 0); parede(-9000, 0, Math.PI / 2);
    p.position.z = PISO; p.castShadow = false; mundo.add(p);
    const faixa = (x, y, lx, ly) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(lx, ly), new THREE.MeshStandardMaterial({ color: COR.amarelo, roughness: 0.8 })); f.position.set(x, y, PISO + 1.5); f.receiveShadow = true; mundo.add(f); };
    faixa(325, -1830, 3250, 70); faixa(325, 1380, 3250, 70); faixa(-1265, -225, 70, 3280); faixa(1915, -225, 70, 3280);
    const pe = mat(0x2d3236, { roughness: 0.42, metalness: 0.35 });
    cx(520, 520, 25, pe, 0, 0, PISO + 12.5, mundo); cil(115, 650, pe, 'z', 0, 0, PISO + 350, mundo); cx(360, 320, 25, pe, -20, 0, -12.5, mundo);
    for (let i = 0; i < 4; i++) { const r = cx(150, 14, 240, pe, 0, 0, PISO + 145, mundo), a = i * Math.PI / 2 + Math.PI / 4; r.position.x = Math.cos(a) * 180; r.position.y = Math.sin(a) * 180; r.rotation.z = a; }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { cil(13, 10, mat(COR.aco, { metalness: 0.8, roughness: 0.3 }), 'z', sx * 215, sy * 215, PISO + 30, mundo); cil(7, 22, mat(COR.aco, { metalness: 0.8 }), 'z', sx * 215, sy * 215, PISO + 40, mundo); cil(8, 8, mat(COR.aco, { metalness: 0.8 }), 'z', sx * 150 - 20, sy * 130, 4, mundo); } }
  const CERCA = { x0: -1150, x1: 1800, y0: -1750, y1: 1300, z0: PISO, alt: 2000 }, lados = [], clicaveis = [];
  const texTela = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#1c1f22'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  let folhaPorta = null;
  function lado(ax, a0, a1, fixo, normal) {              // um lado da cerca: postes + painéis de tela (somem quando ficam na frente da câmera)
    const g = grupo(mundo), mTela = new THREE.MeshBasicMaterial({ map: texTela.clone(), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const n = Math.round((a1 - a0) / 980), passo = (a1 - a0) / n, pos = (a) => (ax === 'x' ? [a, fixo] : [fixo, a]), paineis = [];
    for (let i = 0; i <= n; i++) { const [x, y] = pos(a0 + i * passo); cx(50, 50, CERCA.alt, mat(COR.amarelo, { roughness: 0.6 }), x, y, PISO + CERCA.alt / 2, g); cx(140, 140, 8, mat(COR.escuro), x, y, PISO + 4, g); }
    for (let i = 0; i < n; i++) {
      const c = a0 + (i + 0.5) * passo, [x, y] = pos(c), ehPorta = normal[0] === -1 && Math.abs(c + 225) < passo / 2;
      const pn = ehPorta ? null : grupo(g); paineis.push(pn);
      const pai = ehPorta ? (folhaPorta = grupo(g, x, y - passo / 2 + 25, 0)) : pn, ox = ehPorta ? 0 : x, oy = ehPorta ? passo / 2 - 25 : y;
      const tela = new THREE.Mesh(new THREE.PlaneGeometry(passo - 60, CERCA.alt - 230), mTela); tela.material.map.repeat.set((passo - 60) / 40, (CERCA.alt - 230) / 40);
      tela.rotation.set(Math.PI / 2, ax === 'x' ? 0 : Math.PI / 2, 0); tela.position.set(ox, oy, PISO + 150 + (CERCA.alt - 230) / 2); pai.add(tela);
      const qd = mat(0x17191b, { roughness: 0.5, metalness: 0.3 });
      for (const z of [PISO + 150, PISO + CERCA.alt - 80]) cx(ax === 'x' ? passo - 50 : 28, ax === 'x' ? 28 : passo - 50, 28, qd, ox, oy, z, pai);
      for (const sd of [-1, 1]) cx(ax === 'x' ? 22 : 22, 22, CERCA.alt - 230, qd, ox + (ax === 'x' ? sd * (passo / 2 - 36) : 0), oy + (ax === 'x' ? 0 : sd * (passo / 2 - 36)), PISO + 150 + (CERCA.alt - 230) / 2, pai);
      if (ehPorta) { folhaPorta.userData.acao = 'porta'; const pux = cx(26, 120, 26, mat(COR.escuro), -30, passo - 110, PISO + 1050, pai); pux.userData.acao = 'porta'; tela.userData.acao = 'porta'; clicaveis.push(tela, pux);
        const chave = cx(60, 40, 120, mat(COR.verm), 20, passo - 40, PISO + 1250, pai); chave.userData.acao = 'porta'; clicaveis.push(chave); }
    }
    lados.push({ g, mTela, normal, paineis, ax, fixo, c: ax === 'x' ? [(a0 + a1) / 2, fixo] : [fixo, (a0 + a1) / 2] });
  }
  lado('x', CERCA.x0, CERCA.x1, CERCA.y0, [0, -1]); lado('x', CERCA.x0, CERCA.x1, CERCA.y1, [0, 1]); lado('y', CERCA.y0, CERCA.y1, CERCA.x0, [-1, 0]); lado('y', CERCA.y0, CERCA.y1, CERCA.x1, [1, 0]);

  // ---------------------------------------------------------------- a fábrica em volta: cobertura, luminárias, corredores, estantes, máquinas
  { const aco = mat(0x56606a, { roughness: 0.55, metalness: 0.5 }), T = PISO + 6000;
    const teto = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000), new THREE.MeshStandardMaterial({ color: 0xc9cdcb, roughness: 0.9, side: THREE.BackSide })); teto.position.z = T; mundo.add(teto);
    for (const x of [-6600, -1800, 3000]) { cx(180, 16000, 320, aco, x, -1500, T - 420, mundo); cx(120, 16000, 60, aco, x, -1500, T - 1050, mundo); for (let y = -9000; y <= 6000; y += 1500) { const d = cx(70, 70, 900, aco, x, y, T - 720, mundo); d.rotation.x = (y / 1500) % 2 ? 0.55 : -0.55; } }
    for (let y = -8500; y <= 6000; y += 2400) cx(15000, 90, 140, aco, 0, y, T - 190, mundo);
    const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 2.2, toneMapped: false });
    for (const x of [-4200, 600, 5400]) for (const y of [-6000, -2600, 800, 4200]) { cx(1300, 340, 70, mat(0x3a4046, { metalness: 0.5 }), x, y, T - 1180, mundo); cx(1240, 290, 8, led, x, y, T - 1219, mundo); for (const d of [-500, 500]) cil(5, 760, aco, 'z', x + d, y, T - 800, mundo); }
    // corredor de pedestres verde e faixas
    const faixaPiso = (x, y, lx, ly, cor, op = 1, dz = 1.2) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(lx, ly), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7, transparent: op < 1, opacity: op })); f.position.set(x, y, PISO + dz); f.receiveShadow = true; mundo.add(f); };
    // alturas diferentes (0,6 / 1,2 / 2,0 mm) onde as faixas se cruzam: na mesma altura elas "brigam" e a pintura tremula para quem olha o piso de perto (óculos)
    faixaPiso(-3300, -1500, 1300, 15000, 0x2f8f57, 0.92, 0.6); faixaPiso(-2620, -1500, 70, 15000, 0xf4f4ee); faixaPiso(-3980, -1500, 70, 15000, 0xf4f4ee); faixaPiso(2000, -3400, 13000, 70, COR.amarelo, 1, 2.0); faixaPiso(2000, 3000, 13000, 70, COR.amarelo, 1, 2.0);
    { const zb = placa((g, L, A) => { for (let i = -A; i < L; i += 64) { g.fillStyle = '#f7c600'; g.beginPath(); g.moveTo(i, A); g.lineTo(i + A, 0); g.lineTo(i + A + 32, 0); g.lineTo(i + 32, A); g.fill(); g.fillStyle = '#16181a'; g.beginPath(); g.moveTo(i + 32, A); g.lineTo(i + A + 32, 0); g.lineTo(i + A + 64, 0); g.lineTo(i + 64, A); g.fill(); } }, 1000, 160, 512, 82); zb.position.set(-1440, -225, PISO + 1.6); zb.rotation.z = Math.PI / 2; zb.receiveShadow = true; mundo.add(zb); }
    // porta-paletes ao fundo (montantes azuis, longarinas laranja) com paletes e caixas
    const azul = mat(0x1f4fa0, { roughness: 0.5, metalness: 0.3 }), lj = mat(0xe8641a, { roughness: 0.5, metalness: 0.2 }), pap = mat(0xb98d57, { roughness: 0.9 }), mad = mat(0xa9844f, { roughness: 0.95 }), filme = new THREE.MeshPhysicalMaterial({ color: 0xdfe6ea, roughness: 0.25, transmission: 0, transparent: true, opacity: 0.55 });
    const palete = (x, y, z, alt, rot) => { const g = grupo(mundo, x, y, z); g.rotation.z = rot || 0; cx(1200, 1000, 22, mad, 0, 0, 133, g); for (const d of [-450, 0, 450]) cx(1200, 100, 100, mad, 0, d, 72, g); cx(1200, 1000, 22, mad, 0, 0, 11, g); if (alt) { cx(1120, 920, alt, pap, 0, 0, 144 + alt / 2, g); cx(1130, 930, alt * 0.96, filme, 0, 0, 144 + alt / 2, g); cx(1125, 60, alt + 2, mat(0x8f6a3c, { roughness: 0.8 }), 0, 0, 144 + alt / 2, g); } return g; };
    for (let m = 0; m < 4; m++) { const x0 = -3600 + m * 2800, yf = 5900;
      for (const dx of [0, 2700]) for (const dy of [-500, 500]) cx(100, 80, 5200, azul, x0 + dx, yf + dy, PISO + 2600, mundo);
      for (const dx of [0, 2700]) for (let z = 400; z < 5200; z += 800) { const d = cx(40, 1050, 40, azul, x0 + dx, yf, PISO + z, mundo); d.rotation.x = 0.6; }
      for (const nz of [1600, 3200, 4800]) for (const dy of [-500, 500]) cx(2700, 50, 130, lj, x0 + 1350, yf + dy, PISO + nz, mundo);
      for (const nz of [0, 1600, 3200]) for (const k of [0, 1]) if ((m + k + nz / 1600) % 3 !== 0) palete(x0 + 700 + k * 1350, yf, PISO + nz + (nz ? 65 : 0), 700 + ((m * 3 + k * 5 + nz / 400) % 4) * 150, Math.PI / 2); }
    palete(4300, 3900, PISO, 900, 0.1); palete(4350, 3920, PISO + 1050, 0, 0.1); palete(5800, 3700, PISO, 1100, -0.05); palete(-5600, 4200, PISO, 800, 0.4);
    // fileira de centros de usinagem ao fundo e armários elétricos
    const brc = mat(0xe6e9ea, { roughness: 0.4 }), cz2 = mat(0x2f4a63, { roughness: 0.45 }), vd = new THREE.MeshPhysicalMaterial({ color: 0x8fb4cc, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 3; i++) { const g = grupo(mundo, 6300, -6200 + i * 3400, PISO); cx(1900, 2600, 700, cz2, 0, 0, 350, g); cx(1900, 2600, 1500, brc, 0, 0, 1450, g); cx(30, 1300, 900, vd, -960, -200, 1450, g); cx(40, 1400, 60, mat(0x23282c), -958, -200, 1930, g); cx(120, 420, 620, mat(0x23282c), -1000, 950, 1500, g); cx(10, 300, 220, new THREE.MeshStandardMaterial({ color: 0x0c2a44, emissive: 0x2b7cc9, emissiveIntensity: 0.9 }), -1062, 950, 1640, g); cil(45, 260, new THREE.MeshStandardMaterial({ color: 0x1fb34a, emissive: 0x1fb34a, emissiveIntensity: i === 1 ? 0.2 : 1.4 }), 'z', 0, 900, 2330, g); cx(1400, 500, 300, mat(0x4a525a, { metalness: 0.4 }), 200, -1500, 150, g); }
    for (let i = 0; i < 3; i++) { const g = grupo(mundo, -8700, -3000 + i * 850, PISO); cx(500, 800, 2000, mat(0xd7dad9, { roughness: 0.45, metalness: 0.2 }), 0, 0, 1100, g); cx(520, 820, 100, mat(0x23282c), 0, 0, 50, g); cx(8, 30, 160, mat(0x17191b), 254, 300, 1150, g); }
    // porta de enrolar e porta de pedestres na parede do fundo
    { const pr = placa((g, L, A) => { g.fillStyle = '#9aa2a8'; g.fillRect(0, 0, L, A); g.strokeStyle = 'rgba(40,46,50,.55)'; g.lineWidth = 2; for (let y = 6; y < A; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(L, y); g.stroke(); } }, 4200, 4200, 256, 256); pr.rotation.set(Math.PI / 2, -Math.PI / 2, 0); pr.position.set(7480, 2500, PISO + 2100); mundo.add(pr); cx(60, 4500, 300, mat(0x3a4046), 7470, 2500, PISO + 4350, mundo);
      for (const y of [-300, 5300]) for (let k = 0; k < 2; k++) { const b = cil(70, 1000, mat(COR.amarelo, { roughness: 0.5 }), 'z', 7100, y + (k ? 0 : 0), PISO + 500, mundo); cil(72, 120, mat(0x17191b), 'z', 7100, y, PISO + 700, mundo); } }
    // extintor e sinalização na cerca
    { const ex = grupo(mundo, -1260, -1700, PISO); cil(75, 480, mat(0xc4161c, { roughness: 0.3, metalness: 0.3 }), 'z', 0, 0, 440, ex); cil(40, 80, mat(0x17191b), 'z', 0, 0, 720, ex);
      const s1 = placa(perigo, 300, 265); s1.rotation.set(Math.PI / 2, -Math.PI / 2, 0); s1.position.set(-1182, -1500, PISO + 1250); lados[2].g.add(s1);
      const s2 = placa(obrig('ACESSO SÓ COM|ROBÔ PARADO'), 300, 300); s2.rotation.set(Math.PI / 2, -Math.PI / 2, 0); s2.position.set(-1182, -1100, PISO + 1250); lados[2].g.add(s2);
      const s3 = placa(perigo, 300, 265); s3.rotation.set(Math.PI / 2, 0, 0); s3.position.set(-650, -1782, PISO + 1250); lados[0].g.add(s3); }
    // armário elétrico da célula, unidade de ar (FRL) e eletrocalha até o robô
    { const g = grupo(mundo, -1500, 2050, PISO), cinza = mat(0xd9dcdb, { roughness: 0.42, metalness: 0.25 });
      cx(520, 820, 100, mat(0x23282c), 0, 0, 50, g); cx(500, 800, 1900, cinza, 0, 0, 1050, g); cx(6, 760, 1840, mat(0xcfd3d2, { roughness: 0.38, metalness: 0.25 }), -253, 0, 1050, g);
      cx(14, 26, 150, mat(0x17191b), -262, -330, 1100, g); cil(46, 22, mat(0xf2c200), 'x', -262, 250, 1500, g); const ch = cx(26, 22, 86, mat(0xc4161c), -282, 250, 1500, g); ch.rotation.x = 0.5;
      const np = texto('QE-01  CÉLULA R1', 420, 60, { cor: '#111', fundo: '#f3f3f1', fonte: 'bold 44px Arial', lp: 640, ap: 96 }); np.rotation.set(Math.PI / 2, -Math.PI / 2, 0); np.position.set(-257, 0, 1820); g.add(np);
      const raio = placa((c2, L, A) => { perigo(c2, L, A); c2.fillStyle = '#f7c600'; c2.fillRect(L / 2 - 14, 76, 28, 140); c2.fillStyle = '#111'; c2.beginPath(); c2.moveTo(L / 2 + 14, 70); c2.lineTo(L / 2 - 26, 150); c2.lineTo(L / 2 - 2, 150); c2.lineTo(L / 2 - 20, 222); c2.lineTo(L / 2 + 30, 128); c2.lineTo(L / 2 + 4, 128); c2.closePath(); c2.fill(); }, 150, 132); raio.rotation.set(Math.PI / 2, -Math.PI / 2, 0); raio.position.set(-257, -150, 1500); g.add(raio);
      for (let i = 0; i < 6; i++) cx(4, 300, 6, mat(0x8a9196), -254, 180, 420 + i * 22, g);
    }
    // unidade de preparação de ar (filtro e regulador com copos, manômetro) em chapa presa por FORA do gradil do fundo, com a descida da rede de ar comprimido;
    // a mangueira desce, passa por baixo do gradil, corre apoiada no piso e sobe até a entrada de ar na base do robô
    { const galv = mat(0xaab1b6, { metalness: 0.75, roughness: 0.35 }), fr = grupo(mundo, -800, 1340, PISO + 1100); fr.rotation.z = Math.PI / 2;
      cx(8, 320, 280, mat(0x8a9297, { metalness: 0.6, roughness: 0.4 }), -24, 0, 0, fr); cx(40, 220, 90, mat(0x2d6fb7, { metalness: 0.3 }), 0, 0, 0, fr); for (const d of [-60, 60]) { cil(26, 110, new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.6, roughness: 0.1 }), 'z', 10, d, -95, fr); cil(28, 16, mat(0x17191b), 'z', 10, d, -150, fr); }
      cil(30, 14, mat(0xf2f2f0), 'x', 28, 0, 20, fr); cil(26, 16, mat(0x17191b), 'x', 26, 0, 20, fr);
      cil(11, 60, galv, 'x', -925, 1340, PISO + 1100, mundo); cil(11, 4600, galv, 'z', -948, 1340, PISO + 3395, mundo); cil(11, 250, galv, 'y', -948, 1220, PISO + 5690, mundo); cil(15, 30, galv, 'z', -948, 1340, PISO + 1112, mundo);
      const hose = new THREE.CatmullRomCurve3([[-690, 1340, PISO + 1100], [-672, 1340, PISO + 1045], [-668, 1340, PISO + 600], [-668, 1338, PISO + 130], [-668, 1312, PISO + 16], [-668, 1240, PISO + 8], [-640, 900, PISO + 8], [-560, 420, PISO + 8], [-472, 112, PISO + 10], [-441, 42, PISO + 70], [-436, 30, PISO + 230], [-434, 30, -250], [-428, 28, -60], [-402, 22, 62], [-345, 14, 110], [-293, 10, 112]].map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.25);
      mundo.add(som(new THREE.Mesh(new THREE.TubeGeometry(hose, 170, 6, 8), mat(0x1d6fd0, { roughness: 0.4 })))); cil(8, 16, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), 'x', -296, 10, 112, mundo); cil(8, 16, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), 'x', -696, 1340, PISO + 1100, mundo); }
    // paleteira manual estacionada no corredor
    { const g = grupo(mundo, -3300, 2600, PISO), am = mat(0xf2b600, { roughness: 0.45, metalness: 0.2 }); g.rotation.z = 0.2; for (const d of [-200, 200]) { cx(1150, 160, 50, am, 0, d, 85, g); cil(40, 150, mat(0x2a2d30), 'y', 480, d, 42, g); }
      cx(260, 560, 420, am, -650, 0, 290, g); cil(90, 60, mat(0x2a2d30), 'y', -690, 0, 92, g); const hd = cil(16, 900, mat(0x17191b), 'z', -720, 0, 900, g); hd.rotation.y = -0.35; cx(40, 420, 40, mat(0x17191b), -880, 0, 1330, g); }
  }

  // ---------------------------------------------------------------- painel da célula (coluna de comando de 2 m) e controlador
  const painel = grupo(mundo, -1400, 560, PISO); const luzes = {};
  { const zc = (h) => h * 1000;                             // alturas a partir do piso, em m: botoeiras 0,95; cogumelo 1,10; sinaleiros 1,33; plaqueta 1,78
    cx(320, 520, 100, mat(COR.escuro), 0, 0, 50, painel); cx(300, 500, 1850, mat(0xd9dcdb, { roughness: 0.45 }), 0, 0, 1025, painel); cx(6, 460, 1500, mat(0xcfd3d2, { roughness: 0.4 }), -152, 0, 1100, painel);
    const face = -158, bot = (y, h, cor, r = 16, acao, emis) => { cil(r + 6, 6, mat(COR.aco, { metalness: 0.8, roughness: 0.3 }), 'x', face, y, zc(h), painel); const b = cil(r, 16, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, emissive: emis ? cor : 0x000000, emissiveIntensity: 0 }), 'x', face - 8, y, zc(h), painel); if (acao) { b.userData.acao = acao; clicaveis.push(b); } return b; };
    cil(46, 4, mat(COR.amarelo), 'x', face, -120, zc(1.10), painel); const cog = bot(-120, 1.10, COR.verm, 20, 'emergCel'); cog.scale.x = 2.2; luzes.cog = cog;
    luzes.reset = bot(40, 0.95, 0x2f6fd0, 16, 'protOk', true); bot(140, 0.95, 0x1f9a3a, 16, 'partida');
    luzes.aut = bot(-120, 1.33, 0x1f9a3a, 14, null, true); luzes.prot = bot(10, 1.33, 0xf0f0f0, 14, null, true); luzes.falha = bot(140, 1.33, COR.verm, 14, null, true);
    const pl = (t, y, h, w = 150) => { const m = texto(t, w, 30, { cor: '#111', fundo: '#f3f3f1', fonte: 'bold 38px Arial', lp: Math.round(512 * w / 150), ap: 100 }); m.rotation.set(Math.PI / 2, -Math.PI / 2, 0); m.position.set(face - 2, y, zc(h)); painel.add(m); };
    pl('EMERGÊNCIA', -120, 1.02); pl('RESET PROTEÇÃO', 40, 0.89, 120); pl('PARTIDA', 140, 0.89, 90); pl('AUTOMÁTICO', -120, 1.27, 110); pl('PROTEÇÃO OK', 10, 1.27, 110); pl('FALHA', 140, 1.27, 90); pl('CÉLULA R1 · KR 10 R1100-2', 0, 1.78, 380);
    cil(22, 60, mat(COR.escuro), 'z', 0, 0, 1980, painel);
    const col = (cor, z) => { const m = new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: 0.85, emissive: cor, emissiveIntensity: 0, roughness: 0.3 }); cil(34, 70, m, 'z', 0, 0, z, painel); return m; };
    luzes.cVerm = col(COR.verm, 2190); luzes.cAmar = col(0xf2b600, 2118); luzes.cVerde = col(0x1fb34a, 2046);
    // controlador KR C4 compact (460 x 483 x 271 mm) sobre um suporte, FORA da cerca; os cabos passam por baixo do gradil e seguem em um passa-cabos de piso até o robô
    const ct = grupo(mundo, -1470, 1100, PISO); cx(420, 520, 600, mat(COR.grafite), 0, 0, 300, ct); cx(460, 483, 271, mat(0x33383c, { roughness: 0.4 }), 0, 0, 740, ct); cx(4, 483, 60, mat(COR.laranja), -232, 0, 840, ct);
    const lg = texto('KUKA  KR C4 compact', 380, 50, { cor: '#fff', fonte: 'bold 44px Arial', lp: 760, ap: 100 }); lg.rotation.set(Math.PI / 2, -Math.PI / 2, 0); lg.position.set(-232, 0, 740); ct.add(lg);
    const v3 = (q) => new THREE.Vector3(...q), plg = mat(0x2a2d30, { roughness: 0.45, metalness: 0.4 });
    const curva = new THREE.CatmullRomCurve3([[-1238, 1100, PISO + 520], [-1206, 1100, PISO + 330], [-1190, 1092, PISO + 80], [-1150, 1062, PISO + 15], [-1000, 830, PISO + 13], [-720, 400, PISO + 13], [-590, 198, PISO + 13], [-512, 44, PISO + 30], [-479, -34, PISO + 110], [-474, -40, -200], [-472, -40, -40], [-462, -40, 14], [-440, -40, 31], [-398, -40, 33]].map(v3), false, 'catmullrom', 0.25);
    mundo.add(som(new THREE.Mesh(new THREE.TubeGeometry(curva, 150, 11, 12), mat(0x1b1d1f, { roughness: 0.8 })))); cil(15, 26, plg, 'x', -1244, 1100, PISO + 520, mundo);
    // plugue do cabo de ligação encaixado no conector traseiro da base do robô (o toco do CAD termina em X -383, Y -40, Z 33)
    cil(15, 34, plg, 'x', -394, -40, 33, mundo); cil(17.5, 10, mat(0x8a9297, { metalness: 0.8, roughness: 0.3 }), 'x', -379, -40, 33, mundo); cil(12.5, 14, mat(0x17191b, { roughness: 0.9 }), 'x', -417, -40, 33, mundo);
    // cabo de dados: continua o toco fino do CAD (termina em X -332, Y 0, Z 2, apontando para baixo) até o controlador
    const dados = new THREE.CatmullRomCurve3([[-330, 0.2, 8], [-333.5, 0.2, -4], [-340, 2, -40], [-352, 8, -200], [-362, 14, PISO + 140], [-400, 40, PISO + 22], [-545, 200, PISO + 9], [-690, 395, PISO + 9], [-970, 835, PISO + 9], [-1150, 1090, PISO + 9], [-1192, 1160, PISO + 70], [-1207, 1180, PISO + 300], [-1238, 1180, PISO + 470]].map(v3), false, 'catmullrom', 0.25);
    mundo.add(som(new THREE.Mesh(new THREE.TubeGeometry(dados, 130, 4.6, 10), mat(0x111214, { roughness: 0.6 })))); cil(8, 22, plg, 'x', -1242, 1180, PISO + 470, mundo);
    { const A = [-1125, 1040], B = [-600, 240], Lc = Math.hypot(B[0] - A[0], B[1] - A[1]), pc = grupo(mundo, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, PISO); pc.rotation.z = Math.atan2(B[1] - A[1], B[0] - A[0]);   // passa-cabos de piso (rampa de borracha com faixa amarela)
      cx(Lc, 180, 30, mat(0x17191b, { roughness: 0.85 }), 0, 0, 15, pc); cx(Lc, 100, 4, mat(0xf2c200, { roughness: 0.6 }), 0, 0, 31, pc); for (const s of [-1, 1]) { const r = cx(Lc, 46, 6, mat(0x17191b, { roughness: 0.85 }), 0, s * 108, 13, pc); r.rotation.x = s * -0.52; } } }

  // ---------------------------------------------------------------- robô KR 10 R1100-2: geometria CAD do fabricante
  // (modelos/kr10_r1100_2.bin, gerado por tools/converter-modelo.py a partir de kroshu/kuka_robot_descriptions, Apache-2.0).
  // Cada elo já vem no sistema da sua junta; cotas 400 / 25 / 560 / 25 / 515 / 90 mm, as mesmas de src/cinematica.js.
  const A_ = mat(COR.aco, { metalness: 0.75, roughness: 0.3 });
  const robo = grupo(mundo), J = []; let modeloOk = false;
  J[0] = grupo(robo); J[1] = grupo(J[0], 25, 0, 400); J[2] = grupo(J[1], 560, 0, 0); J[3] = grupo(J[2], 0, 0, 25); J[4] = grupo(J[3], 515, 0, 0); J[5] = grupo(J[4]);
  const flange = grupo(J[5], 90, 0, 0); flange.rotation.y = Math.PI / 2;
  const pintura = {};
  function matRobo(c) {                                     // pintura: laranja KUKA brilhante nas partes móveis, logotipo preto, base e tampas pretas
    const k = c.join(','); if (pintura[k]) return pintura[k];
    const lum = (c[0] + c[1] + c[2]) / 3, cinza = Math.abs(c[0] - c[1]) < 0.02 && Math.abs(c[1] - c[2]) < 0.02;
    let m;
    if (cinza && lum > 0.8 && lum < 0.99) m = new THREE.MeshPhysicalMaterial({ color: 0xf0640f, roughness: 0.34, metalness: 0.0, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 0.85 });   // carcaça
    else if (!cinza) m = new THREE.MeshPhysicalMaterial({ color: 0x0c0d0e, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.6 });                                // logotipo KUKA
    else if (lum >= 0.99) m = new THREE.MeshStandardMaterial({ color: 0xd9dcde, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.6 });                                                       // etiquetas e tampas claras
    else m = new THREE.MeshPhysicalMaterial({ color: lum > 0.1 ? 0x2a2d30 : 0x111214, roughness: lum > 0.1 ? 0.5 : 0.42, metalness: lum > 0.1 ? 0.15 : 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.7 });   // base, tampas e flange
    return (pintura[k] = m);
  }
  fetch('modelos/kr10_r1100_2.bin').then((r) => r.arrayBuffer()).then((buf) => {
    const n = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), ini = 4 + n;
    const pais = { base: robo, a1: J[0], a2: J[1], a3: J[2], a4: J[3], a5: J[4], a6: J[5] };
    for (const e of cab.elos) for (const g of e.grupos) {
      const q = new Int16Array(buf, ini + g.oPos, g.nv * 3), nq = new Int8Array(buf, ini + g.oNor, g.nv * 3), pos = new Float32Array(g.nv * 3), nor = new Float32Array(g.nv * 3);
      for (let i = 0; i < pos.length; i++) { pos[i] = (q[i] + 32768) / 65535 * g.tam[i % 3] + g.min[i % 3]; nor[i] = nq[i] / 127; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setIndex(new THREE.BufferAttribute(g.idx === 'u16' ? new Uint16Array(buf, ini + g.oIdx, g.ni) : new Uint32Array(buf, ini + g.oIdx, g.ni), 1));
      const me = som(new THREE.Mesh(geo, matRobo(g.cor))); me.userData.cad = true; pais[e.nome].add(me);
    }
    // etiquetas coladas na carcaça: plaqueta de tipo, designação e sentido de cada eixo, avisos (posição achada por raio no próprio CAD)
    const eixo = (n) => (c, L, A) => { c.fillStyle = '#101214'; c.beginPath(); c.roundRect(2, 2, L - 4, A - 4, 14); c.fill(); c.strokeStyle = '#e9ecee'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#f4f6f7'; c.font = 'bold 58px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, L / 2, A / 2 + 3);
      c.font = 'bold 44px Arial'; c.fillText('−', 34, A / 2); c.fillText('+', L - 34, A / 2); };
    const tipo = (c, L, A) => { const gr = c.createLinearGradient(0, 0, L, A); gr.addColorStop(0, '#9aa1a6'); gr.addColorStop(0.5, '#c2c7cb'); gr.addColorStop(1, '#8b9297'); c.fillStyle = gr; c.fillRect(0, 0, L, A); c.strokeStyle = '#555c62'; c.lineWidth = 3; c.strokeRect(3, 3, L - 6, A - 6);
      c.fillStyle = '#15181a'; c.font = '900 46px Arial'; c.fillText('KUKA', 18, 50); c.font = 'bold 26px Arial'; c.fillText('Type  KR 10 R1100-2', 18, 96); c.font = '22px Arial'; c.fillText('Payload  10 kg', 18, 132); c.fillText('Reach  1101 mm', 18, 162); c.fillText('Axes  6', 18, 192); for (const [x, y] of [[14, 14], [L - 14, 14], [14, A - 14], [L - 14, A - 14]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } };
    const quente = (c, L, A) => { perigo(c, L, A); c.strokeStyle = '#111'; c.lineWidth = 9; c.lineCap = 'round'; for (const x of [L / 2 - 26, L / 2, L / 2 + 26]) { c.beginPath(); c.moveTo(x, A - 70); c.bezierCurveTo(x - 16, A - 100, x + 16, A - 120, x, A - 150); c.stroke(); } c.fillStyle = '#111'; c.fillRect(L / 2 - 52, A - 58, 104, 12); };
    // posições conferidas por raio no robô em HOME (vistas do lado -Y, o da vista geral): nenhuma fica atrás de outro elo
    etiqueta(robo, [-40, -400, 95], [0, 1, 0], 84, 64, [0, 0, 1], tipo, 336, 256); etiqueta(robo, [-400, 70, 110], [1, 0, 0], 40, 35, [0, 0, 1], perigo);
    etiqueta(J[0], [0, -400, 247], [0, 1, 0], 62, 26, [0, 0, 1], eixo('A1'), 256, 108); etiqueta(J[0], [0, -400, 331], [0, 1, 0], 38, 34, [0, 0, 1], quente);
    etiqueta(J[1], [122, -400, 0], [0, 1, 0], 62, 26, [1, 0, 0], eixo('A2'), 256, 108); etiqueta(J[2], [119, -400, 29], [0, 1, 0], 56, 24, [0, 0, 1], eixo('A3'), 256, 108);
    etiqueta(J[3], [298, -400, 0], [0, 1, 0], 56, 24, [0, 0, 1], eixo('A4'), 256, 108); etiqueta(J[3], [490, -400, -27], [0, 1, 0], 40, 17, [0, 0, 1], eixo('A5'), 256, 108);   // A5 no garfo, junto do eixo e abaixo do logotipo: o punho fica entre os braços do garfo
    modeloOk = true;
  }).catch((e) => console.error('modelo do robô não carregou', e));
  // Etiqueta = adesivo: os triângulos do CAD do elo que caem dentro da caixa da etiqueta são recortados e recebem a textura projetada,
  // então ela acompanha a curvatura da carcaça (não fica uma placa plana flutuando ou enterrada). O raio de posicionamento enxerga o
  // robô inteiro, para não colar a etiqueta num ponto coberto por outro elo.
  function etiqueta(pai, orig, dir, w, h, cima, desenho, lp = 256, ap = 256) {
    robo.updateWorldMatrix(true, true); const d0 = new THREE.Vector3(...dir), cad = [];
    robo.traverse((o) => { if (o.userData.cad) cad.push(o); });
    const rc = new THREE.Raycaster(new THREE.Vector3(...orig).applyMatrix4(pai.matrixWorld), d0.clone().transformDirection(pai.matrixWorld), 0, 5);
    let hit = rc.intersectObjects(cad, false)[0];
    if (hit && hit.object.parent !== pai) { console.warn('etiqueta encoberta por outro elo', orig); hit = rc.intersectObjects(pai.children.filter((c) => c.userData.cad), false)[0]; }
    if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrix).normalize(); if (n.dot(d0) > 0) n.negate(); if (-n.dot(d0) < 0.75) n.copy(d0).negate();
    const p = pai.worldToLocal(hit.point.clone()), up = new THREE.Vector3(...cima); up.addScaledVector(n, -up.dot(n)).normalize(); const ld = new THREE.Vector3().crossVectors(up, n);
    const base = new THREE.Matrix4().makeBasis(ld, up, n).setPosition(p), inv = base.clone().invert();
    const geo = adesivo(pai.children.filter((c) => c.userData.cad), inv, w, h, 14); if (!geo) return null;
    const m = placa(desenho, w, h, lp, ap); m.geometry.dispose(); m.geometry = geo;
    m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.material.polygonOffsetUnits = -4; m.material.roughness = 0.45; m.castShadow = false; m.receiveShadow = true;
    m.matrixAutoUpdate = false; m.matrix.copy(base); pai.add(m); return m;
  }
  function adesivo(malhas, inv, w, h, prof) {                // recorte (Sutherland-Hodgman) dos triângulos na caixa |x| <= w/2, |y| <= h/2, |z| <= prof
    const P = [], N = [], U = [], va = new THREE.Vector3(), na = new THREE.Vector3(), nInv = new THREE.Matrix3();
    const planos = [[0, 1, w / 2], [0, -1, w / 2], [1, 1, h / 2], [1, -1, h / 2], [2, 1, prof], [2, -1, prof]];
    for (const me of malhas) {
      const M = inv.clone().multiply(me.matrix); nInv.getNormalMatrix(M);
      const pos = me.geometry.attributes.position, nor = me.geometry.attributes.normal, idx = me.geometry.index;
      const vert = (i) => ({ p: va.fromBufferAttribute(pos, i).applyMatrix4(M).toArray(), n: na.fromBufferAttribute(nor, i).applyMatrix3(nInv).normalize().toArray() });
      for (let t = 0; t < idx.count; t += 3) {
        let poli = [vert(idx.getX(t)), vert(idx.getX(t + 1)), vert(idx.getX(t + 2))];
        if (poli[0].n[2] + poli[1].n[2] + poli[2].n[2] < 0.6) continue;      // só a face voltada para fora
        for (const [e, s, lim] of planos) {
          if (!poli.length) break; const saida = [], dent = (v) => s * v.p[e] <= lim;
          for (let k = 0; k < poli.length; k++) {
            const a = poli[k], b = poli[(k + 1) % poli.length], ia = dent(a), ib = dent(b);
            if (ia) saida.push(a);
            if (ia !== ib) { const f = (lim - s * a.p[e]) / (s * b.p[e] - s * a.p[e]), l = (x, y) => x.map((q, j) => q + (y[j] - q) * f); saida.push({ p: l(a.p, b.p), n: l(a.n, b.n) }); }
          }
          poli = saida;
        }
        for (let k = 1; k + 1 < poli.length; k++) for (const v of [poli[0], poli[k], poli[k + 1]]) { P.push(v.p[0], v.p[1], v.p[2] + 0.35); N.push(...v.n); U.push(v.p[0] / w + 0.5, v.p[1] / h + 0.5); }
      }
    }
    if (!P.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
  }
  // ferramentas (coordenadas da flange: Z para fora)
  const L_ = mat(0xe9ebec, { roughness: 0.4 }), E_ = mat(COR.escuro, { roughness: 0.5 });
  const garra = grupo(flange), dedos = [];
  cil(31, 12, A_, 'z', 0, 0, 6, garra); cx(50, 104, 58, mat(COR.alu, { metalness: 0.6, roughness: 0.35 }), 0, 0, 41, garra); cx(52, 30, 30, mat(COR.azul), 0, 0, 41, garra); cil(5, 26, mat(0x1b1d1f), 'x', 36, 22, 30, garra); cil(5, 26, mat(0x1b1d1f), 'x', 36, -22, 30, garra);
  for (const s of [-1, 1]) { const d = grupo(garra); cx(30, 14, 24, A_, 0, s * 7, 82, d); cx(26, 12, 70, mat(0x8d949a, { metalness: 0.6, roughness: 0.4 }), 0, s * 6, 125, d); cx(22, 3, 34, mat(0x202326, { roughness: 0.9 }), 0, s * -1.5, 142, d); dedos.push({ d, s }); }
  const bico = grupo(flange);
  cil(31, 12, A_, 'z', 0, 0, 6, bico); cx(74, 44, 10, mat(COR.alu, { metalness: 0.6 }), 12, 0, 17, bico); cil(15, 96, mat(COR.azul, { metalness: 0.4, roughness: 0.35 }), 'z', 25, 0, 70, bico); cil(9, 16, A_, 'z', 25, 0, 126, bico); cil(1.2, 31, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), 'z', 25, 0, 149.5, bico, 8);
  cil(4, 60, mat(0x1b1d1f), 'x', 50, 0, 40, bico);
  // garra de ventosas (Tool 3): flange ISO, bloco do ejetor com vacuostato, quadro de perfil de alumínio e 4 ventosas de fole Ø 50 com haste de mola
  const ventosa = grupo(flange), mFole = mat(0x2a78c2, { roughness: 0.6, metalness: 0 }), mAnod = mat(0x1d1f22, { roughness: 0.4, metalness: 0.5 }), mAl = mat(COR.alu, { metalness: 0.6, roughness: 0.35 }), mPu = mat(0x1d6fd0, { roughness: 0.4 });
  const ledVac = new THREE.MeshStandardMaterial({ color: 0x1b2a1d, emissive: 0x35e06a, emissiveIntensity: 0 });
  { cil(31, 12, A_, 'z', 0, 0, 6, ventosa); cil(38, 26, mAnod, 'z', 0, 0, 25, ventosa); for (let i = 0; i < 6; i++) cil(3.2, 3, A_, 'z', 25 * Math.cos(i * Math.PI / 3), 25 * Math.sin(i * Math.PI / 3), 12.5, ventosa);
    cx(64, 64, 46, mAl, 0, 0, 61, ventosa); cx(66, 26, 18, mat(COR.azul, { metalness: 0.3 }), 0, 0, 62, ventosa); cil(11, 46, mat(0x8f969b, { metalness: 0.3, roughness: 0.7 }), 'x', 55, -16, 62, ventosa);
    cx(34, 14, 36, mAnod, 0, 39, 62, ventosa); cx(20, 2, 12, ledVac, 0, 46.5, 68, ventosa);                                    // vacuostato com mostrador
    cx(290, 40, 40, mAl, 0, 0, 104, ventosa); for (const sx of [-1, 1]) { cx(30, 176, 30, mAl, sx * 100, 0, 109, ventosa); cx(6, 40, 40, mAnod, sx * 148, 0, 104, ventosa); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = sx * 100, y = sy * 60;
      cil(6, 36, A_, 'z', x, y, 142, ventosa); cil(11, 7, A_, 'z', x, y, 127.5, ventosa); cil(9, 22, mat(0x9aa1a6, { metalness: 0.7, roughness: 0.35 }), 'z', x, y, 138, ventosa);   // haste com mola e porca
      cx(15, 15, 11, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), x, y, 153, ventosa); cil(4, 14, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), 'y', x, y + sy * 13, 153, ventosa);     // conexão de engate rápido
      cil(14, 7, mFole, 'z', x, y, 161.5, ventosa); cil(14, 8, mFole, 'z', x, y, 169, ventosa, 24); cil(24, 7, mFole, 'z', x, y, 176.5, ventosa, 15); cil(15, 10, mFole, 'z', x, y, 185, ventosa, 25);
      const h = new THREE.CatmullRomCurve3([[sx * 24, sy * 30, 70], [sx * 62, sy * 78, 78], [x + sx * 4, y + sy * 40, 132], [x, y + sy * 21, 153]].map((q) => new THREE.Vector3(...q)));
      ventosa.add(som(new THREE.Mesh(new THREE.TubeGeometry(h, 20, 3, 8), mPu))); }
    const al = new THREE.CatmullRomCurve3([[-33, 0, 62], [-62, 0, 40], [-58, 0, -20], [-52, 0, -70]].map((q) => new THREE.Vector3(...q))); ventosa.add(som(new THREE.Mesh(new THREE.TubeGeometry(al, 20, 4, 8), mPu))); }
  const rVac = rotulo('<b>Vácuo · $OUT[9]</b><span>0 kPa</span>'); rVac.position.set(170, 0, 110); ventosa.add(rVac);
  const triTcp = triade(70); flange.add(triTcp); const triBase = triade(110); mundo.add(triBase); const triWorld = triade(140); mundo.add(triWorld);
  function triade(t) { const g = new THREE.Group(); [[0xe53935, [1, 0, 0], 'X'], [0x2e9e3f, [0, 1, 0], 'Y'], [0x2a62d6, [0, 0, 1], 'Z']].forEach(([c, d]) => { const m = new THREE.MeshBasicMaterial({ color: c, depthTest: false, toneMapped: false }); const h = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.022, t * 0.022, t, 8), m), p = new THREE.Mesh(new THREE.ConeGeometry(t * 0.06, t * 0.2, 10), m); h.renderOrder = p.renderOrder = 5;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)); h.quaternion.copy(q); p.quaternion.copy(q); h.position.set(...d.map((v) => v * t / 2)); p.position.set(...d.map((v) => v * t * 1.08)); g.add(h, p); }); return g; }
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(1101, 36, 18), new THREE.MeshBasicMaterial({ color: COR.laranja, wireframe: true, transparent: true, opacity: 0.16 })); envelope.position.set(25, 0, 400); envelope.rotation.x = Math.PI / 2; envelope.visible = false; mundo.add(envelope); if (vr) envelope.material.opacity = 0.4;   // no óculos a linha fina precisa de mais contraste
  // projeção do envelope no piso: círculo vermelho de 1101 mm de raio em volta do eixo A1 (quem pisa dentro dele está ao alcance do punho do robô)
  const alcancePiso = new THREE.Mesh(new THREE.RingGeometry(1101 - 28, 1101 + 28, 120), new THREE.MeshBasicMaterial({ color: 0xd3261c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  alcancePiso.position.set(25, 0, PISO + 3); alcancePiso.visible = false; mundo.add(alcancePiso);

  // ---------------------------------------------------------------- cenários
  let cen = null, cenId = null, din = {};
  const cvCola = document.createElement('canvas'); cvCola.width = 900; cvCola.height = 600; const texCola = new THREE.CanvasTexture(cvCola); texCola.colorSpace = THREE.SRGBColorSpace; texCola.anisotropy = 8;
  function desenhaPlaca(rastro) {
    const g = cvCola.getContext('2d'), k = 3, Y = (y) => 600 - y * k; g.clearRect(0, 0, 900, 600); g.fillStyle = '#e9ecee'; g.fillRect(0, 0, 900, 600);
    g.strokeStyle = '#c5cbcf'; g.lineWidth = 1; for (let x = 0; x <= 300; x += 20) { g.beginPath(); g.moveTo(x * k, 0); g.lineTo(x * k, 600); g.stroke(); } for (let y = 0; y <= 200; y += 20) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(900, Y(y)); g.stroke(); }
    g.strokeStyle = '#2a62d6'; g.lineWidth = 5; g.setLineDash([14, 8]); g.beginPath(); g.moveTo(40 * k, Y(40));
    for (const s of CONTORNO) { if (s.t === 'lin') g.lineTo(s.ate[0] * k, Y(s.ate[1])); else g.arc(s.c[0] * k, Y(s.c[1]), s.r * k, -s.a0 * D2R, -s.a1 * D2R, true); } g.stroke(); g.setLineDash([]);
    const marca = (x, y, t) => { g.strokeStyle = '#c8281e'; g.lineWidth = 3; g.beginPath(); g.moveTo(x * k - 14, Y(y)); g.lineTo(x * k + 14, Y(y)); g.moveTo(x * k, Y(y) - 14); g.lineTo(x * k, Y(y) + 14); g.stroke(); g.fillStyle = '#c8281e'; g.font = 'bold 30px Arial'; g.fillText(t, x * k + 12, Y(y) - 12); };
    marca(0.8, 0.8, 'O'); marca(280, 0.8, 'X'); marca(150, 185, 'XY'); g.fillStyle = '#5a646b'; g.font = 'bold 22px Arial'; g.fillText('PLACA DE TREINAMENTO · Base[1]', 300, 330);
    if (rastro && rastro.length) { g.strokeStyle = '#17191b'; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); let u = null; for (const p of rastro) { if (!u || Math.hypot(p[0] - u[0], p[1] - u[1]) > 6) g.moveTo(p[0] * k, Y(p[1])); else g.lineTo(p[0] * k, Y(p[1])); u = p; g.lineTo(p[0] * k + 0.1, Y(p[1])); } g.stroke(); }
    texCola.needsUpdate = true;
  }
  function esteira(g, extra) {
    const yf = EST.yPara + 30 + extra, comp = yf - EST.y0, ym = (EST.y0 + yf) / 2;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c2 = cv.getContext('2d'); c2.fillStyle = '#25292c'; c2.fillRect(0, 0, 64, 256); c2.fillStyle = '#33393d'; for (let i = 0; i < 8; i++) c2.fillRect(0, i * 32, 64, 4);
    const tx = new THREE.CanvasTexture(cv); tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, comp / 256); tx.colorSpace = THREE.SRGBColorSpace; din.texCorreia = tx;
    cx(EST.larg, comp, 8, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 }), EST.x, ym, -4, g); cx(EST.larg - 10, comp - 40, 90, mat(COR.grafite), EST.x, ym, -55, g);
    for (const s of [-1, 1]) { cx(24, comp + 40, 70, mat(COR.alu, { metalness: 0.5, roughness: 0.4 }), EST.x + s * (EST.larg / 2 + 12), ym, -25, g); cx(8, comp + 40, 26, mat(COR.alu, { metalness: 0.5 }), EST.x + s * (EST.larg / 2 + 4), ym, 22, g); }
    for (const y of [EST.y0 + 80, ym, yf - 60]) for (const s of [-1, 1]) { cx(40, 40, -PISO - 60, mat(COR.alu, { metalness: 0.4 }), EST.x + s * (EST.larg / 2 + 12), y, (PISO - 60) / 2, g); cx(110, 70, 8, mat(COR.escuro), EST.x + s * (EST.larg / 2 + 12), y, PISO + 4, g); }
    cil(30, EST.larg + 20, mat(COR.escuro), 'x', EST.x, yf - 4, -34, g); cil(30, EST.larg + 20, mat(COR.escuro), 'x', EST.x, EST.y0 + 4, -34, g);
    cx(160, 12, 44, mat(COR.aco, { metalness: 0.6 }), EST.x, yf + 6, 20, g);                      // batente
    cx(90, 150, 110, mat(COR.azul), EST.x + EST.larg / 2 + 75, EST.y0 + 90, -60, g); cil(42, 120, mat(0x3a3f43), 'x', EST.x + EST.larg / 2 + 170, EST.y0 + 90, -60, g);   // motorredutor
    cx(28, 46, 28, mat(0xf2c200), EST.x - EST.larg / 2 - 28, yf - 34, 34, g); cx(10, 10, 60, mat(COR.alu), EST.x - EST.larg / 2 - 28, yf - 34, 0, g);   // sensor B1
    din.ledB1 = new THREE.MeshStandardMaterial({ color: 0x402020, emissive: 0xff3b1f, emissiveIntensity: 0 }); cil(4, 3, din.ledB1, 'z', EST.x - EST.larg / 2 - 28, yf - 34, 50, g);
    din.rB1 = rotulo('<b>B1 · $IN[1]</b><span>peça na coleta</span>'); din.rB1.position.set(EST.x - EST.larg / 2 - 60, yf - 34, 110); g.add(din.rB1);
    din.rM1 = rotulo('<b>M1 · $OUT[2]</b><span>esteira parada</span>'); din.rM1.position.set(EST.x + EST.larg / 2 + 120, EST.y0 + 90, 60); g.add(din.rM1);
  }
  // ---- paletização de caixas: esteira de roletes que entra pela cerca, posto de paletes com transportador e saída pela cerca do fundo
  const extrasCerca = [];
  function telaExtra(l, centro, larg, z0, alt) {            // pedaço de tela com quadro no plano de um lado da cerca
    const g = grupo(l.g), ex = l.ax === 'x', x = ex ? centro : l.fixo, y = ex ? l.fixo : centro, tx = texTela.clone(); tx.needsUpdate = true; tx.repeat.set(larg / 40, alt / 40);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    t.rotation.set(Math.PI / 2, ex ? 0 : Math.PI / 2, 0); t.position.set(x, y, PISO + z0 + alt / 2); g.add(t); const qd = mat(0x17191b, { roughness: 0.5, metalness: 0.3 });
    for (const z of [z0, z0 + alt]) cx(ex ? larg : 28, ex ? 28 : larg, 28, qd, x, y, PISO + z, g);
    for (const sd of [-1, 1]) cx(22, 22, alt, qd, x + (ex ? sd * (larg / 2 - 11) : 0), y + (ex ? 0 : sd * (larg / 2 - 11)), PISO + z0 + alt / 2, g);
    extrasCerca.push(g); return g;
  }
  function telaPlano(pai, w, h, pos, rot) {                  // plano de tela (gradil) em qualquer posição: paredes e teto do túnel
    const tx = texTela.clone(); tx.needsUpdate = true; tx.repeat.set(w / 40, h / 40); const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    t.rotation.set(...rot); t.position.set(...pos); pai.add(t); return t;
  }
  let texPapelao = null;
  function materiaisCaixa() {                                // papelão ondulado com fita, setas "este lado para cima" e etiqueta com código de barras
    if (texPapelao) return texPapelao;
    const face = (w, h, tipo) => { const k = 2, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'), L = c.width, A = c.height;
      g.fillStyle = '#c69c64'; g.fillRect(0, 0, L, A); let sd = w * 7 + h; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 80},${rnd() > 0.5 ? 235 : 60},${rnd() > 0.5 ? 200 : 30},0.035)`; g.fillRect(rnd() * L, rnd() * A, 20 + rnd() * 120, 1.5); }
      g.strokeStyle = 'rgba(90,62,28,.55)'; g.lineWidth = 5; g.strokeRect(2, 2, L - 4, A - 4);
      if (tipo === 'topo') { g.strokeStyle = 'rgba(80,55,25,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, A / 2); g.lineTo(L, A / 2); g.stroke(); g.fillStyle = 'rgba(190,150,95,.78)'; g.fillRect(0, A / 2 - 50, L, 100); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, A / 2 - 50, L, 14); }
      else { g.fillStyle = 'rgba(190,150,95,.78)'; if (tipo === 'ponta') g.fillRect(L / 2 - 50, 0, 100, 120);
        g.strokeStyle = g.fillStyle = '#3b2a17'; g.lineWidth = 9; const seta = (x) => { g.beginPath(); g.moveTo(x, A - 60); g.lineTo(x, A - 190); g.stroke(); g.beginPath(); g.moveTo(x - 30, A - 180); g.lineTo(x, A - 235); g.lineTo(x + 30, A - 180); g.closePath(); g.fill(); };
        seta(70); seta(140); g.fillRect(40, A - 52, 130, 9);
        if (tipo === 'lado') { g.font = 'bold 54px Arial'; g.fillText('CX 400 × 300 × 220', 230, A - 150); g.font = '34px Arial'; g.fillText('12 UN · 4,0 kg · EMPILHAR ATÉ 6', 232, A - 96);
          g.fillStyle = '#f6f6f2'; g.fillRect(L - 250, 70, 200, 130); g.fillStyle = '#111'; let x = L - 236; while (x < L - 66) { const b = 2 + Math.floor(rnd() * 3) * 2; g.fillRect(x, 82, b, 78); x += b + 2 + Math.floor(rnd() * 3) * 2; } g.font = '20px Arial'; g.fillText('LOTE 2412 · 7 891000 31508', L - 240, 186); } }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, metalness: 0 }); };
    const ponta = face(300, 220, 'ponta'), ld = face(400, 220, 'lado'), topo = face(400, 300, 'topo'), fundo = face(400, 300, 'fundo0');
    return (texPapelao = [ponta, ponta, topo, fundo, ld, ld]);
  }
  function roletes(g, x, y0, y1, larg, zTopo, r, passo, chave) {  // pista de roletes de aço (textura que gira com a pista)
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const k = c.getContext('2d'); k.fillStyle = '#b4babe'; k.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 26; i++) { k.fillStyle = i % 5 === 0 ? 'rgba(40,44,48,.22)' : `rgba(255,255,255,${0.05 + (i % 3) * 0.06})`; k.fillRect(i * 10 + (i % 4), 0, 2 + (i % 3), 32); }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; din[chave] = tx;
    const geo = new THREE.CylinderGeometry(r, r, larg, 28); geo.rotateZ(-Math.PI / 2); const n = Math.floor((y1 - y0) / passo), im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: tx, metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9 }), n), M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { M.makeTranslation(x, y0 + passo / 2 + i * passo, zTopo - r); im.setMatrixAt(i, M); } im.castShadow = im.receiveShadow = true; g.add(im);
    const eixo = new THREE.CylinderGeometry(6, 6, larg + 30, 8); eixo.rotateZ(-Math.PI / 2); const ie = new THREE.InstancedMesh(eixo, mat(0x6e767c, { metalness: 0.7 }), n); for (let i = 0; i < n; i++) { M.makeTranslation(x, y0 + passo / 2 + i * passo, zTopo - r); ie.setMatrixAt(i, M); } g.add(ie);
  }
  function celulaCaixas(g) {
    const E = ECX, zT = E.topo, yF = E.yPara + 20, comp = yF - E.yIni, ym = (E.yIni + yF) / 2, lat = E.larg / 2 + 22;
    const azulE = mat(0x1d57a5, { roughness: 0.42, metalness: 0.3 }), cinzaE = mat(0x4a5158, { roughness: 0.5, metalness: 0.4 }), galv = mat(0xaab1b6, { metalness: 0.75, roughness: 0.35 }), inox = mat(0xd5dadd, { metalness: 0.9, roughness: 0.22 }), pto = mat(0x17191b, { roughness: 0.6 });
    // ---- esteira de roletes motorizados
    roletes(g, E.x, E.yIni, yF - 10, E.larg, zT, 25, 75, 'texRolo');
    for (const s of [-1, 1]) { const xs = E.x + s * lat; cx(40, comp, 130, azulE, xs, ym, zT - 72, g); cx(54, comp, 6, azulE, xs + s * 7, ym, zT - 4, g); cx(54, comp, 6, azulE, xs + s * 7, ym, zT - 134, g);
      cil(8, comp - 240, inox, 'y', E.x + s * (E.larg / 2 - 4), ym - 90, zT + 75, g);
      for (let y = E.yIni + 160; y < E.yPara - 250; y += 560) { cx(8, 34, 100, galv, xs + s * 4, y, zT + 42, g); cil(5, 36, galv, 'x', E.x + s * (E.larg / 2 + 10), y, zT + 75, g); } }
    for (let y = E.yIni + 130; y <= yF - 60; y += (comp - 190) / 3) { for (const s of [-1, 1]) { cx(50, 50, zT - 137 - PISO, cinzaE, E.x + s * lat, y, (zT - 137 + PISO) / 2, g); cx(130, 100, 10, pto, E.x + s * lat, y, PISO + 5, g); cil(7, 14, galv, 'z', E.x + s * (lat + 42), y, PISO + 12, g); }
      cx(2 * lat, 40, 40, cinzaE, E.x, y, PISO + 230, g); }
    // motorredutor, proteção da transmissão e caixa de ligação
    { const m = grupo(g, E.x + lat + 20, -1250, zT - 175); cx(150, 170, 170, mat(0x2d6fb7, { roughness: 0.4, metalness: 0.4 }), 75, 0, 0, m); cil(64, 250, mat(0x2d6fb7, { roughness: 0.4, metalness: 0.4 }), 'y', 75, -205, 0, m); cil(68, 46, pto, 'y', 75, -350, 0, m);
      for (let i = 0; i < 9; i++) cil(70, 5, mat(0x255d9b, { metalness: 0.4 }), 'y', 75, -110 - i * 22, 0, m); cx(80, 90, 60, mat(0x3a4046), 75, -200, 88, m); cx(34, 560, 190, mat(0xf2c200, { roughness: 0.45 }), -3, 0, 75, m); }
    // batente com amortecedor de borracha e sensor fotoelétrico B1 com espelho refletor
    cx(E.larg + 84, 16, 100, mat(0x7c858b, { metalness: 0.65, roughness: 0.35 }), E.x, E.yPara + 10, zT + 30, g); cx(E.larg - 40, 6, 60, pto, E.x, E.yPara - 1, zT + 45, g);
    for (const s of [-1, 1]) cx(40, 60, 130, azulE, E.x + s * lat, E.yPara + 40, zT - 72, g);
    { const yb = E.yPara - 70, xb = E.x - lat - 26; cx(12, 12, 150, galv, xb, yb, zT + 5, g); cx(30, 52, 34, mat(0xf2c200), xb, yb, zT + 62, g); cil(8, 8, mat(0x202326), 'x', xb + 18, yb, zT + 62, g);
      din.ledB1 = new THREE.MeshStandardMaterial({ color: 0x402020, emissive: 0xff3b1f, emissiveIntensity: 0 }); cil(4, 3, din.ledB1, 'z', xb, yb, zT + 81, g);
      cx(12, 12, 150, galv, E.x + lat + 26, yb, zT + 5, g); cil(21, 6, mat(0xe9e2c8, { roughness: 0.3 }), 'x', E.x + lat + 18, yb, zT + 62, g);
      din.rB1 = rotulo('<b>B1 · $IN[1]</b><span>caixa na coleta</span>'); din.rB1.position.set(xb - 40, yb, zT + 190); g.add(din.rB1);
      din.rM1 = rotulo('<b>M1 · $OUT[2]</b><span>esteira parada</span>'); din.rM1.position.set(E.x + lat + 110, -1250, zT + 40); g.add(din.rM1); }
    // seladora de caixas no começo da linha (as caixas saem dela)
    { const sm = grupo(g, E.x, -3560, PISO), br = mat(0xe6e9ea, { roughness: 0.4 }), cz = mat(0x2f4a63, { roughness: 0.45 });
      cx(780, 900, 565, cz, 0, 0, 282, sm); for (const s of [-1, 1]) { cx(100, 760, 640, br, s * 340, 0, 885, sm); cx(8, 520, 420, new THREE.MeshPhysicalMaterial({ color: 0x9fc2d8, transparent: true, opacity: 0.35, roughness: 0.1 }), s * 392, 0, 900, sm); }
      cx(780, 760, 190, br, 0, 0, 1300, sm); cil(95, 52, mat(0xb98d57, { roughness: 0.5 }), 'x', 0, -120, 1470, sm); cil(30, 60, pto, 'x', 0, -120, 1470, sm); cx(30, 60, 150, galv, 0, -120, 1400, sm);
      for (let i = 0; i < 9; i++) cx(58, 6, 330, mat(0x2a2d30, { roughness: 0.7, transparent: true, opacity: 0.82 }), -256 + i * 64, 452, 760 + 165, sm);     // cortina de tiras na saída
      cx(120, 300, 380, mat(0x23282c), 450, 250, 1050, sm); cx(8, 200, 130, new THREE.MeshStandardMaterial({ color: 0x0c2a44, emissive: 0x2b7cc9, emissiveIntensity: 0.6 }), 512, 250, 1120, sm);
      const t = texto('SELADORA  SC-20', 560, 80, { cor: '#1d2a36', fonte: 'bold 60px Arial', lp: 700, ap: 100 }); t.rotation.set(Math.PI / 2, -Math.PI / 2, 0); t.position.set(-391, 0, 1300); sm.add(t);
      cil(14, 220, pto, 'z', -300, -300, 1505, sm); cil(30, 60, new THREE.MeshStandardMaterial({ color: 0x1fb34a, emissive: 0x1fb34a, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }), 'z', -300, -300, 1640, sm); }
    // entrada das caixas: o gradil fecha em volta da esteira e um túnel de proteção fixa de 1,0 m cobre a esteira do lado de fora.
    // A caixa passa pela abertura do tamanho dela; não há sensor de segurança no caminho do produto.
    { const l = lados[0], p0 = -1150 + (1800 + 1150) / 3, zA = 600, zB = 895, yT = -1750, cT = 1000, qd = mat(0x17191b, { roughness: 0.5, metalness: 0.3 }), amt = mat(0xf2c200, { roughness: 0.5 });
      l.paineis[1].visible = false; telaExtra(l, (p0 + 30 + 330) / 2, 330 - p0 - 30, 150, CERCA.alt - 230); telaExtra(l, 562, 464, zB + 10, CERCA.alt - 80 - zB - 10); telaExtra(l, 562, 464, 150, 295);
      for (const s of [-1, 1]) { const x = E.x + s * 205; telaPlano(g, cT, zB - zA, [x, yT - cT / 2, PISO + (zA + zB) / 2], [Math.PI / 2, Math.PI / 2, 0]); for (const z of [zA + 4, zB]) cx(22, cT, 22, qd, x, yT - cT / 2, PISO + z, g);
        for (const [y, m] of [[yT - 11, qd], [yT - cT / 2, qd], [yT - cT + 11, amt]]) cx(24, 24, zB - zA, m, x, y, PISO + (zA + zB) / 2, g); cx(26, 26, 120, qd, x, yT - cT + 11, PISO + zA - 60, g); cx(26, 26, 120, qd, x, yT - cT / 2, PISO + zA - 60, g); }
      telaPlano(g, 410, cT, [E.x, yT - cT / 2, PISO + zB + 2], [0, 0, 0]); for (const [y, m] of [[yT - 11, qd], [yT - cT / 2, qd], [yT - cT + 11, amt]]) cx(434, 24, 24, m, E.x, y, PISO + zB, g);
      const av = texto('PROTEÇÃO FIXA · NÃO REMOVER', 380, 46, { cor: '#111', fundo: '#f2c200', fonte: 'bold 40px Arial', lp: 760, ap: 92 }); av.position.set(E.x, yT - cT + 120, PISO + zB + 16); g.add(av);
      din.rTun = rotulo('<b>Túnel de proteção fixa</b><span>abertura do tamanho da caixa · 1,0 m</span>'); din.rTun.position.set(E.x - 260, yT - cT / 2, PISO + zB + 190); g.add(din.rTun); }
    // ---- posto de paletização: transportador de paletes (roletes baixos) que sai pela cerca do fundo
    { const x0 = -80, x1 = 780, yA = 262, yB = 3350, am = mat(0xe9b200, { roughness: 0.5, metalness: 0.25 });
      roletes(g, 350, yA + 10, yB - 10, x1 - x0 - 110, PISO + 100, 38, 150, 'texRoloPal');
      for (const x of [x0 + 27, x1 - 27]) { cx(54, yB - yA, 96, am, x, (yA + yB) / 2, PISO + 50, g); for (let y = yA + 200; y < yB; y += 700) cx(120, 100, 8, pto, x, y, PISO + 4, g); }
      cx(x1 - x0, 20, 190, am, 350, yB + 10, PISO + 95, g); cx(x1 - x0, 14, 60, am, 350, yA - 7, PISO + 30, g);
      { const m = grupo(g, x1 + 10, 1000, PISO + 60); cx(140, 150, 110, mat(0x2d6fb7, { metalness: 0.4 }), 70, 0, 0, m); cil(52, 200, mat(0x2d6fb7, { metalness: 0.4 }), 'y', 70, -170, 0, m); }
      // saída de paletes: passagem aberta no gradil, protegida só por cortina de luz no plano da cerca (emissor e receptor encostados nos postes,
      // feixes visíveis, lâmpada branca de muting) e dois sensores de muting no transportador, um antes e um depois do feixe
      { const l = lados[1], yc = 1300, xa = -150, xb = 830, z0 = 150, alt = 1250, lista = [], esc = mat(0x17191b, { roughness: 0.5, metalness: 0.3 }); l.paineis[1].visible = false; telaExtra(l, 325, 984, 1420, CERCA.alt - 1500);
        for (const x of [xa, xb]) { const sd = x === xa ? 1 : -1; cx(110, 110, 10, pto, x, yc, PISO + 5, g); cx(50, 50, z0, mat(0x4a5158, { roughness: 0.5, metalness: 0.4 }), x, yc, PISO + z0 / 2, g);
          lista.push(cx(52, 60, alt, am, x, yc, PISO + z0 + alt / 2, g)); cx(8, 34, alt - 40, mat(0x220606, { roughness: 0.15, metalness: 0.3 }), x + sd * 27, yc, PISO + z0 + alt / 2, g); cx(56, 64, 26, esc, x, yc, PISO + z0 + alt + 13, g); cx(56, 64, 20, esc, x, yc, PISO + z0 - 10, g); }
        const cv = document.createElement('canvas'); cv.width = 8; cv.height = 512; const k2 = cv.getContext('2d'), nf = 30; for (let n = 0; n < nf; n++) { k2.fillStyle = '#ff2413'; k2.fillRect(0, Math.round((n + 0.5) * 512 / nf) - 2, 8, 4); }
        const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const feixe = new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
        const f = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa - 60, alt - 40), feixe); f.rotation.x = Math.PI / 2; f.position.set((xa + xb) / 2, yc, PISO + z0 + alt / 2); g.add(f); lista.push(f);
        const lamp = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 }); cil(12, 30, esc, 'z', xa, yc, PISO + z0 + alt + 41, g); cil(30, 56, lamp, 'z', xa, yc, PISO + z0 + alt + 84, g);
        din.ledMSs = [[1200, x0 - 34, x1 + 34], [1400, x1 + 34, x0 - 34]].map(([y, xs, xr]) => { const led = new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffa21f, emissiveIntensity: 0 }); cx(12, 12, 330, mat(0xaab1b6, { metalness: 0.7 }), xs, y, PISO + 165, g); cx(28, 44, 30, mat(0x202326), xs, y, PISO + 340, g); cil(4, 3, led, 'z', xs, y, PISO + 357, g);
          cx(12, 12, 330, mat(0xaab1b6, { metalness: 0.7 }), xr, y, PISO + 165, g); cx(6, 40, 40, mat(0xe9e2c8, { roughness: 0.3 }), xr, y, PISO + 340, g); return led; });
        for (const m of lista) m.userData.acao = 'invadir'; din.clic = (din.clic || []).concat(lista); din.cort = { feixe, lamp };
        din.rCort = rotulo('<b>Cortina de luz · saída de paletes</b><span>ativa</span>'); din.rCort.position.set(960, yc, PISO + 1650); g.add(din.rCort); }
      // zona de retirada marcada no piso, fora da célula
      const zb = placa((c2, L, A) => { c2.fillStyle = '#f2c200'; c2.fillRect(0, 0, L, A); c2.clearRect(14, 14, L - 28, A - 28); c2.fillStyle = 'rgba(242,194,0,.9)'; for (let i = -A; i < L; i += 60) { c2.beginPath(); c2.moveTo(i, A); c2.lineTo(i + A, 0); c2.lineTo(i + A + 14, 0); c2.lineTo(i + 14, A); c2.fill(); } }, 1500, 1500, 512, 512); zb.position.set(350, 2550, PISO + 1.4); g.add(zb);
      const pt = texto('SAÍDA DE PALETES', 700, 110, { cor: '#111', fundo: '#f2c200', fonte: 'bold 58px Arial', lp: 640, ap: 100 }); pt.rotation.set(Math.PI / 2, Math.PI, 0); pt.position.set(340, 1318, PISO + 1500); g.add(pt);
      // pilha de paletes vazios esperando, fora da célula
      const mad = mat(0xb88d55, { roughness: 0.92 }); for (let i = 0; i < 5; i++) { const pv = grupo(g, 1550 + (i % 2) * 12, 2500 - (i % 3) * 8, PISO + i * 146); paleteMeio(pv, mad); }
      // o palete em montagem (anda com a troca)
      din.pal = grupo(g, 350, 600, PISO + 100); const tb = paleteMeio(din.pal, mad); for (const m of tb) m.userData.acao = 'trocarPalete'; din.clic = (din.clic || []).concat(tb);
      din.rPalCx = rotulo('<b>Palete · Base[3]</b><span>0 / 12 caixas</span>'); din.rPalCx.position.set(350, 980, PISO + 330); g.add(din.rPalCx); }
  }
  function paleteMeio(g, mad) {                               // meio palete 800 x 600 x 144 mm: 3 tábuas de base, 9 tacos, 3 travessas e 5 tábuas de cima
    const l = []; for (const y of [-250, 0, 250]) l.push(cx(800, 100, 22, mad, 0, y, 11, g)); for (const x of [-350, 0, 350]) for (const y of [-250, 0, 250]) l.push(cx(100, 100, 78, mad, x, y, 61, g));
    for (const x of [-350, 0, 350]) l.push(cx(100, 600, 22, mad, x, 0, 111, g)); for (const y of [-250, -125, 0, 125, 250]) l.push(cx(800, 100, 22, mad, 0, y, 133, g)); return l;
  }
  function montar(id) {
    for (const g of extrasCerca) { g.traverse((o) => { if (o.userData.div) o.userData.div.remove(); }); g.parent.remove(g); } extrasCerca.length = 0; for (const l of lados) for (const p of l.paineis) if (p) p.visible = true;
    if (cen) { cen.traverse((o) => { if (o.userData.div) o.userData.div.remove(); }); mundo.remove(cen); }
    cen = grupo(mundo); cenId = id; din = {}; garra.visible = id !== 'treinamento' && id !== 'caixas'; bico.visible = id === 'treinamento'; ventosa.visible = id === 'caixas'; rVac.visible = id === 'caixas';
    if (id === 'treinamento') {
      mesa(cen, 650, 0, 640, 1000, 0);
      const pl = grupo(cen); porFrame(pl, PLACA.p, PLACA.abc); cx(PLACA.lx, PLACA.ly, 10, mat(COR.alu, { metalness: 0.5, roughness: 0.4 }), 150, 100, -5, pl);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(PLACA.lx, PLACA.ly), new THREE.MeshStandardMaterial({ map: texCola, roughness: 0.6 })); face.position.set(150, 100, 0.4); face.receiveShadow = true; pl.add(face);
      cx(30, 180, 70, mat(COR.grafite), 270, 100, -45, pl); cx(30, 180, 16, mat(COR.grafite), 20, 100, -18, pl); desenhaPlaca([]);
      cil(26, 10, mat(COR.escuro), 'z', PINO[0], PINO[1], 5, cen); cil(9, 85, A_, 'z', PINO[0], PINO[1], 52, cen); cil(9, 25, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), 'z', PINO[0], PINO[1], 107.5, cen, 0.3);
      din.rPino = rotulo('<b>Pino de referência</b><span></span>'); din.rPino.position.set(PINO[0], PINO[1], 175); cen.add(din.rPino);
      cx(120, 80, 60, mat(COR.azul), 880, -380, 30, cen); const t = texto('COLA', 90, 30, { cor: '#fff', fonte: 'bold 60px Arial', lp: 300, ap: 100 }); t.rotation.set(Math.PI / 2, -Math.PI / 2, 0); t.position.set(819, -380, 30); cen.add(t);
    } else if (id === 'pickplace' || id === 'paletizacao') {
      esteira(cen, id === 'paletizacao' ? 15 : 0);
      if (id === 'pickplace') {
        mesa(cen, 540, 410, 340, 340, 0); cx(280, 300, 6, mat(COR.alu, { metalness: 0.5, roughness: 0.45 }), 540, 410, 3, cen);
        NINHOS.forEach((n, i) => { for (const [dx, dy, lx, ly] of [[0, -35, 76, 6], [0, 35, 76, 6], [-35, 0, 6, 76], [35, 0, 6, 76]]) cx(lx, ly, 10, mat(COR.grafite), n[0] + dx, n[1] + dy, 9, cen); const t = texto(String(i + 1), 26, 26, { cor: '#59636a', fonte: 'bold 90px Arial', lp: 128, ap: 128 }); t.position.set(n[0], n[1], 6.6); cen.add(t); });
        din.rGab = rotulo('<b>Gabarito</b><span>0 / 4 ninhos</span>'); din.rGab.position.set(540, 600, 120); cen.add(din.rGab);
      } else {
        cx(300, 260, 456, mat(COR.grafite), 545, 385, PISO + 228, cen); for (const y of [-100, 0, 100]) cx(300, 46, 100, mat(COR.madeira, { roughness: 0.9 }), 545, 385 + y, -194, cen); for (const x of [-126, -63, 0, 63, 126]) cx(52, 260, 22, mat(COR.madeira, { roughness: 0.9 }), 545 + x, 385, -111, cen);
        triBase.visible = true; din.rPal = rotulo('<b>Palete · Base[2]</b><span>0 / 12 caixas</span>'); din.rPal.position.set(545, 560, 60); cen.add(din.rPal);
      }
    } else if (id === 'caixas') { celulaCaixas(cen); triBase.visible = true;
    } else if (id === 'maquina') {
      const cz = mat(0x3d5a73, { roughness: 0.5 }), cl = mat(0xe4e7e8, { roughness: 0.45 });
      cx(600, 700, 700, cz, 1160, 0, -350, cen); cx(600, 120, 780, cl, 1160, 290, 390, cen); cx(600, 120, 780, cl, 1160, -290, 390, cen); cx(600, 700, 80, cl, 1160, 0, 820, cen); cx(60, 460, 780, cl, 1430, 0, 390, cen);
      cx(560, 460, 20, mat(0x8a9297, { metalness: 0.5 }), 1150, 0, 10, cen);
      cx(140, 120, 40, mat(0x6b747a, { metalness: 0.6, roughness: 0.4 }), 950, 0, 40, cen); din.mord = [-1, 1].map((s) => { const m = cx(120, 14, 34, mat(0x9ba3a8, { metalness: 0.7, roughness: 0.3 }), 950, s * 51, 77, cen); m.userData.s = s; return m; });
      din.porta = grupo(cen); cx(16, 460, 720, new THREE.MeshStandardMaterial({ color: 0x9fc2d8, transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0.2 }), 865, 0, 420, din.porta); for (const y of [-225, 225]) cx(22, 14, 720, cl, 865, y, 420, din.porta); cx(22, 460, 14, cl, 865, 0, 67, din.porta); cx(22, 460, 14, cl, 865, 0, 773, din.porta); cx(30, 20, 160, mat(COR.escuro), 850, -190, 420, din.porta);
      cx(40, 180, 260, mat(0x23272a), 850, -300, 520, cen); const tl = texto('CNC', 120, 44, { cor: '#f06a1c', fonte: '900 90px Arial', lp: 300, ap: 110 }); tl.rotation.set(Math.PI / 2, -Math.PI / 2, 0); tl.position.set(829, 300, 700); cen.add(tl);
      cil(16, 50, mat(COR.escuro), 'z', 1160, 0, 885, cen); din.luzMaq = new THREE.MeshStandardMaterial({ color: 0xf2b600, emissive: 0xf2b600, emissiveIntensity: 0, transparent: true, opacity: 0.9 }); cil(30, 60, din.luzMaq, 'z', 1160, 0, 940, cen);
      for (const [nome, ps, y] of [['ENTRADA', RACK_IN, -430], ['SAÍDA', RACK_OUT, 430]]) { mesa(cen, 480, y, 300, 180, 0); ps.forEach((n) => { for (const [dx, dy, lx, ly] of [[0, -35, 76, 6], [0, 35, 76, 6], [-35, 0, 6, 76], [35, 0, 6, 76]]) cx(lx, ly, 10, mat(COR.grafite), n[0] + dx, n[1] + dy, 5, cen); }); const t = texto(nome, 150, 34, { cor: '#fff', fundo: nome === 'ENTRADA' ? '#2d6fb7' : '#2fa84a', fonte: 'bold 70px Arial', lp: 440, ap: 100 }); t.rotation.set(Math.PI / 2, -Math.PI / 2, 0); t.position.set(329, y, -22); cen.add(t); }
      din.rMaq = rotulo('<b>Máquina</b><span>porta fechada</span>'); din.rMaq.position.set(900, 0, 960); cen.add(din.rMaq);
    }
    for (const m of Object.values(pecas)) mundo.remove(m); for (const k in pecas) delete pecas[k];
    vista(id === 'treinamento' ? 'geral' : 'geral', true);
  }

  // ---------------------------------------------------------------- peças, pontos ensinados, rastro
  const pecas = {};
  function peca(p) {
    const g = new THREE.Group(); g.matrixAutoUpdate = false;
    if (p.t === 'cx') { const geo = new THREE.BoxGeometry(p.d[0], p.d[2], p.d[1]); geo.rotateX(Math.PI / 2); g.add(som(new THREE.Mesh(geo, materiaisCaixa()))); }
    else if (p.t === 'caixa') { cx(p.d[0], p.d[1], p.d[2], mat(COR.papelao, { roughness: 0.9 }), 0, 0, 0, g); cx(p.d[0] + 0.6, 14, p.d[2] + 0.6, mat(0xb07f3c, { roughness: 0.7 }), 0, 0, 0, g); }
    else { g.userData.corpo = cx(p.d[0], p.d[1], p.d[2], new THREE.MeshStandardMaterial({ color: 0x3f83c8, roughness: 0.5, metalness: 0.2 }), 0, 0, 0, g); g.userData.furo = cil(13, 1.2, mat(0x23272a), 'z', 0, 0, p.d[2] / 2 + 0.4, g); g.userData.furo.visible = false; }
    mundo.add(g); return g;
  }
  const gPontos = grupo(mundo), linhaPts = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COR.laranja, transparent: true, opacity: 0.7 })); mundo.add(linhaPts);
  function pontos(lista) {
    gPontos.traverse((o) => { if (o.userData.div) o.userData.div.remove(); }); gPontos.clear();
    for (const p of lista) { const e = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: COR.laranja, toneMapped: false })); e.position.set(...p.w); gPontos.add(e); const r = rotulo(p.n, 'ponto'); r.position.set(0, 0, 16); e.add(r); }
    linhaPts.geometry.setFromPoints(lista.map((p) => new THREE.Vector3(...p.w)));
  }
  const MAXR = 4000, bufR = new Float32Array(MAXR * 3), geoR = new THREE.BufferGeometry(); geoR.setAttribute('position', new THREE.BufferAttribute(bufR, 3)); let nR = 0, ultR = null;
  const linhaR = new THREE.Line(geoR, new THREE.LineBasicMaterial({ color: 0x1565c0 })); linhaR.frustumCulled = false; linhaR.visible = false; mundo.add(linhaR);
  const rTcp = rotulo('<b>TCP</b>'); flange.add(rTcp);

  // ---------------------------------------------------------------- câmera e vistas
  const VISTAS = { geral: { pos: [-2500, -3300, 1700], alvo: [450, 100, 150] }, robo: { pos: [1550, -1550, 900], alvo: [240, 0, 430] }, cima: { pos: [450, -40, 3600], alvo: [450, 0, 0] }, painel: { pos: [-3300, -500, 1600], alvo: [-1380, 760, 900] } };
  const PROC = { treinamento: { pos: [1400, -1050, 800], alvo: [600, 0, 60] }, pickplace: { pos: [1700, -420, 1350], alvo: [500, 20, 0] }, paletizacao: { pos: [1700, 250, 1250], alvo: [500, 40, -80] }, caixas: { pos: [1680, -1500, 1650], alvo: [420, 0, -150] }, maquina: { pos: [-700, -1650, 1500], alvo: [640, 0, 220] } };
  let anim = null, tQuadro = 0;
  function vista(nome, ja) {
    let v = VISTAS[nome]; if (nome === 'processo') v = PROC[cenId] || VISTAS.geral;
    if (nome === 'ferramenta') { const p = new THREE.Vector3(); flange.getWorldPosition(p); const a = [p.x * 1000, -p.z * 1000, p.y * 1000 + PISO]; v = { pos: [a[0] + 420, a[1] - 520, a[2] + 260], alvo: [a[0], a[1], a[2] - 80] }; }
    if (!v) return; const pos = paraThree(v.pos), alvo = paraThree(v.alvo);
    if (ja) { camera.position.copy(pos); ctl.target.copy(alvo); anim = null; } else anim = { de: camera.position.clone(), para: pos, alvoDe: ctl.target.clone(), alvoPara: alvo, t: 0 };
  }
  function redimensionar() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h); rot2d.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(redimensionar).observe(host); redimensionar();

  // clique nos elementos da célula (porta, emergência, reset, partida)
  const raio = new THREE.Raycaster(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (vr || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const r = renderer.domElement.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const h = raio.intersectObjects(clicaveis.concat(din.clic || []), false)[0]; if (h && h.object.userData.acao) api.acao(h.object.userData.acao);
  });
  // passar o mouse: mostra o que é clicável na célula
  const DICAS = { porta: 'Porta da célula: clique para abrir ou fechar', emergCel: 'Emergência da célula: clique para apertar ou destravar', protOk: 'RESET PROTEÇÃO: confirma a porta fechada', partida: 'PARTIDA: pulso em $IN[11]', trocarPalete: 'Clique para trocar o palete: o transportador leva o cheio para fora e traz um vazio (robô parado fora do posto)', invadir: 'Cortina de luz da saída de paletes: clique para simular uma pessoa cruzando o feixe' };
  const dica3d = document.createElement('div'); dica3d.className = 'dica3d'; dica3d.hidden = true; host.appendChild(dica3d); let tMov = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const agora = performance.now(); if (vr || agora - tMov < 70) return; tMov = agora; if (e.buttons) { dica3d.hidden = true; return; } const r = renderer.domElement.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const h = raio.intersectObjects(clicaveis.concat(din.clic || []), false)[0], a = h && h.object.userData.acao; renderer.domElement.style.cursor = a ? 'pointer' : '';
    if (a) { dica3d.textContent = DICAS[a] || ''; dica3d.style.left = (e.clientX - r.left + 14) + 'px'; dica3d.style.top = (e.clientY - r.top + 14) + 'px'; dica3d.hidden = false; } else dica3d.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { dica3d.hidden = true; });

  // ---------------------------------------------------------------- estado -> cena
  let esp = null, espVolta = null, parado = false;            // espelho do óculos (câmera do PC na cabeça de quem está de óculos) e laço parado (testes e fotos)
  let Rr = null, Ll = null, qVis = null, op = { pontos: true, rastro: false, eixos: true, rotulos: true, envelope: false }, portaVis = 0, rastroVer = -1, pisca = 0;
  const M4 = new THREE.Matrix4();
  function laco(t) { if (parado) return; requestAnimationFrame(laco); quadro(t); }
  function quadro(t) {
    if (Rr) {
      if (!qVis) qVis = Rr.q.slice(); for (let i = 0; i < 6; i++) qVis[i] += (Rr.q[i] - qVis[i]) * 0.55;
      J[0].rotation.z = -qVis[0] * D2R; J[1].rotation.y = qVis[1] * D2R; J[2].rotation.y = qVis[2] * D2R; J[3].rotation.x = -qVis[3] * D2R; J[4].rotation.y = qVis[4] * D2R; J[5].rotation.x = -qVis[5] * D2R;
      const c = Rr.cel; for (const d of dedos) d.d.position.y = d.s * c.garra / 2;
      if (din.texCorreia) din.texCorreia.offset.y = -(c.fase % 256) / 256;
      if (din.texRolo) din.texRolo.offset.x = (c.fase / 157) % 1;
      if (din.pal) { din.pal.position.y = 600 + c.palDy; din.texRoloPal.offset.x = (c.palDy / 239) % 1; din.rPalCx.position.y = 980 + c.palDy; }
      if (din.cort) { const k = c.cort, viol = k.i && !k.m; din.cort.feixe.opacity = viol ? (pisca ? 1 : 0.3) : k.m ? 0.12 : 0.7; din.cort.lamp.emissiveIntensity = k.m ? 2.6 : 0; k.ms.forEach((v, i) => { din.ledMSs[i].emissiveIntensity = v ? 2.2 : 0; });
        din.rCort.userData.div.lastChild.textContent = k.m ? 'muting: palete atravessando (lâmpada branca)' : viol ? 'INTERROMPIDA · proteção aberta' : !Rr.protOk ? 'livre · falta o RESET PROTEÇÃO' : 'ativa · protege a passagem'; din.rCort.userData.div.classList.toggle('on', !viol && Rr.protOk); }
      if (cenId === 'caixas') { ledVac.emissiveIntensity = c.vacOk ? 2.2 : 0; rVac.userData.div.classList.toggle('on', c.vacOk); rVac.userData.div.lastChild.textContent = `${c.vac ? '−' + c.vac : 0} kPa${c.vacOk ? ' · caixa presa ($IN[13])' : Rr.OUT[8] ? ' · sem vedação' : ''}`; }
      if (din.porta) din.porta.position.y = 460 * c.porta; if (din.mord) for (const m of din.mord) m.position.y = m.userData.s * (51 - 14 * c.morsa);
      portaVis += ((Rr.porta ? 0 : 1) - portaVis) * 0.12; if (folhaPorta) folhaPorta.rotation.z = -portaVis * 1.75;
      pisca = (t / 400) % 2 < 1;
      // peças
      const vivos = {}; for (const p of c.pecas) { vivos[p.id] = 1; const m = pecas[p.id] || (pecas[p.id] = peca(p)); const r = p.R; M4.set(r[0], r[1], r[2], p.p[0], r[3], r[4], r[5], p.p[1], r[6], r[7], r[8], p.p[2], 0, 0, 0, 1); m.matrix.copy(M4); if (m.userData.corpo) { m.userData.corpo.material.color.set(p.u ? 0xc3cad0 : 0x3f83c8); m.userData.corpo.material.metalness = p.u ? 0.75 : 0.2; m.userData.furo.visible = !!p.u; } }
      for (const k in pecas) if (!vivos[k]) { mundo.remove(pecas[k]); delete pecas[k]; }
      // luzes do painel e rótulos
      const falha = Rr.emerg || Rr.emergCel || Rr.col;
      luzes.cVerm.emissiveIntensity = falha ? 1.6 : 0; luzes.cAmar.emissiveIntensity = Rr.OUT[7] ? 1.6 : 0; luzes.cVerde.emissiveIntensity = Rr.OUT[6] ? 1.6 : 0;
      luzes.aut.material.emissiveIntensity = Rr.modo === 'AUT' || Rr.modo === 'EXT' ? 1.2 : 0; luzes.prot.material.emissiveIntensity = Rr.porta && Rr.protOk ? 1.0 : 0; luzes.falha.material.emissiveIntensity = falha ? 1.4 : 0;
      luzes.reset.material.emissiveIntensity = Rr.porta && !Rr.protOk && pisca ? 1.4 : 0; luzes.cog.position.x = Rr.emergCel ? -158 : -166;
      if (din.ledB1) { din.ledB1.emissiveIntensity = Rr.IN[0] ? 2 : 0; din.rB1.userData.div.classList.toggle('on', !!Rr.IN[0]); din.rM1.userData.div.classList.toggle('on', c.esteira); din.rM1.userData.div.lastChild.textContent = c.esteira ? 'esteira ligada' : 'esteira parada'; }
      if (din.luzMaq) { din.luzMaq.emissiveIntensity = c.emCiclo ? (pisca ? 2 : 0.3) : 0; din.luzMaq.color.set(c.concluido ? 0x1fb34a : 0xf2b600); din.luzMaq.emissive.set(c.concluido ? 0x1fb34a : 0xf2b600); if (c.concluido) din.luzMaq.emissiveIntensity = 1.5;
        din.rMaq.userData.div.lastChild.textContent = c.emCiclo ? `usinando · ${c.tCiclo.toFixed(1)} s` : c.concluido ? 'ciclo concluído ($IN[10])' : `porta ${c.porta > 0.99 ? 'aberta' : c.porta < 0.01 ? 'fechada' : 'movendo'} · morsa ${c.morsa > 0.99 ? 'fechada' : 'aberta'}`; din.rMaq.userData.div.classList.toggle('on', c.concluido); }
      if (Ll) {
        const tl = Ll.tools[Ll.toolAt], bs = Ll.bases[Ll.baseAt]; porFrame(triTcp, [tl.x, tl.y, tl.z], [tl.a, tl.b, tl.c]); rTcp.position.set(tl.x - 70, tl.y, tl.z - 30); rTcp.userData.div.firstChild.textContent = `TCP · Tool[${Ll.toolAt}] ${tl.nome}`;
        porFrame(triBase, [bs.x, bs.y, bs.z], [bs.a, bs.b, bs.c]); triBase.visible = op.eixos && Ll.baseAt > 0;
        if (din.rGab) din.rGab.userData.div.lastChild.textContent = `${Ll.av.nosNinhos || 0} / 4 ninhos`; if (din.rPal) din.rPal.userData.div.lastChild.textContent = `${Ll.av.noPalete || 0} / 12 caixas`;
        if (din.rPalCx) { din.rPalCx.userData.div.lastChild.textContent = c.palDy > 0 ? 'trocando o palete… ($IN[14] desligado)' : `${Ll.av.noPaleteCx || 0} / 12 caixas · paletes prontos: ${c.paletes}`; din.rPalCx.userData.div.classList.toggle('on', (Ll.av.noPaleteCx || 0) >= 12); }
      }
      // distância da ponta ao pino (ajuda na calibração)
      if (din.rPino) { const p = new THREE.Vector3(); triTcp.getWorldPosition(p); const w = [p.x * 1000, -p.z * 1000, p.y * 1000 + PISO], d = Math.hypot(w[0] - PINO[0], w[1] - PINO[1], w[2] - PINO[2]); din.rPino.userData.div.lastChild.textContent = d < 250 ? `TCP ativo → ponta: ${d.toFixed(1)} mm` : 'ponta em X 430 · Y 330 · Z 120'; din.rPino.userData.div.classList.toggle('on', d < 1.5); }
      // rastro do TCP
      if (op.rastro) { const p = new THREE.Vector3(); triTcp.getWorldPosition(p); const w = [p.x * 1000, -p.z * 1000, p.y * 1000 + PISO]; if (!ultR || Math.hypot(w[0] - ultR[0], w[1] - ultR[1], w[2] - ultR[2]) > 3) { if (nR >= MAXR) { bufR.copyWithin(0, 3); nR--; } bufR.set(w, nR * 3); nR++; ultR = w; geoR.attributes.position.needsUpdate = true; geoR.setDrawRange(0, nR); } }
    }
    // o gradil fica sempre visível, de qualquer ângulo (a tela é vazada: dá para ver a célula através dela)
    const dtq = Math.max(0, Math.min(0.1, (t - tQuadro) / 1000 || 0.016)); tQuadro = t;
    if (vr) { vr.quadro(dtq, t); return; }                  // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (anim) { anim.t = Math.min(1, anim.t + dtq * 1.5); const k = 1 - Math.pow(1 - anim.t, 3); camera.position.lerpVectors(anim.de, anim.para, k); ctl.target.lerpVectors(anim.alvoDe, anim.alvoPara, k); if (anim.t >= 1) anim = null; }
    // espelho do óculos: a câmera do PC persegue a cabeça com suavidade (as poses chegam 15 vezes por segundo e o desenho é a 60)
    if (esp) { anim = null; const k = Math.min(1, 14 * dtq); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } } else ctl.update();
    renderer.render(cena, camera); rot2d.render(cena, camera);
  }
  requestAnimationFrame(laco);
  function aplicaOp() { gPontos.visible = linhaPts.visible = op.pontos; linhaR.visible = op.rastro; triTcp.visible = triWorld.visible = op.eixos; envelope.visible = alcancePiso.visible = op.envelope; rot2d.domElement.style.display = op.rotulos && !vr ? '' : 'none'; if (!op.rastro) { nR = 0; ultR = null; geoR.setDrawRange(0, 0); } }
  aplicaOp(); vista('geral', true);

  return {
    rapido(r) { Rr = r; if (r.cel.id !== cenId) montar(r.cel.id); if (cenId === 'treinamento' && r.cel.rastroVer !== rastroVer) { rastroVer = r.cel.rastroVer; fetch('api/rastro').then((x) => x.json()).then((d) => desenhaPlaca(d.pts)).catch(() => {}); } },
    lento(l) { const antes = Ll; Ll = l; if (!antes || JSON.stringify(antes.pontos) !== JSON.stringify(l.pontos)) pontos(l.pontos); },
    vista, olhar(pos, alvo) { camera.position.copy(paraThree(pos)); ctl.target.copy(paraThree(alvo)); anim = null; }, opcao(k, v) { op[k] = v; aplicaOp(); }, canvas: renderer.domElement,
    // ---- realidade virtual (vr.js) e espelho do óculos (tela-vr.js)
    pronto: () => modeloOk && cenId !== null,              // robô em CAD carregado e célula montada
    geo: () => ({ cenario: cenId, cerca: { x0: CERCA.x0, x1: CERCA.x1, y0: CERCA.y0, y1: CERCA.y1 }, alcance: { c: [25, 0, 400], r: 1101 } }),   // mm, sistema WORLD do robô
    tres: { THREE, cena, renderer, mundo, paraThree, deThree },   // o vr.js cria câmeras, painel e etiquetas com o MESMO three.js da cena
    tcp() { const v = new THREE.Vector3(); triTcp.getWorldPosition(v); return v; },   // TCP da ferramenta ativa, em metros da cena
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    // espelho: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: ctl.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; ctl.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      ctl.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    // só para teste e foto: parar o laço e avançar quadros com o relógio na mão
    parar(on) { const era = parado; parado = !!on; if (era && !parado) requestAnimationFrame(laco); },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) quadro((tQuadro || performance.now()) + ms); },
  };
}
