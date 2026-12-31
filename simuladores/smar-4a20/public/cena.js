/**
 * CENA 3D — skid de aquecimento TQ-101 com os instrumentos Smar (LD301, TT301, FY301).
 * Este arquivo só DESENHA: recebe o estado do servidor em atualizar(estado) e anima.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criarMotor, centroDaPeca } from './motor.js';

import { I, V, EIXO_Y, BASE, mat, M, RAIO_X, cil, caixa, esfera, entre, tubo, flange } from './pecas.js';
import { criarSmar3D } from './smar3d.js';
import { criarKit } from './clpv/kit.js';
import { criarMultimetro3D, pontaDeProva, pinoBanana } from './clpv/multimetro.js';
import { ambiente, plataforma, detalhesTanque, estacoes, eletrica, bombaCentrifuga, painelEletrico, fundir, fechamento } from './industria.js';

/** partículas que correm por uma tubulação para mostrar a vazão */
/** O caminho das partículas acompanha as curvas de raio longo do tubo (sem isto elas saíam pela quina). */
function curvado(pts, k = 0.15) { const o = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], d = Math.min(k, p.distanceTo(pts[i - 1]) * 0.48, p.distanceTo(pts[i + 1]) * 0.48), a = p.clone().lerp(pts[i - 1], d / p.distanceTo(pts[i - 1])), b = p.clone().lerp(pts[i + 1], d / p.distanceTo(pts[i + 1])); for (let j = 0; j <= 6; j++) { const t = j / 6; o.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(b, t * t)); } } o.push(pts[pts.length - 1]); return o; }
class Fluxo {
  constructor(pts, cor, n, grupo, raio = 0.022) {
    pts = curvado(pts);
    this.pts = pts; this.seg = []; this.total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); this.seg.push(l); this.total += l; }
    const m = new THREE.MeshBasicMaterial({ color: cor });
    this.p = Array.from({ length: n }, (_, i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(raio, 8, 6), m); grupo.add(s); return { s, d: i / n * this.total }; });
  }
  atualizar(dt, vel) {
    for (const p of this.p) {
      p.s.visible = vel > 0.02;
      if (!p.s.visible) continue;
      p.d = (p.d + vel * dt) % this.total;
      let d = p.d, i = 0;
      while (i < this.seg.length - 1 && d > this.seg[i]) d -= this.seg[i++];
      p.s.position.lerpVectors(this.pts[i], this.pts[i + 1], d / this.seg[i]);
    }
  }
}

const texSrgb = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ------------------------------------------------------------ instrumentos Smar (smar3d.js), na escala real
export const S3 = criarSmar3D(THREE, I, { pintura: M.azulSmar, celula: M.celula, placaCi: M.placaCi, ouro: M.ouro, oleo: M.oleo, inox: M.inox, preto: M.preto, vermelho: M.vermelho, azul: M.azulAr, fundir, raioX: RAIO_X,
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false }) });
const { ld301, tt301, fy301 } = S3;

const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', O: 'abcdef', F: 'aefg', L: 'def', ' ': '' };
function digito7(c, x, y, w, h, ch, ponto) {
  const t = w * 0.2, m = y + h / 2, on = SEG7[ch] ?? '';
  const seg = { a: [x + t, y, w - 2 * t, t], d: [x + t, y + h - t, w - 2 * t, t], g: [x + t, m - t / 2, w - 2 * t, t],
    f: [x, y + t * 0.6, t, h / 2 - t], b: [x + w - t, y + t * 0.6, t, h / 2 - t], e: [x, m + t * 0.4, t, h / 2 - t], c: [x + w - t, m + t * 0.4, t, h / 2 - t] };
  for (const [k, r] of Object.entries(seg)) { c.fillStyle = on.includes(k) ? '#12160f' : '#9aa38b'; c.fillRect(...r); }
  if (ponto) { c.fillStyle = '#151b13'; c.fillRect(x + w + 2, y + h - t, t, t); }
}
function desenharLcd(lcdObj, lcd) {
  const chave = JSON.stringify(lcd);
  if (chave === lcdObj.ultimo) return;
  lcdObj.ultimo = chave;
  const c = lcdObj.cv.getContext('2d'), L = lcdObj.cv.width;
  c.fillStyle = '#101316'; c.fillRect(0, 0, L, L);
  c.fillStyle = lcd.apagado ? '#4c524b' : '#a3ac94'; c.beginPath(); c.arc(L / 2, L / 2, L / 2, 0, 7); c.fill();
  if (!lcd.apagado) {
    const cel = [];
    for (const ch of String(lcd.num || '')) { if (ch === '.' && cel.length) cel[cel.length - 1].p = true; else cel.push({ ch }); }
    while (cel.length < 5) cel.unshift({ ch: ' ' });
    cel.slice(-5).forEach((d, k) => digito7(c, L * 0.155 + k * L * 0.142, L * 0.3, L * 0.1, L * 0.24, d.ch, d.p));
    c.fillStyle = '#151b13'; c.textAlign = 'center'; c.font = `bold ${Math.round(L * 0.11)}px monospace`; c.fillText(lcd.alfa || '', L / 2, L * 0.71);
    c.font = `bold ${Math.round(L * 0.05)}px sans-serif`; c.textAlign = 'left';
    c.fillText(lcd.fix ? 'Fix' : lcd.man ? 'MAN' : lcd.menu ? 'LOC' : '', L * 0.24, L * 0.235);
    c.textAlign = 'right'; c.fillText(lcd.seta === 'cima' ? '▲' : lcd.seta === 'baixo' ? '▼' : '', L * 0.76, L * 0.235);
  }
  lcdObj.tex.needsUpdate = true;
}

