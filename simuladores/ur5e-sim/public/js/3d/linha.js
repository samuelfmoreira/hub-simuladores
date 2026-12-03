/*
 * Equipamentos da "mini linha" de cada processo: máquinas vizinhas (anterior e seguinte),
 * estação de transferência, magazine de pallets, mesa de esferas, trilhos de roletes e
 * suporte da caixa coletora. São registrados em equip.js e desenhados a partir da lista
 * enviada pelo servidor (src/processos/*.js).
 */
import { THREE, PI, cx, cil, esfera, tubo, parafuso, grupo, semAO, semSombra, tela, placa } from './base.js';
import { MAT, T, rep, pintura, plastico, luminoso, RAL } from './materiais.js';
import { registrar, lampada, placaX, placaFrente, etiqueta, TX_PERIGO, sapata, desenharPallet, MESA, Z0 } from './equip.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const escuro = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.breu); m.userData.semAO = true; return m; };

// torre de sinalização fixa (verde aceso = máquina em automático)
function torreFixa(pos, acesa = 0) {
  const g = grupo(pos);
  g.add(cil(0.02, 0.012, MAT.plasticoPreto, 'z', [0, 0, 0.006], 18)); g.add(cil(0.006, 0.09, MAT.aluminio, 'z', [0, 0, 0.055], 10));
  ['#1fb84a', '#f2b705', '#e0332b'].forEach((c, k) => { const m = luminoso(c); m.userData.liga(k === acesa ? 1 : 0); g.add(semSombra(cil(0.021, 0.036, m, 'z', [0, 0, 0.12 + k * 0.04], 20))); g.add(cil(0.022, 0.004, MAT.plasticoPreto, 'z', [0, 0, 0.1 + k * 0.04], 20)); });
  g.add(cil(0.022, 0.012, MAT.plasticoPreto, 'z', [0, 0, 0.226], 20, 0.014));
  return g;
}
// tela de uma IHM de máquina (desenho fixo)
function telaMaquina(nome, modelo, cor) {
  return tela(384, 256, (c, w, h) => {
    c.fillStyle = '#0f1820'; c.fillRect(0, 0, w, h); c.fillStyle = cor; c.fillRect(0, 0, w, 44);
    c.fillStyle = '#fff'; c.font = 'bold 24px Arial'; c.fillText(nome, 12, 30); c.font = '16px Arial'; c.textAlign = 'right'; c.fillText(modelo, w - 12, 29); c.textAlign = 'left';
    c.fillStyle = '#27a845'; c.beginPath(); c.roundRect(12, 58, 190, 40, 6); c.fill(); c.fillStyle = '#0d1410'; c.font = 'bold 20px Arial'; c.fillText('AUTOMÁTICO', 24, 85);
    c.fillStyle = '#1b2a36'; c.beginPath(); c.roundRect(214, 58, 158, 40, 6); c.fill(); c.fillStyle = '#9fd0ff'; c.font = 'bold 18px Arial'; c.fillText('EM PRODUÇÃO', 224, 84);
    c.fillStyle = '#9fb6c8'; c.font = '15px Arial'; ['Ciclo', 'Temp.', 'Pressão', 'OEE'].forEach((t, k) => { const y = 128 + k * 30; c.fillStyle = '#9fb6c8'; c.fillText(t, 14, y); c.fillStyle = '#233242'; c.fillRect(92, y - 13, 270, 14); c.fillStyle = k === 3 ? '#35c26b' : '#3d8fd6'; c.fillRect(92, y - 13, 270 * [0.62, 0.48, 0.71, 0.86][k], 14); });
  }, false);
}

