/*
 * Biblioteca de materiais da célula. As texturas são desenhadas por código
 * (canvas), então o simulador continua sem depender de arquivos de imagem.
 */
import { THREE, tela } from './base.js';

// gerador pseudoaleatório com semente (texturas iguais a cada execução)
function rnd(semente) { let s = semente >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function granular(g, w, h, r, amp, base = 128) {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * amp; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  g.putImageData(im, 0, 0);
}
const linear = (t) => { t.colorSpace = THREE.NoColorSpace; return t; };

// ---------------- texturas ----------------
const T = {};
T.ruido = linear(tela(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); granular(g, w, h, rnd(7), 70); }));
T.escovado = linear(tela(512, 512, (g, w, h) => {
  const r = rnd(11); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { const v = 118 + r() * 46; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); }
  for (let k = 0; k < 500; k++) { const v = 90 + r() * 90; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(r() * w, r() * h, 20 + r() * 160, 1); }
}));
T.piso = tela(1024, 1024, (g, w, h) => {
  const r = rnd(3); g.fillStyle = '#868d91'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) {               // manchas largas (desgaste)
    const x = r() * w, y = r() * h, R = 80 + r() * 260, gr = g.createRadialGradient(x, y, 0, x, y, R), c = r() < 0.5 ? '255,255,255' : '40,45,50';
    gr.addColorStop(0, `rgba(${c},0.06)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  granular(g, w, h, r, 16);
  for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(235,238,240,0.35)' : 'rgba(50,55,60,0.35)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  g.strokeStyle = 'rgba(60,66,70,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);   // junta de dilatação
  g.strokeStyle = 'rgba(30,30,30,0.10)'; g.lineWidth = 9;                              // marcas de pneu
  for (let k = 0; k < 3; k++) { g.beginPath(); const y0 = r() * h; g.moveTo(0, y0); g.bezierCurveTo(w * 0.3, y0 + 60 * (r() - 0.5), w * 0.7, y0 + 90 * (r() - 0.5), w, y0 + 40 * (r() - 0.5)); g.stroke(); }
});
T.correia = tela(256, 256, (g, w, h) => {
  const r = rnd(5); g.fillStyle = '#1d2023'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70,76,82,0.55)'; g.lineWidth = 1;
  for (let k = -h; k < w; k += 6) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
  granular(g, w, h, r, 14);
  g.fillStyle = 'rgba(120,126,132,0.5)'; g.fillRect(0, 0, 3, h);       // emenda da correia (mostra o movimento)
});
T.madeira = tela(512, 256, (g, w, h) => {
  const r = rnd(9); g.fillStyle = '#c59a62'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { const v = r(); g.fillStyle = `rgba(${120 + v * 60},${80 + v * 40},${40 + v * 20},0.22)`; g.fillRect(0, y + Math.sin(y * 0.11) * 2, w, 1 + r() * 2); }
  for (let k = 0; k < 5; k++) { const x = r() * w, y = r() * h; g.strokeStyle = 'rgba(90,58,28,0.5)'; g.lineWidth = 2; for (let q = 3; q < 12; q += 4) { g.beginPath(); g.ellipse(x, y, q * 2.4, q, 0, 0, 7); g.stroke(); } }
  granular(g, w, h, r, 12);
});
T.papelao = tela(256, 256, (g, w, h) => {
  const r = rnd(13); g.fillStyle = '#b48a56'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(90,62,30,${0.05 + r() * 0.06})`; g.fillRect(x, 0, 2, h); }
  granular(g, w, h, r, 18);
});
T.furos = tela(256, 256, (g, w, h) => {      // tampo de alumínio com furos roscados M6 a cada 50 mm (um ladrilho = 100 mm)
  g.fillStyle = '#c6cacd'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { const v = 190 + Math.random() * 16; g.fillStyle = `rgba(${v},${v + 2},${v + 4},0.5)`; g.fillRect(0, y, w, 1); }
  for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) {
    g.fillStyle = '#8a9095'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
    g.fillStyle = '#23272b'; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill();
  }
});
T.grade = tela(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#16181a'; g.lineWidth = 7; g.strokeRect(0, 0, w, h); }, true);
T.listras = tela(128, 128, (g, w, h) => { g.fillStyle = '#e9b800'; g.fillRect(0, 0, w, h); g.fillStyle = '#17191b'; for (let k = -h; k < w * 2; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 32, 0); g.lineTo(k + 32 - h, h); g.lineTo(k - h, h); g.fill(); } });
T.ranhuras = tela(128, 128, (g, w, h) => { g.fillStyle = '#8e959b'; g.fillRect(0, 0, w, h); for (const y of [20, 62, 104]) { g.fillStyle = '#2a2e32'; g.fillRect(0, y, w, 12); g.fillStyle = '#5d646a'; g.fillRect(0, y - 3, w, 3); g.fillRect(0, y + 12, w, 3); } });
T.parede = tela(512, 512, (g, w, h) => {
  const r = rnd(21); g.fillStyle = '#d9dcdc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7c8a94'; g.fillRect(0, h * 0.72, w, h * 0.28);            // barrado inferior
  g.fillStyle = 'rgba(60,70,78,0.5)'; g.fillRect(0, h * 0.72 - 3, w, 3);
  g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, 0, 2, h);                  // junta entre painéis
  granular(g, w, h, r, 9);
});
T.chapa = linear(tela(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); granular(g, w, h, rnd(31), 26); }));
T.ventilacao = tela(64, 64, (g, w, h) => { g.fillStyle = '#cfd4d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2f33'; for (let y = 6; y < h; y += 12) g.fillRect(6, y, w - 12, 5); });
export { T };

