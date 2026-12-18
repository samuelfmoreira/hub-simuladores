/**
 * CENÁRIO INDUSTRIAL — tudo o que dá "cara de fábrica" ao skid TQ-101:
 * galpão, piso, plataforma com guarda-corpo e escada marinheiro, estações de válvulas com bloqueio e bypass,
 * suportes de tubulação, filtros, manômetros, identificação das linhas, eletrocalha, eletrodutos, ar de
 * instrumento, bomba centrífuga e painel elétrico. Unidade: metro, em medida real.
 * O que é fixo é fundido por material (fundir) para o desenho ficar leve.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, BASE, M, mat, cil, caixa, esfera, entre, tubo, flange } from './pecas.js';

const YA = 1.1, YV = 2.3;                      // cotas das linhas de água e de vapor

// ------------------------------------------------------------ texturas desenhadas em canvas (nada vem da web)
function textura(l, a, desenhar, repX = 1, repY = 1) {
  const c = document.createElement('canvas'); c.width = l; c.height = a;
  desenhar(c.getContext('2d'), l, a);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX, repY);
  return t;
}
let sem = 7;
const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };       // ruído repetível
const texConcreto = (rx, ry) => textura(512, 512, (c, l, a) => {
  c.fillStyle = '#5d6267'; c.fillRect(0, 0, l, a);
  for (let i = 0; i < 5000; i++) { const v = 78 + rnd() * 44 | 0; c.fillStyle = `rgba(${v},${v + 3},${v + 6},0.35)`; c.fillRect(rnd() * l, rnd() * a, 1 + rnd() * 3, 1 + rnd() * 3); }
  for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(40,44,48,${0.04 + rnd() * 0.06})`; c.beginPath(); c.ellipse(rnd() * l, rnd() * a, 20 + rnd() * 70, 10 + rnd() * 40, rnd() * 3, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(40,44,48,0.55)'; c.lineWidth = 3; c.strokeRect(0, 0, l, a);                         // juntas de dilatação
}, rx, ry);
const texChapa = (rx, ry) => textura(64, 256, (c, l, a) => {                                                // telha / chapa ondulada
  const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, '#6f7982'); g.addColorStop(0.5, '#98a2ab'); g.addColorStop(1, '#646d76');
  c.fillStyle = g; c.fillRect(0, 0, l, a);
}, rx, ry);
const texGrade = (rx, ry) => textura(64, 64, (c, l, a) => {                                                 // piso gradeado
  c.fillStyle = '#23272b'; c.fillRect(0, 0, l, a); c.fillStyle = '#8f979f';
  for (let x = 0; x < l; x += 16) c.fillRect(x, 0, 4, a);
  c.fillStyle = '#6c747c'; for (let y = 0; y < a; y += 32) c.fillRect(0, y, l, 3);
}, rx, ry);
function placa(larg, alt, fundo, linhas, cor = '#fff') {
  const t = textura(512, Math.round(512 * alt / larg), (c, l, a) => {
    c.fillStyle = fundo; c.fillRect(0, 0, l, a); c.strokeStyle = cor; c.lineWidth = 8; c.strokeRect(8, 8, l - 16, a - 16);
    c.fillStyle = cor; c.textAlign = 'center'; c.textBaseline = 'middle';
    linhas.forEach(([txt, tam], i) => {
      let t = Math.min(tam, a / (linhas.length + 0.6)); c.font = `bold ${t}px sans-serif`;
      while (c.measureText(txt).width > l - 44 && t > 8) { t -= 2; c.font = `bold ${t}px sans-serif`; }      // o texto sempre cabe na placa
      c.fillText(txt, l / 2, a * (i + 1) / (linhas.length + 1));
    });
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1 }));
  return m;
}

// ------------------------------------------------------------ fundir o que é fixo
/** Junta todas as malhas fixas do grupo em uma malha por material. */
export function fundir(grupo) {
  grupo.updateMatrixWorld(true);
  const porMat = new Map(), tirar = [];
  grupo.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.userData.dinamico) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    if (!porMat.has(o.material)) porMat.set(o.material, []);
    porMat.get(o.material).push(geo); tirar.push(o);
  });
  for (const o of tirar) o.parent.remove(o);
  for (const [m, lista] of porMat) {
    const idx = lista.every(x => x.index), juntos = mergeGeometries(idx ? lista : lista.map(x => (x.index ? x.toNonIndexed() : x)), false);
    if (!juntos) continue;
    const malha = new THREE.Mesh(juntos, m); malha.castShadow = true; malha.receiveShadow = true; grupo.add(malha);
  }
}

// ------------------------------------------------------------ peças de estrutura
function perfilI(g, x, z, alt, y0 = 0, m = M.estrutura, b = 0.12) {                                         // coluna em perfil I
  const alma = caixa(0.012, alt, b, m); alma.position.set(x, y0 + alt / 2, z); g.add(alma);
  for (const dz of [-b / 2, b / 2]) { const aba = caixa(b, alt, 0.012, m); aba.position.set(x, y0 + alt / 2, z + dz); g.add(aba); }
  const sap = caixa(b + 0.12, 0.015, b + 0.12, M.escuro); sap.position.set(x, y0 + 0.008, z); g.add(sap);
}
/**
 * Fechamento do galpão: cobertura (telha, terças e vigas), parede da frente com portão e parede da direita.
 * A câmera da tela do PC costuma olhar de fora para dentro por esses lados, então o grupo só aparece quando quem olha
 * está DENTRO do galpão (ver Cena.quadro). De óculos a pessoa está sempre dentro: olha para cima e para trás e vê o prédio inteiro.
 */
