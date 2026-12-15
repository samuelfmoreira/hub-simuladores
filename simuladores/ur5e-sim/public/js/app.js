/*
 * ============================================================================
 *  TEACH PENDANT — interface no estilo PolyScope 5 (e-Series)
 * ============================================================================
 */
'use strict';
const sock = io();
const DEG = Math.PI / 180;
let E = null, CFG = null, COM = null, PROG = null;
let aba = 'programa', subInst = 'tcp', subES = 'robo', selId = null;
const cmd = (acao, dados = {}) => new Promise(r => sock.emit('cmd', Object.assign({ acao }, dados), r));
window.urCmd = (acao, dados) => sock.emit('cmd', Object.assign({ acao }, dados));

// ---------------------------------------------------------------- utilidades
function h(tag, at, ...filhos) {
  const el = document.createElement(tag);
  if (at) for (const [k, v] of Object.entries(at)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list') { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) el.append(f.nodeType ? f : document.createTextNode(String(f)));
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fx = (v, n = 2) => (v === undefined || v === null || isNaN(v)) ? '—' : Number(v).toFixed(n);
function segurar(el, aoRepetir, intervalo = 50, aoSoltar) {
  let t = null;
  const ini = (ev) => { ev.preventDefault(); el.classList.add('on'); aoRepetir(); t = setInterval(aoRepetir, intervalo); };
  const fim = () => { if (!t) return; clearInterval(t); t = null; el.classList.remove('on'); if (aoSoltar) aoSoltar(); };
  el.addEventListener('pointerdown', ini);
  el.addEventListener('pointerup', fim); el.addEventListener('pointerleave', fim); el.addEventListener('pointercancel', fim);
  return el;
}
const ICON = {
  run: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm-2 6l6 4-6 4z"/>',
  prog: '<path d="M4 5h4v2H4zm6 0h10v2H10zM4 11h4v2H4zm6 0h10v2H10zM4 17h4v2H4zm6 0h10v2H10z"/>',
  inst: '<path d="M5 20h14v2H5zM8 18l2-7 5-3 2 2-4 3 2 5z"/><circle cx="16.5" cy="6.5" r="2.5"/>',
  move: '<path d="M12 2l3 3h-2v4h-2V5H9zm0 20l-3-3h2v-4h2v4h2zM2 12l3-3v2h4v2H5v2zm20 0l-3 3v-2h-4v-2h4V9z"/>',
  io: '<path d="M7 2h2v5H7zm8 0h2v5h-2zM5 8h14v4a7 7 0 01-6 6.9V22h-2v-3.1A7 7 0 015 12z"/>',
  log: '<path d="M3 3h2v16h16v2H3zm4 12l4-5 3 3 5-7 1.6 1.2-6.4 9-3-3-2.6 3.3z"/>',
  new: '<path d="M6 2h8l4 4v16H6zm7 1.5V7h3.5zM11 11v3H8v2h3v3h2v-3h3v-2h-3v-3z"/>',
  open: '<path d="M3 5h7l2 2h9v12H3z"/>',
  save: '<path d="M4 3h13l3 3v15H4zm3 2v5h9V5zm2 9a3 3 0 106 0 3 3 0 00-6 0z"/>',
  manual: '<path d="M8 13V5a1.5 1.5 0 013 0v6h.5V3a1.5 1.5 0 013 0v8h.5V4.5a1.5 1.5 0 013 0V15c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4l-2.3-4a1.4 1.4 0 012.3-1.5z"/>',
  auto: '<path d="M12 4a8 8 0 017.7 6h-2.1A6 6 0 106 12H4a8 8 0 018-8zm8 8a8 8 0 01-15.7 2h2.1A6 6 0 0018 12zM2 9l4 3H0zm22 6l-4-3h4z"/>',
  local: '<path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/>',
  remoto: '<path d="M12 18a2 2 0 110 4 2 2 0 010-4zM5 12l1.5 1.5a8 8 0 0111 0L19 12a10 10 0 00-14 0zm-3.5-3.5L3 10a13 13 0 0118 0l1.5-1.5a15 15 0 00-21 0zm7 7L10 17a3 3 0 014 0l1.5-1.5a5 5 0 00-7 0z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>', pause: '<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>', stop: '<path d="M5 5h14v14H5z"/>',
};
function icones(raiz = document) { $$('.ic', raiz).forEach(i => { const n = [...i.classList].find(c => c.startsWith('ic-')); if (n && !i.innerHTML) i.innerHTML = `<svg viewBox="0 0 24 24">${ICON[n.slice(3)] || ''}</svg>`; }); }
icones();

// ---------------------------------------------------------------- textos
const TXT_MODO = { 0: 'Desconectado', 1: 'Confirmar segurança', 2: 'Inicializando', 3: 'Desligado', 4: 'Ligado', 5: 'Inativo', 6: 'Liberando freios', 7: 'Em execução' };
const TXT_SEG = { 1: 'Normal', 2: 'Reduzido', 3: 'Parada protetiva', 4: 'Recuperação', 5: 'Parada de salvaguarda', 6: 'Parada de emergência do sistema', 7: 'Parada de emergência do robô', 8: 'Violação', 9: 'Falha' };
const TXT_JUNTA = { 236: 'Desligando', 237: 'Calib. parte D', 238: 'Liberando', 239: 'Desligada', 245: 'Sem resposta', 246: 'Init. motor', 247: 'Inicializando', 248: 'Erro calib.', 249: 'Bootloader', 250: 'Calibração', 252: 'Falha', 253: 'Em execução', 255: 'Inativa (freio)' };

// ---------------------------------------------------------------- escala do pendant
let layout = 'ambos';
// Largura do lado do pendant (fração da janela) definida pela alça de redimensionar; null = automático
let fracPendant = null;
try { const v = parseFloat(localStorage.getItem('ur5e.divisor')); if (v > 0.2 && v < 0.9) fracPendant = v; } catch (e) { /* */ }
function escalar() {
  const area = $('#area');
  area.className = layout === '3d' ? 'd3' : layout;
  const largLado = layout === 'ambos' ? window.innerWidth * (fracPendant || 0.6) : window.innerWidth;
  const W = largLado - 52;
  const H = window.innerHeight - 42 - 20 - 54 - 40 - 24;
  const s = Math.max(0.25, Math.min(W / 1280, H / 800));
  const tela = $('#tela'); tela.style.width = (1280 * s) + 'px'; tela.style.height = (800 * s) + 'px';
  $('#ps').style.transform = `scale(${s})`;
  // automático: o lado encolhe até a largura do pendant; com a alça: fica exatamente onde o usuário deixou
  $('#ladoPendant').style.width = layout !== 'ambos' ? '' : fracPendant ? largLado + 'px' : (1280 * s + 52) + 'px';
}
(() => {
  const dv = $('#divisor');
  let ativo = false;
  dv.addEventListener('pointerdown', (ev) => { ativo = true; dv.setPointerCapture(ev.pointerId); dv.classList.add('arrastando'); document.body.classList.add('redimensionando'); ev.preventDefault(); });
  dv.addEventListener('pointermove', (ev) => { if (!ativo) return; fracPendant = Math.max(0.22, Math.min(0.85, ev.clientX / window.innerWidth)); escalar(); });
  const fim = () => { if (!ativo) return; ativo = false; dv.classList.remove('arrastando'); document.body.classList.remove('redimensionando'); try { localStorage.setItem('ur5e.divisor', fracPendant); } catch (e) { /* */ } };
  dv.addEventListener('pointerup', fim); dv.addEventListener('pointercancel', fim);
  dv.addEventListener('dblclick', () => { fracPendant = null; try { localStorage.removeItem('ur5e.divisor'); } catch (e) { /* */ } escalar(); });
})();
window.addEventListener('resize', escalar);
$$('[data-layout]').forEach(b => b.onclick = () => { layout = b.dataset.layout; $$('[data-layout]').forEach(x => x.classList.toggle('ativo', x === b)); escalar(); });
escalar();

// ---------------------------------------------------------------- modal
const modal = $('#psModal');
let modalAtual = null;
function abrirModal(titulo, corpo, botoes = [], tipo = '') {
  if (layout === '3d') { layout = 'ambos'; $$('[data-layout]').forEach(x => x.classList.toggle('ativo', x.dataset.layout === 'ambos')); escalar(); } // o pendant precisa estar visível
  modal.innerHTML = '';
  const j = h('div', { class: 'janela' },
    h('div', { class: 'titulo ' + tipo }, titulo),
    h('div', { class: 'corpo' }, corpo),
    h('div', { class: 'acoes' }, botoes));
  modal.append(j); modal.classList.add('on'); icones(j);
  modalAtual = { tipo: 'local' };
  return j;
}
function fecharModal() { modal.classList.remove('on'); modal.innerHTML = ''; modalAtual = null; mostrarPopupFila(); }
const filaPopups = [];
function mostrarPopupFila() {
  if (modalAtual || !filaPopups.length) return;
  const p = filaPopups[0];
  abrirModal(p.titulo, p.msg, p.botoes.map(b => h('button', { class: 'b ' + (b.includes('Parar') ? '' : 'prim'), onclick: () => { cmd('popupResposta', { id: p.id, botao: b }); filaPopups.shift(); fecharModal(); } }, b)), p.tipo);
  modalAtual = { tipo: 'popup', id: p.id };
}
sock.on('popup', p => { if (!filaPopups.find(x => x.id === p.id)) filaPopups.push(p); mostrarPopupFila(); });
sock.on('popupFechado', id => { const i = filaPopups.findIndex(x => x.id === id); if (i >= 0) filaPopups.splice(i, 1); if (modalAtual && modalAtual.id === id) fecharModal(); });

// ---------------------------------------------------------------- dados do servidor
const LOG = [];
sock.on('logInicial', l => { LOG.length = 0; LOG.push(...l); if (aba === 'registro') render(); });
sock.on('log', e => { LOG.push(e); if (LOG.length > 500) LOG.shift(); if (aba === 'registro') atualizarLog(); });
sock.on('config', c => { const prim = !CFG; CFG = c; if (prim) render(); infoRede(); atualizarProcessos(); });
sock.on('com', c => { COM = c; infoRede(); if (aba === 'instalacao' || aba === 'es') atualizarCom(); });
sock.on('programa', p => { PROG = p; $('#cabPrograma').textContent = p.nome; if (aba === 'programa' || aba === 'executar') render(); });
// realidade virtual: poses das cabeças de quem está de óculos (para o espelho; quem usa é js/tela-vr-ur5e.js)
sock.on('vr', l => window.dispatchEvent(new CustomEvent('ur-vr', { detail: l })));
sock.on('estado', s => {
  E = s;
  window.dispatchEvent(new CustomEvent('ur-estado', { detail: s }));
  atualizarRodape(); atualizarAba(); atualizarMissao();
});

$('#infoRede').addEventListener('click', (ev) => { if (ev.target.id === 'btMarcha') cmd('clpMarcha', { v: !COM.clp.marcha }); });
function infoRede() {
  if (!CFG || !COM) return;
  const eip = COM.eip;
  $('#infoRede').innerHTML =
    `<span>${COM.celula && COM.celula.ligacao === 'clp' ? 'IP' : 'IP do robô'}: <b>${CFG.ipAdapter}</b></span>` +
    `<span class="pill ${COM.modbus.clientes.length ? 'ok' : ''}">${COM.celula && COM.celula.ligacao === 'clp' ? `Robô Modbus :${CFG.portaModbus} (${COM.modbus.clientes.length})` : `Modbus TCP :${CFG.portaModbus} · ${COM.modbus.clientes.length} cliente(s)`}</span>` +
    (COM.celula && COM.celula.ligacao === 'clp' ? `<a class="pill ${COM.celula.clientes.length ? 'ok' : ''}" href="celula.html" target="_blank" title="Mapa Modbus da célula (esteiras, máquina, sensores)">Célula Modbus ${COM.celula.host && COM.celula.host !== '0.0.0.0' ? COM.celula.host : ''}:${COM.celula.porta} (${COM.celula.clientes.length}) ↗</a>` : '') +
    `<a class="pill ${eip.conexoes.length ? 'ok' : ''}" href="eip.html" target="_blank" title="Abrir o diagnóstico EtherNet/IP: conexões, RPI medido e os dados byte a byte">EtherNet/IP: ${eip.conexoes.length ? eip.conexoes.map(c => c.remoto).join(', ') : (CFG.eip.habilitado ? (COM.celula && COM.celula.ligacao === 'clp' ? 'livre' : 'aguardando scanner') : 'desabilitado')} ↗</a>` +
    (COM.scanner.estado === 'conectado' || COM.clp.modo === 'modbus' ? (COM.clp.auto
      ? `<button id="btMarcha" class="${COM.clp.marcha ? 'marchaOn' : 'marchaOff'}" title="Liga/desliga a partida do CLP virtual (o Stop do pendant desliga)">CLP virtual: ${COM.clp.marcha ? '▶ em marcha' : '■ parado · dar partida'}</button>`
      : '<span class="pill av">CLP virtual (manual)</span>') : '');
}

// ---------------------------------------------------------------- cabeçalho
$$('#abas button').forEach(b => b.onclick = () => { aba = b.dataset.aba; render(); });
$('#btNovo').onclick = () => abrirModal('Novo programa', 'Criar um programa vazio? (o atual não salvo será perdido)', [
  h('button', { class: 'b', onclick: fecharModal }, 'Cancelar'),
  h('button', { class: 'b', onclick: () => { cmd('programaExemplo'); fecharModal(); aba = 'programa'; } }, 'Programa de exemplo (Pick & Place)'),
  h('button', { class: 'b prim', onclick: () => { cmd('novoPrograma'); fecharModal(); aba = 'programa'; selId = null; } }, 'Programa vazio')]);
$('#btAbrir').onclick = async () => {
  const r = await cmd('listarProgramas');
  abrirModal('Abrir programa', h('div', null, ...r.lista.map(n => h('div', { class: 'lin' }, h('button', { class: 'b', style: { minWidth: '320px', textAlign: 'left' }, onclick: () => { cmd('abrirPrograma', { nome: n }); fecharModal(); } }, '📄 ' + n)))), [h('button', { class: 'b', onclick: fecharModal }, 'Cancelar')]);
};
$('#btSalvar').onclick = () => {
  const inp = h('input', { class: 'c', value: PROG ? PROG.nome : 'programa', style: { width: '340px' } });
  abrirModal('Salvar programa', h('div', null, h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Nome do arquivo:'), inp), h('div', { class: 'nota' }, 'Salvo em data/programas/<nome>.json no computador do simulador.')), [
    h('button', { class: 'b', onclick: fecharModal }, 'Cancelar'),
    h('button', { class: 'b prim', onclick: async () => { await cmd('salvarPrograma', { nome: inp.value }); fecharModal(); } }, 'Salvar')]);
};
$('#btOperacional').onclick = () => cmd('operacional', { v: E && E.operacional === 'manual' ? 'automatico' : 'manual' });
$('#btRemoto').onclick = () => {
  if (!CFG.controleRemotoHabilitado) { abrirModal('Controle remoto', 'Habilite o Controle Remoto em ≡ Configurações > Sistema > Controle remoto.', [h('button', { class: 'b prim', onclick: fecharModal }, 'OK')], 'info'); return; }
  cmd('remoto', { v: !E.remoto });
};
$('#btMenu').onclick = () => telaConfiguracoes();

// ---------------------------------------------------------------- rodapé
$('#btInit').onclick = () => telaInicializar();
const slVel = $('#slVel');
slVel.oninput = () => cmd('slider', { v: slVel.value / 100 });
$('#chkReal').onchange = (e) => cmd('simulacao', { v: !e.target.checked });
$('#btPlay').onclick = () => cmd('play');
$('#btStep').onclick = () => cmd('pause');
$('#btStop').onclick = () => cmd('stop');
const tpE = $('#tpEstop');
tpE.onclick = () => cmd('emergencia', { ativo: !E.emergenciaPendant });
const tpF = $('#tpFreedrive');
// Freedrive: no robô real segura-se o botão com uma mão e move-se o braço com a outra.
// Com um mouse só, o botão é liga/desliga (ou segure a tecla F enquanto arrasta o braço na vista 3D).
async function freedrive(ligar) {
  const r = await cmd('freedrive', { ativo: ligar });
  if (ligar && r && r.aceito === false) aviso('Freedrive', 'O Freedrive só funciona com o robô em Normal (LIGAR e INICIAR, freios liberados) e sem programa em execução.');
}
const alternarFreedrive = () => freedrive(!(E && E.freedriveAtivo));
tpF.onclick = alternarFreedrive;
const digitando = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
window.addEventListener('keydown', (ev) => { if ((ev.key === 'f' || ev.key === 'F') && !ev.repeat && !digitando() && E && !E.freedriveAtivo) freedrive(true); });
window.addEventListener('keyup', (ev) => { if ((ev.key === 'f' || ev.key === 'F') && !digitando() && E && E.freedriveAtivo) freedrive(false); });
function aviso(t, m) { abrirModal(t, m, [h('button', { class: 'b prim', onclick: fecharModal }, 'OK')], 'aviso'); }

function textoInit() {
  if (!E) return ['Desconectado', ''];
  if (E.emergenciaPendant || E.emergenciaSistema) return ['Parada de emergência', 'verm'];
  if (E.modoSeg === 3) return ['Parada protetiva', 'amarelo pisca'];
  if (E.modoSeg === 5) return ['Parada de salvaguarda', 'amarelo pisca'];
  if (E.modoRobo === 3) return ['Desligado', ''];
  if (E.modoRobo === 2 || E.modoRobo === 4) return ['Ligando', 'amarelo pisca'];
  if (E.modoRobo === 5) return ['Inativo', 'amarelo'];
  if (E.modoRobo === 6) return ['Liberando freios', 'amarelo pisca'];
  if (E.modoSeg === 4) return ['Recuperação', 'amarelo'];
  if (E.modoSeg === 2) return ['Reduzido', 'verde'];
  return ['Normal', 'verde'];
}
function atualizarRodape() {
  const [t, c] = textoInit();
  const b = $('#btInit'); b.className = 'init ' + c; $('#txtInit').textContent = t;
  if (document.activeElement !== slVel) slVel.value = Math.round(E.slider * 100);
  const efetiva = E.slider * E.escalaSeg;
  $('#txtVel').textContent = Math.round(efetiva * 100) + '%';
  $('.slider').classList.toggle('reduzido', E.escalaSeg < 0.98 || E.modoSeg === 2);
  $('#chkReal').checked = !E.modoSimulacao;
  const st = E.programa.estado;
  $('#btPlay').classList.toggle('ativo', st === 'executando');
  $('#btStep').classList.toggle('ativo', st === 'pausado');
  tpE.classList.toggle('pressionado', E.emergenciaPendant);
  tpF.classList.toggle('ativo', E.freedriveAtivo);
  const txtF = E.freedriveAtivo ? '✋ Freedrive LIGADO — arraste o braço na vista 3D (clique para desligar)' : '✋ Freedrive';
  if (tpF.textContent !== txtF) tpF.textContent = txtF;
  const bo = $('#btOperacional'); bo.querySelector('span').textContent = E.operacional === 'manual' ? 'Manual' : 'Automático';
  const ir = $('#btRemoto'); ir.querySelector('span').textContent = E.remoto ? 'Remoto' : 'Local'; ir.classList.toggle('remoto', E.remoto);
  const ico = ir.querySelector('.ic'); const nome = E.remoto ? 'ic-remoto' : 'ic-local';
  if (!ico.classList.contains(nome)) { ico.className = 'ic ' + nome; ico.innerHTML = ''; icones(ir); }
  const ico2 = bo.querySelector('.ic'); const n2 = E.operacional === 'manual' ? 'ic-manual' : 'ic-auto';
  if (!ico2.classList.contains(n2)) { ico2.className = 'ic ' + n2; ico2.innerHTML = ''; icones(bo); }
  $('#chkEstopExt').checked = E.emergenciaSistema; $('#chkSalva').checked = E.salvaguarda; $('#chkReduz').checked = E.entradaReduzido;
  if (E.celula) {
    $('#chkSensores').checked = E.celula.sensoresConectados; $('#chkAlim').checked = E.celula.alimentacaoAuto;
    const sl = $('#selLigacao'); if (document.activeElement !== sl) sl.value = E.celula.ligacao || 'robo';
    $('#lblSensores').style.display = E.celula.ligacao === 'clp' ? 'none' : '';
    $('#notaLigacao').style.display = E.celula.ligacao === 'clp' ? '' : 'none';
    // [HUB] a nota mostra o endereço real do Modbus da célula (no HUB com a rede virtual: IP próprio na porta 502)
    const nl = $('#notaLigacao'), cc = COM && COM.celula;
    if (cc && nl.firstChild && nl.firstChild.nodeType === 3) nl.firstChild.textContent = `O CLP fala com dois equipamentos: o robô (Modbus TCP ou EtherNet/IP) e a célula (Modbus TCP, ${cc.host && cc.host !== '0.0.0.0' ? cc.host + ':' + cc.porta : 'porta ' + cc.porta}). `;
  }
}

// ---------------------------------------------------------------- HUD 3D
$('#chkEstopExt').onchange = e => cmd('emergenciaExterna', { ativo: e.target.checked });
$('#chkSalva').onchange = e => cmd('salvaguarda', { ativo: e.target.checked });
$('#chkReduz').onchange = e => cmd('reduzido', { ativo: e.target.checked });
$('#btColisao').onclick = () => cmd('colisao');
$('#chkSensores').onchange = e => cmd('celulaSensores', { v: e.target.checked });
$('#chkAlim').onchange = e => cmd('celulaAlimentacao', { v: e.target.checked });
$('#selLigacao').onchange = async e => { const r = await cmd('celulaLigacao', { v: e.target.value }); if (r && !r.ok) aviso('Ligação da célula', r.erro); };
$('#btCelulaReset').onclick = () => cmd('celulaReiniciar');
// ---- ocultar o painel da vista 3D (botão ou tecla H) e recolher cada caixa pelo título ----
const lembrar = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
function painelVisivel(v) {
  $('#hud3d').style.display = v ? '' : 'none';
  $('#btHud').textContent = v ? '✕ Ocultar painel' : '☰ Painel';
  $('#btHud').classList.toggle('fechado', !v);
  lembrar('ur5e.painel', v ? '1' : '0');
  if (typeof atualizarExibir === 'function' && document.getElementById('btExibir')) setTimeout(atualizarExibir, 0);
}
$('#btHud').onclick = () => painelVisivel($('#hud3d').style.display === 'none');
window.addEventListener('keydown', (ev) => { if ((ev.key === 'h' || ev.key === 'H') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) $('#btHud').click(); });
// Rótulos da vista 3D (nomes dos pontos e dos equipamentos): botão sempre visível + tecla R.
// Usa as mesmas caixas do painel Célula, então a escolha fica lembrada.
function rotulosVisiveis() { return $('#chkRefs').checked || $('#chkRotulos').checked; }
function atualizarBtRotulos() {
  const v = rotulosVisiveis();
  $('#btRotulos').textContent = v ? '🏷 Ocultar rótulos' : '🏷 Mostrar rótulos';
  $('#btRotulos').classList.toggle('fechado', !v);
}
$('#btRotulos').onclick = () => {
  const v = !rotulosVisiveis();
  for (const id of ['#chkRefs', '#chkRotulos']) { const el = $(id); if (el.checked !== v) { el.checked = v; el.dispatchEvent(new Event('change')); } }
  atualizarBtRotulos();
};
$('#chkRefs').addEventListener('change', atualizarBtRotulos); $('#chkRotulos').addEventListener('change', atualizarBtRotulos);
setTimeout(atualizarBtRotulos, 0); setTimeout(atualizarBtRotulos, 1500);
window.addEventListener('keydown', (ev) => { if ((ev.key === 'r' || ev.key === 'R') && !ev.ctrlKey && !ev.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) $('#btRotulos').click(); });
$$('#hud3d .hudCx').forEach((cx, i) => {
  const t = cx.querySelector('b'); t.title = 'Clique para recolher / expandir';
  if (lembrar('ur5e.cx' + i) === '1') cx.classList.add('fechada');
  t.addEventListener('click', () => { cx.classList.toggle('fechada'); lembrar('ur5e.cx' + i, cx.classList.contains('fechada') ? '1' : '0'); });
});
painelVisivel(lembrar('ur5e.painel') !== '0');
// ---- O que aparece na vista 3D: toda janela e botão por cima da cena pode ser ocultado e reexibido ----
// Botão 👁 Exibir (sempre visível) abre a lista; cada caixa do painel e a legenda do TCP têm um × próprio; tecla O oculta/mostra tudo.
const ocultos3d = new Set((lembrar('ur5e.ocultos') || '').split(',').filter(Boolean));
const ITENS_3D = [{ g: 'Botões do alto' },
  { id: 'btVR', nome: 'Realidade virtual', el: '#btVR' },
  { id: 'btEspelho', nome: 'Ver o que o óculos vê', el: '#btEspelho', obs: 'aparece só com um óculos ligado' },
  { id: 'btRotulos', nome: 'Rótulos', el: '#btRotulos' },
  { id: 'btHud', nome: 'Painel', el: '#btHud' },
  { g: 'Painel lateral' }, { id: 'painel', nome: 'Painel lateral inteiro', tipo: 'painel' }];
$$('#hud3d .hudCx').forEach((cx, i) => ITENS_3D.push({ id: 'cx' + i, nome: cx.querySelector('b').firstChild.textContent.trim(), el: cx, sub: true }));
ITENS_3D.push({ g: 'Na cena' },
  { id: 'leg', nome: 'Coordenadas do TCP (canto de baixo)', el: '#leg3d' },
  { id: 'esp', nome: 'Faixa do espelho do óculos', el: '#espBarra', obs: 'aparece só no espelho' },
  { id: 'refs', nome: 'Rótulos dos pontos (Casa, Sobre_Morsa…)', tipo: 'chk', chk: '#chkRefs' },
  { id: 'rot', nome: 'Nomes dos equipamentos', tipo: 'chk', chk: '#chkRotulos' });
const elDe = (it) => (typeof it.el === 'string' ? $(it.el) : it.el);
function visivel3d(it) {
  if (it.tipo === 'painel') return $('#hud3d').style.display !== 'none';
  if (it.tipo === 'chk') return $(it.chk).checked;
  return !ocultos3d.has(it.id);
}
function definir3d(it, v) {
  if (it.tipo === 'painel') painelVisivel(v);
  else if (it.tipo === 'chk') { const c = $(it.chk); if (c.checked !== v) { c.checked = v; c.dispatchEvent(new Event('change')); } }
  else { if (v) ocultos3d.delete(it.id); else ocultos3d.add(it.id); const e = elDe(it); if (e) e.classList.toggle('usu-oculto', !v); lembrar('ur5e.ocultos', [...ocultos3d].join(',')); }
  atualizarExibir();
}
function atualizarExibir() {
  const algum = ITENS_3D.some(it => it.id && !visivel3d(it));
  $('#btExibir').classList.toggle('algoOculto', algum);
  $('#btExibir').title = (algum ? 'Há itens ocultos. ' : '') + 'Escolher o que aparece por cima da vista 3D (tecla O oculta/mostra tudo)';
  if (!$('#menuExibir').hidden) desenharExibir();
}
function desenharExibir() {
  const L = $('#mxLista'); L.innerHTML = '';
  for (const it of ITENS_3D) {
    if (it.g) { L.append(h('div', { class: 'mxGrupo' }, it.g)); continue; }
    const painelFechado = it.sub && $('#hud3d').style.display === 'none';
    const c = h('input', { type: 'checkbox' }); c.checked = visivel3d(it);
    c.onchange = () => definir3d(it, c.checked);
    const lab = h('label', { class: (it.sub ? 'sub ' : '') + (painelFechado ? 'desab' : ''), title: painelFechado ? 'O painel lateral inteiro está oculto' : (it.obs || '') }, c, ' ' + it.nome + (it.obs ? ` (${it.obs})` : ''));
    L.append(lab);
  }
}
function tudo3d(v) { for (const it of ITENS_3D) if (it.id) definir3d(it, v); }
for (const it of ITENS_3D) if (it.el && ocultos3d.has(it.id)) { const e = elDe(it); if (e) e.classList.add('usu-oculto'); }
// × em cada caixa do painel e na legenda do TCP
ITENS_3D.filter(it => it.sub).forEach(it => {
  const x = h('button', { class: 'xFecha', title: 'Ocultar esta caixa (reexibir pelo botão 👁 Exibir)' }, '×');
  x.addEventListener('click', (ev) => { ev.stopPropagation(); definir3d(it, false); });
  it.el.querySelector('b').append(x);
});
$('#legX').onclick = () => definir3d(ITENS_3D.find(it => it.id === 'leg'), false);
$('#btExibir').onclick = (ev) => { ev.stopPropagation(); const m = $('#menuExibir'); m.hidden = !m.hidden; $('#btExibir').classList.toggle('aberto', !m.hidden); if (!m.hidden) desenharExibir(); };
$('#mxFechar').onclick = () => { $('#menuExibir').hidden = true; $('#btExibir').classList.remove('aberto'); };
$('#mxMostrarTudo').onclick = () => tudo3d(true);
$('#mxOcultarTudo').onclick = () => tudo3d(false);
document.addEventListener('click', (ev) => { const m = $('#menuExibir'); if (!m.hidden && !m.contains(ev.target) && ev.target !== $('#btExibir')) $('#mxFechar').click(); });
window.addEventListener('keydown', (ev) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'o' || ev.key === 'O') tudo3d(!ITENS_3D.some(it => it.id && visivel3d(it)) ? true : false);
  if (ev.key === 'Escape' && !$('#menuExibir').hidden) $('#mxFechar').click();
});
$('#chkRefs').addEventListener('change', atualizarExibir); $('#chkRotulos').addEventListener('change', atualizarExibir);
setTimeout(atualizarExibir, 0); setTimeout(atualizarExibir, 1500);
// ---- processo industrial ----
const selProc = $('#selProcesso');
function atualizarProcessos() {
  if (!CFG || !CFG.processos) return;
  if (selProc.options.length !== CFG.processos.length) { selProc.innerHTML = ''; for (const p of CFG.processos) selProc.append(h('option', { value: p.id }, p.nome)); }
  if (document.activeElement !== selProc && !modalAtual) selProc.value = CFG.processo;
  const at = CFG.processos.find(p => p.id === CFG.processo);
  $('#procResumo').textContent = at ? at.resumo : '';
}
selProc.onchange = () => {
  const id = selProc.value, p = CFG.processos.find(x => x.id === id);
  const trocar = async (modo) => { fecharModal(); selId = null; aba = 'programa'; await cmd('processo', { id, modo }); render(); };
  abrirModal('Trocar o processo industrial', h('div', null,
    h('b', null, p.nome), h('br'), p.resumo, h('br'), h('br'),
    'A célula 3D, os nomes dos sinais e a ferramenta do robô mudam para este processo. O programa atual é salvo antes da troca.', h('br'), h('br'),
    h('div', { class: 'nota' }, 'Treinamento: você programa do zero seguindo o roteiro (o seu programa "meu_' + id + '" é reaberto se já existir).'),
    h('div', { class: 'nota aviso' }, 'Demonstração: carrega a solução pronta. Use o ⚡ Ajuste rápido para rodar com o CLP virtual.')), [
    h('button', { class: 'b', onclick: () => { fecharModal(); selProc.value = CFG.processo; } }, 'Cancelar'),
    h('button', { class: 'b', onclick: () => trocar('solucao') }, 'Carregar a solução (demo)'),
    h('button', { class: 'b prim', onclick: () => trocar('meu') }, 'Programar eu mesmo (treinamento)')], 'info');
};
$('#btRoteiro').onclick = () => window.open('roteiro.html?p=' + CFG.processo, '_blank');
$('#btSolucao').onclick = () => abrirModal('Carregar a solução de exemplo', 'O programa atual será substituído pela solução pronta deste processo (salve o seu antes, se quiser guardá-lo).', [
  h('button', { class: 'b', onclick: fecharModal }, 'Cancelar'),
  h('button', { class: 'b prim', onclick: () => { fecharModal(); selId = null; aba = 'programa'; cmd('solucao'); } }, 'Carregar solução')], 'aviso');
