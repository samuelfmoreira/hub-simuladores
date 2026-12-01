/* =====================================================================
   SCHEMATIC.JS — Diagrama elétrico interativo do exercício
   Desenha símbolos IEC simplificados e as ligações do gabarito.
   Cada ligação é colorida conforme a montagem do aluno:
     verde = feita | âmbar = parcial | cinza tracejado = faltando
   Clicar numa ligação destaca os bornes no painel.
   ===================================================================== */
(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const real = id => id.split('@')[0];

  function el(tag, attrs, children) {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) e.setAttribute(k, v); });
    (children || []).forEach(c => { if (typeof c === 'string') e.appendChild(document.createTextNode(c)); else if (c) e.appendChild(c); });
    return e;
  }
  const txt = (x, y, s, cls, extra) => el('text', Object.assign({ x, y, class: 'sch-txt ' + (cls || '') }, extra || {}), [s]);
  const line = (x1, y1, x2, y2, cls) => el('line', { x1, y1, x2, y2, class: cls || 'sch-sym' });
  const circ = (cx, cy, r, cls) => el('circle', { cx, cy, r, class: cls || 'sch-sym' });

  /* ---------------- Símbolos ---------------- */
  const SYM = {
    bus(c) {
      const g = el('g');
      c.lines.forEach(l => {
        g.appendChild(line(c.x1, l.y, c.x2, l.y, 'sch-bus'));
        g.appendChild(txt(c.x1 - 6, l.y + 4, l.label, 'sch-lbl', { 'text-anchor': 'end' }));
      });
      return g;
    },
    rail(c) {
      const g = el('g');
      g.appendChild(line(c.x1, c.y, c.x2, c.y, 'sch-bus'));
      g.appendChild(txt(c.x1 - 6, c.y + 4, c.label, 'sch-lbl', { 'text-anchor': 'end' }));
      return g;
    },
    ssw(c) {
      const g = el('g');
      const x = c.x, y = c.y, w = 220, h = 150;
      g.appendChild(el('rect', { x, y, width: w, height: h, rx: 4, class: 'sch-box' }));
      g.appendChild(txt(x + w / 2, y + 22, 'SSW-05 Plus', 'sch-title', { 'text-anchor': 'middle' }));
      // tiristores antiparalelos (3 ramos)
      [[160, '1/L1', '2/T1'], [230, '3/L2', '4/T2'], [300, '5/L3', '6/T3']].forEach(([px, lt, lb]) => {
        g.appendChild(line(px, y, px, y + 40));
        g.appendChild(line(px, y + 110, px, y + h));
        // símbolo de tiristor duplo
        g.appendChild(el('polygon', { points: `${px - 9},${y + 48} ${px + 9},${y + 48} ${px},${y + 64}`, class: 'sch-sym' }));
        g.appendChild(el('polygon', { points: `${px - 9},${y + 102} ${px + 9},${y + 102} ${px},${y + 86}`, class: 'sch-sym' }));
        g.appendChild(line(px - 9, y + 64, px + 9, y + 64)); g.appendChild(line(px - 9, y + 86, px + 9, y + 86));
        g.appendChild(line(px, y + 40, px, y + 48)); g.appendChild(line(px, y + 64, px, y + 86)); g.appendChild(line(px, y + 102, px, y + 110));
        // by-pass
        g.appendChild(line(px + 18, y + 44, px + 18, y + 70, 'sch-sym sch-thin')); g.appendChild(line(px + 18, y + 84, px + 18, y + 106, 'sch-sym sch-thin'));
        g.appendChild(line(px + 18, y + 84, px + 26, y + 72, 'sch-sym sch-thin'));
        g.appendChild(line(px, y + 44, px + 18, y + 44, 'sch-sym sch-thin')); g.appendChild(line(px, y + 106, px + 18, y + 106, 'sch-sym sch-thin'));
        g.appendChild(txt(px, y - 6, lt, 'sch-lbl', { 'text-anchor': 'middle' }));
        g.appendChild(txt(px, y + h + 14, lb, 'sch-lbl', { 'text-anchor': 'middle' }));
      });
      const side = [['A1', 215], ['A2', 235], ['D1', 262], ['D2', 282], ['13', 308], ['14/23', 328], ['24', 348]];
      side.forEach(([l, py]) => {
        g.appendChild(circ(x + w, py, 3, 'sch-pin'));
        g.appendChild(txt(x + w - 7, py + 4, l, 'sch-lbl', { 'text-anchor': 'end' }));
      });
      return g;
    },
    motor(c) {
      const g = el('g');
      g.appendChild(circ(c.x, c.y, 36, 'sch-sym sch-fill'));
      g.appendChild(txt(c.x, c.y - 2, 'M', 'sch-title', { 'text-anchor': 'middle' }));
      g.appendChild(txt(c.x, c.y + 16, '3~', 'sch-lbl', { 'text-anchor': 'middle' }));
      const top = [['U1', c.x - 30], ['V1', c.x], ['W1', c.x + 30]];
      const bot = [['U2', c.x - 30], ['V2', c.x], ['W2', c.x + 30]];
      top.forEach(([l, px]) => { g.appendChild(line(px, c.y - 45, px, c.y - 36 + (px === c.x ? 0 : 6))); g.appendChild(txt(px, c.y - 50, l, 'sch-lbl', { 'text-anchor': 'middle' })); });
      bot.forEach(([l, px]) => { g.appendChild(line(px, c.y + 45, px, c.y + 36 - (px === c.x ? 0 : 6))); g.appendChild(txt(px, c.y + 60, l, 'sch-lbl', { 'text-anchor': 'middle' })); });
      // PE
      g.appendChild(line(c.x + 36, c.y, c.x + 60, c.y)); g.appendChild(line(c.x + 60, c.y, c.x + 60, c.y + 30));
      g.appendChild(txt(c.x + 62, c.y + 20, 'PE', 'sch-lbl'));
      g.appendChild(txt(c.x - 120, c.y + 85, '3/4 cv · 220 Δ / 380 Y · 2,70 / 1,55 A', 'sch-note'));
      return g;
    },
    contact(c) {
      const g = el('g');
      const h = c.h || 50, x = c.x, y = c.y;
      const top = y - h / 2, bot = y + h / 2;
      g.appendChild(line(x, top, x, y - 8));
      g.appendChild(line(x, y + 8, x, bot));
      if (c.kind === 'NA') g.appendChild(line(x, y + 8, x - 10, y - 10));
      else { g.appendChild(line(x, y + 8, x - 10, y - 10)); g.appendChild(line(x, y - 8, x - 6, y - 8)); }
      // atuador
      if (c.style === 'pb') { g.appendChild(line(x - 10, y - 6, x - 22, y - 6, 'sch-sym sch-dash')); g.appendChild(line(x - 22, y - 12, x - 22, y, 'sch-sym')); g.appendChild(line(x - 30, y - 12, x - 30, y, 'sch-sym')); g.appendChild(line(x - 30, y - 6, x - 22, y - 6, 'sch-sym')); }
      if (c.style === 'sel') { g.appendChild(line(x - 10, y - 6, x - 22, y - 6, 'sch-sym sch-dash')); g.appendChild(line(x - 22, y - 14, x - 22, y + 2, 'sch-sym')); g.appendChild(line(x - 22, y - 14, x - 32, y - 20, 'sch-sym')); }
      if (c.style === 'estop') { g.appendChild(line(x - 10, y - 6, x - 22, y - 6, 'sch-sym sch-dash')); g.appendChild(el('path', { d: `M${x - 30},${y - 6} a8,8 0 0 1 16,0`, class: 'sch-sym' })); g.appendChild(line(x - 22, y - 6, x - 22, y + 2, 'sch-sym')); }
      if (c.style === 'relay') g.appendChild(line(x - 10, y - 6, x - 22, y - 6, 'sch-sym sch-dash'));
      g.appendChild(txt(x + 10, y + 4, c.label, 'sch-lbl'));
      g.appendChild(txt(x + 6, top + 4, real(c.top).split('.')[1], 'sch-pin-lbl'));
      g.appendChild(txt(x + 6, bot - 1, real(c.bottom).split('.')[1], 'sch-pin-lbl'));
      return g;
    },
    coil(c) {
      const g = el('g');
      const h = c.h || 50, x = c.x, y = c.y;
      g.appendChild(line(x, y - h / 2, x, y - 10)); g.appendChild(line(x, y + 10, x, y + h / 2));
      g.appendChild(el('rect', { x: x - 18, y: y - 10, width: 36, height: 20, class: 'sch-sym' }));
      g.appendChild(txt(x + 24, y + 4, c.label, 'sch-lbl'));
      g.appendChild(txt(x + 6, y - h / 2 + 4, 'A1', 'sch-pin-lbl')); g.appendChild(txt(x + 6, y + h / 2 - 1, 'A2', 'sch-pin-lbl'));
      return g;
    },
    lamp(c) {
      const g = el('g');
      const h = c.h || 50, x = c.x, y = c.y;
      g.appendChild(line(x, y - h / 2, x, y - 12)); g.appendChild(line(x, y + 12, x, y + h / 2));
      g.appendChild(el('circle', { cx: x, cy: y, r: 12, class: 'sch-sym', style: `fill:${c.color}33` }));
      g.appendChild(line(x - 8.5, y - 8.5, x + 8.5, y + 8.5)); g.appendChild(line(x - 8.5, y + 8.5, x + 8.5, y - 8.5));
      g.appendChild(txt(x + 18, y + 4, c.label, 'sch-lbl'));
      g.appendChild(txt(x + 6, y - h / 2 + 4, 'X1', 'sch-pin-lbl')); g.appendChild(txt(x + 6, y + h / 2 - 1, 'X2', 'sch-pin-lbl'));
      return g;
    }
  };

  /* Âncoras (posição de cada borne no diagrama) */
  function anchors(components) {
    const A = {};
    components.forEach(c => {
      if (c.type === 'bus') c.lines.forEach(l => { A[l.term] = { y: l.y, anyX: true }; });
      else if (c.type === 'rail') A[c.term] = { y: c.y, anyX: true };
      else if (c.type === 'ssw') {
        const x = c.x, y = c.y;
        Object.assign(A, { 'SSW.1L1': { x: 160, y }, 'SSW.3L2': { x: 230, y }, 'SSW.5L3': { x: 300, y }, 'SSW.2T1': { x: 160, y: y + 150 }, 'SSW.4T2': { x: 230, y: y + 150 }, 'SSW.6T3': { x: 300, y: y + 150 },
          'SSW.A1': { x: x + 220, y: 215 }, 'SSW.A2': { x: x + 220, y: 235 }, 'SSW.D1': { x: x + 220, y: 262 }, 'SSW.D2': { x: x + 220, y: 282 }, 'SSW.13': { x: x + 220, y: 308 }, 'SSW.1423': { x: x + 220, y: 328 }, 'SSW.24': { x: x + 220, y: 348 } });
      } else if (c.type === 'motor') {
        Object.assign(A, { 'MOTOR.U1': { x: c.x - 30, y: c.y - 45 }, 'MOTOR.V1': { x: c.x, y: c.y - 45 }, 'MOTOR.W1': { x: c.x + 30, y: c.y - 45 },
          'MOTOR.U2': { x: c.x - 30, y: c.y + 45 }, 'MOTOR.V2': { x: c.x, y: c.y + 45 }, 'MOTOR.W2': { x: c.x + 30, y: c.y + 45 }, 'MOTOR.PE': { x: c.x + 60, y: c.y + 30 } });
      } else if (c.type === 'contact' || c.type === 'coil' || c.type === 'lamp') {
        const h = c.h || 50;
        A[c.top] = { x: c.x, y: c.y - h / 2 }; A[c.bottom] = { x: c.x, y: c.y + h / 2 };
      }
    });
    return A;
  }

  function pathFor(link, A) {
    const a = A[link.a], b = A[link.b];
    if (!a || !b) return null;
    const via = link.via || [];
    const pts = [];
    const ax = a.anyX ? (via.length ? via[0][0] : b.x) : a.x;
    const bx = b.anyX ? (via.length ? via[via.length - 1][0] : a.x) : b.x;
    pts.push([ax, a.y]); via.forEach(p => pts.push(p)); pts.push([bx, b.y]);
    return { pts, junctionA: !!a.anyX, junctionB: !!b.anyX };
  }

  /* status de cada ligação a partir das redes estáticas */
  function linkStatus(link, nets) {
    const a = real(link.a), b = real(link.b);
    if (nets.same(a, b)) return 'ok';
    const ta = nets.touched.has(a) || nets.touched.has(a.replace(/a$/, 'b')), tb = nets.touched.has(b) || nets.touched.has(b.replace(/a$/, 'b'));
    return (ta || tb) ? 'partial' : 'missing';
  }

  function render(container, diagram, nets, onPick, onInfo) {
    container.innerHTML = '';
    if (!diagram) { container.innerHTML = '<div class="sch-empty">Este exercício não tem diagrama de gabarito.</div>'; return; }
    const svg = el('svg', { viewBox: '0 0 1000 640', class: 'sch-svg', preserveAspectRatio: 'xMidYMid meet' });
    const A = anchors(diagram.components);
    const gLinks = el('g'), gSym = el('g'), gJ = el('g');
    let done = 0;
    diagram.links.forEach(link => {
      const p = pathFor(link, A); if (!p) return;
      const st = nets ? linkStatus(link, nets) : 'gab';
      if (st === 'ok') done++;
      const d = p.pts.map((pt, i) => (i ? 'L' : 'M') + pt[0] + ',' + pt[1]).join(' ');
      const hit = el('path', { d, class: 'sch-hit' });
      const path = el('path', { d, class: 'sch-link sch-' + st });
      const g = el('g', { class: 'sch-linkg' }, [hit, path]);
      g.addEventListener('click', () => onPick && onPick(link, st));
      g.appendChild(el('title', {}, [`${global.KIT.nomeBorne(real(link.a))} ↔ ${global.KIT.nomeBorne(real(link.b))}${st === 'ok' ? ' — feita' : st === 'partial' ? ' — incompleta' : ' — faltando'}`]));
      gLinks.appendChild(g);
      if (p.junctionA) gJ.appendChild(el('circle', { cx: p.pts[0][0], cy: p.pts[0][1], r: 3.5, class: 'sch-junction sch-' + st }));
      if (p.junctionB) gJ.appendChild(el('circle', { cx: p.pts[p.pts.length - 1][0], cy: p.pts[p.pts.length - 1][1], r: 3.5, class: 'sch-junction sch-' + st }));
      // junções nos "via" que coincidem com extremos de outras ligações (mesmo nó)
      (link.via || []).forEach(v => {
        const shared = diagram.links.some(o => o !== link && ((A[o.a] && !A[o.a].anyX && A[o.a].x === v[0] && A[o.a].y === v[1]) || (A[o.b] && !A[o.b].anyX && A[o.b].x === v[0] && A[o.b].y === v[1]) || (o.via || []).some(w => w[0] === v[0] && w[1] === v[1])));
        if (shared) gJ.appendChild(el('circle', { cx: v[0], cy: v[1], r: 3.5, class: 'sch-junction sch-' + st }));
      });
    });
    diagram.components.forEach(c => {
      const f = SYM[c.type]; if (!f) return;
      const g = f(c);
      const comp = c.type === 'ssw' ? 'SSW' : c.type === 'motor' ? 'MOTOR' : (c.type === 'bus' || c.type === 'rail') ? 'FONTE' : real(c.top || '');
      g.setAttribute('class', 'sch-sym-g'); g.dataset.comp = comp;
      g.addEventListener('contextmenu', ev => { ev.preventDefault(); onInfo && onInfo(comp, ev); });
      const t = el('title', {}, ['Botão direito: ficha do componente']); g.appendChild(t);
      gSym.appendChild(g);
    });
    svg.appendChild(gLinks); svg.appendChild(gSym); svg.appendChild(gJ);
    container.appendChild(svg);
    return { done, total: diagram.links.length };
  }

  global.Schematic = { render, real };
})(typeof window !== 'undefined' ? window : globalThis);
