// Peças pneumáticas em 3D, em escala real, modeladas por código a partir das medidas de catálogo (linha Festo como
// referência: cilindro DSNU Ø20 da ISO 6432, válvula VUVS-L20 de 21 mm, reguladora GRLA, unidade de conservação MS4,
// engates QS e tubo PUN). Não é o CAD do fabricante.
// Cada peça é montada em PARTES com nome (camisa, êmbolo, haste, carretel...), cada uma com a sua direção de explosão.
// A mesma peça serve à bancada (fechada) e ao estúdio (vista explodida e em corte): por isso tem os internos de verdade.
import * as THREE from 'three';

export const AZUL_FESTO = 0x0091dc;

/** Base de uma peça: grupo, registro de partes e de pontos de ligação. */
export function montagem(K) {
  const g = new THREE.Group(); g.userData.partes = []; g.userData.pontos = {};
  const parte = (nome, exp, monta, texto = '') => { const p = new THREE.Group(); p.userData.parte = { nome, exp: new THREE.Vector3(...exp), texto }; g.add(p); g.userData.partes.push(p); monta(p); p.userData.base = p.position.clone(); return p; };
  /** Ponto de ligação (via ou borne): posição e direção de saída, no sistema da peça. */
  const ponto = (id, x, y, z, dx = 0, dy = 1, dz = 0) => { g.userData.pontos[id] = { p: new THREE.Vector3(x, y, z), d: new THREE.Vector3(dx, dy, dz).normalize() }; };
  return { g, parte, ponto };
}

