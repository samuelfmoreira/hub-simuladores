/** Tela do simulador do SCARA Omron i4L: janela no padrão do ACE 4, cena 3D, Front Panel, Pendant T20, célula e rede. */
import { criarCena } from './cena3d.js';
import { criaFrontPanel, criaT20 } from './paineis.js';
import { MISSOES } from './missoes.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB
import { ligarMesaI4L } from './vr-mesa.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let S = null, progs = [], vars = [], rev = { progs: 0, vars: 0, mon: -1 }, tSel = 0, online = true, redeInfo = null;
const guarda = { get(k, d) { try { const v = localStorage.getItem('i4l.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('i4l.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
const VERSAO = { sim: '1.2.0', ace: '4.8.3', ev: '6.102C', ctl: 'i4L-iCS Rev B' };

async function cmd(c, quieto) {
  try {
    const r = await (await fetch('api/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })).json();
    if (!r.ok && r.msg && !quieto) aviso(r.msg);
    return r;
  } catch (e) { aviso('sem resposta do simulador'); return { ok: false }; }
}
let tAviso = 0;
function aviso(m) { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, 4200); $('#stMsg').textContent = m; }
const pega = async (u) => (await fetch(u)).json();
function segura(bt, liga, desliga) { let on = false; const d = async (e) => { e.preventDefault(); on = true; bt.classList.add('ativa'); const r = await liga(); $('#jogMsg').textContent = r && !r.ok ? (r.msg || '') : ''; }; const u = () => { if (!on) return; on = false; bt.classList.remove('ativa'); desliga(); }; bt.addEventListener('pointerdown', d); bt.addEventListener('pointerup', u); bt.addEventListener('pointerleave', u); bt.addEventListener('pointercancel', u); }

// ================================================================== cena 3D
const cena = criarCena($('#cena'), { captura: /[?&]captura=1/.test(location.search), aoApertar(a, baixo, moveu) {
  if (['s1', 's2', 's3'].includes(a)) return cmd({ tipo: 'celula', acao: 'botao', b: a, v: baixo });
  if (a === 'freio') return cmd({ tipo: 'bancada', acao: 'freio', v: baixo });
  if (baixo || moveu) return undefined;
  if (a === 's0') return cmd({ tipo: 'celula', acao: 'botao', b: 's0' });
  if (a === 'sel') return cmd({ tipo: 'celula', acao: 'sel', v: (S.cel.painel.sel % 3) + 1 });
  if (a === 'porta') return cmd({ tipo: 'celula', acao: 'porta' });
  if (a === 'fpModo') return cmd({ tipo: 'fp', acao: 'modo', v: S.rb.modo === 'auto' ? 'manual' : 'auto' });
  if (a === 'fpHP') return cmd({ tipo: 'fp', acao: 'hp' });
  if (a === 'fpEstop') return cmd({ tipo: 'fp', acao: 'estop' });
  return undefined;
} });
// realidade virtual: janela do QR Code e espelho do óculos (public/js/tela-vr.js). 
const vrTela = ligarVR({ cena, chave: 'i4l', comandoPC: criarComandoPC({ onde: $('#cenaBox'), chave: 'i4lPC' }) });   // o óculos pode ser comandado pelo teclado e pelo mouse deste PC
ligarMesaI4L();   // a mesa de comandos do óculos (aperta os botões desta tela)
$$('#vistas [data-v]').forEach((b) => { b.onclick = () => { vrTela.sairDoEspelho(); cena.vista(b.dataset.v); }; });
$$('#vistas [data-t]').forEach((b) => { b.onclick = () => { const on = !b.classList.contains('ativa'); b.classList.toggle('ativa', on); cena.alterna(b.dataset.t, on); if (b.dataset.t === 'rotulos') guarda.set('rotulos', on); if (b.dataset.t === 'locs' && on) cena.poeLocs(vars.filter((v) => v.t === 'loc')); }; });
// etiquetas do 3D começam desligadas (v1.2.0); o botão Etiquetas religa e a escolha fica gravada no navegador
{ const on = guarda.get('rotulos', false); $('#vistas [data-t=rotulos]').classList.toggle('ativa', on); cena.alterna('rotulos', on); }
function laco() { requestAnimationFrame(laco); if (S && !cena.pausado) { cena.atualiza(S, performance.now() / 1000); cena.desenha(); } }

// ================================================================== janelas flutuantes do simulador
function janela(id, botao) {
  const w = $('#' + id), barra = $('.fw-barra', w), grip = $('.fw-grip', w);
  const abre = (on) => { w.hidden = !on; if (on) { w.style.zIndex = ++janela.z; } guarda.set('win.' + id, on); };
  barra.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; w.style.transform = 'none'; w.style.zIndex = ++janela.z; barra.setPointerCapture(e.pointerId);
    const mv = (ev) => { w.style.left = Math.max(-r.width + 80, Math.min(innerWidth - 80, ev.clientX - dx)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)) + 'px'; w.style.right = 'auto'; };
    const up = () => { barra.removeEventListener('pointermove', mv); barra.removeEventListener('pointerup', up); }; barra.addEventListener('pointermove', mv); barra.addEventListener('pointerup', up); });
  if (grip) grip.addEventListener('pointerdown', (e) => { const r = w.getBoundingClientRect(); w.style.left = r.left + 'px'; w.style.right = 'auto'; w.style.transform = 'none'; grip.setPointerCapture(e.pointerId); const mv = (ev) => { w.style.width = Math.max(240, Math.min(innerWidth - r.left - 8, ev.clientX - r.left)) + 'px'; }; const up = () => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); }; grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); });
  $$('[data-fw]', w).forEach((b) => { b.onclick = () => (b.dataset.fw === 'min' ? w.classList.toggle('min') : abre(false)); });
  w.addEventListener('pointerdown', () => { w.style.zIndex = ++janela.z; });
  if (botao) $('#' + botao).onclick = () => abre(w.hidden);
  return { abre, el: w };
}
janela.z = 80;
const wFP = janela('winFP', 'btFP'), wT20 = janela('winT20', 'btT20'), wRede = janela('winRede', 'btRede'), wIni = janela('winInicio'), wCel = janela('winCel', 'btCel'), wBan = janela('winBan', 'btBan'), wMis = janela('winMis', 'btMis');
const fp = criaFrontPanel($('#fpCorpo'), cmd), t20 = criaT20($('#t20Corpo'), cmd, () => vars);
$('#btPaineis').onclick = () => { const on = document.body.classList.toggle('sem-paineis'); $('#btPaineis').textContent = on ? 'Mostrar painéis' : 'Ocultar'; };
$('#btSimular').onclick = async () => { const rodando = S && (S.sim.on || S.demo.ciclo); const r = await cmd({ tipo: 'simular', on: !rodando }); if (r.msg) aviso(r.msg); if (!rodando) cena.vista('geral'); };
// divisor entre o ACE e o 3D
{ const ace = $('#ace'), dv = $('#divisor'); const l = guarda.get('largAce', 0); if (l) ace.style.width = Math.min(l, innerWidth - 260) + 'px';
  dv.addEventListener('pointerdown', (e) => { dv.setPointerCapture(e.pointerId); const mv = (ev) => { const w = Math.max(560, Math.min(innerWidth - 240, ev.clientX)); ace.style.width = w + 'px'; }; const up = () => { dv.removeEventListener('pointermove', mv); dv.removeEventListener('pointerup', up); guarda.set('largAce', parseInt(ace.style.width, 10)); }; dv.addEventListener('pointermove', mv); dv.addEventListener('pointerup', up); }); }

// ================================================================== ACE: menus e barra de ferramentas
const ace = $('#ace'), popup = $('#acePopup');
function abrePopup(itens, x, y) {
  popup.innerHTML = itens.map((it, i) => (it === '-' ? '<hr>' : `<div data-i="${i}" class="${it.f ? '' : 'off'}${it.marca ? ' marca' : ''}">${esc(it.t)}${it.a ? `<small>${it.a}</small>` : ''}</div>`)).join('');
  popup.hidden = false; const r = ace.getBoundingClientRect(); popup.style.left = Math.min(x - r.left, r.width - 250) + 'px'; popup.style.top = (y - r.top) + 'px';
  $$('div[data-i]', popup).forEach((d) => { d.onclick = () => { const it = itens[+d.dataset.i]; fechaPopup(); if (it.f) it.f(); }; });
}
function fechaPopup() { popup.hidden = true; $$('#aceMenu span').forEach((s) => s.classList.remove('aberto')); }
addEventListener('pointerdown', (e) => { if (!popup.hidden && !e.target.closest('#acePopup') && !e.target.closest('#aceMenu')) fechaPopup(); });
const alterna = (cl, on) => { ace.classList.toggle(cl, on == null ? !ace.classList.contains(cl) : on); guarda.set('lay.' + cl, ace.classList.contains(cl)); };
['sem-mv', 'sem-multi', 'sem-dir'].forEach((c) => ace.classList.toggle(c, guarda.get('lay.' + c, false)));
const sobre = () => alert(`Automation Control Environment (ACE) ${VERSAO.ace} · Emulation Mode\neV+ ${VERSAO.ev} · ${VERSAO.ctl}\n\nEsta janela é uma reprodução didática do ACE 4 feita para o HUB de Simuladores (simulador v${VERSAO.sim}). Não é o software da Omron.`);
const MENUS = {
  File: () => [{ t: 'New V+ Program…', f: novoProg }, { t: 'New V+ Module…', f: novoModulo }, '-', { t: 'Save', a: 'Ctrl+S', f: () => salva() }, { t: 'Save All', f: salvaTudo }, { t: 'Close', f: () => fechaDoc(docAtivo) }, '-', { t: 'Import…' }, { t: 'Export…' }, { t: 'Edit Users…' }, '-', { t: 'Exit' }],
  Edit: () => [{ t: 'Undo', a: 'Ctrl+Z', f: () => { ed.focus(); document.execCommand('undo'); } }, { t: 'Redo', a: 'Ctrl+Y', f: () => { ed.focus(); document.execCommand('redo'); } }, '-', { t: 'Cut', a: 'Ctrl+X', f: () => { ed.focus(); document.execCommand('cut'); } }, { t: 'Copy', a: 'Ctrl+C', f: () => { ed.focus(); document.execCommand('copy'); } }, { t: 'Paste', a: 'Ctrl+V' }, '-', { t: 'Search and Replace', a: 'Ctrl+F', f: abreBusca }, { t: 'Comment Selection', f: () => comenta(true) }, { t: 'Uncomment Selection', f: () => comenta(false) }],
  View: () => [{ t: 'Multiview Explorer', marca: !ace.classList.contains('sem-mv'), f: () => alterna('sem-mv') }, { t: 'Project Shortcut View' }, { t: 'Toolbox' }, { t: '3D Visualizer', f: () => $('#btPaineis').click() }, '-', { t: 'Build Tab Page', f: () => multi('build') }, { t: 'Event Log', f: () => multi('log') }, { t: 'V+ Watch', f: () => multi('watch') }, { t: 'Output Tab Page', f: () => multi('out') }, '-', { t: 'V+ Jog Control', marca: !ace.classList.contains('sem-dir'), f: () => { alterna('sem-dir', false); dobra('jogc', false); } }, { t: 'Task Status Control', marca: !ace.classList.contains('sem-dir'), f: () => { alterna('sem-dir', false); dobra('tsc', false); } }, { t: 'Hide Special Tools', f: () => alterna('sem-dir', true) }, '-', { t: 'Smart Project Search' }, { t: 'Reset Window Layout', f: () => { ['sem-mv', 'sem-multi', 'sem-dir'].forEach((c) => alterna(c, false)); dobra('tsc', false); dobra('jogc', false); ace.style.width = ''; guarda.set('largAce', 0); } }],
  Insert: () => [{ t: 'V+ Module…', f: novoModulo }, { t: 'V+ Program…', f: novoProg }, { t: 'Variable…', f: () => { abreDoc('vars'); $('#varMais').click(); } }, '-', { t: 'Application Manager' }, { t: 'Vision…' }],
  Controller: () => [{ t: 'Online', a: 'Ctrl+W', marca: online, f: () => poeOnline(true) }, { t: 'Offline', a: 'Ctrl+Shift+W', marca: !online, f: () => poeOnline(false) }, { t: 'Synchronize…' }, '-', { t: 'Push V+ Memory' }, { t: 'Pull V+ Memory' }, { t: 'Check V+ Memory', f: () => { multi('build'); aviso('Check V+ Memory: a memória do controlador e o projeto estão iguais'); } }, '-', { t: 'Monitor Window', f: () => abreDoc('mon') }, { t: 'Controller Settings', f: () => abreDoc('ctrl') }, '-', { t: 'Enable Emulation Mode', marca: true }],
  Tools: () => [{ t: 'Customize Shortcut Keys…' }, { t: 'Option…' }],
  Window: () => [{ t: 'Close All Tabs', f: () => { abertos.slice().forEach((d) => fechaDoc(d, true)); } }, { t: 'Close All But This', f: () => { abertos.slice().forEach((d) => { if (d !== docAtivo) fechaDoc(d, true); }); } }, '-', ...abertos.map((d) => ({ t: tituloDoc(d), marca: d === docAtivo, f: () => abreDoc(d) }))],
  Help: () => [{ t: 'ACE Manuals (Guia do simulador)', f: () => window.open('guia.html', '_blank') }, { t: 'V+ Manuals (Guia: linguagem eV+)', f: () => window.open('guia.html', '_blank') }, '-', { t: 'About…', f: sobre }],
};
$('#aceMenu').innerHTML = Object.keys(MENUS).map((m) => `<span data-m="${m}">${m}</span>`).join('');
$$('#aceMenu span').forEach((s) => { const abre = () => { fechaPopup(); s.classList.add('aberto'); const r = s.getBoundingClientRect(); abrePopup(MENUS[s.dataset.m](), r.left, r.bottom); }; s.onclick = () => (s.classList.contains('aberto') ? fechaPopup() : abre()); s.onmouseenter = () => { if (!popup.hidden && $('#aceMenu .aberto')) abre(); }; });
const FERR = [['💾', 'Save (Ctrl+S)', () => salva()], ['✂', 'Cut', () => { ed.focus(); document.execCommand('cut'); }], ['⧉', 'Copy', () => { ed.focus(); document.execCommand('copy'); }], ['↶', 'Undo', () => { ed.focus(); document.execCommand('undo'); }], ['↷', 'Redo', () => { ed.focus(); document.execCommand('redo'); }], '|',
  ['🔍', 'Search and Replace (Ctrl+F)', () => abreBusca()], ['❓', 'Help: ACE User\'s Guide (Guia do simulador)', () => window.open('guia.html', '_blank')], '|',
  ['▦', '3D Visualizer', () => $('#btPaineis').click()], ['☰', 'Output, Build and Cross Reference Tab Pages', () => { alterna('sem-multi'); }], ['🕹', 'V+ Jog Control', () => { alterna('sem-dir', false); dobra('jogc', false); }], ['⚑', 'Task Status Control', () => { alterna('sem-dir', false); dobra('tsc', false); }], '|',
  ['⚠', 'Online', () => poeOnline(true), 'tbOn'], ['⚠̸', 'Offline', () => poeOnline(false), 'tbOff'], ['⇄', 'Synchronize (na emulação o projeto e o controlador já estão sincronizados)', null], ['⤓', 'Push V+ Memory', null], ['⤒', 'Pull V+ Memory', null], ['✓', 'Check V+ Memory', () => aviso('Check V+ Memory: a memória do controlador e o projeto estão iguais')]];
