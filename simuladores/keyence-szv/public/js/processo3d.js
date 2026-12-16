// Célula de robô protegida pelo SZ-V32N, em 3D (three.js local, sem internet: geometria e texturas feitas no código).
// Mundo 2D do simulador (mm): x à direita, y para a frente do scanner. Aqui: x(3D) = x/1000, z(3D) = -y/1000.
// A célula (robô, cerca) fica atrás do scanner (z > 0); a área de aproximação do operador, na frente (z < 0).
// O que o laser "vê" está em src/mundo.js (paredes, coluna de comando, coluna de aço, palete, carrinho, corpo de prova):
// as posições e os tamanhos desses objetos aqui são os mesmos, para os pontos medidos caírem em cima deles.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
const SZV = window.SZV;

const H_PLANO = 0.142;                 // altura do plano de detecção sobre o piso (m)

// Medidas reais do SZ-V32N em metros (manual K60GB, 10-3 Dimensions, pág. 133)
const M = {
  largBase: 0.1292,      // largura do corpo
  largOrelhas: 0.143,    // largura com as orelhas de fixação
  frente: 0.057,         // da origem da zona de proteção até a frente da janela
  tras: 0.068,           // da origem até a face de fixação (traseira)
  placaFix: 0.0045,      // espessura da parte de fixação
  hPlano: 0.0569,        // altura do plano de detecção sobre a base do aparelho
  hJan0: 0.0274,         // início da janela
  hJan: 0.0575,          // altura da janela
  hDisplay: 0.182,       // topo do display unit
  hTampa: 0.198,         // topo da caixa do cabo de alimentação
  hRJ45: 0.2315,         // topo do conector RJ45 montado
  furoX: 0.0643, furoY: 0.0334, furoPasso: 0.0512,   // 4 furos Ø8,5 de fixação
  incl: 33 * Math.PI / 180,                          // inclinação da face do display
};

// ---------------------------------------------------------------------------------------------- texturas procedurais
function semente(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function tela2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ruido(n, rnd, alfa = 70) {            // ladrilho de granulado (claro/escuro com alfa aleatório)
  const [c, g] = tela2d(n, n), d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = rnd() < 0.5 ? 25 : 245; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = rnd() * alfa; }
  g.putImageData(d, 0, 0); return c;
}
function granular(g, w, h, grao, escala = 1, alfa = 1) { g.save(); g.globalAlpha = alfa; g.scale(escala, escala); g.fillStyle = g.createPattern(grao, 'repeat'); g.fillRect(0, 0, w / escala, h / escala); g.restore(); }
function manchas(g, w, h, rnd, n, rMin, rMax, alfa) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin), gr = g.createRadialGradient(x, y, 0, x, y, r), esc = rnd() < 0.55;
    gr.addColorStop(0, esc ? `rgba(60,64,62,${alfa})` : `rgba(240,242,240,${alfa})`); gr.addColorStop(1, esc ? 'rgba(60,64,62,0)' : 'rgba(240,242,240,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
function texPiso(rnd, grao, LX, LZ) {          // piso industrial (concreto com pintura epóxi cinza), juntas serradas e marcas de uso
  const N = 2048, [c, g] = tela2d(N, N);
  g.fillStyle = '#a7aca9'; g.fillRect(0, 0, N, N);
  manchas(g, N, N, rnd, 220, 60, 300, 0.07);
  granular(g, N, N, grao, 1, 0.42); granular(g, N, N, grao, 3.7, 0.22);
  const px = N / LX, pz = N / LZ;
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {               // marcas de roda e de arraste
    const x = rnd() * N, y = rnd() * N, L = 80 + rnd() * 420, a = rnd() * Math.PI;
    g.strokeStyle = `rgba(40,42,44,${0.03 + rnd() * 0.05})`; g.lineWidth = 6 + rnd() * 16;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + (rnd() - 0.5) * 60, y + Math.sin(a) * L * 0.5 + (rnd() - 0.5) * 60, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
  for (let x = 1.3; x < LX; x += 3.1) { g.fillStyle = 'rgba(52,55,56,.6)'; g.fillRect(x * px - 1, 0, 2, N); g.fillStyle = 'rgba(235,238,236,.22)'; g.fillRect(x * px + 1, 0, 1, N); }
  for (let z = 2.2; z < LZ; z += 2.9) { g.fillStyle = 'rgba(52,55,56,.6)'; g.fillRect(0, z * pz - 1, N, 2); g.fillStyle = 'rgba(235,238,236,.22)'; g.fillRect(0, z * pz + 1, N, 1); }
  return c;
}
function texParede(rnd, grao) {                // bloco de concreto pintado: barrado cinza até 1,2 m e branco-gelo acima (4 m x 4,6 m por ladrilho)
  const N = 512, [c, g] = tela2d(N, N), yB = N * (1 - 1.2 / 4.6);
  g.fillStyle = '#e3e5e0'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#a2abad'; g.fillRect(0, yB, N, N - yB); g.fillStyle = '#868f92'; g.fillRect(0, yB, N, 3);
  const bh = N * 0.19 / 4.6, bw = N * 0.39 / 4;
  for (let j = 0, y = N; y > 0; y -= bh, j++) {
    g.fillStyle = 'rgba(70,74,74,.10)'; g.fillRect(0, y, N, 1);
    for (let x = (j % 2) * bw / 2; x < N; x += bw) g.fillRect(x, y - bh, 1, bh);
  }
  manchas(g, N, N, rnd, 40, 30, 140, 0.045); granular(g, N, N, grao, 1, 0.22);
  const gr = g.createLinearGradient(0, N - 40, 0, N); gr.addColorStop(0, 'rgba(60,60,58,0)'); gr.addColorStop(1, 'rgba(60,60,58,.25)'); g.fillStyle = gr; g.fillRect(0, N - 40, N, 40);
  return c;
}
function texTela() {                           // tela soldada do painel de proteção: fios verticais a cada 25 mm e horizontal a cada 100 mm
  const N = 128, [c, g] = tela2d(N, N);
  g.clearRect(0, 0, N, N);
  for (const x of [16, 48, 80, 112]) { g.fillStyle = '#25282b'; g.fillRect(x - 2.5, 0, 5, N); g.fillStyle = '#5a6066'; g.fillRect(x - 2.5, 0, 1.2, N); }
  g.fillStyle = '#25282b'; g.fillRect(0, 61, N, 6); g.fillStyle = '#5a6066'; g.fillRect(0, 61, N, 1.4);
  return c;
}
function texZebra(grao) {                      // faixa zebrada amarelo/preto (0,4 m por ladrilho)
  const [c, g] = tela2d(256, 64);
  g.fillStyle = '#e8b70d'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b1c1e';
  for (let k = -1; k < 5; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 32, 0); g.lineTo(k * 64 + 32 + 64, 64); g.lineTo(k * 64 + 64, 64); g.closePath(); g.fill(); }
  granular(g, 256, 64, grao, 1, 0.5); return c;
}
function texTinta(cor, grao) { const [c, g] = tela2d(128, 128); g.fillStyle = cor; g.fillRect(0, 0, 128, 128); granular(g, 128, 128, grao, 1, 0.6); return c; }
function texMadeira(rnd) {
  const [c, g] = tela2d(256, 64); g.fillStyle = '#b89263'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${90 + rnd() * 40},${60 + rnd() * 30},${30 + rnd() * 20},${0.08 + rnd() * 0.16})`; g.lineWidth = 0.6 + rnd() * 1.4; const y = rnd() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (rnd() - 0.5) * 6, 170, y + (rnd() - 0.5) * 6, 256, y + (rnd() - 0.5) * 4); g.stroke(); }
  return c;
}
function texPapelao(rnd, grao) {               // caixa de papelão: kraft com fita e etiqueta
  const [c, g] = tela2d(256, 256); g.fillStyle = '#b98f58'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(90,60,25,${0.03 + rnd() * 0.04})`; g.fillRect(0, y, 256, 1); }
  granular(g, 256, 256, grao, 1, 0.5);
  g.fillStyle = 'rgba(214,190,140,.75)'; g.fillRect(0, 116, 256, 24);
  g.fillStyle = '#f4f2ec'; g.fillRect(150, 160, 84, 56); g.fillStyle = '#222'; g.font = 'bold 13px Arial'; g.fillText('CX 24 UN', 156, 178); g.font = '10px Arial'; g.fillText('LOTE 2611-A', 156, 194);
  for (let i = 0; i < 18; i++) g.fillRect(156 + i * 4, 200, i % 3 ? 2 : 1, 10);
  g.strokeStyle = '#3a2a14'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 210); g.lineTo(30, 170); g.moveTo(22, 180); g.lineTo(30, 168); g.lineTo(38, 180); g.moveTo(54, 210); g.lineTo(54, 170); g.moveTo(46, 180); g.lineTo(54, 168); g.lineTo(62, 180); g.stroke();
  return c;
}
function texEsteira(grao) {                    // correia de PVC verde-escura com emenda (para o movimento aparecer)
  const [c, g] = tela2d(256, 64); g.fillStyle = '#20302a'; g.fillRect(0, 0, 256, 64); granular(g, 256, 64, grao, 1, 0.45);
  g.fillStyle = 'rgba(160,190,175,.16)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 2, 64);
  g.fillStyle = 'rgba(210,225,215,.3)'; g.save(); g.translate(128, 0); g.transform(1, 0, 0.35, 1, 0, 0); g.fillRect(-30, 0, 5, 64); g.restore();
  return c;
}
function texAmbiente() {                       // "céu" do galpão para os reflexos (equirretangular): forro claro com luminárias, paredes e piso
  const [c, g] = tela2d(512, 256), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#f1f3f4'); gr.addColorStop(0.4, '#dfe2df'); gr.addColorStop(0.5, '#c2c6c2'); gr.addColorStop(0.58, '#9da09b'); gr.addColorStop(1, '#878a85');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ffffff';
  for (let k = 0; k < 8; k++) { g.fillRect(k * 64 + 14, 26, 36, 9); g.fillRect(k * 64 + 22, 58, 28, 6); }
  return c;
}
function texBrilho() { const [c, g] = tela2d(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; }
function texPonto() { const [c, g] = tela2d(32, 32); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 15.5, 0, 7); g.fill(); return c; }
function texContato() { const [c, g] = tela2d(64, 64), gr = g.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; }

