/* =====================================================================
   O GALPÃO DA FÁBRICA em volta da célula (three.js). Unidade: milímetro.
   ---------------------------------------------------------------------
   Cenário fixo, sem movimento: galpão de estrutura metálica (colunas,
   tesouras, terças, telha, lanternins e luminárias), paredes de telha
   sobre mureta, piso demarcado com passarela de pedestres e guarda-corpo,
   a estação anterior da linha (de onde as peças chegam à esteira), quadros
   elétricos, eletrocalha e ar comprimido descendo até a célula, porta-
   paletes com caixas, doca, porta de pedestres, extintores e sinalização.

   Para pesar pouco (a mesma cena roda no celular, em realidade virtual),
   as peças de mesmo material são fundidas numa malha só, e nada daqui
   projeta sombra.

   Alturas: todas contadas a partir do PISO. Nada do telhado fica abaixo
   de 5,4 m: a câmera da tela do PC (que orbita a até 4,2 m da célula)
   nunca passa por cima da estrutura.
   ===================================================================== */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Limites do galpão (mm da cena), para quem precisa saber até onde dá para andar */
export const GALPAO = { x0: -9000, x1: 9000, z0: -6000, z1: 8000, alt: 7000 };

export function criarGalpao(cena, PISO) {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, alt: ALT } = GALPAO, LX = X1 - X0, LZ = Z1 - Z0, XC = (X0 + X1) / 2, ZC = (Z0 + Z1) / 2;
  const PI = Math.PI;

  // ---------------- lotes: geometrias fundidas por material ----------------
  const lotes = new Map(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), vp = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1);
  const por = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(m4.compose(vp.set(x, PISO + y, z), qt.setFromEuler(eu.set(rx, ry, rz)), um)); if (!lotes.has(mat)) lotes.set(mat, []); lotes.get(mat).push(geo); };
  /** caixa: y = altura do centro acima do piso */
  const cx = (w, h, d, mat, x, y, z, rx, ry, rz) => por(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cil = (r, h, mat, x, y, z, rx, ry, rz, seg = 14, r2 = r) => por(new THREE.CylinderGeometry(r2, r, h, seg), mat, x, y, z, rx, ry, rz);
  /** plano com a textura repetida (ru x rv vezes) */
  const pl = (w, h, mat, x, y, z, rx, ry, rz, ru = 1, rv = 1) => { const g = new THREE.PlaneGeometry(w, h); if (ru !== 1 || rv !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); } por(g, mat, x, y, z, rx, ry, rz); };

  // ---------------- materiais ----------------
  const tela = (w, h, desenhar, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; desenhar(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mat = (cor, o = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7, metalness: 0.1, envMapIntensity: 0.5, ...o });
  const luz = (cor) => new THREE.MeshBasicMaterial({ color: cor, fog: false });
  // telha trapezoidal (parede): nervuras verticais, 1 m por volta da textura
  const texTelha = tela(256, 64, (c, w, h) => { for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(i * 64, 0, i * 64 + 64, 0); g.addColorStop(0, "#aab2b9"); g.addColorStop(0.18, "#d4dade"); g.addColorStop(0.5, "#c6cdd2"); g.addColorStop(0.82, "#d4dade"); g.addColorStop(1, "#9aa3ab"); c.fillStyle = g; c.fillRect(i * 64, 0, 64, h); } }, true);
  const texDeck = tela(256, 64, (c, w, h) => { for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(i * 64, 0, i * 64 + 64, 0); g.addColorStop(0, "#565f68"); g.addColorStop(0.3, "#8d969e"); g.addColorStop(0.7, "#7d868e"); g.addColorStop(1, "#4d555d"); c.fillStyle = g; c.fillRect(i * 64, 0, 64, h); } }, true);
  const texBloco = tela(256, 128, (c, w, h) => { c.fillStyle = "#7d8790"; c.fillRect(0, 0, w, h); c.strokeStyle = "#636d76"; c.lineWidth = 3; for (let l = 0; l < 2; l++) { c.strokeRect(l ? -64 : 0, l * 64, 128, 64); c.strokeRect(l ? 64 : 128, l * 64, 128, 64); c.strokeRect(l ? 192 : 256, l * 64, 128, 64); }
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, true);
  const texZebra = tela(128, 128, (c, w, h) => { c.fillStyle = "#f2c200"; c.fillRect(0, 0, w, h); c.fillStyle = "#1b1d20"; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * 64, h); c.lineTo(i * 64 + 32, h); c.lineTo(i * 64 + 32 + h, 0); c.lineTo(i * 64 + h, 0); c.closePath(); c.fill(); } }, true);
  const texCaixa = tela(128, 128, (c, w, h) => { c.fillStyle = "#b08c5c"; c.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(80,55,25,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 1); }
    c.fillStyle = "#cfb991"; c.fillRect(0, h * 0.44, w, h * 0.12); c.strokeStyle = "#7c6240"; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); c.fillStyle = "#3b3020"; c.fillRect(w * 0.62, h * 0.68, w * 0.26, h * 0.16); }, false);
  const M = {
    telha: mat(0xb9c1c8, { map: texTelha, roughness: 0.7, metalness: 0.12 }), deck: mat(0xffffff, { map: texDeck, roughness: 0.6, metalness: 0.4, emissive: 0xffffff, emissiveMap: texDeck, emissiveIntensity: 0.22 }),
    bloco: mat(0xffffff, { map: texBloco, roughness: 0.92, metalness: 0 }), zebra: mat(0xffffff, { map: texZebra, roughness: 0.6 }), papelao: mat(0xffffff, { map: texCaixa, roughness: 0.9, metalness: 0 }),
    estrutura: mat(0x3f5873, { roughness: 0.55, metalness: 0.45 }), terca: mat(0x8f99a2, { roughness: 0.45, metalness: 0.7 }),
    amarelo: mat(0xf2c200, { roughness: 0.55 }), preto: mat(0x1b1d20, { roughness: 0.6 }), vermelho: mat(0xc8201f, { roughness: 0.45 }), branco: mat(0xeef0f1, { roughness: 0.6 }),
    laranja: mat(0xe8731a, { roughness: 0.5, metalness: 0.3 }), azulRack: mat(0x1f4f96, { roughness: 0.5, metalness: 0.35 }), madeira: mat(0xb0895a, { roughness: 0.9, metalness: 0 }),
    maquina: mat(0xdfe3e6, { roughness: 0.42, metalness: 0.25 }), escuro: mat(0x2f3a45, { roughness: 0.6, metalness: 0.2 }), vidro: mat(0x0d1319, { roughness: 0.12, metalness: 0.7, envMapIntensity: 1 }),
    painel: mat(0xb9c0c6, { roughness: 0.45, metalness: 0.4 }), galv: mat(0xaab1b7, { roughness: 0.38, metalness: 0.85 }), ar: mat(0x1f6fd6, { roughness: 0.45, metalness: 0.3 }), azulBin: mat(0x2466b8, { roughness: 0.5 }),
    verde: mat(0x1f8a4c, { roughness: 0.6 }), faixa: mat(0xf2c200, { roughness: 0.6 }), brancoPiso: mat(0xe6e9ea, { roughness: 0.6 }),
    ceu: luz(0xeaf2f8), lamp: luz(0xfff6dc), ledVerde: luz(0x3be06a),
  };
  /** placa com desenho próprio (uma malha só dela) */
  const placa = (w, h, desenhar, x, y, z, ry = 0, res = 1, emissiva = false) => { const t = tela(Math.round(w * res), Math.round(h * res), desenhar);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), emissiva ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.05 })); o.position.set(x, PISO + y, z); o.rotation.y = ry; cena.add(o); return o; };
  const triangulo = (c, x, y, l) => { c.fillStyle = "#f2c200"; c.beginPath(); c.moveTo(x, y - l * 0.5); c.lineTo(x + l * 0.56, y + l * 0.45); c.lineTo(x - l * 0.56, y + l * 0.45); c.closePath(); c.fill(); c.lineWidth = l * 0.07; c.strokeStyle = "#1b1d20"; c.lineJoin = "round"; c.stroke();
    c.fillStyle = "#1b1d20"; c.beginPath(); c.moveTo(x + l * 0.06, y - l * 0.2); c.lineTo(x - l * 0.1, y + l * 0.1); c.lineTo(x + l * 0.02, y + l * 0.1); c.lineTo(x - l * 0.06, y + l * 0.34); c.lineTo(x + l * 0.12, y + l * 0.02); c.lineTo(x, y + l * 0.02); c.closePath(); c.fill(); };

  // =====================================================================
  // 1. CASCA: paredes (mureta de bloco + telha), colunas, tesouras, terças, telhado, lanternins e luminárias
  // =====================================================================
  const MURETA = 1200;
  [[LX, XC, Z0, 0], [LX, XC, Z1, PI], [LZ, X0, ZC, PI / 2], [LZ, X1, ZC, -PI / 2]].forEach(([comp, x, z, ry]) => {
    pl(comp, MURETA, M.bloco, x, MURETA / 2, z, 0, ry, 0, comp / 800, MURETA / 400);
    pl(comp, ALT - MURETA, M.telha, x, (ALT + MURETA) / 2, z, 0, ry, 0, comp / 1000, 1);
  });
  // rufo entre a mureta e a telha, em toda a volta
  cx(LX, 60, 50, M.terca, XC, MURETA, Z0 + 25); cx(LX, 60, 50, M.terca, XC, MURETA, Z1 - 25); cx(50, 60, LZ, M.terca, X0 + 25, MURETA, ZC); cx(50, 60, LZ, M.terca, X1 - 25, MURETA, ZC);

  const coluna = (x, z) => { cx(300, 5700, 300, M.estrutura, x, 2850, z); cx(420, 30, 420, M.terca, x, 15, z);                   // coluna e placa de base
    cx(340, 1000, 340, M.amarelo, x, 530, z); [300, 760].forEach((y) => cx(346, 130, 346, M.preto, x, y, z)); };               // proteção zebrada ao pé
  const PORTICOS = [-9000, -4500, 0, 4500, 9000];
  PORTICOS.forEach((x) => { const xi = Math.max(X0 + 150, Math.min(X1 - 150, x)); coluna(xi, Z0 + 150); coluna(xi, Z1 - 150); });
  [-1333, 3333].forEach((z) => { coluna(X0 + 150, z); coluna(X1 - 150, z); });
  // tesouras (banzos, montantes e diagonais) em cada pórtico
  const Y_BI = 5700, Y_BS = 6800, PASSO = LZ / 8, hT = Y_BS - Y_BI, compDiag = Math.hypot(PASSO, hT), angDiag = Math.atan2(hT, PASSO);
  PORTICOS.forEach((x) => { const xi = Math.max(X0 + 150, Math.min(X1 - 150, x));
    cx(140, 160, LZ - 300, M.estrutura, xi, Y_BI, ZC); cx(140, 160, LZ - 300, M.estrutura, xi, Y_BS, ZC);
    for (let k = 0; k <= 8; k++) cx(90, hT - 160, 90, M.estrutura, xi, (Y_BI + Y_BS) / 2, Math.max(Z0 + 195, Math.min(Z1 - 195, Z0 + k * PASSO)));
    for (let k = 0; k < 8; k++) cx(70, 70, compDiag - 120, M.estrutura, xi, (Y_BI + Y_BS) / 2, Z0 + (k + 0.5) * PASSO, k % 2 ? angDiag : -angDiag, 0, 0);
  });
  for (let k = 0; k < 8; k++) cx(LX, 130, 70, M.terca, XC, Y_BS + 145, Z0 + (k + 0.5) * PASSO);                               // terças
  pl(LX, LZ, M.deck, XC, ALT, ZC, PI / 2, 0, 0, LX / 1000, 1);                                                                 // telha da cobertura (vista por baixo)
  [-2500, 1000, 4500].forEach((z) => pl(LX - 600, 1150, M.ceu, XC, ALT - 8, z, PI / 2, 0, 0));                                // lanternins (telha translúcida)
  // luminárias industriais (high bay) penduradas das terças
  [-6750, -2250, 2250, 6750].forEach((x) => [-5125, -1625, 1875, 5375].forEach((z) => {      // sob as terças
    cil(10, 1180, M.preto, x, 6280, z, 0, 0, 0, 6); cil(230, 250, M.escuro, x, 5565, z, 0, 0, 0, 20, 95);
    por(new THREE.CircleGeometry(212, 20), M.lamp, x, 5438, z, PI / 2, 0, 0);
  }));

  // =====================================================================
  // 2. PISO: passarela de pedestres, guarda-corpo, área de paletes e zebrado da doca
  // =====================================================================
  const chao = (w, d, m, x, z, y = 1.5) => pl(w, d, m, x, y, z, -PI / 2, 0, 0);
  const ZP0 = 3300, ZP1 = 4500;                                                                                               // passarela ao longo do galpão
  chao(LX - 700, ZP1 - ZP0, M.verde, XC, (ZP0 + ZP1) / 2); chao(LX - 700, 100, M.faixa, XC, ZP0, 2.5); chao(LX - 700, 100, M.faixa, XC, ZP1, 2.5);
  for (let x = -7950; x <= -5550; x += 600) chao(300, ZP1 - ZP0 - 260, M.brancoPiso, x, (ZP0 + ZP1) / 2, 2.5);                 // faixa de pedestres em frente à doca
  // guarda-corpo tubular amarelo entre a passarela e a produção, com passagem em frente à célula
  const GC = 3120; [[X0 + 500, -1500], [1700, X1 - 500]].forEach(([a, b]) => { const n = Math.round((b - a) / 1500), dx = (b - a) / n;
    for (let i = 0; i <= n; i++) { cil(30, 1050, M.amarelo, a + i * dx, 525, GC); cx(130, 12, 130, M.preto, a + i * dx, 6, GC); }
    [540, 1030].forEach((y) => cil(24, b - a, M.amarelo, (a + b) / 2, y, GC, 0, 0, PI / 2)); });
  // área de paletes demarcada (contorno amarelo) ao lado do porta-paletes
  [[4300, -3400], [6100, -3400]].forEach(([x, z]) => { [[1500, 80, 0, -690], [1500, 80, 0, 690], [80, 1460, -710, 0], [80, 1460, 710, 0]].forEach(([w, d, ox, oz]) => chao(w, d, M.faixa, x + ox, z + oz, 2.5)); });
  pl(4400, 1700, M.zebra, -6750, 2, Z1 - 950, -PI / 2, 0, 0, 4400 / 700, 1700 / 700);                                          // zebrado em frente à doca

  // =====================================================================
  // 3. ESTAÇÃO ANTERIOR DA LINHA: é dela que as peças chegam à esteira da célula
  // =====================================================================
  { const xa = -3500, xb = -1150, xm = (xa + xb) / 2, L = xb - xa, W = 1120, Y_EST = 875;                                      // Y_EST = topo da correia da célula
    [[xa + 120, -W / 2 + 120], [xb - 120, -W / 2 + 120], [xa + 120, W / 2 - 120], [xb - 120, W / 2 - 120]].forEach(([x, z]) => { cil(45, 70, M.galv, x, 35, z); cil(18, 40, M.preto, x, 80, z, 0, 0, 0, 8); });
    cx(L, 740, W, M.maquina, xm, 470, 0);                                                    // corpo
    cx(L - 20, 30, W - 20, M.escuro, xm, 855, 0);
    cx(L, 640, W, M.escuro, xm, 1190, 0);                                                    // capota
    cx(L + 40, 56, W + 40, M.maquina, xm, 1538, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) pl(640, 430, M.vidro, xa + 420 + i * 740, 1200, s * (W / 2 + 1.5), 0, s > 0 ? 0 : PI, 0);      // janelas fumê dos dois lados
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cx(120, 26, 30, M.galv, xa + 420 + i * 740, 960, s * (W / 2 + 16));                             // puxadores das tampas
    for (let i = 0; i < 4; i++) cx(L / 4 - 40, 600, 8, M.painel, xa + L / 8 + i * (L / 4), 440, W / 2 + 2);                      // portas do corpo
    pl(170, 300, M.preto, xb + 1.5, Y_EST + 60, 0, 0, PI / 2, 0);                                                             // boca de saída
    // transportador de ligação até a entrada da célula
    const x1 = -905, xc = (xb + x1) / 2, cl = x1 - xb;
    cx(cl, 3, 216, M.preto, xc, Y_EST - 1.5, 0); cx(cl, 56, 30, M.galv, xc, Y_EST - 34, 125); cx(cl, 56, 30, M.galv, xc, Y_EST - 34, -125);
    [-1, 1].forEach((s) => { cx(30, Y_EST - 62, 30, M.galv, xc, (Y_EST - 62) / 2, s * 125); cx(90, 8, 90, M.terca, xc, 4, s * 125); }); cx(30, 30, 220, M.galv, xc, 300, 0);
    // IHM, emergência, chave geral e sinaleiro
    cx(380, 290, 70, M.escuro, xb - 420, 1255, W / 2 + 36);
    placa(330, 220, (c, w, h) => { c.fillStyle = "#0f2748"; c.fillRect(0, 0, w, h); c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h * 0.2); c.fillStyle = "#fff"; c.font = `bold ${h * 0.11}px Arial`; c.textBaseline = "middle"; c.fillText("LINHA 07 · MONTAGEM", w * 0.04, h * 0.1);
      c.fillStyle = "#39d353"; c.fillRect(w * 0.04, h * 0.27, w * 0.4, h * 0.16); c.fillStyle = "#06220e"; c.font = `bold ${h * 0.1}px Arial`; c.fillText("AUTOMÁTICO", w * 0.06, h * 0.35);
      c.fillStyle = "#cfe0f5"; c.font = `${h * 0.085}px Arial`; ["Receita  PCB-110x75", "Saída    esteira da célula 07", "Ar       6,1 bar"].forEach((l, i) => c.fillText(l, w * 0.04, h * (0.56 + i * 0.14))); }, xb - 420, 1262, W / 2 + 72, 0, 2, true);
    cil(34, 14, M.amarelo, xb - 160, 1180, W / 2 + 6, PI / 2); cil(24, 34, M.vermelho, xb - 160, 1180, W / 2 + 26, PI / 2);
    cx(100, 100, 12, M.amarelo, xb - 160, 620, W / 2 + 8); cil(28, 30, M.vermelho, xb - 160, 620, W / 2 + 24, PI / 2);
    cil(10, 260, M.galv, xb - 260, 1690, -W / 2 + 160, 0, 0, 0, 8); [[0xff2a1e, 1880], [0xffc400, 1838], [0x18c13c, 1796]].forEach(([cor, y], i) => cil(27, 38, i === 2 ? M.ledVerde : mat(cor, { roughness: 0.3 }), xb - 260, y, -W / 2 + 160, 0, 0, 0, 16)); cil(29, 10, M.preto, xb - 260, 1906, -W / 2 + 160);
    placa(1100, 170, (c, w, h) => { c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = `bold ${h * 0.42}px Arial`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("LINHA 07 · ESTAÇÃO DE MONTAGEM", w / 2, h * 0.54); }, xa + 760, 1420, W / 2 + 2.5, 0, 1);
    // exaustão: duto que sobe até a cobertura
    cil(110, ALT - 1566, M.galv, xa + 420, (ALT + 1566) / 2, -200, 0, 0, 0, 16); cil(125, 40, M.terca, xa + 420, 1590, -200, 0, 0, 0, 16); [3000, 4600].forEach((y) => cil(118, 30, M.terca, xa + 420, y, -200, 0, 0, 0, 16));
  }

  // =====================================================================
  // 4. UTILIDADES: quadros elétricos, eletrocalha e ar comprimido descendo até a célula
  // =====================================================================
  const Y_CALHA = 4300, ZQ = Z0 + 260;
  [[-7800, "QGBT-01", "QUADRO GERAL 380 V"], [-6950, "CCM-02", "MOTORES · LINHA 07"], [-6100, "QDL-03", "ILUMINAÇÃO E TOMADAS"]].forEach(([x, tag, txt]) => {
    cx(820, 100, 420, M.preto, x, 50, ZQ); cx(800, 2000, 400, M.painel, x, 1100, ZQ);
    placa(760, 1960, (c, w, h) => { c.fillStyle = "#c2c8cd"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8a9299"; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#1b2d44"; c.fillRect(w * 0.12, h * 0.07, w * 0.76, h * 0.09); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `bold ${h * 0.045}px Arial`; c.fillText(tag, w / 2, h * 0.103); c.fillStyle = "#1b2d44"; c.font = `${h * 0.024}px Arial`; c.fillText(txt, w / 2, h * 0.185);
      triangulo(c, w / 2, h * 0.3, h * 0.11); c.fillStyle = "#1b1d20"; c.font = `bold ${h * 0.022}px Arial`; c.fillText("PERIGO · RISCO DE CHOQUE ELÉTRICO", w / 2, h * 0.385);
      [["#22c55e", 0.3], ["#f5b400", 0.5], ["#c8281e", 0.7]].forEach(([cor, x2]) => { c.fillStyle = "#30363c"; c.beginPath(); c.arc(w * x2, h * 0.47, w * 0.052, 0, 7); c.fill(); c.fillStyle = cor; c.beginPath(); c.arc(w * x2, h * 0.47, w * 0.038, 0, 7); c.fill(); });
      c.fillStyle = "#2a2e33"; c.fillRect(w * 0.84, h * 0.5, w * 0.05, h * 0.11); c.fillStyle = "#8a9299"; for (let y = 0.74; y < 0.9; y += 0.022) c.fillRect(w * 0.2, h * y, w * 0.6, h * 0.008); }, x, 1100, ZQ + 201.5, 0, 0.35);
    cx(300, Y_CALHA - 2100, 60, M.galv, x, (Y_CALHA + 2100) / 2, Z0 + 110);                                                   // prumada de cabos
  });
  // eletrocalha: ao longo da parede do fundo e um ramal até a célula, com a descida até o armário do controlador do robô
  const calha = (comp, x, z, ry) => { cx(comp, 12, 300, M.galv, x, Y_CALHA, z, 0, ry, 0); [-1, 1].forEach((s) => { const d = s * 150; cx(comp, 80, 10, M.galv, x + (ry ? d : 0), Y_CALHA + 40, z + (ry ? 0 : d), 0, ry, 0); }); };
  calha(600 + 8300, (-8300 + 600) / 2, Z0 + 200, 0);
  for (let x = -8000; x <= 0; x += 2000) { cx(60, 60, 400, M.terca, x, Y_CALHA - 40, Z0 + 200); cx(60, 400, 12, M.terca, x, Y_CALHA - 200, Z0 + 8); }                   // mãos-francesas
  const XR = 450, ZD = -1010, Y_TERCA = Y_BS + 80, TERCAS = [0.5, 1.5, 2.5].map((k) => Z0 + k * PASSO);                      // ZD: onde a eletrocalha desce, sobre o armário do robô
  calha(ZD + 40 - (Z0 + 350), XR, (ZD + 40 + Z0 + 350) / 2, PI / 2);
  TERCAS.forEach((z) => { [-170, 170].forEach((d) => cil(8, Y_TERCA - Y_CALHA, M.terca, XR + d, (Y_TERCA + Y_CALHA) / 2, z, 0, 0, 0, 6)); cx(400, 30, 40, M.terca, XR, Y_CALHA - 22, z); });   // tirantes até as terças
  [-45, 45].forEach((d) => { cil(21, Y_CALHA - 700, M.galv, XR + d, (Y_CALHA + 700) / 2, ZD, 0, 0, 0, 10); cil(30, 34, M.terca, XR + d, 687, ZD, 0, 0, 0, 6); });   // descida: dois eletrodutos até o topo do armário do robô
  [1500, 2700, 3800].forEach((y) => cx(170, 30, 14, M.terca, XR, y, ZD + 24));                                               // abraçadeiras dos eletrodutos
  // ar comprimido: tubo azul na parede do fundo, ramal e descida com registro até a base da célula
  const Y_AR = 3900; cil(28, LX - 700, M.ar, XC, Y_AR, Z0 + 90, 0, 0, PI / 2);
  for (let x = -8000; x <= 8000; x += 2000) cx(40, 110, 100, M.terca, x, Y_AR, Z0 + 50);
  const XA = -1000, ZA = -700; cil(22, ZA - (Z0 + 90), M.ar, XA, Y_AR, (ZA + Z0 + 90) / 2, PI / 2); cil(34, 60, M.ar, XA, Y_AR, Z0 + 90, PI / 2); cil(30, 30, M.ar, XA, Y_AR, ZA, 0, 0, 0, 12);
  TERCAS.forEach((z) => cil(7, Y_TERCA - Y_AR, M.terca, XA, (Y_TERCA + Y_AR) / 2, z, 0, 0, 0, 6));
  cil(22, Y_AR - 1150, M.ar, XA, (Y_AR + 1150) / 2, ZA); cx(70, 90, 70, M.galv, XA, 1120, ZA); cx(150, 16, 26, M.amarelo, XA + 50, 1175, ZA); cil(16, 70, M.galv, XA, 1040, ZA, 0, 0, 0, 10);
  { const curva = new THREE.CatmullRomCurve3([[XA, 1005, ZA], [XA + 10, 800, ZA + 20], [XA + 110, 560, ZA + 120], [XA + 200, 520, ZA + 215]].map((p) => new THREE.Vector3(p[0], p[1], p[2]))); por(new THREE.TubeGeometry(curva, 18, 11, 8), M.ar, 0, 0, 0); cil(16, 30, M.galv, XA + 201, 520, ZA + 214, PI / 2, 0, 0, 10); }

  // =====================================================================
  // 5. PORTA-PALETES com caixas, paletes no piso e caixas plásticas
  // =====================================================================
  const palete = (x, y, z) => { cx(1200, 22, 1000, M.madeira, x, y + 133, z); [-1, 0, 1].forEach((s) => { cx(1200, 78, 100, M.madeira, x, y + 83, z + s * 440); cx(1200, 22, 100, M.madeira, x, y + 11, z + s * 440); }); cx(1200, 22, 1000, M.madeira, x, y + 33, z); };
  const carga = (x, y, z, tipo) => {
    if (tipo === 0) { cx(1100, 520, 900, M.papelao, x, y + 144 + 260, z); cx(1100, 520, 900, M.papelao, x, y + 144 + 782, z); }
    else if (tipo === 1) { [[-290, -230], [290, -230], [-290, 230], [290, 230]].forEach(([a, b]) => cx(540, 420, 430, M.papelao, x + a, y + 144 + 210, z + b)); [[-290, -230], [290, 230]].forEach(([a, b]) => cx(540, 420, 430, M.papelao, x + a, y + 144 + 632, z + b)); }
    else if (tipo === 2) { for (let n = 0; n < 3; n++) [[-300, 0], [300, 0]].forEach(([a]) => { cx(560, 250, 380, M.azulBin, x + a, y + 144 + 125 + n * 256, z - 220); cx(560, 250, 380, M.azulBin, x + a, y + 144 + 125 + n * 256, z + 220); }); }
    else cx(1100, 760, 900, M.papelao, x, y + 144 + 380, z);
  };
  { const ZRk = Z0 + 900, NIVEIS = [140, 1700, 3200], BAIAS = [1300, 4050, 6800];                                              // montantes em x = 1300, 4050 e 6800
    BAIAS.forEach((x) => { [-1, 1].forEach((s) => { cx(100, 4600, 80, M.azulRack, x, 2300, ZRk + s * 500); cx(150, 12, 130, M.preto, x, 6, ZRk + s * 500); });
      for (let y = 300; y < 4500; y += 700) cx(50, 40, 920, M.azulRack, x, y, ZRk); for (let y = 300; y < 3800; y += 1400) cx(40, 40, 1150, M.azulRack, x, y + 350, ZRk, 0.72, 0, 0);
      cx(180, 400, 1200, M.amarelo, x, 200, ZRk + 20); });                                                                    // protetor de montante
    for (let b = 0; b < 2; b++) NIVEIS.slice(1).concat([4400]).forEach((y) => [-1, 1].forEach((s) => cx(2750, 120, 50, M.laranja, (BAIAS[b] + BAIAS[b + 1]) / 2, y - 60, ZRk + s * 500)));
    let n = 0; for (let b = 0; b < 2; b++) NIVEIS.forEach((y, nv) => [-690, 690].forEach((dx) => { const x = (BAIAS[b] + BAIAS[b + 1]) / 2 + dx; n++; if (n === 5 || n === 10) return; palete(x, y - (nv ? 0 : 140), ZRk); carga(x, y - (nv ? 0 : 140), ZRk, n % 4); }));
  }
  [[4300, -3400, 1], [6100, -3400, 2]].forEach(([x, z, t]) => { palete(x, 0, z); carga(x, 0, z, t); });

  // =====================================================================
  // 6. PORTAS, EXTINTORES E SINALIZAÇÃO
  // =====================================================================
  // doca: porta de enrolar na parede da frente, com colunas de proteção
  placa(4000, 4500, (c, w, h) => { c.fillStyle = "#8b949c"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += h / 45) { const g = c.createLinearGradient(0, y, 0, y + h / 45); g.addColorStop(0, "#b3bbc2"); g.addColorStop(0.6, "#98a1a9"); g.addColorStop(1, "#6f7880"); c.fillStyle = g; c.fillRect(0, y, w, h / 45); }
    c.fillStyle = "#f2c200"; c.fillRect(0, h * 0.975, w, h * 0.025); c.fillStyle = "#1b1d20"; for (let x = 0; x < w; x += w / 14) c.fillRect(x, h * 0.975, w / 28, h * 0.025); }, -6750, 2250, Z1 - 6, PI, 0.12);
  cx(4300, 400, 200, M.escuro, -6750, 4700, Z1 - 100); [-1, 1].forEach((s) => { cx(160, 4500, 120, M.amarelo, -6750 + s * 2080, 2250, Z1 - 60); cil(90, 1000, M.amarelo, -6750 + s * 1900, 500, Z1 - 700, 0, 0, 0, 16); cil(92, 120, M.preto, -6750 + s * 1900, 700, Z1 - 700, 0, 0, 0, 16); });
  placa(1500, 260, (c, w, h) => { c.fillStyle = "#1b2d44"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = `bold ${h * 0.55}px Arial`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("DOCA 02 · EXPEDIÇÃO", w / 2, h * 0.54); }, -6750, 5150, Z1 - 8, PI, 0.5);
  // porta de pedestres e placa de saída
  placa(1800, 2300, (c, w, h) => { c.fillStyle = "#3c454e"; c.fillRect(0, 0, w, h); c.fillStyle = "#8c959d"; c.fillRect(w * 0.035, h * 0.03, w * 0.93, h * 0.97);
    [0.045, 0.505].forEach((a) => { const g = c.createLinearGradient(w * a, 0, w * (a + 0.45), 0); g.addColorStop(0, "#aab2b9"); g.addColorStop(0.5, "#b9c0c6"); g.addColorStop(1, "#a3abb2"); c.fillStyle = g; c.fillRect(w * a, h * 0.04, w * 0.45, h * 0.96);
      c.fillStyle = "#1b2633"; c.fillRect(w * (a + 0.13), h * 0.16, w * 0.19, h * 0.24); c.fillStyle = "#6f777e"; c.fillRect(w * a, h * 0.9, w * 0.45, h * 0.1); });
    c.fillStyle = "#30373e"; c.fillRect(w * 0.497, h * 0.04, w * 0.006, h * 0.96); c.fillStyle = "#d7dbde"; c.fillRect(w * 0.1, h * 0.55, w * 0.36, h * 0.022); c.fillRect(w * 0.54, h * 0.55, w * 0.36, h * 0.022); }, 2250, 1150, Z1 - 6, PI, 0.4);
  placa(620, 200, (c, w, h) => { c.fillStyle = "#0b7a3b"; c.fillRect(0, 0, w, h); c.strokeStyle = "#fff"; c.lineWidth = h * 0.05; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); c.fillStyle = "#fff"; c.font = `bold ${h * 0.6}px Arial`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("SAÍDA", w / 2, h * 0.54); }, 2250, 2520, Z1 - 6, PI, 1, true);
  // extintores nas colunas (com a placa de identificação) e a demarcação vermelha no piso
  [[0, Z0 + 310, 0], [-4500, Z0 + 310, 0], [0, Z1 - 310, PI], [4500, Z1 - 310, PI]].forEach(([x, z, ry]) => { const s = ry ? -1 : 1;
    cil(80, 460, M.vermelho, x, 1080, z + s * 75, 0, 0, 0, 16); cil(28, 90, M.preto, x, 1350, z + s * 75, 0, 0, 0, 10); cx(90, 30, 40, M.preto, x + 50, 1380, z + s * 75); cx(60, 300, 20, M.galv, x, 1100, z + s * 2);
    placa(300, 300, (c, w) => { c.fillStyle = "#c8201f"; c.fillRect(0, 0, w, w); c.strokeStyle = "#fff"; c.lineWidth = w * 0.04; c.strokeRect(w * 0.05, w * 0.05, w * 0.9, w * 0.9); c.fillStyle = "#fff"; c.fillRect(w * 0.42, w * 0.3, w * 0.2, w * 0.45); c.fillRect(w * 0.46, w * 0.2, w * 0.12, w * 0.1); c.fillRect(w * 0.3, w * 0.22, w * 0.2, w * 0.05); }, x, 1900, z + s * 3, ry, 1);
    chao(700, 700, M.vermelho, x, z + s * 300, 2.5); chao(560, 560, M.brancoPiso, x, z + s * 300, 3); chao(480, 480, M.vermelho, x, z + s * 300, 3.5); });
  // identificação da linha e faixa de segurança na parede do fundo; quadro de avisos de EPI junto à porta
  placa(5600, 760, (c, w, h) => { c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h); c.fillStyle = "#f2c200"; c.fillRect(0, h * 0.86, w, h * 0.14); c.fillStyle = "#fff"; c.textBaseline = "middle"; c.font = `bold ${h * 0.44}px Arial`; c.fillText("LINHA 07", w * 0.03, h * 0.42); c.font = `${h * 0.2}px Arial`; c.fillText("MONTAGEM · INSPEÇÃO POR SISTEMA DE VISÃO · PALETIZAÇÃO", w * 0.3, h * 0.44); }, -1500, 5000, Z0 + 4, 0, 0.3);
  placa(4200, 520, (c, w, h) => { c.fillStyle = "#0b7a3b"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `bold ${h * 0.46}px Arial`; c.fillText("SEGURANÇA EM PRIMEIRO LUGAR", w / 2, h * 0.54); }, 4050, 5200, Z0 + 4, 0, 0.3);
  placa(900, 1200, (c, w, h) => { c.fillStyle = "#f4f5f6"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1d4f91"; c.lineWidth = w * 0.03; c.strokeRect(w * 0.015, w * 0.015, w * 0.97, h - w * 0.03); c.fillStyle = "#1d4f91"; c.fillRect(0, 0, w, h * 0.16); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `bold ${h * 0.07}px Arial`; c.fillText("USO OBRIGATÓRIO", w / 2, h * 0.085);
    [["Óculos de segurança", 0.3], ["Protetor auricular", 0.52], ["Calçado de segurança", 0.74]].forEach(([t, y]) => { c.fillStyle = "#1d4f91"; c.beginPath(); c.arc(w * 0.2, h * y, w * 0.11, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(w * 0.2, h * y, w * 0.05, 0, 7); c.fill(); c.fillStyle = "#1b2d44"; c.textAlign = "left"; c.font = `bold ${h * 0.05}px Arial`; c.fillText(t, w * 0.36, h * y); });
    c.fillStyle = "#55606b"; c.font = `${h * 0.036}px Arial`; c.fillText("Área de produção · Linha 07", w * 0.08, h * 0.92); }, 3750, 1650, Z1 - 6, PI, 0.5);

  // ---------------- funde e entrega ----------------
  for (const [m, gs] of lotes) { const malha = new THREE.Mesh(mergeGeometries(gs, false), m); malha.castShadow = false; malha.receiveShadow = false; malha.matrixAutoUpdate = false; cena.add(malha); }
}
