// ============================================================================
//  processo3d.js — Unidade do forno H-101 em 3D (three.js, sem internet)
// ----------------------------------------------------------------------------
//  Tudo em METROS e em escala real. O TR66 é montado com as mesmas medidas do
//  desenho 2D (N, T, U, D1, Q1, Q2, flange) — se você trocar o pescoço ou a
//  imersão na aba "TR66", o modelo 3D é refeito.
//
//  Eixos: x = sentido do escoamento, y = para cima, z = em direção à câmera.
//
//    carga (do pipe rack) → P-101 → FT-101 → H-101 (serpentina) → TT-101 → T-101
//    gás combustível → PI-102 → XV-101 → TV-101 → queimador
// ============================================================================

import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CIMA = V(0, 1, 0);
const n1 = (v, d = 1) => (v == null || !isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));

let renderer, cena, camera, controles, relogio, alvo;
let E = null;                 // último estado recebido do servidor
let mostrarCorte = false, mostrarRotulos = true;
const dyn = {};               // objetos animados
const rotulos = [];
let grupoSaida = null, chaveSaida = '';
let animCam = null;
// ---- realidade virtual (página do celular, vr.js) e espelho do óculos (tela do PC)
let VR = null;                // gancho: { leve, pixelRatio, quadro(dt, t) }. Com ele, quem desenha é a página do celular (dois olhos)
let esp = null, camAntes = null, parado = false, ceuDomo = null, ceuFundo = null, ultVR = null;

