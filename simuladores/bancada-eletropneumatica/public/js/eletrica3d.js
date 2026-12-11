// Módulos elétricos da bancada em 3D: placas frontais de alumínio com bornes de segurança de 4 mm e a simbologia
// impressa (padrão dos módulos didáticos de eletropneumática), fonte de 24 Vcc, o S7-1200 CPU 1212C num módulo de
// treinamento com as E/S levadas a bornes, botoeiras, relés, relé de tempo, sinalização e o multímetro.
// O desenho do S7-1200 segue o da Bancada de sensores do HUB (carcaça de 90 × 100 × 75 mm com os ombros chanfrados).
import * as THREE from 'three';
import { montagem } from './pecas3d.js';

const PXMM = 6;                                       // impressos a 6 px por milímetro
const COR_BORNE = (id) => (/(:\+|:L\+|:3L\+|:BN)$/.test(id) ? 'vermelho' : /(:-|:M|:1M|:3M|:BU)$/.test(id) ? 'azul' : 'preto');

export function criarEletrica(K, PC) {
  const { M, malha, caixa, caixaR, cil, torno, plaqueta, textura, led, acende, mat } = K, m = PC.m;
  const placaMat = M(0xd9dcdc, { metalness: 0.55, roughness: 0.42 }), caixaMat = M(0x3c4146, { roughness: 0.6 });

  /** Placa de módulo: w × h, com o impresso desenhado em milímetros (origem no canto de cima, à esquerda). */
  function placa(w, h, titulo, desenha) {
    const { g, parte, ponto } = montagem(K);
    const t = textura((c, W, H) => {
      c.scale(PXMM, PXMM); const wm = w * 1000, hm = h * 1000; c.fillStyle = '#d9dcdc'; c.fillRect(0, 0, wm, hm);
      for (let i = 0; i < 400; i++) { const v = K.rnd() > 0.5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},0.035)`; c.fillRect(0, K.rnd() * hm, wm, 0.3); }
      c.fillStyle = '#12161a'; c.strokeStyle = '#12161a'; c.lineWidth = 0.8; c.textBaseline = 'middle'; c.textAlign = 'center';
      c.fillRect(0, 0, wm, 9); c.fillStyle = '#ffffff'; c.font = '700 5.2px Arial'; c.fillText(titulo, wm / 2, 4.8, wm - 6); c.fillStyle = '#12161a'; c.strokeRect(1, 10.5, wm - 2, hm - 12);
      desenha(c, wm, hm);
    }, Math.round(w * 1000 * PXMM), Math.round(h * 1000 * PXMM));
    parte('Placa do módulo', [0, 0, 0], (p) => {
      caixaR(w, h, 0.003, 0.002, placaMat, 0, 0, -0.0015, p); caixaR(w - 0.012, h - 0.012, 0.055, 0.004, caixaMat, 0, 0, -0.031, p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.001, h - 0.001), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.25 })); f.position.z = 0.0002; f.receiveShadow = true; p.add(f);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) cil(0.0028, 0.0015, m.aco, sx * (w / 2 - 0.006), sy * (h / 2 - 0.006), 0.0008, 'z', p, 6);
    });
    /** Borne na posição em mm (origem no canto de cima, à esquerda). */
    const jack = (id, xm, ym) => { const x = -w / 2 + xm / 1000, y = h / 2 - ym / 1000; PC.borne(g, x, y, 0, COR_BORNE(id)); const ja = g.userData.pontos[id]; if (ja) (ja.alt = ja.alt || [ja.p.clone()]).push(new THREE.Vector3(x, y, 0.009)); else ponto(id, x, y, 0.009, 0, 0, 1); };
    const pos = (xm, ym) => [-w / 2 + xm / 1000, h / 2 - ym / 1000];
    return { g, parte, ponto, jack, pos };
  }
  // ---- símbolos impressos (em mm)
  const txt = (c, s, x, y, tam = 3.4, peso = 700, cor = '#12161a') => { c.fillStyle = cor; c.font = `${peso === 400 ? 600 : peso} ${tam * 1.32}px Arial`; c.fillText(s, x, y); c.fillStyle = '#12161a'; };
  const lin = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  /** Contato desenhado entre dois bornes na vertical (x, y1 em cima; y2 embaixo). */
  function simbContato(c, x, y1, y2, tipo, n1, n2) {
    const ym = (y1 + y2) / 2; lin(c, [[x, y1 + 6], [x, ym - 4]]); lin(c, [[x, ym + 4], [x, y2 - 6]]);
    if (tipo === 'na') lin(c, [[x, ym + 4], [x - 3.6, ym - 4.4]]); else { lin(c, [[x, ym + 4], [x + 3.2, ym - 4.6]]); lin(c, [[x, ym - 4], [x + 3.8, ym - 4]]); }
    txt(c, n1, x + 6.5, y1 + 1, 3, 400); txt(c, n2, x + 6.5, y2 - 1, 3, 400);
  }
  function simbCarga(c, x, y1, y2, tipo, n1, n2) {
    const ym = (y1 + y2) / 2; lin(c, [[x, y1 + 6], [x, ym - 4]]); lin(c, [[x, ym + 4], [x, y2 - 6]]);
    if (tipo === 'bobina') { c.strokeRect(x - 5, ym - 4, 10, 8); }
    else if (tipo === 'tempo') { c.strokeRect(x - 5, ym - 4, 10, 8); c.fillRect(x - 5, ym - 4, 3, 8); lin(c, [[x - 2, ym - 4], [x + 5, ym + 4]]); }
    else if (tipo === 'lampada') { c.beginPath(); c.arc(x, ym, 4, 0, 7); c.stroke(); lin(c, [[x - 2.8, ym - 2.8], [x + 2.8, ym + 2.8]]); lin(c, [[x - 2.8, ym + 2.8], [x + 2.8, ym - 2.8]]); }
    else { c.beginPath(); c.moveTo(x - 4, ym + 3); c.lineTo(x - 4, ym - 3); c.arc(x - 4, ym, 3, -Math.PI / 2, Math.PI / 2); c.stroke(); lin(c, [[x - 4, ym - 4], [x - 4, ym + 4]]); }
    txt(c, n1, x + 7.5, y1 + 1, 3, 400); txt(c, n2, x + 7.5, y2 - 1, 3, 400);
  }

  // =================================================================== fonte 24 Vcc
  function fonte() {
    const W = 0.2, H = 0.26, P = placa(W, H, 'FONTE DE ALIMENTAÇÃO  24 Vcc / 4,5 A', (c, wm) => {
      txt(c, 'G1', wm / 2, 20, 7); txt(c, 'Entrada 127/220 V~ 50/60 Hz', wm / 2, 30, 3, 400); txt(c, 'Saída 24 Vcc estabilizada, protegida contra curto', wm / 2, 35, 3, 400);
      txt(c, 'LIGA', 62, 58, 3.2); txt(c, '24 V OK', 138, 58, 3.2); c.strokeRect(14, 148, 82, 84); c.strokeRect(104, 148, 82, 84); txt(c, '+24 V', 55, 158, 5, 700, '#b0201a'); txt(c, '0 V', 145, 158, 5, 700, '#14488f');
      txt(c, 'Use os cabos vermelhos no +24 V e os azuis no 0 V', wm / 2, 240, 3, 400);
    });
    let chave, luz;
    P.parte('Chave geral e LED', [0, 0, 0.05], (p) => {
      const [x, y] = P.pos(62, 85); caixaR(0.03, 0.04, 0.006, 0.002, m.preto, x, y, 0.003, p); chave = caixaR(0.022, 0.03, 0.006, 0.002, M(0x1e9a3c, { roughness: 0.35, emissive: 0x1e9a3c, emissiveIntensity: 0 }), x, y, 0.007, p); chave.userData.acao = { cmd: 'fonte' };
      const [x2, y2] = P.pos(138, 85); cil(0.007, 0.004, m.aco, x2, y2, 0.002, 'z', p, 20); luz = led(0x35d04a, 0.005, x2, y2, 0.004, p);
      const [x3, y3] = P.pos(100, 118); caixaR(0.07, 0.03, 0.002, 0.002, m.preto, x3, y3, 0.001, p);
    });
    for (const ym of [178, 212]) for (const dx of [-24, 0, 24]) { P.jack('G1:+', 55 + dx, ym); P.jack('G1:-', 145 + dx, ym); }
    const tela = document.createElement('canvas'); tela.width = 256; tela.height = 96; const tt = new THREE.CanvasTexture(tela); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 16; { const [x3, y3] = P.pos(100, 118); malha(new THREE.PlaneGeometry(0.064, 0.024), new THREE.MeshBasicMaterial({ map: tt }), x3, y3, 0.0022, P.g, false); }
    let ch = '';
    P.g.userData.anima = (s) => { const on = s.el.fonte && !s.el.curto; chave.rotation.x = s.el.fonte ? -0.16 : 0.16; chave.material.emissiveIntensity = s.el.fonte ? 0.9 : 0; acende(luz, on, 2);
      const k = `${s.el.fonte}${s.el.curto}`; if (k === ch) return; ch = k; const q = tela.getContext('2d'); q.fillStyle = '#10140f'; q.fillRect(0, 0, 256, 96); q.fillStyle = s.el.curto ? '#ff5a4e' : on ? '#7dff6a' : '#2c3a2a'; q.font = '700 58px ui-monospace, Consolas, monospace'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s.el.curto ? 'CURTO' : on ? '24.0 V' : '--.- V', 128, 52); tt.needsUpdate = true; };
    return P.g;
  }

  // =================================================================== S7-1200 CPU 1212C em módulo de treinamento
  function clp() {
    const W = 0.42, H = 0.26, XI = (i) => 58 + i * 30, P = placa(W, H, 'CLP  SIMATIC S7-1200  ·  CPU 1212C DC/DC/DC  ·  8 ED / 6 SD', (c, wm) => {
      txt(c, 'ALIMENTAÇÃO', 43, 152, 3); txt(c, 'L+', 28, 160, 3.6); txt(c, 'M', 58, 160, 3.6); c.strokeRect(14, 147, 58, 36);
      txt(c, 'ENTRADAS DIGITAIS 24 Vcc  (DI a)', 240, 152, 3); c.strokeRect(78, 147, 328, 36); txt(c, '1M', 98, 160, 3.6); for (let i = 0; i < 8; i++) txt(c, `%I0.${i}`, 128 + i * 35, 160, 3.4);
      txt(c, 'SAÍDAS DIGITAIS 24 Vcc 0,5 A  (DQ a)', 240, 197, 3); c.strokeRect(78, 192, 328, 36); txt(c, '3L+', 98, 205, 3.6); txt(c, '3M', 133, 205, 3.6); for (let i = 0; i < 6; i++) txt(c, `%Q0.${i}`, 178 + i * 40, 205, 3.4);
      txt(c, 'Entradas: comum 1M no 0 V (sensores PNP). Saídas a transistor: alimentar 3L+ e 3M.', wm / 2, 240, 3, 400);
    });
    P.jack('CLP:L+', 28, 171); P.jack('CLP:M', 58, 171); P.jack('CLP:1M', 98, 171); for (let i = 0; i < 8; i++) P.jack(`CLP:I${i}`, 128 + i * 35, 171);
    P.jack('CLP:3L+', 98, 216); P.jack('CLP:3M', 133, 216); for (let i = 0; i < 6; i++) P.jack(`CLP:Q${i}`, 178 + i * 40, 216);
    // ---- a CPU, num trilho DIN
    const leds = { I: [], Q: [] }, corpo = M(0x56636f, { roughness: 0.62 }), porta = M(0x515e6a, { roughness: 0.55 }), fresta = M(0x1c2228, { roughness: 0.8 });
    P.parte('CPU 1212C', [0, 0, 0.08], (p) => {
      const [cx, cy] = P.pos(210, 80), q = new THREE.Group(); q.position.set(cx, cy, 0.008); p.add(q);
      caixa(0.3, 0.035, 0.0075, mat.zinco, 0, 0, -0.004, q);                                                    // trilho DIN
      const s = new THREE.Shape(); [[0, -0.05], [0.056, -0.05], [0.0738, -0.0445], [0.075, -0.0425], [0.075, 0.0425], [0.0738, 0.0445], [0.056, 0.05], [0, 0.05]].forEach(([d, y], i) => (i ? s.lineTo(-d, y) : s.moveTo(-d, y)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0886, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2 }); geo.translate(0, 0, -0.0443); geo.rotateY(Math.PI / 2); malha(geo, corpo, 0, 0, 0, q);
      const T = '#e4e9ed', J = '#262d34', imp = (wmm, hmm, fundo, des) => textura((c, Wp, Hp) => { c.fillStyle = fundo; c.fillRect(0, 0, Wp, Hp); c.fillStyle = T; c.strokeStyle = T; c.textBaseline = 'middle'; des(c, Wp, Hp); }, wmm * 10, hmm * 10);
      const frente = imp(86, 38, '#56636f', (c, Wp, Hp) => {
        [['RUN/STOP', 30], ['ERROR', 56], ['MAINT', 82]].forEach(([t, x]) => { c.fillStyle = J; c.fillRect(x - 9, 30, 18, 14); c.fillStyle = T; c.save(); c.translate(x, 54); c.rotate(-Math.PI / 2); c.font = '13px Arial'; c.textAlign = 'right'; c.fillText(t, 0, 1); c.restore(); });
        c.font = '15px Arial'; c.textAlign = 'center'; for (let i = 0; i < 8; i++) { c.fillStyle = J; c.fillRect(330 + i * 62 - 13, 30, 26, 14); c.fillStyle = T; c.fillText(String(i), 330 + i * 62, 62); }
        for (let i = 0; i < 6; i++) { c.fillStyle = J; c.fillRect(330 + i * 62 - 13, 300, 26, 14); c.fillStyle = T; c.fillText(String(i), 330 + i * 62, 282); }
        c.textAlign = 'left'; c.fillText('DI a', 312, 84); c.fillText('DQ a', 312, 258); c.globalAlpha = 0.55; c.fillRect(296, 76, Wp - 296, 1.5); c.fillRect(296, 266, Wp - 296, 1.5); c.fillRect(0, 100, Wp, 1.5); c.fillRect(0, 240, Wp, 1.5); c.globalAlpha = 1;
        c.font = '22px Arial'; c.textAlign = 'right'; c.fillText('CPU 1212C', Wp - 16, 150); c.fillText('DC/DC/DC', Wp - 16, 178); c.font = '14px Arial'; c.fillText('212-1AE40-0XB0', Wp - 16, 214);
        c.textAlign = 'left'; c.fillStyle = J; c.fillRect(21, 285, 26, 14); c.fillRect(21, 323, 26, 14); c.fillStyle = T; c.fillText('LINK', 54, 293); c.fillText('Rx / Tx', 54, 331); });
      plaqueta(frente, 0.086, 0.038, 0, 0, 0.07562, q).material.roughness = 0.6;
      for (const sg of [-1, 1]) { caixa(0.086, 0.0007, 0.0012, fresta, 0, sg * 0.0194, 0.0754, q); caixaR(0.0854, 0.0228, 0.0018, 0.0012, porta, 0, sg * 0.0312, 0.0762, q);
        const tp = imp(84, 21.6, '#515e6a', (c, Wp, Hp) => { if (sg > 0) { c.font = '700 34px Arial'; c.textAlign = 'left'; c.fillText('SIEMENS', 18, 54); c.font = '26px Arial'; c.textAlign = 'right'; c.fillText('SIMATIC', Wp - 18, 120); c.fillText('S7-1200', Wp - 18, 152); } else { c.font = '15px Arial'; c.textAlign = 'center'; c.fillText('24VDC OUTPUTS   ·   DQ a', Wp * 0.62, 24); c.font = '14px Arial'; c.fillText('X1P1  PROFINET (LAN)', 120, 110); c.globalAlpha = 0.5; c.strokeRect(22, 80, 196, 60); c.globalAlpha = 1; } });
        plaqueta(tp, 0.084, 0.0216, 0, sg * 0.0312, 0.07715, q).material.roughness = 0.55; caixa(0.08, 0.003, 0.02, m.preto, 0, sg * 0.0508, 0.044, q); }
      const L = (cor, px, py, k = 1) => led(cor, 0.0009 * k, -0.043 + px / 10000, 0.019 - py / 10000, 0.0759, q, 'barra');
      leds.run = L(0x35d04a, 30, 37, 0.7); leds.erro = L(0xff3b30, 56, 37, 0.7); leds.maint = L(0xffd21e, 82, 37, 0.7); leds.link = L(0x35d04a, 34, 292);
      for (let i = 0; i < 8; i++) leds.I.push(L(0x35d04a, 330 + i * 62, 37)); for (let i = 0; i < 6; i++) leds.Q.push(L(0x35d04a, 330 + i * 62, 307));
      // chicote interno: da CPU para os bornes da placa
      for (let i = 0; i < 9; i++) K.tubo([[-0.036 + i * 0.009, -0.052, 0.044], [-0.036 + i * 0.009, -0.062, 0.03], [-0.06 + i * 0.015, -0.068, 0.004]], 0.0008, m.preto, q, 5).userData.semCorte = true;
    }, 'A CPU de verdade fica no trilho DIN e as entradas e saídas são levadas por dentro até os bornes de 4 mm da placa. É assim nos módulos de treinamento: o aluno liga com cabos, sem chave de fenda.');
    const laranja = new THREE.Color(0xff8a1e), verde = new THREE.Color(0x35d04a);
    P.g.userData.anima = (s) => { const C = s.clp; acende(leds.run, C.on, 1.6); leds.run.userData.cor = C.run ? 0x35d04a : 0xff8a1e; if (C.on) leds.run.material.color.copy(C.run ? verde : laranja), leds.run.material.emissive.copy(C.run ? verde : laranja); acende(leds.erro, false); acende(leds.maint, false); acende(leds.link, false);
      for (let i = 0; i < 8; i++) acende(leds.I[i], C.on && C.I[i], 1.8); for (let i = 0; i < 6; i++) acende(leds.Q[i], C.on && C.run && C.Q[i], 1.8); };
    return P.g;
  }

  // =================================================================== botoeiras (entrada de sinais)
  /**
   * Módulo de botoeiras com quantas colunas for preciso. cols = [{ id, tipo: 'emergencia' | 'botao' | 'chave', cor }].
   * O módulo de fábrica tem quatro (S0 a S3); uma peça avulsa é o mesmo módulo com uma coluna só.
   */
  function botoeiras(cols = [{ id: 'S0', tipo: 'emergencia' }, { id: 'S1', tipo: 'botao', cor: 'verde' }, { id: 'S2', tipo: 'botao', cor: 'vermelho' }, { id: 'S3', tipo: 'chave' }]) {
    const n = cols.length, W = 0.075 * n, H = 0.26, X = (i) => 37.5 + i * 75, CT = (c) => (c.tipo === 'emergencia' ? [['11', '12', 'nf'], ['23', '24', 'na']] : [['13', '14', 'na'], ['21', '22', 'nf']]), NOME = (c) => (c.tipo === 'emergencia' ? 'EMERGÊNCIA' : c.tipo === 'chave' ? 'CHAVE 0 – 1' : c.cor === 'vermelho' ? 'DESLIGA' : 'LIGA');
    const P = placa(W, H, n > 1 ? 'ENTRADA DE SINAIS ELÉTRICOS' : 'BOTOEIRA', (c) => { cols.forEach((k, i) => { const x = X(i); txt(c, k.id, x, 20, 6); txt(c, NOME(k), x, 27, 2.8, 400); CT(k).forEach(([a, b, t], j) => simbContato(c, x - 13 + j * 26, 150, 222, t, a, b)); if (i) lin(c, [[x - 37.5, 12], [x - 37.5, 248]]); }); });
    const pz = {};
    cols.forEach((k, i) => CT(k).forEach(([a, b], j) => { P.jack(`${k.id}:${a}`, X(i) - 13 + j * 26, 150); P.jack(`${k.id}:${b}`, X(i) - 13 + j * 26, 222); }));
    P.parte('Botões e chave', [0, 0, 0.06], (p) => {
      const aro = (x, y, r) => torno([[r, 0], [r + 0.004, 0], [r + 0.004, 0.004], [r, 0.006], [r, 0]], m.aco, x, y, 0, p, 28).rotation.x = Math.PI / 2;
      cols.forEach((k, i) => { const [x, y] = P.pos(X(i), 80), id = k.id;
        if (k.tipo === 'emergencia') { cil(0.03, 0.0015, m.amarelo, x, y, 0.0008, 'z', p, 36); aro(x, y, 0.011); const g = pz[id] = new THREE.Group(); g.position.set(x, y, 0.004); p.add(g); const c = torno([[0.0001, 0], [0.01, 0], [0.01, 0.01], [0.02, 0.012], [0.02, 0.02], [0.014, 0.027], [0.0001, 0.029]], m.vermelho, 0, 0, 0, g, 30); c.rotation.x = Math.PI / 2; c.userData.acao = { cmd: 'chave', id }; }
        else if (k.tipo === 'botao') { aro(x, y, 0.0115); pz[id] = cil(0.011, 0.01, k.cor === 'vermelho' ? m.vermelho : m.verde, x, y, 0.009, 'z', p, 28); pz[id].userData.acao = { cmd: 'botao', id, segura: true }; }
        else { aro(x, y, 0.0115); const g = pz[id] = new THREE.Group(); g.position.set(x, y, 0.006); p.add(g); cil(0.0105, 0.008, m.preto, 0, 0, 0.004, 'z', g, 24).userData.acao = { cmd: 'chave', id }; caixaR(0.006, 0.024, 0.01, 0.002, m.preto, 0, 0.003, 0.012, g).userData.acao = { cmd: 'chave', id }; caixa(0.0012, 0.008, 0.0004, M(0xffffff), 0, 0.009, 0.0172, g); } });
    });
    P.g.userData.anima = (s) => { const a = s.el.acion; for (const k of cols) { const o = pz[k.id]; if (k.tipo === 'emergencia') o.position.z = a[k.id] ? -0.002 : 0.004; else if (k.tipo === 'botao') o.position.z = a[k.id] ? 0.0055 : 0.009; else o.rotation.z = a[k.id] ? -0.7 : 0.7; } };
    return P.g;
  }

  // =================================================================== relés K1 a K3 e relé de tempo KT1
  function reles(ids = ['K1', 'K2', 'K3']) {
    const N = ids.length, W = 0.14 * N, H = 0.26, P = placa(W, H, N > 1 ? 'RELÉS AUXILIARES  ·  bobina 24 Vcc  ·  2 NA + 1 NF' : 'RELÉ  ·  24 Vcc  ·  2 NA + 1 NF', (c) => {
      for (let k = 0; k < N; k++) { const x0 = 14 + k * 136; txt(c, ids[k], x0 + 62, 20, 6); simbCarga(c, x0 + 12, 150, 222, 'bobina', 'A1', 'A2'); [['13', '14', 'na'], ['23', '24', 'na'], ['31', '32', 'nf']].forEach(([a, b, t], i) => simbContato(c, x0 + 46 + i * 30, 150, 222, t, a, b)); if (k) lin(c, [[x0 - 4, 12], [x0 - 4, 248]]); } });
    const pz = [];
    for (let k = 0; k < N; k++) { const x0 = 14 + k * 136, id = ids[k]; P.jack(`${id}:A1`, x0 + 12, 150); P.jack(`${id}:A2`, x0 + 12, 222); [['13', '14'], ['23', '24'], ['31', '32']].forEach(([a, b], i) => { P.jack(`${id}:${a}`, x0 + 46 + i * 30, 150); P.jack(`${id}:${b}`, x0 + 46 + i * 30, 222); }); }
    P.parte('Relés', [0, 0, 0.07], (p) => { for (let k = 0; k < N; k++) { const [x, y] = P.pos(14 + k * 136 + 62, 78), q = new THREE.Group(); q.position.set(x, y, 0); p.add(q);
      caixaR(0.04, 0.07, 0.016, 0.002, M(0x2a5aa0, { roughness: 0.45 }), 0, 0, 0.008, q); const cap = caixaR(0.03, 0.036, 0.034, 0.002, new THREE.MeshPhysicalMaterial({ color: 0xbfd6e2, roughness: 0.08, transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.006, 0.033, q); cap.castShadow = false; cap.userData.semCorte = true;
      torno([[0.002, 0], [0.008, 0], [0.008, 0.018], [0.002, 0.018], [0.002, 0]], M(0xb5651d, { metalness: 0.7, roughness: 0.45 }), 0, -0.006, 0.018, q, 20).rotation.x = Math.PI / 2; const arm = caixa(0.02, 0.003, 0.012, m.aco, 0, 0.016, 0.034, q); caixa(0.004, 0.018, 0.001, m.latao, 0.008, 0.008, 0.03, q);
      const l = led(0xff3b30, 0.0022, 0.012, -0.027, 0.0165, q); pz.push({ arm, l }); } },
    'Relé: a bobina energizada atrai a armadura, que move os contatos. Um contato NA em paralelo com o botão de partida faz o selo; os outros contatos comandam solenoides e sinaleiros. O LED vermelho acende com a bobina.');
    P.g.userData.anima = (s) => { for (let k = 0; k < N; k++) { const on = s.el.rele[ids[k]]; pz[k].arm.position.y = on ? 0.0128 : 0.016; acende(pz[k].l, !!s.el.energ[ids[k]], 2.2); } };
    return P.g;
  }
  /**
   * Contator WEG CWB9-11-30C03 (bobina 24 Vcc) com o bloco de contatos auxiliares frontal BFB-22, preso em trilho DIN num módulo
   * de bornes de segurança, como nas bancadas didáticas. Medidas do catálogo da linha CWB: 45 mm de largura, 85 mm de altura e
   * 98,5 mm de profundidade com bobina CC; com o bloco frontal, 139,2 mm. Numeração dos terminais também do catálogo.
   */
  function contator(id = 'K') {
    const CT = [['1', '2', 'na'], ['3', '4', 'na'], ['5', '6', 'na'], ['13', '14', 'na'], ['21', '22', 'nf'], ['53', '54', 'na'], ['61', '62', 'nf'], ['71', '72', 'nf'], ['83', '84', 'na']], W = 0.27, H = 0.26, X0 = 22, PAS = 25, xc = (i) => X0 + (i + 1) * PAS;
    const P = placa(W, H, 'CONTATOR  WEG CWB9-11-30C03  ·  bobina 24 Vcc  ·  bloco auxiliar frontal BFB-22', (c, wm) => {
      txt(c, id, 20, 24, 7); txt(c, 'bobina', X0, 134, 2.8, 400); txt(c, 'força (3 polos)', xc(1), 134, 2.8, 400); txt(c, 'auxiliares do contator', xc(3.5), 134, 2.8, 400); txt(c, 'bloco frontal BFB-22', xc(6.5), 134, 2.8, 400);
      for (const x of [X0 + PAS / 2 + 1, xc(2.5) + 1, xc(4.5) + 1]) lin(c, [[x, 128], [x, 246]]);
      simbCarga(c, X0, 150, 222, 'bobina', 'A1', 'A2'); CT.forEach(([a, b, t], i) => simbContato(c, xc(i), 150, 222, t, a, b)); });
    P.jack(`${id}:A1`, X0, 150); P.jack(`${id}:A2`, X0, 222); CT.forEach(([a, b], i) => { P.jack(`${id}:${a}`, xc(i), 150); P.jack(`${id}:${b}`, xc(i), 222); });
    const cinza = M(0xd4d6d2, { roughness: 0.55 }), escuro = M(0x34383c, { roughness: 0.6 }), medio = M(0xaeb2b0, { roughness: 0.55 }); let pino = null, guia = null;
    const [cx, cy] = P.pos(135, 68), fila = (p, xs, y, z, r = 0.0026) => { for (const x of xs) { cil(r + 0.0012, 0.0016, escuro, x, y, z - 0.0008, 'z', p, 14); const f = cil(r, 0.0014, m.aco, x, y, z, 'z', p, 12); caixa(r * 1.5, 0.0005, 0.0004, m.furo, x, y, z + 0.0008, p); f.castShadow = false; } };
    P.parte('Trilho DIN', [0, 0, 0.03], (p) => { caixa(0.11, 0.035, 0.0015, m.aco, cx, cy, 0.0008, p); for (const s of [-1, 1]) { caixa(0.11, 0.0015, 0.0075, m.aco, cx, cy + s * 0.0125, 0.0045, p); caixa(0.11, 0.005, 0.0012, m.aco, cx, cy + s * 0.015, 0.0081, p); } }, 'Trilho DIN de 35 mm: o contator encaixa por pressão, sem parafuso.');
    P.parte('Contator CWB9', [0, 0, 0.09], (p) => {
      // carcaça em degraus, como a de verdade: base de 45 × 85 mm no trilho; na frente, o corpo mais baixo deixa os bornes de força à mostra em cima e embaixo. Frente a 98,5 mm da placa.
      caixaR(0.045, 0.085, 0.055, 0.003, cinza, cx, cy, 0.0085 + 0.0275, p); caixaR(0.045, 0.056, 0.035, 0.0025, cinza, cx, cy, 0.0635 + 0.0175, p);
      for (const dy of [-0.03, -0.02, 0.02, 0.03]) for (const sx of [-1, 1]) caixa(0.0006, 0.0012, 0.046, escuro, cx + sx * 0.0226, cy + dy, 0.036, p);          // frisos de ventilação nas laterais
      for (const s of [-1, 1]) {
        caixaR(0.0435, 0.0125, 0.02, 0.001, escuro, cx, cy + s * 0.0355, 0.0735, p); fila(p, [-0.014, 0, 0.014].map((x) => cx + x), cy + s * 0.0355, 0.0842, 0.003);          // bornes de força: 1L1 3L2 5L3 em cima, 2T1 4T2 6T3 embaixo
        for (const x of [-0.014, 0, 0.014]) { cil(0.0032, 0.001, m.furo, cx + x, cy + s * 0.0421, 0.071, 'y', p, 14); caixa(0.0008, 0.0125, 0.02, cinza, cx + x + 0.007, cy + s * 0.0355, 0.0737, p); caixa(0.0008, 0.0125, 0.02, cinza, cx + x - 0.007, cy + s * 0.0355, 0.0737, p); }      // entrada do cabo e divisórias entre os polos
        caixaR(0.0435, 0.0065, 0.004, 0.0008, medio, cx, cy + s * 0.0243, 0.0992, p); fila(p, [-0.016, -0.006, 0.016].map((x) => cx + x), cy + s * 0.0243, 0.1015, 0.0019);                // auxiliares incorporados (13-14, 21-22) e bobina (A1, A2)
      }
      plaqueta(PC.etiqueta('WEG', 14, 5, '#f4f5f2'), 0.014, 0.005, cx - 0.012, cy + 0.0283, 0.09, p, 0, -Math.PI / 2); plaqueta(PC.etiqueta('CWB9-11-30', 22, 4.4, '#f4f5f2'), 0.022, 0.0044, cx + 0.008, cy + 0.0283, 0.09, p, 0, -Math.PI / 2);
      plaqueta(PC.etiqueta('1L1    3L2    5L3', 40, 3.4, '#d4d6d2'), 0.04, 0.0034, cx, cy + 0.0428, 0.045, p, 0, -Math.PI / 2); plaqueta(PC.etiqueta('2T1    4T2    6T3', 40, 3.4, '#d4d6d2'), 0.04, 0.0034, cx, cy - 0.0428, 0.045, p, 0, Math.PI / 2);
      plaqueta(PC.etiqueta('WEG CWB9-11-30C03', 44, 5, '#f4f5f2'), 0.044, 0.005, cx + 0.0229, cy + 0.006, 0.036, p, Math.PI / 2); plaqueta(PC.etiqueta('bobina 24 Vcc · 5,8 W', 44, 4.2, '#f4f5f2'), 0.044, 0.0042, cx + 0.0229, cy - 0.002, 0.036, p, Math.PI / 2);
    }, 'Contator tripolar WEG CWB9: três polos de força (1L1-2T1, 3L2-4T2, 5L3-6T3) e dois contatos auxiliares incorporados, 13-14 (NA) e 21-22 (NF). A bobina de 24 Vcc consome 5,8 W. Quando ela é energizada, o núcleo puxa o suporte dos contatos: os NA fecham e os NF abrem, todos juntos.');
    P.parte('Bloco de contatos auxiliares frontal BFB-22', [0, 0, 0.2], (p) => {
      caixaR(0.043, 0.042, 0.0407, 0.0025, cinza, cx, cy - 0.0015, 0.0985 + 0.02035, p); for (const s of [-1, 1]) { caixa(0.0415, 0.007, 0.014, escuro, cx, cy - 0.0015 + s * 0.0165, 0.1322, p); fila(p, [-0.015, -0.005, 0.005, 0.015].map((x) => cx + x), cy - 0.0015 + s * 0.0165, 0.1396, 0.002); }
      guia = caixaR(0.016, 0.014, 0.003, 0.001, escuro, cx, cy - 0.0015, 0.1392, p); pino = caixaR(0.011, 0.009, 0.006, 0.001, M(0x1f6fb5, { roughness: 0.4 }), cx, cy - 0.0015, 0.1415, p);
      plaqueta(PC.etiqueta('53NO 61NC 71NC 83NO', 40, 3.2, '#d4d6d2'), 0.04, 0.0032, cx, cy + 0.0085, 0.1393, p); plaqueta(PC.etiqueta('54NO 62NC 72NC 84NO', 40, 3.2, '#d4d6d2'), 0.04, 0.0032, cx, cy - 0.0115, 0.1393, p);
    }, 'Bloco BFB-22: encaixa na frente do contator e é movido pelo mesmo suporte. Acrescenta 2 NA (53-54 e 83-84) e 2 NF (61-62 e 71-72). O pino azul da frente mostra a posição: ele afunda quando o contator fecha.');
    let pos = 0; P.g.userData.anima = (s, dt = 0.016) => { const alvo = s.el.rele[id] ? 1 : 0; pos += (alvo - pos) * Math.min(1, dt * 40); if (pino) pino.position.z = 0.1415 - pos * 0.0042; };
    return P.g;
  }
  function tempo(id = 'KT1') {
    const W = 0.14, H = 0.26, P = placa(W, H, 'RELÉ DE TEMPO', (c, wm) => { txt(c, id, wm / 2, 20, 6); txt(c, 'retardo na energização', wm / 2, 27, 2.8, 400); txt(c, '0,5 … 10 s', wm / 2, 118, 3.2);
      simbCarga(c, 28, 150, 222, 'tempo', 'A1', 'A2'); lin(c, [[95, 156], [95, 180]]); lin(c, [[95, 180], [80, 200]]); lin(c, [[75, 216], [75, 200], [82, 200]]); lin(c, [[115, 216], [115, 196]]); txt(c, '15', 103, 151, 3, 400); txt(c, '16', 68, 222, 3, 400); txt(c, '18', 122, 222, 3, 400); });
    P.jack(`${id}:A1`, 28, 150); P.jack(`${id}:A2`, 28, 222); P.jack(`${id}:15`, 95, 150); P.jack(`${id}:16`, 75, 222); P.jack(`${id}:18`, 115, 222);
    let botao, luz, ptr;
    P.parte('Ajuste de tempo', [0, 0, 0.05], (p) => { const [x, y] = P.pos(70, 78); caixaR(0.05, 0.075, 0.03, 0.003, M(0xe9e9e4, { roughness: 0.5 }), x, y, 0.015, p);
      const esc = textura((c, Wp, Hp) => { c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, Wp, Hp); c.strokeStyle = '#16181a'; c.fillStyle = '#16181a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 20px Arial'; for (let i = 0; i <= 10; i++) { const a = (135 + i * 27) * Math.PI / 180; c.lineWidth = 3; c.beginPath(); c.moveTo(Wp / 2 + Math.cos(a) * 78, Hp / 2 + Math.sin(a) * 78); c.lineTo(Wp / 2 + Math.cos(a) * 92, Hp / 2 + Math.sin(a) * 92); c.stroke(); if (i % 2 === 0) c.fillText(String(i), Wp / 2 + Math.cos(a) * 108, Hp / 2 + Math.sin(a) * 108); } }, 256, 256);
      plaqueta(esc, 0.044, 0.044, x, y - 0.006, 0.0302, p); ptr = new THREE.Group(); ptr.position.set(x, y - 0.006, 0.031); p.add(ptr); botao = cil(0.009, 0.008, m.azul, 0, 0, 0.004, 'z', ptr, 20); botao.userData.acao = { cmd: 'tempo', id, ajuste: true }; caixa(0.0015, 0.008, 0.0006, M(0xffffff), 0, 0.005, 0.0083, ptr);
      luz = led(0xff3b30, 0.002, x + 0.016, y + 0.03, 0.0305, p); });
    P.g.userData.anima = (s) => { const q = (s.el.kts && s.el.kts[id]) || s.el.kt; ptr.rotation.z = (135 - q.ajuste * 27) * Math.PI / 180 - Math.PI / 2 + Math.PI; acende(luz, q.on, 2.2); };
    return P.g;
  }

  // =================================================================== sinalização
  /** Sinalização com quantas colunas for preciso. cols = [{ id, tipo: 'lampada' | 'sirene', cor }]. O módulo de fábrica tem quatro (H1 a H4). */
  function sinais(cols = [{ id: 'H1', tipo: 'lampada', cor: 'verde' }, { id: 'H2', tipo: 'lampada', cor: 'vermelho' }, { id: 'H3', tipo: 'lampada', cor: 'amarelo' }, { id: 'H4', tipo: 'sirene' }]) {
    const n = cols.length, W = 0.06 * n, H = 0.26, X = (i) => 30 + i * 60, COR = { verde: [m.verde, 0x35d04a, 'VERDE'], vermelho: [m.vermelho, 0xff3b30, 'VERMELHO'], amarelo: [m.amarelo, 0xffd21e, 'AMARELO'] }, BN = (k) => (k.tipo === 'sirene' ? ['1', '2'] : ['X1', 'X2']);
    const P = placa(W, H, n > 1 ? 'SINALIZAÇÃO  24 Vcc' : 'SINAL', (c) => { cols.forEach((k, i) => { txt(c, k.id, X(i), 20, 6); txt(c, k.tipo === 'sirene' ? 'SONORO' : COR[k.cor][2], X(i), 27, 2.8, 400); simbCarga(c, X(i), 150, 222, k.tipo === 'sirene' ? 'sirene' : 'lampada', ...BN(k)); }); });
    const pz = {};
    cols.forEach((k, i) => { const [a, b] = BN(k); P.jack(`${k.id}:${a}`, X(i), 150); P.jack(`${k.id}:${b}`, X(i), 222); });
    P.parte('Sinaleiros', [0, 0, 0.06], (p) => { cols.forEach((k, i) => { const [x, y] = P.pos(X(i), 80); torno([[0.0115, 0], [0.0155, 0], [0.0155, 0.004], [0.0115, 0.006], [0.0115, 0]], m.aco, x, y, 0, p, 28).rotation.x = Math.PI / 2;
      if (k.tipo === 'sirene') { pz[k.id] = cil(0.014, 0.012, m.preto, x, y, 0.006, 'z', p, 28); for (let j = 0; j < 5; j++) caixa(0.018 - Math.abs(j - 2) * 0.004, 0.0015, 0.0006, m.furo, x, y + (j - 2) * 0.004, 0.0123, p); }
      else { const cor = COR[k.cor][1], lente = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55585b, emissive: cor, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.95 })); lente.rotation.x = Math.PI / 2; lente.position.set(x, y, 0.004); lente.scale.z = 0.8; lente.userData.cor = cor; p.add(lente); pz[k.id] = lente; } }); });
    P.g.userData.anima = (s, dt, t) => { for (const k of cols) { if (k.tipo === 'sirene') pz[k.id].position.z = 0.006 + (s.el.energ[k.id] ? Math.sin(t * 190) * 0.0004 : 0); else acende(pz[k.id], !!s.el.energ[k.id], 2.6); } };
    return P.g;
  }

  /** Caixa de bornes dos sensores de um cilindro: 3 bornes por sensor (marrom +24 V, azul 0 V, preto sinal). */
  function caixaSensores(ids) {
    const { g, parte, ponto } = montagem(K), W = 0.024 + ids.length * 0.05;
    parte('Caixa de bornes dos sensores', [0, 0, 0], (p) => { caixaR(W, 0.022, 0.034, 0.002, caixaMat, 0, 0.011, 0, p);
      const t = PC.impresso(W * 1000, 34, '#d9dcdc', '#12161a', (c, Wp, Hp) => { const k = Wp / (W * 1000); c.font = `700 ${4.2 * k}px Arial`; ids.forEach((id, i) => { const x = (W * 500 + (i - (ids.length - 1) / 2) * 50) * k; c.fillText(id, x, 5 * k); c.font = `${3 * k}px Arial`; c.fillStyle = '#7a3d12'; c.fillText('BN', x - 15 * k, 30 * k); c.fillStyle = '#14488f'; c.fillText('BU', x, 30 * k); c.fillStyle = '#12161a'; c.fillText('BK', x + 15 * k, 30 * k); c.font = `700 ${4.2 * k}px Arial`; }); });
      plaqueta(t, W, 0.034, 0, 0.0222, 0, p, 0, -Math.PI / 2); });
    ids.forEach((id, i) => { const x0 = (i - (ids.length - 1) / 2) * 0.05; [['BN', -0.015], ['BU', 0], ['BK', 0.015]].forEach(([f, dx]) => { PC.borne(g, x0 + dx, 0.022, 0.002, COR_BORNE(`${id}:${f}`), 'y'); ponto(`${id}:${f}`, x0 + dx, 0.031, 0.002); }); g.userData.pontos[`cabo:${id}`] = { p: new THREE.Vector3(x0, 0.012, -0.017), d: new THREE.Vector3(0, 0, -1) }; });
    return g;
  }

  // =================================================================== multímetro digital
  function multimetro() {
    const { g, parte, ponto } = montagem(K), amar = M(0xf2a900, { roughness: 0.55 }), cinza = M(0x34383c, { roughness: 0.5 });
    const tela = document.createElement('canvas'); tela.width = 320; tela.height = 150; const tt = new THREE.CanvasTexture(tela); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 16; let seletor;
    parte('Multímetro', [0, 0, 0], (p) => {
      caixaR(0.086, 0.172, 0.04, 0.008, amar, 0, 0.086, 0, p); caixaR(0.072, 0.156, 0.006, 0.004, cinza, 0, 0.086, 0.0185, p); caixaR(0.062, 0.036, 0.002, 0.002, M(0x1a1d1c), 0, 0.136, 0.0218, p);
      malha(new THREE.PlaneGeometry(0.056, 0.03), new THREE.MeshBasicMaterial({ map: tt }), 0, 0.136, 0.023, p, false);
      const esc = textura((c, W, H) => { c.fillStyle = '#34383c'; c.fillRect(0, 0, W, H); c.fillStyle = '#e9ecee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 26px Arial'; [['OFF', -90], ['V⎓', -30], ['Ω ♪', 30]].forEach(([t, a]) => { const r = a * Math.PI / 180 - Math.PI / 2; c.fillText(t, W / 2 + Math.cos(r) * 96, H / 2 + Math.sin(r) * 96); }); }, 256, 256);
      plaqueta(esc, 0.066, 0.066, 0, 0.078, 0.0217, p); seletor = new THREE.Group(); seletor.position.set(0, 0.078, 0.022); p.add(seletor); cil(0.017, 0.008, M(0x1a1c1e, { roughness: 0.4 }), 0, 0, 0.004, 'z', seletor, 28).userData.acao = { cmd: 'multimetroModo' }; const a = caixaR(0.008, 0.03, 0.006, 0.002, M(0x1a1c1e, { roughness: 0.4 }), 0, 0, 0.01, seletor); a.userData.acao = { cmd: 'multimetroModo' }; caixa(0.0015, 0.01, 0.0005, M(0xffffff), 0, 0.009, 0.0132, seletor);
      for (const [x, cor] of [[-0.016, m.preto], [0.016, m.vermelho]]) { cil(0.006, 0.003, cor, x, 0.024, 0.022, 'z', p, 18); cil(0.0022, 0.0032, m.furo, x, 0.024, 0.0222, 'z', p, 12); }
      plaqueta(PC.impresso(60, 8, '#34383c', '#e9ecee', (c, W, H) => { c.font = `700 ${H * 0.5}px Arial`; c.fillText('COM', W * 0.23, H / 2); c.fillText('VΩ', W * 0.77, H / 2); }), 0.06, 0.008, 0, 0.037, 0.0217, p);
      caixa(0.05, 0.09, 0.004, cinza, 0, 0.05, -0.03, p).rotation.x = 0.5;                                    // apoio traseiro
    }, 'Multímetro digital: em V⎓ mede a tensão entre as duas pontas de prova; em Ω mede resistência e apita na continuidade (sempre com a fonte desligada).');
    ponto('COM', -0.016, 0.024, 0.026, 0, 0, 1); ponto('V', 0.016, 0.024, 0.026, 0, 0, 1);
    let ch = '';
    g.userData.anima = (s) => { const mm = s.mm; seletor.rotation.z = mm.modo === 'V' ? Math.PI / 6 : mm.modo === 'ohm' ? -Math.PI / 6 : Math.PI / 2;
      const k = `${mm.modo}|${mm.texto}|${mm.bip}`; if (k === ch) return; ch = k; const q = tela.getContext('2d'); q.fillStyle = '#b9c4a6'; q.fillRect(0, 0, 320, 150); if (mm.modo === 'off') { tt.needsUpdate = true; return; }
      q.fillStyle = '#1b2118'; q.textBaseline = 'middle'; q.textAlign = 'right'; q.font = '700 92px ui-monospace, Consolas, monospace'; q.fillText(mm.texto, 250, 84); q.font = '700 34px Arial'; q.textAlign = 'left'; q.fillText(mm.modo === 'V' ? 'V' : 'Ω', 262, 100); q.font = '700 20px Arial'; q.fillText(mm.modo === 'V' ? 'DC' : (mm.bip ? '♪ continuidade' : ''), 14, 22); tt.needsUpdate = true; };
    return g;
  }
  /** Ponta de prova: cabo de pegar, ponta de aço. Origem na ponta (o que encosta no borne), corpo ao longo de +Y. */
  function pontaDeProva(cor) { const g = new THREE.Group(), mt = cor === 'vermelho' ? m.vermelho : m.preto; cil(0.0009, 0.018, m.aco, 0, 0.009, 0, 'y', g, 8); cil(0.0045, 0.012, mt, 0, 0.024, 0, 'y', g, 14, 0.002); cil(0.0055, 0.075, mt, 0, 0.067, 0, 'y', g, 14); cil(0.0075, 0.004, mt, 0, 0.032, 0, 'y', g, 14); g.userData.rabo = new THREE.Vector3(0, 0.105, 0); return g; }

  return { fonte, clp, botoeiras, reles, contator, tempo, sinais, caixaSensores, multimetro, pontaDeProva, COR_BORNE };
}
