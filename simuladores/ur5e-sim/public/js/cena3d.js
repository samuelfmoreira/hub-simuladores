/*
 * Cena 3D da célula com o UR5e (three.js). O braço é montado sobre os
 * referenciais DH reais (os mesmos da cinemática do controlador), então
 * o que se vê é exatamente o que o Modbus/EtherNet/IP reportam.
 */
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { ColladaLoader } from '../vendor/ColladaLoader.js';

const K = window.Cinematica;
const canvas = document.getElementById('c3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const cena = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
cena.background = new THREE.Color(0xaeb6bd);
cena.fog = new THREE.Fog(0xaeb6bd, 7, 16);
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
const cam = new THREE.PerspectiveCamera(42, 1, 0.01, 50);
cam.up.set(0, 0, 1);
cam.position.set(0.75, -1.45, 0.85);
const ctl = new OrbitControls(cam, canvas);
ctl.target.set(-0.35, 0, 0.12);
ctl.enableDamping = true;
ctl.update();

// ---------------- luzes ----------------
cena.add(new THREE.HemisphereLight(0xf2f6fa, 0x6a7078, 0.9));
const sol = new THREE.DirectionalLight(0xffffff, 1.5);
sol.position.set(1.5, -1.2, 3);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
cena.add(sol);
const luz2 = new THREE.PointLight(0x9ec9ff, 0.4, 6); luz2.position.set(-1.6, 1.4, 1.6); cena.add(luz2);

// ---------------- materiais ----------------
const M = {
  carcaca: new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.45, metalness: 0.05 }),
  tampa: new THREE.MeshStandardMaterial({ color: 0xc9cfd4, roughness: 0.4, metalness: 0.05 }),
  anel: new THREE.MeshStandardMaterial({ color: 0x1f6fb3, roughness: 0.35, metalness: 0.2 }),
  tubo: new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: 0.3, metalness: 0.35 }),
  preto: new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.5, metalness: 0.4 }),
  mesa: new THREE.MeshStandardMaterial({ color: 0x4a5057, roughness: 0.6, metalness: 0.4 }),
  tampo: new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.38, metalness: 0.6, envMapIntensity: 1.4 }),
  piso: new THREE.MeshStandardMaterial({ color: 0x8e959b, roughness: 0.92 }),
  amarelo: new THREE.MeshStandardMaterial({ color: 0xe8b81a, roughness: 0.55 }),
  garra: new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.45, metalness: 0.5 }),
  dedo: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.3, metalness: 0.8 }),
  tcp: new THREE.MeshBasicMaterial({ color: 0x2a8cff }),
};

