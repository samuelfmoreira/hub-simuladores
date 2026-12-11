// KUKA smartPAD: teclas físicas + interface smartHMI (KSS 8.3).
// A tela é redesenhada por regiões e só quando o HTML daquela região muda (campos de formulário não perdem o foco).
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (v, d = 2) => Number(v).toFixed(d);
const IC = {
  robo: '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 22h10v-3H4zm3-3l2-9 8-4 5 4-2 3-3-2-4 2-1 6z" fill="#fff"/><circle cx="9" cy="10" r="2" fill="#e0661a"/></svg>',
  roboEsc: '<svg width="30" height="30" viewBox="0 0 26 26"><path d="M4 22h10v-3H4zm3-3l2-9 8-4 5 4-2 3-3-2-4 2-1 6z" fill="#e0661a"/><circle cx="9" cy="10" r="2" fill="#333"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1l9 6-9 6z" fill="#1d9a3a"/></svg>',
  mao: '<svg width="14" height="15" viewBox="0 0 14 15"><path d="M4 14c-2-2-3-4-3-6l2-.5 1 2V2.5a1 1 0 012 0V6h1V1.5a1 1 0 012 0V6h1V3a1 1 0 012 0v6c0 2-1 4-2 5z" fill="#444"/></svg>',
  go: '<svg width="26" height="22" viewBox="0 0 26 22"><path d="M2 5h9M2 11h13M2 17h9" stroke="#333" stroke-width="2.2"/><path d="M15 4l8 7-8 7z" fill="#1d9a3a"/></svg>',
  mstep: '<svg width="26" height="22" viewBox="0 0 26 22"><path d="M2 11h11" stroke="#333" stroke-width="2.2"/><path d="M11 4l8 7-8 7z" fill="#d18b00"/><path d="M22 3v16" stroke="#333" stroke-width="2.6"/></svg>',
  istep: '<svg width="26" height="22" viewBox="0 0 26 22"><path d="M2 6h6M2 11h6M2 16h6" stroke="#333" stroke-width="2"/><path d="M11 4l8 7-8 7z" fill="#2676d9"/><path d="M22 3v16" stroke="#333" stroke-width="2.6"/></svg>',
  inc: '<svg width="24" height="16" viewBox="0 0 24 16"><path d="M2 12h20M4 8v8M12 8v8M20 8v8" stroke="#333" stroke-width="1.6"/><path d="M4 4h16M16 1l4 3-4 3" stroke="#e0661a" stroke-width="1.6" fill="none"/></svg>',
};
const TXT_TIPO = { ack: '✕', status: '!', info: 'i', wait: '…' };
const SC_NOME = { eixos: 'Axes', world: 'World', base: 'Base', tool: 'Tool' };
const INCS = [[0, 'Continuous'], [100, '100 mm / 10°'], [10, '10 mm / 3°'], [1, '1 mm / 1°'], [0.1, '0.1 mm / 0.005°']];
const RUN = { GO: ['Go', '#GO', IC.go], MSTEP: ['Motion', '#MSTEP', IC.mstep], ISTEP: ['Single Step', '#ISTEP', IC.istep] };
// teclas de estado desta célula (como o integrador configuraria com GripperTech / UserTech): saída, rótulo
const TECLAS_EST = { treinamento: [[3, 'Aplic.', 'Aplicador']], pickplace: [[1, 'Garra', 'Garra'], [2, 'Esteira', 'Esteira']], paletizacao: [[1, 'Garra', 'Garra'], [2, 'Esteira', 'Esteira']], caixas: [[9, 'Vácuo', 'Vácuo das ventosas'], [2, 'Esteira', 'Esteira de roletes']], maquina: [[1, 'Garra', 'Garra'], [4, 'Porta', 'Porta da máquina'], [5, 'Morsa', 'Morsa']] };

