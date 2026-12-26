// Tela do PC do TBEN-L-SIM: painel do módulo, abas da porta, comandos da célula e a cena 3D (cena3d.js).
// A cena é a mesma que a página do celular usa na realidade virtual (vr.js).
import { criarCena } from './cena3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = s => document.querySelector(s);
let PORTS = [], DEV = {}, MODELS = {}, VDS_TXT = [], EVTS = [], S = null, sel = 0, tab = 'pd', ws = null, driverEnabled = false, portSig = '';

/* ================= Cena 3D ================= */
const view = $('#view');
let cena;
try {
  cena = criarCena(view, {
    aoClicar(n) { selectPort(n); if (innerWidth <= 960) $('.detail').scrollIntoView({behavior:'smooth', block:'start'}); },
    aoMexer() { if (vr) vr.sairDoEspelho(); },
  });
} catch (e) { view.insertAdjacentHTML('afterbegin', '<p class="err-load">Não foi possível iniciar o 3D neste navegador: ' + e.message + '</p>'); throw e; }

/* ================= Utilidades de dados ================= */
const u16 = (b,o) => (b[o]<<8) | b[o+1];
const getF = (buf,f) => f.t==='bit' ? (buf[f.b]>>f.i)&1 : f.t==='u8' ? buf[f.b] : u16(buf,f.b);
function setF(buf,f,v){
  if (f.t==='bit'){ if (v) buf[f.b] |= (1<<f.i); else buf[f.b] &= ~(1<<f.i); }
  else if (f.t==='u8') buf[f.b] = Math.max(0, Math.min(f.max||255, v|0));
  else { v = Math.max(0, Math.min(f.max||65535, Math.round(v))); buf[f.b] = v>>8; buf[f.b+1] = v&255; }
}
const hex = arr => arr && arr.length ? arr.map(v => v.toString(16).toUpperCase().padStart(2,'0')).join(' ') : 'sem dados';
const addr = f => f.t === 'bit' ? `${f.b}.${f.i}` : `${f.b}`;
const typ = f => f.t === 'bit' ? 'BOOL' : f.t === 'u8' ? 'USINT' : 'UINT';
const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

/* ================= Log ================= */
const logEl = $('#log');
function addLog(e){
  const li = document.createElement('li'); li.className = e.kind || 'info';
  const t = document.createElement('time'); t.textContent = new Date(e.t).toLocaleTimeString('pt-BR');
  const s = document.createElement('span'); s.textContent = e.text;
  li.append(t, s); logEl.prepend(li);
  while (logEl.children.length > 120) logEl.lastChild.remove();
}

/* ================= Módulo e detalhe ================= */
const portsEl = $('#ports');
function buildPorts(){
  portsEl.innerHTML = '';
  PORTS.forEach(p => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'port'; b.dataset.port = p.n; b.setAttribute('aria-pressed', p.n === sel);
    b.innerHTML = `<span class="sock" aria-hidden="true"></span><span><span class="pid">X${p.n}</span> <span class="pname">${p.tag}</span><br><span class="pname">${p.name}</span></span><span class="pleds"><span class="led" data-l="c"></span><span class="led" data-l="e"></span></span>`;
    b.addEventListener('click', () => selectPort(p.n));
    portsEl.append(b);
  });
}
function selectPort(n){ sel = n; portsEl.querySelectorAll('.port').forEach(b => b.setAttribute('aria-pressed', +b.dataset.port === n)); buildDetail(); }
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  tab = b.dataset.tab; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); buildDetail();
}));

