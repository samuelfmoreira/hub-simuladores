// =====================================================================================================================
// Página de realidade virtual da Bancada de eletropneumática (celular no óculos tipo VR Box).
// Veio do modelo da skill realidade-virtual-simuladores (Yaskawa GP25 1.3.0, com a interação do Smar 4–20 mA 1.5.0).
// O que é igual para todo simulador (dois olhos, giroscópio, controle, menu do olhar, envio da pose, entrar e sair) ficou como no modelo.
// O que é desta bancada está marcado com "ADAPTADO [n]" (as 12 marcas do modelo) e "INTERAÇÃO".
// =====================================================================================================================
// - a cena é a de bancada3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, botões do olhar);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth, pelo teclado ou pelo olhar;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - a simulação roda na página do PC (este simulador não tem núcleo no servidor): o que se vê aqui é o retrato que a tela do PC publica, 20 vezes por segundo;
// - esta página manda só duas coisas: a pose da cabeça (para o espelho) e, quando a tela do PC permite, o acionamento de botoeiras, chave,
//   emergência e do manual das válvulas (api/vr/comando, lista fechada no servidor). Montar, ligar, fonte, compressor e ar ficam só no PC.
import * as THREE from 'three';
import { criarBancada3D } from './bancada3d.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// ADAPTADO [1] chave do armazenamento
try { Object.assign(cfg, JSON.parse(localStorage.getItem('epvr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('epvr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- o kit de peças (vem da tela do PC, pelo servidor)
// A bancada muda: o aluno tira e põe peças. A cena precisa da mesma lista de peças que a tela do PC está usando.
function prepararKit(k) { k.viasSet = new Set(); k.pn.forEach((c) => c.vias.forEach((v) => k.viasSet.add(`${c.id}:${v}`))); k.bornesSet = new Set(); k.el.forEach((c) => c.bornes.forEach((b) => k.bornesSet.add(`${c.id}:${b}`))); return k; }
async function pegaKit() {
  for (;;) {
    try { const r = await fetch('api/vr/fixos', { cache: 'no-store' }); if (r.ok) { const k = await r.json(); if (k && Array.isArray(k.pn) && Array.isArray(k.el)) return prepararKit(k); } st('#stSim', 'esp', 'Esperando a tela do simulador: abra o simulador no computador e deixe a tela dele à vista'); }
    catch (e) { st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC'); }
    await new Promise((r) => setTimeout(r, 1500));
  }
}
const F = await pegaKit();

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// ADAPTADO [2] criação da cena: a MESMA função que a tela do PC usa, com o gancho de realidade virtual. A página do celular não comanda a montagem:
//     tudo o que a cena pediria à tela (mover peça, avisar, escolher) cai em funções vazias.
const nada = () => {}, apiVazia = { enviar: () => Promise.resolve({ ok: false }), avisar: nada, sumiu: nada, escolher: nada, escolherFixo: nada, imagemCaiu: nada, sobre: nada, sobreLig: nada, corCabo: () => null };
const tam = new THREE.Vector2(); let tamAnt = '';
const cena = criarBancada3D($('#cenaVR'), F, apiVazia, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro, ponto: () => 2 * Math.tan((modo === 'vr' ? camE.fov : camMono.fov) * Math.PI / 360) / Math.max(1, tam.y) });
const { cena: mundo3, renderer, paraThree } = cena.tres;
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02, 90), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02, 90);
camE.position.x = -0.032; camD.position.x = 0.032; cabeca.add(camE, camD, camMono);            // 64 mm entre os olhos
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

// ADAPTADO [3] pontos de observação: escolhidos pela planta e conferidos por foto (tools/fotos-vr.py). pos/olha em metros, [x, z] da planta
//     (a bancada fica em x = 0; o quadro elétrico, no fundo, em z = -0,32; a frente da mesa, em z = +0,36; o compressor, em x = -2,55).
//     alt = altura dos olhos quando não é a da pessoa em pé; baixo = inclinação inicial do olhar sem giroscópio (rad); ver = o que se vê dali (vai para a tabela do guia).
// ---------------------------------------------------------------- pontos de observação
const PONTOS = [
  { nome: 'De frente para a bancada', ver: 'a bancada inteira, com o compressor e o reservatório à esquerda; é onde a pessoa nasce', pos: [0, 2.05], olha: [0, -0.2], baixo: -0.16 },
  { nome: 'Quadro elétrico: botoeiras e CLP', ver: 'a fonte, o S7-1200, as botoeiras, os relés e a sinalização; daqui se acionam as botoeiras', pos: [0, 0.92], olha: [0, -0.32], alt: 1.5, baixo: -0.05 },
  { nome: 'Placa pneumática: válvulas', ver: 'as válvulas, as reguladoras e os tubos, de cima; daqui se usa o acionamento manual das válvulas', pos: [-0.2, 1.02], olha: [-0.18, -0.08], alt: 1.42, baixo: -0.5 },
  { nome: 'Estação de processo', ver: 'o magazine, o carimbo, a rampa e a caixa de peças prontas', pos: [1.22, 0.98], olha: [0.42, 0.2], alt: 1.35, baixo: -0.42 },
  { nome: 'Lubrefil e entrada de ar', ver: 'o filtro regulador, o manômetro da rede e o bloco distribuidor', pos: [-0.52, 1.02], olha: [-0.66, -0.14], alt: 1.4, baixo: -0.42 },
  { nome: 'Compressor e reservatório', ver: 'o compressor de parafuso, o painel dele e o reservatório', pos: [-2.05, 1.9], olha: [-2.1, -0.2], baixo: -0.3 },
  { nome: 'Do fundo do laboratório', ver: 'o laboratório inteiro, de longe', pos: [2.3, 3.9], olha: [-0.9, -0.2], baixo: -0.1 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false; agir.chegou = true;
  // ADAPTADO [4] carona: esta bancada não tem peça que valha uma "carona"; todos os pontos são fixos
  const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0;
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyM: 'pressao', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comPressao = true, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // ADAPTADO [11] ações próprias: "pressão nos tubos" (o mesmo recurso da tela do PC: tubo com pressão fica azul-escuro) e o acionamento pelo controle;
  //     em 'recentrar', o centro de interesse é o meio da bancada.
  else if (a === 'pressao') { comPressao = !comPressao; cena.pressao(comPressao); aviso(comPressao ? 'Pressão nos tubos: com ar, o tubo fica azul-escuro' : 'Pressão nos tubos: oculta (todos na mesma cor)'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, -0.1, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: a bancada está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// ADAPTADO [5] até onde dá para andar: o piso do laboratório, com folga das paredes, e o que ocupa o chão (a pessoa não atravessa a bancada nem o compressor)
const GALPAO = { x0: -4.2, x1: 3.2, z0: -0.6, z1: 4.8 };                          // paredes do laboratório, em metros da cena (com folga)
const OCUPADO = [[-1.02, 1.02, -1, 0.62], [0.2, 0.74, 0.5, 0.92], [-3.3, -1.0, -1, 0.4]];   // [x mín, x máx, z mín, z máx]: bancada, caixa de peças prontas, compressor com o reservatório
const livreChao = (x, z) => !OCUPADO.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt) cabeca.position.y = cfg.altura;                                          // saiu andando de um ponto em que estava inclinado sobre a bancada: volta a ficar em pé
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    const nx = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1), nz = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1);
    if (livreChao(nx, nz)) { rig.position.x = nx; rig.position.z = nz; } else if (livreChao(nx, rig.position.z)) rig.position.x = nx; else if (livreChao(rig.position.x, nz)) rig.position.z = nz;   // encostou num móvel: desliza ao longo dele
    pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; painel.visible = false; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a bancada, que fica para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// ADAPTADO [6] etiquetas presas à cena: compressor, rede de ar (Lubrefil), CLP e estação de processo (são preenchidas em atualizaPainel)
const tgComp = etiqueta(0.7), tgAr = etiqueta(0.36), tgClp = etiqueta(0.36), tgEst = etiqueta(0.46);
const topoDe = {}; let revTopo = -1; const cxTopo = new THREE.Box3();
/** ponto logo acima de uma peça da cena (refeito só quando a montagem muda) */
function acimaDe(id, sobe) { if (!topoDe[id]) { const o = cena.peca(id); if (!o) return null; cxTopo.setFromObject(o); if (cxTopo.isEmpty()) return null; topoDe[id] = new THREE.Vector3((cxTopo.min.x + cxTopo.max.x) / 2, cxTopo.max.y, (cxTopo.min.z + cxTopo.max.z) / 2); } return topoDe[id].clone().setY(topoDe[id].y + sobe); }

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
// ADAPTADO [12] botões do menu do olhar: o sexto é "Pressão" (colorir ou não os tubos pela pressão do ar)
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['pressao', () => (comPressao ? 'Pressão: colorida' : 'Pressão: oculta'), 1, -1]];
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
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const onde = (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (agir.preso ? ` · apertando ${agir.preso.c.id}` : '');     // o servidor só guarda 60 letras: é por aqui que a faixa do espelho sabe o que a pessoa está acionando
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: onde, comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const br = (v, c = 1) => Number(v).toFixed(c).replace('.', ',');
// ADAPTADO [7] aviso de área protegida: esta bancada não tem área cercada (não há robô nem máquina em automático com gente dentro)
// ADAPTADO [8] painel e etiquetas: tudo aqui lê o retrato DESTE simulador (R = o que a tela do PC publica).
//     Estrutura do modelo: (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas. No máximo 8 linhas.
const ESTADO_COMP = { parado: 'parado', partindo: 'partindo', carga: 'em carga', alivio: 'em alívio', espera: 'em espera' };
function atualizaPainel() {
  const agora = performance.now(); if (agora - tPainel < 180 || !R) return; tPainel = agora;
  const semLig = agora - tUltR > 2500, pn = R.pn, C = R.clp, tem = (id) => R.montados.includes(id), temClp = tem('CLP'), temEst = tem('EST');
  const cils = Object.keys(pn.cil).filter((id) => tem(F.donos[id] || id)).slice(0, 4).map((id) => `${id} ${Math.round(pn.cil[id].x * 1000)} mm`).join(' · ');
  const bits = (v) => v.map((b) => (b ? '1' : '0')).join('');
  let msg = '', corMsg = '#ffd76a';
  if (agora - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e se a tela do simulador está aberta e à vista no PC.'; corMsg = '#ff9d94'; }
  else if (R.el.curto) { msg = 'Curto-circuito no comando: a fonte desarmou.'; corMsg = '#ff9d94'; }
  else if (pn.comp.emerg) { msg = 'Emergência do compressor acionada.'; corMsg = '#ff9d94'; }
  else if (!R.vrInterage) msg = 'Você só observa: o acionamento pelo óculos está desligado na tela do PC.';
  else if (R.diag && R.diag.length) msg = `Montagem: ${R.diag.length === 1 ? '1 aviso' : R.diag.length + ' avisos'} na tela do PC (aba Montagem).`;
  const ass = [semLig, br(pn.rede), pn.registro, br(pn.tanque), pn.comp.estado, R.el.fonte, temClp, C.on, C.run, bits(C.I), bits(C.Q), cils, temEst ? [R.proc.mag, R.proc.caixa, R.proc.carimbadas].join() : '', msg, pontoLivre ? '' : pontoAt, comPainel, R.vrInterage].join('~');
  // etiquetas presas à cena (acima de cada peça)
  if (R.rev !== revTopo) { revTopo = R.rev; for (const k in topoDe) delete topoDe[k]; }
  const vis = comEtiquetas && !!modo, por = (tg, id, sobe, txt, cor) => { let p = vis && cena.pronto() ? acimaDe(id, sobe) : null; if (p && (p.distanceTo(headPos) < 1.3 || agir.item)) p = null; tg.s.visible = !!p;       /* de perto vê-se a própria peça; e as etiquetas saem da frente enquanto os botões do olhar estão na tela */ if (p) { tg.s.position.copy(p); tg.por(txt, cor); } };
  por(tgComp, '0P', 0.3, `Compressor · ${br(pn.tanque)} bar · ${ESTADO_COMP[pn.comp.estado] || pn.comp.estado}`, pn.comp.ligado ? '#1c8a3a' : '#55606b');
  por(tgAr, '0Z', 0.1, `Rede ${br(pn.rede)} bar${pn.registro ? '' : ' · fechado'}`, pn.registro && pn.rede > 0.5 ? '#0a5fb4' : '#55606b');
  por(tgClp, 'CLP', 0.07, !C.on ? 'CLP desligado' : C.run ? 'CLP em RUN' : 'CLP em STOP', C.on && C.run ? '#1c8a3a' : '#55606b');
  por(tgEst, '3A', 0.16, `Magazine ${R.proc.mag} · prontas ${R.proc.caixa}`, '#c98a00');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  if (semLig) chip('SEM LIGAÇÃO', '#c8281e');
  chip(`AR ${br(pn.rede)} bar`, pn.registro && pn.rede > 0.5 ? '#0a5fb4' : '#55606b'); chip(R.el.fonte ? '24 V LIGADA' : '24 V DESLIGADA', R.el.curto ? '#c8281e' : R.el.fonte ? '#1c8a3a' : '#55606b'); if (temClp && !semLig) chip(!C.on ? 'CLP OFF' : C.run ? 'CLP RUN' : 'CLP STOP', C.on && C.run ? '#1c8a3a' : '#55606b');
  const linha = (y, txt, cor = '#fff', fonte2 = '600 46px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(148, `Compressor ${ESTADO_COMP[pn.comp.estado] || pn.comp.estado} · reservatório ${br(pn.tanque)} bar`);
  linha(216, cils || 'Nenhum cilindro na bancada', '#9fd0ff', '600 44px system-ui, Arial');
  linha(284, temClp ? `Entradas ${bits(C.I)}` : 'Sem CLP na bancada: comando por relés', '#d5dde2', '500 44px ui-monospace, Consolas, monospace');
  linha(346, temClp ? `Saídas   ${bits(C.Q)}` : '', '#d5dde2', '500 44px ui-monospace, Consolas, monospace');
  linha(418, temEst ? `Magazine ${R.proc.mag} · prontas ${R.proc.caixa} · carimbadas ${R.proc.carimbadas}` : 'Estação de processo fora da bancada', temEst ? '#fff' : '#8d99a4', '600 44px system-ui, Arial');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 492); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 534); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${R.vrInterage ? 'acionamento pelo olhar ligado' : 'só observa'}`, 32, 576);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- INTERAÇÃO: acionar botoeiras, chave, emergência e o manual das válvulas pelo olhar
// Perto de uma peça que tem o que acionar (até 1,9 m), olhar para ela faz aparecerem, em cima dela, os "botões do olhar": um por acionamento,
// na mesma ordem em que estão na peça (da esquerda para a direita). Os botões de verdade ficam a poucos graus um do outro (as colunas do módulo
// de botoeiras têm 75 mm): não dá para mirar neles com a cabeça. Os botões do olhar ficam a 15° um do outro, com o desenho do menu.
// A peça fica no meio de propósito: olhar reto para ela não escolhe nada, e dá para ver o botão de verdade afundar enquanto se olha o do olhar.
//   - botão pulsador (elétrico ou pneumático) e acionamento manual de válvula: ficar olhando 0,9 s APERTA, e fica apertado enquanto o olhar continuar ali;
//     tirou o olhar, solta. (Quem solta de verdade é o servidor: se o celular perder o Wi-Fi, o botão não fica preso.)
//   - chave 0–1: 0,9 s troca de posição. Emergência: 0,5 s aciona (tem de ser rápido); 0,9 s solta.
// Pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira; botão de segurar vira um toque de 1 s.
// O que NÃO mudou do modelo: o teste de raio contra retângulo, o "chegou" (o que está na mira ao chegar não conta) e o "armado" (não repete sem o olhar sair).
const T_AGIR = 0.9, T_EMERG = 0.5, ALCANCE = 1.9, ANG_BT = 13 * D2R, PASSO_BT = 15 * D2R, RENOVA_MS = 250, POR_FILA = 4;
const agir = { item: '', tFora: 0, cand: '', tCand: 0, foco: '', t: 0, armado: true, chegou: false, alvos: [], preso: null, tQuadro: 0, indo: false, txt: '' };
const btAgir = [];
function botaoAgir(i) { while (btAgir.length <= i) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1001; m.visible = false; mundo3.add(m); btAgir.push({ c, t, m, ass: '', txt: () => '' }); } return btAgir[i]; }
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vDir = new THREE.Vector3(), vLado = new THREE.Vector3(), vSobe = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
function mandaComando(d, bom) {
  return fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json())
    .then((r) => { if (r.ok) { if (bom) aviso(bom, true); } else { dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); if (agir.preso && agir.preso.c.id === d.id) agir.preso = null; } return r; }).catch(() => { dicaNaFrente('Sem ligação com o simulador.', 5); agir.preso = null; });
}
function soltarPreso() { const p = agir.preso; if (!p) return; agir.preso = null; mandaComando(Object.assign({}, p.c, { v: false })); }
const tipoEl = (id) => { const c = F.el.find((q) => q.id === id); return c ? c.tipo : ''; };
/** A peça para a qual a pessoa está olhando, a geometria do conjunto de botões dela e os ângulos do olhar dentro desse conjunto. */
function quadroDe(g) {
  vDir.copy(g.centro).sub(headPos); const d = vDir.length(); vDir.divideScalar(d || 1); vLado.crossVectors(vDir, vCima); if (vLado.lengthSq() < 1e-6) vLado.set(1, 0, 0); vLado.normalize(); vSobe.crossVectors(vLado, vDir).normalize();
  const eL = 0.5 * (Math.abs(g.tam.x * vLado.x) + Math.abs(g.tam.y * vLado.y) + Math.abs(g.tam.z * vLado.z)), eS = 0.5 * (Math.abs(g.tam.x * vSobe.x) + Math.abs(g.tam.y * vSobe.y) + Math.abs(g.tam.z * vSobe.z));
  const f = headDir.dot(vDir), ax = Math.atan2(headDir.dot(vLado), f), ay = Math.atan2(headDir.dot(vSobe), f);
  return { d, ax, ay, f, meiaL: Math.atan(eL / d), meiaS: Math.atan(eS / d) };
}
/** monta os alvos do olhar deste quadro: [{ id, bt, pos, meiaL, meiaA, tempo, txt, fazer(pulso) }] */
function alvosDoOlhar(dt) {
  const l = []; if (!R || !R.vrInterage || !modo || !cena.pronto()) { agir.item = agir.cand = ''; return l; }
  const grupos = cena.acoes(); let atual = grupos.find((g) => g.item === agir.item) || null, melhor = null, angM = 9;
  for (const g of grupos) { const q = quadroDe(g); if (q.d > ALCANCE || q.d < 0.25 || q.f <= 0) continue; const ang = Math.hypot(q.ax, q.ay), tol = Math.max(6 * D2R, Math.max(q.meiaL, q.meiaS) + 3 * D2R); if (ang < tol && ang < angM) { angM = ang; melhor = g; } }
  // a peça escolhida continua escolhida enquanto o olhar estiver nela ou no conjunto de botões dela (com folga)
  if (atual) { const q = quadroDe(atual), n = atual.acoes.length, nf = Math.min(n, POR_FILA), filas = Math.ceil(n / POR_FILA), topo = q.meiaS + 3 * D2R + filas * (ANG_BT * 0.42 + 2.5 * D2R) + 4 * D2R, larg = Math.max(q.meiaL + 4 * D2R, ((nf - 1) * PASSO_BT + ANG_BT) / 2 + 4 * D2R);
    const dentro = q.d <= ALCANCE + 0.2 && q.f > 0 && Math.abs(q.ax) < larg && q.ay > -(q.meiaS + 5 * D2R) && q.ay < topo;
    if (dentro) agir.tFora = 0; else { agir.tFora += dt; if (agir.tFora > 0.35 || (melhor && melhor !== atual)) atual = null; } }
  if (!atual) agir.item = '';
  // outra peça na mira: troca depois de um instante com o olhar parado nela (e nunca enquanto a mira está num botão da peça atual)
  if (melhor && melhor !== atual) { if (agir.cand !== melhor.item) { agir.cand = melhor.item; agir.tCand = 0; } agir.tCand += dt; } else agir.cand = '';
  const montar = (g) => { const q = quadroDe(g), n = g.acoes.length, L = 2 * q.d * Math.tan(ANG_BT / 2), A = L * 0.42, passo = 2 * q.d * Math.tan(PASSO_BT / 2);
    const ord = g.acoes.map((a) => ({ a, x: vA.copy(a.pos).sub(g.centro).dot(vLado) })).sort((p, s) => p.x - s.x).map((p) => p.a); l.length = 0;
    ord.forEach((a, i) => { const fila = Math.floor(i / POR_FILA), naFila = Math.min(POR_FILA, n - fila * POR_FILA), col = i - fila * POR_FILA, b = botaoAgir(i), k = `${g.item}|${a.cmd}|${a.id}|${a.lado}`;
      const sobe = q.d * Math.tan(q.meiaS + 3 * D2R) + A / 2 + fila * (A + q.d * Math.tan(2.5 * D2R));
      b.m.scale.set(L, A, 1); b.m.position.copy(g.centro).addScaledVector(vSobe, sobe).addScaledVector(vLado, (col - (naFila - 1) / 2) * passo);
      const tipo = a.cmd === 'chave' ? tipoEl(a.id) : a.cmd, ligado = a.cmd === 'chave' ? !!R.el.acion[a.id] : false, preso = !!agir.preso && agir.preso.id === k;
      const txt = a.cmd === 'manual' ? () => (preso ? `${a.id}: acionada` : `${a.id}: manual${g.acoes.filter((z) => z.cmd === 'manual').length > 1 ? ' ' + a.lado : ''}`) : a.cmd === 'botao' ? () => (preso ? `${a.id}: apertado` : `${a.id}: apertar`)
        : tipo === 'emergencia' ? () => (ligado ? `${a.id}: soltar` : `${a.id}: EMERGÊNCIA`) : () => (ligado ? `${a.id}: girar para 0` : `${a.id}: girar para 1`);
      b.txt = txt;
      l.push({ id: k, bt: b, pos: b.m.position, meiaL: L / 2, meiaA: A / 2, preso, tempo: tipo === 'emergencia' && !ligado ? T_EMERG : T_AGIR, txt: txt(), fazer(pulso) {
        if (a.cmd === 'chave') return mandaComando({ cmd: 'chave', id: a.id, v: !ligado }, tipo === 'emergencia' ? (ligado ? `Emergência ${a.id} solta` : `Emergência ${a.id} acionada`) : `Chave ${a.id} em ${ligado ? '0' : '1'}`);
        const c = { cmd: a.cmd, id: a.id, v: true }; if (a.cmd === 'manual') c.lado = a.lado;
        if (!pulso) agir.preso = { id: k, c };
        return mandaComando(c, pulso ? `${a.id}: um toque` : `${a.id} apertado: fica assim enquanto você olhar`);
      } }); }); };
  if (atual) { montar(atual); if (agir.cand && agir.tCand > 0.5 && !alvoNaMira(l)) atual = null; }
  if (!atual && melhor && agir.tCand > 0.15) { atual = melhor; agir.item = melhor.item; agir.tFora = 0; agir.cand = ''; montar(atual); agir.chegou = true; }   // os botões acabaram de aparecer: o que nascer na mira não conta
  if (!atual) l.length = 0;
  return l;
}
/** qual alvo o olhar atravessa: o raio do olhar é levado até a distância do alvo e comparado com o retângulo dele (de frente para a pessoa) */
function alvoNaMira(l) {
  for (const a of l) { vA.copy(a.pos).sub(headPos); const t = vA.dot(headDir); if (t < 0.15) continue; vA.addScaledVector(headDir, -t);
    vB.crossVectors(headDir, vCima).normalize(); const lado = vA.dot(vB); vB.cross(headDir); if (Math.abs(lado) < a.meiaL && Math.abs(vA.dot(vB)) < a.meiaA) return a; }
  return null;
}
function interagir(dt) {
  cabeca.getWorldPosition(headPos); headDir.set(0, 0, -1).applyQuaternion(cabeca.getWorldQuaternion(qPose)).normalize();
  const l = agir.alvos = menu.on ? [] : alvosDoOlhar(dt), a = alvoNaMira(l), id = a ? a.id : '';
  if (menu.on) agir.item = agir.cand = '';
  if (agir.chegou) { agir.chegou = false; agir.foco = id; agir.t = 0; agir.armado = !id; }
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = true; } else if (a && agir.armado) { agir.t += dt; if (agir.t >= a.tempo) { agir.armado = false; agir.t = 0; a.fazer(false); } }
  // botão de segurar: saiu o olhar (ou abriu o menu, ou a tela do PC desligou a interação), solta. Enquanto o olhar fica nele, quem renova o aperto é o relógio abaixo.
  agir.tQuadro = performance.now(); if (agir.preso && (!a || a.id !== agir.preso.id)) soltarPreso();
  agir.txt = a ? a.txt : ''; const prog = a && agir.armado ? agir.t / a.tempo : 0;
  btAgir.forEach((b, i) => { const alvo = l[i]; b.m.visible = !!alvo && !!modo; if (b.m.visible) desenhaBotao(b, alvo === a, alvo.preso ? 1 : alvo === a ? prog : 0); });
  if (l.length) mira.visible = true;
  miraProg.visible = false;
}
// A renovação do aperto vai por relógio, e não por quadro: um engasgo do desenho não solta o botão. Se o desenho parar de vez (0,8 s sem quadro),
// o celular deixa de renovar e o servidor solta o botão 1 s depois da última renovação.
setInterval(() => { if (!agir.preso || agir.indo || performance.now() - agir.tQuadro > 800) return; agir.indo = true; mandaComando(agir.preso.c).finally(() => { agir.indo = false; }); }, RENOVA_MS);
/** pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira */
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(true); } else dicaNaFrente(R && !R.vrInterage ? 'Acionamento desligado na tela do PC' : agir.alvos.length ? 'Mire num dos botões que apareceram' : 'Chegue perto e olhe para uma botoeira ou válvula', 4); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(); menuDoOlhar(dt); interagir(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  // ADAPTADO [9] recurso do processo: não há máscara aqui. O que só a bancada tem é a pressão colorida nos tubos, que já é da cena (botão Pressão do menu).
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  // desenho: no óculos, uma metade da tela para cada olho. As sombras desta cena só são refeitas quando algo se mexe (quem decide é a própria cena,
  // em render3d.js, antes de chamar este quadro): refazer a cada quadro, como no modelo, pesaria demais num celular com esta bancada.
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// ---------------------------------------------------------------- ligação com o simulador
// ADAPTADO [10] de onde vem o estado: a simulação roda na página do PC, que publica o retrato no servidor; o celular assina 'api/vr/eventos?vr=1' (evento "e").
//     Quando o kit de peças muda (o aluno pôs uma peça a mais da Biblioteca), o retrato chega com kitRev novo: o celular busca o kit antes de desenhar.
let kitIndo = false;
const ev = new EventSource('api/vr/eventos?vr=1');
ev.addEventListener('e', (m) => {
  const novo = JSON.parse(m.data); tUltR = performance.now(); st('#stSim', 'ok', 'Ligado ao simulador');
  st('#stAgir', novo.vrInterage ? 'ok' : 'esp', novo.vrInterage ? 'Acionamento pelo olhar ligado: botoeiras, chave, emergência e manual das válvulas' : 'Você só observa: o acionamento pelo óculos está desligado na tela do PC');
  if (novo.kitRev !== F.kitRev) { if (!kitIndo) { kitIndo = true; fetch('api/vr/fixos', { cache: 'no-store' }).then((r) => r.json()).then((k) => { if (k && Array.isArray(k.pn) && Array.isArray(k.el)) { Object.assign(F, k); prepararKit(F); } }).catch(() => {}).finally(() => { kitIndo = false; }); } return; }
  R = novo; cena.atualizar(R);
});
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
setInterval(() => { if (tUltR && performance.now() - tUltR > 2500) st('#stSim', 'erro', 'O simulador parou de mandar a bancada: deixe a tela do simulador aberta e à vista no PC'); }, 1000);

// ---------------------------------------------------------------- tela de preparo, entrar e sair
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Bancada 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; }
for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }); mostraComando();
window.addEventListener('pagehide', () => { soltarPreso(); if (modo) mandaPose(0, true); });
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
  if (!modo) return; soltarPreso(); modo = null; mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true;
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
  try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
function mostraBarra() { $('#barraVR').hidden = false; tBarra = performance.now(); setTimeout(() => { if (performance.now() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
$('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
