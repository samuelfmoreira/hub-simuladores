// Tela do simulador: painéis, instrumentos, aula, missões, falhas e rede. A física roda no servidor (src/nucleo.js).
import { criarCena } from './cena.js';
import { AULA, MISSOES } from './aula.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)
import { ligarClpv } from '../clpv/clpv.js';

const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const fmt = (v, d) => (Number.isFinite(v) ? v : 0).toFixed(d == null ? 2 : d).replace('.', ',');
const guarda = { ler: (k, p) => { try { const v = localStorage.getItem('vc.' + k); return v == null ? p : JSON.parse(v); } catch (e) { return p; } }, por: (k, v) => { try { localStorage.setItem('vc.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
let Q = null, INFO = null, cena = null, vr = null, abaAtual = guarda.ler('aba', 'operar'), selPorta = null, passoAula = guarda.ler('aula', 0);
const hist = [];

// ---------- comunicação ----------
const post = (url, o) => fetch(url, { method: 'POST', body: JSON.stringify(o || {}) }).then((r) => r.json()).catch(() => ({ ok: false, msg: 'Sem resposta do simulador.' }));
async function cmd(c) { const r = await post('/api/cmd', c); if (r.msg) toast(r.msg, r.ok ? 'ok' : 'erro'); return r; }
function toast(msg, tipo) {
  const el = document.createElement('div'); el.className = 'toast ' + (tipo || ''); el.textContent = msg; const cx = $('#avisos');
  while (cx.children.length > 2) cx.firstChild.remove(); cx.appendChild(el); setTimeout(() => el.remove(), 4200);
}

// ---------- peças de tela ----------
function manom(id, max, titulo) {
  let t = '';
  for (let k = 0; k <= max * 10; k++) { const a = (-135 + 270 * k / (max * 10)) * Math.PI / 180, g = k % 10 === 0, m = k % 5 === 0, r1 = g ? 36 : m ? 40 : 42; t += `<line x1="${50 + r1 * Math.sin(a)}" y1="${50 - r1 * Math.cos(a)}" x2="${50 + 45 * Math.sin(a)}" y2="${50 - 45 * Math.cos(a)}" stroke="#222" stroke-width="${g ? 1.6 : 0.7}"/>`; if (g) t += `<text x="${50 + 28 * Math.sin(a)}" y="${53 - 28 * Math.cos(a)}" font-size="9" text-anchor="middle" fill="#111" font-weight="700">${k / 10}</text>`; }
  return `<div class="manom"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#aab2ba"/><circle cx="50" cy="50" r="46" fill="#fbfbf8"/>${t}<text x="50" y="74" font-size="7" text-anchor="middle" fill="#333">kgf/cm²</text><g id="${id}n"><polygon points="48.6,56 51.4,56 50.5,10 49.5,10" fill="#c22"/></g><circle cx="50" cy="50" r="4" fill="#222"/></svg><b id="${id}v">0,00</b><span>${titulo}</span></div>`;
}
const agulha = (id, v, max) => { const n = $('#' + id + 'n'); if (n) n.setAttribute('transform', `rotate(${-135 + 270 * Math.max(-0.02, Math.min(1.03, v / max))} 50 50)`); const t = $('#' + id + 'v'); if (t) t.textContent = fmt(v, 2); };
const bt = (rot, c, cls) => `<button class="${cls || ''}" data-cmd='${JSON.stringify(c)}'>${rot}</button>`;

function montar() {
  $('#aba-operar').innerHTML = `
  <div class="cartao"><h3>Ar comprimido <span id="sAr" class="selo"></span></h3>
    <div class="linha"><button id="bRede" class="pri">Abrir rede de ar</button><span class="cresce"></span><span class="nota">rede: <b class="num" id="vRede">0,0</b> kgf/cm²</span></div>
    <div class="linha"><label>Filtro regulador</label></div>
    <div class="linha">${bt('−0,5', { t: 'regDelta', d: -0.5 })}${bt('−0,05', { t: 'regDelta', d: -0.05 })}<span class="visor cresce" id="vReg">1,40<small>kgf/cm²</small></span>${bt('+0,05', { t: 'regDelta', d: 0.05 })}${bt('+0,5', { t: 'regDelta', d: 0.5 })}</div>
    <p class="nota">O manual pede no mínimo 1,4 kgf/cm² e sempre acima do fim da faixa da mola (aqui 0,2 a 1,0).</p></div>
  <div class="cartao"><h3>Sinal 4–20 mA <span id="sSinal" class="selo"></span></h3>
    <div class="linha"><button data-chave="LOCAL" class="cresce">Local · calibrador</button><button data-chave="REMOTO" class="cresce">Remoto · CLP</button></div>
    <div class="linha"><span class="visor" id="vmA">4,00<small>mA</small></span><dl class="par cresce"><dt>sinal</dt><dd id="vSig">0,0 %</dd><dt>tensão nos bornes</dt><dd id="vV">1,00 V</dd></dl></div>
    <div class="linha" id="pontos">${[4, 8, 12, 16, 20].map((m) => `<button class="cresce" data-ma="${m}">${m}</button>`).join('')}</div>
    <div class="linha"><button data-mad="-1">−1</button><button data-mad="-0.1">−0,1</button><input class="cresce" id="rmA" type="range" min="4" max="20" step="0.05" value="4"><button data-mad="0.1">+0,1</button><button data-mad="1">+1</button></div></div>
  <div class="cartao"><h3>Circuito de água <span id="sBomba" class="selo"></span></h3>
    <div class="linha">${bt('Ligar bomba', { t: 'bomba', v: true }, 'verde cresce')}${bt('Desligar', { t: 'bomba', v: false }, 'perigo cresce')}</div>
    <div class="linha"><label>Obturador</label><select id="sTrim" class="cresce"><option value="igual">Igual porcentagem (50:1)</option><option value="linear">Linear</option><option value="rapida">Abertura rápida</option></select></div></div>
  <div class="cartao"><h3>Situação</h3><div id="cAvisos"></div></div>`;

  $('#aba-pos').innerHTML = `
  <div class="cartao"><h3>Como o posicionador trabalha</h3>${esquema()}
    <p class="nota">A corrente gera força no motor de torque. A palheta fecha ou abre o bico, o relé piloto amplifica e manda ar ao atuador. A haste move a alavanca, que estica a mola de realimentação até equilibrar a força do sinal.</p></div>
  <div class="cartao"><h3>Ajustes internos <span id="sTampa" class="selo"></span></h3>
    <div class="linha"><button id="bTampa" class="pri cresce">Abrir a tampa</button><button id="bAM" class="cresce">Chave A/M</button></div>
    <div class="linha"><label>Zero</label><span class="cresce"></span>${bt('−1', { t: 'zero', d: -1 })}${bt('−0,1', { t: 'zero', d: -0.1 })}<b class="num" id="vZero" style="min-width:64px;text-align:center">0,0</b>${bt('+0,1', { t: 'zero', d: 0.1 })}${bt('+1', { t: 'zero', d: 1 })}</div>
    <div class="linha"><label>Span</label><span class="cresce"></span>${bt('−1', { t: 'span', d: -0.01 })}${bt('−0,1', { t: 'span', d: -0.001 })}<b class="num" id="vSpan" style="min-width:64px;text-align:center">100,0</b>${bt('+0,1', { t: 'span', d: 0.001 })}${bt('+1', { t: 'span', d: 0.01 })}</div>
    <div class="linha"><button id="bTrava" class="cresce">Trava do span</button><button id="bOrif" class="cresce">Orifício</button></div>
    <div class="linha"><label>Pino da alavanca na marca</label><select id="sPino" class="cresce"><option value="20">10~20 mm (certo para 19 mm)</option><option value="30">30 mm</option><option value="40">40 mm</option><option value="60">60 mm</option></select></div>
    <p class="nota">Zero com 4 mA; span com 20 mA. Mexer no span desloca o zero: repita até os dois conferirem e aperte a trava.</p></div>
  <div class="cartao"><h3>Tabela de calibração (5 pontos) <span id="sTab" class="selo"></span></h3>
    <div class="linha">${[4, 8, 12, 16, 20].map((m) => `<button class="cresce" data-ma="${m}">${m} mA</button>`).join('')}</div>
    <div id="tabela"></div>
    <div class="linha">${bt('Anotar ponto', { t: 'registrar' }, 'pri cresce')}${bt('Limpar', { t: 'limparTabela' })}${bt('Descalibrar (treino)', { t: 'descalibrar' })}</div>
    <p class="nota">Suba 4→20 mA e desça 20→4 mA, parando em cada ponto. Aprovado com erro e histerese até ±1 % (dados do manual).</p></div>`;

  $('#aba-lig').innerHTML = `
  <div class="cartao"><h3>Mangueiras e fios</h3><div id="svgLig"></div>
    <p class="nota">Clique em um ponto e depois em outro para ligar. Clique em uma linha para soltar. Azul é ar; vermelho e preto, o laço 4–20 mA.</p>
    <div class="linha">${bt('Soltar tudo (montar do zero)', { t: 'desmontar' }, 'cresce')}${bt('Gabarito', { t: 'gabarito' }, 'pri')}</div></div>
  <div class="cartao"><h3>O que a bancada diz</h3><div id="cAvisos2"></div></div>`;

  $('#aba-missoes').innerHTML = `<div class="cartao"><h3>Missões <span id="sMis" class="selo"></span></h3><div id="listaMis"></div><div class="linha">${bt('Zerar missões', { t: 'zerarMissoes' })}</div></div>`;
  $('#aba-falhas').innerHTML = `
  <div class="cartao"><h3>Diagnóstico</h3><p>O simulador esconde uma falha. Observe pressões, corrente e posição, e diga qual é.</p>
    <div class="linha">${bt('Falha surpresa', { t: 'surpresa' }, 'pri cresce')}</div>
    <div class="linha"><select id="sDiag" class="cresce"></select><button id="bDiag">Responder</button></div><div id="estDiag" class="nota"></div></div>
  <div class="cartao"><h3>Aplicar falhas (instrutor)</h3><div id="listaFalhas"></div></div>`;
  $('#aba-clp').innerHTML = `
  <div class="cartao"><h3>Demonstração <span id="sDemo" class="selo"></span></h3>
    <p>Sem CLP na mesa? O ajuste rápido liga um CLP interno (Modbus TCP de verdade) com um PI de vazão.</p>
    <div class="linha"><button id="bDemo" class="pri cresce">Ajuste rápido: demonstração</button></div>
    <div id="cxDemo" hidden><div class="linha"><label>Set point de vazão</label><span class="cresce"></span><b class="num" id="vSp">3,00</b> m³/h</div>
      <input id="rSp" type="range" min="0" max="6" step="0.05" value="3">
      <div class="linha"><button id="bAuto" class="cresce">Automático</button><label>Saída manual</label><input id="rMv" type="range" min="0" max="100" step="1" value="0" style="width:90px"></div>
      <dl class="par"><dt>PV (vazão lida)</dt><dd id="vPv">0,00 m³/h</dd><dt>MV (saída do PI)</dt><dd id="vMv">0,0 %</dd></dl></div></div>
  <div class="cartao"><h3>Seu CLP (Modbus TCP) <span id="sClp" class="selo"></span></h3>
    <p class="nota">O simulador é o cliente (mestre). No CODESYS, adicione um <b>Modbus TCP Slave Device</b> e importe <a href="/docs/GVL_SIM.st" target="_blank" style="color:#7db9f5">GVL_SIM.st</a>. Exemplo de PI: <a href="/docs/PRG_EXEMPLO.st" target="_blank" style="color:#7db9f5">PRG_EXEMPLO.st</a>.</p>
    <div class="linha"><label>IP do CLP</label><input id="iHost" type="text" class="cresce" inputmode="decimal"></div>
    <div class="linha"><label>Porta</label><input id="iPorta" type="number" style="width:84px"><label>Unidade</label><input id="iUn" type="number" style="width:64px"><span class="cresce"></span><button id="bClp" class="pri">Conectar</button></div>
    <div id="estClp" class="nota"></div></div>
  <div class="cartao"><h3>Mapa de dados</h3><div id="mapa"></div><p class="nota">Criar todos os endereços no CLP é opcional: o que faltar fica de fora e a conexão continua.</p></div>
  <div class="cartao"><h3>Mensagens</h3><div class="log" id="log"></div></div>`;

  $('#instrumentos').innerHTML = `
  <div class="cartao"><h3>Posição da haste <span id="sEst" class="selo"></span></h3>
    <div class="linha"><span class="visor cresce" id="vPos">0,0<small>%</small></span><span class="num" id="vMm">0,0 mm</span></div>
    <div class="barra"><i id="bPos"></i><u id="bRef"></u></div><p class="nota">Traço amarelo: posição pedida pelo sinal.</p></div>
  <div class="cartao"><h3>Manômetros padrão</h3><div class="grade2">${manom('gS', 4, 'suprimento')}${manom('gO', 2, 'OUT1 → atuador')}</div>
    <dl class="par"><dt>força do ar no diafragma</dt><dd id="vFa">0 kgf</dd><dt>força da mola</dt><dd id="vFm">0 kgf</dd><dt>consumo de ar</dt><dd id="vCons">0,0 NL/min</dd></dl></div>
  <div class="cartao"><h3>Processo</h3><dl class="par"><dt>vazão FIT-101</dt><dd id="vQ">0,00 m³/h</dd><dt>montante PI-101</dt><dd id="vP1">0,00 bar</dd><dt>jusante PI-102</dt><dd id="vP2">0,00 bar</dd><dt>ΔP na válvula</dt><dd id="vDp">0,00 bar</dd><dt>Kv no ponto</dt><dd id="vKv">0,00</dd></dl></div>
  <div class="cartao"><h3>Tendência (30 s)</h3><canvas class="graf" id="gTend" width="560" height="240"></canvas>
    <div class="legenda"><span><i style="background:#f2b33d"></i>sinal %</span><span><i style="background:#3d9df2"></i>posição %</span><span><i style="background:#37c978"></i>vazão % F.E.</span></div></div>
  <div class="cartao"><h3>Curva instalada (vazão × abertura)</h3><canvas class="graf" id="gCurva" width="560" height="240"></canvas></div>`;
}

function esquema() {
  return `<svg class="esq2d" viewBox="0 0 360 200" font-family="system-ui,Arial" font-size="9" fill="#cfe0ee">
  <rect x="14" y="26" width="76" height="40" rx="4" fill="#1b2530" stroke="#56708a"/><text x="52" y="42" text-anchor="middle">Motor de torque</text><text id="eI" x="52" y="58" text-anchor="middle" fill="#f2b33d" font-weight="700" font-size="11">4,00 mA</text>
  <path d="M0 46 H14" stroke="#f2b33d" stroke-width="2"/><text x="14" y="20" fill="#f2b33d">sinal 4–20 mA</text>
  <g id="ePal"><rect x="88" y="42" width="110" height="3.5" fill="#d4d8dc"/></g><circle cx="90" cy="44" r="3" fill="#8a97a5"/><text x="118" y="36">palheta</text>
  <path d="M184 64 L190 50 L196 64 Z" fill="#c8a548"/><text x="200" y="62">bico</text>
  <path d="M190 64 V92" stroke="#3d9df2" stroke-width="2.5"/>
  <rect x="150" y="92" width="84" height="40" rx="4" fill="#1b2530" stroke="#56708a"/><text x="192" y="108" text-anchor="middle">Relé piloto</text><text id="eAb" x="192" y="123" text-anchor="middle" fill="#9fb0c0">em equilíbrio</text>
  <path d="M100 112 H150" stroke="#3d9df2" stroke-width="3"/><text x="100" y="104" fill="#7db9f5">SUP</text><text id="ePs" x="100" y="126" fill="#7db9f5" font-weight="700">0,00</text>
  <path id="eTubo" d="M234 112 H286 V86" stroke="#3d9df2" stroke-width="3" fill="none"/><text x="240" y="104" fill="#7db9f5">OUT1</text><text id="ePo" x="240" y="126" fill="#7db9f5" font-weight="700">0,00</text>
  <path d="M256 60 Q286 22 316 60 Z" fill="#1b5cc0" stroke="#7db9f5"/><path d="M256 62 H316 L308 86 H264 Z" fill="#1b5cc0" stroke="#7db9f5"/><path d="M270 30 l6 8 l-6 8 l6 8" stroke="#9aa" fill="none"/><text x="322" y="50" font-size="8">mola</text>
  <g id="eHaste"><rect x="283.5" y="62" width="5" height="96" fill="#d4d8dc"/><rect x="260" y="60" width="52" height="3" fill="#111"/><path d="M276 158 h20 l-10 12 z" fill="#d4d8dc"/><circle cx="286" cy="138" r="3" fill="#f2b33d"/></g>
  <path d="M258 176 h56" stroke="#7db9f5" stroke-width="3"/><text x="320" y="179" font-size="8">sede</text>
  <path id="eAlav" d="M286 138 L216 150" stroke="#d4d8dc" stroke-width="2.5"/><circle cx="216" cy="150" r="3.5" fill="#8a97a5"/><text x="222" y="166">alavanca</text>
  <path id="eMola" d="M216 150 Q150 170 130 46" stroke="#9aa" stroke-dasharray="3 2.5" fill="none"/><text x="96" y="176">mola de realimentação</text>
  <text x="14" y="92" fill="#9fb0c0">erro</text><text id="eErro" x="14" y="106" font-weight="700" font-size="11">0,00 %</text>
  <text x="330" y="128" font-size="8" fill="#9fb0c0">posição</text><text id="ePos" x="318" y="142" font-weight="700" font-size="11">0,0 %</text></svg>`;
}

// ---------- ligações ----------
const NO = { REDE: [28, 44, 'REDE'], FR_IN: [104, 44, 'IN'], FR_OUT: [176, 44, 'OUT'], ATU: [300, 72, ''], POS_SUP: [244, 112, 'SUP'], POS_OUT1: [300, 112, 'OUT1'], POS_P: [212, 142, '+'], POS_N: [212, 172, '−'], CAL_P: [124, 142, '+'], CAL_N: [124, 172, '−'] };
function desenharLig(r) {
  const el = (k) => k.startsWith('CAL') || k === 'POS_P' || k === 'POS_N';
  let s = `<svg class="esq2d" viewBox="0 0 360 232" font-family="system-ui,Arial" font-size="10" fill="#cfe0ee">
   <rect x="8" y="24" width="40" height="40" rx="6" fill="#0d4f9e"/><text x="28" y="18" text-anchor="middle">rede 7</text>
   <rect x="104" y="20" width="72" height="48" rx="6" fill="#17191c" stroke="#56708a"/><text x="140" y="14" text-anchor="middle">filtro regulador</text><text x="140" y="48" text-anchor="middle" fill="#9fb0c0">${fmt(r.pSup, 2)}</text>
   <path d="M268 36 Q300 -4 332 36 Z M268 38 H332 L324 58 H276 Z" fill="#1b5cc0" stroke="#7db9f5"/><rect x="297" y="58" width="6" height="14" fill="#d4d8dc"/><text x="262" y="30" text-anchor="end">atuador</text>
   <rect x="212" y="112" width="130" height="88" rx="6" fill="#444b52" stroke="#aab2ba"/><text x="282" y="178" text-anchor="middle">posicionador</text>
   <rect x="30" y="122" width="94" height="72" rx="6" fill="#f0b400"/><text x="74" y="154" text-anchor="middle" fill="#111" font-weight="700">calibrador</text><text x="74" y="170" text-anchor="middle" fill="#111">${fmt(r.mA, 2)} mA</text>`;
  for (const k of r.lig) { const [a, b] = k.split('|'), p = NO[a], q = NO[b]; if (!p || !q) continue; const fio = el(a), cor = fio ? ((a === 'CAL_P' || b === 'CAL_P') ? '#e0443a' : '#111') : '#2b8fe6'; const alto = p[1] <= q[1] ? p : q, baixo = alto === p ? q : p, ctl = fio ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : [baixo[0], alto[1]]; s += `<path class="ligacao" data-a="${a}" data-b="${b}" d="M${alto[0]} ${alto[1]} Q${ctl[0]} ${ctl[1]} ${baixo[0]} ${baixo[1]}" stroke="${cor}" stroke-width="4" fill="none" stroke-linecap="round"${fio && cor === '#111' ? ' style="filter:drop-shadow(0 0 1px #aaa)"' : ''}/>`; }
  for (const [k, n] of Object.entries(NO)) s += `<g class="porta ${selPorta === k ? 'sel' : ''}" data-porta="${k}"><circle cx="${n[0]}" cy="${n[1]}" r="9" fill="${el(k) ? (k.endsWith('_P') ? '#c22' : '#222') : '#2b8fe6'}" stroke="#dfe9f2" stroke-width="1.2"/><text x="${n[0]}" y="${n[1] + (k.startsWith('POS_S') || k.startsWith('POS_O') ? 24 : k.startsWith('CAL') ? 4 : -14)}" ${k.startsWith('CAL') ? 'dx="-18" fill="#111" font-weight="700"' : k === 'POS_P' || k === 'POS_N' ? 'dx="18" dy="18"' : ''} text-anchor="middle" font-size="9">${n[2]}</text></g>`;
  return s + '</svg>';
}

// ---------- pintura ----------
let chLig = '', chMis = '', chFal = '', chClp = '', chTab = '', chAv = '', tPinta = 0;
function pintar() {
  if (!Q) return; const r = Q.r, c = r.circuito;
  const selo = (id, txt, cls) => { const e = $(id); if (e) { e.textContent = txt; e.className = 'selo ' + (cls || ''); } };
  // faixa do topo
  $('#tor').innerHTML = `<b style="color:#f2b33d">${fmt(r.iLoop, 2)} mA</b> → <b style="color:#7db9f5">${fmt(r.pos, 1)} %</b> · OUT1 ${fmt(r.pAtu, 2)} · SUP ${fmt(r.pSup, 2)} kgf/cm² · <b style="color:#37c978">${fmt(r.q, 2)} m³/h</b>`;
  // operar
  $('#bRede').textContent = r.redeAberta ? 'Fechar rede de ar' : 'Abrir rede de ar'; $('#bRede').classList.toggle('on', r.redeAberta);
  $('#vRede').textContent = fmt(r.pRede, 1); $('#vReg').innerHTML = `${fmt(r.regAjuste, 2)}<small>kgf/cm²</small>`;
  selo('#sAr', r.pSup < 0.05 ? 'sem ar' : r.pSup < 1.35 ? 'baixo' : 'ok', r.pSup < 0.05 ? 'erro' : r.pSup < 1.35 ? 'alerta' : 'ok');
  $$('[data-chave]').forEach((b) => b.classList.toggle('on', b.dataset.chave === r.chave));
  $('#vmA').innerHTML = `${fmt(r.iLoop, 2)}<small>mA</small>`; $('#vSig').textContent = fmt(r.sinalPct, 1) + ' %'; $('#vV').textContent = fmt(r.vBornes, 2) + ' V';
  selo('#sSinal', c.el === 'ok' ? (r.chave === 'REMOTO' ? (r.clpOnline ? 'CLP' : 'CLP fora') : 'calibrador') : c.el === 'invertido' ? 'invertido' : 'aberto', c.el === 'ok' && (r.chave === 'LOCAL' || r.clpOnline) ? 'ok' : 'erro');
  const rm = $('#rmA'); if (document.activeElement !== rm) rm.value = r.mA; rm.disabled = r.chave !== 'LOCAL';
  $$('[data-ma]').forEach((b) => b.classList.toggle('on', Math.abs(Number(b.dataset.ma) - r.mA) < 0.03));
  selo('#sBomba', r.nBomba > 0.5 ? 'ligada' : 'parada', r.nBomba > 0.5 ? 'ok' : '');
  const st = $('#sTrim'); if (document.activeElement !== st) st.value = r.trim;
  const av = r.avisos.map((a) => `<div class="aviso">${a}</div>`).join('') + r.vazando.map((a) => `<div class="aviso erro">💨 ${a}</div>`).join('') || '<p class="nota">Tudo ligado e sem alarmes.</p>';
  if (av !== chAv) { chAv = av; $('#cAvisos').innerHTML = av; $('#cAvisos2').innerHTML = av; }
  // posicionador
  $('#bTampa').textContent = r.tampa ? 'Fechar a tampa' : 'Abrir a tampa'; selo('#sTampa', r.tampa ? 'tampa aberta' : 'tampa fechada', r.tampa ? 'alerta' : '');
  $('#bAM').textContent = 'Chave A/M: ' + (r.am === 'A' ? 'A (automático)' : 'M (manual)'); $('#bAM').classList.toggle('perigo', r.am === 'M');
  $('#vZero').textContent = (r.zero >= 0 ? '+' : '') + fmt(r.zero, 1); $('#vSpan').textContent = fmt(r.span * 100, 1);
  $('#bTrava').textContent = r.trava ? 'Trava do span: apertada' : 'Trava do span: solta'; $('#bTrava').classList.toggle('on', r.trava);
  $('#bOrif').textContent = r.orificio ? 'Orifício: instalado' : 'Orifício: sem'; $('#bOrif').classList.toggle('on', r.orificio);
  const sp = $('#sPino'); if (document.activeElement !== sp) sp.value = r.pino;
  $('#eI').textContent = fmt(r.iLoop, 2) + ' mA'; $('#eErro').textContent = fmt(r.erro, 2) + ' %'; $('#ePs').textContent = fmt(r.pSup, 2); $('#ePo').textContent = fmt(r.pAtu, 2); $('#ePos').textContent = fmt(r.pos, 1) + ' %';
  $('#eAb').textContent = r.am === 'M' ? 'manual (bypass)' : r.abertura > 0.01 ? 'enchendo ▲' : r.abertura < -0.01 ? 'descarregando ▼' : 'em equilíbrio';
  $('#ePal').setAttribute('transform', `rotate(${(-r.abertura * 4).toFixed(2)} 90 44)`);
  const hy = -r.x * 14; $('#eHaste').setAttribute('transform', `translate(0 ${hy.toFixed(1)})`); $('#eAlav').setAttribute('d', `M286 ${(138 + hy).toFixed(1)} L216 150`);
  const tb = JSON.stringify(r.tabela) + r.resultado.aprovada;
  if (tb !== chTab) {
    chTab = tb; const T = r.tabela, pts = INFO.pontos; const cel = (v, ideal) => v == null ? '<td>—</td><td>—</td>' : `<td>${fmt(v, 2)}</td><td class="${Math.abs(v - ideal) <= 1 ? 'bom' : 'ruim'}">${(v - ideal >= 0 ? '+' : '') + fmt(v - ideal, 2)}</td>`;
    $('#tabela').innerHTML = `<table><tr><th>mA</th><th>ideal</th><th>subida</th><th>erro</th><th>descida</th><th>erro</th></tr>${pts.map((m, i) => `<tr><td>${m}</td><td>${(m - 4) / 16 * 100}</td>${cel(T.sub[i], (m - 4) / 16 * 100)}${cel(T.des[i], (m - 4) / 16 * 100)}</tr>`).join('')}</table><p class="nota">Erro máx.: <b>${fmt(r.resultado.erroMax, 2)} %</b> · histerese máx.: <b>${fmt(r.resultado.histMax, 2)} %</b> · ${r.resultado.n}/10 anotados</p>`;
    selo('#sTab', r.resultado.aprovada ? 'aprovada' : r.resultado.completa ? 'reprovada' : 'em andamento', r.resultado.aprovada ? 'ok' : r.resultado.completa ? 'erro' : '');
  }
  // ligações
  const cl = r.lig.join(',') + selPorta + fmt(r.pSup, 1) + fmt(r.mA, 1); if (cl !== chLig && abaAtual === 'lig') { chLig = cl; $('#svgLig').innerHTML = desenharLig(r); }
  // missões
  const cm = JSON.stringify(r.feitas) + Math.floor(r.tAlvo);
  if (cm !== chMis) { chMis = cm; const n = MISSOES.filter((m) => r.feitas[m.id]).length; selo('#sMis', `${n}/${MISSOES.length}`, n === MISSOES.length ? 'ok' : ''); $('#listaMis').innerHTML = MISSOES.map((m, i) => `<div class="missao ${r.feitas[m.id] ? 'feita' : ''}"><div class="marca-m">✓</div><div><b>${i + 1}. ${m.t}</b><span class="nota">${m.d}${m.id === 'processo' && r.tAlvo > 0 && !r.feitas.processo ? ` <b>${Math.floor(r.tAlvo)}/10 s</b>` : ''}</span></div></div>`).join(''); }
  // falhas
  const cf = JSON.stringify(r.falhas) + JSON.stringify(r.surpresa);
  if (cf !== chFal) {
    chFal = cf; const F = INFO.falhas, s = r.surpresa;
    $('#sDiag').innerHTML = '<option value="">Qual é a falha?</option>' + Object.entries(F).map(([id, f]) => `<option value="${id}">${f.nome}</option>`).join('');
    $('#estDiag').innerHTML = !s ? 'Nenhuma falha surpresa em andamento.' : s.resolvida ? `<span class="selo ok">resolvida</span> ${F[s.id].nome}, em ${s.tentativas} tentativa(s).` : s.acertou ? `<span class="selo alerta">achou</span> ${F[s.id].nome}. Agora corrija na bancada.` : `<span class="selo erro">falha ativa</span> Tentativas: ${s.tentativas}.`;
    $('#listaFalhas').innerHTML = r.falhas ? Object.entries(F).map(([id, f]) => `<div class="falha"><div><b>${f.nome}</b><small>${f.sintoma}</small></div>${bt(r.falhas[id] ? 'Corrigir' : 'Aplicar', { t: 'falha', id, v: !r.falhas[id] }, r.falhas[id] ? 'perigo' : '')}</div>`).join('') : '<p class="nota">Há uma falha surpresa escondida. Descubra qual é antes de ver a lista.</p>';
  }
  // CLP
  const d = Q.demo, k = Q.clp;
  $('#cxDemo').hidden = !d.ativo; $('#bDemo').textContent = d.ativo ? 'Parar a demonstração' : 'Ajuste rápido: demonstração'; selo('#sDemo', d.ativo ? `ligada · ${d.onde.host}:${d.onde.porta}` : 'desligada', d.ativo ? 'ok' : '');
  if (d.ativo) { $('#vSp').textContent = fmt(d.sp, 2); $('#vPv').textContent = fmt(d.pv, 2) + ' m³/h'; $('#vMv').textContent = fmt(d.mv, 1) + ' %'; $('#bAuto').textContent = d.auto ? 'Automático (PI)' : 'Manual'; $('#bAuto').classList.toggle('on', d.auto); if (document.activeElement !== $('#rSp')) $('#rSp').value = d.sp; }
  const cc = JSON.stringify(k) + JSON.stringify(Q.rede);
  if (cc !== chClp) {
    const mudouCfg = chClp === '' ; chClp = cc;
    if (mudouCfg || (document.activeElement !== $('#iHost') && document.activeElement !== $('#iPorta') && document.activeElement !== $('#iUn'))) { $('#iHost').value = Q.rede.host; $('#iPorta').value = Q.rede.porta; $('#iUn').value = Q.rede.unidade; }
    $('#bClp').textContent = Q.rede.ativo ? 'Desconectar' : 'Conectar';
    selo('#sClp', k.estado, k.estado === 'conectado' ? 'ok' : k.estado === 'parado' ? '' : 'alerta');
    $('#estClp').textContent = k.estado === 'conectado' ? `${k.ciclos} ciclos de troca, ${k.erros} erro(s).` : (k.msg ? 'Último erro: ' + k.msg : '');
    const lin = (it, lado, falta) => `<tr><td>${lado} ${it.end}</td><td style="text-align:left">${it.nome}</td><td style="text-align:left">${it.desc}${falta.includes(it.end) ? ' <span class="selo alerta">não existe no CLP</span>' : ''}</td><td>×${it.escala}</td></tr>`;
    $('#mapa').innerHTML = `<table><tr><th>end.</th><th style="text-align:left">variável</th><th style="text-align:left">o que é</th><th>escala</th></tr>${INFO.escrita.map((it) => lin(it, 'HR', k.faltaEscrita)).join('')}${INFO.leitura.map((it) => lin(it, 'IR', k.faltaLeitura)).join('')}</table><p class="nota">HR: Holding Registers que o simulador escreve (entradas do CLP). IR: Input Registers que o simulador lê (saídas do CLP).</p>`;
  }
  // instrumentos
  $('#vPos').innerHTML = `${fmt(r.pos, 1)}<small>%</small>`; $('#vMm').textContent = fmt(r.cursoMm, 1) + ' mm'; $('#bPos').style.width = r.pos + '%'; $('#bRef').style.left = Math.max(0, Math.min(100, r.sinalPct)) + '%';
  selo('#sEst', r.estavel ? 'parada' : 'movendo', r.estavel ? 'ok' : 'alerta');
  agulha('gS', r.pSup, 4); agulha('gO', r.pAtu, 2);
  $('#vFa').textContent = fmt(r.forcaAr, 0) + ' kgf'; $('#vFm').textContent = fmt(r.forcaMola, 0) + ' kgf'; $('#vCons').textContent = fmt(r.consumo, 1) + ' NL/min';
  $('#vQ').textContent = fmt(r.q, 2) + ' m³/h'; $('#vP1').textContent = fmt(r.p1, 2) + ' bar'; $('#vP2').textContent = fmt(r.p2, 2) + ' bar'; $('#vDp').textContent = fmt(r.dp, 2) + ' bar'; $('#vKv').textContent = fmt(r.kvAtual, 2);
  hist.push([Math.max(0, Math.min(100, r.sinalPct)), r.pos, r.q / INFO.cat.processo.ftMax * 100]); if (hist.length > 300) hist.shift();
  graficos(r);
}
function graficos(r) {
  const g = $('#gTend'); if (!g || !g.offsetParent) return; let c = g.getContext('2d'); const W = g.width, H = g.height;
  const grade = (ctx) => { ctx.clearRect(0, 0, W, H); ctx.strokeStyle = '#1e2832'; ctx.lineWidth = 1; ctx.fillStyle = '#6f8294'; ctx.font = '18px monospace'; for (let i = 0; i <= 4; i++) { const y = 12 + (H - 24) * i / 4; ctx.beginPath(); ctx.moveTo(44, y); ctx.lineTo(W - 6, y); ctx.stroke(); ctx.fillText(String(100 - i * 25), 4, y + 6); } };
  grade(c);
  ['#f2b33d', '#3d9df2', '#37c978'].forEach((cor, j) => { c.strokeStyle = cor; c.lineWidth = 3; c.beginPath(); hist.forEach((h, i) => { const x = 44 + (W - 50) * i / 299, y = 12 + (H - 24) * (1 - h[j] / 100); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); });
  c = $('#gCurva').getContext('2d'); grade(c);
  const P = INFO.cat.processo, V = INFO.cat.valvula, f = (x) => { if (x <= 0) return 0; if (r.trim === 'linear') return x; if (r.trim === 'rapida') return Math.sqrt(x); const v = Math.pow(V.rangeabilidade, x - 1); return x < 0.03 ? v * x / 0.03 : v; };
  const qd = (x, n) => { const kv = V.kv * f(x), p0 = P.bombaP0 * n * n; return kv < 1e-6 || p0 <= 0 ? 0 : Math.sqrt(p0 / (1 / (kv * kv) + P.perdaLinha)); };
  c.strokeStyle = '#37c978'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 50; i++) { const x = i / 50, y = qd(x, 1) / P.ftMax; c[i ? 'lineTo' : 'moveTo'](44 + (W - 50) * x, 12 + (H - 24) * (1 - y)); } c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(44 + (W - 50) * r.x, 12 + (H - 24) * (1 - r.q / P.ftMax), 7, 0, 7); c.fill();
  c.fillStyle = '#6f8294'; c.fillText('abertura →  (bomba ligada, 100 % = ' + fmt(P.ftMax, 0) + ' m³/h)', 52, H - 2);
}

// ---------- aula ----------
function pintarAula() {
  const p = AULA[passoAula], el = $('#aba-aula');
  el.innerHTML = `<div class="cartao"><span class="passo-n">Passo ${passoAula + 1} de ${AULA.length}</span><h2 style="margin:4px 0 6px;font-size:17px">${p.t}</h2>${p.txt}
    ${p.prep ? '<div class="linha"><button id="bPrep" class="pri cresce">Preparar a bancada para este passo</button></div>' : ''}
    ${p.aba ? `<div class="linha"><button data-aba="${p.aba}" class="cresce">Abrir a aba ${{ pos: 'Posicionador', clp: 'CLP', falhas: 'Falhas' }[p.aba]}</button></div>` : ''}
    ${p.perg ? `<div class="aviso" style="border-color:#3d9df2;background:#132233"><b>Pergunta:</b> ${p.perg}<br><button id="bResp" style="margin-top:6px">Ver resposta</button><div id="resp" hidden style="margin-top:6px">${p.resp}</div></div>` : ''}
    <div class="linha"><button id="bAnt" ${passoAula ? '' : 'disabled'}>◄ Anterior</button><span class="cresce"></span><button id="bProx" class="pri" ${passoAula < AULA.length - 1 ? '' : 'disabled'}>Próximo ►</button></div></div>`;
}
function irPasso(n) {
  passoAula = Math.max(0, Math.min(AULA.length - 1, n)); guarda.por('aula', passoAula); const p = AULA[passoAula]; pintarAula();
  if (p.vista) cena.vista(p.vista); if (p.ver) { verOp(p.ver); }
}
async function preparar() { for (const c of AULA[passoAula].prep) await post('/api/cmd', c); toast('Bancada preparada.', 'ok'); }

// ---------- opções de exibição ----------
function verOp(o) {
  cena.definir(o); const op = cena.op;
  $('#bCorte').classList.toggle('on', op.corte); $('#bRaio').classList.toggle('on', op.raioX); $('#bEtq').classList.toggle('on', op.etiquetas); $('#rExp').value = op.explodir;
}
function aba(nome) {
  abaAtual = nome; guarda.por('aba', nome); $$('.abas button').forEach((b) => b.classList.toggle('on', b.dataset.aba === nome)); $$('#esq section').forEach((s) => { s.hidden = s.id !== 'aba-' + nome; });
  if (nome === 'aula') pintarAula(); chLig = '';
}
function pop(d, x, y) {
  const p = $('#pop'); if (!d) { p.hidden = true; return; }
  const m = { reg: ['Regulador de pressão', [['−0,5', { t: 'regDelta', d: -0.5 }], ['−0,05', { t: 'regDelta', d: -0.05 }], ['+0,05', { t: 'regDelta', d: 0.05 }], ['+0,5', { t: 'regDelta', d: 0.5 }]], () => fmt(Q.r.regAjuste, 2) + ' kgf/cm²'],
    zero: ['Ajuste de zero', [['−1', { t: 'zero', d: -1 }], ['−0,1', { t: 'zero', d: -0.1 }], ['+0,1', { t: 'zero', d: 0.1 }], ['+1', { t: 'zero', d: 1 }]], () => fmt(Q.r.zero, 1) + ' %'],
    span: ['Ajuste de span', [['−1', { t: 'span', d: -0.01 }], ['−0,1', { t: 'span', d: -0.001 }], ['+0,1', { t: 'span', d: 0.001 }], ['+1', { t: 'span', d: 0.01 }]], () => fmt(Q.r.span * 100, 1) + ' %'] }[d.tipo];
  p.innerHTML = `<h4>${m[0]} · <span class="num" id="popV"></span></h4><div class="linha">${m[1].map(([t, c]) => bt(t, c, 'cresce')).join('')}</div>`; p.hidden = false; p._v = m[2];
  p.style.left = Math.max(8, Math.min(innerWidth - 230, x - 100)) + 'px'; p.style.top = Math.max(70, Math.min(innerHeight - 110, y + 16)) + 'px';
}
function clique3d(d, x, y) {
  const r = Q && Q.r; if (!r) return;
  switch (d.tipo) {
    case 'nada': pop(null); break;
    case 'aviso': toast(d.msg); break;
    case 'rede': cmd({ t: 'rede', v: !r.redeAberta }); break;
    case 'tampa': cmd({ t: 'tampa', v: !r.tampa }); if (!r.tampa) toast('Tampa aberta: zero, span, trava e chave A/M à vista.'); break;
    case 'trava': cmd({ t: 'trava', v: !r.trava }); break;
    case 'am': cmd({ t: 'am', v: r.am === 'A' ? 'M' : 'A' }); break;
    case 'chave': cmd({ t: 'chave', v: r.chave === 'LOCAL' ? 'REMOTO' : 'LOCAL' }); break;
    case 'bomba': cmd({ t: 'bomba', v: d.v }); break;
    case 'mA': cmd({ t: 'mA', v: d.v }); break;
    case 'mAd': cmd({ t: 'mA', v: Math.max(0, r.mA + d.d) }); break;
    default: pop(d, x, y);
  }
}

// ---------- eventos ----------
function ligarEventos() {
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, [data-porta], .ligacao'); if (!t) return; const r = Q && Q.r;
    if (t.dataset.cmd) return void cmd(JSON.parse(t.dataset.cmd));
    if (t.dataset.vista) { vr.sairDoEspelho(); return cena.vista(t.dataset.vista); }
    if (t.dataset.aba) return aba(t.dataset.aba);
    if (t.dataset.chave) return void cmd({ t: 'chave', v: t.dataset.chave });
    if (t.dataset.ma) return void cmd({ t: 'mA', v: Number(t.dataset.ma) });
    if (t.dataset.mad) return void cmd({ t: 'mA', v: r.mA + Number(t.dataset.mad) });
    if (t.dataset.porta) { const p = t.dataset.porta; if (!selPorta) selPorta = p; else if (selPorta === p) selPorta = null; else { cmd({ t: 'ligar', a: selPorta, b: p }); selPorta = null; } chLig = ''; return; }
    if (t.classList.contains('ligacao')) return void cmd({ t: 'desligar', a: t.dataset.a, b: t.dataset.b });
    switch (t.id) {
      case 'bRede': cmd({ t: 'rede', v: !r.redeAberta }); break;
      case 'bTampa': cmd({ t: 'tampa', v: !r.tampa }); if (!r.tampa) cena.vista('posicionador'); break;
      case 'bAM': cmd({ t: 'am', v: r.am === 'A' ? 'M' : 'A' }); break;
      case 'bTrava': cmd({ t: 'trava', v: !r.trava }); break;
      case 'bOrif': cmd({ t: 'orificio', v: !r.orificio }); break;
      case 'bDiag': if ($('#sDiag').value) cmd({ t: 'diagnostico', id: $('#sDiag').value }); break;
      case 'bDemo': post('/api/rede', { demo: !Q.demo.ativo }).then(() => toast(Q.demo.ativo ? 'Demonstração parada.' : 'Demonstração ligada: o CLP interno controla a vazão.', 'ok')); break;
      case 'bAuto': post('/api/demo', { auto: !Q.demo.auto }); break;
      case 'bClp': post('/api/rede', { host: $('#iHost').value, porta: Number($('#iPorta').value), unidade: Number($('#iUn').value), ativo: !Q.rede.ativo }); chClp = ''; break;
      case 'bCorte': verOp({ corte: !cena.op.corte }); break;
      case 'bRaio': verOp({ raioX: !cena.op.raioX }); break;
      case 'bEtq': verOp({ etiquetas: !cena.op.etiquetas }); break;
      case 'bPaineis': paineis(); break;
      case 'bAjuda': $('#primeiros').showModal(); break;
      case 'fEsq': document.body.classList.toggle('ve-esq'); document.body.classList.remove('ve-dir'); t.textContent = document.body.classList.contains('ve-esq') ? 'Ocultar painel' : 'Painel'; $('#fDir').textContent = 'Instrumentos'; break;
      case 'fDir': document.body.classList.toggle('ve-dir'); document.body.classList.remove('ve-esq'); t.textContent = document.body.classList.contains('ve-dir') ? 'Ocultar instrumentos' : 'Instrumentos'; $('#fEsq').textContent = 'Painel'; break;
      case 'bPrep': preparar(); break;
      case 'bResp': $('#resp').hidden = false; break;
      case 'bAnt': irPasso(passoAula - 1); break;
      case 'bProx': irPasso(passoAula + 1); break;
    }
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'rmA') post('/api/cmd', { t: 'mA', v: Number(t.value) });
    else if (t.id === 'rExp') { if (cena.op.explodir < 0.02 && Number(t.value) >= 0.02) cena.vista('explodida'); verOp({ explodir: Number(t.value) }); }
    else if (t.id === 'rSp') post('/api/demo', { sp: Number(t.value) });
    else if (t.id === 'rMv') post('/api/demo', { mv: Number(t.value), auto: false });
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'sTrim') cmd({ t: 'trim', v: t.value }); else if (t.id === 'sPino') cmd({ t: 'pino', v: Number(t.value) });
    else if (t.id === 'sImg') { guarda.por('img', t.value); cena.definir({ qualidade: t.value }); }
  });
  document.addEventListener('keydown', (ev) => {
    if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) && ev.target.type !== 'range') return; const r = Q && Q.r; if (!r) return;
    const k = ev.key.toLowerCase(), vs = ['geral', 'valvula', 'posicionador', 'atuador', 'corpo', 'processo', 'comando', 'calibrador'];
    if (k === 'p') paineis(); else if (k === 'c') verOp({ corte: !cena.op.corte }); else if (k === 'e') verOp({ etiquetas: !cena.op.etiquetas }); else if (k === 'x') verOp({ raioX: !cena.op.raioX });
    else if (/^[0-9]$/.test(k)) { vr.sairDoEspelho(); cena.vista(k === '9' ? 'fabrica' : k === '0' ? 'painel' : vs[Number(k) - 1]); } else if (k === 'escape') pop(null);
    else if (k === 'arrowup') { ev.preventDefault(); cmd({ t: 'mA', v: r.mA + 0.1 }); } else if (k === 'arrowdown') { ev.preventDefault(); cmd({ t: 'mA', v: r.mA - 0.1 }); }
    else if (k === 'pageup') { ev.preventDefault(); cmd({ t: 'mA', v: r.mA + 4 }); } else if (k === 'pagedown') { ev.preventDefault(); cmd({ t: 'mA', v: r.mA - 4 }); }
  });
}
function paineis() { const s = document.body.classList.toggle('sem-paineis'); if (s) document.body.classList.remove('ve-esq', 've-dir'); $('#fEsq').textContent = 'Painel'; $('#fDir').textContent = 'Instrumentos'; $('#bPaineis').textContent = s ? 'Mostrar painéis' : 'Ocultar painéis'; }