function buildDetail(){
  if (!PORTS.length) return;
  const p = PORTS[sel], d = DEV[p.dev], body = $('#dBody');
  $('#dPort').textContent = 'X' + p.n; $('#dName').textContent = `${p.tag} ${p.name}`; $('#dDev').textContent = `${S ? S.ports[sel].dev.product : d.product}  |  slot ${p.n+1}, subslot 1, IOL_CALL porta ${p.n+1}`;
  body.innerHTML = '';
  if (tab === 'pd'){
    const manual = S && S.mode === 'manual';
    body.innerHTML = `<div class="raw">
      <span class="cap">Entrada</span><span><code data-raw="in"></code></span>
      <span class="cap">PQI</span><span><code data-raw="pqi"></code><span class="pqb"><i data-q="7">PQ</i><i data-q="6">DevCom</i><i class="err" data-q="5">DevErr</i></span></span>
      <span class="cap">Saída</span><span><code data-raw="out"></code></span></div>
      <p class="note">No CODESYS: entrada com ${p.inLen} byte(s) de dados + PQI no byte ${p.inLen}; saída com ${p.outLen} byte(s). Valores de 16 bits em big-endian.</p>`;
    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Byte.bit</th><th>Sinal</th><th>Tipo</th><th style="text-align:right">Valor</th></tr></thead>';
    const tb = document.createElement('tbody');
    const group = (label, fields, dir) => {
      if (!fields.length) return;
      tb.insertAdjacentHTML('beforeend', `<tr class="grp"><td colspan="4">${label}</td></tr>`);
      fields.forEach((f, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td class="addr">${addr(f)}</td><td>${f.l}</td><td class="addr">${typ(f)}</td><td class="val"></td>`;
        const cell = tr.lastChild;
        if (dir === 'out' && manual){
          const inp = document.createElement('input');
          const cur = () => (S && S.io.OUT[sel]) ? S.io.OUT[sel].slice() : new Array(p.outLen).fill(0);
          if (f.t === 'bit'){ inp.type = 'checkbox'; inp.checked = !!getF(cur(), f); inp.addEventListener('change', () => { const o = cur(); setF(o, f, inp.checked ? 1 : 0); send({t:'out', port:sel, data:o}); }); }
          else { inp.type = 'number'; inp.min = 0; inp.max = f.max || 255; inp.value = getF(cur(), f); inp.addEventListener('input', () => { const o = cur(); setF(o, f, +inp.value || 0); send({t:'out', port:sel, data:o}); }); }
          inp.setAttribute('aria-label', f.l); cell.append(inp);
        } else cell.dataset.f = dir + ':' + i;
        tb.append(tr);
      });
    };
    group('Entradas do device para o controlador', d.in, 'in');
    group(manual ? 'Saídas para o device (edite no modo manual)' : 'Saídas do controlador para o device', d.out, 'out');
    t.append(tb); body.append(t);
    refreshDetail();
  } else if (tab === 'port'){
    buildPortTab(body);
  } else if (tab === 'ev'){
    const list = EVTS[sel] || [];
    if (!list.length){ body.innerHTML = '<p class="note">Nenhum evento IO-Link nesta porta ainda. Injete uma falha ou troque o device para ver os eventos.</p>'; return; }
    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Hora</th><th>Código</th><th>Evento</th><th>Tipo</th></tr></thead>';
    const tb = document.createElement('tbody');
    list.forEach(e => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="addr">${new Date(e.t).toLocaleTimeString('pt-BR')}</td><td class="code">0x${e.code.toString(16).toUpperCase().padStart(4,'0')}</td><td>${e.text}<br><span class="addr">${e.origin}, ${e.mode}</span></td><td>${e.type}</td>`;
      tb.append(tr);
    });
    t.append(tb); body.append(t);
  } else if (tab === 'isdu'){
    body.innerHTML = '<p class="note">Lendo parâmetros…</p>';
    send({t:'isduList', port:sel});
  } else {
    body.insertAdjacentHTML('beforeend', '<p class="note">Injete uma falha e observe PQI, LEDs, log, o diagnóstico no CODESYS e a reação do programa. Falhas do device ficam travadas até o controlador mandar o bit de reset.</p>');
    const wrap = document.createElement('div'); wrap.className = 'faults';
    [{k:'disc', l:'Desconectar o device da porta'}, {k:'short', l:'Curto na alimentação L+ da porta'}, ...d.faults].forEach(it => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ftog'; b.dataset.k = it.k;
      b.innerHTML = `<span>${it.l}</span><span class="st"></span>`;
      b.addEventListener('click', () => { const on = !(S && S.ports[sel][it.k]); send({t:'fault', port:sel, k:it.k, v:on, label:it.l.toLowerCase()}); });
      wrap.append(b);
    });
    body.append(wrap);
    const m = MODELS[p.dev];
    body.insertAdjacentHTML('beforeend', `<h3 class="sub">Troca de device</h3><p class="note">O device novo chega com parâmetros de fábrica. Observe a validação e o Data Storage na aba Porta.</p>`);
    const acts = document.createElement('div'); acts.className = 'actions';
    [[0, `Trocar por ${m[0].pid} novo`], [1, `Trocar por ${m[1].pid}`]].forEach(([alt, label]) => {
      const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn'; bt.textContent = label;
      bt.addEventListener('click', () => send({t:'replace', port:sel, alt}));
      acts.append(bt);
    });
    body.append(acts);
    refreshDetail();
  }
}
const STATE_TXT = {OPERATE:['Operando (OPERATE)','ok'], STARTUP:['Partida (STARTUP)','warn'], PREOPERATE:['Pré-operação (PREOPERATE)','warn'],
  SEM_DEVICE:['Sem device','err'], ERRO_VALIDACAO:['Erro de validação','err'], CURTO:['Curto em L+','err'], DESATIVADA:['Desativada','']};