function cil(r, h, mat, eixo = 'z', pos = [0, 0, 0], seg = 40) {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  const m = new THREE.Mesh(g, mat);
  if (eixo === 'z') m.rotation.x = Math.PI / 2;      // cilindro do three é ao longo de Y
  else if (eixo === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(...pos);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function caixa(sx, sy, sz, mat, pos = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(...pos); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// carcaça de junta = cilindro + tampa + anel azul
function junta(r, z0, z1, eixo, pos, anelLado = 1) {
  const g = new THREE.Group();
  const h = Math.abs(z1 - z0), c = (z0 + z1) / 2;
  const p = (v) => (eixo === 'z' ? [pos[0], pos[1], v] : eixo === 'y' ? [pos[0], v, pos[2]] : [v, pos[1], pos[2]]);
  g.add(cil(r, h, M.carcaca, eixo, p(c)));
  const zt = anelLado > 0 ? Math.max(z0, z1) : Math.min(z0, z1);
  g.add(cil(r * 0.98, 0.006, M.anel, eixo, p(zt - anelLado * 0.004)));
  g.add(cil(r * 0.86, 0.004, M.tampa, eixo, p(zt + anelLado * 0.0005)));
  return g;
}

// ---------------- montagem do braço sobre os referenciais DH ----------------
function criarBraco(fantasma = false) {
  const elos = [];
  for (let i = 0; i <= 6; i++) { const g = new THREE.Group(); g.matrixAutoUpdate = false; elos.push(g); }
  // 0: base fixa
  elos[0].add(cil(0.0745, 0.012, M.preto, 'z', [0, 0, 0.006]));
  elos[0].add(junta(0.064, 0.012, 0.092, 'z', [0, 0, 0]));
  // 1: ombro (z1 horizontal, y1 = vertical)
  elos[1].add(junta(0.0625, -0.075, -0.0, 'y', [0, 0, 0], -1));
  elos[1].add(junta(0.0625, -0.066, 0.068, 'z', [0, 0, 0]));
  // 2: braço superior (origem no cotovelo; ombro em x = +0.425)
  elos[2].add(junta(0.0625, 0.072, 0.200, 'z', [0.425, 0, 0]));
  elos[2].add(cil(0.0445, 0.318, M.tubo, 'x', [0.2125, 0, 0.138]));
  elos[2].add(junta(0.054, 0.062, 0.196, 'z', [0, 0, 0]));
  // 3: antebraço (origem no punho 1; cotovelo em x = +0.3922)
  elos[3].add(junta(0.054, -0.052, 0.058, 'z', [0.3922, 0, 0], -1));
  elos[3].add(cil(0.037, 0.31, M.tubo, 'x', [0.196, 0, 0.007]));
  elos[3].add(junta(0.0445, -0.042, 0.088, 'z', [0, 0, 0]));
  // 4: punho 1 (eixo do punho 2 = z4)
  elos[4].add(junta(0.0445, -0.044, 0.044, 'y', [0, 0, 0], -1));
  elos[4].add(junta(0.0445, 0.0, 0.054, 'z', [0, 0, 0]));
  // 5: punho 2 (eixo do punho 3 = z5)
  elos[5].add(junta(0.0445, -0.044, 0.044, 'y', [0, 0, 0], 1));
  elos[5].add(junta(0.0445, 0.0, 0.086, 'z', [0, 0, 0]));
  // 6: flange da ferramenta (Ø63 mm) + garra
  elos[6].add(cil(0.0315, 0.012, M.preto, 'z', [0, 0, -0.006]));
  const garra = new THREE.Group();
  garra.add(cil(0.0315, 0.009, M.tubo, 'z', [0, 0, 0.0045]));               // flange adaptadora ISO 9409-1-50
  garra.add(cil(0.029, 0.014, M.garra, 'z', [0, 0, 0.016]));
  garra.add(caixa(0.086, 0.05, 0.058, M.garra, [0, 0, 0.052]));              // corpo da garra elétrica
  garra.add(caixa(0.088, 0.036, 0.006, M.tubo, [0, 0, 0.03]));               // friso de alumínio
  garra.add(caixa(0.082, 0.014, 0.008, M.preto, [0, 0, 0.085]));             // guia linear dos dedos
  garra.add(cil(0.007, 0.022, M.tubo, 'y', [0.028, -0.036, 0.04]));          // conector M8 do cabo da ferramenta
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 10, 8), new THREE.MeshBasicMaterial({ color: 0x33ff66 })); led.position.set(-0.03, -0.0255, 0.066); garra.add(led);
  const fazDedo = () => { const g = new THREE.Group(); g.add(caixa(0.012, 0.022, 0.062, M.dedo)); g.add(caixa(0.003, 0.02, 0.03, M.preto, [0, 0, 0.014])); return g; };
  const d1 = fazDedo(), d2 = fazDedo(); d1.children[1].position.x = -0.0065; d2.children[1].position.x = 0.0065;
  garra.add(d1, d2);
  elos[6].add(garra);
  const tcp = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), M.tcp);
  elos[6].add(tcp);
  // dispensador de cola (processo "Aplicação de cola"): TCP na ponta do bico, a 160 mm da flange
  const disp = new THREE.Group();
  disp.add(cil(0.0315, 0.009, M.tubo, 'z', [0, 0, 0.0045]));
  disp.add(caixa(0.05, 0.05, 0.03, M.garra, [0, 0, 0.024]));
  disp.add(cil(0.017, 0.085, new THREE.MeshStandardMaterial({ color: 0xf2efe2, transparent: true, opacity: 0.8, roughness: 0.15 }), 'z', [0, 0, 0.081]));
  disp.add(cil(0.0185, 0.008, M.preto, 'z', [0, 0, 0.041])); disp.add(cil(0.0185, 0.006, M.preto, 'z', [0, 0, 0.123]));
  disp.add(cil(0.006, 0.02, M.anel, 'z', [0, 0, 0.134])); disp.add(cil(0.0016, 0.018, M.tubo, 'z', [0, 0, 0.151]));
  disp.add(cil(0.005, 0.03, M.preto, 'y', [0, -0.03, 0.03]));
  disp.visible = false;
  elos[6].add(disp);
  if (fantasma) {
    elos.forEach(e => e.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshStandardMaterial({ color: 0x5fb3ff, transparent: true, opacity: 0.28, depthWrite: false }); o.castShadow = false; } }));
  }
  return { elos, d1, d2, tcp, garra, disp };
}
const braco = criarBraco();
braco.elos.forEach(e => cena.add(e));
const fantasma = criarBraco(true);
fantasma.elos.forEach(e => { e.visible = false; cena.add(e); });