let chaveMissao = '';
function atualizarMissao() {
  const m = E && E.celula && E.celula.missao; if (!m) return;
  const chave = JSON.stringify(m); if (chave === chaveMissao) return; chaveMissao = chave;
  const el = $('#missao'); el.innerHTML = '';
  el.append(h('div', { class: 'tit' }, 'Missão'));
  for (const x of m) el.append(h('div', { class: 'm' + (x.ruim ? ' ruim' : x.ok ? ' ok' : '') }, h('span', null, x.t + (x.meta ? ` (meta: ${x.meta})` : '')), h('b', null, (x.ok && x.meta ? '✔ ' : '') + x.v)));
}
$('#btAjusteRapido').onclick = async () => {
  abrirModal('Ajuste rápido (demonstração)', h('div', null,
    'Isto vai:', h('br'),
    '• carregar a solução de exemplo do processo selecionado;', h('br'),
    '• habilitar o adapter EtherNet/IP e o Controle Remoto;', h('br'),
    '• configurar o registrador booleano de entrada 0 como ação "Iniciar";', h('br'),
    '• ligar o robô, liberar os freios e conectar o CLP VIRTUAL (scanner EtherNet/IP interno) em modo automático.', h('br'), h('br'),
    h('div', { class: 'nota aviso' }, 'É só para demonstração. No treinamento real o aluno programa o CLP (CODESYS, Studio 5000...) e configura a comunicação.')), [
    h('button', { class: 'b', onclick: fecharModal }, 'Cancelar'),
    h('button', { class: 'b prim', onclick: async () => { fecharModal(); const r = await cmd('ajusteRapido'); if (!r.ok) aviso('Ajuste rápido', r.erro); } }, 'Executar ajuste rápido')], 'info');
};

