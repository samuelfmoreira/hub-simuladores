// Planta piloto de controle PID — cena 3D. Escala: 1 unidade = 1 metro. Y para cima. A mesma cena serve à tela do PC e ao óculos.
//   TQ-01 (reservatório) → B-01 + motor → PT-01 → filtro Y → FIT-01 → FV-01 → TQ-02 (LT-01, LT-02, LSH, LSL) → HV-01 → TQ-03 (aquecedor) → TT-01 → resfriador → TQ-01
// Peças com medidas de norma (flanges ASME B16.5, bomba ISO 2858, válvulas) vêm de industria3d.js; os instrumentos são modelados aqui.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { criarAmbiente } from './ambiente.js';
import { criarIndustria } from './industria3d.js';
import { criarMotor } from './motor.js';
import { criarInstrumentos3D } from './instrumentos3d.js';
import { montarInteriorPainel } from './painel3d.js';
import { criarProcesso3D } from './processo3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');
export const VISTAS = {
  geral: [[0.2, 1.9, 5.4], [0.45, 0.95, 0]], bomba: [[-1.75, 0.95, 1.75], [-1.2, 0.35, 0.45]], linha: [[-0.1, 1.55, 1.9], [-0.05, 1.1, 0.45]],
  valvula: [[0.62, 1.55, 1.45], [0.52, 1.25, 0.45]], tanque: [[1.9, 1.75, 1.9], [1.15, 1.25, 0.2]], aquecedor: [[0.9, 1.25, -2.0], [0.35, 0.55, -0.45]],
  painel: [[2.55, 1.35, 1.75], [2.38, 1.2, 0]], painelAberto: [[2.86, 1.45, 2.05], [2.36, 1.27, -0.1]], inversor: [[2.3, 1.4, 0.55], [2.15, 1.365, -0.1]], cima: [[0.4, 5.2, 0.6], [0.4, 0, 0]],
};