export function criarPecas(K) {
  const { M, malha, caixa, caixaR, cil, torno, tubo, plaqueta, textura, led, acende, mat } = K;
  const m = {
    anod: M(0xc9ced2, { metalness: 0.75, roughness: 0.38 }), inox: mat.inox, aco: mat.aco, niquel: M(0xcfd2d0, { metalness: 0.95, roughness: 0.22 }), preto: M(0x18191b, { roughness: 0.45 }),
    azul: M(AZUL_FESTO, { roughness: 0.4 }), azulEsc: M(0x0a4f8a, { roughness: 0.45 }), borr: M(0x121314, { roughness: 0.85 }), bronze: M(0xb08d57, { metalness: 0.6, roughness: 0.75 }), latao: mat.latao,
    ima: M(0x7a1f1f, { roughness: 0.5, metalness: 0.3 }), cinza: M(0x5f666c, { roughness: 0.5 }), cinzaCl: M(0xb9bfc3, { roughness: 0.5 }), mola: M(0x9aa2a8, { metalness: 0.9, roughness: 0.3 }), furo: M(0x0b0c0d, { roughness: 0.9 }),
    copo: new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.06, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }), oleo: new THREE.MeshPhysicalMaterial({ color: 0xd9a21b, roughness: 0.1, transparent: true, opacity: 0.7, depthWrite: false }),
    agua: new THREE.MeshPhysicalMaterial({ color: 0x9fc4d8, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false }), vermelho: M(0xc9261c, { roughness: 0.4 }), verde: M(0x1e9a3c, { roughness: 0.4 }), amarelo: M(0xf0c400, { roughness: 0.45 }),
    carenagem: M(0xb7b9b4, { roughness: 0.55, metalness: 0.15 }), carenEsc: M(0x2c2f33, { roughness: 0.6, metalness: 0.2 }), motor: M(0x4d5358, { roughness: 0.55, metalness: 0.3 }),
  };
  const tornoX = (perfil, mt, x, y, z, pai, seg = 40) => { const o = torno(perfil, mt, x, y, z, pai, seg); o.rotation.z = -Math.PI / 2; return o; };
  const tornoZ = (perfil, mt, x, y, z, pai, seg = 40) => { const o = torno(perfil, mt, x, y, z, pai, seg); o.rotation.x = Math.PI / 2; return o; };
  const anel = (R, r, mt, x, y, z, eixo, pai) => { const o = malha(new THREE.TorusGeometry(R, r, 8, 28), mt, x, y, z, pai); if (eixo === 'x') o.rotation.y = Math.PI / 2; if (eixo === 'y') o.rotation.x = Math.PI / 2; return o; };
  /** Mola helicoidal de comprimento 1 ao longo de +Y (escale em Y para comprimir). */
  function mola(R, voltas, fio, mt, pai) {
    const pts = []; for (let i = 0; i <= voltas * 14; i++) { const a = (i / 14) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, i / (voltas * 14), Math.sin(a) * R)); }
    const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), voltas * 14, fio, 5), mt); o.castShadow = true; o.userData.semCorte = true; pai.add(o); return o;
  }
  /** Engate rápido QS (corpo niquelado e anel de soltura azul). eixo = direção de saída do tubo. */
  function qs(pai, x, y, z, eixo = 'y', sent = 1, r = 0.0052) {
    const e = new THREE.Group(); e.position.set(x, y, z); pai.add(e);
    if (eixo === 'x') e.rotation.z = -sent * Math.PI / 2; else if (eixo === 'z') e.rotation.x = sent * Math.PI / 2; else if (sent < 0) e.rotation.x = Math.PI;
    cil(r * 1.15, 0.004, m.niquel, 0, 0.002, 0, 'y', e, 6); cil(r, 0.008, m.niquel, 0, 0.008, 0, 'y', e, 20); cil(r * 0.92, 0.003, m.azul, 0, 0.0135, 0, 'y', e, 20); cil(r * 0.5, 0.0006, m.furo, 0, 0.0152, 0, 'y', e, 14);
    return 0.015;
  }
  function silenciador(pai, x, y, z, eixo = 'z', sent = 1) {
    const e = new THREE.Group(); e.position.set(x, y, z); pai.add(e); if (eixo === 'z') e.rotation.x = sent * Math.PI / 2; else if (eixo === 'x') e.rotation.z = -sent * Math.PI / 2;
    cil(0.0058, 0.004, m.latao, 0, 0.002, 0, 'y', e, 6); cil(0.0048, 0.014, m.bronze, 0, 0.011, 0, 'y', e, 18); malha(new THREE.SphereGeometry(0.0048, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.bronze, 0, 0.018, 0, e);
  }
  /**
   * Escape de válvula: vem com o silenciador de bronze; se o aluno ligar um tubo nessa via (para levar o escape a um silenciador
   * avulso, por exemplo), o silenciador dá lugar a um engate rápido. A bancada troca um pelo outro (g.userData.escapes).
   */
  function escapeTrocavel(g, via, pai, x, y, z, eixo, sent) { const a = pai.children.length; silenciador(pai, x, y, z, eixo, sent); qs(pai, x, y, z, eixo, sent); const sil = pai.children[a], eng = pai.children[a + 1]; eng.visible = false; (g.userData.escapes = g.userData.escapes || {})[via] = { sil, eng }; }
  /** Borne de segurança de 4 mm. */
  function borne(pai, x, y, z, cor, eixo = 'z') {
    const mt = cor === 'vermelho' ? m.vermelho : cor === 'azul' ? M(0x1b55a8, { roughness: 0.4 }) : m.preto, e = new THREE.Group(); e.position.set(x, y, z); pai.add(e); if (eixo === 'y') e.rotation.x = -Math.PI / 2;
    const a = cil(0.0056, 0.007, mt, 0, 0, 0.0035, 'z', e, 18); cil(0.0021, 0.0072, m.furo, 0, 0, 0.0037, 'z', e, 12); cil(0.0066, 0.0015, mt, 0, 0, 0.0008, 'z', e, 6); return a;
  }
  const impresso = (wmm, hmm, fundo, tinta, desenha) => textura((c, W, H) => { c.fillStyle = fundo; c.fillRect(0, 0, W, H); c.fillStyle = tinta; c.strokeStyle = tinta; c.textBaseline = 'middle'; c.textAlign = 'center'; desenha(c, W, H); }, Math.round(wmm * 8), Math.round(hmm * 8));
  const etiqueta = (txt, wmm, hmm, fundo = '#f4f4ee', tinta = '#16181a') => impresso(wmm, hmm, fundo, tinta, (c, W, H) => { c.font = `700 ${Math.round(H * 0.62)}px Arial`; c.fillText(txt, W / 2, H / 2 + 1, W - 6); });

  // =================================================================== cilindro DSNU Ø20 (ISO 6432)
  /** o = { curso, simples, ponta: 'empurrador' | 'carimbo', sensores: ['1B1','1B2'] }. Eixo +X, origem na face de trás. */
  function cilindro(o) {
    const { g, parte, ponto } = montagem(K), L = o.curso + 0.032, x0 = 0.02 + L, piezas = {};
    parte('Cabeçote traseiro', [-0.07, 0, 0], (p) => {
      tornoX([[0, 0], [0.0125, 0], [0.0142, 0.0016], [0.0142, 0.02], [0.0107, 0.02], [0.0107, 0.0255], [0.0099, 0.0255], [0.0099, 0.011], [0, 0.011]], m.anod, 0, 0, 0, p);
      caixaR(0.013, 0.007, 0.013, 0.001, m.anod, 0.0095, 0.0152, 0, p); caixaR(0.012, 0.016, 0.008, 0.002, m.anod, -0.006, 0, 0, p); cil(0.004, 0.0082, m.furo, -0.007, 0, 0, 'z', p, 14);
      qs(p, 0.0095, 0.0185, 0);
    }, 'Alumínio anodizado, cravado na camisa. Leva a via de avanço e o olhal de fixação.');
    ponto('A', 0.0095, 0.0335, 0);
    parte('Camisa', [0, 0, 0], (p) => { tornoX([[0.01, 0], [0.01065, 0], [0.01065, L], [0.01, L], [0.01, 0]], m.inox, 0.02, 0, 0, p, 48);
      if (o.simples) plaqueta(etiqueta('SIMPLES AÇÃO · MOLA', 34, 6, '#e9ebe6'), 0.034, 0.006, 0.02 + L / 2, 0.0077, 0.0077, p, 0, -Math.PI / 4).userData.semCorte = true; }, 'Tubo de aço inoxidável de alta liga, brunido por dentro: o êmbolo desliza nele.');
    parte('Cabeçote dianteiro e bucha guia', [0.05, 0, 0], (p) => {
      tornoX([[0.0042, -0.006], [0.0099, -0.006], [0.0099, 0], [0.0142, 0], [0.0142, 0.0184], [0.0125, 0.02], [0.011, 0.02], [0.011, 0.036], [0.0042, 0.036], [0.0042, -0.006]], m.anod, x0, 0, 0, p);
      caixaR(0.013, 0.007, 0.013, 0.001, m.anod, x0 + 0.0105, 0.0152, 0, p); cil(0.016, 0.006, m.aco, x0 + 0.027, 0, 0, 'x', p, 6);
      // dupla ação: engate da via B. Simples ação: não existe via B; no lugar fica o respiro da câmara da mola, com filtro de bronze sinterizado
      if (o.simples) { cil(0.0042, 0.0022, m.latao, x0 + 0.0105, 0.0198, 0, 'y', p, 6); cil(0.0031, 0.0036, m.bronze, x0 + 0.0105, 0.0226, 0, 'y', p, 14); cil(0.0012, 0.0004, m.furo, x0 + 0.0105, 0.0246, 0, 'y', p, 10); }
      else qs(p, x0 + 0.0105, 0.0185, 0);
      tornoX([[0.0041, 0], [0.006, 0], [0.006, 0.01], [0.0041, 0.01], [0.0041, 0]], m.bronze, x0 + 0.02, 0, 0, p);
    }, 'Alumínio anodizado com rosca M22×1,5 e porca. A bucha de bronze sinterizado guia a haste e o raspador de poliuretano não deixa a sujeira entrar.' + (o.simples ? ' No cilindro de simples ação não há segunda via: no lugar dela fica o respiro com filtro de bronze, por onde a câmara da mola respira para a atmosfera.' : ''));
    if (!o.simples) ponto('B', x0 + 0.0105, 0.0335, 0);
    const movel = new THREE.Group(); g.add(movel);
    const emb = parte('Êmbolo com ímã e vedações', [-0.02, 0.07, 0], (p) => {
      tornoX([[0.0041, 0], [0.0096, 0], [0.0096, 0.012], [0.0041, 0.012], [0.0041, 0]], m.anod, 0.026, 0, 0, p); tornoX([[0.0075, 0], [0.0098, 0], [0.0098, 0.004], [0.0075, 0.004], [0.0075, 0]], m.ima, 0.03, 0, 0, p);
      for (const dx of [0.0275, 0.0365]) anel(0.0092, 0.0011, m.borr, dx, 0, 0, 'x', p);
      for (const dx of [0.0252, 0.0388]) tornoX([[0.006, 0], [0.008, 0], [0.008, 0.0012], [0.006, 0.0012], [0.006, 0]], M(0xd8b24a, { roughness: 0.6 }), dx - 0.0006, 0, 0, p);
    }, 'Êmbolo de alumínio com duas gaxetas de lábio, anéis de amortecimento elástico e um ímã permanente: é o ímã que o sensor de proximidade enxerga por fora da camisa.');
    const haste = parte('Haste', [0.12, 0, 0], (p) => {
      const Lh = L + 0.042; cil(0.004, Lh, m.inox, 0.038 + Lh / 2, 0, 0, 'x', p, 24); const xt = 0.038 + Lh;
      cil(0.0065, 0.005, m.aco, xt - 0.012, 0, 0, 'x', p, 6);
      if (o.ponta === 'carimbo') { cil(0.014, 0.012, m.preto, xt + 0.0, 0, 0, 'x', p, 28); cil(0.013, 0.004, M(0x8a1c1c, { roughness: 0.9 }), xt + 0.008, 0, 0, 'x', p, 28); g.userData.ponta = xt + 0.010; }
      else { caixaR(0.006, 0.03, 0.044, 0.002, m.anod, xt + 0.003, 0, 0, p).rotation.y = Math.PI / 2; g.userData.ponta = xt + 0.006; }
    }, 'Aço inoxidável de alta liga Ø8 mm com rosca M8 na ponta.');
    movel.add(emb, haste); g.userData.partes.forEach((p) => { if (p === emb || p === haste) p.userData.movel = movel; });
    if (o.simples) piezas.mola = parte('Mola de retorno', [0.03, -0.06, 0], (p) => { const s = mola(0.0072, 9, 0.0007, m.mola, p); s.rotation.z = -Math.PI / 2; s.position.set(0.038, 0, 0); piezas.helice = s; }, 'No cilindro de simples ação o ar só empurra no avanço. Quem recua é a mola, quando a via A é descarregada.');
    const leds = {};
    (o.sensores || []).forEach((id, i) => {
      const xs = i === 0 ? 0.032 : 0.032 + o.curso;
      parte(`Sensor de proximidade ${id}`, [0, 0.05 + i * 0.012, 0.03], (p) => {
        anel(0.0112, 0.0009, m.aco, xs, 0, 0, 'x', p).userData.semCorte = true; caixaR(0.024, 0.0052, 0.0062, 0.001, m.preto, xs, 0.0134, 0, p); caixa(0.008, 0.002, 0.0064, m.amarelo, xs - 0.004, 0.0136, 0, p);
        leds[id] = led(0xffd21e, 0.0011, xs + 0.004, 0.0163, 0, p); cil(0.0014, 0.008, m.borr, xs + 0.015, 0.0134, 0, 'x', p, 8);
        plaqueta(etiqueta(id, 10, 4.5), 0.01, 0.0045, xs, 0.0134, 0.0033, p);
      }, 'Sensor eletrônico PNP (tipo SMT-8M) preso por abraçadeira. Liga quando o ímã do êmbolo passa embaixo dele. Três fios: marrom +24 V, azul 0 V e preto sinal.');
      g.userData.pontos[`cabo:${id}`] = { p: new THREE.Vector3(xs + 0.019, 0.0134, 0), d: new THREE.Vector3(1, 0, 0) };
    });
    g.userData.anima = (x, sens = {}) => { movel.position.x = x; if (piezas.helice) piezas.helice.scale.y = Math.max(0.004, L - 0.018 - x); for (const id in leds) acende(leds[id], !!sens[id], 2.2); };
    g.userData.anima(0); g.userData.eixoCorte = 'z';
    return g;
  }

  // =================================================================== válvulas de carretel (VUVS-L20, 21 mm)
  /**
   * o.tipo: 'v52_sol' | 'v52_sol2' | 'v52_pil' | 'v32_sol' | 'v32_botao' ; o.sol = ['1M1'] ; o.cor (botão)
   * Carretel ao longo de X. Vias de trabalho em cima; alimentação e escapes embaixo, na base de montagem.
   */
  function valvula(o) {
    const { g, parte, ponto } = montagem(K), tres = o.tipo.startsWith('v32'), botao = o.tipo === 'v32_botao';
    const cima = tres ? [['2', 0]] : [['4', -0.012], ['2', 0.012]], baixo = tres ? [['3', -0.012], ['1', 0.012]] : [['5', -0.024], ['1', 0], ['3', 0.024]];
    const sulcos = tres ? [[-0.015, 0.003]] : [[-0.027, -0.009], [-0.003, 0.015]];
    const CL = tres ? 0.05 : 0.074, H = 0.03, D = 0.021, yb = botao ? 0 : 0.016;          // corpo: comprimento, altura, largura; yb = altura da base
    const leds = {}, manuais = {};
    parte('Corpo da válvula', [0, 0, 0], (p) => {
      const faixa = (lista, y, h) => { let xa = -CL / 2; for (const [, x] of lista.concat([[null, CL / 2 + 0.003]])) { const xb = x - 0.003; if (xb > xa) caixa(xb - xa, h, 0.011, m.anod, (xa + xb) / 2, y, 0, p); xa = x + 0.003; } };
      faixa(cima, yb + H - 0.00475, 0.0095); faixa(baixo, yb + 0.00475, 0.0095);
      for (const s of [-1, 1]) caixa(CL, H, 0.005, m.anod, 0, yb + H / 2, s * 0.008, p);
      plaqueta(impresso(CL * 1000 - 8, 8, '#c9ced2', '#1b2a3a', (c, W, H2) => { c.font = `700 ${H2 * 0.55}px Arial`; c.textAlign = 'left'; c.fillText('FESTO', 8, H2 / 2 + 1); c.font = `${H2 * 0.36}px Arial`; c.textAlign = 'right'; c.fillText(tres ? '3/2  G1/8' : 'VUVS-L20  5/2  G1/8', W - 8, H2 / 2 + 1); }), CL - 0.008, 0.008, 0, yb + H / 2, D / 2 + 0.0002, p);
    }, 'Alumínio fundido. O furo central é a sede do carretel; as vias são furos transversais que chegam nele.');
    cima.forEach(([n, x]) => { ponto(n, x, yb + H + 0.015, 0); });
    const car = parte('Carretel', [0, 0.07, 0], (p) => {
      const perfil = [[0.0001, -CL / 2 + 0.004]]; let xa = -CL / 2 + 0.004;
      for (const [a, b] of sulcos) { perfil.push([0.0053, xa], [0.0053, a], [0.0028, a + 0.0012], [0.0028, b - 0.0012], [0.0053, b]); xa = b; }
      perfil.push([0.0053, CL / 2 - 0.016], [0.0001, CL / 2 - 0.016]);
      tornoX(perfil, m.inox, 0, yb + H / 2, 0, p);
      const ors = [-CL / 2 + 0.008, CL / 2 - 0.02]; sulcos.forEach(([a, b]) => ors.push(a - 0.0025, b + 0.0025));
      for (const x of ors) anel(0.0048, 0.0009, m.borr, x, yb + H / 2, 0, 'x', p).userData.semCorte = true;
    }, 'Êmbolo distribuidor: os ressaltos com anéis de vedação fecham as vias e os rebaixos ligam uma via na outra. Ele anda 12 mm entre as duas posições.');
    parte('Base de montagem', [0, -0.06, 0], (p) => {
      if (botao) return;
      const faixa = (y, h, z, d) => { let xa = -CL / 2 - 0.004; for (const [, x] of baixo.concat([[null, CL / 2 + 0.007]])) { const xb = x - 0.003; if (xb > xa) caixa(xb - xa, h, d, m.cinzaCl, (xa + xb) / 2, y, z, p); xa = x + 0.003; } };
      faixa(0.011, 0.01, 0, 0.011); caixa(CL + 0.008, 0.006, 0.04, m.cinzaCl, 0, 0.003, 0.004, p); caixa(CL + 0.008, 0.01, 0.0105, m.cinzaCl, 0, 0.011, -0.0108, p); caixa(CL + 0.008, 0.01, 0.013, m.cinzaCl, 0, 0.011, 0.0175, p);
      for (const [n, x] of baixo) { if (n === '1') qs(p, x, 0.011, 0.024, 'z', 1); else escapeTrocavel(g, n, p, x, 0.011, 0.024, 'z', 1); }
      for (const s of [-1, 1]) cil(0.0028, 0.0015, m.aco, s * (CL / 2 - 0.002), 0.0062, 0.018, 'y', p, 6);
    }, 'Leva a alimentação (via 1) e os escapes (vias 3 e 5) com silenciadores de bronze sinterizado.');
    if (!botao) baixo.forEach(([n, x]) => { ponto(n, x, 0.011, 0.039, 0, 0, 1); });
    parte('Engates das vias de trabalho', [0, 0.11, 0], (p) => { cima.forEach(([, x]) => qs(p, x, yb + H, 0)); }, 'Engates rápidos QS: o tubo entra e trava; apertando o anel azul ele solta.');
    // ---- acionamentos nas pontas: esquerda (-X) empurra o carretel para +X = posição acionada (14)
    const piloto = (lado, id, nome) => parte(nome, [lado * 0.07, 0.02, 0], (p) => {
      const x = lado * (CL / 2 + 0.011);
      caixaR(0.022, H, D, 0.0015, m.cinza, x, yb + H / 2, 0, p); cil(0.003, 0.0022, m.azul, x, yb + H * 0.3, D / 2, 'z', p, 12).userData.acao = { cmd: 'manual', id: o.id, lado: lado < 0 ? '14' : '12', segura: true }; manuais[lado < 0 ? '14' : '12'] = p.children[p.children.length - 1];
      caixa(0.0042, 0.0006, 0.0004, m.furo, x, yb + H * 0.3, D / 2 + 0.0012, p);
      // bobina: carretel de fio (oco) com o núcleo móvel de aço dentro
      const bob = torno([[0.0034, 0], [0.0141, 0], [0.0141, 0.025], [0.0034, 0.025], [0.0034, 0]], m.preto, x, yb + H + 0.001, 0, p, 4); bob.rotation.y = Math.PI / 4;
      const fioCobre = torno([[0.0042, 0], [0.0085, 0], [0.0085, 0.019], [0.0042, 0.019], [0.0042, 0]], M(0xb5651d, { metalness: 0.7, roughness: 0.45 }), x, yb + H + 0.004, 0, p, 24); fioCobre.userData.semCorte = false;
      cil(0.0028, 0.016, m.aco, x, yb + H + 0.011, 0, 'y', p, 14);
      caixaR(0.02, 0.012, 0.03, 0.0015, m.preto, x, yb + H + 0.033, 0, p);
      leds[id] = led(0xffd21e, 0.0014, x, yb + H + 0.0395, 0.006, p); plaqueta(etiqueta(id, 12, 5), 0.012, 0.005, x, yb + H + 0.016, D / 2 + 0.0003, p);
      for (const [k, zz] of [['1', 0.0085], ['2', -0.0085]]) { borne(p, x, yb + H + 0.039, zz - 0.0, 'preto', 'y'); ponto(`${id}:${k}`, x, yb + H + 0.048, zz); }
    }, 'Válvula piloto com solenoide de 24 Vcc (2,6 W). Energizada, o núcleo sobe e deixa o ar da via 1 empurrar o carretel: é por isso que a válvula precisa de pressão para comutar. O parafuso azul é o acionamento manual auxiliar.');
    const tampa = (lado, nome, texto, comMola) => parte(nome, [lado * 0.06, 0, 0], (p) => {
      const x = lado * (CL / 2 + 0.005); caixaR(0.01, H, D, 0.0015, m.cinza, x, yb + H / 2, 0, p);
      if (comMola) { const s = mola(0.0036, 6, 0.0006, m.mola, p); s.rotation.z = Math.PI / 2; s.position.set(CL / 2 - 0.001, yb + H / 2, 0); s.scale.y = 0.015; g.userData.molaRet = s; }
    }, texto);
    if (o.tipo === 'v52_sol' || o.tipo === 'v32_sol') { piloto(-1, o.sol[0], `Piloto e solenoide ${o.sol[0]}`); tampa(1, 'Tampa e mola de retorno', 'Sem sinal, a mola devolve o carretel para a posição de repouso (válvula monoestável).', true); }
    else if (o.tipo === 'v52_sol2') { piloto(-1, o.sol[0], `Piloto e solenoide ${o.sol[0]}`); piloto(1, o.sol[1], `Piloto e solenoide ${o.sol[1]}`); }
    else if (o.tipo === 'v52_pil') { for (const [lado, n] of [[-1, '14'], [1, '12']]) { parte(`Tampa do piloto ${n}`, [lado * 0.06, 0, 0], (p) => { const x = lado * (CL / 2 + 0.006); caixaR(0.012, H, D, 0.0015, m.cinza, x, yb + H / 2, 0, p); qs(p, x, yb + H, 0, 'y', 1, 0.004); }, `Um pulso de ar na via ${n} empurra o carretel. Sem ar nos dois lados ele fica onde estava (memória).`); ponto(n, lado * (CL / 2 + 0.006), yb + H + 0.015, 0); } }
    else if (botao) {
      tampa(1, 'Tampa e mola de retorno', 'A mola devolve o carretel quando o botão é solto.', true);
      const b = parte('Botão de acionamento', [-0.06, 0, 0], (p) => { caixaR(0.008, H * 0.8, D * 0.9, 0.001, m.cinza, -CL / 2 - 0.004, H / 2, 0, p); cil(0.004, 0.012, m.aco, -CL / 2 - 0.012, H / 2, 0, 'x', p, 12); const c = cil(0.015, 0.008, o.cor === 'vermelho' ? m.vermelho : m.verde, -CL / 2 - 0.02, H / 2, 0, 'x', p, 28); c.userData.acao = { cmd: 'botao', id: o.id, segura: true }; }, 'Acionamento muscular: apertando, o carretel desce e liga a via 1 na via 2.');
      g.userData.botao = b; baixo.forEach(([n, x]) => { ponto(n, x, -0.015, 0, 0, -1, 0); }); parte('Engates de alimentação e escape', [0, -0.08, 0], (p) => { for (const [n, x] of baixo) { if (n === '1') qs(p, x, 0, 0, 'y', -1); else escapeTrocavel(g, n, p, x, 0, 0, 'y', -1); } });
      g.userData.pontos['3'] = undefined; delete g.userData.pontos['3'];
    }
    const curso = 0.012;
    g.userData.anima = (s, sol = {}) => { car.position.x = car.userData.base.x + s * curso + (car.userData.exp || 0); if (g.userData.molaRet) g.userData.molaRet.scale.y = 0.015 - s * curso; if (g.userData.botao) g.userData.botao.position.x = g.userData.botao.userData.base.x + s * 0.006; for (const id in leds) acende(leds[id], !!sol[id], 2.2); };
    g.userData.anima(0); g.userData.eixoCorte = 'z'; g.userData.altura = yb + H;
    return g;
  }

  // =================================================================== reguladora de fluxo unidirecional (tipo GRLA, em linha)
  function fluxo(o) {
    const { g, parte, ponto } = montagem(K); let agulha;
    parte('Corpo', [0, 0, 0], (p) => {
      for (const s of [-1, 1]) { caixa(0.034, 0.016, 0.005, m.anod, 0, 0.012, s * 0.0055, p); caixa(0.014, 0.005, 0.006, m.anod, s * 0.01, 0.0175, 0, p); }
      caixa(0.034, 0.005, 0.006, m.anod, 0, 0.0065, 0, p); caixa(0.0025, 0.0025, 0.006, m.anod, 0, 0.01025, 0, p); caixa(0.034, 0.004, 0.016, m.cinzaCl, 0, 0.002, 0, p);
      plaqueta(impresso(30, 5, '#c9ced2', '#1b2a3a', (c, W, H) => { c.lineWidth = 2; c.beginPath(); c.moveTo(W * 0.2, H / 2); c.lineTo(W * 0.8, H / 2); c.lineTo(W * 0.72, H * 0.25); c.moveTo(W * 0.8, H / 2); c.lineTo(W * 0.72, H * 0.75); c.stroke(); c.font = `700 ${H * 0.5}px Arial`; c.fillText('1', W * 0.08, H / 2 + 1); c.fillText('2', W * 0.92, H / 2 + 1); }), 0.03, 0.005, 0, 0.012, 0.0082, p);
    }, 'Corpo de alumínio com a passagem estrangulada e, em paralelo, uma válvula de retenção.');
    parte('Parafuso de ajuste (agulha)', [0, 0.06, 0], (p) => {
      agulha = new THREE.Group(); agulha.position.set(0, 0.012, 0); p.add(agulha);
      torno([[0.0001, -0.004], [0.0022, 0.001], [0.0022, 0.012], [0.0001, 0.012]], m.inox, 0, 0, 0, agulha, 20); const k = cil(0.0062, 0.007, m.azul, 0, 0.0185, 0, 'y', agulha, 14); k.userData.acao = { cmd: 'fluxo', id: o.id, ajuste: true }; caixa(0.009, 0.001, 0.0012, m.furo, 0, 0.0222, 0, agulha);
      cil(0.0052, 0.003, m.aco, 0, 0.0222 - 0.012 + 0.0015, 0, 'y', p, 6);
    }, 'Girando, a agulha cônica abre ou fecha a passagem. Fechada, o ar só passa no sentido livre. A contraporca trava o ajuste.');
    parte('Retenção', [0, -0.05, 0], (p) => { anel(0.0038, 0.0011, M(0xd8b24a, { roughness: 0.6 }), 0.004, 0.0085, 0, 'x', p).userData.semCorte = true; malha(new THREE.SphereGeometry(0.0022, 12, 8), m.inox, 0.006, 0.0085, 0, p); }, 'No sentido livre (1 → 2) o ar levanta a vedação e passa sem restrição. No sentido contrário ela fecha e o ar é obrigado a passar pela agulha.');
    parte('Engates', [0.05, 0, 0], (p) => { qs(p, -0.017, 0.012, 0, 'x', -1); qs(p, 0.017, 0.012, 0, 'x', 1); });
    ponto('1', -0.032, 0.012, 0, -1, 0, 0); ponto('2', 0.032, 0.012, 0, 1, 0, 0);
    g.userData.anima = (aj) => { agulha.position.y = 0.012 + (aj / 100) * 0.004; agulha.rotation.y = (aj / 100) * Math.PI * 6; };
    g.userData.anima(100); g.userData.eixoCorte = 'z'; return g;
  }

  // =================================================================== elementos lógicos e escape rápido
  function logica(o) {
    const { g, parte, ponto } = montagem(K), t = o.tipo; let movel;
    parte('Corpo', [0, 0, 0], (p) => {
      for (const s of [-1, 1]) caixa(0.03, 0.02, 0.005, m.anod, 0, 0.012, s * 0.0065, p);
      caixa(0.03, 0.006, 0.008, m.anod, 0, 0.005, 0, p); for (const s of [-1, 1]) caixa(0.011, 0.006, 0.008, m.anod, s * 0.0095, 0.019, 0, p); caixa(0.03, 0.003, 0.018, m.cinzaCl, 0, 0.0005, 0, p);
      plaqueta(impresso(26, 9, '#c9ced2', '#1b2a3a', (c, W, H) => { c.font = `700 ${H * 0.5}px Arial`; c.fillText(t === 'ou' ? '≥1  OU' : t === 'e' ? '&  E' : 'ESCAPE RÁPIDO', W / 2, H / 2 + 1, W - 8); }), 0.026, 0.009, 0, 0.012, 0.0092, p);
    });
    parte(t === 'ou' ? 'Esfera' : t === 'e' ? 'Êmbolo duplo' : 'Vedação de lábio', [0, 0, 0.05], (p) => {
      movel = new THREE.Group(); movel.position.set(0, 0.012, 0); p.add(movel);
      if (t === 'ou') malha(new THREE.SphereGeometry(0.0036, 16, 12), m.inox, 0, 0, 0, movel);
      else if (t === 'e') { cil(0.0012, 0.012, m.inox, 0, 0, 0, 'x', movel, 10); for (const s of [-1, 1]) cil(0.0036, 0.002, m.latao, s * 0.006, 0, 0, 'x', movel, 16); }
      else { cil(0.0038, 0.002, M(0xd8b24a, { roughness: 0.6 }), 0, 0, 0, 'x', movel, 18); }
    }, t === 'ou' ? 'A esfera é empurrada pelo lado que tem pressão e fecha o outro lado: qualquer uma das entradas chega à saída.' : t === 'e' ? 'Com pressão num lado só, o êmbolo fecha esse lado. Só quando chegam os dois sinais um deles passa para a saída.' : 'Com pressão na via 1 a vedação fecha o escape e alimenta o cilindro. Quando a via 1 descarrega, a vedação vira e o ar do cilindro sai direto pela via 3, sem voltar até a válvula.');
    parte('Engates', [0, 0.05, 0], (p) => { if (t === 'escape') { qs(p, -0.015, 0.012, 0, 'x', -1); qs(p, 0, 0.022, 0); escapeTrocavel(g, '3', p, 0.015, 0.012, 0, 'x', 1); } else { qs(p, -0.015, 0.012, 0, 'x', -1); qs(p, 0.015, 0.012, 0, 'x', 1); qs(p, 0, 0.022, 0); } });
    if (t === 'escape') { ponto('1', -0.03, 0.012, 0, -1, 0, 0); ponto('2', 0, 0.037, 0); ponto('3', 0.034, 0.012, 0, 1, 0, 0); } else { ponto('1', -0.03, 0.012, 0, -1, 0, 0); ponto('11', 0.03, 0.012, 0, 1, 0, 0); ponto('2', 0, 0.037, 0); }
    g.userData.anima = (pos) => { movel.position.x = pos * 0.005; }; g.userData.eixoCorte = 'z'; return g;
  }
  /** Silenciador avulso: engate rápido de um lado, corpo sextavado de latão e o cartucho de bronze sinterizado do outro, num suporte de placa. */
  function silenciadorAvulso() {
    const { g, parte, ponto } = montagem(K);
    parte('Suporte', [0, -0.03, 0], (p) => { caixaR(0.016, 0.004, 0.016, 0.0015, m.cinzaCl, 0, 0.002, 0, p); caixa(0.008, 0.008, 0.008, m.cinza, 0, 0.008, 0, p); }, 'Suporte de encaixe na placa perfilada.');
    parte('Engate rápido', [-0.03, 0, 0], (p) => { qs(p, -0.006, 0.014, 0, 'x', -1); }, 'Engate rápido para tubo de 4 mm: é por aqui que chega o ar de escape.');
    parte('Corpo', [0, 0.02, 0], (p) => { cil(0.0068, 0.012, m.latao, 0, 0.014, 0, 'x', p, 6); }, 'Corpo sextavado de latão.');
    parte('Cartucho de bronze sinterizado', [0.03, 0, 0], (p) => { silenciador(p, 0.006, 0.014, 0, 'x', 1); }, 'Bronze poroso: o ar sai por milhares de poros em vez de um furo só, e o estalo do escape vira um chiado baixo. Também segura a sujeira.');
    ponto('1', -0.02, 0.014, 0, -1, 0, 0); return g;
  }
  function conexaoT() {
    const { g, parte, ponto } = montagem(K);
    parte('Conexão T', [0, 0, 0], (p) => { cil(0.0055, 0.03, m.cinza, 0, 0.012, 0, 'x', p, 16); cil(0.0055, 0.012, m.cinza, 0, 0.018, 0, 'y', p, 16); caixa(0.01, 0.006, 0.01, m.cinzaCl, 0, 0.003, 0, p); for (const s of [-1, 1]) cil(0.005, 0.003, m.azul, s * 0.0155, 0.012, 0, 'x', p, 16); cil(0.005, 0.003, m.azul, 0, 0.0245, 0, 'y', p, 16); });
    ponto('a', -0.018, 0.012, 0, -1, 0, 0); ponto('b', 0.018, 0.012, 0, 1, 0, 0); ponto('c', 0, 0.027, 0); return g;
  }
  function manometro(o = {}) {
    const { g, parte, ponto } = montagem(K), R = o.r || 0.02; let pont;
    const face = textura((c, W, H) => { c.fillStyle = '#fbfbf8'; c.beginPath(); c.arc(W / 2, H / 2, W / 2, 0, 7); c.fill(); c.strokeStyle = '#15171a'; c.fillStyle = '#15171a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 0; i <= 50; i++) { const a = (-225 + i * 5.4) * Math.PI / 180, r1 = W * (i % 5 ? 0.42 : 0.38); c.lineWidth = i % 5 ? 1.5 : 3; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * W * 0.46, H / 2 + Math.sin(a) * W * 0.46); c.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1); c.stroke(); if (i % 10 === 0) { c.font = `700 ${W * 0.1}px Arial`; c.fillText(String(i / 5), W / 2 + Math.cos(a) * W * 0.29, H / 2 + Math.sin(a) * W * 0.29); } }
      c.font = `${W * 0.085}px Arial`; c.fillText('bar', W / 2, H * 0.68); c.strokeStyle = '#1e9a3c'; c.lineWidth = 5; c.beginPath(); c.arc(W / 2, H / 2, W * 0.475, (-225 + 4 * 27) * Math.PI / 180, (-225 + 7 * 27) * Math.PI / 180); c.stroke(); }, 256, 256);
    parte('Manômetro', [0, 0, 0.03], (p) => {
      cil(R, 0.012, m.preto, 0, 0, 0.006, 'z', p, 36); const f = new THREE.Mesh(new THREE.CircleGeometry(R * 0.93, 36), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 })); f.position.set(0, 0, 0.0122); p.add(f);
      pont = new THREE.Group(); pont.position.set(0, 0, 0.0128); p.add(pont); const a = new THREE.Mesh(new THREE.BoxGeometry(R * 0.82, R * 0.05, 0.0004), new THREE.MeshBasicMaterial({ color: 0xc9261c })); a.position.x = R * 0.3; pont.add(a);
      const v = new THREE.Mesh(new THREE.CircleGeometry(R * 0.94, 36), m.copo); v.position.z = 0.0135; p.add(v); cil(0.004, 0.012, m.latao, 0, -R - 0.004, 0.005, 'y', p, 6);
    }, 'Tubo de Bourdon: a pressão desenrola o tubo curvo e o mecanismo gira o ponteiro. Mostra a pressão manométrica em bar.');
    if (!o.embutido) { parte('Engate', [0, -0.04, 0], (p) => { qs(p, 0, -R - 0.01, 0.005, 'y', -1); }); ponto('1', 0, -R - 0.025, 0.005, 0, -1, 0); }
    g.userData.anima = (bar) => { pont.rotation.z = (225 - Math.max(0, Math.min(10, bar)) * 27) * Math.PI / 180; }; g.userData.anima(0); return g;
  }
  function pressostato(id = 'B3') {
    const { g, parte, ponto } = montagem(K); let botao;
    parte('Pressostato', [0, 0, 0], (p) => { caixaR(0.036, 0.046, 0.03, 0.002, m.cinza, 0, 0.027, 0, p); caixaR(0.036, 0.004, 0.034, 0.001, m.cinzaCl, 0, 0.002, 0, p); botao = cil(0.008, 0.008, m.azul, 0, 0.054, 0, 'y', p, 18); botao.userData.acao = { cmd: 'pressostato', id, ajuste: true };
      plaqueta(impresso(30, 12, '#f4f4ee', '#16181a', (c, W, H) => { c.font = `700 ${H * 0.36}px Arial`; c.fillText(`${id}  PRESSOSTATO`, W / 2, H * 0.3, W - 6); c.font = `${H * 0.3}px Arial`; c.fillText('13 ─┤ p ├─ 14', W / 2, H * 0.72); }), 0.03, 0.012, 0, 0.034, 0.0152, p);
      borne(p, -0.009, 0.016, 0.015, 'preto'); borne(p, 0.009, 0.016, 0.015, 'preto'); qs(p, -0.018, 0.03, 0, 'x', -1); });
    ponto('1', -0.033, 0.03, 0, -1, 0, 0); ponto(`${id}:13`, -0.009, 0.016, 0.024, 0, 0, 1); ponto(`${id}:14`, 0.009, 0.016, 0.024, 0, 0, 1); return g;
  }
  function distribuidor() {
    const { g, parte, ponto } = montagem(K);
    parte('Bloco distribuidor', [0, 0, 0], (p) => { caixaR(0.15, 0.024, 0.028, 0.002, m.anod, 0, 0.016, 0, p); caixa(0.15, 0.004, 0.036, m.cinzaCl, 0, 0.002, 0, p); cil(0.012, 0.014, m.azul, 0.082, 0.016, 0, 'x', p, 24);
      plaqueta(impresso(140, 8, '#c9ced2', '#1b2a3a', (c, W, H) => { c.font = `700 ${H * 0.6}px Arial`; for (let i = 0; i < 8; i++) c.fillText(String(i + 1), W * (0.5 + (i - 3.5) * 0.117), H / 2 + 1); }), 0.14, 0.008, 0, 0.016, 0.0142, p); });
    parte('Engates de fechamento automático', [0, 0.05, 0], (p) => { for (let i = 0; i < 8; i++) qs(p, (i - 3.5) * 0.0164, 0.028, 0); }, 'Cada saída tem uma retenção: sem tubo ela fica fechada, com o tubo encaixado ela abre.');
    for (let i = 0; i < 8; i++) ponto(String(i + 1), (i - 3.5) * 0.0164, 0.043, 0);
    ponto('entrada', 0.09, 0.016, 0, 1, 0, 0); return g;
  }

  // =================================================================== Lubrefil (unidade de conservação, módulos de 40 mm)
  function lubrefil() {
    const { g, parte, ponto } = montagem(K), W = 0.04, yc = 0.2, pz = {};
    const corpo = (p, x, nome) => { for (const s of [-1, 1]) { caixa(W - 0.001, 0.05, 0.006, m.anod, x, yc, s * 0.018, p); caixa(W - 0.001, 0.007, 0.03, m.anod, x, yc + s * 0.0215, 0, p); caixa(0.005, 0.036, 0.03, m.anod, x + s * (W / 2 - 0.003), yc + (s > 0 ? 0.006 : -0.006), 0, p).scale.y = 0.66; } caixa(W - 0.004, 0.012, 0.0006, m.azulEsc, x, yc + 0.017, 0.0213, p); plaqueta(impresso(34, 7, '#0a4f8a', '#ffffff', (c, Wp, H) => { c.font = `700 ${H * 0.6}px Arial`; c.fillText(nome, Wp / 2, H / 2 + 1, Wp - 6); }), 0.034, 0.007, x, yc + 0.017, 0.0217, p); };
    const copo = (p, x, cheio) => { torno([[0.0001, -0.074], [0.012, -0.074], [0.017, -0.066], [0.0178, -0.02], [0.0178, 0], [0.0168, 0], [0.0168, -0.02], [0.016, -0.065], [0.0112, -0.073], [0.0001, -0.073]], m.copo, x, yc - 0.025, 0, p, 36).userData.semCorte = true;
      cil(0.0192, 0.006, m.cinza, x, yc - 0.028, 0, 'y', p, 30); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; caixa(0.003, 0.05, 0.0012, m.cinza, x + Math.cos(a) * 0.0186, yc - 0.056, Math.sin(a) * 0.0186, p).rotation.y = -a + Math.PI / 2; }
      cil(0.0192, 0.004, m.cinza, x, yc - 0.083, 0, 'y', p, 30); return cheio; };
    parte('Suporte de fixação', [0, 0, -0.06], (p) => { caixa(0.15, 0.09, 0.004, m.cinzaCl, 0, yc, -0.026, p); caixa(0.012, yc + 0.02, 0.03, m.cinzaCl, -0.062, (yc + 0.02) / 2, -0.04, p); caixa(0.012, yc + 0.02, 0.03, m.cinzaCl, 0.062, (yc + 0.02) / 2, -0.04, p); caixa(0.16, 0.006, 0.05, m.cinzaCl, 0, 0.003, -0.035, p); });
    parte('Válvula de fechamento (liga-desliga)', [-0.08, 0, 0], (p) => {
      corpo(p, -W, 'FECHAMENTO'); pz.reg = new THREE.Group(); pz.reg.position.set(-W, yc + 0.025, 0); p.add(pz.reg);
      cil(0.014, 0.018, m.azul, 0, 0.011, 0, 'y', pz.reg, 24).userData.acao = { cmd: 'registro' }; cil(0.004, 0.03, m.inox, 0, -0.012, 0, 'y', pz.reg, 12); torno([[0.0001, -0.011], [0.0085, -0.011], [0.0085, 0.011], [0.0001, 0.011]], m.latao, 0, -0.025, 0, pz.reg, 20); caixa(0.02, 0.007, 0.007, m.furo, 0, -0.025, 0, pz.reg); const al = caixaR(0.034, 0.008, 0.008, 0.002, m.azul, 0.006, 0.022, 0, pz.reg); al.userData.acao = { cmd: 'registro' };
      silenciador(p, -W, yc - 0.025, 0, 'y', -1); qs(p, -W * 1.5, yc, 0, 'x', -1, 0.0065);
    }, 'Válvula 3/2 manual: aberta, deixa o ar entrar na bancada; fechada, corta a entrada e descarrega o que ficou depois dela. É a primeira coisa a fechar antes de mexer nos tubos.');
    parte('Regulador de pressão: manopla, mola e diafragma', [0, 0.09, 0], (p) => {
      pz.manopla = new THREE.Group(); pz.manopla.position.set(0, yc + 0.025, 0); p.add(pz.manopla);
      torno([[0.0118, 0], [0.013, 0], [0.0155, 0.004], [0.0155, 0.03], [0.013, 0.034], [0.0001, 0.034], [0.0001, 0.031], [0.0118, 0.031], [0.0118, 0]], m.preto, 0, 0.012, 0, pz.manopla, 12).userData.acao = { cmd: 'regulador', ajuste: true }; torno([[0.0156, 0], [0.0166, 0], [0.0166, 0.003], [0.0156, 0.003], [0.0156, 0]], m.azul, 0, 0.0105, 0, pz.manopla, 24); cil(0.0028, 0.02, m.aco, 0, 0.032, 0, 'y', pz.manopla, 10); cil(0.0085, 0.002, m.aco, 0, 0.022, 0, 'y', pz.manopla, 16);
      torno([[0.0105, 0], [0.013, 0], [0.013, 0.014], [0.0105, 0.014], [0.0105, 0]], m.cinza, 0, yc + 0.025, 0, p, 24);
      const s = mola(0.0075, 7, 0.0011, m.mola, p); s.position.set(0, yc + 0.028, 0); s.scale.y = 0.03; pz.molaReg = s; cil(0.0102, 0.0018, m.borr, 0, yc + 0.0262, 0, 'y', p, 28); cil(0.0022, 0.03, m.inox, 0, yc + 0.011, 0, 'y', p, 12); torno([[0.0001, 0], [0.006, 0], [0.004, 0.005], [0.0001, 0.005]], m.latao, 0, yc - 0.009, 0, p, 18);
      for (const sx of [-1, 1]) caixa(0.008, 0.003, 0.03, m.anod, sx * 0.0085, yc - 0.0025, 0, p);                                 // sede do obturador: separa a entrada da saída
    }, 'A manopla comprime a mola sobre o diafragma. Quando a pressão da saída chega no valor ajustado, o diafragma sobe e o obturador fecha a entrada. Se a saída passar do ajuste, o excesso escapa (regulador com alívio).');
    parte('Corpo do filtro regulador', [0, 0, 0], (p) => { corpo(p, 0, 'FILTRO REGULADOR'); }, 'Bloco de alumínio com a entrada à esquerda e a saída à direita.');
    const man = manometro({ r: 0.019, embutido: true }); man.position.set(0, yc - 0.003, 0.021); const pm = parte('Manômetro do regulador', [0, 0, 0.07], (p) => { p.add(man); }, 'Mostra a pressão depois do regulador: é a pressão de trabalho da bancada.');
    parte('Copo do filtro, defletor e elemento filtrante', [0, -0.1, 0], (p) => {
      copo(p, 0); torno([[0.004, 0], [0.008, 0], [0.008, 0.03], [0.004, 0.03], [0.004, 0]], M(0xc9a85a, { roughness: 0.95 }), 0, yc - 0.065, 0, p, 20); cil(0.013, 0.002, m.cinza, 0, yc - 0.069, 0, 'y', p, 24);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; caixa(0.006, 0.006, 0.0008, m.cinza, Math.cos(a) * 0.012, yc - 0.03, Math.sin(a) * 0.012, p).rotation.set(0.5, -a, 0); }
      pz.agua = cil(0.0108, 1, m.agua, 0, yc - 0.098, 0, 'y', p, 24); pz.agua.userData.semCorte = true; const d = cil(0.004, 0.008, m.preto, 0, yc - 0.105, 0, 'y', p, 12); d.userData.acao = { cmd: 'dreno' };
    }, 'O defletor faz o ar girar: a água e a sujeira grossa são jogadas na parede do copo e escorrem para o fundo. Depois o ar atravessa o elemento filtrante (40 µm). O dreno embaixo tira o condensado.');
    parte('Lubrificador: corpo e cúpula do conta-gotas', [0.08, 0.04, 0], (p) => { corpo(p, W, 'LUBRIFICADOR'); for (const sx of [-1, 1]) torno([[0.0001, 0], [0.008, 0], [0.003, 0.012], [0.0001, 0.012]], m.latao, W + sx * 0.012, yc, 0, p, 16).rotation.z = sx * Math.PI / 2; torno([[0.0001, 0.014], [0.006, 0.012], [0.0068, 0], [0.006, 0], [0.0052, 0.011], [0.0001, 0.013]], m.copo, W, yc + 0.025, 0, p, 20).userData.semCorte = true; cil(0.0075, 0.003, m.cinza, W, yc + 0.0265, 0, 'y', p, 20); cil(0.0008, 0.008, m.latao, W, yc + 0.03, 0, 'y', p, 8); cil(0.004, 0.004, m.azul, W + 0.012, yc + 0.027, 0, 'y', p, 12); qs(p, W * 1.5, yc, 0, 'x', 1, 0.0065); },
      'O ar passa por um venturi que cria uma depressão e puxa o óleo do copo pelo tubo pescador. O óleo pinga na cúpula (dá para contar as gotas) e é levado em névoa para as válvulas e cilindros.');
    parte('Copo do lubrificador, óleo e tubo pescador', [0.08, -0.1, 0], (p) => { copo(p, W); cil(0.0152, 0.034, m.oleo, W, yc - 0.079, 0, 'y', p, 24).userData.semCorte = true; cil(0.0013, 0.065, m.latao, W, yc - 0.062, 0, 'y', p, 8); cil(0.003, 0.005, M(0xc9a85a, { roughness: 0.95 }), W, yc - 0.094, 0, 'y', p, 10); }, 'Óleo mineral fino para pneumática (ISO VG 32).');
    ponto('entrada', -W * 1.5 - 0.018, yc, 0, -1, 0, 0); ponto('saida', W * 1.5 + 0.018, yc, 0, 1, 0, 0);
    g.userData.anima = (s) => { man.userData.anima(s.rede); pz.reg.rotation.y = s.registro ? 0 : Math.PI / 2; pz.manopla.rotation.y = s.pReg * 1.6; pz.manopla.position.y = yc + 0.025 - s.pReg * 0.0006; pz.molaReg.scale.y = 0.03 - s.pReg * 0.0012; pz.agua.scale.y = 0.002 + s.condensado * 0.022; pz.agua.position.y = yc - 0.0975 + pz.agua.scale.y / 2; };
    g.userData.anima({ rede: 0, registro: false, pReg: 6, condensado: 0.15 }); g.userData.eixoCorte = 'z'; return g;
  }

  // =================================================================== compressor de parafuso (gabinete de 960 × 690 × 1187 mm) e reservatório
  /** Rotor helicoidal: perfil de lóbulos extrudado e torcido ao longo do eixo. */
  function rotor(lobulos, R, comp, torcao, mt, femea) {
    const s = new THREE.Shape(), N = lobulos * 16;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, k = Math.cos(a * lobulos), r = femea ? R * (0.82 - 0.2 * Math.pow(Math.max(0, k), 0.7)) : R * (0.62 + 0.38 * Math.pow(Math.max(0, k), 0.6)); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: comp, steps: 28, bevelEnabled: false }), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i), a = (z / comp) * torcao, x = pos.getX(i), y = pos.getY(i); pos.setXY(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)); }
    geo.computeVertexNormals(); const o = new THREE.Mesh(geo, mt); o.castShadow = true; return o;
  }
  /**
   * Compressor de parafuso Ingersoll Rand R5.5i (série R 4-11 kW): 960 × 690 × 1187 mm, 280 kg.
   * Arranjo do catálogo: conjunto de acionamento empilhado na vertical (unidade compressora em cima do motor TEFC, correia atrás),
   * unidade "tudo em um" com o separador de ar e óleo integrado, mangueiras de PTFE com malha de aço, resfriador combinado
   * com ventilador, separador de água ciclônico e controlador Xe-70M (visor monocromático de 240 × 160 pontos).
   * A posição exata de cada peça dentro do gabinete é uma leitura do catálogo, não uma cópia do desenho de fábrica.
   */
  function compressor() {
    const { g, parte, ponto } = montagem(K), Lx = 0.96, Ly = 1.1865, Lz = 0.69, ZF = Lz / 2, XF = Lx / 2, pz = {};
    const chapa = M(0xd6d8d3, { roughness: 0.5, metalness: 0.15 }), ferro = M(0x3b4045, { roughness: 0.62, metalness: 0.35 }), corMotor = M(0x6a7177, { roughness: 0.5, metalness: 0.35 }), zinco = M(0xb9bdbd, { metalness: 0.85, roughness: 0.42 }), branco = M(0xe9e9e4, { roughness: 0.5 }), cobre = M(0xb87333, { metalness: 0.85, roughness: 0.35 });
    const veneziana = textura((c, W, H) => { c.fillStyle = '#d6d8d3'; c.fillRect(0, 0, W, H); for (let y = 6; y < H; y += 12) { c.fillStyle = '#33373b'; c.fillRect(8, y, W - 16, 5); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(8, y + 5, W - 16, 1.5); } }, 128, 256);
    const furado = textura((c, W, H) => { c.fillStyle = '#2c2f33'; c.fillRect(0, 0, W, H); c.fillStyle = '#0c0d0e'; for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < W; x += 8) { c.beginPath(); c.arc(x + 2, y + 4, 2.6, 0, 7); c.fill(); } }, 128, 128, [5, 5]);
    const aletas = textura((c, W, H) => { c.fillStyle = '#aab0b4'; c.fillRect(0, 0, W, H); c.fillStyle = '#4b5156'; for (let x = 1; x < W; x += 4) c.fillRect(x, 0, 1.6, H); c.fillStyle = '#7d858a'; for (let y = 14; y < H; y += 32) c.fillRect(0, y, W, 5); }, 256, 256, [2, 2]);
    const tranca = M(0xc9cdd0, { metalness: 0.85, roughness: 0.35, map: textura((c, W, H) => { c.fillStyle = '#aeb3b7'; c.fillRect(0, 0, W, H); c.strokeStyle = '#5f666b'; c.lineWidth = 1.2; for (let i = -H; i < W; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); c.beginPath(); c.moveTo(i + H, 0); c.lineTo(i, H); c.stroke(); } }, 64, 32, [14, 2]) });
    const hex = (p, r, h, mt, x, y, z, eixo) => cil(r, h, mt, x, y, z, eixo, p, 6), paraf = (p, x, y, z, eixo = 'z') => cil(0.0055, 0.005, m.aco, x, y, z, eixo, p, 6);
    const mang = (p, pts, r = 0.011) => { tubo(pts, r, tranca, p, 10); for (const k of [0, pts.length - 1]) { const a = pts[k], b = pts[k ? k - 1 : 1], o = hex(p, r * 1.5, 0.022, zinco, a[0], a[1], a[2], 'y'); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()); o.position.addScaledVector(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), 0.011); } };
    const aviso = (txt, cor = '#f0c400') => impresso(40, 34, '#f4f4ee', '#16181a', (c, W, H) => { c.fillStyle = cor; c.beginPath(); c.moveTo(W / 2, 6); c.lineTo(W - 40, H * 0.6); c.lineTo(40, H * 0.6); c.closePath(); c.fill(); c.lineWidth = 6; c.stroke(); c.fillStyle = '#16181a'; c.font = `700 ${H * 0.34}px Arial`; c.fillText('!', W / 2, H * 0.4); c.font = `700 ${H * 0.15}px Arial`; c.fillText(txt, W / 2, H * 0.8, W - 10); });

    // ---------------- estrutura
    parte('Base e estrutura do gabinete', [0, -0.16, 0], (p) => {
      for (const s of [-1, 1]) { caixa(Lx, 0.085, 0.05, m.carenEsc, 0, 0.0425, s * (ZF - 0.025), p); caixa(0.05, 0.085, Lz - 0.1, m.carenEsc, s * (XF - 0.025), 0.0425, 0, p); for (const x of [-0.22, 0.22]) malha(new THREE.PlaneGeometry(0.17, 0.05), m.furo, x, 0.036, s * (ZF + 0.0006), p, false).rotation.y = s > 0 ? 0 : Math.PI; }
      caixa(Lx - 0.1, 0.006, Lz - 0.1, m.carenEsc, 0, 0.082, 0, p);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { caixa(0.03, Ly - 0.105, 0.03, m.carenEsc, sx * (XF - 0.015), 0.085 + (Ly - 0.105) / 2, sz * (ZF - 0.015), p); }
      for (const s of [-1, 1]) { caixa(Lx - 0.06, 0.03, 0.03, m.carenEsc, 0, Ly - 0.035, s * (ZF - 0.015), p); caixa(0.03, 0.03, Lz - 0.06, m.carenEsc, s * (XF - 0.015), Ly - 0.035, 0, p); }
      caixa(0.012, Ly - 0.14, 0.012, m.carenEsc, 0.167, 0.085 + (Ly - 0.14) / 2, ZF - 0.02, p);
    }, 'Base de aço com encaixe para empilhadeira e a estrutura que segura os painéis. O gabinete fechado mede 960 × 690 × 1187 mm e a máquina pesa 280 kg.');
    parte('Suporte do conjunto, amortecedores e tensor da correia', [0, -0.06, 0.25], (p) => {
      for (const x of [-0.318, 0.152]) for (const z of [-0.14, 0.14]) { cil(0.026, 0.03, m.borr, x, 0.1, z, 'y', p, 20); cil(0.03, 0.004, m.aco, x, 0.117, z, 'y', p, 20); caixa(0.03, 0.44, 0.03, ferro, x, 0.339, z, p); }
      for (const z of [-0.14, 0.14]) caixa(0.5, 0.026, 0.03, ferro, -0.083, 0.572, z, p); for (const x of [-0.318, 0.152]) caixa(0.03, 0.026, 0.25, ferro, x, 0.572, 0, p);
      caixa(0.27, 0.01, 0.34, ferro, -0.14, 0.142, 0.02, p); cil(0.008, 0.37, m.aco, -0.272, 0.138, 0.02, 'z', p, 12); for (const z of [-0.15, 0.19]) caixa(0.03, 0.055, 0.008, ferro, -0.272, 0.112, z, p);
      cil(0.005, 0.11, m.aco, 0.005, 0.14, 0.02, 'y', p, 10); const s = mola(0.012, 6, 0.0022, m.mola, p); s.position.set(0.005, 0.088, 0.02); s.scale.y = 0.048; hex(p, 0.01, 0.008, m.aco, 0.005, 0.152, 0.02, 'y'); hex(p, 0.01, 0.008, m.aco, 0.005, 0.195, 0.02, 'y');
    }, 'O motor fica numa placa articulada: o próprio peso do motor e a mola mantêm a correia esticada, sem ajuste manual. Os amortecedores de borracha isolam a vibração do gabinete.');

    // ---------------- acionamento empilhado: motor embaixo, unidade compressora em cima, correia atrás
    parte('Motor elétrico TEFC de 5,5 kW', [-0.3, -0.02, 0.55], (p) => {
      const q = new THREE.Group(); q.position.set(-0.14, 0.27, 0.02); p.add(q);
      cil(0.103, 0.26, corMotor, 0, 0, 0, 'z', q, 36); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.93 && Math.cos(a) < 0) continue; caixa(0.004, 0.018, 0.24, corMotor, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0, q).rotation.z = a + Math.PI / 2; }
      for (const s of [-1, 1]) { cil(0.108, 0.022, corMotor, 0, 0, s * 0.14, 'z', q, 36); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; paraf(q, Math.cos(a) * 0.097, Math.sin(a) * 0.097, s * 0.153); } }
      cil(0.112, 0.075, m.carenEsc, 0, 0, 0.188, 'z', q, 36); malha(new THREE.CircleGeometry(0.1, 36), new THREE.MeshStandardMaterial({ map: furado, roughness: 0.6 }), 0, 0, 0.2262, q, false);
      caixaR(0.07, 0.095, 0.11, 0.006, corMotor, -0.135, 0.005, 0, q); caixaR(0.006, 0.085, 0.1, 0.002, m.carenEsc, -0.172, 0.005, 0, q); hex(q, 0.013, 0.02, m.preto, -0.135, -0.05, 0.03, 'y');
      for (const s of [-1, 1]) caixa(0.2, 0.022, 0.045, corMotor, 0, -0.112, s * 0.09, q); anel(0.014, 0.004, m.aco, 0, 0.118, 0, 'x', q);
      cil(0.014, 0.09, m.aco, 0, 0, -0.19, 'z', q, 16); pz.poliaM = new THREE.Group(); pz.poliaM.position.set(0, 0, -0.235); q.add(pz.poliaM); tornoZ([[0.014, -0.016], [0.058, -0.016], [0.058, -0.012], [0.052, -0.012], [0.052, 0.012], [0.058, 0.012], [0.058, 0.016], [0.014, 0.016]], m.aco, 0, 0, 0, pz.poliaM, 36); for (let i = 0; i < 3; i++) malha(new THREE.CircleGeometry(0.011, 14), m.furo, Math.cos(i * 2.094) * 0.034, Math.sin(i * 2.094) * 0.034, -0.0165, pz.poliaM, false).rotation.y = Math.PI;
      plaqueta(etiqueta('W22 · 5,5 kW · 4 polos · 380 V · 60 Hz · IP55', 90, 12), 0.09, 0.012, 0.075, 0.075, 0.0, q, Math.PI / 2, 0).rotation.set(0, Math.PI / 2, 0);
      tubo([[-0.135, -0.06, 0.03], [-0.135, -0.1, 0.1], [0.0, -0.14, 0.2], [0.2, -0.12, 0.24], [0.3, 0.06, 0.2], [0.3, 0.25, 0.16]], 0.011, m.preto, q, 8);
    }, 'Motor de indução trifásico totalmente fechado com ventilação externa (TEFC), 5,5 kW (7,5 cv). Parte em estrela-triângulo e gira o tempo todo; quem liga e desliga a produção de ar é a válvula de admissão.');
    parte('Transmissão por correia', [0, 0, -0.6], (p) => {
      pz.poliaC = new THREE.Group(); pz.poliaC.position.set(-0.185, 0.68, -0.215); p.add(pz.poliaC); tornoZ([[0.014, -0.016], [0.096, -0.016], [0.096, -0.012], [0.09, -0.012], [0.09, 0.012], [0.096, 0.012], [0.096, 0.016], [0.03, 0.016], [0.03, 0.03], [0.014, 0.03]], m.aco, 0, 0, 0, pz.poliaC, 40); for (let i = 0; i < 5; i++) malha(new THREE.CircleGeometry(0.016, 16), m.furo, Math.cos(i * 1.2566) * 0.058, Math.sin(i * 1.2566) * 0.058, -0.0165, pz.poliaC, false).rotation.y = Math.PI;
      const A = [-0.14, 0.27], B = [-0.185, 0.68], ra = 0.055, rb = 0.093, d = Math.hypot(B[0] - A[0], B[1] - A[1]), ang = Math.atan2(B[1] - A[1], B[0] - A[0]), be = Math.asin((rb - ra) / d), c = new THREE.Shape(), furo = new THREE.Path();
      c.absarc(A[0], A[1], ra, ang + Math.PI / 2 + be, ang + Math.PI * 1.5 - be, false); c.absarc(B[0], B[1], rb, ang - Math.PI / 2 - be, ang + Math.PI / 2 + be, false);
      furo.absarc(A[0], A[1], ra - 0.005, ang + Math.PI / 2 + be, ang + Math.PI * 1.5 - be, false); furo.absarc(B[0], B[1], rb - 0.005, ang - Math.PI / 2 - be, ang + Math.PI / 2 + be, false); c.holes.push(furo);
      malha(new THREE.ExtrudeGeometry(c, { depth: 0.022, bevelEnabled: false, curveSegments: 24 }), m.borr, 0, 0, -0.226, p);
    }, 'Correia e polias dão aos rotores a rotação certa para a pressão do modelo. Com a unidade compressora em cima do motor, a correia trabalha na vertical e o conjunto ocupa 20 % menos piso.');
    parte('Unidade compressora: carcaça', [-0.35, 0.3, 0], (p) => {
      const X = -0.146, Y = 0.68; caixaR(0.212, 0.012, 0.22, 0.004, ferro, X, Y + 0.064, 0, p); caixaR(0.212, 0.012, 0.22, 0.004, ferro, X, Y - 0.064, 0, p); caixaR(0.012, 0.14, 0.22, 0.004, ferro, X - 0.1, Y, 0, p); caixaR(0.012, 0.14, 0.22, 0.004, ferro, X + 0.1, Y, 0, p);
      for (const s of [-1, 1]) { caixaR(0.212, 0.14, 0.014, 0.004, ferro, X, Y, s * 0.117, p); for (const x of [-0.185, -0.106]) { cil(0.03, 0.02, ferro, x, Y, s * 0.132, 'z', p, 20); for (let i = 0; i < 4; i++) paraf(p, x + Math.cos(i * 1.57 + 0.78) * 0.024, Y + Math.sin(i * 1.57 + 0.78) * 0.024, s * 0.1435); } }
      for (const z of [-0.06, 0, 0.06]) caixa(0.006, 0.12, 0.008, ferro, X - 0.108, Y, z, p); for (const x of [-0.23, -0.062]) caixa(0.03, 0.024, 0.2, ferro, x, 0.598, 0, p);
      caixaR(0.04, 0.07, 0.1, 0.004, ferro, -0.03, Y, 0, p);
    }, 'Carcaça de ferro fundido usinada. Os dois rotores giram dentro dela quase sem folga, banhados em óleo. Nesta série a carcaça e o separador formam uma peça só, com menos juntas para vazar.');
    parte('Rotores helicoidais (macho e fêmea)', [-0.25, 0.35, 0.5], (p) => {
      pz.macho = rotor(4, 0.052, 0.2, Math.PI * 1.6, M(0xc8ccd0, { metalness: 0.9, roughness: 0.25 }), false); pz.macho.position.set(-0.185, 0.68, -0.1); p.add(pz.macho);
      pz.femea = rotor(6, 0.05, 0.2, -Math.PI * 1.6 * 4 / 6, M(0xa9aeb3, { metalness: 0.9, roughness: 0.3 }), true); pz.femea.position.set(-0.106, 0.68, -0.1); p.add(pz.femea);
      cil(0.012, 0.345, m.aco, -0.185, 0.68, -0.045, 'z', p, 14); cil(0.012, 0.25, m.aco, -0.106, 0.68, 0, 'z', p, 14);
    }, 'O coração do compressor. O rotor macho (4 lóbulos) engrena no fêmea (6 canais). O ar entra pela admissão, fica preso nos vãos e é empurrado ao longo dos rotores para um espaço cada vez menor: sai comprimido e misturado com óleo, de forma contínua e sem pulsação.');
    parte('Válvula de admissão e filtro de ar', [-0.35, 0.5, 0.25], (p) => {
      cil(0.042, 0.045, ferro, -0.17, 0.772, 0, 'y', p, 24); cil(0.05, 0.008, ferro, -0.17, 0.752, 0, 'y', p, 24); caixaR(0.026, 0.034, 0.026, 0.003, m.preto, -0.225, 0.775, 0.03, p); caixaR(0.02, 0.012, 0.02, 0.002, m.azul, -0.225, 0.798, 0.03, p); tubo([[-0.225, 0.76, 0.03], [-0.215, 0.73, 0.06], [-0.2, 0.745, 0.05]], 0.003, m.preto, p, 6);
      cil(0.062, 0.15, m.carenEsc, -0.17, 0.862, 0.01, 'z', p, 32); cil(0.065, 0.02, m.preto, -0.17, 0.862, 0.09, 'z', p, 32); cil(0.03, 0.01, m.carenEsc, -0.17, 0.862, 0.103, 'z', p, 20); for (const s of [-1, 1]) caixa(0.008, 0.012, 0.03, m.aco, -0.17 + s * 0.066, 0.862, 0.075, p);
      cil(0.008, 0.014, m.vermelho, -0.17, 0.93, -0.04, 'y', p, 12); plaqueta(etiqueta('FILTRO DE AR', 50, 10), 0.05, 0.01, -0.17, 0.925, 0.03, p, 0, -Math.PI / 2);
    }, 'O filtro segura a poeira antes dos rotores. A válvula de admissão abre em carga e fecha em alívio: fechada, o motor continua girando, mas sem comprimir. O solenoide que a comanda recebe o sinal do controlador.');
    parte('Separador de ar e óleo integrado', [0.3, 0.25, 0.3], (p) => {
      torno([[0.0001, 0], [0.06, 0], [0.075, 0.015], [0.075, 0.275], [0.07, 0.29], [0.0001, 0.29]], ferro, 0.06, 0.5, 0, p, 36); cil(0.06, 0.008, m.aco, 0.06, 0.794, 0, 'y', p, 30);
      cil(0.013, 0.014, m.latao, 0.06, 0.54, 0.078, 'z', p, 16); malha(new THREE.CircleGeometry(0.009, 16), m.oleo, 0.06, 0.54, 0.0855, p, false);
      const b = new THREE.Group(); b.position.set(0.06, 0.74, 0); b.rotation.y = Math.PI / 4; p.add(b); hex(b, 0.014, 0.022, m.amarelo, 0, 0, 0.083, 'z'); cil(0.016, 0.006, m.preto, 0, 0, 0.074, 'z', b, 16);
      cil(0.022, 0.07, zinco, 0.06, 0.76, -0.1, 'z', p, 20); hex(p, 0.026, 0.012, zinco, 0.06, 0.76, -0.078, 'z');
      caixaR(0.07, 0.05, 0.045, 0.004, ferro, 0.06, 0.705, 0.095, p); cil(0.011, 0.03, m.latao, 0.118, 0.8, 0.03, 'y', p, 12); cil(0.014, 0.016, m.vermelho, 0.118, 0.822, 0.03, 'y', p, 12);
      cil(0.008, 0.03, m.latao, 0.06, 0.49, 0, 'y', p, 10); caixaR(0.022, 0.016, 0.016, 0.002, m.latao, 0.06, 0.472, 0, p); caixaR(0.03, 0.005, 0.008, 0.002, m.vermelho, 0.07, 0.484, 0, p);
      tubo([[0.06, 0.805, 0.05], [0.0, 0.81, 0.07], [-0.07, 0.775, 0.06], [-0.09, 0.752, 0.05]], 0.003, cobre, p, 6);
    }, 'A mistura de ar e óleo sai dos rotores e entra aqui girando: o óleo, mais pesado, cai no fundo. O visor mostra o nível, o bujão amarelo é o abastecimento, a válvula de pressão mínima (atrás) só libera o ar acima de uns 4 bar para garantir a lubrificação, e a válvula de segurança protege o vaso.');
    parte('Elemento separador (cartucho)', [0.3, 0.55, 0.3], (p) => { cil(0.048, 0.145, m.carenEsc, 0.06, 0.871, 0, 'y', p, 30); cil(0.05, 0.012, m.preto, 0.06, 0.805, 0, 'y', p, 30); plaqueta(etiqueta('ELEMENTO SEPARADOR', 70, 12), 0.07, 0.012, 0.06, 0.88, 0.0485, p); },
      'Cartucho rosqueado que retira a névoa de óleo que sobrou no ar. O óleo recolhido volta para os rotores pelo tubinho de cobre (linha de retorno).');
    parte('Filtro de óleo', [0.3, 0.05, 0.5], (p) => { cil(0.036, 0.1, branco, 0.06, 0.63, 0.105, 'y', p, 28); cil(0.037, 0.01, m.carenEsc, 0.06, 0.676, 0.105, 'y', p, 28); for (let i = 0; i < 8; i++) caixa(0.004, 0.02, 0.004, branco, 0.06 + Math.cos(i * 0.785) * 0.036, 0.592, 0.105 + Math.sin(i * 0.785) * 0.036, p); plaqueta(etiqueta('FILTRO DE ÓLEO', 50, 10), 0.05, 0.01, 0.06, 0.635, 0.1415, p); },
      'Cartucho rosqueado preso ao bloco da válvula termostática. Filtra o óleo antes de ele voltar para os rolamentos e os rotores.');
    parte('Mangueiras de PTFE com malha de aço', [0.25, 0.15, -0.35], (p) => {
      mang(p, [[0.132, 0.53, 0.02], [0.16, 0.55, 0.04], [0.165, 0.85, 0.12], [0.172, 1.03, 0.19], [0.152, 1.085, 0.2]]);
      mang(p, [[0.152, 1.085, 0.06], [0.176, 1.04, 0.07], [0.172, 0.85, 0.09], [0.13, 0.735, 0.12], [0.096, 0.705, 0.105]]);
      mang(p, [[0.025, 0.71, 0.1], [-0.01, 0.74, 0.115], [-0.035, 0.74, 0.07], [-0.046, 0.72, 0.04]], 0.008);
      mang(p, [[0.06, 0.76, -0.135], [0.075, 0.79, -0.19], [0.14, 0.92, -0.22], [0.176, 1.04, -0.215], [0.152, 1.085, -0.2]], 0.014);
      mang(p, [[0.152, 1.085, -0.08], [0.19, 1.07, -0.1], [0.27, 0.95, -0.17], [0.33, 0.62, -0.2], [0.33, 0.475, -0.2]], 0.014);
    }, 'O óleo quente vai do separador ao resfriador e volta pelo filtro; o ar comprimido vai da válvula de pressão mínima ao resfriador e de lá ao separador de água. As mangueiras são de PTFE com malha de aço inox e vedação de face por anel O-ring, que não vaza com a vibração.');
    parte('Resfriador combinado de óleo e ar', [-0.1, 0.5, 0], (p) => {
      const mt = new THREE.MeshStandardMaterial({ map: aletas, roughness: 0.55, metalness: 0.5 }), al = M(0xb4babd, { metalness: 0.7, roughness: 0.45 });
      malha(new THREE.BoxGeometry(0.52, 0.055, 0.27), [al, al, mt, mt, al, al], -0.15, 1.085, 0.115, p); malha(new THREE.BoxGeometry(0.52, 0.055, 0.2), [al, al, mt, mt, al, al], -0.15, 1.085, -0.15, p);
      for (const x of [-0.42, 0.12]) { caixaR(0.03, 0.062, 0.27, 0.004, al, x, 1.085, 0.115, p); caixaR(0.03, 0.062, 0.2, 0.004, al, x, 1.085, -0.15, p); }
      for (const z of [0.2, 0.06, -0.2, -0.08]) cil(0.014, 0.02, al, 0.142, 1.085, z, 'x', p, 14); for (const s of [-1, 1]) caixa(0.6, 0.02, 0.012, ferro, -0.15, 1.05, s * 0.262, p);
      plaqueta(etiqueta('ÓLEO', 30, 10), 0.03, 0.01, 0.136, 1.085, 0.13, p, Math.PI / 2); plaqueta(etiqueta('AR', 20, 10), 0.02, 0.01, 0.136, 1.085, -0.14, p, Math.PI / 2);
    }, 'Dois blocos de alumínio aletado lado a lado: um para o óleo e outro para o ar (pós-resfriador). O ar comprimido sai dos rotores a uns 85 °C e precisa esfriar antes de ir para a rede; ao esfriar, a umidade vira água.');
    parte('Ventilador de refrigeração', [-0.1, 0.25, 0.45], (p) => {
      malha(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 40, 1, true), M(0x2c2f33, { roughness: 0.6, side: THREE.DoubleSide }), -0.15, 1.02, 0, p); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, o = caixa(0.16, 0.006, 0.014, ferro, -0.15 + Math.cos(a) * 0.125, 0.992, Math.sin(a) * 0.125, p); o.rotation.y = -a; }
      cil(0.045, 0.05, m.carenEsc, -0.15, 0.972, 0, 'y', p, 24);
      pz.vent = new THREE.Group(); pz.vent.position.set(-0.15, 1.022, 0); p.add(pz.vent); cil(0.04, 0.03, m.preto, 0, 0, 0, 'y', pz.vent, 20); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, h = new THREE.Group(); h.rotation.y = a; pz.vent.add(h); caixaR(0.15, 0.004, 0.07, 0.002, m.preto, 0.115, 0, 0, h).rotation.x = 0.45; }
    }, 'Puxa o ar da sala pelas venezianas, passa pelo motor e pela unidade compressora e sopra através do resfriador, para fora pela tampa de cima. Por isso o compressor precisa de espaço livre em volta e em cima.');
    parte('Separador de água ciclônico e dreno', [0.5, -0.05, -0.35], (p) => {
      torno([[0.0001, 0], [0.012, 0], [0.04, 0.07], [0.04, 0.2], [0.03, 0.215], [0.0001, 0.215]], zinco, 0.33, 0.25, -0.2, p, 28); cil(0.016, 0.03, zinco, 0.33, 0.47, -0.2, 'y', p, 14); cil(0.016, 0.125, zinco, 0.425, 0.35, -0.2, 'x', p, 14); hex(p, 0.021, 0.02, zinco, 0.372, 0.35, -0.2, 'x');
      cil(0.014, 0.03, m.preto, 0.33, 0.235, -0.2, 'y', p, 14); tubo([[0.33, 0.22, -0.2], [0.34, 0.16, -0.21], [0.42, 0.13, -0.22], [0.472, 0.13, -0.22]], 0.004, m.preto, p, 6);
    }, 'O ar resfriado entra girando: a água, mais pesada, bate na parede, escorre e sai pelo dreno automático. O que sobra de umidade fica para o reservatório, o Lubrefil e, se houver, o secador.');
    parte('Quadro de partida estrela-triângulo', [0.55, 0.05, 0.25], (p) => {
      const X = 0.32, cz = 0.135, cx = M(0x8f969b, { roughness: 0.55, metalness: 0.3 }), duto = new THREE.MeshStandardMaterial({ map: K.tex.canaleta, roughness: 0.6 });
      caixa(0.26, 0.6, 0.004, cx, X, 0.82, -0.03, p); for (const s of [-1, 1]) caixa(0.004, 0.6, 0.33, cx, X + s * 0.128, 0.82, cz, p); for (const s of [-1, 1]) caixa(0.26, 0.004, 0.33, cx, X, 0.82 + s * 0.298, cz, p);
      caixa(0.24, 0.56, 0.003, zinco, X, 0.82, -0.024, p); for (const y of [1.0, 0.82]) caixa(0.22, 0.012, 0.006, m.aco, X, y, -0.019, p); for (const y of [1.075, 0.9, 0.72]) malha(new THREE.BoxGeometry(0.22, 0.03, 0.035), duto, X, y, -0.005, p);
      ['K1M', 'K2M', 'K3M'].forEach((n, i) => { const x = X - 0.07 + i * 0.058; caixaR(0.045, 0.075, 0.07, 0.003, m.carenEsc, x, 1.0, 0.02, p); caixaR(0.03, 0.03, 0.006, 0.002, branco, x, 1.005, 0.057, p); plaqueta(etiqueta(n, 20, 8), 0.02, 0.008, x, 0.974, 0.0556, p); for (const s of [-1, 0, 1]) { paraf(p, x + s * 0.012, 1.031, 0.05); paraf(p, x + s * 0.012, 0.968, 0.02); } });
      caixaR(0.045, 0.055, 0.065, 0.003, m.cinza, X - 0.07, 0.82, 0.018, p); cil(0.006, 0.006, m.azul, X - 0.07, 0.825, 0.053, 'z', p, 12); caixaR(0.022, 0.07, 0.06, 0.002, branco, X - 0.012, 0.82, 0.016, p); for (let i = 0; i < 3; i++) { caixaR(0.017, 0.06, 0.05, 0.002, m.cinzaCl, X + 0.03 + i * 0.019, 0.82, 0.01, p); }
      caixaR(0.09, 0.07, 0.07, 0.004, ferro, X - 0.055, 0.63, 0.02, p); for (const s of [-1, 1]) caixaR(0.03, 0.05, 0.075, 0.01, cobre, X - 0.055 + s * 0.026, 0.63, 0.02, p);
      for (let i = 0; i < 9; i++) caixa(0.0085, 0.04, 0.035, i === 8 ? M(0x2d8a3a, { roughness: 0.5 }) : i > 5 ? m.azul : m.cinzaCl, X + 0.012 + i * 0.0095, 0.62, 0.0, p);
      hex(p, 0.014, 0.014, m.preto, 0.3, 0.515, 0.16, 'y');
    }, 'Atrás do painel do controlador: os três contatores da partida estrela-triângulo (K1M de linha, K2M do triângulo, K3M da estrela), o relé de sobrecarga, o transformador de comando, os disjuntores e a régua de bornes.');

    // ---------------- painéis
    parte('Porta frontal de serviço', [-0.25, 0, 0.8], (p) => {
      const w = 0.628, cx = -0.149, h = Ly - 0.15, cy = 0.085 + h / 2 + 0.012; caixaR(w, h, 0.016, 0.006, chapa, cx, cy, ZF - 0.008, p);
      malha(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshStandardMaterial({ map: veneziana, roughness: 0.6 }), cx, 0.27, ZF + 0.0006, p, false);
      for (const y of [0.42, 0.95]) { cil(0.017, 0.006, m.preto, 0.14, y, ZF + 0.003, 'z', p, 20); caixa(0.022, 0.005, 0.003, m.aco, 0.14, y, ZF + 0.0065, p); } for (const y of [0.22, 0.62, 1.0]) cil(0.007, 0.05, m.carenEsc, -0.46, y, ZF + 0.003, 'y', p, 10);
      plaqueta(impresso(300, 44, '#d6d8d3', '#1c1f22', (c, W, H) => { c.font = `700 ${H * 0.5}px Arial`; c.textAlign = 'left'; c.fillText('INGERSOLL RAND', 10, H * 0.38, W * 0.62); c.font = `700 ${H * 0.44}px Arial`; c.textAlign = 'right'; c.fillText('R5.5i', W - 10, H * 0.4); c.textAlign = 'left'; c.font = `${H * 0.24}px Arial`; c.fillText('Compressor de parafuso · 5,5 kW · 7,5 bar · 0,85 m³/min', 10, H * 0.82, W - 20); }), 0.46, 0.0675, cx, 1.045, ZF + 0.0008, p);
      plaqueta(aviso('PARTIDA AUTOMÁTICA'), 0.06, 0.051, -0.38, 0.86, ZF + 0.0008, p); plaqueta(aviso('SUPERFÍCIE QUENTE'), 0.06, 0.051, -0.31, 0.86, ZF + 0.0008, p);
    }, 'Abre para a manutenção do dia a dia: nível de óleo, filtro de ar, filtro de óleo, elemento separador e correia ficam todos deste lado.');
    parte('Painel do controlador Xe-70M', [0.4, 0, 0.8], (p) => {
      const cx = 0.321, w = 0.286, h = Ly - 0.15, cy = 0.085 + h / 2 + 0.012, U = cx, V = 0.985, Z = ZF + 0.012; caixaR(w, h, 0.016, 0.006, chapa, cx, cy, ZF - 0.008, p);
      caixaR(0.21, 0.155, 0.012, 0.008, m.carenEsc, U, V, ZF + 0.006, p);
      plaqueta(impresso(200, 145, '#2c2f33', '#e9ecee', (c, W, H) => { const k = W / 200; c.font = `700 ${9 * k}px Arial`; c.textAlign = 'left'; c.fillText('Xe-70M', 12 * k, 12 * k); c.strokeStyle = '#8f979c'; c.lineWidth = 1.2 * k; c.strokeRect(26 * k, 22 * k, 92 * k, 62 * k);
        c.font = `${5.5 * k}px Arial`; [['OK', '#48d17a'], ['ALERTA', '#ffc93c'], ['FALHA', '#ff5a4d']].forEach(([t, cor], i) => { c.fillStyle = '#e9ecee'; c.fillText(t, 146 * k, (32 + i * 16) * k); });
        const tecla = (x, y, t, l = 20) => { c.fillStyle = '#4a5056'; c.beginPath(); c.roundRect((x - l / 2) * k, (y - 8) * k, l * k, 16 * k, 3 * k); c.fill(); c.fillStyle = '#e9ecee'; c.textAlign = 'center'; c.font = `700 ${8 * k}px Arial`; c.fillText(t, x * k, (y + 0.5) * k); };
        tecla(122, 110, '◄'); tecla(146, 96, '▲'); tecla(146, 124, '▼'); tecla(170, 110, '►'); tecla(146, 110, '↵'); tecla(102, 124, 'ESC', 22); tecla(90, 102, 'RESET', 30); tecla(74, 124, 'CARGA', 30); c.font = `${5.5 * k}px Arial`; c.fillStyle = '#e9ecee'; c.fillText('LIGA', 20 * k, 96 * k); c.fillText('DESLIGA', 42 * k, 96 * k, 22 * k); }), 0.2, 0.145, U, V, Z + 0.0004, p);
      const tela = document.createElement('canvas'); tela.width = 480; tela.height = 320; pz.tela = tela; pz.telaTex = new THREE.CanvasTexture(tela); pz.telaTex.colorSpace = THREE.SRGBColorSpace; pz.telaTex.anisotropy = 16;
      malha(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshBasicMaterial({ map: pz.telaTex }), U - 0.028, V + 0.0195, Z + 0.0008, p, false);
      pz.leds = [[0x48d17a, 0.04], [0xffc93c, 0.024], [0xff5a4d, 0.008]].map(([cor, dv]) => led(cor, 0.0035, U + 0.036, V + dv + 0.0005, Z + 0.001, p));
      pz.liga = cil(0.0095, 0.006, m.verde, U - 0.08, V - 0.04, Z + 0.003, 'z', p, 24); pz.liga.userData.acao = { cmd: 'compressor', v: true }; pz.desl = cil(0.0095, 0.006, m.vermelho, U - 0.056, V - 0.04, Z + 0.003, 'z', p, 24); pz.desl.userData.acao = { cmd: 'compressor', v: false };
      plaqueta(etiqueta('EMERGÊNCIA', 56, 10, '#f0c400', '#16181a'), 0.056, 0.01, U, 0.845, ZF + 0.0008, p); cil(0.034, 0.004, m.amarelo, U, 0.79, ZF + 0.002, 'z', p, 32); pz.emerg = new THREE.Group(); pz.emerg.position.set(U, 0.79, ZF + 0.004); p.add(pz.emerg); torno([[0.0001, 0], [0.012, 0], [0.012, 0.012], [0.02, 0.014], [0.02, 0.022], [0.014, 0.028], [0.0001, 0.03]], m.vermelho, 0, 0, 0, pz.emerg, 28).rotation.x = Math.PI / 2; pz.emerg.children[0].userData.acao = { cmd: 'emergComp' };
      caixaR(0.075, 0.075, 0.004, 0.004, m.amarelo, U, 0.6, ZF + 0.002, p); cil(0.022, 0.012, m.vermelho, U, 0.6, ZF + 0.01, 'z', p, 24); caixaR(0.014, 0.05, 0.016, 0.004, m.vermelho, U, 0.6, ZF + 0.022, p); plaqueta(etiqueta('CHAVE GERAL', 56, 10), 0.056, 0.01, U, 0.65, ZF + 0.0008, p);
      plaqueta(aviso('ALTA TENSÃO'), 0.06, 0.051, U, 0.47, ZF + 0.0008, p); for (const y of [0.3, 1.1]) { cil(0.012, 0.005, m.preto, 0.2, y, ZF + 0.0025, 'z', p, 16); }
    }, 'O controlador mostra a pressão de descarga, a temperatura da unidade, o estado (carga ou alívio) e as horas, num visor monocromático de 240 × 160 pontos. Tem as teclas de partida e parada, navegação e as três luzes de estado. Embaixo ficam o botão de emergência e a chave geral.');
    parte('Painel traseiro', [0, 0, -0.8], (p) => { const h = Ly - 0.15; caixaR(Lx - 0.06, h, 0.016, 0.006, chapa, 0, 0.085 + h / 2 + 0.012, -ZF + 0.008, p); malha(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ map: veneziana, roughness: 0.6 }), -0.15, 0.4, -ZF - 0.0006, p, false).rotation.y = Math.PI; }, 'Dá acesso à correia e às polias.');
    parte('Painel esquerdo (entrada do ar)', [-0.75, 0, 0], (p) => { const h = Ly - 0.15; caixaR(0.016, h, Lz - 0.06, 0.006, chapa, -XF + 0.008, 0.085 + h / 2 + 0.012, 0, p); malha(new THREE.PlaneGeometry(0.44, 0.6), new THREE.MeshStandardMaterial({ map: veneziana, roughness: 0.6 }), -XF - 0.0006, 0.55, 0, p, false).rotation.y = -Math.PI / 2; }, 'Venezianas de entrada do ar de refrigeração e do ar que será comprimido.');
    parte('Painel direito (saída de ar, dreno e cabos)', [0.75, 0, 0], (p) => { const h = Ly - 0.15; caixaR(0.016, h, Lz - 0.06, 0.006, chapa, XF - 0.008, 0.085 + h / 2 + 0.012, 0, p);
      hex(p, 0.024, 0.03, zinco, XF + 0.014, 0.35, -0.2, 'x'); cil(0.018, 0.03, zinco, XF + 0.036, 0.35, -0.2, 'x', p, 16); cil(0.007, 0.02, m.latao, XF + 0.008, 0.13, -0.22, 'x', p, 10); hex(p, 0.02, 0.022, m.preto, XF + 0.01, 0.62, 0.16, 'x');
      const pl = (t, y, z, w = 0.09) => { plaqueta(t, w, w * 0.22, XF + 0.0008, y, z, p, Math.PI / 2); }; pl(etiqueta('SAÍDA DE AR  G 3/4"', 90, 20), 0.41, -0.2); pl(etiqueta('DRENO DE CONDENSADO', 90, 20), 0.18, -0.2); pl(etiqueta('ENTRADA DE FORÇA 380 V 3~', 90, 20), 0.68, 0.16);
      plaqueta(impresso(110, 70, '#c9cdd0', '#16181a', (c, W, H) => { c.textAlign = 'left'; c.font = `700 ${H * 0.13}px Arial`; c.fillText('INGERSOLL RAND', 12, H * 0.12); c.font = `${H * 0.095}px Arial`; ['Modelo: R5.5i', 'Potência: 5,5 kW (7,5 cv)', 'Pressão máx.: 7,5 bar', 'Vazão: 0,85 m³/min', 'Tensão: 380 V 3~ 60 Hz', 'Massa: 280 kg'].forEach((t, i) => c.fillText(t, 12, H * (0.28 + i * 0.12))); }), 0.11, 0.07, XF + 0.0008, 0.95, -0.12, p, Math.PI / 2);
    }, 'Aqui ficam a saída do ar comprimido (rosca de 3/4"), o dreno do condensado, a entrada do cabo de força e a placa de identificação.');
    parte('Tampa superior (saída do ar quente)', [0, 0.7, 0], (p) => { caixaR(Lx, 0.02, Lz, 0.008, m.carenEsc, 0, Ly - 0.01, 0, p); malha(new THREE.PlaneGeometry(0.56, 0.52), new THREE.MeshStandardMaterial({ map: furado, roughness: 0.6 }), -0.15, Ly + 0.0006, 0, p, false).rotation.x = -Math.PI / 2; for (const s of [-1, 1]) caixa(0.58, 0.006, 0.012, m.carenEsc, -0.15, Ly + 0.003, s * 0.266, p); for (const x of [-0.44, 0.14]) caixa(0.012, 0.006, 0.544, m.carenEsc, x, Ly + 0.003, 0, p); }, 'Saída do ar quente do resfriador. Não ponha nada em cima do compressor.');
    ponto('saida', XF + 0.05, 0.35, -0.2, 1, 0, 0);
    const TXT = { parado: 'PARADO', partindo: 'PARTINDO Y-D', carga: 'EM CARGA', alivio: 'EM ALIVIO', espera: 'EM ESPERA' }, v1 = (n) => n.toFixed(1).replace('.', ',');
    let chave = '';
    g.userData.anima = (s, dt) => { const c = s.comp, w = c.giro * dt * 40;
      pz.macho.rotation.z += w; pz.femea.rotation.z -= w * 4 / 6; pz.poliaC.rotation.z += w; pz.poliaM.rotation.z += w * 1.65; pz.vent.rotation.y += c.giro * dt * 30; pz.emerg.position.z = ZF + 0.004 - (c.emerg ? 0.006 : 0);
      const k = `${s.tanque.toFixed(1)}|${c.estado}|${c.temp}|${c.horas.toFixed(1)}|${c.emerg}`; if (k === chave) return; chave = k;
      acende(pz.leds[0], !c.emerg && c.estado !== 'parado'); acende(pz.leds[1], !c.emerg && c.temp > 100); acende(pz.leds[2], !!c.emerg);
      const q = pz.tela.getContext('2d'), FUNDO = '#b9c8ad', TINTA = '#18241a'; q.fillStyle = FUNDO; q.fillRect(0, 0, 480, 320); q.fillStyle = TINTA; q.fillRect(0, 0, 480, 52); q.textBaseline = 'middle'; q.textAlign = 'left'; q.fillStyle = FUNDO; q.font = '700 30px monospace'; q.fillText('R5.5i', 12, 28); q.textAlign = 'right'; q.fillText(c.emerg ? 'EMERGENCIA' : TXT[c.estado], 468, 28);
      q.fillStyle = TINTA; q.textAlign = 'left'; q.font = '22px monospace'; q.fillText('PRESSAO DE DESCARGA', 12, 80); q.font = '700 84px monospace'; q.fillText(v1(s.tanque), 12, 142); q.font = '700 40px monospace'; q.fillText('bar', 250, 156); q.font = '22px monospace'; q.fillText('TEMP. DA UNIDADE', 12, 204); q.font = '700 44px monospace'; q.fillText(`${c.temp} °C`, 12, 240); q.textAlign = 'right'; q.fillText(`${v1(c.horas)} h`, 468, 240);
      q.fillRect(0, 272, 480, 3); q.textAlign = 'left'; q.font = '22px monospace'; q.fillText(`CARGA ${v1(c.online)}  ALIVIO ${v1(c.offline)} bar`, 12, 298); pz.telaTex.needsUpdate = true; };
    g.userData.eixoCorte = 'z'; g.userData.grande = true; return g;
  }
  /** Reservatório vertical de 200 L com manômetro, válvula de segurança, boca de inspeção, registro de saída e dreno. */
  function reservatorio() {
    const { g, parte, ponto } = montagem(K), R = 0.225, Hc = 1.05, azul = M(0x1f5fa8, { roughness: 0.42, metalness: 0.25 }); const man = manometro({ r: 0.035, embutido: true });
    parte('Reservatório de ar de 200 L', [0, 0, 0], (p) => { torno([[0.0001, 0], [R * 0.6, 0.02], [R * 0.93, 0.08], [R, 0.16], [R, 0.16 + Hc], [R * 0.93, 0.24 + Hc], [R * 0.6, 0.3 + Hc], [0.0001, 0.32 + Hc]], azul, 0, 0.14, 0, p, 48);
      for (const y of [0.3, 0.3 + Hc]) anel(R + 0.0005, 0.003, azul, 0, y, 0, 'y', p);
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5; caixa(0.05, 0.3, 0.008, azul, Math.cos(a) * R * 0.86, 0.15, Math.sin(a) * R * 0.86, p).rotation.y = -a + Math.PI / 2; caixa(0.09, 0.008, 0.09, m.carenEsc, Math.cos(a) * R * 0.86, 0.004, Math.sin(a) * R * 0.86, p); cil(0.007, 0.012, m.aco, Math.cos(a) * R * 0.86, 0.012, Math.sin(a) * R * 0.86, 'y', p, 6); }
      const b = new THREE.Group(); b.position.set(0, 0.5, 0); b.rotation.y = 0.75; p.add(b); cil(0.07, 0.02, azul, 0, 0, R + 0.004, 'z', b, 28); cil(0.06, 0.008, m.aco, 0, 0, R + 0.017, 'z', b, 28); for (let i = 0; i < 6; i++) cil(0.006, 0.006, m.aco, Math.cos(i * 1.047) * 0.048, Math.sin(i * 1.047) * 0.048, R + 0.023, 'z', b, 6);
      plaqueta(impresso(120, 50, '#f4f4ee', '#16181a', (c, W, H) => { c.font = `700 ${H * 0.26}px Arial`; c.fillText('RESERVATÓRIO DE AR', W / 2, H * 0.22, W - 10); c.font = `${H * 0.2}px Arial`; c.fillText('200 L · PMTA 11 bar · NR-13', W / 2, H * 0.52, W - 10); c.fillText('Drenar o condensado todo dia', W / 2, H * 0.8, W - 10); }), 0.12, 0.05, 0, 0.9, R + 0.001, p); },
      'Guarda o ar comprimido, amortece o consumo e deixa a água condensar. É um vaso de pressão: tem válvula de segurança, boca de inspeção e precisa de inspeção periódica (NR-13).');
    parte('Manômetro e válvula de segurança', [0, 0.2, 0.2], (p) => { man.position.set(0, 1.12, R + 0.03); p.add(man); cil(0.008, 0.06, m.latao, 0, 1.12, R + 0.005, 'z', p, 10); cil(0.012, 0.05, m.latao, 0.12, 1.55, 0, 'y', p, 12); cil(0.016, 0.02, m.vermelho, 0.12, 1.585, 0, 'y', p, 12); anel(0.012, 0.0015, m.aco, 0.12, 1.6, 0, 'x', p); }, 'A válvula de segurança abre sozinha se a pressão passar do limite do vaso.');
    parte('Registro de saída e dreno', [0.25, 0, 0], (p) => { cil(0.016, 0.08, m.latao, R + 0.03, 0.75, 0, 'x', p, 12); caixaR(0.04, 0.04, 0.04, 0.004, m.latao, R + 0.07, 0.75, 0, p); caixaR(0.09, 0.008, 0.016, 0.003, m.amarelo, R + 0.09, 0.775, 0, p); cil(0.008, 0.06, m.latao, 0, 0.12, 0, 'y', p, 10); caixaR(0.03, 0.006, 0.01, 0.002, m.vermelho, 0.012, 0.1, 0, p); });
    ponto('entrada', -R - 0.02, 0.45, 0, -1, 0, 0); ponto('saida', R + 0.11, 0.75, 0, 1, 0, 0);
    parte('Entrada', [-0.2, 0, 0], (p) => { cil(0.016, 0.05, m.latao, -R - 0.005, 0.45, 0, 'x', p, 12); });
    g.userData.anima = (s) => man.userData.anima(s.tanque); g.userData.grande = true; return g;
  }

  return { m, cilindro, valvula, fluxo, logica, conexaoT, silenciadorAvulso, manometro, pressostato, distribuidor, lubrefil, compressor, reservatorio, qs, silenciador, borne, mola, impresso, etiqueta, anel, tornoX };
}
