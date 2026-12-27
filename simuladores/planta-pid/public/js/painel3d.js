// Planta piloto de controle PID — O INTERIOR DO PAINEL, como num painel de comando de verdade.
// Placa de montagem laranja, canaletas com rasgos e tampa, trilhos DIN perfurados, disjuntor geral, DPS, minidisjuntores, fonte de 24 Vcc,
// switch de rede, inversor CFW500, disjuntor-motor, controlador de potência EPack, contator K2, relés de interface, réguas de bornes,
// barra de terra, fiação por cor (preto = força, vermelho = comando, azul = 24 Vcc e sinais, verde-amarelo = terra), anilhas,
// luminária, ventilador com filtro e, na porta, o verso dos indicadores e dos sinaleiros com o chicote em espiral.
// O PAINEL FUNCIONA: Q0, Q1, Q2, F1, F2, F3 e F10 ligam e desligam no clique (as consequências estão em src/painel.js), as lâmpadas dos relés, da fonte e do
// switch seguem o estado, as teclas do CFW500 e do EPack são de apertar e cada ponto de medição do multímetro tem um lugar aqui (pontos).
// Modelos: CFW500, EPack-1PH, disjuntor-motor WEG MPW18 (45 × 97 × 77 mm) com bobina URMP e contator WEG CWB32 (45 mm de largura). Os demais são genéricos. Escala: 1 unidade = 1 metro.
export function montarInteriorPainel(THREE, I, D3, K, { g, pf, PN, zi, zf, br, lampX, indX }) {
  const { m, malha, cx, cil, emZe, emXe, em } = K, V = (x, y, z) => new THREE.Vector3(x, y, z), S = (o) => new THREE.MeshStandardMaterial(o);
  const Y = (r) => PN.y0 + r, M = {
    laranja: S({ color: 0xe8771c, metalness: 0.15, roughness: 0.55 }), canal: S({ color: 0x8e969d, roughness: 0.75 }), canalEsc: S({ color: 0x23272b, roughness: 0.9 }), din: S({ color: 0xc9ced1, metalness: 0.8, roughness: 0.38 }),
    branco: S({ color: 0xeceeed, roughness: 0.5 }), cinza: S({ color: 0xb9bec2, roughness: 0.55 }), grafite: S({ color: 0x2b2f34, roughness: 0.5 }), preto: S({ color: 0x15181b, roughness: 0.5 }), azul: S({ color: 0x2a6fb5, roughness: 0.55 }),
    verm: S({ color: 0xc8281e, roughness: 0.5 }), verde: S({ color: 0x2f9e4f, roughness: 0.55 }), amarelo: S({ color: 0xf2d400, roughness: 0.6 }), vdAm: S({ color: 0x9bc51f, roughness: 0.6 }), cobre: I.M.cobre, inox: m.inox, laranjaAl: S({ color: 0xf08a00, roughness: 0.5 }),
  };
  /** etiqueta amarela de identificação, colada na tampa da canaleta junto da peça (em cima dela na fileira de proteção; embaixo da canaleta nas outras) */
  const tag = (t, x, y, z, w = 0.026) => { const r = y - PN.y0, [yc, s2] = r > 1.04 ? [1.02, 1] : r > 0.62 ? [1.02, -1] : [0.6, -1], p = D3.rotulo([t], Math.max(w, 0.02), 0.0125, '#f2d400', '#111', 0.78); p.position.set(x, PN.y0 + yc + s2 * 0.0095, zi + 0.0637); g.add(p); return p; };
  const paraf = (x, y, z, r = 0.0026) => g.add(em(emZe(cil(r, 0.0015, M.inox, 8)), x, y, z));
  const pecas = {}, pontos = {}, alav = {}, leds = {};
  /** peça do painel que se pode focar e, se liga e desliga, a zona de toque. c = centro, t = tamanho */
  const peca = (id, x, y, z, w, h, d, nome) => { pecas[id] = { c: V(x, y, z), t: V(w, h, d) }; if (nome) D3.zona(g, w, h, d, x, y, z, { acao: 'painel', id, nome }); };
  /** ponto de medição: bolinha dourada que só aparece com o multímetro na mão */
  const mOuro = S({ color: 0xffc400, emissive: 0xffa000, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.35 }), gPontos = new THREE.Group(); gPontos.visible = false; g.add(gPontos);
  const ponto = (id, x, y, z, r = 0.003, w = 0.012) => { pontos[id] = V(x, y, z); const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mOuro); b.position.set(x, y, z); gPontos.add(b); D3.zona(gPontos, w, 0.013, 0.012, x, y, z + 0.002, { acao: 'ponto', id, nome: 'Ponto de medição ' + id }); };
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
  function mini(x, y, n, nome, curva = 'C10') { const w = 0.0178 * n; g.add(cx(w, 0.085, 0.044, M.branco, x, y, ZD + 0.022), cx(w, 0.045, 0.022, M.branco, x, y, ZD + 0.055), cx(w - 0.002, 0.006, 0.0006, M.verde, x, y - 0.013, ZD + 0.0662), cx(w - 0.004, 0.021, 0.0008, M.canalEsc, x, y + 0.004, ZD + 0.0661));
    const al = new THREE.Group(); al.position.set(x, y + 0.004, ZD + 0.063); al.add(cx(w - 0.006, 0.008, 0.018, M.preto, 0, 0, 0.009), cx(Math.min(0.009, w - 0.008), 0.0055, 0.0004, M.branco, 0, 0.0002, 0.0183)); g.add(al); alav[nome] = al; peca(nome, x, y + 0.004, ZD + 0.05, w + 0.001, 0.05, 0.07, `Disjuntor ${nome}: ligar ou desligar`);
    for (let i = 0; i < n; i++) { const xx = x - w / 2 + 0.0089 + i * 0.0178; for (const s2 of [-1, 1]) { g.add(cx(0.011, 0.01, 0.002, M.canalEsc, xx, y + s2 * 0.035, ZD + 0.0445)); paraf(xx, y + s2 * 0.035, ZD + 0.046, 0.003); } if (i) g.add(cx(0.0004, 0.085, 0.045, M.cinza, xx - 0.0089, y, ZD + 0.0225)); }
    const p = D3.rotulo([curva], Math.min(0.016, w - 0.003), 0.0055, '#eceeed', '#15181b', 0.95); p.position.set(x, y - 0.0193, ZD + 0.0664); g.add(p); tag(nome, x, y + 0.052, ZD + 0.03, Math.max(0.018, w - 0.004)); return { x, w, y }; }
  // disjuntor geral em caixa moldada (Q0), com a alavanca
  g.add(cx(0.075, 0.13, 0.068, M.grafite, -0.235, RA - 0.012, zi + 0.034), cx(0.06, 0.06, 0.012, M.cinza, -0.235, RA - 0.012, zi + 0.074), cx(0.018, 0.05, 0.001, M.canalEsc, -0.235, RA - 0.012, zi + 0.0803));
  { const al = new THREE.Group(); al.position.set(-0.235, RA - 0.012, zi + 0.078); al.add(cx(0.014, 0.018, 0.026, M.preto, 0, 0, 0.013), cx(0.01, 0.003, 0.0005, M.branco, 0, 0.004, 0.0262)); g.add(al); alav.Q0 = al; peca('Q0', -0.235, RA - 0.012, zi + 0.06, 0.076, 0.08, 0.09, 'Disjuntor geral Q0: ligar ou desligar'); for (let i = 0; i < 3; i++) { ponto('Q0:' + (i * 2 + 1), -0.258 + i * 0.023, RA + 0.044, zi + 0.064); ponto('Q0:' + (i * 2 + 2), -0.258 + i * 0.023, RA - 0.068, zi + 0.064); } }
  for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) { g.add(cx(0.017, 0.016, 0.03, M.canalEsc, -0.258 + i * 0.023, RA - 0.012 + s2 * 0.056, zi + 0.045)); paraf(-0.258 + i * 0.023, RA - 0.012 + s2 * 0.056, zi + 0.0605, 0.004); }
  { const p = D3.rotulo(['Q0 GERAL · 3P 40 A'], 0.056, 0.011, '#eceeed', '#15181b', 0.66); p.position.set(-0.235, RA + 0.0265, zi + 0.0685); g.add(p); tag('Q0', -0.235, RA + 0.062, zi + 0.03); }
  // DPS (4 módulos, com a janela de estado verde), minidisjuntores, fonte, switch
  for (let i = 0; i < 4; i++) { const x = -0.165 + i * 0.0178; g.add(cx(0.0172, 0.09, 0.066, i < 3 ? M.branco : M.cinza, x, RA, ZD + 0.033), cx(0.008, 0.008, 0.001, M.verde, x, RA + 0.012, ZD + 0.0665), cx(0.012, 0.03, 0.001, M.verm, x, RA - 0.012, ZD + 0.0665)); for (const s2 of [-1, 1]) paraf(x, RA + s2 * 0.037, ZD + 0.03, 0.003); }
  tag('DPS', -0.138, RA + 0.052, ZD + 0.03, 0.03);
  const F1 = mini(-0.07, RA, 3, 'Q2', 'C40'), F2 = mini(-0.02, RA, 2, 'F1', 'C6'), F3 = mini(0.02, RA, 1, 'F2', 'C2'), F4 = mini(0.042, RA, 1, 'F3', 'C2');
  for (const [id, f, i] of [['Q2:2', F1, 0], ['Q2:4', F1, 1], ['F2:2', F3, 0], ['F3:2', F4, 0]]) ponto(id, f.x - f.w / 2 + 0.0089 + i * 0.0178, RA - 0.035, ZD + 0.048);
  ponto('N', -0.165 + 3 * 0.0178, RA - 0.037, ZD + 0.034);
  // fonte chaveada 24 Vcc
  { const x = 0.125, gx = new THREE.Group(); gx.position.set(x, RA - 0.005, ZD); g.add(gx); gx.add(cx(0.055, 0.125, 0.11, S({ color: 0xd3d7da, metalness: 0.55, roughness: 0.42 }), 0, 0, 0.055), cx(0.055, 0.09, 0.002, S({ color: 0x3a4046, roughness: 0.5 }), 0, 0, 0.111));
    for (let i = 0; i < 9; i++) gx.add(cx(0.0006, 0.0025, 0.07, M.canalEsc, 0.0279, 0.032 - i * 0.008, 0.055), ...(i < 6 ? [cx(0.04, 0.0015, 0.0006, M.canalEsc, 0, 0.032 - i * 0.0045, 0.1122)] : []));
    for (const [yy, n, cor] of [[0.052, 3, M.verde], [-0.052, 4, M.verde]]) { gx.add(cx(0.007 * n + 0.004, 0.014, 0.016, cor, 0, yy, 0.103)); for (let i = 0; i < n; i++) gx.add(em(emZe(cil(0.0023, 0.001, M.inox, 8)), -0.0035 * (n - 1) + i * 0.007, yy, 0.1115)); }
    leds.G1 = em(D3.led(0.0022), 0.016, -0.03, 0.1125); gx.add(leds.G1, em(emZe(cil(0.0028, 0.002, M.azul, 10)), 0.004, -0.03, 0.112)); peca('G1', x, RA - 0.005, ZD + 0.055, 0.057, 0.127, 0.112); ponto('G1:+', x - 0.0105, RA - 0.057, ZD + 0.113, 0.002, 0.012); ponto('G1:-', x + 0.0105, RA - 0.057, ZD + 0.113, 0.002, 0.012);
    const p = D3.rotulo(['G1 · 24 Vcc 5 A', 'IN 100–240 Vca'], 0.045, 0.016, '#eceeed', '#15181b'); p.position.set(0, -0.008, 0.1124); gx.add(p); tag('G1', x, RA + 0.068, ZD + 0.03); }
  // switch industrial de 5 portas
  const sw = new THREE.Group(); sw.position.set(0.215, RA - 0.005, ZD); g.add(sw);
  { sw.add(cx(0.035, 0.115, 0.09, S({ color: 0x24292e, metalness: 0.4, roughness: 0.45 }), 0, 0, 0.045), cx(0.035, 0.016, 0.002, M.laranjaAl, 0, 0.049, 0.0912));
    for (let i = 0; i < 5; i++) { sw.add(cx(0.015, 0.0125, 0.004, M.din, 0.004, 0.03 - i * 0.0175, 0.0905), cx(0.011, 0.008, 0.0042, M.preto, 0.004, 0.03 - i * 0.0175, 0.0906)); const l = em(D3.led(0.0012), -0.011, 0.034 - i * 0.0175, 0.0915); sw.add(l); if (i < 2) (leds.SW = leds.SW || []).push(l); D3.acende(l, 'apagado'); const l2 = em(D3.led(0.0012), -0.011, 0.027 - i * 0.0175, 0.0915); sw.add(l2); if (i < 2) (leds.SWd = leds.SWd || []).push(l2); D3.acende(l2, 'apagado'); }
    peca('SW1', 0.215, RA - 0.005, ZD + 0.045, 0.037, 0.117, 0.092);
    sw.add(cx(0.018, 0.012, 0.012, M.verde, 0.004, 0.0635, 0.06)); const p = D3.rotulo(['SW1 · Ethernet'], 0.03, 0.0072, '#eceeed', '#15181b', 0.8); p.position.set(0, -0.0528, 0.0912); sw.add(p, cx(0.0112, 0.0085, 0.02, S({ color: 0xd8dde0, transparent: true, opacity: 0.75, roughness: 0.3 }), 0.004, 0.03, 0.1)); tag('SW1', 0.215, RA + 0.068, ZD + 0.03); }
  // termostato do painel (botão azul) e tomada de serviço
  g.add(cx(0.03, 0.06, 0.04, M.cinza, 0.268, RA, ZD + 0.02), em(emZe(cil(0.011, 0.004, M.azul, 20)), 0.268, RA + 0.004, ZD + 0.042)); tag('B9', 0.268, RA + 0.04, ZD + 0.02, 0.02);

  // ---------------------------------------------------------------- fileira de potência: CFW500, disjuntor-motor, EPack, contator K2
  const inv = new THREE.Group(); inv.position.set(-0.2, Y(0.815), zi); g.add(inv);
  { const c5 = D3.cfw500((R) => R.inv.hmi); inv.add(c5.g); tag('SC-01', -0.2, Y(0.815) + 0.104, zi + 0.012, 0.034); }
  // disjuntor-motor Q1: WEG MPW18-3-D063 (45 × 97 × 77 mm), com as duas teclas, o dial de corrente e a bobina de subtensão URMP encaixada à direita
  { const x = -0.078, y = RB, cl = S({ color: 0xdfe2e4, roughness: 0.5 }), q = new THREE.Group(); q.position.set(x, y, ZD); g.add(q);
    q.add(cx(0.045, 0.097, 0.05, cl, 0, 0, 0.025), cx(0.045, 0.062, 0.02, cl, 0, 0, 0.06), cx(0.041, 0.05, 0.0012, S({ color: 0x4a5057, roughness: 0.5 }), 0, -0.001, 0.0704));
    for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) { q.add(cx(0.011, 0.011, 0.001, M.canalEsc, -0.014 + i * 0.014, s2 * 0.0405, 0.0504), em(emZe(cil(0.0034, 0.0014, M.inox, 8)), -0.014 + i * 0.014, s2 * 0.0405, 0.0512), cx(0.0045, 0.0007, 0.0004, M.preto, -0.014 + i * 0.014, s2 * 0.0405, 0.052)); }
    const tl = (yy, cor, t, id) => { const k = new THREE.Group(); k.position.set(-0.0085, yy, 0.071); k.add(cx(0.018, 0.0165, 0.01, cor, 0, 0, 0.002)); const p = D3.rotulo([t], 0.016, 0.0135, cor === M.preto ? '#15181b' : '#c8281e', '#fff', 0.42); p.position.z = 0.0073; k.add(p); q.add(k); alav[id] = k; };
    tl(0.0125, M.preto, 'I  ON', 'Q1on'); tl(-0.0095, M.verm, 'O  OFF', 'Q1off');
    q.add(em(emZe(cil(0.0078, 0.005, M.branco, 28)), 0.0125, -0.009, 0.0725), cx(0.0014, 0.009, 0.0006, M.preto, 0.0125, -0.0075, 0.0752)); { const p = D3.rotulo(['4   5   6,3 A'], 0.018, 0.0045, '#dfe2e4', '#15181b', 0.8); p.position.set(0.0125, 0.003, 0.0712); q.add(p); const w = D3.rotulo(['WEG', 'MPW18-3-D063'], 0.019, 0.011, '#4a5057'); w.position.set(0.0125, 0.014, 0.0712); q.add(w); }
    // URMP: bloco lateral de 18 mm com os bornes D1 e D2
    q.add(cx(0.0178, 0.09, 0.058, M.grafite, 0.0317, 0, 0.029)); for (const s2 of [-1, 1]) q.add(em(emZe(cil(0.003, 0.0014, M.inox, 8)), 0.0317, s2 * 0.036, 0.0587)); { const p = D3.rotulo(['URMP', 'D1 · D2'], 0.015, 0.011, '#2b2f34'); p.position.set(0.0317, 0.004, 0.0584); q.add(p); }
    ponto('Q1:D1', x + 0.0317, y + 0.036, ZD + 0.0595); ponto('Q1:D2', x + 0.0317, y - 0.036, ZD + 0.0595); for (let i = 0; i < 3; i++) ponto('Q1:' + (i * 2 + 2), x - 0.014 + i * 0.014, y - 0.0405, ZD + 0.0525);
    tag('Q1', x, y + 0.056, ZD + 0.03); pecas.Q1 = { c: V(x + 0.009, y, ZD + 0.038), t: V(0.064, 0.1, 0.08) };
    D3.zona(q, 0.02, 0.019, 0.02, -0.0085, 0.0125, 0.075, { acao: 'painel', id: 'Q1', v: true, nome: 'Q1: tecla I (liga)' }); D3.zona(q, 0.02, 0.019, 0.02, -0.0085, -0.0095, 0.075, { acao: 'painel', id: 'Q1', v: false, nome: 'Q1: tecla O (desliga)' }); }
  const ty = new THREE.Group(); ty.position.set(0.04, Y(0.8), zi); g.add(ty);
  const epack = D3.epack((R) => R.inst.campo.TY.v.tela); ty.add(epack.g); tag('TY-01', 0.04, Y(0.8) + 0.083, zi + 0.012, 0.034); pecas.TY = { c: V(0.04, Y(0.8), zi + 0.068), t: V(0.054, 0.14, 0.14) }; ponto('TY:2T1', 0.049, Y(0.8) - 0.069, zi + 0.075);
  pecas.SC = { c: V(-0.2, Y(0.815), zi + 0.075), t: V(0.08, 0.195, 0.155) }; for (let i = 0; i < 3; i++) ponto('SC:' + 'UVW'[i], -0.215 + i * 0.01, Y(0.815) - 0.0905, zi + 0.119, 0.0022, 0.0095);
  // contator K2: WEG CWB32 com bobina de 24 Vcc (45 mm de largura): corpo grafite em degrau, bornes de força 1L1 3L2 5L3 / 2T1 4T2 6T3, A1 e A2, e o indicador que afunda quando fecha
  const k2g = new THREE.Group(); k2g.position.set(0.137, RB, ZD); g.add(k2g); const gr2 = S({ color: 0x3a3f45, roughness: 0.5 });
  k2g.add(cx(0.045, 0.085, 0.048, M.grafite, 0, 0, 0.024), cx(0.045, 0.054, 0.03, gr2, 0, 0, 0.062), cx(0.041, 0.034, 0.012, M.grafite, 0, 0, 0.083), cx(0.0455, 0.003, 0.02, M.cinza, 0, 0.018, 0.06));
  for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) k2g.add(cx(0.0115, 0.012, 0.014, M.canalEsc, -0.0145 + i * 0.0145, s2 * 0.035, 0.0415), em(emZe(cil(0.0036, 0.0015, M.inox, 8)), -0.0145 + i * 0.0145, s2 * 0.035, 0.0492), cx(0.005, 0.0008, 0.0004, M.preto, -0.0145 + i * 0.0145, s2 * 0.035, 0.05));
  for (const sx of [-1, 1]) k2g.add(em(emZe(cil(0.0026, 0.0012, M.inox, 8)), sx * 0.018, 0.0225, 0.0775));
  const k2 = new THREE.Group(); k2.position.set(0, -0.006, 0.0905); k2.add(cx(0.013, 0.011, 0.006, M.preto), cx(0.009, 0.002, 0.0004, M.branco, 0, 0, 0.0031)); k2g.add(k2); { const p = D3.rotulo(['WEG  CWB32', '24 Vcc'], 0.034, 0.011, '#e4e7e9', '#15181b'); p.position.set(0, 0.0095, 0.0892); k2g.add(p); tag('K2', 0.137, RB + 0.052, ZD + 0.03); }
  pecas.K2 = { c: V(0.137, RB, ZD + 0.045), t: V(0.047, 0.088, 0.092) }; ponto('K2:A1', 0.137 - 0.018, RB + 0.0225, ZD + 0.0785); ponto('K2:A2', 0.137 + 0.018, RB + 0.0225, ZD + 0.0785); for (let i = 0; i < 2; i++) ponto('K2:' + (i * 2 + 2), 0.137 - 0.0145 + i * 0.0145, RB - 0.035, ZD + 0.0505);
  // supressor da bobina e relé de sobrecarga não existem aqui: a carga é resistiva e o EPack limita a corrente
  // fusíveis ultrarrápidos do EPack (porta-fusível seccionável de 3 polos)
  for (let i = 0; i < 3; i++) { const x = 0.205 + i * 0.027; g.add(cx(0.026, 0.085, 0.06, M.cinza, x, RB, ZD + 0.03), cx(0.019, 0.052, 0.002, M.canalEsc, x, RB + 0.002, ZD + 0.0605)); if (!alav.F10) { alav.F10 = new THREE.Group(); alav.F10.position.set(0, RB - 0.022, ZD + 0.061); g.add(alav.F10); } alav.F10.add(cx(0.018, 0.05, 0.018, M.branco, x, 0.024, 0.009), cx(0.012, 0.006, 0.004, M.canalEsc, x, 0.043, 0.0195), em(cil(0.0051, 0.03, I.M.latao, 14), x, 0.022, -0.002)); for (const s2 of [-1, 1]) paraf(x, RB + s2 * 0.036, ZD + 0.0605, 0.0032); }
  tag('F10', 0.232, RB + 0.052, ZD + 0.03); peca('F10', 0.232, RB + 0.002, ZD + 0.05, 0.082, 0.056, 0.07, 'Fusíveis F10: abrir ou fechar'); ponto('F10:2', 0.205, RB - 0.036, ZD + 0.063); ponto('F10:4', 0.232, RB - 0.036, ZD + 0.063);

  // ---------------------------------------------------------------- fileira de bornes: relés de interface, X1 (sinais), X2 (força), terra
  let xb = -0.285; const fim = () => { g.add(cx(0.008, 0.045, 0.03, M.cinza, xb + 0.004, RC, ZD + 0.02), em(emZe(cil(0.0022, 0.002, M.inox, 8)), xb + 0.004, RC, ZD + 0.036)); xb += 0.0085; };
  const borne = (n, w, mat, h = 0.048, d = 0.042, nome, cor2) => { const x0 = xb; for (let i = 0; i < n; i++) { const x = xb + w / 2; g.add(cx(w - 0.0005, h, d, cor2 && i % 2 ? cor2 : mat, x, RC, ZD + d / 2), cx(w - 0.0015, 0.007, 0.0008, M.branco, x, RC, ZD + d + 0.0004)); for (const s2 of [-1, 1]) g.add(em(emZe(cil(Math.min(0.0022, w * 0.34), 0.001, M.inox, 6)), x, RC + s2 * h * 0.3, ZD + d * 0.86)); xb += w; } if (nome) tag(nome, (x0 + xb) / 2, RC + h / 2 + 0.009, ZD + 0.02, 0.03); return [x0, xb]; };
  fim(); // relés de interface finos (6,2 mm) com LED
  { const x0 = xb; for (let i = 0; i < 6; i++) { const x = xb + 0.0031; g.add(cx(0.0058, 0.08, 0.07, M.cinza, x, RC + 0.006, ZD + 0.035), cx(0.0052, 0.03, 0.02, S({ color: 0x1d6fb5, transparent: true, opacity: 0.75, roughness: 0.3 }), x, RC + 0.012, ZD + 0.078), cx(0.004, 0.006, 0.002, M.laranjaAl, x, RC - 0.012, ZD + 0.0705)); const l = em(D3.led(0.0011), x, RC - 0.022, ZD + 0.0705); g.add(l); (leds.K = leds.K || []).push(l); D3.acende(l, 'apagado'); xb += 0.0062; } pecas.K10 = { c: V((x0 + xb) / 2, RC + 0.006, ZD + 0.04), t: V(xb - x0 + 0.002, 0.084, 0.085) }; tag('K10…K15', (x0 + xb) / 2, RC + 0.056, ZD + 0.03, 0.04); }
  fim(); const X1 = borne(28, 0.0052, M.cinza, 0.048, 0.042, 'X1 · campo', M.azul); fim(); const XP = borne(4, 0.0062, M.vdAm, 0.048, 0.042); fim();
  xb += 0.012; fim(); const X2 = borne(9, 0.0102, M.cinza, 0.052, 0.048, 'X2 · força'); borne(2, 0.0102, M.vdAm, 0.052, 0.048); fim();
  pecas.X1 = { c: V((X1[0] + X1[1]) / 2, RC, ZD + 0.022), t: V(X1[1] - X1[0], 0.052, 0.046) };
  for (const n of [...Array(16).keys()].map((i) => i + 1).concat([20, 21, 22, 23, 24])) ponto('X1:' + n, X1[0] + (n - 0.5) * 0.0052, RC + 0.0144, ZD + 0.0432, 0.0019, 0.0051);
  { const n = 28, l = K.visor(n * 0.0052, 0.0068, (q, W, H) => { q.fillStyle = '#f4f5f3'; q.fillRect(0, 0, W, H); q.fillStyle = '#111'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.68}px Arial`; for (let i = 0; i < n; i++) { q.fillText(String(i + 1), W * (i + 0.5) / n, H * 0.55, W / n * 0.9); q.fillRect(W * i / n, 0, 1, H); } return 'n'; }, 1400); l.position.set(X1[0] + n * 0.0026, RC, ZD + 0.0432); g.add(l); }                    // numeração dos bornes
  ponto('PE', -0.18, Y(0.2), zi + 0.02);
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
  fio([V(0.219, RA - 0.005 + 0.03, ZD + 0.108), V(0.2205, RA + 0.02, ZD + 0.128), V(0.236, RA - 0.03, ZD + 0.12), V(0.25, yA - 0.03, zi + 0.08), V(0.27, yA - 0.018, zi + 0.045)], Az, 0.0028, 16);
  fio([V(-0.184, Y(0.815) + 0.097, zi + 0.1), V(-0.184, Y(0.815) + 0.13, zi + 0.115), V(-0.19, yAb - 0.02, zi + 0.09), V(-0.195, yAb, zi + 0.045)], Az, 0.0028, 14); g.add(cx(0.012, 0.012, 0.014, S({ color: 0xd8dde0, transparent: true, opacity: 0.7, roughness: 0.3 }), -0.184, Y(0.815) + 0.1, zi + 0.1));   // plugue RJ45
  for (let i = 0; i < 3; i++) { liga(-0.228 + i * 0.008, Y(0.815) + 0.09, yAb, Pt, zi + 0.06, 0.0026); liga(-0.215 + i * 0.01, Y(0.815) - 0.098, yB, Pt, zi + 0.1, 0.0026); } liga(-0.18, Y(0.815) - 0.098, yB, VA, zi + 0.1, 0.0026);
  for (let i = 0; i < 6; i++) liga(-0.168 + i * 0.0045, Y(0.815) - 0.098, yB, i % 2 ? Az : Vm, zi + 0.085, 0.0014);                                           // comando do inversor (módulo plug-in)
  for (let i = 0; i < 3; i++) { liga(-0.092 + i * 0.014, RB + 0.046, yAb, Pt, ZD + 0.046, 0.0026); liga(-0.092 + i * 0.014, RB - 0.046, yB, Pt, ZD + 0.046, 0.0026); } liga(-0.0463, RB + 0.043, yAb, Vm, ZD + 0.052, 0.0014); liga(-0.0463, RB - 0.043, yB, Vm, ZD + 0.052, 0.0014);
  for (let i = 0; i < 3; i++) { if (i < 2) { liga(0.031 + i * 0.018, Y(0.8) + 0.066, yAb, Pt, zi + 0.075, 0.0032); liga(0.031 + i * 0.018, Y(0.8) - 0.066, yB, Pt, zi + 0.075, 0.0032); } } for (let i = 0; i < 5; i++) liga(0.0236 + i * 0.0052, Y(0.8) - 0.072, yB, i % 2 ? Az : Br, zi + 0.112, 0.0011);
  fio([V(0.031, Y(0.8) + 0.068, zi + 0.113), V(0.031, Y(0.8) + 0.09, zi + 0.12), V(0.03, yAb - 0.02, zi + 0.095), V(0.03, yAb, zi + 0.045)], Az, 0.0028, 14);                                                                 // cabo de rede do EPack
  for (let i = 0; i < 3; i++) { liga(0.1225 + i * 0.0145, RB + 0.043, yAb, Pt, ZD + 0.042, 0.003); liga(0.1225 + i * 0.0145, RB - 0.043, yB, Pt, ZD + 0.042, 0.003); liga(0.205 + i * 0.027, RB + 0.042, yAb, Pt, ZD + 0.05, 0.003); liga(0.205 + i * 0.027, RB - 0.042, yB, Pt, ZD + 0.05, 0.003); } liga(0.116, RB + 0.045, yAb, Vm, ZD + 0.06, 0.0012);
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
  { const luz = new THREE.PointLight(0xfff4e0, 0.34, 2.2, 1.1); luz.position.set(0, Y(1.24), 0.13); g.add(luz, cx(0.42, 0.014, 0.03, S({ color: 0xe8eaea, roughness: 0.4 }), 0, Y(1.275), 0.03), cx(0.38, 0.004, 0.022, new THREE.MeshBasicMaterial({ color: 0xfff6e0 }), 0, Y(1.266), 0.03)); }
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
  // ---------------------------------------------------------------- multímetro: as duas pontas de prova, encostadas nos pontos escolhidos
  const prova = (cor) => { const q = new THREE.Group(), mt = S({ color: cor, roughness: 0.45 }); q.add(em(cil(0.0009, 0.016, M.inox, 8), 0, 0.008, 0), em(cil(0.0042, 0.006, mt, 14, 0.0028), 0, 0.019, 0), em(cil(0.0034, 0.06, mt, 14), 0, 0.052, 0), em(cil(0.0052, 0.003, mt, 14), 0, 0.024, 0)); q.add(D3.conduite([V(0, 0.08, 0), V(0, 0.11, 0), V(0.004, 0.14, -0.012), V(0.02, 0.17, 0.02)], 0.0016, mt, 14)); q.rotation.set(1.05, 0, cor === 0xc8281e ? -0.35 : 0.35); q.visible = false; g.add(q); return q; };
  const pA = prova(0xc8281e), pB = prova(0x15181b), poe = (q, id, on) => { const c = pontos[id]; q.visible = !!(on && c); if (c) q.position.copy(c); };
  /** estado ao vivo: alavancas, teclas, lâmpadas e pontas de prova. R = retrato do núcleo · medindo = multímetro na mão */
  const cor = (l, c) => { if (l.userData.c !== c) { l.userData.c = c; D3.acende(l, c); } }, passo = (o, k, alvo, dt) => { const d = alvo - o.rotation[k]; if (Math.abs(d) < 0.004) return false; o.rotation[k] += Math.sign(d) * Math.min(Math.abs(d), dt * 9); return true; };
  function atualizar(R, dt, medindo) {
    const p = R.painel, C = R.inst.campo; if (!p) return false; let mexe = false;
    for (const id of ['Q0', 'Q2', 'F1', 'F2', 'F3']) mexe = passo(alav[id], 'x', p[id] ? -0.62 : 0.62, dt) || mexe; mexe = passo(alav.F10, 'x', p.F10 ? 0 : 0.95, dt) || mexe;
    alav.Q1on.position.z = p.Q1 ? 0.0675 : 0.072; alav.Q1off.position.z = p.Q1 ? 0.072 : 0.0675;
    cor(leds.G1, p.v24 ? 'verde' : 'apagado'); for (const l of leds.SW) cor(l, p.sw ? 'verde' : 'apagado'); const pisca = p.sw && Math.floor(performance.now() / 260) % 3 !== 0; for (const l of leds.SWd) cor(l, pisca ? 'laranja' : 'apagado');
    [R.inv.gira, R.aquecedor, C.LSH.v.rele, C.LSL.v.rele, !R.fsl, !R.termico].forEach((v, i) => cor(leds.K[i], v && p.campo ? 'verde' : 'apagado'));
    k2.position.z = R.k2 ? 0.0865 : 0.0905; gPontos.visible = !!medindo; poe(pA, p.med.a, medindo); poe(pB, p.med.b, medindo && p.med.modo !== 'ma'); return mexe;
  }
  return { inv, ty, k2, epack, sw, pecas, pontos, atualizar };
}