// ---------------- materiais ----------------
const std = (o) => new THREE.MeshStandardMaterial(o);
const fis = (o) => new THREE.MeshPhysicalMaterial(o);
export function rep(tx, u, v) { const t = tx.clone(); t.needsUpdate = true; t.repeat.set(u, v); return t; }

export const MAT = {
  aluminio: std({ color: 0xd3d7da, metalness: 0.92, roughness: 0.42, roughnessMap: rep(T.escovado, 2, 2), envMapIntensity: 1.25 }),
  perfil: std({ color: 0xc4c9cd, metalness: 0.85, roughness: 0.5, roughnessMap: rep(T.escovado, 1, 4), envMapIntensity: 1.1 }),
  aco: std({ color: 0xaab0b5, metalness: 0.95, roughness: 0.28, envMapIntensity: 1.3 }),
  acoEscuro: std({ color: 0x4a5056, metalness: 0.85, roughness: 0.45 }),
  ferroFundido: std({ color: 0x3b4046, metalness: 0.5, roughness: 0.72, bumpMap: T.chapa, bumpScale: 0.6 }),
  anodPreto: std({ color: 0x1e2124, metalness: 0.7, roughness: 0.42 }),
  borracha: std({ color: 0x17191b, metalness: 0.0, roughness: 0.92 }),
  plasticoPreto: std({ color: 0x202326, metalness: 0.05, roughness: 0.55 }),
  plasticoCinza: std({ color: 0x8a9096, metalness: 0.05, roughness: 0.6 }),
  cabo: std({ color: 0x1a1c1e, metalness: 0.0, roughness: 0.7 }),
  caboCinza: std({ color: 0x8d949a, metalness: 0.0, roughness: 0.65 }),
  correia: std({ map: rep(T.correia, 1, 1), roughness: 0.88, metalness: 0.0 }),
  madeira: std({ map: T.madeira, roughness: 0.82 }),
  papelao: std({ map: T.papelao, roughness: 0.9 }),
  fita: std({ color: 0xc9b38c, roughness: 0.35, metalness: 0.0 }),
  vidro: fis({ color: 0xbfd8e6, metalness: 0.0, roughness: 0.04, transparent: true, opacity: 0.2, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
  lente: fis({ color: 0x0b0d10, metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2 }),
  cromado: std({ color: 0xe8eaec, metalness: 1, roughness: 0.12, envMapIntensity: 1.5 }),
  latao: std({ color: 0xc9a44a, metalness: 0.9, roughness: 0.3 }),
  grade: std({ map: T.grade, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4, color: 0x9aa0a6 }),
  listras: std({ map: T.listras, roughness: 0.6 }),
  ranhuras: std({ map: T.ranhuras, metalness: 0.7, roughness: 0.45 }),
  tampoMesa: std({ map: T.furos, metalness: 0.75, roughness: 0.4, envMapIntensity: 1.1 }),
  fume: fis({ color: 0x1b2228, metalness: 0.0, roughness: 0.06, transparent: true, opacity: 0.5, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }),
  policarbonato: fis({ color: 0xdfeaf0, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.16, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide }),
  pvc: fis({ color: 0xd9c56a, metalness: 0.0, roughness: 0.25, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
  breu: new THREE.MeshBasicMaterial({ color: 0x06080a }),
  inox: std({ color: 0xc9cdd0, metalness: 0.95, roughness: 0.34, roughnessMap: rep(T.escovado, 1, 1), envMapIntensity: 1.2 }),
  interior: std({ color: 0x2a2f34, metalness: 0.3, roughness: 0.7 }),
  ledBranco: std({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 1.6, roughness: 0.4 }),
};
// tinta industrial (pó): leve casca de laranja e verniz
const cachePint = new Map();
export function pintura(cor, brilho = 0.3) {
  const k = cor + '/' + brilho;
  if (!cachePint.has(k)) cachePint.set(k, fis({ color: new THREE.Color(cor), metalness: 0.1, roughness: 0.48, clearcoat: brilho, clearcoatRoughness: 0.35, bumpMap: T.chapa, bumpScale: 0.25 }));
  return cachePint.get(k);
}
const cachePlast = new Map();
export function plastico(cor) {
  if (!cachePlast.has(cor)) cachePlast.set(cor, fis({ color: new THREE.Color(cor), metalness: 0.0, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 }));
  return cachePlast.get(cor);
}
// material que acende (sinaleiros, LEDs). Use material.userData.liga(valor 0..1)
export function luminoso(cor, baseEscura = 0.22) {
  const c = new THREE.Color(cor);
  const m = fis({ color: c.clone().multiplyScalar(baseEscura + 0.35), emissive: c, emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.92, clearcoat: 0.6 });
  m.userData.liga = (v) => { m.emissiveIntensity = v * 2.4; };
  return m;
}
export const RAL = { cinzaClaro: '#d7dadb', cinzaMaquina: '#e4e6e3', azul: '#1f5f9e', azulUR: '#6fa8d0', amarelo: '#f2b600', vermelho: '#c9302a', verde: '#2e9b4b', grafite: '#3a3f45', laranja: '#e0662a', preto: '#1b1d20' };
