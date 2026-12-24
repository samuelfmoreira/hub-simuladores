// Bancada de ligação elétrica (SVG). Placa de montagem com canaletas, como num painel real:
//   fileira de cima: fonte 24 Vcc e CLP · fileira de baixo: botoeiras e os cabos dos sensores (E1 a E4).
// O aluno arrasta de um borne a outro para criar um fio (ou clica num e depois no outro). Clicar no fio tira.
// Os fios correm pelas canaletas (em cima, no meio e na vertical), cada um na sua pista, para dar para seguir.

const NS = 'http://www.w3.org/2000/svg';
const COR_FIO = { marrom: '#7a4a21', azul: '#1f5fb4', preto: '#17181a', branco: '#f4f4f1' };
// Bornes do S7-1200 que o aluno liga. Os outros (terra, saída de 24 V para sensores, analógicas, saídas) aparecem em cinza.
const POS_CPU = { 'L+': 352, M: 382, '1M': 512, I0: 546, I1: 576, I2: 606, I3: 636, I4: 666, I5: 696, I6: 726, I7: 756 };
const POS_SM = { '1M': [920, 't'], I0: [952, 't'], I1: [984, 't'], I2: [1016, 't'], I3: [1048, 't'], '2M': [920, 'm'], I4: [952, 'm'], I5: [984, 'm'], I6: [1016, 'm'], I7: [1048, 'm'] };
const Y_A = 78, Y_B = 252;
const X_EST = (n) => 240 + n * 240;            // início do bloco da estação n (0..3)

function el(tag, attrs = {}, pai = null, txt = null) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (txt !== null) e.textContent = txt;
  if (pai) pai.appendChild(e);
  return e;
}

import { caminho2d, capa2d, ilhos2d, anilha2d, ponta2d, fimPonta, tons } from './cabos2d.js';
import { FACE, desenhaFrente } from './multimetro.js';
export function nomeBorne(b, F, S) {
  const [d, t] = b.split(':');
  if (d === 'ps') return t === '+' ? 'Fonte +24 V' : 'Fonte 0 V';
  if (d === 'clp') return t[0] === 'I' ? `CPU I0.${t[1]}` : `CPU ${t}`;
  if (d === 'sm') return t[0] === 'I' ? `SM 1221 I8.${t[1]}` : `SM 1221 ${t}`;
  if (d === 'b1') return `B1 LIGA (${t})`;
  if (d === 'b2') return `B2 DESLIGA (${t})`;
  const n = +d[1], e = S && S.est[n - 1], s = e && F.sensores.find((q) => q.id === e.id), f = s && s.fios.find((q) => q.t === t);
  return f ? `E${n} ${f.cor} (${f.fn})` : b;
}

