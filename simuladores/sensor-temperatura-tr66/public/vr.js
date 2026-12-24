// Realidade virtual: o celular no óculos (VR Box e parecidos) mostra a MESMA planta do simulador do TR66, ao vivo:
// o forno H-101, a bomba P-101, a linha de gás e o termômetro Omnigrad S TR66 (TT-101) na saída.
// (Módulo da skill realidade-virtual-simuladores, que saiu do Yaskawa GP25; aqui com interação, como no Smar 4–20 mA.)
// - a cena é a de processo3d.js (uma fonte de verdade); aqui só mudam a câmera (dois olhos presos à cabeça) e o que se vê por cima (painel, botões do olhar);
// - a cabeça vem do giroscópio do celular (por isso a página precisa de HTTPS); o corpo anda pelo controle Bluetooth ou pelo teclado;
// - sem controle nenhum, tudo se faz pelo olhar: olhar para os pés abre um menu, e ficar olhando um botão por 1 s escolhe;
// - INTERAÇÃO (pedido do Samuel para este simulador: "interaja com o processo, painel, dispositivos e componentes, acionamentos"):
//   na botoeira local BL-101 os alvos são os próprios botões (bomba, queimador, gás −/+ e RESET); perto do volante da válvula de carga,
//   da válvula manual do gás e do cabeçote do TR66 aparecem botões do olhar. Só isso é comandado daqui, por /api/vr/comando, e só
//   enquanto a tela do PC permitir. Tudo o mais desta página apenas observa.
import * as THREE from 'three';
import './processo3d.js';              // a mesma cena da tela do PC: ela se publica em window.Cena3D