const h4 = v => '0x' + v.toString(16).toUpperCase().padStart(4,'0');
const h6 = v => '0x' + v.toString(16).toUpperCase().padStart(6,'0');
function portLocked(){ return S && S.mode === 'codesys' && S.pn && S.pn.ar && S.pn.cfgPlc; }   // no EtherNet/IP a configuração das portas vem da tela
function buildPortTab(body){
  const st = S ? S.ports[sel] : null; if (!st) return;
  portSig = JSON.stringify([st.cfg, portLocked()]);
  body.innerHTML = '<div id="portStatus"></div>';
  const locked = portLocked();
  const m = MODELS[PORTS[sel].dev];
  const f = document.createElement('div'); f.className = 'form';
  f.innerHTML = `<h3 class="sub">Configuração da porta</h3>
    <p class="note">${locked ? 'O CODESYS está conectado: a configuração vem do CLP no registro 0x0200 (parâmetros do módulo no CODESYS).' : 'Sem CODESYS conectado a configuração é feita aqui. Ao conectar, vale a que o CLP enviar.'}</p>
    <fieldset ${locked ? 'disabled' : ''}>
    <label>Modo<select id="cMode"><option value="1">IO-Link</option><option value="0">Desativada</option></select></label>
    <label>Validação e backup<select id="cVds">${VDS_TXT.map((t,i) => `<option value="${i}">${t}</option>`).join('')}</select></label>
    <label>Tempo de ciclo (ms)<input id="cCyc" type="number" min="0" max="100" title="0 = mínimo do device"></label>
    <label>Vendor ID esperado<input id="cVid" type="text" inputmode="text" spellcheck="false"></label>
    <label>Device ID esperado<select id="cDid">${m.map(x => `<option value="${x.did}">${h6(x.did)} (${x.pid})</option>`).join('')}</select></label>
    <div class="actions"><button type="button" class="btn" id="cApply">Aplicar e reiniciar a porta</button></div>
    </fieldset>`;
  body.append(f);
  $('#cMode').value = st.cfg.mode; $('#cVds').value = st.cfg.vds; $('#cCyc').value = st.cfg.cycle; $('#cVid').value = h4(st.cfg.vid); $('#cDid').value = st.cfg.did;
  $('#cApply').addEventListener('click', () => {
    const vid = parseInt($('#cVid').value, 16);
    send({t:'cfg', port:sel, cfg:{mode:+$('#cMode').value, vds:+$('#cVds').value, cycle:Math.round(+$('#cCyc').value || 0), vid: Number.isFinite(vid) ? vid : -1, did:+$('#cDid').value}});
  });
  body.insertAdjacentHTML('beforeend', '<h3 class="sub">Data Storage</h3><div id="dsInfo"></div>');
  const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'btn'; clr.textContent = 'Apagar Data Storage da porta';
  clr.addEventListener('click', () => send({t:'dsClear', port:sel}));
  body.append(clr);
  refreshPortTab();
}
function refreshPortTab(){
  const st = S.ports[sel], box = $('#portStatus'); if (!box) return;
  const [txt, cls] = STATE_TXT[st.state] || [st.state, ''];
  const vMis = st.cfg.vds >= 1 && st.dev.vid !== st.cfg.vid, dMis = st.cfg.vds >= 1 && st.dev.did !== st.cfg.did;
  box.innerHTML = `<dl class="kv">
    <dt>Estado da porta</dt><dd><span class="badge ${cls}">${txt}</span></dd>
    <dt>Device conectado</dt><dd>${st.state === 'SEM_DEVICE' || st.state === 'CURTO' ? 'nenhum' : st.dev.pid}</dd>
    <dt>Vendor ID / Device ID</dt><dd><span class="${vMis ? 'mism' : ''}">${h4(st.dev.vid)}</span> / <span class="${dMis ? 'mism' : ''}">${h6(st.dev.did)}</span></dd>
    <dt>Número de série</dt><dd>${st.dev.serial}</dd>
    <dt>Tempo de ciclo efetivo</dt><dd>${st.cycleMs} ms</dd>
    <dt>Configuração vinda de</dt><dd>${st.cfgSrc}</dd></dl>`;
  const ds = $('#dsInfo');
  if (st.cfg.vds < 2) ds.innerHTML = '<p class="note">Data Storage inativo: precisa de "Tipo compatível com Backup + Restore" ou "com Restore".</p>' + (st.backup ? '<p class="note">Existe um backup guardado, mas ele não é usado neste modo.</p>' : '');
  else if (!st.backup) ds.innerHTML = '<p class="note">Sem backup. O próximo device aceito na porta vira a referência.</p>';
  else {
    const names = {24:'Tag da aplicação', 60:'Ponto de comutação SP1', 64:'Rampa de aceleração', 80:'Velocidade máxima'};
    ds.innerHTML = `<dl class="kv"><dt>Backup de</dt><dd>${st.backup.pid} (${h6(st.backup.did)})</dd>` +
      Object.entries(st.backup.params).map(([k, v]) => `<dt>${h4(+k)} ${names[k] || ''}</dt><dd>${v === '' ? '(vazio)' : v}</dd>`).join('') + '</dl>';
  }
}
function renderIsdu(msg){
  if (tab !== 'isdu' || msg.port !== sel) return;
  const body = $('#dBody'); body.innerHTML = '';
  if (!msg.conn){ body.innerHTML = '<p class="note">A porta está sem comunicação IO-Link, então o acesso acíclico (ISDU) não responde. Remova a falha de conexão na aba Falhas.</p>'; return; }
  body.insertAdjacentHTML('beforeend', '<p class="note">O CLP acessa estes índices com IOL_CALL (registro 0xB400), porta ' + (sel + 1) + '. Escritas atualizam o Data Storage conforme a configuração da porta.</p>');
  const t = document.createElement('table');
  t.innerHTML = '<thead><tr><th>Índice</th><th>Parâmetro</th><th style="text-align:right">Valor</th></tr></thead>';
  const tb = document.createElement('tbody');
  msg.rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td class="addr">0x${r.x.toString(16).toUpperCase().padStart(4,'0')}</td><td>${r.l}${r.rw ? ' <span class="addr">(RW)</span>' : ''}</td><td class="val"></td>`;
    const cell = tr.lastChild;
    if (r.rw){
      const w = document.createElement('div'); w.className = 'isdu-w';
      const inp = document.createElement('input'); inp.value = r.v; inp.setAttribute('aria-label', r.l);
      if (r.rw === 'num'){ inp.type = 'number'; inp.min = r.min; inp.max = r.max; } else inp.maxLength = 32;
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Gravar';
      btn.addEventListener('click', () => send({t:'isduWrite', port:sel, x:r.x, v: r.rw === 'num' ? +inp.value : inp.value}));
      w.append(inp, btn); cell.append(w);
    } else cell.textContent = r.text;
    tb.append(tr);
  });
  t.append(tb); body.append(t);
}
function refreshDetail(){
  if (!S || !PORTS.length) return;
  const p = PORTS[sel], d = DEV[p.dev], body = $('#dBody');
  if (tab === 'pd'){
    const q = body.querySelector('[data-raw="in"]'); if (!q) return;
    q.textContent = hex(S.io.IN[sel]);
    body.querySelector('[data-raw="pqi"]').textContent = S.io.PQI[sel].toString(16).toUpperCase().padStart(2,'0');
    body.querySelector('[data-raw="out"]').textContent = p.outLen ? hex(S.io.OUT[sel]) : 'sem dados';
    body.querySelectorAll('[data-q]').forEach(i => i.classList.toggle('on', !!(S.io.PQI[sel] >> +i.dataset.q & 1)));
    body.querySelectorAll('[data-f]').forEach(c => {
      const [dir, i] = c.dataset.f.split(':'); const f = d[dir][+i]; const v = getF(dir === 'in' ? S.io.IN[sel] : S.io.OUT[sel], f);
      if (f.t === 'bit'){ c.textContent = v ? '1' : '0'; c.className = 'val ' + (v ? 'bit1' : 'bit0'); } else c.textContent = v;
    });
  } else if (tab === 'port'){
    const sig = JSON.stringify([S.ports[sel].cfg, portLocked()]);
    if (sig !== portSig && !body.contains(document.activeElement)) buildDetail(); else refreshPortTab();
  } else if (tab === 'fx'){
    body.querySelectorAll('.ftog').forEach(b => { const on = !!S.ports[sel][b.dataset.k]; b.setAttribute('aria-pressed', on); b.querySelector('.st').textContent = on ? 'Ativa' : 'Inativa'; });
  }
}
function refreshModule(){
  let anyErr = false;
  portsEl.querySelectorAll('.port').forEach(b => {
    const n = +b.dataset.port, st = S.ports[n];
    const c = {OPERATE:'g', STARTUP:'g blink', PREOPERATE:'g blink', SEM_DEVICE:'g blink', ERRO_VALIDACAO:'g', CURTO:'', DESATIVADA:''}[st.state];
    const e = st.state === 'CURTO' ? 'r' : st.state === 'ERRO_VALIDACAO' ? 'r blink' : (st.conn && st.status) ? 'r' : '';
    b.querySelector('[data-l="c"]').className = 'led ' + c;
    b.querySelector('[data-l="e"]').className = 'led ' + e;
    if (e || (st.state !== 'OPERATE' && st.state !== 'DESATIVADA')) anyErr = true;
  });
  $('#lErr').className = 'led ' + (anyErr ? 'r' : '');
  const pn = S.pn;
  let bus = 'led', txt;
  const eip = pn && pn.proto === 'EtherNet/IP';
  if (!pn){ txt = 'Sem rede: modo Demonstração (no HUB, inicie no modo EtherNet/IP)'; }
  else if (!pn.ipc){ bus = 'led r'; txt = 'PROFINET: driver parado (rode o servidor com sudo)'; }
  else if (pn.ar){ bus = 'led g'; txt = eip ? 'EtherNet/IP: CODESYS conectado (conexão de I/O ativa)' : 'PROFINET: CODESYS conectado (AR ativa)'; }
  else { bus = 'led g blink'; txt = eip ? `EtherNet/IP: aguardando o CLP (adapter em ${window.TBEN_IP || ''})` : 'PROFINET: aguardando o controlador'; }
  $('#lBus').className = bus; $('#busTxt').textContent = txt;
}
const NAMES = {PARADO:'Parado', AUTO:'Automático', FALHA:'Falha', 'EMERGÊNCIA':'Emergência'};
const COLS = {PARADO:'var(--yellow)', AUTO:'var(--green)', FALHA:'var(--red)', 'EMERGÊNCIA':'var(--red)'};
function refreshHud(){
  const w = S.world;
  if (S.mode === 'demo' && S.plc){
    $('#hState').textContent = NAMES[S.plc.state]; $('#hDot').style.background = COLS[S.plc.state];
    $('#hStep').textContent = S.plc.state === 'AUTO' ? S.plc.step : S.plc.state === 'PARADO' ? 'Pressione Partir para iniciar o ciclo' : 'Corrija a causa e pressione Rearmar';
    $('#hMsg').textContent = S.plc.msg;
  } else if (S.mode === 'manual'){
    $('#hState').textContent = 'Manual'; $('#hDot').style.background = 'var(--blue)';
    $('#hStep').textContent = 'Você comanda as saídas pela aba Dados de processo'; $('#hMsg').textContent = '';
  } else {
    const ar = S.pn && S.pn.ar;
    $('#hState').textContent = ar ? 'CODESYS' : 'Aguardando CODESYS'; $('#hDot').style.background = ar ? 'var(--green)' : 'var(--yellow)';
    $('#hStep').textContent = ar ? 'O programa do CLP comanda a célula' : `Saídas no estado seguro até a conexão ${S.pn && S.pn.proto === 'EtherNet/IP' ? 'EtherNet/IP' : 'PROFINET (AR)'} subir`; $('#hMsg').textContent = '';
  }
  $('#hCount').textContent = `${w.count} de 12`;
  $('#hLayer').textContent = `${Math.min(3, Math.floor(w.count/4)+1)} de 3`;
  $('#hHeight').textContent = `${Math.round(w.platY*1000)} mm`;
  $('#hDone').textContent = w.done; $('#hLost').textContent = w.lost;
}
let lastMode = null;
function onState(s){
  S = s;
  cena.atualizar(s);
  if (s.mode !== lastMode){
    lastMode = s.mode;
    document.querySelectorAll('.seg button[data-mode]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === s.mode));
    if (tab === 'pd') buildDetail();
  }
  $('#bEstop').setAttribute('aria-pressed', s.estop);
  if (document.activeElement !== $('#feed')) $('#feed').checked = s.feed;
}

/* ================= Controles ================= */
function momentary(el, key){
  const on = e => { e.preventDefault(); send({t:'pb', key, v:true}); el.classList.add('held'); };
  const off = () => { if (el.classList.contains('held')){ send({t:'pb', key, v:false}); el.classList.remove('held'); } };
  el.addEventListener('pointerdown', on); ['pointerup','pointerleave','pointercancel'].forEach(t => el.addEventListener(t, off));
  el.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on(e); });
  el.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') off(); });
}
momentary($('#bStart'), 'start'); momentary($('#bStop'), 'stop'); momentary($('#bReset'), 'reset');
$('#bEstop').addEventListener('click', () => send({t:'estop', v: !(S && S.estop)}));
$('#feed').addEventListener('change', e => send({t:'feed', v: e.target.checked}));
$('#boxH').addEventListener('change', e => send({t:'boxH', v: +e.target.value}));
$('#bScene').addEventListener('click', () => send({t:'scene'}));
document.querySelectorAll('.seg button[data-mode]').forEach(b => b.addEventListener('click', () => send({t:'mode', mode:b.dataset.mode})));


/* ================= Vistas, sinais IO-Link e painéis sobre o 3D ================= */
$('#vista').addEventListener('change', e => { if (vr) vr.sairDoEspelho(); cena.vista(e.target.value); });
$('#sinais').addEventListener('change', e => { cena.sinais(e.target.checked); try { localStorage.setItem('tben.sinais', e.target.checked ? '1' : '0'); } catch (_) {} });
try { if (localStorage.getItem('tben.sinais') === '1') { $('#sinais').checked = true; cena.sinais(true); } } catch (_) {}
function mostraHud(on){ document.querySelectorAll('#view .hud, #view .hint').forEach(el => el.hidden = !on); $('#bHud').textContent = on ? 'Ocultar informações' : 'Mostrar informações'; $('#bHud').setAttribute('aria-pressed', !on); try { localStorage.setItem('tben.hud', on ? '1' : '0'); } catch (_) {} }
$('#bHud').addEventListener('click', () => mostraHud($('#view .hud').hidden));
try { if (localStorage.getItem('tben.hud') === '0') mostraHud(false); } catch (_) {}

/* ================= Realidade virtual: QR Code, espelho do óculos e o que o óculos pode fazer ================= */
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'tbenPC' }), cena, chave: 'tben', aoEspelhar: on => { if (on) setTimeout(acompanharOculos, 0); else cena.sinais($('#sinais').checked); } }); ligarMesaVR();
let posesVR = [];
function acompanharOculos(){
  if (!vr.espelhando() || !posesVR.length) return;
  const p = posesVR.find(x => x.id === $('#espQual').value) || posesVR[0];
  cena.sinais(/· Sinais IO-Link/.test(p.ponto) || $('#sinais').checked);
}
$('#vrInterage').addEventListener('change', e => send({t:'set_vr', interage: e.target.checked}));

/* ================= Conexão ================= */
function connect(){
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => $('#offline').classList.remove('on');
  ws.onclose = () => { $('#offline').classList.add('on'); setTimeout(connect, 1500); };
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'init'){
      PORTS = m.PORTS; DEV = m.DEV; MODELS = m.MODELS; VDS_TXT = m.VDS_TXT; EVTS = m.events; driverEnabled = m.driverEnabled;
      logEl.innerHTML = ''; m.logs.forEach(addLog);
      const cs = document.querySelector('.seg button[data-mode="codesys"]');
      const eipIni = m.proto === 'EtherNet/IP';
      $('#protoNome').textContent = eipIni ? 'EtherNet/IP' : 'PROFINET';
      window.TBEN_IP = m.ip;
      cs.disabled = !driverEnabled; cs.title = !driverEnabled ? 'Sem rede no modo Demonstração' : eipIni ? `CLP EtherNet/IP: adapter em ${m.ip}` : `Controlador PROFINET na interface ${m.iface}, estação ${m.station}`;
      if (eipIni && m.eds && m.eds.length){ const a = $('#gsdLink'); a.href = '/eds/' + encodeURIComponent(m.eds[0]); a.textContent = 'Baixar EDS'; a.hidden = false; }
      else if (m.gsdml && m.gsdml.length){ const a = $('#gsdLink'); a.href = '/gsdml/' + encodeURIComponent(m.gsdml[0]); a.hidden = false; }
      buildPorts(); buildDetail();
    } else if (m.type === 'state'){ onState(m); if (document.activeElement !== $('#vrInterage')) $('#vrInterage').checked = m.vrInterage !== false; }
    else if (m.type === 'log') addLog(m.entry);
    else if (m.type === 'isduList') renderIsdu(m);
    else if (m.type === 'iolEvent'){ const l = EVTS[m.e.port]; l.unshift(m.e); if (l.length > 40) l.pop(); if (tab === 'ev' && m.e.port === sel) buildDetail(); }
    else if (m.type === 'v'){ posesVR = m.poses || []; vr.poses(posesVR); acompanharOculos(); }
  };
}
connect();

/* ================= Painel e HUD (a cena 3D tem laço próprio) ================= */
setInterval(() => { if (S){ refreshModule(); refreshHud(); refreshDetail(); } }, 120);

// só para os testes automáticos da tela (abre com ?gancho na URL)
if (new URLSearchParams(location.search).has('gancho')) window.__tben = { cena, vr, S: () => S, selectPort };
