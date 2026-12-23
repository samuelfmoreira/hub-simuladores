/* =====================================================================
   VIEW3D.JS — Vista 3D da bancada (three.js, servido localmente)
   - As placas dos módulos recebem como textura o próprio desenho 2D
     (mesmos textos, símbolos e cores), então 2D e 3D são idênticos.
   - Bornes, botões, seletoras, lâmpadas, relés, SSW-05, motor e cabos
     são objetos 3D com relevo e animação.
   - Interações: clique (cabos/botões/dip/reset), arrastar = girar câmera,
     botão direito = ficha do componente, roda sobre trimpot = ajuste.
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const V = {
  ready: false, container: null, renderer: null, scene: null, camera: null, controls: null,
  kit: null, cb: null, ray: new THREE.Raycaster(), ptr: new THREE.Vector2(), pick: [], meshes: {},
  wiresGroup: null, wireSig: '', rubber: null, hover: null, center: null, plane: null, textures: {}, W: 0, H: 0, discAngle: 0, visible: false,
  root: null, sala: null, alvo: {}, vr: null, esp: null, u: 1, fixos: null, parado: false
};
const SC = 10; // unidades da cena 2D por unidade 3D
const P = (x, y, z) => new THREE.Vector3(x / SC - V.W / 2, -(y / SC) + V.H / 2, z || 0);

const MAT = {
  alum: new THREE.MeshStandardMaterial({ color: 0xd8dadb, metalness: 0.6, roughness: 0.45 }),
  lime: new THREE.MeshStandardMaterial({ color: 0x9fd02c, roughness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.8 }),
  hole: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.6 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x9a9fa4, metalness: 0.5, roughness: 0.5 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x2f6fb0, roughness: 0.55 }),
  blueDark: new THREE.MeshStandardMaterial({ color: 0x1d4470, roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xcf3d2f, roughness: 0.5 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xf5d800, roughness: 0.6 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xc9cbcc, metalness: 0.8, roughness: 0.3 }),
  knob: new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.7 }),
  ssw: new THREE.MeshStandardMaterial({ color: 0xcfd2d5, roughness: 0.7 }),
  acrylic: new THREE.MeshPhysicalMaterial({ color: 0xcfe3f0, transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0 }),
  disc: new THREE.MeshStandardMaterial({ color: 0xcfd4d9, metalness: 0.5, roughness: 0.4 }),
  cavity: new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.95 }),
  profile: new THREE.MeshStandardMaterial({ color: 0xcfd2d3, metalness: 0.7, roughness: 0.35 }),
  limeDark: new THREE.MeshStandardMaterial({ color: 0x86b51f, roughness: 0.7 })
};
const DEPTH = 10; // profundidade do cassete (≈100 mm)
const JACK_COL = { w: 0xf3f1ec, r: 0xd8322a, k: 0x1d1d1d, b: 0x2a68d6, g: 0x1e8d47 };
const WIRE_COL = { preto: 0x1c1c1c, vermelho: 0xd32b22, azul: 0x2a63d4, verde: 0x2d9a49, amarelo: 0xe8c020, branco: 0xf0efe9, cinza: 0x8c8f93 };

/* ---------- textura a partir do SVG 2D ---------- */
function svgToTexture(svgInner, x, y, w, h, scale) {
  return new Promise(resolve => {
    const css = (V.fixos && V.fixos.css) || window.PANEL_SVG_CSS || '';
    const str = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * scale}" height="${h * scale}"><style>${css} .jack circle{display:none} .jack-ring{display:none} .wire{display:none}</style>${(V.fixos && V.fixos.defs) || window.PANEL_SVG_DEFS || ''}${svgInner}</svg>`;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#cfd2d4'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; resolve(t);
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  });
}

function cleanSvgForTexture(moduleEl) {
  const clone = moduleEl.cloneNode(true);
  ['motor-body', 'motor-disc', 'motor-dmg'].forEach(id => { const e = clone.querySelector('#' + id); if (e) e.remove(); });
  clone.querySelectorAll('[id^="lamp-"],[id^="pb-"],[id^="sel-"],[id^="emg-EMG"],[id^="rele-"][id$="-ind"],#ssw-device,#ssw-door,#chavegeral,#disjuntor,#emg-bancada,#bench-led,#dc-led,#dc-prot,#dc-prot-txt,#disj-status,#rede-lbl,[id^="km-tdel-"],[id^="km-tind-"],[id^="km-dialptr-"]').forEach(e => e.remove());
  return clone.outerHTML;
}

/* ---------- construção ---------- */
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(r, h, mat, seg) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 24), mat); m.rotation.x = Math.PI / 2; return m; }
function label(text, w, size, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillRect(0, 0, 256, 64); ctx.font = `bold ${size || 34}px Arial`; ctx.fillStyle = color || '#222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  return m;
}

/* ---------- peças torneadas (bornes, botões, sinaleiros): perfil [raio, altura] girado em torno do eixo que sai do painel ---------- */
const GEO = {};
function torneado(chave, perfil, seg) {
  if (!GEO[chave]) GEO[chave] = new THREE.LatheGeometry(perfil.map(([r, z]) => new THREE.Vector2(r, z)), seg || 32).rotateX(Math.PI / 2);
  return GEO[chave];
}
const duasFaces = (m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
const duasFacesDe = (m) => { m.side = THREE.DoubleSide; return m; };
const MATL = {
  chrome: new THREE.MeshStandardMaterial({ color: 0xdfe2e4, metalness: 0.95, roughness: 0.16, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.6, side: THREE.DoubleSide }),
  brass: new THREE.MeshStandardMaterial({ color: 0xcaa24a, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }),
  red: new THREE.MeshStandardMaterial({ color: 0xd22f24, roughness: 0.42, side: THREE.DoubleSide }),
  cream: new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.55 }),
  screw: new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 0.9, roughness: 0.3 }),
  brassEscuro: new THREE.MeshStandardMaterial({ color: 0x7d6a34, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 }),
  green: new THREE.MeshStandardMaterial({ color: 0x3aa655, roughness: 0.5 })
};
const JACK_MAT = {};
/** textura desenhada na hora (placas, etiquetas, avisos) */
function tela(w, h, desenha) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; desenha(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function placa(w, h, tex, x, y, z, opts) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.6 }, opts || {}))); m.position.set(x, y, z); return m; }
/** parafuso de fenda visto de frente */
function parafuso(r, x, y, z) { const g = new THREE.Group(); const c = cyl(r, 0.14, MATL.screw, 14); g.add(c); const f = box(r * 1.5, r * 0.26, 0.05, MATL.rubber, 0, 0, 0.08); f.rotation.z = (x * 7 + y * 3) % 3; g.add(f); g.position.set(x, y, z); return g; }
/** o que o óculos pode acionar: guarda a peça para a página do celular saber onde ela está */
function alvo(id, obj, raio) { V.alvo[id] = { obj, raio }; }

function addJack(j) {
  const g = new THREE.Group();
  const p = P(j.x, j.y, 1.2); g.position.copy(p);
  const cm = JACK_MAT[j.color] || (JACK_MAT[j.color] = new THREE.MeshStandardMaterial({ color: JACK_COL[j.color], roughness: 0.4, side: THREE.DoubleSide }));
  // borne de segurança de 4 mm: colar isolante com chanfro, luva recuada e contato de latão no fundo
  const collar = new THREE.Mesh(torneado('jackColar', [[0.98, 0.5], [0.98, 1.24], [1.16, 1.38], [1.48, 1.3], [1.62, 1.04], [1.62, 0.28], [1.86, 0.14], [1.86, 0]], 28), cm); g.add(collar);
  const inner = new THREE.Mesh(torneado('jackLuva', [[0.3, 0.3], [0.3, 0.9], [0.98, 0.9], [0.98, 0.5]], 20), MATL.dark); g.add(inner);
  const hole = new THREE.Mesh(torneado('jackContato', [[0, 0.32], [0.3, 0.32]], 12), MATL.brassEscuro); g.add(hole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3f8ae0 })); ring.position.z = 1.3; ring.visible = false; g.add(ring);
  collar.userData = inner.userData = hole.userData = { kind: 'jack', id: j.id, comp: j.id };
  V.pick.push(collar, inner, hole);
  V.meshes['jack:' + j.id] = { g, ring };
  V.parent.add(g);
}

let HALO = null;
function haloTex() { return HALO || (HALO = tela(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); })); }
function addLamp(l) {
  const g = new THREE.Group(); g.position.copy(P(l.x, l.y, 1.2)); const r = l.r / SC;
  // sinaleiro: aro cromado, lente de policarbonato em cúpula e brilho em volta quando aceso
  const bezel = new THREE.Mesh(torneado('lampAro' + r, [[r * 0.9, 0.45], [r + 0.04, 0.82], [r + 0.3, 0.78], [r + 0.44, 0.5], [r + 0.44, 0], [r * 0.8, 0]]), MATL.chrome); g.add(bezel);
  const base = cyl(r * 0.92, 0.5, MATL.dark); base.position.z = 0.25; g.add(base);
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(l.color), emissive: new THREE.Color(l.color), emissiveIntensity: 0, roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.2, transparent: true, opacity: 0.94 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.74), mat); dome.position.z = 0.55; g.add(dome);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(l.color), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); halo.scale.set(r * 5.2, r * 5.2, 1); halo.position.z = r * 0.9; halo.visible = false; g.add(halo);
  dome.userData = base.userData = bezel.userData = { kind: 'lamp', id: l.id, comp: l.id }; V.pick.push(dome, bezel);
  V.meshes['lamp:' + l.id] = { mat, dome, halo };
  V.parent.add(g);
}