// ---------------------------------------------------------------------------
//  MODELO 3D OFICIAL DO UR5e (malhas do pacote "ur_description" da Universal
//  Robots, licença BSD-3 — ver public/modelos/ur5e/LICENSE-ur_description.txt)
//  As malhas são posicionadas pela cadeia URDF oficial (config/ur5e/
//  default_kinematics.yaml), que coincide exatamente com a cinemática DH usada
//  pelo controlador (conferido numericamente: flange URDF == flange DH).
// ---------------------------------------------------------------------------
const PI = Math.PI;
function rpyMat(x, y, z, r, p, w) {
  const cr = Math.cos(r), sr = Math.sin(r), cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(w), sy = Math.sin(w);
  return [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr, x, sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr, y, -sp, cp * sr, cp * cr, z, 0, 0, 0, 1];
}
const URDF_JUNTAS = [[0, 0, 0.1625, 0, 0, 0], [0, 0, 0, PI / 2, 0, 0], [-0.425, 0, 0, 0, 0, 0], [-0.3922, 0, 0.1333, 0, 0, 0], [0, -0.0997, 0, PI / 2, 0, 0], [0, 0.0996, 0, PI / 2, PI, PI]].map(j => rpyMat(...j));
const MALHAS = [
  ['base', [0, 0, 0, 0, 0, PI]], ['shoulder', [0, 0, 0, 0, 0, PI]], ['upperarm', [0, 0, 0.138, PI / 2, 0, -PI / 2]], ['forearm', [0, 0, 0.007, PI / 2, 0, -PI / 2]],
  ['wrist1', [0, 0, -0.127, PI / 2, 0, 0]], ['wrist2', [0, 0, -0.0997, 0, 0, 0]], ['wrist3', [0, -0.0005, -0.0989, PI / 2, 0, 0]],
];
const MAT_UR = {
  JointGrey: new THREE.MeshStandardMaterial({ color: 0xa3a8ad, roughness: 0.55, metalness: 0.15, envMapIntensity: 1.3 }),
  LinkGrey: new THREE.MeshStandardMaterial({ color: 0xe2e5e8, roughness: 0.34, metalness: 0.55, envMapIntensity: 2.2 }),
  URBlue: new THREE.MeshStandardMaterial({ color: 0x86b6d6, roughness: 0.4, metalness: 0.05, envMapIntensity: 1.3 }),
  Black: new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.6, metalness: 0.2 }),
};
const MAT_FANTASMA = new THREE.MeshStandardMaterial({ color: 0x5fb3ff, transparent: true, opacity: 0.28, depthWrite: false });
function setM(obj, T) { obj.matrix.set(T[0], T[1], T[2], T[3], T[4], T[5], T[6], T[7], T[8], T[9], T[10], T[11], 0, 0, 0, 1); obj.matrixWorldNeedsUpdate = true; }
function prepararReais(b, ehFantasma) {
  b.reais = MALHAS.map(() => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; cena.add(g); return g; });
  b.carregado = false; b.fantasma = ehFantasma;
}
prepararReais(braco, false); prepararReais(fantasma, true);
(async () => {
  const loader = new ColladaLoader();
  const avisoOriginal = console.warn; console.warn = () => {};   // o loader avisa sobre Z_UP (tratado abaixo)
  try {
    const cenas = await Promise.all(MALHAS.map(([nome]) => loader.loadAsync(`modelos/ur5e/${nome}.dae`)));
    cenas.forEach((col, i) => {
      const obj = col.scene;
      obj.rotation.set(0, 0, 0);                 // mantém as coordenadas originais (Z para cima, metros)
      obj.updateMatrixWorld(true);
      const mk = (fant) => {
        const copia = obj.clone(true);
        copia.traverse(o => {
          if (!o.isMesh) return;
          const troca = (m) => fant ? MAT_FANTASMA : (MAT_UR[Object.keys(MAT_UR).find(k => (m.name || '').includes(k))] || MAT_UR.JointGrey);
          o.material = Array.isArray(o.material) ? o.material.map(troca) : troca(o.material);
          o.castShadow = !fant; o.receiveShadow = !fant;
          if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        });
        const off = new THREE.Group(); off.matrixAutoUpdate = false; setM(off, rpyMat(...MALHAS[i][1])); off.add(copia);
        return off;
      };
      braco.reais[i].add(mk(false)); fantasma.reais[i].add(mk(true));
    });
    for (const b of [braco, fantasma]) {
      b.carregado = true;
      // esconde o braço simplificado (cilindros), mantendo garra e marcador do TCP no referencial da flange
      for (let k = 0; k <= 5; k++) b.elos[k].traverse(o => { if (o.isMesh) o.visible = false; });
      b.elos[6].children[0].visible = false;
    }
    document.body.dataset.modelo = 'oficial';
  } catch (e) { console.error('Modelo 3D oficial não carregou; usando o modelo simplificado.', e); document.body.dataset.modelo = 'simplificado'; }
  console.warn = avisoOriginal;
})();