// ---------------------------------------------------------------- máquina da linha (anterior / seguinte)
// Frente (lado das bocas) em +X local; "rz" gira a máquina inteira. bocas: [{y, z (correia), larg, alt}]
function maquina(o) {
  const [sx, sy] = o.d, H = o.h || 1.95, fx = sx / 2, fy = sy / 2, tun = o.tunel || 0.2;
  const g = grupo([o.c[0], o.c[1], 0]); g.rotation.z = o.rz || 0;
  const cinza = pintura(RAL.cinzaClaro, 0.3), cor = pintura(o.cor || RAL.azul, 0.4), zS = Z0 + 0.1, zA = -0.07, zB = 0.31, zT = Z0 + H - 0.06, hg = zT - zB;
  // base e armário inferior
  g.add(cx(sx - 0.08, sy - 0.08, 0.1, MAT.acoEscuro, [0, 0, Z0 + 0.05]));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(sapata(a * (fx - 0.05), b * (fy - 0.05), Z0, 0.03, 0.05));
  g.add(cx(sx, sy, zA - zS, cinza, [0, 0, (zA + zS) / 2], 0.008));
  const hd = zA - zS - 0.07, porta = pintura('#e7e9ea', 0.3);
  for (const s of [-1, 1]) {
    g.add(cx(0.008, fy - 0.035, hd, porta, [fx + 0.003, s * fy / 2, (zA + zS) / 2], 0.004));                   // portas do armário
    g.add(cx(0.014, 0.018, 0.12, MAT.acoEscuro, [fx + 0.012, s * 0.04, (zA + zS) / 2 + 0.1], 0.003));          // puxadores
    g.add(semSombra(cx(sx * 0.42, 0.004, 0.2, std({ map: rep(T.ventilacao, 6, 4), roughness: 0.6 }), [-sx * 0.12, s * (fy + 0.001), zS + 0.22])));   // venezianas
  }
  const av = placaX(0.07, 0.07, TX_PERIGO); av.position.set(fx + 0.0075, fy * 0.72, (zA + zS) / 2 + 0.12); g.add(av);
  // faixa de processo (onde entram as esteiras), na cor da máquina
  g.add(cx(sx + 0.004, sy + 0.004, zB - zA, cor, [0, 0, (zA + zB) / 2], 0.006));
  // proteção superior: colunas, janelas fumê e o mecanismo por dentro
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cx(0.05, 0.05, hg, cinza, [a * (fx - 0.025), b * (fy - 0.025), zB + hg / 2], 0.004));
  g.add(semAO(semSombra(cx(0.006, sy - 0.1, hg - 0.15, MAT.fume, [fx - 0.012, 0, zB + (hg - 0.15) / 2]))));
  for (const b of [-1, 1]) g.add(semAO(semSombra(cx(sx - 0.1, 0.006, hg, MAT.fume, [0, b * (fy - 0.012), zB + hg / 2]))));
  g.add(cx(0.012, sy - 0.1, hg, cinza, [-fx + 0.012, 0, zB + hg / 2]));                                        // fundo fechado
  g.add(cx(sx - 0.1, sy - 0.1, 0.004, MAT.interior, [0, 0, zB + 0.002]));
  g.add(cx(0.07, sy - 0.14, 0.07, MAT.aluminio, [0.04, 0, zB + hg * 0.74], 0.004));                             // pórtico interno
  g.add(cx(0.11, 0.13, 0.15, pintura(RAL.cinzaMaquina, 0.4), [0.04, sy * 0.13, zB + hg * 0.62], 0.008));
  g.add(cil(0.016, hg * 0.34, MAT.cromado, 'z', [0.04, sy * 0.13, zB + hg * 0.38], 14)); g.add(cx(0.09, 0.09, 0.03, MAT.acoEscuro, [0.04, sy * 0.13, zB + hg * 0.2], 0.004));
  g.add(cx(0.3, 0.2, 0.12, MAT.acoEscuro, [-0.1, -sy * 0.18, zB + 0.064], 0.006));
  g.add(semSombra(cx(sx - 0.24, 0.03, 0.008, MAT.ledBranco, [0, fy - 0.07, zT - 0.012])));                      // iluminação interna
  // testeira com o nome da máquina
  g.add(cx(0.014, sy - 0.1, 0.15, cor, [fx - 0.008, 0, zT - 0.075], 0.003));
  const nome = placaX(Math.min(sy - 0.16, 0.7), 0.1, tela(768, 110, (c, w, h) => { c.fillStyle = o.cor || RAL.azul; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = 'bold 58px Arial'; c.fillText(o.nome || 'MÁQUINA', 16, h / 2 + 3); c.font = '30px Arial'; c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(o.modelo || '', w - 16, h / 2 + 4); }, false));
  nome.position.set(fx + 0.0005, 0, zT - 0.075); g.add(nome);
  // teto, torre de sinalização e descida de cabos
  g.add(cx(sx + 0.024, sy + 0.024, 0.06, cinza, [0, 0, zT + 0.03], 0.01));
  g.add(torreFixa([fx - 0.12, -fy + 0.12, zT + 0.06]));
  g.add(cx(0.07, 0.05, Z0 + 3.42 - zT - 0.06, MAT.aluminio, [-fx + 0.14, fy - 0.14, (Z0 + 3.42 + zT + 0.06) / 2]));
  g.add(cx(0.1, 0.08, 0.02, MAT.acoEscuro, [-fx + 0.14, fy - 0.14, zT + 0.07]));
  // IHM do operador da máquina (altura dos olhos)
  const yh = -fy + 0.2, zh = 0.6;
  g.add(cx(0.07, 0.3, 0.34, pintura('#dfe2e4', 0.3), [fx + 0.036, yh, zh], 0.012));
  g.add(cx(0.004, 0.23, 0.155, MAT.plasticoPreto, [fx + 0.0725, yh, zh + 0.065], 0.002));
  const tl = placaX(0.215, 0.143, telaMaquina(o.nome || 'MÁQUINA', o.modelo || '', o.cor || RAL.azul), true); tl.position.set(fx + 0.0752, yh, zh + 0.065); tl.userData.semAO = true; g.add(tl);
  [['#2e9b4b', -0.08], ['#c9302a', -0.03], ['#2a6fd0', 0.02]].forEach(([c, dy]) => { g.add(cil(0.015, 0.005, MAT.aco, 'x', [fx + 0.0735, yh + dy, zh - 0.085], 14)); g.add(cil(0.011, 0.01, plastico(c), 'x', [fx + 0.078, yh + dy, zh - 0.085], 14)); });
  g.add(cil(0.022, 0.005, pintura(RAL.amarelo, 0.3), 'x', [fx + 0.0735, yh + 0.09, zh - 0.085], 18)); g.add(cil(0.017, 0.018, pintura(RAL.vermelho, 0.6), 'x', [fx + 0.083, yh + 0.09, zh - 0.085], 18));
  // bocas: túnel de chapa com cortina curta de PVC; por dentro, escuro
  for (const b of o.bocas || []) {
    const yb = o.rz ? b.y : b.y - o.c[1], wi = b.larg / 2 + 0.022, z0 = b.z - 0.07, z1 = b.z + b.alt + 0.03, e = 0.003;
    const fundo = escuro(2 * wi, z1 - z0); fundo.rotation.set(PI / 2, PI / 2, 0); fundo.position.set(fx + 0.0045, yb, (z0 + z1) / 2); g.add(fundo);
    g.add(cx(tun, 2 * wi + 2 * e, e, cinza, [fx + tun / 2, yb, z1 + e / 2]));
    for (const s of [-1, 1]) g.add(cx(tun, e, z1 - z0, cinza, [fx + tun / 2, yb + s * (wi + e / 2), (z0 + z1) / 2]));
    g.add(semSombra(cx(0.004, 2 * wi + 2 * e, 0.016, std({ map: rep(T.listras, Math.max(2, Math.round(wi * 24)), 1), roughness: 0.6 }), [fx + tun + 0.001, yb, z1 - 0.005])));
    const hs = Math.max(0.02, (z1 - b.z - b.alt * 0.6) - 0.012), nt = Math.max(3, Math.round(2 * wi / 0.03)), lt = 2 * wi / nt;
    for (let k = 0; k < nt; k++) g.add(semAO(semSombra(cx(0.0015, lt - 0.003, hs, MAT.pvc, [fx + tun - 0.012, yb - wi + (k + 0.5) * lt, z1 - 0.012 - hs / 2]))));
  }
  return g;
}