const ARO = [[2.78, 0.9], [2.92, 1.14], [3.28, 1.16], [3.62, 0.96], [3.78, 0.5], [3.78, 0], [2.6, 0]];
function addPB(a) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2));
  // botão de impulso rasante: aro cromado e tampa colorida levemente abaulada
  const ring = new THREE.Mesh(torneado('aro', ARO), MATL.chrome); g.add(ring);
  const inner = cyl(2.8, 0.9, MAT.knob); inner.position.z = 0.45; g.add(inner);
  const cap = new THREE.Mesh(torneado('pbTampa', [[0, 0.46], [1.5, 0.42], [2.3, 0.28], [2.6, 0.02], [2.66, -0.8], [0, -0.8]]), new THREE.MeshStandardMaterial({ color: new THREE.Color(a.color), roughness: 0.36, side: THREE.DoubleSide })); cap.position.z = 1.6; g.add(cap);
  cap.userData = ring.userData = { kind: 'pb', id: a.id, comp: a.id }; V.pick.push(cap, ring);
  V.meshes['pb:' + a.id] = { cap }; alvo('act:' + a.id, cap, 0.034); V.parent.add(g);
}
function addSelector(a) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2)); g.scale.setScalar((a.r || 36) / 36);
  // chave seletora de 2 posições: aro cromado, corpo preto e manopla com o traço branco
  const ring = new THREE.Mesh(torneado('aro', ARO), MATL.chrome); g.add(ring);
  const body = new THREE.Mesh(torneado('selCorpo', [[0, 2.45], [2.2, 2.45], [2.7, 2.15], [2.9, 1.1], [2.9, 0.3], [0, 0.3]]), MATL.dark); g.add(body);
  const knob = new THREE.Group(); knob.position.z = 2.4;
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.74, 4.5, 6, 14), MAT.knob); bar.scale.set(1, 1, 1.3); bar.position.z = 0.7; knob.add(bar);
  const stripe = box(0.34, 2.3, 0.14, MAT.white, 0, 1.6, 1.64); knob.add(stripe);
  g.add(knob);
  bar.userData = body.userData = ring.userData = { kind: 'sel', id: a.id, comp: a.id }; V.pick.push(bar, body, ring);
  V.meshes['sel:' + a.id] = { knob }; alvo('act:' + a.id, body, 0.036 * (a.r || 36) / 36); V.parent.add(g);
}
let EMG_TEX = null;
function emgTex() {
  return EMG_TEX || (EMG_TEX = tela(512, 512, (c) => {
    c.fillStyle = '#f6d500'; c.beginPath(); c.arc(256, 256, 254, 0, 7); c.fill(); c.strokeStyle = '#b89c00'; c.lineWidth = 6; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.stroke();
    const arco = (txt, r, a0, sentido) => { c.fillStyle = '#16181a'; c.font = 'bold 50px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; const passo = 0.218 * sentido; let a = a0 - passo * (txt.length - 1) / 2;
      for (const ch of txt) { c.save(); c.translate(256 + r * Math.cos(a), 256 + r * Math.sin(a)); c.rotate(a + Math.PI / 2 * sentido); c.fillText(ch, 0, 0); c.restore(); a += passo; } };
    arco('EMERGÊNCIA', 214, -Math.PI / 2, 1); arco('DESLIGA', 214, Math.PI / 2, -1);
  }));
}
function addEstop(a, cb) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2)); if (a.r) g.scale.set(a.r / 58, a.r / 58, 1);
  // botão de emergência: etiqueta amarela "EMERGÊNCIA / DESLIGA", colar preto e cogumelo vermelho com trava
  const disc = cyl(5.8, 0.5, MAT.yellow, 40); disc.position.z = 0.25; g.add(disc);
  const rot = new THREE.Mesh(new THREE.CircleGeometry(5.8, 48), new THREE.MeshStandardMaterial({ map: emgTex(), roughness: 0.6 })); rot.position.z = 0.52; g.add(rot);
  const stem = new THREE.Mesh(torneado('emgColar', [[0, 2.1], [2.5, 2.1], [2.75, 1.9], [2.75, 0.9], [3.1, 0.7], [3.1, 0.5], [0, 0.5]]), MATL.dark); g.add(stem);
  const cap = new THREE.Mesh(torneado('emgCogumelo', [[0, 1.25], [1.9, 1.16], [3.3, 0.74], [4.0, 0.12], [4.08, -0.5], [3.7, -0.92], [2.5, -1.08], [2.5, -1.5], [0, -1.5]], 40), MATL.red); cap.position.z = 3.4; g.add(cap);
  cap.userData = disc.userData = rot.userData = { kind: cb || 'estop', id: a.id, comp: a.id }; V.pick.push(cap, disc, rot);
  V.meshes['estop:' + a.id] = { cap }; alvo(cb ? 'bancada:emergencia' : 'act:' + a.id, cap, 0.05 * (a.r ? a.r / 58 : 1)); V.parent.add(g);
}

async function addSSW(m) {
  // base azul (fixada no painel) + tampa cinza com relevo + porta aberta
  const L = V.fixos.L;
  const ox = L.ox, oy = L.oy, w = L.w, h = L.h;
  const g = new THREE.Group(); g.position.copy(P(ox + w / 2, oy + h / 2, 1.2));
  const navy = new THREE.MeshStandardMaterial({ color: 0x2c4263, roughness: 0.6 });
  const base = box((w + 14) / SC, (h + 10) / SC, 2.6, navy, 0, 0, 1.3); g.add(base);
  // aletas de ventilação da base
  for (let i = 0; i < 8; i++) g.add(box(0.5, 2.4, 2.8, MAT.dark, -8 + i * 2.3, h / SC / 2 - 1.2, 1.3));
  let frontMat = MAT.ssw;
  if (V.fixos.ssw) {
    const tex = await svgToTexture(V.fixos.ssw, ox, oy, w, h, 3);
    if (tex) frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  }
  const depth = 6.4, z0 = 2.6;
  const mats = [MAT.ssw, MAT.ssw, MAT.ssw, MAT.ssw, frontMat, MAT.ssw];
  const body = new THREE.Mesh(new THREE.BoxGeometry(w / SC, h / SC, depth), mats); body.position.z = z0 + depth / 2; g.add(body);
  body.userData = base.userData = { kind: 'info', comp: 'SSW' }; V.pick.push(body, base);
  const Z = z0 + depth + 0.02;
  const at = (x, y) => [(x - w / 2) / SC, -(y - h / 2) / SC];
  // LEDs
  const leds = {};
  Object.entries(L.leds).forEach(([id, dy]) => {
    const col = (id === 'run' || id === 'ready') ? 0x2ecc71 : 0xff3b30;
    const mat = new THREE.MeshStandardMaterial({ color: col === 0x2ecc71 ? 0x123a1e : 0x3a1010, emissive: new THREE.Color(col), emissiveIntensity: 0 });
    const [x, y] = at(L.ledX + 4, dy + 2.2);
    const led = box(0.8, 0.45, 0.25, mat, x, y, Z + 0.12); g.add(led); leds[id] = mat;
  });
  // trimpots
  const trims = {};
  Object.entries(L.trims).forEach(([id, [dx, dy]]) => {
    const [x, y] = at(dx, dy);
    const tg = new THREE.Group(); tg.position.set(x, y, Z);
    const base2 = cyl(1.4, 0.8, MAT.metal); base2.position.z = 0.4; tg.add(base2);
    const head = cyl(0.9, 0.5, MAT.white); head.position.z = 0.95; tg.add(head);
    const ptrG = new THREE.Group(); ptrG.position.z = 1.2; const ptr = box(0.22, 1.1, 0.2, MAT.dark, 0, 0.5, 0); ptrG.add(ptr); tg.add(ptrG);
    base2.userData = head.userData = ptr.userData = { kind: 'trim', id, comp: 'SSW' }; V.pick.push(base2, head, ptr);
    g.add(tg); trims[id] = ptrG;
  });
  // dip
  const dips = [];
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(L.dips.x + L.dips.w / 2, L.dips.y0 + i * L.dips.dy + 5.5);
    const slot = box(L.dips.w / SC, 0.9, 0.2, MAT.alum, x, y, Z + 0.1); slot.userData = { kind: 'dip', i, comp: 'SSW' }; V.pick.push(slot); g.add(slot);
    const off = (L.dips.w - L.dips.sl) / 2 / SC - 0.15;
    const sl = box(L.dips.sl / SC, 0.7, 0.35, MAT.dark, x - off, y, Z + 0.3); sl.userData = { kind: 'dip', i, comp: 'SSW' }; V.pick.push(sl); g.add(sl); dips.push({ sl, x, off });
  }
  // reset
  const [rx, ry] = at(L.reset[0], L.reset[1]);
  const rst = cyl(0.55, 0.6, MAT.dark); rst.position.set(rx, ry, Z + 0.2); rst.userData = { kind: 'reset', comp: 'SSW' }; V.pick.push(rst); g.add(rst);
  // furos dos bornes
  [...L.termsTop, ...L.termsBot].forEach(([dx, dy]) => { const [x, y] = at(dx, dy); const hole = cyl(0.95, 0.8, MAT.hole); hole.position.set(x, y, Z - 0.2); g.add(hole); });
  [...L.ctrl, ...L.out].forEach(([dx, dy]) => { const [x, y] = at(dx, dy); const hole = cyl(0.4, 0.6, MAT.hole); hole.position.set(x, y, Z - 0.1); g.add(hole); });
  // porta aberta: dobradiça na borda esquerda da tampa, gira ~110° para fora
  const dw = 11.6, dh = 23.6, dt = 0.7;
  const doorG = new THREE.Group();
  doorG.position.set(-w / SC / 2, -(L.door.y + L.door.h / 2 - oy - h / 2) / SC, Z);
  const doorTex = label('WEG  SSW 05  SOFT-STARTER Plus', dw, 22, '#1d3f73');
  const doorMats = [MAT.ssw, MAT.ssw, MAT.ssw, MAT.ssw, MAT.ssw, MAT.ssw];
  const door = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dt), doorMats); door.position.set(dw / 2, 0, dt / 2); doorG.add(door);
  doorTex.position.set(dw / 2, 0, -0.01); doorTex.rotation.y = Math.PI; doorG.add(doorTex);
  const sticker = box(2.2, 6.4, 0.05, MAT.white, dw / 2 + 1, -1.5, dt + 0.03); doorG.add(sticker);
  const latch = box(1.0, 2.6, 0.9, MAT.alum, dw - 0.4, 0, dt + 0.3); doorG.add(latch);
  doorG.rotation.y = -1.95;
  door.userData = { kind: 'info', comp: 'SSW' }; V.pick.push(door);
  g.add(doorG);
  V.meshes.ssw = { leds, trims, dips, rst, Z };
  // ---- o que a SSW-05 de verdade tem e o desenho 2D não mostra
  // cabos de potência saindo dos bornes de cima e de baixo, com a abraçadeira, e entrando na placa pelo passa-fio
  const fio = (pts, cor, r) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz))), 16, r || 0.24, 6, false), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 })));
  const topo = h / SC / 2, lado = w / SC / 2;
  L.termsTop.forEach(([dx, dy], i) => { const [x1, y1] = at(dx, dy); fio([[x1, y1, Z - 0.2], [x1, y1 + 0.4, Z + 0.9], [x1 * 0.5, topo + 0.6, Z - 0.6], [x1 * 0.18 - 0.4 + i * 0.4, topo + 1.5, z0 + 1.6], [-0.4 + i * 0.4, topo + 1.75, 0.2]], 0x1b1b1b); });
  L.termsBot.forEach(([dx, dy], i) => { const [x1, y1] = at(dx, dy); fio([[x1, y1, Z - 0.2], [x1, y1 - 0.4, Z + 0.9], [x1 * 0.5, -topo - 0.6, Z - 0.6], [x1 * 0.18 - 0.4 + i * 0.4, -topo - 1.5, z0 + 1.6], [-0.4 + i * 0.4, -topo - 1.75, 0.2]], 0x1b1b1b); });
  L.ctrl.forEach(([dx, dy], i) => { const [x1, y1] = at(dx, dy); fio([[x1, y1, Z - 0.1], [x1 + 0.1, y1 + 0.3, Z + 0.7], [lado + 0.5, y1 + 1.2 - i * 0.2, Z - 1.2], [lado + 1.25, y1 + 1.4 - i * 0.25, 0.2]], 0x2a68d6, 0.13); });
  [[0, topo + 1.75], [0, -topo - 1.75]].forEach(([px, py]) => { const pf = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.28, 8, 20), MATL.rubber); pf.position.set(px, py, 0.1); g.add(pf); });
  g.add(box(1.5, 0.35, 0.5, MATL.rubber, 0, topo + 1.1, z0 + 2.3), box(1.5, 0.35, 0.5, MATL.rubber, 0, -topo - 1.1, z0 + 2.3));
  // parafusos de fixação da base azul e os parafusos dos bornes de potência
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => g.add(parafuso(0.32, sx * (lado + 0.35), sy * (topo + 0.1), 2.62)));
  [...L.termsTop, ...L.termsBot].forEach(([dx, dy]) => { const [x1, y1] = at(dx, dy); const pz = parafuso(0.55, x1, y1 + (dy < h / 2 ? -1.55 : 1.55), Z + 0.04); g.add(pz); });
  // lateral direita: aletas moldadas e a etiqueta de identificação do produto
  for (let i = 0; i < 7; i++) g.add(box(0.12, 0.35, depth - 1.6, MAT.dark, lado + 0.02, topo - 3 - i * 0.9, z0 + depth / 2));
  const etq = placa(depth - 1.4, 5.2, tela(360, 300, (c) => { c.fillStyle = '#f3f3ef'; c.fillRect(0, 0, 360, 300); c.fillStyle = '#12356b'; c.fillRect(0, 0, 360, 64); c.fillStyle = '#fff'; c.font = 'bold italic 44px Arial'; c.textBaseline = 'middle'; c.fillText('SSW-05 Plus', 14, 34);
    c.fillStyle = '#1a1c1e'; c.font = 'bold 26px Arial'; c.fillText('SOFT-STARTER', 14, 96); c.font = '22px Arial'; ['Rede: 220-460 V 3~ 50/60 Hz', 'Corrente nominal: 3 A', 'Eletrônica: 90-250 Vca', 'Grau de proteção: IP00'].forEach((t, i) => c.fillText(t, 14, 138 + i * 34));
    c.fillStyle = '#16181a'; for (let i = 0; i < 46; i++) { const wq = 2 + (i * 7 % 5); c.fillRect(14 + i * 7, 268, wq > 4 ? 4 : wq, 24); } }), lado + 0.03, -topo + 4.2, z0 + depth / 2); etq.rotation.y = Math.PI / 2; g.add(etq);
  // advertência na base (choque elétrico: aguardar a descarga)
  const adv = placa(3.2, 1.5, tela(200, 94, (c) => { c.fillStyle = '#f5d800'; c.fillRect(0, 0, 200, 94); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(3, 3, 194, 88); c.fillStyle = '#111'; c.beginPath(); c.moveTo(34, 16); c.lineTo(60, 70); c.lineTo(8, 70); c.closePath(); c.fill(); c.fillStyle = '#f5d800'; c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.fillText('!', 34, 64); c.fillStyle = '#111'; c.font = 'bold 19px Arial'; c.textAlign = 'left'; c.fillText('PERIGO', 72, 36); c.font = '14px Arial'; c.fillText('Tensão perigosa', 72, 58); c.fillText('nos bornes', 72, 76); }), lado + 0.03, topo - 1.6, z0 + depth - 2.2); adv.rotation.y = Math.PI / 2; g.add(adv);
  alvo('ssw:reset', rst, 0.03);
  V.parent.add(g);
}

