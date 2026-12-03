/*
 * Entorno "fábrica": galpão industrial em volta da célula. Piso de concreto com faixas,
 * paredes com colunas, cobertura com tesouras e luminárias, eletrocalha, linha de ar
 * comprimido, porta-pallets, paleteira, quadro de produção (andon) e sinalização.
 * Nada aqui interfere na simulação: é só o cenário.
 */
import { THREE, PI, cx, cil, esfera, tubo, grupo, semAO, semSombra, tela, placa, fundir } from './base.js';
import { MAT, T, rep, pintura, plastico, RAL } from './materiais.js';
import { placaX, placaFrente, etiqueta, TX_PERIGO, sapata, Z0 } from './equip.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const XE = -5.8, XD = 8.6, YF = 4.4, YN = -9.5, ALT = 5.2;      // paredes esquerda / direita, fundo, frente (aberta) e pé-direito
const z = (h) => Z0 + h;

function piso(g) {
  const m = std({ map: rep(T.piso, 12, 12), roughness: 0.5, metalness: 0.04, envMapIntensity: 0.75 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), m); p.position.set(1, -2.5, Z0); p.receiveShadow = true; g.add(p);
  const tinta = (cor, k = -2) => std({ color: cor, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: k, polygonOffsetUnits: k });
  const am = tinta(0xe0ae00), br = tinta(0xe9ebec), vd = tinta(0x2f8f57, -1);
  const faixa = (x0, y0, x1, y1, mat = am) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0)), mat); f.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z0 + 0.002); f.receiveShadow = true; g.add(f); };
  // demarcação da célula e da linha
  const L = 0.08, a = [-3.15, -1.55, 2.15, 2.45];
  faixa(a[0], a[1], a[2], a[1] + L); faixa(a[0], a[3] - L, a[2], a[3]); faixa(a[0], a[1], a[0] + L, a[3]); faixa(a[2] - L, a[1], a[2], a[3]);
  // corredor de pedestres (verde) e via de empilhadeira
  faixa(XE + 0.3, -3.05, XD - 0.3, -1.95, vd); faixa(XE + 0.3, -1.95, XD - 0.3, -1.87, br); faixa(XE + 0.3, -3.13, XD - 0.3, -3.05, br);
  for (let x = -4.6; x < 7.8; x += 2.4) { faixa(x, -2.62, x + 0.5, -2.38, br); faixa(x + 0.5, -2.7, x + 0.62, -2.3, br); }   // setas simples do fluxo
  faixa(XE + 0.3, -6.3, XD - 0.3, -6.2); faixa(XE + 0.3, -3.5, XD - 0.3, -3.4);
}

