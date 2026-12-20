/**
 * Cena 3D do simulador: robô SCARA Omron i4L (proporções do manual I658 e do datasheet) dentro de uma célula
 * de pick-and-place. Tudo é modelado em milímetros, no sistema World do robô (X para a frente, Z para cima);
 * um grupo-raiz converte para o three.js. Exporta criarCena(), usada pela tela do PC e pela página do óculos (public/js/vr.js).
 * opts.vr = { leve, pixelRatio, quadro(dt em s, t em ms) }: realidade virtual. A cena continua animando tudo; o desenho final é do vr.js.
 */
import { montaExtras } from './cena-extras.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';

const H_MESA = 850;                       // altura da mesa da célula (mm do piso)
export const MODELOS = {
  'i4-350L': { L1: 175, L2: 175, curso: 180, zTopo: 232.5, alt: 590, voo: 656, lim: [136, 136], rmin: 137 },
  'i4-450L': { L1: 275, L2: 175, curso: 180, zTopo: 242.5, alt: 600, voo: 642, lim: [136, 148], rmin: 156.5 },
  'i4-550L': { L1: 275, L2: 275, curso: 180, zTopo: 242.5, alt: 600, voo: 642, lim: [136, 148], rmin: 150 },
  'i4-550L-350Z': { L1: 275, L2: 275, curso: 350, zTopo: 242.5, alt: 770, voo: 642, lim: [136, 148], rmin: 150 },
};
const G = { ent: { x0: -470, x1: 196, y: -230, larg: 96, z: 50 }, sai: { x0: 232, x1: 720, y: 0, larg: 236, z: 50, pistas: [-70, 0, 70] }, desc: { x: 40, y: 250, lado: 120, alt: 70 }, peca: { lado: 40, alt: 20 } };
const D = Math.PI / 180;

const M = (cor, metal = 0, rug = 0.6, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, metalness: metal, roughness: rug }, o));
const MAT = {
  prata: M(0xc4c8cd, 0.42, 0.42), prataClara: M(0xdcdfe2, 0.4, 0.4), preto: M(0x18191c, 0.25, 0.5), pretoFosco: M(0x101113, 0.05, 0.85), aco: M(0xdfe3e8, 1, 0.2),
  alu: M(0xc3c7cc, 0.85, 0.42), perfil: M(0xcfd3d7, 0.8, 0.35), estrutura: M(0x2e3640, 0.3, 0.6), mesa: M(0x9aa0a6, 0.7, 0.5), borracha: M(0x1d2a22, 0, 0.95), correia: M(0x1f3d33, 0, 0.9),
  amarelo: M(0xf2c40f, 0.1, 0.55), vermelho: M(0xc8281e, 0.1, 0.45), verde: M(0x1c9a4b, 0.1, 0.45), azul: M(0x2463c7, 0.1, 0.45), cinza: M(0x8d9398, 0.3, 0.6), cinzaClaro: M(0xd9dcdf, 0.1, 0.7),
  piso: M(0x8f959b, 0, 0.92), plast: M(0x2f6fb5, 0, 0.5), peca: M(0xe8eaed, 0.05, 0.5), pecaTopo: M(0x2f7fe0, 0.1, 0.4), laranja: M(0xe67e22, 0, 0.6), cobre: M(0xb87333, 0.9, 0.35),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }),
};
Object.assign(MAT, { tuboAzul: M(0x1e63c4, 0, 0.45), cabo: M(0x2b2e33, 0, 0.7), caboCinza: M(0x8a9097, 0, 0.6), caboVerde: M(0x2c8a4a, 0, 0.6), canaleta: M(0xaeb3b8, 0, 0.75), zincado: M(0xc8ccd0, 0.85, 0.45), inox: M(0xe4e7ea, 0.8, 0.32) });
function caixa(w, d, h, m) { const g = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m); g.castShadow = g.receiveShadow = true; return g; }
function cil(r, h, m, seg = 32, r2) { const ge = new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg); ge.rotateX(Math.PI / 2); const g = new THREE.Mesh(ge, m); g.castShadow = g.receiveShadow = true; return g; }
function em(pai, o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); pai.add(o); return o; }
/** sólido extrudado de um contorno (visto de cima), com chanfro */
function prisma(forma, h, m, chanfro = 3) {
  const ge = new THREE.ExtrudeGeometry(forma, { depth: Math.max(0.1, h - 2 * chanfro), bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelOffset: -chanfro, bevelSegments: 4, curveSegments: 28 });
  ge.translate(0, 0, chanfro); const g = new THREE.Mesh(ge, m); g.castShadow = g.receiveShadow = true; return g;
}
function retArred(w, d, r) { const s = new THREE.Shape(), x = -w / 2, y = -d / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; }
/** contorno de elo: círculo r1 em (0,0) e círculo r2 em (L,0), ligados por tangentes */
function elo(L, r1, r2) { const s = new THREE.Shape(), a = Math.asin((r1 - r2) / L); s.absarc(0, 0, r1, Math.PI / 2 + a, 1.5 * Math.PI - a, false); s.absarc(L, 0, r2, -Math.PI / 2 - a, Math.PI / 2 + a, false); s.closePath(); return s; }
function textura(w, h, desenha) { const c = document.createElement('canvas'); c.width = w; c.height = h; desenha(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function placa(w, h, desenha, px = 4) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textura(Math.round(w * px), Math.round(h * px), desenha), roughness: 0.6, metalness: 0.1 })); m.receiveShadow = true; return m; }
function tubo(pts, r, m, seg = 40, rad = 8) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5); const g = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, rad, false), m); g.castShadow = true; return g; }
/** parafuso allen de cabeça cilíndrica, eixo em Z (cabeça para +Z) */
function allen(d, m) { const g = new THREE.Group(); em(g, cil(d * 0.8, d, m || MAT.pretoFosco, 14), 0, 0, d / 2); em(g, cil(d * 0.42, 1, MAT.aco, 6), 0, 0, d + 0.3); return g; }
function adesivo(w, h, tipo, txt) { return placa(w, h, (k, W, H) => { if (tipo === 'perigo') { k.fillStyle = '#f5c400'; k.fillRect(0, 0, W, H); k.fillStyle = '#111'; k.beginPath(); k.moveTo(W * 0.18, H * 0.82); k.lineTo(W * 0.5 > H ? H * 0.55 : W * 0.5, H * 0.14); k.lineTo((W * 0.5 > H ? H * 0.55 : W * 0.5) * 2 - W * 0.18, H * 0.82); k.closePath(); k.lineWidth = H * 0.06; k.stroke(); k.font = `bold ${H * 0.44}px Arial`; k.textAlign = 'center'; k.fillText('!', W * 0.5 > H ? H * 0.55 : W * 0.5, H * 0.76); k.font = `bold ${H * 0.2}px Arial`; k.textAlign = 'left'; (txt || '').split('|').forEach((l, i) => k.fillText(l, H * 1.15, H * (0.36 + i * 0.26))); } else { k.fillStyle = tipo === 'azul' ? '#1f5fb4' : '#f4f5f6'; k.fillRect(0, 0, W, H); k.fillStyle = tipo === 'azul' ? '#fff' : '#111'; let fs = H * 0.32; const ls = (txt || '').split('|'); k.font = `bold ${fs}px Arial`; while (fs > 6 && Math.max(...ls.map((l) => k.measureText(l).width)) > W * 0.92) { fs -= 1; k.font = `bold ${fs}px Arial`; } k.textAlign = 'center'; ls.forEach((l, i, a) => k.fillText(l, W / 2, H * (0.5 + 0.34 * (i - (a.length - 1) / 2)) + H * 0.1)); k.strokeStyle = '#555'; k.lineWidth = 2; k.strokeRect(1, 1, W - 2, H - 2); } }, 5); }
function rotulo(txt) { const d = document.createElement('div'); d.className = 'rot'; d.innerHTML = txt; const o = new CSS2DObject(d); o.el = d; return o; }