function addKA(block, m) {
  const r = block.relay, rw = r.w || 60, rh = r.h || 78, km = !!r.w;
  const g = new THREE.Group(); g.position.copy(P(r.x + rw / 2, r.y + rh / 2, 1.2));
  const holder = box(rw / SC + 1.4, rh / SC + 1.6, 1.1, new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.8 }), 0, 0, 0.55); g.add(holder);
  const tex = V.textures[m.id];
  const crop = (cx, cy, cw, ch) => { if (!tex) return MAT.white; const t = tex.clone(); t.needsUpdate = true; t.repeat.set(cw / m.w, ch / m.h); t.offset.set((cx - m.x) / m.w, 1 - (cy - m.y + ch) / m.h); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); };
  const bodyMat = new THREE.MeshStandardMaterial({ color: km ? 0x3a4b5c : 0x4b5057, roughness: 0.7 });
  const depth = km ? 6.2 : 4.6;
  const body = new THREE.Mesh(new THREE.BoxGeometry(rw / SC, rh / SC, depth), [bodyMat, bodyMat, bodyMat, bodyMat, crop(r.x, r.y, rw, rh), bodyMat]); body.position.z = 1.1 + depth / 2; g.add(body);
  const tabMat = new THREE.MeshStandardMaterial({ color: 0x1f5fb8, emissive: 0x1f5fb8, emissiveIntensity: 0.25 });
  let tab;
  if (km) {
    // face branca com a tampa transparente, em relevo sobre a base escura
    const fx = r.x + 2, fy = r.y + 26, fw = rw - 2, fh = rh - 52, fd = 2.0;
    const front = new THREE.Mesh(new THREE.BoxGeometry(fw / SC, fh / SC, fd), [MAT.white, MAT.white, MAT.white, MAT.white, crop(fx, fy, fw, fh), MAT.white]);
    front.position.set((fx + fw / 2 - r.x - rw / 2) / SC, -(fy + fh / 2 - r.y - rh / 2) / SC, 1.1 + depth + fd / 2); g.add(front);
    tab = box(1.6, 0.8, 0.3, tabMat, (r.x + 42 - r.x - rw / 2) / SC, -(r.y + 104 - r.y - rh / 2) / SC, 1.1 + depth + fd + 0.12); g.add(tab);
    const cover = new THREE.Mesh(new THREE.BoxGeometry((fw + 4) / SC, (rh - 156) / SC, 0.5), new THREE.MeshPhysicalMaterial({ color: 0xdcecf4, transparent: true, opacity: 0.28, roughness: 0.1 }));
    cover.position.set((fx + fw / 2 + 2 - r.x - rw / 2) / SC, -(r.y + 92 + (rh - 156) / 2 - r.y - rh / 2) / SC, 1.1 + depth + fd + 0.3); g.add(cover);
    front.userData = { kind: 'info', comp: block.id }; V.pick.push(front);
  } else { tab = box(0.6, 0.9, 0.3, tabMat, 0.9, 0.35, 1.1 + 4.6 + 0.12); g.add(tab); }
  // fios saindo dos bornes superiores para a fenda do painel
  const n = km ? 4 : 5; // (fios inferiores do contator ficam atrás do módulo)
  for (let k = 0; k < n; k++) {
    const x = km ? -3.2 + k * 2.0 : -2.2 + k * 1.1, top = rh / SC / 2 - 1;
    const a = new THREE.Vector3(x, top, depth + 1.3), b = new THREE.Vector3(x + 0.5, top + 3.7, 1.5);
    const mid = new THREE.Vector3(x + 0.3, top + 2.4, depth + 0.8);
    const col = km ? (k === 3 ? 0xe0432b : 0x1c1c1c) : 0xe0432b;
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 10, km ? 0.2 : 0.14, 6, false), new THREE.MeshStandardMaterial({ color: col })));
  }
  // parafusos dos bornes (em relevo sobre o desenho da face) e a trava do trilho
  if (!km) for (let k = 0; k < 5; k++) for (const sy of [-1, 1]) g.add(parafuso(0.3, -2.2 + k * 1.1, sy * (rh / SC / 2 - 0.85), 1.1 + depth + 0.04));
  else for (let k = 0; k < 4; k++) for (const sy of [-1, 1]) g.add(parafuso(0.42, -3.2 + k * 2.0, sy * (rh / SC / 2 - 1.1), 1.1 + depth + 0.04));
  g.add(box(1.6, 0.7, 1.0, MAT.frame, 0, -rh / SC / 2 - 0.55, 0.9));
  body.userData = holder.userData = { kind: 'info', comp: block.id }; V.pick.push(body, holder);
  V.meshes['ka:' + block.id] = { indMat: tabMat, tab, y0: tab.position.y }; V.parent.add(g);
}

/* ---------- Motor: modelo 3D real (convertido do STEP por tools/build-motor3d.js) ----------
   A malha vem em window.SSW_MOTOR3D (public/js/motor3d-data.js): milímetros, eixo ao longo de X,
   caixa de ligação em +Z. Aqui o motor fica "em pé" na placa: ponta de eixo para cima (disco na
   caixa de acrílico) e caixa de ligação virada para quem olha. Rotor, eixo e ventilador giram. */
const MOTOR_MAT = {
  blueShell: new THREE.MeshStandardMaterial({ color: 0x0a5aa0, roughness: 0.5, metalness: 0.15 }),
  blackShell: new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.6, metalness: 0.1 }),
  black: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.7 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: 0.8, roughness: 0.3 }),
  dsteel: new THREE.MeshStandardMaterial({ color: 0x8f9499, metalness: 0.7, roughness: 0.4 }),
  core: new THREE.MeshStandardMaterial({ color: 0x5d6166, metalness: 0.5, roughness: 0.6 }),
  statorCore: new THREE.MeshStandardMaterial({ color: 0x5d6166, metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }),
  copper: new THREE.MeshStandardMaterial({ color: 0xc8742f, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }),
  cage: new THREE.MeshStandardMaterial({ color: 0xd6d8dc, metalness: 0.7, roughness: 0.35 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xcdaa50, metalness: 0.8, roughness: 0.35 }),
  board: new THREE.MeshStandardMaterial({ color: 0x5a301a, roughness: 0.8 }),
  gland: new THREE.MeshStandardMaterial({ color: 0x77787a, roughness: 0.6 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xd6d8dc, metalness: 0.6, roughness: 0.4 })
};
const MOTOR_SCALE = 0.065;   // unidades 3D por milímetro do modelo
let MOTOR_GEO = null, motorXray = false;

function b64Array(str, Type) {
  const bin = atob(str), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}
/* Normais com quinas vivas: suaviza só entre faces com ângulo menor que ~35° */
function creasedGeometry(pos, idx, cosA) {
  const nT = idx.length / 3, fn = new Float32Array(nT * 3), fu = new Float32Array(nT * 3);
  const cnt = new Uint32Array(pos.length / 3 + 1);
  for (let t = 0; t < nT; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    fn[t * 3] = nx; fn[t * 3 + 1] = ny; fn[t * 3 + 2] = nz;           // ponderada pela área
    fu[t * 3] = nx / l; fu[t * 3 + 1] = ny / l; fu[t * 3 + 2] = nz / l; // unitária
    cnt[idx[t * 3] + 1]++; cnt[idx[t * 3 + 1] + 1]++; cnt[idx[t * 3 + 2] + 1]++;
  }
  for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1];
  const fill = cnt.slice(0, -1), adj = new Uint32Array(idx.length);
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) adj[fill[idx[t * 3 + k]]++] = t;
  const P3 = new Float32Array(nT * 9), N3 = new Float32Array(nT * 9);
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
    const v = idx[t * 3 + k], o = t * 9 + k * 3;
    P3[o] = pos[v * 3]; P3[o + 1] = pos[v * 3 + 1]; P3[o + 2] = pos[v * 3 + 2];
    let nx = 0, ny = 0, nz = 0;
    for (let j = cnt[v]; j < cnt[v + 1]; j++) {
      const g = adj[j];
      if (g === t || fu[g * 3] * fu[t * 3] + fu[g * 3 + 1] * fu[t * 3 + 1] + fu[g * 3 + 2] * fu[t * 3 + 2] > cosA) { nx += fn[g * 3]; ny += fn[g * 3 + 1]; nz += fn[g * 3 + 2]; }
    }
    const l = Math.hypot(nx, ny, nz) || 1; N3[o] = nx / l; N3[o + 1] = ny / l; N3[o + 2] = nz / l;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P3, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N3, 3));
  return geo;
}
function motorGeometries() {
  if (MOTOR_GEO) return MOTOR_GEO;
  const D = window.SSW_MOTOR3D; if (!D) return null;
  MOTOR_GEO = D.g.map(g => {
    const q = b64Array(g.p, Uint16Array), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) { const a = i % 3; pos[i] = D.min[a] + q[i] / 65535 * (D.max[a] - D.min[a]); }
    return { m: g.m, r: g.r, geo: creasedGeometry(pos, b64Array(g.i, g.w === 4 ? Uint32Array : Uint16Array), Math.cos(35 * Math.PI / 180)) };
  });
  return MOTOR_GEO;
}
function applyMotorXray() {
  [MOTOR_MAT.blueShell, MOTOR_MAT.blackShell].forEach(mt => { mt.transparent = motorXray; mt.opacity = motorXray ? 0.16 : 1; mt.depthWrite = !motorXray; mt.needsUpdate = true; });
  const M = V.meshes.motor; if (M && M.tag) M.tag.visible = !motorXray;
  // "por dentro": além da carcaça transparente, o estator (núcleo + enrolamento) é cortado para deixar o rotor de gaiola à vista
  [MOTOR_MAT.statorCore, MOTOR_MAT.copper].forEach(mt => { mt.clippingPlanes = motorXray && M && M.cut ? [M.cut] : null; mt.needsUpdate = true; });
}
function setMotorXray(on) { motorXray = !!on; applyMotorXray(); }

