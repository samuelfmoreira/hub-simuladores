/**
 * CENA 3D — skid de aquecimento TQ-101 com os instrumentos Smar (LD301, TT301, FY301).
 * Este arquivo só DESENHA: recebe o estado do servidor em atualizar(estado) e anima.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criarMotor, centroDaPeca } from './motor.js';

import { V, EIXO_Y, BASE, ESC, mat, M, RAIO_X, cil, caixa, esfera, entre, tubo, flange } from './pecas.js';
import { ambiente, plataforma, detalhesTanque, estacoes, eletrica, bombaCentrifuga, painelEletrico, fundir } from './industria.js';

/** partículas que correm por uma tubulação para mostrar a vazão */
class Fluxo {
  constructor(pts, cor, n, grupo, raio = 0.022) {
    this.pts = pts; this.seg = []; this.total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); this.seg.push(l); this.total += l; }
    const m = new THREE.MeshBasicMaterial({ color: cor });
    this.p = Array.from({ length: n }, (_, i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(raio, 8, 6), m); grupo.add(s); return { s, d: i / n * this.total }; });
  }
  atualizar(dt, vel) {
    for (const p of this.p) {
      p.s.visible = vel > 0.02;
      if (!p.s.visible) continue;
      p.d = (p.d + vel * dt) % this.total;
      let d = p.d, i = 0;
      while (i < this.seg.length - 1 && d > this.seg[i]) d -= this.seg[i++];
      p.s.position.lerpVectors(this.pts[i], this.pts[i + 1], d / this.seg[i]);
    }
  }
}