function paredes(g) {
  const mp = (larg) => std({ map: rep(T.parede, larg / 2.4, 1), roughness: 0.85 });
  const parede = (larg, pos, rot) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(larg, ALT), mp(larg)); p.rotation.set(...rot); p.position.set(...pos); p.receiveShadow = true; g.add(p); };
  parede(XD - XE, [(XE + XD) / 2, YF, z(ALT / 2)], [PI / 2, 0, 0]);
  parede(YF - YN, [XE, (YF + YN) / 2, z(ALT / 2)], [PI / 2, PI / 2, 0]);
  parede(YF - YN, [XD, (YF + YN) / 2, z(ALT / 2)], [PI / 2, -PI / 2, 0]);
  const col = pintura('#51606c', 0.15), ceu = new THREE.MeshBasicMaterial({ color: 0xdcecf6 });
  const xs = []; for (let x = XE + 0.12; x < XD; x += 3.6) xs.push(x);
  for (const x of xs) { g.add(cx(0.24, 0.24, ALT, col, [x, YF - 0.12, z(ALT / 2)])); g.add(cx(0.34, 0.3, 0.02, MAT.acoEscuro, [x, YF - 0.15, z(0.01)])); }
  for (let y = YF - 3.6; y > YN; y -= 3.6) for (const x of [XE + 0.12, XD - 0.12]) g.add(cx(0.24, 0.24, ALT, col, [x, y, z(ALT / 2)]));
  for (let k = 0; k < xs.length - 1; k++) {            // janelas altas no fundo
    const x = (xs[k] + xs[k + 1]) / 2;
    g.add(semAO(semSombra(cx(2.7, 0.02, 1.0, ceu, [x, YF - 0.015, z(3.75)]))));
    g.add(cx(2.8, 0.05, 0.05, col, [x, YF - 0.03, z(3.23)])); g.add(cx(2.8, 0.05, 0.05, col, [x, YF - 0.03, z(4.27)]));
    for (const dx of [-0.9, 0, 0.9]) g.add(cx(0.04, 0.05, 1.0, col, [x + dx, YF - 0.03, z(3.75)]));
  }
  // porta de enrolar na parede esquerda
  const lam = std({ map: rep(T.ventilacao, 1, 22), roughness: 0.55, metalness: 0.5, color: 0xb8bfc5 });
  g.add(cx(0.03, 3.2, 3.4, lam, [XE + 0.02, -4.6, z(1.7)])); g.add(cx(0.12, 3.5, 0.3, col, [XE + 0.06, -4.6, z(3.55)]));
  for (const y of [-6.28, -2.92]) g.add(cx(0.1, 0.12, 3.4, pintura(RAL.amarelo, 0.3), [XE + 0.06, y, z(1.7)]));
}

function cobertura(g) {
  const telha = std({ map: rep(T.ventilacao, 60, 1), roughness: 0.7, metalness: 0.3, color: 0xcfd4d8, side: THREE.BackSide });
  const t = new THREE.Mesh(new THREE.PlaneGeometry(XD - XE, YF - YN), telha); t.position.set((XE + XD) / 2, (YF + YN) / 2, z(ALT + 0.25)); g.add(t);
  const aco = pintura('#3f4a54', 0.1), lum = new THREE.MeshBasicMaterial({ color: 0xfdfdf6 });
  for (let y = YF - 0.3; y > YN; y -= 3.6) {            // tesouras
    g.add(cx(XD - XE, 0.12, 0.16, aco, [(XE + XD) / 2, y, z(ALT - 0.08)])); g.add(cx(XD - XE, 0.1, 0.1, aco, [(XE + XD) / 2, y, z(ALT - 0.75)]));
    for (let x = XE + 0.9, k = 0; x < XD - 0.5; x += 0.9, k++) { const d = cx(0.05, 0.05, 1.12, aco, [x, y, z(ALT - 0.42)]); d.rotation.y = (k % 2 ? 1 : -1) * 0.93; g.add(semSombra(d)); }
  }
  for (let x = XE + 1.2; x < XD; x += 2.4) g.add(semSombra(cx(0.07, YF - YN, 0.1, aco, [x, (YF + YN) / 2, z(ALT + 0.12)])));   // terças
  for (const x of [-3.9, -0.3, 3.3, 6.9]) for (const y of [2.3, -1.3, -4.9, -8.5]) {     // luminárias high-bay
    g.add(semSombra(cil(0.01, 0.55, MAT.acoEscuro, 'z', [x, y, z(ALT - 1.02)], 6)));
    g.add(semSombra(cil(0.2, 0.09, pintura('#23272b', 0.2), 'z', [x, y, z(ALT - 1.33)], 20, 0.11))); g.add(semAO(semSombra(cil(0.185, 0.01, lum, 'z', [x, y, z(ALT - 1.38)], 20))));
  }
}