// ---------------------------------------------------------------------------
//  Texturas procedurais (feitas em canvas: nada é baixado)
// ---------------------------------------------------------------------------
function texRuido(base, variacao, tam = 256, rep = [1, 1], riscos = 0) {
  const c = document.createElement('canvas'); c.width = c.height = tam;
  const g = c.getContext('2d'), img = g.createImageData(tam, tam);
  for (let i = 0; i < tam * tam; i++) {
    const v = (Math.random() - 0.5) * variacao;
    img.data[i * 4] = base[0] + v; img.data[i * 4 + 1] = base[1] + v; img.data[i * 4 + 2] = base[2] + v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // manchas largas (sujeira, escorridos)
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * tam, y = Math.random() * tam, r = 14 + Math.random() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const esc = Math.random() < 0.6;
    gr.addColorStop(0, esc ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < riscos; i++) { g.fillStyle = `rgba(60,35,20,${0.04 + Math.random() * 0.08})`; g.fillRect(Math.random() * tam, 0, 1 + Math.random() * 3, tam * (0.3 + Math.random() * 0.7)); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function texListras(claro, escuro, n = 32, larg = 0.35) {      // nervuras (tampa do cabeçote, aletas de motor)
  const c = document.createElement('canvas'); c.width = 256; c.height = 8;
  const g = c.getContext('2d'); g.fillStyle = claro; g.fillRect(0, 0, 256, 8); g.fillStyle = escuro;
  for (let i = 0; i < n; i++) g.fillRect((i * 256) / n, 0, (256 / n) * larg, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texPiso() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), img = g.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) { const v = 150 + (Math.random() - 0.5) * 26; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v - 4; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 40; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(40,40,35,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);     // junta de dilatação
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function texGrade() {                                           // piso gradeado da plataforma
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.clearRect(0, 0, 64, 64); g.strokeStyle = '#30363b'; g.lineWidth = 5;
  g.strokeRect(0, 0, 64, 64); g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 64); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); return t;
}
function texFumaca() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(210,210,210,.55)'); gr.addColorStop(1, 'rgba(210,210,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------
//  Materiais
// ---------------------------------------------------------------------------
const M = {};
function criarMateriais() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  M.inox = S({ color: 0xc8cfd4, metalness: 1, roughness: 0.26 });
  M.inoxFosco = S({ color: 0xb4bcc2, metalness: 1, roughness: 0.42 });
  M.aco = S({ color: 0xc4cbd0, metalness: 0.55, roughness: 0.5, map: texRuido([205, 208, 210], 22, 256, [2, 2]) });
  M.acoEscuro = S({ color: 0x3b4247, metalness: 0.7, roughness: 0.5 });
  M.isol = S({ color: 0xdfe3e6, metalness: 0.95, roughness: 0.33, bumpMap: texListras('#888', '#222', 1, 0.04), bumpScale: 0.6 });   // chapa de alumínio do isolamento
  M.gas = S({ color: 0xe2b21c, metalness: 0.25, roughness: 0.45 });                    // amarelo: gás (NBR 6493)
  M.carga = S({ color: 0x6f5a45, metalness: 0.35, roughness: 0.5 });                   // marrom: óleo
  M.concreto = S({ color: 0xb9b9b2, roughness: 0.95, metalness: 0, map: texRuido([175, 175, 168], 30, 256, [1, 1]) });
  M.forno = S({ color: 0xaeb4b8, metalness: 0.55, roughness: 0.55, map: texRuido([178, 182, 184], 22, 512, [3, 2], 40) });
  M.refrat = S({ color: 0x8a6a55, roughness: 1, metalness: 0, emissive: 0xff5a1a, emissiveIntensity: 0, side: THREE.DoubleSide, map: texRuido([150, 120, 100], 40, 256, [6, 4]) });
  M.serp = S({ color: 0xffffff, metalness: 0.6, roughness: 0.55, vertexColors: true, emissive: 0xff3a00, emissiveIntensity: 0 });
  M.azul = S({ color: 0x3481b8, metalness: 0.35, roughness: 0.42 });                   // RAL 5012
  M.cinzaClaro = S({ color: 0xcbd0cc, metalness: 0.3, roughness: 0.5 });               // RAL 7035
  M.tampa = S({ color: 0xcbd0cc, metalness: 0.3, roughness: 0.5, bumpMap: texListras('#fff', '#000', 36, 0.45), bumpScale: 1.2 });
  M.preto = S({ color: 0x15181a, metalness: 0.1, roughness: 0.7 });
  M.borracha = S({ color: 0x1b1d1f, roughness: 0.9 });
  M.motor = S({ color: 0x1d5f9e, metalness: 0.45, roughness: 0.45, bumpMap: texListras('#fff', '#000', 28, 0.4), bumpScale: 2 });
  M.bomba = S({ color: 0x2c6b4c, metalness: 0.5, roughness: 0.45 });
  M.amarelo = S({ color: 0xf0c000, metalness: 0.3, roughness: 0.5 });
  M.vermelho = S({ color: 0xc62a20, metalness: 0.3, roughness: 0.45 });
  M.atuador = S({ color: 0x2e7d5b, metalness: 0.4, roughness: 0.45 });
  M.grade = S({ color: 0x8b9399, metalness: 0.8, roughness: 0.5, map: texGrade(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  M.fluido = new THREE.MeshStandardMaterial({ color: 0xf0803c, emissive: 0xf0803c, emissiveIntensity: 0.45, transparent: true, opacity: 0.5, roughness: 0.2, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  M.vidro = S({ color: 0x111418, metalness: 0.2, roughness: 0.1, emissive: 0xff7a22, emissiveIntensity: 0 });
  M.lampada = S({ color: 0x551511, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.3 });
  M.indicador = S({ color: 0x55626c, emissive: 0x3ecf8e, emissiveIntensity: 0, roughness: 0.4 });
}

// ---------------------------------------------------------------------------
//  Peças básicas
// ---------------------------------------------------------------------------
function malha(geo, mat, sombra = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = true; return m; }
function cil(r, h, mat, seg = 28, rTopo = r) { return malha(new THREE.CylinderGeometry(rTopo, r, h, seg), mat); }
function caixa(x, y, z, mat) { return malha(new THREE.BoxGeometry(x, y, z), mat); }
// cilindro entre dois pontos
function entre(a, b, r, mat, seg = 20) {
  const d = b.clone().sub(a), m = cil(r, d.length(), mat, seg);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(CIMA, d.clone().normalize());
  return m;
}
// peça cilíndrica com eixo em x, y ou z, centrada em p
function eixo(m, dir, p) { if (dir === 'x') m.rotation.z = -Math.PI / 2; else if (dir === 'z') m.rotation.x = Math.PI / 2; if (p) m.position.copy(p); return m; }
// tubulação com curvas de raio longo passando pelos pontos
function tubulacao(pontos, r, mat, raioCurva = r * 3) {
  const caminho = new THREE.CurvePath(); let ant = pontos[0].clone(), comp = 0;
  for (let i = 1; i < pontos.length; i++) {
    const p = pontos[i];
    if (i < pontos.length - 1) {
      const d1 = p.clone().sub(pontos[i - 1]).normalize(), d2 = pontos[i + 1].clone().sub(p).normalize();
      const a = p.clone().addScaledVector(d1, -raioCurva), b = p.clone().addScaledVector(d2, raioCurva);
      caminho.add(new THREE.LineCurve3(ant, a)); caminho.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
      comp += ant.distanceTo(a) + raioCurva * 1.6; ant = b;
    } else { caminho.add(new THREE.LineCurve3(ant, p.clone())); comp += ant.distanceTo(p); }
  }
  const g = new THREE.TubeGeometry(caminho, Math.max(24, Math.round(comp * 14)), r, 20, false);
  const m = malha(g, mat); m.userData.comp = comp; return m;
}
// par de flanges com prisioneiros; eixo = direção do tubo
function flanges(p, dir, rTubo, grupo, mat = M.aco) {
  const rf = rTubo * 1.75, e = rTubo * 0.42, g = new THREE.Group();
  for (const s of [-1, 1]) { const f = cil(rf, e, mat, 28); f.position.y = s * (e / 2 + 0.002); g.add(f); }
  const nb = 8;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2, b = cil(rTubo * 0.11, e * 2 + rTubo * 0.5, M.acoEscuro, 6);
    b.position.set(Math.cos(a) * rf * 0.8, 0, Math.sin(a) * rf * 0.8); g.add(b);
  }
  g.position.copy(p); g.quaternion.setFromUnitVectors(CIMA, dir.clone().normalize()); grupo.add(g); return g;
}
// suporte de tubulação: sapata de concreto + coluna + berço
function luva(x, z, r, grupo) { grupo.add(cil(r * 1.9, 0.07, M.concreto, 18).translateX(x).translateY(0.035).translateZ(z)); }   // passagem do tubo pelo piso
function suporte(x, z, yTubo, rTubo, grupo) {
  const b = caixa(0.36, 0.14, 0.36, M.concreto); b.position.set(x, 0.07, z); grupo.add(b);
  const h = yTubo - rTubo - 0.14; if (h > 0.05) { const c = caixa(0.09, h, 0.09, M.aco); c.position.set(x, 0.14 + h / 2, z); grupo.add(c); }
  const t = caixa(0.1, 0.03, rTubo * 2.6, M.aco); t.position.set(x, yTubo - rTubo - 0.015, z); grupo.add(t);
}

// ---------------------------------------------------------------------------
//  Rótulos (sprites de tamanho fixo na tela, com valor vivo)
// ---------------------------------------------------------------------------
function criarRotulo(pos, texto, k = 1) {
  const c = document.createElement('canvas'); c.width = 416; c.height = 104;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: !!VR, depthTest: !!VR && k < 1.8, depthWrite: false, transparent: true, fog: !VR }));
  if (VR) s.scale.set(0.36 * k, 0.09 * k, 1); else s.scale.set(0.168, 0.042, 1); s.position.copy(pos); s.renderOrder = 10;
  const r = { sprite: s, canvas: c, tex: t, texto, ultimo: '', k };
  cena.add(s); rotulos.push(r); return r;
}
function pintarRotulo(r) {
  const [tag, valor, cor] = r.texto(E); const chave = tag + valor + cor;
  if (chave === r.ultimo) return; r.ultimo = chave;
  const g = r.canvas.getContext('2d'); g.clearRect(0, 0, 416, 104);
  g.fillStyle = 'rgba(13,19,23,.86)'; g.strokeStyle = cor || '#f2a93b'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(3, 3, 410, 98, 12); g.fill(); g.stroke();
  g.fillStyle = '#9fb0bc'; g.font = '600 25px system-ui, sans-serif'; g.fillText(tag, 16, 38, 384);
  g.fillStyle = cor || '#f2a93b'; g.font = '700 33px ui-monospace, Consolas, monospace'; g.fillText(valor, 16, 82, 384);
  r.tex.needsUpdate = true;
}

// ---------------------------------------------------------------------------
//  Terreno e céu
// ---------------------------------------------------------------------------
function construirTerreno() {
  const piso = malha(new THREE.PlaneGeometry(36, 24), new THREE.MeshStandardMaterial({ map: texPiso(), roughness: 0.92, metalness: 0 }), false);
  piso.rotation.x = -Math.PI / 2; piso.position.set(0.5, 0, -1); cena.add(piso);
  const brita = malha(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: texRuido([158, 152, 140], 44, 256, [140, 140]) }), false);
  brita.rotation.x = -Math.PI / 2; brita.position.y = -0.03; cena.add(brita);
  // canaleta de drenagem e faixa de segurança
  const canal = caixa(36, 0.02, 0.35, M.acoEscuro); canal.position.set(0.5, 0.005, 5.6); cena.add(canal);
  const faixa = caixa(36, 0.004, 0.12, M.amarelo); faixa.position.set(0.5, 0.004, 6.4); cena.add(faixa);
}

// ---------------------------------------------------------------------------
//  Forno H-101 (cilíndrico vertical, queimador no piso)
// ---------------------------------------------------------------------------
function construirForno() {
  const g = new THREE.Group(); cena.add(g);
  const R = 1.6, y0 = 1.4, H = 6, yT = y0 + H;
  // pernas com proteção passiva contra fogo
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, p = caixa(0.26, y0, 0.26, M.concreto);
    p.position.set(Math.cos(a) * 1.42, y0 / 2, Math.sin(a) * 1.42); g.add(p);
    const b = caixa(0.5, 0.08, 0.5, M.concreto); b.position.set(Math.cos(a) * 1.42, 0.04, Math.sin(a) * 1.42); g.add(b);
  }
  // costado: inteiro e em corte (setor de 110° aberto para a câmera)
  const ab = THREE.MathUtils.degToRad(110), ini = THREE.MathUtils.degToRad(100);
  const fazCostado = (corte) => {
    const k = new THREE.Group();
    const args = corte ? [ini, Math.PI * 2 - ab] : [0, Math.PI * 2];
    const ext = malha(new THREE.CylinderGeometry(R, R, H, 64, 1, true, ...args), M.forno); ext.material.side = THREE.DoubleSide;
    const int = malha(new THREE.CylinderGeometry(R - 0.13, R - 0.13, H, 64, 1, true, ...args), M.refrat, false);
    k.add(ext, int);
    if (corte) for (const t of [ini, ini + Math.PI * 2 - ab]) {          // fecha a espessura do refratário na aresta do corte
      const f = caixa(0.13, H, 0.012, M.refrat); f.position.set(Math.sin(t) * (R - 0.065), 0, Math.cos(t) * (R - 0.065)); f.rotation.y = t + Math.PI / 2; k.add(f);
    }
    k.position.y = y0 + H / 2; g.add(k); return k;
  };
  dyn.costado = fazCostado(false); dyn.costadoCorte = fazCostado(true); dyn.costadoCorte.visible = false;
  // anéis de reforço
  for (const y of [y0 + 0.05, y0 + 2, y0 + 4, yT - 0.05]) { const a = malha(new THREE.TorusGeometry(R + 0.02, 0.045, 8, 64), M.aco); a.rotation.x = Math.PI / 2; a.position.y = y; g.add(a); if (y > y0 + 1 && y < yT - 1) (dyn.soInteiro = dyn.soInteiro || []).push(a); }
  // piso da câmara (com a pedra do queimador) e teto
  const piso = malha(new THREE.RingGeometry(0.38, R, 48), M.refrat, false); piso.rotation.x = -Math.PI / 2; piso.position.y = y0 + 0.01; g.add(piso);
  const fundo = cil(R, 0.1, M.forno, 48); fundo.position.y = y0 - 0.05; g.add(fundo);
  // seção de convecção (cone) e chaminé com damper
  const cone = malha(new THREE.CylinderGeometry(0.6, R, 1.3, 48, 1, true), M.forno); cone.position.y = yT + 0.65; g.add(cone);
  const cham = malha(new THREE.CylinderGeometry(0.55, 0.6, 6.2, 40, 1, true), M.forno); cham.position.y = yT + 1.3 + 3.1; g.add(cham);
  const boca = malha(new THREE.TorusGeometry(0.56, 0.05, 8, 40), M.aco); boca.rotation.x = Math.PI / 2; boca.position.y = yT + 7.5; g.add(boca);
  const eixoD = eixo(cil(0.03, 1.5, M.acoEscuro, 10), 'z', V(0, yT + 2.2, 0)); g.add(eixoD);
  const alav = caixa(0.04, 0.4, 0.04, M.amarelo); alav.position.set(0, yT + 2.05, 0.74); alav.rotation.x = 0.5; g.add(alav);
  // plataforma de topo com guarda-corpo e escada marinheiro (lado de trás)
  const yP = yT + 0.02;
  const plat = malha(new THREE.RingGeometry(R + 0.03, R + 0.95, 64), M.grade, false); plat.rotation.x = -Math.PI / 2; plat.position.y = yP; g.add(plat);
  const viga = malha(new THREE.TorusGeometry(R + 0.95, 0.04, 6, 64), M.aco); viga.rotation.x = Math.PI / 2; viga.position.y = yP - 0.04; g.add(viga);
  for (const dy of [0.55, 1.1]) { const c = malha(new THREE.TorusGeometry(R + 0.93, 0.022, 6, 64), M.amarelo); c.rotation.x = Math.PI / 2; c.position.y = yP + dy; g.add(c); }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, m = cil(0.02, 1.1, M.amarelo, 8); m.position.set(Math.cos(a) * (R + 0.93), yP + 0.55, Math.sin(a) * (R + 0.93)); g.add(m);
    if (i % 2 === 0) { const mao = entre(V(Math.cos(a) * R, yP - 0.6, Math.sin(a) * R), V(Math.cos(a) * (R + 0.9), yP - 0.05, Math.sin(a) * (R + 0.9)), 0.03, M.aco, 6); g.add(mao); }
  }
  const zE = -(R + 0.95) - 0.12;
  for (const dx of [-0.22, 0.22]) g.add(entre(V(dx, 0, zE), V(dx, yP + 1.15, zE), 0.022, M.amarelo, 8));
  for (let y = 0.3; y < yP; y += 0.3) g.add(entre(V(-0.22, y, zE), V(0.22, y, zE), 0.014, M.amarelo, 6));
  for (let y = 2.4; y < yP + 1; y += 0.9) { const aro = malha(new THREE.TorusGeometry(0.36, 0.012, 6, 20, Math.PI), M.amarelo); aro.rotation.x = Math.PI / 2; aro.rotation.z = Math.PI; aro.position.set(0, y, zE); g.add(aro); }

  // serpentina helicoidal (os tubos por onde o óleo passa)
  class Helice extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 9 + Math.PI; return o.set(Math.cos(a) * 1.22, y0 + 0.6 + t * (H - 1.4), -Math.sin(a) * 1.22); } }
  dyn.serp = malha(new THREE.TubeGeometry(new Helice(), 540, 0.075, 10, false), M.serp, false);
  dyn.serp.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dyn.serp.geometry.attributes.position.count * 3).fill(0.6), 3));
  g.add(dyn.serp);
  // bocais de entrada (embaixo, lado -x) e de saída (em cima, lado +x)
  g.add(entre(V(-1.22, y0 + 0.6, 0), V(-1.75, y0 + 0.6, 0), 0.075, M.aco));
  g.add(entre(V(1.22, y0 + H - 0.8, 0), V(1.75, y0 + H - 0.8, 0), 0.075, M.aco));

  // queimador: plenum de ar sob o piso, registro de ar e bico
  const plen = cil(0.46, 0.75, M.aco, 32); plen.position.y = y0 - 0.48; g.add(plen);
  const reg = cil(0.5, 0.16, M.acoEscuro, 32); reg.position.y = y0 - 0.72; g.add(reg);
  const bico = cil(0.2, 0.22, M.acoEscuro, 24, 0.3); bico.position.y = y0 + 0.1; g.add(bico);
  // chama: três camadas com mistura aditiva
  const perfil = [[0, 0], [0.22, 0.12], [0.3, 0.42], [0.2, 0.9], [0.08, 1.35], [0, 1.6]].map((p) => new THREE.Vector2(p[0], p[1]));
  dyn.chama = new THREE.Group(); dyn.chama.position.y = y0 + 0.2; g.add(dyn.chama);
  [[0xff5a12, 0.5, 1], [0xffa232, 0.6, 0.72], [0xfff0a8, 0.85, 0.42]].forEach(([cor, op, k], i) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(perfil, 24), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.scale.set(k, k, k); m.userData.fase = i * 2.1; dyn.chama.add(m);
  });
  dyn.piloto = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 12), new THREE.MeshBasicMaterial({ color: 0x66b8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  dyn.piloto.position.y = y0 + 0.35; g.add(dyn.piloto);
  dyn.luzChama = new THREE.PointLight(0xff7a2a, 0, 14, 1.6); dyn.luzChama.position.set(0, y0 + 1.2, 0); g.add(dyn.luzChama);
  // visor de chama no costado e detector BE-101 no plenum
  const visor = eixo(cil(0.11, 0.16, M.acoEscuro, 20), 'z', V(0.55, y0 + 1.3, R * 0.94 + 0.02)); g.add(visor);
  dyn.vidro = eixo(cil(0.085, 0.02, M.vidro, 20), 'z', V(0.55, y0 + 1.3, R * 0.94 + 0.1)); g.add(dyn.vidro);
  dyn.soInteiro.push(visor, dyn.vidro);                 // peças que somem quando o costado é cortado
  const be = eixo(cil(0.045, 0.3, M.vermelho, 16), 'x', V(0.62, y0 - 0.35, 0)); g.add(be);
  g.add(eixo(cil(0.06, 0.1, M.acoEscuro, 16), 'x', V(0.8, y0 - 0.35, 0)));
  // placa de identificação
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#e9ecee'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#16191b'; x.font = '700 60px system-ui'; x.textAlign = 'center'; x.fillText('H-101', 128, 72); x.font = '22px system-ui'; x.fillText('FORNO DE CARGA', 128, 108);
  const tp = new THREE.CanvasTexture(cv); tp.colorSpace = THREE.SRGBColorSpace;
  const placa = malha(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.5 }), false);
  const ap = THREE.MathUtils.degToRad(-35); placa.position.set(Math.sin(ap) * (R + 0.012), y0 + 2.2, Math.cos(ap) * (R + 0.012)); placa.rotation.y = ap; g.add(placa);

  // fumaça / ar quente na chaminé
  dyn.fumaca = [];
  const tf = texFumaca();
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tf, transparent: true, opacity: 0, depthWrite: false })); s.userData.t = i / 14; g.add(s); dyn.fumaca.push(s);
  }
  dyn.yChamine = yT + 7.5;
}