function posicionarBraco(b, q, tcpOff, abertura, visivel = true) {
  const fk = K.direta(q);
  for (let i = 0; i <= 6; i++) setM(b.elos[i], fk.frames[i]);
  if (b.carregado) {
    let T = K.ident();
    b.reais[0].visible = visivel; setM(b.reais[0], T);
    for (let i = 0; i < 6; i++) {
      T = K.mul(K.mul(T, URDF_JUNTAS[i]), rpyMat(0, 0, 0, 0, 0, q[i]));
      b.reais[i + 1].visible = visivel; setM(b.reais[i + 1], T);
    }
  }
  const meio = 0.012 + 0.031 * abertura;
  const zf = (tcpOff ? tcpOff[2] : 0.145) - 0.024;
  b.d1.position.set(meio, 0, zf); b.d2.position.set(-meio, 0, zf);
  b.tcp.position.set(tcpOff ? tcpOff[0] : 0, tcpOff ? tcpOff[1] : 0, tcpOff ? tcpOff[2] : 0.145);
  const ehDisp = estado && estado.celula && estado.celula.ferramenta === 'dispensador';
  b.garra.visible = !ehDisp; b.disp.visible = !!ehDisp;
  b.tcp.scale.setScalar(ehDisp ? 0.35 : 1);
}

