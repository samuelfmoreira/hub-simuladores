/**
 * INTERFACE — painel lateral, frontal 2D dos instrumentos (com ajuste local Z/S), tendência e rede.
 * A cena 3D fica em cena.js. Toda a lógica (física, 4–20 mA, Modbus) roda no servidor.
 */
import { ligarClpv } from './clpv/clpv.js';
let conectadoRede = false;
import { Cena } from './cena.js';
import { criarCanal } from './canal.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from './vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)
import { PASSOS } from './aula.js';

const socket = criarCanal();          // on()/emit() sobre SSE + POST
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmt = (v, c = 1) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(c).replace('.', ','));

let est = null;          // último estado recebido
let cfg = null;          // configuração de rede
let sel = 'LIT-101';     // instrumento selecionado
const TAGS = ['LIT-101', 'FIT-102', 'TIT-103', 'FY-104', 'FY-105'];

const chaveAnt = {};
const plaquetas = {};   // plaqueta de cada instrumento: fechada cobre os orifícios Z e S
const cena = new Cena($('#cena'), tag => selecionar(tag, true), acaoInstrumento);
cena.selecionado = sel;
cena.aoPainel = (nome, valor) => socket.emit('botao', { nome, valor });      // comandos apertados no painel 3D
// legenda do motor (os 28 itens do desenho): passar o mouse destaca o balão da peça
cena.aoCarregarMotor = pecas => {
  const ol = $('#legendaMotor');
  ol.innerHTML = pecas.sort((a, b) => a.numero - b.numero).map(p => `<li data-n="${p.numero}"><b>${String(p.numero).padStart(2, '0')}</b>${p.rotulo}</li>`).join('');
  ol.querySelectorAll('li').forEach(li => {
    const p = pecas.find(x => x.numero === Number(li.dataset.n));
    li.addEventListener('mouseenter', () => p.el.classList.add('sel')); li.addEventListener('mouseleave', () => p.el.classList.remove('sel'));
  });
};

// ============================================================ abas, vistas e painel
$$('.abas button').forEach(b => b.addEventListener('click', () => aba(b.dataset.aba)));
function aba(nome) {
  $$('.abas button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === nome));
  $$('.aba').forEach(a => a.classList.toggle('ativo', a.id === `aba-${nome}`));
}
$$('.vistas button[data-vista]').forEach(b => b.addEventListener('click', () => {
  $$('.vistas button[data-vista]').forEach(x => x.classList.toggle('ativo', x === b));
  vr.sairDoEspelho(); cena.vista(b.dataset.vista);
  $('#painelMotor').classList.toggle('oculto', b.dataset.vista !== 'motor');
  $('#viewport').classList.toggle('vista-motor', b.dataset.vista === 'motor');
}));
// motor em bancada: vista explodida, etiquetas e giro
$('#rgExplodir').addEventListener('input', e => { cena.explodirMotor(Number(e.target.value) / 100); $('#oExplodir').textContent = `${e.target.value} %`; });
$('#chkPecas').addEventListener('change', e => { cena.mostrarPecas = e.target.checked; });
$('#chkGirar').addEventListener('change', e => { cena.girarBancada = e.target.checked; });
// pintura da carcaça: as opções são as do código de pedido da Smar
const TINTAS = { azulSeg: ['#1d5fae', '#3b82d6', '#143f78'], ral5010: ['#0e4c8a', '#2a6fb5', '#082f57'], cinza: ['#85898b', '#b4b8ba', '#696e70'], bege: ['#cfc3a2', '#e6dcc0', '#9c916f'] };
function pintar(k) {
  const t = TINTAS[k] || TINTAS.cinza; cena.pintura(t[0]);
  const r = document.documentElement.style; r.setProperty('--tinta', t[0]); r.setProperty('--tinta-clara', t[1]); r.setProperty('--tinta-escura', t[2]);
  try { localStorage.setItem('smar4a20.pintura', k); } catch { /* sem armazenamento */ }
}
$('#selPintura').addEventListener('change', e => pintar(e.target.value));
try { const k = localStorage.getItem('smar4a20.pintura'); if (k && TINTAS[k]) { $('#selPintura').value = k; pintar(k); } } catch { /* sem armazenamento */ }

// Raio-X, qualidade da imagem, primeiros passos e atalhos
function raioX(v) { $('#chkRaioX').checked = v; cena.raioX(v); }
$('#chkRaioX').addEventListener('change', e => cena.raioX(e.target.checked));
$('#selImagem').addEventListener('change', e => { cena.definirImagem(e.target.value); try { localStorage.setItem('smar4a20.imagem', e.target.value); } catch { /* sem armazenamento */ } });
cena.aoAviso = txt => { $('#selImagem').value = 'leve'; log3(txt); };
try { const im = localStorage.getItem('smar4a20.imagem'); if (im) { $('#selImagem').value = im; cena.definirImagem(im); } } catch { /* sem armazenamento */ }
$('#btAjuda').addEventListener('click', () => $('#dlgPassos').showModal());
try { if (!localStorage.getItem('smar4a20.visto')) { $('#dlgPassos').showModal(); localStorage.setItem('smar4a20.visto', '1'); } } catch { /* sem armazenamento */ }
document.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key.toLowerCase(), vistas = $$('.vistas button[data-vista]');
  if (k === 'p') $('#app').classList.toggle('sem-painel');
  else if (k === 'h') $('#btLimpo').click();
  else if (k === 'r') $('#chkRotulos').click();
  else if (k === 't') $('#chkTendencia').click();
  else if (k === 'x') $('#chkRaioX').click();
  else if (k === '?') $('#dlgPassos').showModal();
  else if (k >= '1' && k <= '8' && vistas[Number(k) - 1]) vistas[Number(k) - 1].click();
});
$('#chkRotulos').addEventListener('change', e => cena.mostrarRotulos(e.target.checked));
$('#chkTendencia').addEventListener('change', e => $('#tendencia').classList.toggle('oculto', !e.target.checked));
$('#btPainel').addEventListener('click', () => $('#app').classList.toggle('sem-painel'));
$('#btLimpo').addEventListener('click', () => { const on = $('#viewport').classList.toggle('limpo'); $('#btLimpo').textContent = on ? 'Mostrar janelas' : 'Ocultar janelas'; });

