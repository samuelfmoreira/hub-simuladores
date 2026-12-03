/*
 * A célula em si (o que não muda de um processo para outro): mesa de perfil de alumínio,
 * Control Box, Teach Pendant, torre luminosa, scanner de segurança e o painel elétrico com a
 * IHM do operador. Em volta dela entra o ENTORNO escolhido pelo processo:
 *   'fabrica'      galpão industrial (galpao.js)
 *   'laboratorio'  laboratório de escola técnica (laboratorio.js)
 * É um robô colaborativo: a célula é aberta, sem gradil.
 */
import { THREE, PI, cx, cil, esfera, tubo, parafuso, grupo, semAO, semSombra, tela, placa, fundir } from './base.js';
import { MAT, T, rep, pintura, plastico, luminoso, RAL } from './materiais.js';
import { sapata, placaX, placaFrente, etiqueta, TX_PERIGO, Z0 } from './equip.js';
import { criarGalpao } from './galpao.js';
import { criarLaboratorio } from './laboratorio.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const azulAr = std({ color: 0x2a6fd0, roughness: 0.5 });

function perfil(l, eixo, pos, lado = 0.045) {   // perfil de alumínio com canal
  const d = eixo === 'x' ? [l, lado, lado] : eixo === 'y' ? [lado, l, lado] : [lado, lado, l];
  const g = grupo(pos, cx(d[0], d[1], d[2], MAT.perfil, [0, 0, 0], 0.003));
  const r = eixo === 'x' ? [l * 0.98, lado + 0.001, 0.008] : eixo === 'y' ? [lado + 0.001, l * 0.98, 0.008] : [lado + 0.001, 0.008, l * 0.98];
  g.add(semSombra(cx(r[0], r[1], r[2], MAT.acoEscuro)));
  if (eixo === 'z') g.add(semSombra(cx(0.008, lado + 0.001, l * 0.98, MAT.acoEscuro)));
  if (eixo === 'x') g.add(semSombra(cx(l * 0.98, 0.008, lado + 0.001, MAT.acoEscuro)));
  if (eixo === 'y') g.add(semSombra(cx(0.008, l * 0.98, lado + 0.001, MAT.acoEscuro)));
  return g;
}

