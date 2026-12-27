// Planta piloto de controle PID — tela do PC. O núcleo roda no servidor; aqui só se mostra o estado (SSE) e se mandam comandos (/api/cmd).
import { criarCena } from './cena.js';
import { criarInteracao } from './painel-ui.js';
import { criarSinotico } from './sinotico.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { Display7 } from './lcd7.js';                            // visor de 7 segmentos do CFW500 (o mesmo do simulador do inversor)
import { criarAbaInstrumentos } from './instrumentos-ui.js';   // aba Instrumentos: a configuração de cada equipamento real
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const br = (v, c = 1) => (v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toFixed(c).replace('.', ','));
const num = (t) => Number(String(t).replace(',', '.'));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const guarda = { le: (k, d) => { try { const v = localStorage.getItem('pid.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, poe: (k, v) => { try { localStorage.setItem('pid.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };

function aviso(txt, tipo = '') { const t = h(`<div class="toast ${tipo}"></div>`); t.textContent = txt; $('#avisos').append(t); setTimeout(() => t.remove(), tipo === 'erro' ? 6500 : 4200); }
async function cmd(c, calado) { try { const r = await (await fetch('api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })).json(); if (!r.ok && r.msg && !calado) aviso(r.msg, 'erro'); else if (r.ok && r.msg) aviso(r.msg, 'ok'); return r; } catch (e) { aviso('O simulador não respondeu.', 'erro'); return { ok: false }; } }

const INFO = await (await fetch('api/info')).json();
const { tx: TX, lacos: LACOS, atuadores: AT } = INFO;
const IDS = Object.keys(LACOS), COR = { FIC: '#37c2ff', PIC: '#c79bff', LIC: '#4fe08c', TIC: '#ff9a52' };
let Q = null, R = null;                                           // último quadro do servidor e o retrato do núcleo

// ================================================================ cena 3D
let inter = null;                                                // toque nos aparelhos, barra de foco e multímetro (painel-ui.js)
const cena = criarCena($('#c3d'), aoClicar3d);
function aoClicar3d(d) {
  const pop = $('#pop');
  if (d.tipo === 'aviso') return aviso(d.txt);
  if (d.tipo === 'zona') { if (d.acao !== 'painel' && d.acao !== 'info') pop.hidden = true; return inter && inter.zona(d); }          // tecla, furo, chave ou disjuntor clicado no próprio aparelho
  if (d.tipo === 'foco') { pop.hidden = true; return inter && inter.focar(d.k); }
  pop.dataset.k = '';
  if (d.tipo !== 'peca' || !d.tag) { pop.hidden = true; return; }
  if (d.porta) cmd({ t: 'porta' }, true);
  const t = d.id && TX[d.id] ? TX[d.id] : null, o = t && R ? R.tx[d.id] : null;
  pop.innerHTML = `<h4>${d.tag} · ${d.nome}</h4><p>${d.txt}</p>${o ? `<dl class="par"><dt>Leitura</dt><dd>${br(o.pv, t.casas)} ${t.un}</dd><dt>Sinal</dt><dd>${br(o.mA, 2)} mA</dd><dt>Escala na sala de controle</dt><dd>${br(o.lo, 1)} a ${br(o.hi, 1)} ${t.un}</dd></dl>` : ''}${d.inst ? `<div class="linha"><button class="pri" id="popFoca">Ver de perto</button><button id="popInst">Configurar</button></div>` : ''}`;
  if (d.inst) { $('#popInst').onclick = () => { pop.hidden = true; abrirInst(d.inst); }; $('#popFoca').onclick = () => { pop.hidden = true; inter.focar(d.inst); }; }
  pop.hidden = false; pop.style.left = Math.min(innerWidth - 350, d.x + 14) + 'px'; pop.style.top = Math.min(innerHeight - 220, d.y + 10) + 'px';
}

// ================================================================ abas
for (const b of $$('.abas button')) b.onclick = () => { for (const o of $$('.abas button')) o.classList.toggle('on', o === b); for (const s of $$('#esq section')) s.hidden = s.id !== 'aba-' + b.dataset.aba; guarda.poe('aba', b.dataset.aba); };
{ const a = guarda.le('aba', 'malhas'), b = $(`.abas button[data-aba=${a}]`); if (b) b.click(); }
/** Campo numérico que só manda ao sair ou no Enter, e não é sobrescrito enquanto a pessoa digita. */
function campo(el, aoMudar) { el.addEventListener('change', () => { const v = num(el.value); if (Number.isFinite(v)) aoMudar(v); el.blur(); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); e.stopPropagation(); }); return el; }
const poe = (el, txt) => { if (document.activeElement !== el && el.value !== txt) el.value = txt; };

// ================================================================ aba Malhas: estratégia + um faceplate por controlador
const fp = {};
{ const s = $('#aba-malhas');
  s.append(h(`<div class="cartao"><h3>Estratégia de controle</h3><div class="linha"><select id="sEstr" class="cresce">${INFO.estrategias.map((e) => `<option value="${e.id}">${e.id}. ${e.nome}</option>`).join('')}</select></div><p class="nota" id="estrDesc"></p></div>`));
  $('#sEstr').onchange = (e) => cmd({ t: 'estrategia', v: Number(e.target.value) });
  for (const id of IDS) {
    const L = LACOS[id], c = h(`<div class="cartao fp" data-laco="${id}">
      <div class="fp-topo"><b style="color:${COR[id]}">${L.tag}</b><span>${L.nome}</span><span class="selo" data-q="modo">MAN</span></div>
      <div class="fp-corpo">
        <div class="fp-num pv"><small>PV</small><b data-q="pv">—</b><i data-q="un"></i></div>
        <div class="fp-num sp"><small>SP <span data-q="rem"></span></small><input data-q="sp" inputmode="decimal" title="Setpoint: digite e aperte Enter"></div>
        <div class="fp-num mv"><small>SAÍDA %</small><input data-q="mv" inputmode="decimal" title="Saída do controlador. Só dá para mexer em manual"></div>
      </div>
      <div class="barra" title="PV (barra) e SP (traço)"><i data-q="bpv"></i><u data-q="bsp"></u></div><div class="barra mv" title="Saída"><i data-q="bmv"></i></div>
      <div class="fp-modos"><button data-m="MAN" id="b${id}MAN">MAN</button><button data-m="AUTO" id="b${id}AUTO">AUTO</button>${id === 'FIC' ? `<button data-m="CAS" id="b${id}CAS" title="SP remoto: o FIC-01 obedece ao mestre (LIC-01)">CAS</button>` : ''}
        <select data-q="saida" title="Para onde vai a saída deste controlador">${L.saidas.map((a) => `<option value="${a}">→ ${a === 'FIC' ? 'SP do FIC-01 (cascata)' : AT[a].tag}</option>`).join('')}</select>${id === 'LIC' ? '<select data-q="lt" title="Qual transmissor de nível é a PV"><option value="LT1">PV: LT-01</option><option value="LT2">PV: LT-02</option></select>' : ''}</div>
      <details ${guarda.le('sint' + id, id === 'FIC') ? 'open' : ''}><summary>Sintonia e desempenho</summary>
        <div class="fp-sint"><div><label>Kc (ganho)</label><input data-q="kc" inputmode="decimal"></div><div><label>Ti (s)</label><input data-q="ti" inputmode="decimal"></div><div><label>Td (s)</label><input data-q="td" inputmode="decimal"></div><div><label>Ação</label><select data-q="acao"><option value="reversa">reversa</option><option value="direta">direta</option></select></div></div>
        <div class="fp-pid">P <b data-q="p">0</b> I <b data-q="i">0</b> D <b data-q="d">0</b> <span style="margin-left:auto">BP <b data-q="bp"></b> %</span></div>
        <div class="fp-ind">Sobress. <b data-q="sobre">—</b> Subida <b data-q="tsub">—</b> Acomod. <b data-q="tacom">—</b> IAE <b data-q="iae">—</b></div>
      </details></div>`);
    s.append(c); const q = (n) => $(`[data-q=${n}]`, c); fp[id] = { c, q };
    campo(q('sp'), (v) => cmd({ t: 'laco', id, sp: v })); campo(q('mv'), (v) => cmd({ t: 'laco', id, mv: v }));
    for (const k of ['kc', 'ti', 'td']) campo(q(k), (v) => cmd({ t: 'laco', id, [k]: v }));
    q('acao').onchange = (e) => cmd({ t: 'laco', id, acao: e.target.value }); q('saida').onchange = (e) => cmd({ t: 'laco', id, saida: e.target.value });
    if (id === 'LIC') q('lt').onchange = (e) => cmd({ t: 'ltSel', v: e.target.value });
    for (const b of $$('[data-m]', c)) b.onclick = () => cmd({ t: 'laco', id, modo: b.dataset.m });
    $('details', c).addEventListener('toggle', (e) => guarda.poe('sint' + id, e.target.open)); c.addEventListener('pointerdown', () => escolherMalha(id), true);
  }
}
function pintarMalhas() {
  poe($('#sEstr'), String(R.estrategia)); $('#estrDesc').textContent = (INFO.estrategias.find((e) => e.id === R.estrategia) || {}).desc || '';
  for (const id of IDS) {
    const l = R.lacos[id], { c, q } = fp[id], T = TX[l.tx], o = R.tx[l.tx], cas = id === 'FIC' && l.modo === 'CAS', clp = R.comando === 'clp';
    c.classList.toggle('auto', l.modo === 'AUTO'); c.classList.toggle('cas', cas);
    q('modo').textContent = clp ? 'CLP' : l.modo; q('modo').className = 'selo ' + (clp ? '' : l.modo === 'MAN' ? '' : 'ok');
    q('pv').textContent = br(l.pv, T.casas > 1 ? 2 : 1); q('un').textContent = T.un; q('rem').textContent = cas ? '(remoto)' : '';
    q('sp').disabled = cas || clp; poe(q('sp'), br(cas ? l.spEf : l.sp, 2)); q('mv').disabled = l.modo !== 'MAN' || clp; poe(q('mv'), br(l.u, 1));
    q('bpv').style.width = Math.max(0, Math.min(100, l.pvp)) + '%'; q('bsp').style.left = Math.max(0, Math.min(100, 100 * (l.spEf - o.lo) / (o.hi - o.lo))) + '%'; q('bmv').style.width = Math.max(0, Math.min(100, l.u)) + '%';
    for (const b of $$('[data-m]', c)) b.classList.toggle('on', !clp && b.dataset.m === l.modo);
    poe(q('saida'), l.saida); if (id === 'LIC') poe(q('lt'), R.ltSel);
    poe(q('kc'), br(l.kc, 3)); poe(q('ti'), br(l.ti, 2)); poe(q('td'), br(l.td, 2)); poe(q('acao'), l.acao);
    q('p').textContent = br(l.p, 1); q('i').textContent = br(l.i, 1); q('d').textContent = br(l.d, 1); q('bp').textContent = l.kc > 0 ? br(100 / l.kc, 0) : '∞';
    q('sobre').textContent = l.modo === 'MAN' ? '—' : br(l.ind.sobre, 1) + ' %'; q('tsub').textContent = l.ind.tSub == null ? '—' : br(l.ind.tSub, 1) + ' s'; q('tacom').textContent = l.ind.tAcom == null ? '—' : br(l.ind.tAcom, 1) + ' s'; q('iae').textContent = l.modo === 'MAN' ? '—' : br(l.ind.iae, 0);
  }
}

// ================================================================ coluna da direita: instrumentos em 4 a 20 mA e chaves
const txEl = {};
{ const s = $('#instrumentos'); s.append(h('<div class="cartao" style="padding:6px 8px"><h3 style="margin:0">Instrumentos · 4 a 20 mA</h3></div>'));
  for (const [k, T] of Object.entries(TX)) { const c = h(`<div class="cartao tx" title="${T.tipo}. Clique para abrir a configuração do instrumento"><div class="tx-topo"><b>${T.tag}</b><span>${T.nome}</span></div><div class="tx-val"><b>—</b><i>${T.un}</i><em>—</em></div><div class="barra"><i></i></div></div>`); s.append(c); txEl[k] = { c, v: $('.tx-val b', c), ma: $('em', c), b: $('.barra i', c) }; c.onclick = () => abrirInst(k === 'ZT' ? 'FY' : k); }
  s.append(h(`<div class="cartao" id="chaves"><h3>Chaves e intertravamentos</h3>
    <div data-i="LSH" class="clic"><span class="lamp" data-l="lsh"></span>LSH-01 nível alto (70 cm)</div><div data-i="LSL" class="clic"><span class="lamp" data-l="lsl"></span>LSL-01 nível baixo (8 cm)</div><div data-i="FSL" class="clic"><span class="lamp" data-l="fsl"></span>FSL-01 sem vazão no aquecedor</div>
    <div data-i="TSHH" class="clic"><span class="lamp" data-l="termico"></span>TSHH-01 termostato atuado</div><div data-i="TY" class="clic"><span class="lamp" data-l="ty"></span>TY-01 entregando potência</div><div><span class="lamp" data-l="k2"></span>K2 contator do aquecedor</div><div><span class="lamp" data-l="vent"></span>Ventilador do resfriador</div></div>`));
}
const irParaAba = (a) => { const b = $(`.abas button[data-aba=${a}]`); if (b) b.click(); document.body.classList.remove('sem-paineis'); };
const abaInst = criarAbaInstrumentos({ sec: $('#aba-inst'), cmd, aviso, br, num, h, estado: () => R, irParaAba, guarda, aoEscolher: (k) => inter && inter.focar(k, false) });
function abrirInst(k, foca = true) { irParaAba('inst'); abaInst.escolher(k, foca); }
for (const d of $$('#chaves [data-i]')) d.onclick = () => abrirInst(d.dataset.i);
function pintarInstrumentos() {
  for (const [k, T] of Object.entries(TX)) { const o = R.tx[k], e = txEl[k]; e.v.textContent = br(o.pv, T.casas > 1 ? 2 : 1); e.ma.textContent = br(o.mA, 2) + ' mA'; e.b.style.width = Math.max(0, Math.min(100, (o.mA - 4) / 16 * 100)) + '%'; e.c.classList.toggle('tx-falha', o.mA > 20.6 || o.mA < 3.7); }
  for (const l of $$('#chaves .lamp')) { const k = l.dataset.l, on = k === 'ty' ? R.pot > 0.05 : !!R[k]; l.className = 'lamp ' + (on ? (k === 'termico' ? 'al' : k === 'k2' || k === 'vent' || k === 'ty' ? 'on' : 'am') : ''); }
}

// ================================================================ aba Processo: o que o operador mexe à mão
{ const s = $('#aba-proc');
  s.append(h(`<div class="cartao"><h3>Bomba B-01 e inversor SC-01</h3>
    <div class="linha"><div class="chave"><button id="bBombaOn">Liga</button><button id="bBombaOff">Desliga</button></div><span class="nota cresce" id="bombaTxt"></span></div>
    <div class="linha"><label>Velocidade</label><input type="range" id="rSC" min="0" max="100" step="1"><output id="oSC"></output></div><p class="nota" id="scDono"></p></div>`));
  s.append(h(`<div class="cartao"><h3>Válvula de controle FV-01</h3><div class="linha"><label>Sinal</label><input type="range" id="rFV" min="0" max="100" step="1"><output id="oFV"></output></div><p class="nota" id="fvDono"></p>
    <div class="linha"><label>Ar de instrumentos</label><div class="chave"><button id="bArOn">Aberto</button><button id="bArOff">Fechado</button></div></div></div>`));
  s.append(h(`<div class="cartao"><h3>Saída do tanque · HV-01</h3><div class="linha"><label>Abertura</label><input type="range" id="rHV" min="0" max="100" step="1"><output id="oHV"></output></div><p class="nota">É o consumo: mexer aqui é o distúrbio das malhas de nível e de temperatura.</p></div>`));
  s.append(h(`<div class="cartao"><h3>Aquecedor TQ-03 · TY-01</h3>
    <div class="linha"><label>Chave do aquecedor</label><div class="chave"><button id="bAqOn">Ligado</button><button id="bAqOff">Desligado</button></div><button id="bRearme" title="Rearma o termostato de segurança TSHH-01">Rearmar</button></div>
    <div class="linha"><label>Potência</label><input type="range" id="rTY" min="0" max="100" step="1"><output id="oTY"></output></div><p class="nota" id="tyDono"></p>
    <div class="linha"><label>Ventilador</label><div class="chave"><button data-v="auto">Auto</button><button data-v="1">Ligado</button><button data-v="0">Desligado</button></div></div></div>`));
  s.append(h(`<div class="cartao"><h3>Medição</h3><div class="linha"><label>Ruído dos sinais</label><input type="range" id="rRuido" min="0" max="5" step="0.5"><output id="oRuido"></output></div><p class="nota">Ruído 0 deixa as curvas limpas para estudar. Na planta real sempre existe: é ele que limita o ganho e a ação derivativa.</p></div>`));
  $('#bBombaOn').onclick = () => cmd({ t: 'bomba', v: true }); $('#bBombaOff').onclick = () => cmd({ t: 'bomba', v: false });
  $('#bArOn').onclick = () => cmd({ t: 'ar', v: true }); $('#bArOff').onclick = () => cmd({ t: 'ar', v: false });
  $('#bAqOn').onclick = () => cmd({ t: 'aquecedor', v: true }); $('#bAqOff').onclick = () => cmd({ t: 'aquecedor', v: false }); $('#bRearme').onclick = () => cmd({ t: 'rearme' });
  for (const b of $$('[data-v]', s)) b.onclick = () => cmd({ t: 'ventilador', v: b.dataset.v === 'auto' ? 'auto' : b.dataset.v === '1' });
  for (const a of ['SC', 'FV', 'TY']) $('#r' + a).oninput = (e) => cmd({ t: 'atuador', id: a, v: Number(e.target.value) }, true);
  $('#rHV').oninput = (e) => cmd({ t: 'hv', v: Number(e.target.value) }); $('#rRuido').oninput = (e) => cmd({ t: 'ruido', v: Number(e.target.value) });
}
let arrastando = null; document.addEventListener('pointerdown', (e) => { arrastando = e.target.type === 'range' ? e.target : null; }, true); document.addEventListener('pointerup', () => { arrastando = null; }, true);
const poeR = (el, v) => { if (arrastando !== el) el.value = v; };
function pintarProcesso() {
  const clp = R.comando === 'clp';
  $('#bBombaOn').classList.toggle('on', R.bomba); $('#bBombaOff').classList.toggle('on', !R.bomba && !clp); $('#bombaTxt').textContent = `${br(R.inv.f, 1)} Hz · ${R.inv.rpm} rpm · ${br(R.inv.i, 2)} A`;
  for (const a of ['SC', 'FV', 'TY']) { const o = R.at[a]; poeR($('#r' + a), o.u); $('#r' + a).disabled = o.fonte !== 'MAN' || clp; $('#o' + a).textContent = br(o.u, 1) + ' %'; $('#' + a.toLowerCase() + 'Dono').textContent = clp ? 'Comandado pelo CLP da rede.' : o.fonte === 'MAN' ? 'Em manual: você comanda.' : `Em automático: quem comanda é o ${LACOS[o.fonte].tag}.`; }
  poeR($('#rHV'), R.hv); $('#oHV').textContent = `${Math.round(R.hv)} % · ${br(R.qs, 1)} L/min`; poeR($('#rRuido'), R.ruido); $('#oRuido').textContent = '× ' + br(R.ruido, 1);
  $('#bArOn').classList.toggle('on', R.arChave); $('#bArOff').classList.toggle('on', !R.arChave); $('#bAqOn').classList.toggle('on', R.aquecedor); $('#bAqOff').classList.toggle('on', !R.aquecedor); $('#bRearme').classList.toggle('perigo', R.termico);
  for (const b of $$('#aba-proc [data-v]')) b.classList.toggle('on', (b.dataset.v === 'auto') ? R.ventilador === 'auto' : R.ventilador === (b.dataset.v === '1'));
}

// ================================================================ aba Sintonia: ensaio em degrau e ensaio do relé
let malhaSint = guarda.le('malhaSint', 'FIC');
{ const s = $('#aba-sint');
  s.append(h(`<div class="cartao"><h3>Malha em estudo</h3><div class="linha"><div class="chave" id="sintMalhas">${IDS.map((id) => `<button data-id="${id}">${LACOS[id].tag}</button>`).join('')}</div></div></div>`));
  s.append(h(`<div class="cartao"><h3>1. Ensaio em degrau (curva de reação)</h3><p class="nota">Malha em <b>manual</b> e estável. O simulador dá um degrau na saída, registra a PV e tira o ganho K, a constante de tempo τ e o tempo morto θ pelo método dos dois pontos (28,3 % e 63,2 %).</p>
    <div class="linha"><label>Degrau na saída</label><input id="ensDelta" value="10" style="width:64px"><span class="nota">%</span><button id="ensIni" class="pri" style="margin-left:auto">Iniciar ensaio</button><button id="ensFim" hidden>Concluir agora</button><button id="ensCanc" hidden>Cancelar</button></div>
    <div id="ensRes"></div></div>`));
  s.append(h(`<div class="cartao"><h3>2. Ensaio do relé (malha fechada)</h3><p class="nota">Malha em <b>automático</b>, perto do ponto de trabalho. A saída passa a alternar ±d em volta do valor atual; a oscilação que aparece dá o ganho crítico Ku = 4d/(π·a) e o período crítico Pu.</p>
    <div class="linha"><label>Amplitude d</label><input id="relD" value="10" style="width:64px"><span class="nota">%</span><button id="relIni" class="pri" style="margin-left:auto">Iniciar relé</button><button id="relCanc" hidden>Cancelar</button></div>
    <div id="relRes"></div></div>`));
  for (const b of $$('#sintMalhas button')) b.onclick = () => { malhaSint = b.dataset.id; guarda.poe('malhaSint', malhaSint); escolherMalha(malhaSint); };
  for (const i of [$('#ensDelta'), $('#relD')]) i.addEventListener('keydown', (e) => e.stopPropagation());
  $('#ensIni').onclick = () => cmd({ t: 'ensaio', id: malhaSint, delta: num($('#ensDelta').value) }); $('#ensFim').onclick = () => cmd({ t: 'ensaio', acao: 'concluir' }); $('#ensCanc').onclick = () => cmd({ t: 'ensaio', acao: 'cancelar' });
  $('#relIni').onclick = () => cmd({ t: 'rele', id: malhaSint, d: num($('#relD').value) }); $('#relCanc').onclick = () => cmd({ t: 'rele', acao: 'cancelar' });
}
const tabelaRegras = (id, regras) => `<table class="regras"><tr><th>Regra</th><th>Kc</th><th>Ti (s)</th><th>Td (s)</th><th></th></tr>${Object.entries(regras).map(([nome, r]) => Object.entries(r).map(([tipo, v]) => `<tr><td>${nome} · ${tipo}</td><td>${br(v.kc, 3)}</td><td>${br(v.ti, 2)}</td><td>${br(v.td, 2)}</td><td><button data-ap='${JSON.stringify({ id, kc: v.kc, ti: v.ti, td: v.td })}'>Aplicar</button></td></tr>`).join('')).join('')}</table>`;
let ensAnt = '', relAnt = '';
function pintarSintonia() {
  for (const b of $$('#sintMalhas button')) b.classList.toggle('on', b.dataset.id === malhaSint);
  const e = R.ensaio, rodE = e && e.estado === 'rodando'; $('#ensIni').hidden = !!rodE; $('#ensFim').hidden = !rodE; $('#ensCanc').hidden = !e;
  const chE = e ? `${e.laco}${e.estado}${e.estado === 'pronto' ? e.t : Math.floor(e.t)}` : '';
  if (chE !== ensAnt) { ensAnt = chE; const box = $('#ensRes');
    if (!e) box.innerHTML = '';
    else if (rodE) box.innerHTML = `<p class="aviso">${LACOS[e.laco].tag}: degrau de ${br(e.u0, 1)} para ${br(e.u1, 1)} %. Registrando há ${Math.floor(e.t)} s. Termina sozinho quando a PV estabilizar.</p>`;
    else if (!e.modelo) box.innerHTML = '<p class="aviso erro">A PV quase não mudou. Espere a planta estabilizar e use um degrau maior.</p>';
    else { const m = e.modelo; box.innerHTML = `<canvas class="curva" id="ensCurva"></canvas><dl class="par"><dt>Ganho do processo K</dt><dd>${br(m.K, 3)} %/%</dd><dt>Constante de tempo τ</dt><dd>${br(m.tau, 2)} s</dd><dt>Tempo morto θ</dt><dd>${br(m.teta, 2)} s</dd><dt>θ/τ (dificuldade)</dt><dd>${br(m.teta / m.tau, 2)}</dd></dl>${tabelaRegras(e.laco, e.regras)}<p class="nota">K = ΔPV/ΔMV, em % da faixa. Com θ/τ acima de 1 o tempo morto domina e a malha pede ganho baixo.</p>`; desenharCurva(e); } }
  const r = R.rele, rodR = r && r.estado === 'rodando'; $('#relIni').hidden = !!rodR; $('#relCanc').hidden = !r;
  const chR = r ? `${r.laco}${r.estado}${r.ciclos}` : '';
  if (chR !== relAnt) { relAnt = chR; const box = $('#relRes');
    if (!r) box.innerHTML = ''; else if (rodR) box.innerHTML = `<p class="aviso">${LACOS[r.laco].tag}: relé de ±${br(r.d, 0)} % ligado. Ciclos medidos: ${r.ciclos} de 5.</p>`;
    else if (!r.resultado) box.innerHTML = '<p class="aviso erro">A malha não oscilou o bastante. Aumente a amplitude d.</p>';
    else box.innerHTML = `<dl class="par"><dt>Ganho crítico Ku</dt><dd>${br(r.resultado.ku, 3)}</dd><dt>Período crítico Pu</dt><dd>${br(r.resultado.pu, 2)} s</dd><dt>Amplitude da PV (a)</dt><dd>${br(r.amp, 2)} %</dd></dl>${tabelaRegras(r.laco, r.resultado.regras)}`; }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ap]'); if (b) { const d = JSON.parse(b.dataset.ap); cmd({ t: 'aplicar', ...d }).then((r) => { if (r.ok) aviso(`${LACOS[d.id].tag}: sintonia aplicada.`, 'ok'); }); } });
function desenharCurva(e) {
  const c = $('#ensCurva'); if (!c || !e.curva) return; const d = devicePixelRatio || 1, W = c.width = c.clientWidth * d, H = c.height = c.clientHeight * d, g = c.getContext('2d'), m = e.modelo, tM = e.curva[e.curva.length - 1].t, lo = Math.min(m.pv0, m.pvF), hi = Math.max(m.pv0, m.pvF), fx = (hi - lo) * 0.15 || 1, y = (v) => H - 8 * d - (v - lo + fx) / (hi - lo + 2 * fx) * (H - 16 * d), x = (t) => 6 * d + t / tM * (W - 12 * d);
  g.strokeStyle = '#26303b'; g.lineWidth = d; for (const fr of [0.283, 0.632]) { const yy = y(m.pv0 + fr * (m.pvF - m.pv0)); g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
  g.strokeStyle = '#ffd479'; g.setLineDash([5 * d, 4 * d]); g.beginPath(); for (let i = 0; i <= 200; i++) { const t = tM * i / 200, v = t < m.teta ? m.pv0 : m.pv0 + (m.pvF - m.pv0) * (1 - Math.exp(-(t - m.teta) / m.tau)); i ? g.lineTo(x(t), y(v)) : g.moveTo(x(t), y(v)); } g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#4fe08c'; g.lineWidth = 2 * d; g.beginPath(); e.curva.forEach((p, i) => (i ? g.lineTo(x(p.t), y(p.pv)) : g.moveTo(x(p.t), y(p.pv)))); g.stroke();
  g.fillStyle = '#8696a6'; g.font = `${11 * d}px system-ui`; g.fillText('PV medida (verde) e modelo K, τ, θ (tracejado)', 8 * d, 14 * d);
}

// ================================================================ aba Inversor: HMI do CFW500, leituras e EtherNet/IP
{ const s = $('#aba-inv');
  // a frente do inversor é a mesma do simulador "Inversor CFW500": aba de fixação, grade, HMI, LCD de 7 segmentos e as nove teclas
  s.append(h(`<div class="cartao"><h3>WEG CFW500 · SC-01</h3><div class="inversor">
      <div class="inv-topo" aria-hidden="true"><span class="furo e"></span><span class="trava"></span><span class="furo d"></span></div>
      <div class="inv-grade" aria-hidden="true">${'<i></i>'.repeat(13)}</div>
      <div class="inv-frente"><div class="hmi">
          <div class="lcd" id="lcd"><div class="lcd-menu" id="lcdMenu"></div>
            <div class="lcd-estados"><span data-st="loc">LOC</span><span data-st="conf">CONF</span><span data-st="rem">REM</span><span data-st="sub">SUB</span><span data-st="giro" class="giro">↻</span><span data-st="run">RUN</span></div>
            <svg class="seg seg-sec" id="lcdSec" viewBox="0 0 150 40"></svg><svg class="seg seg-pri" id="lcdPri" viewBox="0 0 230 64"></svg>
            <div class="lcd-un" id="lcdUn"></div><div class="lcd-barra" id="lcdBarra">${'<i></i>'.repeat(10)}</div><div class="lcd-escala"><span>0</span><span>50</span><span>100</span></div></div>
          <div class="teclado"><button class="tc tc-back" data-k="back">BACK<br>ESC</button><div class="tc-setas"><button class="tc tc-up" data-k="up" aria-label="Seta para cima">▲</button><button class="tc tc-down" data-k="down" aria-label="Seta para baixo">▼</button></div><button class="tc tc-enter" data-k="enter">MENU<br>ENTER</button>
            <button class="tc tc-red tc-giro" data-k="giro" aria-label="Sentido de giro">↻</button><button class="tc tc-red tc-locrem" data-k="locrem">LOC<br>REM</button><button class="tc tc-red tc-jog" data-k="jog">JOG</button><button class="tc tc-stop" data-k="stop" aria-label="Para (O)">O</button><button class="tc tc-start" data-k="start" aria-label="Gira (I)">I</button></div></div>
        <div class="inv-tampa"><div class="inv-marca"><span class="fab">WEG</span><span class="mod">CFW500<small>VECTOR INVERTER</small></span></div>
          <div class="inv-aviso"><svg class="tri" viewBox="0 0 40 36" aria-hidden="true"><path d="M20 2 38 34H2Z" fill="none" stroke="#6c7686" stroke-width="2.4" stroke-linejoin="round"/><path d="M22 11l-7 11h6l-3 9 8-12h-6z" fill="#6c7686"/></svg><div>Remova a tampa frontal somente 10 min após desenergizar o equipamento. Leia o manual de instruções.<b>ATENÇÃO · WARNING · ATENCIÓN</b></div></div></div></div>
      <div class="inv-base" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div><div class="hmi-ajuda" id="hmiAjuda"></div></div>`));
  const GRUPOS_HMI = ['PARAM', 'READ', 'MODIF', 'BASIC', 'MOTOR', 'I/O', 'NET', 'HMI', 'SPLC', 'STARTUP']; $('#lcdMenu').innerHTML = GRUPOS_HMI.map((x) => `<span data-g="${x}">${x}</span>`).join('');
  s.append(h(`<div class="cartao"><h3>Leituras</h3><dl class="par" id="invLeit"></dl><div class="linha"><button id="invPrep" title="Deixa o inversor obedecendo à rede: P0220=1, P0222=11, P0226=9, P0227=4, P0228=5 e rampas de 1,0 s">Preparar para a rede</button><button id="invReset">Reset de falha</button><button id="invEnergia">Energia</button><button id="invPorta" title="Abre a porta do painel no 3D para ver o inversor montado na placa">Abrir o painel</button><button id="invPerto" title="Abre o painel e leva a câmera até o inversor">Ver o inversor de perto</button></div><p class="nota">De perto, as teclas do inversor no 3D também funcionam: clique nelas.</p>
    <div class="linha"><label>Parâmetro P</label><input id="invPn" style="width:62px" placeholder="0100"><label>=</label><input id="invPv" style="width:70px"><button id="invPok">Gravar</button><span class="nota" id="invPat"></span></div>
    <p class="nota">Para estudar controle pelo inversor, as rampas contam: P0100 (aceleração) e P0101 (desaceleração) entram na dinâmica da malha. Experimente 1,0 s e depois 10,0 s.</p></div>`));
  s.append(h('<div class="cartao"><h3>EtherNet/IP</h3><dl class="par" id="eipLeit"></dl><p class="nota">O CLP é o scanner; o inversor é o adapter. Palavras de saída do CLP: controle (P0684) e referência de velocidade (P0685, 8192 = 60 Hz). Palavras de entrada: estado (P0680) e velocidade (P0681). Arquivo EDS na aba CLP.</p></div>'));
  for (const b of $$('.inversor .tc')) { const k = b.dataset.k, solta = () => { if (b.dataset.ap) { delete b.dataset.ap; b.classList.remove('apertada'); cmd({ t: 'tecla', k, v: false }); } }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.dataset.ap = '1'; b.classList.add('apertada'); cmd({ t: 'tecla', k, v: true }); }); b.addEventListener('pointerup', solta); b.addEventListener('pointerleave', solta); b.addEventListener('pointercancel', solta); }
  $('#invPrep').onclick = () => cmd({ t: 'inv', acao: 'preparar' }).then((r) => r.ok && aviso('Inversor preparado para a rede.', 'ok')); $('#invReset').onclick = () => cmd({ t: 'inv', acao: 'reset' }); $('#invEnergia').onclick = () => cmd({ t: 'inv', acao: 'energia' }); $('#invPorta').onclick = () => { const abre = !R.porta; cmd({ t: 'porta', v: abre }, true); cena.vista(abre ? 'painelAberto' : 'painel'); }; $('#invPerto').onclick = () => inter.focar('SC', false);
  for (const i of [$('#invPn'), $('#invPv')]) i.addEventListener('keydown', (e) => e.stopPropagation());
  $('#invPn').addEventListener('change', async () => { const n = Number($('#invPn').value), ps = await (await fetch('api/params')).json(), p = ps.find((x) => x.n === n); $('#invPat').textContent = p ? `atual ${p.v} · fábrica ${p.def} (${p.min} a ${p.max})` : 'não existe'; });
  $('#invPok').onclick = async () => { const r = await cmd({ t: 'param', n: Number($('#invPn').value), v: num($('#invPv').value) }); if (r.ok) { aviso('Parâmetro gravado.', 'ok'); $('#invPn').dispatchEvent(new Event('change')); } };
}
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lcdPri = new Display7($('#lcdPri'), 5, { w: 30, h: 54, t: 6.5, passo: 41, x0: 24, y0: 4, sinal: true }), lcdSec = new Display7($('#lcdSec'), 5, { w: 20, h: 32, t: 4.2, passo: 28.5, x0: 5, y0: 3 });
function pintarInversor() {
  $('#invPorta').textContent = R.porta ? 'Fechar o painel' : 'Abrir o painel';
  const d = R.inv.hmi || {}, lcd = $('#lcd'), lig = !!d.ligado; lcd.classList.toggle('apagado', !lig); lcd.classList.toggle('sem-luz', lig && d.backlight === false);
  for (const x of $$('#lcdMenu span')) x.classList.toggle('on', lig && (d.menu === 'TODOS' || x.dataset.g === d.menu));
  const st = { loc: d.loc, rem: d.rem, conf: d.conf, sub: d.sub, run: d.run, giro: d.run || d.giroAtivo }; for (const x of $$('.lcd-estados span')) x.classList.toggle('on', lig && !!(d.boot || st[x.dataset.st])); $('.lcd-estados .giro').classList.toggle('ah', d.giro === 'AH');
  lcdPri.mostrar(lig ? d.principal : ''); lcdSec.mostrar(lig ? d.secundario : ''); $('#lcdPri').classList.toggle('piscar', !!d.piscar); $('#lcdPri').classList.toggle('fraco', !!d.piscar && Math.floor(performance.now() / 450) % 2 === 1); $('#lcdUn').textContent = lig ? d.unidade || '' : '';
  const nb = lig ? Math.round((d.barra || 0) * 10) : 0; $$('#lcdBarra i').forEach((x, k) => x.classList.toggle('on', k < nb));
  $('#hmiAjuda').innerHTML = !lig ? 'Inversor desenergizado.' : d.ajuda ? `<b>${esc(d.ajuda)}</b>${d.opcao ? ' — ' + esc(d.opcao) : ''}` : d.nivel === 'menu' ? 'Nível 1: ▲▼ escolhem o grupo, ENTER entra.' : 'Monitoração: ENTER/MENU abre os parâmetros.';
  const i = R.inv; $('#invLeit').innerHTML = `<dt>Frequência de saída</dt><dd>${br(i.f, 1)} Hz</dd><dt>Rotação do motor</dt><dd>${i.rpm} rpm</dd><dt>Corrente</dt><dd>${br(i.i, 2)} A</dd><dt>Torque</dt><dd>${i.torque} %</dd><dt>Potência</dt><dd>${br(i.pot, 2)} kW</dd><dt>Barramento CC</dt><dd>${i.ud} V</dd><dt>Modo</dt><dd>${i.locRem}</dd><dt>Falha</dt><dd>${i.falha ? 'F' + String(i.falha).padStart(4, '0') : 'nenhuma'}</dd><dt>Controle P0684 · Estado P0680</dt><dd>${i.p684} · ${i.p680}</dd>`;
  const e = Q.eip; $('#eipLeit').innerHTML = e.ligado ? `<dt>Endereço</dt><dd>${e.ip}</dd><dt>Interface</dt><dd>${e.estado}</dd><dt>Scanner ligado</dt><dd>${e.conexoes.length ? e.conexoes.map((c) => `${c.ip} (${c.rpi} ms)`).join(', ') : 'nenhum'}</dd><dt>Saídas do CLP</dt><dd>${e.saidas ? e.saidas.join(' · ') : '—'}</dd><dt>Entradas do CLP</dt><dd>${e.entradas ? e.entradas.join(' · ') : '—'}</dd>` : '<dt>Adapter</dt><dd>desligado</dd>';
}

// ================================================================ aba Aula: ponto de partida, missões, falhas e mensagens
{ const s = $('#aba-aula');
  s.append(h(`<div class="cartao"><h3>Começar</h3>
    <div class="linha"><button id="bDemo" class="pri" title="Configura todos os instrumentos e o inversor, liga um CLP virtual já programado e põe o processo para rodar">▶ Demonstração</button><span class="nota cresce" id="demoTxt">Tudo configurado e um <b>CLP virtual</b> já programado no comando: é só ver o processo rodando no 3D.</span></div>
    <div class="linha"><button id="bZeraTudo" title="Instrumentos e inversor como vieram na caixa, sem CLP, missões por fazer">Zerar tudo</button><span class="nota cresce">Do zero: você configura cada instrumento, parametriza o inversor, liga o seu CLP e testa.</span></div>
    <div class="linha"><button id="bGab">Ponto de partida</button><span class="nota cresce">Sem CLP: bomba em 85 %, válvula em 58 %, tudo em manual, sem falha.</span></div></div>`));
  s.append(h(`<div class="cartao"><h3>Missões</h3><div id="missoes">${INFO.missoes.map((m) => `<div class="missao" data-m="${m.id}"><span class="marca-m">${m.id}</span><div><b>${m.nome}</b>${m.texto}</div></div>`).join('')}</div><div class="linha"><button id="bZerar">Zerar missões</button></div></div>`));
  s.append(h(`<div class="cartao"><h3>Falhas para diagnóstico</h3><div class="linha"><button id="bSurpresa" class="pri">Falha surpresa</button><button id="bSemFalha">Tirar a falha</button><span class="nota" id="falhaTxt"></span></div>
    <div id="falhas">${INFO.falhas.map((f) => `<div class="falha" data-f="${f.id}"><div><b>${f.id}. ${f.nome}</b><small>${f.pista}</small></div><button data-ap-f="${f.id}">Aplicar</button><button data-pal="${f.id}" hidden>É esta</button></div>`).join('')}</div></div>`));
  s.append(h('<div class="cartao"><h3>Mensagens</h3><div class="log" id="log"></div></div>'));
  $('#bGab').onclick = () => cmd({ t: 'gabarito' }).then((r) => r.ok && aviso('Planta no ponto de partida.', 'ok')); $('#bZerar').onclick = () => cmd({ t: 'zerarMissoes' });
  $('#bSurpresa').onclick = () => cmd({ t: 'falha', v: 1 + Math.floor(Math.random() * INFO.falhas.length), surpresa: true }).then((r) => r.ok && aviso('Uma falha foi aplicada. Descubra qual é pelas tendências e pelos instrumentos.')); $('#bSemFalha').onclick = () => cmd({ t: 'falha', v: 0 });
  for (const b of $$('[data-ap-f]', s)) b.onclick = () => cmd({ t: 'falha', v: Number(b.dataset.apF) }); for (const b of $$('[data-pal]', s)) b.onclick = () => cmd({ t: 'palpite', v: Number(b.dataset.pal) });
}
let logAnt = '';
const posta = (u, c) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c || {}) }).then((r) => r.json());
async function demonstrar() { if (Q.demo.ligado) { await posta('api/demo', { acao: 'desligar' }); aviso('Demonstração encerrada: controladores internos no comando.', 'ok'); return; }
  aviso('Preparando a demonstração…', 'ok'); const r = await posta('api/demo', { acao: 'ligar' }); if (!r.ok) return aviso(r.msg || 'Não consegui ligar o CLP virtual.', 'erro'); cena.vista('geral'); if (!$('#tend') || $('#tend').hidden) { const b = $('#bTend'); if (b) b.click(); } aviso('Demonstração rodando: o CLP virtual controla a planta. Acompanhe na aba CLP.', 'ok'); }
let zeraEm = 0;
async function zerarTudo(b) { if (Date.now() > zeraEm) { zeraEm = Date.now() + 4000; b.textContent = 'Clique de novo para zerar tudo'; setTimeout(() => { b.textContent = 'Zerar tudo'; }, 4000); return; }
  zeraEm = 0; b.textContent = 'Zerar tudo'; const r = await posta('api/zerar'); if (r.ok) { aviso('Tudo zerado. Comece pela aba Instrum.: cada instrumento está como veio na caixa.', 'ok'); irParaAba('inst'); cena.vista('geral'); } }
$('#bDemo').onclick = demonstrar; $('#bZeraTudo').onclick = (e) => zerarTudo(e.currentTarget);
function pintarAula() {
  $('#bDemo').textContent = Q.demo.ligado ? '■ Encerrar a demonstração' : '▶ Demonstração'; $('#bDemo').classList.toggle('on', Q.demo.ligado);
  for (const m of $$('#missoes .missao')) m.classList.toggle('feita', !!R.missoes[m.dataset.m]);
  $('#falhaTxt').textContent = R.surpresa ? 'Falha surpresa ativa' : R.falha ? `Ativa: ${R.falha}` : 'Nenhuma falha';
  for (const f of $$('#falhas .falha')) { const id = Number(f.dataset.f); f.style.borderColor = R.falha === id ? '#c79a2a' : ''; $('[data-ap-f]', f).hidden = R.surpresa; $('[data-pal]', f).hidden = !R.surpresa; $('[data-ap-f]', f).classList.toggle('on', R.falha === id); }
  const l = R.eventos.map((e) => `${br(e.t, 0)} s  ${e.m}`).join('\n'); if (l !== logAnt) { logAnt = l; const el = $('#log'); el.textContent = l; el.scrollTop = el.scrollHeight; }
}

// ================================================================ aba CLP: Modbus TCP dos instrumentos e arquivos
{ const s = $('#aba-clp');
  s.append(h(`<div class="cartao"><h3>Quem controla a planta</h3><p class="nota"><b>Controladores internos</b>: os quatro PID do simulador. <b>CLP da rede</b>: o seu CLP faz o PID; o simulador entrega as medições e obedece às saídas.</p>
    <div class="linha"><label>IP do CLP</label><input id="clpHost" style="width:128px"><label>Porta</label><input id="clpPorta" style="width:58px"><label>Unidade</label><input id="clpUn" style="width:42px"></div>
    <div class="linha"><button id="clpLiga" class="pri">Conectar ao CLP</button><button id="clpDesl">Voltar aos controladores internos</button></div><p id="clpSit" class="nota"></p></div>`));
  s.append(h(`<div class="cartao" id="cDemo"><h3>CLP virtual de demonstração</h3><p class="nota">Um CLP já programado, dentro do simulador, que conversa pelos mesmos caminhos do seu: <b>Modbus TCP</b> com os instrumentos e <b>EtherNet/IP</b> com o inversor. O programa é o do arquivo <b>PRG_PID.st</b>, com a cascata de nível ligada.</p>
    <div class="linha"><button id="demoLiga" class="pri">▶ Demonstração</button><button id="demoZera">Zerar tudo</button></div><p class="nota" id="demoSit"></p>
    <div id="demoIhm" hidden><table class="mapa demo"><tr><th>Malha</th><th>PV</th><th>SP</th><th>Saída</th><th></th></tr>
      <tr><td>PIC-01 · inversor</td><td data-d="pressao"></td><td><input data-sp="spPressao" style="width:54px"> bar</td><td data-d="pic"></td><td><button data-au="autoPIC"></button></td></tr>
      <tr><td>LIC-01 · cascata</td><td data-d="nivel"></td><td><input data-sp="spNivel" style="width:54px"> cm</td><td data-d="lic"></td><td><button data-au="autoLIC"></button></td></tr>
      <tr><td>FIC-01 · válvula</td><td data-d="vazao"></td><td><input data-sp="spVazao" style="width:54px"> L/min</td><td data-d="fic"></td><td><button data-au="autoFIC"></button></td></tr>
      <tr><td>TIC-01 · aquecedor</td><td data-d="temp"></td><td><input data-sp="spTemp" style="width:54px"> °C</td><td data-d="tic"></td><td><button data-au="autoTIC"></button></td></tr></table>
      <div class="linha"><button id="demoBomba"></button><span class="nota cresce">Com o LIC-01 em automático, o SP de vazão vem dele. Mude os SP e veja o CLP virtual corrigir.</span></div></div></div>`));
  s.append(h(`<div class="cartao"><h3>O simulador escreve no CLP (Holding Registers, FC16)</h3><table class="mapa" id="mapaE">${INFO.escrita.map((m) => `<tr><td>${m.end}</td><td>${m.nome}</td><td>${m.desc} (× ${m.escala})</td><td data-e="${m.nome}">—</td></tr>`).join('')}</table></div>`));
  s.append(h(`<div class="cartao"><h3>O simulador lê do CLP (Input Registers, FC04)</h3><table class="mapa" id="mapaL">${INFO.leitura.map((m) => `<tr><td>${m.end}</td><td>${m.nome}</td><td>${m.desc}</td><td data-l="${m.nome}">—</td></tr>`).join('')}</table>
    <p class="nota">Criar todos os endereços é opcional: o que faltar fica em 0 e a conexão continua. O inversor não passa pelo Modbus: ele fala EtherNet/IP com o CLP.</p></div>`));
  s.append(h('<div class="cartao"><h3>Arquivos para o CLP</h3><p><a href="docs/GVL_SIM.st" download>GVL_SIM.st</a> · <a href="docs/PRG_PID.st" download>PRG_PID.st</a> · <a href="eds/eip_cfw500_ceth2_v11x.eds" download>EDS do CFW500</a></p><p class="nota">GVL com os endereços, programa exemplo com os quatro PID em texto estruturado e o EDS para acrescentar o inversor como adapter EtherNet/IP.</p></div>'));
  for (const i of $$('input', s)) i.addEventListener('keydown', (e) => e.stopPropagation());
  const rede = (ativo) => fetch('api/rede', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: $('#clpHost').value, porta: Number($('#clpPorta').value), unidade: Number($('#clpUn').value), ativo }) });
  $('#clpLiga').onclick = () => rede(true); $('#clpDesl').onclick = () => rede(false);
  $('#demoLiga').onclick = demonstrar; $('#demoZera').onclick = (e) => zerarTudo(e.currentTarget); const opera = (c) => posta('api/demo', { acao: 'operar', ...c });
  for (const i of $$('#demoIhm [data-sp]')) { i.addEventListener('input', () => { i.dataset.sujo = '1'; }); i.addEventListener('change', () => { delete i.dataset.sujo; opera({ [i.dataset.sp]: num(i.value) }); }); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); }); }
  for (const b of $$('#demoIhm [data-au]')) b.onclick = () => opera({ [b.dataset.au]: !Q.demo.op[b.dataset.au] }); $('#demoBomba').onclick = () => opera({ bomba: !Q.demo.op.bomba });
}
function pintarClp() {
  { const d = Q.demo, on = d.ligado; $('#demoLiga').textContent = on ? '■ Encerrar a demonstração' : '▶ Demonstração'; $('#demoLiga').classList.toggle('on', on); $('#demoIhm').hidden = !on;
    $('#demoSit').innerHTML = !on ? 'Desligado.' : `Modbus TCP em <b>${d.end.host}:${d.end.porta}</b> · EtherNet/IP com o inversor: <b>${{ conectado: 'conectado', conectando: 'conectando…', caiu: 'sem conexão, tentando de novo', direto: 'não disponível aqui (palavras entregues direto ao inversor)' }[d.eip] || d.eip}</b>`;
    if (on) { const un = { pressao: [2, ' bar'], nivel: [1, ' cm'], vazao: [2, ' L/min'], temp: [1, ' °C'] }; for (const c of $$('#demoIhm [data-d]')) { const k = c.dataset.d; c.textContent = un[k] ? br(d.v[k], un[k][0]) + un[k][1] : br(d.v[k], 1) + ' %'; }
      for (const i of $$('#demoIhm [data-sp]')) if (document.activeElement !== i && !i.dataset.sujo) { const k = i.dataset.sp, t = br(k === 'spVazao' && d.op.autoLIC ? d.v.spVazao : d.op[k], k === 'spPressao' ? 2 : 1); if (i.value !== t) i.value = t; i.disabled = k === 'spVazao' && d.op.autoLIC; }
      for (const b of $$('#demoIhm [data-au]')) { b.textContent = d.op[b.dataset.au] ? 'AUTO' : 'MAN'; b.classList.toggle('on', d.op[b.dataset.au]); } $('#demoBomba').textContent = d.op.bomba ? 'Bomba ligada (parar)' : 'Bomba parada (ligar)'; $('#demoBomba').classList.toggle('on', d.op.bomba); } }
  poe($('#clpHost'), Q.rede.host); poe($('#clpPorta'), String(Q.rede.porta)); poe($('#clpUn'), String(Q.rede.unidade));
  const c = Q.clp, on = R.comando === 'clp'; $('#clpLiga').classList.toggle('on', on); $('#clpDesl').classList.toggle('on', !on);
  $('#clpSit').textContent = !on ? 'Controladores internos no comando.' : c.estado === 'conectado' ? `Conectado: ${c.ciclos} ciclos.${c.faltaEscrita.length + c.faltaLeitura.length ? ' Endereços que o CLP não tem: ' + [...c.faltaEscrita, ...c.faltaLeitura].join(', ') + '.' : ''}` : `Procurando o CLP… ${c.msg || ''}`;
}