// ============================================================ realidade virtual: janela do QR Code e espelho do óculos
let posesVR = [];
/** no espelho, a tela do PC acompanha também o que a pessoa ligou lá dentro (o texto do ponto traz o Raio-X e a plaqueta) */
function acompanharOculos() {
  if (!vr.espelhando() || !posesVR.length) return;
  const p = posesVR.find(x => x.id === $('#espQual').value) || posesVR[0], tag = (/[A-Z]{2,3}-\d{3}/.exec(p.ponto) || [])[0];
  cena.raioX(/· Raio-X/.test(p.ponto));
  if (tag && cena.inst[tag]) { const ab = /plaqueta aberta/.test(p.ponto); if (!!plaquetas[tag] !== ab && !(est?.inst[tag]?.chave)) { plaquetas[tag] = ab; cena.definirPlaqueta(tag, ab); } }
}
ligarClpv({ botao: $('#btClpv'), externoLigado: () => conectadoRede });      // S7-1200 virtual · Ladder (public/clpv/)
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'smar4a20PC' }), cena, chave: 'smar4a20', aoEspelhar: on => { if (on) setTimeout(acompanharOculos, 0); else { cena.raioX($('#chkRaioX').checked); $$('.vistas button[data-vista]').forEach(x => x.classList.remove('ativo')); } } }); ligarMesaVR();
socket.on('v', lista => { posesVR = lista; vr.poses(lista); acompanharOculos(); });
$('#vrInterage').addEventListener('change', e => socket.emit('set_vr', { interage: e.target.checked }));

// ============================================================ operação
$$('[data-botao]').forEach(b => {
  const nome = b.dataset.botao;
  const solta = () => { if (b.classList.contains('preso')) { b.classList.remove('preso'); socket.emit('botao', { nome, valor: false }); } };
  b.addEventListener('pointerdown', () => { b.classList.add('preso'); socket.emit('botao', { nome, valor: true }); });
  b.addEventListener('pointerup', solta); b.addEventListener('pointerleave', solta); b.addEventListener('pointercancel', solta);
});
$('#btEmergencia').addEventListener('click', e => { const v = !e.currentTarget.classList.contains('preso'); socket.emit('botao', { nome: 'EMERGENCIA', valor: v }); });
$('#btRapido').addEventListener('click', () => socket.emit('ajuste_rapido'));
$('#btFabrica').addEventListener('click', () => { if (confirm('Voltar TODOS os instrumentos ao padrão de fábrica?\n\nVocê vai precisar parametrizar faixa, função, sensor e fazer o auto setup dos posicionadores.')) socket.emit('padrao_fabrica'); });
$('#btReset').addEventListener('click', () => socket.emit('resetar'));

const faixa = (id, saida, chave, evento, sufixo, casas = 0) => {
  const r = $(id), o = $(saida);
  const mostra = () => { o.textContent = `${fmt(Number(r.value), casas)} ${sufixo}`; };
  r.addEventListener('input', () => { mostra(); socket.emit(evento, { [chave]: Number(r.value) }); });
  mostra();
  return { r, mostra };
};
const ctl = {
  consumo: faixa('#rgConsumo', '#oConsumo', 'consumo', 'processo', '%'),
  pRede: faixa('#rgRede', '#oRede', 'pRede', 'processo', 'bar', 1),
  tEntrada: faixa('#rgTin', '#oTin', 'tEntrada', 'processo', '°C'),
  spNivel: faixa('#rgSpNivel', '#oSpNivel', 'spNivel', 'clp_virtual', '%'),
  spTemp: faixa('#rgSpTemp', '#oSpTemp', 'spTemp', 'clp_virtual', '°C'),
};
function sincronizar(c, valor) { if (document.activeElement !== c.r && Number(c.r.value) !== valor) { c.r.value = valor; c.mostra(); } }
$$('#segAcel button').forEach(b => b.addEventListener('click', () => socket.emit('processo', { acel: Number(b.dataset.acel) })));

const LAMPS = [['LAMP_OPERACAO', 'Operação', '#22c55e'], ['LAMP_ALARME', 'Alarme', '#ef4444'], ['SIRENE', 'Sirene', '#ff8800'], ['BOMBA_B101', 'B-101', '#3b82f6'], ['AGITADOR_M101', 'M-101', '#3b82f6']];
$('#lampadas').innerHTML = LAMPS.map(([n, r, c]) => `<div data-lamp="${n}" style="--c:${c}"><i></i>${r}</div>`).join('');