// ---------------------------------------------------------------------------
//  Bomba de carga P-101 (centrífuga, sucção axial) + motor
// ---------------------------------------------------------------------------
function construirBomba() {
  const g = new THREE.Group(); g.position.set(-8, 0, 0); cena.add(g);
  const base = caixa(1.1, 0.16, 2.3, M.concreto); base.position.set(0, 0.08, 0.55); g.add(base);
  const skid = caixa(0.9, 0.08, 2.1, M.acoEscuro); skid.position.set(0, 0.2, 0.55); g.add(skid);
  const yE = 0.6;
  // carcaça (voluta), tampa e bocal de sucção axial (lado -z)
  g.add(eixo(cil(0.3, 0.2, M.bomba, 36), 'z', V(0, yE, 0)));
  const vol = malha(new THREE.TorusGeometry(0.26, 0.085, 14, 36), M.bomba); vol.position.set(0, yE, 0); g.add(vol);
  g.add(eixo(cil(0.2, 0.12, M.bomba, 28), 'z', V(0, yE, 0.15)));
  g.add(eixo(cil(0.1, 0.3, M.bomba, 24), 'z', V(0, yE, -0.22)));
  g.add(eixo(cil(0.12, 0.26, M.bomba, 20), 'y', V(0, yE + 0.36, 0)));                 // bocal de descarga (para cima)
  const pe = caixa(0.5, 0.24, 0.12, M.bomba); pe.position.set(0, 0.36, 0.0); g.add(pe);
  // caixa de mancais, acoplamento com proteção e eixo girando
  g.add(eixo(cil(0.11, 0.34, M.bomba, 24), 'z', V(0, yE, 0.38)));
  dyn.eixoBomba = eixo(cil(0.045, 0.26, M.inox, 6), 'z', V(0, yE, 0.66)); g.add(dyn.eixoBomba);       // sextavado: dá para ver girar
  const prot = malha(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 24, 1, true, -Math.PI / 2, Math.PI), M.amarelo); prot.rotation.x = Math.PI / 2; prot.rotation.y = Math.PI / 2; prot.position.set(0, yE, 0.66); prot.material.side = THREE.DoubleSide; g.add(prot);
  // motor elétrico aletado, tampa do ventilador e caixa de ligação
  const m = eixo(cil(0.25, 0.75, M.motor, 40), 'z', V(0, yE, 1.18)); g.add(m);
  g.add(eixo(cil(0.255, 0.05, M.motor, 40), 'z', V(0, yE, 0.8)));
  g.add(eixo(cil(0.26, 0.2, M.acoEscuro, 40), 'z', V(0, yE, 1.64)));
  dyn.ventilador = new THREE.Group(); dyn.ventilador.position.set(0, yE, 1.745);
  for (let i = 0; i < 6; i++) { const p = caixa(0.04, 0.2, 0.004, M.inoxFosco); p.position.y = 0.11; const h = new THREE.Group(); h.add(p); h.rotation.z = (i / 6) * Math.PI * 2; dyn.ventilador.add(h); }
  g.add(dyn.ventilador);
  const cx = caixa(0.2, 0.14, 0.24, M.motor); cx.position.set(0, yE + 0.3, 1.15); g.add(cx);
  for (const dz of [0.95, 1.4]) { const p2 = caixa(0.5, 0.1, 0.08, M.motor); p2.position.set(0, 0.29, dz); g.add(p2); }
  const plaq = caixa(0.3, 0.1, 0.005, M.cinzaClaro); plaq.position.set(0, 0.36, 0.063); g.add(plaq);
}

// ---------------------------------------------------------------------------
//  Linhas de carga e de gás, com válvulas e instrumentos
// ---------------------------------------------------------------------------
function construirLinhas() {
  const g = new THREE.Group(); cena.add(g);
  const rC = 0.084;                                   // linha de carga 6"
  // sucção: vem do pipe rack (fundo) até a bomba
  g.add(tubulacao([V(-8, 0, -11), V(-8, 3.6, -11), V(-8, 3.6, -3.2), V(-8, 0.6, -3.2), V(-8, 0.6, -0.36)], rC, M.carga, 0.3)); luva(-8, -11, rC, g);   // vem da tubovia enterrada, sobe ao rack e desce para a bomba
  flanges(V(-8, 0.6, -0.4), V(0, 0, 1), 0.1, g); flanges(V(-8, 0.6, -2.4), V(0, 0, 1), rC, g);
  suporte(-8, -1.6, 0.6, rC, g);
  // válvula gaveta manual na sucção (volante)
  g.add(eixo(cil(0.13, 0.22, M.aco, 20), 'z', V(-8, 0.6, -2.0)));
  g.add(cil(0.025, 0.5, M.inoxFosco, 10).translateX(-8).translateY(0.95).translateZ(-2.0));
  // volante de 4 raios (gira com a vazão pedida) e haste ascendente: quanto mais aberta, mais a ponta da haste aparece
  dyn.volante = new THREE.Group(); dyn.volante.position.set(-8, 1.2, -2.0); g.add(dyn.volante);
  const vol = malha(new THREE.TorusGeometry(0.16, 0.015, 8, 28), M.vermelho); vol.rotation.x = Math.PI / 2; dyn.volante.add(vol);
  for (const a of [0, Math.PI / 2]) { const raio = caixa(0.31, 0.014, 0.02, M.vermelho); raio.rotation.y = a; dyn.volante.add(raio); }
  dyn.volante.add(cil(0.036, 0.036, M.vermelho, 16));
  g.add(cil(0.045, 0.05, M.aco, 16).translateX(-8).translateY(0.74).translateZ(-2.0));                 // castelo
  dyn.hasteVol = cil(0.011, 0.2, M.inox, 10); dyn.hasteVol.position.set(-8, 1.14, -2.0); g.add(dyn.hasteVol);
  // descarga: sobe da bomba e segue até o bocal de entrada do forno
  g.add(tubulacao([V(-8, 1.06, 0), V(-8, 2.0, 0), V(-1.72, 2.0, 0)], rC, M.carga, 0.3));
  flanges(V(-8, 1.1, 0), CIMA, 0.1, g); flanges(V(-1.9, 2.0, 0), V(1, 0, 0), rC, g);
  suporte(-6.4, 0, 2.0, rC, g); suporte(-3.4, 0, 2.0, rC, g);
  // FT-101: placa de orifício entre flanges + transmissor de pressão diferencial
  flanges(V(-5, 2.0, 0), V(1, 0, 0), rC, g, M.inoxFosco);
  for (const dx of [-0.06, 0.06]) g.add(entre(V(-5 + dx, 2.0 + rC, 0), V(-5 + dx, 2.42, 0), 0.008, M.inox, 8));
  g.add(caixa(0.2, 0.05, 0.06, M.inoxFosco).translateX(-5).translateY(2.44));
  g.add(eixo(cil(0.065, 0.12, M.azul, 24), 'z', V(-5, 2.55, 0)));
  g.add(eixo(cil(0.068, 0.02, M.cinzaClaro, 24), 'z', V(-5, 2.55, 0.07)));

  // ---- gás combustível (amarelo) ----
  const rG = 0.045, zG = 3.2, yG = 0.8;
  g.add(tubulacao([V(-14, 0, zG), V(-14, yG, zG), V(0, yG, zG), V(0, yG, 0.44)], rG, M.gas, 0.18)); luva(-14, zG, rG, g);                           // o gás aflora do piso no limite da unidade
  for (const x of [-11.5, -8.6, -6.0, -3.2, -1.0]) suporte(x, zG, yG, rG, g);
  suporte(0, 1.6, yG, rG, g);
  // PI-102: manômetro
  g.add(cil(0.012, 0.16, M.inox, 8).translateX(-9.6).translateY(yG + rG + 0.08).translateZ(zG));
  g.add(eixo(cil(0.07, 0.035, M.inoxFosco, 28), 'z', V(-9.6, yG + rG + 0.22, zG)));
  dyn.mano = eixo(cil(0.062, 0.004, new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 }), 28), 'z', V(-9.6, yG + rG + 0.22, zG + 0.019)); g.add(dyn.mano);
  dyn.ponteiro = caixa(0.004, 0.05, 0.002, M.vermelho); dyn.ponteiro.geometry.translate(0, 0.02, 0); dyn.ponteiro.position.set(-9.6, yG + rG + 0.22, zG + 0.023); g.add(dyn.ponteiro);

  // HV-102: válvula esfera manual de bloqueio do gás, antes do manômetro (alavanca alinhada com o tubo = aberta)
  const hv = new THREE.Group(); hv.position.set(-10.6, yG, zG); g.add(hv);
  const corpoHV = malha(new THREE.SphereGeometry(0.075, 24, 16), M.aco); corpoHV.scale.set(1.3, 1, 1); hv.add(corpoHV);
  flanges(V(-0.14, 0, 0), V(1, 0, 0), rG * 1.1, hv); flanges(V(0.14, 0, 0), V(1, 0, 0), rG * 1.1, hv);
  hv.add(cil(0.018, 0.08, M.inoxFosco, 12).translateY(0.105));
  hv.add(caixa(0.06, 0.008, 0.06, M.inoxFosco).translateY(0.143));                                         // placa de batente
  dyn.hvAlav = new THREE.Group(); dyn.hvAlav.position.y = 0.152; hv.add(dyn.hvAlav);
  const hasteAl = caixa(0.27, 0.008, 0.028, M.inoxFosco); hasteAl.position.x = 0.115; dyn.hvAlav.add(hasteAl);
  const punho = caixa(0.14, 0.02, 0.036, M.amarelo); punho.position.x = 0.2; dyn.hvAlav.add(punho);
  dyn.hvAlav.add(cil(0.013, 0.012, M.acoEscuro, 6).translateY(0.008));

  // XV-101: válvula esfera de bloqueio com atuador pneumático e solenoide
  const xv = new THREE.Group(); xv.position.set(-7, yG, zG); g.add(xv);
  const corpoXV = malha(new THREE.SphereGeometry(0.1, 24, 16), M.aco); corpoXV.scale.set(1.25, 1, 1); xv.add(corpoXV);
  flanges(V(-0.17, 0, 0), V(1, 0, 0), rG * 1.1, xv); flanges(V(0.17, 0, 0), V(1, 0, 0), rG * 1.1, xv);
  xv.add(cil(0.03, 0.14, M.inoxFosco, 12).translateY(0.15));
  xv.add(caixa(0.34, 0.13, 0.13, M.atuador).translateY(0.285));
  for (const s of [-1, 1]) xv.add(eixo(cil(0.062, 0.03, M.acoEscuro, 20), 'x', V(s * 0.185, 0.285, 0)));
  xv.add(caixa(0.07, 0.06, 0.05, M.preto).translateX(0.09).translateY(0.285).translateZ(0.09));           // solenoide
  dyn.xvInd = cil(0.045, 0.035, M.indicador.clone(), 20); dyn.xvInd.position.y = 0.37; xv.add(dyn.xvInd);  // indicador de posição
  dyn.xvSeta = caixa(0.08, 0.012, 0.016, M.preto); dyn.xvSeta.position.y = 0.392; xv.add(dyn.xvSeta);

  // TV-101: válvula globo de controle com atuador de diafragma e posicionador
  const tv = new THREE.Group(); tv.position.set(-4.6, yG, zG); g.add(tv);
  const corpoTV = malha(new THREE.SphereGeometry(0.11, 24, 16), M.aco); corpoTV.scale.set(1.3, 1, 1); tv.add(corpoTV);
  flanges(V(-0.19, 0, 0), V(1, 0, 0), rG * 1.1, tv); flanges(V(0.19, 0, 0), V(1, 0, 0), rG * 1.1, tv);
  tv.add(cil(0.055, 0.12, M.aco, 16).translateY(0.15));                                                  // castelo
  for (const s of [-1, 1]) tv.add(caixa(0.022, 0.34, 0.03, M.atuador).translateX(s * 0.07).translateY(0.38));   // jugo
  tv.add(caixa(0.2, 0.025, 0.06, M.atuador).translateY(0.555));
  const dia = malha(new THREE.SphereGeometry(0.21, 32, 16), M.atuador); dia.scale.set(1, 0.38, 1); dia.position.y = 0.64; tv.add(dia);
  const aba = malha(new THREE.TorusGeometry(0.21, 0.014, 8, 36), M.acoEscuro); aba.rotation.x = Math.PI / 2; aba.position.y = 0.64; tv.add(aba);
  tv.add(cil(0.025, 0.06, M.acoEscuro, 12).translateY(0.74));
  dyn.tvHaste = new THREE.Group(); tv.add(dyn.tvHaste);
  dyn.tvHaste.add(cil(0.011, 0.36, M.inox, 10).translateY(0.38));
  dyn.tvHaste.add(cil(0.035, 0.012, M.vermelho, 16).translateY(0.34));                                   // disco indicador de curso
  const esc = caixa(0.008, 0.11, 0.03, M.cinzaClaro); esc.position.set(0.06, 0.36, 0.02); tv.add(esc);   // escala de curso
  tv.add(caixa(0.1, 0.13, 0.09, M.acoEscuro).translateX(-0.13).translateY(0.4));                         // posicionador
  tv.add(eixo(cil(0.03, 0.012, M.cinzaClaro, 16), 'z', V(-0.13, 0.42, 0.05)));
  // tubo de ar de instrumento do posicionador ao atuador
  tv.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.13, 0.47, 0), V(-0.16, 0.6, 0), V(-0.12, 0.7, 0), V(-0.04, 0.72, 0)]), 16, 0.005, 6), M.inox));
}

