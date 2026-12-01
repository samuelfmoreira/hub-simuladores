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

const V = {
  ready: false, container: null, renderer: null, scene: null, camera: null, controls: null,
  kit: null, cb: null, ray: new THREE.Raycaster(), ptr: new THREE.Vector2(), pick: [], meshes: {},
  wiresGroup: null, wireSig: '', rubber: null, hover: null, center: null, plane: null, textures: {}, W: 0, H: 0, discAngle: 0, visible: false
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
    const css = window.PANEL_SVG_CSS || '';
    const str = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * scale}" height="${h * scale}"><style>${css} .jack circle{display:none} .jack-ring{display:none} .wire{display:none}</style>${window.PANEL_SVG_DEFS || ''}${svgInner}</svg>`;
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

function addJack(j) {
  const g = new THREE.Group();
  const p = P(j.x, j.y, 1.2); g.position.copy(p);
  const collar = cyl(1.5, 1.2, new THREE.MeshStandardMaterial({ color: JACK_COL[j.color], roughness: 0.55 })); collar.position.z = 0.6; g.add(collar);
  const inner = cyl(0.95, 1.3, MAT.dark); inner.position.z = 0.65; g.add(inner);
  const hole = cyl(0.5, 1.4, MAT.hole); hole.position.z = 0.7; g.add(hole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3f8ae0 })); ring.position.z = 1.3; ring.visible = false; g.add(ring);
  collar.userData = inner.userData = hole.userData = { kind: 'jack', id: j.id, comp: j.id };
  V.pick.push(collar, inner, hole);
  V.meshes['jack:' + j.id] = { g, ring };
  V.parent.add(g);
}

function addLamp(l) {
  const g = new THREE.Group(); g.position.copy(P(l.x, l.y, 1.2));
  const base = cyl(l.r / SC + 0.4, 1.0, MAT.dark); base.position.z = 0.5; g.add(base);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(l.color), emissive: new THREE.Color(l.color), emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(l.r / SC, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat); dome.rotation.x = Math.PI / 2; dome.position.z = 1.0; g.add(dome);
  dome.userData = base.userData = { kind: 'lamp', id: l.id, comp: l.id }; V.pick.push(dome, base);
  V.meshes['lamp:' + l.id] = { mat, dome };
  V.parent.add(g);
}

function addPB(a) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2));
  const ring = cyl(3.6, 1.2, MAT.metal); ring.position.z = 0.6; g.add(ring);
  const inner = cyl(3.1, 1.3, MAT.knob); inner.position.z = 0.65; g.add(inner);
  const cap = cyl(2.7, 1.6, new THREE.MeshStandardMaterial({ color: new THREE.Color(a.color), roughness: 0.5 })); cap.position.z = 1.6; g.add(cap);
  cap.userData = ring.userData = { kind: 'pb', id: a.id, comp: a.id }; V.pick.push(cap, ring);
  V.meshes['pb:' + a.id] = { cap }; V.parent.add(g);
}
function addSelector(a) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2)); g.scale.setScalar((a.r || 36) / 36);
  const ring = cyl(3.6, 1.2, MAT.metal); ring.position.z = 0.6; g.add(ring);
  const body = cyl(3.0, 2.0, MAT.dark); body.position.z = 1.4; g.add(body);
  const knob = new THREE.Group(); knob.position.z = 2.4;
  const bar = box(1.4, 6.0, 1.2, MAT.knob, 0, 0, 0.6); knob.add(bar); const stripe = box(0.4, 2.2, 0.2, MAT.white, 0, 1.6, 1.25); knob.add(stripe);
  g.add(knob);
  bar.userData = body.userData = ring.userData = { kind: 'sel', id: a.id, comp: a.id }; V.pick.push(bar, body, ring);
  V.meshes['sel:' + a.id] = { knob }; V.parent.add(g);
}
function addEstop(a, cb) {
  const g = new THREE.Group(); g.position.copy(P(a.x, a.y, 1.2)); if (a.r) g.scale.set(a.r / 58, a.r / 58, 1);
  const disc = cyl(5.8, 0.6, MAT.yellow); disc.position.z = 0.3; g.add(disc);
  const stem = cyl(2.2, 2.0, MAT.dark); stem.position.z = 1.3; g.add(stem);
  const cap = cyl(4.0, 2.4, MAT.red); cap.position.z = 3.4; g.add(cap);
  cap.userData = disc.userData = { kind: cb || 'estop', id: a.id, comp: a.id }; V.pick.push(cap, disc);
  V.meshes['estop:' + a.id] = { cap }; V.parent.add(g);
}

