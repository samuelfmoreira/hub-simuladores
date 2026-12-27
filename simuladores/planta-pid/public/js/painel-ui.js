// Planta piloto de controle PID — interação com os equipamentos no 3D: a barra de foco, o toque nas teclas e nas chaves dos aparelhos,
// o cartão do painel elétrico e o multímetro. Tudo manda os mesmos comandos das abas (/api/cmd); as consequências são do núcleo (src/painel.js).
const CAMPO = [['PT', 'PT-01'], ['FIT', 'FIT-01'], ['FY', 'FY-01'], ['LT1', 'LT-01'], ['LT2', 'LT-02'], ['LSH', 'LSH-01'], ['LSL', 'LSL-01'], ['FSL', 'FSL-01'], ['TSHH', 'TSHH-01'], ['TT', 'TT-01'], ['TT2', 'TT-02'], ['TY', 'TY-01'], ['SC', 'SC-01']];
const PAINEL = [['Q0', 'Q0'], ['Q2', 'Q2'], ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['G1', 'G1'], ['SW1', 'SW1'], ['SC', 'SC-01'], ['Q1', 'Q1'], ['TY', 'TY-01'], ['K2', 'K2'], ['F10', 'F10'], ['K10', 'Relés'], ['X1', 'Bornes'], ['BE', 'BE-01']];
const INFO3 = {
  G1: ['Fonte chaveada 24 Vcc, 5 A', 'Converte a alimentação do comando em 24 Vcc. A lâmpada verde acesa quer dizer saída presente. Alimenta o campo (pelo F2) e o switch (pelo F3).'],
  SW1: ['Switch de rede', 'Liga o CLP ao CFW500 (EtherNet/IP). Sem os 24 V do F3 as lâmpadas apagam e a comunicação cai.'],
  K2: ['Contator do aquecedor WEG CWB32', 'Bobina de 24 Vcc (A1 e A2). Só fecha com LSL-01, FSL-01 e TSHH-01 fechados, a emergência destravada e a chave do aquecedor ligada. O indicador da frente afunda quando ele fecha.'],
  K10: ['Relés de interface K10 a K15', 'Da esquerda para a direita: K10 gira bomba, K11 liga aquecedor, K12 LSH-01, K13 LSL-01, K14 FSL-01 e K15 TSHH-01. Lâmpada verde = relé energizado.'],
  X1: ['Régua X1 · bornes de campo', 'X1:1 a X1:16 são as malhas de 4 a 20 mA (ímpar = +, par = −). X1:20 a X1:24 são a cadeia de segurança do aquecedor, um borne depois de cada contato.'],
};