// ---------------------------------------------------------------- mesa de esferas (posição de paletização)
function mesaEsferas(o) {
  const [x, y] = o.c, [sx, sy] = o.d, zb = o.topo - 0.034, g = new THREE.Group();
  g.add(cx(sx, sy, 0.002, MAT.anodPreto, [x, y, 0.001]));
  const nx = Math.floor((sx - 0.03) / 0.04) + 1, ny = Math.floor((sy - 0.03) / 0.04) + 1, n = nx * ny, m = new THREE.Matrix4();
  const esf = new THREE.InstancedMesh(new THREE.SphereGeometry(zb - 0.002, 14, 10), MAT.cromado, n), aro = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0016, 16).rotateX(PI / 2), MAT.aco, n);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const px = x + (i - (nx - 1) / 2) * 0.04, py = y + (j - (ny - 1) / 2) * 0.04, k = i * ny + j;
    m.makeTranslation(px, py, 0.002); esf.setMatrixAt(k, m); m.makeTranslation(px, py, 0.0028); aro.setMatrixAt(k, m);
  }
  esf.receiveShadow = aro.receiveShadow = true; g.add(esf, aro);
  // batentes de posição (o pallet chega pela esquerda e sai para trás)
  const [px, py] = o.pallet || [0.32, 0.21];
  g.add(cx(0.006, 0.07, 0.016, MAT.aco, [x + px / 2 + 0.0045, y, 0.008], 0.001)); g.add(cx(0.016, 0.07, 0.004, MAT.acoEscuro, [x + px / 2 + 0.012, y, 0.002]));
  for (const dx of [-0.09, 0.09]) { g.add(cx(0.05, 0.006, 0.016, MAT.aco, [x + dx, y - py / 2 - 0.0045, 0.008], 0.001)); g.add(cx(0.05, 0.016, 0.004, MAT.acoEscuro, [x + dx, y - py / 2 - 0.012, 0.002])); }
  return g;
}

