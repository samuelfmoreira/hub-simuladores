// Modelo 3D da plataforma KUKA KMP 600P e dos racks, em escala real (m), a partir das vistas do manual
// (Fig. 2-3 a 2-7, 4-1 e 8-1): 980 x 686 x 270 mm, para-choque laranja, fitas de LED nos quatro lados,
// dois scanners a laser em cantos opostos, câmeras 3D na frente e atrás, 4 botões de emergência, painel traseiro.
// Eixos do robô: x = frente, z = direita (esquerda = -z), y = altura.
import * as THREE from 'three';
import { COR, mat, novo, luz, metal, pintado, plastico, som, caixa, caixaR, cil, cilX, cilZ, cone, tubo, torno, prisma, textura, placa, parafusos, fundir, texTela, geoTampa } from './util3d.js';

export const CORES_LED = { apagada: 0x1c1f21, azul: 0x1e7bff, verde: 0x19e06b, roxa: 0xa23cff, vermelha: 0xff2a20, branca: 0xf4f6ff, amarela: 0xffc21a };
const oct = (c, l, ch) => { const a = c / 2, b = l / 2; return [[-a + ch, -b], [a - ch, -b], [a, -b + ch], [a, b - ch], [a - ch, b], [-a + ch, b], [-a, b - ch], [-a, -b + ch]]; };