export function criarInteracao({ cena, cmd, aviso, h, $, $$, estado, info, guarda, abrirInst, inst, irParaAba, aoMudarBarra }) {
  const R = () => estado(), DISP = info.painel.disp, PTS = info.painel.pontos;
  let grupo = 'campo', atual = '';

  // ---------------------------------------------------------------- foco
  function focar(k, abre = true) {
    const r = cena.focar(k); if (!r || !R()) return; atual = k; pintarBarra();
    if (r.porta === true && !R().porta) cmd({ t: 'porta', v: true }, true); else if (r.porta === false && R().porta) cmd({ t: 'porta', v: false }, true);
    if (abre && CAMPO.some((c) => c[0] === k)) { if (k === 'SC') irParaAba('inv'); else abrirInst(k, false); }
  }
  const barra = $('#focos');
  function montarBarra() {
    barra.innerHTML = `<div class="chave"><button data-g="campo" title="Instrumentos da planta">Instrumentos</button><button data-g="painel" title="Peças de dentro do painel elétrico">Painel elétrico</button><button data-x class="x" title="Ocultar esta barra (o botão Focar, ao lado das vistas, traz de volta)">×</button></div>` + (grupo === 'campo' ? CAMPO : PAINEL).map(([k, t]) => `<button data-f="${k}" title="Levar a câmera até ${t}">${t}</button>`).join('') + (grupo === 'painel' ? '<button data-mm class="mm" title="Pega o multímetro: clique nos pontos dourados para medir">Multímetro</button>' : '');
    for (const b of barra.querySelectorAll('[data-g]')) b.onclick = () => { grupo = b.dataset.g; montarBarra(); if (grupo === 'painel') { cmd({ t: 'porta', v: true }, true); cena.vista('painelAberto'); atual = ''; } };
    for (const b of barra.querySelectorAll('[data-f]')) b.onclick = () => focar(b.dataset.f);
    const mm = barra.querySelector('[data-mm]'); if (mm) mm.onclick = () => multimetro(); barra.querySelector('[data-x]').onclick = () => mostrarBarra(false); pintarBarra();
  }
  function pintarBarra() { for (const b of barra.querySelectorAll('[data-g]')) b.classList.toggle('on', b.dataset.g === grupo); for (const b of barra.querySelectorAll('[data-f]')) b.classList.toggle('on', b.dataset.f === atual); const mm = barra.querySelector('[data-mm]'); if (mm) mm.classList.toggle('on', medindo); }
  function mostrarBarra(v) { barra.hidden = !v; $('#bFocar').classList.toggle('on', v); guarda.poe('focos', v); aoMudarBarra(); }
  $('#bFocar').onclick = () => mostrarBarra(barra.hidden);

  // ---------------------------------------------------------------- toque nos aparelhos
  let t0 = 0, rep = null, avisado = false; const alvo = { n: 0 };
  function siAperta(k) { t0 = performance.now(); avisado = false; clearInterval(rep); rep = setInterval(() => { const s = (performance.now() - t0) / 1000; if (s > 1.3 && !avisado) { avisado = true; aviso(`Segure até 5 s: ajuste de vazão ${k}.`); } if (s >= 5) { clearInterval(rep); rep = null; t0 = 0; cmd({ t: 'campo', id: 'FSL', acao: 'agir', v: k }).then((r) => r.ok && aviso(`SI5000: ajuste de vazão ${k} feito.`, 'ok')); } }, 100); }
  function siSolta(k) { clearInterval(rep); rep = null; if (t0 && performance.now() - t0 < 1300) cmd({ t: 'campo', id: 'FSL', acao: 'agir', v: k === 'baixa' ? 'spMenos' : 'spMais' }); t0 = 0; }
  function kpAnda(d) { alvo.n = Math.max(80, Math.min(150, alvo.n + d)); cmd({ t: 'campo', id: 'TSHH', acao: 'cfg', campo: 'ajuste', valor: alvo.n }, true); }
  function zona(d) {
    const ap = d.fase === 'aperta', so = d.fase === 'solta', C = R() ? R().inst.campo : null; if (!C) return true;
    switch (d.acao) {
      case 'chave': cmd({ t: 'inst', id: d.id, acao: 'chave', v: R().inst.smar[d.id].chave === d.k ? null : d.k }, true); break;
      case 'vega': inst.tecla(d.k); break;
      case 'tampa': cena.tampa(d.id); break;
      case 'promag': cena.paginaFit(); break;
      case 'dil': { const v = C[d.id].v; cmd({ t: 'campo', id: d.id, acao: 'cfg', campo: d.k, valor: d.k === 'modo' ? (v.modo === 'A' ? 'B' : 'A') : v.sens === '0,7' ? '0,5' : '0,7' }); break; }
      case 'si': if (ap) siAperta(d.k); else if (so) siSolta(d.k); break;
      case 'kp': if (ap) { alvo.n = C.TSHH.v.ajuste; kpAnda(d.k); clearInterval(rep); const ini = performance.now(); rep = setInterval(() => { if (performance.now() - ini > 420) kpAnda(d.k); }, 110); } else if (so) { clearInterval(rep); rep = null; } break;
      case 'rearme': cmd({ t: 'campo', id: 'TSHH', acao: 'agir', v: 'rearme' }).then((r) => r.ok && aviso('Termostato rearmado.', 'ok')); break;
      case 'epack': cmd({ t: 'campo', id: 'TY', acao: 'agir', v: 't:' + d.k }, true); break;
      case 'hmi': if (ap || so) cmd({ t: 'tecla', k: d.k, v: ap }, true); break;
      case 'painel': cmd({ t: 'painel', id: d.id, v: d.v }).then((r) => { if (r.ok) mostrar(d); }); break;
      case 'info': mostrar(d); break;
      case 'ponto': porPonta(d.id); break;
      default: return false;
    }
    return true;
  }
  /** janelinha da peça do painel, com o estado ao vivo */
  function mostrar(d) {
    const pop = $('#pop'), k = d.id, e = DISP[k] ? [DISP[k].nome, DISP[k].txt] : k === 'BE' ? ['Botão de emergência', 'Contato NF em série com a bobina de subtensão do Q1 e com a bobina do K2. Destravar não religa nada: arme o Q1 à mão.'] : INFO3[k]; if (!e) return;
    pop.innerHTML = `<h4>${k === 'K10' ? 'K10…K15' : k === 'BE' ? 'BE-01' : k} · ${e[0]}</h4><p>${e[1]}</p><p><b id="popEst"></b></p><div class="linha"><button id="popFoco">Ver de perto</button>${k === 'Q1' || DISP[k] || k === 'BE' ? '<button class="pri" id="popLiga"></button>' : ''}</div>`;
    pop.dataset.k = k; $('#popFoco').onclick = () => { pop.hidden = true; focar(k, false); }; const l = $('#popLiga'); if (l) l.onclick = () => cmd({ t: 'painel', id: k });
    pop.hidden = false; pop.style.left = Math.min(innerWidth - 350, (d.x || innerWidth / 2) + 14) + 'px'; pop.style.top = Math.min(innerHeight - 240, (d.y || 200) + 10) + 'px'; pintarPop(); }
  function pintarPop() { const pop = $('#pop'), k = pop.dataset.k, e = $('#popEst'); if (pop.hidden || !e || !k || !R()) return; const p = R().painel, l = $('#popLiga');
    const t = k === 'BE' ? (p.BE ? 'APERTADO e travado' : 'livre') : k === 'Q1' ? (p.Q1 ? 'ligado' : p.disparo ? 'aberto pela bobina de subtensão (URMP)' : 'desligado') : k in DISP ? (p[k] ? (k === 'F10' ? 'fechado' : 'ligado') : k === 'F10' ? 'aberto' : 'desligado') : k === 'G1' ? (p.v24 ? '24 Vcc presentes' : 'sem saída') : k === 'SW1' ? (p.sw ? 'ligado' : 'sem alimentação') : k === 'K2' ? (R().k2 ? 'fechado' : 'aberto') : k === 'K10' ? '' : p.campo ? '24 Vcc de campo presentes' : 'sem os 24 Vcc de campo';
    if (e.textContent !== t) e.textContent = t; if (l) l.textContent = k === 'BE' ? (p.BE ? 'Destravar' : 'Apertar') : k === 'F10' ? (p.F10 ? 'Abrir' : 'Fechar') : p[k] ? 'Desligar' : 'Ligar'; }

  // ---------------------------------------------------------------- multímetro
  let medindo = false, ponta = 'a'; const mm = $('#multi');
  { const gr = {}; for (const [id, [nome, g]] of Object.entries(PTS)) (gr[g] = gr[g] || []).push([id, nome]);
    const ops = Object.entries(gr).map(([g, l]) => `<optgroup label="${g}">${l.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</optgroup>`).join('');
    mm.innerHTML = `<div class="mm-topo"><b>Multímetro</b><button id="mmX" title="Guardar o multímetro">×</button></div><div class="mm-lcd"><small id="mmModo"></small><b id="mmV">0,00</b><i id="mmU">V</i></div>
      <div class="mm-dial"><button data-md="vca">V~</button><button data-md="vcc">V⎓</button><button data-md="ma">mA⎓</button></div>
      <label class="mm-p a"><input type="radio" name="mmP" value="a" checked><i></i><select id="mmA">${ops}</select></label><label class="mm-p b"><input type="radio" name="mmP" value="b"><i></i><select id="mmB">${ops}</select></label><p id="mmTxt"></p>`; }
  // a janelinha anda: arraste pela barra de cima
  mm.querySelector('.mm-topo').addEventListener('pointerdown', (e) => { if (e.target.id === 'mmX') return; const r = mm.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, anda = (v) => { mm.style.right = 'auto'; mm.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, v.clientX - dx)) + 'px'; mm.style.top = Math.max(60, Math.min(innerHeight - 60, v.clientY - dy)) + 'px'; }, solta = () => { removeEventListener('pointermove', anda); removeEventListener('pointerup', solta); }; addEventListener('pointermove', anda); addEventListener('pointerup', solta); });
  $('#mmX').onclick = () => multimetro(false); for (const b of mm.querySelectorAll('[data-md]')) b.onclick = () => cmd({ t: 'painel', modo: b.dataset.md }, true);
  for (const x of mm.querySelectorAll('[name=mmP]')) x.onchange = () => { ponta = x.value; }; $('#mmA').onchange = (e) => cmd({ t: 'painel', a: e.target.value }, true); $('#mmB').onchange = (e) => cmd({ t: 'painel', b: e.target.value }, true);
  const porPonta = (id) => cmd({ t: 'painel', [ponta]: id }, true);
  function multimetro(v = !medindo) { medindo = v; mm.hidden = !v; cena.definir({ medindo: v }); if (v) { if (barra.hidden) mostrarBarra(true); if (grupo !== 'painel') { grupo = 'painel'; montarBarra(); } if (!R().porta) { cmd({ t: 'porta', v: true }, true); cena.vista('painelAberto'); } aviso('Multímetro na mão: escolha a ponta (vermelha ou preta) e clique num ponto dourado.'); } pintarBarra(); }
  function pintarMulti() { if (mm.hidden || !R()) return; const m = R().painel.med, br2 = (x) => (Math.abs(x) >= 100 ? x.toFixed(1) : x.toFixed(2)).replace('.', ','); $('#mmV').textContent = br2(m.v); $('#mmU').textContent = m.un; $('#mmModo').textContent = { vca: 'V~ · tensão alternada', vcc: 'V⎓ · tensão contínua', ma: 'mA⎓ · corrente em série' }[m.modo]; $('#mmTxt').textContent = m.txt;
    for (const b of mm.querySelectorAll('[data-md]')) b.classList.toggle('on', b.dataset.md === m.modo); if (document.activeElement !== $('#mmA')) $('#mmA').value = m.a; if (document.activeElement !== $('#mmB')) $('#mmB').value = m.b; $('#mmB').disabled = m.modo === 'ma'; }

  // ---------------------------------------------------------------- cartão do painel (aba Inversor)
  const cartao = h(`<div class="cartao" id="cPainel"><h3>Painel elétrico</h3><p class="nota">Os mesmos disjuntores do 3D: lá dentro, clique neles. Cada um tem a consequência do painel de verdade.</p><div class="pn-lista">${Object.entries(DISP).map(([k, d]) => `<button data-q="${k}" title="${d.txt}"><i></i><b>${k}</b><span>${d.nome.replace(/ \(.*/, '')}</span></button>`).join('')}<button data-q="BE" class="be" title="Emergência: derruba o Q1 e o K2"><i></i><b>BE-01</b><span>Emergência</span></button></div><p class="nota" id="pnSit"></p><div class="linha"><button id="pnVer">Ver o painel aberto</button><button id="pnMulti" class="pri">Multímetro</button></div></div>`);
  $('#aba-inv').append(cartao); for (const b of cartao.querySelectorAll('[data-q]')) b.onclick = () => cmd({ t: 'painel', id: b.dataset.q });
  cartao.querySelector('#pnVer').onclick = () => { cmd({ t: 'porta', v: true }, true); cena.vista('painelAberto'); }; cartao.querySelector('#pnMulti').onclick = () => multimetro(true);
  function pintarCartao() { const p = R().painel; for (const b of cartao.querySelectorAll('[data-q]')) { const k = b.dataset.q; b.classList.toggle('on', k === 'BE' ? !p.BE : p[k]); b.classList.toggle('al', k === 'BE' ? p.BE : k === 'Q1' && !!p.disparo); }
    const L = ['LSL-01', 'FSL-01', 'TSHH-01', 'BE-01'], c = p.cadeia, i = c.findIndex((x) => !x); const t = p.BE ? 'EMERGÊNCIA apertada.' : !p.v24 ? 'Sem 24 Vcc no painel.' : p.disparo && !p.Q1 ? 'Q1 aberto pela bobina de subtensão: religue à mão.' : R().k2 ? 'Cadeia do aquecedor fechada, K2 fechado.' : i < 0 ? 'Cadeia do aquecedor fechada; falta ligar a chave do aquecedor.' : i === 0 ? 'Sem os 24 Vcc de campo.' : `Cadeia do aquecedor aberta em ${L[i - 1]} (sem 24 V em X1:${20 + i}).`; $('#pnSit').textContent = R().falha === -1 && i > 0 ? 'Cadeia do aquecedor aberta: ache onde com o multímetro.' : t; }

  montarBarra(); mostrarBarra(guarda.le('focos', true));
  return { zona, focar, pintar(aba) { if (aba === 'inv') pintarCartao(); pintarMulti(); pintarPop(); }, multimetro };
}
