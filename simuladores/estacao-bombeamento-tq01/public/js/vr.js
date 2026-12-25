// Realidade virtual da Estação de bombeamento TQ-01: o celular no óculos (VR Box e parecidos) mostra a MESMA estação do simulador, ao vivo.
// Veio do módulo de realidade virtual do HUB (feito no Yaskawa GP25 e no Smar 4–20 mA); o que é próprio desta estação está marcado com [TQ-01].
// - a cena é a de process3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - INTERAÇÃO: perto do painel e da HV-01, ficar olhando um comando por 0,9 s aciona. Só o que está na lista fechada do servidor
//   (/api/vr/comando): botoeiras S1, S2, S3, emergência S0, seletor S4, disjuntor Q1, ajustes da IHM e abertura da HV-01.
import { criarControle, ehIOS } from './vr-controle.js';
import { criarTesteDoControle } from './vr-controle-teste.js';
import * as THREE from 'three';
import { createProcess3D } from './process3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (sem controle), 'android' ou 'ios' (controle Bluetooth no celular) ou 'pc' (teclado, mouse ou controle ligado no computador); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('tq01vr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('tq01vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c) cfg.comando = c; if (cfg.comando === 'controle') cfg.comando = cfg.icade ? 'ios' : 'android'; if (!['olhar', 'android', 'ios', 'pc'].includes(cfg.comando)) cfg.comando = 'olhar'; delete cfg.icade; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// [TQ-01] a MESMA função de cena da tela do PC, com o gancho de realidade virtual; os rótulos HTML não existem no óculos (aqui são etiquetas)
const cena = createProcess3D($('#cenaVR'), {}, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
cena.opcao('rotulos', false); cena.opcao('fluxo', true);
const { cena: mundo3, renderer, paraThree } = cena.tres;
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
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && cfg.comando === 'android') return;   /* é o controle no modo mouse, não o dedo na tela */ arr = [e.clientX, e.clientY]; if (modo) mostraBarra(); });
  window.addEventListener('pointermove', (e) => { if (!arr || temGiro) return; olharYaw += (e.clientX - arr[0]) * 0.005; olharPitch = lim(olharPitch + (e.clientY - arr[1]) * 0.005, -1.4, 1.4); arr = [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', () => { arr = null; }); }

// ---------------------------------------------------------------- [TQ-01] pontos de observação: [x, z] da planta, em metros da cena (escolhidos pela planta e conferidos por foto)
// alt = altura dos olhos quando não é a do chão; baixo = inclinação inicial do olhar (rad); mexe = equipamento em que se mexe a partir dali
const PONTOS = [
  { nome: 'Entrada do galpão, visão geral', pos: [1.0, 6.2], olha: [0.6, -1.6] },
  { nome: 'Painel de operação', pos: [6.6, -3.23], olha: [6.6, -4.55], mexe: 'painel' },
  { nome: 'Motobomba B-01', pos: [-0.95, 0.85], olha: [-2.2, -0.45], baixo: -0.62 },
  { nome: 'Válvula HV-01', pos: [4.82, -0.3], olha: [4.2, -0.6], alt: 1.45, baixo: -0.25, mexe: 'hv' },
  { nome: 'Tanque TQ-01, visor de nível', pos: [3.45, 1.0], olha: [3.3, -1.05] },
  { nome: 'Reservatório, visto de cima', pos: [-4.9, 1.7], olha: [-6.2, -1.6], alt: 3.7, baixo: -0.5 },
  { nome: 'Teto do tanque, junto ao LT-01', pos: [2.12, -1.33], olha: [2.8, -1.8], alt: 5.22, baixo: -0.5 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  if (p.segue) { const t = cena.tcp(); rig.position.set(t.x - 0.65, t.y + 0.25 - cfg.altura, t.z + 0.9); cabeca.position.y = cfg.altura; encarar(t); }
  else { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  agir.chegou = true; gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: três modos. 'olhar' (sem controle), 'android' (gamepad) e 'ios' (o controle vira teclado e manda letras)
let giroArmado = true, ultCtl = '', telaDeTeste = null;
const controle = criarControle({ modo: () => cfg.comando, campo: $('#campoTeclado'), sinal: diagCtl, frenteAchada: () => { if (telaDeTeste) telaDeTeste.frente(); if (!modo) avisaControle(); } }); controle.pedirFrente(true);
function diagCtl(t, id) { if (id && telaDeTeste) telaDeTeste.sinal(t); if (t === ultCtl) return; ultCtl = t; avisaControle(); const d = $('#diagCtl'); if (d) d.textContent = 'Último sinal do controle: ' + t; }
let comPainel = !!cfg.painel, comEtiquetas = true, comFluxo = true, andando = false;
function acao(a) {
  if (a === 'principal') a = alvoNaMira(agir.alvos) ? 'agir' : 'ponto';   // controle no modo mouse: o clique aciona o que está na mira; sem nada na mira, vai ao próximo ponto
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // [TQ-01] ações próprias: setas de fluxo na tubulação, e acionar na hora o que está na mira (botão C do controle, tecla F)
  else if (a === 'fluxo') { comFluxo = !comFluxo; cena.opcao('fluxo', comFluxo); aviso(comFluxo ? 'Setas de fluxo ligadas' : 'Setas de fluxo ocultas'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(new THREE.Vector3(2.6, 0, -1.6)); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o tanque TQ-01 está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// [TQ-01] até onde dá para andar: o piso do galpão, com folga das paredes (metros da cena)
const GALPAO = { x0: -10.4, x1: 10.4, z0: -4.5, z1: 7.9 };
function andar(dt) {
  const c = controle.ler(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.segue || p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }      // saiu andando da carona ou do alto: volta para o chão
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    rig.position.x = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1); rig.position.z = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1); pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a solda, que fica para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// [TQ-01] etiquetas presas à cena (preenchidas em atualizaPainel): tanque, motobomba, válvula de consumo e transmissor de nível
const tgTQ = etiqueta(1.0), tgB01 = etiqueta(1.0), tgHV = etiqueta(0.8), tgLT = etiqueta(0.62);

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['fluxo', () => (comFluxo ? 'Setas: ligadas' : 'Setas: ocultas'), 1, -1]];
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
  if (!modo || (cfg.comando !== 'olhar' && !avisouCtl)) menu.on = false; else if (!menu.on && o.pitch < MENU_ABRE) { menu.on = abriu = true; menu.g.rotation.y = o.yaw; } else if (menu.on && o.pitch > MENU_FECHA) menu.on = false;
  menu.op += ((menu.on ? 1 : 0) - menu.op) * Math.min(1, 10 * dt); menu.g.position.y = cabeca.position.y; mira.visible = menu.on;
  const foco = menu.on ? miraNoMenu(o) : -1;
  if (abriu) { menu.foco = foco; menu.t = 0; menu.armado = false; }                 // o que já estava na mira ao abrir não conta
  else if (foco !== menu.foco) { menu.foco = foco; menu.t = 0; menu.armado = true; } else if (foco >= 0 && menu.armado) { menu.t += dt; if (menu.t >= MENU_TEMPO) { menu.armado = false; menu.t = 0; acao(menu.bt[foco].id); } }
  menu.bt.forEach((b, i) => { b.m.visible = menu.op > 0.02; b.m.material.opacity = menu.op; if (b.m.visible) desenhaBotao(b, i === foco, i === foco && menu.armado ? menu.t / MENU_TEMPO : 0); });
}
// dica na frente dos olhos, logo ao entrar
const tgDica = etiqueta(1.5); let tDicaFim = 0;
function dicaNaFrente(txt, seg = 9) { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, '#5a3fc0'); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9, rig.position.y + cabeca.position.y - 0.28, rig.position.z - Math.cos(h) * 1.9); tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002; tDicaFim = performance.now() + seg * 1000; }

const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para os seus pés: aparece o menu' : cfg.comando === 'pc' ? 'A cabeça gira · o PC anda e clica' : controle.comoMouse() ? 'Segure o A para andar · toque curto clica' : controle.frenteCerta() ? 'Joystick anda · botão A troca de ponto' : 'Primeiro, empurre o joystick para a frente');
const headPos = new THREE.Vector3(), headDir = new THREE.Vector3();
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, L = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const br = (v, d = 1) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
// [TQ-01] painel e etiquetas: tudo aqui lê o estado desta estação (o mesmo objeto que a tela do PC recebe, 20 vezes por segundo).
// (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas. No máximo 8 linhas grandes.
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, inv = R.inv, q = R.quadro, lt = R.sensores['LT-01'], clpOn = !!(R.comm && R.comm.clpConectado), auto = q.S4 === 'auto';
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : q.S0 ? ['EMERGÊNCIA', '#c8281e'] : !inv.power ? ['Q1 DESLIGADO', '#55606b'] : inv.falha ? ['FALHA ' + inv.codFalha, '#c8281e'] : inv.rodando ? ['BOMBA RODANDO', '#1c8a3a'] : ['BOMBA PARADA', '#55606b'];
  const clp = clpOn ? 'CLP ligado' : 'sem CLP';
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (R.transbordo) { msg = 'Tanque transbordando: a água está saindo pelo ladrão.'; corMsg = '#ff9d94'; }
  else if (R.di[7]) { msg = 'LSHH-01: nível muito alto.'; corMsg = '#ff9d94'; }
  else if (R.di[8]) { msg = 'LSLL-01: nível muito baixo.'; corMsg = '#ff9d94'; }
  else if (lt.st !== 'ok') { msg = 'LT-01 com defeito: ' + (lt.st === 'fioRompido' ? 'fio rompido (0 mA)' : lt.st); corMsg = '#ff9d94'; }
  else if (q.H4) msg = 'Sirene H4 tocando.';
  else if (!clpOn) msg = 'Sem CLP ligado: as botoeiras e a IHM não partem a bomba.';
  const ih = R.ihm || {};
  const ass = [estado[0], auto, clp, br(R.h, 2), br(lt.sinal, 2), br(inv.fHz, 1), br(R.iMot, 1), br(R.qIn, 1), br(R.qOut, 1), Math.round(R.cons * 100), ih.vel, ih.sp, q.H1, q.H2, q.H3, msg, pontoLivre ? '' : pontoAt, comPainel, R.vrInterage].join('~');
  // etiquetas presas à cena
  const G = cena.geo(), vis = comEtiquetas && !!modo;
  tgTQ.s.visible = tgB01.s.visible = tgLT.s.visible = vis; tgHV.s.visible = vis && agir.perto !== 'hv';   // a etiqueta da HV-01 some enquanto os botões dela estão na tela
  tgTQ.s.position.set(G.TQ.x - 0.2, 2.35, G.TQ.z + G.TQ.r + 0.35); tgTQ.por(`TQ-01 · ${br(R.h, 2)} m · ${Math.round(R.h / 3 * 100)} %`, R.di[7] || R.di[8] ? '#c8281e' : '#0a5fb4');
  tgB01.s.position.set(G.B01.x, 0.95, G.B01.z - 0.2); tgB01.por(!inv.power ? 'B-01 · sem alimentação (Q1)' : inv.falha ? `B-01 · FALHA ${inv.codFalha}` : `B-01 · ${br(inv.fHz, 1)} Hz · ${br(R.qIn, 1)} m³/h`, inv.rodando ? '#1c8a3a' : inv.falha ? '#c8281e' : '#55606b');
  tgHV.s.position.set(G.HV.x, 1.5, G.HV.z); tgHV.por(`HV-01 · ${Math.round(R.cons * 100)} % · ${br(R.qOut, 1)} m³/h`, '#0a5fb4');
  tgLT.s.position.set(G.TQ.x + 0.2, G.TQ.topo + 0.85, G.TQ.z - 0.2); tgLT.por(lt.st === 'ok' ? `LT-01 · ${br(lt.sinal, 2)} mA` : 'LT-01 · DEFEITO', lt.st === 'ok' ? '#0a5fb4' : '#c8281e');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(auto ? 'AUTOMÁTICO' : 'MANUAL', '#0a5fb4'); chip(estado[0], estado[1]); chip(clp, clpOn ? '#1c8a3a' : '#55606b');
  const linha = (y, txt, cor = '#fff', fonte2 = '600 46px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(150, `Nível ${br(R.h, 2)} m (${Math.round(R.h / 3 * 100)} %)   LT-01 ${lt.st === 'ok' ? br(lt.sinal, 2) + ' mA' : 'defeito'}`);
  linha(216, `Bomba ${br(inv.fHz, 1)} Hz · ${br(R.iMot, 1)} A`, inv.rodando ? '#7dffa0' : '#d5dde2');
  linha(282, `Entra ${br(R.qIn, 1)} m³/h · sai ${br(R.qOut, 1)} m³/h`, '#9fd0ff');
  linha(348, `HV-01 aberta ${Math.round(R.cons * 100)} %`, '#d5dde2', '500 44px system-ui, Arial');
  linha(414, `IHM: velocidade ${ih.vel ?? '—'} % · setpoint ${ih.sp !== undefined ? br(ih.sp, 2) : '—'} m`, '#d5dde2', '500 44px system-ui, Arial');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 486); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 528); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${R.vrInterage ? 'você pode mexer no painel e na HV-01' : 'você só observa'}`, 32, 576);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- [TQ-01] INTERAÇÃO PELO OLHAR: comandos do painel, ajustes da IHM e a válvula HV-01
// Perto do painel (até 1,9 m), os alvos são as próprias peças da porta: S1, S2, S3, emergência S0, seletor S4 e manopla do Q1. A mira mostra o tempo correndo
// e uma etiqueta diz o que será acionado. Em volta da IHM aparecem a tela ampliada (no meio: olhar reto não escolhe nada) e quatro botões de ajuste.
// Perto da HV-01 (até 1,2 m) aparecem "Fechar" à esquerda e "Abrir" à direita, com a abertura atual no meio.
// Ficar olhando 0,9 s aciona (0,5 s para destravar a emergência). Depois de acionar, o mesmo alvo só repete quando o olhar sai e volta. Pelo controle, o botão C aciona na hora.
const T_AGIR = 0.9, T_RAPIDO = 0.5, BT_L = 0.2, BT_A = 0.084, ALC_PAINEL = 1.9, ALC_HV = 1.2;
const agir = { perto: '', foco: '', t: 0, armado: true, txt: '', alvos: [], chegou: false };
const lupa = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cena.ihmCanvas), toneMapped: false, fog: false, depthTest: false, depthWrite: false })); lupa.material.map.colorSpace = THREE.SRGBColorSpace;
lupa.scale.set(0.42, 0.252, 1); lupa.renderOrder = 1001; lupa.visible = false; mundo3.add(lupa);
const btOlhar = ['velMenos', 'velMais', 'spMenos', 'spMais', 'hvFecha', 'hvAbre'].map((id) => { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.scale.set(BT_L, BT_A, 1); m.renderOrder = 1001; m.visible = false; mundo3.add(m);
  return { id, c, t, m, ass: '', txt: () => '' }; });
const BT = Object.fromEntries(btOlhar.map((b) => [b.id, b]));
const tgAlvo = etiqueta(0.5); tgAlvo.s.material.depthTest = false; tgAlvo.s.renderOrder = 1003;      // diz o que a mira vai acionar
const tgHvInfo = etiqueta(0.36); tgHvInfo.s.material.depthTest = false; tgHvInfo.s.renderOrder = 1001;
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vDir = new THREE.Vector3(), vLado = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
function mandaComando(d, bom) {
  fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json())
    .then((r) => { if (r.ok) { if (bom) aviso(bom, true); } else dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); }).catch(() => dicaNaFrente('Sem ligação com o simulador.', 5));
}
/** monta os alvos do olhar deste quadro: [{ id, pos, meiaL, meiaA, tempo, txt, fazer(), bt? }] */
function alvosDoOlhar() {
  const l = [], e = R; agir.perto = ''; if (!e || !e.vrInterage || !modo) return l;
  const G = cena.geo(), A = G.alvos, q = e.quadro;
  // 1) painel de operação: as peças da porta são os alvos
  vB.set(G.PNL.x, 1.3, G.PNL.zf);
  if (vB.distanceTo(headPos) < ALC_PAINEL) {
    agir.perto = 'painel';
    const peca = (id, rot, fazer, tempo = T_AGIR) => l.push({ id, pos: A[id], meiaL: 0.055, meiaA: 0.055, tempo, txt: rot, fazer });
    peca('S1', 'Liga B-01 (S1)', () => mandaComando({ tipo: 'botao', nome: 'S1' }, 'Botão Liga B-01 (S1) apertado'));
    peca('S2', 'Desliga B-01 (S2)', () => mandaComando({ tipo: 'botao', nome: 'S2' }, 'Botão Desliga B-01 (S2) apertado'));
    peca('S3', 'Reset (S3)', () => mandaComando({ tipo: 'botao', nome: 'S3' }, 'Botão Reset (S3) apertado'));
    peca('S0', q.S0 ? 'Destravar a emergência (S0)' : 'EMERGÊNCIA (S0)', () => mandaComando({ tipo: 'emergencia', valor: !q.S0 }, q.S0 ? 'Emergência destravada' : 'Emergência acionada'), q.S0 ? T_RAPIDO : T_AGIR);
    peca('S4', q.S4 === 'auto' ? 'Seletor S4: passar para MANUAL' : 'Seletor S4: passar para AUTOMÁTICO', () => mandaComando({ tipo: 'seletor', pos: q.S4 === 'auto' ? 'manual' : 'auto' }, q.S4 === 'auto' ? 'Seletor em manual' : 'Seletor em automático'));
    peca('Q1', q.q1 ? 'Disjuntor Q1: desligar' : 'Disjuntor Q1: ligar', () => mandaComando({ tipo: 'disjuntor', on: !q.q1 }, q.q1 ? 'Disjuntor Q1 desligado' : 'Disjuntor Q1 ligado'));
    // IHM: tela ampliada no meio e os quatro ajustes dos lados (o painel fica de frente para +Z: a direita de quem olha é +X)
    lupa.position.set(A.IHM.x, A.IHM.y, A.IHM.z + 0.03);
    const ih = e.ihm || {}, botao = (id, dx, dy, txt, cmd, bom) => { const b = BT[id]; b.txt = () => txt; b.m.position.set(A.IHM.x + dx, A.IHM.y + dy, A.IHM.z + 0.03);
      l.push({ id, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: T_AGIR, txt, fazer: () => mandaComando(cmd, bom) }); };
    botao('velMenos', -0.33, 0.07, 'Veloc. −10 %', { tipo: 'ihm', campo: 'vel', passo: -1 }, `IHM: velocidade ${Math.max(0, (ih.vel ?? 0) - 10)} %`);
    botao('velMais', 0.33, 0.07, 'Veloc. +10 %', { tipo: 'ihm', campo: 'vel', passo: 1 }, `IHM: velocidade ${Math.min(100, (ih.vel ?? 0) + 10)} %`);
    botao('spMenos', -0.33, -0.07, 'SP −10 cm', { tipo: 'ihm', campo: 'sp', passo: -1 }, `IHM: setpoint ${br(Math.max(0, (ih.sp ?? 0) - 0.1), 2)} m`);
    botao('spMais', 0.33, -0.07, 'SP +10 cm', { tipo: 'ihm', campo: 'sp', passo: 1 }, `IHM: setpoint ${br(Math.min(3, (ih.sp ?? 0) + 0.1), 2)} m`);
  }
  // 2) válvula HV-01: abertura atual no meio, Fechar à esquerda e Abrir à direita de quem olha
  if (!agir.perto && A.HV.distanceTo(headPos) < ALC_HV) {
    agir.perto = 'hv';
    vA.copy(A.HV); vDir.copy(vA).sub(headPos).setY(0).normalize(); vLado.crossVectors(vDir, vCima).normalize(); vA.addScaledVector(vCima, 0.2);
    tgHvInfo.s.position.copy(vA); tgHvInfo.por(`HV-01 · ${Math.round(e.cons * 100)} % aberta`, '#0a5fb4');
    for (const [id, dx, txt, passo] of [['hvFecha', -0.3, 'Fechar −20 %', -1], ['hvAbre', 0.3, 'Abrir +20 %', 1]]) { const b = BT[id]; b.txt = () => txt; b.m.position.copy(vA).addScaledVector(vLado, dx);
      const alvo = Math.round(Math.max(0, Math.min(1, e.cons + passo * 0.2)) * 100);
      l.push({ id, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: T_AGIR, txt, fazer: () => mandaComando({ tipo: 'hv', passo }, `HV-01 em ${alvo} % de abertura`) }); }
  }
  return l;
}
/** qual alvo o olhar atravessa: o raio do olhar é levado até a distância do alvo e comparado com o retângulo dele (de frente para a pessoa) */
function alvoNaMira(l) {
  for (const a of l) { vA.copy(a.pos).sub(headPos); const t = vA.dot(headDir); if (t < 0.15) continue; vA.addScaledVector(headDir, -t);
    vLado.crossVectors(headDir, vCima).normalize(); vB.crossVectors(vLado, headDir); if (Math.abs(vA.dot(vLado)) < a.meiaL && Math.abs(vA.dot(vB)) < a.meiaA) return a; }
  return null;
}
const soNoClique = () => cfg.comando === 'pc' && controle.pcVivo();   // comandando pelo PC, olhar não aciona nada: só o clique (pedido do Samuel)
function interagir(dt) {
  cabeca.getWorldPosition(headPos); headDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qPose)).normalize();
  const l = agir.alvos = menu.on ? [] : alvosDoOlhar(), a = alvoNaMira(l), id = a ? a.id : '';
  if (menu.on) agir.perto = '';
  if (agir.chegou) { agir.chegou = false; agir.foco = id; agir.t = 0; agir.armado = !id; }
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = true; } else if (a && agir.armado && !soNoClique()) { agir.t += dt; if (agir.t >= a.tempo) { agir.armado = false; agir.t = 0; a.fazer(); } }
  agir.txt = a ? a.txt : ''; const prog = a && agir.armado ? agir.t / a.tempo : 0, noPainel = agir.perto === 'painel' && !!modo, naHV = agir.perto === 'hv' && !!modo;
  const ih = (R && R.ihm) || {}, assIhm = noPainel ? `${ih.nivel}|${ih.vel}|${ih.sp}|${R.comm && R.comm.clpConectado}` : '';
  lupa.visible = noPainel; if (noPainel && assIhm !== agir.assIhm) lupa.material.map.needsUpdate = true; agir.assIhm = assIhm;   // a tela ampliada usa o MESMO desenho da IHM da porta
  tgHvInfo.s.visible = naHV; if (naHV) tgHV.s.visible = false;   // a etiqueta da válvula some enquanto os botões dela estão na tela
  for (const b of btOlhar) { b.m.visible = b.id.startsWith('hv') ? naHV : noPainel; if (b.m.visible) desenhaBotao(b, !!a && a.bt === b, a && a.bt === b ? prog : 0); }
  if (a) mira.visible = true;
  miraProg.visible = !!a && !a.bt && prog > 0.02; if (miraProg.visible) miraProg.geometry.setDrawRange(0, Math.max(1, Math.round(40 * prog)) * 6);
  tgAlvo.s.visible = !!a && !a.bt && !!modo; if (tgAlvo.s.visible) { tgAlvo.s.position.copy(a.pos); tgAlvo.s.position.y += 0.1; tgAlvo.s.position.z += 0.02; tgAlvo.por(a.txt, '#1c8a3a'); }
}
/** pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira */
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(); } else dicaNaFrente(R && !R.vrInterage ? 'Interação desligada na tela do PC' : 'Mire num comando do painel ou num botão da HV-01', 4); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  const p = PONTOS[pontoAt];
  if (p.segue && !pontoLivre) { const c = cena.tcp(), k = Math.min(1, 2.5 * dt); rig.position.x += (c.x - 0.65 - rig.position.x) * k; rig.position.y += (c.y + 0.25 - cfg.altura - rig.position.y) * k; rig.position.z += (c.z + 0.9 - rig.position.z) * k; }
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); interagir(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  // controle calado por 20 s: o menu do olhar passa a valer, para a pessoa não ficar presa; se o controle der sinal, o menu sai
  if (modo && cfg.comando !== 'olhar') { if (!avisouCtl && !ultCtl && performance.now() - tEntrou > 20000) { avisouCtl = true; dicaNaFrente(cfg.comando === 'pc' ? 'PC sem sinal: olhe para os pés, o menu abre' : 'Controle sem sinal: olhe para os pés, o menu abre', 12); } else if (avisouCtl && ultCtl) avisouCtl = false; }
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

// ---------------------------------------------------------------- ligação com o simulador (a mesma corrente de eventos da tela do PC)
// [TQ-01] o estado vem pelo mesmo WebSocket da tela do PC (wss:// nesta porta), com ?vr=1 para o servidor contar o celular.
// Esta página só ESCUTA o WebSocket: o servidor nem lê o que um celular de óculos mandar por ele.
let ws = null;
function ligar() {
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/?vr=1'); } catch (e) { setTimeout(ligar, 2000); return; }
  ws.onmessage = (m) => { let d; try { d = JSON.parse(m.data); } catch (e) { return; } if (d.ctl) { controle.doPC(d.ctl); return; } if (!d.estado) return;
    R = L = d.estado; tUltR = performance.now(); cena.update(R); st('#stSim', 'ok', 'Ligado ao simulador');
    st('#stAgir', R.vrInterage ? 'ok' : 'esp', R.vrInterage ? 'Você pode mexer no painel, na IHM e na válvula HV-01' : 'Você só observa: a interação está desligada na tela do PC'); };
  ws.onclose = () => { st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC'); setTimeout(ligar, 2000); };
  ws.onerror = () => { try { ws.close(); } catch (e) { /* já fechou */ } };
}
ligar();

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Estação 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

// escolha do comando: cada opção mostra só o que serve para ela, e a página avisa quando a escolha não combina com o aparelho
const NO_IPHONE = ehIOS(), NO_ANDROID = /Android/i.test(navigator.userAgent);
function avisaControle() {
  if (cfg.comando === 'olhar') st('#stCtl', 'ok', 'Sem controle: você comanda pelo olhar');
  else if (cfg.comando === 'pc') { if (!ultCtl) st('#stCtl', 'esp', 'Computador: no PC, clique em "Comandar por este computador"'); else st('#stCtl', 'ok', 'Computador comandando'); }
  else if (cfg.comando === 'android' && NO_IPHONE) st('#stCtl', 'erro', 'Este aparelho é um iPhone: escolha "Controle no iPhone"');
  else if (cfg.comando === 'ios' && NO_ANDROID) st('#stCtl', 'erro', 'Este aparelho é um Android: escolha "Controle no Android"');
  else if (!ultCtl) st('#stCtl', 'esp', 'Controle: empurre o joystick para a frente');
  else if (controle.comoMouse()) st('#stCtl', 'ok', 'Controle pronto, no modo mouse: segure o A para andar, toque curto clica');
  else if (!controle.frenteCerta()) st('#stCtl', 'ok', 'Controle respondendo: agora empurre o joystick para a frente');
  else st('#stCtl', 'ok', 'Controle pronto');
}
telaDeTeste = criarTesteDoControle(controle, () => cfg.comando);
function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = !li.dataset.so.split(' ').includes(cfg.comando); telaDeTeste.modo(); avisaControle(); }
for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); controle.limpar(); ultCtl = ''; mostraComando(); } }); mostraComando();
window.addEventListener('pagehide', () => { if (modo) mandaPose(0, true); });
let trava = null, tinhaTelaCheia = false, tBarra = 0;
async function travaTela() { try { if (navigator.wakeLock) trava = await navigator.wakeLock.request('screen'); } catch (e) { /* o aparelho não deixa */ } }
document.addEventListener('visibilitychange', () => { if (modo && document.visibilityState === 'visible') travaTela(); });
function pegaFoco() { const f = controle.usaCampo() ? $('#campoTeclado') : document.body; if (f !== document.body) { f.classList.add('fora'); document.body.append(f); } try { f.focus({ preventScroll: true }); } catch (e) { /* segue sem foco */ } }
window.addEventListener('pointerup', () => { if (modo && cfg.comando === 'ios' && controle.usaCampo()) pegaFoco(); });   // tocar na tela tira o foco: devolve
async function entrar(m) {
  if (cfg.comando === 'ios') pegaFoco();   // o iPhone só entrega as letras do controle à página que está em foco
  // iPhone: o giroscópio precisa de permissão, pedida no toque do botão
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') st('#stGiro', 'erro', 'Giroscópio negado: sem ele a cena não acompanha a cabeça'); } } catch (e) { /* sem giroscópio */ }
  modo = m; $('#preparo').hidden = true; controle.limpar(); controle.pedirFrente(false); controle.emVR(true); document.body.classList.toggle('sem-seta', cfg.comando === 'android'); recentrarNoGiro = true; pontoLivre = false;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); tinhaTelaCheia = true; } catch (e) { tinhaTelaCheia = false; }
  try { if (m === 'vr' && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* iPhone não trava: aparece o aviso de deitar o celular */ }
  travaTela(); irPonto(pontoAt, true); dicaEntrada(); tEntrou = performance.now(); avisouCtl = false; aviso(m === 'vr' ? 'Olhe em volta. Este painel fica à sua esquerda.' : 'Mova o celular (ou arraste) para olhar em volta.');
}
function sair() {
  if (!modo) return; modo = null; controle.pedirFrente(true); controle.emVR(false); document.body.classList.remove('sem-seta'); mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true;
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
  try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
function mostraBarra() { $('#barraVR').hidden = false; tBarra = performance.now(); setTimeout(() => { if (performance.now() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
$('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
