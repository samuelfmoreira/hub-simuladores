// O multímetro digital, um só desenho para o 3D (textura da frente) e para o 2D (a mesma frente num canvas): visor de sete
// segmentos, teclas, chave seletora que gira para a função usada e quatro bornes. É um modelo genérico, sem marca.
export const FACE = { W: 400, H: 800, lcd: [38, 46, 324, 168], dial: [200, 452, 92], jacks: { A: [62, 704], mA: [152, 704], COM: [248, 704], V: [338, 704] } };
const FUNCOES = [['OFF', -138], ['V~', -108], ['V=', -72], ['mV=', -36], ['ohm', 0], ['bip', 36], ['mA=', 72], ['A=', 108], ['pinca', 138]];
export const angulo = (f) => (FUNCOES.find((q) => q[0] === f) || FUNCOES[0])[1] * Math.PI / 180;
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '', L: 'fed', O: 'abcdef' };
function digito(g, x, y, w, h, c, cor) {
  const t = h * 0.105, k = h / 2, s = { a: [[t * 0.9, 0], [w - t * 0.9, 0], [w - t * 1.9, t], [t * 1.9, t]], b: [[w, t * 0.9], [w, k - t * 0.45], [w - t * 0.5, k - t * 0.05], [w - t, k - t * 0.55], [w - t, t * 1.9]], c: [[w, k + t * 0.45], [w, h - t * 0.9], [w - t, h - t * 1.9], [w - t, k + t * 0.55], [w - t * 0.5, k + t * 0.05]], d: [[t * 1.9, h - t], [w - t * 1.9, h - t], [w - t * 0.9, h], [t * 0.9, h]], e: [[0, k + t * 0.45], [t * 0.5, k + t * 0.05], [t, k + t * 0.55], [t, h - t * 1.9], [0, h - t * 0.9]], f: [[0, t * 0.9], [t, t * 1.9], [t, k - t * 0.55], [t * 0.5, k - t * 0.05], [0, k - t * 0.45]], g: [[t * 0.8, k], [t * 1.4, k - t / 2], [w - t * 1.4, k - t / 2], [w - t * 0.8, k], [w - t * 1.4, k + t / 2], [t * 1.4, k + t / 2]] };
  const on = SEG[c] === undefined ? '' : SEG[c]; for (const q of 'abcdefg') { g.fillStyle = on.includes(q) ? cor : 'rgba(20,26,20,.055)'; g.beginPath(); s[q].forEach(([a, b], i) => { const X = x + a - (b - k) * 0.09, Y = y + b; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.fill(); }
}
const redondo = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
/** Símbolo de corrente contínua: um traço cheio e três curtos embaixo. */
const cc = (g, x, y, w, cor) => { g.fillStyle = cor; g.fillRect(x, y - 5, w, 3); for (let i = 0; i < 3; i++) g.fillRect(x + i * w * 0.39, y + 2, w * 0.22, 3); };
/** Visor. e = { on, txt: '12.34', un: 'V' | 'mA', dc, modo: 'AUTO' | 'ALICATE', max } */
export function desenhaLcd(g, x, y, w, h, e) {
  const f = g.createLinearGradient(x, y, x, y + h), on = e.on !== false; f.addColorStop(0, on ? '#aebca0' : '#8d9788'); f.addColorStop(1, on ? '#c3cfb4' : '#a0a99a'); g.fillStyle = f; g.fillRect(x, y, w, h); const T = '#161c17', k = h / 168;
  if (on) {
    g.fillStyle = T; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `700 ${17 * k}px Arial, Helvetica, sans-serif`; g.fillText(e.modo || 'AUTO', x + 12 * k, y + 16 * k); g.textAlign = 'right'; g.fillText('TRUE RMS', x + w - 12 * k, y + 16 * k);
    const t = String(e.txt), dig = t.replace('.', '').split(''), ponto = t.includes('.') ? t.length - t.indexOf('.') - 1 : 0, dw = 46 * k, dh = 88 * k, pas = 61 * k, x1 = x + w - 74 * k; const cab = [...Array(Math.max(0, 5 - dig.length)).fill(' '), ...dig].slice(-5);
    cab.forEach((c, i) => { const X = x1 - (5 - i) * pas + (pas - dw); if (i === 0 && c !== '-') return; digito(g, X, y + 34 * k, dw, dh, c, T); });
    if (ponto) { const X = x1 - ponto * pas + 5 * k; g.beginPath(); g.arc(X, y + 34 * k + dh - 5 * k, 5.4 * k, 0, 7); g.fillStyle = T; g.fill(); }
    g.fillStyle = T; g.textAlign = 'left'; g.font = `700 ${36 * k}px Arial, Helvetica, sans-serif`; g.fillText(e.un || 'V', x + w - 64 * k, y + 100 * k, 58 * k); if (e.dc !== false) cc(g, x + w - 62 * k, y + 64 * k, 30 * k, T);
    const n = 40, v = Math.min(1, Math.abs(parseFloat(t) || 0) / (e.max || 30)); for (let i = 0; i <= n; i++) { g.fillStyle = i / n <= v && v > 0 ? T : 'rgba(20,26,20,.16)'; const a = i % 10 === 0 ? 14 : 9; g.fillRect(x + 14 * k + i * (w - 32 * k) / n, y + h - 10 * k - a * k, 3 * k, a * k); }
  }
  const b = g.createLinearGradient(x, y, x + w, y + h); b.addColorStop(0, 'rgba(255,255,255,.20)'); b.addColorStop(0.35, 'rgba(255,255,255,.03)'); b.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = b; g.fillRect(x, y, w, h);
}
/** A frente inteira em 400 x 800. o = { lcd: estado do visor ou null, relevo: true desenha chave, teclas e bornes (no 3D eles são peças de verdade), f: função } */
export function desenhaFrente(g, o) {
  const { W, H } = FACE; const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#34393f'); f.addColorStop(1, '#24282d'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.02)'; for (let i = 0; i < 1500; i++) g.fillRect((i * 97.13) % W, (i * 53.71) % H, 1.6, 1.6);
  const [lx, ly, lw, lh] = FACE.lcd; redondo(g, lx - 20, ly - 24, lw + 40, lh + 48, 20); g.fillStyle = '#101316'; g.fill(); g.strokeStyle = '#4a5158'; g.lineWidth = 2; g.stroke(); if (o.lcd) desenhaLcd(g, lx, ly, lw, lh, o.lcd); else { g.fillStyle = '#0c0f0c'; g.fillRect(lx, ly, lw, lh); }
  g.textBaseline = 'middle'; g.textAlign = 'center'; const B = '#eef1f3', Y = '#f2b705';
  ['HOLD', 'FAIXA', 'MÍN MÁX', 'LUZ'].forEach((t, i) => { const x = 66 + i * 89.5; if (o.relevo) { redondo(g, x - 33, 262, 66, 30, 12); const q = g.createLinearGradient(0, 262, 0, 292); q.addColorStop(0, '#8a9299'); q.addColorStop(0.5, '#6a7279'); q.addColorStop(1, '#4b5258'); g.fillStyle = q; g.fill(); g.strokeStyle = '#15181b'; g.lineWidth = 2; g.stroke(); } g.fillStyle = B; g.font = '700 13px Arial, Helvetica, sans-serif'; g.fillText(t, x, 306); });
  const [dx, dy, dr] = FACE.dial; g.beginPath(); g.arc(dx, dy, dr + 8, 0, 7); g.fillStyle = '#1b1f23'; g.fill();
  for (const [n, a] of FUNCOES) {
    const r = (a - 90) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), x = dx + c * (dr + 40), y = dy + s * (dr + 34), viva = o.f === n; g.strokeStyle = viva ? Y : '#9aa3ab'; g.lineWidth = viva ? 5 : 3; g.beginPath(); g.moveTo(dx + c * (dr + 9), dy + s * (dr + 9)); g.lineTo(dx + c * (dr + 18), dy + s * (dr + 18)); g.stroke();
    g.fillStyle = viva ? Y : n === 'OFF' ? '#ff8a80' : B; g.font = '700 23px Arial, Helvetica, sans-serif'; const cor = g.fillStyle;
    if (n === 'V~') g.fillText('V~', x, y); else if (n === 'ohm') g.fillText('Ω', x, y); else if (n === 'bip') { g.lineWidth = 3; g.strokeStyle = cor; for (const q of [5, 11, 17]) { g.beginPath(); g.arc(x - 8, y, q, -0.8, 0.8); g.stroke(); } g.beginPath(); g.arc(x - 10, y, 2.6, 0, 7); g.fill(); } else if (n === 'pinca') { g.lineWidth = 3.5; g.strokeStyle = cor; g.beginPath(); g.arc(x, y - 4, 10, 2.1, 7.3); g.stroke(); g.font = '700 14px Arial'; g.fillText('mA', x, y + 17); } else if (n.endsWith('=')) { const t = n.slice(0, -1); g.fillText(t, x, y + 5); cc(g, x - 13, y - 13, 26, cor); } else g.fillText(n, x, y);
  }
  if (o.relevo) chave(g, dx, dy, dr, angulo(o.f));
  g.fillStyle = '#aeb6bd'; g.font = '700 15px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('CAT III 600 V', 34, 622); g.textAlign = 'right'; g.fillText('6000 contagens', W - 34, 622); g.textAlign = 'center';
  for (const [n, [x, y]] of Object.entries(FACE.jacks)) { const cor = n === 'COM' ? '#0b0c0d' : '#c3201b'; g.beginPath(); g.arc(x, y, 31, 0, 7); g.fillStyle = '#15181b'; g.fill(); g.lineWidth = 6; g.strokeStyle = n === 'COM' ? '#5d656c' : cor; g.stroke(); if (o.relevo) { const q = g.createRadialGradient(x, y, 3, x, y, 23); q.addColorStop(0, '#000'); q.addColorStop(0.55, '#0a0a0b'); q.addColorStop(0.6, n === 'COM' ? '#2b2f33' : '#7d1410'); q.addColorStop(1, n === 'COM' ? '#17191b' : '#d5332c'); g.beginPath(); g.arc(x, y, 23, 0, 7); g.fillStyle = q; g.fill(); } g.fillStyle = B; g.font = '700 19px Arial, Helvetica, sans-serif'; g.fillText({ A: 'A', mA: 'mA µA', COM: 'COM', V: 'V Ω' }[n], x, y - 48); g.fillStyle = '#9aa3ab'; g.font = '700 12px Arial'; g.fillText({ A: '10 A máx', mA: '400 mA', COM: '', V: '600 V máx' }[n], x, y + 48); }
}
/** Chave seletora desenhada (2D), apontada para o ângulo a. */
function chave(g, x, y, r, a) {
  g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12; g.shadowOffsetY = 5; const q = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, '#5b636b'); q.addColorStop(1, '#2a2f34'); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = q; g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; for (let i = 0; i < 40; i++) { const b = i / 40 * 6.283; g.beginPath(); g.moveTo(Math.cos(b) * r * 0.92, Math.sin(b) * r * 0.92); g.lineTo(Math.cos(b) * r, Math.sin(b) * r); g.stroke(); }
  g.rotate(a); redondo(g, -r * 0.2, -r * 0.94, r * 0.4, r * 1.88, r * 0.17); const p = g.createLinearGradient(-r * 0.2, 0, r * 0.2, 0); p.addColorStop(0, '#6d757d'); p.addColorStop(0.3, '#4a5158'); p.addColorStop(1, '#23272b'); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 8; g.fillStyle = p; g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#f7f7f2'; redondo(g, -3.5, -r * 0.88, 7, r * 0.42, 3); g.fill(); g.restore();
}