async function addSSW(m) {
  // base azul (fixada no painel) + tampa cinza com relevo + porta aberta
  const L = window.SSW_LAYOUT;
  const ox = L.ox, oy = L.oy, w = L.w, h = L.h;
  const g = new THREE.Group(); g.position.copy(P(ox + w / 2, oy + h / 2, 1.2));
  const navy = new THREE.MeshStandardMaterial({ color: 0x2c4263, roughness: 0.6 });
  const base = box((w + 14) / SC, (h + 10) / SC, 2.6, navy, 0, 0, 1.3); g.add(base);
  // aletas de ventilação da base
  for (let i = 0; i < 8; i++) g.add(box(0.5, 2.4, 2.8, MAT.dark, -8 + i * 2.3, h / SC / 2 - 1.2, 1.3));
  let frontMat = MAT.ssw;
  const dev = document.querySelector('#ssw-device');
  if (dev) {
    const clone = dev.cloneNode(true);
    clone.querySelectorAll('[id$="-ptr"],[id^="dip-"][id$="-sl"],#ssw-reset-cap').forEach(e => e.remove());
    const tex = await svgToTexture(clone.outerHTML, ox, oy, w, h, 3);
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
  body.userData = holder.userData = { kind: 'info', comp: block.id }; V.pick.push(body, holder);
  V.meshes['ka:' + block.id] = { indMat: tabMat, tab, y0: tab.position.y }; V.parent.add(g);
}

function addMotor(m) {
  const g = new THREE.Group();
  const cx = 535, cy = 465;
  g.position.copy(P(cx, cy, 1.2));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 30, 32), MAT.blue); body.position.z = 7; body.rotation.z = 0; g.add(body);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const fin = box(0.6, 20, 1.6, MAT.blueDark, Math.cos(a) * 6.6, 0, 7 + Math.sin(a) * 6.6); fin.rotation.y = -a; g.add(fin); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 2, 32), MAT.blueDark); cap.position.set(0, -16, 7); g.add(cap);
  const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 2, 32), MAT.blueDark); cap2.position.set(0, 16, 7); g.add(cap2);
  const tbox = box(4, 7, 6, MAT.blue, 8, 2, 6); g.add(tbox);
  const feet = box(14, 2, 10, MAT.frame, 0, -17, 5); g.add(feet);
  const plate = box(7, 4.6, 0.2, MAT.white, 0, 1, 13.4); g.add(plate);
  const nameplate = label('EBERLE 3/4cv', 6.5, 30, '#222'); nameplate.position.set(0, 1.4, 13.52); g.add(nameplate);
  // eixo + disco na caixa de acrílico
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 8, 16), MAT.metal); shaft.position.set(0, 21, 7); g.add(shaft);
  const discG = new THREE.Group(); discG.position.set(0, 23, 7);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 40), MAT.disc); discG.add(disc);
  const dot = box(0.8, 0.8, 0.8, MAT.red, 2.2, 0.5, 0); discG.add(dot);
  for (let i = 0; i < 4; i++) { const sp = box(0.5, 0.4, 5.6, MAT.frame, 0, 0.45, 0); sp.rotation.y = i * Math.PI / 4; discG.add(sp); }
  g.add(discG);
  const acr = box(11, 10, 11, MAT.acrylic, 0, 24, 7); g.add(acr);
  [body, cap, cap2, tbox, acr].forEach(o => { o.userData = { kind: 'info', comp: 'MOTOR' }; V.pick.push(o); });
  V.meshes.motor = { discG }; V.parent.add(g);
}