// ---------------------------------------------------------------- tela Inicializar
function telaInicializar() {
  const corpo = h('div', { style: { minWidth: '640px' } });
  const atualizar = () => {
    if (!E) return;
    corpo.innerHTML = '';
    const [t, c] = textoInit();
    const ligado = E.modoRobo >= 4;
    corpo.append(
      h('div', { class: 'grid2' },
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Robô'),
          h('div', { class: 'lin' }, h('span', { class: 'dot ' + (c.includes('verde') ? 'on' : c.includes('amarelo') ? 'am' : 'verm') }), h('b', null, t)),
          h('div', { class: 'lin', style: { fontSize: '13px', color: '#59626a' } }, `Modo do robô: ${TXT_MODO[E.modoRobo]} (${E.modoRobo}) · Segurança: ${TXT_SEG[E.modoSeg]} (${E.modoSeg})`),
          h('div', { class: 'lin' },
            h('button', { class: 'b verde', style: { width: '120px', height: '54px', fontSize: '17px' }, disabled: E.modoRobo !== 3 || E.emergenciaPendant || E.emergenciaSistema, onclick: () => cmd('ligar') }, 'LIGAR'),
            h('button', { class: 'b prim', style: { width: '120px', height: '54px', fontSize: '17px' }, disabled: E.modoRobo !== 5 || E.modoSeg === 3, onclick: () => cmd('liberarFreios') }, 'INICIAR'),
            h('button', { class: 'b verm', style: { width: '120px', height: '54px', fontSize: '17px' }, disabled: !ligado && E.modoRobo !== 2, onclick: () => cmd('desligar') }, 'DESLIGAR')),
          (E.emergenciaPendant || E.emergenciaSistema) ? h('div', { class: 'nota aviso' }, 'Parada de emergência ativa: libere o botão de emergência e depois toque em Redefinir.') : null,
          (!E.emergenciaPendant && !E.emergenciaSistema && (E.modoSeg === 6 || E.modoSeg === 7)) ? h('button', { class: 'b prim', onclick: () => cmd('resetEmergencia') }, 'Redefinir') : null,
          E.modoSeg === 3 ? h('button', { class: 'b prim', onclick: () => cmd('liberarProtetiva') }, 'Habilitar robô (liberar parada protetiva)') : null),
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Carga útil ativa'),
          h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Massa'), h('b', null, fx(E.payload.massa, 2) + ' kg')),
          h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Centro de gravidade'), h('span', { class: 'mono' }, E.payload.cog.map(v => fx(v * 1000, 0)).join(' / ') + ' mm')),
          h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'TCP ativo'), h('span', { class: 'mono' }, E.tcpOffset.slice(0, 3).map(v => fx(v * 1000, 1)).join(' / ') + ' mm')),
          h('div', { class: 'nota' }, 'Confira a carga útil antes de liberar os freios (manual, seção 10.1).'))),
      h('table', { class: 't' }, h('tr', null, h('th', null, 'Junta'), h('th', null, 'Modo'), h('th', null, 'Posição'), h('th', null, 'Temperatura'), h('th', null, 'Corrente')),
        ...E.q.map((q, i) => h('tr', null, h('td', null, ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'][i]), h('td', null, TXT_JUNTA[E.modosJunta[i]] || E.modosJunta[i]), h('td', { class: 'n' }, fx(q / DEG, 2) + '°'), h('td', { class: 'n' }, fx(E.temperaturas[i], 1) + ' °C'), h('td', { class: 'n' }, fx(E.correntes[i], 2) + ' A')))));
  };
  atualizar();
  const iv = setInterval(() => { if (!modal.contains(corpo)) return clearInterval(iv); atualizar(); }, 300);
  abrirModal('Inicializar', corpo, [h('button', { class: 'b prim', onclick: fecharModal }, 'Sair')]);
}

// ---------------------------------------------------------------- Configurações (≡)
function telaConfiguracoes() {
  const ck = (lbl, val, fn) => h('label', { class: 'lin', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: val, onchange: (e) => fn(e.target.checked) }), lbl);
  abrirModal('Configurações', h('div', { style: { minWidth: '620px' } },
    h('h3', null, 'Sistema > Controle remoto'),
    ck('Habilitar controle remoto (permite iniciar programas por E/S / fieldbus)', CFG.controleRemotoHabilitado, v => cmd('controleRemoto', { v })),
    h('h3', null, 'Segurança > Serviços'),
    ck('Servidor MODBUS (porta ' + CFG.portaModbus + ')', CFG.modbusServidor.habilitado, v => cmd('modbusServidor', { v })),
    ck('EtherNet/IP Adapter', CFG.eip.habilitado, v => cmd('eip', { cfg: { habilitado: v } })),
    h('h3', null, 'Sobre'),
    h('div', { class: 'mono' }, `UR5e · ${CFG.versao} · nº de série ${CFG.serial}`), h('br'),
    h('div', { class: 'mono' }, `Interface web: porta ${CFG.portaHttp} · Modbus TCP: ${CFG.portaModbus} · EtherNet/IP: TCP/UDP 44818, UDP 2222 · IP: ${CFG.ipAdapter}`)),
  [h('button', { class: 'b prim', onclick: fecharModal }, 'Fechar')]);
}

// ================================================================ RENDERIZAÇÃO DAS ABAS
const corpo = $('#psCorpo');
let atualizadores = [];
function render() {
  $$('#abas button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === aba));
  corpo.innerHTML = ''; atualizadores = [];
  if (!CFG) return;
  ({ executar: telaExecutar, programa: telaPrograma, instalacao: telaInstalacao, mover: telaMover, es: telaES, registro: telaRegistro })[aba]();
  icones(corpo);
  if (E) atualizarAba();
}
function atualizarAba() { for (const f of atualizadores) { try { f(); } catch (e) { /* */ } } }
const vivo = (fn) => atualizadores.push(fn);

// ---------------------------------------------------------------- EXECUTAR
function telaExecutar() {
  const t = h('div', { class: 'conteudo' });
  const st = h('b'), tempo = h('span', { class: 'mono' }), ciclos = h('span', { class: 'mono' }), no = h('span'), modo = h('span'), vars = h('tbody');
  t.append(h('h2', null, 'Executar'),
    h('div', { class: 'grid2' },
      h('div', { class: 'cx' },
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Programa'), h('b', null, PROG ? PROG.nome : '—')),
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Estado'), st),
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Tempo de execução'), tempo),
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Ciclos completos'), ciclos),
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Nó atual'), no),
        h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Robô'), modo),
        h('div', { class: 'lin', style: { marginTop: '14px' } },
          h('button', { class: 'b prim', style: { width: '120px', height: '56px' }, onclick: () => cmd('play') }, h('i', { class: 'ic ic-play' }), ' Executar'),
          h('button', { class: 'b', style: { width: '110px', height: '56px' }, onclick: () => cmd('pause') }, h('i', { class: 'ic ic-pause' }), ' Pausar'),
          h('button', { class: 'b', style: { width: '110px', height: '56px' }, onclick: () => cmd('stop') }, h('i', { class: 'ic ic-stop' }), ' Parar'))),
      h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Variáveis'), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Nome'), h('th', null, 'Valor'))), vars))),
    h('div', { class: 'nota' }, 'Em Controle REMOTO o programa só pode ser iniciado por uma entrada com a ação "Iniciar" (física ou registrador de fieldbus), conforme o manual do UR5e.'));
  corpo.append(h('div', { class: 'tela' }, t));
  vivo(() => {
    const p = E.programa;
    st.textContent = { executando: 'Executando', pausado: 'Pausado', parado: 'Parado' }[p.estado] + (p.terminouNaoProgramado ? ' (parada não programada)' : '');
    st.style.color = p.estado === 'executando' ? '#1b7a32' : p.estado === 'pausado' ? '#a77d00' : '';
    const s = Math.floor(p.tempoExec); tempo.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    ciclos.textContent = p.ciclos;
    const n = p.noAtual && PROG ? acharNo(p.noAtual) : null; no.textContent = n ? rotuloNo(n.no) : '—';
    modo.textContent = `${TXT_MODO[E.modoRobo]} · ${TXT_SEG[E.modoSeg]}${E.remoto ? ' · REMOTO' : ''}`;
    vars.innerHTML = '';
    for (const [k, v] of Object.entries(p.variaveis || {})) vars.append(h('tr', null, h('td', null, k), h('td', { class: 'n' }, Array.isArray(v) ? '[' + v.map(x => fx(x, 4)).join(', ') + ']' : String(v))));
  });
}

// ---------------------------------------------------------------- PROGRAMA
function nomeSinal(id) {
  if (!id) return '?';
  if (id.startsWith('mb:')) return id.slice(3);
  const n = CFG.nomes[id];
  const m = /^([a-z]+)(\d+)$/.exec(id); if (!m) return id;
  const base = { di: 'digital_in', do: 'digital_out', ci: 'configurable_in', co: 'configurable_out', tdi: 'tool_in', tdo: 'tool_out', ai: 'analog_in', ao: 'analog_out', bin: 'input_bit_reg', bout: 'output_bit_reg', iin: 'input_int_reg', iout: 'output_int_reg', fin: 'input_float_reg', fout: 'output_float_reg', porta: 'port_reg' }[m[1]];
  const padrao = `${base}[${m[2]}]`;
  return n || padrao;
}
function rotuloNo(n) {
  switch (n.tipo) {
    case 'mover': return 'Mover' + n.modo;
    case 'ponto': return (n.nome || 'Ponto') + (n.variavel ? `  ⟵ ${n.expr || '?'}` : '');
    case 'espera': return n.modo === 'tempo' ? `Esperar ${n.tempo} s` : `Esperar ${n.expr || '...'}`;
    case 'definir': return `Definir ${nomeSinal(n.saida)}=${n.valor}${n.pulso ? ` (pulso ${n.pulso} s)` : ''}`;
    case 'atribuicao': return `${n.var} ≔ ${n.expr}`;
    case 'laco': return n.modo === 'sempre' ? 'Repetir sempre' : n.modo === 'vezes' ? `Repetir ${n.n} vezes` : `Repetir enquanto ${n.expr}`;
    case 'se': return `Se ${n.expr}`;
    case 'popup': return `Pop-up: ${n.msg}`;
    case 'parar': return 'Parar';
    case 'comentario': return '# ' + (n.texto || '');
    case 'pasta': return n.nome || 'Pasta';
    case 'script': return 'Script: ' + String(n.codigo || '').split('\n')[0];
    case 'carga': return `Definir carga ${n.massa} kg`;
  }
  return n.tipo;
}
const ICO_NO = { mover: '⤳', ponto: '◉', espera: '⏱', definir: '⇥', atribuicao: '≔', laco: '↻', se: '⑂', popup: '💬', parar: '⏹', comentario: '#', pasta: '📁', script: '{ }', carga: '⚖' };
const CONTEINER = ['mover', 'laco', 'se', 'pasta'];
function acharNo(id, nos = PROG.filhos, pai = null) {
  for (let i = 0; i < nos.length; i++) {
    const n = nos[i];
    if (n.id === id) return { no: n, arr: nos, idx: i, pai };
    for (const k of ['filhos', 'senao']) if (n[k]) { const r = acharNo(id, n[k], n); if (r) return r; }
  }
  return null;
}
let tSalvar = null;
function salvarArvore() { clearTimeout(tSalvar); tSalvar = setTimeout(() => cmd('editarArvore', { arvore: PROG }).then(r => { if (!r.ok) aviso('Programa', r.erro); }), 250); }
let _novoId = 1;
const nid = () => 'c' + Date.now().toString(36) + (_novoId++);