const texSrgb = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ------------------------------------------------------------ carcaça da linha 301 (Smar)
/** Carcaça cilíndrica azul com visor: é a "cara" do LD301, do TT301 e do FY301. O visor fica voltado para +Z. */
function carcaca301(tag) {
  const g = new THREE.Group();
  // corpo em alumínio injetado, com dois compartimentos: eletrônica e visor na frente, borneira atrás
  const corpo = cil(0.085, 0.125, M.azulSmar, 40); corpo.rotation.x = Math.PI / 2; g.add(corpo);
  // tampas rosqueadas, com ressaltos para o aperto e parafuso de trava
  for (const lado of [1, -1]) {
    const t = cil(0.094, 0.058, M.azulSmar, 40); t.rotation.x = Math.PI / 2; t.position.z = lado * 0.089; g.add(t);
    const chanfro = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 8, 40), M.azulSmar); chanfro.position.z = lado * 0.118; g.add(chanfro);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2; if (Math.sin(a) > 0.8) continue;                 // sem ressalto no topo: ali gira a plaqueta
      const r = caixa(0.03, 0.012, 0.046, M.azulSmar); r.position.set(Math.cos(a) * 0.097, Math.sin(a) * 0.097, lado * 0.089); r.rotation.z = a + Math.PI / 2; g.add(r);
    }
    const trava = cil(0.006, 0.016, M.inox, 8); trava.position.set(0.045, -0.083, lado * 0.058); g.add(trava);
  }
  // tampa traseira cega, com nervura
  const nerv = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 6, 28), M.azulSmar); nerv.position.z = -0.119; g.add(nerv);
  // tampa dianteira com visor: moldura, LCD (textura em canvas) e vidro
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const visor = new THREE.Mesh(new THREE.CircleGeometry(0.074, 40), new THREE.MeshBasicMaterial({ map: tex }));
  visor.position.z = 0.1195; g.add(visor);
  const moldura = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.006, 8, 40), M.preto); moldura.position.z = 0.1195; g.add(moldura);
  const vidro = new THREE.Mesh(new THREE.CircleGeometry(0.076, 40), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05 }));
  vidro.position.z = 0.1235; g.add(vidro);
  // conexões elétricas 1/2-14 NPT dos dois lados: uma com bujão sextavado, a outra com o prensa-cabo / eletroduto
  for (const lado of [1, -1]) {
    const b = cil(0.03, 0.04, M.azulSmar, 20); b.rotation.z = Math.PI / 2; b.position.set(lado * 0.098, 0.022, -0.03); g.add(b);
    const sext = cil(lado > 0 ? 0.026 : 0.021, lado > 0 ? 0.022 : 0.012, lado > 0 ? M.eletro : M.inox, 6); sext.rotation.z = Math.PI / 2; sext.position.set(lado * (lado > 0 ? 0.128 : 0.123), 0.022, -0.03); g.add(sext);
  }
  const terra = cil(0.007, 0.014, M.ouro, 8); terra.rotation.z = Math.PI / 2; terra.position.set(0.086, -0.035, -0.05); g.add(terra);          // aterramento externo
  // plaqueta de TAG em inox, presa por arame
  const tagInox = caixa(0.05, 0.024, 0.0015, M.inox); tagInox.position.set(-0.118, -0.03, -0.03); tagInox.rotation.z = 0.25; g.add(tagInox);
  g.add(entre(V(-0.112, 0.01, -0.03), V(-0.116, -0.018, -0.03), 0.0012, M.inox));
  // ---- topo: orifícios do ajuste local (Z e S) sob a plaqueta de identificação, como no instrumento
  const tc = document.createElement('canvas'); tc.width = 256; tc.height = 128;
  const t2 = tc.getContext('2d'); t2.fillStyle = '#2a5fa3'; t2.fillRect(0, 0, 256, 128);
  t2.fillStyle = '#e8eef5'; t2.font = 'bold 44px sans-serif'; t2.textAlign = 'center'; t2.fillText('Z', 60, 120); t2.fillText('S', 196, 120);
  const assento = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.06), [M.azulSmar, M.azulSmar, new THREE.MeshStandardMaterial({ map: texSrgb(tc), roughness: 0.5 }), M.azulSmar, M.azulSmar, M.azulSmar]);
  assento.position.y = 0.088; g.add(assento);
  const furos = {};
  for (const [c, x] of [['Z', -0.027], ['S', 0.027]]) {
    const f = cil(0.011, 0.004, M.preto, 20); f.position.set(x, 0.0945, -0.006); f.userData.acao = { tipo: 'furo', chave: c }; g.add(f);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 8, 24), M.inox); aro.rotation.x = Math.PI / 2; aro.position.copy(f.position); aro.userData.acao = f.userData.acao; g.add(aro);
    furos[c] = x;
  }
  // plaqueta: gira no parafuso da ponta para descobrir os orifícios
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 160;
  const p2 = pc.getContext('2d'); p2.fillStyle = '#cfd4da'; p2.fillRect(0, 0, 256, 160); p2.strokeStyle = '#6d757e'; p2.lineWidth = 4; p2.strokeRect(6, 6, 244, 148);
  p2.fillStyle = '#1b2026'; p2.textAlign = 'center'; p2.font = 'bold 40px sans-serif'; p2.fillText(tag, 128, 70); p2.font = '24px sans-serif'; p2.fillText('4-20 mA  HART', 128, 118);
  const pivo = new THREE.Group(); pivo.position.set(-0.047, 0.0975, 0); g.add(pivo);
  const plaqueta = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.004, 0.066), [M.inox, M.inox, new THREE.MeshStandardMaterial({ map: texSrgb(pc), metalness: 0.5, roughness: 0.45 }), M.inox, M.inox, M.inox]);
  plaqueta.position.x = 0.047; plaqueta.castShadow = true; plaqueta.userData.acao = { tipo: 'plaqueta' }; pivo.add(plaqueta);
  const rebite = cil(0.006, 0.008, M.escuro, 12); rebite.userData.acao = { tipo: 'plaqueta' }; pivo.add(rebite);
  // chave magnética (chave de fenda imantada): aparece no orifício onde foi colocada
  const chave = new THREE.Group(); chave.visible = false; chave.userData.acao = { tipo: 'chave' };
  const hasteCh = cil(0.0055, 0.1, M.inox, 12); hasteCh.position.y = 0.05; chave.add(hasteCh);
  const cabo = cil(0.017, 0.085, mat(0xf5a524, 0.1, 0.5), 20); cabo.position.y = 0.14; chave.add(cabo);
  const topoCabo = esfera(0.017, mat(0xf5a524, 0.1, 0.5)); topoCabo.position.y = 0.1825; chave.add(topoCabo);
  chave.position.set(0, 0.094, -0.006); g.add(chave);
  g.userData.ajuste = { pivo, chave, furos, aberta: false };
  // pescoço: a carcaça gira sobre ele e é travada por um parafuso
  const pesc = cil(0.036, 0.08, M.inox); pesc.position.y = -0.12; g.add(pesc);
  const porca = cil(0.05, 0.022, M.inox, 6); porca.position.y = -0.092; g.add(porca);
  const travaG = cil(0.005, 0.014, M.escuro, 8); travaG.rotation.x = Math.PI / 2; travaG.position.set(0, -0.092, 0.05); g.add(travaG);
  // por dentro (aparece no Raio-X): placa eletrônica atrás do visor e borneira do lado oposto
  const ci = cil(0.07, 0.004, M.placaCi, 24); ci.rotation.x = Math.PI / 2; ci.position.z = 0.07; g.add(ci);
  const cpu = caixa(0.03, 0.03, 0.008, M.preto); cpu.position.set(0.01, 0, 0.062); g.add(cpu);
  const borneira = caixa(0.08, 0.035, 0.03, M.preto); borneira.position.set(0, -0.01, -0.07); g.add(borneira);
  for (const x of [-0.025, 0, 0.025]) { const b = cil(0.006, 0.012, M.ouro, 10); b.rotation.x = Math.PI / 2; b.position.set(x, -0.01, -0.088); g.add(b); }
  g.userData.tag = tag; g.userData.lcd = { cv, tex, ultimo: '' };
  g.scale.setScalar(1.5);
  return g;
}
const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', O: 'abcdef', F: 'aefg', L: 'def', ' ': '' };
function digito7(c, x, y, w, h, ch, ponto) {
  const t = w * 0.2, m = y + h / 2, on = SEG7[ch] ?? '';
  const seg = { a: [x + t, y, w - 2 * t, t], d: [x + t, y + h - t, w - 2 * t, t], g: [x + t, m - t / 2, w - 2 * t, t],
    f: [x, y + t * 0.6, t, h / 2 - t], b: [x + w - t, y + t * 0.6, t, h / 2 - t], e: [x, m + t * 0.4, t, h / 2 - t], c: [x + w - t, m + t * 0.4, t, h / 2 - t] };
  for (const [k, r] of Object.entries(seg)) { c.fillStyle = on.includes(k) ? '#151b13' : '#a7b394'; c.fillRect(...r); }
  if (ponto) { c.fillStyle = '#151b13'; c.fillRect(x + w + 2, y + h - t, t, t); }
}
function desenharLcd(lcdObj, lcd) {
  const chave = JSON.stringify(lcd);
  if (chave === lcdObj.ultimo) return;
  lcdObj.ultimo = chave;
  const c = lcdObj.cv.getContext('2d'), L = lcdObj.cv.width;
  c.fillStyle = '#101316'; c.fillRect(0, 0, L, L);
  c.fillStyle = lcd.apagado ? '#59614f' : '#b7c3a4'; c.beginPath(); c.roundRect(L * 0.1, L * 0.22, L * 0.8, L * 0.56, L * 0.04); c.fill();
  if (!lcd.apagado) {
    const cel = [];
    for (const ch of String(lcd.num || '')) { if (ch === '.' && cel.length) cel[cel.length - 1].p = true; else cel.push({ ch }); }
    while (cel.length < 5) cel.unshift({ ch: ' ' });
    cel.slice(-5).forEach((d, k) => digito7(c, L * 0.155 + k * L * 0.142, L * 0.3, L * 0.1, L * 0.24, d.ch, d.p));
    c.fillStyle = '#151b13'; c.textAlign = 'center'; c.font = `bold ${Math.round(L * 0.11)}px monospace`; c.fillText(lcd.alfa || '', L / 2, L * 0.71);
    c.font = `bold ${Math.round(L * 0.05)}px sans-serif`; c.textAlign = 'left';
    c.fillText(lcd.fix ? 'Fix' : lcd.man ? 'MAN' : lcd.menu ? 'LOC' : '', L * 0.13, L * 0.285);
    c.textAlign = 'right'; c.fillText(lcd.seta === 'cima' ? '▲' : lcd.seta === 'baixo' ? '▼' : '', L * 0.87, L * 0.285);
  }
  lcdObj.tex.needsUpdate = true;
}