function addBancada() {
  const m = V.kit.modules.find(x => x.id === 'BANCADA');
  const { x, y } = m;
  // chave geral
  const cg = new THREE.Group(); cg.position.copy(P(x + 70, y + 71, 1.2));
  const plate = box(8, 7, 0.6, MAT.yellow, 0, 0, 0.3); cg.add(plate);
  const knob = new THREE.Group(); knob.position.z = 0.6; const handle = box(2, 5.6, 2.4, MAT.red, 0, -0.4, 1.2); knob.add(handle); cg.add(knob);
  handle.userData = plate.userData = { kind: 'chave', comp: 'BANCADA' }; V.pick.push(handle, plate);
  V.parent.add(cg);
  // disjuntor + DR
  const dj = new THREE.Group(); dj.position.copy(P(x + 300, y + 71, 1.2));
  const body = box(20, 6.2, 4, MAT.white, 0, 0, 2); dj.add(body);
  const lever = box(9.8, 1.6, 1.2, MAT.dark, -4.6, 0, 4.6); dj.add(lever);
  const lever2 = box(2.4, 1.6, 1.2, MAT.dark, 5.0, 0, 4.6); dj.add(lever2);
  body.userData = lever.userData = lever2.userData = { kind: 'disj', comp: 'BANCADA' }; V.pick.push(body, lever, lever2);
  V.parent.add(dj);
  addEstop({ id: 'BENCH', x: x + 620, y: y + 70 }, 'emgb');
  V.meshes.bancada = { knob, lever, lever2 };
}

function buildWires(wires) {
  const sig = wires.map(w => w.id + w.a + w.b + w.color + (w.bx || 0) + ',' + (w.by || 0)).join('|');
  if (sig === V.wireSig) return; V.wireSig = sig;
  while (V.wiresGroup.children.length) { const c = V.wiresGroup.children.pop(); c.geometry && c.geometry.dispose(); }
  wires.forEach(w => {
    const ja = V.cb.jackPos(w.a), jb = V.cb.jackPos(w.b);
    const a = P(ja.x, ja.y, 2.6), b = P(jb.x, jb.y, 2.6);
    const d = a.distanceTo(b), sag = 2 + d * 0.18;
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag; mid.z += 4 + d * 0.05;
    mid.x += (w.bx || 0) / SC; mid.y -= (w.by || 0) / SC;
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, 0, 4)), mid, b.clone().add(new THREE.Vector3(0, 0, 4)), b]);
    const mat = new THREE.MeshStandardMaterial({ color: WIRE_COL[w.color] || 0x1c1c1c, roughness: 0.6 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.32, 8, false), mat); tube.userData = { kind: 'wire', id: w.id }; V.wiresGroup.add(tube);
    [a, b].forEach(p => { const plug = cyl(0.65, 2.4, mat); plug.position.copy(p); plug.position.z = 1.4; plug.userData = { kind: 'wire', id: w.id }; V.wiresGroup.add(plug); });
  });
}