export function fechamento() {
  const g = new THREE.Group(), X0 = -9.4, X1 = 17, Z0 = -4.3, Z1 = 15.7, H = 7.8, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, lx = X1 - X0, lz = Z1 - Z0;
  const telha = new THREE.MeshStandardMaterial({ map: texChapa(95, 1), metalness: 0.55, roughness: 0.6, color: 0xb9c0c6 });
  const cob = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.4, 0.05, lz + 0.4), telha); cob.position.set(cx, H + 0.2, cz); g.add(cob);
  for (let z = Z0 + 0.4; z <= Z1; z += 2.5) { const t = caixa(lx, 0.12, 0.06, M.estrutura); t.position.set(cx, H + 0.11, z); g.add(t); }                 // terças
  for (let x = -8.8; x <= 16.6; x += 4.5) { const v = caixa(0.16, 0.34, lz, M.estrutura); v.position.set(x, H - 0.12, cz); g.add(v); }                  // vigas dos pórticos
  for (const [x, z] of [[-4, 0], [3, 0], [-4, 5], [3, 5]]) { const s = caixa(0.1, 0.04, 0.1, M.escuro); s.position.set(x, H + 0.03, z); g.add(s); }     // suporte das luminárias, preso às terças
  // parede da frente (z = Z1): mureta, chapa e portão de enrolar fechado
  const chapaF = new THREE.MeshStandardMaterial({ map: texChapa(95, 1), metalness: 0.6, roughness: 0.5 }), chapaL = new THREE.MeshStandardMaterial({ map: texChapa(72, 1), metalness: 0.6, roughness: 0.5 });
  const mf = caixa(lx, 1.2, 0.2, M.concreto); mf.position.set(cx, 0.6, Z1); g.add(mf);
  const cf = new THREE.Mesh(new THREE.BoxGeometry(lx, H - 1.2 + 0.3, 0.06), chapaF); cf.position.set(cx, 1.2 + (H - 0.9) / 2, Z1); g.add(cf);
  const pt = caixa(4.6, 4.4, 0.12, mat(0x8c959c, 0.5, 0.5)); pt.position.set(6, 2.2, Z1 - 0.12); g.add(pt);
  for (let y = 0.2; y < 4.4; y += 0.2) { const r = caixa(4.6, 0.02, 0.02, M.escuro); r.position.set(6, y, Z1 - 0.19); g.add(r); }                          // lâminas do portão
  for (const x of [3.6, 8.4]) { const guia = caixa(0.14, 4.6, 0.16, M.estrutura); guia.position.set(x, 2.3, Z1 - 0.14); g.add(guia); }
  const cxp = caixa(5.0, 0.36, 0.36, M.estrutura); cxp.position.set(6, 4.6, Z1 - 0.2); g.add(cxp);                                                         // caixa do rolo
  const fx = caixa(4.6, 0.012, 0.5, M.seguranca); fx.position.set(6, 0.007, Z1 - 0.5); g.add(fx);
  for (let x = -8.8; x <= 16.6; x += 4.5) perfilI(g, x, Z1 - 0.2, H, 0, M.estrutura, 0.22);
  // parede da direita (x = X1)
  const md = caixa(0.2, 1.2, lz, M.concreto); md.position.set(X1, 0.6, cz); g.add(md);
  const cd = new THREE.Mesh(new THREE.BoxGeometry(0.06, H - 0.9, lz), chapaL); cd.position.set(X1, 1.2 + (H - 0.9) / 2, cz); g.add(cd);
  for (let z = -0.1; z <= 15; z += 5) perfilI(g, X1 - 0.2, z, H, 0, M.estrutura, 0.22);
  for (const y of [2.6, 5.2]) { const t1 = caixa(lx, 0.1, 0.06, M.estrutura); t1.position.set(cx, y, Z1 - 0.1); g.add(t1); const t2 = caixa(0.06, 0.1, lz, M.estrutura); t2.position.set(X1 - 0.1, y, cz); g.add(t2); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });                    // a cobertura não pode fazer sombra no skid: a luz principal vem de cima
  fundir(g); g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.userData.caixa = { x0: X0, x1: X1, z0: Z0, z1: Z1, y1: H };
  return g;
}
/** Guarda-corpo: montantes, corrimão a 1,1 m, travessa a 0,55 m e rodapé. */
function guardaCorpo(g, a, b, y) {
  const d = b.clone().sub(a), n = Math.max(1, Math.round(d.length() / 0.9));
  for (let i = 0; i <= n; i++) { const p = a.clone().addScaledVector(d, i / n); g.add(entre(V(p.x, y, p.z), V(p.x, y + 1.1, p.z), 0.02, M.seguranca)); }
  for (const h of [1.1, 0.55]) g.add(entre(V(a.x, y + h, a.z), V(b.x, y + h, b.z), 0.02, M.seguranca));
  const rod = caixa(d.length(), 0.1, 0.008, M.seguranca); rod.position.set((a.x + b.x) / 2, y + 0.05, (a.z + b.z) / 2); rod.rotation.y = -Math.atan2(d.z, d.x); g.add(rod);
}
/** Suporte de tubulação: coluna, sela e grampo U. */
function suporte(g, x, y, z, r, aoLongoX = true) {
  const topo = y - r - 0.012;
  const col = caixa(0.07, topo, 0.07, M.estrutura); col.position.set(x, topo / 2, z); g.add(col);
  const sela = caixa(aoLongoX ? 0.1 : 0.26, 0.012, aoLongoX ? 0.26 : 0.1, M.escuro); sela.position.set(x, topo + 0.006, z); g.add(sela);
  const grampo = new THREE.Mesh(new THREE.TorusGeometry(r + 0.012, 0.007, 6, 14, Math.PI), M.eletro); grampo.position.set(x, y, z); if (aoLongoX) grampo.rotation.y = Math.PI / 2; g.add(grampo);
  const chapa = caixa(0.2, 0.012, 0.2, M.escuro); chapa.position.set(x, 0.016, z); g.add(chapa);
}
/** Válvula gaveta manual com volante; a linha passa no eixo X. */
function gaveta(g, p, r = 0.05, aoLongoX = true, mCorpo = M.aco) {
  const v = new THREE.Group(); v.position.copy(p); if (!aoLongoX) v.rotation.y = Math.PI / 2;
  const corpo = caixa(r * 2.4, r * 2.6, r * 2.4, mCorpo); v.add(corpo);
  for (const x of [-r * 2.6, r * 2.6]) { const f = cil(r * 2, 0.022, mCorpo, 20); f.rotation.z = Math.PI / 2; f.position.x = x; v.add(f); }
  const cast = caixa(r * 1.6, r * 3, r * 1.2, mCorpo); cast.position.y = r * 2.6; v.add(cast);
  const haste = cil(r * 0.18, r * 4, M.inox, 8); haste.position.y = r * 5.5; v.add(haste);
  const vol = new THREE.Mesh(new THREE.TorusGeometry(r * 2.3, r * 0.22, 8, 22), M.vermelho); vol.rotation.x = Math.PI / 2; vol.position.y = r * 7; v.add(vol);
  for (let i = 0; i < 3; i++) { const raio = caixa(r * 4.5, r * 0.2, r * 0.3, M.vermelho); raio.position.y = r * 7; raio.rotation.y = i * Math.PI / 3; v.add(raio); }
  g.add(v);
}
/** Manômetro com mostrador, sifão e válvula de bloqueio. */
function manometro(g, p, r, texto) {
  g.add(entre(V(p.x, p.y + r, p.z), V(p.x, p.y + r + 0.16, p.z), 0.008, M.inox));
  const cx = cil(0.055, 0.035, M.inox, 24); cx.rotation.x = Math.PI / 2; cx.position.set(p.x, p.y + r + 0.215, p.z); g.add(cx);
  const t = textura(128, 128, (c, l) => {
    c.fillStyle = '#f5f5f0'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 3;
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + 1.5 * i / 10); c.beginPath(); c.moveTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); c.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); c.stroke(); }
    c.fillStyle = '#111'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText(texto, 64, 100);
    c.strokeStyle = '#c0392b'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(-0.9) * 44, 64 + Math.sin(-0.9) * 44); c.stroke();
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); face.position.set(p.x, p.y + r + 0.215, p.z + 0.019); g.add(face);
}
/** Faixa de identificação da linha, com o fluido e a seta do sentido. O texto corre ao longo do tubo. */
function faixa(g, p, r, comp, texto, fundo, cor, eixo = 'x') {
  const t = textura(256, 512, (c, l, a) => {
    c.fillStyle = fundo; c.fillRect(0, 0, l, a); c.fillStyle = cor; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const x of [l * 0.25, l * 0.75]) { c.save(); c.translate(x, a / 2); c.rotate(-Math.PI / 2); c.fillText(texto, 0, 0); c.restore(); }
  });
  const f = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.003, r + 0.003, comp, 24, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
  f.position.copy(p); if (eixo === 'x') f.rotation.z = -Math.PI / 2; g.add(f);
}

