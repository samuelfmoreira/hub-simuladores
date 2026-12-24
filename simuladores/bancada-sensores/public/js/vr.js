// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra a MESMA bancada que está aberta no PC, ao vivo.
// Veio do modelo testado no simulador Yaskawa GP25 (dois olhos, giroscópio, controle, menu do olhar, espelho). O que é
// desta bancada está nas marcas ">>> ADAPTAR" e na parte "mexer na bancada pelo olhar".
// - a cena é a de processo3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, mira);
// - a simulação roda na página do PC: ela publica o estado e o servidor repassa para cá (api/vr/eventos, evento "e");
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth, pelo teclado ou pelo menu do olhar;
// - ao contrário do GP25, aqui o óculos MEXE na bancada: chegando perto e olhando 1 s para B1, B2, o disjuntor Q1 ou um sensor.
//   O comando vai para a tela do PC, que executa como se o aluno tivesse clicado. O professor desliga isso na janela do QR Code.
//   O multímetro do óculos é só deste celular: as pontas de prova não aparecem na tela do PC.
import * as THREE from 'three';
import { criarProcesso3D } from './processo3d.js';
import nucleoPkg from '../../src/nucleo.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;
const F = nucleoPkg.Nucleo.fixos();                                                // catálogo e medidas da linha (fixos): a simulação em si não roda aqui

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, mexer: true, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// >>> ADAPTAR [1] chave do armazenamento: 'bsvr' (bancada de sensores)
try { Object.assign(cfg, JSON.parse(localStorage.getItem('bsvr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('bsvr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
let S = null, comandosOk = false;
// >>> ADAPTAR [2] a cena da linha (processo3d.js) com o gancho de realidade virtual. A "api" dela, aqui, manda o comando para o PC.
const apiVR = { avisar(m) { aviso(m); }, imagemCaiu() {}, enviar: (c) => mandarComando(c) };
const cena = criarProcesso3D($('#cenaVR'), F, apiVR, { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
cena.opcao('rotulos', false);
const { cena: mundo3, renderer, paraThree } = cena.tres;
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02, 40), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02, 40);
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

// >>> ADAPTAR [3] pontos de observação, em metros da cena: pos e olha = [x, z] no piso (o x corre ao longo da esteira; z cresce para a frente da bancada).
//     Escolhidos pela planta e conferidos por foto. alt = altura dos olhos quando não é a de quem está em pé (inclinado sobre a esteira, ou do alto).
//     Nos pontos de perto os alvos ficam a menos de 1,5 m dos olhos e acima de -42° (abaixo disso o olhar esbarra no menu dos pés).
//     baixo = inclinação do olhar ao chegar, só para quem está sem giroscópio (prévia no computador); nas estações fica um pouco acima dos sensores,
//     para nenhum deles já nascer na mira.
// ---------------------------------------------------------------- pontos de observação
const PONTOS = [
  { nome: 'Visão geral da bancada', pos: [1.3, 2.1], olha: [-0.45, -0.1], baixo: -0.2 },
  { nome: 'Painel elétrico (botoeiras e sinaleiros na tampa)', pos: [-1.2, 0.29], olha: [-1.6, -0.39], baixo: -0.25, tampa: false },
  { nome: 'Bornes do S7-1200, de perto (para o multímetro)', pos: [-1.406, 0.033], olha: [-1.608, -0.336], alt: 1.56, tampa: true },
  { nome: 'Estações E1 e E2, de perto', pos: [-0.22, 0.95], olha: [-0.22, 0.15], alt: 1.3, baixo: -0.36 },
  { nome: 'Estações E3 e E4, de perto', pos: [0.28, 0.95], olha: [0.28, 0.15], alt: 1.3, baixo: -0.36 },
  { nome: 'Expulsor e caixas', pos: [1.1, 1.05], olha: [0.62, -0.2], baixo: -0.45 },
  { nome: 'Do alto', pos: [2.2, 2.45], olha: [-0.4, -0.1], alt: 2.7, baixo: -0.55 },
  { nome: 'Carona na peça', segue: true },
];
// >>> ADAPTAR [4] carona: de onde se olha a peça que anda (metros a partir dela): um pouco atrás, acima e do lado dos sensores, para ver o feixe bater nela
const CARONA = [-0.3, 0.2, 0.42];
// a carona não entra no alimentador (no começo) nem encosta no cilindro do expulsor (no fim): ali ela para e vê a peça seguir
const caronaX = (x) => lim(x + CARONA[0], -0.85, 0.22);
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false; fecharQuadro(); mao.carencia = 0.6; mao.chave = '?';
  if (p.segue) { const t = cena.tcp(); rig.position.set(caronaX(t.x), t.y + CARONA[1] - cfg.altura, t.z + CARONA[2]); cabeca.position.y = cfg.altura; encarar(t); if (!temGiro) olharPitch = -0.35; }
  else { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  if (p.tampa !== undefined && !(comMedir && !p.tampa)) cena.vr.porta(p.tampa);         // nos bornes a tampa do quadro já está aberta; nas botoeiras, fechada
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'acionar', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'acionar', KeyM: 'multimetro', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'acionar', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comMedir = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; fecharQuadro(); aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // >>> ADAPTAR [11] ações próprias desta bancada: o multímetro (só neste celular), "acionar" o que está na mira (controle e teclado) e o centro do "recentrar" (a esteira)
  else if (a === 'multimetro' && !cfg.mexer && !comMedir) aviso('Para usar o multímetro, saia e marque "Mexer na bancada pelo olhar" na tela de preparo.', true);
  else if (a === 'multimetro') { comMedir = !comMedir; fecharQuadro(); cena.vr.medir(comMedir); aviso(comMedir ? 'Multímetro em V DC: no painel, olhe 1 s para um ponto azul. Primeiro vai a ponta vermelha, depois a preta. Daí em diante a preta fica e a vermelha muda de ponto.' : 'Multímetro guardado', true); }
  else if (a === 'acionar') acionarMira();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: a esteira está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// >>> ADAPTAR [5] até onde dá para andar: as paredes do laboratório, em metros da cena, com folga
const GALPAO = { x0: -3.0, x1: 2.75, z0: -1.15, z1: 3.2 };
// o que não se atravessa andando: a linha (esteira, alimentador, caixas e expulsor) e o painel elétrico, com folga para o corpo.
// Cada um é um retângulo no piso: centro [x, z], giro (rad) e meias medidas. Os pontos de observação ficam todos fora deles.
const OBSTACULOS = [{ c: [0.225, -0.35], ry: 0, m: [1.375, 0.85] }, { c: [-1.62, -0.42], ry: 0.5, m: [0.55, 0.49], dz: -0.11 }];
function desviar(x, z) {
  for (const o of OBSTACULOS) { const co = Math.cos(o.ry), si = Math.sin(o.ry), dx = x - o.c[0], dz = z - o.c[1], lx = dx * co - dz * si, lz = dx * si + dz * co - (o.dz || 0);
    if (Math.abs(lx) >= o.m[0] || Math.abs(lz) >= o.m[1]) continue;
    let nx = lx, nz = lz; if (o.m[0] - Math.abs(lx) < o.m[1] - Math.abs(lz)) nx = Math.sign(lx || 1) * o.m[0]; else nz = Math.sign(lz || 1) * o.m[1];   /* sai pela beirada mais próxima */
    nz += o.dz || 0; x = o.c[0] + nx * co + nz * si; z = o.c[1] - nx * si + nz * co; }
  return [x, z];
}
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.segue || p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }      // saiu andando da carona ou do alto: volta para o chão
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    const [nx, nz] = desviar(lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1), lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1));
    rig.position.x = nx; rig.position.z = nz; pontoLivre = true; if (mao.q) fecharQuadro();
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
// >>> ADAPTAR [6] etiquetas presas à cena: uma por estação (acima do sensor), uma no painel elétrico e a leitura do multímetro
const tgEst = [0, 1, 2, 3].map(() => etiqueta(0.24)), tgPainelEl = etiqueta(0.62), tgMedida = etiqueta(0.3); tgMedida.s.material.depthTest = false; tgMedida.s.renderOrder = 1001;

// recado diante dos olhos: o que acabou de acontecer (ponto escolhido, botão apertado, resposta da bancada, comando recusado).
// Fica preso à cabeça, abaixo da mira, por poucos segundos. Existe porque o painel de informações começa oculto.
const cvR = document.createElement('canvas'); cvR.width = 1024; cvR.height = 224; const texR = new THREE.CanvasTexture(cvR); texR.colorSpace = THREE.SRGBColorSpace;
const recadoM = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.131), new THREE.MeshBasicMaterial({ map: texR, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); recadoM.renderOrder = 1004; recadoM.visible = false; cabeca.add(recadoM);
let recadoTxt = '', tRecadoFim = 0;
function recado(txt, cor = '#0a5fb4') {
  recadoTxt = txt; tRecadoFim = performance.now() + 2400 + 45 * txt.length; const g = cvR.getContext('2d'); g.clearRect(0, 0, 1024, 224); g.font = '600 44px system-ui, Arial'; g.textBaseline = 'middle';
  const lin = ['']; for (const w of txt.split(' ')) { if (g.measureText(lin[lin.length - 1] + ' ' + w).width < 940 || !lin[lin.length - 1]) lin[lin.length - 1] += (lin[lin.length - 1] ? ' ' : '') + w; else lin.push(w); }
  if (lin.length > 3) { lin.length = 3; lin[2] = lin[2].replace(/.{2}$/, '…'); } const alt = 40 + lin.length * 56, y0 = (224 - alt) / 2;
  g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 4, y0, 1016, alt, 22); g.fill(); g.fillStyle = cor; caixa(g, 4, y0, 14, alt, 7); g.fill(); g.fillStyle = '#fff'; lin.forEach((l, i) => g.fillText(l, 40, y0 + 20 + 28 + i * 56)); texR.needsUpdate = true;
}
function mostraRecado() { const r = tRecadoFim - performance.now(); recadoM.visible = !!modo && r > 0; if (!recadoM.visible) return; recadoM.material.opacity = lim(r / 400, 0, 1); recadoM.position.set(0, menu.on ? 0.24 : -0.2, -0.9); }

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
// >>> ADAPTAR [12] o sexto botão é o multímetro
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['multimetro', () => (comMedir ? 'Multímetro: na mão' : 'Multímetro: guardado'), 1, -1]];
const MENU_ELEV = -62 * D2R, MENU_R = 1.15, MENU_LARG = 0.34, MENU_ALT = 0.143, MENU_DX = 0.37, MENU_DY = 0.125, MENU_ABRE = -55 * D2R, MENU_FECHA = -42 * D2R, MENU_TEMPO = 1.1;
const menu = { on: false, op: 0, foco: -1, t: 0, armado: true, g: new THREE.Group(), bt: [] }; rig.add(menu.g);
{ const se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);          // no quadro do menu: centro = R·(0, se, -ce); "direita" = (1, 0, 0); "para cima" = (0, ce, se)
  for (const [id, txt, col, fil] of MENU) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(MENU_LARG, MENU_ALT), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.visible = false;
    const x = col * MENU_DX, y = fil * MENU_DY; m.position.set(x, MENU_R * se + y * ce, -MENU_R * ce + y * se); m.rotation.set(MENU_ELEV, 0, 0, 'YXZ'); menu.g.add(m); menu.bt.push({ id, txt, x, y, c, t, m, ass: '' }); } }