/* Monta o modelo (em mm, na orientação do STEP). Devolve o grupo e a parte que gira. */
function buildMotorModel() {
  const geos = motorGeometries(); if (!geos) return null;
  const mg = new THREE.Group(), rotG = new THREE.Group();
  const rot = [];
  geos.forEach(p => { const mesh = new THREE.Mesh(p.geo, (p.m === 'core' && !p.r ? MOTOR_MAT.statorCore : MOTOR_MAT[p.m]) || MAT.metal); if (/Shell$/.test(p.m)) mesh.renderOrder = 2; (p.r ? rotG : mg).add(mesh); if (p.r) rot.push({ m: p.m, mesh }); });
  mg.add(rotG);
  return { mg, rotG, rot };
}

/* ---------- Rotação realista: velocidade real + rastro de movimento ----------
   O ângulo avança na rotação verdadeira (1800 rpm = 30 voltas por segundo). Nessa velocidade a tela
   (60 quadros/s) mostraria as peças "paradas" ou pulando; por isso as peças que não são redondas
   (chaveta, pás do ventilador, barras da gaiola, raios e marca do disco) são desenhadas GHOSTS vezes,
   espalhadas pelo ângulo percorrido em 1/12 s (persistência da visão): devagar parecem sólidas,
   acelerando viram um arco borrado e, acima de ~720 rpm, um anel contínuo — como num motor de verdade.
   O que é redondo (eixo, cubo, anéis) continua sólido porque as cópias caem umas sobre as outras.
   As quantidades de cópias são números PRIMOS de propósito: com 8 raios ou N pás iguais, um número
   "redondo" de cópias cairia sempre nos mesmos ângulos e desenharia riscos em vez de um borrão liso. */
const GHOSTS = 17, GHOSTS_KEY = 41, GHOSTS_DOT = 47, BLUR_TIME = 1 / 12;
const GHOST_MAT = {};
function ghostMaterial(key, base, count) {
  // opacidade tal que todas as cópias sobrepostas (motor devagar) dão 99 % — a peça parece sólida
  if (!GHOST_MAT[key]) { const g = base.clone(); g.transparent = true; g.opacity = 1 - Math.pow(0.01, 1 / count); g.depthWrite = false; GHOST_MAT[key] = g; }
  return GHOST_MAT[key];
}
const _gm = new THREE.Matrix4(), _gt = new THREE.Matrix4();
function setMotorBlur(M, rpm, dir) {
  const moving = rpm >= 1;
  let sweep = Math.min(Math.PI * 2, rpm * Math.PI / 30 * BLUR_TIME);
  const full = sweep >= Math.PI * 2 - 1e-3;
  const sig = (moving ? Math.round(sweep * 400) * (dir < 0 ? -1 : 1) : 0) + (motorXray ? 0.5 : 0);
  if (M.blurSig === sig) return;
  M.blurSig = sig;
  const ang = (k, K) => (dir < 0 ? -1 : 1) * (full ? Math.PI * 2 : sweep) * k / K;   // cópia k de K fica "para trás" no giro
  // peças do modelo (giram em torno do X)
  M.ghosts.forEach(g => {
    const on = moving && (motorXray || !g.inner);       // rotor só aparece com a carcaça transparente
    g.mesh.visible = !on; g.im.visible = on;
    if (!on) return;
    for (let k = 0; k < g.im.count; k++) g.im.setMatrixAt(k, _gm.makeRotationX(ang(k, g.im.count)));
    g.im.instanceMatrix.needsUpdate = true;
  });
  if (M.rotorMask) M.rotorMask.visible = moving && motorXray;
  if (M.sleeve) { const f = Math.min(1, Math.max(0, (rpm - 60) / 240)); M.sleeve.visible = f > 0; M.sleeve.material.opacity = f; }
  // disco: raios e marca vermelha (giram em torno do Y do disco)
  if (M.spokes) {
    for (let k = 0; k < GHOSTS; k++) for (let i = 0; i < 4; i++) M.spokes.setMatrixAt(k * 4 + i, _gm.makeRotationY(i * Math.PI / 4 + ang(k, GHOSTS)).multiply(_gt.makeTranslation(0, 0.45, 0)));
    for (let k = 0; k < GHOSTS_DOT; k++) M.dot.setMatrixAt(k, _gm.makeRotationY(ang(k, GHOSTS_DOT)).multiply(_gt.makeTranslation(2.2, 0.5, 0)));
    M.spokes.instanceMatrix.needsUpdate = true; M.dot.instanceMatrix.needsUpdate = true;
  }
}

function addMotor(m) {
  const g = new THREE.Group();
  const cx = 535, cy = 465;
  g.position.copy(P(cx, cy, 1.2));
  const S = MOTOR_SCALE, DISC_Y = 22.1;          // disco no mesmo ponto do desenho 2D (y = 244)
  const AZ = 100 * S + 0.5;                      // altura do eixo: pés a 100 mm do eixo + base de 0,5
  const model = buildMotorModel();
  let rotG = new THREE.Group(), tag = null, rotorMask = null, sleeve = null, cut = null;
  const ghosts = [];
  if (model) {
    const D = window.SSW_MOTOR3D, mg = model.mg; rotG = model.rotG;
    // em pé: eixo (X do modelo) para cima, caixa de ligação (Z) para a frente; a ponta do eixo passa 0,6 do disco
    mg.position.set(0, DISC_Y + 0.6 - D.max[0] * S, AZ); mg.rotation.z = Math.PI / 2; mg.scale.setScalar(S);
    g.add(mg);
    // rastro de movimento das peças que não são redondas (o eixo, material "steel", fica sólido)
    model.rot.filter(r => r.m !== 'steel').forEach(r => {
      const cnt = r.m === 'dsteel' ? GHOSTS_KEY : GHOSTS;   // chaveta: peça única na volta, precisa de mais cópias para fechar o anel
      const im = new THREE.InstancedMesh(r.mesh.geometry, ghostMaterial(r.m, MOTOR_MAT[r.m], cnt), cnt);
      // ordem fixa de desenho: gaiola primeiro e núcleo do rotor por cima (as barras ficam dentro das ranhuras, como no motor parado)
      im.frustumCulled = false; im.renderOrder = r.m === 'cage' ? 1 : r.m === 'core' ? 1.2 : 1.4; im.visible = false; rotG.add(im);
      ghosts.push({ mesh: r.mesh, im, inner: r.m === 'cage' || r.m === 'core' });
    });
    // luva lisa sobre o rasgo da chaveta: em alta rotação o rasgo "some" no borrão do eixo
    sleeve = new THREE.Mesh(new THREE.CylinderGeometry(14.15, 14.15, 55, 28).rotateZ(Math.PI / 2), ghostMaterial('sleeve', MOTOR_MAT.steel, 1).clone());
    sleeve.material.opacity = 0; sleeve.position.x = 172.5; sleeve.visible = false; sleeve.renderOrder = 0.9; rotG.add(sleeve);
    // volume invisível do rotor: só grava profundidade, para as barras de trás não aparecerem através do núcleo
    rotorMask = new THREE.Mesh(new THREE.CylinderGeometry(42.5, 42.5, 118, 32).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
    rotorMask.visible = false; mg.add(rotorMask);
    // plano de corte do estator (em coordenadas do mundo): tira a fatia da frente-direita, a 45°
    V.parent.add(g); g.updateWorldMatrix(true, true);
    cut = new THREE.Plane(new THREE.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2), 0).applyMatrix4(mg.matrixWorld);
    const y0 = mg.position.y, yTail = y0 + D.min[0] * S, yFront = y0 + 134 * S;
    // base onde os pés do motor (cantos da carcaça) ficam apoiados
    g.add(box(200 * S, 160 * S + 1.6, 0.5, MAT.frame, 0, y0, 0.25));
    // identificação na tampa da caixa de ligação
    tag = label('EBERLE 3/4cv', 5.4, 30, '#ffffff'); tag.position.set(0, y0, AZ + 150 * S); g.add(tag);
    // volumes invisíveis só para o clique/toque (mais leve que testar a malha inteira)
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const h1 = new THREE.Mesh(new THREE.CylinderGeometry(100 * S, 100 * S, yFront - yTail, 16), hitMat); h1.position.set(0, (yFront + yTail) / 2, AZ);
    const h2 = box(96 * S, 96 * S, 56 * S, hitMat, 0, y0, AZ + 124 * S);
    [h1, h2].forEach(o => { o.userData = { kind: 'info', comp: 'MOTOR' }; V.pick.push(o); g.add(o); });
  } else {
    // sem o arquivo da malha: motor simplificado
    const body = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 22, 32), MAT.blue); body.position.set(0, 7, AZ); g.add(body);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 5, 16), MAT.metal); shaft.position.set(0, 20.2, AZ); g.add(shaft);
    body.userData = { kind: 'info', comp: 'MOTOR' }; V.pick.push(body);
  }
  // disco na caixa de acrílico (mesma posição do retângulo do desenho 2D: y 196..276)
  const discG = new THREE.Group(); discG.position.set(0, DISC_Y, AZ);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 40), MAT.disc); discG.add(disc);
  const dot = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), ghostMaterial('discDot', MAT.red, GHOSTS_DOT), GHOSTS_DOT);
  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.4, 5.6), ghostMaterial('discSpoke', MAT.frame, GHOSTS), GHOSTS * 4);
  [dot, spokes].forEach(o => { o.frustumCulled = false; o.renderOrder = 1; discG.add(o); });
  g.add(discG);
  const acr = box(11, 8, 11, MAT.acrylic, 0, 22.9, AZ); acr.renderOrder = 3; g.add(acr);
  acr.userData = { kind: 'info', comp: 'MOTOR' }; V.pick.push(acr);
  V.meshes.motor = { discG, rotG, tag, ghosts, rotorMask, sleeve, spokes, dot, cut, blurSig: null }; V.parent.add(g);
  applyMotorXray(); setMotorBlur(V.meshes.motor, 0, 1);
}

/* Foto do motor visto de frente (fundo transparente), usada para gerar o desenho do painel 2D.
   Só é chamada pela ferramenta tools/build-motor2d.py. mmBox = [xMin, xMax, yMin, yMax] do modelo. */
function motorPicture(mmBox, pxPerMm) {
  const model = buildMotorModel(); if (!model) return null;
  const [x0, x1, y0, y1] = mmBox, w = Math.round((y1 - y0) * pxPerMm), h = Math.round((x1 - x0) * pxPerMm);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(w, h); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.1));
  const d1 = new THREE.DirectionalLight(0xffffff, 1.4); d1.position.set(60, 80, 120); sc.add(d1);
  const d2 = new THREE.DirectionalLight(0xffffff, 0.5); d2.position.set(-80, -20, 100); sc.add(d2);
  model.mg.rotation.z = Math.PI / 2; sc.add(model.mg);     // X do modelo → cima; Y do modelo → esquerda
  const cam = new THREE.OrthographicCamera(-y1, -y0, x1, x0, 1, 2000); cam.position.set(0, 0, 1000); cam.lookAt(0, 0, 0);
  r.render(sc, cam);
  const url = r.domElement.toDataURL('image/webp', 0.92);
  r.dispose();
  return url;
}