// eletrocalha aramada com tirantes; "de" e "ate" no eixo indicado
function eletrocalha(g, eixo, fixo, de, ate, h = 3.42) {
  const L = ate - de, m = (de + ate) / 2, mat = MAT.aco, p = (u, v, dz) => (eixo === 'y' ? [fixo + v, u, z(h) + dz] : [u, fixo + v, z(h) + dz]), d = (l, w, t) => (eixo === 'y' ? [w, l, t] : [l, w, t]);
  g.add(semSombra(cx(...d(L, 0.3, 0.004), std({ map: rep(T.grade, eixo === 'y' ? 6 : L / 0.05, eixo === 'y' ? L / 0.05 : 6), alphaTest: 0.4, side: THREE.DoubleSide, color: 0xb9bfc4, metalness: 0.6, roughness: 0.5 }), p(m, 0, 0))));
  for (const s of [-1, 1]) g.add(semSombra(cx(...d(L, 0.006, 0.06), mat, p(m, s * 0.15, 0.03))));
  for (const [v, r, c] of [[-0.08, 0.016, MAT.cabo], [-0.03, 0.012, MAT.caboCinza], [0.03, 0.02, MAT.cabo], [0.09, 0.011, std({ color: 0x2e9b4b, roughness: 0.6 })]]) g.add(semSombra(cil(r, L - 0.05, c, eixo, p(m, v, r + 0.003), 8)));
  for (let u = de + 0.4; u < ate; u += 1.5) { for (const s of [-1, 1]) g.add(semSombra(cil(0.005, ALT - h - 0.75, mat, 'z', p(u, s * 0.17, (ALT - h - 0.75) / 2), 6))); g.add(semSombra(cx(...d(0.03, 0.38, 0.02), mat, p(u, 0, -0.012)))); }
}

function utilidades(g) {
  eletrocalha(g, 'y', -2.62, -1.4, YF - 0.3);          // sobre as máquinas da linha
  eletrocalha(g, 'x', 1.77, -2.47, 1.62);              // ramal até a envolvedora e o painel
  eletrocalha(g, 'y', 1.35, 0.72, 1.62);
  g.add(cx(0.08, 0.06, 3.42 - 2.02, MAT.aluminio, [1.35, 0.76, z(2.02 + (3.42 - 2.02) / 2)]));   // descida de cabos do painel
  // ar comprimido: tronco azul na parede do fundo, descida com registro e mangueira até a célula
  const azul = pintura('#1f66c0', 0.4), hpipe = 2.32;       // abaixo do quadro de produção, acima do quadro de avisos
  g.add(cil(0.028, XD - XE - 0.6, azul, 'x', [(XE + XD) / 2, YF - 0.33, z(hpipe)], 14));
  for (let x = XE + 1.4; x < XD; x += 2.4) g.add(cx(0.02, 0.3, 0.02, MAT.acoEscuro, [x, YF - 0.18, z(hpipe - 0.04)]));
  g.add(cil(0.02, hpipe - 1.25, azul, 'z', [0.75, YF - 0.33, z(1.25 + (hpipe - 1.25) / 2)], 12));
  g.add(cx(0.07, 0.07, 0.09, MAT.latao, [0.75, YF - 0.33, z(1.22)], 0.01)); g.add(cx(0.02, 0.1, 0.02, pintura(RAL.vermelho, 0.4), [0.75, YF - 0.38, z(1.26)]));
  g.add(cil(0.012, 0.05, MAT.latao, 'z', [0.75, YF - 0.33, z(1.15)], 10));                    // ponto de ar com engate rápido
  // quadro de distribuição e botoeira de emergência na parede
  g.add(cx(0.7, 0.2, 1.0, pintura(RAL.cinzaClaro, 0.25), [3.0, YF - 0.1, z(1.5)], 0.006));
  const r = placaFrente(0.12, 0.12, TX_PERIGO); r.position.set(3.0, YF - 0.201, z(1.6)); g.add(r);
  g.add(cx(0.1, 0.06, 0.2, pintura(RAL.amarelo, 0.3), [3.6, YF - 0.03, z(1.3)], 0.006));
}

