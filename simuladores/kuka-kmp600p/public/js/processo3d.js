// Fábrica em 3D (three.js local), em escala real. Tudo é animado pelo estado que vem do servidor (atualizar(S)).
// Coordenadas: mapa (x, y) em metros -> three (x, altura, z = y). Rumo th do AMR: 0 = leste, cresce para o sul.
// Este arquivo monta a cena e cuida de câmera, cliques e do que é comum; os detalhes ficam em:
//   util3d.js (base) · kmp3d.js (AMR e racks) · robos3d.js (robôs) · processos3d.js (linha, injetora, célula) · cenario3d.js (galpão e logística)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { criarInterpolador } from './interpola.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { COR, mat, novo, luz, metal, pintado, plastico, vidro, som, caixa, caixaR, cil, cilX, cilZ, cone, tubo, textura, placa, parafusos, fundir, ambiente, texZebra, suave } from './util3d.js';
import { criarKMP, criarRack } from './kmp3d.js';
import { criarCenario } from './cenario3d.js';
import { criarLinha, criarInjetora, criarCelula, criarBancada, torreSinal } from './processos3d.js';

const C = { piso: 0xcfd2cd, parede: 0xe9ebe7, rodape: 0x5c666c, aco: 0xaab1b5, acoEsc: 0x3f474d, amarelo: 0xf0c400, laranja: 0xf26a1b, azul: 0x1f5fb4, verdeMaq: 0x2c8c86, cinzaMaq: 0xdcdfe0, preto: 0x17191b, concreto: 0xb9bcb7 };
const HL = 0.49, HW = 0.343;

