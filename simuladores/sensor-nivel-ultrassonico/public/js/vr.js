// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra o MESMO tanque TQ-01 da sessão aberta na tela do PC, ao vivo.
// (Módulo da skill realidade-virtual-simuladores, que saiu do Yaskawa GP25; a interação veio do Smar 4–20 mA. Terceiro simulador.)
// - a cena é a de cena3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima
//   (painel, etiquetas, visor ampliado e botões do olhar);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - SESSÕES: o endereço traz ?s=<sessão> (vem no QR Code). O celular vê e mexe no tanque daquela sessão, e só nele;
// - INTERAÇÃO (pedido do Samuel para este simulador): olhar o volante de uma válvula abre ou fecha; no teto, junto ao transmissor,
//   aparecem o visor ampliado, as quatro teclas do módulo (ESC, +, ->, OK) e o cabo do laço. Só isso é comandado daqui,
//   por api/vr/comando, e só enquanto a tela do PC permitir. Tudo o mais desta página apenas observa.
import * as THREE from 'three';
import { criarCena, G } from './cena3d.js';
import { criarModulo } from './modulo-ajuste.mjs';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;
const SID = (new URLSearchParams(location.search).get('s') || '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
const FACE_Y = G.yb + G.E, ROOF_Y = G.yb + G.roof;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('lt01vr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('lt01vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
const cena = criarCena({ view: $('#cenaVR'), canvas: $('#glVR'), vr: { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro } });
const { cena: mundo3, renderer, paraThree } = cena.tres;
const pc = cena.pecas;
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02, 90), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02, 90);
camE.position.x = -0.032; camD.position.x = 0.032; cabeca.add(camE, camD, camMono);            // 64 mm entre os olhos
const tam = new THREE.Vector2(); let tamAnt = '';
function ajustaCameras() {
  renderer.getSize(tam); const w = tam.x, h = tam.y, fov = cfg.fov || fovAuto();
  // no óculos o centro de cada lente não cai no centro de cada metade da tela: a imagem de cada olho é deslocada para o centro da lente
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

// ---------------------------------------------------------------- pontos de observação: [x, z] em metros da cena (o tanque TQ-01 fica em 0,0; a frente é +z)
// alt = altura dos olhos quando não é a do chão. Escolhidos pela planta e conferidos por foto (de frente e olhando para cima).
// mexe: o que se comanda dali (só aparece perto). A válvula de entrada fica na linha vertical, à esquerda; a de saída, embaixo, à direita.
const PONTOS = [
  { nome: 'Visão geral do tanque TQ-01', pos: [3.3, 4.5], olha: [0.1, 0] },
  { nome: 'Painel do CLP: IHM e sinaleiros', pos: [2.35, 1.05], olha: [2.35, 0.28] },
  { nome: 'Válvula de entrada (encher)', pos: [-1.45, 0.55], olha: [-1.45, -0.02], alt: 1.4, mexe: 'entrada' },
  { nome: 'Válvula de saída (esvaziar)', pos: [1.62, 0.02], olha: [1.3, -0.55], alt: 1.05, mexe: 'saida' },
  { nome: 'No teto, junto ao transmissor', pos: [0.32, -0.46], olha: [0.3, 0], alt: ROOF_Y + 0.62, mexe: 'transmissor' },
  { nome: 'Do alto da plataforma: o feixe', pos: [0.32, -0.95], olha: [0.3, 0.9], alt: ROOF_Y + 1.6 },
  { nome: 'Ao lado do tanque, olhando o feixe', pos: [2.0, 2.3], olha: [0.3, 0] },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0]));
    if (!temGiro) { const yAlvo = p.mexe === 'transmissor' ? FACE_Y + 0.28 : p.mexe ? cabeca.position.y - 0.3 : p.alt && p.alt > 3 ? G.yb + 1 : 1.4; olharPitch = Math.atan2(yAlvo - cabeca.position.y, Math.hypot(p.olha[0] - p.pos[0], p.olha[1] - p.pos[1])); } }
  agir.chegou = true;                                                              // o que estiver na mira ao chegar não conta: só vale depois que o olhar sai e volta
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'som', 9: 'ponto' };   // 'agir' = aciona na hora o que está na mira (volante, tecla do módulo, cabo)
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyX: 'som', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'agir', j: 'recentrar', i: 'pontoAnt', k: 'som' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comSom = true, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // o recurso deste processo: o som do sensor desenhado no ar (feixe de 11°, pulso, eco, zona morta e cotas) ou escondido, como se vê na fábrica
  else if (a === 'som') { comSom = !comSom; cena.opcao('som', comSom); aviso(comSom ? 'Som visível: feixe, pulso, eco e zona morta' : 'Som invisível: o tanque como se vê na fábrica'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o tanque TQ-01 está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
const GALPAO = { x0: pc.galpao.x0 + 0.6, x1: pc.galpao.x1 - 0.6, z0: pc.galpao.z0 + 0.6, z1: pc.galpao.z1 - 0.6 };   // até onde dá para andar: as paredes do galpão, com folga (metros da cena)
/** onde uma pessoa no chão não pode estar: dentro do tanque (com a base) e dentro do painel */
const bloqueado = (x, z) => Math.hypot(x, z) < 1.5 || (x > 1.9 && x < 2.8 && z > -0.25 && z < 0.45);
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt && !pontoLivre) { cabeca.position.y = cfg.altura; rig.position.y = 0; }   // saiu andando de um ponto alto ou agachado: volta ao chão, na altura normal
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    const x = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1), z = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1);
    // não atravessa o tanque nem o painel (se já começou lá dentro, por ter descido do teto, só deixa sair)
    if (!bloqueado(x, z) || (bloqueado(rig.position.x, rig.position.z) && Math.hypot(x, z) > Math.hypot(rig.position.x, rig.position.z))) { rig.position.x = x; rig.position.z = z; }
    pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// etiquetas presas à cena: o transmissor, o nível no tanque, o painel e as duas válvulas (de 30 a 40 cm acima de cada coisa)