function novoNo(tipo) {
  const q = E ? E.q.slice() : [0, -1.57, 1.57, -1.57, -1.57, 0], pose = E ? E.pose.slice() : null;
  switch (tipo) {
    case 'moverJ': return { id: nid(), tipo: 'mover', modo: 'J', vel: 60, acel: 80, filhos: [{ id: nid(), tipo: 'ponto', nome: 'Ponto_' + (_novoId++), q, pose }] };
    case 'moverL': return { id: nid(), tipo: 'mover', modo: 'L', vel: 250, acel: 1200, filhos: [{ id: nid(), tipo: 'ponto', nome: 'Ponto_' + (_novoId++), q, pose }] };
    case 'ponto': return { id: nid(), tipo: 'ponto', nome: 'Ponto_' + (_novoId++), q, pose };
    case 'espera': return { id: nid(), tipo: 'espera', modo: 'tempo', tempo: 1 };
    case 'definir': return { id: nid(), tipo: 'definir', saida: 'do0', valor: 'True' };
    case 'atribuicao': return { id: nid(), tipo: 'atribuicao', var: 'var_1', expr: '0' };
    case 'laco': return { id: nid(), tipo: 'laco', modo: 'vezes', n: 3, filhos: [] };
    case 'se': return { id: nid(), tipo: 'se', expr: 'digital_in[0]', filhos: [], senao: [] };
    case 'popup': return { id: nid(), tipo: 'popup', nivel: 'info', msg: 'Mensagem', parar: false };
    case 'parar': return { id: nid(), tipo: 'parar' };
    case 'comentario': return { id: nid(), tipo: 'comentario', texto: 'comentário' };
    case 'pasta': return { id: nid(), tipo: 'pasta', nome: 'Pasta', filhos: [] };
    case 'script': return { id: nid(), tipo: 'script', codigo: 'textmsg("ola")' };
    case 'carga': return { id: nid(), tipo: 'carga', massa: 1.2, cog: [0, 0, 0.06] };
  }
}
function inserir(tipo) {
  if (!PROG) return;
  if (E && E.programa.estado !== 'parado') return aviso('Programa', 'Pare o programa para editar.');
  const n = novoNo(tipo);
  let destino = PROG.filhos, pos = destino.length;
  if (selId) {
    if (selId.endsWith(':senao')) { const r = acharNo(selId.split(':')[0]); destino = r.no.senao; pos = destino.length; }
    else {
      const r = acharNo(selId);
      if (r) {
        if (tipo === 'ponto' && r.no.tipo === 'mover') { destino = r.no.filhos; pos = destino.length; }
        else if (CONTEINER.includes(r.no.tipo) && r.no.tipo !== 'mover' && !(r.no.filhos || []).length) { destino = r.no.filhos; pos = 0; }
        else if (n.tipo === 'mover' && r.pai && r.pai.tipo === 'mover') { const rp = acharNo(r.pai.id); destino = rp.arr; pos = rp.idx + 1; }
        else if (n.tipo === 'mover' && r.no.tipo === 'mover') { destino = r.arr; pos = r.idx + 1; }
        else { destino = r.arr; pos = r.idx + 1; }
      }
    }
  }
  if (tipo === 'ponto' && !(selId && (acharNo(selId)?.no.tipo === 'mover' || acharNo(selId)?.no.tipo === 'ponto'))) return aviso('Programa', 'Selecione um nó Mover (ou um Ponto) para adicionar um ponto de passagem.');
  destino.splice(pos, 0, n);
  selId = n.tipo === 'mover' ? n.filhos[0].id : n.id;
  salvarArvore(); render();
}

function telaPrograma() {
  if (!PROG) return;
  const cmds = h('div', { class: 'cmdCol' },
    h('div', { class: 'tit' }, 'Básico'),
    ...[['moverJ', 'MoverJ'], ['moverL', 'MoverL'], ['ponto', 'Ponto'], ['espera', 'Esperar'], ['definir', 'Definir'], ['popup', 'Pop-up'], ['parar', 'Parar'], ['comentario', 'Comentário'], ['pasta', 'Pasta'], ['carga', 'Definir carga']].map(([t, l]) => h('button', { class: 'b', onclick: () => inserir(t) }, l)),
    h('div', { class: 'tit' }, 'Avançado'),
    ...[['laco', 'Laço'], ['se', 'Se ... Senão'], ['atribuicao', 'Atribuição'], ['script', 'Script']].map(([t, l]) => h('button', { class: 'b', onclick: () => inserir(t) }, l)));
  const lista = h('div', { class: 'lista' });
  const linhas = [];
  const raiz = h('div', { class: 'no' + (selId === null ? ' sel' : ''), onclick: () => { selId = null; render(); } }, h('span', { class: 'ico' }, '▤'), h('b', null, 'Programa do robô'));
  lista.append(raiz);
  const desenhar = (nos, nivel) => {
    for (const n of nos) {
      const el = h('div', { class: 'no' + (n.id === selId ? ' sel' : '') + (n.desabilitado ? ' desab' : ''), style: { paddingLeft: (8 + nivel * 20) + 'px' }, onclick: () => { selId = n.id; render(); } },
        h('span', { class: 'ico' }, ICO_NO[n.tipo] || '•'), h('span', { class: 'txt' }, rotuloNo(n)));
      el.dataset.id = n.id; lista.append(el); linhas.push(el);
      if (n.filhos) desenhar(n.filhos, nivel + 1);
      if (n.tipo === 'se') {
        const s = h('div', { class: 'no' + (selId === n.id + ':senao' ? ' sel' : ''), style: { paddingLeft: (8 + nivel * 20) + 'px' }, onclick: () => { selId = n.id + ':senao'; render(); } }, h('span', { class: 'ico' }, '⑂'), h('span', { class: 'txt' }, 'Senão'));
        lista.append(s); desenhar(n.senao || [], nivel + 1);
      }
    }
  };
  desenhar(PROG.filhos, 1);
  const op = (rot, fn) => h('button', { class: 'b peq', onclick: () => { if (E && E.programa.estado !== 'parado') return aviso('Programa', 'Pare o programa para editar.'); fn(); salvarArvore(); render(); } }, rot);
  const ferr = h('div', { class: 'ferr' },
    op('▲', () => { const r = selId && acharNo(selId); if (r && r.idx > 0) { r.arr.splice(r.idx, 1); r.arr.splice(r.idx - 1, 0, r.no); } }),
    op('▼', () => { const r = selId && acharNo(selId); if (r && r.idx < r.arr.length - 1) { r.arr.splice(r.idx, 1); r.arr.splice(r.idx + 1, 0, r.no); } }),
    op('Duplicar', () => { const r = selId && acharNo(selId); if (r) { const c = JSON.parse(JSON.stringify(r.no)); const re = (x) => { x.id = nid(); (x.filhos || []).forEach(re); (x.senao || []).forEach(re); }; re(c); r.arr.splice(r.idx + 1, 0, c); selId = c.id; } }),
    op('Suprimir', () => { const r = selId && acharNo(selId); if (r) r.no.desabilitado = !r.no.desabilitado; }),
    op('🗑 Apagar', () => { const r = selId && acharNo(selId); if (r) { r.arr.splice(r.idx, 1); selId = null; } }));
  const arv = h('div', { class: 'arvore' }, lista, ferr);
  const ed = h('div', { class: 'conteudo' });
  editorNo(ed);
  corpo.append(h('div', { class: 'tela' }, cmds, arv, ed));
  vivo(() => {
    const at = E.programa.noAtual;
    for (const l of linhas) l.classList.toggle('exec', l.dataset.id === at && E.programa.estado !== 'parado');
  });
}

function campo(rot, el, sufixo) { return h('div', { class: 'lin' }, h('span', { class: 'rot' }, rot), el, sufixo ? h('span', { class: 'rot', style: { minWidth: 0 } }, sufixo) : null); }
function inp(no, chave, opts = {}) {
  const el = h('input', { class: 'c' + (opts.num ? ' num' : ''), value: no[chave] ?? '', style: opts.largura ? { width: opts.largura } : null });
  el.onchange = () => { no[chave] = opts.num ? Number(el.value) : el.value; salvarArvore(); render(); };
  return el;
}
function sel(no, chave, opcoes, aoMudar) {
  const el = h('select', { class: 'c' }, ...opcoes.map(([v, l]) => h('option', { value: v, selected: String(no[chave]) === String(v) }, l)));
  el.onchange = () => { no[chave] = el.value; if (aoMudar) aoMudar(el.value); salvarArvore(); render(); };
  return el;
}
function listaSinais(saida) {
  const L = [];
  const pre = saida ? [['do', 8], ['co', 8], ['tdo', 2], ['ao', 2], ['bout', 64], ['iout', 24], ['fout', 24]] : [['di', 8], ['ci', 8], ['tdi', 2], ['bin', 64], ['iin', 24], ['fin', 24]];
  for (const [p, n] of pre) for (let i = 0; i < n; i++) { const id = p + i; const nm = CFG.nomes[id]; L.push([id, nm ? `${nm}  (${nomeSinal(id).replace(nm, '') || id})` : nomeSinal(id)]); }
  if (saida) for (let a = 128; a < 136; a++) L.push(['porta' + a, `port_reg[${a}] (Modbus servidor)`]);
  for (const u of (COM ? COM.cliente : [])) for (const s of u.sinais) if (!saida || s.tipo === 'do' || s.tipo === 'ro') L.push(['mb:' + s.nome, `${s.nome} (MODBUS ${u.ip})`]);
  return L.map(([v, l]) => [v, CFG.nomes[v] ? `${CFG.nomes[v]} — ${({ di: 'digital_in', do: 'digital_out', ci: 'configurable_in', co: 'configurable_out', tdi: 'tool_in', tdo: 'tool_out', bin: 'input_bit_reg', bout: 'output_bit_reg', iin: 'input_int_reg', iout: 'output_int_reg' })[v.replace(/\d+$/, '')] || ''}[${v.replace(/^\D+/, '')}]` : l]);
}
function exprEl(no, chave) {
  const el = h('input', { class: 'c', value: no[chave] || '', style: { width: '460px', fontFamily: 'Consolas, monospace' } });
  const res = h('span', { class: 'mono', style: { color: '#59626a' } });
  el.onchange = () => { no[chave] = el.value; salvarArvore(); render(); };
  const testar = async () => { const r = await cmd('avaliar', { expr: el.value }); res.textContent = r.ok ? '= ' + JSON.stringify(r.valor) : '⚠ ' + r.erro; res.style.color = r.ok ? '#1b7a32' : '#b3261e'; };
  const insere = (txt) => { el.value = (el.value ? el.value + ' ' : '') + txt; el.dispatchEvent(new Event('change')); };
  const entradas = listaSinais(false).filter(([id]) => CFG.nomes[id] || /^(di|tdi)\d$/.test(id) || id.startsWith('mb:'));
  const selIns = h('select', { class: 'c', onchange: (e) => { if (e.target.value) insere(e.target.value); e.target.value = ''; } }, h('option', { value: '' }, 'Inserir entrada...'),
    ...entradas.map(([id, l]) => h('option', { value: CFG.nomes[id] || (id.startsWith('mb:') ? id.slice(3) : nomeSinal(id)) }, l)));
  const ops = h('span', null, ...['and', 'or', 'not', '==', '!=', 'True', 'False'].map(o => h('button', { class: 'b peq', onclick: () => insere(o) }, o)));
  return h('div', null, h('div', { class: 'lin' }, el, h('button', { class: 'b peq', onclick: testar }, 'Testar'), res), h('div', { class: 'lin' }, selIns, ops));
}

