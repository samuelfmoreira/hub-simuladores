// Planta piloto de controle PID — cena 3D. Escala: 1 unidade = 1 metro. Y para cima. A mesma cena serve à tela do PC e ao óculos.
//   TQ-01 (reservatório) → B-01 + motor → PT-01 → filtro Y → FIT-01 → FV-01 → TQ-02 (LT-01, LT-02, LSH, LSL) → HV-01 → TQ-03 (aquecedor) → TT-01 → resfriador → TQ-01
// Peças com medidas de norma (flanges ASME B16.5, bomba ISO 2858, válvulas) vêm de industria3d.js; os instrumentos são modelados aqui.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { criarAmbiente } from './ambiente.js';
import { criarIndustria } from './industria3d.js';
import { criarMotor } from './motor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');
export const VISTAS = {
  geral: [[0.2, 1.9, 5.4], [0.45, 0.95, 0]], bomba: [[-1.75, 0.95, 1.75], [-1.2, 0.35, 0.45]], linha: [[-0.1, 1.55, 1.9], [-0.05, 1.1, 0.45]],
  valvula: [[0.62, 1.55, 1.45], [0.52, 1.25, 0.45]], tanque: [[1.9, 1.75, 1.9], [1.15, 1.25, 0.2]], aquecedor: [[0.9, 1.25, -2.0], [0.35, 0.55, -0.45]],
  painel: [[2.35, 1.45, 1.9], [2.35, 1.2, 0]], cima: [[0.4, 5.2, 0.6], [0.4, 0, 0]],
};