export function criarSmartPad(host, api) {
  let R = null, L = null;                                 // estado rápido e lento vindos do núcleo
  const ui = { vista: 'nav', pop: null, cur: 0, navSel: null, form: null, posCart: true, ioAba: 'IN', ioPag: 0, ioSel: 1, dlg: null, caminho: [], msgAb: false, ultMov: 'ptp', cal: null, dados: null, senha: '', grupoSel: 'User', seguir: true };
  const cmd = (c) => api.cmd(c);

  // ---------------------------------------------------------------- esqueleto do aparelho
  const jogY = (i) => 281 + 62 * i, estY = (i) => 293 + 72 * i;
  let hw = '<div class="sp-corpo"><div class="sp-borracha e"></div><div class="sp-borracha d"></div><div class="sp-logo">KUKA</div><div class="sp-modelo">smartPAD</div>';
  hw += '<button class="sp-desc" data-hw="desc" title="1 · Botão para desconectar o smartPAD"></button>';
  hw += '<button class="sp-chave" data-hw="chave" title="2 · Chave do gerenciador de conexão: gire para trocar o modo de operação"><i></i></button><div class="sp-legenda" style="left:838px;top:98px;width:130px">MODO (chave)</div>';
  hw += '<button class="sp-emerg" data-hw="emerg" title="3 · Parada de emergência (trava ao apertar)"><i></i></button>';
  hw += '<div class="sp-moldura"></div><div class="sp-tela" id="spTela"><div class="hmi" id="hmi"><div class="h-status" id="hStatus"></div><div class="h-msg" id="hMsg"></div><div class="h-esq" id="hEsq"></div><div class="h-main" id="hMain"></div><div class="h-dir" id="hDir"></div><div class="h-soft" id="hSoft"></div><div class="h-pop" id="hPop"></div><div class="h-tecl" id="hTecl"></div></div></div>';
  hw += '<button class="tecla est" style="left:86px;top:150px" data-hw="teclado" title="13 · Tecla do teclado"><svg width="26" height="16" viewBox="0 0 26 16"><rect x="1" y="1" width="24" height="14" rx="2" fill="none" stroke="#333" stroke-width="1.6"/><path d="M5 5h2M9 5h2M13 5h2M17 5h2M6 11h14" stroke="#333" stroke-width="1.6"/></svg></button>';
  for (let i = 0; i < 4; i++) hw += `<button class="tecla est" style="left:58px;top:${estY(i)}px;width:50px" data-est="${i}" data-v="0" title="9 · Tecla de estado ${i + 1} (−)">−</button><button class="tecla est" style="left:114px;top:${estY(i)}px;width:50px" data-est="${i}" data-v="1" title="9 · Tecla de estado ${i + 1} (+)">+</button>`;
  hw += '<button class="tecla red stop" style="left:72px;top:612px" data-hw="stop" title="12 · STOP: para o programa"><svg width="26" height="26"><rect x="3" y="3" width="20" height="20" rx="2" fill="#d42a22"/></svg><small>STOP</small></button>';
  hw += '<button class="tecla red" style="left:72px;top:706px" data-seg="startTras" title="11 · Start para trás: volta um movimento por vez"><svg width="30" height="26"><path d="M24 3L8 13l16 10z" fill="#3b4246"/><path d="M6 3v20" stroke="#3b4246" stroke-width="3"/></svg><small>START ◄</small></button>';
  hw += '<button class="tecla red start" style="left:72px;top:800px" data-seg="start" title="10 · Start: inicia o programa (em T1/T2, segure)"><svg width="30" height="26"><path d="M6 3l18 10L6 23z" fill="#1d9a3a"/></svg><small>START</small></button>';
  for (let i = 0; i < 6; i++) hw += `<button class="tecla jog" style="left:822px;top:${jogY(i)}px" data-jog="${i}" data-dir="-1" title="5 · Tecla de jog −">−</button><button class="tecla jog" style="left:886px;top:${jogY(i)}px" data-jog="${i}" data-dir="1" title="5 · Tecla de jog +">+</button>`;
  hw += '<button class="tecla jog" style="left:822px;top:670px" data-ov="pov" data-d="-1" title="6 · Override de programa (POV) −">−</button><button class="tecla jog" style="left:886px;top:670px" data-ov="pov" data-d="1" title="6 · Override de programa (POV) +">+</button>';
  hw += '<button class="tecla jog" style="left:822px;top:730px" data-ov="hov" data-d="-1" title="7 · Override manual (HOV) −">−</button><button class="tecla jog" style="left:886px;top:730px" data-ov="hov" data-d="1" title="7 · Override manual (HOV) +">+</button>';
  hw += '<div class="sp-legenda" style="left:948px;top:682px;width:70px">POV<br>programa</div><div class="sp-legenda" style="left:948px;top:742px;width:70px">HOV<br>manual</div>';
  hw += '<div class="sp-mouse" data-hw="mouse" title="4 · Space Mouse: arraste para mover o TCP em X/Y"><i></i></div><div class="sp-legenda" style="left:950px;top:214px;width:150px">SPACE MOUSE (6D)</div>';
  hw += '<div class="sp-mz" style="top:400px;left:956px;width:138px"><button data-mz="-1" title="Space Mouse: empurrar (Z −)">Z −</button><button data-mz="1" title="Space Mouse: puxar (Z +)">Z +</button></div>';
  hw += `<button class="tecla red" style="left:992px;top:800px" data-hw="menu" title="8 · Tecla do menu principal">${IC.roboEsc}<small>MENU</small></button>`;
  hw += '</div>';
  hw += '<div class="sp-tras"><div class="t">Parte de trás do smartPAD<small>botão de habilitação de 3 posições e Start verde</small></div><div class="sp-hab"><button data-hab="0">Solto<small>sem acionamentos</small></button><button data-hab="1">Meio<small>habilitado (clique trava)</small></button><button data-hab="2">Pânico<small>apertado até o fundo</small></button></div><button class="tecla start" data-seg="start" title="Start verde da parte de trás">' + IC.play + ' Start</button><div class="t" style="width:auto;flex:1"><small id="spTrasDica">No aparelho real você segura o botão o tempo todo; aqui um clique em "Meio" mantém apertado e outro clique solta.</small></div></div>';
  host.innerHTML = hw;
  const $ = (s) => host.querySelector(s), tela = $('#hmi');

  // ---------------------------------------------------------------- teclas físicas
  let vivo = null; const segurando = new Set();
  function manter(on) { if (on && !vivo) vivo = setInterval(() => cmd({ tipo: 'jogVivo' }), 150); if (!on && !segurando.size && vivo) { clearInterval(vivo); vivo = null; } }
  function segurar(el, aoApertar, aoSoltar) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { /* sem ponteiro real */ } el.classList.add('press'); segurando.add(el); aoApertar(); manter(true); });
    const solta = () => { if (!segurando.has(el)) return; segurando.delete(el); el.classList.remove('press'); aoSoltar(); manter(false); };
    el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta); el.addEventListener('lostpointercapture', solta);
  }
  host.querySelectorAll('[data-jog]').forEach((b) => segurar(b, () => cmd({ tipo: 'jog', i: +b.dataset.jog, dir: +b.dataset.dir }), () => cmd({ tipo: 'jog', i: +b.dataset.jog, dir: 0 })));
  host.querySelectorAll('[data-seg]').forEach((b) => segurar(b, () => cmd({ tipo: b.dataset.seg, on: true }), () => cmd({ tipo: b.dataset.seg, on: false })));
  host.querySelectorAll('[data-mz]').forEach((b) => segurar(b, () => cmd({ tipo: 'mouse', v: [0, 0, +b.dataset.mz * 0.8], w: [0, 0, 0] }), () => cmd({ tipo: 'mouse', v: null })));
  host.querySelectorAll('[data-ov]').forEach((b) => b.addEventListener('click', () => cmd({ tipo: b.dataset.ov, delta: +b.dataset.d })));
  host.querySelectorAll('[data-est]').forEach((b) => b.addEventListener('click', () => { const t = (TECLAS_EST[L && L.cenario.id] || [])[+b.dataset.est]; if (t) cmd({ tipo: 'saida', n: t[0], v: b.dataset.v === '1' }); }));
  host.querySelectorAll('[data-hab]').forEach((b) => {
    if (b.dataset.hab === '2') segurar(b, () => cmd({ tipo: 'habil', pos: 2 }), () => cmd({ tipo: 'habil', pos: 0 }));
    else b.addEventListener('click', () => cmd({ tipo: 'habil', pos: b.dataset.hab === '1' && R && R.habil !== 1 ? 1 : 0 }));
  });
  $('[data-hw="stop"]').addEventListener('click', () => cmd({ tipo: 'stop' }));
  $('[data-hw="emerg"]').addEventListener('click', () => cmd({ tipo: 'emerg', on: !(R && R.emerg) }));
  $('[data-hw="chave"]').addEventListener('click', () => cmd({ tipo: 'chave', on: !(R && R.chave) }));
  $('[data-hw="menu"]').addEventListener('click', () => { ui.pop = ui.pop === 'menu' ? null : 'menu'; ui.caminho = []; desenhar(); });
  $('[data-hw="teclado"]').addEventListener('click', () => { const el = tela.querySelector('input[data-k]'); if (el) el.focus(); });
  $('[data-hw="desc"]').addEventListener('click', () => api.dica('Desconectar o smartPAD (troca a quente) não está simulado.'));
  // Space Mouse: arrastar = translação em X/Y do sistema escolhido
  const mouse = $('[data-hw="mouse"]'), pino = mouse.querySelector('i'); let mAt = null, mTimer = null;
  mouse.addEventListener('pointerdown', (e) => { e.preventDefault(); try { mouse.setPointerCapture(e.pointerId); } catch (_) { /* */ } mAt = { x: e.clientX, y: e.clientY, v: [0, 0, 0] }; mTimer = setInterval(() => cmd({ tipo: 'mouse', v: mAt.v, w: [0, 0, 0] }), 120); });
  mouse.addEventListener('pointermove', (e) => { if (!mAt) return; const k = host.getBoundingClientRect().width / 1120 || 1; let dx = (e.clientX - mAt.x) / (45 * k), dy = (e.clientY - mAt.y) / (45 * k); const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n; } pino.style.transform = `translate(${dx * 26}px, ${dy * 26}px)`; mAt.v = [-dy, -dx, 0]; });
  const mSolta = () => { if (!mAt) return; mAt = null; clearInterval(mTimer); pino.style.transform = ''; cmd({ tipo: 'mouse', v: null }); };
  mouse.addEventListener('pointerup', mSolta); mouse.addEventListener('pointercancel', mSolta); mouse.addEventListener('lostpointercapture', mSolta);

  // ---------------------------------------------------------------- regiões da smartHMI
  const ult = {};
  function por(id, html) { if (ult[id] === html) return false; ult[id] = html; $('#' + id).innerHTML = html; return true; }
  const edProg = () => (L && L.ed ? L.ed : null);
  const selecionado = () => !!(L && L.sel);

  function htmlStatus() {
    const corR = { nenhum: 'c-cinza', pronto: 'c-amar', rodando: 'c-verde', parado: 'c-verm', fim: 'c-preto' }[R.R];
    const run = RUN[L.runMode], inc = INCS.find((x) => x[0] === L.jog.inc);
    return `<button class="menu" data-a="pop" data-p="menu" title="Menu principal">${IC.robo}</button>
      <div class="nome"><b>${esc(L.robo.modelo)}</b><span>${L.sel ? esc(L.sel.nome) : (L.aberto ? esc(L.aberto) + ' (aberto)' : '&nbsp;')}</span></div>
      <button class="ind c-verde" data-a="dica" data-t="Interpretador Submit (SPS.SUB): verde = rodando em segundo plano." title="Interpretador Submit">S</button>
      <button class="ind ${R.drives ? 'c-verde' : 'c-cinza'}" data-a="pop" data-p="drives" title="Acionamentos: I = ligados, O = desligados">${R.drives ? 'I' : 'O'}</button>
      <button class="ind ${corR}" data-a="pop" data-p="interp" title="Interpretador do robô: cinza sem programa, amarelo no início, verde rodando, vermelho parado, preto no fim">R</button>
      <button class="modo" data-a="dica" data-t="Para trocar o modo de operação, gire a chave do gerenciador de conexão (em cima, à direita)." title="Modo de operação">${R.modo === 'EXT' ? 'AUT<br>EXT' : R.modo}</button>
      <button class="ov" data-a="pop" data-p="ov" title="Overrides: programa (POV) e manual (HOV)"><span>${IC.play}<br>${IC.mao}</span><span><b>${R.pov}</b><br><b>${R.hov}</b></span></button>
      <button class="run" data-a="pop" data-p="run" title="Modo de execução: ${run[0]} (${run[1]})">${run[2]}</button>
      <button class="tb" data-a="pop" data-p="toolbase" title="Ferramenta e base ativas (para o jog)"><span>T <b>${L.toolAt}</b></span><span>B <b>${L.baseAt}</b></span></button>
      <button class="inc" data-a="pop" data-p="inc" title="Jog incremental: ${inc[1]}">${IC.inc}<span>${L.jog.inc ? L.jog.inc + ' mm' : '∞'}</span></button>`;
  }
  function htmlMsg() {
    const n = { ack: 0, status: 0, info: 0, wait: 0 }; for (const m of L.msgs) n[m.tipo]++;
    const u = L.msgs[L.msgs.length - 1], conf = L.msgs.some((m) => m.tipo === 'ack' || m.tipo === 'info');
    const linha = u ? `<span class="mi ${u.tipo}">${TXT_TIPO[u.tipo]}</span><span class="linhas"><small>${hora(u.t)} &nbsp; ${u.num ? 'KSS' + String(u.num).padStart(5, '0') : ''}</small><b>${esc(u.texto)}</b></span>` : '<span class="linhas"><small>&nbsp;</small><b style="font-weight:400;color:#7f8990">No messages</b></span>';
    return `<button class="cont" data-a="msgs" title="Contador de mensagens: toque para ver todas">${['ack', 'status', 'info', 'wait'].map((t) => `<span><i class="mi p ${t}">${TXT_TIPO[t]}</i>${n[t]}</span>`).join('')}</button>
      <button class="txt" data-a="msgs" title="Janela de mensagens: toque para ver todas">${linha}</button>
      <div class="oks">${conf ? '<button data-a="ok" title="Confirma a mensagem mostrada">OK</button><button data-a="allok" title="Confirma todas as mensagens confirmáveis">All OK</button>' : ''}</div>`;
  }
  const hora = (t) => { const s = Math.floor(t); return `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function htmlEsq() {
    const t = TECLAS_EST[L.cenario.id] || []; let h = '';
    for (let i = 0; i < 4; i++) { const k = t[i]; h += `<div class="sk ${k && R.OUT[k[0] - 1] ? 'on' : ''}" style="top:${6 + 72 * i}px" title="${k ? 'Tecla de estado: ' + k[2] + ' ($OUT[' + k[0] + ']); − desliga, + liga (com habilitação)' : 'Tecla de estado sem função'}">${k ? `<b>${R.OUT[k[0] - 1] ? '●' : '○'}</b>${k[1]}` : ''}</div>`; }
    return h;
  }
  function htmlDir() {
    const cart = L.jog.sc !== 'eixos', nomes = cart ? ['X', 'Y', 'Z', 'A', 'B', 'C'] : ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'], ativo = R.modo === 'T1';
    let h = `<button style="top:4px;height:44px" data-a="pop" data-p="mousesc" title="Sistema de coordenadas do Space Mouse"><b>${SC_NOME[L.jog.scMouse]}</b>mouse</button>`;
    h += `<button style="top:54px;height:44px" data-a="pop" data-p="jogsc" title="Sistema de coordenadas das teclas de jog"><b>${SC_NOME[L.jog.sc]}</b>teclas</button>`;
    for (let i = 0; i < 6; i++) h += `<div class="eixo ${ativo ? '' : 'off'}" style="top:${116 + 62 * i}px">${nomes[i]}</div>`;
    h += `<button class="ovd" style="top:500px" data-a="pop" data-p="ov">${IC.play}<b>${R.pov}</b></button><button class="ovd" style="top:560px" data-a="pop" data-p="ov">${IC.mao}<b>${R.hov}</b></button>`;
    return h;
  }

  // ---------------------------------------------------------------- janelas da área principal
  const jan = (tit, corpo, sem) => `<div class="jan-tit"><span>${tit}</span><button data-a="fechar" title="Fecha a janela">✕</button></div><div class="jan-corpo ${sem ? 'sem' : ''}">${corpo}</div>`;
  function vMain() {
    if (ui.msgAb) return { html: jan('Messages', L.msgs.length ? `<table class="t"><tr><th style="width:34px"></th><th style="width:70px">Time</th><th style="width:86px">No.</th><th>Message</th></tr>${L.msgs.slice().reverse().map((m) => `<tr><td><span class="mi ${m.tipo}">${TXT_TIPO[m.tipo]}</span></td><td>${hora(m.t)}</td><td>${m.num ? 'KSS' + String(m.num).padStart(5, '0') : ''}</td><td style="white-space:normal">${esc(m.texto)}</td></tr>`).join('')}</table>` : '<p class="nota" style="padding:10px">No messages</p>', true), soft: [] };
    if (ui.vista === 'pos') return vPos(); if (ui.vista === 'io') return vIO(); if (ui.vista === 'grupo') return vGrupo(); if (ui.vista === 'cal') return vCal();
    if (ui.vista === 'dados') return vDados(); if (ui.vista === 'var') return vVar(); if (ui.vista === 'log') return vLog(); if (ui.vista === 'info') return vInfo();
    if (ui.vista === 'editor' && edProg()) return vEditor();
    return vNav();
  }
  function vNav() {
    const progs = L.progs; if (!ui.navSel || !progs.some((p) => p.nome === ui.navSel)) ui.navSel = progs.length ? progs[0].nome : null;
    const lst = progs.map((p) => `<tr class="${p.nome === ui.navSel ? 'sel' : ''}" data-a="navsel" data-n="${esc(p.nome)}"><td>${esc(p.nome)}</td><td style="width:44px">src</td><td>${esc(p.coment)}</td></tr>`).join('');
    const tem = !!ui.navSel;
    return { html: `<div class="jan-tit"><span>Navigator &nbsp;·&nbsp; KRC:\\R1\\Program</span><span style="font-weight:400;font-size:12px">Filter: Detail</span></div><div class="nav"><div class="arv"><div>▾ KUKA (KRC:\\)</div><div>&nbsp;&nbsp;▾ R1</div><div class="at">&nbsp;&nbsp;&nbsp;&nbsp;▸ Program</div><div>&nbsp;&nbsp;&nbsp;&nbsp;▸ System</div><div>&nbsp;&nbsp;▸ STEU</div></div><div class="lst"><table class="t"><tr><th>Name</th><th style="width:44px">Ext.</th><th>Comment</th></tr>${lst}</table></div></div>`,
      soft: [{ t: 'New', a: 'novo' }, { t: 'Select', a: 'select', d: !tem }, { t: 'Duplicate', a: 'dup', d: !tem }, { t: 'Archive', a: 'dica', x: 'Arquivar em pen drive (Archive) não está simulado.' }, { t: 'Delete', a: 'del', d: !tem }, { t: 'Open', a: 'open', d: !tem }, selecionado() ? { t: 'Program', a: 'irEditor' } : { t: 'Edit', a: 'dica', x: 'Menu Edit do navegador (renomear, filtro, imprimir) não está simulado.' }] };
  }
  function vEditor() {
    const p = edProg(), sel = selecionado(), erros = sel ? L.sel.erros : [];
    if (ui.cur >= p.linhas.length) ui.cur = p.linhas.length - 1;
    const linhas = p.linhas.map((l, i) => {
      const cl = ['ln', i === ui.cur ? 'cur' : '', l.t === 'coment' ? 'com' : '', l.t === 'ini' ? 'fold' : '', l.t === 'krl' ? 'krl' : '', erros.some((e) => e.linha === i) ? 'err' : ''].join(' ');
      const sub = ui.folds && l.fold ? l.fold.map((f) => `<div class="ln sub"><span class="num"></span><span class="pt"></span><span class="tx">${esc(f)}</span></div>`).join('') + (l.t === 'ini' ? '' : '<div class="ln sub"><span class="num"></span><span class="pt"></span><span class="tx fim">;ENDFOLD</span></div>') : '';
      return `<div class="${cl}${sub ? ' aberta' : ''}" data-a="cursor" data-i="${i}"><span class="num">${i + 1}</span><span class="pt"></span><span class="tx">${sub && l.t !== 'ini' ? ';FOLD ' : ''}${esc(l.txt) || ' '}</span></div>` + sub;
    }).join('');
    if (ui.verDat) return { html: `<div class="jan-tit"><span>Editor &nbsp;·&nbsp; /R1/${esc(p.nome)}.dat</span><span style="font-weight:400;font-size:12px">data list (read only)</span></div><div class="ed dat">${(p.dat || []).map((t, i) => `<div class="ln"><span class="num">${i + 1}</span><span class="pt"></span><span class="tx">${esc(t) || ' '}</span></div>`).join('')}</div>`,
      soft: [null, null, null, null, null, { t: 'Navigator', a: 'irNav' }, { t: '.src', a: 'verSrc' }] };
    const cab = ui.folds ? `<div class="ln sub"><span class="num"></span><span class="pt"></span><span class="tx def">DEF ${esc(p.nome)}( )</span></div>` : '';
    const tit = `<div class="jan-tit"><span>${sel ? 'Program' : 'Editor'} &nbsp;·&nbsp; /R1/${esc(p.nome)}.src</span><span style="font-weight:400;font-size:12px">${sel ? 'selected' : 'opened (cannot be started)'}</span></div>`;
    if (ui.form) return { html: tit + `<div class="ed" id="edLista">${cab}${linhas}</div>` + htmlForm(), soft: softForm() };
    return { html: tit + `<div class="ed" id="edLista">${cab}${linhas}</div>`,
      soft: [{ t: 'Commands', a: 'pop', p: 'cmds' }, { t: 'Motion', a: 'fNovo', x: ui.ultMov }, { t: 'Touch-Up', a: 'touch' }, { t: 'Change', a: 'change' }, sel ? { t: 'Block selection', a: 'bloco' } : null, { t: 'Navigator', a: 'irNav' }, { t: 'Edit', a: 'pop', p: 'edit' }] };
  }
  // ---- formulários inline
  const opts = (lista, at) => lista.map((o) => `<option value="${esc(o[0])}" ${String(o[0]) === String(at) ? 'selected' : ''}>${esc(o[1])}</option>`).join('');
  const optsTB = (arr, max) => { const o = []; for (let i = 0; i <= max; i++) if (i <= 2 || arr[i].nome || i === 3 || i === 4) o.push([i, `[${i}]${arr[i].nome ? ' ' + arr[i].nome : i === 0 ? (arr === L.tools ? ' flange' : ' WORLD') : ''}`]); return o; };
  const nomeSinal = (tipo, n) => { const s = L.es[tipo].find((x) => x.n === +n); return s ? s.nome : ''; };
  function htmlForm() {
    const f = ui.form, l = f.l, cont = `<select data-k="cont">${opts([['0', ''], ['1', 'CONT']], l.cont ? '1' : '0')}</select>`;
    const frames = `<span class="q"></span><span>Frames:</span> Tool <select data-k="tool">${opts(optsTB(L.tools, 16), l.tool)}</select> Base <select data-k="base">${opts(optsTB(L.bases, 32), l.base)}</select>`;
    const tipoSel = f.novo ? `<select data-k="t" data-re="1">${opts([['ptp', 'PTP'], ['lin', 'LIN'], ['circ', 'CIRC']], l.t)}</select>` : `<span class="rot">${l.t.toUpperCase()}</span>`;
    let h = '';
    if (l.t === 'ptp' || l.t === 'lin') h = `${tipoSel}<input class="c" data-k="p" data-tec="txt" placeholder="${f.novo ? 'P' + (edProg().np + 1) : ''}" ${f.novo ? '' : 'readonly'}>${cont} Vel= <input class="c" data-k="vel" data-tec="num"> ${l.t === 'ptp' ? '%' : 'm/s'} <input class="c" data-k="dat" data-tec="txt" placeholder="${l.t === 'ptp' ? 'PDAT' : 'CPDAT'}">${l.p === 'HOME' ? '' : frames}<span class="nota">${f.novo ? 'Cmd Ok grava a posição ATUAL do robô neste ponto.' : 'Para regravar a posição do ponto: Touch Up.'} Faixa de Vel: ${l.t === 'ptp' ? '1 a 100 %' : '0.001 a 2 m/s'}.</span>`;
    else if (l.t === 'circ') h = `${tipoSel}<input class="c" data-k="aux" data-tec="txt" placeholder="aux" ${f.novo ? '' : 'readonly'}><input class="c" data-k="p" data-tec="txt" placeholder="fim" ${f.novo ? '' : 'readonly'}>${cont} Vel= <input class="c" data-k="vel" data-tec="num"> m/s <input class="c" data-k="dat" data-tec="txt" placeholder="CPDAT">${frames}<span class="nota">${f.novo ? (f.auxPos ? 'Ponto auxiliar gravado. Leve o TCP ao ponto final e toque em Cmd Ok.' : 'Leve o TCP ao ponto AUXILIAR e toque em Teach Aux; depois leve ao ponto final e Cmd Ok.') : 'Teach Aux / Teach End regravam os pontos na posição atual.'}</span>`;
    else if (l.t === 'out' || l.t === 'pulse') h = `<span class="rot">${l.t === 'out' ? 'OUT' : 'PULSE'}</span><input class="c" data-k="n" data-tec="num" data-re="1" style="width:56px"> <span>'${esc(nomeSinal('OUT', l.n))}'</span> State= <select data-k="est">${opts([['1', 'TRUE'], ['0', 'FALSE']], l.est ? '1' : '0')}</select>${cont}${l.t === 'pulse' ? ' Time= <input class="c" data-k="tempo" data-tec="num"> sec' : ''}<span class="nota">Saída 1 a 4096 (nesta célula: 1 a 8).${l.t === 'pulse' ? ' Duração do pulso: 0.10 a 3.00 s.' : ''}</span>`;
    else if (l.t === 'wait') h = '<span class="rot">WAIT</span> Time= <input class="c" data-k="tempo" data-tec="num"> sec';
    else if (l.t === 'waitfor') h = `<span class="rot">WAIT FOR</span><select data-k="neg">${opts([['0', ''], ['1', 'NOT']], l.neg ? '1' : '0')}</select> ( <select data-k="sinal" data-re="1">${opts([['IN', 'IN'], ['OUT', 'OUT']], l.sinal)}</select><input class="c" data-k="n" data-tec="num" data-re="1" style="width:56px"> <span>'${esc(nomeSinal(l.sinal, l.n))}'</span> )${cont}`;
    else if (l.t === 'coment') h = '<span class="rot">;</span><input class="l" data-k="txt" data-tec="txt" style="width:420px">';
    else h = '<span class="rot">KRL</span><input class="l" data-k="txt" data-tec="txt" style="width:420px"><span class="nota">Linha de KRL (grupo Expert): DECL, atribuições, IF/ELSE/ENDIF, FOR/ENDFOR, WHILE, LOOP, WAIT SEC, WAIT FOR, PTP/LIN com variável, LIN_REL {Z 50}...</span>';
    return `<div class="ilf" id="ilf">${h}</div>`;
  }
  function softForm() {
    const f = ui.form, mov = ['ptp', 'lin', 'circ'].includes(f.l.t), s = [{ t: 'Cmd Abort', a: 'fAbort' }, null, null, null, null, null, { t: 'Cmd Ok', a: 'fOk' }];
    if (mov && !f.novo && f.l.p !== 'HOME') { if (f.l.t === 'circ') { s[2] = { t: 'Teach Aux', a: 'touch', x: 'aux' }; s[3] = { t: 'Teach End', a: 'touch', x: 'p' }; } else s[2] = { t: 'Touch Up', a: 'touch', x: 'p' }; }
    if (f.novo && f.l.t === 'circ') s[2] = { t: 'Teach Aux', a: 'teachAux' };
    return s;
  }
  function vPos() {
    const linhas = ui.posCart ? [['X', 'x', 'mm'], ['Y', 'y', 'mm'], ['Z', 'z', 'mm'], ['A', 'a', 'deg'], ['B', 'b', 'deg'], ['C', 'c', 'deg']] : [0, 1, 2, 3, 4, 5].map((i) => ['A' + (i + 1), i, 'deg']);
    return { html: jan(`Actual position &nbsp;·&nbsp; ${ui.posCart ? 'Cartesian' : 'Axis-specific'}`, `<table class="t"><tr><th>Name</th><th>Value</th><th style="width:70px">Unit</th></tr>${linhas.map((l) => `<tr><td>${l[0]}</td><td class="n" data-pos="${l[1]}">0</td><td>${l[2]}</td></tr>`).join('')}${ui.posCart ? '<tr><td>S (Status)</td><td class="n" data-pos="s">0</td><td></td></tr><tr><td>T (Turn)</td><td class="n" data-pos="tu">0</td><td></td></tr>' : ''}</table>
      <p class="nota" style="padding:0 10px">${ui.posCart ? `TCP do Tool[${L.toolAt}]${L.tools[L.toolAt].nome ? ' ' + esc(L.tools[L.toolAt].nome) : ''} em relação à Base[${L.baseAt}]${L.baseAt ? ' ' + esc(L.bases[L.baseAt].nome) : ' (WORLD)'}. A, B, C = giros em torno de Z, Y, X.` : 'Ângulo de cada eixo. Limites de software: ' + L.robo.lim.map((x, i) => `A${i + 1} ${x[0]}/${x[1]}`).join(' · ') + ' (graus).'}</p>`, true),
      soft: [{ t: ui.posCart ? 'Axis-specific' : 'Cartesian', a: 'posAlt' }] };
  }
  function vIO() {
    const out = ui.ioAba === 'OUT', lista = L.es[ui.ioAba], ini = ui.ioPag * 16 + 1; let tr = '';
    for (let n = ini; n < ini + 16; n++) { const s = lista.find((x) => x.n === n); tr += `<tr class="${n === ui.ioSel ? 'sel' : ''}" data-a="iosel" data-n="${n}"><td class="n" style="width:60px">${n}</td><td style="width:60px"><span class="bola" data-io="${n}"></span></td><td style="width:54px"></td><td>${s ? esc(s.nome) : (out ? 'Output' : 'Input')}</td></tr>`; }
    return { html: jan('Digital I/O', `<div class="btl" style="margin:6px 8px"><button class="${out ? '' : 'at'}" data-a="ioaba" data-x="IN">Inputs</button><button class="${out ? 'at' : ''}" data-a="ioaba" data-x="OUT">Outputs</button></div><table class="t"><tr><th style="width:60px">No.</th><th style="width:60px">Value</th><th style="width:54px">State</th><th>Name</th></tr>${tr}</table>`, true),
      soft: [{ t: '-100', a: 'iopag', x: -100 }, { t: '+100', a: 'iopag', x: 100 }, { t: '▲', a: 'iopag', x: -16 }, { t: '▼', a: 'iopag', x: 16 }, { t: 'Value', a: 'ioval', d: !out }, { t: 'Name', a: 'dica', x: 'Renomear sinais (Name) não está simulado: os nomes vêm da célula.' }, null] };
  }
  function vGrupo() {
    return { html: jan('User group', `<p>Current user group: <b>${L.grupo}</b></p><div class="btl">${['Operator', 'User', 'Expert'].map((g) => `<button class="${ui.grupoSel === g ? 'at' : ''}" data-a="gsel" data-x="${g}">${g}</button>`).join('')}</div>${ui.grupoSel === 'Expert' ? '<div class="campos"><span>Password</span><input type="password" data-u="senha" data-tec="txt"></div>' : ''}<p class="nota">Operator: só opera. User: programa com formulários inline. Expert: também digita linhas de KRL e usa Single Step. Senha de fábrica do KSS: <b>kuka</b>.</p>`), soft: [null, null, null, null, null, null, { t: 'Log on', a: 'glogon' }] };
  }
  function vCal() {
    const c = L.cal, m = ui.cal;
    if (!c) {
      const tool = m.metodo === 'xyz4', arr = tool ? L.tools : L.bases, max = tool ? 16 : 32, o = []; for (let i = 1; i <= max; i++) o.push([i, `[${i}] ${arr[i].nome || ''}`]);
      return { html: jan(tool ? 'Tool calibration · XYZ 4-Point' : 'Base calibration · 3-Point', `<div class="campos"><span>${tool ? 'Tool no.' : 'Base system no.'}</span><select data-u="calN">${opts(o, m.n)}</select><span>${tool ? 'Tool name' : 'Base name'}</span><input data-u="calNome" data-tec="txt" maxlength="24"></div>${tool ? '<p class="nota">A ferramenta montada na flange será medida e gravada em TOOL_DATA[n]. Monte o bico (cenário Bancada de treinamento) e use o pino de referência da mesa.</p>' : `<p>Reference tool: <b>Tool[${L.toolAt}] ${esc(L.tools[L.toolAt].nome)}</b></p><p class="nota">A base é medida com a ferramenta ATIVA (indicador Tool/Base). Use uma ferramenta já calibrada, por exemplo Tool[2] Bico.</p>`}`), soft: [null, null, null, null, null, { t: 'Back', a: 'fechar' }, { t: 'Continue', a: 'calIni' }] };
    }
    const tool = c.metodo === 'xyz4', passos = tool ? ['Direction 1', 'Direction 2', 'Direction 3', 'Direction 4'].map((d) => `Move the TCP to the reference point (${d}) and press Calibrate.`) : ['Move the TCP to the origin of the new base and press Calibrate.', 'Move the TCP to a point on the positive X axis and press Calibrate.', 'Move the TCP to a point in the XY plane with a positive Y value and press Calibrate.'];
    const feito = c.feitos >= passos.length;
    return { html: jan(`${tool ? 'Tool calibration · XYZ 4-Point' : 'Base calibration · 3-Point'} &nbsp;·&nbsp; [${c.n}] ${esc(c.nome)}`, `<ol class="passos">${passos.map((p, i) => `<li class="${i < c.feitos ? 'feito' : i === c.feitos ? 'agora' : ''}"><b>${i < c.feitos ? '✓' : i + 1}</b><span>${p}</span></li>`).join('')}</ol><p class="nota">${tool ? 'Encoste a ponta da ferramenta no pino de referência vindo de quatro orientações bem diferentes (gire A, B ou C pelo menos 10° entre uma e outra). ' : 'Origem, eixo X e plano XY estão marcados na placa (O, X, XY). '}Use o jog incremental para o ajuste fino; o rótulo na cena 3D mostra a distância que falta.</p>${feito ? '<p><b>All points measured.</b> Press Save.</p>' : ''}`),
      soft: [{ t: 'Calibrate', a: 'calPonto', d: feito }, null, null, null, null, { t: 'Cancel', a: 'calCancel' }, { t: 'Save', a: 'calSalvar', d: !feito }] };
  }
  function vDados() {
    const d = ui.dados, arr = d.tipo === 'tool' ? L.tools : L.bases, max = d.tipo === 'tool' ? 16 : 32, o = []; for (let i = 1; i <= max; i++) o.push([i, `[${i}] ${arr[i].nome || ''}`]);
    return { html: jan(d.tipo === 'tool' ? 'Tool · Numeric input' : 'Base · Numeric input', `<div class="campos"><span>${d.tipo === 'tool' ? 'Tool no.' : 'Base system no.'}</span><select data-u="dadosN" data-re="1">${opts(o, d.n)}</select><span>Name</span><input data-d="nome" data-tec="txt" maxlength="24">${['x', 'y', 'z'].map((k) => `<span>${k.toUpperCase()} [mm]</span><input data-d="${k}" data-tec="num">`).join('')}${['a', 'b', 'c'].map((k) => `<span>${k.toUpperCase()} [°]</span><input data-d="${k}" data-tec="num">`).join('')}</div><p class="nota">${d.tipo === 'tool' ? 'TCP em relação à flange.' : 'Base em relação a WORLD.'} A, B, C = giros em torno de Z, Y, X.</p>`), soft: [null, null, null, null, null, { t: 'Back', a: 'fechar' }, { t: 'Save', a: 'dadosSalvar' }] };
  }
  function vVar() {
    return { html: jan('Variable overview · Single', `<div class="campos"><span>Name</span><input data-v="nome" data-tec="txt"><span>Current value</span><input data-v="atual" readonly style="background:#e6eaed;font-family:ui-monospace,Consolas,monospace"><span>New value</span><input data-v="novo" data-tec="txt"></div><p class="nota">Exemplos: $POS_ACT, $AXIS_ACT, $IN[1], $OUT[1], $OV_PRO, $OV_JOG, $MODE_OP, $PRO_STATE1, $ACT_TOOL, XP1 e as variáveis do programa selecionado (i, alvo, alvo.Z). "Set value" só no grupo Expert.</p>`), soft: [{ t: 'Refresh', a: 'varLer' }, null, null, null, null, null, { t: 'Set value', a: 'varSet' }] };
  }
  function lerVar() { cmd({ tipo: 'var.ler', nome: ui.vr.nome }).then((r) => { ui.vr.atual = r.ok ? r.valor : '—'; const el = tela.querySelector('[data-v="atual"]'); if (el) el.value = ui.vr.atual; }); }
  setInterval(() => { if (ui.vista === 'var' && !ui.msgAb && ui.vr && tela.querySelector('[data-v="atual"]')) lerVar(); }, 700);
  function vLog() { return { html: jan('Logbook', `<table class="t"><tr><th style="width:34px"></th><th style="width:70px">Time</th><th style="width:86px">No.</th><th>Message</th></tr>${L.logbook.slice().reverse().map((m) => `<tr><td><span class="mi ${m.tipo}">${TXT_TIPO[m.tipo]}</span></td><td>${hora(m.t)}</td><td>${m.num ? 'KSS' + String(m.num).padStart(5, '0') : ''}</td><td style="white-space:normal">${esc(m.texto)}</td></tr>`).join('')}</table>`, true), soft: [] }; }
  function vInfo() { const r = L.robo; return { html: jan('Info', `<table class="t"><tr><th>Item</th><th>Value</th></tr><tr><td>Robot type</td><td>${esc(r.modelo)} (${esc(r.familia)})</td></tr><tr><td>Controller</td><td>${esc(r.ctrl)}</td></tr><tr><td>System software</td><td>${esc(r.sw)} (simulado)</td></tr><tr><td>Reach / payload</td><td>1101 mm / 10 kg rated (11.1 kg max.)</td></tr><tr><td>Axis range [°]</td><td style="white-space:normal">${r.lim.map((x, i) => `A${i + 1} ${x[0]}/${x[1]}`).join(', ')}</td></tr><tr><td>Axis speed [°/s]</td><td style="white-space:normal">${r.vmax.join(', ')}</td></tr></table>`, true), soft: [] }; }

  // ---------------------------------------------------------------- pop-ups
  const MENU = [['File', [['Archive', null], ['Restore', null], ['Print', null]]], ['Configuration', [['User group', 'vGrupo'], ['Inputs/outputs', null], ['Miscellaneous', null]]],
    ['Display', [['Inputs/outputs ▸ Digital I/O', 'vIO'], ['Actual position', 'vPos'], ['Variable ▸ Single', 'vVar']]], ['Diagnosis', [['Logbook ▸ Display', 'vLog'], ['Diagnostic monitor', null]]],
    ['Start-up', [['Calibrate ▸ Tool ▸ XYZ 4-Point', 'calTool'], ['Calibrate ▸ Tool ▸ Numeric input', 'numTool'], ['Calibrate ▸ Base ▸ 3-Point', 'calBase'], ['Calibrate ▸ Base ▸ Numeric input', 'numBase'], ['Master', null]]], ['Shutdown', []], ['Help', [['Info', 'vInfo'], ['Documentation', null]]]];
  function htmlPop() {
    const p = ui.pop, cx = (tit, corpo, st) => `<div class="pop" style="${st}"><div class="jan-tit"><span>${tit}</span><button data-a="popx">✕</button></div>${corpo}</div>`;
    if (ui.dlg) { const d = ui.dlg; return cx(d.tit || 'Confirmation', `<div class="jan-corpo"><p>${d.txt}</p>${d.campo !== undefined ? '<div class="campos"><span>' + esc(d.rot || 'Name') + '</span><input data-u="dlgV" data-tec="txt" maxlength="24"></div>' : ''}<div class="btl" style="justify-content:flex-end">${d.bts.map((b, i) => `<button class="${i === 0 ? 'at' : ''}" data-a="dlg" data-x="${i}">${b[0]}</button>`).join('')}</div></div>`, 'left:70px;top:230px;width:460px'); }
    if (R.chave) return cx('Operating mode', `<div class="lista">${[['T1', 'T1 · Manual Reduced Velocity (≤ 250 mm/s)'], ['T2', 'T2 · Manual High Velocity'], ['AUT', 'AUT · Automatic'], ['EXT', 'AUT EXT · Automatic External']].map((m) => `<button class="${R.modoPend === m[0] ? 'at' : ''}" data-a="modo" data-x="${m[0]}">${m[1]}</button>`).join('')}</div><div class="jan-corpo"><p class="nota">Escolha o modo e gire a chave de volta para a posição original: só então o modo é aplicado.</p></div>`, 'left:120px;top:120px;width:380px');
    if (!p) return '';
    if (p === 'menu') {
      const a = ui.caminho[0]; let h = `<div class="menu2"><div class="col lista">${MENU.map((m, i) => `<button class="${a === i ? 'at' : ''}" data-a="menu1" data-x="${i}">${m[0]}<small>▸</small></button>`).join('')}</div>`;
      if (a !== undefined) h += `<div class="col lista" style="width:300px">${MENU[a][1].length ? MENU[a][1].map((s) => `<button ${s[1] ? `data-a="menu2" data-x="${s[1]}"` : 'data-a="dica" data-t="Este item do menu não está simulado."'} style="${s[1] ? '' : 'color:#9aa3a9'}">${s[0]}</button>`).join('') : '<button disabled>(não simulado)</button>'}</div>`;
      return cx('Main menu', h + '</div>', 'left:44px;top:54px');
    }
    if (p === 'drives') return cx('Motion conditions · Drives', `<div class="jan-corpo"><div class="btl"><button class="${R.driveCmd ? 'at' : ''}" data-a="drives" data-x="1" style="width:90px;font-size:22px">I</button><button class="${R.driveCmd ? '' : 'at'}" data-a="drives" data-x="0" style="width:90px;font-size:22px">O</button></div><table class="t"><tr><td>Drives</td><td>${R.drives ? 'ON' : 'OFF'}</td></tr><tr><td>Operator safety</td><td>${R.porta ? (R.protOk ? 'closed' : 'closed, not acknowledged') : 'OPEN'}</td></tr><tr><td>Enabling switch</td><td>${['released', 'center position', 'panic position'][R.habil]}</td></tr><tr><td>EMERGENCY STOP</td><td>${R.emerg || R.emergCel ? 'PRESSED' : 'ok'}</td></tr></table><p class="nota">T1/T2: os acionamentos ligam com o botão de habilitação no meio. AUT: ligue com "I" (porta da célula fechada e confirmada).</p></div>`, 'left:90px;top:54px;width:400px');
    if (p === 'interp') return cx('Robot interpreter', `<div class="lista"><button data-a="cancelar" ${L.sel ? '' : 'disabled'}>Cancel program</button><button data-a="reset" ${L.sel ? '' : 'disabled'}>Reset program</button></div>`, 'left:150px;top:54px;width:260px');
    if (p === 'ov') return cx('Overrides', `<div class="jan-corpo"><p>${IC.play} Program override (POV)</p><div class="desl"><button data-a="ovd" data-x="pov" data-d="-1">−</button><input type="range" min="0" max="100" value="${R.pov}" data-ov="pov"><button data-a="ovd" data-x="pov" data-d="1">+</button><b id="vPov">${R.pov} %</b></div><p>${IC.mao} Jog override (HOV)</p><div class="desl"><button data-a="ovd" data-x="hov" data-d="-1">−</button><input type="range" min="0" max="100" value="${R.hov}" data-ov="hov"><button data-a="ovd" data-x="hov" data-d="1">+</button><b id="vHov">${R.hov} %</b></div><p class="nota">Teclas +/−: 100, 75, 50, 30, 10, 3, 1 %. Em T1 o TCP nunca passa de 250 mm/s.</p></div>`, 'left:150px;top:54px;width:400px');
    if (p === 'run') return cx('Program run mode', `<div class="lista">${Object.entries(RUN).map(([k, v]) => `<button class="${L.runMode === k ? 'at' : ''}" data-a="run" data-x="${k}">${v[2]} ${v[0]} <small>${v[1]}</small></button>`).join('')}</div><div class="jan-corpo"><p class="nota">Go: roda até o fim. Motion: para depois de cada movimento. Single Step: para a cada linha (grupo Expert).</p></div>`, 'left:240px;top:54px;width:320px');
    if (p === 'toolbase') return cx('Act. Tool/Base', `<div class="jan-corpo"><div class="campos"><span>Tool select</span><select data-u="toolAt">${opts(optsTB(L.tools, 16), L.toolAt)}</select><span>Base select</span><select data-u="baseAt">${opts(optsTB(L.bases, 32), L.baseAt)}</select><span>Ipo mode select</span><select disabled><option>Flange</option></select></div><p class="nota">Valem para o jog cartesiano e para a posição mostrada. Ferramenta fixa (Ext. tool) não está simulada.</p></div>`, 'left:180px;top:54px;width:400px');
    if (p === 'inc') return cx('Incremental jogging', `<div class="lista">${INCS.map((x) => `<button class="${L.jog.inc === x[0] ? 'at' : ''}" data-a="inc" data-x="${x[0]}">${x[1]}</button>`).join('')}</div>`, 'left:300px;top:54px;width:270px');
    if (p === 'jogsc' || p === 'mousesc') { const m = p === 'mousesc'; return cx(m ? 'Space Mouse · coordinate system' : 'Jog keys · coordinate system', `<div class="lista">${(m ? ['world', 'base', 'tool'] : ['eixos', 'world', 'base', 'tool']).map((s) => `<button class="${(m ? L.jog.scMouse : L.jog.sc) === s ? 'at' : ''}" data-a="jogsc" data-x="${s}" data-m="${m ? 1 : 0}">${SC_NOME[s]}</button>`).join('')}</div>`, `left:280px;top:${m ? 114 : 164}px;width:260px`); }
    if (p === 'cmds') return cx('Commands', `<div class="lista">${[['ptp', 'Motion ▸ PTP'], ['lin', 'Motion ▸ LIN'], ['circ', 'Motion ▸ CIRC'], ['wait', 'Logic ▸ WAIT'], ['waitfor', 'Logic ▸ WAITFOR'], ['out', 'Logic ▸ OUT ▸ OUT'], ['pulse', 'Logic ▸ OUT ▸ PULSE'], ['coment', 'Comment ▸ Normal'], ['krl', 'KRL line (Expert)']].map((c) => `<button data-a="fNovo" data-x="${c[0]}">${c[1]}</button>`).join('')}</div>`, 'left:4px;top:290px;width:260px');
    if (p === 'edit') return cx('Edit', `<div class="lista"><button data-a="delLinha">Delete</button><button data-a="cancelar" ${L.sel ? '' : 'disabled'}>Cancel program</button><button data-a="reset" ${L.sel ? '' : 'disabled'}>Reset program</button><button data-a="folds">FOLD ▸ ${ui.folds ? 'Close all FOLDs' : 'Open all FOLDs'}</button><button data-a="verDat">Open data list (.dat)</button><button data-a="irNav">Navigator</button>${L.aberto ? '<button data-a="fecharProg">Close program</button>' : ''}</div>`, 'left:336px;top:470px;width:260px');
    return '';
  }

  // ---------------------------------------------------------------- desenhar
  function desenhar() {
    if (!R || !L) return;
    por('hStatus', htmlStatus()); por('hMsg', htmlMsg()); por('hEsq', htmlEsq()); por('hDir', htmlDir());
    const v = vMain();
    if (por('hMain', v.html)) { valores(); ultPc = -2; }
    const soft = (v.soft || []).concat([null, null, null, null, null, null, null]).slice(0, 7);
    por('hSoft', soft.map((s) => (s ? `<button data-a="${s.a}" ${s.x !== undefined ? `data-x="${esc(s.x)}"` : ''} ${s.p ? `data-p="${s.p}"` : ''} ${s.d ? 'disabled' : ''}>${s.t}</button>` : '<button class="vazio" disabled></button>')).join(''));
    const hp = htmlPop(), pop = $('#hPop'); if (por('hPop', hp)) valores(); pop.classList.toggle('on', !!hp);
    if (alvoT && !alvoT.isConnected) fechaTeclado();
    rapidoDom();
  }
  /** põe nos campos os valores do estado (fora do HTML, para a região não ser redesenhada a cada tecla) */
  function valores() {
    const f = ui.form;
    tela.querySelectorAll('[data-k]').forEach((el) => { if (!f) return; const k = el.dataset.k, v = f.l[k]; if (el.tagName === 'SELECT') { if (['cont', 'est', 'neg'].includes(k)) el.value = v ? '1' : '0'; else el.value = String(v); } else el.value = v === undefined || v === null ? '' : v; });
    tela.querySelectorAll('[data-u]').forEach((el) => { const k = el.dataset.u; if (k === 'senha') el.value = ui.senha; else if (k === 'calNome') el.value = ui.cal.nome; else if (k === 'dlgV') el.value = ui.dlg ? ui.dlg.campo : ''; });
    if (ui.vista === 'var' && ui.vr) tela.querySelectorAll('[data-v]').forEach((el) => { el.value = ui.vr[el.dataset.v]; });
    if (ui.vista === 'dados' && ui.dados) tela.querySelectorAll('[data-d]').forEach((el) => { el.value = ui.dados.v[el.dataset.d]; });
  }
  let ultPc = -2;
  function rapidoDom() {
    if (!R) return;
    // ponteiro de bloco no editor
    const lista = tela.querySelector('#edLista');
    if (lista) {
      const pc = selecionado() ? R.pc : -1;
      if (pc !== ultPc) { lista.querySelectorAll('.ln.pc').forEach((e) => { e.classList.remove('pc'); e.querySelector('.pt').textContent = ''; }); const el = lista.querySelector(`.ln[data-i="${pc}"]`); if (el) { el.classList.add('pc'); el.querySelector('.pt').textContent = '➔'; if (R.R === 'rodando') el.scrollIntoView({ block: 'nearest' }); } ultPc = pc; }
    }
    tela.querySelectorAll('[data-pos]').forEach((el) => { const k = el.dataset.pos; el.textContent = /^\d$/.test(k) ? f1(R.q[+k], 2) : (k === 's' || k === 'tu' ? R.pos[k] + '  (' + R.pos[k].toString(2).padStart(k === 's' ? 3 : 6, '0') + ')' : f1(R.pos[k], 2)); });
    tela.querySelectorAll('[data-io]').forEach((el) => { const n = +el.dataset.io; el.classList.toggle('on', !!(ui.ioAba === 'IN' ? R.IN : R.OUT)[n - 1]); });
    host.querySelector('.sp-emerg').classList.toggle('on', R.emerg); host.querySelector('.sp-chave').classList.toggle('on', R.chave);
    host.querySelectorAll('[data-hab]').forEach((b) => b.classList.toggle('at', +b.dataset.hab === R.habil));
  }

  // ---------------------------------------------------------------- ações da tela
  const fechaPop = () => { ui.pop = null; ui.dlg = null; };
  const novaLinha = (t) => {
    const base = { tool: L.toolAt, base: L.baseAt };
    return { ptp: Object.assign({ t: 'ptp', p: '', cont: false, vel: 100, dat: '' }, base), lin: Object.assign({ t: 'lin', p: '', cont: false, vel: 2, dat: '' }, base), circ: Object.assign({ t: 'circ', aux: '', p: '', cont: false, vel: 2, dat: '' }, base),
      out: { t: 'out', n: 1, est: true, cont: false }, pulse: { t: 'pulse', n: 1, est: true, cont: false, tempo: 0.5 }, wait: { t: 'wait', tempo: 1 }, waitfor: { t: 'waitfor', sinal: 'IN', n: 1, neg: false, cont: false }, coment: { t: 'coment', txt: '' }, krl: { t: 'krl', txt: '' } }[t];
  };
  const pergunta = (txt, sim, tit) => { ui.dlg = { tit, txt, bts: [['Yes', sim], ['No', null]] }; desenhar(); };
  const pedeNome = (tit, txt, ok, ini = '') => { ui.dlg = { tit, txt, campo: ini, rot: 'Name', bts: [['OK', () => ok(ui.dlg.campo)], ['Cancel', null]] }; desenhar(); setTimeout(() => { const el = tela.querySelector('[data-u="dlgV"]'); if (el) el.focus(); }, 30); };
  const A = {
    pop: (el) => { ui.pop = ui.pop === el.dataset.p ? null : el.dataset.p; ui.caminho = []; },
    popx: () => fechaPop(),
    dica: (el) => api.dica(el.dataset.t || el.dataset.x),
    msgs: () => { ui.msgAb = !ui.msgAb; },
    ok: () => cmd({ tipo: 'msgOk' }), allok: () => cmd({ tipo: 'msgTodas' }),
    fechar: () => { if (ui.msgAb) ui.msgAb = false; else { if (ui.vista === 'cal' && L.cal) cmd({ tipo: 'cal.cancelar' }); ui.vista = edProg() ? 'editor' : 'nav'; } },
    menu1: (el) => { ui.caminho = [+el.dataset.x]; },
    menu2: (el) => { const x = el.dataset.x; fechaPop(); ui.msgAb = false;
      if (x === 'vGrupo') { ui.vista = 'grupo'; ui.grupoSel = L.grupo; ui.senha = ''; } else if (x === 'vIO') ui.vista = 'io'; else if (x === 'vPos') ui.vista = 'pos'; else if (x === 'vLog') ui.vista = 'log'; else if (x === 'vVar') { ui.vista = 'var'; ui.vr = ui.vr || { nome: '$POS_ACT', atual: '', novo: '' }; lerVar(); } else if (x === 'vInfo') ui.vista = 'info';
      else if (x === 'calTool' || x === 'calBase') { const tool = x === 'calTool', arr = tool ? L.tools : L.bases; let n = 3; while (n < (tool ? 16 : 32) && arr[n].nome) n++; ui.cal = { metodo: tool ? 'xyz4' : 'base3', n, nome: tool ? 'Aluno' : 'Aluno' }; ui.vista = 'cal'; }
      else if (x === 'numTool' || x === 'numBase') { ui.dados = { tipo: x === 'numTool' ? 'tool' : 'base', n: 3 }; carregaDados(); ui.vista = 'dados'; } },
    modo: (el) => cmd({ tipo: 'modo', m: el.dataset.x }),
    drives: (el) => cmd({ tipo: 'drives', on: el.dataset.x === '1' }),
    cancelar: () => { fechaPop(); cmd({ tipo: 'prog.cancelar' }).then((r) => { if (r.ok) { ui.vista = 'nav'; ui.form = null; desenhar(); } }); },
    reset: () => { fechaPop(); cmd({ tipo: 'prog.reset' }); },
    ovd: (el) => cmd({ tipo: el.dataset.x, delta: +el.dataset.d }),
    run: (el) => { cmd({ tipo: 'runMode', m: el.dataset.x }); fechaPop(); },
    inc: (el) => { cmd({ tipo: 'inc', v: +el.dataset.x }); fechaPop(); },
    jogsc: (el) => { cmd(el.dataset.m === '1' ? { tipo: 'jogSC', mouse: el.dataset.x } : { tipo: 'jogSC', sc: el.dataset.x }); fechaPop(); },
    dlg: (el) => { const b = ui.dlg.bts[+el.dataset.x]; const fn = b[1]; if (fn) fn(); ui.dlg = null; },
    // navegador
    navsel: (el) => { ui.navSel = el.dataset.n; },
    novo: () => pedeNome('New program', 'Nome do novo programa (módulo em R1\\Program):', (n) => cmd({ tipo: 'prog.novo', nome: n }).then((r) => { if (r.ok) { ui.navSel = r.nome; desenhar(); } })),
    select: () => cmd({ tipo: 'prog.sel', nome: ui.navSel }).then((r) => { if (r.ok) { ui.vista = 'editor'; ui.cur = 0; ui.form = null; desenhar(); } }),
    open: () => cmd({ tipo: 'prog.abrir', nome: ui.navSel }).then((r) => { if (r.ok) { ui.vista = 'editor'; ui.cur = 0; ui.form = null; desenhar(); } }),
    dup: () => pedeNome('Duplicate', `Nome da cópia de ${esc(ui.navSel)}:`, (n) => cmd({ tipo: 'prog.duplicar', nome: ui.navSel, novo: n }).then((r) => { if (r.ok) { ui.navSel = r.nome; desenhar(); } }), ui.navSel + '_2'),
    del: () => pergunta(`Do you really want to delete "${esc(ui.navSel)}"?`, () => cmd({ tipo: 'prog.excluir', nome: ui.navSel }), 'Delete'),
    irEditor: () => { ui.vista = 'editor'; }, irNav: () => { fechaPop(); ui.vista = 'nav'; ui.form = null; ui.verDat = false; },
    fecharProg: () => { fechaPop(); cmd({ tipo: 'prog.fechar' }); ui.vista = 'nav'; ui.form = null; },
    // editor
    cursor: (el) => { if (!ui.form) ui.cur = +el.dataset.i; },
    fNovo: (el) => { const t = el.dataset.x; fechaPop(); if (['ptp', 'lin', 'circ'].includes(t)) ui.ultMov = t; ui.form = { novo: true, l: novaLinha(t) }; foco(); },
    change: () => { const l = edProg().linhas[ui.cur]; if (!l || l.t === 'ini' || l.t === 'end') return api.dica('Change: coloque o cursor em uma linha de instrução.'); const c = Object.assign({}, l); delete c.txt; ui.form = { novo: false, i: ui.cur, l: c }; foco(); },
    fAbort: () => { ui.form = null; },
    fOk: () => { const f = ui.form, nome = edProg().nome; (f.novo ? cmd({ tipo: 'lin.inserir', prog: nome, apos: ui.cur, l: f.l, auxPos: f.auxPos }) : cmd({ tipo: 'lin.alterar', prog: nome, i: f.i, l: f.l })).then((r) => { if (r.ok) { if (f.novo) ui.cur++; ui.form = null; fechaTeclado(); desenhar(); } }); },
    teachAux: () => cmd({ tipo: 'ensinar', tool: ui.form.l.tool, base: ui.form.l.base }).then((r) => { if (r.ok && ui.form) { ui.form.auxPos = r.pos; ult.hMain = ''; desenhar(); } }),
    touch: (el) => { const i = ui.form ? ui.form.i : ui.cur, l = edProg().linhas[i], qual = el.dataset.x || 'p'; if (!l || !['ptp', 'lin', 'circ'].includes(l.t) || l.p === 'HOME') return api.dica('Touch-Up: coloque o cursor em uma linha de movimento com ponto (PTP, LIN ou CIRC).'); const n = qual === 'aux' ? l.aux : l.p; pergunta(`Accept the current robot position for point "${esc(n)}"?`, () => cmd({ tipo: 'lin.touchup', prog: edProg().nome, i, qual }), 'Touch-Up'); },
    bloco: () => cmd({ tipo: 'lin.bloco', prog: edProg().nome, i: ui.cur }),
    folds: () => { fechaPop(); if (L.grupo !== 'Expert') return api.dica('Abrir as FOLDs e ver o arquivo .dat é do grupo de usuário Expert: Menu ▸ Configuration ▸ User group ▸ Expert (senha kuka).'); ui.folds = !ui.folds; },
    verDat: () => { fechaPop(); if (L.grupo !== 'Expert') return api.dica('Abrir as FOLDs e ver o arquivo .dat é do grupo de usuário Expert: Menu ▸ Configuration ▸ User group ▸ Expert (senha kuka).'); ui.verDat = true; },
    verSrc: () => { ui.verDat = false; },
    delLinha: () => { fechaPop(); const l = edProg().linhas[ui.cur]; pergunta(`Do you really want to delete line ${ui.cur + 1}?<br><code>${esc(l ? l.txt : '')}</code>`, () => cmd({ tipo: 'lin.excluir', prog: edProg().nome, i: ui.cur }), 'Delete'); },
    // janelas
    posAlt: () => { ui.posCart = !ui.posCart; },
    ioaba: (el) => { ui.ioAba = el.dataset.x; }, iosel: (el) => { ui.ioSel = +el.dataset.n; },
    iopag: (el) => { const d = +el.dataset.x; if (Math.abs(d) === 100) { ui.ioSel = Math.max(1, Math.min(4096, ui.ioSel + d)); ui.ioPag = Math.floor((ui.ioSel - 1) / 16); } else { ui.ioPag = Math.max(0, Math.min(255, ui.ioPag + Math.sign(d))); ui.ioSel = ui.ioPag * 16 + 1; } },
    ioval: () => cmd({ tipo: 'saida', n: ui.ioSel, v: !R.OUT[ui.ioSel - 1] }),
    gsel: (el) => { ui.grupoSel = el.dataset.x; },
    glogon: () => cmd({ tipo: 'grupo', g: ui.grupoSel, senha: ui.senha }).then((r) => { if (r.ok) { ui.vista = edProg() ? 'editor' : 'nav'; fechaTeclado(); desenhar(); } }),
    calIni: () => cmd({ tipo: 'cal.iniciar', metodo: ui.cal.metodo, n: ui.cal.n, nome: ui.cal.nome }),
    calPonto: () => cmd({ tipo: 'cal.ponto' }), calCancel: () => { cmd({ tipo: 'cal.cancelar' }); ui.vista = edProg() ? 'editor' : 'nav'; },
    calSalvar: () => cmd({ tipo: 'cal.salvar' }).then((r) => { if (r.ok) { const d = r.dados; ui.vista = edProg() ? 'editor' : 'nav'; ui.dlg = { tit: 'Calibration saved', txt: `<b>${esc(d.nome)}</b><br>X ${f1(d.x)} &nbsp; Y ${f1(d.y)} &nbsp; Z ${f1(d.z)} mm<br>A ${f1(d.a)} &nbsp; B ${f1(d.b)} &nbsp; C ${f1(d.c)} °${r.erro !== undefined ? `<br>Error: <b>${f1(r.erro)} mm</b>` : ''}`, bts: [['OK', null]] }; desenhar(); } }),
    varLer: () => lerVar(), varSet: () => cmd({ tipo: 'var.set', nome: ui.vr.nome, valor: ui.vr.novo }).then((r) => { if (r.ok) lerVar(); }),
    dadosSalvar: () => { const d = ui.dados; cmd(Object.assign({ tipo: d.tipo + '.set', n: d.n }, d.v)).then((r) => { if (r.ok) { api.dica(`${d.tipo === 'tool' ? 'TOOL_DATA' : 'BASE_DATA'}[${d.n}] gravado.`); fechaTeclado(); } }); },
  };
  function carregaDados() { const d = ui.dados, s = (d.tipo === 'tool' ? L.tools : L.bases)[d.n]; d.v = { nome: s.nome, x: s.x, y: s.y, z: s.z, a: s.a, b: s.b, c: s.c }; }
  function foco() { setTimeout(() => { const el = tela.querySelector('#ilf input:not([readonly])'); if (el && ui.form && ['coment', 'krl'].includes(ui.form.l.t)) el.focus(); }, 40); }

  tela.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]'); if (!el || el.disabled) { if (e.target.id === 'hPop' && !ui.dlg && !(R && R.chave)) { fechaPop(); desenhar(); } return; }
    const fn = A[el.dataset.a]; if (fn) { fn(el); desenhar(); }
  });
  const NUMS = ['vel', 'tempo', 'n', 'x', 'y', 'z', 'a', 'b', 'c'];
  function entrada(el) {
    if (el.dataset.k && ui.form) { const k = el.dataset.k, l = ui.form.l; if (['cont', 'est', 'neg'].includes(k)) l[k] = el.value === '1'; else if (['tool', 'base'].includes(k)) l[k] = +el.value; else if (NUMS.includes(k)) l[k] = el.value === '' ? '' : (isNaN(+el.value.replace(',', '.')) ? el.value : +el.value.replace(',', '.')); else if (k === 't') ui.form.l = Object.assign(novaLinha(el.value), { cont: l.cont }); else l[k] = el.value; }
    if (el.dataset.u) { const k = el.dataset.u; if (k === 'senha') ui.senha = el.value; else if (k === 'calN') ui.cal.n = +el.value; else if (k === 'calNome') ui.cal.nome = el.value; else if (k === 'dlgV' && ui.dlg) ui.dlg.campo = el.value; else if (k === 'toolAt') cmd({ tipo: 'toolBase', tool: +el.value }); else if (k === 'baseAt') cmd({ tipo: 'toolBase', base: +el.value }); else if (k === 'dadosN') { ui.dados.n = +el.value; carregaDados(); } }
    if (el.dataset.v && ui.vr && el.dataset.v !== 'atual') ui.vr[el.dataset.v] = el.value;
    if (el.dataset.d && ui.dados) ui.dados.v[el.dataset.d] = el.dataset.d === 'nome' ? el.value : el.value.replace(',', '.');
    if (el.dataset.ov) { cmd({ tipo: el.dataset.ov, v: +el.value }); const b = tela.querySelector(el.dataset.ov === 'pov' ? '#vPov' : '#vHov'); if (b) b.textContent = el.value + ' %'; return; }
    if (el.dataset.re) { ult.hMain = ''; ult.hPop = ''; desenhar(); }
  }
  tela.addEventListener('input', (e) => entrada(e.target)); tela.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') entrada(e.target); });
  tela.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.target.blur(); fechaTeclado(); } });

  // ---------------------------------------------------------------- teclado da smartHMI (aparece sozinho ao tocar num campo)
  let alvoT = null, maius = true;
  const tecl = $('#hTecl');
  function abreTeclado(el) {
    alvoT = el; const num = el.dataset.tec === 'num';
    const fil = num ? [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['-', '0', '.'], ['⌫', 'C', 'ENTER']] : [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'], ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '_'], ['⇧', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '.', ','], ['=', '+', '-', '*', '/', '(', ')', '[', ']', '$'], ['{', '}', '<', '>', ';', 'ESPAÇO', '⌫', 'ENTER']];
    tecl.className = 'h-tecl on' + (num ? ' num' : '');
    tecl.innerHTML = `<div class="vis" id="tVis"></div>` + fil.map((f) => `<div class="fil">${f.map((k) => `<button data-t="${esc(k)}" class="${k.length > 1 ? 'lg' : ''} ${k === 'ENTER' ? 'ok' : ''}">${k.length === 1 && !num && !maius ? k.toLowerCase() : k}</button>`).join('')}</div>`).join('');
    visT();
  }
  const visT = () => { const v = tecl.querySelector('#tVis'); if (v && alvoT) v.textContent = (alvoT.type === 'password' ? '•'.repeat(alvoT.value.length) : alvoT.value) + '▏'; };
  function fechaTeclado() { tecl.className = 'h-tecl'; tecl.innerHTML = ''; alvoT = null; }
  tecl.addEventListener('pointerdown', (e) => e.preventDefault());           // não tira o foco do campo
  tecl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b || !alvoT) return; const k = b.dataset.t;
    if (k === 'ENTER') { alvoT.blur(); fechaTeclado(); desenhar(); return; }
    if (k === '⇧') { maius = !maius; abreTeclado(alvoT); return; }
    if (alvoT.readOnly) return;
    if (k === '⌫') alvoT.value = alvoT.value.slice(0, -1); else if (k === 'C' && alvoT.dataset.tec === 'num') alvoT.value = ''; else alvoT.value += k === 'ESPAÇO' ? ' ' : (k.length === 1 && !maius ? k.toLowerCase() : k);
    entrada(alvoT); visT();
  });
  tela.addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT' && e.target.dataset.tec && !e.target.readOnly) abreTeclado(e.target); });
  tela.addEventListener('input', () => visT());

  // ---------------------------------------------------------------- escala para caber na lateral
  function ajustar() { const c = host.parentElement, k = Math.min((c.clientWidth - 20) / 1120, (c.clientHeight - 16) / 1010); host.style.transform = `translate(${Math.max(0, (c.clientWidth - 1120 * k) / 2)}px, ${Math.max(0, (c.clientHeight - 1010 * k) / 2)}px) scale(${k})`; }
  new ResizeObserver(ajustar).observe(host.parentElement); ajustar();

  return {
    rapido(r) { const troca = !R || r.modo !== R.modo || r.drives !== R.drives || r.R !== R.R || r.pov !== R.pov || r.hov !== R.hov || r.chave !== R.chave || r.modoPend !== R.modoPend || r.habil !== R.habil || r.emerg !== R.emerg || r.driveCmd !== R.driveCmd || r.porta !== R.porta || r.protOk !== R.protOk || String(r.OUT) !== String(R.OUT); R = r; if (troca) desenhar(); else rapidoDom(); },
    lento(l) { const antes = L; L = l; if (!antes && L.sel) ui.vista = 'editor'; if (ui.vista === 'editor' && !edProg()) { ui.vista = 'nav'; ui.form = null; } desenhar(); },
    ir(v) { ui.vista = v; desenhar(); },
  };
}