// ---------------------------------------------------------------- trilhos de roletes para o pallet
function trilhoPallet(o) {
  const [cxp, cyp] = o.c, zb = o.topo - 0.034, ex = o.eixo === 'x', L = o.ate - o.de, meio = (o.de + o.ate) / 2, g = new THREE.Group();
  const afast = ex ? o.d[1] / 2 - 0.03 : o.d[0] / 2 - 0.05, guia = (ex ? o.d[1] : o.d[0]) / 2 + 0.006;
  const pos = (u, v, z) => (ex ? [u, cyp + v, z] : [cxp + v, u, z]), dim = (l, w, h) => (ex ? [l, w, h] : [w, l, h]);
  // fora da mesa os trilhos ficam sobre uma extensão do tampo, com pés até o piso
  const fora = ex ? [Math.min(o.de, MESA.x0), Math.min(o.ate, MESA.x0)] : [Math.max(o.de, MESA.y1), Math.max(o.ate, MESA.y1)];
  if (fora[1] - fora[0] > 0.02 && !o.semBase) {
    const lf = fora[1] - fora[0], mf = (fora[0] + fora[1]) / 2, w = 2 * guia + 0.05;
    g.add(cx(...dim(lf, w, 0.012), MAT.aluminio, pos(mf, 0, -0.006)));
    for (const s of [-1, 1]) {
      const u = fora[0] + Math.min(0.1, lf / 2);
      g.add(cx(0.03, 0.03, -Z0 - 0.062, MAT.perfil, pos(u, s * (w / 2 - 0.02), (Z0 + 0.05 - 0.012) / 2), 0.002)); const p = pos(u, s * (w / 2 - 0.02), 0); g.add(sapata(p[0], p[1], Z0, 0.024, 0.036));
    }
    g.add(cx(...dim(0.03, w - 0.07, 0.03), MAT.perfil, pos(fora[0] + Math.min(0.1, lf / 2), 0, -0.3)));
  }
  const nr = Math.max(2, Math.floor(L / 0.025)), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ex ? 0 : PI / 2), um = new THREE.Vector3(1, 1, 1);
  const rol = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.003, 0.014, 10), MAT.aco, nr * 2);
  let k = 0;
  for (const s of [-1, 1]) {
    g.add(cx(...dim(L, 0.022, 0.0028), MAT.acoEscuro, pos(meio, s * afast, 0.0014)));                          // canal
    for (const t of [-1, 1]) g.add(cx(...dim(L, 0.002, 0.005), MAT.aco, pos(meio, s * afast + t * 0.009, 0.0025)));
    g.add(cx(...dim(L, 0.004, 0.015), MAT.aco, pos(meio, s * guia + s * 0.002, 0.0075)));                      // guia lateral
    for (let i = 0; i < nr; i++) { const p = pos(o.de + (i + 0.5) * L / nr, s * afast, zb - 0.003); m.compose(new THREE.Vector3(p[0], p[1], p[2]), q, um); rol.setMatrixAt(k++, m); }
  }
  rol.receiveShadow = true; g.add(rol);
  return g;
}