const ETQ = {
  lt: { e: etiqueta(0.7), pos: () => [G.sx, FACE_Y + 0.62, 0] },
  tq: { e: etiqueta(0.7), pos: () => [-0.95, G.yb + 1.55, 0.75] },
  clp: { e: etiqueta(0.62), pos: () => [2.35, 2.32, 0.1] },
  ent: { e: etiqueta(0.62), pos: () => [-1.45, 1.62, 0.05] },
  sai: { e: etiqueta(0.62), pos: () => [1.3, 1.08, -0.55] },
};

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['som', () => (comSom ? 'Som: visível' : 'Som: invisível'), 1, -1]];
const MENU_ELEV = -62 * D2R, MENU_R = 1.15, MENU_LARG = 0.34, MENU_ALT = 0.143, MENU_DX = 0.37, MENU_DY = 0.125, MENU_ABRE = -55 * D2R, MENU_FECHA = -42 * D2R, MENU_TEMPO = 1.1;
const menu = { on: false, op: 0, foco: -1, t: 0, armado: true, g: new THREE.Group(), bt: [] }; rig.add(menu.g);
{ const se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);          // no quadro do menu: centro = R·(0, se, -ce); "direita" = (1, 0, 0); "para cima" = (0, ce, se)
  for (const [id, txt, col, fil] of MENU) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(MENU_LARG, MENU_ALT), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.visible = false;
    const x = col * MENU_DX, y = fil * MENU_DY; m.position.set(x, MENU_R * se + y * ce, -MENU_R * ce + y * se); m.rotation.set(MENU_ELEV, 0, 0, 'YXZ'); menu.g.add(m); menu.bt.push({ id, txt, x, y, c, t, m, ass: '' }); } }
