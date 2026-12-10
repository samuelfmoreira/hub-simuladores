// Estúdio do sensor: o sensor fora da bancada, sozinho, como numa foto de catálogo que dá para girar e aproximar.
// Fundo infinito, luz de estúdio com sombra suave, escala real (régua de aço ao lado), nomes das partes, medidas da
// folha de dados e o cabo aberto mostrando a cor de cada fio. Usa os mesmos modelos da bancada (sensores3d.js) e os
// LEDs acompanham a estação quando o sensor está instalado; fora da bancada, mostra o sensor alimentado e sem peça.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { criarKit } from './kit3d.js';
import { criarRender } from './render3d.js';
import { ligarAlcas } from './alcas3d.js';

const COR_FIO = { bn: 0x6b3f1d, bu: 0x1b55a8, bk: 0x17181a, wh: 0xe9e9e4, ebn: 0x6b3f1d, ebu: 0x1b55a8 };
const DIM = { caixa: [0.09, 0.07, 0.07], bloco: [0.07, 0.05, 0.05], cilindro: [0.06, 0.05, 0.06], garrafa: [0.065, 0.175, 0.065] };   // comprimento, altura, profundidade (iguais aos da bancada)
const mm = (v) => String(Math.round(v * 10000) / 10).replace('.', ',') + ' mm';