// ============================================================ frontal 2D do instrumento
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', O: 'abcdef', F: 'aefg', L: 'def', ' ': '' };
function digito7(x, y, i) {
  const w = 22, h = 40, t = 4, m = y + h / 2;
  const p = {
    a: [[x + 2, y], [x + w - 2, y], [x + w - 5, y + t], [x + 5, y + t]],
    b: [[x + w, y + 2], [x + w, m - 1], [x + w - t, m - 3], [x + w - t, y + 5]],
    c: [[x + w, m + 1], [x + w, y + h - 2], [x + w - t, y + h - 5], [x + w - t, m + 3]],
    d: [[x + 2, y + h], [x + w - 2, y + h], [x + w - 5, y + h - t], [x + 5, y + h - t]],
    e: [[x, m + 1], [x, y + h - 2], [x + t, y + h - 5], [x + t, m + 3]],
    f: [[x, y + 2], [x, m - 1], [x + t, m - 3], [x + t, y + 5]],
    g: [[x + 3, m], [x + 6, m - 2], [x + w - 6, m - 2], [x + w - 3, m], [x + w - 6, m + 2], [x + 6, m + 2]],
  };
  return Object.entries(p).map(([s, pts]) => `<polygon data-d="${i}${s}" points="${pts.map(q => q.join(',')).join(' ')}"/>`).join('')
    + `<polygon data-d="${i}p" points="${x + w + 1},${y + h - 4} ${x + w + 5},${y + h - 4} ${x + w + 5},${y + h} ${x + w + 1},${y + h}"/>`;
}
function svgFrontal(tipo) {
  const base = {
    LD301: `<rect x="140" y="272" width="100" height="22" rx="4" fill="url(#gAzul)"/><rect x="160" y="294" width="60" height="42" fill="#c9ccca"/><rect x="181" y="294" width="18" height="42" fill="#f1f2f0"/>
            ${[118, 222].map(x => `<rect x="${x}" y="290" width="40" height="46" rx="5" fill="#9b9a95" stroke="#5f605c"/><circle cx="${x + 20}" cy="318" r="7" fill="#1c1e1f"/>`).join('')}${[298, 326].map(y => `<rect x="106" y="${y}" width="168" height="5" fill="#c9cbca"/>${[104, 266].map(x => `<rect x="${x}" y="${y - 4}" width="10" height="13" rx="1.5" fill="#d9dbda" stroke="#7b7e7d"/>`).join('')}`).join('')}`,
    TT301: `<rect x="140" y="272" width="100" height="22" rx="4" fill="url(#gAzul)"/><rect x="177" y="294" width="26" height="42" fill="#c9ced4"/><rect x="169" y="302" width="42" height="12" fill="#aab0b6"/><rect x="172" y="318" width="36" height="9" fill="#aab0b6"/>`,
    FY301: `<rect x="112" y="274" width="156" height="62" rx="8" fill="url(#gAzul)"/><line x1="112" x2="268" y1="282" y2="282" stroke="#0005"/>${[150, 230].map(x => `<circle cx="${x}" cy="308" r="22" fill="#e9edf0" stroke="#8b9299" stroke-width="4"/>`).join('')}
            <line x1="150" y1="308" x2="162" y2="296" stroke="#14171a" stroke-width="2" id="pontIn"/><line x1="230" y1="308" x2="222" y2="296" stroke="#14171a" stroke-width="2" id="pontOut"/>`,
  }[tipo];
  return `<svg viewBox="0 -46 380 382" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="gAzul" cx="35%" cy="30%" r="90%"><stop offset="0" style="stop-color:var(--tinta-clara,#b4b8ba)"/><stop offset="1" style="stop-color:var(--tinta-escura,#696e70)"/></radialGradient>
    <linearGradient id="gAco" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e3e7eb"/><stop offset="1" stop-color="#9aa2ab"/></linearGradient>
  </defs>
  ${base}
  <rect x="44" y="140" width="34" height="50" rx="5" fill="url(#gAzul)"/><rect x="302" y="140" width="34" height="50" rx="5" fill="url(#gAzul)"/>
  ${Array.from({ length: 24 }, (_, i) => { const a = (i + 0.5) / 24 * Math.PI * 2; return `<rect x="${190 + Math.cos(a) * 118 - 5}" y="${165 + Math.sin(a) * 118 - 9}" width="10" height="18" rx="3" style="fill:var(--tinta-escura,#696e70)" transform="rotate(${a * 180 / Math.PI} ${190 + Math.cos(a) * 118} ${165 + Math.sin(a) * 118})"/>`; }).join('')}
  <circle cx="190" cy="165" r="119" fill="url(#gAzul)"/><circle cx="190" cy="165" r="112" fill="none" stroke="#0003" stroke-width="1.5"/>
  <path id="avCima" d="M 97 165 A 93 93 0 0 1 283 165" fill="none"/><path id="avBaixo" d="M 89 165 A 101 101 0 0 0 291 165" fill="none"/>
  <text style="font:700 9.6px Arial;letter-spacing:.6px" fill="#fff8" transform="translate(.8 .8)"><textPath href="#avCima" startOffset="50%" text-anchor="middle">CAUTION - IN EXPLOSIVE ATMOSPHERE</textPath></text><text style="font:700 9.6px Arial;letter-spacing:.6px" fill="#0009"><textPath href="#avCima" startOffset="50%" text-anchor="middle">CAUTION - IN EXPLOSIVE ATMOSPHERE</textPath></text>
  <text style="font:700 9.6px Arial;letter-spacing:.6px" fill="#0009"><textPath href="#avBaixo" startOffset="50%" text-anchor="middle">CUIDADO - EM ATMOSFERA EXPLOSIVA</textPath></text>
  ${[79, 278].map(x => `<rect x="${x - 8}" y="153" width="27" height="24" rx="4" style="fill:var(--tinta-clara,#b4b8ba)" stroke="#0005"/>`).join('')}
  <circle cx="190" cy="165" r="86" style="fill:var(--tinta-escura,#696e70)"/><circle cx="190" cy="165" r="81" fill="#0e1114"/>
  <rect x="120" y="16" width="140" height="34" rx="4" style="fill:var(--tinta,#85898b)" stroke="#0008"/>
  ${[['Z', 148], ['S', 232]].map(([c, x]) => `<g class="furo" data-chave="${c}"><circle cx="${x}" cy="33" r="15" fill="transparent"/><circle class="aro" cx="${x}" cy="33" r="9" fill="#0d1013" stroke="#c9ced4" stroke-width="2.5"/>
    <text x="${x}" y="10" text-anchor="middle" style="font:700 12px sans-serif" fill="#dfe6ee">${c}</text></g>`).join('')}
  <g id="plaq"><rect x="120" y="16" width="140" height="34" rx="4" fill="url(#gAco)" stroke="#6d757e"/>
    <circle cx="127" cy="33" r="3.5" fill="#59626c"/><text x="194" y="38" text-anchor="middle" style="font:700 13px sans-serif" fill="#2a3138">${tipo} · plaqueta</text></g>
  ${[['Z', 148], ['S', 232]].map(([c, x]) => `<g class="chave-mag" data-de="${c}" visibility="hidden"><rect x="${x - 3}" y="-44" width="6" height="26" fill="#c9ced4"/><rect x="${x - 7}" y="-20" width="14" height="52" rx="4" fill="#17191b" stroke="#5b6166"/></g>`).join('')}
  <g id="lcd">
    <circle class="vidro" cx="190" cy="165" r="76" fill="#a3ac94"/>
    <text id="lcdFix" x="150" y="118" style="font:700 10px sans-serif" fill="#141a12"></text>
    <text id="lcdSeta" x="232" y="119" text-anchor="end" style="font:700 13px sans-serif" fill="#141a12"></text>
    <g class="seg7">${[0, 1, 2, 3, 4].map(i => digito7(124 + i * 28, 130, i)).join('')}</g>
    <text id="lcdAlfa" x="190" y="207" text-anchor="middle" style="font:700 21px ui-monospace,Consolas,monospace;letter-spacing:2px" fill="#141a12"></text>
  </g>
  <text id="frontalTag" x="372" y="-30" text-anchor="end" style="font:600 12px ui-monospace,Consolas,monospace" fill="#8fa3b8"></text>
</svg>`;
}
let frontalTipo = '';
function desenharFrontal(i) {
  const el = $('#frontal');
  if (frontalTipo !== i.tipo) { el.innerHTML = svgFrontal(i.tipo); frontalTipo = i.tipo; ligarFuros(); }
  const lcd = i.lcd;
  el.querySelector('#lcd').classList.toggle('lcd-off', !!lcd.apagado);
  el.querySelector('#lcd .vidro').setAttribute('fill', lcd.apagado ? '#565d53' : '#a3ac94');
  // dígitos de 7 segmentos (alinhados à direita)
  const cel = [];
  for (const ch of String(lcd.num || '')) { if (ch === '.' && cel.length) cel[cel.length - 1].p = true; else cel.push({ ch }); }
  while (cel.length < 5) cel.unshift({ ch: ' ' });
  cel.slice(-5).forEach((c, k) => {
    const on = SEG[c.ch] ?? '';
    for (const s of 'abcdefg') el.querySelector(`[data-d="${k}${s}"]`).classList.toggle('on', on.includes(s));
    el.querySelector(`[data-d="${k}p"]`).classList.toggle('on', !!c.p);
  });
  el.querySelector('#lcdAlfa').textContent = lcd.alfa || '';
  el.querySelector('#lcdFix').textContent = lcd.fix ? 'Fix' : lcd.man ? 'MAN' : lcd.menu ? 'LOC' : '';
  el.querySelector('#lcdSeta').textContent = lcd.seta === 'cima' ? '▲' : lcd.seta === 'baixo' ? '▼' : '';
  el.querySelector('#frontalTag').textContent = i.tag;
  el.querySelector('#plaq').classList.toggle('aberta', !!plaquetas[i.tag]);
  el.querySelectorAll('.chave-mag').forEach(m => m.setAttribute('visibility', plaquetas[i.tag] && i.chave === m.dataset.de ? 'visible' : 'hidden'));
  const modo = { completo: 'Ajuste local COMPLETO: Z percorre o menu, S atua.', simples: 'Ajuste local SIMPLES (jumper de fábrica): Z por 2 s = zero, S por 2 s = span, com referência.', desabilitado: 'Ajuste local DESABILITADO pelo jumper.', protegido: 'PROTEÇÃO DE ESCRITA ligada no jumper.' }[i.modoLocal] || '';
  $('#dicaChave').innerHTML = !plaquetas[i.tag] ? 'Clique na <b>plaqueta</b> para girá-la e descobrir os orifícios <b>Z</b> e <b>S</b>.'
    : `${i.chave ? `Chave magnética em <b>${i.chave}</b>: clique nela para retirar.` : 'Clique em <b>Z</b> ou <b>S</b> para colocar a chave magnética (ela fica no orifício).'}<br>${modo}`;
  if (i.tipo === 'FY301') {                                   // ponteiros dos manômetros: ar de alimentação e saída para o atuador
    const ar = i.falha === 'ar' ? -120 : 40, out = -120 + (i.falha === 'ar' ? 0 : i.pos * 1.6);
    el.querySelector('#pontIn').setAttribute('transform', `rotate(${ar - 45} 150 308)`);
    el.querySelector('#pontOut').setAttribute('transform', `rotate(${out + 35} 230 308)`);
  }
}
// Operação como no instrumento: girar a plaqueta, COLOCAR a chave magnética no orifício (ela fica lá) e retirar.
function alternarPlaqueta(tag) {
  plaquetas[tag] = !plaquetas[tag];
  cena.definirPlaqueta(tag, plaquetas[tag]);
  if (!plaquetas[tag] && est?.inst[tag]?.chave) socket.emit('chave', { tag, chave: null });     // fechar a plaqueta tira a chave
}
function colocarChave(tag, chave) {
  if (!plaquetas[tag]) return;
  socket.emit('chave', { tag, chave: est?.inst[tag]?.chave === chave ? null : chave });
}
/** ações vindas do clique no instrumento 3D */
function acaoInstrumento(tag, acao) {
  if (acao.tipo === 'plaqueta') alternarPlaqueta(tag);
  else if (acao.tipo === 'furo') colocarChave(tag, acao.chave);
  else if (acao.tipo === 'chave') socket.emit('chave', { tag, chave: null });
  else if (acao.tipo === 'tampa') { mm3d = true; aplicarMm3d(); }                // clicar na tampa traseira: abre e traz o multímetro
}
function ligarFuros() {
  $('#frontal #plaq').addEventListener('click', () => alternarPlaqueta(sel));
  $$('#frontal .furo').forEach(f => f.addEventListener('click', () => colocarChave(sel, f.dataset.chave)));
  $$('#frontal .chave-mag').forEach(m => m.addEventListener('click', () => socket.emit('chave', { tag: sel, chave: null })));
}