function editorNo(ed) {
  if (selId === null) {
    ed.append(h('h2', null, 'Programa do robô'),
      h('div', { class: 'cx' },
        h('label', { class: 'lin' }, h('input', { type: 'checkbox', checked: PROG.loopSempre, onchange: (e) => { PROG.loopSempre = e.target.checked; salvarArvore(); } }), 'Programa repete para sempre'),
        h('h3', null, 'Variáveis iniciais'),
        ...(PROG.variaveisIniciais || []).map((v, i) => h('div', { class: 'lin' }, inp(v, 'nome', { largura: '140px' }), '≔', inp(v, 'expr', { largura: '200px' }), h('button', { class: 'b peq', onclick: () => { PROG.variaveisIniciais.splice(i, 1); salvarArvore(); render(); } }, '✕'))),
        h('button', { class: 'b peq', onclick: () => { (PROG.variaveisIniciais = PROG.variaveisIniciais || []).push({ nome: 'var_' + ((PROG.variaveisIniciais.length) + 1), expr: '0' }); salvarArvore(); render(); } }, '+ variável')),
      h('div', { class: 'nota' }, 'Selecione um nó na árvore para editá-lo. Use a coluna da esquerda para inserir comandos (abaixo do nó selecionado).'));
    return;
  }
  if (selId.endsWith(':senao')) { ed.append(h('h2', null, 'Senão'), h('div', { class: 'nota' }, 'Insira comandos para executar quando a condição do "Se" for falsa.')); return; }
  const r = acharNo(selId); if (!r) return;
  const n = r.no;
  ed.append(h('h2', null, { mover: 'Mover', ponto: 'Ponto de passagem', espera: 'Esperar', definir: 'Definir', atribuicao: 'Atribuição', laco: 'Laço', se: 'Se', popup: 'Pop-up', parar: 'Parar', comentario: 'Comentário', pasta: 'Pasta', script: 'Script', carga: 'Definir carga útil' }[n.tipo]));
  const cx = h('div', { class: 'cx' }); ed.append(cx);
  switch (n.tipo) {
    case 'mover':
      cx.append(campo('Tipo de movimento', sel(n, 'modo', [['J', 'MoverJ (espaço das juntas)'], ['L', 'MoverL (linear da ferramenta)']], (v) => { n.vel = v === 'J' ? 60 : 250; n.acel = v === 'J' ? 80 : 1200; })),
        campo(n.modo === 'J' ? 'Velocidade da junta' : 'Velocidade da ferramenta', inp(n, 'vel', { num: true }), n.modo === 'J' ? '°/s' : 'mm/s'),
        campo(n.modo === 'J' ? 'Aceleração da junta' : 'Aceleração da ferramenta', inp(n, 'acel', { num: true }), n.modo === 'J' ? '°/s²' : 'mm/s²'),
        h('div', { class: 'nota' }, n.modo === 'J' ? 'MoverJ: todas as juntas chegam juntas (perfil trapezoidal sincronizado). Padrão PolyScope: 60 °/s e 80 °/s².' : 'MoverL: o TCP anda em linha reta (cinemática inversa a cada 2 ms). Padrão PolyScope: 250 mm/s e 1200 mm/s². Perto de singularidade gera parada protetiva.'));
      break;
    case 'ponto': {
      const info = h('div', { class: 'mono', style: { lineHeight: 1.7 } });
      const att = () => { info.innerHTML = n.q ? `Juntas (°): ${n.q.map(v => fx(v / DEG, 2)).join('  ')}<br>Pose (mm, rad): ${n.pose ? n.pose.map((v, i) => i < 3 ? fx(v * 1000, 1) : fx(v, 4)).join('  ') : '—'}` : 'Ponto ainda não definido.'; };
      att();
      const mover = segurar(h('button', { class: 'b prim', style: { height: '48px' } }, 'Mover para cá (segure)'), () => n.q && cmd('moverSegurando', { q: n.q }), 60);
      const tipoSel = h('select', { class: 'c', onchange: (e) => { n.variavel = e.target.value === 'v'; if (n.variavel && !n.expr) n.expr = 'alvo'; salvarArvore(); render(); } }, h('option', { value: 'f', selected: !n.variavel }, 'Posição fixa (ensinada)'), h('option', { value: 'v', selected: !!n.variavel }, 'Posição variável (expressão)'));
      cx.append(campo('Nome', inp(n, 'nome', { largura: '220px' })), campo('Tipo', tipoSel));
      if (n.variavel) {
        cx.append(h('div', { class: 'rot' }, 'Pose de destino (variável ou expressão que resulte em p[x, y, z, rx, ry, rz]):'), exprEl(n, 'expr'),
          h('div', { class: 'nota' }, 'Exemplos: alvo · pose_add(Canto_Pallet_p, p[coluna*0.08, linha*0.07, camada*0.05, 0, 0, 0]) · pose_trans(Base_p, p[0, 0, -0.1, 0, 0, 0]). Unidades: metros e radianos. Todo ponto fixo cria as variáveis <nome>_p (pose) e <nome>_q (juntas).'));
        break;
      }
      cx.append(
        h('div', { class: 'lin' }, h('button', { class: 'b', style: { height: '48px' }, onclick: () => { n.q = E.q.slice(); n.pose = E.pose.slice(); salvarArvore(); att(); } }, 'Definir ponto (posição atual)'), mover),
        info,
        h('h3', null, 'Velocidade própria (opcional)'),
        campo('Velocidade', h('input', { class: 'c num', value: n.vel ?? '', placeholder: 'do Mover', onchange: (e) => { n.vel = e.target.value === '' ? undefined : +e.target.value; salvarArvore(); } })),
        campo('Aceleração', h('input', { class: 'c num', value: n.acel ?? '', placeholder: 'do Mover', onchange: (e) => { n.acel = e.target.value === '' ? undefined : +e.target.value; salvarArvore(); } })),
        h('div', { class: 'nota' }, 'Use a aba Mover (ou o Freedrive) para posicionar o robô e depois "Definir ponto". "Mover para cá" é segurar-para-mover, como o botão Auto da PolyScope.'));
      break;
    }
    case 'espera':
      cx.append(campo('Esperar por', sel(n, 'modo', [['tempo', 'Tempo'], ['expr', 'Expressão / entrada']])));
      if (n.modo === 'tempo') cx.append(campo('Tempo', inp(n, 'tempo', { num: true }), 's'));
      else cx.append(h('div', { class: 'rot' }, 'Esperar até que a expressão seja verdadeira:'), exprEl(n, 'expr'));
      break;
    case 'definir':
      cx.append(campo('Saída / sinal', sel(n, 'saida', listaSinais(true))), h('div', { class: 'rot' }, 'Valor (expressão):'), exprEl(n, 'valor'),
        campo('Pulso (opcional)', h('input', { class: 'c num', value: n.pulso || '', placeholder: '—', onchange: (e) => { n.pulso = +e.target.value || 0; salvarArvore(); render(); } }), 's'),
        h('div', { class: 'nota' }, 'Registradores de SAÍDA (output_bit/int/float_reg) vão para o CLP pelo EtherNet/IP (Assembly 100). port_reg[128..255] é o registrador do servidor Modbus.'));
      break;
    case 'atribuicao': cx.append(campo('Variável', inp(n, 'var', { largura: '200px' })), h('div', { class: 'rot' }, 'Expressão:'), exprEl(n, 'expr')); break;
    case 'laco':
      cx.append(campo('Repetir', sel(n, 'modo', [['sempre', 'Sempre'], ['vezes', 'Número de vezes'], ['expr', 'Enquanto a expressão for verdadeira']])));
      if (n.modo === 'vezes') cx.append(campo('Vezes', inp(n, 'n', { num: true })), campo('Contador (variável)', inp(n, 'contador', { largura: '160px' })));
      if (n.modo === 'expr') cx.append(exprEl(n, 'expr'));
      break;
    case 'se': cx.append(h('div', { class: 'rot' }, 'Condição:'), exprEl(n, 'expr')); break;
    case 'popup':
      cx.append(campo('Tipo', sel(n, 'nivel', [['info', 'Mensagem'], ['aviso', 'Aviso'], ['erro', 'Erro']])), campo('Texto', inp(n, 'msg', { largura: '460px' })),
        h('label', { class: 'lin' }, h('input', { type: 'checkbox', checked: n.parar, onchange: (e) => { n.parar = e.target.checked; salvarArvore(); } }), 'Parar a execução do programa neste pop-up'));
      break;
    case 'comentario': cx.append(campo('Texto', inp(n, 'texto', { largura: '460px' }))); break;
    case 'pasta': cx.append(campo('Nome', inp(n, 'nome', { largura: '260px' }))); break;
    case 'script': {
      const ta = h('textarea', { class: 'c', rows: 8, value: n.codigo || '' }); ta.onchange = () => { n.codigo = ta.value; salvarArvore(); };
      cx.append(ta, h('div', { class: 'nota' }, 'Subconjunto de URScript: uma chamada ou atribuição por linha. Ex.: set_standard_digital_out(3, True) · write_output_integer_register(0, 10) · x = read_input_float_register(0) · textmsg("ok") · write_port_register(130, 7)'));
      break;
    }
    case 'carga': cx.append(campo('Massa', inp(n, 'massa', { num: true }), 'kg')); break;
    case 'parar': cx.append(h('div', null, 'Para a execução do programa neste ponto.')); break;
  }
}

// ---------------------------------------------------------------- MOVER
function telaMover() {
  const esq = h('div', { class: 'cx', style: { width: '470px', flex: '0 0 auto' } });
  let ref = 'base';
  const jog = (eixo, dir) => cmd('jog', { cmd: { tipo: 'tcp', eixo, dir, ref } });
  const seta = (txt, eixo, dir) => segurar(h('button', { class: 'seta' }, txt), () => jog(eixo, dir), 50);
  esq.append(h('h3', { style: { marginTop: 0 } }, 'Mover ferramenta'),
    campo('Recurso', h('select', { class: 'c', onchange: (e) => { ref = e.target.value; } }, h('option', { value: 'base' }, 'Base'), h('option', { value: 'ferramenta' }, 'Ferramenta'))),
    h('div', { class: 'grid2', style: { gap: '18px', marginTop: '8px' } },
      h('div', null, h('div', { class: 'rot' }, 'Translação'), h('div', { class: 'setas' },
        h('span'), seta('Y+', 1, 1), seta('Z+', 2, 1), seta('X−', 0, -1), h('span', { style: { alignSelf: 'center', textAlign: 'center', color: '#888' } }, '✥'), seta('X+', 0, 1), h('span'), seta('Y−', 1, -1), seta('Z−', 2, -1))),
      h('div', null, h('div', { class: 'rot' }, 'Rotação'), h('div', { class: 'setas' },
        h('span'), seta('RY+', 4, 1), seta('RZ+', 5, 1), seta('RX−', 3, -1), h('span', { style: { alignSelf: 'center', textAlign: 'center', color: '#888' } }, '⟳'), seta('RX+', 3, 1), h('span'), seta('RY−', 4, -1), seta('RZ−', 5, -1)))),
    h('div', { class: 'lin', style: { marginTop: '14px' } },
      segurar(h('button', { class: 'b', style: { height: '46px' } }, '⌂ Inicial (segure)'), () => cmd('moverSegurando', { q: [0, -90, 0, -90, 0, 0].map(v => v * DEG) }), 60),
      (() => { const b = h('button', { class: 'b', style: { height: '46px' }, onclick: alternarFreedrive }, '✋ Freedrive'); vivo(() => { b.classList.toggle('prim', E.freedriveAtivo); b.textContent = E.freedriveAtivo ? '✋ Freedrive LIGADO' : '✋ Freedrive'; }); return b; })()),
    h('div', { class: 'nota' }, 'Botões de "segurar para mover" (velocidade × controle deslizante). Freedrive: clique para ligar, arraste o braço na vista 3D com o mouse e clique de novo para desligar (ou segure a tecla F enquanto arrasta).'));
  // pose
  const poseCx = h('div', { class: 'cx' });
  const camposPose = ['X', 'Y', 'Z', 'RX', 'RY', 'RZ'].map((l, i) => { const v = h('span', { class: 'mono', style: { minWidth: '90px', textAlign: 'right', display: 'inline-block' } }); return { l, v, i }; });
  poseCx.append(h('h3', { style: { marginTop: 0 } }, 'Posição da ferramenta (TCP, em relação à Base)'),
    h('div', { class: 'grid3' }, ...camposPose.map(c => h('div', { class: 'lin', style: { cursor: 'pointer' }, onclick: editarPose }, h('span', { class: 'rot', style: { minWidth: '30px' } }, c.l), c.v, h('span', { class: 'rot', style: { minWidth: 0 } }, c.i < 3 ? 'mm' : 'rad')))));
  // juntas
  const jCx = h('div', { class: 'cx' });
  const NJ = ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'];
  const jl = NJ.map((nm, i) => {
    const barra = h('div', { class: 'barra' }, h('i')), val = h('span', { class: 'mono', style: { textAlign: 'right', cursor: 'pointer' }, onclick: editarJuntas });
    const lin = h('div', { class: 'juntaLin' }, h('span', null, nm),
      segurar(h('button', { class: 'b bJ' }, '−'), () => cmd('jog', { cmd: { tipo: 'junta', idx: i, dir: -1 } }), 50), barra,
      segurar(h('button', { class: 'b bJ' }, '+'), () => cmd('jog', { cmd: { tipo: 'junta', idx: i, dir: 1 } }), 50), val);
    return { barra, val, lin };
  });
  jCx.append(h('h3', { style: { marginTop: 0 } }, 'Posição das juntas'), ...jl.map(x => x.lin), h('div', { class: 'nota' }, 'Faixa de cada junta: ±360° (limite de software padrão ±363°). Clique no valor para digitar uma posição.'));
  const dir = h('div', { style: { flex: 1, display: 'flex', flexDirection: 'column' } }, poseCx, jCx);
  corpo.append(h('div', { class: 'tela' }, h('div', { class: 'conteudo', style: { display: 'flex', gap: '14px' } }, esq, dir)));
  vivo(() => {
    camposPose.forEach(c => { c.v.textContent = c.i < 3 ? fx(E.pose[c.i] * 1000, 2) : fx(E.pose[c.i], 4); });
    jl.forEach((x, i) => { const d = E.q[i] / DEG; x.val.textContent = fx(d, 2) + ' °'; x.barra.firstChild.style.left = ((d + 360) / 720 * 100) + '%'; });
  });
}
function editarJuntas() {
  const ins = E.q.map(v => h('input', { class: 'c num', value: fx(v / DEG, 2) }));
  abrirModal('Mover robô para posição — juntas', h('div', null, ...['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'].map((n, i) => campo(n, ins[i], '°')), h('div', { class: 'nota' }, 'Segure "Auto" para o robô ir até a posição (solte para parar).')),
    [h('button', { class: 'b', onclick: fecharModal }, 'Fechar'), segurar(h('button', { class: 'b prim', style: { width: '160px', height: '50px' } }, 'Auto (segure)'), () => cmd('moverSegurando', { q: ins.map(x => +x.value * DEG) }), 60)]);
}
function editarPose() {
  const ins = E.pose.map((v, i) => h('input', { class: 'c num', value: i < 3 ? fx(v * 1000, 2) : fx(v, 4) }));
  const msg = h('div', { class: 'mono' });
  let alvo = null;
  const calc = async () => { const p = ins.map((x, i) => i < 3 ? +x.value / 1000 : +x.value); const r = await cmd('ik', { pose: p }); alvo = r.alcancavel ? r.q : null; msg.textContent = r.alcancavel ? 'Juntas: ' + r.q.map(v => fx(v / DEG, 1)).join('  ') : '⚠ Posição inalcançável'; };
  ins.forEach(x => x.onchange = calc); calc();
  abrirModal('Mover robô para posição — ferramenta', h('div', null, ...['X (mm)', 'Y (mm)', 'Z (mm)', 'RX (rad)', 'RY (rad)', 'RZ (rad)'].map((n, i) => campo(n, ins[i])), msg),
    [h('button', { class: 'b', onclick: fecharModal }, 'Fechar'), segurar(h('button', { class: 'b prim', style: { width: '160px', height: '50px' } }, 'Auto (segure)'), () => alvo && cmd('moverSegurando', { q: alvo }), 60)]);
}

