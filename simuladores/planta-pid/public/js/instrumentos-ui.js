// Planta piloto de controle PID — aba INSTRUMENTOS: cada instrumento com a interface de configuração do equipamento real.
//   Smar LD301 / TT301 / FY301 : visor de cristal líquido, chave magnética (furos Z e S) e a tela do configurador
//   VEGASON 61                 : módulo de visualização e configuração (4 teclas), o mesmo do simulador "Sensor ultrassônico VEGA"
//   TR66 + TMT182              : código de pedido do sensor e os parâmetros HART do transmissor de cabeçote
//   Promag 10, VEGASWING 61, SI5000, KP 81 e EPack: os elementos de ajuste de cada aparelho (o núcleo descreve; aqui só se desenha)
// Nada é calculado aqui: a tela mostra o retrato do núcleo (R.inst) e manda comandos (/api/cmd).
import { criarModulo } from './modulo-ajuste.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LISTA = [
  ['PT', 'PT-01', 'Smar LD301', 'Pressão de recalque'], ['LT1', 'LT-01', 'VEGASON 61', 'Nível do TQ-02 por ultrassom'], ['LT2', 'LT-02', 'Smar LD301', 'Nível do TQ-02 pelo fundo'],
  ['TT', 'TT-01', 'TR66 + TMT182', 'Temperatura na saída do aquecedor'], ['TT2', 'TT-02', 'Smar TT301', 'Temperatura do reservatório'], ['FY', 'FY-01', 'Smar FY301', 'Posicionador da válvula FV-01'], ['FIT', 'FIT-01', 'Promag W 10', 'Vazão de recalque'],
  ['LSH', 'LSH-01', 'VEGASWING 61', 'Nível alto do TQ-02'], ['LSL', 'LSL-01', 'VEGASWING 61', 'Nível baixo do TQ-02'], ['FSL', 'FSL-01', 'ifm SI5000', 'Vazão mínima no aquecedor'],
  ['TSHH', 'TSHH-01', 'Danfoss KP 81', 'Termostato de segurança'], ['TY', 'TY-01', 'Eurotherm EPack', 'Potência do aquecedor'], ['SC', 'SC-01', 'WEG CFW500', 'Inversor da bomba B-01'],
];