const mira = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.011, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); mira.position.z = -0.9; mira.renderOrder = 1004; mira.visible = false; cabeca.add(mira);
function desenhaBotao(b, foco, prog) { const ass = b.txt() + foco + Math.round(prog * 12); if (ass === b.ass) return; b.ass = ass; const g = b.c.getContext('2d'); g.clearRect(0, 0, 400, 168);
  g.fillStyle = foco ? 'rgba(10,95,180,.96)' : 'rgba(14,18,22,.9)'; caixa(g, 4, 4, 392, 160, 22); g.fill(); g.lineWidth = 5; g.strokeStyle = foco ? '#cfe6ff' : '#5c6b78'; caixa(g, 4, 4, 392, 160, 22); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 46; g.font = `700 ${f}px system-ui, Arial`; while (g.measureText(b.txt()).width > 356 && f > 24) { f -= 2; g.font = `700 ${f}px system-ui, Arial`; } g.fillText(b.txt(), 200, 74);
  g.fillStyle = 'rgba(255,255,255,.22)'; caixa(g, 34, 124, 332, 16, 8); g.fill(); if (prog > 0) { g.fillStyle = '#7dffa0'; caixa(g, 34, 124, Math.max(16, 332 * prog), 16, 8); g.fill(); } g.textAlign = 'left'; b.t.needsUpdate = true; }
/** qual botão o olhar atravessa: o raio do olhar é levado até o plano do menu e comparado com o retângulo de cada botão */
function miraNoMenu(o) { const y = difAng(o.yaw, menu.g.rotation.y), cp = Math.cos(o.pitch), v = [-Math.sin(y) * cp, Math.sin(o.pitch), -Math.cos(y) * cp], se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);
  const k = v[1] * se - v[2] * ce; if (k < 0.3) return -1; const t = MENU_R / k, lx = v[0] * t, ly = (v[1] * t - MENU_R * se) * ce + (v[2] * t + MENU_R * ce) * se;
  return menu.bt.findIndex((b) => Math.abs(lx - b.x) < MENU_LARG / 2 && Math.abs(ly - b.y) < MENU_ALT / 2); }
function menuDoOlhar(dt) {
  const o = olhar(); let abriu = false;
  if (!modo || cfg.comando !== 'olhar') menu.on = false; else if (!menu.on && o.pitch < MENU_ABRE) { menu.on = abriu = true; menu.g.rotation.y = o.yaw; } else if (menu.on && o.pitch > MENU_FECHA) menu.on = false;
  menu.op += ((menu.on ? 1 : 0) - menu.op) * Math.min(1, 10 * dt); menu.g.position.y = cabeca.position.y; mira.visible = menu.on;
  const foco = menu.on ? miraNoMenu(o) : -1;
  if (abriu) { menu.foco = foco; menu.t = 0; menu.armado = false; }                 // o que já estava na mira ao abrir não conta
  else if (foco !== menu.foco) { menu.foco = foco; menu.t = 0; menu.armado = true; } else if (foco >= 0 && menu.armado) { menu.t += dt; if (menu.t >= MENU_TEMPO) { menu.armado = false; menu.t = 0; acao(menu.bt[foco].id); } }
  menu.bt.forEach((b, i) => { b.m.visible = menu.op > 0.02; b.m.material.opacity = menu.op; if (b.m.visible) desenhaBotao(b, i === foco, i === foco && menu.armado ? menu.t / MENU_TEMPO : 0); });
}
// dica na frente dos olhos, logo ao entrar
const tgDica = etiqueta(1.5); let tDicaFim = 0;
function dicaNaFrente(txt, seg = 9) { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, '#5a3fc0'); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9, rig.position.y + cabeca.position.y - 0.28, rig.position.z - Math.cos(h) * 1.9); tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002; tDicaFim = performance.now() + seg * 1000; }

const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para os seus pés: aparece o menu' : 'Joystick anda · botão A troca de ponto');
const headPos = new THREE.Vector3(), headDir = new THREE.Vector3();
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
// O id da pose começa pelo código da sessão: o servidor só mostra esta pose na tela do PC da mesma sessão.
const meuId = (SID + Math.random().toString(36).slice(2, 12)).replace(/[^a-z0-9]/gi, '').padEnd(6, 'x').slice(0, 24), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (comSom ? '' : ' · som invisível'), comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };   // o texto do ponto leva junto o que a tela do PC deve acompanhar no espelho (cabe em 60 letras)
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

