// Cena 3D: bancada de ensaio com circuito de água, conjunto da válvula, ar e sinal.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { M, plano, CURSO, em, torno, cil, cilX, cilZ, caixa, grupo, tubo, textura, placa, manometro, criarConjunto, refazerDiafragma, sombra, MARCA_X, I, emMm } from './pecas.js';
import { criarFabrica, fundir } from './fabrica.js';
import { criarMotor } from './motor.js';
import { criarMedicao } from '../clpv/medir.js';           // multímetro no próprio instrumento

const Y0 = 1130;                                    // altura da linha de centro da tubulação (mm)
const VISTAS = {
  geral: [[1300, 2000, 3500], [-500, 1080, -80]], valvula: [[300, 1420, 720], [-50, 1290, 0]], posicionador: [[-150, 1400, 420], [-105, 1360, 40]],
  atuador: [[230, 1500, 520], [0, 1450, 0]], corpo: [[60, 1190, 430], [0, 1150, 0]], processo: [[-330, 1080, 1330], [-1060, 520, -190]], fabrica: [[3700, 2900, 5600], [-700, 1050, -500]], painel: [[1750, 1650, 1150], [2080, 1330, -900]], motor: [[-800, 800, 260], [-1045, 430, -400]],
  medir: [[-150, 1330, 1200], [-190, 1200, 60]],
  comando: [[330, 1420, 420], [430, 1330, -260]], explodida: [[700, 1620, 1560], [-70, 1350, 0]], calibrador: [[-420, 1230, 640], [-330, 960, 230]], ar: [[-520, 1560, 360], [-330, 1400, -200]],
};