export function criarAbaInstrumentos({ sec, cmd, aviso, br, num, h, estado, irParaAba, guarda, aoEscolher = () => {} }) {
  const R = () => estado(), I = () => R().inst;
  let sel = guarda.le('inst', 'LT1'), montado = '', htmlLcd = '';
  sec.append(h(`<div><div class="cartao"><h3>Comissionamento dos instrumentos</h3>
      <p class="nota">Cada instrumento aqui é um equipamento de verdade, com os ajustes dele (os que já têm simulador no HUB usam o mesmo modelo e os mesmos menus). O controlador e o CLP só recebem os 4 a 20 mA: instrumento mal configurado dá medição errada.</p>
      <div class="inst-chips" id="instChips"></div>
      <div class="linha" style="margin-top:8px"><button id="instVer" class="pri" title="Leva a câmera até o instrumento escolhido">Ver no 3D</button><label class="cresce"><input type="checkbox" id="instSegue"> A câmera vai até o instrumento escolhido</label></div>
      <div class="linha"><button id="instZero" title="Todos os instrumentos voltam à configuração de fábrica e o inversor ao padrão de fábrica: a planta fica como chegou da montagem">Comissionar do zero</button><button id="instPronto" title="Aplica a configuração de projeto em todos">Deixar tudo pronto</button></div>
    </div><div id="instPainel"></div></div>`));
  const chips = sec.querySelector('#instChips'), painel = sec.querySelector('#instPainel');
  for (const [k, tag, tipo] of LISTA) { const b = h(`<button data-i="${k}" title="${tipo}"><i></i><b>${tag}</b><span>${tipo}</span></button>`); b.onclick = () => escolher(k); chips.append(b); }
  { const z = sec.querySelector('#instZero'); let arm = 0; z.onclick = async () => { if (Date.now() - arm > 4000) { arm = Date.now(); z.textContent = 'Confirmar: tudo de fábrica?'; setTimeout(() => { z.textContent = 'Comissionar do zero'; }, 4000); return; } arm = 0; z.textContent = 'Comissionar do zero'; const r = await cmd({ t: 'comissionar', v: 'fabrica' }); if (r.ok) aviso('Tudo de fábrica: comece pelo LT-01 e siga a lista. As missões 9 a 15 conferem cada instrumento.', 'ok'); }; }
  sec.querySelector('#instPronto').onclick = () => cmd({ t: 'comissionar', v: 'pronto' }).then((r) => r.ok && aviso('Instrumentos e inversor com a configuração de projeto.', 'ok'));
  const segue = sec.querySelector('#instSegue'); segue.checked = guarda.le('segue3d', true); segue.onchange = () => { guarda.poe('segue3d', segue.checked); if (segue.checked) aoEscolher(sel); }; sec.querySelector('#instVer').onclick = () => aoEscolher(sel);
  function escolher(k, foca = true) { sel = k; guarda.poe('inst', k); montado = ''; pintar(); if (foca && segue.checked) aoEscolher(k); }

  // ---------------------------------------------------------------- VEGASON 61: módulo de ajuste (máquina de estados do simulador original)
  const modulo = criarModulo({ estado: () => I().vega, enviar: async (c) => { const r = await cmd({ t: 'vega', c }, true); if (r && r.ok) { const v = I().vega; if (c.tipo === 'param' && c.id in v.par) v.par[c.id] = r.v; if (c.tipo === 'tag') v.tag = r.v; } return r; } });
  function lcdVega() {
    const E = I().vega, T = modulo.tela(), lcd = painel.querySelector('#plLcd'); if (!lcd) return;
    lcd.classList.toggle('luz', !!T.luz); lcd.classList.toggle('apagado', !!T.apagado);
    let t = `<div class="lcd-topo"><span>${esc(T.titulo || '')}</span><b>${esc(T.num || '')}</b></div><div class="lcd-corpo">`;
    if (T.lista) t += T.lista.itens.map((x, i) => `<div class="lcd-item${i === T.lista.sel ? ' sel' : ''}">${i === T.lista.sel ? '▶' : '&nbsp;'} ${esc(x)}</div>`).join('');
    for (const l of T.linhas || []) { const txt = l.cur === undefined ? esc(l.t) : esc(l.t.slice(0, l.cur)) + `<u>${l.t[l.cur] === ' ' ? '_' : esc(l.t[l.cur])}</u>` + esc(l.t.slice(l.cur + 1)); t += `<div class="lcd-l${l.g ? ' g' : ''}${l.p ? ' p' : ''}${l.d ? ' d' : ''}${l.e ? ' e' : ''}${l.pisca ? ' pisca' : ''}">${txt}</div>`; }
    if (T.barra !== null && T.barra !== undefined) t += `<div class="lcd-barra"><i style="width:${Math.round(T.barra * 100)}%"></i></div>`;
    if (T.curva === 'eco' || T.curva === 'falso') t += '<canvas class="lcd-curva" width="600" height="184"></canvas>';
    t += '</div>'; if (T.apagado) t = '';
    if (t !== htmlLcd) { htmlLcd = t; lcd.innerHTML = t; }
    const cv = lcd.querySelector('canvas'); if (!cv) return;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, X = (x) => 6 + x / 3.5 * (W - 12), Y = (d) => H - 16 - Math.min(100, Math.max(0, d)) / 100 * (H - 22);
    g.clearRect(0, 0, W, H); g.strokeStyle = '#141c18'; g.fillStyle = '#141c18'; g.lineWidth = 2; g.font = '600 15px monospace'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(3.5), Y(0)); g.stroke();
    for (let x = 0; x <= 3.5; x += 0.5) { g.fillRect(X(x) - 1, Y(0), 2, 5); if (x % 1 === 0) g.fillText(String(x), X(x) - 4, H - 1); } g.fillText('m(d)', W - 44, H - 1); g.fillText('dB', 8, 14); g.beginPath();
    for (let i = 0; i <= 175; i++) { const x = i * 0.02; let d; if (T.curva === 'eco') d = E.curva[i]; else { d = 0; for (const f of E.falsos || []) d = Math.max(d, f.a * Math.exp(-(((x - f.x) / 0.05) ** 2))); } i ? g.lineTo(X(x), Y(d)) : g.moveTo(X(x), Y(d)); } g.lineWidth = 2.5; g.stroke();
  }
  function montarVega() {
    painel.innerHTML = `<div class="cartao"><h3>LT-01 · VEGASON 61 <span class="nota">ultrassom · 4 a 20 mA/HART</span></h3>
      <p class="nota">Montado num bocal sobre o TQ-02. Distância do sensor ao <b>fundo</b> do tanque: <b>1,100 m</b>. Com 80 cm de água, a distância até a superfície é <b>0,300 m</b> (a zona morta é de 0,25 m).</p>
      <div class="plics"><div class="modulo" tabindex="0"><div class="lcd" id="plLcd"></div><div class="teclas"><button data-tecla="esc">ESC</button><button data-tecla="mais">+</button><button data-tecla="seta">-&gt;</button><button data-tecla="ok">OK</button></div></div></div>
      <dl class="par" id="vgLeit"></dl>
      <div class="linha"><button data-vg="fab" title="Serviço ▸ Reset ▸ ajuste básico: a calibração volta a 0 % = 5,000 m e 100 % = 0,000 m">Reset (de fábrica)</button><button data-vg="pronto">Aplicar a calibração de projeto</button></div>
      <details class="dica"><summary>O que falta neste instrumento</summary><ul id="instPend"></ul></details>
      <details class="dica"><summary>Como calibrar pelo módulo</summary><ol><li><b>OK</b> abre o menu. <b>-&gt;</b> anda, <b>OK</b> entra, <b>ESC</b> volta.</li><li>Ajuste básico ▸ <b>Calibrar mín.</b>: 0,00 % = <b>1,100 m</b>. Use <b>-&gt;</b> para escolher o dígito e <b>+</b> para mudar. <b>OK</b> grava.</li><li><b>Calibração Máx.</b>: 100,00 % = <b>0,300 m</b>.</li><li>Atenuação: 1 s. Eco de suporte dentro do tanque? Serviço ▸ <b>Supressão de sinais de interferência</b>, com o nível baixo.</li></ol></details></div>`;
    htmlLcd = '';
    for (const b of painel.querySelectorAll('[data-tecla]')) { let rep = null; const ap = async () => { await modulo.tecla(b.dataset.tecla); lcdVega(); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); ap(); clearInterval(rep); const t0 = setTimeout(() => { rep = setInterval(ap, 130); }, 450); const solta = () => { clearTimeout(t0); clearInterval(rep); removeEventListener('pointerup', solta); }; addEventListener('pointerup', solta); });
      b.addEventListener('click', (e) => { if (e.detail === 0) ap(); }); }
    painel.querySelector('.modulo').addEventListener('keydown', (e) => { const k = { Escape: 'esc', '+': 'mais', ArrowUp: 'mais', ArrowRight: 'seta', Enter: 'ok' }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); modulo.tecla(k).then(lcdVega); } });
    painel.querySelector('[data-vg=fab]').onclick = () => cmd({ t: 'vega', c: { tipo: 'reset', qual: 'basico' } }, true).then(() => aviso('LT-01 de fábrica: agora 0 % = 5,000 m e 100 % = 0,000 m. Calibre pelo módulo.'));
    painel.querySelector('[data-vg=pronto]').onclick = () => cmd({ t: 'vegaPronto' });
  }
  function pintarVega() { lcdVega(); const m = I().vega.med, p = I().vega.par, o = R().tx.LT1;
    painel.querySelector('#vgLeit').innerHTML = `<dt>Distância medida</dt><dd>${br(m.D, 3)} m</dd><dt>Nível no visor</dt><dd>${br(m.pct, 1)} %</dd><dt>Saída</dt><dd>${br(m.mA, 2)} mA${m.sim ? ' (simulação)' : ''}</dd><dt>Na sala de controle</dt><dd>${br(o.pv, 1)} cm</dd><dt>Nível de verdade</dt><dd>${br(R().h, 1)} cm</dd><dt>Estado</dt><dd>${m.erro ? esc(m.erro) + ' · sem eco válido' : m.status === 'falso' ? 'eco falso (obstáculo)' : m.status === 'multiplo' ? 'eco múltiplo' : 'eco do nível · ' + m.confiab + ' dB'}</dd><dt>Calibração</dt><dd>${br(p.calMinPct, 0)} % = ${br(p.calMin, 3)} m · ${br(p.calMaxPct, 0)} % = ${br(p.calMax, 3)} m</dd>`; }

  // ---------------------------------------------------------------- Smar: visor, chave magnética e configurador
  const campo = (rot, id, html, nota = '') => `<div class="linha"><label>${rot}</label>${html}${nota ? `<span class="nota">${nota}</span>` : ''}</div>`;
  const opcoes = (lista, rotulo = (x) => x) => lista.map((x) => `<option value="${esc(x)}">${esc(rotulo(x))}</option>`).join('');
  const VARS = { PV: 'PV (variável)', 'PV%': 'PV em %', 'OUT%': 'saída em %', PRES: 'pressão', ImA: 'corrente (mA)', NONE: 'nada' };
  function montarSmar(k) {
    const r = I().smar[k], ehFY = r.tipo === 'FY301', ehTT = r.tipo === 'TT301';
    let f = '';
    if (ehFY) f = campo('Modo', 'modo', `<select data-c="modo">${opcoes(['Auto', 'Man'])}</select>`) + campo('SP local (Man)', 'spMan', '<input data-c="spMan" data-n>', '%')
      + campo('Caracterização', 'char', `<select data-c="char"><option value="Lin">Lin (linear)</option><option value="EP50">EP50 (igual porcentagem)</option><option value="HY">HY (abertura rápida)</option></select>`)
      + campo('Ação do ar', 'arAbre', '<select data-c="arAbre" data-b><option value="1">OPEN (ar para abrir)</option><option value="0">CLOSE (ar para fechar)</option></select>')
      + campo('Tempo de curso (TIME)', 'time', '<input data-c="time" data-n>', 's') + campo('Ganho (KP)', 'kp', '<input data-c="kp" data-n>') + campo('Integral (TR)', 'tr', '<input data-c="tr" data-n>', 'min/rep')
      + '<div class="linha"><button data-a="setup" class="pri" title="O posicionador percorre o curso para achar os batentes da válvula (aqui leva 25 s; no real, uns 4 minutos)">Auto setup</button><span class="nota" id="smSetup"></span></div>';
    else f = campo('Unidade', 'unidade', `<select data-c="unidade">${opcoes(r.unidades)}</select>`) + campo('LRV (4 mA)', 'lrv', '<input data-c="lrv" data-n>', '<span data-un></span>') + campo('URV (20 mA)', 'urv', '<input data-c="urv" data-n>', '<span data-un></span>')
      + campo('Amortecimento', 'damp', '<input data-c="damp" data-n>', 's') + (ehTT ? campo('Ligação do Pt100', 'fios', '<select data-c="fios" data-n><option value="2">2 fios</option><option value="3">3 fios</option><option value="4">4 fios</option></select>')
        : campo('Função de saída', 'func', `<select data-c="func">${opcoes(r.funcoes)}</select>`))
      + campo('Visor 1', 'lcd1', `<select data-c="lcd1">${opcoes(r.vars, (x) => VARS[x] || x)}</select>`) + campo('Visor 2', 'lcd2', `<select data-c="lcd2">${opcoes([...r.vars, 'NONE'], (x) => VARS[x] || x)}</select>`)
      + campo('Falha do sensor', 'falhaAlta', '<select data-c="falhaAlta" data-b><option value="1">21,0 mA (para cima)</option><option value="0">3,6 mA (para baixo)</option></select>')
      + campo('Ajuste local (jumper)', 'ajusteLocal', '<select data-c="ajusteLocal"><option value="completo">completo</option><option value="simples">simples</option><option value="desabilitado">desabilitado</option></select>')
      + campo('Proteção de escrita', 'protecaoEscrita', '<select data-c="protecaoEscrita" data-b><option value="0">desligada</option><option value="1">ligada</option></select>')
      + `<div class="linha">${ehTT ? '' : '<button data-a="zero" title="A pressão aplicada agora passa a ser 4 mA (o span é mantido)">Zero com referência</button><button data-a="span" title="A pressão aplicada agora passa a ser 20 mA">Span com referência</button><button data-a="ztrim" title="Zera a leitura do sensor. Só faça com pressão ZERO no instrumento">Trim de zero</button>'}</div>`
      + '<div class="linha"><label>Teste de malha</label><select data-sim><option value="">desligado</option><option>4</option><option>8</option><option>12</option><option>16</option><option>20</option></select><span class="nota">mA fixos na saída</span></div>';
    const dica = { PT: 'Faixa de projeto: <b>0 a 4,000 bar</b>. Este LD301 é faixa 4 (até 25 bar): de fábrica vem com a faixa toda.', LT2: 'Faixa de projeto: <b>0 a 800 mmH2O</b> (cada centímetro de água vale 10 mmH2O).', TT2: 'Faixa de projeto: <b>0 a 100 °C</b>, Pt100 a <b>3 fios</b>.', FY: 'De fábrica falta o <b>auto setup</b>. A FV-01 é ar para abrir e já tem interno de igual porcentagem: a caracterização fica em <b>Lin</b>.' }[k];
    painel.innerHTML = `<div class="cartao"><h3>${esc(r.tag)} · Smar ${esc(r.tipo)} <span class="nota">${esc(r.modelo)}</span></h3><p class="nota">${esc(r.desc)}. ${dica}</p>
      <div class="smar"><div class="smar-lcd" id="smLcd"><b></b><i></i><em></em></div>
        <div class="smar-furos"><button data-ch="Z" title="Coloca a chave magnética no furo Z. Com o ajuste local completo, as opções vão passando sozinhas: tire a chave na que você quer">Z</button><button data-ch="S" title="Coloca a chave magnética no furo S: entra na opção mostrada ou muda o valor (segure para andar rápido)">S</button><span class="nota" id="smChave"></span></div></div>
      <dl class="par" id="smLeit"></dl>
      <h3 style="margin-top:8px">Configurador <span class="nota">como por um programador HART</span></h3>${f}
      <div class="linha"><button data-a="fabrica">De fábrica</button><button data-a="pronto">Aplicar a configuração de projeto</button></div>
      <details class="dica"><summary>O que falta neste instrumento</summary><ul id="instPend"></ul></details>
      <details class="dica"><summary>Como usar a chave magnética</summary><ol><li>Clique em <b>Z</b>: a chave fica no furo e as opções passam no visor (CONF, TRIM...).</li><li>Na opção que você quer, clique em <b>Z</b> de novo para tirar a chave e depois em <b>S</b> para entrar.</li><li>Num valor (LRV, URV, DAMP), <b>S</b> na seta ▲ aumenta e na ▼ diminui. Deixe a chave em S para andar rápido.</li><li>Com o jumper em <b>simples</b>, Z por 2 s faz o zero e S por 2 s faz o span, sempre com a pressão aplicada no momento.</li></ol></details></div>`;
    for (const e of painel.querySelectorAll('[data-c]')) e.addEventListener('change', async () => { let v = e.value; if (e.dataset.b !== undefined) v = v === '1'; else if (e.dataset.n !== undefined) v = num(v); const r2 = await cmd({ t: 'inst', id: k, acao: 'cfg', campo: e.dataset.c, valor: v }); e.dataset.sujo = ''; if (!r2.ok) pintar(); });
    for (const e of painel.querySelectorAll('input[data-c]')) { e.addEventListener('input', () => { e.dataset.sujo = '1'; }); e.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') e.blur(); }); }
    for (const b of painel.querySelectorAll('[data-ch]')) b.onclick = () => cmd({ t: 'inst', id: k, acao: 'chave', v: I().smar[k].chave === b.dataset.ch ? null : b.dataset.ch }, true);
    for (const b of painel.querySelectorAll('[data-a]')) b.onclick = () => (['fabrica', 'pronto'].includes(b.dataset.a) ? cmd({ t: 'inst', id: k, acao: b.dataset.a }) : cmd({ t: 'inst', id: k, acao: 'cfg', campo: b.dataset.a, valor: 1 }).then((r2) => r2.ok && aviso({ setup: 'Auto setup iniciado: a válvula vai percorrer o curso.', zero: 'Zero com referência feito.', span: 'Span com referência feito.', ztrim: 'Trim de zero feito.' }[b.dataset.a] || 'Feito.', 'ok')));
    const sim = painel.querySelector('[data-sim]'); if (sim) sim.onchange = () => cmd({ t: 'inst', id: k, acao: 'cfg', campo: 'simul', valor: sim.value === '' ? null : Number(sim.value) });
  }
  function pintarSmar(k) {
    const r = I().smar[k], l = r.lcd || {}, lcd = painel.querySelector('#smLcd'); if (!lcd) return;
    lcd.classList.toggle('apagado', !!l.apagado); lcd.children[0].textContent = l.num ?? ''; lcd.children[1].textContent = (l.seta ? l.seta + ' ' : '') + (l.alfa ?? ''); lcd.children[2].textContent = l.fix ? 'FIX' : l.man ? 'MAN' : l.menu ? 'AJUSTE LOCAL' : '';
    for (const b of painel.querySelectorAll('[data-ch]')) b.classList.toggle('on', r.chave === b.dataset.ch);
    painel.querySelector('#smChave').textContent = r.chave ? `chave no furo ${r.chave} · ajuste local ${r.modoLocal}` : `sem chave · ajuste local ${r.modoLocal}`;
    const c = r.cfg, fat = r.fator || 1, ehFY = r.tipo === 'FY301', ehTT = r.tipo === 'TT301';
    const val = { ...c, arAbre: c.arAbre ? '1' : '0', falhaAlta: c.falhaAlta ? '1' : '0', protecaoEscrita: c.protecaoEscrita ? '1' : '0' };
    if (!ehFY) { val.lrv = ehTT ? r.cfgExib.lrv : c.lrv * fat; val.urv = ehTT ? r.cfgExib.urv : c.urv * fat; }
    for (const e of painel.querySelectorAll('[data-c]')) { if (document.activeElement === e || e.dataset.sujo) continue; const v = val[e.dataset.c]; const t = e.tagName === 'SELECT' ? String(v) : (typeof v === 'number' ? br(v, e.dataset.c === 'lrv' || e.dataset.c === 'urv' ? (c.unidade === 'mmH2O' || ehTT ? 1 : 3) : 1) : String(v ?? '')); if (e.value !== t) e.value = t; }
    for (const u of painel.querySelectorAll('[data-un]')) u.textContent = c.unidade || '';
    const sim = painel.querySelector('[data-sim]'); if (sim && document.activeElement !== sim) sim.value = r.simul == null ? '' : String(r.simul);
    const o = R().tx[k === 'FY' ? 'ZT' : k], T = { PT: ['bar', 3], LT2: ['cm', 1], TT2: ['°C', 2], FY: ['%', 1] }[k];
    painel.querySelector('#smLeit').innerHTML = ehFY ? `<dt>Sinal recebido</dt><dd>${br(r.mA, 2)} mA</dd><dt>SP do posicionador</dt><dd>${br(r.sp, 1)} %</dd><dt>Posição da haste</dt><dd>${br(R().x, 1)} %</dd><dt>Estado</dt><dd>${!r.ligado ? 'sem sinal (abaixo de 3,8 mA)' : r.emSetup ? 'auto setup em andamento' : r.falha === 'ar' ? 'sem ar de suprimento' : c.setupFeito ? 'curso calibrado' : 'SEM auto setup'}</dd>`
      : `<dt>Saída</dt><dd>${br(r.mA, 2)} mA${r.simul != null ? ' (teste de malha)' : ''}${r.sat ? ' · saturado' : ''}${r.sfail ? ' · falha do sensor' : ''}</dd><dt>Na sala de controle</dt><dd>${br(o.pv, T[1])} ${T[0]}</dd><dt>Valor de verdade</dt><dd>${br(o.real ?? ({ PT: R().p, LT2: R().h, TT2: R().t1 }[k]), T[1])} ${T[0]}</dd>`;
    const st = painel.querySelector('#smSetup'); if (st) st.textContent = r.emSetup ? 'percorrendo o curso…' : c.setupFeito ? 'feito' : 'ainda não foi feito';
  }

  // ---------------------------------------------------------------- TT-01: Omnigrad S TR66 com iTEMP TMT182
  function montarTR() {
    const t = I().tr66, o = t.opcoes, sl = (obj) => Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}">${esc(k)} · ${esc(v)}</option>`).join('');
    painel.innerHTML = `<div class="cartao"><h3>TT-01 · Omnigrad S TR66 <span class="nota">Pt100 em poço de barra usinada</span></h3>
      <p class="nota">Montado num cotovelo da saída do aquecedor, contra o fluxo. O poço é o que mais atrasa a malha de temperatura.</p>
      <dl class="par"><dt>Código de pedido</dt><dd id="trCod"></dd></dl>
      ${campo('Poço (ponta)', 'poco', `<select data-s="poco">${sl(o.poco)}</select>`)}${campo('Sensor', 'sensor', `<select data-s="sensor">${sl(o.sensor)}</select>`)}${campo('Pescoço', 'pescoco', `<select data-s="pescoco">${sl(o.pescoco)}</select>`)}
      <dl class="par" id="trLeit"></dl>
      <h3 style="margin-top:8px">Transmissor de cabeçote iTEMP TMT182 <span class="nota">HART</span></h3>
      ${campo('Tipo de sensor', 'tipo', `<select data-x="tipo">${Object.entries(o.tipos).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>`)}
      ${campo('Ligação', 'conexao', '<select data-x="conexao" data-n><option value="2">2 fios</option><option value="3">3 fios</option><option value="4">4 fios</option></select>')}
      ${campo('Unidade', 'unidade', '<select data-x="unidade"><option value="C">°C</option><option value="F">°F</option></select>')}
      ${campo('Início da faixa (4 mA)', 'inicio', '<input data-x="inicio">')}${campo('Fim da faixa (20 mA)', 'fim', '<input data-x="fim">')}
      ${campo('Filtro', 'filtro', '<input data-x="filtro">', 's')}${campo('Offset', 'offset', '<input data-x="offset">', 'K')}${campo('Compensação a 2 fios', 'comp2f', '<input data-x="comp2f">', 'Ω')}
      ${campo('Falha do sensor', 'falha', '<select data-x="falha"><option value="alto">≥ 21,0 mA</option><option value="baixo">≤ 3,6 mA</option></select>')}${campo('Saída', 'saida', '<select data-x="saida"><option>4-20</option><option>20-4</option></select>', 'mA')}
      ${campo('Endereço HART', 'endereco', '<input data-x="endereco">', '0 = ponto a ponto')}
      <div class="linha"><label>Código</label><input id="trCodigo" style="width:70px" placeholder="281"><button id="trLib" title="281 libera a configuração; qualquer outro número bloqueia">Enviar</button><button id="trReset" title="Reset 182: volta aos valores de fábrica do TMT182">Reset 182</button><span class="nota" id="trBloq"></span></div>
      <div class="linha"><button data-t="fabrica" title="Como veio na caixa: 0 a 400 °C">Como veio na caixa</button><button data-t="pronto">Aplicar a configuração de projeto</button></div>
      <details class="dica"><summary>O que falta neste instrumento</summary><ul id="instPend"></ul></details></div>`;
    for (const e of painel.querySelectorAll('[data-s]')) e.onchange = () => cmd({ t: 'tr66', acao: 'sensor', campo: e.dataset.s, valor: e.value });
    for (const e of painel.querySelectorAll('[data-x]')) { e.addEventListener('change', async () => { await cmd({ t: 'tr66', acao: 'tx', campo: e.dataset.x, valor: e.dataset.n !== undefined ? Number(e.value) : e.value }); e.dataset.sujo = ''; }); if (e.tagName === 'INPUT') { e.addEventListener('input', () => { e.dataset.sujo = '1'; }); e.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') e.blur(); }); } }
    painel.querySelector('#trCodigo').addEventListener('keydown', (ev) => ev.stopPropagation());
    painel.querySelector('#trLib').onclick = () => cmd({ t: 'tr66', acao: 'cmd', campo: 'codigo', valor: Number(painel.querySelector('#trCodigo').value) });
    painel.querySelector('#trReset').onclick = () => cmd({ t: 'tr66', acao: 'cmd', campo: 'reset', valor: 182 });
    for (const b of painel.querySelectorAll('[data-t]')) b.onclick = () => cmd({ t: 'tr66', acao: b.dataset.t });
  }
  function pintarTR() {
    const t = I().tr66, s = t.s; if (!painel.querySelector('#trCod')) return;
    painel.querySelector('#trCod').textContent = t.codigo;
    for (const e of painel.querySelectorAll('[data-s]')) if (document.activeElement !== e) e.value = t.cfg[e.dataset.s];
    for (const e of painel.querySelectorAll('[data-x]')) { if (document.activeElement === e || e.dataset.sujo) continue; const v = t.p[e.dataset.x], x = typeof v === 'number' && e.tagName === 'INPUT' ? String(v).replace('.', ',') : String(v); if (e.value !== x) e.value = x; }
    painel.querySelector('#trBloq').textContent = t.bloqueado ? 'configuração BLOQUEADA (use 281)' : 'configuração liberada';
    painel.querySelector('#trLeit').innerHTML = `<dt>Água na saída</dt><dd>${br(s.tFluido, 2)} °C</dd><dt>Parede do poço</dt><dd>${br(s.tPoco, 2)} °C</dd><dt>Elemento Pt100</dt><dd>${br(s.tElemento, 2)} °C · ${s.rSensor == null ? 'aberto' : br(s.rSensor, 2) + ' Ω'}</dd><dt>Resposta do poço</dt><dd>t50 ${s.t50} s · t90 ${s.t90} s (água a 0,4 m/s)</dd><dt>Saída do TMT182</dt><dd>${br(s.mA, 2)} mA · ${br(s.pv, 2)} ${esc(s.un || '')}</dd><dt>Na sala de controle</dt><dd>${br(R().tx.TT.pv, 2)} °C</dd>${(s.avisos || []).map((a) => `<dt>${a.n === 'falha' ? 'Falha' : 'Aviso'}</dt><dd>${esc(a.t)}</dd>`).join('')}`;
  }

  // ---------------------------------------------------------------- Promag 10, VEGASWING 61, SI5000, KP 81 e EPack: painel montado pela descrição que vem do núcleo
  const DIC = { FIT: 'Como achar no aparelho: menu <b>Guidance ▸ Commissioning</b> (o assistente passa por estes parâmetros) ou <b>Application ▸ Sensor</b> e <b>Application ▸ Current output</b>.',
    LSH: 'No 3D, clique na <b>tampa</b> do invólucro para abrir e depois nas duas chaves DIL do módulo eletrônico. Teste sempre mergulhando o garfo em líquido, nunca com a mão.', LSL: 'No 3D, clique na <b>tampa</b> do invólucro para abrir e depois nas duas chaves DIL do módulo eletrônico. Teste sempre mergulhando o garfo em líquido, nunca com a mão.',
    FSL: '<ol><li>Os dois botões funcionam no 3D: toque curto muda o ponto de comutação, segurar 5 s faz o ajuste de vazão.</li><li>Ligue a bomba e deixe a <b>vazão de trabalho</b> passar pelo aquecedor (HV-01 em 40 %).</li><li><b>Ajuste de vazão alta</b>: no aparelho, segure ▶ por 5 s. O LED 9 acende.</li><li>Leve o <b>ponto de comutação</b> para o LED 2 com ◀.</li><li>Feche a HV-01: o LED fica vermelho e o aquecedor desliga.</li></ol>',
    TSHH: 'No 3D, segure o clique no lado direito ou esquerdo do <b>botão preto</b> em cima da caixa para subir ou descer o ajuste até 85 °C. Depois de atuar, o <b>botão verde</b> (RESET), em cima à direita, só arma com o bulbo 8 °C abaixo do ajuste.', TY: 'Pelas quatro teclas do aparelho (aqui ou no 3D): <b>↵ Enter</b> abre o <b>QuickCode</b> e passa os itens; <b>▲ ▼</b> trocam o valor; <b>↵</b> confirma; <b>↶ Return</b> cancela ou volta. Os itens que importam: <b>Firing Mode</b> e <b>AnaIn Type</b>. No fim, <b>Finish = Yes</b>.' };
  function montarCampo(k) {
    const d = I().campo[k], sel2 = (c) => `<select data-k="${c[0]}">${c[2].map((o) => { const [v, r] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}">${esc(r)}</option>`; }).join('')}</select>`;
    painel.innerHTML = `<div class="cartao"><h3>${esc(d.tag)} · ${esc(d.modelo)}</h3><p class="nota">${esc(d.desc)}. ${esc(d.texto)}</p>
      ${d.barra ? '<div class="si-barra" id="cpBarra"></div>' : ''}${k === 'TY' ? '<div class="ep-frente"><div class="ep-tela" id="epTela"></div><div class="ep-teclas"><button data-ep="ret" title="Return: volta ou cancela">↶</button><button data-ep="baixo" title="Scroll Down">▼</button><button data-ep="cima" title="Scroll Up">▲</button><button data-ep="ent" title="Enter: confirma e passa ao próximo">↵</button></div></div>' : ''}${d.leds ? '<div class="cp-leds" id="cpLeds"></div>' : ''}
      <dl class="par" id="cpLeit"></dl>
      ${d.campos.map((c) => campo(esc(c[1]), c[0], c[2] === 'num' ? `<input data-k="${c[0]}" data-n style="width:84px">` : sel2(c), c[4] || '')).join('')}
      ${d.acoes ? `<div class="linha cp-acoes">${d.acoes.map((a) => `<button data-ag="${a[0]}">${esc(a[1])}</button>`).join('')}</div>` : ''}
      <div class="linha"><button data-cp="fabrica">Como veio na caixa</button><button data-cp="pronto">Aplicar o ajuste de projeto</button></div>
      <details class="dica" open><summary>O que falta neste instrumento</summary><ul id="instPend"></ul></details>
      <details class="dica"><summary>Onde se ajusta no aparelho</summary><div class="nota">${DIC[k] || ''}</div></details></div>`;
    for (const e of painel.querySelectorAll('[data-k]')) { e.addEventListener('change', async () => { const r2 = await cmd({ t: 'campo', id: k, acao: 'cfg', campo: e.dataset.k, valor: e.dataset.n !== undefined ? (e.value.trim() === '' ? '' : num(e.value)) : e.value }); e.dataset.sujo = ''; if (!r2.ok) pintar(); });
      if (e.tagName === 'INPUT') { e.addEventListener('input', () => { e.dataset.sujo = '1'; }); e.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') e.blur(); }); } }
    for (const b of painel.querySelectorAll('[data-ag]')) b.onclick = () => cmd({ t: 'campo', id: k, acao: 'agir', v: b.dataset.ag }).then((r2) => r2.ok && b.dataset.ag.length > 6 && aviso('Feito.', 'ok'));
    for (const b of painel.querySelectorAll('[data-ep]')) b.onclick = () => cmd({ t: 'campo', id: 'TY', acao: 'agir', v: 't:' + b.dataset.ep }, true);
    for (const b of painel.querySelectorAll('[data-cp]')) b.onclick = () => cmd({ t: 'campo', id: k, acao: b.dataset.cp });
  }
  function pintarCampo(k) {
    const d = I().campo[k]; if (!painel.querySelector('#cpLeit')) return;
    for (const c of d.campos) { const e = painel.querySelector(`[data-k="${c[0]}"]`); if (!e || document.activeElement === e || e.dataset.sujo) continue; const t = c[2] === 'num' ? (c[3] === '' || c[3] == null ? '' : String(c[3]).replace('.', ',')) : String(c[3]); if (e.value !== t) e.value = t; }
    const lt = d.leit.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join(''), dl = painel.querySelector('#cpLeit'); if (dl.innerHTML !== lt) dl.innerHTML = lt;
    const ep = painel.querySelector('#epTela'); if (ep) { const x = d.v.tela, t = x.off ? '' : `<header class="${x.conf ? 'cf' : ''}"><b>${esc(x.tit)}</b>${x.conf ? '<i>⚙</i>' : ''}</header>` + (x.valor != null ? `<small>${esc(x.a[0])}</small><strong class="${x.ed ? 'ed' : ''}">${esc(x.valor)}</strong><em>${x.ed ? '↵ confirma · ↶ cancela' : '↵ próximo item'}</em>` : `<small>${esc(x.a[0])}</small><strong>${esc(x.a[1])}</strong><small>${esc(x.b[0])}</small><strong>${esc(x.b[1])}</strong>`); if (ep.innerHTML !== t) ep.innerHTML = t; }
    const bar = painel.querySelector('#cpBarra'); if (bar) { const t = d.barra.map(([cor, n]) => `<i class="${cor}">${n}</i>`).join(''); if (bar.innerHTML !== t) bar.innerHTML = t; }
    const leds = painel.querySelector('#cpLeds'); if (leds) { const t = d.leds.map(([cor, txt]) => `<span><i class="${cor}"></i>${esc(txt)}</span>`).join(''); if (leds.innerHTML !== t) leds.innerHTML = t; }
    for (const b of painel.querySelectorAll('[data-ag]')) { const a = (d.acoes || []).find((x) => x[0] === b.dataset.ag); if (a && b.textContent !== a[1]) b.textContent = a[1]; }
  }

  // ---------------------------------------------------------------- SC-01: o inversor (a HMI fica na aba Inversor)
  function montarSC() {
    painel.innerHTML = `<div class="cartao"><h3>SC-01 · WEG CFW500 <span class="nota">inversor da bomba B-01</span></h3>
      <p class="nota">O inversor é parametrizado pela HMI, na aba <b>Inversor</b>. Para a planta comandar a bomba pela rede EtherNet/IP ele precisa de:</p>
      <table class="mapa"><tr><th>Parâmetro</th><th>Valor</th><th>O que é</th><th>Agora</th></tr>
        <tr><td>P0220</td><td>1</td><td>seleção LOC/REM: sempre remoto</td><td data-p="220"></td></tr><tr><td>P0222</td><td>11</td><td>referência em remoto: rede (CO/DN/PB/Eth)</td><td data-p="222"></td></tr>
        <tr><td>P0226</td><td>9</td><td>sentido de giro em remoto: rede</td><td data-p="226"></td></tr><tr><td>P0227</td><td>4</td><td>Gira/Para em remoto: rede</td><td data-p="227"></td></tr><tr><td>P0228</td><td>5</td><td>JOG em remoto: rede</td><td data-p="228"></td></tr>
        <tr><td>P0100 / P0101</td><td>1,0 s</td><td>rampas curtas (a malha de pressão depende delas)</td><td data-p="100"></td></tr></table>
      <div class="linha"><button id="scFab" title="O mesmo que P0204 = 5 na HMI. Pare a bomba antes">Padrão de fábrica (P0204 = 5)</button><button id="scHmi" class="pri">Abrir a HMI</button><button id="scPronto">Preparar para a rede</button></div>
      <p class="nota">A missão 13 pede esses cinco parâmetros gravados pela HMI depois do padrão de fábrica. O endereço IP do inversor na rede é o que o HUB reservou (aba CLP).</p></div>`;
    painel.querySelector('#scFab').onclick = () => cmd({ t: 'inv', acao: 'fabrica' }); painel.querySelector('#scHmi').onclick = () => { cmd({ t: 'porta', v: true }, true); irParaAba('inv'); }; painel.querySelector('#scPronto').onclick = () => cmd({ t: 'inv', acao: 'preparar' });
  }
  let pParams = null, tParams = 0;
  async function pintarSC() { if (Date.now() - tParams > 1500) { tParams = Date.now(); try { pParams = await (await fetch('api/params')).json(); } catch (e) { pParams = null; } }
    if (!pParams) return; for (const td of painel.querySelectorAll('[data-p]')) { const p = (pParams.lista || pParams).find?.((x) => String(x.n) === td.dataset.p); td.textContent = p ? String(p.v).replace('.', ',') : '—'; } }

  function pintar() {
    if (!R() || !R().inst) return; const P = I().pend, F = I().fabrica;
    for (const b of chips.children) { const k = b.dataset.i, n = k === 'SC' ? 0 : P[k].length; b.classList.toggle('on', k === sel); b.classList.toggle('pend', n > 0); b.firstChild.textContent = k === 'SC' ? '' : n ? '!' : '✓'; b.title = k === 'SC' ? 'WEG CFW500' : n ? `${n} item(ns) por ajustar` : F[k] ? 'comissionado' : 'configuração de projeto'; }
    if (montado !== sel) { montado = sel; if (sel === 'LT1') montarVega(); else if (sel === 'TT') montarTR(); else if (sel === 'SC') montarSC(); else if (I().campo[sel]) montarCampo(sel); else montarSmar(sel); }
    if (sel === 'LT1') pintarVega(); else if (sel === 'TT') pintarTR(); else if (sel === 'SC') pintarSC(); else if (I().campo[sel]) pintarCampo(sel); else pintarSmar(sel);
    const ul = painel.querySelector('#instPend'); if (ul && sel !== 'SC') { const t = P[sel].length ? P[sel].map((x) => `<li>${esc(x)}</li>`).join('') : '<li>Nada: está de acordo com o projeto.</li>'; if (ul.innerHTML !== t) ul.innerHTML = t; }
  }
  return { pintar, escolher, tecla: (k) => modulo.tecla(k).then(lcdVega), modulo };
}