// ---------------------------------------------------------------- magazine de pallets (entrega um pallet vazio por vez)
function magazinePallets(o) {
  const [x, y] = o.c, [sx, sy] = o.d, g = new THREE.Group();
  const x0 = x - sx / 2 - 0.09, x1 = MESA.x0 - 0.006, yh = sy / 2 + 0.055, xc = (x0 + x1) / 2, lx = x1 - x0, alt = 0.47, cinza = pintura(RAL.cinzaClaro, 0.3), am = pintura(RAL.amarelo, 0.35);
  g.add(cx(lx - 0.05, 2 * yh - 0.05, 0.08, MAT.acoEscuro, [xc, y, Z0 + 0.04]));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(sapata(xc + a * (lx / 2 - 0.04), y + b * (yh - 0.04), Z0, 0.024, 0.04));
  g.add(cx(lx, 2 * yh, -Z0 - 0.08 - 0.014, cinza, [xc, y, (Z0 + 0.08 - 0.014) / 2], 0.006));                    // armário
  g.add(cx(0.008, 2 * yh - 0.06, 0.5, pintura('#e7e9ea', 0.3), [x0 - 0.003, y, -0.4], 0.004)); g.add(cx(0.014, 0.018, 0.1, MAT.acoEscuro, [x0 - 0.012, y + 0.08, -0.36], 0.003));
  g.add(cx(lx, 2 * yh, 0.014, MAT.aluminio, [xc, y, -0.007]));                                                  // mesa do magazine (nível do tampo)
  for (const a of [x0 + 0.015, x1 - 0.015]) for (const b of [-1, 1]) g.add(cx(0.03, 0.03, alt, am, [a, y + b * (yh - 0.015), alt / 2], 0.003));
  g.add(cx(lx, 2 * yh, 0.02, am, [xc, y, alt + 0.01], 0.004));
  for (const b of [-1, 1]) g.add(semAO(semSombra(cx(lx - 0.06, 0.004, alt - 0.01, MAT.policarbonato, [xc, y + b * (yh - 0.004), alt / 2]))));
  g.add(semAO(semSombra(cx(0.004, 2 * yh - 0.06, alt - 0.01, MAT.policarbonato, [x0 + 0.004, y, alt / 2]))));
  g.add(semAO(semSombra(cx(0.004, 2 * yh - 0.06, alt - 0.08, MAT.policarbonato, [x1 - 0.004, y, 0.075 + (alt - 0.08) / 2]))));   // frente: aberta embaixo (saída do pallet)
  g.add(cx(0.006, 2 * yh - 0.06, 0.012, am, [x1 - 0.004, y, 0.071]));
  // pilha de pallets apoiada nas travas; o de baixo é o próximo a sair
  for (const b of [-1, 1]) for (const a of [-0.1, 0.1]) g.add(cx(0.03, 0.022, 0.006, MAT.aco, [x + a, y + b * (sy / 2 + 0.004), 0.082]));
  for (let k = 0; k < 6; k++) desenharPallet(g, x, y, sx, sy, 0.125 + k * 0.042);
  const pl = placaFrente(0.2, 0.04, etiqueta('MAGAZINE DE PALLETS', '#1b1d20', '#f2b600', 384, 76, 30)); pl.position.set(xc, y - yh - 0.0005, alt - 0.05); g.add(pl);
  g.add(torreFixa([x0 + 0.05, y + yh - 0.05, alt + 0.02]));
  return g;
}