const mira = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.011, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); mira.position.z = -0.9; mira.renderOrder = 1004; mira.visible = false; cabeca.add(mira);
function desenhaBotao(b, foco, prog, apagado) { const ass = b.txt() + foco + Math.round(prog * 12) + !!apagado; if (ass === b.ass) return; b.ass = ass; const g = b.c.getContext('2d'); g.clearRect(0, 0, 400, 168);
  g.fillStyle = foco ? 'rgba(10,95,180,.96)' : 'rgba(14,18,22,.9)'; caixa(g, 4, 4, 392, 160, 22); g.fill(); g.lineWidth = 5; g.strokeStyle = foco ? '#cfe6ff' : '#5c6b78'; caixa(g, 4, 4, 392, 160, 22); g.stroke();
  g.fillStyle = apagado ? '#8d99a4' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 46; g.font = `700 ${f}px system-ui, Arial`; while (g.measureText(b.txt()).width > 356 && f > 24) { f -= 2; g.font = `700 ${f}px system-ui, Arial`; } g.fillText(b.txt(), 200, 74);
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

// ---------------------------------------------------------------- mexer na bancada pelo olhar
// Chegue perto (até 1,5 m dos olhos, como o braço de quem está em pé ali) e olhe para um alvo: aparece o nome dele e a mira enche.
// Em 1 s, aciona: B1 e B2 são um toque na botoeira; o disjuntor Q1 liga ou desliga a fonte; num sensor, abre um quadro com os ajustes dele
// (sensibilidade, alcance, corte, chave L/D, Teach, teclas do amplificador), que também se escolhem olhando. Com o multímetro na mão, os alvos são os pontos azuis.
// Acionar (botão C do controle, tecla F) faz o mesmo na hora, sem esperar.
const ALCANCE = 1.5, MAO_TEMPO = 1.0, QUADRO_TEMPO = 0.8, REPETE = 0.45;
const mao = { alvo: null, chave: '', t: 0, armado: true, carencia: 0, q: null };   // carencia: logo depois de chegar a um ponto, o que já estiver na mira não conta (só vale depois que o olhar sair e voltar)
const miraMao = new THREE.Group(); miraMao.position.z = -0.9; miraMao.visible = false; cabeca.add(miraMao);
const matMira = (cor, op) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
const aroMira = new THREE.Mesh(new THREE.RingGeometry(0.0045, 0.0068, 32), matMira(0xffffff, 0.75)); aroMira.renderOrder = 1004; miraMao.add(aroMira);
const pontoMira = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 12), matMira(0xffffff, 0.9)); pontoMira.renderOrder = 1004; miraMao.add(pontoMira);
let arcoMira = null, arcoPasso = -1;
function progressoMira(k) { const p = Math.round(lim(k, 0, 1) * 24); if (p === arcoPasso) return; arcoPasso = p; if (arcoMira) { miraMao.remove(arcoMira); arcoMira.geometry.dispose(); arcoMira = null; } if (!p) return;
  arcoMira = new THREE.Mesh(new THREE.RingGeometry(0.0086, 0.0128, 40, 1, Math.PI / 2, -(p / 24) * Math.PI * 2), matMira(0x7dffa0, 0.95)); arcoMira.renderOrder = 1005; miraMao.add(arcoMira); }