function addBancada() {
  const m = V.kit.modules.find(x => x.id === 'BANCADA');
  const { x, y } = m;
  // chave geral rotativa: espelho amarelo com 0 / I e manopla vermelha (a de cadeado)
  const cg = new THREE.Group(); cg.position.copy(P(x + 70, y + 71, 1.2));
  const plate = box(8.6, 8.6, 0.5, MAT.yellow, 0, 0, 0.25); cg.add(plate);
  const esp = placa(8.6, 8.6, tela(256, 256, (c) => { c.fillStyle = '#f5d800'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#16181a'; c.lineWidth = 5; c.strokeRect(9, 9, 238, 238);
    c.fillStyle = '#16181a'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('0', 128, 30); c.font = 'bold 15px Arial'; c.fillText('OFF', 166, 31); c.font = 'bold 34px Arial'; c.fillText('I', 226, 118); c.font = 'bold 15px Arial'; c.fillText('ON', 224, 146); }), 0, 0, 0.51); cg.add(esp);
  const knob = new THREE.Group(); knob.position.z = 0.6;
  const colar = new THREE.Mesh(torneado('cgColar', [[0, 1.1], [2.5, 1.1], [2.95, 0.8], [2.95, 0], [0, 0]]), MATL.red); knob.add(colar);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 4.4, 6, 14), MATL.red); handle.scale.set(1, 1, 1.5); handle.position.set(0, -0.2, 2.2); knob.add(handle);
  const seta = box(0.5, 2.0, 0.12, MAT.white, 0, 1.3, 3.72); knob.add(seta);
  cg.add(knob);
  handle.userData = colar.userData = plate.userData = esp.userData = { kind: 'chave', comp: 'BANCADA' }; V.pick.push(handle, colar, plate, esp);
  V.parent.add(cg);
  // disjuntor tripolar + DR em trilho, atrás de um espelho branco com quatro parafusos
  const dj = new THREE.Group(); dj.position.copy(P(x + 300, y + 71, 1.2));
  const body = box(20, 6.2, 0.6, MAT.white, 0, 0, 0.3); dj.add(body);
  [[-9.3, 2.5], [9.3, 2.5], [-9.3, -2.5], [9.3, -2.5]].forEach(([px, py]) => dj.add(parafuso(0.28, px, py, 0.62)));
  const polo = (px, larg, cor) => { const b = box(larg, 5.6, 3.0, MATL.cream, px, 0, 2.1); dj.add(b); const nariz = box(larg, 2.5, 1.1, MATL.cream, px, 0, 4.1); dj.add(nariz); const faixa = box(larg - 0.3, 0.32, 0.06, cor, px, 1.05, 4.67); dj.add(faixa); b.userData = nariz.userData = { kind: 'disj', comp: 'BANCADA' }; V.pick.push(b, nariz); return b; };
  [-7.9, -4.6, -1.3].forEach((px) => { polo(px, 3.2, MATL.green); dj.add(parafuso(0.3, px, 2.25, 3.62), parafuso(0.3, px, -2.25, 3.62)); });
  [3.6, 6.6].forEach((px) => { polo(px, 2.9, MATL.green); dj.add(parafuso(0.3, px, 2.25, 3.62), parafuso(0.3, px, -2.25, 3.62)); });
  const teste = cyl(0.42, 0.3, new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.5 }), 14); teste.position.set(7.4, -0.95, 4.8); dj.add(teste);
  // alavancas pretas: as três do disjuntor unidas por uma barra, e a do DR
  const lever = box(9.8, 1.5, 1.3, MATL.rubber, -4.6, 0, 4.7); dj.add(lever);
  const lever2 = box(2.4, 1.5, 1.3, MATL.rubber, 5.0, 0, 4.7); dj.add(lever2);
  body.userData = lever.userData = lever2.userData = { kind: 'disj', comp: 'BANCADA' }; V.pick.push(body, lever, lever2);
  V.parent.add(dj);
  addEstop({ id: 'BENCH', x: x + 620, y: y + 70 }, 'emgb');
  V.meshes.bancada = { knob, lever, lever2 };
  alvo('bancada:chave', handle, 0.045); alvo('bancada:rearme', lever, 0.06);
}

function buildWires(wires) {
  const sig = wires.map(w => w.id + w.a + w.b + w.color + (w.bx || 0) + ',' + (w.by || 0)).join('|');
  if (sig === V.wireSig) return; V.wireSig = sig;
  while (V.wiresGroup.children.length) { const c = V.wiresGroup.children.pop(); c.geometry && c.geometry.dispose(); }
  wires.forEach(w => {
    const ja = V.cb.jackPos(w.a), jb = V.cb.jackPos(w.b);
    const a = P(ja.x, ja.y, 5.9), b = P(jb.x, jb.y, 5.9);
    const d = a.distanceTo(b), sag = 2 + d * 0.18;
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag; mid.z += 2 + d * 0.05;
    mid.x += (w.bx || 0) / SC; mid.y -= (w.by || 0) / SC;
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, -0.4, 2.6)), mid, b.clone().add(new THREE.Vector3(0, -0.4, 2.6)), b]);
    const mat = new THREE.MeshStandardMaterial({ color: WIRE_COL[w.color] || 0x1c1c1c, roughness: 0.6 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.27, 8, false), mat); tube.userData = { kind: 'wire', id: w.id }; V.wiresGroup.add(tube);
    [a, b].forEach(p => { const plug = new THREE.Mesh(torneado('plugue', [[0.5, 0], [0.62, 0.3], [0.66, 2.6], [0.8, 2.75], [0.8, 3.5], [0.58, 3.75], [0.3, 3.75], [0.3, 3.3]], 14), duasFacesDe(mat)); plug.position.copy(p); plug.position.z = 2.35; plug.userData = { kind: 'wire', id: w.id }; V.wiresGroup.add(plug); });
  });
}

/* ---------- o que a cena precisa saber da tela 2D (texturas das placas, posição dos módulos e dos bornes) ----------
   Na tela do PC isso sai do desenho 2D que está na página. Na página do celular (realidade virtual) não há desenho 2D:
   a tela do PC manda este mesmo pacote pelo servidor, e a cena é montada igual. */
function coletarFixos(kit, cb) {
  const mods = {}, layout = {}, jackPos = {};
  kit.modules.forEach(m => { const el = document.querySelector('#mod-' + m.id); if (el) mods[m.id] = cleanSvgForTexture(el); const L = cb.layout(m.id); layout[m.id] = { cx: L.cx, cy: L.cy, rot: L.rot }; });
  Object.keys(kit.jacks).forEach(id => { const p = cb.jackPos(id); if (p) jackPos[id] = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; });
  let ssw = '';
  const dev = document.querySelector('#ssw-device');
  if (dev) { const clone = dev.cloneNode(true); clone.querySelectorAll('[id$="-ptr"],[id^="dip-"][id$="-sl"],#ssw-reset-cap').forEach(e => e.remove()); ssw = clone.outerHTML; }
  return { css: window.PANEL_SVG_CSS || '', defs: window.PANEL_SVG_DEFS || '', mods, ssw, L: window.SSW_LAYOUT, layout, jackPos };
}
const pisoY = () => -V.H / 2 - 6.2 - 69;       // piso da sala, em unidades da cena (cm), com o centro do painel na origem
const MESA_ALT = 69;                           // altura da mesa (tampo a 69 cm do piso)