// ---------------------------------------------------------------- mesa da célula
function mesa(g) {
  const tampo = MAT.tampoMesa.clone(); tampo.map = rep(T.furos, 15, 12.5);
  g.add(cx(1.5, 1.25, 0.02, tampo, [-0.35, 0, -0.01], 0.003));                                    // tampo de alumínio com furos M6 a cada 50 mm
  for (const y of [-0.58, 0.58]) { g.add(perfil(1.365, 'x', [-0.35, y, -0.0425])); g.add(perfil(1.365, 'x', [-0.35, y, -0.74])); }
  for (const x of [-1.055, -0.35, 0.355]) g.add(perfil(1.115, 'y', [x, 0, -0.0425]));
  for (const x of [-1.055, 0.355]) g.add(perfil(1.115, 'y', [x, 0, -0.74]));
  for (const [x, y] of [[-1.055, -0.58], [0.355, -0.58], [-1.055, 0.58], [0.355, 0.58]]) {
    g.add(perfil(0.765, 'z', [x, y, -0.4475]));
    g.add(sapata(x, y, Z0, 0.032, 0.022));
    for (const z of [-0.085, -0.7]) g.add(cx(0.07, 0.07, 0.004, MAT.aco, [x, y, z]));           // cantoneiras
    // fixação no piso (chumbador)
    const sx = Math.sign(x + 0.35), sy = Math.sign(y);
    g.add(cx(0.07, 0.05, 0.006, MAT.aco, [x + sx * 0.05, y, Z0 + 0.003])); g.add(cx(0.006, 0.05, 0.06, MAT.aco, [x + sx * 0.0255, y, Z0 + 0.03]));
    g.add(parafuso(MAT.acoEscuro, [x + sx * 0.062, y, Z0 + 0.006], 0.007, 0.006));
  }
  g.add(cx(1.365, 1.115, 0.008, pintura(RAL.grafite, 0.15), [-0.35, 0, -0.7665]));               // prateleira inferior
  g.add(semSombra(cx(1.5, 0.03, 0.0008, std({ map: rep(T.listras, 30, 1), roughness: 0.7 }), [-0.35, -0.607, 0.0005])));  // fita zebrada na borda da frente
  // base do robô: placa de montagem com pinos-guia e os 4 parafusos M8 da flange
  g.add(cx(0.21, 0.21, 0.004, MAT.anodPreto, [0, 0, 0.002], 0.002));
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(parafuso(MAT.aco, [a * 0.092, b * 0.092, 0.004], 0.005, 0.003));
  // canaleta ranhurada atrás do quadro, com os cabos dos sensores
  const duto = std({ map: rep(T.ventilacao, 60, 1), roughness: 0.65, color: 0xc2c7cc });
  g.add(cx(1.3, 0.04, 0.06, duto, [-0.35, 0.6225, -0.052], 0.002)); g.add(cx(1.302, 0.042, 0.006, MAT.plasticoCinza, [-0.35, 0.6225, -0.02]));
  for (const x of [-0.95, -0.55, -0.1]) g.add(tubo([[x, 0.6225, -0.021], [x + 0.01, 0.626, 0.0], [x + 0.03, 0.622, 0.004], [x + 0.06, 0.6, 0.004]], 0.0022, MAT.caboCinza, 12));
  g.add(tubo([[0.28, 0.6225, -0.08], [0.3, 0.6, -0.2], [0.24, 0.5, -0.5], [0.18, 0.42, -0.62]], 0.006, MAT.caboCinza, 24));
  // lateral direita: unidade de preparação de ar, ilha de válvulas e módulo de E/S remoto
  const xp = 0.3775, pl = xp + 0.004;
  g.add(cx(0.004, 0.66, 0.26, MAT.aluminio, [xp + 0.002, 0, -0.2]));
  for (const y of [-0.3, 0.3]) for (const z of [-0.09, -0.31]) g.add(cil(0.005, 0.003, MAT.acoEscuro, 'x', [pl + 0.0015, y, z], 8));
  // -- filtro regulador com manômetro
  g.add(cx(0.04, 0.05, 0.05, MAT.plasticoCinza, [pl + 0.02, -0.22, -0.13], 0.004)); g.add(cil(0.014, 0.022, MAT.plasticoPreto, 'z', [pl + 0.02, -0.22, -0.094], 14));
  g.add(semAO(cil(0.02, 0.07, MAT.policarbonato, 'z', [pl + 0.02, -0.22, -0.19], 18))); g.add(cil(0.021, 0.008, MAT.plasticoPreto, 'z', [pl + 0.02, -0.22, -0.228], 18));
  g.add(cil(0.017, 0.012, MAT.acoEscuro, 'x', [pl + 0.046, -0.22, -0.13], 20));
  const dial = placaX(0.03, 0.03, tela(64, 64, (c) => { c.fillStyle = '#f4f4f1'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.strokeStyle = '#1b1d20'; c.lineWidth = 2; for (let k = 0; k < 9; k++) { const a = 2.4 + k * 0.56; c.beginPath(); c.moveTo(32 + 24 * Math.cos(a), 32 + 24 * Math.sin(a)); c.lineTo(32 + 29 * Math.cos(a), 32 + 29 * Math.sin(a)); c.stroke(); } c.strokeStyle = '#c9302a'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 32); c.lineTo(47, 20); c.stroke(); }, false));
  dial.position.set(pl + 0.0525, -0.22, -0.13); g.add(dial);
  g.add(cil(0.006, 0.02, MAT.latao, 'y', [pl + 0.02, -0.255, -0.13], 8)); g.add(cil(0.006, 0.02, MAT.latao, 'y', [pl + 0.02, -0.185, -0.13], 8));
  g.add(tubo([[pl + 0.02, -0.265, -0.13], [pl + 0.02, -0.31, -0.14], [pl + 0.02, -0.33, -0.3], [pl + 0.012, -0.33, -0.8], [pl + 0.03, -0.3, Z0 + 0.008], [pl + 0.05, 0.2, Z0 + 0.008], [0.46, 0.56, Z0 + 0.01]], 0.005, azulAr, 40));     // entrada de ar: vem pelo passa-cabos de piso
  g.add(tubo([[pl + 0.02, -0.175, -0.13], [pl + 0.02, -0.13, -0.135], [pl + 0.025, -0.08, -0.15], [pl + 0.025, -0.05, -0.17]], 0.003, azulAr, 14));
  // -- ilha de válvulas
  g.add(cx(0.03, 0.15, 0.03, MAT.anodPreto, [pl + 0.015, 0.01, -0.17], 0.003));
  for (let k = 0; k < 6; k++) {
    const y = -0.05 + k * 0.024;
    g.add(cx(0.034, 0.02, 0.05, MAT.aluminio, [pl + 0.017, y, -0.13], 0.002)); g.add(cx(0.012, 0.018, 0.016, MAT.plasticoPreto, [pl + 0.028, y, -0.098], 0.001));
    g.add(semSombra(esfera(0.0022, std({ color: 0x402000, emissive: 0xff9a00, emissiveIntensity: k === 1 || k === 4 ? 1.6 : 0 }), [pl + 0.035, y, -0.098], 6)));
    g.add(tubo([[pl + 0.02, y, -0.186], [pl + 0.02, y, -0.21], [pl + 0.004 - 0.02, y * 0.6, -0.25], [pl - 0.06, y * 0.5, -0.24]], 0.002, azulAr, 10));
  }
  // -- módulo de E/S remoto (bloco IP67 com conectores M12)
  g.add(cx(0.03, 0.062, 0.2, pintura('#2b2f33', 0.3), [pl + 0.015, 0.23, -0.2], 0.005)); g.add(cx(0.002, 0.05, 0.03, pintura(RAL.amarelo, 0.3), [pl + 0.031, 0.23, -0.115]));
  for (let k = 0; k < 8; k++) {
    const y = 0.23 + (k % 2 ? 0.014 : -0.014), z = -0.15 - Math.floor(k / 2) * 0.036;
    g.add(cil(0.007, 0.012, MAT.aco, 'x', [pl + 0.036, y, z], 10)); g.add(semSombra(esfera(0.0018, std({ color: 0x0b3014, emissive: 0x2cff7a, emissiveIntensity: k < 5 ? 1.7 : 0 }), [pl + 0.0312, y, z + 0.012], 6)));
    if (k < 5) g.add(tubo([[pl + 0.042, y, z], [pl + 0.06, y, z - 0.01], [pl + 0.055, y + 0.02, -0.33], [pl + 0.004, 0.3 + k * 0.006, -0.36], [pl - 0.04, 0.33, -0.3]], 0.0022, MAT.caboCinza, 14));
  }
  g.add(tubo([[pl + 0.015, 0.23, -0.3], [pl + 0.02, 0.24, -0.4], [pl - 0.03, 0.3, -0.6], [0.24, 0.34, -0.7]], 0.003, std({ color: 0x2e9b4b, roughness: 0.6 }), 18));   // cabo de rede (verde)
  // frente, à esquerda: botão de emergência e rearme do scanner de segurança, presos ao perfil
  const yf = -0.6025;
  g.add(cx(0.075, 0.055, 0.075, pintura(RAL.amarelo, 0.35), [-0.93, yf - 0.0275, -0.0425], 0.006));
  g.add(cil(0.024, 0.006, MAT.aco, 'y', [-0.93, yf - 0.058, -0.0425], 20)); g.add(cil(0.02, 0.02, pintura(RAL.vermelho, 0.6), 'y', [-0.93, yf - 0.071, -0.0425], 20));
  g.add(cx(0.06, 0.045, 0.062, pintura('#dfe2e4', 0.3), [-0.83, yf - 0.0225, -0.0425], 0.005));
  const azulBt = luminoso('#2a6fd0', 0.6); azulBt.userData.liga(0.5);
  g.add(cil(0.015, 0.005, MAT.aco, 'y', [-0.83, yf - 0.0475, -0.0425], 16)); g.add(semSombra(cil(0.011, 0.008, azulBt, 'y', [-0.83, yf - 0.054, -0.0425], 16)));
  const idf = placaFrente(0.3, 0.036, etiqueta('CÉLULA ROBÓTICA 01 · UR5e', '#f2f2f2', '#1b1d20', 560, 68, 32)); idf.position.set(-0.52, yf - 0.0006, -0.0425); g.add(idf);
  // suporte do Teach Pendant, preso ao perfil da frente
  g.add(cx(0.12, 0.006, 0.1, MAT.aco, [0.16, yf - 0.003, -0.07])); g.add(cx(0.1, 0.04, 0.006, MAT.aco, [0.16, yf - 0.026, -0.103])); g.add(cx(0.1, 0.006, 0.022, MAT.aco, [0.16, yf - 0.043, -0.095]));
}

