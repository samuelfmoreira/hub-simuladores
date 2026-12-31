/* =====================================================================
   APP.JS — Interface do simulador (painel SVG, cabos, instrumentos,
   roteiro de exercícios, sessão do aluno)
   ===================================================================== */
(function () {
  'use strict';

  const K = window.KIT, EX = window.EXERCICIOS, { Engine } = window.SimEngine;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const WIRE_COLORS = { preto: '#1c1c1c', vermelho: '#d32b22', azul: '#2a63d4', verde: '#2d9a49', amarelo: '#e8c020', branco: '#f0efe9', cinza: '#8c8f93' };

  const S = {
    layout: {}, editLayout: false, selMod: null, layoutDirty3D: false,
    engine: null, ex: null, speed: 1, wireColor: 'preto', sel: null, pending: null, view: null,
    svg: null, els: {}, cache: {}, lastT: 0, discAngle: 0, highlight: new Set(), hlTimer: 0,
    results: null, progress: {}, sessao: null, saveTimer: null, dirty: false, tab: 'painel', quiz: {}, logLines: []
  };

  /* ================================================================
     SVG helpers
     ================================================================ */
  const svgEl = (tag, attrs, html) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (html) e.innerHTML = html;
    return e;
  };
  const A = o => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
  const T = (x, y, s, cls, extra) => `<text x="${x}" y="${y}" class="${cls || 'lbl'}" ${A(extra || {})}>${esc(s)}</text>`;

  /* ================================================================
     Painel — desenho estático dos módulos
     ================================================================ */
  /* Os estilos do painel (classe .tiny etc.) sobrescrevem atributos de apresentação do SVG.
     Converte font-size/fill/font-weight dos <text> em style inline, que tem prioridade. */
  function fixSvgText(html) {
    return html.replace(/<text\b([^>]*)>/g, (m, attrs) => {
      let st = '';
      let a = attrs.replace(/\s(font-size|fill|font-weight)="([^"]*)"/g, (mm, k, v) => { st += `${k}:${k === 'font-size' && /^[\d.]+$/.test(v) ? v + 'px' : v};`; return ''; });
      if (!st) return m;
      if (/\sstyle="/.test(a)) a = a.replace(/\sstyle="([^"]*)"/, (mm, v) => ` style="${v.replace(/;?$/, ';')}${st}"`);
      else a += ` style="${st}"`;
      return `<text${a}>`;
    });
  }
  window.fixSvgText = fixSvgText;

  function plate(m) {
    const { x, y, w, h } = m;
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" class="plate"/>`;
    // laterais de plástico verde-limão (peças moldadas que formam o "cassete")
    s += `<rect x="${x}" y="${y - 6}" width="11" height="${h + 12}" rx="2" class="lime"/><rect x="${x + w - 11}" y="${y - 6}" width="11" height="${h + 12}" rx="2" class="lime"/>`;
    s += `<rect x="${x + 2.5}" y="${y + 16}" width="6" height="${h - 32}" rx="2" fill="#8fbd25"/><rect x="${x + w - 8.5}" y="${y + 16}" width="6" height="${h - 32}" rx="2" fill="#8fbd25"/>`;
    // perfis de alumínio superior e inferior (guias de encaixe)
    s += `<rect x="${x - 3}" y="${y - 12}" width="${w + 6}" height="15" rx="1.5" class="rail"/><line x1="${x - 3}" y1="${y - 5}" x2="${x + w + 3}" y2="${y - 5}" stroke="#9fa2a3" stroke-width="1"/>`;
    s += `<rect x="${x - 3}" y="${y + h - 3}" width="${w + 6}" height="15" rx="1.5" class="rail"/><line x1="${x - 3}" y1="${y + h + 4}" x2="${x + w + 3}" y2="${y + h + 4}" stroke="#9fa2a3" stroke-width="1"/>`;
    s += T(x + 18, y + h - 16, m.title, 'mod-title');
    s += T(x + w - 18, y + h - 16, m.brand, 'brand', { 'text-anchor': 'end' });
    return s;
  }

  function jack(j) {
    const col = K.jackColorHex[j.color];
    const stroke = j.color === 'w' ? '#a9a59d' : j.color === 'k' ? '#000' : 'rgba(0,0,0,.35)';
    return `<g class="jack" id="jack-${cssId(j.id)}" data-id="${j.id}" transform="translate(${j.x},${j.y})">
      <circle r="17" class="jack-hit"/>
      <circle r="14.5" fill="${col}" stroke="${stroke}" stroke-width="1.2"/>
      <circle r="9" fill="#2b2b2b"/><circle r="5.2" fill="#0b0b0b"/>
      <circle r="18" class="jack-ring"/>
      ${j.label ? T(0, j.lb ? 29 : -21, j.label, 'jack-lbl', { 'text-anchor': 'middle' }) : ''}
    </g>`;
  }
  const cssId = id => id.replace(/[^\w-]/g, '_');

  /* símbolos de contato (horizontais, entre dois bornes) */
  function symContact(x1, x2, y, kind) {
    const mx = (x1 + x2) / 2;
    let s = `<line x1="${x1 + 17}" y1="${y}" x2="${mx - 9}" y2="${y}" class="sym"/><line x1="${mx + 9}" y1="${y}" x2="${x2 - 17}" y2="${y}" class="sym"/>`;
    if (kind === 'NA') s += `<line x1="${mx - 9}" y1="${y}" x2="${mx + 9}" y2="${y - 9}" class="sym"/>`;
    else s += `<line x1="${mx - 9}" y1="${y}" x2="${mx + 9}" y2="${y - 9}" class="sym"/><line x1="${mx + 9}" y1="${y - 10}" x2="${mx + 9}" y2="${y + 3}" class="sym"/>`;
    return s;
  }
  function symLampH(x1, x2, y, lblAbove) {
    const mx = (x1 + x2) / 2;
    if (lblAbove) return `<line x1="${x1 + 17}" y1="${y}" x2="${mx - 8}" y2="${y}" class="sym"/><line x1="${mx + 8}" y1="${y}" x2="${x2 - 17}" y2="${y}" class="sym"/>
      <circle cx="${mx}" cy="${y}" r="8" class="sym"/><line x1="${mx - 5.5}" y1="${y - 5.5}" x2="${mx + 5.5}" y2="${y + 5.5}" class="sym"/><line x1="${mx - 5.5}" y1="${y + 5.5}" x2="${mx + 5.5}" y2="${y - 5.5}" class="sym"/>
      ${T(mx, y + 18, '24V', 'tiny', { 'text-anchor': 'middle', 'font-size': '6' })}`;
    return `<line x1="${x1 + 17}" y1="${y}" x2="${mx - 8}" y2="${y}" class="sym"/><line x1="${mx + 8}" y1="${y}" x2="${x2 - 17}" y2="${y}" class="sym"/>
      <circle cx="${mx}" cy="${y}" r="8" class="sym"/><line x1="${mx - 5.5}" y1="${y - 5.5}" x2="${mx + 5.5}" y2="${y + 5.5}" class="sym"/><line x1="${mx - 5.5}" y1="${y + 5.5}" x2="${mx + 5.5}" y2="${y - 5.5}" class="sym"/>
      ${T(mx, y + 20, '24Vcc', 'tiny', { 'text-anchor': 'middle' })}`;
  }
  function symContactV(x, y1, y2, kind) {
    const my = (y1 + y2) / 2;
    let s = `<line x1="${x}" y1="${y1 + 17}" x2="${x}" y2="${my - 9}" class="sym"/><line x1="${x}" y1="${my + 9}" x2="${x}" y2="${y2 - 17}" class="sym"/>`;
    if (kind === 'NA') s += `<line x1="${x}" y1="${my + 9}" x2="${x - 9}" y2="${my - 9}" class="sym"/>`;
    else s += `<line x1="${x}" y1="${my + 9}" x2="${x - 9}" y2="${my - 9}" class="sym"/><line x1="${x - 10}" y1="${my - 9}" x2="${x + 3}" y2="${my - 9}" class="sym"/>`;
    s += `<text x="${x - 16}" y="${my + 4}" class="tiny" text-anchor="end">E</text>`;
    return s;
  }

  function drawBancada(m) {
    const { x, y } = m;
    let s = plate(m);
    // Chave geral
    s += T(x + 70, y + 28, 'CHAVE GERAL', 'small', { 'text-anchor': 'middle' });
    s += `<rect x="${x + 40}" y="${y + 34}" width="60" height="62" rx="6" fill="#f1c40f" stroke="#b8960b"/>
      <text x="${x + 106}" y="${y + 44}" class="tiny" font-weight="700">ON</text><text x="${x + 106}" y="${y + 92}" class="tiny" font-weight="700">OFF</text>
      <g id="chavegeral" class="clickable" transform="translate(${x + 70},${y + 65})">
        <g id="chavegeral-knob"><rect x="-9" y="-26" width="18" height="48" rx="6" fill="#c0392b" stroke="#7b1f16"/><rect x="-3.5" y="-22" width="7" height="22" rx="2" fill="#e74c3c"/></g>
      </g>`;
    // Disjuntor tripolar
    s += T(x + 300, y + 28, 'DISJUNTOR C10 · DR 30mA', 'small', { 'text-anchor': 'middle' });
    s += `<g id="disjuntor" class="clickable"><rect x="${x + 200}" y="${y + 40}" width="200" height="62" rx="3" fill="#f4f4f2" stroke="#b5b5b0"/>
      ${[0, 1, 2].map(i => `<rect x="${x + 212 + i * 36}" y="${y + 48}" width="26" height="46" rx="2" fill="#e8e8e4" stroke="#c7c7c2"/>`).join('')}
      <rect id="disj-lever" x="${x + 212}" y="${y + 56}" width="98" height="16" rx="2" fill="#2c2c2c"/>
      <rect x="${x + 324}" y="${y + 48}" width="70" height="46" rx="2" fill="#e8e8e4" stroke="#c7c7c2"/>
      <rect id="dr-lever" x="${x + 336}" y="${y + 56}" width="24" height="16" rx="2" fill="#2c2c2c"/>
      <rect x="${x + 366}" y="${y + 56}" width="18" height="10" rx="3" fill="#555"/>
      ${T(x + 300, y + 112, 'Schneider Easy9', 'tiny', { 'text-anchor': 'middle' })}</g>`;
    s += `<text id="disj-status" x="${x + 300}" y="${y + 124}" class="tiny status-ok" text-anchor="middle"></text>`;
    // Emergência da bancada
    s += `<g id="emg-bancada" class="clickable" transform="translate(${x + 620},${y + 70})">
      <circle r="38" fill="#f5d800"/><text y="-30" class="tiny" text-anchor="middle" font-size="6" font-weight="700">DESLIGA</text>
      <circle id="emg-bancada-cap" r="24" fill="#d8392b" stroke="#8d2318" stroke-width="2"/>
      <text y="33" class="tiny" text-anchor="middle" font-size="5.5" font-weight="700">EMERGÊNCIA</text></g>`;
    s += `<g transform="translate(${x + 520},${y + 70})"><circle id="bench-led" r="6" class="led-off"/><text x="12" y="4" class="tiny">BANCADA</text></g>`;
    return s;
  }

  function drawFonte(m) {
    const { x, y } = m;
    let s = plate(m);
    // aviso de perigo à esquerda (fora das caixas de bornes)
    s += `<polygon points="${x + 44},${y + 36} ${x + 58},${y + 60} ${x + 30},${y + 60}" fill="#f1c40f" stroke="#333"/><text x="${x + 44}" y="${y + 57}" class="tiny" text-anchor="middle" font-size="11" font-weight="700">!</text>`;
    s += T(x + 44, y + 72, 'PERIGO', 'tiny', { 'text-anchor': 'middle', 'font-weight': '700', 'font-size': '6.5' }) + T(x + 44, y + 80, 'ELETRICIDADE', 'tiny', { 'text-anchor': 'middle', 'font-size': '5.5' });
    // caixas CA e CC
    m.jacks.forEach(j => { if (!j.label) { const top = m.jacks.find(k => k.x === j.x && k.y < j.y); s += `<line x1="${j.x}" y1="${top.y + 17}" x2="${j.x}" y2="${j.y - 17}" class="sym"/>`; } });
    // indicação da rede (à direita da fonte CC)
    s += `<rect x="${x + 690}" y="${y + 36}" width="96" height="44" rx="3" fill="#1b1f23"/><text x="${x + 738}" y="${y + 49}" class="tiny" text-anchor="middle" fill="#8fa0ad" font-size="6">REDE</text><text id="rede-lbl" x="${x + 738}" y="${y + 62}" class="tiny" text-anchor="middle" fill="#dff3ff" font-size="7" font-weight="700"></text><text id="rede-lbl2" x="${x + 738}" y="${y + 73}" class="tiny" text-anchor="middle" fill="#dff3ff" font-size="6"></text>`;
    s += `<g transform="translate(${x + 806},${y + 58})"><circle id="dc-led" r="6" class="led-off"/><text x="11" y="3" class="tiny">24 Vcc</text></g>`;
    s += `<rect id="dc-prot" x="${x + 690}" y="${y + 86}" width="130" height="18" rx="3" fill="#e04a3a" opacity="0"/><text id="dc-prot-txt" x="${x + 755}" y="${y + 99}" class="tiny" text-anchor="middle" fill="#fff" opacity="0">FONTE EM PROTEÇÃO</text>`;
    return s;
  }

  function trimpot(id, cx, cy, title, lmin, lmax) {
    const [t1, t2] = title.split(' ');
    let s = `<g id="trim-${id}" class="trimpot" data-trim="${id}" transform="translate(${cx},${cy})">`;
    // escala
    for (let i = 0; i <= 10; i++) { const a = (-135 + 27 * i) * Math.PI / 180; s += `<line x1="${Math.sin(a) * 17}" y1="${-Math.cos(a) * 17}" x2="${Math.sin(a) * 20}" y2="${-Math.cos(a) * 20}" stroke="#333" stroke-width="${i % 5 ? 0.8 : 1.4}"/>`; }
    s += `<circle r="14" fill="#dfe1e4" stroke="#8a8e92" stroke-width="1.2"/><circle r="9.5" fill="#f1f1ee" stroke="#b5b5ae"/><circle cx="-3" cy="-3" r="4" fill="#fafaf7"/>`;
    s += `<g id="trim-${id}-ptr"><line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#c4c4bc" stroke-width="1.6" stroke-linecap="round"/><line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#c4c4bc" stroke-width="1.6" stroke-linecap="round"/><polygon points="0,-14.5 -3.2,-8.4 3.2,-8.4" fill="#141414"/><circle cy="-6.6" r="1.3" fill="#141414"/></g>`;
    s += `<text y="-29" class="ssw-lbl" text-anchor="middle">${t1}</text><text y="-22" class="ssw-lbl" text-anchor="middle">${t2 || ''}</text>`;
    s += `<text x="-17" y="22" class="ssw-tiny" text-anchor="middle">${lmin}</text><text x="17" y="22" class="ssw-tiny" text-anchor="middle">${lmax}</text>`;
    s += `<circle r="22" class="trim-hit"/></g>`;
    return s;
  }

  /* Layout do aparelho SSW-05 (coordenadas relativas a ox,oy) — compartilhado com a vista 3D */
  const SSW_L = {
    ox: 62, oy: 186, w: 200, h: 356,
    door: { x: 26, y: 246, w: 32, h: 236 },
    trims: { accel: [40, 218], current: [92, 218], pedestal: [40, 278], decel: [92, 278] },
    dips: { x: 50, y0: 88, dy: 12.5, w: 34, sl: 13 }, reset: [62, 174],
    ledX: 136, leds: { overcurrent: 101, phaseloss: 112, phaseseq: 123, stall: 134, overload: 145, fault: 178, run: 189, ready: 200 },
    termsTop: [[42, 34], [100, 34], [158, 34]], termsBot: [[42, 330], [100, 330], [158, 330]],
    ctrl: [[136, 74], [152, 74], [168, 74], [184, 74]], out: [[142, 288], [162, 288], [182, 288]]
  };
  window.SSW_LAYOUT = SSW_L;

  function drawSSW(m) {
    const { x, y } = m;
    let s = plate(m);
    const L = SSW_L, ox = L.ox, oy = L.oy;
    const R = (dx, dy) => [ox + dx, oy + dy];
    s += `<g id="ssw-device">
      <!-- base azul (fixada no painel) -->
      <rect x="${ox - 7}" y="${oy - 4}" width="214" height="366" rx="5" fill="#2c4263" stroke="#1d2d45"/>
      <rect x="${ox - 7}" y="${oy + 6}" width="6" height="26" fill="#1f3350"/><rect x="${ox + 201}" y="${oy + 6}" width="6" height="26" fill="#1f3350"/>
      <circle cx="${ox - 3}" cy="${oy + 2}" r="2.2" fill="#9aa3ad"/><circle cx="${ox + 203}" cy="${oy + 2}" r="2.2" fill="#9aa3ad"/>
      <!-- tampa cinza com topo arredondado -->
      <path d="M${ox},${oy + 30} Q${ox},${oy} ${ox + 30},${oy} L${ox + 170},${oy} Q${ox + 200},${oy} ${ox + 200},${oy + 30} L${ox + 200},${oy + 350} Q${ox + 200},${oy + 356} ${ox + 194},${oy + 356} L${ox + 6},${oy + 356} Q${ox},${oy + 356} ${ox},${oy + 350} Z" fill="url(#sswg)" stroke="#8f9397" stroke-width="1.2"/>
      <!-- bloco de bornes superior -->
      <rect x="${ox + 10}" y="${oy + 8}" width="180" height="46" rx="3" fill="#b2b6ba" stroke="#8c9094"/>
      ${L.termsTop.map(([dx, dy], i) => `<circle cx="${ox + dx}" cy="${oy + dy}" r="9.5" fill="#1f2225"/><circle cx="${ox + dx - 2}" cy="${oy + dy - 2}" r="5" fill="#33373b"/>${T(ox + dx, oy + dy - 15, ['R / 1L1', 'S / 3L2', 'T / 5L3'][i], 'ssw-tiny', { 'text-anchor': 'middle', 'font-weight': '700' })}`).join('')}
      ${[0, 1, 2, 3].map(i => `<rect x="${ox + 16 + i * 27}" y="${oy + 57}" width="18" height="7" rx="1" fill="#8d9195"/>`).join('')}
      <!-- bloco de bornes inferior -->
      <rect x="${ox + 10}" y="${oy + 302}" width="180" height="46" rx="3" fill="#b2b6ba" stroke="#8c9094"/>
      ${L.termsBot.map(([dx, dy], i) => `<circle cx="${ox + dx}" cy="${oy + dy}" r="9.5" fill="#1f2225"/><circle cx="${ox + dx - 2}" cy="${oy + dy - 2}" r="5" fill="#33373b"/>${T(ox + dx, oy + dy - 15, ['U / 2T1', 'V / 4T2', 'W / 6T3'][i], 'ssw-tiny', { 'text-anchor': 'middle', 'font-weight': '700' })}`).join('')}
      <!-- compartimento de ajustes (atrás da porta) -->
      <rect x="${ox + 8}" y="${oy + 68}" width="118" height="230" rx="3" fill="#dadde0" stroke="#a4a8ad"/>
      <rect x="${ox + 8}" y="${oy + 68}" width="3" height="230" fill="#b3b7bc"/>
      <circle cx="${ox + 20}" cy="${oy + 75}" r="2" fill="#d01b1b"/>${T(ox + 26, oy + 78, 'FACTORY DEFAULT', 'ssw-tiny', { 'font-weight': '700' })}
      <!-- dip-switch -->
      <rect x="${ox + L.dips.x - 2}" y="${oy + L.dips.y0 - 6}" width="${L.dips.w + 4}" height="${6 * L.dips.dy + 10}" rx="2" fill="#f3f4f6" stroke="#8a8e92"/>
      ${[0, 1, 2, 3, 4, 5].map(i => {
        const yy = oy + L.dips.y0 + i * L.dips.dy;
        return `<text x="${ox + L.dips.x - 6}" y="${yy + 8}" class="ssw-tiny" text-anchor="end" font-weight="700">${i === 5 ? 'MAN' : 'OFF'}</text>
          <g class="dip" data-dip="${i}" id="dip-${i}"><rect x="${ox + L.dips.x}" y="${yy + 1}" width="${L.dips.w}" height="9" rx="1" fill="#c3c6ca" class="dip-hit" stroke="#9a9ea2" stroke-width=".5"/><rect id="dip-${i}-sl" x="${ox + L.dips.x + 1.5}" y="${yy + 2}" width="${L.dips.sl}" height="7" rx="1" fill="#1f2225"/></g>
          <text x="${ox + L.dips.x + L.dips.w + 5}" y="${yy + 8}" class="ssw-tiny" font-weight="700">${i === 5 ? 'AUTO' : 'ON'}</text>${i < 5 ? `<circle cx="${ox + L.dips.x + L.dips.w + 20}" cy="${yy + 5.5}" r="1.6" fill="#d01b1b"/><line x1="${ox + L.dips.x + L.dips.w + 23}" y1="${yy + 5.5}" x2="${ox + L.dips.x + L.dips.w + 38}" y2="${yy + 5.5}" stroke="#333" stroke-width=".9"/><polygon points="${ox + L.dips.x + L.dips.w + 38},${yy + 3.5} ${ox + L.dips.x + L.dips.w + 42},${yy + 5.5} ${ox + L.dips.x + L.dips.w + 38},${yy + 7.5}" fill="#333"/>` : ''}`;
      }).join('')}
      <circle cx="${ox + 20}" cy="${oy + L.dips.y0 + 5 * L.dips.dy + 14}" r="1.6" fill="#d01b1b"/>
      <path d="M${ox + 20},${oy + L.dips.y0 + 5 * L.dips.dy + 17} L${ox + 20},${oy + L.reset[1]} L${ox + L.reset[0] - 12},${oy + L.reset[1]}" fill="none" stroke="#333" stroke-width=".9"/><polygon points="${ox + L.reset[0] - 12},${oy + L.reset[1] - 2} ${ox + L.reset[0] - 8},${oy + L.reset[1]} ${ox + L.reset[0] - 12},${oy + L.reset[1] + 2}" fill="#333"/>
      <!-- reset -->
      <g id="ssw-reset" class="clickable"><circle cx="${ox + L.reset[0]}" cy="${oy + L.reset[1]}" r="7.5" fill="#2a2d31" stroke="#15171a"/><circle id="ssw-reset-cap" cx="${ox + L.reset[0]}" cy="${oy + L.reset[1]}" r="5" fill="#0f1113"/>${T(ox + L.reset[0] + 11, oy + L.reset[1] + 3, 'RESET', 'ssw-tiny', { 'font-weight': '700' })}</g>
      ${trimpot('accel', ...R(...L.trims.accel), 'ACCEL TIME', '1s', '20s')}
      ${trimpot('current', ...R(...L.trims.current), 'MOTOR CURRENT', '30%', '100%')}
      ${trimpot('pedestal', ...R(...L.trims.pedestal), 'PEDESTAL VOLTAGE', '30%', '80%')}
      ${trimpot('decel', ...R(...L.trims.decel), 'DECEL TIME', 'OFF', '20s')}
      <!-- coluna direita -->
      <line x1="${ox + 130}" y1="${oy + 68}" x2="${ox + 130}" y2="${oy + 298}" stroke="#aeb2b6" stroke-width="1"/>
      ${L.ctrl.map(([dx, dy], i) => `<circle cx="${ox + dx}" cy="${oy + dy}" r="4" fill="#1f2225"/><circle cx="${ox + dx - 1}" cy="${oy + dy - 1}" r="2" fill="#33373b"/>${T(ox + dx, oy + dy - 9, ['A1', 'A2', 'DI1', 'DI2'][i], 'ssw-tiny', { 'text-anchor': 'middle', 'font-weight': '700' })}`).join('')}
      ${T(ox + 164, oy + 93, 'MOTOR PROTECTION', 'ssw-head', { 'text-anchor': 'middle' })}
      ${[['overcurrent', 'OVERCURRENT'], ['phaseloss', 'PHASE LOSS'], ['phaseseq', 'PHASE SEQ'], ['stall', 'STALL'], ['overload', 'OVERLOAD']].map(([id, l]) => `<rect x="${ox + L.ledX - 1.5}" y="${oy + L.leds[id] - 1}" width="11" height="6.5" rx="1" fill="#9a9ea2"/><rect id="led-${id}" x="${ox + L.ledX}" y="${oy + L.leds[id]}" width="8" height="4.5" rx="1" class="led-r off"/>${T(ox + L.ledX + 13, oy + L.leds[id] + 4.6, l, 'ssw-lbl')}`).join('')}
      ${T(ox + 164, oy + 170, 'STARTER STATUS', 'ssw-head', { 'text-anchor': 'middle' })}
      ${[['fault', 'FAULT', 'r'], ['run', 'RUN', 'g'], ['ready', 'READY', 'g']].map(([id, l, c]) => `<rect x="${ox + L.ledX - 1.5}" y="${oy + L.leds[id] - 1}" width="11" height="6.5" rx="1" fill="#9a9ea2"/><rect id="led-${id}" x="${ox + L.ledX}" y="${oy + L.leds[id]}" width="8" height="4.5" rx="1" class="led-${c} off"/>${T(ox + L.ledX + 13, oy + L.leds[id] + 4.6, l, 'ssw-lbl')}`).join('')}
      <rect x="${ox + 141}" y="${oy + 214}" width="46" height="42" rx="5" fill="#c6c9cc" stroke="#9a9ea2"/>
      <rect x="${ox + 154}" y="${oy + 228}" width="20" height="12" rx="3" fill="none" stroke="#8d9195" stroke-width="1.2"/><rect x="${ox + 158}" y="${oy + 223}" width="12" height="5" rx="1" fill="none" stroke="#8d9195"/>${[0, 1, 2, 3].map(i => `<line x1="${ox + 157 + i * 4.5}" y1="${oy + 240}" x2="${ox + 157 + i * 4.5}" y2="${oy + 247}" stroke="#8d9195"/>`).join('')}
      ${T(ox + 164, oy + 267, 'SERIAL PORT', 'ssw-head', { 'text-anchor': 'middle' })}${T(ox + 164, oy + 276, 'RS-232', 'ssw-head', { 'text-anchor': 'middle' })}
      ${L.out.map(([dx, dy], i) => `<circle cx="${ox + dx}" cy="${oy + dy}" r="4" fill="#1f2225"/><circle cx="${ox + dx - 1}" cy="${oy + dy - 1}" r="2" fill="#33373b"/>${T(ox + dx, oy + dy + 12, ['13', '14/23', '24'][i], 'ssw-tiny', { 'text-anchor': 'middle', 'font-weight': '700' })}`).join('')}
      ${T(ox + 100, oy + 372, SIM_INFO.modelo + ' · V2.32', 'tiny', { 'text-anchor': 'middle' })}
    </g>
    <!-- porta aberta (gira para a esquerda) -->
    <g id="ssw-door">
      <rect x="${L.door.x}" y="${L.door.y}" width="${L.door.w}" height="${L.door.h}" rx="3" fill="url(#sswdoor)" stroke="#8f9397"/>
      <rect x="${L.door.x + L.door.w - 3}" y="${L.door.y}" width="3" height="${L.door.h}" fill="#9aa0a6"/>
      <rect x="${L.door.x + 6}" y="${L.door.y + 92}" width="20" height="62" rx="1" fill="#f4f4f1" stroke="#c9c9c3"/>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => `<line x1="${L.door.x + 9}" y1="${L.door.y + 98 + i * 8}" x2="${L.door.x + 23}" y2="${L.door.y + 98 + i * 8}" stroke="#555" stroke-width="${i % 2 ? 1.2 : 0.6}"/>`).join('')}
      <rect x="${L.door.x - 8}" y="${L.door.y + 112}" width="10" height="26" rx="2" fill="#b9bdc1" stroke="#8f9397"/>
      <circle cx="${L.door.x + 16}" cy="${L.door.y + 40}" r="9" fill="none" stroke="#b3b7bc" stroke-width="1.5"/><circle cx="${L.door.x + 16}" cy="${L.door.y + 40}" r="4" fill="#b3b7bc"/>
    </g>`;
    // Caixas dos bornes (deslocadas junto com os bornes)
    s += `<rect x="287" y="206" width="138" height="54" fill="none" stroke="#5c6166"/>${T(356, 201, 'CONTROLE 220Vca', 'small', { 'text-anchor': 'middle' })}`;
    s += `<rect x="287" y="280" width="138" height="54" fill="none" stroke="#5c6166"/>${T(356, 275, 'ENTRADAS 220Vca', 'small', { 'text-anchor': 'middle' })}`;
    s += `<rect x="273" y="352" width="166" height="58" fill="none" stroke="#5c6166"/>${T(356, 347, 'SAÍDA a relé (13 · 14/23 · 24)', 'tiny', { 'text-anchor': 'middle' })}`;
    s += `<rect x="273" y="424" width="166" height="148" fill="none" stroke="#5c6166"/>`;
    [305, 355, 405].forEach(px => {
      s += `<line x1="${px}" y1="477" x2="${px}" y2="485" class="sym"/><line x1="${px}" y1="505" x2="${px}" y2="513" class="sym"/>
        <polygon points="${px - 10},487 ${px - 2},487 ${px - 6},497" class="sym"/><polygon points="${px + 2},503 ${px + 10},503 ${px + 6},493" class="sym"/>
        <line x1="${px - 10}" y1="497" x2="${px - 2}" y2="497" class="sym"/><line x1="${px + 2}" y1="493" x2="${px + 10}" y2="493" class="sym"/>
        <line x1="${px - 6}" y1="485" x2="${px - 6}" y2="487" class="sym"/><line x1="${px + 6}" y1="503" x2="${px + 6}" y2="505" class="sym"/>
        <line x1="${px - 6}" y1="485" x2="${px + 6}" y2="485" class="sym"/><line x1="${px - 6}" y1="505" x2="${px + 6}" y2="505" class="sym"/>`;
    });
    return s;
  }

  function drawMotor(m) {
    const { x, y } = m;
    let s = plate(m);
    // motor: imagem do próprio modelo 3D visto de frente (motor2d-data.js). 0,65 unidade por mm; origem do modelo em (535; 369,3)
    const M2 = window.SSW_MOTOR2D, K2 = 0.65, MX = 535, MY = 369.3;
    s += `<g id="motor-body">${M2
      ? `<image href="${M2.url}" x="${(MX - M2.box[3] * K2).toFixed(1)}" y="${(MY - M2.box[1] * K2).toFixed(1)}" width="${((M2.box[3] - M2.box[2]) * K2).toFixed(1)}" height="${((M2.box[1] - M2.box[0]) * K2).toFixed(1)}" preserveAspectRatio="none"/>`
      : `<rect x="524" y="238" width="22" height="46" fill="#9aa0a6"/><rect x="470" y="282" width="130" height="216" rx="12" fill="#0a5aa0" stroke="#083f70" stroke-width="2"/>`}</g>`;
    // caixa de acrílico com disco (na ponta do eixo)
    s += `<rect x="478" y="196" width="112" height="80" rx="3" fill="rgba(200,220,235,.35)" stroke="#9fb3c4"/>
      <g id="motor-disc" transform="translate(535,244)"><circle r="30" fill="#cfd4d9" stroke="#7d8790" stroke-width="2"/><circle r="6" fill="#6b7580"/>
        <circle id="motor-disc-haze" r="17" fill="none" stroke="#7d8790" stroke-width="22" opacity="0"/>
        <g id="motor-disc-spokes">${[0, 90, 180, 270].map(a => `<line x1="0" y1="0" x2="${Math.cos(a * Math.PI / 180) * 28}" y2="${Math.sin(a * Math.PI / 180) * 28}" stroke="#7d8790" stroke-width="2.5"/>`).join('')}</g>
        <circle id="motor-disc-dot" r="22" fill="none" stroke="#d8392b" stroke-width="8" stroke-linecap="round" stroke-dasharray="0.01 139"/><circle r="6" fill="#6b7580"/></g>`;
    // placa de identificação (dados do motor do kit), fixada na placa abaixo do motor
    s += `<rect x="488" y="530" width="94" height="50" rx="2" fill="#e9eaea" stroke="#777"/>${T(535, 544, 'EBERLE', 'tiny', { 'text-anchor': 'middle', 'font-weight': '700' })}${T(535, 555, 'URL71B4 · 3/4cv', 'tiny', { 'text-anchor': 'middle' })}${T(535, 565, '220Δ/380Y V', 'tiny', { 'text-anchor': 'middle' })}${T(535, 575, '2,70/1,55 A · 1675 rpm', 'tiny', { 'text-anchor': 'middle' })}`;
    // placa de bornes
    s += `<rect x="604" y="190" width="124" height="226" rx="3" fill="#e4e6e8" stroke="#8a8e92"/>${T(666, 403, 'MOTOR DE INDUÇÃO TRIFÁSICO', 'tiny', { 'text-anchor': 'middle', 'font-size': '5.8' })}${T(666, 411, '4 PÓLOS · 220/380 V · 60 Hz', 'tiny', { 'text-anchor': 'middle', 'font-size': '5.8' })}`;
    [262, 322, 382].forEach(yy => { s += `<path d="M641,${yy} q6,-8 12,0 q6,8 12,0 q6,-8 12,0" fill="none" stroke="#333" stroke-width="1.2"/>`; });
    // instrumento virtual
    s += `<g transform="translate(604,440)"><rect width="124" height="78" rx="4" fill="#1b1f23" stroke="#4a5058"/>
      ${T(8, 14, 'TACÔMETRO · AMPERÍMETRO', 'inst-lbl')}<text id="inst-n" x="8" y="40" class="inst-val">0 rpm</text><text id="inst-i" x="8" y="64" class="inst-val">0,00 A</text>
      <text id="inst-dir" x="116" y="40" class="inst-val" text-anchor="end">●</text><text id="inst-conn" x="116" y="64" class="inst-val" text-anchor="end">–</text></g>`;
    s += `<g transform="translate(604,528)"><rect width="124" height="14" rx="3" fill="#2a2f34"/><rect id="motor-temp" x="2" y="2" width="0" height="10" rx="2" fill="#37b26c"/>${T(62, 24, 'temperatura (imagem térmica)', 'tiny', { 'text-anchor': 'middle' })}</g>`;
    s += `<rect id="motor-dmg" x="470" y="282" width="130" height="216" rx="12" fill="#000" opacity="0" pointer-events="none"/>`;
    return s;
  }

  /* Contator auxiliar Schneider CA3KN22BD montado em suporte de trilho DIN (corpo 60×78) */
  function relayCA3KN(id, x, y) {
    let s = `<g id="rele-${id}" class="rele" data-rele="${id}">`;
    s += `<rect x="${x - 3}" y="${y - 22}" width="66" height="6" rx="3" fill="#1b1d20"/>`;
    for (let k = 0; k < 5; k++) { const tx = x + 8 + k * 11; s += `<path d="M${tx},${y + 8} C${tx},${y - 4} ${tx + 3},${y - 12} ${tx + 5},${y - 19}" fill="none" stroke="#e0432b" stroke-width="2.4" stroke-linecap="round"/><path d="M${tx},${y + 8} L${tx},${y + 2}" stroke="#f3f3f0" stroke-width="2.4" stroke-linecap="round"/>`; }
    s += `<rect x="${x - 6}" y="${y - 7}" width="72" height="92" rx="2" fill="#3b4046" stroke="#24282c"/><rect x="${x - 6}" y="${y + 32}" width="72" height="8" fill="#2a2e33"/><circle cx="${x + 30}" cy="${y - 3}" r="1.6" fill="#9aa3ad"/>`;
    s += `<rect x="${x}" y="${y}" width="60" height="78" rx="2" fill="#f5f4ef" stroke="#a6a69f"/>`;
    s += `<rect x="${x + 42}" y="${y + 20}" width="16" height="14" rx="1" fill="#eeede8"/><rect x="${x + 2}" y="${y + 56}" width="56" height="4" fill="#ecebe6"/>`;
    const topL = ['13NO', '21NC', '31NC', '43NO', '+A1'], botL = ['14NO', '22NC', '32NC', '44NO', '-A2'];
    topL.forEach((l, k) => { const tx = x + 8 + k * 11; s += `<circle cx="${tx}" cy="${y + 13}" r="4.2" fill="#2b2e32"/><circle cx="${tx}" cy="${y + 13}" r="2.4" fill="#8f9398"/><line x1="${tx - 2}" y1="${y + 13}" x2="${tx + 2}" y2="${y + 13}" stroke="#4a4e52" stroke-width=".8"/><text x="${tx}" y="${y + 6}" class="tiny" font-size="3.4" text-anchor="middle" fill="#6a6a66">${l}</text>`; });
    botL.forEach((l, k) => { const tx = x + 8 + k * 11; s += `<circle cx="${tx}" cy="${y + 66}" r="4.2" fill="#2b2e32"/><circle cx="${tx}" cy="${y + 66}" r="2.4" fill="#8f9398"/><text x="${tx}" y="${y + 75.5}" class="tiny" font-size="3.4" text-anchor="middle" fill="#6a6a66">${l}</text>`; });
    s += `<rect x="${x + 28}" y="${y + 22}" width="28" height="2.6" fill="#3da53d"/><text x="${x + 4}" y="${y + 26}" class="tiny" font-size="5" font-weight="700" fill="#3da53d">Schneider</text><text x="${x + 10}" y="${y + 30.5}" class="tiny" font-size="3.2" fill="#3da53d">Electric</text>`;
    s += `<rect x="${x + 6}" y="${y + 36}" width="22" height="12" rx="1" fill="#fff" stroke="#c9c9c2"/>`;
    s += `<rect x="${x + 33}" y="${y + 35}" width="12" height="16" rx="1" fill="#e4e4df" stroke="#c9c9c2"/>`;
    s += `<rect id="rele-${id}-ind" x="${x + 36}" y="${y + 37}" width="6" height="9" rx="1" fill="#1f5fb8"/>`;
    s += `<text x="${x + 4}" y="${y + 53.5}" class="tiny" font-size="4" fill="#777">CA3KN 22BD 24V</text><text x="${x + 47}" y="${y + 53.5}" class="tiny" font-size="3.4" fill="#777">TeSys</text>`;
    s += `<text x="${x + 30}" y="${y + 96}" class="small" font-size="8" font-weight="700" text-anchor="middle">${id}</text>`;
    s += `</g>`;
    return s;
  }

  function drawKA(m) {
    let s = plate(m);
    m.blocks.forEach(b => {
      s += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#5c6166"/>${T(b.x + b.w / 2, b.y + 16, b.id, 'small', { 'text-anchor': 'middle', 'font-weight': '700' })}`;
      const cols = [['13', 'NA'], ['21', 'NF'], ['31', 'NF'], ['43', 'NA']];
      cols.forEach(([t, kind], k) => {
        const jx = b.x + 24 + k * 46;
        s += `<line x1="${jx}" y1="${b.y + 65}" x2="${jx}" y2="${b.y + 69}" class="sym"/><line x1="${jx}" y1="${b.y + 81}" x2="${jx}" y2="${b.y + 86}" class="sym"/>`;
        s += kind === 'NA' ? `<line x1="${jx}" y1="${b.y + 81}" x2="${jx - 6}" y2="${b.y + 69}" class="sym"/>` : `<line x1="${jx}" y1="${b.y + 81}" x2="${jx - 6}" y2="${b.y + 69}" class="sym"/><line x1="${jx - 7}" y1="${b.y + 69}" x2="${jx + 3}" y2="${b.y + 69}" class="sym"/>`;
        s += `<line x1="${jx + 2}" y1="${b.y + 75}" x2="${jx + 26}" y2="${b.y + 75}" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`;
      });
      const cx = b.x + 24 + 4 * 46;
      s += `<line x1="${cx}" y1="${b.y + 65}" x2="${cx}" y2="${b.y + 69}" class="sym"/><rect x="${cx - 7}" y="${b.y + 69}" width="14" height="12" class="sym" fill="none"/><line x1="${cx}" y1="${b.y + 81}" x2="${cx}" y2="${b.y + 86}" class="sym"/>${T(cx + 10, b.y + 78, '24V', 'tiny', { 'font-size': '6' })}`;
      s += relayCA3KN(b.id, b.relay.x, b.relay.y);
    });
    return s;
  }


  /* Contator de potência Schneider LC1D09BD (bobina 24 Vcc) com tampa transparente — como no módulo "CONTATOR 3P 9A" */
  function contactorLC1D(b) {
    const r = b.relay, x = r.x, y = r.y, w = r.w, h = r.h, id = b.id;
    let s = `<g id="rele-${id}" class="rele" data-rele="${id}">`;
    // fios saindo para a fenda do painel (em cima e embaixo)
    [[x + 18, '#1c1c1c'], [x + 44, '#e0432b'], [x + 66, '#e0432b'], [x + 90, '#e0432b']].forEach(([tx, c]) => { s += `<path d="M${tx},${y + 10} C${tx},${y - 6} ${tx + 6},${y - 12} ${tx + 8},${y - 18}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`; });
    [[x + 30, '#e0432b'], [x + 54, '#e0432b'], [x + 78, '#e0432b']].forEach(([tx, c]) => { s += `<path d="M${tx},${y + h - 10} C${tx},${y + h + 6} ${tx - 4},${y + h + 12} ${tx - 6},${y + h + 18}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`; });
    // corpo escuro (base) com bornes de potência
    s += `<rect x="${x - 8}" y="${y + 8}" width="${w + 4}" height="${h - 16}" rx="3" fill="#3a4652" stroke="#222b33"/>`;
    s += `<rect x="${x}" y="${y}" width="${w - 6}" height="26" rx="2" fill="#3c4a57" stroke="#273139"/><rect x="${x}" y="${y + h - 26}" width="${w - 6}" height="26" rx="2" fill="#3c4a57" stroke="#273139"/>`;
    ['1L1', '3L2', '5L3'].forEach((l, k) => { const tx = x + 18 + k * 30; s += `<circle cx="${tx}" cy="${y + 15}" r="7" fill="#1b2026"/><circle cx="${tx}" cy="${y + 15}" r="4" fill="#8f9398"/><line x1="${tx - 3}" y1="${y + 15}" x2="${tx + 3}" y2="${y + 15}" stroke="#444" stroke-width="1"/><text x="${tx - 12}" y="${y + 8}" class="tiny" font-size="5" fill="#a9c3dc">${l}</text>`; });
    ['2T1', '4T2', '6T3'].forEach((l, k) => { const tx = x + 18 + k * 30; s += `<circle cx="${tx}" cy="${y + h - 13}" r="7" fill="#1b2026"/><circle cx="${tx}" cy="${y + h - 13}" r="4" fill="#8f9398"/><text x="${tx - 12}" y="${y + h - 2}" class="tiny" font-size="5" fill="#a9c3dc">${l}</text>`; });
    // face branca: fileira auxiliar superior, face Schneider, tampa transparente, fileira inferior
    const fx = x + 2, fw = w - 2;
    s += `<rect x="${fx}" y="${y + 26}" width="${fw}" height="${h - 52}" rx="2" fill="#f2f1ec" stroke="#b9b8b1"/>`;
    s += `<text x="${fx + 4}" y="${y + 36}" class="tiny" font-size="6" fill="#888">LC1D09</text><text x="${fx + 4}" y="${y + 43}" class="tiny" font-size="5.5" fill="#888">BD</text><text x="${fx + 4}" y="${y + 50}" class="tiny" font-size="5" fill="#888">24V DC</text>`;
    [['13', 'NO'], ['21', 'NC'], ['+', 'A1']].forEach(([a, bb], k) => { const tx = fx + 44 + k * 22; s += `<text x="${tx - 7}" y="${y + 33}" class="tiny" font-size="4">${a}</text><text x="${tx + 2}" y="${y + 33}" class="tiny" font-size="4">${bb}</text><circle cx="${tx}" cy="${y + 43}" r="7" fill="#e7e6e0" stroke="#b9b8b1"/><circle cx="${tx}" cy="${y + 43}" r="4.2" fill="#8f9398"/><line x1="${tx - 2.5}" y1="${y + 43}" x2="${tx + 2.5}" y2="${y + 43}" stroke="#555" stroke-width=".9"/><line x1="${tx}" y1="${y + 40.5}" x2="${tx}" y2="${y + 45.5}" stroke="#555" stroke-width=".9"/>`; });
    s += `<rect x="${fx}" y="${y + 56}" width="${fw + 8}" height="${h - 112}" rx="2" fill="#f5f4ef" stroke="#c4c3bc"/>`;
    s += `<text x="${fx + 4}" y="${y + 70}" class="tiny" font-size="8.5" font-weight="700" fill="#3da53d">Schneider</text><text x="${fx + 18}" y="${y + 77}" class="tiny" font-size="5" fill="#3da53d">Electric</text><rect x="${fx + 52}" y="${y + 63}" width="${fw - 46}" height="4" fill="#3da53d"/>`;
    // tampa transparente com janela do indicador
    s += `<rect x="${fx + 2}" y="${y + 92}" width="${fw + 4}" height="${h - 156}" rx="2" fill="rgba(210,230,240,.35)" stroke="#c4cdd2"/>`;
    s += `<rect x="${fx + 30}" y="${y + 98}" width="40" height="12" fill="#2a2d31"/><rect id="rele-${id}-ind" x="${fx + 32}" y="${y + 100}" width="16" height="8" rx="1" fill="#1f5fb8"/>`;
    s += `<rect x="${fx + 30}" y="${y + 114}" width="40" height="22" fill="#e9e8e3" stroke="#cfcec7"/><text x="${fx + fw - 6}" y="${y + 124}" class="tiny" font-size="6" fill="#555" transform="rotate(-90 ${fx + fw - 6} ${y + 124})">TeSys</text>`;
    [['14', 'NO'], ['22', 'NC'], ['-', 'A2']].forEach(([a, bb], k) => { const tx = fx + 44 + k * 22; s += `<circle cx="${tx}" cy="${y + h - 42}" r="7" fill="#e7e6e0" stroke="#b9b8b1"/><circle cx="${tx}" cy="${y + h - 42}" r="4.2" fill="#8f9398"/><line x1="${tx - 2.5}" y1="${y + h - 42}" x2="${tx + 2.5}" y2="${y + h - 42}" stroke="#555" stroke-width=".9"/><line x1="${tx}" y1="${y + h - 44.5}" x2="${tx}" y2="${y + h - 39.5}" stroke="#555" stroke-width=".9"/><text x="${tx - 7}" y="${y + h - 29}" class="tiny" font-size="4">${a}</text><text x="${tx + 2}" y="${y + h - 29}" class="tiny" font-size="4">${bb}</text>`; });
    s += `<rect x="${fx + 4}" y="${y + h - 52}" width="18" height="18" fill="#d8d7d1"/>`; // etiqueta/QR
    s += `</g>`;
    return s;
  }

  function drawKM(m) {
    let s = plate(m);
    const vsym = (jx, y1, y2, kind) => {
      const my = (y1 + y2) / 2;
      let q = `<line x1="${jx}" y1="${y1 + 17}" x2="${jx}" y2="${my - 8}" class="sym"/><line x1="${jx}" y1="${my + 8}" x2="${jx}" y2="${y2 - 17}" class="sym"/><line x1="${jx}" y1="${my + 8}" x2="${jx - 8}" y2="${my - 8}" class="sym"/>`;
      if (kind === 'NF') q += `<line x1="${jx - 9}" y1="${my - 8}" x2="${jx + 3}" y2="${my - 8}" class="sym"/>`;
      return q;
    };
    m.blocks.forEach(b => {
      const x0 = m.x, y0 = m.y;
      s += `<rect x="${x0 + 146}" y="${y0 + 18}" width="166" height="132" fill="none" stroke="#3d4247"/>`;
      s += vsym(x0 + 172, y0 + 52, y0 + 112, 'NA') + vsym(x0 + 228, y0 + 52, y0 + 112, 'NF');
      s += `<line x1="${x0 + 174}" y1="${y0 + 82}" x2="${x0 + 236}" y2="${y0 + 82}" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`;
      s += `<line x1="${x0 + 284}" y1="${y0 + 69}" x2="${x0 + 284}" y2="${y0 + 76}" class="sym"/><rect x="${x0 + 274}" y="${y0 + 76}" width="20" height="12" class="sym" fill="none"/><line x1="${x0 + 284}" y1="${y0 + 88}" x2="${x0 + 284}" y2="${y0 + 95}" class="sym"/>${T(x0 + 270, y0 + 80, '24V', 'tiny', { 'font-weight': '700', 'text-anchor': 'end', 'font-size': '6' })}`;
      s += `<rect x="${x0 + 146}" y="${y0 + 162}" width="166" height="130" fill="none" stroke="#3d4247"/>`;
      [0, 1, 2].forEach(k => { s += vsym(x0 + 172 + k * 56, y0 + 196, y0 + 252, 'NA'); });
      s += `<line x1="${x0 + 174}" y1="${y0 + 224}" x2="${x0 + 286}" y2="${y0 + 224}" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`;
      s += contactorLC1D(b);
    });
    return s;
  }

  function drawEmg(m) {
    let s = plate(m);
    s += `<g id="emg-EMG" class="clickable actuator" data-act="EMG" transform="translate(1550,246)">
      <circle r="50" fill="#f5d800"/><path id="arc" d="M-41,0 a41,41 0 0 1 82,0" fill="none"/>
      <text class="tiny" font-size="7.5" font-weight="700"><textPath href="#arc" startOffset="50%" text-anchor="middle">DESLIGA</textPath></text>
      <circle id="emg-EMG-cap" r="33" fill="#cf3d2f" stroke="#8d2318" stroke-width="2"/><circle r="25" fill="none" stroke="#b7311f" stroke-dasharray="3 3"/>
      <text y="-1" class="tiny" fill="#fff" text-anchor="middle" font-size="5.6" font-weight="700">GIRE P/</text><text y="6" class="tiny" fill="#fff" text-anchor="middle" font-size="5.6" font-weight="700">DESTRAVAR</text></g>`;
    s += `<rect x="1470" y="304" width="160" height="100" fill="none" stroke="#5c6166"/>`;
    s += symContact(1500, 1600, 342, 'NF') + symContact(1500, 1600, 386, 'NF');
    s += `<line x1="1550" y1="348" x2="1550" y2="380" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/><path d="M1541,318 a9,9 0 0 1 18,0" class="sym"/><line x1="1550" y1="318" x2="1550" y2="331" class="sym"/>`;
    return s;
  }

  function lampSVG(l) {
    return `<g id="lamp-${l.id}" transform="translate(${l.x},${l.y})"><circle r="${l.r + 3}" fill="#2a2d31"/><circle r="${l.r}" fill="${l.color}" class="lamp-body" style="--c:${l.color}"/>
      <ellipse cx="-7" cy="-9" rx="7" ry="4" fill="rgba(255,255,255,.35)" transform="rotate(-30)"/><circle id="lamp-${l.id}-glow" r="${l.r + 10}" fill="${l.color}" opacity="0" style="filter:blur(6px)"/></g>`;
  }

  function drawSin24(m) {
    let s = plate(m);
    m.lamps.forEach(l => {
      s += `<rect x="1446" y="${l.y - 34}" width="212" height="68" fill="none" stroke="#5c6166"/>`;
      s += symLampH(1470, 1535, l.y, true) + lampSVG(l) + T(1574, l.y + 4, l.id, 'tiny', { 'text-anchor': 'middle', 'font-weight': '700' });
    });
    return s;
  }

  function pbSVG(a) {
    return `<g id="pb-${a.id}" class="clickable actuator pb" data-act="${a.id}" transform="translate(${a.x},${a.y})">
      <circle r="36" fill="#dcdcd9" stroke="#8d8d89" stroke-width="2"/><circle r="31" fill="#b9bab7"/>
      <circle id="pb-${a.id}-cap" r="27" fill="${a.color}" stroke="rgba(0,0,0,.35)"/>
      <text y="-44" class="small" text-anchor="middle" font-weight="700">${a.label}</text></g>`;
  }

  function drawBotoes(m) {
    let s = plate(m);
    s += `<rect x="36" y="752" width="92" height="244" fill="none" stroke="#5c6166"/><rect x="136" y="752" width="92" height="244" fill="none" stroke="#5c6166"/><rect x="236" y="752" width="92" height="244" fill="none" stroke="#5c6166"/>`;
    m.actuators.forEach(a => { s += pbSVG(a); });
    s += symContactV(80, 890, 950, 'NA') + symContactV(180, 890, 950, 'NF') + symContactV(255, 890, 950, 'NA') + symContactV(305, 890, 950, 'NF');
    s += `<line x1="262" y1="920" x2="298" y2="920" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`;
    return s;
  }

  function drawSinAcion(m) {
    let s = plate(m);
    s += `<rect x="382" y="752" width="118" height="174" fill="none" stroke="#5c6166"/><rect x="542" y="752" width="118" height="174" fill="none" stroke="#5c6166"/>`;
    s += `<rect x="382" y="930" width="118" height="98" fill="none" stroke="#5c6166"/><rect x="542" y="930" width="118" height="98" fill="none" stroke="#5c6166"/>`;
    m.actuators.forEach(a => { s += pbSVG(a); });
    [440, 600].forEach(cx => { s += symContact(cx - 40, cx + 40, 866, 'NA') + symContact(cx - 40, cx + 40, 908, 'NF') + `<line x1="${cx}" y1="862" x2="${cx}" y2="901" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`; });
    m.lamps.forEach(l => { s += lampSVG(l) + symLampH(l.x - 40, l.x + 40, 1003, true) + T(l.x + 34, l.y + 4, `${l.id}`, 'tiny', { 'font-weight': '700' }); });
    return s;
  }

  function selSVG(a) {
    const k = (a.r || 36) / 36;
    return `<g id="sel-${a.id}" class="clickable actuator" data-act="${a.id}" transform="translate(${a.x},${a.y})">
      <g transform="scale(${k})"><circle r="36" fill="#dcdcd9" stroke="#8d8d89" stroke-width="2"/><circle r="30" fill="#2b2d30"/>
      <g id="sel-${a.id}-knob" transform="rotate(-35)"><rect x="-7" y="-30" width="14" height="60" rx="5" fill="#45484c" stroke="#1b1c1e"/><rect x="-2" y="-26" width="4" height="22" fill="#e9e9e9"/></g></g>
      <text x="${-(a.r || 36) - 4}" y="${-(a.r || 36) * 0.55}" class="small" text-anchor="end" font-weight="700">0</text><text x="${(a.r || 36) + 4}" y="${-(a.r || 36) * 0.55}" class="small" font-weight="700">1</text>
      <text x="${-(a.r || 36) - 6}" y="${(a.r || 36) * 0.45}" class="small" text-anchor="end" font-weight="700">${a.label}</text></g>`;
  }

  function drawSinComut(m) {
    let s = plate(m);
    [780, 940].forEach(cx => {
      s += `<rect x="${cx - 62}" y="${752}" width="124" height="118" fill="none" stroke="#5c6166"/><rect x="${cx - 62}" y="876" width="124" height="154" fill="none" stroke="#5c6166"/>`;
      s += symContact(cx - 40, cx + 40, 912, 'NF') + symContact(cx - 40, cx + 40, 954, 'NA') + `<line x1="${cx}" y1="908" x2="${cx}" y2="947" stroke="#333" stroke-width=".8" stroke-dasharray="3 2"/>`;
    });
    m.lamps.forEach(l => { s += lampSVG(l) + symLampH(l.x - 40, l.x + 40, 786, true) + T(l.x + 34, l.y + 4, l.id, 'tiny', { 'font-weight': '700' }); });
    m.actuators.forEach(a => { s += selSVG(a); });
    return s;
  }

  const SIM_INFO = { modelo: window.SimEngine.SSW.modelo };
  const DRAW = { kmbank: drawKM, bancada: drawBancada, fonte: drawFonte, ssw: drawSSW, motor: drawMotor, kabank: drawKA, emergencia: drawEmg, sin24: drawSin24, botoes: drawBotoes, sinacion: drawSinAcion, sincomut: drawSinComut };

  const PANEL_SVG_CSS = `
    text{font-family:Arial,Helvetica,sans-serif;fill:#262a2e}
    .plate{fill:url(#plate);stroke:#aeb2b6;stroke-width:1}
    .lime{fill:#9fd02c}.rail{fill:url(#railg);stroke:#b9b9b7}
    .mod-title{font-size:11px;font-weight:700;fill:#2b2f33}.brand{font-size:10px;font-weight:700;fill:#555}
    .lbl{font-size:9px}.small{font-size:8.5px}.tiny{font-size:7px}.jack-lbl{font-size:8.5px;font-weight:700}
    .sym{fill:none;stroke:#2b2f33;stroke-width:1.3}
    .ssw-lbl{font-size:5.9px;font-weight:700;fill:#2b2f33}.ssw-head{font-size:6.1px;font-weight:800;fill:#2b2f33}.ssw-tiny{font-size:5.6px;fill:#2b2f33}
    .inst-lbl{font-size:6px;fill:#8fa0ad}.inst-val{font-size:13px;font-weight:700;fill:#dff3ff;font-family:Consolas,monospace}
    .led-r,.led-g{stroke:#333;stroke-width:.4}.led-r.off{fill:#6b1313}.led-g.off{fill:#1d4b26}
    .kitwire{fill:none;stroke-width:2.2}.kw-w{stroke:#eee}.kw-b{stroke:#3b7dd8}
    .status-ok{fill:#2a6}.status-err{fill:#d33;font-weight:700}
    .led-off{fill:#44484c;stroke:#222}.led-on-g{fill:#39e07a;stroke:#1f7a44}
    .bench-bg{fill:#24282c}`;
  window.PANEL_SVG_CSS = PANEL_SVG_CSS;

  function buildPanel() {
    const svg = $('#panel');
    S.svg = svg;
    let defs = `<defs>
      <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dbdd"/><stop offset="1" stop-color="#c7cacd"/></linearGradient>
      <linearGradient id="railg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f2f1"/><stop offset=".5" stop-color="#c9cac9"/><stop offset="1" stop-color="#e9e9e8"/></linearGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
      <linearGradient id="sswg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9dcdf"/><stop offset=".5" stop-color="#cdd0d3"/><stop offset="1" stop-color="#bfc3c7"/></linearGradient>
      <linearGradient id="sswdoor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c4c8cc"/><stop offset="1" stop-color="#d6d9dc"/></linearGradient>
    </defs>`;
    window.PANEL_SVG_DEFS = defs;
    let s = `<style>${PANEL_SVG_CSS}</style>` + defs + `<rect x="0" y="0" width="${K.scene.w}" height="${K.scene.h}" class="bench-bg"/>`;
    // quadro: perfis de alumínio horizontais (entre as fileiras) e montantes laterais
    [[0, 18], [150, 20], [714, 24], [1062, 18]].forEach(([yy, hh]) => { s += `<rect x="0" y="${yy}" width="${K.scene.w}" height="${hh}" class="rail"/><line x1="0" y1="${yy + hh / 2}" x2="${K.scene.w}" y2="${yy + hh / 2}" stroke="#a7aaab" stroke-width="2"/>`; });
    s += `<rect x="0" y="0" width="12" height="${K.scene.h}" class="rail"/><rect x="${K.scene.w - 12}" y="0" width="12" height="${K.scene.h}" class="rail"/>`;
    s += `<g id="modules">`;
    K.modules.forEach(m => { s += `<g class="module" id="mod-${m.id}">${DRAW[m.kind](m)}</g>`; });
    s += `</g><g id="jacks">`;
    K.modules.forEach(m => { s += `<g class="modjacks" id="mj-${m.id}">${m.jacks.map(jack).join('')}</g>`; });
    s += `</g><g id="wires"></g><g id="wire-handles"></g><g id="rubber"></g><g id="probes"></g><g id="layout-ui"></g>`;
    svg.innerHTML = fixSvgText(s);
    applyLayout();
    fitView();
  }

  /* ================================================================
     Viewport (pan/zoom)
     ================================================================ */
  function fitView() {
    const box = $('#panel-wrap').getBoundingClientRect();
    const ar = box.width / box.height;
    const sar = K.scene.w / K.scene.h;
    let w, h;
    if (ar > sar) { h = K.scene.h; w = h * ar; } else { w = K.scene.w; h = w / ar; }
    S.view = { x: (K.scene.w - w) / 2, y: (K.scene.h - h) / 2, w, h };
    applyView();
  }
  function applyView() { const v = S.view; S.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
  function zoomTo(rect, pad) {
    const box = $('#panel-wrap').getBoundingClientRect();
    const ar = box.width / box.height;
    let w = rect.w + pad * 2, h = rect.h + pad * 2;
    if (w / h > ar) h = w / ar; else w = h * ar;
    S.view = { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w, h };
    applyView();
  }
  function zoomBy(f, cx, cy) {
    const v = S.view;
    const p = clientToScene(cx, cy);
    const nw = Math.max(300, Math.min(K.scene.w * 2, v.w * f)), nh = nw * (v.h / v.w);
    S.view = { x: p.x - (p.x - v.x) * (nw / v.w), y: p.y - (p.y - v.y) * (nh / v.h), w: nw, h: nh };
    applyView();
  }
  function clientToScene(cx, cy) {
    const pt = S.svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    const m = S.svg.getScreenCTM().inverse();
    return pt.matrixTransform(m);
  }

  /* ================================================================
     Layout da bancada: módulos móveis e rotacionáveis
     S.layout[id] = { cx, cy, rot }  (centro novo, rotação 0/90/180/270)
     ================================================================ */
  const MOD = {}; K.modules.forEach(m => { MOD[m.id] = m; });
  function modLayout(m) { return S.layout[m.id] || { cx: m.x + m.w / 2, cy: m.y + m.h / 2, rot: 0 }; }
  function xform(m, x, y) {
    const L = modLayout(m), ocx = m.x + m.w / 2, ocy = m.y + m.h / 2, r = L.rot * Math.PI / 180;
    const dx = x - ocx, dy = y - ocy;
    return { x: L.cx + dx * Math.cos(r) - dy * Math.sin(r), y: L.cy + dx * Math.sin(r) + dy * Math.cos(r) };
  }
  function jackPos(id) { const j = K.jacks[id]; return xform(MOD[j.module], j.x, j.y); }
  function modTransform(m) { const L = modLayout(m), ocx = m.x + m.w / 2, ocy = m.y + m.h / 2; return `translate(${L.cx - ocx} ${L.cy - ocy}) rotate(${L.rot} ${ocx} ${ocy})`; }
  function applyLayout() {
    K.modules.forEach(m => {
      const t = modTransform(m);
      const g = $(`#mod-${m.id}`), j = $(`#mj-${m.id}`);
      if (g) g.setAttribute('transform', t); if (j) j.setAttribute('transform', t);
    });
    renderLayoutUI();
  }
  function layoutSig() { return JSON.stringify(S.layout); }
  window.APP_LAYOUT = { jackPos, modLayout: id => modLayout(MOD[id]), sig: layoutSig };

  function renderLayoutUI() {
    const g = $('#layout-ui'); if (!g) return;
    if (!S.editLayout) { g.innerHTML = ''; return; }
    g.innerHTML = K.modules.map(m => {
      const L = modLayout(m), sw = (L.rot % 180) ? m.h : m.w, sh = (L.rot % 180) ? m.w : m.h;
      const sel = S.selMod === m.id;
      return `<g class="lay-mod${sel ? ' sel' : ''}" data-mod="${m.id}"><rect x="${L.cx - sw / 2}" y="${L.cy - sh / 2}" width="${sw}" height="${sh}" class="lay-box"/>
        <text x="${L.cx}" y="${L.cy}" class="lay-txt" text-anchor="middle">${esc(K.nomes[m.id] || m.title)}</text>
        ${sel ? `<g class="lay-rot" data-mod="${m.id}" transform="translate(${L.cx + sw / 2 - 20},${L.cy - sh / 2 + 20})"><circle r="15" class="lay-rot-bg"/><path d="M-6,-3 a7,7 0 1 1 1,8" class="lay-rot-ic"/><polygon points="-9,-6 -3,-6 -6,0" fill="#fff"/></g>` : ''}</g>`;
    }).join('');
  }
  function rotateModule(id, dir) {
    const m = MOD[id]; const L = Object.assign({}, modLayout(m));
    L.rot = ((L.rot + (dir || 90)) % 360 + 360) % 360; S.layout[id] = L;
    applyLayout(); renderWires(); markDirty(); S.layoutDirty3D = true;
  }
  function setEditLayout(on) {
    S.editLayout = on; S.selMod = null;
    $('#btn-layout').classList.toggle('active', on);
    $('#layout-bar').classList.toggle('hidden', !on);
    document.body.classList.toggle('editing-layout', on);
    if (on && S.view3d) setView3D(false);
    renderLayoutUI();
    setHint(on ? 'Modo montagem: arraste os módulos para mudar de posição · clique no ↻ (ou tecla R) para girar 90° · Esc sai' : '');
  }
  function resetLayout() { S.layout = {}; applyLayout(); renderWires(); markDirty(); S.layoutDirty3D = true; toast('Posições originais restauradas.', 'ok'); }

  /* ================================================================
     Cabos (curva maleável: w.bx/w.by deslocam o meio do cabo)
     ================================================================ */
  function wireGeom(w) {
    const ja = jackPos(w.a), jb = jackPos(w.b);
    const d = Math.hypot(jb.x - ja.x, jb.y - ja.y);
    const sag = 30 + d * 0.22;
    const ox = (w.bx || 0) / 0.75, oy = (w.by || 0) / 0.75;
    const c1 = { x: ja.x + ox, y: ja.y + sag + oy }, c2 = { x: jb.x + ox, y: jb.y + sag + oy };
    const mid = { x: (ja.x + 3 * c1.x + 3 * c2.x + jb.x) / 8, y: (ja.y + 3 * c1.y + 3 * c2.y + jb.y) / 8 };
    return { ja, jb, c1, c2, mid, d: `M${ja.x},${ja.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${jb.x},${jb.y}` };
  }
  function wirePath(a, b) { return wireGeom({ a, b }).d; }
  function renderWires() {
    const g = $('#wires');
    const ids = new Set(S.engine.wires.map(w => w.id));
    Array.from(g.children).forEach(c => { if (!ids.has(c.dataset.id)) c.remove(); });
    S.engine.wires.forEach(w => {
      let e = g.querySelector(`[data-id="${w.id}"]`);
      if (!e) {
        e = svgEl('g', { class: 'wire', 'data-id': w.id });
        e.innerHTML = `<path class="wire-hit"/><path class="wire-shadow"/><path class="wire-core"/><circle class="plug" r="8"/><circle class="plug" r="8"/>`;
        e.addEventListener('click', ev => { ev.stopPropagation(); if (window.Meter && window.Meter.wantsWire()) { window.Meter.clampWire(w.id); return; } if (!wireTap(w.id, ev)) selectWire(w.id); });
        g.appendChild(e);
      }
      const G = wireGeom(w);
      e.querySelectorAll('path').forEach(p => p.setAttribute('d', G.d));
      const col = WIRE_COLORS[w.color] || w.color;
      e.querySelector('.wire-core').style.stroke = col;
      const plugs = e.querySelectorAll('.plug');
      plugs[0].setAttribute('cx', G.ja.x); plugs[0].setAttribute('cy', G.ja.y);
      plugs[1].setAttribute('cx', G.jb.x); plugs[1].setAttribute('cy', G.jb.y);
      plugs.forEach(p => { p.style.fill = col; });
      e.classList.toggle('selected', S.sel === w.id);
    });
    renderWireHandles();
  }
  function renderWireHandles() {
    const g = $('#wire-handles'); if (!g) return;
    const w = S.sel && S.engine.wires.find(x => x.id === S.sel);
    if (!w) { g.innerHTML = ''; return; }
    const G = wireGeom(w);
    g.innerHTML = `<g class="wh wh-mid" data-h="mid"><circle cx="${G.mid.x}" cy="${G.mid.y}" r="11" class="wh-bg"/><path d="M${G.mid.x - 6},${G.mid.y} h12 M${G.mid.x},${G.mid.y - 6} v12" class="wh-ic"/><title>Arraste para curvar o cabo</title></g>
      <g class="wh wh-end" data-h="a"><circle cx="${G.ja.x}" cy="${G.ja.y}" r="13" class="wh-ring"/><title>Arraste a ponta para outro borne</title></g>
      <g class="wh wh-end" data-h="b"><circle cx="${G.jb.x}" cy="${G.jb.y}" r="13" class="wh-ring"/><title>Arraste a ponta para outro borne</title></g>`;
  }
  /* raio de captura dos bornes: ~22 px na tela com mouse, ~34 px com o dedo (limitado entre 20 e 34 unidades da cena) */
  function snapRadius(ev) {
    const box = $('#panel-wrap').getBoundingClientRect(); if (!box.width) return 24;
    const touch = (ev && ev.pointerType && ev.pointerType !== 'mouse') || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const k = S.view.w / box.width;
    return Math.max(20, Math.min(34, (touch ? 34 : 22) * k));
  }
  function nearestJack(p, maxD) {
    let best = null, bd = maxD || 22;
    Object.keys(K.jacks).forEach(id => { const q = jackPos(id); const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = id; } });
    return best;
  }
  function selectWire(id) { if (window.Meter && window.Meter.wantsWire()) { window.Meter.clampWire(id); return; } S.sel = id; renderWires(); showWireActions(); }
  function showWireActions() {
    const bar = $('#wire-actions');
    if (!S.sel) { bar.classList.add('hidden'); return; }
    const w = S.engine.wires.find(x => x.id === S.sel); if (!w) { S.sel = null; bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    $('#wire-actions-txt').textContent = `${K.nomeBorne(w.a)} ↔ ${K.nomeBorne(w.b)}`;
  }
  /* toque duplo (ou duplo clique) no mesmo fio = apagar. Retorna true se apagou. */
  function wireTap(id, ev) {
    const now = performance.now(), last = S.lastWireTap;
    if (last && last.id === id && now - last.t < 450 && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 40) { S.lastWireTap = null; deleteWire(id); return true; }
    S.lastWireTap = { id, t: now, x: ev.clientX, y: ev.clientY };
    return false;
  }
  function deleteWire(id) {
    const w = S.engine.wires.find(x => x.id === id); if (!w) return;
    const copy = Object.assign({}, w);
    S.engine.removeWire(id); if (S.sel === id) S.sel = null;
    renderWires(); showWireActions(); markDirty(); if (S.tab === 'diagrama') renderSchematic();
    toast(`Cabo removido: ${K.nomeBorne(copy.a)} ↔ ${K.nomeBorne(copy.b)}`, 'warn', { label: 'Desfazer', fn: () => {
      if (S.engine.wires.some(x => (x.a === copy.a && x.b === copy.b) || (x.a === copy.b && x.b === copy.a))) return;
      S.engine.wires.push(copy); S.engine.emit('wire_add', copy); renderWires(); markDirty();
    } });
  }
  function deleteSelected() { if (!S.sel) return; deleteWire(S.sel); }
  function startWire(id) {
    S.pending = id;
    $(`#jack-${cssId(id)}`).classList.add('pending');
    setHint(`Cabo iniciado em ${K.nomeBorne(id)}. Clique no outro borne (Esc cancela).`);
  }
  function cancelWire() {
    if (S.pending) $(`#jack-${cssId(S.pending)}`).classList.remove('pending');
    S.pending = null; $('#rubber').innerHTML = ''; setHint(''); if (window.View3D) window.View3D.clearRubber();
  }
  function finishWire(id) {
    const a = S.pending;
    cancelWire();
    if (a === id) return;
    const w = S.engine.addWire(a, id, S.wireColor);
    if (!w) { toast('Já existe um cabo entre esses bornes.', 'warn'); return; }
    renderWires(); markDirty();
  }
  function jackClick(id) {
    if (window.Meter && window.Meter.assigning()) { window.Meter.assignTo(id); return; }
    if (S.pending) finishWire(id); else startWire(id);
  }
  function updateRubber(ev) {
    if (!S.pending) return;
    const p = clientToScene(ev.clientX, ev.clientY);
    const ja = jackPos(S.pending);
    const d = Math.hypot(p.x - ja.x, p.y - ja.y), sag = 30 + d * 0.22;
    $('#rubber').innerHTML = `<path d="M${ja.x},${ja.y} C${ja.x},${ja.y + sag} ${p.x},${p.y + sag} ${p.x},${p.y}" class="rubber" style="stroke:${WIRE_COLORS[S.wireColor]}"/>`;
  }

  /* ================================================================
     Interação no painel
     ================================================================ */
  function bindPanel() {
    const svg = S.svg;
    let drag = null, moved = false;
    const ptrs = new Map();           // toques ativos (para pinça de zoom)
    let lp = null;                    // segurar o dedo = "botão direito"
    const cancelLP = () => { if (lp) { clearTimeout(lp.timer); lp = null; } };
    svg.addEventListener('pointerdown', ev => {
      const t = ev.target;
      S.lastPtr = { pointerType: ev.pointerType };
      if (ev.button !== 0) return;
      if (ptrs.size === 0) moved = false;   // cada novo gesto começa "sem arrasto"
      ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      // dois dedos: pinça (zoom + mover)
      if (ptrs.size === 2) {
        cancelLP();
        if (drag && drag.kind === 'pb') S.engine.setAct(drag.id, false);
        if (drag && drag.kind === 'reset') S.engine.setReset(false);
        const [a, b] = [...ptrs.values()];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        drag = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, v0: Object.assign({}, S.view), m0: clientToScene(mid.x, mid.y) };
        moved = true; ev.preventDefault(); return;
      }
      // segurar o dedo (toque/caneta) abre a ficha; em trimpot abre o valor
      if (ev.pointerType !== 'mouse' && !t.closest('.pb') && !t.closest('#ssw-reset') && !t.closest('.wh') && !t.closest('.probe') && !S.editLayout) {
        cancelLP();
        lp = { x: ev.clientX, y: ev.clientY, target: t, timer: setTimeout(() => {
          const tt = lp && lp.target; lp = null; if (!tt) return;
          S.longPressT = performance.now(); moved = true;
          if (drag && drag.kind === 'trim') drag = null;
          if (drag && drag.kind === 'pan') drag = null;
          const tr = tt.closest('.trimpot');
          if (tr) promptTrim(tr.dataset.trim); else infoAt(tt, ev);
        }, 650) };
      }
      const p0 = clientToScene(ev.clientX, ev.clientY);
      // modo montagem: girar / arrastar módulo
      if (S.editLayout) {
        const rot = t.closest('.lay-rot'); if (rot) { rotateModule(rot.dataset.mod); ev.preventDefault(); return; }
        const lm = t.closest('.lay-mod');
        if (lm) { const id = lm.dataset.mod; S.selMod = id; const L = modLayout(MOD[id]); drag = { kind: 'mod', id, p0, L0: Object.assign({}, L) }; renderLayoutUI(); ev.preventDefault(); return; }
      }
      // pontas de prova do multímetro
      const pr = t.closest('.probe');
      if (pr && window.Meter) { drag = { kind: 'probe', which: pr.dataset.probe, x0: ev.clientX, y0: ev.clientY, moved: false }; ev.preventDefault(); return; }
      // alças do cabo selecionado
      const wh = t.closest('.wh');
      if (wh && S.sel) {
        const w = S.engine.wires.find(x => x.id === S.sel);
        if (wh.dataset.h === 'mid') drag = { kind: 'bend', w, p0, bx0: w.bx || 0, by0: w.by || 0 };
        else drag = { kind: 'end', w, end: wh.dataset.h };
        ev.preventDefault(); return;
      }
      const trim = t.closest('.trimpot');
      if (trim) { drag = { kind: 'trim', id: trim.dataset.trim, y0: ev.clientY, v0: S.engine.ssw.trim[trim.dataset.trim] }; ev.preventDefault(); return; }
      const pb = t.closest('.pb');
      if (pb) { S.engine.setAct(pb.dataset.act, true); drag = { kind: 'pb', id: pb.dataset.act }; ev.preventDefault(); return; }
      if (t.closest('#ssw-reset')) { S.engine.setReset(true); drag = { kind: 'reset' }; ev.preventDefault(); return; }
      if (t.closest('.jack') || t.closest('.wire') || t.closest('.clickable') || t.closest('.dip')) return;
      moved = false;
      drag = { kind: 'pan', x0: ev.clientX, y0: ev.clientY, v0: Object.assign({}, S.view) }; moved = false;
    });
    window.addEventListener('pointermove', ev => {
      if (ptrs.has(ev.pointerId)) ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) cancelLP();
      updateRubber(ev);
      if (!drag) return;
      if (drag.kind === 'pinch') {
        if (ptrs.size < 2) return;
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const k = Math.max(0.15, Math.min(6, drag.d0 / d)), v0 = drag.v0;
        const nw = Math.max(250, Math.min(K.scene.w * 2.2, v0.w * k)), nh = nw * (v0.h / v0.w);
        const box = $('#panel-wrap').getBoundingClientRect();
        const fx = (mid.x - box.left) / box.width, fy = (mid.y - box.top) / box.height;
        S.view = { x: drag.m0.x - fx * nw, y: drag.m0.y - fy * nh, w: nw, h: nh }; applyView();
        return;
      }
      if (drag.kind === 'mod') {
        const p = clientToScene(ev.clientX, ev.clientY), snap = v => Math.round(v / 5) * 5;
        S.layout[drag.id] = { cx: snap(drag.L0.cx + p.x - drag.p0.x), cy: snap(drag.L0.cy + p.y - drag.p0.y), rot: drag.L0.rot };
        applyLayout(); renderWires(); return;
      }
      if (drag.kind === 'bend') {
        const p = clientToScene(ev.clientX, ev.clientY);
        drag.w.bx = Math.round(drag.bx0 + p.x - drag.p0.x); drag.w.by = Math.round(drag.by0 + p.y - drag.p0.y);
        renderWires(); return;
      }
      if (drag.kind === 'end') {
        const p = clientToScene(ev.clientX, ev.clientY), other = drag.end === 'a' ? drag.w.b : drag.w.a, q = jackPos(other);
        const d = Math.hypot(p.x - q.x, p.y - q.y), sag = 30 + d * 0.22;
        $('#rubber').innerHTML = `<path d="M${q.x},${q.y} C${q.x},${q.y + sag} ${p.x},${p.y + sag} ${p.x},${p.y}" class="rubber" style="stroke:${WIRE_COLORS[drag.w.color]}"/>`;
        return;
      }
      if (drag.kind === 'probe') {
        if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 8) return;
        if (!drag.moved) { drag.moved = true; window.Meter.detach(drag.which); }
        window.Meter.moveFree(drag.which, clientToScene(ev.clientX, ev.clientY)); return;
      }
      if (drag.kind === 'pan') {
        const box = $('#panel-wrap').getBoundingClientRect();
        const k = S.view.w / box.width;
        const dx = (ev.clientX - drag.x0) * k, dy = (ev.clientY - drag.y0) * k;
        if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
        S.view.x = drag.v0.x - dx; S.view.y = drag.v0.y - dy; applyView();
      } else if (drag.kind === 'trim') {
        const spec = TRIMS[drag.id];
        const f0 = (drag.v0 - spec.min) / (spec.max - spec.min);
        let f = Math.max(0, Math.min(1, f0 - (ev.clientY - drag.y0) / 180));
        setTrimFrac(drag.id, f);
      }
    });
    const onUp = ev => {
      ptrs.delete(ev.pointerId); cancelLP();
      if (!drag) return;
      if (drag.kind === 'pinch') { if (ptrs.size === 0) drag = null; return; }
      if (drag.kind === 'mod' || drag.kind === 'bend') { markDirty(); if (drag.kind === 'mod') S.layoutDirty3D = true; moved = true; }
      if (drag.kind === 'end') {
        $('#rubber').innerHTML = '';
        const target = nearestJack(clientToScene(ev.clientX, ev.clientY), snapRadius(ev) + 4);
        const other = drag.end === 'a' ? drag.w.b : drag.w.a;
        if (target && target !== other) {
          const dup = S.engine.wires.some(x => x !== drag.w && ((x.a === target && x.b === other) || (x.b === target && x.a === other)));
          if (dup) toast('Já existe um cabo entre esses bornes.', 'warn');
          else { drag.w[drag.end] = target; drag.w.bx = 0; drag.w.by = 0; S.engine.emit('wire_move', drag.w); markDirty(); showWireActions(); }
        }
        renderWires(); moved = true;
      }
      if (drag.kind === 'probe') {
        if (!drag.moved) window.Meter.tapProbe(drag.which);
        else { const p = clientToScene(ev.clientX, ev.clientY); window.Meter.drop(drag.which, nearestJack(p, snapRadius(ev) + 6), p); }
        moved = true;
      }
      if (drag.kind === 'pb') S.engine.setAct(drag.id, false);
      if (drag.kind === 'reset') S.engine.setReset(false);
      if (drag.kind === 'trim') markDirty();
      drag = null;
    };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    // captura: se o toque/clique foi perto de um borne, ele é o alvo (mesmo que caia sobre um cabo ou plugue)
    svg.addEventListener('click', ev => {
      const t = ev.target;
      if (S.editLayout || (S.longPressT && performance.now() - S.longPressT < 800)) return;
      if (t.closest('.pb,.actuator,.trimpot,.dip,#ssw-reset,.clickable,.probe,.wh-mid,.lay-mod,.kmdial')) return;
      if (moved) return;
      if (window.Meter && window.Meter.wantsWire() && t.closest('.wire')) return; // modo alicate: o fio tem prioridade
      // sobre um fio, o borne só vence se o toque estiver no próprio borne (plugue); fora do fio, ímã grande
      const onWire = !!t.closest('.wire');
      const id = nearestJack(clientToScene(ev.clientX, ev.clientY), onWire ? Math.min(snapRadius(S.lastPtr), 18) : snapRadius(S.lastPtr));
      if (!id) return;
      ev.stopPropagation(); ev.preventDefault();
      jackClick(id);
    }, true);
    svg.addEventListener('click', ev => {
      const t = ev.target;
      if (S.longPressT && performance.now() - S.longPressT < 800) return;
      if (S.editLayout) { if (!t.closest('.lay-mod')) { S.selMod = null; renderLayoutUI(); } return; }
      if (t.closest('.wh')) { if (S.sel) wireTap(S.sel, ev); return; }
      if (t.closest('.probe')) return;
      if (moved) { moved = false; return; }
      const j = t.closest('.jack');
      if (j) { ev.stopPropagation(); jackClick(j.dataset.id); return; }
      const dip = t.closest('.dip');
      if (dip) { const i = +dip.dataset.dip; S.engine.setDip(i, !S.engine.ssw.dip[i]); markDirty(); return; }
      const act = t.closest('.actuator');
      if (act && !act.classList.contains('pb')) { const id = act.dataset.act; S.engine.setAct(id, !S.engine.act[id]); return; }
      if (t.closest('#chavegeral')) { S.engine.setBench({ chaveGeral: !S.engine.bench.chaveGeral }); return; }
      if (t.closest('#disjuntor')) { if (!S.engine.bench.disjuntor || !S.engine.bench.dr) { S.engine.rearm(); toast('Disjuntor e DR rearmados.', 'ok'); } return; }
      if (t.closest('#emg-bancada')) { S.engine.setBench({ emergencia: !S.engine.bench.emergencia }); return; }
      if (S.pending) cancelWire(); if (S.sel) { S.sel = null; renderWires(); showWireActions(); }
    });
    svg.addEventListener('mouseover', ev => {
      const tr = ev.target.closest('.trimpot');
      if (tr && !S.pending) { const id = tr.dataset.trim; setHint(`${{ accel: 'ACCEL TIME', current: 'MOTOR CURRENT', pedestal: 'PEDESTAL VOLTAGE', decel: 'DECEL TIME' }[id]}: ${TRIMS[id].fmt(S.engine.ssw.trim[id])} — ${ev.pointerType === 'touch' || (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'arraste para cima/baixo ou segure o dedo para digitar' : 'arraste, use a roda ou dê duplo clique para digitar'}`); }
    });
    svg.addEventListener('dblclick', ev => {
      const dial = ev.target.closest('.kmdial');
      if (dial) { ev.preventDefault(); const id = dial.dataset.timer, cur = S.engine.timers[id].delay; const v = prompt('Retardo do bloco pneumático (0,1 a 30 s)', String(cur).replace('.', ',')); if (v !== null) { S.engine.setTimerDelay(id, parseFloat(v.replace(',', '.'))); markDirty(); } return; }
      const trim = ev.target.closest('.trimpot');
      if (trim) { ev.preventDefault(); promptTrim(trim.dataset.trim); }
    });
    svg.addEventListener('wheel', ev => {
      ev.preventDefault();
      const dialW = ev.target.closest('.kmdial');
      if (dialW) { const id = dialW.dataset.timer; S.engine.setTimerDelay(id, +(S.engine.timers[id].delay - Math.sign(ev.deltaY) * 0.5).toFixed(1)); markDirty(); setHint(`Retardo ${id.replace('T', '')}: ${S.engine.timers[id].delay.toFixed(1).replace('.', ',')} s`); return; }
      const trim = ev.target.closest('.trimpot');
      if (trim) { const id = trim.dataset.trim; const spec = TRIMS[id]; const f = (S.engine.ssw.trim[id] - spec.min) / (spec.max - spec.min); setTrimFrac(id, Math.max(0, Math.min(1, f - Math.sign(ev.deltaY) * 0.02))); markDirty(); return; }
      zoomBy(ev.deltaY > 0 ? 1.12 : 0.89, ev.clientX, ev.clientY);
    }, { passive: false });
    function infoAt(t, ev) {
      if (S.lastInfoT && performance.now() - S.lastInfoT < 900) return; // evita abrir duas vezes (toque longo + menu nativo)
      S.lastInfoT = performance.now();
      const j = t.closest('.jack'); if (j) { openInfo(j.dataset.id, ev); return; }
      if (ev && ev.clientX !== undefined && !t.closest('.actuator,.rele,#ssw-device,#motor-body')) { const nj = nearestJack(clientToScene(ev.clientX, ev.clientY), snapRadius(ev)); if (nj) { openInfo(nj, ev); return; } }
      const act = t.closest('.actuator'); if (act) { openInfo(act.dataset.act, ev); return; }
      const lamp = t.closest('[id^="lamp-"]'); if (lamp) { openInfo(lamp.id.replace('lamp-', ''), ev); return; }
      const rele = t.closest('.rele'); if (rele) { openInfo(rele.dataset.rele, ev); return; }
      if (t.closest('#ssw-device')) { openInfo('SSW', ev); return; }
      if (t.closest('#motor-body') || t.closest('#motor-disc')) { openInfo('MOTOR', ev); return; }
      if (t.closest('#chavegeral') || t.closest('#disjuntor') || t.closest('#emg-bancada')) { openInfo('BANCADA', ev); return; }
      const mod = t.closest('.module'); if (mod) { openInfo(mod.id.replace('mod-', ''), ev); return; }
      S.lastInfoT = 0;
    }
    svg.addEventListener('contextmenu', ev => {
      ev.preventDefault();
      if (S.pending) { cancelWire(); return; }
      infoAt(ev.target, ev);
    });
    window.addEventListener('keydown', ev => {
      if (ev.target.matches('input,textarea,select')) return;
      if (ev.key === 'Escape') { if (S.editLayout) { setEditLayout(false); return; } cancelWire(); S.sel = null; renderWires(); showWireActions(); if (window.Meter) window.Meter.cancelAssign(); }
      if ((ev.key === 'r' || ev.key === 'R') && S.editLayout && S.selMod) rotateModule(S.selMod, ev.shiftKey ? -90 : 90);
      if ((ev.key === 'Delete' || ev.key === 'Backspace') && S.sel) { deleteSelected(); }
    });
    window.addEventListener('resize', () => { fitView(); });
  }

  const TRIMS = { accel: { min: 1, max: 20, fmt: v => v.toFixed(1) + ' s' }, current: { min: 0.3, max: 1.0, fmt: v => Math.round(v * 100) + ' %' }, pedestal: { min: 0.3, max: 0.8, fmt: v => Math.round(v * 100) + ' %' }, decel: { min: 0, max: 20, fmt: v => v < 0.5 ? 'OFF' : v.toFixed(1) + ' s' } };
  function setTrimFrac(id, f) {
    const spec = TRIMS[id];
    let v = spec.min + f * (spec.max - spec.min);
    if (id === 'decel' && v < 0.5) v = 0;
    S.engine.setTrim(id, +v.toFixed(2));
    setHint(`${id.toUpperCase()}: ${spec.fmt(S.engine.ssw.trim[id])}`);
  }
  function promptTrim(id) {
    const spec = TRIMS[id];
    const cur = S.engine.ssw.trim[id];
    const isPct = id === 'current' || id === 'pedestal';
    const v = prompt(`${id.toUpperCase()} — valor (${isPct ? Math.round(spec.min * 100) + '…' + Math.round(spec.max * 100) + ' %' : spec.min + '…' + spec.max + ' s'})`, isPct ? Math.round(cur * 100) : cur);
    if (v === null) return;
    let n = parseFloat(String(v).replace(',', '.'));
    if (isNaN(n)) return;
    if (isPct) n = n / 100;
    n = Math.max(spec.min, Math.min(spec.max, n));
    if (id === 'decel' && n < 0.5) n = 0;
    S.engine.setTrim(id, +n.toFixed(2)); markDirty();
  }

  /* ================================================================
     Render dinâmico (por frame)
     ================================================================ */
  function setAttrCached(key, el, attr, val) { if (S.cache[key] !== val) { S.cache[key] = val; el.setAttribute(attr, val); } }
  function cls(el, c, on) { if (!el) return; if (on) el.classList.add(c); else el.classList.remove(c); }

  function renderDynamic(dtReal) {
    const E = S.engine, snap = E.snapshot(); S.lastSnap = snap;
    // LEDs
    Object.entries(snap.ssw.leds || {}).forEach(([id, v]) => { const el = $(`#led-${id}`); if (el) { cls(el, 'on', v >= 0.5); cls(el, 'off', v < 0.5); } });
    // dips
    E.ssw.dip.forEach((v, i) => { const sl = $(`#dip-${i}-sl`); const d = SSW_L.dips; setAttrCached('dip' + i, sl, 'x', v ? (SSW_L.ox + d.x + d.w - d.sl - 1.5) : (SSW_L.ox + d.x + 1.5)); });
    // trimpots
    Object.keys(TRIMS).forEach(id => { const spec = TRIMS[id]; const f = (E.ssw.trim[id] - spec.min) / (spec.max - spec.min); setAttrCached('trim' + id, $(`#trim-${id}-ptr`), 'transform', `rotate(${(-135 + 270 * f).toFixed(1)})`); });
    cls($('#ssw-device'), 'damaged', !!E.damage.ssw);
    // bancada
    setAttrCached('cg', $('#chavegeral-knob'), 'transform', E.bench.chaveGeral ? 'rotate(90)' : 'rotate(0)');
    setAttrCached('disj', $('#disj-lever'), 'y', E.bench.disjuntor ? 76 : 96);
    setAttrCached('dr', $('#dr-lever'), 'y', E.bench.dr ? 76 : 96);
    const st = $('#disj-status');
    const stTxt = !E.bench.disjuntor ? 'DISJUNTOR DESARMADO — clique para rearmar' : !E.bench.dr ? 'DR DESARMADO — clique para rearmar' : '';
    if (S.cache.stTxt !== stTxt) { S.cache.stTxt = stTxt; st.textContent = stTxt; st.setAttribute('class', 'tiny ' + (stTxt ? 'status-err' : 'status-ok')); }
    setAttrCached('emgb', $('#emg-bancada-cap'), 'r', E.bench.emergencia ? 20 : 24);
    const ledB = $('#bench-led'); cls(ledB, 'led-on-g', snap.bench.on); cls(ledB, 'led-off', !snap.bench.on);
    const ledD = $('#dc-led'); const dcOn = snap.bench.on && !E.bench.dcProt; cls(ledD, 'led-on-g', dcOn); cls(ledD, 'led-off', !dcOn);
    setAttrCached('dcp', $('#dc-prot'), 'opacity', E.bench.dcProt ? 1 : 0); setAttrCached('dcpt', $('#dc-prot-txt'), 'opacity', E.bench.dcProt ? 1 : 0);
    // reset cap
    setAttrCached('rst', $('#ssw-reset-cap'), 'r', E.ssw.resetBtn ? 4 : 5);
    // atuadores
    Object.values(K.actuators).forEach(a => {
      const on = !!E.act[a.id];
      if (a.type === 'pb') setAttrCached('pb' + a.id, $(`#pb-${a.id}-cap`), 'r', on ? 24 : 27);
      if (a.type === 'selector') setAttrCached('sel' + a.id, $(`#sel-${a.id}-knob`), 'transform', on ? 'rotate(35)' : 'rotate(-35)');
      if (a.type === 'estop') { setAttrCached('emg' + a.id, $(`#emg-${a.id}-cap`), 'r', on ? 34 : 40); }
      if (a.type === 'relay') { const ind = $(`#rele-${a.id}-ind`); if (ind) { const dmg = E.damage.coils[`${a.id}.bob`]; setAttrCached('rel' + a.id, ind, 'fill', dmg ? '#111' : on ? '#27c26a' : '#1f5fb8'); setAttrCached('relt' + a.id, ind, 'transform', on ? 'translate(0,3)' : ''); } }
    });
    // temporizadores pneumáticos
    Object.entries(E.timers || {}).forEach(([tid, Tm]) => {
      const kid = Tm.src, on = !!E.act[tid];
      const ind = $(`#km-tind-${kid}`); if (ind) setAttrCached('tind' + tid, ind, 'fill', on ? '#ff8a3d' : (E.act[kid] ? '#f2c94c' : '#555'));
      const del = $(`#km-tdel-${kid}`); if (del) { const txt = E.act[kid] && !on ? `${Math.max(0, Tm.delay - Tm.t).toFixed(1).replace('.', ',')} s` : `${Tm.delay.toFixed(1).replace('.', ',')} s`; if (S.cache['tdel' + tid] !== txt) { S.cache['tdel' + tid] = txt; del.textContent = txt; } }
      const ptr = $(`#km-dialptr-${kid}`); if (ptr) { const bb = ptr.querySelector('line'); const cx = bb.getAttribute('x1'), cy = bb.getAttribute('y1'); setAttrCached('tdial' + tid, ptr, 'transform', `rotate(${(-135 + 270 * (Tm.delay - 0.1) / 29.9).toFixed(1)} ${cx} ${cy})`); }
    });
    // lâmpadas
    K.modules.forEach(m => (m.lamps || []).forEach(l => {
      const v = snap.lamps[l.id] || 0, dmg = E.damage.lamps[l.id];
      setAttrCached('lampg' + l.id, $(`#lamp-${l.id}-glow`), 'opacity', dmg ? 0 : (v * 0.8).toFixed(2));
      const body = $(`#lamp-${l.id} .lamp-body`); cls(body, 'lit', v >= 0.9 && !dmg); cls(body, 'dim', v > 0 && v < 0.9 && !dmg); cls(body, 'burnt', !!dmg);
    }));
    // motor
    const n = snap.motor.n;
    // disco na velocidade real (6·n graus por segundo). Acelerando, a marca vermelha estica num arco (o que o olho vê em 1/12 s)
    // até fechar um anel (~720 rpm) e os raios viram uma névoa — igual ao rastro de movimento da vista 3D.
    const mdir = snap.motor.dir || 1;
    S.discAngle = (S.discAngle + n * 6 * Math.min(dtReal, 0.1) * mdir) % 360;
    const sweep = Math.min(360, n * 6 / 12), C = 2 * Math.PI * 22, arc = Math.max(0.01, C * sweep / 360);
    $('#motor-disc').setAttribute('transform', `translate(535,244) rotate(${S.discAngle.toFixed(1)})`);
    setAttrCached('mdDash', $('#motor-disc-dot'), 'stroke-dasharray', sweep >= 360 ? 'none' : `${arc.toFixed(1)} ${(C + 10).toFixed(1)}`);
    setAttrCached('mdRot', $('#motor-disc-dot'), 'transform', mdir > 0 ? `rotate(${(-sweep).toFixed(1)})` : '');
    setAttrCached('mdOp', $('#motor-disc-dot'), 'opacity', Math.max(0.28, 8 / (8 + arc)).toFixed(2));
    const hz = Math.min(1, n / 90);                      // raios: somem quando varrem os 45° entre um e outro
    setAttrCached('mdSp', $('#motor-disc-spokes'), 'opacity', (1 - hz).toFixed(2));
    setAttrCached('mdHz', $('#motor-disc-haze'), 'opacity', (0.3 * hz).toFixed(2));
    const txtN = `${n.toFixed(0)} rpm`, txtI = `${snap.motor.Iline.toFixed(2).replace('.', ',')} A`;
    if (S.cache.txtN !== txtN) { S.cache.txtN = txtN; $('#inst-n').textContent = txtN; }
    if (S.cache.txtI !== txtI) { S.cache.txtI = txtI; $('#inst-i').textContent = txtI; }
    const dirTxt = n < 5 ? '●' : snap.motor.dir > 0 ? '↻' : snap.motor.dir < 0 ? '↺' : '~';
    if (S.cache.dirTxt !== dirTxt) { S.cache.dirTxt = dirTxt; $('#inst-dir').textContent = dirTxt; }
    const connTxt = { Y: 'Y', D: 'Δ', '?': '?!', none: '–' }[snap.motor.conn];
    if (S.cache.connTxt !== connTxt) { S.cache.connTxt = connTxt; $('#inst-conn').textContent = connTxt; }
    const th = Math.min(1, snap.motor.theta / 3);
    setAttrCached('mt', $('#motor-temp'), 'width', (th * 120).toFixed(0)); setAttrCached('mtc', $('#motor-temp'), 'fill', th < 0.35 ? '#37b26c' : th < 0.7 ? '#e2a516' : '#e04a3a');
    setAttrCached('mdmg', $('#motor-dmg'), 'opacity', snap.motor.damaged ? 0.55 : 0);
    // destaque de bornes
    if (S.highlight.size) {
      const on = Math.floor(performance.now() / 350) % 2 === 0;
      S.highlight.forEach(id => cls($(`#jack-${cssId(id)}`), 'hl', on));
    }
    renderInstruments(snap);
  }

  /* ================================================================
     Instrumentos / console
     ================================================================ */
  function renderInstruments(snap) {
    const E = S.engine;
    const stMap = { off: 'Sem alimentação (A1-A2)', ready: 'READY — aguardando comando em D1', accel: `Rampa de aceleração (${Math.round(snap.ssw.ramp * 100)} %)`, run: 'RUN — tensão plena (by-pass)', decel: `Rampa de desaceleração (${Math.round(snap.ssw.ramp * 100)} %)`, fault: 'FALHA' };
    let txt = E.damage.ssw ? 'DANIFICADA — ' + E.damage.ssw : stMap[snap.ssw.state];
    if (snap.ssw.fault) txt += ` — ${snap.ssw.fault.code.replace('_', ' ')}`;
    set('#st-ssw', txt);
    const el = $('#st-ssw'); el.className = 'val ' + (snap.ssw.state === 'fault' || E.damage.ssw ? 'bad' : snap.ssw.state === 'run' ? 'good' : '');
    set('#st-vac', `${snap.ssw.vac.toFixed(0)} V`);
    set('#st-i', `${snap.ssw.I.toFixed(2).replace('.', ',')} A`);
    set('#st-di', `D1 ${snap.ssw.di1 ? '●' : '○'}  D2 ${snap.ssw.di2 ? '●' : '○'}`);
    set('#st-rel', `13-14/23 ${snap.ssw.relayOp ? 'fechado' : 'aberto'} · 14/23-24 ${snap.ssw.relayFull ? 'fechado' : 'aberto'}`);
    set('#st-th', `${Math.round(snap.ssw.thMotor * 100)} %`);
    const Iaj = snap.ssw.trim.current * 3, fmt = v => v.toFixed(2).replace('.', ',');
    set('#st-mc', `${Math.round(snap.ssw.trim.current * 100)} % → ${fmt(Iaj)} A`);
    set('#st-lim', `OVC ${fmt(3 * Iaj)} · STALL ${fmt(2 * Iaj)} · SSW 6,00 A`);
    const mcEl = $('#st-mc'); const ideal = window.EX_UTIL.mcIdeal(rede()); const off = Math.abs(snap.ssw.trim.current - ideal) > 0.06; mcEl.className = 'val ' + (off ? 'warnc' : 'good');
    mcEl.title = off ? `Para o motor do kit nesta rede (${tk('{INOM}')}) o ajuste correto é ${tk('{MC}')}` : 'Ajuste correto para o motor do kit';
    set('#st-aj', `Accel ${TRIMS.accel.fmt(snap.ssw.trim.accel)} · Pedestal ${TRIMS.pedestal.fmt(snap.ssw.trim.pedestal)} · Decel ${TRIMS.decel.fmt(snap.ssw.trim.decel)}`);
    const thb = $('#st-th-bar'); thb.style.width = Math.min(100, snap.ssw.thMotor * 100) + '%'; thb.className = 'bar-fill ' + (snap.ssw.thMotor < 0.5 ? 'good' : snap.ssw.thMotor < 0.85 ? 'warn' : 'bad');
    set('#st-n', `${snap.motor.n.toFixed(0)} rpm`);
    set('#st-v', `${Math.round(snap.motor.Vratio * 100)} %`);
    set('#st-fed', { ssw: 'via SSW-05', dol: 'DIRETO NA REDE', misto: 'misto!', none: '—' }[snap.motor.fedBy]);
    set('#st-t', formatT(snap.t));
    const faultBox = $('#fault-box');
    if (snap.ssw.fault) { faultBox.classList.remove('hidden'); set('#fault-code', snap.ssw.fault.code.replace('_', ' ')); set('#fault-msg', snap.ssw.fault.msg); set('#fault-dica', snap.ssw.fault.dica || ''); $('#fault-dica').classList.toggle('hidden', !snap.ssw.fault.dica); }
    else faultBox.classList.add('hidden');
    const tripBox = $('#trip-box');
    if (E.bench.tripMsg && (!E.bench.disjuntor || !E.bench.dr || E.bench.dcProt)) { tripBox.classList.remove('hidden'); set('#trip-msg', E.bench.tripMsg); }
    else tripBox.classList.add('hidden');
    const dmg = [];
    if (E.damage.ssw) dmg.push(E.damage.ssw);
    if (snap.motor.damaged) dmg.push(snap.motor.damaged);
    Object.keys(E.damage.lamps).forEach(l => dmg.push(`Lâmpada ${l} queimada`));
    Object.keys(E.damage.coils).forEach(c => dmg.push(`Bobina ${c.replace('.bob', '')} queimada`));
    Object.keys(E.damage.di).forEach(d => dmg.push(`Entrada ${d.replace('SSW.', '')} danificada`));
    const dmgBox = $('#dmg-box');
    if (dmg.length) { dmgBox.classList.remove('hidden'); $('#dmg-list').innerHTML = dmg.map(d => `<li>${esc(d)}</li>`).join(''); } else dmgBox.classList.add('hidden');
    $('#btn-chave').textContent = E.bench.chaveGeral ? 'Desligar chave geral' : 'Ligar chave geral';
    $('#btn-chave').className = 'btn ' + (E.bench.chaveGeral ? 'btn-danger' : 'btn-primary');
  }
  function set(sel, v) { const e = $(sel); if (e && e.textContent !== v) e.textContent = v; }
  function formatT(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }

  /* ================================================================
     Loop
     ================================================================ */
  function tick(now) {
    const dtReal = Math.min(0.1, (now - (S.lastT || now)) / 1000); S.lastT = now;
    const E = S.engine;
    let dt = dtReal * S.speed;
    const DT = 0.05;
    S.acc = (S.acc || 0) + dt;
    let n = 0;
    while (S.acc >= DT && n < 40) { E.step(DT); S.acc -= DT; n++; if (window.LiveChart) window.LiveChart.sample(E); }
    if (n === 40) S.acc = 0;
    renderDynamic(dtReal);
    if (S.view3d && window.View3D) window.View3D.update(S.lastSnap || E.snapshot(), E, dtReal);
    if (window.TelaVR) window.TelaVR.quadro(now);          // realidade virtual: publica o retrato para o celular (20 por segundo)
    if (window.LiveChart) window.LiveChart.draw();
    if (window.Meter) window.Meter.frame();
    requestAnimationFrame(tick);
  }

  /* ================================================================
     Eventos / toasts / log
     ================================================================ */
  function toast(msg, kind, action) {
    const c = $('#toasts');
    const d = document.createElement('div'); d.className = 'toast ' + (kind || '');
    const sp = document.createElement('span'); sp.textContent = msg; d.appendChild(sp);
    let ms = kind === 'err' ? 7000 : 4000;
    if (action) {
      ms = 6000; d.classList.add('has-action');
      const b = document.createElement('button'); b.className = 'toast-btn'; b.textContent = action.label;
      b.addEventListener('click', () => { action.fn(); d.classList.remove('show'); setTimeout(() => d.remove(), 300); });
      d.appendChild(b);
    }
    c.appendChild(d); setTimeout(() => d.classList.add('show'), 10);
    setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, ms);
  }
  function setHint(t) { $('#hint').textContent = t; }
  function logLine(ev) {
    const skip = ['act', 'wire_add', 'wire_remove', 'bench', 'reset'];
    if (skip.includes(ev.type)) return;
    const txt = {
      ssw_on: 'SSW-05 energizada (READY)', ssw_off: 'SSW-05 sem alimentação', ssw_start: 'Comando aciona: início da rampa', ssw_bypass: `By-pass fechado — tensão plena (I = ${ev.data && ev.data.I} A, ${ev.data && ev.data.t} s)`,
      ssw_decel: 'Início da rampa de desaceleração', ssw_stop: `Parada (${ev.data && ev.data.reason})`, ssw_fault: `FALHA ${ev.data && ev.data.code.replace('_', ' ')}`, ssw_reset: `Reset (${ev.data && ev.data.how})`,
      reset_sob_carga: 'Reset com motor em funcionamento!', reset_negado: ev.data && ev.data.msg, trip: ev.data && ev.data.msg, damage: ev.data && ev.data.msg, rearm: 'Disjuntor/DR rearmados', repair: 'Componentes reparados', wires_clear: 'Cabos removidos'
    }[ev.type];
    if (!txt) return;
    S.logLines.unshift({ t: formatT(ev.t), txt, kind: /fault|trip|damage|sob_carga/.test(ev.type) ? 'bad' : /bypass|ssw_on|reset/.test(ev.type) ? 'good' : '' });
    S.logLines = S.logLines.slice(0, 40);
    $('#log').innerHTML = S.logLines.map(l => `<div class="log-line ${l.kind}"><span class="log-t">${l.t}</span>${esc(l.txt)}</div>`).join('');
    if (/trip|damage|reset_sob_carga|reset_negado/.test(ev.type)) toast(ev.data.msg, 'err');
  }

  /* ================================================================
     Rede da bancada (380/220 ou 220/127)
     ================================================================ */
  function rede() { return S.engine.config.rede; }
  function tk(str) { return window.EX_UTIL.tk(str, rede()); }
  function tkQ(q) { return { q: tk(q.q), opcoes: q.opcoes.map(tk), certa: q.certa, exp: tk(q.exp) }; }
  function updateRedeUI() {
    const R = window.SimEngine.REDES[rede()];
    $('#rede-info').textContent = 'Rede: ' + R.nome;
    $$('.rede-btn').forEach(b => b.classList.toggle('active', b.dataset.rede === rede()));
    const lbl = $('#rede-lbl'); if (lbl) lbl.textContent = `3~ ${R.Vff} V · 60 Hz`;
    const lbl2 = $('#rede-lbl2'); if (lbl2) lbl2.textContent = `fase-neutro ${R.Vfn} V`;
    $('#rede-hint').innerHTML = rede() === '220/127' ? 'Motor em <b>triângulo</b> · Motor Current <b>90 %</b>' : 'Motor em <b>estrela</b> · Motor Current <b>52 %</b>';
  }
  function setRede(r) {
    if (r === rede() || !window.SimEngine.REDES[r]) return;
    if (S.engine.bench.chaveGeral) { S.engine.setBench({ chaveGeral: false }); toast('Chave geral desligada para trocar a alimentação da bancada.', 'warn'); }
    S.engine.config.rede = r; window.APP_CONFIG.rede = r;
    updateRedeUI(); if (S.ex) renderExContent(); renderSchematic(); markDirty();
    if (window.Guide && S.tab === 'guia') window.Guide.render();
    toast(`Bancada alimentada em ${window.SimEngine.REDES[r].nome}. ${r === '220/127' ? 'Feche o motor em triângulo e ajuste Motor Current em 90 %.' : 'Feche o motor em estrela e ajuste Motor Current em 52 %.'}`, 'ok');
  }
  window.APP_API = { wireMid: id => { const w = S.engine.wires.find(x => x.id === id); return w ? wireGeom(w).mid : null; }, nearestJack: (p, r) => nearestJack(p, r), info: () => ({ aluno: $('#aluno').textContent, ex: S.ex ? S.ex.titulo : '', rede: window.SimEngine.REDES[rede()].nome, t: S.engine.t }), showPainel: () => { if (S.tab !== 'painel') showTab('painel'); }, rede, tk, jackPos: id => jackPos(id), clientToScene: (x, y) => clientToScene(x, y), engine: () => S.engine, toast: (m, k) => toast(m, k), openInfo: (id, ev) => openInfo(id, ev), is3D: () => !!S.view3d, svg: () => S.svg,
    /* realidade virtual (js/tela-vr-ssw.js): o retrato da simulação, a posição dos módulos e a troca para a vista 3D */
    snap: () => S.lastSnap || S.engine.snapshot(), ver3D: on => { if (!!on !== !!S.view3d) setView3D(!!on); }, layout: id => modLayout(MOD[id]), kit: K, exercicio: () => (S.ex ? S.ex.titulo : '') };

  /* ================================================================
     Exercícios / sidebar
     ================================================================ */
  function renderExList() {
    const ul = $('#ex-list');
    ul.innerHTML = EX.map(e => {
      const p = S.progress[e.id] || {};
      const badge = p.ok ? '<span class="badge ok">✓</span>' : p.tentativas ? `<span class="badge try">${p.tentativas}</span>` : '';
      return `<li class="${S.ex && S.ex.id === e.id ? 'active' : ''}" data-id="${e.id}"><span class="ex-num">${e.id === 'livre' ? '∞' : e.id.replace('ex', '')}</span><span class="ex-t">${esc(e.titulo)}</span>${badge}</li>`;
    }).join('');
    ul.querySelectorAll('li').forEach(li => li.addEventListener('click', () => selectExercise(li.dataset.id)));
  }

  function selectExercise(id) {
    const e = EX.find(x => x.id === id); if (!e) return;
    S.ex = e; S.results = null;
    renderExList(); renderExContent(); renderSchematic(); markDirty();
    $('#ex-panel').scrollTop = 0;
  }

  function renderExContent() {
    const e = S.ex;
    const box = $('#ex-content');
    const prog = S.progress[e.id] || {};
    box.innerHTML = `
      <div class="ex-head"><span class="chip">${esc(e.nivel)}</span><span class="chip chip-rede">Rede ${esc(tk('{VFF}'))}</span><h2>${esc(e.titulo)}</h2><p class="ex-resumo">${esc(tk(e.resumo))}</p></div>
      <section><h3>Objetivo</h3><p>${esc(tk(e.objetivo))}</p></section>
      <details class="teoria" ${e.id === 'ex01' ? 'open' : ''}><summary>Conceitos (manual WEG)</summary>${tk(e.teoria)}</details>
      <section><h3>Roteiro</h3><ol class="passos">${e.passos.map(p => `<li>${esc(tk(p))}</li>`).join('')}</ol></section>
      ${e.id !== 'livre' ? `<div class="check-row"><button id="btn-check" class="btn btn-primary">Verificar montagem</button><button id="btn-ver-gab" class="btn">Ver gabarito</button><span id="check-status" class="muted">${prog.ok ? 'Concluído ✓' : prog.tentativas ? prog.tentativas + ' verificação(ões)' : ''}</span></div>` : `<div class="check-row"><button id="btn-check" class="btn">Verificar curtos e tensões</button></div>`}
      <div id="results"></div>
      ${e.perguntas && e.perguntas.length ? `<section class="quiz"><h3>Perguntas</h3>${e.perguntas.map(q0 => tkQ(q0)).map((q, i) => `
        <div class="q" data-q="${i}"><p class="q-txt">${i + 1}. ${esc(q.q)}</p>
          ${q.opcoes.map((o, k) => `<label class="opt"><input type="radio" name="q${e.id}_${i}" value="${k}"> ${esc(o)}</label>`).join('')}
          <div class="q-fb hidden"></div></div>`).join('')}</section>` : ''}
    `;
    $('#btn-check').addEventListener('click', runCheck);
    const bg = $('#btn-ver-gab'); if (bg) bg.addEventListener('click', () => openGabarito(e.id));
    box.querySelectorAll('.q input').forEach(inp => inp.addEventListener('change', ev => {
      const qdiv = ev.target.closest('.q'); const i = +qdiv.dataset.q; const q = tkQ(e.perguntas[i]); const k = +ev.target.value;
      const fb = qdiv.querySelector('.q-fb'); fb.classList.remove('hidden');
      const ok = k === q.certa;
      fb.className = 'q-fb ' + (ok ? 'ok' : 'bad'); fb.innerHTML = (ok ? '<b>Correto.</b> ' : `<b>Não.</b> Resposta: ${esc(q.opcoes[q.certa])}. `) + q.exp;
      S.quiz[e.id] = S.quiz[e.id] || {}; S.quiz[e.id][i] = ok; saveProgress(e.id, { quiz: S.quiz[e.id] });
    }));
  }

  function runCheck() {
    const e = S.ex;
    const btn = $('#btn-check'); btn.disabled = true; btn.textContent = 'Verificando…';
    setTimeout(() => {
      let rep;
      try { rep = window.Checker.checkAll(e, S.engine); } catch (err) { console.error(err); toast('Erro na verificação: ' + err.message, 'err'); btn.disabled = false; btn.textContent = 'Verificar montagem'; return; }
      S.results = rep;
      renderResults(rep);
      btn.disabled = false; btn.textContent = 'Verificar montagem';
      if (e.id !== 'livre') {
        const p = S.progress[e.id] || { tentativas: 0 };
        p.tentativas = (p.tentativas || 0) + 1; p.ok = p.ok || rep.ok; p.ultimo = new Date().toISOString();
        S.progress[e.id] = p; saveProgress(e.id, p); renderExList();
        $('#check-status').textContent = p.ok ? 'Concluído ✓' : `${p.tentativas} verificação(ões)`;
        if (rep.ok) toast('Montagem aprovada! Exercício concluído.', 'ok');
      }
      renderSchematic();
    }, 30);
  }

  function renderResults(rep) {
    const box = $('#results');
    const st = rep.static;
    let h = `<div class="res ${rep.ok ? 'res-ok' : 'res-bad'}"><div class="res-title">${rep.ok ? 'Montagem correta e funcionando' : st.ok ? 'Ligações corretas — mas a simulação reprovou' : `${st.errors} problema(s) na montagem`}</div>`;
    h += `<ul class="res-list">` + st.items.map((i, k) => `<li class="${i.ok ? (i.kind === 'warn' ? 'warn' : 'ok') : 'bad'}" data-k="${k}"><span class="ic">${i.ok ? (i.kind === 'warn' ? '!' : '✓') : '✗'}</span><div><b>${esc(i.label)}</b>${i.msg && i.msg !== 'ok' ? `<div class="res-msg">${esc(i.msg)}</div>` : ''}</div></li>`).join('') + `</ul>`;
    if (!rep.ran) h += `<p class="muted">Corrija as ligações acima para liberar os testes funcionais.</p>`;
    rep.tests.forEach(t => {
      h += `<div class="test ${t.ok ? 'ok' : 'bad'}"><div class="test-title">${t.ok ? '✓' : '✗'} Teste: ${esc(t.nome)}</div><ul>${t.log.map(l => `<li class="${l.ok ? (l.warn ? 'warn' : l.action ? 'act' : 'ok') : 'bad'}">${esc(l.msg)}</li>`).join('')}</ul></div>`;
    });
    h += `</div>`;
    box.innerHTML = h;
    box.querySelectorAll('.res-list li').forEach(li => li.addEventListener('click', () => {
      const it = st.items[+li.dataset.k];
      if (it.terms) { highlightJacks(it.terms); showTab('painel'); }
      if (it.wires) { S.sel = it.wires[0]; renderWires(); showWireActions(); showTab('painel'); }
      if (it.ui === 'trim' || it.ui === 'dip') { zoomSSW(); showTab('painel'); }
    }));
  }

  function highlightJacks(ids, ms) {
    S.highlight.forEach(id => cls($(`#jack-${cssId(id)}`), 'hl', false));
    S.highlight = new Set(ids);
    if (window.View3D) window.View3D.highlight(ids);
    clearTimeout(S.hlTimer);
    S.hlTimer = setTimeout(() => { S.highlight.forEach(id => cls($(`#jack-${cssId(id)}`), 'hl', false)); S.highlight.clear(); if (window.View3D) window.View3D.highlight([]); }, ms || 6000);
  }

  function renderSchematic() {
    const box = $('#schematic');
    if (!S.ex || !S.ex.diagrama) { box.innerHTML = '<div class="sch-empty">Sem diagrama de gabarito neste modo.</div>'; $('#sch-progress').textContent = ''; return; }
    const diag = window.EX_UTIL.diagramaPara(S.ex, rede());
    const nets = window.Checker.staticNets(S.engine.wires);
    const r = window.Schematic.render(box, diag, nets, (link, st) => {
      const a = window.Schematic.real(link.a), b = window.Schematic.real(link.b);
      const msg = st === 'ok' ? `Ligação feita: ${K.nomeBorne(a)} ↔ ${K.nomeBorne(b)}` : `Conecte ${K.nomeBorne(a)} a ${K.nomeBorne(b)}`;
      $('#sch-hint').textContent = msg;
      highlightJacks([a, b].map(t => t.replace(/^(FONTE\.\w+?)a$/, '$1a')), 8000);
      if (st !== 'ok') { showTab('painel'); setHint(msg); }
    }, (comp, ev) => openInfo(comp, ev));
    if (r) $('#sch-progress').textContent = `${r.done} de ${r.total} ligações feitas`;
  }

  function showTab(id) {
    S.tab = id;
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === id));
    $$('.tabpane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + id));
    if (id === 'diagrama') renderSchematic();
    if (id === 'guia') setTimeout(() => window.Guide.render(), 20);
    if (id === 'painel') setTimeout(fitViewIfNeeded, 0);
  }
  function fitViewIfNeeded() { if (!S.view) fitView(); }

  function zoomSSW() { if (S.view3d && window.View3D) { window.View3D.zoomTo('SSW'); return; } const m = K.modules.find(x => x.id === 'SSW'); zoomTo({ x: m.x, y: m.y, w: 255, h: m.h }, 10); }

  /* ================================================================
     Sessão / persistência
     ================================================================ */
  /* ---------- Modo offline (HTML único, sem servidor): dados de cada aluno no próprio navegador ---------- */
  const OFFLINE = !!window.SSW_OFFLINE || location.protocol === 'file:';
  const LS = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const alunoKey = n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
  function localApi(path, opts) {
    const method = (opts && opts.method) || 'GET', body = opts && opts.body ? JSON.parse(opts.body) : {};
    const db = LS.get('ssw05.alunos') || {}, cur = LS.get('ssw05.atual');
    const save = () => { if (!LS.set('ssw05.alunos', db)) throw new Error('armazenamento indisponível'); };
    if (path === '/api/version') return { version: APP_VERSION };
    if (path === '/api/session' && method === 'GET') {
      const a = cur && db[cur];
      return a ? { id: cur, nome: a.nome, turma: a.turma, state: a.state, progress: a.progress || {}, config: { autoResetMin: 15 } } : { id: 'local', nome: null, config: { autoResetMin: 15 } };
    }
    if (path === '/api/session' && method === 'POST') {
      const k = alunoKey(body.nome); const existed = !!db[k];
      if (!existed) db[k] = { nome: String(body.nome).trim().slice(0, 60), turma: String(body.turma || '').trim().slice(0, 40), state: null, progress: {} };
      else if (body.turma) db[k].turma = String(body.turma).trim().slice(0, 40);
      save(); LS.set('ssw05.atual', k);
      return { ok: true, existed, changed: k !== cur };
    }
    if (!cur || !db[cur]) return { ok: false };
    if (path === '/api/state') { db[cur].state = body; db[cur].t = Date.now(); save(); return { ok: true }; }
    if (path === '/api/progress') {
      const p = db[cur].progress[body.exercicio] || {};
      ['tentativas', 'ok', 'ultimo', 'quiz'].forEach(k => { if (body.patch && body.patch[k] !== undefined) p[k] = body.patch[k]; });
      db[cur].progress[body.exercicio] = p; save(); return { ok: true };
    }
    return { ok: false };
  }
  async function api(path, opts) {
    if (OFFLINE) return localApi(path, opts);
    const r = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  function markDirty() { S.dirty = true; clearTimeout(S.saveTimer); S.saveTimer = setTimeout(saveState, 1500); }
  async function saveState() {
    if (!S.dirty) return; S.dirty = false;
    const E = S.engine;
    try { await api('/api/state', { method: 'POST', body: JSON.stringify({ wires: E.wires, dip: E.ssw.dip, trim: E.ssw.trim, exercicio: S.ex && S.ex.id, wireColor: S.wireColor, layout: S.layout, rede: E.config.rede, timers: Object.fromEntries(Object.entries(E.timers).map(([k, v]) => [k, v.delay])) }) }); setSaved(true); }
    catch (e) { setSaved(false); }
  }
  async function saveProgress(exId, patch) {
    try { await api('/api/progress', { method: 'POST', body: JSON.stringify({ exercicio: exId, patch }) }); } catch (e) { /* offline */ }
  }
  function setSaved(ok) { const e = $('#saved'); e.textContent = ok ? 'salvo' : 'sem conexão'; e.className = 'saved ' + (ok ? '' : 'bad'); }

  async function initSession() {
    let ses;
    try { ses = await api('/api/session'); } catch (e) { ses = { id: 'local', nome: null }; }
    S.sessao = ses;
    window.APP_CONFIG = ses.config || {};
    if (ses.config && ses.config.rede) S.engine.config.rede = ses.config.rede;
    if (ses.config && ses.config.autoResetMin) S.engine.config.autoResetMin = ses.config.autoResetMin;
    if (ses.state) {
      if (Array.isArray(ses.state.wires)) S.engine.setWires(ses.state.wires.filter(w => K.jacks[w.a] && K.jacks[w.b]));
      if (ses.state.dip) S.engine.ssw.dip = ses.state.dip.slice();
      if (ses.state.trim) S.engine.ssw.trim = Object.assign({}, ses.state.trim);
      if (ses.state.wireColor) S.wireColor = ses.state.wireColor;
      if (ses.state.layout && typeof ses.state.layout === 'object') { S.layout = ses.state.layout; applyLayout(); }
      if (ses.state.rede && window.SimEngine.REDES[ses.state.rede]) S.engine.config.rede = ses.state.rede;
      if (ses.state.timers) Object.entries(ses.state.timers).forEach(([k, v]) => S.engine.setTimerDelay(k, v));
    }
    window.APP_CONFIG.rede = S.engine.config.rede;
    updateRedeUI();
    S.progress = ses.progress || {};
    Object.entries(S.progress).forEach(([k, v]) => { if (v.quiz) S.quiz[k] = v.quiz; });
    // sem pedir nome na abertura: entra direto na bancada; identificar-se é opcional (clique no nome no topo)
    if (!ses.nome && OFFLINE) { try { await api('/api/session', { method: 'POST', body: JSON.stringify({ nome: 'Bancada', turma: '' }) }); ses.nome = 'Bancada'; } catch (e) { /* ignore */ } }
    $('#aluno').textContent = ses.nome ? ses.nome + (ses.turma ? ' · ' + ses.turma : '') : 'Bancada';
    $('#aluno').classList.add('aluno-trocar');
    $('#aluno').title = OFFLINE ? 'Identificar / trocar de aluno (opcional — cada nome tem a sua bancada salva neste computador)' : 'Identificar-se (opcional)';
    $('#aluno').addEventListener('click', () => showNameModal(true));
    const exId = (ses.state && ses.state.exercicio) || 'ex01';
    selectExercise(exId);
    renderWires();
    $$('.color-btn').forEach(b => b.classList.toggle('active', b.dataset.color === S.wireColor));
  }
  function showNameModal(trocar) {
    const m = $('#modal-nome'); m.classList.remove('hidden');
    if (trocar) { $('#inp-nome').value = ''; $('#inp-turma').value = ''; setTimeout(() => $('#inp-nome').focus(), 50); }
    const fechar = $('#btn-nome-cancel'); if (fechar) fechar.classList.remove('hidden');
    if (m.dataset.bound) return; m.dataset.bound = '1';
    if (fechar) fechar.addEventListener('click', () => m.classList.add('hidden'));
    $('#btn-nome').addEventListener('click', async () => {
      const nome = $('#inp-nome').value.trim(), turma = $('#inp-turma').value.trim();
      if (!nome) { $('#inp-nome').focus(); return; }
      let r = null;
      try { r = await api('/api/session', { method: 'POST', body: JSON.stringify({ nome, turma }) }); } catch (e) { /* ignore */ }
      if (OFFLINE && r && r.changed && S.sessao && S.sessao.nome) { saveState(); location.reload(); return; } // outro aluno: carrega a bancada dele
      $('#aluno').textContent = nome + (turma ? ' · ' + turma : '');
      if (S.sessao) S.sessao.nome = nome;
      m.classList.add('hidden');
    });
  }

  /* ================================================================
     Gabaritos (todos os exercícios)
     ================================================================ */
  const WIRE_NAMES = { preto: 'preto', vermelho: 'vermelho', azul: 'azul', verde: 'verde (PE)', branco: 'branco', amarelo: 'amarelo', cinza: 'cinza' };
  function corSugerida(a, b) {
    const t = a + ' ' + b;
    if (/PE/.test(t)) return 'verde';
    if (/FONTE\.N/.test(t)) return 'azul';
    if (/KM\d\.[1-6](\s|$)/.test(t + ' ') || /FONTE\.L|MOTOR/.test(t)) return 'preto';
    if (/24V|0V|X1|X2|KA\d|KM\d|EMG|S[0-4]\.|SEL\d/.test(t) && !/SSW\.(A1|A2|D1|D2|1L|3L|5L|2T|4T|6T)/.test(t)) return /0V|X2|\.A2/.test(t) ? 'preto' : 'vermelho';
    return 'preto';
  }
  function gabaritoLinks(ex) {
    return (ex.diagrama ? window.EX_UTIL.diagramaPara(ex, rede()).links : []).map(l => { const a = window.Schematic.real(l.a), b = window.Schematic.real(l.b); return { a, b, cor: corSugerida(a, b) }; });
  }
  function montarGabarito(ex) {
    S.engine.clearWires();
    gabaritoLinks(ex).forEach(l => S.engine.addWire(l.a, l.b, l.cor));
    S.sel = null; renderWires(); showWireActions(); markDirty(); renderSchematic();
    toast(`Gabarito do ${ex.id.replace('ex', 'exercício ')} montado na bancada.`, 'ok');
  }
  function openGabarito(exId) {
    const m = $('#modal-gabarito'); m.classList.remove('hidden');
    const body = $('#gabarito-body');
    body.innerHTML = EX.filter(e => e.diagrama).map(e => {
      const links = gabaritoLinks(e);
      const ajustes = (e.regras || []).filter(r => r.type === 'trim' || r.type === 'dip').map(r => r.label);
      return `<details class="gab-ex" data-ex="${e.id}" ${e.id === exId ? 'open' : ''}><summary>${e.id.replace('ex', '')}. ${esc(e.titulo)}<span class="chip">${links.length} cabos</span></summary>
        <div class="gab-body">
          <div class="gab-sch" id="gab-sch-${e.id}"></div>
          <div>
            <table class="gab-tab"><tr><th>#</th><th>De</th><th>Para</th><th>Cabo</th></tr>
            ${links.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(K.nomeBorne(l.a))}</td><td>${esc(K.nomeBorne(l.b))}</td><td><span class="sw" style="background:${WIRE_COLORS[l.cor]}"></span>${WIRE_NAMES[l.cor]}</td></tr>`).join('')}</table>
            <p class="gab-aj"><b>Rede ${esc(tk('{VFF}'))}</b> — motor em ${esc(tk('{FECH}'))}.</p>
            ${ajustes.length ? `<ul class="gab-aj"><b>Ajustes da SSW-05:</b>${ajustes.map(a => `<li>${esc(tk(a))}</li>`).join('')}</ul>` : `<p class="gab-aj muted">Ajustes: Motor Current ${esc(tk('{MC}'))}, demais no padrão de fábrica.</p>`}
            <div class="gab-actions"><button class="btn btn-primary btn-sm gab-montar" data-ex="${e.id}">Montar na bancada</button><button class="btn btn-sm gab-ir" data-ex="${e.id}">Ir para o exercício</button></div>
          </div>
        </div></details>`;
    }).join('');
    const renderOne = id => {
      const e = EX.find(x => x.id === id); const box = $(`#gab-sch-${id}`);
      if (!box || box.children.length) return;
      window.Schematic.render(box, window.EX_UTIL.diagramaPara(e, rede()), null, null, (comp, ev) => openInfo(comp, ev));
      const svg = box.querySelector('svg');
      try { const bb = svg.getBBox(); if (bb.width > 50) svg.setAttribute('viewBox', `${bb.x - 20} ${bb.y - 20} ${bb.width + 40} ${bb.height + 40}`); } catch (err) { /* ignore */ }
    };
    body.querySelectorAll('details').forEach(d => { d.addEventListener('toggle', () => { if (d.open) renderOne(d.dataset.ex); }); if (d.open) renderOne(d.dataset.ex); });
    body.querySelectorAll('.gab-montar').forEach(b => b.addEventListener('click', () => { const e = EX.find(x => x.id === b.dataset.ex); if (confirm(`Montar o gabarito do exercício ${e.id.replace('ex', '')} na bancada? (apaga os cabos atuais)`)) { if (S.ex.id !== e.id) selectExercise(e.id); montarGabarito(e); m.classList.add('hidden'); showTab('painel'); } }));
    body.querySelectorAll('.gab-ir').forEach(b => b.addEventListener('click', () => { selectExercise(b.dataset.ex); m.classList.add('hidden'); showTab('diagrama'); }));
    const open = body.querySelector('details[open]'); if (open) open.scrollIntoView({ block: 'start' });
  }

  /* ================================================================
     Ficha do componente (foto + explicação) — botão direito
     ================================================================ */
  function openInfo(id, ev) {
    const r = window.COMPONENTES.resolve(id);
    if (!r) return;
    const url = `/componente.html?id=${encodeURIComponent(r.key)}${r.foco ? '&foco=' + encodeURIComponent(r.foco) : ''}`;
    let w = null;
    const touch = OFFLINE || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    $('#modal-info-open').classList.toggle('hidden', OFFLINE);
    if (!touch) { try { w = window.open(url, 'ficha_componente', 'width=780,height=900,scrollbars=yes,resizable=yes'); } catch (e) { w = null; } }
    if (w) { try { w.focus(); } catch (e) { /* ignore */ } return; }
    // bloqueado: mostra no modal interno
    const m = $('#modal-info'); m.classList.remove('hidden');
    $('#modal-info-body').innerHTML = window.COMPONENTES.renderHTML(r.key, r.foco);
    $('#modal-info-open').href = url;
  }

  /* ================================================================
     Vista 3D
     ================================================================ */
  function setView3D(on) {
    S.view3d = on;
    document.body.classList.toggle('view-3d', on);
    $('#panel-wrap').classList.toggle('hidden', on);
    $('#panel3d').classList.toggle('hidden', !on);
    $$('.vbtn').forEach(b => b.classList.toggle('active', (b.dataset.view === '3d') === on));
    if (on) {
      if (window.View3D && window.View3D.isReady() && S.layoutDirty3D) { $('#panel3d-loading').textContent = 'Atualizando a bancada em 3D…'; S.layoutDirty3D = false; window.View3D.rebuild().then(() => { $('#panel3d-loading').textContent = ''; if (window.Meter) window.Meter._state.sig3d = ''; }); }
      else init3D();
    } else if (window.View3D) window.View3D.setVisible(false);
  }
  function init3D() {
    if (!window.View3D) { $('#panel3d-loading').textContent = 'Carregando three.js…'; window.addEventListener('view3d-ready', init3D, { once: true }); return; }
    $('#panel3d-loading').textContent = 'Montando a bancada em 3D…';
    window.View3D.init($('#panel3d-canvas'), K, {
      jack: id => jackClick(id),
      press: (id, v) => S.engine.setAct(id, v),
      toggle: id => S.engine.setAct(id, !S.engine.act[id]),
      dip: i => { S.engine.setDip(i, !S.engine.ssw.dip[i]); markDirty(); },
      reset: v => S.engine.setReset(v),
      trimDelta: (id, d) => { const spec = TRIMS[id]; const f = (S.engine.ssw.trim[id] - spec.min) / (spec.max - spec.min); setTrimFrac(id, Math.max(0, Math.min(1, f + d))); markDirty(); },
      bench: what => { if (what === 'chave') S.engine.setBench({ chaveGeral: !S.engine.bench.chaveGeral }); else if (what === 'rearm') { if (!S.engine.bench.disjuntor || !S.engine.bench.dr) { S.engine.rearm(); toast('Disjuntor e DR rearmados.', 'ok'); } } else if (what === 'emg') S.engine.setBench({ emergencia: !S.engine.bench.emergencia }); },
      selectWire: id => { selectWire(id); },
      background: () => { if (S.pending) cancelWire(); if (S.sel) { S.sel = null; renderWires(); showWireActions(); } },
      pendingJack: () => S.pending,
      info: (comp, ev) => openInfo(comp, ev),
      layout: id => modLayout(MOD[id]),
      jackPos: id => jackPos(id),
      nearestJack: (p, r) => nearestJack(p, r)
    }).then(() => { $('#panel3d-loading').textContent = ''; S.layoutDirty3D = false; window.View3D.setVisible(true); if (window.Meter) window.Meter._state.sig3d = ''; });
    window.View3D.setVisible(true);
  }

  /* ================================================================
     Bind UI (console)
     ================================================================ */
  function bindUI() {
    $$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
    $$('.color-btn').forEach(b => b.addEventListener('click', () => { S.wireColor = b.dataset.color; $$('.color-btn').forEach(x => x.classList.toggle('active', x === b)); markDirty(); }));
    $('#btn-chave').addEventListener('click', () => S.engine.setBench({ chaveGeral: !S.engine.bench.chaveGeral }));
    $('#btn-rearm').addEventListener('click', () => { S.engine.rearm(); });
    $('#btn-emg').addEventListener('click', () => S.engine.setBench({ emergencia: !S.engine.bench.emergencia }));
    $('#btn-undo').addEventListener('click', () => { const w = S.engine.wires[S.engine.wires.length - 1]; if (w) { S.engine.removeWire(w.id); renderWires(); markDirty(); } });
    $('#btn-clear').addEventListener('click', () => { if (confirm('Remover todos os cabos?')) { S.engine.clearWires(); S.sel = null; renderWires(); showWireActions(); markDirty(); renderSchematic(); } });
    $('#btn-repair').addEventListener('click', () => { S.engine.repair(); toast('Componentes substituídos e imagem térmica zerada.', 'ok'); });
    $('#btn-zoom-ssw').addEventListener('click', zoomSSW);
    $('#btn-fit').addEventListener('click', fitView);
    $('#btn-zoom-in').addEventListener('click', () => { const b = $('#panel-wrap').getBoundingClientRect(); zoomBy(0.8, b.left + b.width / 2, b.top + b.height / 2); });
    $('#btn-zoom-out').addEventListener('click', () => { const b = $('#panel-wrap').getBoundingClientRect(); zoomBy(1.25, b.left + b.width / 2, b.top + b.height / 2); });
    $('#btn-del-wire').addEventListener('click', deleteSelected);
    $('#btn-straight-wire').addEventListener('click', () => { const w = S.sel && S.engine.wires.find(x => x.id === S.sel); if (w) { w.bx = 0; w.by = 0; renderWires(); markDirty(); } });
    $('#btn-layout').addEventListener('click', () => setEditLayout(!S.editLayout));
    $$('.rede-btn').forEach(b => b.addEventListener('click', () => setRede(b.dataset.rede)));
    $('#btn-layout-reset').addEventListener('click', () => { if (confirm('Voltar todos os módulos às posições originais?')) resetLayout(); });
    $('#btn-layout-rot').addEventListener('click', () => { if (S.selMod) rotateModule(S.selMod); else toast('Clique num módulo para selecioná-lo.', 'warn'); });
    $('#btn-layout-done').addEventListener('click', () => setEditLayout(false));
    $('#load').addEventListener('input', ev => { S.engine.setLoad(ev.target.value / 100); $('#load-val').textContent = ev.target.value + ' %'; });
    $$('.speed').forEach(b => b.addEventListener('click', () => { S.speed = +b.dataset.speed; $$('.speed').forEach(x => x.classList.toggle('active', x === b)); S.engine.config.autoResetAcelerado = S.speed > 1; }));
    $$('.inject').forEach(b => b.addEventListener('click', () => { S.engine.injectFault(b.dataset.code); toast('Falha injetada: ' + b.textContent, 'warn'); }));
    $('#btn-gabarito').addEventListener('click', () => {
      if (!S.ex || !S.ex.diagrama) return;
      if (!confirm('Montar automaticamente o gabarito deste exercício? (apaga os cabos atuais)')) return;
      montarGabarito(S.ex);
    });
    $('#btn-reset-sim').addEventListener('click', () => { if (confirm('Reiniciar a simulação (mantém os cabos e ajustes)?')) { S.engine.reset(true); S.logLines = []; $('#log').innerHTML = ''; } });
    const setConsole = hidden => {
      document.body.classList.toggle('console-collapsed', hidden);
      $('#console-toggle').textContent = hidden ? '⫷' : '⫸';
      $('#console-toggle').classList.toggle('active', hidden);
      $('#console-toggle').title = hidden ? 'Mostrar o painel lateral (Bancada, SSW-05, Motor…)' : 'Ocultar o painel lateral';
      try { localStorage.setItem('ssw05.console.hidden', hidden ? '1' : '0'); } catch (e) { /* ignore */ }
      setTimeout(() => { fitView(); window.View3D && window.View3D.resize(); window.dispatchEvent(new Event('resize')); }, 230);
    };
    $('#console-toggle').addEventListener('click', () => setConsole(!document.body.classList.contains('console-collapsed')));
    $('#console-hide').addEventListener('click', () => setConsole(true));
    try { if (localStorage.getItem('ssw05.console.hidden') === '1') setConsole(true); } catch (e) { /* ignore */ }
    $('#sidebar-toggle').addEventListener('click', () => { document.body.classList.toggle('sidebar-collapsed'); setTimeout(() => { fitView(); window.View3D && window.View3D.resize(); }, 250); });
    $$('.vbtn').forEach(b => b.addEventListener('click', () => setView3D(b.dataset.view === '3d')));
    $('#btn-3d-reset').addEventListener('click', () => window.View3D && window.View3D.resetCamera());
    $('#btn-3d-xray').addEventListener('click', ev => { if (!window.View3D) return; const on = !window.View3D.motorXray(); window.View3D.setMotorXray(on); ev.currentTarget.classList.toggle('active', on); if (on) window.View3D.zoomTo('MOTOR'); });
    $('#modal-info-close').addEventListener('click', () => $('#modal-info').classList.add('hidden'));
    $('#btn-gabaritos').addEventListener('click', () => openGabarito(S.ex ? S.ex.id : 'ex01'));
    $('#modal-gabarito-close').addEventListener('click', () => $('#modal-gabarito').classList.add('hidden'));
    $('#btn-ajuda').addEventListener('click', () => $('#modal-ajuda').classList.toggle('hidden'));
    $('#modal-ajuda-close').addEventListener('click', () => $('#modal-ajuda').classList.add('hidden'));
  }

  /* ================================================================
     Boot
     ================================================================ */
  const APP_VERSION = '3.4.0.3';
  async function checkVersion() {
    $('#app-ver').textContent = 'v' + APP_VERSION + (OFFLINE ? ' · offline' : '');
    if (OFFLINE) {
      const pdf = document.querySelector('a[href="/docs/manual-ssw05.pdf"]');
      if (pdf) pdf.addEventListener('click', ev => {
        if (!window.SSW_PDF_B64) return;
        ev.preventDefault();
        const bin = atob(window.SSW_PDF_B64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        window.open(URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })), '_blank');
      });
      return;
    }
    const ban = $('#ver-banner');
    try {
      const r = await fetch('/api/version', { cache: 'no-store' });
      if (!r.ok) throw new Error('sem /api/version');
      const v = (await r.json()).version;
      if (v !== APP_VERSION) { ban.innerHTML = `Esta página é a versão <b>${APP_VERSION}</b>, mas o servidor está na <b>${v}</b>. Recarregue com <b>Ctrl + F5</b>.`; ban.classList.remove('hidden'); }
    } catch (e) {
      ban.innerHTML = 'O <b>servidor antigo</b> do simulador ainda está rodando. Feche <b>todas</b> as janelas pretas do simulador (ou reinicie o computador), inicie o simulador de novo e recarregue esta página com <b>Ctrl + F5</b>.';
      ban.classList.remove('hidden');
    }
  }

  function boot() {
    S.engine = new Engine(K);
    S.engine.on(logLine);
    buildPanel();
    bindPanel();
    bindUI();
    window.Meter.init();
    window.LiveChart.init(S.engine);
    renderExList();
    initSession();
    checkVersion();
    $$('.to-top').forEach(b => b.addEventListener('click', () => { const sc = document.getElementById(b.dataset.scroll); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); }));
    requestAnimationFrame(tick);
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
