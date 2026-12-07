// ============================================================================
//  osciloscopio.js — O sinal HART visto no laço de corrente
// ----------------------------------------------------------------------------
//  Tela de cima: a transação inteira (pergunta do comunicador, pausa, resposta
//  do transmissor) somada à corrente contínua do 4...20 mA.
//  Tela de baixo: um byte ampliado, bit a bit, com a forma de onda real:
//     bit 1 = 1200 Hz (1 ciclo por bit)      bit 0 = 2200 Hz (1,83 ciclo por bit)
//
//  Os bytes vêm do servidor (src/hart-quadros.js). Aqui só desenhamos.
// ============================================================================

const Osc = (() => {
  const COR = { pre: '#7c8a95', del: '#b388ff', end: '#4aa8ff', cmd: '#f2a93b', bc: '#62c9bb', st: '#ff6b61', dat: '#3ecf8e', chk: '#e3e8ec' };
  const NOME = { pre: 'Preâmbulo', del: 'Delimitador', end: 'Endereço', cmd: 'Comando', bc: 'Nº de bytes', st: 'Status', dat: 'Dados', chk: 'Checksum' };
  const T_BIT = 1 / 1200, T_BYTE = 11 * T_BIT, PAUSA = 0.028, FOLGA = 0.018;
  const st = { sel: null, lado: 'req', i: 0, seguir: true, chave: '' };
  let E = null;
  const $ = (id) => document.getElementById(id);
  const h2 = (b) => b.toString(16).toUpperCase().padStart(2, '0');
  const n = (v, d) => v.toFixed(d).replace('.', ',');

  const tipoDoByte = (seg, i) => { let k = 0; for (const [t, q] of seg) { if (i < k + q) return t; k += q; } return 'dat'; };
  const transacao = () => (E.hart.log.find((x) => x.n === st.sel) || E.hart.log[E.hart.log.length - 1]);

  function preparar(cv) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = '#0b1114'; g.fillRect(0, 0, W, H);
    return { g, W, H };
  }

  // --------------------------------------------------------------------------
  //  Tela 1: transação inteira
  // --------------------------------------------------------------------------
  let geo = null;      // guarda a escala para o clique achar o byte
  function telaInteira(t) {
    const { g, W, H } = preparar($('oscTela'));
    const mE = 50, mD = 10, mT = 26, mB = 24, w = W - mE - mD, h = H - mT - mB;
    const dc = E.tr.mA, amp = 0.5;
    const tReq = t.req.length * T_BYTE, tResp = t.resp ? t.resp.length * T_BYTE : 0.12;
    const total = FOLGA + tReq + PAUSA + tResp + FOLGA;
    const X = (s) => mE + (s / total) * w, Y = (v) => mT + h / 2 - ((v - dc) / 1.0) * (h / 2);
    geo = { X, total, mE, w, tReq, temResp: !!t.resp };

    // grade e eixo de corrente
    g.font = '11px ui-monospace, Consolas, monospace'; g.textBaseline = 'middle';
    for (const d of [-1, -0.5, 0, 0.5, 1]) {
      g.strokeStyle = d === 0 ? '#3a4954' : '#1c272e'; g.beginPath(); g.moveTo(mE, Y(dc + d)); g.lineTo(mE + w, Y(dc + d)); g.stroke();
      g.fillStyle = '#8a9aa6'; g.textAlign = 'right'; g.fillText(n(dc + d, 2), mE - 6, Y(dc + d));
    }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let ms = 0; ms <= total * 1000; ms += 50) { g.fillStyle = '#8a9aa6'; g.fillText(ms + ' ms', X(ms / 1000), mT + h + 6); g.strokeStyle = '#1c272e'; g.beginPath(); g.moveTo(X(ms / 1000), mT); g.lineTo(X(ms / 1000), mT + h); g.stroke(); }

    // corrente contínua: é isto que o cartão analógico enxerga
    g.strokeStyle = '#f2a93b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(mE, Y(dc)); g.lineTo(mE + w, Y(dc)); g.stroke(); g.lineWidth = 1;

    // rajadas FSK: uma faixa de ±0,5 mA, colorida por campo do quadro
    const rajada = (bytes, seg, t0, lado) => {
      for (let i = 0; i < bytes.length; i++) {
        const tipo = tipoDoByte(seg, i), x0 = X(t0 + i * T_BYTE), x1 = X(t0 + (i + 1) * T_BYTE);
        g.fillStyle = COR[tipo]; g.globalAlpha = 0.55; g.fillRect(x0, Y(dc + amp), Math.max(1, x1 - x0 - 0.5), Y(dc - amp) - Y(dc + amp)); g.globalAlpha = 1;
        if (st.lado === lado && st.i === i) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x0 - 1, Y(dc + amp) - 3, x1 - x0 + 2, Y(dc - amp) - Y(dc + amp) + 6); g.lineWidth = 1; }
      }
      g.strokeStyle = '#dbe4ea'; g.globalAlpha = 0.5; g.strokeRect(X(t0), Y(dc + amp), X(t0 + bytes.length * T_BYTE) - X(t0), Y(dc - amp) - Y(dc + amp)); g.globalAlpha = 1;
    };
    rajada(t.req, t.segReq, FOLGA, 'req');
    g.fillStyle = '#dbe4ea'; g.textBaseline = 'bottom'; g.font = '12px system-ui, sans-serif';
    g.fillText('pergunta do comunicador', X(FOLGA + tReq / 2), mT - 6);
    if (t.resp) {
      rajada(t.resp, t.segResp, FOLGA + tReq + PAUSA, 'resp');
      g.fillText('resposta do TMT182', X(FOLGA + tReq + PAUSA + tResp / 2), mT - 6);
      g.fillStyle = '#8a9aa6'; g.font = '10.5px system-ui, sans-serif'; g.fillText('pausa', X(FOLGA + tReq + PAUSA / 2), Y(dc + amp) - 2);
    } else {
      g.fillStyle = '#ff6b61'; g.fillText('sem resposta — o mestre desiste', X(FOLGA + tReq + PAUSA + tResp / 2), mT - 6);
    }
  }

  // --------------------------------------------------------------------------
  //  Tela 2: um byte, bit a bit
  // --------------------------------------------------------------------------
  function telaByte(t) {
    const { g, W, H } = preparar($('oscZoom'));
    const bytes = st.lado === 'req' ? t.req : t.resp, seg = st.lado === 'req' ? t.segReq : t.segResp;
    if (!bytes) return;
    const b = bytes[st.i], tipo = tipoDoByte(seg, st.i);
    // 1 start (0) + 8 dados (bit 0 primeiro) + paridade ímpar + 1 stop (1)
    const dados = []; for (let k = 0; k < 8; k++) dados.push((b >> k) & 1);
    const uns = dados.reduce((a, x) => a + x, 0), par = uns % 2 === 0 ? 1 : 0;
    const bits = [0, ...dados, par, 1], rot = ['início', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'par.', 'fim'];
    const mE = 50, mD = 10, mT = 30, mB = 40, w = W - mE - mD, h = H - mT - mB, cel = w / 11, dc = E.tr.mA;
    const Y = (v) => mT + h / 2 - ((v - dc) / 0.7) * (h / 2);
    g.font = '11px ui-monospace, Consolas, monospace'; g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const d of [-0.5, 0, 0.5]) { g.strokeStyle = d === 0 ? '#3a4954' : '#1c272e'; g.beginPath(); g.moveTo(mE, Y(dc + d)); g.lineTo(mE + w, Y(dc + d)); g.stroke(); g.fillStyle = '#8a9aa6'; g.fillText(n(dc + d, 2), mE - 6, Y(dc + d)); }
    // forma de onda com fase contínua (o modem não "quebra" a senoide ao trocar de frequência)
    let fase = 0; const P = 56;
    for (let k = 0; k < 11; k++) {
      const f = bits[k] ? 1200 : 2200, cor = bits[k] ? '#3ecf8e' : '#4aa8ff';
      g.fillStyle = bits[k] ? 'rgba(62,207,142,.07)' : 'rgba(74,168,255,.07)'; g.fillRect(mE + k * cel, mT, cel, h);
      g.strokeStyle = '#26333c'; g.beginPath(); g.moveTo(mE + k * cel, mT); g.lineTo(mE + k * cel, mT + h + 30); g.stroke();
      g.strokeStyle = cor; g.lineWidth = 1.8; g.beginPath();
      for (let j = 0; j <= P; j++) { const x = mE + k * cel + (j / P) * cel, y = Y(dc + 0.5 * Math.sin(fase + 2 * Math.PI * f * T_BIT * (j / P))); if (j === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke(); g.lineWidth = 1; fase += 2 * Math.PI * f * T_BIT;
      g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillStyle = cor; g.font = '700 16px ui-monospace, Consolas, monospace'; g.fillText(String(bits[k]), mE + (k + 0.5) * cel, mT + h + 4);
      g.fillStyle = '#8a9aa6'; g.font = '10.5px system-ui, sans-serif'; g.fillText(rot[k], mE + (k + 0.5) * cel, mT + h + 23);
    }
    g.textAlign = 'left'; g.textBaseline = 'top'; g.font = '12px system-ui, sans-serif'; g.fillStyle = '#dbe4ea';
    g.fillText(`Byte ${h2(b)} (${NOME[tipo]}) = ${b.toString(2).padStart(8, '0')} · no fio vai do bit 0 para o bit 7 · 9,17 ms`, mE, 8);
    g.textAlign = 'right'; g.fillStyle = '#3ecf8e'; g.fillText('1 = 1200 Hz', W - mD - 92, 8); g.fillStyle = '#4aa8ff'; g.fillText('0 = 2200 Hz', W - mD, 8);
  }

  // --------------------------------------------------------------------------
  //  Bytes do quadro e explicação
  // --------------------------------------------------------------------------
  function quadroHtml(bytes, seg, lado, titulo) {
    if (!bytes) return `<div class="qlin"><span class="qtit">${titulo}</span><span class="qvazio">nenhum byte</span></div>`;
    let o = `<div class="qlin"><span class="qtit">${titulo}</span>`, i = 0;
    for (const [t, q] of seg) {
      if (t === 'pre') { o += `<button class="qb ${st.lado === lado && st.i < q ? 'sel' : ''}" data-l="${lado}" data-i="0" style="--c:${COR.pre}" title="Preâmbulo: ${q} bytes FF para o receptor sincronizar">FF ×${q}</button>`; i += q; continue; }
      for (let k = 0; k < q; k++, i++) o += `<button class="qb ${st.lado === lado && st.i === i ? 'sel' : ''}" data-l="${lado}" data-i="${i}" style="--c:${COR[t]}" title="${NOME[t]}">${h2(bytes[i])}</button>`;
    }
    return o + '</div>';
  }

  function desenhar(forcar) {
    const log = E.hart.log, vazio = $('oscVazio'), corpo = $('oscCorpo');
    if (!log.length) { vazio.hidden = false; corpo.hidden = true; return; }
    vazio.hidden = true; corpo.hidden = false;
    if (st.seguir || !log.some((x) => x.n === st.sel)) {
      const ult = log[log.length - 1];
      if (st.sel !== ult.n) { st.sel = ult.n; st.lado = 'req'; st.i = ult.segReq[0][1] + ult.segReq[1][1] + ult.segReq[2][1]; }   // começa no byte do comando
    }
    const t = transacao();
    const chave = [t.n, st.lado, st.i, E.tr.mA.toFixed(2), log.map((x) => x.n).join(), $('oscTela').clientWidth].join('|');
    if (chave === st.chave && !forcar) return; st.chave = chave;

    $('oscLista').innerHTML = log.slice(-7).map((x) => `<button data-n="${x.n}" class="${x.n === t.n ? 'on' : ''}" title="${x.nome}">Cmd ${x.cmd}${x.resp ? (x.codigo ? ' ✗' : '') : ' ∅'}</button>`).join('');
    $('oscNome').innerHTML = `<b>Comando ${t.cmd} — ${t.nome}</b>${t.erro ? ` · <span style="color:var(--vermelho)">${t.erro}</span>` : ''}`;
    $('oscQuadros').innerHTML = quadroHtml(t.req, t.segReq, 'req', 'Pergunta →') + quadroHtml(t.resp, t.segResp, 'resp', '← Resposta');
    const li = (a) => a.map((x) => `<li>${x}</li>`).join('');
    $('oscDec').innerHTML = `<div><b>O que a pergunta leva</b><ul>${li(t.decReq)}</ul></div><div><b>O que a resposta traz</b><ul>${li(t.decResp)}</ul></div>`;
    $('oscInfo').textContent = `Média = ${n(E.tr.mA, 3)} mA (é o que o cartão do CLP lê) · sinal de ±0,5 mA × ${E.laco.r} Ω = ±${n(0.5 * E.laco.r, 0)} mV na carga`;
    telaInteira(t); telaByte(t);
  }

  function iniciar() {
    $('oscLista').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; st.sel = +b.dataset.n; st.seguir = false; $('oscSeguir').checked = false; const t = transacao(); st.lado = 'req'; st.i = t.segReq[0][1] + t.segReq[1][1] + t.segReq[2][1]; desenhar(true); });
    $('oscQuadros').addEventListener('click', (ev) => { const b = ev.target.closest('.qb'); if (!b) return; st.lado = b.dataset.l; st.i = +b.dataset.i; st.seguir = false; $('oscSeguir').checked = false; desenhar(true); });
    $('oscSeguir').onchange = (ev) => { st.seguir = ev.target.checked; if (E) desenhar(true); };
    // clique na tela de cima escolhe o byte daquele instante
    $('oscTela').addEventListener('click', (ev) => {
      if (!geo || !E) return; const t = transacao(), r = ev.target.getBoundingClientRect();
      const s = ((ev.clientX - r.left - geo.mE) / geo.w) * geo.total - FOLGA;
      let lado = 'req', i = Math.floor(s / T_BYTE);
      if (s > geo.tReq) { if (!t.resp) return; lado = 'resp'; i = Math.floor((s - geo.tReq - PAUSA) / T_BYTE); }
      const bytes = lado === 'req' ? t.req : t.resp; if (i < 0 || i >= bytes.length) return;
      st.lado = lado; st.i = i; st.seguir = false; $('oscSeguir').checked = false; desenhar(true);
    });
    window.addEventListener('resize', () => E && desenhar(true));
  }

  return { iniciar, atualizar: (e) => { E = e; desenhar(false); } };
})();