// ---------------- célula ----------------
const piso = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), M.piso);
piso.position.z = -0.86; piso.receiveShadow = true; cena.add(piso);
const grade = new THREE.GridHelper(14, 28, 0x7d848a, 0x858c92); grade.rotation.x = Math.PI / 2; grade.position.z = -0.859; cena.add(grade);
// mesa
const mesa = new THREE.Group();
mesa.add(caixa(1.5, 1.25, 0.04, M.tampo, [-0.35, 0, -0.02]));
for (const [x, y] of [[-1.05, -0.57], [0.35, -0.57], [-1.05, 0.57], [0.35, 0.57]]) mesa.add(caixa(0.06, 0.06, 0.82, M.mesa, [x, y, -0.45]));
mesa.add(caixa(1.4, 0.04, 0.06, M.mesa, [-0.35, -0.57, -0.7])); mesa.add(caixa(1.4, 0.04, 0.06, M.mesa, [-0.35, 0.57, -0.7]));
cena.add(mesa);
// faixa de segurança no tampo
const faixa = caixa(1.5, 0.02, 0.002, M.amarelo, [-0.35, -0.61, 0.001]); cena.add(faixa);
// torre luminosa
const torre = new THREE.Group();
torre.add(cil(0.012, 0.35, M.tubo, 'z', [0.28, 0.48, 0.175]));
const lampMat = [0x1fb84a, 0xf2b705, 0xe0332b].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, transparent: true, opacity: 0.85, roughness: 0.3 }));
lampMat.forEach((m, i) => torre.add(cil(0.03, 0.055, m, 'z', [0.28, 0.48, 0.38 + (2 - i) * 0.058])));
torre.add(cil(0.03, 0.02, M.preto, 'z', [0.28, 0.48, 0.555]));
cena.add(torre);
// cortina de luz (frente da mesa)
const cortina = new THREE.Group();
const postes = [[-1.05, -0.66], [0.35, -0.66]];
for (const [x, y] of postes) cortina.add(caixa(0.028, 0.028, 0.5, new THREE.MeshStandardMaterial({ color: 0xf0c020 }), [x, y, 0.25]));
const feixeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.0 });
for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.002, 0.002), feixeMat); f.position.set(-0.35, -0.66, 0.05 + k * 0.07); cortina.add(f); }
cena.add(cortina);
// Control Box do e-Series (460 x 449 x 254 mm, dimensões do manual) sob a mesa + cabo do robô
const cb = new THREE.Group();
const matCB = new THREE.MeshStandardMaterial({ color: 0xd5d9dd, roughness: 0.5, metalness: 0.3 });
cb.add(caixa(0.46, 0.254, 0.449, matCB, [0.05, 0.3, -0.62]));
cb.add(caixa(0.40, 0.006, 0.39, new THREE.MeshStandardMaterial({ color: 0xbfc5ca, roughness: 0.45, metalness: 0.35 }), [0.05, 0.171, -0.62]));
cb.add(caixa(0.05, 0.008, 0.012, M.anel, [-0.1, 0.168, -0.45]));
cb.add(cil(0.012, 0.01, new THREE.MeshStandardMaterial({ color: 0x20c040, emissive: 0x20c040, emissiveIntensity: 0.8 }), 'y', [0.2, 0.168, -0.45]));
for (const x of [-0.14, 0.24]) cb.add(caixa(0.03, 0.2, 0.39, M.mesa, [x, 0.3, -0.655 - 0.0]));
cena.add(cb);
const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0.062, 0.0, 0.035), new THREE.Vector3(0.16, 0.02, 0.02), new THREE.Vector3(0.3, 0.12, 0.012), new THREE.Vector3(0.405, 0.2, 0.0), new THREE.Vector3(0.415, 0.24, -0.2), new THREE.Vector3(0.3, 0.3, -0.38), new THREE.Vector3(0.2, 0.3, -0.4)]);
const cabo = new THREE.Mesh(new THREE.TubeGeometry(curva, 60, 0.0075, 10), M.preto); cabo.castShadow = true; cena.add(cabo);
// eixos da base
const eixos = new THREE.AxesHelper(0.18); eixos.position.z = 0.0015; cena.add(eixos);

