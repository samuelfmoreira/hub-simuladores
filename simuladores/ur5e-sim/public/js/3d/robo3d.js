/*
 * Braço UR5e na vista 3D.
 *  - Malhas oficiais do pacote "ur_description" da Universal Robots (BSD-3,
 *    ver public/modelos/ur5e/LICENSE-ur_description.txt), posicionadas pela
 *    cadeia URDF oficial — a mesma cinemática DH do controlador simulado.
 *  - Ferramentas: garra paralela elétrica e dispensador de cola.
 *  - Marcador do TCP (Ponto Central da Ferramenta): pequeno triedro X/Y/Z.
 */
import { THREE, K, PI, cx, cil, esfera, tubo, parafuso, grupo, setM, semAO, semSombra } from './base.js';
import { MAT, plastico } from './materiais.js';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';

function rpyMat(x, y, z, r, p, w) {
  const cr = Math.cos(r), sr = Math.sin(r), cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(w), sy = Math.sin(w);
  return [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr, x, sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr, y, -sp, cp * sr, cp * cr, z, 0, 0, 0, 1];
}
const URDF_JUNTAS = [[0, 0, 0.1625, 0, 0, 0], [0, 0, 0, PI / 2, 0, 0], [-0.425, 0, 0, 0, 0, 0], [-0.3922, 0, 0.1333, 0, 0, 0], [0, -0.0997, 0, PI / 2, 0, 0], [0, 0.0996, 0, PI / 2, PI, PI]].map(j => rpyMat(...j));
const MALHAS = [
  ['base', [0, 0, 0, 0, 0, PI]], ['shoulder', [0, 0, 0, 0, 0, PI]], ['upperarm', [0, 0, 0.138, PI / 2, 0, -PI / 2]], ['forearm', [0, 0, 0.007, PI / 2, 0, -PI / 2]],
  ['wrist1', [0, 0, -0.127, PI / 2, 0, 0]], ['wrist2', [0, 0, -0.0997, 0, 0, 0]], ['wrist3', [0, -0.0005, -0.0989, PI / 2, 0, 0]],
];
// Acabamentos do e-Series: carcaças das juntas em alumínio pintado, tubos em alumínio anodizado,
// tampas azuis em plástico e anéis de vedação pretos.
const MAT_UR = {
  JointGrey: new THREE.MeshPhysicalMaterial({ color: 0xb4b9be, roughness: 0.5, metalness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 1.2 }),
  LinkGrey: new THREE.MeshStandardMaterial({ color: 0xe1e4e7, roughness: 0.3, metalness: 0.88, envMapIntensity: 1.5 }),
  URBlue: new THREE.MeshPhysicalMaterial({ color: 0x74aad2, roughness: 0.38, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.3, envMapIntensity: 1.2 }),
  Black: new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.78, metalness: 0.05 }),
};
const MAT_FANTASMA = new THREE.MeshStandardMaterial({ color: 0x5fb3ff, transparent: true, opacity: 0.28, depthWrite: false });