// ---------------------------------------------------------------- estação de transferência (processo de cola)
// Capa de chapa sobre a ponta da mesa: dentro dela um manipulador pneumático troca a tampa do gabarito.
function estacaoTroca(o) {
  const [x0, x1] = o.x, [y0, y1] = o.y, h = o.h, g = new THREE.Group(), cinza = pintura(RAL.cinzaClaro, 0.3), am = pintura(RAL.amarelo, 0.35), e = 0.004;
  const xc = (x0 + x1) / 2, yc = (y0 + y1) / 2, lx = x1 - x0, ly = y1 - y0, zg = 0.135, ym = 0.14;
  // estrutura em perfil (por dentro das chapas) e fechamento em chapa pintada
  for (const a of [x0 + e + 0.011, x1 - e - 0.011]) for (const b of [y0 + e + 0.011, y1 - e - 0.011]) g.add(cx(0.02, 0.02, h - 0.002, MAT.perfil, [a, b, (h - 0.002) / 2], 0.002));
  g.add(cx(lx + 0.006, ly + 0.006, e, cinza, [xc, yc, h + e / 2], 0.002));                                      // tampa
  g.add(cx(lx * 0.5, ly * 0.34, 0.003, am, [xc, yc, h + e + 0.0015], 0.002)); for (const dy of [-0.08, 0.08]) g.add(cx(0.016, 0.06, 0.012, MAT.acoEscuro, [xc, yc + dy, h + e + 0.009], 0.003));   // tampa de inspeção
  const av = placa(0.05, 0.05, TX_PERIGO); av.position.set(xc, yc + ly * 0.3, h + e + 0.0005); g.add(av);
  for (const b of [y0, y1]) {                                                                                     // laterais com visor
    const yy = b + (b === y0 ? e / 2 : -e / 2), s = b === y0 ? -1 : 1;
    g.add(cx(lx, e, h, cinza, [xc, yy, h / 2]));
    g.add(semAO(semSombra(cx(lx * 0.5, 0.002, h * 0.34, MAT.fume, [xc, b + s * 0.0012, h * 0.6])))); g.add(cx(lx * 0.5 + 0.02, 0.003, h * 0.34 + 0.02, MAT.borracha, [xc, b + s * 0.0002, h * 0.6]));
  }
  // frente (+X): boca do gabarito
  const lf = ly / 2 - ym - e;
  for (const s of [-1, 1]) g.add(cx(e, lf, h, cinza, [x1 - e / 2, yc + s * (ym + lf / 2), h / 2]));
  g.add(cx(e, 2 * ym, h - zg, cinza, [x1 - e / 2, yc, zg + (h - zg) / 2]));
  g.add(semSombra(cx(0.003, 2 * ym, 0.014, std({ map: rep(T.listras, 7, 1), roughness: 0.6 }), [x1 + 0.0015, yc, zg + 0.007])));
  const f1 = escuro(2 * ym, zg); f1.rotation.set(PI / 2, PI / 2, 0); f1.position.set(x1 - 0.06, yc, zg / 2); g.add(f1);
  const nome = placaX(0.2, 0.04, etiqueta('ET-01  TRANSFERÊNCIA', '#ffffff', '#1f5f9e', 420, 84, 32)); nome.position.set(x1 + 0.0005, yc, h - 0.045); g.add(nome);
  for (const s of [-1, 1]) { g.add(semSombra(cx(0.002, lf * 0.6, 0.06, std({ map: rep(T.ventilacao, 5, 2), roughness: 0.6 }), [x1 + 0.001, yc + s * (ym + lf / 2), h * 0.42]))); }
  // fundo (-X): bocas das duas esteiras
  const bocas = (o.esteiras || []).map(b => ({ y: b.y, w: b.larg / 2 + 0.026, z1: b.z + 0.075 })).sort((a, b) => a.y - b.y);
  let yy = y0 + e;
  for (const b of bocas) {
    if (b.y - b.w > yy) g.add(cx(e, b.y - b.w - yy, h, cinza, [x0 + e / 2, (yy + b.y - b.w) / 2, h / 2]));
    g.add(cx(e, 2 * b.w, h - b.z1, cinza, [x0 + e / 2, b.y, b.z1 + (h - b.z1) / 2]));
    const f = escuro(2 * b.w, b.z1); f.rotation.set(PI / 2, -PI / 2, 0); f.position.set(x0 + 0.05, b.y, b.z1 / 2); g.add(f);
    const nt = Math.round(2 * b.w / 0.03), lt = 2 * b.w / nt;
    for (let k = 0; k < nt; k++) g.add(semAO(semSombra(cx(0.0015, lt - 0.003, 0.022, MAT.pvc, [x0 - 0.001, b.y - b.w + (k + 0.5) * lt, b.z1 - 0.011]))));
    yy = b.y + b.w;
  }
  if (y1 - e > yy) g.add(cx(e, y1 - e - yy, h, cinza, [x0 + e / 2, (yy + y1 - e) / 2, h / 2]));
  // ilha de válvulas e sinaleiro sobre a tampa
  g.add(cx(0.1, 0.05, 0.035, MAT.anodPreto, [xc, y1 - 0.06, h + e + 0.0175], 0.003));
  for (let k = 0; k < 5; k++) { g.add(cx(0.014, 0.04, 0.018, MAT.aluminio, [xc - 0.036 + k * 0.018, y1 - 0.06, h + e + 0.044], 0.002)); g.add(semSombra(esfera(0.002, std({ color: 0x402000, emissive: 0xff9a00, emissiveIntensity: k % 2 ? 1.5 : 0 }), [xc - 0.036 + k * 0.018, y1 - 0.075, h + e + 0.054], 6))); }
  g.add(tubo([[xc + 0.05, y1 - 0.06, h + 0.02], [xc + 0.08, y1 - 0.05, h + 0.012], [xc + 0.1, y1 - 0.02, h + 0.008], [xc + 0.1, y1 + 0.006, h - 0.03], [xc + 0.1, y1 + 0.008, 0.006]], 0.003, std({ color: 0x2a6fd0, roughness: 0.5 }), 20));
  g.add(torreFixa([x0 + 0.04, y0 + 0.04, h + e]));
  return g;
}