// ---------------------------------------------------------------- estado que chega do simulador e o que a cena desenha com ele (como na tela do PC)
let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const fmt = (v, d = 1) => Number(v).toFixed(d).replace('.', ',').replace('-', '−');
// o módulo de ajuste deste celular: a mesma máquina de estados da Bancada. As teclas mandam os pedidos pelo canal do óculos.
const modulo = criarModulo({ estado: () => R, enviar: (c) => mandaComando({ tipo: 'modulo', c }) });
const vis = { nivel: 1 }, P = { s: 0, wait: 0 }, VVIS = 1.6;                  // nível suavizado e pulso em câmera lenta (como na tela do PC)
function avancarPulso(dt) {
  if (!R || R.med.status === 'desligado') return;
  const dT = G.E - vis.nivel, sel = R.med.sel, stop = sel ? 2 * sel.dReal : 2 * dT, total = Math.max(2 * dT, stop) + 0.25;
  if (P.wait > 0) { P.wait -= dt; if (P.wait <= 0) P.s = 0; } else { P.s += VVIS * dt; if (P.s >= total) P.wait = 0.8; }
}
function estadoVisual() {
  const m = R.med;
  return { nivel: vis.nivel, vazao: R.proc.vazao, espuma: R.proc.espuma, obstaculo: R.proc.obstaculo, sel: m.sel, ecoFalso: m.ecoFalso,
    D: m.D, L: m.L, pct: m.pct, erro: m.erro, ligado: m.status !== 'desligado', valido: m.status !== 'falha' && m.status !== 'desligado',
    clp: R.rede.conectado || R.clpv ? R.clp : null, retorno: R.rede.retorno, mA: m.mA, bruto: m.bruto, tela: modulo.tela(), curva: R.curva, falsos: R.falsos };
}
const ECO = { ok: ['ECO VÁLIDO', '#1c8a3a'], falso: ['ECO FALSO', '#c8281e'], multiplo: ['2º ECO', '#c8281e'], falha: ['SEM ECO (E013)', '#c8281e'], desligado: ['SEM ALIMENTAÇÃO', '#c8281e'] };
const vazTxt = (v) => (v > 0 ? 'enchendo (entrada aberta)' : v < 0 ? 'esvaziando (saída aberta)' : 'parado (válvulas fechadas)');
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, e = R, m = e.med;
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : ECO[m.status] || [String(m.status).toUpperCase(), '#55606b'];
  const clp = e.clpv ? 'S7-1200 virtual' : e.rede.conectado ? (e.rede.demo ? 'CLP de demonstração' : 'CLP por Modbus TCP') : 'Sem CLP';
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (m.erro) { msg = `${m.erro}: ${m.erro === 'E013' ? 'sem valor de medição' : 'margem de calibração pequena'}. Saída em ${fmt(m.mA, 2)} mA.`; corMsg = '#ff9d94'; }
  else if (!e.vrInterage) msg = 'Interação desligada na tela do PC: você só observa.';
  const val = m.status !== 'falha' && m.status !== 'desligado';
  const lin = [['Nível real no tanque', fmt(e.proc.nivel, 3) + ' m'], ['Nível indicado (L)', val ? fmt(m.L, 3) + ' m' : '—'], ['Distância medida (D)', val ? fmt(m.D, 3) + ' m' : '—'],
    ['Saída 4–20 mA', fmt(m.mA, 2) + ' mA'], ['LT01_Bruto (para o CLP)', String(m.bruto).replace('-', '−')]];
  const vaz = 'Processo: ' + vazTxt(e.proc.vazao) + (e.proc.cabo ? ' · cabo do laço solto' : '');
  const ass = [estado[0], clp, lin.map((x) => x.join('|')).join('~'), vaz, msg, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena (somem onde a pessoa está mexendo: ali aparecem o visor ampliado e os botões do olhar)
  const etq = { lt: [`LT-01 · ${fmt(m.mA, 2)} mA · ${val ? fmt(m.pct, 1) + ' %' : m.erro || 'sem sinal'}`, val ? '#0a5fb4' : '#c8281e'],
    tq: [`TQ-01 · nível ${fmt(e.proc.nivel, 2)} m`, '#0a8794'], clp: [`Painel do CLP · ${clp}`, '#55606b'],
    ent: [`Entrada · ${e.proc.vazao > 0 ? 'aberta' : 'fechada'}`, e.proc.vazao > 0 ? '#1c8a3a' : '#55606b'], sai: [`Saída · ${e.proc.vazao < 0 ? 'aberta' : 'fechada'}`, e.proc.vazao < 0 ? '#1c8a3a' : '#55606b'] };
  for (const [k, o] of Object.entries(ETQ)) { const perto = (k === 'lt' && agir.onde === 'transmissor') || (k === 'ent' && agir.onde === 'entrada') || (k === 'sai' && agir.onde === 'saida');
    o.e.s.visible = comEtiquetas && !!modo && !perto; if (o.e.s.visible) { o.e.s.position.copy(paraThree([o.pos()[0], o.pos()[2], o.pos()[1]])); o.e.por(...etq[k]); } }
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip('LT-01', '#0a5fb4'); chip(estado[0], estado[1]); chip(clp, '#55606b');
  lin.forEach(([nome, valor], k) => { const y = 142 + k * 62; g.font = '600 42px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(nome, 32, y);
    g.fillStyle = '#fff'; g.font = '700 44px system-ui, Arial'; g.textAlign = 'right'; g.fillText(valor, 992, y); g.textAlign = 'left'; });
  g.font = '500 36px system-ui, Arial'; g.fillStyle = '#d5dde2'; { let t2 = vaz; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === vaz ? t2 : t2 + '…', 32, 458); }
  if (msg) { g.font = '600 34px system-ui, Arial'; g.fillStyle = corMsg; let t2 = msg; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === msg ? t2 : t2 + '…', 32, 514); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, 32, 568);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- INTERAÇÃO: as duas válvulas, o módulo do transmissor e o cabo do laço