/** LD301: carcaça + célula capacitiva entre dois flanges de processo. tipo 'dp' leva manifold de 3 vias; 'nivel' leva flange de nível. */
function ld301(tag, tipo) {
  const g = new THREE.Group(), car = carcaca301(tag); g.add(car);
  const y = -0.33, DX = 0.0675;                                                     // tomadas de processo a 54 mm entre centros
  const cap = cil(0.085, 0.075, M.celula); cap.rotation.z = Math.PI / 2; cap.position.y = y; g.add(cap);      // célula capacitiva
  // por dentro da célula (Raio-X): diafragma sensor entre duas placas fixas, no fluido de enchimento
  const diaf = cil(0.066, 0.004, M.ouro, 28); diaf.rotation.z = Math.PI / 2; diaf.position.y = y; g.add(diaf);
  for (const x of [-0.024, 0.024]) { const pf = cil(0.05, 0.006, M.preto, 24); pf.rotation.z = Math.PI / 2; pf.position.set(x, y, 0); g.add(pf); }
  const oleo = cil(0.074, 0.06, M.oleo, 24); oleo.rotation.z = Math.PI / 2; oleo.position.y = y; oleo.castShadow = false; g.add(oleo);
  g.userData.diafragma = diaf;
  // flanges ovais de processo, com tomada 1/4 NPT embaixo e válvula de dreno/purga em cima
  for (const lado of [-1, 1]) {
    const f = cil(0.105, 0.05, M.aco, 32); f.rotation.z = Math.PI / 2; f.scale.set(1, 1, 0.82); f.position.set(lado * DX, y, 0); g.add(f);
    const dreno = cil(0.012, 0.03, M.inox, 6); dreno.position.set(lado * DX, y + 0.11, 0); g.add(dreno);
    const agulha = cil(0.005, 0.02, M.inox, 6); agulha.rotation.z = Math.PI / 2; agulha.position.set(lado * (DX + 0.02), y + 0.115, 0); g.add(agulha);
  }
  // quatro parafusos passantes 7/16 UNF com porcas
  for (const [by, bz] of [[0.062, 0.058], [0.062, -0.058], [-0.062, 0.058], [-0.062, -0.058]]) {
    const p = cil(0.011, 0.24, M.escuro, 10); p.rotation.z = Math.PI / 2; p.position.set(0, y + by, bz); g.add(p);
    for (const lado of [-1, 1]) { const n = cil(0.019, 0.016, M.escuro, 6); n.rotation.z = Math.PI / 2; n.position.set(lado * 0.105, y + by, bz); g.add(n); }
  }
  if (tipo === 'dp') {                                              // manifold de 3 vias: dois bloqueios e uma equalização
    const mf = caixa(0.3, 0.16, 0.12, M.inox); mf.position.set(0, y - 0.18, 0); g.add(mf);
    for (const [x, cor] of [[-0.11, M.vermelho], [0.11, M.vermelho], [0, M.azulAr]]) {
      const h = cil(0.012, 0.07, M.inox, 8); h.rotation.x = Math.PI / 2; h.position.set(x, y - 0.18, 0.095); g.add(h);
      const t = caixa(0.07, 0.014, 0.014, cor); t.position.set(x, y - 0.18, 0.135); g.add(t);
    }
  } else {                                                          // flange de nível com colarinho, montado no bocal do tanque
    const fl = cil(0.2, 0.045, M.inox, 36); fl.rotation.x = Math.PI / 2; fl.position.set(0, y, -0.2); g.add(fl);
    const contra = cil(0.2, 0.04, M.aco, 36); contra.rotation.x = Math.PI / 2; contra.position.set(0, y, -0.25); g.add(contra);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = cil(0.014, 0.13, M.escuro, 6); p.rotation.x = Math.PI / 2; p.position.set(Math.cos(a) * 0.16, y + Math.sin(a) * 0.16, -0.225); g.add(p); }
    const col = cil(0.075, 0.12, M.inox, 24); col.rotation.x = Math.PI / 2; col.position.set(0, y, -0.12); g.add(col);
    const ext = cil(0.09, 0.08, M.aco); ext.rotation.x = Math.PI / 2; ext.position.set(0, y, -0.3); g.add(ext);
  }
  g.userData.tag = tag; g.userData.lcd = car.userData.lcd; g.userData.ajuste = car.userData.ajuste; g.scale.setScalar(ESC);
  return g;
}
/** TT301: carcaça montada direto no poço, com niple, união e a cabeça do sensor Pt100. */
function tt301(tag) {
  const g = new THREE.Group(), car = carcaca301(tag); g.add(car);
  const niple = cil(0.03, 0.1, M.inox); niple.position.y = -0.2; g.add(niple);
  const uniao = cil(0.05, 0.05, M.inox, 6); uniao.position.y = -0.25; g.add(uniao);
  const niple2 = cil(0.028, 0.08, M.inox); niple2.position.y = -0.3; g.add(niple2);
  g.userData.tag = tag; g.userData.lcd = car.userData.lcd; g.userData.ajuste = car.userData.ajuste; g.scale.setScalar(ESC);
  return g;
}
/** FY301: carcaça sobre o transdutor pneumático (piezo + carretel), com manômetros e conexões 1/4 NPT. */
function fy301(tag) {
  const g = new THREE.Group(), car = carcaca301(tag); g.add(car);
  const bloco = caixa(0.22, 0.15, 0.2, M.azulSmar); bloco.position.y = -0.235; g.add(bloco);
  const basePiezo = caixa(0.24, 0.03, 0.22, M.aco); basePiezo.position.y = -0.325; g.add(basePiezo);
  for (const [x, rot] of [[-0.06, 'IN'], [0.06, 'OUT']]) {                                                    // manômetros de alimentação e de saída (1/8 NPT)
    const haste = cil(0.008, 0.03, M.inox, 8); haste.rotation.x = Math.PI / 2; haste.position.set(x, -0.235, 0.112); g.add(haste);
    const m = cil(0.042, 0.026, M.inox, 24); m.rotation.x = Math.PI / 2; m.position.set(x, -0.235, 0.135); g.add(m);
    const v = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), new THREE.MeshBasicMaterial({ color: 0xf4f4f4 })); v.position.set(x, -0.235, 0.149); v.name = rot; g.add(v);
    const pont = caixa(0.003, 0.03, 0.002, M.vermelho); pont.position.set(x, -0.225, 0.15); pont.rotation.z = x < 0 ? -0.6 : 0.4; g.add(pont);
  }
  for (const [x, yy] of [[0.118, -0.21], [0.118, -0.26], [-0.118, -0.235]]) { const cn = cil(0.016, 0.02, M.ouro, 6); cn.rotation.z = Math.PI / 2; cn.position.set(x, yy, -0.03); g.add(cn); }   // entrada de ar, saída 1 e saída 2
  const resp = cil(0.012, 0.012, M.preto, 10); resp.position.set(0, -0.345, 0.06); g.add(resp);                 // respiro
  const sup = caixa(0.26, 0.2, 0.012, M.aco); sup.position.set(0, -0.26, -0.115); g.add(sup);                    // suporte de montagem na torre da válvula
  g.userData.tag = tag; g.userData.lcd = car.userData.lcd; g.userData.ajuste = car.userData.ajuste; g.scale.setScalar(ESC);
  return g;
}