// ---------------------------------------------------------------- Control Box, cabo do robô e Teach Pendant
function controlBox(g) {
  // Control Box do e-Series: 460 x 449 x 254 mm (L x A x P), conforme o manual
  const c = [0.05, 0.3, -0.538], cinza = pintura('#dfe2e4', 0.25);
  g.add(cx(0.46, 0.254, 0.449, cinza, c, 0.008));
  g.add(cx(0.42, 0.006, 0.41, pintura('#eceeef', 0.3), [c[0], c[1] - 0.128, c[2]], 0.004));       // porta
  g.add(cx(0.012, 0.012, 0.09, MAT.plasticoPreto, [c[0] + 0.185, c[1] - 0.136, c[2]], 0.003));     // fecho
  g.add(cx(0.1, 0.004, 0.02, pintura(RAL.azulUR, 0.4), [c[0] - 0.14, c[1] - 0.132, c[2] + 0.18]));
  g.add(semSombra(cil(0.007, 0.004, std({ color: 0x0b3014, emissive: 0x2cff7a, emissiveIntensity: 1.8 }), 'y', [c[0] + 0.12, c[1] - 0.133, c[2] + 0.18], 12)));
  g.add(cil(0.011, 0.006, MAT.plasticoPreto, 'y', [c[0] + 0.16, c[1] - 0.134, c[2] + 0.18], 14));  // botão liga
  const vent = std({ map: rep(T.ventilacao, 4, 6), roughness: 0.6 });
  g.add(semSombra(cx(0.003, 0.16, 0.24, vent, [c[0] + 0.2315, c[1], c[2]])));
  for (const x of [-0.12, 0.22]) g.add(cx(0.03, 0.22, 0.006, MAT.acoEscuro, [x, c[1], c[2] - 0.2275]));
  for (let k = 0; k < 4; k++) g.add(cil(0.009, 0.012, MAT.plasticoCinza, 'z', [c[0] - 0.12 + k * 0.045, c[1] + 0.06, c[2] - 0.2305], 10));   // prensa-cabos embaixo
  // cabo do robô: sai da base, atravessa o tampo por um passa-cabos e entra por baixo do Control Box
  g.add(cil(0.011, 0.03, MAT.aco, 'x', [0.07, 0, 0.035], 14));
  g.add(tubo([[0.085, 0, 0.035], [0.16, 0.02, 0.022], [0.27, 0.11, 0.012], [0.3, 0.16, 0.009], [0.3, 0.19, -0.05], [0.3, 0.24, -0.3], [0.27, 0.3, -0.62], [0.2, 0.3, -0.75], [0.14, 0.3, -0.757]], 0.0075, MAT.cabo, 80));
  g.add(cil(0.017, 0.006, MAT.plasticoPreto, 'z', [0.3, 0.178, 0.003], 18)); g.add(semSombra(cil(0.012, 0.007, MAT.breu, 'z', [0.3, 0.178, 0.0031], 14)));
  for (const p of [[0.2, 0.05, 0.004], [0.285, 0.13, 0.004]]) g.add(cx(0.022, 0.01, 0.008, MAT.plasticoPreto, p, 0.002));   // abraçadeiras
}
function pendant(g) {
  // Teach Pendant pendurado na frente da mesa (o pendant de verdade é a tela à esquerda)
  const p = new THREE.Group();
  p.add(cx(0.3, 0.225, 0.032, pintura('#3b4046', 0.2), [0, 0, 0], 0.012));
  p.add(cx(0.262, 0.172, 0.004, MAT.plasticoPreto, [-0.008, 0, 0.0165], 0.002));
  const tx = tela(512, 320, (c, w, h) => {
    c.fillStyle = '#eceeef'; c.fillRect(0, 0, w, h); c.fillStyle = '#33373b'; c.fillRect(0, 0, w, 34);
    c.fillStyle = '#fff'; c.font = 'bold 18px Arial'; c.fillText('UR', 10, 24);
    c.fillStyle = '#d6d9dc'; c.fillRect(0, h - 30, w, 30); c.fillStyle = '#fff'; c.fillRect(14, 48, 190, h - 92); c.fillRect(216, 48, w - 230, h - 92);
    c.fillStyle = '#0a6ebd'; c.fillRect(14, 90, 190, 18); c.fillStyle = '#27a845'; c.beginPath(); c.arc(22, h - 15, 9, 0, 7); c.fill();
    c.fillStyle = '#9aa3ab'; for (let k = 0; k < 9; k++) c.fillRect(24, 56 + k * 22, 90 + (k * 37) % 70, 6);
  }, false);
  const tl = placa(0.25, 0.16, tx, true); tl.position.set(-0.008, 0, 0.0188); tl.userData.semAO = true; p.add(tl);
  p.add(cil(0.019, 0.006, pintura(RAL.amarelo, 0.3), 'z', [0.127, 0.085, 0.019], 20)); p.add(cil(0.015, 0.012, pintura(RAL.vermelho, 0.6), 'z', [0.127, 0.085, 0.028], 20));
  p.add(cil(0.007, 0.004, MAT.aco, 'z', [0.127, -0.085, 0.018], 12));
  p.add(cx(0.07, 0.03, 0.03, pintura('#3b4046', 0.2), [0, 0.1, -0.022], 0.008));                    // alça / apoio traseiro
  p.rotation.set(PI / 2 - 0.25, 0, 0); p.position.set(0.16, -0.672, -0.2);
  g.add(p);
  g.add(tubo([[0.16, -0.694, -0.31], [0.16, -0.7, -0.5], [0.2, -0.6, -0.74], [0.16, -0.2, -0.757], [0.1, 0.12, -0.757], [0.05, 0.2, -0.74]], 0.005, MAT.cabo, 50));
}