// ---------------------------------------------------------------- E/S
function ioItem(id, lbl, ehEntrada, getter, setter) {
  const d = h('span', { class: 'dot' });
  const el = h('div', { class: 'ioItem', title: ehEntrada ? 'Clique para simular o sinal externo' : 'Clique para alternar a saída' }, d, h('span', null, lbl), CFG.nomes[id] ? h('span', { class: 'nm' }, CFG.nomes[id]) : null);
  el.onclick = () => setter(!getter());
  vivo(() => d.classList.toggle('on', !!getter()));
  return el;
}
function telaES() {
  const menu = h('div', { class: 'menuLat' }, ...[['robo', 'Robô'], ['regs', 'Registradores (fieldbus)'], ['modbus', 'MODBUS']].map(([k, l]) => h('button', { class: subES === k ? 'ativo' : '', onclick: () => { subES = k; render(); } }, l)));
  const c = h('div', { class: 'conteudo' });
  if (subES === 'robo') {
    const ent = (tipo, n, lbl) => h('div', { class: 'ioGrid' }, ...Array.from({ length: n }, (_, i) => ioItem(tipo + i, `${lbl}${i}`, true, () => E.io[tipo][i], v => cmd('entrada', { tipo, idx: i, v }))));
    const sai = (tipo, n, lbl) => h('div', { class: 'ioGrid' }, ...Array.from({ length: n }, (_, i) => ioItem(tipo + i, `${lbl}${i}`, false, () => E.io[tipo][i], v => cmd('saida', { tipo, idx: i, v }))));
    const analog = (tipo, i, saida) => {
      const val = h('span', { class: 'mono', style: { minWidth: '80px' } });
      const sl = h('input', { type: 'range', min: 0, max: 100, step: 0.5, style: { width: '120px' } });
      const dom = h('select', { class: 'c', style: { padding: '3px', fontSize: '12.5px' } }, h('option', { value: 'V' }, '0–10 V'), h('option', { value: 'mA' }, '4–20 mA'));
      const enviar = () => { const f = sl.value / 100; const v = dom.value === 'V' ? f * 10 : 4 + f * 16; cmd(saida ? 'saida' : 'entrada', { tipo, idx: i, v, dom: dom.value }); };
      sl.oninput = enviar; dom.onchange = enviar;
      vivo(() => { const a = E.io[tipo][i]; val.textContent = fx(a.v, 2) + ' ' + a.dom; if (document.activeElement !== sl) sl.value = a.dom === 'V' ? a.v * 10 : (a.v - 4) / 16 * 100; if (document.activeElement !== dom) dom.value = a.dom; });
      return h('div', { class: 'lin' }, h('span', { class: 'rot', style: { minWidth: '90px' } }, `${tipo === 'ai' ? 'analog_in' : tipo === 'ao' ? 'analog_out' : 'tool_analog_in'}[${i}]`), sl, val, dom);
    };
    const tens = h('select', { class: 'c', onchange: e => cmd('tensaoFerramenta', { v: +e.target.value }) }, ...[0, 12, 24].map(v => h('option', { value: v }, v + ' V')));
    vivo(() => { if (document.activeElement !== tens) tens.value = E.io.tensaoFerramenta; });
    c.append(h('div', { class: 'nota' }, 'Entradas: clique para SIMULAR o sinal do campo (sensor, botoeira). Saídas: clique para forçar (controle pela aba E/S). DI0 vem do sensor do alimentador da célula 3D (desligue no painel 3D para comandar manualmente).'),
      h('div', { class: 'grid2' },
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Entradas digitais'), ent('di', 8, 'DI'), h('h3', null, 'Entradas configuráveis'), ent('ci', 8, 'CI'), h('h3', null, 'Entradas da ferramenta'), ent('tdi', 2, 'TDI'), h('h3', null, 'Entradas analógicas'), analog('ai', 0), analog('ai', 1), analog('tai', 0), analog('tai', 1)),
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Saídas digitais'), sai('do', 8, 'DO'), h('h3', null, 'Saídas configuráveis'), sai('co', 8, 'CO'), h('h3', null, 'Saídas da ferramenta'), sai('tdo', 2, 'TDO'), campo('Tensão da ferramenta', tens), h('h3', null, 'Saídas analógicas'), analog('ao', 0, true), analog('ao', 1, true))));
  } else if (subES === 'regs') {
    const bools = (tipo, n, editavel) => h('div', { class: 'ioGrid', style: { gridTemplateColumns: 'repeat(8, 1fr)' } }, ...Array.from({ length: n }, (_, i) => {
      const id = (tipo === 'inBool' ? 'bin' : 'bout') + i;
      return ioItem(id, String(i), editavel, () => E.reg[tipo][i], v => editavel && cmd('registro', { tipo, idx: i, v }));
    }));
    const nums = (tipo, editavel) => h('table', { class: 't' }, h('tr', null, ...Array.from({ length: 6 }, () => [h('th', null, '#'), h('th', null, 'Valor')]).flat()),
      ...Array.from({ length: 4 }, (_, l) => h('tr', null, ...Array.from({ length: 6 }, (_, k) => {
        const i = l * 6 + k;
        const v = h('input', { class: 'c num', style: { width: '86px' }, readOnly: !editavel, onchange: e => cmd('registro', { tipo, idx: i, v: +e.target.value }) });
        vivo(() => { if (document.activeElement !== v) v.value = tipo.endsWith('Float') ? fx(E.reg[tipo][i], 3) : E.reg[tipo][i]; });
        return [h('td', null, i), h('td', null, v)];
      }).flat())));
    c.append(h('div', { class: 'nota' }, 'Registradores de uso geral. ENTRADAS (0–63 bool, 0–23 int, 0–23 float) são escritas pelo CLP via EtherNet/IP (Assembly 112); aqui você pode simulá-las. SAÍDAS vão para o CLP (Assembly 100) e são escritas pelo programa.'),
      h('div', { class: 'grid2' },
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Entradas booleanas (input_bit_reg 0–63)'), bools('inBool', 64, true)),
        h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Saídas booleanas (output_bit_reg 0–63)'), bools('outBool', 64, false))),
      h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Entradas inteiras (input_int_reg)'), nums('inInt', true), h('h3', null, 'Saídas inteiras (output_int_reg)'), nums('outInt', false)),
      h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Entradas float (input_float_reg)'), nums('inFloat', true), h('h3', null, 'Saídas float (output_float_reg)'), nums('outFloat', false)));
  } else {
    const tb = h('tbody');
    c.append(h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Sinais MODBUS (cliente do robô)'), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Status'), h('th', null, 'Nome'), h('th', null, 'Unidade'), h('th', null, 'Tipo'), h('th', null, 'Endereço'), h('th', null, 'Valor'))), tb),
      h('div', { class: 'nota' }, 'Configure unidades e sinais em Instalação > Fieldbus > MODBUS.')));
    vivo(() => {
      tb.innerHTML = '';
      for (const u of COM ? COM.cliente : []) for (const s of u.sinais) tb.append(h('tr', null, h('td', null, h('span', { class: 'dot ' + (s.ok ? 'on' : s.erro ? 'verm' : '') }), s.erro ? ' ' + s.erro : ''), h('td', null, s.nome), h('td', null, u.ip), h('td', null, TIPO_MB[s.tipo]), h('td', { class: 'n' }, s.endereco), h('td', { class: 'n' }, String(s.valor))));
    });
  }
  corpo.append(h('div', { class: 'tela' }, menu, c));
}
const TIPO_MB = { di: 'Entrada digital', do: 'Saída digital', ri: 'Entrada de registrador', ro: 'Saída de registrador' };

// ---------------------------------------------------------------- REGISTRO
function telaRegistro() {
  const c = h('div', { class: 'conteudo' });
  const jt = h('tbody'), leit = h('div', { class: 'mono' }), lista = h('div', { id: 'logLista', style: { maxHeight: '330px', overflowY: 'auto', background: '#fff', border: '1px solid #c9cdd1' } });
  c.append(h('div', { class: 'grid2' },
    h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Leituras do robô'), leit),
    h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Juntas'), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Junta'), h('th', null, 'Temp.'), h('th', null, 'Corrente'), h('th', null, 'Tensão'), h('th', null, 'Modo'))), jt))),
  h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Mensagens'), lista));
  corpo.append(h('div', { class: 'tela' }, c));
  atualizarLog();
  vivo(() => {
    leit.innerHTML = `Modo do robô: ${TXT_MODO[E.modoRobo]} (${E.modoRobo})<br>Modo de segurança: ${TXT_SEG[E.modoSeg]} (${E.modoSeg})<br>Corrente do robô: ${fx(E.correnteRobo, 2)} A<br>Tensão do barramento: ${E.modoRobo >= 4 ? '48,0' : '0,0'} V<br>Corrente da ferramenta: ${fx(E.correnteFerramenta * 1000, 0)} mA<br>Força no TCP: ${fx(Math.hypot(E.forca[0], E.forca[1], E.forca[2]), 1)} N`;
    jt.innerHTML = '';
    ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'].forEach((n, i) => jt.append(h('tr', null, h('td', null, n), h('td', { class: 'n' }, fx(E.temperaturas[i], 1) + ' °C'), h('td', { class: 'n' }, fx(E.correntes[i], 2) + ' A'), h('td', { class: 'n' }, fx(E.tensoes[i], 1) + ' V'), h('td', null, TXT_JUNTA[E.modosJunta[i]]))));
  });
}
function atualizarLog() {
  const l = document.getElementById('logLista'); if (!l) return;
  l.innerHTML = '';
  for (const e of LOG.slice(-150).reverse()) l.append(h('div', { class: 'logLin ' + e.nivel }, h('span', null, e.nivel === 'erro' ? '⛔' : e.nivel === 'aviso' ? '⚠' : 'ℹ'), h('span', { class: 'mono' }, new Date(e.t).toLocaleTimeString()), h('span', null, e.origem), h('span', null, e.msg)));
}