// Recalcula as normais das malhas oficiais com "vinco": superfícies curvas ficam lisas (sem o
// facetado do arquivo original) e as quinas de verdade continuam marcadas.
function suavizar(geo, graus = 42) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, lim = Math.cos(graus * PI / 180);
  const fn = new Float32Array(n * 3), fa = new Float32Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    b.sub(a); c.sub(a); b.cross(c);                       // normal da face, com módulo = 2 x área (peso)
    const m = b.length() || 1;
    for (let k = 0; k < 3; k++) { const o = (i + k) * 3; fa[o] = b.x; fa[o + 1] = b.y; fa[o + 2] = b.z; fn[o] = b.x / m; fn[o + 1] = b.y / m; fn[o + 2] = b.z / m; }
  }
  const mapa = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 2e4) + '_' + Math.round(p.getY(i) * 2e4) + '_' + Math.round(p.getZ(i) * 2e4); let l = mapa.get(k); if (!l) mapa.set(k, l = []); l.push(i); }
  const out = new Float32Array(n * 3);
  for (const l of mapa.values()) for (const i of l) {
    let x = 0, y = 0, z = 0; const io = i * 3;
    for (const j of l) { const jo = j * 3; if (fn[io] * fn[jo] + fn[io + 1] * fn[jo + 1] + fn[io + 2] * fn[jo + 2] >= lim) { x += fa[jo]; y += fa[jo + 1]; z += fa[jo + 2]; } }
    const m = Math.hypot(x, y, z) || 1; out[io] = x / m; out[io + 1] = y / m; out[io + 2] = z / m;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
const M = {
  carcaca: MAT_UR.JointGrey, tubo: MAT_UR.LinkGrey, anel: MAT_UR.URBlue, preto: MAT_UR.Black,
  corpo: new THREE.MeshPhysicalMaterial({ color: 0x2b2f34, metalness: 0.75, roughness: 0.38, clearcoat: 0.2 }),
  dedo: MAT.aco, almofada: MAT.borracha,
};

// ---------- garra paralela elétrica genérica (curso de 0 a 71 mm entre as sapatas) ----------
function criarGarra() {
  const g = new THREE.Group();
  g.add(cil(0.0315, 0.008, MAT.aluminio, 'z', [0, 0, 0.004], 40));                       // flange ISO 9409-1-50
  for (let k = 0; k < 4; k++) g.add(parafuso(MAT.acoEscuro, [0.025 * Math.cos(k * PI / 2 + PI / 4), 0.025 * Math.sin(k * PI / 2 + PI / 4), 0.008], 0.003, 0.002));
  g.add(cil(0.027, 0.012, M.corpo, 'z', [0, 0, 0.014], 40));
  g.add(cx(0.078, 0.05, 0.058, M.corpo, [0, 0, 0.049], 0.006));                           // corpo
  g.add(cx(0.0795, 0.036, 0.03, MAT.aluminio, [0, 0, 0.05], 0.002));                      // tampas laterais em alumínio
  g.add(cx(0.05, 0.0515, 0.012, MAT.plasticoPreto, [0, 0, 0.064], 0.002));                // janela de serviço
  const led = cx(0.03, 0.052, 0.003, new THREE.MeshStandardMaterial({ color: 0x0c2a14, emissive: 0x2cff7a, emissiveIntensity: 1.6 }), [0, 0, 0.033]);
  g.add(semSombra(led));
  g.add(cx(0.094, 0.022, 0.009, MAT.aco, [0, 0, 0.0825]));                                // guia linear
  g.add(cx(0.094, 0.006, 0.003, MAT.acoEscuro, [0, 0, 0.0875]));
  // conector M8 e cabo até a entrada de E/S da ferramenta (no punho 3)
  g.add(cil(0.0065, 0.016, MAT.aco, 'y', [0.024, -0.031, 0.036], 14));
  g.add(tubo([[0.024, -0.04, 0.036], [0.026, -0.052, 0.03], [0.03, -0.055, 0.008], [0.03, -0.05, -0.02], [0.026, -0.044, -0.034]], 0.0028, MAT.cabo, 24));
  const fazDedo = (lado) => {
    const d = new THREE.Group();
    d.add(cx(0.016, 0.026, 0.014, M.corpo, [0, 0, -0.0345], 0.002));                      // carro sobre a guia
    d.add(cx(0.012, 0.022, 0.062, M.dedo, [0, 0, 0], 0.0015));                            // dedo
    d.add(cx(0.003, 0.02, 0.032, M.almofada, [-lado * 0.0065, 0, 0.013]));                // sapata de borracha
    return d;
  };
  const d1 = fazDedo(1), d2 = fazDedo(-1);
  g.add(d1, d2);
  return { g, d1, d2 };
}

// ---------- dispensador de cola (TCP na ponta do bico, a 160 mm da flange) ----------
function criarDispensador() {
  const g = new THREE.Group();
  g.add(cil(0.0315, 0.008, MAT.aluminio, 'z', [0, 0, 0.004], 40));
  g.add(cx(0.058, 0.05, 0.02, M.corpo, [0, 0, 0.018], 0.003));                            // suporte
  g.add(cx(0.036, 0.03, 0.034, MAT.aluminio, [0, 0.008, 0.045], 0.002));                  // válvula dosadora
  g.add(cil(0.0045, 0.012, MAT.latao, 'y', [0, 0.029, 0.05], 10));                         // conexão pneumática
  g.add(tubo([[0, 0.036, 0.05], [0.004, 0.05, 0.04], [0.012, 0.052, 0.0], [0.014, 0.046, -0.035]], 0.0025, new THREE.MeshStandardMaterial({ color: 0x2a6fd0, roughness: 0.5 }), 20));
  const seringa = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f6, transparent: true, opacity: 0.45, roughness: 0.08, depthWrite: false });
  g.add(cil(0.012, 0.064, new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.35 }), 'z', [0, 0, 0.098], 24));   // adesivo dentro do cartucho
  g.add(semAO(cil(0.0155, 0.078, seringa, 'z', [0, 0, 0.101], 28)));                      // cartucho transparente
  g.add(cil(0.019, 0.006, MAT.plasticoPreto, 'z', [0, 0, 0.064], 24));                    // abraçadeiras
  g.add(cil(0.0175, 0.005, MAT.plasticoPreto, 'z', [0, 0, 0.12], 24));
  g.add(cil(0.0155, 0.004, MAT.plasticoCinza, 'z', [0, 0, 0.1385], 24, 0.006));           // ombro do cartucho
  g.add(cil(0.0045, 0.008, plastico('#e28a1c'), 'z', [0, 0, 0.1445], 14));                // conexão luer
  g.add(cil(0.0026, 0.0115, MAT.cromado, 'z', [0, 0, 0.15425], 12, 0.0009));              // agulha cônica
  g.visible = false;
  return g;
}