// ---------- partida ----------
async function iniciar() {
  INFO = await fetch('/api/info').then((r) => r.json());
  montar(); ligarEventos();
  cena = criarCena($('#c3d'), clique3d);
  const img = guarda.ler('img', 'auto'); $('#sImg').value = img; cena.definir({ qualidade: img });
  ligarClpv({ botao: $('#btClpv'), externoLigado: () => !!(Q && (Q.rede.ativo || Q.rede.demo)) });      // S7-1200 virtual · Ladder (public/clpv/)
  vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'valvulaPC' }), cena, chave: 'valvula', aoEspelhar: (on) => { document.body.classList.toggle('espelhando', on); $('#pop').hidden = true; } }); ligarMesaVR();
  $('#btMedir').onclick = () => { const m = cena.medicao() || cena.montarMedicao($('#btMedir'), document.body); m.ligar(!m.ligado()); };
  aba(abaAtual);
  const es = new EventSource('/api/eventos');
  es.addEventListener('v', (m) => vr.poses(JSON.parse(m.data)));                 // cabeças de quem está de óculos agora
  es.onmessage = (ev) => { Q = JSON.parse(ev.data); cena.atualizar(Q.r); const ag = performance.now(); if (ag - tPinta > 95) { tPinta = ag; pintar(); const p = $('#pop'); if (!p.hidden && p._v) $('#popV').textContent = p._v(); } };
  es.onerror = () => { $('#tor').textContent = 'Sem conexão com o simulador. Ele está aberto?'; };
  setInterval(() => fetch('/api/info').then((r) => r.json()).then((i) => { const l = $('#log'); if (l) l.textContent = i.mensagens.join('\n'); }).catch(() => {}), 2500);
  if (!guarda.ler('visto', false)) { $('#primeiros').showModal(); guarda.por('visto', true); }
}
iniciar();
export const acesso = () => ({ cena, quadro: Q });   // usado pelos scripts de teste e de geração do guia (import do módulo)
