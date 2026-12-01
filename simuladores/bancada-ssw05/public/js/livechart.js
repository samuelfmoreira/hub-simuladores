/* =====================================================================
   LIVECHART.JS — Gráfico ao vivo da partida
   Corrente de linha (A, eixo esquerdo), tensão no motor (% da nominal)
   e rotação (% de 1800 rpm) no eixo direito. Marcadores de eventos.
   ===================================================================== */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const C = { visible: true, paused: false, win: 30, data: [], events: [], lastT: -1, lastDraw: 0, maxI: 3, starts: [], refs: [] };
  const REF_COL = ['#d7dbe0', '#c18cff', '#5ad1e6'];
  const MODE = { dol: 'Partida direta', ssw: 'Soft-starter', misto: 'Misto', none: '—' };
  const COL = { I: '#ff8a3d', V: '#4aa8ff', n: '#39d98a', grid: '#3a4148', txt: '#9aa3ad' };
  const EVN = { ssw_bypass: 'By-pass', ssw_fault: 'Falha', ssw_stop: 'Parada', ssw_decel: 'Desacel.', trip: 'Desarme' };

  function sample(E) {
    if (C.paused) return;
    if (E.t < C.lastT) { C.data = []; C.events = []; C.starts = []; }
    if (E.t - C.lastT < 0.045) return;
    C.lastT = E.t;
    const I = E.motor.Iline || 0;
    const prev = C.data.length ? C.data[C.data.length - 1] : null;
    // detecção de partida: corrente sai de ~0 com o motor parado
    if ((!prev || (prev[1] < 0.05 && prev[3] * 18 < 100)) && I > 0.25) {
      const mode = E.motor.fedBy || 'none';
      C.starts.push({ t: E.t, mode }); C.events.push({ t: E.t, lbl: MODE[mode] || 'Partida', start: true });
    }
    C.data.push([E.t, I, (E.motor.Vratio || 0) * 100, (E.motor.n || 0) / 18]);
    while (C.starts.length && C.starts[0].t < E.t - 125) C.starts.shift();
    const cut = E.t - 125; while (C.data.length && C.data[0][0] < cut) C.data.shift();
    while (C.events.length && C.events[0].t < cut) C.events.shift();
  }
  function onEvent(ev) {
    if (C.paused || !EVN[ev.type]) return;
    let lbl = EVN[ev.type];
    if (ev.type === 'ssw_fault' && ev.data) lbl = ev.data.code.replace('_', ' ');
    C.events.push({ t: ev.t, lbl, bad: ev.type === 'ssw_fault' || ev.type === 'trip' });
  }

  function draw() {
    if (!C.visible) return;
    const now = performance.now(); if (now - C.lastDraw < 90) return; C.lastDraw = now;
    const cv = $('#lc-canvas'); if (!cv) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const html = render(cv, W, H, dpr);
    const lc = $('#lc-now'); if (lc.innerHTML !== html) lc.innerHTML = html;
  }

  /* Desenha o gráfico num canvas qualquer (janela ao vivo ou imagem exportada). Retorna o texto de status (HTML). */
  function render(cv, W, H, scale, big) {
    const ctx = cv.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fs = big ? 13 : 10;
    const L = big ? 52 : 38, R = big ? 50 : 36, T = big ? 14 : 10, B = big ? 28 : 20, pw = W - L - R, ph = H - T - B;
    const tEnd = C.data.length ? C.data[C.data.length - 1][0] : 0, t0 = Math.max(0, tEnd - C.win);
    const vis = C.data.filter(d => d[0] >= t0);
    const peak = vis.reduce((m, d) => Math.max(m, d[1]), 0);
    const refPeak = C.refs.reduce((m, r) => Math.max(m, r.peak), 0);
    C.maxI = Math.max(3, Math.ceil(Math.max(peak, refPeak) * 1.15));
    const X = t => L + (t - t0) / C.win * pw, YI = i => T + ph - i / C.maxI * ph, YP = p => T + ph - Math.min(110, p) / 110 * ph;
    // grade
    ctx.fillStyle = '#15191d'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.font = `${fs}px Consolas, monospace`; ctx.fillStyle = COL.txt;
    for (let k = 0; k <= 4; k++) {
      const y = T + ph * k / 4; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillStyle = COL.I; ctx.fillText((C.maxI * (1 - k / 4)).toFixed(1), L - 4, y + 3);
      ctx.textAlign = 'left'; ctx.fillStyle = COL.txt; ctx.fillText(Math.round(110 * (1 - k / 4)) + '%', L + pw + 4, y + 3);
    }
    const step = C.win <= 10 ? 1 : C.win <= 30 ? 5 : 10;
    ctx.textAlign = 'center';
    for (let t = Math.ceil(t0 / step) * step; t <= t0 + C.win; t += step) { const x = X(t); ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke(); ctx.fillStyle = COL.txt; ctx.fillText(t.toFixed(0) + 's', x, H - 5); }
    // eventos
    C.events.filter(e => e.t >= t0).forEach(e => {
      const x = X(e.t); ctx.strokeStyle = e.bad ? '#e04a3a' : '#c9cdd1'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(x + 3, T + 4); ctx.rotate(Math.PI / 2); ctx.textAlign = 'left'; ctx.fillStyle = e.bad ? '#ff8a7a' : '#dfe3e7'; ctx.fillText(e.lbl, 0, 0); ctx.restore();
    });
    // curvas de referência (fixadas), alinhadas à partida mais recente visível
    const lastStart = [...C.starts].reverse().find(st => st.t >= t0);
    const anchor = lastStart ? lastStart.t : t0 + 1;
    C.refs.forEach((r, i) => {
      ctx.strokeStyle = r.color; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath();
      let first = true;
      r.pts.forEach(p => { const tt = anchor + p[0]; if (tt < t0 || tt > t0 + C.win) return; const x = X(tt), y = YI(p[1]); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
      const pk = r.pts.reduce((a, p) => p[1] > a[1] ? p : a, [0, 0]);
      const px = X(anchor + pk[0]), py = YI(pk[1]);
      if (px >= L && px <= L + pw) { ctx.fillStyle = r.color; ctx.textAlign = 'left'; ctx.fillText(`${r.label}: ${pk[1].toFixed(2).replace('.', ',')} A`, px + 5, Math.max(T + 10, py - 4)); }
    });
    // séries
    const line = (k, Y, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); vis.forEach((d, i) => { const x = X(d[0]), y = Y(d[k]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); };
    line(3, YP, COL.n, big ? 2.2 : 1.6); line(2, YP, COL.V, big ? 2.2 : 1.6); line(1, YI, COL.I, big ? 3 : 2.2);
    // valores atuais
    const last = vis[vis.length - 1];
    const f = v => v.toFixed(2).replace('.', ',');
    let pkStart = null;
    if (lastStart) { const seg = vis.filter(d => d[0] >= lastStart.t && d[0] <= lastStart.t + 15); pkStart = seg.reduce((m, d) => Math.max(m, d[1]), 0); }
    // marca do pico da partida atual
    if (lastStart && pkStart) { const seg = vis.filter(d => d[0] >= lastStart.t && d[0] <= lastStart.t + 15); const pk = seg.find(d => d[1] === pkStart); if (pk) { const x = X(pk[0]), y = YI(pk[1]); ctx.fillStyle = COL.I; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); ctx.textAlign = 'left'; ctx.fillText(`${MODE[lastStart.mode] || 'Partida'}: ${f(pkStart)} A`, x + 6, Math.min(T + ph - 4, y + 12)); } }
    const refTxt = C.refs.map(r => `<span style="color:${r.color}">┅ ${r.label} ${f(r.peak)} A</span>`).join(' · ');
    const leg = `<span style="color:${COL.I}">━ corrente (A)</span> <span style="color:${COL.V}">━ tensão (%)</span> <span style="color:${COL.n}">━ rotação (%)</span>`;
    return last ? `<span style="color:${COL.I}">I ${f(last[1])} A</span>${pkStart !== null ? ` · pico desta partida <b style="color:${COL.I}">${f(pkStart)} A</b>` : ''} · <span style="color:${COL.V}">U ${last[2].toFixed(0)} %</span> · <span style="color:${COL.n}">n ${(last[3] * 18).toFixed(0)} rpm</span>${refTxt ? '<br>Referências: ' + refTxt : ''}` : leg + (refTxt ? '<br>Referências: ' + refTxt : '');
  }

  function fixRef() {
    const st = C.starts[C.starts.length - 1];
    if (!st) { window.APP_API && window.APP_API.toast('Nenhuma partida no gráfico ainda: dê uma partida e depois clique em "Fixar curva".', 'warn'); return; }
    const pts = C.data.filter(d => d[0] >= st.t - 0.3 && d[0] <= st.t + 30).map(d => [d[0] - st.t, d[1]]);
    const peak = pts.reduce((m, p) => Math.max(m, p[1]), 0);
    const rede = window.APP_API ? window.APP_API.tk('{VFF}') : '';
    if (C.refs.length >= 3) C.refs.shift();
    C.refs.push({ pts, peak, label: `${MODE[st.mode] || 'Partida'} ${rede}`, color: REF_COL[C.refs.length % 3] });
    C.refs.forEach((r, i) => { r.color = REF_COL[i]; });
    window.APP_API && window.APP_API.toast(`Curva fixada: ${MODE[st.mode] || 'partida'} com pico de ${peak.toFixed(2).replace('.', ',')} A. Faça a próxima partida para comparar.`, 'ok');
  }

  /* Salva o gráfico como imagem PNG (com cabeçalho e rodapé informativos) */
  function savePNG() {
    const S2 = 2, W = 1200, CH = 520, pad = 22;                      // imagem 2400 px de largura
    const info = window.APP_API ? window.APP_API.info() : {};
    const now = new Date(), two = n => String(n).padStart(2, '0');
    const stamp = `${two(now.getDate())}/${two(now.getMonth() + 1)}/${now.getFullYear()} ${two(now.getHours())}:${two(now.getMinutes())}`;
    // gráfico em alta resolução
    const chart = document.createElement('canvas'); chart.width = W * S2; chart.height = CH * S2;
    const tmp = document.createElement('div'); tmp.innerHTML = render(chart, W, CH, S2, true);
    const statusLines = tmp.innerHTML.split('<br>').map(h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.trim(); }).filter(Boolean);
    // quebra de linha
    const meas = document.createElement('canvas').getContext('2d');
    const wrap = (text, font, maxW) => { meas.font = font; const out = []; let cur = ''; text.split(' ').forEach(w => { const t = cur ? cur + ' ' + w : w; if (meas.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); return out; };
    const fTitle = 'bold 24px Arial', fSub = '15px Arial', fBody = '15px Consolas, monospace', fLeg = '15px Arial';
    const sub = wrap([stamp, info.aluno, info.ex, info.rede].filter(Boolean).join('  ·  '), fSub, W - 2 * pad);
    const body = []; statusLines.forEach(l => body.push(...wrap(l, fBody, W - 2 * pad)));
    const headH = pad + 30 + sub.length * 21 + 10, footH = 14 + 22 + body.length * 21 + pad;
    const out = document.createElement('canvas'); out.width = W * S2; out.height = (headH + CH + footH) * S2;
    const g = out.getContext('2d'); g.scale(S2, S2); g.textBaseline = 'top';
    g.fillStyle = '#15191d'; g.fillRect(0, 0, W, headH + CH + footH);
    g.fillStyle = '#e8ebee'; g.font = fTitle; g.fillText('Gráfico da partida — Bancada didática Soft-Starter SSW05', pad, pad);
    g.fillStyle = '#9aa3ad'; g.font = fSub; sub.forEach((l, i) => g.fillText(l, pad, pad + 32 + i * 21));
    g.drawImage(chart, 0, headH, W, CH);
    let y = headH + CH + 14;
    g.font = fLeg;
    [['━ corrente de linha (A) — eixo esquerdo', COL.I], ['━ tensão no motor (%)', COL.V], ['━ rotação (% de 1800 rpm)', COL.n]].reduce((x, [txt, col]) => { g.fillStyle = col; g.fillText(txt, x, y); return x + g.measureText(txt).width + 26; }, pad);
    y += 24; g.fillStyle = '#dfe3e7'; g.font = fBody; body.forEach(l => { g.fillText(l, pad, y); y += 21; });
    const name = `grafico-partida-${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.png`;
    out.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      window.APP_API && window.APP_API.toast(`Imagem salva: ${name} (pasta Downloads)`, 'ok');
    }, 'image/png');
  }

  function show(on) {
    if (on && window.APP_API && window.APP_API.showPainel) window.APP_API.showPainel();
    C.visible = on; $('#livechart').classList.toggle('hidden', !on); $('#btn-chart').classList.toggle('active', on);
    if (on) requestAnimationFrame(() => C.drag && C.drag.clamp());
    try { localStorage.setItem('ssw05.chart.visible', on ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  function init(engine) {
    engine.on(onEvent);
    const el = $('#livechart'); C.drag = window.makeDraggable(el, el, $('#tab-painel'), 'chart');
    $('#lc-min').addEventListener('click', () => { el.classList.toggle('min'); $('#lc-min').textContent = el.classList.contains('min') ? '▢' : '–'; C.drag.save(); });
    try { if (localStorage.getItem('ssw05.chart.visible') === '0') show(false); } catch (e) { /* ignore */ }
    $('#lc-pause').addEventListener('click', () => { C.paused = !C.paused; $('#lc-pause').textContent = C.paused ? '▶' : '⏸'; });
    $('#lc-clear').addEventListener('click', () => { C.data = []; C.events = []; C.starts = []; });
    $('#lc-fix').addEventListener('click', fixRef);
    $('#lc-png').addEventListener('click', savePNG);
    $('#lc-refclear').addEventListener('click', () => { C.refs = []; });
    $('#lc-win').addEventListener('change', ev => { C.win = +ev.target.value; });
    $('#lc-close').addEventListener('click', () => show(false));
    $('#btn-chart').addEventListener('click', () => show(!C.visible));
  }
  window.LiveChart = { init, sample, draw, show, fixRef, savePNG, _state: C };
})();