$('#aceTool').innerHTML = FERR.map((f, i) => (f === '|' ? '<i class="sp"></i>' : `<button data-i="${i}" title="${esc(f[1])}"${f[2] ? '' : ' disabled'}${f[3] ? ` id="${f[3]}"` : ''}>${f[0]}</button>`)).join('') + '<span class="emu" title="O ACE está ligado a um controlador virtual (este simulador)">Emulation Mode</span>';
$$('#aceTool button').forEach((b) => { b.onclick = () => FERR[+b.dataset.i][2](); });
function poeOnline(on) { online = on; ace.classList.toggle('offline', !on); $('#stOnline').textContent = on ? '● Online' : '○ Offline'; $('#tbOn').classList.toggle('lig', on); $('#tbOff').classList.toggle('lig', !on); if (!on) aviso('ACE Offline: o controlador continua rodando; clique em Online para voltar a comandar'); }
const dobra = (id, fechada) => { const f = $('#' + id); f.classList.toggle('fechada', fechada == null ? !f.classList.contains('fechada') : fechada); guarda.set('dobra.' + id, f.classList.contains('fechada')); };
$$('[data-dobra]').forEach((c) => { c.onclick = () => dobra(c.dataset.dobra); if (guarda.get('dobra.' + c.dataset.dobra, false)) dobra(c.dataset.dobra, true); });
$('#mvPin').onclick = () => alterna('sem-mv', true);

// ================================================================== ACE: Multiview Explorer
let noSel = '', aberto = guarda.get('mvAberto', { robots: false });
const TIT = { vars: 'Variables', mon: 'Monitor Window', ctrl: 'Controller Settings', save: 'Save Configuration', robo: 'R1' };
const tituloDoc = (d) => (d.startsWith('prog:') ? d.slice(5) : d === 'robo' && S ? `R1 ${S.rb.nome}` : TIT[d] || d);
function arvore() {
  const mods = {}; progs.forEach((p) => { (mods[p.modulo] = mods[p.modulo] || []).push(p); });
  const rodando = new Set((S ? S.tar : []).filter((t) => t.e === 4).flatMap((t) => (t.pilha || []).map((x) => x.split(':')[0])));
  const it = (id, n, ico, txt, extra = '') => `<div class="it${noSel === id ? ' sel' : ''}${extra}" data-id="${esc(id)}" style="--n:${n}" title="${esc(txt)}"><i>${ico}</i><span>${esc(txt)}</span></div>`;
  let h = `<div class="grp g1">▼<span>Configurations and Setup</span></div>` + it('ctrl', 0, '▭', 'Controller Settings') + it('save', 0, '▣', 'Save Configuration') + it('mon', 0, '▢', 'Monitor Window')
    + it('g:robots', 0, aberto.robots ? '▼' : '▶', 'Robots') + (aberto.robots ? it('robo', 1, '⚙', `R1 ${S ? S.rb.nome : ''}`) : '')
    + `<div class="grp g2">▼<span>Programming</span></div>` + it('g:mods', 0, aberto.mods === false ? '▶' : '▼', 'V+ Modules');
  if (aberto.mods !== false) for (const m of Object.keys(mods).sort()) {
    const ab = aberto['m:' + m] !== false; h += it('m:' + m, 1, ab ? '▼' : '▶', m);
    if (ab) for (const p of mods[m]) h += it('prog:' + p.nome, 2, 'L', p.nome, (p.erros.length ? ' ruim' : '') + (rodando.has(p.nome) ? ' roda' : '') + (buf[p.nome] && buf[p.nome].sujo ? ' sujo' : ''));
  }
  h += it('vars', 0, '≡', 'Variables');
  const el = $('#arvore'), st = el.scrollTop; el.innerHTML = h; el.scrollTop = st;
  $$('.it', el).forEach((n) => {
    const id = n.dataset.id, abreNo = () => { if (id.startsWith('g:') || id.startsWith('m:')) { const k = id.startsWith('g:') ? id.slice(2) : id, atual = k === 'robots' ? !!aberto[k] : aberto[k] !== false; aberto[k] = !atual; guarda.set('mvAberto', aberto); arvore(); } else abreDoc(id); };
    n.onclick = (e) => { noSel = id; if (e.pointerType === 'touch' || id.startsWith('g:') || id.startsWith('m:')) abreNo(); else arvore(); };
    n.ondblclick = () => { if (!(id.startsWith('g:') || id.startsWith('m:'))) abreNo(); };
    n.oncontextmenu = (e) => { e.preventDefault(); noSel = id; arvore(); menuNo(id, e.clientX, e.clientY); };
  });
}
function menuNo(id, x, y) {
  if (id.startsWith('prog:')) { const n = id.slice(5); return abrePopup([{ t: 'Open', f: () => abreDoc(id) }, { t: 'Execute on Task 0', f: () => { abreDoc(id); executa(false, 0); } }, { t: 'Debug on Task…', f: () => { abreDoc(id); executa(true); } }, '-', { t: 'Rename…' }, { t: 'Delete', f: () => apagaProg(n) }], x, y); }
  if (id.startsWith('m:')) { const m = id.slice(2); return abrePopup([{ t: 'Add ▸ New V+ Program…', f: () => novoProg(m) }, { t: 'Save to PC File…', f: () => baixaModulo(m) }, { t: 'Load from PC File…' }, '-', { t: 'Delete' }], x, y); }
  if (id === 'g:mods') return abrePopup([{ t: 'Add ▸ New V+ Module…', f: novoModulo }, { t: 'Load from PC File…' }, { t: 'Pull From V+ Memory' }], x, y);
  if (id === 'vars') return abrePopup([{ t: 'Open', f: () => abreDoc('vars') }, { t: 'Save to PC File…', f: baixaVars }, { t: 'Load from PC File…' }], x, y);
  return abrePopup([{ t: 'Open', f: () => abreDoc(id) }], x, y);
}
$('.ctl-ico').oncontextmenu = $('.ctl-ico').onclick = (e) => { e.preventDefault(); abrePopup([{ t: 'Add Device' }, { t: 'Change Device ▸ i4-350L', f: () => trocaModelo('i4-350L') }, { t: 'Change Device ▸ i4-450L', f: () => trocaModelo('i4-450L') }, { t: 'Change Device ▸ i4-550L (180 mm Z)', f: () => trocaModelo('i4-550L') }, { t: 'Change Device ▸ i4-550L (350 mm Z)', f: () => trocaModelo('i4-550L-350Z') }, { t: 'Rename' }, { t: 'Delete' }, { t: 'Switch Device Control Display' }], e.clientX, e.clientY); };
const trocaModelo = (v) => cmd({ tipo: 'bancada', acao: 'modelo', v });
function baixa(nome, txt) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const baixaModulo = (m) => baixa(m + '.v2', progs.filter((p) => p.modulo === m).map((p) => p.texto).join('\n'));
const baixaVars = () => baixa('variables.var', vars.map((v) => `${v.n}\t${v.t}\t${Array.isArray(v.v) ? v.v.join(' ') : v.v}`).join('\n'));

// ================================================================== ACE: Edit Pane (abas de documentos)
let abertos = guarda.get('docs', ['prog:rob.monitor']), docAtivo = guarda.get('doc', 'prog:rob.monitor');
function pintaDocs() {
  $('#docs').innerHTML = abertos.map((d) => `<div class="aba${d === docAtivo ? ' ativa' : ''}${d.startsWith('prog:') && buf[d.slice(5)] && buf[d.slice(5)].sujo ? ' sujo' : ''}" data-d="${esc(d)}"><span>${esc(tituloDoc(d))}</span><b title="Close">✕</b></div>`).join('');
  $$('#docs .aba').forEach((a) => { a.onclick = (e) => (e.target.tagName === 'B' ? fechaDoc(a.dataset.d) : abreDoc(a.dataset.d)); a.oncontextmenu = (e) => { e.preventDefault(); abrePopup([{ t: 'Close', f: () => fechaDoc(a.dataset.d) }, { t: 'Close All But This', f: () => abertos.slice().forEach((d) => { if (d !== a.dataset.d) fechaDoc(d, true); }) }, { t: 'Close All', f: () => abertos.slice().forEach((d) => fechaDoc(d, true)) }], e.clientX, e.clientY); }; });
  const tipo = !docAtivo ? 'vazio' : docAtivo.startsWith('prog:') ? 'prog' : docAtivo;
  $$('#docCorpo > .doc').forEach((d) => { d.hidden = d.id !== 'doc-' + tipo; });
  guarda.set('docs', abertos); guarda.set('doc', docAtivo);
}
function abreDoc(id) {
  if (id.startsWith('prog:') && !progs.some((p) => p.nome === id.slice(5))) return;
  guardaBuf(); if (!abertos.includes(id)) abertos.push(id); docAtivo = id; noSel = id; pintaDocs(); arvore();
  if (id.startsWith('prog:')) mostraProg(id.slice(5)); else if (id === 'vars') tabVars(true); else if (id === 'mon') { atualizaMonitor(true); $('#monEntrada').focus(); } else if (id === 'ctrl') docCtrl(); else if (id === 'save') docSave(); else if (id === 'robo') docRobo();
}
function fechaDoc(id, semPerguntar) {
  if (!id) return; if (id.startsWith('prog:')) { const b = buf[id.slice(5)]; if (id === docAtivo) guardaBuf(); if (b && b.sujo && !semPerguntar && !confirm(`${id.slice(5)} tem alterações não salvas. Fechar e descartar?`)) return; delete buf[id.slice(5)]; }
  const i = abertos.indexOf(id); if (i < 0) return; abertos.splice(i, 1); if (docAtivo === id) { docAtivo = abertos[Math.min(i, abertos.length - 1)] || ''; if (docAtivo) return abreDoc(docAtivo); } pintaDocs(); arvore();
}