/** Tela da IHM do painel: mostra o que um CLP bem programado veria (escala de 4–20 mA e falha NE43). */
function desenharIhm(ihm, e) {
  const pct = m => Math.min(Math.max((m - 4) / 16 * 100, 0), 100), falha = m => m <= 3.65 || m >= 20.95;
  const L = [['NÍVEL', 'LIT-101', pct(e.aiMa[0]).toFixed(0) + ' %', falha(e.aiMa[0])], ['VAZÃO', 'FIT-102', (pct(e.aiMa[1]) * 0.2).toFixed(1) + ' m³/h', falha(e.aiMa[1])],
    ['TEMP.', 'TIT-103', pct(e.aiMa[2]).toFixed(1) + ' °C', falha(e.aiMa[2])], ['ÁGUA', 'LV-104', pct(e.aoMa[0]).toFixed(0) + ' %', false], ['VAPOR', 'TV-105', pct(e.aoMa[1]).toFixed(0) + ' %', false]];
  const chave = JSON.stringify([L, e.do]);
  if (chave === ihm.ultimo) return;
  ihm.ultimo = chave;
  const c = ihm.cv.getContext('2d');
  c.fillStyle = '#0b1420'; c.fillRect(0, 0, 400, 240);
  c.fillStyle = e.do.LAMP_ALARME ? '#b91c1c' : '#1f6feb'; c.fillRect(0, 0, 400, 30);
  c.fillStyle = '#fff'; c.font = 'bold 16px sans-serif'; c.textAlign = 'left'; c.fillText('TQ-101 · AQUECIMENTO', 10, 21);
  c.textAlign = 'right'; c.fillText(e.do.LAMP_ALARME ? 'ALARME' : e.do.LAMP_OPERACAO ? 'EM OPERAÇÃO' : 'PARADO', 390, 21);
  const n = pct(e.aiMa[0]) / 100;                                    // tanque com o nível
  c.strokeStyle = '#9fb0c0'; c.lineWidth = 3; c.strokeRect(22, 50, 84, 150);
  c.fillStyle = '#2f9bff'; c.fillRect(24, 198 - 146 * n, 80, 146 * n);
  c.fillStyle = '#fff'; c.font = 'bold 18px monospace'; c.textAlign = 'center'; c.fillText(L[0][2], 64, 130);
  c.font = '13px sans-serif'; c.fillStyle = '#9fb0c0'; c.fillText('TQ-101', 64, 218);
  L.forEach(([nome, tag, valor, f], k) => {
    const y = 62 + k * 28;
    c.textAlign = 'left'; c.font = '14px sans-serif'; c.fillStyle = '#9fb0c0'; c.fillText(nome, 128, y); c.fillText(tag, 196, y);
    c.textAlign = 'right'; c.font = 'bold 17px monospace'; c.fillStyle = f ? '#ff6b6b' : '#e6ebf0'; c.fillText(f ? 'FALHA' : valor, 390, y);
  });
  [['B-101', e.do.BOMBA_B101, 128], ['M-101', e.do.AGITADOR_M101, 262]].forEach(([nome, lig, x]) => {
    c.fillStyle = lig ? '#22c55e' : '#3a434d'; c.beginPath(); c.arc(x + 8, 214, 8, 0, 7); c.fill();
    c.fillStyle = '#e6ebf0'; c.font = '14px sans-serif'; c.textAlign = 'left'; c.fillText(`${nome} ${lig ? 'ligado' : 'parado'}`, x + 22, 219);
  });
  ihm.tex.needsUpdate = true;
}

/** Válvula de controle globo com atuador pneumático de diafragma; a tubulação passa em X. */
function valvulaControle(tagPos, corAtuador) {
  const g = new THREE.Group();
  const mAtu = mat(corAtuador, 0.15, 0.42); RAIO_X.push(mAtu); const linha = corAtuador === 0xc0392b ? M.inox : M.tuboAgua;
  const vv = I.valvulaControle(80, { matCorpo: M.corpoValv, matAtuador: mAtu, flange: linha, rTubo: linha === M.inox ? undefined : 0.05, castelo: 0.215, jugo: 0.33, rAtuador: 0.178, curso: 0.05, posicionador: false }); I.fundir(vv.g, [vv.haste]); I.fundir(vv.haste); g.add(vv.g);
  // por dentro (Raio-X): sede e obturador que sobe com a haste
  const sede = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 10, 28), M.ouro); sede.rotation.x = Math.PI / 2; sede.position.y = -0.03; g.add(sede);
  const obturador = cil(0.055, 0.05, M.inox, 24); g.add(obturador);
  const hasteInt = cil(0.013, 0.3, M.inox, 12); g.add(hasteInt);
  const membrana = cil(0.21, 0.008, M.preto, 32); membrana.position.y = vv.h - 0.135; g.add(membrana);                // diafragma do atuador
  // FY301 na frente do jugo: o nariz do sensor Hall fica na altura do ímã linear, que sobe e desce com a haste
  const zN = 0.14, yN = 0.325, pos = fy301(tagPos, Math.PI / 2, -1), yB = yN - 0.009, zn = S3.zincado; pos.position.set(0, yN + 0.2095, zN); g.add(pos); pos.userData.ladoCam = -1;     // carcaça girada: visor de lado, borneira livre
  { const f = new THREE.Group(), c = (w, h, d, x, y, z) => { const o = caixa(w, h, d, zn); o.position.set(x, y, z); f.add(o); }; c(0.2, 0.074, 0.004, 0, yB + 0.0775, zN - 0.0305);
    for (const sx of [-1, 1]) { c(0.004, 0.074, 0.115, sx * 0.1, yB + 0.0775, zN - 0.086); c(0.024, 0.05, 0.004, sx * 0.09, yB + 0.0775, -0.0025 + 0.0); for (const y of [0.05, 0.105]) { const q = cil(0.005, 0.004, zn, 6); q.rotation.x = Math.PI / 2; q.position.set(sx * 0.012, yB + y, zN - 0.0345); f.add(q); } }      // suporte em U preso às colunas do jugo
    fundir(f); g.add(f); }
  const ima = new THREE.Group(); { const c = (w, h, d, m, x, y, z) => { const o = caixa(w, h, d, m); o.position.set(x, y, z); ima.add(o); }, mp = mat(0x1d2433, 0, 0.45);          // ímã linear de 64,5 × 67 × 33 mm com a canaleta de 18 mm
    c(0.0645, 0.067, 0.0105, mp, 0, 0, zN - 0.0635); c(0.0232, 0.067, 0.0225, mp, -0.02065, 0, zN - 0.047); c(0.0232, 0.067, 0.0225, mp, 0.02065, 0, zN - 0.047);
    c(0.03, 0.165, 0.004, zn, 0, 0.058, zN - 0.071); c(0.03, 0.004, zN - 0.086, zn, 0, 0.1385, (zN - 0.071 + 0.015) / 2); fundir(ima); g.add(ima); }                                                          // braço preso ao acoplamento da haste
  const sai = pos.position.clone().add(pos.userData.saida), yT = vv.h - 0.186;
  tubo([sai, V(-0.135, sai.y, sai.z), V(-0.135, sai.y, 0), V(-0.135, yT, 0)], 0.004, M.cobre, g, { raio: 0.022 });                  // saída 1 do posicionador → câmara de baixo do atuador (ar para abrir)
  const niple = cil(0.009, 0.026, M.ouro, 6); niple.position.set(-0.135, yT + 0.004, 0); g.add(niple);
  g.userData.mover = p => { vv.curso(p); ima.position.y = yN - 0.025 + 0.05 * p; obturador.position.y = -0.02 + 0.05 * p; hasteInt.position.y = 0.13 + 0.05 * p; };
  g.userData.mover(0);
  g.userData.posicionador = pos;
  return g;
}