// ---------------------------------------------------------------- torre luminosa e scanner de segurança
function torre(g) {
  const p = [0.28, 0.48];
  g.add(cil(0.03, 0.02, MAT.plasticoPreto, 'z', [p[0], p[1], 0.01], 24)); g.add(cil(0.009, 0.33, MAT.aluminio, 'z', [p[0], p[1], 0.185], 14));
  const mats = ['#1fb84a', '#f2b705', '#e0332b'].map(c => luminoso(c));
  mats.forEach((m, i) => { const z = 0.38 + i * 0.056; g.add(semSombra(cil(0.027, 0.048, m, 'z', [p[0], p[1], z], 28))); g.add(cil(0.0285, 0.008, MAT.plasticoPreto, 'z', [p[0], p[1], z - 0.028], 28)); });
  g.add(cil(0.0285, 0.016, MAT.plasticoPreto, 'z', [p[0], p[1], 0.38 + 2 * 0.056 + 0.032], 28, 0.02));
  g.add(tubo([[p[0], p[1] + 0.03, 0.006], [p[0] + 0.03, p[1] + 0.08, 0.004], [p[0] + 0.02, p[1] + 0.12, 0.004], [p[0], p[1] + 0.143, 0.004]], 0.003, MAT.caboCinza, 16));
  return mats;
}
// Scanner de segurança a laser na frente da mesa (entrada de salvaguarda do robô). Sem postes nem
// gradil: quando alguém entra no campo de proteção, o robô para e o campo fica vermelho no piso.
function scanner(g, soltos) {
  const x = -0.35, yf = -0.6025, y = yf - 0.07, zc = -0.705, am = pintura(RAL.amarelo, 0.4);
  g.add(cx(0.17, 0.006, 0.13, MAT.aco, [x, yf - 0.003, zc - 0.005])); for (const dx of [-0.07, 0.07]) g.add(cil(0.005, 0.004, MAT.acoEscuro, 'y', [x + dx, yf - 0.008, zc + 0.045], 8));
  g.add(cx(0.11, 0.1, 0.075, am, [x, y, zc - 0.035], 0.01));                                      // corpo
  g.add(semSombra(cil(0.05, 0.05, MAT.lente, 'z', [x, y - 0.004, zc + 0.027], 32)));               // janela do laser
  g.add(cil(0.053, 0.016, am, 'z', [x, y - 0.004, zc + 0.06], 32)); g.add(cx(0.1, 0.07, 0.016, am, [x, y + 0.02, zc + 0.06], 0.004));
  g.add(cx(0.05, 0.003, 0.026, MAT.plasticoPreto, [x, y - 0.0505, zc - 0.03]));                    // mostrador
  const leds = ['#2cff7a', '#ffa000', '#ff3020'].map((c, k) => { const m = luminoso(c, 0.4); g.add(semSombra(cil(0.004, 0.003, m, 'y', [x - 0.014 + k * 0.014, y - 0.052, zc - 0.03], 8))); return m; });
  g.add(tubo([[x + 0.05, y + 0.03, zc - 0.05], [x + 0.09, y + 0.05, zc - 0.06], [x + 0.2, yf + 0.03, zc - 0.045], [x + 0.36, 0.1, zc - 0.05]], 0.004, std({ color: 0xe9c400, roughness: 0.6 }), 20));
  // campo de proteção no piso: contorno pintado (sempre) e campo vermelho (quando invadido)
  const R = 1.15, pint = std({ color: 0xe0ae00, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const arco = new THREE.Mesh(new THREE.RingGeometry(R - 0.05, R, 64, 1, PI, PI), pint); arco.position.set(x, y, Z0 + 0.002); arco.receiveShadow = true; g.add(arco);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false });
  const campo = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 64, PI, PI), mat); campo.position.set(x, y, Z0 + 0.004); campo.userData.semAO = true; campo.renderOrder = 2; soltos.push(campo);
  const feixe = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 64, PI, PI), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); feixe.position.set(x, y, zc + 0.027); feixe.userData.semAO = true; soltos.push(feixe);
  return (ativo, t) => {
    const pisca = 0.5 + 0.5 * Math.sin(t * 9);
    mat.opacity = ativo ? 0.2 + 0.12 * pisca : 0; feixe.material.opacity = ativo ? 0.1 : 0;
    leds[0].userData.liga(ativo ? 0 : 1); leds[1].userData.liga(0); leds[2].userData.liga(ativo ? 1 : 0);
  };
}