// ---------------------------------------------------------------- suporte da caixa coletora (pendurado na lateral da bancada)
function suporteCaixa(o) {
  const [x, y] = o.c, [sx, sy] = o.d, z = o.z, g = new THREE.Group(), xa = x - sx / 2 - 0.012, L = MESA.x0 - xa;
  for (const s of [-1, 1]) {
    const yy = y + s * (sy / 2 - 0.035);
    g.add(cx(0.006, 0.035, -z + 0.03, MAT.aco, [MESA.x0 - 0.003, yy, (z - 0.006 - 0.02) / 2 + 0.012]));         // montante preso ao quadro
    g.add(cx(L, 0.035, 0.006, MAT.aco, [MESA.x0 - L / 2, yy, z - 0.003]));                                      // braço
    g.add(cx(0.006, 0.035, 0.022, MAT.aco, [xa + 0.003, yy, z + 0.008]));                                       // aba na ponta
    for (const dz of [-0.015, -0.045]) g.add(cil(0.005, 0.004, MAT.acoEscuro, 'x', [MESA.x0 - 0.008, yy, dz], 8));
  }
  g.add(cx(0.02, sy - 0.07, 0.006, MAT.aco, [xa + L * 0.5, y, z - 0.003]));
  return g;
}

registrar('maq', maquina); registrar('mesaEsferas', mesaEsferas); registrar('trilhoPallet', trilhoPallet);
registrar('magazinePallets', magazinePallets); registrar('estacaoTroca', estacaoTroca); registrar('suporteCaixa', suporteCaixa);