const $ = (s) => document.querySelector(s);
const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const CELULAR = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- ajustes (ficam neste navegador)
const cfg = { lentes: 62, fov: 0, altura: 1.62, leve: false, icade: false, painel: false, comando: 'olhar' };   // comando: 'olhar' (menu do olhar, sem controle) ou 'controle' (Bluetooth); escolhe-se antes de entrar   // painel: começa oculto (pedido do Samuel); liga pelo menu do olhar, pelo botão B ou na tela de preparo
try { Object.assign(cfg, JSON.parse(localStorage.getItem('tr66vr') || '{}')); } catch (e) { /* sem armazenamento */ }
const guardar = () => { try { localStorage.setItem('tr66vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
{ const c = new URLSearchParams(location.search).get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
// campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

// ---------------------------------------------------------------- cena (a mesma do simulador) e o "corpo" do observador
let modo = null;                       // null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
// a MESMA cena que a tela do PC usa, com o gancho de realidade virtual (o mouse fica desligado e quem desenha é esta página)
const cena = window.Cena3D; cena.iniciar($('#cenaVR'), { leve: cfg.leve, pixelRatio: Math.min(window.devicePixelRatio || 1, cfg.leve ? 1.25 : 2), quadro, olho: () => headPos });
const { cena: mundo3, renderer, paraThree } = cena.tres;
const rig = new THREE.Group(), cabeca = new THREE.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
const camE = new THREE.PerspectiveCamera(80, 1, 0.02, 400), camD = camE.clone(), camMono = new THREE.PerspectiveCamera(70, 1, 0.02, 400);   // 400 m: o céu é uma cúpula de 300 m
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

// ---------------------------------------------------------------- pontos de observação: [x, z] em metros da cena (o forno H-101 fica em 0,0; o óleo corre no sentido +x; a frente da unidade é +z)
// alt = altura dos olhos quando não é a de pé (agachado junto de uma válvula baixa). Cada componente em que se mexe tem o seu ponto.
const PONTOS = [
  { nome: 'Frente da unidade, visão geral', pos: [1.5, 9.2], olha: [0, 0] },
  { nome: 'Botoeira local BL-101', pos: [-2.6, 5.02], olha: [-2.6, 4.4], inst: 'BL-101' },
  { nome: 'Forno H-101: queimador e visor de chama', pos: [2.4, 3.6], olha: [0, 0] },
  { nome: 'Bomba de carga P-101', pos: [-6.3, 1.7], olha: [-8, 0.2] },
  { nome: 'Volante da válvula de carga HV-100', pos: [-7.3, -2.0], olha: [-8, -2.0], inst: 'HV-100' },
  { nome: 'Válvula manual do gás HV-102 e PI-102', pos: [-10.5, 3.95], olha: [-10.5, 3.2], inst: 'HV-102' },
  { nome: 'Trem de gás: XV-101 e TV-101', pos: [-5.8, 4.5], olha: [-5.8, 3.2] },
  { nome: 'Termômetro TR66 (TT-101) na saída', pos: [6.12, 0.7], olha: [6.12, 0], inst: 'TT-101' },
  { nome: 'Painel do CLP e sinaleiro', pos: [9.2, -0.6], olha: [9.2, -2.5] },
];
let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
function encarar(alvo3) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
  const dx = alvo3.x - rig.position.x, dz = alvo3.z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
function irPonto(i, quieto) {
  pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; rig.position.y = 0; andando = false;
  { const v = paraThree([p.pos[0], p.pos[1], 0]); rig.position.set(v.x, 0, v.z); cabeca.position.y = p.alt || cfg.altura; encarar(paraThree([p.olha[0], p.olha[1], 0])); if (!temGiro) olharPitch = p.baixo || 0; }
  agir.chegou = true;                                                              // o que estiver na mira ao chegar não conta: só vale depois que o olhar sai e volta
  gPainel.rotation.y = olhar().yaw + LADO_PAINEL; if (!quieto) aviso(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
}

// ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0 }; let giroArmado = true, ultCtl = '';
const ACAO_BOTAO = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'raiox', 9: 'ponto' };   // 'agir' = aciona na hora o que está na mira (chave magnética, plaqueta, botão do painel)
const ACAO_TECLA = { Enter: 'ponto', Space: 'ponto', KeyP: 'painel', KeyF: 'agir', KeyX: 'raiox', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
// modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0] };
const ICADE_BOTAO = { y: 'ponto', h: 'painel', u: 'agir', j: 'recentrar', i: 'pontoAnt', k: 'raiox' };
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
let comPainel = !!cfg.painel, comEtiquetas = true, comRaioX = false, andando = false;
function acao(a) {
  if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
  else if (a === 'andar') { andando = !andando; aviso(andando ? 'Andando para onde você olha. Para parar: olhe para os pés e escolha Parar.' : 'Parado'); }
  else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto', true); }
  else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; cena.rotulos(comEtiquetas); aviso(comEtiquetas ? 'Etiquetas, visor ampliado e botões do olhar de volta' : 'Cena limpa: etiquetas, visor ampliado e botões do olhar ocultos'); }
  // Raio-X: o recurso deste processo. O costado do forno abre (serpentina, refratário e chama) e o tubo de saída vira meia-cana (o poço do TR66 mergulhado no óleo).
  else if (a === 'raiox') { comRaioX = !comRaioX; cena.corte(comRaioX); aviso(comRaioX ? 'Raio-X ligado: veja a serpentina e a chama dentro do forno e o poço do TR66 dentro do tubo' : 'Raio-X desligado'); }
  else if (a === 'agir') agirAgora();
  else if (a === 'recentrar') { if (pontoLivre) encarar(paraThree([0, 0, 0])); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; aviso(pontoLivre ? 'Recentrado: o forno H-101 está à sua frente' : 'Recentrado'); }
  else if (a === 'sair') sair();
}
const GALPAO = { x0: -15.5, x1: 16.5, z0: -10.2, z1: 9.8 };                         // até onde dá para andar: o piso de concreto da unidade (36 x 24 m), com folga da borda
function andar(dt) {
  const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);
  const o = olhar(), p = PONTOS[pontoAt]; let fy = c.fy;
  if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
  if (Math.abs(fy) > 0.05) {
    if (p.alt) { cabeca.position.y = cfg.altura; rig.position.y = 0; }                 // saiu andando de um ponto alto ou agachado: volta à altura normal
    const h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
    rig.position.x = lim(rig.position.x - Math.sin(h) * v, GALPAO.x0, GALPAO.x1); rig.position.z = lim(rig.position.z - Math.cos(h) * v, GALPAO.z0, GALPAO.z1); pontoLivre = true;
  }
  if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
  else rig.rotation.y -= c.fx * 1.3 * dt;
}

// ---------------------------------------------------------------- o que aparece por cima da cena: painel ao vivo, etiquetas, máscara de solda e véu de troca de ponto
const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new THREE.CanvasTexture(cv); texPainel.colorSpace = THREE.SRGBColorSpace;
const gPainel = new THREE.Group(), painel = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map: texPainel, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
painel.visible = false; painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar (ver LADO_PAINEL): vira um pouco a cabeça para ler, e a solda, que fica para baixo, continua livre
const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
const plano = (cor, ordem) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -0.035; m.renderOrder = ordem; m.visible = false; cabeca.add(m); return m; };
const veu = plano(0x000000, 1003);
function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
  return { s, por(txt, cor = '#0a5fb4') { if (txt === ant) return; ant = txt; const g = c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(14,18,22,.88)'; caixa(g, 4, 8, 504, 96, 18); g.fill(); g.fillStyle = cor; caixa(g, 4, 8, 14, 96, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '600 40px system-ui, Arial'; g.textBaseline = 'middle'; let f = 40; while (g.measureText(txt).width > 470 && f > 22) { f -= 2; g.font = `600 ${f}px system-ui, Arial`; } g.fillText(txt, 30, 58); t.needsUpdate = true; } }; }
function caixa(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// as etiquetas dos equipamentos são as da própria cena (cena.rotulos): de óculos elas têm tamanho de coisa real e ficam presas ao equipamento

// ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por 1,1 s escolhe.
// O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
  ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
  ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Sobre a cena: visível' : 'Sobre a cena: oculto'), 0, -1], ['raiox', () => (comRaioX ? 'Raio-X: ligado' : 'Raio-X: desligado'), 1, -1]];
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
  const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: (pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome) + (comRaioX ? ' · Raio-X' : ''), comando: cfg.comando, mascara: false, painel: comPainel, menu: menu.on, andando };   // o texto do ponto leva junto o que a tela do PC deve acompanhar no espelho (cabe em 60 letras)
  poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
}

let R = null, tUltR = 0, toast = '', tToast = 0, assPainel = '', tPainel = 0, fps = 0;
function aviso(t, forcaPainel) { toast = t; tToast = performance.now(); if (forcaPainel) assPainel = ''; }
const fmt = (v, d = 1) => (v === null || v === undefined || !isFinite(v) ? '—' : Number(v).toFixed(d).replace('.', ','));
const COR_BMS = ['#55606b', '#b87400', '#b87400', '#1c8a3a', '#c8281e'];        // parado, purga, ignição, chama, trip
function atualizaPainel(t) {
  if (t - tPainel < 180 || !R) return; tPainel = t;
  const semLig = performance.now() - tUltR > 2500, e = R, p = e.proc, tr = e.tr;
  const estado = semLig ? ['SEM LIGAÇÃO', '#c8281e'] : [p.bms === 1 ? `PURGA ${Math.max(0, Math.ceil(15 - p.bmsTempo))} s` : String(p.bmsNome || '').toUpperCase(), COR_BMS[p.bms] || '#55606b'];
  const clp = e.fonte === 'manual' ? 'Comando manual' : e.fonte === 'demo' ? 'CLP virtual' : e.fonte === 'ladder' ? 'S7-1200 virtual (Ladder)' : e.rede.conectado ? 'CLP por Modbus TCP' : 'CLP desligado';
  let msg = '', corMsg = '#ffd76a';
  if (performance.now() - tToast < 2600) { msg = toast; corMsg = '#9fd0ff'; }
  else if (semLig) { msg = 'O simulador parou de responder. Confira o Wi-Fi e o PC.'; corMsg = '#ff9d94'; }
  else if (p.bms === 4) { msg = `TRIP: ${p.tripNome || 'intertravamento'}. Corrija a causa e aperte RESET.`; corMsg = '#ff9d94'; }
  else if (tr.falhaSinal) { msg = `TT-101 em ${fmt(tr.mA, 2)} mA: corrente de falha (sensor aberto ou em curto).`; corMsg = '#ff9d94'; }
  else if (!e.vrInterage) msg = 'Interação desligada na tela do PC: você só observa.';
  else if (e.fonte !== 'manual') msg = 'Quem comanda é o CLP: a botoeira local não vale agora.';
  const lin = [
    ['TT-101 · TR66', `${fmt(tr.mA, 2)} mA`, tr.pv == null ? 'FALHA' : `${fmt(tr.pv)} ${tr.pvUnidade || '°C'}`, !!tr.falhaSinal || tr.pv == null],
    ['Óleo no poço (real)', '', `${fmt(p.tNoSensor)} °C`, false],
    ['Vazão FT-101', '', `${fmt(p.vazao)} m³/h`, !!(p.fsl && p.bombaLigada)],
    ['Gás TV-101 · PI-102', `${fmt(p.valvPos, 0)} %`, `${fmt(p.campo.pGas)} bar`, p.campo.pGas < 0.5],
    ['Forno (TSHH 390 °C)', '', `${fmt(p.tForno)} °C`, !!p.tshh],
  ];
  const mot = `Bomba P-101 ${p.bombaLigada ? 'ligada' : 'parada'} · ${p.chama ? 'chama acesa' : 'sem chama'} · ${fmt((p.potencia || 0) / 1000)} MW`;
  const ass = [estado[0], clp, lin.map((x) => x.join('|')).join('~'), mot, msg, pontoLivre ? '' : pontoAt, comPainel].join('~');
  painel.visible = comPainel && !!modo; if (ass === assPainel || !painel.visible) return; assPainel = ass;
  const g = g2; g.clearRect(0, 0, 1024, 600); g.fillStyle = 'rgba(12,16,20,.9)'; caixa(g, 6, 6, 1012, 588, 26); g.fill(); g.textBaseline = 'middle';
  let x = 30; const chip = (txt, cor) => { g.font = '700 42px system-ui, Arial'; const w = g.measureText(txt).width + 36; g.fillStyle = cor; caixa(g, x, 26, w, 66, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 18, 61); x += w + 14; };
  chip('H-101', '#0a5fb4'); chip(estado[0], estado[1]); chip(clp, '#55606b');
  lin.forEach(([nome, meio, valor, f], k) => { const y = 142 + k * 62; g.font = '600 42px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(nome, 32, y);
    g.font = '500 40px ui-monospace, Consolas, monospace'; g.fillStyle = '#9fd0ff'; g.textAlign = 'right'; g.fillText(meio, 700, y); g.fillStyle = f ? '#ff9d94' : '#fff'; g.font = '700 44px system-ui, Arial'; g.fillText(valor, 992, y); g.textAlign = 'left'; });
  g.font = '500 38px system-ui, Arial'; g.fillStyle = '#d5dde2'; g.fillText(mot, 32, 458);
  if (msg) { g.font = '600 34px system-ui, Arial'; g.fillStyle = corMsg; let t2 = msg; while (g.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); g.fillText(t2 === msg ? t2 : t2 + '…', 32, 514); }
  g.font = '500 26px system-ui, Arial'; g.fillStyle = '#7f8c98'; g.fillText(pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, 32, 568);
  texPainel.needsUpdate = true;
}

// ---------------------------------------------------------------- INTERAÇÃO: a botoeira local e os componentes de campo
// Na botoeira local BL-101 (até 1,9 m) os alvos são os PRÓPRIOS botões da porta: a mira mostra o tempo correndo e o botão afunda.
// Perto de um componente de campo (até 1,6 m) aparecem botões do olhar, na altura dos olhos:
//   volante da válvula de carga HV-100 ... Fechar / Abrir (10 m³/h por vez; o volante gira e a haste sobe)
//   válvula manual do gás HV-102 ........ Fechar / Abrir (a alavanca vira; fechada, o PSL derruba o forno por gás baixo)
//   cabeçote do TR66 .................... Soltar / Religar um fio do Pt100 (a tampa sai, o transmissor vai para a corrente de falha)
//                                         e, em cima, o visor do indicador de campo ampliado.
// Ficar olhando 0,9 s aciona. Pelo controle, o botão C aciona na hora o que está na mira.
// A botoeira só vale com a fonte de comando em Manual (o servidor recusa e diz o motivo); os componentes de campo valem sempre.
const T_AGIR = 0.9, ALCANCE = 1.6, BT_L = 0.26, BT_A = 0.1092;
const agir = { tag: '', foco: '', t: 0, armado: true, txt: '', alvos: [], chegou: false, lupa: false };
const lupa = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, fog: false, depthTest: false, depthWrite: false })); lupa.scale.set(0.26, 0.13, 1); lupa.renderOrder = 1001; lupa.visible = false; mundo3.add(lupa);
const btInst = ['A', 'B'].map((id) => { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.scale.set(BT_L, BT_A, 1); m.renderOrder = 1001; m.visible = false; mundo3.add(m);
  return { id, c, t, m, ass: '', usar: false, txt: () => '' }; });