// ---------------------------------------------------------------------------
//  CENA DO PROCESSO INDUSTRIAL
//  O servidor envia uma lista declarativa de primitivas (src/processos/*.js) e
//  o estado dinâmico (din). Aqui só desenhamos: assim cada processo novo é
//  escrito em um único arquivo no servidor.
// ---------------------------------------------------------------------------
const grupoProc = new THREE.Group(); cena.add(grupoProc);
let cenaAtual = { serie: -1 }, gruposDin = {}, ledsDin = {}, esteirasDin = {}, refs = null, cordao = null;
function matDe(o) {
  const cor = new THREE.Color(o.cor || '#888');
  if (o.m === 'vidro') return new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: o.op || 0.3, roughness: 0.08, metalness: 0.1, depthWrite: false });
  if (o.m === 'metal') return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.38, metalness: 0.6, envMapIntensity: 1.4 });
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, metalness: 0.08 });
}
function rotulo(txt, escala = 1) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = '600 30px Segoe UI, Arial'; const w = Math.ceil(g.measureText(txt).width) + 28;
  c.width = w; c.height = 46;
  g.font = '600 30px Segoe UI, Arial'; g.fillStyle = 'rgba(20,24,28,.82)'; g.beginPath(); g.roundRect(0, 0, w, 46, 10); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, 14, 24);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.scale.set(w / 46 * 0.034 * escala, 0.034 * escala, 1); sp.renderOrder = 10;
  return sp;
}
function fazEsteira(o) {
  const g = new THREE.Group();
  g.position.set(o.o[0], o.o[1], 0); g.rotation.z = Math.atan2(o.dir[1], o.dir[0]);
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const x = c.getContext('2d'); x.fillStyle = '#1e2226'; x.fillRect(0, 0, 256, 32); x.strokeStyle = '#30363c'; x.lineWidth = 5;
  for (let u = 0; u < 256; u += 32) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, 32); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(o.comp / 0.14, 1);
  const correia = new THREE.Mesh(new THREE.PlaneGeometry(o.comp, o.larg), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  correia.position.set(o.comp / 2, 0, o.z + 0.001); correia.receiveShadow = true; g.add(correia);
  g.add(caixa(o.comp, 0.02, 0.05, M.mesa, [o.comp / 2, -o.larg / 2 - 0.01, o.z - 0.02]), caixa(o.comp, 0.02, 0.05, M.mesa, [o.comp / 2, o.larg / 2 + 0.01, o.z - 0.02]));
  g.add(caixa(o.comp, o.larg, o.z - 0.012, M.mesa, [o.comp / 2, 0, (o.z - 0.012) / 2]));
  for (const u of [0, o.comp]) g.add(cil(0.025, o.larg, M.tubo, 'y', [u, 0, o.z - 0.025]));
  g.add(cil(0.035, 0.09, new THREE.MeshStandardMaterial({ color: 0x2f6fa8, roughness: 0.5 }), 'y', [0, o.larg / 2 + 0.065, o.z - 0.025]));
  esteirasDin[o.id] = { tex, periodo: 0.14 };
  return g;
}
function montarCena(d) {
  for (const o of [...grupoProc.children]) { grupoProc.remove(o); o.traverse(x => { if (x.geometry) x.geometry.dispose(); }); }
  gruposDin = {}; ledsDin = {}; esteirasDin = {};
  for (const [, m] of pecas) cena.remove(m); pecas.clear();
  const alvo = (o) => { if (!o.g) return grupoProc; if (!gruposDin[o.g]) { gruposDin[o.g] = new THREE.Group(); grupoProc.add(gruposDin[o.g]); } return gruposDin[o.g]; };
  for (const o of d.lista) {
    let m = null;
    if (o.t === 'cx') m = new THREE.Mesh(new THREE.BoxGeometry(o.d[0], o.d[1], o.d[2]), matDe(o));
    else if (o.t === 'cil') { m = new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r, o.h, 32), matDe(o)); const piv = new THREE.Group(); m.rotation.set(o.e === 'z' ? Math.PI / 2 : 0, 0, o.e === 'x' ? Math.PI / 2 : 0); piv.add(m); m.castShadow = true; m = piv; }
    else if (o.t === 'led') { m = new THREE.Mesh(new THREE.SphereGeometry(o.r, 16, 12), new THREE.MeshStandardMaterial({ color: 0x33373b, emissive: new THREE.Color(o.cor), emissiveIntensity: 0, roughness: 0.3 })); ledsDin[o.id] = m; }
    else if (o.t === 'est') m = fazEsteira(o);
    else if (o.t === 'rot') m = rotulo(o.txt);
    else if (o.t === 'lin') { const pts = o.pts.map(p => new THREE.Vector3(...p)); if (o.fechado) pts.push(pts[0].clone()); m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: o.cor })); }
    if (!m) continue;
    if (o.t !== 'est' && o.t !== 'lin') { m.position.set(...o.p); if (o.rot) m.rotation.set(...o.rot); }
    if (o.t === 'cx') { m.castShadow = o.m !== 'vidro'; m.receiveShadow = true; }
    if (o.t === 'rot') m.userData.rotulo = true;
    alvo(o).add(m);
  }
  // pontos de referência do roteiro (esfera + nome)
  refs = new THREE.Group();
  for (const pt of d.pontos || []) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.005, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b8d })); e.position.set(...pt.p); refs.add(e);
    const r = rotulo(pt.nome, 0.62); r.position.set(pt.p[0], pt.p[1], pt.p[2] + 0.028); r.material.opacity = 0.9; refs.add(r);
  }
  grupoProc.add(refs);
  // cordão de cola (instâncias de pequenas esferas, presas ao gabarito)
  cordao = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0024, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.3 }), 3000);
  cordao.count = 0; cordao.frustumCulled = false; cordao.userData = { serie: -1, ult: null };
  (gruposDin.gab || grupoProc).add(cordao);
  cenaAtual = d;
}
let buscando = false;
async function conferirCena(serie) {
  if (buscando || serie === cenaAtual.serie) return;
  buscando = true;
  try { const d = await (await fetch('/api/cena')).json(); montarCena(d); } catch (e) { console.error(e); }
  buscando = false;
}
const mTmp = new THREE.Matrix4();
function atualizarProcesso(cel, tcp, dt) {
  conferirCena(cel.serieCena);
  const din = cel.din || {};
  for (const [id, g] of Object.entries(gruposDin)) { const d = din[id]; if (d && d.dp) g.position.set(d.dp[0], d.dp[1], d.dp[2]); if (d && d.vis !== undefined) g.visible = d.vis; }
  for (const [id, m] of Object.entries(ledsDin)) { const on = din[id] && din[id].on; m.material.emissiveIntensity = on ? 2.2 : 0; }
  for (const [id, e] of Object.entries(esteirasDin)) { const v = din[id] ? din[id].v : 0; if (v) e.tex.offset.x -= v * dt / e.periodo; }
  if (refs) { const chk = document.getElementById('chkRefs'); refs.visible = !chk || chk.checked; }
  const chkR = document.getElementById('chkRotulos');
  grupoProc.traverse(o => { if (o.userData.rotulo) o.visible = !chkR || chkR.checked; });
  // cordão de cola: acrescenta um ponto onde o bico está depositando
  if (cordao && din.cola) {
    const u = cordao.userData;
    if (u.serie !== din.cola.serie) { u.serie = din.cola.serie; cordao.count = 0; u.ult = null; }
    if (din.cola.ativo && cordao.count < 3000) {
      const g = cordao.parent.position, p = [tcp[0] - g.x, tcp[1] - g.y, tcp[2] - g.z - 0.0015];
      if (!u.ult || Math.hypot(p[0] - u.ult[0], p[1] - u.ult[1]) > 0.0016) {
        // preenche o trecho desde o último ponto (o estado chega a 30 Hz)
        const n = u.ult ? Math.min(12, Math.ceil(Math.hypot(p[0] - u.ult[0], p[1] - u.ult[1]) / 0.002)) : 1;
        for (let k = 1; k <= n && cordao.count < 3000; k++) {
          const f = k / n, a = u.ult || p;
          mTmp.makeTranslation(a[0] + (p[0] - a[0]) * f, a[1] + (p[1] - a[1]) * f, 0.0612);
          cordao.setMatrixAt(cordao.count++, mTmp);
        }
        cordao.instanceMatrix.needsUpdate = true; u.ult = p;
      }
    } else if (!din.cola.ativo) u.ult = null;
  }
}