export function criarCena(el, opts = {}) {
  const vr = opts.vr || null;              // realidade virtual: a página do celular chamando (gancho, ver o cabeçalho)
  const largura = () => el.clientWidth || 800, altura = () => el.clientHeight || 600;
  const renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr && !!opts.captura });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(largura(), altura());
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  el.appendChild(renderer.domElement);
  const rot2d = new CSS2DRenderer(); rot2d.setSize(largura(), altura()); Object.assign(rot2d.domElement.style, { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }); if (vr) rot2d.domElement.style.display = 'none'; el.appendChild(rot2d.domElement);   // etiqueta HTML não aparece nos dois olhos
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc5cad0); scene.fog = new THREE.Fog(0xc5cad0, 9, 26);
  const camera = new THREE.PerspectiveCamera(42, largura() / altura(), 0.05, 60);
  const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 0.35; controls.maxDistance = 9; controls.enabled = !vr;   // no óculos quem manda na câmera é a cabeça
  // luz e ambiente (um "galpão" simples para os metais refletirem)
  {
    const amb = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1);
    const sala = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4c5157, side: THREE.BackSide })); sala.scale.set(12, 6, 12); sala.position.y = 2.5; amb.add(sala);
    for (const [x, z, c] of [[-3, -2, 0xffffff], [3, -2, 0xffffff], [0, 3, 0xdfe8f2], [-3, 3, 0xffffff], [3, 2, 0xfff4e0]]) { const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c })); l.scale.set(2.4, 0.05, 0.9); l.position.set(x, 5.2, z); amb.add(l); }
    const ch = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4a4e54 })); ch.scale.set(12, 0.1, 12); ch.position.y = -0.5; amb.add(ch);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(amb, 0.03).texture; pm.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5c6268, 0.5));
  const sol = new THREE.DirectionalLight(0xffffff, 1.7); sol.position.set(-2.4, 5.2, 3.2); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.2, near: 0.5, far: 12 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02; scene.add(sol);

  // grupo-raiz em mm, eixos do robô (Z para cima)
  const R = new THREE.Group(); R.rotation.x = -Math.PI / 2; R.scale.setScalar(0.001); R.position.y = H_MESA / 1000; scene.add(R);
  const clicaveis = [], rotulos = [];
  const acao = (o, a) => { o.traverse((x) => { x.userData.acao = a; }); clicaveis.push(o); return o; };
  const tag = (pai, txt, x, y, z) => { const r = rotulo(txt); em(pai, r, x, y, z); rotulos.push(r); return r; };

  // ------------------------------------------------------------------ galpão, piso e mesa
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000), MAT.piso); piso.receiveShadow = true; em(R, piso, 0, 0, -H_MESA);
  const faixa = (w, d, x, y) => em(R, new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0xe8b90c, roughness: 0.8 })), x, y, -H_MESA + 1);
  faixa(2500, 60, 60, -1000); faixa(2500, 60, 60, 1000); faixa(60, 2060, -1190, 0); faixa(60, 2060, 1310, 0);
  const paredeF = caixa(14000, 200, 5200, M(0xd6dadd, 0, 0.9)); em(R, paredeF, 0, 3300, 1750); const rodape = caixa(14000, 30, 1100, M(0x55708a, 0, 0.85)); em(R, rodape, 0, 3185, -300);
  for (const x of [-5200, -1700, 1800, 5300]) em(R, caixa(260, 260, 5200, M(0xbfc4c9, 0.2, 0.7)), x, 3080, 1750);
  // fechamento do galpão (laterais, frente com portão, cobertura com vigas, terças e luminárias): só aparece para quem está dentro,
  // de óculos ou no espelho do óculos. A câmera da tela do PC olha de fora e continua vendo a célula como antes.
  const predio = new THREE.Group(); predio.visible = false; R.add(predio);
  {
    const zP = -H_MESA, hP = 5200, zTopo = zP + hP, yF = -7000, yT = 3200, xL = 7000, compY = yT - yF, cy = (yF + yT) / 2;
    const parede = M(0xd6dadd, 0, 0.9), azul = M(0x55708a, 0, 0.85), coluna = M(0xbfc4c9, 0.2, 0.7), viga = M(0x5d6670, 0.5, 0.55), telha = M(0xd3d7db, 0.1, 0.75, { side: THREE.DoubleSide, emissive: 0x3a3e43 });
    const sem = (o) => { o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; }); return o; };
    const bloco = (w, d, h, m, x, y, z) => sem(em(predio, caixa(w, d, h, m), x, y, z));
    for (const sx of [-1, 1]) {                                                   // paredes laterais com rodapé azul e colunas
      bloco(200, compY, hP, parede, sx * (xL + 100), cy, zP + hP / 2); bloco(30, compY, 1100, azul, sx * (xL - 15), cy, zP + 550);
      for (let y = yF + 1700; y < yT - 500; y += 3400) bloco(260, 260, hP, coluna, sx * (xL - 130), y, zP + hP / 2);
    }
    bloco(2 * xL + 400, 200, hP, parede, 0, yF - 100, zP + hP / 2); bloco(2 * xL, 30, 1100, azul, 0, yF + 15, zP + 550);   // frente
    { // portão de enrolar (lâminas horizontais) e porta de pessoas
      const xPt = -3200, lPt = 4000, hPt = 4200; bloco(lPt + 300, 60, 300, M(0x3e4650, 0.5, 0.5), xPt, yF + 60, zP + hPt + 150);
      const porta = placa(lPt, hPt, (k, W, H) => { k.fillStyle = '#aeb5bc'; k.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 22) { k.fillStyle = '#8d959d'; k.fillRect(0, y, W, 3); k.fillStyle = '#c4cad0'; k.fillRect(0, y + 4, W, 2); } k.fillStyle = '#e8b90c'; k.fillRect(0, H - 40, W, 40); }, 0.25);
      porta.rotation.x = Math.PI / 2; em(predio, sem(porta), xPt, yF + 32, zP + hPt / 2);
      for (const sx of [-1, 1]) bloco(120, 120, hPt, M(0x3e4650, 0.5, 0.5), xPt + sx * (lPt / 2 + 60), yF + 60, zP + hPt / 2);
      const pp = placa(1000, 2150, (k, W, H) => { k.fillStyle = '#2f5d8a'; k.fillRect(0, 0, W, H); k.strokeStyle = '#1d3c5c'; k.lineWidth = 6; k.strokeRect(3, 3, W - 6, H - 6); k.fillStyle = '#c9ced3'; k.fillRect(W * 0.8, H * 0.47, W * 0.12, H * 0.03); k.fillStyle = '#1c9a4b'; k.fillRect(W * 0.2, H * 0.08, W * 0.6, H * 0.06); k.fillStyle = '#fff'; k.font = `bold ${H * 0.04}px Arial`; k.textAlign = 'center'; k.fillText('SAÍDA', W / 2, H * 0.125); }, 0.25);
      pp.rotation.x = Math.PI / 2; em(predio, sem(pp), 2500, yF + 4, zP + 1075);
    }
    for (const y of [yF, yT]) bloco(2 * xL, 200, 300, viga, 0, y + (y === yF ? 100 : -100), zTopo - 150);   // vigas de borda
    for (let x = -xL + 1750; x < xL; x += 3500) bloco(160, compY, 420, viga, x, cy, zTopo - 210);            // vigas da cobertura (de fundo a frente)
    for (let y = yF + 750; y < yT; y += 1500) bloco(2 * xL, 80, 120, viga, 0, y, zTopo + 60);                 // terças
    const cob = new THREE.Mesh(new THREE.PlaneGeometry(2 * xL + 400, compY + 400), telha); sem(cob); em(predio, cob, 0, cy, zTopo + 125);   // telhas
    for (const [x, y] of [[-1900, 900], [-1900, 2000], [-1700, 560], [-1000, 560]]) {      // tirantes que penduram a eletrocalha na cobertura
      sem(em(predio, cil(5, zTopo - 2600, MAT.zincado, 8), x, y, (zTopo + 2600) / 2)); bloco(160, 40, 8, MAT.zincado, x, y, 2596); }
    const lumMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.6 });
    for (const x of [-3500, 0, 3500]) for (const y of [-5200, -1800, 1600]) {        // luminárias industriais presas às vigas, com haste até a cobertura
      sem(em(predio, cil(10, 900, MAT.zincado, 8), x, y, zTopo - 450));
      sem(em(predio, cil(260, 240, M(0x6b737b, 0.6, 0.4), 32, 90), x, y, zTopo - 1020));
      sem(em(predio, cil(240, 4, lumMat, 32), x, y, zTopo - 1142));
      bloco(3500, 60, 60, viga, x, y, zTopo - 30);                                  // travessa que segura a haste
    }
  }
  // base soldada + tampo
  const bx = [-560, 640], by = [-520, 520], cx = (bx[0] + bx[1]) / 2, lx = bx[1] - bx[0], ly = by[1] - by[0];
  em(R, caixa(lx + 40, ly + 40, 25, MAT.mesa), cx, 0, -12.5);
  for (const x of bx) for (const y of by) { em(R, caixa(60, 60, H_MESA - 60, MAT.estrutura), x * 0.95 + cx * 0.05, y * 0.94, -H_MESA / 2 - 5); em(R, cil(38, 30, MAT.pretoFosco), x * 0.95 + cx * 0.05, y * 0.94, -H_MESA + 15); }
  for (const z of [-90, -640]) { em(R, caixa(lx - 20, 50, 60, MAT.estrutura), cx, by[0] * 0.94, z); em(R, caixa(lx - 20, 50, 60, MAT.estrutura), cx, by[1] * 0.94, z); em(R, caixa(50, ly - 60, 60, MAT.estrutura), bx[0] * 0.95 + cx * 0.05, 0, z); em(R, caixa(50, ly - 60, 60, MAT.estrutura), bx[1] * 0.95 + cx * 0.05, 0, z); }
  em(R, caixa(lx - 80, ly - 80, 6, M(0x3a424c, 0.3, 0.7)), cx, 0, -640);                    // prateleira de baixo
  const fonte = caixa(260, 180, 140, M(0xd0d3d6, 0.6, 0.5)); em(R, fonte, -330, 150, -565);
  // fechamento: perfis de alumínio 40x40 e policarbonato; os perfis ficam sempre visíveis
  const Zt = 1150, perf = (x, y, h, z0 = 0) => em(R, caixa(40, 40, h, MAT.perfil), x, y, z0 + h / 2);
  const cantos = [[bx[0], by[0]], [bx[1], by[0]], [bx[0], by[1]], [bx[1], by[1]]];
  cantos.forEach(([x, y]) => perf(x, y, Zt)); perf(cx - 60, by[0], Zt); perf(cx - 60, by[1], Zt);
  for (const y of by) em(R, caixa(lx + 40, 40, 40, MAT.perfil), cx, y, Zt - 20);
  for (const x of bx) em(R, caixa(40, ly - 40, 40, MAT.perfil), x, 0, Zt - 20);
  const carenagem = new THREE.Group(); R.add(carenagem);
  const vidro = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.vidro); m.rotation.x = Math.PI / 2; if (ry) m.rotation.y = ry; m.renderOrder = 5; em(carenagem, m, x, y, z); return m; };
  vidro(lx, Zt - 40, cx, by[1], Zt / 2);                                                    // fundo
  vidro(ly, Zt - 220, bx[0], 0, Zt / 2 + 90, Math.PI / 2); vidro(ly, Zt - 220, bx[1], 0, Zt / 2 + 90, Math.PI / 2);   // laterais (acima dos túneis)
  for (const [x, yc, larg] of [[bx[0], (by[1] + -170) / 2, by[1] + 170 - 20], [bx[0], (by[0] - 290) / 2, -290 - by[0] - 20], [bx[1], (by[1] + 130) / 2, by[1] - 130 - 20], [bx[1], (by[0] - 130) / 2, -130 - by[0] - 20]]) vidro(larg, 180, x, yc, 90, Math.PI / 2);
  vidro(lx / 2 - 60, Zt - 40, bx[1] - (lx / 2 - 60) / 2 - 20, by[0], Zt / 2);               // frente fixa (lado direito)
  const tetoV = new THREE.Mesh(new THREE.PlaneGeometry(lx, ly), MAT.vidro); em(carenagem, tetoV, cx, 0, Zt - 2);
  // porta (lado esquerdo da frente), com dobradiça no canto e chave de segurança SQ1
  const lPorta = cx - 60 - bx[0] - 40, porta = new THREE.Group(); em(R, porta, bx[0] + 20, by[0], 0);
  const quadro = (w, h) => { const g = new THREE.Group(); em(g, caixa(w, 30, 30, MAT.perfil), w / 2, 0, 20); em(g, caixa(w, 30, 30, MAT.perfil), w / 2, 0, h - 15); em(g, caixa(30, 30, h, MAT.perfil), 15, 0, h / 2 + 5); em(g, caixa(30, 30, h, MAT.perfil), w - 15, 0, h / 2 + 5); const v = new THREE.Mesh(new THREE.PlaneGeometry(w - 50, h - 50), MAT.vidro); v.rotation.x = Math.PI / 2; v.renderOrder = 5; em(g, v, w / 2, 0, h / 2 + 5); return g; };
  porta.add(quadro(lPorta, Zt - 60)); acao(porta, 'porta');
  const sq1 = em(R, caixa(46, 40, 90, MAT.amarelo), cx - 60, by[0] - 42, 600); em(R, caixa(30, 30, 30, MAT.vermelho), cx - 60, by[0] - 42, 660); tag(R, 'SQ1 <small>porta</small>', cx - 60, by[0] - 60, 720);
  void sq1;

  // ------------------------------------------------------------------ esteiras, descarte e caixa de produto
  function esteira(c, x0, x1, nome) {
    const g = new THREE.Group(), L = x1 - x0, xc = (x0 + x1) / 2;
    em(g, caixa(L, c.larg + 34, 34, MAT.alu), xc, c.y, c.z - 26);                                 // perfil lateral
    const bt = new THREE.MeshStandardMaterial({ color: 0x24483c, roughness: 0.9, map: textura(256, 64, (k, w, h) => { k.fillStyle = '#25493d'; k.fillRect(0, 0, w, h); k.fillStyle = '#1d3a31'; for (let i = 0; i < w; i += 16) k.fillRect(i, 0, 3, h); }) });
    bt.map.wrapS = THREE.RepeatWrapping; bt.map.repeat.set(L / 160, 1);
    const b = em(g, caixa(L - 10, c.larg, 6, bt), xc, c.y, c.z - 3); b.castShadow = false;
    for (const s of [-1, 1]) { em(g, caixa(L, 8, 22, MAT.alu), xc, c.y + s * (c.larg / 2 + 13), c.z + 2); }
    for (const x of [x0 + 8, x1 - 8]) em(g, cil(20, c.larg + 4, MAT.aco, 24), x, c.y, c.z - 22).rotation.x = Math.PI / 2;
    for (let x = x0 + 60; x < x1 - 30; x += Math.max(200, L / 3)) for (const s of [-1, 1]) if (x > bx[0] - 400) em(g, caixa(30, 30, c.z - 40 + (x < bx[0] || x > bx[1] ? H_MESA : 0), MAT.estrutura), x, c.y + s * (c.larg / 2 + 2), (c.z - 40) / 2 - (x < bx[0] || x > bx[1] ? H_MESA / 2 : 0));
    const mot = new THREE.Group(); em(mot, cil(34, 120, MAT.azul, 24), 0, 0, 0).rotation.x = Math.PI / 2; em(mot, caixa(70, 60, 70, MAT.cinza), 0, 80, 0); em(mot, caixa(40, 30, 30, MAT.pretoFosco), 0, -10, 42);
    g.userData = { correia: bt, motor: mot, nome }; R.add(g); return g;
  }
  const estE = esteira(G.ent, -1150, G.ent.x1, 'M1'); em(estE, estE.userData.motor, -1050, G.ent.y + G.ent.larg / 2 + 80, G.ent.z - 30);
  const estS = esteira(G.sai, G.sai.x0, 900, 'M2'); em(estS, estS.userData.motor, 800, G.sai.y - G.sai.larg / 2 - 80, G.sai.z - 30);
  const rM1 = tag(R, 'M1', -1050, G.ent.y + 150, 120), rM2 = tag(R, 'M2', 800, -G.sai.larg / 2 - 90, 120);
  for (const y of [-35, 35]) em(R, caixa(G.sai.x1 + 130 - G.sai.x0, 3, 8, MAT.cinzaClaro), (G.sai.x0 + 900) / 2 - 20, y, G.sai.z + 4);   // divisórias das 3 pistas
  // batente e sensor B1 no ponto de pega
  em(R, caixa(10, G.ent.larg + 30, 34, MAT.aco), G.ent.x1 - 22, G.ent.y, G.ent.z + 17);
  const sensor = (x, y, z, ry) => { const g = new THREE.Group(); em(g, caixa(18, 34, 44, MAT.laranja), 0, 0, 0); em(g, cil(7, 6, MAT.pretoFosco, 16), 0, ry > 0 ? 19 : -19, 6).rotation.x = Math.PI / 2; const led = em(g, cil(4, 3, new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0x000000 }), 12), 0, 0, 24); g.userData.led = led; em(R, g, x, y, z); em(R, caixa(8, 8, z, MAT.cinza), x, y + (ry > 0 ? -18 : 18), z / 2 - 10); return g; };
  const sB1 = sensor(150, G.ent.y - G.ent.larg / 2 - 34, G.ent.z + 14, 1), sB2 = sensor(290, G.sai.larg / 2 + 34, G.sai.z + 14, -1), sB3 = sensor(690, G.sai.larg / 2 + 34, G.sai.z + 14, -1);
  em(R, caixa(14, 30, 40, MAT.cinzaClaro), 290, -G.sai.larg / 2 - 30, G.sai.z + 14); em(R, caixa(14, 30, 40, MAT.cinzaClaro), 690, -G.sai.larg / 2 - 30, G.sai.z + 14);   // espelhos
  const rB = [tag(R, 'B1', 150, G.ent.y - 110, 130), tag(R, 'B2', 290, G.sai.larg / 2 + 60, 130), tag(R, 'B3', 690, G.sai.larg / 2 + 60, 130)];
  // túneis de proteção onde as esteiras atravessam o fechamento
  const tunel = (x, c, comp) => { const g = new THREE.Group(), w = c.larg + 70; em(g, caixa(comp, w, 4, MAT.amarelo), 0, 0, 170); for (const s of [-1, 1]) em(g, caixa(comp, 4, 170 - c.z + 30, MAT.amarelo), 0, s * w / 2, (170 + c.z - 30) / 2); em(R, g, x, c.y, 0); };
  tunel(bx[0] - 60, G.ent, 260); tunel(bx[1] + 40, G.sai, 240);
  // caixa de descarte
  { const d = G.desc, g = new THREE.Group(), e = 5; for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) em(g, caixa(sx ? e : d.lado, sx ? d.lado : e, d.alt, MAT.vermelho), sx * (d.lado / 2 - e / 2), sy * (d.lado / 2 - e / 2), d.alt / 2); em(g, caixa(d.lado, d.lado, 3, MAT.vermelho), 0, 0, 1.5); em(R, g, d.x, d.y, 0); tag(R, 'Descarte', d.x, d.y, d.alt + 50); }
  // caixa plástica de produto no fim da esteira de saída (3 divisões)
  { const g = new THREE.Group(), w = 300, l = 300, h = 160; for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) em(g, caixa(sx ? 6 : l, sx ? w : 6, h, MAT.plast), sx * (l / 2 - 3), sy * (w / 2 - 3), h / 2); em(g, caixa(l, w, 6, MAT.plast), 0, 0, 3); for (const y of [-50, 50]) em(g, caixa(l - 10, 4, h - 20, MAT.plast), 0, y, h / 2); em(R, g, 1070, 0, -150); em(R, caixa(360, 360, H_MESA - 160, MAT.estrutura), 1070, 0, -150 - (H_MESA - 160) / 2 - 2); em(R, caixa(90, G.sai.larg, 4, MAT.alu), 930, 0, 10).rotation.y = 0.5; }
  const montes = [0, 1, 2].map((i) => { const m = caixa(120, 70, 6, MAT.peca); m.visible = false; em(R, m, 1070, G.sai.pistas[i] * 1.25, -140); return m; });

  // ------------------------------------------------------------------ painéis (altura do operador) e quadro elétrico
  const xP = bx[1] + 250;
  const poste = em(R, caixa(60, 60, 1650, MAT.estrutura), xP, by[0] - 10, -H_MESA + 825); void poste;
  em(R, caixa(200, 200, 12, MAT.estrutura), xP, by[0] - 10, -H_MESA + 6);
  // painel do CLP: caixa 380 x 480 com botoeiras de 22 mm (centros entre 1,10 e 1,45 m do piso)
  const pc = new THREE.Group(); em(R, pc, xP, by[0] - 44, 500);
  em(pc, caixa(380, 150, 480, MAT.cinzaClaro), 0, -75, 0);
  const frente = placa(360, 460, (k, w, h) => { k.fillStyle = '#d9dcdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#20242a'; k.font = `bold ${w * 0.05}px Arial`; k.textAlign = 'center'; k.fillText('CÉLULA ROBÔ SCARA', w / 2, h * 0.075);
    k.font = `${w * 0.036}px Arial`; [['PARTIDA', 0.2, 0.47], ['PARADA', 0.5, 0.47], ['RESET', 0.8, 0.47], ['PRODUTO', 0.27, 0.74], ['EMERGÊNCIA', 0.72, 0.965]].forEach(([t, x, y]) => k.fillText(t, w * x, h * y)); k.fillText('1   2   3', w * 0.27, h * 0.985); k.strokeStyle = '#7b838c'; k.lineWidth = 2; k.strokeRect(6, 6, w - 12, h - 12); });
  frente.rotation.x = Math.PI / 2; em(pc, frente, 0, -151, 0);
  const botao = (cor, x, z, nome) => { const g = new THREE.Group(); em(g, cil(17, 6, MAT.aco, 24), 0, 0, 0).rotation.x = Math.PI / 2; const c = em(g, cil(12.5, 12, cor, 24), 0, -8, 0); c.rotation.x = Math.PI / 2; g.userData.cap = c; em(pc, g, x, -153, z); acao(g, nome); return g; };
  const bS1 = botao(MAT.verde, -108, 50, 's1'), bS2 = botao(MAT.vermelho, 0, 50, 's2'), bS3 = botao(MAT.azul, 108, 50, 's3');
  const sel = new THREE.Group(); em(sel, cil(17, 6, MAT.aco, 24), 0, 0, 0).rotation.x = Math.PI / 2; const manip = new THREE.Group(); em(manip, cil(11, 14, MAT.pretoFosco, 20), 0, -9, 0).rotation.x = Math.PI / 2; em(manip, caixa(6, 16, 26, MAT.pretoFosco), 0, -12, 4); sel.add(manip); em(pc, sel, -83, -153, -75); acao(sel, 'sel');
  const cog = new THREE.Group(); em(cog, cil(45, 3, MAT.amarelo, 32), 0, 0, 0).rotation.x = Math.PI / 2; em(cog, cil(15, 18, MAT.aco, 20), 0, -10, 0).rotation.x = Math.PI / 2; const cogCab = em(cog, cil(20, 16, MAT.vermelho, 28), 0, -26, 0); cogCab.rotation.x = Math.PI / 2; em(pc, cog, 80, -153, -140); acao(cog, 's0');
  const lamp = (cor, x) => { const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0, roughness: 0.3 }); const g = em(pc, cil(12, 10, m, 20), x, -155, 150); g.rotation.x = Math.PI / 2; em(pc, cil(15, 4, MAT.aco, 20), x, -152, 150).rotation.x = Math.PI / 2; return m; };
  const lH = [lamp(0x30d060, -108), lamp(0xf0b020, 0), lamp(0xe03020, 108)];
  // Front Panel do robô (152 x 89 mm), ao lado do painel do CLP
  const fp = new THREE.Group(); em(R, fp, xP + 300, by[0] - 44, 520);
  em(fp, caixa(180, 60, 110, MAT.cinzaClaro), 0, -30, 0);
  const fpPlaca = placa(152, 89, (k, w, h) => { k.fillStyle = '#4a4f55'; k.fillRect(0, 0, w, h); k.fillStyle = '#e8eaed'; k.font = `bold ${h * 0.085}px Arial`; k.textAlign = 'center'; k.fillText('MANUAL  AUTO', w * 0.2, h * 0.2); k.fillText('HIGH POWER', w * 0.5, h * 0.9); k.fillText('E-STOP', w * 0.8, h * 0.16); k.fillText('24V', w * 0.5, h * 0.2); }, 8);
  fpPlaca.rotation.x = Math.PI / 2; em(fp, fpPlaca, 0, -61, 0);
  const chave = new THREE.Group(); em(chave, cil(11, 8, MAT.aco, 20), 0, -4, 0).rotation.x = Math.PI / 2; em(chave, caixa(4, 14, 20, MAT.pretoFosco), 0, -10, 2); em(fp, chave, -46, -61, -6); acao(chave, 'fpModo');
  const mHP = new THREE.MeshStandardMaterial({ color: 0xf5c66a, emissive: 0xffa010, emissiveIntensity: 0, roughness: 0.35 }); const bHP = em(fp, caixa(22, 10, 22, mHP), 0, -64, -6); acao(bHP, 'fpHP');
  const mCtl = new THREE.MeshStandardMaterial({ color: 0x1a5a2a, emissive: 0x30ff60, emissiveIntensity: 0 }); em(fp, cil(3, 3, mCtl, 12), 0, -62, 22).rotation.x = Math.PI / 2;
  const fpCog = new THREE.Group(); em(fpCog, cil(13, 14, MAT.aco, 20), 0, -8, 0).rotation.x = Math.PI / 2; const fpCab = em(fpCog, cil(19, 14, MAT.vermelho, 28), 0, -22, 0); fpCab.rotation.x = Math.PI / 2; em(fp, fpCog, 46, -61, -4); acao(fpCog, 'fpEstop');
  tag(R, 'Front Panel', xP + 300, by[0] - 110, 610);
  em(R, caixa(240, 30, 30, MAT.estrutura), xP + 160, by[0] - 20, 470);
  // coluna luminosa no topo do fechamento
  const col = new THREE.Group(); em(R, col, bx[1], by[0], Zt); em(col, cil(10, 120, MAT.aco, 12), 0, 0, 60);
  const lCol = [0xe03020, 0xf0b020, 0x30d060].map((c, i) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 }); em(col, cil(28, 50, m, 24), 0, 0, 240 - i * 52); return m; }); em(col, cil(29, 8, MAT.pretoFosco, 24), 0, 0, 270);
  // quadro elétrico ao fundo, com eletrocalha até a célula
  { const q = new THREE.Group(); em(q, caixa(800, 400, 2000, M(0xd6d9dc, 0.3, 0.6)), 0, 0, 1000); em(q, caixa(760, 6, 1900, M(0xe2e5e8, 0.3, 0.55)), 0, -203, 1010); em(q, caixa(800, 400, 100, MAT.estrutura), 0, 0, 50); em(q, caixa(30, 30, 130, MAT.pretoFosco), 330, -215, 1050); em(q, cil(34, 20, MAT.amarelo, 20), 250, -212, 1500).rotation.x = Math.PI / 2; em(q, caixa(26, 24, 60, MAT.vermelho), 250, -226, 1500); em(R, q, -1900, 2700, -H_MESA); em(R, caixa(100, 60, 2300, MAT.alu), -1900, 2400, -H_MESA + 2300 - 0).rotation.x = 0; em(R, caixa(100, 1900, 60, MAT.alu), -1900, 1480, -H_MESA + 2300 + 1130 - 1130 + 1120); em(R, caixa(1500, 100, 60, MAT.alu), -1200, 560, -H_MESA + 2300 + 1120 - 1130 + 1130 - 10); em(R, caixa(60, 60, 1405, MAT.alu), -500, 560, Zt + 702); }   // a descida vai até o perfil de cima do fechamento

  // ------------------------------------------------------------------ detalhes do processo
  // guias laterais afuniladas e batente regulável no ponto de pega
  for (const sy of [-1, 1]) { const gz = em(R, caixa(170, 3, 14, MAT.inox), 100, G.ent.y + sy * 23, G.ent.z + 9); void gz; const f = em(R, caixa(90, 3, 14, MAT.inox), -26, G.ent.y + sy * 33, G.ent.z + 9); f.rotation.z = -sy * 0.22; for (const x of [-40, 60, 160]) { em(R, caixa(8, 22, 5, MAT.zincado), x, G.ent.y + sy * 36, G.ent.z + 18); em(R, caixa(8, 5, 24, MAT.zincado), x, G.ent.y + sy * 46, G.ent.z + 8); } }
  em(R, caixa(26, 30, 6, MAT.zincado), G.ent.x1 - 6, G.ent.y, G.ent.z + 37); for (const sy of [-1, 1]) em(R, allen(4, MAT.pretoFosco), G.ent.x1 - 22, G.ent.y + sy * 50, G.ent.z + 34);
  // canaletas de cabos na mesa, com os cabos dos sensores (M12) entrando nelas
  const canaleta = (x, y, w, d) => { em(R, caixa(w, d, 40, MAT.canaleta), x, y, 20); em(R, caixa(w + 2, d + 2, 3, M(0x9ba0a6, 0, 0.7)), x, y, 41.5); for (let i = -Math.max(w, d) / 2 + 14; i < Math.max(w, d) / 2 - 8; i += 16) em(R, caixa(w > d ? 5 : w + 0.6, w > d ? d + 0.6 : 5, 22, M(0x7c8288, 0, 0.8)), w > d ? x + i : x, w > d ? y : y + i, 24); };
  canaleta(cx - 20, by[1] - 70, lx - 220, 40); canaleta(bx[0] + 70, 150, 40, 560); canaleta(bx[1] - 70, 250, 40, 380);
  const caboSensor = (sn, ate) => { const p = sn.position; R.add(tubo([[p.x, p.y, p.z - 22], [p.x, p.y, 6], [(p.x + ate[0]) / 2, (p.y + ate[1]) / 2, 5], [ate[0], ate[1], 6], [ate[0], ate[1], 30]], 2.2, MAT.cabo, 30, 6)); em(R, cil(4.5, 12, MAT.pretoFosco, 10), p.x, p.y, p.z - 26); };
  caboSensor(sB1, [bx[0] + 70, -110]); caboSensor(sB2, [bx[1] - 70, 180]); caboSensor(sB3, [bx[1] - 70, 200]);
  // unidade de preparação de ar (filtro-regulador com manômetro) e válvula do vácuo, com a mangueira até a base do robô
  { const u = new THREE.Group(); em(u, caixa(10, 120, 150, MAT.zincado), 0, 0, 75); em(u, caixa(44, 44, 46, M(0x3a3f45, 0.2, 0.6)), 26, -28, 112); em(u, cil(19, 56, new THREE.MeshPhysicalMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.45, roughness: 0.1 }), 20), 26, -28, 58); em(u, cil(20, 8, MAT.pretoFosco, 20), 26, -28, 28); em(u, cil(13, 14, MAT.amarelo, 16), 26, -28, 142);
    const man = em(u, cil(17, 10, MAT.pretoFosco, 24), 52, -28, 112); man.rotation.y = Math.PI / 2; const vis = placa(30, 30, (k, w, h) => { k.fillStyle = '#fff'; k.beginPath(); k.arc(w / 2, h / 2, w / 2, 0, 7); k.fill(); k.strokeStyle = '#111'; k.lineWidth = 2; for (let a = 0.75 * Math.PI; a <= 2.26 * Math.PI; a += 0.25) { k.beginPath(); k.moveTo(w / 2 + Math.cos(a) * w * 0.36, h / 2 + Math.sin(a) * w * 0.36); k.lineTo(w / 2 + Math.cos(a) * w * 0.45, h / 2 + Math.sin(a) * w * 0.45); k.stroke(); } k.strokeStyle = '#d0201a'; k.lineWidth = 3; k.beginPath(); k.moveTo(w / 2, h / 2); k.lineTo(w * 0.72, h * 0.3); k.stroke(); k.fillStyle = '#111'; k.font = `bold ${h * 0.14}px Arial`; k.textAlign = 'center'; k.fillText('bar', w / 2, h * 0.8); }, 6); vis.rotation.y = Math.PI / 2; em(u, vis, 57.3, -28, 112);
    em(u, caixa(46, 30, 36, M(0x2c5fa8, 0.2, 0.45)), 28, 30, 110); em(u, caixa(22, 26, 22, MAT.pretoFosco), 28, 30, 140); em(u, cil(4, 8, MAT.zincado, 10), 28, 48, 100).rotation.x = Math.PI / 2;
    em(R, u, bx[0] + 26, 330, 0); tag(R, 'Ar <small>0,55 MPa máx.</small>', bx[0] + 60, 330, 190);
    R.add(tubo([[bx[0] + 54, 302, 30], [bx[0] + 54, 302, 8], [bx[0] + 120, 240, 6], [-300, 80, 6], [-262, 4, 6], [-250, 2, -10]], 3, MAT.tuboAzul, 40, 6)); R.add(tubo([[bx[0] + 54, 378, 100], [bx[0] + 54, 420, 100], [bx[0] + 40, 470, 60], [bx[0] + 40, 500, -40]], 4, MAT.tuboAzul, 20, 6)); }
  // fontes em trilho DIN na prateleira de baixo: 1 de 24 VCC, 2 de 48 VCC e a unidade de redundância (kits do manual 1-6-9)
  { const q = new THREE.Group(); em(q, caixa(420, 8, 200, MAT.zincado), 0, 0, 100); em(q, caixa(400, 10, 35, MAT.inox), 0, -8, 110);
    const fonteDin = (x, w, t) => { em(q, caixa(w, 110, 124, M(0xe1e4e7, 0.1, 0.6)), x, -66, 110); const f = placa(w - 6, 110, (k, W, H) => { k.fillStyle = '#eef0f2'; k.fillRect(0, 0, W, H); k.fillStyle = '#222'; k.font = `bold ${W * 0.16}px Arial`; k.textAlign = 'center'; t.split('|').forEach((l, i) => k.fillText(l, W / 2, H * (0.3 + i * 0.13))); k.fillStyle = '#35d66b'; k.beginPath(); k.arc(W * 0.75, H * 0.12, W * 0.05, 0, 7); k.fill(); k.fillStyle = '#444'; for (let i = 0; i < 4; i++) k.fillRect(W * (0.14 + i * 0.2), H * 0.86, W * 0.12, H * 0.08); }, 4); f.rotation.x = Math.PI / 2; em(q, f, x, -121.5, 110); };
    fonteDin(-150, 60, '24 VDC|10 A'); fonteDin(-60, 96, '48 VDC|10 A'); fonteDin(46, 96, '48 VDC|10 A'); fonteDin(136, 56, 'REDUND.|20 A');
    em(R, q, cx - 120, by[1] * 0.94 - 34, -620);
    R.add(tubo([[-250, 0, -30], [-250, 0, -200], [-220, 200, -400], [cx - 120, by[1] * 0.94 - 110, -470], [cx - 120, by[1] * 0.94 - 110, -545]], 9, MAT.cabo, 30, 8)); }
  // porta: dobradiças, puxador, lingueta da chave de segurança e sinalização
  for (const z of [140, 560, 980]) em(R, caixa(26, 14, 60, MAT.zincado), bx[0] + 8, by[0] - 22, z);
  { const pux = new THREE.Group(); em(pux, cil(9, 190, MAT.inox, 14), 0, 0, 0); for (const z of [-80, 80]) em(pux, cil(7, 34, MAT.inox, 10), 0, 17, z).rotation.x = Math.PI / 2; em(porta, pux, lPorta - 44, -50, 520); em(porta, caixa(40, 8, 60, MAT.zincado), lPorta - 6, -20, 600); em(porta, caixa(26, 6, 18, MAT.vermelho), lPorta + 14, -22, 600); }
  const av = adesivo(330, 96, 'perigo', 'PERIGO|Robô em movimento|Não abra em automático'); av.rotation.x = Math.PI / 2; em(porta, av, lPorta / 2, -17, 800);
  const ident = adesivo(300, 70, 'azul', 'CÉLULA 01 · PICK AND PLACE|ROBÔ SCARA i4L'); ident.rotation.x = Math.PI / 2; em(R, ident, bx[1] - 250, by[0] - 21, Zt - 20);
  const av3 = adesivo(300, 84, 'perigo', 'ATENÇÃO|Bloqueie e etiquete|antes da manutenção'); av3.rotation.x = Math.PI / 2; em(porta, av3, lPorta / 2, -17, 640);
  // Pendant T20 pendurado no suporte, com o cabo até o XMCP
  { const t = new THREE.Group(); em(t, prisma(retArred(250, 190, 26), 46, M(0x2b2f35, 0.1, 0.6), 8), 0, 0, 0).rotation.x = Math.PI / 2;
    const tl = placa(140, 92, (k, w, h) => { k.fillStyle = '#0d1014'; k.fillRect(0, 0, w, h); k.fillStyle = '#1f4f8a'; k.fillRect(0, 0, w, h * 0.14); k.fillStyle = '#dfe6ee'; k.font = `bold ${h * 0.1}px Arial`; k.fillText('Home 1', w * 0.38, h * 0.11); k.font = `${h * 0.085}px Arial`; ['Robot      i4L', 'High Power', 'Mode'].forEach((l, i) => k.fillText(l, w * 0.2, h * (0.32 + i * 0.14))); k.fillStyle = '#2d5f9e'; for (let i = 0; i < 4; i++) k.fillRect(w * (0.04 + i * 0.24), h * 0.84, w * 0.2, h * 0.12); }, 4); tl.rotation.x = Math.PI / 2; em(t, tl, -10, -47, 34);
    em(t, cil(19, 16, MAT.amarelo, 20), 96, -50, 62).rotation.x = Math.PI / 2; em(t, cil(13, 14, MAT.vermelho, 20), 96, -62, 62).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) em(t, caixa(26, 5, 12, M(0x454b53, 0, 0.6)), -52 + i * 30, -47, -24); for (let i = 0; i < 6; i++) { em(t, caixa(16, 5, 9, M(0x454b53, 0, 0.6)), 62, -47, 24 - i * 14); em(t, caixa(16, 5, 9, M(0x454b53, 0, 0.6)), 100, -47, 24 - i * 14); }
    em(t, cil(13, 6, M(0x2fbf71, 0, 0.5), 18), -98, -47, -10).rotation.x = Math.PI / 2;
    t.rotation.x = -0.18; em(R, t, xP + 300, by[0] - 100, 300); em(R, caixa(200, 60, 8, MAT.zincado), xP + 300, by[0] - 60, 200); em(R, caixa(8, 60, 60, MAT.zincado), xP + 300, by[0] - 32, 228); tag(R, 'T20', xP + 300, by[0] - 150, 410);
    R.add(tubo([[xP + 300, by[0] - 96, 204], [xP + 300, by[0] - 110, 80], [xP + 240, by[0] - 100, -60], [xP + 120, by[0] - 40, -30], [xP + 30, by[0] - 20, 200]], 4.5, MAT.cabo, 30, 6)); }
  // eletroduto do painel até a base e cabo do Front Panel (XFP)
  em(R, cil(14, 760, MAT.zincado, 12), xP - 20, by[0] + 14, -H_MESA + 380); R.add(tubo([[xP + 300, by[0] - 20, 470], [xP + 300, by[0] + 10, 430], [xP + 200, by[0] + 14, 380], [xP + 30, by[0] + 14, 340]], 4, MAT.caboCinza, 24, 6));
  // motoredutores com caixa de ligação e pés reguláveis das esteiras
  for (const [x, y] of [[-1050, G.ent.y + G.ent.larg / 2 + 80], [800, G.sai.y - G.sai.larg / 2 - 80]]) { em(R, caixa(56, 40, 30, MAT.pretoFosco), x, y, G.ent.z + 12); em(R, cil(8, 30, MAT.zincado, 10), x, y + (y < 0 ? 40 : -40), G.ent.z - 30).rotation.x = Math.PI / 2; }
  for (const x of [-1100, -820]) for (const sy of [-1, 1]) { em(R, caixa(30, 30, H_MESA - 6, MAT.estrutura), x, G.ent.y + sy * 50, -H_MESA / 2 + 6); em(R, cil(22, 12, MAT.pretoFosco, 14), x, G.ent.y + sy * 50, -H_MESA + 6); }
  // palete com caixas fechadas ao fundo (produto acabado)
  { const pl = new THREE.Group(), mad = M(0xb08a5a, 0, 0.85), pap = M(0xc49a62, 0, 0.8); for (const y of [-450, 0, 450]) em(pl, caixa(1200, 100, 22, mad), 0, y, 133); for (const x of [-520, 0, 520]) { em(pl, caixa(140, 1000, 90, mad), x, 0, 60); } for (const y of [-430, -215, 0, 215, 430]) em(pl, caixa(1200, 120, 22, mad), 0, y, 11);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let k2 = 0; k2 < 2 - (i === 2 && j === 1 ? 1 : 0); k2++) { const c = em(pl, caixa(380, 470, 300, pap), -400 + i * 400, -245 + j * 490, 295 + k2 * 302); void c; em(pl, caixa(382, 60, 2, M(0xd9c7a0, 0, 0.7)), -400 + i * 400, -245 + j * 490, 446 + k2 * 302); }
    em(R, pl, 2500, 2200, -H_MESA); }
  // ------------------------------------------------------------------ robô i4L
  let robo = null, mod = null, qAnt = '';
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0x000000, emissiveIntensity: 1, roughness: 0.25, transparent: true, opacity: 0.95 });
  const ledLuz = new THREE.PointLight(0xffffff, 0, 0.7, 2);
  const corrugado = M(0x121315, 0.05, 0.7); corrugado.bumpMap = textura(8, 64, (k, w, h) => { for (let y = 0; y < h; y += 8) { k.fillStyle = '#fff'; k.fillRect(0, y, w, 4); k.fillStyle = '#000'; k.fillRect(0, y + 4, w, 4); } }); corrugado.bumpMap.wrapS = corrugado.bumpMap.wrapT = THREE.RepeatWrapping; corrugado.bumpMap.repeat.set(26, 1); corrugado.bumpMap.rotation = Math.PI / 2; corrugado.bumpScale = 3.5;
  const matFuso = new THREE.MeshStandardMaterial({ color: 0xd6dade, metalness: 0.9, roughness: 0.3, map: textura(64, 256, (k, w, h) => { k.fillStyle = '#d2d6da'; k.fillRect(0, 0, w, h); for (let i = -h; i < h * 2; i += 22) { k.strokeStyle = '#7f868e'; k.lineWidth = 4; k.beginPath(); k.moveTo(0, i); k.lineTo(w, i + 34); k.stroke(); k.strokeStyle = '#f2f4f6'; k.lineWidth = 1.5; k.beginPath(); k.moveTo(0, i + 5); k.lineTo(w, i + 39); k.stroke(); } }) });
  function montaRobo(id) {
    if (robo) { R.remove(robo.g); robo.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    mod = MODELOS[id] || MODELOS['i4-350L']; const dz = mod.zTopo - 232.5, g = new THREE.Group(); R.add(g);
    const hb = 248 + dz, nomeMod = id.replace('-350Z', '');
    // ---- chapa de fixação de aço (18 mm, como recomenda o manual) e flange de mesa com 4 M8 + arruelas
    em(g, prisma(retArred(300, 250, 6), 18, MAT.zincado, 1.5), -47, 0, -18);
    em(g, prisma(retArred(232, 200, 10), 10, MAT.prataClara, 1.5), -47, 0, 0);
    for (const [x, y] of [[-140, -80], [-140, 80], [40, -80], [40, 80]]) { em(g, cil(8.5, 1.6, MAT.zincado, 16), x, y, 10.8); em(g, allen(8, MAT.pretoFosco), x, y, 11.6); }
    for (const [x, y] of [[-185, -110], [-185, 110], [90, -110], [90, 110]]) em(g, allen(6, MAT.zincado), x, y, 0);       // chapa presa na mesa
    em(g, cil(3, 9, MAT.aco, 10), -47, -80, 12);                                                                      // pino-guia
    // ---- corpo da base: parte de baixo reta, parte de cima afunilada, tampas laterais e painel traseiro
    em(g, prisma(retArred(215, 180, 20), hb - 80, MAT.prata, 5), -47.5, 0, 10);
    em(g, prisma(retArred(205, 172, 26), 70, MAT.prata, 14), -45, 0, hb - 72);
    for (const sy of [-1, 1]) { const tp = em(g, caixa(150, 2.5, hb - 120, MAT.prataClara), -52, sy * 90.2, hb / 2 - 14); void tp; for (const [dx, dzz] of [[-68, -1], [68, -1], [-68, 1], [68, 1]]) { const pf = allen(3, MAT.pretoFosco); pf.rotation.x = sy > 0 ? -Math.PI / 2 : Math.PI / 2; em(g, pf, -52 + dx, sy * 91, hb / 2 - 14 + dzz * (hb - 140) / 2); } }
    em(g, caixa(2.5, 120, hb - 120, MAT.prataClara), 60.6, 0, hb / 2 - 14);
    const terra = em(g, cil(4, 8, MAT.cobre, 10), 30, -91, 34); terra.rotation.x = Math.PI / 2; const tTerra = adesivo(16, 16, 'branco', '⏚'); tTerra.rotation.x = Math.PI / 2; em(g, tTerra, 30, -91.2, 52);
    // painel de interface primário (traseira): conectores em relevo, como no manual 1-2-2
    const px = -156.5, pz0 = 28, ph = hb - 62;
    em(g, caixa(5, 156, ph, MAT.inox), px, 0, pz0 + ph / 2);
    const tx = placa(150, ph, (k, w, h) => { k.fillStyle = '#e3e6e9'; k.fillRect(0, 0, w, h); k.fillStyle = '#2a2d31'; k.font = `bold ${h * 0.027}px Arial`;
      [['USER', 0.06, 0.05], ['A  B  C', 0.6, 0.05], ['XSYSTEM', 0.3, 0.385], ['XBELTIO', 0.5, 0.385], ['XIO', 0.74, 0.385], ['24 VDC', 0.05, 0.385], ['48 VDC', 0.05, 0.585], ['IN/1', 0.33, 0.8], ['OUT/2', 0.52, 0.8], ['ETHERNET', 0.69, 0.8], ['ENCODER BATTERY', 0.07, 0.19], ['MODE', 0.84, 0.385], ['x16  x1', 0.8, 0.585]].forEach(([t, x, y]) => k.fillText(t, w * x, h * y));
      k.fillStyle = '#3ee06f'; k.fillRect(w * 0.9, h * 0.82, w * 0.03, h * 0.02); k.fillStyle = '#e0443e'; k.fillRect(w * 0.9, h * 0.86, w * 0.03, h * 0.02); }, 6);
    tx.rotation.set(Math.PI / 2, -Math.PI / 2, 0); em(g, tx, px - 2.7, 0, pz0 + ph / 2);
    const P = (yy, zz) => [px - 3, 75 - yy * 150, pz0 + ph * (1 - zz)];           // (fração da largura, fração da altura a partir do topo)
    const dsub = (yy, zz, larg, pinos) => { const [x, y, z] = P(yy, zz), o = new THREE.Group(); em(o, caixa(6, larg, 13, MAT.zincado), -3, 0, 0); em(o, caixa(3, larg - 8, 8, pinos ? MAT.pretoFosco : M(0x2d5fae, 0, 0.5)), -7, 0, 0); for (const s2 of [-1, 1]) em(o, cil(2.6, 7, MAT.zincado, 6), -4, s2 * (larg / 2 + 5), 0).rotation.y = Math.PI / 2; em(g, o, x, y, z); return [x - 8, y, z]; };
    const pUser = dsub(0.2, 0.1, 40, true);
    for (const [yy, d] of [[0.62, 6], [0.74, 6], [0.86, 4]]) { const [x, y, z] = P(yy, 0.1); em(g, cil(d * 0.95, 9, MAT.zincado, 14), x - 4, y, z).rotation.y = Math.PI / 2; em(g, cil(d * 0.75, 4, MAT.tuboAzul, 14), x - 10, y, z).rotation.y = Math.PI / 2; }
    { const [x, y, z] = P(0.22, 0.27); em(g, caixa(3, 54, 30, MAT.prataClara), x - 1, y, z); em(g, allen(3, MAT.pretoFosco), x - 2, y + 22, z).rotation.y = -Math.PI / 2; }                      // tampa das baterias
    const p24 = P(0.13, 0.46), p48 = P(0.13, 0.66); em(g, caixa(12, 22, 16, MAT.pretoFosco), p24[0] - 5, p24[1], p24[2]); em(g, caixa(12, 30, 16, MAT.pretoFosco), p48[0] - 5, p48[1], p48[2]);
    const pXs = dsub(0.39, 0.56, 12, false), pXb = dsub(0.56, 0.56, 12, true), pXio = dsub(0.73, 0.56, 12, false);
    for (const o of [pXs, pXb, pXio]) void o;
    { const o = g.children.slice(-3); o.forEach((c) => { c.rotation.x = Math.PI / 2; }); }                                           // D-subs de alta densidade ficam em pé
    for (const yy of [0.88]) { const [x, y, z] = P(yy, 0.5); em(g, caixa(4, 12, 20, MAT.pretoFosco), x - 1, y, z); const [x2, y2, z2] = P(yy, 0.68); em(g, cil(5, 4, MAT.pretoFosco, 12), x2 - 1, y2 - 5, z2).rotation.y = Math.PI / 2; em(g, cil(5, 4, MAT.pretoFosco, 12), x2 - 1, y2 + 6, z2).rotation.y = Math.PI / 2; }
    const rj = [0.38, 0.56, 0.74].map((yy) => { const [x, y, z] = P(yy, 0.88); em(g, caixa(10, 17, 14, MAT.zincado), x - 3, y, z); em(g, caixa(3, 12, 9, MAT.pretoFosco), x - 8, y, z); return [x - 8, y, z]; });
    // cabos e mangueiras ligados na traseira, descendo por um passa-cabos na mesa
    const furo = [-250, 0, -18]; em(g, cil(34, 6, MAT.borracha, 24), furo[0], furo[1], -16);
    const desce = (o, r, m, dy) => g.add(tubo([o, [o[0] - 34, o[1], o[2]], [o[0] - 62, o[1] * 0.6 + dy, o[2] * 0.45], [furo[0], dy, 20], [furo[0], dy, -60]], r, m, 26, 7));
    desce([pXs[0] - 14, pXs[1], pXs[2]], 5.5, MAT.caboCinza, -8); em(g, caixa(22, 16, 34, MAT.pretoFosco), pXs[0] - 10, pXs[1], pXs[2]);
    desce([p24[0] - 12, p24[1], p24[2]], 3.2, MAT.cabo, 10); desce([p48[0] - 12, p48[1], p48[2]], 4.2, MAT.cabo, 18);
    desce([rj[2][0] - 4, rj[2][1], rj[2][2]], 2.6, MAT.caboVerde, -18); em(g, caixa(16, 11, 9, M(0xe6e8ea, 0, 0.5)), rj[2][0] - 6, rj[2][1], rj[2][2]);
    { const [x, y, z] = P(0.62, 0.1); desce([x - 12, y, z], 3, MAT.tuboAzul, 2); }
    void pUser;
    // plaqueta de identificação e adesivos de segurança (manual 1-3-1 e 6-1-4)
    const plq = placa(84, 52, (k, w, h) => { k.fillStyle = '#eceef0'; k.fillRect(0, 0, w, h); k.fillStyle = '#111'; k.font = `bold ${h * 0.13}px Arial`; k.fillText('INDUSTRIAL ROBOT', w * 0.04, h * 0.16); k.font = `${h * 0.095}px Arial`;
      [`Model: ${nomeMod}`, `Max. Payload: 5.0 kg (11.0 lb)`, `Max Reach: ${mod.L1 + mod.L2} mm`, 'Input: 48VDC +/-10%, 15A', 'Input: 24VDC +/-10%, 5A', 'Enclosure: IP20   Amb. 5 to 40 C'].forEach((t, i) => k.fillText(t, w * 0.04, h * (0.3 + i * 0.115))); k.fillStyle = '#111'; for (let i = 0; i < 36; i++) if ((i * 7 + (i >> 2)) % 3) k.fillRect(w * 0.8 + (i % 6) * w * 0.025, h * 0.1 + Math.floor(i / 6) * w * 0.025, w * 0.022, w * 0.022); k.strokeStyle = '#666'; k.strokeRect(1, 1, w - 2, h - 2); }, 7);
    plq.rotation.x = Math.PI / 2; em(g, plq, -78, -91.6, 78);
    const av1 = adesivo(64, 26, 'perigo', 'WARNING|Risk of electric shock'); av1.rotation.x = Math.PI / 2; em(g, av1, -6, -91.6, 150);
    const av2 = adesivo(64, 26, 'perigo', 'CAUTION|Lift by base and|inner link only'); av2.rotation.set(Math.PI / 2, Math.PI / 2, 0); em(g, av2, 62, 0, 120);
    // ---- torre da junta 1 com batentes
    em(g, cil(78, 6, MAT.prataClara, 48), 0, 0, hb - 1); em(g, cil(72, 10, MAT.preto, 48), 0, 0, hb + 4);
    for (const a of [109.5, -109.5]) em(g, allen(8, MAT.aco), 84 * Math.cos((a + 180) * D), 84 * Math.sin((a + 180) * D), hb - 10);
    // ---- junta 1 -> elo interno (preto)
    const j1 = new THREE.Group(); em(g, j1, 0, 0, hb + 6);
    em(j1, prisma(elo(mod.L1, 68, 60), 46, MAT.preto, 6), 0, 0, 0);
    em(j1, prisma(elo(mod.L1, 60, 52), 4, MAT.pretoFosco, 0.5), 0, 0, -3);                                           // tampa de baixo
    for (const t of [0.25, 0.5, 0.75]) for (const sy of [-1, 1]) { const pf = allen(3, MAT.aco); pf.rotation.x = Math.PI; em(j1, pf, mod.L1 * t, sy * (52 - 6 * t), -3); }
    em(j1, cil(61, 7, MAT.pretoFosco, 40), mod.L1, 0, 49); em(j1, cil(8, 8, MAT.aco, 10), mod.L1 - 78, 0, 49);       // anel da junta 2 e batente
    // ---- junta 2 -> elo externo: faixa preta, casca prateada, corcova dos amplificadores
    const j2 = new THREE.Group(); em(j1, j2, mod.L1, 0, 52);
    const Lq = mod.L2, r1 = 66, r2 = 46;
    em(j2, prisma(elo(Lq, r1, r2), 26, MAT.preto, 4), 0, 0, 0);
    em(j2, prisma(elo(Lq, r1 - 1.5, r2 - 1.5), 2, MAT.pretoFosco, 0.3), 0, 0, 25);                                  // friso
    em(j2, prisma(elo(Lq, r1 - 1, r2 - 1), 66, MAT.prata, 14), 0, 0, 26);
    em(j2, prisma(elo(Lq * 0.46, r1 - 12, r2 - 4), 34, MAT.prata, 14), -6, 0, 80);
    for (const t of [0.12, 0.5, 0.88]) for (const sy of [-1, 1]) { const rr = r1 - (r1 - r2) * t - 0.6, pf = allen(3, MAT.pretoFosco); pf.rotation.x = sy > 0 ? -Math.PI / 2 : Math.PI / 2; em(j2, pf, Lq * t, sy * rr, 40); }
    for (const [x, y] of [[-20.5, -14], [-20.5, 14], [20.5, -14], [20.5, 14]]) em(j2, cil(2.2, 1, MAT.pretoFosco, 8), Lq * 0.5 + x, y, -0.4);   // 4 furos M4 de acessório (manual 3-4-1)
    for (const y of [-17, 17]) em(j2, cil(2.7, 1, MAT.pretoFosco, 8), Lq - 34, y, -0.4);
    const nome = placa(96, 22, (k, w, h) => { k.fillStyle = '#c4c8cd'; k.fillRect(0, 0, w, h); k.fillStyle = '#2a2e33'; k.font = `bold ${h * 0.74}px Arial`; k.textAlign = 'center'; k.fillText(nomeMod, w / 2, h * 0.78); }, 6);
    nome.material.metalness = 0.4; nome.material.roughness = 0.42;
    const ang = Math.asin((r1 - r2) / Lq); nome.rotation.set(Math.PI / 2, 0, 0); const gn = new THREE.Group(); gn.rotation.z = ang; gn.add(nome); nome.position.set(0, 0, 0); em(j2, gn, Lq * 0.45, -(r1 - (r1 - r2) * 0.45) - 0.4, 56);
    const fj = adesivo(26, 14, 'branco', 'J3  J4|BRAKE'); em(j2, fj, 50, 0, 114.6); fj.rotation.z = Math.PI / 2;
    // painel de interface secundário (topo): USER, TIO, 3 passagens de ar e o LED / botão do freio
    em(j2, prisma(retArred(74, 60, 6), 3, MAT.inox, 0.5), 10, 0, 112);
    for (const [x, m] of [[-10, MAT.pretoFosco], [8, M(0x2d5fae, 0, 0.5)]]) { em(j2, caixa(9, 40, 5, MAT.zincado), x, -4, 116.5); em(j2, caixa(5, 31, 3, m), x, -4, 119.5); for (const sy of [-1, 1]) em(j2, cil(2.4, 6, MAT.zincado, 6), x, -4 + sy * 24, 117); }
    const arTopo = [[-12, 6], [2, 6], [14, 4]].map(([x, d]) => { em(j2, cil(d * 0.95, 8, MAT.zincado, 12), x, 22, 118); em(j2, cil(d * 0.7, 3, MAT.tuboAzul, 12), x, 22, 123); return [x, 22, 124]; });
    const dome = em(j2, new THREE.Mesh(new THREE.SphereGeometry(13, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), ledMat), 34, 0, 115); dome.rotation.x = Math.PI / 2; em(j2, cil(15.5, 4, MAT.pretoFosco, 28), 34, 0, 114.6); acao(dome, 'freio'); em(j2, ledLuz, 34, 0, 138);
    const mangote = em(j2, cil(18, 38, MAT.pretoFosco, 22), -36, 0, 128); em(j2, cil(21, 8, MAT.pretoFosco, 8), -36, 0, 112);
    // bucha do fuso em cima e porca do fuso embaixo
    em(j2, cil(33, 30, MAT.preto, 32), Lq, 0, 104); for (let a = 0; a < 12; a++) em(j2, caixa(3, 5, 26, MAT.pretoFosco), Lq + 33 * Math.cos(a * Math.PI / 6), 33 * Math.sin(a * Math.PI / 6), 104).rotation.z = a * Math.PI / 6;
    em(j2, cil(25, 8, MAT.pretoFosco, 32), Lq, 0, 122); em(j2, cil(31, 14, MAT.preto, 32), Lq, 0, -7); em(j2, cil(24, 8, MAT.aco, 32), Lq, 0, -17);
    // ---- fuso (quill): eixo de esferas com ranhuras, colar de aperto, flange ISO 9409-1-50-4-M6
    const fuso = new THREE.Group(); em(j2, fuso, Lq, 0, 0);
    const Lf = mod.alt - mod.zTopo, zBase = mod.zTopo - (hb + 6 + 52);
    em(fuso, cil(10, Lf - 12, matFuso, 24), 0, 0, zBase + 12 + (Lf - 12) / 2);
    em(fuso, cil(19, 16, MAT.aco, 28), 0, 0, zBase + Lf - 10); em(fuso, caixa(3, 40, 17, MAT.pretoFosco), 0, 0, zBase + Lf - 10).visible = false; { const pf = allen(4, MAT.pretoFosco); pf.rotation.y = Math.PI / 2; em(fuso, pf, 14, 9, zBase + Lf - 10); }
    em(fuso, cil(5.5, 3, MAT.pretoFosco, 16), 0, 0, zBase + Lf - 1);                                                     // furo de 11 mm do eixo oco
    em(fuso, cil(31.5, 13, MAT.aco, 48), 0, 0, zBase + 6.5); em(fuso, cil(17, 16, MAT.aco, 28), 0, 0, zBase + 21); em(fuso, cil(15.75, 2, MAT.zincado, 28), 0, 0, zBase - 0.5);
    for (let a = 0; a < 4; a++) em(fuso, allen(5, MAT.pretoFosco), 25 * Math.cos(a * Math.PI / 2 + Math.PI / 4), 25 * Math.sin(a * Math.PI / 2 + Math.PI / 4), zBase + 8.5);
    em(fuso, cil(3, 2.2, MAT.pretoFosco, 10), 25, 0, zBase + 12.2); { const pf = allen(3, MAT.pretoFosco); pf.rotation.y = Math.PI / 2; em(fuso, pf, 16, 0, zBase + 21); }
    // ---- garra de vácuo de 60 mm: placa adaptadora, ejetor com silenciador, vacuostato e ventosa de fole
    const garra = new THREE.Group(); em(fuso, garra, 0, 0, zBase);
    em(garra, cil(31.5, 8, MAT.alu, 40), 0, 0, -4); for (let a = 0; a < 4; a++) em(garra, cil(3.2, 1, MAT.pretoFosco, 8), 25 * Math.cos(a * Math.PI / 2 + Math.PI / 4), 25 * Math.sin(a * Math.PI / 2 + Math.PI / 4), -8.2);
    em(garra, caixa(34, 22, 22, M(0x2c5fa8, 0.2, 0.45)), 0, 0, -19); em(garra, cil(6, 18, M(0x8c6a2e, 0.6, 0.5), 12), -26, 0, -19).rotation.y = Math.PI / 2; em(garra, cil(4, 6, MAT.zincado, 10), 20, 0, -16).rotation.y = Math.PI / 2;
    em(garra, caixa(12, 14, 18, MAT.pretoFosco), 8, 17, -19); em(garra, cil(1.6, 2, new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff3020, emissiveIntensity: 0.2 }), 8), 8, 24.2, -14).rotation.x = Math.PI / 2;
    em(garra, cil(5, 8, MAT.zincado, 12), 0, 0, -34); em(garra, cil(8, 3, MAT.zincado, 6), 0, 0, -39);
    for (let i = 0; i < 3; i++) { em(garra, cil(13.5 - i, 3, MAT.borracha, 28, 9.5 - i * 0.5), 0, 0, -42 - i * 5.2); em(garra, cil(9.5 - i * 0.5, 2.2, MAT.borracha, 28, 13 - i), 0, 0, -44.6 - i * 5.2); }
    em(garra, cil(16, 3.4, MAT.borracha, 28, 11.5), 0, 0, -58.3);
    const presa = pecaMesh(); presa.visible = false; em(garra, presa, 0, 0, -60 - G.peca.alt);
    // mangueira espiral de ar (passagem A do painel secundário até o furo do fuso) e cabo do vacuostato até o TIO: refeitos com o J3
    const espiral = new THREE.Mesh(new THREE.BufferGeometry(), MAT.tuboAzul), caboTio = new THREE.Mesh(new THREE.BufferGeometry(), MAT.cabo); espiral.castShadow = true; j2.add(espiral); j2.add(caboTio);
    // ---- flyover: conduíte corrugado da traseira da base ao elo externo
    const voo = new THREE.Mesh(new THREE.BufferGeometry(), corrugado); voo.castShadow = true; g.add(voo);
    em(g, cil(21, 16, MAT.pretoFosco, 8), -112, 0, hb + 4); em(g, cil(18, 44, MAT.pretoFosco, 22), -112, 0, hb + 20);
    robo = { g, j1, j2, fuso, garra, presa, voo, hb, dz, mangote, id, espiral, caboTio, arTopo, Lq, topoFuso: zBase + Lf }; qAnt = '';
  }
  const matEtq = new THREE.MeshStandardMaterial({ map: textura(96, 48, (k, w, h) => { k.fillStyle = '#f7f7f2'; k.fillRect(0, 0, w, h); k.fillStyle = '#111'; for (let i = 4; i < w - 4; i += 5) k.fillRect(i, 6, (i * 7) % 3 + 1, h * 0.5); k.font = 'bold 11px Arial'; k.fillText('MOD-40 · 24V', 6, h - 6); }), roughness: 0.7 });
  function pecaMesh() {       // módulo eletrônico de 40 x 40 x 20 mm: caixa, tampa azul, borne e etiqueta
    const g = new THREE.Group(), p = G.peca;
    em(g, prisma(retArred(p.lado, p.lado, 4), p.alt - 4, MAT.peca, 1.5), 0, 0, 0);
    em(g, prisma(retArred(p.lado - 5, p.lado - 5, 3), 4, MAT.pecaTopo, 1), 0, 0, p.alt - 4);
    em(g, caixa(10, 5, 5, MAT.verde), 0, -(p.lado / 2 - 1), 7); for (const x of [-3, 0, 3]) em(g, cil(0.9, 1, MAT.aco, 6), x, -(p.lado / 2 + 1.6), 7).rotation.x = Math.PI / 2;
    const e = new THREE.Mesh(new THREE.PlaneGeometry(22, 11), matEtq); e.rotation.x = Math.PI / 2; e.rotation.y = Math.PI; em(g, e, 0, p.lado / 2 + 0.2, 8);
    for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) em(g, cil(1.4, 0.6, MAT.pretoFosco, 8), x, y, p.alt + 0.1);
    return g;
  }
  function poeRobo(q) {
    const k = q.join(','); if (k === qAnt || !robo) return; qAnt = k;
    robo.j1.rotation.z = q[0] * D; robo.j2.rotation.z = q[1] * D; robo.fuso.position.z = -q[2]; robo.fuso.rotation.z = -q[3] * D;
    robo.g.updateMatrixWorld(true);
    // flyover: sai reto para cima da base, faz o arco na altura de catálogo e desce reto no mangote do elo externo
    const a = new THREE.Vector3(-112, 0, robo.hb + 40), b = robo.mangote.getWorldPosition(new THREE.Vector3()); R.worldToLocal(b); b.z += 19;
    const topoZ = mod.voo - 16, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, sub = Math.max(60, (topoZ - a.z) * 0.55), sub2 = Math.max(50, (topoZ - b.z) * 0.5);
    const curva = new THREE.CatmullRomCurve3([a, new THREE.Vector3(a.x, a.y, a.z + sub), new THREE.Vector3(a.x * 0.72 + b.x * 0.28, a.y * 0.72 + b.y * 0.28, topoZ - 14), new THREE.Vector3(mx, my, topoZ), new THREE.Vector3(a.x * 0.28 + b.x * 0.72, a.y * 0.28 + b.y * 0.72, topoZ - 14), new THREE.Vector3(b.x, b.y, b.z + sub2), b], false, 'catmullrom', 0.5);
    robo.voo.geometry.dispose(); robo.voo.geometry = new THREE.TubeGeometry(curva, 64, 16, 12, false);
    // mangueira espiral: do engate A do painel até o topo do fuso (que sobe e desce com o J3)
    const p0 = robo.arTopo[0], zt = robo.topoFuso - q[2], pts = [new THREE.Vector3(p0[0], p0[1], p0[2]), new THREE.Vector3(p0[0] + 6, p0[1] + 16, p0[2] + 30)];
    const cx = robo.Lq, voltas = 7, z0 = p0[2] + 46, z1 = Math.max(z0 + 24, zt + 26);
    for (let i = 0; i <= voltas * 10; i++) { const t = i / (voltas * 10), an = t * voltas * 2 * Math.PI + 1.9; pts.push(new THREE.Vector3(cx + (26 - 10 * t) * Math.cos(an), (26 - 10 * t) * Math.sin(an), z0 + (z1 - z0) * t)); }
    pts.push(new THREE.Vector3(cx + 4, 4, z1 + 16), new THREE.Vector3(cx, 0, zt + 14), new THREE.Vector3(cx, 0, zt - 6));
    robo.espiral.geometry.dispose(); robo.espiral.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 2.6, 6, false);
  }
  // ------------------------------------------------------------------ extras didáticos
  const envelope = new THREE.Group(); envelope.visible = false; R.add(envelope);
  function fazEnvelope() {
    envelope.clear(); const pts = [], a1 = mod.lim[0], a2 = mod.lim[1];
    for (let a = -a1; a <= a1; a += 2) pts.push(new THREE.Vector3((mod.L1 + mod.L2) * Math.cos(a * D), (mod.L1 + mod.L2) * Math.sin(a * D), 3));
    for (let b = 0; b <= a2; b += 2) pts.push(new THREE.Vector3(mod.L1 * Math.cos(a1 * D) + mod.L2 * Math.cos((a1 + b) * D), mod.L1 * Math.sin(a1 * D) + mod.L2 * Math.sin((a1 + b) * D), 3));
    for (let a = a1; a >= -a1; a -= 2) { const rr = mod.rmin; pts.push(new THREE.Vector3(rr * Math.cos((a + a2 / 2) * D), rr * Math.sin((a + a2 / 2) * D), 3)); }
    for (let b = a2; b >= 0; b -= 2) pts.push(new THREE.Vector3(mod.L1 * Math.cos(-a1 * D) + mod.L2 * Math.cos((-a1 - b) * D), mod.L1 * Math.sin(-a1 * D) + mod.L2 * Math.sin((-a1 - b) * D), 3));
    pts.push(pts[0].clone());
    envelope.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x0b5ed7 })));
    const disco = new THREE.Mesh(new THREE.RingGeometry(mod.rmin, mod.L1 + mod.L2, 64, 1, -a1 * D, 2 * a1 * D), new THREE.MeshBasicMaterial({ color: 0x2f7fe0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); em(envelope, disco, 0, 0, 2);
    const borda = (r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 2, r + 2, 96, 1, -a1 * D, 2 * a1 * D), new THREE.MeshBasicMaterial({ color: 0x0b4fc0, side: THREE.DoubleSide })); em(envelope, m, 0, 0, 3); }; borda(mod.L1 + mod.L2); borda(mod.rmin);
  }
  const rastro = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xd61f69 })); rastro.visible = false; rastro.frustumCulled = false; R.add(rastro); let ptsRastro = [];
  const locs = new THREE.Group(); locs.visible = false; R.add(locs);
  const eixos = new THREE.AxesHelper(120); eixos.position.set(0, 0, 1); eixos.visible = false; R.add(eixos);
  function poeLocs(lista) {
    locs.children.slice().forEach((c) => { c.traverse((o) => { if (o.el) o.el.remove(); }); locs.remove(c); });
    for (const v of lista) { const g = new THREE.Group(); em(g, cil(4, 1.5, M(0xd61f69, 0, 0.5), 12), 0, 0, 0); em(g, cil(0.8, 36, M(0xd61f69, 0, 0.5), 6), 0, 0, 18); const r = rotulo(v.n); r.el.style.borderColor = '#d61f69'; em(g, r, 0, 0, 44); r.visible = locs.visible; em(locs, g, v.v[0], v.v[1], v.v[2]); }
  }
  // peças
  const pecas = new Map();
  function poePecas(c) {
    const vivas = new Set();
    for (const l of [c.ent, c.sai, c.mesa]) for (const p of l) { vivas.add(p[0]); let m = pecas.get(p[0]); if (!m) { m = pecaMesh(); R.add(m); pecas.set(p[0], m); } m.position.set(p[1], p[2], p[3]); m.rotation.z = -(p[4] || 0) * D; m.visible = !(p[1] < bx[0] - 120); }
    for (const [id, m] of pecas) if (!vivas.has(id)) { R.remove(m); pecas.delete(id); }
    if (robo) robo.presa.visible = !!c.presa;
  }

  const extras = montaExtras({ THREE, R, MAT, M, caixa, cil, em, tag, tubo, bx, by, cx, H_MESA });
  // ------------------------------------------------------------------ câmera e interação
  const V = (x, y, z) => new THREE.Vector3(x / 1000, (z + H_MESA) / 1000, -y / 1000);
  const VISTAS = { geral: [V(300, -2600, 1150), V(120, 0, 230)], robo: [V(520, -1050, 720), V(60, 0, 260)], rede: [V(760, -330, 800), V(330, 584, 500)], pega: [V(150, -1150, 640), V(190, -110, 70)], painel: [V(560, -2600, 760), V(560, -560, 560)], cima: [V(120, -1, 2300), V(120, 0, 0)] };
  let alvoCam = null;
  function vista(n, jah) { const v = VISTAS[n]; if (!v) return; if (jah) { camera.position.copy(v[0]); controls.target.copy(v[1]); controls.update(); alvoCam = null; } else alvoCam = { p: v[0].clone(), t: v[1].clone() }; }
  vista('geral', true);
  const raio = new THREE.Raycaster(), pt = new THREE.Vector2(); let apertado = null, pDown = null;
  const acha = (ev) => { const r = renderer.domElement.getBoundingClientRect(); pt.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(pt, camera); const h = raio.intersectObjects(clicaveis, true)[0]; return h ? h.object.userData.acao : null; };
  if (!vr) renderer.domElement.addEventListener('pointerdown', (ev) => { pDown = [ev.clientX, ev.clientY]; const a = acha(ev); if (a && opts.aoApertar) { apertado = a; opts.aoApertar(a, true); if (['s1', 's2', 's3', 'freio'].includes(a)) controls.enabled = false; } });
  if (!vr) window.addEventListener('pointerup', (ev) => { if (apertado && opts.aoApertar) { const moveu = pDown && Math.hypot(ev.clientX - pDown[0], ev.clientY - pDown[1]) > 6; opts.aoApertar(apertado, false, moveu); } apertado = null; controls.enabled = true; });
  if (!vr) renderer.domElement.addEventListener('pointermove', (ev) => { if (ev.buttons) return; renderer.domElement.style.cursor = acha(ev) ? 'pointer' : ''; });

  // ------------------------------------------------------------------ gancho de realidade virtual (espelho do óculos, pontos de observação)
  let esp = null, espVolta = null, ultS = null, tAnt = performance.now();
  const paraThree = (p) => V(p[0], p[1], p[2] || 0), deThree = (v) => [v.x * 1000, -v.z * 1000, v.y * 1000 - H_MESA];
  const vTcp = new THREE.Vector3();
  const api = {
    THREE, scene, camera, renderer, controls, R, vista, VISTAS, pausado: false,
    // --- usados pela página do celular, pelo espelho e pelos roteiros de foto e teste
    tres: { THREE, cena: scene, renderer, mundo: R, paraThree, deThree },
    pronto: () => !!robo,
    geo: () => ({ cerca: { x0: bx[0], y0: by[0], x1: bx[1], y1: by[1] }, ...G }),
    tcp() { if (robo) robo.garra.localToWorld(vTcp.set(0, 0, -60)); return vTcp.clone(); },          // ponta da ventosa, em metros da cena
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    opcao(k, on) { api.alterna(k, on); },
    parar(on) { api.pausado = !!on; },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { tAnt = performance.now() - ms; if (ultS) api.atualiza(ultS, performance.now() / 1000); api.desenha(); } },
    // espelho do óculos: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes
    espelho(pose) {
      if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controls.target.clone(), fov: camera.fov };
      if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controls.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controls.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
      controls.enabled = false; alvoCam = null; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    alterna(qual, on) { if (qual === 'envelope') { envelope.visible = on; eixos.visible = on; } else if (qual === 'area') envelope.visible = on;   // 'area': só a área de trabalho (realidade virtual)
      else if (qual === 'locs') { locs.visible = on; locs.traverse((o) => { if (o.el) o.visible = on; }); } else if (qual === 'rastro') { rastro.visible = on; ptsRastro = []; } else if (qual === 'rotulos') rotulos.forEach((r) => { r.visible = on; }); /* o CSS2DRenderer refaz o display a cada quadro a partir do visible */ else if (qual === 'carenagem') carenagem.visible = on; },
    poeLocs,
    atualiza(s, t) {
      ultS = s;
      if (!robo || robo.id !== s.rb.modelo) { montaRobo(s.rb.modelo); fazEnvelope(); }
      poeRobo(s.rb.q); poePecas(s.cel);
      const led = s.rb.led, cores = { apagado: 0x000000, branco: 0xffffff, azul: 0x2a7bff, verde: 0x20e060, vermelho: 0xff2a1a };
      let k = 1; if (led.modo === 'respira') k = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * led.hz * 2 * Math.PI)); else if (led.modo === 'pisca') k = Math.sin(t * led.hz * 2 * Math.PI) > 0 ? 1 : 0;
      ledMat.emissive.setHex(cores[led.cor] || 0); ledMat.emissiveIntensity = led.cor === 'apagado' ? 0 : 1.3 * k; ledLuz.color.setHex(cores[led.cor] || 0); ledLuz.intensity = led.cor === 'apagado' ? 0 : 0.05 * k;
      const c = s.cel, p = c.painel;
      porta.rotation.z = THREE.MathUtils.lerp(porta.rotation.z, p.porta ? 0 : -1.75, 0.15);
      bS1.userData.cap.position.y = p.s1 ? -4 : -8; bS2.userData.cap.position.y = p.s2 ? -4 : -8; bS3.userData.cap.position.y = p.s3 ? -4 : -8;
      cogCab.position.y = p.s0 ? -18 : -26; manip.rotation.y = (p.sel - 2) * 0.7;
      [c.luz.v, c.luz.a, c.luz.r].forEach((on, i) => { lH[i].emissiveIntensity = on ? 2.2 : 0; }); [c.luz.r, c.luz.a, c.luz.v].forEach((on, i) => { lCol[i].emissiveIntensity = on ? 2.4 : 0.02; });
      chave.rotation.y = s.rb.modo === 'auto' ? 0.6 : -0.6; fpCab.position.y = s.rb.es.fp ? -15 : -22;
      mHP.emissiveIntensity = s.rb.lamp === 1 ? 2.2 : s.rb.lamp === 2 ? (Math.sin(t * 9) > 0 ? 2.2 : 0) : 0; mCtl.emissiveIntensity = s.rb.a24 ? 2 : 0;
      if (c.g1) estE.userData.correia.map.offset.x -= 0.012 * c.v1; if (c.g2) estS.userData.correia.map.offset.x -= 0.011 * c.v2;
      extras.atualiza(s, t);
      [sB1, sB2, sB3].forEach((sn, i) => { sn.userData.led.material.emissive.setHex(c.b[i] ? 0xffaa00 : 0x000000); sn.userData.led.material.color.setHex(c.b[i] ? 0xffcc33 : 0x332200); rB[i].el.classList.toggle('on', !!c.b[i]); });
      rM1.el.classList.toggle('on', !!c.m1); rM2.el.classList.toggle('on', !!c.m2);
      montes.forEach((m, i) => { const n = c.cont.pista[i]; m.visible = n > 0; m.scale.z = Math.min(20, Math.max(1, n)); m.position.z = -144 + 3 * Math.min(20, Math.max(1, n)); });
      if (rastro.visible && s.rb.mov) { const h = s.rb.h; ptsRastro.push(new THREE.Vector3(h[0], h[1], h[2])); if (ptsRastro.length > 1500) ptsRastro.shift(); rastro.geometry.dispose(); rastro.geometry = new THREE.BufferGeometry().setFromPoints(ptsRastro); }
    },
    desenha() {
      const agora = performance.now(), dtq = Math.min(0.1, Math.max(0, (agora - tAnt) / 1000)); tAnt = agora;
      predio.visible = !!vr || !!esp;                                         // o galpão fechado só aparece para quem está dentro (óculos e espelho)
      if (vr) { vr.quadro(dtq, agora); return; }                                 // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
      if (esp) { const k = Math.min(1, 14 * dtq); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
        if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } }
      else { if (alvoCam) { camera.position.lerp(alvoCam.p, 0.12); controls.target.lerp(alvoCam.t, 0.12); if (camera.position.distanceTo(alvoCam.p) < 0.01) alvoCam = null; } controls.update(); }
      renderer.render(scene, camera); rot2d.domElement.style.visibility = esp ? 'hidden' : ''; if (!esp) rot2d.render(scene, camera);
    },
    redimensiona() { const w = largura(), h = altura(); renderer.setSize(w, h); rot2d.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
  };
  new ResizeObserver(() => api.redimensiona()).observe(el);
  return api;
}