// etiqueta do que está na mira: o nome em cima e, embaixo, o que fazer (ou "chegue mais perto")
const tgAlvo = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); s.renderOrder = 1003; s.visible = false; mundo3.add(s); let ant = '';
  const cabe = (g, txt, peso, f, min) => { g.font = `${peso} ${f}px system-ui, Arial`; while (g.measureText(txt).width > 462 && f > min) { f -= 2; g.font = `${peso} ${f}px system-ui, Arial`; } };
  return { s, por(nome, dica, cor) { const k = nome + '|' + dica + '|' + cor; if (k === ant) return; ant = k; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 168); g.fillStyle = 'rgba(14,18,22,.9)'; caixa(g, 4, 6, 504, 156, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 6, 14, 156, 7); g.fill();
    g.textBaseline = 'middle'; g.fillStyle = '#fff'; cabe(g, nome, 700, 38, 22); g.fillText(nome, 32, 56); g.fillStyle = '#cfe6ff'; cabe(g, dica, 600, 32, 20); g.fillText(dica, 32, 116); t.needsUpdate = true; } }; })();
const olho = new THREE.Vector3(), dirOlhar = new THREE.Vector3(), dirCalma = new THREE.Vector3(0, 0, -1), vt = new THREE.Vector3(), qOlho = new THREE.Quaternion(), raioQ = new THREE.Raycaster();
const nomeDoBorne = {};                                                          // id do borne -> nome (para o recado e a etiqueta da leitura)
/** O alvo mais perto da linha do olhar (em ângulo), dentro de uma tolerância que acompanha o tamanho dele.
 *  O alvo que já estava na mira leva uma pequena vantagem: o olhar treme, e sem isso a escolha ficava pulando entre dois bornes vizinhos (4,6 mm um do outro).
 *  Com o multímetro na mão a direção usada é a do olhar "acalmado" (média de uma fração de segundo). */
