// A fábrica em volta da válvula: galpão, skid da estação de controle, tanque, manifold com bypass, painel do CLP e utilidades.
// Escala: 1 unidade = 1 mm. Nada aqui muda a física: são as peças do processo e o ambiente.
// Cores de tubulação conforme o costume da NBR 6493: verde = água, azul = ar comprimido.
import * as THREE from 'three';
import { M, em, torno, cil, cilX, cilZ, caixa, grupo, tubo, textura, placa, sombra, I, emMm } from './pecas.js';

const P2 = Math.PI / 2;
const mat = (cor, rough, metal, o) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: rough, metalness: metal }, o));
let semente = 7; const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;      // sorteio fixo: a cena é sempre igual

// ---------- materiais da fábrica ----------
function texConcreto() {
  return textura(1024, 1024, (c, w, h) => {
    c.fillStyle = '#8d9193'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const r = 20 + rnd() * 130, x = rnd() * w, y = rnd() * h, g = c.createRadialGradient(x, y, 0, x, y, r), k = rnd() > 0.5 ? '255,255,255' : '30,34,38'; g.addColorStop(0, `rgba(${k},.05)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? '230,232,233' : '50,54,58'},${0.05 + rnd() * 0.1})`; c.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
    c.strokeStyle = 'rgba(40,44,48,.55)'; c.lineWidth = 3; c.strokeRect(0, 0, w, h);               // junta de dilatação
  });
}
function texXadrez() {
  return textura(256, 256, (c) => {
    c.fillStyle = '#6d747b'; c.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.save(); c.translate(i * 32 + 16, j * 32 + 16); c.rotate((i + j) % 2 ? 0.785 : -0.785); c.fillStyle = '#4c5258'; c.fillRect(-11, -2, 23, 6); c.fillStyle = '#a4abb1'; c.fillRect(-11, -3, 22, 4); c.restore(); }
  });
}
function texTelha(cor1, cor2, cor3) {
  return textura(128, 32, (c) => { for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, cor1); g.addColorStop(0.3, cor1); g.addColorStop(0.42, cor2); g.addColorStop(0.62, cor2); g.addColorStop(0.75, cor3); g.addColorStop(1, cor1); c.fillStyle = g; c.fillRect(i * 32, 0, 32, 32); } });
}
const repete = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };

// ---------- junta malhas paradas de mesmo material numa só: poucas chamadas de desenho, roda em PC de escola e no celular ----------
export function fundir(raiz) {
  raiz.updateWorldMatrix(true, true); const inv = raiz.matrixWorld.clone().invert(), lotes = new Map(), tirar = [];
  raiz.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.vivo) return;
    for (let p = o.parent; p && p !== raiz; p = p.parent) if (p.userData.vivo) return;
    const k = o.material.uuid + (o.castShadow ? 's' : 'n'); if (!lotes.has(k)) lotes.set(k, { mat: o.material, cs: o.castShadow, rs: o.receiveShadow, ms: [] });
    lotes.get(k).ms.push(o); tirar.push(o);
  });
  const novas = [];
  for (const l of lotes.values()) {
    const gs = l.ms.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return g; });
    const n = gs.reduce((s, g) => s + g.attributes.position.count, 0), geo = new THREE.BufferGeometry();
    for (const [a, t] of [['position', 3], ['normal', 3], ['uv', 2]]) { const v = new Float32Array(n * t); let i = 0; for (const g of gs) { v.set(g.attributes[a].array, i); i += g.attributes[a].array.length; } geo.setAttribute(a, new THREE.BufferAttribute(v, t)); }
    const m = new THREE.Mesh(geo, l.mat); m.castShadow = l.cs; m.receiveShadow = l.rs; novas.push(m); gs.forEach((g) => g.dispose());
  }
  tirar.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); }); raiz.add(...novas); return raiz;
}

const perfilI = (comp, h, b, m) => {                                                             // viga I, comprida em Y
  const e = h * 0.07, a = b * 0.06;
  return grupo(em(caixa(b, comp, e, m), 0, 0, h / 2 - e / 2), em(caixa(b, comp, e, m), 0, 0, -h / 2 + e / 2), caixa(a, comp, h - 2 * e, m));
};
const letreiro = (w, h, fundo, cor, linhas) => {
  const k = 4 * Math.min(1, 300 / Math.max(w, h)), t = textura(Math.round(w * k), Math.round(h * k), (c, W, H) => {
    c.fillStyle = fundo; c.fillRect(0, 0, W, H); c.strokeStyle = cor; c.lineWidth = Math.max(2, H * 0.02); c.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06);
    c.fillStyle = cor; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = linhas.length;
    linhas.forEach((l, i) => { let f = H / n * 0.62; c.font = `bold ${f}px Arial`; while (c.measureText(l).width > W * 0.9 && f > 6) { f -= 1; c.font = `bold ${f}px Arial`; } c.fillText(l, W / 2, H * (i + 0.55) / n); });
  });
  return placa(w, h, t, { roughness: 0.6, metalness: 0.05 });
};