export function criarCena(canvas, aoClicar = () => {}, vr = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2026); scene.fog = new THREE.Fog(0xaab3b9, 22, 60);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.6;
  const cam = new THREE.PerspectiveCamera(42, 1, vr ? 0.03 : 0.02, 80); cam.position.set(...VISTAS.geral[0]);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.12; ctl.maxDistance = 9; ctl.maxPolarAngle = Math.PI * 0.52; ctl.target.set(...VISTAS.geral[1]); ctl.enabled = !vr;
  const sol = new THREE.DirectionalLight(0xfff6ea, 2.4); sol.position.set(2.5, 6, 3.5); sol.target.position.set(0.3, 0.6, 0); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.2, right: 3.4, top: 3, bottom: -2.4, near: 1, far: 14 }); sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.012;
  const frio = new THREE.DirectionalLight(0x9cc0ff, 0.45); frio.position.set(-3, 2, -2);
  scene.add(sol, sol.target, frio, new THREE.HemisphereLight(0xe8eff7, 0x5a6064, 0.7));

  const op = { etiquetas: true, raioX: false, qualidade: 'auto', medindo: false };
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
  const clicaveis = [], etiquetas = [], telas = [], zonas = [];
  const clic = (o, dados) => { o.traverse((f) => { if (f.isMesh) { f.userData.clique = dados; if (!clicaveis.includes(f)) clicaveis.push(f); if (f.userData.zona && !zonas.includes(f)) zonas.push(f); } }); return o; };
  const juntarZonas = (o, extra = {}) => o.traverse((f) => { if (f.userData.zona) { Object.assign(f.userData.zona, extra); if (!clicaveis.includes(f)) clicaveis.push(f); if (!zonas.includes(f)) zonas.push(f); } });
  // para onde a câmera vai quando se seleciona cada equipamento: objeto, centro (local), raio que tem de caber na tela, direção da câmera e a porta do painel
  const FOCOS = {}, foco = (k, obj, c, r, dir, extra = {}) => { FOCOS[k] = { obj, c, r, dir: V(...dir).normalize(), ...extra }; };
  const tampas = { TT: 0, LSH: 0, LSL: 0 }, tampaAgora = { TT: 0, LSH: 0, LSL: 0 }; let pagFit = 0;
  const etq = (tag, pos, valor, id) => etiquetas.push({ tag, pos, valor, id });
  /** Visor de instrumento: uma textura de canvas redesenhada quando o texto muda. */
  function visor(w, h, desenhar, pxw = 256) {
    const c = document.createElement('canvas'); c.width = pxw; c.height = Math.round(pxw * h / w); const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); const tl = { ant: '', desenhar: (R) => { const s = desenhar(g, c.width, c.height, R); if (s !== tl.ant) { tl.ant = s; t.needsUpdate = true; return true; } return false; } }; telas.push(tl); return o;
  }
  const lcd = (linhas) => (g, W, H, R) => { if (!R) return ''; const tx = linhas(R), s = tx.join('|'); g.fillStyle = '#b9c7a3'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c2418'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.46)}px "Consolas", monospace`; g.fillText(tx[0], W / 2, H * 0.36); g.font = `600 ${Math.round(H * 0.2)}px Arial`; g.fillText(tx[1] || '', W / 2, H * 0.8); return s; };

  const D3 = criarInstrumentos3D(THREE, I, { m, malha, cx, cil, emXe, emZe, em, visor });   // os instrumentos com a cara do equipamento real
  const cabos = [];                                                 // de onde sai o cabo de cada instrumento: [objeto, ponto local, 'frente' ou 'fundo']
  const smarLcd = (k) => (R) => { const l = (R.inst && R.inst.smar[k].lcd) || {}; return { num: l.num, alfa: (l.seta ? l.seta + ' ' : '') + (l.alfa || ''), apagado: l.apagado }; };
  // ================================================================ galpão industrial (cenário em volta da planta: ver ambiente.js)
  const amb = criarAmbiente(THREE, scene, I, { leve: !!(vr && vr.leve) });
  // reflexo nas peças de metal: o próprio galpão (paredes, telhado e luminárias), fotografado uma vez do meio da planta
  const P3 = criarProcesso3D(THREE, I, { m, malha, cx, cil, emXe, emZe, em, D3 });
  { const pos = V(0.3, 1.5, 1.2); scene.position.copy(pos).negate(); scene.updateMatrixWorld(true); const nev = scene.fog; scene.fog = null; const env = new THREE.PMREMGenerator(renderer).fromScene(scene, 0.012, 0.05, 90).texture; scene.fog = nev; scene.position.set(0, 0, 0); scene.updateMatrixWorld(true);
    for (const q of [...P3.metais, m.inox, m.inoxEsc, m.isol, m.eletroduto, I.M.inox, I.M.zinco, I.M.usinado, I.M.latao, I.M.cobre]) if (q) { q.envMap = env; q.envMapIntensity = 1.15; } }
  // ================================================================ skid (base e estrutura)
  const skid = new THREE.Group(); scene.add(skid);
  skid.add(I.fundir(P3.base(-1.6, 1.7, -0.75, 0.75)));
  const R1 = 0.0167, YL = 1.15, ZL = 0.45;                         // tubo de 1" e a linha de recalque na frente do skid

  // ================================================================ TQ-01 reservatório (inox, 200 L)
  const TQ1 = { x: -1.1, z: -0.25, r: 0.32, y0: 0.3, h: 0.65 };
  { const g = new THREE.Group(); g.position.set(TQ1.x, 0, TQ1.z); skid.add(g);
    const rv = P3.reservatorio(TQ1, raioX(P3.mt.inox)), c = rv.g; g.add(c); TQ1.visor = rv.nivel;
    { const b = new THREE.Group(); P3.bocal(b, V(-TQ1.r, 0.4, 0), V(-1, 0, 0), R1 * 1.2, 0.05); P3.bocal(b, V(0, TQ1.y0 + TQ1.h + 0.072, -0.05), V(0, 1, 0), R1, 0.02); P3.bocal(b, V(0.1, TQ1.y0 + TQ1.h + 0.066, -0.12), V(0, 1, 0), R1, 0.02); g.add(I.fundir(b)); }
    const ag = malha(new THREE.CylinderGeometry(TQ1.r - 0.006, TQ1.r - 0.006, 1, 40), m.agua, false); g.add(ag); TQ1.agua = ag; ag.visible = false;
    clic(c, { tag: 'TQ-01', nome: 'Reservatório', txt: 'Tanque de inox com a água da planta. Recebe o retorno do resfriador e o ladrão do TQ-02. A bomba aspira daqui.' });
    etq('TQ-01', V(TQ1.x, TQ1.y0 + TQ1.h + 0.12, TQ1.z), (R) => `${br(R.t1, 1)} °C`, 'tq1'); }

  // ================================================================ B-01 bomba centrífuga + motor (eixo em X; sucção em -X)
  const BX = -1.25, BZ = ZL, vivo = { giro: 0 };
  const bomba = I.bomba({ monobloco: true, medidas: [25, 20, 75.5, 296, 100, 141.5, 46, 100, 70, 190, 150, 19], rotor: 110, rFlange: 0.055, cor: 0x1f4f8f, base: false, tag: 'B-01', placa: ['B-01', 'Q 2,4 m³/h  H 20 m', '1710 rpm'], placaEm: [0.2, 0.062, 0.062], placaGira: [-0.78, 0, 0] });
  { const g = new THREE.Group(); g.position.set(BX, 0.18, BZ); g.add(bomba.g); skid.add(g); { const q = new THREE.Group(); q.position.set(BX + 0.28, 0.086, BZ); for (const s of [-1, 1]) { const u = P3.perfilU(0.95, 'x', s, 0.094, 0.05); u.position.z = s * 0.15; q.add(u); const w = P3.perfilU(0.3, 'z', s, 0.094, 0.05); w.position.x = s * 0.45; q.add(w); }
      q.add(cx(0.94, 0.008, 0.25, m.estrutura, 0, 0.09, 0)); for (const x of [-0.42, -0.1, 0.42]) for (const z of [-0.15, 0.15]) P3.paraf(q, x, 0.099, z, 0.009, 0.008); skid.add(I.fundir(q)); }
    criarMotor().then((mt) => { vivo.motor = mt; mt.grupo.rotation.y = Math.PI; mt.grupo.position.set(bomba.xMotor + 0.031, bomba.hEixo, 0); g.add(mt.grupo); mt.grupo.traverse((o) => { if (o.isMesh) { o.userData.clique = INFO.motor; clicaveis.push(o); } }); mt.raioX(op.raioX); marcar(); }).catch((e) => console.error('motor 3D não carregou: ' + e.message)).finally(() => { carregou = true; });
    clic(bomba.g, { tag: 'B-01', nome: 'Bomba centrífuga', txt: 'Bomba centrífuga com motor de 1,5 kW, 4 polos, acionada pelo inversor CFW500. Pressão e vazão seguem as leis de afinidade: pressão com o quadrado da rotação.' });
    etq('B-01', V(BX + 0.1, 0.62, BZ), (R) => `${br(R.inv.f, 1)} Hz · ${R.inv.rpm} rpm`, 'b01'); }
  const INFO = { motor: { tag: 'M-01', nome: 'Motor de indução 1,5 kW', txt: 'Motor trifásico de gaiola, 4 polos, 380 V, 4,3 A, 1710 rpm. No Raio-X aparecem o rotor e o estator.' } };
  const yDesc = 0.18 + bomba.hEixo + bomba.h2;                      // face da descarga da bomba

  // ================================================================ tubulação (verde: água, NBR 6493)
  const tubos = new THREE.Group(); skid.add(tubos); const mTubo = raioX(m.tuboAgua);
  const T = (pts, r = R1, o) => { const g = I.tubo(pts, r, mTubo, o); tubos.add(g); return g; };
  // sucção: fundo do TQ-01 → bomba
  const YS = 0.18 + bomba.hEixo, XS = TQ1.x - 0.45; T([V(TQ1.x - TQ1.r - 0.04, 0.4, TQ1.z), V(XS, 0.4, TQ1.z), V(XS, YS, TQ1.z), V(XS, YS, 0.09 - 0.055)], R1 * 1.2); T([V(XS, YS, 0.09 + 0.055), V(XS, YS, BZ), V(BX - bomba.a, YS, BZ)], R1 * 1.2);
  { const vs = I.valvulaGaveta(25, {}); vs.g.scale.setScalar(0.9); vs.g.rotation.y = Math.PI / 2; vs.g.position.set(XS, YS, 0.09); skid.add(I.fundir(vs.g)); clic(vs.g, { tag: 'HV-02', nome: 'Válvula de bloqueio da sucção', txt: 'Válvula gaveta que isola a bomba do reservatório para manutenção. Na operação fica sempre toda aberta: estrangular a sucção faz a bomba cavitar. Aqui ela é fixa (aberta).' });
    const f = I.flangeEm(V(BX - bomba.a - 0.003, YS, BZ), V(-1, 0, 0), R1 * 1.2, I.M.zinco, { pescoco: 0.01 }); skid.add(f, I.flangeEm(V(BX, yDesc + 0.003, BZ), V(0, 1, 0), R1, I.M.zinco, { pescoco: 0.01 })); }
  // recalque: bomba ↑ linha → PT-01 → filtro → FIT-01 → FV-01 → ↑ → TQ-02
  const TQ2 = { x: 1.15, z: 0.15, r: 0.15, y0: 0.9, h: 0.8 }, yTopo = TQ2.y0 + TQ2.h;
  const X = { pt: -0.85, filtro: -0.52, fit: -0.1, fv: 0.52 };
  const YR = 0.64, YB = 0.83, kV = 0.88; T([V(BX, yDesc, BZ), V(BX, YR - 0.057, BZ)]); T([V(BX, YR + 0.057, BZ), V(BX, YB - 0.055, BZ)]); T([V(BX, YB + 0.055, BZ), V(BX, YL, BZ), V(X.filtro - 0.09, YL, BZ)]);   // retenção e bloqueio na subida
  T([V(X.filtro + 0.09, YL, BZ), V(X.fit - 0.1, YL, BZ)]); T([V(X.fit + 0.1, YL, BZ), V(X.fv - 0.092, YL, BZ)]);
  T([V(X.fv + 0.092, YL, BZ), V(0.9, YL, BZ), V(0.9, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, TQ2.z), V(TQ2.x - 0.06, yTopo + 0.03, TQ2.z)]);
  for (const x of [-0.3, 0.2, 0.75]) { const s = P3.coluna(YL, R1); s.position.set(x, 0, BZ); skid.add(s); }
  // filtro Y
  { const f = I.filtroY(25, {}).g; f.position.set(X.filtro, YL, BZ); f.scale.setScalar(0.72); skid.add(f); clic(f, { tag: 'FY', nome: 'Filtro Y', txt: 'Segura partículas antes do medidor e da válvula. Entupido, aumenta a perda de carga da linha (falha 11).' }); }

  // ================================================================ PT-01: Smar LD301 manométrico numa tomada com válvula de bloqueio
  { const g = new THREE.Group(); g.position.set(X.pt, YL + R1, BZ); skid.add(g); const t = D3.smarLD301('M', smarLcd('PT')); g.add(t.g); vivo.smPT = t; foco('PT', t.g, V(-0.078, 0.165, -0.01), 0.128, [0.34, 0.52, 1]); cabos.push([g, t.cabo, 'frente']);
    clic(g, { tag: 'PT-01', id: 'PT', inst: 'PT', nome: 'Transmissor de pressão Smar LD301', txt: 'Sensor capacitivo: mede a pressão no recalque da bomba. Faixa de projeto 0 a 4 bar = 4 a 20 mA. O visor é o do próprio transmissor (mostra também o ajuste local com a chave magnética). É a PV do PIC-01.' });
    etq('PT-01', V(X.pt, YL + 0.42, BZ), (R) => `${br(R.tx.PT.pv, 2)} bar`, 'PT'); }
  // manômetro local no recalque
  const mano = I.manometro(0.04, true, { fim: 4, un: 'bar' }); mano.g.position.set(X.pt + 0.22, YL + R1, BZ); skid.add(mano.g);

  // ================================================================ FIT-01: Endress+Hauser Proline Promag W 10, DN25
  { const g = new THREE.Group(); g.position.set(X.fit, YL, BZ); skid.add(g);
    const f = D3.promag10((R) => { const x = R.inst.campo.FIT, d = x.v, c = Object.fromEntries(x.campos.map((q) => [q[0], q[3]])), n = (v) => String(v).replace('.', ','); return { num: br(d.q, 2), linha2: br(d.mA, 2) + ' mA', ok: d.ok, off: !R.inst.en, pag: pagFit, cfg: `Upper range (20 mA)=${n(c.urv)} dm³/min;Lower range (4 mA)=${n(c.lrv)} dm³/min;Flow damping=${n(c.amortVazao)} s;Low flow cutoff=${n(c.corte)} dm³/min` }; }); g.add(f.g); vivo.fit = f; foco('FIT', f.g, V(0, 0.09, 0), 0.19, [0.32, 0.3, 1]); cabos.push([g, f.cabo, 'frente', 0.09, -0.045]);
    for (const s of [-1, 1]) { const cf = I.torno([[R1, 0.0016], [0.0254, 0.0016], [0.0254, 0.0032], [0.0528, 0.0032], [0.054, 0.0045], [0.054, 0.0128], [0.0528, 0.014], [0.0225, 0.014], [0.0205, 0.018], [R1 + 0.001, 0.027], [R1, 0.027]], I.M.inox, 40); cf.rotation.z = -s * Math.PI / 2; cf.position.x = s * 0.0915; g.add(cf); }        // contraflanges da linha
    clic(g, { tag: 'FIT-01', id: 'FIT', inst: 'FIT', nome: 'Medidor de vazão eletromagnético Proline Promag W 10', txt: 'A água (condutora) atravessa um campo magnético e gera nos eletrodos uma tensão proporcional à velocidade (lei de Faraday). Sem partes móveis e sem perda de carga. A saída de 4 a 20 mA depende do fim de escala configurado no transmissor. PV do FIC-01.' });
    etq('FIT-01', V(X.fit, YL + 0.3, BZ), (R) => `${br(R.tx.FIT.pv, 1)} L/min`, 'FIT'); }

  // ================================================================ FV-01 válvula de controle globo com atuador de diafragma e posicionador FY-01
  const fv = I.valvulaControle(25, { cor: 0x2e7d5b, posicionador: false });
  { const g = new THREE.Group(); g.position.set(X.fv, YL, BZ); g.add(fv.g); skid.add(g);
    const fy = D3.smarFY301(smarLcd('FY')); fy.g.position.set(0.168, fv.yPos - 0.009, 0.036); g.add(fy.g); vivo.fy = fy; foco('FY', fy.g, V(-0.012, 0.136, 0.01), 0.148, [0.12, 0.22, 1]); cabos.push([fy.g, fy.cabo, 'frente']);
    // suporte zincado que prende o posicionador ao jugo; ímã linear (67 mm) no braço que sobe e desce com a haste, com o nariz do sensor Hall dentro da canaleta
    { const zn = I.M.zinco, y0 = fv.yPos - 0.009; g.add(cx(0.15, 0.074, 0.004, zn, 0.121, y0 + 0.0775, 0.0055), cx(0.004, 0.074, 0.03, zn, 0.047, y0 + 0.0775, -0.0075)); for (const y of [0.05, 0.105]) for (const sx of [-1, 1]) g.add(em(emZe(cil(0.005, 0.004, zn, 6)), 0.168 + sx * 0.012, y0 + y, 0.0015)); for (const y of [0.055, 0.1]) g.add(em(emXe(cil(0.0052, 0.005, zn, 6)), 0.0435, y0 + y, -0.012));
      const im = new THREE.Group(), mp = S({ color: 0x1d2433, roughness: 0.45 }); fv.haste.add(im); im.add(cx(0.0645, 0.067, 0.0105, mp, 0.168, fv.yPos, -0.0275), cx(0.0232, 0.067, 0.0225, mp, 0.168 - 0.02065, fv.yPos, -0.011), cx(0.0232, 0.067, 0.0225, mp, 0.168 + 0.02065, fv.yPos, -0.011), cx(0.19, 0.022, 0.004, zn, 0.0905, fv.yPos, -0.0348), cx(0.004, 0.022, 0.036, zn, -0.003, fv.yPos, -0.0185), em(cil(0.0085, 0.024, I.M.usinado, 20), 0, fv.yPos, 0)); for (const y of [-0.0075, 0.0075]) im.add(em(emZe(cil(0.0045, 0.004, zn, 6)), 0.168, fv.yPos + y, -0.0385)); }
    // ar de instrumentos: tubo do posicionador ao atuador; filtro regulador com manômetro preso ao jugo por uma cantoneira; tubo vindo do coletor de ar
    const pf0 = fy.g.position, yA = fv.h - 0.075, oS = pf0.clone().add(fy.saida), oE = pf0.clone().add(fy.ar); g.add(D3.conduite([oS, V(oS.x - 0.012, oS.y, oS.z), V(0.066, oS.y + 0.012, oS.z + 0.006), V(0.06, oS.y + 0.05, 0.05), V(0.05, yA - 0.022, 0.04), V(0.036, yA - 0.006, 0.014), V(0.03, yA + 0.004, 0)], 0.0036, m.cobre, 44));
    const fr = P3.filtroRegulador(); fr.position.set(-0.13, fv.yPos - 0.03, 0.03); g.add(fr); g.add(cx(0.115, 0.026, 0.004, I.M.zinco, -0.088, fv.yPos + 0.005, -0.04), cx(0.004, 0.026, 0.04, I.M.zinco, -0.032, fv.yPos + 0.005, -0.022));
    vivo.manoAr = I.manometro(0.0175, false, { fim: 7, un: 'bar' }); vivo.manoAr.g.position.set(0, 0, 0.03); fr.add(vivo.manoAr.g);
    g.add(D3.conduite([V(-0.097, fv.yPos - 0.03, 0.03), V(-0.08, fv.yPos - 0.034, 0.03), V(-0.062, fv.yPos - 0.045, 0.055), V(-0.02, fv.yPos - 0.052, 0.068), V(0.03, fv.yPos - 0.045, 0.066), V(0.05, oE.y - 0.03, 0.05), V(0.06, oE.y - 0.004, 0.03), V(oE.x - 0.014, oE.y, oE.z), oE], 0.0036, m.cobre, 56));
    g.add(D3.conduite([V(-0.163, fv.yPos - 0.03, 0.03), V(-0.19, fv.yPos - 0.04, 0.05), V(-0.2, fv.yPos - 0.14, 0.12), V(-0.2, 0.44 - YL, 0.24), V(-0.2, 0.32 - YL, 0.27)], 0.0036, m.cobre, 30));
    clic(g, { tag: 'FV-01', id: 'FV', inst: 'FY', nome: 'Válvula de controle com posicionador Smar FY301', txt: 'Globo DN25 com interno reduzido (Kvs 1,6 m³/h), característica igual porcentagem, atuador de diafragma ar para abrir: sem ar ou sem sinal, fecha. O posicionador recebe 4 a 20 mA e leva a haste à posição pedida.' });
    etq('FV-01', V(X.fv, YL + fv.h + 0.08, BZ), (R) => `${br(R.x, 1)} %`, 'FV'); }

  // ================================================================ TQ-02 vaso de processo (inox com visor de nível, Ø 300 × 800 mm) com estrutura
  { const g = new THREE.Group(); g.position.set(TQ2.x, 0, TQ2.z); skid.add(g);
    // vaso de processo em aço inox com um visor de nível de vidro em toda a altura, na frente (abertura de 70°)
    const AB = 0.61, costado = raioX(P3.mt.inox), fx = new THREE.Group(), casco = malha(new THREE.CylinderGeometry(TQ2.r, TQ2.r, TQ2.h, 64, 1, true, AB, 2 * Math.PI - 2 * AB), costado); casco.position.y = TQ2.y0 + TQ2.h / 2; g.add(casco);
    const tub = malha(new THREE.CylinderGeometry(TQ2.r - 0.001, TQ2.r - 0.001, TQ2.h, 16, 1, true, -AB, 2 * AB), m.acrilico, false); tub.position.y = TQ2.y0 + TQ2.h / 2; tub.renderOrder = 3; g.add(tub);
    for (const sg of [-1, 1]) { const b = cx(0.022, TQ2.h, 0.01, m.inox, Math.sin(sg * AB) * (TQ2.r + 0.003), TQ2.y0 + TQ2.h / 2, Math.cos(sg * AB) * (TQ2.r + 0.003)); b.rotation.y = sg * AB; g.add(b);                    // moldura aparafusada do visor
      for (let i = 0; i < 9; i++) g.add(em(emZe(cil(0.004, 0.006, m.base, 6)), Math.sin(sg * AB) * (TQ2.r + 0.009), TQ2.y0 + 0.05 + i * 0.0875, Math.cos(sg * AB) * (TQ2.r + 0.009))); }
    for (const y of [TQ2.y0 + 0.27, TQ2.y0 + 0.54]) { const sol = malha(new THREE.TorusGeometry(TQ2.r + 0.0008, 0.0022, 6, 40, 2 * Math.PI - 2 * AB), costado, false); sol.rotation.x = Math.PI / 2; sol.rotation.z = -(Math.PI / 2 - AB) - (2 * Math.PI - 2 * AB) + Math.PI; sol.position.y = y; g.add(sol); }   // cordões de solda das virolas
    { const pl2 = I.placa(['TQ-02', 'Vaso de processo', 'Ø 300 × 800 · AISI 304'], 0.11, 0.06); pl2.rotation.y = 1.25; pl2.position.set(Math.sin(1.25) * (TQ2.r + 0.003), TQ2.y0 + 0.62, Math.cos(1.25) * (TQ2.r + 0.003)); g.add(pl2); }
    for (const y of [TQ2.y0 - 0.012, yTopo + 0.012]) { const fl = cil(TQ2.r + 0.035, 0.024, m.inox, 48); fl.position.y = y; g.add(fl); }
    for (const y of [TQ2.y0 - 0.03, yTopo + 0.03]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26, t = cil(0.0055, 0.012, m.base, 6); t.position.set(Math.cos(a) * (TQ2.r + 0.022), y, Math.sin(a) * (TQ2.r + 0.022)); g.add(t); }   // parafusos dos flanges do tampo e do fundo
    // estrutura de perfis, bocais flangeados, olhais e respiro do tampo
    g.add(P3.pedestal(TQ2.y0 - 0.024)); { P3.bocal(fx, V(-0.06, yTopo + 0.024, 0), V(0, 1, 0), R1, 0.03); P3.bocal(fx, V(0, TQ2.y0 + 0.78, -TQ2.r), V(0, 0, -1), R1 * 0.9, 0.04); for (const a of [2.2, 5.3]) { const o = cx(0.04, 0.05, 0.007, P3.mt.inox, Math.cos(a) * 0.135, yTopo + 0.045, Math.sin(a) * 0.135); o.rotation.y = -a; fx.add(o); }
      fx.add(I.tubo([V(0.02, yTopo + 0.02, -0.1), V(0.02, yTopo + 0.1, -0.1), V(0.075, yTopo + 0.1, -0.1), V(0.075, yTopo + 0.07, -0.1)], 0.0085, P3.mt.inox, { raio: 0.02 }), em(cil(0.011, 0.01, m.preto, 16), 0.075, yTopo + 0.068, -0.1)); g.add(I.fundir(fx)); }
    const ag = malha(new THREE.CylinderGeometry(TQ2.r - 0.004, TQ2.r - 0.004, 1, 44), m.agua, false); ag.renderOrder = 1; g.add(ag); TQ2.agua = ag;
    const sf = P3.superficie(TQ2.r - 0.004), sup = sf.s; sup.renderOrder = 2; sup.add(sf.bolhas); g.add(sup); TQ2.sup = sup; TQ2.sf = sf;
    const jato = malha(new THREE.CylinderGeometry(0.012, 0.016, 1, 12), m.aguaSup, false); jato.position.set(-0.06, 0, 0); g.add(jato); TQ2.jato = jato;
    // régua graduada em cm
    const reg = visor(0.04, TQ2.h, (q, W, H) => { q.fillStyle = '#f4f4ee'; q.fillRect(0, 0, W, H); q.fillStyle = '#111'; q.textBaseline = 'middle'; q.font = `700 ${W * 0.36}px Arial`; for (let c = 0; c <= 80; c += 2) { const y = H - c / 80 * H, g10 = c % 10 === 0; q.fillRect(0, y - 1, g10 ? W * 0.5 : W * 0.26, 2); if (g10 && c > 0 && c < 80) q.fillText(String(c), W * 0.56, y); } return 'r'; }, 64);
    reg.position.set(-0.055, TQ2.y0 + TQ2.h / 2, TQ2.r + 0.003); g.add(reg);
    // ladrão (extravasor) em 78 cm, voltando ao reservatório
    const yLad = TQ2.y0 + 0.78, zL = -0.7, yL2 = TQ1.y0 + TQ1.h + 0.2; for (const x of [0.75, -0.75]) { const s = P3.coluna(0.62, R1 * 0.9); s.position.set(x, 0, zL); skid.add(s); } tubos.add(I.tubo([V(TQ2.x, yLad, TQ2.z - TQ2.r - 0.04), V(TQ2.x, yLad, zL), V(TQ2.x, 0.62, zL), V(TQ1.x + 0.1, 0.62, zL), V(TQ1.x + 0.1, yL2, zL), V(TQ1.x + 0.1, yL2, TQ1.z - 0.12), V(TQ1.x + 0.1, TQ1.y0 + TQ1.h + 0.09, TQ1.z - 0.12)], R1 * 0.9, mTubo));
    clic(tub, { tag: 'TQ-02', nome: 'Tanque de processo', txt: 'Vaso de aço inox Ø 300 × 800 mm com visor de nível de vidro na frente: 0,707 L por centímetro. Entra a vazão da FV-01 e sai por gravidade pela HV-01. É o processo da malha de nível.' });
    etq('TQ-02', V(TQ2.x + 0.3, TQ2.y0 + 0.4, TQ2.z), (R) => `${br(R.h, 1)} cm`, 'tq2'); }
  // LT-01: VEGASON 61 num bocal da tampa
  { const g = new THREE.Group(); g.position.set(TQ2.x + 0.05, yTopo + 0.024, TQ2.z); skid.add(g);
    const v = D3.vegason61((R) => { const d = R.inst.vega.med; if (R.inst.vega.sem) return { num: '', alfa: '', barra: 0 }; return { num: br(d.pct, 1) + ' %', alfa: d.erro ? d.erro : 'LT-01', barra: d.pct / 100 }; }); g.add(v.g); foco('LT1', v.g, V(0, 0.13, 0), 0.105, [0.34, 0.9, 0.72]); cabos.push([g, v.cabo, 'fundo', 0.26]);
    const feixe = malha(new THREE.ConeGeometry(0.075, 0.82, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }), false); feixe.position.y = -0.088 - 0.41; g.add(feixe); vivo.feixe = feixe;
    clic(v.g, { tag: 'LT-01', id: 'LT1', inst: 'LT1', nome: 'Transmissor de nível ultrassônico VEGASON 61', txt: 'Mede a distância até a superfície pelo tempo de voo do pulso de ultrassom, sem tocar no líquido. O nível sai da calibração de mínimo e de máximo feita no módulo de ajuste (as quatro teclas sob a tampa).' });
    etq('LT-01', V(TQ2.x + 0.05, yTopo + 0.27, TQ2.z), (R) => `${br(R.tx.LT1.pv, 1)} cm`, 'LT1'); }
  // LT-02: Smar LD301 de nível, flangeado no bocal do fundo
  { const g = new THREE.Group(); g.position.set(TQ2.x + TQ2.r + 0.085, TQ2.y0 + 0.012, TQ2.z); skid.add(g); { const b = I.torno([[R1, 0.0016], [0.0254, 0], [0.0254, 0.0016], [0.0533, 0.0016], [0.054, 0.0026], [0.054, 0.0138], [0.053, 0.0148], [0.0235, 0.0148], [0.0205, 0.02], [R1 + 0.001, 0.03], [R1, 0.03]], P3.mt.inox, 48); b.rotation.z = Math.PI / 2; b.position.x = -0.001; g.add(b, em(emXe(cil(R1, 0.07, P3.mt.inox, 28)), -0.051, 0, 0)); } const t = D3.smarLD301('L', smarLcd('LT2')); g.add(t.g); vivo.smLT2 = t; foco('LT2', t.g, V(0.12, 0.052, 0), 0.142, [0.3, 0.5, 1]); cabos.push([g, t.cabo, 'fundo']);
    clic(g, { tag: 'LT-02', id: 'LT2', inst: 'LT2', nome: 'Transmissor de nível Smar LD301 (pressão hidrostática)', txt: 'Mede o peso da coluna de água: p = ρ·g·h. Cada centímetro de água vale 10 mmH2O. Não sente espuma nem turbulência, mas depende da densidade.' });
    etq('LT-02', V(TQ2.x + TQ2.r + 0.255, TQ2.y0 + 0.24, TQ2.z), (R) => `${br(R.tx.LT2.pv, 1)} cm`, 'LT2'); }
  // chaves de nível VEGASWING 61 (garfo vibratório): LSH-01 em 70 cm e LSL-01 em 8 cm
  function chaveNivel(cm, k, info) { const g = new THREE.Group(); g.position.set(TQ2.x, TQ2.y0 + cm / 100, TQ2.z - TQ2.r); const c = D3.vegaswing61(info.tag, k, (R) => R.inst.campo[k].v); g.add(c.g); foco(k, c.g, V(0, -0.005, -0.1), 0.095, [0.42, 0.3, -1]); skid.add(g); clic(g, info); cabos.push([g, c.cabo, 'fundo']); return c; }
  vivo.lsh = chaveNivel(70, 'LSH', { tag: 'LSH-01', inst: 'LSH', nome: 'Chave de nível alto VEGASWING 61', txt: 'O garfo vibra a cerca de 1200 Hz no ar; coberto pelo líquido, a frequência cai e a eletrônica comuta o relé. Em 70 cm. A lâmpada, que aparece pela tampa, fica verde com o relé energizado e vermelha com ele desenergizado. Clique na tampa para abrir e mexer nas chaves.' });
  vivo.lsl = chaveNivel(8, 'LSL', { tag: 'LSL-01', inst: 'LSL', nome: 'Chave de nível baixo VEGASWING 61', txt: 'Em 8 cm. O relé dela está em série com o contator do aquecedor: sem água, o aquecedor não liga. O modo (A ou B) é uma chave DIL dentro do invólucro.' });

  // ================================================================ saída do TQ-02 → HV-01 → TQ-03 aquecedor → TT-01 → resfriador → TQ-01
  const AQ = { x: 0.45, y: 0.5, z: -0.42, r: 0.085, L: 0.6 }, RS = { x: -0.37, y: 0.62, z: -0.42 }, XV = -0.76, ZV = -0.52;
  const hv = I.valvulaEsfera(25, {});
  { T([V(TQ2.x, TQ2.y0 - 0.024, TQ2.z), V(TQ2.x, 0.78, TQ2.z)]);
    const g = new THREE.Group(); g.position.set(TQ2.x, 0.7, TQ2.z); g.rotation.z = Math.PI / 2; g.add(hv.g); hv.g.scale.setScalar(0.8); skid.add(g);
    const alav = new THREE.Group(); alav.add(cx(0.15, 0.012, 0.022, I.M.vermelho, 0.06, 0, 0)); hv.topo.add(alav); vivo.alavanca = alav;
    clic(g, { tag: 'HV-01', nome: 'Válvula manual de saída', txt: 'É o "consumo" do tanque: abrir ou fechar a HV-01 é o distúrbio clássico da malha de nível. A vazão de saída depende da abertura e da raiz da coluna de água.' });
    etq('HV-01', V(TQ2.x + 0.22, 0.7, TQ2.z), (R) => `${Math.round(R.hv)} % · ${br(R.qs, 1)} L/min`, 'HV');
    T([V(TQ2.x, 0.62, TQ2.z), V(TQ2.x, AQ.y, TQ2.z), V(TQ2.x, AQ.y, AQ.z - 0.16), V(AQ.x + AQ.L / 2 - 0.05, AQ.y, AQ.z - 0.16), V(AQ.x + AQ.L / 2 - 0.05, AQ.y, AQ.z - AQ.r - 0.004)]);
    // aquecedor de passagem: casco de inox isolado, flange com as resistências e caixa de ligação
    const a = new THREE.Group(); a.position.set(AQ.x, AQ.y, AQ.z); skid.add(a);
    const cor3 = P3.aquecedor(AQ, raioX(P3.mt.alum)); a.add(cor3.g); vivo.vapor = P3.vapor(); vivo.vapor.g.position.copy(cor3.boca); a.add(vivo.vapor.g);
    const res = new THREE.Group(); for (let i = 0; i < 3; i++) { const an = i * 2.094 + 0.5, u = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(AQ.L / 2, 0.012, 0), V(-AQ.L / 2 + 0.07, 0.012, 0), V(-AQ.L / 2 + 0.05, 0, 0), V(-AQ.L / 2 + 0.07, -0.012, 0), V(AQ.L / 2, -0.012, 0)]), 40, 0.006, 8), m.resist); u.position.set(0, Math.cos(an) * 0.04, Math.sin(an) * 0.04); u.rotation.x = an; res.add(u); } a.add(res);
    // termostato de segurança TSHH-01 (bulbo no casco)
    { const kp = D3.kp81((R) => R.inst.campo.TSHH.v); kp.g.position.set(-0.1, AQ.r + 0.115, 0.03); a.add(kp.g, cx(0.07, 0.13, 0.003, I.M.zinco, -0.1, AQ.r + 0.066, 0.0062), cx(0.07, 0.003, 0.03, I.M.zinco, -0.1, AQ.r + 0.003, -0.0085)); vivo.kp = kp; cabos.push([kp.g, kp.cabo, 'fundo', 0.17]); foco('TSHH', kp.g, V(-0.004, 0.0, 0.01), 0.07, [0.24, 0.5, 1]);
      a.add(em(cil(0.00475, 0.03, m.cobre, 12), -0.165, AQ.r + 0.038, 0), em(cil(0.0075, 0.05, m.inox, 12), -0.165, AQ.r + 0.01, 0), em(cil(0.011, 0.012, m.inox, 6), -0.165, AQ.r + 0.002, 0));                                      // bainha do bulbo no casco
      const pc = kp.g.position.clone().add(kp.capilar), esp = []; for (let i = 0; i <= 60; i++) { const t = i / 60, an = -Math.PI / 2 + t * Math.PI * 7.4; esp.push(V(pc.x - 0.04 + Math.cos(an) * 0.0235, pc.y - 0.002 + Math.sin(an) * 0.0235, pc.z + 0.012 + t * 0.009)); }                       // sobra do capilar enrolada e amarrada, pendurada ao lado da caixa
      a.add(D3.conduite([pc, V(pc.x - 0.004, pc.y - 0.012, pc.z + 0.004), ...esp, V(-0.172, AQ.r + 0.085, 0.012), V(-0.165, AQ.r + 0.046, 0)], 0.0011, I.M.zinco, 220));
      clic(kp.g, { tag: 'TSHH-01', inst: 'TSHH', nome: 'Termostato de segurança Danfoss KP 81', txt: 'Bulbo e capilar cheios de fluido: quando o bulbo aquece, o fole abre o contato, que está em série com a bobina do contator K2. Não depende do CLP. Depois de atuar, só volta pelo botão de rearme.' }); }
    clic(a, { tag: 'TQ-03', id: 'TY', nome: 'Aquecedor de passagem 12 kW', txt: 'Três resistências de 4 kW alimentadas pelo controlador de potência TY-01 (4 a 20 mA = 0 a 100 %). O contator K2 só fecha com vazão (FSL-01), nível (LSL-01) e o termostato TSHH-01 armado.' });
    etq('TQ-03', V(AQ.x, AQ.y + 0.26, AQ.z), (R) => `${br(R.pot, 1)} kW · ${br(R.t3, 1)} °C`, 'TY');
    // saída do aquecedor (por cima), trecho do tempo morto, TT-01 e resfriador
    const xs = AQ.x - AQ.L / 2 + 0.045; T([V(xs, AQ.y + AQ.r - 0.005, AQ.z), V(xs, RS.y + 0.24, AQ.z), V(RS.x + 0.285, RS.y + 0.24, RS.z)]);
    // TT-01: Omnigrad S TR66 (poço de barra) com o transmissor iTEMP TMT182 dentro do cabeçote
    const xt = 0.02, tt = new THREE.Group(); tt.position.set(xt, RS.y + 0.24 + R1, AQ.z); skid.add(tt); { const t = D3.tr66((R) => ({ fios: R.inst.tr66.p.conexao })); tt.add(t.g); vivo.tt = t; foco('TT', t.g, V(0.01, 0.1, 0), 0.115, [0.42, 0.75, 1]); cabos.push([tt, t.cabo, 'fundo']); }
    clic(tt, { tag: 'TT-01', id: 'TT', inst: 'TT', nome: 'Omnigrad S TR66 com transmissor iTEMP TMT182', txt: 'Pt100 dentro de um poço usinado de barra: o poço protege, mas atrasa a leitura (t90 de dezenas de segundos). O transmissor fica dentro do cabeçote e não tem visor: configura-se por HART. O trecho de tubo entre o aquecedor e o sensor é o tempo morto da malha. PV do TIC-01.' });
    { const tb = I.manometro(0.032, true, { fim: 120, un: '°C' }); tb.g.position.set(xt + 0.115, RS.y + 0.24 + R1 * 1.9 + 0.055, AQ.z); skid.add(tb.g); vivo.termo = tb; }                                                // termômetro bimetálico local
    etq('TT-01', V(xt, RS.y + 0.5, AQ.z), (R) => `${br(R.tx.TT.pv, 1)} °C`, 'TT');
    // resfriador: serpentina aletada com ventilador axial
    const r = new THREE.Group(); r.position.set(RS.x, RS.y, RS.z); skid.add(r);
    const rf = P3.resfriador(RS.y); r.add(rf.g); vivo.helice = rf.helice;
    clic(r, { tag: 'E-01', nome: 'Resfriador a ar', txt: 'Serpentina aletada com ventilador: devolve a água quase à temperatura ambiente para o reservatório não aquecer durante a aula. O ventilador liga sozinho acima de 30 °C.' });
    T([V(RS.x - 0.285, RS.y - 0.2, RS.z), V(XV, RS.y - 0.2, RS.z), V(XV, RS.y - 0.2, ZV), V(XV, TQ1.y0 + TQ1.h + 0.16, ZV), V(TQ1.x, TQ1.y0 + TQ1.h + 0.16, ZV), V(TQ1.x, TQ1.y0 + TQ1.h + 0.16, TQ1.z - 0.05), V(TQ1.x, TQ1.y0 + TQ1.h + 0.095, TQ1.z - 0.05)]);
    // TT-02: Pt100 na tampa do reservatório, ligado ao Smar TT301 montado num tubo de 2"
    const t2 = new THREE.Group(); t2.position.set(TQ1.x + 0.19, TQ1.y0 + TQ1.h + 0.045, TQ1.z + 0.02); skid.add(t2); t2.add(em(cil(0.006, 0.05, m.inox, 12), 0, 0.025, 0), em(cil(0.011, 0.012, m.inox, 6), 0, 0.02, 0));
    { const c2 = I.torno([[0.009, 0], [0.024, 0.006], [0.027, 0.026], [0.02, 0.036], [0, 0.038]], D3.mt.cinzaEH, 24); c2.position.y = 0.05; t2.add(c2);
      const post = new THREE.Group(); post.position.set(TQ1.x + 0.46, 0.08, TQ1.z + 0.3); skid.add(post); const tx = D3.smarTT301(smarLcd('TT2'), 0.92); post.add(tx.g); vivo.smTT2 = tx; foco('TT2', tx.g, V(0, 0.965, 0.078), 0.098, [0.35, 0.5, 1]); cabos.push([post, tx.cabo, 'frente']);
      skid.add(D3.conduite([V(TQ1.x + 0.215, TQ1.y0 + TQ1.h + 0.115, TQ1.z + 0.02), V(TQ1.x + 0.31, TQ1.y0 + TQ1.h + 0.12, TQ1.z + 0.11), ...(() => { const e = tx.entrada.clone().add(post.position); return [V(e.x - 0.05, e.y + 0.012, e.z - 0.09), V(e.x - 0.04, e.y + 0.001, e.z - 0.015), V(e.x - 0.018, e.y, e.z), e]; })()], 0.0045, D3.mt.conduite, 22));
      clic(post, { tag: 'TT-02', id: 'TT2', inst: 'TT2', nome: 'Transmissor de temperatura Smar TT301', txt: 'Recebe o Pt100 do reservatório (3 fios) e manda 4 a 20 mA. Faixa de projeto 0 a 100 °C. Tem ajuste local com a chave magnética.' });
      etq('TT-02', V(TQ1.x + 0.46, 1.25, TQ1.z + 0.3), (R) => `${br(R.tx.TT2.pv, 1)} °C`, 'TT2'); }
    clic(t2, { tag: 'TE-02', id: 'TT2', inst: 'TT2', nome: 'Pt100 do reservatório', txt: 'Termorresistência Pt100 de 3 fios na tampa do TQ-01, ligada ao transmissor TT-02 (Smar TT301).' });
    // FSL-01: monitor de fluxo ifm SI5000 num tê, entre a HV-01 e o aquecedor
    { const g = new THREE.Group(); g.position.set(TQ2.x, AQ.y, -0.17); skid.add(g); const f = D3.si5000(); f.g.rotation.y = 1.0; g.add(f.g); vivo.fsl = f; foco('FSL', f.g, V(0, 0.074, 0.006), 0.05, [0.78, 1.0, 0.52]); cabos.push([f.g, f.cabo, 'fundo']);
      clic(g, { tag: 'FSL-01', inst: 'FSL', nome: 'Monitor de fluxo ifm SI5000', txt: 'Princípio calorimétrico: a ponta é aquecida e a água que passa rouba calor; quanto mais vazão, mais esfria. Os 10 LEDs mostram a vazão e o ponto de comutação. O contato dele está em série com o contator do aquecedor.' });
      etq('FSL-01', V(TQ2.x + 0.16, AQ.y + 0.14, -0.17), (R) => (R.fsl ? 'sem vazão' : 'vazão ok'), 'FSL'); }
    // isolamento térmico (chapa de alumínio) no trecho quente, do aquecedor ao resfriador
    { const iso = I.tubo([V(xs, AQ.y + AQ.r + 0.03, AQ.z), V(xs, RS.y + 0.24, AQ.z), V(xt + 0.05, RS.y + 0.24, AQ.z)], R1 * 1.9, raioX(P3.mt.alum), { raio: R1 * 3 }); tubos.add(iso, I.tubo([V(xt - 0.03, RS.y + 0.24, AQ.z), V(RS.x + 0.31, RS.y + 0.24, RS.z)], R1 * 1.9, raioX(P3.mt.alum), { raio: R1 * 3 })); for (const x of [xs - 0.06, xt + 0.05, xt - 0.03]) tubos.add(em(emXe(cil(R1 * 1.96, 0.008, m.inox, 20)), x, RS.y + 0.24, AQ.z)); }
  }

  // ================================================================ painel elétrico com o CFW500, a unidade de potência TY-01 e os indicadores
  const PN = { x: 2.35, z: -0.05, w: 0.8, h: 1.3, d: 0.28, y0: 0.55 };
  { const g = new THREE.Group(); g.position.set(PN.x, 0, PN.z); scene.add(g);
    // armário de chapa (RAL 7035), oco: fundo, laterais, teto e piso; a porta tem um visor de policarbonato por onde se vê a placa de montagem
    const yc = PN.y0 + PN.h / 2, zf = PN.d / 2 + 0.002, zi = -PN.d / 2 + 0.014, mPorta = S({ color: 0xe3e5e2, metalness: 0.3, roughness: 0.45 }), galvP = S({ color: 0xc9ced1, metalness: 0.75, roughness: 0.42 }), canal = S({ color: 0x9aa1a8, roughness: 0.7 });
    g.add(cx(PN.w, PN.h, 0.004, m.armario, 0, yc, -PN.d / 2), cx(0.004, PN.h, PN.d, m.armario, -PN.w / 2, yc, 0), cx(0.004, PN.h, PN.d, m.armario, PN.w / 2, yc, 0), cx(PN.w, 0.004, PN.d, m.armario, 0, PN.y0 + PN.h, 0), cx(PN.w, 0.004, PN.d, m.armario, 0, PN.y0, 0), P3.cavalete(PN));
    // porta inteiriça de chapa, com dobradiças à esquerda: abre para fora (clique nela, ou o botão da aba Inversor)
    const porta = new THREE.Group(); porta.position.set(-PN.w / 2, 0, zf); g.add(porta); const pf = new THREE.Group(); pf.position.set(PN.w / 2, 0, -zf); porta.add(pf); vivo.porta = porta;
    const folha = cx(PN.w - 0.012, PN.h - 0.012, 0.016, mPorta, 0, yc, zf - 0.004); pf.add(folha, cx(PN.w - 0.06, PN.h - 0.06, 0.004, S({ color: 0xcfd3d0, metalness: 0.3, roughness: 0.5 }), 0, yc, zf - 0.013));
    for (const y of [PN.y0 + 0.2, yc, PN.y0 + PN.h - 0.2]) g.add(em(cil(0.009, 0.07, m.inox, 12), -PN.w / 2 - 0.004, y, zf + 0.008));                                // dobradiças
    pf.add(cx(0.03, 0.13, 0.012, m.preto, PN.w / 2 - 0.05, PN.y0 + 0.62, zf + 0.01), em(emZe(cil(0.012, 0.016, m.inox, 16)), PN.w / 2 - 0.05, PN.y0 + 0.66, zf + 0.016));   // fecho com maçaneta
    { const pe = I.placa(['⚡ 380 V', 'Só pessoal autorizado'], 0.16, 0.06, '#f0c000'); pe.position.set(0, PN.y0 + 0.5, zf + 0.0045); pf.add(pe); }
    clic(folha, { tag: 'Painel', porta: true, nome: 'Painel de comando e força', txt: 'Armário de chapa com os indicadores e os sinaleiros na porta. Por dentro: inversor CFW500, controlador de potência EPack, contator K2, disjuntores, fonte de 24 Vcc, switch de rede e a régua de bornes do campo. Clique na porta para abrir ou fechar. Por dentro, clique nos disjuntores, nas teclas do inversor e do EPack e nos fusíveis.' });
    // por dentro: placa de montagem, canaletas, trilhos, proteção, fonte, switch, CFW500, EPack, K2, bornes e a fiação (painel3d.js)
    const gi = new THREE.Group(); g.add(gi); vivo.dentro = gi;                                                                                                  // com a porta fechada o interior nem é desenhado (centenas de peças a menos)
    const pin = montarInteriorPainel(THREE, I, D3, { m, malha, cx, cil, emXe, emZe, em, visor }, { g: gi, pf, PN, zi, zf, br, lampX: [-0.27, -0.09, 0.09, 0.19, 0.3], indX: [-0.27, -0.09, 0.09, 0.27] });
    const inv = pin.inv, ty = pin.ty; vivo.epack = pin.epack; vivo.pin = pin;
    clic(inv, { tag: 'SC-01', id: 'SC', inst: 'SC', nome: 'Inversor de frequência WEG CFW500', txt: 'Mecânica A (75 × 189 × 150 mm), montado na placa do painel. Aciona o motor da bomba. Recebe comando e referência de velocidade pela EtherNet/IP (ou pelas teclas, em LOC). É o elemento final das malhas de pressão e de vazão pelo inversor.' });
    clic(ty, { tag: 'TY-01', id: 'TY', inst: 'TY', nome: 'Controlador de potência Eurotherm EPack', txt: 'Tiristores em antiparalelo. Recebe 4 a 20 mA do TIC-01 e entrega a potência às resistências em trens de ciclos inteiros (burst). O tipo da entrada analógica e o modo de disparo são configurados no próprio aparelho. Ao lado, o contator K2 da cadeia de segurança.' });
    for (const id of ['G1', 'SW1', 'K2', 'K10', 'X1', 'Q1']) { const q = pin.pecas[id]; D3.zona(gi, q.t.x, q.t.y, q.t.z * 0.98, q.c.x, q.c.y, q.c.z, { acao: 'info', id, nome: id }); }                    // peças que só se consultam
    juntarZonas(g, { painel: true }); { const l = []; gi.traverse((o) => { if (o.isPointLight) l.push(o); }); g.add(...l); }                                          // a luminária fica fora do grupo: ligar e desligar luz recompila os materiais
    for (const [id, q] of Object.entries(pin.pecas)) foco(id, g, q.c, Math.max(q.t.x, q.t.y) * 0.62 + 0.012, id === 'TY' ? [0.02, 0.16, 1] : [0.06, 0.1, 1], { porta: true, caixa: q });
    foco('SC', g, pin.pecas.SC.c.clone().add(V(0, 0.012, 0.05)), 0.085, [0.03, 0.08, 1], { porta: true, caixa: pin.pecas.SC });
    // quatro indicadores digitais de painel (PV de cada malha) e sinaleiros
    const ind = [['FIC-01', (R) => br(R.tx.FIT.pv, 1), 'L/min'], ['PIC-01', (R) => br(R.tx.PT.pv, 2), 'bar'], ['LIC-01', (R) => br(R.tx[R.ltSel].pv, 1), 'cm'], ['TIC-01', (R) => br(R.tx.TT.pv, 1), '°C']];
    ind.forEach(([tag, f, un], i) => { const xx = -0.27 + i * 0.18, yy = PN.y0 + 1.08; pf.add(cx(0.15, 0.1, 0.012, m.preto, xx, yy, zf + 0.008));
      const tl = visor(0.13, 0.07, (q, W, H, R) => { const v = !R ? '--' : R.painel && !R.painel.v24 ? '' : f(R); q.fillStyle = '#120505'; q.fillRect(0, 0, W, H); q.fillStyle = '#ff3b2a'; q.textAlign = 'right'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.6}px Consolas, monospace`; q.fillText(v, W - 10, H * 0.4); q.fillStyle = '#d7dde2'; q.font = `600 ${H * 0.2}px Arial`; q.textAlign = 'left'; q.fillText(tag, 8, H * 0.86); q.textAlign = 'right'; q.fillText(un, W - 8, H * 0.86); return v; }, 256); tl.position.set(xx, yy, zf + 0.0145); pf.add(tl); });
    { const be = new THREE.Group(); be.position.set(0.3, PN.y0 + 0.92, zf + 0.006); pf.add(be); const cog = new THREE.Group(); cog.add(em(emZe(cil(0.012, 0.024, I.M.vermelho, 24)), 0, 0, 0.012), em(emZe(cil(0.021, 0.006, I.M.vermelho, 32, 0.0235)), 0, 0, 0.024), em(emZe(cil(0.0235, 0.007, I.M.vermelho, 32, 0.016)), 0, 0, 0.0305)); be.add(emZe(cil(0.033, 0.005, m.faixa, 32)), em(emZe(cil(0.0165, 0.012, m.preto, 24)), 0, 0, 0.007), cog); vivo.be = cog;
      const inf = { tag: 'BE-01', nome: 'Botão de emergência', txt: 'Cogumelo com trava, contato NF. Apertado, tira a tensão da bobina de subtensão do Q1 (o inversor perde a energia) e abre a cadeia da bobina do K2. Girar destrava, mas nada religa sozinho: o Q1 se arma à mão, dentro do painel.' };
      D3.zona(be, 0.066, 0.066, 0.05, 0, 0, 0.026, { acao: 'painel', id: 'BE', naPorta: true, nome: 'Emergência BE-01: apertar ou destravar' }); clic(be, inf); foco('BE', be, V(0, 0, 0.02), 0.075, [0.25, 0.25, 1], { porta: false });
      for (let i = 0; i < 5; i++) { const pc = D3.prensa(); pc.rotation.x = Math.PI; pc.position.set(-0.24 + i * 0.12, PN.y0 + 0.001, 0); g.add(pc); } }
    const lamp = (x, cor, emi) => { const l = em(malha(new THREE.SphereGeometry(0.018, 16, 12), S({ color: cor, emissive: emi, emissiveIntensity: 0, roughness: 0.3 }), false), x, PN.y0 + 0.92, zf + 0.012); l.scale.z = 0.6; pf.add(l, em(emZe(cil(0.022, 0.01, m.inox, 20)), x, PN.y0 + 0.92, zf + 0.005)); return l; };
    vivo.lBomba = lamp(-0.27, 0x0c3d1c, 0x22ff66); vivo.lAquec = lamp(-0.09, 0x4a2a00, 0xff9a1a); vivo.lAlarme = lamp(0.09, 0x4a0c08, 0xff2a18); vivo.lClp = lamp(0.19, 0x0a2a4a, 0x2a9bff);
for (const [x, t] of [[-0.27, 'BOMBA'], [-0.09, 'AQUECEDOR'], [0.09, 'ALARME'], [0.19, 'CLP'], [0.3, 'EMERGÊNCIA']]) { const l = D3.rotulo([t], 0.075, 0.014, '#f0f2f3', '#15181b', 0.72); l.position.set(x, PN.y0 + 0.868, zf + 0.0062); pf.add(l); }
    const tit = I.placa(['PLANTA PILOTO PID', 'Painel de comando e força'], 0.5, 0.07, '#e9ecee'); tit.position.set(0, PN.y0 + 1.22, zf + 0.006); pf.add(tit);
    etq('Painel', V(PN.x, PN.y0 + PN.h + 0.12, PN.z), (R) => (R.comando === 'clp' ? (R.clp.online ? 'CLP no comando' : 'CLP fora do ar') : 'controladores internos'), 'painel');
    // eletrocalha do painel até o skid
    { const q = new THREE.Group(); q.position.set(PN.x, 0, PN.z); for (let i = 0; i < 5; i++) { const x = -0.24 + i * 0.12, r = [0.0075, 0.006, 0.006, 0.0085, 0.005][i]; q.add(D3.conduite([V(x, PN.y0 - 0.025, 0), V(x, PN.y0 - 0.13, 0.004), V(x - 0.02, 0.3, 0.02 - i * 0.01), V(x - 0.05, 0.22, 0.02 - i * 0.01), V(x - 0.12, 0.21, 0.02 - i * 0.01)], r, i === 4 ? S({ color: 0x2a6fb5, roughness: 0.6 }) : m.cabo, 26)); } scene.add(I.fundir(q)); } }

  // ================================================================ infraestrutura de planta: leitos de cabos, conduítes dos instrumentos, ar de instrumentos, caixa de junção
  { const inf = new THREE.Group(); scene.add(inf); const ZT = 0.8, YT = 0.2, galv = m.eletroduto, furo = S({ color: 0x6f777c, metalness: 0.7, roughness: 0.5 });
    const leito = (x0, x1, z0, z1) => { const emX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = emX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, w = 0.1;
      inf.add(cx(emX ? L : w, 0.004, emX ? w : L, galv, cxm, YT, czm)); for (const s2 of [-1, 1]) inf.add(cx(emX ? L : 0.004, 0.04, emX ? 0.004 : L, galv, cxm + (emX ? 0 : s2 * w / 2), YT + 0.02, czm + (emX ? s2 * w / 2 : 0)));
      const n = Math.floor(L / 0.12); for (let i = 0; i < n; i++) inf.add(cx(emX ? 0.05 : 0.03, 0.0045, emX ? 0.03 : 0.05, furo, emX ? x0 + Math.sign(x1 - x0) * (i + 0.5) * 0.12 : cxm, YT, emX ? czm : z0 + Math.sign(z1 - z0) * (i + 0.5) * 0.12));                      // rasgos da chapa perfurada
      const k = Math.max(2, Math.round(L / 0.8)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; inf.add(cx(0.03, YT, 0.03, m.estrutura, emX ? x0 + (x1 - x0) * t : cxm, YT / 2, emX ? czm : z0 + (z1 - z0) * t)); } };
    leito(-1.6, 1.87, ZT, ZT); leito(-1.6, 1.87, -ZT, -ZT); leito(1.82, 1.82, -ZT, ZT); leito(1.82, PN.x + 0.3, PN.z, PN.z);
    // cabos de sinal dentro dos leitos (par trançado blindado, capa azul de instrumentação)
    const azulCabo = S({ color: 0x2a6fb5, roughness: 0.6 }); for (const z of [ZT, -ZT]) for (let i = 0; i < 4; i++) inf.add(em(emXe(cil(0.004, 3.3, azulCabo, 8)), 0.12, YT + 0.007, z - 0.03 + i * 0.012));
    for (let i = 0; i < 6; i++) inf.add(em(emZe(cil(0.004, 1.55, azulCabo, 8)), 1.795 + i * 0.01, YT + 0.007, 0));
    // conduíte flexível de cada instrumento até o leito mais próximo
    scene.updateMatrixWorld(true);
    for (const [obj, local, lado, dz = 0.09, dx = null] of cabos) { const p = obj.localToWorld(local.clone()), sg = lado === 'frente' ? 1 : -1, zt = sg * ZT, ex = dx == null ? (sg > 0 ? 0.06 : 0.12) : dx, q = V(p.x + ex, p.y - 0.07, p.z + sg * dz);
      inf.add(D3.conduite([p, V(p.x + Math.sign(ex) * 0.03, p.y - 0.005, p.z + sg * 0.02), V(q.x - Math.sign(ex) * 0.004, q.y + 0.035, q.z - sg * 0.01), q], 0.0052, D3.mt.conduite, 18), em(cil(0.0095, 0.014, m.inox, 6), q.x, q.y - 0.004, q.z));       // trecho flexível e o conector
      inf.add(I.tubo([V(q.x, q.y - 0.008, q.z), V(q.x, 0.27, q.z), V(q.x, 0.27, zt), V(q.x, YT + 0.006, zt)], 0.0075, galv)); }                                                      // eletroduto rígido até o leito
    // ar de instrumentos: coletor azul (NBR 6493) com válvula de bloqueio, tomada para o filtro regulador da FV-01
    const azulAr = I.tinta(0x1f5fae, { bumpScale: 0.1 }); inf.add(I.tubo([V(-1.55, 0.3, 0.72), V(1.05, 0.3, 0.72)], 0.0105, azulAr), em(emXe(cil(0.013, 0.012, m.inox, 12)), 1.056, 0.3, 0.72), em(cil(0.007, 0.03, I.M.latao, 10), X.fv - 0.2, 0.315, 0.72));
    { const vb = I.valvulaEsfera(25, {}); vb.g.scale.setScalar(0.36); vb.g.position.set(-1.2, 0.3, 0.72); inf.add(vb.g); const pa = P3.faixaTubo('AR INSTR. 6 bar →', 0.0105, 0.17, '#1f5fae'); pa.position.set(-0.4, 0.3, 0.72); inf.add(pa);
      for (const x of [-1.4, -0.3, 0.9]) inf.add(cx(0.02, 0.22, 0.02, m.estrutura, x, 0.19, 0.72)); }
    // identificação da tubulação e do sentido de fluxo
    for (const [x, y, z, r] of [[0.105, YL, BZ, R1], [-0.7, YL, BZ, R1], [0.1, 0.62, -0.7, R1 * 0.9]]) { const pa = P3.faixaTubo(z < 0 ? '← ÁGUA' : 'ÁGUA →', r, 0.12); pa.position.set(x, y, z); inf.add(pa); }
    // válvula de retenção na subida do recalque
    { const vr2 = I.valvulaRetencao(25, {}); vr2.g.scale.setScalar(kV); vr2.g.rotation.z = Math.PI / 2; vr2.g.position.set(BX, YR, BZ); skid.add(vr2.g); clic(vr2.g, { tag: 'VR-01', nome: 'Válvula de retenção', txt: 'Deixa a água passar só no sentido do recalque: quando a bomba para, a coluna não volta girando o rotor ao contrário.' }); }
    { const vg = I.valvulaGaveta(25, {}); vg.g.scale.setScalar(kV); const q = new THREE.Group(); q.rotation.set(Math.PI / 2, 0, 0); vg.g.rotation.set(0, Math.PI / 2, 0); q.add(I.fundir(vg.g)); q.position.set(BX, YB, BZ); skid.add(q); clic(q, { tag: 'HV-03', nome: 'Válvula de bloqueio do recalque', txt: 'Válvula gaveta depois da retenção: isola a bomba da linha para manutenção. Aqui ela é fixa (aberta).' }); }
    // cabo de força do motor: do prensa-cabo da caixa de ligação, pelo piso do skid, até o leito
    { const xm = BX + bomba.xMotor + 0.031, ym = 0.18 + bomba.hEixo + 0.12; inf.add(D3.conduite([V(xm, ym, BZ - 0.076), V(xm, ym - 0.002, BZ - 0.105), V(xm + 0.02, ym - 0.05, BZ - 0.145), V(xm + 0.03, 0.2, BZ - 0.17), V(xm + 0.06, 0.1, BZ - 0.18), V(xm + 0.2, 0.093, BZ - 0.16), V(xm + 0.33, 0.093, BZ - 0.05), V(xm + 0.36, 0.093, BZ + 0.12), V(xm + 0.37, 0.12, BZ + 0.23), V(xm + 0.38, 0.235, BZ + 0.29), V(xm + 0.42, 0.212, BZ + 0.35), V(xm + 0.8, 0.208, BZ + 0.37)], 0.0062, m.cabo, 80)); }
    // caixa de junção dos sinais de campo
    { const jb = new THREE.Group(); jb.position.set(1.55, 0.52, -0.83); inf.add(jb); jb.add(cx(0.26, 0.3, 0.1, m.armario), em(cx(0.24, 0.28, 0.004, S({ color: 0xe3e5e2, metalness: 0.3, roughness: 0.45 })), 0, 0, 0.051), cx(0.03, 0.4, 0.03, m.estrutura, -0.09, -0.32, 0), cx(0.03, 0.4, 0.03, m.estrutura, 0.09, -0.32, 0));
      const pj = I.placa(['JB-01', 'Sinais 4–20 mA', '24 Vcc'], 0.14, 0.07); pj.position.set(0, 0.04, 0.054); jb.add(pj); for (let i = 0; i < 5; i++) { const pc = D3.prensa(); pc.rotation.x = Math.PI; pc.position.set(-0.09 + i * 0.045, -0.15, 0); jb.add(pc); }
      jb.rotation.y = Math.PI; clic(jb, jb.userData.info = { tag: 'JB-01', nome: 'Caixa de junção', txt: 'Reúne os pares dos transmissores (4 a 20 mA a dois fios, 24 Vcc) e os contatos das chaves num cabo múltiplo que vai para o painel.' }); }
    // equalização de potencial do medidor eletromagnético (cabo verde e amarelo até a estrutura)
    const jbx = inf.children.filter((o) => o.isGroup && o.children.some((q) => q.userData.clique)); jbx.forEach((q) => I.fundir(q)); jbx.forEach((q) => clic(q, q.userData.info));
    inf.add(D3.conduite([V(X.fit - 0.062, YL - 0.03, BZ + 0.02), V(-0.2, YL - 0.08, BZ + 0.035), V(-0.262, YL - 0.16, BZ + 0.031), V(-0.27, 0.9, BZ + 0.031), V(-0.27, 0.3, BZ + 0.031), V(-0.27, 0.19, BZ + 0.035), V(-0.27, 0.092, BZ + 0.09)], 0.003, S({ color: 0x9bc51f, roughness: 0.6 }), 20));
    I.fundir(inf, jbx);
  }

  I.fundir(tubos); I.fundir(fv.haste);
  // ================================================================ água em movimento (aparece no Raio-X): partículas ao longo das linhas
  const caminho = (pts) => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
  const rotas = [
    { c: caminho([V(TQ1.x - 0.2, 0.4, TQ1.z), V(XS, 0.4, TQ1.z), V(XS, YS, TQ1.z), V(XS, YS, BZ), V(BX, YS, BZ), V(BX, YL, BZ), V(0.9, YL, BZ), V(0.9, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, BZ), V(TQ2.x - 0.06, yTopo + 0.2, TQ2.z), V(TQ2.x - 0.06, yTopo, TQ2.z)]), n: 46, q: (R) => R.q, fase: 0 },
    { c: caminho([V(TQ2.x, TQ2.y0, TQ2.z), V(TQ2.x, AQ.y, TQ2.z), V(TQ2.x, AQ.y, AQ.z - 0.16), V(AQ.x + AQ.L / 2 - 0.05, AQ.y, AQ.z - 0.16), V(AQ.x + AQ.L / 2 - 0.05, AQ.y, AQ.z), V(AQ.x - AQ.L / 2 + 0.045, AQ.y, AQ.z), V(AQ.x - AQ.L / 2 + 0.045, RS.y + 0.24, AQ.z), V(RS.x + 0.3, RS.y + 0.24, RS.z), V(RS.x - 0.3, RS.y - 0.2, RS.z), V(XV, RS.y - 0.2, RS.z), V(XV, RS.y - 0.2, ZV), V(XV, TQ1.y0 + TQ1.h + 0.16, ZV), V(TQ1.x, TQ1.y0 + TQ1.h + 0.16, ZV), V(TQ1.x, TQ1.y0 + TQ1.h + 0.16, TQ1.z - 0.05), V(TQ1.x, TQ1.y0 + TQ1.h, TQ1.z - 0.05)]), n: 46, q: (R) => R.qs, fase: 0 },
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
    const h = Math.max(0.002, R.h / 100); TQ2.agua.scale.y = h; TQ2.agua.position.y = TQ2.y0 + h / 2; TQ2.sup.position.y = TQ2.y0 + h + 0.0005; if (dt && (R.q > 0.05 || TQ2.ondas > 0)) { TQ2.ondas = R.q > 0.05 ? 1.5 : TQ2.ondas - dt; TQ2.sf.anima(dt, R.q, -0.06, h); mexe = true; } { const f = R.t3 >= 99.5 && R.pot > 0.05; vivo.vapor.anima(dt, f); if (f) mexe = true; }
    const cai = yTopo + 0.03 - (TQ2.y0 + h); TQ2.jato.visible = R.q > 0.15; TQ2.jato.scale.set(0.5 + R.q / 22, Math.max(0.01, cai), 0.5 + R.q / 22); TQ2.jato.position.y = TQ2.y0 + h + cai / 2;
    const v1 = Math.max(0.05, (150 - R.h * 0.7069 - 4) / 1000 / (Math.PI * TQ1.r * TQ1.r)); TQ1.agua.scale.y = Math.min(TQ1.h, v1); TQ1.agua.position.y = TQ1.y0 + Math.min(TQ1.h, v1) / 2; TQ1.visor(Math.min(TQ1.h, v1));
    fv.curso(1 - R.x / 100); vivo.alavanca.rotation.y = (1 - R.hv / 100) * Math.PI / 2; mano.valor(R.p);
    m.resist.emissiveIntensity = Math.min(2.6, R.pot / 12 * 2.6); 
    if (R.inst) { const sm = R.inst.smar, cp = R.inst.campo; vivo.smPT.porChave(sm.PT.chave); vivo.smLT2.porChave(sm.LT2.chave); vivo.smTT2.porChave(sm.TT2.chave); vivo.fy.porChave(sm.FY.chave);
      for (const [q, v] of [[vivo.lsh, cp.LSH.v], [vivo.lsl, cp.LSL.v]]) q.acende(v.sem ? 'apagado' : v.rele ? 'verde' : 'vermelho'); vivo.fsl.pinta(cp.FSL.barra); vivo.kp.pinta(cp.TSHH.v.atuado); vivo.epack.pinta(R.pot > 0.05);
      vivo.fy.mano[0].valor(R.ar ? 1.4 : 0); vivo.fy.mano[1].valor(R.ar ? 0.2 + 0.8 * R.x / 100 : 0); vivo.manoAr.valor(R.ar ? 1.4 : 0); vivo.termo.valor(R.tSaida);
      vivo.tt.fios(R.inst.tr66.p.conexao); vivo.fit.pinta(cp.FIT.v.ok, R.inst.en); vivo.kp.fuso(cp.TSHH.v.ajuste); mexe = vivo.pin.atualizar(R, dt, op.medindo) || mexe; vivo.be.position.z = R.painel && R.painel.BE ? -0.008 : 0; }
    for (const k of ['TT', 'LSH', 'LSL']) { const d = tampas[k] - tampaAgora[k]; if (d) { tampaAgora[k] = Math.abs(d) < 0.02 ? tampas[k] : tampaAgora[k] + Math.sign(d) * Math.min(Math.abs(d), dt * 2.5); ({ TT: vivo.tt, LSH: vivo.lsh, LSL: vivo.lsl })[k].abre(tampaAgora[k]); mexe = true; } }
    const v24 = !R.painel || R.painel.v24; vivo.lBomba.material.emissiveIntensity = v24 && R.inv.rpm > 30 ? 2.2 : 0; vivo.lAquec.material.emissiveIntensity = R.k2 ? 2.2 : 0; vivo.lAlarme.material.emissiveIntensity = v24 && (R.termico || R.lsh || R.inv.falha || (R.painel && R.painel.BE)) ? 2.4 : 0; vivo.lClp.material.emissiveIntensity = v24 && R.comando === 'clp' && R.clp.online ? 2.2 : 0;
    vivo.feixe.visible = op.raioX;
    { const alvo = R.porta ? -1.95 : 0, d = alvo - vivo.porta.rotation.y; if (Math.abs(d) > 0.002) { vivo.porta.rotation.y += Math.sign(d) * Math.min(Math.abs(d), dt * 2.2); mexe = true; } vivo.dentro.visible = !!R.porta || vivo.porta.rotation.y < -0.004; }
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
      v3.copy(e.pos).project(cam); const fora = !op.etiquetas || esp || dist < 0.95 || v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05;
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
    else if (voar(dt)) sujo = true; else if (ctl.update()) sujo = true;
    if (halo.visible) { tHalo -= dt; halo.material.opacity = Math.max(0, Math.min(1, tHalo / 1.2)); if (tHalo <= 0) halo.visible = false; sujo = true; }
    if (sujo) { if (!vr) amb.atualizar(cam); renderer.render(scene, cam); sujo = false; posicionarEtiquetas(); }
    if (op.qualidade === 'auto' && !avisou && !dtFixo) { if (fps < 22 && mexe) tBaixo += dt; else tBaixo = 0; if (tBaixo > 4) { avisou = true; renderer.shadowMap.enabled = false; sol.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); aoClicar({ tipo: 'aviso', txt: 'Imagem: desliguei as sombras para o 3D ficar mais leve neste computador.' }); } }
  }
  // margens: a parte da janela coberta pelos painéis; a cena é centrada no espaço que sobra
  const mg = { esq: 0, dir: 0, cima: 0, baixo: 0 };
  function tamanho() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; if (!vr && !esp && (mg.esq || mg.dir || mg.cima || mg.baixo)) cam.setViewOffset(w, h, -(mg.esq - mg.dir) / 2, -(mg.cima - mg.baixo) / 2, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); marcar(); }
  function margens(o) { Object.assign(mg, o); tamanho(); }
  // ---------- voo da câmera e foco num equipamento ----------
  let voo = null, tHalo = 0; const halo = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x37c2ff, transparent: true, depthTest: false })); halo.visible = false; halo.renderOrder = 20; scene.add(halo);
  function voar(dt) { if (!voo) return false; voo.t = Math.min(1, voo.t + dt / voo.dur); const k = voo.t * voo.t * (3 - 2 * voo.t); cam.position.lerpVectors(voo.p0, voo.p1, k); ctl.target.lerpVectors(voo.a0, voo.a1, k); cam.position.y += Math.sin(Math.PI * k) * voo.arco; cam.lookAt(ctl.target); if (voo.t >= 1) { voo = null; ctl.update(); } return true; }
  const voarPara = (p, a) => { const d = cam.position.distanceTo(p); voo = { p0: cam.position.clone(), a0: ctl.target.clone(), p1: p, a1: a, t: 0, dur: Math.min(1.3, 0.45 + d * 0.25), arco: Math.min(0.25, d * 0.06) }; marcar(); };
  function vista(nome) { const v = VISTAS[nome]; if (!v) return; if (vr) { cam.position.set(...v[0]); ctl.target.set(...v[1]); ctl.update(); marcar(); return; } voarPara(V(...v[0]), V(...v[1])); }
  /** Leva a câmera até o equipamento k (tag curta: PT, LT1... ou peça do painel: Q0, K2...) e o contorna por uns segundos. Devolve o estado de porta que ele pede. */
  function focar(k, chega = 1) {
    const f = FOCOS[k]; if (!f || vr || esp) return null; for (const [q, t] of [['PT', vivo.smPT], ['LT2', vivo.smLT2], ['TT2', vivo.smTT2], ['FY', vivo.fy]]) t.descobre(q === k); scene.updateMatrixWorld(true);
    const c = f.obj.localToWorld(f.c.clone()), h = canvas.clientHeight || 1, w = canvas.clientWidth || 1, util = Math.max(160, Math.min(h - mg.cima - mg.baixo, w - mg.esq - mg.dir)), dist = Math.max(0.17, f.r * chega * h / (util * Math.tan(cam.fov * Math.PI / 360)));
    if (k === 'BE') { const q = vivo.porta.rotation.y; vivo.porta.rotation.y = 0; scene.updateMatrixWorld(true); c.copy(f.obj.localToWorld(f.c.clone())); vivo.porta.rotation.y = q; }
    voarPara(c.clone().addScaledVector(f.dir, dist), c);
    if (f.caixa) { halo.position.copy(f.obj.localToWorld(f.caixa.c.clone())); halo.scale.copy(f.caixa.t).multiplyScalar(1.03); }
    else { const b = new THREE.Box3(), t = new THREE.Box3(); f.obj.traverse((o) => { if (o.isMesh && !o.userData.zona && o.visible && o.parent.visible) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } }); b.getCenter(halo.position); b.getSize(halo.scale).multiplyScalar(1.04); }
    halo.visible = true; tHalo = 2.6; marcar(); return { porta: f.porta }; }
  // ---------- toque: peças, teclas e chaves dos aparelhos, pontos do multímetro ----------
  const visivel = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  if (!vr) {
    const raio = new THREE.Raycaster(), pt = new THREE.Vector2(); let baixo = null, preso = null, tMov = 0; const dica = document.createElement('div'); dica.className = 'dica-3d'; dica.hidden = true; document.body.append(dica);
    const mirar = (e) => { const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); raio.setFromCamera(pt, cam); };
    /** a zona de toque embaixo do cursor que pode ser usada agora: de perto, visível, com a porta aberta quando é do painel */
    const zonaDe = (hits) => { const L = hits.filter((q) => visivel(q.object)); if (!L.length) return null; if (op.medindo) { const p = L.find((q) => q.object.userData.zona && q.object.userData.zona.acao === 'ponto' && q.distance < L[0].distance + 0.08); if (p) return p.object.userData.zona; }
      const q = L[0], z = q.object.userData.zona; if (!z || z.acao === 'ponto') return null; if (z.painel && !z.naPorta && !(R && R.porta)) return null; return q.distance < (z.painel || z.naPorta ? 2.4 : 0.95) ? z : null; };
    canvas.addEventListener('pointerdown', (e) => { voo = null; dica.hidden = true; tMov = performance.now() + 900; baixo = [e.clientX, e.clientY]; mirar(e); const z = zonaDe(raio.intersectObjects(clicaveis, false)); if (z && z.segura) { preso = z; ctl.enabled = false; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* segue */ } aoClicar({ tipo: 'zona', fase: 'aperta', ...z, x: e.clientX, y: e.clientY }); } }, true);
    const solta = () => { if (!preso) return; const z = preso; preso = null; ctl.enabled = !esp; aoClicar({ tipo: 'zona', fase: 'solta', ...z }); };
    canvas.addEventListener('pointercancel', solta); canvas.addEventListener('wheel', () => { voo = null; }, { passive: true });
    canvas.addEventListener('pointerup', (e) => { if (preso) { solta(); baixo = null; return; } if (!baixo || Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 5) return; mirar(e); const hits = raio.intersectObjects(clicaveis, false), z = zonaDe(hits); if (z) return aoClicar({ tipo: 'zona', fase: 'clique', ...z, x: e.clientX, y: e.clientY }); const a = hits.find((q) => visivel(q.object) && q.object.userData.clique); if (a) aoClicar({ tipo: 'peca', ...a.object.userData.clique, x: e.clientX, y: e.clientY }); else aoClicar({ tipo: 'nada' }); });
    canvas.addEventListener('dblclick', (e) => { mirar(e); const a = raio.intersectObjects(clicaveis, false).find((q) => visivel(q.object) && q.object.userData.clique); if (a && a.object.userData.clique.inst && !zonaDe([a])) aoClicar({ tipo: 'foco', k: a.object.userData.clique.inst }); });
    canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch' || performance.now() - tMov < 90) return; tMov = performance.now(); mirar(e); let z = null; if (raio.intersectObjects(zonas, false).length) z = zonaDe(raio.intersectObjects(clicaveis, false)); canvas.style.cursor = z ? 'pointer' : ''; dica.hidden = !z; if (z) { dica.textContent = z.nome; dica.style.left = Math.min(innerWidth - 260, e.clientX + 14) + 'px'; dica.style.top = e.clientY + 16 + 'px'; } });
    canvas.addEventListener('pointerleave', () => { dica.hidden = true; });
  }
  window.addEventListener('resize', tamanho); tamanho();
  definir({}); anim = requestAnimationFrame(quadro);
  return {
    margens, atualizar, definir, opcao(nome, v) { if (nome in op) definir({ [nome]: v }); }, op, vista, focar, focos: () => Object.keys(FOCOS), tampa: (k, v) => { tampas[k] = v == null ? (tampas[k] ? 0 : 1) : v ? 1 : 0; marcar(); return tampas[k]; }, paginaFit: () => { pagFit = 1 - pagFit; tTela = 0; marcar(); }, tamanho, marcar, pausar: (v) => { pausado = v; }, parar: (v) => { pausado = v; }, fps: () => fps, pronto: () => carregou, canvas,
    desenhar() { cancelAnimationFrame(anim); sujo = true; quadro(performance.now(), 0.016); sujo = true; quadro(performance.now(), 0.016); }, avancar(n, ms) { for (let i = 0; i < (n || 1); i++) { sujo = true; quadro(performance.now(), (ms || 16) / 1000); } },
    espelho, camPose: () => ({ p: cam.position.toArray(), q: cam.quaternion.toArray(), fov: cam.fov }), limites: amb.limites,
    obstaculos: [{ x0: -1.75, x1: 1.85, z0: -0.85, z1: 0.85 }, { x0: PN.x - 0.5, x1: PN.x + 0.5, z0: PN.z - 0.3, z1: PN.z + 0.3 }],
    etiquetas, tres: { THREE, cena: scene, renderer, mundo: scene, camera: cam, controles: ctl, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]) },
  };
}
