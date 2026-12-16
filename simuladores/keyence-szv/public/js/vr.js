// Realidade virtual do simulador Keyence SZ-V: o celular no óculos (VR Box e parecidos) mostra a MESMA célula da tela do PC, ao vivo.
// Veio do módulo da skill "realidade-virtual-simuladores" (feito e testado no Yaskawa GP25). O que é próprio do SZ-V está marcado com [SZ-V].
// - a cena é a de processo3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, avisos);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth, pelo teclado ou pelo menu do olhar;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - [SZ-V] quem entra "como pessoa" É uma pessoa na célula: o servidor põe as pernas dela no mundo do laser (a partir da pose que esta página já
//   manda para o espelho) e o SZ-V a detecta. Entrou na zona de proteção, a OSSD desliga e o robô para, como no real. Se o SZ-V não estiver
//   configurado, ou a zona estiver errada, o robô NÃO para.
// - [SZ-V] esta página manda duas coisas: a pose da cabeça e, desde a 1.5.2, o pedido de apertar uma botoeira da coluna de comando (RESET, PARTIDA,
//   PARADA, emergência). Só aperta quem é uma pessoa na célula e está junto da coluna, olhando para o botão: é o operador apertando, como no real.
//   Parâmetro, configuração, display e objetos da cena continuam fora do alcance do celular.
// - [SZ-V] anda-se com a mesma regra de colisão da tela (core/szv-colisao.js): ninguém atravessa parede, cerca, mesa, coluna, palete ou carrinho.
import * as THREE from 'three';
import { criarProcesso3D } from './processo3d.js';
import { criarDisplay } from './display.js';

