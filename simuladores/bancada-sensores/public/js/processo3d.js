// Bancada de sensores em 3D (three.js local, sem internet). Tudo modelado por código, em metros e em escala real:
// esteira de 1,6 m em perfil de alumínio, sensores com as medidas da folha de dados, S7-1200 de 90 x 100 x 75 mm,
// botoeiras de 22 mm na altura da mão. A cena só mostra o estado que vem do servidor: nada aqui decide a simulação.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { criarKit, CORES_LED } from './kit3d.js';
import { montarAparelhos } from './painel3d.js';
import { criarRender } from './render3d.js';
import { nomeBorne } from './ligacao.js';

const Y0 = 0.80;            // topo da correia
const ZG = 0.08;            // linha da guia: a face das peças fica aqui, do lado dos sensores
const HF = 0.035;           // altura do feixe acima da correia
const LB = 0.2;             // largura da correia
const DIM = { caixa: [0.09, 0.07, 0.07], bloco: [0.07, 0.05, 0.05], cilindro: [0.06, 0.05, 0.06], garrafa: [0.065, 0.175, 0.065] };   // comprimento, altura, profundidade

// vr: a página do celular (realidade virtual) usa esta MESMA cena. Com vr preenchido: sem rótulos HTML, sem órbita do mouse,
// sem oclusão de ambiente, e o desenho final de cada quadro fica com vr.quadro(dt, t), que desenha um olho de cada vez.
export function criarProcesso3D(host, F, api, vr = null) {
  const L = F.proc.comp, wx = (x) => x - L / 2;
  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xcfd3cf);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 60);
  const R = criarRender(host, cena, camera, { vr, perto: 0.01, alvo: () => controles.target, exposicao: 0.86, raioAO: 0.09, forcaAO: 0.85, aoCair: api.imagemCaiu, aoRestaurar: () => refazerAmbiente() }), renderer = R.renderer;
  const rotulos = new CSS2DRenderer(); rotulos.domElement.className = 'p3d-labels'; host.appendChild(rotulos.domElement); if (vr) rotulos.domElement.style.display = 'none';
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enabled = !vr; controles.enableDamping = true; controles.maxPolarAngle = Math.PI * 0.495; controles.minDistance = 0.12; controles.maxDistance = 6.5;

  const K = criarKit(cena);
  const { M, mat, tex, malha, caixa, cil, geoR, caixaR, tubo, torno, plaqueta, led, acende, perfil, parafuso, rotuloTex, textura, escovado, corpoSensor } = K;
  function rotulo(html, x, y, z, pai = cena, classe = '') { const d = document.createElement('div'); d.className = 'rotulo ' + classe; d.innerHTML = html; const o = new CSS2DObject(d); o.position.set(x, y, z); pai.add(o); return o; }
  const etiqueta = (txt, w, h, x, y, z, pai, ry = 0, rx = 0, fundo = '#f4f4f0', tinta = '#16181a', tam = 0.62) => plaqueta(rotuloTex([[txt, tam]], w, h, fundo, tinta), w, h, x, y, z, pai, ry, rx);

  // ---------------------------------------------------------------- ambiente: sala, piso, luz
  K.ambiente(renderer, cena);
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f88, 0.55));
  const sol = new THREE.DirectionalLight(0xfff6e8, 2.0); sol.position.set(1.8, 4.6, 3.2); sol.castShadow = true; sol.shadow.mapSize.set(vr ? 1536 : 3072, vr ? 1536 : 3072);
  Object.assign(sol.shadow.camera, { left: -3, right: 2.4, top: 2.6, bottom: -2.2, near: 0.5, far: 12 }); sol.shadow.bias = -0.00025; sol.shadow.normalBias = 0.012; sol.shadow.radius = 3; cena.add(sol);
  const contra = new THREE.DirectionalLight(0xdfe9ff, 0.5); contra.position.set(-3, 2.5, -2); cena.add(contra);
  malha(new THREE.PlaneGeometry(14, 10), M(0xb0b4af, { map: tex.piso, roughness: 0.3, metalness: 0.05 }), 0, 0, 1.2, cena, false).rotation.x = -Math.PI / 2;
  for (const [w, d, x, z] of [[4.4, 0.06, -0.3, 1.45], [0.06, 2.9, 1.87, 0.03], [0.06, 2.9, -2.47, 0.03]]) malha(new THREE.PlaneGeometry(w, d), M(0xe2ad18, { roughness: 0.6 }), x, 0.0015, z, cena, false).rotation.x = -Math.PI / 2;
  // paredes do laboratório: pintura em duas cores, rodapé, eletrocalha e linha de ar comprimido
  malha(new THREE.PlaneGeometry(14, 3.4), M(0xe6e8e3, { roughness: 0.9 }), 0, 1.7, -1.42, cena, false);
  malha(new THREE.PlaneGeometry(14, 0.9), M(0x7f8c93, { roughness: 0.85 }), 0, 0.45, -1.415, cena, false); caixa(14, 0.1, 0.02, M(0x4a5055), 0, 0.05, -1.405);
  caixa(8, 0.06, 0.1, M(0xb9beba, { metalness: 0.7, roughness: 0.4 }), -0.5, 2.55, -1.36); for (let x = -4; x <= 3; x += 1.4) caixa(0.03, 0.12, 0.04, mat.zinco, x, 2.6, -1.39);
  cil(0.011, 8, M(0x2a6fc0, { roughness: 0.4, metalness: 0.3 }), -0.5, 2.3, -1.39, 'x'); for (let x = -4; x <= 3; x += 1) caixa(0.02, 0.03, 0.03, mat.zinco, x, 2.3, -1.4);
  { const p = malha(new THREE.PlaneGeometry(4.96, 3.4), M(0xe6e8e3, { roughness: 0.9 }), -3.3, 1.7, 0.98, cena, false); p.rotation.y = Math.PI / 2; const r = malha(new THREE.PlaneGeometry(4.96, 0.9), M(0x7f8c93, { roughness: 0.85 }), -3.295, 0.45, 0.98, cena, false); r.rotation.y = Math.PI / 2;   /* vai do fundo até a parede da frente (z = 3,45): a sala fecha no canto da porta */
    const rp = malha(new THREE.PlaneGeometry(4.96, 0.1), M(0x4a5055, { roughness: 0.6 }), -3.29, 0.05, 0.98, cena, false); rp.rotation.y = Math.PI / 2; }

  // parede da direita (quadro branco) e da frente (porta): no PC a câmera quase nunca olha para lá, mas de óculos a pessoa vira e vê.
  // São planos de um lado só, virados para dentro: vistos de fora da sala (câmera longe, no PC) não aparecem.
  // Cada parede: a pintura clara em cima, a faixa cinza embaixo (no mesmo plano, uma acima da outra: nada sobreposto para "brigar" de longe) e o rodapé, 12 mm à frente.
  { const parede = (w, x, z, ry) => { for (const [h, y, cor, d] of [[2.5, 2.15, 0xe6e8e3, 0], [0.9, 0.45, 0x7f8c93, 0], [0.1, 0.05, 0x4a5055, 0.012]]) { const m = malha(new THREE.PlaneGeometry(w, h), M(cor, { roughness: cor === 0x4a5055 ? 0.6 : 0.9 }), x + Math.sin(ry) * d, y, z + Math.cos(ry) * d, cena, false); m.rotation.y = ry; } };
    parede(4.9, 3.0, 1.0, -Math.PI / 2); parede(6.33, -0.15, 3.45, Math.PI);
    const porta = textura((g, W, H) => { g.fillStyle = '#c9cec9'; g.fillRect(0, 0, W, H); g.fillStyle = '#8b9396'; g.fillRect(0, 0, W, 18); g.fillRect(0, 0, 18, H); g.fillRect(W - 18, 0, 18, H);
      const gr = g.createLinearGradient(30, 0, W - 30, 0); gr.addColorStop(0, '#9aa4a8'); gr.addColorStop(0.5, '#b3bcbf'); gr.addColorStop(1, '#949ea2'); g.fillStyle = gr; g.fillRect(30, 26, W - 60, H - 26);
      g.fillStyle = '#26333a'; g.fillRect(70, 90, W - 140, 150); g.fillStyle = 'rgba(190,215,230,.35)'; g.fillRect(76, 96, W - 152, 138); g.strokeStyle = '#6d777b'; g.lineWidth = 3; g.strokeRect(30, 26, W - 60, H - 26);
      g.fillStyle = '#3a4246'; g.fillRect(W - 82, 520, 46, 14); g.beginPath(); g.arc(W - 60, 527, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e2e6e3'; g.fillRect(W - 90, 560, 20, 30);
      g.fillStyle = '#1f8a3a'; g.fillRect(W / 2 - 70, 300, 140, 64); g.fillStyle = '#fff'; g.font = '700 30px Arial'; g.textAlign = 'center'; g.fillText('SAÍDA', W / 2, 342); }, 256, 600);
    const pt = malha(new THREE.PlaneGeometry(1.0, 2.15), M(0xffffff, { map: porta, roughness: 0.55, metalness: 0.3 }), -2.3, 1.075, 3.43, cena, false); pt.rotation.y = Math.PI;
    const quadroB = textura((g, W, H) => { g.fillStyle = '#b9bfc2'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7f8f6'; g.fillRect(12, 12, W - 24, H - 40); g.fillStyle = '#9aa1a4'; g.fillRect(40, H - 26, W - 80, 14);
      g.strokeStyle = '#1d4f9c'; g.lineWidth = 4; g.font = '600 34px "Segoe Print", "Comic Sans MS", cursive'; g.fillStyle = '#1d4f9c'; g.fillText('Sensor PNP: a saída fornece +24 V', 40, 70); g.fillText('Sensor NPN: a saída leva ao 0 V', 40, 120);
      g.strokeStyle = '#b3261e'; g.beginPath(); g.moveTo(60, 200); g.lineTo(260, 200); g.lineTo(260, 300); g.moveTo(330, 250); g.lineTo(560, 250); g.stroke(); g.strokeRect(220, 300, 80, 60); g.fillStyle = '#b3261e'; g.fillText('L+', 20, 210); g.fillText('I0.0', 575, 262); g.fillText('M', 230, 400); }, 640, 360);
    const qb = malha(new THREE.PlaneGeometry(1.8, 1.0), M(0xffffff, { map: quadroB, roughness: 0.35 }), 2.985, 1.5, 1.1, cena, false); qb.rotation.y = -Math.PI / 2; }

  // teto, luminárias lineares de LED penduradas e janelas na parede lateral
  malha(new THREE.PlaneGeometry(14, 10), M(0xd9dcd7, { roughness: 0.95, emissive: 0xd9dcd7, emissiveIntensity: 0.3 }), 0, 3.4, 1.2, cena, false).rotation.x = Math.PI / 2;   /* o teto só recebe luz rebatida: sem este reforço ficava escuro demais para um teto branco (de óculos a pessoa olha para cima) */
  for (const x of [-1.6, 0.2, 2.0]) { caixa(1.5, 0.05, 0.16, M(0xe6e8e4, { roughness: 0.5, metalness: 0.3 }), x, 2.95, 0.5).castShadow = false; malha(new THREE.BoxGeometry(1.46, 0.006, 0.13), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), x, 2.922, 0.5, cena, false); for (const dx of [-0.6, 0.6]) cil(0.003, 0.45, mat.zinco, x + dx, 3.18, 0.5, 'y', cena, 6).castShadow = false; }
  { const ceu = textura((g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#a9cdf2'); gr.addColorStop(0.7, '#dcebf8'); gr.addColorStop(1, '#eef3f2'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y, r] of [[60, 60, 36], [100, 70, 30], [190, 110, 26], [220, 100, 34]]) { g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.5, 0, 0, 7); g.fill(); } }, 256, 192);
    for (const z of [-0.35, 1.45]) { const v = malha(new THREE.PlaneGeometry(1.5, 1.05), new THREE.MeshBasicMaterial({ map: ceu }), -3.288, 1.95, z, cena, false); v.rotation.y = Math.PI / 2;
      for (const [w, h, dy, dz] of [[1.58, 0.05, 0.55, 0], [1.58, 0.05, -0.55, 0], [0.05, 1.1, 0, -0.77], [0.05, 1.1, 0, 0.77], [0.035, 1.1, 0, 0], [1.58, 0.07, -0.6, 0]]) caixa(0.04 + (dy === -0.6 ? 0.06 : 0), h, w, M(0xeef0ec, { roughness: 0.5 }), -3.27, 1.95 + dy, z + dz).castShadow = false; } }
  // placas de segurança na parede do fundo
  { const aviso = (txt, x) => plaqueta(textura((g, W, H) => { g.fillStyle = '#f0c800'; g.fillRect(0, 0, W, H); g.strokeStyle = '#16181a'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8); g.fillStyle = '#16181a'; g.beginPath(); g.moveTo(70, 26); g.lineTo(124, 122); g.lineTo(16, 122); g.closePath(); g.fill(); g.fillStyle = '#f0c800'; g.font = '700 70px Arial'; g.textAlign = 'center'; g.fillText('!', 70, 112); g.fillStyle = '#16181a'; g.font = '700 30px Arial'; g.textAlign = 'left'; txt.forEach((t, i) => g.fillText(t, 144, 58 + i * 38)); }, 512, 148), 0.5, 0.145, x, 1.62, -1.414, cena);
    aviso(['ATENÇÃO', 'Partes móveis: esteira e expulsor'], 0.2); aviso(['AR COMPRIMIDO', '6 bar: feche o registro antes de mexer'], 1.5); }

  // ---------------------------------------------------------------- esteira
  const zP = LB / 2 + 0.02;                                                         // centro dos perfis laterais
  caixa(L, 0.003, LB - 0.004, M(0xffffff, { map: tex.correia, roughness: 0.8 }), 0, Y0 - 0.0015, 0);
  for (const s of [-1, 1]) { const m = malha(new THREE.CylinderGeometry(0.0315, 0.0315, LB - 0.004, 28, 1, false, 0, Math.PI), M(0x1f4a30, { roughness: 0.8 }), s * L / 2, Y0 - 0.033, 0); m.rotation.x = Math.PI / 2; m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; }
  caixa(L, 0.003, LB - 0.004, M(0x1b4129, { roughness: 0.85 }), 0, Y0 - 0.0645, 0);
  caixa(L - 0.07, 0.004, LB - 0.012, mat.inox, 0, Y0 - 0.0055, 0);                    // mesa de deslizamento
  const emendas = [0, 1].map(() => { const e = caixa(0.012, 0.0008, LB - 0.006, M(0x16361f, { roughness: 0.9 }), 0, Y0 + 0.0003, 0); e.rotation.y = 0.35; e.castShadow = false; return e; }); let posCorreia = 0;
  for (const s of [-1, 1]) {
    perfil(0.04, 0.08, L + 0.09, 'x', 0, Y0 - 0.045, s * zP);
    cil(0.03, LB - 0.008, mat.aco, s * L / 2, Y0 - 0.033, 0, 'z'); cil(0.008, LB + 0.1, mat.aco, s * L / 2, Y0 - 0.033, 0, 'z');
    for (const t of [-1, 1]) { caixaR(0.06, 0.05, 0.016, 0.006, M(0x2f6b3a, { roughness: 0.5, metalness: 0.3 }), s * L / 2, Y0 - 0.033, t * (zP + 0.028)); cil(0.012, 0.018, mat.zinco, s * L / 2, Y0 - 0.033, t * (zP + 0.03), 'z'); }
  }
  for (const x of [-L / 2 + 0.14, L / 2 - 0.14]) {
    for (const z of [-zP, zP]) { perfil(0.04, 0.04, Y0 - 0.115, 'y', x, (Y0 - 0.085) / 2 + 0.015, z); cil(0.022, 0.012, mat.borracha, x, 0.006, z); cil(0.006, 0.03, mat.zinco, x, 0.025, z); cil(0.011, 0.006, mat.zinco, x, 0.034, z, 'y', cena, 6);
      for (const sx of [-1, 1]) { const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.036, 0); tri.lineTo(0, -0.036); const g = malha(new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }), mat.zinco, x + sx * 0.02, Y0 - 0.085, z - 0.015); g.scale.x = sx; } }
    perfil(0.04, 0.04, 2 * zP - 0.04, 'z', x, 0.22, 0);
  }
  perfil(0.04, 0.04, L - 0.32, 'x', 0, 0.22, -zP);
  etiqueta('ESTEIRA EST-01  ·  0,03 a 0,30 m/s', 0.17, 0.02, -0.59, Y0 - 0.045, zP + 0.0208, cena, 0, 0, '#16181a', '#e9ecea', 0.55);
  // guias laterais em barra inox sobre suportes (com janelas nas estações e no expulsor)
  const trechoGuia = (x0, x1, z) => { if (x1 - x0 < 0.02) return; cil(0.004, x1 - x0, mat.inox, (x0 + x1) / 2 - L / 2, Y0 + 0.016, z, 'x', cena, 12); for (const x of [x0 + 0.012, x1 - 0.012]) { cil(0.003, 0.022, mat.zinco, x - L / 2, Y0 + 0.006, z + Math.sign(z) * 0.012, 'y', cena, 8); caixa(0.012, 0.004, 0.016, mat.zinco, x - L / 2, Y0 + 0.016, z + Math.sign(z) * 0.006); } };
  { let a = 0.16; for (const x of F.proc.estacoes.concat([F.proc.expulsor, L - 0.02])) { const j = x > L - 0.05 ? 0 : x === F.proc.expulsor ? 0.07 : 0.04; trechoGuia(a, x - j, ZG + 0.005); a = x + j; } trechoGuia(0.16, F.proc.expulsor - 0.1, -(LB / 2 - 0.005)); trechoGuia(F.proc.expulsor + 0.1, L - 0.02, -(LB / 2 - 0.005)); }
  // motorredutor na saída (do lado de trás), com aletas, tampa do ventilador, caixa de ligação e placa
  { const g = new THREE.Group(); g.position.set(L / 2, Y0 - 0.033, -(zP + 0.02)); cena.add(g);
    caixaR(0.1, 0.1, 0.085, 0.01, M(0xaab0b3, { metalness: 0.75, roughness: 0.45 }), 0, 0, -0.06, g); for (const y of [-0.03, 0, 0.03]) caixa(0.102, 0.004, 0.07, M(0x959b9e, { metalness: 0.7, roughness: 0.5 }), 0, y, -0.06, g);
    const azul = M(0x1f5fb4, { roughness: 0.42, metalness: 0.2 });
    cil(0.05, 0.15, azul, 0, 0, -0.18, 'z', g, 36); for (let i = 0; i < 12; i++) cil(0.054, 0.004, azul, 0, 0, -0.115 - i * 0.0115, 'z', g, 36);
    cil(0.056, 0.035, M(0x1c1e20, { roughness: 0.5 }), 0, 0, -0.272, 'z', g, 36); for (let i = 0; i < 5; i++) cil(0.012 + i * 0.009, 0.001, M(0x0c0d0e), 0, 0, -0.2902, 'z', g, 24);
    caixaR(0.07, 0.045, 0.06, 0.006, azul, 0, 0.068, -0.17, g); cil(0.008, 0.02, mat.plastEsc, 0.04, 0.068, -0.17, 'x', g, 12);
    plaqueta(rotuloTex([['M1  0,12 kW', 0.36], ['3~ 220/380 V  1680 rpm', 0.24, 400]], 0.06, 0.03, '#c9cdd0', '#1c2023'), 0.06, 0.03, 0.0505, -0.005, -0.17, g, Math.PI / 2);
    tubo([[0.048, 0.068, -0.17], [0.07, 0.03, -0.17], [0.07, -0.2, -0.14], [-0.02, -0.56, -0.02]], 0.006, mat.caboPreto, g); }
  const rotM1 = rotulo('', L / 2, Y0 + 0.2, -(zP + 0.2));
  // alimentador (magazine em perfil e policarbonato); as próximas peças aparecem empilhadas
  const XA = wx(F.proc.entrada), ZA = ZG - 0.045, YA = Y0 + 0.22;
  { for (const [dx, dz] of [[-0.07, -0.055], [0.07, -0.055], [-0.07, 0.055], [0.07, 0.055]]) perfil(0.02, 0.02, 0.62, 'y', XA + dx, Y0 + 0.4, ZA + dz);
    caixa(0.16, 0.02, 0.13, mat.alu, XA, Y0 + 0.72, ZA); caixa(0.16, 0.012, 0.13, mat.alu, XA, YA - 0.008, ZA).scale.set(1, 1, 1);
    for (const [w, d, dx, dz] of [[0.12, 0.003, 0, -0.056], [0.12, 0.003, 0, 0.056], [0.003, 0.09, -0.071, 0], [0.003, 0.09, 0.071, 0]]) caixa(w, 0.48, d, mat.vidro, XA + dx, YA + 0.25, ZA + dz).castShadow = false;
    caixaR(0.03, 0.03, 0.09, 0.004, mat.alu, XA - 0.1, YA - 0.03, ZA); cil(0.006, 0.05, mat.inox, XA - 0.075, YA - 0.03, ZA, 'x');   // cilindro de dosagem
    // pórtico que sustenta o magazine: quatro colunas presas nos perfis laterais da esteira e travessas em cima e embaixo do magazine
    for (const dx of [-0.07, 0.07]) { for (const s of [-1, 1]) { perfil(0.02, 0.02, 0.735, 'y', XA + dx, Y0 - 0.005 + 0.3675, s * zP); caixa(0.03, 0.03, 0.004, mat.zinco, XA + dx, Y0 + 0.012, s * (zP + 0.0105)); parafuso(XA + dx, Y0 + 0.012, s * (zP + 0.013), cena, 'z', 0.003); }
      for (const y of [Y0 + 0.25, Y0 + 0.705]) { perfil(0.02, 0.02, 2 * zP - 0.02, 'z', XA + dx, y, 0); for (const s of [-1, 1]) caixa(0.022, 0.03, 0.03, mat.zinco, XA + dx, y, s * (zP - 0.025)); } }
    etiqueta('ALIMENTADOR', 0.12, 0.022, XA, Y0 + 0.72, ZA + 0.0655, cena);
    rotulo('<b>Alimentador</b>', XA, Y0 + 0.82, ZA); }

  // ---------------------------------------------------------------- expulsor Y1 (cilindro ISO, válvula 5/2, mangueiras e unidade de ar)
  const XY = wx(F.proc.expulsor), ZC = 0.33; let ledY1 = null;
  { caixaR(0.046, 0.046, 0.2, 0.006, mat.alu, XY, Y0 + HF, ZC); for (const z of [ZC - 0.106, ZC + 0.106]) { caixaR(0.05, 0.05, 0.016, 0.004, M(0xb0b5b8, { metalness: 0.8, roughness: 0.4 }), XY, Y0 + HF, z); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cil(0.0035, 0.004, mat.zinco, XY + a * 0.018, Y0 + HF + b * 0.018, z + Math.sign(z - ZC) * 0.009, 'z', cena, 6); }
    cil(0.014, 0.012, mat.zinco, XY, Y0 + HF, ZC - 0.12, 'z');
    for (const z of [ZC - 0.085, ZC + 0.085]) { cil(0.006, 0.014, mat.latao, XY, Y0 + HF + 0.03, z, 'y', cena, 6); cil(0.0075, 0.012, M(0x1b62a6), XY, Y0 + HF + 0.042, z, 'y', cena, 12); }
    caixa(0.006, 0.012, 0.03, mat.plastEsc, XY + 0.0245, Y0 + HF + 0.012, ZC - 0.05);
    for (const z of [ZC - 0.06, ZC + 0.06]) { caixa(0.07, 0.006, 0.03, mat.zinco, XY, Y0 + HF - 0.026, z); caixa(0.006, 0.07, 0.03, mat.zinco, XY - 0.034, Y0 + HF - 0.058, z); }
    perfil(0.04, 0.04, 0.3, 'z', XY - 0.034, Y0 - 0.075, 0.31);
    etiqueta('Y1', 0.03, 0.014, XY, Y0 + HF + 0.0235, ZC + 0.02, cena, 0, -Math.PI / 2);
    const vx = XY - 0.034, vy = Y0 - 0.035, vz = 0.42;
    caixaR(0.03, 0.035, 0.08, 0.003, M(0xb8bdc0, { metalness: 0.8, roughness: 0.4 }), vx, vy, vz); caixaR(0.028, 0.03, 0.035, 0.003, mat.plastEsc, vx, vy, vz + 0.055); ledY1 = led(CORES_LED.amarelo, 0.0025, vx, vy + 0.0155, vz + 0.062, cena, 'barra'); etiqueta('Y1  24 V DC', 0.026, 0.008, vx + 0.0142, vy, vz + 0.055, cena, Math.PI / 2, 0, '#d9dcda', '#16181a', 0.6);
    for (const [dz, zc2] of [[-0.02, ZC - 0.085], [0.02, ZC + 0.085]]) { cil(0.005, 0.01, mat.latao, vx, vy + 0.022, vz + dz, 'y', cena, 6); tubo([[vx, vy + 0.027, vz + dz], [vx + 0.005, vy + 0.07, vz + dz * 0.5], [XY, Y0 + HF + 0.1, zc2 + (zc2 > ZC ? 0.02 : 0.03)], [XY, Y0 + HF + 0.048, zc2]], 0.003, mat.pu); }
    // unidade de tratamento de ar (filtro regulador com manômetro) no pé da esteira
    const ux = L / 2 - 0.14, uz = zP + 0.045, uy = 0.52;
    caixa(0.05, 0.08, 0.006, mat.zinco, ux, uy, zP + 0.023); caixaR(0.045, 0.045, 0.045, 0.005, M(0xb8bdc0, { metalness: 0.8, roughness: 0.4 }), ux, uy + 0.01, uz + 0.004); cil(0.019, 0.07, M(0xdfe9ee, { roughness: 0.05, transparent: true, opacity: 0.45 }), ux, uy - 0.047, uz + 0.004).castShadow = false; cil(0.02, 0.01, mat.plastEsc, ux, uy - 0.085, uz + 0.004);
    cil(0.016, 0.03, mat.plastEsc, ux, uy + 0.05, uz + 0.004); cil(0.018, 0.012, M(0xe9ebe8), ux, uy + 0.012, uz + 0.032, 'z'); plaqueta(textura((g, W, H) => { g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill(); g.strokeStyle = '#16181a'; g.lineWidth = 2; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 0.15; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.36, H / 2 + Math.sin(a) * W * 0.36); g.lineTo(W / 2 + Math.cos(a) * W * 0.45, H / 2 + Math.sin(a) * W * 0.45); g.stroke(); } g.strokeStyle = '#c62828'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.cos(-1.2) * W * 0.36, H / 2 + Math.sin(-1.2) * W * 0.36); g.stroke(); g.fillStyle = '#16181a'; g.font = '700 11px Arial'; g.textAlign = 'center'; g.fillText('bar', W / 2, H * 0.8); }, 64, 64), 0.032, 0.032, ux, uy + 0.012, uz + 0.0384, cena);
    tubo([[vx, vy - 0.018, vz - 0.03], [vx, vy - 0.12, vz - 0.04], [(vx + ux) / 2, 0.5, uz + 0.03], [ux - 0.03, uy + 0.01, uz + 0.004]], 0.004, mat.pu); tubo([[ux + 0.03, uy + 0.01, uz + 0.004], [ux + 0.12, uy - 0.05, uz], [ux + 0.3, 0.3, 0.1], [ux + 0.55, 0.03, -0.4], [ux + 0.6, 0.03, -1.36], [ux + 0.6, 2.3, -1.38]], 0.005, mat.pu); }
  const haste = cil(0.008, 1, mat.inox, XY, Y0 + HF, 0.15, 'z');
  const sapata = new THREE.Group(); sapata.position.set(XY, Y0 + HF, 0.1); cena.add(sapata); caixaR(0.07, 0.055, 0.008, 0.002, mat.zinco, 0, 0, 0.004, sapata); caixaR(0.066, 0.05, 0.005, 0.002, mat.borracha, 0, 0, -0.0025, sapata); cil(0.008, 0.008, mat.zinco, 0, 0, 0.012, 'z', sapata, 6);
  const rotY1 = rotulo('', XY, Y0 + 0.2, ZC + 0.02);
  function caixote(x, z, cor, txt) {                                                 // caixa plástica tipo KLT sobre cavalete de perfil
    const g = new THREE.Group(); g.position.set(x, 0, z); cena.add(g); const m = M(cor, { roughness: 0.45 }), W = 0.4, D = 0.3, H = 0.2, y0 = 0.42;
    caixa(W - 0.012, 0.008, D - 0.012, m, 0, y0 + 0.004, 0, g);
    for (const s of [-1, 1]) { caixa(W, H, 0.006, m, 0, y0 + H / 2, s * (D / 2 - 0.003), g); caixa(0.006, H, D, m, s * (W / 2 - 0.003), y0 + H / 2, 0, g); caixa(W + 0.012, 0.012, 0.012, m, 0, y0 + H - 0.006, s * (D / 2 + 0.003), g); caixa(0.012, 0.012, D + 0.012, m, s * (W / 2 + 0.003), y0 + H - 0.006, 0, g);
      for (let i = -3; i <= 3; i++) { caixa(0.006, H - 0.03, 0.006, m, i * 0.055, y0 + H / 2 - 0.01, s * (D / 2 + 0.002), g); if (Math.abs(i) < 3) caixa(0.006, H - 0.03, 0.006, m, s * (W / 2 + 0.002), y0 + H / 2 - 0.01, i * 0.05, g); }
      caixa(0.1, 0.03, 0.0086, M(0x0c0d0e), 0, y0 + H - 0.045, s * (D / 2 - 0.003), g); }
    etiqueta(txt, 0.11, 0.035, 0, y0 + 0.07, D / 2 + 0.0065, g);
    for (const [dx, dz] of [[-0.16, -0.11], [0.16, -0.11], [-0.16, 0.11], [0.16, 0.11]]) { perfil(0.03, 0.03, y0 - 0.03, 'y', dx, (y0 - 0.03) / 2 + 0.015, dz, g); cil(0.018, 0.012, mat.borracha, dx, 0.006, dz, 'y', g); }
    for (const s of [-1, 1]) { perfil(0.03, 0.03, 0.29, 'x', 0, y0 - 0.015, s * 0.11, g); perfil(0.03, 0.03, 0.19, 'z', s * 0.16, 0.15, 0, g); }
    return g;
  }
  caixote(XY, -0.44, 0xb3352b, 'SEPARADAS');
  { const r = caixa(0.24, 0.003, 0.24, mat.inox, XY, Y0 - 0.115, -0.235); r.rotation.x = -0.52; for (const s of [-1, 1]) { const l = caixa(0.003, 0.035, 0.24, mat.inox, XY + s * 0.12, Y0 - 0.1, -0.235); l.rotation.x = -0.52; } }
  caixote(L / 2 + 0.3, 0, 0x2567b3, 'PASSARAM');
  { const r = caixa(0.2, 0.003, LB, mat.inox, L / 2 + 0.115, Y0 - 0.12, 0); r.rotation.z = -0.6; }
  const rotSep = rotulo('', XY, 0.82, -0.5), rotPass = rotulo('', L / 2 + 0.3, 0.82, 0.02);

  // ---------------------------------------------------------------- torre de sinalização na saída da esteira
  const XT = L / 2 - 0.06, ZT = zP + 0.03; const torre = {};
  { caixa(0.05, 0.05, 0.006, mat.zinco, XT, Y0 - 0.03, zP + 0.023); caixa(0.05, 0.006, 0.03, mat.zinco, XT, Y0 - 0.008, zP + 0.035); cil(0.011, 0.36, mat.alu, XT, Y0 + 0.17, ZT);
    cil(0.027, 0.03, mat.plastEsc, XT, Y0 + 0.365, ZT, 'y', cena, 32, 0.02);
    [['verde', 0.405], ['amarelo', 0.452], ['vermelho', 0.499]].forEach(([c, dy]) => { const m = new THREE.MeshStandardMaterial({ color: CORES_LED[c], emissive: CORES_LED[c], emissiveIntensity: 0, transparent: true, opacity: 0.82, roughness: 0.18 }); torre[c] = cil(0.027, 0.043, m, XT, Y0 + dy, ZT, 'y', cena, 32); torre[c].castShadow = false; for (let i = 0; i < 7; i++) cil(0.0274, 0.0012, M(0xffffff, { transparent: true, opacity: 0.18 }), XT, Y0 + dy - 0.018 + i * 0.006, ZT, 'y', cena, 32).castShadow = false; cil(0.0275, 0.004, mat.plastEsc, XT, Y0 + dy + 0.0235, ZT, 'y', cena, 32); });
    cil(0.027, 0.014, mat.plastEsc, XT, Y0 + 0.532, ZT, 'y', cena, 32, 0.022); }

  // ---------------------------------------------------------------- painel didático: fonte, disjuntor, S7-1200, bornes e botoeiras
  const painel = new THREE.Group(); painel.position.set(-1.62, 0, -0.42); painel.rotation.y = 0.5; cena.add(painel);
  for (const x of [-0.36, 0.36]) { perfil(0.04, 0.04, 1.78, 'y', x, 0.9, 0, painel); perfil(0.04, 0.04, 0.5, 'z', x, 0.035, 0.05, painel); for (const z of [-0.17, 0.27]) cil(0.022, 0.012, mat.borracha, x, 0.006, z, 'y', painel); }
  perfil(0.04, 0.04, 0.68, 'x', 0, 1.77, 0, painel); perfil(0.04, 0.04, 0.68, 'x', 0, 0.86, 0, painel); perfil(0.04, 0.04, 0.68, 'x', 0, 0.3, 0, painel);
  caixa(0.68, 0.87, 0.003, M(0x9aa0a2, { map: tex.galvanizado, roughness: 0.5, metalness: 0.75 }), 0, 1.315, 0.022, painel);              // placa de montagem galvanizada
  const matCan = M(0xffffff, { map: tex.canaleta, roughness: 0.7 });
  for (const y of [1.685, 1.40, 0.925]) { caixa(0.62, 0.04, 0.045, matCan, 0, y, 0.046, painel); caixa(0.622, 0.004, 0.047, M(0x8f9699), 0, y + 0.021, 0.046, painel); }
  for (const x of [-0.3, 0.3]) caixa(0.04, 0.72, 0.043, M(0x9aa1a4, { roughness: 0.7 }), x, 1.305, 0.0452, painel);
  const trilho = (y) => { caixa(0.54, 0.035, 0.0075, mat.zinco, 0, y, 0.0275, painel); for (let x = -0.25; x <= 0.25; x += 0.025) caixa(0.012, 0.006, 0.0078, M(0x55595c), x, y, 0.0277, painel); };
  trilho(1.545); trilho(1.16);
  const YD = 1.545, ZD = 0.031;
  // disjuntor Q1, fonte PM 1207, S7-1200 (CPU 1212C + SM 1221) e régua X1: ver painel3d.js
  const aparelhos = montarAparelhos(K, painel, YD, ZD, 1.16, { sensor: (id) => F.sensores.find((q) => q.id === id), nome: (id) => nomeBorne(id, F, S), enviar: (c) => api.enviar(c), fabrica: F.fiosFabrica, rotulo, medida: (h) => api.medida && api.medida(h) });
  plaqueta(rotuloTex([['BANCADA DE SENSORES', 0.4], ['24 Vcc  ·  SIMATIC S7-1200', 0.26, 400]], 0.3, 0.05, '#f4f4f0', '#16181a', { faixa: '#e8a200' }), 0.3, 0.05, 0, 1.745, 0.0246, painel);
  // caixa de botoeiras (22 mm) na altura da mão
  const bt = {};
  { const g = new THREE.Group(); g.position.set(0.17, 1.03, 0.022); painel.add(g);
    caixaR(0.16, 0.11, 0.07, 0.006, M(0xa4a9a6, { roughness: 0.5 }), 0, 0, 0.035, g); caixaR(0.164, 0.114, 0.014, 0.006, M(0x979c99, { roughness: 0.5 }), 0, 0, 0.076, g); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cil(0.004, 0.003, mat.zinco, a * 0.07, b * 0.046, 0.0835, 'z', g, 12);
    [['b1', -0.038, 0x1f9d3a, 'LIGA'], ['b2', 0.038, 0xc62828, 'DESLIGA']].forEach(([nome, x, cor, txt]) => { cil(0.0148, 0.006, mat.inox, x, -0.008, 0.086, 'z', g, 36); cil(0.0128, 0.003, M(0x1c1e20), x, -0.008, 0.0895, 'z', g, 36); const b = cil(0.0112, 0.008, M(cor, { roughness: 0.32 }), x, -0.008, 0.092, 'z', g, 36); b.userData.botao = nome; bt[nome] = b; caixa(0.044, 0.017, 0.001, M(0x8d9498), x, 0.028, 0.0828, g); etiqueta(txt, 0.04, 0.013, x, 0.028, 0.0836, g, 0, 0, '#eceee9'); });
    for (const x of [-0.04, 0.04]) { cil(0.009, 0.014, mat.plastCinza, x, -0.06, 0.035, 'y', g, 6); tubo([[x, -0.066, 0.035], [x, -0.1, 0.03], [x * 0.5, -0.11, 0.024]], 0.004, mat.cabo, g); } }
  rotulo('<b>Painel</b> Q1 · PM 1207 · S7-1200', 0, 1.86, 0.05, painel);
  // eletroduto corrugado do painel até a esteira e protetor de cabos no piso
  const pOrig = new THREE.Vector3(-0.2, 0.9, 0.05).applyAxisAngle(new THREE.Vector3(0, 1, 0), painel.rotation.y).add(painel.position);
  tubo([[pOrig.x, 0.9, pOrig.z], [pOrig.x, 0.4, pOrig.z + 0.01], [pOrig.x + 0.03, 0.07, pOrig.z + 0.1], [-1.2, 0.035, 0.05], [-0.86, 0.035, 0.2], [-0.78, 0.08, 0.215], [-0.76, 0.5, 0.2], [-0.74, Y0 - 0.13, 0.185]], 0.013, M(0x2a2d30, { roughness: 0.7 }));
  { const p = caixa(0.5, 0.03, 0.2, M(0xe2ad18, { roughness: 0.7 }), -1.1, 0.012, 0.1); p.rotation.y = -0.45; const q = caixa(0.497, 0.033, 0.07, M(0x1c1e20, { roughness: 0.8 }), -1.1, 0.013, 0.1); q.rotation.y = -0.45; }
  // canaleta de cabos sob o perfil, do lado dos sensores
  { const x1 = wx(F.proc.estacoes[3]) + 0.115, x0 = -0.75; caixa(x1 - x0, 0.04, 0.03, M(0xffffff, { map: tex.canaleta, roughness: 0.7 }), (x0 + x1) / 2, Y0 - 0.11, zP + 0.036); caixa(x1 - x0 + 0.002, 0.004, 0.032, M(0x8f9699), (x0 + x1) / 2, Y0 - 0.089, zP + 0.036); }

  // ---------------------------------------------------------------- estações dos sensores (refeitas quando a montagem muda)
  /** Suporte: perto da esteira é uma coluna de perfil 20x20 presa no canal do perfil; longe é um pedestal no piso. */
  function suporte(g, x, z, yTopo, lado) {
    if (Math.abs(z) > 0.34) { perfil(0.03, 0.03, yTopo - 0.018, 'y', x + 0.035, (yTopo - 0.018) / 2 + 0.012, z, g); caixaR(0.16, 0.16, 0.012, 0.004, mat.zinco, x + 0.035, 0.006, z, g).rotation.x = Math.PI / 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parafuso(x + 0.035 + a * 0.06, 0.013, z + b * 0.06, g); caixa(0.05, 0.004, 0.03, mat.zinco, x + 0.022, yTopo - 0.002, z, g); return; }
    const zb = lado * (zP + 0.03);
    perfil(0.02, 0.02, yTopo - 0.006 - (Y0 - 0.08), 'y', x + 0.035, (yTopo - 0.006 + Y0 - 0.08) / 2, zb, g); caixa(0.034, 0.05, 0.004, mat.zinco, x + 0.035, Y0 - 0.05, lado * (zP + 0.022), g); parafuso(x + 0.035, Y0 - 0.045, lado * (zP + 0.0245), g, 'z');
    const comp = Math.abs(z - zb) + 0.03; caixa(0.02, 0.004, comp, mat.zinco, x + 0.035, yTopo - 0.002, (z + zb) / 2, g); parafuso(x + 0.035, yTopo + 0.0015, zb, g); caixa(0.05, 0.004, 0.03, mat.zinco, x + 0.018, yTopo - 0.002, z, g);
  }
  function anteparo(g, x) { const z = ZG - F.fundoMm / 1000; caixa(0.2, 0.11, 0.003, M(0xc3c7c8, { metalness: 0.75, roughness: 0.4, map: escovado('#c9cdce', [2, 1]) }), x, Y0 + 0.058, z - 0.0015, g); for (const dx of [-0.08, 0.08]) { caixa(0.02, 0.08, 0.004, mat.zinco, x + dx, Y0, z - 0.005, g); caixa(0.02, 0.004, Math.abs(z + zP) + 0.01, mat.zinco, x + dx, Y0 - 0.038, (z - zP - 0.02) / 2, g); parafuso(x + dx, Y0 + 0.03, z + 0.0003, g, 'z', 0.003); } }
  const est = [0, 1, 2, 3].map((n) => { const g = new THREE.Group(); cena.add(g); return { g, chave: '', rot: rotulo('', wx(F.proc.estacoes[n]), Y0 + 0.2, ZG + 0.05, cena, 'est'), dados: null }; });
  const matFeixe = (vis) => new THREE.MeshBasicMaterial({ color: vis ? 0xff2a1a : 0xc04cff, transparent: true, opacity: vis ? 0.6 : 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  const texEst = [1, 2, 3, 4].map((n) => rotuloTex([[`E${n}  ·  ${F.proc.funcoes[n - 1].nome.toUpperCase()}`, 0.52]], 0.12, 0.02, '#e8a200', '#16181a'));

  /** Cabo de um sensor (ou do amplificador), inteiro, da saída do corpo até dentro da canaleta. Longe da esteira, desce pelo pedestal e vem pelo piso. */
  function caboAte(g, obj, x) {
    const f = obj.userData.saidaCabo; if (!f) return; obj.updateMatrix(); const P0 = new THREE.Vector3(...f.p).applyMatrix4(obj.matrix), d = new THREE.Vector3(...f.d).transformDirection(obj.matrix), P1 = P0.clone().addScaledVector(d, 0.013), zC = zP + 0.036, xc = x + 0.018, pts = [P0, P1], V = (a, b, c) => pts.push(new THREE.Vector3(a, b, c)), lado = P0.z < 0 ? -1 : 1, yB = Math.max(Y0 - 0.06, P1.y - 0.05);
    if (Math.abs(P0.z) > 0.36) { const xp = x + 0.054, zq = P0.z - lado * 0.02; V((P1.x + xp) / 2, P1.y - 0.045, P1.z + lado * 0.008); V(xp, P1.y - 0.14, zq); V(xp, 0.16, zq); V(xp, 0.02, zq - lado * 0.04); V(xp, 0.006, zq - lado * 0.1); 
      const xq = -L / 2 + 0.128 + Math.round((x + 0.35) / 0.25) * 0.006 + (lado < 0 ? 0.003 : 0), zq2 = zP + 0.0235;                                       // pelo piso até a perna da esteira; sobe preso nela com abraçadeiras
      if (lado < 0) { V(xp - 0.04, 0.006, -0.02); V(xp - 0.1, 0.006, zP + 0.05); } else V((xp + xq) / 2, 0.006, (P0.z + zP) / 2 + 0.03); V(xq + 0.05, 0.006, zP + 0.06); V(xq + 0.004, 0.03, zq2 + 0.012); V(xq, 0.12, zq2); V(xq, 0.4, zq2); V(xq, Y0 - 0.2, zq2); V(xq, Y0 - 0.12, zC - 0.006);
      for (const yy of [0.15, 0.35, 0.55]) caixa(0.044, 0.005, 0.0075, mat.preto, -L / 2 + 0.14, yy, zP + 0.0232, g); }
    else if (lado < 0) { V(xc, yB, Math.max(P1.z, -zP - 0.09)); V(xc + 0.004, Y0 - 0.1, -zP - 0.034); V(xc + 0.006, Y0 - 0.142, -zP + 0.01); V(xc + 0.006, Y0 - 0.146, 0); V(xc + 0.006, Y0 - 0.142, zP + 0.004); V(xc + 0.006, Y0 - 0.12, zC); }
    else { V((P1.x + xc) / 2, Math.min(P1.y - 0.012, yB + 0.02), Math.max(P1.z + d.z * 0.012, zP + 0.034)); V(xc, Y0 - 0.055, zC + 0.004); V(xc, Y0 - 0.095, zC); }
    tubo(pts.map((q) => [q.x, q.y, q.z]), f.r, mat.cabo, g, 10);
  }

  function montarEstacao(n, e) {
    const E = est[n], x = wx(F.proc.estacoes[n]);
    E.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); E.g.clear(); E.dados = null; E.alcas = [];
    plaqueta(texEst[n], 0.12, 0.02, x - 0.075, Y0 - 0.045, zP + 0.0206, E.g);
    if (!e) { anteparo(E.g, x); return; }
    const s = F.sensores.find((q) => q.id === e.id), y = Y0 + HF, d = e.dist / 1000;
    const passante = ['retro', 'barreira', 'fibra-barreira'].includes(s.tipo);
    const zf = passante ? 0.11 : ZG + d, zo = passante ? zf - d : ZG - F.fundoMm / 1000;
    const sens = corpoSensor(s, false, true); sens.position.set(x, y, zf); sens.rotation.y = THREE.MathUtils.degToRad(e.alinh || 0); E.g.add(sens); if (s.corpo !== 'amplificador') caboAte(E.g, sens, x);
    const fundoC = s.corpo === 'w16' ? 0.042 : s.corpo === 'retangular' ? 0.02 : s.corpo === 'cilindro' ? 0.06 : 0.015, baixo = s.corpo === 'w16' ? 0.028 : s.corpo === 'retangular' ? 0.0155 : 0.014;
    suporte(E.g, x, zf + fundoC * 0.5, y - baixo, 1);
    if (s.corpo === 'cilindro' || s.corpo === 'amplificador') caixa(0.05, baixo * 2 + 0.024, 0.003, mat.zinco, x + 0.012, y + 0.002, zf + fundoC * (s.corpo === 'cilindro' ? 0.52 : 0.6), E.g);   // chapa com furo onde o corpo roscado é preso
    const D = { s, corpo: sens, leds: sens.userData.leds, zf, zo, y, x, passante, feixe: null, campo: null, amp: null, ledsEm: null };
    if (s.corpo === 'amplificador') {
      D.amp = K.amplificador(E.g, x + 0.085, Y0 + 0.04, zP + 0.048, true); caboAte(E.g, D.amp.grupo, x + 0.071); caixa(0.05, 0.05, 0.004, mat.zinco, x + 0.085, Y0 + 0.02, zP + 0.023, E.g);
      tubo([[x, y, zf + 0.015], [x + 0.012, y + 0.035, zf + 0.04], [x + 0.07, Y0 + 0.07, zP + 0.02], [x + 0.0835, Y0 + 0.037, zP + 0.0125]], 0.0011, mat.caboPreto, E.g, 6);
    }
    if (passante) {
      suporte(E.g, x, zo - (s.tipo === 'barreira' ? fundoC * 0.5 : 0.012), y - (s.tipo === 'retro' ? 0.03 : baixo), -1);
      if (s.tipo === 'retro') { const r = K.refletor(E.g, x, y + 0.004, zo); caixa(0.03, 0.07, 0.003, mat.zinco, 0.012, -0.004, -0.0095, r); }
      else if (s.tipo === 'barreira') { const em = corpoSensor(s, true, true); em.position.set(x, y, zo); em.rotation.y = Math.PI; E.g.add(em); D.ledsEm = em.userData.leds; caboAte(E.g, em, x); }
      else { const p2 = corpoSensor(s, false, true); p2.position.set(x, y, zo); p2.rotation.y = Math.PI; E.g.add(p2); caixa(0.05, 0.05, 0.003, mat.zinco, x + 0.012, y + 0.002, zo - 0.009, E.g); tubo([[x, y, zo - 0.015], [x + 0.02, y - 0.03, zo - 0.03], [x + 0.05, Y0 - 0.1, -zP], [x + 0.06, Y0 - 0.1, zP], [x + 0.08, Y0, zP + 0.03], [x + 0.0865, Y0 + 0.037, zP + 0.0125]], 0.0011, mat.caboPreto, E.g, 6); }
    } else anteparo(E.g, x);
    if (s.optico) { D.feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 1, 10), matFeixe(s.visivel)); D.feixe.rotation.x = Math.PI / 2; E.g.add(D.feixe);
      D.halo = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 1, 10), new THREE.MeshBasicMaterial({ color: s.visivel ? 0xff2a1a : 0xc04cff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending })); D.halo.rotation.x = Math.PI / 2; E.g.add(D.halo);
      D.ponto = new THREE.Mesh(new THREE.CircleGeometry(0.0038, 20), new THREE.MeshBasicMaterial({ color: s.visivel ? 0xff5040 : 0xd070ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); E.g.add(D.ponto); }
    if (s.optico) { const cor = s.visivel ? 0xff3a26 : 0xb65cff; D.ida = K.luzAndando(cor, E.g); D.volta = K.luzAndando(cor, E.g, 0.015); D.a = new THREE.Vector3(x, y, 0); D.b = new THREE.Vector3(x, y, 0); D.c = new THREE.Vector3(x, y - 0.006, 0); D.d = new THREE.Vector3(x, y - 0.006, 0); }
    else { D.ondas = K.ondasCampo(E.g); D.ondas.position.set(x, y, zf); D.campo = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x35d04a, transparent: true, opacity: 0.2, depthWrite: false })); D.campo.rotation.x = -Math.PI / 2; D.campo.position.set(x, y, zf); E.g.add(D.campo); }
    E.alcas = (sens.userData.alcas || []).concat(D.amp ? D.amp.alcas : []); for (const o of E.alcas) o.userData.alca.est = n + 1;
    E.dados = D;
  }

  // ---------------------------------------------------------------- peças
  const pecas = new Map(), fila3d = [];
  function criarPeca(matId) {
    const p = F.pecas.find((q) => q.id === matId), [c, h, d] = DIM[p.forma], g = new THREE.Group();
    if (p.forma === 'caixa') { caixa(c, h, d, M(0xffffff, { map: tex.papelao, roughness: 0.92 }), 0, 0, 0, g); caixa(c + 0.0006, 0.0006, 0.012, M(0xe0cfa5, { roughness: 0.5 }), 0, h / 2, 0, g); plaqueta(tex.etiquetaCaixa, 0.04, 0.026, -0.018, h / 2 + 0.0008, 0.02, g, 0, -Math.PI / 2); }
    else if (p.forma === 'bloco') {
      const m = p.id === 'aluminio' ? M(0xd0d4d6, { metalness: 0.95, roughness: 0.3, map: escovado('#d6d9da', [1, 2]) }) : p.id === 'preto' ? M(0x161718, { roughness: 0.95 }) : M(0xf3f3ef, { roughness: 0.28 });
      malha(geoR(c, h, d, p.id === 'aluminio' ? 0.0015 : 0.005), m, 0, 0, 0, g);
      if (p.id === 'aluminio') for (const sx of [-1, 1]) cil(0.004, d + 0.0004, M(0x2a2d30, { metalness: 0.8 }), sx * 0.02, 0, 0, 'z', g, 16);
      if (p.id === 'preto') for (let i = -2; i <= 2; i++) caixa(c - 0.01, 0.0008, 0.003, M(0x0e0f10, { roughness: 1 }), 0, h / 2, i * 0.009, g);
    } else if (p.forma === 'cilindro') {
      const r = c / 2, m = M(p.id === 'inox' ? 0xe4e7ea : 0xa9b0b6, { metalness: 1, roughness: p.id === 'inox' ? 0.06 : 0.4 });
      torno([[0.007, -h / 2], [r - 0.002, -h / 2], [r, -h / 2 + 0.002], [r, h / 2 - 0.002], [r - 0.002, h / 2], [0.007, h / 2], [0.007, h / 2 - 0.006]], m, 0, 0, 0, g, 48);
      if (p.id !== 'inox') for (let i = 1; i <= 3; i++) cil(r + 0.0002, 0.0008, M(0x6d747a, { metalness: 1, roughness: 0.5 }), 0, -h / 2 + i * h / 4, 0, 'y', g, 48);
    } else {
      K.garrafa(g, h, p.id === 'pet-cheio');
    }
    g.userData = { h, d, c, mat: matId }; cena.add(g); return g;
  }
  function posPeca(p, u) {
    const y = Y0 + u.h / 2, z = ZG - u.d / 2;
    if (p.estado === 'esteira') return [wx(p.x), y, z, 0, 0];
    if (p.estado === 'expulsa') return [wx(p.x), y, z - p.y, 0, 0];
    if (p.estado === 'caixa') { const t = p.tq; return [wx(p.x), Math.max(0.44 + u.h / 2, y - 0.03 - t * 0.55 - t * t * 0.9), z - 0.24 - Math.min(0.2, t * 0.42), -Math.min(0.5, t * 1.6), 0]; }
    const t = p.tq; return [wx(L) + Math.min(0.3, 0.02 + t * 0.5), Math.max(0.44 + u.h / 2, y - 0.02 - t * 0.5 - t * t * 1.2), z, 0, -Math.min(0.7, t * 2)];
  }
  function atualizarFila(P) {                                                          // as duas próximas peças, empilhadas no magazine
    const prox = P.auto ? [0, 1].map((k) => P.fila[(P.iFila + k) % P.fila.length]) : [];
    const chave = prox.join(','); if (chave === atualizarFila.chave) return; atualizarFila.chave = chave;
    for (const m of fila3d.splice(0)) { cena.remove(m); m.traverse((o) => o.geometry && o.geometry.dispose()); }
    let y = YA; for (const id of prox) { const m = criarPeca(id); m.position.set(XA, y + m.userData.h / 2, ZA + 0.045 - m.userData.d / 2); y += m.userData.h + 0.004; fila3d.push(m); }
  }

  /** As peças que já caíram ficam nas caixas (até 12 em cada), para dar para conferir a separação olhando a cena. */
  const pilhas = { sep: { chave: '', m: [], x: XY, z: -0.44 }, pass: { chave: '', m: [], x: L / 2 + 0.3, z: 0 } };
  function atualizarPilhas(P) {
    const caindo = { sep: P.pecas.filter((p) => p.estado === 'expulsa' || p.estado === 'caixa'), pass: P.pecas.filter((p) => p.estado === 'fim') };
    for (const k of ['sep', 'pass']) {
      const B = pilhas[k], lista = []; for (const pc of F.pecas) { let n = (P[k][pc.id] || 0) - caindo[k].filter((p) => p.mat === pc.id).length; while (n-- > 0) lista.push(pc.id); }
      const ult = lista.slice(-12), chave = ult.join(','); if (chave === B.chave) continue; B.chave = chave;
      for (const m of B.m.splice(0)) { cena.remove(m); m.traverse((o) => o.geometry && o.geometry.dispose()); }
      ult.forEach((id, i) => { const m = criarPeca(id), u = m.userData, deitada = u.h > 0.1, col = i % 3, lin = Math.floor(i / 3) % 2, cam = Math.floor(i / 6), jit = ((i * 37) % 11) / 11 - 0.5;
        m.position.set(B.x + (col - 1) * 0.115 + jit * 0.02, 0.43 + cam * 0.075 + (deitada ? u.d / 2 : u.h / 2), B.z + (lin - 0.5) * 0.13 + jit * 0.015); m.rotation.set(0, jit * 1.2, deitada ? Math.PI / 2 : 0); if (deitada) m.rotation.y = Math.PI / 2 + jit * 0.5; B.m.push(m); });
    }
  }

  // ---------------------------------------------------------------- vistas
  const pc = painel.position, nz = new THREE.Vector3(Math.sin(painel.rotation.y), 0, Math.cos(painel.rotation.y));
  const VISTAS = { geral: [[0.75, 1.7, 2.95], [-0.42, 0.98, -0.15]], sensores: [[0.18, 1.48, 1.3], [0.0, 0.88, 0.0]], expulsor: [[XY + 0.52, 1.28, 0.98], [XY - 0.06, 0.84, -0.02]],
    painel: [[pc.x + nz.x * 1.75 + 0.1, 1.38, pc.z + nz.z * 1.75], [pc.x, 1.3, pc.z]], clp: [[pc.x - 0.1 + nz.x * 0.46, 1.585, pc.z + 0.06 + nz.z * 0.46], [pc.x - 0.1, 1.545, pc.z + 0.06]] };
  F.proc.estacoes.forEach((x, n) => { VISTAS['e' + (n + 1)] = [[wx(x) + 0.2, Y0 + 0.24, 0.43], [wx(x), Y0 + 0.03, 0.07]]; });
  let alvoCam = null;
  function vista(nome, jaja = false) {
    if (/^a[1-4]$/.test(nome)) {                                                     // de perto, por cima dos controles do sensor (ou do amplificador de fibra)
      const D = est[+nome[1] - 1].dados; if (!D) return vista('e' + nome[1], jaja);
      const p = D.amp ? new THREE.Vector3(D.x + 0.085, Y0 + 0.058, zP + 0.046) : new THREE.Vector3(D.x, D.y + 0.014, D.zf + (D.s.corpo === 'cilindro' ? 0.06 : 0.014));
      alvoCam = { p: p.clone().add(new THREE.Vector3(0.035, D.amp ? 0.1 : 0.085, 0.125)), t: p, k: jaja ? 1 : 0 }; if (D.amp) D.amp.tampa(true); return;
    }
    if (nome === 'ligar') { painel.updateWorldMatrix(true, false); alvoCam = { p: painel.localToWorld(new THREE.Vector3(0.03, 1.63, 0.6)), t: painel.localToWorld(new THREE.Vector3(0.03, 1.515, 0.04)), k: jaja ? 1 : 0 }; return; }
    const v = VISTAS[nome]; if (!v) return; alvoCam = { p: new THREE.Vector3(...v[0]), t: new THREE.Vector3(...v[1]), k: jaja ? 1 : 0 }; }
  vista('geral', true);

  // ---------------------------------------------------------------- cliques nas botoeiras do painel
  const raio = new THREE.Raycaster(), mouse = new THREE.Vector2(); let apertado = null;
  renderer.domElement.addEventListener('pointerdown', (ev) => {
    if (vr) return; alvoCam = null; sairEspelho();
    const r = renderer.domElement.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(mouse, camera);
    if (aparelhos.pegar(raio)) { naMao = true; controles.enabled = false; renderer.domElement.style.cursor = 'grabbing'; ev.preventDefault(); return; }
    if (aparelhos.clique(raio)) { controles.enabled = false; setTimeout(() => { controles.enabled = true; }, 0); ev.preventDefault(); return; }
    const ha = raio.intersectObjects(est.flatMap((E) => E.alcas || []))[0];
    if (ha && S && S.est[ha.object.userData.alca.est - 1]) { const a = ha.object.userData.alca, e = S.est[a.est - 1]; arr = { o: ha.object, a, x0: ev.clientX, moveu: false, v0: a.tipo === 'pot' ? e.cap : a.tipo === 'teach' && est[a.est - 1].dados.s.tipo === 'bgs' ? e.dset : e.trim, ult: null }; controles.enabled = false; ev.preventDefault(); return; }
    const hit = raio.intersectObjects([bt.b1, bt.b2, ...aparelhos.alvos])[0];
    if (hit && hit.object.userData.botao === 'q1') { api.enviar({ cmd: 'fonte', ligada: !(S && S.fonte.ligada) }); return; }
    if (hit) { apertado = hit.object.userData.botao; controles.enabled = false; api.enviar({ cmd: 'botao', b: apertado, v: true }); }
  });
  // ---------------------------------------------------------------- ajuste do sensor no próprio 3D: arrastar o trimpot, clicar na chave, no Teach e nas teclas
  let arr = null, sobre = null, sobreLig = null, naMao = false;
  window.addEventListener('pointermove', (ev) => { if (!naMao) return; const r = renderer.domElement.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(mouse, camera); aparelhos.arrastar(raio); });
  window.addEventListener('pointerup', () => { if (!naMao) return; naMao = false; aparelhos.soltar(); controles.enabled = true; renderer.domElement.style.cursor = ''; });
  const dica3d = rotulo('', 0, 0, 0, cena, 'dica3d'); dica3d.visible = false;
  const lim01 = (v) => Math.max(0, Math.min(1, v));
  function textoAlca(o) {
    const a = o.userData.alca, e = S && S.est[a.est - 1], D = est[a.est - 1].dados; if (!e || !D) return ''; const s = D.s;
    if (a.tipo === 'trim') return `Trimpot de sensibilidade: <b>${Math.round(e.trim * 100)} %</b> · arraste para os lados`;
    if (a.tipo === 'chave') return `Chave de operação: <b>${e.modo === 'D' ? 'D·ON (liga sem luz)' : 'L·ON (liga com luz)'}</b> · clique para trocar`;
    if (a.tipo === 'pot') return `Sensibilidade: <b>alcance de ${String(Math.round(e.capMm * 10) / 10).replace('.', ',')} mm</b> · arraste para os lados`;
    if (a.tipo === 'teach') return s.tipo === 'bgs' ? `Teach-Turn: corte em <b>${Math.round(e.dset)} mm</b> · arraste para girar · clique para o Teach com a peça na frente` : `Ajuste de sensibilidade: <b>${Math.round(e.trim * 100)} %</b> · arraste para girar${s.ajuste === 'teach-turn' ? ' · clique para o Teach' : ''}`;
    if (a.tipo === 'tampa') return a.amp.aberta ? 'Tampa do amplificador · clique para fechar' : 'Tampa do amplificador · <b>clique para abrir</b> e chegar nas teclas';
    return a.amp.aberta ? `Tecla <b>${{ UP: '▲ sobe o limiar', DOWN: '▼ desce o limiar', MODE: 'MODE', LD: 'L/D', TUNE: 'TUNE (Smart Tuning)' }[a.tecla]}</b> · clique` : 'Abra a tampa para usar as teclas';
  }
  function mostrarDica(o) { if (!o) { dica3d.visible = false; return; } const t = textoAlca(o); if (!t) { dica3d.visible = false; return; } o.getWorldPosition(dica3d.position); dica3d.position.y += 0.014; html(dica3d.element, t); dica3d.visible = true; }
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (arr || naMao || vr) return;
    const r = renderer.domElement.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(mouse, camera);
    const lg = aparelhos.sobre(raio); sobreLig = lg; if (lg) { sobre = null; renderer.domElement.style.cursor = 'pointer'; return; }
    const h = raio.intersectObjects(est.flatMap((E) => E.alcas || []))[0]; sobre = h ? h.object : null; renderer.domElement.style.cursor = sobre ? 'pointer' : '';
  });
  window.addEventListener('pointermove', (ev) => {
    if (!arr || !S) return; const dx = ev.clientX - arr.x0, a = arr.a, s = est[a.est - 1].dados && est[a.est - 1].dados.s; if (!s) return;
    if (Math.abs(dx) > 3) arr.moveu = true; if (!arr.moveu) return;
    let c = null;
    if (a.tipo === 'trim' || (a.tipo === 'teach' && s.tipo !== 'bgs')) c = { campo: 'trim', valor: Math.round(lim01(arr.v0 + dx / 220) * 100) / 100 };
    else if (a.tipo === 'pot') c = { campo: 'cap', valor: Math.round(lim01(arr.v0 + dx / 220) * 100) / 100 };
    else if (a.tipo === 'teach') c = { campo: 'dset', valor: Math.round(Math.max(s.dmin || 0, Math.min(s.dn, arr.v0 + (dx / 220) * (s.dn - (s.dmin || 0))))) };
    if (c && c.valor !== arr.ult) { arr.ult = c.valor; api.enviar(Object.assign({ cmd: 'ajuste', est: a.est }, c)); }
  });
  window.addEventListener('pointerup', () => {
    if (!arr) return; const a = arr.a, e = S && S.est[a.est - 1], s = est[a.est - 1].dados && est[a.est - 1].dados.s;
    if (!arr.moveu && e && s) {
      if (a.tipo === 'chave') api.enviar({ cmd: 'ajuste', est: a.est, campo: 'modo', valor: e.modo === 'D' ? 'L' : 'D' });
      else if (a.tipo === 'teach' && s.ajuste === 'teach-turn') api.enviar({ cmd: 'teach', est: a.est });
      else if (a.tipo === 'tampa') a.amp.tampa(!a.amp.aberta);
      else if (a.tipo === 'tecla') { if (a.amp.aberta) api.enviar({ cmd: 'tecla', est: a.est, tecla: a.tecla }); else a.amp.tampa(true); }
    }
    sobre = arr.o; arr = null; controles.enabled = true;
  });
  window.addEventListener('pointerup', () => { if (apertado) { api.enviar({ cmd: 'botao', b: apertado, v: false }); apertado = null; controles.enabled = true; } });

  // ---------------------------------------------------------------- atualização
  let esp = null, espVolta = null, parado = false;                                   // espelho do óculos e pausa (testes)
  let S = null, mostrarFeixes = true, tEstado = 0, extV = 0, tLuz = 0;
  // Economia: com a linha parada e ninguém mexendo, a cena só é redesenhada umas duas vezes por segundo. Qualquer mudança visível acorda o laço.
  let ativoAte = performance.now() + 5000, chaveVis = '', tOcioso = 0, mexendo = false; const acordar = (ms = 1500) => { ativoAte = Math.max(ativoAte, performance.now() + ms); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove']) renderer.domElement.addEventListener(t, () => acordar(), { passive: true, capture: true });
  controles.addEventListener('change', () => acordar(500));
  function atualizar(novo) {
    S = novo; tEstado = performance.now();
    { const P = novo.proc, k = JSON.stringify([novo.rev, novo.fonte, novo.botoes, novo.clp.on, novo.clp.Q, novo.clp.I, novo.niveis, P.v > 0.001, P.ext, P.pecas ? P.pecas.length : 0, P.sep, P.pass, P.auto, P.iFila, novo.est]); if (k !== chaveVis) { chaveVis = k; acordar(); } }
    S.est.forEach((e, n) => { const chave = e ? `${e.id}|${e.dist}|${e.alinh}` : '-'; if (chave !== est[n].chave) { est[n].chave = chave; montarEstacao(n, e); } });
    const vivos = new Set();
    for (const p of S.proc.pecas) { vivos.add(p.id); let m = pecas.get(p.id); if (!m) { m = criarPeca(p.mat); pecas.set(p.id, m); const a = posPeca(p, m.userData); m.position.set(a[0], a[1], a[2]); } m.userData.p = p; }
    for (const [id, m] of pecas) if (!vivos.has(id)) { cena.remove(m); m.traverse((o) => o.geometry && o.geometry.dispose()); pecas.delete(id); }
    atualizarFila(S.proc); atualizarPilhas(S.proc);
  }
  const html = (el, t) => { if (el.__h !== t) { el.__h = t; el.innerHTML = t; } }, classe = (el, c) => { if (el.__c !== c) { el.__c = c; el.className = c; } };
  let nPecasAnt = -1, revAnt = -1, toqueAte = 0; for (const t of ['pointerdown', 'pointerup']) renderer.domElement.addEventListener(t, () => { toqueAte = performance.now() + 1500; }, true);
  function quadro(dt) {
    if (!S) return;
    tLuz += dt; const resta = S.proc.v > 0.001 ? 1 : (ativoAte - performance.now()) / 700, forcaAnim = Math.max(0, Math.min(1, resta));         // com a linha parada a luz andando some aos poucos e a cena descansa
    if (sobreLig && aparelhos.modoLigar()) { if (sobreLig.ponto) dica3d.position.copy(sobreLig.ponto); else sobreLig.m.getWorldPosition(dica3d.position); dica3d.position.y += 0.012; html(dica3d.element, sobreLig.t); dica3d.visible = true; } else mostrarDica(arr ? arr.o : sobre);
    const k = 1 - Math.exp(-dt * 30), atraso = Math.min(0.12, (performance.now() - tEstado) / 1000);             // o estado chega a cada 50 ms: entre um e outro a peça segue na velocidade dela, sem dar trancos
    let mexeu = pecas.size !== nPecasAnt || Math.abs(S.proc.ext - extV) > 1e-4 || S.rev !== revAnt || !!arr || naMao || performance.now() < toqueAte; nPecasAnt = pecas.size; revAnt = S.rev;
    for (const m of pecas.values()) { const p = m.userData.p, a = posPeca(Object.assign({}, p, { x: p.x + (p.estado === 'esteira' ? S.proc.v * atraso : 0), y: p.y + (p.estado === 'expulsa' ? 0.7 * atraso : 0), tq: p.tq + atraso }), m.userData); if (Math.abs(a[0] - m.position.x) + Math.abs(a[1] - m.position.y) + Math.abs(a[2] - m.position.z) > 0.0002) mexeu = true; m.position.x += (a[0] - m.position.x) * k; m.position.y += (a[1] - m.position.y) * k; m.position.z += (a[2] - m.position.z) * k; m.rotation.x += (a[3] - m.rotation.x) * k; m.rotation.z += (a[4] - m.rotation.z) * k; }
    tex.correia.offset.x -= (S.proc.v * dt * 10) / L; posCorreia = (posCorreia + S.proc.v * dt) % (2 * L); emendas.forEach((e, i) => { const p = (posCorreia + i * L) % (2 * L); e.visible = p < L - 0.02 && p > 0.02; e.position.x = p - L / 2; });
    extV += Math.max(-dt * 6, Math.min(dt * 9, S.proc.ext - extV)); const zs = 0.1 - extV * 0.22; sapata.position.z = zs; const z1 = ZC - 0.12; haste.scale.y = Math.max(0.01, z1 - zs - 0.012); haste.position.z = (z1 + zs + 0.012) / 2;
    bt.b1.position.z = S.botoes.b1 ? 0.089 : 0.092; bt.b2.position.z = S.botoes.b2 ? 0.089 : 0.092;
    if (mexeu) R.sombra(); mexendo = mexeu;
    const C = S.clp; aparelhos.atualizar(S); acende(ledY1, C.on && C.Q[1]);
    [['verde', 2], ['vermelho', 3], ['amarelo', 4]].forEach(([c, q]) => { torre[c].material.emissiveIntensity = C.Q[q] ? 2.4 : 0; torre[c].material.opacity = C.Q[q] ? 0.98 : 0.8; });
    html(rotM1.element, `<b>M1</b> esteira ${S.proc.v > 0.001 ? (S.proc.v * 100).toFixed(0) + ' cm/s' : 'parada'}`);
    html(rotY1.element, `<b>Y1</b> expulsor ${S.proc.ext > 0.5 ? 'avançado' : 'recuado'}`);
    const soma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    html(rotSep.element, `<b>Separadas</b> ${soma(S.proc.sep)}`); html(rotPass.element, `<b>Passaram</b> ${soma(S.proc.pass)}`);
    S.est.forEach((e, n) => {
      const E = est[n], D = E.dados;
      const curto = F.proc.funcoes[n].curto;
      if (!e || !D) { html(E.rot.element, `<b>E${n + 1}</b> ${curto}`); classe(E.rot.element, 'rotulo est vazio'); return; }
      E.rot.position.z = Math.min(0.4, D.zf + 0.03);
      const perto = camera.position.distanceTo(E.rot.position) < 1.25;
      classe(E.rot.element, 'rotulo est' + (e.bk ? ' on' : '') + (e.energ ? '' : ' off'));
      html(E.rot.element, `<b>E${n + 1}</b> ${perto ? D.s.modelo.split(' + ')[0] : curto} <i></i>`);
      const L3 = D.leds, v = e.leds;
      acende(L3.op, v.op); acende(L3.est, v.est); acende(L3.rx, v.rx); acende(L3.pw, v.pw); acende(L3.luz, v.luz);
      if (L3.bp) L3.bp.forEach((l, i) => acende(l, i < v.bp));
      K.emissor(L3.em, e.energ); K.ajustar(D.corpo, e, D.s);
      if (D.ledsEm) { const em = e.emissor && S.fonte.ligada && !S.fonte.curto; acende(D.ledsEm.pw, em); K.emissor(D.ledsEm.em, em); }
      if (D.amp) { acende(D.amp.op, v.op); D.amp.mostrar(e.energ, e.fib.thr, e.fib.nivel, e.fib.tune); }
      const peca = e.peca ? F.pecas.find((q) => q.id === e.peca) : null;
      if (D.feixe) {
        const aceso = mostrarFeixes && e.energ && (D.s.tipo !== 'barreira' || e.emissor);
        D.feixe.visible = D.halo.visible = D.ponto.visible = aceso; if (!aceso) D.ida.visible = D.volta.visible = false;
        if (aceso) {
          let a = D.zf, b = D.zo;
          if (peca && peca.tau < 0.5) { if (D.s.tipo === 'barreira' || D.s.tipo === 'fibra-barreira') { a = D.zo; b = ZG - DIM[peca.forma][2]; } else b = ZG; }
          for (const o of [D.feixe, D.halo]) { o.position.set(D.x, D.y, (a + b) / 2); o.scale.y = Math.max(0.001, Math.abs(a - b)); }
          D.ponto.position.set(D.x, D.y, b + (b < a ? 0.0012 : -0.0012)); D.ponto.rotation.y = b < a ? 0 : Math.PI;
          D.a.z = a; D.b.z = b; D.ida.mover(D.a, D.b, tLuz, 0.9 * forcaAnim); const livreR = D.s.tipo === 'retro' && b === D.zo;             // volta: do refletor, ou da peça no difuso (quanto mais luz volta, mais forte)
          D.c.z = b; D.d.z = D.zf; D.volta.mover(D.c, D.d, tLuz, (livreR ? 0.7 : ['difuso', 'bgs', 'fibra-difusa'].includes(D.s.tipo) ? Math.min(0.7, 0.12 + 0.5 * Math.min(1, e.sinal)) : 0) * forcaAnim);
        }
      }
      if (D.campo) { const alc = D.s.tipo === 'capacitivo' ? e.capMm : D.s.sn; D.ondas.mover(Math.max(0.002, alc / 1000), tLuz * (e.ativo ? 1.8 : 1), mostrarFeixes && e.energ ? forcaAnim : 0, e.ativo ? 0xffa040 : 0x7dff95); D.campo.scale.setScalar(Math.max(0.002, alc / 1000)); D.campo.visible = mostrarFeixes && e.energ; D.campo.material.color.setHex(e.ativo ? 0xff8a1e : 0x35d04a); D.campo.material.opacity = e.ativo ? 0.38 : 0.2; }
    });
  }
  // com a cena escondida (painel de baixo em tela cheia) não se mexe no tamanho nem se desenha
  let pausado = false;                                                               // o estúdio em tela cheia cobre a cena: não vale a pena desenhá-la
  const visivel = () => !pausado && host.clientWidth > 20 && host.clientHeight > 20;
  function redimensionar() { if (!visivel()) return; const w = host.clientWidth, h = host.clientHeight; R.tamanho(w, h); rotulos.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  // se o navegador perder o contexto gráfico (acontece ao trocar de placa de vídeo ou voltar da suspensão), refaz o ambiente e as texturas
  function refazerAmbiente() { K.ambiente(renderer, cena); cena.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { if (m.map) m.map.needsUpdate = true; m.needsUpdate = true; } }); }
  new ResizeObserver(() => { redimensionar(); acordar(); }).observe(host); redimensionar();
  let ant = performance.now();
  function laco() {
    requestAnimationFrame(laco);
    const agora = performance.now(), dt = Math.min(0.1, (agora - ant) / 1000); ant = agora;
    if (esp) alvoCam = null;                                                       /* com o espelho do óculos ligado, quem manda na câmera é a cabeça da pessoa */
    if (alvoCam) { alvoCam.k = Math.min(1, alvoCam.k + dt * 2.2); const f = alvoCam.k >= 1 ? 1 : 0.12; camera.position.lerp(alvoCam.p, f); controles.target.lerp(alvoCam.t, f); if (alvoCam.k >= 1) alvoCam = null; }
    if (parado || !visivel()) return;
    passo(dt, agora);
  }
  if (vr) requestAnimationFrame(laco); else laco();                                // no celular o primeiro quadro espera a página do óculos terminar de montar
  /** Um quadro: anima, e desenha (ou, na realidade virtual, entrega ao vr.js o desenho). */
  function passo(dt, agora) {
    if (vr) { quadro(dt); R.prepararSombra(agora); vr.quadro(dt, agora); return; }                 /* agora em milissegundos, como o vr.js espera */
    if (esp) {                                                                       // espelho do óculos: a câmera persegue a cabeça (as poses chegam 15 vezes por segundo; o desenho é a 60)
      alvoCam = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } quadro(dt); R.desenhar(); rotulos.render(cena, camera); return;
    }
    const ativo = agora < ativoAte || alvoCam || naMao || arr || mexendo || (S && S.proc.v > 0.001);
    if (!ativo) { if (agora - tOcioso < 400) return; tOcioso = agora; quadro(dt); controles.update(); R.desenhar(true); rotulos.render(cena, camera); return; }
    tOcioso = agora; quadro(dt); controles.update(); R.desenhar(); rotulos.render(cena, camera);
  }
  // ---------------------------------------------------------------- espelho do óculos (a tela do PC mostra a vista da cabeça de quem está de óculos)
  function espelho(pose) {
    if (pose && !esp) espVolta = { pos: camera.position.clone(), alvo: controles.target.clone(), fov: camera.fov };
    if (!pose) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controles.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); camera.lookAt(controles.target); } esp = null; controles.enabled = !vr; acordar(); return; }
    const novo = !esp; esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) };
    controles.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
  }
  let aoSairEspelho = null; function sairEspelho() { if (esp && aoSairEspelho) aoSairEspelho(); }

  // ---------------------------------------------------------------- realidade virtual: o que se alcança com o olhar
  // Cada alvo: tipo, posição no mundo (p), raio (r) e o texto da etiqueta. Quem decide a mira e o tempo de olhar é o vr.js.
  const vA = new THREE.Vector3(), caixaV = new THREE.Box3(), esfV = new THREE.Sphere();
  const centroDe = (o) => { caixaV.setFromObject(o); caixaV.getBoundingSphere(esfV); return { p: esfV.center.clone(), r: Math.max(0.012, Math.min(0.05, esfV.radius)) }; };
  function alvosVR(medindo) {
    if (!S) return [];
    const n = new THREE.Vector3(Math.sin(painel.rotation.y), 0, Math.cos(painel.rotation.y));     // para onde a frente do painel está virada: por trás dele não se alcança nada
    const medidor = { tipo: 'medidor', p: aparelhos.medidorCorpo(), r: 0.035, n, nome: 'Multímetro' };
    if (medindo) return aparelhos.marcadores.filter((m) => m.visible).map((m) => ({ tipo: 'borne', id: m.userData.borne, p: m.getWorldPosition(new THREE.Vector3()), r: 0.003, n, nome: nomeBorne(m.userData.borne, F, S) })).concat([medidor]);
    const l = [{ tipo: 'botao', b: 'b1', p: bt.b1.getWorldPosition(new THREE.Vector3()), r: 0.013, n, nome: 'Botão B1 LIGA' }, { tipo: 'botao', b: 'b2', p: bt.b2.getWorldPosition(new THREE.Vector3()), r: 0.013, n, nome: 'Botão B2 DESLIGA' },
      { tipo: 'fonte', p: aparelhos.alvos[0].getWorldPosition(new THREE.Vector3()), r: 0.016, n, nome: `Disjuntor Q1 · fonte ${S.fonte.ligada ? 'ligada' : 'desligada'}` }];
    est.forEach((E, n) => { const D = E.dados, e = S.est[n]; if (!D || !e) return; const nome = `E${n + 1} · ${D.s.modelo.split(' + ')[0]} · saída ${e.bk ? 'ligada' : 'desligada'}`;
      if (E.vrChave !== E.chave) { E.vrChave = E.chave; E.vr = [centroDe(D.corpo)].concat(D.amp ? [centroDe(D.amp.grupo)] : []); }
      for (const c of E.vr) l.push({ tipo: 'sensor', est: n + 1, p: c.p, r: c.r, nome }); });
    l.push(medidor); return l;
  }
  /** O quadro de ajuste de um sensor no óculos: título, a linha do valor e os botões (até 5). rep = o botão repete enquanto se olha. */
  function quadroSensor(n) {
    const E = est[n - 1], D = E && E.dados, e = S && S.est[n - 1]; if (!D || !e) return null;
    const s = D.s, tipos = new Set((E.alcas || []).map((o) => o.userData.alca.tipo)), b = [], v = [], mm = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
    if (D.amp) { b.push(['TUNE', 'TUNE', 0], ['UP', '▲ limiar', 1], ['DOWN', '▼ limiar', 1], ['MODE', 'MODE', 0], ['LD', 'L/D', 0]); v.push(`nível ${e.fib.nivel}`, `limiar ${e.fib.thr}`); }
    else {
      if (tipos.has('trim') || (tipos.has('teach') && s.tipo !== 'bgs')) { b.push(['trim-', 'Sensibilidade −', 1], ['trim+', 'Sensibilidade +', 1]); v.push(`sensibilidade ${Math.round(e.trim * 100)} %`); }
      if (tipos.has('pot')) { b.push(['cap-', 'Alcance −', 1], ['cap+', 'Alcance +', 1]); v.push(`alcance ${mm(e.capMm)} mm`); }
      if (tipos.has('teach') && s.tipo === 'bgs') { b.push(['dset-', 'Corte −', 1], ['dset+', 'Corte +', 1]); v.push(`corte em ${Math.round(e.dset)} mm`); }
      if (tipos.has('teach') && s.ajuste === 'teach-turn') b.push(['teach', 'Teach', 0]);
      if (tipos.has('chave')) { b.push(['modo', e.modo === 'D' ? 'Chave: D·ON' : 'Chave: L·ON', 0]); v.push(e.modo === 'D' ? 'D·ON (liga sem luz)' : 'L·ON (liga com luz)'); }
      if (!b.length) v.push('este modelo não tem ajuste: o alcance é fixo');
    }
    return { titulo: `E${n} · ${s.modelo.split(' + ')[0]}`, valor: v.join(' · '), saida: !!e.bk, energ: !!e.energ, botoes: b.slice(0, 5), amp: !!D.amp };
  }
  /** Executa um botão do quadro de ajuste (o mesmo comando que o clique e o arrasto no PC mandam). */
  function acaoSensor(n, id) {
    const E = est[n - 1], D = E && E.dados, e = S && S.est[n - 1]; if (!D || !e) return null; const s = D.s, lim01 = (x) => Math.max(0, Math.min(1, x)), r2 = (x) => Math.round(x * 100) / 100;
    if (D.amp) return api.enviar({ cmd: 'tecla', est: n, tecla: id });
    if (id === 'trim-' || id === 'trim+') return api.enviar({ cmd: 'ajuste', est: n, campo: 'trim', valor: r2(lim01(e.trim + (id === 'trim+' ? 0.05 : -0.05))) });
    if (id === 'cap-' || id === 'cap+') return api.enviar({ cmd: 'ajuste', est: n, campo: 'cap', valor: r2(lim01(e.cap + (id === 'cap+' ? 0.05 : -0.05))) });
    if (id === 'dset-' || id === 'dset+') { const a = s.dmin || 0, p = (s.dn - a) / 20; return api.enviar({ cmd: 'ajuste', est: n, campo: 'dset', valor: Math.round(Math.max(a, Math.min(s.dn, e.dset + (id === 'dset+' ? p : -p)))) }); }
    if (id === 'teach') return api.enviar({ cmd: 'teach', est: n });
    if (id === 'modo') return api.enviar({ cmd: 'ajuste', est: n, campo: 'modo', valor: e.modo === 'D' ? 'L' : 'D' });
    return null;
  }
  /** A tampa do amplificador de fibra abre enquanto o quadro de ajuste dele está aberto no óculos. */
  function tampaVR(n, v) { const D = est[n - 1] && est[n - 1].dados; if (D && D.amp) D.amp.tampa(v); }
  /** Multímetro no óculos: liga os pontos azuis nos bornes e o aparelho em V DC (fica só no celular: não mexe na tela do PC). */
  function medirVR(v) { aparelhos.ligar(v); aparelhos.medir(v); }
  /** Onde a "carona" acompanha: a peça mais adiantada na esteira (ou, sem peça, a saída do alimentador). */
  function tcp() { let m0 = null; for (const m of pecas.values()) { const q = m.userData.p; if (q && q.estado === 'esteira' && (!m0 || q.x > m0.userData.p.x)) m0 = m; } return m0 ? m0.position.clone() : new THREE.Vector3(XA, Y0 + 0.05, ZG - 0.035); }
  /** Onde está na tela a alça de um controle (para os testes automáticos). */
  function telaDe(n, tipo, tecla) { const o = (est[n - 1].alcas || []).find((q) => q.userData.alca.tipo === tipo && (!tecla || q.userData.alca.tecla === tecla)); if (!o) return null; const p = o.getWorldPosition(new THREE.Vector3()).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }
  /** Modo de ligação no 3D: mostra os pontos de ligação no painel e leva a câmera para lá. */
  function ligar3d(v) { aparelhos.ligar(v); sobreLig = null; if (v) vista('ligar'); }
  function telaBorne(id) { const m = aparelhos.marcadores.find((q) => q.userData.borne === id); if (!m) return null; const p = m.getWorldPosition(new THREE.Vector3()).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }
  function telaPega(o, id) { const v = aparelhos.pontoDePega(o, id); painel.updateWorldMatrix(true, false); const p = painel.localToWorld(v).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }
  return { espelho, camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }), aoSairDoEspelho: (f) => { aoSairEspelho = f; },
    tres: { THREE, cena, renderer, mundo: cena, paraThree: (q) => new THREE.Vector3(q[0], q[2] || 0, q[1]), deThree: (q) => [q.x, q.z, q.y] }, pronto: () => true, geo: () => null, tcp,
    opcao(nome, v) { if (nome === 'rotulos' && !vr) rotulos.domElement.style.display = v ? '' : 'none'; if (nome === 'feixes') mostrarFeixes = v; },
    parar(v) { parado = !!v; }, desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) passo(ms / 1000, performance.now()); },
    vr: { alvos: alvosVR, sensor: quadroSensor, acao: acaoSensor, tampa: tampaVR, medir: medirVR, ponta: (id) => aparelhos.pontaEm(id), realcar: (id) => aparelhos.realcar(id), proximaPonta: () => aparelhos.proximaPonta(), pontas: () => aparelhos.pontasEm(), medidor: () => aparelhos.medidorEm() },
    info: () => ({ quadro: renderer.info.render.frame, escala: R.escala(), oclusao: R.alta(), chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures }), atualizar, vista, telaDe, ligar3d, telaBorne, telaPega, canaleta: aparelhos.organizar, medir: aparelhos.medir, pausa: (v) => { pausado = v; }, feixes: (v) => { mostrarFeixes = v; }, imagem: R.imagem, dev: { THREE, cena, camera, controles, R } };
}