export function criarKMP() {
  const g = new THREE.Group(); g.name = 'KMP600P';
  const corpo = new THREE.Group(); g.add(corpo);
  const fixo = new THREE.Group(); corpo.add(fixo);                 // tudo o que não se mexe em relação ao chassi (fundido no fim)
  const C = 0.98, L = 0.686, mCasca = pintado(COR.casca, 0.38), mCascaEsc = pintado(COR.cascaEsc, 0.45), mPreto = plastico(COR.preto, 0.45), mBor = plastico(COR.borracha, 0.9), mAco = metal(COR.aco), mJunta = plastico(0x2a2d30, 0.7);

  // ---- tração: 2 rodas motrizes no centro (acionamento diferencial) e 4 rodízios giratórios (Fig. 2-7)
  const rodas = [], rodizios = [];
  for (const s of [-1, 1]) {
    const r = new THREE.Group(); r.position.set(0, 0.075, s * 0.255); r.userData.vivo = true; corpo.add(r);
    r.add(cilZ(0.075, 0.05, mBor, 0, 0, 0, 32)); r.add(cilZ(0.05, 0.054, metal(0x6f777d, 0.4), 0, 0, 0, 24)); r.add(cilZ(0.018, 0.058, mAco, 0, 0, 0, 12));
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; r.add(cilZ(0.007, 0.056, mPreto, 0.034 * Math.cos(a), 0.034 * Math.sin(a), 0, 8)); }
    rodas.push(r);
    fixo.add(caixaR(0.2, 0.1, 0.07, mat(0x2b2f33, { metalness: 0.5, roughness: 0.5 }), 0, 0.105, s * 0.19, 0.012));       // motorredutor
  }
  for (const [x, z] of [[0.36, 0.24], [0.36, -0.24], [-0.36, 0.24], [-0.36, -0.24]]) {
    const gz = new THREE.Group(); gz.position.set(x, 0, z); gz.userData.vivo = true; corpo.add(gz);
    const roda = cilZ(0.038, 0.028, mBor, -0.022, 0.038, 0, 20); gz.add(roda); gz.add(cilZ(0.014, 0.032, mAco, -0.022, 0.038, 0, 10));
    for (const s of [-1, 1]) gz.add(caixa(0.05, 0.05, 0.003, mAco, -0.014, 0.058, s * 0.017)); gz.add(cil(0.022, 0.008, mAco, 0, 0.088, 0, 14));
    rodizios.push({ g: gz, roda, x, z, ang: 0 });
  }
  fixo.add(prisma(oct(C - 0.06, L - 0.06, 0.06), 0.01, mat(0x25282b, { metalness: 0.4, roughness: 0.6 }), 0.03, 0));     // fundo do chassi

  // ---- para-choque de segurança (borda de contato de borracha), faixa laranja e carcaças
  fixo.add(prisma(oct(C + 0.006, L + 0.006, 0.072), 0.014, mBor, 0.022, 0.004));
  fixo.add(prisma(oct(C - 0.002, L - 0.002, 0.069), 0.022, pintado(COR.laranja, 0.4), 0.036, 0.003));
  fixo.add(prisma(oct(C - 0.01, L - 0.01, 0.066), 0.118, mCasca, 0.058, 0.005));
  fixo.add(prisma(oct(C - 0.012, L - 0.012, 0.066), 0.012, mJunta, 0.176, 0));
  for (const sx of [1, -1]) { const t = prisma(oct(0.188, L - 0.016, 0.055), 0.074, mCasca, 0.188, 0.006); t.position.x = sx * (C / 2 - 0.102); fixo.add(t); }
  // frisos entre os painéis da carcaça, parafusos de fixação e grades de ventilação
  for (const sz of [-1, 1]) {
    for (const x of [-0.29, 0.29]) fixo.add(caixa(0.003, 0.112, 0.004, mJunta, x, 0.117, sz * (L / 2 + 0.0005)));
    for (let i = 0; i < 9; i++) fixo.add(caixa(0.05, 0.004, 0.004, mJunta, -0.39 + 0.0, 0.092 + i * 0.008, sz * (L / 2 + 0.0008)));
    for (let i = 0; i < 9; i++) fixo.add(caixa(0.05, 0.004, 0.004, mJunta, 0.39, 0.092 + i * 0.008, sz * (L / 2 + 0.0008)));
  }
  const pf = []; for (const sz of [-1, 1]) for (const x of [-0.44, -0.3, -0.1, 0.1, 0.3, 0.44]) for (const y of [0.066, 0.168]) pf.push([x, y, sz * (L / 2 + 0.001)]);
  fixo.add(parafusos(pf, 0.0045, mAco, 'z', 0.004));
  const pf2 = []; for (const sx of [-1, 1]) for (const z of [-0.26, -0.13, 0.13, 0.26]) for (const y of [0.066, 0.168]) pf2.push([sx * (C / 2 + 0.001), y, z]);
  fixo.add(parafusos(pf2, 0.0045, mAco, 'x', 0.004));
  // faixa lateral escura com as setas duplas (vista esquerda, Fig. 2-5) e miolo sob a placa
  const texFaixa = textura(512, 64, (c, w, h) => {
    c.fillStyle = '#4a4e52'; c.fillRect(0, 0, w, h); c.fillStyle = '#f26a1b';
    const seta = (x) => { c.beginPath(); c.moveTo(x + 14, 12); c.lineTo(x, 32); c.lineTo(x + 14, 52); c.lineTo(x + 22, 52); c.lineTo(x + 8, 32); c.lineTo(x + 22, 12); c.closePath(); c.fill(); };
    seta(24); seta(42); seta(w - 66); seta(w - 48);
  });
  const mFaixa = pintado(COR.faixa, 0.5), mFaixaTex = new THREE.MeshStandardMaterial({ map: texFaixa, roughness: 0.5, envMapIntensity: 0.6 });
  for (const s of [-1, 1]) { const f = som(new THREE.Mesh(new THREE.BoxGeometry(C - 0.42, 0.074, 0.012), [mFaixa, mFaixa, mFaixa, mFaixa, mFaixaTex, mFaixaTex])); f.position.set(0, 0.225, s * (L / 2 - 0.012)); corpo.add(f); }
  fixo.add(caixa(C - 0.42, 0.07, L - 0.04, mFaixa, 0, 0.223, 0));
  // tampas superiores: frisos, alças embutidas e seta de sentido de marcha
  for (const sx of [1, -1]) {
    fixo.add(caixa(0.003, 0.002, L - 0.14, mJunta, sx * 0.44, 0.2625, 0));
    for (const z of [-0.2, 0.2]) fixo.add(caixaR(0.07, 0.004, 0.022, mJunta, sx * 0.415, 0.262, z, 0.002));
  }
  { const seta = placa('▲', 0.05, 0.05, '#f26a1b', '#dfe2e4'); seta.rotation.x = -Math.PI / 2; seta.rotation.z = -Math.PI / 2; seta.position.set(0.44, 0.2628, 0); fixo.add(seta); }

  // ---- placa de capacidade de carga (sobe 80 mm) com a câmera voltada para cima no centro (Fig. 2-6)
  const lift = new THREE.Group(); corpo.add(lift);
  const liftFixo = new THREE.Group(); lift.add(liftFixo);
  liftFixo.add(caixaR(0.60, 0.014, 0.62, mat(COR.placa, { roughness: 0.62, metalness: 0.45, envMapIntensity: 0.6 }), 0, 0.263, 0, 0.004));
  for (const z of [-0.2, 0.2]) for (const x of [-0.17, 0.17]) liftFixo.add(caixaR(0.2, 0.003, 0.12, plastico(0x1b1d1f, 0.95), x, 0.2712, z, 0.001));        // sapatas antiderrapantes
  liftFixo.add(cil(0.14, 0.003, mat(0x2a2c2e, { metalness: 0.5, roughness: 0.4 }), 0, 0.2715, 0, 40));
  liftFixo.add(cil(0.022, 0.004, mat(0x08090a, { roughness: 0.05, metalness: 0.6, envMapIntensity: 1.4 }), 0, 0.2735, 0, 24));                                // lente da câmera do rack
  const pl = []; for (const [x, z] of [[0.28, 0.29], [0.28, -0.29], [-0.28, 0.29], [-0.28, -0.29], [0, 0.29], [0, -0.29], [0.28, 0], [-0.28, 0]]) pl.push([x, 0.2702, z]);
  liftFixo.add(parafusos(pl, 0.006, metal(0x6f777d, 0.4), 'y', 0.002));
  for (const z of [0.1, -0.1]) liftFixo.add(cil(0.011, 0.004, metal(COR.cobre, 0.3), 0.235, 0.2715, z, 14));                                                  // interruptores de proximidade de detecção de carga
  { const t = placa('MAX 600 kg', 0.16, 0.03, '#c9cdd0', '#34373a'); t.rotation.x = -Math.PI / 2; t.rotation.z = -Math.PI / 2; t.position.set(-0.262, 0.2706, 0); liftFixo.add(t); }
  const anelCam = cil(0.03, 0.0036, luz(0x14d2e0, 0x14d2e0), 0, 0.2725, 0, 28); lift.add(anelCam);
  const colunas = []; for (const [x, z] of [[0.22, 0.24], [0.22, -0.24], [-0.22, 0.24], [-0.22, -0.24]]) { const c = cil(0.014, 0.09, metal(0xd5dadd, 0.15), x, 0.212, z, 14); lift.add(c); colunas.push(c); }
  const fole = []; for (let i = 0; i < 5; i++) { const f = caixaR(0.50 - (i % 2) * 0.03, 0.006, 0.52 - (i % 2) * 0.03, mBor, 0, 0.25, 0, 0.002); f.userData.vivo = true; corpo.add(f); fole.push(f); }

  // ---- fitas de LED nos quatro lados (com difusor) e o clarão delas no piso
  const mLed = novo(0x1c1f21, { emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3, toneMapped: false }), mLed2 = mLed.clone();
  corpo.add(caixaR(0.008, 0.016, 0.40, mLed, C / 2 + 0.001, 0.128, 0, 0.003)); corpo.add(caixaR(0.008, 0.016, 0.40, mLed2, -C / 2 - 0.001, 0.128, 0, 0.003));
  for (const s of [-1, 1]) corpo.add(caixaR(0.52, 0.012, 0.008, s > 0 ? mLed : mLed2, 0, 0.064, s * (L / 2 + 0.001), 0.003));
  fixo.add(caixa(0.004, 0.024, 0.42, mJunta, C / 2 - 0.0005, 0.128, 0)); fixo.add(caixa(0.004, 0.024, 0.42, mJunta, -C / 2 + 0.0005, 0.128, 0));
  const texBrilho = textura(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  const mBrilho = new THREE.MeshBasicMaterial({ map: texBrilho, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.42), mBrilho); brilho.rotation.x = -Math.PI / 2; brilho.position.y = 0.006; brilho.renderOrder = 3; brilho.userData.fantasma = true; corpo.add(brilho);
  const luzLed = new THREE.PointLight(0xffffff, 0, 2.4, 2); luzLed.position.set(0, 0.12, 0); corpo.add(luzLed);

  // ---- scanners a laser de segurança em cantos opostos (Fig. 2-22), plano de leitura a 170 mm do piso, com o nicho aberto de 270°
  const scanners = [], mLaser = new THREE.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  for (const [sx, sz] of [[1, -1], [-1, 1]]) {
    const s = new THREE.Group(); s.position.set(sx * (C / 2 - 0.058), 0, sz * (L / 2 - 0.058)); corpo.add(s);
    const nicho = caixa(0.11, 0.082, 0.11, mat(0x16181a, { roughness: 0.8 }), -sx * 0.014, 0.176, -sz * 0.014); nicho.rotation.y = Math.PI / 4; s.add(nicho);
    s.add(cil(0.05, 0.026, plastico(0x23262a, 0.4), 0, 0.15, 0, 28)); s.add(cil(0.045, 0.036, mat(0x0a0b0c, { roughness: 0.06, metalness: 0.5, envMapIntensity: 1.5 }), 0, 0.181, 0, 28));
    s.add(cil(0.05, 0.014, pintado(COR.amarelo, 0.45), 0, 0.206, 0, 28)); s.add(cil(0.03, 0.004, mPreto, 0, 0.215, 0, 20));
    const ledOn = cil(0.005, 0.004, luz(0x0a3a14, 0x19e06b), sx * 0.022, 0.2135, sz * 0.012, 10), ledOff = cil(0.005, 0.004, luz(0x3a0a0a, 0xff2a20), sx * 0.012, 0.2135, sz * 0.022, 10); s.add(ledOn, ledOff);
    // feixe do laser varrendo (só desenho: a detecção é feita no núcleo)
    const feixe = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.004), mLaser); feixe.geometry.translate(0.6, 0, 0); feixe.position.y = 0.17; feixe.userData.vivo = true; feixe.userData.fantasma = true; s.add(feixe);
    const leque = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40, 0, Math.PI * 1.5), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    leque.rotation.x = -Math.PI / 2; leque.rotation.z = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5; leque.position.y = 0.17; leque.userData.vivo = true; leque.userData.fantasma = true; s.add(leque);
    scanners.push({ g: s, ledOn, ledOff, feixe, leque, fase: sx > 0 ? 0 : 2 });
  }
  // ---- câmeras 3D na frente e atrás (janela escura com lentes e emissores), a 225 mm do piso; alto-falante na lateral direita
  for (const sx of [1, -1]) {
    fixo.add(caixaR(0.008, 0.04, 0.15, mat(0x08090a, { roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 }), sx * (C / 2 - 0.0005), 0.225, 0, 0.003));
    for (const z of [-0.045, 0.045]) fixo.add(cilX(0.009, 0.004, mat(0x1b2f55, { roughness: 0.08, metalness: 0.8, envMapIntensity: 1.5 }), sx * (C / 2 + 0.004), 0.225, z, 14));
    fixo.add(cilX(0.005, 0.004, mat(0x3a0f0f, { roughness: 0.2, emissive: 0x7a0c08, emissiveIntensity: 0.6 }), sx * (C / 2 + 0.004), 0.225, 0, 10));
  }
  { const tf = textura(64, 64, (c) => { c.fillStyle = '#dfe2e4'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#3b3f43'; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(8 + i * 8, 8 + j * 8, 2.2, 0, 7); c.fill(); } });
    const af = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshStandardMaterial({ map: tf, roughness: 0.6 })); af.position.set(-0.19, 0.125, L / 2 + 0.0012); fixo.add(af); }

  // ---- 4 botões de parada de emergência nos cantos (frente e traseira)
  const estops = [];
  [[1, -1], [1, 1], [-1, -1], [-1, 1]].forEach(([sx, sz], i) => {      // 0 dianteiro esquerdo, 1 dianteiro direito, 2 traseiro esquerdo, 3 traseiro direito
    const e = new THREE.Group(); e.position.set(sx * (C / 2 + 0.001), 0.118, sz * 0.285);
    const anel = cilX(0.031, 0.006, pintado(COR.amarelo, 0.5), sx * 0.003, 0, 0, 28), cog = new THREE.Group(); cog.position.x = sx * 0.016;
    const cab = som(new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pintado(COR.vermelho, 0.3))); cab.rotation.z = -sx * Math.PI / 2; cab.scale.y = 0.55; cog.add(cab); cog.add(cilX(0.021, 0.006, pintado(COR.vermelho, 0.3), -sx * 0.003, 0, 0, 20));
    e.add(anel, cog, cilX(0.011, 0.014, mat(0x7a1512), sx * 0.006, 0, 0, 16));
    e.userData = { clique: { tipo: 'estop', i }, dica: 'Botão de parada de emergência (clique para pressionar / girar para soltar)' }; e.traverse((m) => { m.userData = e.userData; });
    corpo.add(e); estops.push({ g: e, cog, sx });
  });
  // ---- frente: botão de Reset (Fig. 2-3, item 5)
  const mResetF = luz(0xdfe6f2, 0x4aa3ff);
  const resetF = cilX(0.014, 0.008, mResetF, C / 2 + 0.004, 0.112, 0.17, 20); resetF.userData = { clique: { tipo: 'resetSegura' }, dica: 'Botão de Reset: segure por 2 s' }; corpo.add(resetF);
  fixo.add(cilX(0.018, 0.004, metal(COR.inox, 0.3), C / 2 + 0.001, 0.112, 0.17, 20));
  // ---- traseira: painéis de operação esquerdo e direito, portas de serviço e a porta de carregamento (Fig. 2-4 e 8-1)
  const xT = -C / 2 - 0.002;
  for (const [z, larg] of [[0.19, 0.13], [-0.19, 0.13]]) fixo.add(caixaR(0.005, 0.062, larg, pintado(0xc9cdd0, 0.35), xT, 0.112, z, 0.002));
  fixo.add(caixaR(0.012, 0.07, 0.13, mat(0x0e0f10, { roughness: 0.6 }), xT + 0.002, 0.11, 0, 0.004));
  for (const z of [-0.03, 0.03]) fixo.add(caixaR(0.008, 0.03, 0.022, metal(COR.cobre, 0.25), xT - 0.006, 0.11, z, 0.003));                 // contatos de carga (cobre)
  for (const z of [-0.058, 0.058]) { const pg = cone(0.009, 0.006, 0.012, mat(0x2b2d30), xT - 0.006, 0.11, z, 12); pg.rotation.z = Math.PI / 2; fixo.add(pg); }   // pinos-guia
  const botaoT = (z, raio, material, dados) => { const b = cilX(raio, 0.01, material, xT - 0.006, 0.118, z, 20); b.userData = dados; corpo.add(b); fixo.add(cilX(raio + 0.004, 0.004, metal(COR.inox, 0.3), xT - 0.002, 0.118, z, 20)); return b; };
  const mStandby = luz(0xe8ebee, 0xffffff), mResetT = luz(0xcfe0f7, 0x4aa3ff), mStart = luz(0xd8f0dd, 0x2be06f);
  botaoT(0.225, 0.012, mStandby, { clique: { tipo: 'abrirAba', aba: 'amr' }, dica: 'Botão de stand-by (painel de operação): use a aba AMR' });
  botaoT(0.165, 0.012, mResetT, { clique: { tipo: 'resetSegura' }, dica: 'Botão de Reset: segure por 2 s' });
  botaoT(-0.165, 0.012, mat(0x1a1c1e, { roughness: 0.4 }), { clique: { tipo: 'abrirAba', aba: 'amr' }, dica: 'Interruptor de modo: use a aba AMR' });
  const chaveAla = caixa(0.008, 0.005, 0.022, metal(COR.inox, 0.3), xT - 0.012, 0.118, -0.165); chaveAla.userData.vivo = true; corpo.add(chaveAla);
  botaoT(-0.225, 0.012, mStart, { clique: { tipo: 'abrirAba', aba: 'amr' }, dica: 'Botão Iniciar: use a aba AMR' });
  for (const [z, t] of [[0.225, 'STANDBY'], [0.165, 'RESET'], [-0.165, 'AUT·MAN·FREIO'], [-0.225, 'START']]) { const e = placa(t, 0.05, 0.011, '#3b4147', '#c9cdd0'); e.rotation.y = -Math.PI / 2; e.position.set(xT - 0.0028, 0.094, z); fixo.add(e); }
  for (const z of [-0.105, -0.128]) { fixo.add(caixaR(0.006, 0.02, 0.02, mat(0x2b2d30), xT - 0.002, 0.134, z + 0.2, 0.003)); }                   // Ethernet e porta de depuração (com tampa)
  { const e = placa('KMP 600P\n48 V · 163 kg · carga 600 kg', 0.11, 0.032, '#22262a', '#d9dcde', { borda: '#8a9196' }); e.rotation.y = -Math.PI / 2; e.position.set(xT + 0.0005, 0.158, 0); fixo.add(e);
    for (const z of [-0.33, 0.33]) { /* cantos livres para os botões de emergência */ } }
  // etiquetas de aviso nas laterais (risco de esmagamento na elevação) e número do veículo
  for (const s of [-1, 1]) { const e = placa('NÃO SUBIR', 0.085, 0.03, '#17191b', '#f0c400', { icone: 'aviso' }); e.position.set(s < 0 ? 0.33 : -0.33, 0.152, s * (L / 2 + 0.0014)); e.rotation.y = s < 0 ? Math.PI : 0; fixo.add(e); }

  // ---- lado esquerdo: touchscreen com a tela viva, modelo e número do veículo (Fig. 2-5)
  const tela = document.createElement('canvas'); tela.width = 256; tela.height = 144;
  const texT = new THREE.CanvasTexture(tela); texT.colorSpace = THREE.SRGBColorSpace;
  const touch = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.059), new THREE.MeshBasicMaterial({ map: texT, toneMapped: false }));
  touch.position.set(0.19, 0.124, -L / 2 - 0.0022); touch.rotation.y = Math.PI; touch.userData = { clique: { tipo: 'abrirJanela', janela: 'touch' }, dica: 'Touchscreen da KMP (clique para abrir)' }; corpo.add(touch);
  fixo.add(caixaR(0.122, 0.076, 0.005, mat(0x101113, { roughness: 0.25, envMapIntensity: 1 }), 0.19, 0.124, -L / 2 + 0.0006, 0.004));
  const texLado = textura(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f26a1b'; c.font = '700 54px Arial, Helvetica, sans-serif'; c.textBaseline = 'middle'; c.fillText('KMP 600P', 8, 66); c.fillStyle = '#5b6167'; c.font = '600 40px Arial, Helvetica, sans-serif'; c.fillText('00001', 372, 68); });
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.10), new THREE.MeshStandardMaterial({ map: texLado, transparent: true, roughness: 0.6 })); d.position.set(s < 0 ? -0.18 : 0.02, 0.118, s * (L / 2 + 0.0012)); d.rotation.y = s < 0 ? Math.PI : 0; corpo.add(d); }
  fundir(fixo); fundir(liftFixo);

  // ---- atualização a partir do estado do núcleo
  let fase = 0, giro = 0;
  function atualizar(a, tAnim, dt, opc = {}) {
    lift.position.y = a.lift; for (const c of colunas) { c.scale.y = Math.max(0.2, (0.05 + a.lift) / 0.09); c.position.y = 0.262 - 0.045 * c.scale.y; }
    fole.forEach((f, i) => { f.visible = a.lift > 0.003; f.position.y = 0.256 + a.lift * (i + 0.5) / 5; });
    // rodas: cada motriz gira com a sua velocidade (v ± w·bitola/2); os rodízios se alinham com o movimento local
    const vE = a.v + a.w * 0.255, vD = a.v - a.w * 0.255; fase += vE * dt / 0.075; giro += vD * dt / 0.075; rodas[0].rotation.z = -fase; rodas[1].rotation.z = -giro;
    for (const r of rodizios) { const vx = a.v - a.w * r.z, vz = a.w * r.x; if (Math.hypot(vx, vz) > 0.01) { let d = Math.atan2(-vz, vx) - r.ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; r.ang += d * Math.min(1, dt * 9); } r.g.rotation.y = r.ang; r.roda.rotation.y += Math.hypot(vx, vz) * dt / 0.038; }
    // fita de LED conforme a tabela do manual (2.2.13)
    const led = a.led; let cor = CORES_LED.apagada, cor2 = null, k = 1;
    if (led.cor === 'amarela-branca') { cor = CORES_LED.amarela; cor2 = CORES_LED.branca; } else cor = CORES_LED[led.cor] ?? CORES_LED.apagada;
    const t = tAnim;
    if (led.modo === 'pisca') k = (t % 1) < 0.5 ? 1 : 0.04; else if (led.modo === 'pulsa') k = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.4)); else if (led.modo === 'flash') k = (t % 2) < 0.18 ? 1 : 0.03;
    const cFinal = cor2 != null && (t % 2) >= 1 ? cor2 : cor, apag = led.cor === 'apagada';
    for (const m of [mLed, mLed2]) { m.emissive.setHex(apag ? 0 : cFinal); m.emissiveIntensity = apag ? 0 : 0.06 + 0.82 * k; m.color.setHex(apag ? 0x1c1f21 : cFinal); if (!apag) m.color.multiplyScalar(0.35 + 0.4 * k); }
    luzLed.color.setHex(cFinal); luzLed.intensity = apag ? 0 : 0.5 * k; mBrilho.color.setHex(cFinal); mBrilho.opacity = apag ? 0 : 0.2 * k;
    // botões iluminados
    const ligada = a.energia !== 'off';
    mStandby.emissiveIntensity = ligada ? 1.2 : 0;
    const piscaStart = a.energia === 'on' && (a.modo !== a.chave || (a.chave === 'FREIO' && !a.freioSolto && a.modo !== 'FREIO'));
    mStart.emissiveIntensity = a.energia === 'on' ? (piscaStart ? ((t % 1) < 0.5 ? 1.4 : 0) : 1.4) : a.energia === 'standby' ? ((t % 1) < 0.5 ? 0.8 : 0) : 0;
    const resetLuz = a.energia === 'on' ? (a.emerg ? ((t % 1) < 0.5 ? 1.5 : 0) : (a.precisaReset || a.bumper || a.erro ? 0.2 : 1.2)) : 0;
    mResetT.emissiveIntensity = resetLuz; mResetF.emissiveIntensity = resetLuz;
    chaveAla.rotation.x = a.chave === 'AUT' ? -0.7 : a.chave === 'MAN' ? 0 : 0.7;
    estops.forEach((e, i) => { e.cog.position.x = e.sx * (a.estop[i] ? 0.009 : 0.016); });
    const varre = a.energia === 'on' && a.modo === 'AUT' && opc.campos !== false;
    for (const s of scanners) {
      const on = a.energia === 'on' && !(a.paradaSeg || a.campo); s.ledOn.material.emissiveIntensity = on ? 2 : 0; s.ledOff.material.emissiveIntensity = a.energia === 'on' && !on ? 2.2 : 0;
      s.feixe.visible = s.leque.visible = varre; if (varre) { s.fase += dt * 31; s.feixe.rotation.y = s.fase; s.leque.material.opacity = 0.018; }
    }
    mLaser.opacity = varre ? 0.5 : 0;
    anelCam.material.emissiveIntensity = a.energia === 'on' && a.luzes.qrRack ? 1.8 : a.energia === 'on' ? 0.5 : 0.05;
  }
  // tela viva do touchscreen no corpo do robô (miniatura da página Home)
  function pintarTela(a, fleet) {
    const c = tela.getContext('2d'); c.fillStyle = a.energia === 'off' ? '#050607' : '#3d3f44'; c.fillRect(0, 0, 256, 144);
    if (a.energia === 'off') { texT.needsUpdate = true; return; }
    c.fillStyle = '#2f3135'; c.fillRect(0, 0, 30, 144); c.fillStyle = '#f26a1b'; c.fillRect(0, 2, 3, 26);
    if (a.energia !== 'on') { c.fillStyle = '#f26a1b'; c.font = '600 16px Arial'; c.fillText(a.energia === 'boot' ? 'Starting…' : 'Standby', 44, 76); texT.needsUpdate = true; return; }
    c.fillStyle = '#35c24a'; c.fillRect(170, 8, 34, 14); c.fillStyle = '#fff'; c.font = '700 11px Arial'; c.fillText(`${Math.round(a.soc)}%`, 173, 19);
    c.fillStyle = '#e9ebee'; c.font = '600 12px Arial'; c.fillText('Plant B1', 40, 44); c.fillText('ID:00001', 186, 44);
    c.fillStyle = '#f26a1b'; c.font = '600 12px Arial'; c.fillText((fleet && fleet.txt) || 'No task', 40, 74);
    c.fillStyle = a.localizado ? '#35c24a' : '#e0a040'; c.beginPath(); c.arc(48, 116, 7, 0, 7); c.fill(); c.fillStyle = '#e9ebee'; c.font = '600 13px Arial'; c.fillText(a.localizado ? 'Located' : 'Locating......', 62, 121);
    texT.needsUpdate = true;
  }
  return { grupo: g, atualizar, pintarTela, lift };
}