const SZV = window.SZV, COL = window.SZV_COLISAO;
const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar', pessoa: true, corpo: true };   // [SZ-V] pessoa: true = o SZ-V me enxerga; false = só câmera · corpo: mostrar meu corpo ao olhar para baixo   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('szvvr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('szvvr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar';   // o QR Code da tela do PC já traz a escolha feita lá
  const q = new URLSearchParams(location.search).get('pessoa'); if (c) cfg.pessoa = q !== '0'; else if (q === '1' || q === '0') cfg.pessoa = q === '1'; }   // [SZ-V] idem: quem vem pelo QR Code é pessoa (o SZ-V enxerga), a menos que traga &pessoa=0 (só câmera)
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// [SZ-V] a cena é a mesma função da tela do PC, com o gancho de realidade virtual. O display do aparelho é desenhado aqui pelo mesmo display.js
// (mostra a tela de estado; os menus que o professor abre no PC são daquela tela e não aparecem aqui). Nenhuma das funções de comando faz nada.
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x');
let S = null, cfgSZV = null, versaoCfg = -1, tUltS = 0;
const lcd = document.createElement('canvas');
const display = criarDisplay({ canvas: lcd, enviar() {}, getCfg: () => cfgSZV, getHist: () => ({ det: [], erros: [], fotos: {} }), camera: () => null, aoMudar() {} });
const cena = criarProcesso3D($('#cenaVR'), { aoComando() {}, aoClicarDisplay() {}, displayCanvas: lcd, aoTecla() {} }, { id: meuId, leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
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

// [SZ-V] pontos de observação, escolhidos pela planta e conferidos por foto (apoio-testes/fotos-vr.js). pos/olha em mm, nos eixos do SZ-V
// (x à direita, y para a frente do scanner; paraThree converte). Com a configuração de exemplo, a zona de proteção vai de x -1500 a 1500 e
// y até 1600; a de aviso, de x -1750 a 2600 e y até 2900. Todos os pontos do chão ficam FORA das zonas: ninguém nasce parando o robô.
// alt = altura dos olhos, se não for a do chão (lá de cima a pessoa não é detectada: não está com os pés no piso).
const PONTOS = [
  { nome: 'Área do operador, visão geral', pos: [1800, 4800], olha: [0, 300] },
  { nome: 'De frente para o SZ-V, fora das zonas', pos: [0, 3500], olha: [0, 0] },
  { nome: 'Coluna de comando', pos: [-2300, 2050], olha: [-2300, 900] },      // a 0,94 m da porta: os botões ficam ao alcance (ALCANCE_BOTAO = 1,3 m)
  { nome: 'Ao lado da célula, vendo o robô', pos: [-3500, -1900], olha: [0, -1550] },
  { nome: 'Esteira de saída', pos: [4100, -1500], olha: [2300, -2750] },
  { nome: 'Do alto', pos: [1500, 6300], olha: [0, 300], alt: 3.7, baixo: -0.5 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
// [SZ-V] o ponto pode estar ocupado (o professor deixou o carrinho ali): procura lugar livre em volta, pela mesma regra de colisão da tela
const outros = () => { const o = {}; if (S && S.moveis) for (const k of Object.keys(S.moveis)) o[k] = S.moveis[k].c; return o; };
function lugarLivre(x, y) { const o = outros(); if (COL.livre('pessoa', x, y, o)) return [x, y];
  for (let r = 300; r <= 1800; r += 300) for (let a = 0; a < 8; a++) { const c = [Math.round(x + r * Math.cos(a * Math.PI / 4)), Math.round(y + r * Math.sin(a * Math.PI / 4))]; if (COL.livre('pessoa', c[0], c[1], o)) return c; }
  return [x, y]; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  const l = p.alt ? p.pos : lugarLivre(p.pos[0], p.pos[1]), v = paraThree([l[0], l[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0;
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'zonas', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyZ: 'zonas', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'zonas', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comZonas = true, andando = false;   // [SZ-V] comZonas: zonas e plano do laser desenhados (no real são invisíveis)
function acao(a) {
  if (a === 'ponto' && bot.ok) { if (performance.now() - bot.ult > 500) apertar(bot.foco); return; }   // [SZ-V] com um botão da coluna na mira, o botão A (ou Enter) aperta esse botão em vez de trocar de ponto
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando · para parar, olhe para os pés' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // [SZ-V] o recurso do processo: esconder as zonas e o plano do laser. No real ninguém vê a zona; só se descobre onde ela está quando o robô para.
  else if (a === 'zonas') { comZonas = !comZonas; cena.opcao('zonas', comZonas); aviso(comZonas ? 'Zonas e laser visíveis' : 'Zonas ocultas, como no real'); }
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o SZ-V está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// [SZ-V] até onde dá para andar: a regra de colisão da tela (core/szv-colisao.js). A pessoa ocupa um círculo de 500 mm e desliza ao longo dos obstáculos.
const noChao = () => cabeca.position.y < 2.2 && rig.position.y === 0;            // no ponto "Do alto" a pessoa não está na célula
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt && !pontoLivre) { const l = lugarLivre(Math.round(rig.position.x * 1000), Math.round(-rig.position.z * 1000)); rig.position.set(l[0] / 1000, 0, -l[1] / 1000); cabeca.position.y = cfg.altura; }   // saiu andando do alto: volta para o chão
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    const q = COL.arrastar('pessoa', [rig.position.x * 1000, -rig.position.z * 1000], [(rig.position.x - Math.sin(h) * v) * 1000, -(rig.position.z - Math.cos(h) * v) * 1000], outros());
    rig.position.x = q[0] / 1000; rig.position.z = -q[1] / 1000; pontoLivre = true;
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
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// [SZ-V] etiquetas presas à cena: as mesmas três da tela do PC (SZ-V, robô e coluna de comando), com o texto ao vivo que a cena já calcula
const tgs = [etiqueta(1.0), etiqueta(1.15), etiqueta(1.15)];
// aviso preso ao olhar, logo abaixo do centro: muda de zona, troca de ponto, liga e desliga. Fica alguns segundos e some.
const tgHud = etiqueta(1.25); cabeca.add(tgHud.s); tgHud.s.position.set(0, -0.5, -1.5); tgHud.s.material.depthTest = false; tgHud.s.renderOrder = 1002; let tHudFim = 0;
function hud(txt, cor = '#0a5fb4', seg = 3) { tgHud.por(txt, cor); tHudFim = performance.now() + seg * 1000; }

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
// [SZ-V] o sexto botão é "Zonas" (no GP25 era a máscara de solda). A geometria da grade não mudou.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['zonas', () => (comZonas ? 'Zonas: visíveis' : 'Zonas: ocultas'), 1, -1]];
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
  menu.op += ((menu.on ? 1 : 0) - menu.op) * Math.min(1, 10 * dt); menu.g.position.y = cabeca.position.y; mira.visible = menu.on || bot.mira;
  const foco = menu.on ? miraNoMenu(o) : -1;
  if (abriu) { menu.foco = foco; menu.t = 0; menu.armado = false; }                 // o que já estava na mira ao abrir não conta
  else if (foco !== menu.foco) { menu.foco = foco; menu.t = 0; menu.armado = true; } else if (foco >= 0 && menu.armado) { menu.t += dt; if (menu.t >= MENU_TEMPO) { menu.armado = false; menu.t = 0; acao(menu.bt[foco].id); } }
  menu.bt.forEach((b, i) => { b.m.visible = menu.op > 0.02; b.m.material.opacity = menu.op; if (b.m.visible) desenhaBotao(b, i === foco, i === foco && menu.armado ? menu.t / MENU_TEMPO : 0); });
}
// ---- [SZ-V] botoeiras da coluna de comando: apertar com o olhar, ou com o botão A do controle
// Pedido do Samuel: quem invade a zona de óculos precisa dar RESET e PARTIDA sem tirar o óculos. Continua como no real: é preciso IR até a
// coluna (olhos a no máximo 1,3 m do botão, do lado da porta) e ser uma pessoa na célula. Olhando para um botão aparece um aro em volta dele.
// Pelo olhar, o arco verde fecha em 1,2 s e o botão é apertado; pelo controle, aperta-se com o botão A. O pedido vai ao servidor, que confere
// de novo a distância e segura o botão por 0,35 s (o RESET do SZ-V exige pelo menos 100 ms). A emergência trava e destrava, como o cogumelo.
// Depois de apertar pelo olhar, é preciso tirar o olhar do botão para armar de novo (ninguém aperta duas vezes sem querer).
const BOT = COL.BOTOEIRAS, BOT_TEMPO = 1.2, bot = { foco: '', ok: false, t: 0, armado: true, mira: false, ult: 0, dica: '', tDica: 0 };
const vOlho = new THREE.Vector3(), vDir = new THREE.Vector3(), qOlho = new THREE.Quaternion();
/** onde o olhar bate na porta da coluna: { id do botão na mira ou '', naPorta, dist (mm, dos olhos à porta), ex, ey } */
function olharNaColuna() {
  cabeca.getWorldPosition(vOlho); vDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qOlho));
  const ex = vOlho.x * 1000, ey = -vOlho.z * 1000, ez = vOlho.y * 1000, dx = vDir.x, dy = -vDir.z, dz = vDir.y, porta = COL.COLUNA.porta, r = { id: '', naPorta: false, dist: ey - porta, ex, ey };
  if (dy > -0.2 || ey <= porta) return r;                                         // de costas para a porta, ou atrás dela
  const t = (porta - ey) / dy, hx = ex + dx * t, hz = ez + dz * t; r.naPorta = Math.abs(hx - COL.COLUNA.x) < 400 && hz > 100 && hz < 2000;
  for (const id of Object.keys(BOT)) if (Math.hypot(hx - BOT[id].x, hz - BOT[id].z) < BOT[id].r) r.id = id;
  return r;
}
function dicaBotao(chave, txt, cor) { const t = performance.now(); if (bot.dica === chave && t - bot.tDica < 8000) return; bot.dica = chave; bot.tDica = t; hud(txt, cor || '#0a5fb4', 3.5); }
function apertar(id) {
  bot.armado = false; bot.t = 0; bot.ult = performance.now(); const nome = BOT[id].nome;
  fetch('api/vr/botao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: meuId, botao: id }) }).then((r) => r.json())
    .then((r) => { bot.resp = r; if (r.ok) hud(id === 'emerg' ? (r.v ? 'EMERGÊNCIA acionada' : 'EMERGÊNCIA destravada') : nome + ' apertado', id === 'emerg' && r.v ? '#c8281e' : '#1c8a3a', 3); else hud(r.erro || 'O botão não foi apertado', '#c98a00', 4); })
    .catch(() => hud('Sem ligação com o simulador', '#c8281e', 4));
}
function botoeiras(dt) {
  const o = modo && !menu.on ? olharNaColuna() : { id: '', naPorta: false, dist: 1e9 }, pessoa = cfg.pessoa && noChao();
  bot.mira = o.naPorta && o.dist < 2500;                                          // perto da coluna e olhando para ela: aparece a mira no centro do olhar
  let id = o.id, ok = !!id && pessoa && COL.alcancaBotao(id, o.ex, o.ey);
  if (o.naPorta && o.dist < 3000 && !pessoa) dicaBotao('cam', 'Só câmera não aperta botão: entre como pessoa', '#55606b');
  else if (o.naPorta && pessoa && o.dist > COL.ALCANCE_BOTAO && o.dist < 3000) dicaBotao('longe', 'Chegue mais perto da coluna para apertar');
  if (!ok) id = '';
  if (id !== bot.foco) { bot.foco = id; bot.t = 0; bot.armado = true; if (id) hud(cfg.comando === 'olhar' ? `${BOT[id].nome}: continue olhando para apertar` : `${BOT[id].nome}: aperte o botão A do controle`, '#0a5fb4', 2.5); }
  bot.ok = ok;
  if (ok && cfg.comando === 'olhar' && bot.armado) { bot.t += dt; if (bot.t >= BOT_TEMPO) apertar(id); }
  cena.mirarBotao(id, ok && bot.armado ? bot.t / BOT_TEMPO : 0);
}
// dica na frente dos olhos, logo ao entrar
const tgDica = etiqueta(1.5); let tDicaFim = 0;
function dicaNaFrente(txt, seg = 9) { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, '#5a3fc0'); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9, rig.position.y + cabeca.position.y - 0.28, rig.position.z - Math.cos(h) * 1.9); tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002; tDicaFim = performance.now() + seg * 1000; }

const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para os seus pés: aparece o menu' : 'Joystick anda · botão A troca de ponto');
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista.
// [SZ-V] é desta mesma pose que o servidor tira onde estão as pernas de quem entrou como pessoa ("pessoa: true" e com os pés no chão). É o único envio desta página.
const vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (poseIndo && t - tPose > 1000) poseIndo = false;                             // [SZ-V] um envio preso (Wi-Fi oscilou) não pode segurar os seguintes: é pela pose que o SZ-V enxerga a pessoa
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando, pessoa: cfg.pessoa && noChao(),
    corpo: !!cfg.corpo, botao: bot.foco, prog: Math.round((bot.armado ? bot.t / BOT_TEMPO : 0) * 20) / 20 };   // [SZ-V] para o espelho da tela do PC: se o corpo aparece e qual botão da coluna está na mira
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel, semHud) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; if (!semHud && modo) hud(t); }
// [SZ-V] onde estão os meus pés (mm, eixos do SZ-V): 12 cm atrás dos olhos, como na tela do PC e no servidor
function pes() { const h = rig.rotation.y + olhar().yaw; return [rig.position.x * 1000 + Math.sin(h) * 120, -rig.position.z * 1000 - Math.cos(h) * 120]; }
// estou dentro deste perfil de zona? (perfil = raio em mm de cada feixe; as pernas têm uns 150 mm de folga em volta do centro)
function naZona(perfil) { if (!perfil) return false; const [x, y] = pes(); let g = Math.atan2(y, x) / D2R; if (g < -90) g += 360; const i = SZV.indice(g); return i >= 0 && i < SZV.N && perfil[i] > 0 && Math.hypot(x, y) - 150 < perfil[i]; }
/** o que o SZ-V está fazendo COMIGO agora: [chave, frase curta (aviso no olhar), frase do painel, cor] */
function meuEstado() {
  if (!S) return ['', '', '', '#55606b'];
  if (!cfg.pessoa) return ['cam', 'Só câmera: o SZ-V não vê você', 'Você entrou como câmera: o SZ-V não enxerga você e nada na célula percebe a sua presença.', '#55606b'];
  if (!noChao()) return ['alto', 'Do alto: o SZ-V não vê você', 'Daqui de cima você não está na célula: o SZ-V não detecta.', '#55606b'];
  if (!S.energia || !S.temCfg || S.fase !== 'normal' || S.erro) return ['sem', 'Atenção: o SZ-V não está protegendo', 'Atenção: o SZ-V não está em operação normal. Ele não protege ninguém agora: o robô NÃO para se você entrar.', '#c98a00'];
  const z = cfgSZV && cfgSZV.bancos[S.banco] ? cfgSZV.bancos[S.banco].zonas : null;
  if (S.protDet && z && naZona(z.protA)) return ['prot', 'ZONA DE PROTEÇÃO: robô parado', 'Você está na ZONA DE PROTEÇÃO: o SZ-V desligou a OSSD e o robô ficou sem potência.', '#c8281e'];
  if (S.protDet) return ['protO', 'Zona de proteção invadida', 'A zona de proteção está invadida (não por você): OSSD desligada, robô sem potência.', '#c8281e'];
  if ((S.wADet || S.wBDet) && z && (naZona(z.warnA) || naZona(z.warnB))) return ['aviso', 'Zona de aviso: o robô continua', 'Você está na zona de aviso: o SZ-V sinaliza, a OSSD continua ligada. Mais um passo e o robô para.', '#c98a00'];
  if (S.botoes && S.botoes.emerg) return ['emerg', 'Emergência acionada', 'A emergência está acionada: vá até a coluna de comando e destrave o cogumelo (olhe para ele). Depois, RESET e PARTIDA.', '#c8281e'];
  if (S.interlock) return ['inter', 'Interlock: aperte RESET e PARTIDA na coluna', 'Zona livre, mas o SZ-V está em interlock: vá até a coluna de comando e aperte RESET e depois PARTIDA (é só olhar para o botão).', '#c98a00'];
  if (S.ossd && S.maq.k1 && S.maq.k2 && !S.maq.rodando) return ['parado', 'Robô parado: falta PARTIDA na coluna', 'Zona livre e OSSD ligada, mas o robô está parado: aperte PARTIDA na coluna de comando (é só olhar para o botão).', '#c98a00'];
  return ['livre', 'Fora das zonas: o SZ-V não detecta você', 'Fora das zonas: o SZ-V não detecta você.', '#1c8a3a'];
}
let estadoAnt = '';
// [SZ-V] painel e etiquetas: tudo aqui lê o estado deste simulador (S = o mesmo retrato que a tela do PC recebe, 10 vezes por segundo).
// No máximo 8 linhas grandes no painel: dentro do óculos, letra pequena não se lê.
function atualizaPainel(t) {
  if (t - tPainel < 180 || !S) return; tPainel = t;
  const semLig = performance.now() - tUltS > 2500, en = S.energia && S.fase !== 'startup', eu = meuEstado(), tw = S.maq.torre || {};
  if (modo && eu[0] !== estadoAnt) { if (estadoAnt || eu[0] !== 'livre') hud(eu[1], eu[3], eu[0] === 'prot' || eu[0] === 'sem' ? 6 : 4); estadoAnt = eu[0]; }   // mudou de zona: avisa no olhar
  const ossd = !en ? ['OSSD —', '#55606b'] : S.ossd ? ['OSSD ON', '#1c8a3a'] : ['OSSD OFF', '#c8281e'];
  const zona = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : S.erro ? ['ERRO ' + S.erro, '#c8281e'] : !en || !S.temCfg ? ['SEM PROTEÇÃO', '#c98a00'] : S.protDet ? ['PROTEÇÃO', '#c8281e'] : (S.wADet || S.wBDet) ? ['AVISO', '#c98a00'] : ['ZONAS LIVRES', '#1c8a3a'];
  const robo = S.maq.rodando ? (S.maq.reduzida ? 'Robô em ciclo, velocidade reduzida' : 'Robô em ciclo') : S.maq.k1 && S.maq.k2 ? 'Robô parado (aguarda PARTIDA)' : 'Robô sem potência (K1/K2 abertos)';
  const torre = [tw.verde && 'verde', tw.amarela && 'amarela', tw.vermelha && 'vermelha'].filter(Boolean).join(' + ') || 'apagada';
  const visor = !S.energia ? 'desligado' : S.display.linhas.join(' ').replace(/\s+/g, ' ').trim();
  const clp = S.celula.modo === 'clp' ? (S.celula.modbusOk ? 'comando pelo CLP' : 'CLP sem Modbus') : 'sem comunicação (fios)';
  let msg = eu[2], corMsg = eu[3] === '#c8281e' ? '#ff9d94' : eu[3] === '#c98a00' ? '#ffd76a' : eu[3] === '#1c8a3a' ? '#9df0b4' : '#c9d2d9';
  if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  const ass = [ossd[0], zona[0], S.interlock, visor, robo, torre, S.banco, S.crc, msg, clp, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena
  const vis = comEtiquetas && !!modo, cores = [zona[1], S.maq.rodando ? '#1c8a3a' : '#c8281e', '#0a5fb4'];
  cena.rotulos3D().forEach(([tit, txt, pos], i) => { const e = tgs[i]; if (!e) return; e.s.visible = vis; e.s.position.set(pos[0], pos[1] + 0.06, pos[2]); e.por(`${tit} · ${txt}`, cores[i]); });
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(ossd[0], ossd[1]); chip(zona[0], zona[1]); if (en && S.interlock) chip('INTERLOCK', '#c98a00');
  const linha = (y, txt, cor = '#fff', fonte2 = '600 46px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(148, 'SZ-V: ' + visor, '#9fd0ff', '500 42px ui-monospace, Consolas, monospace');
  linha(214, robo, S.maq.rodando ? '#9df0b4' : '#ff9d94');
  linha(280, `K1/K2 ${S.maq.k1 && S.maq.k2 ? 'fechados' : 'abertos'} · torre ${torre}`, '#d5dde2', '500 42px system-ui, Arial');
  linha(344, S.temCfg ? `Bank${S.banco} · código ${S.crc}${cfgSZV ? ' · resposta ' + cfgSZV.prot.resp + ' ms' : ''}` : 'SZ-V sem configuração', '#d5dde2', '500 42px system-ui, Arial');
  if (msg) { g.font = '600 38px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '), ls = ['']; for (const w of pal) { const k = ls.length - 1; if (g.measureText(ls[k] + ' ' + w).width < 950 || !ls[k]) ls[k] += (ls[k] ? ' ' : '') + w; else if (ls.length < 3) ls.push(w); else { ls[2] = ls[2].replace(/.{0,3}$/, '…'); break; } } ls.forEach((l, i) => g.fillText(l, 32, 414 + i * 46)); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${cfg.pessoa ? 'como pessoa' : 'só câmera'} · ${clp}`, 32, 574);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  // [SZ-V] o meu corpo (peito, braços, pernas e botas, sem cabeça): aparece quando olho para baixo, só para quem entrou como pessoa
  cena.meuCorpo(rig.position.x, rig.position.z, rig.rotation.y + olhar().yaw, !!modo && cfg.pessoa && cfg.corpo && noChao(), cabeca.position.y / 1.65, olhar().pitch);
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); botoeiras(dt); menuDoOlhar(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; tgHud.s.visible = !!modo && !menu.on && performance.now() < tHudFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  // desenho: no óculos, uma metade da tela para cada olho (a sombra é calculada uma vez só)
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    renderer.setScissorTest(true);                                                 // a sombra é da cena (recalculada 15x/s) e serve aos dois olhos
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// ---------------------------------------------------------------- ligação com o simulador (a mesma corrente de eventos da tela do PC)
// [SZ-V] a mesma corrente da tela do PC (um retrato completo, 10 vezes por segundo), com ?vr=1 para o servidor contar o celular.
// As zonas vêm de /api/config, buscadas quando a versão da configuração muda (igual à tela do PC).
async function carregarCfg() { const v = S.versaoCfg; versaoCfg = v; try { const r = await (await fetch('api/config')).json(); cfgSZV = r.cfg; versaoCfg = r.versao; cena.atualizar(S, cfgSZV); } catch (e) { versaoCfg = -1; } }
const ev = new EventSource('api/eventos?vr=1');
ev.onmessage = (m) => { let n; try { n = JSON.parse(m.data); } catch (e) { return; } S = n; tUltS = performance.now(); if (S.versaoCfg !== versaoCfg) carregarCfg(); display.atualizar(S); display.desenhar(); cena.atualizar(S); st('#stSim', 'ok', 'Ligado ao simulador'); };
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Célula 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cCorpo', 'corpo'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; }
for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }); mostraComando();
// [SZ-V] quem eu sou na célula: pessoa (o SZ-V me enxerga) ou só câmera. Vem escolhido no QR Code; dá para trocar aqui, antes de entrar.
for (const r of document.querySelectorAll('input[name=quem]')) { r.checked = (r.value === 'pessoa') === !!cfg.pessoa; r.addEventListener('change', () => { if (r.checked) { cfg.pessoa = r.value === 'pessoa'; guardar(); } }); }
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
  travaTela(); irPonto(pontoAt, true); dicaEntrada(); tEntrou = performance.now(); avisouCtl = false; estadoAnt = ''; aviso(m === 'vr' ? 'Olhe em volta. Este painel fica à sua esquerda.' : 'Mova o celular (ou arraste) para olhar em volta.', false, true);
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
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { irPonto(pontoAt + 1); mostraBarra(); };   // direto: o toque na tela nunca aperta botão da coluna
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);