// ================================================================ tendência
const hist = {}; for (const id of IDS) hist[id] = []; let malhaTend = guarda.le('malhaTend', 'FIC'), tendPausa = false, tUlt = -1;
{ const m = $('#tendMalhas'); for (const id of IDS) { const b = h(`<button data-id="${id}">${LACOS[id].tag}</button>`); b.onclick = () => escolherMalha(id); m.append(b); }
  $('#tendJan').value = String(guarda.le('tendJan', 180)); $('#tendJan').onchange = (e) => guarda.poe('tendJan', Number(e.target.value));
  $('#tendPausa').onclick = (e) => { tendPausa = !tendPausa; e.target.classList.toggle('on', tendPausa); e.target.textContent = tendPausa ? 'Continuar' : 'Pausar'; };
  $('#tendLimpa').onclick = () => { for (const id of IDS) hist[id].length = 0; };
  $('#tendCsv').onclick = () => { const l = ['t_s;PV;SP;MV_pct', ...hist[malhaTend].map((p) => [p.t, p.pv, p.sp, p.mv].map((v) => String(v).replace('.', ',')).join(';'))].join('\r\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + l], { type: 'text/csv' })); a.download = `tendencia-${LACOS[malhaTend].tag}.csv`; a.click(); };
  $('#tendX').onclick = () => alternar('tend'); }
function escolherMalha(id) { malhaTend = id; malhaSint = id; guarda.poe('malhaTend', id); guarda.poe('malhaSint', id); }
function registrar() {
  if (R.t === tUlt) return; if (R.t < tUlt) for (const id of IDS) hist[id].length = 0; tUlt = R.t;
  for (const id of IDS) { const l = R.lacos[id], a = hist[id]; a.push({ t: R.t, pv: l.pv, sp: l.spEf, mv: l.u }); if (a.length > 20000) a.splice(0, 2000); }
}
function desenharTendencia() {
  const c = $('#tendC'); if (!c.clientWidth || document.body.classList.contains('sem-tend')) return;
  const d = devicePixelRatio || 1, W = c.clientWidth * d, H = c.clientHeight * d; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'), a = hist[malhaTend], l = R.lacos[malhaTend], T = TX[l.tx], jan = Number($('#tendJan').value), t1 = tendPausa && a.length ? (desenharTendencia.t1 ?? a[a.length - 1].t) : (a.length ? a[a.length - 1].t : 0); desenharTendencia.t1 = tendPausa ? t1 : null;
  const t0 = t1 - jan, mE = 46 * d, mD = 40 * d, mT = 6 * d, mB = 18 * d, w = W - mE - mD, hh = H - mT - mB;
  let i0 = a.length; while (i0 > 0 && a[i0 - 1].t >= t0) i0--; const vis = a.slice(i0).filter((p) => p.t <= t1);
  let lo = Infinity, hi = -Infinity; for (const p of vis) { lo = Math.min(lo, p.pv, p.sp); hi = Math.max(hi, p.pv, p.sp); } if (!vis.length) { lo = T.lo; hi = T.hi; }
  const faixa = T.hi - T.lo, minSpan = faixa * 0.08; let span = Math.max(minSpan, (hi - lo) * 1.3); const meio = (hi + lo) / 2; lo = meio - span / 2; hi = meio + span / 2;
  const passo = (s) => { const p = Math.pow(10, Math.floor(Math.log10(s / 4))), n = s / 4 / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; }, st = passo(span);
  const x = (t) => mE + (t - t0) / jan * w, y = (v) => mT + (hi - v) / (hi - lo) * hh, ym = (v) => mT + (100 - v) / 100 * hh;
  g.clearRect(0, 0, W, H); g.font = `${11 * d}px ui-monospace, Consolas, monospace`; g.textBaseline = 'middle'; g.lineWidth = d;
  g.strokeStyle = '#1c2630'; g.fillStyle = '#8696a6'; g.textAlign = 'right';
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) { const yy = y(v); g.beginPath(); g.moveTo(mE, yy); g.lineTo(W - mD, yy); g.stroke(); g.fillText(br(v, st < 0.1 ? 2 : st < 1 ? 1 : 0), mE - 5 * d, yy); }
  g.textAlign = 'left'; g.fillStyle = '#5f86b8'; for (const v of [0, 25, 50, 75, 100]) g.fillText(String(v), W - mD + 5 * d, ym(v));
  g.textAlign = 'center'; g.fillStyle = '#8696a6'; const pt = jan <= 60 ? 10 : jan <= 180 ? 30 : jan <= 600 ? 120 : 300; for (let t = Math.ceil(t0 / pt) * pt; t <= t1; t += pt) { const xx = x(t); g.beginPath(); g.moveTo(xx, mT); g.lineTo(xx, mT + hh); g.stroke(); g.fillText(t >= 600 ? `${Math.floor(t / 60)} min` : `${t} s`, xx, H - 8 * d); }
  const traco = (campo, cor, fy, lw, deg) => { g.strokeStyle = cor; g.lineWidth = lw * d; g.beginPath(); let ant = null; vis.forEach((p, i) => { const xx = x(p.t), yy = fy(p[campo]); if (!i) g.moveTo(xx, yy); else { if (deg) g.lineTo(xx, ant); g.lineTo(xx, yy); } ant = yy; }); g.stroke(); };
  g.save(); g.beginPath(); g.rect(mE, mT, w, hh); g.clip(); traco('mv', '#3b7ee0', ym, 1.4, false); traco('sp', '#ffd479', y, 1.6, true); traco('pv', COR[malhaTend], y, 2.2, false); g.restore();
  for (const b of $$('#tendMalhas button')) b.classList.toggle('on', b.dataset.id === malhaTend);
  $('#tendLeg').innerHTML = `<span><i style="background:${COR[malhaTend]}"></i>PV <b>${br(l.pv, 2)} ${T.un}</b></span><span><i style="background:#ffd479"></i>SP <b>${br(l.spEf, 2)}</b></span><span><i style="background:#3b7ee0"></i>Saída <b>${br(l.u, 1)} %</b> (eixo da direita)</span><span>${l.modo}</span><span>tempo da planta <b>${br(R.t, 0)} s</b>${R.tempo > 1 ? ` · × ${R.tempo}` : ''}</span>`;
}

// ================================================================ sinótico, opções, vistas e teclas
const sin = criarSinotico($('#sinHost'), { TX, LACOS, aoClicar: (id) => { if (LACOS[id]) { escolherMalha(id); $('.abas button[data-aba=malhas]').click(); fp[id].c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } });
function alternar(q, v) {
  if (q === 'tend') { const on = v ?? document.body.classList.contains('sem-tend'); document.body.classList.toggle('sem-tend', !on); $('#bTend').classList.toggle('on', on); guarda.poe('tend', on); }
  if (q === 'sin') { const on = v ?? $('#sin').hidden; $('#sin').hidden = !on; $('#bSin').classList.toggle('on', on); guarda.poe('sin', on); }
  if (q === 'raio') { const on = v ?? !cena.op.raioX; cena.definir({ raioX: on }); $('#bRaio').classList.toggle('on', on); }
  if (q === 'etq') { const on = v ?? !cena.op.etiquetas; cena.definir({ etiquetas: on }); $('#bEtq').classList.toggle('on', on); }
  if (q === 'paineis') { const s = document.body.classList.toggle('sem-paineis'); $('#bPaineis').textContent = s ? 'Mostrar painéis' : 'Ocultar painéis'; }
  margens();
}
function margens() { const sem = document.body.classList.contains('sem-paineis') || document.body.classList.contains('espelhando'), larg = innerWidth; cena.margens(sem ? { esq: 0, dir: 0, cima: 0, baixo: 0 } : { esq: larg > 860 ? 420 : 0, dir: larg > 1180 ? 260 : 0, cima: $('#focos').hidden ? 100 : Math.round($('#focos').getBoundingClientRect().bottom) || 142, baixo: document.body.classList.contains('sem-tend') ? 0 : 258 }); }
window.addEventListener('resize', margens);
inter = criarInteracao({ cena, cmd, aviso, h, $, $$, estado: () => R, info: INFO, guarda, abrirInst, inst: abaInst, irParaAba, aoMudarBarra: margens });
alternar('tend', guarda.le('tend', true)); alternar('sin', guarda.le('sin', false));
$('#bTend').onclick = () => alternar('tend'); $('#bSin').onclick = () => alternar('sin'); $('#sinX').onclick = () => alternar('sin', false); $('#bRaio').onclick = () => alternar('raio'); $('#bEtq').onclick = () => alternar('etq'); $('#bPaineis').onclick = () => alternar('paineis');
$('#sImg').value = guarda.le('img', 'auto'); cena.definir({ qualidade: $('#sImg').value }); $('#sImg').onchange = (e) => { guarda.poe('img', e.target.value); cena.definir({ qualidade: e.target.value }); };
$('#sTempo').onchange = (e) => cmd({ t: 'tempo', v: Number(e.target.value) });
$('#bGuia').onclick = () => window.open('guia.html', '_blank', 'noopener'); $('#bAjuda').onclick = () => $('#dAjuda').showModal();
if (!guarda.le('visto', false)) { guarda.poe('visto', true); $('#dAjuda').showModal(); }
for (const b of $$('#vistas button[data-vista]')) b.onclick = () => cena.vista(b.dataset.vista);
$('#fEsq').onclick = () => $('#esq').classList.toggle('aberto'); $('#fDir').onclick = () => $('#dir').classList.toggle('aberto');
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.body.classList.contains('pc-comandando')) return;
  const k = e.key.toLowerCase(), v = ['geral', 'bomba', 'linha', 'valvula', 'tanque', 'aquecedor', 'painel', 'cima'][Number(e.key) - 1];
  if (v) cena.vista(v); else if (k === 'p') alternar('paineis'); else if (k === 's') alternar('sin'); else if (k === 't') alternar('tend'); else if (k === 'x') alternar('raio'); else if (k === 'e') alternar('etq'); else if (k === 'escape') $('#pop').hidden = true;
});