// ============================================================ GALPÃO
export function ambiente(g) {
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(48, 36), new THREE.MeshStandardMaterial({ map: texConcreto(12, 9), roughness: 0.95, metalness: 0 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(2, 0, 3); piso.receiveShadow = true; piso.userData.dinamico = true; g.add(piso);
  // área do skid: pintura epóxi com faixa amarela de segurança
  const area = caixa(10.4, 0.01, 4.9, mat(0x4d5a5e, 0.1, 0.75)); area.position.set(0, 0.005, 0.45); g.add(area);
  for (const [x, z, lx, lz] of [[0, -2.0, 10.4, 0.1], [0, 2.9, 10.4, 0.1], [-5.2, 0.45, 0.1, 4.9], [5.2, 0.45, 0.1, 4.9]]) { const f = caixa(lx, 0.012, lz, M.seguranca); f.position.set(x, 0.007, z); g.add(f); }
  // canaleta de drenagem com grelha e passarela de pedestres
  const grelha = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.02, 0.3), new THREE.MeshStandardMaterial({ map: texGrade(34, 1), metalness: 0.7, roughness: 0.5 })); grelha.position.set(0, 0.008, 3.25); g.add(grelha);
  const passarela = caixa(30, 0.006, 1.3, mat(0x24543b, 0.05, 0.85)); passarela.position.set(2, 0.004, 4.35); g.add(passarela);
  for (const z of [3.7, 5.0]) { const l = caixa(30, 0.008, 0.08, M.seguranca); l.position.set(2, 0.005, z); g.add(l); }
  // paredes: mureta de concreto e fechamento em chapa
  const mChapa = new THREE.MeshStandardMaterial({ map: texChapa(110, 1), metalness: 0.6, roughness: 0.5 }), mChapa2 = new THREE.MeshStandardMaterial({ map: texChapa(75, 1), metalness: 0.6, roughness: 0.5 });
  const fundoM = caixa(30, 1.2, 0.2, M.concreto); fundoM.position.set(2, 0.6, -4.3); g.add(fundoM);
  const fundoC = new THREE.Mesh(new THREE.BoxGeometry(30, 6.6, 0.06), mChapa); fundoC.position.set(2, 4.5, -4.3); g.add(fundoC);
  const latM = caixa(0.2, 1.2, 20, M.concreto); latM.position.set(-9.4, 0.6, 5.7); g.add(latM);
  const latC = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.6, 20), mChapa2); latC.rotation.y = 0; latC.position.set(-9.4, 4.5, 5.7); g.add(latC);
  // janelas altas (iluminação zenital lateral)
  const vidro = new THREE.MeshStandardMaterial({ color: 0xdff0ff, emissive: 0xbfe0ff, emissiveIntensity: 1.1, roughness: 0.2 });
  for (let x = -8.8; x < 16; x += 4.5) { const j = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.02), vidro); j.position.set(x + 2.25, 6.0, -4.25); g.add(j); }
  // colunas e terças da estrutura metálica
  for (let x = -8.8; x <= 16.5; x += 4.5) perfilI(g, x, -4.1, 7.8, 0, M.estrutura, 0.22);
  for (let z = -0.1; z <= 15; z += 5) perfilI(g, -9.2, z, 7.8, 0, M.estrutura, 0.22);
  for (const y of [2.6, 5.2]) { const t = caixa(30, 0.1, 0.06, M.estrutura); t.position.set(2, y, -4.2); g.add(t); }
  // luminárias industriais
  const luz = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 2.2 });
  for (const [x, z] of [[-4, 0], [3, 0], [-4, 5], [3, 5]]) {
    g.add(entre(V(x, 7.9, z), V(x, 6.9, z), 0.01, M.escuro));
    const cup = cil(0.28, 0.22, M.escuro, 20); cup.position.set(x, 6.8, z); g.add(cup);
    const disco = cil(0.25, 0.01, luz, 20); disco.position.set(x, 6.685, z); g.add(disco);
  }
  // extintor, sinalização e chuveiro lava-olhos
  const ext = cil(0.08, 0.5, M.vermelho, 16); ext.position.set(-4.3, 1.1, -3.92); g.add(ext);
  const p1 = placa(0.3, 0.3, '#c0392b', [['EXTINTOR', 70], ['CO2', 90]]); p1.position.set(-4.3, 1.75, -3.95); g.add(p1);
  const p2 = placa(1.6, 0.6, '#1565c0', [['USO OBRIGATÓRIO DE EPI', 38], ['capacete · óculos · protetor auricular', 22]]); p2.position.set(0.2, 3.6, -4.18); g.add(p2);
  const p3 = placa(1.4, 0.5, '#f2c200', [['ÁREA DE UTILIDADES · TQ-101', 34], ['ÁGUA QUENTE DE PROCESSO', 28]], '#111'); p3.position.set(-6.5, 3.2, -4.18); g.add(p3);
  const p4 = placa(0.5, 0.36, '#f2c200', [['CUIDADO', 80], ['VAPOR · SUPERFÍCIE QUENTE', 30]], '#111'); p4.position.set(4.45, 1.5, 0.06); g.add(p4);
  g.add(entre(V(4.45, 0, 0), V(4.45, 1.32, 0), 0.02, M.escuro));
  const cx = 6.6, cz = 1.6;                                           // lava-olhos de emergência
  g.add(entre(V(cx, 0, cz), V(cx, 2.3, cz), 0.03, M.seguranca), entre(V(cx, 2.3, cz), V(cx, 2.3, cz + 0.5), 0.03, M.seguranca));
  const ducha = cil(0.13, 0.04, M.seguranca, 20); ducha.position.set(cx, 2.27, cz + 0.5); g.add(ducha);
  const bacia = cil(0.17, 0.06, M.seguranca, 20); bacia.position.set(cx, 1.0, cz + 0.22); g.add(bacia); g.add(entre(V(cx, 1.0, cz), V(cx, 1.0, cz + 0.22), 0.02, M.seguranca));
  const p5 = placa(0.4, 0.4, '#1b8a4c', [['LAVA-OLHOS', 60], ['EMERGÊNCIA', 60]]); p5.position.set(cx, 2.65, cz + 0.02); g.add(p5);
  // canto de materiais: palete com tambores
  const pal = caixa(1.2, 0.14, 1.0, mat(0x9b7a52, 0, 0.9)); pal.position.set(9.5, 0.07, -3.2); g.add(pal);
  for (const [x, z, m] of [[9.2, -3.45, M.motor], [9.8, -3.45, M.motor], [9.2, -2.95, M.verde], [9.8, -2.95, M.motor]]) {
    const t = cil(0.28, 0.88, m, 20); t.position.set(x, 0.58, z); g.add(t);
    for (const y of [0.3, 0.86]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.283, 0.012, 6, 20), m); a.rotation.x = Math.PI / 2; a.position.set(x, y, z); g.add(a); }
  }
}