// ---------- marcador do TCP: triedro X (vermelho), Y (verde), Z (azul) ----------
function criarMarcadorTcp() {
  const g = new THREE.Group();
  const eixo = (cor, e) => { const m = cil(0.0011, 0.03, new THREE.MeshBasicMaterial({ color: cor }), e, [e === 'x' ? 0.015 : 0, e === 'y' ? 0.015 : 0, e === 'z' ? 0.015 : 0], 8); return m; };
  g.add(eixo(0xff4040, 'x'), eixo(0x30d050, 'y'), eixo(0x3a8cff, 'z'));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.0026, 12, 8), new THREE.MeshBasicMaterial({ color: 0x3a8cff })));
  semSombra(g); semAO(g);
  return g;
}

function criarBraco(cena, fantasma) {
  const elos = [];
  for (let i = 0; i <= 6; i++) { const g = new THREE.Group(); g.matrixAutoUpdate = false; elos.push(g); cena.add(g); }
  const reais = MALHAS.map(() => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; cena.add(g); return g; });
  // modelo simplificado (só aparece se as malhas oficiais não carregarem)
  const simples = new THREE.Group();
  const j = (r, a, b, e, p) => cil(r, Math.abs(b - a), M.carcaca, e, e === 'z' ? [p[0], p[1], (a + b) / 2] : [p[0], (a + b) / 2, p[2]], 36);
  const s = [grupo(null, j(0.064, 0, 0.092, 'z', [0, 0, 0])), grupo(null, j(0.0625, -0.075, 0, 'y', [0, 0, 0]), j(0.0625, -0.066, 0.068, 'z', [0, 0, 0])),
    grupo(null, j(0.0625, 0.072, 0.2, 'z', [0.425, 0, 0]), cil(0.0445, 0.318, M.tubo, 'x', [0.2125, 0, 0.138]), j(0.054, 0.062, 0.196, 'z', [0, 0, 0])),
    grupo(null, j(0.054, -0.052, 0.058, 'z', [0.3922, 0, 0]), cil(0.037, 0.31, M.tubo, 'x', [0.196, 0, 0.007]), j(0.0445, -0.042, 0.088, 'z', [0, 0, 0])),
    grupo(null, j(0.0445, -0.044, 0.044, 'y', [0, 0, 0]), j(0.0445, 0, 0.054, 'z', [0, 0, 0])), grupo(null, j(0.0445, -0.044, 0.044, 'y', [0, 0, 0]), j(0.0445, 0, 0.086, 'z', [0, 0, 0]))];
  s.forEach((x, i) => elos[i].add(x));
  const garra = criarGarra(), disp = criarDispensador(), tcp = criarMarcadorTcp();
  elos[6].add(garra.g, disp, tcp);
  const b = { elos, reais, simples: s, d1: garra.d1, d2: garra.d2, garra: garra.g, disp, tcp, carregado: false, fantasma };
  if (fantasma) { elos.forEach(e => e.traverse(o => { if (o.isMesh) { o.material = MAT_FANTASMA; o.castShadow = false; } })); elos.forEach(semAO); }
  return b;
}