// Válvulas: o alvo é o próprio volante vermelho (peça da cena). A mira mostra um anel verde correndo; 0,9 s abre (0,5 s fecha, que precisa ser rápido).
//   Uma válvula só: abrir a entrada fecha a saída e vice-versa (o simulador tem um único sentido de vazão; está dito no guia).
// Transmissor: perto dele (até 0,9 m) aparecem o visor ampliado (a MESMA textura do módulo desenhado na tampa), as teclas ESC e + à
//   esquerda, -> e OK à direita, e "Soltar o cabo" em cima. O visor fica no meio de propósito: olhar reto não aperta nada.
//   Olhar uma tecla por 0,9 s aperta a tecla, como no aparelho; para a tecla seguinte o olhar sai e volta (ou segue para a outra).
// Pelo controle, o botão C (tecla F) aciona na hora o que está na mira.
const T_AGIR = 0.9, T_DESFAZER = 0.5, ALCANCE = 0.9, BT_L = 0.13, BT_A = 0.0546;
const agir = { onde: '', foco: '', t: 0, armado: true, txt: '', alvos: [], chegou: false };
const lupa = new THREE.Sprite(new THREE.SpriteMaterial({ map: pc.texVisor, toneMapped: false, fog: false, depthTest: false, depthWrite: false })); lupa.scale.set(0.15, 0.15, 1); lupa.renderOrder = 1001; lupa.visible = false; mundo3.add(lupa);
const lupaIhm = new THREE.Sprite(new THREE.SpriteMaterial({ map: pc.texIhm, toneMapped: false, fog: false, depthTest: false, depthWrite: false })); lupaIhm.scale.set(0.3, 0.3 * 564 / 736, 1); lupaIhm.renderOrder = 1001; lupaIhm.visible = false; mundo3.add(lupaIhm);
const btMod = ['esc', 'mais', 'seta', 'ok', 'cabo'].map((id) => { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.scale.set(id === 'cabo' ? BT_L * 1.3 : BT_L, BT_A, 1); m.renderOrder = 1001; m.visible = false; mundo3.add(m);
  return { id, c, t, m, ass: '', txt: () => '' }; });
