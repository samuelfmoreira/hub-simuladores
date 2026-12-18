// Aparelhos do trilho DIN de cima do painel, em escala real: disjuntor Q1, fonte PM 1207 (24 V DC / 2,5 A, 70 mm),
// S7-1200 CPU 1212C DC/DC/DC (90 mm), SM 1221 DI 8x24 VDC (45 mm) e a régua de bornes X1. Carcaças de 100 x 75 mm com os
// ombros chanfrados, tampas dos bornes com os impressos, LEDs de estado e de cada canal, e os fios entrando nos bornes.
// Os fios das entradas só aparecem quando o aluno liga aquele borne na tela de ligação elétrica.
// Modelado por código a partir das medidas do manual, não é o CAD do fabricante.
import * as THREE from 'three';
import { CORES_LED } from './kit3d.js';

const PX = 10000;                                   // os impressos são desenhados a 10 px por milímetro
const VERMELHO = 0xb5281e, AZUL = 0x1b55a8, SINAL = 0x2a2d31, VERDE_AM = 0x4f9d2d, MARROM = 0x6b3f1d;

export function montarAparelhos(K, painel, YD, ZD, Y2, ctx = {}) {
  const { M, malha, caixa, caixaR, cil, plaqueta, textura, led, acende, tubo, mat } = K;
  const corpo = M(0x56636f, { roughness: 0.62 }), porta = M(0x515e6a, { roughness: 0.55 }), fresta = M(0x1c2228, { roughness: 0.8 }), borneMat = M(0x16181a, { roughness: 0.5 });      // cinza-azulado do S7-1200, com bornes pretos
  const TINTA = '#e4e9ed', FUNDO = '#56636f', FUNDO_PORTA = '#515e6a', JANELA = '#262d34';
  let geoBorne = null; const reles = [], pontos = {};          // pontos: onde cada borne recebe fio, para a ligação feita no 3D
  const fios = {}, leds = {}, liga = (o, on) => acende(o, on, 0.9);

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
      caixaR(wF - 0.0006, 0.0228, 0.0018, 0.0012, porta, 0, s * 0.0312, 0.0762, g);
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
    /** Fio com terminal ilhós saindo de um borne e entrando na canaleta. */
    const fio = (cima, i, cor, id, dx = 0) => {
      const s = cima ? 1 : -1, x = xBorne(cima, i), gf = new THREE.Group(); g.add(gf);
      tubo([[x, s * 0.05, 0.046], [x, s * 0.068, 0.047], [x + dx * 0.4, s * 0.09, 0.046], [x + dx, s * 0.112, 0.04], [x + dx, s * 0.128, 0.026]], 0.0011, M(cor, { roughness: 0.45 }), gf, 6);
      cil(0.0013, 0.005, M(0xd9d9d4, { roughness: 0.4 }), x, s * 0.0545, 0.046, 'y', gf, 8);
      if (id) { fios[id] = gf; gf.visible = false; pontos[id] = { p: new THREE.Vector3(g.position.x + x, YD + s * 0.0525, ZD + 0.046), s }; }
      return gf;
    };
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
    for (const [x, cor] of [[-0.009, MARROM], [0.009, AZUL]]) {                                                             // entrada de rede por cima, saída para a fonte por baixo
      tubo([[x, 0.0425, 0.03], [x, 0.07, 0.031], [x, 0.11, 0.038], [x, 0.128, 0.026]], 0.0014, M(cor, { roughness: 0.45 }), q1, 6);
      tubo([[x, -0.0425, 0.03], [x, -0.07, 0.031], [x + 0.004, -0.112, 0.038], [x + 0.004, -0.13, 0.026]], 0.0014, M(cor, { roughness: 0.45 }), q1, 6);
    }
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
  pm.fio(true, 0, MARROM, null, -0.004); pm.fio(true, 1, AZUL, null, -0.004); pm.fio(true, 2, VERDE_AM, null, 0.004);
  pm.fio(false, 0, VERMELHO, 'ps:+', -0.004); pm.fio(false, 2, AZUL, 'ps:-', 0.004);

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
  caixaR(0.03, 0.0118, 0.0012, 0.0012, porta, cpu.xDe(380), cpu.yDe(170), 0.0761, cpu.g); caixa(0.008, 0.0012, 0.0006, fresta, cpu.xDe(380), cpu.yDe(220), 0.0767, cpu.g);   // tampa do Signal Board
  leds.run = cpu.led(CORES_LED.verde, 30, 37, 0.7); leds.erro = cpu.led(CORES_LED.vermelho, 56, 37, 0.7); leds.maint = cpu.led(CORES_LED.amarelo, 82, 37, 0.7); leds.link = cpu.led(CORES_LED.verde, 34, 292); cpu.led(CORES_LED.amarelo, 34, 330);
  leds.I = []; leds.Q = [];
  for (let i = 0; i < 8; i++) leds.I.push(cpu.led(CORES_LED.verde, 330 + i * 62, 37));
  for (let i = 0; i < 6; i++) leds.Q.push(cpu.led(CORES_LED.verde, 330 + i * 62, 307));
  caixaR(0.016, 0.006, 0.014, 0.001, fresta, -0.03, -0.0495, 0.062, cpu.g);                                                    // porta RJ45 embaixo, à esquerda (vazia: a bancada não usa rede)
  cpu.fio(true, 0, VERMELHO, 'clp:L+', -0.003); cpu.fio(true, 1, AZUL, 'clp:M', -0.003); cpu.fio(true, 2, VERDE_AM, null, -0.003); cpu.fio(true, 5, AZUL, 'clp:1M');
  for (let i = 0; i < 8; i++) cpu.fio(true, 6 + i, SINAL, `clp:I${i}`, 0.002);
  cpu.fio(false, 0, VERMELHO, null, -0.002); cpu.fio(false, 1, AZUL, null, -0.002); for (let i = 0; i < 5; i++) cpu.fio(false, 2 + i, SINAL, null, 0.003);

  // ---------------------------------------------------------------- SM 1221 DI 8x24 VDC (encostado na CPU, como no trilho real)
  const sm = modulo(XC + 0.045 + 0.0225, { W: 0.045, cima: ['1M', '.0', '.1', '.2', '.3'], xCima: 120, baixo: ['2M', '4', '5', '6', '7'], xBaixo: 120, tituloBaixo: '24VDC INPUTS',
    topo: (g, W, H) => { fonte(g, 24); g.textAlign = 'right'; g.fillText('SM 1221', W - 14, 60); fonte(g, 17); g.fillText('DI 8x24VDC', W - 14, 90); fonte(g, 13); g.fillText('221-1BF32-0XB0', W - 14, 150); },
    frente: (g, W, H) => { ledImpresso(g, 34, 37, 'DIAG'); fonte(g, 15); g.textAlign = 'left'; g.fillText('DI a', 18, 150); g.textAlign = 'center';
      for (let i = 0; i < 4; i++) { for (const [y, n] of [[130, i], [300, i + 4]]) { g.fillStyle = JANELA; g.fillRect(130 + i * 76 - 13, y - 7, 26, 14); g.fillStyle = TINTA; g.fillText(String(n), 130 + i * 76, y + (y < 200 ? 26 : -22)); } }
      g.globalAlpha = 0.55; g.fillRect(0, 100, W, 1.5); g.fillRect(0, 240, W, 1.5); g.globalAlpha = 1; } });
  leds.diag = sm.led(CORES_LED.verde, 34, 37);
  for (let i = 0; i < 8; i++) leds.I.push(sm.led(CORES_LED.verde, 130 + (i % 4) * 76, i < 4 ? 130 : 300));
  sm.fio(true, 0, VERMELHO, 'sm:1M'); sm.fio(false, 0, VERMELHO, 'sm:2M');
  for (let i = 0; i < 4; i++) { sm.fio(true, 1 + i, SINAL, `sm:I${i}`, 0.002); sm.fio(false, 1 + i, SINAL, `sm:I${i + 4}`, 0.002); }

  // ---------------------------------------------------------------- régua de bornes X1 (passantes de 5,2 mm) com batentes e marcadores
  { const s = new THREE.Shape(); [[0, -0.021], [0.028, -0.021], [0.039, -0.013], [0.045, -0.013], [0.045, 0.013], [0.039, 0.013], [0.028, 0.021], [0, 0.021]].forEach(([d, y], i) => (i ? s.lineTo(-d, y) : s.moveTo(-d, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0048, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.0002, bevelSegments: 1 }); geo.translate(0, 0, -0.0024); geo.rotateY(Math.PI / 2);
    geoBorne = geo;
    const cores = [M(0xb5281e, { roughness: 0.5 }), M(0x1b55a8, { roughness: 0.5 }), M(0x8d9396, { roughness: 0.5 })], marcador = M(0xf4f4ee, { roughness: 0.6 });
    for (let i = 0; i < 22; i++) { const x = 0.03 + i * 0.0052, b = new THREE.Group(); b.position.set(x, YD, ZD); painel.add(b);
      malha(geo, cores[i < 4 ? 0 : i < 8 ? 1 : 2], 0, 0, 0, b); caixa(0.0042, 0.006, 0.0008, marcador, 0, 0, 0.0453, b);
      for (const s2 of [-1, 1]) { cil(0.0017, 0.0012, mat.zinco, 0, s2 * 0.0175, 0.0338, 'z', b, 8).rotation.x = Math.PI / 2 - s2 * 0.63; caixa(0.003, 0.0005, 0.0035, fresta, 0, s2 * 0.0212, 0.014, b); } }
    for (const x of [0.0245, 0.03 + 22 * 0.0052 + 0.0028]) { caixaR(0.008, 0.046, 0.046, 0.001, M(0x5c6266, { roughness: 0.5 }), x, YD, ZD + 0.023, painel); cil(0.0022, 0.002, mat.zinco, x, YD, ZD + 0.0465, 'z', painel, 6); }
    plaqueta(impresso(15, 8, '#f4f4ee', (g, W, H) => { fonte(g, 60, 700); g.textAlign = 'center'; g.fillText('X1', W / 2, H / 2 + 3); }), 0.0075, 0.004, 0.0245, YD + 0.013, ZD + 0.0463, painel);
    for (let i = 0; i < 22; i += 1) { const x = 0.03 + i * 0.0052, cor = i < 4 ? VERMELHO : i < 8 ? AZUL : i % 3 === 0 ? MARROM : i % 3 === 1 ? AZUL : SINAL; const m = M(cor, { roughness: 0.45 });
      if (i % 2 === 0 || i < 8) tubo([[x, YD + 0.021, ZD + 0.014], [x, YD + 0.06, ZD + 0.02], [x, YD + 0.11, ZD + 0.03], [x, YD + 0.128, ZD + 0.02]], 0.0011, m, painel, 6);
      tubo([[x, YD - 0.021, ZD + 0.014], [x, YD - 0.06, ZD + 0.02], [x, YD - 0.112, ZD + 0.03], [x, YD - 0.13, ZD + 0.02]], 0.0011, m, painel, 6); }
  }

  // ---------------------------------------------------------------- trilho de baixo: relés de interface das saídas, contator K1 do motor e régua X2
  { const base = M(0x5d6367, { roughness: 0.55 }), tampa = M(0x9fb4bd, { roughness: 0.15, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(-0.215 + i * 0.0066, Y2, ZD); painel.add(g);                // um relé de 6,2 mm por saída: %Q0.0 a %Q0.4
      caixaR(0.006, 0.09, 0.05, 0.0008, base, 0, 0, 0.025, g); caixaR(0.0056, 0.03, 0.026, 0.0008, tampa, 0, 0.004, 0.063, g).castShadow = false; caixa(0.0036, 0.02, 0.016, M(0x2a2d31, { roughness: 0.4 }), 0, 0.004, 0.06, g);
      caixa(0.0044, 0.007, 0.0006, M(0xf4f4ee), 0, -0.022, 0.0503, g); for (const s2 of [-1, 1]) cil(0.0016, 0.001, mat.zinco, 0, s2 * 0.038, 0.0502, 'z', g, 8);
      reles.push(led(CORES_LED.verde, 0.0009, 0, 0.026, 0.0504, g, 'barra'));
      tubo([[0, 0.045, 0.03], [0, 0.1, 0.032], [0.002, 0.2, 0.04], [0.002, 0.232, 0.026]], 0.0011, M(SINAL, { roughness: 0.45 }), g, 6); tubo([[0, -0.045, 0.03], [0, -0.1, 0.032], [0.002, -0.2, 0.04], [0.002, -0.228, 0.026]], 0.0011, M(i === 0 ? MARROM : AZUL, { roughness: 0.45 }), g, 6); }
    plaqueta(impresso(34, 6, '#f4f4ee', (g, W, H) => { fonte(g, 34, 700); g.textAlign = 'center'; g.fillText('K10 … K14  ·  %Q0.0 a %Q0.4', W / 2, H / 2 + 2, W - 10); }), 0.034, 0.006, -0.2018, Y2 + 0.053, ZD + 0.004, painel);
    const k = new THREE.Group(); k.position.set(-0.125, Y2, ZD); painel.add(k);                                                       // contator tripolar de 45 mm
    caixaR(0.045, 0.058, 0.04, 0.002, M(0x3b4044, { roughness: 0.5 }), 0, 0, 0.02, k); caixaR(0.045, 0.074, 0.022, 0.002, M(0x8a9093, { roughness: 0.5 }), 0, 0, 0.05, k); caixaR(0.03, 0.03, 0.012, 0.002, M(0x2b2f33, { roughness: 0.45 }), 0, 0, 0.066, k);
    for (const x of [-0.015, 0, 0.015]) for (const s2 of [-1, 1]) { cil(0.003, 0.0016, fresta, x, s2 * 0.0285, 0.0612, 'z', k, 12); cil(0.0024, 0.0016, mat.zinco, x, s2 * 0.0285, 0.0608, 'z', k, 6); caixa(0.008, 0.0006, 0.006, fresta, x, s2 * 0.0372, 0.05, k);
      tubo([[x, s2 * 0.037, 0.05], [x, s2 * 0.1, 0.05], [x, s2 * 0.2, 0.042], [x, s2 * 0.23, 0.026]], 0.0016, M(0x17191b, { roughness: 0.45 }), k, 6); }
    plaqueta(impresso(14, 7, '#f0d000', (g, W, H) => { fonte(g, 52, 700); g.textAlign = 'center'; g.fillText('K1', W / 2, H / 2 + 2); }), 0.014, 0.007, 0, 0.0255, 0.0612, k);
    reles.k1 = caixaR(0.012, 0.008, 0.004, 0.001, M(0x17191b, { roughness: 0.4 }), 0, 0, 0.0735, k);
    const cores = [M(0x8d9396, { roughness: 0.5 }), M(0x4f9d2d, { roughness: 0.5 })], marcador = M(0xf4f4ee, { roughness: 0.6 });
    for (let i = 0; i < 16; i++) { const x = 0.0 + i * 0.0052, b = new THREE.Group(); b.position.set(x, Y2, ZD); painel.add(b); malha(geoBorne, cores[i % 4 === 3 ? 1 : 0], 0, 0, 0, b); caixa(0.0042, 0.006, 0.0008, marcador, 0, 0, 0.0453, b);
      for (const s2 of [-1, 1]) cil(0.0017, 0.0012, mat.zinco, 0, s2 * 0.0175, 0.0338, 'z', b, 8).rotation.x = Math.PI / 2 - s2 * 0.63;
      const m = M(i % 4 === 3 ? VERDE_AM : i % 4 === 0 ? MARROM : 0x17191b, { roughness: 0.45 }); tubo([[x, Y2 + 0.021, ZD + 0.014], [x, Y2 + 0.08, ZD + 0.02], [x, Y2 + 0.2, ZD + 0.03], [x, Y2 + 0.23, ZD + 0.02]], 0.0012, m, painel, 6); tubo([[x, Y2 - 0.021, ZD + 0.014], [x, Y2 - 0.08, ZD + 0.02], [x, Y2 - 0.2, ZD + 0.03], [x, Y2 - 0.228, ZD + 0.02]], 0.0012, m, painel, 6); }
    for (const x of [-0.0055, 16 * 0.0052 + 0.0028]) caixaR(0.008, 0.046, 0.046, 0.001, M(0x5c6266, { roughness: 0.5 }), x, Y2, ZD + 0.023, painel);
    plaqueta(impresso(15, 8, '#f4f4ee', (g, W, H) => { fonte(g, 60, 700); g.textAlign = 'center'; g.fillText('X2', W / 2, H / 2 + 3); }), 0.0075, 0.004, -0.0055, Y2 + 0.013, ZD + 0.0463, painel);
  }

  // ---------------------------------------------------------------- ligação feita no 3D: pontas dos cabos dos sensores, marcadores dos bornes e os fios ponto a ponto
  const COR_FIO = { bn: 0x6b3f1d, bu: 0x1b55a8, bk: 0x17181a, wh: 0xe9e9e4, ebn: 0x6b3f1d, ebu: 0x1b55a8 }, ilhos = M(0xd9d9d4, { metalness: 0.9, roughness: 0.3 });
  const gPontas = new THREE.Group(), gLig = new THREE.Group(), gMarc = new THREE.Group(); painel.add(gPontas, gLig, gMarc); gMarc.visible = false;
  const matAlvo = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });      // área de clique maior que o ponto desenhado
  const marcadores = [], branco = M(0xf4f4ee, { roughness: 0.5 }); let organizado = true, modoLigar = false, sel = null, chavePontas = '', chaveLig = '', estNotas = [];
  function marcador(id, p) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), matAlvo), pt = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 14, 10), new THREE.MeshBasicMaterial({ color: 0x35b6ff, transparent: true, opacity: 0.85, depthWrite: false })); m.add(pt); m.position.copy(p); m.userData.borne = id; m.userData.pt = pt; gMarc.add(m); marcadores.push(m); return m; }
  for (const id of Object.keys(pontos)) marcador(id, pontos[id].p.clone().add(new THREE.Vector3(0, pontos[id].s * 0.002, 0.004)));
  { caixaR(0.125, 0.012, 0.01, 0.002, M(0x5c6266, { roughness: 0.5 }), 0.213, YD - 0.1, ZD + 0.03, painel);                    // pente que segura as pontas dos cabos dos sensores
    plaqueta(impresso(128, 9, '#f4f4ee', (g, W, H) => { fonte(g, 46, 700); g.textAlign = 'center'; g.fillStyle = '#16181a'; g.fillText('CABOS DOS SENSORES  E1  ·  E2  ·  E3  ·  E4', W / 2, H / 2 + 3, W - 20); }), 0.125, 0.009, 0.213, YD - 0.114, ZD + 0.0356, painel); }
  /** Pontas soltas dos cabos: um fio de cada cor por sensor instalado, com terminal ilhós, saindo da canaleta. */
  function pontas(S) {
    const ch = S.est.map((e) => (e ? e.id : '')).join('|'); if (ch === chavePontas) return; chavePontas = ch; chaveLig = '';
    gPontas.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gPontas.clear(); estNotas.forEach((n) => { n.element.remove(); painel.remove(n); }); estNotas = [];
    for (let i = marcadores.length - 1; i >= 0; i--) if (marcadores[i].userData.borne[0] === 's' && marcadores[i].userData.borne[1] !== 'm') { gMarc.remove(marcadores[i]); marcadores.splice(i, 1); }
    for (const id of Object.keys(pontos)) if (id[0] === 's' && id[1] !== 'm') delete pontos[id];
    S.est.forEach((e, n) => {
      if (!e) return; const sm = ctx.sensor(e.id), xc = 0.168 + n * 0.03, x0 = xc - (sm.fios.length - 1) * 0.00275;
      sm.fios.forEach((f, k) => { const x = x0 + k * 0.0055, y = YD - 0.078, z = ZD + 0.036, id = `s${n + 1}:${f.t}`, cor = M(COR_FIO[f.t] || 0x777777, { roughness: 0.45 }), gq = new THREE.Group(); gPontas.add(gq);
        tubo([[x, YD - 0.128, ZD + 0.02], [x, YD - 0.112, ZD + 0.034], [x, YD - 0.094, z], [x, y - 0.006, z]], 0.0012, cor, gq, 6); cil(0.0014, 0.005, cor, x, y - 0.0035, z, 'y', gq, 10); cil(0.0008, 0.007, ilhos, x, y + 0.0025, z, 'y', gq, 8);
        pontos[id] = { p: new THREE.Vector3(x, y + 0.004, z), s: 0, cor: COR_FIO[f.t], g: gq, m: marcador(id, new THREE.Vector3(x, y + 0.004, z + 0.002)) }; });
      if (ctx.rotulo) estNotas[n] = ctx.rotulo('', xc, YD - 0.05 + (n % 2) * 0.022, ZD + 0.05, painel, 'nota-lig');
    });
  }
  const mesmo = (f, a, b) => (f[0] === a && f[1] === b) || (f[0] === b && f[1] === a), deFabrica = (f) => (ctx.fabrica || []).some((q) => mesmo(q, f[0], f[1]));
  /** Fios que o aluno fez: um arco pela frente dos aparelhos, de ponta a ponta. */
  function ligacoes(S) {
    const ch = S.fios.map((f) => f.join('>')).join('|') + chavePontas; if (ch === chaveLig) return; chaveLig = ch;
    gLig.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gLig.clear(); let k = 0;
    for (const id of Object.keys(pontos)) if (pontos[id].g) { pontos[id].g.visible = true; pontos[id].m.visible = true; }
    for (const f of S.fios) { const A = pontos[f[0]], B = pontos[f[1]]; if (!A || !B || deFabrica(f)) continue;
      if (organizado) {                                                              // fio roteado: some da ponta solta, corre por dentro da canaleta e aparece só na chegada ao borne, com anilha de identificação
        const corO = A.cor !== undefined ? A.cor : B.cor !== undefined ? B.cor : [f[0], f[1]].includes('ps:+') ? VERMELHO : [f[0], f[1]].includes('ps:-') ? AZUL : SINAL, mo = M(corO, { roughness: 0.45 });
        for (const P of [A, B]) { if (P.s === 0) { P.g.visible = false; P.m.visible = false; continue; } const x = P.p.x, s2 = P.s;
          const t = tubo([[x, YD + s2 * 0.0525, ZD + 0.046], [x, YD + s2 * 0.068, ZD + 0.047], [x + 0.001, YD + s2 * 0.09, ZD + 0.046], [x + 0.002, YD + s2 * 0.112, ZD + 0.04], [x + 0.002, YD + s2 * 0.128, ZD + 0.026]], 0.0012, mo, gLig, 6); t.userData.fio = f;
          cil(0.0013, 0.005, ilhos, x, YD + s2 * 0.0545, ZD + 0.046, 'y', gLig, 8); cil(0.0019, 0.007, branco, x, YD + s2 * 0.0665, ZD + 0.047, 'y', gLig, 10).userData.fio = f; }
        continue;
      }
      const fora = (P) => (P.s === 0 ? new THREE.Vector3(P.p.x, P.p.y + 0.014, P.p.z + 0.016) : new THREE.Vector3(P.p.x, P.p.y + P.s * 0.03, P.p.z + 0.012)), a1 = fora(A), b1 = fora(B), zf = ZD + 0.118 + (k++ % 6) * 0.004;
      const cor = A.cor !== undefined ? A.cor : B.cor !== undefined ? B.cor : [f[0], f[1]].includes('ps:+') ? VERMELHO : [f[0], f[1]].includes('ps:-') ? AZUL : SINAL;
      const t = tubo([A.p, a1, new THREE.Vector3(a1.x * 0.75 + b1.x * 0.25, a1.y, zf), new THREE.Vector3(a1.x * 0.25 + b1.x * 0.75, b1.y, zf), b1, B.p].map((v) => [v.x, v.y, v.z]), 0.0012, M(cor, { roughness: 0.45 }), gLig, 8); t.userData.fio = f; }
  }
  const pinta = (m, cor, op) => { const pt = m.userData.pt; pt.material.color.setHex(cor); pt.material.opacity = op; pt.scale.setScalar(cor === 0x35b6ff ? 1 : 1.6); };
  /** Liga ou desliga o modo de ligação no 3D (mostra os marcadores dos bornes). */
  /** Fios roteados pela canaleta (true) ou soltos pela frente, de ponta a ponta (false). */
  function organizar(v) { organizado = v; chaveLig = ''; }
  function ligar(v) { modoLigar = v; gMarc.visible = v; sel = null; for (const m of marcadores) pinta(m, 0x35b6ff, 0.85); }
  const v3 = new THREE.Vector3();
  function maisPerto(raio, lista) { let melhor = null, dm = Infinity; for (const h of raio.intersectObjects(lista)) { const d = raio.ray.distanceSqToPoint(h.object.getWorldPosition(v3)); if (d < dm) { dm = d; melhor = h.object; } } return melhor; }
  /** Passou o mouse: devolve a dica (texto e malha) ou null. */
  function sobre(raio) {
    if (!modoLigar) return null; const m = maisPerto(raio, marcadores.filter((q) => q.visible));
    for (const q of marcadores) if (q.userData.borne !== sel) pinta(q, q === m ? 0xffb020 : 0x35b6ff, q === m ? 1 : 0.85);
    if (modoMedir) { const h = raio.intersectObjects(alvosMed)[0]; if (h) return { m: h.object, ponto: h.point, t: h.object.userData.medidor ? 'Multímetro · <b>arraste</b> para mudar de lugar' : `Ponta de prova <b>${pr[h.object.userData.prova].nome}</b> · <b>arraste</b> até um ponto azul` }; return m ? { m, t: `<b>${ctx.nome(m.userData.borne)}</b> · clique para encostar a ponta ${!pr.a.id || pr.b.id ? 'vermelha' : 'preta'}` } : null; }
    if (m) return { m, t: sel && sel !== m.userData.borne ? `Ligar <b>${ctx.nome(sel)}</b> em <b>${ctx.nome(m.userData.borne)}</b> · clique` : sel ? `<b>${ctx.nome(sel)}</b> · clique de novo para soltar` : `<b>${ctx.nome(m.userData.borne)}</b> · clique para puxar um fio daqui` };
    const h = raio.intersectObjects(gLig.children)[0]; return h ? { m: h.object, ponto: h.point, t: `Fio de <b>${ctx.nome(h.object.userData.fio[0])}</b> a <b>${ctx.nome(h.object.userData.fio[1])}</b> · clique para tirar` } : null;
  }
  /** Clique no modo de ligação: escolhe o primeiro ponto, depois o segundo (faz o fio); clique num fio tira. Devolve true se tratou. */
  function clique(raio) {
    if (!modoLigar) return false; const m = maisPerto(raio, marcadores.filter((q) => q.visible));
    if (modoMedir) { if (!m) return false; const id = m.userData.borne, k = !pr.a.id || pr.b.id ? 'a' : 'b'; if (pr[k === 'a' ? 'b' : 'a'].id === id) return true; pr[k].id = id; pr[k].solta = true; return true; }
    if (m) { const id = m.userData.borne; if (!sel) { sel = id; pinta(m, 0xff6a00, 1); } else if (sel === id) { sel = null; pinta(m, 0x35b6ff, 0.85); } else { const a = sel; sel = null; for (const q of marcadores) pinta(q, 0x35b6ff, 0.85); ctx.enviar({ cmd: 'fio', a, b: id }); } return true; }
    const h = raio.intersectObjects(gLig.children)[0]; if (h) { ctx.enviar({ cmd: 'tirarFio', a: h.object.userData.fio[0], b: h.object.userData.fio[1] }); return true; }
    if (sel) { sel = null; for (const q of marcadores) pinta(q, 0x35b6ff, 0.85); return true; }
    return false;
  }

  // ---------------------------------------------------------------- multímetro pendurado no trilho, com as pontas de prova que o aluno encosta nos bornes
  const gM = new THREE.Group(); gM.position.set(0.215, YD + 0.036, ZD + 0.012); painel.add(gM);
  const cvM = document.createElement('canvas'); cvM.width = 256; cvM.height = 104; const txM = new THREE.CanvasTexture(cvM); txM.colorSpace = THREE.SRGBColorSpace;
  { const capa = M(0xe2ac00, { roughness: 0.7 }), frente = M(0x24272a, { roughness: 0.45 });
    caixaR(0.08, 0.152, 0.034, 0.009, capa, 0, 0, 0.017, gM); caixaR(0.068, 0.14, 0.004, 0.005, frente, 0, 0, 0.0345, gM); caixa(0.03, 0.02, 0.012, capa, 0, 0.08, 0.004, gM);
    caixaR(0.058, 0.03, 0.002, 0.002, M(0x101214, { roughness: 0.3 }), 0, 0.046, 0.0362, gM); const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.0212), new THREE.MeshBasicMaterial({ map: txM })); lcd.position.set(0, 0.046, 0.0374); gM.add(lcd);
    cil(0.019, 0.004, M(0x3a3e42, { roughness: 0.5 }), 0, -0.006, 0.0372, 'z', gM, 40); cil(0.013, 0.008, M(0x17191b, { roughness: 0.4 }), 0, -0.006, 0.0392, 'z', gM, 32); caixa(0.003, 0.014, 0.003, M(0xf4f4ee), 0, -0.001, 0.0438, gM);
    plaqueta(impresso(60, 12, '#24272a', (g, W, H) => { g.fillStyle = '#f4f4ee'; fonte(g, 44, 700); g.textAlign = 'center'; g.fillText('V ⎓', W / 2, 60); fonte(g, 30); g.textAlign = 'left'; g.fillText('OFF', 40, 60); g.textAlign = 'right'; g.fillText('Ω', W - 60, 60); }), 0.06, 0.012, 0, 0.021, 0.0367, gM);
    for (const [x, cor, t] of [[-0.016, 0x16181a, 'COM'], [0.016, 0xc62828, 'V Ω']]) { cil(0.0062, 0.003, M(cor, { roughness: 0.4 }), x, -0.052, 0.037, 'z', gM, 24); cil(0.0024, 0.004, fresta, x, -0.052, 0.0376, 'z', gM, 16); }
    plaqueta(impresso(60, 8, '#24272a', (g, W, H) => { g.fillStyle = '#f4f4ee'; fonte(g, 34, 700); g.textAlign = 'center'; g.fillText('COM', W / 2 - 160, 44); g.fillText('V Ω', W / 2 + 160, 44); }), 0.06, 0.008, 0, -0.064, 0.0367, gM); }
  const gProvas = new THREE.Group(); painel.add(gProvas); let modoMedir = false, chaveMed = '', chaveLcd = '', pego = null;
  // cada ponta de prova: id do borne onde está encostada (ou null), posição da ponta quando está solta e se já saiu do descanso ao lado do aparelho
  const pr = { a: { id: null, p: new THREE.Vector3(), solta: false, cor: 0xc62828, lado: 1, nome: 'vermelha' }, b: { id: null, p: new THREE.Vector3(), solta: false, cor: 0x1c1e20, lado: -1, nome: 'preta' } }, alvosMed = [];
  const invM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), dirProva = (lado) => new THREE.Vector3(lado * 0.3, -0.42, 1).normalize();
  const pegaM = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.156, 0.04), invM); pegaM.position.set(0, 0, 0.018); pegaM.userData.medidor = true; gM.add(pegaM);
  function lcdMostrar(txt, sub) {
    const k = txt + '|' + sub; if (k === chaveLcd) return; chaveLcd = k; const g = cvM.getContext('2d');
    g.fillStyle = txt === null ? '#5f685c' : '#b4c2a4'; g.fillRect(0, 0, 256, 104); if (txt !== null) { g.fillStyle = '#16181a'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = '700 70px Consolas, "Courier New", monospace'; g.fillText(txt, 196, 58); g.font = '700 26px Arial'; g.textAlign = 'left'; g.fillText('V', 204, 70); g.font = '700 15px Arial'; g.fillText('DC', 204, 40); g.fillText(sub, 12, 16); }
    txM.needsUpdate = true;
  }
  lcdMostrar(null, '');
  /** Desenha uma ponta de prova (k = 'a' vermelha, 'b' preta) com o cabo maleável até o borne do multímetro. */
  function prova(k) {
    const q = pr[k], p = q.id && pontos[q.id] ? pontos[q.id].p : q.p, g = new THREE.Group(), dir = dirProva(q.lado); g.position.copy(p).add(new THREE.Vector3(0, 0, 0.003)); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); gProvas.add(g);
    const m = M(q.cor, { roughness: 0.45 }); cil(0.0009, 0.02, mat.inox, 0, 0, 0.01, 'z', g, 10); cil(0.0028, 0.012, m, 0, 0, 0.026, 'z', g, 14); cil(0.0072, 0.003, m, 0, 0, 0.034, 'z', g, 20); cil(0.0048, 0.078, m, 0, 0, 0.074, 'z', g, 18); cil(0.0036, 0.012, M(0x16181a, { roughness: 0.6 }), 0, 0, 0.119, 'z', g, 14);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), invM); h.rotation.x = Math.PI / 2; h.position.z = 0.07; h.userData.prova = k; g.add(h); alvosMed.push(h);
    const fim = g.position.clone().addScaledVector(dir, 0.125), jack = gM.position.clone().add(new THREE.Vector3(q.lado > 0 ? 0.016 : -0.016, -0.052, 0.04)), dist = fim.distanceTo(jack), meio = fim.clone().lerp(jack, 0.5).add(new THREE.Vector3(0, -Math.max(0.03, 0.14 - dist * 0.25), 0.05 + dist * 0.08));
    tubo([[fim.x, fim.y, fim.z], [fim.x + dir.x * 0.03, fim.y + dir.y * 0.03 - 0.01, fim.z + 0.03], [meio.x, meio.y, meio.z], [jack.x, jack.y - 0.03, jack.z + 0.04], [jack.x, jack.y - 0.004, jack.z + 0.012], [jack.x, jack.y, jack.z]], 0.0016, m, gProvas, 10);
    cil(0.0036, 0.016, m, jack.x, jack.y, jack.z + 0.006, 'z', gProvas, 14);
  }
  function refazerProvas() {
    gProvas.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gProvas.clear(); alvosMed.length = 0; alvosMed.push(pegaM);
    for (const k of ['a', 'b']) { const q = pr[k]; if (q.id && !pontos[q.id]) q.id = null; if (!q.id && !q.solta) q.p.copy(gM.position).add(new THREE.Vector3(q.lado * 0.022 - 0.012, -0.098, 0.004)); prova(k); }
  }
  function medicao(S) {
    if (!modoMedir) return; const f = (v) => v.x.toFixed(4) + v.y.toFixed(4), ch = `${pr.a.id}|${pr.b.id}|${f(pr.a.p)}|${f(pr.b.p)}|${f(gM.position)}`;
    if (ch !== chaveMed) { chaveMed = ch; refazerProvas(); }
    let html; const A = pr.a.id, B = pr.b.id;
    if (!A || !B) { lcdMostrar('0.0', 'AUTO'); html = `<b>Multímetro em V DC.</b> Arraste a <b style="color:#ff7a70">ponta vermelha</b> e a <b>ponta preta</b> até os pontos azuis (ou clique num ponto). Arraste o aparelho para onde quiser. ${A ? `Vermelha em ${ctx.nome(A)}.` : ''} ${B ? `Preta em ${ctx.nome(B)}.` : ''}`; }
    else { const va = S.niveis[A], vb = S.niveis[B], solto = va === null || va === undefined || vb === null || vb === undefined, v = solto ? 0 : va - vb;
      lcdMostrar(v.toFixed(1), 'AUTO'); html = `<b style="color:#ff7a70">${ctx.nome(A)}</b> − <b>${ctx.nome(B)}</b> = <b style="font-size:16px">${v.toFixed(1).replace('.', ',')} V</b>${solto ? ' · um dos pontos está sem ligação (flutuando)' : ''}<br>Arraste as pontas para medir em outro lugar.`; }
    if (html !== medicao.h) { medicao.h = html; if (ctx.medida) ctx.medida(html); }
  }
  /** Liga ou desliga o multímetro no 3D. */
  function medir(v) { modoMedir = v; for (const k of ['a', 'b']) { pr[k].id = null; pr[k].solta = false; } chaveMed = ''; medicao.h = ''; pego = null; gProvas.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gProvas.clear(); alvosMed.length = 0; if (!v) lcdMostrar(null, ''); }
  // arrastar o multímetro e as pontas de prova pelo painel
  const planoW = new THREE.Plane(), nW = new THREE.Vector3(), pW = new THREE.Vector3(), hitW = new THREE.Vector3();
  function noPainel(raio, z) { painel.updateWorldMatrix(true, false); nW.set(0, 0, 1).transformDirection(painel.matrixWorld); pW.set(0, 0, z).applyMatrix4(painel.matrixWorld); planoW.setFromNormalAndCoplanarPoint(nW, pW); return raio.ray.intersectPlane(planoW, hitW) ? painel.worldToLocal(hitW.clone()) : null; }
  const Z_MAO = ZD + 0.066, MAO = 0.07;                                              // a mão segura a ponta de prova pelo meio do cabo dela
  function pegar(raio) {
    if (!modoMedir) return false; const h = raio.intersectObjects(alvosMed)[0]; if (!h) return false;
    if (h.object.userData.medidor) { const q = noPainel(raio, gM.position.z); if (!q) return false; pego = { tipo: 'm', dx: gM.position.x - q.x, dy: gM.position.y - q.y }; }
    else { const k = h.object.userData.prova, q = pr[k]; if (q.id && pontos[q.id]) q.p.copy(pontos[q.id].p); q.id = null; q.solta = true; pego = { tipo: 'p', k, perto: null }; }
    return true;
  }
  function arrastar(raio) {
    if (!pego) return;
    if (pego.tipo === 'm') { const q = noPainel(raio, gM.position.z); if (q) { gM.position.x = Math.max(-0.29, Math.min(0.29, q.x + pego.dx)); gM.position.y = Math.max(0.98, Math.min(1.7, q.y + pego.dy)); } return; }
    const q = noPainel(raio, Z_MAO); if (!q) return; const P = pr[pego.k], d = dirProva(P.lado); P.p.set(q.x - d.x * MAO, q.y - d.y * MAO, Z_MAO - d.z * MAO);
    // o ponto azul mais perto da mão (medido contra o raio do mouse, para não depender da profundidade de cada borne): a ponta "gruda" nele
    let perto = null, dm = 0.012 * 0.012; for (const m of marcadores) { if (!m.visible || !pontos[m.userData.borne]) continue; const w = painel.localToWorld(pontos[m.userData.borne].p.clone().addScaledVector(d, MAO)), d2 = raio.ray.distanceSqToPoint(w); if (d2 < dm) { dm = d2; perto = m; } }
    pego.perto = perto; if (perto) P.p.copy(pontos[perto.userData.borne].p); for (const m of marcadores) pinta(m, m === perto ? 0xff6a00 : 0x35b6ff, m === perto ? 1 : 0.85);
  }
  function soltar() { if (!pego) return; if (pego.tipo === 'p' && pego.perto) pr[pego.k].id = pego.perto.userData.borne; for (const m of marcadores) pinta(m, 0x35b6ff, 0.85); pego = null; }
  /** Para os testes automáticos: onde segurar (coordenadas do painel) o medidor, uma ponta, ou a ponta para ela encostar num borne. */
  const pontoDePega = (o, id) => (o === 'm' ? gM.position.clone().add(new THREE.Vector3(0, 0.06, 0.036)) : (id ? pontos[id].p : (pr[o].id ? pontos[pr[o].id].p : pr[o].p)).clone().addScaledVector(dirProva(pr[o].lado), MAO));

  /** Atualiza LEDs, alavanca do disjuntor, relés e os fios conforme o estado que vem do servidor. */
  function atualizar(S) {
    const C = S.clp, ok = S.fonte.ligada && !S.fonte.curto;
    alavanca.rotation.x = S.fonte.ligada ? -0.5 : 0.5; visorQ1.material.color.setHex(S.fonte.ligada ? 0xc62828 : 0x2e9d48);
    liga(leds.fonte, ok);
    leds.run.userData.cor = C.run ? CORES_LED.verde : CORES_LED.amarelo; leds.run.material.emissive.setHex(leds.run.userData.cor); liga(leds.run, C.on); liga(leds.diag, C.on);
    leds.I.forEach((l, i) => liga(l, C.on && C.I[i])); leds.Q.forEach((l, i) => liga(l, C.on && C.Q[i]));
    reles.forEach((l, i) => liga(l, C.on && C.Q[i])); reles.k1.position.z = C.on && C.Q[0] ? 0.0715 : 0.0735;
    pontas(S); ligacoes(S); medicao(S);
    S.est.forEach((e, n) => { const o = estNotas[n]; if (!o || !e) return; o.visible = modoLigar; const t = `<b>E${n + 1}</b> ${e.dica.txt}`; if (o.element.dataset.t !== t) { o.element.dataset.t = t; o.element.innerHTML = t; o.element.className = 'rotulo nota-lig ' + e.dica.nivel; } });
    const chave = S.rev; if (chave === atualizar.rev) return; atualizar.rev = chave;
    // os trechos que entram na canaleta ficam para os fios de fábrica e para os que não têm as duas pontas no painel; o resto aparece de ponta a ponta
    const usados = new Set(); for (const f of S.fios) if (deFabrica(f) || !pontos[f[0]] || !pontos[f[1]]) { usados.add(f[0]); usados.add(f[1]); }
    for (const id of Object.keys(fios)) fios[id].visible = usados.has(id);
  }
  /** Realidade virtual: encosta a próxima ponta (vermelha, depois a preta) no borne id, como o clique no borne. Devolve 'a', 'b' ou null. */
  function pontaEm(id) { if (!modoMedir || !pontos[id]) return null; const k = !pr.a.id || pr.b.id ? 'a' : 'b'; if (pr[k === 'a' ? 'b' : 'a'].id === id) return null; pr[k].id = id; pr[k].solta = true; return k; }
  /** Realidade virtual: pinta de laranja o ponto que o olhar está mirando (null apaga). */
  function realcar(id) { if (realcar.id === id) return; realcar.id = id; for (const m of marcadores) pinta(m, m.userData.borne === id ? 0xffb020 : 0x35b6ff, m.userData.borne === id ? 1 : 0.85); }
  const proximaPonta = () => (!pr.a.id || pr.b.id ? 'vermelha' : 'preta'), pontasEm = () => [pr.a.id, pr.b.id];
  /** Realidade virtual: onde está o visor do multímetro (no mundo), para a etiqueta da leitura. */
  const medidorEm = () => gM.localToWorld(new THREE.Vector3(0, 0.046, 0.04));
  const medidorCorpo = () => gM.localToWorld(new THREE.Vector3(0, 0, 0.03));       /* no óculos, olhar o multímetro pega ou guarda */
  return { atualizar, alvos: alavanca.children, centro: XC + 0.01, ligar, organizar, medir, pegar, arrastar, soltar, pontoDePega, sobre, clique, marcadores, modoLigar: () => modoLigar, pontaEm, realcar, proximaPonta, pontasEm, medidorEm, medidorCorpo };
}