// ============================================================================ racks (1000 x 1000 mm, pernas de 50 x 50 mm)
const grade = (() => { let t; return () => t || (t = texTela('#4a5258', 12)); })();
// peça da célula: bruta (fundido escuro, com rebarba) e usinada (face torneada brilhante, furo e rebaixo)
// Cada uma é montada uma vez e depois clonada (as cópias dividem a mesma malha).
let tplBruta = null, tplUsinada = null;
export function pecaBruta() {
  if (!tplBruta) { const g = new THREE.Group(), m = mat(0x5a5e61, { metalness: 0.45, roughness: 0.82, envMapIntensity: 0.5 });           // ferro fundido: ângulos de saída, linha de partição, canal de ataque quebrado e sobremetal
    g.add(torno([[0, 0], [0.058, 0], [0.065, 0.004], [0.066, 0.014], [0.0645, 0.016], [0.0635, 0.029], [0.059, 0.033], [0.047, 0.034], [0.044, 0.038], [0.0405, 0.09], [0.037, 0.094], [0, 0.094]], m, 30));
    g.add(caixaR(0.016, 0.012, 0.02, m, 0.068, 0.015, 0, 0.003)); g.add(cil(0.012, 0.006, mat(0x6d7275, { metalness: 0.6, roughness: 0.6 }), 0.012, 0.096, 0.008, 10)); fundir(g); tplBruta = g; }
  return tplBruta.clone();
}
export function pecaUsinada() {
  if (!tplUsinada) { const g = new THREE.Group(), m = metal(0xd3d8dc, 0.16), esc = mat(0x0f1011, { roughness: 0.6 });                         // flange torneada: faces limpas, chanfros, furo passante e 6 furos de fixação
    g.add(torno([[0.019, 0], [0.057, 0], [0.06, 0.003], [0.06, 0.025], [0.058, 0.028], [0.041, 0.028], [0.038, 0.031], [0.038, 0.085], [0.0365, 0.088], [0.021, 0.088], [0.019, 0.086], [0.019, 0]], m, 40));
    g.add(cil(0.019, 0.004, esc, 0, 0.0845, 0, 20)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(cil(0.0045, 0.002, esc, 0.0495 * Math.cos(a), 0.0284, 0.0495 * Math.sin(a), 10)); }
    g.add(cil(0.0585, 0.0006, metal(0xeef1f3, 0.06), 0, 0.0283, 0, 40)); fundir(g); tplUsinada = g; }
  return tplUsinada.clone();
}