// vr (opcional): quem chama é a página do celular (public/js/vr.js), para a realidade virtual. É a MESMA cena da tela do PC; só muda quem desenha:
//   vr = { id, leve, pixelRatio, quadro(dt, t) }   id = identificação do óculos · leve = celular fraco (sem antisserrilhado e sem sombra)
//   quadro() é chamada a cada quadro NO LUGAR do desenho normal (o vr.js desenha um olho de cada vez).
export function criarProcesso3D(host, { aoComando, aoClicarDisplay, displayCanvas, aoTecla }, vr = null) {
  const rnd = semente(20261129), grao = ruido(256, rnd);
  const renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: false, powerPreference: 'high-performance' });   // ninguém lê a imagem da tela principal (as fotos usam a câmera do SZ-V)
  renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 1.5));   // telas de alta densidade: 1,5x basta e alivia a placa de vídeo (no celular, quem escolhe é o vr.js)
  renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;   // sombras: PCF com desfoque (radius) e recalculadas 15x/s no quadro
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  host.appendChild(renderer.domElement);
  const rotulos = new CSS2DRenderer(); rotulos.domElement.className = 'p3d-labels'; host.appendChild(rotulos.domElement); if (vr) rotulos.domElement.style.display = 'none';   // HTML não aparece nos dois olhos: no óculos as etiquetas são do vr.js
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (c, { rep = null, srgb = true } = {}) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };

  const cena = new THREE.Scene(); cena.background = new THREE.Color(0xe7e9e5); cena.fog = new THREE.Fog(0xe7e9e5, 28, 64);
  { const a = new THREE.CanvasTexture(texAmbiente()); a.mapping = THREE.EquirectangularReflectionMapping; a.colorSpace = THREE.SRGBColorSpace; cena.environment = a; }
  const camera = new THREE.PerspectiveCamera(42, 1, 0.04, 120); camera.position.set(1.5, 3.7, -6.75);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true; controles.maxPolarAngle = Math.PI * 0.49; controles.minDistance = 0.22; controles.maxDistance = 20; controles.target.set(-0.4, 0.75, 0.4); controles.enabled = !vr;   // no óculos quem manda na câmera é a cabeça

  // luz de galpão: claridade geral difusa + luminárias altas (uma direcional com sombra suave)
  cena.add(new THREE.HemisphereLight(0xffffff, 0x9a9d96, 0.5));
  const sol = new THREE.DirectionalLight(0xfff7ea, 2.1); sol.position.set(-3.4, 10, -5.8); sol.target.position.set(0, 0, -1.2); cena.add(sol.target);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.006; sol.shadow.radius = 2.4;
  Object.assign(sol.shadow.camera, { left: -8.4, right: 8.4, top: 8.4, bottom: -8.4, near: 1, far: 26 }); cena.add(sol);

  // ------------------------------------------------------------------ materiais (cores e acabamentos do mundo real)
  const mat = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.6 }, o));
  const MT = {
    szAm: mat(0xf2b600, { roughness: 0.46, metalness: 0.05, side: THREE.DoubleSide }),      // carcaça fundida (magnésio) pintada de amarelo
    preto: mat(0x17191b, { roughness: 0.5 }), pretoBr: mat(0x0b0c0e, { roughness: 0.16, metalness: 0.2, envMapIntensity: 1.0 }),
    borracha: mat(0x1a1a1b, { roughness: 0.92, metalness: 0 }), cabo: mat(0x131415, { roughness: 0.7 }), caboEth: mat(0x0e8a76, { roughness: 0.6 }),
    galv: mat(0xa3aaae, { roughness: 0.42, metalness: 0.85 }), aco: mat(0x8a9297, { roughness: 0.36, metalness: 0.9 }), acoEsc: mat(0x3b4045, { roughness: 0.5, metalness: 0.6 }),
    inox: mat(0xc6cbce, { roughness: 0.26, metalness: 0.92, envMapIntensity: 0.9 }), alum: mat(0xb7bdc1, { roughness: 0.42, metalness: 0.8 }),
    ral7035: mat(0xcdd1ce, { roughness: 0.5, metalness: 0.15 }), ral7016: mat(0x383e42, { roughness: 0.55, metalness: 0.2 }), ral9005: mat(0x1d1f21, { roughness: 0.55, metalness: 0.3 }),
    posteAm: mat(0xf0b000, { roughness: 0.5, metalness: 0.15 }), chapa: mat(0x565c61, { roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide }),
    concreto: mat(0xb7b9b3, { roughness: 0.95, metalness: 0 }), roboBr: mat(0xd6d9d5, { roughness: 0.4, metalness: 0.1 }), roboEsc: mat(0x2c3135, { roughness: 0.5, metalness: 0.35 }),
    azulMotor: mat(0x1f5fb4, { roughness: 0.45, metalness: 0.2 }), azulPeca: mat(0x2b62b5, { roughness: 0.42, metalness: 0.35 }), azulPU: mat(0x1a6fd6, { roughness: 0.4 }),
    vermelho: mat(0xc41c1c, { roughness: 0.4 }), tampoMesa: mat(0x9aa2a7, { roughness: 0.34, metalness: 0.75 }), cromo: mat(0xd5d9dc, { roughness: 0.18, metalness: 1, envMapIntensity: 1.0 }),
    amarEsc: mat(0xe2aa00, { roughness: 0.5 }), cinzaPlast: mat(0x9aa1a6, { roughness: 0.6 }), bege: mat(0xbdb8aa, { roughness: 0.6 }), laranja: mat(0xd9731a, { roughness: 0.55, metalness: 0.2 }),
    kltAzul: mat(0x2a5ea8, { roughness: 0.6 }),
  };

  // ------------------------------------------------------------------ ferramentas de geometria
  const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const caixa = (w, h, d, m, x, y, z, pai = cena) => { const o = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); pai.add(o); return o; };
  const cil = (r, h, m, x, y, z, pai = cena, { seg = 20, eixo = 'y', r2 = r, aberto = false } = {}) => {
    const o = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg, 1, aberto), m)); o.position.set(x, y, z);
    if (eixo === 'x') o.rotation.z = -Math.PI / 2; else if (eixo === 'z') o.rotation.x = Math.PI / 2; pai.add(o); return o;
  };
  const esfera = (r, m, x, y, z, pai = cena, seg = 12) => { const o = sombra(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), m)); o.position.set(x, y, z); pai.add(o); return o; };
  const V = (p) => new THREE.Vector3(p[0], p[1], p[2]), EIXO_Y = new THREE.Vector3(0, 1, 0);
  const tubo = (pts, r, m, pai = cena, seg = 28, rad = 7) => { const o = sombra(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), seg, r, rad), m)); pai.add(o); return o; };
  // tubo rígido em trechos retos com curvas (eletroduto, perfil redondo): cilindros + joelhos; abraçadeiras opcionais
  const eletroduto = (pts, r, m, pai = cena, { joelho = 1.25, abrac = 0 } = {}) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V(pts[i]), b = V(pts[i + 1]), d = b.clone().sub(a), L = d.length(); if (L < 1e-5) continue;
      const c = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), m)); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(EIXO_Y, d.clone().normalize()); pai.add(c);
      if (i > 0 && joelho) esfera(r * joelho, m, a.x, a.y, a.z, pai, 10);
      if (abrac && Math.abs(d.y) < 1e-4 && L > 0.5) for (let s = 0.3; s < L - 0.15; s += abrac) { const p = a.clone().addScaledVector(d, s / L), g = caixa(r * 4.6, 0.003, 0.02, MT.galv, p.x, 0.0015, p.z, pai); g.rotation.y = Math.atan2(d.x, d.z); const u = caixa(r * 2.4, r * 2.1, 0.02, MT.galv, p.x, r * 1.05, p.z, pai); u.rotation.y = g.rotation.y; }
    }
  };
  const extr = (pts, esp, m, pai = cena, chanfro = 0) => {            // perfil 2D (x, y) extrudado em z, centrado
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: esp, bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 2 });
    g.translate(0, 0, -esp / 2); const o = sombra(new THREE.Mesh(g, m)); pai.add(o); return o;
  };
  const caixaArred = (w, h, d, r, m, x, y, z, pai = cena, b = 0.003) => {     // caixa com cantos verticais arredondados e arestas chanfradas
    b = Math.min(b, h / 4, w / 5, d / 5); const W = w / 2 - b * 0.8, D = d / 2 - b * 0.8, s = new THREE.Shape(); r = Math.max(1e-4, Math.min(r - b * 0.8, W - 1e-4, D - 1e-4));
    s.moveTo(-W + r, -D); s.lineTo(W - r, -D); s.quadraticCurveTo(W, -D, W, -D + r); s.lineTo(W, D - r); s.quadraticCurveTo(W, D, W - r, D);
    s.lineTo(-W + r, D); s.quadraticCurveTo(-W, D, -W, D - r); s.lineTo(-W, -D + r); s.quadraticCurveTo(-W, -D, -W + r, -D);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); g.translate(0, -h / 2 + b, 0);
    const o = sombra(new THREE.Mesh(g, m)); o.position.set(x, y, z); pai.add(o); return o;
  };
  const chumbador = (x, z, pai, y = 0.012) => { cil(0.009, 0.012, MT.aco, x, y + 0.006, z, pai, { seg: 6 }); cil(0.005, 0.022, MT.aco, x, y + 0.011, z, pai, { seg: 8 }); };
  const sapata = (w, d, x, z, pai, m = MT.acoEsc) => { caixa(w, 0.012, d, m, x, 0.006, z, pai); for (const sx of [-1, 1]) for (const sz of [-1, 1]) chumbador(x + sx * (w / 2 - 0.022), z + sz * (d / 2 - 0.022), pai); };

  // Junta as malhas estáticas de um grupo em uma malha por material (poucas chamadas de desenho; a cena também é
  // renderizada várias vezes por segundo pelas câmeras do SZ-V). Grupos/malhas com userData.solto ficam de fora.
  function fundir(raiz) {
    raiz.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), lotes = new Map(), fora = [], mx = new THREE.Matrix4();
    (function visita(o) {
      if (o !== raiz && o.userData.solto) return;
      if (o.isMesh && o.children.length === 0 && o.visible && o.geometry.attributes.uv && o.geometry.attributes.normal) {
        const k = o.material.uuid + (o.castShadow ? 'c' : '-') + (o.receiveShadow ? 'r' : '-') + o.renderOrder + JSON.stringify(o.userData);
        let l = lotes.get(k); if (!l) lotes.set(k, l = { ref: o, gs: [] });
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(mx.multiplyMatrices(inv, o.matrixWorld)); l.gs.push(g); fora.push(o);
      }
      o.children.slice().forEach(visita);
    })(raiz);
    for (const o of fora) { o.parent.remove(o); o.geometry.dispose(); }
    for (const { ref, gs } of lotes.values()) {
      let n = 0; for (const g of gs) n += g.attributes.position.count;
      const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), U = new Float32Array(n * 2); let k = 0;
      for (const g of gs) { P.set(g.attributes.position.array, k * 3); Nn.set(g.attributes.normal.array, k * 3); U.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      const m = new THREE.Mesh(G, ref.material); m.castShadow = ref.castShadow; m.receiveShadow = ref.receiveShadow; m.renderOrder = ref.renderOrder; Object.assign(m.userData, ref.userData); raiz.add(m);
    }
    return raiz;
  }

  // Atlas de plaquetas, placas de sinalização e etiquetas (uma textura, um material, uma chamada de desenho)
  const AT = 2048, [atlasC, atlasG] = tela2d(AT, AT); let atX = 0, atY = 0, atLin = 0;
  atlasG.fillStyle = '#808080'; atlasG.fillRect(0, 0, AT, AT);
  const arte = (pw, ph, desenha) => {
    if (atX + pw > AT) { atX = 0; atY += atLin + 6; atLin = 0; }
    const r = { x: atX, y: atY, w: pw, h: ph }; atlasG.save(); atlasG.translate(atX, atY); atlasG.beginPath(); atlasG.rect(0, 0, pw, ph); atlasG.clip(); desenha(atlasG, pw, ph); atlasG.restore();
    atX += pw + 6; atLin = Math.max(atLin, ph); return r;
  };
  const atlasTex = tex(atlasC), atlasMat = new THREE.MeshStandardMaterial({ map: atlasTex, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.4 });
  const placa = (r, w, h, x, y, z, pai = cena, { ry = 0, rx = 0, m = atlasMat, sombras = false } = {}) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + uv.getX(i) * r.w) / AT, 1 - (r.y + (1 - uv.getY(i)) * r.h) / AT);
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = true; o.castShadow = sombras; pai.add(o); return o;
  };
  const placaRedonda = (r, raio, x, y, z, pai, ry = 0) => { const g = new THREE.CircleGeometry(raio, 36), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + uv.getX(i) * r.w) / AT, 1 - (r.y + (1 - uv.getY(i)) * r.h) / AT); const o = new THREE.Mesh(g, atlasMat); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; pai.add(o); return o; };
  const T = (g, s, x, y, px, cor = '#fff', { peso = 'bold', al = 'center', fonte = 'Arial, Helvetica, sans-serif' } = {}) => { g.font = `${peso} ${px}px ${fonte}`; g.fillStyle = cor; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const gravada = (linhas, pw = 256, ph = 64) => arte(pw, ph, (g, w, h) => {      // plaqueta gravada: fundo preto, letras brancas, 2 furos
    g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d7377'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    const n = linhas.length; linhas.forEach((l, i) => { const peso = i === 0 ? 'bold' : 'normal'; let px = i === 0 ? h * (n > 1 ? 0.36 : 0.5) : h * 0.27; g.font = `${peso} ${px}px Arial, Helvetica, sans-serif`; const lw = g.measureText(l).width; if (lw > w - 20) px *= (w - 20) / lw; T(g, l, w / 2, h * (i + 0.5) / n + (n > 1 ? (i ? -2 : 2) : 1), px, '#f4f4f2', { peso }); });
  });
  const pintado = (s, w, h, x, z, pai) => {       // letras pintadas no piso: cor sólida + máscara de transparência (sem franja escura ao longe)
    const [c, g] = tela2d(1024, 128); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); let px = 104; g.font = `900 ${px}px Arial, Helvetica, sans-serif`; const lw = g.measureText(s).width; if (lw > 990) px *= 990 / lw; T(g, s, 512, 68, px, '#fff', { peso: '900' }); granular(g, 1024, 128, grao, 1, 0.5);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0xe3b20c, alphaMap: tex(c, { srgb: false }), transparent: true, depthWrite: false, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.3 }));
    o.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ'); o.position.set(x, 0.002, z); o.receiveShadow = true; o.userData.solto = true; pai.add(o);
  };
  const A = {
    idColuna: gravada(['CÉLULA 01 - ROBÔ', 'Coluna de comando  CC-01'], 440, 110),
    partida: gravada(['PARTIDA'], 180, 60), parada: gravada(['PARADA'], 180, 60), reset: gravada(['RESET'], 180, 60), potencia: gravada(['POTÊNCIA', 'K1 / K2'], 180, 72),
    reles: gravada(['RELÉ DE SEGURANÇA E CONTATORES'], 420, 44),
    qf1: gravada(['QF1'], 72, 30), ks1: gravada(['KS1'], 72, 30), k1: gravada(['K1'], 72, 30), k2: gravada(['K2'], 72, 30),
    emerg: arte(256, 256, (g, w) => { g.fillStyle = '#f2c300'; g.fillRect(0, 0, w, w); g.fillStyle = '#17181a'; g.font = 'bold 27px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s1 = 'PARADA DE', s2 = 'EMERGÊNCIA'; [...s1].forEach((ch, i) => { const a = -Math.PI / 2 + (i - (s1.length - 1) / 2) * 0.2; g.save(); g.translate(w / 2 + Math.cos(a) * 98, w / 2 + Math.sin(a) * 98); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
      [...s2].forEach((ch, i) => { const a = Math.PI / 2 - (i - (s2.length - 1) / 2) * 0.2; g.save(); g.translate(w / 2 + Math.cos(a) * 98, w / 2 + Math.sin(a) * 98); g.rotate(a - Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); }); }),
    veneziana: arte(128, 128, (g, w, h) => { g.fillStyle = '#c4c8c5'; g.fillRect(0, 0, w, h); for (let y = 12; y < h - 8; y += 12) { g.fillStyle = '#5c6266'; g.fillRect(10, y, w - 20, 5); g.fillStyle = '#e6e9e6'; g.fillRect(10, y + 5, w - 20, 2); } g.strokeStyle = '#8d9396'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); }),
    perigo: arte(300, 400, (g, w, h) => { g.fillStyle = '#f6f6f3'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1b1d'; g.fillRect(8, 8, w - 16, 96); g.fillStyle = '#d3211d'; g.beginPath(); g.ellipse(w / 2, 56, 124, 36, 0, 0, 7); g.fill(); T(g, 'PERIGO', w / 2, 58, 50);
      g.fillStyle = '#f2c300'; g.beginPath(); g.moveTo(w / 2, 122); g.lineTo(w / 2 + 62, 228); g.lineTo(w / 2 - 62, 228); g.closePath(); g.fill(); g.strokeStyle = '#1a1b1d'; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke();
      g.strokeStyle = '#1a1b1d'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 - 24, 214); g.lineTo(w / 2 - 12, 186); g.lineTo(w / 2 + 12, 176); g.lineTo(w / 2 + 22, 196); g.stroke(); g.fillStyle = '#1a1b1d'; g.fillRect(w / 2 - 34, 212, 30, 8);
      T(g, 'ROBÔ EM', w / 2, 264, 34, '#1a1b1d'); T(g, 'MOVIMENTO', w / 2, 302, 34, '#1a1b1d'); T(g, 'Entre só com a célula', w / 2, 344, 20, '#1a1b1d', { peso: 'normal' }); T(g, 'parada e bloqueada', w / 2, 370, 20, '#1a1b1d', { peso: 'normal' }); g.strokeStyle = '#1a1b1d'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }),
    atencao: arte(300, 400, (g, w, h) => { g.fillStyle = '#f6f6f3'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c300'; g.fillRect(8, 8, w - 16, 96); T(g, 'ATENÇÃO', w / 2, 58, 52, '#1a1b1d');
      g.fillStyle = '#f2b600'; g.fillRect(w / 2 - 46, 128, 92, 30); g.fillStyle = '#17191b'; g.fillRect(w / 2 - 38, 158, 76, 40); g.fillStyle = '#f2b600'; g.fillRect(w / 2 - 46, 198, 92, 14);
      g.fillStyle = 'rgba(224,32,26,.5)'; g.beginPath(); g.moveTo(w / 2, 180); g.lineTo(w / 2 + 120, 236); g.lineTo(w / 2 - 120, 236); g.closePath(); g.fill();
      T(g, 'ÁREA PROTEGIDA', w / 2, 266, 29, '#1a1b1d'); T(g, 'POR SCANNER LASER', w / 2, 300, 25, '#1a1b1d'); T(g, 'Ao entrar na zona,', w / 2, 344, 20, '#1a1b1d', { peso: 'normal' }); T(g, 'o robô para', w / 2, 370, 20, '#1a1b1d', { peso: 'normal' }); g.strokeStyle = '#1a1b1d'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }),
    extintor: arte(200, 260, (g, w, h) => { g.fillStyle = '#c81e1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; g.fillRect(72, 84, 56, 96); g.beginPath(); g.arc(100, 84, 28, 0, 7); g.fill(); g.fillRect(90, 48, 20, 26); g.fillRect(84, 42, 50, 9); g.lineWidth = 7; g.beginPath(); g.moveTo(132, 48); g.quadraticCurveTo(160, 70, 146, 118); g.stroke(); T(g, 'EXTINTOR', w / 2, 220, 30); }),
    qd: arte(256, 128, (g, w, h) => { g.fillStyle = '#f2c300'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1b1d'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#1a1b1d'; g.beginPath(); g.moveTo(52, 18); g.lineTo(92, 96); g.lineTo(12, 96); g.closePath(); g.fill(); g.fillStyle = '#f2c300'; g.beginPath(); g.moveTo(56, 40); g.lineTo(44, 64); g.lineTo(54, 64); g.lineTo(46, 88); g.lineTo(64, 58); g.lineTo(54, 58); g.closePath(); g.fill(); T(g, 'QD-01', 170, 46, 40, '#1a1b1d'); T(g, '380 V  3F+N+T', 170, 88, 22, '#1a1b1d'); }),
    etqSZV: arte(320, 200, (g, w, h) => { g.fillStyle = '#eceeed'; g.fillRect(0, 0, w, h); g.strokeStyle = '#333'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); T(g, 'SCANNER LASER', 16, 34, 26, '#111', { al: 'left', peso: '700' }); T(g, 'SZ-V32N', 16, 80, 34, '#111', { al: 'left' }); T(g, 'Safety Laser Scanner', 16, 116, 21, '#111', { al: 'left', peso: 'normal' }); T(g, '24 V DC  ⎓  Class 2', 16, 144, 20, '#111', { al: 'left', peso: 'normal' }); T(g, 'S/N 2K611047', 16, 172, 20, '#111', { al: 'left', peso: 'normal' }); g.fillStyle = '#111'; for (let i = 0; i < 16; i++) g.fillRect(228 + i * 5, 130, i % 3 ? 3 : 1.5, 50); }),
    etqLaser: arte(320, 120, (g, w, h) => { g.fillStyle = '#f2c300'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); T(g, 'CLASS 1 LASER PRODUCT', w / 2, 36, 23, '#111'); T(g, 'PRODUTO LASER CLASSE 1', w / 2, 68, 21, '#111'); T(g, 'IEC 60825-1', w / 2, 96, 18, '#111', { peso: 'normal' }); }),
    aletas: arte(128, 40, (g, w, h) => { g.fillStyle = '#f2b600'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2c00'; for (let i = 0; i < 8; i++) g.fillRect(8 + i * 14.5, 6, 8, h - 12); }),
    logoSZV: arte(160, 48, (g, w, h) => { g.fillStyle = '#f2b600'; g.fillRect(0, 0, w, h); T(g, 'SZ-V', w / 2, h / 2 + 2, 38, '#2a2000', { peso: 'italic 900' }); }),
    usb: arte(96, 136, (g, w, h) => { g.fillStyle = '#2a2d30'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5d6368'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.strokeStyle = '#d7dadc'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 54); g.lineTo(76, 54); g.moveTo(40, 54); g.lineTo(52, 40); g.lineTo(62, 40); g.moveTo(48, 54); g.lineTo(58, 68); g.lineTo(68, 68); g.stroke(); g.fillStyle = '#d7dadc'; g.beginPath(); g.arc(20, 54, 6, 0, 7); g.fill(); g.fillRect(62, 34, 10, 10); g.beginPath(); g.arc(70, 68, 5, 0, 7); g.fill(); g.fillStyle = '#16181a'; g.fillRect(22, 92, 52, 22); }),
    idRobo: arte(256, 80, (g, w, h) => { g.fillStyle = '#e7e9e6'; g.fillRect(0, 0, w, h); T(g, 'R-01', 16, h / 2 + 2, 50, '#c41c1c', { al: 'left', peso: 'italic 900' }); T(g, '20 kg · 1,65 m', 150, h / 2 + 4, 20, '#2c3135', { al: 'left', peso: 'normal' }); }),
    idControlador: gravada(['CONTROLADOR DO ROBÔ', 'R-01'], 400, 100),
    geral: arte(160, 160, (g, w) => { g.fillStyle = '#f2c300'; g.fillRect(0, 0, w, w); T(g, '0', 36, 30, 30, '#111'); T(g, 'I', 128, 30, 30, '#111'); T(g, 'GERAL', w / 2, 140, 24, '#111'); }),
    pendant: arte(256, 176, (g, w, h) => { g.fillStyle = '#0d2a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c5fa8'; g.fillRect(0, 0, w, 26); T(g, 'R-01  AUT  100 %', 8, 14, 15, '#fff', { al: 'left' }); T(g, 'PEGA_POE.prg', 8, 44, 15, '#bfe0ff', { al: 'left', peso: 'normal' });
      ['1  MOVJ  P_HOME', '2  MOVL  P_PEGA', '3  GARRA  FECHA', '4  MOVJ  P_SOLTA', '5  GARRA  ABRE'].forEach((l, i) => { if (i === 1) { g.fillStyle = '#2f7fd6'; g.fillRect(4, 56 + i * 20, w - 8, 20); } T(g, l, 10, 67 + i * 20, 14, '#fff', { al: 'left', peso: 'normal', fonte: 'Consolas, monospace' }); }); g.fillStyle = '#16c216'; g.fillRect(w - 60, 4, 52, 18); T(g, 'OK', w - 34, 14, 13, '#06250a'); }),
    klt: arte(256, 80, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#333'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); T(g, 'PEÇAS PRONTAS', w / 2, 30, 26, '#111'); T(g, 'Célula 01 → Expedição', w / 2, 58, 18, '#111', { peso: 'normal' }); }),
    porta: gravada(['PORTA DE MANUTENÇÃO', 'Chave de intertravamento SQ1'], 420, 100),
    colunaAco: arte(256, 64, (g, w, h) => { g.fillStyle = '#f2c300'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1c1e'; for (let k = -1; k < 5; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 32, 0); g.lineTo(k * 64 + 96, 64); g.lineTo(k * 64 + 64, 64); g.closePath(); g.fill(); } }),
  };

  // ================================================================================================ galpão
  const fixo = new THREE.Group(); cena.add(fixo);
  const HP = 4.6, X0 = 6.0, ZF = -7.0, ZT = 4.2, LX = 2 * X0, LZ = ZT - ZF;          // paredes: x = ±6 m, z = -7 m (frente) e +4,2 m (fundo)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(LX + 0.4, LZ + 0.4), mat(0xffffff, { map: tex(texPiso(rnd, grao, LX + 0.4, LZ + 0.4)), roughness: 0.6, metalness: 0, envMapIntensity: 0.42 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, (ZF + ZT) / 2); piso.receiveShadow = true; cena.add(piso);
  const paredeM = mat(0xffffff, { map: tex(texParede(rnd, grao), { rep: [1, 1] }), roughness: 0.92, metalness: 0, envMapIntensity: 0.25 });
  const parede = (L, x, z, ry) => { const g = new THREE.PlaneGeometry(L, HP), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 4); const o = new THREE.Mesh(g, paredeM); o.position.set(x, HP / 2, z); o.rotation.y = ry; o.receiveShadow = true; fixo.add(o); };
  parede(LX, 0, ZF, 0); parede(LZ, -X0, (ZF + ZT) / 2, Math.PI / 2); parede(LZ, X0, (ZF + ZT) / 2, -Math.PI / 2); parede(LX, 0, ZT, Math.PI);     // só a face de dentro (vistas de fora não ficam tapadas)
  for (const x of [-4, 0, 4]) { caixa(0.32, HP, 0.04, MT.concreto, x, HP / 2, ZF + 0.02, fixo); caixa(0.32, HP, 0.04, MT.concreto, x, HP / 2, ZT - 0.02, fixo); }      // pilares (quase faceados: o laser vê a parede plana)
  for (const z of [-4.2, -0.4, 2.6]) for (const s of [-1, 1]) caixa(0.04, HP, 0.32, MT.concreto, s * (X0 - 0.02), HP / 2, z, fixo);
  // eletrocalha perfurada na parede da frente, com descida ao quadro de distribuição QD-01
  caixa(LX - 0.2, 0.006, 0.15, MT.galv, 0, 3.2, ZF + 0.115, fixo); caixa(LX - 0.2, 0.05, 0.004, MT.galv, 0, 3.225, ZF + 0.19, fixo); caixa(LX - 0.2, 0.05, 0.004, MT.galv, 0, 3.225, ZF + 0.04, fixo);
  for (let x = -5.4; x <= 5.4; x += 1.2) { caixa(0.03, 0.03, 0.19, MT.galv, x, 3.18, ZF + 0.1, fixo); const d = caixa(0.025, 0.2, 0.004, MT.galv, x, 3.1, ZF + 0.1, fixo); d.rotation.x = -0.75; }
  for (const [x, cm] of [[-2.2, MT.cabo], [-2.0, MT.cabo], [1.1, MT.cabo], [1.3, mat(0x2a55a0)], [3.0, MT.cabo]]) caixa(1.9, 0.02, 0.022, cm, x, 3.215, ZF + 0.08 + rnd() * 0.07, fixo);
  { const qd = new THREE.Group(); qd.position.set(2.3, 0, ZF); fixo.add(qd);
    caixa(0.6, 0.8, 0.2, MT.ral7035, 0, 1.6, 0.1, qd); caixa(0.56, 0.76, 0.012, mat(0xd6dad7, { roughness: 0.45, metalness: 0.15 }), 0, 1.6, 0.205, qd);
    cil(0.014, 0.02, MT.preto, 0.23, 1.6, 0.215, qd, { eixo: 'z' }); placa(A.qd, 0.2, 0.1, 0, 1.82, 0.213, qd);
    eletroduto([[-0.12, 2.0, 0.07], [-0.12, 3.2, 0.07]], 0.016, MT.galv, qd); eletroduto([[0.12, 2.0, 0.07], [0.12, 3.2, 0.07]], 0.016, MT.galv, qd); }
  // extintor no pilar da direita (suporte acima do plano de detecção) com demarcação no piso
  { const ex = new THREE.Group(); ex.position.set(4, 0, ZF + 0.04); fixo.add(ex);
    cil(0.075, 0.42, MT.vermelho, 0, 0.86, 0.1, ex, { seg: 20 }); esfera(0.075, MT.vermelho, 0, 1.07, 0.1, ex, 16); cil(0.02, 0.07, MT.aco, 0, 1.16, 0.1, ex); caixa(0.03, 0.02, 0.11, MT.preto, 0, 1.2, 0.13, ex);
    tubo([[0, 1.15, 0.12], [0.07, 1.1, 0.14], [0.1, 0.9, 0.13], [0.09, 0.72, 0.12]], 0.009, MT.cabo, ex, 14, 6); placa(A.extintor, 0.2, 0.26, 0, 1.85, 0.003, ex); caixa(0.05, 0.1, 0.02, MT.acoEsc, 0, 1.0, 0.012, ex); }
  // teto: perfilados de parede a parede com luminárias LED lineares (somem quando a câmera sobe acima deles)
  const teto = new THREE.Group(); cena.add(teto);
  { const lum = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    for (const z of [-5.0, -1.6, 1.8]) { caixa(LX, 0.038, 0.038, MT.galv, 0, 4.42, z, teto).castShadow = false;
      for (const x of [-3.6, 0, 3.6]) { const c = caixa(1.25, 0.07, 0.2, MT.ral7035, x, 4.3, z, teto); c.castShadow = false; const l = new THREE.Mesh(new THREE.PlaneGeometry(1.19, 0.16), lum); l.rotation.x = Math.PI / 2; l.position.set(x, 4.263, z); teto.add(l); caixa(0.012, 0.09, 0.012, MT.galv, x - 0.45, 4.375, z, teto).castShadow = false; caixa(0.012, 0.09, 0.012, MT.galv, x + 0.45, 4.375, z, teto).castShadow = false; } }
    fundir(teto); }

  // ------------------------------------------------------------------ demarcação do piso
  const tintaAm = mat(0xffffff, { map: tex(texTinta('#e3b20c', grao), { rep: [1, 1] }), roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.3 });
  const tintaVm = mat(0xffffff, { map: tex(texTinta('#b3261f', grao), { rep: [1, 1] }), roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.3 });
  const zebraM = mat(0xffffff, { map: tex(texZebra(grao), { rep: [1, 1] }), roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.3 });
  const faixa = (x1, z1, x2, z2, larg, m = tintaAm) => {
    const L = Math.hypot(x2 - x1, z2 - z1), g = new THREE.PlaneGeometry(L, larg), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 0.4);
    const o = new THREE.Mesh(g, m); o.rotation.set(-Math.PI / 2, -Math.atan2(z2 - z1, x2 - x1), 0, 'YXZ'); o.position.set((x1 + x2) / 2, 0.002, (z1 + z2) / 2); o.receiveShadow = true; fixo.add(o); return o;
  };
  // perímetro da célula (amarelo, 80 mm)
  faixa(-1.82, 0.02, -0.92, 0.02, 0.08); faixa(0.92, 0.02, 1.82, 0.02, 0.08); faixa(-1.78, 0.02, -1.78, 3.52, 0.08); faixa(1.78, 0.02, 1.78, 3.52, 0.08); faixa(-1.82, 3.48, 1.82, 3.48, 0.08);
  // limite da área protegida do projeto (3,0 m x 1,6 m à frente do posto de carga): faixa zebrada de 100 mm
  faixa(-1.6, -1.65, 1.6, -1.65, 0.1, zebraM); faixa(-1.55, -1.6, -1.55, -0.02, 0.1, zebraM); faixa(1.55, -0.02, 1.55, -1.6, 0.1, zebraM);
  pintado('ÁREA PROTEGIDA · SCANNER LASER', 2.4, 0.3, 0, -1.9, cena);
  // vaga do palete, vaga do carrinho e área do extintor
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = -3.9 + sx * 0.72, cz = -4.8 + sz * 0.62; faixa(cx, cz, cx - sx * 0.35, cz, 0.06); faixa(cx, cz - sz * 0.03, cx, cz - sz * 0.35, 0.06); }
  for (let k = 0; k < 4; k++) { const a = [[-3.78, -2.85], [-2.82, -2.85], [-2.82, -2.15], [-3.78, -2.15]], p = a[k], q = a[(k + 1) % 4]; faixa(p[0], p[1], q[0], q[1], 0.05); }
  pintado('CARRINHO', 0.9, 0.11, -3.3, -3.0, cena);
  { const q = [[3.5, ZF + 0.03], [4.5, ZF + 0.03], [4.5, ZF + 1.0], [3.5, ZF + 1.0]]; for (let k = 0; k < 4; k++) faixa(q[k][0], q[k][1], q[(k + 1) % 4][0], q[(k + 1) % 4][1], 0.1, k === 0 ? tintaVm : tintaAm); const v = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), tintaVm); v.rotation.x = -Math.PI / 2; v.position.set(4, 0.0018, ZF + 0.52); v.receiveShadow = true; fixo.add(v); }

  // ------------------------------------------------------------------ coluna de aço (perfil H) com protetor de impacto de 400 x 400 mm
  { const g = new THREE.Group(); g.position.set(3.8, 0, -3.8); fixo.add(g); const hM = mat(0x6b7479, { roughness: 0.55, metalness: 0.55 });
    caixa(0.2, HP, 0.012, hM, 0, HP / 2, -0.094, g); caixa(0.2, HP, 0.012, hM, 0, HP / 2, 0.094, g); caixa(0.009, HP, 0.176, hM, 0, HP / 2, 0, g);
    caixa(0.34, 0.016, 0.34, hM, 0, 0.008, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) chumbador(sx * 0.135, sz * 0.135, g, 0.016);
    const prot = mat(0xedb200, { roughness: 0.62, metalness: 0 });                 // protetor de coluna em polietileno amarelo (o que o laser enxerga)
    for (const [w, d, x, z] of [[0.4, 0.09, 0, -0.155], [0.4, 0.09, 0, 0.155], [0.09, 0.22, -0.155, 0], [0.09, 0.22, 0.155, 0]]) caixaArred(w, 1.05, d, 0.02, prot, x, 0.53, z, g, 0.008);
    for (const y of [0.3, 0.8]) for (const [sx, sz, ry] of [[0, -1, Math.PI], [0, 1, 0], [-1, 0, -Math.PI / 2], [1, 0, Math.PI / 2]]) placa(A.colunaAco, 0.36, 0.09, sx * 0.2015, y, sz * 0.2015, g, { ry });
  }

  // ------------------------------------------------------------------ palete PBR 1200 x 1000 x 144 mm com caixas de papelão
  { const g = new THREE.Group(); g.position.set(-3.9, 0, -4.8); fixo.add(g);
    const mad = mat(0xffffff, { map: tex(texMadeira(rnd)), roughness: 0.9, metalness: 0, envMapIntensity: 0.25 }), pap = mat(0xffffff, { map: tex(texPapelao(rnd, grao)), roughness: 0.92, metalness: 0, envMapIntensity: 0.25 });
    for (const z of [-0.45, 0, 0.45]) { caixa(1.2, 0.022, 0.1, mad, 0, 0.011, z, g); for (const x of [-0.55, 0, 0.55]) caixa(0.1, 0.078, 0.1, mad, x, 0.061, z, g); }
    for (const x of [-0.55, 0, 0.55]) caixa(0.1, 0.022, 1.0, mad, x, 0.111, 0, g);
    for (let i = 0; i < 7; i++) caixa(1.2, 0.022, 0.1, mad, 0, 0.133, -0.45 + i * 0.15, g);
    for (const [x, y, z, ry] of [[-0.3, 0.341, -0.25, 0], [0.3, 0.341, -0.25, 0], [-0.3, 0.341, 0.25, 0], [0.3, 0.341, 0.25, 0], [-0.3, 0.739, -0.25, 0.02], [0.3, 0.739, -0.24, -0.03], [-0.28, 0.739, 0.25, 0.04]]) caixa(0.59, 0.4, 0.49, pap, x, y, z, g).rotation.y = ry;
  }

  // ================================================================================================ célula
  // ------------------------------------------------------------------ cerca modular: montantes 60 x 60 chumbados, painéis de tela soldada
  const cerca = new THREE.Group(); fixo.add(cerca);
  const telaM = new THREE.MeshStandardMaterial({ map: tex(texTela(), { rep: [1, 1] }), transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4, depthWrite: false, envMapIntensity: 0.4 });
  const telaPlano = (L, Hh) => { const g = new THREE.PlaneGeometry(L, Hh), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 0.1, uv.getY(i) * Hh / 0.1); return g; };
  const telaMalha = (L, Hh, x, y, z, pai, rot = null) => { const t = new THREE.Mesh(telaPlano(L, Hh), telaM); t.position.set(x, y, z); if (rot) t.rotation.set(rot[0], rot[1], rot[2]); pai.add(t); return t; };
  const poste = (x, z, h = 2.05) => { caixa(0.06, h, 0.06, MT.posteAm, x, h / 2 + 0.012, z, cerca); sapata(0.15, 0.15, x, z, cerca, MT.posteAm); caixa(0.064, 0.008, 0.064, MT.preto, x, h + 0.016, z, cerca); };
  const painel = (x1, z1, x2, z2, { y0 = 0.1, y1 = 2.0, chapa = 0.42, folga = 0.04 } = {}) => {
    const L = Math.hypot(x2 - x1, z2 - z1) - 2 * folga, g = new THREE.Group(); g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); g.rotation.y = -Math.atan2(z2 - z1, x2 - x1); cerca.add(g);
    const q = MT.ral9005; caixa(L, 0.02, 0.02, q, 0, y0 + 0.01, 0, g); caixa(L, 0.02, 0.02, q, 0, y1 - 0.01, 0, g); caixa(0.02, y1 - y0 - 0.04, 0.02, q, -L / 2 + 0.01, (y0 + y1) / 2, 0, g); caixa(0.02, y1 - y0 - 0.04, 0.02, q, L / 2 - 0.01, (y0 + y1) / 2, 0, g);
    let yb = y0 + 0.02;
    if (chapa > y0 + 0.05) { caixa(L - 0.04, chapa - y0 - 0.03, 0.002, MT.chapa, 0, (y0 + 0.02 + chapa - 0.01) / 2, 0, g); caixa(L - 0.04, 0.02, 0.02, q, 0, chapa, 0, g); yb = chapa + 0.01; }
    telaMalha(L - 0.04, y1 - 0.02 - yb, 0, (yb + y1 - 0.02) / 2, 0, g);
    for (const s of [-1, 1]) for (const y of [y0 + 0.2, y1 - 0.2]) caixa(folga + 0.012, 0.03, 0.026, MT.galv, s * (L / 2 + folga / 2 - 0.004), y, 0, g);      // grampos nos montantes
    return g;
  };
  const XC = 1.6, ZC0 = 0.22, ZC1 = 3.3, ZL = [0.22, 1.25, 2.28, 3.3];
  for (const s of [-1, 1]) for (const z of ZL) poste(s * XC, z);
  for (const x of [-0.88, 0.88]) poste(x, ZC0); for (const x of [-0.533, 0.533]) poste(x, ZC1);
  caixa(1.7, 0.06, 0.06, MT.posteAm, 0, 2.032, ZC0, cerca);                                          // travessa do pórtico do posto de carga
  painel(-XC, ZC0, -0.88, ZC0); painel(0.88, ZC0, XC, ZC0);                                           // frente, dos lados da mesa
  painel(-XC, ZC1, -0.533, ZC1); painel(-0.533, ZC1, 0.533, ZC1); painel(0.533, ZC1, XC, ZC1);        // fundo
  painel(-XC, ZL[0], -XC, ZL[1]); painel(-XC, ZL[2], -XC, ZL[3]); painel(XC, ZL[0], XC, ZL[1]); painel(XC, ZL[1], XC, ZL[2]);
  // porta de manutenção (lado esquerdo) com dobradiças, puxador e chave de intertravamento SQ1 (só visual)
  { const g = painel(-XC, ZL[1], -XC, ZL[2], { y0: 0.14, folga: 0.05 });
    for (const y of [0.45, 1.65]) cil(0.012, 0.09, MT.acoEsc, 0.475, y, 0.03, g);
    caixa(0.03, 0.26, 0.012, MT.acoEsc, -0.4, 1.05, 0.04, g); caixa(0.012, 0.012, 0.03, MT.acoEsc, -0.4, 1.16, 0.022, g); caixa(0.012, 0.012, 0.03, MT.acoEsc, -0.4, 0.94, 0.022, g);
    caixa(0.045, 0.12, 0.04, MT.amarEsc, -0.52, 1.32, 0.05, g); caixa(0.045, 0.03, 0.04, MT.vermelho, -0.52, 1.395, 0.05, g); caixa(0.06, 0.025, 0.02, MT.inox, -0.455, 1.36, 0.045, g);
    placa(A.porta, 0.3, 0.072, 0, 1.6, 0.014, g, { sombras: true });
    eletroduto([[-XC - 0.05, 1.26, ZL[1]], [-XC - 0.05, 0.03, ZL[1]], [-1.9, 0.03, ZL[1]], [-1.9, 0.03, 1.12]], 0.01, MT.galv, cerca); }
  // placas de sinalização nos painéis da frente
  placa(A.perigo, 0.3, 0.4, -1.24, 1.45, ZC0 - 0.014, cerca, { ry: Math.PI, sombras: true }); placa(A.atencao, 0.3, 0.4, 1.24, 1.45, ZC0 - 0.014, cerca, { ry: Math.PI, sombras: true });

  // ------------------------------------------------------------------ mesa de carga (em balanço na frente; o SZ-V fica embaixo dela)
  const Y_MESA = 0.9;
  { const g = new THREE.Group(); fixo.add(g); const q = MT.ral7016;
    caixa(1.6, 0.02, 0.7, MT.tampoMesa, 0, Y_MESA - 0.01, 0.3, g);
    for (const z of [-0.02, 0.62]) caixa(1.6, 0.06, 0.04, q, 0, Y_MESA - 0.05, z, g); for (const x of [-0.78, 0, 0.78]) caixa(0.04, 0.06, 0.6, q, x, Y_MESA - 0.05, 0.3, g);
    for (const x of [-0.76, 0.76]) for (const z of [0.25, 0.6]) { caixa(0.06, Y_MESA - 0.08, 0.06, q, x, (Y_MESA - 0.08) / 2, z, g); sapata(0.13, 0.13, x, z, g, q); }
    for (const x of [-0.76, 0.76]) { const d = caixa(0.04, 0.47, 0.04, q, x, 0.66, 0.115, g); d.rotation.x = -0.6; caixa(0.04, 0.04, 0.29, q, x, 0.2, 0.425, g); }       // mão-francesa do balanço e travessas
    caixa(1.46, 0.04, 0.04, q, 0, 0.2, 0.6, g);
    // gabarito de fixação: placa-base, batentes e pinos de localização
    caixa(0.42, 0.015, 0.32, MT.ral9005, 0, Y_MESA + 0.0075, 0.3, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { caixa(0.03, 0.028, 0.012, MT.amarEsc, sx * 0.09, Y_MESA + 0.029, 0.3 + sz * 0.107, g); caixa(0.012, 0.028, 0.03, MT.amarEsc, sx * 0.137, Y_MESA + 0.029, 0.3 + sz * 0.06, g); cil(0.006, 0.006, MT.inox, sx * 0.19, Y_MESA + 0.018, 0.3 + sz * 0.14, g, { seg: 8 }); }
    // sensor de presença de peça com cabo
    caixa(0.018, 0.04, 0.04, MT.laranja, 0.153, Y_MESA + 0.035, 0.3, g); tubo([[0.163, Y_MESA + 0.03, 0.3], [0.225, Y_MESA + 0.006, 0.32], [0.4, Y_MESA + 0.006, 0.5], [0.5, Y_MESA + 0.006, 0.64], [0.5, Y_MESA - 0.1, 0.66]], 0.0035, MT.cabo, g, 20, 5);
  }
  const Y_PECA = Y_MESA + 0.015;                    // base da peça no gabarito
  // Peça: tampa de carcaça usinada, pintada de azul, com ressalto torneado no centro. As medidas saem da garra: as quatro ventosas ficam em um
  // retângulo de 190 x 132 mm (centros) e têm 44 mm de borda, então a face de cima precisa de 260 x 200 mm para as quatro assentarem inteiras.
  // O ressalto (Ø80 x 35 mm) cabe entre as ventosas, embaixo do cubo da garra, que fica 64 mm acima da borda das ventosas.
  const H_PECA = 0.05;                              // altura da face onde as ventosas assentam
  const corpoPeca = (g, seg = 24) => {
    caixaArred(0.26, H_PECA, 0.2, 0.016, MT.azulPeca, 0, H_PECA / 2, 0, g, 0.004); cil(0.04, 0.035, MT.inox, 0, H_PECA + 0.0175, 0, g, { seg }); cil(0.022, 0.004, MT.preto, 0, H_PECA + 0.0355, 0, g, { seg: 16 });
    for (const [x, z] of [[-0.112, 0], [0.112, 0], [0, -0.084], [0, 0.084]]) cil(0.007, 0.004, MT.preto, x, H_PECA + 0.0005, z, g, { seg: 10 });      // bujões, fora da área das ventosas
  };
  const criaPeca = (pai) => { const g = new THREE.Group(); pai.add(g); corpoPeca(g); g.userData.solto = true; fundir(g); return g; };
  const peca = criaPeca(cena); peca.position.set(0, Y_PECA, 0.3);

  // ------------------------------------------------------------------ esteira de saída (leva a peça pronta para fora da célula, pela lateral direita)
  const Y_EST = 0.8, Z_EST = 2.75, X_EST0 = -0.45, X_EST1 = 2.55, V_EST = 0.3;       // V_EST em m/s
  const correiaTex = tex(texEsteira(grao), { rep: [(X_EST1 - X_EST0) / 0.5, 1] }), correiaM = mat(0xffffff, { map: correiaTex, roughness: 0.8, metalness: 0, envMapIntensity: 0.25 });
  { const g = new THREE.Group(); g.position.set(0, 0, Z_EST); fixo.add(g); const L = X_EST1 - X_EST0, xm = (X_EST0 + X_EST1) / 2;
    caixa(L, 0.012, 0.4, correiaM, xm, Y_EST - 0.006, 0, g).castShadow = false;
    caixa(L - 0.08, 0.05, 0.38, MT.acoEsc, xm, Y_EST - 0.04, 0, g);
    for (const s of [-1, 1]) { caixa(L + 0.06, 0.1, 0.03, MT.alum, xm, Y_EST - 0.04, s * 0.225, g); caixa(L - 0.1, 0.012, 0.012, MT.inox, xm, Y_EST + 0.06, s * 0.2, g); for (let x = X_EST0 + 0.25; x < X_EST1; x += 0.6) caixa(0.012, 0.07, 0.012, MT.inox, x, Y_EST + 0.03, s * 0.212, g); }
    for (const x of [X_EST0, X_EST1]) cil(0.05, 0.4, MT.acoEsc, x, Y_EST - 0.055, 0, g, { eixo: 'z', seg: 18 });
    for (const x of [X_EST0 + 0.3, 0.95, X_EST1 - 0.3]) { for (const s of [-1, 1]) { caixa(0.05, Y_EST - 0.1, 0.05, MT.alum, x, (Y_EST - 0.1) / 2, s * 0.2, g); caixa(0.12, 0.012, 0.1, MT.acoEsc, x, 0.006, s * 0.2, g); } caixa(0.04, 0.04, 0.36, MT.alum, x, 0.25, 0, g); }
    // motorredutor azul no acionamento
    caixa(0.12, 0.14, 0.12, MT.azulMotor, X_EST1 - 0.02, Y_EST - 0.06, -0.3, g); cil(0.065, 0.22, MT.azulMotor, X_EST1 - 0.02, Y_EST - 0.2, -0.3, g, { seg: 18 }); cil(0.068, 0.03, MT.preto, X_EST1 - 0.02, Y_EST - 0.325, -0.3, g, { seg: 18 }); caixa(0.07, 0.07, 0.05, MT.azulMotor, X_EST1 - 0.02, Y_EST - 0.17, -0.385, g);
    // túnel de proteção na passagem pela cerca e fechamento do painel em volta da esteira
    for (const s of [-1, 1]) { telaMalha(0.6, 0.42, XC + 0.3, Y_EST + 0.27, s * 0.29, g); caixa(0.6, 0.02, 0.02, MT.ral9005, XC + 0.3, Y_EST + 0.48, s * 0.29, g); caixa(0.02, Y_EST + 0.48, 0.02, MT.ral9005, XC + 0.6, (Y_EST + 0.48) / 2, s * 0.29, g); }
    telaMalha(0.6, 0.58, XC + 0.3, Y_EST + 0.48, 0, g, [Math.PI / 2, 0, 0]); caixa(0.02, 0.02, 0.6, MT.ral9005, XC + 0.6, Y_EST + 0.48, 0, g);
    // caixa plástica de peças prontas no fim da esteira
    const kl = new THREE.Group(); kl.position.set(X_EST1 + 0.42, 0, 0); g.add(kl);
    caixa(0.66, 0.03, 0.46, MT.ral7016, 0, 0.415, 0, kl); for (const sx of [-1, 1]) for (const sz of [-1, 1]) caixa(0.04, 0.4, 0.04, MT.ral7016, sx * 0.29, 0.2, sz * 0.19, kl);
    caixa(0.6, 0.012, 0.4, MT.kltAzul, 0, 0.436, 0, kl); for (const s of [-1, 1]) { caixa(0.6, 0.28, 0.012, MT.kltAzul, 0, 0.57, s * 0.194, kl); caixa(0.012, 0.28, 0.4, MT.kltAzul, s * 0.294, 0.57, 0, kl); }
    placa(A.klt, 0.26, 0.08, 0.301, 0.6, 0, kl, { ry: Math.PI / 2 });
    for (const [x, z, ry] of [[-0.146, -0.07, 0.07], [0.142, 0.068, -0.09]]) { const p = new THREE.Group(); p.position.set(x, 0.445, z); p.rotation.y = ry; kl.add(p); corpoPeca(p, 16); }
  }
  // fechamento do painel direito do fundo, com a abertura da esteira
  { painel(XC, ZL[2], XC, ZL[3], { y0: Y_EST + 0.48 }); painel(XC, ZL[2], XC, Z_EST - 0.3, { y1: Y_EST + 0.46, folga: 0.04 }); painel(XC, Z_EST + 0.3, XC, ZL[3], { y1: Y_EST + 0.46, folga: 0.04 }); }
  const pecasEsteira = [criaPeca(cena), criaPeca(cena)]; pecasEsteira.forEach((p) => { p.visible = false; });

  // ------------------------------------------------------------------ robô industrial de 6 eixos sobre pedestal
  // O robô é o modelo CAD fornecido (montagem SolidWorks convertida de STEP para malha por elo: public/modelos/robo.bin).
  // As medidas abaixo saem dos eixos das juntas do próprio modelo, em escala 1,15: ver public/modelos/LEIAME.md.
  const Y_BASE = 0.4;                                                    // topo do pedestal, onde a base do robô assenta
  const Y_J1 = Y_BASE + 0.4519, H_J2 = 0.3368, A1 = 0.272, L2 = 0.7639, L3 = 0.7819, D_FER = 0.3082, Z_ROBO = 1.55;      // cinemática (m)
  const X_PUNHO = -0.0431, TCP_X = 0.0178, TCP_Z = 0.0243;               // o punho fica 43 mm fora do plano do eixo 1; centro das ventosas em relação ao eixo do punho
  const robo = new THREE.Group(); robo.position.set(0, 0, Z_ROBO); cena.add(robo);
  { // pedestal chumbado e base fixa
    caixa(0.62, 0.02, 0.62, MT.ral7016, 0, 0.01, 0, robo); for (const sx of [-1, 1]) for (const sz of [-1, 1]) chumbador(sx * 0.26, sz * 0.26, robo, 0.02);
    cil(0.17, 0.36, MT.ral7016, 0, 0.2, 0, robo, { seg: 24 }); caixa(0.86, 0.02, 0.68, MT.ral7016, -0.085, 0.39, 0, robo); cil(0.173, 0.045, MT.amarEsc, 0, 0.345, 0, robo, { seg: 28 });
    for (let k = 0; k < 4; k++) { const n = extr([[0, 0], [0.11, 0], [0, 0.3]], 0.012, MT.ral7016, robo); n.rotation.y = k * Math.PI / 2 + Math.PI / 4; n.position.set(Math.cos(-k * Math.PI / 2 - Math.PI / 4) * 0.17, 0.02, Math.sin(-k * Math.PI / 2 - Math.PI / 4) * 0.17); }
    fundir(robo);
  }
  const baseRobo = new THREE.Group(); baseRobo.position.y = Y_BASE; baseRobo.rotation.y = Math.PI / 2; robo.add(baseRobo);     // caixa de conectores voltada para o controlador
  const j1 = new THREE.Group(); j1.position.y = Y_J1; robo.add(j1);
  const j2 = new THREE.Group(); j2.position.set(0, H_J2, A1); j1.add(j2);
  const j3 = new THREE.Group(); j3.position.y = L2; j2.add(j3);
  const j5 = new THREE.Group(); j5.position.set(X_PUNHO, 0, L3); j3.add(j5);                  // punho + garra de vácuo, ferramenta para baixo
  const H_PEGA = H_PECA - 0.003;                    // altura da borda das ventosas sobre a base da peça na pega: face de cima, com o fole comprimido 3 mm
  const pecaGarra = criaPeca(j5); pecaGarra.position.set(TCP_X, -D_FER - H_PEGA, TCP_Z); pecaGarra.visible = false;
  // Malhas do modelo: um arquivo binário com posições (Float32), normais (Int8) e índices (Uint32) de cada peça, já no referencial do seu elo.
  // robo-oclusao.bin (opcional, feito por tools/oclusao-robo.js) traz 1 byte por vértice: quanto cada ponto fica "tapado" por cantos e rebaixos
  // do próprio elo. Ele escurece a tinta nesses pontos e é o que dá volume a uma peça de uma cor só.
  const malhasRobo = { base: [], j1: [], j2: [], j3: [], j5: [] }, pecaRobo = {}; let aoRoboPronto = () => {}, roboPronto = false;
  { // tinta industrial: base de poliuretano com verniz (reflexo largo e suave por cima da cor); fundidos escuros um pouco mais foscos
    const tinta = (cor, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: 0.5, metalness: 0.04, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.7, vertexColors: true }, o));
    const matRobo = { corpo: tinta(0xd3d6d3), grafite: tinta(0x41464a, { roughness: 0.56, metalness: 0.18, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
      motor: mat(0x2a2c2f, { roughness: 0.46, metalness: 0.55, envMapIntensity: 0.9, vertexColors: true }), garra: mat(0xa2a8ad, { roughness: 0.58, metalness: 0.35, vertexColors: true }) };
    const pais = { base: baseRobo, j1, j2, j3, j5 }, FORCA_AO = 0.72;
    // A garra vem do CAD como uma peça só, de uma cor. As ventosas (os 27 mm de baixo) passam a ser de borracha preta; o resto continua alumínio.
    // A malha é reordenada em dois grupos, um por material.
    const separarGarra = (g) => {
      const pos = g.attributes.position.array, ix = g.index.array, yBorr = g.boundingBox.min.y + 0.027, lotes = [[], []];
      for (let t = 0; t < ix.length; t += 3) lotes[(pos[ix[t] * 3 + 1] + pos[ix[t + 1] * 3 + 1] + pos[ix[t + 2] * 3 + 1]) / 3 < yBorr ? 1 : 0].push(ix[t], ix[t + 1], ix[t + 2]);     // pelo centro do triângulo
      let o = 0; g.clearGroups(); lotes.forEach((l, k) => { ix.set(l, o); g.addGroup(o, l.length, k); o += l.length; }); g.index.needsUpdate = true;
      return [matRobo.garra, mat(0x17181a, { roughness: 0.86, metalness: 0, vertexColors: true })];
    };
    Promise.all([fetch('modelos/robo.json').then((r) => r.json()), fetch('modelos/robo.bin').then((r) => r.arrayBuffer()),
      fetch('modelos/robo-oclusao.bin').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]).then(([info, buf, ocl]) => {
      const total = info.pecas.reduce((n, q) => n + q.v, 0), ao = ocl && ocl.byteLength === total ? new Uint8Array(ocl) : null; let k = 0;
      for (const q of info.pecas) {
        const g = new THREE.BufferGeometry(), oN = q.o + q.v * 12, oI = oN + q.v * 3;
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf.slice(q.o, oN)), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(oN, oI)), 3, true));
        const cor = new Uint8Array(q.v * 3); for (let i = 0; i < q.v; i++) { const c = ao ? Math.round(255 * (1 - FORCA_AO * (1 - ao[k + i] / 255))) : 255; cor[i * 3] = cor[i * 3 + 1] = cor[i * 3 + 2] = c; }
        g.setAttribute('color', new THREE.BufferAttribute(cor, 3, true)); k += q.v;
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(oI, oI + q.i * 4)), 1));
        g.computeBoundingSphere(); g.computeBoundingBox(); const m = sombra(new THREE.Mesh(g, q.mat === 'garra' ? separarGarra(g) : (matRobo[q.mat] || matRobo.corpo))); m.name = q.peca; pais[q.elo].add(m);
        malhasRobo[q.elo].push(m); pecaRobo[q.peca] = m;
      }
      aoRoboPronto(); roboPronto = true; renderer.shadowMap.needsUpdate = true;
    }).catch((e) => console.error('modelo do robô não carregou:', e));
  }
  // ------------------------------------------------------------------ robô "instalado": o que o modelo de catálogo não traz
  // Um robô em produção nunca é só a mecânica pintada. Tem o conduíte corrugado da alimentação subindo pelo braço, cabos de potência (laranja) e de
  // encoder (verde) em cada servomotor, mangueira de vácuo até a garra, parafusos na base, etiquetas de eixo e placa de identificação.
  // Tudo aqui é desenhado por cima do modelo CAD, nas coordenadas de cada elo. As posições saem do próprio modelo: ressaltos de fixação do braço e do
  // antebraço, faces dos motores, pés da base. Se o modelo for trocado (tools/converter-robo.py), este bloco precisa ser reposicionado.
  // As três passagens por junta (ombro, cotovelo e punho) são mangueiras refeitas a cada pose; o resto é fixo em cada elo.
  let vestirRobo = null;
  {
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z), P = (p, d, s) => p.clone().addScaledVector(d, s), EX = v3(1, 0, 0), EZ = v3(0, 0, 1), dir = (x, y, z) => v3(x, y, z).normalize();
    // conduíte corrugado: um passo da textura = um anel (sulco escuro, crista mais clara)
    const [cc, cg] = tela2d(32, 4), gr = cg.createLinearGradient(0, 0, 32, 0); gr.addColorStop(0, '#07080a'); gr.addColorStop(0.5, '#3d4144'); gr.addColorStop(1, '#07080a'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 4);
    const MV = { corr: mat(0xffffff, { map: tex(cc, { rep: [1, 1] }), roughness: 0.62, metalness: 0.05 }), potencia: mat(0xdf6a14, { roughness: 0.5 }), encoder: mat(0x1b9a57, { roughness: 0.5 }),
      caixa: mat(0x9ea5a9, { roughness: 0.5, metalness: 0.55 }), tampa: mat(0x8a9195, { roughness: 0.45, metalness: 0.6 }) };
    const atlasAdesivo = atlasMat.clone(); atlasAdesivo.polygonOffset = true; atlasAdesivo.polygonOffsetFactor = -2; atlasAdesivo.polygonOffsetUnits = -2;
    // artes das etiquetas (desenhadas já, no atlas; as malhas só são criadas quando o modelo termina de carregar)
    const AR = {
      eixo: (n) => arte(112, 52, (g, w, h) => { g.fillStyle = '#f3f3ef'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141414'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); T(g, 'A' + n, w / 2, h / 2 + 2, 30, '#141414'); T(g, '−', 17, h / 2 + 1, 26, '#141414'); T(g, '+', w - 17, h / 2 + 1, 26, '#141414'); }),
      id: arte(320, 88, (g, w, h) => { g.fillStyle = '#e9ebe8'; g.fillRect(0, 0, w, h); T(g, 'R-01', 14, h / 2 + 3, 56, '#c41c1c', { al: 'left', peso: 'italic 900' }); T(g, '20 kg \u00b7 1650 mm', 172, h / 2 + 5, 17, '#2c3135', { al: 'left', peso: 'normal' }); }),
      aviso: arte(104, 92, (g, w, h) => { g.fillStyle = '#f6c400'; g.fillRect(0, 0, w, h); g.lineJoin = 'round'; g.beginPath(); g.moveTo(w / 2, 9); g.lineTo(w - 9, h - 10); g.lineTo(9, h - 10); g.closePath(); g.strokeStyle = '#111'; g.lineWidth = 7; g.stroke(); T(g, '!', w / 2, h * 0.62, 44, '#111', { peso: '900' }); }),
      tipo: arte(256, 160, (g, w, h) => { g.fillStyle = '#c3c8cb'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3f43'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
        T(g, 'ROBÔ INDUSTRIAL  R-01', 16, 28, 19, '#17191b', { al: 'left' }); g.fillStyle = '#3a3f43'; g.fillRect(14, 44, w - 28, 2);
        [['Tipo', '6 eixos articulado'], ['Carga nominal', '20 kg'], ['Alcance', '1650 mm'], ['Massa', '254 kg'], ['Nº de série', '417 206'], ['Ano', '2025']].forEach(([a, b], i) => { T(g, a, 16, 62 + i * 17, 13, '#2a2e31', { al: 'left', peso: 'normal' }); T(g, b, 124, 62 + i * 17, 13, '#17191b', { al: 'left' }); }); }),
      motor: arte(128, 60, (g, w, h) => { g.fillStyle = '#cfd3d5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#555b60'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4); T(g, '3~ SERVOMOTOR', 8, 14, 11, '#17191b', { al: 'left' });
        T(g, 'IP65  Th.Cl. F  400 V', 8, 29, 9, '#2a2e31', { al: 'left', peso: 'normal' }); T(g, 'n max 6000 min⁻¹', 8, 42, 9, '#2a2e31', { al: 'left', peso: 'normal' }); g.fillStyle = '#17191b'; for (let i = 0; i < 26; i++) g.fillRect(8 + i * 3, 49, (i * 7) % 3 ? 1 : 2, 7); }),
    };
    const eixoArte = { 1: AR.eixo(1), 4: AR.eixo(4) };

    // Mangueira que pode ser refeita: malha de topologia fixa; refaz(pontos) recalcula posições, normais e o passo da textura sem criar lixo.
    // Os quadros ao longo da curva são transportados de um ponto ao seguinte (não torcem quando a curva muda de plano).
    const mangueira = (pai, r, m, { ns = 24, nr = 8, passo = 0, solto = false } = {}) => {
      const nv = (ns + 1) * (nr + 1), Pp = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), Uu = new Float32Array(nv * 2), ix = [];
      for (let i = 0; i < ns; i++) for (let k = 0; k < nr; k++) { const a = i * (nr + 1) + k, b = a + 1, c = a + nr + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uu, 2)); g.setIndex(ix);
      const o = sombra(new THREE.Mesh(g, m)); o.frustumCulled = false; if (solto) o.userData.solto = true; pai.add(o);
      const curva = new THREE.CatmullRomCurve3([v3(0, 0, 0), v3(0, 1, 0)], false, 'centripetal'), p = v3(0, 0, 0), t = v3(0, 0, 0), n = v3(0, 0, 0), b = v3(0, 0, 0), ant = v3(0, 0, 0);
      return (pts) => {
        curva.points = pts; let s = 0;
        for (let i = 0; i <= ns; i++) {
          curva.getPoint(i / ns, p); curva.getTangent(i / ns, t);
          if (i === 0) { if (Math.abs(t.y) < 0.9) n.set(0, 1, 0); else n.set(1, 0, 0); } else s += p.distanceTo(ant);
          n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n); ant.copy(p);
          for (let k = 0; k <= nr; k++) {
            const a = k / nr * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), q = (i * (nr + 1) + k) * 3, nx = n.x * ca + b.x * sa, ny = n.y * ca + b.y * sa, nz = n.z * ca + b.z * sa;
            Nn[q] = nx; Nn[q + 1] = ny; Nn[q + 2] = nz; Pp[q] = p.x + nx * r; Pp[q + 1] = p.y + ny * r; Pp[q + 2] = p.z + nz * r;
            Uu[q / 3 * 2] = passo ? s / passo : i / ns; Uu[q / 3 * 2 + 1] = k / nr;
          }
        }
        g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.uv.needsUpdate = true;
      };
    };
    const cilDir = (pai, p, d, r, L, m, seg = 12, r2 = r) => { const o = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, L, seg), m)); o.quaternion.setFromUnitVectors(EIXO_Y, d); o.position.copy(p).addScaledVector(d, L / 2); pai.add(o); return o; };
    // prensa-cabo niquelado (porca sextavada + corpo + bucha preta) na parede de uma caixa
    const prensa = (pai, p, d, r) => { cilDir(pai, p, d, r * 1.6, 0.007, MT.inox, 6); cilDir(pai, P(p, d, 0.007), d, r * 1.28, 0.011, MT.inox, 12); cilDir(pai, P(p, d, 0.018), d, r * 1.08, 0.008, MT.preto, 12); return P(p, d, 0.02); };
    // conector de servomotor: corpo roscado saindo da face e cotovelo de onde sai o cabo; devolve o ponto em que o cabo começa
    const plugue = (pai, p, d, sai, r) => { cilDir(pai, p, d, r * 1.2, 0.005, MT.acoEsc, 14); cilDir(pai, P(p, d, 0.005), d, r, 0.02, MT.inox, 14); const q = P(p, d, 0.025 + r * 0.5); esfera(r * 1.03, MT.inox, q.x, q.y, q.z, pai, 10);
      cilDir(pai, q, sai, r * 0.96, 0.022, MT.inox, 14); cilDir(pai, P(q, sai, 0.022), sai, r * 0.74, 0.014, MT.preto, 10); return P(q, sai, 0.032); };
    // abraçadeira: espaçador entre o ressalto do braço e o conduíte, mais a cinta em volta dele
    const abrac = (pai, c, dTubo, apoio, r) => { const e = new THREE.Vector3().subVectors(c, apoio), L = e.length(); e.normalize(); cilDir(pai, apoio, e, 0.019, 0.004, MT.galv, 6); cilDir(pai, apoio, e, 0.0095, L, MT.galv, 10); cilDir(pai, P(c, dTubo, -0.011), dTubo, r + 0.0035, 0.022, MT.acoEsc, 16); };
    const cabo = (pai, pts, r, m, o = {}) => mangueira(pai, r, m, Object.assign({ ns: 20, nr: 6 }, o))(pts);

    aoRoboPronto = () => {
      // ---------------- antebraço (j3): caixa de distribuição no topo, atrás; dela saem os cabos dos 4 motores e o conduíte até o punho
      const CX = v3(-0.012, 0.1325, -0.002);
      caixaArred(0.09, 0.045, 0.066, 0.007, MV.caixa, CX.x, CX.y, CX.z, j3); caixaArred(0.094, 0.005, 0.07, 0.008, MV.tampa, CX.x, CX.y + 0.025, CX.z, j3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cil(0.0032, 0.003, MT.aco, CX.x + sx * 0.038, CX.y + 0.029, CX.z + sz * 0.026, j3, { seg: 6 });
      const entC = prensa(j3, v3(CX.x - 0.045, CX.y + 0.002, CX.z), dir(-1, 0, 0), 0.016);                 // entrada do conduíte que vem do braço
      const saiF = prensa(j3, v3(CX.x, CX.y + 0.002, CX.z + 0.033), dir(0, 0, 1), 0.013);                    // saída para o punho
      // conduíte ao longo do topo do antebraço, preso nos dois ressaltos do fundido
      const R3 = 0.013, topo = [saiF, v3(-0.008, 0.123, 0.09), v3(-0.004, 0.104, 0.17), v3(0.004, 0.092, 0.25), v3(0.008, 0.09, 0.31), v3(0.0, 0.093, 0.38), v3(-0.01, 0.112, 0.45), v3(-0.012, 0.117, 0.5), v3(-0.013, 0.117, 0.545)];
      mangueira(j3, R3, MV.corr, { ns: 44, nr: 8, passo: 0.0055 })(topo);
      abrac(j3, v3(0.008, 0.09, 0.31), EZ, v3(0.011, 0.06, 0.31), R3); abrac(j3, v3(-0.012, 0.117, 0.5), EZ, v3(-0.012, 0.086, 0.5), R3);
      const FIM3 = v3(-0.013, 0.117, 0.545); cilDir(j3, FIM3, EZ, R3 + 0.003, 0.014, MT.preto, 14); cilDir(j3, P(FIM3, EZ, 0.014), EZ, 0.008, 0.01, MT.inox, 10);
      // motores do punho (eixos 4, 5 e 6, atrás do cotovelo) e do eixo 3 (de lado): dois conectores em cada um, potência e encoder
      const gl = [prensa(j3, v3(CX.x + 0.045, CX.y + 0.004, CX.z - 0.017), EX, 0.0085), prensa(j3, v3(CX.x + 0.045, CX.y + 0.004, CX.z + 0.015), EX, 0.0085)];        // motor do eixo 3
      const glT = [prensa(j3, v3(CX.x, CX.y + 0.004, CX.z - 0.033), dir(0, 0, -1), 0.0095), prensa(j3, v3(CX.x + 0.032, CX.y + 0.004, CX.z - 0.033), dir(0, 0, -1), 0.0085)];   // motores do punho
      // Os três motores do punho ficam empilhados: os conectores saem da tampa traseira, cada motor em uma posição x diferente, e os seis cabos sobem
      // lado a lado por trás dos motores, passam por cima do motor de cima e entram na caixa. É assim que o chicote fica arrumado em um robô de verdade.
      const ZT = -0.362, ME = dir(0, 0, -1);
      ['Servomotor3', 'Servomotor3_1', 'Servomotor3_2'].forEach((nome, i) => {
        const m = pecaRobo[nome]; if (!m) return; const bb = m.geometry.boundingBox, yc = (bb.min.y + bb.max.y) / 2, xc = (bb.min.x + bb.max.x) / 2, sobe = dir(0, 1, -0.12);
        [[-0.008, 0.0105, MV.potencia, 0.0052, 0], [0.008, 0.0085, MV.encoder, 0.0042, 1]].forEach(([dx, r, cor, rc, k]) => {
          const x = xc + (i - 1) * 0.03 + dx, s = plugue(j3, v3(x, yc + 0.012, bb.min.z + 0.001), ME, sobe, r), pts = [s, v3(x, Math.max(s.y + 0.03, yc + 0.08), ZT)];
          if (pts[1].y < 0.105) pts.push(v3(x, 0.128, ZT));
          pts.push(v3(x * 0.75 + glT[k].x * 0.25, 0.182, -0.305), v3(x * 0.3 + glT[k].x * 0.7, 0.176, -0.19), v3(glT[k].x, 0.154, -0.1), P(glT[k], ME, 0.014), glT[k]);
          cabo(j3, pts, rc, cor, { ns: 30 });
        });
        adesivo('j3', v3(0.4, yc, bb.max.z - 0.05), dir(-1, 0, 0), v3(0, 1, 0), 0.06, 0.028, AR.motor, { nx: 2, ny: 2 });
      });
      { const m = pecaRobo.Servomotor2; if (m) { const bb = m.geometry.boundingBox, zc = (bb.min.z + bb.max.z) / 2, yf = bb.max.y - 0.001, volta = dir(-1, 0.35, 0);
        [[zc - 0.03, 0.012, MV.potencia, 0.006, 0], [zc + 0.03, 0.0095, MV.encoder, 0.0046, 1]].forEach(([z, r, cor, rc, k]) => {
          const s = plugue(j3, v3(bb.max.x - 0.045, yf, z), EIXO_Y, volta, r);
          cabo(j3, [s, v3(0.17, 0.165, z * 0.6), v3(0.11, 0.166 + k * 0.006, -0.02 + k * 0.03), P(gl[k], EX, 0.014), gl[k]], rc, cor, { ns: 22 });
        });
        adesivo('j3', v3(bb.max.x - 0.06, 0.02, 0.5), dir(0, 0, -1), v3(0, 1, 0), 0.06, 0.028, AR.motor, { nx: 2, ny: 2 }); } }

      // ---------------- braço (j2): conduíte por fora, nas duas orelhas de fixação do fundido
      const R2 = 0.0165, L1 = v3(-0.320, 0.220, -0.021), L2p = v3(-0.287, 0.587, -0.018), C1 = v3(L1.x - 0.032, L1.y, L1.z), C2 = v3(L2p.x - 0.032, L2p.y, L2p.z), u = new THREE.Vector3().subVectors(C2, C1).normalize();
      const S1 = P(C1, u, -0.055), S2 = P(C2, u, 0.055);
      mangueira(j2, R2, MV.corr, { ns: 40, nr: 10, passo: 0.0065 })([S1, C1, P(C1, u, 0.18), C2, S2]);
      abrac(j2, C1, u, L1, R2); abrac(j2, C2, u, L2p, R2);

      // ---------------- torre (j1): prensa-cabo de onde o conduíte sai (os cabos sobem por dentro do eixo 1) e cabos do motor do eixo 1
      const G1 = prensa(j1, v3(-0.265, 0.015, -0.09), EIXO_Y, 0.02);
      { const m = pecaRobo.Servomotor1; if (m) { const bb = m.geometry.boundingBox, zf = bb.min.z + 0.001, desce = dir(0, -1, -0.2);
        [[-0.034, 0.013, MV.potencia, 0.0062, 0], [0.036, 0.01, MV.encoder, 0.0048, 1]].forEach(([x, r, cor, rc, k]) => {
          const s = plugue(j1, v3(x, bb.max.y - 0.07, zf), dir(0, 0, -1), desce, r), pe = prensa(j1, v3(0.002 + k * 0.046, 0.009, -0.25), EIXO_Y, r * 0.9);
          cabo(j1, [s, v3(x * 1.1, 0.26, -0.185), v3(pe.x, 0.13, -0.235), P(pe, EIXO_Y, 0.03), pe], rc, cor, { ns: 22 });
        });
        adesivo('j1', v3(0.5, bb.max.y - 0.11, 0), dir(-1, 0, 0), v3(0, 1, 0), 0.07, 0.033, AR.motor, { nx: 2, ny: 2 }); } }

      // ---------------- garra (j5): gerador de vácuo no cubo, com a conexão da mangueira e o conector do vacuostato
      caixa(0.04, 0.036, 0.026, MV.caixa, 0.02, -0.211, -0.057, j5); cilDir(j5, v3(0.02, -0.229, -0.057), dir(0, -1, 0), 0.008, 0.022, MT.preto, 10);
      const F5 = v3(0.012, -0.204, -0.07), K5 = v3(0.031, -0.2, -0.07); cilDir(j5, F5, dir(0, 0, -1), 0.0065, 0.012, MT.inox, 10); cilDir(j5, K5, dir(0, 0, -1), 0.005, 0.014, MT.acoEsc, 8);

      // ---------------- base fixa: parafusos nos três pés
      for (const [x, z] of [[0.191, -0.205], [0.084, 0.264], [-0.269, -0.063]]) { cil(0.021, 0.003, MT.galv, x, 0.0155, z, baseRobo, { seg: 16 }); cil(0.0135, 0.012, MT.aco, x, 0.023, z, baseRobo, { seg: 6 }); }

      // ---------------- etiquetas, projetadas sobre a superfície do fundido
      adesivo('j3', v3(0.5, -0.012, 0.25), dir(-1, 0, 0), v3(0, 1, 0), 0.2, 0.055, AR.id, { nx: 16, ny: 6 });
      adesivo('j3', v3(-0.5, -0.004, 0.265), dir(1, 0, 0), v3(0, 1, 0), 0.2, 0.055, AR.id, { nx: 16, ny: 6 });
      adesivo('base', v3(0.6, 0.345, 0), dir(-1, 0, 0), v3(0, 1, 0), 0.084, 0.0525, AR.tipo, { nx: 2, ny: 2 });
      adesivo('base', v3(0.6, 0.262, 0), dir(-1, 0, 0), v3(0, 1, 0), 0.046, 0.0407, AR.aviso, { nx: 2, ny: 2 });
      adesivo('base', v3(0.6, 0.2, 0), dir(-1, 0, 0), v3(0, 1, 0), 0.056, 0.026, eixoArte[1], { nx: 2, ny: 2 });
      adesivo('j3', v3(0.5, -0.012, 0.4), dir(-1, 0, 0), v3(0, 1, 0), 0.044, 0.0204, eixoArte[4], { nx: 4, ny: 2 });

      // ---------------- junta as peças fixas de cada elo em uma malha por material
      j2.userData.solto = true; j3.userData.solto = true; j5.userData.solto = true;
      for (const e of [j5, j3, j2, j1, baseRobo]) fundir(e);

      // ---------------- passagens pelas juntas (refeitas a cada pose)
      const ombro = mangueira(j1, R2, MV.corr, { ns: 30, nr: 10, passo: 0.0065, solto: true }), cotov = mangueira(j2, R2, MV.corr, { ns: 26, nr: 10, passo: 0.0065, solto: true });
      const vacuo = mangueira(j3, 0.0048, MT.azulPU, { ns: 30, nr: 6, solto: true }), sinal5 = mangueira(j3, 0.0032, MT.cabo, { ns: 30, nr: 5, solto: true });
      // pontos fixos em cada elo
      const O0 = G1.clone(), O1 = v3(G1.x - 0.012, G1.y + 0.15, G1.z - 0.012), O3 = P(S1, u, -0.11), O4 = S1.clone();
      const K0 = S2.clone(), K1 = P(S2, u, 0.085), K3 = v3(entC.x - 0.075, entC.y + 0.03, entC.z + 0.004), K4 = entC.clone();
      const D0 = P(FIM3, EZ, 0.022), D1 = v3(0.02, 0.128, 0.625), D2 = v3(0.118, -0.045, -0.13), D3 = v3(0.05, -0.19, -0.14), D4 = P(F5, EZ, -0.012);
      const E0 = P(FIM3, EZ, 0.022).add(v3(0.005, 0.004, 0)), E1 = v3(0.03, 0.136, 0.62), E2 = v3(0.127, -0.04, -0.122), E3 = v3(0.064, -0.184, -0.135), E4 = P(K5, EZ, -0.014);
      const a = v3(0, 0, 0), b = v3(0, 0, 0), c = v3(0, 0, 0), d = v3(0, 0, 0), e = v3(0, 0, 0), f = v3(0, 0, 0), m = v3(0, 0, 0);
      vestirRobo = () => {
        j2.updateMatrix(); j3.updateMatrix(); j5.updateMatrix();
        // ombro: sobe do prensa-cabo da torre e entra por baixo na primeira abraçadeira do braço; a folga abre para trás e para fora
        a.copy(O3).applyMatrix4(j2.matrix); b.copy(O4).applyMatrix4(j2.matrix); m.addVectors(O1, a).multiplyScalar(0.5); m.x -= 0.035; m.z -= 0.05;
        ombro([O0, O1, m, a, b]);
        // cotovelo: sai da segunda abraçadeira, passa por cima da cabeça do braço e entra na caixa de distribuição do antebraço
        c.copy(K3).applyMatrix4(j3.matrix); d.copy(K4).applyMatrix4(j3.matrix); m.addVectors(K1, c).multiplyScalar(0.5); m.x -= 0.03; m.y += 0.025; m.z -= 0.03;
        cotov([K0, K1, m, c, d]);
        // punho: mangueira de vácuo e cabo do vacuostato descem por fora do punho até a garra, que fica sempre na vertical
        a.copy(D2).applyMatrix4(j5.matrix); b.copy(D3).applyMatrix4(j5.matrix); c.copy(D4).applyMatrix4(j5.matrix); vacuo([D0, D1, a, b, c]);
        d.copy(E2).applyMatrix4(j5.matrix); e.copy(E3).applyMatrix4(j5.matrix); f.copy(E4).applyMatrix4(j5.matrix); sinal5([E0, E1, d, e, f]);
      };
      vestirRobo();
    };

    // Etiqueta colada: uma grade de pontos é projetada sobre o fundido na direção d (em coordenadas do elo) e vira uma malha que acompanha a curva
    // da peça. Se algum ponto não encontra superfície (borda de fora da peça), a etiqueta não é criada.
    const raio = new THREE.Raycaster(), o3 = v3(0, 0, 0), d3 = v3(0, 0, 0), elosRobo = { base: baseRobo, j1, j2, j3, j5 };
    function adesivo(nomeElo, centro, d, cima, w, h, r, { nx = 8, ny = 3, alcance = 0.8 } = {}) {
      const elo = elosRobo[nomeElo], alvos = malhasRobo[nomeElo]; robo.updateMatrixWorld(true);
      const dirX = new THREE.Vector3().crossVectors(d, cima).normalize(), pos = [], uv = [], ix = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const s = i / nx, t = j / ny; o3.copy(centro).addScaledVector(dirX, (s - 0.5) * w).addScaledVector(cima, (t - 0.5) * h).applyMatrix4(elo.matrixWorld); d3.copy(d).transformDirection(elo.matrixWorld);
        raio.set(o3, d3); raio.near = 0; raio.far = alcance; const hit = raio.intersectObjects(alvos, false)[0]; if (!hit) return null;
        const q = elo.worldToLocal(hit.point.clone()).addScaledVector(d, -0.0011); pos.push(q.x, q.y, q.z); uv.push((r.x + s * r.w) / AT, 1 - (r.y + (1 - t) * r.h) / AT);
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; ix.push(a, b, c, b, e, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      const o = new THREE.Mesh(g, atlasAdesivo); o.receiveShadow = true; elo.add(o); return o;
    }
  }
  // ---- célula: protetor de cabos no piso (controlador → robô) e unidade de preparação de ar na cerca, com mangueira até o robô
  { const prot = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), g = new THREE.Group(); g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); g.rotation.y = -Math.atan2(z2 - z1, x2 - x1); cena.add(g);
      const s2 = extr([[-0.085, 0], [-0.05, 0.03], [0.05, 0.03], [0.085, 0]], L, MT.amarEsc, g); s2.rotation.y = Math.PI / 2; caixa(L, 0.004, 0.07, MT.preto, 0, 0.0305, 0, g); };
    prot(-1.77, 0.86, -0.45, 0.86); prot(-0.45, 0.86 - 0.085, -0.45, 1.5);
    caixa(0.012, 0.24, 0.2, MT.ral7016, -1.548, 1.16, 0.95, cena); caixa(0.06, 0.05, 0.16, MT.alum, -1.512, 1.2, 0.95, cena);
    for (const z of [0.9, 1.0]) { cil(0.027, 0.085, MT.cinzaPlast, -1.512, 1.132, z, cena, { seg: 16 }); cil(0.018, 0.02, MT.preto, -1.512, 1.236, z, cena, { seg: 12 }); }
    cil(0.022, 0.012, MT.preto, -1.477, 1.2, 0.95, cena, { eixo: 'x', seg: 16 }); cil(0.018, 0.002, mat(0xf4f4f0, { roughness: 0.5 }), -1.4705, 1.2, 0.95, cena, { eixo: 'x', seg: 16 });       // manômetro
    tubo([[-1.512, 1.175, 1.035], [-1.5, 1.1, 1.08], [-1.47, 0.3, 1.1], [-1.3, 0.035, 1.2], [-0.7, 0.035, 1.62], [-0.56, 0.3, 1.6], [-0.49, 0.62, 1.58]], 0.006, MT.azulPU, cena, 40, 6);
  }

  // ------------------------------------------------------------------ controlador do robô com teach pendant (fora da cerca, lado esquerdo)
  { const g = new THREE.Group(); g.position.set(-2.05, 0, 0.75); fixo.add(g);                              // porta voltada para -x
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) caixa(0.06, 0.06, 0.06, MT.preto, sx * 0.22, 0.03, sz * 0.3, g);
    caixaArred(0.56, 0.9, 0.72, 0.012, MT.ral7035, 0, 0.51, 0, g, 0.004); caixa(0.012, 0.8, 0.64, mat(0xd8dbd8, { roughness: 0.45, metalness: 0.15 }), -0.284, 0.52, 0, g);
    placa(A.idControlador, 0.24, 0.06, -0.2905, 0.86, 0, g, { ry: -Math.PI / 2 }); placa(A.geral, 0.09, 0.09, -0.2905, 0.66, 0.2, g, { ry: -Math.PI / 2 });
    cil(0.022, 0.02, MT.vermelho, -0.3, 0.665, 0.2, g, { eixo: 'x', seg: 16 }); caixa(0.022, 0.012, 0.05, MT.vermelho, -0.315, 0.665, 0.2, g);              // chave geral
    placa(A.veneziana, 0.2, 0.2, -0.2905, 0.28, -0.16, g, { ry: -Math.PI / 2 }); cil(0.012, 0.012, MT.preto, -0.293, 0.52, -0.29, g, { eixo: 'x', seg: 12 });
    // teach pendant no suporte em cima do gabinete (tela voltada para o corredor), com cabo
    const tp = new THREE.Group(); tp.position.set(-0.1, 1.062, -0.1); tp.rotation.y = -Math.PI / 2; g.add(tp); const incl = new THREE.Group(); incl.rotation.x = 1.0; tp.add(incl);
    caixaArred(0.3, 0.05, 0.22, 0.03, MT.roboEsc, 0, 0, 0, incl, 0.008); placa(A.pendant, 0.19, 0.13, -0.03, 0.0262, 0, incl, { rx: -Math.PI / 2 });
    cil(0.016, 0.02, MT.vermelho, 0.115, 0.036, -0.07, incl, { seg: 14 }); cil(0.022, 0.006, MT.amarEsc, 0.115, 0.027, -0.07, incl, { seg: 14 }); for (const z of [-0.01, 0.03, 0.07]) caixa(0.03, 0.006, 0.02, MT.cinzaPlast, 0.105, 0.027, z, incl);
    caixa(0.26, 0.006, 0.2, MT.acoEsc, 0, -0.03, 0.01, incl); caixa(0.26, 0.04, 0.006, MT.acoEsc, 0, -0.012, 0.113, incl);
    caixa(0.04, 0.012, 0.3, MT.acoEsc, -0.03, 0.966, -0.1, g); caixa(0.012, 0.1, 0.3, MT.acoEsc, -0.015, 1.01, -0.1, g);
    tubo([[-0.06, 1.0, -0.24], [-0.02, 0.99, -0.31], [0.02, 0.95, -0.372], [0.02, 0.7, -0.374], [0.0, 0.45, -0.374], [0.0, 0.3, -0.366]], 0.006, MT.cabo, g, 24, 6);
    // eletrocalha de piso até o pedestal e cabos subindo à base do robô
    const ec = mat(0x9aa1a5, { roughness: 0.45, metalness: 0.8 });
    caixa(1.45, 0.05, 0.1, ec, 1.0, 0.025, 0.25, g); caixa(0.1, 0.05, 0.6, ec, 1.675, 0.025, 0.5, g); caixa(0.12, 0.012, 0.12, ec, 1.675, 0.056, 0.25, g);
    tubo([[0.28, 0.2, 0.25], [0.31, 0.06, 0.25], [0.36, 0.03, 0.25]], 0.022, MT.cabo, g, 10, 7);
    tubo([[1.675, 0.04, 0.78], [1.68, 0.12, 0.8], [1.71, 0.36, 0.74], [1.73, 0.5, 0.74], [1.76, 0.5, 0.74]], 0.02, MT.cabo, g, 16, 7); tubo([[1.675, 0.04, 0.8], [1.67, 0.14, 0.86], [1.7, 0.38, 0.86], [1.73, 0.5, 0.86], [1.76, 0.5, 0.86]], 0.02, MT.cabo, g, 16, 7);
  }

  // ------------------------------------------------------------------ torre luminosa Ø60 (vermelho, amarelo, verde) com buzzer, no montante da frente
  const torre = new THREE.Group(); torre.position.set(-XC, 2.07, ZC0); cena.add(torre);
  const brilhoTex = tex(texBrilho());
  const lamp = (cor, y) => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(cor).multiplyScalar(0.55), emissive: cor, emissiveIntensity: 0, transparent: true, opacity: 0.93, roughness: 0.22, metalness: 0, envMapIntensity: 0.9 });
    cil(0.03, 0.058, m, 0, y, 0, torre, { seg: 20 }); for (const dy of [-0.02, 0, 0.02]) cil(0.0305, 0.003, m, 0, y + dy, 0, torre, { seg: 20 }); cil(0.031, 0.004, MT.preto, 0, y + 0.031, 0, torre, { seg: 20 });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.position.set(0, y, 0); s.scale.setScalar(0.2); torre.add(s);
    return { m, s };
  };
  cil(0.04, 0.006, MT.preto, 0, 0.003, 0, torre, { seg: 16 }); cil(0.011, 0.2, MT.alum, 0, 0.1, 0, torre, { seg: 12 }); cil(0.032, 0.035, MT.preto, 0, 0.2175, 0, torre, { seg: 20 });
  const tVerde = lamp(0x22e04a, 0.266), tAmar = lamp(0xffb000, 0.328), tVerm = lamp(0xff2a1a, 0.39);
  cil(0.03, 0.045, MT.preto, 0, 0.445, 0, torre, { seg: 20 }); for (let k = 0; k < 8; k++) caixa(0.004, 0.028, 0.002, MT.cinzaPlast, Math.cos(k * Math.PI / 4) * 0.0305, 0.445, Math.sin(k * Math.PI / 4) * 0.0305, torre).rotation.y = -k * Math.PI / 4 + Math.PI / 2;
  cil(0.027, 0.008, MT.preto, 0, 0.4715, 0, torre, { seg: 20 }); fundir(torre);

  // ------------------------------------------------------------------ coluna de comando CC-01 (2,0 m; 0,8 x 0,4 m sobre rodapé; dispositivos na altura do operador)
  const CC = window.SZV_COLISAO.COLUNA, BOT = window.SZV_COLISAO.BOTOEIRAS;      // posição da coluna e das botoeiras: tabela única em core/szv-colisao.js
  const col = new THREE.Group(); col.position.set(CC.x / 1000, 0, -CC.y / 1000); cena.add(col);
  const ZP = -(CC.porta - CC.y) / 1000;                                // face externa da porta (voltada para o operador, -z)
  { const c = MT.ral7035, porta = mat(0xd3d7d4, { roughness: 0.46, metalness: 0.15 });
    caixa(0.8, 0.1, 0.4, MT.ral9005, 0, 0.05, 0, col);
    caixa(0.8, 1.9, 0.02, c, 0, 1.05, 0.19, col); for (const s of [-1, 1]) caixa(0.02, 1.9, 0.4, c, s * 0.39, 1.05, 0, col); caixa(0.8, 0.02, 0.4, c, 0, 1.99, 0, col); caixa(0.8, 0.02, 0.4, c, 0, 0.11, 0, col); caixa(0.84, 0.012, 0.44, c, 0, 2.006, 0, col);
    // porta inteiriça de chapa (sem visor): só dobradiças, fechos, veneziana e os dispositivos de comando
    caixa(0.76, 1.87, 0.015, porta, 0, 1.05, ZP + 0.0075, col);
    for (const y of [0.4, 1.05, 1.72]) cil(0.009, 0.07, MT.acoEsc, 0.386, y, ZP - 0.004, col, { seg: 10 });                   // dobradiças
    for (const y of [0.55, 1.55]) { cil(0.016, 0.008, MT.cromo, -0.345, y, ZP - 0.004, col, { eixo: 'z', seg: 16 }); caixa(0.004, 0.018, 0.004, MT.preto, -0.345, y, ZP - 0.009, col); }      // fechos
    placa(A.veneziana, 0.2, 0.2, 0.22, 0.36, ZP - 0.002, col, { ry: Math.PI }); caixa(0.215, 0.215, 0.006, MT.cinzaPlast, 0.22, 0.36, ZP + 0.002, col);
    placa(A.idColuna, 0.22, 0.055, 0, 1.9, ZP - 0.001, col, { ry: Math.PI });
    // prensa-cabos na traseira do rodapé (saídas dos eletrodutos)
    for (const x of [0.2, 0.3]) { cil(0.021, 0.02, MT.cinzaPlast, x, 0.035, 0.205, col, { eixo: 'z', seg: 6 }); cil(0.017, 0.03, MT.cinzaPlast, x, 0.035, 0.225, col, { eixo: 'z', seg: 12 }); }
  }
  // botoeiras e sinaleiros de 22 mm, com plaquetas gravadas
  const botoes = {};
  const legenda = (r, x, y, w = 0.066, h = 0.022) => placa(r, w, h, x, y, ZP - 0.001, col, { ry: Math.PI });
  const botao = (id, cor, x, y, r) => {
    const g = new THREE.Group(); g.position.set(x, y, ZP); g.userData.solto = true; col.add(g);
    cil(0.0148, 0.005, MT.cromo, 0, 0, -0.0025, g, { eixo: 'z', seg: 22 });
    const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0, roughness: 0.32, metalness: 0, envMapIntensity: 0.8 });
    const b = cil(0.0112, 0.012, m, 0, 0, -0.008, g, { eixo: 'z', seg: 22 }); b.userData = { botao: id, solto: true };
    const alvo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), m); alvo.rotation.x = Math.PI / 2; alvo.position.z = -0.012; alvo.visible = false; alvo.userData = { botao: id, solto: true }; g.add(alvo);       // alvo maior para o toque
    botoes[id] = { malha: b, mat: m }; legenda(r, x, y + 0.04); return b;
  };
  for (const [id, cor] of [['partida', 0x1fa83a], ['parada', 0xd02020], ['reset', 0x2a6fd8]]) botao(id, cor, (BOT[id].x - CC.x) / 1000, BOT[id].z / 1000, A[id]);   // na altura dos olhos/mãos do operador em pé
  // emergência: cogumelo vermelho de 40 mm sobre placa amarela de 90 mm
  const eg = new THREE.Group(); eg.position.set((BOT.emerg.x - CC.x) / 1000, BOT.emerg.z / 1000, ZP); eg.userData.solto = true; col.add(eg);
  placaRedonda(A.emerg, 0.045, 0, 0, -0.0012, eg, Math.PI).userData.solto = true; cil(0.0155, 0.006, MT.cromo, 0, 0, -0.003, eg, { eixo: 'z', seg: 20 });
  const cogM = new THREE.MeshStandardMaterial({ color: 0xd01818, roughness: 0.35, envMapIntensity: 0.8 });
  const cog = new THREE.Group(); cog.userData.solto = true; eg.add(cog);
  { const a = cil(0.013, 0.02, cogM, 0, 0, -0.014, cog, { eixo: 'z', seg: 18 }), b = cil(0.02, 0.012, cogM, 0, 0, -0.03, cog, { eixo: 'z', seg: 24, r2: 0.02 }), c = cil(0.02, 0.006, cogM, 0, 0, -0.039, cog, { eixo: 'z', seg: 24, r2: 0.014 });
    const alvo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), cogM); alvo.rotation.x = Math.PI / 2; alvo.position.z = -0.02; alvo.visible = false; cog.add(alvo);
    for (const o of [a, b, c, alvo]) o.userData = { botao: 'emerg', solto: true }; }
  // sinaleiro branco "POTÊNCIA K1/K2"
  const sinal = new THREE.MeshStandardMaterial({ color: 0xe9ecea, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
  { const g = new THREE.Group(); g.position.set(0.06, 1.66, ZP); col.add(g); cil(0.0148, 0.005, MT.cromo, 0, 0, -0.0025, g, { eixo: 'z', seg: 22 }); cil(0.0115, 0.01, sinal, 0, 0, -0.008, g, { eixo: 'z', seg: 22 }); esfera(0.0113, sinal, 0, 0, -0.0105, g, 14).scale.z = 0.45; legenda(A.potencia, 0.06, 1.704, 0.066, 0.0265); }
  fundir(col);
  // Mira de quem está de óculos sobre um botão da coluna: um aro branco em volta do botão e, por fora, um arco verde que se fecha enquanto o
  // olhar fica parado nele. Fechou, o botão é apertado (quem aperta é o servidor; ver vr.js e server.js). O mesmo desenho aparece no celular
  // e, pelo espelho do óculos, na tela do PC, para a turma acompanhar.
  const miraBot = new THREE.Group(); miraBot.visible = false; cena.add(miraBot);
  { const mb = (cor) => new THREE.MeshBasicMaterial({ color: cor, side: THREE.DoubleSide, transparent: true, opacity: 0.95, toneMapped: false, fog: false, depthWrite: false });
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 48), mb(0xffffff)), arco = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.052, 48, 1, Math.PI / 2, -Math.PI * 2), mb(0x49f07a));
    // plaqueta com o nome do botão na mira, logo acima do aro (dentro do óculos a gravação da plaqueta de verdade é pequena demais para ler)
    const cn = document.createElement('canvas'); cn.width = 384; cn.height = 96; const tn = new THREE.CanvasTexture(cn); tn.colorSpace = THREE.SRGBColorSpace;
    const nome = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), new THREE.MeshBasicMaterial({ map: tn, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false, depthWrite: false })); nome.position.set(0, 0.092, 0); nome.rotation.y = Math.PI;
    aro.renderOrder = arco.renderOrder = nome.renderOrder = 20; miraBot.add(aro, arco, nome);
    miraBot.userData = { arco, id: '', nome(txt) { const g = cn.getContext('2d'); g.clearRect(0, 0, 384, 96); g.fillStyle = 'rgba(14,18,22,.92)'; g.beginPath(); g.roundRect(4, 4, 376, 88, 20); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 52; g.font = `700 ${f}px system-ui, Arial`; while (g.measureText(txt).width > 340 && f > 26) { f -= 2; g.font = `700 ${f}px system-ui, Arial`; } g.fillText(txt, 192, 50); tn.needsUpdate = true; } }; }
  function mirarBotao(id, prog = 0) {
    const b = BOT[id]; if (!b) { miraBot.visible = false; miraBot.userData.id = ''; return; }
    if (miraBot.userData.id !== id) miraBot.userData.nome(b.nome);
    miraBot.visible = true; miraBot.userData.id = id; miraBot.position.set(b.x / 1000, b.z / 1000, -CC.porta / 1000 - 0.05); miraBot.scale.setScalar(b.r / 50);
    const a = miraBot.userData.arco; a.visible = prog > 0.01; a.geometry.setDrawRange(0, Math.round(Math.max(0, Math.min(1, prog)) * 48) * 6);
  }

  // ------------------------------------------------------------------ eletrodutos no piso (abaixo do plano de detecção): coluna → SZ-V, torre e controlador
  { const r = 0.0125, y = 0.03;
    eletroduto([[-2.0, 0.035, -0.67], [-2.0, y, -0.6], [-2.0, y, 0.1], [-0.27, y, 0.1]], r, MT.galv, fixo, { abrac: 0.7 });                       // tronco até a caixa de ligação do SZ-V
    caixa(0.07, 0.05, 0.05, MT.alum, -XC - 0.043, y, 0.1, fixo);                                                                                 // condulete T
    eletroduto([[-XC - 0.043, y, 0.1], [-XC - 0.043, y, ZC0], [-XC - 0.043, 2.0, ZC0], [-XC - 0.02, 2.085, ZC0]], 0.01, MT.galv, fixo);           // subida até a torre
    for (const yy of [0.5, 1.1, 1.7]) caixa(0.03, 0.02, 0.035, MT.galv, -XC - 0.04, yy, ZC0, fixo);
    eletroduto([[-2.1, 0.035, -0.67], [-2.1, y, -0.6], [-2.1, y, 0.38]], r, MT.galv, fixo, { abrac: 0.7 });                                       // até o controlador do robô
    cil(0.02, 0.02, MT.cinzaPlast, -2.1, y, 0.385, fixo, { eixo: 'z', seg: 6 });
  }
  fundir(fixo);

  // ================================================================================================ SZ-V32N (fiel aos desenhos do manual: 2-2 e 10-3)
  const szv = new THREE.Group(); cena.add(szv);
  // contorno em "D" visto de cima: frente em semielipse (a em x, b em z), laterais retas até zTras, cantos de trás arredondados
  const contornoD = (a, b, zTras, rc = 0.006, n = 40) => {
    const p = []; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; p.push([a * Math.cos(t), b * Math.sin(t)]); }
    for (let i = 0; i <= 5; i++) { const t = Math.PI / 2 * i / 5; p.push([-a + rc - rc * Math.cos(t), zTras + rc - rc * Math.sin(t)]); }
    for (let i = 0; i <= 5; i++) { const t = Math.PI / 2 * i / 5; p.push([a - rc + rc * Math.sin(t), zTras + rc - rc * Math.cos(t)]); }
    return p;
  };
  // sólido fundido: paredes verticais sobre o contorno, com filetes (cantos arredondados) em cima e embaixo; topo plano ou inclinado
  const solidoD = ({ a, b, zTras, rc = 0.006, y0, y1, filete = 0.003, fileteBase = 0, topo = null, dz = 0 }) => {
    const c = contornoD(a, b, zTras, rc), N = c.length, yT = topo || (() => y1);
    const nor = c.map((p, i) => { const q = c[(i + 1) % N], o = c[(i - 1 + N) % N], tx = q[0] - o[0], tz = q[1] - o[1], L = Math.hypot(tx, tz) || 1; return [tz / L, -tx / L]; });
    const aneis = [], anel = (d, fy) => aneis.push(c.map((p, i) => { const x = p[0] - nor[i][0] * d, z = p[1] - nor[i][1] * d; return [x, fy(x, z), z + dz]; }));
    if (fileteBase > 0) for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI / 2; anel(fileteBase * (1 - Math.sin(t)), () => y0 + fileteBase * (1 - Math.cos(t))); }
    anel(0, () => y0 + fileteBase);
    for (let k = 0; k <= 3; k++) { const t = k / 3 * Math.PI / 2; anel(filete * (1 - Math.cos(t)), (x, z) => yT(x, z) - filete * (1 - Math.sin(t))); }
    const pos = [], idx = []; for (const r of aneis) for (const p of r) pos.push(p[0], p[1], p[2]);
    for (let j = 0; j < aneis.length - 1; j++) for (let i = 0; i < N; i++) { const a0 = j * N + i, a1 = j * N + (i + 1) % N, b0 = a0 + N, b1 = a1 + N; idx.push(a0, a1, b0, a1, b1, b0); }
    const tampa = (j, inv) => { const r = aneis[j]; let cx = 0, cz = 0; for (const p of r) { cx += p[0]; cz += p[2]; } cx /= N; cz /= N; const cy = j ? yT(cx, cz - dz) : y0; const k = pos.length / 3; pos.push(cx, cy, cz); for (let i = 0; i < N; i++) { const p = j * N + i, q = j * N + (i + 1) % N; inv ? idx.push(k, q, p) : idx.push(k, p, q); } };
    tampa(aneis.length - 1, false); tampa(0, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const arco = (r, y0, y1, g0, g1, m, pai, escZ = 1, seg = 14) => {      // faixa curva sobre o corpo (ângulos em graus a partir da frente; + = direita de quem olha o aparelho de frente)
    const geo = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, true, g0 * Math.PI / 180, (g1 - g0) * Math.PI / 180); geo.scale(1, 1, escZ);
    const o = new THREE.Mesh(geo, m); o.position.y = (y0 + y1) / 2; o.receiveShadow = true; pai.add(o); return o;
  };
  // suporte de piso em chapa de aço (o SZ-V é fixado por trás com 4 parafusos M8, o plano de detecção fica a 142 mm do piso)
  { const s = MT.ral7016; caixa(0.2, 0.008, 0.2, s, 0, 0.004, 0.092, szv); for (const sx of [-1, 1]) for (const z of [0.02, 0.165]) chumbador(sx * 0.075, z, szv, 0.008);
    caixa(0.165, 0.2, 0.006, s, 0, 0.108, M.tras + 0.003, szv);
    for (const sx of [-1, 1]) { const n = extr([[0, 0], [0.11, 0], [0, 0.17]], 0.005, s, szv); n.rotation.y = -Math.PI / 2; n.position.set(sx * 0.074, 0.008, M.tras + 0.006); } }
  const corpo = new THREE.Group(); corpo.position.set(0, H_PLANO - M.hPlano, 0); corpo.rotation.y = Math.PI; szv.add(corpo);        // frente do SZ-V para -z (área de aproximação)
  const yS = (g, m = MT.szAm) => { const o = sombra(new THREE.Mesh(g, m)); corpo.add(o); return o; };
  const aB = M.largBase / 2, zT = -(M.tras - M.placaFix), yJ1 = M.hJan0 + M.hJan;
  // base (0 a 27,4 mm) em dois degraus
  yS(solidoD({ a: aB, b: 0.0585, zTras: zT, y0: 0, y1: 0.011, filete: 0.0025, fileteBase: 0.002 }));
  yS(solidoD({ a: 0.0615, b: 0.0568, zTras: zT, y0: 0.011, y1: M.hJan0, filete: 0.004 }));
  for (let k = 0; k < 7; k++) { const a = (-75 + k * 25) * Math.PI / 180; cil(0.0022, 0.001, MT.acoEsc, Math.sin(a) * 0.055, M.hJan0 + 0.0003, Math.cos(a) * 0.052, corpo, { seg: 8 }).castShadow = false; }
  // janela de 190° (policarbonato escuro, cônica: mais larga em cima) e película de sujeira
  const janelaM = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.07, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  const janGeo = (dr) => new THREE.CylinderGeometry(0.0535 + dr, 0.0462 + dr, M.hJan, 56, 1, true, -100 * Math.PI / 180, 200 * Math.PI / 180);
  { const j = new THREE.Mesh(janGeo(0), janelaM); j.position.y = M.hJan0 + M.hJan / 2; j.castShadow = true; corpo.add(j); }
  const janelaSuja = new THREE.Mesh(janGeo(0.0006), new THREE.MeshStandardMaterial({ color: 0x8a7a60, transparent: true, opacity: 0, roughness: 1, depthWrite: false })); janelaSuja.position.y = M.hJan0 + M.hJan / 2; janelaSuja.userData.solto = true; corpo.add(janelaSuja);
  // corpo traseiro (atrás da janela) com as colunas laterais e a marca do plano de detecção
  yS(solidoD({ a: 0.054, b: 0.003, zTras: zT + 0.006, y0: M.hJan0 - 0.001, y1: yJ1 + 0.001, filete: 0, rc: 0.006, dz: -0.006 }));
  // anel da cabeça acima da janela, faixa das câmeras e dos indicadores
  yS(solidoD({ a: 0.0618, b: 0.0582, zTras: zT, y0: yJ1, y1: 0.107, filete: 0.002, fileteBase: 0.003 }));
  yS(solidoD({ a: 0.0598, b: 0.0566, zTras: zT, y0: 0.107, y1: 0.1305, filete: 0, rc: 0.005 }));
  const lenteM = mat(0x1c2630, { roughness: 0.1, metalness: 0.6 }), eZ = 0.0566 / 0.0598, escuro = mat(0x0a0b0c, { roughness: 0.2, metalness: 0.2, envMapIntensity: 1.0 });
  arco(0.0601, 0.1095, 0.1275, -29, 29, MT.preto, corpo, eZ, 16);                                   // moldura dos indicadores da cabeça
  for (const s of [-1, 1]) { arco(0.0602, 0.1095, 0.1275, s > 0 ? 33 : -69, s > 0 ? 69 : -33, escuro, corpo, eZ, 14); const a = s * 51 * Math.PI / 180, l = cil(0.0042, 0.002, lenteM, Math.sin(a) * 0.0606, 0.1185, Math.cos(a) * 0.0606 * eZ, corpo, { seg: 14 }); l.quaternion.setFromUnitVectors(EIXO_Y, new THREE.Vector3(Math.sin(a), 0, Math.cos(a))); l.castShadow = false; }
  const ledM = {};
  const ledCab = (id, cor, g0, g1, y0, y1) => { const m = new THREE.MeshStandardMaterial({ color: 0x33373a, emissive: cor, emissiveIntensity: 0, roughness: 0.35, toneMapped: false }); arco(0.0606, y0, y1, g0, g1, m, corpo, eZ, 10); ledM[id] = { m, cor }; };
  ledCab('headJanela', 0xff9000, -27, -21.5, 0.1125, 0.1245); ledCab('headEstado', 0x22ff44, -19, 19, 0.1125, 0.1245); ledCab('headSel', 0xff9000, 21.5, 27, 0.1195, 0.1245); ledCab('headInter', 0xffd000, 21.5, 27, 0.1125, 0.1175);
  // display unit: face inclinada 33° com LCD, indicadores, 4 teclas, BACK e tampa de ajuste (USB)
  const zF0 = -0.0065, yF0 = 0.1827, tanI = Math.tan(M.incl), yTopo = (x, z) => yF0 - (z - zF0) * tanI;
  yS(solidoD({ a: 0.061, b: 0.0577, zTras: zF0 - 0.004, rc: 0.003, y0: 0.1305, y1: 0, filete: 0.0055, topo: yTopo }));
  { // arte impressa da face (vista de cima, 110 x 76,5 mm)
    const PX = 1024 / 110, [c, g] = tela2d(1024, 712), mm = (v) => v * PX, X = (v) => 512 + v * PX;
    g.fillStyle = '#131416'; g.fillRect(0, 0, 1024, 712);
    g.strokeStyle = '#34373a'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-27), mm(3)); g.lineTo(X(28), mm(3)); g.lineTo(X(28), mm(54)); g.lineTo(X(20), mm(61)); g.lineTo(X(-19), mm(61)); g.lineTo(X(-27), mm(54)); g.closePath(); g.stroke();
    T(g, 'SZ-V series', X(0.5), mm(5.9), mm(3.1), '#e8eaea');
    g.fillStyle = '#000'; g.fillRect(X(-23.4), mm(8.6), mm(48.8), mm(35.2)); g.strokeStyle = '#3d4144'; g.lineWidth = 2; g.strokeRect(X(-23.4), mm(8.6), mm(48.8), mm(35.2));
    for (const bx of [-16.5, -5, 6.5, 18]) for (let k = 0; k < 4; k++) { g.fillStyle = '#8a9095'; g.fillRect(X(bx - 3.2), mm(45.6 + k * 1.05), mm(6.4), mm(0.5)); }
    T(g, 'BACK', X(34.5), mm(36.2), mm(2.1), '#e8eaea'); T(g, 'SZ-V32N', X(0.5), mm(66.5), mm(4.2), '#f1f2f2', { peso: '700' });
    g.fillStyle = '#f1f2f2'; g.beginPath(); g.moveTo(X(-1.2), mm(0.4)); g.lineTo(X(1.2), mm(0.4)); g.lineTo(X(0), mm(2.2)); g.closePath(); g.fill();              // marca da origem da zona de proteção
    T(g, '32N', X(-41), mm(7.6), mm(3.6), '#e8eaea', { peso: '900' });
    const rot = [['OSSD', 'S-COM'], ['INTERLOCK', 'COM'], ['WARNING', null], ['MUTING', 'LINK']], F = "'Arial Narrow', 'Barlow Condensed', Arial, sans-serif";
    rot.forEach(([e, d], i) => { const y = mm(11.6 + i * 6.5); if (d) { T(g, e, X(-45.2), y, mm(1.55), '#e8eaea', { fonte: F }); T(g, d, X(-36.8), y, mm(1.55), '#e8eaea', { fonte: F }); } else { T(g, e, X(-41), y, mm(1.55), '#e8eaea', { fonte: F }); T(g, 'A', X(-48.4), mm(14.2 + i * 6.5), mm(1.5), '#e8eaea', { fonte: F }); T(g, 'B', X(-33.6), mm(14.2 + i * 6.5), mm(1.5), '#e8eaea', { fonte: F }); }
      if (i < 3) { g.fillStyle = '#6a6f73'; g.fillRect(X(-49.5), mm(16.4 + i * 6.5), mm(17), mm(0.22)); } });
    // malha da face: contorno recuado, no plano inclinado, com UV = posição na arte
    const cc = contornoD(0.061 - 0.0058, 0.0577 - 0.0058, zF0 + 0.0015, 0.002), pos = [0, yTopo(0, 0.02) + 0.0002, 0.02], uv = [0.5, 1 - (0.02 - zF0) / 0.0642], idx = [];
    for (const p of cc) { pos.push(p[0], yTopo(p[0], p[1]) + 0.0002, p[1]); uv.push(0.5 + p[0] / 0.110, 1 - (p[1] - zF0) / 0.0642); }
    for (let i = 1; i <= cc.length; i++) idx.push(0, i, i % cc.length + 1);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const fm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.32, metalness: 0.1, envMapIntensity: 0.9, side: THREE.DoubleSide })); fm.receiveShadow = true; corpo.add(fm);
  }
  const face = new THREE.Group(); face.position.set(0, yF0, zF0); face.rotation.x = M.incl; corpo.add(face);       // no referencial da face: x = direita de quem olha, z = distância da borda de trás
  // LCD (textura = o mesmo canvas do display 2D)
  const lcdTex = new THREE.CanvasTexture(displayCanvas); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = aniso;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.0345), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false })); lcd.rotation.x = -Math.PI / 2; lcd.position.set(0.001, 0.0005, 0.0262); lcd.userData.solto = true; face.add(lcd);
  const teclaM = mat(0xb9bfc4, { roughness: 0.45, metalness: 0.1 });
  // teclas do aparelho: funcionam como no real (as mesmas funções das teclas da tela 2D: apertar e soltar)
  const alvoTeclaM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const teclas3d = {};
  const marcarTecla = (k, m, w, d) => {
    m.userData.tecla = k; m.userData.solto = true; teclas3d[k] = { m, y0: m.position.y };   // solto: fica fora da junção de malhas (precisa afundar)
    const alvo = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0045, d), alvoTeclaM);      // área de clique um pouco maior que a tecla
    alvo.position.set(m.position.x, 0.0018, m.position.z); alvo.userData.tecla = k; alvo.userData.solto = true; face.add(alvo);
  };
  [-0.0165, -0.005, 0.0065, 0.018].forEach((bx, i) => marcarTecla(i + 1, caixaArred(0.0078, 0.0016, 0.0046, 0.001, teclaM, bx, 0.0009, 0.0535, face, 0.0004), 0.0104, 0.0078));
  marcarTecla('back', cil(0.0034, 0.0016, teclaM, 0.0345, 0.0009, 0.0412, face, { seg: 18 }), 0.0095, 0.0095);
  const afundarTecla = (k, v) => { const t = teclas3d[k]; if (t) t.m.position.y = t.y0 - (v ? 0.0007 : 0); };
  caixaArred(0.0145, 0.0034, 0.022, 0.0025, mat(0x26292c, { roughness: 0.5 }), 0.0375, 0.0017, 0.0165, face, 0.0008); placa(A.usb, 0.0105, 0.0149, 0.0375, 0.00352, 0.0165, face, { rx: -Math.PI / 2 });
  const ledDisp = {};
  [['ossd', 0x22ff44, 0, 0], ['scom', 0x22ff44, 1, 0], ['inter', 0xffd000, 0, 1], ['com', 0xffd000, 1, 1], ['wa', 0xff9000, 0, 2], ['wb', 0xff9000, 1, 2], ['mut', 0xff9000, 0, 3], ['link', 0xff9000, 1, 3]].forEach(([id, cor, colu, lin]) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, emissive: cor, emissiveIntensity: 0, roughness: 0.4, toneMapped: false });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.0036, 0.0006, 0.0017), m); l.position.set(colu ? -0.0368 : -0.0452, 0.0004, 0.0142 + lin * 0.0065); face.add(l); ledDisp[id] = { m, cor };
  });
  // bloco traseiro: 2 x RJ45 (um com conector IP67 e cabo, outro com tampa), caixa do cabo de alimentação e E/S
  const zTr = (zT + zF0) / 2 - 0.002, dTr = zF0 - zT + 0.004;
  caixaArred(0.122, 0.0775, dTr, 0.006, MT.szAm, 0, 0.1305 + 0.0775 / 2 - 0.024, zTr, corpo, 0.002);
  for (const [x, comCabo] of [[-0.0365, true], [-0.0135, false]]) {
    caixaArred(0.019, 0.006, 0.024, 0.003, MT.preto, x, 0.1855, -0.044, corpo, 0.001); caixa(0.015, 0.012, 0.017, MT.preto, x, 0.1905, -0.044, corpo);
    if (comCabo) { cil(0.0095, 0.022, MT.preto, x, 0.2065, -0.044, corpo, { seg: 12 }); cil(0.011, 0.01, MT.preto, x, 0.2215, -0.044, corpo, { seg: 6 }); cil(0.006, 0.006, MT.preto, x, 0.2285, -0.044, corpo, { seg: 10 }); }
    else cil(0.0085, 0.006, MT.cinzaPlast, x, 0.1985, -0.044, corpo, { seg: 12 });
  }
  caixaArred(0.04, 0.02, 0.05, 0.005, MT.szAm, 0.039, 0.188, -0.036, corpo, 0.002); caixa(0.03, 0.0008, 0.036, MT.preto, 0.039, 0.1982, -0.036, corpo);
  for (const [x, z] of [[0.024, -0.016], [0.054, -0.056]]) cil(0.0022, 0.0012, MT.inox, x, 0.1984, z, corpo, { seg: 8 });
  cil(0.0085, 0.012, MT.preto, 0.039, 0.176, zT - 0.006, corpo, { eixo: 'z', seg: 6 }); cil(0.0065, 0.012, MT.preto, 0.039, 0.176, zT - 0.016, corpo, { eixo: 'z', seg: 12 });
  // parte de fixação: placa traseira de 4,5 mm com as 4 orelhas (furos Ø8,5) e parafusos M8 de cabeça cilíndrica
  caixaArred(M.largBase, 0.112, M.placaFix, 0.001, MT.szAm, 0, 0.056, zT - M.placaFix / 2, corpo, 0.0006);
  for (const sx of [-1, 1]) for (const k of [0, 1]) { const y = M.furoY + k * M.furoPasso; cil(0.0075, 0.02, MT.szAm, sx * M.furoX, y, zT + 0.0055, corpo, { eixo: 'z', seg: 14 }); caixa(0.011, 0.015, 0.02, MT.szAm, sx * (M.furoX - 0.0055), y, zT + 0.0055, corpo); cil(0.0062, 0.008, MT.acoEsc, sx * M.furoX, y, zT + 0.0195, corpo, { eixo: 'z', seg: 12 }); cil(0.003, 0.001, MT.preto, sx * M.furoX, y, zT + 0.0237, corpo, { eixo: 'z', seg: 6 }); }
  // etiquetas: identificação e laser classe 1 nas laterais; "SZ-V" e aletas na frente
  placa(A.etqSZV, 0.04, 0.025, 0.0612, 0.155, -0.034, corpo, { ry: Math.PI / 2 }); placa(A.etqLaser, 0.04, 0.015, -0.0612, 0.158, -0.034, corpo, { ry: -Math.PI / 2 });
  placa(A.aletas, 0.016, 0.005, 0, 0.0975, 0.0585, corpo); placa(A.aletas, 0.016, 0.005, 0, 0.019, 0.0572, corpo); placa(A.logoSZV, 0.02, 0.006, -0.026, 0.0185, 0.0521, corpo, { ry: -0.41 });
  for (const s of [-1, 1]) { const t = extr([[0, 0.0025], [0, -0.0025], [-0.004, 0]], 0.0004, MT.preto, corpo); t.rotation.y = s * Math.PI / 2; t.position.set(s * 0.0612, M.hPlano, -0.012); t.castShadow = false; }
  fundir(corpo);
  // caixa de ligação (condulete de alumínio) e cabos do SZ-V: alimentação/E-S (preto) e Ethernet (verde)
  caixaArred(0.11, 0.07, 0.1, 0.008, MT.alum, -0.215, 0.036, 0.1, szv, 0.003); caixa(0.1, 0.004, 0.09, MT.galv, -0.215, 0.073, 0.1, szv); for (const sx of [-1, 1]) for (const sz of [-1, 1]) cil(0.003, 0.002, MT.acoEsc, -0.215 + sx * 0.042, 0.076, 0.1 + sz * 0.037, szv, { seg: 6 });
  for (const x of [-0.195, -0.235]) { cil(0.009, 0.014, MT.cinzaPlast, x, 0.082, 0.1, szv, { seg: 6 }); cil(0.007, 0.012, MT.cinzaPlast, x, 0.094, 0.1, szv, { seg: 10 }); }
  tubo([[-0.039, 0.085 + 0.176, M.tras + 0.01], [-0.04, 0.262, 0.11], [-0.075, 0.25, 0.165], [-0.15, 0.19, 0.16], [-0.192, 0.13, 0.115], [-0.195, 0.095, 0.1]], 0.0038, MT.cabo, szv, 30, 6);
  tubo([[0.0365, 0.085 + 0.229, 0.044], [0.0365, 0.335, 0.05], [0.03, 0.34, 0.085], [0.0, 0.3, 0.125], [-0.1, 0.22, 0.165], [-0.2, 0.15, 0.135], [-0.235, 0.098, 0.1]], 0.0032, MT.caboEth, szv, 36, 6);
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.36), new THREE.MeshBasicMaterial({ map: tex(texContato()), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); s.rotation.x = -Math.PI / 2; s.position.set(0, 0.0025, 0.07); s.userData.solto = true; szv.add(s); }
  fundir(szv); szv.traverse((o) => { o.userData.display = true; });

  // plano de varredura (o laser é infravermelho e invisível: só um véu muito leve, junto com as zonas) + pontos de medição
  const pontosGeo = new THREE.BufferGeometry(); const posP = new Float32Array(SZV.N * 3), corP = new Float32Array(SZV.N * 3);
  pontosGeo.setAttribute('position', new THREE.BufferAttribute(posP, 3)); pontosGeo.setAttribute('color', new THREE.BufferAttribute(corP, 3));
  const pontosM = new THREE.PointsMaterial({ size: 0.034, vertexColors: true, sizeAttenuation: true, depthWrite: false, map: tex(texPonto()), alphaTest: 0.4, toneMapped: false });
  pontosM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\n\tgl_PointSize = max( gl_PointSize, ${(3.2 * renderer.getPixelRatio()).toFixed(1)} );`); };      // de longe o ponto não some: mínimo de ~3 px
  const pontos = new THREE.Points(pontosGeo, pontosM); pontos.frustumCulled = false; cena.add(pontos);
  const NV = Math.ceil(SZV.N / 2), veuPos = new Float32Array((NV + 1) * 3), veuGeo = new THREE.BufferGeometry();
  { const idx = []; for (let i = 1; i < NV; i++) idx.push(0, i, i + 1); veuGeo.setAttribute('position', new THREE.BufferAttribute(veuPos, 3)); veuGeo.setIndex(idx); }
  const veu = new THREE.Mesh(veuGeo, new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide })); veu.frustumCulled = false; veu.renderOrder = 1; veu.visible = false; cena.add(veu);
  // zonas no piso (recurso didático: no mundo real são invisíveis)
  const zonaMesh = {};
  const zonaMat = { protA: new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }), warnA: new THREE.MeshBasicMaterial({ color: 0xffd000, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }), warnB: new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }) };
  const linhaMat = { protA: new THREE.LineBasicMaterial({ color: 0xe01010 }), warnA: new THREE.LineBasicMaterial({ color: 0xd9a400 }), warnB: new THREE.LineBasicMaterial({ color: 0xe07000 }) };
  function malhaZona(perfil, k, y) {
    const pos = [0, y, 0], idx = [];
    for (let i = 0; i < SZV.N; i += 2) { const r = perfil[i] / 1000; pos.push(r * SZV.COS[i], y, -r * SZV.SEN[i]); }
    for (let i = 1; i < pos.length / 3 - 1; i++) idx.push(0, i, i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, zonaMat[k]); m.renderOrder = 2;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(3), 3));
    m.add(new THREE.Line(lg, linhaMat[k]));
    return m;
  }

  // ------------------------------------------------------------------ objetos móveis
  const moveis = {};
  { // corpo de prova Ø70 mm (peça de teste do manual: cilindro opaco, preto e fosco) em base de aço
    const g = new THREE.Group(); cena.add(g);
    cil(0.125, 0.012, MT.acoEsc, 0, 0.006, 0, g, { seg: 28 }); cil(0.045, 0.02, MT.acoEsc, 0, 0.022, 0, g, { seg: 20 });
    cil(0.035, 0.74, mat(0x101112, { roughness: 0.96, metalness: 0, envMapIntensity: 0.15 }), 0, 0.4, 0, g, { seg: 24 });
    cil(0.036, 0.03, MT.amarEsc, 0, 0.785, 0, g, { seg: 24 }); cil(0.03, 0.006, MT.preto, 0, 0.803, 0, g, { seg: 20 });
    const etiq = document.createElement('div'); etiq.className = 'rotulo'; etiq.innerHTML = '<b>Corpo de prova Ø70</b><span>arraste no piso</span>';
    const r = new CSS2DObject(etiq); r.position.set(0, 0.98, 0); g.add(r);
    fundir(g); g.traverse((o) => { o.userData.movel = 'peca'; }); moveis.peca = g;
  }
  { // carrinho de plataforma 700 x 500 mm (a saia da plataforma fica na altura do plano de detecção)
    const g = new THREE.Group(); cena.add(g); const az = mat(0x2f62a6, { roughness: 0.5, metalness: 0.3 });
    caixa(0.7, 0.03, 0.5, az, 0, 0.195, 0, g); caixa(0.66, 0.004, 0.46, MT.borracha, 0, 0.212, 0, g);
    for (const s of [-1, 1]) { caixa(0.694, 0.075, 0.022, az, 0, 0.1475, s * 0.236, g); caixa(0.022, 0.075, 0.45, az, s * 0.336, 0.1475, 0, g); caixa(0.7, 0.02, 0.008, MT.borracha, 0, 0.135, s * 0.249, g); caixa(0.008, 0.02, 0.5, MT.borracha, s * 0.349, 0.135, 0, g); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { cil(0.05, 0.032, MT.borracha, sx * 0.26, 0.05, sz * 0.18, g, { eixo: 'z', seg: 18 }); cil(0.022, 0.036, MT.galv, sx * 0.26, 0.05, sz * 0.18, g, { eixo: 'z', seg: 12 }); caixa(0.07, 0.012, 0.06, MT.galv, sx * 0.26, 0.112, sz * 0.18, g); for (const t of [-1, 1]) caixa(0.05, 0.07, 0.004, MT.galv, sx * 0.26, 0.078, sz * 0.18 + t * 0.02, g); }
    eletroduto([[-0.33, 0.2, -0.2], [-0.33, 0.9, -0.2], [-0.33, 0.9, 0.2], [-0.33, 0.2, 0.2]], 0.014, MT.galv, g, { joelho: 1.0 }); for (const y of [0.45, 0.68]) eletroduto([[-0.33, y, -0.2], [-0.33, y, 0.2]], 0.008, MT.galv, g, { joelho: 0 });
    const pap = mat(0xffffff, { map: tex(texPapelao(rnd, grao)), roughness: 0.92, metalness: 0, envMapIntensity: 0.25 });
    caixa(0.42, 0.3, 0.34, pap, 0.05, 0.364, 0.02, g).rotation.y = 0.04; caixa(0.3, 0.2, 0.26, pap, 0.02, 0.614, 0, g).rotation.y = -0.12;
    fundir(g); g.traverse((o) => { o.userData.movel = 'carro'; }); moveis.carro = g;
  }

  // ------------------------------------------------------------------ rótulos estilo P&ID (TAG em negrito + valor vivo)
  const rotulo = (html, pos) => { const d = document.createElement('div'); d.className = 'rotulo'; d.innerHTML = html; const o = new CSS2DObject(d); o.position.copy(pos); cena.add(o); return d; };
  const rSZV = rotulo('<b>SZ-V32N</b><span>—</span>', new THREE.Vector3(0, 0.52, -0.02));
  const rRobo = rotulo('<b>Robô R-01</b><span>—</span>', new THREE.Vector3(0, 2.42, Z_ROBO));
  const rCol = rotulo('<b>Coluna de comando CC-01</b><span>—</span>', new THREE.Vector3(-2.3, 2.2, -0.9));

  // ------------------------------------------------------------------ vistas
  const VISTAS = { geral: { pos: [1.5, 3.7, -6.75], alvo: [-0.4, 0.75, 0.4] }, scanner: { pos: [-0.3, 0.42, -0.5], alvo: [0, 0.19, 0.01] },
    coluna: { pos: [-2.05, 1.62, -2.75], alvo: [-2.3, 1.5, -0.9] }, cima: { pos: [0, 15.5, -1.39], alvo: [0, 0, -1.4] }, celula: { pos: [3.3, 3.95, -3.0], alvo: [0.05, 0.85, 1.45] } };
  let anim = null;
  // vista "Display": de frente para a face inclinada do SZ-V, perto o bastante para apertar as teclas (8 mm no real)
  function vistaDisplay() {
    face.updateMatrixWorld(true);
    const a = face.localToWorld(new THREE.Vector3(0.006, 0.001, 0.036)), p = face.localToWorld(new THREE.Vector3(0.006, 0.235, 0.036));
    return { pos: [p.x, p.y, p.z], alvo: [a.x, a.y, a.z] };
  }
  function vista(nome) { const v = nome === 'display' ? vistaDisplay() : VISTAS[nome]; if (v) anim = { de: camera.position.clone(), para: new THREE.Vector3(...v.pos), alvoDe: controles.target.clone(), alvoPara: new THREE.Vector3(...v.alvo), t: 0 }; }

  // ------------------------------------------------------------------ interação: arrastar objetos, botões, display
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), planoPiso = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let arraste = null, ultimoEnvio = 0;
  const alvoPtr = (e) => { const r = renderer.domElement.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (vr) return;                             // realidade virtual: a cena não aceita toque (nada de arrastar objeto ou apertar botão pelo celular)
    alvoPtr(e);
    const hits = ray.intersectObjects([moveis.peca, moveis.carro, col, szv], true);
    if (!hits.length) return;
    const u = hits[0].object.userData;
    if (u.movel) { arraste = u.movel; controles.enabled = false; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (_) { /* */ } return; }
    if (u.botao) {
      if (u.botao === 'emerg') aoComando({ c: 'botao', id: 'emerg', v: !(S && S.botoes.emerg) });
      // botões da coluna no 3D: toque mínimo de 250 ms, como um dedo (o RESET do SZ-V exige 100 ms)
      else { const t0 = performance.now(); aoComando({ c: 'botao', id: u.botao, v: true }); const solta = () => { setTimeout(() => aoComando({ c: 'botao', id: u.botao, v: false }), Math.max(0, 250 - (performance.now() - t0))); window.removeEventListener('pointerup', solta); }; window.addEventListener('pointerup', solta); }
      return;
    }
    if (u.tecla && aoTecla) {
      const k = u.tecla; controles.enabled = false; aoTecla(k, true); afundarTecla(k, true);
      const solta = () => { aoTecla(k, false); afundarTecla(k, false); controles.enabled = true; window.removeEventListener('pointerup', solta); window.removeEventListener('pointercancel', solta); };
      window.addEventListener('pointerup', solta); window.addEventListener('pointercancel', solta);
      return;
    }
    if (u.display && aoClicarDisplay) aoClicarDisplay();
  });
  // cursor de mão sobre o que se pode apertar (teclas do SZ-V e botões da coluna)
  let ultimoHover = 0, clicaveis = null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (vr || arraste || e.buttons) return; const agora = performance.now(); if (agora - ultimoHover < 80) return; ultimoHover = agora;
    if (!clicaveis) { clicaveis = []; for (const raiz of [col, szv]) raiz.traverse((o) => { if (o.isMesh && (o.userData.tecla || o.userData.botao)) clicaveis.push(o); }); }
    alvoPtr(e); const h = ray.intersectObjects(clicaveis, false)[0];
    renderer.domElement.style.cursor = h && (h.object.userData.tecla || h.object.userData.botao) ? 'pointer' : '';
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!arraste) return;
    alvoPtr(e); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(planoPiso, p)) return;
    // nada atravessa nada: a mesma regra de colisão do servidor (core/szv-colisao.js) decide até onde o objeto vai
    const m = moveis[arraste], outros = {}; for (const k in moveis) if (k !== arraste) outros[k] = [moveis[k].position.x * 1000, -moveis[k].position.z * 1000];
    const q = window.SZV_COLISAO.arrastar(arraste, [m.position.x * 1000, -m.position.z * 1000], [p.x * 1000, -p.z * 1000], outros);
    m.position.set(q[0] / 1000, 0, -q[1] / 1000);
    const agora = performance.now(); if (agora - ultimoEnvio > 60) { ultimoEnvio = agora; aoComando({ c: 'mover', id: arraste, x: q[0], y: q[1], arr: true }); }
  });
  renderer.domElement.addEventListener('pointerup', () => {
    if (!arraste) return; const m = moveis[arraste]; aoComando({ c: 'mover', id: arraste, x: Math.round(m.position.x * 1000), y: Math.round(-m.position.z * 1000), arr: true }); arraste = null; controles.enabled = true;
  });

  // ------------------------------------------------------------------ câmera do SZ-V (imagens das câmeras esquerda/direita, nos cantos da faixa da cabeça)
  let rCam = null;                         // criado no primeiro uso: a página do celular (realidade virtual) nunca pede imagem e não gasta um segundo contexto 3D
  const fazRCam = () => { rCam = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); rCam.outputColorSpace = THREE.SRGBColorSpace; rCam.toneMapping = THREE.ACESFilmicToneMapping; rCam.toneMappingExposure = 0.96; };
  const camSZV = new THREE.PerspectiveCamera(78, 16 / 9, 0.03, 40);
  const saidaCam = document.createElement('canvas'); const sc = saidaCam.getContext('2d');
  const v3 = new THREE.Vector3(), Y_CAM = H_PLANO - M.hPlano + 0.1185;
  function cameraSZV({ lado = 'Center', espelho = false, w = 320, h = 180, pontos: comPontos = true, zonas = false, perfilZona = null } = {}) {
    if (!S) return null;
    if (!rCam) fazRCam();
    if (saidaCam.width !== w || saidaCam.height !== h) { saidaCam.width = w; saidaCam.height = h; }
    const veuVis = veu.visible; pontos.visible = false; veu.visible = false; Object.values(zonaMesh).forEach((m) => { m.visible = false; });
    const partes = lado === 'Center' ? [['Left', 0, w / 2], ['Right', w / 2, w / 2]] : [[lado, 0, w]];
    sc.fillStyle = '#000'; sc.fillRect(0, 0, w, h);
    for (const [l, x0, ww] of partes) {
      const yaw = l === 'Left' ? 0.62 : -0.62;
      camSZV.position.set(l === 'Left' ? -0.05 : 0.05, Y_CAM, -0.042); camSZV.aspect = ww / h; camSZV.fov = 74; camSZV.updateProjectionMatrix();
      camSZV.rotation.set(0, 0, 0); camSZV.rotation.order = 'YXZ'; camSZV.rotation.y = yaw; camSZV.rotation.x = -0.22;
      camSZV.updateMatrixWorld();
      rCam.setSize(Math.round(ww), Math.round(h), false);
      cabecaDesenhada(true); rCam.render(cena, camSZV); cabecaDesenhada(false);      // a câmera do SZ-V vê a pessoa inteira, com cabeça
      sc.save(); if (espelho) { sc.translate(x0 + ww, 0); sc.scale(-1, 1); sc.drawImage(rCam.domElement, 0, 0, ww, h); } else sc.drawImage(rCam.domElement, x0, 0, ww, h); sc.restore();
      const proj = (x, y, z) => { v3.set(x, y, z).project(camSZV); if (v3.z > 1 || v3.z < -1) return null; let px = (v3.x + 1) / 2 * ww; if (espelho) px = ww - px; return [x0 + px, (1 - v3.y) / 2 * h]; };
      sc.save(); sc.beginPath(); sc.rect(x0, 0, ww, h); sc.clip();
      if (zonas && perfilZona) {           // zona sobre a imagem (botão Hide zone do Configurator)
        sc.beginPath(); let primeiro = true;
        for (let i = 0; i < SZV.N; i += 3) { const r = perfilZona[i] / 1000; const p = proj(r * SZV.COS[i], 0.01, -r * SZV.SEN[i]); if (!p) continue; primeiro ? sc.moveTo(...p) : sc.lineTo(...p); primeiro = false; }
        const o = proj(0, 0.01, -0.05); if (o) sc.lineTo(...o); sc.closePath(); sc.fillStyle = 'rgba(230,20,20,.38)'; sc.fill();
      }
      if (comPontos && S.d) {              // pontos de medição: vermelho dentro da zona de proteção, verde fora
        const pr = S.temCfg && zonaAtual ? zonaAtual.protA : null;
        for (let i = 0; i < SZV.N; i += 2) { const r = S.d[i]; if (!(r > 0)) continue; const p = proj(r / 1000 * SZV.COS[i], H_PLANO, -r / 1000 * SZV.SEN[i]); if (!p) continue; sc.fillStyle = pr && r < pr[i] ? '#ff2a2a' : '#3dff4a'; sc.fillRect(p[0] - 1, p[1] - 1, 2.2, 2.2); }
      }
      sc.restore();
    }
    pontos.visible = S.energia && !S.laserOff && S.fase !== 'startup'; veu.visible = veuVis; Object.values(zonaMesh).forEach((m) => { m.visible = mostrarZonas; });
    if (S.cfgBlur) { sc.filter = 'blur(3px)'; sc.drawImage(saidaCam, 0, 0); sc.filter = 'none'; }
    return saidaCam;
  }
  function foto() { return cameraSZV({ lado: 'Center', w: 480, h: 200, pontos: true }); }

  // ------------------------------------------------------------------ redimensionar e quadro
  function redimensionar() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h); rotulos.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(redimensionar).observe(host); redimensionar();

  let S = null, cfg = null, zonaAtual = null, mostrarZonas = true, tAnt = performance.now(), versaoZona = '', poseAnt = -1, forcado = null;
  // O servidor manda o estado 10 vezes por segundo. Desenhar o robô direto nesses valores dá um "anda-para" a 10 Hz
  // (parece tremer). Aqui o ciclo total (ciclos completos + fração) avança a cada quadro pela velocidade real do núcleo
  // (ciclo de 6 s; 30 % com velocidade reduzida) e os pacotes só corrigem a posição aos poucos.
  const T_CICLO = 6;
  let totVis = null, totRec = 0, tRec = 0, velRec = 0, tLcd = 0, tRobo = 0, tSombra = 0;
  // Ciclo de pega-e-põe: casa → sobre a mesa → pega (0,15) → sobe e recolhe → gira → sobre a esteira → solta (0,60) → recolhe → gira → casa.
  // Pontos-chave [ciclo, giro J1 (rad), raio do TCP (m), altura do TCP (m), garra (0 aberta, 1 fechada)], interpolados sem ultrapassagem.
  const Y_PEGA = Y_PECA + H_PEGA, Y_SOLTA = Y_EST + H_PEGA, PI = Math.PI;
  const KF = [[0, PI, 0.72, 1.46, 0], [0.08, PI, 1.25, 1.27, 0], [0.13, PI, 1.25, Y_PEGA, 0], [0.15, PI, 1.25, Y_PEGA, 1], [0.21, PI, 1.25, 1.3, 1], [0.27, PI, 0.8, 1.42, 1], [0.45, 0, 0.8, 1.42, 1],
    [0.52, 0, 1.2, 1.17, 1], [0.575, 0, 1.2, Y_SOLTA, 1], [0.6, 0, 1.2, Y_SOLTA, 0], [0.66, 0, 1.2, 1.2, 0], [0.72, 0, 0.8, 1.42, 0], [0.92, PI, 0.8, 1.42, 0], [1, PI, 0.72, 1.46, 0]];
  const TG = [1, 2, 3].map((k) => KF.map((p, i) => {                          // tangentes monotônicas (estilo PCHIP): param onde o movimento muda de sentido
    if (i === 0 || i === KF.length - 1) return 0; const d0 = (p[k] - KF[i - 1][k]) / (p[0] - KF[i - 1][0]), d1 = (KF[i + 1][k] - p[k]) / (KF[i + 1][0] - p[0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); }));
  const pose = (c) => {
    c = Math.max(0, Math.min(1, c)); let i = 0; while (i < KF.length - 2 && c > KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1], h = b[0] - a[0], t = (c - a[0]) / h, t2 = t * t, t3 = t2 * t;
    const out = [1, 2, 3].map((k, n) => (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * TG[n][i] + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * TG[n][i + 1]);
    out.push(a[4] + (b[4] - a[4]) * t); return out;
  };
  const ik = (r, y) => {                    // braço e antebraço no plano de J1, cotovelo para cima; ferramenta sempre na vertical
    const wr = r - A1, wh = y + D_FER - (Y_J1 + H_J2), D = Math.min(L2 + L3 - 1e-3, Math.hypot(wr, wh));
    const f2 = Math.atan2(wr, wh) - Math.acos((L2 * L2 + D * D - L3 * L3) / (2 * L2 * D)), psi = Math.atan2(L2 * Math.cos(f2) - wh, wr - L2 * Math.sin(f2));
    return [f2, psi];
  };
  function posicionarRobo(c) {
    const [g1, r, y] = pose(c), [f2, psi] = ik(r - TCP_Z, y);
    // o centro das ventosas fica (X_PUNHO + TCP_X) fora do plano do eixo 1: um pequeno giro do eixo 1 leva a ferramenta ao ponto certo
    j1.rotation.y = g1 + Math.atan2(-(X_PUNHO + TCP_X), r); j2.rotation.x = f2; j3.rotation.x = psi - f2; j5.rotation.x = -psi;
    if (vestirRobo) vestirRobo();                                           // mangueiras e conduítes que cruzam as juntas
  }
  posicionarRobo(0);
  // ------------------------------------------------------------------ modo "Andar": a câmera vira os olhos de quem caminha pelo galpão
  // Dois jeitos, trocados no painel que aparece embaixo:
  //   "Só câmera"  - um passeio: nada na célula percebe a presença, o processo continua.
  //   "Sou uma pessoa" - as pernas entram no mundo do laser (src/mundo.js). Quem para o robô é o SZ-V, pela zona de proteção configurada, exatamente
  //                      como faria com uma pessoa de verdade: se o aparelho não estiver configurado ou a zona estiver errada, o robô NÃO para.
  // Andar: W A S D ou setas (Shift corre), Q/E giram; arrastar o mouse (ou o dedo) olha em volta; Esc sai. Botões e teclas do SZ-V continuam clicáveis.
  const OLHOS = 1.65, andando = { on: false, pessoa: false, corpo: true, x: 0, z: 0, yaw: Math.PI, pitch: -0.08, teclas: {}, envio: 0, salvo: null, olhar: null };
  const hud = document.createElement('div'); hud.className = 'andar-hud'; hud.hidden = true; host.parentElement.appendChild(hud);
  hud.innerHTML = '<button class="sair" type="button">Sair (Esc)</button><button class="sair" type="button" data-ocultar="andar" title="Ocultar este painel (reexiba pelo 👁 no canto)">Ocultar</button><b>Andando pela célula</b><br>W A S D ou setas andam, Shift corre, Q e E giram. Arraste o mouse para olhar.'
    + '<div class="modos"><button type="button" data-m="cam">Só câmera</button><button type="button" data-m="pessoa">Sou uma pessoa (o SZ-V me enxerga)</button></div><label class="corpo"><input type="checkbox" checked> Mostrar meu corpo (peito, braços, pernas e sombra)</label><div class="estado"></div>';
  const pad = document.createElement('div'); pad.className = 'andar-pad'; pad.hidden = true; host.parentElement.appendChild(pad);
  { const x = document.createElement('button'); x.type = 'button'; x.className = 'pad-x'; x.dataset.ocultar = 'toque'; x.title = 'Ocultar os botões de toque (reexiba pelo 👁 no canto)'; x.textContent = '✕'; pad.appendChild(x); }
  [['q', '⟲'], ['w', '▲'], ['e', '⟳'], ['a', '◀'], ['s', '▼'], ['d', '▶']].forEach(([k, s]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; pad.appendChild(b);
    const solta = () => { andando.teclas[k] = false; }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); andando.teclas[k] = true; }); b.addEventListener('pointerup', solta); b.addEventListener('pointerleave', solta); b.addEventListener('pointercancel', solta); });
  // Corpo de quem anda (só no modo pessoa): malha humana de verdade (modelos/pessoa.bin, feita por tools/converter-pessoa.py a partir da
  // malha-base CC0 do MakeHuman), já em pé, vestida e com os OLHOS na origem do grupo, que é onde fica a câmera.
  // A visão é sempre em primeira pessoa: olhando para a frente não aparece nada do corpo; olhando para baixo aparecem peito, braços, mãos, pernas
  // e botas, como em óculos de realidade virtual. A cabeça existe só para a sombra no piso e para a câmera do SZ-V (fotos do histórico): na
  // câmera de quem anda ela não é desenhada. O painel tem a opção de esconder o corpo todo.
  // O laser enxerga as canelas (a 142 mm do piso), que ficam 12 cm atrás dos olhos. Frente da pessoa = -z do grupo.
  const pernas = new THREE.Group(); pernas.visible = false; cena.add(pernas); const matsCabeca = [], PES_ATRAS = 0.12;
  // Ao olhar para baixo a cabeça gira no pescoço, não nos olhos: os olhos avançam em relação ao corpo. Sem isso, quem olha para os pés
  // vê o próprio pescoço cortado. O corpo recua até 11 cm conforme o olhar desce (vale para o modo Andar, para o celular e para o espelho).
  const recuoOlhar = (pitch) => { const u = Math.max(0, Math.min(1, -pitch - 0.3)); return 0.11 * u * u * (3 - 2 * u); };
  const porCorpo = (g, x, z, yaw, pitch = 0) => { const r = recuoOlhar(pitch); g.position.set(x + Math.sin(yaw) * r, 0, z + Math.cos(yaw) * r); g.rotation.y = yaw; };
  let golaFechada = null;               // tampa da gola: só existe para quem vê o corpo por dentro (primeira pessoa), no lugar do pescoço
  let esp = null, espVolta = null, pessoaPronta = false;        // esp: espelho do óculos (a câmera desta tela vai para a cabeça de quem está de óculos)
  const corpos = new Map();                                     // realidade virtual: id do óculos -> corpo de quem anda como pessoa (ver "pessoas de óculos", mais abaixo)
  const cabecaDesenhada = (v) => { for (const m of matsCabeca) { m.colorWrite = v; m.depthWrite = v; } if (golaFechada) golaFechada.visible = !v; const c = esp && corpos.get(esp.id); if (c) { for (const m of c.mats) { m.colorWrite = v; m.depthWrite = v; } if (c.gola) c.gola.visible = !v; } };
  { const couro = mat(0x2a211b, { roughness: 0.62 }), sola = mat(0x15140f, { roughness: 0.9 }), casco = mat(0xf1f1ee, { roughness: 0.42 }), lente = mat(0x20262b, { roughness: 0.2, metalness: 0.3 });
    const tecido = mat(0xffffff, { roughness: 0.86, vertexColors: true }), rosto = mat(0xffffff, { roughness: 0.7, vertexColors: true }); matsCabeca.push(rosto, casco, lente);
    const em = (g, m, x, y, z, o = {}) => { const q = sombra(new THREE.Mesh(g, m)); q.position.set(x, y, z); if (o.rx) q.rotation.x = o.rx; if (o.e) q.scale.set(...o.e); pernas.add(q); return q; };
    const torno = (perfil, seg = 20) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    Promise.all([fetch('modelos/pessoa.json').then((r) => r.json()), fetch('modelos/pessoa.bin').then((r) => r.arrayBuffer())]).then(([info, buf]) => {
      for (const q of info.pecas) {
        const g = new THREE.BufferGeometry(), oN = q.o + q.v * 12, oC = oN + q.v * 3, oI = oC + q.v * 3 + ((4 - (q.v * 6) % 4) % 4);
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf.slice(q.o, oN)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(oN, oC)), 3, true));
        g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf.slice(oC, oC + q.v * 3)), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(oI, oI + q.i * 4)), 1));
        g.computeBoundingSphere(); const m = sombra(new THREE.Mesh(g, q.peca === 'cabeca' ? rosto : tecido)); m.frustumCulled = false; pernas.add(m);
        if (q.peca !== 'corpo') continue;
        // O pescoço vem na peça do corpo (a pele acima da gola). Para quem vê em primeira pessoa ele é parte da cabeça: sai junto com ela.
        // No lugar fica a gola fechada, uma tampa na cor da camisa, para ninguém ver o corpo oco por dentro ao olhar para baixo.
        const P = g.attributes.position.array, C = g.attributes.color.array, I = g.index.array, iCorpo = [], iPesc = []; let x1 = 9, x2 = -9, z1 = 9, z2 = -9, yg = 9;
        const pele = (v) => P[v * 3 + 1] > info.olhos - 0.21 && Math.abs(P[v * 3]) < 0.09 && C[v * 3] > 100 && C[v * 3 + 1] < C[v * 3] * 0.75 && C[v * 3] > C[v * 3 + 2] * 1.8;
        for (let t = 0; t < I.length; t += 3) { const ehP = pele(I[t]) && pele(I[t + 1]) && pele(I[t + 2]); (ehP ? iPesc : iCorpo).push(I[t], I[t + 1], I[t + 2]);
          if (ehP) for (let k = 0; k < 3; k++) { const v = I[t + k]; x1 = Math.min(x1, P[v * 3]); x2 = Math.max(x2, P[v * 3]); z1 = Math.min(z1, P[v * 3 + 2]); z2 = Math.max(z2, P[v * 3 + 2]); yg = Math.min(yg, P[v * 3 + 1]); } }
        if (!iPesc.length) continue;
        g.setIndex(iCorpo); const gp = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) gp.setAttribute(k, g.attributes[k]); gp.setIndex(iPesc); gp.computeBoundingSphere();
        const pesc = sombra(new THREE.Mesh(gp, rosto)); pesc.frustumCulled = false; pernas.add(pesc);
        golaFechada = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat(0x090d13, { roughness: 0.86 })); golaFechada.rotation.x = -Math.PI / 2; golaFechada.userData.gola = true;
        golaFechada.position.set((x1 + x2) / 2, yg + 0.004, (z1 + z2) / 2); golaFechada.scale.set((x2 - x1) / 2 * 1.3, (z2 - z1) / 2 * 1.3, 1); pernas.add(golaFechada);
      }
      // botas de segurança no lugar dos pés: sola, gáspea alongada com biqueira e cano
      const cz = info.canela.z;
      for (const s of [-1, 1]) { const x = s * info.canela.x;
        caixaArred(0.108, 0.026, 0.3, 0.05, sola, x, 0.013, cz - 0.085, pernas, 0.006);
        em(new THREE.CapsuleGeometry(0.047, 0.17, 6, 14), couro, x, 0.062, cz - 0.095, { rx: Math.PI / 2, e: [1.06, 1, 0.92] }); em(new THREE.SphereGeometry(0.052, 16, 12), couro, x, 0.06, cz - 0.195, { e: [1.02, 0.8, 1.05] });
        em(torno([[0.05, 0.06], [0.054, 0.1], [0.054, 0.2], [0.057, 0.215], [0.057, 0.225]]), couro, x, 0, cz); }
      // capacete com aba e óculos de proteção, ajustados à cabeça do modelo
      const c = info.cabeca, zc = (c.frente + c.tras) / 2 + 0.012, rc = c.largura / 2 + 0.014;
      em(new THREE.SphereGeometry(rc, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), casco, 0, c.topo - rc * 0.82, zc, { e: [1, 0.95, 1.14] });
      em(torno([[rc - 0.002, 0], [rc + 0.022, -0.006], [rc + 0.027, -0.012]], 26), casco, 0, c.topo - rc * 0.82 + 0.003, zc - 0.012, { e: [1, 1, 1.2] });
      em(new THREE.BoxGeometry(0.15, 0.036, 0.01), lente, 0, info.olhos + 0.002, -0.022); for (const s of [-1, 1]) em(new THREE.BoxGeometry(0.007, 0.012, 0.11), lente, s * 0.078, info.olhos + 0.006, 0.03);
      cabecaDesenhada(false); pessoaPronta = true; renderer.shadowMap.needsUpdate = true;
    }).catch((e) => console.error('modelo da pessoa não carregou:', e));
  }
  // ------------------------------------------------------------------ pessoas de óculos (realidade virtual no celular)
  // Quem entra pelo celular "como pessoa" é uma pessoa na célula: o servidor põe as pernas dela no mundo do laser (S.visitantes) e aqui
  // ela aparece de corpo inteiro, com cabeça e capacete, na tela do PC e no óculos dos colegas. O corpo fica onde o laser enxerga as pernas.
  // Exceções: no próprio celular o corpo é o grupo "pernas" (sem cabeça, primeira pessoa), posto por meuCorpo(); e no espelho do óculos
  // a cabeça de quem está sendo espelhado não é desenhada (a câmera está dentro dela).
  function novoCorpo() {
    const g = pernas.clone(true), troca = new Map(), mats = [];
    g.traverse((o) => { if (!o.isMesh || !matsCabeca.includes(o.material)) return; if (!troca.has(o.material)) { const m = o.material.clone(); m.colorWrite = true; m.depthWrite = true; troca.set(o.material, m); mats.push(m); } o.material = troca.get(o.material); });
    let gola = null; g.traverse((o) => { if (o.userData.gola) gola = o; }); if (gola) gola.visible = false;     // de fora, a cabeça está lá: a tampa da gola não aparece
    g.visible = true; g.scale.setScalar(1); cena.add(g); return { g, mats, gola, cabeca: true };
  }
  const vEsp = new THREE.Vector3();
  function atualizarCorpos(dt) {
    const lista = (S && S.visitantes) || [], vivos = new Set(), k = Math.min(1, 12 * dt);
    if (pessoaPronta) for (const v of lista) {
      if (vr && v.id === vr.id) continue;
      vivos.add(v.id); const fx = Math.cos(v.ang), fz = -Math.sin(v.ang), x = v.c[0] / 1000 + fx * PES_ATRAS, z = -v.c[1] / 1000 + fz * PES_ATRAS, yaw = Math.atan2(-fx, -fz);
      let c = corpos.get(v.id); if (!c) { c = novoCorpo(); corpos.set(v.id, c); c.g.position.set(x, 0, z); c.g.rotation.y = yaw; renderer.shadowMap.needsUpdate = true; }
      const espelhado = !!esp && esp.id === v.id && !vr;
      if (espelhado) {                    // no espelho o corpo fica preso à câmera, exatamente como no óculos: mesmo rumo, mesma altura, mesmo recuo ao olhar para baixo
        const f = vEsp.set(0, 0, -1).applyQuaternion(camera.quaternion), yawE = Math.hypot(f.x, f.z) > 0.02 ? Math.atan2(-f.x, -f.z) : c.g.rotation.y;
        porCorpo(c.g, camera.position.x, camera.position.z, yawE, Math.asin(Math.max(-1, Math.min(1, f.y)))); c.g.scale.setScalar(Math.max(0.7, Math.min(1.2, camera.position.y / OLHOS))); c.g.visible = esp.corpo;
      }
      else { let d = yaw - c.g.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.g.position.x += (x - c.g.position.x) * k; c.g.position.z += (z - c.g.position.z) * k; c.g.rotation.y += d * k; if (c.g.scale.x !== 1) c.g.scale.setScalar(1); c.g.visible = true; }
      if (c.cabeca === espelhado) { c.cabeca = !espelhado; for (const m of c.mats) { m.colorWrite = c.cabeca; m.depthWrite = c.cabeca; } if (c.gola) c.gola.visible = !c.cabeca; }
    }
    for (const [id, c] of corpos) if (!vivos.has(id)) { cena.remove(c.g); for (const m of c.mats) m.dispose(); corpos.delete(id); renderer.shadowMap.needsUpdate = true; }
  }
  const outrosMoveis = () => { const o = {}; if (S && S.moveis) for (const k of Object.keys(S.moveis)) o[k] = S.moveis[k].c; return o; };
  const mandarPessoa = (on) => aoComando(on ? { c: 'pessoa', on: true, x: Math.round((andando.x + Math.sin(andando.yaw) * PES_ATRAS) * 1000), y: Math.round(-(andando.z + Math.cos(andando.yaw) * PES_ATRAS) * 1000), ang: Math.atan2(Math.cos(andando.yaw), -Math.sin(andando.yaw)) } : { c: 'pessoa', on: false });
  function andarModo(pessoa) {
    andando.pessoa = pessoa; pernas.visible = andando.on && pessoa && andando.corpo; hud.querySelector('.corpo').hidden = !pessoa; hud.querySelectorAll('.modos button').forEach((b) => b.classList.toggle('on', (b.dataset.m === 'pessoa') === pessoa));
    if (andando.on) mandarPessoa(pessoa); andando.envio = 0;
  }
  function andar(liga = !andando.on) {
    if (liga === andando.on) return andando.on;
    const bt = document.getElementById('btAndar'); if (bt) bt.classList.toggle('on', liga);
    hud.hidden = pad.hidden = !liga; andando.on = liga; andando.teclas = {}; andando.olhar = null; andando.tAnt = 0;
    if (liga) {
      anim = null; andando.salvo = { pos: camera.position.clone(), alvo: controles.target.clone(), fov: camera.fov }; controles.enabled = false;
      // começa na área do operador, de frente para a célula; se o lugar estiver ocupado (carrinho), procura outro ao lado
      const COL = window.SZV_COLISAO, o = outrosMoveis(); let ini = [2400, 4600]; for (const c of [[2400, 4600], [0, 5200], [-2000, 4600], [3000, 2500]]) if (COL.livre('pessoa', c[0], c[1], o)) { ini = c; break; }
      andando.x = ini[0] / 1000; andando.z = -ini[1] / 1000; andando.yaw = Math.atan2(andando.x, andando.z - 0.3); andando.pitch = -0.06;
      camera.fov = 62; camera.updateProjectionMatrix(); camera.rotation.order = 'YXZ'; andarModo(andando.pessoa);
    } else {
      mandarPessoa(false); pernas.visible = false; camera.rotation.order = 'XYZ'; camera.fov = andando.salvo.fov; camera.updateProjectionMatrix();
      camera.position.copy(andando.salvo.pos); controles.target.copy(andando.salvo.alvo); controles.enabled = true; controles.update();
    }
    return liga;
  }
  hud.querySelector('.corpo input').onchange = (e) => { andando.corpo = e.target.checked; andarModo(andando.pessoa); };
  hud.querySelector('.sair').onclick = () => andar(false); hud.querySelectorAll('.modos button').forEach((b) => { b.onclick = () => andarModo(b.dataset.m === 'pessoa'); });
  const TECLA = { arrowup: 'w', arrowdown: 's', arrowleft: 'q', arrowright: 'e', w: 'w', a: 'a', s: 's', d: 'd', q: 'q', e: 'e', shift: 'shift' };
  const digitando = (e) => { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  window.addEventListener('keydown', (e) => { if (!andando.on || digitando(e)) return; const k = e.key.toLowerCase(); if (k === 'escape') { andar(false); return; } if (TECLA[k]) { andando.teclas[TECLA[k]] = true; e.preventDefault(); } });
  window.addEventListener('keyup', (e) => { const k = TECLA[e.key.toLowerCase()]; if (k) andando.teclas[k] = false; });
  window.addEventListener('blur', () => { andando.teclas = {}; });
  // olhar em volta: arrasto no fundo da cena (um clique em botão, tecla do SZ-V ou objeto móvel continua valendo como clique)
  renderer.domElement.addEventListener('pointerdown', (e) => { if (andando.on && !arraste) andando.olhar = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointermove', (e) => { const o = andando.olhar; if (!andando.on || !o || arraste) return; andando.yaw -= (e.clientX - o.x) * 0.0042; andando.pitch = Math.max(-1.35, Math.min(1.2, andando.pitch - (e.clientY - o.y) * 0.0042)); o.x = e.clientX; o.y = e.clientY; });
  window.addEventListener('pointerup', () => { andando.olhar = null; }); window.addEventListener('pointercancel', () => { andando.olhar = null; });
  function andarPasso(dtQuadro, t) {
    // tempo real entre quadros (até 0,25 s): em PC lento a pessoa anda na mesma velocidade, só com menos quadros
    const dt = Math.min(0.25, Math.max(0, (t - (andando.tAnt || t)) / 1000)); andando.tAnt = t;
    const k = andando.teclas, gira = (k.q ? 1 : 0) - (k.e ? 1 : 0), fr = (k.w ? 1 : 0) - (k.s ? 1 : 0), la = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    andando.yaw += gira * 1.9 * dt;
    if (fr || la) {
      const v = (k.shift ? 3.2 : 1.5) * dt / Math.hypot(fr, la), sy = Math.sin(andando.yaw), cy = Math.cos(andando.yaw);
      const nx = andando.x + (-sy * fr + cy * la) * v, nz = andando.z + (-cy * fr - sy * la) * v;
      // mesma regra de colisão dos objetos móveis: desliza ao longo de paredes, cerca, coluna, palete, esteira, carrinho e corpo de prova
      const q = window.SZV_COLISAO.arrastar('pessoa', [andando.x * 1000, -andando.z * 1000], [nx * 1000, -nz * 1000], outrosMoveis());
      andando.x = q[0] / 1000; andando.z = -q[1] / 1000;
    }
    controles.enabled = false; camera.position.set(andando.x, OLHOS, andando.z); camera.rotation.set(andando.pitch, andando.yaw, 0);
    porCorpo(pernas, andando.x, andando.z, andando.yaw, andando.pitch);
    if (andando.pessoa && t - andando.envio > 90) { mandarPessoa(true); andando.envio = t; }             // posição ao servidor ~10x/s (também serve de "ainda estou aqui")
    const est = hud.querySelector('.estado'); let txt = 'Passeio: ninguém na célula percebe você.', cor = '';
    if (andando.pessoa && S) {
      if (!S.energia || !S.temCfg || S.fase !== 'normal' || S.erro) { txt = 'Atenção: o SZ-V não está em operação normal. Ele não protege ninguém agora.'; cor = 'amarelo'; }
      else if (S.protDet) { txt = 'Você está na ZONA DE PROTEÇÃO: OSSD desligada, robô sem potência.'; cor = 'vermelho'; }
      else if (S.wADet || S.wBDet) { txt = 'Você está na zona de aviso: o robô continua, com alerta.'; cor = 'amarelo'; }
      else { txt = 'Fora das zonas: o SZ-V não detecta você.'; cor = 'verde'; }
    }
    if (est.textContent !== txt) { est.textContent = txt; est.className = 'estado ' + cor; }
  }

  let parado = false, tFalso = 0;           // parar()/desenhar(): só para testes e fotos (avançam a cena quadro a quadro)
  function quadro(t, manual) {
    const dtReal = Math.min(0.25, Math.max(0, (t - tAnt) / 1000));     // para quem anda de óculos: em celular lento a pessoa anda na mesma velocidade, só com menos quadros
    const dt = Math.min(0.05, (t - tAnt) / 1000); tAnt = t;
    if (S) {
      const dtR = Math.min(0.5, Math.max(0, (t - (tRobo || t)) / 1000)); tRobo = t;   // tempo real entre quadros (PC lento: quadros mais espaçados)
      const previsto = totRec + velRec * Math.min(0.15, (t - tRec) / 1000);   // onde o robô está agora (extrapola no máximo 150 ms)
      if (totVis === null || Math.abs(previsto - totVis) > 0.3) totVis = previsto;            // começo, zerar ou salto grande: vai direto
      else if (velRec) totVis += velRec * dtR + (previsto - totVis) * Math.min(1, dtR * 4);   // em ciclo: anda pela velocidade, corrige devagar
      else if (totRec > totVis || totVis - totRec > 0.03) totVis += (totRec - totVis) * Math.min(1, dtR * 10);   // parado: não anda para trás por causa da extrapolação
      const ciclosVis = Math.floor(totVis + 1e-9);
      const c = forcado === null ? Math.max(0, totVis - ciclosVis) : forcado;
      if (c !== poseAnt) {
        poseAnt = c; posicionarRobo(c);
        pecaGarra.visible = c > 0.15 && c < 0.6; peca.visible = !(c > 0.15 && c < 1);
        const total = ciclosVis + c;                                           // a esteira só anda com o robô em ciclo
        correiaTex.offset.x = -(total * 6 * V_EST / 0.5) % 1;
        pecasEsteira.forEach((p, k) => { const x = V_EST * 6 * (c - 0.6 + k); p.visible = (k === 0 ? c >= 0.6 : ciclosVis >= 1) && x >= 0 && x < X_EST1 - 0.08; p.position.set(x, Y_EST, Z_EST); });
      }
      const pisca = Math.floor(t / 300) % 2 === 0;
      const tw = S.maq.torre || {};
      for (const [l, on] of [[tVerde, tw.verde], [tAmar, tw.amarela], [tVerm, tw.vermelha]]) { l.m.emissiveIntensity = on ? 1.9 : 0; l.s.material.opacity = on ? 0.4 : 0; }
      botoes.reset.mat.emissiveIntensity = S.maq.lampReset ? 1.15 : 0.0;
      for (const id of ['partida', 'parada', 'reset']) botoes[id].malha.position.z = S.botoes[id] ? -0.004 : -0.008;
      cog.position.z = S.botoes.emerg ? 0.008 : 0;
      sinal.emissiveIntensity = S.maq.k1 && S.maq.k2 ? 1.6 : 0;
      // indicadores do SZ-V (9-8)
      const on = (o, v, cor) => { o.m.emissiveIntensity = v ? 1 : 0; o.m.color.setHex(v ? 0x000000 : 0x2c2f31); if (cor) o.m.emissive.setHex(cor); };
      const en = S.energia;
      on(ledDisp.ossd, en && S.fase !== 'startup', S.ossd ? 0x22ff44 : 0xff2020); if (S.erro && !pisca) ledDisp.ossd.m.emissiveIntensity = 0;
      on(ledDisp.inter, en && S.interlock && (!S.resetReady || pisca)); on(ledDisp.com, en && (S.rede.eipConexoes > 0)); on(ledDisp.wa, en && S.wADet); on(ledDisp.wb, en && S.wBDet);
      on(ledDisp.link, en && S.eipPronto && (S.rede.eipConexoes > 0 || S.pc.conectado ? pisca : true)); on(ledDisp.scom, false); on(ledDisp.mut, false);
      const corHead = !en || S.fase === 'startup' || S.fase === 'pc' ? null : S.erro ? (pisca ? 0xff2020 : null) : S.protDet ? 0xff2020 : (S.wADet || S.wBDet) ? 0xff9000 : 0x22ff44;
      on(ledDisp.ossd, ledDisp.ossd.m.emissiveIntensity > 0);
      ledM.headEstado.m.emissiveIntensity = corHead ? 1 : 0; ledM.headEstado.m.color.setHex(corHead ? 0x000000 : 0x2c2f31); if (corHead) ledM.headEstado.m.emissive.setHex(corHead);
      on(ledM.headJanela, en && (S.alertas.includes('0400') || S.erros.includes('0410') || S.erros.includes('0421'))); on(ledM.headInter, en && S.interlock && (!S.resetReady || pisca)); on(ledM.headSel, false);
      janelaSuja.material.opacity = Math.min(0.75, S.bancada.sujeira / 110);
      lcd.material.color.setScalar(en ? 1 : 0.1);
      if (t - tLcd > 100) { lcdTex.needsUpdate = true; tLcd = t; }         // o desenho do display vai para a placa de vídeo no máximo 10x/s
    }
    if (t - tSombra > 66) { renderer.shadowMap.needsUpdate = true; tSombra = t; }   // mapa de sombras 15x/s (antes: a cena inteira de novo a cada quadro)
    // realidade virtual: tudo que se move já foi atualizado acima; quem desenha (um olho de cada vez) é o vr.js
    if (vr) { atualizarCorpos(dt); teto.visible = true; vr.quadro(dtReal, t); if (!parado && !manual) requestAnimationFrame(quadro); return; }
    if (anim) { anim.t = Math.min(1, anim.t + dt * 1.4); const k = 1 - Math.pow(1 - anim.t, 3); camera.position.lerpVectors(anim.de, anim.para, k); controles.target.lerpVectors(anim.alvoDe, anim.alvoPara, k); if (anim.t >= 1) anim = null; }
    if (andando.on) andarPasso(dt, t);
    else if (esp) {                        // espelho do óculos: a câmera persegue a cabeça com suavidade (as poses chegam bem mais devagar que o desenho)
      anim = null; const k = Math.min(1, 14 * dt); camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
      // campo de visão do óculos, sem passar de 92° na horizontal: numa tela larga, o campo vertical do óculos esticaria as bordas (e o corpo de quem olha para baixo)
      const fovE = Math.min(esp.fov, 2 * Math.atan(1.0355 / camera.aspect) * 180 / Math.PI); if (Math.abs(camera.fov - fovE) > 0.5) { camera.fov = fovE; camera.updateProjectionMatrix(); }
    } else controles.update();
    atualizarCorpos(dt);
    teto.visible = camera.position.y < 4.0;
    renderer.render(cena, camera); rotulos.render(cena, camera);
    if (!parado && !manual) requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  function atualizar(novo, cfgNovo) {
    S = novo;
    totRec = (S.celula.ciclos || 0) + S.maq.ciclo; tRec = performance.now();
    velRec = S.maq.rodando ? (S.maq.reduzida ? 0.3 : 1) / T_CICLO : 0;
    // Configuração nova: redesenha as zonas SEMPRE. Não basta comparar o código (crc): o estado com o código novo chega
    // antes das zonas novas, o piso era redesenhado com as zonas antigas e ficava marcado como "já atualizado".
    if (cfgNovo !== undefined) { cfg = cfgNovo; versaoZona = ''; }
    // objetos móveis (não mexe no que está sendo arrastado)
    for (const k of ['peca', 'carro']) if (arraste !== k && S.moveis[k]) moveis[k].position.set(S.moveis[k].c[0] / 1000, 0, -S.moveis[k].c[1] / 1000);
    // pontos de medição e véu do plano de varredura
    const pr = zonaAtual ? zonaAtual.protA : null;
    veuPos[0] = 0; veuPos[1] = H_PLANO; veuPos[2] = 0;
    for (let i = 0; i < SZV.N; i++) {
      const r = S.d[i] / 1000;
      posP[i * 3] = r * SZV.COS[i]; posP[i * 3 + 1] = r > 0 ? H_PLANO : -1; posP[i * 3 + 2] = -r * SZV.SEN[i];
      const dentro = pr && S.d[i] > 0 && S.d[i] < pr[i];
      corP[i * 3] = dentro ? 1 : 0.05; corP[i * 3 + 1] = dentro ? 0.06 : 0.85; corP[i * 3 + 2] = dentro ? 0.06 : 0.16;
      if (i % 2 === 0) { const k = (i / 2 + 1) * 3, rv = r > 0 ? r : 0; veuPos[k] = rv * SZV.COS[i]; veuPos[k + 1] = H_PLANO; veuPos[k + 2] = -rv * SZV.SEN[i]; }
    }
    pontosGeo.attributes.position.needsUpdate = true; pontosGeo.attributes.color.needsUpdate = true; veuGeo.attributes.position.needsUpdate = true;
    pontos.visible = S.energia && !S.laserOff && S.fase !== 'startup'; veu.visible = pontos.visible && mostrarZonas;
    // zonas do banco ativo
    const chave = (cfg ? S.crc : 'x') + ':' + S.banco;
    if (chave !== versaoZona) {
      versaoZona = chave; Object.values(zonaMesh).forEach((m) => { cena.remove(m); m.geometry.dispose(); }); for (const k in zonaMesh) delete zonaMesh[k];
      zonaAtual = cfg && cfg.bancos[S.banco] ? cfg.bancos[S.banco].zonas : null;
      if (zonaAtual) [['warnA', 0.0032], ['warnB', 0.0039], ['protA', 0.0046]].forEach(([k, y]) => { if (k === 'warnB' && !cfg.adv.warnB) return; if (!SZV.temZona(zonaAtual[k])) return; zonaMesh[k] = malhaZona(zonaAtual[k], k, y); zonaMesh[k].visible = mostrarZonas; cena.add(zonaMesh[k]); });
    }
    rSZV.querySelector('span').textContent = !S.energia ? 'desligado' : S.fase === 'startup' ? 'partindo...' : !S.temCfg ? 'aguardando configuração' : S.erro ? `ERRO ${S.erro}` : `OSSD ${S.ossd ? 'ON' : 'OFF'} · Bank${S.banco}${S.interlock ? ' · interlock' : ''}`;
    rRobo.querySelector('span').textContent = S.maq.rodando ? (S.maq.reduzida ? 'em ciclo · velocidade reduzida' : 'em ciclo') : S.maq.k1 && S.maq.k2 ? 'parado (aguarda partida)' : 'sem potência (K1/K2 abertos)';
    rCol.querySelector('span').textContent = S.celula.modo === 'clp' ? `comando pelo CLP ${S.celula.modbusOk ? '· Modbus OK' : '· sem CLP'}` : 'lógica interna (sem rede)';
  }
  // ganchos para os prints e testes automáticos (não fazem parte da tela)
  const __teste = { camPos: () => [camera.position.toArray().map((v) => +v.toFixed(2)), camera.rotation.toArray().slice(0, 3).map((v) => +(+v).toFixed(2)), camera.fov], andando, andarModo, cabecaDesenhada, corpos: () => [...corpos].map(([id, c]) => ({ id, x: c.g.position.x, z: c.g.position.z, yaw: c.g.rotation.y, cabeca: c.cabeca, visivel: c.g.visible })), meuCorpo: () => ({ x: pernas.position.x, z: pernas.position.z, visivel: pernas.visible }), atlas: () => [atX, atY, atLin], cena, THREE, elos: { base: baseRobo, j1, j2, j3, j5 }, pose: (c) => { forcado = c; }, cam: (x, y, z, tx, ty, tz) => { anim = null; camera.position.set(x, y, z); controles.target.set(tx, ty, tz); },
    info: () => ({ chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures }),
    proj: (x, y, z) => { const r = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(x, y, z).project(camera); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; } };
  const zonasVisiveis = (v) => { mostrarZonas = v; Object.values(zonaMesh).forEach((m) => { m.visible = v; }); veu.visible = v && pontos.visible; };
  return { __teste, vista: (n) => { andar(false); vista(n); }, andar: (liga) => { if (esp && liga !== false) return false; return andar(liga); }, atualizar, cameraSZV, foto, zonasVisiveis,
    // ---- realidade virtual: o que a página do celular (vr.js), o espelho do óculos (tela-vr.js) e os roteiros de teste usam
    pronto: () => roboPronto,                                    // modelo do robô carregado: libera o botão Entrar
    canvas: renderer.domElement,
    opcao(nome, v) { if (nome === 'zonas') zonasVisiveis(!!v); else if (nome === 'rotulos') rotulos.domElement.style.display = v && !vr ? '' : 'none'; },
    parar(on) { on = !!on; if (on === parado) return; parado = on; if (!on) { tAnt = performance.now(); requestAnimationFrame(quadro); } },
    desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { tFalso = Math.max(tFalso, tAnt) + ms; quadro(tFalso, true); } },
    // unidade e eixos do simulador (mm; x à direita, y para a frente do scanner, z para cima) <-> cena three.js (m; y para cima)
    tres: { THREE, cena, renderer, paraThree: (p) => new THREE.Vector3(p[0] / 1000, (p[2] || 0) / 1000, -p[1] / 1000), deThree: (v) => [v.x * 1000, -v.z * 1000, v.y * 1000] },
    camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
    // o que os rótulos da tela do PC dizem (no óculos viram etiquetas desenhadas pelo vr.js): [título, texto ao vivo, posição na cena]
    rotulos3D: () => [['SZ-V32N', rSZV.querySelector('span').textContent, [0, 0.52, -0.02]], ['Robô R-01', rRobo.querySelector('span').textContent, [0, 2.42, Z_ROBO]], ['Coluna de comando', rCol.querySelector('span').textContent, [-2.3, 2.2, -0.9]]],
    // o corpo de quem está com ESTE celular (primeira pessoa, sem cabeça): x, z dos olhos na cena, rumo, se aparece e a escala pela altura dos olhos
    meuCorpo(x, z, yaw, visivel, escala = 1, pitch = 0) { porCorpo(pernas, x, z, yaw, pitch); pernas.scale.setScalar(escala); pernas.visible = !!visivel && pessoaPronta; },
    // mira de quem está de óculos sobre um botão da coluna: id ('reset', 'partida', 'parada', 'emerg' ou '' para apagar) e quanto falta para apertar (0 a 1)
    mirarBotao,
    // espelho do óculos: pose = { id, p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes
    espelho(pose) {
      if (pose && !esp) { andar(false); espVolta = { pos: camera.position.clone(), alvo: controles.target.clone(), fov: camera.fov }; }
      if (!pose) { mirarBotao(''); if (esp && espVolta) { camera.position.copy(espVolta.pos); controles.target.copy(espVolta.alvo); camera.fov = espVolta.fov; camera.updateProjectionMatrix(); } esp = null; controles.enabled = !vr; if (!vr) controles.update(); return; }
      const novo = !esp; esp = { id: pose.id || '', p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70), corpo: pose.corpo !== false };
      mirarBotao(pose.botao || '', pose.prog || 0);
      controles.enabled = false; if (novo) { anim = null; camera.position.copy(esp.p); camera.quaternion.copy(esp.q); }
    },
    espelhando: () => !!esp,
  };
}