// ============================================================ PLATAFORMA DE ACESSO AO TOPO DO TANQUE
export function plataforma(g) {
  const Y = 2.6, x0 = -1.35, x1 = 1.35, z0 = -1.75, z1 = -0.62;
  for (const x of [x0 + 0.05, x1 - 0.05]) { perfilI(g, x, z1 - 0.05, Y); perfilI(g, x, z0 + 0.05, 4.3); }         // as colunas de trás sobem até a eletrocalha
  for (const x of [-5.2, 5.2]) perfilI(g, x, z0 + 0.05, 4.3);
  const piso = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.035, z1 - z0), new THREE.MeshStandardMaterial({ map: texGrade(18, 8), metalness: 0.7, roughness: 0.5 })); piso.position.set(0, Y, (z0 + z1) / 2); g.add(piso);
  for (const z of [z0, z1]) { const v = caixa(x1 - x0, 0.12, 0.05, M.estrutura); v.position.set(0, Y - 0.07, z); g.add(v); }
  for (const x of [x0, x1]) { const v = caixa(0.05, 0.12, z1 - z0, M.estrutura); v.position.set(x, Y - 0.07, (z0 + z1) / 2); g.add(v); }
  g.add(entre(V(x0 + 0.05, 0.1, z0 + 0.05), V(x1 - 0.05, Y - 0.15, z0 + 0.05), 0.018, M.estrutura), entre(V(x1 - 0.05, 0.1, z0 + 0.05), V(x0 + 0.05, Y - 0.15, z0 + 0.05), 0.018, M.estrutura));   // contraventamento
  // guarda-corpo (com a abertura da escada no lado esquerdo)
  guardaCorpo(g, V(x0, 0, z0), V(x1, 0, z0), Y); guardaCorpo(g, V(x1, 0, z0), V(x1, 0, z1), Y); guardaCorpo(g, V(x0, 0, z1), V(x1, 0, z1), Y);
  guardaCorpo(g, V(x0, 0, z0), V(x0, 0, -1.5), Y); guardaCorpo(g, V(x0, 0, -0.9), V(x0, 0, z1), Y);
  // escada marinheiro com gaiola de proteção
  const xe = x0 - 0.06, za = -1.44, zb = -0.96, zc = (za + zb) / 2;
  for (const z of [za, zb]) g.add(entre(V(xe, 0, z), V(xe, Y + 1.1, z), 0.018, M.seguranca));
  for (let y = 0.3; y < Y + 0.05; y += 0.3) g.add(entre(V(xe, y, za), V(xe, y, zb), 0.012, M.eletro));
  for (let y = 2.1; y <= Y + 1.1; y += 0.5) for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 8, b = Math.PI * (i + 1) / 8, R = 0.36;
    g.add(entre(V(xe - Math.sin(a) * R, y, zc - Math.cos(a) * 0.24), V(xe - Math.sin(b) * R, y, zc - Math.cos(b) * 0.24), 0.01, M.seguranca));
  }
  for (const a of [0.25, 0.5, 0.75]) g.add(entre(V(xe - Math.sin(Math.PI * a) * 0.36, 2.1, zc - Math.cos(Math.PI * a) * 0.24), V(xe - Math.sin(Math.PI * a) * 0.36, Y + 1.1, zc - Math.cos(Math.PI * a) * 0.24), 0.008, M.seguranca));
}

