// Bancada de sensores: cola da tela. Estado ao vivo por SSE, abas da lateral (Sensores, Ajuste, Esteira, Missões),
// cena 3D, bancada de ligação e editor Ladder.
import { criarProcesso3D } from './processo3d.js';
import { criarLigacao } from './ligacao.js';
import { criarLadder } from './ladder.js';
import { MISSOES } from './missoes.js';
import { criarVisorSensor } from './visor3d.js';
import { motor, criarBancadaDeTeste } from './motor.js';
import { preferenciaImagem, gravarPreferenciaImagem } from './render3d.js';
import { criarExplicacao, TEXTO } from './explica.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const guarda = { ler(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, por(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
const fmt = (v, casas = 1) => Number(v).toFixed(casas).replace('.', ',');

function toast(msg, tipo = '') {
  const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg; $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('some'), 4200); setTimeout(() => t.remove(), 4800);
}
const api = {
  avisar(msg) { toast(msg, 'alerta'); },
  imagemCaiu() { toast('O 3D ficou lento neste computador: a imagem passou para o modo leve. Para voltar, escolha "alta" em Imagem.', 'alerta'); $('#selImagem').value = 'auto'; },
  async enviar(c) {
    try {
      const r = motor.comando(c);
      if (r.msg) toast(r.msg, r.ok === false ? 'erro' : '');
      return r;
    } catch (e) { toast('Sem resposta do simulador.', 'erro'); return { ok: false }; }
  },
};

const F = motor.fixos();
const SENS = Object.fromEntries(F.sensores.map((s) => [s.id, s]));
const PECA = Object.fromEntries(F.pecas.map((p) => [p.id, p]));
let S = null, estSel = guarda.ler('bs.est', 1), filtro = { grupo: 'Todos', fab: 'Todos', saida: 'Todas' }, aberto = null;

const p3d = criarProcesso3D($('#cena3d'), F, api);
const lig = criarLigacao($('#doca-ligacao'), F, api);
const lad = criarLadder($('#doca-ladder'), F, api);

