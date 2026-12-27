/* Bancada CFW500 - MONITOR DE CORRENTE DE PARTIDA: janela sobre a bancada com o gráfico da corrente eficaz de linha.
 * Compara a última partida direta (rede → contatora → motor) com a última partida pelo inversor, uma por cima da outra, ao vivo.
 * Só desenha o que o núcleo registrou (core/bancada.js, "registrador de corrente de partida"); não muda nada na simulação.
 * Script comum (a tela é montada em arquivo único): SIM.criarMonitorCorrente({ banc, br, toast, montar, aoMudar }). */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  const COR = { rede: '#ff5d62', inv: '#4aa3ff' }, NOME = { rede: 'Partida direta', inv: 'Pelo inversor' };
  const HTML = `
    <div class="mc-topo" title="Arraste por aqui para mover a janela; duplo clique volta ao lugar">
      <b>Corrente de partida</b>
      <span class="mc-agora" id="mcAgora"></span>
      <button class="botao" id="mcMin" title="Diminuir a janela: fica só esta linha">–</button>
      <button class="botao" id="mcX" title="Fechar o monitor de corrente (o botão Corrente de partida, no topo, abre de novo)">×</button>
    </div>
    <div class="mc-corpo">
      <div class="mc-graf"><canvas id="mcTela"></canvas></div>
      <div class="mc-cartoes">
        <div class="mc-cartao" data-q="rede"><i style="background:${COR.rede}"></i><div><b>Partida direta</b><span id="mcRede">ainda não medida</span></div><button class="botao" data-limpa="rede" title="Apagar esta curva">×</button></div>
        <div class="mc-cartao" data-q="inv"><i style="background:${COR.inv}"></i><div><b>Pelo inversor</b><span id="mcInv">ainda não medida</span></div><button class="botao" data-limpa="inv" title="Apagar esta curva">×</button></div>
      </div>
      <p class="mc-comp" id="mcComp"></p>
      <div class="mc-rampas" id="mcRampas" hidden></div>
      <div class="mc-linha">
        <label>Tempo <select id="mcT"><option value="0">automático</option><option value="0.5">0,5 s</option><option value="1">1 s</option><option value="2">2 s</option><option value="5">5 s</option><option value="10">10 s</option><option value="20">20 s</option></select></label>
        <label class="ck"><input type="checkbox" id="mcRpm" checked> Rotação</label>
        <label class="ck" title="Mostra o eixo da corrente em múltiplos da corrente nominal do motor (In)"><input type="checkbox" id="mcIn"> Em × In</label>
        <span class="mc-esp"></span>
        <button class="botao" id="mcPico" title="Zera o pico guardado">Zerar pico</button>
        <button class="botao" id="mcCsv" title="Salva as duas curvas num arquivo para abrir no Excel">CSV</button>
        <button class="botao" id="mcComo" aria-expanded="false">Como comparar</button>
      </div>
      <div class="mc-como" id="mcComoTxt" hidden>
        <ol>
          <li><b>Partida direta.</b> <button class="botao" data-monta="contatora">Montar os fios</button> Ligue o disjuntor Q1 e a chave geral e aperte <b>S1</b> (S2 desliga). A curva vermelha aparece na hora.</li>
          <li>Desligue com <b>S2</b> e espere o motor parar.</li>
          <li><b>Pelo inversor.</b> <button class="botao" data-monta="forca">Montar os fios</button> Na aba Inversor, suba a referência até 60 Hz e aperte <b>I</b>. A curva azul sobe com a rampa (P0100).</li>
          <li>Repita com o <b>volante de inércia</b> ou com mais <b>carga</b> (aba Bancada): a partida direta demora mais e a corrente alta dura mais tempo.</li>
        </ol>
        <p>A corrente mostrada é a eficaz de linha, a mesma de um alicate amperímetro. A curva começa quando passa corrente com o motor parado. Trocar os fios não apaga as curvas.</p>
      </div>
    </div>`;

  SIM.criarMonitorCorrente = function ({ banc, br, toast, montar, aoMudar = () => {}, chave = 'cfw500/corrente' }) {
    const pai = document.querySelector('.cena'), el = document.createElement('div'); el.className = 'monCor'; el.id = 'monCor'; el.hidden = true; el.innerHTML = HTML; pai.appendChild(el);
    const $ = (s) => el.querySelector(s), tela = $('#mcTela'), ctx = tela.getContext('2d');
    const est = { aberto: false, mini: false, x: undefined, y: undefined, t: 0, rpm: true, emIn: false };
    try { Object.assign(est, JSON.parse(localStorage.getItem(chave) || '{}')); } catch (e) { /* sem armazenamento */ }
    const gravar = () => { try { localStorage.setItem(chave, JSON.stringify(est)); } catch (e) { /* sem armazenamento */ } };
    const lim = (v, a, b) => Math.max(a, Math.min(b, v));
    const A = (v, c = 1) => br(v, c) + ' A', seg = (t) => (t < 1 ? Math.round(t * 1000) + ' ms' : br(t, t < 10 ? 2 : 1) + ' s');
    let nVisto = -1, sujo = true, p100 = 0;

    function lugar() { const p = pai.getBoundingClientRect(); el.classList.toggle('mini', !!est.mini); $('#mcMin').textContent = est.mini ? '▢' : '–';
      if (est.x !== undefined && p.width) { el.classList.add('movida'); el.style.left = lim(est.x, 4, Math.max(4, p.width - el.offsetWidth - 4)) + 'px'; el.style.top = lim(est.y, 4, Math.max(4, p.height - el.offsetHeight - 4)) + 'px'; }
      else { el.classList.remove('movida'); el.style.left = el.style.top = ''; } sujo = true; }
    function mostrar(v) { est.aberto = !!v; el.hidden = !est.aberto; gravar(); if (est.aberto) { lugar(); sujo = true; } aoMudar(est.aberto); }
    // arrastar pelo título
    { const topo = $('.mc-topo'); let arr = null;
      topo.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(), p = pai.getBoundingClientRect(); arr = { dx: e.clientX - r.left, dy: e.clientY - r.top, px: p.left, py: p.top }; topo.setPointerCapture(e.pointerId); });
      topo.addEventListener('pointermove', (e) => { if (!arr) return; est.x = e.clientX - arr.px - arr.dx; est.y = e.clientY - arr.py - arr.dy; lugar(); });
      const solta = () => { if (arr) { arr = null; gravar(); } }; topo.addEventListener('pointerup', solta); topo.addEventListener('pointercancel', solta);
      topo.addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; est.x = est.y = undefined; lugar(); gravar(); }); }
    $('#mcX').onclick = () => mostrar(false);
    $('#mcMin').onclick = () => { est.mini = !est.mini; lugar(); gravar(); };
    $('#mcT').value = String(est.t || 0); $('#mcT').onchange = (e) => { est.t = Number(e.target.value); gravar(); sujo = true; };
    $('#mcRpm').checked = est.rpm !== false; $('#mcRpm').onchange = (e) => { est.rpm = e.target.checked; gravar(); sujo = true; };
    $('#mcIn').checked = !!est.emIn; $('#mcIn').onchange = (e) => { est.emIn = e.target.checked; gravar(); sujo = true; };
    $('#mcPico').onclick = () => { banc.reg.pico = 0; sujo = true; };
    $('#mcComo').onclick = () => { const t = $('#mcComoTxt'); t.hidden = !t.hidden; $('#mcComo').setAttribute('aria-expanded', String(!t.hidden)); lugar(); };
    el.addEventListener('click', (e) => { const l = e.target.closest('[data-limpa]'), m = e.target.closest('[data-monta]'); if (l) { banc.regLimpar(l.dataset.limpa); sujo = true; } if (m && montar) montar(m.dataset.monta); });
    $('#mcCsv').onclick = () => { const r = banc.reg, lin = ['partida;tempo (s);corrente (A);rotacao (rpm);frequencia (Hz)']; for (const q of ['rede', 'inv']) if (r[q]) for (const p of r[q].pts) lin.push([q === 'rede' ? 'direta' : 'inversor', String(p[0]).replace('.', ','), String(p[1]).replace('.', ','), p[2], String(p[3]).replace('.', ',')].join(';'));
      if (lin.length < 2) return toast && toast('Ainda não há curva para salvar.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lin.join('\r\n')], { type: 'text/csv' })); a.download = 'corrente-de-partida.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
    addEventListener('resize', () => { if (est.aberto) lugar(); });

    /** resumo de uma curva, em uma linha */
    function resumo(c) { if (!c) return 'ainda não medida';
      const p = `pico <b>${A(c.pico)}</b> (${br(c.pico / c.In, 1)} × In)`;
      if (!c.fim) return `${p} · medindo… ${br(c.t, 1)} s`;
      if (c.parou === 'não partiu') return `${p} · o motor não partiu`;
      return `${p} · ${c.tAcel ? (c.med ? `rampa de <b>${br(c.med.t, 2)} s</b> até ${br(c.med.ate, 0)} Hz` : 'acelerou em ' + seg(c.tAcel)) : 'desligado antes do regime'}${c.tAcel ? ` · regime ${A(c.iReg)} a ${br(Math.abs(c.rpmFim), 0)} rpm` : ''}${c.via === 'inv' ? ` · ${c.med ? 'P0' + c.med.n : 'P0100'} = ${br(c.med ? c.med.par : c.rampa, 1)} s` : ''}${c.volante ? ' · com volante' : ''} · carga ${Math.round(c.carga * 100)} %${c.via === 'inv' && c.fim && Math.abs(banc.inv.P[100] - c.rampa) > 0.04 ? ` · <b>curva antiga:</b> P0100 agora é ${br(banc.inv.P[100], 1)} s; pare o motor até o fim e parta de novo` : ''}`; }
    /** as duas últimas rampas do inversor, medidas pela frequência de saída, contra o que foi parametrizado */
    let rampasVistas = '';
    function rampas() { const M = banc.inv.med, l = [];
      for (const k of ['acel', 'desac']) { const v = M[k]; if (!v) continue; const aos = v.esperou > 0.1, fora = aos || v.lim > 0.02 && v.t - v.esp > Math.max(0.03, 0.03 * v.esp);
        l.push(`<div class="${fora ? 'fora' : 'ok'}"><b>${k === 'acel' ? 'Aceleração' : 'Desaceleração'}</b><em>${br(v.t + v.esperou, 2)} s</em><span>${SIM.textoRampa(v).replace(/^\S+ /, '')}.${fora && !aos ? (v.porque === 'corrente' ? ' Aumente P0100, tire carga ou o volante.' : ' Aumente P0101: o motor com inércia devolve energia ao inversor.') : ''}</span></div>`); }
      const h = l.join(''); if (h === rampasVistas) return; rampasVistas = h; const p = $('#mcRampas'); p.innerHTML = h; p.hidden = !h; lugar(); }
    function textos() { const r = banc.reg; $('#mcRede').innerHTML = resumo(r.rede); $('#mcInv').innerHTML = resumo(r.inv);
      for (const q of ['rede', 'inv']) el.querySelector(`[data-limpa="${q}"]`).hidden = !r[q];
      const a = r.rede, b = r.inv, pr = $('#mcComp');
      if (a && b && a.fim && b.fim && b.pico > 0.05) { const k = a.pico / b.pico; pr.innerHTML = k >= 1.15 ? `Na partida direta o pico foi <b>${br(k, 1)} vezes maior</b> que com o inversor (${A(a.pico)} contra ${A(b.pico)}).${a.tAcel && b.tAcel ? ` Aquecimento dos enrolamentos na aceleração, ∫(I/In)² dt: ${br(a.i2t, 1)} na direta e ${br(b.i2t, 1)} com o inversor.` : ''}`
        : `Os dois picos ficaram parecidos (${A(a.pico)} na direta e ${A(b.pico)} com o inversor): confira a rampa (P0100) e a referência do inversor.`; }
      else pr.textContent = a || b ? `Falta a ${a ? 'partida pelo inversor' : 'partida direta'} para comparar. Veja "Como comparar".` : 'Dê a partida no motor: a curva aparece sozinha. Veja "Como comparar".'; }

    const bonito = (v) => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
    function desenha() {
      const r = banc.reg, dpr = Math.min(2, g.devicePixelRatio || 1), W = tela.clientWidth, H = tela.clientHeight; if (!W || !H) return;
      if (tela.width !== Math.round(W * dpr) || tela.height !== Math.round(H * dpr)) { tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const In = SIM.PLACA.i * (banc.alim.kI || 1) || SIM.PLACA.i, curvas = ['rede', 'inv'].map((q) => r[q]).filter(Boolean), InG = curvas.length ? curvas[0].In : In;
      const mE = 44, mD = est.rpm ? 44 : 12, mC = 10, mB = 24, gw = W - mE - mD, gh = H - mC - mB;
      const fino = (v) => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => m <= k + 1e-9) || 10) * e; };
      const tMax = est.t || fino(Math.max(1, ...curvas.map((c) => c.t)) * 1.02), iMax = bonito(Math.max(1.6 * InG, ...curvas.map((c) => c.pico)) * 1.12), nMax = 2000;
      const X = (t) => mE + gw * Math.min(1, t / tMax), Y = (i) => mC + gh * (1 - i / iMax), YN = (n) => mC + gh * (1 - Math.abs(n) / nMax);
      // grade e eixos
      ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      for (let k = 0; k <= 5; k++) { const i = iMax * k / 5, y = Math.round(Y(i)) + 0.5; ctx.strokeStyle = k ? 'rgba(159,176,192,.16)' : 'rgba(159,176,192,.5)'; ctx.beginPath(); ctx.moveTo(mE, y); ctx.lineTo(mE + gw, y); ctx.stroke();
        ctx.fillStyle = '#9fb0c0'; ctx.textAlign = 'right'; ctx.fillText(est.emIn ? br(i / InG, 1) + '×' : br(i, i < 10 && iMax < 10 ? 1 : 0), mE - 5, y);
        if (est.rpm) { ctx.textAlign = 'left'; ctx.fillStyle = '#7f8d9b'; ctx.fillText(String(Math.round(nMax * k / 5)), mE + gw + 5, y); } }
      const passoT = bonito(tMax / 6); ctx.textBaseline = 'top';
      for (let t = 0; t <= tMax + 1e-9; t += passoT) { const x = Math.round(X(t)) + 0.5; ctx.strokeStyle = t ? 'rgba(159,176,192,.16)' : 'rgba(159,176,192,.5)'; ctx.beginPath(); ctx.moveTo(x, mC); ctx.lineTo(x, mC + gh); ctx.stroke(); ctx.fillStyle = '#9fb0c0'; ctx.textAlign = 'center'; ctx.fillText(br(t, passoT < 1 ? (passoT < 0.1 ? 2 : 1) : 0) + (t ? '' : ' s'), x, mC + gh + 5); }
      ctx.save(); ctx.translate(11, mC + gh / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#9fb0c0'; ctx.fillText(est.emIn ? 'corrente (× In)' : 'corrente (A)', 0, 0); ctx.restore();
      if (est.rpm) { ctx.save(); ctx.translate(W - 9, mC + gh / 2); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7f8d9b'; ctx.fillText('rotação (rpm)', 0, 0); ctx.restore(); }
      // corrente nominal do motor
      { const y = Math.round(Y(InG)) + 0.5; ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(240,180,41,.75)'; ctx.beginPath(); ctx.moveTo(mE, y); ctx.lineTo(mE + gw, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#f0b429'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('In ' + br(InG, 2) + ' A', mE + gw - 4, y - 2); }
      ctx.save(); ctx.beginPath(); ctx.rect(mE, mC - 2, gw + 1, gh + 3); ctx.clip();
      for (const c of curvas) { const cor = COR[c.via], pts = c.pts; if (!pts.length) continue;
        if (est.rpm) { ctx.strokeStyle = cor; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(0), YN(0)); for (const p of pts) ctx.lineTo(X(p[0]), YN(p[2])); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        ctx.fillStyle = cor; ctx.globalAlpha = 0.13; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); for (const p of pts) ctx.lineTo(X(p[0]), Y(p[1])); ctx.lineTo(X(pts[pts.length - 1][0]), Y(0)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = cor; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); for (const p of pts) ctx.lineTo(X(p[0]), Y(p[1])); ctx.stroke();
        if (!c.fim) { const u = pts[pts.length - 1]; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(u[0]), Y(u[1]), 3.5, 0, 7); ctx.fill(); } }
      ctx.restore();
      // rampa do inversor: linha onde a frequência chegou à referência
      { const c = r.inv; if (c && c.med && c.tFreq && c.tFreq <= tMax) { const x = Math.round(X(c.tFreq)) + 0.5, t = `${br(c.fFim, 0)} Hz em ${br(c.tFreq, 2)} s`; ctx.setLineDash([2, 3]); ctx.strokeStyle = '#8ec5ff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, mC); ctx.lineTo(x, mC + gh); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '600 11px Barlow, "Segoe UI", sans-serif'; const w = ctx.measureText(t).width + 10, bx = x + 4 + w > mE + gw ? x - w - 4 : x + 4; ctx.fillStyle = 'rgba(14,18,22,.88)'; ctx.fillRect(bx, mC + 4, w, 16); ctx.fillStyle = '#8ec5ff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx + 5, mC + 12); } }
      // marca do pico de cada curva
      curvas.forEach((c, k) => { if (!c.pts.length) return; const x = X(c.tPico), y = Y(c.pico), cor = COR[c.via], fora = c.tPico > tMax; if (!fora) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); ctx.strokeStyle = '#0e1216'; ctx.lineWidth = 1.5; ctx.stroke(); }
        const t = `${A(c.pico)} · ${br(c.pico / c.In, 1)} × In${fora ? ' (em ' + seg(c.tPico) + ') →' : ''}`; ctx.font = '600 12px Barlow, "Segoe UI", sans-serif'; const w = ctx.measureText(t).width + 12, bx = lim(x + 9, mE + 2, mE + gw - w - 2), by = lim(y - 10 + (k && Math.abs(y - Y(curvas[0].pico)) < 22 ? 24 : 0), mC + 1, mC + gh - 20);
        ctx.fillStyle = 'rgba(14,18,22,.88)'; ctx.fillRect(bx, by, w, 19); ctx.strokeStyle = cor; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, 18); ctx.fillStyle = '#e6ebf0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx + 6, by + 10); ctx.font = '11px ui-monospace, Consolas, monospace'; });
      if (!curvas.length) { ctx.fillStyle = '#9fb0c0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '13px Barlow, "Segoe UI", sans-serif'; ctx.fillText('Dê a partida no motor: a curva de corrente aparece aqui.', mE + gw / 2, mC + gh / 2); }
    }
    /** chamado a cada quadro da tela */
    function quadro() { if (!est.aberto) return; const r = banc.reg, In = SIM.PLACA.i * (banc.alim.kI || 1) || SIM.PLACA.i;
      $('#mcAgora').textContent = `agora ${A(banc.iLinha)} · ${br(banc.iLinha / In, 1)} × In · pico ${A(r.pico)}`;
      if (est.mini) return; if (p100 !== banc.inv.P[100]) { p100 = banc.inv.P[100]; sujo = true; } rampas(); if (r.viva || r.n !== nVisto || sujo) { if (r.n !== nVisto || sujo || r.viva) textos(); nVisto = r.n; sujo = false; desenha(); } }
    if (est.aberto) { el.hidden = false; setTimeout(lugar, 0); }
    return { get aberto() { return est.aberto; }, mostrar, alternar: () => mostrar(!est.aberto), quadro, resumo: (q) => { const d = document.createElement('i'); d.innerHTML = resumo(banc.reg[q]); return d.textContent; } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