// ============================================================ TANQUE: detalhes e visor de nível
export function detalhesTanque(tq) {
  const anel = cil(0.75, 0.1, M.concreto, 36); anel.position.y = 0.05; tq.add(anel);                              // base de concreto
  // boca de visita com tampa aparafusada
  const ang = -0.95, d = V(Math.sin(ang), 0, Math.cos(ang)), yB = BASE + 2.05;
  const pesc = entre(d.clone().multiplyScalar(0.46).setY(yB), d.clone().multiplyScalar(0.58).setY(yB), 0.2, M.tanque); tq.add(pesc);
  const tampa = entre(d.clone().multiplyScalar(0.58).setY(yB), d.clone().multiplyScalar(0.61).setY(yB), 0.25, M.inox); tq.add(tampa);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, lado = V(Math.cos(ang), 0, -Math.sin(ang)), c = d.clone().multiplyScalar(0.615).setY(yB).addScaledVector(lado, Math.cos(a) * 0.22); c.y += Math.sin(a) * 0.22;
    const p = esfera(0.014, M.escuro); p.position.copy(c); tq.add(p);
  }
  // plaqueta de identificação
  const pl = placa(0.34, 0.2, '#d9dde1', [['TQ-101', 110], ['ÁGUA QUENTE · 2,0 m³', 46], ['Tmáx 95 °C · atmosférico', 40]], '#111');
  const ap = 0.38; pl.position.set(Math.sin(ap) * 0.512, BASE + 1.75, Math.cos(ap) * 0.512); pl.rotation.y = ap; tq.add(pl);
  for (const a of [0.8, 3.94]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 16), M.inox); o.position.set(Math.cos(a) * 0.36, BASE + 2.84, Math.sin(a) * 0.36); o.rotation.y = -a; tq.add(o); }   // olhais de içamento
  // VISOR DE NÍVEL: tubo de vidro em vasos comunicantes com o tanque
  const av = -1.15, r = 0.6, vx = Math.sin(av) * r, vz = Math.cos(av) * r, y0 = BASE + 0.06, y1 = BASE + 2.56;
  for (const y of [y0, y1]) {
    tq.add(entre(V(Math.sin(av) * 0.49, y, Math.cos(av) * 0.49), V(vx, y, vz), 0.018, M.inox));
    const reg = caixa(0.05, 0.05, 0.05, M.aco); reg.position.set(Math.sin(av) * 0.545, y, Math.cos(av) * 0.545); reg.rotation.y = av; tq.add(reg);
    const man = cil(0.03, 0.008, M.vermelho, 12); man.position.set(Math.sin(av) * 0.545, y + 0.045, Math.cos(av) * 0.545); tq.add(man);
  }
  const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, y1 - y0, 16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false }));
  vidro.position.set(vx, (y0 + y1) / 2, vz); vidro.castShadow = false; tq.add(vidro);
  const coluna = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 12).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0x2f9bff }));
  coluna.position.set(vx, BASE, vz); tq.add(coluna);
  for (const dx of [-0.028, 0.028]) tq.add(entre(V(vx + Math.cos(av) * dx, y0, vz - Math.sin(av) * dx), V(vx + Math.cos(av) * dx, y1, vz - Math.sin(av) * dx), 0.005, M.inox));   // hastes de proteção
  const tEsc = textura(64, 1024, (c, l, a) => {                       // escala de 0 a 100 %
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, l, a); c.fillStyle = '#111'; c.font = 'bold 22px sans-serif'; c.textAlign = 'right';
    for (let i = 0; i <= 20; i++) { const y = a - 6 - i / 20 * (a - 12); c.fillRect(l - (i % 2 ? 12 : 22), y - 1, i % 2 ? 12 : 22, 3); if (i % 2 === 0) c.fillText(String(i * 5), l - 26, y + 8); }
  });
  const esc = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 2.5), new THREE.MeshStandardMaterial({ map: tEsc, roughness: 0.6 }));
  esc.position.set(vx - Math.cos(av) * 0.075, BASE + 1.25, vz + Math.sin(av) * 0.075); esc.rotation.y = av; tq.add(esc);
  return { coluna };
}

// ============================================================ ESTAÇÕES DE VÁLVULAS, SUPORTES E IDENTIFICAÇÃO
export function estacoes(g) {
  // ---- água fria: filtro Y, manômetro, bloqueio — LV-104 — bloqueio, com bypass
  gaveta(g, V(-3.2, YA, 0)); gaveta(g, V(-2.0, YA, 0));
  const byA = [V(-3.45, YA, 0), V(-3.45, YA, -0.45), V(-1.75, YA, -0.45), V(-1.75, YA, 0)]; tubo(byA, 0.035, M.tuboAgua, g);
  gaveta(g, V(-2.6, YA, -0.45), 0.036);
  const fy = cil(0.065, 0.22, M.aco, 20); fy.rotation.z = Math.PI / 2; fy.position.set(-4.6, YA, 0); g.add(fy);                  // filtro Y
  g.add(entre(V(-4.6, YA, 0), V(-4.5, YA - 0.2, 0), 0.045, M.aco)); const tf = cil(0.055, 0.02, M.escuro, 16); tf.position.set(-4.49, YA - 0.21, 0); tf.rotation.z = -0.46; g.add(tf);
  manometro(g, V(-4.2, YA, 0), 0.05, 'bar'); manometro(g, V(4.2, YA + (YV - YA), 0), 0.07, 'bar'); manometro(g, V(1.62, 0.75, 1.5), 0.045, 'bar');
  for (const x of [-4.95, -2.3]) suporte(g, x, YA, 0, 0.05);
  g.add(entre(V(-1.5, 2.45, -0.02), V(-1.3, 2.45, -0.55), 0.015, M.estrutura));                                                   // guia do tubo de subida presa à plataforma
  faixa(g, V(-0.85, BASE + 3.2, 0), 0.05, 0.6, 'ÁGUA →', '#0f6b38', '#ffffff');
  faixa(g, V(-3.95, YA, 0), 0.05, 0.34, 'ÁGUA →', '#0f6b38', '#ffffff');
  // ---- vapor: bloqueio — TV-105 — bloqueio, com bypass; linha isolada
  gaveta(g, V(3.35, YV, 0), 0.055); gaveta(g, V(2.05, YV, 0), 0.055);
  tubo([V(3.62, YV, 0), V(3.62, YV, -0.45), V(1.8, YV, -0.45), V(1.8, YV, 0)], 0.05, M.aluminio, g);
  gaveta(g, V(2.7, YV, -0.45), 0.04);
  for (const x of [4.45, 1.45]) suporte(g, x, YV, 0, 0.07);
  for (const x of [4.0, 3.0, 1.55]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 6, 20), M.eletro); c.rotation.y = Math.PI / 2; c.position.set(x, YV, 0); g.add(c); }   // cintas do isolamento
  for (const y of [2.0, 1.6]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 6, 20), M.eletro); c.rotation.x = Math.PI / 2; c.position.set(1.25, y, 0); g.add(c); }
  faixa(g, V(3.88, YV, 0), 0.07, 0.3, '← VAPOR', '#f2f2f2', '#111111');
  // ---- recalque: manômetro, retenção, bloqueio
  const ret = cil(0.07, 0.2, M.aco, 20); ret.rotation.z = Math.PI / 2; ret.position.set(2.05, 0.75, 1.5); g.add(ret);
  const tr = cil(0.06, 0.05, M.aco, 16); tr.position.set(2.05, 0.83, 1.5); g.add(tr);
  for (const x of [1.93, 2.17]) flange(V(x, 0.75, 1.5), V(1, 0, 0), 0.085, M.aco, g);
  gaveta(g, V(2.65, 0.75, 1.5), 0.045);
  for (const x of [3.2, 4.35]) suporte(g, x, 0.75, 1.5, 0.045);
  faixa(g, V(3.78, 0.75, 1.5), 0.045, 0.46, 'ÁGUA QUENTE →', '#0f6b38', '#ffffff');
  // flanges de emenda ao longo das linhas
  for (const [x, y, z, r, m] of [[-4.82, YA, 0, 0.09, M.aco], [-1.5, 1.9, 0, 0.09, M.aco], [4.6, YV, 0, 0.11, M.aco], [4.55, 0.75, 1.5, 0.085, M.aco]]) flange(V(x, y, z), y === 1.9 ? V(0, 1, 0) : V(1, 0, 0), r, m, g);
  // purgador: estação com bloqueios e filtro
  for (const y of [0.34, 0.66]) { const v = caixa(0.07, 0.06, 0.07, M.aco); v.position.set(1.7, y, 0.02); g.add(v); const m = cil(0.035, 0.008, M.vermelho, 12); m.rotation.x = Math.PI / 2; m.position.set(1.7, y, 0.07); g.add(m); }
}

