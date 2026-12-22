// Realidade virtual do Sistema de Incêndio: o celular no óculos (VR Box e parecidos) mostra a MESMA casa de bombas do simulador, ao vivo.
// (Módulo de realidade virtual dos simuladores do HUB: veio do Yaskawa GP25; a interação pelo olhar, do Smar 4-20 mA.)
// - a cena é a de process3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - pelo olhar também se opera o painel de operação (chaves e botoeiras) e o volante do hidrante, por uma rota própria e de lista fechada
//   (api/vr/comando), e só enquanto a caixa "O que o óculos pode fazer" estiver marcada na tela do PC.
import * as THREE from 'three';
import { createProcess3D } from './process3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('incendiovr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('incendiovr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// a MESMA função de cena que a tela do PC usa, com o gancho de realidade virtual; os rótulos HTML ficam desligados (aqui as etiquetas são sprites)
const cena = createProcess3D($('#cenaVR'), {}, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
cena.opcao('rotulos', false);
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
  el.addEventListener('pointerdown', (e) => { arr = [e.clientX, e.clientY]; if (modo) mostraBarra(); });
  window.addEventListener('pointermove', (e) => { if (!arr || temGiro) return; olharYaw += (e.clientX - arr[0]) * 0.005; olharPitch = lim(olharPitch + (e.clientY - arr[1]) * 0.005, -1.4, 1.4); arr = [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', () => { arr = null; }); }

// ---------------------------------------------------------------- pontos de observação (metros, em planta: [x, z] da cena; a parede do fundo fica em z = -5 e o portão, em z = +11)
// Escolhidos pela planta e conferidos por foto. alt = altura dos olhos quando não é a do chão; baixo = inclinação inicial do olhar (sem giroscópio).
const PONTOS = [
  { nome: 'Entrada da casa de bombas', pos: [3.9, 3.2], olha: [0.3, -1.3] },
  { nome: 'Painel de operação', pos: [-4.8, -2.85], olha: [-4.8, -4.4], alt: 1.3 },
  { nome: 'Bombas principais', pos: [1.1, 2.5], olha: [-0.4, 0.2] },
  { nome: 'Bomba jockey', pos: [-2.9, 1.7], olha: [-3.6, -0.4] },
  { nome: 'Instrumentos, do alto', pos: [6.0, 1.05], olha: [6.0, -0.75], alt: 3.4 },
  { nome: 'Hidrante, no pátio', pos: [9.35, 2.95], olha: [8.35, 2.6] },
  { nome: 'Reservatório, no pátio', pos: [-7.6, 4.6], olha: [-9.0, -1.6] },
  { nome: 'Pátio, em frente à casa de bombas', pos: [10.6, 10.4], olha: [4.2, 2.6] },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  agir.chegou = true;                  // o que estiver na mira ao chegar não conta
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyM: 'fluxo', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'agir', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comFluxo = true, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // recurso do processo: as setas de fluxo sobre os tubos (didáticas). Ocultas, a casa de bombas fica como é de verdade.
  else if (a === 'fluxo') { comFluxo = !comFluxo; cena.opcao('fluxo', comFluxo); aviso(comFluxo ? 'Setas de fluxo ligadas: mostram por onde a água passa' : 'Setas de fluxo ocultas: a tubulação como ela é'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0.8, -0.6, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: as bombas estão à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
const GALPAO = { x0: -13.4, x1: 12.4, z0: -6.6, z1: 11.6 };                       // a cerca do pátio de utilidades, em metros da cena (com folga)
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }      // saiu andando de um ponto alto ou baixo: volta para a altura do chão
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
// etiquetas presas à cena (preenchidas em atualizaPainel): as três bombas, a pressão da rede e o hidrante
const tgB1 = etiqueta(0.95), tgB2 = etiqueta(0.95), tgBJ = etiqueta(0.7), tgP = etiqueta(0.8), tgH = etiqueta(0.72), tgAlvo = etiqueta(0.62);
tgAlvo.s.material.depthTest = false; tgAlvo.s.renderOrder = 1003;

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['fluxo', () => (comFluxo ? 'Fluxo: visível' : 'Fluxo: oculto'), 1, -1]];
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
let meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'); const vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (agir.txt ? ' · ' + agir.txt : ''), comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, L = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const KGF = 1 / 0.980665, fmtN = (v, d = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const AL = cena.alvos();               // pontos da cena, em metros: comandos do painel, volante do hidrante e onde prender as etiquetas
// painel e etiquetas: tudo aqui lê o estado DESTE simulador (R = o evento "state": status do CLP, configuração e R.sim, o processo).
// (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas. No máximo 8 linhas grandes.
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R || !L) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, s = R.sim, b1 = s.ssw[0], b2 = s.ssw[1], ligado = R.status === 'conectado';
  const estB = (x) => (x.fault ? [`falha ${x.fault}`, '#c8281e'] : x.state === 'accel' ? ['acelerando', '#c98a00'] : x.state === 'decel' ? ['desacelerando', '#c98a00'] : x.state === 'run' ? ['em operação', '#1c8a3a'] : ['parada', '#55606b']);
  const e1 = estB(b1), e2 = estB(b2), ej = s.jockeySpeed > 0.05 ? ['em operação', '#1c8a3a'] : ['parada', '#55606b'], hid = s.process.hydrant;
  const clp = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : ligado ? ['CLP LIGADO', '#1c8a3a'] : R.status === 'desconectado' ? ['SEM CLP', '#55606b'] : ['CLP: ' + String(R.status).toUpperCase(), '#c98a00'];
  const opera = R.config && R.config.vrInterage !== false, ma = (v) => ({ A: 'Auto', 0: '0', M: 'Man' }[v] || '?'), sel = { B1: 'B01', 0: '0', B2: 'B02' }[s.panel.B_SEL] || '?';
  const linB = (n, x, e) => `${n}: ${e[0]}${x.speed > 0.02 ? ` · ${fmtN(x.speed * 100)} % · ${fmtN(x.currentA, 1)} A` : ''}`;
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (b1.fault || b2.fault) { msg = `Soft-starter em falha (${b1.fault || b2.fault}). O rearme é feito no quadro, pela tela do PC.`; corMsg = '#ff9d94'; }
  else if (hid > 0) msg = 'Hidrante aberto: a pressão cai e o pressostato PB chama a bomba principal.';
  else if (!ligado) msg = 'Sem CLP ligado: as bombas não obedecem ao painel.';
  const ass = [clp[0], fmtN(s.pressure, 1), linB('B1', b1, e1), linB('B2', b2, e2), ej[0], s.pressostats.PJ.closed, s.pressostats.PB.closed, sel, s.panel.B1_MA, s.panel.B2_MA, s.panel.BJ_MA, Math.round(hid), opera, msg, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena
  const vis = comEtiquetas && !!modo;
  for (const [tg, onde] of [[tgB1, AL.etiquetas.main1], [tgB2, AL.etiquetas.main2], [tgBJ, AL.etiquetas.jockey], [tgP, AL.etiquetas.pressao], [tgH, AL.etiquetas.hidrante]]) { tg.s.visible = vis; tg.s.position.copy(onde); }
  tgB1.por(linB('Bomba 01', b1, e1), e1[1]); tgB2.por(linB('Bomba 02', b2, e2), e2[1]); tgBJ.por(`Jockey: ${ej[0]}`, ej[1]);
  tgP.por(`${fmtN(s.pressure, 2)} bar · ${fmtN(s.pressure * KGF, 2)} kgf/cm²`, '#0a5fb4'); tgH.por(hid > 0 ? `Hidrante aberto ${fmtN(hid)} %` : 'Hidrante fechado', hid > 0 ? '#c8281e' : '#55606b');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(clp[0], clp[1]); chip(`${fmtN(s.pressure, 2)} bar`, '#0a5fb4'); chip(opera ? 'ÓCULOS OPERA' : 'SÓ OBSERVA', opera ? '#5a3fc0' : '#55606b');
  const linha = (y, txt, cor = '#fff', fonte2 = '600 42px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  const tom = (e) => (e[1] === '#55606b' ? '#d5dde2' : e[1] === '#1c8a3a' ? '#7dffa0' : e[1] === '#c98a00' ? '#ffd76a' : '#ff9d94');
  linha(146, linB('Bomba 01', b1, e1), tom(e1)); linha(204, linB('Bomba 02', b2, e2), tom(e2)); linha(262, `Jockey: ${ej[0]}`, tom(ej));
  linha(320, `Pressostatos: PJ ${s.pressostats.PJ.closed ? 'fechado' : 'aberto'} · PB ${s.pressostats.PB.closed ? 'fechado' : 'aberto'}`, '#9fd0ff');
  linha(378, `Chaves: seleção ${sel} · B01 ${ma(s.panel.B1_MA)} · B02 ${ma(s.panel.B2_MA)} · jockey ${ma(s.panel.BJ_MA)}`, '#fff', '500 38px system-ui, Arial');
  linha(436, hid > 0 ? `Hidrante aberto ${fmtN(hid)} %` : 'Hidrante fechado', hid > 0 ? '#ff9a3d' : '#8d99a4');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 496); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 538); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${R.name || ''} · CLP ${R.config.host}:${R.config.port}`, 32, 576);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- INTERAÇÃO pelo olhar: o painel de operação e o volante do hidrante
// (bloco do módulo de realidade virtual do HUB, feito no Smar 4-20 mA; aqui os alvos são os deste simulador)
// Perto do painel (até 2,3 m): as seis botoeiras são alvos na própria porta, e ao lado de cada chave aparecem dois botões do olhar,
// um para girar para a esquerda e outro para a direita (a chave é pequena demais para se mirar em cada metade dela).
// Perto do hidrante (até 2,6 m): o volante é o alvo. Ficar olhando 0,9 s aciona (0,5 s para fechar o hidrante). Pelo controle, o botão C aciona na hora.
// Olhar reto ao chegar não escolhe nada, e o que já estava na mira ao chegar só vale depois que o olhar sai e volta.
const T_AGIR = 0.9, T_TIRAR = 0.5, BT_L = 0.15, BT_A = 0.063, ALC_PAINEL = 2.3, ALC_HIDRANTE = 2.6;
const NOME_BT = { B1_L: 'Liga bomba 01', B1_D: 'Desliga bomba 01', B2_L: 'Liga bomba 02', B2_D: 'Desliga bomba 02', BJ_L: 'Liga jockey', BJ_D: 'Desliga jockey' };
const NOME_CH = { B_SEL: 'Seleção', B1_MA: 'Bomba 01', B2_MA: 'Bomba 02', BJ_MA: 'Jockey' };
const agir = { foco: '', t: 0, armado: true, txt: '', alvos: [], chegou: false };
const btSel = []; for (const nome of Object.keys(AL.seletores)) for (const lado of [-1, 1]) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.scale.set(BT_L, BT_A, 1); m.renderOrder = 1001; m.visible = false; mundo3.add(m);
  btSel.push({ id: nome + (lado < 0 ? 'E' : 'D'), nome, lado, c, t, m, ass: '', pode: false, txt: () => '' }); }
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
cabeca.add(tgAlvo.s); tgAlvo.s.scale.set(0.3, 0.3 * 112 / 512, 1); tgAlvo.s.position.set(0, -0.075, -0.9);          // nome do alvo, logo abaixo da mira
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vLado = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
function mandaComando(d, bom) {
  d.sessao = sessao;
  fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json())
    .then((r) => { if (r.ok) { if (bom) aviso(bom, true); } else dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); }).catch(() => dicaNaFrente('Sem ligação com o simulador.', 5));
}
/** monta os alvos do olhar deste quadro: [{ id, pos, meiaL, meiaA, tempo, txt, fazer() }] */
function alvosDoOlhar() {
  const l = [], e = R; for (const b of btSel) b.pode = false;
  if (!e || !e.config || e.config.vrInterage === false || !modo) return l;
  if (AL.painel.distanceTo(headPos) < ALC_PAINEL && headPos.z > AL.painel.z + 0.3) {
    // as chaves: dois botões do olhar ao lado de cada uma (só o lado para o qual a chave ainda gira)
    for (const b of btSel) { const k = AL.seletores[b.nome], i = k.vals.indexOf(String(e.sim.panel[b.nome])), j = i + b.lado; b.pode = i >= 0 && j >= 0 && j < k.vals.length; if (!b.pode) continue;
      b.txt = () => (b.lado < 0 ? '◄ ' + k.nomes[j] : k.nomes[j] + ' ►'); b.m.position.set(k.pos.x + b.lado * 0.165, k.pos.y, k.pos.z + 0.03);
      l.push({ id: b.id, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: T_AGIR, txt: `${NOME_CH[b.nome]}: ${k.nomes[j]}`, fazer() { mandaComando({ tipo: 'chave', nome: b.nome, valor: k.vals[j] }, `Chave ${b.nome} em ${k.nomes[j]}`); } }); }
    // as botoeiras: a própria peça da porta é o alvo
    for (const [nome, pos] of Object.entries(AL.botoes)) l.push({ id: nome, pos, meiaL: 0.068, meiaA: 0.068, tempo: T_AGIR, txt: NOME_BT[nome], fazer() { mandaComando({ tipo: 'botao', nome }, `Botoeira apertada: ${NOME_BT[nome]}`); } });
  }
  if (AL.hidrante.distanceTo(headPos) < ALC_HIDRANTE) { const aberto = e.sim.process.hydrant > 0;
    l.push({ id: 'hidrante', pos: AL.hidrante, meiaL: 0.24, meiaA: 0.15, tempo: aberto ? T_TIRAR : T_AGIR, txt: aberto ? 'Fechar o hidrante' : 'Abrir o hidrante', fazer() { mandaComando({ tipo: 'hidrante', valor: aberto ? 0 : 100 }, aberto ? 'Hidrante fechado' : 'Hidrante aberto: a pressão da rede vai cair'); } }); }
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
  for (const b of btSel) { b.m.visible = b.pode && !menu.on && !!modo; if (b.m.visible) desenhaBotao(b, !!a && a.bt === b, a && a.bt === b ? prog : 0); }
  if (l.length) mira.visible = true;                                               // perto do que se pode operar, a mira fica à vista
  miraProg.visible = !!a && !a.bt && prog > 0.02; if (miraProg.visible) miraProg.geometry.setDrawRange(0, Math.max(1, Math.round(40 * prog)) * 6);
  tgAlvo.s.visible = !!a && !a.bt && !!modo; if (tgAlvo.s.visible) tgAlvo.por(a.txt, agir.armado ? '#1c8a3a' : '#55606b');
}
/** pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira */
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(); } else dicaNaFrente(R && R.config && R.config.vrInterage === false ? 'Interação desligada na tela do PC' : 'Mire numa botoeira, numa chave do painel ou no volante do hidrante', 4); }
// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  const p = PONTOS[pontoAt];
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); interagir(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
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

// ---------------------------------------------------------------- ligação com o simulador (a mesma corrente de eventos da tela do PC)
// O estado vem da MESMA corrente de eventos da tela do PC (um evento "state", 10 vezes por segundo), com ?vr=1 para o servidor contar o celular.
// Este simulador trabalha com sessões (uma por bancada): o QR Code traz a sessão da tela do PC que o mostrou (?sessao=s1).
// Sem ela (prévia aberta à mão), usa-se a primeira sessão do simulador.
let sessao = '', ev = null;
function ligarSessao(id) {
  sessao = id; meuId = (id + 'Q' + Math.random().toString(36).slice(2, 12)).slice(0, 22).padEnd(8, 'x');   // a tela do PC reconhece os óculos da sua sessão pelo começo do id
  ev = new EventSource(`api/sessions/${encodeURIComponent(id)}/stream?vr=1`);
  ev.addEventListener('state', (m) => { R = L = JSON.parse(m.data); tUltR = performance.now(); cena.update(R.sim); st('#stSim', 'ok', `Ligado ao simulador (${R.name || id})`); stAgir(); });
  ev.addEventListener('deleted', () => st('#stSim', 'erro', 'Esta sessão foi apagada na tela do PC: leia o QR Code de novo'));
  ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
}
{ const q = new URLSearchParams(location.search).get('sessao') || '';
  if (/^[a-z0-9]{1,12}$/i.test(q)) ligarSessao(q);
  else fetch('api/sessions').then((r) => r.json()).then((l) => { if (l && l[0]) ligarSessao(l[0].id); else throw new Error('sem sessão'); }).catch(() => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC')); }
function stAgir() { const on = !!(R && R.config && R.config.vrInterage !== false); st('#stAgir', on ? 'ok' : 'esp', on ? 'Você opera o painel e o hidrante pelo olhar' : 'Interação desligada na tela do PC: você só observa'); }

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Casa de bombas 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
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