export function criarRobo(cena) {
  const braco = criarBraco(cena, false), fantasma = criarBraco(cena, true);
  fantasma.elos.forEach(e => { e.visible = false; });
  (async () => {
    const loader = new ColladaLoader();
    const aviso = console.warn; console.warn = () => {};                 // o loader avisa sobre Z_UP (tratado abaixo)
    try {
      const cenas = await Promise.all(MALHAS.map(([nome]) => loader.loadAsync(`modelos/ur5e/${nome}.dae`)));
      cenas.forEach((col, i) => {
        const obj = col.scene; obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true);   // mantém Z para cima, metros
        obj.traverse(o => { if (o.isMesh) o.geometry = suavizar(o.geometry); });
        const mk = (fant) => {
          const copia = obj.clone(true);
          copia.traverse(o => {
            if (!o.isMesh) return;
            const troca = (m) => fant ? MAT_FANTASMA : (MAT_UR[Object.keys(MAT_UR).find(k => (m.name || '').includes(k))] || MAT_UR.JointGrey);
            o.material = Array.isArray(o.material) ? o.material.map(troca) : troca(o.material);
            o.castShadow = !fant; o.receiveShadow = !fant;
            if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
            if (fant) o.userData.semAO = true;
          });
          const off = new THREE.Group(); off.matrixAutoUpdate = false; setM(off, rpyMat(...MALHAS[i][1])); off.add(copia);
          return off;
        };
        braco.reais[i].add(mk(false)); fantasma.reais[i].add(mk(true));
      });
      for (const b of [braco, fantasma]) { b.carregado = true; b.simples.forEach(x => { x.visible = false; }); }
      // os 4 parafusos M8 da base, nos rebaixos da flange (círculo de furação de 132 mm)
      for (let k = 0; k < 4; k++) { const an = PI / 4 + k * PI / 2; braco.reais[0].add(cil(0.0062, 0.008, MAT.acoEscuro, 'z', [0.0658 * Math.cos(an), 0.0658 * Math.sin(an), 0.0202], 14)); braco.reais[0].add(semSombra(cil(0.0034, 0.002, MAT.breu, 'z', [0.0658 * Math.cos(an), 0.0658 * Math.sin(an), 0.0236], 6))); }
      document.body.dataset.modelo = 'oficial';
    } catch (e) { console.error('Modelo 3D oficial não carregou; usando o modelo simplificado.', e); document.body.dataset.modelo = 'simplificado'; }
    console.warn = aviso;
  })();

  function posicionar(b, q, tcpOff, abertura, ferramenta, visivel) {
    const fk = K.direta(q);
    for (let i = 0; i <= 6; i++) { setM(b.elos[i], fk.frames[i]); b.elos[i].visible = visivel; }
    if (b.carregado) {
      let T = K.ident();
      b.reais[0].visible = visivel; setM(b.reais[0], T);
      for (let i = 0; i < 6; i++) { T = K.mul(K.mul(T, URDF_JUNTAS[i]), rpyMat(0, 0, 0, 0, 0, q[i])); b.reais[i + 1].visible = visivel; setM(b.reais[i + 1], T); }
    }
    const zt = tcpOff ? tcpOff[2] : 0.145;
    const meio = 0.012 + 0.031 * abertura;          // mesma conta do servidor (src/celula.js)
    b.d1.position.set(meio, 0, 0.121); b.d2.position.set(-meio, 0, 0.121);
    b.tcp.position.set(tcpOff ? tcpOff[0] : 0, tcpOff ? tcpOff[1] : 0, zt);
    const ehDisp = ferramenta === 'dispensador';
    b.garra.visible = !ehDisp; b.disp.visible = ehDisp;
  }
  return {
    braco, fantasma,
    atualizar(estado, mostrarTcp) {
      const ab = estado.celula ? estado.celula.abertura : 1, f = estado.celula ? estado.celula.ferramenta : 'garra';
      posicionar(braco, estado.q, estado.tcpOffset, ab, f, true);
      braco.tcp.visible = mostrarTcp;
      posicionar(fantasma, estado.qSim, estado.tcpOffset, ab, f, !!estado.modoSimulacao);
      fantasma.tcp.visible = false;
    },
    malhas() { const a = []; [...braco.elos, ...braco.reais].forEach(e => e.traverse(o => { if (o.isMesh) a.push(o); })); return a; },
  };
}