// ---------- válvula de bloqueio (gaveta) ou globo manual do bypass, 3/4" flangeada; eixo da linha em X ----------
export function valvulaManual(tag, aberta) {
  const g = new THREE.Group(), v = I.valvulaGaveta(20, { mat: FM.fundido, flange: FM.verde, rTubo: 0.0134, rVolante: 0.042 }); v.mover(aberta ? 1 : 0.1); g.add(emMm(v.g));
  if (tag) g.add(em(letreiro(54, 23, aberta ? '#f4f6f7' : '#ffd400', '#111', [tag, aberta ? 'ABERTA' : 'FECHADA']), 0, 2, 28), em(caixa(56, 25, 1.2, M.aco), 0, 2, 27), em(cil(0.8, 26, M.aco, 6), -18, 24, 24, 0.25), em(cil(0.8, 26, M.aco, 6), 18, 24, 24, 0.25));
  return g;
}
export const FM = {};

export function criarFabrica(cena, Y0) {
  Object.assign(FM, {
    fundido: mat(0x3b444c, 0.55, 0.45), volante: mat(0xb3201c, 0.45, 0.2), estrut: mat(0x2b4a63, 0.5, 0.35), guarda: mat(0xf2b600, 0.45, 0.15), galv: mat(0x9aa2a8, 0.45, 0.75),
    verde: mat(0x1c8a47, 0.45, 0.15), azulAr: mat(0x1a63c4, 0.45, 0.15), isolado: mat(0xc3c8cc, 0.32, 0.85), amar: mat(0xe8b200, 0.5, 0.1), concreto: mat(0x9a9d9e, 0.92, 0),
    tanque: new THREE.MeshPhysicalMaterial({ color: 0xc9ced2, roughness: 0.27, metalness: 0.92 }), painel: mat(0xc9ccca, 0.55, 0.15), preto: mat(0x1b1e21, 0.7, 0.1), tambor: mat(0x1f5aa8, 0.4, 0.3), madeira: mat(0xa9804f, 0.85, 0),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfffbf0, fog: false, toneMapped: false }), janela: new THREE.MeshBasicMaterial({ color: 0xe4f1fb, fog: false, toneMapped: false }), verm: mat(0xc4211b, 0.4, 0.1),
  });
  const vivo = {}, G = new THREE.Group(), S = new THREE.Group(); cena.add(G, S);
  const X0 = -7000, X1 = 7000, Z0 = -4600, Z1 = 7400, ALT = 6200;

  // ================= galpão =================
  const pisoT = repete(texConcreto(), 14 / 3.5, 12 / 3.5), piso = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: pisoT, roughness: 0.55, metalness: 0.05 }));
  piso.rotation.x = -P2; piso.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); piso.receiveShadow = true; piso.userData.vivo = true; G.add(piso);
  const pinta = (w, d, x, z, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -P2; p.position.set(x, 1.5, z); p.receiveShadow = true; G.add(p); };
  const tVerde = mat(0x2d7a52, 0.6, 0.02, { polygonOffset: true, polygonOffsetFactor: -1 }), tAmar = mat(0xf0b800, 0.55, 0.02, { polygonOffset: true, polygonOffsetFactor: -2 });
  pinta(X1 - X0, 1300, 0, 3150, tVerde); for (const z of [2500, 3800]) pinta(X1 - X0, 90, 0, z, tAmar);        // corredor de pedestres
  for (const [w, d, x, z] of [[4250, 80, -675, 1050], [4250, 80, -675, -1130], [80, 2260, -2800, -40], [80, 2260, 1450, -40]]) pinta(w, d, x, z, tAmar);   // demarcação do skid
  const parede = (w, h, x, y, z, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true; p.userData.vivo = true; G.add(p); };
  const tel = (w) => new THREE.MeshStandardMaterial({ map: repete(texTelha('#b9c2c8', '#dfe5e8', '#87929a'), w / 1000, 1), roughness: 0.6, metalness: 0.25 });
  const alv = new THREE.MeshStandardMaterial({ color: 0x9da5aa, roughness: 0.9 });
  for (const [w, x, z, ry] of [[X1 - X0, 0, Z0, 0], [X1 - X0, 0, Z1, Math.PI], [Z1 - Z0, X0, (Z0 + Z1) / 2, P2], [Z1 - Z0, X1, (Z0 + Z1) / 2, -P2]]) {
    parede(w, 1200, x, 600, z, ry, alv); parede(w, ALT - 1200, x, 1200 + (ALT - 1200) / 2, z, ry, tel(w));
  }
  const cob = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), tel(X1 - X0)); cob.rotation.x = P2; cob.position.set(0, ALT, (Z0 + Z1) / 2); cob.userData.vivo = true; G.add(cob);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) G.add(semSombra(em(new THREE.Mesh(new THREE.PlaneGeometry(480, 9000), FM.janela), s * (1500 + i * 2100) - s * 350, ALT - 6, 1400, P2)));   // telhas translúcidas
  for (let x = X0 + 1000; x < X1; x += 2000) G.add(semSombra(em(new THREE.Mesh(new THREE.PlaneGeometry(1500, 700), FM.janela), x, 4700, Z0 + 12)), em(caixa(1560, 50, 40, FM.estrut), x, 4325, Z0 + 25), em(caixa(1560, 50, 40, FM.estrut), x, 5075, Z0 + 25), em(caixa(40, 760, 40, FM.estrut), x, 4700, Z0 + 25));
  for (const x of [X0 + 160, -3500, 0, 3500, X1 - 160]) {
    for (const z of [Z0 + 170, Z1 - 170]) G.add(em(perfilI(ALT, 260, 220, FM.estrut), x, ALT / 2, z), em(caixa(420, 30, 420, FM.estrut), x, 15, z), em(caixa(232, 900, 272, FM.guarda), x, 480, z));
    // tesoura
    const zm = (Z0 + Z1) / 2, L = Z1 - Z0 - 300; for (const y of [ALT - 90, ALT - 850]) G.add(semSombra(em(caixa(110, 90, L, FM.estrut), x, y, zm)));
    for (let i = 0; i < 12; i++) { const a = L / 12, zz = zm - L / 2 + a * (i + 0.5), ang = Math.atan2(700, a) * (i % 2 ? 1 : -1); G.add(semSombra(em(caixa(60, 60, Math.hypot(700, a), FM.estrut), x, ALT - 470, zz, ang))); }
  }
  for (let z = Z0 + 600; z < Z1; z += 1500) G.add(semSombra(em(caixa(X1 - X0, 70, 60, FM.estrut), 0, ALT - 40, z)));       // terças
  for (const x of [-4700, -1500, 1500, 4700]) for (const z of [-1700, 1500, 4800]) {                                      // luminárias industriais
    G.add(semSombra(em(cil(6, 760, M.preto, 6), x, ALT - 420, z)), semSombra(em(cil(110, 150, FM.preto, 20), x, ALT - 860, z)), semSombra(em(cil(270, 120, FM.isolado, 24, 120), x, ALT - 990, z)));
    G.add(semSombra(em(new THREE.Mesh(new THREE.CircleGeometry(240, 24), FM.lamp), x, ALT - 1049, z, P2)));
  }
  // portão de enrolar e porta, na parede da direita
  const port = repete(textura(8, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#7e8a92'); g.addColorStop(0.5, '#c4ccd1'); g.addColorStop(1, '#5f6a72'); c.fillStyle = g; c.fillRect(0, 0, 8, 64); }), 1, 34);
  G.add(em(new THREE.Mesh(new THREE.PlaneGeometry(3600, 3900), new THREE.MeshStandardMaterial({ map: port, roughness: 0.5, metalness: 0.5 })), X1 - 14, 1950, 5300, 0, -P2)); for (const z of [3440, 7160]) G.add(em(caixa(60, 4000, 90, FM.guarda), X1 - 40, 2000, z)); G.add(em(caixa(420, 380, 3800, FM.estrut), X1 - 230, 4090, 5300));
  G.add(em(letreiro(1500, 340, '#0f5c2e', '#ffffff', ['SAÍDA  ►']), X1 - 20, 4650, 5300, 0, -P2));
  // avisos na parede do fundo e na da esquerda
  G.add(em(letreiro(1500, 800, '#0b4ea2', '#ffffff', ['USO OBRIGATÓRIO', 'CAPACETE · ÓCULOS', 'PROTETOR AURICULAR']), 5250, 3500, Z0 + 20), em(letreiro(3000, 420, '#0b4ea2', '#ffffff', ['ÁREA DE PROCESSO · CONTROLE DE VAZÃO']), -1750, 3750, Z0 + 20));
  G.add(em(letreiro(1500, 800, '#ffd400', '#111111', ['ATENÇÃO', 'LINHAS', 'PRESSURIZADAS']), X0 + 20, 3300, 700, 0, P2));

  // ================= ponte de tubulação (pipe rack) ao fundo =================
  const zR = -2050; for (const x of [-6000, -3000, 0, 3000, 6000]) {
    for (const z of [zR - 480, zR + 480]) G.add(em(perfilI(3900, 180, 160, FM.estrut), x, 1950, z), em(caixa(300, 24, 300, FM.estrut), x, 12, z));
    for (const y of [3050, 3800]) G.add(em(caixa(120, 140, 1100, FM.estrut), x, y, zR));
  }
  const corre = (r, y, z, m) => { G.add(em(cilX(r, X1 - X0 - 40, m, 20), 0, y + 70 + r, z)); for (const x of [-5200, -1700, 1800, 5300]) G.add(em(cilX(r + 7, 26, M.aco, 20), x, y + 70 + r, z)); };
  corre(84, 3050, zR - 330, FM.verde); corre(57, 3050, zR - 80, FM.verde); corre(45, 3050, zR + 130, FM.azulAr); corre(100, 3800, zR - 260, FM.isolado); corre(70, 3800, zR + 40, FM.isolado);
  for (const x of [-4300, 700, 4200]) { G.add(em(letreiro(620, 96, '#1c8a47', '#ffffff', ['ÁGUA INDUSTRIAL  ►']), x, 3204, zR - 244), em(letreiro(460, 66, '#1a63c4', '#ffffff', ['AR COMPRIMIDO  ►']), x + 900, 3165, zR + 177)); }
  G.add(em(caixa(X1 - X0 - 40, 10, 300, FM.galv), 0, 3885, zR + 340), em(caixa(X1 - X0 - 40, 80, 8, FM.galv), 0, 3925, zR + 190), em(caixa(X1 - X0 - 40, 80, 8, FM.galv), 0, 3925, zR + 490));   // eletrocalha
  for (let i = 0; i < 5; i++) G.add(em(cilX(13, X1 - X0 - 40, FM.preto, 8), 0, 3905, zR + 230 + i * 48));

  // ================= tanques grandes ao fundo =================
  for (const [x, r, h, n] of [[-5000, 850, 3000, 'TQ-201'], [-2700, 850, 3000, 'TQ-202'], [2900, 700, 2600, 'TQ-203']]) {
    const t = new THREE.Group(); G.add(em(t, x, 0, -3550));
    t.add(em(torno([[0, 0], [r * 0.5, 60], [r * 0.9, 210], [r, 380], [r, h], [r * 0.9, h + 170], [r * 0.5, h + 300], [0, h + 350]], FM.tanque, 40), 0, 420, 0));
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * P2; t.add(em(cil(55, 900, FM.estrut, 12), Math.cos(a) * r * 0.86, 450, Math.sin(a) * r * 0.86), em(cil(110, 16, FM.estrut, 12), Math.cos(a) * r * 0.86, 8, Math.sin(a) * r * 0.86)); }
    for (const y of [900, 420 + h * 0.6]) t.add(em(cil(r + 9, 50, FM.isolado, 40), 0, y, 0));
    t.add(em(letreiro(620, 240, '#ffffff', '#12306b', [n, 'PRODUTO']), 0, 2300, r + 14), em(cil(45, 900, FM.isolado, 16), 0, h + 1150, 0));
  }

  // ================= skid da estação de controle =================
  const yD = 150, sx0 = -2500, sx1 = 1150, sz0 = -820, sz1 = 640, cx = (sx0 + sx1) / 2, cz = (sz0 + sz1) / 2, SW = sx1 - sx0, SD = sz1 - sz0;
  const xad = repete(texXadrez(), SW / 260, SD / 260); S.add(em(caixa(SW, 8, SD, new THREE.MeshStandardMaterial({ map: xad, roughness: 0.45, metalness: 0.65 })), cx, yD - 4, cz));
  for (const z of [sz0 + 40, cz, sz1 - 40]) S.add(em(perfilI(SW, 142, 80, FM.estrut), cx, 71, z, P2, 0, P2)); for (const x of [sx0 + 40, cx, sx1 - 40]) S.add(em(perfilI(SD - 80, 142, 80, FM.estrut), x, 71, cz, P2));
  for (const x of [sx0 + 200, sx1 - 200]) for (const z of [sz0 + 40, sz1 - 40]) S.add(em(caixa(180, 12, 180, FM.estrut), x, 6, z), em(cil(9, 40, M.aco, 6), x + 60, 24, z), em(cil(9, 40, M.aco, 6), x - 60, 24, z));
  // guarda-corpo: fundo e lateral esquerda
  const gc = (x, z) => S.add(em(cil(19, 1100, FM.guarda, 14), x, yD + 550, z), em(cil(45, 10, FM.guarda, 14), x, yD + 5, z)); for (let i = 0; i <= 4; i++) gc(sx0 + 30 + i * (SW - 60) / 4, sz0 + 30); gc(sx0 + 30, cz); gc(sx0 + 30, sz1 - 40);
  for (const y of [1100, 600]) S.add(em(cilX(19, SW - 60, FM.guarda, 14), cx, yD + y, sz0 + 30), em(cilZ(19, SD - 70, FM.guarda, 14), sx0 + 30, yD + y, cz - 5));
  S.add(em(caixa(SW - 60, 110, 6, FM.guarda), cx, yD + 60, sz0 + 30), em(caixa(6, 110, SD - 70, FM.guarda), sx0 + 30, yD + 60, cz - 5));

  // ---------- tanque de água TQ-101 ----------
  const TQ = [-1880, 0, 132], r = 470; { const t = new THREE.Group(); S.add(em(t, TQ[0], yD + 200, TQ[2]));
    t.add(em(torno([[0, 0], [r * 0.5, 28], [r * 0.88, 95], [r, 190], [r, 1500], [r * 0.88, 1595], [r * 0.5, 1662], [0, 1690]], FM.tanque, 56), 0, 190, 0));
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * P2; t.add(em(caixa(60, 620, 60, FM.galv), Math.cos(a) * r * 0.84, 110, Math.sin(a) * r * 0.84), em(caixa(130, 10, 130, FM.galv), Math.cos(a) * r * 0.84, -195, Math.sin(a) * r * 0.84)); }
    for (const y of [420, 1080, 1660]) t.add(em(cil(r + 4, 22, FM.isolado, 56), 0, y, 0));
    t.add(em(cil(190, 60, FM.tanque, 32), 90, 1870, 60), em(cil(215, 18, FM.tanque, 32), 90, 1905, 60), em(cil(20, 260, M.inox, 16), -210, 1920, -80), em(cil(48, 60, FM.isolado, 16), -210, 2070, -80));
    t.add(em(letreiro(330, 170, '#ffffff', '#0b4ea2', ['TQ-101', 'ÁGUA · 1000 L']), 0, 1290, r + 4));
    // visor de nível
    const vx = 250, vz = Math.sqrt(r * r - vx * vx); for (const y of [470, 1500]) t.add(em(cilZ(9, 90, M.inox, 12), vx, y, vz + 28), em(cilZ(16, 26, M.latao, 6), vx, y, vz + 68)); t.add(em(cil(5, 1000, M.inox, 8), vx - 24, 985, vz + 70), em(cil(5, 1000, M.inox, 8), vx + 24, 985, vz + 70));
    const vd = em(cil(12, 1010, M.vidro, 16), vx, 985, vz + 70), ag = em(cil(9, 640, mat(0x2f9be8, 0.2, 0, { emissive: 0x0b3a66 }), 14), vx, 800, vz + 70); vd.castShadow = ag.castShadow = false; vd.userData.vivo = true; t.add(vd, ag);
    // escada marinheiro
    for (const z of [-170, 170]) t.add(em(caixa(12, 2000, 45, FM.guarda), -r - 95, 850, z)); for (let y = 30; y < 1850; y += 270) t.add(em(cilZ(11, 340, FM.guarda, 10), -r - 95, y, 0)); for (const y of [560, 1500]) for (const z of [-170, 170]) t.add(em(caixa(110, 12, 30, FM.guarda), -r - 45, y, z));
  }
  // ---------- linhas de água (verde): recalque, sucção, bypass e retorno ----------
  const faixa = (txt, w, x, y, z, ry, rz) => S.add(em(letreiro(w, 24, '#1c8a47', '#ffffff', [txt]), x, y, z, 0, ry || 0, rz || 0));
  const rT = 13.4, flg = (o) => S.add(o);
  // recalque: da bomba (x = -1050) sobe até a linha
  S.add(em(cil(rT, 172, FM.verde, 24), -1050, 640, 0), em(cil(rT, 210, FM.verde, 24), -1050, 965, 0)); { const v = valvulaManual('HV-100', true); v.rotation.set(0, 0, P2); S.add(em(v, -1050, 790, 0)); }
  S.add(tubo([[-1050, Y0 - 62, 0], [-1050, Y0 - 34, 0], [-1040, Y0 - 9, 0], [-1012, Y0, 0], [-985, Y0, 0]], rT, FM.verde, 20));
  // sucção: do tanque até a frente da bomba, em 1"
  S.add(em(cilX(17, 585, FM.verde, 24), -1552, 400, 132), tubo([[-1840, 400, 132], [-1866, 400, 132], [-1880, 412, 132], [-1880, 440, 132], [-1880, 560, 132]], 17, FM.verde, 20), em(cil(54, 14, M.inox, 32), -1880, 497, 132), em(cil(54, 14, M.inox, 32), -1880, 512, 132)); { const v = valvulaManual('HV-104', true); S.add(em(v, -1190, 400, 132)); } S.add(em(caixa(40, 215, 40, FM.galv), -1500, yD + 115, 132), em(caixa(90, 8, 90, FM.galv), -1500, yD + 4, 132));
  S.add(tubo([[-1125, 400, 132], [-1085, 400, 132], [-1060, 400, 128], [-1050, 400, 112], [-1050, 400, 88]], 15.5, FM.verde, 20));
  // bypass, por baixo da válvula de controle
  const yB = Y0 - 330; for (const x of [-640, 590]) { S.add(em(cil(20, 46, M.inox, 24), x, Y0 - 8, 0), em(cil(rT, 262, FM.verde, 24), x, Y0 - 150, 0)); const s = Math.sign(-x); S.add(tubo([[x, Y0 - 275, 0], [x, Y0 - 302, 0], [x + s * 10, yB + 8, 0], [x + s * 34, yB, 0], [x + s * 60, yB, 0]], rT, FM.verde, 20)); }
  S.add(em(cilX(rT, 512, FM.verde, 24), -326, yB, 0), em(cilX(rT, 462, FM.verde, 24), 301, yB, 0), em(valvulaManual('HV-103', false), 0, yB, 0)); S.add(em(valvulaManual('HV-101', true), -480, Y0, 0), em(valvulaManual('HV-102', true), 420, Y0, 0));
  S.add(em(letreiro(120, 24, '#ffd400', '#111', ['BYPASS']), 260, yB, 15));
  // retorno: desce à direita, corre por trás do skid e volta ao tanque
  S.add(tubo([[765, Y0, 0], [792, Y0, 0], [822, Y0 - 9, 0], [832, Y0 - 36, 0], [832, Y0 - 62, 0]], rT, FM.verde, 20), em(cil(rT, 700, FM.verde, 24), 832, 720, 0), tubo([[832, 372, 0], [832, 330, 0], [832, 304, -20], [832, 300, -50], [832, 300, -90]], rT, FM.verde, 20));
  S.add(em(cilZ(rT, 565, FM.verde, 24), 832, 300, -370), tubo([[832, 300, -650], [832, 300, -685], [820, 300, -711], [790, 300, -720], [750, 300, -720]], rT, FM.verde, 20), em(cilX(rT, 2570, FM.verde, 24), -533, 300, -720));
  S.add(tubo([[-1815, 300, -720], [-1855, 300, -720], [-1877, 308, -720], [-1880, 335, -720], [-1880, 370, -720]], rT, FM.verde, 20), em(cil(rT, 580, FM.verde, 24), -1880, 655, -720), tubo([[-1880, 940, -720], [-1880, 975, -720], [-1880, 996, -707], [-1880, 1000, -680], [-1880, 1000, -330]], rT, FM.verde, 24), em(cilZ(49.2, 14, M.inox, 32), -1880, 1000, -350));
  for (const x of [-1300, -400, 500]) S.add(em(caixa(50, 130, 50, FM.galv), x, yD + 65, -720), em(caixa(90, 8, 70, FM.galv), x, yD + 4, -720));
  faixa('ÁGUA  ►', 130, -592, Y0 + 1, 15); S.children[S.children.length - 1].scale.set(0.6, 0.8, 1); faixa('ÁGUA  ▼', 130, 847, 760, 0, P2, P2); faixa('◄  RETORNO', 160, -900, 316, -720); S.children[S.children.length - 1].rotation.set(-P2, 0, 0);
  // suportes em pórtico, atrás da linha
  for (const x of [-705, -365, 310, 535]) { S.add(em(caixa(56, Y0 - yD - 10, 56, FM.galv), x, yD + (Y0 - yD - 10) / 2, -88), em(caixa(130, 10, 130, FM.galv), x, yD + 5, -88)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.add(em(cil(8, 7, M.aco, 6), x + sx * 48, yD + 13, -88 + sz * 48), em(cil(4.5, 26, M.aco, 8), x + sx * 48, yD + 20, -88 + sz * 48)); for (const y of x === -705 ? [Y0] : [Y0, yB]) S.add(em(caixa(44, 12, 105, FM.galv), x, y - 20, -28), em(new THREE.Mesh(new THREE.TorusGeometry(17, 3, 8, 20, Math.PI), M.aco), x, y, 0, 0, P2)); }

  // ---------- base da bomba ----------
  S.add(em(caixa(270, 135, 780, FM.concreto), -1050, yD + 67, -290), em(letreiro(150, 62, '#e9ecef', '#12306b', ['B-101', 'ÁGUA · 6 m³/h']), -1050, yD + 75, 101), em(caixa(250, 15, 740, FM.estrut), -1050, yD + 142, -290)); for (const x of [-1155, -945]) for (const z of [40, -620]) S.add(em(cil(9, 20, M.aco, 6), x, yD + 156, z));
  // ---------- coluna do ar comprimido, vinda da ponte de tubulação ----------
  S.add(em(caixa(60, 1700, 60, FM.galv), -420, yD + 850, -352), em(caixa(150, 10, 150, FM.galv), -420, yD + 5, -352), em(caixa(180, 200, 8, FM.galv), -420, 1435, -316));
  S.add(em(cil(17, 1620, FM.azulAr, 18), -510, 2300, -292), tubo([[-510, 1495, -292], [-510, 1450, -292], [-502, 1424, -292], [-478, 1420, -292]], 17, FM.azulAr, 16), tubo([[-510, 3100, -292], [-510, 3190, -296], [-510, 3165, -380], [-510, 3165, -420]].map((p, i) => (i === 1 ? [-510, 3150, -310] : p)), 17, FM.azulAr, 20), em(cilZ(17, 1510, FM.azulAr, 18), -510, 3165, -1165)); for (const y of [1550, 1800]) S.add(em(caixa(110, 14, 40, FM.galv), -475, y, -322));
  S.add(em(letreiro(170, 26, '#1a63c4', '#fff', ['▼ AR COMPRIMIDO']), -510, 2050, -273, 0, 0, P2));
  // ---------- mesa de apoio do calibrador ----------
  S.add(em(caixa(420, 14, 260, FM.galv), -330, 893, 235), em(caixa(420, 26, 6, FM.galv), -330, 905, 362), em(caixa(48, 735, 48, FM.galv), -330, yD + 367, 300), em(caixa(200, 10, 200, FM.galv), -330, yD + 5, 300));
  // ---------- pedestal da botoeira, eletrodutos e coluna luminosa ----------
  for (const x of [365, 495]) S.add(em(caixa(45, 1330, 45, FM.galv), x, yD + 665, -345)); S.add(em(caixa(320, 10, 160, FM.galv), 430, yD + 5, -345), em(caixa(230, 300, 8, FM.galv), 430, 1330, -318), em(caixa(240, 6, 150, FM.galv), 430, 1478, -262, 0.12));
  S.add(em(cil(12, 960, FM.galv, 14), 430, 680, -270), tubo([[430, 205, -270], [430, 178, -275], [430, 166, -300], [430, 166, -330]], 12, FM.galv, 14), em(cilZ(12, 330, FM.galv, 14), 430, 166, -490), tubo([[430, 166, -650], [428, 166, -675], [405, 166, -685], [380, 166, -685]], 12, FM.galv, 14));
  S.add(em(cilX(12, 1570, FM.galv, 14), -405, 166, -685), tubo([[-1185, 166, -685], [-1235, 170, -680], [-1262, 240, -640], [-1250, 400, -520], [-1195, 505, -437], [-1126, 520, -427]], 9, FM.preto, 30));
  S.add(em(cil(12, 260, FM.galv, 12), 495, 1600, -345)); const luz = (y, cor, em1) => { const m = new THREE.MeshStandardMaterial({ color: cor, emissive: em1, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 }), o = em(cil(27, 50, m, 24), 495, y, -345); o.userData.vivo = true; S.add(o, em(cil(29, 6, FM.preto, 24), 495, y + 28, -345)); return m; };
  S.add(em(cil(29, 40, FM.preto, 24), 495, 1745, -345)); vivo.verde = luz(1792, 0x1f7a3c, 0x18ff62); vivo.azul = luz(1848, 0x1d4f9a, 0x2f8bff); vivo.vermelha = luz(1904, 0x8a1c18, 0xff2a1a);

  // ---------- visor de fluxo, na linha depois do bypass ----------
  const VF = new THREE.Group(); VF.userData.vivo = true; S.add(em(VF, 680, Y0, 0)); VF.add(cilZ(36, 34, FM.fundido, 32), em(cilZ(40, 8, M.latao, 32), 0, 0, 16), em(new THREE.Mesh(new THREE.CircleGeometry(29, 28), new THREE.MeshStandardMaterial({ color: 0x9fd4f5, roughness: 0.2, emissive: 0x0d3550 })), 0, 0, 20.3));
  const roda = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; roda.add(em(caixa(21, 7, 2, M.vermelho), Math.cos(a) * 14, Math.sin(a) * 14, 0, 0, 0, a)); } roda.add(cilZ(5, 4, M.latao, 12)); VF.add(em(roda, 0, 0, 22), em(new THREE.Mesh(new THREE.CircleGeometry(30, 28), M.vidro), 0, 0, 25)); vivo.roda = roda; vivo.visor = VF;

  // ================= painel do CLP com IHM ao vivo =================
  const Q = new THREE.Group(); S.add(em(Q, 2150, 0, -900, 0, -0.35));
  Q.add(em(caixa(900, 100, 420, FM.preto), 0, 50, 0), em(caixa(900, 1900, 420, FM.painel), 0, 1050, 0), em(caixa(860, 1850, 10, FM.painel), 0, 1050, 214), em(caixa(30, 150, 24, M.preto), 395, 1050, 228), em(caixa(940, 26, 470, FM.painel), 0, 2012, 0));
  for (const y of [320, 1050, 1780]) Q.add(em(caixa(16, 90, 26, M.aco), -442, y, 212));
  Q.add(em(letreiro(420, 90, '#12306b', '#fff', ['QC-101 · CLP']), 0, 1880, 220.5), em(letreiro(150, 130, '#ffd400', '#111', ['PERIGO', '220 V']), 260, 620, 220.5));
  Q.add(em(caixa(440, 330, 20, FM.preto), 0, 1500, 222)); const telaIhm = textura(640, 460, () => {}), ihm = em(placa(400, 288, telaIhm, { emissive: 0xffffff, emissiveMap: telaIhm, emissiveIntensity: 0.75, color: 0x222222 }), 0, 1500, 232.6); ihm.userData.vivo = true; Q.add(ihm); vivo.telaIhm = telaIhm; vivo.painel = Q;
  for (const [x, m] of [[-150, M.verde], [-50, M.amarelo], [50, M.vermelho]]) Q.add(em(cilZ(15, 18, m, 20), x, 1240, 226), em(cilZ(20, 8, M.aluminio, 20), x, 1240, 221)); Q.add(em(cilZ(27, 26, M.vermelho, 24), 170, 1240, 236), em(cilZ(38, 8, M.amarelo, 24), 170, 1240, 221));
  for (const y of [500, 540, 580]) Q.add(em(caixa(260, 14, 6, FM.preto), -190, y, 221));
  Q.add(em(caixa(260, 1960, 90, FM.galv), 0, 3000, -120), em(caixa(260, 90, 1050, FM.galv), 0, 3960, -600));                       // eletrocalha até a ponte
  // extintor
  const E = new THREE.Group(); G.add(em(E, 3500, 0, Z0 + 420)); E.add(em(cil(75, 480, FM.verm, 24), 0, 1050, 0), em(cil(70, 60, FM.preto, 16, 30), 0, 1315, 0), em(caixa(20, 40, 110, FM.preto), 0, 1350, 20), em(caixa(420, 900, 12, FM.verm), 0, 1250, -110), em(letreiro(300, 300, '#c4211b', '#fff', ['EXTINTOR', 'PÓ ABC']), 0, 1880, -100));
  // tambores em palete e pallet de insumos
  const pal = (x, z) => { for (let i = 0; i < 5; i++) G.add(em(caixa(1200, 22, 140, FM.madeira), x, 132, z - 400 + i * 200)); for (const d of [-500, 0, 500]) G.add(em(caixa(100, 110, 1000, FM.madeira), x + d, 65, z)); };
  pal(4600, -900); for (const a of [-1, 1]) for (const b2 of [-1, 1]) { const x = 4600 + a * 300, z = -900 + b2 * 260; G.add(em(cil(285, 880, FM.tambor, 28), x, 583, z)); for (const y of [430, 730, 1015, 150]) G.add(em(cil(292, 14, FM.tambor, 28), x, y, z)); G.add(em(cil(25, 14, M.aco, 12), x + 130, 1030, z)); }
  pal(-5300, 500); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) G.add(em(caixa(385, 180, 460, i + j & 1 ? FM.concreto : FM.painel), -5300 + (i % 3 - 1) * 395, 236 + j * 184, 500 + (i < 3 ? -235 : 235)));
  // cones junto do skid
  for (const [x, z] of [[-2950, 1200], [1600, 1200]]) G.add(em(caixa(300, 25, 300, FM.preto), x, 13, z), em(cil(120, 560, mat(0xe8541c, 0.6, 0), 24, 24), x, 305, z), em(cil(85, 95, M.branco, 24, 68), x, 330, z));

  fundir(G); fundir(S);
  G.traverse((o) => { if (o.isMesh && o.material === FM.janela) o.castShadow = false; });
  return { vivo, limites: { x0: X0 / 1000 + 0.5, x1: X1 / 1000 - 0.5, z0: Z0 / 1000 + 0.6, z1: Z1 / 1000 - 0.6 }, tanque: TQ, xBombaY: 400 };
}
function semSombra(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = false; } }); return o; }