// peças (caixas com as dimensões e a cor enviadas pelo servidor; "marca" = defeito visível no topo)
const pecas = new Map();
const geoPeca = new THREE.BoxGeometry(1, 1, 1);
const matMarca = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 });
function atualizarPecas(lista) {
  const vivas = new Set();
  for (const p of lista) {
    vivas.add(p.id);
    let m = pecas.get(p.id);
    if (!m) {
      m = new THREE.Group(); m.matrixAutoUpdate = false;
      const corpo = new THREE.Mesh(geoPeca, new THREE.MeshStandardMaterial({ color: p.cor, roughness: 0.5, metalness: 0.05 })); corpo.castShadow = true; corpo.receiveShadow = true; m.add(corpo);
      if (p.marca) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.002), matMarca), b = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.002), matMarca); a.rotation.z = 0.6; b.rotation.z = -0.5; b.position.set(0.006, 0.006, 0); const g = new THREE.Group(); g.add(a, b); m.add(g); m.userData.marca = g; }
      m.userData.corpo = corpo; m.userData.cor = p.cor;
      cena.add(m); pecas.set(p.id, m);
    }
    const u = m.userData;
    u.corpo.scale.set(p.d[0], p.d[1], p.d[2]);
    if (u.marca) u.marca.position.z = p.d[2] / 2 + 0.001;
    if (u.cor !== p.cor) { u.corpo.material.color.set(p.cor); u.corpo.material.metalness = 0.5; u.corpo.material.roughness = 0.3; u.cor = p.cor; }
    setM(m, K.poseParaMat(p.pose));
  }
  for (const [id, m] of pecas) if (!vivas.has(id)) { cena.remove(m); pecas.delete(id); }
}

