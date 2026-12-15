// Realidade virtual do simulador KUKA KR AGILUS: o celular no óculos (VR Box e parecidos) mostra a MESMA célula do simulador, ao vivo.
// Módulo padrão do HUB de Simuladores (skill realidade-virtual-simuladores, nascido no Yaskawa GP25). O que é próprio deste simulador
// está marcado com "[KUKA n]" (n = número da marca de adaptação do módulo). O resto é igual em todo simulador e está testado como está:
// dois olhos, giroscópio, controle, menu do olhar, espelho, entrar e sair. Não mexa nele sem motivo.
// - a cena é a de cena3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, alcance do robô);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - só observa: esta página não manda comando nenhum ao robô.
import * as THREE from 'three';
import { criarCena } from './cena3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// [KUKA 1] chave do armazenamento própria deste simulador, para um simulador não ler os ajustes do outro
try { Object.assign(cfg, JSON.parse(localStorage.getItem('kukavr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('kukavr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// [KUKA 2] a MESMA função de cena da tela do PC, com o gancho de realidade virtual. Os cliques na célula (porta, emergência, partida...) não fazem
//     nada aqui: acao() é vazia. Na linha seguinte fica desligado o que só serve à tela do PC (rótulos HTML, pontos ensinados, eixos, rastro, envelope).
const cena = criarCena($('#cenaVR'), { acao() {} }, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
for (const k of ['rotulos', 'pontos', 'eixos', 'rastro', 'envelope']) cena.opcao(k, false);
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

// ---------------------------------------------------------------- pontos de observação
// [KUKA 3] escolhidos pela planta e conferidos por foto. pos/olha em mm no sistema WORLD do robô (o robô fica em 0,0; o processo, do lado +X;
//     a porta da célula e a coluna de comando, do lado -X), convertidos por paraThree. alt = altura dos olhos, se não for a do chão.
//     segue: true = "carona" presa ao TCP da ferramenta (cena.tcp()); ver também [4].
//     A célula muda com o cenário escolhido na tela do PC, então a lista é: os de ANTES + os do CENÁRIO atual + os de DEPOIS.
//     O guia (tools/gerar-guia.js) lê o bloco entre PONTOS-INICIO e PONTOS-FIM: só dados ali dentro.
// PONTOS-INICIO
const PONTOS_ANTES = [
  { nome: 'Corredor, visão geral da célula', pos: [-3300, -3000], olha: [300, -100] },
  { nome: 'Coluna de comando (operador)', pos: [-2600, 300], olha: [-1300, 700] },
  { nome: 'Porta da célula', pos: [-2700, -225], olha: [0, -100] },
  { nome: 'Dentro da célula, ao lado do robô', pos: [-800, -1300], olha: [350, 0] },
];
const PONTOS_CENARIO = {
  treinamento: [{ nome: 'Bancada de treinamento, pelo gradil', pos: [2800, -250], olha: [640, 0] }],
  pickplace: [{ nome: 'Esteira e gabarito, pelo gradil', pos: [2800, -250], olha: [550, 0] }],
  paletizacao: [{ nome: 'Esteira e palete, pelo gradil', pos: [2800, -250], olha: [550, 0] }],
  caixas: [
    { nome: 'Entrada das caixas (seladora e túnel)', pos: [-1400, -3900], olha: [560, -2700] },
    { nome: 'Saída de paletes (cortina de luz)', pos: [-600, 3300], olha: [350, 1300] },
  ],
  maquina: [{ nome: 'Máquina CNC e racks, pelo gradil', pos: [300, -2900], olha: [850, 0] }],
};
const PONTOS_DEPOIS = [
  { nome: 'Do alto', pos: [-2700, -2900], olha: [350, 0], alt: 4.3, baixo: -0.62 },
  { nome: 'Carona na ferramenta do robô', segue: true },
];
// PONTOS-FIM
const PONTOS = PONTOS_ANTES.concat(PONTOS_DEPOIS);                                // até chegar o estado do simulador; depois, montaPontos()
// de onde a carona olha a ferramenta, em metros da cena a partir do TCP [x, y (altura), z]. Padrão: à frente e à direita da ferramenta (lado +X, -Y do robô),
// 35 cm acima: vê a garra de frente, com o robô atrás. Na máquina CNC a vista é pelo lado da porta, para enxergar a morsa lá dentro.
const CARONAS = { maquina: [-0.55, 0.55, 1.05] }, CARONA_PADRAO = [0.85, 0.35, 0.85], carona = () => CARONAS[cenAt] || CARONA_PADRAO;
let pontoAt = 0, veuOp = 0, pontoLivre = false, cenAt = null;                    // pontoLivre: já saiu andando do ponto de observação
function montaPontos(cen) {              // o professor trocou o cenário na tela do PC: a lista de pontos acompanha a célula
  const nome = PONTOS[pontoAt] && PONTOS[pontoAt].nome, primeira = cenAt === null; cenAt = cen;
  PONTOS.length = 0; PONTOS.push(...PONTOS_ANTES, ...(PONTOS_CENARIO[cen] || []), ...PONTOS_DEPOIS);
  const i = PONTOS.findIndex((p) => p.nome === nome);
  if (i >= 0) pontoAt = i; else if (cena.pronto()) irPonto(0, !modo); else pontoAt = 0;      // o ponto em que a pessoa estava não existe neste cenário: volta ao primeiro
  if (!primeira && modo) aviso('O cenário da célula foi trocado na tela do PC');
}
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  // [KUKA 4] carona: de onde se olha o TCP da ferramenta (CARONA, em metros da cena a partir dele). O mesmo deslocamento aparece em quadro().
  if (p.segue) { const t = cena.tcp(), C = carona(); rig.position.set(t.x + C[0], t.y + C[1] - cfg.altura, t.z + C[2]); cabeca.position.y = cfg.altura; encarar(t); }
  else { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'alcance', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyM: 'alcance', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'alcance', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comAlcance = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // [KUKA 11] ação própria deste simulador: 'alcance' mostra o envelope de trabalho do robô (ver [9]). Em 'recentrar', o centro de interesse é o robô (0, 0).
  else if (a === 'alcance') { comAlcance = !comAlcance; cena.opcao('envelope', comAlcance); noAlcance = false; aviso(comAlcance ? 'Alcance do robô visível: esfera de 1101 mm e círculo vermelho no piso' : 'Alcance do robô oculto'); if (comAlcance) dicaNaFrente('Círculo vermelho no piso = até onde o punho do robô chega', 7); }
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o robô está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// [KUKA 5] até onde dá para andar, em metros da cena (x = X do robô; z = -Y do robô), com folga: paredes em X -9,0 e +7,5 m e em Y -9,5 e +6,5 m;
//     do lado +X a folga é maior por causa dos centros de usinagem, do lado +Y por causa do porta-paletes e do lado -X pelos armários elétricos
const GALPAO = { x0: -8.2, x1: 5.1, z0: -5.2, z1: 8.9 };
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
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

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas, máscara de solda e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a solda, que fica para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const tinta = plano(0xc8281e, 998), veu = plano(0x000000, 1003);   // tinta: vermelho leve na vista quando a pessoa pisa dentro do alcance do robô (só com "Alcance" ligado)
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, larg, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// [KUKA 6] etiquetas presas à cena (preenchidas em atualizaPainel): o robô, o processo do cenário, a ferramenta, a proteção da célula e a cortina de luz
//     Textos curtos (até uns 22 caracteres) para a letra sair grande; o detalhe fica no painel. O tamanho acompanha a distância (ver atualizaPainel).
const tgRobo = etiqueta(0.9), tgProc = etiqueta(0.9), tgTcp = etiqueta(0.8), tgProt = etiqueta(0.85), tgCort = etiqueta(0.85), ETIQUETAS = [tgRobo, tgProc, tgTcp, tgProt, tgCort], vOlho = new THREE.Vector3();

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
// [KUKA 12] botões do menu do olhar: 6 lugares fixos (2 fileiras x 3 colunas); o sexto é o recurso deste simulador (Alcance do robô).
//     Não acrescente fileira nem coluna: a geometria abaixo foi medida para a pessoa não escolher sem querer.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['alcance', () => (comAlcance ? 'Alcance: visível' : 'Alcance: oculto'), 1, -1]];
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
let noAlcance = false;                 // a pessoa está pisando dentro do círculo de alcance do robô (só conta com "Alcance" ligado)
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, mascara: comAlcance /* o campo "mascara" do protocolo do módulo = recurso do processo ligado; aqui, o alcance */, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, L = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
// [KUKA 7] aviso de segurança: o observador está dentro do gradil (no chão, não no ponto "Do alto" nem na carona).
function noChao() { return !(PONTOS[pontoAt].segue && !pontoLivre) && cabeca.position.y < 2.3 && Math.abs(rig.position.y) < 0.05; }
function dentroDaCerca() { const G = cena.geo(), a = paraThree([G.cerca.x0, G.cerca.y0, 0]), b = paraThree([G.cerca.x1, G.cerca.y1, 0]); return noChao() && rig.position.x > Math.min(a.x, b.x) && rig.position.x < Math.max(a.x, b.x) && rig.position.z > Math.min(a.z, b.z) && rig.position.z < Math.max(a.z, b.z); }
/** a pessoa pisa dentro do círculo de alcance: a projeção no piso da esfera de 1101 mm (centro no eixo A2), a mesma do "Envelope de trabalho" da tela do PC */
function dentroDoAlcance() { const A = cena.geo().alcance, c = paraThree([A.c[0], A.c[1], 0]); return noChao() && Math.hypot(rig.position.x - c.x, rig.position.z - c.z) < A.r / 1000; }
// [KUKA 8] painel e etiquetas: tudo aqui lê o estado DESTE simulador (R = estado rápido, L = estado lento), os mesmos que a tela do PC recebe.
//     Estrutura do módulo: (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas.
//     No máximo 8 linhas grandes no painel: dentro do óculos, letra pequena não se lê.
const MODOS = { T1: 'T1', T2: 'T2', AUT: 'AUT', EXT: 'AUT EXT' }, n1 = (v) => Number(v).toFixed(1).replace('.', ',');
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R || !L) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, c = R.cel, av = L.av || {}, cen = c.id, pr = R.emerg || R.emergCel, auto = (R.modo === 'AUT' || R.modo === 'EXT') && R.drives;
  const lin = L.sel && L.ed && L.ed.nome === L.sel.nome ? L.ed.linhas[R.pc] : null, txtLin = lin ? String(lin.txt).trim() : '';
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : pr ? ['EMERGÊNCIA', '#c8281e'] : R.col ? ['COLISÃO', '#c8281e'] : R.R === 'rodando' ? ['RODANDO', '#1c8a3a'] : R.R === 'parado' ? ['PROGRAMA PARADO', '#c98a00'] : R.movendo ? ['MOVENDO', '#1c8a3a'] : ['PARADO', '#55606b'];
  const fonte = L.rede && L.rede.fonte, clp = fonte === 'eip' ? 'CLP por EtherNet/IP' : fonte === 'modbus' ? 'CLP por Modbus TCP' : fonte === 'demo' ? (L.demonst ? 'CLP virtual (demonstração)' : 'CLP virtual') : 'CLP: aguardando';
  const prog = L.sel ? `${L.sel.nome}   linha ${R.pc + 1}` : 'Sem programa selecionado';
  // o que a ferramenta e o processo do cenário estão fazendo
  const preso = c.pecas.some((p) => p.g);
  const ferr = cen === 'caixas' ? (c.vacOk ? `Vácuo −${c.vac} kPa · caixa presa` : R.OUT[8] ? `Vácuo −${c.vac} kPa · sem vedação` : 'Ventosas sem vácuo') : cen === 'treinamento' ? 'Bico de cola' : `Garra ${preso ? 'fechada com peça' : 'aberta ' + n1(c.garra) + ' mm'}`;
  const proc = cen === 'caixas' ? (c.palDy > 0 ? `Trocando o palete · prontos ${c.paletes}` : `Palete ${av.noPaleteCx || 0} de 12 caixas · prontos ${c.paletes}`) : cen === 'paletizacao' ? `Palete ${av.noPalete || 0} de 12 caixas` : cen === 'pickplace' ? `Gabarito ${av.nosNinhos || 0} de 4 ninhos`
    : cen === 'maquina' ? (c.emCiclo ? `Máquina usinando · ${n1(c.tCiclo)} s` : `Usinadas ${av.usinadas || 0} · rack de saída ${av.naSaida || 0} de 3`) : `Contorno coberto ${Math.round((av.cobertura || 0) * 100)} %`;
  const procCurto = cen === 'caixas' ? (c.palDy > 0 ? 'Trocando o palete' : `Palete ${av.noPaleteCx || 0}/12 · prontos ${c.paletes}`) : cen === 'paletizacao' ? `Palete ${av.noPalete || 0}/12 caixas` : cen === 'pickplace' ? `Gabarito ${av.nosNinhos || 0}/4 ninhos`
    : cen === 'maquina' ? (c.emCiclo ? `Usinando · ${n1(c.tCiclo)} s` : `Usinadas ${av.usinadas || 0} · saída ${av.naSaida || 0}/3`) : `Contorno ${Math.round((av.cobertura || 0) * 100)} %`;
  const corProc = (cen === 'caixas' && (av.noPaleteCx || 0) >= 12) || (cen === 'paletizacao' && (av.noPalete || 0) >= 12) || (cen === 'pickplace' && (av.nosNinhos || 0) >= 4) || (cen === 'maquina' && (av.naSaida || 0) >= 3) ? '#1c8a3a' : '#0a5fb4';
  const prot = !R.porta ? ['Porta aberta', '#c8281e'] : !R.protOk ? ['Falta RESET PROTEÇÃO', '#c98a00'] : ['Proteção OK', '#1c8a3a'];
  const k = c.cort || {}, viol = k.i && !k.m, cort = k.m ? ['Muting: palete saindo', '#c98a00'] : viol ? ['Cortina INTERROMPIDA', '#c8281e'] : ['Cortina de luz ativa', '#1c8a3a'];
  // pisou dentro do círculo de alcance com "Alcance" ligado: aviso na frente dos olhos, uma vez por entrada
  const noAlc = comAlcance && !!modo && dentroDoAlcance(); if (noAlc && !noAlcance) dicaNaFrente('Você entrou no alcance do robô (1101 mm)', 5); noAlcance = noAlc;
  const kss = (L.msgs || []).filter((m) => m.tipo === 'ack' || m.tipo === 'status').pop();
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (kss) { msg = `Mensagem do smartPAD: ${kss.num ? 'KSS' + String(kss.num).padStart(5, '0') + ' ' : ''}${kss.texto}`; corMsg = '#ff9d94'; }
  else if (dentroDaCerca() && auto) { msg = 'Você está dentro da célula com o robô em automático. Na fábrica, isso não pode.'; corMsg = '#ff9d94'; }
  else if (noAlc) { msg = 'Você está dentro do alcance do robô: o punho chega até aqui.'; corMsg = '#ff9d94'; }
  else if (L.demonst) msg = 'Demonstração: um CLP virtual roda o processo em AUT EXT.';
  const ass = [R.modo, R.drives, estado[0], prog, txtLin, Math.round(R.pos.x), Math.round(R.pos.y), Math.round(R.pos.z), R.vTcp, ferr, proc, prot[0], cort[0], msg, clp, pontoLivre ? '' : pontoAt, cen, comPainel].join('~');
  // etiquetas presas à cena (posições em mm no sistema do robô; ficam 30 a 40 cm acima da peça, para não tapar)
  const vis = comEtiquetas && !!modo;
  tgRobo.s.visible = tgProc.s.visible = tgProt.s.visible = vis; tgRobo.s.position.copy(paraThree([0, 0, 1420])); tgRobo.por(`${MODOS[R.modo]} · ${estado[0]}`, estado[1]);
  const pProc = { caixas: [350, 600 + (c.palDy || 0), 640], paletizacao: [545, 385, 420], pickplace: [540, 410, 400], maquina: [1160, 0, 1330], treinamento: [650, 0, 450] }[cen] || [500, 0, 500];
  tgProc.s.position.copy(paraThree(pProc)); tgProc.por(procCurto, corProc);
  tgProt.s.position.copy(paraThree([-1150, -225, 1620])); tgProt.por(prot[0], prot[1]);
  tgCort.s.visible = vis && cen === 'caixas'; if (cen === 'caixas') { tgCort.s.position.copy(paraThree([-150, 1300, 1180])); tgCort.por(cort[0], cort[1]); }
  const mostraTcp = vis && (R.movendo || preso || c.vacOk); tgTcp.s.visible = mostraTcp; if (mostraTcp) { const p = cena.tcp(); tgTcp.s.position.set(p.x, p.y + 0.34, p.z); tgTcp.por(`${R.vTcp} mm/s${cen === 'caixas' ? (c.vacOk ? ' · −' + c.vac + ' kPa' : '') : preso ? ' · peça na garra' : ''}`, '#e0661a'); }
  // de longe a etiqueta cresce e de perto encolhe, para a letra ficar do mesmo tamanho aparente entre 1,7 m e 4,8 m
  cabeca.getWorldPosition(vOlho); for (const e of ETIQUETAS) { const k = lim(e.s.position.distanceTo(vOlho) / 2.8, 0.6, 1.7); e.s.scale.set(e.larg * k, e.larg * k * 112 / 512, 1); }
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(MODOS[R.modo], R.modo === 'T1' ? '#0a5fb4' : '#c98a00'); chip(R.drives ? 'ACIONAM. I' : 'ACIONAM. O', R.drives ? '#1c8a3a' : '#55606b'); chip(estado[0], estado[1]);
  const linha = (y, txt, cor = '#fff', fonte2 = '600 46px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(148, prog); linha(212, txtLin, '#9fd0ff', '500 44px ui-monospace, Consolas, monospace');
  linha(286, `TCP  X ${R.pos.x.toFixed(0)}  Y ${R.pos.y.toFixed(0)}  Z ${R.pos.z.toFixed(0)} mm · ${R.vTcp} mm/s`, R.movendo ? '#ff9a3d' : '#d5dde2', '600 44px system-ui, Arial');
  linha(362, ferr, '#fff', '600 44px system-ui, Arial');
  linha(436, proc, '#d5dde2', '500 42px system-ui, Arial');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 496); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 538); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${clp}`, 32, 576);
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
  const p = PONTOS[pontoAt];
  if (p.segue && !pontoLivre) { const c = cena.tcp(), C = carona(), k = Math.min(1, 2.5 * dt); rig.position.x += (c.x + C[0] - rig.position.x) * k; rig.position.y += (c.y + C[1] - cfg.altura - rig.position.y) * k; rig.position.z += (c.z + C[2] - rig.position.z) * k; }
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  // [KUKA 9] recurso deste simulador: "Alcance do robô". Com ele ligado a cena mostra o envelope de trabalho (a mesma opção da tela do PC: esfera de 1101 mm
  //     e círculo vermelho no piso) e a vista ganha um tom vermelho enquanto a pessoa pisa dentro do círculo. É o que só a realidade virtual mostra:
  //     sentir no corpo até onde o robô chega.
  const alvoT = comAlcance && modo && noAlcance ? 0.2 : 0; tinta.material.opacity += (alvoT - tinta.material.opacity) * Math.min(1, 8 * dt); tinta.visible = tinta.material.opacity > 0.01;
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
// [KUKA 10] o estado vem da mesma corrente de eventos (SSE) da tela do PC, com ?vr=1 para o servidor contar o celular
const ev = new EventSource('api/eventos?vr=1');
ev.addEventListener('r', (m) => { R = JSON.parse(m.data); tUltR = performance.now(); cena.rapido(R); if (R.cel.id !== cenAt) montaPontos(R.cel.id); st('#stSim', 'ok', 'Ligado ao simulador'); });
ev.addEventListener('l', (m) => { L = JSON.parse(m.data); cena.lento(L); });
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');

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