// ============================================================ instrumento selecionado
$('#pilulas').innerHTML = TAGS.map(t => `<button data-tag="${t}">${t}<small></small></button>`).join('');
$$('#pilulas button').forEach(b => b.addEventListener('click', () => selecionar(b.dataset.tag, true)));

function log3(txt) { const d = $('#dicaInst'); d.textContent = txt; d.classList.remove('oculto'); clearTimeout(log3.t); log3.t = setTimeout(() => d.classList.add('oculto'), 3500); }
function selecionar(tag, moverCamera) {
  sel = tag; cena.selecionado = tag; formTag = '';
  aba('instrumentos');
  if (moverCamera) { vr.sairDoEspelho(); cena.vista(tag); $$('.vistas button[data-vista]').forEach(x => x.classList.remove('ativo')); $('#painelMotor').classList.add('oculto'); $('#viewport').classList.remove('vista-motor'); }
  log3('No 3D: clique na plaqueta para girá-la, depois em Z ou S para colocar a chave magnética. Clique na tampa de trás para medir com o multímetro.');
  if (est) atualizarInstrumento();
  if (mm3d) aplicarMm3d();
}

const campo = (rot, c, html) => `<label>${rot}${html.replace(/^<(input|select)/, `<$1 data-campo="${c}"`)}</label>`;
const opcoes = (lista, rot = x => x) => lista.map(o => `<option value="${o}">${rot(o)}</option>`).join('');
const selSimul = `<select>${opcoes(['', 4, 8, 12, 16, 20], v => (v === '' ? 'Desligado' : `${v} mA fixo`))}</select>`;
let formTag = '';
function montarForm(i) {
  let h = '';
  if (i.tipo === 'LD301') {
    h = campo('Unidade', 'unidade', `<select>${opcoes(i.unidades)}</select>`)
      + campo('Função de saída', 'func', `<select>${opcoes(i.funcoes, f => ({ LINEAR: 'LINEAR', SQR: 'SQR (raiz quadrada)', SQR3: 'SQR3', SQR5: 'SQR5' }[f]))}</select>`)
      + campo('LRV · 4 mA', 'lrv', '<input type="number" step="any">') + campo('URV · 20 mA', 'urv', '<input type="number" step="any">')
      + campo('DAMP (s)', 'damp', '<input type="number" step="0.1" min="0" max="128">')
      + campo('Alarme de falha', 'falhaAlta', '<select><option value="0">Baixa · 3,6 mA</option><option value="1">Alta · 21,0 mA</option></select>')
      + campo('LCD_1', 'lcd1', `<select>${opcoes(i.vars)}</select>`) + campo('LCD_2', 'lcd2', `<select>${opcoes([...i.vars, 'NONE'])}</select>`)
      + campo('Jumper · ajuste local', 'ajusteLocal', '<select><option value="simples">Simples (zero e span)</option><option value="completo">Completo (árvore de menus)</option><option value="desabilitado">Desabilitado</option></select>')
      + campo('Jumper · proteção de escrita', 'protecaoEscrita', '<select><option value="0">Desligada</option><option value="1">Ligada</option></select>')
      + campo('Teste de malha (SIMUL)', 'simul', selSimul).replace('<label>', '<label class="larg">')
      + `<div class="acoes"><button class="bt" data-acao="zero">ZERO c/ referência</button><button class="bt" data-acao="span">SPAN c/ referência</button><button class="bt" data-acao="ztrim">ZTRIM</button></div>`;
  } else if (i.tipo === 'TT301') {
    h = campo('Unidade', 'unidade', `<select>${opcoes(i.unidades)}</select>`)
      + campo('Sensor Pt100', 'fios', '<select><option value="2">2 fios</option><option value="3">3 fios</option><option value="4">4 fios</option></select>')
      + campo('LRV · 4 mA', 'lrv', '<input type="number" step="any">') + campo('URV · 20 mA', 'urv', '<input type="number" step="any">')
      + campo('DAMP (s)', 'damp', '<input type="number" step="0.1" min="0" max="32">')
      + campo('Burnout', 'falhaAlta', '<select><option value="1">Alto · 21,0 mA</option><option value="0">Baixo · 3,6 mA</option></select>')
      + campo('LCD_1', 'lcd1', `<select>${opcoes(i.vars)}</select>`) + campo('LCD_2', 'lcd2', `<select>${opcoes([...i.vars, 'NONE'])}</select>`)
      + campo('Jumper · ajuste local', 'ajusteLocal', '<select><option value="simples">Simples (zero e span)</option><option value="completo">Completo (árvore de menus)</option><option value="desabilitado">Desabilitado</option></select>')
      + campo('Jumper · proteção de escrita', 'protecaoEscrita', '<select><option value="0">Desligada</option><option value="1">Ligada</option></select>')
      + campo('Teste de malha (SIMUL)', 'simul', selSimul).replace('<label>', '<label class="larg">');
  } else {
    h = campo('MODE', 'modo', '<select><option>Auto</option><option>Man</option></select>')
      + campo('SP % (em Man)', 'spMan', '<input type="number" step="1" min="0" max="100">')
      + campo('CHAR · caracterização', 'char', '<select><option value="Lin">Lin · linear</option><option value="EP50">EP50 · igual porcentagem</option><option value="HY">HY · abertura rápida</option></select>')
      + campo('AIR_T · ação do ar', 'arAbre', '<select><option value="1">Ar abre (falha fecha)</option><option value="0">Ar fecha (falha abre)</option></select>')
      + campo('TIME (s)', 'time', '<input type="number" step="1" min="1" max="60">') + campo('KP', 'kp', '<input type="number" step="0.5" min="0.5" max="45">')
      + campo('TR (min/rep)', 'tr', '<input type="number" step="0.1" min="0" max="999">')
      + `<div class="acoes"><button class="bt" data-acao="setup">SETUP · auto setup do curso</button><span class="dica" id="setupInfo"></span></div>`;
  }
  const f = $('#instForm'); f.innerHTML = h;
  f.querySelectorAll('[data-campo]').forEach(el => el.addEventListener('change', () => {
    let v = el.value;
    if (['falhaAlta', 'arAbre', 'protecaoEscrita'].includes(el.dataset.campo)) v = v === '1';
    if (el.dataset.campo === 'simul' && v === '') v = null;
    socket.emit('config_inst', { tag: sel, campo: el.dataset.campo, valor: v }, r => {
      el.style.outline = r.ok ? '' : '2px solid #ef4444';
      if (!r.ok) { el.title = `Recusado pelo instrumento: ${r.erro}`; log3(`${sel}: alteração recusada (${r.erro === 'PROT' ? 'proteção de escrita ligada' : r.erro}).`); setTimeout(() => { el.style.outline = ''; el.blur(); }, 1500); } else el.blur();
    });
  }));
  f.querySelectorAll('[data-acao]').forEach(b => b.addEventListener('click', () => socket.emit('config_inst', { tag: sel, campo: b.dataset.acao, valor: 1 }, r => { if (!r.ok) alert(`Recusado pelo instrumento: ${r.erro}`); })));
  $('#instFalhas').innerHTML = i.falhas.map(([k, r]) => `<button class="bt" data-falha="${k}">${r}</button>`).join('');
  $$('#instFalhas button').forEach(b => b.addEventListener('click', () => socket.emit('falha', { tag: sel, tipo: est.inst[sel].falha === b.dataset.falha ? null : b.dataset.falha })));
  formTag = i.tag;
}
function preencherForm(i) {
  const c = i.cfg, f = i.fator || 1;
  const v = {
    ...c, falhaAlta: c.falhaAlta ? '1' : '0', arAbre: c.arAbre ? '1' : '0', protecaoEscrita: c.protecaoEscrita ? '1' : '0', simul: i.simul ?? '',
    lrv: i.tipo === 'LD301' ? +(c.lrv * f).toPrecision(6) : i.cfgExib ? +i.cfgExib.lrv.toFixed(2) : c.lrv,
    urv: i.tipo === 'LD301' ? +(c.urv * f).toPrecision(6) : i.cfgExib ? +i.cfgExib.urv.toFixed(2) : c.urv,
  };
  $$('#instForm [data-campo]').forEach(el => { if (document.activeElement !== el && v[el.dataset.campo] !== undefined) el.value = v[el.dataset.campo]; });
  $$('#instFalhas button').forEach(b => b.classList.toggle('ativo', i.falha === b.dataset.falha));
  const si = $('#setupInfo'); if (si) si.textContent = i.emSetup ? 'em andamento…' : c.setupFeito ? 'curso calibrado' : 'curso NÃO calibrado';
}
const posMa = mA => (mA <= 3.6 ? mA / 3.6 * 10 : mA <= 4 ? 10 + (mA - 3.6) / 0.4 * 2 : mA <= 20 ? 12 + (mA - 4) / 16 * 80 : mA <= 21 ? 92 + (mA - 20) * 3 : 95 + Math.min(mA - 21, 1) * 5);

