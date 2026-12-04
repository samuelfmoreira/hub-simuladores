/*
 * Equipamentos da célula, desenhados com detalhe a partir da descrição enviada
 * pelo servidor (src/processos/*.js). Cada função recebe a primitiva "o" e o
 * contexto "ctx" (grupos móveis, LEDs, esteiras e animações) e devolve um objeto 3D.
 * As medidas que importam para a física (altura da correia, posição da morsa…)
 * vêm do servidor; aqui só entra a aparência.
 */
import { THREE, PI, cx, cil, esfera, tubo, parafuso, grupo, semAO, semSombra, tela, placa, rotulo } from './base.js';
import { caboMesa, cinta } from './cabos.js';
import { MAT, T, rep, pintura, plastico, luminoso, RAL } from './materiais.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
// medidas da célula (as mesmas do servidor): tampo da mesa em z = 0, piso em Z0, face das máquinas da linha em X_FACE
export const MESA = { x0: -1.1, x1: 0.4, y0: -0.625, y1: 0.625 }, Z0 = -0.86, X_FACE = -1.80;
export function naMesa(x, y, m = 0.02) { return x > MESA.x0 + m && x < MESA.x1 - m && y > MESA.y0 + m && y < MESA.y1 - m; }
// pé nivelador (sapata) com haste roscada, apoiado em zPiso
export function sapata(x, y, zPiso, r = 0.022, haste = 0.03) {
  return grupo([x, y, zPiso], cil(r, 0.008, MAT.plasticoPreto, 'z', [0, 0, 0.004], 18), cil(r * 0.55, 0.006, MAT.aco, 'z', [0, 0, 0.011], 12), cil(0.005, haste, MAT.aco, 'z', [0, 0, 0.014 + haste / 2], 8), cil(0.009, 0.006, MAT.aco, 'z', [0, 0, 0.014 + haste - 0.003], 6));
}
export function grp(ctx, id) { if (!ctx.grupos[id]) { ctx.grupos[id] = new THREE.Group(); ctx.raiz.add(ctx.grupos[id]); } return ctx.grupos[id]; }
export function lampada(ctx, id, cor, malha) { const m = luminoso(cor); malha.material = m; malha.castShadow = false; ctx.leds[id] = m.userData.liga; return malha; }
// placa com desenho virada para +X (texto correndo em +Y) ou para -Y (texto correndo em +X)
export function placaX(w, h, tx, em) { const p = placa(w, h, tx, em); p.rotation.set(PI / 2, PI / 2, 0); return p; }
export function placaFrente(w, h, tx, em) { const p = placa(w, h, tx, em); p.rotation.x = PI / 2; return p; }
export function etiqueta(txt, cor = '#f2f2f2', fundo = '#1b1d20', w = 256, h = 64, fonte = 30) {
  return tela(w, h, (g) => { g.fillStyle = fundo; g.fillRect(0, 0, w, h); g.fillStyle = cor; g.font = `bold ${fonte}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); }, false);
}
export const TX_PERIGO = tela(128, 128, (g) => { g.fillStyle = '#f2b600'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#17191b'; g.beginPath(); g.moveTo(64, 14); g.lineTo(118, 110); g.lineTo(10, 110); g.closePath(); g.fill(); g.fillStyle = '#f2b600'; g.beginPath(); g.moveTo(64, 34); g.lineTo(100, 100); g.lineTo(28, 100); g.closePath(); g.fill(); g.fillStyle = '#17191b'; g.fillRect(60, 52, 8, 28); g.fillRect(60, 86, 8, 8); }, false);

// ---------------------------------------------------------------- sensor fotoelétrico (retrorreflexivo)
function sensor(o, ctx) {
  const g = grupo(o.p); g.rotation.z = o.rz || 0;              // a lente aponta para +X local
  const h = o.p[2];
  g.add(cx(0.004, 0.024, h + 0.012, MAT.aco, [-0.014, 0, -h / 2 + 0.006]));                 // haste até a mesa
  g.add(cx(0.03, 0.03, 0.004, MAT.aco, [-0.02, 0, -h + 0.002])); g.add(parafuso(MAT.acoEscuro, [-0.027, 0, -h + 0.004], 0.003, 0.002));
  g.add(cx(0.022, 0.013, 0.032, plastico('#f0b400'), [0, 0, 0], 0.002));
  g.add(cx(0.0225, 0.0135, 0.006, MAT.plasticoPreto, [0, 0, -0.011]));
  g.add(semSombra(cx(0.003, 0.0135, 0.014, MAT.lente, [0.011, 0, 0.004])));
  g.add(lampada(ctx, o.id, '#ff9a00', esfera(0.003, null, [0, 0, 0.0175], 10)));
  g.add(semSombra(esfera(0.002, std({ color: 0x0b3014, emissive: 0x2cff7a, emissiveIntensity: 1.6 }), [0.005, 0, 0.0172], 8)));   // LED "alimentado"
  g.add(cil(0.004, 0.012, MAT.aco, 'z', [-0.004, 0, -0.02], 10));                             // conector M8
  g.add(caboMesa([[-0.004, 0, -0.026], [-0.005, 0.006, -0.036], [-0.012, 0.0145, -0.05], [-0.0125, 0.0145, -h + 0.035], [-0.02, 0.016, -h + 0.01], [-0.045, 0.02, -h], [-0.075, 0.024, -h], [-0.1, 0.026, -h]], 0.002, MAT.caboCinza, { zMesa: -h, abracadeiras: [6] }));
  if (h > 0.07) g.add(cinta(-0.0162, -0.0103, -0.0122, 0.0167, -h / 2));   // abraçadeira prendendo o cabo na haste
  if (o.refletor) {                                             // espelho prismático do outro lado
    const d = o.refletor;
    g.add(cx(0.004, 0.024, h + 0.012, MAT.aco, [d + 0.008, 0, -h / 2 + 0.006])); g.add(cx(0.03, 0.03, 0.004, MAT.aco, [d + 0.014, 0, -h + 0.002]));
    g.add(cx(0.005, 0.026, 0.026, plastico('#d8a000'), [d + 0.0035, 0, 0.002], 0.001)); g.add(semSombra(cx(0.002, 0.021, 0.021, std({ color: 0xffe9a8, metalness: 0.6, roughness: 0.25 }), [d, 0, 0.002])));
  }
  return g;
}
// batente baixo no fim da esteira (os dedos da garra passam por cima)
function batente(o) {
  const [x, y, z] = o.p, w = o.larg, g = new THREE.Group();
  g.add(cx(0.008, w - 0.004, 0.012, MAT.aco, [x + 0.004, y, z + 0.006], 0.001));
  g.add(semSombra(cx(0.002, w - 0.02, 0.01, MAT.borracha, [x - 0.001, y, z + 0.006])));           // encosto de borracha
  for (const s of [-1, 1]) { g.add(cx(0.02, 0.016, 0.018, MAT.acoEscuro, [x + 0.006, y + s * (w / 2 + 0.009), z + 0.016], 0.001)); g.add(parafuso(MAT.aco, [x + 0.006, y + s * (w / 2 + 0.009), z + 0.025], 0.003, 0.002)); }
  return g;
}

// ---------------------------------------------------------------- esteira de correia
// Os pés ficam curtos sobre a mesa e viram cavaletes até o piso fora dela (trecho até a máquina vizinha).
function esteira(o, ctx) {
  const g = new THREE.Group(), ang = Math.atan2(o.dir[1], o.dir[0]);
  g.position.set(o.o[0], o.o[1], 0); g.rotation.z = ang;
  const L = o.comp, W = o.larg, z = o.z, R = 0.022, PER = 0.24;
  const mundo = (u, v = 0) => [o.o[0] + o.dir[0] * u - o.dir[1] * v, o.o[1] + o.dir[1] * u + o.dir[0] * v];
  const tx = T.correia.clone(); tx.needsUpdate = true; tx.repeat.set(L / PER, W / 0.12);
  const mc = std({ map: tx, roughness: 0.86, metalness: 0.0 });
  g.add(cx(L, W, 0.003, mc, [L / 2, 0, z - 0.0015]));                                       // ramo de carga
  g.add(cx(L, W, 0.003, mc, [L / 2, 0, z - 2 * R + 0.0015]));                               // ramo de retorno
  for (const u of [0, L]) g.add(cil(R, W, MAT.borracha, 'y', [u, 0, z - R], 28));           // tambores
  g.add(cx(L - 2 * R, W - 0.006, 0.012, MAT.aco, [L / 2, 0, z - 0.0095]));                  // mesa de deslizamento
  const yl = W / 2 + 0.009;
  for (const s of [-1, 1]) {
    const y = s * yl;
    g.add(cx(L + 0.07, 0.016, 0.06, MAT.perfil, [L / 2, y, z - 0.023], 0.002));             // longarina (guia lateral 7 mm acima da correia)
    g.add(semSombra(cx(L + 0.05, 0.0166, 0.008, MAT.acoEscuro, [L / 2, y, z - 0.03])));     // canal do perfil
    for (const u of [0, L]) { g.add(cil(0.015, 0.006, MAT.acoEscuro, 'y', [u, y + s * 0.011, z - R], 18)); g.add(cil(0.006, 0.004, MAT.aco, 'y', [u, y + s * 0.015, z - R], 8)); }   // mancais
    for (const u of [-0.037, L + 0.037]) g.add(cx(0.004, 0.018, 0.062, MAT.plasticoPreto, [u, y, z - 0.023]));   // tampas de topo
  }
  // pés: curtos sobre a mesa, cavaletes até o piso fora dela; nada dentro da máquina vizinha
  const n = Math.max(2, Math.round(L / 0.36) + 1), hp = z - 0.053;
  for (let k = 0; k < n; k++) {
    const u = 0.07 + (L - 0.14) * k / (n - 1), [wx, wy] = mundo(u);
    if (wx < X_FACE + 0.08) continue;
    if (naMesa(wx, wy)) {
      for (const s of [-1, 1]) {
        const y = s * yl;
        g.add(cx(0.022, 0.016, hp, MAT.perfil, [u, y, hp / 2]));
        g.add(cx(0.052, 0.036, 0.005, MAT.aco, [u, y - s * 0.008, 0.0025]));
        for (const du of [-0.017, 0.017]) g.add(parafuso(MAT.acoEscuro, [u + du, y - s * 0.014, 0.005], 0.003, 0.003));
      }
      g.add(cx(0.016, W + 0.018, 0.008, MAT.perfil, [u, 0, hp * 0.5]));
    } else {
      const zp = Z0, alt = z - 0.053 - zp - 0.05;
      for (const s of [-1, 1]) {
        const y = s * yl;
        g.add(cx(0.03, 0.03, alt, MAT.perfil, [u, y, zp + 0.05 + alt / 2], 0.002));
        g.add(semSombra(cx(0.031, 0.008, alt * 0.97, MAT.acoEscuro, [u, y, zp + 0.05 + alt / 2])));
        g.add(sapata(u, y, zp, 0.024, 0.036));
        g.add(cx(0.05, 0.02, 0.05, MAT.aco, [u, y, z - 0.07], 0.002));                       // suporte da longarina
      }
      g.add(cx(0.03, 2 * yl - 0.03, 0.03, MAT.perfil, [u, 0, zp + 0.22], 0.002));           // travessas
      g.add(cx(0.03, 2 * yl - 0.03, 0.03, MAT.perfil, [u, 0, z - 0.14], 0.002));
    }
  }
  // guias altas (zona onde o robô solta a peça de cima)
  if (o.guia) {
    const [s0, s1] = o.guia, c = (s0 + s1) / 2, l = s1 - s0;
    for (const s of [-1, 1]) {
      g.add(cx(l, 0.002, 0.034, MAT.aco, [c, s * (W / 2 + 0.002), z + 0.024]));
      const aba = cx(l, 0.002, 0.016, MAT.aco, [c, s * (W / 2 + 0.0055), z + 0.047]); aba.rotation.x = s * 0.5; g.add(aba);
      for (const u of [s0 + 0.015, s1 - 0.015]) g.add(cx(0.012, 0.01, 0.03, MAT.acoEscuro, [u, s * (W / 2 + 0.008), z + 0.02]));
    }
    g.add(cx(0.002, W + 0.006, 0.034, MAT.aco, [s0 - 0.001, 0, z + 0.024]));                 // fecho atrás (lado do início da esteira)
  }
  if (o.placa) for (const s of [-1, 1]) {
    const pl = placa(0.05, 0.05, etiqueta(o.placa, '#ffffff', '#1f5f9e', 96, 96, 70)); pl.rotation.set(Math.PI / 2, s > 0 ? Math.PI : 0, 0);
    pl.position.set((o.guia ? (o.guia[0] + o.guia[1]) / 2 : 0.1), s * (yl + 0.0086), z - 0.022); g.add(pl);
  }
  // motorredutor
  if (o.motor !== 'nenhum') {
    const u = o.motor === 'inicio' ? 0 : L, s = o.lado || 1, y0 = s * (W / 2 + 0.02), azul = pintura(RAL.azul, 0.35), zm = z - R;
    g.add(cx(0.054, 0.046, 0.056, MAT.aluminio, [u, y0 + s * 0.023, zm], 0.005));
    g.add(cil(0.026, 0.085, azul, 'y', [u, y0 + s * 0.0885, zm], 26));
    for (let k = 0; k < 6; k++) g.add(cil(0.0288, 0.003, azul, 'y', [u, y0 + s * (0.058 + k * 0.0105), zm], 26));
    g.add(cil(0.0275, 0.018, MAT.plasticoPreto, 'y', [u, y0 + s * 0.14, zm], 26));
    g.add(cx(0.036, 0.034, 0.018, azul, [u, y0 + s * 0.085, zm + 0.034], 0.003));
    const du = o.motor === 'inicio' ? 1 : -1;
    g.add(caboMesa([[u + du * 0.018, y0 + s * 0.085, zm + 0.034], [u + du * 0.034, y0 + s * 0.088, zm + 0.03], [u + du * 0.044, y0 + s * 0.094, zm], [u + du * 0.05, y0 + s * 0.1, Math.min(zm - 0.04, 0.05)], [u + du * 0.058, y0 + s * 0.108, 0], [u + du * 0.085, y0 + s * 0.125, 0], [u + du * 0.11, y0 + s * 0.135, 0]], 0.0035, MAT.cabo));
  }
  ctx.esteiras[o.id] = { tx, periodo: PER };
  return g;
}

// ---------------------------------------------------------------- alimentador por gravidade (calha com fila + ninho + sensor)
function alimentador(o, ctx) {
  const [ax, ay, az] = o.A, zs = az - 0.025, a = o.ang || 0.35, Lr = 0.37, azul = pintura(RAL.azul, 0.35);
  const g = new THREE.Group();
  g.add(cx(0.1, 0.1, 0.006, MAT.aco, [ax, ay, 0.003], 0.001));
  for (const [dx, dy] of [[-0.038, -0.038], [0.038, -0.038], [-0.038, 0.038], [0.038, 0.038]]) g.add(parafuso(MAT.acoEscuro, [ax + dx, ay + dy, 0.006], 0.0035, 0.003));
  const hc = zs - 0.014; g.add(grupo([ax, ay, 0.006 + hc / 2], cx(0.045, 0.045, hc, MAT.perfil, [0, 0, 0], 0.003), semSombra(cx(0.046, 0.008, hc * 0.96, MAT.acoEscuro)), semSombra(cx(0.008, 0.046, hc * 0.96, MAT.acoEscuro))));
  g.add(cx(0.092, 0.088, 0.008, MAT.aco, [ax, ay + 0.004, zs - 0.004], 0.001));               // ninho
  g.add(cx(0.07, 0.006, 0.014, MAT.acoEscuro, [ax, ay + 0.0285, zs + 0.007]));                // batente frontal
  for (const s of [-1, 1]) g.add(cx(0.004, 0.05, 0.006, MAT.acoEscuro, [ax + s * 0.0285, ay, zs + 0.003]));   // guias baixas (os dedos passam por cima)
  // calha inclinada: as peças esperam em fila sob a tampa transparente; a de cima fica sob a tampa de carga
  const r = new THREE.Group(); r.position.set(ax, ay - 0.03, zs); r.rotation.x = -a;
  r.add(cx(0.062, Lr, 0.003, MAT.inox, [0, -Lr / 2, -0.0015]));
  for (const s of [-1, 1]) { r.add(cx(0.003, Lr, 0.03, MAT.inox, [s * 0.0325, -Lr / 2, 0.0135])); r.add(cx(0.006, Lr - 0.09, 0.004, MAT.acoEscuro, [s * 0.031, -Lr / 2 - 0.02, 0.0305])); }
  r.add(semAO(semSombra(cx(0.066, 0.215, 0.003, MAT.policarbonato, [0, -0.1725, 0.0585]))));     // tampa transparente
  for (const s of [-1, 1]) for (const y of [-0.075, -0.17, -0.27]) r.add(cx(0.004, 0.012, 0.03, MAT.aco, [s * 0.034, y, 0.0435]));
  r.add(cx(0.074, 0.09, 0.003, azul, [0, -0.325, 0.0615])); r.add(cx(0.074, 0.003, 0.062, azul, [0, -0.3715, 0.031]));    // tampa de carga (por onde o operador abastece)
  for (const s of [-1, 1]) r.add(cx(0.003, 0.09, 0.062, azul, [s * 0.0365, -0.325, 0.031]));
  const et = placa(0.045, 0.045, TX_PERIGO); et.position.set(0, -0.325, 0.0633); r.add(et);
  // retentor pneumático (segura a fila e solta uma peça por vez)
  r.add(cx(0.02, 0.02, 0.022, MAT.aluminio, [0.046, -0.168, 0.02], 0.002)); r.add(cil(0.008, 0.05, MAT.aluminio, 'x', [0.078, -0.168, 0.02], 12)); r.add(cil(0.003, 0.016, MAT.cromado, 'x', [0.04, -0.168, 0.02], 8));
  g.add(r);
  const sa = 0.24, ya = ay - 0.03 - sa * Math.cos(a), za = zs + sa * Math.sin(a) - 0.004;      // coluna de apoio da calha
  // mangueira do retentor: sai do cilindro, desce ao lado da coluna de apoio e entra num passa-cabos
  const naCalha = (x, y, z) => [ax + x, ay - 0.03 + y * Math.cos(a) + z * Math.sin(a), zs - y * Math.sin(a) + z * Math.cos(a)];
  const f0 = naCalha(0.104, -0.168, 0.02), f1 = naCalha(0.118, -0.172, 0.012);
  g.add(caboMesa([f0, f1, [ax + 0.05, f1[1] - 0.01, f1[2] - 0.03], [ax + 0.04, ya + 0.02, za * 0.5], [ax + 0.04, ya + 0.02, 0.03], [ax + 0.05, ya + 0.02, 0], [ax + 0.08, ya + 0.015, 0], [ax + 0.105, ya + 0.01, 0]], 0.002, std({ color: 0x2a6fd0, roughness: 0.5 })));
  g.add(cx(0.03, 0.03, za - 0.006, MAT.perfil, [ax, ya, 0.006 + (za - 0.006) / 2], 0.002)); g.add(cx(0.07, 0.06, 0.006, MAT.aco, [ax, ya, 0.003], 0.001));
  for (const s of [-1, 1]) g.add(parafuso(MAT.acoEscuro, [ax + s * 0.026, ya, 0.006], 0.003, 0.003));
  g.add(sensor({ p: [ax + 0.072, ay, az - 0.004], rz: PI, id: o.id }, ctx));
  return g;
}

// ---------------------------------------------------------------- coletor plástico (caixa KLT)
function coletor(o) {
  const [sx, sy, h] = o.d, e = 0.005, m = plastico(o.cor), g = grupo([o.c[0], o.c[1], o.z || 0]);
  g.add(cx(sx, sy, 0.008, m, [0, 0, 0.004]));
  for (const s of [-1, 1]) {
    g.add(cx(sx, e, h, m, [0, s * (sy / 2 - e / 2), h / 2])); g.add(cx(e, sy, h, m, [s * (sx / 2 - e / 2), 0, h / 2]));
    g.add(cx(sx + 0.012, 0.009, 0.008, m, [0, s * (sy / 2 + 0.0015), h - 0.004], 0.002)); g.add(cx(0.009, sy + 0.012, 0.008, m, [s * (sx / 2 + 0.0015), 0, h - 0.004], 0.002));
    for (const k of [-0.3, 0, 0.3]) { g.add(cx(0.006, 0.004, h - 0.012, m, [k * sx, s * (sy / 2 + 0.002), h / 2 - 0.002])); g.add(cx(0.004, 0.006, h - 0.012, m, [s * (sx / 2 + 0.002), k * sy, h / 2 - 0.002])); }
  }
  if (o.txt) { const p = placaFrente(sx * 0.62, 0.024, etiqueta(o.txt, '#1b1d20', '#f4f4f1', 256, 56, 26)); p.position.set(0, -sy / 2 - 0.0046, h * 0.5); g.add(p); }
  return g;
}

// ---------------------------------------------------------------- Sistema de Visão (coluna, câmera e iluminação em anel)
function visao(o, ctx) {
  // a câmera fica alta e recuada: sobra espaço para o punho do robô descer até a peça
  const g = new THREE.Group(), [bx, by] = o.base, alvo = new THREE.Vector3(...o.alvo);
  const cp = new THREE.Vector3(o.alvo[0], o.alvo[1] - 0.15, o.alvo[2] + 0.36), hc = cp.z + 0.09, zb = cp.z + 0.073;
  g.add(cx(0.09, 0.09, 0.008, MAT.aco, [bx, by, 0.004], 0.001));
  for (const [dx, dy] of [[-0.033, -0.033], [0.033, 0.033], [-0.033, 0.033], [0.033, -0.033]]) g.add(parafuso(MAT.acoEscuro, [bx + dx, by + dy, 0.008], 0.003, 0.003));
  g.add(grupo([bx, by, 0.008 + hc / 2], cx(0.03, 0.03, hc, MAT.perfil, [0, 0, 0], 0.002), semSombra(cx(0.031, 0.007, hc * 0.96, MAT.acoEscuro)), semSombra(cx(0.007, 0.031, hc * 0.96, MAT.acoEscuro))));
  g.add(cil(0.016, 0.004, MAT.plasticoPreto, 'z', [bx, by, 0.01 + hc], 4));
  const Lb = Math.abs(cp.y - by) + 0.045; g.add(cx(0.03, Lb, 0.03, MAT.perfil, [bx, by + (cp.y - by) / 2 + 0.008, zb], 0.002));       // braço horizontal
  g.add(cx(0.036, 0.036, 0.004, MAT.aco, [bx, by + 0.017, zb - 0.017])); g.add(cx(0.02, 0.012, 0.062, MAT.aco, [cp.x, cp.y, cp.z + 0.036]));   // cantoneira e suporte da câmera
  const cam = new THREE.Group(); cam.position.copy(cp); cam.lookAt(alvo);                      // +Z local = eixo óptico
  cam.add(cx(0.046, 0.046, 0.062, pintura('#2a3540', 0.4), [0, 0, -0.031], 0.004));
  cam.add(cil(0.015, 0.03, MAT.anodPreto, 'z', [0, 0, 0.015], 24)); cam.add(cil(0.017, 0.006, MAT.anodPreto, 'z', [0, 0, 0.028], 24));
  cam.add(semSombra(cil(0.012, 0.002, MAT.lente, 'z', [0, 0, 0.0315], 24)));
  cam.add(cil(0.04, 0.012, MAT.anodPreto, 'z', [0, 0, 0.022], 32));                             // iluminador em anel
  const anel = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.006, 10, 36)); anel.position.z = 0.029; cam.add(lampada(ctx, o.id + '_anel', '#ffffff', anel));
  cam.add(cil(0.005, 0.014, MAT.aco, 'z', [0.012, 0.012, -0.068], 10));
  cam.add(semSombra(esfera(0.002, std({ color: 0x0b3014, emissive: 0x2cff7a, emissiveIntensity: 1.6 }), [-0.014, 0.0235, -0.05], 6)));
  g.add(cam);
  g.add(caboMesa([[cp.x + 0.012, cp.y - 0.02, cp.z + 0.06], [cp.x + 0.02, cp.y - 0.02, zb - 0.02], [bx + 0.02, by + 0.01, zb - 0.025], [bx + 0.0185, by, 0.2], [bx + 0.0185, by, 0.03], [bx + 0.025, by + 0.008, 0], [bx + 0.05, by + 0.03, 0], [bx + 0.075, by + 0.045, 0]], 0.003, MAT.cabo));
  for (const z of [0.08, 0.2]) g.add(cinta(bx - 0.015, bx + 0.0217, by - 0.015, by + 0.015, z));   // abraçadeiras prendendo o cabo no perfil
  const luz = new THREE.PointLight(0xffffff, 0, 0.9, 1.5); luz.position.copy(cp).lerp(alvo, 0.15); g.add(luz);
  const liga = ctx.leds[o.id + '_anel'];
  ctx.leds[o.id] = (v) => { liga(0.12 + v * 0.9); luz.intensity = v * 1.6; };
  ctx.leds[o.id](0);
  return g;
}

// ---------------------------------------------------------------- pallet de madeira (grupo que se desloca na troca)
export function desenharPallet(g, x, y, sx, sy, t) {
  for (const dy of [-sy / 2 + 0.015, 0, sy / 2 - 0.015]) { g.add(cx(sx, 0.03, 0.008, MAT.madeira, [x, y + dy, t - 0.03])); for (const dx of [-sx / 2 + 0.02, 0, sx / 2 - 0.02]) g.add(cx(0.04, 0.03, 0.012, MAT.madeira, [x + dx, y + dy, t - 0.02])); }
  for (const dx of [-sx / 2 + 0.02, 0, sx / 2 - 0.02]) g.add(cx(0.04, sy, 0.004, MAT.madeira, [x + dx, y, t - 0.012]));
  for (let k = 0; k < 5; k++) g.add(cx(sx / 5 - 0.008, sy, 0.01, MAT.madeira, [x - sx / 2 + (k + 0.5) * sx / 5, y, t - 0.005]));
}
function pallet(o, ctx) { desenharPallet(grp(ctx, o.g || 'pallet'), o.c[0], o.c[1], o.d[0], o.d[1], o.topo); return null; }

// ---------------------------------------------------------------- centro de usinagem
function cnc(o, ctx) {
  const g = new THREE.Group();
  const cz = pintura(RAL.cinzaMaquina, 0.4), az = pintura(RAL.azul, 0.4), X0 = -0.495, X1 = -0.92, Y = 0.225;
  g.add(cx(0.47, 0.5, 0.04, MAT.ferroFundido, [-0.705, 0, 0.02], 0.004));
  const mr = MAT.ranhuras.clone(); mr.map = rep(T.ranhuras, 1, 3); g.add(cx(0.36, 0.3, 0.012, mr, [-0.70, 0, 0.046]));
  g.add(cx(0.1, 0.24, 0.5, cz, [-0.865, 0, 0.29], 0.006));                                              // coluna
  for (const s of [-1, 1]) g.add(cx(0.012, 0.022, 0.42, MAT.aco, [-0.812, s * 0.07, 0.33]));
  for (const s of [-1, 1]) {
    g.add(cx(0.03, 0.03, 1.54, cz, [X0, s * Y, 0.81], 0.003)); g.add(cx(0.03, 0.03, 0.76, cz, [X1, s * Y, 0.42], 0.003));
    g.add(cx(0.455, 0.03, 0.03, cz, [-0.7075, s * Y, 0.795], 0.003));
    g.add(cx(0.395, 0.008, 0.17, cz, [-0.7075, s * Y, 0.125]));                                          // chapa inferior
    g.add(semAO(semSombra(cx(0.39, 0.005, 0.565, MAT.vidro, [-0.7075, s * Y, 0.495]))));                 // janela
    g.add(cx(0.395, 0.012, 0.012, MAT.borracha, [-0.7075, s * Y, 0.214])); g.add(cx(0.395, 0.012, 0.012, MAT.borracha, [-0.7075, s * Y, 0.776]));
    g.add(semSombra(cx(0.008, 0.014, 0.74, MAT.aco, [X0 - 0.012, s * 0.205, 1.19])));                     // guia da porta (acima do teto)
  }
  g.add(cx(0.008, 0.45, 0.76, cz, [X1, 0, 0.42])); g.add(cx(0.03, 0.48, 0.03, cz, [X0, 0, 1.565], 0.003));
  g.add(cx(0.46, 0.48, 0.016, cz, [-0.7075, 0, 0.818], 0.003));                                          // teto
  g.add(cx(0.012, 0.42, 0.05, az, [X0 + 0.021, 0, 0.82], 0.002));
  const nome = placaX(0.2, 0.034, etiqueta('VMC-200', '#ffffff', '#1f5f9e', 256, 44, 30)); nome.position.set(X0 + 0.0275, 0.09, 0.82); g.add(nome);
  // sinaleiro da máquina
  g.add(cil(0.006, 0.05, MAT.aluminio, 'z', [-0.56, -0.16, 0.85], 10));
  [['mVerde', '#1fb84a'], ['mAmarelo', '#f2b705'], ['mVermelho', '#e0332b']].forEach(([id, cor], k) => g.add(lampada(ctx, id, cor, cil(0.016, 0.026, null, 'z', [-0.56, -0.16, 0.888 + k * 0.028], 20))));
  g.add(cil(0.0165, 0.006, MAT.plasticoPreto, 'z', [-0.56, -0.16, 0.888 + 3 * 0.028 - 0.01], 20));
  // porta (sobe para abrir)
  const p = grp(ctx, 'porta');
  for (const s of [-1, 1]) p.add(cx(0.014, 0.022, 0.74, MAT.anodPreto, [X0, s * 0.189, 0.41]));
  p.add(cx(0.014, 0.4, 0.03, MAT.anodPreto, [X0, 0, 0.055])); p.add(cx(0.014, 0.4, 0.03, MAT.anodPreto, [X0, 0, 0.765]));
  p.add(semAO(semSombra(cx(0.005, 0.36, 0.68, MAT.vidro, [X0, 0, 0.41]))));
  p.add(cx(0.012, 0.012, 0.15, MAT.aco, [X0 + 0.03, 0.14, 0.3], 0.003)); for (const dz of [-0.06, 0.06]) p.add(cx(0.03, 0.008, 0.008, MAT.aco, [X0 + 0.016, 0.14, 0.3 + dz]));
  const av = placaX(0.045, 0.045, TX_PERIGO); av.position.set(X0 + 0.0035, -0.13, 0.13); av.userData.semAO = true; p.add(av);
  // painel de comando (lado esquerdo), com tela que mostra o estado real
  g.add(cx(0.03, 0.08, 0.03, cz, [-0.47, -0.262, 0.4])); g.add(cx(0.055, 0.15, 0.21, cz, [-0.455, -0.335, 0.38], 0.008));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const tl = placaX(0.11, 0.0825, tx, true); tl.position.set(-0.4252, -0.335, 0.425); tl.userData.semAO = true; g.add(tl);
  g.add(cx(0.003, 0.122, 0.094, MAT.plasticoPreto, [-0.4272, -0.335, 0.425]));
  [['#2e9b4b', -0.37], ['#c9302a', -0.335]].forEach(([cor, y]) => { g.add(cil(0.011, 0.004, MAT.aco, 'x', [-0.4265, y, 0.34], 14)); g.add(cil(0.0085, 0.008, plastico(cor), 'x', [-0.4235, y, 0.34], 14)); });
  g.add(cil(0.016, 0.004, pintura(RAL.amarelo, 0.3), 'x', [-0.4265, -0.295, 0.34], 16)); g.add(cil(0.012, 0.012, pintura(RAL.vermelho, 0.6), 'x', [-0.42, -0.295, 0.34], 16));
  // morsa pneumática
  g.add(cx(0.15, 0.11, 0.053, MAT.acoEscuro, [-0.66, 0, 0.0785], 0.003));
  for (const s of [-1, 1]) g.add(cx(0.15, 0.012, 0.006, MAT.aco, [-0.66, s * 0.047, 0.108]));
  for (const [id, s] of [['mordA', -1], ['mordB', 1]]) { const m = grp(ctx, id); m.add(cx(0.085, 0.014, 0.035, MAT.aco, [-0.66, s * 0.032, 0.1225], 0.001)); m.add(cx(0.08, 0.003, 0.026, MAT.acoEscuro, [-0.66, s * 0.0245, 0.124])); m.add(cx(0.04, 0.03, 0.02, MAT.acoEscuro, [-0.66, s * 0.054, 0.115], 0.002)); }
  g.add(cil(0.014, 0.05, MAT.aluminio, 'y', [-0.72, 0.0, 0.078], 16)); g.add(tubo([[-0.735, 0.02, 0.078], [-0.76, 0.05, 0.07], [-0.8, 0.1, 0.062], [-0.83, 0.116, 0.062], [-0.845, 0.121, 0.062]], 0.0025, std({ color: 0x2a6fd0, roughness: 0.5 }), 16)); g.add(cil(0.005, 0.012, MAT.latao, 'y', [-0.848, 0.124, 0.062], 12));   // engate rápido na coluna
  // cabeçote: avança sobre a morsa durante o ciclo
  const f = grp(ctx, 'fuso');
  f.add(cx(0.11, 0.13, 0.15, cz, [-0.82, 0, 0.45], 0.012)); f.add(cx(0.112, 0.06, 0.02, az, [-0.82, 0, 0.5]));
  f.add(cil(0.03, 0.04, MAT.aco, 'z', [-0.82, 0, 0.355], 28)); f.add(cil(0.034, 0.008, MAT.acoEscuro, 'z', [-0.82, 0, 0.372], 28));
  const ferr = new THREE.Group(); ferr.position.set(-0.82, 0, 0); ferr.userData.dinamico = true;
  ferr.add(cil(0.013, 0.03, MAT.acoEscuro, 'z', [0, 0, 0.321], 20, 0.021)); ferr.add(cil(0.013, 0.012, MAT.aco, 'z', [0, 0, 0.302], 6));
  ferr.add(cil(0.006, 0.026, MAT.cromado, 'z', [0, 0, 0.283], 5));
  f.add(ferr);
  f.add(tubo([[-0.785, 0.045, 0.38], [-0.775, 0.045, 0.34], [-0.79, 0.03, 0.305]], 0.003, std({ color: 0x2a6fd0, roughness: 0.4 }), 12));
  const luz = new THREE.PointLight(0xfff1dc, 0.35, 1.1, 1.4); luz.position.set(-0.68, 0, 0.72); g.add(luz);
  g.add(semSombra(cx(0.14, 0.03, 0.008, std({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 1.2 }), [-0.68, 0.19, 0.786])));
  // cavacos durante o corte
  const N = 90, pos = new Float32Array(N * 3), vel = [], vida = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cav = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd9c9a0, size: 0.004, sizeAttenuation: true })); cav.frustumCulled = false; cav.visible = false; g.add(cav);
  for (let i = 0; i < N; i++) vel.push([0, 0, 0]);
  const c2 = cv.getContext('2d'); let chave = '';
  ctx.anims.push((din, dt) => {
    const d = din.cnc || { st: 'parada', corte: false, prog: 0 };
    if (d.corte) ferr.rotation.z += dt * 55; else if (d.st === 'ciclo') ferr.rotation.z += dt * 20;
    luz.intensity = d.st === 'ciclo' ? 0.9 : 0.35;
    cav.visible = d.corte || vida.some(v => v > 0);
    if (cav.visible) {
      const fp = f.position;
      for (let i = 0; i < N; i++) {
        if (vida[i] <= 0) { if (!d.corte || Math.random() > dt * 30) { pos[i * 3 + 2] = -5; continue; } const a = Math.random() * 6.283, v = 0.25 + Math.random() * 0.45; pos[i * 3] = -0.82 + fp.x; pos[i * 3 + 1] = fp.y; pos[i * 3 + 2] = 0.272 + fp.z; vel[i] = [Math.cos(a) * v, Math.sin(a) * v, 0.15 + Math.random() * 0.35]; vida[i] = 0.25 + Math.random() * 0.3; }
        vida[i] -= dt; vel[i][2] -= 9.8 * dt;
        pos[i * 3] += vel[i][0] * dt; pos[i * 3 + 1] += vel[i][1] * dt; pos[i * 3 + 2] = Math.max(0.054, pos[i * 3 + 2] + vel[i][2] * dt);
      }
      geo.attributes.position.needsUpdate = true;
    }
    const k = d.st + Math.round((d.prog || 0) * 20);
    if (k !== chave) {
      chave = k;
      const cor = { parada: '#27a845', concluido: '#27a845', ciclo: '#f0b400', alarme: '#d8312b' }[d.st] || '#888';
      const txt = { parada: 'PRONTA', concluido: 'CICLO CONCLUÍDO', ciclo: 'USINANDO', alarme: 'ALARME' }[d.st] || '';
      c2.fillStyle = '#0d1620'; c2.fillRect(0, 0, 256, 192); c2.fillStyle = '#1f5f9e'; c2.fillRect(0, 0, 256, 34); c2.fillStyle = '#fff'; c2.font = 'bold 20px Arial'; c2.fillText('VMC-200', 10, 24);
      c2.fillStyle = cor; c2.fillRect(10, 46, 236, 44); c2.fillStyle = '#10151a'; c2.font = 'bold 22px Arial'; c2.fillText(txt, 20, 76);
      c2.fillStyle = '#9fb6c8'; c2.font = '16px Arial'; c2.fillText('O0001  T01  S8000  F600', 10, 116);
      c2.fillStyle = '#233242'; c2.fillRect(10, 134, 236, 20); c2.fillStyle = '#35c26b'; c2.fillRect(10, 134, 236 * (d.st === 'ciclo' ? d.prog : d.st === 'concluido' ? 1 : 0), 20);
      c2.fillStyle = '#9fb6c8'; c2.fillText(d.st === 'ciclo' ? `Progresso ${Math.round(d.prog * 100)}%` : 'Aguardando Iniciar_Ciclo', 10, 178);
      tx.needsUpdate = true;
    }
  });
  return g;
}

// ---------------------------------------------------------------- gabarito de colagem sobre guias lineares
function gabarito(o, ctx) {
  const g = new THREE.Group(), [x0] = o.c, mov = grp(ctx, o.g || 'gab');
  for (const s of [-1, 1]) { g.add(cx(0.74, 0.024, 0.006, MAT.aluminio, [-0.72, s * 0.085, 0.003])); g.add(cx(0.74, 0.012, 0.008, MAT.aco, [-0.72, s * 0.085, 0.01])); g.add(cx(0.016, 0.03, 0.02, MAT.borracha, [-1.085, s * 0.085, 0.016])); }
  g.add(cx(0.68, 0.036, 0.022, MAT.aluminio, [-0.72, 0, 0.011], 0.003)); g.add(cx(0.03, 0.044, 0.028, MAT.acoEscuro, [-1.07, 0, 0.014])); g.add(cx(0.03, 0.044, 0.028, MAT.acoEscuro, [-0.375, 0, 0.014]));
  g.add(caboMesa([[-0.375, 0.03, 0.02], [-0.36, 0.045, 0.006], [-0.335, 0.075, 0], [-0.31, 0.13, 0], [-0.3, 0.17, 0], [-0.3, 0.2, 0]], 0.0025, std({ color: 0x2a6fd0, roughness: 0.5 }), { abracadeiras: [3] }));
  for (const dx of [-0.085, 0.085]) for (const s of [-1, 1]) mov.add(cx(0.045, 0.032, 0.014, MAT.acoEscuro, [x0 + dx, s * 0.085, 0.019], 0.002));
  mov.add(cx(0.27, 0.215, 0.012, MAT.aluminio, [x0, 0, 0.032], 0.002));
  mov.add(cx(0.2, 0.14, 0.002, MAT.acoEscuro, [x0, 0, 0.039]));
  mov.add(cx(0.22, 0.16, 0.02, plastico('#e9ebec'), [x0, 0, 0.05], 0.004));                              // peça a colar (tampa)
  mov.add(semSombra(cx(0.19, 0.13, 0.0006, std({ color: 0xdfe2e4, roughness: 0.7 }), [x0, 0, 0.0603])));  // rebaixo onde vai a cola
  for (const [dx, dy] of [[-0.122, -0.092], [0.122, 0.092]]) mov.add(cil(0.006, 0.02, MAT.latao, 'z', [x0 + dx, dy, 0.048], 12));
  for (const s of [-1, 1]) {                                                                              // grampos de aperto rápido
    mov.add(cx(0.022, 0.04, 0.01, MAT.aco, [x0 + s * 0.123, 0, 0.043])); mov.add(cx(0.03, 0.014, 0.006, MAT.aco, [x0 + s * 0.112, 0, 0.0635]));
    mov.add(cil(0.004, 0.02, MAT.acoEscuro, 'z', [x0 + s * 0.126, 0, 0.056], 8)); mov.add(cil(0.006, 0.03, plastico(RAL.vermelho), 'x', [x0 + s * 0.143, 0, 0.07], 10));
  }
  return g;
}
// reservatório pressurizado + coluna da mangueira. A mangueira até a ferramenta é redesenhada a cada quadro.
function reservatorio(o, ctx) {
  const g = new THREE.Group(), [x, y] = o.p, inox = MAT.aco;
  g.add(cil(0.05, 0.01, MAT.acoEscuro, 'z', [x, y, 0.005], 28)); g.add(cil(0.045, 0.15, inox, 'z', [x, y, 0.085], 32));
  const tampa = esfera(0.045, inox, [x, y, 0.16], 28); tampa.scale.z = 0.4; g.add(tampa);
  g.add(cil(0.047, 0.008, MAT.acoEscuro, 'z', [x, y, 0.16], 32)); g.add(cil(0.008, 0.03, MAT.latao, 'z', [x, y, 0.19], 10));
  g.add(cil(0.017, 0.012, MAT.acoEscuro, 'y', [x + 0.02, y - 0.03, 0.2], 20));
  const dial = placaFrente(0.03, 0.03, tela(64, 64, (c) => { c.fillStyle = '#f4f4f1'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.strokeStyle = '#1b1d20'; c.lineWidth = 2; for (let k = 0; k < 9; k++) { const a = 2.4 + k * 0.56; c.beginPath(); c.moveTo(32 + 24 * Math.cos(a), 32 + 24 * Math.sin(a)); c.lineTo(32 + 29 * Math.cos(a), 32 + 29 * Math.sin(a)); c.stroke(); } c.strokeStyle = '#c9302a'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 32); c.lineTo(46, 18); c.stroke(); }, false));
  dial.position.set(x + 0.02, y - 0.0365, 0.2); g.add(dial);
  g.add(cx(0.09, 0.07, 0.05, pintura(RAL.cinzaClaro, 0.3), [x + 0.11, y, 0.025], 0.004));                // controlador de dosagem
  const vis = placaFrente(0.05, 0.02, etiqueta('2.4 bar', '#7ee79a', '#0d1620', 128, 52, 28), true); vis.position.set(x + 0.11, y - 0.0355, 0.03); g.add(vis);
  // coluna com braço para sustentar a mangueira
  const topo = [x - 0.04, y + 0.06, 0.78];
  g.add(cx(0.07, 0.07, 0.006, MAT.aco, [x - 0.04, y + 0.1, 0.003])); g.add(cx(0.025, 0.025, 0.78, MAT.perfil, [x - 0.04, y + 0.1, 0.39], 0.002));
  g.add(cx(0.02, 0.3, 0.02, MAT.perfil, [x - 0.04, y - 0.04, 0.775])); g.add(cil(0.012, 0.008, MAT.plasticoPreto, 'x', [x - 0.04, y - 0.18, 0.755], 14));
  const mm = std({ color: 0x23262a, roughness: 0.55 });
  g.add(tubo([[x, y, 0.2], [x - 0.01, y + 0.03, 0.4], [x - 0.03, y + 0.02, 0.7], [x - 0.04, y - 0.06, 0.77], [x - 0.04, y - 0.18, 0.765]], 0.004, mm, 30));
  const mang = new THREE.Mesh(new THREE.BufferGeometry(), mm); mang.castShadow = true; mang.frustumCulled = false; mang.userData.dinamico = true; g.add(mang);
  const p0 = new THREE.Vector3(x - 0.04, y - 0.18, 0.765), p1 = new THREE.Vector3(), pm = new THREE.Vector3(), porta = new THREE.Vector3();
  ctx.anims.push((din, dt, aux) => {
    if (!aux || !aux.flange) return;
    porta.set(0, 0.03, 0.05); p1.copy(porta).applyMatrix4(aux.flange);
    const d = p0.distanceTo(p1), folga = Math.max(0.04, (1.05 - d) * 0.45);
    pm.copy(p0).add(p1).multiplyScalar(0.5); pm.z -= folga;
    mang.geometry.dispose();
    mang.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, pm, p1), 24, 0.004, 6);
  });
  return g;
}

// ---------------------------------------------------------------- primitivas genéricas
function matDe(o) {
  if (o.m === 'vidro') return MAT.vidro;
  if (o.m === 'metal') return o.cor ? std({ color: new THREE.Color(o.cor), metalness: 0.85, roughness: 0.4 }) : MAT.aco;
  if (o.m === 'perfil') return MAT.perfil;
  return pintura(o.cor || '#888', 0.3);
}
const CONSTRUTORES = { est: esteira, alim: alimentador, sensor, batente, coletor, visao, pallet, cnc, gabarito, reservatorio };
// outros arquivos (linha.js) acrescentam equipamentos aqui
export function registrar(tipo, fn) { CONSTRUTORES[tipo] = fn; }

export function construirCena(lista, ctx) {
  for (const o of lista) {
    let m = null;
    if (CONSTRUTORES[o.t]) m = CONSTRUTORES[o.t](o, ctx);
    else if (o.t === 'cx') { m = cx(o.d[0], o.d[1], o.d[2], matDe(o), o.p, o.r || 0.0015); if (o.m === 'vidro') { m.castShadow = false; semAO(m); } }
    else if (o.t === 'cil') { m = grupo(o.p, cil(o.r, o.h, matDe(o), o.e)); }
    else if (o.t === 'led') { m = lampada(ctx, o.id, o.cor, esfera(o.r, null, o.p, 14)); }
    else if (o.t === 'rot') { m = rotulo(o.txt); m.position.set(...o.p); m.userData.rotulo = true; }
    else if (o.t === 'lin') { const pts = o.pts.map(p => new THREE.Vector3(...p)); if (o.fechado) pts.push(pts[0].clone()); m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: o.cor })); }
    if (!m) continue;
    if (o.rot && (o.t === 'cx' || o.t === 'cil')) m.rotation.set(...o.rot);
    (o.g && !CONSTRUTORES[o.t] ? grp(ctx, o.g) : ctx.raiz).add(m);
  }
}

// ---------------------------------------------------------------- peças
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const GEO_PECA = new RoundedBoxGeometry(1, 1, 1, 3, 0.05), GEO_CAIXA = new RoundedBoxGeometry(1, 1, 1, 2, 0.02), GEO_CX = new THREE.BoxGeometry(1, 1, 1);
const GEO_RESSALTO = new THREE.CylinderGeometry(0.014, 0.014, 0.002, 24), GEO_FURO = new THREE.CylinderGeometry(0.006, 0.006, 0.002, 16);
const MAT_BRUTA = std({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.62, bumpMap: T.escovado, bumpScale: 1.2 });
const MAT_USIN = std({ color: 0xdfe3e6, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.5 });
const MAT_BOLSO = std({ color: 0x8f969c, metalness: 0.9, roughness: 0.35 });
const MAT_TRINCA = std({ color: 0x0f1012, roughness: 0.9 });
const MAT_COLA = new THREE.MeshPhysicalMaterial({ color: 0x16181b, roughness: 0.22, clearcoat: 0.6 });
const MAT_REBAIXO = std({ color: 0xdfe2e4, roughness: 0.7 });
const TX_ETIQ_CAIXA = tela(128, 96, (g) => { g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#1b1d20'; for (let k = 0; k < 26; k++) g.fillRect(10 + k * 4.2, 12, k % 3 ? 2 : 3, 34); g.font = 'bold 15px Arial'; g.fillText('LOTE 2612', 12, 66); g.font = '12px Arial'; g.fillText('12 un · frágil', 12, 84); }, false);
const MAT_ETIQ_CAIXA = std({ map: TX_ETIQ_CAIXA, roughness: 0.6 });
const MAT_NG = std({ color: 0xd8312b, roughness: 0.5 });
// extra: [malha, {topo:[sx,sy,sz, fixo, ang, dx, dy]}]  — "fixo" = medidas em metros; senão, fração da peça
function extra(m, u, malha, topo, rel) { malha.userData.topo = topo; malha.userData.rel = rel; malha.castShadow = false; malha.receiveShadow = true; m.add(malha); u.extra.push(malha); return malha; }
function vestir(m, p) {
  // (re)constrói a aparência conforme o tipo: caixa de papelão, bloco bruto, peça usinada, tampa ou peça plástica
  while (m.children.length) m.remove(m.children[0]);
  const u = m.userData; u.tp = p.tp; u.cor = p.cor; u.marca = p.marca; u.extra = []; u.dx = null;
  let corpo;
  if (p.tp === 'caixa') {
    corpo = new THREE.Mesh(GEO_CAIXA, MAT.papelao);
    extra(m, u, new THREE.Mesh(GEO_CX, MAT.fita), null, 'fita');
    extra(m, u, new THREE.Mesh(GEO_CX, MAT_ETIQ_CAIXA), null, 'etiqueta');
  } else if (p.tp === 'bruta') corpo = new THREE.Mesh(GEO_CAIXA, MAT_BRUTA);
  else if (p.tp === 'usinada') {
    corpo = new THREE.Mesh(GEO_CAIXA, MAT_USIN);
    extra(m, u, new THREE.Mesh(GEO_CX, MAT_BOLSO), [0.62, 0.62, 0.0015]);
    const furo = new THREE.Mesh(GEO_FURO, MAT.anodPreto); furo.rotation.x = PI / 2; extra(m, u, furo, [1, 1, 0.002, true]);
  } else if (p.tp === 'tampa' || p.tp === 'tampaColada') {
    corpo = new THREE.Mesh(GEO_CAIXA, plastico(p.cor));
    extra(m, u, new THREE.Mesh(GEO_CX, MAT_REBAIXO), [0.19, 0.13, 0.0006, true]);
    if (p.tp === 'tampaColada') {
      for (const [w, h, dx, dy] of [[0.163, 0.003, 0, -0.05], [0.163, 0.003, 0, 0.05], [0.003, 0.1, -0.08, 0], [0.003, 0.1, 0.08, 0]]) extra(m, u, new THREE.Mesh(GEO_CX, MAT_COLA), [w, h, 0.0022, true, 0, dx, dy]);
      if (p.marca === 2) extra(m, u, new THREE.Mesh(GEO_CX, MAT_NG), [0.03, 0.03, 0.0012, true, 0, 0.03, 0]);
    }
  } else {
    corpo = new THREE.Mesh(GEO_PECA, plastico(p.cor));
    const res = new THREE.Mesh(GEO_RESSALTO, plastico(p.cor)); res.rotation.x = PI / 2; extra(m, u, res, [1, 1, 0.001, true]);
    if (p.marca) for (const [w, a, dx, dy] of [[0.034, 0.6, 0, 0], [0.02, -0.5, 0.007, 0.007], [0.012, 1.3, -0.008, 0.004]]) extra(m, u, new THREE.Mesh(GEO_CX, MAT_TRINCA), [w, 0.0035, 0.0012, true, a, dx, dy]);
  }
  corpo.castShadow = true; corpo.receiveShadow = true; m.add(corpo); u.corpo = corpo;
}
export function atualizarPeca(m, p) {
  const u = m.userData;
  if (u.tp !== p.tp || u.cor !== p.cor || u.marca !== p.marca) vestir(m, p);
  const d = p.d;
  if (u.dx === d[0] && u.dy === d[1] && u.dz === d[2]) return;
  u.dx = d[0]; u.dy = d[1]; u.dz = d[2];
  u.corpo.scale.set(d[0], d[1], d[2]);
  for (const e of u.extra) {
    const r = e.userData.rel, t = e.userData.topo;
    if (r === 'fita') { e.scale.set(d[0] * 1.004, d[1] * 0.3, d[2] * 1.004); continue; }
    if (r === 'etiqueta') { e.scale.set(d[0] * 0.5, 0.0006, d[2] * 0.42); e.position.set(d[0] * 0.12, -d[1] / 2 - 0.0002, -d[2] * 0.08); continue; }
    if (t[3]) { if (e.geometry === GEO_CX) e.scale.set(t[0], t[1], t[2]); e.position.set(t[5] || 0, t[6] || 0, d[2] / 2 + t[2] / 2); if (t[4]) e.rotation.z = t[4]; }
    else { e.scale.set(d[0] * t[0], d[1] * t[1], t[2]); e.position.z = d[2] / 2 + t[2] / 2 - 0.0008; }
  }
}
export function novaPeca(p) { const m = new THREE.Group(); m.matrixAutoUpdate = false; vestir(m, p); return m; }