// ---------------------------------------------------------------------------
//  Linha de saída (isolada) + TR66 em escala real. Refeito quando a geometria muda.
// ---------------------------------------------------------------------------
function construirSaida(e) {
  if (grupoSaida) { cena.remove(grupoSaida); grupoSaida.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  const g = grupoSaida = new THREE.Group(); cena.add(g);
  const geo = e.geo, fl = geo.flange, mm = 0.001;
  const Ri = (geo.tuboD / 2) * mm, Re = Ri + 0.009, Riso = Re + 0.05;       // tubo + 50 mm de isolamento térmico
  const yL = 1.5, xT = 6;                                                   // altura da linha e posição do TT-101
  dyn.saida = { Ri, yL, xT };

  // trecho antes e depois da tomada (com chapa de alumínio); o miolo tem versão em corte
  const cam = M.isol;
  const a = tubulacao([V(1.75, 6.6, 0), V(3.3, 6.6, 0), V(3.3, yL, 0), V(xT - 0.7, yL, 0)], Riso, cam, 0.5);
  const b = tubulacao([V(xT + 0.7, yL, 0), V(12.6, yL, 0), V(12.6, 4.3, 0), V(12.6, 4.3, -11), V(12.6, 0, -11)], Riso, cam, 0.5); luva(12.6, -11, Riso, g);
  g.add(a, b);
  for (const x of [4.6, 8.4, 10.6]) suporte(x, 0, yL, Riso, g);
  // cintas do isolamento
  for (let x = 4.0; x < 12; x += 0.95) { if (Math.abs(x - xT) < 0.8) continue; const c = malha(new THREE.TorusGeometry(Riso + 0.002, 0.006, 6, 32), M.inoxFosco, false); c.rotation.y = Math.PI / 2; c.position.set(x, yL, 0); g.add(c); }
  // miolo inteiro
  const inteiro = new THREE.Group(), corte = new THREE.Group(); g.add(inteiro, corte);
  inteiro.add(eixo(cil(Riso, 1.4, cam, 40), 'x', V(xT, yL, 0)));
  // miolo em corte: meia-cana (metade de trás), com tubo de aço, isolamento e o óleo passando
  const meia = (r, mat, esp) => { const m = malha(new THREE.CylinderGeometry(r, r, 1.4, 40, 1, true, Math.PI / 2, Math.PI), mat.clone(), false); m.material.side = THREE.DoubleSide; return eixo(m, 'x', V(xT, yL, 0)); };
  const isoMat = new THREE.MeshStandardMaterial({ color: 0xe9e2c8, roughness: 1, side: THREE.DoubleSide });     // lã de rocha
  corte.add(meia(Riso, cam), meia(Re, M.aco), meia(Ri, M.acoEscuro));
  // faces do corte (espessura do isolamento e da parede do tubo)
  for (const s of [-1, 1]) {
    const f1 = caixa(1.4, Riso - Re, 0.004, isoMat); f1.position.set(xT, yL + s * (Re + (Riso - Re) / 2), 0); corte.add(f1);
    const f2 = caixa(1.4, Re - Ri, 0.005, M.aco); f2.position.set(xT, yL + s * (Ri + (Re - Ri) / 2), 0.001); corte.add(f2);
  }
  dyn.oleo = eixo(malha(new THREE.CylinderGeometry(Ri * 0.985, Ri * 0.985, 1.4, 40, 1, false, Math.PI / 2, Math.PI), M.fluido, false), 'x', V(xT, yL, 0)); corte.add(dyn.oleo);
  // partículas mostrando o escoamento
  const N = 140, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const r = Math.sqrt(Math.random()) * Ri * 0.9, t = Math.PI + Math.random() * Math.PI; pos[i * 3] = xT - 0.7 + Math.random() * 1.4; pos[i * 3 + 1] = yL + Math.cos(t) * r * (Math.random() < 0.5 ? 1 : -1); pos[i * 3 + 2] = -Math.abs(Math.sin(t)) * r; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dyn.particulas = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xfff1d0, size: 0.012, transparent: true, opacity: 0.9, depthWrite: false })); corte.add(dyn.particulas);
  dyn.miolo = { inteiro, corte };

  // ------------------ TR66 ------------------
  const t = new THREE.Group(); t.position.set(xT, yL, 0); g.add(t);
  const yF = Ri + geo.bocalH * mm;                    // face de vedação do flange (U é medido daqui para baixo)
  const eJ = 0.002, f = fl.f * mm, bF = fl.b * mm, rFl = (fl.D / 2) * mm, rRF = (fl.d / 2) * mm;
  const rBoc = fl.d < 80 ? 0.02415 : 0.03015;
  const meioOuInteiro = (fazer) => { const i = fazer(false), c = fazer(true); inteiro.add(i); corte.add(c); i.position.add(t.position); c.position.add(t.position); };
  const disco = (r, h, y, mat, c, seg = 40) => { const m = malha(new THREE.CylinderGeometry(r, r, h, seg, 1, false, c ? Math.PI / 2 : 0, c ? Math.PI : Math.PI * 2), mat); if (c) m.material = mat.clone(), m.material.side = THREE.DoubleSide; m.position.y = y; return m; };
  // bocal, contraflange (pescoço), junta e flange do poço: inteiros ou em meia-cana
  const yCFt = yF - eJ, yCFb = yCFt - f - bF;
  meioOuInteiro((c) => { const k = new THREE.Group();
    const hB = yCFb - Re + 0.02; const boc = malha(new THREE.CylinderGeometry(rBoc, rBoc, hB, 28, 1, true, c ? Math.PI / 2 : 0, c ? Math.PI : Math.PI * 2), c ? Object.assign(M.aco.clone(), { side: THREE.DoubleSide }) : M.aco); boc.position.y = Re - 0.02 + hB / 2; k.add(boc);
    k.add(disco(Riso * 0.5, 0.004, Riso + 0.002, M.isol, c));                                    // arremate do isolamento
    const cubo = malha(new THREE.CylinderGeometry(rBoc * 1.35, rBoc, 0.02, 28, 1, true, c ? Math.PI / 2 : 0, c ? Math.PI : Math.PI * 2), M.aco); cubo.position.y = yCFb - 0.01; k.add(cubo);
    k.add(disco(rFl, bF, yCFb + bF / 2, M.aco, c), disco(rRF, f, yCFt - f / 2, M.aco, c));
    k.add(disco(rRF, eJ, yF - eJ / 2, M.borracha, c));
    k.add(disco(rRF, f, yF + f / 2, M.inox, c), disco(rFl, bF, yF + f + bF / 2, M.inox, c));
    // prisioneiros e porcas (em corte, só os de trás)
    const rK = (fl.K / 2) * mm, rP = ((fl.L - 3) / 2) * mm;
    for (let i = 0; i < fl.furos; i++) {
      const an = ((i + 0.5) / fl.furos) * Math.PI * 2, px = Math.cos(an) * rK, pz = Math.sin(an) * rK;
      if (c && pz > -0.001) continue;
      const comp = 2 * bF + 2 * f + eJ + 0.045, p = cil(rP, comp, M.acoEscuro, 10); p.position.set(px, yF - eJ / 2, pz); k.add(p);
      for (const s of [-1, 1]) { const po = cil(rP * 1.75, rP * 1.6, M.acoEscuro, 6); po.position.set(px, yF - eJ / 2 + s * (bF + f + rP * 0.8 + eJ / 2), pz); k.add(po); }
    }
    return k; });
  // poço: haste cônica imersa (U), extensão (T)
  const U = geo.U * mm, T = geo.T * mm, Np = geo.N * mm;
  const haste = cil((geo.Q2 / 2) * mm, U, M.inox, 28, (geo.Q1 / 2) * mm); haste.position.y = yF - U / 2; t.add(haste);
  const ponta = cil((geo.Q2 / 2 - 2) * mm, 0.002, M.inox, 28, (geo.Q2 / 2) * mm); ponta.position.y = yF - U - 0.001; t.add(ponta);
  const yT = yF + T;
  const ext = cil((geo.D1 / 2) * mm, T - f - bF, M.inox, 32); ext.position.y = yF + f + bF + (T - f - bF) / 2; t.add(ext);
  const sol = malha(new THREE.TorusGeometry((geo.D1 / 2) * mm + 0.002, 0.003, 6, 28), M.inoxFosco, false); sol.rotation.x = Math.PI / 2; sol.position.y = yF + f + bF + 0.002; t.add(sol);
  // pescoço: niple (N) ou niple-união-niple (NUN) — sextavados de 6 lados
  const sext = (r, h, y) => { const m = cil(r, h, M.inox, 6); m.position.y = y + h / 2; t.add(m); };
  const niple = (y1, y2) => { const m = cil(0.01065, y2 - y1, M.inoxFosco, 20); m.position.y = (y1 + y2) / 2; t.add(m); };
  if (geo.tipoPescoco === 'NUN') {
    const ym = yT + Np / 2;
    niple(yT, yT + Np); sext(0.0175, 0.012, yT + 0.010); sext(0.0175, 0.012, yT + Np - 0.022);
    sext(0.0185, 0.013, ym - 0.024); sext(0.0245, 0.022, ym - 0.011); sext(0.0185, 0.013, ym + 0.011);
  } else { niple(yT, yT + Np); sext(0.0175, 0.014, yT + Np - 0.024); }
  // cabeçote TA30H: corpo azul RAL 5012, anel de vedação, tampa cinza RAL 7035 estriada
  const hd = new THREE.Group(); hd.position.y = yT + Np; t.add(hd);
  hd.add(cil(0.016, 0.008, M.azul, 20).translateY(0.004));
  const bojo = malha(new THREE.SphereGeometry(0.047, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.azul); bojo.scale.y = 0.66; bojo.position.y = 0.035; hd.add(bojo);
  hd.add(cil(0.047, 0.007, M.azul, 40).translateY(0.0375));
  const bloco = caixa(0.042, 0.03, 0.04, M.azul); bloco.position.set(-0.036, 0.021, 0); hd.add(bloco);          // bloco da entrada de cabo
  const tampa = new THREE.Group(); hd.add(tampa);
  tampa.add(cil(0.048, 0.006, M.borracha, 40).translateY(0.044));
  tampa.add(cil(0.045, 0.009, M.cinzaClaro, 40).translateY(0.0515));
  tampa.add(cil(0.0392, 0.031, M.cinzaClaro, 48).translateY(0.0715));
  for (let i = 0; i < 36; i++) {                                                                               // estrias da tampa rosqueada
    const an = (i / 36) * Math.PI * 2, r = caixa(0.0034, 0.029, 0.0026, M.cinzaClaro);
    r.position.set(Math.sin(an) * 0.04, 0.0715, Math.cos(an) * 0.04); r.rotation.y = an; tampa.add(r);
  }
  tampa.add(cil(0.04, 0.006, M.cinzaClaro, 48, 0.033).translateY(0.09));
  // prensa-cabo (eixo a 20,5 mm da base) e trava da tampa
  hd.add(eixo(cil(0.013, 0.014, M.inox, 6), 'x', V(-0.064, 0.0205, 0)));
  hd.add(eixo(cil(0.0105, 0.012, M.inoxFosco, 16), 'x', V(-0.077, 0.0205, 0)));
  hd.add(eixo(cil(0.008, 0.008, M.borracha, 16), 'x', V(-0.086, 0.0205, 0)));
  const trava = malha(new THREE.TorusGeometry(0.011, 0.0012, 6, 20), M.preto, false); trava.position.set(-0.052, 0.047, 0); hd.add(trava);
  // plaqueta de identificação (rebitada na frente do corpo)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const x = cv.getContext('2d');
  x.fillStyle = '#e8ebed'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#16191b'; x.textAlign = 'center';
  x.font = '700 40px system-ui'; x.fillText('Omnigrad S', 128, 50); x.font = '34px system-ui'; x.fillText('TR66 · Ex d', 128, 96); x.fillText(e.tx.p.tag || e.cfg.tag, 128, 140);
  const tp = new THREE.CanvasTexture(cv); tp.colorSpace = THREE.SRGBColorSpace; tp.anisotropy = 8;
  const plq = malha(new THREE.PlaneGeometry(0.034, 0.021), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.45, metalness: 0.1 }), false);
  plq.position.set(0.004, 0.0225, 0.0432); plq.rotation.x = 0.42; hd.add(plq);

  // indicador de campo no pedestal (como o indicador de laço da figura "Measuring system")
  const xI = 0.85, zI = -0.55, yI = 1.55;
  const ped = cil(0.03, yI + 0.1, M.aco, 16); ped.position.set(xT + xI, (yI + 0.1) / 2, zI); g.add(ped);
  g.add(cil(0.12, 0.012, M.aco, 20).translateX(xT + xI).translateY(0.006).translateZ(zI));
  const cx = caixa(0.17, 0.12, 0.09, M.cinzaClaro); cx.position.set(xT + xI, yI + 0.12, zI + 0.02); g.add(cx);
  dyn.lcdCanvas = document.createElement('canvas'); dyn.lcdCanvas.width = 320; dyn.lcdCanvas.height = 160;
  dyn.lcdTex = new THREE.CanvasTexture(dyn.lcdCanvas); dyn.lcdTex.colorSpace = THREE.SRGBColorSpace; dyn.lcdUlt = '';
  const lcd = malha(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ map: dyn.lcdTex }), false); lcd.position.set(xT + xI, yI + 0.13, zI + 0.0655); g.add(lcd);
  // ---- cabeçote aberto (falha "sensor aberto": alguém soltou um fio do Pt100). A tampa fica apoiada em cima do indicador de campo
  //      e aparecem o transmissor de cabeçote TMT182 (Ø 44 mm), os bornes e os fios do sensor: 2 vermelhos e 1 branco (3 fios).
  const mi = new THREE.Group(); mi.visible = false; hd.add(mi);
  mi.add(cil(0.0415, 0.001, M.preto, 36).translateY(0.0416));                                                   // fundo do alojamento
  const colar = malha(new THREE.CylinderGeometry(0.0445, 0.0445, 0.011, 40, 1, true), Object.assign(M.cinzaClaro.clone(), { side: THREE.DoubleSide }), false); colar.position.y = 0.0465; mi.add(colar);   // rosca da tampa
  mi.add(cil(0.022, 0.017, new THREE.MeshStandardMaterial({ color: 0x2d6fb4, roughness: 0.45, metalness: 0.05 }), 36).translateY(0.0505));
  mi.add(cil(0.0165, 0.0012, M.cinzaClaro, 32).translateY(0.0596));
  mi.add(cil(0.0034, 0.0016, M.preto, 12).translateY(0.0598));                                                  // furo central: por aqui sobem os fios do inserto
  const cobre = new THREE.MeshStandardMaterial({ color: 0xc87533, roughness: 0.35, metalness: 0.9 });
  const fio = (pts, cor, raio = 0.0009) => malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(q[0], q[1], q[2]))), 14, raio, 6), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 }), false);
  const borne = (an) => { const bx = Math.cos(an) * 0.0165, bz = Math.sin(an) * 0.0165; mi.add(cil(0.0027, 0.003, M.inox, 8).translateX(bx).translateY(0.0605).translateZ(bz)); return [bx, 0.0615, bz]; };
  const b3 = borne(0.5), b4 = borne(1.3), b5 = borne(2.1), bMais = borne(3.5), bMenos = borne(4.3); borne(5.4);
  mi.add(fio([[0, 0.0598, 0], [0.004, 0.066, 0.006], b4], 0xc8281e), fio([[0, 0.0598, 0], [-0.003, 0.066, 0.006], b5], 0xf2f2ee));
  mi.add(fio([[-0.047, 0.03, 0.004], [-0.04, 0.05, 0.005], [-0.03, 0.064, 0.002], bMais], 0x8a1c14, 0.0011), fio([[-0.047, 0.03, -0.004], [-0.04, 0.05, -0.006], [-0.03, 0.064, -0.008], bMenos], 0x1b1b1b, 0.0011));   // laço 4–20 mA
  const fioOk = fio([[0, 0.0598, 0], [0.007, 0.066, 0.003], b3], 0xc8281e); mi.add(fioOk);
  const fioSolto = new THREE.Group(); mi.add(fioSolto);
  fioSolto.add(fio([[0, 0.0598, 0], [0.006, 0.072, 0.002], [0.02, 0.079, 0.006], [0.034, 0.074, 0.012]], 0xc8281e));
  const pontaNua = cil(0.0006, 0.006, cobre, 6); pontaNua.position.set(0.0365, 0.0732, 0.0129); pontaNua.rotation.z = -1.15; fioSolto.add(pontaNua);
  dyn.tr66 = { hd, tampa, mi, fioOk, fioSolto, aberta: V(xI, yI + 0.18 - (yL + yT + Np) - 0.041, zI + 0.02), solto: null };
  // cabo do cabeçote ao indicador e eletroduto até o painel
  const yG = yT + Np + 0.0205;
  const cabo = new THREE.CatmullRomCurve3([V(xT - 0.089, yL + yG, 0), V(xT - 0.17, yL + yG - 0.02, -0.02), V(xT - 0.2, yL + yG - 0.18, -0.2), V(xT + 0.2, yI + 0.02, zI - 0.06), V(xT + xI - 0.05, yI + 0.07, zI - 0.03)]);
  g.add(malha(new THREE.TubeGeometry(cabo, 48, 0.006, 8), M.preto, false));
  g.add(tubulacao([V(xT + xI + 0.05, yI + 0.07, zI), V(xT + xI + 0.05, 0.12, zI), V(9.2, 0.12, zI), V(9.2, 0.12, -2.1)], 0.013, M.inoxFosco, 0.08));
}