// ---- multímetro: o que se mede nos bornes do instrumento selecionado
let mmModo = 'mA', mmTipo = '', mm3d = false;
/** Liga o multímetro 3D no instrumento selecionado: abre a tampa traseira e leva as pontas aos bornes do modo escolhido. */
function aplicarMm3d() {
  cena.multimetro3d(mm3d, sel, mmModo);
  $('#btMm3d').classList.toggle('ativo', mm3d); $('#btMm3d').textContent = mm3d ? 'Guardar o multímetro' : 'Medir no 3D';
  if (mm3d) { $$('.vistas button[data-vista]').forEach(x => x.classList.toggle('ativo', x.dataset.vista === 'painel' && !['mA', 'V'].includes(mmModo))); $('#painelMotor').classList.add('oculto'); $('#viewport').classList.remove('vista-motor'); }
}
$('#btMm3d').addEventListener('click', () => { mm3d = !mm3d; aplicarMm3d(); if (!mm3d) cena.vista(sel); });
cena.aoMultimetro = () => { const bs = $$('#mmSel button'), k = bs.findIndex(b => b.classList.contains('ativo')); bs[(k + 1) % bs.length].click(); };   // clique no seletor do multímetro 3D
function multimetro(i) {
  const fy = i.tipo === 'FY301';
  if (mmTipo !== i.tipo) {
    mmTipo = i.tipo; mmModo = 'mA';
    $('#mmSel').innerHTML = (fy ? [['mA', 'mA · bornes TEST'], ['V', 'V · bornes + −'], ['ZT', 'V · retorno ZT 250 Ω']] : [['mA', 'mA · bornes TEST'], ['V', 'V · bornes + −'], ['R', 'V · carga 250 Ω']])
      .map(([k, r]) => `<button data-mm="${k}" class="${k === 'mA' ? 'ativo' : ''}">${r}</button>`).join('');
    $$('#mmSel button').forEach(b => b.addEventListener('click', () => { mmModo = b.dataset.mm; $$('#mmSel button').forEach(x => x.classList.toggle('ativo', x === b)); if (mm3d) aplicarMm3d(); }));
    if (mm3d) aplicarMm3d();
  }
  const m = i.malha, v = { mA: [i.mA, 'mA', 2], V: [m.vBornes, 'V', 2], R: [m.vCarga, 'V', 3], ZT: [i.fb * 0.25, 'V', 3] }[mmModo];
  cena.leituraMM(v[0].toFixed(v[2]), v[1]);
  $('#mmValor').textContent = v[0].toFixed(v[2]); $('#mmUn').textContent = v[1];
  $('#mmDica').textContent = fy
    ? { mA: 'Corrente que o CLP manda. O FY301 é alimentado por ela: precisa de 3,8 mA.', V: 'Queda no posicionador: impedância equivalente de 550 Ω (11 V a 20 mA). O cartão do CLP precisa conseguir essa tensão.', ZT: 'Retorno de posição medido nas tomadas do painel: 1 V = fechada, 5 V = aberta.' }[mmModo]
    : { mA: 'Os bornes TEST medem a corrente sem abrir a malha.', V: `Fonte de ${m.vFonte} Vcc menos a queda na carga. O transmissor precisa de pelo menos 12 V nos bornes.${i.limitado ? ' AGORA NÃO TEM: a corrente está limitada.' : ''}`, R: 'No resistor de 250 Ω do cartão, pelas tomadas de medição do painel: 1 a 5 V correspondem a 4 a 20 mA.' }[mmModo];
}