function miraNaCena() {
  const lista = cena.vr.alvos(comMedir), dir = comMedir ? dirCalma : dirOlhar; let melhor = null, am = Infinity, medidor = null;
  for (const a of lista) { if (a.tipo === 'borne') nomeDoBorne[a.id] = a.nome; vt.subVectors(a.p, olho); const d = vt.length(); if (d < 0.05 || d > 4.5) continue; if (a.n && vt.dot(a.n) > 0) continue;   /* o painel só se alcança pela frente */
    const ang = vt.angleTo(dir), tol = Math.asin(Math.min(1, a.r / d)) + (comMedir ? 1.0 : 2.0) * D2R; if (ang >= tol) continue; if (a.tipo === 'medidor') { medidor = Object.assign({ d }, a); continue; }   /* o multímetro só conta se não houver um borne ou um botão na mira */ const nota = ang - tol - (chaveAlvo(a) === mao.chave ? (comMedir ? 0.15 : 0.6) * D2R : 0); if (nota < am) { am = nota; melhor = Object.assign({ d }, a); } }
  return melhor || medidor;
}
const chaveAlvo = (a) => (a ? [a.tipo, a.b || '', a.est || '', a.id || ''].join(':') : '');
function dicaAlvo(a) {
  if (a.d > ALCANCE) return `chegue mais perto (está a ${a.d.toFixed(1).replace('.', ',')} m)`;
  if (a.tipo === 'borne') return `olhe 1 s: ponta ${cena.vr.proximaPonta()}`;
  if (a.tipo === 'medidor') return comMedir ? 'olhe 1 s para guardar' : 'olhe 1 s para pegar e medir';
  if (a.tipo !== 'sensor' && !comandosOk) return 'o professor desligou os comandos';
  return `olhe 1 s para ${a.tipo === 'botao' ? 'apertar' : a.tipo === 'fonte' ? (S && S.fonte.ligada ? 'desligar' : 'ligar') : a.tipo === 'porta' ? (cena.vr.portaAberta() ? 'fechar' : 'abrir') : 'ver os ajustes'}`;
}
/** A leitura do multímetro, como o aparelho da cena mostra: a ponta vermelha menos a preta. */
function leitura() {
  const [a, b] = cena.vr.pontas(); if (!comMedir || !a || !b || !S) return null; const va = S.niveis[a], vb = S.niveis[b], solto = va === null || va === undefined || vb === null || vb === undefined;
  return { a, b, v: solto ? 0 : va - vb, solto, txt: `${nomeDoBorne[a] || a} − ${nomeDoBorne[b] || b} = ${(solto ? 0 : va - vb).toFixed(1).replace('.', ',')} V${solto ? ' (ponto sem ligação)' : ''}` };
}
/** aciona um alvo da cena (já dentro do alcance) */
function executar(a) {
  if (a.tipo === 'borne') { const k = cena.vr.ponta(a.id); if (!k) return; const m = leitura(); aviso(m ? m.txt : `Ponta ${k === 'a' ? 'vermelha' : 'preta'} em ${a.nome}. Agora olhe o outro ponto.`, true, false, m ? '#c98a00' : k === 'a' ? '#c62828' : '#3a444e'); return; }
  if (a.tipo === 'sensor') { abrirQuadro(a.est, a.p); return; }
  if (a.tipo === 'medidor') { acao('multimetro'); return; }
  if (a.tipo === 'porta') { const v = !cena.vr.portaAberta(); cena.vr.porta(v); aviso(v ? 'Tampa do quadro aberta: disjuntor, fonte, CLP e bornes' : 'Tampa do quadro fechada'); return; }
  if (a.tipo === 'botao') mandarComando({ cmd: 'botao', b: a.b }, `Você apertou ${a.b === 'b1' ? 'B1 LIGA' : 'B2 DESLIGA'}`, a.b === 'b1' ? '#1c8a3a' : '#c62828');
  else if (a.tipo === 'fonte') { const v = !(S && S.fonte.ligada); mandarComando({ cmd: 'fonte', ligada: v }, v ? 'Disjuntor Q1 ligado: a fonte de 24 V alimenta a bancada' : 'Disjuntor Q1 desligado: a bancada fica sem os 24 V', v ? '#1c8a3a' : '#55606b'); }
}