/** O aparelho em 3D: corpo de 0,088 x 0,176 m, com a frente virada para +z e a origem no centro. */
export function criarMultimetro3D(THREE, K) {
  const { M, caixaR, cil, textura } = K, g = new THREE.Group(), px = 0.076 / FACE.W, W = 0.088, H = 0.176, xy = ([x, y]) => [(x - FACE.W / 2) * px, (FACE.H / 2 - y) * px], preto = M(0x17191b, { roughness: 0.45 }), borracha = M(0xe6a200, { roughness: 0.78 });
  caixaR(W, H, 0.036, 0.013, borracha, 0, 0, 0.018, g); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) caixaR(0.0022, 0.009, 0.026, 0.001, borracha, s * 0.0443, -0.03 + i * 0.0125, 0.018, g);           // capa de borracha com frisos
  caixaR(0.0785, 0.1545, 0.005, 0.008, M(0x2b3035, { roughness: 0.55 }), 0, 0, 0.0357, g); let func = 'V=';
  const cv = document.createElement('canvas'); cv.width = FACE.W * 1.5; cv.height = FACE.H * 1.5; const tF = new THREE.CanvasTexture(cv); tF.colorSpace = THREE.SRGBColorSpace; tF.anisotropy = 8; const pinta = () => { const c = cv.getContext('2d'); c.setTransform(1.5, 0, 0, 1.5, 0, 0); desenhaFrente(c, { lcd: null, relevo: false, f: func }); tF.needsUpdate = true; }; pinta();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.152), new THREE.MeshStandardMaterial({ map: tF, roughness: 0.5 })); face.position.z = 0.03835; g.add(face);
  const cl = document.createElement('canvas'); cl.width = 648; cl.height = 336; const tL = new THREE.CanvasTexture(cl); tL.colorSpace = THREE.SRGBColorSpace; tL.anisotropy = 8; const [lx, ly, lw, lh] = FACE.lcd, [cx, cy] = xy([lx + lw / 2, ly + lh / 2]);
  const vis = new THREE.Mesh(new THREE.PlaneGeometry(lw * px, lh * px), new THREE.MeshStandardMaterial({ map: tL, emissive: 0xffffff, emissiveMap: tL, emissiveIntensity: 0.42, roughness: 0.5 })); vis.position.set(cx, cy, 0.0386); g.add(vis);
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry((lw + 36) * px, (lh + 40) * px), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, roughness: 0.05, clearcoat: 1 })); vidro.position.set(cx, cy, 0.0393); g.add(vidro);
  for (let i = 0; i < 4; i++) { const [x, y] = xy([66 + i * 89.5, 277]); caixaR(0.0122, 0.0056, 0.0026, 0.0022, M(0x747c83, { roughness: 0.6 }), x, y, 0.0394, g); }
  const [dx, dy] = xy(FACE.dial), bt = new THREE.Group(); bt.position.set(dx, dy, 0.0383); g.add(bt); { cil(FACE.dial[2] * px, 0.0045, M(0x343a40, { roughness: 0.5 }), 0, 0, 0.0022, 'z', bt, 48, FACE.dial[2] * px * 0.95); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832; const d = K.caixa(0.0009, 0.0012, 0.004, M(0x24282c), Math.cos(a) * FACE.dial[2] * px * 0.985, Math.sin(a) * FACE.dial[2] * px * 0.985, 0.0021, bt); d.rotation.z = a; d.castShadow = false; } caixaR(0.0072, 0.0325, 0.0085, 0.0028, M(0x454c53, { roughness: 0.5 }), 0, 0, 0.0082, bt); caixaR(0.0013, 0.0072, 0.0006, 0.0006, M(0xf7f7f2), 0, 0.0118, 0.01262, bt); }
  const jacks = {}; for (const [n, p] of Object.entries(FACE.jacks)) { const [x, y] = xy(p), cor = n === 'COM' ? 0x1d2023 : 0xc3201b; const o = new THREE.Mesh(new THREE.TorusGeometry(0.0041, 0.0011, 12, 28), M(cor, { roughness: 0.4 })); o.position.set(x, y, 0.0387); g.add(o); cil(0.0031, 0.0004, M(0x050505, { roughness: 0.9 }), x, y, 0.0387, 'z', g, 20); jacks[n] = new THREE.Vector3(x, y, 0.039); }
  g.traverse((o) => { if (o.isMesh) o.userData.medidor = true; }); vidro.castShadow = false;
  let ch = '', ang = angulo('V='), alvo = ang; bt.rotation.z = -ang;
  return { g, jacks, lcd: cl,
    /** e = estado do visor (veja desenhaLcd); f = função na chave. Devolve true quando mudou alguma coisa na imagem. */
    mostrar(e, f) { const k = JSON.stringify(e) + f; if (k === ch) return false; ch = k; desenhaLcd(cl.getContext('2d'), 0, 0, 648, 336, e); tL.needsUpdate = true; if (f !== func) { func = f; alvo = angulo(f); pinta(); } return true; },
    /** Gira a chave até a função pedida. Devolve true enquanto está girando. */
    girar(dt) { if (Math.abs(alvo - ang) < 0.004) return false; ang += (alvo - ang) * Math.min(1, dt * 11); bt.rotation.z = -ang; return true; } };
}
const perfil = (THREE, ps) => ps.map(([r, y]) => new THREE.Vector2(r, y));
/** Ponta de prova com a agulha na origem, apontando o cabo para +z. cor = 0xc62828 ou 0x1c1e20. */
export function pontaDeProva(THREE, K, cor) {
  const g = new THREE.Group(), pl = K.M(cor, { roughness: 0.42 }), esc = K.M(0x141618, { roughness: 0.6 }), gira = (ps, m, s = 24) => { const o = new THREE.Mesh(new THREE.LatheGeometry(perfil(THREE, ps), s), m); o.rotation.x = Math.PI / 2; o.castShadow = true; g.add(o); return o; };
  gira([[0, 0], [0.00035, 0.0012], [0.0009, 0.004], [0.0009, 0.016]], K.mat.inox, 14); gira([[0.0017, 0.0155], [0.0021, 0.016], [0.0024, 0.028], [0.0034, 0.0315]], pl);
  gira([[0.0034, 0.0315], [0.0078, 0.0325], [0.008, 0.034], [0.0075, 0.0355], [0.0046, 0.0365], [0.0043, 0.045], [0.0052, 0.055], [0.0054, 0.085], [0.0046, 0.103], [0.0036, 0.108]], pl, 28); for (let i = 0; i < 7; i++) gira([[0.0054, 0.058 + i * 0.0045], [0.00585, 0.0592 + i * 0.0045], [0.0054, 0.0604 + i * 0.0045]], pl); gira([[0.0036, 0.107], [0.003, 0.109], [0.0027, 0.122], [0.0021, 0.128]], esc, 16);
  return { g, fim: 0.128 };
}
/** Pino banana de segurança, encaixado no borne: a origem é o borne e o cabo sai por +z e desce. */
export function pinoBanana(THREE, K, cor) { const g = new THREE.Group(), m = K.M(cor, { roughness: 0.42 }); K.cil(0.0036, 0.014, m, 0, 0, 0.007, 'z', g, 18); K.cil(0.0044, 0.003, m, 0, 0, 0.0145, 'z', g, 18); K.cil(0.003, 0.012, m, 0, -0.006, 0.0165, 'y', g, 14); return g; }
/** Alicate de miliampère: as garras abraçam o fio que passa na origem, na vertical. */
export function alicateMa(THREE, K) {
  const g = new THREE.Group(), am = K.M(0xe6a200, { roughness: 0.6 }), pr = K.M(0x24282c, { roughness: 0.5 }), corpo = new THREE.Group(); g.add(corpo);
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.0088, 0.0034, 14, 26, Math.PI * 0.93), pr); o.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 + 0.11 : Math.PI / 2 + 0.11); o.castShadow = true; corpo.add(o); }
  K.caixaR(0.021, 0.013, 0.05, 0.005, am, 0, 0, 0.036, corpo); K.caixaR(0.017, 0.0136, 0.03, 0.004, pr, 0, 0, 0.041, corpo); for (const s of [-1, 1]) { const o = K.caixaR(0.0055, 0.011, 0.02, 0.002, pr, s * 0.0118, 0, 0.032, corpo); o.rotation.y = s * 0.2; } K.cil(0.0026, 0.012, pr, 0, 0, 0.066, 'z', corpo, 14);
  return { g, fim: 0.072 };
}
