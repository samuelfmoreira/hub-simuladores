// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra a MESMA esteira do simulador, ao vivo.
// (Módulo da skill realidade-virtual-simuladores, que saiu do Yaskawa GP25; a interação pelo olhar saiu do Smar 4–20 mA.)
// - a cena é a de esteira3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, etiquetas, visores ampliados);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - esta página manda duas coisas ao simulador: a pose da cabeça (para o espelho na tela do PC) e os pedidos da LISTA FECHADA do servidor
//   (api/vr/comando): teclas da HMI do inversor, botões da IHM do painel e "colocar caixa". Tudo o mais é recusado lá.
import * as THREE from 'three';
import { iniciarEsteira, atualizarEsteira, registrarIHM3D, atualizarTexturaIHM, cenaVR as cena, HMI_REMOTA } from './esteira3d.js';
import { IHMTela, LARG as IHM_L, ALT as IHM_A } from './ihm.js';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// chave do armazenamento deste simulador (um simulador não lê os ajustes do outro)
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cfw500redevr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('cfw500redevr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// o único canal de comandos desta página: a lista fechada do servidor (teclas da HMI do inversor, IHM do painel e colocar caixa)
const mandar = (d) => fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json()).catch(() => ({ ok: false, erro: 'sem ligação com o simulador' }));
// IHM do painel: a mesma classe da tela do PC desenha no canvas que vira a tela 3D; o que ela "envia" vira pedido da lista fechada
const cvIHM = document.createElement('canvas');
const ihmTela = new IHMTela(cvIHM, async (id, valor) => { const r = await mandar({ tipo: 'ihm', id, valor }); return r.ok === false ? { erro: r.erro } : r.recusado ? { erro: r.recusado } : { ok: true }; });
registrarIHM3D(cvIHM, { tocar: () => {}, apontar: () => false });
iniciarEsteira($('#cenaVR'), { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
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

// ---------------------------------------------------------------- pontos de observação: [x, z] em metros da cena
// (a esteira vai de x = 0 a 4 m, em z = 0; a frente é +z; o painel QC-01 fica atrás, em z = -2,1; o motor, na cabeceira, do lado +z)
// Escolhidos pela planta e conferidos por foto. alt = altura dos olhos quando não é a do chão. mexe = o que dá para acionar ali.
const PONTOS = [
  { nome: 'Entrada do galpão, vista geral', pos: [1.4, 4.0], olha: [2.2, -0.4] },
  { nome: 'Painel QC-01: HMI do inversor e IHM', pos: [1.42, -0.84], olha: [1.3, -2.1], mexe: 'painel' },
  { nome: 'Alimentação: colocar caixa', pos: [-1.15, 1.0], olha: [2.2, 0], baixo: -0.12, mexe: 'caixa' },
  { nome: 'Motor e redutor', pos: [4.95, 1.95], olha: [4.0, 0.7], alt: 1.4, baixo: -0.42 },
  { nome: 'Descarga: sensor S2, calha e caçamba', pos: [4.9, -1.75], olha: [4.4, 0], baixo: -0.2 },
  { nome: 'Do alto, sobre a esteira', pos: [2.0, 3.3], olha: [2.0, -0.2], alt: 3.7, baixo: -0.62 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; agir.chegou = true; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'motor', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyM: 'motor', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comMotor = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // Motor aberto: o recurso deste simulador que só o óculos mostra. A carcaça fica translúcida e aparecem o estator, as bobinas,
  // os rolamentos e a gaiola de esquilo girando. É só desenho: não muda nada no inversor nem na esteira.
  else if (a === 'motor') { comMotor = !comMotor; cena.motorAberto(comMotor); aviso(comMotor ? 'Motor aberto: estator, bobinas e a gaiola girando' : 'Motor fechado'); }
  else if (a === 'agir') agirJa();                                                 // pelo controle (ou tecla F): aciona na hora o que está na mira
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([2.0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: a esteira está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// até onde dá para andar: as paredes do galpão ficam em x = -5 e 11, z = -4,6 (fundo) e z = +6,6 (frente); aqui com folga (metros da cena)
const GALPAO = { x0: -4.6, x1: 10.6, z0: -4.2, z1: 6.2 };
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

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas, telão da câmera e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a linha, à frente, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// etiquetas presas à cena: uma por coisa que vale identificar de longe (são preenchidas em atualizaPainel)
const tgMotor = etiqueta(0.72), tgEsteira = etiqueta(0.66), tgPainel = etiqueta(0.8), tgCacamba = etiqueta(0.5);
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['motor', () => (comMotor ? 'Motor: aberto' : 'Motor: fechado'), 1, -1]];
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
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (comMotor ? ' · motor aberto' : ''), comando: cfg.comando, painel: comPainel, menu: menu.on, andando };
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0, ihmCfg = null, tIHM = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const num = (v, d = 1) => Number(v || 0).toFixed(d).replace('.', ',');
// painel e etiquetas: tudo aqui lê o estado deste simulador (R = o mesmo instante que a tela do PC recebe, umas 25 vezes por segundo).
// (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas. No máximo 8 linhas grandes.
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, d = R.drive, pl = d.planta, falha = d.falha ? 'F' + String(d.falha).padStart(4, '0') : '';
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : !d.ligado ? ['DESENERGIZADO', '#55606b'] : falha ? ['FALHA ' + falha, '#c8281e'] : d.pwm ? ['GIRANDO', '#1c8a3a'] : d.alarmes.length ? ['ALARME', '#c98a00'] : ['PRONTO', '#55606b'];
  const ihmOk = !!(R.ihm && R.ihm.comOk), incl = pl.cfg.inclinacao || 0;
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (falha) { msg = `Inversor em falha ${falha}: veja a HMI no painel QC-01.`; corMsg = '#ff9d94'; }
  else if (pl.travada) { msg = 'Esteira travada: há um objeto preso na cabeceira.'; corMsg = '#ff9d94'; }
  else if (!R.vrInterage) msg = 'Você só observa: a interação está desligada na tela do PC.';
  else if (!d.ligado) msg = 'Inversor desenergizado: a energia é ligada na tela do PC.';
  const ass = [estado[0], d.locRem, num(d.f), num(d.ref), Math.round(d.rpm / 5), num(d.i), num(pl.vel, 2), incl, pl.caixas.length, pl.entregues, pl.s1, pl.s2, ihmOk, msg, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena
  const vis = comEtiquetas && !!modo;
  for (const e of [tgMotor, tgEsteira, tgPainel, tgCacamba]) e.s.visible = vis;
  if (vis) {
    const geo = cena.geo(), sobe = Math.sin(incl * D2R);
    tgMotor.s.position.set(geo.motor[0], geo.motor[1] + 0.36, geo.motor[2] + 0.05); tgMotor.por(d.pwm ? `Motor · ${Math.round(d.rpm)} rpm · ${num(d.i)} A` : 'Motor parado', d.pwm ? '#1c8a3a' : '#55606b');
    tgEsteira.s.position.set(2.4, geo.ALT + 0.62 + 2.4 * sobe, 0); tgEsteira.por(Math.abs(pl.vel) > 0.005 ? `Esteira · ${num(pl.vel, 2)} m/s` : 'Esteira parada', Math.abs(pl.vel) > 0.005 ? '#1c8a3a' : '#55606b');
    tgPainel.s.position.set(1.95, 2.45, -2.05); tgPainel.por(!d.ligado ? 'CFW500 desenergizado' : falha ? `CFW500 em falha ${falha}` : `CFW500 · ${d.locRem} · ${num(d.f)} Hz`, falha ? '#c8281e' : d.pwm ? '#1c8a3a' : '#0a5fb4');
    tgCacamba.s.position.set(geo.L + 1.9, 0.98, 0); tgCacamba.por(`Entregues: ${pl.entregues}`, '#0a5fb4');
  }
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(estado[0], estado[1]); if (d.ligado) chip(d.locRem === 'LOC' ? 'LOCAL' : 'REMOTO', '#0a5fb4');
  const linha = (y, rot, val, cor = '#fff') => { g.font = '600 44px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(rot, 32, y); g.font = '700 44px system-ui, Arial'; g.fillStyle = cor; g.textAlign = 'right'; let t2 = String(val); while (g.measureText(t2).width > 620 && t2.length > 6) t2 = t2.slice(0, -2); g.fillText(t2 === String(val) ? t2 : t2 + '…', 992, y); g.textAlign = 'left'; };
  linha(148, 'Frequência', `${num(d.f)} Hz (ref. ${num(d.ref)})`, d.pwm ? '#7dffa0' : '#fff');
  linha(212, 'Motor', `${Math.round(d.rpm)} rpm · ${num(d.i)} A`, d.pwm ? '#7dffa0' : '#fff');
  linha(276, 'Esteira', `${num(pl.vel, 2)} m/s${incl ? ` · ${incl > 0 ? '+' : ''}${incl}°` : ''}`, '#9fd0ff');
  linha(340, 'Caixas', `${pl.caixas.length} na esteira · ${pl.entregues} entregues`);
  linha(404, 'Sensores', `S1 ${pl.s1 ? 'atuado' : 'livre'} · S2 ${pl.s2 ? 'atuado' : 'livre'}`, pl.s1 || pl.s2 ? '#ffd76a' : '#fff');
  linha(468, 'IHM do painel', ihmOk ? 'comunicando com o CLP' : 'sem CLP', ihmOk ? '#7dffa0' : '#ffd76a');
  if (msg) { g.font = '600 34px system-ui, Arial'; g.fillStyle = corMsg; let t2 = msg; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === msg ? t2 : t2 + '…', 32, 526); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, 32, 572);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- interação pelo olhar (só com a caixa "O que o óculos pode fazer" marcada na tela do PC)
// Diante do painel QC-01 aparecem dois visores ampliados: a IHM do painel (à esquerda) e a HMI do inversor (à direita). Olhar reto dá no painel
// de verdade, que não aciona nada. Ficar olhando uma tecla ou um botão por 0,9 s aciona. As teclas da HMI ficam apertadas enquanto a pessoa
// olha (as setas repetem, como no aparelho). Na alimentação, um botão põe uma caixa na esteira. O que estava na mira ao chegar não conta.
const TEMPO_AGIR = 0.9, LUPA_IHM = { l: 0.74, a: 0.74 * IHM_A / IHM_L }, LUPA_HMI = { l: 0.36, a: 0.36 * HMI_REMOTA.altPx / HMI_REMOTA.largPx };
const agir = { foco: null, t: 0, armado: false, chegou: true, valia: false, segura: null, apertou: false, tSeg: 0, alvo: null };
let lupaIHM = null, lupaHMI = null, btCaixa = null, destaque = null, anel = null, anelPasso = -1, entradaXZ = null, painelXZ = null;
const vO = new THREE.Vector3(), vD = new THREE.Vector3(), vP = new THREE.Vector3(), qW = new THREE.Quaternion(), qI = new THREE.Quaternion();
function montaInteracao() {
  const geo = cena.geo(), P = PONTOS.find((p) => p.mexe === 'painel'), olhos = 1.6;
  painelXZ = { x: P.pos[0], z: P.pos[1] }; entradaXZ = { x: geo.entrada[0], z: geo.entrada[2] };
  const f = new THREE.Vector3(geo.ihm[0] - P.pos[0], 0, geo.ihm[2] - P.pos[1]).normalize(), eixoY = new THREE.Vector3(0, 1, 0);
  const lupa = (tex, T, ang, dist, y) => { const g = new THREE.Group();
    const fundo = new THREE.Mesh(new THREE.PlaneGeometry(T.l + 0.03, T.a + 0.03), new THREE.MeshBasicMaterial({ color: 0x0b0d0f, toneMapped: false, fog: false })); fundo.position.z = -0.002; g.add(fundo);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(T.l, T.a), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); g.add(m);
    const d = f.clone().applyAxisAngle(eixoY, ang).multiplyScalar(dist); g.position.set(P.pos[0] + d.x, y, P.pos[1] + d.z); g.lookAt(P.pos[0], y, P.pos[1]); g.visible = false; mundo3.add(g); return g; };
  lupaIHM = lupa(geo.texIHM, LUPA_IHM, 0.74, 1.0, olhos + 0.02); lupaHMI = lupa(geo.texHMI, LUPA_HMI, -0.58, 0.92, olhos - 0.08);
  // botão "Colocar caixa", logo acima da entrada da esteira, de frente para o ponto de observação da alimentação.
  // Fica fora da linha do olhar de quem chega (que mira o meio da esteira): olhar reto não aciona.
  { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.185), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, fog: false, depthTest: false })); m.renderOrder = 1001;
    const A = PONTOS.find((p) => p.mexe === 'caixa'); m.position.set(geo.entrada[0] + 0.1, geo.ALT + 0.62, geo.entrada[2]); m.lookAt(A.pos[0], 1.62, A.pos[1]); m.visible = false; mundo3.add(m);
    btCaixa = { m, c, t, ass: '', txt: () => 'Colocar caixa' }; }
  destaque = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.38, depthTest: false, toneMapped: false, fog: false })); destaque.renderOrder = 1002; destaque.visible = false; mundo3.add(destaque);
}
/** onde o raio do olhar fura o plano de uma malha (em metros, no quadro da própria malha); null se não fura pela frente */
function olharNoPlano(m) {
  m.getWorldQuaternion(qW); qI.copy(qW).invert(); cabeca.getWorldPosition(vO).sub(m.getWorldPosition(vP)).applyQuaternion(qI);
  cabeca.getWorldQuaternion(qW); vD.set(0, 0, -1).applyQuaternion(qW).applyQuaternion(qI); if (vD.z > -0.08) return null;
  const t = -vO.z / vD.z; return t < 0.25 || t > 4.5 ? null : { x: vO.x + vD.x * t, y: vO.y + vD.y * t };
}
function alvoNaMira() {
  if (lupaHMI.visible) { const p = olharNoPlano(lupaHMI); if (p) { const px = (p.x / LUPA_HMI.l + 0.5) * HMI_REMOTA.largPx, py = (0.5 - p.y / LUPA_HMI.a) * HMI_REMOTA.altPx;
    const k = HMI_REMOTA.teclas.find((z) => px >= z.x && px <= z.x + z.w && py >= z.y && py <= z.y + z.h);
    if (k) return { id: 'tecla:' + k.k, tecla: k.k, plano: lupaHMI, cx: ((k.x + k.w / 2) / HMI_REMOTA.largPx - 0.5) * LUPA_HMI.l, cy: (0.5 - (k.y + k.h / 2) / HMI_REMOTA.altPx) * LUPA_HMI.a, l: k.w / HMI_REMOTA.largPx * LUPA_HMI.l, a: k.h / HMI_REMOTA.altPx * LUPA_HMI.a }; } }
  if (lupaIHM.visible) { const p = olharNoPlano(lupaIHM); if (p) { const px = (p.x / LUPA_IHM.l + 0.5) * IHM_L, py = (0.5 - p.y / LUPA_IHM.a) * IHM_A, z = ihmTela.zonaEm(px, py);
    if (z && !z.inativa) return { id: 'ihm:' + z.id, ihm: [z.x + z.w / 2, z.y + z.h / 2], plano: lupaIHM, cx: ((z.x + z.w / 2) / IHM_L - 0.5) * LUPA_IHM.l, cy: (0.5 - (z.y + z.h / 2) / IHM_A) * LUPA_IHM.a, l: z.w / IHM_L * LUPA_IHM.l, a: z.h / IHM_A * LUPA_IHM.a }; } }
  if (btCaixa.m.visible) { const p = olharNoPlano(btCaixa.m); if (p && Math.abs(p.x) < 0.22 && Math.abs(p.y) < 0.0925) return { id: 'caixa', caixa: true, plano: null }; }
  return null;
}
function soltarTecla() { if (!agir.segura) return; mandar({ tipo: 'tecla', tecla: agir.segura, on: false }); agir.segura = null; }
function disparar(al, impulso) {
  if (al.tecla) { soltarTecla(); const k = al.tecla, ida = mandar({ tipo: 'tecla', tecla: k, on: true }); if (!impulso) { agir.segura = k; agir.tSeg = 0; agir.apertou = false; ida.then((r) => { if (agir.segura === k) { if (r && r.ok) agir.apertou = true; else agir.segura = null; } }); } }   // sem repetição do pedido, o servidor solta a tecla sozinho em 0,7 s
  else if (al.ihm) { ihmTela.toque(al.ihm[0], al.ihm[1], 'down'); setTimeout(() => ihmTela.toque(al.ihm[0], al.ihm[1], 'up'), 160); }
  else if (al.caixa) mandar({ tipo: 'caixa' }).then((r) => { if (r.ok && !r.repetido) aviso(r.colocada ? 'Caixa colocada na esteira' : 'A entrada está ocupada: espere a caixa andar'); });
}
const pode = () => !!modo && !!R && R.vrInterage !== false && !menu.on && !!lupaIHM;
function agirJa() { const al = pode() ? alvoNaMira() : null; if (al) disparar(al, true); else aviso('Nada na mira para acionar'); }
function interacao(dt, t) {
  if (!lupaIHM) { if (cena.pronto()) montaInteracao(); else return; }
  const perto = (c, r) => Math.hypot(rig.position.x - c.x, rig.position.z - c.z) < r && rig.position.y < 0.6;
  const noPainel = !!modo && perto(painelXZ, 1.9), comCaixa = !!modo && !!R && R.vrInterage !== false && perto(entradaXZ, 2.7), vale = pode();
  // um alvo que APARECE já na mira (a pessoa chegou andando, ou o professor religou a interação) vale como o da chegada: só conta depois que o olhar sai e volta
  if ((noPainel && !lupaIHM.visible) || (comCaixa && !btCaixa.m.visible) || (vale && !agir.valia)) agir.chegou = true; agir.valia = vale;
  lupaIHM.visible = lupaHMI.visible = noPainel; btCaixa.m.visible = comCaixa;
  if (t - tIHM > (noPainel ? 200 : 600)) { tIHM = t; ihmTela.desenhar(); atualizarTexturaIHM(!!(R && R.ihm && R.ihm.comOk)); }
  let al = vale ? alvoNaMira() : null;
  if (agir.chegou) { if (!al) agir.chegou = false; al = null; }                    // o que já estava na mira ao chegar não conta: só depois que o olhar sai e volta
  const id = al ? al.id : null;
  if (id !== agir.foco) { soltarTecla(); agir.foco = id; agir.t = 0; agir.armado = true; }
  else if (al && agir.armado) { agir.t += dt; if (agir.t >= TEMPO_AGIR) { agir.armado = false; agir.t = 0; disparar(al); } }
  if (agir.segura && agir.apertou) { agir.tSeg += dt; if (agir.tSeg >= 0.25) { agir.tSeg = 0; const k = agir.segura; mandar({ tipo: 'tecla', tecla: k, on: true, manter: true }).then((r) => { if (r && r.solta && agir.segura === k) agir.segura = null; }); } }   // se o simulador já soltou a tecla, ela só volta quando o olhar sair e voltar
  agir.alvo = al;
  // o que a pessoa vê: a mira, um retângulo verde sobre o alvo e um anel que fecha com o tempo
  if (noPainel || btCaixa.m.visible) mira.visible = true;
  destaque.visible = !!(al && al.plano); if (destaque.visible) { al.plano.localToWorld(destaque.position.set(al.cx, al.cy, 0.004)); al.plano.getWorldQuaternion(destaque.quaternion); destaque.scale.set(al.l, al.a, 1); destaque.material.opacity = agir.segura ? 0.6 : 0.38; }
  desenhaBotao(btCaixa, !!(al && al.caixa), al && al.caixa && agir.armado ? agir.t / TEMPO_AGIR : 0);
  const passo = al && agir.armado ? Math.max(1, Math.round((agir.t / TEMPO_AGIR) * 16)) : 0;
  if (passo !== anelPasso) { anelPasso = passo; if (anel) { cabeca.remove(anel); anel.geometry.dispose(); anel = null; }
    if (passo) { anel = new THREE.Mesh(new THREE.RingGeometry(0.015, 0.021, 32, 1, Math.PI / 2, -2 * Math.PI * passo / 16), new THREE.MeshBasicMaterial({ color: 0x7dffa0, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); anel.position.z = -0.9; anel.renderOrder = 1005; cabeca.add(anel); } }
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
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); interacao(dt, t); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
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

// ---------------------------------------------------------------- ligação com o simulador
// O celular recebe o mesmo instante que a tela do PC (lá por Socket.IO; aqui por uma corrente de eventos, que passa pela porta HTTPS).
// ?vr=1 é para o simulador contar o celular na janela do QR Code.
const ev = new EventSource('api/eventos?vr=1');
ev.addEventListener('c', (m) => { ihmCfg = JSON.parse(m.data).ihm.cfg; ihmTela.atualizar(R ? R.ihm : null, ihmCfg); });
ev.addEventListener('e', (m) => {
  R = JSON.parse(m.data); tUltR = performance.now(); atualizarEsteira(R); ihmTela.atualizar(R.ihm, ihmCfg || undefined); st('#stSim', 'ok', 'Ligado ao simulador');
  st('#stAgir', R.vrInterage !== false ? 'ok' : 'esp', R.vrInterage !== false ? 'Pelo olhar você usa a HMI do inversor e a IHM do painel, e põe caixas na esteira' : 'Você só observa: a interação está desligada na tela do PC');
});
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Esteira 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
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