// ---------------------------------------------------------------------------
//  Painel do CLP, pipe rack e detalhes
// ---------------------------------------------------------------------------
function construirPainel() {
  const g = new THREE.Group(); g.position.set(9.2, 0, -2.5); cena.add(g);
  g.add(caixa(1.0, 0.12, 0.6, M.concreto).translateY(0.06));
  g.add(caixa(0.85, 1.9, 0.45, M.cinzaClaro).translateY(1.07));
  const porta = caixa(0.78, 1.78, 0.02, M.cinzaClaro); porta.position.set(0, 1.07, 0.235); g.add(porta);
  g.add(caixa(0.03, 0.14, 0.03, M.acoEscuro).translateX(0.32).translateY(1.1).translateZ(0.26));
  g.add(caixa(0.95, 0.04, 0.6, M.cinzaClaro).translateY(2.04));                                  // chapéu contra chuva
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const x = cv.getContext('2d');
  x.fillStyle = '#16191b'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#f2a93b'; x.font = '700 40px system-ui'; x.textAlign = 'center'; x.fillText('PAINEL CLP', 128, 60);
  const tp = new THREE.CanvasTexture(cv); tp.colorSpace = THREE.SRGBColorSpace;
  g.add(malha(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshBasicMaterial({ map: tp }), false).translateY(1.75).translateZ(0.247));
  // sinaleiro (comandado pelo bit SIRENE do CLP)
  g.add(cil(0.02, 0.2, M.acoEscuro, 10).translateY(2.16));
  dyn.sirene = cil(0.06, 0.1, M.lampada, 20); dyn.sirene.position.y = 2.31; g.add(dyn.sirene);
  dyn.luzSirene = new THREE.PointLight(0xff2a1a, 0, 6, 2); dyn.luzSirene.position.y = 2.35; g.add(dyn.luzSirene);
}
// ---------------------------------------------------------------------------
//  Botoeira local BL-101 (posto de comando no campo, ao lado do forno)
//  Vale quando a fonte de comando é MANUAL (lâmpada LOCAL acesa). É nela que a
//  pessoa de óculos liga a bomba, pede o queimador, rearma e abre o gás.
// ---------------------------------------------------------------------------
function construirBotoeira() {
  const g = new THREE.Group(); g.position.set(-2.6, 0, 4.4); cena.add(g);
  const yC = 1.45, L = 0.42, A = 0.66, P = 0.18, zP = P / 2 + 0.012;            // zP = face da porta
  // base chumbada, coluna e abraçadeiras
  g.add(caixa(0.22, 0.012, 0.22, M.aco).translateY(0.006).translateZ(-0.13));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cil(0.008, 0.02, M.acoEscuro, 6).translateX(sx * 0.085).translateY(0.022).translateZ(-0.13 + sz * 0.085));
  g.add(caixa(0.06, 1.9, 0.06, M.aco).translateY(0.95).translateZ(-0.13));
  g.add(caixa(0.07, 0.006, 0.07, M.acoEscuro).translateY(1.903).translateZ(-0.13));
  for (const dy of [-0.2, 0.2]) g.add(caixa(0.3, 0.04, 0.012, M.aco).translateY(yC + dy).translateZ(-0.096));
  // caixa, porta, dobradiças, fecho e chapéu contra chuva
  g.add(caixa(L, A, P, M.cinzaClaro).translateY(yC));
  g.add(caixa(L - 0.024, A - 0.024, 0.012, M.cinzaClaro).translateY(yC).translateZ(P / 2 + 0.006));
  for (const dy of [-0.22, 0.22]) g.add(cil(0.008, 0.05, M.acoEscuro, 10).translateX(-L / 2 + 0.004).translateY(yC + dy).translateZ(P / 2 + 0.006));
  g.add(eixo(cil(0.012, 0.008, M.acoEscuro, 14), 'z', V(L / 2 - 0.022, yC + 0.04, zP + 0.004)));
  const chapeu = caixa(L + 0.1, 0.012, P + 0.14, M.cinzaClaro); chapeu.position.set(0, yC + A / 2 + 0.032, 0.035); chapeu.rotation.x = 0.16; g.add(chapeu);
  // eletroduto que desce para o piso (vai enterrado até o painel do CLP)
  g.add(cil(0.019, 0.03, M.inox, 6).translateX(0.13).translateY(yC - A / 2 - 0.015).translateZ(-0.01));
  g.add(cil(0.013, yC - A / 2, M.inoxFosco, 12).translateX(0.13).translateY((yC - A / 2) / 2).translateZ(-0.01));
  g.add(cil(0.035, 0.05, M.concreto, 14).translateX(0.13).translateY(0.025).translateZ(-0.01));

  // plaquetas gravadas (fundo preto, letra branca)
  const plaqueta = (txt, x, y, w = 0.1, h = 0.024) => {
    const c = document.createElement('canvas'); c.width = Math.round(w * 2600); c.height = Math.round(h * 2600); const q = c.getContext('2d');
    q.fillStyle = '#15181a'; q.fillRect(0, 0, c.width, c.height); q.fillStyle = '#f1f3f4'; q.textAlign = 'center'; q.textBaseline = 'middle';
    let f = Math.round(c.height * 0.62); q.font = `700 ${f}px system-ui, Arial`; while (q.measureText(txt).width > c.width * 0.92 && f > 10) { f -= 1; q.font = `700 ${f}px system-ui, Arial`; }
    q.fillText(txt, c.width / 2, c.height / 2 + 1);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = malha(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), false); m.position.set(x, yC + y, zP + 0.0012); g.add(m);
  };
  const corBot = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.38, metalness: 0.05 });
  const bl = dyn.bl = { botoes: {}, lamp: {}, centro: new THREE.Object3D() }; bl.centro.position.set(0, yC, zP); g.add(bl.centro);
  const botao = (nome, x, y, cor, rotulo, larg) => {
    g.add(eixo(cil(0.027, 0.006, M.inox, 28), 'z', V(x, yC + y, zP + 0.003)));
    const cap = eixo(cil(0.0205, 0.012, corBot(cor), 28), 'z', V(x, yC + y, zP + 0.011)); g.add(cap);
    bl.botoes[nome] = { cap, z0: zP + 0.011, t: 0 }; plaqueta(rotulo, x, y - 0.047, larg || 0.12);
  };
  const lampada = (nome, x, cor, rotulo) => {
    g.add(eixo(cil(0.021, 0.006, M.inox, 24), 'z', V(x, yC + 0.225, zP + 0.003)));
    const mat = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.03, roughness: 0.25, transparent: true, opacity: 0.95 });
    const d = malha(new THREE.SphereGeometry(0.017, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, false); d.rotation.x = Math.PI / 2; d.scale.y = 0.7; d.position.set(x, yC + 0.225, zP + 0.005); g.add(d);
    bl.lamp[nome] = mat; plaqueta(rotulo, x, 0.225 - 0.04, 0.078, 0.02);
  };
  plaqueta('BL-101 · BOTOEIRA LOCAL · FORNO H-101', 0, 0.297, 0.34, 0.03);
  lampada('LOCAL', -0.135, 0xf4f4ee, 'LOCAL'); lampada('BOMBA', -0.045, 0x2fd46a, 'BOMBA'); lampada('CHAMA', 0.045, 0xffa51f, 'CHAMA'); lampada('TRIP', 0.135, 0xff3324, 'TRIP');
  botao('BOMBA_LIGA', -0.075, 0.1, 0x1f9d4b, 'LIGA BOMBA'); botao('BOMBA_DESLIGA', 0.075, 0.1, 0xc8281e, 'DESLIGA BOMBA');
  botao('QUEIM_LIGA', -0.075, -0.02, 0x1f9d4b, 'LIGA QUEIMADOR', 0.13); botao('QUEIM_DESLIGA', 0.075, -0.02, 0xc8281e, 'DESLIGA QUEIMADOR', 0.13);
  botao('VALV_MENOS', -0.135, -0.14, 0x22262a, 'GÁS −10 %', 0.09); botao('VALV_MAIS', 0.135, -0.14, 0x22262a, 'GÁS +10 %', 0.09);
  botao('RESET', 0, -0.255, 0x2a6fd0, 'RESET (REARME)', 0.13);
  // mostrador da saída para a válvula de gás TV-101
  g.add(caixa(0.14, 0.07, 0.008, M.preto).translateY(yC - 0.14).translateZ(zP + 0.004));
  bl.cv = document.createElement('canvas'); bl.cv.width = 300; bl.cv.height = 132; bl.tex = new THREE.CanvasTexture(bl.cv); bl.tex.colorSpace = THREE.SRGBColorSpace; bl.ult = '';
  g.add(malha(new THREE.PlaneGeometry(0.125, 0.055), new THREE.MeshBasicMaterial({ map: bl.tex }), false).translateY(yC - 0.14).translateZ(zP + 0.0085));
  plaqueta('TV-101', 0, -0.14 - 0.047, 0.07);
}
function apertar(nome) { const b = dyn.bl && dyn.bl.botoes[nome]; if (b) b.t = 0.3; }
function construirRack() {
  const g = new THREE.Group(); cena.add(g);
  for (const z of [-4, -8]) for (const x0 of [-10, 10.6]) {
    for (const dx of [0, 4]) { const c = caixa(0.2, 4.6, 0.2, M.aco); c.position.set(x0 + dx, 2.3, z); g.add(c); g.add(caixa(0.5, 0.2, 0.5, M.concreto).translateX(x0 + dx).translateY(0.1).translateZ(z)); }
    for (const y of [3.4, 4.05, 4.6]) { const v = caixa(4.2, 0.16, 0.16, M.aco); v.position.set(x0 + 2, y, z); g.add(v); }
  }
  // outras linhas passando no rack (só cenário)
  [[-9.2, 3.62, 0.07, M.inoxFosco], [-6.6, 3.62, 0.11, M.isol], [11.4, 4.27, 0.09, M.inoxFosco], [13.9, 3.62, 0.13, M.isol], [13.2, 4.27, 0.06, M.gas]].forEach(([x, y, r, m]) => { g.add(tubulacao([V(x, 0, -11.5), V(x, y, -11.5), V(x, y, -2.9), V(x, 0, -2.9)], r, m, Math.max(0.25, r * 3))); luva(x, -11.5, r, g); luva(x, -2.9, r, g); });
}