// ---------------------------------------------------------------- abas, doca e vistas
function aba(nome) { $$('#abasLado button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome)); $$('.lado .painel').forEach((p) => { p.hidden = p.id !== 'aba-' + nome; }); guarda.por('bs.aba', nome); }
$('#abasLado').addEventListener('click', (ev) => { if (ev.target.dataset.aba) aba(ev.target.dataset.aba); });
function doca(nome) { $$('#abasDoca [data-doca]').forEach((b) => b.classList.toggle('ativa', b.dataset.doca === nome)); $$('.doca-corpo').forEach((p) => { p.hidden = p.id !== 'doca-' + nome; }); if ($('#palco').dataset.tam === 'min') tamanho('meio'); }
function tamanho(t) { $('#palco').dataset.tam = t; $$('#abasDoca [data-tam]').forEach((b) => b.classList.toggle('ativa', b.dataset.tam === t)); guarda.por('bs.tam', t); }
$('#abasDoca').addEventListener('click', (ev) => { if (ev.target.dataset.doca) doca(ev.target.dataset.doca); if (ev.target.dataset.tam) tamanho(ev.target.dataset.tam); });
tamanho(guarda.ler('bs.tam', 'meio'));
$('#vistas').addEventListener('click', (ev) => { if (ev.target.dataset.vista) { vr.sairDoEspelho(); p3d.vista(ev.target.dataset.vista); } });   // escolher uma vista tira a tela do espelho do óculos
$('#chkFeixes').addEventListener('change', (ev) => p3d.feixes(ev.target.checked));
$('#operar').addEventListener('pointerdown', (ev) => { const b = ev.target.dataset.botao; if (!b) return; api.enviar({ cmd: 'botao', b, v: true }); const solta = () => { api.enviar({ cmd: 'botao', b, v: false }); window.removeEventListener('pointerup', solta); }; window.addEventListener('pointerup', solta); });
$('#btnAjuda').addEventListener('click', () => { $('#ajuda').hidden = false; });
$('#fechaAjuda').addEventListener('click', () => { $('#ajuda').hidden = true; guarda.por('bs.viuAjuda', 1); });
if (!guarda.ler('bs.viuAjuda', 0)) $('#ajuda').hidden = false;

// ---------------------------------------------------------------- aba Sensores
const etiqueta = (s) => `<span class="tag ${s.saida}">${s.saida === 'PP' ? 'push-pull' : s.saida}</span>`;
function fichaHtml(s) {
  return `<table>
      <tr><th>Alcance</th><td>${s.alcanceTxt}${s.alvo ? ` (${s.alvo})` : ''}</td></tr>
      ${s.luz ? `<tr><th>Luz</th><td>${s.luz}</td></tr>` : ''}
      <tr><th>Saída</th><td>${s.saida === 'PP' ? 'push-pull (PNP/NPN)' : s.saida + ' coletor aberto'}, ${s.carga}</td></tr>
      <tr><th>Alimentação</th><td>${s.alimentacao}</td></tr>
      <tr><th>Ajuste</th><td>${s.ajusteTxt}</td></tr>
      <tr><th>Cabo</th><td>${s.fios.map((f) => `<span class="fio-cor ${f.cor}"></span>${f.cor}: ${f.fn}`).join('<br>')}</td></tr>
      <tr><th>Indicadores</th><td>${s.leds.map((l) => `<span class="ponto ${l.cor}"></span>${l.nome}`).join('<br>')}</td></tr>
    </table>
    <p>${s.obs}</p><p class="fonte">Dados: ${s.fonte}.</p>`;
}
function desenharSensores() {
  const cont = $('#aba-sensores');
  const grupos = ['Todos', ...new Set(F.sensores.map((s) => s.grupo))], fabs = ['Todos', ...new Set(F.sensores.map((s) => s.fab))];
  const lista = F.sensores.filter((s) => (filtro.grupo === 'Todos' || s.grupo === filtro.grupo) && (filtro.fab === 'Todos' || s.fab === filtro.fab) && (filtro.saida === 'Todas' || s.saida === filtro.saida));
  cont.innerHTML = `
    <h3>Estações da esteira</h3>
    <div class="estacoes">${S.est.map((e, n) => {
      if (!e) return `<div class="estc vazia"><b>E${n + 1}</b><span>vazia</span></div>`;
      const s = SENS[e.id];
      return `<div class="estc ${e.dica.nivel}"><b>E${n + 1}</b><span><strong>${s.fab} ${s.modelo}</strong><small>${s.nomeTipo} ${etiqueta(s)}</small></span>
        <button class="mini" data-ir="${n + 1}" title="Ajustar este sensor">Ajustar</button><button class="mini" data-rem="${n + 1}" title="Tirar o sensor da estação">✕</button></div>`;
    }).join('')}</div>
    <h3>Catálogo <small>${lista.length} de ${F.sensores.length} modelos</small></h3>
    <div class="filtros">
      <div>${grupos.map((g) => `<button class="${filtro.grupo === g ? 'sel' : ''}" data-f="grupo" data-v="${g}">${g}</button>`).join('')}</div>
      <div>${fabs.map((g) => `<button class="${filtro.fab === g ? 'sel' : ''}" data-f="fab" data-v="${g}">${g}</button>`).join('')}
        <i></i>${['Todas', 'PNP', 'NPN', 'PP'].map((g) => `<button class="${filtro.saida === g ? 'sel' : ''}" data-f="saida" data-v="${g}">${g === 'PP' ? 'push-pull' : g}</button>`).join('')}</div>
    </div>
    <div class="catalogo">${lista.map((s) => `
      <div class="item ${aberto === s.id ? 'aberto' : ''}" data-id="${s.id}">
        <div class="cab"><span class="fab ${s.fab}">${s.fab}</span><b>${s.modelo}</b>${etiqueta(s)}<small>${s.nomeTipo} · ${s.alcanceTxt}</small></div>
        ${aberto === s.id ? `<div class="ficha">${fichaHtml(s)}
          <div class="instalar"><button class="botao" data-det="${s.id}">Ver em 3D e como funciona</button></div>
          <div class="instalar">Instalar na estação ${[1, 2, 3, 4].map((n) => `<button class="botao ${F.proc.funcoes[n - 1].tipos.includes(s.tipo) ? 'indicada' : ''}" data-inst="${n}" title="E${n}: ${F.proc.funcoes[n - 1].nome}">E${n}</button>`).join('')}</div>
          <p class="indic">${F.proc.funcoes.map((f, n) => (f.tipos.includes(s.tipo) ? `<b>E${n + 1} ${f.curto.toLowerCase()}</b>` : '')).filter(Boolean).join(' e ') || 'nenhuma'}: onde este tipo de sensor costuma trabalhar nesta linha. As outras estações servem para comparar.</p>
        </div>` : ''}
      </div>`).join('')}</div>`;
}
$('#aba-sensores').addEventListener('click', (ev) => {
  const t = ev.target;
  if (t.dataset.f) { filtro[t.dataset.f] = t.dataset.v; return desenharSensores(); }
  if (t.dataset.det) return abrirDetalhe(t.dataset.det);
  if (t.dataset.inst) { const id = t.closest('.item').dataset.id; estSel = +t.dataset.inst; guarda.por('bs.est', estSel); api.enviar({ cmd: 'instalar', est: estSel, id }).then(() => { p3d.vista('e' + estSel); doca('ligacao'); }); return; }
  if (t.dataset.rem) return api.enviar({ cmd: 'remover', est: +t.dataset.rem });
  if (t.dataset.ir) { estSel = +t.dataset.ir; guarda.por('bs.est', estSel); chaveAjuste = ''; aba('ajuste'); p3d.vista('e' + estSel); return; }
  const item = t.closest('.item .cab'); if (item) { const id = item.parentNode.dataset.id; aberto = aberto === id ? null : id; desenharSensores(); }
});

// ---------------------------------------------------------------- aba Ajuste
let chaveAjuste = '', explAj = null;
const corLed = { laranja: '#ff8a1e', verde: '#35d04a', amarelo: '#ffd21e', vermelho: '#ff3b30', azul: '#2f8bff' };
const luzLed = (x, y, cor, on, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${on ? corLed[cor] : '#3a3d40'}" stroke="#111" stroke-width="1"/>${on ? `<circle cx="${x}" cy="${y}" r="${r + 4}" fill="${corLed[cor]}" opacity=".28"/>` : ''}`;
function frente(s, e) {
  const v = e.leds; let h = '';
  if (s.corpo === 'retangular') {
    const ang = -115 + 230 * e.trim, cor = s.familia === 'E3Z' ? '#2a2d31' : '#7d8a94';
    h = `<rect x="70" y="14" width="220" height="118" rx="10" fill="${cor}" stroke="#111" stroke-width="2"/><text x="84" y="36" class="marca-s">${s.fab.toUpperCase()}</text><text x="276" y="36" text-anchor="end" class="modelo-s">${s.modelo}</text>
      ${luzLed(104, 62, 'laranja', v.op, 7)}${luzLed(104, 96, 'verde', v.est, 7)}<text x="118" y="66" class="leg">${s.familia === 'E3Z' ? 'operação' : 'saída'}</text><text x="118" y="100" class="leg">estável</text>
      ${v.rx !== undefined ? `${luzLed(104, 122, 'vermelho', v.rx, 5)}<text x="118" y="126" class="leg">luz recebida</text>` : ''}
      <g class="trimpot" data-ctl="trim"><circle cx="208" cy="80" r="27" fill="#d9d2b8" stroke="#55524a" stroke-width="2"/><g transform="rotate(${ang} 208 80)"><rect x="205" y="57" width="6" height="26" rx="2" fill="#2b2b2b"/></g>
        <path d="M185.6 97.6 A29 29 0 1 1 230.4 97.6" fill="none" stroke="#fff8" stroke-width="2"/><text x="180" y="118" class="leg">MIN</text><text x="222" y="118" class="leg">MAX</text></g>
      <g class="chaveld" data-ctl="modo"><rect x="246" y="56" width="32" height="50" rx="4" fill="#15171a" stroke="#888"/><rect x="250" y="${e.modo === 'L' ? 60 : 83}" width="24" height="19" rx="3" fill="#e9e9e2"/><text x="262" y="52" text-anchor="middle" class="leg">L·ON</text><text x="262" y="120" text-anchor="middle" class="leg">D·ON</text></g>`;
  } else if (s.corpo === 'w16') {
    h = `<rect x="70" y="14" width="220" height="118" rx="12" fill="#1b62a6" stroke="#0b2c4d" stroke-width="2"/><rect x="70" y="14" width="220" height="24" rx="10" fill="#d8dbd8"/><text x="84" y="31" class="marca-s escuro">SICK</text><text x="276" y="31" text-anchor="end" class="modelo-s escuro">${s.modelo.split('-')[0]}</text>
      ${luzLed(100, 64, 'verde', v.pw, 7)}${luzLed(100, 98, 'amarelo', v.luz, 7)}<text x="114" y="68" class="leg">alimentação</text><text x="114" y="102" class="leg">luz recebida</text>
      <text x="232" y="58" text-anchor="middle" class="leg">BluePilot</text>${[0, 1, 2, 3].map((i) => luzLed(205 + i * 18, 74, 'azul', i < v.bp, 6)).join('')}
      ${s.ajuste === 'teach-turn' ? `<g class="teach" data-ctl="teach"><circle cx="232" cy="106" r="15" fill="#2b3035" stroke="#9aa" stroke-width="2"/><path d="M225 106h14M232 99v14" stroke="#cfd6d2" stroke-width="2.4"/></g><text x="252" y="110" class="leg">Teach</text>` : ''}`;
  } else if (s.corpo === 'amplificador') {
    const n = (x) => String(Math.round(x)).padStart(4, ' ');
    h = `<rect x="20" y="24" width="320" height="100" rx="8" fill="#24272a" stroke="#000" stroke-width="2"/><text x="32" y="44" class="marca-s">OMRON</text><text x="330" y="44" text-anchor="end" class="modelo-s">${s.modelo.split(' ')[0]}</text>
      ${luzLed(40, 74, 'laranja', v.op, 6)}<text x="40" y="94" text-anchor="middle" class="leg">OUT</text>
      <rect x="58" y="52" width="150" height="40" rx="4" fill="#0a0c0d" stroke="#444"/><text x="64" y="63" class="leg mini">limiar</text><text x="136" y="63" class="leg mini">nível de luz</text>
      <text x="126" y="86" text-anchor="end" class="seg verde">${e.energ ? n(e.fib.thr) : ''}</text><text x="202" y="86" text-anchor="end" class="seg vermelho">${e.energ ? (e.fib.tune ? '2Pnt' : n(e.fib.nivel)) : ''}</text>
      <text x="64" y="112" class="leg">${e.modo === 'L' ? 'L (Light-ON)' : 'D (Dark-ON)'}</text>
      ${[['UP', 224, '▲'], ['DOWN', 248, '▼'], ['MODE', 273, 'MODE'], ['LD', 298, 'L/D'], ['TUNE', 323, 'TUNE']].map(([t, x, r]) => `<g class="tecla" data-tecla="${t}"><rect x="${x - 11}" y="${t === 'TUNE' ? 54 : 58}" width="23" height="${t === 'TUNE' ? 36 : 28}" rx="4" fill="${t === 'TUNE' ? '#2f7fd6' : '#4a4f55'}" stroke="#111"/><text x="${x}" y="${t === 'TUNE' ? 76 : 76}" text-anchor="middle" class="tx-tecla ${r.length > 3 ? 'p' : ''}">${r}</text></g>`).join('')}
      <text x="273" y="112" text-anchor="middle" class="leg mini">TUNE com peça, TUNE sem peça</text>`;
  } else {
    const cap = s.tipo === 'capacitivo', ponta = s.fab === 'SICK' ? '#1b62a6' : cap ? '#3f4449' : '#e8730c';
    h = `<rect x="60" y="50" width="200" height="46" fill="${cap && s.familia === 'E2K' ? '#2e3236' : 'url(#rosca)'}" stroke="#555" stroke-width="1.5"/><rect x="44" y="50" width="18" height="46" rx="3" fill="${ponta}" stroke="#333"/>
      <rect x="150" y="42" width="16" height="62" rx="2" fill="#b9bec2" stroke="#555"/><rect x="186" y="42" width="16" height="62" rx="2" fill="#b9bec2" stroke="#555"/>
      <path d="M260 73 C290 73 300 90 340 96" fill="none" stroke="#55595c" stroke-width="9" stroke-linecap="round"/>
      ${luzLed(240, 60, s.leds[0].cor, v.op, 6)}<text x="70" y="38" class="marca-s escuro">${s.fab.toUpperCase()} ${s.modelo}</text><text x="52" y="116" text-anchor="middle" class="leg escuro">face</text>
      <text x="240" y="116" text-anchor="middle" class="leg escuro">${s.rosca}${s.faceado ? ' faceado' : ' não faceado'}</text>`;
  }
  return `<svg viewBox="0 0 360 140" class="frente"><defs><pattern id="rosca" width="6" height="46" patternUnits="userSpaceOnUse"><rect width="6" height="46" fill="#c9c5b6"/><path d="M0 0L6 46" stroke="#a09c8d" stroke-width="1.4"/></pattern></defs>${h}</svg>`;
}
function medidor(e, s) {
  // escala logarítmica: 0,1x a 100x o limiar
  const pos = (x) => Math.max(0, Math.min(100, ((Math.log10(Math.max(0.1, Math.min(100, x))) + 1) / 3) * 100));
  const rot = s.optico ? 'Sinal recebido' : 'Alcance ÷ folga';
  return `<div class="medidor"><div class="rotm">${rot}: <b>${e.energ ? fmt(e.sinal, e.sinal < 10 ? 2 : 0) + ' × o limiar' : 'sensor desligado'}</b> ${e.energ ? `<span class="${e.estavel ? 'ok' : 'ruim'}">${e.estavel ? 'estável' : 'instável: perto demais do limiar'}</span>` : ''}</div>
    <div class="barra"><div class="zona" style="left:${pos(0.8)}%;width:${pos(1.2) - pos(0.8)}%"></div><div class="lim" style="left:${pos(1)}%"></div><div class="agulha" style="left:${pos(e.energ ? e.sinal : 0.1)}%"></div></div>
    <div class="escala"><span>0,1</span><span>1 (limiar)</span><span>10</span><span>100</span></div></div>`;
}
function desenharAjuste(forcar = false) {
  const cont = $('#aba-ajuste'), e = S.est[estSel - 1];
  const chave = `${estSel}|${e ? e.id : ''}`;
  if (chave !== chaveAjuste || forcar) {
    chaveAjuste = chave;
    const pilulas = `<div class="pilulas">${[1, 2, 3, 4].map((n) => `<button class="${n === estSel ? 'sel' : ''}" data-est="${n}">E${n}${S.est[n - 1] ? '' : ' ·'}</button>`).join('')}</div>`;
    const fn = F.proc.funcoes[estSel - 1], funcao = `<p class="funcao"><b>E${estSel} · ${fn.nome}.</b> ${fn.texto}</p>`;
    if (!e) { cont.innerHTML = pilulas + funcao + `<p class="dica">A estação E${estSel} está vazia. Escolha um sensor na aba Sensores.</p>`; return; }
    const s = SENS[e.id], f = s.faixa;
    cont.innerHTML = `${pilulas}${funcao}
      <h3>${s.fab} ${s.modelo} ${etiqueta(s)}</h3><p class="dica">${s.nomeTipo}. ${s.ajusteTxt}.</p>
      <div id="ajFrente"></div><div id="ajMedidor"></div><div id="ajMotivo"></div>
      <div class="ctrl">
        ${s.ajuste === 'trimpot' ? `<label>Trimpot de sensibilidade <output id="oTrim"></output><input type="range" id="rTrim" min="0" max="1" step="0.005"></label><div class="linha"><span><b>Chave de operação</b></span><button class="botao seg" data-modo="L" title="Light-ON: a saída liga quando o receptor vê luz">L·ON</button><button class="botao seg" data-modo="D" title="Dark-ON: a saída liga quando o receptor fica sem luz">D·ON</button></div>` : ''}
        ${s.ajuste === 'teach-turn' ? `<label>Teach-Turn: distância de corte <output id="oDset"></output><input type="range" id="rDset" min="50" max="${s.dn}" step="5"></label><div class="linha"><button class="botao" data-acao="teach">Teach (apertar com a peça na frente)</button></div>` : ''}
        ${s.ajuste === 'pot-cap' ? `<label>Potenciômetro de sensibilidade <output id="oCap"></output><input type="range" id="rCap" min="0" max="1" step="0.01"></label>` : ''}
        ${s.ajuste === 'botoes' ? `<p class="dica">Smart Tuning de 2 pontos: aperte <b>TUNE</b> com a peça, depois <b>TUNE</b> sem a peça (ou o contrário). ▲ e ▼ mexem no limiar à mão. <b>L/D</b> troca Light-ON por Dark-ON.</p>` : ''}
        <label>${f.rotulo} <output id="oDist"></output><input type="range" id="rDist" min="${f.min}" max="${f.max}" step="${f.passo}"></label>
        ${s.optico && s.tipo !== 'bgs' ? `<label>Desalinhamento do feixe <output id="oAlinh"></output><input type="range" id="rAlinh" min="-10" max="10" step="0.5"></label>` : ''}
      </div>
      <h3>Como funciona <small>ao vivo</small></h3>
      <canvas class="explica" id="ajCanvas"></canvas>
      <div class="linha"><button class="botao destaque" data-acao="ajuste3d" title="Aproxima a câmera do sensor: arraste o trimpot, clique na chave, no Teach e nas teclas">Ajustar no 3D</button><button class="botao" data-acao="detalhe">Ver no estúdio</button></div>
      <p class="dica">No 3D: <b>arraste</b> o trimpot ou o botão giratório para os lados e <b>clique</b> na chave, no Teach e nas teclas. No amplificador de fibra, clique na tampa para abrir.</p>
      <h3>Peça de teste na frente do sensor</h3>
      <div class="pecas-teste">${F.pecas.map((p) => `<button data-teste="${p.id}" title="${p.nome}"><i style="background:${p.cor}"></i>${p.curto}</button>`).join('')}<button data-teste="" class="tirar">Tirar a peça</button></div>
      <div class="linha"><button class="botao" data-acao="gabarito">Ligar este sensor (gabarito)</button><button class="botao" data-acao="ver">Ver no 3D</button></div>`;
    const liga = (id, campo, conv = Number) => { const r = $(id); if (r) r.addEventListener('input', () => { api.enviar({ cmd: 'ajuste', est: estSel, campo, valor: conv(r.value) }); }); };
    liga('#rTrim', 'trim'); liga('#rDset', 'dset'); liga('#rCap', 'cap'); liga('#rDist', 'dist'); liga('#rAlinh', 'alinh');
    explAj = criarExplicacao($('#ajCanvas'));
  }
  if (!e) return;
  const s = SENS[e.id];
  const poe = (id, v) => { const r = $(id); if (r && document.activeElement !== r) r.value = v; };
  poe('#rTrim', e.trim); poe('#rDset', e.dset); poe('#rCap', e.cap); poe('#rDist', e.dist); poe('#rAlinh', e.alinh);
  const txt = (id, t) => { const o = $(id); if (o) o.textContent = t; };
  txt('#oTrim', `${Math.round(e.trim * 100)} %`); txt('#oDset', `${e.dset} mm`); txt('#oCap', `${fmt(e.capMm)} mm`); txt('#oAlinh', `${fmt(e.alinh)}°`);
  txt('#oDist', e.dist >= 1000 ? `${fmt(e.dist / 1000, 2)} m` : `${fmt(e.dist, e.dist < 40 && !s.optico ? 1 : 0)} mm`);
  $$('[data-modo]', cont).forEach((b) => b.classList.toggle('sel', b.dataset.modo === e.modo));
  const kf = JSON.stringify([e.leds, e.trim, e.modo, e.fib, e.energ]);
  const fr = $('#ajFrente'); if (fr.dataset.k !== kf) { fr.dataset.k = kf; fr.innerHTML = frente(s, e); }
  $('#ajMedidor').innerHTML = medidor(e, s);
  const pn = e.peca ? PECA[e.peca].nome : 'nenhuma peça na frente';
  $('#ajMotivo').innerHTML = `<div class="estado"><span class="st ${e.bk ? 'on' : ''}">Saída ${e.bk ? 'LIGADA' : 'desligada'}</span><span>${s.optico ? (e.ativo ? 'recebendo luz' : 'sem luz') : (e.ativo ? 'detectando' : 'não detecta')}</span><span>${pn}</span></div>
    ${e.motivo ? `<div class="aviso">${e.motivo}</div>` : ''}<div class="dg ${e.dica.nivel}"><span>${e.dica.txt}</span></div>`;
  $$('[data-teste]', cont).forEach((b) => b.classList.toggle('sel', !!b.dataset.teste && b.dataset.teste === e.peca));
  if (explAj) explAj.definir(s.tipo, { peca: e.peca ? PECA[e.peca] : null, ativo: e.ativo, saida: e.bk });
}
$('#aba-ajuste').addEventListener('pointerdown', (ev) => {
  const t = ev.target;
  const tecla = t.closest('[data-tecla]'); if (tecla) return api.enviar({ cmd: 'tecla', est: estSel, tecla: tecla.dataset.tecla });
  if (t.closest('[data-ctl="modo"]')) return api.enviar({ cmd: 'ajuste', est: estSel, campo: 'modo', valor: S.est[estSel - 1].modo === 'L' ? 'D' : 'L' });
  if (t.closest('[data-ctl="teach"]')) return api.enviar({ cmd: 'teach', est: estSel });
  const tp = t.closest('[data-ctl="trim"]');
  if (tp) {                                         // girar o trimpot com o mouse
    const mover = (e2) => { const r = $('#ajFrente svg').getBoundingClientRect(), k = r.width / 360; const a = Math.atan2(e2.clientX - (r.left + 208 * k), -(e2.clientY - (r.top + 80 * k))) * 180 / Math.PI; api.enviar({ cmd: 'ajuste', est: estSel, campo: 'trim', valor: Math.max(0, Math.min(1, (a + 115) / 230)) }); };
    const fim = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fim); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fim); mover(ev);
  }
});
$('#aba-ajuste').addEventListener('click', (ev) => {
  const t = ev.target;
  if (t.dataset.est) { estSel = +t.dataset.est; guarda.por('bs.est', estSel); desenharAjuste(true); p3d.vista('e' + estSel); return; }
  if (t.dataset.modo) return api.enviar({ cmd: 'ajuste', est: estSel, campo: 'modo', valor: t.dataset.modo });
  const bt = t.closest('[data-teste]'); if (bt) return api.enviar(bt.dataset.teste ? { cmd: 'pecaTeste', est: estSel, mat: bt.dataset.teste } : { cmd: 'tirarPecaDe', est: estSel });
  if (t.dataset.acao === 'teach') return api.enviar({ cmd: 'teach', est: estSel });
  if (t.dataset.acao === 'gabarito') return api.enviar({ cmd: 'gabarito', est: estSel }).then(() => doca('ligacao'));
  if (t.dataset.acao === 'ver') return p3d.vista('e' + estSel);
  if (t.dataset.acao === 'ajuste3d') return p3d.vista('a' + estSel);
  if (t.dataset.acao === 'detalhe') return abrirDetalhe(S.est[estSel - 1].id);
});

// ---------------------------------------------------------------- janela "Sensor em detalhe"
let visor = null, explWs = null, wsId = null, wsAba = 'func';
function estacaoDo(id) { const n = S.est[estSel - 1] && S.est[estSel - 1].id === id ? estSel - 1 : S.est.findIndex((e) => e && e.id === id); return n >= 0 ? S.est[n] : null; }
// ---------------------------------------------------------------- bancada de teste do estúdio: o sensor sozinho, com fonte, objeto, distância e ajuste
let bt = null, chaveTst = '';
function prepararTeste(id) {
  if (!bt) { bt = criarBancadaDeTeste(); visor.aoAjustarNoTeste((c) => (c.cmd === 'fonteAlternar' ? bt.comando({ cmd: 'fonte', ligada: !bt.estado().fonte.ligada }) : bt.comando(Object.assign({ est: 1 }, c)))); setInterval(atualizarTeste, 100); }
  const s = SENS[id], ligada = bt.estado().fonte.ligada; bt.comando({ cmd: 'tirarPecas' }); bt.comando({ cmd: 'instalar', est: 1, id }); bt.comando({ cmd: 'gabarito', est: 1 }); bt.comando({ cmd: 'fonte', ligada });
  bt.comando({ cmd: 'ajuste', est: 1, campo: 'dist', valor: ['indutivo', 'capacitivo'].includes(s.tipo) ? s.faixa.max : ['retro', 'barreira', 'fibra-barreira'].includes(s.tipo) ? 400 : Math.min(300, s.faixa.max) });
  chaveTst = '';
}
function htmlTeste(s) {
  const passante = ['retro', 'barreira', 'fibra-barreira'].includes(s.tipo), cursor = (id, min, max, passo) => `<div class="vel"><input type="range" id="${id}" min="${min}" max="${max}" step="${passo}"><output id="${id}Txt"></output></div>`;
  let aj = '';
  if (s.ajuste === 'trimpot' || (s.ajuste === 'teach-turn' && s.tipo !== 'bgs')) aj += `<label>Sensibilidade</label>${cursor('tsTrim', 0, 100, 1)}`;
  if (s.tipo === 'bgs') aj += `<label>Distância de corte (Teach-Turn)</label>${cursor('tsDset', s.dmin || 0, s.dn, 1)}`;
  if (s.ajuste === 'teach-turn') aj += '<div class="linha"><button class="botao" data-tt="1">Teach (com o objeto na frente)</button></div>';
  if (s.logica === 'LD') aj += '<div class="linha"><button class="botao" data-tm="L">L·ON (liga com luz)</button><button class="botao" data-tm="D">D·ON (liga sem luz)</button></div>';
  if (s.ajuste === 'pot-cap') aj += `<label>Potenciômetro de sensibilidade</label>${cursor('tsCap', 0, 100, 1)}`;
  if (s.ajuste === 'botoes') aj += '<div class="linha"><button class="botao destaque" data-tk="TUNE">TUNE</button><button class="botao" data-tk="UP">▲</button><button class="botao" data-tk="DOWN">▼</button><button class="botao" data-tk="LD">L/D</button></div><p class="dica">Smart Tuning de 2 pontos: TUNE sem objeto, ponha o objeto, TUNE de novo.</p>';
  if (!aj) aj = '<p class="dica">Este modelo não tem ajuste: o alcance é fixo.</p>';
  return `<div class="tst">
    <p class="dica">O sensor já está ligado numa fonte 24 V DC e numa lâmpada de teste (H1). Ligue a fonte aqui ou clicando nela no 3D.</p>
    <div class="linha"><button class="botao" id="tsFonte"></button><span class="chip" id="tsSaida"></span></div>
    <h3>Objeto na frente do sensor</h3>
    <div class="pecas-teste">${F.pecas.map((p) => `<button data-tp="${p.id}" title="${p.nome}"><i style="background:${p.cor}"></i>${p.curto}</button>`).join('')}<button class="tirar" data-tp="">Sem objeto</button></div>
    <h3>${s.faixa.rotulo}</h3>${cursor('tsDist', s.faixa.min, s.faixa.max, s.faixa.passo)}
    ${passante ? `<p class="dica">No desenho, o ${s.tipo === 'retro' ? 'refletor' : 'outro lado'} fica sempre perto. A conta usa a distância do cursor.</p>` : ''}
    <h3>Ajuste do sensor</h3>${aj}
    ${s.ajuste === 'nenhum' ? '' : '<p class="dica">Também dá para ajustar no 3D: arraste o trimpot ou o botão giratório e clique na chave, no Teach e nas teclas.</p>'}
    <h3>Resultado</h3><div id="tsRes"></div></div>`;
}
function atualizarTeste() {
  if (!bt || !visor || $('#winSensor').hidden || wsAba !== 'teste') return;
  const T = bt.estado(), e = T.est[0], s = SENS[wsId]; if (!e || e.id !== wsId) return;
  const ok = T.fonte.ligada && !T.fonte.curto; visor.teste(e); visor.estado(e, ok);
  if (chaveTst !== wsId) { chaveTst = wsId; $('#wsTexto').innerHTML = htmlTeste(s); }
  const por = (id, v, txt) => { const c = $('#' + id); if (!c) return; if (document.activeElement !== c) c.value = v; $('#' + id + 'Txt').textContent = txt; };
  por('tsDist', e.dist, `${String(e.dist).replace('.', ',')} mm`); por('tsTrim', Math.round(e.trim * 100), `${Math.round(e.trim * 100)} %`); por('tsDset', e.dset, `${Math.round(e.dset)} mm`); por('tsCap', Math.round(e.cap * 100), `${fmt(e.capMm, 1)} mm`);
  $('#tsFonte').textContent = T.fonte.ligada ? 'Fonte 24 V ligada (clique: desliga)' : 'Ligar a fonte 24 V'; $('#tsFonte').classList.toggle('destaque', !T.fonte.ligada);
  $('#tsSaida').textContent = !e.energ ? 'sensor sem alimentação' : e.bk ? 'SAÍDA LIGADA' : 'saída desligada'; $('#tsSaida').className = 'chip ' + (!e.energ ? '' : e.bk ? 'ok' : 'alerta');
  $$('#wsTexto [data-tp]').forEach((b) => b.classList.toggle('sel', (b.dataset.tp || null) === (e.peca || null))); $$('#wsTexto [data-tm]').forEach((b) => b.classList.toggle('sel', b.dataset.tm === e.modo));
  const fio = !e.energ ? 'sem tensão' : s.saida === 'NPN' ? (e.bk ? '0 V (o sensor puxa para o negativo)' : 'aberto') : (e.bk ? '+24 V' : '0 V');
  const sinal = s.corpo === 'amplificador' ? `nível ${e.fib.nivel}, limiar ${e.fib.thr}` : s.optico ? `${fmt(e.sinal, 2)} × o limiar` : `${fmt(e.sinal, 2)} × o necessário`;
  $('#tsRes').innerHTML = `<table class="mat res"><tr><td>${s.optico ? 'Luz recebida' : 'Efeito do objeto'}</td><td><b>${e.energ ? sinal : '—'}</b></td></tr><tr><td>O sensor</td><td><b>${!e.energ ? 'está desligado' : e.ativo ? 'detecta' : 'não detecta'}</b></td></tr><tr><td>Fio preto (saída ${s.saida === 'PP' ? 'push-pull' : s.saida})</td><td><b>${fio}</b></td></tr><tr><td>Entrada %${e.dica.end || '—'} do CLP</td><td><b>${T.clp.on && e.dica.entrada !== undefined && T.clp.I[e.dica.entrada] ? 'ligada' : 'desligada'}</b></td></tr></table>`;
  const k = `${e.peca}|${e.ativo}|${e.bk}`; if (k !== atualizarTeste.k) { atualizarTeste.k = k; explWs.definir(s.tipo, { peca: e.peca ? PECA[e.peca] : null, ativo: e.ativo, saida: e.bk }); }
}
$('#wsTexto').addEventListener('click', (ev) => {
  if (wsAba !== 'teste' || !bt) return; const t = ev.target.closest('button'); if (!t) return; const C = (c) => bt.comando(Object.assign({ est: 1 }, c));
  if (t.id === 'tsFonte') C({ cmd: 'fonte', ligada: !bt.estado().fonte.ligada });
  else if (t.dataset.tp !== undefined) { visor.trocar(t.dataset.tp || null); }
  else if (t.dataset.tm) C({ cmd: 'ajuste', campo: 'modo', valor: t.dataset.tm });
  else if (t.dataset.tt) { const r = C({ cmd: 'teach' }); if (r && r.msg) toast(r.msg, r.ok === false ? 'erro' : ''); }
  else if (t.dataset.tk) C({ cmd: 'tecla', tecla: t.dataset.tk });
  atualizarTeste();
});
$('#wsTexto').addEventListener('input', (ev) => {
  if (wsAba !== 'teste' || !bt) return; const m = { tsDist: ['dist', 1], tsTrim: ['trim', 100], tsDset: ['dset', 1], tsCap: ['cap', 100] }[ev.target.id]; if (!m) return;
  bt.comando({ cmd: 'ajuste', est: 1, campo: m[0], valor: ev.target.value / m[1] }); atualizarTeste();
});
function desenharDetalhe() {
  $$('#wsAbas button').forEach((b) => b.classList.toggle('ativa', b.dataset.ws === wsAba));
  if (wsAba === 'teste') { $('#wsCanvas').hidden = false; chaveTst = ''; atualizarTeste.k = null; atualizarTeste(); return; }
  visor.teste(null);
  const s = SENS[wsId], e = estacaoDo(wsId), vivo = e ? { peca: e.peca ? PECA[e.peca] : null, ativo: e.ativo, saida: e.bk } : null;
  const chave = wsAba === 'saida' ? `saida-${s.saida}` : s.tipo, [tit, tx] = TEXTO[chave];
  $('#wsCanvas').hidden = wsAba === 'ficha';
  if (wsAba !== 'ficha') explWs.definir(chave, vivo);
  $('#wsTexto').innerHTML = wsAba === 'ficha' ? `<div class="ficha">${fichaHtml(s)}</div>` : `<h3>${tit}</h3><p>${tx}</p><p class="dica">${e ? 'A animação acompanha a estação da bancada onde este sensor está instalado.' : 'Demonstração. Instale o sensor numa estação para a animação acompanhar a bancada.'}</p>`;
}
function listaDoEstudio() {
  const grupos = {}; for (const s of F.sensores) (grupos[s.nomeTipo] = grupos[s.nomeTipo] || []).push(s);
  $('#wsListaModelos').innerHTML = Object.entries(grupos).map(([nome, l]) => `<h4>${nome}</h4>` + l.map((s) => `<button data-det="${s.id}" class="${s.id === wsId ? 'sel' : ''}"><span class="fab ${s.fab}">${s.fab}</span>${s.modelo.split(' + ')[0]} <small>${s.saida === 'PP' ? 'push-pull' : s.saida}</small></button>`).join('')).join('');
}
function abrirDetalhe(id) {
  const w = $('#winSensor'); w.hidden = false; p3d.pausa(true); wsId = id; wsAba = 'teste';
  if (!visor) { visor = criarVisorSensor($('#ws3d'), F); explWs = criarExplicacao($('#wsCanvas')); visor.aoPararDeGirar(() => { $('#wsGira').checked = false; }); }
  const s = SENS[id]; $('#wsTitulo').textContent = `${s.fab} ${s.modelo} · ${s.nomeTipo}`;
  visor.mostrar(s); prepararTeste(id); rotulosDoEstudio(); $('#wsGira').checked = true; visor.girar(true); listaDoEstudio(); desenharDetalhe.k = null; desenharDetalhe(); if (wsAba === 'teste') visor.vista('teste');
  const sel = $('#wsListaModelos .sel'); if (sel) sel.scrollIntoView({ block: 'nearest' });
}
$('#wsFechar').addEventListener('click', () => { $('#winSensor').hidden = true; p3d.pausa(false); });
function rotulosDoEstudio() { const n = $('#wsNomes').checked, m = $('#wsMedidas').checked; if (visor) { visor.nomes(n); visor.medidas(m); } $('#wsAltNomes').textContent = n ? 'Ocultar nomes' : 'Mostrar nomes'; $('#wsAltMedidas').textContent = m ? 'Ocultar medidas' : 'Mostrar medidas'; guarda.por('bs.estNomes', n); guarda.por('bs.estMedidas', m); }
$('#wsNomes').checked = guarda.ler('bs.estNomes', true); $('#wsMedidas').checked = guarda.ler('bs.estMedidas', true);
$('#wsNomes').addEventListener('change', rotulosDoEstudio); $('#wsMedidas').addEventListener('change', rotulosDoEstudio);
$('#wsAltNomes').addEventListener('click', () => { $('#wsNomes').checked = !$('#wsNomes').checked; rotulosDoEstudio(); });
$('#wsAltMedidas').addEventListener('click', () => { $('#wsMedidas').checked = !$('#wsMedidas').checked; rotulosDoEstudio(); });
$('#chkRotulos').checked = guarda.ler('bs.rotulos', true); $('#cena3d').classList.toggle('sem-rotulos', !$('#chkRotulos').checked);
$('#chkRotulos').addEventListener('change', (ev) => { $('#cena3d').classList.toggle('sem-rotulos', !ev.target.checked); guarda.por('bs.rotulos', ev.target.checked); });
$('#wsGira').addEventListener('change', (ev) => visor && visor.girar(ev.target.checked));
$('#wsArrumar').addEventListener('click', () => visor && visor.arrumar());
$('#wsVistas').addEventListener('click', (ev) => { if (ev.target.dataset.q && visor) visor.vista(ev.target.dataset.q); });
$('#wsAbas').addEventListener('click', (ev) => { if (ev.target.dataset.ws) { wsAba = ev.target.dataset.ws; desenharDetalhe(); if (wsAba === 'teste') visor.vista('teste'); } });
$('#winSensor').addEventListener('click', (ev) => { const b = ev.target.closest('[data-det]'); if (b) abrirDetalhe(b.dataset.det); });
// janelas laterais do estúdio: caixas de marcar na barra de cima e uma "orelha" na beirada de cada janela; a escolha fica guardada
function ladosDoEstudio() { const l = $('#wsLista').checked, e = $('#wsExplica').checked; $('#winSensor').classList.toggle('sem-lista', !l); $('#winSensor').classList.toggle('sem-lado', !e); $('#wsOcLista').firstChild.textContent = l ? '◀' : '▶'; $('#wsOcExplica').firstChild.textContent = e ? '▶' : '◀'; guarda.por('bs.estLista', l); guarda.por('bs.estExplica', e); window.dispatchEvent(new Event('resize')); }
$('#wsLista').checked = guarda.ler('bs.estLista', true); $('#wsExplica').checked = guarda.ler('bs.estExplica', true);
$('#wsLista').addEventListener('change', ladosDoEstudio); $('#wsExplica').addEventListener('change', ladosDoEstudio);
$('#wsOcLista').addEventListener('click', () => { $('#wsLista').checked = !$('#wsLista').checked; ladosDoEstudio(); }); $('#wsOcExplica').addEventListener('click', () => { $('#wsExplica').checked = !$('#wsExplica').checked; ladosDoEstudio(); });
ladosDoEstudio();
p3d.aoPorta((v) => { $('#btnPorta').textContent = v ? 'Fechar quadro' : 'Abrir quadro'; $('#btnTampa').hidden = !v; }); p3d.aoJanela((v) => $('#btnTampa').classList.toggle('ativo', v));
$('#btnTampa').addEventListener('click', () => p3d.janela(!p3d.janelaAberta()));
$('#btnPorta').addEventListener('click', () => { const v = !p3d.portaAberta(); p3d.porta(v); if (!v && ($('#btnLigar3d').classList.contains('ativo') || $('#btnMedir3d').classList.contains('ativo'))) modo3d(null); p3d.vista('painel'); });
const TXT_LIGAR = $('#dica-ligar').innerHTML;
/** Modo da cena no painel: null (normal), 'ligar' (fazer os fios) ou 'medir' (multímetro). */
function modo3d(m) {
  $('#btnLigar3d').classList.toggle('ativo', m === 'ligar'); $('#btnLigar3d').textContent = m === 'ligar' ? 'Sair da ligação 3D' : 'Ligar no 3D';
  $('#btnMedir3d').classList.toggle('ativo', m === 'medir'); $('#btnMedir3d').textContent = m === 'medir' ? 'Guardar o multímetro' : 'Multímetro 3D';
  p3d.medir(false); p3d.ligar3d(!!m); p3d.medir(m === 'medir'); $('#dica-ligar').hidden = !m; $('#lbCanaleta').hidden = !m; if (m === 'ligar') $('#dica-ligar').innerHTML = TXT_LIGAR;
  if (m === 'ligar' && S && !S.est.some((e) => e)) toast('Instale um sensor numa estação: as pontas do cabo dele aparecem no painel.', 'alerta');
}
const ligar3d = (v) => modo3d(v ? 'ligar' : null);
api.medida = (html) => { if ($('#btnMedir3d').classList.contains('ativo')) $('#dica-ligar').innerHTML = html; };
$('#btnLigar3d').addEventListener('click', () => modo3d($('#btnLigar3d').classList.contains('ativo') ? null : 'ligar'));
$('#btnMedir3d').addEventListener('click', () => modo3d($('#btnMedir3d').classList.contains('ativo') ? null : 'medir'));
$('#vistas').addEventListener('click', (ev) => { if (ev.target.dataset.vista && ($('#btnLigar3d').classList.contains('ativo') || $('#btnMedir3d').classList.contains('ativo'))) modo3d(null); }, true);
$('#chkCanaleta').checked = guarda.ler('bs.canaleta', true); p3d.canaleta($('#chkCanaleta').checked);
$('#chkCanaleta').addEventListener('change', (ev) => { p3d.canaleta(ev.target.checked); guarda.por('bs.canaleta', ev.target.checked); });
$('#vistas').addEventListener('click', (ev) => { if (ev.target.dataset.vista && $('#btnLigar3d').classList.contains('ativo')) ligar3d(false); }, true);
function painelDaEsquerda(fora) { document.body.classList.toggle('sem-lado', fora); $('#btnLado').textContent = fora ? '▶ Painel' : '◀ Painel'; $('#orelhaLado').firstChild.textContent = fora ? '▶' : '◀'; guarda.por('bs.semLado', fora); window.dispatchEvent(new Event('resize')); }
$('#btnLado').addEventListener('click', () => painelDaEsquerda(!document.body.classList.contains('sem-lado'))); $('#orelhaLado').addEventListener('click', () => painelDaEsquerda(!document.body.classList.contains('sem-lado')));
if (guarda.ler('bs.semLado', false)) painelDaEsquerda(true);
$('#btnEstudio').addEventListener('click', () => { const e = S && S.est[estSel - 1]; abrirDetalhe(e ? e.id : (S && S.est.find((x) => x) || {}).id || F.sensores[0].id); });
$('#selImagem').value = preferenciaImagem();
$('#selImagem').addEventListener('change', (ev) => { gravarPreferenciaImagem(ev.target.value); p3d.imagem(ev.target.value); if (visor) visor.imagem(ev.target.value); });


// ---------------------------------------------------------------- aba Esteira
let chavePecas = '';
function desenharPecas() {
  const cont = $('#aba-pecas'), P = S.proc, chave = P.fila.join(',') + P.auto;
  if (chave !== chavePecas) {
    chavePecas = chave;
    cont.innerHTML = `
      <h3>Operação</h3>
      <div class="linha"><button class="pb verde" data-botao="b1">B1 LIGA</button><button class="pb vermelho" data-botao="b2">B2 DESLIGA</button></div>
      <p class="dica">As botoeiras estão ligadas em I0.0 e I0.1. Quem liga a esteira é o programa do CLP (Q0.0).</p>
      <h3>Velocidade da esteira</h3>
      <div class="vel"><input type="range" id="velEsteira" min="${Math.round(F.proc.velMin * 100)}" max="${Math.round(F.proc.velMax * 100)}" step="1" value="${Math.round(P.vref * 100)}"><output id="velTxt"></output></div>
      <div class="linha">${[6, 12, 18, 24, 30].map((v) => `<button class="botao" data-vel="${v}">${v}</button>`).join('')}<span class="dica">cm/s</span></div>
      <p class="dica" id="velDica"></p>
      <h3>Alimentador de peças</h3>
      <label class="chave"><input type="checkbox" id="chkAuto" ${P.auto ? 'checked' : ''}> Soltar peças sozinho enquanto a esteira roda</label>
      <p class="dica">Sequência do alimentador (marque as peças que entram):</p>
      <div class="fila">${F.pecas.map((p) => `<label><input type="checkbox" data-fila="${p.id}" ${P.fila.includes(p.id) ? 'checked' : ''}><i style="background:${p.cor}"></i>${p.curto}</label>`).join('')}</div>
      <h3>Soltar uma peça agora</h3>
      <div class="pecas-teste">${F.pecas.map((p) => `<button data-soltar="${p.id}" title="${p.nome}"><i style="background:${p.cor}"></i>${p.curto}</button>`).join('')}</div>
      <div class="linha"><button class="botao" data-acao="tirar">Tirar todas as peças</button><button class="botao" data-acao="zerar">Zerar contagem</button></div>
      <h3>Contagem</h3><div id="contagem"></div>
      <h3>O que cada peça é para cada sensor</h3>
      <table class="mat"><tr><th>Peça</th><th title="Luz que a superfície devolve">Reflete</th><th title="Luz que atravessa">Atravessa</th><th title="Fator de redução para o indutivo (aço = 1)">Indutivo</th><th title="Fator para o capacitivo (metal aterrado = 1)">Capacitivo</th></tr>
        ${F.pecas.map((p) => `<tr><td><i style="background:${p.cor}"></i>${p.curto}</td><td>${Math.round(p.rho * 100)} %</td><td>${Math.round(p.tau * 100)} %</td><td>${p.metal ? fmt(p.metal, 2) : '—'}</td><td>${fmt(p.cap, 2)}</td></tr>`).join('')}</table>`;
  }
  { const d = F.proc.expulsor - F.proc.estacoes[3], t = d / P.vref, sl = $('#velEsteira'); if (document.activeElement !== sl) sl.value = Math.round(P.vref * 100);
    $('#velTxt').textContent = `${Math.round(P.vref * 100)} cm/s`;
    $('#velDica').innerHTML = `Da E4 ao expulsor são ${Math.round(d * 100)} cm: nesta velocidade a peça leva <b>${fmt(t, 1)} s</b>. No programa de separação, o tempo PT do temporizador T1 precisa ser esse (o programa pronto usa 1,8 s, certo para 12 cm/s). Numa máquina real, quem muda a velocidade é um inversor de frequência no lugar do contator K1.`; }
  $('#contagem').innerHTML = `<table class="mat cont"><tr><th>Peça</th><th>Separadas</th><th>Passaram</th></tr>${F.pecas.map((p) => `<tr><td><i style="background:${p.cor}"></i>${p.curto}</td><td>${P.sep[p.id] || 0}</td><td>${P.pass[p.id] || 0}</td></tr>`).join('')}</table>`;
}
$('#aba-pecas').addEventListener('click', (ev) => {
  const t = ev.target.closest('button') || ev.target;
  if (t.dataset.soltar) return api.enviar({ cmd: 'soltar', mat: t.dataset.soltar });
  if (t.dataset.acao === 'tirar') return api.enviar({ cmd: 'tirarPecas' });
  if (t.dataset.acao === 'zerar') return api.enviar({ cmd: 'zerar' });
});
$('#aba-pecas').addEventListener('input', (ev) => { if (ev.target.id === 'velEsteira') api.enviar({ cmd: 'velocidade', valor: ev.target.value / 100 }); });
$('#aba-pecas').addEventListener('click', (ev) => { if (ev.target.dataset.vel) api.enviar({ cmd: 'velocidade', valor: ev.target.dataset.vel / 100 }); });
$('#aba-pecas').addEventListener('change', (ev) => {
  if (ev.target.id === 'chkAuto' || ev.target.dataset.fila) { const fila = $$('[data-fila]:checked').map((c) => c.dataset.fila); api.enviar({ cmd: 'auto', ligado: $('#chkAuto').checked, fila: fila.length ? fila : undefined }); }
});
$('#aba-pecas').addEventListener('pointerdown', (ev) => { const b = ev.target.dataset.botao; if (!b) return; api.enviar({ cmd: 'botao', b, v: true }); const solta = () => { api.enviar({ cmd: 'botao', b, v: false }); window.removeEventListener('pointerup', solta); }; window.addEventListener('pointerup', solta); });

// ---------------------------------------------------------------- aba Missões
const feitas = guarda.ler('bs.missoes', {}), mem = {};
let chaveMis = '';
function desenharMissoes() {
  let mudou = false;
  for (const m of MISSOES) if (!feitas[m.id]) { mem[m.id] = mem[m.id] || {}; let ok = false; try { ok = m.check(S, mem[m.id], { SENS, PECA }); } catch (e) { ok = false; } if (ok) { feitas[m.id] = 1; mudou = true; toast(`Missão cumprida: ${m.titulo}`, 'ok'); } }
  if (mudou) guarda.por('bs.missoes', feitas);
  const chave = Object.keys(feitas).join(',');
  if (chave === chaveMis && $('#aba-missoes').innerHTML) return; chaveMis = chave;
  const n = MISSOES.filter((m) => feitas[m.id]).length;
  $('#aba-missoes').innerHTML = `<h3>Missões <small>${n} de ${MISSOES.length}</small></h3><div class="progresso"><div style="width:${(n / MISSOES.length) * 100}%"></div></div>
    <ol class="missoes">${MISSOES.map((m) => `<li class="${feitas[m.id] ? 'feita' : ''}"><b>${m.titulo}</b><p>${m.texto}</p><details><summary>Dica</summary><p>${m.dica}</p></details></li>`).join('')}</ol>
    <button class="botao" id="zeraMissoes">Recomeçar as missões</button>`;
}
$('#aba-missoes').addEventListener('click', (ev) => { if (ev.target.id === 'zeraMissoes') { for (const k in feitas) delete feitas[k]; for (const k in mem) delete mem[k]; guarda.por('bs.missoes', feitas); chaveMis = 'x'; desenharMissoes(); } });

// ---------------------------------------------------------------- topo
function topo() {
  const C = S.clp, chip = (id, txt, cls) => { const c = $(id); c.textContent = txt; c.className = 'chip ' + cls; };
  chip('#chipFonte', S.fonte.curto ? 'Fonte: CURTO' : S.fonte.ligada ? 'Fonte 24 Vcc ligada' : 'Fonte desligada', S.fonte.curto ? 'erro' : S.fonte.ligada ? 'ok' : 'alerta');
  chip('#chipClp', !C.on ? 'S7-1200 sem alimentação' : C.run ? 'S7-1200 em RUN' : 'S7-1200 em STOP', !C.on ? 'erro' : C.run ? 'ok' : 'alerta');
  chip('#chipEsteira', S.proc.v > 0.001 ? `Esteira ${Math.round(S.proc.v * 100)} cm/s` : 'Esteira parada', S.proc.v > 0.001 ? 'ok' : '');
  $('#chipI').innerHTML = 'I0 ' + C.I.slice(0, 8).map((b, i) => `<i class="${C.on && b ? 'on' : ''}" title="%I0.${i}"></i>`).join('') + '<b></b>I8 ' + C.I.slice(8).map((b, i) => `<i class="${C.on && b ? 'on' : ''}" title="%I8.${i}"></i>`).join('');
  $('#chipQ').innerHTML = 'Q0 ' + C.Q.map((b, i) => `<i class="q ${C.on && b ? 'on' : ''}" title="Q0.${i} ${F.saidas[i]}"></i>`).join('');
  $$('[data-botao]').forEach((b) => b.classList.toggle('apertado', !!S.botoes[b.dataset.botao]));
}

// ---------------------------------------------------------------- realidade virtual: janela do QR Code, espelho do óculos e comandos que vêm do óculos
// A simulação roda nesta página. Por isso é ela que conta ao óculos o que está acontecendo (publica o estado, e o servidor
// repassa aos celulares) e é ela que executa o que a pessoa de óculos aciona, pelo mesmo caminho de um clique nesta tela.
// Só existe com o servidor do simulador de pé (HUB ou INICIAR_REALIDADE_VIRTUAL.bat), e só na tela aberta no próprio computador que o iniciou:
// o servidor marca a página que entrega com <meta name="sim-servidor" content="local">. Aberto com dois cliques (ou publicado na
// internet), o arquivo não tem para quem publicar; aberto em outro computador da rede ("remoto"), roda outra bancada, que o óculos não vê.
const MARCA = /^https?:$/.test(location.protocol) ? (document.querySelector('meta[name="sim-servidor"]') || {}).content || '' : '', TEM_SERVIDOR = MARCA === 'local';
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'bsPC' }), cena: p3d, chave: 'bs' }); ligarMesaVR();
p3d.aoSairDoEspelho(() => vr.sairDoEspelho());                                    // arrastar a cena com o mouse devolve a câmera ao aluno
let oculos = 0, publicando = false, dona = true, permitido = guarda.ler('bs.vrPermitir', true) !== false;   // oculos: celulares com a página da realidade virtual aberta · dona: esta janela é a que fala com os óculos
const NEGADO = 'O professor desligou os comandos pelo óculos. Você continua vendo tudo.';
const postar = (rota, obj) => fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
/** Manda o estado da bancada para os óculos (20 vezes por segundo, só com alguém ligado; se o envio anterior ainda não terminou, pula este). */
function publicarParaOculos() {
  if (!TEM_SERVIDOR || !dona || !oculos || publicando || !S) return; publicando = true;
  postar('api/vr/estado', { S, comandos: permitido }).catch(() => {}).finally(() => { publicando = false; });
}
function mandarPermissao() { if (TEM_SERVIDOR && dona) postar('api/vr/permitir', { on: permitido }).catch(() => {}); }
$('#vrPermitir').checked = permitido;
$('#vrPermitir').addEventListener('change', (ev) => { permitido = ev.target.checked; guarda.por('bs.vrPermitir', permitido); mandarPermissao(); toast(permitido ? 'Quem está de óculos pode comandar a bancada.' : 'Comandos pelo óculos desligados: quem está de óculos só observa.', permitido ? '' : 'alerta'); });
// aviso do que o óculos fez: um só, que se renova (ajustar um sensor pelo olhar manda vários comandos seguidos)
let avisoOculos = null, tAvisoOculos = [];
function avisarDoOculos(msg, tipo) {
  if (!avisoOculos || !avisoOculos.isConnected) { avisoOculos = document.createElement('div'); $('#toasts').appendChild(avisoOculos); }
  const t = avisoOculos; t.className = 'toast ' + tipo; t.textContent = 'Pelo óculos: ' + msg; tAvisoOculos.forEach(clearTimeout);
  tAvisoOculos = [setTimeout(() => t.classList.add('some'), 4200), setTimeout(() => { t.remove(); if (avisoOculos === t) avisoOculos = null; }, 4800)];
}
/** O que o óculos pode acionar: operar a bancada. Fios, programa do CLP, instalar e apagar ficam só nesta tela. O servidor já conferiu; aqui confere de novo. */
function descreverDoOculos(c) {
  const e = Number.isInteger(c.est) && c.est >= 1 && c.est <= 4 ? `E${c.est}` : null;
  if (c.cmd === 'botao' && (c.b === 'b1' || c.b === 'b2')) return c.b === 'b1' ? 'botão B1 LIGA apertado' : 'botão B2 DESLIGA apertado';
  if (c.cmd === 'fonte' && typeof c.ligada === 'boolean') return c.ligada ? 'disjuntor Q1 ligado' : 'disjuntor Q1 desligado';
  if (c.cmd === 'ajuste' && e && typeof c.valor === 'number' && c.campo === 'trim') return `${e} · sensibilidade em ${Math.round(c.valor * 100)} %`;
  if (c.cmd === 'ajuste' && e && typeof c.valor === 'number' && c.campo === 'cap') return `${e} · alcance em ${Math.round(c.valor * 100)} % do curso`;
  if (c.cmd === 'ajuste' && e && typeof c.valor === 'number' && c.campo === 'dset') return `${e} · corte em ${Math.round(c.valor)} mm`;
  if (c.cmd === 'ajuste' && e && c.campo === 'modo' && (c.valor === 'L' || c.valor === 'D')) return `${e} · chave em ${c.valor === 'D' ? 'D·ON' : 'L·ON'}`;
  if (c.cmd === 'teach' && e) return `Teach no sensor da ${e}`;
  if (c.cmd === 'tecla' && e && ['TUNE', 'UP', 'DOWN', 'LD', 'MODE'].includes(c.tecla)) return `${e} · tecla ${{ TUNE: 'TUNE', UP: '▲', DOWN: '▼', LD: 'L/D', MODE: 'MODE' }[c.tecla]} do amplificador`;
  return null;
}
function executarDoOculos(d) {
  const c = d && d.c, txt = c && typeof c === 'object' ? descreverDoOculos(c) : null; let r;
  if (!permitido) r = { ok: false, msg: NEGADO };
  else if (!txt) r = { ok: false, msg: 'comando que o óculos não pode dar' };
  else if (c.cmd === 'botao') { r = motor.comando({ cmd: 'botao', b: c.b, v: true }); setTimeout(() => motor.comando({ cmd: 'botao', b: c.b, v: false }), 300); }   // um toque: aperta e solta
  else if (c.cmd === 'fonte') r = motor.comando({ cmd: 'fonte', ligada: c.ligada });
  else if (c.cmd === 'ajuste') r = motor.comando({ cmd: 'ajuste', est: c.est, campo: c.campo, valor: c.valor });
  else if (c.cmd === 'teach') r = motor.comando({ cmd: 'teach', est: c.est });
  else r = motor.comando({ cmd: 'tecla', est: c.est, tecla: c.tecla });
  if (permitido && txt) avisarDoOculos(txt + (r.msg ? ' · ' + r.msg : ''), r.ok === false ? 'erro' : '');
  postar('api/vr/resposta', { n: d.n, ok: r.ok !== false, msg: r.msg || '' }).catch(() => {});
}
if (TEM_SERVIDOR) {
  const consultar = async () => { try { oculos = (await (await fetch('api/vr')).json()).conectados || 0; } catch (e) { oculos = 0; } };
  consultar(); setInterval(consultar, 2000);
  const corrente = new EventSource('api/vr/comandos');                             // o servidor só entrega esta corrente à tela aberta neste computador
  corrente.addEventListener('open', mandarPermissao);                              // se o simulador reiniciar, a chave do professor continua como ele deixou
  corrente.addEventListener('v', (m) => { try { vr.poses(JSON.parse(m.data)); } catch (e) { /* linha incompleta */ } });
  corrente.addEventListener('c', (m) => { let d = null; try { d = JSON.parse(m.data); } catch (e) { return; } executarDoOculos(d); });
  // Duas janelas deste simulador abertas no mesmo navegador rodariam duas bancadas, e os óculos veriam as duas se alternando.
  // A que foi aberta por último fica com os óculos; a outra para de publicar e de executar comandos.
  if (window.BroadcastChannel) { const canal = new BroadcastChannel('bs.vr'); canal.postMessage('assumi');
    canal.onmessage = () => { if (!dona) return; dona = false; corrente.close(); vr.sairDoEspelho(); vr.fechar();
      $('#btVR').onclick = () => toast('A realidade virtual está com a outra janela deste simulador, a que foi aberta por último. Feche uma das duas.', 'alerta'); }; }
} else $('#btVR').onclick = () => toast(MARCA === 'remoto' ? 'A realidade virtual abre na tela do computador onde o simulador foi iniciado (o do professor): é a bancada de lá que o óculos mostra.'
  : 'A realidade virtual funciona quando o simulador é iniciado pelo HUB de Simuladores ou pelo INICIAR_REALIDADE_VIRTUAL.bat (que vem na pasta do simulador). Aberto direto pelo arquivo, não há servidor para o celular se ligar.', 'alerta');

// ---------------------------------------------------------------- estado ao vivo
let revSens = -1;
function receber(novo) {
  S = novo;
  p3d.atualizar(S); lig.atualizar(S); lad.atualizar(S); topo(); publicarParaOculos();
  const ks = S.rev + '|' + S.est.map((e) => (e ? e.dica.nivel : '')).join('');
  if (ks !== revSens) { revSens = ks; desenharSensores(); }
  if (!$('#aba-ajuste').hidden) desenharAjuste(); else chaveAjuste = '';
  if (!$('#aba-pecas').hidden) desenharPecas(); else chavePecas = '';
  desenharMissoes();
  if (visor && !$('#winSensor').hidden && wsAba !== 'teste') { const e = estacaoDo(wsId); visor.estado(e, S.fonte.ligada && !S.fonte.curto); const k = e ? `${e.peca}|${e.ativo}|${e.bk}` : '-'; if (k !== desenharDetalhe.k) { desenharDetalhe.k = k; desenharDetalhe(); } }
}
receber(motor.estado());
aba(guarda.ler('bs.aba', 'sensores'));
motor.aoEstado(receber);