// quadro de ajuste do sensor: título com o valor ao vivo e até 6 botões (2 fileiras x 3), que se escolhem olhando
const QL = 0.15, QA = 0.064, QDX = 0.162, QDY = 0.074;
const gQuadro = new THREE.Group(); gQuadro.visible = false; mundo3.add(gQuadro);
const cvT = document.createElement('canvas'); cvT.width = 1024; cvT.height = 200; const texT = new THREE.CanvasTexture(cvT); texT.colorSpace = THREE.SRGBColorSpace;
const tituloQ = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.094), new THREE.MeshBasicMaterial({ map: texT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); tituloQ.position.y = QDY + 0.08; tituloQ.renderOrder = 1002; gQuadro.add(tituloQ);
const fundoQ = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.36), new THREE.MeshBasicMaterial({ visible: false })); fundoQ.position.y = 0.04; gQuadro.add(fundoQ);   // área do quadro: olhar fora dela por 2,5 s fecha
const placaQ = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.275), new THREE.MeshBasicMaterial({ color: 0x0c1014, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); placaQ.position.set(0, 0.0845, -0.002); placaQ.renderOrder = 1001; gQuadro.add(placaQ);   // a placa que junta o título e os botões num quadro só
const botoesQ = [0, 1, 2, 3, 4, 5].map((i) => { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(QL, QA), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.position.set(((i % 3) - 1) * QDX, (i < 3 ? 1 : 0) * QDY, 0); gQuadro.add(m);
  const b = { c, t, m, ass: '', id: '', rotulo: '', rep: 0, txt: () => b.rotulo }; m.userData.b = b; return b; });
function abrirQuadro(n, p) {
  const info = cena.vr.sensor(n); if (!info) return; fecharQuadro(); mao.q = { n, foco: -1, t: 0, armado: false, fora: 0, rep: false, ass: '' };
  // em cima da linha do olhar até o sensor, a 0,7 m: olhando o quadro, o sensor (e o LED dele) continua à vista logo abaixo
  vt.subVectors(p, olho).normalize(); const horiz = Math.hypot(vt.x, vt.z), el = Math.atan2(vt.y, horiz) + 17 * D2R, yaw = Math.atan2(vt.x, vt.z);
  gQuadro.position.set(olho.x + Math.sin(yaw) * Math.cos(el) * 0.7, olho.y + Math.sin(el) * 0.7, olho.z + Math.cos(yaw) * Math.cos(el) * 0.7); gQuadro.lookAt(olho); gQuadro.visible = true; gQuadro.updateMatrixWorld(true);
  if (info.amp) cena.vr.tampa(n, true); desenharQuadro(true); aviso(`Ajuste de ${info.titulo}${comandosOk ? '' : ' (só olhar: o professor desligou os comandos)'}`);
}
function fecharQuadro() { if (!mao.q) return; if (cena.vr.sensor(mao.q.n) && cena.vr.sensor(mao.q.n).amp) cena.vr.tampa(mao.q.n, false); mao.q = null; gQuadro.visible = false; }
function desenharQuadro(forca) {
  const Q = mao.q, info = Q && cena.vr.sensor(Q.n); if (!info) { fecharQuadro(); return; }
  const lista = info.botoes.map(([id, txt, rep]) => ({ id, txt, rep })); lista[5] = { id: 'fechar', txt: 'Fechar', rep: 0 };   /* Fechar fica sempre no mesmo lugar: embaixo, à direita */
  botoesQ.forEach((b, i) => { const l = lista[i]; b.m.visible = !!l; if (!l) return; if (b.id !== l.id || b.rotulo !== l.txt) { b.id = l.id; b.rotulo = l.txt; b.ass = ''; } b.rep = l.rep; desenhaBotao(b, i === Q.foco, i === Q.foco && (Q.armado || Q.rep) ? Q.t / (Q.rep ? REPETE : QUADRO_TEMPO) : 0, !comandosOk && l.id !== 'fechar'); });
  const ass = [info.titulo, info.valor, info.saida, info.energ, comandosOk].join('|'); if (!forca && ass === Q.ass) return; Q.ass = ass; const g = cvT.getContext('2d');
  g.clearRect(0, 0, 1024, 200); g.fillStyle = 'rgba(12,16,20,.92)'; caixa(g, 4, 4, 1016, 192, 24); g.fill(); g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.font = '700 50px system-ui, Arial'; g.fillText(info.titulo, 30, 56);
  const sai = !info.energ ? ['SEM ENERGIA', '#55606b'] : info.saida ? ['SAÍDA LIGADA', '#1c8a3a'] : ['SAÍDA DESLIGADA', '#55606b']; g.font = '700 38px system-ui, Arial'; const w = g.measureText(sai[0]).width + 34; g.fillStyle = sai[1]; caixa(g, 1000 - w, 22, w, 64, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(sai[0], 1017 - w, 55);
  g.fillStyle = '#9fd0ff'; g.font = '600 40px system-ui, Arial'; let v = info.valor; while (g.measureText(v).width > 960 && v.length > 8) v = v.slice(0, -2); g.fillText(v, 30, 140); texT.needsUpdate = true;
}
function quadroDoOlhar(dt) {
  const Q = mao.q; raioQ.set(olho, dirOlhar); const hits = raioQ.intersectObjects(botoesQ.filter((b) => b.m.visible).map((b) => b.m), false), foco = hits.length ? botoesQ.indexOf(hits[0].object.userData.b) : -1;
  Q.fora = raioQ.intersectObject(fundoQ, false).length ? 0 : Q.fora + dt; if (Q.fora > 2.5) { fecharQuadro(); return; }
  if (foco !== Q.foco) { Q.foco = foco; Q.t = 0; Q.armado = true; Q.rep = false; }
  else if (foco >= 0 && (Q.armado || Q.rep)) { Q.t += dt; const b = botoesQ[foco]; if (Q.t >= (Q.rep ? REPETE : QUADRO_TEMPO)) { Q.t = 0; if (b.rep) Q.rep = true; else Q.armado = false; apertarQuadro(b.id); } }
  if (mao.q) desenharQuadro(false);
}
function apertarQuadro(id) {
  const Q = mao.q; if (!Q) return; if (id === 'fechar') { fecharQuadro(); return; }
  if (!comandosOk) { aviso(NEGADO, true, false, '#c98a00'); return; }
  cena.vr.acao(Q.n, id);
}
/** acionar na hora (controle ou teclado): o botão do quadro que está na mira, ou o alvo da cena */
function acionarMira() { if (mao.q) { if (mao.q.foco >= 0) apertarQuadro(botoesQ[mao.q.foco].id); return; } if (mao.alvo && mao.alvo.d <= ALCANCE) { executar(mao.alvo); mao.armado = false; } }
function maoDoOlhar(dt) {
  const ativa = !!modo && cfg.mexer && !menu.on && menu.op < 0.05 && !andando && !(PONTOS[pontoAt].segue && !pontoLivre);   /* na carona a pessoa vai junto com a peça: só olha */
  miraMao.visible = ativa; if (!ativa) { tgAlvo.s.visible = false; mao.alvo = null; progressoMira(0); cena.vr.realcar(null); return; }
  cabeca.getWorldPosition(olho); cabeca.getWorldQuaternion(qOlho); dirOlhar.set(0, 0, -1).applyQuaternion(qOlho); dirCalma.lerp(dirOlhar, 1 - Math.exp(-dt * 9)).normalize();
  // a mira fica na distância do que se olha (os dois olhos fecham nela junto com o alvo) e mantém o mesmo tamanho aparente
  { const dz = mao.q ? 0.7 : mao.alvo ? lim(mao.alvo.d, 0.35, 4) : 1.5; miraMao.position.z += (-dz - miraMao.position.z) * Math.min(1, 12 * dt); miraMao.scale.setScalar(-miraMao.position.z / 0.9); }
  if (mao.q) { tgAlvo.s.visible = false; mao.alvo = null; cena.vr.realcar(null); quadroDoOlhar(dt); progressoMira(mao.q && mao.q.foco >= 0 && (mao.q.armado || mao.q.rep) ? mao.q.t / (mao.q.rep ? REPETE : QUADRO_TEMPO) : 0); return; }
  const a = miraNaCena(), k = chaveAlvo(a);
  mao.carencia = Math.max(0, mao.carencia - dt); if (k !== mao.chave) { mao.chave = k; mao.t = 0; mao.armado = mao.carencia <= 0; } mao.alvo = a;
  cena.vr.realcar(a && a.tipo === 'borne' ? a.id : null);
  if (!a) { tgAlvo.s.visible = false; progressoMira(0); return; }
  const perto = a.d <= ALCANCE; if (perto && mao.armado) { mao.t += dt; if (mao.t >= MAO_TEMPO) { mao.t = 0; mao.armado = false; executar(a); } }
  progressoMira(perto && mao.armado ? mao.t / MAO_TEMPO : 0);
  // a etiqueta fica logo acima do alvo (não em cima dele: o LED do sensor e o borne continuam à vista) e cresce com a distância
  tgAlvo.por(a.nome, dicaAlvo(a), perto ? (a.tipo === 'botao' && a.b === 'b2' ? '#c62828' : '#1c8a3a') : '#c98a00'); const larg = lim(a.d * 0.3, 0.1, 0.9), alt = larg * 168 / 512; tgAlvo.s.scale.set(larg, alt, 1);
  tgAlvo.s.position.copy(a.p); tgAlvo.s.position.y += a.r + alt / 2 + a.d * 0.035; tgAlvo.s.visible = true;
}

// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}
// ---- comando para a bancada do PC (o servidor confere a lista e a chave do professor; a tela do PC executa e responde)
const NEGADO = 'O professor desligou os comandos pelo óculos. Você continua vendo tudo.';
let comandosIndo = 0;
/** Manda um comando. feito = o recado que aparece se a bancada aceitar (a resposta dela, se vier, aparece junto). */
async function mandarComando(c, feito, cor) {
  if (!comandosOk) { aviso(NEGADO, true, false, '#c98a00'); return { ok: false }; }
  if (comandosIndo > 3) return { ok: false }; comandosIndo++;
  try { const r = await (await fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: meuId, c }) })).json();
    if (r.ok === false) aviso(r.msg || 'A bancada não aceitou o comando.', true, false, '#c62828'); else if (feito || r.msg) aviso([feito, r.msg].filter(Boolean).join(' · '), true, false, cor); return r; }
  catch (e) { aviso('O simulador não respondeu ao comando. Confira o Wi-Fi.', true, false, '#c62828'); return { ok: false }; } finally { comandosIndo--; }
}

let tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
/** Aviso: vai para o painel de informações e, a não ser que venha calado, aparece diante dos olhos por alguns segundos. */
function aviso(t, forcaPainel, calado, cor) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; if (!calado) recado(t, cor); }
// >>> ADAPTAR [7] não há área cercada nesta bancada
function dentroDaCerca() { return false; }
// >>> ADAPTAR [8] painel e etiquetas: lê o estado da bancada (S), o mesmo que a tela do PC recebe
const CURTO = F.proc.funcoes.map((f) => f.curto);
function atualizaPainel(t) {
  if (t - tPainel < 180) return; tPainel = t;
  const semLig = !S || performance.now() - tUltR > 2500, C = S && S.clp;
  const vis = comEtiquetas && !!modo && !semLig;
  // etiquetas presas à cena: em cima de cada estação (duas alturas alternadas, para uma não tapar a outra; de longe crescem), no painel elétrico e no multímetro
  cabeca.getWorldPosition(olho);
  tgEst.forEach((tg, n) => { const e = S && S.est[n], x = F.proc.estacoes[n] - F.proc.comp / 2; tg.s.visible = vis && !!e && !mao.q; if (!tg.s.visible) return;   /* com o quadro de ajuste aberto elas saem da frente */
    const larg = lim(0.2 * Math.hypot(x - olho.x, 1.2 - olho.y, 0.1 - olho.z), 0.24, 0.42), alt = larg * 112 / 512; tg.s.scale.set(larg, alt, 1); tg.s.position.set(x, 1.14 + alt / 2 + (n % 2) * alt * 1.12, 0.1);
    tg.por(`E${n + 1} · ${!e.energ ? 'sem energia' : e.bk ? 'LIGADO' : 'desligado'}`, !e.energ ? '#55606b' : e.bk ? '#1c8a3a' : '#3a444e'); });
  tgPainelEl.s.visible = vis; if (vis) { tgPainelEl.s.position.set(-1.62, 2.02, -0.38); tgPainelEl.por(`S7-1200 · ${!C.on ? 'sem alimentação' : C.run ? 'RUN' : 'STOP'}`, !C.on ? '#c8281e' : C.run ? '#1c8a3a' : '#c98a00'); }
  const med = leitura(), medidaTxt = med ? med.txt : '';
  tgMedida.s.visible = !!modo && !!med; if (med) { const pm = cena.vr.medidor(), larg = lim(0.32 * pm.distanceTo(olho), 0.14, 0.7), alt = larg * 112 / 512; tgMedida.s.scale.set(larg, alt, 1); tgMedida.s.position.copy(pm); tgMedida.s.position.y += 0.045 + alt / 2; tgMedida.por(med.txt, '#c98a00'); }
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 3200) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'Sem estado da bancada: a tela do simulador precisa estar aberta e visível no PC, e o celular no mesmo Wi-Fi.'; corMsg = '#ff9d94'; }
  else if (!comandosOk) msg = 'O professor desligou os comandos pelo óculos: você só observa.';
  const linhas = S ? S.est.map((e, n) => (e ? [`E${n + 1} ${CURTO[n]} · ${F.sensores.find((s) => s.id === e.id).modelo.split(' + ')[0]}`, !e.energ ? 'sem energia' : e.bk ? 'LIGADO' : 'desligado', e.energ && e.bk] : [`E${n + 1} ${CURTO[n]} · vazia`, '', false])) : [];
  const soma = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const ass = [semLig, S && S.fonte.ligada, S && S.fonte.curto, C && C.on, C && C.run, S && Math.round(S.proc.v * 100), JSON.stringify(linhas), S && soma(S.proc.sep), S && soma(S.proc.pass), comMedir, medidaTxt, msg, pontoLivre ? '' : pontoAt, comPainel].join('~');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 38px system-ui, Arial'; const w = g.measureText(txt).width + 32; g.fillStyle = cor; caixa(g, x, 24, w, 62, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 16, 56); x += w + 12; };
  if (semLig) chip('SEM LIGAÇÃO', '#c8281e');
  else { chip(S.fonte.curto ? 'FONTE: CURTO' : S.fonte.ligada ? 'FONTE 24 V' : 'FONTE DESLIGADA', S.fonte.curto ? '#c8281e' : S.fonte.ligada ? '#1c8a3a' : '#55606b'); chip(!C.on ? 'CLP SEM ENERGIA' : C.run ? 'CLP RUN' : 'CLP STOP', !C.on ? '#55606b' : C.run ? '#1c8a3a' : '#c98a00'); chip(S.proc.v > 0.001 ? `ESTEIRA ${Math.round(S.proc.v * 100)} cm/s` : 'ESTEIRA PARADA', S.proc.v > 0.001 ? '#0a5fb4' : '#55606b'); }
  const linha = (y, txt, cor = '#fff', fonte2 = '600 40px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linhas.forEach(([a, b, on], i) => { const y = 132 + i * 54; linha(y, a, '#d5dde2', '600 38px system-ui, Arial'); if (b) { g.font = '700 36px system-ui, Arial'; const w = g.measureText(b).width + 28; g.fillStyle = on ? '#1c8a3a' : '#3a444e'; caixa(g, 990 - w, y - 23, w, 46, 10); g.fill(); g.fillStyle = '#fff'; g.fillText(b, 1004 - w, y); } });
  if (S) linha(352, comMedir ? (medidaTxt ? 'Multímetro: ' + medidaTxt : 'Multímetro em V DC') : `Separadas ${soma(S.proc.sep)} · Passaram ${soma(S.proc.pass)}`, comMedir ? '#ffd76a' : '#d5dde2', '600 38px system-ui, Arial');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 430); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 476); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · comandos ${comandosOk ? 'liberados' : 'desligados'}`, 32, 560);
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
  if (p.segue && !pontoLivre) { const c = cena.tcp(), k = Math.min(1, 2.5 * dt); rig.position.x += (caronaX(c.x) - rig.position.x) * k; rig.position.y += (c.y + CARONA[1] - cfg.altura - rig.position.y) * k; rig.position.z += (c.z + CARONA[2] - rig.position.z) * k; }
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); maoDoOlhar(dt); mostraRecado(); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  // >>> ADAPTAR [9] não há máscara aqui: o que só o óculos dá nesta bancada é chegar perto e mexer (ver "mexer na bancada pelo olhar") e a carona na peça
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  // desenho: no óculos, uma metade da tela para cada olho. A sombra é refeita só quando algo se mexe (a cena marca) e serve aos dois olhos.
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// ---------------------------------------------------------------- ligação com o simulador: a tela do PC publica o estado e o servidor repassa (tipo A)
// >>> ADAPTAR [10] estado vindo da página do PC: api/vr/eventos, evento "e" = { S: estado da bancada, comandos: o professor deixa o óculos comandar? }
const ev = new EventSource('api/vr/eventos?vr=1');
ev.addEventListener('e', (m) => { let d = null; try { d = JSON.parse(m.data); } catch (e) { return; } if (!d || !d.S) return; S = d.S; comandosOk = !!d.comandos; tUltR = performance.now(); cena.atualizar(S); st('#stSim', 'ok', 'Ligado à bancada do PC, ao vivo'); st('#stCmd', comandosOk ? 'ok' : 'esp', comandosOk ? 'Você pode mexer na bancada (o professor liberou)' : 'Só observar: o professor desligou os comandos'); });
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
setInterval(() => { if (ev.readyState === 1 && performance.now() - tUltR > 3000) st('#stSim', 'esp', 'Ligado ao PC, mas sem estado: deixe a tela do simulador aberta e visível no PC'); }, 1000);

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Bancada 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => Number(v).toFixed(2).replace('.', ',') + ' m']];
for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
  e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura' && !PONTOS[pontoAt].alt) cabeca.position.y = cfg.altura; guardar(); }); }
for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cMexer', 'mexer'], ['#cPainel', 'painel']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } }); }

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
  travaTela(); irPonto(pontoAt, true); dicaEntrada(); tEntrou = performance.now(); avisouCtl = false; aviso(m === 'vr' ? 'Olhe em volta. O painel de informações, quando ligado, fica à sua esquerda.' : 'Mova o celular (ou arraste) para olhar em volta.', false, true);
}
function sair() {
  if (!modo) return; modo = null; fecharQuadro(); mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true;
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
  try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
function mostraBarra() { $('#barraVR').hidden = false; tBarra = performance.now(); setTimeout(() => { if (performance.now() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
$('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
$('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