/* ---------- quadro, mesa e sala ---------- */
function addQuadro(R) {
  // fundo dos cassetes, perfis horizontais entre as fileiras e montantes
  R.add(box(V.W + 10, V.H + 10, 1, MAT.cavity, 0, 0, -DEPTH - 1));
  R.add(box(V.W + 10, V.H + 10, 0.3, MAT.frame, 0, 0, -DEPTH - 1.7));               // chapa traseira
  [[0, 18], [150, 20], [714, 24], [1062, 18]].forEach(([yy, hh]) => {
    const c = P(0, yy + hh / 2, 0);
    R.add(box(V.W + 8, hh / SC, 5, MAT.profile, 0, c.y, -1.4));
    R.add(box(V.W + 8, 0.3, 0.15, MAT.dark, 0, c.y + hh / SC / 2 - 0.45, 1.15));
    R.add(box(V.W + 8, 0.3, 0.15, MAT.dark, 0, c.y - hh / SC / 2 + 0.45, 1.15));
  });
  [-1, 1].forEach(sg => {
    const px = sg * (V.W / 2 + 3.2);
    R.add(box(2.2, V.H + 10, 5, MAT.profile, px, 0, -1.4));
    R.add(box(2.2, V.H + 10, DEPTH + 0.6, MAT.profile, px, 0, -DEPTH / 2 - 1.5));     // lateral fechada até a chapa traseira
    R.add(box(0.25, V.H + 6, 0.2, MAT.dark, px, 0, 1.15));                           // canal do perfil
    // pé do quadro: sapata de aço com apoios de borracha, parafusada no montante
    const yb = -V.H / 2 - 5;
    R.add(box(7, 1.2, 42, MAT.frame, px, yb - 0.6, -4));
    [-22, 14].forEach(pz => R.add(box(5, 0.6, 5, MATL.rubber, px, yb - 1.5, pz)));
    R.add(box(2.6, 9, 0.5, MAT.frame, px, yb + 4.5, 1.4)); [2, 7].forEach(dy => R.add(parafuso(0.45, px, yb + dy, 1.72)));
  });
  R.add(box(V.W + 8.6, 0.6, DEPTH + 3.6, MAT.profile, 0, V.H / 2 + 5.3, -DEPTH / 2));       // tampa de cima
  // etiqueta do quadro, no perfil de cima
  R.add(placa(46, 1.5, tela(1024, 34, (c) => { c.fillStyle = '#cfd2d3'; c.fillRect(0, 0, 1024, 34); c.fillStyle = '#1d3f73'; c.font = 'bold 24px Arial'; c.textBaseline = 'middle'; c.fillText('BANCADA DIDÁTICA · PARTIDA ELETRÔNICA COM SOFT-STARTER SSW-05', 8, 18); }), -V.W / 2 + 26, P(0, 9, 0).y, 1.24, { metalness: 0.3, roughness: 0.5 }));
}
function addMesa(R) {
  const yT = -V.H / 2 - 6.2, G = new THREE.Group(); R.add(G);
  const tampo = new THREE.MeshStandardMaterial({ color: 0xcfccc3, roughness: 0.6 }), aco = new THREE.MeshStandardMaterial({ color: 0x5b6168, metalness: 0.5, roughness: 0.5 });
  const LX = V.W + 30, Z0 = -32, Z1 = 34, ZM = (Z0 + Z1) / 2, PZ = Z1 - Z0;
  const t = box(LX, 3, PZ, tampo, 0, yT - 1.5, ZM); G.add(t);
  G.add(box(LX + 0.2, 3.1, 0.4, new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.7 }), 0, yT - 1.5, Z1 + 0.1));       // fita de borda
  [[-1, Z0 + 4], [1, Z0 + 4], [-1, Z1 - 4], [1, Z1 - 4]].forEach(([sg, pz]) => { G.add(box(4, MESA_ALT - 3, 4, aco, sg * (LX / 2 - 5), yT - 3 - (MESA_ALT - 3) / 2, pz)); G.add(box(5, 1.2, 5, MATL.rubber, sg * (LX / 2 - 5), yT - MESA_ALT + 0.6, pz)); });
  [-1, 1].forEach(sg => G.add(box(3, 3, PZ - 12, aco, sg * (LX / 2 - 5), yT - 50, ZM)));
  G.add(box(LX - 14, 3, 3, aco, 0, yT - 50, Z0 + 4));
  G.add(box(LX - 14, 14, 1.2, aco, 0, yT - 10, Z0 + 3));                              // saia traseira
  // multímetro de bancada deitado no tampo, com as pontas de prova
  const mm = new THREE.Group(); mm.position.set(V.W / 2 - 6, yT, 20); mm.rotation.y = -0.35; G.add(mm);
  mm.add(box(9, 3.6, 17.5, new THREE.MeshStandardMaterial({ color: 0xe9b400, roughness: 0.6 }), 0, 1.8, 0));
  mm.add(box(7.6, 0.3, 15.6, MATL.rubber, 0, 3.65, 0));
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.2), new THREE.MeshStandardMaterial({ map: tela(256, 132, (c) => { c.fillStyle = '#b9c4b0'; c.fillRect(0, 0, 256, 132); c.fillStyle = '#20261f'; c.font = 'bold 86px monospace'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('0.00', 236, 70); c.font = 'bold 22px Arial'; c.fillText('V~', 240, 20); }), roughness: 0.3 })); visor.rotation.x = -Math.PI / 2; visor.position.set(0, 3.82, -4.6); mm.add(visor);
  const seletor = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 1.1, 28), MAT.knob); seletor.position.set(0, 4.3, 1.6); mm.add(seletor); mm.add(box(0.5, 0.3, 3.6, MAT.white, 0, 4.95, 1.2));
  [[-2.4, 0xd32b22], [0, 0x1c1c1c], [2.4, 0xd32b22]].forEach(([px, cor]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 16), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.5 })); b.position.set(px, 3.95, 6.6); mm.add(b); });
  [[2.4, 0xd32b22, 1], [0, 0x1c1c1c, -1]].forEach(([px, cor, sg]) => { const mt = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 });
    const pts = [new THREE.Vector3(px, 4.4, 6.6), new THREE.Vector3(px, 6.2, 7.6), new THREE.Vector3(px + sg * 3, 1.2, 12), new THREE.Vector3(px - 16 + sg * 4, 0.5, 9 + sg * 3), new THREE.Vector3(px - 26, 0.6, 2 + sg * 2.2)];
    mm.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.2, 6, false), mt));
    const ponta = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 9, 12), mt); ponta.rotation.z = Math.PI / 2; ponta.rotation.y = 0.5; ponta.position.set(px - 30, 0.6, 0.2 + sg * 2.2); mm.add(ponta);
    const agulha = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 8), MATL.screw); agulha.rotation.z = Math.PI / 2; agulha.rotation.y = 0.5; agulha.position.set(px - 35.2, 0.6, -2.7 + sg * 2.2); mm.add(agulha); });
  // suporte de cabos na lateral esquerda do quadro: pente de aço com os cabos de segurança pendurados
  const sup = new THREE.Group(); sup.position.set(-V.W / 2 - 4.3, 8, -3); R.add(sup);
  sup.add(box(24, 2.4, 0.5, MAT.frame, -12, 0, 0)); sup.add(box(24, 0.5, 3.2, MAT.frame, -12, -1.2, 1.6));
  const cores = ['preto', 'preto', 'vermelho', 'vermelho', 'azul', 'azul', 'verde', 'amarelo', 'preto', 'vermelho', 'cinza'];
  cores.forEach((cor, i) => {
    const px = -2.2 - i * 2.0, mt = new THREE.MeshStandardMaterial({ color: WIRE_COL[cor], roughness: 0.6 }), baixo = -34 - (i % 4) * 7;
    sup.add(box(0.3, 0.5, 3.2, MAT.dark, px - 1.0, -0.9, 1.6));
    const pts = [new THREE.Vector3(px, -5.4, 0.9), new THREE.Vector3(px, -0.3, 1.6), new THREE.Vector3(px + 0.05, baixo * 0.5, 2.6), new THREE.Vector3(px + 0.1, baixo, 2.9 + (i % 3) * 0.4)];
    sup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.26, 6, false), mt));
    const pts2 = [new THREE.Vector3(px, -5.4, 2.6), new THREE.Vector3(px, -0.3, 2.0), new THREE.Vector3(px - 0.05, baixo * 0.5, 3.2), new THREE.Vector3(px + 0.1, baixo, 2.9 + (i % 3) * 0.4)];
    sup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 18, 0.26, 6, false), mt));
    [0.9, 2.6].forEach(pz => { const pg = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.5, 3.4, 12), mt); pg.position.set(px, -6.6, pz); sup.add(pg); const pino = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 8), MATL.brass); pino.position.set(px, -9, pz); sup.add(pino); });
  });
  // piso do laboratório (epóxi cinza) com a faixa amarela em volta da bancada
  const yP = pisoY();
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.82, metalness: 0.05 })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, yP, 190); piso.userData.semSombra = true; R.add(piso); V.piso = piso;
  const am = new THREE.MeshStandardMaterial({ color: 0xe7c319, roughness: 0.7 });
  const fx = (w, d, px, pz) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), am); f.rotation.x = -Math.PI / 2; f.position.set(px, yP + 0.06, pz); f.userData.semSombra = true; R.add(f); };
  fx(LX + 90, 6, 0, 132); fx(6, 190, -(LX + 90) / 2 + 3, 40); fx(6, 190, (LX + 90) / 2 - 3, 40);
}
function addSala(R) {
  // sala fechada (paredes, teto, luminárias, porta, quadro branco): só aparece para quem está de óculos e no espelho
  const S = new THREE.Group(); S.visible = false; R.add(S); V.sala = S;
  const yP = pisoY(), ALT = 290, X = 330, ZF = -62, ZT = 460;
  const par = new THREE.MeshStandardMaterial({ color: 0xb7bab3, roughness: 0.95 }), rod = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.7 });
  const parede = (w, px, pz, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, ALT), par); m.position.set(px, yP + ALT / 2, pz); m.rotation.y = ry; m.userData.semSombra = true; S.add(m); const r = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), rod); r.position.set(px, yP + 4.5, pz); r.rotation.y = ry; r.translateZ(0.3); r.userData.semSombra = true; S.add(r); };
  parede(2 * X, 0, ZF, 0); parede(2 * X, 0, ZT, Math.PI); parede(ZT - ZF, -X, (ZF + ZT) / 2, Math.PI / 2); parede(ZT - ZF, X, (ZF + ZT) / 2, -Math.PI / 2);
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, ZT - ZF), new THREE.MeshBasicMaterial({ color: 0xc4c6c1 })); teto.rotation.x = Math.PI / 2; teto.position.set(0, yP + ALT, (ZF + ZT) / 2); S.add(teto);
  for (const px of [-170, 0, 170]) for (const pz of [60, 300]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.rotation.x = Math.PI / 2; l.position.set(px, yP + ALT - 0.4, pz); S.add(l); const m = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), new THREE.MeshBasicMaterial({ color: 0x8f9499 })); m.rotation.x = Math.PI / 2; m.position.set(px, yP + ALT - 0.2, pz); S.add(m); }
  // porta na parede direita, com a placa de saída
  const porta = new THREE.Mesh(new THREE.PlaneGeometry(92, 212), new THREE.MeshStandardMaterial({ color: 0x8b9aa8, roughness: 0.6 })); porta.position.set(X - 0.5, yP + 106, 330); porta.rotation.y = -Math.PI / 2; porta.userData.semSombra = true; S.add(porta);
  const batente = new THREE.Mesh(new THREE.PlaneGeometry(104, 220), new THREE.MeshStandardMaterial({ color: 0x5d646b, roughness: 0.6 })); batente.position.set(X - 0.3, yP + 110, 330); batente.rotation.y = -Math.PI / 2; batente.userData.semSombra = true; S.add(batente);
  const mac = box(1.6, 3, 13, MATL.chrome, X - 5, yP + 104, 294); S.add(mac);
  const saida = placa(40, 14, tela(320, 112, (c) => { c.fillStyle = '#0f7a3c'; c.fillRect(0, 0, 320, 112); c.fillStyle = '#fff'; c.font = 'bold 66px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAÍDA', 160, 60); }), X - 0.8, yP + 232, 330, { emissive: 0x0f7a3c, emissiveIntensity: 0.25 }); saida.rotation.y = -Math.PI / 2; S.add(saida);
  // quadro branco na parede esquerda: o resumo da aula
  const qb = placa(240, 120, tela(1440, 720, (c) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, 1440, 720); c.strokeStyle = '#9aa0a6'; c.lineWidth = 14; c.strokeRect(7, 7, 1426, 706);
    c.fillStyle = '#12356b'; c.font = 'bold 58px Arial'; c.fillText('Soft-starter SSW-05: partida suave', 50, 92);
    c.fillStyle = '#1f2327'; c.font = '38px Arial'; ['Potência: L1 L2 L3 → 1L1 3L2 5L3 · 2T1 4T2 6T3 → motor', 'Eletrônica: A1 (fase) e A2 (neutro), 90 a 250 Vca', 'Comando: D1 aciona e desaciona · D2 reset', 'Rampa: tensão inicial (Pedestal) sobe até 100 % no Accel Time', 'No fim da rampa o by-pass fecha: LED RUN aceso direto'].forEach((t, i) => c.fillText(t, 50, 178 + i * 60));
    // a rampa de tensão desenhada
    c.strokeStyle = '#1f2327'; c.lineWidth = 4; c.beginPath(); c.moveTo(820, 660); c.lineTo(820, 480); c.moveTo(820, 660); c.lineTo(1380, 660); c.stroke();
    c.strokeStyle = '#c0281c'; c.lineWidth = 7; c.beginPath(); c.moveTo(820, 660); c.lineTo(820, 606); c.lineTo(1080, 500); c.lineTo(1380, 500); c.stroke();
    c.fillStyle = '#c0281c'; c.font = 'bold 30px Arial'; c.fillText('tensão no motor', 1100, 486); c.fillStyle = '#1f2327'; c.font = '28px Arial'; c.fillText('tempo', 1290, 696); c.fillText('100 %', 728, 508); c.fillText('30 %', 742, 614);
    c.fillStyle = '#0b6a37'; c.font = 'bold 36px Arial'; c.fillText('Motor Current = I motor ÷ I da SSW (kit: 52 %)', 50, 520); c.fillStyle = '#1f2327'; c.font = '32px Arial'; c.fillText('Antes de energizar: confira o fechamento do motor e o PE.', 50, 600); }), -X + 0.8, yP + 150, 150); qb.rotation.y = Math.PI / 2; qb.userData.semSombra = true; S.add(qb);
  S.add(box(4, 3, 244, MAT.frame, -X + 3, yP + 88, 150));
  // tomada industrial na parede do fundo e o cabo de alimentação da bancada
  const tom = box(11, 14, 6, new THREE.MeshStandardMaterial({ color: 0x2f62b5, roughness: 0.5 }), V.W / 2 + 34, yP + 118, ZF + 3); S.add(tom);
  const plug = cyl(4.2, 7, new THREE.MeshStandardMaterial({ color: 0xc62f25, roughness: 0.5 }), 20); plug.position.set(V.W / 2 + 34, yP + 114, ZF + 9.5); S.add(plug);
  const cabo = [new THREE.Vector3(V.W / 2 + 34, yP + 114, ZF + 13), new THREE.Vector3(V.W / 2 + 34, yP + 96, ZF + 20), new THREE.Vector3(V.W / 2 + 26, yP + 30, ZF + 16), new THREE.Vector3(V.W / 2 + 12, yP + 60, -20), new THREE.Vector3(V.W / 2 + 4.6, -V.H / 2 + 6, -DEPTH - 1.5)];
  S.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cabo), 40, 0.75, 8, false), MATL.rubber));
  // extintor ao lado da porta
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 46, 24), new THREE.MeshStandardMaterial({ color: 0xc8281e, roughness: 0.4 })); ex.position.set(X - 12, yP + 108, 250); S.add(ex);
  const exB = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 5, 9, 16), MATL.rubber); exB.position.set(X - 12, yP + 135, 250); S.add(exB);
}
function mostrarSala(on) {
  if (!V.sala) return; V.sala.visible = !!on;
  V.scene.background = new THREE.Color(on ? 0xb9bcb6 : 0x2c3137);
  V.scene.fog = on ? null : new THREE.Fog(0x2c3137, 520 * V.u, 1150 * V.u);
}