export function criarVisorSensor(host, F) {
  const FUNDO = 0xc3c7c5;
  const cena = new THREE.Scene(); cena.background = new THREE.Color(FUNDO);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.002, 12);
  const R = criarRender(host, cena, camera, { perto: 0.002, alvo: () => controles.target, exposicao: 0.95, raioAO: 0.012, forcaAO: 0.95, aoRestaurar: () => K.ambiente(R.renderer, cena) });
  let ativoAte = performance.now() + 4000, chaveEstado = '', chaveT2 = ''; const acordar = (ms = 1200) => { ativoAte = Math.max(ativoAte, performance.now() + ms); };
  const rotulos = new CSS2DRenderer(); rotulos.domElement.className = 'p3d-labels'; host.appendChild(rotulos.domElement);
  const controles = new OrbitControls(camera, R.renderer.domElement); controles.enableDamping = true; controles.minDistance = 0.025; controles.maxDistance = 3.4; controles.maxPolarAngle = Math.PI * 0.497; controles.autoRotate = true; controles.autoRotateSpeed = 0.9;
  R.renderer.domElement.addEventListener('pointerdown', () => { controles.autoRotate = false; alvoCam = null; seguindoTeste = false; if (aoParar) aoParar(); }, true);      // na captura: vale também quando o clique pega um controle, o kit ou a fonte
  const K = criarKit(cena); K.ambiente(R.renderer, cena);
  const { M, cil, caixa, caixaR, tubo, textura } = K;
  // luz de estúdio: principal com sombra, preenchimento e contraluz
  cena.add(new THREE.HemisphereLight(0xffffff, 0x8f9490, 0.35));
  const chave = new THREE.DirectionalLight(0xfff4e6, 2.3); chave.position.set(0.28, 0.6, 0.38); chave.castShadow = true; chave.shadow.mapSize.set(2048, 2048); Object.assign(chave.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 0.05, far: 3 }); chave.shadow.bias = -0.0002; chave.shadow.normalBias = 0.0015; chave.shadow.radius = 5; cena.add(chave);
  const enche = new THREE.DirectionalLight(0xe6efff, 0.55); enche.position.set(-0.5, 0.3, 0.25); cena.add(enche);
  const contra = new THREE.DirectionalLight(0xffffff, 0.9); contra.position.set(-0.1, 0.45, -0.6); cena.add(contra);
  // bancada de teste: mesa de 1,3 x 0,9 m com manta antiestática; tudo fica em cima dela (o tampo está em y = 0) e o piso fica 0,9 m abaixo
  const MESA = { x0: -0.5, x1: 0.8, z0: -0.6, z1: 0.3 };
  const ZB = MESA.z1 - 0.03, TOMADA = [0.232, 0.078, ZB - 0.045];                       // plano do painel perfurado atrás da mesa; tomada onde a fonte é ligada
  { const piso = new THREE.Group(); cena.add(piso);
    const cx = (MESA.x0 + MESA.x1) / 2, cz = (MESA.z0 + MESA.z1) / 2, lx = MESA.x1 - MESA.x0, lz = MESA.z1 - MESA.z0;
    const manta = textura((g, W, H) => { g.fillStyle = '#b9c2c0'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5000; i++) { const v = Math.random() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.035})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); } }, 256, 256, [6, 4]);
    const tp = caixa(lx - 0.04, 0.004, lz - 0.04, new THREE.MeshStandardMaterial({ map: manta, roughness: 0.85 }), cx, -0.002, cz, cena); tp.castShadow = false;
    const m1 = caixa(lx, 0.034, lz, M(0xd8d3c6, { roughness: 0.6 }), cx, -0.0195, cz, cena); m1.receiveShadow = true; caixa(lx + 0.004, 0.03, lz + 0.004, M(0x8f8a7c, { roughness: 0.6 }), cx, -0.021, cz, cena);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.perfil(0.04, 0.04, 0.862, 'y', cx + sx * (lx / 2 - 0.06), -0.036 - 0.431, cz + sz * (lz / 2 - 0.06), cena); cil(0.024, 0.014, K.mat.borracha, cx + sx * (lx / 2 - 0.06), -0.893, cz + sz * (lz / 2 - 0.06), 'y', cena, 20); }
    for (const sz of [-1, 1]) K.perfil(0.04, 0.04, lx - 0.16, 'x', cx, -0.076, cz + sz * (lz / 2 - 0.06), cena); for (const sx of [-1, 1]) { K.perfil(0.04, 0.04, lz - 0.16, 'z', cx + sx * (lx / 2 - 0.06), -0.076, cz, cena); K.perfil(0.04, 0.04, lz - 0.16, 'z', cx + sx * (lx / 2 - 0.06), -0.7, cz, cena); }
    cena.traverse((o) => { if (o.isMesh && o.castShadow !== false) o.receiveShadow = true; });
    // ------------------------------------------------------------ a oficina em volta: é uma bancada de teste de sensores, não um fundo de estúdio
    const amb = new THREE.Group(); cena.add(amb); const XP = MESA.x0 - 0.07, ZP = MESA.z1 + 0.05, PI = Math.PI;
    const plano = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; amb.add(o); return o; };
    const reboco = new THREE.MeshStandardMaterial({ color: 0xe7e5dd, roughness: 0.95 }), cinza = M(0x5f6468, { roughness: 0.7 }), plast = (c) => M(c, { roughness: 0.5 });
    const epoxi = textura((g, W, H) => { g.fillStyle = '#9aa0a1'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 90; g.fillStyle = `rgba(${v},${v},${v},0.16)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); } }, 256, 256, [10, 10]);
    plano(5, 5, new THREE.MeshStandardMaterial({ map: epoxi, roughness: 0.55 }), XP + 2.5, -0.9, ZP - 2.5, 0, -PI / 2);                          // piso de epóxi
    plano(5, 3.1, reboco, XP + 2.5, 0.65, ZP, PI); plano(5, 3.1, reboco, XP, 0.65, ZP - 2.5, PI / 2);                                              // parede do fundo e parede lateral
    caixa(5, 0.09, 0.012, cinza, XP + 2.5, -0.855, ZP - 0.006, amb); caixa(0.012, 0.09, 5, cinza, XP + 0.006, -0.855, ZP - 2.5, amb);              // rodapé
    plano(1.3, 0.95, new THREE.MeshBasicMaterial({ color: 0xe9f1f6 }), XP + 0.004, 0.75, ZP - 1.75, PI / 2).receiveShadow = false;               // janela na parede lateral
    for (const [w, h, y, z] of [[1.38, 0.04, 1.245, ZP - 1.75], [1.38, 0.04, 0.255, ZP - 1.75], [0.04, 1.0, 0.75, ZP - 1.08], [0.04, 1.0, 0.75, ZP - 2.42], [0.025, 1.0, 0.75, ZP - 1.75]]) caixa(0.03, h, w, M(0xf4f4f0, { roughness: 0.5 }), XP + 0.015, y, z, amb);
    // montantes, painel perfurado e prateleira presos na mesa
    for (const sx of [-1, 1]) K.perfil(0.04, 0.04, 0.8, 'y', cx + sx * (lx / 2 - 0.06), 0.4, ZB, amb);
    const furado = textura((g, W, H) => { g.fillStyle = '#d3d6d2'; g.fillRect(0, 0, W, H); g.fillStyle = '#6f7572'; g.beginPath(); g.arc(W / 2, H / 2, W * 0.13, 0, 7); g.fill(); }, 32, 32, [44, 20]);
    caixa(lx - 0.16, 0.5, 0.006, new THREE.MeshStandardMaterial({ map: furado, roughness: 0.8 }), cx, 0.4, ZB, amb);
    caixa(lx - 0.04, 0.022, 0.24, M(0xd8d3c6, { roughness: 0.6 }), cx, 0.72, ZB - 0.09, amb).castShadow = true;
    K.plaqueta(K.rotuloTex([['BANCADA DE TESTE  ·  SENSORES', 0.6]], 0.34, 0.018, '#16181a', '#f4f4ee'), 0.34, 0.018, cx, 0.72, ZB - 0.2105, amb, PI);
    caixa(0.9, 0.014, 0.034, K.mat.zinco, cx, 0.702, ZB - 0.15, amb); caixa(0.86, 0.003, 0.024, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.6 }), cx, 0.694, ZB - 0.15, amb);    // luminária de LED embaixo da prateleira
    { const luz = new THREE.PointLight(0xfff2dc, 0.35, 1.6, 1.6); luz.position.set(cx, 0.6, ZB - 0.2); amb.add(luz); }
    // régua de tomadas (2P+T) com chave
    caixaR(0.44, 0.052, 0.036, 0.006, M(0xecece6, { roughness: 0.45 }), 0.34, TOMADA[1], ZB - 0.021, amb);
    K.plaqueta(textura((g, W, H) => { g.fillStyle = '#ecece6'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const x = W * (0.09 + i * 0.165); g.fillStyle = '#d8d8d0'; g.beginPath(); g.roundRect(x - 34, H / 2 - 30, 68, 60, 18); g.fill(); g.fillStyle = '#3a3d40'; for (const [dx, dy] of [[-15, 0], [15, 0], [0, 9]]) { g.beginPath(); g.arc(x + dx, H / 2 + dy, 5, 0, 7); g.fill(); } }
      g.fillStyle = '#c62828'; g.beginPath(); g.roundRect(W * 0.9, H / 2 - 22, 50, 44, 6); g.fill(); g.fillStyle = '#f4d0d0'; g.font = '700 22px Arial'; g.textAlign = 'center'; g.fillText('I', W * 0.9 + 25, H / 2 + 8); }, 640, 76), 0.43, 0.05, 0.34, TOMADA[1], ZB - 0.0393, amb, PI);
    // ferramentas no painel: chaves de fenda, rolo de cabo e a tabela de cores dos fios
    [[0xc62828, 0.1], [0x1565ad, 0.085], [0xf2b01e, 0.07]].forEach(([cor, haste], i) => { const x = -0.36 + i * 0.05; cil(0.011, 0.085, plast(cor), x, 0.53, ZB - 0.018, 'y', amb, 14); cil(0.0028, haste, K.mat.inox, x, 0.4875 - haste / 2, ZB - 0.018, 'y', amb, 8); caixa(0.03, 0.004, 0.022, K.mat.zinco, x, 0.484, ZB - 0.012, amb); });
    { const rolo = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.011, 8, 28), M(0x1b1d1f, { roughness: 0.55 })); rolo.position.set(-0.08, 0.47, ZB - 0.017); amb.add(rolo); cil(0.004, 0.03, K.mat.zinco, -0.08, 0.528, ZB - 0.015, 'z', amb, 8); }
    K.plaqueta(textura((g, W, H) => { g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181a'; g.font = '700 30px Arial'; g.fillText('CORES DOS FIOS DO SENSOR', 24, 46); g.font = '18px Arial'; g.fillText('IEC 60947-5-2  ·  sensores de 3 e 4 fios em corrente contínua', 24, 74);
      [['#6b3f1d', 'MARROM', '+V (10 a 30 V DC)'], ['#1b55a8', 'AZUL', '0 V'], ['#17181a', 'PRETO', 'saída'], ['#e9e9e4', 'BRANCO', '2ª saída ou função']].forEach(([c, n, f], i) => { const y = 112 + i * 56; g.fillStyle = c; g.strokeStyle = '#8a8d8a'; g.lineWidth = 2; g.beginPath(); g.roundRect(24, y, 110, 34, 17); g.fill(); g.stroke(); g.fillStyle = '#16181a'; g.font = '700 26px Arial'; g.fillText(n, 154, y + 27); g.font = '24px Arial'; g.fillText(f, 300, y + 27); }); }, 640, 350), 0.3, 0.164, 0.55, 0.42, ZB - 0.0034, amb, PI);
    // em cima da prateleira: gavetas de peças, carretel e a caixa de um sensor
    [0x1565ad, 0x1565ad, 0xc62828, 0xf2b01e].forEach((cor, i) => { const x = -0.38 + i * 0.118; caixaR(0.106, 0.075, 0.13, 0.006, plast(cor), x, 0.7685, ZB - 0.09, amb); caixa(0.07, 0.022, 0.002, M(0xf4f4ee, { roughness: 0.7 }), x, 0.775, ZB - 0.1555, amb); });
    cil(0.062, 0.006, plast(0x2a2d31), 0.2, 0.793, ZB - 0.055, 'z', amb, 28); cil(0.062, 0.006, plast(0x2a2d31), 0.2, 0.793, ZB - 0.125, 'z', amb, 28); cil(0.045, 0.064, plast(0xd26a1a), 0.2, 0.793, ZB - 0.09, 'z', amb, 24);
    caixa(0.2, 0.11, 0.14, M(0xffffff, { map: K.tex.papelao, roughness: 0.92 }), 0.52, 0.786, ZB - 0.09, amb);
    // na ponta esquerda da mesa: multímetro, chave de precisão (para o trimpot) e bandeja de peças
    caixaR(0.078, 0.034, 0.156, 0.01, plast(0xf0b414), -0.4, 0.017, 0.04, amb).castShadow = true; caixa(0.064, 0.002, 0.14, plast(0x1b1d20), -0.4, 0.0345, 0.04, amb); caixa(0.05, 0.0015, 0.032, M(0xb9c4ae, { roughness: 0.3 }), -0.4, 0.036, 0.09, amb); cil(0.019, 0.006, plast(0x2b2e33), -0.4, 0.037, 0.03, 'y', amb, 24);
    cil(0.0045, 0.075, plast(0x1565ad), -0.33, 0.0045, -0.2, 'z', amb, 12).castShadow = true; cil(0.0012, 0.05, K.mat.inox, -0.33, 0.0045, -0.2625, 'z', amb, 8);
    caixaR(0.13, 0.014, 0.09, 0.004, plast(0x2d6fb0), -0.39, 0.007, -0.36, amb).castShadow = true; for (const [x, z] of [[-0.42, -0.37], [-0.38, -0.345], [-0.36, -0.375]]) cil(0.009, 0.006, K.mat.zinco, x, 0.012, z, 'y', amb, 6);
    amb.traverse((o) => { if (o.isMesh) { o.receiveShadow = !(o.material && o.material.isMeshBasicMaterial); o.matrixAutoUpdate = false; o.updateMatrix(); } }); }
  // régua de aço de 150 mm deitada ao lado, para dar a escala
  const regua = new THREE.Group(); cena.add(regua);
  { const t = textura((g, W, H) => { g.fillStyle = '#c9ccce'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181a'; for (let i = 0; i <= 150; i++) { const x = 8 + i * 8, alt = i % 10 === 0 ? H * 0.55 : i % 5 === 0 ? H * 0.4 : H * 0.26; g.fillRect(x, 0, 1.4, alt); if (i % 10 === 0) { g.font = '700 22px Arial'; g.textAlign = 'center'; g.fillText(String(i / 10), x, H * 0.82); } } g.font = '14px Arial'; g.textAlign = 'left'; g.fillText('cm', 8 + 151 * 8, H * 0.82); }, 1232, 96);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.0006, 0.012), [M(0xbfc3c6, { metalness: 0.9, roughness: 0.3 }), M(0xbfc3c6, { metalness: 0.9, roughness: 0.3 }), new THREE.MeshStandardMaterial({ map: t, metalness: 0.7, roughness: 0.35 }), M(0xbfc3c6), M(0xbfc3c6), M(0xbfc3c6)]); r.position.set(0, 0.0003, 0); r.castShadow = true; r.receiveShadow = true; regua.add(r); }
  // grupo = kit do sensor (sensor, suporte, cabo, refletor ou emissor): anda inteiro pela mesa. gBase = fonte, lâmpada e os fios soltos.
  const KIT0 = [0.06, 0], BASE0 = [-0.22, 0.11], grupo = new THREE.Group(), gBase = new THREE.Group(); grupo.position.set(KIT0[0], 0, KIT0[1]); cena.add(grupo, gBase);
  const chapa = M(0xd6d9db, { metalness: 0.88, roughness: 0.36, map: K.escovado('#dfe1e2', [1, 2]) });
  let atual = null, leds = {}, amp = null, ledsEm = null, marcas = [], cotas = [], verNomes = true, verMedidas = true, aoParar = null, sensor = null, alvoCam = null, corpoAtual = null, unidade = null, cabosKit = [], zAlvo = -0.14;

  function rotulo(texto, classe, pos, pai) { const d = document.createElement('div'); d.className = classe; d.textContent = texto; const o = new CSS2DObject(d); o.position.copy(pos); pai.add(o); return o; }
  function linha(pts, cor, pai) { const o = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: 0.75 })); pai.add(o); return o; }
  /** Nome de uma parte: a etiqueta sai para fora do corpo, na direção do ponto, e as vizinhas se espalham em leque. */
  function marcar(texto, pos, pai, i, total = 6) {
    const p = new THREE.Vector3(...pos), c = pai.userData.dims ? new THREE.Vector3(...pai.userData.dims.centro) : new THREE.Vector3(0, -0.01, 0);
    const fora = p.clone().sub(c); if (fora.length() < 0.0005) fora.set(0, 0.4, -1); fora.normalize();
    const lado = new THREE.Vector3(-fora.z, 0, fora.x); if (lado.length() < 0.2) lado.set(1, 0, 0); lado.normalize();
    const alvo = p.clone().addScaledVector(fora, 0.016 + (i % 3) * 0.006).addScaledVector(lado, ((i % 5) - 2) * 0.009).add(new THREE.Vector3(0, fora.y > 0.5 ? 0.004 + (i % 4) * 0.006 : fora.y < -0.5 ? -0.004 : (i % 2) * 0.006, 0));
    const ponto = new THREE.Mesh(new THREE.SphereGeometry(0.0005, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe8a200 })); ponto.position.copy(p); pai.add(ponto);
    marcas.push(rotulo(texto, 'marca3d', alvo, pai), linha([p, alvo], 0x1c2023, pai), ponto);
  }
  /** Cota com traços nas pontas e o valor no meio. */
  function cota(a, b, texto, pai, desloc) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3(...desloc), A2 = A.clone().add(d), B2 = B.clone().add(d), e = d.clone().multiplyScalar(0.25);
    cotas.push(linha([A2, B2], 0x0b57b0, pai), linha([A, A2.clone().add(e)], 0x0b57b0, pai), linha([B, B2.clone().add(e)], 0x0b57b0, pai), rotulo(texto, 'cota3d', A2.clone().add(B2).multiplyScalar(0.5).add(e), pai));
  }
  function medidas(obj) {
    const D = obj.userData.dims; if (!D) return; const [cx, cy, cz] = D.centro, w = D.w / 2, h = D.h / 2, d = D.d / 2;
    if (D.redondo) { cota([cx - w, cy, cz - d], [cx + w, cy, cz - d], `${D.redondo}  (Ø ${mm(D.w)})`, obj, [0, h + 0.01, 0]); cota([cx, cy - h, cz - d], [cx, cy - h, cz + d], mm(D.d), obj, [w + 0.008, 0, 0]); return; }
    cota([cx - w, cy + h, cz - d], [cx + w, cy + h, cz - d], mm(D.w), obj, [0, 0.009, 0]);
    cota([cx + w, cy - h, cz - d], [cx + w, cy + h, cz - d], mm(D.h), obj, [0.009, 0, 0]);
    cota([cx - w, cy - h, cz - d], [cx - w, cy - h, cz + d], mm(D.d), obj, [-0.009, 0, 0]);
  }
  /** Suporte de fixação como na máquina: cantoneira de inox presa nos furos (corpos retangulares) ou chapa entre as duas porcas (corpos roscados). */
  function suporte(obj, alt) {
    const D = obj.userData.dims, inox = chapa, z0 = obj.position.z, sz = Math.cos(obj.rotation.y), zw = (z) => z0 + sz * z, xw = (x) => sz * x;
    if (D.furos) {
      const xp = xw(-(D.w / 2 + 0.001)), zf = zw(D.furos.z), topo = alt + D.furos.y + 0.006, larg = D.furos.r * 2 + 0.01;
      caixaR(0.002, topo, larg, 0.0008, inox, xp, topo / 2, zf, grupo); caixaR(0.034, 0.002, larg + 0.012, 0.0008, inox, xp - sz * 0.016, 0.001, zf, grupo);
      for (const s2 of [-1, 1]) { const y = alt + s2 * D.furos.y;
        cil(D.furos.r, 0.0014, inox, xw(D.w / 2 + 0.0007), y, zf, 'x', grupo, 20); caixa(0.0003, D.furos.r * 1.2, 0.0005, M(0x1c1e20), xw(D.w / 2 + 0.0014), y, zf, grupo); caixa(0.0003, 0.0005, D.furos.r * 1.2, M(0x1c1e20), xw(D.w / 2 + 0.0014), y, zf, grupo);
        cil(D.furos.r * 1.05, 0.002, inox, xp - sz * 0.002, y, zf, 'x', grupo, 6); cil(0.0035, 0.0012, inox, xp - sz * 0.016, 0.0026, zf + s2 * (larg / 2 - 0.001), 'y', grupo, 16); }
    } else if (D.placa) {
      const zp = zw(D.placa), larg = D.w * 1.9 + 0.012, topo = alt + D.h * 0.95 + 0.004;
      caixaR(larg, topo, 0.003, 0.001, inox, 0, topo / 2, zp, grupo); caixaR(larg, 0.003, 0.03, 0.001, inox, 0, 0.0015, zp + sz * 0.0135, grupo);
      for (const s2 of [-1, 1]) cil(0.0035, 0.0012, inox, s2 * (larg / 2 - 0.006), 0.0036, zp + sz * 0.02, 'y', grupo, 16);
    } else {                                                                         // corpo liso: abraçadeira sobre uma coluna
      const zp = zw(D.abracadeira || D.d / 2);
      cil(0.004, alt - D.h / 2, inox, 0, (alt - D.h / 2) / 2, zp, 'y', grupo, 16); cil(0.024, 0.004, M(0x1c1e20, { roughness: 0.35 }), 0, 0.002, zp, 'y', grupo, 40);
      const a = new THREE.Mesh(new THREE.TorusGeometry(D.w / 2 + 0.0012, 0.0012, 8, 48), inox); a.position.set(0, alt, zp); a.scale.z = 6; grupo.add(a); caixa(0.008, 0.008, 0.012, inox, 0, alt - D.h / 2 - 0.004, zp, grupo);
    }
  }
  /** De que lado do sensor está a fonte: o cabo sai por trás e vira para lá, para os fios nunca passarem embaixo do sensor nem do objeto. */
  const ladoBase = () => (unidade && unidade.g.position.x > grupo.position.x ? 1 : -1);
  /** Cabo do sensor até a mesa, numa curva só, com a ponta aberta: um fio de cada cor, com a função escrita. */
  function pontaDoCabo(obj, fios) { if (obj.userData.saidaCabo && fios.length) cabosKit.push({ obj, fios, malha: null }); }
  function refazerCabos() {
    if (!unidade) unidade = unidadeDeTeste(); const sx = ladoBase(); unidade.cabos = []; unidade.sx = sx;
    for (const c of cabosKit) {
      const obj = c.obj, f = obj.userData.saidaCabo, r = f.r, D = obj.userData.dims; if (c.malha) { grupo.remove(c.malha); c.malha.geometry.dispose(); }
      obj.updateMatrix(); const P0 = new THREE.Vector3(...f.p).applyMatrix4(obj.matrix), d = new THREE.Vector3(...f.d).transformDirection(obj.matrix), tras = Math.cos(obj.rotation.y) >= 0 ? 1 : -1, x0 = P0.x, desce = d.y < -0.5;
      const P1 = P0.clone().addScaledVector(d, 0.014), alcance = sx > 0 && x0 > 0.04 ? 0.045 : 0.1; let P2, z3;
      if (desce) { P2 = new THREE.Vector3(x0 + sx * 0.001, Math.max(r, r + (P1.y - r) * 0.4), P0.z + tras * 0.01); z3 = obj.position.z + tras * (D.d + 0.014); }
      else { P2 = P1.clone().addScaledVector(d, 0.014); P2.y = Math.max(r, r + (P1.y - r) * 0.5); P2.x += sx * 0.003; z3 = P2.z + tras * 0.012; }
      const P = (x, z) => new THREE.Vector3(x, r, z), fim = P(x0 + sx * alcance, z3 + tras * 0.016), pts = [P0, P1, P2, P(x0 + sx * alcance * 0.14, z3), P(x0 + sx * alcance * 0.42, z3 + tras * 0.012), P(x0 + sx * alcance * 0.75, z3 + tras * 0.016), fim];
      c.malha = tubo(pts.map((q) => [q.x, q.y, q.z]), r, K.matSensor.pvc, grupo, 12); c.malha.receiveShadow = true;
      unidade.cabos.push({ fim, fios: c.fios, r });
    }
  }
  /** Fios maleáveis entre as pontas dos cabos e os bornes da fonte e da lâmpada. Refeitos quando a base é arrastada. */
  function refazerFios() {
    const U = unidade; if (!U) return; if (U.sx !== ladoBase() || U.cabos.length !== cabosKit.length) refazerCabos(); const g0 = U.g.position, k0 = grupo.position, npn = sensor.saida === 'NPN';
    U.gFios.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); U.gFios.clear(); for (const m of U.rotulos) { m.element.remove(); gBase.remove(m); const k = marcas.indexOf(m); if (k >= 0) marcas.splice(k, 1); } U.rotulos = []; U.usados = {};
    const P = (l, nome) => { const v = new THREE.Vector3(g0.x + l[0], l[1], g0.z + l[2]); v.nome = nome; return v; }, etiqueta = (t, pos) => { const m = rotulo(t, 'marca3d condutor', pos, gBase); m.visible = verNomes; marcas.push(m); U.rotulos.push(m); };
    const mais = P(U.L.mais, 'mais'), menos = P(U.L.menos, 'menos'), lamp1 = P(U.L.lamp1, 'l1'), lamp2 = P(U.L.lamp2, 'l2'); let n = 0;
    /** Caminho do fio: vai pelo tampo da mesa até a beirada da base, SOBE na chapa (4 mm) e corre por cima dela até o borne. Nunca passa por baixo da base. */
    const YM = 0.0012, YB = 0.0052, FR = g0.z - 0.112;                                // altura do fio na mesa, altura em cima da chapa, beirada da frente da chapa
    const caminho = (de, a, k) => { const pts = [[de.x, de.y, de.z]], zs = g0.z - 0.098 + (k % 5) * 0.0045;
      if (de.z < FR - 0.004) { const xe = Math.max(g0.x - 0.08, Math.min(g0.x + 0.08, de.x + (a.x - de.x) * 0.5)); pts.push([(de.x + xe) / 2, YM, (de.z + FR - 0.02) / 2 - 0.004 * (k % 3)], [xe, YM, FR - 0.016], [xe, YB, FR + 0.007]); }
      else { const lx = de.x < g0.x ? -1 : 1; if (Math.abs(de.x - g0.x) < 0.1) pts.push([g0.x + lx * 0.116, YM, de.z]);                                            // ponta atrás da base: dá a volta pelo lado
        pts.push([g0.x + lx * 0.112, YM, zs - 0.004], [g0.x + lx * 0.097, YM + 0.001, zs], [g0.x + lx * 0.083, YB, zs]); }
      pts.push([a.x, YB, Math.min(zs + 0.004, a.z - 0.016)]); if (a.z - zs > 0.05) pts.push([a.x, YB, a.z - 0.016]); pts.push([a.x, a.y - 0.011, a.z - 0.004], [a.x, a.y, a.z]); return pts; };
    for (const c0 of U.cabos) { const c = { r: c0.r, fim: c0.fim.clone().add(k0) }; c0.fios.forEach((fio) => {
      const cor = M(COR_FIO[fio.t] || 0x777777, { roughness: 0.42 }), alvo = /bn$/.test(fio.t) ? mais : /bu$/.test(fio.t) ? menos : fio.t === 'bk' ? lamp1 : null, de = new THREE.Vector3(c.fim.x - U.sx * 0.004, c.r, c.fim.z);
      if (!alvo) {                                                                   // segunda saída (fio branco): fica isolada, sem uso no teste
        const q = c.fim.clone().add(new THREE.Vector3(U.sx * 0.022, 0, -0.03)); tubo([[de.x, de.y, de.z], [c.fim.x + U.sx * 0.012, c.r * 0.7, c.fim.z - 0.008], [q.x, 0.0009, q.z]], 0.0007, cor, U.gFios, 8);
        cil(0.0012, 0.006, M(0x16181a, { roughness: 0.5 }), q.x, 0.0012, q.z, 'x', U.gFios, 10); etiqueta(`${fio.cor}: ${fio.fn} (isolado)`, q.clone().setY(0.012)); return;
      }
      const a = alvo.clone(), k = n++; a.x += (U.usados[alvo.nome] = (U.usados[alvo.nome] || 0) + 1) * 0.0016 - 0.0016;
      const pts = caminho(de, a, k); tubo(pts, 0.0007, cor, U.gFios, 14); cil(0.00095, 0.004, cor, a.x, a.y - 0.004, a.z, 'y', U.gFios, 10);
      const m = pts[Math.floor(pts.length / 2) - 1]; etiqueta(`${fio.cor}: ${fio.fn}`, new THREE.Vector3(m[0], 0.011, m[2]));
    }); }
    if (U.cabos.some((c) => c.fios.some((f) => f.t === 'bk'))) {                     // a lâmpada fecha o circuito: no 0 V com sensor PNP, no +24 V com NPN
      const b = (npn ? mais : menos).clone(), a = lamp2; b.x += npn ? 0.0032 : -0.0032;
      tubo([[a.x, a.y, a.z], [a.x, a.y - 0.016, a.z - 0.008], [a.x - 0.004, YB, a.z - 0.03], [(a.x + b.x) / 2, YB, b.z - 0.03], [b.x, YB, b.z - 0.016], [b.x, b.y - 0.011, b.z - 0.004], [b.x, b.y, b.z]], 0.0007, M(npn ? 0xb5281e : 0x1b55a8, { roughness: 0.42 }), U.gFios, 10);
      etiqueta(npn ? 'NPN: a lâmpada volta para o +24 V' : 'a lâmpada volta para o 0 V', new THREE.Vector3((a.x + b.x) / 2, 0.014, b.z - 0.024));
    }
    { const x = g0.x - 0.04, z = g0.z, tz = TOMADA[2], preto = M(0x16181a, { roughness: 0.5 });                                         // cabo de força: sai de cima da fonte, desce por trás da chapa e vai até a régua de tomadas
      tubo([[x, 0.137, z + 0.02], [x, 0.168, z + 0.045], [x + 0.004, 0.13, z + 0.072], [x + 0.01, 0.012, z + 0.085], [x + 0.02, 0.0034, Math.max(z + 0.095, tz - 0.05)], [(x + TOMADA[0]) / 2, 0.0034, tz - 0.026], [TOMADA[0], 0.004, tz - 0.035], [TOMADA[0], TOMADA[1] - 0.03, tz - 0.022], [TOMADA[0], TOMADA[1], tz - 0.012]], 0.003, preto, U.gFios, 10);
      caixaR(0.034, 0.034, 0.024, 0.006, preto, TOMADA[0], TOMADA[1], tz - 0.006, U.gFios); }
    U.gFios.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  const posBase = BASE0.slice();                                                      // guardada ao trocar de modelo
  /** Bancada de teste: fonte 24 V DC de trilho (5 A, 40 x 125 x 113 mm) e lâmpada de teste H1 de 22 mm numa base que dá para arrastar. */
  function unidadeDeTeste() {
    const g = new THREE.Group(); g.position.set(posBase[0], 0, posBase[1]); /* atrás e ao lado do sensor: fora da linha de teste e sem tapar a câmera */ gBase.add(g); const gFios = new THREE.Group(); gBase.add(gFios);
    const escuro = M(0x2a2d31, { roughness: 0.5 }), fonteMat = M(0x56636f, { roughness: 0.6 }), preto = M(0x16181a, { roughness: 0.5 });
    caixa(0.18, 0.004, 0.18, escuro, 0, 0.002, -0.022, g); caixa(0.17, 0.16, 0.003, chapa, 0, 0.082, 0.0515, g); caixa(0.16, 0.035, 0.0075, K.mat.zinco, 0, 0.075, 0.0462, g);
    caixaR(0.045, 0.125, 0.108, 0.003, fonteMat, -0.04, 0.075, -0.011, g);
    const t = textura((c, W, H) => { c.fillStyle = '#56636f'; c.fillRect(0, 0, W, H); c.fillStyle = '#e4e9ed'; c.textAlign = 'center'; c.font = '700 40px Arial'; c.fillText('FONTE', W / 2, 100); c.font = '700 56px Arial'; c.fillText('24 V DC', W / 2, 185); c.font = '32px Arial'; c.fillText('5 A  ·  120 W', W / 2, 240);
      c.fillStyle = '#262d34'; c.fillRect(50, 330, 70, 40); c.fillStyle = '#e4e9ed'; c.textAlign = 'left'; c.font = '30px Arial'; c.fillText('DC OK', 140, 362); c.font = '26px Arial'; c.fillText('ENTRADA', 36, 500); c.fillText('100–240 V AC', 36, 536); c.fillText('50/60 Hz  1,4 A', 36, 572);
      c.globalAlpha = 0.5; c.fillRect(0, 860, W, 3); c.globalAlpha = 1; c.textAlign = 'center'; c.font = '26px Arial'; c.fillText('SAÍDA 24 V', W / 2, 905); c.font = '700 56px Arial'; c.fillText('+', 125, 965); c.fillText('−', 285, 965); }, 410, 1210);
    K.plaqueta(t, 0.041, 0.121, -0.04, 0.075, -0.0652, g, Math.PI).material.roughness = 0.6;
    caixaR(0.036, 0.013, 0.006, 0.001, preto, -0.04, 0.031, -0.0672, g);
    for (const x of [-0.032, -0.048]) { cil(0.003, 0.001, K.mat.zinco, x, 0.031, -0.0705, 'z', g, 14); caixa(0.004, 0.0006, 0.0004, preto, x, 0.031, -0.0711, g); }
    const ledF = K.led(0x35d04a, 0.0016, -0.028, 0.1005, -0.0656, g, 'barra'); ledF.scale.set(1.6, 1.5, 1);
    caixaR(0.042, 0.055, 0.04, 0.003, M(0xa4a9a6, { roughness: 0.5 }), 0.04, 0.075, 0.0245, g);
    cil(0.0138, 0.004, K.mat.inox, 0.04, 0.081, 0.003, 'z', g, 36); const matL = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, emissive: 0xffa21e, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.92 });
    cil(0.011, 0.012, matL, 0.04, 0.081, -0.0035, 'z', g, 36); cil(0.011, 0.0005, matL, 0.04, 0.081, -0.0097, 'z', g, 36);
    K.plaqueta(K.rotuloTex([['H1  SAÍDA', 0.6]], 0.03, 0.008, '#f4f4ee', '#16181a'), 0.03, 0.008, 0.04, 0.0615, 0.0043, g, Math.PI);
    caixaR(0.026, 0.008, 0.005, 0.001, preto, 0.04, 0.051, 0.003, g); for (const x of [0.033, 0.047]) cil(0.0022, 0.001, K.mat.zinco, x, 0.051, 0.0002, 'z', g, 12);
    const rot = [rotulo('Fonte 24 V DC · 5 A', 'marca3d titulo', new THREE.Vector3(-0.04, 0.153, -0.01), g), rotulo('H1: acende quando a saída liga', 'marca3d titulo', new THREE.Vector3(0.05, 0.118, 0.02), g)]; marcas.push(...rot);
    const inv = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const alvoF = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.127, 0.11), inv); alvoF.position.set(-0.04, 0.075, -0.011); alvoF.userData.alca = { tipo: 'fonte' }; g.add(alvoF);
    const pega = [new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.18), inv), new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.012), inv), new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.058, 0.044), inv)]; pega[0].position.set(0, 0.006, -0.022); pega[1].position.set(0, 0.082, 0.05); pega[2].position.set(0.04, 0.075, 0.0245); g.add(...pega);
    return { g, gFios, ledF, matL, alvoF, pega, cabos: [], rotulos: [], usados: {}, L: { mais: [-0.032, 0.0245, -0.0705], menos: [-0.048, 0.0245, -0.0705], lamp1: [0.047, 0.0465, 0.0005], lamp2: [0.033, 0.0465, 0.0005] } };
  }
  // ---------------------------------------------------------------- arrastar pela mesa: a base da fonte, o kit do sensor inteiro e o objeto de teste
  const raioB = new THREE.Raycaster(), mouseB = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pontoB = new THREE.Vector3(); let arrasto = null, sobreO = null;
  const passante = () => !!sensor && ['retro', 'barreira', 'fibra-barreira'].includes(sensor.tipo), prende = (x, a, b) => Math.max(a, Math.min(b, x));
  const miraB = (ev) => { const r = R.renderer.domElement.getBoundingClientRect(); mouseB.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raioB.setFromCamera(mouseB, camera); };
  const solidos = (g) => { const l = []; g.traverseVisible((o) => { if (o.isMesh && !o.userData.alca && !(o.material && o.material.depthWrite === false && !o.userData.pega)) l.push(o); }); return l; };
  /** O que está embaixo do mouse: 'base', 'objeto' ou 'kit' (o mais perto da câmera), com o ponto tocado. */
  function oQue() {
    if (!unidade) return null; const c = [];
    const ve = (lista, tipo) => { const h = raioB.intersectObjects(lista, false)[0]; if (h) c.push({ tipo, d: h.distance, p: h.point.clone(), o: h.object }); };
    ve(unidade.pega.concat(unidade.alvoF), 'base'); ve(solidos(grupo), 'kit'); if (gTeste.visible) ve(solidos(gTeste), 'objeto'); c.sort((a, b) => a.d - b.d); return c[0] || null;
  }
  /** Quanto o kit ocupa para a frente (objeto, refletor ou emissor) e para trás (cabo), a partir da face do sensor. */
  function ocupa() { const D = corpoAtual.userData.dims, f = passante() ? -zAlvo + (sensor.tipo === 'retro' ? 0.03 : D.d + 0.07) : dVis + 0.1; let t = D.d + 0.03; for (const c of unidade.cabos) t = Math.max(t, c.fim.z + 0.015); return { f, t }; }
  const folga = (lado) => 0.215 + (amp && lado > 0 ? 0.05 : 0);                       // distância mínima entre o centro da base e o do kit
  /** Põe o kit em (x, z) sem sair da mesa nem entrar na base. Se o mouse passa para o outro lado da fonte, o kit passa junto. */
  function porKit(x, z) {
    const { f, t } = ocupa(), b = unidade.g.position.x; x = prende(x, MESA.x0 + 0.34, MESA.x1 - 0.13); const lado = x >= b ? -1 : 1, L = folga(lado); if (Math.abs(x - b) < L) x = b - lado * L;
    if (x < MESA.x0 + 0.34 || x > MESA.x1 - 0.13) x = grupo.position.x; z = prende(z, MESA.z0 + 0.02 + f, Math.max(MESA.z0 + 0.02 + f, 0.195 - t)); grupo.position.set(x, 0, z); seguirKit();
  }
  function porBase(x, z) {
    const k = grupo.position.x; x = prende(x, MESA.x0 + 0.27, MESA.x1 - 0.11); const lado = x > k ? 1 : -1, L = folga(lado); if (Math.abs(x - k) < L) x = k + lado * L;
    if (x < MESA.x0 + 0.27 || x > MESA.x1 - 0.11) x = unidade.g.position.x; posBase[0] = x; posBase[1] = prende(z, MESA.z0 + 0.12, MESA.z1 - 0.19); unidade.g.position.set(x, 0, posBase[1]); seguirKit();
  }
  /** Tudo que acompanha o kit: objeto, régua e fios. */
  function seguirKit() { refazerFios(); gTeste.position.copy(grupo.position); const lx = amp ? -0.06 : -ladoBase() * 0.074; regua.position.set(grupo.position.x + lx, 0, grupo.position.z - 0.076); regua.rotation.y = Math.PI / 2; acordar(); }
  /** Volta tudo para o lugar de fábrica. */
  function arrumar() { posBase[0] = BASE0[0]; posBase[1] = BASE0[1]; if (unidade) unidade.g.position.set(BASE0[0], 0, BASE0[1]); porKit(KIT0[0], KIT0[1]); }
  function ligarArraste() {
    const dom = R.renderer.domElement;
    dom.addEventListener('pointerdown', (ev) => {
      if (!unidade || !corpoAtual || ev.button > 0) return; miraB(ev); const h = oQue(); if (!h) return; plano.constant = -h.p.y; const g = h.tipo === 'base' ? unidade.g : grupo;
      // pega por qualquer parte. Na fonte, clicar sem arrastar liga e desliga.
      arrasto = { tipo: h.tipo, dx: g.position.x - h.p.x, dz: g.position.z - h.p.z, p0: h.p, d0: dVis, ox: ob ? ob.x : 0, x0: ev.clientX, y0: ev.clientY, moveu: false, fonte: h.o === unidade.alvoF, dentro: true };
      controles.enabled = false; ev.stopImmediatePropagation(); dom.style.cursor = 'grabbing';
    }, true);
    dom.addEventListener('pointermove', (ev) => { if (arrasto || !unidade) return; if (dom.style.cursor === 'pointer') { sobreO = null; return; } miraB(ev); const h = oQue(); sobreO = h ? h.tipo : null; if (h) dom.style.cursor = 'grab'; });
    dom.addEventListener('pointerleave', () => { if (!arrasto) { sobreO = null; dom.style.cursor = ''; } });
    window.addEventListener('pointermove', (ev) => {
      if (!arrasto || !unidade) return; const A = arrasto; if (!A.moveu && Math.hypot(ev.clientX - A.x0, ev.clientY - A.y0) < 5) return; A.moveu = true;
      miraB(ev); if (!raioB.ray.intersectPlane(plano, pontoB)) return;
      if (A.tipo === 'base') porBase(pontoB.x + A.dx, pontoB.z + A.dz); else if (A.tipo === 'kit') porKit(pontoB.x + A.dx, pontoB.z + A.dz);
      else {                                                                          // objeto: para a frente e para trás muda a distância; para o lado, sai da frente do sensor
        if (!passante()) { const fx = sensor.faixa, mm2 = prende((A.d0 - (pontoB.z - A.p0.z)) * 1000, fx.min, Math.min(fx.max, 350)), val = Math.round(mm2 / fx.passo) * fx.passo; if (val !== A.ult) { A.ult = val; if (enviarTeste) enviarTeste({ cmd: 'ajuste', campo: 'dist', valor: val }); } }
        if (ob) { ob.x = prende(A.ox + pontoB.x - A.p0.x, -0.13, 0.13); const dentro = Math.abs(ob.x) < ob.u.c / 2; if (dentro !== A.dentro) { A.dentro = dentro; if (enviarTeste) enviarTeste(dentro ? { cmd: 'pecaTeste', mat: ob.id } : { cmd: 'tirarPecaDe' }); } }
        acordar();
      }
    });
    window.addEventListener('pointerup', () => { if (!arrasto) return; const A = arrasto; arrasto = null; controles.enabled = true; dom.style.cursor = ''; if (!A.moveu && A.fonte && enviarTeste) enviarTeste({ cmd: 'fonteAlternar' }); if (A.tipo === 'objeto' && ob && A.moveu) { ob.desde = performance.now(); if (!A.dentro) { ob.fase = 'sai'; ob.t = 0; ob.avisou = true; prox = null; } } acordar(); });
  }

  /** Câmeras prontas do estúdio. */
  const quadros = {};
  const quadroFios = () => { const f = unidade.g.position; return [new THREE.Vector3(f.x - 0.02, 0.34, f.z - 0.66), new THREE.Vector3((f.x * 1.6 + grupo.position.x) / 2.6, 0.05, f.z - 0.02)]; };
  const quadroConjunto = () => { const c = new THREE.Box3().setFromObject(grupo).union(new THREE.Box3().setFromObject(unidade.g)), m = c.getCenter(new THREE.Vector3()), t = c.getSize(new THREE.Vector3()).length(); if (gTeste.visible) m.z -= 0.03; return [m.clone().add(new THREE.Vector3(0.42, 0.5, -0.95).multiplyScalar(t * 1.1 * Math.max(1, 1.45 / camera.aspect))), m]; };
  function vista(nome) { acordar(2500); seguindoTeste = nome === 'teste'; if (unidade) { quadros.fios = quadroFios(); quadros.conjunto = quadroConjunto(); } let q = quadros[nome]; if (!q) return; if (['teste', 'sensor', 'frente', 'ajuste'].includes(nome)) q = q.map((p) => p.clone().add(grupo.position)); controles.autoRotate = false; if (aoParar) aoParar(); alvoCam = { p: q[0].clone(), t: q[1].clone(), k: 0 }; }

  /** Mostra um modelo do catálogo. */
  function mostrar(s) {
    acordar(3000);
    if (atual === s.id) return; atual = s.id; sensor = s; unidade = null;
    for (const m of marcas.concat(cotas)) if (m.isCSS2DObject) m.element.remove();
    for (const g of [grupo, gBase]) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); g.clear(); } marcas = []; cotas = []; amp = null; ledsEm = null; cabosKit = []; arrasto = null; zAlvo = s.tipo === 'fibra-barreira' ? -0.12 : -0.14;
    const alt = s.corpo === 'w16' ? 0.115 : s.corpo === 'retangular' ? 0.062 : s.corpo === 'cilindro' ? 0.05 : 0.045;
    altAtual = alt; montarTeste(s); const corpo = K.corpoSensor(s, false, true); corpoAtual = corpo; corpo.position.set(0, alt, 0); grupo.add(corpo); leds = corpo.userData.leds;
    corpo.userData.partes.forEach(([t, p], i, l) => marcar(t, p, corpo, i, l.length)); medidas(corpo);
    const fundo = corpo.userData.dims.d; suporte(corpo, alt);
    let raio = s.corpo === 'w16' ? 0.16 : s.corpo === 'cilindro' ? Math.max(0.11, fundo * 1.6) : 0.105, centro = new THREE.Vector3(0.022, alt * 0.62, fundo * 0.3), reguaZ = false;
    const fiosSensor = s.fios.filter((f) => !f.t.startsWith('e'));
    if (s.corpo !== 'amplificador') pontaDoCabo(corpo, fiosSensor);
    if (s.tipo === 'barreira') {
      const em = K.corpoSensor(s, true, true); em.position.set(0, alt, -0.14); em.rotation.y = Math.PI; grupo.add(em); ledsEm = em.userData.leds; em.userData.partes.slice(0, 2).forEach(([t, p], i) => marcar(t, p, em, i + 3));
      suporte(em, alt); pontaDoCabo(em, s.fios.filter((f) => f.t.startsWith('e')));
      marcas.push(rotulo('EMISSOR', 'marca3d titulo', new THREE.Vector3(0, alt + corpo.userData.dims.h / 2 + 0.03, -0.14 - fundo / 2), grupo), rotulo('RECEPTOR', 'marca3d titulo', new THREE.Vector3(0, alt + corpo.userData.dims.h / 2 + 0.03, fundo / 2), grupo));
      centro = new THREE.Vector3(0.025, alt * 0.6, -0.08); raio = s.corpo === 'w16' ? 0.25 : 0.2; reguaZ = true;
    }
    if (s.tipo === 'retro') { const r = K.refletor(grupo, 0, alt + 0.004, -0.14); marcar(`Refletor prismático (${s.alvo.replace('refletor ', '')})`, [0, 0.02, 0], r, 1); caixaR(0.03, alt + 0.03, 0.002, 0.0008, chapa, 0, (alt + 0.03) / 2, -0.1485, grupo); caixaR(0.03, 0.002, 0.03, 0.0008, chapa, 0, 0.001, -0.1625, grupo); centro = new THREE.Vector3(0.02, alt * 0.62, -0.065); raio = s.corpo === 'w16' ? 0.22 : 0.18; reguaZ = true; }
    if (s.corpo === 'amplificador') {
      amp = K.amplificador(grupo, 0.075, 0.0245, 0.02, true); amp.grupo.userData.dims = { centro: [0, 0, 0], d: 0.044 }; amp.partes.forEach(([t, p], i, l) => marcar(t, p, amp.grupo, i, l.length)); pontaDoCabo(amp.grupo, fiosSensor);
      const fibraMat = M(0x101112, { roughness: 0.4 });
      tubo([[0, alt, 0.02], [0.004, alt + 0.012, 0.045], [0.05, 0.05, 0.02], [0.075, 0.03, -0.012], [0.075, 0.0285, -0.0205]], 0.0011, fibraMat, grupo, 8);
      if (s.tipo === 'fibra-barreira') { const p2 = K.corpoSensor(s); p2.position.set(0, alt, -0.12); p2.rotation.y = Math.PI; grupo.add(p2); suporte(p2, alt); tubo([[0, alt, -0.14], [0.012, alt + 0.012, -0.16], [0.06, 0.045, -0.11], [0.075, 0.0215, -0.035], [0.075, 0.0205, -0.0205]], 0.0011, fibraMat, grupo, 8); marcas.push(rotulo('emite', 'marca3d titulo', new THREE.Vector3(0, alt + 0.02, -0.12), grupo), rotulo('recebe', 'marca3d titulo', new THREE.Vector3(0, alt + 0.02, 0), grupo)); }
      centro = new THREE.Vector3(0.04, 0.028, -0.01); raio = 0.14; amp.mostrar(true, 2775, 3000, false);
    }
    grupo.traverse((o) => { if (o.isMesh && o.castShadow !== false && !(o.material && o.material.depthWrite === false)) { o.castShadow = true; o.receiveShadow = true; } });
    refazerCabos(); porBase(posBase[0], posBase[1]); porKit(grupo.position.x, grupo.position.z);
    for (const g of [grupo, gBase]) g.traverse((o) => { if (o.isMesh && o.castShadow !== false && !(o.material && o.material.depthWrite === false)) { o.castShadow = true; o.receiveShadow = true; } });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), D = corpo.userData.dims, cc = V(0, alt, D.d / 2), t = Math.max(D.h, D.d, D.w);
    quadros.sensor = [V(cc.x + t * 2.6, cc.y + t * 1.2, cc.z - t * 3.6), V(cc.x + t * 0.15, cc.y - t * 0.25, cc.z)];
    quadros.conjunto = quadroConjunto();
    quadros.frente = [V(cc.x + t * 0.25, cc.y + t * 0.3, -t * 4.2), V(cc.x, cc.y, 0)];
    quadros.ajuste = s.corpo === 'cilindro' ? [V(t * 1.4, alt + t * 0.9, D.d + t * 2.2), V(0, alt, D.d)] : amp ? [V(0.075 + 0.1, 0.11, 0.02 - 0.02), V(0.075, 0.03, 0.01)] : [V(cc.x + t * 1.5, alt + D.h / 2 + t * 2.4, cc.z - t * 0.9), V(cc.x, alt + D.h / 2, cc.z)];
    quadros.teste = [V(0.34, alt + 0.15, -0.03), V(0, alt * 0.8, -0.06)];
    quadros.bancada = [V(1.25, 0.66, -1.95), V(0.15, 0.14, -0.05)];
    const q0 = amp || s.tipo === 'barreira' || s.tipo === 'retro' ? quadros.conjunto : quadros.sensor.map((p) => p.clone().add(grupo.position));
    alvoCam = null; controles.target.copy(q0[1]); camera.position.copy(q0[0]); controles.autoRotate = true;
    nomes(verNomes); medir(verMedidas); estado(null, true);
  }
  // ---------------------------------------------------------------- bancada de teste: o objeto na frente do sensor, o feixe e o campo
  // Tudo aqui é persistente e anda a cada quadro: o objeto desce na frente do sensor, a luz corre pelo feixe, o campo ondula.
  // O núcleo só fica sabendo do objeto quando ele cruza o feixe: assim o LED e a lâmpada acendem na hora certa do movimento.
  const gTeste = new THREE.Group(); cena.add(gTeste); let eTeste = null, altAtual = 0.06, enviarTeste = null, seguindoTeste = false;
  let ob = null, prox = null, dVis = 0.1, dAlvo = 0.1, pf = null, tLuz = 0, brilho = 0, Z = {}; const CRUZA = 0.034, suave = (k) => k * k * (3 - 2 * k);
  function montarTeste(s) {
    gTeste.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gTeste.clear(); ob = null; prox = null; Z = {}; const cor = s.visivel ? 0xff2a1a : 0x8a3fd0, corP = s.visivel ? 0xff2413 : 0xa23cff;
    const hB = Math.max(0.004, altAtual - 0.035); pf = new THREE.Group(); gTeste.add(pf);                                                                      // calço: o feixe bate 35 mm acima da base do objeto, como na esteira
    if (hB > 0.012) { caixaR(0.1, hB - 0.0045, 0.088, 0.004, M(0x2a2d31, { roughness: 0.6 }), 0, (hB - 0.0045) / 2, 0, pf); caixaR(0.104, 0.0045, 0.092, 0.0015, chapa, 0, hB - 0.00225, 0, pf); } else caixaR(0.104, hB, 0.092, 0.0015, chapa, 0, hB / 2, 0, pf);
    const par = s.tipo === 'barreira', w = s.corpo === 'w16', rt = s.corpo === 'retangular'; Z = { hB, yE: altAtual + (rt ? (par ? 0.003 : 0.0075) : w ? (par ? 0.008 : 0.0135) : 0), yR: altAtual + (rt ? (par ? 0.003 : -0.0015) : w ? (par ? 0.008 : -0.0035) : 0) };
    if (s.optico) { const mB = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: s.visivel ? 0.5 : 0.4, depthWrite: false });
      Z.feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 10, 1, true), mB); gTeste.add(Z.feixe); Z.ponto = new THREE.Mesh(new THREE.CircleGeometry(0.0034, 24), new THREE.MeshBasicMaterial({ color: corP, transparent: true, opacity: 0.95, depthWrite: false })); gTeste.add(Z.ponto);
      Z.ida = K.luzAndando(corP, gTeste, 0.022, 0.02); Z.volta = K.luzAndando(corP, gTeste, 0.015, 0.02); Z.a = new THREE.Vector3(); Z.b = new THREE.Vector3(); Z.c = new THREE.Vector3(); Z.d = new THREE.Vector3(); }
    else { Z.campo = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x35d04a, transparent: true, opacity: 0.2, depthWrite: false })); Z.campo.rotation.x = -Math.PI / 2; Z.campo.position.set(0, altAtual, 0); gTeste.add(Z.campo); Z.ondas = K.ondasCampo(gTeste); Z.ondas.position.set(0, altAtual, 0); }
  }
  function porObjeto(id, pronto) { const g = objeto(F.pecas.find((q) => q.id === id)); gTeste.add(g); ob = { id, g, u: g.userData, x: 0, y: pronto ? 0 : 0.13, t: 0, fase: pronto ? 'fica' : 'entra', avisou: !!pronto, desde: performance.now() }; g.traverse((o) => { if (o.isMesh && !(o.material && o.material.depthWrite === false)) { o.castShadow = true; o.receiveShadow = true; } }); acordar(); }
  function tirarObjeto() { if (!ob) return; ob.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gTeste.remove(ob.g); ob = null; }
  /** Troca o objeto com movimento: o que está sai para cima e o novo desce no lugar. id = null só tira. */
  function trocar(id) {
    acordar(1500); if (ob && ob.fase !== 'sai' && ob.id === id) return; prox = id; if (!ob) { if (id) porObjeto(id); prox = null; return; }
    if (ob.fase !== 'sai') { if (ob.fase === 'entra') ob.t = 1 - ob.t; else ob.t = 0; ob.fase = 'sai'; ob.avisou = false; }
  }
  /** Um quadro da bancada de teste. */
  function animarTeste(dt) {
    const e = eTeste, s = sensor; if (!e || !s || !pf) return; const agora = performance.now(), pass = passante(); tLuz += dt;
    if (ob) {
      if (ob.fase === 'entra') { ob.t = Math.min(1, ob.t + dt / 0.55); ob.y = 0.13 * Math.pow(1 - ob.t, 2.2); if (!ob.avisou && ob.y < CRUZA) { ob.avisou = true; if (enviarTeste) enviarTeste({ cmd: 'pecaTeste', mat: ob.id }); } if (ob.t >= 1) { ob.fase = 'fica'; ob.desde = agora; } acordar(600); }
      else if (ob.fase === 'sai') { ob.t = Math.min(1, ob.t + dt / 0.32); ob.y = Math.max(ob.y, 0.13 * ob.t * ob.t); if (!ob.avisou && ob.y > CRUZA) { ob.avisou = true; if (enviarTeste) enviarTeste({ cmd: 'tirarPecaDe' }); } if (ob.t >= 1) { tirarObjeto(); if (prox) porObjeto(prox); prox = null; } acordar(600); }
      else if (!(arrasto && arrasto.tipo === 'objeto') && Math.abs(ob.x) > 0.0002) { ob.x *= Math.exp(-dt * 12); acordar(400); }
    }
    // o núcleo mudou por outro caminho (por exemplo, trocou o modelo): acerta sem animação
    if (!(arrasto && arrasto.tipo === 'objeto')) { if (!ob && e.peca && !prox && agora - (Z.tirou || 0) > 600) porObjeto(e.peca, true); else if (ob && ob.fase === 'fica' && agora - ob.desde > 700 && e.peca !== ob.id) { tirarObjeto(); if (e.peca) porObjeto(e.peca, true); } } if (ob && ob.fase === 'sai') Z.tirou = agora;
    if (Math.abs(dAlvo - dVis) > 0.00002) { dVis += (dAlvo - dVis) * (1 - Math.exp(-dt * 16)); if (Math.abs(dAlvo - dVis) < 0.0001) dVis = dAlvo; acordar(500); }
    const prof = ob ? ob.u.d : 0.07, zc = pass ? zAlvo / 2 : -dVis - prof / 2; Z.zc = Z.zc === undefined || pass ? zc : Z.zc + (zc - Z.zc) * (1 - Math.exp(-dt * 20)); pf.position.z = Z.zc = Math.abs(zc - Z.zc) < 0.0002 ? zc : Z.zc;
    if (ob) { const k = ob.fase === 'entra' ? Math.min(1, 0.2 + ob.t * 4) : ob.fase === 'sai' ? Math.min(1, (1 - ob.t) * 4 + 0.05) : 1; ob.g.scale.setScalar(suave(Math.min(1, k))); ob.g.position.set(ob.x, Z.hB + 0.0003 + ob.y + ob.u.h / 2, zc); }
    const naFrente = !!ob && ob.y < CRUZA && Math.abs(ob.x) < ob.u.c / 2, p = ob && F.pecas.find((q) => q.id === ob.id), corta = naFrente && (!pass || p.tau < 0.5), forca = Math.max(0, Math.min(1, (ativoAte - agora) / 800));
    if (Z.feixe) {
      const barra = s.tipo === 'barreira' || s.tipo === 'fibra-barreira', on = e.energ && (!barra || e.emissor !== false), red = ob && p.forma !== 'caixa' && p.forma !== 'bloco' ? ob.u.d / 2 * (1 - Math.sqrt(Math.max(0, 1 - (2 * ob.x / ob.u.c) ** 2))) : 0;      // em peça redonda, fora do centro a luz bate mais fundo
      Z.feixe.visible = on; Z.ponto.visible = on && (corta || s.tipo === 'retro'); if (!on) { Z.ida.visible = Z.volta.visible = false; }
      else { const za = barra ? zAlvo : 0, zb = barra ? (corta ? zc - prof / 2 + red : 0) : corta ? zc + prof / 2 - red : pass ? zAlvo : -0.45; Z.a.set(0, Z.yE, za); Z.b.set(0, Z.yE, zb);
        Z.feixe.position.set(0, Z.yE, (za + zb) / 2); Z.feixe.rotation.x = Math.PI / 2; Z.feixe.scale.y = Math.max(0.001, Math.abs(za - zb)); Z.ponto.position.set(0, Z.yE, zb + (zb < za ? 0.0007 : -0.0007)); Z.ponto.rotation.y = zb < za ? 0 : Math.PI;
        Z.ida.mover(Z.a, Z.b, tLuz, 0.95 * forca); const volta = barra ? 0 : s.tipo === 'retro' ? (corta ? 0 : 0.85) : corta ? Math.min(0.85, 0.1 + 0.6 * Math.min(1, e.sinal)) : 0; Z.c.set(0, Z.yE, zb); Z.d.set(0, Z.yR, 0); Z.volta.mover(Z.c, Z.d, tLuz, volta * forca); }
    } else if (Z.campo) { const alc = Math.max(0.002, (s.tipo === 'capacitivo' ? e.capMm : s.sn) / 1000); Z.campo.visible = e.energ; Z.alc = Z.alc ? Z.alc + (alc - Z.alc) * (1 - Math.exp(-dt * 14)) : alc; Z.campo.scale.setScalar(Z.alc); Z.campo.material.color.setHex(e.ativo ? 0xff8a1e : 0x35d04a); Z.campo.material.opacity = e.ativo ? 0.34 : 0.18; Z.ondas.mover(Z.alc, tLuz * (e.ativo ? 1.8 : 1), e.energ ? forca : 0, e.ativo ? 0xf07000 : 0x18a53a); }
    if (unidade) { const alvo = unidade.acesa ? 1 : 0; if (Math.abs(alvo - brilho) > 0.004) { brilho += (alvo - brilho) * (1 - Math.exp(-dt * 18)); acordar(300); } else brilho = alvo; unidade.matL.emissiveIntensity = 2.4 * brilho; unidade.matL.color.setRGB(0.25 + 0.75 * brilho, 0.145 + 0.29 * brilho, 0.023 + 0.007 * brilho); }
  }
  function objeto(p) {
    const [c, h, d] = DIM[p.forma], g = new THREE.Group();
    if (p.forma === 'caixa') caixa(c, h, d, M(0xffffff, { map: K.tex.papelao, roughness: 0.92 }), 0, 0, 0, g);
    else if (p.forma === 'bloco') K.malha(K.geoR(c, h, d, p.id === 'aluminio' ? 0.0015 : 0.005), p.id === 'aluminio' ? M(0xd0d4d6, { metalness: 0.95, roughness: 0.3 }) : p.id === 'preto' ? M(0x161718, { roughness: 0.95 }) : M(0xf3f3ef, { roughness: 0.28 }), 0, 0, 0, g);
    else if (p.forma === 'cilindro') cil(c / 2, h, M(p.id === 'inox' ? 0xe4e7ea : 0xa9b0b6, { metalness: 1, roughness: p.id === 'inox' ? 0.08 : 0.4 }), 0, 0, 0, 'y', g, 48);
    else K.garrafa(g, h, p.id === 'pet-cheio');
    g.userData = { c, h, d }; return g;
  }
  /** Estado da bancada de teste: e = a estação 1 do núcleo de teste. O desenho é feito quadro a quadro em animarTeste(). */
  function teste(e) {
    { const k = JSON.stringify(e); if (k !== chaveT2) { chaveT2 = k; acordar(3500); } }
    eTeste = e; gTeste.visible = !!(e && sensor); if (!gTeste.visible) return; const pass = passante(), dv = Math.min(e.dist / 1000, 0.35); if (Math.abs(dv - dAlvo) > 1e-6) { dAlvo = dv; if (!pass && !(arrasto && arrasto.tipo === 'kit')) { const { f } = ocupa(), z = grupo.position.z, zMin = MESA.z0 + 0.02 + Math.max(f, dv + 0.1); if (z < zMin) porKit(grupo.position.x, zMin); } }
    // a câmera de teste enquadra o sensor e o objeto, e acompanha quando a distância muda
    const tr = corpoAtual.userData.dims.d * 0.9, fr = Math.max(0.1, pass ? Math.abs(zAlvo) + 0.03 : dv + 0.09), fim = fr + tr, zc2 = (tr - fr) / 2, af = Math.max(0.3, fim * 1.62 * Math.max(1, 1.3 / camera.aspect)); quadros.teste = [new THREE.Vector3(af, altAtual + 0.05 + af * 0.27, zc2 - af * 0.16), new THREE.Vector3(0, altAtual * 0.8, zc2)];      // de lado, com o sensor numa ponta e o objeto na outra
    if (seguindoTeste && !arrasto && fim !== Z.fim) alvoCam = { p: quadros.teste[0].clone().add(grupo.position), t: quadros.teste[1].clone().add(grupo.position), k: 0 }; Z.fim = fim;
  }
  const dica3d = rotulo('', 'rotulo dica3d', new THREE.Vector3(), cena); dica3d.visible = false;
  const atualizarAlcas = ligarAlcas({ dom: R.renderer.domElement, camera, controles, alcas: () => (eTeste && corpoAtual ? (corpoAtual.userData.alcas || []).concat(amp ? amp.alcas : []) : []), estado: () => eTeste, sensor: () => sensor,
    enviar: (c) => enviarTeste && enviarTeste(c), dica: (t, m) => { if (!t) { const q = arrasto ? arrasto.tipo : sobreO; if (q && unidade && corpoAtual) { const c = q === 'base' ? unidade.g.position : grupo.position; dica3d.position.set(c.x, q === 'base' ? 0.03 : altAtual + 0.05, q === 'base' ? c.z - 0.1 : q === 'kit' ? c.z : c.z + (Z.zc || 0)); if (q === 'objeto' && ob) dica3d.position.y = Z.hB + ob.u.h + 0.015;
      const t2 = q === 'base' ? `Fonte e lâmpada de teste · <b>arraste</b> para mudar de lugar · <b>clique</b> na fonte para ${eTeste && eTeste.energ ? 'desligar' : 'ligar'}` : q === 'kit' ? 'Kit do sensor · <b>arraste</b> para mudar de lugar na mesa (o cabo, os fios e o objeto vão junto)' : passante() ? (ob ? 'Objeto · <b>arraste para o lado</b> para tirar e pôr na frente do feixe' : 'Lugar do objeto · escolha um na lista') : `${ob ? 'Objeto' : 'Lugar do objeto'} · distância <b>${mm(eTeste ? eTeste.dist / 1000 : 0)}</b> · <b>arraste</b> para aproximar ou afastar${ob ? '; para o lado, sai da frente' : ''}`;
      if (dica3d.element.__h !== t2) { dica3d.element.__h = t2; dica3d.element.innerHTML = t2; } dica3d.visible = true; } else dica3d.visible = false; return; } m.getWorldPosition(dica3d.position); dica3d.position.y += 0.009; if (dica3d.element.__h !== t) { dica3d.element.__h = t; dica3d.element.innerHTML = t; } dica3d.visible = true; } });
  ligarArraste();                                                                     // depois dos controles do sensor: clicar no trimpot ajusta, clicar no corpo move o kit

  /** Estado da estação onde este sensor está instalado. Sem estação: demonstração (alimentado, sem peça). */
  function estado(e, fonteOk) {
    { const k = JSON.stringify(e) + fonteOk; if (k !== chaveEstado) { chaveEstado = k; acordar(); } }
    const demo = !e, v = e ? e.leds : { pw: true, est: sensor && sensor.tipo !== 'barreira', luz: false, op: false };
    K.acende(leds.op, v.op); K.acende(leds.est, v.est); K.acende(leds.rx, v.rx); K.acende(leds.pw, v.pw); K.acende(leds.luz, v.luz);
    if (leds.bp) leds.bp.forEach((l, i) => K.acende(l, i < (demo ? 2 : v.bp || 0)));
    K.emissor(leds.em, demo || e.energ); if (e) K.ajustar(corpoAtual, e, sensor);
    if (ledsEm) { const em = demo || (e.emissor && fonteOk); K.acende(ledsEm.pw, em); K.emissor(ledsEm.em, em); }
    if (unidade) { const ligada = demo ? true : !!fonteOk; K.acende(unidade.ledF, ligada, 1.2); unidade.acesa = !demo && ligada && !!e.bk; }
    if (amp) { K.acende(amp.op, v.op); if (e) amp.mostrar(e.energ, e.fib.thr, e.fib.nivel, e.fib.tune); else amp.mostrar(true, 2775, 3000, false); }
  }
  function nomes(v) { acordar(); verNomes = v; for (const m of marcas) m.visible = v; }                      // etiqueta, linha e ponto: tudo some junto
  function medir(v) { acordar(); verMedidas = v; for (const m of cotas) m.visible = v; regua.visible = v; }
  function redimensionar() { const w = host.clientWidth, h = host.clientHeight; if (w < 20 || h < 20) return; R.tamanho(w, h); rotulos.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(redimensionar).observe(host); redimensionar();
  /** Etiquetas que caem uma em cima da outra na tela são empurradas para baixo, para dar para ler todas. */
  function desencostar() {
    const els = marcas.filter((m) => m.isCSS2DObject && m.visible).map((m) => m.element); for (const e of els) e.style.marginTop = '0px';
    const rs = els.map((e) => ({ e, r: e.getBoundingClientRect(), dy: 0 })).sort((a, b) => a.r.top - b.r.top);
    for (let i = 1; i < rs.length; i++) for (let j = 0; j < i; j++) { const A = rs[j], B = rs[i]; if (B.r.left > A.r.right + 4 || B.r.right < A.r.left - 4) continue; const topoA = A.r.top + A.dy, baseA = topoA + A.r.height, topoB = B.r.top + B.dy; if (topoB < baseA + 3 && topoB + B.r.height > topoA) B.dy += baseA + 3 - topoB; }
    for (const o of rs) o.e.style.marginTop = o.dy + 'px';
  }
  let antes = performance.now(), quadroN = 0, tOcioso = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove', 'keydown']) R.renderer.domElement.addEventListener(t, () => acordar(), { passive: true });
  controles.addEventListener('change', () => acordar(400)); new ResizeObserver(() => acordar()).observe(host);
  (function laco() { requestAnimationFrame(laco); if (host.offsetParent === null || host.clientWidth < 20) return;
    const agora = performance.now(), dt = Math.min(0.25, (agora - antes) / 1000); antes = agora;
    if (alvoCam) { const f = 1 - Math.exp(-dt * 7); alvoCam.k += dt; camera.position.lerp(alvoCam.p, f); controles.target.lerp(alvoCam.t, f); if (alvoCam.k >= 1.6) alvoCam = null; }
    // parado, o estúdio só redesenha duas vezes por segundo; qualquer movimento (mouse, câmera, estado do sensor) acorda o laço
    const ativo = agora < ativoAte || alvoCam || controles.autoRotate || arrasto;
    if (!ativo) { if (agora - tOcioso < 450) return; tOcioso = agora; animarTeste(dt); controles.update(); R.desenhar(true); rotulos.render(cena, camera); return; }
    tOcioso = agora; animarTeste(dt); R.sombra(); controles.update(); atualizarAlcas(); if (++quadroN % 8 === 0) desencostar(); R.desenhar(); rotulos.render(cena, camera); })();
  function telaDe(tipo, tecla) { if (tipo === 'kit' || tipo === 'objeto') { const q = tipo === 'kit' ? corpoAtual.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, corpoAtual.userData.dims.d * 0.3)) : new THREE.Vector3(grupo.position.x + (ob ? ob.x : 0), Z.hB + (ob ? ob.u.h * 0.6 : -0.002), grupo.position.z + Z.zc); q.project(camera); const r = R.renderer.domElement.getBoundingClientRect(); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height }; }
    const o = tipo === 'base' ? (unidade ? unidade.pega[0] : null) : tipo === 'fonte' ? (unidade ? unidade.alvoF : null) : (corpoAtual ? (corpoAtual.userData.alcas || []).concat(amp ? amp.alcas : []) : []).find((q) => q.userData.alca.tipo === tipo && (!tecla || q.userData.alca.tecla === tecla)); if (!o) return null; const p = o.getWorldPosition(new THREE.Vector3()).project(camera), r = R.renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }
  return { info: () => ({ quadro: R.renderer.info.render.frame, escala: R.escala(), oclusao: R.alta(), chamadas: R.renderer.info.render.calls, triangulos: R.renderer.info.render.triangles, geometrias: R.renderer.info.memory.geometries, texturas: R.renderer.info.memory.textures }), mostrar, estado, nomes, vista, teste, trocar, arrumar, telaDe, aoAjustarNoTeste: (f) => { enviarTeste = f; }, medidas: medir, girar: (v) => { controles.autoRotate = v; }, imagem: R.imagem, aoPararDeGirar: (f) => { aoParar = f; }, dev: { THREE, cena, camera, controles, R, pos: () => ({ kit: grupo.position.toArray(), base: unidade && unidade.g.position.toArray(), objeto: ob && { id: ob.id, x: ob.x, y: ob.y, fase: ob.fase }, zc: Z.zc, camera: camera.position.toArray() }) } };
}
