// Painel elétrico 3D do "S7-1200 virtual": quadro com disjuntor, fonte PM 1207, CPU 1212C, SM 1234 (4AI/2AQ), as réguas de bornes
// de campo X1 (analógicas) e X2 (discretas), relés, botoeiras e sinaleiros. É aqui que o aluno liga os cabos, borne a borne,
// e mede com o multímetro. Os aparelhos do trilho são os mesmos da bancada de sensores do HUB, em escala real (metros).
// Modelado por código a partir das medidas do manual; não é o CAD do fabricante.
import * as THREE from 'three';
import { criarKit, CORES_LED } from './kit.js';
import { arredonda, solta, geoTubo, junta, criarCabos } from './cabos.js';
import { canaletas, criarRotas, criarPorta, janelaDaTampa } from './pecas.js';
import { criarMultimetro3D, pontaDeProva, pinoBanana, alicateMa } from './multimetro.js';

const PX = 10000, VERMELHO = 0xd8281a, AZUL = 0x1d63cc, SINAL = 0x2a2d31, VERDE_AM = 0x4f9d2d, MARROM = 0x6b3f1d, ANALOG = 0xf3efe2;
const YD = 1.545, ZD = 0.031, Y2 = 1.268, PASSO = 0.0128, CX = -0.015, LQ = 0.72, HQ = 0.8, PQ = 0.21, YC = 1.41;      // quadro: centro, largura, altura e profundidade (m)
const DUTOS = [1.685, 1.40, 1.135];