/* ---------- API ---------- */
async function init(container, kit, cb, opts) {
  if (V.ready) return;
  V.container = container; V.kit = kit; V.cb = cb; V.alvo = {};
  V.vr = (opts && opts.vr) || null; V.u = V.vr ? 0.01 : 1;            // no óculos a cena fica em metros, com o piso em y = 0
  V.W = kit.scene.w / SC; V.H = kit.scene.h / SC;
  const F = V.fixos = (opts && opts.fixos) || coletarFixos(kit, cb);
  if (opts && opts.fixos) { cb.layout = id => F.layout[id]; cb.jackPos = id => { const p = F.jackPos[id]; return p ? { x: p[0], y: p[1] } : { x: 0, y: 0 }; }; }
  const leve = !!(V.vr && V.vr.leve);
  const renderer = new THREE.WebGLRenderer({ antialias: !leve, alpha: false });
  renderer.setPixelRatio(V.vr ? V.vr.pixelRatio : Math.min(2, window.devicePixelRatio)); renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.74;
  renderer.shadowMap.enabled = !leve; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  V.renderer = renderer;
  const scene = new THREE.Scene(); V.scene = scene;
  const u = V.u;
  const cam = new THREE.PerspectiveCamera(40, container.clientWidth / Math.max(1, container.clientHeight), 1 * u, 3200 * u); cam.position.set(0, -6, 212); V.camera = cam;
  if (!V.vr) {
    const controls = new OrbitControls(cam, renderer.domElement); controls.target.set(0, 0, 0); controls.enableDamping = true; controls.dampingFactor = 0.1;
    controls.maxPolarAngle = Math.PI * 0.95; controls.minDistance = 20; controls.maxDistance = 400; controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.enablePan = true; V.controls = controls;
  } else V.controls = null;
  // reflexo de ambiente (dá o brilho do alumínio e dos cromados) + luz de cima com sombra
  try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose(); } catch (e) { /* sem reflexo de ambiente */ }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x59626b, 0.1));
  const dl = new THREE.DirectionalLight(0xfff6e8, 1.5); dl.position.set(70 * u, (pisoY() + 285) * u + (V.vr ? -pisoY() * u : 0), 190 * u); dl.target.position.set(0, V.vr ? -pisoY() * u - 0.1 : -10, 0); scene.add(dl, dl.target);
  if (!leve) { dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048); const sc = dl.shadow.camera; sc.left = -210 * u; sc.right = 210 * u; sc.top = 170 * u; sc.bottom = -250 * u; sc.near = 20 * u; sc.far = 800 * u; dl.shadow.bias = -0.0004; dl.shadow.normalBias = 0.35 * u; }
  const dl2 = new THREE.DirectionalLight(0xdfe8ff, 0.2); dl2.position.set(-90, 20, 110); scene.add(dl2);
  const root = new THREE.Group(); V.root = root; scene.add(root);
  if (V.vr) { root.scale.setScalar(u); root.position.set(0, -pisoY() * u, 0); }
  root.updateMatrixWorld(true);
  V.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.6);       // plano dos plugues, para o cabo "elástico" e o toque perto de um borne
  addQuadro(root); addMesa(root); addSala(root);
  // módulos ("cassetes" que deslizam entre os perfis)
  for (const m of kit.modules) {
    const L = cb.layout(m.id), oc = P(m.x + m.w / 2, m.y + m.h / 2, 0), nc = P(L.cx, L.cy, 0);
    const mg = new THREE.Group(), pv = new THREE.Group();
    mg.position.set(nc.x, nc.y, 0); mg.rotation.z = -L.rot * Math.PI / 180; pv.position.set(-oc.x, -oc.y, 0);
    mg.add(pv); root.add(mg); V.parent = pv; mg.updateWorldMatrix(true, true);
    const tex = F.mods[m.id] ? await svgToTexture(F.mods[m.id], m.x, m.y, m.w, m.h, leve ? 1.6 : 2.2) : null;
    V.textures[m.id] = tex;
    const Wm = m.w / SC, Hm = m.h / SC;
    const c = P(m.x + m.w / 2, m.y + m.h / 2, 0);
    const mats = [MAT.alum, MAT.alum, MAT.alum, MAT.alum, tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.25 }) : MAT.alum, MAT.alum];
    const plate = new THREE.Mesh(new THREE.BoxGeometry(Wm, Hm, 1.2), mats);
    plate.position.set(c.x, c.y, 0.6); plate.userData = { kind: 'info', comp: m.id === 'KA' ? 'KA' : m.id }; V.pick.push(plate); V.parent.add(plate);
    V.parent.add(box(Wm, Hm, 0.4, MAT.cavity, c.x, c.y, -DEPTH + 0.2));                 // fundo do cassete
    V.parent.add(box(0.3, Hm, DEPTH, MAT.dark, c.x - Wm / 2 + 1.05, c.y, -DEPTH / 2 + 0.3)); // paredes internas
    V.parent.add(box(0.3, Hm, DEPTH, MAT.dark, c.x + Wm / 2 - 1.05, c.y, -DEPTH / 2 + 0.3));
    V.parent.add(box(Wm, 0.3, DEPTH, MAT.dark, c.x, c.y + Hm / 2 - 0.15, -DEPTH / 2 + 0.3));
    V.parent.add(box(Wm, 0.3, DEPTH, MAT.dark, c.x, c.y - Hm / 2 + 0.15, -DEPTH / 2 + 0.3));
    // laterais de plástico verde-limão (peça moldada, com painel rebaixado)
    [-1, 1].forEach(sg => {
      const sx = c.x + sg * (Wm / 2 - 0.55);
      V.parent.add(box(1.1, Hm + 1.2, DEPTH + 1.8, MAT.lime, sx, c.y, -DEPTH / 2 + 1.1));
      V.parent.add(box(1.25, Hm - 3.2, DEPTH - 2.4, MAT.limeDark, sx, c.y, -DEPTH / 2 + 0.6));
      V.parent.add(box(0.5, 3.4, 0.2, MAT.limeDark, sx, c.y + Hm / 2 - 2.8, 2.1));
    });
    // perfis de alumínio do próprio módulo (guias superior e inferior)
    V.parent.add(box(Wm + 0.6, 1.5, 3.4, MAT.alum, c.x, c.y + Hm / 2 + 0.15, 0.1));
    V.parent.add(box(Wm + 0.6, 1.5, 3.4, MAT.alum, c.x, c.y - Hm / 2 - 0.15, 0.1));
    m.jacks.forEach(addJack);
    (m.lamps || []).forEach(addLamp);
    (m.actuators || []).forEach(a => { if (a.type === 'pb') addPB(a); else if (a.type === 'selector') addSelector(a); else if (a.type === 'estop') addEstop(a); });
    if (m.kind === 'kabank' || m.kind === 'kmbank') m.blocks.forEach(b => addKA(b, m));
    if (m.kind === 'ssw') await addSSW(m);
    if (m.kind === 'bancada') addBancada();
    if (m.kind === 'motor') addMotor(m);
  }
  V.parent = root;
  V.wiresGroup = new THREE.Group(); root.add(V.wiresGroup);
  // rubber band
  const rmat = new THREE.MeshBasicMaterial({ color: 0x3f8ae0, transparent: true, opacity: 0.7 });
  V.rubber = new THREE.Mesh(new THREE.BufferGeometry(), rmat); V.rubber.visible = false; root.add(V.rubber);
  // sombras: tudo que é opaco projeta e recebe (menos piso, paredes e as peças do rastro de movimento do motor)
  if (!leve) root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.semSombra) { if (o.isMesh && o.userData.semSombra) o.receiveShadow = true; return; } const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (!mt || mt.isMeshBasicMaterial || mt.visible === false || mt.colorWrite === false) return; o.receiveShadow = true; if (!mt.transparent) o.castShadow = true; });
  mostrarSala(!!V.vr);
  if (!V.vr) bindEvents(); else if (!V.ouveTamanho) { V.ouveTamanho = true; window.addEventListener('resize', resize); }
  V.ready = true;
  if (!V.animating) { V.animating = true; V.tAnt = performance.now(); animate(); }
}

function setPointer(ev) {
  const r = V.renderer.domElement.getBoundingClientRect();
  V.ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  V.ray.setFromCamera(V.ptr, V.camera);
}
function hit() { const h = V.ray.intersectObjects([...V.pick, ...V.wiresGroup.children], false); return h.length ? h[0] : null; }

function bindEvents() {
  const el = V.renderer.domElement;
  let down = null;
  let lp3 = null;
  el.addEventListener('pointerdown', ev => {
    setPointer(ev); const h = hit(); down = { x: ev.clientX, y: ev.clientY, h, btn: ev.button };
    if (lp3) { clearTimeout(lp3.t); lp3 = null; }
    if (ev.pointerType !== 'mouse' && h && h.object.userData.comp && !['pb', 'reset', 'trim'].includes(h.object.userData.kind)) {
      lp3 = { x: ev.clientX, y: ev.clientY, t: setTimeout(() => { lp3 = null; if (down) down.long = true; V.cb.info(h.object.userData.comp, ev); }, 650) };
    }
    if (h && ev.button === 0) {
      const u = h.object.userData;
      if (u.kind === 'pb') { V.cb.press(u.id, true); V.controls.enabled = false; }
      if (u.kind === 'reset') { V.cb.reset(true); V.controls.enabled = false; }
      if (u.kind === 'trim') V.controls.enabled = false;
    }
  });
  el.addEventListener('pointermove', ev => {
    if (lp3 && Math.hypot(ev.clientX - lp3.x, ev.clientY - lp3.y) > 10) { clearTimeout(lp3.t); lp3 = null; }
    setPointer(ev);
    if (down && down.h && down.h.object.userData.kind === 'trim' && (ev.buttons & 1)) { V.cb.trimDelta(down.h.object.userData.id, -(ev.movementY) / 180); return; }
    const h = hit();
    const id = h && h.object.userData.kind === 'jack' ? h.object.userData.id : null;
    if (id !== V.hover) { if (V.hover) V.meshes['jack:' + V.hover].ring.visible = false; V.hover = id; if (id) V.meshes['jack:' + id].ring.visible = true; el.style.cursor = id ? 'pointer' : (h ? 'pointer' : 'grab'); }
    if (V.cb.pendingJack()) {
      const pt = new THREE.Vector3(); V.ray.ray.intersectPlane(V.plane, pt);
      const ja = V.cb.jackPos(V.cb.pendingJack()); const a = P(ja.x, ja.y, 2.6);
      if (pt) { const mid = a.clone().add(pt).multiplyScalar(0.5); mid.z += 4; const c = new THREE.CatmullRomCurve3([a, mid, pt]); V.rubber.geometry.dispose(); V.rubber.geometry = new THREE.TubeGeometry(c, 16, 0.3, 6, false); V.rubber.visible = true; }
    } else V.rubber.visible = false;
  });
  window.addEventListener('pointerup', ev => {
    if (!down) return;
    if (lp3) { clearTimeout(lp3.t); lp3 = null; }
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 5 || down.long;
    const h = down.h; const u = h && h.object.userData;
    if (u && u.kind === 'pb') V.cb.press(u.id, false);
    if (u && u.kind === 'reset') V.cb.reset(false);
    V.controls.enabled = true;
    if (down.btn === 0 && !moved) {
      // toque perto de um borne: ele é o alvo (mesmo caindo em cabo, plugue ou placa)
      if (!u || ['info', 'wire', 'lamp'].includes(u.kind)) {
        setPointer(ev); const pt = new THREE.Vector3();
        if (V.ray.ray.intersectPlane(V.plane, pt)) {
          const p2 = { x: (pt.x + V.W / 2) * SC, y: (V.H / 2 - pt.y) * SC };
          const jid = V.cb.nearestJack && V.cb.nearestJack(p2, u && u.kind === 'wire' ? 18 : (ev.pointerType === 'mouse' ? 24 : 34));
          if (jid) { V.cb.jack(jid); down = null; return; }
        }
      }
      if (!u) { V.cb.background(); }
      else if (u.kind === 'jack') V.cb.jack(u.id);
      else if (u.kind === 'sel' || u.kind === 'estop') V.cb.toggle(u.id);
      else if (u.kind === 'dip') V.cb.dip(u.i);
      else if (u.kind === 'chave') V.cb.bench('chave');
      else if (u.kind === 'disj') V.cb.bench('rearm');
      else if (u.kind === 'emgb') V.cb.bench('emg');
      else if (u.kind === 'wire') V.cb.selectWire(u.id);
      else if (u.kind === 'lamp' || u.kind === 'info') { /* clique simples: nada */ }
    }
    down = null;
  });
  el.addEventListener('contextmenu', ev => {
    ev.preventDefault(); setPointer(ev); const h = hit();
    if (h && h.object.userData.comp) V.cb.info(h.object.userData.comp, ev);
    else if (h && h.object.userData.kind === 'wire') V.cb.selectWire(h.object.userData.id);
  });
  el.addEventListener('wheel', ev => {
    setPointer(ev); const h = hit();
    if (h && h.object.userData.kind === 'trim') { ev.preventDefault(); ev.stopImmediatePropagation(); V.cb.trimDelta(h.object.userData.id, -Math.sign(ev.deltaY) * 0.02); }
  }, { capture: true, passive: false });
  window.addEventListener('resize', resize);
}