// ================================================================== ACE: editor V+
const ed = $('#edTexto'), hl = $('#edHl'), calha = $('#calha'), buf = {};
const pSel = () => (docAtivo.startsWith('prog:') ? docAtivo.slice(5) : '');
const KW = new Set('ABORT ACCEL ALWAYS AND ANY APPRO APPROS ATTACH AUTO BAND BASE BITS BOR BREAK BXOR BY CALIBRATE CALL CASE CLEAR.EVENT CLOSE CLOSEI COARSE CPOFF CPON DECOMPOSE DELAY DEPART DEPARTS DETACH DISABLE DO DRIVE DURATION ELSE ENABLE END EXECUTE EXIT FINE FOR GLOBAL GOTO HALT HERE IF IGNORE IPS KILL LEFTY LOC LOCAL MC MMPS MOD MONITOR MOVE MOVES MOVET MOVEST NEXT NOT OF OPEN OPENI OR PARAMETER PAUSE POWER REACT REACTE REACTI READY REAL RELAX RELAXI RELEASE RETURN RIGHTY SET SET.EVENT SIGNAL SPEED STEP STOP THEN TO TOOL TYPE UNTIL VALUE WAIT WAIT.EVENT WHILE XOR'.split(' '));
const FN = new Set('ABS ATAN2 BITS COS DEFINED DEST DISTANCE DX DY DZ FALSE FB.ERROR FB.STATE FRAME GET.EVENT HERE INRANGE INT INVERSE MAX MIN NORMAL NULL OFF ON PI PPOINT RX RY RZ SCALE SHIFT SIG SIGN SIN SQR SQRT STATE STATUS SWITCH TASK TIMER TRANS TRUE VLOCATION VPARAMETER'.split(' '));
const RE_TOK = /(;.*$)|("[^"]*"?)|(\^[BH][0-9A-Fa-f]+|\b\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?\b)|(\.PROGRAM\b|\.END\b)|([A-Za-z$#][A-Za-z0-9._$]*)/g;
function pintaLinha(l) {
  let o = '', u = 0; RE_TOK.lastIndex = 0; let m;
  while ((m = RE_TOK.exec(l))) {
    o += esc(l.slice(u, m.index)); u = m.index + m[0].length; const t = esc(m[0]);
    if (m[1]) o += `<span class="c">${t}</span>`; else if (m[2]) o += `<span class="s">${t}</span>`; else if (m[3]) o += `<span class="n">${t}</span>`; else if (m[4]) o += `<span class="d">${t}</span>`;
    else { const up = m[0].toUpperCase(), seg = l.slice(u).trimStart()[0]; o += KW.has(up) ? `<span class="k">${t}</span>` : FN.has(up) ? `<span class="f">${t}</span>` : seg === '(' && m[0].includes('.') ? `<span class="p">${t}</span>` : t; }
    if (m[0] === '') RE_TOK.lastIndex++;
  }
  return o + esc(l.slice(u));
}
function pintaEditor() {
  const nome = pSel(); if (!nome) return; const ls = ed.value.split('\n'), p = progs.find((x) => x.nome === nome), sujo = buf[nome] && buf[nome].sujo;
  const er = new Set(p && !sujo ? p.erros.map((e) => e.linha) : []), bp = new Set((S ? S.bp : []).filter((k) => k.startsWith(nome + ':')).map((k) => +k.split(':')[1]));
  const at = new Map(); for (const t of (S ? S.tar : [])) if (t.e === 4 || t.e === 2) (t.pilha || []).forEach((f, i, a) => { const [pr, li] = f.split(':'); if (pr === nome) at.set(+li, i === a.length - 1 ? (t.e === 2 ? 'par' : 'exec') : 'pai'); });
  hl.innerHTML = ls.map((l, i) => `<span class="ln${at.get(i + 1) === 'par' || at.get(i + 1) === 'exec' ? ' exec' : bp.has(i + 1) ? ' bpl' : ''}${er.has(i + 1) ? ' erl' : ''}">${pintaLinha(l) || ' '}</span>`).join('') + '<span class="ln"> </span><span class="ln"> </span>';
  calha.innerHTML = ls.map((_, i) => `<div data-l="${i + 1}" class="${bp.has(i + 1) ? 'bp ' : ''}${at.has(i + 1) ? 'at ' : ''}${er.has(i + 1) ? 'er' : ''}">${i + 1}</div>`).join('') + '<div> </div><div> </div>';
  rola();
}
const rola = () => { hl.scrollTop = ed.scrollTop; hl.scrollLeft = ed.scrollLeft; calha.scrollTop = ed.scrollTop; };
calha.onclick = (e) => { const d = e.target.closest('[data-l]'); if (d) cmd({ tipo: 'bp', prog: pSel(), linha: +d.dataset.l }); };
function guardaBuf() { const n = pSel(); if (n && buf[n]) { buf[n].texto = ed.value; buf[n].rolagem = ed.scrollTop; } }
function mostraProg(nome) {
  const p = progs.find((x) => x.nome === nome); if (!p) return; if (!buf[nome]) buf[nome] = { texto: p.texto, sujo: false, rolagem: 0 };
  ed.value = buf[nome].texto; selTar.value = nome === 'rob.monitor' ? 5 : nome === 'rob.sinais' ? 3 : 0; estadoEd(); pintaEditor(); ed.scrollTop = buf[nome].rolagem || 0; rola(); posCursor();
}
function estadoEd() { const n = pSel(), p = progs.find((x) => x.nome === n), b = buf[n]; $('#edEstado').textContent = !p ? '' : b && b.sujo ? '● modified' : p.erros.length ? `${p.erros.length} error(s): veja a aba Build` : 'saved on controller'; }
function irLinha(l) { const ls = ed.value.split('\n'); let p = 0; for (let i = 0; i < l - 1; i++) p += ls[i].length + 1; ed.focus(); ed.setSelectionRange(p, p + (ls[l - 1] || '').length); ed.scrollTop = Math.max(0, (l - 6) * 18); rola(); posCursor(); }
function posCursor() { const a = ed.value.slice(0, ed.selectionStart).split('\n'); $('#edPos').textContent = `Ln ${a.length}, Col ${a[a.length - 1].length + 1}`; }
const linhaCursor = () => ed.value.slice(0, ed.selectionStart).split('\n').length;
ed.addEventListener('scroll', rola); ed.addEventListener('keyup', posCursor); ed.addEventListener('click', posCursor);
ed.addEventListener('input', () => { const n = pSel(); if (!n) return; if (!buf[n].sujo) { buf[n].sujo = true; pintaDocs(); arvore(); } estadoEd(); pintaEditor(); });
ed.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') { e.preventDefault(); const a = ed.selectionStart; ed.setRangeText('    ', a, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); }
  if (e.key === 'Enter') { const ini = ed.value.lastIndexOf('\n', ed.selectionStart - 1) + 1, rec = /^[ \t]*/.exec(ed.value.slice(ini))[0]; if (rec) { e.preventDefault(); ed.setRangeText('\n' + rec, ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); } }
});
function comenta(on) {
  const v = ed.value, a = v.lastIndexOf('\n', ed.selectionStart - 1) + 1; let b = v.indexOf('\n', Math.max(ed.selectionEnd - 1, a)); if (b < 0) b = v.length;
  const novo = v.slice(a, b).split('\n').map((l) => (on ? ';' + l : l.replace(/^(\s*);/, '$1'))).join('\n'); ed.focus(); ed.setSelectionRange(a, b); ed.setRangeText(novo, a, b, 'select'); ed.dispatchEvent(new Event('input'));
}
async function salva(nome = pSel()) {
  if (!nome) return { ok: false }; guardaBuf(); const p = progs.find((x) => x.nome === nome), b = buf[nome]; if (!b) return { nome, erros: p ? p.erros : [] };
  const r = await cmd({ tipo: 'prog', acao: 'salvar', texto: b.texto, modulo: p ? p.modulo : 'a.robot', antigo: nome });
  if (r.nome) { b.sujo = false; if (r.nome !== nome) { buf[r.nome] = b; delete buf[nome]; const i = abertos.indexOf('prog:' + nome); if (i >= 0) abertos[i] = 'prog:' + r.nome; if (docAtivo === 'prog:' + nome) docAtivo = 'prog:' + r.nome; }
    await carregaProgs(); pintaDocs(); estadoEd(); pintaEditor(); $('#edMsg').textContent = r.erros.length ? '' : 'Build succeeded'; if (r.erros.length) multi('build'); tabBuild(); }
  else if (r.msg) $('#edMsg').textContent = r.msg;
  return r;
}
async function salvaTudo() { for (const n of Object.keys(buf)) if (buf[n].sujo) await salva(n); }
const NOME_OK = /^[a-z][a-z0-9._]{0,14}$/;
async function novoProg(modulo) { const n = (prompt('New V+ Program: nome do programa (ex.: meu.programa)') || '').trim().toLowerCase(); if (!n) return; if (!NOME_OK.test(n)) return aviso('nome inválido: comece por letra; letras, números, ponto e _ (até 15)'); const m = typeof modulo === 'string' ? modulo : (progs.find((p) => p.nome === pSel()) || {}).modulo || 'c.meus'; const r = await cmd({ tipo: 'prog', acao: 'salvar', texto: `.PROGRAM ${n}()\n; \n\n.END`, modulo: m }); if (r.nome) { await carregaProgs(); abreDoc('prog:' + r.nome); } }
async function novoModulo() { const m = (prompt('New V+ Module: nome do módulo (ex.: c.meus)') || '').trim().toLowerCase(); if (!m) return; if (!NOME_OK.test(m)) return aviso('nome de módulo inválido'); if (progs.some((p) => p.nome === m)) return aviso('já existe um programa com esse nome'); const r = await cmd({ tipo: 'prog', acao: 'salvar', texto: `.PROGRAM ${m}()\n; Modulo ${m}\n\n.END`, modulo: m }); if (r.nome) { await carregaProgs(); abreDoc('prog:' + r.nome); } }
async function apagaProg(n) { if (!confirm(`Delete: apagar o programa ${n}?`)) return; const r = await cmd({ tipo: 'prog', acao: 'apagar', nome: n }); if (r.ok) { delete buf[n]; fechaDoc('prog:' + n, true); await carregaProgs(); } }
const selTar = document.createElement('select'); for (let i = 0; i < 25; i++) selTar.add(new Option(String(i), i));
async function executa(passo, tarefa) { const nome = pSel(); if (!nome) return; if (buf[nome] && buf[nome].sujo) { const r = await salva(); if (!r.nome || r.erros.length) return; } const p = progs.find((x) => x.nome === nome); if (p && p.erros.length) { multi('build'); return aviso('o programa tem erros: veja a aba Build'); } const n = tarefa != null ? tarefa : +selTar.value; const r = await cmd({ tipo: 'tarefa', acao: 'executar', n, prog: nome, passo }); $('#edMsg').textContent = r.ok ? `Task ${n}: ${passo ? 'debug (parado na primeira linha)' : 'executing'}` : (r.msg || ''); tSel = n; }
const tarDoEditor = () => { const n = pSel(); const t = S && S.tar.find((x) => (x.e === 2 || x.e === 4) && (x.pilha || []).some((f) => f.split(':')[0] === n)); return t ? t.n : +selTar.value; };
const passoDebug = (acao) => { const n = tarDoEditor(), t = S.tar.find((x) => x.n === n); if (t && t.e === 2) cmd({ tipo: 'tarefa', acao, n }); else executa(true); };
const ED_FERR = [['💾', 'Save: compila e grava no controlador (Ctrl+S)', () => salva()], ['↶', 'Undo (Ctrl+Z)', () => { ed.focus(); document.execCommand('undo'); }], ['↷', 'Redo (Ctrl+Y)', () => { ed.focus(); document.execCommand('redo'); }], '|', [';+', 'Comment Selection', () => comenta(true)], [';−', 'Uncomment Selection', () => comenta(false)], '|',
  ['●', 'Toggle Breakpoint (F9)', () => cmd({ tipo: 'bp', prog: pSel(), linha: linhaCursor() })], ['○', 'Clear All Breakpoints', () => cmd({ tipo: 'bp', acao: 'limpar' })], '|', 'TASK',
  ['▶ Execute', 'Execute o programa na tarefa escolhida (salva antes)', () => executa(false), 'txt go'], ['⇣', 'Step Into (F11): uma instrução por vez, entrando nos CALL', () => passoDebug('passo')], ['⤼', 'Step Over (F10): uma instrução por vez, sem entrar nos CALL', () => passoDebug('sobre')], ['⏵⏵', 'Proceed (F5): continua a tarefa parada', () => cmd({ tipo: 'tarefa', acao: 'continuar', n: tarDoEditor() })], ['❚❚', 'Pause Task', () => cmd({ tipo: 'tarefa', acao: 'pausar', n: tarDoEditor() })], ['■ Abort', 'Abort: para a tarefa', () => cmd({ tipo: 'tarefa', acao: 'abortar', n: tarDoEditor() }), 'txt pare'], '|',
  ['➤', 'Jump to Current Line: vai para a linha em execução', () => { const n = pSel(); for (const t of S.tar) for (const f of (t.pilha || [])) if (f.split(':')[0] === n) return irLinha(+f.split(':')[1]); return undefined; }]];
