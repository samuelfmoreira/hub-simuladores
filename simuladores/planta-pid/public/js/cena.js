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

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');
export const VISTAS = {
  geral: [[0.2, 1.9, 5.4], [0.45, 0.95, 0]], bomba: [[-1.75, 0.95, 1.75], [-1.2, 0.35, 0.45]], linha: [[-0.1, 1.55, 1.9], [-0.05, 1.1, 0.45]],
  valvula: [[0.62, 1.55, 1.45], [0.52, 1.25, 0.45]], tanque: [[1.9, 1.75, 1.9], [1.15, 1.25, 0.2]], aquecedor: [[0.9, 1.25, -2.0], [0.35, 0.55, -0.45]],
  painel: [[2.5, 1.3, 1.45], [2.38, 1.12, 0]], cima: [[0.4, 5.2, 0.6], [0.4, 0, 0]],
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

  const D3 = criarInstrumentos3D(THREE, I, { m, malha, cx, cil, emXe, emZe, em, visor });   // os instrumentos com a cara do equipamento real
  const cabos = [];                                                 // de onde sai o cabo de cada instrumento: [objeto, ponto local, 'frente' ou 'fundo']
  const smarLcd = (k) => (R) => { const l = (R.inst && R.inst.smar[k].lcd) || {}; return { num: l.num, alfa: (l.seta ? l.seta + ' ' : '') + (l.alfa || ''), apagado: l.apagado }; };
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

  // ================================================================ PT-01: Smar LD301 manométrico numa tomada com válvula de bloqueio
  { const g = new THREE.Group(); g.position.set(X.pt, YL + R1, BZ); skid.add(g); const t = D3.smarLD301('M', smarLcd('PT')); g.add(t.g); vivo.smPT = t; cabos.push([g, t.cabo, 'frente']);
    clic(g, { tag: 'PT-01', id: 'PT', inst: 'PT', nome: 'Transmissor de pressão Smar LD301', txt: 'Sensor capacitivo: mede a pressão no recalque da bomba. Faixa de projeto 0 a 4 bar = 4 a 20 mA. O visor é o do próprio transmissor (mostra também o ajuste local com a chave magnética). É a PV do PIC-01.' });
    etq('PT-01', V(X.pt, YL + 0.42, BZ), (R) => `${br(R.tx.PT.pv, 2)} bar`, 'PT'); }
  // manômetro local no recalque
  const mano = I.manometro(0.04, true, { fim: 4, un: 'bar' }); mano.g.position.set(X.pt + 0.22, YL + R1, BZ); skid.add(mano.g);

  // ================================================================ FIT-01: Endress+Hauser Proline Promag 10, DN25
  { const g = new THREE.Group(); g.position.set(X.fit, YL, BZ); skid.add(g);
    const f = D3.promag10((R) => { const d = R.inst.campo.FIT.v; return { num: br(d.q, 2), alfa: 'dm³/min', linha2: br(d.mA, 2) + ' mA', ok: d.ok }; }); g.add(f.g); cabos.push([g, f.cabo, 'frente']);
    clic(g, { tag: 'FIT-01', id: 'FIT', inst: 'FIT', nome: 'Medidor de vazão eletromagnético Proline Promag 10', txt: 'A água (condutora) atravessa um campo magnético e gera nos eletrodos uma tensão proporcional à velocidade (lei de Faraday). Sem partes móveis e sem perda de carga. A saída de 4 a 20 mA depende do fim de escala configurado no transmissor. PV do FIC-01.' });
    etq('FIT-01', V(X.fit, YL + 0.3, BZ), (R) => `${br(R.tx.FIT.pv, 1)} L/min`, 'FIT'); }

  // ================================================================ FV-01 válvula de controle globo com atuador de diafragma e posicionador FY-01
  const fv = I.valvulaControle(25, { cor: 0x2e7d5b });
  { const g = new THREE.Group(); g.position.set(X.fv, YL, BZ); g.add(fv.g); skid.add(g);
    const fy = D3.smarFY301(smarLcd('FY')); fy.g.position.set(0.082, fv.yPos, 0.03); g.add(fy.g); vivo.fy = fy; cabos.push([fy.g, fy.cabo, 'frente']);
    g.add(em(cx(0.05, 0.012, 0.03, m.inox), 0.03, fv.yPos, 0.012), em(cx(0.022, 0.014, 0.014, D3.mt.ima), 0.012, fv.yPos + 0.012, 0.02));                       // suporte NAMUR e o ímã do sensor de posição, na haste
    // ar de instrumentos: tubo do posicionador ao atuador; filtro regulador com manômetro; tubo vindo do coletor de ar
    g.add(D3.conduite([fy.g.position.clone().add(fy.saida), V(0.03, fv.yPos + 0.06, -0.04), V(0.045, fv.h - 0.1, -0.03), V(0.03, fv.h - 0.075, 0)], 0.004, m.cobre, 24));
    const fr = new THREE.Group(); fr.position.set(0.19, fv.yPos - 0.06, -0.02); g.add(fr); fr.add(cx(0.04, 0.035, 0.04, m.inox), em(cil(0.017, 0.06, m.vidro, 20), 0, -0.047, 0), em(cil(0.018, 0.012, m.preto, 20), 0, -0.083, 0), em(cil(0.014, 0.03, m.preto, 16), 0, 0.032, 0));
    vivo.manoAr = I.manometro(0.017, false, { fim: 4, un: 'bar' }); vivo.manoAr.g.position.set(0, 0, 0.022); fr.add(vivo.manoAr.g);
    g.add(D3.conduite([V(0.17, fv.yPos - 0.06, -0.02), V(0.13, fv.yPos - 0.055, -0.02), fy.g.position.clone().add(fy.ar)], 0.004, m.cobre, 16));
    g.add(D3.conduite([V(0.21, fv.yPos - 0.06, -0.02), V(0.26, fv.yPos - 0.1, 0.05), V(0.26, 0.42 - YL, 0.2), V(0.26, 0.3 - YL, 0.27)], 0.004, m.cobre, 24));
    clic(g, { tag: 'FV-01', id: 'FV', inst: 'FY', nome: 'Válvula de controle com posicionador Smar FY301', txt: 'Globo DN25 com interno reduzido (Kvs 1,6 m³/h), característica igual porcentagem, atuador de diafragma ar para abrir: sem ar ou sem sinal, fecha. O posicionador recebe 4 a 20 mA e leva a haste à posição pedida.' });
    etq('FV-01', V(X.fv, YL + fv.h + 0.08, BZ), (R) => `${br(R.x, 1)} %`, 'FV'); }

  // ================================================================ TQ-02 vaso de processo (inox com visor de nível, Ø 300 × 800 mm) com estrutura
  { const g = new THREE.Group(); g.position.set(TQ2.x, 0, TQ2.z); skid.add(g);
    // vaso de processo em aço inox com um visor de nível de vidro em toda a altura, na frente (abertura de 70°)
    const AB = 0.61, costado = raioX(m.inoxEsc), casco = malha(new THREE.CylinderGeometry(TQ2.r, TQ2.r, TQ2.h, 48, 1, true, AB, 2 * Math.PI - 2 * AB), costado); casco.position.y = TQ2.y0 + TQ2.h / 2; g.add(casco);
    const tub = malha(new THREE.CylinderGeometry(TQ2.r - 0.001, TQ2.r - 0.001, TQ2.h, 16, 1, true, -AB, 2 * AB), m.acrilico, false); tub.position.y = TQ2.y0 + TQ2.h / 2; tub.renderOrder = 3; g.add(tub);
    for (const sg of [-1, 1]) { const b = cx(0.022, TQ2.h, 0.01, m.inox, Math.sin(sg * AB) * (TQ2.r + 0.003), TQ2.y0 + TQ2.h / 2, Math.cos(sg * AB) * (TQ2.r + 0.003)); b.rotation.y = sg * AB; g.add(b);                    // moldura aparafusada do visor
      for (let i = 0; i < 9; i++) g.add(em(emZe(cil(0.004, 0.006, m.base, 6)), Math.sin(sg * AB) * (TQ2.r + 0.009), TQ2.y0 + 0.05 + i * 0.0875, Math.cos(sg * AB) * (TQ2.r + 0.009))); }
    for (const y of [TQ2.y0 + 0.27, TQ2.y0 + 0.54]) { const sol = malha(new THREE.TorusGeometry(TQ2.r + 0.0008, 0.0022, 6, 40, 2 * Math.PI - 2 * AB), costado, false); sol.rotation.x = Math.PI / 2; sol.rotation.z = -(Math.PI / 2 - AB) - (2 * Math.PI - 2 * AB) + Math.PI; sol.position.y = y; g.add(sol); }   // cordões de solda das virolas
    { const pl2 = I.placa(['TQ-02', 'Vaso de processo', 'Ø 300 × 800 · AISI 304'], 0.11, 0.06); pl2.rotation.y = 1.25; pl2.position.set(Math.sin(1.25) * (TQ2.r + 0.003), TQ2.y0 + 0.62, Math.cos(1.25) * (TQ2.r + 0.003)); g.add(pl2); }
    for (const y of [TQ2.y0 - 0.012, yTopo + 0.012]) { const fl = cil(TQ2.r + 0.035, 0.024, m.inox, 48); fl.position.y = y; g.add(fl); }
    for (const y of [TQ2.y0 - 0.03, yTopo + 0.03]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26, t = cil(0.0055, 0.012, m.base, 6); t.position.set(Math.cos(a) * (TQ2.r + 0.022), y, Math.sin(a) * (TQ2.r + 0.022)); g.add(t); }   // parafusos dos flanges do tampo e do fundo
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
    clic(tub, { tag: 'TQ-02', nome: 'Tanque de processo', txt: 'Vaso de aço inox Ø 300 × 800 mm com visor de nível de vidro na frente: 0,707 L por centímetro. Entra a vazão da FV-01 e sai por gravidade pela HV-01. É o processo da malha de nível.' });
    etq('TQ-02', V(TQ2.x + 0.3, TQ2.y0 + 0.4, TQ2.z), (R) => `${br(R.h, 1)} cm`, 'tq2'); }
  // LT-01: VEGASON 61 num bocal da tampa
  { const g = new THREE.Group(); g.position.set(TQ2.x + 0.05, yTopo + 0.024, TQ2.z); skid.add(g);
    const v = D3.vegason61((R) => { const d = R.inst.vega.med; return { num: br(d.pct, 1) + ' %', alfa: d.erro ? d.erro : 'LT-01', barra: d.pct / 100 }; }); g.add(v.g); cabos.push([g, v.cabo, 'fundo']);
    const feixe = malha(new THREE.ConeGeometry(0.075, 0.82, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }), false); feixe.position.y = -0.088 - 0.41; g.add(feixe); vivo.feixe = feixe;
    clic(v.g, { tag: 'LT-01', id: 'LT1', inst: 'LT1', nome: 'Transmissor de nível ultrassônico VEGASON 61', txt: 'Mede a distância até a superfície pelo tempo de voo do pulso de ultrassom, sem tocar no líquido. O nível sai da calibração de mínimo e de máximo feita no módulo de ajuste (as quatro teclas sob a tampa).' });
    etq('LT-01', V(TQ2.x + 0.05, yTopo + 0.27, TQ2.z), (R) => `${br(R.tx.LT1.pv, 1)} cm`, 'LT1'); }
  // LT-02: Smar LD301 de nível, flangeado no bocal do fundo
  { const g = new THREE.Group(); g.position.set(TQ2.x + TQ2.r + 0.11, TQ2.y0 + 0.012, TQ2.z); skid.add(g); const t = D3.smarLD301('L', smarLcd('LT2')); g.add(t.g); vivo.smLT2 = t; cabos.push([g, t.cabo, 'fundo']);
    clic(g, { tag: 'LT-02', id: 'LT2', inst: 'LT2', nome: 'Transmissor de nível Smar LD301 (pressão hidrostática)', txt: 'Mede o peso da coluna de água: p = ρ·g·h. Cada centímetro de água vale 10 mmH2O. Não sente espuma nem turbulência, mas depende da densidade.' });
    etq('LT-02', V(TQ2.x + TQ2.r + 0.11, TQ2.y0 + 0.25, TQ2.z), (R) => `${br(R.tx.LT2.pv, 1)} cm`, 'LT2'); }
  // chaves de nível VEGASWING 61 (garfo vibratório): LSH-01 em 70 cm e LSL-01 em 8 cm
  function chaveNivel(cm, k, info) { const g = new THREE.Group(); g.position.set(TQ2.x, TQ2.y0 + cm / 100, TQ2.z - TQ2.r); const c = D3.vegaswing61(info.tag); g.add(c.g); skid.add(g); clic(g, info); cabos.push([g, c.cabo, 'fundo']); return c; }
  vivo.lsh = chaveNivel(70, 'LSH', { tag: 'LSH-01', inst: 'LSH', nome: 'Chave de nível alto VEGASWING 61', txt: 'O garfo vibra a cerca de 1200 Hz no ar; coberto pelo líquido, a frequência cai e a eletrônica comuta o relé. Em 70 cm. A lâmpada sob a tampa fica verde com o relé energizado e vermelha com ele desenergizado.' });
  vivo.lsl = chaveNivel(8, 'LSL', { tag: 'LSL-01', inst: 'LSL', nome: 'Chave de nível baixo VEGASWING 61', txt: 'Em 8 cm. O relé dela está em série com o contator do aquecedor: sem água, o aquecedor não liga. O modo (A ou B) é uma chave DIL dentro do invólucro.' });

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
    { const kp = D3.kp81((R) => R.inst.campo.TSHH.v); kp.g.position.set(-0.1, AQ.r + 0.115, 0.03); a.add(kp.g, em(cx(0.07, 0.006, 0.05, m.inox), -0.1, AQ.r + 0.07, 0.01), em(cx(0.006, 0.07, 0.05, m.inox), -0.1, AQ.r + 0.035, -0.012)); vivo.kp = kp; cabos.push([kp.g, kp.cabo, 'fundo']);
      a.add(em(cil(0.0075, 0.05, m.inox, 12), -0.22, AQ.r + 0.02, 0), em(cil(0.011, 0.012, m.inox, 6), -0.22, AQ.r + 0.002, 0));                                      // bainha do bulbo no casco
      const pc = kp.g.position.clone().add(kp.capilar), esp = []; for (let i = 0; i <= 26; i++) { const t = i / 26, an = t * Math.PI * 5; esp.push(V(pc.x - 0.035 - t * 0.02 + Math.cos(an) * 0.014, pc.y - 0.012 - t * 0.012, pc.z - 0.02 + Math.sin(an) * 0.014)); }
      a.add(D3.conduite([pc, ...esp, V(-0.2, AQ.r + 0.075, 0.0), V(-0.22, AQ.r + 0.046, 0)], 0.0013, m.cobre, 90));                                                     // capilar com as espiras de sobra
      clic(kp.g, { tag: 'TSHH-01', inst: 'TSHH', nome: 'Termostato de segurança Danfoss KP 81', txt: 'Bulbo e capilar cheios de fluido: quando o bulbo aquece, o fole abre o contato, que está em série com a bobina do contator K2. Não depende do CLP. Depois de atuar, só volta pelo botão de rearme.' }); }
    clic(a, { tag: 'TQ-03', id: 'TY', nome: 'Aquecedor de passagem 12 kW', txt: 'Três resistências de 4 kW alimentadas pelo controlador de potência TY-01 (4 a 20 mA = 0 a 100 %). O contator K2 só fecha com vazão (FSL-01), nível (LSL-01) e o termostato TSHH-01 armado.' });
    { const pq = I.placa(['⚠ SUPERFÍCIE QUENTE'], 0.16, 0.03, '#f0c000'); pq.position.set(0.12, 0, AQ.r + 0.002); a.add(pq); }
    etq('TQ-03', V(AQ.x, AQ.y + 0.26, AQ.z), (R) => `${br(R.pot, 1)} kW · ${br(R.t3, 1)} °C`, 'TY');
    // saída do aquecedor (por cima), trecho do tempo morto, TT-01 e resfriador
    const xs = AQ.x - AQ.L / 2 + 0.07; T([V(xs, AQ.y + AQ.r - 0.005, AQ.z), V(xs, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, RS.z), V(RS.x + 0.22, RS.y + 0.24, RS.z)]);
    // TT-01: Omnigrad S TR66 (poço de barra) com o transmissor iTEMP TMT182 dentro do cabeçote
    const xt = 0.02, tt = new THREE.Group(); tt.position.set(xt, RS.y + 0.24 + R1, AQ.z); skid.add(tt); { const t = D3.tr66(); tt.add(t.g); cabos.push([tt, t.cabo, 'fundo']); }
    clic(tt, { tag: 'TT-01', id: 'TT', inst: 'TT', nome: 'Omnigrad S TR66 com transmissor iTEMP TMT182', txt: 'Pt100 dentro de um poço usinado de barra: o poço protege, mas atrasa a leitura (t90 de dezenas de segundos). O transmissor fica dentro do cabeçote e não tem visor: configura-se por HART. O trecho de tubo entre o aquecedor e o sensor é o tempo morto da malha. PV do TIC-01.' });
    { const tb = I.manometro(0.032, true, { fim: 120, un: '°C' }); tb.g.position.set(xt + 0.115, RS.y + 0.24 + R1 * 1.9 + 0.055, AQ.z); skid.add(tb.g); vivo.termo = tb; }                                                // termômetro bimetálico local
    etq('TT-01', V(xt, RS.y + 0.5, AQ.z), (R) => `${br(R.tx.TT.pv, 1)} °C`, 'TT');
    // resfriador: serpentina aletada com ventilador axial
    const r = new THREE.Group(); r.position.set(RS.x, RS.y, RS.z); skid.add(r);
    r.add(cx(0.44, 0.5, 0.1, m.base)); for (let i = 0; i < 26; i++) r.add(cx(0.004, 0.44, 0.085, m.aleta, -0.2 + i * 0.016, 0, 0.012));
    for (let i = 0; i < 5; i++) r.add(em(emXe(cil(0.008, 0.46, m.cobre, 10)), 0, -0.18 + i * 0.09, 0.012));
    const anel = malha(new THREE.TorusGeometry(0.17, 0.012, 10, 40), m.preto); anel.position.z = -0.07; r.add(anel); const helice = new THREE.Group(); helice.position.z = -0.07; for (let i = 0; i < 5; i++) { const p = cx(0.15, 0.05, 0.004, m.plasticoClaro, 0.085, 0, 0); p.rotation.x = 0.5; const b = new THREE.Group(); b.add(p); b.rotation.z = i * 1.2566; helice.add(b); } helice.add(emZe(cil(0.03, 0.05, m.preto, 20))); r.add(helice); vivo.helice = helice;
    for (const sx of [-0.19, 0.19]) r.add(cx(0.04, RS.y - 0.33, 0.1, m.estrutura, sx, -(RS.y - 0.33) / 2 - 0.25, 0));
    clic(r, { tag: 'E-01', nome: 'Resfriador a ar', txt: 'Serpentina aletada com ventilador: devolve a água quase à temperatura ambiente para o reservatório não aquecer durante a aula. O ventilador liga sozinho acima de 30 °C.' });
    T([V(RS.x - 0.22, RS.y - 0.2, RS.z), V(RS.x - 0.42, RS.y - 0.2, RS.z), V(RS.x - 0.42, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, RS.z), V(TQ1.x, TQ1.y0 + TQ1.h + 0.14, TQ1.z - 0.05), V(TQ1.x, TQ1.y0 + TQ1.h + 0.02, TQ1.z - 0.05)]);
    // TT-02: Pt100 na tampa do reservatório, ligado ao Smar TT301 montado num tubo de 2"
    const t2 = new THREE.Group(); t2.position.set(TQ1.x + 0.16, TQ1.y0 + TQ1.h + 0.02, TQ1.z + 0.1); skid.add(t2); t2.add(em(cil(0.006, 0.05, m.inox, 12), 0, 0.025, 0), em(cil(0.011, 0.012, m.inox, 6), 0, 0.02, 0));
    { const c2 = I.torno([[0.009, 0], [0.024, 0.006], [0.027, 0.026], [0.02, 0.036], [0, 0.038]], D3.mt.cinzaEH, 24); c2.position.y = 0.05; t2.add(c2);
      const post = new THREE.Group(); post.position.set(TQ1.x + 0.46, 0.08, TQ1.z + 0.3); skid.add(post); const tx = D3.smarTT301(smarLcd('TT2'), 0.92); post.add(tx.g); vivo.smTT2 = tx; cabos.push([post, tx.cabo, 'frente']);
      skid.add(D3.conduite([V(TQ1.x + 0.185, TQ1.y0 + TQ1.h + 0.09, TQ1.z + 0.1), V(TQ1.x + 0.3, TQ1.y0 + TQ1.h + 0.1, TQ1.z + 0.16), V(TQ1.x + 0.4, 1.02, TQ1.z + 0.32), V(TQ1.x + 0.4, 1.068, TQ1.z + 0.369)], 0.0045, D3.mt.conduite, 22));
      clic(post, { tag: 'TT-02', id: 'TT2', inst: 'TT2', nome: 'Transmissor de temperatura Smar TT301', txt: 'Recebe o Pt100 do reservatório (3 fios) e manda 4 a 20 mA. Faixa de projeto 0 a 100 °C. Tem ajuste local com a chave magnética.' });
      etq('TT-02', V(TQ1.x + 0.46, 1.25, TQ1.z + 0.3), (R) => `${br(R.tx.TT2.pv, 1)} °C`, 'TT2'); }
    clic(t2, { tag: 'TE-02', id: 'TT2', inst: 'TT2', nome: 'Pt100 do reservatório', txt: 'Termorresistência Pt100 de 3 fios na tampa do TQ-01, ligada ao transmissor TT-02 (Smar TT301).' });
    // FSL-01: monitor de fluxo ifm SI5000 num tê, entre a HV-01 e o aquecedor
    { const g = new THREE.Group(); g.position.set(TQ2.x, AQ.y, -0.17); skid.add(g); const f = D3.si5000(); g.add(f.g); vivo.fsl = f; cabos.push([g, f.cabo, 'fundo']);
      clic(g, { tag: 'FSL-01', inst: 'FSL', nome: 'Monitor de fluxo ifm SI5000', txt: 'Princípio calorimétrico: a ponta é aquecida e a água que passa rouba calor; quanto mais vazão, mais esfria. Os 10 LEDs mostram a vazão e o ponto de comutação. O contato dele está em série com o contator do aquecedor.' });
      etq('FSL-01', V(TQ2.x + 0.16, AQ.y + 0.14, -0.17), (R) => (R.fsl ? 'sem vazão' : 'vazão ok'), 'FSL'); }
    // isolamento térmico (chapa de alumínio) no trecho quente, do aquecedor ao resfriador
    { const iso = I.tubo([V(xs, AQ.y + AQ.r + 0.03, AQ.z), V(xs, RS.y + 0.24, AQ.z), V(xt + 0.05, RS.y + 0.24, AQ.z)], R1 * 1.9, raioX(m.isol)); tubos.add(iso, I.tubo([V(xt - 0.03, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, AQ.z), V(RS.x + 0.36, RS.y + 0.24, RS.z), V(RS.x + 0.24, RS.y + 0.24, RS.z)], R1 * 1.9, raioX(m.isol))); for (const x of [xs - 0.06, xt + 0.05, xt - 0.03]) tubos.add(em(emXe(cil(R1 * 1.96, 0.008, m.inox, 20)), x, RS.y + 0.24, AQ.z)); }
  }

  // ================================================================ painel elétrico com o CFW500, a unidade de potência TY-01 e os indicadores
  const PN = { x: 2.35, z: -0.05, w: 0.8, h: 1.3, d: 0.28, y0: 0.55 };
  { const g = new THREE.Group(); g.position.set(PN.x, 0, PN.z); scene.add(g);
    // armário de chapa (RAL 7035), oco: fundo, laterais, teto e piso; a porta tem um visor de policarbonato por onde se vê a placa de montagem
    const yc = PN.y0 + PN.h / 2, zf = PN.d / 2 + 0.002, zi = -PN.d / 2 + 0.014, mPorta = S({ color: 0xe3e5e2, metalness: 0.3, roughness: 0.45 }), galvP = S({ color: 0xc9ced1, metalness: 0.75, roughness: 0.42 }), canal = S({ color: 0x9aa1a8, roughness: 0.7 });
    g.add(cx(PN.w, PN.h, 0.004, m.armario, 0, yc, -PN.d / 2), cx(0.004, PN.h, PN.d, m.armario, -PN.w / 2, yc, 0), cx(0.004, PN.h, PN.d, m.armario, PN.w / 2, yc, 0), cx(PN.w, 0.004, PN.d, m.armario, 0, PN.y0 + PN.h, 0), cx(PN.w, 0.004, PN.d, m.armario, 0, PN.y0, 0), cx(PN.w - 0.1, PN.y0, PN.d - 0.06, m.base, 0, PN.y0 / 2, 0));
    // porta inteiriça de chapa, com dobradiças à esquerda: abre para fora (clique nela, ou o botão da aba Inversor)
    const porta = new THREE.Group(); porta.position.set(-PN.w / 2, 0, zf); g.add(porta); const pf = new THREE.Group(); pf.position.set(PN.w / 2, 0, -zf); porta.add(pf); vivo.porta = porta;
    const folha = cx(PN.w - 0.012, PN.h - 0.012, 0.016, mPorta, 0, yc, zf - 0.004); pf.add(folha, cx(PN.w - 0.06, PN.h - 0.06, 0.004, S({ color: 0xcfd3d0, metalness: 0.3, roughness: 0.5 }), 0, yc, zf - 0.013));
    for (const y of [PN.y0 + 0.2, yc, PN.y0 + PN.h - 0.2]) g.add(em(cil(0.009, 0.07, m.inox, 12), -PN.w / 2 - 0.004, y, zf + 0.008));                                // dobradiças
    pf.add(cx(0.03, 0.13, 0.012, m.preto, PN.w / 2 - 0.05, PN.y0 + 0.62, zf + 0.01), em(emZe(cil(0.012, 0.016, m.inox, 16)), PN.w / 2 - 0.05, PN.y0 + 0.66, zf + 0.016));   // fecho com maçaneta
    { const pe = I.placa(['⚡ 380 V', 'Só pessoal autorizado'], 0.16, 0.06, '#f0c000'); pe.position.set(0, PN.y0 + 0.5, zf + 0.0045); pf.add(pe);
      const bolsa = cx(0.24, 0.3, 0.02, S({ color: 0x3a3f44, roughness: 0.7 }), 0.1, PN.y0 + 0.45, zf - 0.025); pf.add(bolsa, cx(0.2, 0.26, 0.004, S({ color: 0xf2f2ec, roughness: 0.8 }), 0.1, PN.y0 + 0.47, zf - 0.0345));   // bolsa porta-documentos com o diagrama, por dentro
      pf.add(D3.conduite([V(-0.3, PN.y0 + 0.98, zf - 0.02), V(-0.34, PN.y0 + 0.9, zf - 0.04), V(-0.37, PN.y0 + 0.8, zf - 0.03)], 0.012, D3.mt.conduite, 14)); }       // chicote da porta, em espiral plástica
    clic(folha, { tag: 'Painel', porta: true, nome: 'Painel de comando e força', txt: 'Armário de chapa com os indicadores e os sinaleiros na porta. Por dentro: inversor CFW500, controlador de potência EPack, contator K2, disjuntores, fonte de 24 Vcc, switch de rede e a régua de bornes do campo. Clique na porta para abrir ou fechar.' });
    g.add(cx(PN.w - 0.08, 0.68, 0.003, galvP, 0, PN.y0 + 0.44, zi - 0.004));                                                                                         // placa de montagem
    for (const y of [PN.y0 + 0.73, PN.y0 + 0.3, PN.y0 + 0.14]) { g.add(cx(PN.w - 0.14, 0.04, 0.05, canal, 0, y, zi + 0.025)); for (let i = 0; i < 26; i++) g.add(cx(0.006, 0.026, 0.002, m.preto, -0.31 + i * 0.025, y + 0.003, zi + 0.0505)); }   // canaletas com rasgos
    for (const sx of [-1, 1]) g.add(cx(0.04, 0.6, 0.05, canal, sx * 0.34, PN.y0 + 0.44, zi + 0.025));
    g.add(cx(0.5, 0.007, 0.035, galvP, 0.06, PN.y0 + 0.215, zi + 0.004));                                                                                            // trilho DIN dos bornes
    for (let i = 0; i < 22; i++) g.add(cx(0.0058, 0.045, 0.04, S({ color: i % 7 === 6 ? 0x2f9e4f : i % 5 === 4 ? 0x2a6fb5 : 0xb9bec2, roughness: 0.6 }), -0.17 + i * 0.0062, PN.y0 + 0.215, zi + 0.028));   // régua de bornes X1
    { const pb = I.placa(['X1 · campo'], 0.07, 0.014); pb.position.set(-0.1, PN.y0 + 0.252, zi + 0.02); g.add(pb); }
    { const luz = new THREE.PointLight(0xfff4e0, 0.5, 1.6, 1.6); luz.position.set(0, PN.y0 + 0.8, 0.06); g.add(luz, cx(0.4, 0.012, 0.02, new THREE.MeshBasicMaterial({ color: 0xfff6e0 }), 0, PN.y0 + 0.81, 0.1)); }   // luminária de LED do painel
    // inversor CFW500 (mecânica A, tamanho real) na placa de montagem
    const inv = new THREE.Group(); inv.position.set(-0.2, PN.y0 + 0.52, zi); g.add(inv);
    { const c5 = D3.cfw500((R) => R.inv.hmi); inv.add(c5.g); const plI = I.placa(['SC-01', 'B-01 · 1,5 kW'], 0.06, 0.022); plI.position.set(0, -0.115, 0.002); inv.add(plI); }
    clic(inv, { tag: 'SC-01', id: 'SC', inst: 'SC', nome: 'Inversor de frequência WEG CFW500', txt: 'Mecânica A (75 × 189 × 150 mm), montado na placa do painel. Aciona o motor da bomba. Recebe comando e referência de velocidade pela EtherNet/IP (ou pelas teclas, em LOC). É o elemento final das malhas de pressão e de vazão pelo inversor.' });
    // fonte de 24 Vcc, switch de rede (EtherNet/IP) e barra de terra
    { const fo = cx(0.05, 0.11, 0.1, S({ color: 0xc8ccd0, metalness: 0.6, roughness: 0.45 }), 0.3, PN.y0 + 0.44, zi + 0.05); const pfo = I.placa(['G1', '24 Vcc · 5 A'], 0.04, 0.02); pfo.position.set(0.3, PN.y0 + 0.44, zi + 0.1005); g.add(fo, pfo, em(D3.led(0.003, 0x2dff6e), 0.3, PN.y0 + 0.475, zi + 0.101));
      const sw = cx(0.04, 0.1, 0.08, S({ color: 0x2b3036, roughness: 0.5 }), -0.3, PN.y0 + 0.62, zi + 0.04); g.add(sw); for (let i = 0; i < 5; i++) g.add(cx(0.014, 0.011, 0.004, S({ color: 0xbfc4c6, metalness: 0.8, roughness: 0.4 }), -0.3, PN.y0 + 0.655 - i * 0.017, zi + 0.081)); const psw = I.placa(['SW1'], 0.03, 0.011); psw.position.set(-0.3, PN.y0 + 0.563, zi + 0.02); g.add(psw);
      g.add(D3.conduite([V(-0.3, PN.y0 + 0.655, zi + 0.085), V(-0.27, PN.y0 + 0.69, zi + 0.11), V(-0.2, PN.y0 + 0.66, zi + 0.12), V(-0.184, PN.y0 + 0.625, zi + 0.1)], 0.003, S({ color: 0x2a6fb5, roughness: 0.6 }), 20));     // cabo de rede do switch ao CFW500
      g.add(cx(0.4, 0.012, 0.004, I.M.cobre, 0.02, PN.y0 + 0.165, zi + 0.004)); for (let i = 0; i < 8; i++) g.add(em(emZe(cil(0.004, 0.006, m.inox, 6)), -0.15 + i * 0.05, PN.y0 + 0.165, zi + 0.008));                    // barra de terra
      const fio = (pts, cor, r = 0.003) => g.add(D3.conduite(pts, r, S({ color: cor, roughness: 0.6 }), 14));
      for (let i = 0; i < 3; i++) { fio([V(0.05 + i * 0.01, PN.y0 + 0.575, zi + 0.06), V(0.05 + i * 0.01, PN.y0 + 0.74, zi + 0.045)], 0x15181b); fio([V(-0.215 + i * 0.012, PN.y0 + 0.615, zi + 0.11), V(-0.215 + i * 0.012, PN.y0 + 0.72, zi + 0.06)], 0x15181b); fio([V(-0.21 + i * 0.012, PN.y0 + 0.418, zi + 0.11), V(-0.21 + i * 0.012, PN.y0 + 0.31, zi + 0.055)], 0x15181b);                 // potência: Q1 → canaleta → CFW500 → canaleta → motor
        fio([V(0.07 + i * 0.008, PN.y0 + 0.34, zi + 0.06), V(0.07 + i * 0.008, PN.y0 + 0.31, zi + 0.055)], 0x15181b); }
      fio([V(-0.19, PN.y0 + 0.42, zi + 0.1), V(-0.18, PN.y0 + 0.36, zi + 0.09), V(-0.19, PN.y0 + 0.31, zi + 0.055)], 0x9bc51f); for (let i = 0; i < 10; i++) fio([V(-0.165 + i * 0.012, PN.y0 + 0.24, zi + 0.04), V(-0.165 + i * 0.012, PN.y0 + 0.29, zi + 0.05)], i % 2 ? 0x2a6fb5 : 0xd8dde0, 0.0018); }
    // disjuntor-motor Q1 e disjuntor do aquecedor Q2, num trilho DIN
    g.add(cx(0.3, 0.007, 0.035, galvP, 0.17, PN.y0 + 0.62, zi + 0.004));
    for (const [x, w, n] of [[0.06, 0.045, 'Q1'], [0.125, 0.054, 'Q2'], [0.2, 0.018, 'F1'], [0.222, 0.018, 'F2']]) { g.add(cx(w, 0.09, 0.07, S({ color: 0xdfe2e4, roughness: 0.5 }), x, PN.y0 + 0.62, zi + 0.04), cx(w * 0.5, 0.02, 0.012, S({ color: n[0] === 'Q' ? 0x15181b : 0x2a6fb5, roughness: 0.5 }), x, PN.y0 + 0.625, zi + 0.08)); const pq = I.placa([n], 0.022, 0.011); pq.position.set(x, PN.y0 + 0.652, zi + 0.0755); g.add(pq); }
    const ty = new THREE.Group(); ty.position.set(0.08, PN.y0 + 0.43, zi); g.add(ty);
    { const e = D3.epack((R) => ({ num: Math.round(R.inst.campo.TY.v.dem * 100) + ' %', alfa: R.k2 ? br(R.pot, 1) + ' kW' : 'K2 aberto' })); ty.add(e.g); vivo.epack = e;
      const k2 = cx(0.045, 0.075, 0.07, S({ color: 0x23272b, roughness: 0.5 }), 0.12, -0.01, 0.035); ty.add(k2, em(cx(0.03, 0.02, 0.004, S({ color: 0xd8dde0, roughness: 0.5 })), 0.12, 0.0, 0.072)); const plK = I.placa(['K2'], 0.03, 0.012); plK.position.set(0.12, -0.058, 0.004); ty.add(plK);
      vivo.k2 = em(cx(0.012, 0.012, 0.006, S({ color: 0x15181b, roughness: 0.5 })), 0.12, 0.018, 0.074); ty.add(vivo.k2); }
    clic(ty, { tag: 'TY-01', id: 'TY', inst: 'TY', nome: 'Controlador de potência Eurotherm EPack', txt: 'Tiristores em antiparalelo. Recebe 4 a 20 mA do TIC-01 e entrega a potência às resistências em trens de ciclos inteiros (burst). O tipo da entrada analógica e o modo de disparo são configurados no próprio aparelho. Ao lado, o contator K2 da cadeia de segurança.' });
    // quatro indicadores digitais de painel (PV de cada malha) e sinaleiros
    const ind = [['FIC-01', (R) => br(R.tx.FIT.pv, 1), 'L/min'], ['PIC-01', (R) => br(R.tx.PT.pv, 2), 'bar'], ['LIC-01', (R) => br(R.tx[R.ltSel].pv, 1), 'cm'], ['TIC-01', (R) => br(R.tx.TT.pv, 1), '°C']];
    ind.forEach(([tag, f, un], i) => { const xx = -0.27 + i * 0.18, yy = PN.y0 + 1.08; pf.add(cx(0.15, 0.1, 0.012, m.preto, xx, yy, zf + 0.008));
      const tl = visor(0.13, 0.07, (q, W, H, R) => { const v = R ? f(R) : '--'; q.fillStyle = '#120505'; q.fillRect(0, 0, W, H); q.fillStyle = '#ff3b2a'; q.textAlign = 'right'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.6}px Consolas, monospace`; q.fillText(v, W - 10, H * 0.4); q.fillStyle = '#d7dde2'; q.font = `600 ${H * 0.2}px Arial`; q.textAlign = 'left'; q.fillText(tag, 8, H * 0.86); q.textAlign = 'right'; q.fillText(un, W - 8, H * 0.86); return v; }, 256); tl.position.set(xx, yy, zf + 0.0145); pf.add(tl); });
    { const be = new THREE.Group(); be.position.set(0.3, PN.y0 + 0.92, zf + 0.006); pf.add(be); be.add(emZe(cil(0.03, 0.006, m.faixa, 24)), em(emZe(cil(0.02, 0.02, I.M.vermelho, 24)), 0, 0, 0.012), em(emZe(cil(0.026, 0.008, I.M.vermelho, 24)), 0, 0, 0.026)); clic(be, { tag: 'BE-01', nome: 'Botão de emergência', txt: 'Botão cogumelo com trava: abre a cadeia de segurança do painel. Nesta planta é só indicativo.' });
      for (let i = 0; i < 5; i++) { const pc = D3.prensa(); pc.rotation.x = Math.PI; pc.position.set(-0.24 + i * 0.12, PN.y0 + 0.001, 0); g.add(pc); } }
    const lamp = (x, cor, emi) => { const l = em(malha(new THREE.SphereGeometry(0.018, 16, 12), S({ color: cor, emissive: emi, emissiveIntensity: 0, roughness: 0.3 }), false), x, PN.y0 + 0.92, zf + 0.012); l.scale.z = 0.6; pf.add(l, em(emZe(cil(0.022, 0.01, m.inox, 20)), x, PN.y0 + 0.92, zf + 0.005)); return l; };
    vivo.lBomba = lamp(-0.27, 0x0c3d1c, 0x22ff66); vivo.lAquec = lamp(-0.09, 0x4a2a00, 0xff9a1a); vivo.lAlarme = lamp(0.09, 0x4a0c08, 0xff2a18); vivo.lClp = lamp(0.19, 0x0a2a4a, 0x2a9bff);
    const leg = I.placa(['BOMBA      AQUEC.      ALARME    CLP      EMERG.'], 0.7, 0.03, '#f0f2f3'); leg.position.set(0.015, PN.y0 + 0.862, zf + 0.006); pf.add(leg);
    const tit = I.placa(['PLANTA PILOTO PID', 'Painel de comando e força'], 0.5, 0.07, '#e9ecee'); tit.position.set(0, PN.y0 + 1.22, zf + 0.006); pf.add(tit);
    etq('Painel', V(PN.x, PN.y0 + PN.h + 0.12, PN.z), (R) => (R.comando === 'clp' ? (R.clp.online ? 'CLP no comando' : 'CLP fora do ar') : 'controladores internos'), 'painel');
    // eletrocalha do painel até o skid
    scene.add(cx(0.1, 0.05, 0.1, m.eletroduto, PN.x - 0.45, 0.2, PN.z), cx(0.6, 0.04, 0.08, m.eletroduto, 1.95, 0.12, PN.z)); }

  // ================================================================ infraestrutura de planta: leitos de cabos, conduítes dos instrumentos, ar de instrumentos, caixa de junção
  { const inf = new THREE.Group(); scene.add(inf); const ZT = 0.8, YT = 0.2, galv = m.eletroduto, furo = S({ color: 0x6f777c, metalness: 0.7, roughness: 0.5 });
    const leito = (x0, x1, z0, z1) => { const emX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = emX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, w = 0.1;
      inf.add(cx(emX ? L : w, 0.004, emX ? w : L, galv, cxm, YT, czm)); for (const s2 of [-1, 1]) inf.add(cx(emX ? L : 0.004, 0.04, emX ? 0.004 : L, galv, cxm + (emX ? 0 : s2 * w / 2), YT + 0.02, czm + (emX ? s2 * w / 2 : 0)));
      const n = Math.floor(L / 0.12); for (let i = 0; i < n; i++) inf.add(cx(emX ? 0.05 : 0.03, 0.0045, emX ? 0.03 : 0.05, furo, emX ? x0 + Math.sign(x1 - x0) * (i + 0.5) * 0.12 : cxm, YT, emX ? czm : z0 + Math.sign(z1 - z0) * (i + 0.5) * 0.12));                      // rasgos da chapa perfurada
      const k = Math.max(2, Math.round(L / 0.8)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; inf.add(cx(0.03, YT, 0.03, m.estrutura, emX ? x0 + (x1 - x0) * t : cxm, YT / 2, emX ? czm : z0 + (z1 - z0) * t)); } };
    leito(-1.6, 1.87, ZT, ZT); leito(-1.6, 1.87, -ZT, -ZT); leito(1.82, 1.82, -ZT, ZT); leito(1.82, PN.x - 0.3, PN.z, PN.z);
    // cabos de sinal dentro dos leitos (par trançado blindado, capa azul de instrumentação)
    const azulCabo = S({ color: 0x2a6fb5, roughness: 0.6 }); for (const z of [ZT, -ZT]) for (let i = 0; i < 4; i++) inf.add(em(emXe(cil(0.004, 3.3, azulCabo, 8)), 0.12, YT + 0.007, z - 0.03 + i * 0.012));
    for (let i = 0; i < 6; i++) inf.add(em(emZe(cil(0.004, 1.55, azulCabo, 8)), 1.795 + i * 0.01, YT + 0.007, 0));
    // conduíte flexível de cada instrumento até o leito mais próximo
    scene.updateMatrixWorld(true);
    for (const [obj, local, lado] of cabos) { const p = obj.localToWorld(local.clone()), sg = lado === 'frente' ? 1 : -1, zt = sg * ZT, q = V(p.x + (sg > 0 ? 0.06 : 0.12), p.y - 0.07, p.z + sg * 0.09);
      inf.add(D3.conduite([p, V(p.x + 0.03, p.y - 0.005, p.z + sg * 0.02), V(q.x - 0.004, q.y + 0.035, q.z - sg * 0.01), q], 0.0052, D3.mt.conduite, 18), em(cil(0.0095, 0.014, m.inox, 6), q.x, q.y - 0.004, q.z));       // trecho flexível e o conector
      inf.add(I.tubo([V(q.x, q.y - 0.008, q.z), V(q.x, 0.27, q.z), V(q.x, 0.27, zt), V(q.x, YT + 0.006, zt)], 0.0075, galv)); }                                                      // eletroduto rígido até o leito
    // ar de instrumentos: coletor azul (NBR 6493) com válvula de bloqueio, tomada para o filtro regulador da FV-01
    const azulAr = I.tinta(0x1f5fae, { bumpScale: 0.1 }); inf.add(I.tubo([V(-1.55, 0.3, 0.72), V(1.05, 0.3, 0.72)], 0.0105, azulAr), em(emXe(cil(0.013, 0.012, m.inox, 12)), 1.056, 0.3, 0.72), em(cil(0.007, 0.03, I.M.latao, 10), 0.78, 0.315, 0.72));
    { const vb = I.valvulaEsfera(25, {}); vb.g.scale.setScalar(0.36); vb.g.position.set(-1.2, 0.3, 0.72); inf.add(vb.g); const pa = I.placa(['AR DE INSTRUMENTOS · 6 bar  →'], 0.3, 0.026, '#1f5fae'); pa.position.set(-0.4, 0.3, 0.7315); inf.add(pa);
      for (const x of [-1.4, -0.3, 0.9]) inf.add(cx(0.02, 0.22, 0.02, m.estrutura, x, 0.19, 0.72)); }
    // identificação da tubulação e do sentido de fluxo
    for (const [x, y, z, txt] of [[0.22, YL, BZ + R1 + 0.0015, 'ÁGUA  →'], [-0.68, YL, BZ + R1 + 0.0015, 'ÁGUA  →']]) { const pa = I.placa([txt], 0.13, 0.024, '#1f8a4c'); pa.position.set(x, y, z); inf.add(pa); }
    // válvula de retenção na subida do recalque
    { const vr2 = I.valvulaRetencao(25, {}); vr2.g.scale.setScalar(0.62); vr2.g.rotation.z = Math.PI / 2; vr2.g.position.set(BX, 0.82, BZ); skid.add(vr2.g); clic(vr2.g, { tag: 'VR-01', nome: 'Válvula de retenção', txt: 'Deixa a água passar só no sentido do recalque: quando a bomba para, a coluna não volta girando o rotor ao contrário.' }); }
    // caixa de junção dos sinais de campo
    { const jb = new THREE.Group(); jb.position.set(1.55, 0.52, -0.83); inf.add(jb); jb.add(cx(0.26, 0.3, 0.1, m.armario), em(cx(0.24, 0.28, 0.004, S({ color: 0xe3e5e2, metalness: 0.3, roughness: 0.45 })), 0, 0, 0.051), cx(0.03, 0.4, 0.03, m.estrutura, -0.09, -0.32, 0), cx(0.03, 0.4, 0.03, m.estrutura, 0.09, -0.32, 0));
      const pj = I.placa(['JB-01', 'Sinais 4–20 mA', '24 Vcc'], 0.14, 0.07); pj.position.set(0, 0.04, 0.054); jb.add(pj); for (let i = 0; i < 5; i++) { const pc = D3.prensa(); pc.rotation.x = Math.PI; pc.position.set(-0.09 + i * 0.045, -0.15, 0); jb.add(pc); }
      jb.rotation.y = Math.PI; clic(jb, { tag: 'JB-01', nome: 'Caixa de junção', txt: 'Reúne os pares dos transmissores (4 a 20 mA a dois fios, 24 Vcc) e os contatos das chaves num cabo múltiplo que vai para o painel.' }); }
    // equalização de potencial do medidor eletromagnético (cabo verde e amarelo até a estrutura)
    inf.add(D3.conduite([V(X.fit + 0.062, YL - 0.03, BZ + 0.02), V(X.fit + 0.1, YL - 0.2, BZ + 0.05), V(X.fit + 0.1, 0.2, BZ + 0.1), V(X.fit + 0.1, 0.1, 0.7)], 0.003, S({ color: 0x9bc51f, roughness: 0.6 }), 20));
  }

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
    m.resist.emissiveIntensity = Math.min(2.6, R.pot / 12 * 2.6); 
    if (R.inst) { const sm = R.inst.smar, cp = R.inst.campo; vivo.smPT.porChave(sm.PT.chave); vivo.smLT2.porChave(sm.LT2.chave); vivo.smTT2.porChave(sm.TT2.chave); vivo.fy.porChave(sm.FY.chave);
      vivo.lsh.acende(cp.LSH.v.rele ? 'verde' : 'vermelho'); vivo.lsl.acende(cp.LSL.v.rele ? 'verde' : 'vermelho'); vivo.fsl.pinta(cp.FSL.barra); vivo.kp.pinta(cp.TSHH.v.atuado); vivo.epack.pinta(R.pot > 0.05);
      vivo.fy.mano[0].valor(R.ar ? 1.4 : 0); vivo.fy.mano[1].valor(R.ar ? 0.2 + 0.8 * R.x / 100 : 0); vivo.manoAr.valor(R.ar ? 1.4 : 0); vivo.termo.valor(R.tSaida); vivo.k2.position.z = R.k2 ? 0.071 : 0.074; }
    vivo.lBomba.material.emissiveIntensity = R.inv.rpm > 30 ? 2.2 : 0; vivo.lAquec.material.emissiveIntensity = R.k2 ? 2.2 : 0; vivo.lAlarme.material.emissiveIntensity = (R.termico || R.lsh || R.inv.falha) ? 2.4 : 0; vivo.lClp.material.emissiveIntensity = R.comando === 'clp' && R.clp.online ? 2.2 : 0;
    vivo.feixe.visible = op.raioX;
    { const alvo = R.porta ? -1.95 : 0, d = alvo - vivo.porta.rotation.y; if (Math.abs(d) > 0.002) { vivo.porta.rotation.y += Math.sign(d) * Math.min(Math.abs(d), dt * 2.2); mexe = true; } }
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
