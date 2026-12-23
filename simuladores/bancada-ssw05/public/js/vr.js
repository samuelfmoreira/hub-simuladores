// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra a MESMA bancada da tela do PC, ao vivo.
// (Módulo da skill realidade-virtual-simuladores, que saiu do Yaskawa GP25; a interação pelo olhar saiu do Smar 4–20 mA.)
// - a cena é a de js/view3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima
//   (painel, etiquetas e o destaque do que o olhar vai acionar);
// - a simulação desta bancada roda na página do PC. É ela que manda para cá, pelo servidor, o pacote da cena (texturas das placas
//   e posição dos módulos: api/vr/fixos) e o retrato da simulação, 20 vezes por segundo (evento "e" de api/vr/eventos);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - esta página manda duas coisas ao simulador: a pose da cabeça (para o espelho na tela do PC) e os pedidos da LISTA FECHADA do
//   servidor (api/vr/comando): botoeiras, seletoras, emergências, chave geral, rearme do disjuntor/DR e RESET da SSW-05.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
// chave do armazenamento deste simulador (um simulador não lê os ajustes do outro)
try { Object.assign(cfg, JSON.parse(localStorage.getItem('ssw05vr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('ssw05vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// o único canal de comandos desta página: a lista fechada do servidor
const mandar = (d) => fetch('/api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json()).catch(() => ({ ok: false, erro: 'sem ligação com o simulador' }));
// A cena só pode ser montada depois que a tela do PC mandou o pacote dela (texturas e posições). Enquanto isso, a tela de preparo avisa.
const KIT = window.KIT;
async function buscaFixos() {
  for (let n = 0; ; n++) {
    try { const r = await fetch('/api/vr/fixos', { cache: 'no-store' }); if (r.ok) return await r.json(); if (r.status === 503) st('#stSim', 'esp', 'Abra a tela do simulador no PC (a bancada que aparece aqui é a de lá)'); }
    catch (e) { st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC'); }
    await new Promise((ok) => setTimeout(ok, n < 5 ? 600 : 1500));
  }
}
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
while (!window.View3D) await new Promise((ok) => setTimeout(ok, 60));
const fixos = await buscaFixos();
let quadroFn = () => {};                                   // preenchido mais abaixo; a cena chama a cada quadro, no lugar do desenho normal
window.View3D.init($('#cenaVR'), KIT, {}, { fixos, vr: { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1 : 2), quadro: (dt, t) => quadroFn(dt, t) } })
  .catch((e) => st('#stCena', 'erro', 'A bancada 3D não carregou: ' + e.message));
const cena = window.View3D.cenaVR(), PISO = 0;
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

// ---------------------------------------------------------------- pontos de observação: [x, z] em metros da sala
// (o quadro tem 1,70 m de largura e fica de frente para +z, com a placa em z = 0; a mesa vai de x = -1,00 a 1,00 e até z = 0,34;
//  os módulos ficam entre 0,77 m e 1,81 m do piso). Escolhidos pela planta e conferidos por foto. alt = altura dos olhos acima do
//  piso quando não é a de pé: diante da fileira de baixo a pessoa se abaixa, como quem senta no banco da bancada.
const PONTOS = [
  { nome: 'Entrada da sala, vista geral', pos: [0.0, 2.3], olha: [0.0, 0.0], baixo: -0.08 },
  { nome: 'Comando da bancada: chave geral, disjuntor e emergência', pos: [-0.47, 0.72], olha: [-0.47, 0.0], alt: 1.66, baixo: 0.08 },
  { nome: 'Soft-starter SSW-05 e motor', pos: [-0.52, 0.72], olha: [-0.52, 0.0], alt: 1.46, baixo: -0.02 },
  { nome: 'Contatores auxiliares, emergência e sinaleiros', pos: [0.42, 0.74], olha: [0.42, 0.0], alt: 1.44, baixo: -0.02 },
  { nome: 'Botoeiras, seletoras e contator KM1', pos: [-0.18, 0.74], olha: [-0.18, 0.0], alt: 1.12, baixo: -0.16 },
  { nome: 'Motor e disco, de perto', pos: [-0.3, 0.6], olha: [-0.3, 0.0], alt: 1.4, baixo: -0.02 },
  { nome: 'De lado, vendo o quadro de perfil', pos: [1.65, 1.05], olha: [0.1, 0.0], alt: 1.5, baixo: -0.06 },
  { nome: 'Do fundo da sala', pos: [-1.9, 3.5], olha: [0.0, 0.0], baixo: -0.06 },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, v.y, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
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
  // Motor por dentro: o recurso deste simulador que o óculos mostra de perto. A carcaça fica transparente e o estator aparece em corte,
  // com o rotor de gaiola girando, o enrolamento e os rolamentos. É só desenho: não muda nada na bancada.
  else if (a === 'motor') { comMotor = !comMotor; cena.motorAberto(comMotor); aviso(comMotor ? 'Motor por dentro: rotor de gaiola, enrolamento e rolamentos' : 'Motor fechado'); }
  else if (a === 'agir') agirJa();                                                 // pelo controle (ou tecla F): aciona na hora o que está na mira
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, -0.1, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: a bancada está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
// até onde dá para andar: a sala vai de x = -3,3 a 3,3 e de z = -0,62 (parede do fundo) a 4,6; a mesa da bancada ocupa o meio do fundo.
// Na frente da mesa o corpo para a 22 cm do tampo; pelos lados dá para ir até a parede do fundo e ver o quadro por trás.
const SALA = { x0: -3.0, x1: 3.0, z0: -0.4, z1: 4.3 };
function limiteSala(x, z) { x = lim(x, SALA.x0, SALA.x1); z = lim(z, SALA.z0, SALA.z1); if (Math.abs(x) < 1.22 && z < 0.56) { if (0.56 - z < 1.22 - Math.abs(x)) z = 0.56; else x = Math.sign(x || 1) * 1.22; } return [x, z]; }
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt) { cabeca.position.y = cfg.altura; rig.position.y = PISO; }      // saiu andando da carona ou do alto: volta para o chão
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    const xz = limiteSala(rig.position.x - Math.sin(h) * v, rig.position.z - Math.cos(h) * v); rig.position.x = xz[0]; rig.position.z = xz[1]; pontoLivre = true;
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
const tgSSW = etiqueta(0.36), tgMotor = etiqueta(0.36), tgBancada = etiqueta(0.52);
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
  poseIndo = !fim; fetch('/api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const num = (v, d = 1) => Number(v || 0).toFixed(d).replace('.', ',');
// painel e etiquetas: tudo aqui lê o retrato R que a tela do PC publica (20 vezes por segundo).
// (a) monta os textos, (b) a assinatura "ass" evita redesenhar sem mudança, (c) posiciona as etiquetas, (d) desenha o canvas.
const ESTADO_SSW = { off: ['SEM ALIMENTAÇÃO', '#55606b'], ready: ['READY', '#0a5fb4'], accel: ['RAMPA DE ACELERAÇÃO', '#c98a00'], run: ['RUN · TENSÃO PLENA', '#1c8a3a'], decel: ['RAMPA DE DESACELERAÇÃO', '#c98a00'], fault: ['FALHA', '#c8281e'] };
function estadoSSW() {
  const s = R.ssw, e = ESTADO_SSW[s.state] || [String(s.state || '').toUpperCase(), '#55606b'];
  return s.fault ? ['FALHA: ' + String(s.fault).toUpperCase(), '#c8281e'] : (s.state === 'accel' || s.state === 'decel') ? [`${e[0]} · ${s.ramp} %`, e[1]] : e;
}
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, b = R.bench, m = R.motor;
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : estadoSSW();
  const banc = b.emergencia ? ['emergência acionada', '#ff9d94'] : !b.chaveGeral ? ['chave geral desligada', '#ffd76a'] : !b.disjuntor ? ['disjuntor desarmado', '#ff9d94'] : !b.dr ? ['DR desarmado', '#ff9d94'] : ['energizada', '#7dffa0'];
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (remontada) { msg = 'A bancada foi remontada no PC: saia e entre de novo.'; corMsg = '#ff9d94'; }
  else if (semLig) { msg = 'Sem notícias do PC: deixe a tela do simulador visível.'; corMsg = '#ff9d94'; }
  else if (R.ssw.fault) { msg = 'SSW-05 em falha: veja os LEDs e aperte RESET.'; corMsg = '#ff9d94'; }
  else if (!R.wires.length) msg = 'Sem cabos: a montagem se faz na tela do PC.';
  else if (R.vrInterage === false) msg = 'Você só observa: a interação está desligada na tela do PC.';
  const ass = [estado[0], m.n, m.I, m.V, banc[0], msg, R.ex, pontoLivre ? '' : pontoAt, comPainel].join('~');
  // etiquetas presas à cena
  const vis = comEtiquetas && !!modo;
  for (const e of [tgSSW, tgMotor, tgBancada]) e.s.visible = vis;
  if (vis) {
    const pS = cena.modulo('SSW'), pM = cena.modulo('MOTOR'), pB = cena.modulo('BANCADA');
    if (pS) { tgSSW.s.position.set(pS.x, pS.y - 0.232, pS.z + 0.06); tgSSW.por('SSW-05 · ' + estado[0].toLowerCase(), estado[1]); }
    if (pM) { tgMotor.s.position.set(pM.x, pM.y - 0.232, pM.z + 0.06); tgMotor.por(m.n > 0 ? `Motor · ${m.n} rpm · ${num(m.I, 2)} A` : 'Motor parado', m.n > 0 ? '#1c8a3a' : '#55606b'); }
    if (pB) { tgBancada.s.position.set(pB.x, pB.y + 0.16, pB.z + 0.08); tgBancada.por('Bancada ' + banc[0], b.on ? '#1c8a3a' : '#c98a00'); }
  }
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 40px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(txt, x + 18, 60); x += w + 14; };
  chip('SSW-05', '#12356b'); chip(estado[0], estado[1]);
  const linha = (y, rot, val, cor = '#fff') => { g.font = '600 44px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.textAlign = 'left'; g.fillText(rot, 32, y); g.font = '700 44px system-ui, Arial'; g.fillStyle = cor; g.textAlign = 'right'; g.fillText(val, 992, y); };
  linha(148, 'Rotação do motor', `${m.n} rpm`, m.n > 0 ? '#7dffa0' : '#fff');
  linha(212, 'Corrente de linha', `${num(m.I, 2)} A`);
  linha(276, 'Tensão no motor', `${m.V} %`, '#9fd0ff');
  linha(340, 'Bancada', banc[0], banc[1]);
  linha(404, 'Rede', String(R.rede || '').replace('/', ' / ') + ' V');
  linha(468, 'Cabos ligados', String(R.wires.length));
  if (msg) { g.font = '600 34px system-ui, Arial'; g.fillStyle = corMsg; g.textAlign = 'left'; let t2 = msg; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2, 32, 526); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.textAlign = 'left'; let rod = (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (R.ex ? ' · ' + R.ex : ''); while (g.measureText(rod).width > 960 && rod.length > 8) rod = rod.slice(0, -2); g.fillText(rod, 32, 572);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- interação pelo olhar (só com a caixa "O que o óculos pode fazer" marcada na tela do PC)
// A pessoa olha para a PEÇA DE VERDADE no quadro: botoeira, seletora, emergência, chave geral, disjuntor e o RESET da SSW-05.
// Um aro verde marca a peça na mira e uma etiqueta diz o que vai acontecer; ficar olhando 0,9 s aciona (soltar uma emergência leva 0,5 s).
// Botoeira e RESET ficam apertados enquanto o olhar fica neles (o celular renova o pedido; quem solta é o servidor).
// O que estava na mira ao chegar não conta: só vale depois que o olhar sai e volta. Cabos, trimpots e dip-switches não entram.
const TEMPO_AGIR = 0.9, TEMPO_DESFAZER = 0.5, RENOVA = 0.25, ALCANCE = 1.25;
const agir = { foco: null, t: 0, armado: false, chegou: true, valia: false, preso: null, tRen: 0, alvo: null };
let destaque = null, anel = null, anelPasso = -1, ALVOS = null;
const tgAlvo = etiqueta(0.42); tgAlvo.s.material.depthTest = false; tgAlvo.s.renderOrder = 1003;   // a etiqueta do alvo fica por cima das outras
const vO = new THREE.Vector3(), vD = new THREE.Vector3(), vT = new THREE.Vector3(), qW = new THREE.Quaternion();
function montaInteracao() {
  ALVOS = cena.alvos().map((id) => {
    const [grupo, nome] = id.split(':'), a = grupo === 'act' ? KIT.actuators[nome] : null;
    return { id, grupo, nome, tipo: a ? a.type : grupo === 'ssw' ? 'reset' : nome };
  });
  destaque = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false, toneMapped: false, fog: false })); destaque.renderOrder = 1002; destaque.visible = false; mundo3.add(destaque);
}
/** o que este alvo faria agora: texto da etiqueta, pedido da lista fechada e o tempo de olhar. null = agora não aciona nada */
function oQueFaz(a) {
  const b = R.bench;
  if (a.tipo === 'pb') return { txt: `${a.nome} · segure o olhar`, d: { cmd: 'act', id: a.nome }, segura: true, tempo: TEMPO_AGIR };
  if (a.tipo === 'reset') return { txt: 'RESET · segure o olhar', d: { cmd: 'reset' }, segura: true, tempo: TEMPO_AGIR };
  if (a.tipo === 'selector') { const on = !!R.act[a.nome]; return { txt: `Seletora ${a.nome} · ${on ? '1 → 0' : '0 → 1'}`, d: { cmd: 'act', id: a.nome, v: !on }, tempo: TEMPO_AGIR }; }
  if (a.tipo === 'estop') { const on = !!R.act[a.nome]; return { txt: `Emergência ${a.nome} · ${on ? 'soltar' : 'acionar'}`, d: { cmd: 'act', id: a.nome, v: !on }, tempo: on ? TEMPO_DESFAZER : TEMPO_AGIR }; }
  if (a.tipo === 'emergencia') return { txt: `Emergência · ${b.emergencia ? 'soltar' : 'acionar'}`, d: { cmd: 'bancada', oq: 'emergencia', v: !b.emergencia }, tempo: b.emergencia ? TEMPO_DESFAZER : TEMPO_AGIR };
  if (a.tipo === 'chave') return { txt: `Chave geral · ${b.chaveGeral ? 'desligar' : 'ligar'}`, d: { cmd: 'bancada', oq: 'chave', v: !b.chaveGeral }, tempo: TEMPO_AGIR };
  if (a.tipo === 'rearme') return (!b.disjuntor || !b.dr) ? { txt: 'Disjuntor e DR · rearmar', d: { cmd: 'bancada', oq: 'rearme' }, tempo: TEMPO_AGIR } : null;
  return null;
}
/** a peça mais perto do centro do olhar, dentro do alcance */
function alvoNaMira() {
  cabeca.getWorldPosition(vO); cabeca.getWorldQuaternion(qW); vD.set(0, 0, -1).applyQuaternion(qW);
  let melhor = null, menor = 9;
  for (const a of ALVOS) {
    const g = cena.alvo(a.id); if (!g) continue; vT.copy(g.p).sub(vO); const dist = vT.length(); if (dist > ALCANCE || dist < 0.2) continue;
    const ang = vT.angleTo(vD), cabe = Math.atan(g.raio / dist) + 0.012; if (ang > cabe || ang / cabe >= menor) continue;
    const f = oQueFaz(a); if (!f) continue; menor = ang / cabe; melhor = Object.assign({ id: a.id, p: g.p, raio: g.raio }, f);
  }
  return melhor;
}
function soltarPreso() { if (agir.preso) { mandar(Object.assign({}, agir.preso, { v: false })); agir.preso = null; } }
function disparar(al) {
  if (al.segura) { agir.preso = al.d; agir.tRen = 0; mandar(Object.assign({}, al.d, { v: true })).then((r) => { if (r && r.ok === false) { agir.preso = null; aviso(r.erro || 'Comando recusado'); } }); }
  else mandar(al.d).then((r) => { if (r && r.ok === false) aviso(r.erro || 'Comando recusado'); });
}
const pode = () => !!modo && !!R && !remontada && R.vrInterage !== false && !menu.on && !!ALVOS;
function agirJa() {                    // botão C do controle (ou tecla F): aciona na hora; o que é de segurar dá um toque de meio segundo
  const al = pode() ? alvoNaMira() : null; if (!al) { aviso('Nada na mira para acionar'); return; }
  if (al.segura) { mandar(Object.assign({}, al.d, { v: true })); setTimeout(() => mandar(Object.assign({}, al.d, { v: false })), 500); } else disparar(al);
}
function interacao(dt) {
  if (!ALVOS) { if (R && cena.pronto()) montaInteracao(); else return; }
  const perto = !!modo && rig.position.z > 0.3 && rig.position.z < 1.25 && Math.abs(rig.position.x) < 1.3, vale = pode() && perto;
  // um alvo que APARECE já na mira (a pessoa chegou andando, ou o professor religou a interação) vale como o da chegada: só conta depois que o olhar sai e volta
  if (vale && !agir.valia) agir.chegou = true; agir.valia = vale;
  let al = vale ? alvoNaMira() : null;
  if (agir.chegou) { if (!al) agir.chegou = false; al = null; }                    // o que já estava na mira ao chegar não conta
  const id = al ? al.id : null;
  if (id !== agir.foco) { soltarPreso(); agir.foco = id; agir.t = 0; agir.armado = true; }
  else if (al && agir.armado) { agir.t += dt; if (agir.t >= al.tempo) { agir.armado = false; agir.t = 0; disparar(al); } }
  else if (al && agir.preso) { agir.tRen += dt; if (agir.tRen >= RENOVA) { agir.tRen = 0; mandar(Object.assign({}, agir.preso, { v: true })); } }   // botoeira e RESET: apertados enquanto o olhar fica
  agir.alvo = al;
  // o que a pessoa vê: a mira, um aro verde em volta da peça, a etiqueta com o que vai acontecer e um anel que fecha com o tempo
  if (perto && vale) mira.visible = true;
  destaque.visible = !!al; tgAlvo.s.visible = !!al;
  if (al) { destaque.position.copy(al.p); destaque.position.z += 0.012; destaque.scale.setScalar(al.raio * 1.18); destaque.material.opacity = agir.preso ? 1 : 0.8; destaque.material.color.set(agir.preso ? 0xffd76a : 0x7dffa0);
    tgAlvo.s.position.set(al.p.x, al.p.y + al.raio + 0.055, al.p.z + 0.03); tgAlvo.por(al.txt, agir.preso ? '#c98a00' : '#1c8a3a'); }
  const passo = al && agir.armado ? Math.max(1, Math.round((agir.t / al.tempo) * 16)) : 0;
  if (passo !== anelPasso) { anelPasso = passo; if (anel) { cabeca.remove(anel); anel.geometry.dispose(); anel = null; }
    if (passo) { anel = new THREE.Mesh(new THREE.RingGeometry(0.015, 0.021, 32, 1, Math.PI / 2, -2 * Math.PI * passo / 16), new THREE.MeshBasicMaterial({ color: 0x7dffa0, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); anel.position.z = -0.9; anel.renderOrder = 1005; cabeca.add(anel); } }
}
// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false, nSombra = 0;
quadroFn = quadro;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  const p = PONTOS[pontoAt];
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  aplicaRetrato(dt); atualizaPainel(t); menuDoOlhar(dt); interacao(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
  if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && performance.now() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
  // olhando para a frente o painel fica quase apagado (não atrapalha a cena); ao virar a cabeça para ele, acende
  painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
  veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
  // desenho: no óculos, uma metade da tela para cada olho (a sombra é calculada uma vez só)
  const w = tam.x, h = tam.y;
  if (modo === 'vr') {
    // a sombra é calculada uma vez para os dois olhos e só de 8 em 8 quadros (quase tudo no quadro está parado): alivia o celular
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (nSombra++ % 8 === 0); renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else { renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
}

// ---------------------------------------------------------------- ligação com o simulador
// O celular recebe o retrato da simulação pela corrente de eventos (porta HTTPS). ?vr=1 é para o simulador contar o celular na
// janela do QR Code. Por este canal o celular só RECEBE: os pedidos vão por api/vr/comando.
let remontada = false, snapF = null, motorF = null;
const mapa = (l) => { const o = {}; for (const k of l || []) o[k] = true; return o; };
function aplicaRetrato(dt) {            // a cena lê o retrato como a tela do PC lê o núcleo da simulação
  if (!R || !cena.pronto()) return;
  motorF = { wires: R.wires, ssw: { trim: R.trim, dip: R.dip, resetBtn: R.resetBtn }, act: R.act, damage: { coils: mapa(R.dmg.coils), lamps: mapa(R.dmg.lamps) }, bench: R.bench };
  snapF = { ssw: { leds: R.leds }, lamps: R.lamps, motor: { n: performance.now() - tUltR > 2500 ? 0 : R.motor.n, dir: R.motor.dir } };
  window.View3D.update(snapF, motorF, dt);
}
(function ligar() {
  const es = new EventSource('/api/vr/eventos?vr=1');
  es.addEventListener('e', (m) => {
    let r; try { r = JSON.parse(m.data); } catch (_) { return; }
    if (!r || !Array.isArray(r.wires) || !r.bench || !r.motor) return;
    R = r; tUltR = performance.now(); st('#stSim', 'ok', 'Ligado ao simulador');
    if (r.rev !== fixos.rev && !remontada) { if (modo) { remontada = true; aviso('A bancada foi remontada no PC: saia e entre de novo.', true); } else location.reload(); }   // um módulo mudou de lugar: a cena daqui ficou velha
    st('#stAgir', r.vrInterage !== false ? 'ok' : 'esp', r.vrInterage !== false ? 'Pelo olhar você aciona botoeiras, seletoras, emergência, chave geral, disjuntor e o RESET da SSW-05' : 'Você só observa: a interação está desligada na tela do PC');
  });
  es.onopen = () => st('#stSim', R ? 'ok' : 'esp', R ? 'Ligado ao simulador' : 'Ligado: esperando a tela do simulador no PC');
  es.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');
})();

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
