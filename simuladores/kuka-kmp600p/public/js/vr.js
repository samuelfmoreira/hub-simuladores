// Página de realidade virtual do simulador KUKA KMP 600P (módulo da skill realidade-virtual-simuladores, vindo do Yaskawa GP25).
// O celular no óculos (VR Box e parecidos) mostra a MESMA fábrica da tela do PC, ao vivo:
// - a cena é a de processo3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima;
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth, pelo teclado ou pelo olhar;
// - quem anda pelo chão é uma PESSOA para o AMR: os scanners enxergam as pernas, ele reduz, para e segue quando o caminho fica livre;
// - pelo olhar dá para apertar as botoeiras de chamada do AMR e os botões da coluna QC-01 (lista fechada no servidor; a tela do PC desliga).
// Esta página só faz dois envios: a pose (api/vr/pose) e os comandos do óculos (api/vr/comando).
import * as THREE from 'three';
import { criarProcesso3D } from './processo3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('kmp600vr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('kmp600vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
const MAPA = await (await fetch('api/mapa')).json(), idVR = Math.random().toString(36).slice(2, 12).padEnd(6, 'x');
const cena = criarProcesso3D($('#cenaVR'), MAPA, new Proxy({}, { get: () => () => {} }), { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro, id: idVR });
for (const k of ['rotulos', 'qualidade']) cena.opcao(k, false);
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
// ---------------------------------------------------------------- pontos de observação (mm no sistema do robô: o R1 fica em 0,0; a carroceria, do lado +X)
const PONTOS = [      // metros da planta (x para leste, y para sul); conferidos por foto
  { nome: 'Corredor central, visão geral', ver: 'a produção inteira: linha, coluna QC-01, célula e a porta rápida; o AMR passa na sua frente', pos: [9.0, 10.0], olha: [13.5, 4.0] },
  { nome: 'Coluna de comando QC-01', ver: 'a coluna com a IHM; aqui aparecem os botões S1, S2, S3 e S0 para apertar pelo olhar', pos: [10.8, 6.95], olha: [10.8, 5.6] },
  { nome: 'Linha de montagem · robô KR 10', ver: 'o KR 10 colocando a tampa na carcaça com a esteira andando', pos: [13.6, 0.72], olha: [12.55, 2.2], baixo: -0.25 },
  { nome: 'Célula · robô GP25 (fora do gradil)', ver: 'o GP25 trocando a peça no centro de usinagem, visto através do gradil', pos: [14.2, 4.3], olha: [16.7, 2.7] },
  { nome: 'Injetora · robô de extração', ver: 'o molde abrindo e o robô cartesiano tirando a peça', pos: [11.2, 10.4], olha: [10.0, 12.85] },
  { nome: 'Bancada colaborativa · UR5e', ver: 'o UR5e aparafusando as 4 bombas, sem gradil', pos: [16.6, 10.9], olha: [16.6, 12.5], baixo: -0.2 },
  { nome: 'Do alto', ver: 'o arranjo da fábrica e as rotas do AMR, de 4,4 m de altura', pos: [13.0, 14.6], olha: [13.0, 7.0], alt: 4.4, baixo: -0.42 },
  { nome: 'Carona atrás do AMR', ver: 'você segue o AMR a 2,6 m, por todo o trajeto', segue: true },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  if (p.segue) { const a = cena.amr(); rig.position.set(a.x - 2.6 * Math.cos(a.th), 0, a.z - 2.6 * Math.sin(a.th)); cabeca.position.y = 1.9; encarar(new THREE.Vector3(a.x + Math.cos(a.th), 0, a.z + Math.sin(a.th))); }
  else { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyM: 'campos', KeyF: 'agir', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comMascara = false, comCampos = true, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  else if (a === 'campos') { comCampos = !comCampos; cena.opcao('campos', comCampos); cena.opcao('rota', comCampos); aviso(comCampos ? 'Campos de proteção e rota do AMR visíveis' : 'Campos de proteção e rota ocultos'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(cena.tcp()); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o AMR está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
const GALPAO = { x0: 0.45, x1: 25.55, z0: 0.45, z1: 15.55 };                      // piso do galpão, em metros da cena (com folga das paredes)
function chaoLivre(x, z) {
  for (const k of (MAPA.corpos || [])) { const r = k.r; if (x > r[0] - 0.22 && x < r[2] + 0.22 && z > r[1] - 0.22 && z < r[3] + 0.22) return false; }
  if (R) { if (R.planta.porta.pos < 0.9 && Math.abs(x - MAPA.sala.divisoria) < 0.3 && z > MAPA.sala.portaY0 && z < MAPA.sala.portaY1) return false;
    const a = R.amr, dx = x - a.x, dz = z - a.y, c = Math.cos(a.th), sn = Math.sin(a.th); if (Math.abs(dx * c + dz * sn) < 0.74 && Math.abs(-dx * sn + dz * c) < 0.59) return false; }
  return true;
}
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.segue || p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }      // saiu andando da carona ou do alto: volta para o chão
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    // a pé não se atravessa máquina, bancada, gradil nem o AMR (os mesmos corpos que o scanner dele enxerga); preso dentro de um, sai andando
    const x0 = rig.position.x, z0 = rig.position.z; let nx = lim(x0 - Math.sin(h) * v, GALPAO.x0, GALPAO.x1), nz = lim(z0 - Math.cos(h) * v, GALPAO.z0, GALPAO.z1);
    if (!chaoLivre(nx, nz)) { if (chaoLivre(nx, z0)) nz = z0; else if (chaoLivre(x0, nz)) nx = x0; else if (chaoLivre(x0, z0)) { nx = x0; nz = z0; } }
    rig.position.x = nx; rig.position.z = nz; pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas, máscara de solda e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a solda, que fica para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const mascara = plano(0x031c0a, 998), veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const tgAmr = etiqueta(0.95), tgLin = etiqueta(0.85), tgInj = etiqueta(0.85), tgCel = etiqueta(0.85);

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['campos', () => (comCampos ? 'Campos: visíveis' : 'Campos: ocultos'), 1, -1]];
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
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
const meuId = idVR, vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, mascara: comMascara, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, L = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const p4 = (n) => String(n).padStart(4, '0');
function dentroDaCerca() { return rig.position.x > 14.8 && rig.position.x < 18.4 && rig.position.z > 0.6 && rig.position.z < 5.4 && cabeca.position.y < 2.3 && rig.position.y < 0.5; }
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, a = R.amr, P = R.planta, F = R.fleet, pct = (v) => Math.round(v * 100) + ' %', rk = (no) => P.racks.find((x) => x.no === no && !x.erguido);
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : a.energia !== 'on' ? ['DESLIGADO', '#55606b'] : a.emerg ? ['EMERGÊNCIA', '#c8281e'] : a.campo || a.paradaSeg ? ['PARADA DE SEGURANÇA', '#c8281e'] : a.obst ? ['OBSTÁCULO', '#8a3fd0'] : a.erro ? ['ERRO', '#c8281e'] : a.carregando ? ['CARREGANDO', '#0a5fb4'] : Math.abs(a.v) > 0.02 ? ['ANDANDO', '#1c8a3a'] : ['PARADO', '#55606b'];
  const job = F.jobs.find((x) => x.code === F.atual), clp = R.rede && R.rede.conectado ? (R.rede.demo ? 'CLP de demonstração' : 'CLP por Modbus TCP') : 'CLP: sem ligação';
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (dentroDaCerca() && P.cel.habilitado) { msg = 'Você está dentro do gradil com o robô em automático. Na fábrica, isso não pode.'; corMsg = '#ff9d94'; }
  else if (a.campo || a.paradaSeg) { msg = 'Alguém entrou no campo de proteção: o AMR parou. Ele volta sozinho 1 s depois de o campo ficar livre.'; corMsg = '#ff9d94'; }
  else if (a.obst) msg = 'O AMR vê um obstáculo no caminho: espera parado até a passagem ficar livre.';
  else if (a.led && a.led.txt) msg = 'Fita de LED: ' + a.led.txt;
  const lin = rk(25), inj = rk(27), cel = rk(26);
  const ass = [estado[0], a.modo, Math.round(a.soc), F.atual, job && job.status, Math.round(Math.abs(a.v) * 10), a.rack, lin && Math.round(lin.nivel * 20), inj && Math.round(inj.nivel * 20), cel && Math.round(cel.nivel * 16), P.linha.ligada, P.inj.habilitada, P.cel.fase, msg, clp, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena
  const vis = comEtiquetas && !!modo, t0 = cena.tcp();
  tgAmr.s.visible = tgLin.s.visible = tgInj.s.visible = tgCel.s.visible = vis;
  tgAmr.s.position.set(t0.x, (a.rack ? 2.0 : 0.75), t0.z); tgAmr.por(`KMP 600P · ${F.robo.statusTxt} · ${Math.abs(a.v).toFixed(1).replace('.', ',')} m/s · ${Math.round(a.soc)} %`, estado[1]);
  tgLin.s.position.set(12.6, 2.5, 1.9); tgLin.por(`Linha · ${lin ? 'kits ' + pct(lin.nivel) : 'sem rack'} · ${P.linha.ligada ? 'ligada' : 'parada'}`, P.linha.ligada ? '#1c8a3a' : '#c98a00');
  tgInj.s.position.set(9.3, 2.9, 12.85); tgInj.por(`Injetora · ${inj ? 'contentor ' + pct(inj.nivel) : 'sem contentor'} · ${P.inj.habilitada ? 'em ciclo' : 'parada'}`, P.inj.habilitada ? '#1c8a3a' : '#c98a00');
  tgCel.s.position.set(16.6, 2.75, 2.6); tgCel.por(`Célula · ${cel ? 'brutas ' + pct(cel.nivel) : 'sem bandeja'} · ${P.cel.falha ? 'segurança atuada' : P.cel.muting ? 'muting' : P.cel.fase === 'casa' ? (P.cel.tMaq > 0 ? 'usinando' : 'robô em casa') : 'trocando a peça'}`, P.cel.falha ? '#c8281e' : '#1c8a3a');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip('KMP 600P', '#f26a1b'); chip(estado[0], estado[1]); chip(`${Math.round(a.soc)} %`, a.soc < 30 ? '#c8281e' : '#1c8a3a');
  const linha = (y, txt, cor = '#fff', fonte2 = '600 46px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(148, job ? `Job ${job.nome || job.code}` : 'Sem job no Fleet'); linha(212, `${Math.abs(a.v).toFixed(2).replace('.', ',')} m/s · ${a.rack ? 'com o rack ' + a.rack : 'sem carga'} · Fleet: ${F.robo.statusTxt}`, '#9fd0ff', '500 42px system-ui, Arial');
  linha(286, `Linha: ${lin ? 'kits ' + pct(lin.nivel) : 'sem rack'} · ${P.linha.montados} prontos`, P.linha.ligada ? '#fff' : '#ffb84d');
  linha(350, `Injetora: ${inj ? 'contentor ' + pct(inj.nivel) : 'sem contentor'} · ${P.inj.produzidas} peças`, P.inj.habilitada ? '#fff' : '#ffb84d');
  linha(414, `Célula: ${cel ? 'brutas ' + pct(cel.nivel) : 'sem bandeja'} · ${P.cel.feitas} prontas`, P.cel.falha ? '#ff9d94' : '#fff');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 484); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 528); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${clp}`, 32, 576);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- interação: quem anda é uma pessoa para o AMR, e o olhar aperta botões
// Um só envio de comando (api/vr/comando). O servidor tem a lista fechada do que aceita; a caixa na janela do QR Code desliga tudo.
const comandoVR = (d) => fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!d.sair }).catch(() => {});
let tPes = 0, pesIndo = false, eraPessoa = false;
function mandaPessoa(t) {
  const noChao = !!modo && !!R && R.vrInterage !== false && cabeca.position.y < 2.3 && rig.position.y < 0.3 && !(PONTOS[pontoAt].segue && !pontoLivre);
  if (!noChao) { if (eraPessoa) { eraPessoa = false; comandoVR({ tipo: 'pessoa', id: meuId, sair: true }); } return; }
  if (pesIndo || t - tPes < 200) return; tPes = t; eraPessoa = true; pesIndo = true; comandoVR({ tipo: 'pessoa', id: meuId, x: +rig.position.x.toFixed(2), y: +rig.position.z.toFixed(2) }).finally(() => { pesIndo = false; });
}
// botões do olhar: aparecem a menos de 2,4 m do equipamento; ficar olhando 0,9 s aperta. O que já está na mira ao chegar não conta.
const BOTOES = [
  { id: 'b1', pos: [13.75, 1.5, 4.72], perto: [13.75, 4.6], txt: () => 'Chamar AMR · linha', fazer: () => comandoVR({ tipo: 'botao', k: 'b1' }) },
  { id: 'b2', pos: [13.75, 1.5, 12.02], perto: [13.75, 11.9], txt: () => 'Chamar AMR · injetora', fazer: () => comandoVR({ tipo: 'botao', k: 'b2' }) },
  { id: 'b3', pos: [17.8, 1.5, 5.56], perto: [17.8, 5.42], txt: () => 'Chamar AMR · célula', fazer: () => comandoVR({ tipo: 'botao', k: 'b3' }) },
  { id: 's1', pos: [10.32, 1.48, 5.86], perto: [10.8, 5.6], txt: () => 'S1 · Liga', fazer: () => comandoVR({ tipo: 'botao', k: 's1' }) },
  { id: 's2', pos: [10.64, 1.48, 5.86], perto: [10.8, 5.6], txt: () => 'S2 · Desliga', fazer: () => comandoVR({ tipo: 'botao', k: 's2' }) },
  { id: 's3', pos: [10.96, 1.48, 5.86], perto: [10.8, 5.6], txt: () => 'S3 · Reset', fazer: () => comandoVR({ tipo: 'botao', k: 's3' }) },
  { id: 's0', pos: [11.28, 1.48, 5.86], perto: [10.8, 5.6], txt: () => (R && R.planta.painel.s0 ? 'S0 · Destravar' : 'S0 · Emergência'), fazer: () => comandoVR({ tipo: 'emergencia', valor: !(R && R.planta.painel.s0) }) },
];
const TEMPO_AGIR = 0.9, agir = { foco: -1, t: 0, armado: false }, vCab = new THREE.Vector3(), vDir = new THREE.Vector3(), vAlvo = new THREE.Vector3();
for (const b of BOTOES) { b.c = document.createElement('canvas'); b.c.width = 400; b.c.height = 168; b.t = new THREE.CanvasTexture(b.c); b.t.colorSpace = THREE.SRGBColorSpace; b.ass = ''; b.x = 0; b.y = 0;
  b.m = new THREE.Sprite(new THREE.SpriteMaterial({ map: b.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); b.m.scale.set(0.27, 0.1134, 1); b.m.position.set(...b.pos); b.m.renderOrder = 1001; b.m.visible = false; mundo3.add(b.m); }
function alvosDoOlhar() { if (!modo || menu.on || !R || R.vrInterage === false || cabeca.position.y > 2.3) return []; return BOTOES.filter((b) => Math.hypot(rig.position.x - b.perto[0], rig.position.z - b.perto[1]) < 2.4); }
function alvoNaMira(lista) { cabeca.getWorldPosition(vCab); vDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qPose)); let melhor = -1, dMin = 0.085;
  lista.forEach((b, i) => { vAlvo.set(...b.pos).sub(vCab); const ao = vAlvo.dot(vDir); if (ao < 0.3) return; const d = vAlvo.addScaledVector(vDir, -ao).length(); if (d < dMin) { dMin = d; melhor = i; } }); return melhor; }
function interacaoDoOlhar(dt) {
  const lista = alvosDoOlhar(), foco = lista.length ? alvoNaMira(lista) : -1, id = foco >= 0 ? lista[foco].id : -1;
  if (!lista.length) agir.foco = -2;                                                   // -2 = longe dos botões
  else if (agir.foco === -2) { agir.foco = id; agir.armado = false; agir.t = 0; }       // acabou de chegar: o que já está na mira não conta
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = id !== -1; }
  else if (id !== -1 && agir.armado && cfg.comando === 'olhar') { agir.t += dt; if (agir.t >= TEMPO_AGIR) { agir.armado = false; agir.t = 0; lista[foco].fazer(); aviso(lista[foco].txt() + ': feito', true); } }
  for (const b of BOTOES) { const on = lista.includes(b); b.m.visible = on; if (on) desenhaBotao(b, b.id === id, b.id === id && agir.armado ? agir.t / TEMPO_AGIR : 0); }
  if (!menu.on) mira.visible = lista.length > 0;
}
function agirAgora() { const lista = alvosDoOlhar(), i = lista.length ? alvoNaMira(lista) : -1; if (i >= 0) { lista[i].fazer(); aviso(lista[i].txt() + ': feito', true); } else aviso('Olhe para um botão e aperte de novo'); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  const p = PONTOS[pontoAt];
  if (p.segue && !pontoLivre) { const a = cena.amr(), k = Math.min(1, 3 * dt); rig.position.x += (a.x - 2.6 * Math.cos(a.th) - rig.position.x) * k; rig.position.z += (a.z - 2.6 * Math.sin(a.th) - rig.position.z) * k; }
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); interacaoDoOlhar(dt); mandaPessoa(performance.now()); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  // máscara de solda: clara com o arco apagado, escurece na hora em que o arco abre (filtro de escurecimento automático)
  mascara.visible = false;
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
const ev = new EventSource('api/eventos?vr=1');
ev.onmessage = (m) => { R = L = JSON.parse(m.data); tUltR = performance.now(); cena.atualizar(R); st('#stSim', 'ok', 'Ligado ao simulador'); st('#stAgir', R.vrInterage === false ? 'esp' : 'ok', R.vrInterage === false ? 'Você só observa: a interação foi desligada na tela do PC' : 'Você é uma pessoa na fábrica: o AMR para se você entrar na frente; e o olhar aperta botões'); };
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Fábrica 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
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
  if (!modo) return; modo = null; mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true; if (eraPessoa) { eraPessoa = false; comandoVR({ tipo: 'pessoa', id: meuId, sair: true }); }
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
  try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
function mostraBarra() { $('#barraVR').hidden = false; tBarra = performance.now(); setTimeout(() => { if (performance.now() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
$('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