export function criarRack(modelo, codigo) {
  const g = new THREE.Group(); g.name = `rack-${codigo}`; const fixo = new THREE.Group(); g.add(fixo);
  const corQ = modelo === 10001 ? 0x2f66a8 : modelo === 10002 ? 0x6f777d : 0x3d8f5a, mAco = pintado(corQ, 0.45), mZn = metal(0xaab1b5, 0.4);
  const altura = modelo === 10001 ? 1.50 : modelo === 10002 ? 1.05 : 0.80, base = 0.315;
  for (const [x, z] of [[0.475, 0.475], [0.475, -0.475], [-0.475, 0.475], [-0.475, -0.475]]) {
    fixo.add(caixaR(0.05, altura - 0.012, 0.05, mAco, x, altura / 2 + 0.006, z, 0.006, 2)); fixo.add(caixa(0.08, 0.008, 0.08, mat(0x1c1e20, { roughness: 0.8 }), x, 0.004, z)); fixo.add(caixa(0.054, 0.004, 0.054, plastico(0x17191b), x, altura + 0.002, z));
    fixo.add(caixa(0.012, 0.09, 0.09, mAco, x - Math.sign(x) * 0.03, base - 0.03, z - Math.sign(z) * 0.06));      // mão-francesa de reforço
  }
  const quadro = (y, esp = 0.04) => { for (const s of [-1, 1]) { fixo.add(caixa(0.9, esp, 0.04, mAco, 0, y, s * 0.475)); fixo.add(caixa(0.04, esp, 0.9, mAco, s * 0.475, y, 0)); } };
  quadro(base + 0.02); quadro(altura - 0.02);
  // fundo metálico com a placa de detecção de carga e o código QR do rack (lido pela câmera voltada para cima)
  fixo.add(caixa(0.92, 0.006, 0.92, mZn, 0, base + 0.043, 0)); for (const z of [-0.3, 0, 0.3]) fixo.add(caixa(0.9, 0.03, 0.03, mAco, 0, base + 0.026, z));
  const texQR = textura(128, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#111'; let s = [...codigo].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7); for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { s = (s * 1103515245 + 12345) & 0x7fffffff; if (i === 0 || j === 11 || ((s >> 8) & 1)) c.fillRect(16 + j * 8, 16 + i * 8, 8, 8); } });
  const qr = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: texQR })); qr.rotation.x = Math.PI / 2; qr.position.y = base + 0.0095; g.add(qr);
  fixo.add(caixa(0.16, 0.004, 0.16, plastico(0xf4f5f3), 0, base + 0.0085, 0));
  // plaqueta de identificação com o código do rack (duas faces)
  for (const s of [-1, 1]) { const e = placa(`RACK ${codigo}`, 0.3, 0.07, '#17191b', '#f2f3f0', { borda: '#17191b' }); e.position.set(0, base + 0.02, s * 0.4962); e.rotation.y = s < 0 ? Math.PI : 0; fixo.add(e); }
  const itens = []; let brutas = [], usinadas = [];
  if (modelo === 10001) {                       // prateleiras com caixas KLT azuis (kits): cada caixa leva tampas e parafusos do produto
    for (const y of [0.78, 1.20]) { quadro(y, 0.03); fixo.add(caixa(0.9, 0.012, 0.9, mZn, 0, y + 0.02, 0)); }
    for (const z of [-0.475, 0.475]) { const d = caixa(1.3, 0.025, 0.012, mAco, 0, 0.56, z); d.rotation.z = 0.78; fixo.add(d); }                                   // contraventamento
    const mKlt = plastico(0x1f5fb4, 0.55), mKltEsc = plastico(0x194c90, 0.6), mTampa = plastico(0xf1f3f4, 0.45), mEtq = plastico(0xf7f3e2, 0.8);
    for (const y of [base + 0.046, 0.80 + 0.026, 1.22 + 0.026]) for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      const b = new THREE.Group(); b.add(caixaR(0.38, 0.2, 0.38, mKlt, 0, 0.1, 0, 0.012, 2)); b.add(caixa(0.39, 0.022, 0.39, mKltEsc, 0, 0.195, 0)); b.add(caixa(0.34, 0.008, 0.34, mat(0x12325e, { roughness: 0.8 }), 0, 0.2035, 0));
      for (let i = 0; i < 9; i++) { const t = som(new THREE.Mesh(geoTampa, mTampa)); t.scale.setScalar(0.78); t.position.set(-0.11 + (i % 3) * 0.11, 0.219, -0.11 + Math.floor(i / 3) * 0.11); b.add(t); }
      b.add(caixa(0.1, 0.06, 0.004, mEtq, 0, 0.11, 0.192)); b.add(caixa(0.1, 0.06, 0.004, mEtq, 0, 0.11, -0.192)); fundir(b); b.position.set(x, y, z); g.add(b); itens.push(b);
    }
  } else if (modelo === 10002) {                // contentor aramado: as peças caem dentro e o monte sobe
    const mGrade = new THREE.MeshStandardMaterial({ map: grade().clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, color: 0xc4cace }); mGrade.map.repeat.set(10, 7); mGrade.map.needsUpdate = true;
    for (const [rx, x, z] of [[0, 0, 0.475], [0, 0, -0.475], [1, 0.475, 0], [1, -0.475, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.66), mGrade); p.position.set(x, base + 0.05 + 0.33, z); if (rx) p.rotation.y = Math.PI / 2; p.castShadow = true; g.add(p); }
    for (const y of [base + 0.38, base + 0.6]) for (const s of [-1, 1]) { fixo.add(cilX(0.006, 0.92, mZn, 0, y, s * 0.478, 8)); fixo.add(cilZ(0.006, 0.92, mZn, s * 0.478, y, 0, 8)); }
    const texPecas = textura(128, 128, (c) => { c.fillStyle = '#8f1d18'; c.fillRect(0, 0, 128, 128); let s = 9; for (let i = 0; i < 300; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; const x = s % 128, y = (s >> 8) % 128; c.fillStyle = ['#d8362c', '#b0261f', '#e0473d', '#7d1713'][(s >> 16) % 4]; c.beginPath(); c.ellipse(x, y, 9, 6, (s >> 4) % 3, 0, 7); c.fill(); } });
    const monte = caixa(0.9, 1, 0.9, new THREE.MeshStandardMaterial({ map: texPecas, roughness: 0.6 }), 0, 0, 0); g.add(monte); itens.push(monte);
    // camada de cima do monte: tampas soltas de verdade (uma malha só)
    const N = 46, im = new THREE.InstancedMesh(geoTampa, plastico(0xd8362c, 0.45), N), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let s = 41; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < N; i++) { e.set((rnd() - 0.5) * 1.1, rnd() * 6, (rnd() - 0.5) * 1.1); q.setFromEuler(e); mx.compose(new THREE.Vector3((rnd() - 0.5) * 0.78, rnd() * 0.035, (rnd() - 0.5) * 0.78), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, mx); } im.castShadow = true; g.add(im); itens.push(im);
  } else {                                      // carro-bandeja: 16 ninhos numa bandeja a 0,80 m (peça bruta vai, peça usinada volta)
    fixo.add(caixaR(0.98, 0.03, 0.98, plastico(0x2b2e30, 0.7), 0, altura + 0.015, 0, 0.008)); fixo.add(cilX(0.014, 0.9, mZn, 0, altura - 0.12, -0.52, 10)); for (const x of [-0.44, 0.44]) fixo.add(caixa(0.02, 0.02, 0.07, mZn, x, altura - 0.12, -0.5));
    for (let i = 0; i < 16; i++) { const x = -0.33 + (i % 4) * 0.22, z = -0.33 + Math.floor(i / 4) * 0.22; fixo.add(cil(0.075, 0.004, plastico(0x3f4448, 0.6), x, altura + 0.031, z, 20));
      const b = pecaBruta(); b.position.set(x, altura + 0.033, z); g.add(b); brutas.push(b); const u = pecaUsinada(); u.position.set(x, altura + 0.033, z); g.add(u); usinadas.push(u); }
  }
  fundir(fixo);
  // r = estado do rack; cel = estado da célula quando este rack está nela (ninho vazio enquanto a peça está no robô ou na máquina)
  function atualizar(r, cel) {
    if (modelo === 10001) { const n = Math.round(r.nivel * 12); itens.forEach((b, i) => { b.visible = i < n; }); }
    else if (modelo === 10002) { const m = itens[0], h = Math.max(0.001, 0.6 * r.nivel); m.visible = r.nivel > 0.01; m.scale.y = h; m.position.y = base + 0.05 + h / 2; itens[1].visible = r.nivel > 0.03; itens[1].position.y = base + 0.06 + h; }
    else { const n = Math.round(r.nivel * 16); for (let i = 0; i < 16; i++) { const fora = cel && cel.vazio === i; brutas[i].visible = i < n && !fora; usinadas[i].visible = i >= n && !fora; } }
  }
  // posição (no referencial do rack) do ninho i da bandeja, para o robô da célula
  const pecaLocal = (i) => new THREE.Vector3(-0.33 + (i % 4) * 0.22, altura + 0.033, -0.33 + Math.floor(i / 4) * 0.22);
  return { grupo: g, atualizar, modelo, pecaLocal };
}

export { mat, som, caixa, cil, textura, COR };