$('#edTool').innerHTML = ED_FERR.map((f, i) => (f === '|' ? '<i class="sp"></i>' : f === 'TASK' ? '<label id="edTarRot" title="Tarefa onde o programa será executado (0 a 24; a 0 já nasce com o robô)">Task </label>' : `<button data-i="${i}" title="${esc(f[1])}" class="${f[3] || ''}">${f[0]}</button>`)).join('');
$('#edTarRot').appendChild(selTar); $$('#edTool button').forEach((b) => { b.onclick = () => ED_FERR[+b.dataset.i][2](); });
function abreBusca() { if (!pSel()) return; $('#edBusca').hidden = false; $('#buscaO').focus(); const s = ed.value.slice(ed.selectionStart, ed.selectionEnd); if (s && !s.includes('\n')) $('#buscaO').value = s; }
function buscaProx() { const q = $('#buscaO').value; if (!q) return false; const v = ed.value.toLowerCase(); let i = v.indexOf(q.toLowerCase(), ed.selectionEnd); if (i < 0) i = v.indexOf(q.toLowerCase()); if (i < 0) { aviso('texto não encontrado'); return false; } ed.focus(); ed.setSelectionRange(i, i + q.length); ed.scrollTop = Math.max(0, (ed.value.slice(0, i).split('\n').length - 6) * 18); rola(); return true; }
$('#buscaProx').onclick = buscaProx; $('#buscaFecha').onclick = () => { $('#edBusca').hidden = true; };
$('#buscaTroca').onclick = () => { const q = $('#buscaO').value; if (q && ed.value.slice(ed.selectionStart, ed.selectionEnd).toLowerCase() === q.toLowerCase()) { ed.setRangeText($('#buscaP').value, ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); } buscaProx(); };
$('#buscaTudo').onclick = () => { const q = $('#buscaO').value; if (!q) return; const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), n = (ed.value.match(re) || []).length; if (n) { ed.value = ed.value.replace(re, $('#buscaP').value); ed.dispatchEvent(new Event('input')); } aviso(`${n} ocorrência(s) trocada(s)`); };
$('#buscaO').addEventListener('keydown', (e) => { if (e.key === 'Enter') buscaProx(); });
ace.addEventListener('keydown', (e) => {
  const k = e.key;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 's') { e.preventDefault(); return void salva(); }
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'f' && pSel()) { e.preventDefault(); return void abreBusca(); }
  if (!pSel()) return;
  if (k === 'F9') { e.preventDefault(); cmd({ tipo: 'bp', prog: pSel(), linha: linhaCursor() }); } else if (k === 'F10') { e.preventDefault(); passoDebug('sobre'); } else if (k === 'F11') { e.preventDefault(); passoDebug('passo'); } else if (k === 'F5') { e.preventDefault(); cmd({ tipo: 'tarefa', acao: 'continuar', n: tarDoEditor() }); }
});
async function carregaProgs() { progs = await pega('api/progs'); abertos = abertos.filter((d) => !d.startsWith('prog:') || progs.some((p) => p.nome === d.slice(5))); if (docAtivo && !abertos.includes(docAtivo)) docAtivo = abertos[0] || ''; arvore(); tabBuild(); fbLista(); }

// ================================================================== ACE: Variables
let varSel = '';
const NOME_T = { real: 'Real', string: 'String', loc: 'Location', pp: 'Precision Point' };
const fmtV = (v) => (Array.isArray(v.v) ? v.v.map((x) => Number(x).toFixed(3)).join(' ') : v.t === 'real' ? String(+Number(v.v).toFixed(6)) : String(v.v));
function tabVars(forca) {
  if (docAtivo !== 'vars') return; if (!forca && document.activeElement && document.activeElement.closest('#tabVar')) return;
  const tipos = new Set($$('[data-vt]').filter((c) => c.checked).map((c) => c.dataset.vt)), robo = S ? `R1 ${S.rb.nome}` : 'R1';
  $('#tabVar tbody').innerHTML = vars.filter((v) => tipos.has(v.t)).map((v) => `<tr data-n="${esc(v.n)}" class="${v.n === varSel ? 'sel' : ''}"><td title="${esc(v.n)}">${esc(v.n)}</td><td>${NOME_T[v.t]}</td><td class="cel"><input value="${esc(fmtV(v))}"></td><td>${v.t === 'loc' || v.t === 'pp' ? esc(robo) : ''}</td><td>${v.t === 'loc' || v.t === 'pp' ? 'Do not display' : ''}</td><td></td><td>Global</td></tr>`).join('');
  $$('#tabVar tbody tr').forEach((tr) => { const n = tr.dataset.n, v = vars.find((x) => x.n === n), inp = $('input', tr); tr.onclick = () => { varSel = n; $$('#tabVar tbody tr').forEach((x) => x.classList.toggle('sel', x === tr)); };
    inp.onchange = async () => { const t = inp.value.trim(); const val = v.t === 'loc' || v.t === 'pp' ? t.split(/[\s,;]+/).map((x) => Number(x.replace(',', '.'))) : v.t === 'real' ? Number(t.replace(',', '.')) : t; if ((Array.isArray(val) && (val.some((x) => !isFinite(x)) || val.length !== (v.t === 'loc' ? 6 : 4))) || (v.t === 'real' && !isFinite(val))) { aviso(v.t === 'loc' ? 'Location: 6 números (X Y Z yaw pitch roll)' : v.t === 'pp' ? 'Precision point: 4 números (J1 J2 J3 J4)' : 'valor inválido'); return tabVars(true); } await cmd({ tipo: 'var', acao: 'definir', nome: n, t: v.t, v: val }); inp.blur(); }; });
}
$$('[data-vt]').forEach((c) => { c.onchange = () => tabVars(true); });
async function novaVar(aqui) {
  const n = (prompt(aqui ? 'Add a new variable (Here): nome da location que vai receber a posição atual\n(comece com # para precision point)' : 'Add a new variable: nome\nReal: contador · Location: ponto.a · Precision point: #p1 · String: $msg · vetor: lim[2]') || '').trim(); if (!n) return;
  if (aqui) return void cmd({ tipo: 'var', acao: 'aqui', nome: n });
  let t = n[0] === '#' ? 'pp' : n[0] === '$' ? 'string' : 'real'; if (t === 'real' && confirm(`"${n}": criar como Location?\nOK = Location (X Y Z yaw pitch roll) · Cancelar = Real`)) t = 'loc';
  await cmd({ tipo: 'var', acao: 'definir', nome: n, t, v: t === 'loc' ? [200, 0, 150, 0, 180, 180] : t === 'pp' ? [0, 0, 0, 0] : t === 'string' ? '' : 0 }); varSel = n.toLowerCase();
}
$('#varMais').onclick = () => novaVar(false); $('#varLixo').onclick = () => { if (varSel && confirm(`Delete: apagar a variável ${varSel}?`)) cmd({ tipo: 'var', acao: 'apagar', nome: varSel }); };
async function carregaVars() { vars = await pega('api/vars'); tabVars(); tabWatch(); const sl = $('#jogLoc'), at = sl.value; sl.innerHTML = vars.filter((v) => v.t === 'loc' || v.t === 'pp').map((v) => `<option>${esc(v.n)}</option>`).join(''); if (at) sl.value = at; if ($('#vistas [data-t=locs]').classList.contains('ativa')) cena.poeLocs(vars.filter((v) => v.t === 'loc')); }

// ================================================================== ACE: Monitor Window, Event Log, Build, V+ Watch
const hist = []; let hi = 0, monTexto = [], eventos = [], logLimpo = 0;
async function atualizaMonitor(forca) { const m = await pega('api/monitor'); monTexto = m.linhas; eventos = m.eventos; if (docAtivo === 'mon') { const pre = $('#monSaida'), noFim = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30; pre.textContent = m.linhas.join('\n'); if (noFim || forca) pre.scrollTop = pre.scrollHeight; } tabLog(); }
const monIn = $('#monEntrada');
monIn.addEventListener('keydown', async (e) => { if (e.key === 'Enter' && monIn.value.trim()) { hist.push(monIn.value); hi = hist.length; await cmd({ tipo: 'monitor', linha: monIn.value }); monIn.value = ''; atualizaMonitor(true); } else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); monIn.value = hist[hi] || ''; e.preventDefault(); } else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); monIn.value = hist[hi] || ''; } });
function multi(m) { alterna('sem-multi', false); $$('#multiAbas button').forEach((b) => b.classList.toggle('ativa', b.dataset.m === m)); $$('.multi-corpo > div').forEach((d) => { d.hidden = d.id !== 'm-' + m; }); guarda.set('multi', m); if (m === 'watch') tabWatch(); }
$$('#multiAbas button').forEach((b) => { b.onclick = () => multi(b.dataset.m); }); $('#multiFecha').onclick = () => alterna('sem-multi');
const tipoEv = (m) => (/\*.*\*|E-STOP|emerg|falha|erro|colis|bateu|-\d{3,4}\b|ABERTA|caiu|não ligou/i.test(m) ? 'e' : /não |expir|descart|aguardando|desligado|parad|timeout|Offline/i.test(m) ? 'w' : 'i');
function tabLog() { const f = new Set($$('[data-lf]').filter((c) => c.checked).map((c) => c.dataset.lf)), ic = { e: '⛔', w: '⚠', i: 'ⓘ' }; $('#tabLog tbody').innerHTML = eventos.filter((e) => e.t > logLimpo).map((e) => ({ e, k: tipoEv(e.m) })).filter((x) => f.has(x.k)).reverse().map((x) => `<tr><td class="ic ic-${x.k}">${ic[x.k]}</td><td>${x.e.t.toFixed(2)} s</td><td title="${esc(x.e.m)}">${esc(x.e.m)}</td></tr>`).join(''); }
$$('[data-lf]').forEach((c) => { c.onchange = tabLog; }); $('#logLimpa').onclick = () => { logLimpo = S ? S.t : 0; tabLog(); };
function tabBuild() { const l = progs.flatMap((p) => p.erros.map((e) => ({ p: p.nome, l: e.linha, m: e.msg }))); $('#tabBuild tbody').innerHTML = l.length ? l.map((e) => `<tr data-p="${esc(e.p)}" data-l="${e.l}"><td class="ic ic-e">⛔</td><td title="${esc(e.m)}">${esc(e.m)}</td><td>${esc(e.p)}</td><td>line ${e.l}</td></tr>`).join('') : `<tr><td class="ic ic-i">ⓘ</td><td>0 Errors, 0 Warnings: todos os programas V+ estão executáveis</td><td></td><td></td></tr>`; $$('#tabBuild tbody tr[data-p]').forEach((tr) => { tr.ondblclick = () => { abreDoc('prog:' + tr.dataset.p); irLinha(+tr.dataset.l); }; }); $('#multiAbas [data-m=build]').textContent = l.length ? `Build (${l.length})` : 'Build'; }
let watch = guarda.get('watch', ['setup', 'modelo', 'robo.x', 'robo.y', 'robo.z']);
function tabWatch() { if ($('#m-watch').hidden) return; $('#tabWatch tbody').innerHTML = watch.map((n) => { const v = vars.find((x) => x.n === n.toLowerCase()); return `<tr><td>${esc(n)}</td><td class="cel txt">${v ? esc(fmtV(v)) : '<i>undefined</i>'}</td><td class="ic" data-x="${esc(n)}" style="cursor:pointer" title="Delete">✕</td></tr>`; }).join(''); $$('#tabWatch [data-x]').forEach((x) => { x.onclick = () => { watch = watch.filter((w) => w !== x.dataset.x); guarda.set('watch', watch); tabWatch(); }; }); }
const addWatch = () => { const n = $('#watchNome').value.trim(); if (n && !watch.includes(n)) { watch.push(n); guarda.set('watch', watch); } $('#watchNome').value = ''; tabWatch(); };
$('#watchAdd').onclick = addWatch; $('#watchNome').addEventListener('keydown', (e) => { if (e.key === 'Enter') addWatch(); });