function estoque(g) {
  // porta-pallets com caixas, no fundo à direita
  const az = pintura(RAL.azul, 0.2), lj = pintura(RAL.laranja, 0.2);
  for (const x of [3.9, 5.75, 7.6]) for (const y of [3.35, 4.05]) { g.add(cx(0.08, 0.08, 3.4, az, [x, y, z(1.7)])); g.add(cx(0.14, 0.14, 0.012, MAT.acoEscuro, [x, y, z(0.006)])); }
  for (const x of [3.9, 5.75, 7.6]) for (const h of [0.5, 1.7, 2.9]) { const d = cx(0.03, 0.78, 0.03, az, [x, 3.7, z(h + 0.3)]); d.rotation.x = 0.6; g.add(semSombra(d)); }
  for (const h of [0.2, 1.3, 2.4]) for (const x0 of [3.9, 5.75]) {
    for (const y of [3.35, 4.05]) g.add(cx(1.77, 0.05, 0.1, lj, [x0 + 0.925, y, z(h)]));
    for (let k = 0; k < 2; k++) {
      const xc = x0 + 0.47 + k * 0.9, t = z(h + 0.05 + 0.14);
      for (const dy of [-0.3, 0, 0.3]) g.add(cx(0.8, 0.1, 0.1, MAT.madeira, [xc, 3.7 + dy, t - 0.07])); g.add(cx(0.8, 0.75, 0.022, MAT.madeira, [xc, 3.7, t - 0.011]));
      const n = (k + Math.round(h * 3) + Math.round(x0)) % 3;
      if (n === 0) g.add(cx(0.72, 0.66, 0.62, MAT.papelao, [xc, 3.7, t + 0.31], 0.008));
      else if (n === 1) for (const dx of [-0.19, 0.19]) for (const dz of [0.17, 0.5]) g.add(cx(0.36, 0.6, 0.32, MAT.papelao, [xc + dx, 3.7, t + dz], 0.006));
      else { g.add(cx(0.7, 0.6, 0.4, plastico('#2a6fb8'), [xc, 3.7, t + 0.2], 0.01)); g.add(cx(0.7, 0.6, 0.02, plastico('#1c4f86'), [xc, 3.7, t + 0.41], 0.004)); }
    }
  }
  // pilha de pallets e paleteira manual
  for (let k = 0; k < 7; k++) { const t = z(0.07 + k * 0.145); for (const y of [-0.34, 0, 0.34]) g.add(cx(1.2, 0.1, 0.1, MAT.madeira, [4.3, 1.2 + y, t - 0.02])); g.add(cx(1.2, 0.8, 0.022, MAT.madeira, [4.3, 1.2, t + 0.041])); }
  const pt = new THREE.Group(), am = pintura(RAL.amarelo, 0.4);
  for (const s of [-1, 1]) { pt.add(cx(1.15, 0.16, 0.05, am, [0.2, s * 0.19, 0.085], 0.01)); pt.add(cil(0.04, 0.09, MAT.plasticoPreto, 'y', [0.68, s * 0.19, 0.04], 14)); }
  pt.add(cx(0.2, 0.56, 0.36, am, [-0.42, 0, 0.22], 0.02)); pt.add(cil(0.03, 0.3, MAT.acoEscuro, 'z', [-0.5, 0, 0.5], 12));
  for (const s of [-1, 1]) pt.add(cil(0.09, 0.05, MAT.plasticoPreto, 'y', [-0.56, s * 0.08, 0.09], 18));
  const haste = cil(0.017, 0.95, MAT.acoEscuro, 'z', [-0.72, 0, 0.92], 10); haste.rotation.order = 'YXZ'; haste.rotation.set(PI / 2, -0.38, 0); pt.add(haste);
  const punho = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 20), MAT.plasticoPreto); punho.position.set(-0.91, 0, 1.36); punho.rotation.y = PI / 2 - 0.38; punho.castShadow = true; pt.add(punho);
  pt.position.set(3.2, -0.6, Z0); pt.rotation.z = 2.5; g.add(pt);
  // coletores de resíduos e bancada de manutenção
  [['#2a6fb8', 'PAPEL'], ['#c9302a', 'PLÁSTICO'], ['#2e9b4b', 'VIDRO'], ['#e0ae00', 'METAL']].forEach(([c, t], k) => {
    const y = -0.3 - k * 0.5; g.add(cx(0.42, 0.42, 0.75, plastico(c), [XE + 0.5, y, z(0.375)], 0.03)); g.add(cx(0.44, 0.44, 0.05, plastico('#23272b'), [XE + 0.5, y, z(0.775)], 0.02));
    const p = placaX(0.3, 0.09, etiqueta(t, '#ffffff', c, 256, 76, 40)); p.position.set(XE + 0.712, y, z(0.5)); g.add(p);
  });
  const bx = 6.6, by = 0.4;
  g.add(cx(0.75, 1.6, 0.05, MAT.madeira, [bx, by, z(0.9)], 0.008));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cx(0.05, 0.05, 0.88, pintura(RAL.grafite, 0.2), [bx + a * 0.32, by + b * 0.74, z(0.44)]));
  g.add(cx(0.7, 1.5, 0.03, pintura(RAL.grafite, 0.2), [bx, by, z(0.2)])); g.add(cx(0.05, 1.6, 0.9, pintura('#5d6b76', 0.15), [bx + 0.36, by, z(1.4)]));
  g.add(cx(0.16, 0.12, 0.1, pintura(RAL.azul, 0.4), [bx - 0.15, by - 0.5, z(0.98)], 0.01)); g.add(cx(0.1, 0.16, 0.06, MAT.aco, [bx - 0.15, by - 0.5, z(1.05)], 0.004));   // morsa de bancada
  g.add(cx(0.45, 0.3, 0.22, pintura(RAL.vermelho, 0.4), [bx, by + 0.4, z(1.035)], 0.01));                                                                               // caixa de ferramentas
}

