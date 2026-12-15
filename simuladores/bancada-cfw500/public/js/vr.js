/* Bancada CFW500 - realidade virtual: o celular no óculos (VR Box e parecidos) põe o aluno DENTRO do laboratório, diante da bancada
 * que ele montou na tela do PC, e deixa OPERAR a bancada: apertar botão, girar chave, mexer no potenciômetro, usar a HMI do inversor,
 * ler o multímetro e o osciloscópio e abrir o motor no ar.
 *
 * Como funciona:
 *  - a cena é a MESMA de cena.js (uma fonte de verdade); aqui mudam a câmera (dois olhos presos à cabeça) e o que aparece por cima;
 *  - a cabeça vem do giroscópio do celular (por isso a página abre por HTTPS); o corpo anda pelo controle Bluetooth, pelo teclado ou pelo menu do olhar;
 *  - a simulação roda aqui mesmo, no celular, com a montagem que a tela do PC publicou (js/vr-eco.js). O que se aciona aqui vai para o PC, e vice-versa;
 *  - sem controle, tudo se faz pelo olhar: uma mira acompanha a cabeça; parar a mira num comando por um instante aciona.
 *
 * A base (dois olhos, giroscópio, controle, menu do olhar, envio da pose, entrar e sair) veio da skill realidade-virtual-simuladores,
 * testada no Yaskawa GP25. O que é desta bancada: o núcleo rodando no celular, a mira que aciona, os painéis ampliados e o motor aberto.
 */
