// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra a MESMA célula de paletização do TBEN-L-SIM, ao vivo.
// (Módulo da skill realidade-virtual-simuladores, que saiu do Yaskawa GP25 e ganhou interação no Smar 4–20 mA.)
// - a cena é a de cena3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, botões do olhar);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - INTERAÇÃO (pedido do Samuel para este simulador): no painel de operação, Partir, Parar, Rearmar e a Emergência; na fechadora, a chave de produção
//   (chegada de caixas); no TBEN-L, tirar e recolocar o cabo de cada porta. Só isso é comandado daqui, por /api/vr/comando, e só enquanto a tela do PC permitir.
import * as THREE from 'three';
import { criarCena } from './cena3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // painel: começa oculto (pedido do Samuel); comando: escolhido antes de entrar
try { Object.assign(cfg, JSON.parse(localStorage.getItem('tbenvr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('tbenvr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
const cena = criarCena($('#cenaVR'), {}, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
const { cena: mundo3, renderer, paraThree } = cena.tres;
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02, 90), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02, 90);
camE.position.x = -0.032; camD.position.x = 0.032; cabeca.add(camE, camD, camMono);            // 64 mm entre os olhos
const tam = new THREE.Vector2(); let tamAnt = '';
function ajustaCameras() {
  renderer.getSize(tam); const w = tam.x, h = tam.y, fov = cfg.fov || fovAuto();
  let desl = 0; if (CELULAR) { const quarto = Math.max(w, h) * 25.4 / 160 / 4; desl = lim((quarto - cfg.lentes / 2) / quarto, -0.4, 0.4); }
  for (const [cam, lado] of [[camE, -1], [camD, 1]]) { cam.fov = fov; cam.aspect = (w / 2) / h; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = lado * desl; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  camMono.aspect = w / h; camMono.updateProjectionMatrix();
}

// ---------------------------------------------------------------- cabeça: giroscópio do celular (ou o mouse, no computador)
const zee = new THREE.Vector3(0, 0, 1), eul = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const qGiro = new THREE.Quaternion(), frente = new THREE.Vector3(); let temGiro = false, orientFixa = null, recentrarNoGiro = false, olharYaw = 0, olharPitch = 0;
function aoGirar(e) {
  if (e.alpha === null || e.alpha === undefined) return;
  const or = (orientFixa !== null ? orientFixa : (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (window.orientation || 0))) * D2R;
  eul.set(e.beta * D2R, e.alpha * D2R, -e.gamma * D2R, 'YXZ'); qGiro.setFromEuler(eul); qGiro.multiply(q1); qGiro.multiply(q0.setFromAxisAngle(zee, -or));
  if (!temGiro) { temGiro = true; cabeca.quaternion.copy(qGiro); st('#stGiro', 'ok', 'Giroscópio funcionando'); }
  if (recentrarNoGiro) { recentrarNoGiro = false; cabeca.quaternion.copy(qGiro); irPonto(pontoAt, true); if (modo) dicaEntrada(); }
}
window.addEventListener('deviceorientation', aoGirar);
/** para onde a cabeça aponta, dentro do corpo: guinada (rad, 0 = -Z) e inclinação (rad, + para cima) */
function olhar() { frente.set(0, 0, -1).applyQuaternion(cabeca.quaternion); return { yaw: Math.atan2(-frente.x, -frente.z), pitch: Math.asin(lim(frente.y, -1, 1)) }; }
const difAng = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
{ let arr = null; const el = $('#cenaVR');                                       // sem giroscópio: arrastar para olhar
  el.addEventListener('pointerdown', (e) => { arr = [e.clientX, e.clientY]; if (modo) mostraBarra(); });
  window.addEventListener('pointermove', (e) => { if (!arr || temGiro) return; olharYaw += (e.clientX - arr[0]) * 0.005; olharPitch = lim(olharPitch + (e.clientY - arr[1]) * 0.005, -1.4, 1.4); arr = [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', () => { arr = null; }); }

// ---------------------------------------------------------------- pontos de observação: [x, z] em metros da cena (o elevador fica em x = -1,4; z = 1,0; a frente da célula é +z)
// alt = altura dos olhos quando não é a do chão (passarela, ou um pouco abaixada diante do painel e do módulo).
// inst = equipamento em que a pessoa pode mexer daquele ponto (os botões do olhar aparecem ao lado dele).
const PONTOS = [
  { nome: 'Visão geral da célula', pos: [1.1, 4.3], olha: [-2.6, 0.5] },
  { nome: 'Painel de operação', pos: [-3.0, 1.13], olha: [-3.0, 0.4], alt: 1.6, inst: 'painel' },
  { nome: 'Remoto TBEN-L e hub K1', pos: [-2.3, -0.78], olha: [-3.0, -0.78], alt: 1.55, inst: 'tben' },
  { nome: 'Fim da esteira e empurrador', pos: [0.4, 0.1], olha: [-1.4, 0.15] },
  { nome: 'Elevador e saída de pallets', pos: [0.6, 3.1], olha: [-1.4, 1.5] },
  { nome: 'Fechadora de caixas (entrada)', pos: [-6.55, 1.16], olha: [-6.55, 0.4], alt: 1.55, inst: 'fechadora' },
  { nome: 'Painel elétrico e cabo de rede', pos: [-1.55, -2.3], olha: [-3.0, -3.7] },
  { nome: 'Do alto (passarela)', pos: [2.5, 6.6], olha: [-2.5, 0.5], alt: 4.8, baixo: -0.45 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;
function encarar(alvo3) { const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  agir.chegou = true;                                                              // o que estiver na mira ao chegar não conta: só vale depois que o olhar sai e volta
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'sinais', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyX: 'sinais', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'agir', j: 'recentrar', i: 'pontoAnt', k: 'sinais' };
window.addEventListener('keydown', (e) => {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  diagCtl(`tecla "${e.key}" (${e.code})`);
  if (cfg.icade) { const k = (e.key || '').toLowerCase(); if (ICADE[k]) ic[ICADE[k][0]] = ICADE[k][1]; else if (ICADE_BOTAO[k]) acao(ICADE_BOTAO[k]); e.preventDefault(); return; }
  if (!e.repeat && ACAO_TECLA[e.code] && modo) acao(ACAO_TECLA[e.code]);
  teclas.add(e.code); if (modo && /^Arrow|Space/.test(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => teclas.delete(e.code));
window.addEventListener('gamepadconnected', (e) => diagCtl(`controle "${e.gamepad.id}" ligado`));
function diagCtl(t) { if (t === ultCtl) return; ultCtl = t; st('#stCtl', 'ok', 'Controle respondendo'); const d = $('#diagCtl'); if (d) d.textContent = 'Último sinal do controle: ' + t; }
function lerControle() {
  let fy = 0, fx = 0, correr = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || !!ic.correr; const ap = [];
  let gps = []; try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* bloqueado fora de HTTPS */ }
  for (const g of gps) { if (!g) continue;
    const ax = g.axes || []; for (const [ix, iy] of [[0, 1], [2, 3]]) { const x = ax[ix] || 0, y = ax[iy] || 0; if (Math.abs(y) > 0.25 && Math.abs(y) <= 1) fy -= y; if (Math.abs(x) > 0.25 && Math.abs(x) <= 1) fx += x; if (Math.abs(x) > 0.5 || Math.abs(y) > 0.5) diagCtl(`joystick do "${g.id}" (eixos ${ix} e ${iy})`); }
    (g.buttons || []).forEach((b, i) => { const p = b.pressed || b.value > 0.5, k = g.index + ':' + i;
      if (p && (i === 5 || i === 7)) correr = true; if (p && i === 12) fy += 1; if (p && i === 13) fy -= 1; if (p && i === 14) fx -= 1; if (p && i === 15) fx += 1;
      if (p && !botAnt[k]) { diagCtl(`botão ${i} do "${g.id}"`); if (![5, 7, 12, 13, 14, 15].includes(i)) ap.push(ACAO_BOTAO[i] || 'ponto'); } botAnt[k] = p; }); }
  if (teclas.has('ArrowUp') || teclas.has('KeyW')) fy += 1; if (teclas.has('ArrowDown') || teclas.has('KeyS')) fy -= 1;
  if (teclas.has('ArrowLeft') || teclas.has('KeyA')) fx -= 1; if (teclas.has('ArrowRight') || teclas.has('KeyD')) fx += 1;
  fy += ic.f - ic.t; fx += ic.d - ic.e;
  return { fy: lim(fy, -1, 1), fx: lim(fx, -1, 1), correr, ap };
}
let comPainel = !!cfg.painel, comEtiquetas = true, comSinais = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // Sinais IO-Link: o recurso deste processo. Os cabos das 8 portas acendem na cor do estado da porta e o brilho corre (troca cíclica de dados).
  else if (a === 'sinais') { comSinais = !comSinais; cena.sinais(comSinais); aviso(comSinais ? 'Sinais IO-Link: verde = OPERATE, amarelo = partindo, vermelho = erro' : 'Sinais IO-Link desligados'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([-1.4, 1.0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o elevador está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
const GALPAO = { x0: -9.6, x1: 5.6, z0: -4.1, z1: 8.1 };                          // até onde dá para andar: paredes em x = -10 e 6, z = -4,5 e 8,5 (metros da cena, com folga)
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;
  if (Math.abs(fy) > 0.05) {
    if (p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    rig.position.x = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1); rig.position.z = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1); pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);
const LADO_PAINEL = 0.72;
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// etiquetas presas à cena (de longe): o módulo, o elevador, a esteira de entrada e a torre
const ETQ = { tben: [etiqueta(0.72), [-2.95, 1.72, -0.78]], elev: [etiqueta(0.72), [-1.4, 3.35, 1.0]], c1: [etiqueta(0.62), [-4.2, 1.95, 0]], torre: [etiqueta(0.5), [-0.2, 2.2, -0.8]] };
for (const [o, p] of Object.values(ETQ)) o.s.position.copy(paraThree([p[0], p[2], p[1]]));

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Olhar um botão por 1,1 s escolhe.
const MENU = [
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['sinais', () => (comSinais ? 'Sinais IO-Link: ligados' : 'Sinais IO-Link'), 1, -1]];
const MENU_ELEV = -62 * D2R, MENU_R = 1.15, MENU_LARG = 0.34, MENU_ALT = 0.143, MENU_DX = 0.37, MENU_DY = 0.125, MENU_ABRE = -55 * D2R, MENU_FECHA = -42 * D2R, MENU_TEMPO = 1.1;
const menu = { on: false, op: 0, foco: -1, t: 0, armado: true, g: new THREE.Group(), bt: [] }; rig.add(menu.g);
{ const se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);
  for (const [id, txt, col, fil] of MENU) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(MENU_LARG, MENU_ALT), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.visible = false;
    const x = col * MENU_DX, y = fil * MENU_DY; m.position.set(x, MENU_R * se + y * ce, -MENU_R * ce + y * se); m.rotation.set(MENU_ELEV, 0, 0, 'YXZ'); menu.g.add(m); menu.bt.push({ id, txt, x, y, c, t, m, ass: '' }); } }
const mira = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.011, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); mira.position.z = -0.9; mira.renderOrder = 1004; mira.visible = false; cabeca.add(mira);
function desenhaBotao(b, foco, prog, cor) { const ass = b.txt() + foco + Math.round(prog * 12) + (cor || ''); if (ass === b.ass) return; b.ass = ass; const g = b.c.getContext('2d'); g.clearRect(0, 0, 400, 168);
  g.fillStyle = foco ? 'rgba(10,95,180,.96)' : cor || 'rgba(14,18,22,.9)'; caixa(g, 4, 4, 392, 160, 22); g.fill(); g.lineWidth = 5; g.strokeStyle = foco ? '#cfe6ff' : '#5c6b78'; caixa(g, 4, 4, 392, 160, 22); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 46; g.font = `700 ${f}px system-ui, Arial`; while (g.measureText(b.txt()).width > 356 && f > 24) { f -= 2; g.font = `700 ${f}px system-ui, Arial`; } g.fillText(b.txt(), 200, 74);
  g.fillStyle = 'rgba(255,255,255,.22)'; caixa(g, 34, 124, 332, 16, 8); g.fill(); if (prog > 0) { g.fillStyle = '#7dffa0'; caixa(g, 34, 124, Math.max(16, 332 * prog), 16, 8); g.fill(); } g.textAlign = 'left'; b.t.needsUpdate = true; }
function miraNoMenu(o) { const y = difAng(o.yaw, menu.g.rotation.y), cp = Math.cos(o.pitch), v = [-Math.sin(y) * cp, Math.sin(o.pitch), -Math.cos(y) * cp], se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);
  const k = v[1] * se - v[2] * ce; if (k < 0.3) return -1; const t = MENU_R / k, lx = v[0] * t, ly = (v[1] * t - MENU_R * se) * ce + (v[2] * t + MENU_R * ce) * se;
  return menu.bt.findIndex((b) => Math.abs(lx - b.x) < MENU_LARG / 2 && Math.abs(ly - b.y) < MENU_ALT / 2); }
function menuDoOlhar(dt) {
  const o = olhar(); let abriu = false;
  if (!modo || cfg.comando !== 'olhar') menu.on = false; else if (!menu.on && o.pitch < MENU_ABRE) { menu.on = abriu = true; menu.g.rotation.y = o.yaw; } else if (menu.on && o.pitch > MENU_FECHA) menu.on = false;
  menu.op += ((menu.on ? 1 : 0) - menu.op) * Math.min(1, 10 * dt); menu.g.position.y = cabeca.position.y; mira.visible = menu.on;
  const foco = menu.on ? miraNoMenu(o) : -1;
  if (abriu) { menu.foco = foco; menu.t = 0; menu.armado = false; }
  else if (foco !== menu.foco) { menu.foco = foco; menu.t = 0; menu.armado = true; } else if (foco >= 0 && menu.armado) { menu.t += dt; if (menu.t >= MENU_TEMPO) { menu.armado = false; menu.t = 0; acao(menu.bt[foco].id); } }
  menu.bt.forEach((b, i) => { b.m.visible = menu.op > 0.02; b.m.material.opacity = menu.op; if (b.m.visible) desenhaBotao(b, i === foco, i === foco && menu.armado ? menu.t / MENU_TEMPO : 0); });
}
const tgDica = etiqueta(1.5); let tDicaFim = 0;
function dicaNaFrente(txt, seg = 9) { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, '#5a3fc0'); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9, rig.position.y + cabeca.position.y - 0.28, rig.position.z - Math.cos(h) * 1.9); tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002; tDicaFim = performance.now() + seg * 1000; }

const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para os seus pés: aparece o menu' : 'Joystick anda · botão A troca de ponto');
const headPos = new THREE.Vector3(), headDir = new THREE.Vector3();
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: ((pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (comSinais ? ' · Sinais IO-Link' : '')).slice(0, 60), comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const ESTADO_PORTA = { OPERATE: 'OPERATE', STARTUP: 'partindo', PREOPERATE: 'partindo', SEM_DEVICE: 'sem device', ERRO_VALIDACAO: 'erro de validação', CURTO: 'curto em L+', DESATIVADA: 'desativada' };
const COR_PORTA = { OPERATE: '#37e06a', STARTUP: '#ffc21a', PREOPERATE: '#ffc21a', SEM_DEVICE: '#ff5a4e', ERRO_VALIDACAO: '#ff5a4e', CURTO: '#ff5a4e', DESATIVADA: '#7f8c98' };
const NOME_PORTA = ['C1 esteira de entrada', 'B1 laser da caixa', 'Y1 válvulas', 'K1 hub de entradas', 'M1 inversor', 'B2 laser do elevador', 'C2 saída de pallets', 'H1 torre'];
/** o estado da célula, como a tela do PC mostra no quadro do canto */
function estadoCelula(e) {
  if (e.mode === 'demo' && e.plc) return { PARADO: ['PARADO', '#b38600'], AUTO: ['AUTOMÁTICO', '#1c8a3a'], FALHA: ['FALHA', '#c8281e'], 'EMERGÊNCIA': ['EMERGÊNCIA', '#c8281e'] }[e.plc.state] || [e.plc.state, '#55606b'];
  if (e.mode === 'manual') return ['MANUAL', '#2c67a8'];
  return e.pn && e.pn.ar ? ['CODESYS', '#1c8a3a'] : ['AGUARDANDO CLP', '#b38600'];
}
function rede(e) { if (!e.pn) return 'Demonstração (sem rede)'; return (e.pn.proto || 'Rede') + (e.pn.ar ? ' conectado' : ' aguardando o CLP'); }
const dentroDaArea = (p) => (p.x > -2.1 && p.x < -0.7 && p.z > 0.4 && p.z < 1.6) || (p.x > -1.95 && p.x < -0.85 && p.z > 1.6 && p.z < 4.8);
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, e = R, w = e.world, est = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : estadoCelula(e);
  const ruins = e.ports.map((p, i) => [i, p]).filter(([, p]) => p.state !== 'OPERATE' && p.state !== 'DESATIVADA');
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (dentroDaArea(headPos)) { msg = 'Você está na área do elevador: numa célula real, só com a máquina bloqueada.'; corMsg = '#ff9d94'; }
  else if (e.plc && e.plc.msg) { msg = e.plc.msg; corMsg = '#ff9d94'; }
  else if (!e.vrInterage) msg = 'Interação desligada na tela do PC: você só observa.';
  const passo = e.mode === 'demo' && e.plc ? (e.plc.state === 'AUTO' ? e.plc.step : e.plc.state === 'PARADO' ? 'Pressione Partir no painel de operação' : 'Corrija a causa e pressione Rearmar') : '';
  const portas = ruins.length ? ruins.slice(0, 3).map(([i, p]) => `X${i} ${ESTADO_PORTA[p.state] || p.state}`).join(' · ') : '8 de 8 portas em OPERATE';
  const lin = [passo, `Caixas no pallet: ${w.count} de 12 · camada ${Math.min(3, Math.floor(w.count / 4) + 1)} de 3`, `Elevador: ${Math.round(w.platY * 1000)} mm · pallets prontos ${w.done} · perdidas ${w.lost}`, `IO-Link: ${portas}`];
  const ass = [est[0], rede(e), lin.join('|'), msg, pontoLivre ? '' : pontoAt, comPainel, ruins.length].join('~');
  // etiquetas presas à cena: somem no equipamento em que a pessoa está mexendo (ali aparecem o visor ampliado e os botões do olhar)
  const vis = (k) => comEtiquetas && !!modo && agir.inst !== k;
  ETQ.tben[0].s.visible = vis('tben'); ETQ.tben[0].por(`TBEN-L · ${e.pn ? (e.pn.ar ? e.pn.proto + ' OK' : 'aguardando CLP') : 'demonstração'} · ${8 - ruins.length}/8 OPERATE`, ruins.length ? '#c8281e' : '#0a5fb4');
  ETQ.elev[0].s.visible = vis('elev'); { const s4 = e.io.IN[4] || [], v = s4.length > 3 ? (s4[2] << 8) | s4[3] : 0; ETQ.elev[0].por(`Elevador M1 · ${Math.round(w.platY * 1000)} mm · ${v} mm/s`); }
  ETQ.c1[0].s.visible = vis('c1'); { const s0 = e.io.IN[0] || []; ETQ.c1[0].por(`Esteira C1 · ${s0[0] & 1 ? (s0[1] || 0) + ' %' : 'parada'} · caixa ${Math.round(e.boxH * 1000)} mm`); }
  ETQ.torre[0].s.visible = vis('torre'); ETQ.torre[0].por(`Torre H1 · ${['apagada', 'verde', 'amarela', 'verde e amarela', 'vermelha'][w.lamps & 7] || 'vermelha'}${w.lamps & 8 ? ' + sirene' : ''}`, w.lamps & 4 ? '#c8281e' : '#0a5fb4');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 40px system-ui, Arial'; const wd = g.measureText(txt).width + 34; g.fillStyle = cor; caixa(g, x, 26, wd, 64, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 17, 59); x += wd + 12; };
  chip('TBEN-L', '#0a5fb4'); chip(est[0], est[1]); chip(rede(e), e.pn && e.pn.ar ? '#1c8a3a' : '#55606b');
  lin.forEach((l, k) => { g.font = (k === 0 ? '600 ' : '500 ') + '42px system-ui, Arial'; g.fillStyle = k === 3 && ruins.length ? '#ff9d94' : '#e8edf0'; let t2 = l; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === l ? t2 : t2 + '…', 32, 146 + k * 70); });
  if (msg) { g.font = '600 34px system-ui, Arial'; g.fillStyle = corMsg; let t2 = msg; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === msg ? t2 : t2 + '…', 32, 456); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, 32, 556);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- INTERAÇÃO: painel de operação, chave da fechadora e cabos do TBEN-L
// Perto de um desses equipamentos aparecem, ao lado dele, um visor ampliado (no meio, não aciona nada) e os botões do olhar em volta.
// Ficar olhando 0,9 s aciona (0,5 s para desfazer: recolocar um cabo, soltar a emergência). Pelo controle, o botão C aciona na hora.
// A EMERGÊNCIA é o próprio cogumelo do painel: o alvo é a peça da cena.
const T_AGIR = 0.9, T_DESFAZ = 0.5, BT_L = 0.14, BT_A = 0.0588;
const agir = { inst: '', foco: '', t: 0, armado: true, txt: '', alvos: [], chegou: false };
const ALCANCE = { painel: 1.3, fechadora: 1.3, tben: 1.15 };
/** visor ampliado (sprite com canvas próprio) */
function visorAmpliado(lg, al) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * al / lg); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, toneMapped: false, fog: false, depthTest: false, depthWrite: false })); s.scale.set(lg, al, 1); s.renderOrder = 1001; s.visible = false; mundo3.add(s); return { s, c, t, ass: '' }; }
const lupa = { painel: visorAmpliado(0.24, 0.12), fechadora: visorAmpliado(0.24, 0.1), tben: visorAmpliado(0.22, 0.27) };
function desenhaLupa(k, e) {
  const L = lupa[k], g = L.c.getContext('2d'), W = L.c.width, H = L.c.height; let ass;
  if (k === 'painel') { const est = estadoCelula(e); ass = est.join() + e.estop; if (ass === L.ass) return; L.ass = ass; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(12,16,20,.92)'; caixa(g, 4, 4, W - 8, H - 8, 22); g.fill(); g.fillStyle = est[1]; caixa(g, 24, 30, W - 48, 100, 16); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 54px system-ui, Arial'; g.fillText(est[0], W / 2, 82); g.font = '500 34px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(e.estop ? 'Emergência pressionada' : 'Célula de paletização', W / 2, 196); }
  else if (k === 'fechadora') { ass = String(e.feed); if (ass === L.ass) return; L.ass = ass; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(12,16,20,.92)'; caixa(g, 4, 4, W - 8, H - 8, 22); g.fill(); g.fillStyle = e.feed ? '#1c8a3a' : '#55606b'; caixa(g, 24, 26, W - 48, 90, 16); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 46px system-ui, Arial'; g.fillText(e.feed ? 'EM PRODUÇÃO' : 'PARADA', W / 2, 72); g.font = '500 30px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(e.feed ? 'caixas chegando na C1' : 'sem caixas novas', W / 2, 166); }
  else { ass = e.ports.map((p) => p.state).join() + (e.pn ? e.pn.ar : ''); if (ass === L.ass) return; L.ass = ass; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(12,16,20,.94)'; caixa(g, 4, 4, W - 8, H - 8, 22); g.fill(); g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = '700 34px system-ui, Arial'; g.fillStyle = '#fff'; g.fillText('TBEN-L · portas', 24, 40);
    e.ports.forEach((p, i) => { const y = 92 + i * 59, cor = COR_PORTA[p.state] || '#7f8c98'; g.fillStyle = cor; g.beginPath(); g.arc(36, y, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 32px system-ui, Arial'; g.fillText('X' + i, 60, y); g.font = '500 28px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(ESTADO_PORTA[p.state] || p.state, 118, y); }); }
  L.t.needsUpdate = true;
}
const btOlhar = Array.from({ length: 8 }, () => { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.scale.set(BT_L, BT_A, 1); m.renderOrder = 1001; m.visible = false; mundo3.add(m);
  return { c, t, m, ass: '', txt: () => '' }; });
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vDir = new THREE.Vector3(), vLado = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
function mandaComando(d, bom) {
  fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json())
    .then((r) => { if (r.ok) { if (bom) aviso(bom, true); } else dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); }).catch(() => dicaNaFrente('Sem ligação com o simulador.', 5));
}
// onde fica o conjunto (visor + botões) de cada equipamento: [para a direita de quem olha, para cima, para perto de quem olha], em metros a partir do ponto do equipamento
const ONDE = { painel: [0, 0.3, 0.12], fechadora: [0, 0.3, 0.1], tben: [0, 0.32, 0.14] };
/** monta os alvos do olhar deste quadro: [{ id, pos, meiaL, meiaA, tempo, txt, fazer() }] */
function alvosDoOlhar() {
  const l = [], e = R; agir.inst = ''; if (!e || !e.vrInterage || !modo) return l;
  const A = cena.alvos;
  let perto = '', dMin = 99; for (const k of ['painel', 'fechadora', 'tben']) { A[k].getWorldPosition(vA); const d = vA.distanceTo(headPos); if (d < ALCANCE[k] && d < dMin) { dMin = d; perto = k; } }
  if (!perto) return l;
  agir.inst = perto; A[perto].getWorldPosition(vA);
  vDir.copy(vA).sub(headPos).setY(0).normalize(); vLado.crossVectors(vDir, vCima).normalize();
  const [ox, oy, oz] = ONDE[perto]; vA.addScaledVector(vLado, ox).addScaledVector(vCima, oy).addScaledVector(vDir, -oz);
  lupa[perto].s.position.copy(vA); desenhaLupa(perto, e);
  const defs = [];
  if (perto === 'painel') {
    defs.push(['partir', -0.19, 0.03, () => 'Partir', '#1c7a3a', () => mandaComando({ tipo: 'botao', nome: 'start' }, 'Botão PARTIR apertado')]);
    defs.push(['parar', 0.19, 0.03, () => 'Parar', '#a8281e', () => mandaComando({ tipo: 'botao', nome: 'stop' }, 'Botão PARAR apertado')]);
    defs.push(['rearmar', 0, 0.105, () => 'Rearmar', '#2c67a8', () => mandaComando({ tipo: 'botao', nome: 'reset' }, 'Botão REARMAR apertado')]);
    // emergência: o próprio cogumelo do painel
    const b = A.botoes.emergencia.g, p = new THREE.Vector3(); b.getWorldPosition(p); p.z += 0.03;
    l.push({ id: 'painel:emerg', pos: p, meiaL: 0.045, meiaA: 0.045, tempo: e.estop ? T_DESFAZ : T_AGIR, txt: e.estop ? 'Soltar a emergência' : 'EMERGÊNCIA',
      fazer: () => mandaComando({ tipo: 'emergencia', valor: !e.estop }, e.estop ? 'Emergência destravada: agora pressione Rearmar' : 'EMERGÊNCIA pressionada') });
  } else if (perto === 'fechadora') {
    defs.push(['feed', 0, 0.1, () => (e.feed ? 'Parar produção' : 'Ligar produção'), e.feed ? '#a8281e' : '#1c7a3a', () => mandaComando({ tipo: 'fechadora', valor: !e.feed }, e.feed ? 'Fechadora parada: não chegam mais caixas' : 'Fechadora em produção: caixas chegando')]);
  } else {
    for (let i = 0; i < 8; i++) { const fora = !!e.ports[i].disc, col = i < 4 ? -1 : 1, fil = i % 4;
      defs.push([`cabo${i}`, col * 0.205, 0.105 - fil * 0.07, () => (fora ? `X${i} · recolocar` : `X${i} · tirar cabo`), fora ? '#a8281e' : '', () => mandaComando({ tipo: 'cabo', porta: i, conectado: fora }, fora ? `Cabo recolocado na porta X${i}: a porta parte de novo (STARTUP)` : `Cabo da porta X${i} tirado: o mestre perde o device (${NOME_PORTA[i]})`), fora]); }
  }
  defs.forEach(([id, dx, dy, txt, cor, fazer, desfaz], i) => { const b = btOlhar[i]; b.txt = txt; b.cor = cor; b.m.position.copy(vA).addScaledVector(vCima, dy).addScaledVector(vLado, dx);
    l.push({ id: perto + ':' + id, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: desfaz ? T_DESFAZ : T_AGIR, txt: txt(), fazer }); });
  agir.nBt = defs.length;
  return l;
}
function alvoNaMira(l) {
  for (const a of l) { vA.copy(a.pos).sub(headPos); const t = vA.dot(headDir); if (t < 0.15) continue; vA.addScaledVector(headDir, -t);
    vLado.crossVectors(headDir, vCima).normalize(); vB.crossVectors(vLado, headDir); if (Math.abs(vA.dot(vLado)) < a.meiaL && Math.abs(vA.dot(vB)) < a.meiaA) return a; }
  return null;
}
function interagir(dt) {
  cabeca.getWorldPosition(headPos); headDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qPose)).normalize();
  agir.nBt = 0;
  const l = agir.alvos = menu.on ? [] : alvosDoOlhar(), a = alvoNaMira(l), id = a ? a.id : '';
  if (agir.chegou) { agir.chegou = false; agir.foco = id; agir.t = 0; agir.armado = !id; }
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = true; } else if (a && agir.armado) { agir.t += dt; if (agir.t >= a.tempo) { agir.armado = false; agir.t = 0; a.fazer(); } }
  agir.txt = a ? a.txt : ''; const prog = a && agir.armado ? agir.t / a.tempo : 0;
  for (const k of Object.keys(lupa)) lupa[k].s.visible = !!modo && agir.inst === k;
  btOlhar.forEach((b, i) => { b.m.visible = !!modo && !!agir.inst && i < agir.nBt; if (b.m.visible) desenhaBotao(b, !!a && a.bt === b, a && a.bt === b ? prog : 0, b.cor); });
  if (a) mira.visible = true;
  miraProg.visible = !!a && !a.bt && prog > 0.02; if (miraProg.visible) miraProg.geometry.setDrawRange(0, Math.max(1, Math.round(40 * prog)) * 6);
}
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(); } else dicaNaFrente(R && !R.vrInterage ? 'Interação desligada na tela do PC' : 'Mire num botão do painel, da fechadora ou do TBEN-L', 4); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  interagir(dt); atualizaPainel(t * 1000); menuDoOlhar(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// ---------------------------------------------------------------- ligação com o simulador: o mesmo WebSocket da tela do PC, com ?vr=1 para o servidor contar o celular
function liga() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/?vr=1');
  ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.type !== 'state') return;
    R = m; tUltR = performance.now(); cena.atualizar(R); st('#stSim', 'ok', 'Ligado ao simulador');
    st('#stAgir', R.vrInterage ? 'ok' : 'esp', R.vrInterage ? 'Interação ligada: painel de operação, fechadora e cabos do TBEN-L' : 'Interação desligada na tela do PC: você só observa'); };
  ws.onclose = () => { st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC'); setTimeout(liga, 1500); };
}
liga();

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Célula 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; }
for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }); mostraComando();
window.addEventListener('pagehide', () => { if (modo) mandaPose(0, true); });
let trava = null, tinhaTelaCheia = false, tBarra = 0;
async function travaTela() { try { if (navigator.wakeLock) trava = await navigator.wakeLock.request('screen'); } catch (e) { /* o aparelho não deixa */ } }
document.addEventListener('visibilitychange', () => { if (modo && document.visibilityState === 'visible') travaTela(); });
async function entrar(m) {
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') st('#stGiro', 'erro', 'Giroscópio negado: sem ele a cena não acompanha a cabeça'); } } catch (e) { /* sem giroscópio */ }
  modo = m; $('#preparo').hidden = true; recentrarNoGiro = true; pontoLivre = false;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); tinhaTelaCheia = true; } catch (e) { tinhaTelaCheia = false; }
  try { if (m === 'vr' && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* iPhone não trava: aparece o aviso de deitar o celular */ }
  travaTela(); irPonto(pontoAt, true); dicaEntrada(); tEntrou = performance.now(); avisouCtl = false; aviso(m === 'vr' ? 'Olhe em volta. Este painel fica à sua esquerda.' : 'Mova o celular (ou arraste) para olhar em volta.');
}
function sair() {
  if (!modo) return; modo = null; mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true;
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
  try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
function mostraBarra() { $('#barraVR').hidden = false; tBarra = performance.now(); setTimeout(() => { if (performance.now() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
$('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