/** Válvula de controle globo com atuador pneumático de diafragma; a tubulação passa em X. */
function valvulaControle(tagPos, corAtuador) {
  const g = new THREE.Group();
  const corpo = esfera(0.16, M.corpoValv); corpo.scale.set(1.25, 1, 1); g.add(corpo);
  // por dentro (Raio-X): sede e obturador que sobe com a haste
  const sede = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 10, 28), M.ouro); sede.rotation.x = Math.PI / 2; sede.position.y = -0.03; g.add(sede);
  const obturador = cil(0.055, 0.05, M.inox, 24); g.add(obturador);
  const hasteInt = cil(0.013, 0.3, M.inox, 12); g.add(hasteInt);
  for (const x of [-0.24, 0.24]) flange(V(x, 0, 0), V(1, 0, 0), 0.17, M.aco, g);
  const castelo = cil(0.07, 0.18, M.corpoValv); castelo.position.y = 0.22; g.add(castelo);
  for (const x of [-0.09, 0.09]) { const p = caixa(0.025, 0.36, 0.04, M.escuro); p.position.set(x, 0.48, 0); g.add(p); }   // torre (yoke)
  const mAtu = mat(corAtuador, 0.4, 0.45); RAIO_X.push(mAtu);
  const membrana = cil(0.25, 0.008, M.preto, 32); membrana.position.y = 0.7; g.add(membrana);                // diafragma do atuador
  const d1 = esfera(0.27, mAtu); d1.scale.y = 0.32; d1.position.y = 0.7; g.add(d1);
  const aro = cil(0.285, 0.03, M.escuro, 40); aro.position.y = 0.7; g.add(aro);
  const topo = cil(0.05, 0.08, mAtu); topo.position.y = 0.82; g.add(topo);
  const haste = cil(0.013, 0.34, M.inox, 12); haste.position.y = 0.47; g.add(haste);
  const indicador = cil(0.045, 0.014, M.amarelo, 20); g.add(indicador);                                     // disco indicador de curso
  const escala = caixa(0.012, 0.16, 0.05, M.painel); escala.position.set(0.1, 0.44, 0.03); g.add(escala);
  const pos = fy301(tagPos); pos.position.set(0, 0.47, 0.1); g.add(pos);
  const braco = caixa(0.03, 0.03, 0.14, M.escuro); braco.position.set(0, 0.44, 0.07); g.add(braco);          // suporte do ímã / sensor Hall
  const ima = caixa(0.05, 0.018, 0.014, M.vermelho); ima.position.set(0, 0.44, 0.135); braco.add(ima); ima.position.set(0, 0, 0.06);
  tubo([V(0.05, 0.37, 0.09), V(0.21, 0.37, 0.09), V(0.21, 0.66, 0.09)], 0.006, M.cobre, g);                  // saída 1 do posicionador → câmara do atuador
  const niple = cil(0.012, 0.03, M.ouro, 6); niple.position.set(0.21, 0.665, 0.09); g.add(niple);
  g.userData.mover = p => { const y = 0.37 + 0.14 * p; indicador.position.y = y; haste.position.y = 0.47 + 0.14 * p - 0.07; braco.position.y = y; obturador.position.y = -0.02 + 0.09 * p; hasteInt.position.y = 0.13 + 0.09 * p; };
  g.userData.mover(0);
  g.userData.posicionador = pos;
  return g;
}