// ================================================================== ACE: Controller Settings, Save Configuration, Robot
let cfgOp = 'sys';
function docCtrl() {
  const el = $('#doc-ctrl'); if (!S || (el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text')) return; const c = S.cfg, ip = redeInfo ? (redeInfo.ip === '0.0.0.0' ? '127.0.0.1' : redeInfo.ip) : '…';
  const OPS = [['belt', 'Configure Belt Encoder Latches', '<div class="doc-nota">Não simulado: a célula não tem esteira com encoder ligada ao robô (conveyor tracking).</div>'], ['lat', 'Configure Robot Position Latches', '<div class="doc-nota">Não simulado.</div>'],
    ['saf', 'Configure Robots Safety Timeout', `<label><input type="checkbox" id="cfTimeout" ${c.timeoutSeg !== false ? 'checked' : ''}> Enable Safety Timeout: depois do pedido de High Power, o operador tem 10 s para apertar o botão piscante do Front Panel</label>`],
    ['sys', 'Configure System Settings', `<div>System Parameters · Edit System parameters. Click <b>Save</b> when done</div><table class="prop"><tr><td>Controller Name</td><td class="cel">${esc(S.rb.nome)}_0</td></tr><tr><td>Auto Start</td><td><label><input type="checkbox" id="cfAuto" ${c.autoStart.on ? 'checked' : ''}> executa <b>${esc(c.autoStart.prog)}</b> na tarefa ${c.autoStart.tarefa} ao ligar o controlador</label></td></tr></table>`],
    ['net', 'Configure Network Settings', `<table class="prop"><tr><td>IP Address</td><td class="cel">${ip}</td></tr><tr><td>Subnet Mask</td><td class="cel">255.255.255.0</td></tr><tr><td>Default Gateway</td><td class="cel">0.0.0.0</td></tr></table><div class="doc-nota">No simulador o IP do robô é dado pelo HUB (rede virtual SIM-HUB). De fábrica o i4L sai com 192.168.250.100.</div>`],
    ['pn', 'Configure PROFINET Settings', '<div class="doc-nota">No robô real, a PROFINET (ou a EtherCAT) é configurada aqui, e não comunica em modo de emulação (manual M130). Neste simulador o robô troca os soft signals com o CLP por <b>EtherNet/IP</b>: veja <b>Comunicação com o CLP</b>.</div>']];
  el.innerHTML = `<div class="cfg-tool"><button disabled title="Upgrade: atualização de firmware (não simulado)">⬆ Upgrade</button><button id="cfConfigure" class="ativa">⚙ Configure</button><button disabled title="Backup/Restore (o HUB guarda o workspace)">⛁ Backup/Restore</button><button disabled title="Encoders (não simulado)">◎ Encoders</button></div>
  <table class="prop"><tr><th colspan="2">▲ Configuration</th></tr><tr><td>Software Revision</td><td class="cel">${VERSAO.ev}</td></tr><tr><td>Host Address</td><td class="cel">127.0.0.1</td></tr><tr><th colspan="2">▲ Parameters</th></tr><tr><td>Automatically Set Time</td><td><input type="checkbox" checked disabled></td></tr><tr><td>Enabled Encoder Count</td><td class="cel">0</td></tr><tr><td>IP Address</td><td class="cel">${ip}</td></tr></table>
  <div class="cfg-op"><h4>Configure Options · What would you like to configure?</h4>${OPS.map(([k, t]) => `<label><input type="radio" name="cfOp" value="${k}" ${k === cfgOp ? 'checked' : ''}> ${t}</label>`).join('')}<div class="det">${OPS.find((o) => o[0] === cfgOp)[2]}</div></div>`;
  $$('[name=cfOp]', el).forEach((r) => { r.onchange = () => { cfgOp = r.value; docCtrl(); }; });
  const a = $('#cfAuto'); if (a) a.onchange = () => cmd({ tipo: 'bancada', acao: 'autostart', on: a.checked, prog: c.autoStart.prog, tarefa: c.autoStart.tarefa });
  const t = $('#cfTimeout'); if (t) t.onchange = () => cmd({ tipo: 'bancada', acao: 'timeout', v: t.checked });
}
function docSave() {
  const el = $('#doc-save'); if (!S || el.contains(document.activeElement)) return; const c = S.cfg, mods = [...new Set(progs.map((p) => p.modulo))].sort(), temAuto = progs.some((p) => p.nome === 'auto');
  el.innerHTML = `<div class="cfg-op"><label><input type="checkbox" checked disabled> Save Programs and Variables on Controller when project is saved (DISK&gt;D:\\ARCHIVE\\)</label><label><input type="checkbox" disabled> Save Variables by Category</label>
  <table class="grade" style="margin:4px 8px;width:calc(100% - 16px)"><thead><tr><th>Module Name</th><th>Save Location</th></tr></thead><tbody>${mods.map((m) => `<tr><td>${esc(m)}</td><td>D:\\ARCHIVE\\${esc(m)}.v2</td></tr>`).join('')}</tbody></table></div>
  <div class="cfg-op"><table class="prop"><tr><td>Program to Execute</td><td class="cel" style="padding:0"><input id="svProg" value="${esc(c.autoStart.prog === 'auto' ? (guarda.get('autoProg', 'rob.monitor')) : c.autoStart.prog)}" style="width:100%;border:0"></td></tr><tr><td>Task Number</td><td class="cel" style="padding:0"><input id="svTar" type="number" min="0" max="24" value="${c.autoStart.prog === 'auto' ? guarda.get('autoTar', 5) : c.autoStart.tarefa}" style="width:100%;border:0"></td></tr></table><label><input type="checkbox" disabled> Save Belt Calibrations</label>
  <div class="linha" style="padding:6px 8px"><button id="svSalva">Save To Controller</button><button id="svGera">Generate Auto Module</button></div>
  <div class="doc-nota">Generate Auto Module cria o módulo <b>auto</b> com o programa <b>auto()</b>, que executa o programa escolhido na tarefa escolhida. Para ele rodar sozinho ao ligar, marque <b>Auto Start</b> em Controller Settings › Configure › Configure System Settings. ${temAuto ? 'O programa auto já existe neste projeto.' : ''} Estado: Auto Start ${c.autoStart.on ? 'LIGADO' : 'desligado'} (${esc(c.autoStart.prog)}, tarefa ${c.autoStart.tarefa}).</div></div>`;
  $('#svSalva').onclick = async () => { await salvaTudo(); aviso('Save To Controller: programas e variáveis gravados em D:\\ARCHIVE\\'); };
  $('#svGera').onclick = async () => { const p = $('#svProg').value.trim().toLowerCase(), t = +$('#svTar').value | 0; if (!progs.some((x) => x.nome === p)) return aviso(`o programa ${p} não existe`); guarda.set('autoProg', p); guarda.set('autoTar', t);
    const r = await cmd({ tipo: 'prog', acao: 'salvar', modulo: 'auto', antigo: 'auto', texto: `.PROGRAM auto()\n; Programa gerado pelo ACE (Save Configuration > Generate Auto Module)\n; E a primeira acao do controlador depois do boot quando o AUTO START esta habilitado\n\n        EXECUTE ${t} ${p}()\n\n.END` });
    if (r.nome) { await cmd({ tipo: 'bancada', acao: 'autostart', on: S.cfg.autoStart.on, prog: 'auto', tarefa: 0 }); await carregaProgs(); aviso('Auto Module gerado: módulo auto, programa auto()'); setTimeout(docSave, 300); } };
}
function docRobo() {
  const el = $('#doc-robo'); if (!S) return; const rb = S.rb, g = S.cfg.garra, L = rb.L;
  el.innerHTML = `<div class="doc-nota">Robot object R1: configuração do robô no controlador (somente leitura no simulador; troque o modelo com o botão direito no ícone do controlador › Change Device).</div>
  <table class="prop"><tr><th colspan="2">▲ Configuration</th></tr><tr><td>Robot</td><td class="cel">${esc(rb.nome)}</td></tr><tr><td>Robot Number</td><td class="cel">1</td></tr><tr><td>Control Configuration</td><td class="cel">eV+ ${VERSAO.ev} · ${VERSAO.ctl}</td></tr><tr><td>Motion Specifications</td><td class="cel">J1/J2 456 °/s · J3 800 mm/s · J4 6000 °/s</td></tr>
  <tr><th colspan="2">▲ Joints (limites de software)</th></tr>${[0, 1, 2, 3].map((i) => `<tr><td>Joint ${i + 1}</td><td class="cel">${L[i][0]} … ${L[i][1]} ${i === 2 ? 'mm' : '°'}</td></tr>`).join('')}
  <tr><th colspan="2">▲ End-Effector · Gripper0</th></tr><tr><td>Open / Release (Outputs)</td><td class="cel">${g.abrir}</td></tr><tr><td>Close / Grip (Outputs)</td><td class="cel">${g.fechar}</td></tr><tr><td>Opened state (Inputs)</td><td class="cel">${g.entAberta}</td></tr><tr><td>Closed state (Inputs)</td><td class="cel">${g.entFechada}</td></tr><tr><td>Tip Offset (X Y Z roll)</td><td class="cel">${g.tool.map((x) => Number(x).toFixed(3)).join(' ')}</td></tr>
  <tr><th colspan="2">▲ Status</th></tr><tr><td>Power</td><td class="cel">${rb.hp === 2 ? 'ON' : 'OFF'}</td></tr><tr><td>Calibrated</td><td class="cel">${rb.calib ? 'True' : 'False'}</td></tr><tr><td>Arm configuration</td><td class="cel">${rb.righty ? 'RIGHTY' : 'LEFTY'}</td></tr><tr><td>Payload</td><td class="cel">${Number(rb.carga).toFixed(2)} kg (máx. 5 kg)</td></tr></table>`;
}

// ================================================================== ACE: Task Status Control
$('#tscOn').onclick = () => poeOnline(true); $('#tscOff').onclick = () => poeOnline(false);
const pedePower = async () => { const r = await cmd({ tipo: 'hp' }, true); if (r.msg) aviso(r.msg); };
$('#tscPower').onclick = pedePower; $('#jogPower').onclick = pedePower; $('#tscMon').onclick = () => abreDoc('mon');
const poeVel = (v) => { v = Math.max(1, Math.min(100, Math.round(+v) || 1)); cmd({ tipo: 'vel', v }); }; $('#tscVel').onchange = () => poeVel($('#tscVel').value); $('#tscVelR').oninput = () => { $('#tscVel').value = $('#tscVelR').value; }; $('#tscVelR').onchange = () => poeVel($('#tscVelR').value);
$$('#tscAbas button').forEach((b) => { b.onclick = () => { $$('#tscAbas button').forEach((x) => x.classList.toggle('ativa', x === b)); $$('.tsc-corpo > div').forEach((d) => { d.hidden = d.id !== 't-' + b.dataset.t; }); guarda.set('tsc', b.dataset.t); }; });
const TM = [['▶', 'Execute Task: executa um programa na tarefa selecionada', async () => { const t = S.tar.find((x) => x.n === tSel); const p = (prompt(`Execute Task ${tSel}: programa`, (t && t.p) || pSel() || 'rob.monitor') || '').trim().toLowerCase(); if (p) cmd({ tipo: 'tarefa', acao: 'executar', n: tSel, prog: p }); }], ['❚❚', 'Pause Task', () => cmd({ tipo: 'tarefa', acao: 'pausar', n: tSel })], ['■', 'Stop All Tasks', () => cmd({ tipo: 'tarefa', acao: 'abortarTudo' })], '|', ['↻', 'Retry Step: repete a instrução que falhou', () => cmd({ tipo: 'monitor', linha: 'RETRY ' + tSel })], ['⏵⏵', 'Proceed Task: continua depois da instrução que parou', () => cmd({ tipo: 'tarefa', acao: 'continuar', n: tSel })], ['✕', 'Kill Task: limpa a pilha da tarefa', () => cmd({ tipo: 'tarefa', acao: 'matar', n: tSel })], '|', ['⧉', 'Copy Stack to Windows Clipboard', () => { const t = S.tar.find((x) => x.n === tSel); const s = t ? `Task ${t.n}: ${(t.pilha || []).join(' > ')}` : `Task ${tSel}: idle`; (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => aviso('pilha copiada'), () => aviso(s)); }]];
$('#tmTool').innerHTML = TM.map((f, i) => (f === '|' ? '<i class="sp"></i>' : `<button data-i="${i}" title="${esc(f[1])}">${f[0]}</button>`)).join(''); $$('#tmTool button').forEach((b) => { b.onclick = () => TM[+b.dataset.i][2](); });
const NOME_E = { 0: 'Idle', 1: 'Completed', 2: 'Paused', 4: 'Executing' };
let tmChave = '';
function tabTarefas() {
  const k = tSel + '|' + S.tar.map((t) => t.n + ':' + t.e + ':' + (t.pilha || []).join('>') + ':' + t.m).join(); if (k === tmChave) return; tmChave = k;
  let h = ''; for (let n = 0; n <= 27; n++) { const t = S.tar.find((x) => x.n === n);
    if (n >= 25) { h += `<div class="tm" style="opacity:.6"><i class="flag e4"></i><span>${n}</span><small>(reservada pelo ACE)</small></div>`; continue; }
    if (!t) { if (n > 7 && n !== tSel) continue; h += `<div class="tm${n === tSel ? ' sel' : ''}" data-n="${n}"><i class="flag"></i><span>${n}</span><small>Idle</small></div>`; continue; }
    h += `<div class="tm${n === tSel ? ' sel' : ''}" data-n="${n}" title="${esc(t.m || '')}"><i class="flag ${t.err && t.e === 2 ? 'err' : 'e' + t.e}"></i><span>${n}</span><b style="font-weight:400">${esc(t.p)}</b><small>${t.e === 2 && t.m ? esc(t.m) : NOME_E[t.e]}</small></div>`;
    if (t.e === 4 || t.e === 2) (t.pilha || []).slice().reverse().forEach((f) => { const [p, l] = f.split(':'); h += `<div class="tm pilha" data-n="${n}" data-p="${esc(p)}" data-l="${l}">${esc(p)}, line ${l}</div>`; }); }
  const el = $('#tmLista'), st = el.scrollTop; el.innerHTML = h; el.scrollTop = st;
  $$('.tm[data-n]', el).forEach((d) => { d.onclick = () => { tSel = +d.dataset.n; tabTarefas(); }; d.ondblclick = () => { const t = S.tar.find((x) => x.n === +d.dataset.n); const p = d.dataset.p || (t && t.a); if (p) { abreDoc('prog:' + p); irLinha(+(d.dataset.l || (t && t.l) || 1)); } };
    d.oncontextmenu = (e) => { e.preventDefault(); tSel = +d.dataset.n; tabTarefas(); abrePopup([{ t: 'Execute Using…', f: TM[0][2] }, { t: 'Debug Using…', f: () => { const p = (prompt(`Debug Task ${tSel}: programa`, pSel() || 'rob.main') || '').trim().toLowerCase(); if (p) cmd({ tipo: 'tarefa', acao: 'executar', n: tSel, prog: p, passo: true }); } }, { t: 'Reset and Debug' }, { t: 'Do @ RETURN' }, '-', { t: 'Kill All Tasks', f: async () => { await cmd({ tipo: 'tarefa', acao: 'abortarTudo' }); for (const t of S.tar) cmd({ tipo: 'tarefa', acao: 'matar', n: t.n }, true); } }], e.clientX, e.clientY); }; });
}
// IO Watcher
const ROT = { 1: 'o.close', 2: 'sem.falhas', 3: 'ciclo.auto', 4: 'place.ok', 5: 'place.free', 17: 'SNLD 1', 18: 'SNLD 2', 19: 'SNLD 3', 1001: 'vacuo.ok', 2033: 'estop.ok', 2034: 'ciclo.auto', 2035: 'place.ok', 2036: 'place.free', 2037: 'high.speed', 2039: 'setup.0', 2040: 'setup.1', 2041: 'setup.2' };
const GRUPOS = [['Digital Outputs 0001–0008 (XIO) · robô → CLP', 1, 8], ['Digital Outputs 0017–0020 (TIO)', 17, 20], ['Digital Inputs 1001–1012 (XIO)', 1001, 1012], ['Digital Inputs 1017–1021 (TIO)', 1017, 1021], ['Soft Signals 2001–2008 · robô → CLP (EtherNet/IP)', 2001, 2008], ['Soft Signals 2033–2048 · CLP → robô (EtherNet/IP)', 2033, 2048]];
$('#ioGrupos').innerHTML = GRUPOS.map(([t, a, b]) => { let h = `<div class="io-g"><b>${t}</b><div class="io-l">`; for (let n = a; n <= b; n++) h += `<button class="io-b${n >= 2033 && n <= 2048 ? ' clp' : ''}" data-n="${n}" title="${ROT[n] || ''}"><i></i>${String(n).padStart(4, '0')}<small>${ROT[n] || '&nbsp;'}</small></button>`; return h + '</div></div>'; }).join('');
$$('.io-b').forEach((b) => { b.onclick = () => { const n = +b.dataset.n; if (n >= 1001 && $('#ioForcar').checked) { const f = S.io.forc[n]; return cmd({ tipo: 'sinal', n, forcar: f == null ? true : f ? false : null }); } return cmd({ tipo: 'sinal', n }); }; });
function bitDe(n) { const io = S.io; if (n <= 8) return io.o[n - 1] === '1'; if (n <= 20) return io.t[n - 17] === '1'; if (n >= 1001 && n <= 1012) return io.i[n - 1001] === '1'; if (n >= 1017 && n <= 1021) return io.ti[n - 1017] === '1'; return io.soft.includes(n); }
function tabIO() { $$('.io-b').forEach((b) => { const n = +b.dataset.n; b.classList.toggle('on', bitDe(n)); b.classList.toggle('forc', S.io.forc[n] != null); }); }
function fbLista() { const mods = {}; progs.forEach((p) => { mods[p.modulo] = (mods[p.modulo] || 0) + p.texto.length; }); $('#fbLista').innerHTML = Object.keys(mods).sort().map((m) => `<div><span>▫</span><span>${esc(m)}.v2</span><span>${(mods[m] / 1024).toFixed(1)} KB</span></div>`).join('') + '<div><span>▫</span><span>variables.var</span><span>—</span></div>'; }
// Virtual Front Panel
$$('[name=vfpModo]').forEach((r) => { r.onchange = () => cmd({ tipo: 'fp', acao: 'modo', v: r.value }); }); $('#vfpPower').onclick = () => cmd({ tipo: 'fp', acao: 'hp' }); $('#vfpEstop').onclick = () => cmd({ tipo: 'fp', acao: 'estop' });
function painelVFP() { const rb = S.rb; $$('[name=vfpModo]').forEach((r) => { r.checked = r.value === rb.modo; }); const p = $('#vfpPower'); p.classList.toggle('on', rb.hp === 2); p.classList.toggle('ped', rb.hp === 1); $('#vfpEstop').classList.toggle('press', !!rb.es.fp);
  $('#vfpCanais').innerHTML = [['Front Panel', rb.es.fp], ['Pendant T20', rb.es.pend], ['User E-Stop (XUSR · S0)', rb.es.usr], ['Line E-Stop (porta SQ1)', rb.es.porta && rb.modo === 'auto']].map(([t, ab]) => `<span class="${ab ? 'ab' : ''}">${t}</span>`).join(''); }

// ================================================================== ACE: V+ Jog Control
const jog = { modo: 'joint', ver: 'world', tipo: 'vel' };
function eixosJog() {
  const nomes = jog.modo === 'joint' ? ['J1', 'J2', 'J3', 'J4'] : jog.modo === 'comp' ? [] : ['X', 'Y', 'Z', 'RZ'];
  $('#jogEixos').innerHTML = nomes.length ? nomes.map((n, i) => `<b>${n}</b><button data-e="${i}" data-s="-1" title="Move Axis −">−</button><button data-e="${i}" data-s="1" title="Move Axis +">+</button>`).join('') : '<span style="grid-column:1/4" class="rot-ace">Comp: o robô está sob comando do computador (programa). Escolha Joint, World ou Tool para mover à mão.</span>';
  $$('#jogEixos button').forEach((bt) => { const e = +bt.dataset.e, sinal = +bt.dataset.s, real = jog.modo === 'joint' ? e : e === 3 ? 5 : e;
    segura(bt, () => (jog.tipo === 'inc' ? cmd({ tipo: 'jogInc', modo: jog.modo, eixo: real, sinal, dist: +$('#jogVal').value }, true) : cmd({ tipo: 'jog', modo: jog.modo, eixo: real, sinal, pct: +$('#jogVal').value }, true)), () => { if (jog.tipo !== 'inc') cmd({ tipo: 'jog' }); }); });
}
$$('#jogModo button').forEach((b) => { b.onclick = () => { jog.modo = b.dataset.m; $$('#jogModo button').forEach((x) => x.classList.toggle('ativa', x === b)); eixosJog(); }; });
$$('#jogVer button').forEach((b) => { b.onclick = () => { jog.ver = b.dataset.v; $$('#jogVer button').forEach((x) => x.classList.toggle('ativa', x === b)); painelJog(); }; });
$$('#jogTipo button').forEach((b) => { b.onclick = () => { jog.tipo = b.dataset.j; $$('#jogTipo button').forEach((x) => x.classList.toggle('ativa', x === b)); $('#jogVal').value = jog.tipo === 'inc' ? 5 : 25; $('#jogVal').max = jog.tipo === 'inc' ? 10 : 100; $('#jogUn').textContent = jog.tipo === 'inc' ? 'mm / °' : '%'; }; });
segura($('#jogTo'), () => cmd({ tipo: 'jogTo', on: true, nome: $('#jogLoc').value, pct: +$('#jogVelLoc').value }, true), () => cmd({ tipo: 'jogTo', on: false }));
segura($('#jogAppro'), () => cmd({ tipo: 'jogTo', on: true, nome: $('#jogLoc').value, appro: +$('#jogAlt').value, pct: +$('#jogVelLoc').value }, true), () => cmd({ tipo: 'jogTo', on: false }));
$('#jogHere').onclick = async () => { const n = $('#jogLoc').value; if (n && confirm(`Here: gravar a posição atual em ${n}?`)) await cmd({ tipo: 'var', acao: 'aqui', nome: n }); };
$('#jogNova').onclick = () => novaVar(true);
function painelJog() {
  const rb = S.rb, f = (v) => v.toFixed(3);
  $('#jogPos').innerHTML = jog.ver === 'world' ? ['X', 'Y', 'Z', 'Yaw', 'Pitch', 'Roll'].map((n, i) => `<div><small>${n}</small>${f(rb.h[i])}</div>`).join('') : ['J1', 'J2', 'J3', 'J4'].map((n, i) => `<div><small>${n}${rb.lim === i + 1 ? ' !' : ''}</small>${f(rb.q[i])}</div>`).join('') + `<div><small>cfg</small>${rb.righty ? 'RIGHTY' : 'LEFTY'}</div>`;
  const t0 = S.tar.find((t) => t.e === 4 && t.n === rb.dono), e = $('#jogEstado'); const txt = rb.fase !== 'ok' ? 'Controller is not ready' : t0 ? 'Robot under program control' : rb.estop ? 'E-STOP' : rb.hp !== 2 ? 'Robot power is off' : rb.modo === 'manual' ? 'Manual mode: use the T20 pendant' : 'Ready';
  e.textContent = txt; e.classList.toggle('ocup', txt !== 'Ready');
  const sr = $('#jogRobo'); if (!sr.options.length || sr.options[0].text !== `R1 ${rb.nome}`) sr.innerHTML = `<option>R1 ${esc(rb.nome)}</option>`;
  const st = $('#jogTool'), tt = `grip.tool (${rb.tool.slice(0, 3).map((x) => x.toFixed(0)).join(', ')})`; if (!st.options.length || st.options[0].text !== tt) st.innerHTML = `<option>${tt}</option>`;
}

// ================================================================== simulador: célula
for (const b of ['s1', 's2', 's3']) { const el = $('#cel' + b.toUpperCase()); const d = (e) => { e.preventDefault(); cmd({ tipo: 'celula', acao: 'botao', b, v: true }); }, u = () => cmd({ tipo: 'celula', acao: 'botao', b, v: false }); el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u); el.addEventListener('pointerleave', (e) => { if (e.buttons) u(); }); }
$('#celS0').onclick = () => cmd({ tipo: 'celula', acao: 'botao', b: 's0' });
$$('#celSel button').forEach((b) => { b.onclick = () => cmd({ tipo: 'celula', acao: 'sel', v: +b.dataset.v }); });
$('#celPorta').onclick = () => cmd({ tipo: 'celula', acao: 'porta' });
$('#celDemo').onchange = () => cmd({ tipo: 'celula', acao: 'demo', v: $('#celDemo').checked });
$('#celAlim').onchange = () => cmd({ tipo: 'celula', acao: 'alimenta', v: $('#celAlim').checked });
$('#celLimpar').onclick = () => cmd({ tipo: 'celula', acao: 'limpar' }); $('#celReiniciar').onclick = () => cmd({ tipo: 'celula', acao: 'reiniciar' });
$$('[data-pfalha]').forEach((c) => { c.onchange = () => cmd({ tipo: 'celula', acao: 'falha', f: c.dataset.pfalha, v: c.checked }); });
function painelCelula() {
  const c = S.cel, p = c.painel, e = S.plc.eip.s, m = S.plc.mb.s;
  $('#luzR').classList.toggle('on', c.luz.r); $('#luzA').classList.toggle('on', c.luz.a); $('#luzV').classList.toggle('on', c.luz.v);
  $('#celS1').classList.toggle('press', p.s1); $('#celS2').classList.toggle('press', p.s2); $('#celS3').classList.toggle('press', p.s3); $('#celS0').classList.toggle('press', p.s0);
  $$('#celSel button').forEach((b) => b.classList.toggle('ativa', +b.dataset.v === p.sel)); $('#celPorta').textContent = p.porta ? 'Abrir a porta' : 'Fechar a porta'; $('#celDemo').checked = S.plc.demo; $('#celAlim').checked = c.alimenta;
  $$('[data-pfalha]').forEach((x) => { x.checked = !!c.falha[x.dataset.pfalha]; });
  $('#celCards').innerHTML = `<div>Peças entregues<b>${c.cont.pecas}</b></div><div>Pistas 1·2·3<b>${c.cont.pista.join('·')}</b></div><div>Descartadas<b>${c.cont.descarte}</b></div><div>Caídas / batidas<b>${c.cont.caidas} / ${S.rb.col}</b></div><div>Ar comprimido<b>${c.pAr.toFixed(2)} MPa</b></div><div>Esteiras M1·M2<b>${Math.round(c.v1 * 100)}·${Math.round(c.v2 * 100)} %</b></div>`;
  const o = S.io.o, lin = (on, t, rede) => `<div><i class="${on ? 'on' : ''}"></i>${t} <span class="tag-rede ${rede === 'mb' ? 'mb' : ''}">${rede === 'mb' ? 'Modbus' : rede === 'eip' ? 'EtherNet/IP' : 'fio'}</span></div>`;
  $('#celFios').innerHTML = ['Saída 1 · vácuo', 'Saída 2 · sem.falhas', 'Saída 3 · ciclo.auto', 'Saída 4 · place.ok', 'Saída 5 · place.free'].map((t, i) => lin(o[i] === '1', t + ' <code>robô → CLP</code>', 'eip')).join('')
    + ['2033 estop.ok', '2034 ciclo.auto', '2035 place.ok', '2036 place.free', '2037 high.speed', '', '2039 setup.0', '2040 setup.1', '2041 setup.2'].map((t, i) => (t ? lin(e[i] === '1', t + ' <code>CLP → robô</code>', 'eip') : '')).join('')
    + lin(m[0] === '1', `M1 esteira de entrada${c.falha.q1 ? ' (Q1 desarmado!)' : ''} <code>CLP → célula</code>`, 'mb') + lin(m[1] === '1', `M2 esteira de saída${c.falha.q2 ? ' (Q2 desarmado!)' : ''} <code>CLP → célula</code>`, 'mb')
    + lin(c.b[0], 'B1 peça no pick', 'mb') + lin(c.b[1], 'B2 zona de place', 'mb') + lin(c.b[2], 'B3 saída', 'mb') + lin(c.arOk, 'SP1 ar comprimido', 'mb') + lin(S.io.i[0] === '1', '1001 vacuostato → robô', 'fio');
}

// ================================================================== simulador: bancada
const selMod = $('#banModelo'); [['i4-350L', 'i4-350L'], ['i4-450L', 'i4-450L'], ['i4-550L', 'i4-550L'], ['i4-550L-350Z', 'i4-550L (350 mm Z)']].forEach(([v, t]) => selMod.add(new Option(t, v)));
selMod.onchange = () => trocaModelo(selMod.value);
$('#ban24').onchange = () => cmd({ tipo: 'bancada', acao: 'alim24', v: $('#ban24').checked }); $('#ban48').onchange = () => cmd({ tipo: 'bancada', acao: 'alim48', v: $('#ban48').checked });
segura($('#banFreio'), () => cmd({ tipo: 'bancada', acao: 'freio', v: true }), () => cmd({ tipo: 'bancada', acao: 'freio', v: false }));
$('#banApoio').onchange = () => cmd({ tipo: 'bancada', acao: 'apoio', v: $('#banApoio').checked });
$$('[data-falha]').forEach((c) => { c.onchange = () => cmd({ tipo: 'bancada', acao: 'falha', f: c.dataset.falha, v: c.checked }); });
$('#banOut8').onchange = () => cmd({ tipo: 'bancada', acao: 'out8', v: $('#banOut8').checked }); $('#banPend').onchange = () => cmd({ tipo: 'bancada', acao: 'pendante', v: $('#banPend').checked });
$('#banRestaurar').onclick = async () => { if (confirm('Voltar os programas e as variáveis ao workspace de fábrica? O que você escreveu será apagado.')) { const r = await cmd({ tipo: 'restaurar' }); if (r.ok) { Object.keys(buf).forEach((k) => delete buf[k]); await carregaProgs(); abreDoc('prog:rob.monitor'); } } };
$('#banMao').innerHTML = [0, 1, 2, 3].map((i) => `<div class="mao"><b>J${i + 1}</b><input type="range" data-j="${i}" step="0.1"><span></span></div>`).join('');
$$('#banMao input').forEach((r) => { r.oninput = async () => { const x = await cmd({ tipo: 'bancada', acao: 'mao', j: +r.dataset.j, v: +r.value }, true); r.title = x.msg || ''; if (!x.ok) aviso(x.msg); }; });
function painelBancada() {
  const rb = S.rb, c = S.cfg; if (document.activeElement !== selMod) selMod.value = rb.modelo;
  $('#ban24').checked = rb.a24; $('#ban48').checked = rb.a48; $('#banApoio').checked = !!rb.apoio;
  $$('[data-falha]').forEach((x) => { x.checked = !!rb.falha[x.dataset.falha]; });
  $('#banOut8').checked = !!c.out8HP; $('#banPend').checked = c.pendante !== false;
  $$('#banMao .mao').forEach((d, i) => { const r = $('input', d); r.min = rb.L[i][0]; r.max = rb.L[i][1]; if (document.activeElement !== r) r.value = rb.q[i]; $('span', d).textContent = rb.q[i].toFixed(1) + (i === 2 ? ' mm' : ' °'); });
  $('#banFicha').textContent = `alcance ${({ 'i4-350L': '350', 'i4-450L': '450' })[rb.modelo] || '550'} mm · curso Z ${rb.L[2][1]} mm · J1 ±${rb.L[0][1]}° · J2 ±${rb.L[1][1]}° · carga 5 kg`;
}

// ================================================================== simulador: missões
const feitas = new Set(guarda.get('missoes', [])), mem = {};
function missoes() {
  const c = { S, vars, mon: monTexto, mem }; let mudou = false;
  for (const m of MISSOES) if (!feitas.has(m.id)) { let ok = false; try { ok = m.confere(c); } catch (e) { ok = false; } if (ok) { feitas.add(m.id); mudou = true; aviso('Missão concluída: ' + m.titulo); } }
  if (mudou) guarda.set('missoes', [...feitas]);
  if (!wMis.el.hidden && (mudou || !missoes.feito)) { missoes.feito = true; $('#missoes').innerHTML = MISSOES.map((m, i) => `<div class="missao ${feitas.has(m.id) ? 'ok' : ''}"><i>${feitas.has(m.id) ? '✓' : i + 1}</i><div><b>${esc(m.titulo)}</b><span>${esc(m.texto)}</span></div></div>`).join('') + `<div class="linha"><button id="misZera">Recomeçar as missões</button></div>`; $('#misZera').onclick = () => { feitas.clear(); guarda.set('missoes', []); missoes.feito = false; }; }
  $('#btMis').textContent = `Missões ${feitas.size}/${MISSOES.length}`;
}
$('#btMis').addEventListener('click', () => { missoes.feito = false; });

// ================================================================== simulador: Comunicação com o CLP (robô = EtherNet/IP, processo = Modbus TCP)
let redeT = 0, redeFiltro = 'tudo';
async function painelRede(forca) {
  if (performance.now() - redeT < (wRede.el.hidden ? 3000 : 450) && !forca) return; redeT = performance.now();
  const r = redeInfo = await pega('api/rede'); if (wRede.el.hidden) return; const el = $('#redeCorpo'), ip = r.ip === '0.0.0.0' ? 'todas as placas deste PC' : r.ip;
  if (!el.dataset.feito) {
    el.dataset.feito = 1;
    el.innerHTML = `<div class="rede-duas">
      <div><h4>🤖 Robô · EtherNet/IP <small>(o robô é o adapter)</small></h4><div class="st" id="rdEip"></div><ol class="passos"><li>No CODESYS instale o arquivo <a href="docs/i4L_SIM.eds" download>i4L_SIM.eds</a>.</li><li><i>Ethernet → EtherNet_IP_Scanner</i> → adicione o <b>i4L-SIM</b> com o IP deste simulador. Adicione o robô <b>antes</b> do Modbus.</li><li>Conexão Exclusive Owner: <b>34 bytes</b> de entrada (T→O), <b>10 bytes</b> de saída (O→T), RPI 20 ms.</li><li>O CLP escreve os <b>soft signals 2033 a 2048</b> (o template lê com <code>SIG(i.ciclo.auto)</code>) e lê as saídas digitais, o estado e a posição do robô.</li></ol></div>
      <div><h4>🏭 Processo · Modbus TCP <small>(a remota da célula é o servidor)</small></h4><div class="st" id="rdMb"></div><ol class="passos"><li><i>Ethernet → Modbus_TCP_Master → Modbus_TCP_Slave</i> com o IP deste simulador, porta <b id="rdPorta">502</b>.</li><li>Crie 4 canais, nesta ordem: <b>FC02</b> Read Discrete Inputs (offset 0, 16 bits) · <b>FC04</b> Read Input Registers (0, 3) · <b>FC15</b> Write Multiple Coils (0, 16) · <b>FC16</b> Write Multiple Registers (0, 2).</li><li>O CLP lê sensores, botoeiras e falhas, e escreve motores, sinaleiros e a velocidade das esteiras.</li></ol></div></div>
    <p class="nota" style="margin:4px 0">📱 Realidade virtual no celular: botão <b>Realidade virtual</b> na barra do 3D, por HTTPS na porta <b>${(Number(location.port) || 3480) + 5000}</b> (a da tela + 5000). Só observa: não entra nesta troca de dados com o CLP.</p>
    <div class="linha"><span>Arquivos para o CLP:</span><a href="docs/GVL_SIM.st" download>GVL_SIM.st</a> · <a href="docs/PRG_Celula.st" download>PRG_Celula.st</a> · <a href="docs/i4L_SIM.eds" download>i4L_SIM.eds</a><span class="esp"></span><span class="nota">Sem CLP? Clique em <b>▶ Simular</b>: o CLP virtual faz o papel do seu programa.</span></div>
    <div class="linha"><div class="seg linha" id="rdFiltro" style="margin:0"><button data-f="tudo" class="ativa">Tudo</button><button data-f="eip">Robô (EtherNet/IP)</button><button data-f="mb">Processo (Modbus TCP)</button></div><button id="rdCopia">Copiar tabela</button><span class="nota">E = simulador → CLP · S = CLP → simulador. Rede caiu ou CLP em STOP: as saídas daquela rede vão a zero.</span></div>
    <table class="tab" id="redeTab"><thead><tr><th style="width:88px">Rede</th><th style="width:150px">Variável</th><th style="width:22px"></th><th style="width:52px">Tipo</th><th style="width:180px">Endereço</th><th style="width:68px">CODESYS</th><th style="width:54px">Valor</th><th>Significado</th></tr></thead><tbody></tbody></table>`;
    $$('#rdFiltro button').forEach((b) => { b.onclick = () => { redeFiltro = b.dataset.f; $$('#rdFiltro button').forEach((x) => x.classList.toggle('ativa', x === b)); painelRede(true); }; });
    $('#rdCopia').onclick = () => { const t = r.tabela.map((x) => [x.rede === 'eip' ? 'EtherNet/IP' : 'Modbus TCP', x.nome, x.sent, x.tipo, x.end, x.codesys, x.sig].join('\t')).join('\n'); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => aviso('tabela copiada'), () => aviso('não consegui copiar: selecione a tabela e use Ctrl+C')); };
  }
  const demo = S && S.plc.demo, eV = S && S.plc.eip.vivo, mV = S && S.plc.mb.vivo;
  $('#rdEip').textContent = `${ip} · TCP 44818 / UDP 2222 · ${demo ? 'CLP virtual no comando' : eV ? 'scanner trocando dados' : r.rede.eip.io ? 'conexão aberta, sem dados (CLP em STOP?)' : 'aguardando o Forward Open do CLP'}`; $('#rdEip').classList.toggle('ok', !!(demo || eV));
  $('#rdMb').textContent = `${ip}:${r.rede.modbus.porta} · ${demo ? 'CLP virtual no comando' : r.rede.modbus.clientes ? `${r.rede.modbus.clientes} CLP conectado(s)` : 'aguardando o CLP'} · ${r.rede.modbus.reqs} pedidos`; $('#rdMb').classList.toggle('ok', !!(demo || mV)); $('#rdPorta').textContent = r.rede.modbus.porta;
  const val = (x) => { const d = r[x.rede], a = x.sent === 'E' ? (x.tipo === 'BOOL' ? d.bitsE : d.regE) : (x.tipo === 'BOOL' ? d.bitsS : d.regS); const v = a[x.i]; return x.tipo === 'BOOL' ? (v ? 1 : 0) : (v || 0); };
  $('#redeTab tbody').innerHTML = r.tabela.filter((x) => redeFiltro === 'tudo' || x.rede === redeFiltro).map((x) => `<tr><td><span class="tag-rede ${x.rede === 'mb' ? 'mb' : ''}">${x.rede === 'eip' ? 'EtherNet/IP' : 'Modbus TCP'}</span></td><td>${x.nome}</td><td>${x.sent}</td><td>${x.tipo}</td><td>${x.end}${x.classico ? ` <small>${x.classico}</small>` : ''}</td><td>${x.codesys}</td><td style="text-align:right;font-family:var(--mono)">${val(x)}</td><td>${esc(x.sig)}</td></tr>`).join('');
}