const miraProg = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.02, 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
miraProg.position.z = -0.9; miraProg.renderOrder = 1004; miraProg.visible = false; cabeca.add(miraProg);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vDir = new THREE.Vector3(), vLado = new THREE.Vector3(), vCima = new THREE.Vector3(0, 1, 0);
function mandaComando(d, bom) {
  fetch('api/vr/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json())
    .then((r) => { if (r.ok) { if (bom) aviso(bom, true); } else dicaNaFrente(r.erro || 'O simulador recusou o comando.', 5); }).catch(() => dicaNaFrente('Sem ligação com o simulador.', 5));
}
// botões da botoeira: [o que a mira diz, o comando, o aviso de que foi aceito]
const BOTOEIRA = {
  BOMBA_LIGA: ['Ligar a bomba P-101', { tipo: 'botao', nome: 'BOMBA_LIGA' }, 'Bomba P-101: LIGA apertado'], BOMBA_DESLIGA: ['Desligar a bomba P-101', { tipo: 'botao', nome: 'BOMBA_DESLIGA' }, 'Bomba P-101: DESLIGA apertado'],
  QUEIM_LIGA: ['Ligar o queimador', { tipo: 'botao', nome: 'QUEIM_LIGA' }, 'Queimador pedido: purga de 15 s e ignição'], QUEIM_DESLIGA: ['Desligar o queimador', { tipo: 'botao', nome: 'QUEIM_DESLIGA' }, 'Queimador: DESLIGA apertado'],
  VALV_MENOS: ['Gás −10 %', { tipo: 'valvula', passo: -10 }, 'Válvula de gás TV-101: −10 %'], VALV_MAIS: ['Gás +10 %', { tipo: 'valvula', passo: 10 }, 'Válvula de gás TV-101: +10 %'],
  RESET: ['RESET (rearme do trip)', { tipo: 'botao', nome: 'RESET' }, 'RESET apertado'],
};
/** os componentes de campo deste quadro: [{ id, pos (centro, no mundo), y (altura dos botões), lupa, bts: [[dx, texto, comando, aviso]] }] */
function componentes(e, an) {
  const v = Math.round(e.proc.campo.vazaoDem / 10) * 10, gasAberto = e.proc.campo.pGas >= 0.5, solto = !!(e.falhas && e.falhas.ruptura);
  const l = [
    { id: 'volante', pos: an.volante, y: 1.58, bts: [[-0.145, `Fechar: ${Math.max(0, v - 10)} m³/h`, { tipo: 'volante', passo: -10 }, 'Volante girado: fechando a válvula de carga'], [0.145, `Abrir: ${Math.min(120, v + 10)} m³/h`, { tipo: 'volante', passo: 10 }, 'Volante girado: abrindo a válvula de carga']] },
    { id: 'gas', pos: an.gas, y: 1.5, bts: [[0, gasAberto ? 'Fechar o gás (HV-102)' : 'Abrir o gás (HV-102)', { tipo: 'gas', aberta: !gasAberto }, gasAberto ? 'Válvula manual do gás fechada' : 'Válvula manual do gás aberta']] },
  ];
  if (an.tr66) l.push({ id: 'tr66', pos: an.tr66, y: an.tr66.y - 0.03, lado: 0.3, lupa: an.lcd, bts: [[0, solto ? 'Religar o fio do sensor' : 'Soltar um fio do sensor', { tipo: 'fio', solto: !solto }, solto ? 'Fio do Pt100 religado no borne' : 'Fio do Pt100 solto: o transmissor vai para a corrente de falha']] });
  return l;
}
/** monta os alvos do olhar deste quadro: [{ id, pos, meiaL, meiaA, tempo, txt, fazer() }] */
function alvosDoOlhar() {
  const l = [], e = R; agir.tag = ''; agir.lupa = false; for (const b of btInst) b.usar = false; if (!e || !e.vrInterage || !modo) return l;
  const an = cena.ancoras();
  // 1) a botoeira local: os próprios botões da porta
  if (an.botoeira.distanceTo(headPos) < 1.9) {
    agir.tag = 'botoeira';
    for (const [nome, [rot, cmd, bom]] of Object.entries(BOTOEIRA)) l.push({ id: nome, pos: an.botoes[nome], meiaL: 0.043, meiaA: 0.043, tempo: T_AGIR, txt: 'Botoeira: ' + rot, fazer() { cena.apertar(nome); mandaComando(cmd, bom); } });
    return l;
  }
  if (!comEtiquetas) return l;                                    // "Sobre a cena: oculto": nada flutuando; a botoeira, que é de verdade, continua valendo
  // 2) o componente de campo mais perto da cabeça
  let perto = null, dMin = ALCANCE; for (const c of componentes(e, an)) { const d = Math.hypot(c.pos.x - headPos.x, c.pos.z - headPos.z); if (d < dMin) { dMin = d; perto = c; } }
  if (!perto) return l;
  agir.tag = perto.id; vA.set(perto.pos.x, perto.y, perto.pos.z);
  vDir.copy(vA).sub(headPos).setY(0).normalize(); vLado.crossVectors(vDir, vCima).normalize(); if (perto.lado) vA.addScaledVector(vLado, perto.lado);   // lado: o conjunto fica à direita do componente, para não tapá-lo                        // "direita" de quem olha para o componente
  if (perto.lupa) { agir.lupa = true; lupa.position.copy(vA).addScaledVector(vCima, 0.14); if (lupa.material.map !== perto.lupa) { lupa.material.map = perto.lupa; lupa.material.needsUpdate = true; } }
  perto.bts.forEach(([dx, txt, cmd, bom], i) => { const b = btInst[i]; b.usar = true; b.txt = () => txt; b.m.position.copy(vA).addScaledVector(vLado, dx);
    l.push({ id: perto.id + i, bt: b, pos: b.m.position, meiaL: BT_L / 2, meiaA: BT_A / 2, tempo: T_AGIR, txt, fazer() { mandaComando(cmd, bom); } }); });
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
  let l = []; if (menu.on) { agir.tag = ''; agir.lupa = false; for (const b of btInst) b.usar = false; } else l = alvosDoOlhar();
  agir.alvos = l; const a = alvoNaMira(l), id = a ? a.id : '';
  if (agir.chegou) { agir.chegou = false; agir.foco = id; agir.t = 0; agir.armado = !id; }
  else if (id !== agir.foco) { agir.foco = id; agir.t = 0; agir.armado = true; } else if (a && agir.armado) { agir.t += dt; if (agir.t >= a.tempo) { agir.armado = false; agir.t = 0; a.fazer(); } }
  agir.txt = a ? a.txt : ''; const prog = a && agir.armado ? agir.t / a.tempo : 0;
  lupa.visible = agir.lupa && !!modo; for (const b of btInst) { b.m.visible = b.usar && !!modo; if (b.m.visible) desenhaBotao(b, !!a && a.bt === b, a && a.bt === b ? prog : 0); }
  if (agir.tag) mira.visible = true;                              // perto de algo em que se mexe, a mira aparece: é com ela que se aponta o botão
  miraProg.visible = !!a && !a.bt && prog > 0.02; if (miraProg.visible) miraProg.geometry.setDrawRange(0, Math.max(1, Math.round(40 * prog)) * 6);
}
/** pelo controle (botão C) ou pelo teclado (F): aciona na hora o que está na mira */
function agirAgora() { const a = alvoNaMira(agir.alvos); if (a) { agir.armado = false; agir.t = 0; a.fazer(); } else dicaNaFrente(R && !R.vrInterage ? 'Interação desligada na tela do PC' : 'Mire num botão da botoeira ou num botão do olhar', 4); }

// ---------------------------------------------------------------- um quadro (chamado pela cena, no lugar do desenho normal)
let seguindoPainel = false;
function quadro(dt, t) {
  renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
  if (!cena.pronto()) { renderer.clear(); return; }
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
  andar(dt);
  // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
  gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
  atualizaPainel(t * 1000); menuDoOlhar(dt); interagir(dt); tgDica.s.visible = !!modo && performance.now() < tDicaFim; mandaPose(performance.now());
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
// a mesma corrente de eventos da tela do PC (estado 5 vezes por segundo), com ?vr=1 para o servidor contar o celular
const ev = new EventSource('api/eventos?vr=1');
ev.onmessage = (m) => { R = JSON.parse(m.data); tUltR = performance.now(); cena.atualizar(R); st('#stSim', 'ok', 'Ligado ao simulador'); st('#stAgir', R.vrInterage ? 'ok' : 'esp', R.vrInterage ? 'Interação ligada: botoeira local, volante, válvula do gás e cabeçote do TR66' : 'Interação desligada na tela do PC: você só observa'); };
ev.onerror = () => st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC');

// ---------------------------------------------------------------- tela de preparo, entrar e sair
function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
if (!window.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar e use as setas (ou W A S D) para andar');
{ const t0 = setInterval(() => { if (!cena.pronto()) return; clearInterval(t0); st('#stCena', 'ok', 'Planta 3D carregada'); $('#btEntrar').disabled = $('#btMono').disabled = false; irPonto(0, true); }, 200); }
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