export function criarCena(canvas, aoClicar = () => {}, vr = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2026); scene.fog = new THREE.Fog(0xaab3b9, 22, 60);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.6;
  const cam = new THREE.PerspectiveCamera(42, 1, 0.03, 80); cam.position.set(...VISTAS.geral[0]);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.25; ctl.maxDistance = 9; ctl.maxPolarAngle = Math.PI * 0.52; ctl.target.set(...VISTAS.geral[1]); ctl.enabled = !vr;
  const sol = new THREE.DirectionalLight(0xfff6ea, 2.4); sol.position.set(2.5, 6, 3.5); sol.target.position.set(0.3, 0.6, 0); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.2, right: 3.4, top: 3, bottom: -2.4, near: 1, far: 14 }); sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.012;
  const frio = new THREE.DirectionalLight(0x9cc0ff, 0.45); frio.position.set(-3, 2, -2);
  scene.add(sol, sol.target, frio, new THREE.HemisphereLight(0xe8eff7, 0x5a6064, 0.7));

  const op = { etiquetas: true, raioX: false, qualidade: 'auto' };
  let R = null, sujo = true, pausado = false, carregou = false, fps = 60, tTela = 0, anim = 0, tAnt = performance.now(), tBaixo = 0, avisou = false;
  const marcar = () => { sujo = true; };
  const I = criarIndustria(THREE), { M } = I;
  const S = (o) => new THREE.MeshStandardMaterial(o), F = (o) => new THREE.MeshPhysicalMaterial(o);
  const m = {
    inox: S({ color: 0xd3d8dc, metalness: 0.95, roughness: 0.26 }), inoxEsc: S({ color: 0xb9c0c6, metalness: 0.9, roughness: 0.38, side: THREE.DoubleSide }),
    tuboAgua: I.tinta(0x1f8a4c, { bumpScale: 0.1 }), estrutura: S({ color: 0x35506f, metalness: 0.45, roughness: 0.55 }), base: S({ color: 0x2c3238, metalness: 0.5, roughness: 0.6 }),
    azulSmar: F({ color: 0x1d5fae, metalness: 0.3, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 }), preto: S({ color: 0x15181b, metalness: 0.2, roughness: 0.6 }),
    amareloVega: F({ color: 0xf2c300, metalness: 0.05, roughness: 0.45, clearcoat: 0.4 }), cinzaVega: S({ color: 0x4b5157, metalness: 0.15, roughness: 0.55 }), plasticoClaro: S({ color: 0xe6e8ea, metalness: 0.05, roughness: 0.5 }),
    acrilico: F({ color: 0xffffff, metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    agua: F({ color: 0x3f9be0, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.62, depthWrite: false }), aguaSup: S({ color: 0x8ccbf5, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.85 }),
    armario: S({ color: 0xd9dbd8, metalness: 0.3, roughness: 0.5 }), vidro: F({ color: 0xcfe3ee, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false }),
    piso: S({ color: 0x70787d, metalness: 0.05, roughness: 0.75 }), parede: S({ color: 0xc9cfd2, metalness: 0, roughness: 0.92 }), faixa: S({ color: 0xf0c000, metalness: 0, roughness: 0.7 }),
    resist: S({ color: 0x8a5a3a, metalness: 0.8, roughness: 0.45, emissive: 0xff4a10, emissiveIntensity: 0 }), isol: S({ color: 0xcfd4d9, metalness: 0.9, roughness: 0.34 }),
    aleta: S({ color: 0xaeb5ba, metalness: 0.85, roughness: 0.4 }), cobre: S({ color: 0xb8693a, metalness: 0.85, roughness: 0.4 }), verde: S({ color: 0x1c7a43, metalness: 0.2, roughness: 0.5 }),
    particula: new THREE.MeshBasicMaterial({ color: 0xbfe6ff }), cabo: S({ color: 0x1b1e21, metalness: 0.1, roughness: 0.7 }), eletroduto: S({ color: 0x9aa1a6, metalness: 0.8, roughness: 0.4 }),
  };
  const RAIO_X = [];                                                // materiais que ficam translúcidos no Raio-X
  const raioX = (mat) => { const c = mat.clone(); RAIO_X.push(c); return c; };
  const malha = (g, mt, sombra = true) => { const o = new THREE.Mesh(g, mt); o.castShadow = sombra; o.receiveShadow = true; return o; };
  const cx = (w, h, d, mt, x = 0, y = 0, z = 0) => { const o = malha(new THREE.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); return o; };
  const cil = (r, h, mt, seg = 32, r2 = r) => malha(new THREE.CylinderGeometry(r2, r, h, seg), mt);
  const emXe = (o) => { o.rotation.z = -Math.PI / 2; return o; }, emZe = (o) => { o.rotation.x = Math.PI / 2; return o; };
  const em = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const clicaveis = [], etiquetas = [], telas = [];
  const clic = (o, dados) => { o.traverse((f) => { if (f.isMesh) { f.userData.clique = dados; clicaveis.push(f); } }); return o; };
  const etq = (tag, pos, valor, id) => etiquetas.push({ tag, pos, valor, id });
  /** Visor de instrumento: uma textura de canvas redesenhada quando o texto muda. */
  function visor(w, h, desenhar, pxw = 256) {
    const c = document.createElement('canvas'); c.width = pxw; c.height = Math.round(pxw * h / w); const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); const tl = { ant: '', desenhar: (R) => { const s = desenhar(g, c.width, c.height, R); if (s !== tl.ant) { tl.ant = s; t.needsUpdate = true; return true; } return false; } }; telas.push(tl); return o;
  }
  const lcd = (linhas) => (g, W, H, R) => { if (!R) return ''; const tx = linhas(R), s = tx.join('|'); g.fillStyle = '#b9c7a3'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c2418'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.46)}px "Consolas", monospace`; g.fillText(tx[0], W / 2, H * 0.36); g.font = `600 ${Math.round(H * 0.2)}px Arial`; g.fillText(tx[1] || '', W / 2, H * 0.8); return s; };

  // ================================================================ galpão industrial (cenário em volta da planta: ver ambiente.js)
  const amb = criarAmbiente(THREE, scene, I, { leve: !!(vr && vr.leve) });
  // ================================================================ skid (base e estrutura)
  const skid = new THREE.Group(); scene.add(skid);
  { skid.add(cx(3.3, 0.08, 1.5, m.base, 0.05, 0.04, 0));
    for (const z of [-0.72, 0.72]) skid.add(cx(3.3, 0.1, 0.06, m.estrutura, 0.05, 0.05, z));
    for (const x of [-1.6, 1.7]) skid.add(cx(0.06, 0.1, 1.5, m.estrutura, x, 0.05, 0)); }
  const R1 = 0.0167, YL = 1.15, ZL = 0.45;                         // tubo de 1" e a linha de recalque na frente do skid

  // ================================================================ TQ-01 reservatório (inox, 200 L)
  const TQ1 = { x: -1.1, z: -0.25, r: 0.32, y0: 0.3, h: 0.65 };
  { const g = new THREE.Group(); g.position.set(TQ1.x, 0, TQ1.z); skid.add(g);
    const costado = raioX(m.inoxEsc); const c = malha(new THREE.CylinderGeometry(TQ1.r, TQ1.r, TQ1.h, 48, 1, true), costado); c.position.y = TQ1.y0 + TQ1.h / 2; g.add(c);
    const fundo = I.torno([[0, 0], [TQ1.r * 0.5, 0.005], [TQ1.r * 0.9, 0.03], [TQ1.r, 0.07]], costado, 48); fundo.position.y = TQ1.y0 - 0.07; g.add(fundo);
    const tampa = I.torno([[TQ1.r + 0.012, 0], [TQ1.r + 0.012, 0.012], [TQ1.r * 0.6, 0.03], [0, 0.035]], m.inox, 48); tampa.position.y = TQ1.y0 + TQ1.h; g.add(tampa);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, p = cx(0.045, TQ1.y0 - 0.04, 0.045, m.estrutura, Math.cos(a) * (TQ1.r - 0.03), (TQ1.y0 - 0.04) / 2 + 0.08, Math.sin(a) * (TQ1.r - 0.03)); g.add(p); }
    const ag = malha(new THREE.CylinderGeometry(TQ1.r - 0.006, TQ1.r - 0.006, 1, 40), m.agua, false); g.add(ag); TQ1.agua = ag; ag.visible = false;
    const pl = I.placa(['TQ-01', 'Reservatório', '200 L · AISI 304'], 0.2, 0.1); pl.position.set(0, TQ1.y0 + 0.42, TQ1.r + 0.004); g.add(pl);
    clic(c, { tag: 'TQ-01', nome: 'Reservatório', txt: 'Tanque de inox com a água da planta. Recebe o retorno do resfriador e o ladrão do TQ-02. A bomba aspira daqui.' });
    etq('TQ-01', V(TQ1.x, TQ1.y0 + TQ1.h + 0.12, TQ1.z), (R) => `${br(R.t1, 1)} °C`, 'tq1'); }

  // ================================================================ B-01 bomba centrífuga + motor (eixo em X; sucção em -X)
  const BX = -1.25, BZ = ZL, vivo = { giro: 0 };
  const bomba = I.bomba({ monobloco: true, medidas: [25, 20, 75.5, 296, 100, 141.5, 46, 100, 70, 190, 150, 19], rotor: 110, rFlange: 0.055, cor: 0x1f4f8f, base: false, tag: 'B-01', placa: ['B-01', 'Q 2,4 m³/h  H 20 m', '1710 rpm'], placaEm: [0.2, 0.062, 0.062], placaGira: [-0.78, 0, 0] });
  { const g = new THREE.Group(); g.position.set(BX, 0.18, BZ); g.add(bomba.g); skid.add(g); skid.add(cx(0.95, 0.1, 0.36, m.base, BX + 0.28, 0.13, BZ));
    criarMotor().then((mt) => { vivo.motor = mt; mt.grupo.rotation.y = Math.PI; mt.grupo.position.set(bomba.xMotor + 0.031, bomba.hEixo, 0); g.add(mt.grupo); mt.grupo.traverse((o) => { if (o.isMesh) { o.userData.clique = INFO.motor; clicaveis.push(o); } }); mt.raioX(op.raioX); marcar(); }).catch((e) => console.error('motor 3D não carregou: ' + e.message)).finally(() => { carregou = true; });
    clic(bomba.g, { tag: 'B-01', nome: 'Bomba centrífuga', txt: 'Bomba centrífuga com motor de 1,5 kW, 4 polos, acionada pelo inversor CFW500. Pressão e vazão seguem as leis de afinidade: pressão com o quadrado da rotação.' });
    etq('B-01', V(BX + 0.1, 0.62, BZ), (R) => `${br(R.inv.f, 1)} Hz · ${R.inv.rpm} rpm`, 'b01'); }
  const INFO = { motor: { tag: 'M-01', nome: 'Motor de indução 1,5 kW', txt: 'Motor trifásico de gaiola, 4 polos, 380 V, 4,3 A, 1710 rpm. No Raio-X aparecem o rotor e o estator.' } };
  const yDesc = 0.18 + bomba.hEixo + bomba.h2;                      // face da descarga da bomba

  // ================================================================ tubulação (verde: água, NBR 6493)
  const tubos = new THREE.Group(); skid.add(tubos); const mTubo = raioX(m.tuboAgua);
  const T = (pts, r = R1, o) => { const g = I.tubo(pts, r, mTubo, o); tubos.add(g); return g; };
  // sucção: fundo do TQ-01 → bomba
  T([V(TQ1.x, TQ1.y0 - 0.07, TQ1.z), V(TQ1.x, 0.18 + bomba.hEixo, TQ1.z), V(TQ1.x - 0.45, 0.18 + bomba.hEixo, TQ1.z), V(TQ1.x - 0.45, 0.18 + bomba.hEixo, BZ), V(BX - bomba.a, 0.18 + bomba.hEixo, BZ)], R1 * 1.2);
  // recalque: bomba ↑ linha → PT-01 → filtro → FIT-01 → FV-01 → ↑ → TQ-02
  const TQ2 = { x: 1.15, z: 0.15, r: 0.15, y0: 0.9, h: 0.8 }, yTopo = TQ2.y0 + TQ2.h;
  const X = { pt: -0.85, filtro: -0.52, fit: -0.1, fv: 0.52 };
  T([V(BX, yDesc, BZ), V(BX, YL, BZ), V(X.filtro - 0.09, YL, BZ)]);
  T([V(X.filtro + 0.09, YL, BZ), V(X.fit - 0.1, YL, BZ)]); T([V(X.fit + 0.1, YL, BZ), V(X.fv - 0.092, YL, BZ)]);
  T([V(X.fv + 0.092, YL, BZ), V(0.9, YL, BZ), V(0.9, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, TQ2.z), V(TQ2.x - 0.06, yTopo + 0.03, TQ2.z)]);
  for (const x of [-0.3, 0.2, 0.75]) { const s = I.suporte(YL - 0.08, R1, { sapata: false }); s.position.set(x, 0.08, BZ); s.scale.set(0.6, 1, 0.6); tubos.add(s); }
  // filtro Y
  { const f = I.filtroY(25, {}).g; f.position.set(X.filtro, YL, BZ); f.scale.setScalar(0.72); skid.add(f); clic(f, { tag: 'FY', nome: 'Filtro Y', txt: 'Segura partículas antes do medidor e da válvula. Entupido, aumenta a perda de carga da linha (falha 11).' }); }

  // ================================================================ transmissor Smar (carcaça de dois compartimentos, azul)
  function transmissorSmar(linhas, dados) {
    const g = new THREE.Group(), corpo = emZe(cil(0.047, 0.11, m.azulSmar, 36)); g.add(corpo);
    for (const s of [-1, 1]) { const t = emZe(I.torno([[0, 0], [0.05, 0], [0.052, 0.006], [0.052, 0.02], [0.046, 0.026], [0, 0.026]], m.azulSmar, 36)); t.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; t.position.z = s * 0.055; g.add(t); }
    const vd = emZe(cil(0.036, 0.003, m.vidro, 28)); vd.position.z = 0.0825; g.add(vd);
    const tela = visor(0.05, 0.028, lcd(linhas), 200); tela.position.z = 0.081; g.add(tela, em(emZe(cil(0.04, 0.002, m.preto, 28)), 0, 0, 0.0795));
    const pesc = cil(0.016, 0.05, m.inox, 20); pesc.position.y = -0.07; g.add(pesc);
    for (const sx of [-1, 1]) { const b = emXe(cil(0.011, 0.02, m.inox, 6)); b.position.set(sx * 0.055, 0.005, 0); g.add(b); }                // entradas de eletroduto 1/2" NPT
    const pl = I.placa(['smar'], 0.03, 0.012, '#e8ebee'); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.0475, 0); g.add(pl);
    return clic(g, dados);
  }
  // PT-01: LD301 manométrico numa tomada com válvula de bloqueio
  { const g = new THREE.Group(); g.position.set(X.pt, YL, BZ); skid.add(g);
    g.add(em(cil(0.008, 0.14, m.inox, 14), 0, 0.085, 0), em(cx(0.03, 0.03, 0.03, m.inox), 0, 0.09, 0), em(cx(0.05, 0.006, 0.012, m.preto), 0.02, 0.112, 0));
    const cel = cx(0.07, 0.06, 0.05, m.inox, 0, 0.185, 0); g.add(cel); const tx = transmissorSmar((R) => [br(R.tx.PT.pv, 2), 'bar'], { tag: 'PT-01', id: 'PT', nome: 'Transmissor de pressão Smar LD301', txt: 'Mede a pressão no recalque da bomba, 0 a 4 bar = 4 a 20 mA. É a PV do PIC-01.' }); tx.position.set(0, 0.285, 0); g.add(tx);
    etq('PT-01', V(X.pt, YL + 0.42, BZ), (R) => `${br(R.tx.PT.pv, 2)} bar`, 'PT'); }
  // manômetro local no recalque
  const mano = I.manometro(0.04, true, { fim: 4, un: 'bar' }); mano.g.position.set(X.pt + 0.17, YL + R1, BZ); skid.add(mano.g);

  // ================================================================ FIT-01 medidor de vazão eletromagnético (corpo flangeado + cabeça)
  { const g = new THREE.Group(); g.position.set(X.fit, YL, BZ); skid.add(g); const az = F({ color: 0x1763b8, metalness: 0.25, roughness: 0.42, clearcoat: 0.4 });
    g.add(emXe(cil(0.058, 0.12, az, 36)), emXe(cil(R1 * 1.05, 0.2, m.inox, 24)));
    for (const s of [-1, 1]) { const fl = I.flange(25, M.inox, { solto: true }); fl.rotation.z = s * Math.PI / 2; fl.position.x = s * 0.09; g.add(fl); }
    g.add(em(cil(0.018, 0.07, az, 18), 0, 0.09, 0)); const cab = cx(0.12, 0.1, 0.09, az, 0, 0.175, 0); g.add(cab);
    const tela = visor(0.085, 0.05, lcd((R) => [br(R.tx.FIT.pv, 1), 'L/min']), 256); tela.position.set(0, 0.18, 0.0455); g.add(tela, em(cx(0.095, 0.06, 0.002, m.preto), 0, 0.18, 0.0445));
    g.add(em(emXe(cil(0.011, 0.02, m.inox, 6)), 0.065, 0.15, 0));
    const seta = I.placa(['FIT-01  →'], 0.09, 0.022, '#f2f4f5'); seta.position.set(0, 0, 0.0585); g.add(seta);
    clic(g, { tag: 'FIT-01', id: 'FIT', nome: 'Medidor de vazão eletromagnético', txt: 'A água (condutora) atravessa um campo magnético e gera uma tensão proporcional à velocidade (lei de Faraday). Sem partes móveis. 0 a 25 L/min = 4 a 20 mA. PV do FIC-01.' });
    etq('FIT-01', V(X.fit, YL + 0.3, BZ), (R) => `${br(R.tx.FIT.pv, 1)} L/min`, 'FIT'); }

  // ================================================================ FV-01 válvula de controle globo com atuador de diafragma e posicionador FY-01
  const fv = I.valvulaControle(25, { cor: 0x2e7d5b });
  { const g = new THREE.Group(); g.position.set(X.fv, YL, BZ); g.add(fv.g); skid.add(g);
    const pos = cx(0.09, 0.11, 0.07, m.azulSmar, 0.075, fv.yPos, 0.02); g.add(pos); const tela = visor(0.06, 0.032, lcd((R) => [br(R.x, 1), '% aberta']), 200); tela.position.set(0.075, fv.yPos + 0.02, 0.0556); g.add(tela);
    for (const dy of [-0.03, 0.0]) g.add(em(cil(0.012, 0.004, m.inox, 20), 0.075, fv.yPos + dy - 0.02, 0.0565).rotateX(Math.PI / 2));
    // tubo de ar do posicionador ao atuador e filtro regulador
    const ar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.12, fv.yPos + 0.03, 0.02), V(0.16, fv.yPos + 0.1, 0.02), V(0.12, fv.h - 0.09, 0.0), V(0.05, fv.h - 0.07, 0)]), 24, 0.004, 8), m.cobre); ar.castShadow = true; g.add(ar);
    clic(g, { tag: 'FV-01', id: 'FV', nome: 'Válvula de controle com posicionador Smar FY301', txt: 'Globo DN25 com interno reduzido (Kvs 1,6 m³/h), característica igual porcentagem, atuador de diafragma ar para abrir: sem ar ou sem sinal, fecha. O posicionador recebe 4 a 20 mA e leva a haste à posição pedida.' });
    etq('FV-01', V(X.fv, YL + fv.h + 0.08, BZ), (R) => `${br(R.x, 1)} %`, 'FV'); }

  // ================================================================ TQ-02 tanque de processo (acrílico, Ø 300 × 800 mm) com estrutura
  { const g = new THREE.Group(); g.position.set(TQ2.x, 0, TQ2.z); skid.add(g);
    const tub = malha(new THREE.CylinderGeometry(TQ2.r, TQ2.r, TQ2.h, 48, 1, true), m.acrilico, false); tub.position.y = TQ2.y0 + TQ2.h / 2; tub.renderOrder = 3; g.add(tub);
    for (const y of [TQ2.y0 - 0.012, yTopo + 0.012]) { const fl = cil(TQ2.r + 0.035, 0.024, m.inox, 48); fl.position.y = y; g.add(fl); }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.26, t = cil(0.006, TQ2.h + 0.07, m.inox, 10); t.position.set(Math.cos(a) * (TQ2.r + 0.022), TQ2.y0 + TQ2.h / 2, Math.sin(a) * (TQ2.r + 0.022)); g.add(t); }   // tirantes
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; g.add(cx(0.05, TQ2.y0 - 0.1, 0.05, m.estrutura, Math.cos(a) * 0.2, (TQ2.y0 - 0.1) / 2 + 0.08, Math.sin(a) * 0.2)); }
    g.add(cx(0.46, 0.04, 0.46, m.estrutura, 0, TQ2.y0 - 0.044, 0), cx(0.46, 0.04, 0.46, m.estrutura, 0, 0.42, 0));
    const ag = malha(new THREE.CylinderGeometry(TQ2.r - 0.004, TQ2.r - 0.004, 1, 44), m.agua, false); ag.renderOrder = 1; g.add(ag); TQ2.agua = ag;
    const sup = malha(new THREE.CircleGeometry(TQ2.r - 0.004, 44), m.aguaSup, false); sup.rotation.x = -Math.PI / 2; sup.renderOrder = 2; g.add(sup); TQ2.sup = sup;
    const jato = malha(new THREE.CylinderGeometry(0.012, 0.016, 1, 12), m.aguaSup, false); jato.position.set(-0.06, 0, 0); g.add(jato); TQ2.jato = jato;
    // régua graduada em cm
    const reg = visor(0.04, TQ2.h, (q, W, H) => { q.fillStyle = '#f4f4ee'; q.fillRect(0, 0, W, H); q.fillStyle = '#111'; q.textBaseline = 'middle'; q.font = `700 ${W * 0.36}px Arial`; for (let c = 0; c <= 80; c += 2) { const y = H - c / 80 * H, g10 = c % 10 === 0; q.fillRect(0, y - 1, g10 ? W * 0.5 : W * 0.26, 2); if (g10 && c > 0 && c < 80) q.fillText(String(c), W * 0.56, y); } return 'r'; }, 64);
    reg.position.set(-0.055, TQ2.y0 + TQ2.h / 2, TQ2.r + 0.003); g.add(reg);
    // ladrão (extravasor) em 78 cm, voltando ao reservatório
    const yLad = TQ2.y0 + 0.78; tubos.add(I.tubo([V(TQ2.x, yLad, TQ2.z - TQ2.r + 0.005), V(TQ2.x, yLad, -0.62), V(TQ2.x, 0.62, -0.62), V(TQ1.x + 0.1, 0.62, -0.62), V(TQ1.x + 0.1, TQ1.y0 + TQ1.h + 0.12, -0.62), V(TQ1.x + 0.1, TQ1.y0 + TQ1.h + 0.12, TQ1.z - 0.12), V(TQ1.x + 0.1, TQ1.y0 + TQ1.h + 0.02, TQ1.z - 0.12)], R1 * 0.9, mTubo));
    clic(tub, { tag: 'TQ-02', nome: 'Tanque de processo', txt: 'Coluna de acrílico Ø 300 × 800 mm: 0,707 L por centímetro. Entra a vazão da FV-01 e sai por gravidade pela HV-01. É o processo da malha de nível.' });
    etq('TQ-02', V(TQ2.x + 0.3, TQ2.y0 + 0.4, TQ2.z), (R) => `${br(R.h, 1)} cm`, 'tq2'); }
  // LT-01 VEGASON 61 (ultrassom) na tampa
  { const g = new THREE.Group(); g.position.set(TQ2.x + 0.05, yTopo + 0.024, TQ2.z); skid.add(g);
    g.add(em(cil(0.037, 0.06, m.cinzaVega, 28), 0, -0.02, 0), em(cil(0.03, 0.03, m.inox, 6), 0, 0.022, 0));
    const corpo = cil(0.043, 0.075, m.plasticoClaro, 32); corpo.position.y = 0.075; g.add(corpo); const tp = I.torno([[0.045, 0], [0.045, 0.012], [0.038, 0.024], [0, 0.026]], m.amareloVega, 32); tp.position.y = 0.1125; g.add(tp);
    const tela = visor(0.045, 0.026, lcd((R) => [br(R.tx.LT1.pv, 1), 'cm']), 200); tela.rotation.x = -Math.PI / 2; tela.position.y = 0.1395; g.add(tela);
    g.add(em(emXe(cil(0.011, 0.022, m.cinzaVega, 6)), 0.05, 0.07, 0));
    const feixe = malha(new THREE.ConeGeometry(0.075, 0.82, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }), false); feixe.position.y = -0.46; g.add(feixe); vivo.feixe = feixe;
    clic(g, { tag: 'LT-01', id: 'LT1', nome: 'Transmissor de nível ultrassônico VEGASON 61', txt: 'Mede a distância até a superfície pelo tempo de voo do pulso de ultrassom. Sem contato com o líquido. 0 a 80 cm = 4 a 20 mA. Sente a turbulência da superfície quando a vazão de entrada é alta.' });
    etq('LT-01', V(TQ2.x + 0.05, yTopo + 0.27, TQ2.z), (R) => `${br(R.tx.LT1.pv, 1)} cm`, 'LT1'); }
  // LT-02 LD301 hidrostático no fundo
  { const g = new THREE.Group(); g.position.set(TQ2.x + TQ2.r + 0.11, TQ2.y0 + 0.01, TQ2.z); skid.add(g);
    g.add(em(emXe(cil(0.009, 0.1, m.inox, 14)), -0.06, 0, 0), cx(0.07, 0.06, 0.05, m.inox, 0, 0, 0)); const tx = transmissorSmar((R) => [br(R.tx.LT2.pv, 1), 'cm'], { tag: 'LT-02', id: 'LT2', nome: 'Transmissor de nível Smar LD301 (pressão hidrostática)', txt: 'Mede o peso da coluna de água: p = ρ·g·h. Cada centímetro de água vale 0,98 mbar. Não sente espuma nem turbulência, mas depende da densidade.' }); tx.position.y = 0.1; g.add(tx);
    etq('LT-02', V(TQ2.x + TQ2.r + 0.11, TQ2.y0 + 0.25, TQ2.z), (R) => `${br(R.tx.LT2.pv, 1)} cm`, 'LT2'); }
  // chaves de nível tipo lâmina vibratória LSH-01 (70 cm) e LSL-01 (8 cm)
  function chaveNivel(cm, tag, info) { const g = new THREE.Group(); g.position.set(TQ2.x, TQ2.y0 + cm / 100, TQ2.z - TQ2.r); g.add(em(emZe(cil(0.011, 0.07, m.inox, 16)), 0, 0, 0.0), em(cx(0.004, 0.012, 0.05, m.inox), -0.007, 0, 0.06), em(cx(0.004, 0.012, 0.05, m.inox), 0.007, 0, 0.06), em(emZe(cil(0.026, 0.07, m.cinzaVega, 24)), 0, 0, -0.07));
    const led = em(malha(new THREE.SphereGeometry(0.007, 12, 8), S({ color: 0x402a00, emissive: 0xffb000, emissiveIntensity: 0 }), false), 0, 0.027, -0.07); g.add(led); skid.add(g); clic(g, info); return led; }
  vivo.lsh = chaveNivel(70, 'LSH-01', { tag: 'LSH-01', nome: 'Chave de nível alto (lâminas vibratórias)', txt: 'As lâminas vibram no ar; cobertas pelo líquido, a vibração amortece e o contato comuta. Atua em 70 cm.' });
  vivo.lsl = chaveNivel(8, 'LSL-01', { tag: 'LSL-01', nome: 'Chave de nível baixo (lâminas vibratórias)', txt: 'Atua abaixo de 8 cm. Com nível baixo o aquecedor não liga.' });

  // ================================================================ saída do TQ-02 → HV-01 → TQ-03 aquecedor → TT-01 → resfriador → TQ-01
  const AQ = { x: 0.45, y: 0.5, z: -0.42, r: 0.085, L: 0.6 }, RS = { x: -0.42, y: 0.62, z: -0.5 };
  const hv = I.valvulaEsfera(25, {});
  { T([V(TQ2.x, TQ2.y0 - 0.024, TQ2.z), V(TQ2.x, 0.78, TQ2.z)]);
    const g = new THREE.Group(); g.position.set(TQ2.x, 0.7, TQ2.z); g.rotation.z = Math.PI / 2; g.add(hv.g); hv.g.scale.setScalar(0.8); skid.add(g);
    const alav = new THREE.Group(); alav.add(cx(0.15, 0.012, 0.022, I.M.vermelho, 0.06, 0, 0)); hv.topo.add(alav); vivo.alavanca = alav;
    clic(g, { tag: 'HV-01', nome: 'Válvula manual de saída', txt: 'É o "consumo" do tanque: abrir ou fechar a HV-01 é o distúrbio clássico da malha de nível. A vazão de saída depende da abertura e da raiz da coluna de água.' });
    etq('HV-01', V(TQ2.x + 0.22, 0.7, TQ2.z), (R) => `${Math.round(R.hv)} % · ${br(R.qs, 1)} L/min`, 'HV');
    T([V(TQ2.x, 0.62, TQ2.z), V(TQ2.x, AQ.y, TQ2.z), V(TQ2.x, AQ.y, AQ.z), V(AQ.x + AQ.L / 2 + 0.02, AQ.y, AQ.z)]);
    // aquecedor de passagem: casco de inox isolado, flange com as resistências e caixa de ligação
    const a = new THREE.Group(); a.position.set(AQ.x, AQ.y, AQ.z); skid.add(a);
    const casco = raioX(m.isol); a.add(emXe(malha(new THREE.CylinderGeometry(AQ.r, AQ.r, AQ.L, 40), casco)));
    for (const s of [-1, 1]) a.add(em(emXe(cil(AQ.r + 0.02, 0.02, m.inox, 40)), s * (AQ.L / 2 + 0.01), 0, 0));
    const res = new THREE.Group(); for (let i = 0; i < 3; i++) { const an = i * 2.094 + 0.5, u = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(AQ.L / 2, 0.012, 0), V(-AQ.L / 2 + 0.07, 0.012, 0), V(-AQ.L / 2 + 0.05, 0, 0), V(-AQ.L / 2 + 0.07, -0.012, 0), V(AQ.L / 2, -0.012, 0)]), 40, 0.006, 8), m.resist); u.position.set(0, Math.cos(an) * 0.04, Math.sin(an) * 0.04); u.rotation.x = an; res.add(u); } a.add(res);
    a.add(cx(0.14, 0.16, 0.16, m.armario, AQ.L / 2 + 0.1, 0.02, 0)); const pl = I.placa(['TQ-03', 'Aquecedor 12 kW', '3 × 4 kW · 380 V'], 0.13, 0.07); pl.position.set(AQ.L / 2 + 0.1, 0.03, 0.081); a.add(pl);
    for (const sx of [-0.2, 0.2]) a.add(cx(0.04, AQ.y - AQ.r - 0.08, 0.16, m.estrutura, sx, -(AQ.y - AQ.r - 0.08) / 2 - AQ.r, 0));
    // termostato de segurança TSHH-01 (bulbo no casco)
    const ts = cx(0.06, 0.07, 0.05, m.cinzaVega, -0.12, AQ.r + 0.045, 0); a.add(ts, em(cil(0.006, 0.03, m.inox, 10), -0.12, AQ.r + 0.005, 0)); vivo.ledTs = em(malha(new THREE.SphereGeometry(0.007, 12, 8), S({ color: 0x400a06, emissive: 0xff2a18, emissiveIntensity: 0 }), false), -0.12, AQ.r + 0.09, 0); a.add(vivo.ledTs);
    clic(a, { tag: 'TQ-03', id: 'TY', nome: 'Aquecedor de passagem 12 kW', txt: 'Três resistências de 4 kW comandadas pela unidade de potência TY-01 (4 a 20 mA = 0 a 100 %). Só liga com vazão mínima (FSL-01) e nível (LSL-01). O termostato TSHH-01 desarma em 85 °C.' });
    etq('TQ-03', V(AQ.x, AQ.y + 0.26, AQ.z), (R) => `${br(R.pot, 1)} kW · ${br(R.t3, 1)} °C`, 'TY');
    // saída do aquecedor (por cima), trecho do tempo morto, TT-01 e resfriador
    const xs = AQ.x - AQ.L / 2 + 0.07; T([V(xs, AQ.y + AQ.r - 0.005, AQ.z), V(xs, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, RS.z), V(RS.x + 0.22, RS.y + 0.24, RS.z)]);
    // TT-01: poço termométrico + cabeçote TR66 + TT301 de cabeça
    const xt = 0.02, tt = new THREE.Group(); tt.position.set(xt, RS.y + 0.24, AQ.z); skid.add(tt);
    tt.add(em(cil(0.009, 0.09, m.inox, 14), 0, 0.045, 0), em(cil(0.014, 0.02, m.inox, 6), 0, 0.03, 0)); const cab = I.torno([[0.012, 0], [0.036, 0.008], [0.04, 0.03], [0.04, 0.05], [0.03, 0.062], [0, 0.066]], m.azulSmar, 30); cab.position.y = 0.09; tt.add(cab);
    const telaT = visor(0.05, 0.028, lcd((R) => [br(R.tx.TT.pv, 1), '°C']), 200); telaT.position.set(0, 0.125, 0.0405); tt.add(telaT, em(cx(0.058, 0.036, 0.002, m.preto), 0, 0.125, 0.0395));
    clic(tt, { tag: 'TT-01', id: 'TT', nome: 'PT100 TR66 com transmissor Smar TT301', txt: 'Termorresistência PT100 dentro de um poço termométrico: o poço protege, mas atrasa a leitura (cerca de 6 s). O trecho de tubo entre o aquecedor e o sensor é o tempo morto da malha. 0 a 100 °C = 4 a 20 mA. PV do TIC-01.' });
    etq('TT-01', V(xt, RS.y + 0.5, AQ.z), (R) => `${br(R.tx.TT.pv, 1)} °C`, 'TT');
    // resfriador: serpentina aletada com ventilador axial
    const r = new THREE.Group(); r.position.set(RS.x, RS.y, RS.z); skid.add(r);
    r.add(cx(0.44, 0.5, 0.1, m.base)); for (let i = 0; i < 26; i++) r.add(cx(0.004, 0.44, 0.085, m.aleta, -0.2 + i * 0.016, 0, 0.012));
    for (let i = 0; i < 5; i++) r.add(em(emXe(cil(0.008, 0.46, m.cobre, 10)), 0, -0.18 + i * 0.09, 0.012));
    const anel = malha(new THREE.TorusGeometry(0.17, 0.012, 10, 40), m.preto); anel.position.z = -0.07; r.add(anel); const helice = new THREE.Group(); helice.position.z = -0.07; for (let i = 0; i < 5; i++) { const p = cx(0.15, 0.05, 0.004, m.plasticoClaro, 0.085, 0, 0); p.rotation.x = 0.5; const b = new THREE.Group(); b.add(p); b.rotation.z = i * 1.2566; helice.add(b); } helice.add(emZe(cil(0.03, 0.05, m.preto, 20))); r.add(helice); vivo.helice = helice;
    for (const sx of [-0.19, 0.19]) r.add(cx(0.04, RS.y - 0.33, 0.1, m.estrutura, sx, -(RS.y - 0.33) / 2 - 0.25, 0));
    clic(r, { tag: 'E-01', nome: 'Resfriador a ar', txt: 'Serpentina aletada com ventilador: devolve a água quase à temperatura ambiente para o reservatório não aquecer durante a aula. O ventilador liga sozinho acima de 30 °C.' });
    T([V(RS.x - 0.22, RS.y - 0.2, RS.z), V(RS.x - 0.42, RS.y - 0.2, RS.z), V(RS.x - 0.42, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, TQ1.z - 0.05), V(TQ1.x, TQ1.y0 + TQ1.h + 0.02, TQ1.z - 0.05)]);
    // TT-02 no reservatório
    const t2 = new THREE.Group(); t2.position.set(TQ1.x + 0.16, TQ1.y0 + TQ1.h + 0.02, TQ1.z + 0.1); skid.add(t2); t2.add(em(cil(0.007, 0.06, m.inox, 12), 0, 0.03, 0)); const c2 = I.torno([[0.012, 0], [0.034, 0.008], [0.038, 0.03], [0.038, 0.046], [0.028, 0.058], [0, 0.062]], m.azulSmar, 28); c2.position.y = 0.06; t2.add(c2);
    clic(t2, { tag: 'TT-02', id: 'TT2', nome: 'PT100 TR66 com transmissor Smar TT301', txt: 'Temperatura da água do reservatório: é a temperatura que entra no processo.' });
  }

  // ================================================================ painel elétrico com o CFW500, a unidade de potência TY-01 e os indicadores
  const PN = { x: 2.35, z: -0.05, w: 0.8, h: 1.3, d: 0.28, y0: 0.55 };
  { const g = new THREE.Group(); g.position.set(PN.x, 0, PN.z); scene.add(g);
    g.add(cx(PN.w, PN.h, PN.d, m.armario, 0, PN.y0 + PN.h / 2, 0), cx(PN.w - 0.1, PN.y0, PN.d - 0.06, m.base, 0, PN.y0 / 2, 0));
    const zf = PN.d / 2 + 0.002, porta = cx(PN.w - 0.06, PN.h - 0.06, 0.004, S({ color: 0xe3e5e2, metalness: 0.3, roughness: 0.45 }), 0, PN.y0 + PN.h / 2, zf); g.add(porta);
    // janela com o inversor CFW500 (corpo cinza, HMI preta) e a unidade de potência
    const inv = new THREE.Group(); inv.position.set(-0.2, PN.y0 + 0.45, zf + 0.004); g.add(inv);
    inv.add(cx(0.16, 0.36, 0.05, S({ color: 0x3a3f44, metalness: 0.3, roughness: 0.55 }), 0, 0, 0.025), cx(0.14, 0.1, 0.012, S({ color: 0x24282c, roughness: 0.5 }), 0, 0.1, 0.056));
    const telaI = visor(0.11, 0.06, (q, W, H, R) => { const d = R ? R.inv.hmi : null, a = d && d.ligado ? String(d.principal) : '', b = d && d.ligado ? `${d.rem ? 'REM' : 'LOC'}${d.run ? ' RUN' : ''} ${d.unidade || ''}` : ''; q.fillStyle = d && d.ligado ? '#101d12' : '#0a0c0d'; q.fillRect(0, 0, W, H); q.fillStyle = '#9dff8a'; q.textAlign = 'right'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.58}px Consolas, monospace`; q.fillText(a, W - 10, H * 0.42); q.font = `600 ${H * 0.2}px Arial`; q.textAlign = 'left'; q.fillText(b, 8, H * 0.86); return a + b; }, 256); telaI.position.set(0, 0.11, 0.0625); inv.add(telaI);
    for (let i = 0; i < 9; i++) inv.add(cx(0.03, 0.022, 0.006, S({ color: i === 7 ? 0x1c7a43 : i === 8 ? 0xb3261e : 0x4b5258, roughness: 0.5 }), -0.045 + (i % 3) * 0.045, 0.02 - Math.floor(i / 3) * 0.034, 0.054));
    const plI = I.placa(['WEG CFW500', 'SC-01 · B-01', 'EtherNet/IP'], 0.13, 0.06); plI.position.set(0, -0.14, 0.0515); inv.add(plI);
    clic(inv, { tag: 'SC-01', id: 'SC', nome: 'Inversor de frequência WEG CFW500', txt: 'Aciona o motor da bomba. Recebe comando e referência de velocidade pela EtherNet/IP (ou pelas teclas, em LOC). É o elemento final das malhas de pressão e de vazão pelo inversor.' });
    const ty = new THREE.Group(); ty.position.set(0.18, PN.y0 + 0.42, zf + 0.004); g.add(ty);
    ty.add(cx(0.14, 0.26, 0.06, S({ color: 0x8b9298, metalness: 0.7, roughness: 0.4 }), 0, 0, 0.03)); for (let i = 0; i < 9; i++) ty.add(cx(0.004, 0.24, 0.03, m.aleta, -0.06 + i * 0.015, 0, 0.075));
    const plT = I.placa(['TY-01', 'Unidade de potência', '4–20 mA · 12 kW'], 0.13, 0.06); plT.position.set(0, -0.17, 0.004); ty.add(plT);
    vivo.ledTy = em(malha(new THREE.SphereGeometry(0.008, 12, 8), S({ color: 0x3a1a00, emissive: 0xff7a1a, emissiveIntensity: 0 }), false), 0, 0.15, 0.03); ty.add(vivo.ledTy);
    clic(ty, { tag: 'TY-01', id: 'TY', nome: 'Unidade de potência tiristorizada', txt: 'Recebe 4 a 20 mA do controlador e entrega de 0 a 100 % da potência às resistências, por controle de ângulo de fase.' });
    // quatro indicadores digitais de painel (PV de cada malha) e sinaleiros
    const ind = [['FIC-01', (R) => br(R.tx.FIT.pv, 1), 'L/min'], ['PIC-01', (R) => br(R.tx.PT.pv, 2), 'bar'], ['LIC-01', (R) => br(R.tx[R.ltSel].pv, 1), 'cm'], ['TIC-01', (R) => br(R.tx.TT.pv, 1), '°C']];
    ind.forEach(([tag, f, un], i) => { const xx = -0.27 + i * 0.18, yy = PN.y0 + 1.08; g.add(cx(0.15, 0.1, 0.012, m.preto, xx, yy, zf + 0.008));
      const tl = visor(0.13, 0.07, (q, W, H, R) => { const v = R ? f(R) : '--'; q.fillStyle = '#120505'; q.fillRect(0, 0, W, H); q.fillStyle = '#ff3b2a'; q.textAlign = 'right'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.6}px Consolas, monospace`; q.fillText(v, W - 10, H * 0.4); q.fillStyle = '#d7dde2'; q.font = `600 ${H * 0.2}px Arial`; q.textAlign = 'left'; q.fillText(tag, 8, H * 0.86); q.textAlign = 'right'; q.fillText(un, W - 8, H * 0.86); return v; }, 256); tl.position.set(xx, yy, zf + 0.0145); g.add(tl); });
    const lamp = (x, cor, emi) => { const l = em(malha(new THREE.SphereGeometry(0.018, 16, 12), S({ color: cor, emissive: emi, emissiveIntensity: 0, roughness: 0.3 }), false), x, PN.y0 + 0.92, zf + 0.012); l.scale.z = 0.6; g.add(l, em(emZe(cil(0.022, 0.01, m.inox, 20)), x, PN.y0 + 0.92, zf + 0.005)); return l; };
    vivo.lBomba = lamp(-0.27, 0x0c3d1c, 0x22ff66); vivo.lAquec = lamp(-0.09, 0x4a2a00, 0xff9a1a); vivo.lAlarme = lamp(0.09, 0x4a0c08, 0xff2a18); vivo.lClp = lamp(0.27, 0x0a2a4a, 0x2a9bff);
    const leg = I.placa(['BOMBA    AQUEC.    ALARME    CLP'], 0.66, 0.03, '#f0f2f3'); leg.position.set(0, PN.y0 + 0.87, zf + 0.006); g.add(leg);
    const tit = I.placa(['PLANTA PILOTO PID', 'Painel de comando e força'], 0.5, 0.07, '#e9ecee'); tit.position.set(0, PN.y0 + 1.22, zf + 0.006); g.add(tit);
    etq('Painel', V(PN.x, PN.y0 + PN.h + 0.12, PN.z), (R) => (R.comando === 'clp' ? (R.clp.online ? 'CLP no comando' : 'CLP fora do ar') : 'controladores internos'), 'painel');
    // eletrocalha do painel até o skid
    scene.add(cx(0.1, 0.05, 0.1, m.eletroduto, PN.x - 0.45, 0.2, PN.z), cx(0.6, 0.04, 0.08, m.eletroduto, 1.95, 0.12, PN.z)); }

  // ================================================================ água em movimento (aparece no Raio-X): partículas ao longo das linhas
  const caminho = (pts) => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
  const rotas = [
    { c: caminho([V(TQ1.x, 0.3, TQ1.z), V(TQ1.x, 0.28, TQ1.z), V(TQ1.x - 0.45, 0.28, TQ1.z), V(TQ1.x - 0.45, 0.28, BZ), V(BX, 0.28, BZ), V(BX, YL, BZ), V(0.9, YL, BZ), V(0.9, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, TQ2.z), V(TQ2.x - 0.06, yTopo, TQ2.z)]), n: 46, q: (R) => R.q, fase: 0 },
    { c: caminho([V(TQ2.x, TQ2.y0, TQ2.z), V(TQ2.x, AQ.y, TQ2.z), V(TQ2.x, AQ.y, AQ.z), V(AQ.x - AQ.L / 2 + 0.07, AQ.y, AQ.z), V(AQ.x - AQ.L / 2 + 0.07, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, AQ.z), V(RS.x + 0.3, RS.y + 0.24, RS.z), V(RS.x - 0.3, RS.y - 0.2, RS.z), V(RS.x - 0.42, RS.y - 0.2, RS.z), V(RS.x - 0.42, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, TQ1.z - 0.05), V(TQ1.x, TQ1.y0 + TQ1.h, TQ1.z - 0.05)]), n: 46, q: (R) => R.qs, fase: 0 },
  ];
  const NP = rotas.reduce((s, r) => s + r.n, 0), parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 8, 6), m.particula, NP), dm = new THREE.Object3D(); parts.frustumCulled = false; parts.visible = false; scene.add(parts);

  // ================================================================ estado, opções e animação
  function definir(o) {
    Object.assign(op, o);
    for (const mt of RAIO_X) { mt.transparent = op.raioX; mt.opacity = op.raioX ? 0.2 : 1; mt.depthWrite = !op.raioX; mt.needsUpdate = true; }
    if (vivo.motor) vivo.motor.raioX(op.raioX); if (TQ1.agua) TQ1.agua.visible = op.raioX; parts.visible = op.raioX;
    if (!vr) { const leve = op.qualidade === 'leve'; renderer.shadowMap.enabled = !leve; sol.castShadow = !leve; }
    marcar();
  }
  function atualizar(r) { R = r; marcar(); }
  function aplicar(dt) {
    if (!R) return false; let mexe = false;
    // nível e jato de entrada no TQ-02
    const h = Math.max(0.002, R.h / 100); TQ2.agua.scale.y = h; TQ2.agua.position.y = TQ2.y0 + h / 2; TQ2.sup.position.y = TQ2.y0 + h + 0.0005;
    const cai = yTopo + 0.03 - (TQ2.y0 + h); TQ2.jato.visible = R.q > 0.15; TQ2.jato.scale.set(0.5 + R.q / 22, Math.max(0.01, cai), 0.5 + R.q / 22); TQ2.jato.position.y = TQ2.y0 + h + cai / 2;
    const v1 = Math.max(0.05, (150 - R.h * 0.7069 - 4) / 1000 / (Math.PI * TQ1.r * TQ1.r)); TQ1.agua.scale.y = Math.min(TQ1.h, v1); TQ1.agua.position.y = TQ1.y0 + Math.min(TQ1.h, v1) / 2;
    fv.curso(1 - R.x / 100); vivo.alavanca.rotation.y = (1 - R.hv / 100) * Math.PI / 2; mano.valor(R.p);
    m.resist.emissiveIntensity = Math.min(2.6, R.pot / 12 * 2.6); vivo.ledTy.material.emissiveIntensity = R.k2 ? 0.6 + R.at.TY.u / 50 : 0; vivo.ledTs.material.emissiveIntensity = R.termico ? 2.6 : 0;
    vivo.lsh.material.emissiveIntensity = R.lsh ? 2.6 : 0; vivo.lsl.material.emissiveIntensity = R.lsl ? 2.6 : 0;
    vivo.lBomba.material.emissiveIntensity = R.inv.rpm > 30 ? 2.2 : 0; vivo.lAquec.material.emissiveIntensity = R.k2 ? 2.2 : 0; vivo.lAlarme.material.emissiveIntensity = (R.termico || R.lsh || R.inv.falha) ? 2.4 : 0; vivo.lClp.material.emissiveIntensity = R.comando === 'clp' && R.clp.online ? 2.2 : 0;
    vivo.feixe.visible = op.raioX;
    if (R.inv.rpm > 5) { vivo.giro += dt * R.inv.rpm / 60 * 2 * Math.PI * 0.12; bomba.giraDe(vivo.giro); if (vivo.motor) vivo.motor.girar(vivo.giro); mexe = true; }
    if (R.vent) { vivo.helice.rotation.z += dt * 14; mexe = true; }
    if (op.raioX) { let k = 0; for (const ro of rotas) { const q = ro.q(R); ro.fase = (ro.fase + dt * q * 0.012) % 1; for (let i = 0; i < ro.n; i++) { const p = ro.c.getPoint((i / ro.n + ro.fase) % 1); dm.position.copy(p); dm.scale.setScalar(q > 0.1 ? 1 : 0.0001); dm.updateMatrix(); parts.setMatrixAt(k++, dm.matrix); } if (q > 0.1) mexe = true; } parts.instanceMatrix.needsUpdate = true; }
    return mexe;
  }
  function desenharTelas() { let mudou = false; for (const t of telas) if (t.desenhar(R)) mudou = true; return mudou; }

  // ---------- etiquetas (HTML por cima do 3D) ----------
  const hostE = vr ? null : document.getElementById('etiquetas'), v3 = new THREE.Vector3();
  if (hostE) for (const e of etiquetas) { e.el = document.createElement('div'); e.el.className = 'etq'; e.el.innerHTML = `<b>${e.tag}</b> <span></span>`; e.sp = e.el.querySelector('span'); hostE.append(e.el); }
  function posicionarEtiquetas() {
    if (!hostE) return; const w = canvas.clientWidth, h = canvas.clientHeight, dist = cam.position.distanceTo(ctl.target);
    for (const e of etiquetas) {
      v3.copy(e.pos).project(cam); const fora = !op.etiquetas || esp || v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05;
      e.el.style.display = fora ? 'none' : ''; if (fora) continue;
      e.el.style.transform = `translate(-50%, -50%) translate(${((v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v3.y) / 2 * h).toFixed(1)}px)`; e.el.classList.toggle('longe', dist > 6);
      if (R) { const t = e.valor(R); if (t !== e.ant) { e.ant = t; e.sp.textContent = t; } }
    }
  }
  // ---------- espelho do óculos ----------
  let esp = null, espVolta = null;
  function espelho(p) {
    if (p && !esp) espVolta = { pos: cam.position.clone(), alvo: ctl.target.clone(), fov: cam.fov };
    if (!p) { if (esp && espVolta) { cam.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); cam.fov = espVolta.fov; cam.updateProjectionMatrix(); } esp = null; ctl.enabled = !vr; tamanho(); return; }
    const novo = !esp; esp = { p: new THREE.Vector3().fromArray(p.p), q: new THREE.Quaternion().fromArray(p.q).normalize(), fov: Math.min(80, p.fov || 70) };
    ctl.enabled = false; if (novo) { cam.position.copy(esp.p); cam.quaternion.copy(esp.q); tamanho(); } marcar();
  }
  // ---------- laço ----------
  function quadro(agora, dtFixo) {
    if (!dtFixo) anim = requestAnimationFrame(quadro);
    const dt = dtFixo || Math.min(0.1, (agora - tAnt) / 1000); tAnt = agora; if (!dtFixo) fps += (1 / Math.max(0.001, dt) - fps) * 0.05;
    if (pausado && !dtFixo) return;
    const mexe = aplicar(dt); if (mexe) sujo = true;
    if (agora - tTela > 250 || dtFixo) { tTela = agora; if (desenharTelas()) sujo = true; }
    if (vr) { vr.quadro(dt, agora); return; }
    if (esp) { const k = Math.min(1, 14 * dt); cam.position.lerp(esp.p, k); cam.quaternion.slerp(esp.q, k); if (Math.abs(cam.fov - esp.fov) > 0.5) { cam.fov = esp.fov; cam.updateProjectionMatrix(); } sujo = true; }
    else if (ctl.update()) sujo = true;
    if (sujo) { if (!vr) amb.atualizar(cam); renderer.render(scene, cam); sujo = false; posicionarEtiquetas(); }
    if (op.qualidade === 'auto' && !avisou && !dtFixo) { if (fps < 22 && mexe) tBaixo += dt; else tBaixo = 0; if (tBaixo > 4) { avisou = true; renderer.shadowMap.enabled = false; sol.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); aoClicar({ tipo: 'aviso', txt: 'Imagem: desliguei as sombras para o 3D ficar mais leve neste computador.' }); } }
  }
  // margens: a parte da janela coberta pelos painéis; a cena é centrada no espaço que sobra
  const mg = { esq: 0, dir: 0, cima: 0, baixo: 0 };
  function tamanho() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; if (!vr && !esp && (mg.esq || mg.dir || mg.cima || mg.baixo)) cam.setViewOffset(w, h, -(mg.esq - mg.dir) / 2, -(mg.cima - mg.baixo) / 2, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); marcar(); }
  function margens(o) { Object.assign(mg, o); tamanho(); }
  let voo = null;
  function vista(nome) { const v = VISTAS[nome]; if (!v) return; cam.position.set(...v[0]); ctl.target.set(...v[1]); ctl.update(); marcar(); }
  if (!vr) {
    const raio = new THREE.Raycaster(), pt = new THREE.Vector2(); let baixo = null;
    canvas.addEventListener('pointerdown', (e) => { baixo = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => { if (!baixo || Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 5) return; const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); raio.setFromCamera(pt, cam); const a = raio.intersectObjects(clicaveis, false)[0]; if (a) aoClicar({ tipo: 'peca', ...a.object.userData.clique, x: e.clientX, y: e.clientY }); else aoClicar({ tipo: 'nada' }); });
  }
  window.addEventListener('resize', tamanho); tamanho();
  definir({}); anim = requestAnimationFrame(quadro);
  return {
    margens, atualizar, definir, opcao(nome, v) { if (nome in op) definir({ [nome]: v }); }, op, vista, tamanho, marcar, pausar: (v) => { pausado = v; }, parar: (v) => { pausado = v; }, fps: () => fps, pronto: () => carregou, canvas,
    desenhar() { cancelAnimationFrame(anim); sujo = true; quadro(performance.now(), 0.016); sujo = true; quadro(performance.now(), 0.016); }, avancar(n, ms) { for (let i = 0; i < (n || 1); i++) { sujo = true; quadro(performance.now(), (ms || 16) / 1000); } },
    espelho, camPose: () => ({ p: cam.position.toArray(), q: cam.quaternion.toArray(), fov: cam.fov }), limites: amb.limites,
    obstaculos: [{ x0: -1.75, x1: 1.85, z0: -0.85, z1: 0.85 }, { x0: PN.x - 0.5, x1: PN.x + 0.5, z0: PN.z - 0.3, z1: PN.z + 0.3 }],
    etiquetas, tres: { THREE, cena: scene, renderer, mundo: scene, camera: cam, controles: ctl, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]) },
  };
}