function atualizarInstrumento() {
  const i = est.inst[sel];
  multimetro(i);
  if (formTag !== sel) montarForm(i);
  desenharFrontal(i);
  preencherForm(i);
  $('#instTitulo').textContent = `${i.tag} · ${i.modelo}`;
  $('#instDesc').textContent = i.desc;
  $('#malhaCursor').style.left = `${posMa(i.mA)}%`;
  const k = TAGS.indexOf(sel);
  let linhas;
  if (i.tipo === 'FY301') {
    const n = k - 3;
    linhas = [['Corrente recebida', `${fmt(i.mA, 2)} mA`], ['Registro lido', est.aoReg[n]], ['Setpoint', `${fmt(i.sp)} %`], ['Posição da haste', `${fmt(i.pos)} %`],
      ['Retorno ZT', `${fmt(i.fb, 2)} mA`], ['Estado', !i.ligado ? 'SEM SINAL (< 3,8 mA)' : i.emSetup ? 'AUTO SETUP' : i.falha === 'ar' ? 'SEM AR' : i.cfg.modo]];
  } else {
    const un = i.tipo === 'LD301' ? i.cfg.unidade : i.cfg.unidade;
    const pv = i.tipo === 'LD301' ? i.pv * i.fator : i.pv;
    linhas = [[i.tipo === 'LD301' ? 'Pressão medida' : 'Temperatura medida', `${fmt(pv, i.tipo === 'LD301' ? 1 : 2)} ${un}`], ['% da faixa', `${fmt(i.pct)} %`],
      ['Saída', `${fmt(i.out)} %`], ['Corrente', `${fmt(i.mA, 2)} mA`], ['Registro → CLP', est.aiReg[k]],
      ['Diagnóstico', !i.ligado ? 'SEM CORRENTE' : i.limitado ? 'LIMITADO PELA FONTE' : i.sfail ? 'FALHA (NE43)' : i.simul != null ? 'CORRENTE FIXA' : i.sat ? 'SATURADO' : 'normal']];
    if (i.pvUser) linhas.splice(2, 0, ['Vazão indicada', `${fmt(i.out / 100 * i.pvUser.max, 2)} ${i.pvUser.un}`]);
  }
  $('#instValores').innerHTML = linhas.map(([r, v]) => `<div>${r}<b>${v}</b></div>`).join('');
}