// ============================================================ ELETROCALHA, ELETRODUTOS E AR DE INSTRUMENTO
export function eletrica(g) {
  const Y = 4.3, Z = -1.7;
  const fundo = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.01, 0.3), new THREE.MeshStandardMaterial({ map: texGrade(60, 2), metalness: 0.75, roughness: 0.45 })); fundo.position.set(0, Y, Z); g.add(fundo);
  for (const dz of [-0.15, 0.15]) { const ab = caixa(10.7, 0.07, 0.008, M.eletro); ab.position.set(0, Y + 0.035, Z + dz); g.add(ab); }
  for (const x of [-5.2, -1.3, 1.3, 5.2]) { const m = caixa(0.05, 0.05, 0.42, M.estrutura); m.position.set(x, Y - 0.03, Z); g.add(m); }
  for (let i = 0; i < 4; i++) g.add(entre(V(-5.3, Y + 0.02, Z - 0.09 + i * 0.06), V(5.3, Y + 0.02, Z - 0.09 + i * 0.06), 0.009, M.preto));     // cabos
  // eletrodutos: do instrumento até a eletrocalha, com caixa de passagem na chegada
  const rotas = [
    [V(-3.76, 1.93, 0), V(-3.76, 1.93, Z), V(-3.76, Y, Z)],                                        // FIT-102
    [V(-2.6, 1.583, 0.02), V(-2.6, 1.583, -0.2), V(-2.95, 1.583, -0.2), V(-2.95, 1.583, Z), V(-2.95, Y, Z)],   // FY-104
    [V(2.7, 2.783, 0.02), V(2.7, 2.783, -0.2), V(2.35, 2.783, -0.2), V(2.35, 2.783, Z), V(2.35, Y, Z)],        // FY-105
    [V(0.475, 1.703, 0.541), V(0.85, 1.703, 0.541), V(0.85, 1.703, Z), V(0.85, Y, Z)],             // TIT-103
    [V(0, 0.815, 0.555), V(-0.85, 0.815, 0.555), V(-0.85, 0.815, Z), V(-0.85, Y, Z)],             // LIT-101 (sai para trás do visor)
    [V(1.78, 0.5, 1.5), V(1.78, 0.62, 1.5), V(1.78, 0.62, Z), V(1.78, Y, Z)],                      // motor da bomba
    [V(0.16, 3.79, 0), V(0.34, 3.79, 0), V(0.34, Y, 0), V(0.34, Y, Z)],                            // motor do agitador
    [V(-4.55, 1.95, -1.55), V(-4.55, Y, -1.55), V(-4.55, Y, Z)],                                   // painel
  ];
  for (const r of rotas) { tubo(r, 0.012, M.eletro, g); const cxp = caixa(0.09, 0.09, 0.06, M.eletro); cxp.position.copy(r[r.length - 1]).add(V(0, -0.12, 0)); g.add(cxp); }
  // ar de instrumento: coletor azul e descidas em cobre com filtro-regulador para cada posicionador
  g.add(entre(V(-3.4, 4.12, -1.5), V(3.6, 4.12, -1.5), 0.016, M.azulAr));
  for (const [x, y] of [[-2.45, 1.52], [2.86, 2.72]]) {
    tubo([V(x, 4.12, -1.5), V(x, y, -1.5), V(x, y, 0.03)], 0.007, M.cobre, g);
    const fr = cil(0.03, 0.07, M.aco, 14); fr.position.set(x, y + 0.01, -0.28); g.add(fr);
    const copo = cil(0.026, 0.07, mat(0xcfe6ff, 0, 0.1, { transparent: true, opacity: 0.5 }), 14); copo.position.set(x, y - 0.06, -0.28); g.add(copo);
    const mn = cil(0.022, 0.012, M.inox, 12); mn.rotation.x = Math.PI / 2; mn.position.set(x, y + 0.01, -0.245); g.add(mn);
  }
  faixa(g, V(0.4, 4.12, -1.5), 0.016, 0.5, 'AR DE INSTRUMENTO', '#1e4fa3', '#ffffff');
}