// ============================================================ CENA
export class Cena {
  constructor(el, aoSelecionar, aoAcao) {
    this.el = el; this.aoSelecionar = aoSelecionar; this.aoAcao = aoAcao || (() => {});
    this.angB = 0; this.angAg = 0; this.explosao = 0; this.girarBancada = true; this.rotPecas = [];
    this.inst = {}; this.rotulos = {}; this.fluxos = {}; this.anim = { ag: 0, bomba: 0, vapor: [] };
    this.estado = null; this.parado = false;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.88;
    el.appendChild(r.domElement);
    this.r2d = new CSS2DRenderer(); this.r2d.domElement.className = 'camada-rotulos'; el.appendChild(this.r2d.domElement);

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x23292f); s.fog = new THREE.Fog(0x23292f, 22, 48);
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.75;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.03, 80);
    this.ctrl = new OrbitControls(this.camera, r.domElement);
    this.ctrl.enableDamping = true; this.ctrl.maxPolarAngle = Math.PI * 0.495; this.ctrl.minDistance = 0.12; this.ctrl.maxDistance = 20;
    const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(5, 9, 7); sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 7, bottom: -3, near: 1, far: 26 }); sol.shadow.bias = -0.0005;
    const contra = new THREE.DirectionalLight(0xffe2b8, 0.7); contra.position.set(-7, 5, -2);           // luz de enchimento, sem sombra
    s.add(sol, contra, new THREE.HemisphereLight(0xcfe0ff, 0x3a3d42, 0.55)); this.sol = sol;
    this.imagem = 'auto'; this.fps = { t: 0, n: 0, lento: 0 };

    this.montar();
    this.carregarMotores();
    this.vista('geral', true);
    this.redimensionar();
    new ResizeObserver(() => this.redimensionar()).observe(el);
    this.cliques();
    this.tAnt = performance.now(); this.tTotal = 0;
    r.setAnimationLoop(() => this.quadro());
  }

  // ---------------------------------------------------------- construção
  montar() {
    const s = this.scene, g = new THREE.Group(); s.add(g);

    // galpão, piso, estruturas e utilidades: tudo o que é fixo vai para um grupo que depois é fundido por material
    const fixo = new THREE.Group(); g.add(fixo);
    ambiente(fixo); plataforma(fixo);

    // ---- TANQUE TQ-101 (costado translúcido para ver nível e serpentina)
    const tq = new THREE.Group(); g.add(tq);
    // costado em inox: opaco como na fábrica. O Raio-X deixa translúcido para ver nível, serpentina e agitador.
    const costado = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.7, 48, 1, true), M.tanque);
    costado.position.y = BASE + 1.35; costado.renderOrder = 3; costado.castShadow = true; costado.receiveShadow = true; tq.add(costado);
    for (const y of [0, 0.9, 1.8, 2.7]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.018, 10, 48), M.inox); a.rotation.x = Math.PI / 2; a.position.y = BASE + y; tq.add(a); }
    const tampo = esfera(0.5, M.inox); tampo.scale.y = 0.28; tampo.position.y = BASE + 2.7; tq.add(tampo);
    const fundo = esfera(0.5, M.inox); fundo.scale.y = 0.22; fundo.position.y = BASE; tq.add(fundo);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; const p = cil(0.035, BASE + 0.1, M.aco); p.position.set(Math.cos(a) * 0.46, (BASE + 0.1) / 2, Math.sin(a) * 0.46); tq.add(p); const sap = cil(0.07, 0.02, M.aco); sap.position.set(Math.cos(a) * 0.46, 0.09, Math.sin(a) * 0.46); tq.add(sap); }
    // água
    this.agua = new THREE.Mesh(new THREE.CylinderGeometry(0.488, 0.488, 1, 48).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.86, roughness: 0.12, metalness: 0 }));
    this.agua.position.y = BASE; this.agua.renderOrder = 1; tq.add(this.agua);
    this.visor = detalhesTanque(tq);                 // boca de visita, plaqueta, olhais, base e VISOR DE NÍVEL
    // serpentina de vapor
    const helice = new THREE.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => { const t = i / 120, a = t * Math.PI * 2 * 5; return V(Math.cos(a) * 0.36, BASE + 0.72 - t * 0.6, Math.sin(a) * 0.36); }));
    const serp = new THREE.Mesh(new THREE.TubeGeometry(helice, 300, 0.022, 10), M.cobre); tq.add(serp); this.serpentina = serp;
    // agitador
    // motor do agitador M-101: o motor de indução do desenho, montado na vertical (ponta de eixo para baixo)
    this.motorAg = new THREE.Group(); this.motorAg.position.set(0, BASE + 3.19, 0); this.motorAg.rotation.z = -Math.PI / 2; tq.add(this.motorAg);
    const supAg = caixa(0.02, 0.46, 0.26, M.escuro); supAg.position.set(-0.112, BASE + 3.2, 0); tq.add(supAg);
    const peAg = caixa(0.16, 0.02, 0.26, M.escuro); peAg.position.set(-0.04, BASE + 2.975, 0); tq.add(peAg);
    const redutor = cil(0.09, 0.14, M.escuro); redutor.position.y = BASE + 2.9; tq.add(redutor);
    this.agitador = new THREE.Group(); this.agitador.position.y = BASE; tq.add(this.agitador);
    const eixo = cil(0.018, 2.5, M.inox, 12); eixo.position.y = 1.6; this.agitador.add(eixo);
    for (let i = 0; i < 4; i++) { const pa = caixa(0.2, 0.07, 0.012, M.inox); pa.position.set(Math.cos(i * Math.PI / 2) * 0.12, 0.38, Math.sin(i * Math.PI / 2) * 0.12); pa.rotation.y = -i * Math.PI / 2; pa.rotation.x = 0.6; this.agitador.add(pa); }
    // respiro (por onde sai vapor se ferver) e ladrão
    const respiro = cil(0.04, 0.25, M.inox); respiro.position.set(0.28, BASE + 2.9, -0.1); tq.add(respiro);
    const vaporMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
    for (let i = 0; i < 10; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), vaporMat); n.visible = false; tq.add(n); this.anim.vapor.push({ n, t: i / 10 }); }
    const ladrao = [V(-0.5, BASE + 2.6, -0.1), V(-0.72, BASE + 2.6, -0.1), V(-0.72, 0.12, -0.1)]; tubo(ladrao, 0.03, M.inox, tq);
    this.fluxos.ladrao = new Fluxo(ladrao, 0x5db4ff, 8, g, 0.03);
    // chaves de nível
    for (const [nome, y] of [['LSHH-101', 2.35], ['LSLL-101', 0.25]]) {
      const c = caixa(0.1, 0.1, 0.14, M.vermelho); c.position.set(-0.4, BASE + y, -0.42); c.rotation.y = Math.PI / 4; tq.add(c);
      this.rotulos[nome] = this.rotulo(nome, V(-1.0, BASE + y + (y < 1 ? -0.3 : 0.1), -0.5), 'chave');
    }

    // ---- LINHA DE ÁGUA FRIA: FE/FIT-102 → LV-104 → topo do tanque
    const yA = 1.1, ptsAgua = [V(-4.9, yA, 0), V(-1.5, yA, 0), V(-1.5, BASE + 3.2, 0), V(-0.2, BASE + 3.2, 0), V(-0.2, BASE + 2.72, 0)];
    tubo(ptsAgua, 0.05, M.tuboAgua, g);
    this.fluxos.agua = new Fluxo(ptsAgua, 0x6cc4ff, 26, g);
    // placa de orifício entre flanges + tomadas de impulso até o FIT-102
    for (const dx of [-0.03, 0.03]) flange(V(-3.7 + dx, yA, 0), V(1, 0, 0), 0.12, M.aco, g);
    const placa = caixa(0.012, 0.42, 0.06, M.inox); placa.position.set(-3.7, yA + 0.14, 0); g.add(placa);
    for (const dx of [-0.09, 0.09]) tubo([V(-3.7 + dx, yA + 0.05, 0), V(-3.7 + dx, yA + 0.5, 0), V(-3.7 + dx * 0.27, yA + 0.5, 0), V(-3.7 + dx * 0.27, yA + 0.62, 0)], 0.012, M.inox, g);
    const fit = this.inst['FIT-102'] = ld301('FIT-102', 'dp'); fit.position.set(-3.7, yA + 0.62 + 0.59 * ESC, 0); g.add(fit);
    this.rotulos['FIT-102'] = this.rotulo('FIT-102', V(-3.7, yA + 1.1, 0));
    // montagem como no campo: pedestal de 2" com suporte em L e grampo U
    fixo.add(entre(V(-3.7, 0, -0.13), V(-3.7, yA + 0.95, -0.13), 0.03, M.eletro));
    const sapata = caixa(0.2, 0.012, 0.2, M.escuro); sapata.position.set(-3.7, 0.016, -0.13); fixo.add(sapata);
    const sl = caixa(0.13, 0.11, 0.008, M.aco); sl.position.set(-3.7, yA + 0.62 + 0.25 * ESC, -0.045); fixo.add(sl);
    const sl2 = caixa(0.13, 0.008, 0.09, M.aco); sl2.position.set(-3.7, yA + 0.62 + 0.25 * ESC - 0.055, -0.086); fixo.add(sl2);
    const gu = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 6, 14, Math.PI), M.eletro); gu.rotation.x = -Math.PI / 2; gu.position.set(-3.7, yA + 0.62 + 0.25 * ESC, -0.13); fixo.add(gu);
    // válvula de água
    const lv = this.lv = valvulaControle('FY-104', 0x2e8b57); lv.position.set(-2.6, yA, 0); g.add(lv);
    this.inst['FY-104'] = lv.userData.posicionador;
    this.rotulos['FY-104'] = this.rotulo('FY-104', V(-2.6, yA + 1.12, 0));
    // jato de água caindo no tanque
    this.jato = cil(1, 1, new THREE.MeshBasicMaterial({ color: 0x7cc8ff, transparent: true, opacity: 0.7 }), 10); this.jato.castShadow = false; g.add(this.jato);

    // ---- LINHA DE VAPOR: TV-105 → serpentina → purgador → condensado
    const yV = 2.3, ptsVapor = [V(4.6, yV, 0), V(1.25, yV, 0), V(1.25, BASE + 0.72, 0), V(0.36, BASE + 0.72, 0)];
    tubo(ptsVapor, 0.07, M.aluminio, g);                // linha de vapor com isolamento térmico
    this.fluxos.vapor = new Fluxo(ptsVapor, 0xffffff, 22, g, 0.02);
    const ptsCond = [V(0.36, BASE + 0.12, 0.02), V(1.7, BASE + 0.12, 0.02), V(1.7, 0.22, 0.02), V(4.6, 0.22, 0.02)];
    tubo(ptsCond, 0.028, M.condensado, g);
    const purgador = cil(0.08, 0.16, M.escuro); purgador.position.set(1.7, 0.5, 0.02); g.add(purgador);
    this.fluxos.cond = new Fluxo(ptsCond, 0x9fb6c9, 12, g, 0.016);
    const tv = this.tv = valvulaControle('FY-105', 0xc0392b); tv.position.set(2.7, yV, 0); g.add(tv);
    this.inst['FY-105'] = tv.userData.posicionador;
    this.rotulos['FY-105'] = this.rotulo('FY-105', V(2.7, yV + 1.12, 0));

    // ---- LIT-101: LD301 flangeado no fundo do costado (mede a coluna d'água)
    const lit = this.inst['LIT-101'] = ld301('LIT-101', 'nivel'); lit.position.set(0, BASE + 0.07 + 0.33 * ESC, 0.5 + 0.34 * ESC); g.add(lit);
    this.rotulos['LIT-101'] = this.rotulo('LIT-101', V(0, BASE + 0.43, 0.68));

    // ---- TIT-103: TT301 com Pt100 em poço termométrico
    const ang = 0.72, dir = V(Math.sin(ang), 0, Math.cos(ang));
    const poco = entre(dir.clone().multiplyScalar(0.2).setY(BASE + 0.95), dir.clone().multiplyScalar(0.62).setY(BASE + 0.95), 0.022, M.inox); g.add(poco);
    flange(dir.clone().multiplyScalar(0.53).setY(BASE + 0.95), dir, 0.06, M.inox, g);
    const tit = this.inst['TIT-103'] = tt301('TIT-103'); tit.position.copy(dir.clone().multiplyScalar(0.64).setY(BASE + 0.95 + 0.35 * ESC)); tit.rotation.y = ang; g.add(tit);
    this.rotulos['TIT-103'] = this.rotulo('TIT-103', dir.clone().multiplyScalar(0.7).setY(BASE + 1.3));

    // ---- DESCARGA: fundo → bomba B-101 → consumo
    const ptsSuc = [V(0, BASE - 0.1, 0), V(0, 0.32, 0), V(0, 0.32, 1.5), V(0.75, 0.32, 1.5)], ptsRec = [V(1.2, 0.32, 1.5), V(1.2, 0.75, 1.5), V(4.6, 0.75, 1.5)];
    tubo(ptsSuc, 0.05, M.tuboAgua, g); tubo(ptsRec, 0.045, M.tuboAgua, g);
    this.fluxos.saida = new Fluxo([...ptsSuc, ...ptsRec], 0x6cc4ff, 26, g);
    // bomba centrífuga B-101 com o motor de indução do desenho (escala real)
    const bomba = bombaCentrifuga(); bomba.position.set(1.2, 0.32, 1.5); g.add(bomba);
    this.motorB = bomba.userData.motor; this.acoplamento = bomba.userData.acoplamento;
    this.rotulos['B-101'] = this.rotulo('B-101', V(1.6, 0.85, 1.5), 'chave');

    // ---- painel local com sinaleiros
    const pn = painelEletrico(); pn.position.set(-4.55, 0, -1.55); g.add(pn); this.lamp = pn.userData.lamp;

    // ---- estações de válvulas, suportes, eletrocalha, eletrodutos e ar de instrumento
    estacoes(fixo); eletrica(fixo);
    fundir(fixo);                                    // menos chamadas de desenho: roda liso em PC sem placa de vídeo
  }

  /** Carrega o motor de indução (GLB) e cria as três instâncias: bomba, agitador e bancada da vista explodida. */
  async carregarMotores() {
    try {
      this.mB = await criarMotor(); this.motorB.add(this.mB.grupo);
      this.mAg = await criarMotor(); this.motorAg.add(this.mAg.grupo);
      // bancada: o mesmo motor em escala 1,5 para estudar peça por peça
      const b = this.bancada = new THREE.Group(); b.position.set(0.2, 0, 4.9); b.visible = false; this.scene.add(b);
      const tampo = caixa(4.1, 0.05, 0.75, mat(0x6b4f35, 0.05, 0.7)); tampo.position.y = 0.85; b.add(tampo);
      const fundo = caixa(9, 3.8, 0.05, mat(0x242b33, 0, 0.95)); fundo.position.set(0, 1.9, -0.6); fundo.castShadow = false; b.add(fundo);   // painel de fundo: esconde o processo atrás da bancada
      for (const [x, z] of [[-1.9, -0.3], [1.9, -0.3], [-1.9, 0.3], [1.9, 0.3]]) { const pe = caixa(0.06, 0.83, 0.06, M.escuro); pe.position.set(x, 0.415, z); b.add(pe); }
      const m = this.mBancada = await criarMotor(); m.grupo.scale.setScalar(1.5); m.grupo.position.set(-0.75, 0.875 + 0.15, 0); b.add(m.grupo);
      const vistos = new Set();
      for (const peca of m.pecas) {
        const n = peca.userData.numero; if (vistos.has(n)) continue; vistos.add(n);
        // balão numerado como no desenho; o nome fica na legenda do painel
        const d = document.createElement('div'); d.className = 'rot3d peca'; d.textContent = String(n).padStart(2, '0'); d.title = peca.userData.rotulo;
        const o = new CSS2DObject(d); o.position.copy(centroDaPeca(peca)); o.position.y += 0.012 + (n % 2) * 0.02; o.visible = false; peca.add(o);
        o.userData = { numero: n, rotulo: peca.userData.rotulo }; this.rotPecas.push(o);
      }
      // materiais das peças externas do motor (carcaça, tampas, defletora, caixa): entram no Raio-X
      const fora = new Set([1, 10, 14, 16, 20, 25]); this.matsMotor = [...new Set(m.pecas.filter(p => fora.has(p.userData.numero)).map(p => p.material))];
      if (this.emRaioX) this.raioX(true);
      this.aoCarregarMotor?.(this.rotPecas.map(o => ({ numero: o.userData.numero, rotulo: o.userData.rotulo, el: o.element })));
    } catch (e) { console.warn('O modelo 3D do motor não carregou:', e.message); }
  }
  explodirMotor(f) { this.explosao = Math.min(Math.max(f, 0), 1); }
  /** Pintura da carcaça dos instrumentos, conforme as opções do catálogo. */
  pintura(hex) { M.azulSmar.color.set(hex); }

  /** Raio-X: carcaças, célula, corpo das válvulas e carcaça dos motores ficam translúcidos; o interior aparece. */
  raioX(ligado) {
    this.emRaioX = !!ligado;
    for (const m of [...RAIO_X, ...(this.matsMotor || [])]) { m.transparent = !!ligado; m.opacity = ligado ? 0.2 : 1; m.depthWrite = !ligado; m.needsUpdate = true; }
  }

  /** Imagem: 'alta' (sombras, resolução cheia) · 'leve' (sem sombras) · 'auto' (começa em alta e alivia se ficar lento). */
  definirImagem(modo) {
    this.imagem = modo; this.fps.lento = 0;
    const leve = modo === 'leve';
    this.sol.castShadow = !leve; this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(leve ? 1 : Math.min(window.devicePixelRatio, 2)); this.redimensionar();
  }
  definirPlaqueta(tag, aberta) { const o = this.inst[tag]; if (o) o.userData.ajuste.aberta = !!aberta; }

  rotulo(tag, pos, classe = '') {
    const d = document.createElement('div'); d.className = `rot3d ${classe}`; d.innerHTML = `<b>${tag}</b><span></span>`;
    d.addEventListener('pointerdown', e => { e.stopPropagation(); if (this.inst[tag]) this.aoSelecionar(tag); });
    const o = new CSS2DObject(d); o.position.copy(pos); this.scene.add(o);
    return { d, valor: d.querySelector('span') };
  }

  // ---------------------------------------------------------- interação
  cliques() {
    const ray = new THREE.Raycaster(), p = new THREE.Vector2(); let ini = null;
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', e => { ini = [e.clientX, e.clientY]; });
    dom.addEventListener('pointerup', e => {
      if (!ini || Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 5) return;
      const r = dom.getBoundingClientRect();
      p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(p, this.camera);
      const visivel = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      for (const hit of ray.intersectObjects(Object.values(this.inst), true)) {
        if (!visivel(hit.object)) continue;
        let o = hit.object, acao = null;
        while (o && !o.userData.tag) { acao = acao || o.userData.acao; o = o.parent; }
        if (!o) continue;
        // 1º clique seleciona o instrumento; com ele selecionado, plaqueta / orifícios / chave respondem
        if (acao && o.userData.tag === this.selecionado) this.aoAcao(o.userData.tag, acao); else this.aoSelecionar(o.userData.tag);
        return;
      }
    });
  }

  /** Câmera de trabalho no instrumento: mostra o visor e o topo (plaqueta e orifícios Z/S). */
  vistaInstrumento(tag) {
    const o = this.inst[tag]; if (!o) return;
    o.updateWorldMatrix(true, false);
    const p = o.getWorldPosition(new THREE.Vector3()), q = o.getWorldQuaternion(new THREE.Quaternion());
    this.alvoCam = { pos: p.clone().add(V(0.16, 0.27, 0.56).applyQuaternion(q)), alvo: p.clone().add(V(0, 0.02, 0)) };
  }

  vista(nome, imediato = false) {
    if (this.bancada) this.bancada.visible = nome === 'motor';
    this.r2d.domElement.classList.toggle('modo-motor', nome === 'motor');
    if (this.inst[nome]) return this.vistaInstrumento(nome);
    const v = {
      geral: [[1.6, 4.0, 11.4], [-0.1, 1.9, -0.2]], tanque: [[2.6, 2.6, 5.2], [0, 1.9, 0]], vazao: [[-3.5, 2.3, 4.4], [-3.15, 1.6, 0]],
      vapor: [[3.1, 3.2, 4.0], [2.5, 2.5, 0]], bomba: [[2.3, 1.0, 3.3], [1.3, 0.4, 1.5]], motor: [[0.2, 2.3, 9.4], [0.2, 1.85, 4.9]], topo: [[0, 13, 2.2], [0, 0, 0.6]],
      'LIT-101': [[1.3, 1.5, 3.5], [0, 0.95, 0.8]], 'FIT-102': [[-3.1, 2.6, 3.4], [-3.7, 1.75, 0]], 'TIT-103': [[1.9, 2.3, 3.0], [0.45, 1.8, 0.5]],
      'FY-104': [[-2.0, 2.4, 3.7], [-2.6, 1.55, 0.1]], 'FY-105': [[3.3, 3.6, 3.7], [2.7, 2.75, 0.1]],
    }[nome];
    if (!v) return;
    this.alvoCam = { pos: V(...v[0]), alvo: V(...v[1]) };
    if (imediato) { this.camera.position.copy(this.alvoCam.pos); this.ctrl.target.copy(this.alvoCam.alvo); this.alvoCam = null; }
  }

  mostrarRotulos(v) { this.r2d.domElement.style.display = v ? '' : 'none'; }
  redimensionar() {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 600;
    this.renderer.setSize(w, h); this.r2d.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------- animação
  atualizar(e) { this.estado = e; }

  quadro() {
    if (this.parado) return;
    const agora = performance.now(), dt = Math.min((agora - this.tAnt) / 1000, 0.1), e = this.estado;
    this.tAnt = agora; this.tTotal += dt;
    const t = this.tTotal;
    // modo automático: se ficar abaixo de ~24 quadros por segundo por 3 s, passa para a imagem leve (uma vez)
    if (this.imagem === 'auto') {
      this.fps.t += dt; this.fps.n++;
      if (this.fps.t >= 1) { this.fps.lento = this.fps.n / this.fps.t < 24 ? this.fps.lento + 1 : 0; this.fps.t = 0; this.fps.n = 0;
        if (this.fps.lento >= 3) { this.definirImagem('leve'); this.aoAviso?.('Imagem leve ligada automaticamente: o computador estava abaixo de 24 quadros por segundo.'); } }
    }
    if (this.alvoCam) {
      this.camera.position.lerp(this.alvoCam.pos, 0.09); this.ctrl.target.lerp(this.alvoCam.alvo, 0.09);
      if (this.camera.position.distanceTo(this.alvoCam.pos) < 0.02) this.alvoCam = null;
    }
    if (e) {
      const p = e.planta;
      // água: altura e cor (azul frio → alaranjado quente)
      this.agua.scale.y = Math.max(p.h, 0.002); this.agua.visible = p.h > 0.004;
      this.visor.coluna.scale.y = Math.max(Math.min(p.h, 2.5), 0.002);          // visor de nível: vasos comunicantes com o tanque
      this.agua.material.color.setHSL(0.585 - 0.52 * Math.min(Math.max((p.T - 25) / 70, 0), 1), 0.85, 0.42);
      this.serpentina.material.emissive.setRGB(Math.min(p.kw / 600, 1) * 0.5, 0.05 * Math.min(p.kw / 600, 1), 0);
      // válvulas
      this.lv.userData.mover(e.inst['FY-104'].pos / 100); this.tv.userData.mover(e.inst['FY-105'].pos / 100);
      // jato de entrada
      const topo = BASE + 2.72, sup = BASE + p.h, alt = Math.max(topo - sup, 0.01);
      this.jato.visible = p.qin > 0.2; this.jato.scale.set(0.012 + 0.03 * Math.sqrt(p.qin / 20), alt, 0.012 + 0.03 * Math.sqrt(p.qin / 20)); this.jato.position.set(-0.2, sup + alt / 2, 0);
      // partículas de vazão
      this.fluxos.agua.atualizar(dt, p.qin / 20 * 2.4);
      this.fluxos.saida.atualizar(dt, p.qout / 14 * 2.2);
      this.fluxos.vapor.atualizar(dt, e.inst['FY-105'].pos / 100 * 3.2);
      this.fluxos.cond.atualizar(dt, p.kw / 600 * 0.9);
      this.fluxos.ladrao.atualizar(dt, p.transbordo ? 2 : 0);
      // motores
      if (e.do.AGITADOR_M101) { this.agitador.rotation.y -= dt * 7; this.angAg += dt * 22; }
      if (e.do.BOMBA_B101) { this.acoplamento.rotation.x += dt * 30; this.angB += dt * 30; }
      this.mB?.girar(-this.angB); this.mAg?.girar(this.angAg);
      // vapor no respiro quando a água ferve
      for (const v of this.anim.vapor) {
        v.n.visible = p.fervendo || p.T > 92;
        if (!v.n.visible) continue;
        v.t = (v.t + dt * 0.5) % 1;
        v.n.position.set(0.28 + Math.sin(v.t * 9 + t) * 0.05 * v.t, BASE + 3.05 + v.t * 0.9, -0.1); v.n.scale.setScalar(0.5 + v.t * 1.6);
      }
      // sinaleiros
      const pisca = Math.floor(t * 3) % 2;
      this.lamp.LAMP_OPERACAO.material.emissiveIntensity = e.do.LAMP_OPERACAO ? 2.2 : 0;
      this.lamp.LAMP_ALARME.material.emissiveIntensity = e.do.LAMP_ALARME && pisca ? 2.5 : 0;
      this.lamp.BOMBA_B101.material.emissiveIntensity = e.do.BOMBA_B101 ? 2.2 : 0;
      this.lamp.SIRENE.material.emissiveIntensity = e.do.SIRENE && pisca ? 3 : 0;
      // LCDs e rótulos
      for (const [tag, o] of Object.entries(this.inst)) {
        const i = e.inst[tag]; desenharLcd(o.userData.lcd, i.lcd);
        const r = this.rotulos[tag];
        if (o.userData.diafragma) o.userData.diafragma.position.x = (Math.min(Math.max(i.pct, 0), 100) / 100 - 0.5) * 0.02;   // o diafragma sensor deflete com a pressão
        r.valor.textContent = `${i.mA.toFixed(2)} mA`;
        r.d.classList.toggle('falha', i.mA <= 3.65 || i.mA >= 20.95);
        r.d.classList.toggle('sel', tag === this.selecionado);
        // plaqueta gira para descobrir os orifícios; a chave magnética fica no orifício onde foi colocada
        const aj = o.userData.ajuste;
        aj.pivo.rotation.y += ((aj.aberta ? 2.0 : 0) - aj.pivo.rotation.y) * Math.min(1, dt * 8);
        if (i.chave && aj.aberta) {
          if (!aj.chave.visible) aj.chave.position.y = 0.17;
          aj.chave.visible = true; aj.chave.position.x = aj.furos[i.chave];
          aj.chave.position.y += (0.094 - aj.chave.position.y) * Math.min(1, dt * 10);
        } else aj.chave.visible = false;
      }
      this.rotulos['LSHH-101'].d.classList.toggle('falha', p.lshh); this.rotulos['LSHH-101'].valor.textContent = p.lshh ? 'ATUADA' : '';
      this.rotulos['LSLL-101'].d.classList.toggle('falha', p.lsll); this.rotulos['LSLL-101'].valor.textContent = p.lsll ? 'ATUADA' : '';
      this.rotulos['B-101'].valor.textContent = e.do.BOMBA_B101 ? `${p.qout.toFixed(1)} m³/h` : 'parada';
    }
    // bancada do motor: vista explodida suave e etiquetas das peças
    if (this.mBancada && this.bancada.visible) {
      this.explAtual = (this.explAtual || 0) + (this.explosao - (this.explAtual || 0)) * Math.min(1, dt * 5);
      this.mBancada.explodir(this.explAtual);
      if (this.girarBancada && this.explAtual < 0.02) { this.angBancada = (this.angBancada || 0) + dt * 6; this.mBancada.girar(this.angBancada); }
      for (const r of this.rotPecas) r.visible = this.explAtual > 0.6 && this.mostrarPecas !== false;
    } else if (this.rotPecas.length && this.rotPecas[0].visible) for (const r of this.rotPecas) r.visible = false;
    this.ctrl.update();
    this.renderer.render(this.scene, this.camera);
    this.r2d.render(this.scene, this.camera);
  }
}