// ============================================================ malhas
function atualizarMalhas() {
  const tipoAo = cfg.aoTipo === 'holding' ? 'HR' : 'IR';
  $('#capAi').textContent = `FC16 · holding ${cfg.aiBase}…${cfg.aiBase + 4}`;
  $('#capAo').textContent = `${cfg.aoTipo === 'holding' ? 'FC3 · holding' : 'FC4 · input'} ${cfg.aoBase}…${cfg.aoBase + 1}`;
  const desc = { 'LIT-101': 'Nível', 'FIT-102': 'Vazão', 'TIT-103': 'Temperatura', 'ZT-104': 'Posição LV-104', 'ZT-105': 'Posição TV-105', 'FY-104': 'Válvula de água', 'FY-105': 'Válvula de vapor' };
  const lin = (tag, end, mA, reg) => `<tr class="${mA <= 3.65 || mA >= 20.95 ? 'falha' : ''}"><td>${end}</td><td>${tag}</td><td>${desc[tag]}</td><td class="num">${fmt(mA, 2)} mA</td><td class="num">${reg}</td></tr>`;
  const cab = '<tr><th>End.</th><th>TAG</th><th>Sinal</th><th>Corrente</th><th>Registro</th></tr>';
  $('#tabAi').innerHTML = cab + cfg.sinais.AI.map((t, k) => lin(t, `HR ${cfg.aiBase + k}`, est.aiMa[k], est.aiReg[k])).join('');
  $('#tabAo').innerHTML = cab + cfg.sinais.AO.map((t, k) => lin(t, `${tipoAo} ${cfg.aoBase + k}`, est.aoMa[k], est.aoReg[k])).join('');
  const bit = (n, end, v) => `<tr><td>${end}</td><td>${n}</td><td class="num"><span class="led ${v ? 'on' : ''}"></span></td></tr>`;
  $('#tabDi').innerHTML = '<tr><th>End.</th><th>Máquina → CLP (FC15)</th><th></th></tr>' + cfg.sinais.DI.map((n, k) => bit(n, `Coil ${cfg.coilBase + k}`, est.di[n])).join('');
  $('#tabDo').innerHTML = `<tr><th>End.</th><th>CLP → máquina (${cfg.bitTipo === 'coil' ? 'FC1' : 'FC2'})</th><th></th></tr>` + cfg.sinais.DO.map((n, k) => bit(n, `${cfg.bitTipo === 'coil' ? 'Coil' : 'DI'} ${cfg.bitBase + k}`, est.do[n])).join('');
}
function formula() {
  const fs = { c27648: 27648, c30000: 30000, c32767: 32767, c4095: 4095 }[cfg.formato];
  $('#formula').textContent = !fs
    ? `(* ENTRADA: o registro traz µA *)
mA    := INT_TO_REAL(reg) / 1000.0;
nivel := (mA - 4.0) / 16.0 * 100.0;
temp  := (mA - 4.0) / 16.0 * 100.0;
(* NAMUR NE43: falha de malha *)
falha := (mA <= 3.6) OR (mA >= 21.0);

(* SAÍDA: 0…100 % → 4000…20000 µA *)
reg_FY := REAL_TO_INT(4000.0 + saida * 160.0);`
    : `(* ENTRADA: 4 mA = 0 · 20 mA = ${fs} *)
nivel := INT_TO_REAL(reg) / ${fs}.0 * 100.0;
temp  := INT_TO_REAL(reg) / ${fs}.0 * 100.0;
(* NAMUR NE43: 3,6 mA e 21 mA *)
falha := (reg <= ${Math.round(-0.025 * fs)}) OR (reg >= ${Math.round(1.0625 * fs)});

(* SAÍDA: 0…100 % → 0…${fs} *)
reg_FY := REAL_TO_INT(saida / 100.0 * ${fs}.0);`;
}

// ============================================================ aula guiada
let passoAula = -1;
const ctxAula = { emit: (ev, d) => socket.emit(ev, d), selecionar: tag => selecionar(tag, true), vista: nome => $(`.vistas button[data-vista="${nome}"]`).click(), raioX, aba };
function irAula(n) {
  if (passoAula >= 0) PASSOS[passoAula].sair?.(ctxAula);
  passoAula = Math.min(Math.max(n, 0), PASSOS.length - 1);
  const p = PASSOS[passoAula];
  p.preparar(ctxAula);
  $('#aulaTitulo').textContent = p.titulo; $('#aulaTexto').textContent = p.texto; $('#aulaPergunta').textContent = p.pergunta; $('#aulaResposta').textContent = '';
  $('#aulaConta').textContent = `${passoAula + 1} de ${PASSOS.length}`;
  $('#aulaOpcoes').innerHTML = p.opcoes.map((o, k) => `<button data-k="${k}">${o}</button>`).join('');
  $$('#aulaOpcoes button').forEach(b => b.addEventListener('click', () => {
    const certo = Number(b.dataset.k) === p.certa;
    b.classList.add(certo ? 'certa' : 'errada');
    $('#aulaResposta').textContent = certo ? `Certo. ${p.porque}` : 'Ainda não. Observe a cena e tente de novo.';
  }));
}
$('#aulaAnterior').addEventListener('click', () => irAula(passoAula - 1));
$('#aulaProximo').addEventListener('click', () => irAula(passoAula + 1));
$('[data-aba="aula"]').addEventListener('click', () => { if (passoAula < 0) irAula(0); });