// vr (opcional) = página do celular: { leve, pixelRatio, quadro(dt, t) }. A cena é a mesma; quem desenha, um olho de cada vez, é o vr.js.
export function criarCena(canvas, aoClicar, vr = null) {
  const esc = vr ? 0.001 : 1;                                          // a cena é em mm; para o óculos ela entra reduzida a metros
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  const raiz = new THREE.Scene(), scene = vr ? new THREE.Group() : raiz; if (vr) { scene.scale.setScalar(esc); raiz.add(scene); } raiz.background = new THREE.Color(0x8b979f); raiz.fog = new THREE.Fog(0x9aa6ae, 9000 * esc, 26000 * esc);
  const pm = new THREE.PMREMGenerator(renderer); raiz.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; raiz.environmentIntensity = 0.62;
  const cam = new THREE.PerspectiveCamera(36, 1, 20, 30000);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 120; ctl.maxDistance = 9000; ctl.enabled = !vr; ctl.maxPolarAngle = Math.PI * 0.53;
  const sol = new THREE.DirectionalLight(0xfff6ea, 2.5); sol.position.set(1500, 4700, 2700); sol.target.position.set(-450, 600, -100); scene.add(sol.target); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -2700 * esc, right: 2900 * esc, top: 2500 * esc, bottom: -2300 * esc, near: 500 * esc, far: 9500 * esc }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 2.5 * esc;
  scene.add(sol, new THREE.HemisphereLight(0xe6eef7, 0x565c60, 0.75));
  const frio = new THREE.DirectionalLight(0x9cc0ff, 0.5); frio.position.set(-1800, 1200, -900); scene.add(frio);

  let sujo = true, pausado = false; const marcar = () => { sujo = true; };
  ctl.addEventListener('change', marcar);
  const clicaveis = [], etiquetas = [], dinamicos = [];
  const clic = (o, d) => { o.userData.clique = d; clicaveis.push(o); return o; };
  const etq = (nome, obj, dx, dy, dz, cls) => etiquetas.push({ nome, obj, d: new THREE.Vector3(dx || 0, dy || 0, dz || 0), cls: cls || '' });
  const PERTO = ['Castelo', 'Haste', 'Arcada', 'Alavanca de realimentação', 'Caixa de ligação (+/−)', 'Manômetro OUT1', 'Manômetro de suprimento', 'PI-101', 'PI-102'], MEDIO = ['Filtro regulador', 'Ar da rede', 'Corpo globo 3/4" · 150#', 'Calibrador 4–20 mA', 'Atuador de diafragma', 'Comando'];

  // ---------- fábrica: galpão, skid, tanque, manifold com bypass e painel do CLP ----------
  const fab = criarFabrica(scene, Y0), vivo = fab.vivo;
  // ---------- linha da válvula de controle (as peças que o corte abre) ----------
  const T = new THREE.Group(); scene.add(em(T, 0, Y0, 0));
  const cano = (x1, x2) => { T.add(em(cilX(13.4, Math.abs(x2 - x1), M.verdeC, 28), (x1 + x2) / 2, 0, 0)); const a = em(cilX(10.4, Math.abs(x2 - x1), M.agua, 16), (x1 + x2) / 2, 0, -0.5); a.userData.soCorte = true; a.castShadow = false; T.add(a); };
  cano(-985, -848); cano(-752, -550); cano(-410, -104); cano(104, 350); cano(490, 765);
  for (const s of [-1, 1]) {
    T.add(em(cilX(49.2, 12, M.inoxC, 44), s * 98.6, 0, 0), em(cilX(20, 10, M.inoxC, 28), s * 109, 0, 0));
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, y = Math.sin(a) * 35, z = Math.cos(a) * 35; for (const o of [em(cilX(5.5, 44, M.aco, 10), s * 92, y, z), em(cilX(9.5, 8, M.aco, 6), s * 75, y, z), em(cilX(9.5, 8, M.aco, 6), s * 109, y, z)]) { o.userData.foraCorte = z > 0; T.add(o); } }
  }
  // ---------- bomba centrífuga B-101 com o motor de indução ----------
  const P = new THREE.Group(); scene.add(em(P, -1050, 400, 0));
  // monobloco ("back pull-out" com lanterna): voluta fundida, bocais flangeados ASME B16.5 de 1" e 3/4", pés, lanterna com proteção e o eixo girando
  const bb = I.bomba({ monobloco: true, medidas: [25, 20, 75.5, 296, 100, 141.5, 46, 100, 70, 190, 150, 19], rotor: 110, rFlange: 0.0875, mat: M.azul, base: false, tag: 'B-101', placa: ['B-101', 'Q 6 m³/h  H 32 m', '3500 rpm'], placaEm: [0.2, 0.062, 0.062], placaGira: [-0.78, 0, 0] });
  const acopl = new THREE.Group(), gira = new THREE.Group(); gira.rotation.y = Math.PI / 2; gira.scale.setScalar(1000); gira.add(bb.giram[0]); acopl.add(gira); P.add(acopl); I.fundir(bb.giram[0]);
  const fixoB = emMm(bb.g); fixoB.rotation.y = Math.PI / 2; fixoB.position.y = -100; P.add(fixoB);
  const contra = new THREE.Group(); contra.scale.setScalar(1000); { const q = new THREE.Group(); q.add(I.flangeEm(new THREE.Vector3(0, 0, 0.0755), new THREE.Vector3(0, 0, 1), 0, M.verdeC, { DN: 25, solto: true, contra: 0.0143, r: 0.0157, pescoco: 0.008 }), I.flangeEm(new THREE.Vector3(0, 0.1415, 0), new THREE.Vector3(0, 1, 0), 0, M.verdeC, { DN: 20, solto: true, contra: 0.0127, r: 0.0134, pescoco: 0.012 })); I.fundir(q); contra.add(q); } P.add(contra);
  acopl.userData.vivo = true; fundir(P);
  let motor = null, carregou = false; const limite = setTimeout(() => { carregou = true; }, 25000);
  criarMotor().then((m) => { motor = m; em(m.grupo, 0, 0, -427, 0, -Math.PI / 2); P.add(m.grupo); m.raioX(op.raioX); }).catch((e) => console.error('motor 3D não carregou: ' + e.message)).finally(() => { clearTimeout(limite); carregou = true; marcar(); });
  // ---------- transmissor de vazão ----------
  const F = new THREE.Group(); T.add(em(F, -800, 0, 0));
  const corFit = new THREE.MeshStandardMaterial({ color: 0x33506b, roughness: 0.45, metalness: 0.4 });
  F.add(cilX(40, 62, corFit, 36), em(cilX(49.2, 11, M.inox, 44), -42, 0, 0), em(cilX(49.2, 11, M.inox, 44), 42, 0, 0), em(cil(15, 46, corFit, 20), 0, 60, 0), em(cilZ(48, 78, corFit, 40), 0, 122, 0), em(cilZ(51, 10, M.cinzaEsc, 40), 0, 122, 42));
  const telaFit = textura(256, 256, () => {}); const visor = placa(74, 74, telaFit, { emissive: 0xffffff, emissiveMap: telaFit, emissiveIntensity: 0.55 }); F.add(em(visor, 0, 122, 47.6));
  // ---------- manômetros da linha ----------
  const pis = [-300, 230].map((x) => { const g = manometro(31, 4, 'bar'); T.add(em(g, x, 78, 6), em(cil(5, 40, M.latao, 12), x, 34, 0), em(cil(9, 12, M.inox, 6), x, 17, 0)); return g; });
  // ---------- conjunto da válvula ----------
  const cj = criarConjunto(); const { gV, ref } = cj; scene.add(em(gV, 0, Y0, 0)); clicaveis.push(...cj.clicaveis);
  refazerDiafragma(ref, 0);
  // partículas de vazão (aparecem no corte)
  const cam1 = new THREE.CatmullRomCurve3([[-740, 0], [-110, 0], [-50, 0], [-26, -9], [-12, -20], [0, -20], [0, -4], [0, 12], [12, 22], [30, 6], [60, 0], [110, 0], [640, 0]].map((p) => new THREE.Vector3(p[0], p[1], -9)));
  const NP = 46, parts = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd8f1ff }), NP); parts.userData.soCorte = true; parts.frustumCulled = false; gV.add(parts);
  const dm = new THREE.Object3D(); let fase = 0;
  // ---------- ponto de ar ----------
  const AR = new THREE.Group(); scene.add(em(AR, -420, 1420, -308));
  AR.add(em(caixa(120, 60, 24, M.aluminio), 0, 0, 12), em(cilZ(11, 30, M.latao, 16), -28, 0, 38), em(caixa(34, 26, 26, M.inox), 28, 0, 36), em(cilZ(8, 22, M.latao, 12), 28, 0, 58));
  const alav = clic(grupo(em(caixa(70, 8, 5, M.amarelo), 28, 0, 0), em(cil(7, 10, M.aco, 12), 0, 0, 0)), { tipo: 'rede', dica: 'Registro do ar da rede' }); AR.add(em(alav, 28, 18, 36));
  AR.add(em(placa(110, 26, textura(330, 78, (c) => { c.fillStyle = '#0d4f9e'; c.fillRect(0, 0, 330, 78); c.fillStyle = '#fff'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText('AR COMPRIMIDO', 165, 34); c.font = '24px Arial'; c.fillText('rede: 7 kgf/cm²', 165, 66); })), 0, 52, 1));
  // ---------- botoeira de comando ----------
  const C = new THREE.Group(); scene.add(em(C, 430, 1330, -314));
  const corQ = new THREE.MeshStandardMaterial({ color: 0xd8dad6, roughness: 0.55, metalness: 0.2 });
  C.add(em(caixa(190, 260, 90, corQ), 0, 0, 45), em(caixa(176, 246, 4, corQ), 0, 0, 92));
  C.add(em(placa(170, 240, textura(340, 480, (c) => {
    c.fillStyle = '#d8dad6'; c.fillRect(0, 0, 340, 480); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 22px Arial';
    c.fillText('BOMBA B-101', 170, 34); c.font = 'bold 17px Arial'; c.fillText('LIGADA', 170, 138); c.fillText('LOCAL        REMOTO', 170, 190); c.fillText('LIGA', 96, 346); c.fillText('DESLIGA', 244, 346);
    c.font = '14px Arial'; c.fillText('Local: calibrador e botões', 170, 454); c.fillText('Remoto: CLP (Modbus TCP)', 170, 472);
  })), 0, 0, 94.2));
  const lamp = em(cilZ(15, 14, new THREE.MeshStandardMaterial({ color: 0x1d6b33, emissive: 0x00ff55, emissiveIntensity: 0, roughness: 0.3 }), 24), 0, 78, 100); C.add(lamp, em(cilZ(18, 6, M.aluminio, 24), 0, 78, 95));
  const sel = clic(grupo(cilZ(17, 12, M.preto, 24), em(caixa(8, 34, 12, M.preto), 0, 0, 8), em(caixa(2.5, 14, 1, M.branco), 0, 9, 14.2)), { tipo: 'chave', dica: 'Chave Local / Remoto' }); C.add(em(sel, 0, -4, 101), em(cilZ(21, 6, M.aluminio, 24), 0, -4, 95));
  const bL = clic(em(cilZ(15, 12, M.verde, 24), -37, -78, 101), { tipo: 'bomba', v: true, dica: 'Liga a bomba (em Local)' });
  const bD = clic(em(cilZ(15, 12, M.vermelho, 24), 37, -78, 101), { tipo: 'bomba', v: false, dica: 'Desliga a bomba (em Local)' });
  C.add(bL, bD, em(cilZ(19, 6, M.aluminio, 24), -37, -78, 95), em(cilZ(19, 6, M.aluminio, 24), 37, -78, 95));
  // ---------- calibrador de malha ----------
  const K = new THREE.Group(); scene.add(em(K, -330, 957, 235, -1.15, 0, 0.12));
  K.add(caixa(96, 190, 34, M.amarelo), em(caixa(100, 26, 38, M.preto), 0, 84, 0), em(caixa(100, 26, 38, M.preto), 0, -84, 0), em(caixa(78, 52, 2, M.preto), 0, 42, 17.2));
  const telaCal = textura(312, 208, () => {}); K.add(em(placa(72, 46, telaCal, { emissive: 0xffffff, emissiveMap: telaCal, emissiveIntensity: 0.45 }), 0, 42, 18.4));
  const tecla = (t, x, y, d) => { const b = clic(em(caixa(30, 20, 5, M.cinzaEsc), x, y, 18), d); b.add(em(placa(28, 18, textura(112, 72, (c) => { c.fillStyle = '#3b4046'; c.fillRect(0, 0, 112, 72); c.fillStyle = '#fff'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText(t, 56, 48); })), 0, 0, 2.7)); K.add(b); };
  tecla('▲', -20, -6, { tipo: 'mAd', d: 4, dica: 'Sobe 25 % (+4 mA)' }); tecla('▼', 20, -6, { tipo: 'mAd', d: -4, dica: 'Desce 25 % (−4 mA)' });
  tecla('0%', -20, -34, { tipo: 'mA', v: 4, dica: '4 mA (0 %)' }); tecla('100%', 20, -34, { tipo: 'mA', v: 20, dica: '20 mA (100 %)' });
  tecla('+0.1', -20, -62, { tipo: 'mAd', d: 0.1, dica: '+0,1 mA' }); tecla('−0.1', 20, -62, { tipo: 'mAd', d: -0.1, dica: '−0,1 mA' });
  K.add(em(cil(5, 10, M.vermelho, 12), -22, 98, 0), em(cil(5, 10, M.preto, 12), 22, 98, 0));

  // ---------- mangueiras e fios, conforme as ligações ----------
  const gLig = new THREE.Group(); scene.add(gLig); let ligAtual = '';
  const L = (x, y, z) => [x, y + Y0, z];
  const PORTA = {
    REDE: L(-392, 290, -250), FR_IN: L(-155, 322, -40), FR_OUT: L(-81, 322, -40), POS_SUP: L(-140.5, 156, 62), POS_OUT1: L(-75.5, 156, 62), ATU: L(-63, 304, -66),
    CAL_P: [-364, 998, 144], CAL_N: [-320, 1000, 139], POS_P: L(-185, 200, 45), POS_N: L(-180, 200, 45),
  };
  const ROTA = {
    'FR_IN|REDE': [L(-392, 290, -250), L(-380, 235, -190), L(-300, 235, -90), L(-205, 300, -8), L(-160, 320, -8), L(-155, 322, -40)],
    'FR_OUT|POS_SUP': [L(-81, 322, -40), L(-82, 316, -14), L(-88, 250, 0), L(-92, 180, 4), L(-112, 126, 30), L(-136, 122, 80), L(-140.5, 148, 84), L(-140.5, 156, 62)],
    'ATU|POS_OUT1': [L(-63, 304, -66), L(-64, 268, -70), L(-72, 190, -52), L(-78, 128, -8), L(-70, 110, 50), L(-74, 130, 86), L(-75.5, 150, 82), L(-75.5, 156, 62)],
  };
  function refazerLigacoes(lig) {
    const chave = lig.slice().sort().join(','); if (chave === ligAtual) return; ligAtual = chave;
    while (gLig.children.length) { const o = gLig.children.pop(); o.geometry.dispose(); }
    for (const k of lig) {
      const [a, b] = k.split('|'), el = a.startsWith('CAL') || b.startsWith('CAL');
      if (el) {
        const cal = a.startsWith('CAL') ? a : b, pos = cal === a ? b : a, p0 = PORTA[cal], p1 = PORTA[pos];
        gLig.add(tubo([p0, [p0[0], p0[1] + 40, p0[2] - 30], [p0[0] + 60, 920, 120], [p1[0] - 20, 960, 90], [p1[0], p1[1] - 60, p1[2] + 6], p1], 2.4, cal === 'CAL_P' ? M.fioV : M.fioP, 40));
      } else if (ROTA[k]) gLig.add(tubo(ROTA[k], 3.1, M.pu, 56));
      else { const p0 = PORTA[a], p1 = PORTA[b]; const mz = Math.max(p0[2], p1[2]) + 90; gLig.add(tubo([p0, [p0[0], p0[1] - 30, p0[2] + 25], [(p0[0] + p1[0]) / 2, Math.min(p0[1], p1[1]) - 60, mz], [p1[0], p1[1] - 30, p1[2] + 25], p1], 3.1, M.pu, 48)); }
    }
    marcar();
  }

  // ---------- etiquetas ----------
  etq('FV-101 válvula de controle', ref.mola, 40, 170, 0, 'l'); etq('Atuador de diafragma', ref.mola, 60, 90, 60); etq('Mola', ref.mola, 0, 40, 0, 'corte'); etq('Diafragma', ref.gDiaf, -80, 340, 0, 'corte');
  etq('Castelo', gV, 30, 95, 20); etq('Gaxetas', gV, 14, 136, 0, 'corte'); etq('Haste', ref.gObt, 8, 200, 12); etq('Obturador e sede', gV, 16, 0, 0, 'corte');
  etq('Corpo globo 3/4" · 150#', gV, 40, -40, 45); etq('Arcada', gV, 58, 200, 0); etq('Posicionador', ref.gPos, -30, 62, 40); etq('Alavanca de realimentação', ref.alavanca, 60, 12, 8);
  etq('Caixa de ligação (+/−)', ref.jb, -10, 40, 36); etq('Manômetro OUT1', ref.mOut, 0, -30, 8); etq('Filtro regulador', ref.gFR, -10, 104, 0); etq('Manômetro de suprimento', ref.mSup, -34, 0, 6);
  etq('FIT-101 vazão', F, 0, 180, 40); etq('PI-101', pis[0], 0, 42, 0); etq('PI-102', pis[1], 0, 42, 0); etq('Bomba B-101', P, 0, 230, 60, 'n'); etq('Motor de indução 3~', P, 0, 210, -430, 'n'); etq('Tanque TQ-101', scene, -1880, 2520, 132); etq('Visor de fluxo', vivo.visor, 0, -62, 20, 'p'); etq('HV-101', scene, -480, 1330, 0, 'p'); etq('HV-102', scene, 420, 1330, 0, 'p'); etq('Bypass HV-103 (fechada)', scene, 0, 740, 40, 'p'); etq('Painel QC-101 · CLP', vivo.painel, 0, 2120, 200); etq('Calibrador 4–20 mA', K, 0, 120, 30);
  etq('Comando', C, 0, 175, 90); etq('Ar da rede', AR, 0, 80, 20); etq('Zero', ref.rZero, -22, 4, 0, 'tampa'); etq('Span', ref.rSpan, -24, 0, 6, 'tampa'); etq('A/M', ref.am, 26, 2, 4, 'tampa');
  etq('Motor de torque', ref.interior, -30, 46, 36, 'tampa'); etq('Bico-palheta', ref.palheta, 22, 2, 6, 'tampa'); etq('Relé piloto', ref.interior, -30, -34, 38, 'tampa');
  const gEtq = document.getElementById('etiquetas') || document.createElement('div'); etiquetas.forEach((e) => { e.el = document.createElement('div'); e.el.className = 'etq'; e.el.textContent = e.nome; gEtq.appendChild(e.el); });
  const avisoAr = [{ id: 'FR_OUT', p: PORTA.FR_OUT }, { id: 'OUT1', p: PORTA.POS_OUT1 }, { id: 'respiro', p: L(34, 420, 10) }, { id: 'escape', p: L(-100, 150, 80) }].map((a) => { a.el = document.createElement('div'); a.el.className = 'etq vaza'; a.el.textContent = '💨 ar escapando'; gEtq.appendChild(a.el); return a; });

  // ---------- estado de exibição ----------
  const op = { corte: false, raioX: false, explodir: 0, etiquetas: true, qualidade: 'auto' };
  const alvo = { x: 0, pAtu: 0, pSup: 0, p1: 0, p2: 0, q: 0, n: 0 }, at = { x: 0, pAtu: 0, pSup: 0, p1: 0, p2: 0, q: 0, n: 0, tampa: 0, rede: 0, giro: 0 };
  let R = null, pinoAtual = 20, xDiaf = -1, txtFit = '', txtCal = '';
  const soCorte = []; scene.traverse((o) => { if (o.userData.soCorte) soCorte.push(o); });
  const azuis = [M.azul, M.azulC, M.cinza];
  function definir(novo) {
    Object.assign(op, novo);
    plano.constant = op.corte ? 0 : 1e6;
    scene.traverse((o) => { if (o.userData.soCorte) o.visible = op.corte; else if (o.userData.foraCorte) o.visible = !op.corte; });
    if (motor) motor.raioX(op.raioX);
    azuis.forEach((m) => { m.transparent = op.raioX; m.opacity = op.raioX ? 0.22 : 1; m.depthWrite = !op.raioX; m.needsUpdate = true; });
    const k = op.explodir; cj.explode.forEach((g) => { g.position.copy(g.userData.base).addScaledVector(g.userData.exp, k); });
    gLig.visible = k < 0.03;
    if (!vr) { renderer.shadowMap.enabled = op.qualidade !== 'leve'; sol.castShadow = op.qualidade !== 'leve'; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); }
    aplicarMovel(); marcar();
  }
  function aplicarMovel() {
    const dy = at.x * CURSO;
    ref.gObt.position.y = ref.gObt.userData.base.y + ref.gObt.userData.exp.y * op.explodir + dy;
    ref.gHasteA.position.y = ref.gHasteA.userData.base.y + ref.gHasteA.userData.exp.y * op.explodir + dy;
    ref.mola.scale.y = (74 - dy) / 74; ref.mola.position.y = dy;
    const mx = MARCA_X[R ? R.pino : 20] || 38; ref.pino.position.x = mx - 32; ref.alavanca.rotation.z = Math.atan2(-9.5 + dy, mx);
    if (Math.abs(at.x - xDiaf) > 0.004) { xDiaf = at.x; refazerDiafragma(ref, at.x); ref.arCam.visible = op.corte; }
  }
  function atualizar(r) {
    R = r; alvo.x = r.x; alvo.pAtu = r.pAtu; alvo.pSup = r.pSup; alvo.p1 = r.p1; alvo.p2 = r.p2; alvo.q = r.q; alvo.n = r.nBomba;
    refazerLigacoes(r.lig);
    if (r.pino !== pinoAtual) { pinoAtual = r.pino; aplicarMovel(); marcar(); }
  }
  function desenharTelas() {
    if (!R) return;
    const s1 = R.q.toFixed(2);
    if (s1 !== txtFit) { txtFit = s1; const c = telaFit.userData.g; c.fillStyle = '#0c1a12'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#7dffa8'; c.textAlign = 'center'; c.font = 'bold 26px monospace'; c.fillText('FIT-101', 128, 54); c.font = 'bold 60px monospace'; c.fillText(s1, 128, 138); c.font = '26px monospace'; c.fillText('m³/h', 128, 180); c.fillStyle = '#1e5c38'; c.fillRect(38, 204, 180, 14); c.fillStyle = '#7dffa8'; c.fillRect(38, 204, 180 * Math.min(1, R.q / 8), 14); telaFit.needsUpdate = true; marcar(); }
    const s2 = R.chave + R.mA.toFixed(2) + (R.circuito.el);
    if (s2 !== txtCal) { txtCal = s2; const c = telaCal.userData.g; c.fillStyle = '#b9c7a6'; c.fillRect(0, 0, 312, 208); c.fillStyle = '#14200f'; c.textAlign = 'left'; c.font = 'bold 22px monospace'; c.fillText(R.chave === 'LOCAL' ? 'FONTE mA' : 'MEDE mA (CLP)', 14, 32); c.textAlign = 'right'; c.font = 'bold 76px monospace'; c.fillText(R.iLoop.toFixed(2), 300, 118); c.font = 'bold 26px monospace'; c.fillText('mA', 300, 152); c.textAlign = 'left'; c.fillText(((R.iLoop - 4) / 16 * 100).toFixed(1) + ' %', 14, 190); if (R.circuito.el === 'aberto') { c.textAlign = 'right'; c.fillText('ABERTO', 300, 190); } telaCal.needsUpdate = true; marcar(); }
  }
  let txtIhm = '';
  function desenharIhm() {                                             // IHM do painel QC-101: sinótico com os valores do processo
    const f1 = (v, d) => v.toFixed(d).replace('.', ','), rem = R.chave === 'REMOTO', al = R.avisos.length + R.vazando.length, lig = R.nBomba > 0.5;
    const s = [f1(R.q, 2), f1(R.pos, 0), f1(R.iLoop, 1), f1(R.p1, 1), f1(R.p2, 1), rem, R.clpOnline, lig, al].join(); if (s === txtIhm) return; txtIhm = s;
    const c = vivo.telaIhm.userData.g; c.fillStyle = '#dfe4e8'; c.fillRect(0, 0, 640, 460); c.fillStyle = '#12306b'; c.fillRect(0, 0, 640, 54); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = 'bold 27px Arial'; c.fillText('FIC-101 · CONTROLE DE VAZÃO', 18, 29);
    c.lineWidth = 9; c.strokeStyle = lig && R.q > 0.05 ? '#1fa354' : '#8b979f'; c.beginPath(); c.moveTo(110, 300); c.lineTo(600, 300); c.moveTo(600, 300); c.lineTo(600, 372); c.lineTo(70, 372); c.lineTo(70, 330); c.stroke();
    c.fillStyle = '#b8c2c9'; c.strokeStyle = '#44505a'; c.lineWidth = 3; c.fillRect(34, 170, 76, 160); c.fillStyle = '#4aa3ea'; c.fillRect(36, 230, 72, 98); c.strokeRect(34, 170, 76, 160); c.fillStyle = '#1b2430'; c.font = 'bold 18px Arial'; c.textAlign = 'center'; c.fillText('TQ-101', 72, 154);
    c.fillStyle = lig ? '#1fa354' : '#8b979f'; c.beginPath(); c.arc(190, 300, 30, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(178, 282); c.lineTo(214, 300); c.lineTo(178, 318); c.fill(); c.fillStyle = '#1b2430'; c.fillText('B-101', 190, 350);
    c.fillStyle = R.pos > 1 ? '#1fa354' : '#8b979f'; c.beginPath(); c.moveTo(396, 278); c.lineTo(396, 322); c.lineTo(464, 278); c.lineTo(464, 322); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(430, 300); c.lineTo(430, 256); c.stroke(); c.fillStyle = '#1b5cc0'; c.beginPath(); c.arc(430, 254, 26, Math.PI, 0); c.fill(); c.stroke(); c.fillStyle = '#1b2430'; c.fillText('FV-101', 430, 350);
    const cx = (x, y, w, t, v, u, cor) => { c.fillStyle = '#0f1a14'; c.fillRect(x, y, w, 58); c.fillStyle = cor; c.textAlign = 'right'; c.font = 'bold 34px monospace'; c.fillText(v, x + w - 54, y + 31); c.font = '17px Arial'; c.fillText(u, x + w - 6, y + 34); c.fillStyle = '#1b2430'; c.textAlign = 'left'; c.font = 'bold 17px Arial'; c.fillText(t, x, y - 12); };
    cx(150, 92, 190, 'FIT-101 VAZÃO', f1(R.q, 2), 'm³/h', '#7dffa8'); cx(366, 92, 120, 'ABERTURA', f1(R.pos, 0), '%', '#ffd76a'); cx(506, 92, 122, 'SINAL', f1(R.iLoop, 1), 'mA', '#9fd0ff');
    c.font = 'bold 17px Arial'; c.fillStyle = '#1b2430'; c.textAlign = 'center'; c.fillText('PI-101 ' + f1(R.p1, 1) + ' bar', 306, 274); c.fillText('PI-102 ' + f1(R.p2, 1) + ' bar', 540, 274);
    c.fillStyle = rem ? '#1b5cc0' : '#5b6873'; c.fillRect(0, 404, 320, 56); c.fillStyle = al ? '#c4211b' : '#1fa354'; c.fillRect(320, 404, 320, 56); c.fillStyle = '#fff'; c.font = 'bold 22px Arial'; c.fillText(rem ? (R.clpOnline ? 'REMOTO · CLP' : 'REMOTO · CLP FORA') : 'LOCAL', 160, 433); c.fillText(al ? 'VERIFICAR BANCADA' : 'NORMAL', 480, 433);
    vivo.telaIhm.needsUpdate = true; marcar();
  }
  // espelho do óculos: a câmera desta tela persegue a cabeça de quem está em realidade virtual (posição em metros)
  let esp = null, espVolta = null, cont = 0;
  function espelho(p) {
    if (p && !esp) espVolta = { pos: cam.position.clone(), alvo: ctl.target.clone(), fov: cam.fov, corte: op.corte };
    if (!p) { if (esp && espVolta) { cam.position.copy(espVolta.pos); ctl.target.copy(espVolta.alvo); cam.fov = espVolta.fov; cam.updateProjectionMatrix(); if (op.corte !== espVolta.corte) definir({ corte: espVolta.corte }); } esp = null; ctl.enabled = !vr; marcar(); return; }
    const novo = !esp; esp = { p: new THREE.Vector3().fromArray(p.p).multiplyScalar(1000), q: new THREE.Quaternion().fromArray(p.q).normalize(), fov: Math.min(80, p.fov || 70) };
    ctl.enabled = false; if (novo) { cam.position.copy(esp.p); cam.quaternion.copy(esp.q); }
    if (typeof p.ponto === 'string') { const c = /corte aberto/.test(p.ponto); if (c !== op.corte) definir({ corte: c }); }   // a turma vê o mesmo corte que a pessoa abriu no óculos
  }
  // ---------- laço ----------
  let medicao = null, medAberto = false, jbA = 0;
  let tAnt = performance.now(), fps = 60, tBaixo = 0, avisouFps = false, tTela = 0;
  function quadro(agora) { requestAnimationFrame(quadro); if (pausado) return; passoQuadro(agora); }
  function passoQuadro(agora, dtFixo) {
    const dt = dtFixo || Math.min(0.1, (agora - tAnt) / 1000); tAnt = agora; fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
    let mudou = false; const k = Math.min(1, dt * 14);
    for (const c of ['x', 'pAtu', 'pSup', 'p1', 'p2', 'q', 'n']) { const d = alvo[c] - at[c]; if (Math.abs(d) > 1e-4) { at[c] += d * k; mudou = true; } }
    if (R) {
      const tt = R.tampa ? 1 : 0, dr = (R.redeAberta ? 1 : 0); if (Math.abs(tt - at.tampa) > 0.002) { at.tampa += (tt - at.tampa) * Math.min(1, dt * 7); mudou = true; }
      if (Math.abs(dr - at.rede) > 0.002) { at.rede += (dr - at.rede) * Math.min(1, dt * 9); mudou = true; }
      ref.tampa.position.set(0, at.tampa * 118, at.tampa * 46); ref.tampa.rotation.x = -at.tampa * 0.5;
      alav.rotation.z = (1 - at.rede) * Math.PI / 2;
      ref.mOut.userData.ponteiro(at.pAtu); ref.mSup.userData.ponteiro(at.pSup); pis[0].userData.ponteiro(at.p1); pis[1].userData.ponteiro(at.p2);
      ref.rZero.rotation.y = R.zero * 0.6; ref.rSpan.rotation.y = (R.span - 1) * 40; ref.trava.rotation.y = R.trava ? 0 : 0.9; ref.am.rotation.y = R.am === 'M' ? Math.PI / 2 : 0;
      ref.knob.rotation.y = -R.regAjuste * 2.2; ref.palheta.rotation.z = Math.max(-0.05, Math.min(0.05, -R.abertura * 0.05));
      sel.rotation.z = R.chave === 'REMOTO' ? -0.6 : 0.6; lamp.material.emissiveIntensity = R.nBomba > 0.5 ? 2.2 : 0;
      const cor = ref.arMat.color, f = Math.min(1, at.pAtu / 1.4); cor.setRGB(0.15 + 0.85 * f, 0.55 + 0.25 * Math.sin(f * Math.PI), 1 - f); ref.arMat.emissive.copy(cor).multiplyScalar(0.25);
      if (at.n > 0.02) { at.giro += dt * at.n * 26; acopl.rotation.z = at.giro; if (motor) motor.girar(at.giro); mudou = true; }
if (at.q > 0.02) { vivo.roda.rotation.z -= dt * (1.5 + at.q * 2.6); mudou = true; }
      vivo.verde.emissiveIntensity = R.nBomba > 0.5 ? 2.4 : 0; vivo.azul.emissiveIntensity = R.chave === 'REMOTO' && R.clpOnline ? 2.4 : 0; vivo.vermelha.emissiveIntensity = R.avisos.length || R.vazando.length ? 2.2 : 0;
      if (op.corte && at.q > 0.02) { fase = (fase + dt * at.q * 0.09) % 1; mudou = true; }
      if (op.corte) { for (let i = 0; i < NP; i++) { const p = cam1.getPoint((i / NP + fase) % 1); dm.position.set(p.x, p.y + Math.sin(i * 2.4) * 4, p.z + Math.cos(i * 1.7) * 4); dm.updateMatrix(); parts.setMatrixAt(i, dm.matrix); } parts.instanceMatrix.needsUpdate = true; parts.visible = at.q > 0.02; }
      if (agora - tTela > 200 || dtFixo) { tTela = agora; desenharTelas(); desenharIhm(); }
    }
    if (mudou) { aplicarMovel(); sujo = true; }
    { const al = medAberto ? 1 : 0; if (Math.abs(al - jbA) > 0.001) { jbA += (al - jbA) * Math.min(1, dt * 6); const s = jbA; ref.dentroJb.visible = jbA > 0.03; ref.capaJb.position.set(-62 * s, -44 * s, 34 * Math.sin(Math.PI * s) + 4 * s); ref.capaJb.rotation.set(0, -0.35 * s, 0.6 * s); sujo = true; } }
    if (medicao && medicao.passo(dt)) sujo = true;
    if (vr) { vr.quadro(dt, agora); return; }                              // realidade virtual: quem desenha é o vr.js
    if (esp) { const kk = Math.min(1, 14 * dt); cam.position.lerp(esp.p, kk); cam.quaternion.slerp(esp.q, kk); if (Math.abs(cam.fov - esp.fov) > 0.5) { cam.fov = esp.fov; cam.updateProjectionMatrix(); } sujo = true; }
    else if (ctl.update()) sujo = true;
    if (sujo) { renderer.render(scene, cam); sujo = false; posicionarEtiquetas(); }
    if (op.qualidade === 'auto' && !avisouFps && !dtFixo) { if (fps < 22 && mudou) tBaixo += dt; else tBaixo = 0; if (tBaixo > 4) { avisouFps = true; renderer.shadowMap.enabled = false; sol.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); aoClicar({ tipo: 'aviso', msg: 'Imagem automática: desliguei as sombras para ficar mais leve neste computador.' }); } }
  }
  const v3 = new THREE.Vector3();
  function posicionarEtiquetas() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const e of etiquetas) {
      const dist = cam.position.distanceTo(ctl.target), longe = dist > 1150, bemLonge = dist > 2300;
      const mostra = op.etiquetas && !(medAberto && ['Caixa de ligação (+/−)', 'Posicionador', 'Manômetro de suprimento'].includes(e.nome)) && (e.cls !== 'l' || bemLonge) && (e.cls !== 'corte' || op.corte || op.explodir > 0.3) && (e.cls !== 'tampa' || (R && R.tampa && !longe)) && !(longe && (PERTO.includes(e.nome) || e.cls === 'n' && bemLonge)) && !(bemLonge && (MEDIO.includes(e.nome) || e.cls === 'p'));
      if (!mostra) { e.el.style.display = 'none'; continue; }
      e.obj.getWorldPosition(v3); v3.add(e.d).project(cam);
      if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) { e.el.style.display = 'none'; continue; }
      e.el.style.display = ''; e.el.style.transform = `translate(-50%,-50%) translate(${((v3.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.y) / 2 * h).toFixed(1)}px)`;
    }
    const vz = R ? R.vazando.join(' ') : '';
    for (const a of avisoAr) {
      const on = (a.id === 'FR_OUT' && vz.includes('filtro')) || (a.id === 'OUT1' && vz.includes('conexão OUT1')) || (a.id === 'respiro' && vz.includes('respiro')) || (a.id === 'escape' && vz.includes('escape'));
      if (!on) { a.el.style.display = 'none'; continue; }
      v3.set(a.p[0], a.p[1], a.p[2]).project(cam); a.el.style.display = ''; a.el.style.transform = `translate(-50%,-50%) translate(${((v3.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.y) / 2 * h).toFixed(1)}px)`;
    }
  }
  // ---------- multímetro no posicionador: caixa de ligação aberta, bornes + e − à vista, aparelho na mesa do calibrador ----------
  function montarMedicao(botao, host) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), W = (q) => ref.jb.localToWorld(V(...q)), alca = new THREE.CatmullRomCurve3(ref.alcaJb.map((q) => V(...q))), num = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
    medicao = criarMedicao({ titulo: 'Multímetro no posicionador', host, css: 'position:fixed;left:auto;right:14px;bottom:14px;z-index:40', canvas, raiz: scene, escala: 1000, camera: () => cam, botao, chao: () => 900.5, mudar: marcar,
      medidor: () => ({ p: V(-188, 984, 262), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.36, 0.1, 0, 'YXZ')) }),
      bornes: () => [['+', '+', '+ do sinal 4–20 mA', -9], ['-', '−', '− do sinal 4–20 mA', 9]].map(([id, curto, nome, x]) => ({ id, curto, nome, p: W([x, 5.5, 37.6]), n: V(0, 0, 1), etq: V(0, 1, 0) })), inclina: 0,
      fio: () => ({ p: W(alca.getPoint(0.55).toArray()), y: alca.getTangent(0.55), z: V(-0.75, 0.1, 0.65) }), funcoes: [['V', 'Tensão'], ['mA', 'Corrente']], padrao: { V: ['+', '-'] },
      abrir(on) { medAberto = on; marcar(); }, olhar(on) { vista(on ? 'medir' : 'posicionador'); },
      ler(f, a, b) { if (!R) return {}; const i = R.iLoop || 0, ru = i > 0.05 ? Math.random() - 0.5 : 0; if (f === 'mA') return { txt: num(Math.max(0, i + ru * 0.006)), un: 'mA', max: 24, nota: `Alicate de miliampère no fio +. ${i.toFixed(2).replace('.', ',')} mA pedem ${Math.max(0, Math.min(100, (i - 4) / 0.16)).toFixed(0)} % de abertura.`, aviso: i < 0.1 ? 'Sem corrente: fio do sinal solto ou calibrador em zero.' : '' };
        const v = a === b ? 0 : (a === '+' ? 1 : -1) * (R.vBornes || 0); return { txt: num(v + (v ? ru * 0.004 : 0)), un: 'V', max: 6, nota: 'Impedância do posicionador: 250 Ω. Por isso 4 a 20 mA viram 1 a 5 V nestes bornes.', aviso: a === b ? 'As duas pontas estão no mesmo borne.' : i < 0.1 ? 'Sem corrente não há tensão: confira o fio do sinal.' : '' }; } });
    return medicao;
  }
  // ---------- câmera ----------
  let anim = null;
  function vista(nome, jaVai) {
    const v = VISTAS[nome]; if (!v || esp) return;
    const p1 = new THREE.Vector3(...v[0]), t1 = new THREE.Vector3(...v[1]);
    if (canvas.clientWidth < canvas.clientHeight) p1.sub(t1).multiplyScalar(1.55).add(t1);     // tela em pé: afasta
    if (jaVai) { cam.position.copy(p1); ctl.target.copy(t1); ctl.update(); marcar(); return; }
    const p0 = cam.position.clone(), t0 = ctl.target.clone(), ini = performance.now();
    cancelAnimationFrame(anim);
    (function vai() { const u = Math.min(1, (performance.now() - ini) / 650), s = u * u * (3 - 2 * u); cam.position.lerpVectors(p0, p1, s); ctl.target.lerpVectors(t0, t1, s); marcar(); if (u < 1) anim = requestAnimationFrame(vai); })();
  }
  function tamanho() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); marcar(); }
  window.addEventListener('resize', tamanho);
  // ---------- clique nas peças ----------
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let baixo = null;
  const alvoDe = (ev) => {
    const r = canvas.getBoundingClientRect(); pt.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pt, cam);
    const hit = ray.intersectObjects(clicaveis, true)[0]; if (!hit) return null;
    let o = hit.object; while (o && !o.userData.clique) o = o.parent;
    if (!o) return null;
    if (R && !R.tampa && ['zero', 'span', 'trava', 'am'].includes(o.userData.clique.tipo)) return ref.tampa.userData.clique ? { ...ref.tampa.userData.clique } : null;
    return o.userData.clique;
  };
  if (!vr) {
  canvas.addEventListener('pointerdown', (ev) => { baixo = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerup', (ev) => { if (!baixo || Math.hypot(ev.clientX - baixo[0], ev.clientY - baixo[1]) > 6) return; const d = alvoDe(ev); if (d) aoClicar(d, ev.clientX, ev.clientY); else aoClicar({ tipo: 'nada' }); });
  canvas.addEventListener('pointermove', (ev) => { if (ev.buttons) return; const d = alvoDe(ev); canvas.style.cursor = d ? 'pointer' : 'grab'; canvas.title = d ? d.dica : ''; });
  }

  tamanho(); vista('geral', true); definir({}); requestAnimationFrame(quadro);
  // ---------- o que a página do óculos e o espelho usam (posições em metros da cena) ----------
  const extra = {
    pronto: () => carregou, parar: (v) => { pausado = v; }, espelho, limites: fab.limites, canvas,
    opcao(nome, v) { if (nome in op) definir({ [nome]: v }); },
    avancar(n, ms) { for (let i = 0; i < (n || 1); i++) { cont += ms || 16; sujo = true; passoQuadro(performance.now(), (ms || 16) / 1000); } },
    camPose: () => ({ p: cam.position.toArray().map((x) => x / 1000), q: cam.quaternion.toArray(), fov: cam.fov }),
    tres: { THREE, cena: raiz, renderer, mundo: scene, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]) },
  };
  return { ...extra, montarMedicao, medicao: () => medicao, atualizar, definir, vista, tamanho, op, marcar, pausar: (v) => { pausado = v; }, fps: () => fps,
    desenhar: () => { for (const c of ['x', 'pAtu', 'pSup', 'p1', 'p2', 'q', 'n']) at[c] = alvo[c]; if (R) { at.tampa = R.tampa ? 1 : 0; at.rede = R.redeAberta ? 1 : 0; } cancelAnimationFrame(anim); tTela = 0; sujo = true; passoQuadro(performance.now()); aplicarMovel(); sujo = true; passoQuadro(performance.now()); } };
}