// ---------------------------------------------------------------- painel elétrico com a IHM do operador
// Coluna de comando de 2,0 m (0,8 x 0,4 m, sobre rodapé), sem visor na porta, com tudo na zona de operação:
// botoeiras a 0,86 m do piso, seletor e cogumelo de emergência a 1,10 m, sinaleiros a 1,33 m e IHM a 1,62 m (altura dos olhos).
function painel(g) {
  const c = [1.35, 0.62], L = 0.8, P = 0.4, cinza = pintura(RAL.cinzaClaro, 0.25), yf = c[1] - P / 2, zb = Z0 + 0.1, zt = Z0 + 2.0, zm = (zb + zt) / 2;
  const alt = (h) => Z0 + h;
  g.add(cx(L - 0.02, P - 0.02, 0.1, MAT.acoEscuro, [c[0], c[1], Z0 + 0.05]));
  g.add(cx(L, P, zt - zb, cinza, [c[0], c[1], zm], 0.006));
  g.add(cx(L - 0.05, 0.012, zt - zb - 0.06, pintura('#e3e5e6', 0.3), [c[0], yf - 0.006, zm], 0.004));        // porta
  for (const h of [0.45, 1.75]) g.add(cil(0.008, 0.07, MAT.acoEscuro, 'z', [c[0] + L / 2 - 0.012, yf - 0.012, alt(h)], 10));   // dobradiças
  g.add(cx(0.024, 0.02, 0.15, MAT.acoEscuro, [c[0] - L / 2 + 0.07, yf - 0.022, alt(1.0)], 0.004));           // fecho
  g.add(cx(L + 0.04, P + 0.03, 0.02, cinza, [c[0], c[1] - 0.005, zt + 0.01], 0.004));                        // aba do teto
  // alturas do padrão de painel: botoeiras 0,86 m · seletor e cogumelo 1,10 m · sinaleiros 1,33 m · IHM de 10" (270 x 210 mm) a 1,62 m · plaqueta 1,90 m
  g.add(cx(0.27, 0.01, 0.21, MAT.plasticoPreto, [c[0] - 0.1, yf - 0.017, alt(1.62)], 0.006));
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const tl = placaFrente(0.238, 0.149, tx, true); tl.position.set(c[0] - 0.1, yf - 0.0225, alt(1.627)); tl.userData.semAO = true; g.add(tl);
  // sinaleiros e botoeiras de 22 mm; cogumelo de 40 mm com colar amarelo
  const piloto = (x, h, cor, r = 0.011) => { g.add(cil(r + 0.0035, 0.006, MAT.aco, 'y', [c[0] + x, yf - 0.015, alt(h)], 16)); const m = luminoso(cor, 0.5); g.add(semSombra(cil(r, 0.014, m, 'y', [c[0] + x, yf - 0.024, alt(h)], 16))); return m; };
  const rotulo = (x, h, txt, w = 0.07) => { const p = placaFrente(w, 0.015, etiqueta(txt, '#1b1d20', '#e9eaea', Math.round(w * 3400), 52, 30)); p.position.set(c[0] + x, yf - 0.0126, alt(h)); g.add(p); };
  const lEnerg = piloto(-0.2, 1.33, '#f4f4f4'), lCiclo = piloto(-0.1, 1.33, '#2e9b4b'), lFalha = piloto(0.0, 1.33, '#c9302a');
  rotulo(-0.2, 1.3, 'ENERGIZADO'); rotulo(-0.1, 1.3, 'EM CICLO'); rotulo(0.0, 1.3, 'FALHA');
  const bLiga = piloto(-0.2, 0.86, '#2e9b4b'), bPara = piloto(-0.1, 0.86, '#c9302a'), bRearme = piloto(0.0, 0.86, '#2a6fd0');
  rotulo(-0.2, 0.83, 'INICIAR'); rotulo(-0.1, 0.83, 'PARAR'); rotulo(0.0, 0.83, 'REARME');
  g.add(cil(0.0145, 0.006, MAT.aco, 'y', [c[0] - 0.15, yf - 0.015, alt(1.1)], 16)); g.add(cil(0.011, 0.016, MAT.plasticoPreto, 'y', [c[0] - 0.15, yf - 0.026, alt(1.1)], 14)); g.add(cx(0.005, 0.006, 0.024, MAT.aco, [c[0] - 0.146, yf - 0.035, alt(1.105)]));
  rotulo(-0.15, 1.07, 'LOCAL / REMOTO', 0.085);
  g.add(cx(0.085, 0.004, 0.085, pintura(RAL.amarelo, 0.3), [c[0], yf - 0.014, alt(1.1)], 0.004)); g.add(cil(0.024, 0.006, MAT.aco, 'y', [c[0], yf - 0.019, alt(1.1)], 20)); g.add(cil(0.02, 0.022, pintura(RAL.vermelho, 0.6), 'y', [c[0], yf - 0.033, alt(1.1)], 20));
  // chave geral, placas e ventilação
  g.add(cx(0.1, 0.004, 0.1, pintura(RAL.amarelo, 0.2), [c[0] + 0.24, yf - 0.014, alt(1.1)], 0.003)); g.add(cil(0.03, 0.01, pintura(RAL.vermelho, 0.4), 'y', [c[0] + 0.24, yf - 0.02, alt(1.1)], 20)); g.add(cx(0.016, 0.024, 0.07, pintura(RAL.vermelho, 0.5), [c[0] + 0.24, yf - 0.036, alt(1.1)], 0.005));
  rotulo(0.24, 1.035, 'CHAVE GERAL', 0.085);
  const nome = placaFrente(0.34, 0.06, etiqueta('QCC-01   CÉLULA UR5e', '#f2f2f2', '#1b1d20', 512, 90, 44)); nome.position.set(c[0] - 0.1, yf - 0.0126, alt(1.9)); g.add(nome);
  const raio = placaFrente(0.09, 0.09, tela(128, 128, (x) => { x.fillStyle = '#f2b600'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#17191b'; x.beginPath(); x.moveTo(64, 12); x.lineTo(120, 112); x.lineTo(8, 112); x.closePath(); x.fill(); x.fillStyle = '#f2b600'; x.beginPath(); x.moveTo(64, 30); x.lineTo(104, 102); x.lineTo(24, 102); x.closePath(); x.fill(); x.fillStyle = '#17191b'; x.beginPath(); x.moveTo(70, 44); x.lineTo(52, 74); x.lineTo(64, 74); x.lineTo(56, 98); x.lineTo(78, 66); x.lineTo(66, 66); x.closePath(); x.fill(); }, false));
  raio.position.set(c[0] + 0.24, yf - 0.0126, alt(1.62)); g.add(raio);
  g.add(semSombra(cx(0.26, 0.006, 0.2, std({ map: rep(T.ventilacao, 6, 5), roughness: 0.6 }), [c[0] - 0.16, yf - 0.014, alt(0.42)])));
  g.add(semSombra(cx(0.004, 0.2, 0.2, std({ map: rep(T.ventilacao, 5, 5), roughness: 0.6 }), [c[0] - L / 2 - 0.001, c[1], alt(1.7)])));
  for (let k = 0; k < 4; k++) g.add(cil(0.014, 0.03, MAT.plasticoCinza, 'z', [c[0] - 0.24 + k * 0.07, c[1] + 0.08, zb - 0.012], 10));        // prensa-cabos na base
  // passa-cabos de piso (borracha, com tampa amarela) entre o painel e a mesa
  const lpc = c[0] - L / 2 - 0.45;
  g.add(cx(lpc, 0.16, 0.022, MAT.borracha, [0.45 + lpc / 2, c[1], Z0 + 0.011], 0.008)); g.add(semSombra(cx(lpc - 0.02, 0.05, 0.002, pintura(RAL.amarelo, 0.2), [0.45 + lpc / 2, c[1], Z0 + 0.0228])));
  // tela viva: estado real da célula
  const k2 = cv.getContext('2d');
  const SEG = { 1: ['NORMAL', '#27a845'], 2: ['REDUZIDO', '#27a845'], 3: ['PARADA PROTETIVA', '#f0b400'], 4: ['RECUPERAÇÃO', '#f0b400'], 5: ['SALVAGUARDA', '#f0b400'], 6: ['EMERGÊNCIA', '#d8312b'], 7: ['EMERGÊNCIA', '#d8312b'], 8: ['VIOLAÇÃO', '#d8312b'], 9: ['FALHA', '#d8312b'] };
  let chave = '';
  return (estado, nome) => {
    const cel = estado.celula || {}, pr = estado.programa, ligado = estado.modoRobo === 7, exec = pr.estado === 'executando';
    const [st, cor] = estado.modoRobo < 5 ? ['ROBÔ DESLIGADO', '#8b959e'] : !ligado ? ['INATIVO (FREIOS)', '#f0b400'] : SEG[estado.modoSeg] || ['—', '#888'];
    lEnerg.userData.liga(estado.modoRobo >= 5 ? 0.9 : 0.05); lCiclo.userData.liga(exec ? 1 : 0.04); lFalha.userData.liga(estado.modoSeg >= 3 && estado.modoSeg !== 5 ? 1 : 0.04);
    bLiga.userData.liga(exec ? 0.9 : 0.05); bPara.userData.liga(!exec ? 0.6 : 0.05); bRearme.userData.liga(estado.modoSeg === 3 ? 1 : 0.05);
    const k = [nome, st, pr.estado, JSON.stringify(cel.missao || []), estado.remoto].join('|');
    if (k === chave) return; chave = k;
    const c2 = k2;
    c2.fillStyle = '#0f1820'; c2.fillRect(0, 0, 640, 400);
    c2.fillStyle = '#0a6ebd'; c2.fillRect(0, 0, 640, 50); c2.fillStyle = '#fff'; c2.font = 'bold 26px Arial'; c2.textAlign = 'left'; c2.fillText('CÉLULA ROBÓTICA UR5e', 16, 34);
    c2.font = '18px Arial'; c2.textAlign = 'right'; c2.fillText(estado.remoto ? 'REMOTO' : 'LOCAL', 624, 32); c2.textAlign = 'left';
    c2.fillStyle = '#9fb6c8'; c2.font = '18px Arial'; c2.fillText('PROCESSO', 16, 82); c2.fillStyle = '#fff'; c2.font = 'bold 26px Arial'; c2.fillText(nome || '—', 16, 112);
    c2.fillStyle = cor; c2.beginPath(); c2.roundRect(16, 130, 300, 46, 8); c2.fill(); c2.fillStyle = '#10151a'; c2.font = 'bold 22px Arial'; c2.fillText(st, 30, 161);
    const pe = { executando: ['EM CICLO', '#27a845'], pausado: ['PAUSADO', '#f0b400'], parado: ['PARADO', '#59636c'] }[pr.estado] || ['—', '#59636c'];
    c2.fillStyle = pe[1]; c2.beginPath(); c2.roundRect(332, 130, 292, 46, 8); c2.fill(); c2.fillStyle = '#10151a'; c2.fillText('PROGRAMA ' + pe[0], 346, 161);
    (cel.missao || []).slice(0, 5).forEach((m, i) => {
      const y = 216 + i * 35; c2.fillStyle = '#18242f'; c2.fillRect(16, y - 24, 608, 30);
      c2.fillStyle = '#c9d6e0'; c2.font = '19px Arial'; c2.fillText(m.t, 26, y - 3);
      c2.fillStyle = m.ruim ? '#ff8f85' : m.ok ? '#7ee79a' : '#fff'; c2.font = 'bold 20px Arial'; c2.textAlign = 'right'; c2.fillText(String(m.v), 614, y - 3); c2.textAlign = 'left';
    });
    tx.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- piso neutro (quando o entorno está escondido)
function pisoNeutro() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), std({ color: 0x8e959b, roughness: 0.9 })); p.position.set(-0.35, 0, Z0); p.receiveShadow = true; g.add(p);
  const gr = new THREE.GridHelper(30, 60, 0x7d848a, 0x858c92); gr.rotation.x = PI / 2; gr.position.set(-0.35, 0, Z0 + 0.001); gr.userData.semAO = true; g.add(gr);
  return g;
}

export function criarAmbiente(cena) {
  const fixo = new THREE.Group(), neutro = pisoNeutro();
  cena.add(fixo, neutro);
  mesa(fixo); controlBox(fixo); pendant(fixo);
  const soltos = [], telaIhm = painel(fixo), lampadas = torre(fixo), campo = scanner(fixo, soltos);
  fundir(fixo);
  for (const o of soltos) fixo.add(o);
  let tt = 0;
  const entornos = {};
  let atual = 'fabrica', mostrar = true, t = 0;
  const aplicar = () => { for (const k in entornos) entornos[k].grupo.visible = mostrar && k === atual; neutro.visible = !mostrar; };
  return {
    piso: Z0,
    get entorno() { return atual; },
    definir(tipo) {
      atual = tipo === 'laboratorio' ? 'laboratorio' : 'fabrica';
      if (!entornos[atual]) { entornos[atual] = atual === 'laboratorio' ? criarLaboratorio() : criarGalpao(); cena.add(entornos[atual].grupo); }
      aplicar();
    },
    mostrarEntorno(v) { mostrar = v; aplicar(); },
    atualizar(estado, dt, nomeProcesso) {
      t += dt;
      lampadas.forEach((m, i) => m.userData.liga(estado.io.do[i] ? 1 : 0));
      tt += dt; campo(!!estado.salvaguarda, tt);
      if (t > 0.4) { t = 0; telaIhm(estado, nomeProcesso); const e = entornos[atual]; if (e && e.atualizar && mostrar) e.atualizar(estado, nomeProcesso); }
    },
  };
}

// ---------------------------------------------------------------- luz da cena
// Reflexos de ambiente (um mapa por entorno), luz geral e uma luz direcional com sombra.
function salaDeReflexo(tipo) {
  const s = new THREE.Scene(), lab = tipo === 'laboratorio', b = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.BackSide });
  const sala = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 6), [b(lab ? 0xe6eaec : 0xb9c0c6, lab ? 0.6 : 0.75), b(lab ? 0xe6eaec : 0xb9c0c6, lab ? 0.6 : 0.7), b(lab ? 0xf2f4f5 : 0xc9cfd4, lab ? 0.62 : 0.8), b(lab ? 0xdfe3e6 : 0xaab2b9, lab ? 0.55 : 0.7), b(lab ? 0xffffff : 0xc5ccd2, lab ? 0.7 : 0.75), b(lab ? 0xb9c1c8 : 0x7f878e, lab ? 0.42 : 0.5)]);
  sala.position.z = 2; s.add(sala);
  const luzM = (k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k) });
  for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const y of [-4, 0, 4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(lab ? 1.2 : 0.7, lab ? 0.6 : 0.7, 0.05), luzM(lab ? 9 : 22)); p.position.set(x, y, 4.9); s.add(p); }
  const jan = new THREE.Mesh(new THREE.BoxGeometry(0.05, 9, 1.6), luzM(lab ? 5 : 5)); jan.position.set(-7.9, 0, 3.2); s.add(jan);
  return s;
}
export function criarIluminacao(cena, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer), mapas = {};
  const CFG = {
    fabrica: { fundo: 0xbfc8cf, nev: [14, 34], hemi: [0xf2f5f8, 0x7c838a, 0.5], sol: [0xfff3e2, 2.2, [1.9, -2.6, 4.6]], contra: 0.42, exp: 1.0 },
    laboratorio: { fundo: 0xdfe3e6, nev: [14, 30], hemi: [0xffffff, 0x9aa2a9, 0.36], sol: [0xfffdf8, 1.3, [1.2, -1.9, 4.8]], contra: 0.28, exp: 0.8 },
    neutro: { fundo: 0xaeb6bd, nev: [8, 18], hemi: [0xf2f6fa, 0x6a7078, 0.6], sol: [0xffffff, 1.9, [1.5, -1.6, 3.6]], contra: 0.4, exp: 1.0 },
  };
  cena.background = new THREE.Color(); cena.fog = new THREE.Fog(0xffffff, 10, 30);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 0.5); cena.add(hemi);
  const sol = new THREE.DirectionalLight(0xffffff, 2);
  sol.target.position.set(-0.6, 0.1, -0.3);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0002; sol.shadow.normalBias = 0.01; sol.shadow.radius = 2.5;
  Object.assign(sol.shadow.camera, { left: -3.1, right: 3.1, top: 3.1, bottom: -3.1, near: 0.5, far: 12 });
  cena.add(sol, sol.target);
  const contra = new THREE.DirectionalLight(0xdce8ff, 0.4); contra.position.set(-3.2, 2.4, 2.6); cena.add(contra);
  return {
    ambiente(tipo, visivel) {
      const c = CFG[visivel ? tipo : 'neutro'] || CFG.fabrica, k = tipo === 'laboratorio' ? 'laboratorio' : 'fabrica';
      if (!mapas[k]) mapas[k] = pmrem.fromScene(salaDeReflexo(k), 0.035).texture;
      cena.environment = mapas[k];
      cena.background.set(c.fundo); cena.fog.color.set(c.fundo); cena.fog.near = c.nev[0]; cena.fog.far = c.nev[1];
      hemi.color.set(c.hemi[0]); hemi.groundColor.set(c.hemi[1]); hemi.intensity = c.hemi[2];
      sol.color.set(c.sol[0]); sol.intensity = c.sol[1]; sol.position.set(...c.sol[2]); contra.intensity = c.contra;
      renderer.toneMappingExposure = c.exp;
    },
    sombras(n) { if (sol.shadow.mapSize.x === n) return; sol.shadow.mapSize.set(n, n); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } },
  };
}
