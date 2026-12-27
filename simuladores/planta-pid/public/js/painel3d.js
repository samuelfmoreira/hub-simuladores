// Planta piloto de controle PID — O INTERIOR DO PAINEL, como num painel de comando de verdade.
// Placa de montagem laranja, canaletas com rasgos e tampa, trilhos DIN perfurados, disjuntor geral, DPS, minidisjuntores, fonte de 24 Vcc,
// switch de rede, inversor CFW500, disjuntor-motor, controlador de potência EPack, contator K2, relés de interface, réguas de bornes,
// barra de terra, fiação por cor (preto = força, vermelho = comando, azul = 24 Vcc e sinais, verde-amarelo = terra), anilhas,
// luminária, ventilador com filtro e, na porta, o verso dos indicadores e dos sinaleiros com o chicote em espiral.
// É ambientação: os componentes são genéricos de catálogo (sem modelo de fabricante), fora o CFW500 e o EPack. Escala: 1 unidade = 1 metro.
export function montarInteriorPainel(THREE, I, D3, K, { g, pf, PN, zi, zf, br, lampX, indX }) {
  const { m, malha, cx, cil, emZe, emXe, em } = K, V = (x, y, z) => new THREE.Vector3(x, y, z), S = (o) => new THREE.MeshStandardMaterial(o);
  const Y = (r) => PN.y0 + r, M = {
    laranja: S({ color: 0xe8771c, metalness: 0.15, roughness: 0.55 }), canal: S({ color: 0x8e969d, roughness: 0.75 }), canalEsc: S({ color: 0x23272b, roughness: 0.9 }), din: S({ color: 0xc9ced1, metalness: 0.8, roughness: 0.38 }),
    branco: S({ color: 0xeceeed, roughness: 0.5 }), cinza: S({ color: 0xb9bec2, roughness: 0.55 }), grafite: S({ color: 0x2b2f34, roughness: 0.5 }), preto: S({ color: 0x15181b, roughness: 0.5 }), azul: S({ color: 0x2a6fb5, roughness: 0.55 }),
    verm: S({ color: 0xc8281e, roughness: 0.5 }), verde: S({ color: 0x2f9e4f, roughness: 0.55 }), amarelo: S({ color: 0xf2d400, roughness: 0.6 }), vdAm: S({ color: 0x9bc51f, roughness: 0.6 }), cobre: I.M.cobre, inox: m.inox, laranjaAl: S({ color: 0xf08a00, roughness: 0.5 }),
  };
  const tag = (t, x, y, z, w = 0.026) => { const p = I.placa([t], w, 0.011, '#f2d400'); p.position.set(x, y, z); g.add(p); return p; };
  const paraf = (x, y, z, r = 0.0026) => g.add(em(emZe(cil(r, 0.0015, M.inox, 8)), x, y, z));
  const fioMat = {}, fio = (pts, cor, r = 0.0021, seg = 10) => { const mt = fioMat[cor] || (fioMat[cor] = S({ color: cor, roughness: 0.6 })); g.add(D3.conduite(pts, r, mt, seg)); };
  /** fio saindo de um borne (x, y, z) e entrando na canaleta em yC, com uma barriga para a frente e a anilha branca de identificação */
  const liga = (x, y, yC, cor, z = zi + 0.05, r = 0.0021) => { const s2 = Math.sign(yC - y); fio([V(x, y, z), V(x, y + s2 * 0.012, z + 0.012), V(x, yC - s2 * 0.012, zi + 0.058), V(x, yC, zi + 0.04)], cor, r); g.add(em(cil(r * 1.5, 0.006, M.branco, 8), x, y + s2 * 0.006, z + 0.006)); };

  // ---------------------------------------------------------------- placa de montagem, canaletas e trilhos
  g.add(cx(PN.w - 0.07, PN.h - 0.1, 0.003, M.laranja, 0, Y(0.65), zi - 0.004));
  for (const [x, y] of [[-0.34, 1.21], [0.34, 1.21], [-0.34, 0.09], [0.34, 0.09]]) g.add(em(emZe(cil(0.007, 0.006, M.inox, 6)), x, Y(y), zi));          // parafusos da placa
  const CH = [1.02, 0.6, 0.31], CV = 0.325, slotsH = (L) => { const n = Math.floor(L / 0.0125), geo = new THREE.BoxGeometry(0.0045, 0.022, 0.002); return [n, geo]; };
  function canaleta(x, y, L, vert) {                                                                                                                        // 40 × 60 mm, cinza, com os rasgos (pente) e a tampa lisa
    const w = 0.04, d = 0.06; g.add(cx(vert ? w : L, vert ? L : w, d, M.canal, x, y, zi + d / 2), cx(vert ? w + 0.003 : L, vert ? L : w + 0.003, 0.003, M.canal, x, y, zi + d + 0.0015));
    const [n, geo] = slotsH(L), im = new THREE.InstancedMesh(geo, M.canalEsc, n * 2), o = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < n; i++) for (const s2 of [-1, 1]) { const t = -L / 2 + (i + 0.5) * (L / n); if (vert) { o.position.set(x + s2 * (w / 2 + 0.0004), y + t, zi + d * 0.6); o.rotation.set(0, Math.PI / 2, Math.PI / 2); } else { o.position.set(x + t, y + s2 * (w / 2 + 0.0004), zi + d * 0.6); o.rotation.set(Math.PI / 2, 0, 0); } o.updateMatrix(); im.setMatrixAt(k++, o.matrix); }
    g.add(im);
  }
  for (const y of CH) canaleta(0, Y(y), 2 * CV - 0.04, false); for (const sx of [-1, 1]) canaleta(sx * CV, Y(0.665), 1.06, true);
  function trilho(x0, x1, y) { const L = x1 - x0; g.add(cx(L, 0.035, 0.0015, M.din, (x0 + x1) / 2, y, zi + 0.0075), cx(L, 0.025, 0.0075, M.din, (x0 + x1) / 2, y, zi + 0.00375)); const n = Math.floor(L / 0.025), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, 0.0062, 0.0006), M.canalEsc, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(x0 + (i + 0.5) * (L / n), y, zi + 0.0084); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } g.add(im); }
  const RA = Y(1.13), RB = Y(0.82), RC = Y(0.455), ZD = zi + 0.0085;                                                                                         // trilhos: proteção, potência e bornes
  trilho(-0.29, 0.29, RA); trilho(-0.11, 0.29, RB); trilho(-0.29, 0.29, RC);

  // ---------------------------------------------------------------- componentes de trilho
  /** minidisjuntor de n polos (17,8 mm por polo): corpo em degrau, alavanca preta, janelas dos bornes e a faixa da curva */
  function mini(x, y, n, nome, curva = 'C10') { const w = 0.0178 * n; g.add(cx(w, 0.085, 0.044, M.branco, x, y, ZD + 0.022), cx(w, 0.045, 0.022, M.branco, x, y, ZD + 0.055), cx(w - 0.006, 0.012, 0.014, M.preto, x, y + 0.004, ZD + 0.071), cx(w - 0.002, 0.006, 0.0006, M.verde, x, y - 0.013, ZD + 0.0662));
    for (let i = 0; i < n; i++) { const xx = x - w / 2 + 0.0089 + i * 0.0178; for (const s2 of [-1, 1]) { g.add(cx(0.011, 0.01, 0.002, M.canalEsc, xx, y + s2 * 0.035, ZD + 0.0445)); paraf(xx, y + s2 * 0.035, ZD + 0.046, 0.003); } if (i) g.add(cx(0.0004, 0.085, 0.045, M.cinza, xx - 0.0089, y, ZD + 0.0225)); }
    const p = I.placa([curva], Math.min(0.016, w - 0.003), 0.007, '#eceeed'); p.position.set(x, y - 0.006, ZD + 0.0663); g.add(p); tag(nome, x, y + 0.052, ZD + 0.03, Math.max(0.018, w - 0.004)); return { x, w, y }; }
  // disjuntor geral em caixa moldada (Q0), com a alavanca
  g.add(cx(0.075, 0.13, 0.068, M.grafite, -0.235, RA - 0.012, zi + 0.034), cx(0.06, 0.06, 0.012, M.cinza, -0.235, RA - 0.012, zi + 0.074), cx(0.014, 0.03, 0.02, M.preto, -0.235, RA - 0.004, zi + 0.086));
  for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) { g.add(cx(0.017, 0.016, 0.03, M.canalEsc, -0.258 + i * 0.023, RA - 0.012 + s2 * 0.056, zi + 0.045)); paraf(-0.258 + i * 0.023, RA - 0.012 + s2 * 0.056, zi + 0.0605, 0.004); }
  { const p = I.placa(['Q0 · GERAL', '3P 40 A'], 0.05, 0.02, '#eceeed'); p.position.set(-0.235, RA - 0.05, zi + 0.0685); g.add(p); tag('Q0', -0.235, RA + 0.062, zi + 0.03); }
  // DPS (4 módulos, com a janela de estado verde), minidisjuntores, fonte, switch
  for (let i = 0; i < 4; i++) { const x = -0.165 + i * 0.0178; g.add(cx(0.0172, 0.09, 0.066, i < 3 ? M.branco : M.cinza, x, RA, ZD + 0.033), cx(0.008, 0.008, 0.001, M.verde, x, RA + 0.012, ZD + 0.0665), cx(0.012, 0.03, 0.001, M.verm, x, RA - 0.012, ZD + 0.0665)); for (const s2 of [-1, 1]) paraf(x, RA + s2 * 0.037, ZD + 0.03, 0.003); }
  tag('DPS', -0.138, RA + 0.052, ZD + 0.03, 0.03);
  const F1 = mini(-0.07, RA, 3, 'Q2', 'C25'), F2 = mini(-0.02, RA, 2, 'F1', 'C6'), F3 = mini(0.02, RA, 1, 'F2', 'C2'), F4 = mini(0.042, RA, 1, 'F3', 'C2');
  // fonte chaveada 24 Vcc
  { const x = 0.125, gx = new THREE.Group(); gx.position.set(x, RA - 0.005, ZD); g.add(gx); gx.add(cx(0.055, 0.125, 0.11, S({ color: 0xd3d7da, metalness: 0.55, roughness: 0.42 }), 0, 0, 0.055), cx(0.055, 0.09, 0.002, S({ color: 0x3a4046, roughness: 0.5 }), 0, 0, 0.111));
    for (let i = 0; i < 9; i++) gx.add(cx(0.0006, 0.07, 0.07, M.canalEsc, 0.0279, 0.02 - i * 0.008 + 0.012, 0.055), cx(0.04, 0.0015, 0.0006, M.canalEsc, 0, 0.03 - i * 0.0055, 0.1122));
    for (const [yy, n, cor] of [[0.052, 3, M.verde], [-0.052, 4, M.verde]]) { gx.add(cx(0.007 * n + 0.004, 0.014, 0.016, cor, 0, yy, 0.103)); for (let i = 0; i < n; i++) gx.add(em(emZe(cil(0.0023, 0.001, M.inox, 8)), -0.0035 * (n - 1) + i * 0.007, yy, 0.1115)); }
    gx.add(em(D3.led(0.0022, 0x2dff6e), 0.016, -0.03, 0.1125), em(emZe(cil(0.0028, 0.002, M.azul, 10)), 0.004, -0.03, 0.112)); D3.acende(gx.children[gx.children.length - 2], 'verde');
    const p = I.placa(['G1 · 24 Vcc 5 A', 'IN 100–240 Vca'], 0.045, 0.018, '#eceeed'); p.position.set(0, -0.008, 0.1124); gx.add(p); tag('G1', x, RA + 0.068, ZD + 0.03); }
  // switch industrial de 5 portas
  const sw = new THREE.Group(); sw.position.set(0.215, RA - 0.005, ZD); g.add(sw);
  { sw.add(cx(0.035, 0.115, 0.09, S({ color: 0x24292e, metalness: 0.4, roughness: 0.45 }), 0, 0, 0.045), cx(0.035, 0.016, 0.002, M.laranjaAl, 0, 0.049, 0.0912));
    for (let i = 0; i < 5; i++) { sw.add(cx(0.015, 0.0125, 0.004, M.din, 0.004, 0.03 - i * 0.0175, 0.0905), cx(0.011, 0.008, 0.0042, M.preto, 0.004, 0.03 - i * 0.0175, 0.0906)); const l = em(D3.led(0.0012), -0.011, 0.034 - i * 0.0175, 0.0915); sw.add(l); D3.acende(l, i < 2 ? 'verde' : 'apagado'); const l2 = em(D3.led(0.0012), -0.011, 0.027 - i * 0.0175, 0.0915); sw.add(l2); D3.acende(l2, i < 2 ? 'laranja' : 'apagado'); }
    sw.add(cx(0.018, 0.012, 0.012, M.verde, 0.004, 0.0635, 0.06)); const p = I.placa(['SW1', 'EtherNet'], 0.028, 0.014, '#eceeed'); p.position.set(0, -0.049, 0.0912); sw.add(p); tag('SW1', 0.215, RA + 0.068, ZD + 0.03); }
  // termostato do painel (botão azul) e tomada de serviço
  g.add(cx(0.03, 0.06, 0.04, M.cinza, 0.268, RA, ZD + 0.02), em(emZe(cil(0.011, 0.004, M.azul, 20)), 0.268, RA + 0.004, ZD + 0.042)); tag('B9', 0.268, RA + 0.04, ZD + 0.02, 0.02);

  // ---------------------------------------------------------------- fileira de potência: CFW500, disjuntor-motor, EPack, contator K2
  const inv = new THREE.Group(); inv.position.set(-0.2, Y(0.815), zi); g.add(inv);
  { const c5 = D3.cfw500((R) => R.inv.hmi); inv.add(c5.g); tag('SC-01', -0.2, Y(0.815) + 0.104, zi + 0.012, 0.034); }
  // disjuntor-motor Q1: corpo cinza-escuro, botão rotativo, ajuste de corrente
  { const x = -0.075, y = RB; g.add(cx(0.045, 0.092, 0.072, M.grafite, x, y, ZD + 0.036), cx(0.045, 0.05, 0.012, S({ color: 0xd7dadc, roughness: 0.5 }), x, y + 0.004, ZD + 0.078), em(emZe(cil(0.012, 0.012, M.preto, 24)), x, y + 0.01, ZD + 0.09), cx(0.004, 0.02, 0.004, M.branco, x, y + 0.012, ZD + 0.097), em(emZe(cil(0.006, 0.003, M.azul, 16)), x - 0.01, y - 0.012, ZD + 0.0855), cx(0.008, 0.004, 0.002, M.verm, x + 0.011, y - 0.012, ZD + 0.085));
    for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) { g.add(cx(0.011, 0.012, 0.02, M.canalEsc, x - 0.014 + i * 0.014, y + s2 * 0.04, ZD + 0.05)); paraf(x - 0.014 + i * 0.014, y + s2 * 0.04, ZD + 0.0605, 0.0032); }
    const p = I.placa(['2,5–4 A'], 0.022, 0.007, '#eceeed'); p.position.set(x + 0.004, y - 0.023, ZD + 0.0843); g.add(p); tag('Q1', x, y + 0.056, ZD + 0.03); }
  const ty = new THREE.Group(); ty.position.set(0.04, Y(0.8), zi); g.add(ty);
  const epack = D3.epack((R) => ({ num: Math.round(R.inst.campo.TY.v.dem * 100) + ' %', alfa: R.k2 ? br(R.pot, 1) + ' kW' : 'K2 aberto' })); ty.add(epack.g); tag('TY-01', 0.04, Y(0.8) + 0.104, zi + 0.012, 0.034);
  // contator K2 (32 A): base, câmara, placa de identificação, o indicador que afunda quando fecha, bobina A1/A2
  const k2g = new THREE.Group(); k2g.position.set(0.135, RB, ZD); g.add(k2g);
  k2g.add(cx(0.045, 0.078, 0.06, M.grafite, 0, 0, 0.03), cx(0.045, 0.05, 0.03, S({ color: 0x3a3f45, roughness: 0.5 }), 0, 0, 0.073), cx(0.034, 0.016, 0.001, M.branco, 0, 0.008, 0.0886), cx(0.045, 0.008, 0.012, M.cinza, 0, 0.043, 0.03));
  for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) { k2g.add(cx(0.011, 0.012, 0.016, M.canalEsc, -0.014 + i * 0.014, s2 * 0.033, 0.055)); k2g.add(em(emZe(cil(0.0032, 0.0015, M.inox, 8)), -0.014 + i * 0.014, s2 * 0.033, 0.0635)); }
  const k2 = cx(0.012, 0.01, 0.006, M.preto, 0, -0.01, 0.091); k2g.add(k2); { const p = I.placa(['K2', '32 A · 24 Vcc'], 0.03, 0.012, '#eceeed'); p.position.set(0, 0.008, 0.0888); k2g.add(p); tag('K2', 0.135, RB + 0.05, ZD + 0.03); }
  // supressor da bobina e relé de sobrecarga não existem aqui: a carga é resistiva e o EPack limita a corrente
  // fusíveis ultrarrápidos do EPack (porta-fusível seccionável de 3 polos)
  for (let i = 0; i < 3; i++) { const x = 0.205 + i * 0.027; g.add(cx(0.026, 0.085, 0.06, M.cinza, x, RB, ZD + 0.03), cx(0.018, 0.05, 0.018, M.branco, x, RB + 0.002, ZD + 0.069), cx(0.012, 0.008, 0.003, M.canalEsc, x, RB + 0.02, ZD + 0.079)); for (const s2 of [-1, 1]) paraf(x, RB + s2 * 0.036, ZD + 0.0605, 0.0032); }
  tag('F10', 0.232, RB + 0.052, ZD + 0.03);

  // ---------------------------------------------------------------- fileira de bornes: relés de interface, X1 (sinais), X2 (força), terra
  let xb = -0.285; const fim = () => { g.add(cx(0.008, 0.045, 0.03, M.cinza, xb + 0.004, RC, ZD + 0.02), em(emZe(cil(0.0022, 0.002, M.inox, 8)), xb + 0.004, RC, ZD + 0.036)); xb += 0.0085; };
  const borne = (n, w, mat, h = 0.048, d = 0.042, nome, cor2) => { const x0 = xb; for (let i = 0; i < n; i++) { const x = xb + w / 2; g.add(cx(w - 0.0005, h, d, cor2 && i % 2 ? cor2 : mat, x, RC, ZD + d / 2), cx(w - 0.0015, 0.007, 0.0008, M.branco, x, RC, ZD + d + 0.0004)); for (const s2 of [-1, 1]) g.add(em(emZe(cil(Math.min(0.0022, w * 0.34), 0.001, M.inox, 6)), x, RC + s2 * h * 0.3, ZD + d * 0.86)); xb += w; } if (nome) tag(nome, (x0 + xb) / 2, RC + h / 2 + 0.009, ZD + 0.02, 0.03); return [x0, xb]; };
  fim(); // relés de interface finos (6,2 mm) com LED
  { const x0 = xb; for (let i = 0; i < 6; i++) { const x = xb + 0.0031; g.add(cx(0.0058, 0.08, 0.07, M.cinza, x, RC + 0.006, ZD + 0.035), cx(0.0052, 0.03, 0.02, S({ color: 0x1d6fb5, transparent: true, opacity: 0.75, roughness: 0.3 }), x, RC + 0.012, ZD + 0.078), cx(0.004, 0.006, 0.002, M.laranjaAl, x, RC - 0.012, ZD + 0.0705)); const l = em(D3.led(0.0011), x, RC - 0.022, ZD + 0.0705); g.add(l); D3.acende(l, i === 0 || i === 3 ? 'verde' : 'apagado'); xb += 0.0062; } tag('K10…K15', (x0 + xb) / 2, RC + 0.056, ZD + 0.03, 0.04); }
  fim(); const X1 = borne(28, 0.0052, M.cinza, 0.048, 0.042, 'X1 · campo', M.azul); fim(); const XP = borne(4, 0.0062, M.vdAm, 0.048, 0.042); fim();
  xb += 0.012; fim(); const X2 = borne(9, 0.0102, M.cinza, 0.052, 0.048, 'X2 · força'); borne(2, 0.0102, M.vdAm, 0.052, 0.048); fim();
  // barra de terra (PE) com os parafusos e a identificação
  g.add(cx(0.5, 0.02, 0.005, M.cobre, 0, Y(0.2), zi + 0.012)); for (const x of [-0.24, 0.24]) g.add(cx(0.012, 0.02, 0.012, M.verm, x, Y(0.2), zi + 0.006)); for (let i = 0; i < 12; i++) { g.add(em(emZe(cil(0.0045, 0.004, M.inox, 6)), -0.22 + i * 0.04, Y(0.2), zi + 0.0165)); }
  { const p = I.placa(['PE'], 0.03, 0.014, '#2f9e4f'); p.position.set(0.275, Y(0.2), zi + 0.004); g.add(p); }

  // ---------------------------------------------------------------- fiação
  const Pt = 0x15181b, Vm = 0xc8281e, Az = 0x1f5fae, VA = 0x9bc51f, Br = 0xdfe2e4, yA = Y(CH[0]) + 0.02, yAb = Y(CH[0]) - 0.02, yB = Y(CH[1]) + 0.02, yBb = Y(CH[1]) - 0.02, yC = Y(CH[2]) + 0.02;
  for (let i = 0; i < 3; i++) { liga(-0.258 + i * 0.023, RA - 0.012 - 0.066, yA, Pt, zi + 0.05, 0.0032); fio([V(-0.258 + i * 0.023, RA + 0.05, zi + 0.05), V(-0.262 + i * 0.023, RA + 0.085, zi + 0.06), V(-0.3 + i * 0.006, Y(1.24), zi + 0.05)], Pt, 0.0034); }      // Q0: entrada por cima, saída para a canaleta
  for (let i = 0; i < 4; i++) liga(-0.165 + i * 0.0178, RA - 0.045, yA, i < 3 ? Pt : Az);
  for (const f of [F1, F2, F3, F4]) { const n = Math.round(f.w / 0.0178); for (let i = 0; i < n; i++) { const x = f.x - f.w / 2 + 0.0089 + i * 0.0178; liga(x, RA - 0.0425, yA, f === F1 || f === F2 ? Pt : Vm, ZD + 0.044); fio([V(x, RA + 0.0425, ZD + 0.044), V(x, RA + 0.06, ZD + 0.05), V(x, RA + 0.075, ZD + 0.02)], Pt); } }
  g.add(cx(0.2, 0.012, 0.004, M.cobre, -0.035, RA + 0.078, ZD + 0.018));                                                                                    // barramento pente de alimentação dos disjuntores
  for (let i = 0; i < 4; i++) liga(0.125 - 0.0105 + i * 0.007, RA - 0.005 - 0.06, yA, i < 2 ? Vm : Az, ZD + 0.103);
  for (let i = 0; i < 3; i++) liga(0.125 - 0.007 + i * 0.007, RA - 0.005 + 0.06, RA + 0.1, i === 2 ? VA : Pt, ZD + 0.103);
  // CFW500: rede em cima (cabo azul do switch), força em cima e embaixo, terra
  fio([V(0.219, RA - 0.005 + 0.03, ZD + 0.094), V(0.23, RA - 0.02, ZD + 0.12), V(0.25, yA - 0.03, zi + 0.08), V(0.27, yA - 0.018, zi + 0.045)], Az, 0.0028, 16);
  fio([V(-0.184, Y(0.815) + 0.097, zi + 0.1), V(-0.184, Y(0.815) + 0.13, zi + 0.115), V(-0.19, yAb - 0.02, zi + 0.09), V(-0.195, yAb, zi + 0.045)], Az, 0.0028, 14); g.add(cx(0.012, 0.012, 0.014, S({ color: 0xd8dde0, transparent: true, opacity: 0.7, roughness: 0.3 }), -0.184, Y(0.815) + 0.1, zi + 0.1));   // plugue RJ45
  for (let i = 0; i < 3; i++) { liga(-0.228 + i * 0.008, Y(0.815) + 0.09, yAb, Pt, zi + 0.06, 0.0026); liga(-0.215 + i * 0.01, Y(0.815) - 0.098, yB, Pt, zi + 0.1, 0.0026); } liga(-0.18, Y(0.815) - 0.098, yB, VA, zi + 0.1, 0.0026);
  for (let i = 0; i < 6; i++) liga(-0.168 + i * 0.0045, Y(0.815) - 0.098, yB, i % 2 ? Az : Vm, zi + 0.085, 0.0014);                                           // comando do inversor (módulo plug-in)
  for (let i = 0; i < 3; i++) { liga(-0.089 + i * 0.014, RB + 0.046, yAb, Pt, ZD + 0.05, 0.0026); liga(-0.089 + i * 0.014, RB - 0.046, yB, Pt, ZD + 0.05, 0.0026); }
  for (let i = 0; i < 3; i++) { liga(0.025 + i * 0.012, Y(0.8) + 0.093, yAb, Pt, zi + 0.06, 0.003); liga(0.025 + i * 0.012, Y(0.8) - 0.093, yB, Pt, zi + 0.06, 0.003); } liga(0.062, Y(0.8) - 0.093, yB, Az, zi + 0.06, 0.0014); liga(0.066, Y(0.8) - 0.093, yB, Br, zi + 0.06, 0.0014);
  for (let i = 0; i < 3; i++) { liga(0.121 + i * 0.014, RB + 0.039, yAb, Pt, ZD + 0.055, 0.003); liga(0.121 + i * 0.014, RB - 0.039, yB, Pt, ZD + 0.055, 0.003); liga(0.205 + i * 0.027, RB + 0.042, yAb, Pt, ZD + 0.05, 0.003); liga(0.205 + i * 0.027, RB - 0.042, yB, Pt, ZD + 0.05, 0.003); } liga(0.15, RB + 0.043, yAb, Vm, ZD + 0.03, 0.0014);
  // bornes: por cima entram os fios do painel (da canaleta do meio), por baixo saem os cabos de campo (para a canaleta de baixo)
  for (let x = X1[0] + 0.0026, i = 0; x < X1[1]; x += 0.0052, i++) { liga(x, RC + 0.022, yBb, i % 2 ? Az : Br, ZD + 0.03, 0.0012); liga(x, RC - 0.022, yC, i % 2 ? Az : Br, ZD + 0.03, 0.0012); }
  for (let x = XP[0] + 0.0031; x < XP[1]; x += 0.0062) liga(x, RC - 0.022, Y(0.2) + 0.012, VA, ZD + 0.03, 0.0016);
  for (let x = X2[0] + 0.0051, i = 0; x < X2[1]; x += 0.0102, i++) { liga(x, RC + 0.024, yBb, Pt, ZD + 0.034, 0.0028); liga(x, RC - 0.024, yC, Pt, ZD + 0.034, 0.0028); }
  for (let i = 0; i < 6; i++) { const x = -0.2765 + 0.0031 + i * 0.0062; liga(x, RC + 0.044, yBb, Vm, ZD + 0.04, 0.0012); liga(x, RC - 0.032, yC, Az, ZD + 0.04, 0.0012); }
  for (const x of [-0.2, -0.1, 0.06, 0.2]) fio([V(x, Y(0.2) + 0.006, zi + 0.017), V(x + 0.01, Y(0.25), zi + 0.04), V(x, Y(CH[2]) - 0.02, zi + 0.04)], VA, 0.003);
  // cabos de campo entrando por baixo: cabo do motor (preto, 4 vias), cabo do aquecedor, multicabos de sinal (cinza) e a alimentação
  const cabo = (x, cor, r) => { g.add(em(cil(r, Y(CH[2]) - 0.02 - PN.y0, S({ color: cor, roughness: 0.7 }), 12), x, (Y(CH[2]) - 0.02 + PN.y0) / 2, zi + 0.05), em(cil(r + 0.0025, 0.012, M.preto, 12), x, Y(0.13), zi + 0.05)); };
  cabo(-0.24, 0x1b1e21, 0.009); cabo(-0.12, 0x1b1e21, 0.008); cabo(0, 0x70777d, 0.007); cabo(0.12, 0x70777d, 0.007); cabo(0.24, 0x1f5fae, 0.0045);
  g.add(cx(0.62, 0.02, 0.02, M.din, 0, Y(0.13), zi + 0.012));                                                                                                // perfil de ancoragem dos cabos
  // luminária de LED no teto, com o interruptor de porta; ventilador com filtro na lateral direita e a grelha de saída na esquerda
  { const luz = new THREE.PointLight(0xfff4e0, 0.75, 2.2, 1.4); luz.position.set(0, Y(1.2), 0.04); g.add(luz, cx(0.42, 0.014, 0.03, S({ color: 0xe8eaea, roughness: 0.4 }), 0, Y(1.275), 0.03), cx(0.38, 0.004, 0.022, new THREE.MeshBasicMaterial({ color: 0xfff6e0 }), 0, Y(1.266), 0.03)); }
  for (const [sx, y] of [[1, 0.3], [-1, 1.05]]) { const x = sx * (PN.w / 2); g.add(cx(0.012, 0.15, 0.15, M.branco, x + sx * 0.006, Y(y), 0)); for (let i = 0; i < 9; i++) { const a = cx(0.016, 0.004, 0.135, M.cinza, x + sx * 0.012, Y(y) + 0.058 - i * 0.0145, 0); a.rotation.z = sx * 0.5; g.add(a); }
    if (sx > 0) { g.add(cx(0.04, 0.12, 0.12, M.preto, x - 0.024, Y(y), 0), em(emXe(cil(0.052, 0.012, M.grafite, 24)), x - 0.046, Y(y), 0)); } }

  // ---------------------------------------------------------------- por dentro da porta: verso dos indicadores e dos sinaleiros, chicote, aterramento
  const zp = zf - 0.015;                                                                                                                                     // face interna da folha
  for (const x of indX) { pf.add(cx(0.092, 0.045, 0.075, M.preto, x, Y(1.08), zp - 0.0375), cx(0.07, 0.014, 0.012, M.verde, x, Y(1.08) - 0.012, zp - 0.079)); for (const s2 of [-1, 1]) pf.add(cx(0.004, 0.06, 0.02, M.din, x + s2 * 0.048, Y(1.08), zp - 0.01)); }
  for (const x of lampX) { pf.add(em(emZe(cil(0.0145, 0.03, M.preto, 20)), x, Y(0.92), zp - 0.015), cx(0.03, 0.03, 0.022, M.cinza, x, Y(0.92), zp - 0.041), cx(0.012, 0.03, 0.02, x > 0.25 ? M.verm : M.verde, x, Y(0.92), zp - 0.062)); pf.add(em(emZe(cil(0.019, 0.004, M.din, 6)), x, Y(0.92), zp - 0.002)); }
  { const mt = S({ color: 0x2a2d30, roughness: 0.75 }), pts = [V(0.3, Y(0.92), zp - 0.075), V(0.2, Y(0.975), zp - 0.07), V(0, Y(0.99), zp - 0.07), V(-0.2, Y(0.985), zp - 0.07), V(-0.3, Y(0.96), zp - 0.06), V(-0.36, Y(0.85), zp - 0.03), V(-0.378, Y(0.75), zp - 0.016)]; pf.add(D3.conduite(pts, 0.011, mt, 40));
    for (const x of indX) pf.add(D3.conduite([V(x, Y(1.068), zp - 0.085), V(x, Y(1.03), zp - 0.08), V(x - 0.01, Y(0.992), zp - 0.07)], 0.005, mt, 8));
    for (let i = 0; i < 7; i++) { const t = i / 6; pf.add(cx(0.03, 0.006, 0.004, M.preto, 0.26 - t * 0.52, Y(0.972 + Math.sin(t * Math.PI) * 0.018), zp - 0.058)); }                                   // abraçadeiras com base adesiva
    g.add(D3.conduite([V(-PN.w / 2 + 0.014, Y(0.74), zf - 0.012), V(-PN.w / 2 + 0.016, Y(0.72), 0.06), V(-PN.w / 2 + 0.03, Y(0.7), -0.02), V(-CV, Y(0.69), zi + 0.066)], 0.008, mt, 20));                    // o chicote passa da porta para a canaleta
    pf.add(D3.conduite([V(-0.33, Y(0.3), zp - 0.004), V(-0.37, Y(0.27), zp - 0.03), V(-0.385, Y(0.25), zp - 0.06)], 0.004, M.vdAm, 10), em(emZe(cil(0.006, 0.004, M.inox, 6)), -0.33, Y(0.3), zp - 0.003)); }  // cordoalha de aterramento da porta
  // perfis de reforço da porta e a bolsa porta-documentos com o diagrama
  for (const y of [0.2, 0.78]) pf.add(cx(PN.w - 0.14, 0.03, 0.014, S({ color: 0xcfd3d0, metalness: 0.3, roughness: 0.5 }), 0, Y(y), zp - 0.007));
  pf.add(cx(0.25, 0.32, 0.022, S({ color: 0x33383d, roughness: 0.7 }), 0.08, Y(0.5), zp - 0.011), cx(0.21, 0.29, 0.004, S({ color: 0xf4f4ee, roughness: 0.85 }), 0.08, Y(0.52), zp - 0.024));
  { const p = I.placa(['DIAGRAMA ELÉTRICO', 'Planta piloto PID · fl. 1/12'], 0.17, 0.05, '#f4f4ee'); p.rotation.y = Math.PI; p.position.set(0.08, Y(0.58), zp - 0.0265); pf.add(p); }
  return { inv, ty, k2, epack, sw };
}
