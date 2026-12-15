// =====================================================================================================================
// REALIDADE VIRTUAL DA CÉLULA: o celular no óculos (VR Box e parecidos) mostra a MESMA célula do simulador, ao vivo.
// Módulo padrão dos simuladores do HUB (veio do Yaskawa GP25); o que é próprio desta célula está marcado com "CÉLULA [n]".
// - a cena é a de cena.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima
//   (painel, etiquetas, foto do Sistema de Visão);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - só observa: esta página não manda comando nenhum à célula (e o servidor não aceita comando da ligação dela).
// Unidades: a cena trabalha em mm. O "corpo" (rig) tem escala 1000, então tudo que está preso a ele (cabeça, olhos, painel, menu)
// é escrito em metros; posições no chão da sala (rig.position, etiquetas) são em mm da cena.
// =====================================================================================================================
import * as THREE from 'three';
import { criarCena } from './cena.js';

const { GEO, PRODUTOS, ETAPAS_ROBO, BITS_MAQUINA, BITS_CLP, REGS_MAQUINA } = window.COMUM;

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// CÉLULA [1] chave do armazenamento deste simulador
try { Object.assign(cfg, JSON.parse(localStorage.getItem('celulavr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('celulavr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// CÉLULA [2] a MESMA função de cena que a tela do PC usa, com o gancho de realidade virtual. Nada a desligar: a moldura azul do campo
//     da câmera e a proteção de policarbonato ficam como na tela do PC.
const cena = criarCena($('#telaVR'), { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro });
const { cena: mundo3, renderer, paraThree, metro: M, piso: CHAO } = cena.tres;        // M = unidades da cena por metro (1000); CHAO = altura do piso na cena
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.scale.setScalar(M); rig.add(cabeca); mundo3.add(rig); rig.position.y = CHAO; cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02 * M, 90 * M), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02 * M, 90 * M);
camE.position.x = -0.032; camD.position.x = 0.032; cabeca.add(camE, camD, camMono);            // 64 mm entre os olhos
// Se o celular perder o contexto 3D (troca de aplicativo, pouca memória), as texturas da cena se perdem e ela volta escura: recarrega a página.
renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
// As câmeras herdam a posição e a direção da cabeça, mas NÃO a escala do corpo: com escala, a névoa e o alcance das luzes da cena (em mm) sairiam errados.
{ const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1);
  for (const cam of [camE, camD, camMono]) { const base = cam.updateMatrixWorld; cam.updateMatrixWorld = function (forca) { base.call(this, forca); this.matrixWorld.decompose(p, q, e); this.matrixWorld.compose(p, q, um); this.matrixWorldInverse.copy(this.matrixWorld).invert(); }; } }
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

// CÉLULA [3] pontos de observação, escolhidos pela planta e conferidos por foto. pos/olha em mm, nos eixos da célula
//     (X = sentido da esteira; Y = para o lado do operador). alt = altura dos olhos em metros, quando não é a de pé. baixo = inclinação inicial do olhar (rad).
// ---------------------------------------------------------------- pontos de observação
const PONTOS = [
  { nome: 'Passarela de pedestres, visão geral', pos: [600, 3900], olha: [-350, 0] },
  { nome: 'Posto do operador', pos: [-520, 1550], olha: [-470, 100] },
  { nome: 'Câmera do Sistema de Visão, de perto', pos: [130, 1320], olha: [0, 0], alt: 1.3, baixo: -0.3 },
  { nome: 'Robô e bandeja', pos: [2000, -300], olha: [480, -280] },
  { nome: 'Entrada das placas', pos: [-1040, 1750], olha: [-1010, 0] },
  { nome: 'Por trás: controlador do robô', pos: [-300, -2300], olha: [300, -600] },
  { nome: 'Do alto', pos: [-1900, 2700], olha: [-300, -80], alt: 3.2, baixo: -0.6 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = CHAO; andando = false;
  // CÉLULA [4] sem "carona": a célula é de bancada e o robô trabalha colado à câmera e à proteção; presa à garra, a pessoa atravessaria as duas.
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, CHAO, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; gFoto.rotation.y = olhar().yaw - LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'foto', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'ponto' };
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'foto', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'foto', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comFoto = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; aviso(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas desligadas'); }
  // CÉLULA [11] ação própria deste processo: 'foto' mostra, grande e à direita do olhar, a última imagem que o Sistema de Visão tirou (ver [9]).
  //     Em 'recentrar', [60, -60, 0] é o meio da célula.
  else if (a === 'foto') { comFoto = !comFoto; if (comFoto) gFoto.rotation.y = olhar().yaw - LADO_PAINEL; aviso(comFoto ? 'Foto do Sistema de Visão: fica à sua direita' : 'Foto do Sistema de Visão oculta'); }
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([60, -60, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; gFoto.rotation.y = olhar().yaw - LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: a célula está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// CÉLULA [5] até onde dá para andar, em mm da cena: as paredes do galpão (com folga) e o que não se atravessa, com folga para o corpo:
//     a célula, o armário do robô, a estação anterior da linha, o guarda-corpo da passarela (com a passagem em frente à célula),
//     o porta-paletes, os paletes do piso e os quadros elétricos. Quem anda desliza ao longo do obstáculo, não entra nele.
const GALPAO = { x0: -8450, x1: 8450, z0: -5450, z1: 7450 };
const OBSTACULOS = [{ x0: -1265, x1: 1180, z0: -830, z1: 840 }, { x0: -340, x1: 1140, z0: -1470, z1: -480 }, { x0: -3850, x1: -900, z0: -910, z1: 910 },
  { x0: -9000, x1: -1350, z0: 2920, z1: 3320 }, { x0: 1550, x1: 9000, z0: 2920, z1: 3320 },
  { x0: 900, x1: 7200, z0: -6000, z1: -4250 }, { x0: 3350, x1: 7050, z0: -4250, z1: -2550 }, { x0: -8550, x1: -5350, z0: -6000, z1: -5000 }];
const livre = (x, z) => !OBSTACULOS.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1);
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt) { cabeca.position.y = cfg.altura; rig.position.y = CHAO; }               // saiu andando do alto (ou de perto da câmera): volta para a altura de pé
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt * M;
    const nx = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1), nz = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1);
    if (livre(nx, rig.position.z)) rig.position.x = nx; if (livre(rig.position.x, nz)) rig.position.z = nz; pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas, foto do Sistema de Visão e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a célula, que fica à frente e para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
// CÉLULA [9] recurso deste processo: a FOTO DO SISTEMA DE VISÃO. É o mesmo desenho do monitor que está dentro da célula (programa, imagem, OK/NG,
//     ferramentas, X, Y, ângulo e a correção mandada ao robô), mostrado grande, à DIREITA do olhar. De longe, o monitor da célula não se lê no óculos.
const texFoto = new THREE.CanvasTexture(cena.telaMonitor); texFoto.colorSpace = THREE.SRGBColorSpace;
const gFoto = new THREE.Group(), foto = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9 * 540 / 640), new THREE.MeshBasicMaterial({ map: texFoto, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
foto.renderOrder = 1002; foto.position.set(0, -0.1, -1.3); foto.rotation.x = -0.08; foto.visible = false; gFoto.add(foto); rig.add(gFoto);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg * M, larg * M * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// CÉLULA [6] etiquetas presas à cena (largura em metros; são preenchidas em atualizaPainel)
const tgVis = etiqueta(0.62), tgRobo = etiqueta(0.62), tgBand = etiqueta(0.44), tgEst = etiqueta(0.44);

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
// CÉLULA [12] botões do menu do olhar: 6 lugares fixos (2 fileiras x 3 colunas); o sexto é a foto do Sistema de Visão.
//     Não acrescente fileira nem coluna: a geometria abaixo foi medida para a pessoa não escolher sem querer.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['foto', () => (comFoto ? 'Foto: ligada' : 'Foto: oculta'), 1, -1]];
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
function dicaNaFrente(txt, seg = 9) { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, '#5a3fc0'); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9 * M, rig.position.y + (cabeca.position.y - 0.28) * M, rig.position.z - Math.cos(h) * 1.9 * M); tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002; tDicaFim = performance.now() + seg * 1000; }