function resize() {
  if (!V.ready || !V.container.clientWidth) return;
  V.camera.aspect = V.container.clientWidth / V.container.clientHeight; V.camera.updateProjectionMatrix();
  V.renderer.setSize(V.container.clientWidth, V.container.clientHeight);
}

function update(snap, engine, dtReal) {
  if (!V.ready) return;
  buildWires(engine.wires);
  const S = V.meshes.ssw;
  Object.entries(snap.ssw.leds || {}).forEach(([id, v]) => { if (S.leds[id]) S.leds[id].emissiveIntensity = v >= 0.5 ? 2.5 : 0; });
  const TR = { accel: [1, 20], current: [0.3, 1], pedestal: [0.3, 0.8], decel: [0, 20] };
  Object.entries(S.trims).forEach(([id, g]) => { const [mn, mx] = TR[id]; const f = (engine.ssw.trim[id] - mn) / (mx - mn); g.rotation.z = -(-135 + 270 * f) * Math.PI / 180; });
  engine.ssw.dip.forEach((v, i) => { S.dips[i].sl.position.x = S.dips[i].x + (v ? S.dips[i].off : -S.dips[i].off); });
  S.rst.position.z = S.Z + (engine.ssw.resetBtn ? 0.05 : 0.2);
  Object.values(V.kit.actuators).forEach(a => {
    const on = !!engine.act[a.id];
    if (a.type === 'pb') V.meshes['pb:' + a.id].cap.position.z = on ? 1.1 : 1.6;
    if (a.type === 'selector') V.meshes['sel:' + a.id].knob.rotation.z = on ? -0.6 : 0.6;
    if (a.type === 'estop') V.meshes['estop:' + a.id].cap.position.z = on ? 2.6 : 3.4;
    if (a.type === 'relay') { const k = V.meshes['ka:' + a.id]; if (k) { const dmg = engine.damage.coils[a.id + '.bob']; k.indMat.color.set(dmg ? 0x111111 : on ? 0x27c26a : 0x1f5fb8); k.indMat.emissive.set(dmg ? 0x000000 : on ? 0x27c26a : 0x1f5fb8); k.indMat.emissiveIntensity = on ? 1.0 : 0.25; k.tab.position.y = k.y0 - (on ? 0.3 : 0); } }
  });
  V.kit.modules.forEach(m => (m.lamps || []).forEach(l => { const v = engine.damage.lamps[l.id] ? 0 : (snap.lamps[l.id] || 0); const L = V.meshes['lamp:' + l.id]; L.mat.emissiveIntensity = v * 2.4; L.mat.color.set(engine.damage.lamps[l.id] ? 0x333333 : l.color); if (L.halo) { L.halo.visible = v > 0.03; L.halo.material.opacity = Math.min(0.6, v * 0.6); } }));
  const B = V.meshes.bancada;
  B.knob.rotation.z = engine.bench.chaveGeral ? -Math.PI / 2 : 0;
  B.lever.position.y = engine.bench.disjuntor ? 0.8 : -1.2; B.lever2.position.y = engine.bench.dr ? 0.8 : -1.2;
  V.meshes['estop:BENCH'].cap.position.z = engine.bench.emergencia ? 2.6 : 3.4;
  // motor: rotação na velocidade real (n em rpm → 6·n graus por segundo) + rastro de movimento
  const rpm = Math.abs(snap.motor.n || 0), mdir = snap.motor.dir || 1;
  V.discAngle = (V.discAngle + rpm * 6 * Math.min(dtReal, 0.1) * mdir * Math.PI / 180) % (Math.PI * 2);
  V.meshes.motor.discG.rotation.y = -V.discAngle;
  V.meshes.motor.rotG.rotation.x = -V.discAngle;   // rotor, eixo e ventilador do modelo (eixo X do STEP)
  setMotorBlur(V.meshes.motor, rpm, mdir);
}

function highlight(ids) {
  Object.keys(V.meshes).forEach(k => { if (k.startsWith('jack:')) V.meshes[k].ring.visible = false; });
  (ids || []).forEach(id => { const j = V.meshes['jack:' + id]; if (j) j.ring.visible = true; });
}
function setVisible(v) { V.visible = v; if (v) setTimeout(resize, 0); }
function animate() { requestAnimationFrame(animate); if (!V.ready || V.parado || (!V.visible && !V.vr)) return; quadro(); }
function resetCamera() { if (V.esp || !V.controls) return; V.camera.position.set(0, -6, 212); V.controls.target.set(0, 0, 0); V.controls.update(); }
function zoomTo(moduleId) {
  const m = V.kit.modules.find(x => x.id === moduleId); if (!m || V.esp || !V.controls) return;
  const L = V.cb.layout(m.id); const c = P(L.cx, L.cy, 0);
  V.controls.target.copy(c); V.camera.position.set(c.x + 8, c.y - 4, 70); V.controls.update();
}
function clearRubber() { if (V.rubber) V.rubber.visible = false; }

/* Pontas de prova do multímetro (vermelha/preta) sobre os bornes */
function setProbes(red, black) {
  if (!V.ready) return;
  if (!V.probes) {
    V.probes = {};
    [['red', 0xd8322a], ['black', 0x1d1d1d]].forEach(([k, col]) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 2.2, 12), MAT.metal); tip.rotation.x = Math.PI / 2; tip.position.z = 1.1; g.add(tip);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 7, 16), mat); body.rotation.x = Math.PI / 2; body.position.z = 5.6; g.add(body);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.4, 16), mat); guard.rotation.x = Math.PI / 2; guard.position.z = 2.4; g.add(guard);
      g.rotation.x = -0.35; g.visible = false; V.root.add(g); V.probes[k] = g;
    });
  }
  [['red', red], ['black', black]].forEach(([k, id]) => {
    const g = V.probes[k];
    if (!id) { g.visible = false; return; }
    const p = V.cb.jackPos(id); const v = P(p.x, p.y, 2.2); g.position.copy(v); g.position.x += k === 'red' ? 0.25 : -0.25; g.visible = true;
  });
}

async function rebuild() {
  if (!V.ready) return;
  const container = V.container, kit = V.kit, cb = V.cb, cam = V.camera.position.clone(), tgt = V.controls ? V.controls.target.clone() : null;
  V.ready = false; V.visible = false;
  const eraVR = V.vr, espelho = V.esp; V.esp = null;
  if (V.controls) V.controls.dispose(); V.renderer.dispose(); container.innerHTML = '';
  Object.assign(V, { pick: [], meshes: {}, wireSig: '', hover: null, textures: {}, probes: null, renderer: null, scene: null, alvo: {} });
  await init(container, kit, cb, eraVR ? { vr: eraVR, fixos: V.fixosNovos || V.fixos } : undefined);
  if (V.controls) { V.camera.position.copy(cam); V.controls.target.copy(tgt); V.controls.update(); }
  if (espelho && !V.vr) { V.controls.enabled = false; mostrarSala(true); V.esp = espelho; }
  V.visible = true;
}

/* ---------- realidade virtual: o que a página do celular e o espelho da tela do PC usam ---------- */
function quadro(ms) {
  const agora = performance.now(), dt = ms !== undefined ? ms / 1000 : Math.min(0.1, (agora - (V.tAnt || agora)) / 1000); V.tAnt = agora;
  if (V.vr) { V.vr.quadro(dt, agora); return; }
  if (V.esp) {                                         // espelho: a câmera desta tela fica na cabeça de quem está de óculos
    const p = V.esp, c = V.camera; c.position.set(p.p[0] * 100, p.p[1] * 100 + pisoY(), p.p[2] * 100); c.quaternion.set(p.q[0], p.q[1], p.q[2], p.q[3]);
    const fov = Math.max(30, Math.min(110, p.fov || 70)); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
  } else if (V.controls) V.controls.update();
  V.renderer.render(V.scene, V.camera);
}
function cenaVR() {
  let guardada = null;
  return {
    pronto: () => V.ready,
    parar(sim) { V.parado = !!sim; },
    desenhar(n, ms) { for (let i = 0; i < (n || 1); i++) quadro(ms === undefined ? 16 : ms); },
    /** metros, com o piso em y = 0 e o painel de frente para +z (é o mundo da página do celular) */
    tres: { THREE, get cena() { return V.scene; }, get renderer() { return V.renderer; }, get mundo() { return V.root; }, paraThree: ([x, z, h]) => new THREE.Vector3(x, h, z) },
    camPose() { const c = V.camera, u = V.vr ? 1 : 0.01, dy = V.vr ? 0 : -pisoY(); const p = new THREE.Vector3(), q = new THREE.Quaternion(); c.getWorldPosition(p); c.getWorldQuaternion(q); return { p: [p.x * u, (p.y + dy) * u, p.z * u], q: [q.x, q.y, q.z, q.w], fov: c.fov }; },
    espelho(pose) {
      if (!V.ready || V.vr) return;
      if (pose && !V.esp) { guardada = { p: V.camera.position.clone(), q: V.camera.quaternion.clone(), fov: V.camera.fov, alvo: V.controls.target.clone() }; V.controls.enabled = false; mostrarSala(true); }
      if (!pose && V.esp && guardada) { V.camera.position.copy(guardada.p); V.camera.quaternion.copy(guardada.q); V.camera.fov = guardada.fov; V.camera.updateProjectionMatrix(); V.controls.target.copy(guardada.alvo); V.controls.enabled = true; V.controls.update(); mostrarSala(false); guardada = null; }
      V.esp = pose || null;
    },
    espelhando: () => !!V.esp,
    motorAberto(on) { setMotorXray(on); }, get aberto() { return motorXray; },
    /** onde está (no mundo desta cena) uma peça que o óculos pode acionar, e o raio do alvo em metros */
    alvo(id) { const a = V.alvo[id]; if (!a) return null; const p = new THREE.Vector3(); a.obj.getWorldPosition(p); return { p, raio: a.raio }; },
    alvos: () => Object.keys(V.alvo),
    /** centro de um módulo e a normal do painel, para etiquetas e pontos de observação */
    modulo(id) { const m = V.kit.modules.find(x => x.id === id); if (!m) return null; const L = V.cb.layout(id); return V.root.localToWorld(P(L.cx, L.cy, 1.2)); },
    ponto(x2d, y2d, z) { return V.root.localToWorld(P(x2d, y2d, z || 1.2)); },
    geo: () => ({ PISO: 0, largura: V.W / 100, altura: V.H / 100, centroY: -pisoY() / 100, mesa: (-V.H / 2 - 6.2 - pisoY()) / 100 })
  };
}

window.View3D = { init, update, resize, setVisible, highlight, resetCamera, zoomTo, clearRubber, setProbes, rebuild, setMotorXray, motorXray: () => motorXray, motorPicture, isReady: () => V.ready, _debug: () => V, cenaVR, fixos: (kit, cb) => coletarFixos(kit, cb), novosFixos(f) { V.fixosNovos = f; } };
window.dispatchEvent(new Event('view3d-ready'));