// ---------------------------------------------------------------------------
//  Inicialização
// ---------------------------------------------------------------------------
const VISTAS = {
  geral: [V(9.5, 8.6, 22.5), V(-0.6, 3.5, 0)],
  botoeira: [V(-2.05, 1.72, 5.75), V(-2.6, 1.43, 4.4)],
  forno: [V(5.2, 3.6, 7.4), V(0, 3.4, 0)],
  tr66: [V(6.4, 1.95, 0.8), V(6.03, 1.75, 0)],
  bomba: [V(-5.4, 2.0, 3.6), V(-8, 0.8, 0.4)],
  valvulas: [V(-4.0, 2.0, 6.2), V(-5.8, 1.0, 3.2)],
};

function iniciar(container, vr = null) {
  VR = vr;                                                  // página do celular: quem desenha é ela (dois olhos); aqui só se monta e anima a cena
  relogio = new THREE.Clock();
  renderer = new THREE.WebGLRenderer({ antialias: !(vr && vr.leve), powerPreference: 'high-performance', preserveDrawingBuffer: !vr });
  renderer.setPixelRatio(vr ? vr.pixelRatio : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = vr && vr.leve ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  cena = new THREE.Scene();
  // céu em degradê e névoa de distância
  const cc = document.createElement('canvas'); cc.width = 4; cc.height = 256; const cg = cc.getContext('2d'), gr = cg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#5f8fc4'); gr.addColorStop(0.55, '#a9c6e0'); gr.addColorStop(1, '#dfe6ea'); cg.fillStyle = gr; cg.fillRect(0, 0, 4, 256);
  const ceu = new THREE.CanvasTexture(cc); ceu.colorSpace = THREE.SRGBColorSpace; cena.background = ceu; ceuFundo = ceu;
  // de óculos (e no espelho do óculos) o céu precisa girar com a cabeça: uma cúpula, no lugar do fundo fixo da tela do PC
  { const dc = document.createElement('canvas'); dc.width = 4; dc.height = 256; const dg = dc.getContext('2d'), g2 = dg.createLinearGradient(0, 0, 0, 256);
    g2.addColorStop(0, '#4f82bd'); g2.addColorStop(0.36, '#8fb4d8'); g2.addColorStop(0.5, '#d6e0e8'); g2.addColorStop(1, '#d6e0e8'); dg.fillStyle = g2; dg.fillRect(0, 0, 4, 256);
    const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
    ceuDomo = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: dt, side: THREE.BackSide, fog: false, depthWrite: false })); ceuDomo.visible = !!vr; cena.add(ceuDomo); if (vr) cena.background = null; }
  cena.fog = new THREE.Fog(0xd6e0e8, 28, 95);
  const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; cena.environmentIntensity = 0.55;

  camera = new THREE.PerspectiveCamera(40, 1, 0.03, 400);
  camera.position.copy(VISTAS.geral[0]);
  controles = new OrbitControls(camera, renderer.domElement);
  controles.target.copy(VISTAS.geral[1]); controles.enableDamping = true; controles.dampingFactor = 0.08;
  controles.maxPolarAngle = Math.PI / 2 - 0.02; controles.minDistance = 0.18; controles.maxDistance = 55;
  controles.addEventListener('start', () => { animCam = null; }); controles.enabled = !vr;

  const sol = new THREE.DirectionalLight(0xfff3df, 2.6); sol.position.set(14, 22, 12); sol.castShadow = true;
  sol.shadow.mapSize.set(vr && vr.leve ? 1024 : 2048, vr && vr.leve ? 1024 : 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 18, bottom: -8, near: 1, far: 60 }); cena.add(sol);
  cena.add(new THREE.HemisphereLight(0xbcd4ee, 0x6e6a60, 0.75));

  criarMateriais();
  construirTerreno(); construirForno(); construirBomba(); construirLinhas(); construirPainel(); construirBotoeira(); construirRack();

  // rótulos com valores vivos
  const A = '#f2a93b', Vd = '#3ecf8e', Vm = '#ff5a4f', Cz = '#dbe4ea';
  criarRotulo(VR ? V(0, 10.9, 0) : V(0, 9.3, 0), (e) => ['H-101 · ' + e.proc.bmsNome + (e.proc.bms === 1 ? ' ' + Math.max(0, Math.ceil(15 - e.proc.bmsTempo)) + ' s' : ''), e.proc.bms === 4 ? 'TRIP' : n1(e.proc.potencia / 1000) + ' MW', e.proc.bms === 4 ? Vm : e.proc.chama ? A : e.proc.bms ? '#4aa8ff' : Cz], 2.4);
  criarRotulo(V(6, 2.55, 0), (e) => ['TT-101 · TR66', e.tr.pv == null ? 'FALHA' : n1(e.tr.pv) + ' ' + e.tr.pvUnidade + '  ' + n1(e.tr.mA, 2) + ' mA', e.tr.falhaSinal ? Vm : A]);
  criarRotulo(V(-5, 3.3, 0), (e) => ['FT-101', n1(e.proc.vazao) + ' m³/h', e.proc.fsl && e.proc.bombaLigada ? Vm : Cz]);
  criarRotulo(V(-8, 2.75, 0.9), (e) => ['P-101', e.proc.bombaLigada ? 'LIGADA' : 'PARADA', e.proc.bombaLigada ? Vd : Cz]);
  criarRotulo(V(-4.6, 2.2, 3.2), (e) => ['TV-101', n1(e.proc.valvPos) + ' %', Cz]);
  criarRotulo(V(-7, 1.65, 3.2), (e) => ['XV-101', e.proc.xvAberta ? 'ABERTA' : 'FECHADA', e.proc.xvAberta ? Vd : Cz]);
  criarRotulo(V(-9.9, 1.45, 3.2), (e) => ['PI-102', n1(e.proc.campo.pGas) + ' bar', e.proc.campo.pGas < 0.5 ? Vm : Cz]);
  criarRotulo(VR ? V(3.1, 6.3, 1.2) : V(2.5, 7.25, 0), (e) => ['TSHH-101 · 390 °C', n1(e.proc.tForno) + ' °C', e.proc.tshh || e.proc.trip === 2 ? Vm : Cz], 1.8);
  criarRotulo(V(-8, 1.72, -2.0), (e) => ['HV-100 · volante da carga', n1(e.proc.campo.vazaoDem, 0) + ' m³/h pedidos', Cz]);
  criarRotulo(V(-10.6, 1.2, 3.2), (e) => ['HV-102 · gás manual', e.proc.campo.pGas >= 0.5 ? 'ABERTA' : 'FECHADA', e.proc.campo.pGas >= 0.5 ? Vd : Vm]);
  criarRotulo(V(-2.6, 2.12, 4.4), (e) => ['BL-101 · botoeira local', e.fonte === 'manual' ? 'LOCAL: vale' : 'REMOTO: o CLP manda', e.fonte === 'manual' ? Vd : Cz]);

  const obs = new ResizeObserver(() => redimensionar(container)); obs.observe(container); redimensionar(container);
  window.Cena3D.tres = { THREE, cena, renderer, paraThree: (q) => new THREE.Vector3(q[0], q[2] || 0, q[1]), deThree: (v) => [v.x, v.z, v.y] };
  renderer.setAnimationLoop(quadro);
  return true;
}
function redimensionar(container) {
  const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
//  Animação
// ---------------------------------------------------------------------------
let tAcum = 0, tLento = 0;
function quadro(_t, _f, dtFixo) {
  const dt = dtFixo != null ? dtFixo : Math.min(relogio.getDelta(), 0.1); tAcum += dt; tLento += dt;
  if (!VR && dtFixo == null && !renderer.domElement.offsetParent) return;          // aba 3D escondida: não gasta CPU
  if (esp) {                                              // espelho do óculos: a câmera persegue a cabeça com suavidade (as poses chegam a 15 por segundo)
    const k = esp.novo ? 1 : Math.min(1, dt * 12); esp.novo = false; camera.position.lerp(esp.p, k); camera.quaternion.slerp(esp.q, k);
    if (E) animar(dt); renderer.render(cena, camera); return;
  }
  if (animCam) {
    animCam.t = Math.min(1, animCam.t + dt / 0.9); const k = animCam.t * animCam.t * (3 - 2 * animCam.t);
    camera.position.lerpVectors(animCam.p0, animCam.p1, k); controles.target.lerpVectors(animCam.a0, animCam.a1, k);
    if (animCam.t >= 1) animCam = null;
  }
  if (!VR) controles.update();
  if (E) animar(dt);
  if (VR) { VR.quadro(dt, tAcum); return; }               // a página do celular desenha (uma metade da tela para cada olho)
  renderer.render(cena, camera);
}

function animar(dt) {
  const p = E.proc, tr = E.tr, fogo = p.chama ? Math.max(0.08, p.valvPos / 100) : 0;
  // bomba
  if (p.bombaLigada) { dyn.eixoBomba.rotation.y += dt * 30; dyn.ventilador.rotation.z += dt * 30; }
  // chama
  dyn.chama.visible = p.chama; dyn.piloto.visible = p.piloto || p.chama;
  if (p.chama) {
    const h = 0.9 + 1.9 * fogo;
    dyn.chama.children.forEach((m, i) => {
      const s = m.userData.fase, k = [1, 0.72, 0.42][i];
      const tremor = 1 + 0.07 * Math.sin(tAcum * 13 + s) + 0.05 * Math.sin(tAcum * 23.7 + s * 2);
      m.scale.set(k * (1 + 0.06 * Math.sin(tAcum * 17 + s)) * (0.8 + 0.5 * fogo), k * h * tremor, k * (1 + 0.06 * Math.cos(tAcum * 15 + s)) * (0.8 + 0.5 * fogo));
      m.rotation.y += dt * (1.5 + i);
    });
  }
  const brilho = p.chama ? 0.35 + 0.9 * fogo : 0;
  dyn.luzChama.intensity = brilho * 15 * (1 + 0.08 * Math.sin(tAcum * 19));
  M.refrat.emissiveIntensity += (brilho * 0.14 - M.refrat.emissiveIntensity) * Math.min(1, dt * 0.8);       // o refratário demora a esfriar
  M.vidro.emissiveIntensity = brilho * 2.2;
  M.serp.emissiveIntensity = Math.max(0, (p.tForno - 250) / 900) * (p.chama ? 1 : 0.4);
  // fumaça
  dyn.fumaca.forEach((s) => {
    s.userData.t = (s.userData.t + dt * 0.11) % 1; const t = s.userData.t;
    s.position.set(Math.sin(t * 9 + s.id) * 0.25 + t * 1.6, dyn.yChamine + t * 4.2, Math.cos(t * 7 + s.id) * 0.25);
    s.scale.setScalar(1.0 + t * 3.2); s.material.opacity = p.chama ? 0.22 * (1 - t) * (0.5 + fogo) : 0;
  });
  // válvulas e manômetro
  dyn.tvHaste.position.y = 0.05 * (p.valvPos / 100);
  dyn.xvInd.material.emissive.set(p.xvAberta ? 0x3ecf8e : 0xff3b30); dyn.xvInd.material.emissiveIntensity = 0.9;
  dyn.xvSeta.rotation.y = p.xvAberta ? 0 : Math.PI / 2;
  dyn.ponteiro.rotation.z = 2.2 - (p.campo.pGas / 4) * 4.4;
  // volante da válvula de carga (3 voltas de fechada a toda aberta), haste ascendente e alavanca da válvula manual do gás
  const fr = Math.min(1, p.campo.vazaoDem / 120), kk = Math.min(1, dt * 4);
  dyn.volante.rotation.y += (fr * Math.PI * 6 - dyn.volante.rotation.y) * kk; dyn.hasteVol.position.y += (1.14 + 0.1 * fr - dyn.hasteVol.position.y) * kk;
  dyn.hvAlav.rotation.y += ((1 - Math.min(1, p.campo.pGas / 2.5)) * Math.PI / 2 - dyn.hvAlav.rotation.y) * Math.min(1, dt * 6);
  // botoeira local: lâmpadas, botão apertado e mostrador da válvula
  const bl = dyn.bl, man = E.fonte === 'manual', pisc = Math.sin(tAcum * 7) > 0;
  bl.lamp.LOCAL.emissiveIntensity = man ? 1.5 : 0.03; bl.lamp.BOMBA.emissiveIntensity = p.bombaLigada ? 1.7 : 0.03;
  bl.lamp.CHAMA.emissiveIntensity = p.chama ? 1.9 : (p.bms === 1 || p.bms === 2) && pisc ? 1.2 : 0.03; bl.lamp.TRIP.emissiveIntensity = p.bms === 4 ? (pisc ? 2.3 : 0.35) : 0.03;
  for (const b of Object.values(bl.botoes)) { if (b.t > 0) b.t -= dt; b.cap.position.z = b.z0 - (b.t > 0 ? 0.006 : 0); }
  // cabeçote do TR66: aberto, com um fio do sensor solto, enquanto a falha "sensor aberto" estiver ligada
  const c66 = dyn.tr66, solto = !!(E.falhas && E.falhas.ruptura);
  if (c66 && c66.solto !== solto) { c66.solto = solto; c66.mi.visible = solto; c66.fioOk.visible = !solto; c66.fioSolto.visible = solto; if (solto) c66.tampa.position.copy(c66.aberta); else c66.tampa.position.set(0, 0, 0); }
  // sinaleiro
  const pisca = p.cmd.sirene && Math.sin(tAcum * 9) > 0;
  M.lampada.emissiveIntensity = pisca ? 3 : 0; dyn.luzSirene.intensity = pisca ? 8 : 0;
  // óleo e partículas na meia-cana
  if (dyn.particulas && mostrarCorte) {
    const a = dyn.particulas.geometry.attributes.position, x0 = dyn.saida.xT - 0.7, v = p.velocidade * 0.5;
    for (let i = 0; i < a.count; i++) { let x = a.getX(i) + v * dt; if (x > x0 + 1.4) x -= 1.4; a.setX(i, x); }
    a.needsUpdate = true;
  }
  // coisas lentas: cores por temperatura, rótulos, visor do indicador
  if (tLento > 0.4) {
    tLento = 0;
    M.fluido.color.set(window.corTemp(p.tNoSensor)); M.fluido.emissive.copy(M.fluido.color);
    const c0 = new THREE.Color(window.corTemp(p.campo.tEntrada)), c1 = new THREE.Color(window.corTemp(p.tForno)), cor = dyn.serp.geometry.attributes.color, c = new THREE.Color();
    const n = cor.count, porAnel = 11;
    for (let i = 0; i < n; i++) { c.lerpColors(c0, c1, Math.floor(i / porAnel) / (n / porAnel)); cor.setXYZ(i, c.r, c.g, c.b); }
    cor.needsUpdate = true;
    if (mostrarRotulos) rotulos.forEach(pintarRotulo);
    if (VR && VR.olho) { const o = VR.olho(); for (const r of rotulos) r.sprite.visible = mostrarRotulos && (r.k >= 1.8 || r.sprite.position.distanceTo(o) < 8); }
    { const txt = (man ? 'SAÍDA ' + n1(E.manual.valvula, 0) : 'REMOTO ' + n1(p.valvPos, 0)) + ' %|' + 'posição ' + n1(p.valvPos, 0) + ' %';
      if (txt !== bl.ult) { bl.ult = txt; const q = bl.cv.getContext('2d'); q.fillStyle = '#0c1a12'; q.fillRect(0, 0, 300, 132); q.fillStyle = man ? '#62f59a' : '#f2c14b'; q.textAlign = 'center';
        q.font = '700 44px ui-monospace, Consolas, monospace'; q.fillText(txt.split('|')[0], 150, 58); q.font = '600 26px system-ui, Arial'; q.fillStyle = '#9fb7a8'; q.fillText(txt.split('|')[1], 150, 104); bl.tex.needsUpdate = true; } }
    // visor do indicador de campo
    const txt = tr.mA <= 0 ? '' : tr.pv == null ? 'FALHA' : n1(tr.pv, 1);
    if (txt !== dyn.lcdUlt && dyn.lcdCanvas) {
      dyn.lcdUlt = txt; const g = dyn.lcdCanvas.getContext('2d');
      g.fillStyle = tr.mA <= 0 ? '#1c211d' : '#b9c7a6'; g.fillRect(0, 0, 320, 160);
      g.fillStyle = '#1a2118'; g.font = '700 84px ui-monospace, Consolas, monospace'; g.textAlign = 'right'; g.fillText(txt, 250, 100);
      g.font = '600 34px system-ui'; g.fillText(tr.mA <= 0 ? '' : tr.pvUnidade || '', 306, 100);
      g.textAlign = 'left'; g.font = '600 24px system-ui'; g.fillText(tr.mA <= 0 ? '' : (E.tx.p.tag || 'TT-101') + '   ' + n1(tr.mA, 2) + ' mA', 14, 146);
      dyn.lcdTex.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------------------
//  API usada pelo app.js
// ---------------------------------------------------------------------------
function atualizar(e) {
  E = e;
  // botão apertado pelo óculos: o servidor registra cada comando aceito; o botão afunda aqui e na tela do PC
  { const u = e.vrLog && e.vrLog[e.vrLog.length - 1]; if (u && u.n !== ultVR) { if (ultVR !== null && u.alvo) apertar(u.alvo); ultVR = u.n; } else if (!u && ultVR === null) ultVR = 0; }
  const chave = JSON.stringify([e.geo, e.cfg.tag, e.tx.p.tag]);
  if (chave !== chaveSaida) { chaveSaida = chave; construirSaida(e); aplicarCorte(); }
}
function aplicarCorte() {
  if (!dyn.costado) return;
  dyn.costado.visible = !mostrarCorte; dyn.costadoCorte.visible = mostrarCorte;
  dyn.soInteiro.forEach((o) => { o.visible = !mostrarCorte; });
  if (dyn.miolo) { dyn.miolo.inteiro.visible = !mostrarCorte; dyn.miolo.corte.visible = mostrarCorte; }
}
function vista(nome) {
  const v = VISTAS[nome]; if (!v) return;
  animCam = { t: 0, p0: camera.position.clone(), p1: v[0].clone(), a0: controles.target.clone(), a1: v[1].clone() };
}
window.Cena3D = {
  iniciar, atualizar, vista,
  corte: (b) => { mostrarCorte = b; aplicarCorte(); },
  rotulos: (b) => { mostrarRotulos = b; rotulos.forEach((r) => { r.sprite.visible = b; }); },
  // ---- realidade virtual e espelho do óculos ----
  pronto: () => !!grupoSaida,                              // a cena só está inteira depois do 1º estado (o TR66 é montado com a geometria que vem do servidor)
  tres: null,                                              // preenchido em iniciar(): { THREE, cena, renderer, paraThree, deThree }
  camPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }),
  /** espelho do óculos: pose = { p: [x, y, z] em metros da cena, q: [x, y, z, w], fov }; null devolve a câmera de antes */
  espelho(pose) {
    if (pose) {
      if (!esp) camAntes = { p: camera.position.clone(), a: controles.target.clone(), fov: camera.fov };
      esp = { p: new THREE.Vector3().fromArray(pose.p), q: new THREE.Quaternion().fromArray(pose.q), novo: !esp };
      const fov = pose.fov || 70; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      controles.enabled = false; animCam = null; ceuDomo.visible = true; cena.background = null;
    } else if (esp) {
      esp = null; camera.position.copy(camAntes.p); controles.target.copy(camAntes.a); camera.fov = camAntes.fov; camera.updateProjectionMatrix(); camera.lookAt(controles.target);
      controles.enabled = true; ceuDomo.visible = false; cena.background = ceuFundo;
    }
  },
  /** onde ficam, no mundo, os componentes em que a pessoa de óculos mexe (vr.js põe os alvos do olhar neles) */
  ancoras() {
    const w = (o) => o.getWorldPosition(new THREE.Vector3()), botoes = {}; for (const [k, b] of Object.entries(dyn.bl.botoes)) botoes[k] = w(b.cap);
    return { botoeira: w(dyn.bl.centro), botoes, volante: w(dyn.volante), gas: w(dyn.hvAlav), tr66: dyn.tr66 ? w(dyn.tr66.hd) : null, lcd: dyn.lcdTex || null };
  },
  apertar,
  // só para teste e foto: pausar o laço e avançar quadros na mão
  parar(b) { parado = !!b; renderer.setAnimationLoop(parado ? null : quadro); },
  desenhar(n = 1, ms = 33) { for (let i = 0; i < n; i++) quadro(0, null, ms / 1000); },
};
window.dispatchEvent(new Event('cena3d-pronta'));