function sinalizacao(g) {
  // extintor com placa
  g.add(cil(0.075, 0.46, pintura(RAL.vermelho, 0.6), 'z', [-1.65, YF - 0.34, z(0.95)], 20)); g.add(cil(0.025, 0.09, MAT.acoEscuro, 'z', [-1.65, YF - 0.34, z(1.225)], 12));
  g.add(cx(0.26, 0.012, 0.26, pintura(RAL.vermelho, 0.2), [-1.65, YF - 0.245, z(1.85)]));
  // quadro de avisos de segurança
  const tx = tela(640, 420, (c, w, h) => {
    c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f5f9e'; c.fillRect(0, 0, w, 70); c.fillStyle = '#fff'; c.font = 'bold 40px Arial'; c.fillText('SEGURANÇA EM 1º LUGAR', 22, 50);
    const itens = [['#1f5f9e', 'Use óculos de proteção'], ['#1f5f9e', 'Use calçado de segurança'], ['#e0ae00', 'Atenção: célula robótica'], ['#c9302a', 'Não remova as proteções']];
    itens.forEach(([cor, t], k) => { const y = 120 + k * 76; c.fillStyle = cor; c.beginPath(); c.arc(60, y, 30, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(60, y, 13, 0, 7); c.fill(); c.fillStyle = '#23282d'; c.font = '34px Arial'; c.fillText(t, 112, y + 12); });
  }, false);
  const q = placaFrente(1.4, 0.92, tx); q.position.set(-3.6, YF - 0.249, z(1.7)); g.add(q); g.add(cx(1.46, 0.02, 0.98, MAT.aluminio, [-3.6, YF - 0.238, z(1.7)]));
  const s = placaFrente(0.5, 0.2, etiqueta('SAÍDA', '#ffffff', '#2e9b4b', 256, 100, 64), true); s.position.set(6.3, YF - 0.249, z(2.6)); g.add(s);
}

// quadro de produção (andon) na parede do fundo: mostra os números reais da célula
function andon(g) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  g.add(cx(2.5, 0.09, 0.98, pintura('#17191b', 0.2), [-1.0, YF - 0.3, z(3.0)], 0.01));
  const p = placaFrente(2.4, 0.9, tx, true); p.position.set(-1.0, YF - 0.347, z(3.0)); p.userData.semAO = true; g.add(p);
  const c = cv.getContext('2d'); let chave = '';
  return (estado, nome) => {
    const cel = estado.celula || {}, exec = estado.programa.estado === 'executando', falha = estado.modoSeg >= 3;
    const meta = (cel.missao || []).find(m => m.meta), st = falha ? ['PARADA', '#ff5246'] : exec ? ['EM PRODUÇÃO', '#35e06a'] : ['AGUARDANDO', '#ffc93c'];
    const k = [nome, cel.produzidas, st[0], meta && meta.meta].join('|'); if (k === chave) return; chave = k;
    c.fillStyle = '#070809'; c.fillRect(0, 0, 1024, 384);
    c.fillStyle = '#ffb000'; c.font = 'bold 54px Consolas, monospace'; c.fillText('LINHA 03', 28, 66); c.fillStyle = '#9aa3ab'; c.font = '40px Consolas, monospace'; c.fillText((nome || '').toUpperCase().slice(0, 30), 300, 64);
    c.fillStyle = '#2a2f34'; c.fillRect(20, 88, 984, 3);
    c.fillStyle = '#9aa3ab'; c.font = '38px Consolas, monospace'; c.fillText('PRODUZIDAS', 28, 150); c.fillText('META', 420, 150); c.fillText('SITUAÇÃO', 640, 150);
    c.fillStyle = '#35e06a'; c.font = 'bold 150px Consolas, monospace'; c.fillText(String(cel.produzidas || 0).padStart(3, '0'), 22, 300);
    c.fillStyle = '#ffb000'; c.fillText(meta ? String(meta.meta).padStart(2, '0') : '--', 410, 300);
    c.fillStyle = st[1]; c.font = 'bold 58px Consolas, monospace'; c.fillText(st[0], 640, 250);
    c.fillStyle = '#9aa3ab'; c.font = '34px Consolas, monospace'; c.fillText('CÉLULA 01 · UR5e', 640, 320);
    tx.needsUpdate = true;
  };
}