// ============================================================ CENA
export class Cena {
  /**
   * vr (opcional) = a página do celular chamando: { leve, pixelRatio, quadro(dt, t) }. A cena é a MESMA da tela do PC;
   * no óculos só muda quem desenha o quadro (um olho de cada vez, em vr.js) e somem o mouse e os rótulos HTML.
   */
  constructor(el, aoSelecionar, aoAcao, vr = null) {
    this.el = el; this.aoSelecionar = aoSelecionar || (() => {}); this.aoAcao = aoAcao || (() => {}); this.vr = vr; this.esp = null; this.espVolta = null; this.carregou = false;
    this.angB = 0; this.angAg = 0; this.explosao = 0; this.girarBancada = true; this.rotPecas = [];
    this.inst = {}; this.rotulos = {}; this.fluxos = {}; this.anim = { ag: 0, bomba: 0, vapor: [] };
    this.estado = null; this.parado = false;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr });
    r.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = !(vr && vr.leve); r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.88;
    el.appendChild(r.domElement);
    this.r2d = new CSS2DRenderer(); this.r2d.domElement.className = 'camada-rotulos'; el.appendChild(this.r2d.domElement);
    if (vr) this.r2d.domElement.style.display = 'none';     // HTML não aparece em dois olhos: no óculos as etiquetas são sprites

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x23292f); s.fog = new THREE.Fog(0x23292f, 22, 48);
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.75;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.03, 80);
    this.ctrl = new OrbitControls(this.camera, r.domElement);
    this.ctrl.enabled = !vr; this.ctrl.enableDamping = true; this.ctrl.maxPolarAngle = Math.PI * 0.495; this.ctrl.minDistance = 0.12; this.ctrl.maxDistance = 20;
    const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(5, 9, 7); sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 7, bottom: -3, near: 1, far: 26 }); sol.shadow.bias = -0.0005;
    const contra = new THREE.DirectionalLight(0xffe2b8, 0.7); contra.position.set(-7, 5, -2);           // luz de enchimento, sem sombra
    s.add(sol, contra, new THREE.HemisphereLight(0xcfe0ff, 0x3a3d42, 0.55)); this.sol = sol;
    this.imagem = vr ? 'fixa' : 'auto'; this.fps = { t: 0, n: 0, lento: 0 };

    this.montar();
    this.carregarMotores();
    this.vista('geral', true);
    this.redimensionar();
    new ResizeObserver(() => this.redimensionar()).observe(el);
    if (!vr) this.cliques();
    this.tAnt = performance.now(); this.tTotal = 0;
    r.setAnimationLoop(() => this.quadro());
  }

  // ---------------------------------------------------------- construção
  montar() {
    const s = this.scene, g = new THREE.Group(); s.add(g);

    // galpão, piso, estruturas e utilidades: tudo o que é fixo vai para um grupo que depois é fundido por material
    const fixo = new THREE.Group(); g.add(fixo);
    ambiente(fixo); plataforma(fixo);
    this.predio = fechamento(); this.scene.add(this.predio);

    // ---- TANQUE TQ-101 (costado translúcido para ver nível e serpentina)
    const tq = new THREE.Group(); g.add(tq);
    // costado em inox: opaco como na fábrica. O Raio-X deixa translúcido para ver nível, serpentina e agitador.
    const costado = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.7, 48, 1, true), M.tanque);
    costado.position.y = BASE + 1.35; costado.renderOrder = 3; costado.castShadow = true; costado.receiveShadow = true; tq.add(costado);
    for (const y of [0, 0.9, 1.8, 2.7]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.018, 10, 48), M.inox); a.rotation.x = Math.PI / 2; a.position.y = BASE + y; tq.add(a); }
    const tampo = esfera(0.5, M.inox); tampo.scale.y = 0.28; tampo.position.y = BASE + 2.7; tq.add(tampo);
    const fundo = esfera(0.5, M.inox); fundo.scale.y = 0.22; fundo.position.y = BASE; tq.add(fundo);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; const p = cil(0.035, BASE + 0.1, M.aco); p.position.set(Math.cos(a) * 0.46, (BASE + 0.1) / 2, Math.sin(a) * 0.46); tq.add(p); const sap = cil(0.07, 0.02, M.aco); sap.position.set(Math.cos(a) * 0.46, 0.09, Math.sin(a) * 0.46); tq.add(sap); }
    // água
    this.agua = new THREE.Mesh(new THREE.CylinderGeometry(0.488, 0.488, 1, 48).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.86, roughness: 0.12, metalness: 0 }));
    this.agua.position.y = BASE; this.agua.renderOrder = 1; tq.add(this.agua);
    this.visor = detalhesTanque(tq);                 // boca de visita, plaqueta, olhais, base e VISOR DE NÍVEL
    // serpentina de vapor
    const helice = new THREE.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => { const t = i / 120, a = t * Math.PI * 2 * 5; return V(Math.cos(a) * 0.36, BASE + 0.72 - t * 0.6, Math.sin(a) * 0.36); }));
    const serp = new THREE.Mesh(new THREE.TubeGeometry(helice, 300, 0.022, 10), M.cobre); tq.add(serp); this.serpentina = serp;
    // agitador
    // motor do agitador M-101: o motor de indução do desenho, montado na vertical (ponta de eixo para baixo)
    this.motorAg = new THREE.Group(); this.motorAg.position.set(0, BASE + 3.19, 0); this.motorAg.rotation.z = -Math.PI / 2; tq.add(this.motorAg);
    const supAg = caixa(0.02, 0.46, 0.26, M.escuro); supAg.position.set(-0.112, BASE + 3.2, 0); tq.add(supAg);
    const peAg = caixa(0.16, 0.02, 0.26, M.escuro); peAg.position.set(-0.04, BASE + 2.975, 0); tq.add(peAg);
    const redutor = cil(0.09, 0.14, M.escuro); redutor.position.y = BASE + 2.9; tq.add(redutor);
    this.agitador = new THREE.Group(); this.agitador.position.y = BASE; tq.add(this.agitador);
    const eixo = cil(0.018, 2.5, M.inox, 12); eixo.position.y = 1.6; this.agitador.add(eixo);
    for (let i = 0; i < 4; i++) { const pa = caixa(0.2, 0.07, 0.012, M.inox); pa.position.set(Math.cos(i * Math.PI / 2) * 0.12, 0.38, Math.sin(i * Math.PI / 2) * 0.12); pa.rotation.y = -i * Math.PI / 2; pa.rotation.x = 0.6; this.agitador.add(pa); }
    // respiro (por onde sai vapor se ferver) e ladrão
    const respiro = cil(0.04, 0.25, M.inox); respiro.position.set(0.28, BASE + 2.9, -0.1); tq.add(respiro);
    const vaporMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
    for (let i = 0; i < 10; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), vaporMat); n.visible = false; tq.add(n); this.anim.vapor.push({ n, t: i / 10 }); }
    const ladrao = [V(-0.5, BASE + 2.6, -0.1), V(-0.72, BASE + 2.6, -0.1), V(-0.72, 0.12, -0.1)]; tubo(ladrao, 0.03, M.inox, tq);
    this.fluxos.ladrao = new Fluxo(ladrao, 0x5db4ff, 8, g, 0.03);
    // chaves de nível
    for (const [nome, y] of [['LSHH-101', 2.35], ['LSLL-101', 0.25]]) {
      const c = caixa(0.1, 0.1, 0.14, M.vermelho); c.position.set(-0.4, BASE + y, -0.42); c.rotation.y = Math.PI / 4; tq.add(c);
      this.rotulos[nome] = this.rotulo(nome, V(-1.0, BASE + y + (y < 1 ? -0.3 : 0.1), -0.5), 'chave');
    }

    // ---- LINHA DE ÁGUA FRIA: FE/FIT-102 → LV-104 → topo do tanque
    const yA = 1.1, ptsAgua = [V(-4.9, yA, 0), V(-1.5, yA, 0), V(-1.5, BASE + 3.2, 0), V(-0.2, BASE + 3.2, 0), V(-0.2, BASE + 2.72, 0)];
    tubo(ptsAgua, 0.05, M.tuboAgua, fixo);
    this.fluxos.agua = new Fluxo(ptsAgua, 0x6cc4ff, 26, g);
    // placa de orifício entre flanges + tomadas de impulso até o FIT-102
    flange(V(-3.7, yA, 0), V(1, 0, 0), 0.115, M.tuboAgua, g, 0.05);
    { const pd = cil(0.084, 0.0045, M.inox, 48); pd.rotation.z = Math.PI / 2; pd.position.set(-3.7, yA, 0); g.add(pd); const pl = caixa(0.0045, 0.12, 0.032, M.inox); pl.position.set(-3.7, yA - 0.15, 0); g.add(pl); }          // placa de orifício com a orelha de identificação
    for (const dx of [-0.09, 0.09]) { tubo([V(-3.7 + dx, yA + 0.04, 0), V(-3.7 + dx, yA + 0.48, 0), V(-3.7 + dx * 0.3, yA + 0.53, 0), V(-3.7 + dx * 0.3, yA + 0.615, 0)], 0.0068, M.inox, g, { raio: 0.03 }); const vb = I.torno([[0, 0], [0.016, 0], [0.016, 0.02], [0.021, 0.022], [0.021, 0.05], [0.016, 0.052], [0.016, 0.075], [0, 0.075]], M.inox, 6); vb.position.set(-3.7 + dx, yA + 0.09, 0); g.add(vb, entre(V(-3.7 + dx, yA + 0.126, 0), V(-3.7 + dx, yA + 0.126, 0.05), 0.005, M.inox)); const vt = cil(0.0045, 0.05, M.inox, 10); vt.rotation.z = Math.PI / 2; vt.position.set(-3.7 + dx, yA + 0.126, 0.05); g.add(vt); }
    const fit = this.inst['FIT-102'] = ld301('FIT-102', 'dp'); fit.position.set(-3.7, yA + 0.765, 0.0532); g.add(fit);
    this.rotulos['FIT-102'] = this.rotulo('FIT-102', V(-3.7, yA + 1.1, 0));
    // montagem como no campo: pedestal de 2" com suporte em L e grampo U
    const yS = yA + 0.665, xP = -3.88;
    fixo.add(entre(V(xP, 0, -0.051), V(xP, yA + 0.8, -0.051), 0.0302, M.eletro)); { const t = cil(0.0312, 0.006, M.preto, 24); t.position.set(xP, yA + 0.803, -0.051); fixo.add(t); }
    const sapata = caixa(0.2, 0.012, 0.2, M.escuro); sapata.position.set(xP, 0.016, -0.051); fixo.add(sapata);
    const sl = caixa(0.27, 0.075, 0.004, S3.zincado); sl.position.set(-3.785, yS, -0.0185); fixo.add(sl);                       // chapa que prende o manifold ao pedestal
    for (const dy of [-0.018, 0.018]) { const gu = new THREE.Mesh(new THREE.TorusGeometry(0.0335, 0.0038, 8, 24, Math.PI), S3.zincado); gu.rotation.x = -Math.PI / 2; gu.position.set(xP, yS + dy, -0.051); fixo.add(gu);          // grampos U de 2"
      for (const sx of [-1, 1]) { fixo.add(entre(V(xP + sx * 0.0335, yS + dy, -0.051), V(xP + sx * 0.0335, yS + dy, -0.01), 0.0038, S3.zincado)); const p = cil(0.0075, 0.006, S3.zincado, 6); p.rotation.x = Math.PI / 2; p.position.set(xP + sx * 0.0335, yS + dy, -0.0135); fixo.add(p); } }
    // válvula de água
    const lv = this.lv = valvulaControle('FY-104', 0x2e8b57); lv.position.set(-2.6, yA, 0); g.add(lv);
    this.inst['FY-104'] = lv.userData.posicionador;
    this.rotulos['FY-104'] = this.rotulo('FY-104', V(-2.6, yA + 1.12, 0));
    // jato de água caindo no tanque
    this.jato = cil(1, 1, new THREE.MeshBasicMaterial({ color: 0x7cc8ff, transparent: true, opacity: 0.7 }), 10); this.jato.castShadow = false; g.add(this.jato);

    // ---- LINHA DE VAPOR: TV-105 → serpentina → purgador → condensado
    const yV = 2.3, ptsVapor = [V(4.6, yV, 0), V(1.25, yV, 0), V(1.25, BASE + 0.72, 0), V(0.36, BASE + 0.72, 0)];
    for (const [a, b] of [[4.6, 3.53], [3.17, 2.9], [2.5, 2.23]]) { const t = entre(V(a, yV, 0), V(b, yV, 0), 0.07, M.aluminio); fixo.add(t); } tubo([V(1.87, yV, 0), V(1.25, yV, 0), V(1.25, BASE + 0.72, 0), V(0.52, BASE + 0.72, 0)], 0.07, M.aluminio, fixo, { raio: 0.16 }); fixo.add(entre(V(1.87, yV, 0), V(4.6, yV, 0), 0.0445, M.inox), entre(V(0.36, BASE + 0.72, 0), V(0.52, BASE + 0.72, 0), 0.03, M.inox));                // linha de vapor com isolamento térmico
    this.fluxos.vapor = new Fluxo(ptsVapor, 0xffffff, 22, g, 0.02);
    const ptsCond = [V(0.36, BASE + 0.12, 0.02), V(1.7, BASE + 0.12, 0.02), V(1.7, 0.22, 0.02), V(4.6, 0.22, 0.02)];
    tubo(ptsCond, 0.028, M.condensado, fixo);
    const purgador = cil(0.08, 0.16, M.escuro); purgador.position.set(1.7, 0.5, 0.02); g.add(purgador);
    this.fluxos.cond = new Fluxo(ptsCond, 0x9fb6c9, 12, g, 0.016);
    const tv = this.tv = valvulaControle('FY-105', 0xc0392b); tv.position.set(2.7, yV, 0); g.add(tv);
    this.inst['FY-105'] = tv.userData.posicionador;
    this.rotulos['FY-105'] = this.rotulo('FY-105', V(2.7, yV + 1.12, 0));

    // ---- LIT-101: LD301 flangeado no fundo do costado (mede a coluna d'água)
    const lit = this.inst['LIT-101'] = ld301('LIT-101', 'nivel', Math.PI / 2, -1); lit.position.set(0, BASE + 0.17, 0.5 + 0.082 + 0.17); g.add(lit);
    this.rotulos['LIT-101'] = this.rotulo('LIT-101', V(0, BASE + 0.43, 0.68));

    // ---- TIT-103: TT301 com Pt100 em poço termométrico
    const ang = 0.72, dir = V(Math.sin(ang), 0, Math.cos(ang));
    const poco = entre(dir.clone().multiplyScalar(0.2).setY(BASE + 0.95), dir.clone().multiplyScalar(0.62).setY(BASE + 0.95), 0.022, M.inox); g.add(poco);
    flange(dir.clone().multiplyScalar(0.53).setY(BASE + 0.95), dir, 0.06, M.inox, g);
    const tit = this.inst['TIT-103'] = tt301('TIT-103', -Math.PI / 2, 1); tit.position.copy(dir.clone().multiplyScalar(0.64).setY(BASE + 0.95 + 0.16)); tit.rotation.y = ang; g.add(tit);
    this.rotulos['TIT-103'] = this.rotulo('TIT-103', dir.clone().multiplyScalar(0.7).setY(BASE + 1.3));

    // ---- DESCARGA: fundo → bomba B-101 → consumo
    const ptsSuc = [V(0, BASE - 0.1, 0), V(0, 0.32, 0), V(0, 0.32, 1.5), V(0.75, 0.32, 1.5)], ptsRec = [V(1.2, 0.32, 1.5), V(1.2, 0.75, 1.5), V(4.6, 0.75, 1.5)];
    tubo([...ptsSuc.slice(0, 3), V(0.98, 0.32, 1.5)], 0.05, M.tuboAgua, fixo); tubo([V(1.2, 0.6, 1.5), V(1.2, 0.75, 1.5), V(4.6, 0.75, 1.5)], 0.045, M.tuboAgua, fixo);
    this.fluxos.saida = new Fluxo([...ptsSuc, ...ptsRec], 0x6cc4ff, 26, g);
    // bomba centrífuga B-101 com o motor de indução do desenho (escala real)
    const bomba = bombaCentrifuga(); bomba.position.set(1.2, 0.32, 1.5); g.add(bomba);
    this.motorB = bomba.userData.motor; this.acoplamento = bomba.userData.acoplamento;
    this.rotulos['B-101'] = this.rotulo('B-101', V(1.6, 0.85, 1.5), 'chave');

    // ---- painel local com sinaleiros
    const pn = painelEletrico(); pn.position.set(-4.55, 0, -1.55); g.add(pn); this.painel = pn; this.lamp = pn.userData.lamp;
    this.criarMultimetro();

    // ---- estações de válvulas, suportes, eletrocalha, eletrodutos e ar de instrumento
    estacoes(fixo); eletrica(fixo);
    fundir(fixo);                                    // menos chamadas de desenho: roda liso em PC sem placa de vídeo
  }

  /** Carrega o motor de indução (GLB) e cria as três instâncias: bomba, agitador e bancada da vista explodida. */
  async carregarMotores() {
    try {
      setTimeout(() => { this.carregou = true; }, 15000);      // se o modelo do motor não vier, a cena segue sem ele
      this.mB = await criarMotor(); this.motorB.add(this.mB.grupo);
      this.mAg = await criarMotor(); this.motorAg.add(this.mAg.grupo);
      // bancada: o mesmo motor em escala 1,5 para estudar peça por peça
      const b = this.bancada = new THREE.Group(); b.position.set(0.2, 0, 4.9); b.visible = false; this.scene.add(b);
      const tampo = caixa(4.1, 0.05, 0.75, mat(0x6b4f35, 0.05, 0.7)); tampo.position.y = 0.85; b.add(tampo);
      const fundo = caixa(9, 3.8, 0.05, mat(0x242b33, 0, 0.95)); fundo.position.set(0, 1.9, -0.6); fundo.castShadow = false; b.add(fundo);   // painel de fundo: esconde o processo atrás da bancada
      for (const [x, z] of [[-1.9, -0.3], [1.9, -0.3], [-1.9, 0.3], [1.9, 0.3]]) { const pe = caixa(0.06, 0.83, 0.06, M.escuro); pe.position.set(x, 0.415, z); b.add(pe); }
      const m = this.mBancada = await criarMotor(); m.grupo.scale.setScalar(1.5); m.grupo.position.set(-0.75, 0.875 + 0.15, 0); b.add(m.grupo);
      const vistos = new Set();
      for (const peca of m.pecas) {
        const n = peca.userData.numero; if (vistos.has(n)) continue; vistos.add(n);
        // balão numerado como no desenho; o nome fica na legenda do painel
        const d = document.createElement('div'); d.className = 'rot3d peca'; d.textContent = String(n).padStart(2, '0'); d.title = peca.userData.rotulo;
        const o = new CSS2DObject(d); o.position.copy(centroDaPeca(peca)); o.position.y += 0.012 + (n % 2) * 0.02; o.visible = false; peca.add(o);
        o.userData = { numero: n, rotulo: peca.userData.rotulo }; this.rotPecas.push(o);
      }
      // materiais das peças externas do motor (carcaça, tampas, defletora, caixa): entram no Raio-X
      const fora = new Set([1, 10, 14, 16, 20, 25]); this.matsMotor = [...new Set(m.pecas.filter(p => fora.has(p.userData.numero)).map(p => p.material))];
      if (this.emRaioX) this.raioX(true);
      this.aoCarregarMotor?.(this.rotPecas.map(o => ({ numero: o.userData.numero, rotulo: o.userData.rotulo, el: o.element })));
    } catch (e) { console.warn('O modelo 3D do motor não carregou:', e.message); }
    this.carregou = true;
  }
  explodirMotor(f) { this.explosao = Math.min(Math.max(f, 0), 1); }
  /** Pintura da carcaça dos instrumentos, conforme as opções do catálogo. */
  pintura(hex) { M.azulSmar.color.set(hex); }

  /** Raio-X: carcaças, célula, corpo das válvulas e carcaça dos motores ficam translúcidos; o interior aparece. */
  raioX(ligado) {
    this.emRaioX = !!ligado;
    for (const m of [...RAIO_X, ...(this.matsMotor || [])]) { m.transparent = !!ligado; m.opacity = ligado ? 0.2 : 1; m.depthWrite = !ligado; m.needsUpdate = true; }
  }

  /** Imagem: 'alta' (sombras, resolução cheia) · 'leve' (sem sombras) · 'auto' (começa em alta e alivia se ficar lento). */
  definirImagem(modo) {
    this.imagem = modo; this.fps.lento = 0;
    const leve = modo === 'leve';
    this.sol.castShadow = !leve; this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(leve ? 1 : Math.min(window.devicePixelRatio, 2)); this.redimensionar();
  }
  definirPlaqueta(tag, aberta) { const o = this.inst[tag]; if (o) o.userData.ajuste.aberta = !!aberta; }

  rotulo(tag, pos, classe = '') {
    const d = document.createElement('div'); d.className = `rot3d ${classe}`; d.innerHTML = `<b>${tag}</b><span></span>`;
    d.addEventListener('pointerdown', e => { e.stopPropagation(); if (this.inst[tag]) this.aoSelecionar(tag); });
    const o = new CSS2DObject(d); o.position.copy(pos); this.scene.add(o);
    return { d, valor: d.querySelector('span') };
  }

  // ---------------------------------------------------------- interação
  cliques() {
    const ray = new THREE.Raycaster(), p = new THREE.Vector2(); let ini = null;
    const dom = this.renderer.domElement;
    const mirar = e => { const r = dom.getBoundingClientRect(); p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(p, this.camera); };
    const noPainel = e => {
      mirar(e);
      const h = ray.intersectObjects(this.painel.userData.interativos, true)[0];
      for (let o = h?.object; o; o = o.parent) if (o.userData.painel) return o.userData.painel;
      return null;
    };
    // comandos do painel: funcionam como na porta de verdade — o botão de impulso vale enquanto está apertado
    dom.addEventListener('pointerdown', e => {
      ini = [e.clientX, e.clientY];
      const a = noPainel(e); if (!a) return;
      this.foiPainel = true; this.ctrl.enabled = false;
      if (a.tipo === 'emergencia') { this.preso = '-'; this.aoPainel('EMERGENCIA', !this.estado?.di.EMERGENCIA); }      // cogumelo: aperta e trava; outro clique gira e solta
      else { this.preso = a.nome; this.aoPainel(a.nome, true); }
    });
    window.addEventListener('pointerup', () => { if (!this.preso) return; if (this.preso !== '-') this.aoPainel(this.preso, false); this.preso = null; this.ctrl.enabled = true; });
    dom.addEventListener('pointermove', e => { if (!e.buttons) dom.style.cursor = noPainel(e) ? 'pointer' : ''; });
    dom.addEventListener('pointerup', e => {
      if (this.foiPainel) { this.foiPainel = false; return; }
      if (!ini || Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 5) return;
      mirar(e);
      const visivel = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      if (this.mm.obj.visible && ray.intersectObject(this.mm.obj, true).some(h => h.object.userData.mm)) { this.aoMultimetro?.(); return; }   // seletor do multímetro
      for (const hit of ray.intersectObjects(Object.values(this.inst), true)) {
        if (!visivel(hit.object)) continue;
        let o = hit.object, acao = null;
        while (o && !o.userData.tag) { acao = acao || o.userData.acao; o = o.parent; }
        if (!o) continue;
        // 1º clique seleciona o instrumento; com ele selecionado, plaqueta / orifícios / chave / tampa respondem
        if (acao && o.userData.tag === this.selecionado) this.aoAcao(o.userData.tag, acao); else this.aoSelecionar(o.userData.tag);
        return;
      }
    });
  }

  // ---------------------------------------------------------- multímetro 3D
  /** Um multímetro para a cena: corpo, visor (canvas), seletor rotativo e pontas de prova que vão até os bornes. */
  criarMultimetro() {
    const m = new THREE.Group(); m.visible = false;
    const K = criarKit(m), mm = criarMultimetro3D(THREE, K); mm.g.position.z = -0.018; m.add(mm.g); mm.g.traverse(o => { if (o.isMesh) o.userData.mm = true; });      // clicar no aparelho troca a função
    const alca = new THREE.Group(); m.add(alca);                                   // alça com ímã: só quando ele fica preso na porta do painel
    const fita = caixa(0.03, 0.05, 0.004, M.escuro); fita.position.set(0, 0.1, -0.017); alca.add(fita);
    const ima = caixa(0.04, 0.02, 0.012, M.preto); ima.position.set(0, 0.125, -0.013); alca.add(ima);
    this.scene.add(m);
    const cabos = new THREE.Group(); this.scene.add(cabos);
    this.mm = { obj: m, mm, K, cabos, alca, ativo: false, modo: 'mA', tag: null, texto: '', unidade: '' };
  }
  leituraMM(texto, unidade) { this.mm.texto = texto; this.mm.unidade = unidade; }
  /** Liga/desliga o multímetro 3D no instrumento e no modo dados: abre a tampa traseira, leva as pontas aos bornes certos. */
  multimetro3d(ativo, tag, modo) {
    const k = this.mm; Object.assign(k, { ativo: !!ativo, tag, modo });
    const noInstrumento = modo === 'mA' || modo === 'V';
    for (const [t, o] of Object.entries(this.inst)) o.userData.ajuste.tampaAberta = k.ativo && t === tag && noInstrumento;
    for (const c of [...k.cabos.children]) { c.traverse(o => o.geometry?.dispose()); k.cabos.remove(c); }
    k.obj.visible = k.cabos.visible = k.ativo;
    if (!k.ativo) return;
    this.scene.updateMatrixWorld(true);
    const o = this.inst[tag], Q = () => new THREE.Quaternion(), P = () => new THREE.Vector3();
    let alvos, normal, desvio = V(0, -0.07, 0);
    k.alca.visible = !noInstrumento;
    if (noInstrumento) {                                             // mA nos bornes TEST · V nos bornes + e −
      const car = o.userData.carcaca, q = car.getWorldQuaternion(Q()), p = car.getWorldPosition(P()), b = o.userData.ajuste.bornes;
      normal = V(0, 0, -1).applyQuaternion(q);
      const dy = o.userData.mmY ?? -0.01, dc = (dy + 0.01) * 0.5;
      k.obj.position.copy(p).add(V(o.userData.ladoMM * 0.17, dy, -0.09).applyQuaternion(q));
      k.obj.quaternion.copy(q).multiply(Q().setFromAxisAngle(V(0, 1, 0), Math.PI));
      alvos = (modo === 'mA' ? [b.t1, b.t2] : [b.mais, b.menos]).map(x => x.getWorldPosition(P()));
      this.alvoCam = { pos: p.clone().add(V(o.userData.ladoMM * 0.13, 0.17 + dc, -0.62).applyQuaternion(q)), alvo: p.clone().add(V(o.userData.ladoMM * 0.07, -0.02 + dc, -0.05).applyQuaternion(q)) };
    } else {                                                         // 1 a 5 V no resistor de 250 Ω: tomadas de medição do painel
      const sinal = { 'FY-104': 'ZT-104', 'FY-105': 'ZT-105' }[tag] || tag, q = this.painel.getWorldQuaternion(Q());
      normal = V(0, 0, 1).applyQuaternion(q);
      alvos = this.painel.userData.tomadas[sinal].map(x => x.getWorldPosition(P()));
      const c = alvos[0].clone().add(alvos[1]).multiplyScalar(0.5);
      k.obj.position.copy(c).add(V(0.065, -0.15, 0.021).applyQuaternion(q)); k.obj.quaternion.copy(q); desvio = V(-0.085, -0.05, 0).applyQuaternion(q);     // ímã da alça na porta do painel
      this.alvoCam = { pos: c.clone().add(V(0.16, 0.04, 0.6).applyQuaternion(q)), alvo: c.clone().add(V(0.03, -0.06, 0).applyQuaternion(q)) };
    }
    k.obj.updateMatrixWorld(true);
    [[0.016, 0xc0392b], [-0.016, 0x111417]].forEach(([x, cor], n) => {
      const j = k.mm.jacks[n ? 'COM' : modo === 'mA' ? 'mA' : 'V'], b = alvos[n], m = new THREE.MeshStandardMaterial({ color: n ? 0x1c1e20 : 0xc62828, roughness: 0.55 }), pino = pinoBanana(THREE, k.K, n ? 0x1c1e20 : 0xc62828), pg = pino.g || pino, ponta = pontaDeProva(THREE, k.K, n ? 0x1c1e20 : 0xc62828);
      pg.position.copy(k.mm.g.localToWorld(j.clone())); pg.quaternion.copy(k.obj.quaternion); k.cabos.add(pg);
      const lado = b.clone().sub(alvos[1 - n]); lado.addScaledVector(normal, -lado.dot(normal)); if (lado.length() > 1e-6) lado.normalize(); const dir = normal.clone().addScaledVector(lado, 0.28).add(V(0, 0.18, 0)).normalize();
      ponta.g.position.copy(b); ponta.g.quaternion.setFromUnitVectors(V(0, 0, 1), dir); k.cabos.add(ponta.g);
      const a = k.mm.g.localToWorld(j.clone().add(V(0, -0.012, 0.0165))), f = b.clone().addScaledVector(dir, ponta.fim), meio = a.clone().lerp(f, 0.5).add(desvio).addScaledVector(normal, 0.05);
      const curva = new THREE.CatmullRomCurve3([a, a.clone().add(V(0, -0.03, 0)).addScaledVector(normal, 0.008), meio, f.clone().addScaledVector(dir, 0.045), f]);
      const c = new THREE.Mesh(new THREE.TubeGeometry(curva, 60, 0.0021, 10), m); c.castShadow = true; k.cabos.add(c);
    });
  }

  /** Câmera de trabalho no instrumento: mostra o visor e o topo (plaqueta e orifícios Z/S). */
  vistaInstrumento(tag) {
    const o = this.inst[tag]; if (!o) return;
    o.updateWorldMatrix(true, false);
    const car = o.userData.carcaca || o, p = car.getWorldPosition(new THREE.Vector3()), q = car.getWorldQuaternion(new THREE.Quaternion());
    this.alvoCam = { pos: p.clone().add(V(0.12 * (o.userData.ladoCam ?? 1), 0.19, 0.43).applyQuaternion(q)), alvo: p.clone().add(V(0, -0.02, 0)) };
  }

  vista(nome, imediato = false) {
    if (this.bancada) this.bancada.visible = nome === 'motor';
    this.r2d.domElement.classList.toggle('modo-motor', nome === 'motor');
    if (this.inst[nome]) return this.vistaInstrumento(nome);
    const v = {
      geral: [[1.6, 4.0, 11.4], [-0.1, 1.9, -0.2]], tanque: [[2.6, 2.6, 5.2], [0, 1.9, 0]], vazao: [[-3.5, 2.3, 4.4], [-3.15, 1.6, 0]],
      vapor: [[3.1, 3.2, 4.0], [2.5, 2.5, 0]], bomba: [[2.3, 1.0, 3.3], [1.3, 0.4, 1.5]], motor: [[0.2, 2.3, 9.4], [0.2, 1.85, 4.9]], topo: [[0, 13, 2.2], [0, 0, 0.6]], painel: [[-4.3, 1.47, -0.5], [-4.55, 1.33, -1.34]],
      'LIT-101': [[1.3, 1.5, 3.5], [0, 0.95, 0.8]], 'FIT-102': [[-3.1, 2.6, 3.4], [-3.7, 1.75, 0]], 'TIT-103': [[1.9, 2.3, 3.0], [0.45, 1.8, 0.5]],
      'FY-104': [[-2.0, 2.4, 3.7], [-2.6, 1.55, 0.1]], 'FY-105': [[3.3, 3.6, 3.7], [2.7, 2.75, 0.1]],
    }[nome];
    if (!v) return;
    this.alvoCam = { pos: V(...v[0]), alvo: V(...v[1]) };
    if (imediato) { this.camera.position.copy(this.alvoCam.pos); this.ctrl.target.copy(this.alvoCam.alvo); this.alvoCam = null; }
  }

  mostrarRotulos(v) { this.r2d.domElement.style.display = v ? '' : 'none'; }
  redimensionar() {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 600;
    this.renderer.setSize(w, h); this.r2d.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------- animação
  atualizar(e) { this.estado = e; }

  quadro() {
    if (this.parado) return;
    const agora = performance.now(), dt = Math.min((agora - this.tAnt) / 1000, 0.1), e = this.estado;
    this.tAnt = agora; this.tTotal += dt;
    const t = this.tTotal;
    // modo automático: se ficar abaixo de ~24 quadros por segundo por 3 s, passa para a imagem leve (uma vez)
    if (this.imagem === 'auto') {
      this.fps.t += dt; this.fps.n++;
      if (this.fps.t >= 1) { this.fps.lento = this.fps.n / this.fps.t < 24 ? this.fps.lento + 1 : 0; this.fps.t = 0; this.fps.n = 0;
        if (this.fps.lento >= 3) { this.definirImagem('leve'); this.aoAviso?.('Imagem leve ligada automaticamente: o computador estava abaixo de 24 quadros por segundo.'); } }
    }
    if (this.alvoCam) {
      this.camera.position.lerp(this.alvoCam.pos, 0.09); this.ctrl.target.lerp(this.alvoCam.alvo, 0.09);
      if (this.camera.position.distanceTo(this.alvoCam.pos) < 0.02) this.alvoCam = null;
    }
    if (e) {
      const p = e.planta;
      // água: altura e cor (azul frio → alaranjado quente)
      this.agua.scale.y = Math.max(p.h, 0.002); this.agua.visible = p.h > 0.004;
      this.visor.coluna.scale.y = Math.max(Math.min(p.h, 2.5), 0.002);          // visor de nível: vasos comunicantes com o tanque
      this.agua.material.color.setHSL(0.585 - 0.52 * Math.min(Math.max((p.T - 25) / 70, 0), 1), 0.85, 0.42);
      this.serpentina.material.emissive.setRGB(Math.min(p.kw / 600, 1) * 0.5, 0.05 * Math.min(p.kw / 600, 1), 0);
      // válvulas
      this.lv.userData.mover(e.inst['FY-104'].pos / 100); this.tv.userData.mover(e.inst['FY-105'].pos / 100);
      // jato de entrada
      const topo = BASE + 2.72, sup = BASE + p.h, alt = Math.max(topo - sup, 0.01);
      this.jato.visible = p.qin > 0.2; this.jato.scale.set(0.012 + 0.03 * Math.sqrt(p.qin / 20), alt, 0.012 + 0.03 * Math.sqrt(p.qin / 20)); this.jato.position.set(-0.2, sup + alt / 2, 0);
      // partículas de vazão
      this.fluxos.agua.atualizar(dt, p.qin / 20 * 2.4);
      this.fluxos.saida.atualizar(dt, p.qout / 14 * 2.2);
      this.fluxos.vapor.atualizar(dt, e.inst['FY-105'].pos / 100 * 3.2);
      for (const t of ['FY-104', 'FY-105']) { const u = this.inst[t].userData, ar = e.inst[t].falha !== 'ar'; u.manoAr.valor(ar ? 1.4 : 0); u.manoSaida.valor(ar ? 0.2 + 0.8 * e.inst[t].pos / 100 : 0); }      // manômetros do posicionador: ar de suprimento e saída 1 (0,2 a 1 bar)
      this.fluxos.cond.atualizar(dt, p.kw / 600 * 0.9);
      this.fluxos.ladrao.atualizar(dt, p.transbordo ? 2 : 0);
      // motores
      if (e.do.AGITADOR_M101) { this.agitador.rotation.y -= dt * 7; this.angAg += dt * 22; }
      if (e.do.BOMBA_B101) { this.acoplamento.rotation.x += dt * 30; this.angB += dt * 30; }
      this.mB?.girar(-this.angB); this.mAg?.girar(this.angAg);
      // vapor no respiro quando a água ferve
      for (const v of this.anim.vapor) {
        v.n.visible = p.fervendo || p.T > 92;
        if (!v.n.visible) continue;
        v.t = (v.t + dt * 0.5) % 1;
        v.n.position.set(0.28 + Math.sin(v.t * 9 + t) * 0.05 * v.t, BASE + 3.05 + v.t * 0.9, -0.1); v.n.scale.setScalar(0.5 + v.t * 1.6);
      }
      // sinaleiros
      const pisca = Math.floor(t * 3) % 2;
      for (const [n, l] of Object.entries(this.lamp)) {                       // apagado: lente escura; aceso: cor viva
        l.userData.cor ??= l.material.color.clone();
        const brilho = !e.do[n] ? 0 : (n === 'LAMP_ALARME' || n === 'SIRENE') ? (pisca ? 1.6 : 0.15) : 0.9;
        l.material.emissiveIntensity = brilho; l.material.color.copy(l.userData.cor).multiplyScalar(brilho > 0.5 ? 1 : 0.28);
      }
      // comandos do painel: o botão afunda enquanto apertado; o cogumelo fica travado
      const pu = this.painel.userData;
      for (const [n, curso] of [['BT_LIGA', 0.004], ['BT_DESLIGA', 0.006]]) pu.botoes[n].position.z = pu.botoes[n].userData.z0 - (e.di[n] ? curso : 0);
      const cg = pu.botoes.EMERGENCIA; cg.position.z += (cg.userData.z0 - (e.di.EMERGENCIA ? 0.009 : 0) - cg.position.z) * Math.min(1, dt * 20);
      cg.rotation.z += ((e.di.EMERGENCIA ? 0 : -1.2) - cg.rotation.z) * Math.min(1, dt * 10);
      this.tTela = (this.tTela || 0) + dt; if (this.mm.ativo) this.mm.mm.girar(dt);
      if (this.tTela > 0.3) {
        this.tTela = 0; desenharIhm(pu.ihm, e);
        if (this.mm.ativo) {
          const k = this.mm, t = String(k.texto).replace(',', '.').replace('−', '-').trim() || '0.00', ma = k.modo === 'mA'; k.mm.mostrar({ on: true, txt: /^-?[0-9.]+$/.test(t) ? t : '0.00', un: ma ? 'mA' : 'V', max: ma ? 24 : 30 }, ma ? 'mA=' : 'V=');
        }
      }
      // LCDs e rótulos
      for (const [tag, o] of Object.entries(this.inst)) {
        const i = e.inst[tag]; desenharLcd(o.userData.lcd, i.lcd);
        const r = this.rotulos[tag];
        if (o.userData.diafragma) o.userData.diafragma.position.z = (Math.min(Math.max(i.pct, 0), 100) / 100 - 0.5) * 0.008;   // o diafragma sensor deflete com a pressão
        r.valor.textContent = `${i.mA.toFixed(2)} mA`;
        r.d.classList.toggle('falha', i.mA <= 3.65 || i.mA >= 20.95);
        r.d.classList.toggle('sel', tag === this.selecionado);
        // plaqueta gira para descobrir os orifícios; a chave magnética fica no orifício onde foi colocada
        const aj = o.userData.ajuste;
        // tampa traseira: desrosqueia, sai e some; volta do mesmo jeito
        aj.t += ((aj.tampaAberta ? 1 : 0) - aj.t) * Math.min(1, dt * 4);
        aj.tampaTras.position.z = -0.06 * aj.t; aj.tampaTras.rotation.z = aj.t * 10; aj.tampaTras.visible = aj.t < 0.97;
        aj.pivo.rotation.y += ((aj.aberta ? 2.0 : 0) - aj.pivo.rotation.y) * Math.min(1, dt * 8);
        if (i.chave && aj.aberta) {
          if (!aj.chave.visible) aj.chave.position.y = 0.085;
          aj.chave.visible = true; aj.chave.position.x = aj.furos[i.chave];
          aj.chave.position.y += (0.04 - aj.chave.position.y) * Math.min(1, dt * 10);
        } else aj.chave.visible = false;
      }
      this.rotulos['LSHH-101'].d.classList.toggle('falha', p.lshh); this.rotulos['LSHH-101'].valor.textContent = p.lshh ? 'ATUADA' : '';
      this.rotulos['LSLL-101'].d.classList.toggle('falha', p.lsll); this.rotulos['LSLL-101'].valor.textContent = p.lsll ? 'ATUADA' : '';
      this.rotulos['B-101'].valor.textContent = e.do.BOMBA_B101 ? `${p.qout.toFixed(1)} m³/h` : 'parada';
    }
    // bancada do motor: vista explodida suave e etiquetas das peças
    if (this.mBancada && this.bancada.visible) {
      this.explAtual = (this.explAtual || 0) + (this.explosao - (this.explAtual || 0)) * Math.min(1, dt * 5);
      this.mBancada.explodir(this.explAtual);
      if (this.girarBancada && this.explAtual < 0.02) { this.angBancada = (this.angBancada || 0) + dt * 6; this.mBancada.girar(this.angBancada); }
      for (const r of this.rotPecas) r.visible = this.explAtual > 0.6 && this.mostrarPecas !== false;
    } else if (this.rotPecas.length && this.rotPecas[0].visible) for (const r of this.rotPecas) r.visible = false;
    // cobertura e paredes da frente e da direita: só para quem está dentro do galpão (de fora, tapariam a vista)
    { const c = this.predio.userData.caixa, p = this.esp ? this.esp.p : this.camera.position; this.predio.visible = !!this.vr || (p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1 && p.y < c.y1); }
    if (this.vr) { this.vr.quadro(dt, t); return; }        // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (this.esp) {                                        // espelho do óculos: a câmera do PC persegue a cabeça de quem está de óculos
      this.alvoCam = null; const k = Math.min(1, 14 * dt); this.camera.position.lerp(this.esp.p, k); this.camera.quaternion.slerp(this.esp.q, k);
      if (Math.abs(this.camera.fov - this.esp.fov) > 0.5) { this.camera.fov = this.esp.fov; this.camera.updateProjectionMatrix(); }
    } else this.ctrl.update();
    this.renderer.render(this.scene, this.camera);
    this.r2d.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------- realidade virtual e espelho do óculos
  /** true quando a cena e os modelos carregaram */
  pronto() { return this.carregou; }
  /** só para teste e foto: pausa o laço e desenha n quadros com passo fixo */
  parar(on) { this.parado = !!on; }
  desenhar(n = 1, ms = 50) { const p = this.parado; this.parado = false; for (let i = 0; i < n; i++) { this.tAnt = performance.now() - ms; this.quadro(); } this.parado = p; }
  get tres() { return { THREE, cena: this.scene, renderer: this.renderer, mundo: this.scene, paraThree: p => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: v => [v.x, v.z, v.y] }; }
  camPose() { return { p: this.camera.position.toArray(), q: this.camera.quaternion.toArray(), fov: this.camera.fov }; }
  /** pose = { p: [x, y, z] em metros, q: [x, y, z, w], fov }; null devolve a câmera de antes */
  espelho(pose) {
    const c = this.camera;
    if (pose && !this.esp) this.espVolta = { pos: c.position.clone(), alvo: this.ctrl.target.clone(), fov: c.fov };
    if (!pose) {
      if (this.esp && this.espVolta) { c.position.copy(this.espVolta.pos); this.ctrl.target.copy(this.espVolta.alvo); c.fov = this.espVolta.fov; c.updateProjectionMatrix(); }
      this.esp = null; this.ctrl.enabled = !this.vr; return;
    }
    const novo = !this.esp; this.esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
    this.ctrl.enabled = false; if (novo) { c.position.copy(this.esp.p); c.quaternion.copy(this.esp.q); }
  }
}