// ============================================================ BOMBA CENTRÍFUGA
/** Bomba de sucção axial e recalque vertical, com mancal, acoplamento com proteção e base. Origem no centro da voluta. */
export function bombaCentrifuga() {
  const b = new THREE.Group();
  const voluta = cil(0.19, 0.1, M.bomba, 36); voluta.rotation.z = Math.PI / 2; b.add(voluta);
  const caracol = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 12, 32), M.bomba); caracol.rotation.y = Math.PI / 2; caracol.castShadow = true; b.add(caracol);
  const tampa = cil(0.14, 0.04, M.bomba, 30); tampa.rotation.z = Math.PI / 2; tampa.position.x = -0.065; b.add(tampa);
  const suc = cil(0.06, 0.36, M.bomba, 20); suc.rotation.z = Math.PI / 2; suc.position.x = -0.26; b.add(suc);
  flange(V(-0.44, 0, 0), V(1, 0, 0), 0.1, M.bomba, b);
  const rec = cil(0.055, 0.16, M.bomba, 20); rec.position.y = 0.24; b.add(rec); flange(V(0, 0.32, 0), V(0, 1, 0), 0.095, M.bomba, b);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = cil(0.012, 0.03, M.escuro, 8); p.rotation.z = Math.PI / 2; p.position.set(-0.09, Math.cos(a) * 0.12, Math.sin(a) * 0.12); b.add(p); }
  const mancal = cil(0.065, 0.2, M.bomba, 20); mancal.rotation.z = Math.PI / 2; mancal.position.x = 0.15; b.add(mancal);
  const peM = caixa(0.1, 0.1, 0.16, M.bomba); peM.position.set(0.15, -0.05, 0); b.add(peM); const peV = caixa(0.08, 0.1, 0.22, M.bomba); peV.position.set(0, -0.15, 0); b.add(peV);
  const acoplamento = caixa(0.09, 0.075, 0.075, M.aco); acoplamento.position.x = 0.31; b.add(acoplamento);
  const prot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.13, 18, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf2c200, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  prot.rotation.z = Math.PI / 2; prot.position.x = 0.31; b.add(prot);
  const motor = new THREE.Group(); motor.rotation.y = Math.PI; motor.position.x = 0.375 + 0.202; b.add(motor);
  const chassi = caixa(1.3, 0.06, 0.42, M.escuro); chassi.position.set(0.42, -0.13, 0); b.add(chassi);
  const bloco = caixa(1.45, 0.15, 0.56, M.concreto); bloco.position.set(0.42, -0.235, 0); b.add(bloco);
  for (const [x, z] of [[-0.15, 0.17], [-0.15, -0.17], [0.98, 0.17], [0.98, -0.17]]) { const ch = cil(0.012, 0.04, M.inox, 8); ch.position.set(x, -0.09, z); b.add(ch); }   // chumbadores
  b.userData = { motor, acoplamento };
  return b;
}

// ============================================================ PAINEL ELÉTRICO LOCAL PL-101
/**
 * Painel com os comandos em tamanho real (furação de 22 mm) e OPERÁVEIS no 3D, iguais aos do painel 2D:
 * botões de impulso LIGA e DESLIGA, cogumelo de emergência com trava, sinaleiros, IHM viva e tomadas de medição.
 * userData: lamp (sinaleiros), botoes (peças que se movem), interativos (clicáveis), ihm (canvas), tomadas (pares 1–5 V).
 */