// máquinas de outra linha, ao longe (só volume e cor)
function vizinhanca(g) {
  const cinza = pintura(RAL.cinzaClaro, 0.3);
  [[-3.6, -5.0, '#1f5f9e'], [-1.2, -5.0, '#2e7d5b'], [1.2, -5.0, '#b3541e'], [5.2, -5.2, '#1f5f9e']].forEach(([x, y, cor]) => {
    g.add(cx(1.9, 1.1, 0.8, cinza, [x, y, z(0.5)], 0.01)); g.add(cx(1.9, 1.1, 0.25, pintura(cor, 0.35), [x, y, z(1.02)], 0.008)); g.add(semAO(cx(1.8, 1.0, 0.75, MAT.fume, [x, y, z(1.52)])));
    g.add(cx(1.92, 1.12, 0.07, cinza, [x, y, z(1.93)], 0.01)); g.add(cx(1.8, 1.0, 0.1, MAT.acoEscuro, [x, y, z(0.05)]));
  });
  g.add(cx(8.6, 0.5, 0.06, MAT.borracha, [0.6, -5.0, z(0.95)])); for (let x = -3.4; x < 4.8; x += 1.1) g.add(cx(0.05, 0.5, 0.9, MAT.perfil, [x, -5.0, z(0.46)]));
}

export function criarGalpao() {
  const g = new THREE.Group();
  piso(g); paredes(g); cobertura(g); utilidades(g); estoque(g); sinalizacao(g); vizinhanca(g);
  const quadro = andon(g);
  fundir(g);
  return { grupo: g, atualizar: quadro };
}