const ROT = { esc: 'ESC', mais: '+', seta: '->', ok: 'OK' }, LUGAR = { esc: [-0.165, 0.035], mais: [-0.165, -0.04], seta: [0.165, 0.035], ok: [0.165, -0.04], cabo: [0, 0.115] };
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vDir = new THREE.Vector3(), vLado = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
async function mandaComando(d, bom) {
  try {
    const r = await (await fetch(`api/vr/comando?s=${SID}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })).json();
    if (r.ok !== false) { if (bom) aviso(bom, true); } else if (d.tipo !== 'modulo' || !/desligada/.test(r.erro || '')) dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); else dicaNaFrente(r.erro, 5);
    return r;
  } catch (e) { dicaNaFrente('Sem ligação com o simulador.', 5); return { ok: false, erro: 'sem ligação' }; }
}
async function teclaModulo(k) { await modulo.tecla(k); if (R) cena.telas(estadoVisual()); }
/** monta os alvos do olhar deste quadro: [{ id, pos, meiaL, meiaA, tempo, txt, fazer(), bt? }] */
function alvosDoOlhar() {
  const l = [], e = R; agir.onde = ''; lupaIhm.visible = false; if (!e || !modo) return l;
  // 1) o transmissor (de cima, na plataforma): visor ampliado sempre; teclas e cabo só com a interação ligada
  pc.visor.getWorldPosition(vA);
  if (vA.distanceTo(headPos) < ALCANCE) {
    agir.onde = 'transmissor';
    vDir.copy(vA).sub(headPos).setY(0).normalize(); vLado.crossVectors(vDir, vCima).normalize();                       // "direita" de quem olha para o transmissor
    vA.addScaledVector(vCima, 0.2).addScaledVector(vDir, -0.05); lupa.position.copy(vA);
    if (e.vrInterage) for (const b of btMod) {
      const [dx, dy] = LUGAR[b.id]; b.m.position.copy(vA).addScaledVector(vCima, dy).addScaledVector(vLado, dx);
      if (b.id === 'cabo') { const solto = !!e.proc.cabo; b.txt = () => (solto ? 'Religar o cabo' : 'Soltar o cabo');
        l.push({ id: 'cabo', bt: b, pos: b.m.position, meiaL: BT_L * 0.65, meiaA: BT_A / 2, tempo: solto ? T_DESFAZER : T_AGIR, txt: b.txt(), fazer: () => mandaComando({ tipo: 'cabo', rompido: !solto }, solto ? 'Cabo do laço refeito: o transmissor liga de novo' : 'Cabo do laço solto: o transmissor apaga e o CLP lê 0 mA') }); }
      else { b.txt = () => ROT[b.id]; l.push({ id: b.id, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: T_AGIR, txt: 'Tecla ' + ROT[b.id], fazer: () => teclaModulo(b.id) }); }
    }
  }
  // 2) as válvulas: o próprio volante é o alvo
  if (e.vrInterage) for (const [qual, peca, nome] of [['entrada', pc.valvEntrada, 'entrada'], ['saida', pc.valvSaida, 'saída']]) {
    peca.getWorldPosition(vB); if (vB.distanceTo(headPos) > 1.4) continue;
    if (!agir.onde) agir.onde = qual;
    const aberta = qual === 'entrada' ? e.proc.vazao > 0 : e.proc.vazao < 0;
    l.push({ id: 'v-' + qual, pos: vB.clone(), meiaL: 0.09, meiaA: 0.09, tempo: aberta ? T_DESFAZER : T_AGIR, txt: `Válvula de ${nome}: ${aberta ? 'fechar' : 'abrir'}`,
      fazer: () => mandaComando({ tipo: 'valvula', qual, abrir: !aberta }, aberta ? `Válvula de ${nome} fechada` : `Válvula de ${nome} aberta: ${qual === 'entrada' ? 'o tanque enche' : 'o tanque esvazia'}`) });
  }
  // 3) o painel do CLP: só a IHM ampliada (o painel não tem comando nenhum: o CLP recebe só o nível)
  pc.ihm.getWorldPosition(vB); if (vB.distanceTo(headPos) < 1.3) { lupaIhm.visible = true; lupaIhm.position.copy(vB).add(vLado.set(0, 0.24, 0.06)); }
  return l;
}
/** qual alvo o olhar atravessa: o raio do olhar é levado até a distância do alvo e comparado com o retângulo dele (de frente para a pessoa) */
function alvoNaMira(l) {
  for (const a of l) { vA.copy(a.pos).sub(headPos); const t = vA.dot(headDir); if (t < 0.15) continue; vA.addScaledVector(headDir, -t);
    vLado.crossVectors(headDir, vCima).normalize(); vB.crossVectors(vLado, headDir); if (Math.abs(vA.dot(vLado)) < a.meiaL && Math.abs(vA.dot(vB)) < a.meiaA) return a; }
  return null;
}
function interagir(dt) {
  cabeca.getWorldPosition(headPos); headDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qPose)).normalize();
  const l = agir.alvos = menu.on ? [] : alvosDoOlhar(), a = alvoNaMira(l), id = a ? a.id : '';
  if (agir.chegou) { agir.chegou = false; agir.foco = id; agir.t = 0; agir.armado = !id; }
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = true; } else if (a && agir.armado) { agir.t += dt; if (agir.t >= a.tempo) { agir.armado = false; agir.t = 0; a.fazer(); } }
  agir.txt = a ? a.txt : ''; const prog = a && agir.armado ? agir.t / a.tempo : 0;
  lupa.visible = agir.onde === 'transmissor' && !!modo && !menu.on;
  for (const b of btMod) { b.m.visible = lupa.visible && !!(R && R.vrInterage); if (b.m.visible) desenhaBotao(b, !!a && a.bt === b, a && a.bt === b ? prog : 0); }
  if (a) mira.visible = true;
  miraProg.visible = !!a && !a.bt && prog > 0.02; if (miraProg.visible) miraProg.geometry.setDrawRange(0, Math.max(1, Math.round(40 * prog)) * 6);
}
/** pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira */
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(); } else dicaNaFrente(R && !R.vrInterage ? 'Interação desligada na tela do PC' : 'Mire num volante de válvula ou numa tecla do transmissor', 4); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  menuDoOlhar(dt); interagir(dt); atualizaPainel(t * 1000); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  // desenho: no óculos, uma metade da tela para cada olho (a sombra é calculada uma vez só)
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// laço da página: o mesmo da tela do PC (nível suavizado, pulso, telas desenhadas a ~8 por segundo) e a cena chama quadro() acima
let ultimo = performance.now(), lento = 0, laco = true;
function passo(agora) {
  const dt = Math.min(0.1, (agora - ultimo) / 1000); ultimo = agora;
  if (R && laco) {
    vis.nivel += (R.proc.nivel - vis.nivel) * (1 - Math.exp(-dt / 0.09)); avancarPulso(dt);
    lento += dt; const V = estadoVisual(); if (lento > 0.12) { lento = 0; cena.telas(V); }
    cena.quadro(dt, agora / 1000, V, P);
  }
  requestAnimationFrame(passo);
}
requestAnimationFrame(passo);

// ---------------------------------------------------------------- ligação com o simulador (a mesma corrente de eventos da tela do PC, da mesma sessão)
// com &vr=1 para o servidor contar o celular na janela do QR Code
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!SID) st('#stSim', 'erro', 'Endereço sem a sessão: abra pelo QR Code da tela do PC (botão Realidade virtual)');
else {
  const ev = new EventSource(`api/eventos?s=${SID}&vr=1`);
  ev.onmessage = (m) => { const prim = !R; R = JSON.parse(m.data); tUltR = performance.now(); if (prim) { vis.nivel = R.proc.nivel; $('#nomeSessao').textContent = R.nome; }
    st('#stSim', 'ok', `Ligado ao simulador: ${R.nome}`); st('#stAgir', R.vrInterage ? 'ok' : 'esp', R.vrInterage ? 'Interação ligada: válvulas, módulo do transmissor e cabo do laço' : 'Interação desligada na tela do PC: você só observa'); };
  ev.addEventListener('fim', () => { ev.close(); st('#stSim', 'erro', 'Esta sessão foi excluída na tela do PC. Leia o QR Code de novo.'); });
  ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
}

// ---------------------------------------------------------------- tela de preparo, entrar e sair
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto() || !R) return; clearInterval(t0); st('#stCena', 'ok', 'Tanque 3D carregado'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt2] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt2(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt2(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; }
for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }); mostraComando();
window.addEventListener('pagehide', () => { if (modo) mandaPose(0, true); });
let trava = null, tinhaTelaCheia = false, tBarra = 0;
async function travaTela() { try { if (navigator.wakeLock) trava = await navigator.wakeLock.request('screen'); } catch (e) { /* o aparelho não deixa */ } }
document.addEventListener('visibilitychange', () => { if (modo && document.visibilityState === 'visible') travaTela(); });
async function entrar(m) {
  // iPhone: o giroscópio precisa de permissão, pedida no toque do botão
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
