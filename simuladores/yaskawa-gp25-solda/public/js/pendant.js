// Programming pendant do YRC1000 (aplicação de solda a arco): aparelho desenhado em tamanho fixo e escalado, e a tela LCD.
// Estado do robô vem do núcleo (R rápido, L lento); o que é só da tela (janela aberta, cursor, linha de edição) fica em "ui".
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p4 = (n) => String(n).padStart(4, '0'), p3 = (n) => String(n).padStart(3, '0'), p2 = (n) => String(n).padStart(2, '0');

// ---------------------------------------------------------------- teclas do aparelho: [id, texto, x, y, w, h, classes, legenda pequena]
const TECLAS = [
  ['multi', 'LAYOUT', 30, 560, 64, 54, '', 'Multi'], ['coord', 'COORD', 100, 560, 64, 54, '', 'TOOL SEL'],
  ['mainmenu', 'MAIN\nMENU', 392, 560, 58, 54, 'esc'], ['simple', 'SIMPLE\nMENU', 454, 560, 58, 54, 'esc'], ['servo', 'SERVO\nON\nREADY', 516, 560, 58, 54, 'lamp'],
  ['direct', 'DIRECT\nOPEN', 30, 626, 52, 54], ['page', 'PAGE', 86, 626, 52, 54, '', 'GO BACK'], ['area', 'AREA', 142, 626, 52, 54],
  ['select', 'SELECT', 392, 626, 58, 54, 'azul'], ['assist', 'ASSIST', 454, 626, 58, 54], ['cancel', 'CANCEL', 516, 626, 58, 54, 'esc'],
  ['j0-', 'X-', 40, 716, 76, 52, 'eixo', 'S-'], ['j0+', 'X+', 122, 716, 76, 52, 'eixo', 'S+'], ['j1-', 'Y-', 40, 776, 76, 52, 'eixo', 'L-'], ['j1+', 'Y+', 122, 776, 76, 52, 'eixo', 'L+'],
  ['j2-', 'Z-', 40, 836, 76, 52, 'eixo', 'U-'], ['j2+', 'Z+', 122, 836, 76, 52, 'eixo', 'U+'], ['e-', 'E-', 40, 896, 76, 46], ['e+', 'E+', 122, 896, 76, 46],
  ['j3-', 'X-↻', 402, 716, 76, 52, 'eixo rot', 'R-'], ['j3+', 'X+↻', 484, 716, 76, 52, 'eixo rot', 'R+'], ['j4-', 'Y-↻', 402, 776, 76, 52, 'eixo rot', 'B-'], ['j4+', 'Y+↻', 484, 776, 76, 52, 'eixo rot', 'B+'],
  ['j5-', 'Z-↻', 402, 836, 76, 52, 'eixo rot', 'T-'], ['j5+', 'Z+↻', 484, 836, 76, 52, 'eixo rot', 'T+'], ['8-', '8-', 402, 896, 76, 46], ['8+', '8+', 484, 896, 76, 46],
  ['alta', 'HIGH\nSPEED', 250, 716, 100, 52, 'esc'], ['fast', 'FAST', 250, 786, 100, 44], ['slow', 'SLOW', 250, 866, 100, 44],
  ['shift', 'SHIFT', 30, 966, 72, 40, 'esc'], ['inter', 'INTER\nLOCK', 108, 966, 72, 40, 'esc'], ['n7', '7', 186, 966, 72, 40, 'num'], ['n8', '8', 264, 966, 72, 40, 'num', 'ARCON'], ['n9', '9', 342, 966, 72, 40, 'num', 'FEED'], ['test', 'TEST\nSTART', 420, 966, 72, 40], ['shift2', 'SHIFT', 498, 966, 72, 40, 'esc'],
  ['robot', 'ROBOT', 30, 1012, 72, 40], ['inform', 'INFORM\nLIST', 108, 1012, 72, 40], ['n4', '4', 186, 1012, 72, 40, 'num'], ['n5', '5', 264, 1012, 72, 40, 'num', 'GAS / ARCOF'], ['n6', '6', 342, 1012, 72, 40, 'num', 'RETRACT'], ['bwd', 'BWD', 420, 1012, 72, 40], ['fwd', 'FWD', 498, 1012, 72, 40],
  ['exaxis', 'EX.AXIS', 30, 1058, 72, 40], ['weld', 'WELD\nON/OFF', 108, 1058, 72, 40, 'lamp'], ['n1', '1', 186, 1058, 72, 40, 'num', 'TIMER'], ['n2', '2', 264, 1058, 72, 40, 'num'], ['n3', '3', 342, 1058, 72, 40, 'num'], ['delete', 'DELETE', 420, 1058, 72, 40, 'lamp'], ['insert', 'INSERT', 498, 1058, 72, 40, 'lamp'],
  ['aux', 'AUX', 30, 1104, 72, 40], ['motion', 'MOTION\nTYPE', 108, 1104, 72, 40], ['n0', '0', 186, 1104, 72, 40, 'num', 'REFP'], ['n.', '.', 264, 1104, 72, 40, 'num'], ['n-', '-', 342, 1104, 72, 40, 'num'], ['modify', 'MODIFY', 420, 1104, 72, 40, 'lamp'], ['enter', 'ENTER', 498, 1104, 72, 40, 'azul'],
];
const SEGURAR = new Set(['j0-', 'j0+', 'j1-', 'j1+', 'j2-', 'j2+', 'j3-', 'j3+', 'j4-', 'j4+', 'j5-', 'j5+', 'fwd', 'bwd', 'test', 'n9', 'n6']);