// ---------------- câmeras ----------------
const CAMS = {
  geral: [[0.75, -1.45, 0.85], [-0.35, 0, 0.12]],
  frente: [[-0.35, -2.1, 0.55], [-0.35, 0, 0.2]],
  topo: [[-0.35, -0.01, 2.6], [-0.35, 0, 0]],
  garra: [[-0.05, -1.05, 0.6], [-0.43, 0, 0.12]],
};
let camAnim = null;
document.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => {
  const [p, t] = CAMS[b.dataset.cam];
  camAnim = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), k: 0 };
});

// ---------------- freedrive: arrastar o TCP ----------------
const ray = new THREE.Raycaster();
let arrasto = null, estado = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (!estado || !estado.freedriveAtivo) return;
  const r = canvas.getBoundingClientRect();
  const m = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(m, cam);
  const alvos = []; [...braco.elos, ...braco.reais].forEach(e => e.traverse(o => { if (o.isMesh) alvos.push(o); }));
  if (!ray.intersectObjects(alvos).length) return;
  const p = new THREE.Vector3(...estado.pose.slice(0, 3));
  const n = new THREE.Vector3(); cam.getWorldDirection(n);
  arrasto = { plano: new THREE.Plane().setFromNormalAndCoplanarPoint(n.negate(), p) };
  ctl.enabled = false; canvas.setPointerCapture(ev.pointerId);
});
canvas.addEventListener('pointermove', (ev) => {
  if (!arrasto) return;
  const r = canvas.getBoundingClientRect();
  const m = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(m, cam);
  const pt = new THREE.Vector3();
  if (ray.ray.intersectPlane(arrasto.plano, pt)) window.urCmd && window.urCmd('freedriveTcp', { pos: [pt.x, pt.y, Math.max(0.01, pt.z)] });
});
canvas.addEventListener('pointerup', () => { arrasto = null; ctl.enabled = true; });

// ---------------- laço ----------------
window.addEventListener('ur-estado', (ev) => { estado = ev.detail; });
let tAnt = performance.now();
function redimensionar() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
}
const leg = document.getElementById('leg3d');
function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.1, (t - tAnt) / 1000); tAnt = t;
  redimensionar();
  if (camAnim) {
    camAnim.k = Math.min(1, camAnim.k + dt * 1.6);
    const s = camAnim.k * camAnim.k * (3 - 2 * camAnim.k);
    cam.position.lerpVectors(camAnim.p0, camAnim.p1, s); ctl.target.lerpVectors(camAnim.t0, camAnim.t1, s);
    if (camAnim.k >= 1) camAnim = null;
  }
  ctl.update();
  if (estado) {
    const ab = estado.celula ? estado.celula.abertura : 1;
    posicionarBraco(braco, estado.q, estado.tcpOffset, ab);
    fantasma.elos.forEach(e => { e.visible = !!estado.modoSimulacao; });
    if (estado.modoSimulacao) posicionarBraco(fantasma, estado.qSim, estado.tcpOffset, ab);
    else fantasma.reais.forEach(r => { r.visible = false; });
    if (estado.celula) { atualizarProcesso(estado.celula, estado.pose, dt); atualizarPecas(estado.celula.pecas); }
    lampMat.forEach((m, i) => { const on = estado.io.do[i]; m.emissiveIntensity = on ? 1.6 : 0.0; m.opacity = on ? 1 : 0.55; });
    feixeMat.opacity = estado.salvaguarda ? 0.85 : 0.0;
    const p = estado.pose, d = 180 / Math.PI;
    leg.innerHTML = `TCP  X ${(p[0] * 1000).toFixed(1)}  Y ${(p[1] * 1000).toFixed(1)}  Z ${(p[2] * 1000).toFixed(1)} mm<br>` +
      `     RX ${p[3].toFixed(4)}  RY ${p[4].toFixed(4)}  RZ ${p[5].toFixed(4)} rad<br>` +
      `q    ${estado.q.map(v => (v * d).toFixed(1).padStart(7)).join('')} °` +
      (estado.freedriveAtivo ? '<br><b style="color:#6cb8ff">FREEDRIVE: arraste o braço com o mouse</b>' : '') +
      (estado.celula ? `<br>Peças produzidas: ${estado.celula.produzidas}` : '');
  }
  renderer.render(cena, cam);
}
requestAnimationFrame(quadro);