// ============================================================ tendência
const hist = [];
setInterval(() => {
  if (!est) return;
  hist.push([est.planta.h / 2.5 * 100, est.planta.T, est.planta.qin / 20 * 100, est.inst['FY-104'].pos, est.inst['FY-105'].pos]);
  if (hist.length > 260) hist.shift();
  const cv = $('#cvTendencia'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.clearRect(0, 0, W, H);
  c.strokeStyle = '#333c46'; c.lineWidth = 1; c.fillStyle = '#7d8a97'; c.font = '10px monospace';
  for (const y of [0, 25, 50, 75, 100]) { const py = H - 4 - y / 100 * (H - 12); c.beginPath(); c.moveTo(26, py); c.lineTo(W, py); c.stroke(); c.fillText(String(y), 2, py + 3); }
  ['#4aa8ff', '#ff9a3c', '#7ce0a3', '#c9d1d9', '#ff6b6b'].forEach((cor, s) => {
    c.strokeStyle = cor; c.lineWidth = s < 3 ? 2 : 1.2; c.setLineDash(s < 3 ? [] : [5, 4]); c.beginPath();
    hist.forEach((p, k) => { const x = 26 + k / 259 * (W - 28), y = H - 4 - Math.min(Math.max(p[s], 0), 100) / 100 * (H - 12); k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  });
  c.setLineDash([]);
}, 500);

// ============================================================ rede
$('#btConectar').addEventListener('click', () => socket.emit('connect_plc', { ip: $('#inIp').value, port: Number($('#inPorta').value) }));
$('#btDesconectar').addEventListener('click', () => socket.emit('disconnect_plc'));
$('#chkSim').addEventListener('change', e => socket.emit('set_simulacao', e.target.checked));
$('#btClpTeste').addEventListener('click', () => socket.emit('clp_teste', { ligar: !cfg?.clpTeste }));
$('#btAplicarRede').addEventListener('click', () => {
  socket.emit('set_rede', {
    formato: $('#selFormato').value, unitId: $('#inUnit').value, pollingRate: $('#inPolling').value, coilBase: $('#inCoilBase').value,
    bitTipo: $('#selBitTipo').value, bitBase: $('#inBitBase').value, aiBase: $('#inAiBase').value, aoTipo: $('#selAoTipo').value, aoBase: $('#inAoBase').value,
  }, r => { $('#redeErro').textContent = r.ok ? '' : r.erros.join(' '); });
});
socket.on('config_update', c => {
  cfg = c;
  $('#selFormato').innerHTML = Object.entries(c.formatos).map(([k, r]) => `<option value="${k}">${r}</option>`).join('');
  const v = { '#selFormato': c.formato, '#inUnit': c.unitId, '#inPolling': c.pollingRate, '#inCoilBase': c.coilBase, '#selBitTipo': c.bitTipo, '#inBitBase': c.bitBase, '#inAiBase': c.aiBase, '#selAoTipo': c.aoTipo, '#inAoBase': c.aoBase, '#inIp': c.ip, '#inPorta': c.port };
  for (const [s, x] of Object.entries(v)) $(s).value = x;
  $('#chkSim').checked = c.simulacao; $('#vrInterage').checked = c.vrInterage !== false;
  $('#btClpTeste').textContent = c.clpTeste ? `Desligar o CLP de teste interno (${c.clpTeste.host}:${c.clpTeste.porta})` : 'CLP de teste interno';
  $('#btClpTeste').classList.toggle('ativo', !!c.clpTeste);
  formula();
});
socket.on('log', linha => {
  const l = $('#log'), d = document.createElement('div'); d.textContent = linha; l.appendChild(d);
  while (l.children.length > 150) l.firstChild.remove();
  l.scrollTop = l.scrollHeight;
});
socket.on('disconnect', () => { $('#chipConexao').textContent = 'Servidor do simulador fora do ar'; $('#chipConexao').className = 'chip erro'; });

// ============================================================ estado (10 Hz)
socket.on('estado', e => {
  est = e;
  cena.atualizar(e);
  for (const [tag, i] of Object.entries(e.inst)) { const c = i.chave || ''; if (c && !chaveAnt[tag] && !plaquetas[tag]) { plaquetas[tag] = true; cena.definirPlaqueta(tag, true); } chaveAnt[tag] = c; }   // chave que ACABOU de ser posta pelo óculos: a plaqueta só pode estar girada
  if (!cfg) return;
  const p = e.planta, r = e.rede;

  // chips
  const cm = $('#chipModo'), cc = $('#chipConexao'), ce = $('#chipEstado');
  conectadoRede = r.connected;
  cm.textContent = r.connected ? 'CLP da rede' : e.ladder ? 'S7-1200 virtual (Ladder)' : r.simulando ? 'CLP virtual (demonstração)' : 'Sem CLP';
  cm.className = `chip ${r.connected || e.ladder ? 'ok' : r.simulando ? 'alerta' : 'erro'}`;
  cc.textContent = r.connected ? `Modbus TCP · ${r.cicloMs} ms` : 'Modbus desconectado'; cc.className = `chip ${r.connected ? 'ok' : ''}`;
  const alarme = e.do.LAMP_ALARME;
  ce.textContent = alarme ? (e.clp?.alarme || 'ALARME') : e.do.LAMP_OPERACAO ? 'Em operação' : 'Parado';
  ce.className = `chip ${alarme ? 'erro' : e.do.LAMP_OPERACAO ? 'ok' : ''}`;

  // operação
  $$('[data-lamp]').forEach(l => l.classList.toggle('on', !!e.do[l.dataset.lamp]));
  $('#btEmergencia').classList.toggle('preso', e.di.EMERGENCIA);
  $('#cartaoClp').style.display = r.simulando ? '' : 'none';
  if (e.clp) { $('#clpEstado').textContent = e.clp.alarme ? `· ${e.clp.alarme}` : e.clp.run ? '· em operação' : '· parado'; sincronizar(ctl.spNivel, e.clp.spNivel); sincronizar(ctl.spTemp, e.clp.spTemp); }
  sincronizar(ctl.consumo, p.consumo); sincronizar(ctl.pRede, p.pRede); sincronizar(ctl.tEntrada, p.tEntrada);
  $$('#segAcel button').forEach(b => b.classList.toggle('ativo', Number(b.dataset.acel) === e.acel));
  $('#reais').innerHTML = [['Nível real', `${fmt(p.h * 1000, 0)} mm`], ['Temperatura real', `${fmt(p.T)} °C`], ['Vazão de entrada', `${fmt(p.qin)} m³/h`], ['Vazão de saída', `${fmt(p.qout)} m³/h`],
    ['ΔP na placa', `${fmt(p.dp, 0)} mmH2O`], ['Vapor', `${fmt(p.kw, 0)} kW`], ['Densidade', `${fmt(p.rho, 1)} kg/m³`], ['Ladrão', p.transbordo ? 'TRANSBORDANDO' : '—']]
    .map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('');

  // missões
  $('#missoes').innerHTML = e.missoes.map(m => `<li class="${m.ok ? 'ok' : ''}">${m.t}</li>`).join('');
  $('#missoesResumo').textContent = `${e.missoes.filter(m => m.ok).length} de ${e.missoes.length}`;

  // pílulas
  $$('#pilulas button').forEach(b => {
    const i = e.inst[b.dataset.tag];
    b.classList.toggle('ativo', b.dataset.tag === sel); b.classList.toggle('falha', !!i.falha);
    b.querySelector('small').textContent = `${fmt(i.mA, 2)} mA`;
  });
  if ($('#aba-instrumentos').classList.contains('ativo')) atualizarInstrumento();
  if ($('#aba-malhas').classList.contains('ativo')) atualizarMalhas();
  if ($('#aba-rede').classList.contains('ativo')) $('#redeStats').textContent = r.connected ? `Conectado · ${r.ciclos} ciclos · ${r.erros} erros · ciclo de ${r.cicloMs} ms` : 'Desconectado.';
});