// ---------------------------------------------------------------- INFORM LIST: grupos, instruções e os campos da janela DETAIL EDIT
const num = (k, r, min, max, v, dec = 0) => ({ k, r, t: 'num', min, max, v, dec });
const sel = (k, r, o) => ({ k, r, t: 'sel', o, v: o[0] });
const txt = (k, r, v, max = 32) => ({ k, r, t: 'txt', v, max });
const INS = {
  DOUT: { g: 'IN/OUT', f: [num('n', 'OT#( )', 1, 64, 1), sel('e', 'ON / OFF', ['ON', 'OFF'])], txt: (v) => `DOUT OT#(${v.n}) ${v.e}` },
  PULSE: { g: 'IN/OUT', f: [num('n', 'OT#( )', 1, 64, 1), num('t', 'T= (s)', 0.01, 655.35, 0.5, 2)], txt: (v) => `PULSE OT#(${v.n}) T=${v.t.toFixed(2)}` },
  DIN: { g: 'IN/OUT', f: [num('b', 'B( )', 0, 99, 0), sel('s', 'SIGNAL', ['IN#', 'IG#', 'OT#', 'OG#']), num('n', '#( )', 1, 64, 1)], txt: (v) => `DIN B${p3(v.b)} ${v.s}(${v.n})` },
  WAIT: { g: 'IN/OUT', f: [sel('s', 'SIGNAL', ['IN#', 'OT#']), num('n', '#( )', 1, 64, 1), sel('e', 'ON / OFF', ['ON', 'OFF']), num('t', 'T= (s; 0 = UNUSED)', 0, 655.35, 0, 2)], txt: (v) => `WAIT ${v.s}(${v.n})=${v.e}` + (v.t > 0 ? ` T=${v.t.toFixed(2)}` : '') },
  JUMP: { g: 'CONTROL', f: [txt('l', '*LABEL', 'L1', 8), txt('c', 'IF (UNUSED = vazio)', '', 20)], txt: (v) => `JUMP *${v.l}` + (v.c ? ` IF ${v.c}` : '') },
  '*LABEL': { g: 'CONTROL', f: [txt('l', '*LABEL', 'L1', 8)], txt: (v) => `*${v.l}` },
  CALL: { g: 'CONTROL', f: [{ k: 'j', r: 'JOB:', t: 'job', v: '' }, txt('c', 'IF (UNUSED = vazio)', '', 20)], txt: (v) => `CALL JOB:${v.j}` + (v.c ? ` IF ${v.c}` : '') },
  RET: { g: 'CONTROL', f: [], txt: () => 'RET' },
  TIMER: { g: 'CONTROL', f: [num('t', 'T= (s)', 0.01, 655.35, 1, 2)], txt: (v) => `TIMER T=${v.t.toFixed(2)}` },
  PAUSE: { g: 'CONTROL', f: [], txt: () => 'PAUSE' },
  "'COMMENT": { g: 'CONTROL', f: [txt('x', 'COMMENT', '', 30)], txt: (v) => `'${v.x}` },
  ARCON: { g: 'DEVICE', f: [sel('m', 'SET METHOD', ['AC=', 'ASF#( )', 'UNUSED']), num('ac', 'WELDING CURR  AC= (A)', 1, 999, 110), num('avp', 'WELDING VOLT  AVP= (%)', 50, 150, 100), num('asf', 'ASF#( )', 1, 8, 1)], txt: (v) => (v.m === 'AC=' ? `ARCON AC=${v.ac} AVP=${v.avp}` : v.m === 'UNUSED' ? 'ARCON' : `ARCON ASF#(${v.asf})`) },
  ARCOF: { g: 'DEVICE', f: [sel('m', 'SET METHOD', ['UNUSED', 'AC=', 'AEF#( )']), num('ac', 'WELDING CURR  AC= (A)', 1, 999, 80), num('avp', 'WELDING VOLT  AVP= (%)', 50, 150, 95), num('t', 'TIMER  T= (s)', 0, 10, 0.2, 2), num('aef', 'AEF#( )', 1, 8, 1)], txt: (v) => (v.m === 'AC=' ? `ARCOF AC=${v.ac} AVP=${v.avp} T=${v.t.toFixed(2)}` : v.m === 'UNUSED' ? 'ARCOF' : `ARCOF AEF#(${v.aef})`) },
  ARCSET: { g: 'DEVICE', f: [num('ac', 'WELDING CURR  AC= (A)', 1, 999, 110), num('avp', 'WELDING VOLT  AVP= (%)', 50, 150, 100)], txt: (v) => `ARCSET AC=${v.ac} AVP=${v.avp}` },
  SET: { g: 'ARITH', f: [txt('v', 'VARIABLE', 'B000', 4), txt('x', 'DATA', '0', 12)], txt: (v) => `SET ${v.v} ${v.x}` },
  INC: { g: 'ARITH', f: [txt('v', 'VARIABLE', 'B000', 4)], txt: (v) => `INC ${v.v}` },
  DEC: { g: 'ARITH', f: [txt('v', 'VARIABLE', 'B000', 4)], txt: (v) => `DEC ${v.v}` },
  ADD: { g: 'ARITH', f: [txt('v', 'VARIABLE', 'B000', 4), txt('x', 'DATA', '1', 12)], txt: (v) => `ADD ${v.v} ${v.x}` },
  SUB: { g: 'ARITH', f: [txt('v', 'VARIABLE', 'B000', 4), txt('x', 'DATA', '1', 12)], txt: (v) => `SUB ${v.v} ${v.x}` },
  MSG: { g: 'OTHER', f: [txt('x', 'MESSAGE', 'OK', 30)], txt: (v) => `MSG "${v.x}"` },
  NOP: { g: 'OTHER', f: [], txt: () => 'NOP' },
};
const GRUPOS = ['IN/OUT', 'CONTROL', 'DEVICE', 'ARITH', 'OTHER'];
const PRINCIPAL = [
  ['JOB', 'J', [['JOB', 'job'], ['SELECT JOB', 'jobList'], ['CREATE NEW JOB', 'jobNovo'], ['MASTER JOB', 'master'], ['CYCLE', 'ciclo']]],
  ['ARC WELDING', 'A', [['ARC START COND.', 'asf'], ['ARC END COND.', 'aef'], ['ARC WELD DIAG.', 'diag']]],
  ['VARIABLE', 'V', [['BYTE', 'varB'], ['INTEGER', 'varI'], ['DOUBLE', 'varD'], ['REAL', 'varR']]],
  ['IN/OUT', 'I', [['GENERAL PURPOSE INPUT', 'gpin'], ['GENERAL PURPOSE OUTPUT', 'gpout'], ['SPECIFIC OUTPUT', 'spec']]],
  ['ROBOT', 'R', [['CURRENT POSITION', 'pos'], ['TOOL', 'tool'], ['USER COORDINATE', 'uf']]],
  ['SYSTEM INFO', 'S', [['VERSION', 'versao'], ['ALARM HISTORY', 'alHist'], ['SECURITY', 'seg']]],
];
const PULLS = { JOB: [['SELECT JOB', 'tela:jobList'], ['CALL MASTER JOB', 'cmaster'], ['CREATE NEW JOB', 'tela:jobNovo'], ['MASTER JOB', 'tela:master']], EDIT: [['TOP LINE', 'topo'], ['END LINE', 'fim']], DISPLAY: [['JOB CONTENT', 'tela:job'], ['EX. MEMORY: arquivo .JBI', 'tela:jbi'], ['CURRENT POSITION', 'tela:pos']], UTILITY: [['SETUP SPECIAL RUN (CHECK-RUN)', 'chk']] };
const TITULOS = { job: 'JOB CONTENT', jobList: 'JOB LIST', jobNovo: 'NEW JOB CREATE', master: 'MASTER JOB', ciclo: 'CYCLE', asf: 'ARC START CONDITION', aef: 'ARC END CONDITION', diag: 'ARC WELD DIAGNOSIS', varB: 'BYTE VARIABLE', varI: 'INTEGER VARIABLE', varD: 'DOUBLE VARIABLE', varR: 'REAL VARIABLE',
  gpin: 'GENERAL PURPOSE INPUT', gpout: 'GENERAL PURPOSE OUTPUT', spec: 'SPECIFIC OUTPUT', pos: 'CURRENT POSITION', tool: 'TOOL', toolEd: 'TOOL', toolCal: 'TOOL CALIBRATION', uf: 'USER COORDINATE', ufEd: 'USER COORDINATE', versao: 'VERSION', alHist: 'ALARM HISTORY', seg: 'SECURITY', jbi: 'EX. MEMORY  ·  JBI', det: 'DETAIL EDIT' };