// ---------------------------------------------------------------- INSTALAÇÃO
function telaInstalacao() {
  const itens = [['Geral', [['tcp', 'TCP'], ['carga', 'Carga útil'], ['montagem', 'Montagem'], ['iocfg', 'Configuração de E/S']]],
    ['Segurança', [['limites', 'Limites do robô'], ['juntas', 'Limites das juntas'], ['ioseg', 'E/S de segurança']]],
    ['Fieldbus', [['modbus', 'MODBUS (cliente)'], ['eip', 'EtherNet/IP'], ['mbserv', 'Servidor MODBUS (mapa)']]]];
  const menu = h('div', { class: 'menuLat' });
  for (const [g, l] of itens) { menu.append(h('div', { class: 'grupoTit' }, g)); for (const [k, t] of l) menu.append(h('button', { class: subInst === k ? 'ativo' : '', onclick: () => { subInst = k; render(); } }, t)); }
  const c = h('div', { class: 'conteudo' });
  ({ tcp: instTCP, carga: instCarga, montagem: instMontagem, iocfg: instIO, limites: instLimites, juntas: instJuntas, ioseg: instIOSeg, modbus: instModbus, eip: instEIP, mbserv: instMbServ })[subInst](c);
  corpo.append(h('div', { class: 'tela' }, menu, c));
}
function instTCP(c) {
  const t = CFG.tcpOffset;
  const ins = t.map((v, i) => h('input', { class: 'c num', value: i < 3 ? fx(v * 1000, 1) : fx(v, 4) }));
  c.append(h('h2', null, 'Configuração do TCP'), h('div', { class: 'cx' }, h('div', { class: 'lin' }, h('b', null, 'TCP ativo: ' + (E && E.celula && E.celula.ferramenta === 'dispensador' ? 'Dispensador (bico)' : 'Garra'))),
    ...['X', 'Y', 'Z'].map((l, i) => campo(l, ins[i], 'mm')), ...['RX', 'RY', 'RZ'].map((l, i) => campo(l, ins[i + 3], 'rad')),
    h('button', { class: 'b prim', onclick: () => cmd('tcp', { offset: ins.map((x, i) => i < 3 ? +x.value / 1000 : +x.value) }) }, 'Aplicar'),
    h('div', { class: 'nota' }, 'Ponto Central da Ferramenta em relação à flange. Garra: dedos a 145 mm da flange. Dispensador de cola: ponta do bico a 160 mm. O TCP é ajustado automaticamente ao trocar de processo industrial. O offset aparece no Modbus 420–425 (mm / mrad).')));
}
function instCarga(c) {
  const m = h('input', { class: 'c num', value: CFG.payload.massa }), cg = CFG.payload.cog.map(v => h('input', { class: 'c num', value: fx(v * 1000, 0) }));
  c.append(h('h2', null, 'Carga útil'), h('div', { class: 'cx' }, campo('Massa', m, 'kg'), ...['CX', 'CY', 'CZ'].map((l, i) => campo(l, cg[i], 'mm')),
    h('button', { class: 'b prim', onclick: () => cmd('payload', { massa: +m.value, cog: cg.map(x => +x.value / 1000) }) }, 'Aplicar'),
    h('div', { class: 'nota' }, 'Carga nominal máxima do UR5e: 5 kg (depende do deslocamento do centro de gravidade — manual seção 2.2). A carga afeta as correntes das juntas no simulador.')));
}
function instMontagem(c) {
  c.append(h('h2', null, 'Montagem'), h('div', { class: 'cx' }, campo('Inclinação', h('b', null, '0°')), campo('Rotação', h('b', null, '0°')), h('div', { class: 'nota' }, 'Robô montado na horizontal, sobre a mesa (z = 0 é o tampo).')));
}
const ACOES_IN = [['nenhuma', 'Nenhuma'], ['iniciar', 'Iniciar programa'], ['parar', 'Parar programa'], ['pausar', 'Pausar programa'], ['freedrive', 'Freedrive']];
const ACOES_OUT = [['nenhuma', 'Nenhuma'], ['baixaSemExecucao', 'Baixa quando não está executando'], ['altaSemExecucao', 'Alta quando não está executando'], ['altaExecutando', 'Alta executando, baixa parado'], ['baixaParadaNaoProgramada', 'Baixa em parada não programada'], ['baixaParadaNaoProgramadaSenaoAlta', 'Baixa em parada não programada, senão Alta'], ['pulsoContinuo', 'Pulso contínuo']];
let filtroIO = 'di';
function instIO(c) {
  const grupos = { di: ['di', 8, true], do: ['do', 8, false], ci: ['ci', 8, true], co: ['co', 8, false], tdi: ['tdi', 2, true], tdo: ['tdo', 2, false], bin: ['bin', 64, true], bout: ['bout', 64, false], iin: ['iin', 24, null], iout: ['iout', 24, null] };
  const fs = h('select', { class: 'c', onchange: e => { filtroIO = e.target.value; render(); } }, ...[['di', 'Entradas digitais'], ['do', 'Saídas digitais'], ['ci', 'Entradas configuráveis'], ['co', 'Saídas configuráveis'], ['tdi', 'Entradas da ferramenta'], ['tdo', 'Saídas da ferramenta'], ['bin', 'Registradores booleanos de entrada (fieldbus)'], ['bout', 'Registradores booleanos de saída (fieldbus)'], ['iin', 'Registradores inteiros de entrada'], ['iout', 'Registradores inteiros de saída']].map(([v, l]) => h('option', { value: v, selected: v === filtroIO }, l)));
  const [p, n, ent] = grupos[filtroIO];
  const tb = h('tbody');
  for (let i = 0; i < n; i++) {
    const id = p + i;
    const nome = h('input', { class: 'c', value: CFG.nomes[id] || '', placeholder: nomeSinal(id).includes('[') ? '' : '', style: { width: '220px' }, onchange: e => cmd('nomeSinal', { id, nome: e.target.value.replace(/[^\wÀ-ú]/g, '_') }) });
    let acao = h('span', { style: { color: '#999' } }, '—');
    if (ent === true) acao = h('select', { class: 'c', onchange: e => cmd('acaoEntrada', { id, v: e.target.value }) }, ...ACOES_IN.map(([v, l]) => h('option', { value: v, selected: (CFG.acoesEntrada[id] || 'nenhuma') === v }, l)));
    if (ent === false) acao = h('select', { class: 'c', onchange: e => cmd('acaoSaida', { id, v: e.target.value }) }, ...ACOES_OUT.map(([v, l]) => h('option', { value: v, selected: (CFG.acoesSaida[id] || 'nenhuma') === v }, l)));
    const def = { di: 'digital_in', do: 'digital_out', ci: 'configurable_in', co: 'configurable_out', tdi: 'tool_in', tdo: 'tool_out', bin: 'input_bit_reg', bout: 'output_bit_reg', iin: 'input_int_reg', iout: 'output_int_reg' }[p];
    tb.append(h('tr', null, h('td', { class: 'mono' }, `${def}[${i}]`), h('td', null, nome), h('td', null, acao)));
  }
  c.append(h('h2', null, 'Configuração de E/S'), h('div', { class: 'lin' }, h('span', { class: 'rot' }, 'Visualizar'), fs),
    h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Sinal'), h('th', null, 'Nome definido pelo usuário'), h('th', null, 'Ação'))), tb),
    h('div', { class: 'nota' }, 'Os nomes podem ser usados nas expressões do programa. A ação "Iniciar programa" só funciona em Controle REMOTO (manual, seção 8.2.2). Registradores de fieldbus também aceitam ações — por exemplo, o CLP inicia o programa pelo input_bit_reg[0].'));
}
function instLimites(c) {
  const L = JSON.parse(JSON.stringify(CFG.limites));
  const lin = (rot, k, un) => h('tr', null, h('td', null, rot), ...['normal', 'reduzido'].map(m => h('td', null, h('input', { class: 'c num', value: L[m][k], onchange: e => { L[m][k] = +e.target.value; } }))), h('td', null, un));
  c.append(h('h2', null, 'Limites do robô'), h('div', { class: 'nota aviso' }, 'No robô real, alterar a configuração de segurança exige a senha de segurança e gera nova soma de verificação. Valores padrão de fábrica do e-Series.'),
    h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Limite'), h('th', null, 'Normal'), h('th', null, 'Reduzido'), h('th', null, ''))),
      lin('Potência', 'potencia', 'W'), lin('Momento', 'momento', 'kg·m/s'), lin('Tempo de parada', 'tempoParada', 'ms'), lin('Distância de parada', 'distParada', 'mm'),
      lin('Velocidade da ferramenta', 'velFerramenta', 'mm/s'), lin('Força da ferramenta', 'forcaFerramenta', 'N'), lin('Velocidade do cotovelo', 'velCotovelo', 'mm/s'), lin('Força do cotovelo', 'forcaCotovelo', 'N')),
    h('div', { class: 'lin' }, h('button', { class: 'b prim', onclick: () => cmd('limites', { limites: L }) }, 'Aplicar')),
    h('h3', null, 'Modo de recuperação (fixo, manual seção 13.3.1)'),
    h('table', { class: 't' }, h('tr', null, h('td', null, 'Velocidade das juntas'), h('td', null, '30 °/s')), h('tr', null, h('td', null, 'Velocidade'), h('td', null, '250 mm/s')), h('tr', null, h('td', null, 'Força'), h('td', null, '100 N')), h('tr', null, h('td', null, 'Momento'), h('td', null, '10 kg·m/s')), h('tr', null, h('td', null, 'Potência'), h('td', null, '80 W'))),
    h('div', { class: 'nota' }, 'No simulador, os movimentos do programa são reduzidos automaticamente para respeitar a velocidade da ferramenta e das juntas (o controle deslizante fica laranja), como o controlador UR faz.'));
}
function instJuntas(c) {
  const L = JSON.parse(JSON.stringify(CFG.limites));
  const NJ = ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'];
  const num = (arr, i) => h('input', { class: 'c num', value: arr[i], onchange: e => { arr[i] = +e.target.value; } });
  c.append(h('h2', null, 'Limites das juntas'), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Junta'), h('th', null, 'Velocidade máx. (°/s)'), h('th', null, 'Posição mín. (°)'), h('th', null, 'Posição máx. (°)'))),
    ...NJ.map((n, i) => h('tr', null, h('td', null, n), h('td', null, num(L.juntas.velMax, i)), h('td', null, num(L.juntas.posMin, i)), h('td', null, num(L.juntas.posMax, i))))),
  h('div', { class: 'lin' }, h('button', { class: 'b prim', onclick: () => cmd('limites', { limites: L }) }, 'Aplicar')),
  h('div', { class: 'nota' }, 'Especificação do UR5e: ±360° em todas as juntas e velocidade máxima de 180 °/s (manual, 2.1).'));
}
function instIOSeg(c) {
  const ck = (lbl, chave, acao) => { const i = h('input', { type: 'checkbox', onchange: e => cmd(acao, { ativo: e.target.checked }) }); vivo(() => { i.checked = !!E[chave]; }); return h('label', { class: 'lin', style: { cursor: 'pointer' } }, i, lbl); };
  c.append(h('h2', null, 'E/S de segurança'), h('div', { class: 'cx' },
    h('div', { class: 'nota' }, 'Simulação das entradas de segurança do Control Box (dupla redundância no robô real).'),
    ck('Parada de emergência do sistema (SI0/SI1 — botão externo)', 'emergenciaSistema', 'emergenciaExterna'),
    ck('Parada de salvaguarda (SI2/SI3 — scanner de segurança, cortina de luz, porta) — redefinição automática', 'salvaguarda', 'salvaguarda'),
    ck('Modo reduzido (entrada configurável de segurança)', 'entradaReduzido', 'reduzido'),
    h('button', { class: 'b', onclick: () => cmd('colisao') }, 'Simular colisão (força > 150 N)')));
}

