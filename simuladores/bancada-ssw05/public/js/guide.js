/* =====================================================================
   GUIDE.JS — Aba "Como funciona"
   Teoria da soft-starter, gráficos gerados pelo próprio simulador,
   falhas (causa / como simular / como corrigir) e guia de ajuste dos
   trimpots a partir da placa do motor Eberle do kit.
   ===================================================================== */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const K = () => window.KIT, ENG = () => window.SimEngine, U = () => window.EX_UTIL;

  /* ---------------- gráfico SVG simples ---------------- */
  function chart(o) {
    const W = o.w || 640, H = o.h || 260, L = 50, R = o.yR ? 50 : 16, T = 14, B = 34, pw = W - L - R, ph = H - T - B;
    const lg = v => Math.log10(v);
    const X = v => L + (o.x.log ? (lg(v) - lg(o.x.min)) / (lg(o.x.max) - lg(o.x.min)) : (v - o.x.min) / (o.x.max - o.x.min)) * pw;
    const Yf = ax => v => { const a = ax; const f = a.log ? (lg(Math.max(v, a.min)) - lg(a.min)) / (lg(a.max) - lg(a.min)) : (v - a.min) / (a.max - a.min); return T + ph - Math.max(0, Math.min(1, f)) * ph; };
    const YL = Yf(o.yL), YR = o.yR ? Yf(o.yR) : null;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="g-chart" xmlns="http://www.w3.org/2000/svg">`;
    const ticks = (ax, n) => ax.log ? (ax.ticks || [1, 10, 100, 1000]) : Array.from({ length: n + 1 }, (_, k) => ax.min + (ax.max - ax.min) * k / n);
    ticks(o.yL, 5).forEach(v => { const y = YL(v); s += `<line x1="${L}" y1="${y}" x2="${L + pw}" y2="${y}" class="g-grid"/><text x="${L - 6}" y="${y + 4}" class="g-tick" text-anchor="end" fill="${o.yL.color || '#555'}">${fmt(v)}</text>`; });
    if (o.yR) ticks(o.yR, 5).forEach(v => { const y = YR(v); s += `<text x="${L + pw + 6}" y="${y + 4}" class="g-tick" fill="${o.yR.color || '#555'}">${fmt(v)}</text>`; });
    ticks(o.x, o.x.n || 8).forEach(v => { const x = X(v); s += `<line x1="${x}" y1="${T}" x2="${x}" y2="${T + ph}" class="g-grid"/><text x="${x}" y="${T + ph + 15}" class="g-tick" text-anchor="middle">${fmt(v)}</text>`; });
    s += `<rect x="${L}" y="${T}" width="${pw}" height="${ph}" class="g-frame"/>`;
    (o.bands || []).forEach(b => { s += `<rect x="${X(b.x1)}" y="${T}" width="${X(b.x2) - X(b.x1)}" height="${ph}" fill="${b.color}" opacity=".12"/><text x="${(X(b.x1) + X(b.x2)) / 2}" y="${T + 12}" class="g-band" text-anchor="middle">${b.label}</text>`; });
    (o.markers || []).forEach(m => { const x = X(m.x); s += `<line x1="${x}" y1="${T}" x2="${x}" y2="${T + ph}" class="g-mark"/><text x="${x + 4}" y="${T + ph - 6}" class="g-band">${m.label}</text>`; });
    o.series.forEach(se => {
      const Y = se.axis === 'R' ? YR : YL;
      const d = se.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ');
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.width || 2}" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''}/>`;
    });
    s += `<text x="${L + pw / 2}" y="${H - 3}" class="g-axis" text-anchor="middle">${o.x.label}</text>`;
    s += `<text x="12" y="${T + ph / 2}" class="g-axis" text-anchor="middle" transform="rotate(-90 12 ${T + ph / 2})" fill="${o.yL.color || '#333'}">${o.yL.label}</text>`;
    if (o.yR) s += `<text x="${W - 10}" y="${T + ph / 2}" class="g-axis" text-anchor="middle" transform="rotate(90 ${W - 10} ${T + ph / 2})" fill="${o.yR.color || '#333'}">${o.yR.label}</text>`;
    s += '</svg>';
    s += `<div class="g-legend">${o.series.filter(x => x.label).map(x => `<span><i style="background:${x.color}"></i>${x.label}</span>`).join('')}</div>`;
    return s;
  }
  function fmt(v) { const a = Math.abs(v); return a >= 100 || Number.isInteger(v) ? String(Math.round(v)) : a >= 10 ? v.toFixed(0) : v.toFixed(1).replace('.', ','); }

  /* ---------------- simulações (sandbox) ---------------- */
  function wireUp(e, rede, dol) {
    const ex = window.EXERCICIOS.find(x => x.id === 'ex02');
    U().diagramaPara(ex, rede).links.forEach(l => {
      let a = l.a.split('@')[0], b = l.b.split('@')[0];
      if (dol) { const map = { 'SSW.2T1': 'FONTE.L1a', 'SSW.4T2': 'FONTE.L2a', 'SSW.6T3': 'FONTE.L3a' }; if (map[a]) a = map[a]; if (map[b]) b = map[b]; if (/^SSW\.[135]L|^SSW\.A|^SSW\.D|^SEL1/.test(a + ' ' + b)) return; }
      e.addWire(a, b);
    });
  }
  function simSoft(rede, trims, tOn, tOff, tEnd) {
    const e = new (ENG().Engine)(K(), { rede }); wireUp(e, rede, false);
    Object.entries(trims).forEach(([k, v]) => e.setTrim(k, v));
    e.setBench({ chaveGeral: true });
    const out = []; let ev = [];
    e.on(x => { if (['ssw_start', 'ssw_bypass', 'ssw_decel', 'ssw_stop'].includes(x.type)) ev.push({ t: x.t, type: x.type }); });
    while (e.t < tEnd) {
      if (e.t >= tOn && e.t < tOn + 0.06) e.setAct('SEL1', true);
      if (tOff && e.t >= tOff && e.t < tOff + 0.06) e.setAct('SEL1', false);
      e.step(0.02);
      out.push({ t: e.t, I: e.motor.Iline, V: e.motor.Vratio * 100, n: e.motor.n, op: e.ssw.relayOp ? 1 : 0, full: e.ssw.relayFull ? 1 : 0, Te: e.motor.Te });
    }
    return { out, ev };
  }
  function simDOL(rede, tEnd) {
    const e = new (ENG().Engine)(K(), { rede }); wireUp(e, rede, true);
    const out = []; e.step(0.02); e.setBench({ chaveGeral: true });
    while (e.t < tEnd) { e.step(0.02); out.push({ t: e.t, I: e.motor.Iline, n: e.motor.n }); }
    return out;
  }

  /* ---------------- conteúdo ---------------- */
  function render() {
    const box = $('#guide'); if (!box) return;
    const rede = window.APP_API ? window.APP_API.rede() : '380/220';
    const R = ENG().REDES[rede], tk = s => U().tk(s, rede);
    const is220 = rede === '220/127', Inom = is220 ? 2.70 : 1.55, mc = Inom / 3, Ip = Inom * 5;
    const f2 = v => v.toFixed(2).replace('.', ',');

    // simulações
    const soft = simSoft(rede, { current: +mc.toFixed(2), accel: 5, pedestal: 0.30, decel: 5 }, 1, 12, 19);
    const dol = simDOL(rede, 6);
    const tBy = (soft.ev.find(x => x.type === 'ssw_bypass') || { t: 6 }).t;
    const pkSoft = Math.max(...soft.out.filter(p => p.t < tBy + 0.5).map(p => p.I)), pkDol = Math.max(...dol.map(p => p.I));
    const soft2 = simSoft(rede, { current: +mc.toFixed(2), accel: 2, pedestal: 0.30, decel: 0 }, 0.5, 0, 6);
    const soft3 = simSoft(rede, { current: +mc.toFixed(2), accel: 12, pedestal: 0.30, decel: 0 }, 0.5, 0, 15);
    const pk = sim => Math.max(...sim.out.map(p => p.I));

    // curva torque × rotação (Kloss com os parâmetros do modelo)
    const Mo = ENG().MOTOR, Tmax = Mo.TmaxRel * Mo.Tn, tq = [];
    [1, 0.7, 0.5, 0.3].forEach(vr => { const pts = []; for (let n = 0; n <= 1795; n += 15) { const s = (1800 - n) / 1800; pts.push([n, 2 * Tmax / (s / Mo.sk + Mo.sk / s) * vr * vr]); } tq.push(pts); });
    const loadPts = []; for (let n = 0; n <= 1800; n += 30) loadPts.push([n, 0.15 + 0.85 * Mo.Tn * Math.pow(n / 1675, 2)]);

    // forma de onda com controle de fase
    const wave = a => { const pts = [], ref = []; for (let d = 0; d <= 360; d += 2) { const v = Math.sin(d * Math.PI / 180); ref.push([d, v]); const cond = ((d % 180) >= a); pts.push([d, cond ? v : 0]); } return { pts, ref }; };
    const vrms = a => Math.sqrt(1 - a / 180 + Math.sin(2 * a * Math.PI / 180) / (2 * Math.PI)) * 100;

    // curva de sobrecarga classe 10 (modelo)
    const ol = []; for (let x = 1.12; x <= 8; x *= 1.04) ol.push([x * 100, -ENG().SSW.tauMotor * Math.log(1 - 1 / (x * x))]);

    const sec = (id, t, h) => `<section class="gd-sec" id="gd-${id}"><h2>${t}</h2>${h}</section>`;
    let h = `<div class="gd-top"><h1>Soft-starter WEG SSW-05 — como funciona</h1>
      <p class="muted">Gráficos calculados pelo próprio simulador para a <b>rede ${R.Vff} V</b> (motor em ${tk('{FECH}')}, Motor Current ${tk('{MC}')}). Troque a rede no painel "Bancada" e eles são recalculados.</p>
      <nav class="gd-nav">${[['oque', 'O que é'], ['tiristor', 'Tiristores e ângulo de disparo'], ['torque', 'Tensão × torque'], ['partida', 'Sequência da partida'], ['compara', 'Partida direta × soft'], ['reles', 'Relés de saída'], ['trimpots', 'Ajuste dos trimpots'], ['dips', 'Dip-switches'], ['falhas', 'Falhas e como simular'], ['sobrecarga', 'Curva de sobrecarga']].map(([a, b]) => `<a href="#gd-${a}">${b}</a>`).join('')}</nav></div>`;

    h += sec('oque', '1. O que é e por que usar', `
      <p>Na <b>partida direta</b> o motor recebe 100 % da tensão de uma vez: a corrente salta para <b>Ip/In = 5,0</b> vezes a nominal (placa do motor) — ${f2(Ip)} A neste kit — e o torque de partida dá um tranco na mecânica. A <b>soft-starter</b> aplica a tensão aos poucos: começa num valor reduzido (<i>pedestal</i>) e sobe em rampa até 100 %. Como a corrente de partida é proporcional à tensão e o torque ao quadrado da tensão, a partida fica mais suave para a rede e para a máquina.</p>
      <p>Ela <b>não muda a frequência</b> (não é inversor): o motor sempre tende à rotação de placa (1675 rpm). Por isso serve para partir e parar, não para controlar velocidade.</p>
      <div class="gd-cards"><div><b>Partida direta</b><br>corrente de pico ≈ ${f2(pkDol)} A (simulada)</div><div><b>SSW-05 (pedestal 30 %, 5 s)</b><br>corrente de pico ≈ ${f2(pkSoft)} A (simulada)</div><div><b>Redução</b><br>${Math.round((1 - pkSoft / pkDol) * 100)} % menos corrente de pico</div></div>`);

    h += sec('tiristor', '2. Tiristores (SCR) e ângulo de disparo', `
      <p>Em cada fase há <b>dois tiristores em antiparalelo</b> (um conduz o semiciclo positivo e o outro o negativo — é o símbolo desenhado entre 1/L1 e 2/T1 no módulo). O tiristor só começa a conduzir quando recebe um pulso no gatilho e para sozinho quando a corrente passa por zero. Atrasando o disparo em cada semiciclo (ângulo α) a soft corta um pedaço da senoide e reduz a <b>tensão eficaz</b> no motor.</p>
      <div class="gd-row"><div>${chart({ w: 320, h: 200, x: { min: 0, max: 360, n: 4, label: 'ângulo (graus)' }, yL: { min: -1.1, max: 1.1, label: 'tensão (pu)' }, series: [{ pts: wave(60).ref, color: '#b9bec4', dash: '4 3', width: 1.2 }, { pts: wave(60).pts, color: '#1f6fd1', width: 2.2, label: `α = 60° → ${vrms(60).toFixed(0)} % eficaz` }] })}</div>
      <div>${chart({ w: 320, h: 200, x: { min: 0, max: 360, n: 4, label: 'ângulo (graus)' }, yL: { min: -1.1, max: 1.1, label: 'tensão (pu)' }, series: [{ pts: wave(120).ref, color: '#b9bec4', dash: '4 3', width: 1.2 }, { pts: wave(120).pts, color: '#d1531f', width: 2.2, label: `α = 120° → ${vrms(120).toFixed(0)} % eficaz` }] })}</div></div>
      <p>Durante a rampa o ângulo vai diminuindo até α ≈ 0 (senoide inteira). Aí a SSW-05 fecha os <b>relés de by-pass internos</b>: a corrente passa a circular por contatos e os tiristores esfriam. É por isso que o LED RUN e o relé "Tensão plena" (14/23-24) só atuam no fim da rampa.</p>
      <p class="muted">Simplificação do simulador: a tensão no motor é representada pelo seu valor eficaz (% da nominal); as harmônicas do corte de fase não são modeladas.</p>`);

    h += sec('torque', '3. Tensão reduzida = torque reduzido (T ∝ V²)', `
      ${chart({ w: 660, h: 280, x: { min: 0, max: 1800, n: 9, label: 'rotação (rpm)' }, yL: { min: 0, max: 10, label: 'torque (N·m)' }, series: [
        { pts: tq[0], color: '#1f6fd1', label: '100 % da tensão' }, { pts: tq[1], color: '#2ea36b', label: '70 %' }, { pts: tq[2], color: '#d39b1f', label: '50 %' }, { pts: tq[3], color: '#d1531f', label: '30 % (pedestal)' },
        { pts: loadPts, color: '#555', dash: '6 4', label: 'carga tipo ventilador (exemplo)' }] })}
      <p>Com 30 % da tensão o torque cai para 0,3² = <b>9 %</b> do torque de partida direta. O motor só acelera onde a curva do motor fica <b>acima</b> da curva da carga. Se o pedestal for baixo demais para a carga, o motor não gira no início da rampa (aquece à toa); se for alto demais, a partida volta a ser brusca. Torque nominal do motor do kit: 550 W ÷ (1675 rpm × 2π/60) = <b>3,14 N·m</b>.</p>`);

    const tOn = 1;
    h += sec('partida', '4. Sequência de uma partida e parada', `
      ${chart({ w: 680, h: 300, x: { min: 0, max: 19, n: 19, label: 'tempo (s)' }, yL: { min: 0, max: Math.max(3, Math.ceil(pkSoft * 1.2)), label: 'corrente de linha (A)', color: '#d1531f' }, yR: { min: 0, max: 110, label: 'tensão (%) · rotação (% de 1800 rpm)', color: '#1f6fd1' },
        bands: [{ x1: tOn, x2: tBy, color: '#d39b1f', label: 'rampa de aceleração' }, { x1: tBy, x2: 12, color: '#2ea36b', label: 'by-pass (tensão plena)' }, { x1: 12, x2: 17, color: '#7b5cd6', label: 'rampa de desaceleração' }],
        markers: [{ x: tOn, label: 'D1 liga' }, { x: 12, label: 'D1 desliga' }],
        series: [{ pts: soft.out.map(p => [p.t, p.I]), color: '#d1531f', width: 2.4, label: 'corrente (A)' }, { pts: soft.out.map(p => [p.t, p.V]), color: '#1f6fd1', axis: 'R', label: 'tensão no motor (%)' }, { pts: soft.out.map(p => [p.t, p.n / 18]), color: '#2ea36b', axis: 'R', label: 'rotação (%)' }] })}
      <ol class="gd-steps"><li><b>D1 recebe 220 Vca</b> (comando aciona): a tensão salta para o <b>pedestal</b> (30 %) e o relé Operação (13-14/23) fecha.</li>
      <li><b>Rampa de aceleração</b>: a tensão sobe linearmente até 100 % no tempo do trimpot Accel Time. A corrente tem um pico enquanto o motor acelera e cai quando ele se aproxima da rotação nominal.</li>
      <li><b>By-pass</b>: no fim da rampa a SSW-05 verifica a corrente (proteção STALL) e fecha os relés internos. LED RUN acende, relé Tensão plena (14/23-24) fecha.</li>
      <li><b>Regime</b>: o motor gira a ~${Math.round(soft.out.find(p => p.t > 11).n)} rpm (sem carga a corrente fica perto da corrente de magnetização, ${f2(soft.out.find(p => p.t > 11).I)} A).</li>
      <li><b>D1 perde a tensão</b>: com Decel Time ajustado a chave reabre o by-pass e reduz a tensão em rampa; o relé Operação só abre no fim dessa rampa. Com Decel OFF o motor para por inércia.</li></ol>
      <p class="gd-read"><b>Repare no gráfico:</b> durante a rampa de desaceleração a rotação quase não cai — o motor do kit está em vazio e, mesmo com pouca tensão, mantém a rotação. Só quando a SSW-05 corta a tensão (fim da rampa) ele para por inércia. Em uma <b>bomba</b> a carga freia o motor junto com a tensão, e é aí que a rampa evita o golpe de aríete. Teste no simulador: Decel 5 s com freio virtual em 80 %.</p>`);

    h += sec('compara', '5. Partida direta × soft-starter (corrente)', `
      ${chart({ w: 680, h: 280, x: { min: 0, max: 8, n: 8, label: 'tempo após o comando (s)' }, yL: { min: 0, max: Math.ceil(pkDol * 1.15), label: 'corrente de linha (A)' }, series: [
        { pts: dol.map(p => [p.t - 0.02, p.I]).filter(p => p[0] <= 8), color: '#c0392b', width: 2.4, label: `partida direta (pico ${f2(pkDol)} A)` },
        { pts: soft2.out.map(p => [p.t - 0.5, p.I]).filter(p => p[0] >= 0), color: '#d39b1f', label: `soft, Accel 2 s (pico ${f2(pk(soft2))} A)` },
        { pts: soft.out.map(p => [p.t - tOn, p.I]).filter(p => p[0] >= 0 && p[0] <= 8), color: '#1f6fd1', label: `soft, Accel 5 s (pico ${f2(pkSoft)} A)` },
        { pts: soft3.out.map(p => [p.t - 0.5, p.I]).filter(p => p[0] >= 0 && p[0] <= 8), color: '#2ea36b', label: `soft, Accel 12 s (pico ${f2(pk(soft3))} A)` }] })}
      <p class="gd-read"><b>Faça ao vivo:</b> exercício 8 (partida direta com o contator KM1) → no gráfico da partida clique em <b>"Fixar curva"</b> → monte a partida com a SSW-05 (exercício 2) e dê a partida: a curva da partida direta aparece tracejada, alinhada com a nova partida, e os dois picos ficam marcados.</p>
      <p>Quanto mais longa a rampa, menor o pico — mas a partida demora mais e os tiristores ficam mais tempo conduzindo (aquecem). Com o disco leve do kit o motor acelera rápido; numa carga com muita inércia a diferença é muito maior.</p>`);

    h += sec('reles', '6. Relés de saída (item 13 do manual)', `
      ${chart({ w: 680, h: 170, x: { min: 0, max: 19, n: 19, label: 'tempo (s)' }, yL: { min: -0.2, max: 2.6, label: 'estado' }, series: [
        { pts: soft.out.map(p => [p.t, p.op * 0.9 + 1.4]), color: '#d1531f', width: 2.6, label: 'Operação 13-14/23 (alto = fechado)' },
        { pts: soft.out.map(p => [p.t, p.full * 0.9]), color: '#2ea36b', width: 2.6, label: 'Tensão plena 14/23-24' }] })}
      <p><b>Operação (13-14/23)</b> fecha no comando de aciona e só abre no fim da desaceleração. <b>Tensão plena (14/23-24)</b> fecha quando o by-pass fecha e abre no comando de desaciona. Usos típicos: selo (item 11.3), sinalização (exercício 3), liberar outra máquina só depois da partida.</p>`);

    // trimpots
    const pedLoad = L => Math.min(80, Math.max(30, Math.ceil(Math.sqrt(L / 1.54) * 100 / 5) * 5));
    h += sec('trimpots', '7. Como ajustar cada trimpot para o motor do kit', `
      <div class="gd-row"><div class="gd-plate"><img src="${window.COMPONENTES.imgSrc('motor-placa.jpg')}" alt="Placa do motor"><p class="muted">Placa: Eberle URL71B4 Premium IR3</p></div>
      <div><table class="gd-tab"><tr><th colspan="2">Dados de placa usados no ajuste</th></tr>
        <tr><td>Potência</td><td>3/4 cv (0,55 kW), 4 polos, 60 Hz, 1675 rpm</td></tr><tr><td>Tensões</td><td>220 V Δ / 380 V Y</td></tr>
        <tr><td>Corrente nominal</td><td>2,70 A (220 V) / 1,55 A (380 V)</td></tr><tr><td>Ip/In</td><td>5,0 → partida direta ${f2(Ip)} A nesta rede</td></tr>
        <tr><td>Fator de serviço</td><td>1,25 (não usar para aumentar o ajuste)</td></tr><tr><td>Rendimento / cos φ</td><td>79 % / 0,68</td></tr>
        <tr><td>Regime / isolação / IP</td><td>S1 / F / IP55</td></tr><tr><td>Torque nominal</td><td>3,14 N·m (calculado)</td></tr></table></div></div>
      <p class="gd-read"><b>Como ler o trimpot no simulador:</b> o valor é a <b>marca preta triangular</b> na borda do parafuso; a cruz cinza é só a fenda. O valor exato aparece no painel "SSW-05" (linha Ajustes), na barra de dicas ao passar o mouse e ao girar. Duplo clique permite digitar o valor.</p>
      <div class="gd-trims">
        <div class="gd-trim"><h3>MOTOR CURRENT (30 … 100 %)</h3><p><b>O ajuste mais importante.</b> Diz à SSW-05 qual é a corrente nominal do motor; todas as proteções do motor são calculadas a partir dele (item 12.4).</p>
          <p class="gd-calc">Rede 380 V (estrela): 1,55 A ÷ 3 A = 0,52 → <b>52 %</b><br>Rede 220 V (triângulo): 2,70 A ÷ 3 A = 0,90 → <b>90 %</b></p>
          <p>Com o ajuste certo nesta rede (${tk('{MC}')} = ${f2(mc * 3)} A): OVERCURRENT atua acima de <b>${f2(9 * mc)} A</b>, STALL acima de <b>${f2(6 * mc)} A</b> e a sobrecarga usa ${f2(mc * 3)} A como 100 %. Não use o fator de serviço (1,25) nem "folga": ajuste maior que a corrente de placa deixa o motor desprotegido.</p>
          ${is220 ? '<p class="gd-warn">Na rede 220 V o ajuste correto (90 %) faz o limite de OVERCURRENT (8,1 A) passar dos 6 A em que a SSW-05.3 se autoprotege: com eixo travado aparece a falha interna 5, não OVERCURRENT. Para demonstrar OVERCURRENT use a rede 380 V.</p>' : ''}</div>
        <div class="gd-trim"><h3>PEDESTAL VOLTAGE (30 … 80 %)</h3><p>Tensão aplicada no instante do comando. Regra do manual (12.1): o <b>menor valor em que o motor já começa a girar</b> assim que recebe o comando.</p>
          <p class="gd-calc">Kit sem carga (só o disco): <b>30 %</b><br>Com carga no eixo (freio virtual): pedestal ≥ √(carga ÷ 1,54) → 50 % de carga ≈ <b>${pedLoad(0.5)} %</b>, 100 % de carga ≈ <b>${pedLoad(1)} %</b></p>
          <p>Corrente no primeiro instante ≈ pedestal × corrente de partida direta: com 30 % ≈ ${f2(0.3 * pkDol)} A. Pedestal alto = tranco e corrente alta; pedestal baixo com carga = motor parado no início da rampa, aquecendo. Teste: aumente de 5 em 5 % até o disco começar a girar logo no comando.</p></div>
        <div class="gd-trim"><h3>ACCEL TIME (1 … 20 s)</h3><p>Duração da rampa de tensão. Ajuste o necessário para o motor chegar à rotação nominal (12.2) — no gráfico ao vivo a rotação deve chegar perto de 100 % antes do by-pass.</p>
          <p class="gd-calc">Kit (disco leve): <b>3 a 5 s</b> — bom para visualizar a rampa no gráfico<br>Cargas de maior inércia: 5 a 15 s</p>
          <p>Limites: a SSW-05 suporta 3 × In por 10 s e no máximo <b>4 partidas por hora</b> (1 a cada 15 min). Se o motor ainda estiver lento no fim da rampa, a corrente na transição dispara STALL; se a rampa for longa demais com corrente alta, os tiristores aquecem (falha interna 6).</p></div>
        <div class="gd-trim"><h3>DECEL TIME (OFF … 20 s)</h3><p>Rampa de redução de tensão na parada. Uso indicado pelo manual (12.3): <b>bombas</b>, para amenizar o golpe de aríete.</p>
          <p class="gd-calc">Kit (disco/ventilador): <b>OFF</b> — o motor para por inércia<br>Para estudar a rampa e o relé Operação: 5 s</p>
          <p>Atenção no exercício 5 (selo pelo relé Operação): com desaceleração ajustada o relé continua fechado durante a rampa e, se S0 for solto antes do fim, o selo re-energiza D1 e o motor volta a acelerar. Por isso lá o ajuste é OFF.</p></div></div>
      <table class="gd-tab gd-resumo"><tr><th>Trimpot</th><th>Rede 380 V (estrela)</th><th>Rede 220 V (triângulo)</th></tr>
        <tr><td>Motor Current</td><td><b>52 %</b></td><td><b>90 %</b></td></tr><tr><td>Pedestal Voltage</td><td>30 % (sem carga)</td><td>30 % (sem carga)</td></tr>
        <tr><td>Accel Time</td><td>3 – 5 s</td><td>3 – 5 s</td></tr><tr><td>Decel Time</td><td>OFF</td><td>OFF</td></tr></table>`);

    h += sec('dips', '8. Dip-switches', `<table class="gd-tab"><tr><th>Chave</th><th>Função</th><th>Recomendado</th></tr>
      <tr><td>1</td><td>Overcurrent (sobrecorrente em regime)</td><td>ON</td></tr><tr><td>2</td><td>Phase loss (falta de fase / subcorrente)</td><td>ON</td></tr>
      <tr><td>3</td><td>Phase seq (sequência de fase)</td><td>ON (OFF só se o sentido de rotação não importar)</td></tr><tr><td>4</td><td>Stall (rotor bloqueado)</td><td>ON</td></tr>
      <tr><td>5</td><td>Overload (sobrecarga eletrônica classe 10) — desligar zera a imagem térmica</td><td>ON</td></tr><tr><td>6</td><td>Reset MAN (botão ou D2) / AUTO (automático)</td><td>MAN em bancada</td></tr></table>`);

    const F = [
      ['OVERCURRENT', 'LED OVERCURRENT', 'Em regime (by-pass fechado), corrente > 3 × ajustada por mais de 1 s.', 'Rede 380 V, Motor Current 52 %: parta sem carga, espere o RUN e leve o freio virtual a 300 %. Atua em ~1,3 s.', 'Reduzir a carga; verificar travamento mecânico; reset.'],
      ['PHASE LOSS', 'LED PHASE LOSS', 'Falta de fase na entrada ou na saída por 1 s, ou corrente < 30 % da ajustada.', 'Retire o cabo 6/T3 (ou 5/L3) e dê a partida: atua em ~1 s.', 'Conferir cabos e fusíveis; reapertar; reset.'],
      ['PHASE SEQ', 'LED PHASE SEQ', 'Sequência de fase R-S-T invertida na entrada.', 'Troque os cabos de 1/L1 e 3/L2 e ligue a bancada. O reset não funciona enquanto a sequência estiver errada.', 'Inverter duas fases na entrada. Não há reset automático.'],
      ['STALL', 'LED STALL', 'No fim da rampa (antes do by-pass) a corrente é ≥ 2 × ajustada: o motor não acelerou.', 'Freio virtual 300 % ANTES de dar a partida.', 'Reduzir carga, aumentar pedestal/tempo de rampa; reset.'],
      ['OVERLOAD', 'LED OVERLOAD', 'Imagem térmica do motor (classe 10) excedida.', `Com o motor em regime, freio virtual ${tk('{LOADOVL}')} e tempo ×5. Desarma em ~25–40 s.`, 'Esperar esfriar (reset é recusado com imagem alta); reduzir carga.'],
      ['FALHA INTERNA 1', 'FAULT pisca 1×', 'Frequência da rede fora de ±10 %.', 'Painel de instrumentos → Injetar falha → Frequência.', 'Verificar a rede/gerador.'],
      ['FALHA INTERNA 2', 'FAULT pisca 2×', 'Subtensão na eletrônica (A1-A2 abaixo de 80 Vca).', 'Painel de instrumentos → Injetar falha → Subtensão A1-A2.', 'Verificar alimentação de A1-A2.'],
      ['FALHA INTERNA 3', 'FAULT pisca 3×', 'Contato do relé de by-pass interno não fechou.', 'Injetar falha → By-pass aberto (com o motor em regime).', 'Assistência técnica.'],
      ['FALHA INTERNA 4', 'FAULT pisca 4×', 'Sobrecorrente antes do by-pass: ≥ 2 × In da chave (6 A).', 'Dip 4 (Stall) em OFF e freio virtual 300 % antes da partida: no fim da rampa a corrente passa de 6 A.', 'Religar o dip Stall; reduzir a carga.'],
      ['FALHA INTERNA 5', 'FAULT pisca 5×', 'Em regime, corrente > 2 × In da chave (6 A) por 1 s.', 'Motor Current em 100 % (ou rede 220 V) e freio 300 % com o motor em regime.', 'Ajustar Motor Current corretamente; reduzir a carga.'],
      ['FALHA INTERNA 6', 'FAULT pisca 6×', 'Sobrecarga dos tiristores durante as rampas.', 'Rede 220 V, Accel Time 20 s e freio virtual 150 % antes da partida: atua em ~17 s, ainda na rampa.', 'Reduzir tempo de rampa ou carga; respeitar 4 partidas/hora.'],
      ['Desarme do disjuntor', 'Bancada', 'Curto entre fases, fase-neutro ou rede CA na fonte CC.', 'Ligue L1 em L2, ou 24 Vcc numa fase.', 'Desfazer o curto e rearmar.'],
      ['Desarme do DR', 'Bancada', 'Fase ou neutro ligado ao PE.', 'Ligue L1 no PE.', 'Desfazer e rearmar.']
    ];
    h += sec('falhas', '9. Proteções e falhas — causa, como simular, como corrigir', `<table class="gd-tab gd-falhas"><tr><th>Falha</th><th>Sinal</th><th>Causa (manual, item 14)</th><th>Como provocar no simulador</th><th>Correção</th></tr>
      ${F.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('')}</table>
      <p><b>Reset</b> (item 16): botão RESET, pulso ≥ 0,5 s em D2, ou desligar/religar A1-A2. Nunca resetar com o motor em tensão plena — os relés de by-pass abrem sob carga. Reset AUTO (dip 6): 15 min para a maioria das falhas; sequência de fase nunca reseta sozinha.</p>`);

    h += sec('sobrecarga', '10. Curva de sobrecarga eletrônica (classe 10)', `
      ${chart({ w: 660, h: 280, x: { min: 100, max: 800, n: 7, label: 'corrente (% da ajustada em Motor Current)' }, yL: { min: 1, max: 10000, log: true, ticks: [1, 10, 100, 1000, 10000], label: 'tempo de atuação (s)' }, series: [{ pts: ol, color: '#c0392b', width: 2.4, label: 'partida a frio (modelo do simulador)' }] })}
      <p>A SSW-05 simula o aquecimento do motor (imagem térmica) com a corrente eficaz. A 200 % da corrente ajustada desarma em ~40 s, a 400 % em ~10 s (compare com a figura 15.1 do manual). A imagem é <b>guardada</b> sem alimentação e só é zerada desabilitando o dip 5 — por isso desligar e religar não "esfria" o motor.</p>`);
    box.innerHTML = h;
    box.querySelectorAll('.gd-nav a').forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); const t = box.querySelector(a.getAttribute('href')); const sc = document.getElementById('guide-scroll'); if (t && sc) sc.scrollTo({ top: t.offsetTop - box.querySelector('.gd-top').offsetHeight - 8, behavior: 'smooth' }); }));
  }

  window.Guide = { render };
})();