(function (g) {
  'use strict';
  const T = g.THREE, SIM = g.SIM, $ = (s) => document.querySelector(s), V3 = T.Vector3;
  const D2R = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v)), br = (v, d) => Number(v).toFixed(d).replace('.', ',');
  const CELULAR = matchMedia('(pointer: coarse)').matches, URLP = new URLSearchParams(location.search);
  let agoraQ = performance.now(); const tq = () => agoraQ;      // o relógio da página é o do último quadro (nos testes, o tempo anda por quadros, mais depressa que o relógio de parede)
  const SALA = /^[A-Za-z0-9]{6,16}$/.test(URLP.get('s') || '') ? URLP.get('s') : '';       // código da bancada: vem no QR Code da tela do PC

  // ---------------------------------------------------------------- ajustes (ficam neste navegador)
  const cfg = { lentes: 62, fov: 0, altura: 1.65, leve: false, icade: false, som: true, painel: false, comando: 'olhar', tempo: 1.0, escuro: true, etiquetas: true, cartao: true };   // escolhas de quem usa: fundo escuro do motor aberto, etiquetas sobre a cena e a caixa de explicação das peças do motor   // painel: começa oculto; comando: 'olhar' (sem controle) ou 'controle' (Bluetooth), escolhido antes de entrar
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('bcfwvr') || '{}')); } catch (e) { /* sem armazenamento */ }
  const guardar = () => { try { localStorage.setItem('bcfwvr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
  { const c = URLP.get('comando'); if (c === 'olhar' || c === 'controle') cfg.comando = c; else if (cfg.comando !== 'controle') cfg.comando = 'olhar'; }   // o QR Code da tela do PC já traz a escolha feita lá
  cfg.tempo = lim(Number(cfg.tempo) || 1, 0.6, 2.5);
  // campo de visão de cada olho: a altura da tela vista pela lente (distância focal ~44 mm). 1 px de CSS vale ~1/160 de polegada no celular.
  const fovAuto = () => (CELULAR ? Math.round(lim(2 * Math.atan(Math.min(innerWidth, innerHeight) * 25.4 / 160 / 2 / 44) / D2R, 64, 100)) : 80);

  // ---------------------------------------------------------------- o núcleo (a simulação roda aqui) e a cena (a mesma da tela do PC)
  const banc = new SIM.Bancada({ aoGravar() {} });
  let carregada = false, sigAtual = '', demo = false, modo = null;      // modo: null = tela de preparo · 'vr' = dois olhos · 'mono' = um olho (sem óculos)
  const meuId = (SALA || 'solo') + Math.random().toString(36).slice(2, 8).padEnd(6, 'x');      // o id começa pelo código da bancada: é assim que o servidor sabe de quem é cada óculos
  const cena = SIM.criaCena($('#cenaVR'), banc, {
    toast: (m) => { toast = m; tToast = tq(); assPainel = ''; if (!comEtiquetas && modo) dicaNaFrente(m, 2.4, '#0a5fb4'); }, motor: () => { mb.sujo = true; }, abreHMI: () => abrePainel('hmi'), abreOsc: () => abrePainel('osc'),
  }, { leve: cfg.leve, pixelRatio: Math.min(g.devicePixelRatio || 1, cfg.leve ? 1.25 : 2) });
  cena.sala(true);                                                       // de óculos a pessoa olha em volta: o laboratório inteiro
  const { cena: mundo3, renderer } = cena.tres;
  const rig = new T.Group(), cabeca = new T.Group(); rig.add(cabeca); mundo3.add(rig); cabeca.position.y = cfg.altura;
  const camE = new T.PerspectiveCamera(80, 1, 0.02, 60), camD = camE.clone(), camMono = new T.PerspectiveCamera(70, 1, 0.02, 60);
  camE.position.x = -0.032; camD.position.x = 0.032; cabeca.add(camE, camD, camMono);            // 64 mm entre os olhos
  const tam = new T.Vector2(); let tamAnt = '';
  function ajustaCameras() {
    renderer.getSize(tam); const w = tam.x, h = tam.y, fov = cfg.fov || fovAuto();
    // no óculos o centro de cada lente não cai no centro de cada metade da tela: a imagem de cada olho é deslocada para o centro da lente
    let desl = 0; if (CELULAR) { const quarto = Math.max(w, h) * 25.4 / 160 / 4; desl = lim((quarto - cfg.lentes / 2) / quarto, -0.4, 0.4); }
    for (const [cam, lado] of [[camE, -1], [camD, 1]]) { cam.fov = fov; cam.aspect = (w / 2) / h; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = lado * desl; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    camMono.aspect = w / h; camMono.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- cabeça: giroscópio do celular (ou arrastar, no computador)
  const zee = new V3(0, 0, 1), eul = new T.Euler(), q0 = new T.Quaternion(), q1 = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const qGiro = new T.Quaternion(), frente = new V3(); let temGiro = false, orientFixa = null, recentrarNoGiro = false, olharYaw = 0, olharPitch = 0;
  function aoGirar(e) {
    if (e.alpha === null || e.alpha === undefined) return;
    const or = (orientFixa !== null ? orientFixa : (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (g.orientation || 0))) * D2R;
    eul.set(e.beta * D2R, e.alpha * D2R, -e.gamma * D2R, 'YXZ'); qGiro.setFromEuler(eul); qGiro.multiply(q1); qGiro.multiply(q0.setFromAxisAngle(zee, -or));
    if (!temGiro) { temGiro = true; cabeca.quaternion.copy(qGiro); st('#stGiro', 'ok', 'Giroscópio funcionando'); }
    if (recentrarNoGiro) { recentrarNoGiro = false; cabeca.quaternion.copy(qGiro); irPonto(pontoAt, true); if (modo) dicaEntrada(); }
  }
  g.addEventListener('deviceorientation', aoGirar);
  /** para onde a cabeça aponta, dentro do corpo: guinada (rad, 0 = -Z) e inclinação (rad, + para cima) */
  function olhar() { frente.set(0, 0, -1).applyQuaternion(cabeca.quaternion); return { yaw: Math.atan2(-frente.x, -frente.z), pitch: Math.asin(lim(frente.y, -1, 1)) }; }
  const difAng = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  { let arr = null, ini = null; const el = $('#cenaVR');                         // sem giroscópio: arrastar para olhar; um clique curto aciona o que está na mira
    el.addEventListener('pointerdown', (e) => { arr = [e.clientX, e.clientY]; ini = { x: e.clientX, y: e.clientY, t: tq(), andou: 0 }; if (modo && CELULAR) mostraBarra(); });
    g.addEventListener('pointermove', (e) => { if (!arr) return; if (ini) ini.andou += Math.abs(e.clientX - arr[0]) + Math.abs(e.clientY - arr[1]); if (!temGiro) { olharYaw += (e.clientX - arr[0]) * 0.005; olharPitch = lim(olharPitch + (e.clientY - arr[1]) * 0.005, -1.4, 1.4); } arr = [e.clientX, e.clientY]; });
    g.addEventListener('pointerup', () => { if (modo && !CELULAR && ini && ini.andou < 6 && tq() - ini.t < 450) { cliqueMouse = tq() + 220; } arr = null; ini = null; }); }
  let cliqueMouse = 0;

  // ---------------------------------------------------------------- pontos de observação (metros da cena: x para a direita, z para a frente da bancada)
  // Refeitos a cada montagem carregada, porque dependem de onde estão o inversor, o motor e o multímetro. Conferidos por foto (tools/fotos-vr.js).
  let PONTOS = [{ nome: 'De frente para a bancada', pos: [0, 1.6], olha: [0, 0] }];
  function refazPontos() {
    const A = cena.salaArea(), cf = banc.porTipo('cfw'), mt = banc.porTipo('motor'), mm = banc.porTipo('multi'), zP = A.banc.z1 + 0.02;
    PONTOS = [
      { nome: 'De frente para a bancada', pos: [0, 1.6], olha: [0, 0], baixo: -0.12 },
      { nome: 'Painel de comando, de perto', pos: [0.1, zP], olha: [0.1, 0], baixo: -0.08 },
      { nome: 'Diante do inversor', pos: [cf ? cf.x : -0.38, zP], olha: [cf ? cf.x : -0.38, 0], baixo: -0.1 },
      { nome: 'Motor', pos: [(mt ? mt.x : 0.55) + 0.05, zP + 0.12], olha: [mt ? mt.x : 0.55, mt ? mt.y : 0.3], baixo: -0.62 },
      { nome: 'Multímetro e osciloscópio', pos: [(mm ? mm.x : 0) - 0.22, 1.5], olha: [(mm ? mm.x : 0) - 0.22, mm ? mm.y : 0.5], baixo: -0.52 },
      { nome: 'Ao lado da bancada', pos: [A.banc.x1 + 0.6, 0.95], olha: [0.25, 0.1], baixo: -0.2 },
      { nome: 'Do fundo do laboratório', pos: [-2.3, 2.9], olha: [0.3, 0.2] },
    ];
  }
  let pontoAt = 0, veuOp = 0, pontoLivre = false;                                  // pontoLivre: já saiu andando do ponto de observação
  function encarar(x, z) {               // gira o CORPO para que o olhar (onde quer que a cabeça esteja) aponte para o alvo
    const dx = x - rig.position.x, dz = z - rig.position.z; rig.rotation.y = Math.atan2(-dx, -dz) - olhar().yaw; }
  function irPonto(i, quieto) {
    pontoAt = (i + PONTOS.length) % PONTOS.length; const p = PONTOS[pontoAt]; veuOp = quieto ? 0 : 1; pontoLivre = false; andando = false; soltaPreso();
    rig.position.set(p.pos[0], 0, p.pos[1]); cabeca.position.y = cfg.altura; encarar(p.olha[0], p.olha[1]); if (!temGiro) olharPitch = p.baixo || 0;
    gPainel.rotation.y = olhar().yaw + LADO_PAINEL; fechaPainel(); aj.t = 0;
    if (cena.motor.estado().on) abreMotor(cena.motor.estado().alvo, true);         // o motor aberto acompanha: volta a ficar diante de quem olha
    if (!quieto) fala(`Ponto ${pontoAt + 1} de ${PONTOS.length}: ${p.nome}`);
  }

  // ---------------------------------------------------------------- controle: gamepad Bluetooth, teclado (ou controle que manda letras) e olhar
  const teclas = new Set(), botAnt = {}, ic = { f: 0, t: 0, e: 0, d: 0, correr: 0, gat: 0 }; let giroArmado = true, ultCtl = '';
  // botão 0 (em geral o "A") é o gatilho: aciona o que está na mira enquanto fica apertado. Os outros são atalhos.
  const ACAO_BOTAO = { 1: 'ponto', 2: 'motor', 3: 'recentrar', 4: 'pontoAnt', 6: 'pontoAnt', 8: 'etiquetas', 9: 'painel' };
  const ACAO_TECLA = { KeyN: 'ponto', KeyP: 'painel', KeyM: 'motor', KeyR: 'recentrar', KeyE: 'etiquetas', Backspace: 'pontoAnt', Escape: 'sair' };
  // modo iCade (controles baratos no iPhone): cada tecla tem uma letra para "apertou" e outra para "soltou"
  const ICADE = { w: ['f', 1], e: ['f', 0], x: ['t', 1], z: ['t', 0], a: ['e', 1], q: ['e', 0], d: ['d', 1], c: ['d', 0], o: ['correr', 1], g: ['correr', 0], l: ['correr', 1], v: ['correr', 0], y: ['gat', 1], t: ['gat', 0] };
  const ICADE_BOTAO = { h: 'ponto', u: 'motor', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };
  g.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    diagCtl(`tecla "${e.key}" (${e.code})`);
    if (cfg.icade) { const k = (e.key || '').toLowerCase(); if (ICADE[k]) ic[ICADE[k][0]] = ICADE[k][1]; else if (ICADE_BOTAO[k]) acao(ICADE_BOTAO[k]); e.preventDefault(); return; }
    if (!e.repeat && ACAO_TECLA[e.code] && modo) acao(ACAO_TECLA[e.code]);
    teclas.add(e.code); if (modo && /^Arrow|Space|Enter/.test(e.code)) e.preventDefault();
  });
  g.addEventListener('keyup', (e) => teclas.delete(e.code));
  g.addEventListener('gamepadconnected', (e) => diagCtl(`controle "${e.gamepad.id}" ligado`));
  function diagCtl(t) { if (t === ultCtl) return; ultCtl = t; st('#stCtl', 'ok', 'Controle respondendo'); const d = $('#diagCtl'); if (d) d.textContent = 'Último sinal do controle: ' + t; }
  function lerControle() {
    let fy = 0, fx = 0, correr = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || !!ic.correr, gat = teclas.has('Enter') || teclas.has('Space') || !!ic.gat || tq() < cliqueMouse; const ap = [];
    let gps = []; try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* bloqueado fora de HTTPS */ }
    for (const gp of gps) { if (!gp) continue;
      const ax = gp.axes || []; for (const [ix, iy] of [[0, 1], [2, 3]]) { const x = ax[ix] || 0, y = ax[iy] || 0; if (Math.abs(y) > 0.25 && Math.abs(y) <= 1) fy -= y; if (Math.abs(x) > 0.25 && Math.abs(x) <= 1) fx += x; if (Math.abs(x) > 0.5 || Math.abs(y) > 0.5) diagCtl(`joystick do "${gp.id}" (eixos ${ix} e ${iy})`); }
      (gp.buttons || []).forEach((b, i) => { const p = b.pressed || b.value > 0.5, k = gp.index + ':' + i;
        if (p && i === 0) gat = true; if (p && (i === 5 || i === 7)) correr = true; if (p && i === 12) fy += 1; if (p && i === 13) fy -= 1; if (p && i === 14) fx -= 1; if (p && i === 15) fx += 1;
        if (p && !botAnt[k]) { diagCtl(`botão ${i} do "${gp.id}"`); if (![0, 5, 7, 12, 13, 14, 15].includes(i)) ap.push(ACAO_BOTAO[i] || 'ponto'); } botAnt[k] = p; }); }
    if (teclas.has('ArrowUp') || teclas.has('KeyW')) fy += 1; if (teclas.has('ArrowDown') || teclas.has('KeyS')) fy -= 1;
    if (teclas.has('ArrowLeft') || teclas.has('KeyA')) fx -= 1; if (teclas.has('ArrowRight') || teclas.has('KeyD')) fx += 1;
    fy += ic.f - ic.t; fx += ic.d - ic.e;
    return { fy: lim(fy, -1, 1), fx: lim(fx, -1, 1), correr, ap, gat };
  }
  let comPainel = !!cfg.painel, comEtiquetas = cfg.etiquetas !== false, andando = false;
  function acao(a) {
    if (a === 'ponto') irPonto(pontoAt + 1); else if (a === 'pontoAnt') irPonto(pontoAt - 1);
    else if (a === 'andar') { andando = !andando; fala(andando ? 'Andando para onde você olha. Para parar: menu dos pés.' : 'Parado'); }
    else if (a === 'painel') { comPainel = !comPainel; cfg.painel = comPainel; guardar(); const cp = $('#cPainel'); if (cp) cp.checked = comPainel; if (comPainel) gPainel.rotation.y = olhar().yaw + LADO_PAINEL; assPainel = ''; fala(comPainel ? 'Painel ligado: fica à sua esquerda' : 'Painel oculto'); }
    else if (a === 'etiquetas') { comEtiquetas = !comEtiquetas; cfg.etiquetas = comEtiquetas; guardar(); const ce = $('#cEtiq'); if (ce) ce.checked = comEtiquetas; fala(comEtiquetas ? 'Etiquetas ligadas' : 'Etiquetas ocultas'); }
    else if (a === 'motor') { if (cena.motor.estado().on) fechaMotor(); else abreMotor(1); }
    else if (a === 'recentrar') { if (pontoLivre) encarar(0, 0.1); else irPonto(pontoAt, true); gPainel.rotation.y = olhar().yaw + LADO_PAINEL; fala(pontoLivre ? 'Recentrado: a bancada está à sua frente' : 'Recentrado'); }
    else if (a === 'sair') sair();
  }
  /** andar: dentro do laboratório, sem atravessar as paredes nem a bancada */
  function andar(dt) {
    const c = lerControle(); if (!modo) return c; for (const a of c.ap) acao(a);
    const o = olhar(); let fy = c.fy;
    if (Math.abs(fy) > 0.05) andando = false; else if (andando && !menu.on) fy = 0.85;   // sem controle: "Andar" no menu do olhar segue em frente, na direção do olhar, até escolher "Parar" (com o menu aberto, espera)
    if (Math.abs(fy) > 0.05) {
      const A = cena.salaArea(), h = rig.rotation.y + o.yaw, v = (c.correr ? 3.2 : 1.4) * (fy > 0 ? fy : fy * 0.7) * dt;
      let x = lim(rig.position.x - Math.sin(h) * v, A.x0, A.x1), z = lim(rig.position.z - Math.cos(h) * v, A.z0, A.z1);
      if (x > A.banc.x0 && x < A.banc.x1 && z < A.banc.z1) {                         // entrou no retângulo da bancada: fica do lado de fora, deslizando pela borda
        const eraDentroX = rig.position.x > A.banc.x0 && rig.position.x < A.banc.x1;
        if (eraDentroX) z = A.banc.z1; else x = rig.position.x <= A.banc.x0 ? A.banc.x0 : A.banc.x1;
      }
      if (x !== rig.position.x || z !== rig.position.z) { rig.position.x = x; rig.position.z = z; if (!pontoLivre) { pontoLivre = true; fechaPainel(); } }
    }
    if (modo === 'vr') { if (Math.abs(c.fx) > 0.6 && giroArmado) { rig.rotation.y -= Math.sign(c.fx) * 30 * D2R; giroArmado = false; } if (Math.abs(c.fx) < 0.3) giroArmado = true; }   // no óculos gira aos saltos de 30° (girar contínuo enjoa)
    else rig.rotation.y -= c.fx * 1.3 * dt;
    return c;
  }

  // ---------------------------------------------------------------- o que aparece por cima da cena
  const semProf = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false };
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 600; const g2 = cv.getContext('2d'), texPainel = new T.CanvasTexture(cv); texPainel.colorSpace = T.SRGBColorSpace;
  const gPainel = new T.Group(), painel = new T.Mesh(new T.PlaneGeometry(1.0, 0.586), new T.MeshBasicMaterial(Object.assign({ map: texPainel }, semProf)));
  painel.renderOrder = 1002; painel.position.set(0, -0.16, -1.3); painel.rotation.x = -0.12; painel.visible = false; gPainel.add(painel); rig.add(gPainel);   // fica à ESQUERDA do olhar: vira um pouco a cabeça para ler, e a bancada continua livre
  const LADO_PAINEL = 0.72;             // rad à esquerda da direção do olhar
  const veu = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial(Object.assign({ color: 0x000000, opacity: 0 }, semProf))); veu.position.z = -0.035; veu.renderOrder = 1005; veu.visible = false; cabeca.add(veu);
  function caixa(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function etiqueta(larg = 0.78) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(larg, larg * 112 / 512, 1); s.visible = false; mundo3.add(s); let ant = '';
    return { s, por(txt, cor = '#0a5fb4') { if (txt + cor === ant) return; ant = txt + cor; const x = c.getContext('2d'); x.clearRect(0, 0, 512, 112); x.fillStyle = 'rgba(14,18,22,.88)'; caixa(x, 4, 8, 504, 96, 18); x.fill(); x.fillStyle = cor; caixa(x, 4, 8, 14, 96, 7); x.fill();
      x.fillStyle = '#fff'; x.font = '600 40px system-ui, Arial'; x.textBaseline = 'middle'; let f = 40; while (x.measureText(txt).width > 470 && f > 30) { f -= 2; x.font = `600 ${f}px system-ui, Arial`; }
      if (x.measureText(txt).width <= 470) x.fillText(txt, 30, 58);
      else { const pal = String(txt).split(' '); let l1 = '', l2 = '', meio = txt.length / 2; for (const w of pal) { if (!l2 && (l1 + ' ' + w).length <= meio + 4) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; }      // texto comprido: duas linhas
        f = 32; x.font = `600 ${f}px system-ui, Arial`; while (Math.max(x.measureText(l1).width, x.measureText(l2).width) > 470 && f > 18) { f -= 2; x.font = `600 ${f}px system-ui, Arial`; } x.fillText(l1, 30, 40); x.fillText(l2, 30, 78); }
      t.needsUpdate = true; } }; }
  // etiquetas presas à cena: o motor e o inversor, com o que interessa ver de longe
  const tgMotor = etiqueta(0.36), tgInv = etiqueta(0.36);

  // ---- botões no espaço (menus, painéis ampliados, barra do motor): um plano com texto, acionado pela mira
  const uis = [];
  /** o: { txt(), w, h, x, y, z, tipo: 'pulso' | 'segura' | 'alterna', baixo(), solta(), dispara(), segurando(dt), cor(), ligado() } */
  function botaoUI(pai, o) {
    const px = Math.round(lim(o.w * 2300, 150, 512)), py = Math.round(px * o.h / o.w), c = document.createElement('canvas'); c.width = px; c.height = py;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(o.w, o.h), new T.MeshBasicMaterial(Object.assign({ map: t }, semProf))); m.renderOrder = 1003; m.position.set(o.x || 0, o.y || 0, o.z || 0); pai.add(m);
    const b = Object.assign({ m, c, t, pai, ass: '', folga: 0.012, chave: 'ui' + uis.length }, o); uis.push(b); return b;
  }
  function desenhaUI(b, foco, prog, preso) {
    const txt = b.txt(), lig = b.ligado ? !!b.ligado() : false, cor = b.cor ? b.cor() : '', ass = txt + foco + Math.round(prog * 12) + lig + cor + preso; if (ass === b.ass) return; b.ass = ass;
    const x = b.c.getContext('2d'), W = b.c.width, H = b.c.height, r = Math.min(22, H * 0.2); x.clearRect(0, 0, W, H);
    x.fillStyle = preso ? 'rgba(28,138,58,.97)' : cor || (lig ? 'rgba(10,95,180,.96)' : 'rgba(16,22,27,.93)'); caixa(x, 3, 3, W - 6, H - 6, r); x.fill();
    x.lineWidth = foco ? 7 : 4; x.strokeStyle = foco ? '#ffffff' : lig ? '#cfe6ff' : '#5c6b78'; caixa(x, 3, 3, W - 6, H - 6, r); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const lin = String(txt).split('\n'); let f = Math.min(H * (lin.length > 1 ? 0.3 : 0.42), 60); x.font = `700 ${f}px system-ui, Arial`;
    while (Math.max(...lin.map((l) => x.measureText(l).width)) > W - 26 && f > 16) { f -= 2; x.font = `700 ${f}px system-ui, Arial`; }
    lin.forEach((l, i) => x.fillText(l, W / 2, H / 2 + (i - (lin.length - 1) / 2) * f * 1.12 - (prog > 0 ? H * 0.04 : 0)));
    if (prog > 0) { x.fillStyle = 'rgba(255,255,255,.25)'; caixa(x, W * 0.1, H - 20, W * 0.8, 10, 5); x.fill(); x.fillStyle = '#7dffa0'; caixa(x, W * 0.1, H - 20, Math.max(10, W * 0.8 * prog), 10, 5); x.fill(); }
    b.t.needsUpdate = true;
  }
  const visivel = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

  // ---- menu do olhar (para quem não tem controle): uma grade de 2 x 3 botões aos pés. Aparece quando a cabeça baixa bastante; olhar um botão por um instante escolhe.
  // O centro da grade é um vão (entre as duas fileiras): olhar para baixo, por si só, não escolhe nada. E o botão que já estiver na mira quando o menu abre fica travado até o olhar sair dele.
  const MENU = [   // [ação, texto, coluna (-1 esquerda, 0, 1 direita), fileira (1 = de cima, mais perto do horizonte)]
    ['ponto', () => 'Próximo ponto', -1, 1], ['painel', () => (comPainel ? 'Painel: ligado' : 'Painel: oculto'), 0, 1], ['andar', () => (andando ? 'Parar' : 'Andar'), 1, 1],
    ['recentrar', () => 'Recentrar', -1, -1], ['etiquetas', () => (comEtiquetas ? 'Etiquetas: ligadas' : 'Etiquetas: ocultas'), 0, -1], ['motor', () => (cena.motor.estado().on ? 'Fechar o motor' : 'Abrir o motor'), 1, -1]];
  const MENU_ELEV = -62 * D2R, MENU_R = 1.15, MENU_LARG = 0.34, MENU_ALT = 0.143, MENU_DX = 0.37, MENU_DY = 0.125, MENU_ABRE = -55 * D2R, MENU_FECHA = -42 * D2R, MENU_TEMPO = 1.1;
  const menu = { on: false, op: 0, foco: -1, t: 0, armado: true, g: new T.Group(), bt: [] }; rig.add(menu.g);
  { const se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);          // no quadro do menu: centro = R·(0, se, -ce); "direita" = (1, 0, 0); "para cima" = (0, ce, se)
    for (const [id, txt, col, fil] of MENU) { const c = document.createElement('canvas'); c.width = 400; c.height = 168; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.PlaneGeometry(MENU_LARG, MENU_ALT), new T.MeshBasicMaterial(Object.assign({ map: t, opacity: 0 }, semProf))); m.renderOrder = 1004; m.visible = false;
      const x = col * MENU_DX, y = fil * MENU_DY; m.position.set(x, MENU_R * se + y * ce, -MENU_R * ce + y * se); m.rotation.set(MENU_ELEV, 0, 0, 'YXZ'); menu.g.add(m); menu.bt.push({ id, txt, x, y, c, t, m, ass: '' }); } }
  const miraMenu = new T.Mesh(new T.RingGeometry(0.006, 0.011, 24), new T.MeshBasicMaterial(Object.assign({ color: 0xffffff, opacity: 0.9 }, semProf))); miraMenu.position.z = -0.9; miraMenu.renderOrder = 1006; miraMenu.visible = false; cabeca.add(miraMenu);
  function desenhaBotao(b, foco, prog) { const ass = b.txt() + foco + Math.round(prog * 12); if (ass === b.ass) return; b.ass = ass; const x = b.c.getContext('2d'); x.clearRect(0, 0, 400, 168);
    x.fillStyle = foco ? 'rgba(10,95,180,.96)' : 'rgba(14,18,22,.9)'; caixa(x, 4, 4, 392, 160, 22); x.fill(); x.lineWidth = 5; x.strokeStyle = foco ? '#cfe6ff' : '#5c6b78'; caixa(x, 4, 4, 392, 160, 22); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 46; x.font = `700 ${f}px system-ui, Arial`; while (x.measureText(b.txt()).width > 356 && f > 24) { f -= 2; x.font = `700 ${f}px system-ui, Arial`; } x.fillText(b.txt(), 200, 74);
    x.fillStyle = 'rgba(255,255,255,.22)'; caixa(x, 34, 124, 332, 16, 8); x.fill(); if (prog > 0) { x.fillStyle = '#7dffa0'; caixa(x, 34, 124, Math.max(16, 332 * prog), 16, 8); x.fill(); } x.textAlign = 'left'; b.t.needsUpdate = true; }
  /** qual botão o olhar atravessa: o raio do olhar é levado até o plano do menu e comparado com o retângulo de cada botão */
  function miraNoMenu(o) { const y = difAng(o.yaw, menu.g.rotation.y), cp = Math.cos(o.pitch), v = [-Math.sin(y) * cp, Math.sin(o.pitch), -Math.cos(y) * cp], se = Math.sin(MENU_ELEV), ce = Math.cos(MENU_ELEV);
    const k = v[1] * se - v[2] * ce; if (k < 0.3) return -1; const t = MENU_R / k, lx = v[0] * t, ly = (v[1] * t - MENU_R * se) * ce + (v[2] * t + MENU_R * ce) * se;
    return menu.bt.findIndex((b) => Math.abs(lx - b.x) < MENU_LARG / 2 && Math.abs(ly - b.y) < MENU_ALT / 2); }
  function menuDoOlhar(dt) {
    const o = olhar(); let abriu = false;
    if (!modo || cfg.comando !== 'olhar') menu.on = false; else if (!menu.on && o.pitch < MENU_ABRE) { menu.on = abriu = true; menu.g.rotation.y = o.yaw; soltaPreso(); } else if (menu.on && o.pitch > MENU_FECHA) menu.on = false;
    menu.op += ((menu.on ? 1 : 0) - menu.op) * Math.min(1, 10 * dt); menu.g.position.y = cabeca.position.y; miraMenu.visible = menu.on;
    const foco = menu.on ? miraNoMenu(o) : -1;
    if (abriu) { menu.foco = foco; menu.t = 0; menu.armado = false; }                 // o que já estava na mira ao abrir não conta
    else if (foco !== menu.foco) { menu.foco = foco; menu.t = 0; menu.armado = true; } else if (foco >= 0 && menu.armado) { menu.t += dt; if (menu.t >= MENU_TEMPO) { menu.armado = false; menu.t = 0; clique(660); acao(menu.bt[foco].id); } }
    menu.bt.forEach((b, i) => { b.m.visible = menu.op > 0.02; b.m.material.opacity = menu.op; if (b.m.visible) desenhaBotao(b, i === foco, i === foco && menu.armado ? menu.t / MENU_TEMPO : 0); });
  }
  // aviso na frente dos olhos (resposta do que foi acionado, troca de ponto, proteção desarmada)
  const tgDica = etiqueta(0.95); let tDicaFim = 0; tgDica.s.material.depthTest = false; tgDica.s.renderOrder = 1002;
  function dicaNaFrente(txt, seg = 9, cor = '#5a3fc0') { const o = olhar(), h = rig.rotation.y + o.yaw; tgDica.por(txt, cor); tgDica.s.position.set(rig.position.x - Math.sin(h) * 1.9, rig.position.y + cabeca.position.y - 0.6, rig.position.z - Math.cos(h) * 1.9); tDicaFim = tq() + seg * 1000; }
  let toast = '', tToast = 0;
  function fala(t, seg = 3.2) { toast = t; tToast = tq(); assPainel = ''; if (modo) dicaNaFrente(t, seg, '#0a5fb4'); }
  const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Pare a mira num botão para acionar. Menu: olhe para os seus pés.' : 'O joystick anda. O botão A aciona o que está na mira.', 9);
  let tEntrou = 0, avisouCtl = false;

  // ---- som: um clique curto ao acionar e o bipe de continuidade do multímetro
  let ac = null, bipe = null;
  function ligaSom() { if (ac || !cfg.som) return; try { ac = new (g.AudioContext || g.webkitAudioContext)(); const o = ac.createOscillator(); bipe = ac.createGain(); o.frequency.value = 2400; bipe.gain.value = 0; o.connect(bipe).connect(ac.destination); o.start(); } catch (e) { ac = null; } }
  function clique(f = 880) { if (!ac || !cfg.som) return; try { const o = ac.createOscillator(), gn = ac.createGain(); o.frequency.value = f; gn.gain.value = 0.07; o.connect(gn).connect(ac.destination); o.start(); gn.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.07); o.stop(ac.currentTime + 0.09); } catch (e) { /* sem som */ } }

  // ---------------------------------------------------------------- a mira: o que o olhar aponta e como se aciona
  // Dois jeitos de acionar o que está na mira: parar o olhar por cfg.tempo segundos (comando pelo olhar) ou apertar o gatilho (botão A do controle, Enter ou espaço).
  //   'segura'  = aperta e fica apertado enquanto o olhar (ou o gatilho) continua nele: botão pulsador, teclas ▲ ▼ JOG, − e +
  //   'pulso'   = aperta e solta sozinho: teclas da HMI
  //   'alterna' = um toque muda de posição: chave seletora, emergência, chave geral, disjuntor, abrir um painel
  //   'hover'   = basta olhar: nome da peça do motor, ajuste do potenciômetro
  const vO = new V3(), vD = new V3(), vA = new V3(), vB = new V3(), mInv = new T.Matrix4();
  const RAIO = { btn: 0.032, sel: 0.032, emerg: 0.036, pot: 0.036, geral: 0.045, alav: 0.036, gerknob: 0.03, germodo: 0.026, lcd: 0.085, mmknob: 0.06, osctela: 0.1 };   // "tamanho" de cada comando para a mira grudar (m)
  let cmds = [], tCmds = -1e9, atual = null, tOlhar = 0, armado = true, preso = null, gatAnt = false, tTrava = 0;
  const NOME_COR = { verde: 'verde', vermelho: 'vermelho', preto: 'preto', amarelo: 'amarelo', azul: 'azul', branco: 'branco' };
  /** o que fazer com um comando da bancada (botão, chave, tecla...) */
  function alvoCtl(u) {
    const c = banc.comp(u.id); if (!c) return null; const s = c.st, id = c.id;
    switch (u.tipo) {
      case 'btn': return { chave: 'btn:' + id, tipo: 'segura', rot: () => `${id} · botão ${NOME_COR[c.cor] || ''}${s.ap ? ' · APERTADO' : ''}`, baixo: () => cena.acionar(u, true), solta: () => cena.acionar(u, false) };
      case 'sel': return { chave: 'sel:' + id, tipo: 'alterna', rot: () => `${id} · chave na posição ${s.on ? 1 : 0}`, dispara: () => cena.acionar(u, false) };
      case 'emerg': return { chave: 'emerg:' + id, tipo: 'alterna', rot: () => `${id} · emergência ${s.ap ? 'ACIONADA: destravar' : 'solta'}`, dispara: () => cena.acionar(u, false) };
      case 'geral': return { chave: 'geral:' + id, tipo: 'alterna', rot: () => `${id} · chave geral ${s.desarmada ? 'DESARMADA' : s.ligada ? 'LIGADA' : 'desligada'}`, dispara: () => cena.acionar(u, false) };
      case 'alav': return { chave: 'alav:' + id, tipo: 'alterna', rot: () => `${id} · disjuntor ${s.fechado ? 'ligado' : 'desligado'}`, dispara: () => cena.acionar(u, false) };
      case 'germodo': return { chave: 'germodo:' + id, tipo: 'alterna', rot: () => `${id} · gerador em ${s.modo}: trocar`, dispara: () => cena.acionar(u, false) };
      case 'pot': return { chave: 'pot:' + id, tipo: 'hover', rot: () => `${id} · potenciômetro ${br(s.pos * 100, 0)} %`, entra: (p) => mostraAjuste(u, p) };
      case 'gerknob': return { chave: 'gerknob:' + id, tipo: 'hover', rot: () => `${id} · ${br(s.valor, s.modo === 'V' ? 2 : 1)} ${s.modo}`, entra: (p) => mostraAjuste(u, p) };
      case 'lcd': case 'tecla': return { chave: 'abre:hmi', tipo: 'alterna', rot: () => `${id} · HMI do inversor: ampliar`, dispara: () => abrePainel('hmi') };
      case 'mmknob': return { chave: 'abre:multi', tipo: 'alterna', rot: () => `${id} · multímetro: ampliar`, dispara: () => abrePainel('multi') };
      default: return /^osc/.test(u.tipo) ? { chave: 'abre:osc', tipo: 'alterna', rot: () => `${id} · osciloscópio: ampliar`, dispara: () => abrePainel('osc') } : null;
    }
  }
  /** o que fazer com o corpo de um componente */
  function alvoCorpo(u) {
    const c = banc.comp(u.id); if (!c) return null;
    if (c.tipo === 'motor') { const m = cena.motor.estado();
      if (m.on && u.peca) { const inf = SIM.PECAS_INFO[u.peca]; return { chave: 'peca:' + u.peca, tipo: 'hover', rot: () => (inf ? `${+u.peca} · ${inf[0]}` : ''), peca: u.peca, entra: () => { if (cena.motor.estado().sel !== u.peca) motorPoe({ sel: u.peca }); tPeca = tq(); } }; }
      if (m.on) return null;
      return { chave: 'abre:motor', tipo: 'alterna', rot: () => `${c.id} · motor: abrir (vista explodida)`, dispara: () => abreMotor(1) }; }
    if (c.tipo === 'multi') return { chave: 'abre:multi', tipo: 'alterna', rot: () => `${c.id} · multímetro: ampliar`, dispara: () => abrePainel('multi') };
    if (c.tipo === 'osc') return { chave: 'abre:osc', tipo: 'alterna', rot: () => `${c.id} · osciloscópio: ampliar`, dispara: () => abrePainel('osc') };
    return { chave: 'corpo:' + c.id, tipo: 'info', rot: () => `${c.id} · ${SIM.TIPOS[c.tipo].nome}` };
  }
  /** botões no espaço: raio contra o retângulo de cada um */
  function miraUI() {
    let melhor = null;
    for (const b of uis) { if (!visivel(b.m)) continue;
      mInv.copy(b.m.matrixWorld).invert(); vA.copy(vO).applyMatrix4(mInv); vB.copy(vD).transformDirection(mInv); if (Math.abs(vB.z) < 1e-4) continue;
      const t = -vA.z / vB.z; if (t <= 0.05) continue; const x = vA.x + vB.x * t, y = vA.y + vB.y * t;
      if (Math.abs(x) > b.w / 2 + b.folga || Math.abs(y) > b.h / 2 + b.folga) continue;
      const pt = new V3(x, y, 0).applyMatrix4(b.m.matrixWorld), dist = pt.distanceTo(vO); if (!melhor || dist < melhor.dist) melhor = { b, dist, pt }; }
    if (!melhor) return null; const b = melhor.b;
    return { chave: b.chave, tipo: b.tipo, ui: b, dist: melhor.dist, ponto: melhor.pt, rot: null, baixo: b.baixo, solta: b.solta, dispara: b.dispara, segurando: b.segurando };
  }
  /** com o motor aberto, o que está atrás da penumbra dele não entra na mira (só as peças do próprio motor) */
  function atrasDoMotor(dist) {
    const al = mb.alvo; if (!al || !cena.motor.estado().on) return false; const fx = Math.sin(al.ry), fz = Math.cos(al.ry), k = vD.x * fx + vD.z * fz; if (k > -0.05) return false;
    const t = ((al.x - fx * 0.3 * al.esc - vO.x) * fx + (al.z - fz * 0.3 * al.esc - vO.z) * fz) / k; if (t <= 0 || dist < t) return false;
    const px = vO.x + vD.x * t - al.x, pz = vO.z + vD.z * t - al.z, lat = px * fz - pz * fx, alt = vO.y + vD.y * t - al.y; return Math.abs(lat) < 1.45 && Math.abs(alt) < 0.8;
  }
  /** comandos e corpos da bancada: primeiro o que a mira toca; se não tocar um comando, gruda no comando mais próximo do olhar */
  function miraCena(agora) {
    if (agora - tCmds > 700) { tCmds = agora; cmds = cena.comandos(); }
    const direto = cena.mirar(vO, vD, 5);
    if (direto && direto.u.kind === 'ctl' && !atrasDoMotor(direto.dist)) { const a = alvoCtl(direto.u); if (a) return Object.assign(a, { ponto: direto.ponto.clone(), dist: direto.dist, u: direto.u }); }
    let melhor = null, nota = 1;
    for (const c of cmds) { const R = RAIO[c.u.tipo]; if (!R) continue; vA.copy(c.p).sub(vO); const dist = vA.length(); if (dist > 3.4 || dist < 0.15) continue;
      const ang = Math.acos(lim(vA.dot(vD) / dist, -1, 1)), tol = Math.max(1.5 * D2R, Math.atan(R / dist)), n = ang / tol;
      if (n < nota && (!direto || direto.dist > dist - 0.14)) { nota = n; melhor = c; } }
    const atras = atrasDoMotor;
    if (melhor && !atras(melhor.p.distanceTo(vO))) { const a = alvoCtl(melhor.u); if (a) return Object.assign(a, { ponto: melhor.p.clone(), dist: melhor.p.distanceTo(vO), u: melhor.u }); }
    if (direto && !(direto.u.peca && cena.motor.estado().on) && atras(direto.dist)) return null;
    if (direto) { const a = alvoCorpo(direto.u); if (a) return Object.assign(a, { ponto: direto.ponto.clone(), dist: direto.dist, u: direto.u }); }
    return null;
  }
  function soltaPreso() { if (preso) { const p = preso; preso = null; try { if (p.solta) p.solta(); } catch (e) { /* o componente pode ter sumido numa recarga */ } } }
  function dispara(a, peloGatilho) {
    clique(a.tipo === 'alterna' ? 620 : 880); armado = false; tOlhar = 0;
    if (a.tipo === 'segura') { soltaPreso(); a.baixo(); preso = a; preso.gat = !!peloGatilho; }
    else if (a.tipo === 'pulso') { a.baixo(); setTimeout(() => { try { a.solta(); } catch (e) { /* nada */ } }, 170); }
    else if (a.tipo === 'alterna') a.dispara();
  }
  const acionavel = (a) => !!a && (a.tipo === 'segura' || a.tipo === 'pulso' || a.tipo === 'alterna');
  // a mira desenhada: um anel no ponto que o olhar toca (na profundidade certa para os dois olhos), que enche enquanto o olhar fica parado
  const cvM = document.createElement('canvas'); cvM.width = cvM.height = 128; const texM = new T.CanvasTexture(cvM); texM.colorSpace = T.SRGBColorSpace;
  const mira = new T.Sprite(new T.SpriteMaterial({ map: texM, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); mira.renderOrder = 1006; mira.visible = false; mundo3.add(mira);
  const tgAlvo = etiqueta(0.5); tgAlvo.s.material.depthTest = false; tgAlvo.s.renderOrder = 1005; let assMira = '';
  function desenhaMira(est, prog) {
    const ass = est + Math.round(prog * 16); if (ass === assMira) return; assMira = ass; const x = cvM.getContext('2d'); x.clearRect(0, 0, 128, 128); x.lineCap = 'round';
    const r = est === 'livre' ? 14 : 30;
    x.strokeStyle = 'rgba(8,12,16,.75)'; x.lineWidth = est === 'livre' ? 9 : 15; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke();
    x.strokeStyle = est === 'preso' ? '#3ddc68' : '#ffffff'; x.lineWidth = est === 'livre' ? 5 : 8; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke();
    if (est === 'preso') { x.fillStyle = '#3ddc68'; x.beginPath(); x.arc(64, 64, 14, 0, 7); x.fill(); }
    else if (est !== 'livre') { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 64, 5, 0, 7); x.fill(); if (prog > 0) { x.strokeStyle = '#3ddc68'; x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 44, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); x.stroke(); } }
    texM.needsUpdate = true;
  }
  let tPeca = 0;
  function miraQuadro(dt, agora, gat) {
    if (!modo || menu.on) { mira.visible = false; tgAlvo.s.visible = false; atual = null; tOlhar = 0; gatAnt = gat; return; }
    cabeca.getWorldPosition(vO); cabeca.getWorldDirection(vD).negate();          // a câmera olha para -Z da cabeça
    const novo = miraUI() || miraCena(agora), ch = novo ? novo.chave : '';
    if (ch !== (atual ? atual.chave : '')) { if (preso && !preso.gat) soltaPreso(); tOlhar = 0; armado = true; if (novo && novo.tipo === 'hover') novo.entra(novo.ponto); }
    else if (novo && novo.tipo === 'hover' && novo.peca) tPeca = agora;
    atual = novo;
    // gatilho (controle, teclado ou clique): aperta na descida e solta na subida
    if (gat && !gatAnt && acionavel(atual)) dispara(atual, true);
    if (!gat && gatAnt && preso && preso.gat) soltaPreso();
    gatAnt = gat;
    // olhar parado: só no comando pelo olhar
    if (cfg.comando === 'olhar' && acionavel(atual) && armado && !preso && agora > tTrava) { tOlhar += dt; if (tOlhar >= cfg.tempo) dispara(atual, false); }
    if (preso && preso.segurando) preso.segurando(dt);
    // desenho da mira e da etiqueta do que está na mira
    const dist = atual ? lim(atual.dist, 0.3, 6) : 2.2; mira.position.copy(vO).addScaledVector(vD, dist - 0.01); mira.scale.setScalar(dist * 0.06); mira.visible = true;
    const est = preso && atual && preso.chave === atual.chave ? 'preso' : acionavel(atual) ? 'alvo' : atual && atual.tipo === 'hover' ? 'alvo' : 'livre';
    desenhaMira(est, est === 'alvo' && cfg.comando === 'olhar' && armado && acionavel(atual) ? tOlhar / cfg.tempo : 0);
    const txt = atual && atual.rot ? atual.rot() : '';
    tgAlvo.s.visible = !!txt && !(atual.peca && cfg.cartao !== false) && comEtiquetas; if (tgAlvo.s.visible) { tgAlvo.por(txt, est === 'preso' ? '#1c8a3a' : acionavel(atual) ? '#0a5fb4' : '#55606b'); const k = dist * 0.27; tgAlvo.s.scale.set(k, k * 112 / 512, 1); tgAlvo.s.position.copy(vO).addScaledVector(vD, dist - 0.02); tgAlvo.s.position.y -= dist * 0.075; }
    for (const b of uis) if (visivel(b.m)) { const f = !!atual && atual.ui === b; desenhaUI(b, f, f && cfg.comando === 'olhar' && armado && !preso ? tOlhar / cfg.tempo : 0, !!preso && preso.ui === b); }
  }

  // ---- ajuste fino de botão giratório (potenciômetro e gerador): olhar para o botão faz aparecer − e + dos lados
  const aj = { g: new T.Group(), u: null, t: 0, acc: 0, tg: etiqueta(0.3) }; aj.g.visible = false; mundo3.add(aj.g); aj.tg.s.material.depthTest = false; aj.tg.s.renderOrder = 1003;
  function passoAjuste(sinal, dt) { const u = aj.u; if (!u) return; aj.t = tq(); aj.acc += dt; if (aj.acc < 0.07) return; const d = aj.acc; aj.acc = 0; cena.giraBotao(u, sinal * (u.tipo === 'pot' ? 0.2 : 0.12) * d); }
  for (const [sn, tx, dx] of [[-1, '−', -0.085], [1, '+', 0.085]]) botaoUI(aj.g, { txt: () => tx, w: 0.085, h: 0.085, x: dx * 1.12, y: 0, z: 0.04, folga: 0.02, tipo: 'segura', baixo: () => { aj.acc = 0; if (aj.u) cena.giraBotao(aj.u, sn * 0.01); }, solta() {}, segurando: (dt) => passoAjuste(sn, dt) });
  function mostraAjuste(u, p) { const c = cmds.find((k) => k.u.id === u.id && k.u.tipo === u.tipo); aj.u = u; aj.g.position.copy(c ? c.p : p); cabeca.getWorldPosition(vA); aj.g.scale.setScalar(lim(aj.g.position.distanceTo(vA) / 1.05, 1, 1.9)); aj.g.visible = true; aj.t = tq(); }
  function ajusteQuadro(agora) {
    if (!aj.g.visible) { aj.tg.s.visible = false; return; }
    const c = aj.u && banc.comp(aj.u.id), noAjuste = atual && (atual.ui && atual.ui.pai === aj.g || (atual.u && aj.u && atual.u.id === aj.u.id && atual.u.tipo === aj.u.tipo));
    if (noAjuste) aj.t = agora; if (!c || !modo || agora - aj.t > 1800) { aj.g.visible = false; aj.u = null; aj.tg.s.visible = false; return; }
    aj.tg.s.visible = true; aj.tg.s.position.copy(aj.g.position); aj.tg.s.position.y += 0.085 * aj.g.scale.x; aj.tg.s.position.z += 0.04;
    aj.tg.por(aj.u.tipo === 'pot' ? `${c.id} · ${br(c.st.pos * 100, 0)} %` : `${c.id} · ${br(c.st.valor, c.st.modo === 'V' ? 2 : 1)} ${c.st.modo}`, '#c98a00');
  }

  // ---- painéis ampliados: a tela do inversor, do multímetro ou do osciloscópio, grande, na frente da pessoa, com as teclas
  const pf = { g: new T.Group(), tipo: '', sub: {} }; pf.g.visible = false; mundo3.add(pf.g);
  const fundoPf = (w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial(Object.assign({ color: 0x0c1116, opacity: 0.9 }, semProf))); m.renderOrder = 1001; return m; };
  const telaPf = (w, h, y) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.position.set(0, y, 0.002); return m; };
  function montaPainel(tipo) {
    const s = { g: new T.Group() }; pf.g.add(s.g); pf.sub[tipo] = s;
    const fechar = (y) => botaoUI(s.g, { txt: () => 'Fechar', w: 0.2, h: 0.062, x: 0, y, z: 0.004, tipo: 'alterna', dispara: fechaPainel, cor: () => 'rgba(85,96,107,.95)' });
    if (tipo === 'hmi') {
      { const f = fundoPf(0.52, 0.78); f.position.y = 0.02; s.g.add(f); } s.tela = telaPf(0.44, 0.272, 0.235); s.g.add(s.tela);
      const tecla = (nome, txt, col, fil, segura, cor) => botaoUI(s.g, { txt: () => txt, w: 0.14, h: 0.08, x: (col - 1) * 0.152, y: 0.035 - fil * 0.09, z: 0.004, tipo: segura ? 'segura' : 'pulso', cor: cor ? () => cor : null,
        baixo: () => { const c = banc.porTipo('cfw'); if (c) cena.acionar({ id: c.id, tipo: 'tecla', tecla: nome }, true); }, solta: () => { const c = banc.porTipo('cfw'); if (c) cena.acionar({ id: c.id, tipo: 'tecla', tecla: nome }, false); } });
      tecla('esc', 'BACK\nESC', 0, 0); tecla('up', '▲', 1, 0, true); tecla('enter', 'MENU\nENTER', 2, 0);
      tecla('giro', 'Sentido\nde giro', 0, 1); tecla('down', '▼', 1, 1, true); tecla('locrem', 'LOC\nREM', 2, 1);
      tecla('jog', 'JOG', 0, 2, true); tecla('o', 'O  para', 1, 2, false, 'rgba(190,36,38,.96)'); tecla('i', 'I  gira', 2, 2, false, 'rgba(28,140,62,.96)');
      fechar(-0.325);
    } else if (tipo === 'multi') {
      { const f = fundoPf(0.54, 0.56); f.position.y = 0.03; s.g.add(f); } s.tela = telaPf(0.44, 0.198, 0.17); s.g.add(s.tela);
      SIM.MODOS_MULTI.forEach((nm, i) => botaoUI(s.g, { txt: () => nm, w: 0.092, h: 0.075, x: (i - 2) * 0.1, y: 0.005, z: 0.004, tipo: 'alterna', ligado: () => { const c = banc.porTipo('multi'); return !!c && c.st.modo === i; }, dispara: () => { const c = banc.porTipo('multi'); if (c) banc.acao(c.id, { modo: i }); } }));
      s.info = botaoUI(s.g, { txt: () => { const c = banc.porTipo('multi'), f = (r) => (r ? r.replace('.', ':') : 'solta'); return c ? `Ponta vermelha: ${f(c.st.pv)}\nPonta preta: ${f(c.st.pc)}` : ''; }, w: 0.5, h: 0.085, x: 0, y: -0.088, z: 0.004, tipo: 'info', cor: () => 'rgba(30,38,46,.9)' });
      fechar(-0.19);
    } else {
      { const f = fundoPf(0.58, 0.82); f.position.y = 0.0; s.g.add(f); } s.tela = telaPf(0.5, 0.333, 0.215); s.g.add(s.tela);
      const o = () => banc.porTipo('osc'), tc = (tipoC, txt, col, n, y, lig) => botaoUI(s.g, { txt: () => txt, w: n === 3 ? 0.16 : 0.125, h: 0.07, x: n === 3 ? (col - 1) * 0.172 : (col - 1.5) * 0.135, y, z: 0.004, tipo: 'alterna', ligado: lig, dispara: () => { const c = o(); if (c) cena.acionar({ id: c.id, tipo: tipoC }, false); } });
      const kn = (tipoC, txt, col, y, d) => botaoUI(s.g, { txt: () => txt, w: 0.125, h: 0.07, x: (col - 1.5) * 0.135, y, z: 0.004, tipo: 'alterna', dispara: () => { const c = o(); if (c) cena.passoOsc({ id: c.id, tipo: tipoC }, d); } });
      tc('osc-auto', 'AUTO', 0, 3, 0.0); tc('osc-filtro', 'FILTRO', 1, 3, 0.0, () => { const c = o(); return !!c && !!c.st.filtro; }); tc('osc-run', 'RUN / STOP', 2, 3, 0.0, () => { const c = o(); return !!c && !!c.st.parado; });
      kn('osc-tb', 'Tempo −', 0, -0.082, -1); kn('osc-tb', 'Tempo +', 1, -0.082, 1); kn('osc-pos', 'Posição ◀', 2, -0.082, -1); kn('osc-pos', 'Posição ▶', 3, -0.082, 1);
      kn('osc-v1', 'CH1 −', 0, -0.164, -1); kn('osc-v1', 'CH1 +', 1, -0.164, 1); kn('osc-v2', 'CH2 −', 2, -0.164, -1); kn('osc-v2', 'CH2 +', 3, -0.164, 1);
      fechar(-0.25);
    }
    return s;
  }
  function abrePainel(tipo) {
    const c = banc.porTipo(tipo === 'hmi' ? 'cfw' : tipo), v = c && cena.vistaDe(c.id); if (!v || !v.lcd || !modo) return;
    const s = pf.sub[tipo] || montaPainel(tipo); for (const k in pf.sub) pf.sub[k].g.visible = k === tipo; s.tela.material.map = v.lcd.t; s.tela.material.needsUpdate = true;
    // na frente de quem olha, sem atravessar a bancada: mais perto se a pessoa está colada no painel
    cabeca.getWorldPosition(vO); const o = olhar(), h = rig.rotation.y + o.yaw, pt = lim(o.pitch, -0.42, 0.15), cp = Math.cos(pt), fx = -Math.sin(h) * cp, fz = -Math.cos(h) * cp; let d = 0.85;
    if (fz < -0.2 && Math.abs(vO.x + fx * 0.8) < cena.salaArea().pw / 2 + 0.2) d = lim((vO.z - 0.22) / -fz - 0.1, 0.42, 0.85);
    // o centro do olhar cai na TELA do instrumento (as teclas ficam abaixo): assim, abrir o painel não deixa nenhuma tecla debaixo da mira
    pf.g.position.set(vO.x + fx * d, vO.y + Math.sin(pt) * d, vO.z + fz * d); pf.g.rotation.set(pt, h, 0, 'YXZ'); pf.g.scale.setScalar(d / 0.85); pf.g.translateY(-0.2 * d / 0.85); pf.g.visible = true; pf.tipo = tipo; tTrava = tq() + 500; aj.t = 0;
    clique(520);
  }
  function fechaPainel() { if (!pf.g.visible) return; pf.g.visible = false; pf.tipo = ''; soltaPreso(); }

  // ---- o motor aberto: abre no ar, diante de quem olha, com as peças girando na rotação que o inversor estiver dando
  const mb = { g: new T.Group(), sujo: true, alvo: null, cartao: null }; mb.g.visible = false; mundo3.add(mb.g);
  const LENTOS = [30, 6, 100];
  /** muda o motor aberto aqui e avisa a tela do PC, para o espelho mostrar o mesmo */
  function motorPoe(o) { cena.motor.set(o); if (eco) eco.envia({ m: o }); }
  { const col = (i) => (i - 2) * 0.2, bt = (txt, i, fil, o) => botaoUI(mb.g, Object.assign({ txt, w: 0.19, h: 0.075, x: col(i), y: fil ? -0.043 : 0.043, z: 0, tipo: 'alterna' }, o));
    const M = () => cena.motor.estado();
    bt(() => 'Montado', 0, 0, { ligado: () => M().alvo === 0, dispara: () => motorPoe({ alvo: 0 }) }); bt(() => 'Meio aberto', 1, 0, { ligado: () => M().alvo === 0.5, dispara: () => motorPoe({ alvo: 0.5 }) });
    bt(() => 'Explodido', 2, 0, { ligado: () => M().alvo === 1, dispara: () => motorPoe({ alvo: 1 }) });
    // fundo escuro (luzes baixas e penumbra atrás do motor): é opção de quem usa, e o celular lembra a escolha
    bt(() => (M().escuro !== false ? 'Fundo escuro:\nligado' : 'Fundo escuro:\ndesligado'), 3, 0, { ligado: () => M().escuro !== false, dispara: () => { cfg.escuro = M().escuro === false; guardar(); const ce = $('#cEscuro'); if (ce) ce.checked = cfg.escuro; motorPoe({ escuro: cfg.escuro }); } });
    bt(() => 'Fechar o motor', 4, 0, { dispara: () => fechaMotor(), cor: () => 'rgba(85,96,107,.95)' });
    bt(() => 'Campo magnético', 0, 1, { ligado: () => M().campo, dispara: () => motorPoe({ campo: !M().campo }) }); bt(() => 'Corte', 1, 1, { ligado: () => M().corte, dispara: () => motorPoe({ corte: !M().corte }) });
    bt(() => 'Carcaça transparente', 2, 1, { ligado: () => M().fantasma, dispara: () => motorPoe({ fantasma: !M().fantasma }) });
    bt(() => (M().lento === 1 ? 'Velocidade real' : `Câmera lenta 1/${M().lento}`), 3, 1, { dispara: () => motorPoe({ lento: LENTOS[(LENTOS.indexOf(M().lento) + 1) % LENTOS.length] }) });
    bt(() => (cfg.cartao !== false ? 'Explicação:\nligada' : 'Explicação:\noculta'), 4, 1, { ligado: () => cfg.cartao !== false, dispara: () => { cfg.cartao = cfg.cartao === false; guardar(); const ce = $('#cCartao'); if (ce) ce.checked = cfg.cartao; mb.cartao.ass = ''; } });
    // cartão acima do motor: nome e função da peça que está na mira, ou os números do motor ao vivo
    const c = document.createElement('canvas'); c.width = 1024; c.height = 380; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(0.86, 0.319), new T.MeshBasicMaterial(Object.assign({ map: t }, semProf))); m.renderOrder = 1002; mundo3.add(m); m.visible = false; mb.cartao = { m, c, t, ass: '' }; }
  function abreMotor(alvoT, calado) {
    const mt = banc.porTipo('motor'); if (!mt || !modo) return; const A = cena.salaArea(); cabeca.getWorldPosition(vO); fechaPainel();
    const h = rig.rotation.y + olhar().yaw, fx = -Math.sin(h), fz = -Math.cos(h), ESC = 1.25, D = 1.3;
    let cx = vO.x + fx * D, cz = vO.z + fz * D; const cy = lim(vO.y - 0.1, A.mesa + 0.52, 1.75);
    if (Math.abs(cx) < A.pw / 2 + 0.3 && cz < 0.56) cz = 0.56;                    // sobre a bancada: à frente do painel, sem encostar nos componentes
    cx = lim(cx, A.x0 - 0.2, A.x1 + 0.2); cz = lim(cz, -0.3, A.z1 + 0.5);
    const ry = Math.atan2(vO.x - cx, vO.z - cz);                                  // a frente do motor (o lado da placa de dados) vira para quem olha
    mb.alvo = { x: +cx.toFixed(3), y: +cy.toFixed(3), z: +cz.toFixed(3), ry: +ry.toFixed(4), esc: ESC };
    motorPoe({ on: true, alvo: alvoT === undefined ? 1 : alvoT, vr: mb.alvo, sel: null, escuro: cfg.escuro !== false });
    const tx = Math.sin(ry), tz = Math.cos(ry); mb.g.position.set(cx + tx * 0.36, cy - 0.4, cz + tz * 0.36); mb.g.rotation.set(-0.45, ry, 0, 'YXZ'); mb.g.visible = true;
    mb.cartao.m.position.set(cx, cy + 0.47, cz); mb.cartao.m.rotation.set(0.12, ry, 0, 'YXZ'); mb.cartao.m.visible = cfg.cartao !== false; mb.cartao.ass = ''; tTrava = tq() + 500;
    void calado;
  }
  function fechaMotor() { mb.g.visible = false; mb.cartao.m.visible = false; if (cena.motor.estado().on) { cena.motor.fechar(); if (eco) eco.envia({ m: { on: false } }); } }
  function motorQuadroVR(agora) {
    const M = cena.motor.estado(); if (!M.on) { if (mb.g.visible) { mb.g.visible = false; mb.cartao.m.visible = false; } return; }
    if (M.sel && agora - tPeca > 2600) motorPoe({ sel: null });
    mb.cartao.m.visible = cfg.cartao !== false; if (cfg.cartao === false) return;
    const k = mb.cartao, inf = M.sel && SIM.PECAS_INFO[M.sel], al = banc.alim, f = al.via === 'inv' ? Math.abs(banc.inv.sai.f) : al.via === 'rede' ? 60 : 0, n = Math.abs(banc.motor.rpm), ns = 30 * f;
    const vivo = n < 1 && f < 0.05 ? 'Motor parado: ligue pelo inversor para ver as peças girando.' : `${br(f, 1)} Hz · campo a ${br(ns, 0)} rpm · rotor a ${br(n, 0)} rpm` + (ns > 1 ? ` · escorregamento ${br((ns - n) / ns * 100, 1)} %` : '');
    const ass = (M.sel || '') + '|' + (inf ? M.fecho : vivo); if (ass === k.ass) return; k.ass = ass;
    const x = k.c.getContext('2d'); x.clearRect(0, 0, 1024, 380); x.fillStyle = 'rgba(12,16,20,.92)'; caixa(x, 6, 6, 1012, 368, 26); x.fill(); x.textBaseline = 'middle'; x.textAlign = 'left';
    const quebra = (txt, y, fonte, cor, maxLin) => { x.font = fonte; x.fillStyle = cor; const pal = txt.split(' '); let l = '', n2 = 0; for (const w of pal) { if (x.measureText(l + ' ' + w).width > 950 && l) { if (++n2 >= maxLin) { x.fillText(l.replace(/.{3}$/, '…'), 36, y); return; } x.fillText(l, 36, y); y += 46; l = w; } else l += (l ? ' ' : '') + w; } x.fillText(l, 36, y); };
    if (inf) { x.fillStyle = '#ffb300'; caixa(x, 6, 6, 18, 368, 9); x.fill(); x.font = '700 58px system-ui, Arial'; x.fillStyle = '#fff'; x.fillText(`${+M.sel} · ${inf[0]}`, 36, 58); x.font = '600 34px system-ui, Arial'; x.fillStyle = '#ffd98a'; x.fillText(inf[1], 36, 112);
      quebra(inf[2] + (M.sel === '23' || M.sel === '22' ? ` Na bancada agora: ${M.fecho === 'Δ' ? 'fechado em triângulo.' : M.fecho === 'Y' ? 'fechado em estrela.' : 'sem fechamento.'}` : ''), 170, '500 36px system-ui, Arial', '#e6ebee', 5); }
    else { x.font = '700 54px system-ui, Arial'; x.fillStyle = '#fff'; x.fillText('Motor de indução trifásico · 28 peças', 36, 62); quebra(vivo, 140, '600 40px system-ui, Arial', '#9fd0ff', 2); quebra('Olhe para uma peça: aparecem o nome e para que ela serve. Os botões abaixo abrem, cortam e mostram o campo girante.', 250, '500 34px system-ui, Arial', '#cfd6dc', 3); }
    k.t.needsUpdate = true;
  }

  // ---------------------------------------------------------------- painel de informações (começa oculto) e etiquetas
  let assPainel = '', tPainel = 0, fps = 60, desarmadaAnt = false;
  function atualizaPainel(agora) {
    if (agora - tPainel < 180) return; tPainel = agora;
    const inv = banc.inv, r = banc.porTipo('rede'), mt = banc.porTipo('motor'), cf = banc.porTipo('cfw'), A = cena.salaArea(), P = inv.P, OPC = SIM.params.OPC;
    const rede = !r ? ['SEM REDE', '#55606b'] : r.st.desarmada ? ['BANCADA DESARMADA', '#c8281e'] : r.st.ligada ? ['REDE LIGADA', '#1c8a3a'] : ['REDE DESLIGADA', '#55606b'];
    const est = !inv.vivo ? ['INVERSOR APAGADO', '#55606b'] : inv.falhaCod ? [`FALHA F${String(inv.falhaCod).padStart(4, '0')}`, '#c8281e'] : P[47] ? [`CONFIG ${P[47]}`, '#c98a00'] : [String(OPC[6][inv.estado] || '').split(' ')[0].toUpperCase() || 'PRONTO', inv.estado === 1 ? '#1c8a3a' : '#0a5fb4'];
    const hz = br(inv.vivo ? Math.abs(inv.fOut) : 0, 1), amp = br(banc.iLinha, 1), rpm = br(banc.motor.rpm, 0);
    if (r && r.st.desarmada && !desarmadaAnt && modo) dicaNaFrente('A proteção desarmou: ' + (banc.erros[0] || 'confira a ligação'), 12, '#c8281e'); desarmadaAnt = !!(r && r.st.desarmada);
    // etiquetas presas à cena
    const vis = comEtiquetas && !!modo;
    tgMotor.s.visible = vis && !!mt && !cena.motor.estado().on; if (mt) { tgMotor.s.position.set(mt.x - 0.02, A.mesa + 0.045, mt.y + 0.19); tgMotor.por(`${mt.id} · ${rpm} rpm · ${amp} A`, Math.abs(banc.motor.rpm) > 5 ? '#1c8a3a' : '#55606b'); }
    tgInv.s.visible = vis && !!cf; if (cf) { tgInv.s.position.set(cf.x, A.mesa + cf.y + 0.295, 0.04); tgInv.por(`${cf.id} · ${est[0]} · ${hz} Hz`, est[1]); }
    if (bipe) bipe.gain.value = modo && cfg.som && banc.leitura.bip ? 0.05 : 0;
    let msg = '', corMsg = '#ffd76a';
    if (tq() - tToast < 2800) { msg = toast; corMsg = '#9fd0ff'; } else if (r && r.st.desarmada && banc.erros.length) { msg = banc.erros[0]; corMsg = '#ff9d94'; } else if (banc.avisos.length) msg = banc.avisos[0];
    else if (demo) msg = 'Bancada de demonstração: sem ligação com a tela do PC.';
    painel.visible = comPainel && !!modo; const ass = [rede[0], est[0], hz, amp, rpm, banc.leitura.txt, banc.leitura.un, msg, inv.loc, pontoLivre ? '' : pontoAt, comPainel].join('~'); if (ass === assPainel || !painel.visible) return; assPainel = ass;
    const x = g2; x.clearRect(0, 0, 1024, 600); x.fillStyle = 'rgba(12,16,20,.9)'; caixa(x, 6, 6, 1012, 588, 26); x.fill(); x.textBaseline = 'middle'; x.textAlign = 'left';
    let cx = 30; const chip = (t, cor) => { x.font = '700 40px system-ui, Arial'; const w = x.measureText(t).width + 34; x.fillStyle = cor; caixa(x, cx, 26, w, 66, 12); x.fill(); x.fillStyle = '#fff'; x.fillText(t, cx + 17, 61); cx += w + 12; };
    chip(rede[0], rede[1]); chip(est[0], est[1]); if (inv.vivo) chip(inv.loc ? 'LOC' : 'REM', '#3a444e');
    const linha = (y, t, cor = '#fff', fonte = '600 46px system-ui, Arial') => { x.font = fonte; x.fillStyle = cor; let t2 = String(t); while (x.measureText(t2).width > 960 && t2.length > 8) t2 = t2.slice(0, -2); x.fillText(t2 === String(t) ? t2 : t2 + '…', 32, y); };
    linha(152, `Saída do inversor: ${hz} Hz · ${amp} A`); linha(222, `Motor: ${rpm} rpm${banc.alim.lig ? ' · fechado em ' + banc.alim.lig : ''}`, '#d5dde2');
    linha(292, `Multímetro: ${banc.leitura.txt || '----'} ${banc.leitura.un || ''}`, '#9fd0ff'); linha(362, `Referência (P0121): ${br(P[121], 1)} Hz`, '#d5dde2', '500 42px system-ui, Arial');
    if (msg) { x.font = '600 36px system-ui, Arial'; x.fillStyle = corMsg; const pal = msg.split(' '); let l1 = '', l2 = ''; for (const w of pal) { if (!l2 && x.measureText(l1 + ' ' + w).width < 950) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } x.fillText(l1, 32, 452); while (x.measureText(l2).width > 950) l2 = l2.slice(0, -4) + '…'; x.fillText(l2, 32, 496); }
    x.font = '500 26px system-ui, Arial'; x.fillStyle = '#7f8c98'; x.fillText(`${pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome} · ${cfg.comando === 'olhar' ? 'comando pelo olhar' : 'comando pelo controle'}`, 32, 570);
    texPainel.needsUpdate = true;
  }

  // ---- espelho: manda para o simulador onde a cabeça está e para onde olha, para a tela do PC mostrar a mesma vista
  const vPose = new V3(), qPose = new T.Quaternion(); let tPose = 0, poseIndo = false;
  function mandaPose(t, fim) {
    if (!fim && (!modo || poseIndo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vPose); cabeca.getWorldQuaternion(qPose); const a3 = (v) => Math.round(v * 1000) / 1000;
    const d = fim ? { id: meuId, fim: true } : { id: meuId, p: vPose.toArray().map(a3), q: qPose.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: modo === 'vr' ? camE.fov : camMono.fov, modo, ponto: pontoLivre ? 'Andando livre' : PONTOS[pontoAt].nome, comando: cfg.comando, painel: comPainel, menu: menu.on, andando };
    poseIndo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { poseIndo = false; });
  }

  // ---------------------------------------------------------------- um quadro
  let seguindoPainel = false;
  function quadro(dt, t) {
    renderer.getSize(tam); const chave = tam.x + 'x' + tam.y + modo + cfg.lentes + cfg.fov; if (chave !== tamAnt) { tamAnt = chave; ajustaCameras(); }
    fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
    if (temGiro) cabeca.quaternion.slerp(qGiro, 0.55); else cabeca.quaternion.setFromEuler(eul.set(olharPitch, olharYaw, 0, 'YXZ'));
    const c = andar(dt); rig.updateMatrixWorld(true);
    // painel: acompanha o corpo e só "corre atrás" do olhar quando a cabeça vira bastante
    gPainel.position.y = cabeca.position.y; const d = difAng(olhar().yaw + LADO_PAINEL, gPainel.rotation.y); if (Math.abs(d) > 1.25) seguindoPainel = true; if (seguindoPainel) { gPainel.rotation.y += d * Math.min(1, 4 * dt); if (Math.abs(d) < 0.04) seguindoPainel = false; }
    atualizaPainel(t); menuDoOlhar(dt); miraQuadro(dt, t, !!c.gat); ajusteQuadro(t); motorQuadroVR(t);
    tgDica.s.visible = !!modo && tq() < tDicaFim; mandaPose(tq());
    if (modo && cfg.comando === 'controle' && !avisouCtl && !ultCtl && tq() - tEntrou > 25000) { avisouCtl = true; dicaNaFrente('O controle não deu sinal. Toque na tela, saia e escolha "Pelo olhar".', 12); }
    // olhando para a frente o painel fica quase apagado (não atrapalha a bancada); ao virar a cabeça para ele, acende
    painel.material.opacity = lim((0.72 - Math.abs(difAng(olhar().yaw, gPainel.rotation.y))) / 0.25, 0.12, 1);
    veuOp = Math.max(0, veuOp - 3.2 * dt); veu.material.opacity = veuOp; veu.visible = veuOp > 0.01;
    // desenho: no óculos, uma metade da tela para cada olho (a sombra é calculada uma vez só)
    if (semDesenho) return;
    const w = tam.x, h = tam.y;
    if (modo === 'vr') {
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.setScissorTest(true);
      renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(mundo3, camE);
      renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(mundo3, camD);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
    } else { renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); renderer.render(mundo3, camMono); }
  }
  let ult = performance.now(), acum = 0, parado = false, semDesenho = false;
  function passo(dt, agora) {
    agoraQ = agora;
    acum += dt; let n = 0; while (acum >= 0.002 && n < 140) { banc.passo(0.002); acum -= 0.002; n++; } if (n >= 140) acum = 0;      // celular lento: a simulação continua em tempo real até ~4 quadros/s
    if (eco) eco.quadro();
    cena.atualiza(dt); quadro(dt, agora);
  }
  function laco(agora) { const dt = Math.min(0.25, Math.max(0, (agora - ult) / 1000)); ult = agora; if (!parado) passo(dt, agora); requestAnimationFrame(laco); }

  // ---------------------------------------------------------------- a bancada do PC: carregar a montagem e trocar comandos
  function carrega(pub) {
    soltaPreso(); fechaPainel(); aj.g.visible = false; aj.u = null; if (cena.motor.estado().on) { mb.g.visible = false; mb.cartao.m.visible = false; cena.motor.set({ on: false, alvo: 0, vr: null, sel: null, corte: false }); }
    SIM.carregaPublicacao(banc, pub); if (eco) eco.ligaInversor(); sigAtual = pub.sig; demo = false;
    cena.tamanhoPainel(banc.painel); cena.reconstruir(); cena.sala(true); tCmds = -1e9; refazPontos();
    banc.avanca(2.4); if (eco && pub.h) eco.poeHmi(pub.h);            // o inversor daqui já nasce energizado e pronto, como estava no PC
    const era = carregada; carregada = true; st('#stSim', 'ok', `Sua bancada do PC está aqui: ${banc.comps.length} componentes e ${banc.fios.length} fios`); $('#btEntrar').disabled = $('#btMono').disabled = false;
    if (modo) { if (!pontoLivre) irPonto(pontoAt, true); if (era) fala('A montagem mudou na tela do PC: bancada nova recebida', 5); } else irPonto(0, true);
  }
  function carregaDemo(motivo) {
    if (carregada) return; demo = true; carregada = true; banc.montagem('pot'); cena.reconstruir(); tCmds = -1e9; refazPontos(); irPonto(0, true);
    st('#stSim', SALA ? 'erro' : 'esp', motivo); $('#btEntrar').disabled = $('#btMono').disabled = false;
  }
  let eco = null;
  if (SALA) {
    eco = SIM.vrEco({ banc, lado: 'vr', sala: SALA, id: meuId,
      tecla: (nome, ap) => { const c = banc.porTipo('cfw'); if (c) cena.acionar({ id: c.id, tipo: 'tecla', tecla: nome }, ap); },
      aoEstado: (pub) => { if (!pub || !pub.b || !pub.sig) return; if (!carregada || demo || pub.sig !== sigAtual || (pub.para === meuId && !modo)) carrega(pub); },
      aoLigar: (on) => { if (on && !modo) eco.envia({ pede: 1 }); if (!on && !carregada) st('#stSim', 'erro', 'Sem ligação com o simulador: confira se o celular está no mesmo Wi-Fi do PC'); },
    });
    eco.liga();
    setTimeout(() => carregaDemo('A tela do PC não respondeu. Abra de novo o botão Realidade virtual no PC e leia o QR Code. Por enquanto: bancada de demonstração.'), 6000);
  } else carregaDemo('Sem o código da bancada (abra pelo QR Code da tela do PC). Bancada de demonstração: gira/para em K1 e potenciômetro.');

  // ---------------------------------------------------------------- tela de preparo, entrar e sair
  function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
  if (!g.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)');
  else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar, setas (ou W A S D) para andar, clique ou Enter para acionar');
  st('#stCena', 'ok', 'Laboratório 3D carregado');
  const campos = [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm'], ['#cFov', 'fov', '#oFov', (v) => v + '°'], ['#cAlt', 'altura', '#oAlt', (v) => br(v, 2) + ' m'], ['#cTempo', 'tempo', '#oTempo', (v) => br(v, 1) + ' s']];
  for (const [sel, k, out, fmt] of campos) { const e = $(sel); e.value = k === 'fov' ? (cfg.fov || fovAuto()) : cfg[k]; $(out).textContent = fmt(e.value);
    e.addEventListener('input', () => { cfg[k] = Number(e.value); $(out).textContent = fmt(e.value); if (k === 'altura') cabeca.position.y = cfg.altura; guardar(); }); }
  for (const [sel, k] of [['#cLeve', 'leve'], ['#cIcade', 'icade'], ['#cSom', 'som'], ['#cPainel', 'painel'], ['#cEtiq', 'etiquetas'], ['#cEscuro', 'escuro'], ['#cCartao', 'cartao']]) { const e = $(sel); e.checked = !!cfg[k]; e.addEventListener('change', () => { cfg[k] = e.checked; guardar(); if (k === 'leve') location.reload(); if (k === 'painel') { comPainel = e.checked; assPainel = ''; } if (k === 'etiquetas') comEtiquetas = e.checked; }); }
  function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; }
  for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }); mostraComando();
  g.addEventListener('pagehide', () => { if (modo) { soltaPreso(); mandaPose(0, true); } });
  let trava = null, tinhaTelaCheia = false, tBarra = 0;
  async function travaTela() { try { if (navigator.wakeLock) trava = await navigator.wakeLock.request('screen'); } catch (e) { /* o aparelho não deixa */ } }
  document.addEventListener('visibilitychange', () => { if (modo && document.visibilityState === 'visible') travaTela(); if (document.visibilityState !== 'visible') soltaPreso(); });
  async function entrar(m) {
    // iPhone: o giroscópio precisa de permissão, pedida no toque do botão
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') st('#stGiro', 'erro', 'Giroscópio negado: sem ele a cena não acompanha a cabeça'); } } catch (e) { /* sem giroscópio */ }
    ligaSom(); modo = m; $('#preparo').hidden = true; recentrarNoGiro = true; pontoLivre = false;
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); tinhaTelaCheia = true; } catch (e) { tinhaTelaCheia = false; }
    try { if (m === 'vr' && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* iPhone não trava: aparece o aviso de deitar o celular */ }
    travaTela(); irPonto(pontoAt, true); dicaEntrada(); tEntrou = tq(); avisouCtl = false; tTrava = tq() + 1500;
  }
  function sair() {
    if (!modo) return; soltaPreso(); fechaPainel(); if (cena.motor.estado().on) fechaMotor(); modo = null; tinhaTelaCheia = false; mandaPose(0, true); $('#preparo').hidden = false; $('#barraVR').hidden = true; if (bipe) bipe.gain.value = 0;
    painel.visible = false; mira.visible = false; tgAlvo.s.visible = false; tgMotor.s.visible = false; tgInv.s.visible = false;
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* já saiu */ }
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* não travou */ }
    try { if (trava) trava.release(); } catch (e) { /* já soltou */ } trava = null;
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modo && tinhaTelaCheia) sair(); });
  function mostraBarra() { $('#barraVR').hidden = false; tBarra = tq(); setTimeout(() => { if (tq() - tBarra > 3800) $('#barraVR').hidden = true; }, 4000); }
  $('#btEntrar').onclick = () => entrar('vr'); $('#btMono').onclick = () => entrar('mono');
  $('#btSair').onclick = sair; $('#btRecentrar').onclick = () => { acao('recentrar'); $('#barraVR').hidden = true; }; $('#btProximo').onclick = () => { acao('ponto'); mostraBarra(); };
  setInterval(() => { $('#avisoDeitar').hidden = !(modo === 'vr' && CELULAR && innerHeight > innerWidth); }, 500);
  refazPontos(); irPonto(0, true); requestAnimationFrame(laco);

  let tFalso = performance.now();
})(typeof globalThis !== 'undefined' ? globalThis : this);