// vr = null na tela do PC. Na página do celular (realidade virtual): { leve, pixelRatio, quadro(dt, t), id }, e quem desenha é o vr.js.
export function criarProcesso3D(host, mapa, api, vr = null) {
  const renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve) });
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  host.appendChild(renderer.domElement);
  const rotulos = new CSS2DRenderer(); rotulos.domElement.className = 'p3d-labels'; host.appendChild(rotulos.domElement); if (vr) rotulos.domElement.style.display = 'none';
  const dica = document.createElement('div'); dica.className = 'p3d-dica'; dica.hidden = true; host.appendChild(dica);

  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xdfe3e0); cena.fog = new THREE.Fog(0xdfe3e0, 40, 95);
  ambiente(renderer, cena);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);       // plano próximo a 10 cm: mais precisão de profundidade ao longe (as pinturas do piso não piscam)
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true; controles.dampingFactor = 0.12; controles.maxPolarAngle = Math.PI * 0.495; controles.minDistance = 0.5; controles.maxDistance = 46; controles.zoomSpeed = 0.9; controles.enabled = !vr;

  cena.add(new THREE.HemisphereLight(0xffffff, 0x9aa09a, 0.62));
  const sol = new THREE.DirectionalLight(0xfff4e2, 2.0); sol.position.set(5, 24, 19); sol.target.position.set(13, 0, 8); cena.add(sol.target);
  sol.castShadow = true; sol.shadow.mapSize.set(vr ? 2048 : 4096, vr ? 2048 : 4096); sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.015;
  Object.assign(sol.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 60 }); cena.add(sol);
  const enche = new THREE.DirectionalLight(0xdfe8ff, 0.4); enche.position.set(24, 10, -6); cena.add(enche);

  const S0 = mapa.sala, no = (n) => mapa.nos.find((x) => x.n === n);
  const estatico = new THREE.Group(); cena.add(estatico);
  const add = (o, pai = estatico) => { pai.add(o); return o; };
  const rot = [];                                   // rótulos CSS2D
  function rotulo(x, y, z, classe = '') { const d = document.createElement('div'); d.className = 'rotulo ' + classe; const o = new CSS2DObject(d); o.position.set(x, y, z); cena.add(o); rot.push(o); return { el: d, obj: o, set(h) { if (d._h !== h) { d._h = h; d.innerHTML = h; } } }; }
  const ctx = { cena, mapa, rotulo };

  // =================================================================== piso com faixas do AMR, vagas e marcações
  const PX = 72;       // pixels por metro
  const texPiso = textura(Math.round((S0.x1 - S0.x0) * PX), Math.round((S0.y1 - S0.y0) * PX), (c, W, H) => {
    c.fillStyle = '#cdd0cb'; c.fillRect(0, 0, W, H);
    let s = 77; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${90 + rnd() * 60 | 0},${92 + rnd() * 60 | 0},${88 + rnd() * 60 | 0},${0.03 + rnd() * 0.05})`; const r = 6 + rnd() * 46; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(70,76,74,.35)'; c.lineWidth = 2; for (let x = 4; x < S0.x1; x += 4) { c.beginPath(); c.moveTo(x * PX, 0); c.lineTo(x * PX, H); c.stroke(); } for (let y = 4; y < S0.y1; y += 4) { c.beginPath(); c.moveTo(0, y * PX); c.lineTo(W, y * PX); c.stroke(); }
    // faixas de circulação do AMR (cinza-azulado com bordas amarelas)
    const faixa = (a, b, larg, cor) => { c.strokeStyle = cor; c.lineWidth = larg * PX; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a.x * PX, a.y * PX); c.lineTo(b.x * PX, b.y * PX); c.stroke(); };
    c.lineCap = 'square';
    for (const e of mapa.arestas) faixa(no(e.a), no(e.b), 1.34, '#e2b500');
    for (const e of mapa.arestas) faixa(no(e.a), no(e.b), 1.22, e.opt.doca || e.opt.docaRe ? '#c3cbd0' : '#b4c0c8');
    for (const n of mapa.nos) { if (n.tipo === 'vaga' || n.tipo === 'carga') continue; c.fillStyle = '#b4c0c8'; c.fillRect((n.x - 0.61) * PX, (n.y - 0.61) * PX, 1.22 * PX, 1.22 * PX); }
    // setas e "AMR" pintados no corredor principal
    c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `700 ${0.34 * PX}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const x of [7.2, 14.4, 21.6]) c.fillText('AMR  ›››', x * PX, 8 * PX + 2);
    // vagas de rack: quadro amarelo de 1,2 x 1,2 m com o código
    for (const n of mapa.nos.filter((k) => k.tipo === 'vaga')) {
      c.fillStyle = '#d7dcd9'; c.fillRect((n.x - 0.62) * PX, (n.y - 0.62) * PX, 1.24 * PX, 1.24 * PX);
      c.strokeStyle = '#e2b500'; c.lineWidth = 0.07 * PX; c.strokeRect((n.x - 0.62) * PX, (n.y - 0.62) * PX, 1.24 * PX, 1.24 * PX);
      c.fillStyle = 'rgba(40,46,50,.8)'; c.font = `700 ${0.2 * PX}px Arial`; const ao = n.y < 8 ? 0.84 : -0.84; c.fillText(n.ext, n.x * PX, (n.y + ao) * PX);
    }
    // faixa de pedestres e zona zebrada na porta
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) c.fillRect((10.22 + i * 0.26) * PX, 7.33 * PX, 0.14 * PX, 1.34 * PX);
    c.save(); c.beginPath(); c.rect(18.45 * PX, 6.9 * PX, 1.1 * PX, 2.2 * PX); c.clip(); c.strokeStyle = 'rgba(226,181,0,.85)'; c.lineWidth = 0.09 * PX; for (let i = -10; i < 30; i++) { c.beginPath(); c.moveTo((18.2 + i * 0.3) * PX, 6.9 * PX); c.lineTo((18.2 + i * 0.3 + 2.2) * PX, 9.1 * PX); c.stroke(); } c.restore();
    // piso verde da área do operador no painel e contorno das máquinas
    c.fillStyle = 'rgba(52,128,84,.55)'; c.fillRect(10.1 * PX, 5.85 * PX, 1.4 * PX, 1.1 * PX);
    c.strokeStyle = '#e2b500'; c.lineWidth = 0.06 * PX; c.strokeRect(6.6 * PX, 11.85 * PX, 5.5 * PX, 2.15 * PX); c.strokeRect(9.75 * PX, 1.0 * PX, 4.7 * PX, 1.95 * PX); c.strokeRect(1.3 * PX, 11.5 * PX, 0.95 * PX, 1.0 * PX);
  });
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(S0.x1 - S0.x0, S0.y1 - S0.y0), new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.88, metalness: 0.02 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set((S0.x0 + S0.x1) / 2, 0, (S0.y0 + S0.y1) / 2); piso.receiveShadow = true; piso.name = 'piso'; add(piso);
  const fora = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ color: 0xbfc3be, roughness: 1 })); fora.rotation.x = -Math.PI / 2; fora.position.set(13, -0.01, 8); fora.receiveShadow = true; add(fora);

  // códigos QR de piso (um em cada nó e entre os nós)
  const texQR = textura(96, 96, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 96, 96); c.fillStyle = '#111'; let s = 5; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { s = (s * 1103515245 + 12345) & 0x7fffffff; if (i === 9 || j === 0 || ((s >> 9) & 1)) c.fillRect(8 + j * 8, 8 + i * 8, 8, 8); } c.fillRect(46, 0, 4, 6); c.fillRect(46, 90, 4, 6); c.fillRect(0, 46, 6, 4); c.fillRect(90, 46, 6, 4); });
  const gQR = new THREE.PlaneGeometry(0.1, 0.1), mQR = new THREE.MeshBasicMaterial({ map: texQR, toneMapped: false });
  for (const q of [...mapa.nos, ...mapa.qr]) { const m = new THREE.Mesh(gQR, mQR); m.rotation.x = -Math.PI / 2; m.position.set(q.x, 0.003, q.y); add(m); }

  // =================================================================== galpão, logística e os três processos
  const cenario = criarCenario(ctx), linha = criarLinha(ctx), injetora = criarInjetora(ctx), celula = criarCelula(ctx), bancada = criarBancada(ctx), feixes = celula.feixes;
  const D = S0.divisoria, alturaVao = 3.0, mAm = pintado(C.amarelo, 0.5), mPr = plastico(C.preto, 0.5), mGalv = metal(0xb4bbc0, 0.42);
  // =================================================================== porta seccional rápida (3,0 m de vão): guias zebradas, folha que sobe, motor, sinalizador e fotocélula
  const tz = texZebra(); tz.repeat.set(1, 6);
  for (const z of [S0.portaY0 - 0.07, S0.portaY1 + 0.07]) { add(som(new THREE.Mesh(new THREE.BoxGeometry(0.3, alturaVao, 0.14), new THREE.MeshStandardMaterial({ map: tz, roughness: 0.6 })))).position.set(D, alturaVao / 2, z); for (const s of [-1, 1]) add(caixa(0.02, alturaVao, 0.05, mGalv, D + s * 0.12, alturaVao / 2, z + (z < 8 ? 0.09 : -0.09))); }
  add(caixaR(0.46, 0.46, S0.portaY1 - S0.portaY0 + 0.5, pintado(0x6c757b, 0.45), D, alturaVao + 0.3, 8, 0.03)); add(cilZ(0.13, 0.4, pintado(0x2a5d9a, 0.4), D - 0.1, alturaVao + 0.3, S0.portaY1 + 0.5, 20)); add(caixaR(0.24, 0.3, 0.2, pintado(0x2a5d9a, 0.4), D - 0.1, alturaVao + 0.3, S0.portaY1 + 0.36, 0.02));
  add(caixaR(0.12, 0.08, 0.1, mPr, D - 0.3, alturaVao + 0.02, 8, 0.01));                                              // radar de presença
  for (const s of [-1, 1]) { const x = D + s * 0.1, z = S0.portaY1 + 0.5; add(caixaR(0.07, 0.3, 0.2, pintado(0xd9dcd9, 0.45), x + s * 0.03, 1.3, z, 0.012)); for (const [dy, c] of [[0.09, 0x1d8a45], [0, 0xb8201c], [-0.09, 0x1d4fa0]]) add(cilX(0.016, 0.02, plastico(c, 0.4), x + s * 0.07, 1.3 + dy, z, 12)); add(caixaR(0.03, alturaVao - 1.15, 0.03, mGalv, x, 1.45 + (alturaVao - 1.15) / 2, z, 0.005, 1));
    const e = placa('PT1 · PORTA AUTOMÁTICA', 0.9, 0.12, '#17191b', '#f0c400', { icone: 'aviso' }); e.rotation.y = s * Math.PI / 2; e.position.set(D + s * 0.235, alturaVao + 0.3, 8); add(e); }
  const texFolha = textura(256, 256, (c) => { c.fillStyle = '#9aa3a9'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 42) { c.fillStyle = '#7a8389'; c.fillRect(0, y, 256, 3); c.fillStyle = '#b4bcc1'; c.fillRect(0, y + 3, 256, 2); } c.fillStyle = 'rgba(205,228,240,.9)'; for (const x of [28, 100, 172]) { c.fillRect(x, 96, 56, 28); c.strokeStyle = '#59626a'; c.lineWidth = 3; c.strokeRect(x, 96, 56, 28); } });
  const folha = new THREE.Group(); folha.position.set(D, alturaVao / 2, 8); cena.add(folha); folha.add(som(new THREE.Mesh(new THREE.BoxGeometry(0.05, alturaVao, S0.portaY1 - S0.portaY0), new THREE.MeshStandardMaterial({ map: texFolha, roughness: 0.55, metalness: 0.3 })))); folha.add(caixaR(0.07, 0.07, S0.portaY1 - S0.portaY0 - 0.02, plastico(0x17191b, 0.9), 0, -alturaVao / 2 + 0.035, 0, 0.02));
  const mSinalPorta = luz(0x6a4a00, 0xffa200);
  add(cil(0.07, 0.12, mSinalPorta, D - 0.2, alturaVao + 0.66, 8, 16)); add(cil(0.08, 0.03, mPr, D - 0.2, alturaVao + 0.58, 8, 16));
  const luzSinalPorta = new THREE.PointLight(0xffa200, 0, 6, 2); luzSinalPorta.position.set(D - 0.3, alturaVao + 0.6, 8); cena.add(luzSinalPorta);
  for (const z of [S0.portaY0 + 0.02, S0.portaY1 - 0.02]) { add(caixaR(0.06, 0.07, 0.04, plastico(0xf0a000, 0.5), D - 0.2, 0.3, z, 0.006)); add(caixa(0.02, 0.3, 0.02, mGalv, D - 0.2, 0.15, z)); }               // fotocélula
  const feixePorta = caixa(0.008, 0.008, S0.portaY1 - S0.portaY0, new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.55 }), D - 0.2, 0.3, 8); feixePorta.castShadow = false; cena.add(feixePorta);
  for (const [x, z] of [[D - 0.55, S0.portaY0 - 0.25], [D - 0.55, S0.portaY1 + 0.25], [D + 0.55, S0.portaY0 - 0.25], [D + 0.55, S0.portaY1 + 0.25]]) { add(cil(0.07, 0.9, mAm, x, 0.45, z, 16)); add(cil(0.072, 0.1, mPr, x, 0.7, z, 16)); add(cil(0.1, 0.012, mat(C.acoEsc), x, 0.006, z, 16)); }   // balizadores
  const lblPorta = rotulo(D, 3.95, 8), lblSM = rotulo(5.4, 2.9, 1.2), lblEXP = rotulo(24.4, 2.4, 8);

  // =================================================================== botoeiras de chamada do AMR
  const caixaChamada = (x, z, k, txt, altura = 1.1, poste = true) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    if (poste) { g.add(cil(0.03, altura + 0.1, mAm, 0, (altura + 0.1) / 2, 0, 12)); g.add(cil(0.09, 0.012, mat(C.acoEsc), 0, 0.006, 0, 16)); g.add(tubo([[0, altura - 0.02, 0.03], [0.02, altura - 0.2, 0.05], [0.0, 0.1, 0.035], [0, 0.02, 0.05]], 0.006, mPr)); }
    g.add(caixaR(0.12, 0.17, 0.09, plastico(0xdfe2e4, 0.5), 0, altura + 0.06, 0.06, 0.012)); g.add(cilZ(0.027, 0.006, metal(0xc9ced1, 0.3), 0, altura + 0.07, 0.106, 20));
    const mB = luz(0x1d4fa0, 0x2a7bff);
    const b = cilZ(0.02, 0.02, mB, 0, altura + 0.07, 0.112, 18); b.userData = { clique: { tipo: 'botao', k }, dica: `${txt}: botoeira de chamada do AMR (segure o clique)` }; g.add(b);
    const pl = placa('CHAMAR AMR', 0.1, 0.025, '#fff', '#1f5fb4'); pl.position.set(0, altura + 0.01, 0.1055); g.add(pl);
    cena.add(g); return { g, mB, b };
  };
  const cx1 = caixaChamada(13.75, 4.6, 'b1', 'Linha'), cx2 = caixaChamada(13.75, 11.9, 'b2', 'Injetora'), cx3 = caixaChamada(17.8, 5.42, 'b3', 'Célula', 1.1, false);

  // =================================================================== estação de carregamento condutivo (531 x 473 x 820 mm)
  const car = new THREE.Group(); car.position.set(1.765, 0, 12); cena.add(car); const carF = new THREE.Group(); car.add(carF);
  carF.add(caixaR(0.531, 0.8, 0.473, pintado(0xe3e6e8, 0.4), 0, 0.42, 0, 0.02)); carF.add(caixa(0.535, 0.05, 0.477, mat(C.acoEsc), 0, 0.025, 0)); carF.add(caixaR(0.536, 0.05, 0.478, pintado(C.laranja, 0.4), 0, 0.6, 0, 0.008));
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) carF.add(caixa(0.26, 0.008, 0.004, plastico(0x2b2f33), -0.05, 0.2 + i * 0.022, s * 0.238)); carF.add(parafusos([[0.24, 0.035, 0.2], [0.24, 0.035, -0.2], [-0.24, 0.035, 0.2], [-0.24, 0.035, -0.2]], 0.012, mGalv, 'y', 0.02));
  carF.add(caixaR(0.012, 0.26, 0.3, mat(0x2a2d30, { roughness: 0.6 }), 0.262, 0.14, 0, 0.004)); carF.add(caixaR(0.235, 0.15, 0.012, mat(0x1b1d1f, { roughness: 0.3 }), -0.05, 0.8225, 0, 0.004)).children.at(-1).rotation.x = Math.PI / 2;
  carF.add(cil(0.028, 0.03, pintado(0xc8201c, 0.3), 0.17, 0.84, 0.15, 18)); carF.add(cil(0.04, 0.008, mAm, 0.17, 0.826, 0.15, 18)); carF.add(cil(0.012, 0.012, luz(0x0d3a1c, 0x19e06b, { emissiveIntensity: 1.6 }), 0.17, 0.826, -0.15, 12));
  carF.add(caixaR(0.5, 0.012, 0.42, metal(0x8a9196, 0.5), 0.5, 0.006, 0, 0.003)); carF.add(parafusos([[0.7, 0.014, 0.17], [0.7, 0.014, -0.17], [0.34, 0.014, 0.17], [0.34, 0.014, -0.17]], 0.01, mGalv, 'y', 0.008));                                  // chapa-guia no piso
  carF.add(tubo([[-0.268, 0.12, 0], [-0.4, 0.06, 0], [-0.55, 0.035, 0]], 0.018, mPr)); { const pl = placa('KMPC48 · 48 V · 12 A', 0.3, 0.05, '#5b6167', '#e3e6e8'); pl.rotation.y = Math.PI / 2; pl.position.set(0.2665, 0.47, 0); carF.add(pl); const w = placa('NÃO BLOQUEAR', 0.3, 0.06, '#17191b', '#f0c400', { icone: 'aviso' }); w.rotation.y = Math.PI / 2; w.position.set(0.2665, 0.72, 0); carF.add(w); }
  fundir(carF);
  const contato = new THREE.Group(); contato.position.set(0.3, 0.11, 0); car.add(contato); contato.add(caixaR(0.2, 0.08, 0.15, mat(0x2a2d30, { roughness: 0.5 }), 0.03, 0, 0, 0.01)); for (const z of [-0.03, 0.03]) contato.add(caixaR(0.03, 0.035, 0.024, metal(0xb98a3c, 0.25), 0.14, 0, z, 0.004)); for (const z of [-0.058, 0.058]) contato.add(cilX(0.007, 0.04, mGalv, 0.14, 0, z, 10));
  const telaCar = document.createElement('canvas'); telaCar.width = 256; telaCar.height = 160; const texCar = new THREE.CanvasTexture(telaCar); texCar.colorSpace = THREE.SRGBColorSpace;
  const mTelaCar = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), new THREE.MeshBasicMaterial({ map: texCar, toneMapped: false })); mTelaCar.rotation.x = -Math.PI / 2; mTelaCar.rotation.z = -Math.PI / 2; mTelaCar.position.set(-0.05, 0.83, 0); mTelaCar.userData = { clique: { tipo: 'abrirJanela', janela: 'carregador' }, dica: 'Touchscreen da estação de carregamento (clique para abrir)' }; car.add(mTelaCar);
  const lblCAR = rotulo(1.765, 1.35, 12);

  // =================================================================== coluna de comando QC-01 (2,0 m) com IHM, botoeiras e torre de sinalização
  const col = new THREE.Group(); col.position.set(10.8, 0, 5.6); cena.add(col); const colF = new THREE.Group(); col.add(colF);
  colF.add(caixa(0.8, 0.1, 0.4, mat(C.acoEsc), 0, 0.05, 0)); colF.add(caixaR(0.8, 1.9, 0.4, pintado(0xe4e6e3, 0.45), 0, 1.05, 0, 0.012)); colF.add(caixaR(0.74, 1.8, 0.014, pintado(0xdcdfdc, 0.45), 0, 1.05, 0.203, 0.008));
  for (const y of [0.35, 1.05, 1.75]) colF.add(caixaR(0.02, 0.09, 0.02, mGalv, -0.375, y, 0.205, 0.004)); colF.add(caixaR(0.02, 0.13, 0.03, mPr, 0.34, 1.05, 0.218, 0.006)); colF.add(cilZ(0.012, 0.006, mGalv, 0.34, 0.95, 0.213, 10));
  for (let i = 0; i < 6; i++) colF.add(caixa(0.3, 0.012, 0.004, plastico(0x2b2f33), 0, 0.2 + i * 0.03, 0.212)); for (const x of [-0.22, 0, 0.22]) colF.add(cil(0.025, 0.05, mPr, x, 0.02, 0.1, 10));
  colF.add(caixaR(0.012, 0.16, 0.12, mPr, 0.406, 1.3, 0, 0.004)); colF.add(cilX(0.03, 0.03, pintado(0xc8201c, 0.4), 0.43, 1.3, 0, 16)); colF.add(caixa(0.012, 0.1, 0.1, mAm, 0.402, 1.3, 0));                                                // seccionadora geral na lateral
  { const pl = placa('QC-01 · LOGÍSTICA AMR', 0.42, 0.075, '#fff', '#17191b'); pl.position.set(0, 1.86, 0.2115); colF.add(pl); const w = placa('380 V', 0.14, 0.05, '#17191b', '#f0c400', { icone: 'aviso' }); w.position.set(-0.25, 0.62, 0.2115); colF.add(w); }
  colF.add(caixaR(0.3, 0.2, 0.02, mat(0x1b1d1f, { roughness: 0.3 }), 0, 1.58, 0.212, 0.008)); colF.add(cil(0.02, 0.18, mGalv, 0.25, 2.09, 0, 10)); colF.add(cil(0.036, 0.03, mPr, 0.25, 2.415, 0, 18));
  const telaIhm = document.createElement('canvas'); telaIhm.width = 400; telaIhm.height = 240; const texIhm = new THREE.CanvasTexture(telaIhm); texIhm.colorSpace = THREE.SRGBColorSpace;
  const mIhm = new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.157), new THREE.MeshBasicMaterial({ map: texIhm, toneMapped: false })); mIhm.position.set(0, 1.58, 0.2232); col.add(mIhm);
  const botoesCol = {};
  const botaoCol = (k, x, y, cor, emis, txt, cog) => {
    const m = luz(cor, emis, { roughness: 0.4 });
    colF.add(cilZ(cog ? 0.045 : 0.02, 0.006, cog ? mAm : metal(0xc9ced1, 0.3), x, y, 0.212, 24));
    const b = cilZ(cog ? 0.02 : 0.0145, cog ? 0.03 : 0.014, m, x, y, cog ? 0.232 : 0.222, 20); b.userData = { clique: { tipo: 'botao', k }, dica: txt }; col.add(b);
    const pl = placa(txt.split(':')[0], 0.11, 0.028, '#17191b', '#f2f3f0'); pl.position.set(x, y - (cog ? 0.075 : 0.052), 0.2112); colF.add(pl);
    botoesCol[k] = { b, m, z0: b.position.z, cog };
  };
  botaoCol('s1', -0.24, 1.2, 0x1d8a45, 0x25e070, 'S1 LIGA: liga o sistema (segure o clique)');
  botaoCol('s2', -0.08, 1.2, 0xb8201c, 0xff3020, 'S2 DESLIGA: contato NF (segure o clique)');
  botaoCol('s3', 0.08, 1.2, 0x1d4fa0, 0x2a7bff, 'S3 RESET: reset de falhas (segure o clique)');
  botaoCol('s0', 0.25, 1.2, 0xc8201c, 0xff2a20, 'S0 EMERGÊNCIA: clique para acionar / destravar', true);
  const torre = {};
  [['h3', 0xff2a20, 0x4a0d0a], ['h2', 0xffb000, 0x4a3600], ['h1', 0x19e06b, 0x0d3a1c]].forEach(([k, e, c], i) => { const m = luz(c, e, { transparent: true, opacity: 0.92 }); col.add(cil(0.035, 0.07, m, 0.25, 2.36 - i * 0.074, 0, 18)); torre[k] = m; });
  const sirene = new THREE.Group(); sirene.position.set(-0.25, 2.0, 0); col.add(sirene); sirene.add(cil(0.05, 0.07, pintado(0x8c1512, 0.4), 0, 0.035, 0, 16)); sirene.add(cone(0.02, 0.06, 0.05, pintado(0x8c1512, 0.4), 0, 0.095, 0, 16));
  const luzTorre = new THREE.PointLight(0xffffff, 0, 5, 2); luzTorre.position.set(0.25, 2.3, 0.2); col.add(luzTorre);
  fundir(colF);
  add(caixaR(0.06, 0.05, 3.3, pintado(0x8f979c, 0.5), 10.5, 0.025, 3.95, 0.008));                                     // eletroduto de piso da coluna até a linha
  fundir(estatico);

  // =================================================================== objetos dinâmicos: AMR, racks, campo, rota, obstáculos
  const kmp = criarKMP(); cena.add(kmp.grupo);
  const lblAMR = rotulo(0, 0, 0, 'amr');
  const racks = new Map();
  // campo de proteção desenhado no piso (plano dos scanners)
  const campoG = new THREE.Group(); cena.add(campoG);
  const mCampo = new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const campoM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mCampo); campoM.rotation.x = -Math.PI / 2; campoM.position.y = 0.012; campoG.add(campoM);
  const campoB = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ color: 0xffb000 })); campoB.rotation.x = -Math.PI / 2; campoB.position.y = 0.014; campoG.add(campoB);
  // rota planejada
  const rotaG = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0x0a9fd8, dashSize: 0.25, gapSize: 0.15 })); rotaG.frustumCulled = false; cena.add(rotaG);
  const alvoRota = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 32), new THREE.MeshBasicMaterial({ color: 0x0a9fd8, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); alvoRota.rotation.x = -Math.PI / 2; alvoRota.position.y = 0.02; alvoRota.visible = false; cena.add(alvoRota);
  const obstG = new THREE.Group(); cena.add(obstG); const obstMeshes = new Map();
  function meshObst(o) {
    const g = new THREE.Group();
    if (o.tipo === 'palete') { g.add(caixa(1.2, 0.144, 0.8, mat(0xc19a5b, { roughness: 0.9 }), 0, 0.072, 0)); g.add(caixa(1.1, 0.5, 0.74, mat(0xb98b56, { roughness: 0.85 }), 0, 0.394, 0)); g.add(caixa(1.1, 0.42, 0.74, mat(0xa77d4c, { roughness: 0.85 }), 0, 0.854, 0)); }
    else { g.add(cil(0.1, 0.6, mat(0x1b1d1f, { roughness: 0.6 }), 0, 0.3, 0, 24)); g.add(cil(0.101, 0.05, mat(C.amarelo), 0, 0.17, 0, 24)); g.add(cil(0.101, 0.05, mat(C.amarelo), 0, 0.45, 0, 24)); }
    g.position.set(o.x, 0, o.y); g.userData = { clique: { tipo: 'removerObst', id: o.id }, dica: 'Obstáculo do instrutor (clique para remover)' }; g.traverse((m) => { m.userData = g.userData; }); obstG.add(g); return g;
  }
  const lblEstacao = {}; for (const n of mapa.nos.filter((k) => k.tipo === 'espera' || k.tipo === 'standby')) { /* nós de espera sem rótulo: ficam no piso */ }

  // =================================================================== câmera e vistas
  const VISTAS = {
    geral: { p: [13.1, 19.5, 29.6], t: [13, 0, 6.5] }, planta: { p: [13, 36, 8.6], t: [13, 0, 8] }, linha: { p: [14.5, 3.3, 7.4], t: [12.1, 0.95, 2.2] }, injetora: { p: [13.4, 3.5, 8.6], t: [9.9, 1.0, 12.7] },
    scara: { p: [14.9, 2.5, 5.0], t: [12.45, 1.1, 2.1] }, extracao: { p: [11.5, 3.3, 10.2], t: [10.0, 1.5, 12.85] }, robo: { p: [15.1, 2.4, 5.3], t: [17.0, 1.2, 2.7] }, cobot: { p: [15.1, 1.9, 10.7], t: [16.6, 1.05, 12.5] },
    celula: { p: [13.3, 3.7, 8.9], t: [16.7, 1.0, 3.0] }, supermercado: { p: [8.4, 3.0, 7.2], t: [5.2, 0.9, 1.4] }, porta: { p: [14.6, 3.0, 11.4], t: [19, 1.2, 8] }, carga: { p: [6.2, 2.4, 14.6], t: [2.6, 0.4, 12] }, painel: { p: [11.15, 1.66, 8.75], t: [10.8, 1.4, 5.6] }, expedicao: { p: [19.8, 5.5, 14.8], t: [23, 0.5, 8] },
  };
  let seguir = false, anim = null, modoCam = null, esp = null, espVolta = null;
  // ---- câmeras que andam junto com o AMR e o modo "Andar" (uma pessoa a pé: os scanners do AMR enxergam as pernas dela)
  const eu = { x: 9, z: 10, yaw: 0.6, pitch: -0.05, tEnvio: 0, teclas: new Set() }, camSuave = new THREE.Vector3(), olhoSuave = new THREE.Vector3(); let thSuave = 0;
  function camEspecial(nome) {
    if (modoCam === 'andar' && nome !== 'andar') api.comando({ tipo: 'pessoa', id: 'pc', sair: true });
    modoCam = nome || null; anim = null; seguir = false; controles.enabled = !vr && !modoCam; eu.teclas.clear();
    if (modoCam === 'andar') { const t = controles.target; eu.x = Math.max(0.5, Math.min(S0.x1 - 0.5, t.x)); eu.z = Math.max(0.5, Math.min(S0.y1 - 0.5, t.z + 1.5)); eu.yaw = Math.atan2(-(pose.x - eu.x), -(pose.y - eu.z)); eu.pitch = -0.05; }
    if (modoCam === 'perseguir' || modoCam === 'bordo') { thSuave = pose.th; camSuave.copy(camera.position); olhoSuave.copy(controles.target); }
    if (!modoCam) { const d = new THREE.Vector3(); camera.getWorldDirection(d); controles.target.copy(camera.position).addScaledVector(d, 4); if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix(); } }
    host.dispatchEvent(new CustomEvent('camera', { detail: modoCam }));
  }
  function atualizaCamEspecial(dt) {
    if (modoCam === 'andar') {
      const T = eu.teclas, f = (T.has('KeyW') || T.has('ArrowUp') ? 1 : 0) - (T.has('KeyS') || T.has('ArrowDown') ? 1 : 0), l = (T.has('KeyD') ? 1 : 0) - (T.has('KeyA') ? 1 : 0), g = (T.has('ArrowLeft') ? 1 : 0) - (T.has('ArrowRight') ? 1 : 0), v = (T.has('ShiftLeft') || T.has('ShiftRight') ? 3.2 : 1.4) * dt;
      eu.yaw += g * 1.6 * dt; let nx = eu.x + (-Math.sin(eu.yaw) * f + Math.cos(eu.yaw) * l) * v, nz = eu.z + (-Math.cos(eu.yaw) * f - Math.sin(eu.yaw) * l) * v;
      // não atravessa o AMR: para a 0,25 m da carcaça
      const dx = nx - pose.x, dz = nz - pose.y, c = Math.cos(pose.th), sn = Math.sin(pose.th), lx = dx * c + dz * sn, lz = -dx * sn + dz * c; if (Math.abs(lx) < HL + 0.25 && Math.abs(lz) < HW + 0.25) { nx = eu.x; nz = eu.z; }
      // nem as máquinas, bancadas, gradis e paredes (os mesmos corpos que o scanner do AMR enxerga), nem a porta rápida fechada
      const livre = (x, z) => { for (const k of (mapa.corpos || [])) { const r = k.r; if (x > r[0] - 0.22 && x < r[2] + 0.22 && z > r[1] - 0.22 && z < r[3] + 0.22) return false; }
        if (E && E.planta.porta.pos < 0.9 && Math.abs(x - S0.divisoria) < 0.3 && z > S0.portaY0 && z < S0.portaY1) return false; return true; };
      if (!livre(nx, nz)) { if (livre(nx, eu.z)) nz = eu.z; else if (livre(eu.x, nz)) nx = eu.x; else if (livre(eu.x, eu.z)) { nx = eu.x; nz = eu.z; } }
      eu.x = Math.max(0.4, Math.min(S0.x1 - 0.4, nx)); eu.z = Math.max(0.4, Math.min(S0.y1 - 0.4, nz));
      camera.position.set(eu.x, 1.65, eu.z); camera.rotation.set(eu.pitch, eu.yaw, 0, 'YXZ'); if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
      const agora = performance.now(); if (agora - eu.tEnvio > 120) { eu.tEnvio = agora; api.comando({ tipo: 'pessoa', id: 'pc', x: +eu.x.toFixed(3), y: +eu.z.toFixed(3) }); }
      return;
    }
    let d = pose.th - thSuave; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; thSuave += d * Math.min(1, dt * 3.5); const c = Math.cos(thSuave), sn = Math.sin(thSuave), k = Math.min(1, dt * 6);
    if (modoCam === 'perseguir') { camSuave.lerp(new THREE.Vector3(pose.x - 3.4 * c, 2.1, pose.y - 3.4 * sn), k); olhoSuave.lerp(new THREE.Vector3(pose.x + 1.6 * c, 0.45, pose.y + 1.6 * sn), k); }
    else { camSuave.lerp(new THREE.Vector3(pose.x + 0.52 * c, 0.34, pose.y + 0.52 * sn), Math.min(1, dt * 12)); olhoSuave.lerp(new THREE.Vector3(pose.x + 4 * c, 0.3, pose.y + 4 * sn), Math.min(1, dt * 12)); }
    camera.position.copy(camSuave); camera.lookAt(olhoSuave); const fov = modoCam === 'bordo' ? 75 : 50; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  if (!vr) {
    window.addEventListener('keydown', (e) => { if (modoCam !== 'andar' || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return; if (e.code === 'Escape') { camEspecial(null); return; } if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { eu.teclas.add(e.code); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    window.addEventListener('keyup', (e) => { if (eu.teclas.delete(e.code) && modoCam === 'andar') e.stopImmediatePropagation(); }, true);
    window.addEventListener('blur', () => eu.teclas.clear());
  }
  // quem está andando pela fábrica (outra tela ou um óculos): marca discreta no piso, com a altura de uma pessoa
  const gPessoas = new THREE.Group(); cena.add(gPessoas); const marcas = new Map(), mPes = new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.22, depthWrite: false });
  function marcaPessoa() { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 28), new THREE.MeshBasicMaterial({ color: 0xf0c400, transparent: true, opacity: 0.9 })); a.rotation.x = -Math.PI / 2; a.position.y = 0.012; g.add(a); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.7, 20, 1, true), mPes); c.position.y = 0.85; g.add(c); g.traverse((m) => { m.userData.fantasma = true; }); gPessoas.add(g); return g; }
  camera.position.set(...VISTAS.geral.p); controles.target.set(...VISTAS.geral.t);
  function vista(nome) {
    if (modoCam) camEspecial(null);
    if (nome === 'seguir') { seguir = true; const a = pose; anim = { t: 0, p0: camera.position.clone(), q0: controles.target.clone(), p1: new THREE.Vector3(a.x - 2.6 * Math.cos(a.th) + 0.8, 1.9, a.y - 2.6 * Math.sin(a.th) + 1.6), q1: new THREE.Vector3(a.x, 0.25, a.y) }; return; }
    seguir = false; const v = VISTAS[nome]; if (!v) return;
    anim = { t: 0, p0: camera.position.clone(), q0: controles.target.clone(), p1: new THREE.Vector3(...v.p), q1: new THREE.Vector3(...v.t) };
  }

  // =================================================================== interação (clique nos botões, piso, AMR)
  const raio = new THREE.Raycaster(), pt = new THREE.Vector2(); let colocar = null, baixo = null, segurando = null;
  const alvoEm = (ev) => {
    const r = renderer.domElement.getBoundingClientRect(); pt.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(pt, camera);
    for (const h of raio.intersectObjects(cena.children, true)) { let o = h.object; if (o.material && o.material.opacity === 0) continue; if (o.userData.fantasma || h.point.y > 4.3) continue; if (o === campoM || o === campoB || o === rotaG || o === alvoRota || feixes.includes(o) || o === feixePorta) continue; while (o) { if (o.userData && o.userData.clique) return { o, h }; o = o.parent; } return { o: null, h }; }
    return null;
  };
  let arrasto = null;
  renderer.domElement.addEventListener('pointerdown', (ev) => {
    if (vr) return; if (modoCam === 'andar') { arrasto = [ev.clientX, ev.clientY]; }
    baixo = { x: ev.clientX, y: ev.clientY }; const a = alvoEm(ev); if (!a || !a.o) return;
    const c = a.o.userData.clique;
    if (c.tipo === 'botao' && c.k !== 's0') { segurando = c; api.comando({ tipo: 'botao', k: c.k, v: true }); controles.enabled = false; }
    if (c.tipo === 'resetSegura') { segurando = c; api.comando({ tipo: 'reset', v: true }); controles.enabled = false; }
  });
  const soltar = () => { if (segurando) { if (segurando.tipo === 'botao') api.comando({ tipo: 'botao', k: segurando.k, v: false }); else api.comando({ tipo: 'reset', v: false }); segurando = null; controles.enabled = true; } };
  window.addEventListener('pointerup', (ev) => {
    const eraSegura = !!segurando; soltar();
    if (!baixo || eraSegura || ev.target !== renderer.domElement) { baixo = null; return; }
    const moveu = Math.hypot(ev.clientX - baixo.x, ev.clientY - baixo.y) > 5; baixo = null; if (moveu) return;
    const a = alvoEm(ev); if (!a) return;
    if (a.o) { const c = a.o.userData.clique;
      if (c.tipo === 'estop') api.comando({ tipo: 'estop', i: c.i }); else if (c.tipo === 'botao' && c.k === 's0') api.comando({ tipo: 'botao', k: 's0' });
      else if (c.tipo === 'abrirAba') api.abrirAba(c.aba); else if (c.tipo === 'abrirJanela') api.abrirJanela(c.janela); else if (c.tipo === 'removerObst') api.comando({ tipo: 'obstaculo', acao: 'remover', id: c.id });
      return; }
    if (colocar && a.h && a.h.point.y < 0.05) { api.pisoClicado(a.h.point.x, a.h.point.z, colocar); }
  });
  let tDica = 0;
  window.addEventListener('pointerup', () => { arrasto = null; });
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (vr) return; if (arrasto && modoCam === 'andar') { eu.yaw -= (ev.clientX - arrasto[0]) * 0.004; eu.pitch = Math.max(-1.2, Math.min(1.2, eu.pitch - (ev.clientY - arrasto[1]) * 0.004)); arrasto = [ev.clientX, ev.clientY]; }
    const agora = performance.now(); if (agora - tDica < 60 || segurando) return; tDica = agora;
    const a = alvoEm(ev); const d = a && a.o && a.o.userData.dica;
    if (d) { dica.textContent = d; dica.hidden = false; const r = host.getBoundingClientRect(); dica.style.left = `${ev.clientX - r.left + 14}px`; dica.style.top = `${ev.clientY - r.top + 14}px`; renderer.domElement.style.cursor = 'pointer'; }
    else { dica.hidden = true; renderer.domElement.style.cursor = colocar ? 'crosshair' : ''; }
  });
  renderer.domElement.addEventListener('pointerleave', () => { dica.hidden = true; });

  // =================================================================== atualização
  const laser = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(1200), 3)), new THREE.PointsMaterial({ color: 0xff3020, size: 0.06 })); laser.frustumCulled = false; laser.visible = false; cena.add(laser); let laserVersao = -1;
  const interp = criarInterpolador(); let E = null, pose = { x: 2.9, y: 12, th: 0 }, opc = { campos: true, rotulos: true, rota: true, qualidade: true }, tAnim = 0, tTelas = 0, deslEsteira = 0;
  function atualizar(S) { E = S; { const vivos = new Set(); for (const o of S.planta.pessoas || []) { if (o.id === (vr ? vr.id : modoCam === 'andar' ? 'pc' : '')) continue; vivos.add(o.id); let m = marcas.get(o.id); if (!m) { m = marcaPessoa(); marcas.set(o.id, m); } m.position.set(o.x, 0, o.y); } for (const [id, m] of marcas) if (!vivos.has(id)) { gPessoas.remove(m); marcas.delete(id); } } interp.amostra(S, performance.now() / 1000); }
  const pct = (v) => `${Math.round(v * 100)} %`;

  let composer = null, semComposer = !!vr, somaQ = 0, nQ = -25, travaQ = false;      // os primeiros quadros (compilação dos shaders) não entram na média
  function criaComposer() {
    try {
      const w = host.clientWidth || 2, h = host.clientHeight || 2, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); composer.addPass(new RenderPass(cena, camera));
      const gtao = new GTAOPass(cena, camera, w, h); gtao.blendIntensity = 1.0; gtao.normalMaterial.side = THREE.DoubleSide;
      gtao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.4, thickness: 1.2, scale: 1.2, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      // vidro, tela do gradil, feixes e efeitos de luz não entram na conta da sombra de contato
      gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse((o) => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material && (o.material.transparent || o.material.isMeshBasicMaterial))) o.visible = false; }); };
      composer.addPass(gtao); composer.addPass(new OutputPass());
    } catch (e) { console.warn('pós-processamento indisponível', e); composer = null; semComposer = true; }
  }
  function quadro(dt, agoraMs = performance.now()) {
    tAnim += dt;
    if (anim) { anim.t = Math.min(1, anim.t + dt / 0.9); const k = suave(anim.t); camera.position.lerpVectors(anim.p0, anim.p1, k); controles.target.lerpVectors(anim.q0, anim.q1, k); if (anim.t >= 1) anim = null; }
    if (E) {
      // ---- movimento liso: a cena é a fábrica de ~0,1 s atrás, entre duas amostras do servidor (ver interpola.js).
      // V traz o AMR, as peças, o molde, o robô da célula e a porta já no instante deste quadro; botões e lâmpadas vêm da amostra mais nova.
      const V = interp.em(agoraMs / 1000) || { base: E, amr: E.amr, planta: E.planta };
      const a = V.amr, P = V.planta, clp = E.clp.saidas || {}, EV = Object.assign({}, V.base, { amr: a, planta: P });
      { const antes = { x: pose.x, y: pose.y }; let d = a.th - pose.th; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        pose.x = a.x; pose.y = a.y; pose.th += d;
        if (seguir && !anim) { camera.position.x += pose.x - antes.x; camera.position.z += pose.y - antes.y; controles.target.set(pose.x, 0.25, pose.y); } }
      kmp.grupo.position.set(pose.x, 0, pose.y); kmp.grupo.rotation.y = -pose.th; kmp.atualizar(a, tAnim, dt, opc);
      lblAMR.obj.position.set(pose.x, 0.75 + (a.rack ? 1.1 : 0), pose.y);
      // ---- racks (o da célula mostra o ninho vazio enquanto a peça está com o robô ou na máquina)
      for (const r of P.racks) {
        let m = racks.get(r.codigo); if (!m) { m = criarRack(r.modelo, r.codigo); cena.add(m.grupo); racks.set(r.codigo, m); }
        if (r.erguido && a.rack === r.codigo) { m.grupo.position.set(pose.x, Math.max(0, a.lift - 0.045), pose.y); m.grupo.rotation.y = -pose.th; }
        else { m.grupo.position.set(r.x, 0, r.y); m.grupo.rotation.y = -r.th; }
      }
      const ninho = celula.atualizar(EV, dt, tAnim, racks); linha.atualizar(EV, dt, tAnim); injetora.atualizar(EV, dt, tAnim); bancada.atualizar(EV, dt, tAnim);
      for (const r of P.racks) racks.get(r.codigo).atualizar(r, ninho && ninho.codigo === r.codigo ? ninho : null);
      // ---- campo de proteção
      const cp = a.campo_; campoG.visible = opc.campos && a.energia === 'on' && a.modo === 'AUT';
      if (campoG.visible) {
        const giro = cp.tipo === 'giro', frente = cp.frente, tras = giro ? cp.frente : 0.02, comp = 2 * HL + frente + tras, larg = 2 * (HW + cp.lateral), desl = (frente - tras) / 2 * (cp.re ? -1 : 1);
        campoG.position.set(pose.x, 0, pose.y); campoG.rotation.y = -pose.th;
        for (const o of [campoM, campoB]) { o.scale.set(comp, larg, 1); o.position.x = desl; }
        const cor = a.paradaSeg || a.campo ? 0xff2a20 : cp.tipo === 'appcase' ? 0x3aa0ff : a.obst ? 0xa23cff : 0xffb000; mCampo.color.setHex(cor); campoB.material.color.setHex(cor); mCampo.opacity = a.paradaSeg ? 0.4 : 0.2;
      }
      // ---- mapeamento por SLAM: os pontos que os scanners estão vendo agora (plano a 170 mm do piso)
      { const pl = (E.slam && E.slam.pontos) || []; laser.visible = pl.length > 0;
        if (laser.visible && E.slam.versao !== laserVersao) { laserVersao = E.slam.versao; const arr = laser.geometry.attributes.position.array, q = Math.min(pl.length, 400); for (let i = 0; i < q; i++) { arr[3 * i] = pl[i][0]; arr[3 * i + 1] = 0.17; arr[3 * i + 2] = pl[i][1]; } laser.geometry.setDrawRange(0, q); laser.geometry.attributes.position.needsUpdate = true; } }
      // ---- rota planejada
      const temRota = opc.rota && a.rota && a.rota.nos.length; rotaG.visible = !!temRota; alvoRota.visible = !!temRota;
      if (temRota) { const pts = [new THREE.Vector3(pose.x, 0.02, pose.y)]; for (const n of a.rota.nos) { const k = no(n); pts.push(new THREE.Vector3(k.x, 0.02, k.y)); } rotaG.geometry.setFromPoints(pts); rotaG.computeLineDistances(); const u = no(a.rota.nos[a.rota.nos.length - 1]); alvoRota.position.set(u.x, 0.02, u.y); alvoRota.scale.setScalar(1 + 0.08 * Math.sin(tAnim * 4)); }
      // ---- porta
      folha.position.y = alturaVao / 2 + P.porta.pos * (alturaVao - 0.05); const piscaP = P.porta.sinal && (tAnim % 0.8) < 0.4; mSinalPorta.emissiveIntensity = piscaP ? 2.4 : 0; luzSinalPorta.intensity = piscaP ? 3 : 0;
      feixePorta.material.color.setHex(P.porta.fotocelulaLivre ? 0xff3020 : 0xffffff); feixePorta.material.opacity = P.porta.fotocelulaLivre ? 0.35 : 0.9;
      // ---- botoeiras de chamada e contato do carregador (avança quando o AMR encosta na estação)
      cx1.mB.emissiveIntensity = clp.L1_Chamada_Linha ? 2.2 : 0; cx2.mB.emissiveIntensity = clp.L2_Chamada_Injetora ? 2.2 : 0; cx3.mB.emissiveIntensity = clp.L3_Chamada_Celula ? 2.2 : 0;
      cx1.b.position.z = E.planta.painel.b1 ? 0.106 : 0.112; cx2.b.position.z = E.planta.painel.b2 ? 0.106 : 0.112; cx3.b.position.z = E.planta.painel.b3 ? 0.106 : 0.112;
      const encostado = Math.hypot(pose.x - 2.9, pose.y - 12) < 0.04 && Math.abs(Math.sin(pose.th / 2)) < 0.03; contato.position.x += ((encostado ? 0.385 : 0.3) - contato.position.x) * Math.min(1, dt * 4);
      const cl = P.cel;
      // ---- coluna de comando
      const pa = E.planta.painel; for (const k of ['s1', 's2', 's3', 's0']) { const b = botoesCol[k]; b.b.position.z = b.z0 - (pa[k] ? (b.cog ? 0.012 : 0.006) : 0); }
      botoesCol.s1.m.emissiveIntensity = clp.H1_Verde ? 1.2 : 0;
      torre.h1.emissiveIntensity = clp.H1_Verde ? 2.4 : 0; torre.h2.emissiveIntensity = clp.H2_Amarela ? 2.4 : 0; torre.h3.emissiveIntensity = clp.H3_Vermelha ? 2.4 : 0;
      luzTorre.intensity = clp.H3_Vermelha ? 1.6 : clp.H2_Amarela ? 1.2 : clp.H1_Verde ? 0.9 : 0; luzTorre.color.setHex(clp.H3_Vermelha ? 0xff2a20 : clp.H2_Amarela ? 0xffb000 : 0x19e06b);
      sirene.scale.setScalar(clp.H4_Sirene ? 1 + 0.06 * Math.sin(tAnim * 40) : 1);
      cenario.atualizar(dt);
      // ---- obstáculos
      const vivos = new Set(P.obst.map((o) => o.id)); for (const [id, m] of obstMeshes) if (!vivos.has(id)) { obstG.remove(m); obstMeshes.delete(id); }
      for (const o of P.obst) if (!obstMeshes.has(o.id)) obstMeshes.set(o.id, meshObst(o));
      // ---- telas (2 vezes por segundo) e rótulos
      tTelas += dt;
      if (tTelas > 0.45) {
        tTelas = 0; const F = E.fleet, job = F.jobs.find((j) => j.code === F.atual);
        kmp.pintarTela(a, { txt: job ? (job.nome.length > 30 ? job.nome.slice(0, 29) + '…' : job.nome) : '' });
        pintarCarregador(P.carregador, a); pintarIhm(E);
        for (const r of rot) r.visible = opc.rotulos;
        const fmt = (v, d = 1) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
        const rk = (n) => P.racks.find((r) => r.no === n && !r.erguido);
        lblAMR.set(`<b>KMP 600P</b>${F.robo.statusTxt} · ${fmt(Math.abs(a.v), 2)} m/s · ${fmt(a.soc, 0)} %${a.rack ? ' · rack ' + a.rack : ''}`);
        linha.pintar(E); injetora.pintar(E); celula.pintar(E);
        lblPorta.set(`<b>PT1 · Porta automática</b>${P.porta.falha ? 'FALHA' : P.porta.pos >= 0.995 ? 'aberta' : P.porta.pos <= 0.005 ? 'fechada' : 'em curso ' + pct(P.porta.pos)}`);
        lblCAR.set(`<b>CH1 · Carregamento</b>${P.carregador.status}${a.carregando ? ' · ' + fmt(P.carregador.corrente, 1) + ' A' : ''}`);
        lblSM.set(`<b>SM1–SM4 · Supermercado</b>${[21, 22, 23, 24].map((n) => { const r = rk(n); return r ? pct(r.nivel) : '—'; }).join(' · ')}`);
        lblEXP.set(`<b>EXP1–EXP2 · Expedição</b>${[28, 29].map((n) => { const r = rk(n); return r ? pct(r.nivel) : '—'; }).join(' · ')}`);
      }
    }
    // telhado, parede sul e pilares do lado sul: aparecem para quem está dentro do galpão (óculos, espelho, andando) e somem na vista de cima
    const cp = esp ? esp.p : camera.position; cenario.telhado.visible = !!vr || (cp.y < 5.6 && cp.x > 0 && cp.x < S0.x1 && cp.z > 0 && cp.z < S0.y1);
    if (vr) { vr.quadro(dt, performance.now()); return; }          // realidade virtual: quem desenha (um olho de cada vez) é o vr.js
    if (esp) { anim = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k); if (Math.abs(camera.fov - esp.fov) > 0.5) { camera.fov = esp.fov; camera.updateProjectionMatrix(); } }
    else if (modoCam) atualizaCamEspecial(dt); else controles.update();
    // qualidade alta: oclusão de ambiente (sombra de contato nos cantos e sob as máquinas), como no simulador GP25 do HUB.
    // Se o computador não der conta (média acima de 42 ms por quadro, uns 24 quadros por segundo), desliga sozinha e avisa a tela.
    if (opc.qualidade && !composer && !semComposer) criaComposer();
    if (opc.qualidade && composer) { composer.render(); if (!travaQ) { if (nQ >= 0) somaQ += dt * 1000; if (++nQ === 60) { if (somaQ / nQ > 42) { opc.qualidade = false; host.dispatchEvent(new CustomEvent('qualidade', { detail: false })); } somaQ = 0; nQ = 0; } } }
    else renderer.render(cena, camera);
    rotulos.render(cena, camera);
  }

  function pintarCarregador(c, a) {
    const g = telaCar.getContext('2d'); g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 34, 160);
    g.fillStyle = '#f26a1b'; g.fillRect(206, 18, 44, 14); g.fillStyle = '#fff'; g.font = '700 9px Arial'; g.fillText(c.modo === 'auto' ? 'Auto mode' : 'Force mode', 208, 28);
    g.fillStyle = '#22262a'; g.font = '700 20px Arial'; g.fillText(`${c.tensao.toFixed(1)} V`, 52, 62); g.fillText(`${c.corrente.toFixed(1)} A`, 140, 62);
    g.fillStyle = '#39b6e8'; g.fillRect(52, 78, 150, 26); g.fillStyle = '#fff'; g.font = '700 14px Arial'; g.fillText(c.status, 60, 96);
    g.fillStyle = '#f26a1b'; g.fillRect(40, 118, 100, 30); g.fillStyle = '#4a4e52'; g.fillRect(146, 118, 100, 30); g.fillStyle = '#fff'; g.fillText('START', 66, 138); g.fillText('STOP', 178, 138);
    texCar.needsUpdate = true;
  }
  function pintarIhm(S) {
    const g = telaIhm.getContext('2d'), F = S.fleet, a = S.amr, cl = S.clp;
    g.fillStyle = '#10161b'; g.fillRect(0, 0, 400, 240); g.fillStyle = '#f26a1b'; g.fillRect(0, 0, 400, 34); g.fillStyle = '#fff'; g.font = '700 18px Arial'; g.fillText('LOGÍSTICA AMR · QC-01', 12, 23);
    if (!cl.conectado) { g.fillStyle = '#e0a040'; g.font = '700 20px Arial'; g.fillText('SEM COMUNICAÇÃO COM O CLP', 30, 130); texIhm.needsUpdate = true; return; }
    const lin = (y, k, v, cor = '#e9edf0') => { g.fillStyle = '#8fa0ab'; g.font = '600 15px Arial'; g.fillText(k, 14, y); g.fillStyle = cor; g.font = '700 17px Arial'; g.fillText(v, 170, y); };
    lin(66, 'AMR', F.robo.statusTxt, F.robo.status === 7 ? '#ff5a4a' : F.robo.status === 2 ? '#e0a040' : '#4be08a'); lin(94, 'Bateria', `${a.soc.toFixed(0)} %`, a.soc < 25 ? '#ff5a4a' : '#e9edf0'); lin(122, 'Job', F.atual || '—');
    const ch = [['Linha', cl.saidas.L1_Chamada_Linha], ['Injetora', cl.saidas.L2_Chamada_Injetora], ['Célula', cl.saidas.L3_Chamada_Celula]];
    g.fillStyle = '#8fa0ab'; g.font = '600 15px Arial'; g.fillText('Chamadas', 14, 162);
    ch.forEach(([n, v], i) => { g.fillStyle = v ? '#2a7bff' : '#25313a'; g.fillRect(14 + i * 128, 174, 118, 46); g.fillStyle = v ? '#fff' : '#6f8290'; g.font = '700 16px Arial'; g.fillText(n, 28 + i * 128, 203); });
    texIhm.needsUpdate = true;
  }

  function redimensionar() { const w = host.clientWidth || 800, h = host.clientHeight || 600; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; rotulos.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(redimensionar).observe(host); redimensionar();
  let ult = performance.now(), rodando = true;
  function laco(agora) { if (!rodando) return; const dt = Math.max(0, Math.min(0.1, (agora - ult) / 1000)); ult = agora; quadro(dt, agora); requestAnimationFrame(laco); }
  requestAnimationFrame(laco);

  return {
    atualizar, vista, camEspecial, camAtual: () => modoCam,
    // ---- gancho da realidade virtual (página do celular) e do espelho do óculos (tela do PC)
    pronto: () => !!E, canvas: renderer.domElement, opcao(nome, v) { opc[nome] = !!v; for (const r of rot) r.visible = opc.rotulos; },
    tres: { THREE, cena, renderer, mundo: cena, paraThree: (p) => new THREE.Vector3(p[0], p[2] || 0, p[1]), deThree: (v) => [v.x, v.z, v.y] },
    tcp: () => new THREE.Vector3(pose.x, 0.27, pose.y), amr: () => ({ x: pose.x, z: pose.y, th: pose.th }),
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    espelho(p) {
      if (p && !esp) { if (modoCam) camEspecial(null); espVolta = { pos: camera.position.clone(), alvo: controles.target.clone(), fov: camera.fov }; }
      if (!p) { if (esp && espVolta) { camera.position.copy(espVolta.pos); controles.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controles.enabled = !vr; return; }
      const novo = !esp; esp = { p: new THREE.Vector3().fromArray(p.p), q: new THREE.Quaternion().fromArray(p.q).normalize(), fov: Math.min(80, p.fov || 70) }; controles.enabled = false; if (novo) { camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    parar(v = true) { const era = rodando; rodando = !v; if (!rodando) return; if (!era) { ult = performance.now(); requestAnimationFrame(laco); } }, desenhar(n = 1, ms = 50) { for (let i = 0; i < n; i++) quadro(ms / 1000); },
    opcoes(o) { Object.assign(opc, o); for (const r of rot) r.visible = opc.rotulos; },
    modoColocar(forma) { colocar = forma || null; renderer.domElement.style.cursor = colocar ? 'crosshair' : ''; },
    // para testes e prints: para o laço e desenha um quadro sob demanda
    _teste: { eu, qualidade(v) { travaQ = true; opc.qualidade = !!v; }, parar() { rodando = false; }, quadro(dt = 0.05) { quadro(dt); }, camera, controles, vistaJa(nome) { const v = VISTAS[nome]; if (v) { camera.position.set(...v.p); controles.target.set(...v.t); anim = null; seguir = false; } }, renderer },
  };
}