// ================================================================== topo e laço de atualização
const COR_LED = { apagado: '#333', branco: '#fff', azul: '#2a7bff', verde: '#20e060', vermelho: '#ff2a1a' };
const TXT_LED = (rb) => (rb.fase === 'off' ? 'Sem 24 VCC' : rb.fase === 'init' ? 'Iniciando' : rb.fase === 'boot' ? 'Dando partida' : rb.errSis ? 'Erro de sistema' : rb.estop ? 'Parada de emergência' : rb.hp === 2 ? (rb.modo === 'auto' ? 'Operando em Automático' : 'Operando em Manual') : rb.modo === 'auto' ? 'Parado · Automático' : 'Parado · Manual');
function topo() {
  const rb = S.rb, ch = (id, txt, cl) => { const e = $(id); (e.querySelector('span') || e).textContent = txt; e.className = 'chip ' + (cl || ''); };
  ch('#chipLed', rb.hp === 1 ? `High Power pedido: aperte o botão piscante (${rb.tPed.toFixed(0)} s)` : TXT_LED(rb), rb.errSis || rb.estop ? 'erro' : rb.hp === 2 ? 'ok' : rb.hp === 1 ? 'alerta' : ''); $('#chipLed .bola').style.background = COR_LED[rb.led.cor]; $('#chipLed .bola').style.opacity = rb.led.modo === 'fixo' ? 1 : (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(performance.now() / 1000 * rb.led.hz * 6.283)));
  const p = S.plc; ch('#chipClp', p.demo ? 'CLP virtual' : p.eip.vivo && p.mb.vivo ? 'CLP: EtherNet/IP ✓ Modbus ✓' : p.eip.vivo ? 'CLP: EtherNet/IP ✓ Modbus ✗' : p.mb.vivo ? 'CLP: EtherNet/IP ✗ Modbus ✓' : 'CLP: sem conexão', p.demo || (p.eip.vivo && p.mb.vivo) ? 'ok' : p.eip.vivo || p.mb.vivo ? 'alerta' : '');
  const bs = $('#btSimular'), rod = S.sim.on || S.demo.ciclo; bs.textContent = rod ? '■ Parar simulação' : '▶ Simular'; bs.classList.toggle('on', rod);
  const cs = $('#chipSim'); cs.hidden = !(S.sim.msg && (S.sim.on || S.sim.fase === 'erro')); cs.textContent = S.sim.msg; cs.title = S.sim.msg; cs.className = 'chip ' + (S.sim.fase === 'erro' ? 'erro' : S.sim.fase === 'rodando' ? 'ok' : 'alerta');
  $('#subMarca').textContent = `${rb.nome} · ACE ${VERSAO.ace} em emulação · v${VERSAO.sim}`;
  const tit = `ACE 4 Template Padrão V+ - i4L - ${rb.nome}_0 - Automation Control Environment`; if ($('#aceTitulo').textContent !== tit || !$('#mvDev').options.length) { $('#aceTitulo').textContent = tit; $('#mvDev').innerHTML = `<option>${esc(rb.nome)}_0</option>`; arvore(); pintaDocs(); }
  for (const b of [$('#tscPower'), $('#jogPower')]) { b.classList.toggle('on', rb.hp === 2); b.classList.toggle('ped', rb.hp === 1); } $('#tscPower span').textContent = rb.hp === 2 ? 'ON' : rb.hp === 1 ? '…' : 'OFF';
  if (document.activeElement !== $('#tscVel') && document.activeElement !== $('#tscVelR')) { $('#tscVel').value = rb.vel; $('#tscVelR').value = rb.vel; }
  const t0 = S.tar.find((t) => t.n === 0); $('#stCtl').textContent = `Task 0: ${t0 && t0.e === 4 ? `${t0.a}, line ${t0.l}` : t0 && t0.e === 2 ? (t0.m || 'paused') : 'idle'}  ·  X ${rb.h[0].toFixed(1)}  Y ${rb.h[1].toFixed(1)}  Z ${rb.h[2].toFixed(1)}  Roll ${rb.h[5].toFixed(1)}`;
  $('#hud').textContent = `${rb.nome}   ${rb.righty ? 'RIGHTY' : 'LEFTY'}   monitor ${rb.vel} %\nX ${rb.h[0].toFixed(2).padStart(8)}  Y ${rb.h[1].toFixed(2).padStart(8)}  Z ${rb.h[2].toFixed(2).padStart(8)}  roll ${rb.h[5].toFixed(2).padStart(8)}\nJ1 ${rb.q[0].toFixed(2).padStart(7)}  J2 ${rb.q[1].toFixed(2).padStart(8)}  J3 ${rb.q[2].toFixed(2).padStart(7)}  J4 ${rb.q[3].toFixed(2).padStart(9)}\nponta ${String(rb.vt).padStart(4)} mm/s   movimento ${String(rb.prog).padStart(3)} %` + (rb.erro.cod ? `\n${rb.erro.msg} (${rb.erro.cod})` : '');
}
let tLento = 0, edChave = '';
function recebe(s) {
  S = s; if (!S) return;
  if (s.rev.progs !== rev.progs) { rev.progs = s.rev.progs; carregaProgs().then(() => { const n = pSel(); if (n && buf[n] && !buf[n].sujo) { const r = ed.scrollTop; delete buf[n]; mostraProg(n); ed.scrollTop = r; rola(); } pintaDocs(); if (docAtivo === 'save') docSave(); }); }
  if (s.rev.vars !== rev.vars) { rev.vars = s.rev.vars; carregaVars(); }
  if (s.rev.mon !== rev.mon || s.rev.ev !== rev.ev) { rev.mon = s.rev.mon; rev.ev = s.rev.ev; atualizaMonitor(); }
  const agora = performance.now();
  fp.atualiza(S, agora / 1000);
  if (agora - tLento < 150) return; tLento = agora;
  topo(); if (!wT20.el.hidden) t20.atualiza(S);
  if (!ace.classList.contains('sem-dir')) { tabTarefas(); painelJog(); const ta = ($('#tscAbas .ativa') || {}).dataset.t; if (ta === 'io') tabIO(); else if (ta === 'vfp') painelVFP(); }
  if (!wCel.el.hidden) painelCelula(); if (!wBan.el.hidden) painelBancada();
  const k = S.tar.map((t) => (t.pilha || []).join('>') + t.e).join() + '|' + S.bp.join(); if (k !== edChave) { edChave = k; if (pSel()) pintaEditor(); arvore(); }
  if ((docAtivo === 'vars' || !$('#m-watch').hidden) && agora - (recebe.tv || 0) > 1200 && S.tar.some((t) => t.e === 4)) { recebe.tv = agora; carregaVars(); }
  if (docAtivo === 'robo' && agora - (recebe.tr || 0) > 1000) { recebe.tr = agora; docRobo(); }
  if (docAtivo === 'ctrl' && agora - (recebe.tc || 0) > 1500) { recebe.tc = agora; docCtrl(); }
  missoes(); painelRede();
}
function liga() { const es = new EventSource('api/eventos'); es.onmessage = (e) => recebe(JSON.parse(e.data)); es.addEventListener('v', (m) => vrTela.poses(JSON.parse(m.data))); es.onerror = () => { $('#chipClp').textContent = 'simulador fora do ar'; }; }
addEventListener('keydown', (e) => { if (e.target.matches('input, textarea, select') || e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key.toLowerCase(); const b = { p: '#btPaineis', f: '#btFP', t: '#btT20', c: '#btCel', b: '#btBan' }[k]; if (b) $(b).click(); });

// ================================================================== partida
(async function inicio() {
  eixosJog(); redeInfo = await pega('api/rede').catch(() => null); await carregaProgs(); await carregaVars();
  const m = guarda.get('multi', 'build'); multi(m); if (guarda.get('lay.sem-multi', false)) alterna('sem-multi', true);
  const ta = $(`#tscAbas [data-t=${guarda.get('tsc', 'task')}]`); if (ta) ta.click();
  abertos = abertos.filter((d) => !d.startsWith('prog:') || progs.some((p) => p.nome === d.slice(5))); if (!abertos.length) abertos = ['prog:rob.monitor']; if (!abertos.includes(docAtivo)) docAtivo = abertos[0];
  S = await pega('api/estado'); abreDoc(docAtivo); poeOnline(true);
  if (guarda.get('win.winFP', false)) wFP.abre(true); if (guarda.get('win.winT20', false)) wT20.abre(true); if (guarda.get('win.winCel', false)) wCel.abre(true);
  if (!guarda.get('visto2', false)) {
    $('#inicioCorpo').innerHTML = `<p><b>Quer ver funcionando agora?</b> Clique em <b style="color:#35c46f">▶ Simular</b>, no alto da tela: o simulador liga o controlador, o High Power, roda o programa <b>rob.monitor</b> e dá a partida, com o <b>CLP virtual</b> comandando as esteiras e autorizando o robô.</p>
    <ol class="passos"><li>A janela escura à esquerda reproduz o <b>ACE 4</b>: no <b>Multiview Explorer</b> dê dois cliques em um programa de <b>V+ Modules</b> para abrir o editor.</li><li>No <b>Task Status Control</b> (à direita) ficam o botão <b>Robot Power</b>, a velocidade (Monitor Speed) e as tarefas. Logo abaixo, o <b>V+ Jog Control</b>.</li><li>No editor: <b>F9</b> põe um breakpoint, <b>F10</b>/<b>F11</b> andam passo a passo, <b>F5</b> continua.</li><li>O robô fala <b>EtherNet/IP</b> e o processo (esteiras, sensores) fala <b>Modbus TCP</b>: veja <b>Comunicação com o CLP</b>.</li><li>Tem óculos tipo VR Box? O botão <b>Realidade virtual</b> (na barra do 3D) mostra um QR Code: o celular entra na célula, ao vivo, e só observa.</li></ol>
    <p class="nota">Atalhos: <b>P</b> oculta os painéis · <b>F</b> Front Panel · <b>T</b> Pendant T20 · <b>C</b> Célula · <b>B</b> Bancada. No 3D dá para clicar nas botoeiras, na porta e no LED do braço (botão do freio).</p><div class="linha"><button class="destaque" id="iniOk">Começar</button></div>`;
    wIni.abre(true); $('#iniOk').onclick = () => { wIni.abre(false); guarda.set('visto2', true); };
  }
  liga(); laco();
})();
if (/[?&]gancho=1/.test(location.search)) import('./gancho.js').then((m) => m.liga({ cena, cmd, estado: () => S, abreDoc })).catch(() => { /* só existe na montagem de teste */ });