const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para os seus pés: aparece o menu' : 'Joystick anda · botão A troca de ponto');
let tEntrou = 0, avisouCtl = false;
// ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista (isso não comanda nada)
const meuId = Math.random().toString(36).slice(2, 12).padEnd(6, 'x'), vPose = new THREE.Vector3(), qPose = new THREE.Quaternion(); let tPose = 0, poseIndo = false;
function mandaPose(t, fim) {
  if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map((v) => a3(v / M)), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, painel: comPainel, menu: menu.on, andando };   // a pose vai em METROS
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, L = null, insp = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;      // R = retrato rápido da célula · L = dados lentos · insp = última inspeção
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const IX_E = {}, IX_S = {}, IX_RE = {}; BITS_MAQUINA.forEach((b, i) => { IX_E[b.nome] = i; }); BITS_CLP.forEach((b, i) => { IX_S[b.nome] = i; }); REGS_MAQUINA.forEach((b, i) => { IX_RE[b.nome] = i; });
const sinal = (v, casas = 1) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(casas).replace('.', ',');
// CÉLULA [7] não há área cercada onde a pessoa entre: a máquina e o armário não se atravessam (OBSTACULOS, em [5]).
// CÉLULA [8] painel e etiquetas: tudo aqui lê o estado DESTA célula (R = retrato, com st = situação das ligações; insp = última inspeção).
//     Estrutura: (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas.
//     No máximo 8 linhas grandes no painel: dentro do óculos, letra pequena não se lê.
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, sit = R.st || {}, S = (n) => R.S[IX_S[n]] === 1, etapa = R.robo.etapa, falhaRobo = etapa >= 101;
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : R.op.emergencia ? ['EMERGÊNCIA', '#c8281e'] : R.op.portaAberta ? ['PORTA ABERTA', '#c98a00'] : falhaRobo ? ['ROBÔ EM FALHA', '#c8281e'] : S('ESTEIRA_LIGA') || S('LAMP_VERDE') ? ['EM PRODUÇÃO', '#1c8a3a'] : ['PARADA', '#55606b'];
  const quem = sit.modo === 'demo' ? 'CLP VIRTUAL' : sit.modo === 'clp' ? 'CLP REAL' : 'MANUAL';
  const clp = sit.modo === 'clp' ? (sit.clp && sit.clp.estado === 'conectado' ? 'CLP por Modbus TCP' : 'CLP: aguardando') : sit.modo === 'demo' ? 'CLP virtual (demonstração)' : 'atuadores forçados na tela';
  const vel = Math.round(R.RE[IX_RE.VELOC_ESTEIRA] || 0), naBandeja = R.RE[IX_RE.PECAS_NA_BANDEJA] || 0, txtRobo = ETAPAS_ROBO[etapa] || 'Repouso';
  const temPos = insp && insp.cx !== null && insp.cx !== undefined, mx = temPos ? (insp.cx - 320) * GEO.mmPorPx : 0, my = temPos ? (insp.cy - 240) * GEO.mmPorPx : 0;
  const txtVis = !insp ? 'aguardando a primeira foto' : !insp.ok ? 'NG (peça reprovada)' : temPos ? `OK · X ${sinal(mx)} · Y ${sinal(my)} mm · ${sinal(insp.ang)}°` : 'OK';
  const corVis = !insp ? '#8d99a4' : insp.ok ? '#7fe08a' : '#ff9d94';
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (R.op.emergencia) { msg = 'Emergência acionada: o circuito de segurança cortou a esteira e o robô.'; corMsg = '#ff9d94'; }
  else if (R.op.portaAberta) { msg = 'Porta aberta: o intertravamento cortou a esteira e o robô.'; corMsg = '#ff9d94'; }
  else if (falhaRobo) { msg = 'Robô: ' + txtRobo; corMsg = '#ff9d94'; }
  else if (sit.modo === 'demo' && sit.virtual) msg = 'CLP virtual: ' + sit.virtual.msg;
  else if (sit.modo === 'clp' && !(sit.clp && sit.clp.estado === 'conectado')) msg = 'Sem CLP: os atuadores da célula estão desligados.';
  const ass = [quem, estado[0], R.produto, vel, naBandeja, txtRobo, txtVis, R.cont.boasNaBandeja, R.cont.refugoCorreto, R.cont.ppm, msg, clp, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena (posição em mm da célula; ficam acima da proteção, para não tapar o que acontece dentro)
  const vis = comEtiquetas && !!modo;
  tgVis.s.visible = tgRobo.s.visible = tgBand.s.visible = tgEst.s.visible = vis;
  if (vis) {
    tgVis.s.position.copy(paraThree([GEO.camera.x - 60, GEO.camera.y, 800])); tgVis.por('Sistema de Visão · ' + (!insp ? 'aguardando' : insp.ok ? 'OK' : 'NG'), !insp ? '#55606b' : insp.ok ? '#1c8a3a' : '#c8281e');
    tgRobo.s.position.copy(paraThree([GEO.robo.x + 120, GEO.robo.y, 940])); tgRobo.por('Robô · ' + txtRobo.replace(/^FALHA: /, 'falha: '), falhaRobo ? '#c8281e' : etapa ? '#0a5fb4' : '#55606b');
    tgBand.s.position.copy(paraThree([GEO.bandeja.x + 60, GEO.bandeja.ySaida + 60, 330])); tgBand.por(`Bandeja · ${naBandeja} de 6`, naBandeja >= 6 ? '#1c8a3a' : '#c98a00');
    tgEst.s.position.copy(paraThree([GEO.esteira.x0 + 60, 0, 330])); tgEst.por(`Esteira · ${vel} mm/s`, vel > 0 ? '#1c8a3a' : '#55606b');
  }
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip(quem, '#0a5fb4'); chip(estado[0], estado[1]);
  const linha = (y, txt, cor = '#fff', fonte2 = '600 44px system-ui, Arial') => { g.font = fonte2; g.fillStyle = cor; let t2 = String(txt); while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === String(txt) ? t2 : t2 + '…', 32, y); };
  linha(146, (PRODUTOS[R.produto] || {}).nome || R.produto);
  linha(206, `Esteira ${vel} mm/s · Bandeja ${naBandeja} de 6`, '#d5dde2');
  linha(266, 'Robô: ' + txtRobo, falhaRobo ? '#ff9d94' : '#9fd0ff');
  linha(326, 'Sistema de Visão: ' + txtVis, corVis, '600 42px system-ui, Arial');
  linha(390, `Boas ${R.cont.boasNaBandeja} · Refugo ${R.cont.refugoCorreto} · ${String(R.cont.ppm).replace('.', ',')} peças/min`, '#d5dde2', '500 42px system-ui, Arial');
  if (msg) { g.font = '600 36px system-ui, Arial'; g.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && g.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } g.fillText(l1, 32, 462); while (g.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; g.fillText(l2, 32, 506); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${clp}`, 32, 566);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false, seguindoFoto = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t); menuDoOlhar(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  // CÉLULA [9] foto do Sistema de Visão: como o painel, mas à DIREITA do olhar. Quase apagada olhando para a frente; acende ao virar a cabeça para ela.
  { gFoto.position.y = cabeca.position.y; const df = difAng(olhar().yaw - LADO_PAINEL, gFoto.rotation.y); if (Math.abs(df) > 1.25) seguindoFoto = true; if (seguindoFoto) { gFoto.rotation.y += df * Math.min(1, 4 * dt); if (Math.abs(df) < 0.04) seguindoFoto = false; }
    foto.visible = comFoto && !!modo; foto.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gFoto.rotation.y))) / 0.25, 0.12, 1); }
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

// ---------------------------------------------------------------- ligação com o simulador (o mesmo Socket.IO da tela do PC)
// CÉLULA [10] de onde vem o estado: o Socket.IO do simulador, pela mesma porta HTTPS desta página, com ?vr=1 (o servidor conta o celular
//     e NÃO registra comando nenhum para esta ligação). Esta página só escuta: não há nenhum envio pelo socket.
const tomada = window.io({ query: { vr: '1' } });
function recebeInspecao(i) { if (!i) return; insp = i; try { cena.monitor(i, i.origem === 'cvx' ? 'CV-X480' : 'interna'); } catch (e) { /* cena desconhecida */ } texFoto.needsUpdate = true; assPainel = ''; }
tomada.on('inicio', (d) => { L = d; recebeInspecao(d.ultimaInspecao); });
tomada.on('r', (r) => { R = r; tUltR = performance.now(); cena.rapido(r); st('#stSim', 'ok', 'Ligado ao simulador'); });
tomada.on('inspecao', recebeInspecao);
tomada.on('flash', () => cena.piscar());
const semLigacao = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
tomada.on('connect_error', semLigacao); tomada.on('disconnect', semLigacao);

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