// ================================================================ realidade virtual (janela do QR Code, espelho, teclado e mouse do PC, mesa de comandos)
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: $('#espBarra').parentElement, chave: 'pidPC' }), cena, chave: 'pid', aoEspelhar: (on) => { document.body.classList.toggle('espelhando', on); $('#pop').hidden = true; margens(); } });
ligarMesaVR({ estado: () => R, cmd, LACOS, TX, inst: abaInst });

// ================================================================ estado ao vivo
const es = new EventSource('api/eventos');
es.addEventListener('v', (m) => vr.poses(JSON.parse(m.data)));
es.onmessage = (m) => { Q = JSON.parse(m.data); R = Q.r; if (!tendPausa || true) registrar(); cena.atualizar(R); };
let tPinta = 0;
function pintar(agora) {
  requestAnimationFrame(pintar); if (!R || agora - tPinta < 100) return; tPinta = agora;
  poe($('#sTempo'), String(R.tempo));
  const aba = $('.abas button.on').dataset.aba, vis = !document.body.classList.contains('sem-paineis');
  if (vis) { if (aba === 'malhas') pintarMalhas(); else if (aba === 'sint') pintarSintonia(); else if (aba === 'proc') pintarProcesso(); else if (aba === 'inv') pintarInversor(); else if (aba === 'inst') abaInst.pintar(); else if (aba === 'aula') pintarAula(); else if (aba === 'clp') pintarClp(); pintarInstrumentos(); }
  if (aba === 'clp' && vis) { for (const m of INFO.escrita) { const td = $(`[data-e=${m.nome}]`); if (td) td.textContent = valorMapa(m); } const lv = { FY_01: R.at.FV.u, TY_01: R.at.TY.u }; for (const m of INFO.leitura) { const td = $(`[data-l=${m.nome}]`); if (td) td.textContent = R.comando === 'clp' && lv[m.nome] != null ? Math.round(lv[m.nome] * m.escala) : '—'; } }
  inter.pintar(vis ? aba : ''); desenharTendencia(); if (!$('#sin').hidden) sin.atualizar(R);
}
function valorMapa(m) { const k = { FIT_01: 'FIT', PT_01: 'PT', LT_01: 'LT1', LT_02: 'LT2', TT_01: 'TT', TT_02: 'TT2', ZT_01: 'ZT' }[m.nome]; if (k) { const o = R.tx[k]; return Math.max(0, Math.round((o.lo + (o.hi - o.lo) * (o.mA - 4) / 16) * m.escala)); } const b = { LSH_01: R.lsh, LSL_01: R.lsl, FSL_01: R.fsl, TSHH_01: R.termico, K2_AQUEC: R.k2 }; if (m.nome in b) return b[m.nome] ? 1 : 0; if (m.nome === 'SI_01') return Math.round(Math.abs(R.inv.f) * 10); if (m.nome === 'II_01') return Math.round(R.inv.i * 100); return '—'; }
requestAnimationFrame(pintar);