// ---- MODBUS cliente
let mbAvancado = false, chaveMb = '';
function instModbus(c) {
  c.append(h('h2', null, 'MODBUS'),
    h('div', { class: 'lin' }, h('button', { class: 'b', onclick: () => cmd('mbAtualizar') }, '⟳ Atualizar'), h('button', { class: 'b prim', onclick: () => cmd('mbAddUnidade', { ip: '127.0.0.1', porta: 502 }) }, '+ Adicionar unidade MODBUS'),
      h('label', { class: 'lin', style: { marginLeft: 'auto' } }, h('input', { type: 'checkbox', checked: mbAvancado, onchange: e => { mbAvancado = e.target.checked; chaveMb = ''; render(); } }), 'Mostrar opções avançadas')),
    h('div', { id: 'mbUnidades' }),
    h('div', { class: 'nota' }, 'O robô é o CLIENTE (mestre): ele lê/escreve em servidores MODBUS remotos (módulos de E/S, outros CLPs, outro robô). Códigos de função conforme o manual: entrada digital 0x02, saída digital 0x01→0x05, entrada de registrador 0x04, saída de registrador 0x03→0x06. Para testar sozinho: crie uma unidade 127.0.0.1 na porta do servidor do próprio robô (' + CFG.portaModbus + ').'));
  chaveMb = '';
  atualizarCom();
}
function atualizarCom() {
  if (!COM) return;
  const alvo = document.getElementById('mbUnidades');
  if (alvo && aba === 'instalacao' && subInst === 'modbus') {
    const chave = JSON.stringify(COM.cliente.map(u => [u.id, u.ip, u.porta, u.sequencial, u.sinais.map(s => [s.id, s.tipo, s.endereco, s.nome, s.freq, s.escravo])])) + mbAvancado;
    const foc = document.activeElement; const bloq = alvo.contains(foc) && foc.tagName === 'INPUT' && foc.type !== 'checkbox';
    if (chave !== chaveMb && !bloq) { chaveMb = chave; desenharMb(alvo); }
    for (const u of COM.cliente) for (const s of u.sinais) {
      const lin = alvo.querySelector(`[data-sid="${s.id}"]`); if (!lin) continue;
      const d = lin.querySelector('.dot'); d.className = 'dot ' + (s.ok ? 'on' : s.erro ? 'verm' : '');
      lin.querySelector('.est').textContent = s.erro || '';
      const v = lin.querySelector('.val'); if (v && v !== document.activeElement) { if (v.type === 'checkbox') v.checked = !!s.valor; else if (v.tagName === 'SPAN') v.textContent = String(s.valor); else v.value = s.valor; }
      const st = lin.nextSibling && lin.nextSibling.classList && lin.nextSibling.classList.contains('stats') ? lin.nextSibling : null;
      if (st) st.firstChild.textContent = `Tempo de resposta: ${s.stats.respostaMs} ms · Freq. real: ${s.stats.freqReal} Hz · Timeouts: ${s.stats.timeouts} · Erros de pacote: ${s.stats.errosPacote} · Requisições falhas: ${s.stats.falhas} · Reconexões da unidade: ${u.reconexoes} · Conexão: ${u.conectado ? 'conectada' : 'desconectada'}`;
    }
  }
  const eipEl = document.getElementById('eipEstado');
  if (eipEl && aba === 'instalacao' && subInst === 'eip') desenharEipEstado(eipEl);
  const mbs = document.getElementById('mbsEstado');
  if (mbs && aba === 'instalacao' && subInst === 'mbserv') desenharMbsEstado(mbs);
}
function desenharMb(alvo) {
  alvo.innerHTML = '';
  for (const u of COM.cliente) {
    const ip = h('input', { class: 'c', value: u.ip, style: { width: '150px' }, onchange: e => cmd('mbSetUnidade', { id: u.id, ip: e.target.value }) });
    const tb = h('tbody');
    for (const s of u.sinais) {
      const tipo = h('select', { class: 'c', onchange: e => cmd('mbSetSinal', { uid: u.id, sid: s.id, tipo: e.target.value }) }, ...Object.entries(TIPO_MB).map(([v, l]) => h('option', { value: v, selected: s.tipo === v }, l)));
      const end = h('input', { class: 'c num', value: s.endereco, style: { width: '70px' }, onchange: e => cmd('mbSetSinal', { uid: u.id, sid: s.id, endereco: +e.target.value }) });
      const nome = h('input', { class: 'c', value: s.nome, style: { width: '150px' }, onchange: e => cmd('mbSetSinal', { uid: u.id, sid: s.id, nome: e.target.value.replace(/[^\w]/g, '_') }) });
      let val;
      if (s.tipo === 'do') val = h('input', { type: 'checkbox', class: 'val', checked: !!s.valor, onchange: e => cmd('mbDefinir', { nome: s.nome, v: e.target.checked }) });
      else if (s.tipo === 'ro') val = h('input', { class: 'c num val', value: s.valor, style: { width: '80px' }, onchange: e => cmd('mbDefinir', { nome: s.nome, v: +e.target.value }) });
      else val = h('span', { class: 'mono val' }, String(s.valor));
      const linha = h('tr', { 'data-sid': s.id }, h('td', null, h('span', { class: 'dot' }), h('span', { class: 'est mono', style: { color: '#b3261e', marginLeft: '4px' } })), h('td', null, tipo), h('td', null, end), h('td', null, nome), h('td', null, val),
        mbAvancado ? h('td', null, h('select', { class: 'c', onchange: e => cmd('mbSetSinal', { uid: u.id, sid: s.id, freq: +e.target.value }) }, ...[0, 2, 5, 10, 20, 50, 100, 125].map(f => h('option', { value: f, selected: s.freq === f }, f + ' Hz')))) : null,
        mbAvancado ? h('td', null, h('input', { class: 'c num', value: s.escravo, style: { width: '60px' }, onchange: e => cmd('mbSetSinal', { uid: u.id, sid: s.id, escravo: +e.target.value }) })) : null,
        h('td', null, h('button', { class: 'b peq', onclick: () => cmd('mbRmSinal', { uid: u.id, sid: s.id }) }, '🗑')));
      tb.append(linha);
      if (mbAvancado) tb.append(h('tr', { class: 'stats' }, h('td', { colspan: 8, style: { fontSize: '12px', color: '#59626a', paddingLeft: '28px' } }, '')));
    }
    alvo.append(h('div', { class: 'cx' },
      h('div', { class: 'lin' }, h('b', null, 'Unidade MODBUS — IP:'), ip,
        mbAvancado ? [h('span', { class: 'rot', style: { minWidth: 0 } }, 'Porta'), h('input', { class: 'c num', value: u.porta, style: { width: '70px' }, onchange: e => cmd('mbSetUnidade', { id: u.id, porta: +e.target.value }) }),
          h('label', { class: 'lin' }, h('input', { type: 'checkbox', checked: u.sequencial, onchange: e => cmd('mbSetUnidade', { id: u.id, sequencial: e.target.checked }) }), 'Modo sequencial')] : null,
        h('span', { class: 'dot ' + (u.conectado ? 'on' : '') }),
        h('button', { class: 'b peq', style: { marginLeft: 'auto' }, onclick: () => cmd('mbAddSinal', { uid: u.id }) }, '+ Sinal'), h('button', { class: 'b peq', onclick: () => cmd('mbRmUnidade', { id: u.id }) }, '🗑 Unidade')),
      h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Tipo'), h('th', null, 'Endereço'), h('th', null, 'Nome'), h('th', null, 'Valor'), mbAvancado ? h('th', null, 'Frequência') : null, mbAvancado ? h('th', null, 'Escravo') : null, h('th', null, ''))), tb)));
  }
  if (!COM.cliente.length) alvo.append(h('div', { class: 'cx', style: { color: '#59626a' } }, 'Nenhuma unidade MODBUS configurada.'));
}

// ---- EtherNet/IP
function instEIP(c) {
  const hab = h('input', { type: 'checkbox', checked: CFG.eip.habilitado, onchange: e => cmd('eip', { cfg: { habilitado: e.target.checked } }) });
  const acao = (v, l) => h('label', { class: 'lin', style: { cursor: 'pointer' } }, h('input', { type: 'radio', name: 'acaoEip', checked: CFG.eip.acaoPerda === v, onchange: () => cmd('eip', { cfg: { acaoPerda: v } }) }), l);
  c.append(h('h2', null, 'EtherNet/IP'),
    h('div', { class: 'grid2' },
      h('div', { class: 'cx' }, h('label', { class: 'lin', style: { cursor: 'pointer', fontSize: '16px' } }, hab, h('b', null, 'Habilitar EtherNet/IP Adapter')),
        h('h3', null, 'Ação ao perder a conexão com o Scanner'), acao('nenhuma', 'Nenhuma — o programa continua'), acao('pausar', 'Pausar — retoma de onde parou'), acao('parar', 'Parar o programa'),
        h('label', { class: 'lin', style: { cursor: 'pointer', marginTop: '10px', fontSize: '13px', flexWrap: 'nowrap', alignItems: 'flex-start' } }, h('input', { type: 'checkbox', checked: CFG.permitirExplicito, onchange: e => cmd('explicito', { v: e.target.checked }) }), 'Permitir leitura/escrita explícita dos Assemblies (didático — o UR real só aceita I/O implícito)')),
      h('div', { class: 'cx', id: 'eipEstado' })),
    h('div', { class: 'cx' }, h('h3', { style: { marginTop: 0 } }, 'Dados para configurar o Scanner (CLP)'),
      h('table', { class: 't' },
        h('tr', null, h('td', null, 'Arquivo EDS'), h('td', null, h('a', { href: 'eip/UR5e_sim_nomes.eds', download: 'UR5e_sim_nomes.eds' }, 'UR5e_sim_nomes.eds'), ' (cada dado com nome, recomendado no CODESYS) · ', h('a', { href: 'UR5e_sim.eds', download: 'UR5e_sim.eds' }, 'UR5e_sim.eds'), ' (simples: 480 + 224 bytes)')),
        h('tr', null, h('td', null, 'Para o programa do CLP'), h('td', null, h('a', { href: 'eip/UR5e_CODESYS.txt', download: 'UR5e_CODESYS.txt' }, 'CODESYS: variáveis, estruturas e exemplo em ST'), ' · Studio 5000: ', h('a', { href: 'eip/UR_Entrada.L5X', download: 'UR_Entrada.L5X' }, 'UR_Entrada.L5X'), ' e ', h('a', { href: 'eip/UR_Saida.L5X', download: 'UR_Saida.L5X' }, 'UR_Saida.L5X'))),
        h('tr', null, h('td', null, 'Ajuda'), h('td', null, h('a', { href: 'guia-eip.html', target: '_blank' }, 'Guia passo a passo ↗'), ' · ', h('a', { href: 'eip.html', target: '_blank' }, 'Diagnóstico: conexões, RPI medido e dados byte a byte ↗'))),
        h('tr', null, h('td', null, 'Vendor / Tipo / Código'), h('td', { class: 'mono' }, '1399 (Universal Robots A/S) / 43 (Generic Device) / 1 — Revisão 1.1')),
        h('tr', null, h('td', null, 'Entrada (T→O, robô → CLP)'), h('td', { class: 'mono' }, 'Assembly 100 (0x64) — 480 bytes (240 palavras)')),
        h('tr', null, h('td', null, 'Saída (O→T, CLP → robô)'), h('td', { class: 'mono' }, 'Assembly 112 (0x70) — 224 bytes (112 palavras)')),
        h('tr', null, h('td', null, 'Configuração'), h('td', { class: 'mono' }, 'Assembly 1 — 0 bytes')),
        h('tr', null, h('td', null, 'Caminho Exclusive Owner'), h('td', { class: 'mono' }, '20 04 24 01 2C 70 2C 64  (Input Only: 2C FE · Listen Only: 2C FF)')),
        h('tr', null, h('td', null, 'RPI'), h('td', { class: 'mono' }, '2 ms a 3200 ms · somente mensagens implícitas (classe 1)'))),
      h('details', null, h('summary', { style: { cursor: 'pointer', margin: '10px 0', fontWeight: 600 } }, 'Mapa de bytes do Assembly 112 (CLP → robô)'), tabelaMapa(MAPA_O2T)),
      h('details', null, h('summary', { style: { cursor: 'pointer', margin: '10px 0', fontWeight: 600 } }, 'Mapa de bytes do Assembly 100 (robô → CLP)'), tabelaMapa(MAPA_T2O))));
  atualizarCom();
}
const MAPA_O2T = [[0, 'UDINT', 'Bit 0: máscara do controle deslizante de velocidade'], [4, 'REAL', 'Fração do controle deslizante (0..1)'], [8, 'USINT', 'Máscara das saídas digitais padrão'], [9, 'USINT', 'Máscara das saídas configuráveis'], [10, 'USINT', 'Saídas digitais padrão DO0–DO7'], [11, 'USINT', 'Saídas configuráveis CO0–CO7'], [12, 'USINT', 'Máscara das saídas analógicas (bits 0–1)'], [13, 'USINT', 'Tipo das saídas analógicas (1 = tensão)'], [14, 'USINT', 'Máscara das saídas da ferramenta'], [15, 'USINT', 'Saídas da ferramenta TDO0–1'], [16, 'REAL', 'Saída analógica 0 (0..1)'], [20, 'REAL', 'Saída analógica 1 (0..1)'], [24, 'UDINT', 'input_bit_reg 0–31'], [28, 'UDINT', 'input_bit_reg 32–63'], ['32–124', 'DINT ×24', 'input_int_reg 0–23'], ['128–220', 'REAL ×24', 'input_float_reg 0–23']];
const MAPA_T2O = [[0, 'USINT ×2', 'Versão do controlador (maior, menor)'], [4, 'USINT', 'Modo do robô (3 desligado, 5 inativo, 7 executando)'], [5, 'USINT/UINT', 'Tempo de máquina: s, ms (6), min (8), h (9), dias (10)'], [12, 'REAL', 'Corrente do robô [A]'], [16, 'UDINT', 'Bits: 0 ligado, 1 programa executando, 2 teach, 3 botão power'], [20, 'REAL', 'Fração de velocidade'], [24, 'USINT', 'Modo de segurança'], [28, 'UDINT', 'Bits de segurança: normal, reduzido, protetiva, recuperação, salvaguarda, emerg. sistema, emerg. robô, emergência, violação, falha, parado por segurança'], [32, 'USINT ×4', 'DI, CI, DO, CO'], [36, 'UDINT', 'Tipos analógicos'], [40, 'REAL ×4', 'AI0, AI1, AO0, AO1'], [56, 'REAL', 'Corrente de E/S [A]'], [76, 'USINT', 'Modo da ferramenta'], [80, 'USINT ×3', 'TDI, TDO, tipos analógicos da ferramenta'], [84, 'REAL ×4', 'AI ferramenta 0–1, tensão, corrente'], [100, 'REAL ×6', 'Posição das juntas [rad]'], [124, 'REAL ×6', 'Velocidade das juntas [rad/s]'], [148, 'REAL ×6', 'Corrente das juntas [A]'], [172, 'REAL ×6', 'Temperatura das juntas [°C]'], [196, 'USINT ×6', 'Modos das juntas'], [204, 'REAL ×6', 'Pose do TCP [m, rad]'], [228, 'REAL ×6', 'Velocidade do TCP'], [252, 'REAL ×7', 'Força/torque no TCP + escalar'], [280, 'UDINT ×2', 'output_bit_reg 0–63'], ['288–380', 'DINT ×24', 'output_int_reg 0–23'], ['384–476', 'REAL ×24', 'output_float_reg 0–23']];
function tabelaMapa(m) { return h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Byte'), h('th', null, 'Tipo'), h('th', null, 'Conteúdo'))), ...m.map(([b, t, d]) => h('tr', null, h('td', { class: 'mono' }, b), h('td', { class: 'mono' }, t), h('td', null, d)))); }
function desenharEipEstado(el) {
  const e = COM.eip;
  el.innerHTML = '';
  const cor = !CFG.eip.habilitado ? '' : e.conexoes.length ? (e.conexoes.some(c => c.tipo === 'owner' && !c.run) ? 'am' : 'on') : 'am';
  el.append(h('div', { class: 'lin' }, h('span', { class: 'dot ' + cor }), h('b', null, !CFG.eip.habilitado ? 'Desabilitado' : e.conexoes.length ? 'Conectado' : 'Aguardando conexão do Scanner')),
    h('div', { class: 'mono', style: { margin: '4px 0 8px' } }, `IP: ${e.ip} · TCP/UDP 44818 · UDP 2222${e.erro ? ' · ERRO: ' + e.erro : ''}`),
    ...e.conexoes.map(c => h('div', { class: 'mono', style: { fontSize: '12.5px', margin: '3px 0' } }, `● ${({ owner: 'Exclusive Owner', input: 'Input Only', listen: 'Listen Only' })[c.tipo]} de ${c.remoto} · RPI ${c.rpiTO} ms · ${c.run ? 'RUN' : (c.tipo === 'owner' ? 'IDLE' : '')} · rx ${c.rx} / tx ${c.tx}${c.multicast ? ' · multicast ' + c.multicast : ''}`)),
    h('h3', null, 'Monitor'), h('div', { class: 'mono', style: { fontSize: '11.5px', maxHeight: '170px', overflowY: 'auto', background: '#f6f7f8', padding: '6px' } }, ...e.monitor.slice().reverse().map(m => h('div', null, new Date(m.t).toLocaleTimeString() + '  ' + m.msg))));
}
// ---- Servidor Modbus (mapa)
const MAPA_MB = [[0, 'Entradas (bits 0-7 DI, 8-9 TDI)'], [1, 'Saídas (bits 0-7 DO, 8-9 TDO) — R/W'], [4, 'Entrada analógica 0 (0-65535)'], [16, 'Saída analógica 0 — R/W'], [20, 'Tensão da ferramenta — R/W'], [30, 'Entradas configuráveis'], [31, 'Saídas configuráveis — R/W'], [128, 'Uso geral (128-255) — R/W'], [129, 'Uso geral — R/W'], [130, 'Uso geral — R/W'], [256, 'Versão (maior)'], [257, 'Versão (menor)'], [258, 'Modo do robô'], [260, 'Robô ligado'], [261, 'Parada protetiva'], [262, 'Parada de emergência'], [263, 'Botão teach'], [264, 'Botão power'], [265, 'Sinal de segurança requer parada'], [266, 'Modo de segurança'],
  ...[0, 1, 2, 3, 4, 5].map(i => [270 + i, `Ângulo junta ${i} (mrad, 0..6283)`]), ...[0, 1, 2, 3, 4, 5].map(i => [280 + i, `Velocidade junta ${i} (mrad/s, int16)`]), ...[0, 1, 2, 3, 4, 5].map(i => [290 + i, `Corrente junta ${i} (mA, int16)`]), ...[0, 1, 2, 3, 4, 5].map(i => [300 + i, `Temperatura junta ${i} (°C)`]), ...[0, 1, 2, 3, 4, 5].map(i => [310 + i, `Modo junta ${i}`]), ...[0, 1, 2, 3, 4, 5].map(i => [320 + i, `Voltas junta ${i} (65535 = -1)`]),
  [400, 'TCP X (0,1 mm, int16)'], [401, 'TCP Y (0,1 mm)'], [402, 'TCP Z (0,1 mm)'], [403, 'TCP RX (mrad)'], [404, 'TCP RY (mrad)'], [405, 'TCP RZ (mrad)'], [410, 'Vel. TCP X (mm/s)'], [411, 'Vel. TCP Y'], [412, 'Vel. TCP Z'], [420, 'Offset TCP X (mm)'], [421, 'Offset TCP Y'], [422, 'Offset TCP Z'], [450, 'Corrente do robô (mA)'], [451, 'Corrente de E/S (mA)'], [768, 'Modo da ferramenta'], [769, 'Temperatura da ferramenta (°C)'], [770, 'Corrente da ferramenta (mA)']];
let mbVals = {}, mbsAberto = false;
function instMbServ(c) {
  const tb = h('tbody');
  for (const [a, d] of MAPA_MB) tb.append(h('tr', null, h('td', { class: 'n' }, a), h('td', null, d), h('td', { class: 'n', 'data-mb': a }, '…'), h('td', { class: 'n', 'data-mbs': a }, '')));
  c.append(h('h2', null, 'Servidor MODBUS do robô'),
    h('div', { class: 'cx', id: 'mbsEstado' }),
    h('div', { class: 'nota' }, 'Mapa conforme o documento oficial "ModBus Server Data" (UR, artigo 16377). Endereçamento base 0; Unit ID ignorado; Siemens: x também em 10000+x...40000+x. Funções 03/04 leem o mesmo mapa. Bits (coils): 0-15 entradas, 16-31 saídas, 128-135 CI, 136-143 CO, 260-265 status, 300-427 input_bit_reg (R/W), 500-627 output_bit_reg.'),
    h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Endereço'), h('th', null, 'Descrição'), h('th', null, 'Valor (uint16)'), h('th', null, 'Com sinal'))), tb));
  atualizarCom();
  // leitura ao vivo pelo próprio protocolo (via cliente avulso do servidor)
  const ler = async () => {
    if (aba !== 'instalacao' || subInst !== 'mbserv') return;
    const blocos = [[0, 32], [128, 3], [256, 11], [270, 56], [400, 26], [450, 2], [768, 3]];
    const r = await cmd('mbMapa', { blocos });
    if (r.ok) blocos.forEach(([a], k) => r.valores[k].forEach((v, i) => { mbVals[a + i] = v; }));
    for (const td of $$('[data-mb]')) { const a = +td.dataset.mb; const v = mbVals[a]; td.textContent = v ?? '—'; const s = $(`[data-mbs="${a}"]`); s.textContent = v > 32767 ? v - 65536 : ''; }
    setTimeout(ler, 400);
  };
  ler();
}
function desenharMbsEstado(el) {
  const m = COM.modbus;
  el.innerHTML = '';
  el.append(h('div', { class: 'lin' }, h('span', { class: 'dot ' + (m.habilitado ? 'on' : '') }), h('b', null, m.habilitado ? `Ativo na porta ${m.porta}` : 'Desabilitado'), h('span', { class: 'mono' }, `· ${m.clientes.length} cliente(s) · ${m.totalReq} requisições`)),
    ...m.clientes.map(cl => h('div', { class: 'mono', style: { fontSize: '12.5px' } }, `● ${cl.id} — ${cl.req} req.`)),
    h('details', { open: mbsAberto, ontoggle: (ev) => { mbsAberto = ev.target.open; } }, h('summary', { style: { cursor: 'pointer', fontSize: '13px', marginTop: '6px' } }, 'Monitor de requisições'), h('div', { class: 'mono', style: { fontSize: '11.5px', maxHeight: '150px', overflowY: 'auto', background: '#f6f7f8', padding: '6px' } }, ...m.monitor.slice().reverse().map(x => h('div', null, `${new Date(x.t).toLocaleTimeString()} ${x.cli} UID ${x.uid} FC${String(x.fc).padStart(2, '0')} ${x.desc}`)))));
}

render();