export function criarPainel(host, F, api) {
  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xc3c8ca);
  const K = criarKit(cena), painel = new THREE.Group(); cena.add(painel);
  const { M, malha, caixa, caixaR, cil, plaqueta, textura, led, acende, tubo, mat, tex } = K;
  const leve = (() => { try { return localStorage.getItem('clpv.leve') === '1'; } catch (e) { return false; } })();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = !leve; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  host.appendChild(renderer.domElement); const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 12);
  K.ambiente(renderer, cena); cena.environmentIntensity = 0.8;
  const sol = new THREE.DirectionalLight(0xfff4e6, 2.0); sol.position.set(-0.75, 2.9, 2.7); sol.target.position.set(CX - 0.2, YC, 0); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.0008; { const c = sol.shadow.camera; c.left = -1.0; c.right = 0.75; c.top = 0.62; c.bottom = -0.62; c.near = 1; c.far = 6; } cena.add(sol, sol.target);
  const luzQ = new THREE.PointLight(0xffffff, 0.16, 1.3, 1.6); luzQ.position.set(CX, YC + HQ / 2 - 0.05, 0.17); painel.add(luzQ);                      // luminária do quadro
  const cabos = criarCabos(K), { pvc } = cabos;

  // ---------------------------------------------------------------- o quadro: caixa de aço, placa de montagem, canaletas e trilhos
  const aco = M(0xd9dcd7, { roughness: 0.5 }), xE = CX - LQ / 2, xD = CX + LQ / 2, yT = YC + HQ / 2, yB = YC - HQ / 2, LD = 0.6, xCol = [CX - 0.3, CX + 0.3]; let gTampas;
  { const dentro = M(0xd6dad6, { roughness: 0.65 }), parede = textura((g, W, H) => { g.fillStyle = '#c6c9c6'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const v = (i * 7919) % 2 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.012 + ((i * 31) % 10) / 500})`; const r = 1 + ((i * 17) % 40) / 9; g.beginPath(); g.arc((i * 193.7) % W, (i * 317.3) % H, r, 0, 7); g.fill(); } }, 1024, 512, [2, 1]);
    const pr = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.4), M(0xffffff, { map: parede, roughness: 0.95 })); pr.position.set(CX, YC, -0.012); pr.receiveShadow = true; painel.add(pr);
    caixa(LQ, HQ, 0.004, dentro, CX, YC, -0.004, painel); for (const s of [-1, 1]) { caixa(0.004, HQ, PQ, aco, CX + s * LQ / 2, YC, PQ / 2 - 0.006, painel).castShadow = false; caixa(LQ, 0.004, PQ, aco, CX, YC + s * HQ / 2, PQ / 2 - 0.006, painel).castShadow = false; }
    for (const s of [-1, 1]) { caixa(0.02, HQ, 0.004, aco, CX + s * (LQ / 2 - 0.01), YC, PQ - 0.008, painel).castShadow = false; caixa(LQ, 0.02, 0.004, aco, CX, YC + s * (HQ / 2 - 0.01), PQ - 0.008, painel).castShadow = false; }
    const bor = M(0x1d2023, { roughness: 0.85 }); for (const s of [-1, 1]) { caixa(0.007, HQ - 0.014, 0.006, bor, CX + s * (LQ / 2 - 0.011), YC, PQ - 0.004, painel).castShadow = false; caixa(LQ - 0.014, 0.007, 0.006, bor, CX, YC + s * (HQ / 2 - 0.011), PQ - 0.004, painel).castShadow = false; }     // borracha de vedação
    caixa(0.66, 0.735, 0.0025, M(0xc2c6c5, { roughness: 0.5, metalness: 0.35 }), CX, YC, 0.0215, painel); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { cil(0.008, 0.02, mat.zinco, CX + sx * 0.318, YC + sy * 0.355, 0.011, 'z', painel, 16); cil(0.0072, 0.0012, mat.zinco, CX + sx * 0.318, YC + sy * 0.355, 0.0232, 'z', painel, 24); cil(0.0055, 0.004, mat.zinco, CX + sx * 0.318, YC + sy * 0.355, 0.0252, 'z', painel, 6); }
    const lum = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.022), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 })); lum.position.set(CX, yT - 0.012, 0.165); painel.add(lum); caixa(0.37, 0.006, 0.03, M(0x8c9396), CX, yT - 0.004, 0.165, painel);
    gTampas = canaletas(K, painel, { cx: CX, larg: LD, dutos: DUTOS, colunas: xCol });
    for (const [yy, x0, x1] of [[YD, -0.285, 0.258], [Y2, -0.285, 0.258]]) { caixa(x1 - x0, 0.035, 0.0075, mat.zinco, (x0 + x1) / 2, yy, 0.0275, painel); for (let x = x0 + 0.012; x <= x1 - 0.01; x += 0.025) caixa(0.012, 0.006, 0.0078, M(0x55595c), x, yy, 0.0277, painel); } }

  const corpo = M(0x56636f, { roughness: 0.62 }), tampaClp = M(0x515e6a, { roughness: 0.55 }), fresta = M(0x1c2228, { roughness: 0.8 }), borneMat = M(0x16181a, { roughness: 0.5 });      // cinza-azulado do S7-1200, com bornes pretos
  const TINTA = '#e4e9ed', FUNDO = '#56636f', FUNDO_PORTA = '#515e6a', JANELA = '#262d34';
  let geoBorne = null; const pontos = {}, fixos = {}, leds = { ai: [], aq: [] }, liga = (o, on) => acende(o, on, 0.9);
  /** Carcaça com o perfil lateral do S7-1200: fundo de 100 mm no trilho e frente de 85 mm, com os ombros chanfrados. */
  function carcaca(g, W) {
    const s = new THREE.Shape();
    [[0, -0.05], [0.056, -0.05], [0.0738, -0.0445], [0.075, -0.0425], [0.075, 0.0425], [0.0738, 0.0445], [0.056, 0.05], [0, 0.05]].forEach(([d, y], i) => (i ? s.lineTo(-d, y) : s.moveTo(-d, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: W - 0.0014, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2 });
    geo.translate(0, 0, -(W - 0.0014) / 2); geo.rotateY(Math.PI / 2); malha(geo, corpo, 0, 0, 0, g);
    for (const s2 of [-1, 1]) {                                                      // grade de ventilação em cima e embaixo
      const v = plaqueta(texVent, W - 0.008, 0.03, 0, s2 * 0.0503, 0.022, g, 0, -s2 * Math.PI / 2); v.material.roughness = 0.8;
      caixa(0.012, 0.004, 0.006, fresta, s2 * (W / 2 - 0.02), -0.051, 0.006, g);                 // trava do trilho DIN
    }
  }
  const texVent = textura((g, W, H) => { g.fillStyle = FUNDO; g.fillRect(0, 0, W, H); g.fillStyle = '#1c2228'; for (let x = 6; x < W - 8; x += 13) for (let y = 8; y < H - 20; y += 34) g.fillRect(x, y, 6, 26); }, 256, 128);
  const impresso = (wmm, hmm, fundo, desenha) => textura((g, W, H) => { g.fillStyle = fundo; g.fillRect(0, 0, W, H); g.fillStyle = TINTA; g.strokeStyle = TINTA; g.textBaseline = 'middle'; desenha(g, W, H); }, Math.round(wmm * 10), Math.round(hmm * 10));
  const fonte = (g, px, peso = 400) => { g.font = `${peso} ${px}px Arial, Helvetica, sans-serif`; };

  /**
   * Um módulo no trilho. def = { W, frente(g, W, H), cima: [nomes], baixo: [nomes], xCima, xBaixo (px do 1º borne), grupos }
   * Devolve o grupo e funções para achar a posição de um ponto do impresso e de um borne.
   */
  function modulo(xc, def) {
    const g = new THREE.Group(); g.position.set(xc, YD, ZD); painel.add(g); const W = def.W, wF = W - 0.004;
    carcaca(g, W);
    const xDe = (px) => -wF / 2 + px / PX, yDe = (py) => 0.019 - py / PX;
    plaqueta(impresso(wF * 1000, 38, FUNDO, def.frente), wF, 0.038, 0, 0, 0.07562, g).material.roughness = 0.6;
    for (const s of [-1, 1]) {                                                       // tampa de cima fechada (lisa, com a marca); embaixo os bornes pretos ficam à vista
      const nomes = s > 0 ? def.cima : def.baixo, x0 = s > 0 ? def.xCima : def.xBaixo;
      caixa(wF, 0.0007, 0.0012, fresta, 0, s * 0.0194, 0.0754, g);
      caixaR(wF - 0.0006, 0.0228, 0.0018, 0.0012, tampaClp, 0, s * 0.0312, 0.0762, g);
      const t = impresso(wF * 1000 - 2, 21.6, FUNDO_PORTA, (c, Wp, Hp) => {
        if (s > 0) { if (def.topo) def.topo(c, Wp, Hp); return; }
        c.textAlign = 'center'; fonte(c, 15, 700); nomes.forEach((n, i) => { if (n) c.fillText(n, x0 + i * 46 - 10, 56, 42); });
        fonte(c, 15); c.fillText(def.tituloBaixo || '', x0 + (nomes.length - 1) * 23 - 10, 24);
        c.globalAlpha = 0.5; c.fillRect(x0 - 40, 38, nomes.length * 46 + 14, 1.5); c.globalAlpha = 1;
        if (def.portaExtra) def.portaExtra(c, Wp, Hp);
      });
      plaqueta(t, wF - 0.002, 0.0216, 0, s * 0.0312, 0.07715, g).material.roughness = 0.55;
      const n = nomes.length, xa = xDe(x0 - 10 - 23), xb = xDe(x0 + (n - 1) * 46 - 10 + 23);
      if (s < 0) {                                                                   // bloco de bornes preto com os parafusos de frente
        caixaR(xb - xa, 0.0115, 0.003, 0.0008, borneMat, (xa + xb) / 2, -0.0352, 0.0778, g);
        nomes.forEach((nome, i) => { if (nome === null) return; const x = xDe(x0 + i * 46 - 10); cil(0.00165, 0.0008, mat.zinco, x, -0.0335, 0.0795, 'z', g, 12); caixa(0.0022, 0.0003, 0.0003, fresta, x, -0.0335, 0.07995, g); caixa(0.0026, 0.0022, 0.0006, fresta, x, -0.0385, 0.0793, g); });
      }
      // bloco de bornes removível no ombro: uma entrada de fio por borne
      caixa(xb - xa, 0.003, 0.02, borneMat, (xa + xb) / 2, s * 0.0508, 0.044, g);
      nomes.forEach((nome, i) => { if (nome === null) return; const x = xDe(x0 + i * 46 - 10); caixa(0.0028, 0.0006, 0.0034, fresta, x, s * 0.0525, 0.046, g); if (s > 0) cil(0.0013, 0.0006, mat.zinco, x, s * 0.0525, 0.0395, 'y', g, 8); });
    }
    const xBorne = (cima, i) => xDe((cima ? def.xCima : def.xBaixo) + i * 46 - 10);
    /** Registra um borne: id do borne (clicável) ou nome interno de ligação fixa. */
    const fio = (cima, i, cor, id, fixo) => { const s = cima ? 1 : -1, P = { p: new THREE.Vector3(g.position.x + xBorne(cima, i), YD + s * 0.0522, ZD + 0.046), s, d: cima ? 0 : 1 }; if (id) pontos[id] = P; else if (fixo) fixos[fixo] = P; };
    return { g, xDe, yDe, fio, led: (cor, px, py, k = 1) => led(cor, 0.0009 * k, xDe(px), yDe(py), 0.0759, g, 'barra') };
  }
  const marca = (g, x, y) => { g.fillStyle = '#009999'; g.fillRect(x, y - 24, 178, 48); g.fillStyle = '#ffffff'; fonte(g, 34, 700); g.textAlign = 'center'; g.fillText('SIEMENS', x + 89, y + 2, 164); g.fillStyle = TINTA; };
  const ledImpresso = (g, x, y, nome, lado = 'dir') => { g.fillStyle = JANELA; g.fillRect(x - 13, y - 8, 26, 16); g.fillStyle = TINTA; fonte(g, 14); g.textAlign = lado === 'dir' ? 'left' : 'center'; if (lado === 'dir') g.fillText(nome, x + 20, y + 1); else g.fillText(nome, x, y + (lado === 'cima' ? -20 : 21)); };

  // ---------------------------------------------------------------- disjuntor Q1 (bipolar, 36 mm), que liga a fonte
  const XQ = -0.245;
  const q1 = new THREE.Group(); q1.position.set(XQ, YD, ZD); painel.add(q1);
  { const s = new THREE.Shape(); [[0, -0.0425], [0.044, -0.0425], [0.044, -0.0225], [0.062, -0.0225], [0.066, -0.019], [0.066, 0.019], [0.062, 0.0225], [0.044, 0.0225], [0.044, 0.0425], [0, 0.0425]].forEach(([d, y], i) => (i ? s.lineTo(-d, y) : s.moveTo(-d, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0346, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2 }); geo.translate(0, 0, -0.0173); geo.rotateY(Math.PI / 2);
    malha(geo, M(0x979b99, { roughness: 0.5 }), 0, 0, 0, q1);
    caixa(0.0005, 0.086, 0.045, fresta, 0, 0, 0.0222, q1); caixa(0.0005, 0.045, 0.02, fresta, 0, 0, 0.0562, q1);          // divisão entre os dois polos
    for (const x of [-0.009, 0.009]) for (const s2 of [-1, 1]) { cil(0.0034, 0.002, fresta, x, s2 * 0.033, 0.0442, 'z', q1, 14); cil(0.0028, 0.002, mat.zinco, x, s2 * 0.033, 0.0436, 'z', q1, 6); caixa(0.008, 0.0006, 0.006, fresta, x, s2 * 0.0428, 0.03, q1); }
    plaqueta(impresso(30, 14, '#979b99', (g, W, H) => { fonte(g, 46, 700); g.textAlign = 'left'; g.fillText('C6', 14, 44); fonte(g, 22); g.fillText('230/400 V~', 110, 34); g.fillText('6000', 110, 66); g.strokeRect(104, 50, 62, 30); fonte(g, 22, 700); g.fillText('2P', 200, 66); }), 0.03, 0.014, 0, -0.0105, 0.0662, q1);
    plaqueta(impresso(14, 7, '#f0d000', (g, W, H) => { fonte(g, 52, 700); g.textAlign = 'center'; g.fillText('Q1', W / 2, H / 2 + 2); }), 0.014, 0.007, 0, 0.0325, 0.0444, q1);
    for (const [n, x] of [['L', -0.009], ['N', 0.009]]) for (const s2 of [-1, 1]) fixos[`q1${n}${s2 > 0 ? 'c' : 'b'}`] = { p: new THREE.Vector3(XQ + x, YD + s2 * 0.0428, ZD + 0.03), s: s2, d: s2 > 0 ? 0 : 1 };          // rede por cima, fonte por baixo
  }
  const alavanca = new THREE.Group(); alavanca.position.set(0, 0.004, 0.064); q1.add(alavanca);
  caixaR(0.03, 0.007, 0.013, 0.0015, M(0x17191b, { roughness: 0.4 }), 0, 0, 0.0075, alavanca); cil(0.005, 0.031, M(0x17191b, { roughness: 0.4 }), 0, 0, 0, 'x', alavanca, 16);
  alavanca.children.forEach((o) => { o.userData.botao = 'q1'; });
  const visorQ1 = caixa(0.008, 0.0035, 0.0006, new THREE.MeshStandardMaterial({ color: 0x2e9d48, roughness: 0.4 }), 0, 0.0155, 0.0661, q1);

  // ---------------------------------------------------------------- fonte PM 1207: 120/230 V AC para 24 V DC, 2,5 A
  const pm = modulo(-0.174, { W: 0.07, cima: ['L1', 'N', '⏚'], xCima: 80, baixo: ['L+', 'L+', 'M', 'M'], xBaixo: 420, tituloBaixo: 'DC 24 V / 2,5 A',
    topo: (g, W, H) => { marca(g, 18, 52); fonte(g, 22); g.textAlign = 'right'; g.fillText('SIMATIC', W - 16, 130); g.fillText('PM 1207', W - 16, 160); },
    frente: (g, W, H) => { fonte(g, 17); g.textAlign = 'left'; g.fillText('INPUT:  AC 120/230 V', 18, 150); g.fillText('50/60 Hz  1,2/0,67 A', 18, 176); g.fillText('OUTPUT:  DC 24 V / 2,5 A', 18, 214); fonte(g, 13); g.fillText('6EP1332-1SH71', 18, 340);
      ledImpresso(g, 40, 60, '24 V OK'); g.globalAlpha = 0.5; g.fillRect(0, 100, W, 1.5); g.globalAlpha = 1; } });
  leds.fonte = pm.led(CORES_LED.verde, 40, 60);
  pm.fio(true, 0, 0, null, 'pmL'); pm.fio(true, 1, 0, null, 'pmN'); pm.fio(true, 2, 0, null, 'pmPE');
  pm.fio(false, 0, 0, 'ps:+'); pm.fio(false, 2, 0, 'ps:-'); { const px2 = 46 / PX; pontos['ps:+'].dx2 = px2; pontos['ps:-'].dx2 = px2; }                 // a fonte tem dois bornes L+ e dois M

  // ---------------------------------------------------------------- CPU 1212C DC/DC/DC
  const XC = -0.092;
  const cpu = modulo(XC, { W: 0.09, cima: ['L+', 'M', '⏚', 'L+', 'M', '1M', '.0', '.1', '.2', '.3', '.4', '.5', '.6', '.7', null, '2M', '0', '1'], xCima: 44,
    baixo: ['3L+', '3M', '0', '1', '2', '3', '4', '5'], xBaixo: 480, tituloBaixo: '24VDC OUTPUTS   ·   DQ a',
    topo: (g, W, H) => { marca(g, 18, 52); fonte(g, 26); g.textAlign = 'right'; g.fillText('SIMATIC', W - 18, 120); g.fillText('S7-1200', W - 18, 152); },
    portaExtra: (g, W, H) => { g.textAlign = 'center'; fonte(g, 14); g.fillText('X1P1', 110, 96); g.fillText('PROFINET (LAN)', 110, 118); g.fillText('MAC ADDRESS', 110, 140); g.globalAlpha = 0.5; g.strokeRect(22, 80, 176, 74); g.globalAlpha = 1; },
    frente: (g, W, H) => {
      [['RUN/STOP', 30], ['ERROR', 56], ['MAINT', 82]].forEach(([t, x]) => { g.fillStyle = JANELA; g.fillRect(x - 9, 30, 18, 14); g.fillStyle = TINTA; g.save(); g.translate(x, 54); g.rotate(-Math.PI / 2); fonte(g, 13); g.textAlign = 'right'; g.fillText(t, 0, 1); g.restore(); });
      ledImpresso(g, 34, 292, 'LINK'); ledImpresso(g, 34, 330, 'Rx / Tx');
      fonte(g, 15); g.textAlign = 'center'; for (let i = 0; i < 8; i++) { g.fillStyle = JANELA; g.fillRect(330 + i * 62 - 13, 30, 26, 14); g.fillStyle = TINTA; g.fillText(String(i), 330 + i * 62, 62); }
      for (let i = 0; i < 6; i++) { g.fillStyle = JANELA; g.fillRect(330 + i * 62 - 13, 300, 26, 14); g.fillStyle = TINTA; g.fillText(String(i), 330 + i * 62, 282); }
      g.textAlign = 'left'; fonte(g, 15); g.fillText('DI a', 312, 84); g.fillText('DQ a', 312, 258);
      g.globalAlpha = 0.55; g.fillRect(296, 76, W - 296, 1.5); g.fillRect(296, 266, W - 296, 1.5); g.fillRect(0, 100, W, 1.5); g.fillRect(0, 240, W, 1.5); g.globalAlpha = 1;
      fonte(g, 22); g.textAlign = 'right'; g.fillText('CPU 1212C', W - 16, 150); g.fillText('DC/DC/DC', W - 16, 178); fonte(g, 14); g.fillText('212-1AE40-0XB0', W - 16, 214); } });
  caixaR(0.03, 0.0118, 0.0012, 0.0012, tampaClp, cpu.xDe(380), cpu.yDe(170), 0.0761, cpu.g); caixa(0.008, 0.0012, 0.0006, fresta, cpu.xDe(380), cpu.yDe(220), 0.0767, cpu.g);   // tampa do Signal Board
  leds.run = cpu.led(CORES_LED.verde, 30, 37, 0.7); leds.erro = cpu.led(CORES_LED.vermelho, 56, 37, 0.7); leds.maint = cpu.led(CORES_LED.amarelo, 82, 37, 0.7); leds.link = cpu.led(CORES_LED.verde, 34, 292); cpu.led(CORES_LED.amarelo, 34, 330);
  leds.I = []; leds.Q = [];
  for (let i = 0; i < 8; i++) leds.I.push(cpu.led(CORES_LED.verde, 330 + i * 62, 37));
  for (let i = 0; i < 6; i++) leds.Q.push(cpu.led(CORES_LED.verde, 330 + i * 62, 307));
  caixaR(0.016, 0.006, 0.014, 0.001, fresta, -0.03, -0.0495, 0.062, cpu.g);                                                    // porta RJ45 embaixo, à esquerda (vazia: aqui o programa é feito na tela)
  cpu.fio(true, 0, VERMELHO, 'cpu:L+', -0.003); cpu.fio(true, 1, AZUL, 'cpu:M', -0.003); cpu.fio(true, 2, 0, null, 'cpuPE'); cpu.fio(true, 5, AZUL, 'cpu:1M');
  for (let i = 0; i < 8; i++) cpu.fio(true, 6 + i, SINAL, `cpu:I${i}`, 0.002);
  cpu.fio(false, 0, VERMELHO, 'cpu:3L+', -0.002); cpu.fio(false, 1, AZUL, 'cpu:3M', -0.002); for (let i = 0; i < 6; i++) cpu.fio(false, 2 + i, SINAL, `cpu:Q${i}`, 0.003);


  // ---------------------------------------------------------------- SM 1234: 4 entradas e 2 saídas analógicas (encostado na CPU). Ordem dos bornes conforme o manual, em duas fileiras
  const sm = modulo(XC + 0.045 + 0.0225, { W: 0.045, cima: ['L+', 'M', '⏚', '0+', '0-', '1+', '1-'], xCima: 78, baixo: ['2+', '2-', '3+', '3-', '0M', '0', '1M', '1'], xBaixo: 54, tituloBaixo: 'AI              AQ',
    topo: (g, W, H) => { fonte(g, 24); g.textAlign = 'right'; g.fillText('SM 1234', W - 14, 60); fonte(g, 17); g.fillText('AI4/AQ2', W - 14, 90); fonte(g, 13); g.fillText('234-4HE32-0XB0', W - 14, 150); },
    frente: (g, W, H) => { ledImpresso(g, 34, 37, 'DIAG'); fonte(g, 15); g.textAlign = 'left'; g.fillText('AI', 18, 150); g.fillText('AQ', 18, 300); g.textAlign = 'center';
      for (let i = 0; i < 4; i++) { g.fillStyle = JANELA; g.fillRect(130 + i * 76 - 13, 123, 26, 14); g.fillStyle = TINTA; g.fillText(String(i), 130 + i * 76, 156); } for (let i = 0; i < 2; i++) { g.fillStyle = JANELA; g.fillRect(130 + i * 76 - 13, 293, 26, 14); g.fillStyle = TINTA; g.fillText(String(i), 130 + i * 76, 278); }
      g.globalAlpha = 0.55; g.fillRect(0, 100, W, 1.5); g.fillRect(0, 240, W, 1.5); g.globalAlpha = 1; } });
  leds.diag = sm.led(CORES_LED.verde, 34, 37); for (let i = 0; i < 4; i++) leds.ai.push(sm.led(CORES_LED.verde, 130 + i * 76, 130)); for (let i = 0; i < 2; i++) leds.aq.push(sm.led(CORES_LED.verde, 130 + i * 76, 300));
  ['sm:L+', 'sm:M', null, 'sm:AI0+', 'sm:AI0-', 'sm:AI1+', 'sm:AI1-'].forEach((id, i) => sm.fio(true, i, 0, id, i === 2 ? 'smPE' : null));
  ['sm:AI2+', 'sm:AI2-', 'sm:AI3+', 'sm:AI3-', 'sm:AQ0M', 'sm:AQ0', 'sm:AQ1M', 'sm:AQ1'].forEach((id, i) => sm.fio(false, i, SINAL, id, 0.002));
  { const s = new THREE.Shape(); [[0, -0.024], [0.028, -0.024], [0.041, -0.014], [0.047, -0.014], [0.047, 0.014], [0.041, 0.014], [0.028, 0.024], [0, 0.024]].forEach(([d, y], i) => (i ? s.lineTo(-d, y) : s.moveTo(-d, y)));
    geoBorne = new THREE.ExtrudeGeometry(s, { depth: PASSO - 0.0008, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.0002, bevelSegments: 1 }); geoBorne.translate(0, 0, -(PASSO - 0.0008) / 2); geoBorne.rotateY(Math.PI / 2); }
  // ---------------------------------------------------------------- réguas de campo: cada dispositivo tem os seus bornes, com o nome embaixo
  const inox = mat.inox, dispo = {}, analog = F.dispositivos.filter((d) => d.tipo === 'tx' || d.tipo === 'rx'), disc = F.dispositivos.filter((d) => d.tipo === 'contato' || d.tipo === 'carga');
  const corCorpo = { p: M(0xb5281e, { roughness: 0.5 }), n: M(0x1b55a8, { roughness: 0.5 }), c: M(0x8d9396, { roughness: 0.5 }), b: M(0xc9b27a, { roughness: 0.5 }) }, branco = M(0xf4f4ee, { roughness: 0.6 }), caboCampo = M(0x3d4246, { roughness: 0.6 });
  const larguras = {};
  function regua(lista, y, nome, duto, xIni) {
    const nB = lista.length * 2, larg = nB * PASSO + (lista.length - 1) * 0.0026; let x = xIni === undefined ? 0.24 - larg : xIni; const x0 = x; larguras[nome] = [x0, x0 + larg];
    plaqueta(impresso(16, 9, '#f4f4ee', (g, W, H) => { g.fillStyle = '#16181a'; fonte(g, 66, 700); g.textAlign = 'center'; g.fillText(nome, W / 2, H / 2 + 3); }), 0.016, 0.009, x0 - 0.0125, y + 0.008, ZD + 0.0468, painel); caixaR(0.01, 0.05, 0.046, 0.001, M(0x5c6266, { roughness: 0.5 }), x0 - 0.0125, y, ZD + 0.023, painel);
    for (const d of lista) {
      d.bornes.forEach((id, k) => { const xb = x + PASSO / 2 + k * PASSO, rot = id.split(':')[1], b = new THREE.Group(); b.position.set(xb, y, ZD); painel.add(b);
        malha(geoBorne, rot === '+' ? corCorpo.p : rot === '-' ? corCorpo.n : d.tipo === 'carga' ? corCorpo.b : corCorpo.c, 0, 0, 0, b);
        for (const s of [-1, 1]) { cil(0.0036, 0.0014, mat.zinco, 0, s * 0.0205, 0.0345, 'z', b, 14).rotation.x = Math.PI / 2 - s * 0.63; caixa(0.0058, 0.0007, 0.0052, fresta, 0, s * 0.0242, 0.0145, b); }
        plaqueta(impresso(11, 9, '#f4f4ee', (g, W, H) => { g.fillStyle = '#16181a'; fonte(g, rot.length > 1 ? 66 : 92, 700); g.textAlign = 'center'; g.fillText(rot === '-' ? '−' : rot, W / 2, H / 2 + 4); }), 0.0106, 0.0088, 0, 0.0025, 0.0474, b);
        fixos['c' + id] = { p: new THREE.Vector3(xb, y - 0.0248, ZD + 0.0145), s: -1, d: duto + 1 };                                                  // embaixo entra o cabo que vem do campo
        pontos[id] = { p: new THREE.Vector3(xb, y + 0.0248, ZD + 0.0145), s: 1, d: duto }; });
      const xc = x + PASSO, w = PASSO * 2 - 0.0012;
      plaqueta(impresso(Math.round(w * 1000), 9, '#1d2a3a', (g, W, H) => { g.fillStyle = '#ffffff'; fonte(g, 62, 700); g.textAlign = 'center'; g.fillText(d.id, W / 2, H / 2 + 3, W - 14); }), w, 0.009, xc, y - 0.0088, ZD + 0.0474, painel);
      dispo[d.id] = { x: xc, y, z: ZD + 0.047 }; x += PASSO * 2 + 0.0026;
    }
    caixaR(0.01, 0.05, 0.046, 0.001, M(0x5c6266, { roughness: 0.5 }), x + 0.0045, y, ZD + 0.023, painel); return x + 0.0045;
  }
  regua(analog, YD, 'X1', 0); const fimX2 = regua(disc, Y2, 'X2', 1, -0.262);
  // relés de interface (uma por carga do tipo relé), ao lado da X2
  const reles = {}, qRele = F.dispositivos.filter((d) => d.rele); qRele.forEach((d, i) => {   // sem espaço ao lado da X2, os relés vão para o trilho de cima
     const g = new THREE.Group(); const xr = fimX2 + 0.0205 + i * 0.0258; g.position.set(xr, Y2, ZD); for (const [n, dx, s2] of [['A1', -0.005, -1], ['A2', 0.005, -1], ['11', -0.005, 1], ['14', 0.005, 1]]) { fixos[`${d.id}.${n}`] = { p: new THREE.Vector3(xr + dx, Y2 + s2 * 0.0392, ZD + 0.02), s: s2, d: s2 > 0 ? 1 : 2 }; cil(0.0026, 0.001, mat.zinco, dx, s2 * 0.0325, 0.0345, 'z', g, 14); caixa(0.004, 0.0005, 0.0006, fresta, dx, s2 * 0.0325, 0.0351, g); } painel.add(g); caixaR(0.0245, 0.078, 0.034, 0.0015, M(0x3b4044, { roughness: 0.55 }), 0, 0, 0.017, g); caixaR(0.0215, 0.042, 0.03, 0.0015, M(0x9fb4bd, { roughness: 0.12, transparent: true, opacity: 0.5 }), 0, 0.004, 0.049, g).castShadow = false; const bob = caixa(0.013, 0.022, 0.012, M(0xb46a1c, { roughness: 0.5 }), 0, 0, 0.044, g), arm = caixa(0.015, 0.003, 0.014, mat.zinco, 0, 0.0165, 0.046, g); const l = led(CORES_LED.verde, 0.0016, 0.006, 0.0285, 0.0346, g); plaqueta(impresso(20, 8, '#f0d000', (q, W, H) => { q.fillStyle = '#16181a'; fonte(q, 62, 700); q.textAlign = 'center'; q.fillText(d.id, W / 2, H / 2 + 3); }), 0.02, 0.008, 0, -0.027, 0.0346, g); reles[d.id] = { l, arm, bob }; });

  // ---------------------------------------------------------------- tampa: porta de aço, botoeiras e sinaleiros de 22 mm (pecas.js)
  const noPainel = F.dispositivos.filter((d) => d.tipo === 'contato' && d.painel), noSinal = F.dispositivos.filter((d) => d.tipo === 'carga' && !d.rele), sai = noSinal.concat(noPainel);
  const PT = criarPorta(K, cabos, painel, { x: xE, y: YC, z: PQ - 0.004, larg: LQ, alt: HQ, titulo: F.titulo, sub: '24 Vcc  ·  CLP S7-1200  ·  4–20 mA', sinais: noSinal, botoes: noPainel, aco, yPlaca: 0.2, ySinal: 0.1, yBotao: -0.01, cores: { VERMELHO, AZUL }, terra: [1.12, -0.33], entrada: [1.264, 1.282] });
  const { bots, lamps, visAlvo } = PT;

  // ---------------------------------------------------------------- caminhos dos cabos: sai do borne, entra pelo vão da canaleta, corre lá dentro e sai no outro borne
  const { rota, FAIXAS, vao } = criarRotas({ cx: CX, larg: LD, dutos: DUTOS, colunas: xCol });
  const POT = { 'ps:+': '24V', 'ps:-': '0V' }, numero = (f) => { for (const x of f) if (POT[x]) return POT[x]; for (const x of f) { const m = /^cpu:([IQ])(\d)$/.exec(x); if (m) return `${m[1]}0.${m[2]}`; const n = /^sm:(A[IQ]\d[+\-M]?)$/.exec(x); if (n) return n[1].replace('-', '−'); } return f[0].split(':')[1]; };
  // ---- o que já vem ligado no quadro: rede, terra, cabos de campo pelos prensa-cabos e o chicote da porta
  { const cor = new Map(), poe = (m, g) => { if (!cor.has(m)) cor.set(m, []); cor.get(m).push(g); }, gFixo = new THREE.Group(); painel.add(gFixo); let k = 3; const R = 0.00118;
    const fixa = (a, b, m, nA, nB) => { const A = typeof a === 'string' ? fixos[a] : a, B = typeof b === 'string' ? fixos[b] : b; if (!A || !B) return; const r = rota(A, B, k++, nA, nB); poe(m, geoTubo(arredonda(r.pts, 0.011, 4), R, 7)); for (const P of [A, B]) if (!P.livre) cabos.ilhos(gFixo, P.p.x, P.p.y, P.p.z, P.s, m === cabos.terra ? 0xe3c400 : m.color ? m.color.getHex() : SINAL); };
    const prensa = []; const novoPrensa = (r, preto) => { const i = prensa.length, x = CX + 0.285 - i * 0.0415; prensa.push(x); const pr = M(preto ? 0x1b1d20 : 0x8b9194, { roughness: 0.55 }); cil(0.0125, 0.006, pr, x, yB + 0.006, 0.075, 'y', painel, 6); cil(0.0115, 0.012, pr, x, yB - 0.006, 0.075, 'y', painel, 6); cil(0.0098, 0.012, pr, x, yB - 0.017, 0.075, 'y', painel, 24, 0.0072); const capa = pvc(preto ? 0x1b1d20 : 0x7e868b); poe(capa, geoTubo(solta([[x, yB - 0.2, 0.075], [x, yB - 0.05, 0.075], [x, yB + 0.018, 0.075], [x, yB + 0.034, 0.068]], 18), r, 10)); return { p: new THREE.Vector3(x, yB + 0.034, 0.068), s: 1, d: 2, livre: true }; };
    const lado = (P, i) => ({ ...P, p: P.p.clone().add(new THREE.Vector3((i - 0.5) * 0.003, 0, 0)) });
    for (const d of analog) { const G = novoPrensa(0.0036); fixa(lado(G, 0), 'c' + d.bornes[0], pvc(ANALOG)); fixa(lado(G, 1), 'c' + d.bornes[1], pvc(0x1b1d20)); }
    for (const d of disc.filter((q) => q.tipo === 'contato' && !q.painel)) { const G = novoPrensa(0.0032); fixa(lado(G, 0), 'c' + d.bornes[0], pvc(MARROM)); fixa(lado(G, 1), 'c' + d.bornes[1], pvc(0x1b1d20)); }
    for (const d of qRele) { fixa('c' + d.bornes[0], `${d.id}.A1`, pvc(SINAL)); fixa('c' + d.bornes[1], `${d.id}.A2`, pvc(AZUL)); const G = novoPrensa(0.0036, true); fixa({ ...lado(G, 0), col: 1 }, `${d.id}.11`, pvc(MARROM)); fixa({ ...lado(G, 1), col: 1 }, `${d.id}.14`, pvc(0x1b1d20)); }
    // rede: entra pelo prensa-cabo, passa pelo Q1 e alimenta a fonte. Terra: barra de cobre no pé da placa
    { const xg = CX - 0.285, pr = M(0x1b1d20, { roughness: 0.55 }), G = (i) => ({ p: new THREE.Vector3(xg + (i - 1) * 0.003, yB + 0.034, 0.068), s: 1, d: 2, livre: true, col: 0 }); cil(0.0125, 0.006, pr, xg, yB + 0.006, 0.075, 'y', painel, 6); cil(0.0115, 0.012, pr, xg, yB - 0.006, 0.075, 'y', painel, 6); cil(0.0098, 0.012, pr, xg, yB - 0.017, 0.075, 'y', painel, 24, 0.0072); poe(pvc(0x1b1d20), geoTubo(solta([[xg, yB - 0.2, 0.075], [xg, yB - 0.05, 0.075], [xg, yB + 0.018, 0.075], [xg, yB + 0.034, 0.068]], 18), 0.0046, 10));
      fixa(G(0), 'q1Lc', pvc(MARROM)); fixa(G(1), 'q1Nc', pvc(AZUL)); fixa({ ...fixos.q1Lb, col: 0 }, 'pmL', pvc(MARROM)); fixa({ ...fixos.q1Nb, col: 0 }, 'pmN', pvc(AZUL));
      const yp = yB + 0.062, cobre = M(0xb87345, { metalness: 0.9, roughness: 0.35 }), x0 = CX - 0.235; caixa(0.085, 0.012, 0.004, cobre, x0 + 0.03, yp, 0.036, painel); for (const x of [-0.0065, 0.0665]) caixaR(0.008, 0.016, 0.014, 0.001, M(0x2b3035), x0 + x, yp, 0.03, painel); const pe = (i) => ({ p: new THREE.Vector3(x0 + i * 0.012, yp + 0.0065, 0.036), s: 1, d: 2, col: 0 }); for (let i = 0; i < 6; i++) cil(0.0028, 0.003, mat.zinco, x0 + i * 0.012, yp, 0.0392, 'z', painel, 6);
      fixa(pe(0), G(2), cabos.terra); ['pmPE', 'cpuPE', 'smPE'].forEach((n, i) => fixa(pe(i + 1), n, cabos.terra)); plaqueta(impresso(12, 8, '#f5f5f1', (q, W, H) => { q.fillStyle = '#16181a'; q.textAlign = 'center'; fonte(q, 58, 700); q.fillText('PE', W / 2, H / 2 + 3); }), 0.012, 0.008, x0 + 0.03, yp - 0.0125, 0.0245, painel); }
    // do borne da X2 ao pé da dobradiça: os fios dos comandos se juntam no espiral
    sai.forEach((d, i) => d.bornes.forEach((b, q) => { const P = fixos['c' + b], [dy, z] = FAIXAS[(i * 2 + q) % FAIXAS.length], xg = vao(P.p.x), y2 = DUTOS[2], xc = xCol[0] + dy, m = pvc(d.tipo === 'carga' && q ? AZUL : q ? 0x3a3f45 : VERMELHO); poe(m, geoTubo(arredonda([P.p, [P.p.x, P.p.y - 0.017, P.p.z + 0.001], [xg, y2 + 0.034, z + 0.004], [xg, y2 + dy, z], [xc, y2 + dy, z], [xc, 1.232 + dy, z], [xE + 0.03 + dy * 0.25, 1.262 + dy * 0.3, 0.085 + z * 0.3], [xE + 0.021, 1.282, 0.128]], 0.011, 4), R, 7)); cabos.ilhos(gFixo, P.p.x, P.p.y, P.p.z, -1, m.color.getHex()); }));
    for (const [m, l] of cor) { const o = new THREE.Mesh(junta(l), m); o.castShadow = o.receiveShadow = true; gFixo.add(o); }
  }
  const jan = janelaDaTampa({ host, renderer, cena, PT, aoBotao: (id, v) => api.botao(id, v), aoMudar: (v) => { if (api.janela) api.janela(v); }, redesenha: () => { sujo = true; } });
  let angP = 0, alvoP = 2.92; const ABERTA = 2.92, dobra = () => { PT.angulo(angP); sujo = sombra = true; };
  const abrirPorta = (v) => { alvoP = v ? ABERTA : 0; sujo = true; if (!v) { sel = null; soltarPonta(); jan.abrir(false); } if (api.porta) api.porta(!!v); }, fechada = () => angP < 0.5;

  // ---------------------------------------------------------------- bornes clicáveis e fios
  const gMarc = new THREE.Group(), gLig = new THREE.Group(); painel.add(gMarc, gLig);
  const invis = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), marcadores = [];
  for (const [id, q] of Object.entries(pontos)) { const campo = !/^(ps|cpu|sm):/.test(id), m = new THREE.Mesh(new THREE.SphereGeometry(campo ? 0.0075 : 0.0044, 10, 8), invis), pt = new THREE.Mesh(new THREE.SphereGeometry(campo ? 0.0034 : 0.002, 16, 12), new THREE.MeshBasicMaterial({ color: 0x35b6ff, transparent: true, opacity: 0.9, depthTest: false })); pt.renderOrder = 5; m.add(pt); m.position.copy(q.p).add(new THREE.Vector3(0, q.s * 0.002, campo ? 0.006 : 0.004)); m.userData = { borne: id, pt }; gMarc.add(m); marcadores.push(m); }
  let S = null, modo = 'ligar', organizado = true, sel = null, realce = [], chLig = '', sujo = true, sombra = true, sobreId = null; const provas = { a: null, b: null }; let vez = 'a', alicate = null;
  const pinta = (m, cor, op, k = 1) => { const p = m.userData.pt; p.material.color.setHex(cor); p.material.opacity = op; p.scale.setScalar(k); };
  function pintarMarcas(t = 0) { gMarc.visible = modo !== 'ver' && !fechada(); for (const m of marcadores) { const id = m.userData.borne; if (realce.includes(id)) pinta(m, 0xff7a00, 1, 1.5 + 0.55 * Math.sin(t * 7)); else if (id === sel) pinta(m, 0xff6a00, 1, 1.7); else if (id === sobreId) pinta(m, 0xffb020, 1, 1.6); else pinta(m, 0x35b6ff, 0.88); } }
  const corFio = (a, b) => { const t = [a, b]; if (t.includes('ps:+')) return VERMELHO; if (t.includes('ps:-')) return AZUL; if (t.some((x) => /^sm:/.test(x))) return ANALOG; return SINAL; }, chaveFio = (f) => f.join('>'), feitos = new Map(), nascendo = [];
  const brilho = (cor) => { const k = 'b' + cor; if (!brilho[k]) { const m = pvc(cor).clone(); m.emissive = new THREE.Color(0x35b6ff); m.emissiveIntensity = 0.55; brilho[k] = m; } return brilho[k]; };
  /** Um cabo de verdade entre dois bornes: capa de PVC, ilhós nas pontas e anilha com o número perto de cada borne. */
  function novoCabo(f, k, nA, nB) {
    const A = pontos[f[0]], B = pontos[f[1]], cor = corFio(...f), g = new THREE.Group(); let P, xa = A.p.x, xb = B.p.x;
    if (organizado) { const r = rota(A, B, k, nA, nB); P = arredonda(r.pts, 0.0115, 5); xa = r.xa; xb = r.xb; }
    else { const fora = (Q, x) => [new THREE.Vector3(x, Q.p.y, Q.p.z), new THREE.Vector3(x, Q.p.y + Q.s * 0.018, Q.p.z + 0.002), new THREE.Vector3(x, Q.p.y + Q.s * 0.032, Q.p.z + 0.018)]; if (A.dx2 && nA % 2) xa += A.dx2; if (B.dx2 && nB % 2) xb += B.dx2; const a = fora(A, xa), b = fora(B, xb), d = a[2].distanceTo(b[2]), zf = ZD + 0.085 + (k % 9) * 0.0045, cai = 0.02 + d * 0.16; const q = (t) => a[2].clone().lerp(b[2], t).setZ(zf + Math.sin(t * Math.PI) * 0.012).add(new THREE.Vector3(0, -cai * Math.sin(t * Math.PI), 0)); P = solta([...a, q(0.22), q(0.5), q(0.78), ...b.reverse()], 56); }
    const t = new THREE.Mesh(geoTubo(P, 0.00132, 9), pvc(cor)); t.castShadow = t.receiveShadow = true; t.userData.fio = f; t.userData.cor = cor; g.add(t); const txt = numero(f), pts = [];
    [[A, xa, P], [B, xb, [...P].reverse()]].forEach(([Q, x, L], i) => { const c = cabos.ilhos(g, x, Q.p.y, Q.p.z, Q.s, cor === ANALOG ? 0xf4f4ee : cor); let s = 0, j = 1; while (j < L.length - 1 && s < 0.0225) { s += L[j].distanceTo(L[j - 1]); j++; } const dir = L[j].clone().sub(L[j - 1]).normalize(), an = cabos.anilha(g, L[j - 1].clone(), txt, dir); an.userData.fio = f; pts.push([...c, an]); });
    gLig.add(g); return { g, t, pts, n: t.geometry.index.count };
  }
  function ligacoes(anima = true) {
    const ch = S.fios.map(chaveFio).join('|') + organizado; if (ch === chLig) return; const primeira = !chLig; if (chLig.endsWith('true') !== ch.endsWith('true') || primeira) { for (const c of feitos.values()) some(c); feitos.clear(); } chLig = ch; sujo = sombra = true;
    const uso = {}, vivos = new Set(); let k = 0, novos = 0;
    S.fios.forEach((f) => { if (!pontos[f[0]] || !pontos[f[1]]) return; const c = chaveFio(f), nA = uso[f[0]] = (uso[f[0]] === undefined ? 0 : uso[f[0]] + 1), nB = uso[f[1]] = (uso[f[1]] === undefined ? 0 : uso[f[1]] + 1); vivos.add(c); if (!feitos.has(c)) { const q = novoCabo(f, k, nA, nB); feitos.set(c, q); if (!primeira && anima && !leve) { q.t.geometry.setDrawRange(0, 0); q.pts.flat().forEach((o) => { o.visible = false; }); nascendo.push({ q, t: -novos * 0.045 }); novos++; } } k++; });
    for (const [c, q] of feitos) if (!vivos.has(c)) { some(q); feitos.delete(c); }
  }
  function some(q) { q.g.traverse((o) => { if (o.userData.fio && o === q.t) o.geometry.dispose(); }); gLig.remove(q.g); const i = nascendo.findIndex((n) => n.q === q); if (i >= 0) nascendo.splice(i, 1); }
  /** O cabo novo é "passado": cresce de um borne até o outro. */
  function crescer(dt) { for (let i = nascendo.length - 1; i >= 0; i--) { const n = nascendo[i]; n.t += dt / 0.6; if (n.t < 0) continue; const e = Math.min(1, n.t), v = 1 - (1 - e) ** 2; n.q.t.geometry.setDrawRange(0, Math.floor(n.q.n / 54 * v) * 54); n.q.pts[0].forEach((o) => { o.visible = true; }); if (e >= 1) { n.q.t.geometry.setDrawRange(0, Infinity); n.q.pts[1].forEach((o) => { o.visible = true; }); nascendo.splice(i, 1); } sujo = sombra = true; } }
  let aceso = null; function acender(f) { const c = f && chaveFio(f); if (c === aceso) return; for (const [k, v] of [[aceso, 0], [c, 1]]) { const q = k && feitos.get(k); if (q) q.t.material = v ? brilho(q.t.userData.cor) : pvc(q.t.userData.cor); } aceso = c; sujo = true; }
  // ponta solta: depois do primeiro borne, o cabo sai dele e acompanha o mouse
  const gSolto = new THREE.Group(); painel.add(gSolto); function soltarPonta() { if (!gSolto.children.length) return; gSolto.traverse((o) => { if (o.geometry && o.userData.solto) o.geometry.dispose(); }); gSolto.clear(); sujo = true; }
  const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ZD + 0.085)), alvoS = new THREE.Vector3();
  function puxar() {
    if (!sel || modo !== 'ligar') return soltarPonta(); const A = pontos[sel], b = sobreId && sobreId !== sel && pontos[sobreId]; if (!raio.ray.intersectPlane(plano, alvoS)) return; soltarPonta(); const cor = corFio(sel, b ? sobreId : sel), a = A.p, fim = b ? b.p.clone() : alvoS.clone(), s = b ? b.s : 0, d = a.distanceTo(fim), z = ZD + 0.1, pts = [a, new THREE.Vector3(a.x, a.y + A.s * 0.018, a.z + 0.002), new THREE.Vector3(a.x, a.y + A.s * 0.03, a.z + 0.018)]; const e = b ? new THREE.Vector3(fim.x, fim.y + s * 0.03, fim.z + 0.018) : fim.clone().add(new THREE.Vector3(0, -0.02, 0.004)); pts.push(pts[2].clone().lerp(e, 0.5).setZ(z).add(new THREE.Vector3(0, -0.02 - d * 0.2, 0)), e); if (b) pts.push(new THREE.Vector3(fim.x, fim.y + s * 0.018, fim.z + 0.002)); pts.push(fim);
    const t = new THREE.Mesh(geoTubo(solta(pts, 44), 0.00132, 9), pvc(cor)); t.userData.solto = true; gSolto.add(t); cabos.ilhos(gSolto, a.x, a.y, a.z, A.s, cor === ANALOG ? 0xf4f4ee : cor); if (b) cabos.ilhos(gSolto, fim.x, fim.y, fim.z, s, cor === ANALOG ? 0xf4f4ee : cor); else cabos.ilhos(gSolto, fim.x, fim.y + 0.003, fim.z, -1, cor === ANALOG ? 0xf4f4ee : cor); sujo = true;
  }

  // ---------------------------------------------------------------- multímetro na mão: acompanha a câmera, com as pontas de prova nos bornes ou o alicate de mA num fio
  const mm = criarMultimetro3D(THREE, K), gM = mm.g, gProva = new THREE.Group(); cena.add(gM, gProva); gM.visible = false; gM.traverse((o) => { o.castShadow = false; }); const posM = { x: 0.74, y: -0.12 }, rig = { a: pontaDeProva(THREE, K, 0xc62828), b: pontaDeProva(THREE, K, 0x1c1e20) }, pinos = { a: pinoBanana(THREE, K, 0xc62828), b: pinoBanana(THREE, K, 0x1c1e20) }, alic = alicateMa(THREE, K), fl = { a: null, b: null }, euler = new THREE.Euler(-0.1, -0.2, 0.03), qE = new THREE.Quaternion().setFromEuler(euler); for (const k of ['a', 'b']) { gProva.add(rig[k].g, pinos[k].g || pinos[k]); fl[k] = new THREE.Mesh(new THREE.BufferGeometry(), pvc(k === 'a' ? 0xc62828 : 0x1c1e20)); fl[k].castShadow = true; gProva.add(fl[k]); } gProva.add(alic.g); gProva.visible = false;
  const lcd = (txt, un, sub, f, max) => { if (mm.mostrar({ txt, un, modo: sub, max }, f)) sujo = true; };
  function porMultimetro() {
    if (modo !== 'medir') return; const d = cam.r * 0.5, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), k = 0.64 * h / 0.176, lim = Math.max(0, 1 - 0.36 * 0.9 / camera.aspect); posM.x = Math.max(-lim, Math.min(lim, posM.x)); posM.y = Math.max(-0.42, Math.min(0.42, posM.y));
    camera.updateMatrixWorld(); gM.position.set(posM.x * h / 2 * camera.aspect, posM.y * h / 2, -d).applyMatrix4(camera.matrixWorld); gM.quaternion.copy(camera.quaternion).multiply(qE); gM.scale.setScalar(k); gM.updateMatrixWorld();
    const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), frente = new THREE.Vector3(0, 0, 1).applyQuaternion(gM.quaternion), Z = new THREE.Vector3(0, 0, 1), mA = !!alicate; alic.g.visible = mA; rig.a.g.visible = rig.b.g.visible = !mA;
    for (const [n, l] of [['a', 1], ['b', -1]]) {
      const bj = gM.localToWorld(mm.jacks[n === 'a' ? 'V' : 'COM'].clone()), pino = pinos[n]; pino.position.copy(bj); pino.quaternion.copy(gM.quaternion); pino.scale.setScalar(k); const sai = gM.localToWorld(mm.jacks[n === 'a' ? 'V' : 'COM'].clone().add(new THREE.Vector3(0, -0.012, 0.0165))); let de, dir, solto = false;
      if (mA) { dir = new THREE.Vector3(0, 0, 1); de = alic.g.position.clone().add(new THREE.Vector3(l * 0.0016, 0, alic.fim)); }
      else { const r = rig[n].g, id = provas[n]; if (id) { const s = pontos[id].s; dir = new THREE.Vector3(l * 0.34, s > 0 ? -0.5 : -0.62, 1).normalize(); r.position.copy(pontos[id].p).add(new THREE.Vector3(0, s * 0.001, 0.0022)); r.scale.setScalar(1); } else { solto = true; dir = new THREE.Vector3(0.1 * l, -1, 0.16).applyQuaternion(gM.quaternion).normalize(); r.position.copy(gM.localToWorld(new THREE.Vector3(-0.062 + l * 0.011, 0.055 - (l > 0 ? 0 : 0.012), 0.012))); r.scale.setScalar(k); } r.quaternion.setFromUnitVectors(Z, dir); de = r.position.clone().addScaledVector(dir, rig[n].fim * r.scale.x); }
      const dist = de.distanceTo(sai), a1 = de.clone().addScaledVector(dir, 0.02 + dist * 0.12), b1 = sai.clone().addScaledVector(cima, -0.05 * k - dist * 0.05), m = a1.clone().lerp(b1, 0.5).addScaledVector(cima, -(solto ? 0.02 * k : 0.02 + dist * 0.12)).addScaledVector(frente, 0.004 * l); fl[n].geometry.dispose(); fl[n].geometry = geoTubo(solta([de.clone().addScaledVector(dir, -0.002), de, a1, m, b1, sai, sai.clone().addScaledVector(cima, 0.002 * k)], 46), 0.0019 * (solto ? k : 1), 10); }
    sombra = true;
  }
  function desenharProvas() { gProva.visible = modo === 'medir'; if (alicate) { const q = feitos.get(chaveFio(alicate)) || feitos.get(chaveFio([alicate[1], alicate[0]])); const an = q && q.pts[0][2]; if (an) { const A = pontos[alicate[0]]; alic.g.position.set(an.position.x, an.position.y + A.s * 0.012, an.position.z); } else alicate = null; } porMultimetro(); sujo = true; }
  function medicao() {
    if (modo !== 'medir' || !S) return; const v = (n, c = 2) => n.toFixed(c).replace('.', ',');
    if (alicate) { const i = api.corrente(alicate, S); lcd(i === null ? '0.00' : i.toFixed(2), 'mA', 'ALICATE', 'pinca', 25); api.medida(i === null ? `Fio ${api.nome(alicate[0])} → ${api.nome(alicate[1])}: este fio não é do laço 4–20 mA.` : `<b>Alicate de mA</b> no fio ${api.nome(alicate[0])} → ${api.nome(alicate[1])}: <b>${v(i)} mA</b>`); return; }
    const A = provas.a, B = provas.b; if (!A || !B) { lcd('0.00', 'V', 'AUTO', 'V='); api.medida(`<b>Multímetro.</b> Clique num borne para a ponta ${A ? '<b>preta</b>' : '<b style="color:#ff8a80">vermelha</b>'}. Ou clique num fio do laço para ler os mA com o alicate.`); return; }
    const a = S.niveis[A], b = S.niveis[B], solto = a == null || b == null, d = solto ? 0 : a - b; lcd(d.toFixed(2), 'V', 'AUTO', 'V='); api.medida(`<b style="color:#ff8a80">${api.nome(A)}</b> − <b>${api.nome(B)}</b> = <b>${v(d)} V</b>${solto ? ' · um dos pontos está sem ligação' : ''}`);
  }

  // ---------------------------------------------------------------- câmera: vistas prontas, girar, mover e aproximar
  const [xa, xb] = larguras.X1, [xc, xd] = larguras.X2, ALVOS = { geral: null, clp: [-0.13, 1.545, 0.08, 0.52, 0, 0.03], x1: [(xa + xb) / 2, 1.555, 0.07, 0.48, 0, 0.05], x2: [(xc + xd) / 2 + 0.02, 1.272, 0.07, 0.52, 0, 0.05], comandos: [xE + LQ / 2, YC + 0.06, PQ, 0.86, 0.12, 0.05] };
  /** Vista do quadro inteiro: com tela larga cabe também a porta aberta, à esquerda. */
  const vistaGeral = () => { const r = 1.5, w = 0.573 * r * Math.max(1, camera.aspect), sobra = alvoP ? Math.max(0, Math.min(0.68, w - 0.84)) : 0; return [CX - sobra / 2, YC, 0.05, r, 0, 0.02]; };
  const cam = { x: CX, y: 1.41, z: 0.05, r: 1.5, az: 0, el: 0.02 }; let alvo = null;
  const porCam = () => { const c = Math.cos(cam.el); camera.position.set(cam.x + cam.r * c * Math.sin(cam.az), cam.y + cam.r * Math.sin(cam.el), cam.z + cam.r * c * Math.cos(cam.az)); camera.near = Math.max(0.02, cam.r * 0.05); camera.updateProjectionMatrix(); camera.lookAt(cam.x, cam.y, cam.z); porMultimetro(); sujo = true; };
  let fEnq = 1; function irPara(x, y, z, r, az, el, ja) { alvo = { x, y, z, r: r * fEnq, az, el }; if (ja) { Object.assign(cam, alvo); alvo = null; porCam(); } }
  const vista = (n, ja) => { if (!(n in ALVOS)) return; if (n !== 'geral') abrirPorta(n !== 'comandos'); vista.atual = n; irPara(...(ALVOS[n] || vistaGeral()), ja); };
  function enquadrar(ids) { const ps = ids.map((i) => pontos[i]).filter(Boolean).map((q) => q.p); if (!ps.length) return; abrirPorta(true); const x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y)), y1 = Math.max(...ps.map((p) => p.y)); vista.atual = null; irPara((x0 + x1) / 2, (y0 + y1) / 2, 0.07, Math.max(0.42, (y1 - y0 + 0.1) * 1.9, (x1 - x0 + 0.1) * 1.95 / Math.max(0.8, camera.aspect)), 0, 0.04); }

  // ---------------------------------------------------------------- mouse e toque
  const raio = new THREE.Raycaster(), pt = new THREE.Vector2(), el = renderer.domElement, v3 = new THREE.Vector3(); el.style.touchAction = 'none'; let gesto = null; const dedos = new Map();
  const mirar = (ev) => { const r = el.getBoundingClientRect(); pt.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); raio.setFromCamera(pt, camera); };
  const borneEm = () => { if (modo === 'ver' || fechada()) return null; let m = null, dm = Infinity; for (const h of raio.intersectObjects(marcadores, false)) { const d = raio.ray.distanceSqToPoint(h.object.getWorldPosition(v3)); if (d < dm) { dm = d; m = h.object; } } return m && m.userData.borne; };
  const fioEm = () => { if (fechada()) return null; const h = raio.intersectObjects(gLig.children, true).find((o) => o.object.userData.fio); return h ? h.object.userData.fio : null; }, botEm = () => { if (angP > 1.2) return null; const h = raio.intersectObjects(visAlvo, false)[0]; return h ? h.object.userData.bot : null; }, q1Em = () => !fechada() && raio.intersectObjects(alavanca.children, false).length > 0;
  function dica(ev, txt) { let d = dica.el; if (!d) { d = dica.el = document.createElement('div'); d.className = 'cv-dica'; host.appendChild(d); } d.hidden = !txt; if (txt) { const r = host.getBoundingClientRect(); d.innerHTML = txt; d.style.left = Math.min(r.width - 230, ev.clientX - r.left + 14) + 'px'; d.style.top = Math.min(r.height - 40, ev.clientY - r.top + 14) + 'px'; } }
  el.addEventListener('pointerdown', (ev) => { dedos.set(ev.pointerId, ev); el.setPointerCapture(ev.pointerId); mirar(ev); if (modo === 'medir' && raio.intersectObject(gM, true).length) { gesto = { t: 'mm', x: ev.clientX, y: ev.clientY }; return; } const b = botEm(); if (b && dedos.size === 1) { gesto = { t: 'bot', b }; api.botao(b, true); return; } gesto = { t: 'cam', x: ev.clientX, y: ev.clientY, mov: 0, bt: ev.button, d: 0 }; });
  el.addEventListener('pointermove', (ev) => {
    if (!gesto) { mirar(ev); const b = borneEm(); if (b !== sobreId) { sobreId = b; sujo = true; } if (sel) puxar(); const f = !b && modo !== 'ver' ? fioEm() : null, bt = !b && !f ? botEm() : null, mmq = modo === 'medir' && !b && raio.intersectObject(gM, true).length > 0, q = !b && !f && !bt && q1Em(); acender(mmq ? null : f); el.style.cursor = mmq ? 'move' : b || f || bt || q ? 'pointer' : 'grab';
      dica(ev, mmq ? 'Multímetro · arraste para mudar de lugar' : b ? (modo === 'medir' ? `<b>${api.nome(b)}</b> · encostar a ponta` : sel && sel !== b ? `Ligar <b>${api.nome(sel)}</b> em <b>${api.nome(b)}</b>` : `<b>${api.nome(b)}</b>`) : f ? `Fio <b>${api.nome(f[0])}</b> → <b>${api.nome(f[1])}</b> · ${modo === 'medir' ? 'clique para o alicate de mA' : 'clique para tirar'}` : bt ? api.nome(bt + ':') : q ? 'Disjuntor Q1' : ''); return; }
    if (gesto.t === 'mm') { posM.x += (ev.clientX - gesto.x) / el.clientWidth * 2; posM.y -= (ev.clientY - gesto.y) / el.clientHeight * 2; gesto.x = ev.clientX; gesto.y = ev.clientY; porMultimetro(); sujo = true; return; }
    if (gesto.t !== 'cam') return; const ant = dedos.get(ev.pointerId); dedos.set(ev.pointerId, ev); alvo = null;
    if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gesto.d) cam.r = Math.min(3.4, Math.max(0.22, cam.r * gesto.d / d)); gesto.d = d; gesto.mov = 99; const k = cam.r * 0.0006; cam.x -= (ev.clientX - ant.clientX) * k * 0.5; cam.y += (ev.clientY - ant.clientY) * k * 0.5; porCam(); return; }
    const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y; gesto.x = ev.clientX; gesto.y = ev.clientY; gesto.mov += Math.abs(dx) + Math.abs(dy); if (gesto.mov < 5) return; dica(ev, '');
    if (gesto.bt === 2 || ev.shiftKey) { cam.az = Math.max(-1.1, Math.min(1.1, cam.az - dx * 0.005)); cam.el = Math.max(-0.5, Math.min(1.1, cam.el + dy * 0.005)); } else { const k = cam.r * 2 * Math.tan(camera.fov * Math.PI / 360) / el.clientHeight; cam.x = Math.max(-0.85, Math.min(0.45, cam.x - dx * k)); cam.y = Math.max(1.0, Math.min(1.82, cam.y + dy * k)); } porCam();
  });
  const fim = (ev) => { dedos.delete(ev.pointerId); const g = gesto; if (dedos.size) return; gesto = null; if (!g) return; if (g.t === 'mm') return; if (g.t === 'bot') { api.botao(g.b, false); return; } if (g.mov >= 5 || ev.type === 'pointercancel') return; mirar(ev); clicar(ev); };
  el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim); el.addEventListener('contextmenu', (ev) => ev.preventDefault()); el.addEventListener('pointerleave', (ev) => { if (!gesto) { sobreId = null; acender(null); soltarPonta(); dica(ev, ''); } });
  el.addEventListener('wheel', (ev) => { ev.preventDefault(); alvo = null; mirar(ev); const r0 = cam.r; cam.r = Math.min(3.4, Math.max(0.22, cam.r * Math.exp(ev.deltaY * 0.0011))); const k = (r0 - cam.r) * Math.tan(camera.fov * Math.PI / 360); cam.x += pt.x * k * camera.aspect; cam.y += pt.y * k; porCam(); }, { passive: false });
  function clicar() {
    const b = borneEm(); if (b) return escolher(b); const f = modo !== 'ver' && fioEm(); if (f) { if (modo === 'medir') { alicate = f; provas.a = provas.b = null; vez = 'a'; desenharProvas(); medicao(); } else { sel = null; soltarPonta(); api.tirar(f); } return; }
    if (q1Em()) return api.fonte(); if (sel) { sel = null; soltarPonta(); api.escolhido(null); sujo = true; }
  }
  function escolher(b) { sujo = true; if (modo === 'medir') { alicate = null; if (provas[vez === 'a' ? 'b' : 'a'] === b) return; provas[vez] = b; if (vez === 'a' && provas.b) provas.b = null; vez = vez === 'a' ? 'b' : 'a'; desenharProvas(); medicao(); return; } if (sel === b) { sel = null; soltarPonta(); api.escolhido(null); return; } if (!sel) { sel = b; api.escolhido(b); return; } const a = sel; sel = null; soltarPonta(); api.escolhido(null); api.ligar(a, b); }

  // ---------------------------------------------------------------- estado, tamanho e desenho
  let chEst = '';
  function atualizar(novo) {
    S = novo; const C = S.clp, ok = S.ligada && !S.curto; ligacoes(); medicao();
    const ch = JSON.stringify([S.ligada, S.curto, C.on, C.run, S.sm, C.b, S.cargas, S.botoes, S.fechado, C.n.IW96, C.n.IW98, C.n.IW100, C.n.IW102, C.n.QW96 > 0, C.n.QW98 > 0]); if (ch === chEst) return; chEst = ch; sujo = true;
    alavanca.rotation.x = S.ligada ? -0.5 : 0.5; visorQ1.material.color.setHex(S.ligada ? 0xc62828 : 0x2e9d48); liga(leds.fonte, ok);
    leds.run.userData.cor = C.run ? CORES_LED.verde : CORES_LED.amarelo; leds.run.material.emissive.setHex(leds.run.userData.cor); liga(leds.run, C.on); leds.I.forEach((l, i) => liga(l, C.on && C.b[`I0.${i}`])); leds.Q.forEach((l, i) => liga(l, C.on && C.b[`Q0.${i}`]));
    const usa = (i) => Object.values(S.diag).some((d) => d.ai === i); leds.ai.forEach((l, i) => { const ruim = C.n[`IW${96 + 2 * i}`] === 32767; l.userData.cor = ruim ? CORES_LED.vermelho : CORES_LED.verde; l.material.emissive.setHex(l.userData.cor); liga(l, S.sm && (!ruim || usa(i))); }); liga(leds.diag, S.sm); leds.aq.forEach((l) => liga(l, S.sm));
    for (const [id, r] of Object.entries(reles)) { liga(r.l, S.cargas[id]); r.arm.position.y = S.cargas[id] ? 0.0135 : 0.0165; } for (const [id, l] of Object.entries(lamps)) { l.m.emissiveIntensity = S.cargas[id] ? 1.5 : 0; l.halo.visible = !!S.cargas[id]; }
    for (const [id, b] of Object.entries(bots)) { const ap = S.fechado[id] !== !!b.d.nf; b.cap.position.z = ap ? -0.0035 : 0; }
  }
  function tamanho() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, leve ? 1 : 1.75)); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const f = Math.max(1, 1.02 / camera.aspect); if (f !== fEnq) { cam.r *= f / fEnq; fEnq = f; } if (vista.atual === 'geral') irPara(...vistaGeral(), true); porCam(); }
  const olho = new ResizeObserver(tamanho); olho.observe(host); let pausado = false, morto = false, t0 = performance.now();
  function quadro(t) { if (morto) return; requestAnimationFrame(quadro); const real = Math.min(0.7, (t - t0) / 1000), dt = Math.min(0.1, real); t0 = t; if (pausado || !host.clientWidth) return; if (alvo) { const k = 1 - Math.exp(-real * 7); let d = 0; for (const c of Object.keys(alvo)) { const e = alvo[c] - cam[c]; d += Math.abs(e); cam[c] += e * k; } if (d < 0.001) { Object.assign(cam, alvo); alvo = null; } porCam(); } if (angP !== alvoP) { const e = alvoP - angP, p = Math.sign(e) * Math.min(Math.abs(e), real * (1.2 + 3.4 * Math.min(1, Math.abs(e)))); angP = Math.abs(e) < 0.01 ? alvoP : angP + p; dobra(); } if (nascendo.length) crescer(real); if (modo === 'medir' && mm.girar(dt)) sujo = true; if (realce.length) sujo = true; if (!sujo) return; desenhar(t / 1000); }
  function desenhar(t = 0) { sujo = false; pintarMarcas(t); if (sombra) { renderer.shadowMap.needsUpdate = true; sombra = false; } renderer.render(cena, camera); jan.desenhar(); }
  angP = ABERTA; dobra(); vista('geral', true); tamanho(); vista('geral', true); requestAnimationFrame(quadro);
  return { destruir: () => { morto = true; jan.el.remove(); olho.disconnect(); renderer.dispose(); el.remove(); }, atualizar, vista, enquadrar, pausa: (v) => { pausado = v; sujo = true; }, desenhar, organizar: (v) => { organizado = v; chLig = ''; if (S) ligacoes(); }, realcar: (ids) => { realce = ids || []; sujo = true; }, largar: () => { sel = null; soltarPonta(); sujo = true; }, porta: (v) => { abrirPorta(v); if (vista.atual === 'geral' || vista.atual === 'comandos') { vista.atual = 'geral'; irPara(...vistaGeral()); } }, portaAberta: () => alvoP > 0, janela: (v) => { if (v && !alvoP) return; jan.abrir(v); }, janelaAberta: jan.aberta, telaJanela: jan.telaDe, telaBotao: () => { const b = Object.values(bots)[0]; if (!b) return null; const p = b.cap.getWorldPosition(new THREE.Vector3()).project(camera), r = el.getBoundingClientRect(); return { id: b.d.id, nf: !!b.d.nf, externo: !!b.d.externo, x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }, tampas: (v) => { gTampas.visible = v; sujo = sombra = true; },
    modo: (m) => { modo = m; sel = null; alicate = null; provas.a = provas.b = null; vez = 'a'; gM.visible = m === 'medir'; if (m !== 'ver' && fechada()) { abrirPorta(true); vista('geral'); } soltarPonta(); desenharProvas(); sombra = true; sujo = true; if (m === 'medir') medicao(); }, telaDe: (id) => { painel.updateWorldMatrix(true, true); const m = marcadores.find((q) => q.userData.borne === id); const p = m.getWorldPosition(new THREE.Vector3()).project(camera), r = el.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }, canvas: el };
}