export function painelEletrico() {
  const p = new THREE.Group(), lamp = {}, botoes = {}, interativos = [], tomadas = {}, Z = 0.212;
  const rod = caixa(0.8, 0.1, 0.4, M.escuro); rod.position.y = 0.05; p.add(rod);
  const arm = caixa(0.8, 1.8, 0.4, M.armario); arm.position.y = 1.0; p.add(arm);
  const porta = caixa(0.74, 1.72, 0.012, M.armario); porta.position.set(0, 1.0, 0.206); p.add(porta);
  for (const y of [0.35, 1.65]) { const d = caixa(0.03, 0.12, 0.02, M.escuro); d.position.set(-0.385, y, 0.2); p.add(d); }      // dobradiças
  const fecho = caixa(0.03, 0.14, 0.03, M.escuro); fecho.position.set(0.33, 0.6, 0.222); p.add(fecho);
  const teto = caixa(0.86, 0.02, 0.46, M.armario); teto.position.y = 1.91; p.add(teto);
  const id = placa(0.5, 0.07, '#111', [['PAINEL LOCAL · PL-101', 60]]); id.position.set(0, 1.8, Z + 0.001); p.add(id);
  // etiqueta gravada acima de cada comando
  const etiqueta = (txt, x, y, larg = 0.075) => { const e = placa(larg, 0.02, '#15181b', [[txt, 110]]); e.position.set(x, y, Z + 0.001); p.add(e); };
  const aro = (x, y, r = 0.0145) => { const a = cil(r, 0.006, M.inox, 24); a.rotation.x = Math.PI / 2; a.position.set(x, y, Z + 0.003); p.add(a); };
  // ---- IHM de 7": a tela é um canvas redesenhado pela cena com os valores do processo
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 240;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mold = caixa(0.25, 0.165, 0.014, M.preto); mold.position.set(0, 1.56, Z + 0.004); p.add(mold);
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.129), new THREE.MeshBasicMaterial({ map: tex })); tela.position.set(0, 1.565, Z + 0.0115); p.add(tela);
  // ---- sinaleiros LED de 22 mm
  const sinal = (nome, x, cor, txt) => {
    aro(x, 1.36);
    const l = esfera(0.0115, mat(cor, 0.0, 0.25, { emissive: cor, emissiveIntensity: 0, transparent: true, opacity: 0.92 })); l.scale.z = 0.7; l.position.set(x, 1.36, Z + 0.006); l.castShadow = false; p.add(l);
    lamp[nome] = l; etiqueta(txt, x, 1.392);
  };
  sinal('LAMP_OPERACAO', -0.24, 0x22c55e, 'OPERAÇÃO'); sinal('LAMP_ALARME', -0.08, 0xef4444, 'ALARME'); sinal('BOMBA_B101', 0.08, 0x3b82f6, 'BOMBA B-101'); sinal('AGITADOR_M101', 0.24, 0x3b82f6, 'AGITADOR M-101');
  // ---- botões de impulso de 22 mm (o atuador afunda quando apertado)
  const botao = (nome, x, m, saliente, txt) => {
    aro(x, 1.23);
    const b = cil(0.0108, 0.012, m, 24); b.rotation.x = Math.PI / 2; b.position.set(x, 1.23, Z + saliente); p.add(b);
    b.userData.painel = { tipo: 'botao', nome }; b.userData.z0 = Z + saliente; botoes[nome] = b; interativos.push(b); etiqueta(txt, x, 1.262);
    const marca = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.012), new THREE.MeshBasicMaterial({ map: textura(64, 64, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); if (nome === 'BT_LIGA') { c.moveTo(32, 12); c.lineTo(32, 52); } else c.arc(32, 32, 19, 0, 7); c.stroke(); }), transparent: true }));
    marca.rotation.x = -Math.PI / 2; marca.position.y = 0.0062; marca.userData.painel = b.userData.painel; b.add(marca);                 // I = liga, O = desliga (IEC 60417)
    const colar = new THREE.Mesh(new THREE.TorusGeometry(0.0128, 0.0016, 8, 28), M.inox); colar.position.set(x, 1.23, Z + 0.006); p.add(colar);
  };
  botao('BT_LIGA', -0.24, M.verde, 0.004, 'LIGA'); botao('BT_DESLIGA', -0.08, M.vermelho, 0.008, 'DESLIGA');
  // ---- botão de emergência tipo cogumelo, com trava: aperta e fica; gira para soltar
  const tEm = textura(256, 256, (c) => {
    c.fillStyle = '#f2c200'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center';
    for (const [txt, a0] of [['EMERGÊNCIA', -Math.PI / 2], ['EMERGÊNCIA', Math.PI / 2]]) { c.save(); c.translate(128, 128); c.rotate(a0 + Math.PI / 2); for (let i = 0; i < txt.length; i++) { c.save(); c.rotate((i - (txt.length - 1) / 2) * 0.2); c.fillText(txt[i], 0, -98); c.restore(); } c.restore(); }
  });
  const fundoE = new THREE.Mesh(new THREE.CircleGeometry(0.036, 36), new THREE.MeshStandardMaterial({ map: tEm, roughness: 0.6 })); fundoE.position.set(0.2, 1.23, Z + 0.0015); p.add(fundoE);
  aro(0.2, 1.23, 0.016);
  const cog = new THREE.Group(); cog.position.set(0.2, 1.23, Z + 0.018); p.add(cog);
  const hasteC = cil(0.011, 0.02, M.vermelho, 20); hasteC.rotation.x = Math.PI / 2; hasteC.position.z = -0.008; cog.add(hasteC);
  const cabeca = cil(0.02, 0.008, M.vermelho, 28); cabeca.rotation.x = Math.PI / 2; cog.add(cabeca);
  const domo = esfera(0.02, M.vermelho); domo.scale.z = 0.35; domo.position.z = 0.004; cog.add(domo);
  for (let i = 0; i < 3; i++) { const s = caixa(0.008, 0.002, 0.0008, M.armario); s.position.set(Math.cos(i * 2.1) * 0.012, Math.sin(i * 2.1) * 0.012, 0.0105); s.rotation.z = i * 2.1 + Math.PI / 2; cog.add(s); }   // setas "gire para soltar"
  cog.traverse(o => { if (o.isMesh) o.userData.painel = { tipo: 'emergencia', nome: 'EMERGENCIA' }; });
  cog.userData.z0 = Z + 0.018; botoes.EMERGENCIA = cog; interativos.push(cog); etiqueta('EMERGÊNCIA', 0.2, 1.285, 0.09);
  // ---- tomadas de medição: 1 a 5 V no resistor de 250 Ω de cada entrada analógica
  const reg = caixa(0.66, 0.1, 0.004, mat(0x2a2f35, 0.3, 0.6)); reg.position.set(0, 1.067, Z + 0.002); p.add(reg);
  const tit = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.0225), new THREE.MeshStandardMaterial({ roughness: 0.7, map: textura(512, 38, (c) => { c.fillStyle = '#2a2f35'; c.fillRect(0, 0, 512, 38); c.fillStyle = '#f1f3f5'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MEDIÇÃO · 1 a 5 V no resistor de 250 Ω', 256, 20); }) }));
  tit.position.set(0, 1.099, Z + 0.0045); p.add(tit);
  ['LIT-101', 'FIT-102', 'TIT-103', 'ZT-104', 'ZT-105'].forEach((tag, k) => {
    const x = -0.26 + k * 0.13, par = [];
    for (const [dx, m] of [[-0.016, M.vermelho], [0.016, M.preto]]) {
      const j = cil(0.006, 0.01, m, 14); j.rotation.x = Math.PI / 2; j.position.set(x + dx, 1.062, Z + 0.007); p.add(j);
      const furo = cil(0.0025, 0.011, M.ouro, 8); furo.rotation.x = Math.PI / 2; furo.position.set(x + dx, 1.062, Z + 0.0075); p.add(furo); par.push(furo);
    }
    const e = placa(0.07, 0.014, '#e9ecef', [[tag, 110]], '#111'); e.position.set(x, 1.038, Z + 0.0045); p.add(e);
    tomadas[tag] = par;
  });
  // ---- chave geral, grelha de ventilação e aviso
  const baseCg = caixa(0.09, 0.09, 0.004, M.seguranca); baseCg.position.set(-0.24, 0.7, Z + 0.002); p.add(baseCg);
  const manCg = caixa(0.022, 0.07, 0.022, M.vermelho); manCg.position.set(-0.24, 0.7, Z + 0.016); manCg.rotation.z = 0.0; p.add(manCg);
  etiqueta('CHAVE GERAL', -0.24, 0.76, 0.09);
  const grelha = caixa(0.22, 0.22, 0.01, M.escuro); grelha.position.set(0.05, 0.4, Z + 0.002); p.add(grelha);
  for (let i = 0; i < 7; i++) { const a = caixa(0.2, 0.012, 0.006, M.armario); a.position.set(0.05, 0.31 + i * 0.03, Z + 0.008); a.rotation.x = 0.5; p.add(a); }
  const raio = placa(0.11, 0.1, '#f2c200', [['⚡', 300]], '#111'); raio.position.set(0.22, 0.78, Z + 0.001); p.add(raio);
  // ---- sinaleiro sonoro no teto
  const haste = cil(0.015, 0.12, M.escuro, 8); haste.position.y = 1.98; p.add(haste);
  const sir = cil(0.05, 0.11, mat(0xff8800, 0.1, 0.4, { emissive: 0xff5500, emissiveIntensity: 0 }), 16); sir.position.y = 2.09; p.add(sir); lamp.SIRENE = sir;
  // tudo o que é fixo vira uma malha por material; ficam soltos só os sinaleiros, os comandos, a tela e as tomadas
  const solto = o => o.traverse(x => { if (x.isMesh) x.userData.dinamico = true; });
  for (const o of [...Object.values(lamp), ...Object.values(botoes), tela, ...Object.values(tomadas).flat()]) solto(o);
  fundir(p);
  p.userData = { lamp, botoes, interativos, tomadas, ihm: { cv, tex, ultimo: '' } };
  return p;
}