/* ---------- API ---------- */
async function init(container, kit, cb) {
  if (V.ready) return;
  V.container = container; V.kit = kit; V.cb = cb;
  V.W = kit.scene.w / SC; V.H = kit.scene.h / SC;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; container.appendChild(renderer.domElement);
  V.renderer = renderer;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x30363c); V.scene = scene;
  const cam = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 1, 1000); cam.position.set(0, -6, 212); V.camera = cam;
  const controls = new OrbitControls(cam, renderer.domElement); controls.target.set(0, 0, 0); controls.enableDamping = true; controls.dampingFactor = 0.1;
  controls.maxPolarAngle = Math.PI * 0.95; controls.minDistance = 20; controls.maxDistance = 400; controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.enablePan = true; V.controls = controls;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.1));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(60, 80, 120); scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0xffffff, 0.5); dl2.position.set(-80, -20, 100); scene.add(dl2);
  // quadro: fundo escuro, perfis horizontais entre as fileiras e montantes
  scene.add(box(V.W + 10, V.H + 10, 1, MAT.cavity, 0, 0, -DEPTH - 1));
  [[0, 18], [150, 20], [714, 24], [1062, 18]].forEach(([yy, hh]) => {
    const c = P(0, yy + hh / 2, 0);
    scene.add(box(V.W + 8, hh / SC, 5, MAT.profile, 0, c.y, -1.4));
    scene.add(box(V.W + 8, 0.3, 0.15, MAT.dark, 0, c.y + hh / SC / 2 - 0.45, 1.15));
    scene.add(box(V.W + 8, 0.3, 0.15, MAT.dark, 0, c.y - hh / SC / 2 + 0.45, 1.15));
  });
  scene.add(box(2.2, V.H + 10, 5, MAT.profile, -V.W / 2 - 3.2, 0, -1.4));
  scene.add(box(2.2, V.H + 10, 5, MAT.profile, V.W / 2 + 3.2, 0, -1.4));
  // módulos ("cassetes" que deslizam entre os perfis)
  for (const m of kit.modules) {
    const L = cb.layout(m.id), oc = P(m.x + m.w / 2, m.y + m.h / 2, 0), nc = P(L.cx, L.cy, 0);
    const mg = new THREE.Group(), pv = new THREE.Group();
    mg.position.set(nc.x, nc.y, 0); mg.rotation.z = -L.rot * Math.PI / 180; pv.position.set(-oc.x, -oc.y, 0);
    mg.add(pv); scene.add(mg); V.parent = pv;
    const el = document.querySelector('#mod-' + m.id);
    const tex = el ? await svgToTexture(cleanSvgForTexture(el), m.x, m.y, m.w, m.h, 2.2) : null;
    V.textures[m.id] = tex;
    const Wm = m.w / SC, Hm = m.h / SC;
    const c = P(m.x + m.w / 2, m.y + m.h / 2, 0);
    const mats = [MAT.alum, MAT.alum, MAT.alum, MAT.alum, tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }) : MAT.alum, MAT.alum];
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
  V.parent = scene;
  V.wiresGroup = new THREE.Group(); scene.add(V.wiresGroup);
  // rubber band
  const rmat = new THREE.MeshBasicMaterial({ color: 0x3f8ae0, transparent: true, opacity: 0.7 });
  V.rubber = new THREE.Mesh(new THREE.BufferGeometry(), rmat); V.rubber.visible = false; scene.add(V.rubber);
  bindEvents();
  V.ready = true;
  if (!V.animating) { V.animating = true; animate(); }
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
  V.kit.modules.forEach(m => (m.lamps || []).forEach(l => { const v = engine.damage.lamps[l.id] ? 0 : (snap.lamps[l.id] || 0); const L = V.meshes['lamp:' + l.id]; L.mat.emissiveIntensity = v * 1.8; L.mat.color.set(engine.damage.lamps[l.id] ? 0x333333 : l.color); }));
  const B = V.meshes.bancada;
  B.knob.rotation.z = engine.bench.chaveGeral ? -Math.PI / 2 : 0;
  B.lever.position.y = engine.bench.disjuntor ? 0.8 : -1.2; B.lever2.position.y = engine.bench.dr ? 0.8 : -1.2;
  V.meshes['estop:BENCH'].cap.position.z = engine.bench.emergencia ? 2.6 : 3.4;
  V.discAngle += snap.motor.n * 6 * dtReal * (snap.motor.dir || 1) * 0.25 * Math.PI / 180;
  V.meshes.motor.discG.rotation.y = -V.discAngle;
}

function highlight(ids) {
  Object.keys(V.meshes).forEach(k => { if (k.startsWith('jack:')) V.meshes[k].ring.visible = false; });
  (ids || []).forEach(id => { const j = V.meshes['jack:' + id]; if (j) j.ring.visible = true; });
}
function setVisible(v) { V.visible = v; if (v) setTimeout(resize, 0); }
function animate() { requestAnimationFrame(animate); if (!V.visible || !V.ready) return; V.controls.update(); V.renderer.render(V.scene, V.camera); }
function resetCamera() { V.camera.position.set(0, -6, 212); V.controls.target.set(0, 0, 0); V.controls.update(); }
function zoomTo(moduleId) {
  const m = V.kit.modules.find(x => x.id === moduleId); if (!m) return;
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
      g.rotation.x = -0.35; g.visible = false; V.scene.add(g); V.probes[k] = g;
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
  const container = V.container, kit = V.kit, cb = V.cb, cam = V.camera.position.clone(), tgt = V.controls.target.clone();
  V.ready = false; V.visible = false;
  V.controls.dispose(); V.renderer.dispose(); container.innerHTML = '';
  Object.assign(V, { pick: [], meshes: {}, wireSig: '', hover: null, textures: {}, probes: null, renderer: null, scene: null });
  await init(container, kit, cb);
  V.camera.position.copy(cam); V.controls.target.copy(tgt); V.controls.update();
  V.visible = true;
}

window.View3D = { init, update, resize, setVisible, highlight, resetCamera, zoomTo, clearRubber, setProbes, rebuild, isReady: () => V.ready };
window.dispatchEvent(new Event('view3d-ready'));