export function criarPendant(host, { cmd, dica }) {
  host.classList.add('pendant');
  host.innerHTML = `<div class="pp-corpo"></div>
    <div class="pp-chave"><div class="disco"><i></i></div><button data-modo="REMOTE" style="left:-12px;top:8px">REMOTE</button><button data-modo="PLAY" style="left:55px;top:-2px">PLAY</button><button data-modo="TEACH" style="left:104px;top:8px">TEACH</button></div>
    <button class="pp-bot start" data-k="start">START</button><button class="pp-bot hold" data-k="hold">HOLD</button>
    <button class="pp-emerg" data-k="emerg" title="Emergência do pendant: clique para apertar ou destravar"><i></i></button>
    <div class="pp-folha"></div><div class="pp-marca">YASKAWA<span>YRC1000 · Programming Pendant</span></div>
    <div class="pp-moldura"></div><div class="pp-tela"><div class="pp-lcd"><div class="lcd"></div></div></div>
    <div class="pp-led" id="ppLed"><i></i>SERVO ON</div>
    <div class="pp-cursor"><button data-k="cu" style="left:44px;top:4px">▲</button><button data-k="cd" style="left:44px;top:84px">▼</button><button data-k="cl" style="left:4px;top:44px">◀</button><button data-k="cr" style="left:84px;top:44px">▶</button></div>
    <div class="pp-rot" style="left:250px;top:840px;width:100px">MANUAL SPEED</div>
    ${TECLAS.map(([id, t, x, y, w, h, c, s]) => `<button class="tk ${c || ''}" data-k="${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${c && c.includes('num') ? `<b>${esc(t)}</b>` : esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}
    <div class="pp-tras"><div class="t">Enable switch<small>fica atrás do pendant; no real você segura</small></div><div class="pp-hab"><button data-hab="0">Solto<small>servo desligado</small></button><button data-hab="1">Meio<small>servo ligado (TEACH)</small></button><button data-hab="2">Apertado<small>pânico: desliga</small></button></div></div>`;
  const $ = (s) => host.querySelector(s), lcd = $('.lcd'), lcdCx = $('.pp-lcd'), tela = $('.pp-tela');
  let R = null, L = null, assin = '', tSeg = null;
  const ui = { tela: 'job', sub: null, pull: null, col: 'n', buf: null, lamp: '', shift: false, inter: false, inform: null, det: null, num: null, tecl: null, pg: 0, lin: 0, topo: 0, posC: 'PULSE', edN: 0, nvis: { T: 12, P: 11 } };   // nvis: linhas que cabem INTEIRAS na lista do job (TEACH tem a linha de edição; PLAY/REMOTE tem o rodapé de 2 linhas); des() confere medindo

  // ---------------------------------------------------------------- escala do aparelho e janela da tela ampliada
  const caixa = host.parentElement;
  function escala() { const w = caixa.clientWidth, h = caixa.clientHeight, k = Math.min(w / 600, h / 1270); host.style.transform = `translate(${Math.max(0, (w - 600 * k) / 2)}px, ${Math.max(0, (h - 1270 * k) / 2)}px) scale(${k})`; }
  new ResizeObserver(escala).observe(caixa); escala();
  const jan = document.createElement('div'); jan.className = 'lcd-janela'; jan.hidden = true;
  jan.innerHTML = '<div class="bar"><b>Tela do pendant</b><span>ampliada · arraste a barra; canto azul muda o tamanho</span><button data-j="fechar">Fechar</button></div><div class="cx"></div><div class="canto"></div>';
  document.body.appendChild(jan);
  const jp = { x: 0, y: 0, w: 780, h: 620 }; try { Object.assign(jp, JSON.parse(localStorage.getItem('gp25Lcd') || '{}')); } catch (e) { /* sem armazenamento */ }
  function ampliar(on) {
    if (on) { if (!jp.x) { jp.x = Math.max(20, window.innerWidth - jp.w - 40); jp.y = 90; } jan.hidden = false; jan.querySelector('.cx').appendChild(lcd); tela.classList.add('vazia'); aplicaJan(); }
    else { jan.hidden = true; lcdCx.appendChild(lcd); lcd.removeAttribute('style'); tela.classList.remove('vazia'); }
    try { localStorage.setItem('gp25LcdOn', on ? '1' : ''); } catch (e) { /* */ }
  }
  function aplicaJan() { jp.w = Math.max(360, Math.min(window.innerWidth - 10, jp.w)); jp.h = Math.max(300, Math.min(window.innerHeight - 10, jp.h)); jp.x = Math.max(0, Math.min(window.innerWidth - 80, jp.x)); jp.y = Math.max(0, Math.min(window.innerHeight - 40, jp.y));
    Object.assign(jan.style, { left: jp.x + 'px', top: jp.y + 'px', width: jp.w + 'px', height: jp.h + 'px' }); const cx = jan.querySelector('.cx'), k = Math.min(cx.clientWidth / 640, cx.clientHeight / 480);
    Object.assign(lcd.style, { width: '640px', height: '480px', transformOrigin: '0 0', transform: `translate(${(cx.clientWidth - 640 * k) / 2}px, ${(cx.clientHeight - 480 * k) / 2}px) scale(${k})`, inset: 'auto', left: '0', top: '0' }); }
  function arrastar(el, mover) { el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const ini = { x: e.clientX, y: e.clientY, p: Object.assign({}, jp) }, mv = (ev) => { mover(ev.clientX - ini.x, ev.clientY - ini.y, ini.p); aplicaJan(); }, fim = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', fim); try { localStorage.setItem('gp25Lcd', JSON.stringify(jp)); } catch (er) { /* */ } }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', fim); }); }
  arrastar(jan.querySelector('.bar'), (dx, dy, p) => { jp.x = p.x + dx; jp.y = p.y + dy; }); arrastar(jan.querySelector('.canto'), (dx, dy, p) => { jp.w = p.w + dx; jp.h = p.h + dy; });
  jan.querySelector('[data-j]').onclick = () => ampliar(false);
  tela.addEventListener('dblclick', () => ampliar(true));

  // ---------------------------------------------------------------- utilidades da tela
  const teach = () => R && R.modo === 'TEACH';
  const linhas = () => (L && L.ed ? L.ed.linhas : []);
  const aviso = (t) => { dica(t); };
  async function c(o) { const r = await cmd(o); return r; }
  function irTela(t) { ui.tela = t; ui.sub = ui.pull = null; ui.inform = ui.det = ui.num = ui.tecl = null; ui.buf = null; ui.lamp = ''; ui.pg = 0; ui.lin = 0; des(true); }
  function pedirNum(rot, ini, min, max, dec, ok) { ui.num = { rot, txt: '', min, max, dec, ok, ini }; des(true); }
  function pedirTxt(rot, ini, max, ok, maiusc = true) { ui.tecl = { rot, txt: String(ini || ''), max, ok, maiusc }; des(true); }
  function confirmaNum() { const n = ui.num; if (!n) return; const v = n.txt === '' ? n.ini : Number(n.txt); if (!Number.isFinite(v) || v < n.min || v > n.max) { aviso(`Valor fora da faixa: ${n.min} a ${n.max}.`); return; } ui.num = null; n.ok(n.dec ? v : Math.round(v)); des(true); }

  // ---------------------------------------------------------------- desenho da tela
  function estadoIcones() {
    const st = R.al ? ['ALARM', 'verm'] : (R.emerg || R.emergCel) ? ['E.STOP', 'verm'] : R.E === 'rodando' ? ['RUN', 'verde'] : R.hold ? ['HOLD', 'amar'] : ['STOP', ''];
    const cds = { JOINT: 'JOINT', XYZ: 'XYZ', TOOL: 'TOOL', USER: 'USER' }, vs = { INCH: 'INCH', LOW: 'LOW', MED: 'MED', HIGH: 'HIGH' };
    return `<span><small>GRP</small>R1</span><span><small>COORD</small>${cds[R.coord]}${R.coord === 'USER' ? '#' + R.user : ''}</span><span class="${R.alta ? 'amar' : ''}"><small>SPEED</small>${vs[R.velMan]}</span><span><small>TOOL</small>${p2(R.tool)}</span><span><small>SECUR.</small>${L.seg.slice(0, 4)}</span><span><small>CYCLE</small>${R.ciclo === 'CYCLE' ? '1CYC' : R.ciclo}</span><span class="${st[1]}"><small>STATE</small>${st[0]}</span><span class="azul"><small>MODE</small>${R.modo === 'REMOTE' ? 'REM' : R.modo}</span>`;
  }
  function telaJob() {
    const ls = linhas(), pc = R.pc, nvis = ui.nvis[teach() ? 'T' : 'P']; let passo = 0; for (let i = 0; i <= pc && i < ls.length; i++) if (ls[i].t === 'mov') passo++;
    if (pc < ui.topo) ui.topo = pc; if (pc >= ui.topo + nvis) ui.topo = pc - nvis + 1; ui.topo = Math.max(0, Math.min(ui.topo, Math.max(0, ls.length - nvis)));
    const erros = {}; for (const e of L.ed.erros) erros[e.linha] = 1;
    let h = `<div class="l-cab">J:${esc(L.ed.nome).padEnd(20)} S:${p4(passo)}\nCONTROL GROUP:R1        TOOL:${p2(ls[pc] && ls[pc].tool !== undefined ? ls[pc].tool : R.tool)}</div><div class="l-lista">`;
    for (let i = ui.topo; i < Math.min(ls.length, ui.topo + nvis); i++) { const l = ls[i], cur = i === pc;
      h += `<div class="l-lin ${cur ? 'cur' : ''} ${cur && R.E === 'rodando' ? 'exe' : ''} ${l.t === 'mov' ? 'mv' : ''} ${l.txt[0] === "'" ? 'com' : ''} ${erros[i] ? 'err' : ''} ${R.noPasso === i ? 'aqui' : ''}" data-a="lin:${i}"><span class="n ${cur && ui.col === 'n' ? 'at' : ''}" data-col="n">${p4(i)}</span><span class="x ${cur && ui.col === 'x' ? 'at' : ''}" data-col="x">${esc(l.txt)}</span></div>`; }
    h += '</div>';
    if (teach()) { const b = ui.buf, e = L.ens;
      h += `<div class="l-buf" data-a="buf"><i>=&gt;</i>${b ? (b.mov ? `<span>${b.k}</span><span class="ed" data-a="bufVel">${b.k === 'MOVJ' ? 'VJ=' + b.vj.toFixed(2) : 'V=' + Math.round(b.v)}</span><span class="ed" data-a="bufPl">${b.pl === undefined || b.pl === '' || b.pl === null ? 'PL=(UNUSED)' : 'PL=' + b.pl}</span>` : `<span class="ed">${esc(b.txt)}</span>`) : `<span>${e.k}</span><span data-a="ensVel">${e.k === 'MOVJ' ? 'VJ=' + e.vj.toFixed(2) : 'V=' + Math.round(e.v)}</span>`}</div>`; }
    else h += `<div class="l-cab">${R.E === 'rodando' ? 'PLAYBACK' : 'STOP    '}  CYCLE:${R.ciclo === 'CYCLE' ? '1 CYCLE' : R.ciclo}${R.chk ? '  CHECK-RUN' : ''}${R.esp ? '  [' + R.esp + ']' : ''}\nJOB STACK:${R.pilha}   CYCLES:${L.ciclos}</div>`;
    return h;
  }
  const tabela = (cab, lin) => `<div class="l-lista"><table class="l-tab"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${lin.join('')}</table></div>`;
  function telaArea() {
    const t = ui.tela;
    if (ui.det) { const d = ui.det, I = INS[d.ins];
      return `<div class="l-form"><div class="ln"><b>INSTRUCTION</b><span>${esc(d.ins)}</span></div>${I.f.map((f, i) => `<div class="ln"><b>${esc(f.r)}</b><span class="v" data-a="campo:${i}">${esc(f.t === 'num' ? (f.dec ? d.v[f.k].toFixed(f.dec) : d.v[f.k]) : d.v[f.k] === '' ? '(UNUSED)' : d.v[f.k])}</span></div>`).join('')}<p>=&gt; ${esc(I.txt(d.v))}</p></div><div class="l-bts"><button class="pri" data-a="enter">ENTER</button><button data-a="cancel">CANCEL</button></div>`; }
    if (t === 'job') return telaJob();
    if (t === 'jbi') return `<pre class="l-jbi">${esc(L.ed.jbi)}</pre>`;
    if (t === 'jobList') return tabela(['', 'JOB NAME', 'COMMENT', 'STEPS'], L.jobs.map((j, i) => `<tr class="${i === ui.lin ? 'sel' : ''}" data-a="row:${i}"><td>${j.nome === R.job ? '►' : j.nome === L.master ? 'M' : ''}</td><td>${esc(j.nome)}</td><td class="nm">${esc(j.coment)}</td><td>${j.np}</td></tr>`))
      + '<div class="l-bts"><button class="pri" data-a="jobSel">SELECT</button><button data-a="jobCopia">COPY</button><button data-a="jobApaga">DELETE</button><button data-a="jobMaster">SET MASTER</button></div>';
    if (t === 'jobNovo') return `<div class="l-form"><div class="ln"><b>JOB NAME</b><span class="v" data-a="novoNome">${esc(ui.novo.nome || '')}&nbsp;</span></div><div class="ln"><b>COMMENT</b><span class="v" data-a="novoCom">${esc(ui.novo.com || '')}&nbsp;</span></div><div class="ln"><b>GROUP SET</b><span>R1</span></div><p>Letras, números, - e _ (até 32).</p></div><div class="l-bts"><button class="pri" data-a="novoOk">EXECUTE</button><button data-a="tela:job">CANCEL</button></div>`;
    if (t === 'master') return `<div class="l-form"><div class="ln"><b>MASTER JOB</b><span>${esc(L.master || '*******')}</span></div><p>O job mestre é o que o CLP chama com CALL MASTER JOB no modo REMOTE. Para trocar, use SELECT JOB ▸ SET MASTER.</p></div><div class="l-bts"><button class="pri" data-a="cmaster">CALL MASTER JOB</button><button data-a="tela:jobList">SETTING MASTER JOB</button></div>`;
    if (t === 'ciclo') return `<div class="l-form"><div class="ln"><b>WORK SELECT   CYCLE</b></div>${[['STEP', 'STEP', 'uma instrução por START'], ['CYCLE', '1 CYCLE', 'o job roda uma vez até o END'], ['AUTO', 'AUTO', 'ao chegar ao END recomeça do início']].map(([k, n, d]) => `<div class="ln"><span class="v" data-a="ciclo:${k}" style="${R.ciclo === k ? 'background:#173f86;color:#fff' : ''}">${n}</span><span class="u">${d}</span></div>`).join('')}</div>`;
    if (t === 'asf' || t === 'aef') { const a = t === 'asf' ? L.asf : L.aef;
      return tabela(['COND NO.', 'CURRENT (A)', 'VOLTAGE (%)', t === 'asf' ? 'TIMER (s)' : 'CRATER T (s)'], a.slice(1).map((f, i) => `<tr><td>${t === 'asf' ? 'ASF' : 'AEF'}#(${i + 1})</td><td class="v" data-a="arc:${i + 1}:ac">${f.ac}</td><td class="v" data-a="arc:${i + 1}:avp">${f.avp}</td><td class="v" data-a="arc:${i + 1}:t">${f.t.toFixed(2)}</td></tr>`)); }
    if (t === 'diag') { const k = R.cel; return `<div class="l-pos"><span><b>CURRENT</b>${k.a} A</span><span><b>VOLTAGE</b>${k.v.toFixed(1)} V</span><span><b>ARC</b>${k.arco ? 'ON' : 'OFF'}</span><span><b>GAS</b>${k.gas ? 'FLOW' : 'CLOSED'}</span><span><b>WIRE STICK-OUT</b>${k.arame.toFixed(1)} mm</span><span><b>WELD (TEACH)</b>${R.weld ? 'ON' : 'OFF'}</span><span><b>GAS PRESS.</b>${k.gasOk ? 'OK' : 'SHORTAGE'}</span><span><b>WIRE</b>${k.arameOk ? 'OK' : 'SHORTAGE'}</span><span><b>NOZZLE SPATTER</b>${k.resp} %</span><span><b>CHECK-RUN</b>${R.chk ? 'ON' : 'OFF'}</span></div><div class="l-form"><p>Monitor da fonte de solda (simulado). ARCON usa AC=${L.arcSet.ac} A, AVP=${L.arcSet.avp} %.</p></div>`; }
    if (t.startsWith('var')) { const k = t[3], a = L.vars[k], n = Math.min(10, a.length - ui.pg * 10);
      return tabela(['NO.', 'CONTENTS', ''], Array.from({ length: n }, (_, j) => { const i = ui.pg * 10 + j; return `<tr><td>${k}${p3(i)}</td><td class="v" data-a="var:${k}:${i}">${a[i]}</td><td class="nm">${k === 'B' && i === 0 ? 'contador de ciclos do exemplo' : k === 'B' && i === 1 ? 'número do job (IG#(3))' : ''}</td></tr>`; })); }
    if (t === 'gpin' || t === 'gpout') { const inn = t === 'gpin', bits = inn ? R.IN : R.OT, nomes = {}; for (const s of (inn ? L.es.IN : L.es.OT)) nomes[s.n] = s.nome; const g = ui.pg;
      return `<div class="l-cab">GROUP  ${inn ? 'IG' : 'OG'}#(${p2(g + 1)})  ${[0, 1, 2, 3, 4, 5, 6, 7].reduce((s, i) => s + (bits[g * 8 + i] ? 1 << i : 0), 0)} : DEC</div>` + tabela(['', '', '', ''], [0, 1, 2, 3, 4, 5, 6, 7].map((j) => { const n = g * 8 + j + 1; return `<tr><td>${inn ? 'IN' : 'OUT'}#${p4(n)}</td><td>#${inn ? 0 : 1}${p3(g + 1)}${j}</td><td class="${inn ? '' : 'v'} ${bits[n - 1] ? 'on' : ''}" ${inn ? '' : `data-a="ot:${n}"`}>${bits[n - 1] ? '●' : '○'}</td><td class="nm">${esc(nomes[n] || '')}</td></tr>`; })); }
    if (t === 'spec') return tabela(['SIGNAL', '', ''], L.es.sin.slice(ui.pg * 8, ui.pg * 8 + 8).map((n, j) => `<tr><td>${esc(n.replace(/_/g, ' ').toUpperCase())}</td><td class="${R.sin[ui.pg * 8 + j] ? 'on' : ''}">${R.sin[ui.pg * 8 + j] ? '●' : '○'}</td><td class="nm">${esc((L.rede.mapa.robo.find((x) => x.n === n) || {}).sys || '')}</td></tr>`));
    if (t === 'pos') { const cd = ui.posC, nm = L.robo.nomes, v = cd === 'PULSE' ? R.pul : cd === 'USER' ? R.usr : R.pos, rot = cd === 'PULSE' ? nm : ['X', 'Y', 'Z', 'Rx', 'Ry', 'Rz'];
      return `<div class="l-cab" data-a="posC">COORDINATE : ${cd}${cd === 'USER' ? ' #' + p2(R.user) : ''}   ▼ (toque para trocar)      TOOL: ${p2(R.tool)}</div><div class="l-pos">${rot.map((r, i) => `<span><b>R1 : ${r}</b>${cd === 'PULSE' ? v[i] : v[i].toFixed(3)}${cd === 'PULSE' ? '' : i < 3 ? ' mm' : ' deg'}</span>`).join('')}</div>${cd === 'PULSE' ? `<div class="l-pos" style="font-size:15px">${nm.map((r, i) => `<span><b>${r}</b>${R.q[i].toFixed(2)} deg</span>`).join('')}</div>` : `<div class="l-form"><p>&lt;ROBOT TYPE&gt;  ${R.fig[0] ? 'FRONT' : 'BACK'}   ${R.fig[1] ? 'UP' : 'DOWN'}   ${R.fig[2] ? 'FLIP' : 'NO FLIP'}   R&lt;180   T&lt;180</p></div>`}`; }
    if (t === 'tool' || t === 'uf') { const a = t === 'tool' ? L.tools : L.ufs.slice(1), at = t === 'tool' ? R.tool : R.user - 1;
      return tabela(['NO.', 'NAME', ''], a.slice(ui.pg * 8, ui.pg * 8 + 8).map((d, j) => { const i = ui.pg * 8 + j; return `<tr class="${i === ui.lin ? 'sel' : ''}" data-a="row:${i}"><td>${p2(t === 'tool' ? i : i + 1)}</td><td>${esc(d.nome || '')}&nbsp;</td><td class="nm">${i === at ? 'em uso no jog' : ''}</td></tr>`; })) + `<div class="l-bts"><button class="pri" data-a="edAbrir">SELECT</button><button data-a="edUsar">${t === 'tool' ? 'USAR NO JOG / ENSINO' : 'USAR NO JOG'}</button></div>`; }
    if (t === 'toolEd' || t === 'ufEd') { const tl = t === 'toolEd', d = tl ? L.tools[ui.edN] : L.ufs[ui.edN], cps = [['x', 'X', 'mm'], ['y', 'Y', 'mm'], ['z', 'Z', 'mm'], ['rx', 'Rx', 'deg'], ['ry', 'Ry', 'deg'], ['rz', 'Rz', 'deg']].concat(tl ? [['w', 'W', 'kg']] : []);
      return `<div class="l-form"><div class="ln"><b>${tl ? 'TOOL NO.' : 'USER COORD. NO.'}  ${p2(ui.edN)}</b></div><div class="ln"><b>NAME</b><span class="v" data-a="edNome">${esc(d.nome || '')}&nbsp;</span></div>${cps.map(([k, r, u]) => `<div class="ln" style="height:27px"><b>${r}</b><span class="v" data-a="edCampo:${k}">${d[k].toFixed(3)}</span><span class="u">${u}</span></div>`).join('')}</div><div class="l-bts"><button data-a="calIni">${tl ? 'UTILITY ▸ CALIBRATION' : 'TEACH: ORG / XX / XY'}</button><button data-a="tela:${tl ? 'tool' : 'uf'}">VOLTAR</button></div>`; }
    if (t === 'toolCal') { const cl = L.cal; if (!cl) return '<div class="l-form"><p>Calibração encerrada.</p></div>'; const tl = cl.metodo === 'tool5', nomes = tl ? ['TC1', 'TC2', 'TC3', 'TC4', 'TC5'] : ['ORG', 'XX', 'XY'];
      return `<div class="l-form"><div class="ln"><b>${tl ? 'TOOL NO.' : 'USER COORD. NO.'}  ${p2(cl.n)}</b><span class="u">${tl ? 'ponta do arame no pino, cinco posturas' : 'origem, ponto em X, ponto no plano XY'}</span></div>${nomes.map((n, i) => `<div class="ln"><b>&lt;STATUS&gt; ${n}</b><span class="${cl.feitos[i] ? 'on' : ''}" style="width:30px">${cl.feitos[i] ? '●' : '○'}</span><span class="v" data-a="calPt:${i}">MODIFY + ENTER</span></div>`).join('')}<p>Leve o robô ao ponto com o servo ligado e toque em MODIFY + ENTER da linha.</p></div><div class="l-bts"><button class="pri" data-a="calOk">COMPLETE</button><button data-a="calCancel">CANCEL</button></div>`; }
    if (t === 'versao') return `<div class="l-form"><div class="ln"><b>SYSTEM</b><span>${esc(L.robo.sw)}</span></div><div class="ln"><b>CONTROLLER</b><span>${esc(L.robo.ctrl)}</span></div><div class="ln"><b>ROBOT R1</b><span>${esc(L.robo.modelo)}  ${esc(L.robo.tipo)}</span></div><div class="ln"><b>APPLICATION</b><span>ARC WELDING</span></div><div class="ln"><b>LANGUAGE</b><span>ENGLISH</span></div><p>Simulador didático: a tela segue a estrutura do pendant do YRC1000, mas não é o software da Yaskawa.</p></div>`;
    if (t === 'alHist') return tabela(['TIME (s)', 'CODE', 'ALARM'], L.historico.slice(-10).reverse().map((a) => `<tr><td>${a.t}</td><td>${a.num}</td><td>${esc(a.txt)} ${esc(a.sub)}</td></tr>`));
    if (t === 'seg') return `<div class="l-form"><div class="ln"><b>SECURITY MODE</b></div>${[['OPERATION', 'OPERATION MODE', 'roda e seleciona jobs'], ['EDITING', 'EDITING MODE', 'ensina e edita jobs e arquivos'], ['MANAGEMENT', 'MANAGEMENT MODE', 'configuração do sistema']].map(([k, n, d]) => `<div class="ln"><span class="v" data-a="seg:${k}" style="${L.seg === k ? 'background:#173f86;color:#fff' : ''}">${n}</span><span class="u">${d}</span></div>`).join('')}<p>Para subir de nível o pendant pede o user ID (de fábrica: 16 zeros para EDITING, 16 noves para MANAGEMENT).</p></div>`;
    return '';
  }
  let medindo = false;
  function des(forcar) {
    if (!R || !L) return;
    const t = ui.tela, vivo = t === 'gpin' || t === 'spec' || t === 'gpout' ? R.IN.join('') + R.OT.join('') + R.sin.join('') : t === 'pos' ? R.pul.join() : t === 'diag' ? JSON.stringify(R.cel) : '';
    const a = [R.pc, R.E, R.modo, R.coord, R.velMan, R.alta, R.ciclo, R.tool, R.user, R.hold, R.al, R.emerg, R.emergCel, R.msg && R.msg[0], R.noPasso, R.esp, R.pilha, R.weld, R.chk, vivo].join('|');
    if (!forcar && a === assin) return; assin = a;
    const msg = R.msg, idxP = PRINCIPAL.findIndex((p) => p[0] === ui.sub);
    let h = `<div class="l-menus">${Object.keys(PULLS).map((m) => `<button data-a="pull:${m}" class="${ui.pull === m ? 'ab' : ''}">${m}</button>`).join('')}</div><div class="l-estado">${estadoIcones()}</div>
      <div class="l-principal">${PRINCIPAL.map(([n, ic]) => `<button data-a="pri:${n}" class="${ui.sub === n ? 'ab' : ''}"><i>${ic}</i>${n}</button>`).join('')}</div>
      <div class="l-area"><div class="l-tit"><span>${ui.det ? 'DETAIL EDIT' : TITULOS[t] || ''}</span><span>${t.startsWith('var') || t === 'gpin' || t === 'gpout' || t === 'spec' || t === 'tool' ? 'PAGE ' + (ui.pg + 1) : ''}</span></div>${telaArea()}
        ${ui.inform ? `<div class="l-inform">${ui.inform.g ? Object.keys(INS).filter((k) => INS[k].g === ui.inform.g).map((k) => `<button data-a="ins:${k}">${esc(k)}</button>`).join('') : GRUPOS.map((g) => `<button class="g" data-a="grp:${g}">${g}</button>`).join('')}</div>` : ''}</div>
      <div class="l-rod"><button data-a="k:mainmenu">Main Menu</button><button data-a="k:simple">Simple Menu</button><div class="l-msg ${msg && msg[1] ? 'erro' : ''}">${msg ? `<i>!</i><span>${esc(msg[0])}</span>` : ''}</div><div class="l-pg">${ui.lamp ? `<b style="color:#b3160d">[${ui.lamp.toUpperCase()}] aceso: aperte [ENTER]</b>` : ui.shift ? '<b>SHIFT</b>' : ui.inter ? '<b>INTERLOCK</b>' : ''}</div></div>`;
    if (ui.sub && idxP >= 0) h += `<div class="l-sub" style="top:${Math.min(36 + idxP * 63, 412 - PRINCIPAL[idxP][2].length * 38)}px">${PRINCIPAL[idxP][2].map(([n, tl]) => `<button data-a="tela:${tl}">${n}</button>`).join('')}</div>`;
    if (ui.pull) h += `<div class="l-pull" style="left:${2 + Object.keys(PULLS).indexOf(ui.pull) * 76}px">${PULLS[ui.pull].map(([n, ac]) => `<button data-a="${ac}">${n}</button>`).join('')}</div>`;
    if (ui.num) h += `<div class="l-num"><b>${esc(ui.num.rot)}</b><div class="cx">${esc(ui.num.txt)}</div><small>Teclas numéricas do pendant (ou do teclado) e [ENTER]. Faixa: ${ui.num.min} a ${ui.num.max}. [CANCEL] desiste.</small></div>`;
    if (ui.tecl) { const k = ui.tecl, fil = ['1234567890-_', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM#()=', "*'<>:., "];
      h += `<div class="l-tecl"><b>${esc(k.rot)}</b><div class="cx">${esc(k.txt)}▌</div>${fil.map((f) => `<div class="fil">${[...f].map((ch) => `<button data-a="tc:${esc(ch)}">${ch === ' ' ? '␣' : esc(ch)}</button>`).join('')}</div>`).join('')}<div class="fil"><button class="lg" data-a="tcBack">BACK SPACE</button><button class="lg" data-a="tcLimpa">CLEAR</button><button class="lg" data-a="cancel">CANCEL</button><button class="lg pri" data-a="enter">ENTER</button></div></div>`; }
    if (R.al) h += `<div class="l-alarme"><div class="tt">ALARM</div>${L.alarmes.map((x) => `<div class="al"><b>ALARM ${x.num}</b> ${esc(x.sub)}<br>${esc(x.txt)}</div>`).join('')}<div class="rp"><span>OCCUR TIMES: ${L.alarmes.length}</span><button data-a="reset">RESET</button></div></div>`;
    lcd.innerHTML = h;
    const rol = lcd.querySelector('.l-jbi'); if (rol && ui.jbiY) rol.scrollTop = ui.jbiY;
    // a linha do cursor nunca pode ficar cortada no pé da lista: mede quantas linhas cabem inteiras e, se a conta usada estava errada, desenha de novo
    const lst = lcd.querySelector('.l-lista'), lin = lst && lst.querySelector('.l-lin');
    if (lin && lst.clientHeight > 0 && lin.offsetHeight > 0) { const k = teach() ? 'T' : 'P', cabe = Math.max(3, Math.floor(lst.clientHeight / lin.offsetHeight)); if (cabe !== ui.nvis[k] && !medindo) { ui.nvis[k] = cabe; medindo = true; des(true); medindo = false; } }
  }

  // ---------------------------------------------------------------- ações na tela (toque)
  lcd.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]'); if (!el) { if (ui.sub || ui.pull) { ui.sub = ui.pull = null; des(true); } return; }
    const a = el.dataset.a, [op, x, y] = a.split(':');
    if (op === 'tc') { const k = ui.tecl; if (k && k.txt.length < k.max) k.txt += a.slice(3); return des(true); }
    if (op === 'lin') { const col = e.target.closest('[data-col]'); if (col) ui.col = col.dataset.col; ui.buf = null; if (+x !== R.pc) c({ tipo: 'cursor', i: +x }); R.pc = R.E === 'rodando' ? R.pc : +x; des(true); return; }
    acao(op, x, y);
  });
  lcd.addEventListener('scroll', (e) => { if (e.target.classList && e.target.classList.contains('l-jbi')) ui.jbiY = e.target.scrollTop; }, true);
  function acao(op, x, y) {
    if (op === 'k') return tecla(x);
    if (op === 'pull') { ui.pull = ui.pull === x ? null : x; ui.sub = null; return des(true); }
    if (op === 'pri') { ui.sub = ui.sub === x ? null : x; ui.pull = null; return des(true); }
    if (op === 'tela') { if (x === 'jobNovo') ui.novo = { nome: '', com: '' }; return irTela(x); }
    if (op === 'enter') return tecla('enter'); if (op === 'cancel') return tecla('cancel');
    if (op === 'reset') { c({ tipo: 'alarmReset' }); return; }
    if (op === 'cmaster') { ui.pull = ui.sub = null; c({ tipo: 'job.chamarMaster' }).then(() => irTela('job')); return; }
    if (op === 'topo' || op === 'fim') { ui.pull = null; c({ tipo: 'cursor', i: op === 'topo' ? 0 : linhas().length - 1 }); return des(true); }
    if (op === 'chk') { ui.pull = null; c({ tipo: 'checkRun', on: !R.chk }); return des(true); }
    if (op === 'row') { ui.lin = +x; return des(true); }
    if (op === 'ciclo') { c({ tipo: 'ciclo', c: x }); return; }
    if (op === 'seg') { const ord = ['OPERATION', 'EDITING', 'MANAGEMENT']; if (ord.indexOf(x) <= ord.indexOf(L.seg)) { c({ tipo: 'seg', m: x }); return; } return pedirTxt(`USER ID (${x} MODE)`, '', 16, (s) => c({ tipo: 'seg', m: x, senha: s })); }
    if (op === 'jobSel') { const j = L.jobs[ui.lin]; if (j) c({ tipo: 'job.sel', nome: j.nome }).then((r) => { if (r.ok !== false) irTela('job'); }); return; }
    if (op === 'jobMaster') { const j = L.jobs[ui.lin]; if (j) c({ tipo: 'job.master', nome: j.nome }); return; }
    if (op === 'jobApaga') { const j = L.jobs[ui.lin]; if (j) c({ tipo: 'job.excluir', nome: j.nome }); return; }
    if (op === 'jobCopia') { const j = L.jobs[ui.lin]; if (j) pedirTxt('COPY: NEW JOB NAME', j.nome.slice(0, 26) + '-2', 32, (s) => c({ tipo: 'job.copiar', nome: j.nome, novo: s })); return; }
    if (op === 'novoNome') return pedirTxt('JOB NAME', ui.novo.nome, 32, (s) => { ui.novo.nome = s; });
    if (op === 'novoCom') return pedirTxt('COMMENT', ui.novo.com, 32, (s) => { ui.novo.com = s; });
    if (op === 'novoOk') { c({ tipo: 'job.novo', nome: ui.novo.nome, coment: ui.novo.com }).then((r) => { if (r.ok !== false) irTela('job'); }); return; }
    if (op === 'arc') { const f = (ui.tela === 'asf' ? L.asf : L.aef)[+x]; return pedirNum(`${ui.tela.toUpperCase()}#(${x})  ${y === 'ac' ? 'CURRENT (A)' : y === 'avp' ? 'VOLTAGE (%)' : 'TIMER (s)'}`, f[y], y === 'ac' ? 1 : y === 'avp' ? 50 : 0, y === 'ac' ? 999 : y === 'avp' ? 150 : 10, y === 't' ? 2 : 0, (v) => c({ tipo: 'arc.set', arq: ui.tela, n: +x, [y]: v })); }
    if (op === 'var') return pedirNum(`${x}${p3(+y)}`, L.vars[x][+y], -2147483648, 2147483647, x === 'R' ? 3 : 0, (v) => c({ tipo: 'var.set', v: x, i: +y, x: v }));
    if (op === 'ot') { if (!ui.inter) { aviso('Para forçar uma saída: aperte [INTERLOCK] (fica travada) e então toque no estado da saída ([INTERLOCK]+[SELECT] no pendant real). Só em TEACH.'); return; } ui.inter = false; lamp(); c({ tipo: 'saida', n: +x, on: !R.OT[+x - 1] }); return; }
    if (op === 'posC') { const o = ['PULSE', 'ROBOT', 'USER']; ui.posC = o[(o.indexOf(ui.posC) + 1) % 3]; return des(true); }
    if (op === 'edAbrir') { ui.edN = ui.tela === 'tool' ? ui.lin : ui.lin + 1; ui.tela = ui.tela === 'tool' ? 'toolEd' : 'ufEd'; return des(true); }
    if (op === 'edUsar') { c(ui.tela === 'tool' ? { tipo: 'tool', n: ui.lin } : { tipo: 'user', n: ui.lin + 1 }); return; }
    if (op === 'edNome') { const tl = ui.tela === 'toolEd'; return pedirTxt('NAME', (tl ? L.tools : L.ufs)[ui.edN].nome, 16, (s) => c({ tipo: tl ? 'tool.set' : 'uf.set', n: ui.edN, nome: s })); }
    if (op === 'edCampo') { const tl = ui.tela === 'toolEd'; return pedirNum(x.toUpperCase(), (tl ? L.tools : L.ufs)[ui.edN][x], -9999, 9999, 3, (v) => c({ tipo: tl ? 'tool.set' : 'uf.set', n: ui.edN, [x]: v })); }
    if (op === 'calIni') { c({ tipo: 'cal.iniciar', metodo: ui.tela === 'toolEd' ? 'tool5' : 'uf3', n: ui.edN }).then((r) => { if (r.ok !== false) { ui.tela = 'toolCal'; des(true); } }); return; }
    if (op === 'calPt') { c({ tipo: 'cal.ponto', k: +x }); return; }
    if (op === 'calOk') { const tl = L.cal && L.cal.metodo === 'tool5'; c({ tipo: 'cal.salvar' }).then((r) => { if (r.ok !== false) { ui.tela = tl ? 'toolEd' : 'ufEd'; des(true); } }); return; }
    if (op === 'calCancel') { const tl = L.cal && L.cal.metodo === 'tool5'; c({ tipo: 'cal.cancelar' }); ui.tela = tl ? 'toolEd' : 'ufEd'; return des(true); }
    if (op === 'grp') { ui.inform = { g: x }; return des(true); }
    if (op === 'ins') { const I = INS[x], v = {}; for (const f of I.f) v[f.k] = f.t === 'job' ? ((L.jobs.find((j) => j.nome !== R.job) || L.jobs[0]).nome) : f.v; ui.inform = null; if (I.f.length) ui.det = { ins: x, v }; else ui.buf = { txt: I.txt(v), novo: true }; return des(true); }
    if (op === 'campo') { const d = ui.det, f = INS[d.ins].f[+x];
      if (f.t === 'num') return pedirNum(f.r, d.v[f.k], f.min, f.max, f.dec, (v) => { d.v[f.k] = v; });
      if (f.t === 'sel') { d.v[f.k] = f.o[(f.o.indexOf(d.v[f.k]) + 1) % f.o.length]; return des(true); }
      if (f.t === 'job') { const ns = L.jobs.map((j) => j.nome); d.v[f.k] = ns[(ns.indexOf(d.v[f.k]) + 1) % ns.length]; return des(true); }
      return pedirTxt(f.r, d.v[f.k], f.max, (s) => { d.v[f.k] = s; }); }
    if (op === 'buf') { if (!teach()) return; if (ui.buf && !ui.buf.mov) return pedirTxt('INFORM (linha de edição)', ui.buf.txt, 60, (s) => { ui.buf.txt = s; }, false); return; }
    if (op === 'ensVel') { const e = L.ens, j = e.k === 'MOVJ'; return pedirNum(j ? 'PLAY SPEED  VJ= (%)' : 'PLAY SPEED  V= (cm/min)', j ? e.vj : e.v, j ? 0.01 : 1, j ? 100 : 9000, j ? 2 : 0, (v) => c({ tipo: 'ens.vel', v })); }
    if (op === 'bufVel') { const b = ui.buf, j = b.k === 'MOVJ'; return pedirNum(j ? 'VJ= (%)' : 'V= (cm/min)', j ? b.vj : b.v, j ? 0.01 : 1, j ? 100 : 9000, j ? 2 : 0, (v) => { if (j) b.vj = v; else b.v = v; }); }
    if (op === 'bufPl') { const b = ui.buf; return pedirNum('PL= (0 a 8; 9 = UNUSED)', b.pl === undefined || b.pl === '' ? 9 : b.pl, 0, 9, 0, (v) => { b.pl = v === 9 ? '' : v; }); }
    if (op === 'tcBack') { ui.tecl.txt = ui.tecl.txt.slice(0, -1); return des(true); }
    if (op === 'tcLimpa') { ui.tecl.txt = ''; return des(true); }
  }

  // ---------------------------------------------------------------- teclas do aparelho
  function lamp() {
    for (const k of ['insert', 'modify', 'delete']) host.querySelector(`[data-k="${k}"]`).classList.toggle('on', ui.lamp === k);
    host.querySelector('[data-k="shift"]').classList.toggle('trav', ui.shift); host.querySelector('[data-k="shift2"]').classList.toggle('trav', ui.shift); host.querySelector('[data-k="inter"]').classList.toggle('trav', ui.inter);
  }
  function enter() {
    if (ui.num) return confirmaNum();
    if (ui.tecl) { const k = ui.tecl; ui.tecl = null; k.ok(k.maiusc ? k.txt.toUpperCase() : k.txt); return des(true); }
    if (ui.det) { ui.buf = { txt: INS[ui.det.ins].txt(ui.det.v), novo: true }; ui.det = null; return des(true); }
    if (ui.tela === 'jobList') return acao('jobSel'); if (ui.tela === 'tool' || ui.tela === 'uf') return acao('edAbrir'); if (ui.tela === 'jobNovo') return acao('novoOk');
    if (ui.tela !== 'job') return;
    if (!teach()) { aviso('Edição só com a chave em TEACH.'); return; }
    const pc = R.pc, ls = linhas(), b = ui.buf, fimJob = pc === ls.length - 2, feito = () => { ui.buf = null; ui.lamp = ''; lamp(); des(true); };
    if (ui.lamp === 'delete') { c({ tipo: 'lin.excluir', i: pc }).then(feito); return; }
    if (b && b.i !== undefined) { c(b.mov ? { tipo: 'mov.alterar', i: b.i, k: b.k, vj: b.vj, v: b.v, pl: b.pl === undefined ? '' : b.pl } : { tipo: 'lin.alterar', i: b.i, txt: b.txt }).then(feito); return; }
    if (ui.lamp === 'modify') { c({ tipo: 'ens.modificar', i: pc }).then(feito); return; }
    if (ui.lamp === 'insert' || fimJob || (pc === ls.length - 1)) { const apos = pc === ls.length - 1 ? pc - 1 : pc; c(b && b.novo ? { tipo: 'lin.inserir', apos, txt: b.txt } : { tipo: 'ens.inserir', apos }).then(feito); return; }
    aviso('No meio do job, aperte [INSERT] (a lâmpada acende) e depois [ENTER]. Só na última linha antes do END o [ENTER] sozinho acrescenta.');
  }
  function selecionar() {
    if (ui.num || ui.tecl) return enter();
    if (ui.tela === 'jobList') return acao('jobSel'); if (ui.tela === 'tool' || ui.tela === 'uf') return acao('edAbrir');
    if (ui.tela !== 'job' || !teach()) return;
    const l = linhas()[R.pc]; if (!l) return;
    if (ui.col !== 'x') { ui.col = 'x'; return des(true); }
    if (l.t === 'mov') { ui.buf = { i: R.pc, mov: true, k: l.k, vj: l.vj || L.ens.vj, v: l.v || L.ens.v, pl: l.pl }; return des(true); }
    if (l.t === 'ins') return pedirTxt('INFORM (editar a linha)', l.txt, 60, (s) => { ui.buf = { i: R.pc, txt: s }; }, false);
    aviso('As linhas NOP e END não são editáveis.');
  }
  function numerica(d) {
    if (ui.num) { const n = ui.num; if (d === '-') n.txt = n.txt.startsWith('-') ? n.txt.slice(1) : '-' + n.txt; else if (d !== '.' || !n.txt.includes('.')) n.txt += d; return des(true); }
    if (ui.tecl) { if (ui.tecl.txt.length < ui.tecl.max) ui.tecl.txt += d; return des(true); }
    if (ui.tela === 'job' && teach() && !ui.buf) {              // atalhos da aplicação de arco
      if (d === '8') { ui.det = { ins: 'ARCON', v: { m: 'AC=', ac: 110, avp: 100, asf: 1 } }; return des(true); }
      if (d === '5') { if (ui.inter) { ui.inter = false; lamp(); c({ tipo: 'gasTeste', on: !R.cel.gas }); return; } ui.buf = { txt: 'ARCOF', novo: true }; return des(true); }
      if (d === '1') { ui.det = { ins: 'TIMER', v: { t: 1 } }; return des(true); }
    }
  }
  function tecla(k) {
    if (!R) return;
    if (k[0] === 'n' && k.length === 2) return numerica(k[1]);
    switch (k) {
      case 'emerg': c({ tipo: 'emerg', on: !R.emerg }); return;
      case 'start': c({ tipo: 'start' }); return;
      case 'servo': c({ tipo: 'servoPronto' }); return;
      case 'coord': if (ui.shift) { ui.shift = false; lamp(); return R.coord === 'USER' ? irTela('uf') : irTela('tool'); } c({ tipo: 'coord' }); return;
      case 'fast': c({ tipo: 'velMan', dir: 1 }); return; case 'slow': c({ tipo: 'velMan', dir: -1 }); return;
      case 'alta': c({ tipo: 'altaVel', on: !R.alta }); return;
      case 'shift': case 'shift2': ui.shift = !ui.shift; lamp(); return des(true);
      case 'inter': ui.inter = !ui.inter; lamp(); return des(true);
      case 'motion': if (!teach()) return; if (ui.buf && ui.buf.mov) { const ks = ['MOVJ', 'MOVL', 'MOVC'], b = ui.buf; b.k = ks[(ks.indexOf(b.k) + 1) % 3]; if (b.k === 'MOVJ') b.vj = b.vj || L.ens.vj; else b.v = b.v || L.ens.v; return des(true); } c({ tipo: 'ens.tipo' }); return;
      case 'inform': if (ui.tela !== 'job') irTela('job'); if (!teach()) { aviso('INFORM LIST: só em TEACH, na janela JOB CONTENT.'); return; } ui.inform = ui.inform ? null : { g: null }; ui.det = null; return des(true);
      case 'insert': case 'modify': case 'delete': if (!teach()) { aviso('Edição só com a chave em TEACH.'); return; } ui.lamp = ui.lamp === k ? '' : k; lamp(); return des(true);
      case 'enter': return enter();
      case 'select': return selecionar();
      case 'cancel': if (ui.num || ui.tecl) { ui.num = ui.tecl = null; } else if (ui.det || ui.inform || ui.sub || ui.pull) { ui.det = ui.inform = ui.sub = ui.pull = null; } else if (ui.buf || ui.lamp) { ui.buf = null; ui.lamp = ''; lamp(); } else c({ tipo: 'msgLimpa' }); return des(true);
      case 'mainmenu': ui.sub = ui.sub ? null : 'JOB'; ui.pull = null; return des(true);
      case 'area': ui.col = ui.col === 'n' ? 'x' : 'n'; return des(true);
      case 'page': { const max = ui.tela.startsWith('var') ? (ui.tela === 'varB' || ui.tela === 'varI' ? 2 : 1) : ui.tela === 'gpin' || ui.tela === 'gpout' ? 4 : ui.tela === 'spec' || ui.tela === 'tool' ? 2 : 1; ui.pg = (ui.pg + (ui.shift ? max - 1 : 1)) % max; ui.lin = ui.pg * 8; ui.shift = false; lamp(); return des(true); }
      case 'direct': { const l = linhas()[R.pc]; const m = l && /ASF#\((\d)\)|AEF#\((\d)\)/.exec(l.txt); if (ui.tela === 'job' && m) return irTela(m[1] ? 'asf' : 'aef'); const j = l && /JOB:([A-Z0-9_-]+)/.exec(l.txt); if (ui.tela === 'job' && j) { c({ tipo: 'job.sel', nome: j[1] }); return; } aviso('DIRECT OPEN: ponha o cursor em uma linha com CALL JOB: ou com ASF#( ) / AEF#( ).'); return; }
      case 'weld': c({ tipo: 'weld' }).then((r) => { if (r.ok === false) aviso('WELD ON/OFF habilita o arco durante a conferência em TEACH. Em PLAY o arco é sempre executado (a não ser em CHECK-RUN).'); }); return;
      case 'cu': case 'cd': { const d = k === 'cu' ? -1 : 1;
        if (ui.tela === 'job') { if (ui.shift && teach() && !ui.buf) { c({ tipo: 'ens.vel', dir: -d }); return; } if (R.E === 'rodando') return; ui.buf = null; const n = Math.max(0, Math.min(linhas().length - 1, R.pc + d * (ui.shift ? 8 : 1))); R.pc = n; c({ tipo: 'cursor', i: n }); return des(true); }
        const max = ui.tela === 'jobList' ? L.jobs.length : ui.tela === 'tool' ? 16 : ui.tela === 'uf' ? 8 : 0; if (max) { ui.lin = Math.max(0, Math.min(max - 1, ui.lin + d)); ui.pg = ui.tela === 'jobList' ? 0 : Math.floor(ui.lin / 8); } return des(true); }
      case 'cl': case 'cr': ui.col = k === 'cl' ? 'n' : 'x'; return des(true);
      case 'simple': case 'multi': case 'assist': case 'aux': case 'robot': case 'exaxis': case 'e-': case 'e+': case '8-': case '8+': aviso(`A tecla [${k.toUpperCase()}] não tem função neste simulador (um robô R1, sem eixos externos).`); return;
    }
  }
  // teclas que precisam ficar apertadas (eixos, FWD, BWD, TEST START, FEED, RETRACT) e botão HOLD
  function segurar(k, on) {
    if (/^j\d[+-]$/.test(k)) return c({ tipo: 'jog', i: +k[1], dir: on ? (k[2] === '+' ? 1 : -1) : 0 });
    if (k === 'fwd') return c({ tipo: 'fwd', on, interlock: ui.inter });
    if (k === 'bwd') return c({ tipo: 'bwd', on });
    if (k === 'test') { if (on && !ui.inter) { aviso('[TEST START] só funciona junto com [INTERLOCK]: aperte [INTERLOCK] (fica travada) e segure [TEST START].'); return; } return c({ tipo: 'test', on }); }
    if (k === 'n9' || k === 'n6') { if (ui.num || ui.tecl) { if (on) numerica(k[1]); return; } return c({ tipo: 'arame', dir: on ? (k === 'n9' ? 1 : -1) : 0 }); }
    if (k === 'hold') return c({ tipo: 'hold', on });
  }
  host.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]'), m = e.target.closest('[data-modo]'), hb = e.target.closest('[data-hab]');
    if (m) { c({ tipo: 'modo', m: m.dataset.modo }); ui.buf = null; ui.lamp = ''; lamp(); return; }
    if (hb) { c({ tipo: 'habil', pos: +hb.dataset.hab }); return; }
    if (!b) return; const k = b.dataset.k;
    if (SEGURAR.has(k) || k === 'hold') {
      e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* */ } b.classList.add('press'); segurar(k, true);
      clearInterval(tSeg); tSeg = setInterval(() => c({ tipo: 'vivo' }), 180);
      const solta = () => { b.classList.remove('press'); clearInterval(tSeg); segurar(k, false); b.removeEventListener('pointerup', solta); b.removeEventListener('pointercancel', solta); if ((k === 'fwd' || k === 'test') && ui.inter) { ui.inter = false; lamp(); } };
      b.addEventListener('pointerup', solta); b.addEventListener('pointercancel', solta); return;
    }
    tecla(k);
  });
  document.addEventListener('keydown', (e) => {
    if (!ui.num && !ui.tecl) return; if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.key === 'Enter') { e.preventDefault(); enter(); } else if (e.key === 'Escape') tecla('cancel');
    else if (e.key === 'Backspace') { e.preventDefault(); const o = ui.num || ui.tecl; o.txt = o.txt.slice(0, -1); des(true); }
    else if (ui.num && /^[0-9.-]$/.test(e.key)) numerica(e.key);
    else if (ui.tecl && e.key.length === 1 && ui.tecl.txt.length < ui.tecl.max) { ui.tecl.txt += ui.tecl.maiusc ? e.key.toUpperCase() : e.key; des(true); }
  });

  function aparelho() {
    const ang = { REMOTE: -50, PLAY: 0, TEACH: 50 }[R.modo]; $('.pp-chave .disco i').style.transform = `rotate(${ang}deg)`;
    host.querySelectorAll('[data-modo]').forEach((b) => b.classList.toggle('at', b.dataset.modo === R.modo));
    $('.pp-bot.start').classList.toggle('on', R.E === 'rodando'); $('.pp-bot.hold').classList.toggle('on', !!R.hold);
    $('.pp-emerg').classList.toggle('on', R.emerg);
    const led = $('#ppLed'), sv = host.querySelector('[data-k="servo"]'); led.classList.toggle('on', R.servo === 2); led.classList.toggle('pisca', R.servo === 1); sv.classList.toggle('on', R.servo === 2); sv.classList.toggle('pisca', R.servo === 1);
    host.querySelector('[data-k="weld"]').classList.toggle('on', R.weld); host.querySelector('[data-k="alta"]').classList.toggle('trav', R.alta);
    host.querySelectorAll('[data-hab]').forEach((b) => b.classList.toggle('at', +b.dataset.hab === R.habil));
  }
  try { if (localStorage.getItem('gp25LcdOn')) setTimeout(() => ampliar(true), 300); } catch (e) { /* */ }
  window.addEventListener('resize', () => { if (!jan.hidden) aplicaJan(); });

  return {
    rapido(r) { R = r; if (L) { aparelho(); des(false); } },
    lento(l) { L = l; if (ui.tela === 'toolCal' && !l.cal) ui.tela = 'tool'; if (R) { aparelho(); des(true); } },
    ampliar, ampliada: () => !jan.hidden, tecla, segurar, acao, ui, irTela,
  };
}