export function criarLigacao(host, F, api) {
  host.innerHTML = `
    <div class="lig-barra">
      <button class="botao" data-a="fabrica" title="Volta os fios da fonte, do CLP e das botoeiras. Os sensores ficam soltos.">Ligação de fábrica</button>
      <button class="botao" data-a="limpar">Tirar todos os fios</button>
      <button class="botao destaque" data-a="gabtudo" title="Faz sozinho a ligação correta de todos os sensores instalados (gabarito)">Ligar os sensores sozinho (gabarito)</button>
      <label class="chave"><input type="checkbox" data-a="tensoes"> Mostrar tensões</label>
      <button class="botao" data-a="multi">Multímetro</button>
      <span class="multi" hidden></span>
      <span class="lig-ajuda">Arraste de um borne a outro para ligar. Clique no fio para tirar.</span>
    </div>
    <div class="lig-diag"></div>
    <div class="lig-guia" hidden></div>
    <div class="lig-svg"></div>`;
  const svg = el('svg', { viewBox: '0 0 1200 358', class: 'lig' }, host.querySelector('.lig-svg'));
  const gFundo = el('g', {}, svg), gDisp = el('g', {}, svg), gFios = el('g', { class: 'fios' }, svg), gBornes = el('g', {}, svg), gCima = el('g', {}, svg), gMed = el('g', { class: 'mm2d' }, svg);
  const diag = host.querySelector('.lig-diag'), elMulti = host.querySelector('.multi');
  let S = null, rev = -1, pos = {}, tensoes = false, multi = null, arrasto = null, armado = null;
  const dinamicos = { leds: [], bornes: {} };

  // ---------------------------------------------------------------- fundo: placa e canaletas
  el('rect', { x: 0, y: 0, width: 1200, height: 358, rx: 6, fill: '#cfd3cf' }, gFundo);
  const furos = el('pattern', { id: 'furos', width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, el('defs', {}, svg));
  el('circle', { cx: 12, cy: 12, r: 1.6, fill: '#b4b9b5' }, furos);
  el('rect', { x: 0, y: 0, width: 1200, height: 358, fill: 'url(#furos)' }, gFundo);
  const canaleta = (x, y, w, h) => { el('rect', { x, y, width: w, height: h, rx: 3, fill: '#aab0b3', stroke: '#8d9498' }, gFundo); const d = w > h; for (let i = 8; i < (d ? w : h) - 4; i += 12) el('rect', d ? { x: x + i, y: y + 1, width: 5, height: h - 2, fill: '#bfc5c7' } : { x: x + 1, y: y + i, width: w - 2, height: 5, fill: '#bfc5c7' }, gFundo); };
  canaleta(8, 6, 1184, 44); canaleta(8, 186, 1184, 44); canaleta(188, 50, 132, 136);
  el('rect', { x: 14, y: 116, width: 172, height: 10, fill: '#c9cdc9', stroke: '#9aa09c' }, gFundo); el('rect', { x: 322, y: 116, width: 868, height: 10, fill: '#c9cdc9', stroke: '#9aa09c' }, gFundo);

  { const d = el('defs', {}, svg); d.innerHTML = '<linearGradient id="tampaPainel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eae6"/><stop offset="1" stop-color="#cdd1cd"/></linearGradient><radialGradient id="aroInox" cx=".35" cy=".28" r=".95"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#b7bdc0"/><stop offset=".75" stop-color="#e3e6e7"/><stop offset="1" stop-color="#7d8386"/></radialGradient><radialGradient id="luzBotao" cx=".36" cy=".28" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".28" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>'; }
  // ---------------------------------------------------------------- desenho dos dispositivos (refeito quando a bancada muda)
  function borne(id, x, y, rot, duto, cor = null) {
    pos[id] = { x, y, duto: duto === 'A' ? 't' : duto === 'B' ? 'm' : duto };
    const g = el('g', { class: 'borne', 'data-b': id, transform: `translate(${x} ${y})` }, gBornes);
    el('circle', { r: 13, fill: 'transparent' }, g);
    el('circle', { r: 8.5, class: 'anel' }, g);
    el('circle', { r: 6.5, fill: cor || '#c9c5b6', stroke: '#6d6a60', 'stroke-width': 1 }, g);
    el('line', { x1: -4, y1: -2.5, x2: 4, y2: 2.5, stroke: '#55524a', 'stroke-width': 1.6 }, g);
    el('title', {}, g, rot);
    dinamicos.bornes[id] = g;
    return g;
  }
  function ledDin(x, y, r, cor, fn, pai = gDisp) { const c = el('circle', { cx: x, cy: y, r, fill: '#30343a', stroke: '#16181a', 'stroke-width': 0.8 }, pai); dinamicos.leds.push({ c, cor, fn }); return c; }
  const texto = (x, y, t, o = {}, pai = gDisp) => el('text', Object.assign({ x, y, 'text-anchor': 'middle', 'font-size': 11, fill: '#1c2023' }, o), pai, t);

  function desenhar() {
    gDisp.innerHTML = ''; gBornes.innerHTML = ''; pos = {}; dinamicos.leds = []; dinamicos.bornes = {};
    // ---- fonte
    const f = el('g', { class: 'clic', 'data-acao': 'fonte' }, gDisp);
    el('rect', { x: 24, y: 64, width: 150, height: 114, rx: 5, fill: '#e3e6e3', stroke: '#8d9498', 'stroke-width': 1.5 }, f);
    el('rect', { x: 24, y: 64, width: 150, height: 28, rx: 5, fill: '#5d666c' }, f);
    for (let i = 0; i < 9; i++) el('rect', { x: 36 + i * 14, y: 96, width: 8, height: 3, rx: 1, fill: '#b9beba' }, f);
    texto(99, 113, 'FONTE PM 1207', { 'font-weight': 700, 'font-size': 11.5 }, f); texto(99, 125, '24 V DC · 2,5 A', { 'font-size': 10 }, f);
    el('rect', { x: 62, y: 131, width: 66, height: 26, rx: 4, fill: '#2b3035' }, f);
    const alav = el('rect', { x: 66, y: 134, width: 28, height: 20, rx: 3, fill: '#c62828' }, f); dinamicos.alav = alav;
    dinamicos.txFonte = texto(99, 171, '', { 'font-size': 9.5, fill: '#3d4348' }, f);
    ledDin(154, 138, 5, '#35d04a', (s) => s.fonte.ligada && !s.fonte.curto, f); texto(154, 153, 'DC OK', { 'font-size': 7.5 }, f);
    texto(66, 61, '+24 V', { 'font-size': 10.5, 'font-weight': 700, fill: '#b71c1c' }); texto(134, 61, '0 V', { 'font-size': 10.5, 'font-weight': 700, fill: '#0d47a1' });
    borne('ps:+', 66, Y_A, 'Fonte +24 V', 't', '#e9b9b0'); borne('ps:-', 134, Y_A, 'Fonte 0 V', 't', '#b3c6e6');
    // ---- S7-1200: CPU 1212C DC/DC/DC
    const corpo = '#5b6874', regua = '#4c5964', petro = '#8a97a3', claro = '#e4e9ed';
    const fixo = (x, y, rot, dica) => { const g = el('g', { class: 'fixo', transform: `translate(${x} ${y})` }, gDisp); el('circle', { r: 5.5, fill: '#aeb3b1', stroke: '#7d8482' }, g); el('line', { x1: -3.2, y1: -2, x2: 3.2, y2: 2, stroke: '#6d7472', 'stroke-width': 1.3 }, g); el('title', {}, g, dica); texto(x, y < 120 ? 61 : 150, rot, { 'font-size': 9, fill: '#6b7378' }); };
    el('rect', { x: 332, y: 64, width: 544, height: 116, rx: 5, fill: corpo, stroke: '#2f3941', 'stroke-width': 1.5 }, gDisp);
    el('rect', { x: 332, y: 64, width: 544, height: 28, rx: 5, fill: regua, stroke: '#3c4852' }, gDisp); el('rect', { x: 332, y: 153, width: 544, height: 27, rx: 5, fill: regua, stroke: '#3c4852' }, gDisp);
    el('rect', { x: 332, y: 94, width: 544, height: 1, fill: petro }, gDisp);
    el('rect', { x: 340, y: 100, width: 54, height: 13, fill: '#009999' }, gDisp); texto(367, 110, 'SIEMENS', { 'font-size': 9.5, 'font-weight': 700, fill: '#ffffff' }); texto(342, 120.5, 'SIMATIC S7-1200', { 'font-size': 8.5, 'text-anchor': 'start', fill: claro });
    texto(866, 110, 'CPU 1212C', { 'font-size': 11, 'font-weight': 700, 'text-anchor': 'end', fill: claro }); texto(866, 120.5, 'DC/DC/DC', { 'font-size': 9, 'text-anchor': 'end', fill: claro });
    [['RUN/STOP', (s) => s.clp.on, (s) => (s.clp.run ? '#35d04a' : '#ffb02e')], ['ERROR', () => false, () => '#ff3b30'], ['MAINT', () => false, () => '#ffb02e']].forEach(([n, fn, cor], k) => {
      const c = el('rect', { x: 344, y: 126 + k * 7.6, width: 9, height: 5, rx: 1, fill: '#30343a', stroke: '#16181a', 'stroke-width': 0.6 }, gDisp); dinamicos.leds.push({ c, cor, fn, din: true }); texto(357, 131 + k * 7.6, n, { 'font-size': 6.6, 'text-anchor': 'start', fill: claro }); });
    texto(527, 121, 'DI a', { 'font-size': 8, 'font-weight': 700, 'text-anchor': 'end', fill: claro }); texto(527, 144, 'DQ a', { 'font-size': 8, 'font-weight': 700, 'text-anchor': 'end', fill: claro });
    texto(651, 107, 'entradas %I0.0 a %I0.7 · comum 1M', { 'font-size': 7.5, fill: claro }); texto(621, 131, 'saídas %Q0.0 a %Q0.5', { 'font-size': 7.5, fill: claro });
    for (const k in POS_CPU) {
      const rot = k[0] === 'I' ? `.${k[1]}` : k;
      borne('clp:' + k, POS_CPU[k], Y_A, k[0] === 'I' ? `CPU, entrada %I0.${k[1]}` : `CPU ${k}`, 't'); texto(POS_CPU[k], 61, rot, { 'font-size': 10.5, 'font-weight': 700 });
      if (k[0] === 'I') { const i = +k[1]; ledDin(POS_CPU[k], 118, 4, '#35d04a', (s) => s.clp.on && s.clp.I[i]); }
    }
    fixo(412, Y_A, '⏚', 'Terra funcional'); fixo(442, Y_A, 'L+', 'Saída de 24 V para sensores (não usada na bancada)'); fixo(472, Y_A, 'M', 'Saída de 24 V para sensores (não usada na bancada)');
    fixo(796, Y_A, '2M', 'Entradas analógicas (não usadas na bancada)'); fixo(826, Y_A, '0', 'Entrada analógica 0'); fixo(856, Y_A, '1', 'Entrada analógica 1');
    fixo(482, 166, '3L+', 'Alimentação das saídas: ligação fixa'); fixo(512, 166, '3M', 'Alimentação das saídas: ligação fixa');
    F.saidas.forEach((nome, i) => { const x = 546 + i * 30; ledDin(x, 141, 4, '#35d04a', (s) => s.clp.on && s.clp.Q[i]); fixo(x, 166, `.${i}`, `Saída %Q0.${i}: ${nome} (ligação fixa)`); el('line', { x1: x, y1: 172, x2: x, y2: 190, stroke: '#6b7378', 'stroke-width': 2.2 }, gDisp); });
    for (const x of [482, 512]) el('line', { x1: x, y1: 172, x2: x, y2: 190, stroke: '#6b7378', 'stroke-width': 2.2 }, gDisp);
    texto(804, 163, 'saídas com ligação', { 'font-size': 7.5, fill: claro }); texto(804, 172, 'fixa até a esteira', { 'font-size': 7.5, fill: claro });
    el('rect', { x: 344, y: 157, width: 30, height: 18, rx: 2, fill: '#2b3035' }, gDisp); texto(359, 169, 'PN', { 'font-size': 8, fill: '#cfd6d2' }); texto(408, 169, 'PROFINET', { 'font-size': 6.8, fill: '#6b7378' });
    // ---- S7-1200: SM 1221 DI 8x24 Vcc
    el('rect', { x: 890, y: 64, width: 290, height: 116, rx: 5, fill: corpo, stroke: '#2f3941', 'stroke-width': 1.5 }, gDisp);
    el('rect', { x: 890, y: 64, width: 290, height: 28, rx: 5, fill: regua, stroke: '#3c4852' }, gDisp); el('rect', { x: 890, y: 153, width: 290, height: 27, rx: 5, fill: regua, stroke: '#3c4852' }, gDisp);
    el('rect', { x: 890, y: 94, width: 290, height: 1, fill: petro }, gDisp);
    texto(1170, 110, 'SM 1221', { 'font-size': 11, 'font-weight': 700, 'text-anchor': 'end', fill: claro }); texto(1170, 120.5, 'DI 8x24 VDC', { 'font-size': 9, 'text-anchor': 'end', fill: claro });
    texto(1170, 132, 'em cima: %I8.0 a %I8.3, comum 1M', { 'font-size': 7, 'text-anchor': 'end', fill: claro }); texto(1170, 141, 'embaixo: %I8.4 a %I8.7, comum 2M', { 'font-size': 7, 'text-anchor': 'end', fill: claro });
    { const c = el('rect', { x: 900, y: 105, width: 9, height: 5, rx: 1, fill: '#30343a', stroke: '#16181a', 'stroke-width': 0.6 }, gDisp); dinamicos.leds.push({ c, cor: '#35d04a', fn: (s) => s.clp.on }); texto(900, 121, 'DIAG', { 'font-size': 6.6, 'text-anchor': 'start', fill: claro }); }
    for (const k in POS_SM) {
      const [x, d] = POS_SM[k], cima = d === 't', rot = k[0] === 'I' ? `.${k[1]}` : k;
      borne('sm:' + k, x, cima ? Y_A : 166, k[0] === 'I' ? `SM 1221, entrada %I8.${k[1]}` : `SM 1221, comum ${k}`, d);
      texto(x, cima ? 61 : 150, rot, { 'font-size': 10.5, 'font-weight': 700 });
      if (k[0] === 'I') { const i = 8 + +k[1]; ledDin(x, cima ? 107 : 133, 4, '#35d04a', (s) => s.clp.on && s.clp.I[i]); }
    }
    // ---- botoeiras
    el('rect', { x: 23, y: 242, width: 200, height: 112, rx: 6, fill: 'rgba(0,0,0,.25)' }, gDisp); el('rect', { x: 20, y: 238, width: 200, height: 114, rx: 6, fill: 'url(#tampaPainel)', stroke: '#8d9498', 'stroke-width': 1.5 }, gDisp); texto(120, 284, 'TAMPA DO', { 'font-size': 7, 'font-weight': 700, fill: '#5a6165' }); texto(120, 293, 'PAINEL', { 'font-size': 7, 'font-weight': 700, fill: '#5a6165' });
    for (const [b, x, cor, nome, t1, t2, tipo] of [['b1', 72, '#1f9d3a', 'B1 LIGA', '13', '14', 'NA'], ['b2', 168, '#c62828', 'B2 DESLIGA', '11', '12', 'NF']]) {
      borne(`${b}:${t1}`, x - 16, Y_B + 4, `${nome} borne ${t1}`, 'B'); borne(`${b}:${t2}`, x + 16, Y_B + 4, `${nome} borne ${t2}`, 'B');
      texto(x - 34, 256, t1, { 'font-size': 9.5 }); texto(x + 34, 256, t2, { 'font-size': 9.5 });
      const g = el('g', { class: 'clic botao3', 'data-botao': b }, gDisp);
      el('circle', { cx: x, cy: 299, r: 25, fill: 'url(#aroInox)', stroke: '#6b7378', 'stroke-width': 1.2 }, g); const tampa = el('circle', { cx: x, cy: 299, r: 18, fill: cor, stroke: '#00000055', 'stroke-width': 2 }, g); dinamicos[b] = tampa; el('circle', { cx: x, cy: 299, r: 18, fill: 'url(#luzBotao)', 'pointer-events': 'none' }, g); if (b === 'b1') el('rect', { x: x - 1.4, y: 291, width: 2.8, height: 16, fill: '#fff', opacity: 0.9 }, g); else el('circle', { cx: x, cy: 299, r: 6.5, fill: 'none', stroke: '#fff', 'stroke-width': 2.6, opacity: 0.9 }, g);
      el('rect', { x: x - 46, y: 330, width: 92, height: 17, rx: 2, fill: '#f4f4f0', stroke: '#8d9498' }, gDisp); texto(x, 342, `${nome} · ${tipo}`, { 'font-size': 9.5, 'font-weight': 700 });
    }
    // ---- cabos dos sensores
    S.est.forEach((e, n) => {
      const x0 = X_EST(n);
      el('rect', { x: x0, y: 238, width: 228, height: 114, rx: 6, fill: e ? '#e6e8e4' : '#d6d9d5', stroke: '#8d9498', 'stroke-width': 1.2, 'stroke-dasharray': e ? '' : '5 4' }, gDisp);
      el('rect', { x: x0 + 5, y: 329, width: 28, height: 18, rx: 3, fill: '#2b3035' }, gDisp); texto(x0 + 19, 342.5, `E${n + 1}`, { 'font-size': 12, 'font-weight': 700, fill: '#fff' });
      if (!e) { texto(x0 + 120, 292, 'estação vazia', { fill: '#6b7378' }); texto(x0 + 120, 307, 'escolha um sensor na aba Sensores', { 'font-size': 9.5, fill: '#6b7378' }); return; }
      const s = F.sensores.find((q) => q.id === e.id), fios = s.fios, m = fios.length, passo = Math.min(34, 196 / m), xi = x0 + 114 - (passo * (m - 1)) / 2;
      texto(x0 + 40, 337, `${s.fab} ${s.modelo}`.slice(0, 34), { 'font-size': 9.5, 'font-weight': 700, 'text-anchor': 'start' }); texto(x0 + 40, 347.5, `${s.nomeTipo.replace('Fotoelétrico ', '')} · ${s.saida === 'PP' ? 'push-pull' : s.saida}`.slice(0, 44), { 'font-size': 8.3, fill: '#4a5055', 'text-anchor': 'start' });
      const temEm = fios.some((q) => q.t === 'ebn');
      const grupos = temEm ? [[fios.filter((q) => q.t[0] !== 'e'), 'receptor'], [fios.filter((q) => q.t[0] === 'e'), 'emissor']] : [[fios, '']];
      let k = 0;
      for (const [lista, nomeCabo] of grupos) {
        const xa = xi + k * passo, xb = xi + (k + lista.length - 1) * passo, xc = (xa + xb) / 2;
        el('path', { d: `M${xc} 324 L${xc} 313`, stroke: '#55595c', 'stroke-width': 10, 'stroke-linecap': 'round' }, gDisp);
        if (nomeCabo) texto(xc + 9, 322, nomeCabo, { 'font-size': 7.5, fill: '#3d4348', 'text-anchor': 'start' });
        for (const fio of lista) {
          const x = xi + k * passo; k++;
          el('path', { d: `M${xc} 312 C${xc} 300 ${x} 304 ${x} 292 L${x} ${Y_B + 8}`, fill: 'none', stroke: '#00000030', 'stroke-width': 5.5 }, gDisp);
          el('path', { d: `M${xc} 312 C${xc} 300 ${x} 304 ${x} 292 L${x} ${Y_B + 8}`, fill: 'none', stroke: COR_FIO[fio.cor], 'stroke-width': 4 }, gDisp);
          el('rect', { x: x - 15, y: 266, width: 30, height: 21, rx: 3, fill: '#fffdf2', stroke: '#8d9498', 'stroke-width': 0.8 }, gDisp);
          texto(x, 274.5, fio.cor, { 'font-size': 7.6, 'font-weight': 700 }); texto(x, 283.5, fio.fn.replace(' do emissor', '').replace(/ \(.*/, '').slice(0, 9), { 'font-size': 7.4, fill: '#3d4348' });
          borne(`s${n + 1}:${fio.t}`, x, Y_B, `E${n + 1} ${fio.cor}: ${fio.fn}`, 'B', COR_FIO[fio.cor]);
        }
      }
    });
    desenharFios();
  }

  // ---------------------------------------------------------------- fios
  function corDoFio(a, b) {
    for (const x of [a, b]) { const m = /^s(\d):(\w+)/.exec(x); if (m && S.est[m[1] - 1]) { const s = F.sensores.find((q) => q.id === S.est[m[1] - 1].id), f = s.fios.find((q) => q.t === m[2]); if (f) return COR_FIO[f.cor]; } }
    if (a === 'ps:+' || b === 'ps:+') return '#c62828';
    if (a === 'ps:-' || b === 'ps:-') return '#16337a';
    return '#4a4f55';
  }
  function caminho(a, b, i) {
    let p = pos[a], q = pos[b]; if (!p || !q) return null;
    if (p.duto === 't' && q.duto === 'm') [p, q] = [q, p];
    const pista = i % 12, yt = 12 + pista * 3, ym = 191 + pista * 3.1, xv = 198 + pista * 10;
    if (p.duto === q.duto) { const y = p.duto === 't' ? yt : ym; return [[p.x, p.y], [p.x, y], [q.x, y], [q.x, q.y]]; }
    return [[p.x, p.y], [p.x, ym], [xv, ym], [xv, yt], [q.x, yt], [q.x, q.y]];
  }
  let conhec = null; const numeroDe = (a, b) => { for (const x of [a, b]) { const m = /^(clp|sm):I(\d)$/.exec(x); if (m) return `I${m[1] === 'sm' ? 8 : 0}.${m[2]}`; } return [a, b].includes('ps:+') ? '24V' : [a, b].includes('ps:-') ? '0V' : a.split(':')[1]; };
  function desenharFios() {
    gFios.innerHTML = '';
    S.fios.forEach(([a, b], i) => {
      const pts = caminho(a, b, i); if (!pts) return;
      const d = caminho2d(pts, 8), cor = corDoFio(a, b), g = el('g', { class: 'fio', 'data-a': a, 'data-b': b }, gFios), c = `${a}>${b}`, nova = conhec && !conhec.has(c), A = pos[a], B = pos[b], n = numeroDe(a, b);
      g.innerHTML = `<path class="toque" d="${d}"/>${capa2d(d, cor, nova ? 'nova' : '')}` + [A, B].map((q) => { const s = q.y > (q.duto === 't' ? 0 : 190) ? 1 : -1; return ilhos2d(q.x, q.y, s, cor) + (q.duto === 't' ? '' : anilha2d(q.x, q.y - s * 23, n)); }).join('');
      el('title', {}, g, `${nomeBorne(a, F, S)} → ${nomeBorne(b, F, S)}  (clique para tirar este fio)`);
    });
    conhec = new Set(S.fios.map(([a, b]) => `${a}>${b}`));
  }

  // ---------------------------------------------------------------- interação
  const pt = (ev) => { const m = svg.getScreenCTM().inverse(); return { x: ev.clientX * m.a + ev.clientY * m.c + m.e, y: ev.clientX * m.b + ev.clientY * m.d + m.f }; };
  const borneEm = (ev) => { const alvo = document.elementFromPoint(ev.clientX, ev.clientY); const g = alvo && alvo.closest && alvo.closest('.borne'); return g ? g.dataset.b : null; };
  function ligar(a, b) { if (a && b && a !== b) api.enviar({ cmd: 'fio', a, b }); }
  function soltarElastico() { gCima.innerHTML = ''; arrasto = null; }
  svg.addEventListener('pointerdown', (ev) => {
    const b = borneEm(ev);
    if (b) {
      ev.preventDefault();
      if (multi) { if (!multi.a || multi.b) multi = { a: b, b: null }; else multi.b = b; marcar(); return; }
      if (armado && armado !== b) { ligar(armado, b); armado = null; marcar(); return; }
      arrasto = { de: b, linha: el('line', { class: 'elastico', x1: pos[b].x, y1: pos[b].y, x2: pos[b].x, y2: pos[b].y }, gCima), andou: false };
      return;
    }
    const fio = ev.target.closest && ev.target.closest('.fio');
    if (fio) { api.enviar({ cmd: 'tirarFio', a: fio.dataset.a, b: fio.dataset.b }); return; }
    const bot = ev.target.closest && ev.target.closest('[data-botao]');
    if (bot) { const nome = bot.dataset.botao; api.enviar({ cmd: 'botao', b: nome, v: true }); const solta = () => { api.enviar({ cmd: 'botao', b: nome, v: false }); window.removeEventListener('pointerup', solta); }; window.addEventListener('pointerup', solta); return; }
    const ac = ev.target.closest && ev.target.closest('[data-acao]');
    if (ac && S && ac.dataset.acao === 'fonte') api.enviar({ cmd: 'fonte', ligada: !S.fonte.ligada });
    armado = null; marcar();
  });
  window.addEventListener('pointermove', (ev) => { if (!arrasto) return; const p = pt(ev); arrasto.linha.setAttribute('x2', p.x); arrasto.linha.setAttribute('y2', p.y); arrasto.andou = arrasto.andou || Math.hypot(p.x - pos[arrasto.de].x, p.y - pos[arrasto.de].y) > 12; });
  window.addEventListener('pointerup', (ev) => {
    if (!arrasto) return;
    const b = borneEm(ev), de = arrasto.de, andou = arrasto.andou; soltarElastico();
    if (b && b !== de) { ligar(de, b); armado = null; } else if (!andou) armado = armado === de ? null : de;
    marcar();
  });
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { armado = null; soltarElastico(); marcar(); } });
  host.querySelector('.lig-barra').addEventListener('click', (ev) => {
    const a = ev.target.dataset.a;
    if (a === 'gabtudo') { guia = null; (async () => { let n = 0; for (let i = 0; i < 4; i++) if (S.est[i]) { await api.enviar({ cmd: 'gabarito', est: i + 1 }); n++; } if (!n) api.avisar('Não há sensor instalado. Escolha um na aba Sensores.'); })(); return; }
    if (a === 'fabrica') api.enviar({ cmd: 'fiosFabrica' });
    else if (a === 'limpar') api.enviar({ cmd: 'limparFios' });
    else if (a === 'tensoes') { tensoes = ev.target.checked; pintar(); }
    else if (a === 'multi') { multi = multi ? null : { a: null, b: null }; ev.target.classList.toggle('ativo', !!multi); marcar(); }
  });
  diag.addEventListener('click', (ev) => { const n = ev.target.dataset.gab; if (n) { guia = null; api.enviar({ cmd: 'gabarito', est: +n }); } if (ev.target.dataset.guia) iniciarGuia(+ev.target.dataset.guia); });
  // ---------------------------------------------------------------- ligação guiada: um fio por vez, com os dois bornes piscando e o porquê
  const elGuia = host.querySelector('.lig-guia'); let guia = null;
  const COR_NOME = { bn: 'marrom', bu: 'azul', bk: 'preto', wh: 'branco', ebn: 'marrom do emissor', ebu: 'azul do emissor' };
  function porque(a, b, P) {
    const sb = [a, b].find((x) => x[0] === 's' && x[1] !== 'm'), t = sb ? sb.split(':')[1] : null;
    if (t === 'bn' || t === 'ebn') return 'O marrom é o positivo do sensor. Todo sensor de 3 fios precisa de +24 V no marrom para funcionar.';
    if (t === 'bu' || t === 'ebu') return 'O azul é o negativo do sensor. Sem o 0 V no azul o sensor não liga, mesmo com o marrom no +24 V.';
    if (t === 'bk' || t === 'wh') return `O ${COR_NOME[t]} é a saída: leva o sinal até a entrada %${P.end} do CLP. ${P.npn ? 'Sensor NPN: quando detecta, o fio de saída vai para 0 V.' : P.saida === 'PP' ? 'Saída push-pull: aqui ela trabalha como PNP e manda +24 V quando detecta.' : 'Sensor PNP: quando detecta, o fio de saída manda +24 V.'}`;
    return `O comum ${P.nomeComum} fecha o circuito das entradas. ${P.npn ? 'Com sensor NPN o comum vai no +24 V, porque o sensor puxa a entrada para 0 V.' : 'Com sensor PNP o comum vai no 0 V, porque o sensor manda +24 V para a entrada.'}`;
  }
  async function iniciarGuia(n) {
    for (const [a, b] of S.fios.filter(([x, y]) => x.startsWith(`s${n}:`) || y.startsWith(`s${n}:`))) await api.enviar({ cmd: 'tirarFio', a, b });   // começa do zero neste sensor
    const r = await api.enviar({ cmd: 'plano', est: n }); if (!r || r.ok === false) return;
    guia = r.plano; guia.total = guia.fios.length; mostrarGuia();
  }
  function mostrarGuia() {
    const alvos = new Set(); svg.querySelectorAll('.borne.guia').forEach((g) => alvos.add(g));
    const por = (classe, html) => { if (elGuia.dataset.h !== classe + html) { elGuia.dataset.h = classe + html; elGuia.className = classe; elGuia.innerHTML = html; } };      // só redesenha quando muda: senão o botão some debaixo do clique
    if (!guia) { alvos.forEach((g) => g.classList.remove('guia')); elGuia.hidden = true; return; }
    const tem = (a, b) => S.fios.some(([x, y]) => (x === a && y === b) || (x === b && y === a)), falta = guia.fios.filter(([a, b]) => !tem(a, b));
    elGuia.hidden = false;
    if (!falta.length) { alvos.forEach((g) => g.classList.remove('guia')); por('lig-guia pronto', `<b>E${guia.est} ligado.</b><span>Confira no quadro acima: o sinal chega em %${guia.end}. Aproxime uma peça na aba Ajuste e veja o LED da entrada acender no CLP.</span><button class="mini" data-fim="1">Fechar</button>`); return; }
    const [a, b] = falta[0], passo = guia.total - falta.length + 1;
    por('lig-guia', `<b>E${guia.est} · passo ${passo} de ${guia.total}</b><span><strong>Ligue ${nomeBorne(a, F, S)} em ${nomeBorne(b, F, S)}</strong> (os dois bornes estão piscando: arraste de um até o outro). ${porque(a, b, guia)}</span><button class="mini" data-fim="1">Sair</button>`);
    for (const id of [a, b]) { const g = svg.querySelector(`.borne[data-b="${id}"]`); if (g) { g.classList.add('guia'); alvos.delete(g); } }
    alvos.forEach((g) => g.classList.remove('guia'));
  }
  elGuia.addEventListener('click', (ev) => { if (ev.target.dataset.fim) { guia = null; mostrarGuia(); } });

  // ---------------------------------------------------------------- multímetro desenhado: aparelho que dá para arrastar e as duas pontas de prova nos bornes clicados
  const mm = { x: 1046, y: 72, w: 140, arr: null, cv: null, ch: '' };
  function desenharMulti() {
    gMed.replaceChildren(); mm.cv = null; if (!multi) return; const { x, y } = mm;
    const J = (n) => [x + mm.w * (0.055 + 0.89 * FACE.jacks[n][0] / FACE.W), y + mm.w * (0.055 + 0.89 * FACE.jacks[n][1] / FACE.W)], fo = el('foreignObject', { class: 'corpo', x, y, width: mm.w, height: mm.w * 1.89 }, gMed);
    fo.innerHTML = '<div xmlns="http://www.w3.org/1999/xhtml" class="mm-capa"><canvas width="600" height="1200"></canvas></div>'; mm.cv = fo.querySelector('canvas'); mm.ch = '';
    const g = el('g', { 'pointer-events': 'none' }, gMed); g.innerHTML = [[multi.b, '#202326', 22, 'COM', -46], [multi.a, '#d8281a', -22, 'V', -22]].map(([id, cor, ang, jk, dx]) => {
      const p = id && pos[id], px = p ? p.x : x + dx, py = p ? p.y : y + 34, a = !p ? 0 : p.y > 230 ? 180 + ang : ang, [fx, fy, r] = fimPonta(px, py, a), [jx, jy] = J(jk), baixo = Math.min(346, Math.max(fy, jy) + 30 + Math.abs(fx - jx) * 0.08);
      return capa2d(`M${fx} ${fy}C${fx - Math.sin(r) * 40} ${Math.min(346, fy + 44)} ${jx} ${baixo} ${jx} ${jy + 18}V${jy}`, cor) + `<rect x="${jx - 4.5}" y="${jy - 4}" width="9" height="21" rx="3" fill="${tons(cor)[0]}" stroke="${tons(cor)[1]}"/>` + ponta2d(px, py, a, cor); }).join('');
    fo.addEventListener('pointerdown', (ev) => { const p = pt(ev); mm.arr = { dx: mm.x - p.x, dy: mm.y - p.y }; ev.stopPropagation(); ev.preventDefault(); });
    lcd2d();
  }
  function lcd2d() { if (!mm.cv || !S) return; const va = multi && multi.a ? S.niveis[multi.a] : null, vb = multi && multi.b ? S.niveis[multi.b] : null, txt = (va === null || va === undefined || vb === null || vb === undefined ? 0 : va - vb).toFixed(2); if (txt === mm.ch) return; mm.ch = txt; const c = mm.cv.getContext('2d'); c.setTransform(1.5, 0, 0, 1.5, 0, 0); desenhaFrente(c, { relevo: true, f: 'V=', lcd: { txt, un: 'V', modo: 'AUTO' } }); }
  window.addEventListener('pointermove', (ev) => { if (!mm.arr) return; const p = pt(ev); mm.x = Math.max(0, Math.min(1196 - mm.w, p.x + mm.arr.dx)); mm.y = Math.max(0, Math.min(354 - mm.w * 1.89, p.y + mm.arr.dy)); desenharMulti(); });
  window.addEventListener('pointerup', () => { mm.arr = null; });

  function marcar() {
    for (const id in dinamicos.bornes) { const g = dinamicos.bornes[id]; g.classList.toggle('armado', id === armado); g.classList.toggle('ponta-v', !!multi && multi.a === id); g.classList.toggle('ponta-p', !!multi && multi.b === id); }
    svg.classList.toggle('multimetro', !!multi); desenharMulti(); pintar();
  }
  const volts = (v) => (v === null || v === undefined ? null : v);
  function pintar() {
    if (!S) return;
    for (const id in dinamicos.bornes) { const v = volts(S.niveis[id]); const g = dinamicos.bornes[id]; g.classList.toggle('v24', tensoes && v === 24); g.classList.toggle('v0', tensoes && v === 0); g.classList.toggle('vx', tensoes && v === null); }
    for (const l of dinamicos.leds) l.c.setAttribute('fill', l.fn(S) ? (typeof l.cor === 'function' ? l.cor(S) : l.cor) : '#30343a');
    if (dinamicos.alav) { dinamicos.alav.setAttribute('x', S.fonte.ligada ? 96 : 66); dinamicos.alav.setAttribute('fill', S.fonte.ligada ? '#2e9d48' : '#c62828'); dinamicos.txFonte.textContent = S.fonte.curto ? 'CURTO: proteção atuou' : S.fonte.ligada ? 'Q1 ligado (clique: desliga)' : 'Q1 desligado (clique: liga)'; }
    for (const b of ['b1', 'b2']) if (dinamicos[b]) dinamicos[b].setAttribute('r', S.botoes[b] ? 15.5 : 18);
    elMulti.hidden = !multi; lcd2d();
    if (multi) {
      if (!multi.a) elMulti.innerHTML = 'Multímetro: clique no borne da <b class="pv">ponta vermelha</b> (o aparelho dá para arrastar)';
      else if (!multi.b) elMulti.innerHTML = `<b class="pv">Vermelha</b> em ${nomeBorne(multi.a, F, S)}. Agora clique no borne da <b class="pp">ponta preta</b>`;
      else {
        const va = volts(S.niveis[multi.a]), vb = volts(S.niveis[multi.b]);
        const solto = va === null || vb === null;
        elMulti.innerHTML = `<b class="pv">${nomeBorne(multi.a, F, S)}</b> − <b class="pp">${nomeBorne(multi.b, F, S)}</b> = <b class="leit">${solto ? '0,0' : ((va - vb).toFixed(1)).replace('.', ',')} V</b>${solto ? ' (um dos pontos está flutuando)' : ''}`;
      }
    }
  }
  function diagnostico() {
    diag.innerHTML = S.est.map((e, n) => {
      if (!e) return `<div class="dg vazio"><b>E${n + 1}</b><span>sem sensor</span></div>`;
      const d = e.dica || { nivel: 'aviso', txt: '' };
      return `<div class="dg ${d.nivel}"><b>E${n + 1}</b><span>${d.txt}</span><button class="mini" data-gab="${n + 1}" title="Gabarito: faz sozinho a ligação correta deste sensor numa entrada livre">Ligar sozinho</button><button class="mini guiar" data-guia="${n + 1}" title="Ensina a ligar este sensor um fio por vez, explicando cada um">Passo a passo</button></div>`;
    }).join('');
  }

  let chaveDiag = '';
  function atualizar(novo) {
    const antes = S; S = novo;
    if (S.rev !== rev || !antes) { rev = S.rev; desenhar(); marcar(); }
    else pintar();
    const cd = S.est.map((e) => (e ? e.dica.txt : '')).join('|');
    if (cd !== chaveDiag) { chaveDiag = cd; diagnostico(); }
    if (guia) { if (!S.est[guia.est - 1]) guia = null; mostrarGuia(); }
  }
  return { atualizar };
}
