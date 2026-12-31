// Núcleo da realidade virtual: comandar o óculos PELO TECLADO E PELO MOUSE DO PC. Esta tela lê as teclas e o mouse e repassa ao celular pela rede.
// Igual para qualquer simulador do HUB (o mestre é um arquivo único). Sem dependências. O CSS (.pc-barra, .pcj) é o do tela-vr.css do simulador.
// O mouse é opcional: só vale depois de "Usar o mouse" (o navegador prende o ponteiro; Esc solta). Mexer para o lado vira o corpo, aos saltos.
// Se o ponteiro se soltar (Esc, troca de janela) ou se o navegador não deixar prender, os botões continuam andando com o mouse em cima do 3D, e o clique prende de novo.
// Os botões esquerdo e direito JUNTOS viram de costas (180 graus): de frente vira de costas, de costas volta para a frente. Pedido do Samuel em 30/12/2026.
// Serve em Android e iPhone do mesmo jeito, porque o celular não precisa enxergar nada. Não há controle Bluetooth: foi retirado (não funcionou).
// A câmera continua com a CABEÇA (giroscópio): daqui saem andar, virar o corpo, clicar e trocar de ponto. "Para a frente" é para onde a pessoa olha.
// Cada pessoa escolhe as suas teclas (janela "Configurar teclas"); vai para o celular a AÇÃO ("x:frente"), não a tecla.
//
//   import { criarComandoPC } from './vr-nucleo/comando-pc.js';
//   const comandoPC = criarComandoPC({ onde: document.querySelector('#host3d') });   // onde a barra aparece (por cima do 3D)
//   comandoPC.ligar();        // botão "Usar só o teclado"          comandoPC.ligar(true);   // "Usar o teclado e o mouse"
//   comandoPC.configurar();   // janela das teclas                 comandoPC.oculos(n);     // n óculos no modo "pelo PC": liga e desliga sozinho

/** ação, nome na tela, tecla, mouse (m0 esquerdo, m1 rodinha apertada, m2 direito, m3 lateral, r+ e r- rodinha girando) */
const ACOES = [
  ['frente', 'Andar para a frente', 'k:ArrowUp', 'm2'],
  ['tras', 'Andar para trás', 'k:ArrowDown', 'm0'],
  ['agir', 'Clicar no que está na mira', 'k:Space', 'm1'],
  ['ponto', 'Próximo ponto', 'k:Enter', 'r+'],
  ['pontoAnt', 'Ponto anterior', 'k:Backspace', 'r-'],
  ['esq', 'Virar para a esquerda (segurar continua)', 'k:ArrowLeft'],
  ['dir', 'Virar para a direita (segurar continua)', 'k:ArrowRight'],
  ['costas', 'Virar de costas (meia-volta)', 'k:KeyV', 'm3'],
  ['mesa', 'Abrir ou fechar a mesa de comandos', 'k:KeyC'],
  ['correr', 'Andar mais rápido (segurar)', 'k:ShiftLeft'],
  ['recentrar', 'Recentrar', 'k:Home'],
  ['painel', 'Mostrar o painel de informações', 'k:KeyP'],
];
// atalhos de reserva: valem enquanto a pessoa não usar a mesma tecla para outra coisa
const RESERVA = { 'k:KeyW': 'frente', 'k:KeyS': 'tras', 'k:KeyA': 'esq', 'k:KeyD': 'dir', 'k:ShiftRight': 'correr', 'k:NumpadEnter': 'ponto', 'k:End': 'costas' };
const TECLA = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espaço', ShiftLeft: 'Shift esquerdo', ShiftRight: 'Shift direito', Backspace: 'Backspace', NumpadEnter: 'Enter do numérico' };
const SEGURA = ['frente', 'tras', 'correr'], PASSO = 130;                                  // ações de segurar; quanto o mouse anda (px) para virar um passo
const RATO = { m0: 'botão esquerdo', m1: 'apertar a rodinha', m2: 'botão direito', m3: 'botão lateral', m4: 'outro botão lateral', 'r+': 'rodinha para baixo', 'r-': 'rodinha para cima' };
const nome = (id) => (!id ? '—' : RATO[id] || TECLA[id.slice(2)] || id.slice(2).replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '));
const TEXTO = (t) => t && (t.isContentEditable || /TEXTAREA|SELECT/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type)));

/**
 * @param onde    elemento onde a barra aparece (por cima do 3D)   @param [sala]  sala (simuladores com sessão)
 * @param [url]   rota do servidor                                 @param [chave] nome do armazenamento das teclas neste navegador
 */
export function criarComandoPC({ onde, url = 'api/vr/controle', chave = 'vrPC', sala = '' }) {
  // ---------------------------------------------------------------- a tecla de cada ação (guardada neste navegador)
  const padrao = () => Object.fromEntries(ACOES.map(([a, , k]) => [a, k])), padraoM = () => Object.fromEntries(ACOES.map(([a, , , m]) => [a, m || '']));
  let mapa = padrao(), rato = padraoM(), virar = true; try { const g = JSON.parse(localStorage.getItem(chave) || 'null'); if (g && g.mapa) for (const [a] of ACOES) { const k = g.mapa[a] && g.mapa[a].k; if (typeof k === 'string') mapa[a] = k; else if (ACOES.some(([o]) => o !== a && g.mapa[o] && g.mapa[o].k === mapa[a])) mapa[a] = ''; /* ação nova, e a tecla dela já é de outra: fica sem tecla até a pessoa escolher */ }
    if (g && g.mapa) { for (const [a] of ACOES) { const m = g.mapa[a] && g.mapa[a].m; if (typeof m === 'string' && (m === '' || RATO[m] && !(m[0] === 'r' && SEGURA.includes(a)))) rato[a] = m; } for (const [a] of ACOES) if (rato[a] && ACOES.some(([o]) => o !== a && rato[o] === rato[a]) && !(g.mapa[a] && g.mapa[a].m)) rato[a] = ''; for (const a of ['frente', 'tras']) if (!rato[a]) { const m = padraoM()[a], livre = ACOES.every(([o]) => rato[o] !== m) ? m : ['m2', 'm0', 'm3', 'm4', 'm1'].find((x) => ACOES.every(([o]) => rato[o] !== x)); rato[a] = livre || m; if (!livre) for (const [o] of ACOES) if (o !== a && rato[o] === m) rato[o] = ''; }   /* andar nunca fica sem botão */ virar = g.virar !== false; } } catch (e) { /* fica o padrão */ }
  const guardar = () => { try { localStorage.setItem(chave, JSON.stringify({ virar, mapa: Object.fromEntries(ACOES.map(([a]) => [a, { k: mapa[a], m: rato[a] }])) })); } catch (e) { /* sem armazenamento */ } };
  function acaoDe(id) { for (const [a] of ACOES) if (mapa[a] === id || rato[a] === id) return a; return RESERVA[id] || null; }

  // ---------------------------------------------------------------- envio
  const ativos = new Set(); let novos = [], ligado = false, manual = false, parado = false, temOculos = false, seq = Date.now(), indo = false, tEnvio = 0, sujo = false, relogio = null, quer = false, captura = null, capM = false, tRoda = 0, tCap = 0;
  const aperta = (id) => { if (ativos.has(id)) return; ativos.add(id); novos.push('x:' + acaoDe(id)); manda(true); };
  const toque = (a) => { novos.push('x:' + a); manda(true); };
  const solta = (id) => { if (ativos.delete(id)) manda(true); };
  const limpa = () => { if (ativos.size) { ativos.clear(); manda(true); } };
  const seguradas = () => [...new Set([...ativos].map(acaoDe).filter(Boolean))].map((a) => ['x:' + a, 1]);
  async function manda(ja) {                                                     // um envio de cada vez, em ordem; o que mudar no meio vai no próximo
    if (!ligado) return; if (indo) { sujo = sujo || ja; return; }
    indo = true; sujo = false; tEnvio = performance.now(); const n = novos.splice(0, 12);
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sala, q: ++seq, s: seguradas(), n }) }); if (!r.ok) throw new Error(); } catch (e) { novos = n.concat(novos).slice(-6); }
    indo = false; if (sujo) manda(true);
  }

  // ---------------------------------------------------------------- barra em cima do 3D
  const barra = document.createElement('div'); barra.className = 'pc-barra'; barra.hidden = true; barra.setAttribute('role', 'status');
  barra.innerHTML = '<i></i><div class="pc-txt"><b>Comandando o óculos por este PC</b><span class="pc-dica"></span><span class="pc-aviso">O teclado está em outra janela: clique aqui</span></div><button class="btn pc-mouse"></button><button class="btn pc-conf">Configurar</button><button class="btn pc-parar">Parar</button><button class="esp-mini pc-mini" title="Ocultar ou mostrar esta barra" aria-label="Ocultar ou mostrar esta barra">–</button>';
  onde.append(barra); const q = (s) => barra.querySelector(s), preso = () => document.pointerLockElement === barra;
  /** o que está indo para o óculos agora: a pessoa vê na tela se o botão dela chegou */
  const FAZ = { frente: 'andando para a frente', tras: 'andando para trás', agir: 'clicando' }; let faz = ''; function mostraFaz() { const f = seguradas().map(([x]) => FAZ[x.slice(2)]).filter(Boolean).join(' · '); if (f === faz) return; faz = f; q('.pc-txt b').textContent = f ? 'Óculos: ' + f : 'Comandando o óculos por este PC'; }
  function dica() { q('.pc-mouse').textContent = preso() ? 'Mouse ligado (Esc solta)' : quer ? 'Prender o mouse' : 'Usar o mouse';
    const k = (a) => (mapa[a] ? `<kbd>${nome(mapa[a])}</kbd>` : '—');
    if (preso() || quer) { const p = (a) => (rato[a] ? `<kbd>${nome(rato[a])}</kbd>` : '—'); q('.pc-dica').innerHTML = `${preso() ? '' : 'Mouse solto: use em cima do 3D, o clique prende de novo · '}${virar ? 'Vira: <kbd>mexer para o lado</kbd> · ' : ''}Frente ${p('frente')} · Trás ${p('tras')} · De costas <kbd>esquerdo + direito juntos</kbd> · Clica ${p('agir')} · Próximo ponto ${p('ponto')} · Comandos ${k('mesa')}`; return; }
    const p = (a) => (mapa[a] ? `<kbd>${nome(mapa[a])}</kbd>` : '—'); q('.pc-dica').innerHTML = `Frente ${p('frente')} · Trás ${p('tras')} · Vira ${p('esq')} ${p('dir')} · De costas ${p('costas')} · Clica ${p('agir')} · Comandos ${p('mesa')} · Próximo ponto ${p('ponto')}`; }
  function volta() { mostraFaz(); if (sujo || performance.now() - tEnvio > 250) manda(); const f = document.hasFocus(); barra.classList.toggle('sem', !f); if (!f) limpa(); }
  const TOLERA = 5000; let tSumiu = 0;   // ms sem notícia do óculos (além dos 3 s do servidor) antes de encerrar o comando
  function ajusta() {
    const on = (temOculos && !parado) || manual; if (on === ligado) return;
    if (on) { ligado = true; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); manda(true); relogio = setInterval(volta, 40); }
    else { ativos.clear(); novos = []; manda(true); ligado = false; clearInterval(relogio); quer = false; mostraFaz(); if (preso()) document.exitPointerLock(); }
    barra.hidden = !on; dica();
    // a vista 3D pode estar oculta nesta tela (aba 2D, painel recolhido): aí a barra fica solta no canto da janela, para nunca sumir
    if (on) { const some = !onde.isConnected || onde.getClientRects().length === 0; if (some !== barra.classList.contains('solta')) { barra.classList.toggle('solta', some); (some ? document.body : onde).append(barra); } }
  }
  const mouse = () => { quer = true; dica(); if (preso()) return; try { const r = barra.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* o navegador não prende o mouse */ } };
  q('.pc-mouse').onclick = (e) => { e.currentTarget.blur(); mouse(); }; q('.pc-conf').onclick = () => abre(); q('.pc-parar').onclick = () => { manual = false; parado = true; ajusta(); }; q('.pc-mini').onclick = (e) => { e.currentTarget.blur(); barra.classList.toggle('mini'); };
  window.addEventListener('pagehide', limpa);

  // ---------------------------------------------------------------- as teclas (na frente dos botões da tela)
  window.addEventListener('keydown', (e) => {
    if (captura) { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') fimCaptura(); else if (!e.repeat && !capM && !/^(Tab|F\d+|Meta.*|Control.*|Alt.*)$/.test(e.code)) captura('k:' + e.code); return; }
    if (!jan.hidden) { if (e.code === 'Escape') { e.stopImmediatePropagation(); fecha(); } return; }
    if (!ligado || TEXTO(e.target) || e.ctrlKey || e.altKey || e.metaKey || !acaoDe('k:' + e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) aperta('k:' + e.code);           // o Espaço não aciona o botão da tela que estiver selecionado
  }, true);
  window.addEventListener('keyup', (e) => { const id = 'k:' + e.code; if (ativos.has(id)) { e.preventDefault(); e.stopImmediatePropagation(); } solta(id); }, true);

  // ---------------------------------------------------------------- o mouse, com o ponteiro preso (ou escolhendo um botão na janela)
  const naCena = (e) => ligado && !captura && jan.hidden && e.target instanceof Node && onde.contains(e.target) && !barra.contains(e.target) && !e.target.closest('button, a, input, select, textarea, label, summary, [role=button]');    // com o mouse livre, vale em cima do 3D (os botões da tela continuam sendo botões)
  const vale = (e) => preso() || (quer && naCena(e)), pega = (e) => vale(e) || (captura && capM); let ax = 0, ay = 0, tMove = 0, tVirou = 0;
  // esquerdo e direito juntos = meia-volta. O primeiro dos dois espera um instante (JUNTOS ms) antes de andar, para a pessoa não dar um passo ao virar
  const JUNTOS = 90; let par = false, espera = null;
  const largaEspera = () => { if (!espera) return null; clearTimeout(espera.t); const { id } = espera; espera = null; return id; };
  const comecaEspera = (id) => { largaEspera(); espera = { id, t: setTimeout(() => { espera = null; if ((preso() || quer) && acaoDe(id)) aperta(id); }, JUNTOS) }; };
  function meiaVolta(e) { par = true; largaEspera(); ativos.delete('m0'); ativos.delete('m2'); ax = ay = 0; tVirou = e.timeStamp + 250; tCap = performance.now(); toque('costas'); }
  window.addEventListener('mousedown', (e) => {
    if (!captura && (e.buttons & 3) === 3 && (preso() || naCena(e))) { e.preventDefault(); e.stopImmediatePropagation(); if (!par) meiaVolta(e); return; }
    par = false; if (!pega(e) || (captura && e.target.closest && e.target.closest('.pcj-fim'))) return; e.preventDefault(); e.stopImmediatePropagation(); const id = 'm' + e.button; if (!captura && !preso()) mouse();
    if (captura) captura(id); else if (e.button === 0 || e.button === 2) comecaEspera(id); else if (acaoDe(id)) aperta(id);
  }, true);
  window.addEventListener('pointerdown', (e) => { if (!preso() && quer && naCena(e)) e.stopImmediatePropagation(); }, true);        // andando com o mouse solto, o 3D desta tela não gira junto
  window.addEventListener('mouseup', (e) => {
    if (preso()) { e.preventDefault(); e.stopImmediatePropagation(); } const id = 'm' + e.button;
    if (par) { tCap = performance.now(); if (!(e.buttons & 3)) par = false; return; }                         // só volta a andar depois de soltar os dois
    if (espera && espera.id === id) { largaEspera(); if ((preso() || quer) && acaoDe(id)) aperta(id); }                  // toque rápido: vale como antes
    solta(id);
  }, true);
  for (const ev of ['click', 'auxclick', 'contextmenu']) window.addEventListener(ev, (e) => { if (preso() || (quer && naCena(e)) || performance.now() - tCap < 400) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // o clique que serviu para configurar não aperta nada
  window.addEventListener('wheel', (e) => { if (!pega(e) || !e.deltaY) return; e.preventDefault(); if (performance.now() - tRoda < 500) return; tRoda = performance.now(); const id = e.deltaY > 0 ? 'r+' : 'r-'; if (captura) captura(id); else if (acaoDe(id)) toque(acaoDe(id)); }, { capture: true, passive: false });
  window.addEventListener('mousemove', (e) => {                                                          // para o lado = virar o corpo, um passo de cada vez; tremida e movimento para cima ou para baixo não contam
    if (!(preso() || (semPreso && vale(e))) || !virar || !ligado || par) return; const t = e.timeStamp, passo = [...ativos].some((x) => x[0] === 'm') ? PASSO * 1.6 : PASSO; if (t - tMove > 450) ax = ay = 0;   /* andando com o botão apertado a mão escorrega: pede um movimento maior */ tMove = t; ax += e.movementX || 0; ay += Math.abs(e.movementY || 0);
    if (Math.abs(ax) < passo || Math.abs(ax) < ay) return; if (t - tVirou < 220) { ax = Math.sign(ax) * passo; return; } tVirou = t; toque(ax > 0 ? 'mdir' : 'mesq'); ax = ay = 0;   // ação própria: o celular recusa se o rosto estiver virando
  }, true);
  let semPreso = false; document.addEventListener('pointerlockerror', () => { semPreso = true; dica(); });          // este navegador não prende o ponteiro: o mouse vale em cima do 3D
  document.addEventListener('pointerlockchange', () => { if (preso()) semPreso = false; ax = ay = 0; par = false; if (!preso()) largaEspera(); /* prendeu agora: o botão que prendeu continua valendo */ dica(); if (!preso()) for (const id of [...ativos]) if (id[0] === 'm') solta(id); });

  // ---------------------------------------------------------------- janela "Configurar"
  const jan = document.createElement('div'); jan.className = 'vr-fundo pcj'; jan.hidden = true; document.body.append(jan);
  function desenha(msg = '') {
    jan.innerHTML = `<div class="vr-janela" role="dialog" aria-modal="true" aria-label="Teclas do óculos"><button class="vr-x pcj-fim" title="Fechar" aria-label="Fechar">×</button><h2>Teclas do óculos</h2>
      <p class="pcj-in">A <b>cabeça</b> gira a câmera, como sempre. O PC <b>anda</b>, <b>vira o corpo</b> e <b>clica</b>. Andar para a frente é ir para onde você está olhando.</p>
      <p class="pcj-msg" role="status">${msg || 'Clique num quadrinho e aperte a tecla ou o botão do mouse que você quer.'}</p>
      <table><thead><tr><th>Ação</th><th>Tecla</th><th>Mouse</th></tr></thead><tbody>${ACOES.map(([a, t]) => `<tr><td>${t}</td><td><button data-a="${a}" data-m="k">${nome(mapa[a])}</button></td><td>${a === 'esq' || a === 'dir' ? `<span class="pcj-fixo">${virar ? 'mexer para ' + (a === 'esq' ? 'a esquerda' : 'a direita') : '—'}</span>` : `<button data-a="${a}" data-m="m">${nome(rato[a])}</button>`}</td></tr>`).join('')}</tbody></table>
      <p class="pcj-in">No mouse, apertar o botão <b>esquerdo e o direito juntos</b> vira de costas (180°). De novo, volta para a frente.</p>
      <label class="pcj-virar"><input type="checkbox" ${virar ? 'checked' : ''}> Virar o corpo mexendo o mouse para os lados</label>
      <div class="pcj-bt"><button class="btn pcj-padrao">Voltar ao padrão</button><button class="btn go pcj-fim">Pronto</button></div></div>`;
    for (const b of jan.querySelectorAll('.pcj-fim')) b.onclick = fecha;
    jan.querySelector('.pcj-padrao').onclick = () => { mapa = padrao(); rato = padraoM(); virar = true; guardar(); captura = null; desenha('Voltou ao padrão.'); };
    for (const b of jan.querySelectorAll('[data-a]')) b.onclick = () => pede(b.dataset.a, b.dataset.m);
    jan.querySelector('.pcj-virar input').onchange = (e) => { virar = e.target.checked; guardar(); desenha(); };
  }
  function pede(a, meio) {
    const M = meio === 'm' ? rato : mapa; captura = null; desenha(); capM = meio === 'm'; const b = jan.querySelector(`[data-a=${a}][data-m=${meio}]`), t = ACOES.find((x) => x[0] === a)[1]; b.classList.add('espera'); b.textContent = 'aperte…'; jan.querySelector('.pcj-msg').textContent = `"${t}": ${capM ? 'aperte o botão do mouse ou gire a rodinha' : 'aperte a tecla'}. Esc cancela.`;
    captura = (id) => {
      if (id[0] === 'r' && SEGURA.includes(a)) { jan.querySelector('.pcj-msg').textContent = 'A rodinha não dá para segurar: para andar, use um botão.'; return; }
      const dono = ACOES.find((x) => x[0] !== a && M[x[0]] === id), velho = dono && M[a][0] === 'r' && SEGURA.includes(dono[0]) ? '' : M[a]; if (dono) M[dono[0]] = velho; M[a] = id; /* já usado: os dois trocam de lugar */ guardar();
      fimCaptura(`"${t}" agora é: ${nome(id)}.` + (dono ? ` Trocou de lugar: "${dono[1]}" ficou com ${velho ? nome(velho) : 'nada'}.` : ''));
    };
  }
  function fimCaptura(msg) { captura = null; tCap = performance.now(); desenha(msg); }
  function abre() { if (preso()) document.exitPointerLock(); limpa(); desenha(); jan.hidden = false; }
  function fecha() { captura = null; jan.hidden = true; dica(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  dica();

  return {
    /** botões "Só o teclado" e "Teclado e mouse" */
    ligar(comMouse) { manual = true; parado = false; ajusta(); window.focus(); if (comMouse) mouse(); else { quer = false; if (preso()) document.exitPointerLock(); dica(); } },
    configurar: abre,
    /** avisa quantos óculos estão no modo "por este PC": o comando liga e desliga sozinho */
    oculos(n) {
      const tem = n > 0; if (tem) { clearTimeout(tSumiu); tSumiu = 0; if (temOculos) return; parado = false; temOculos = true; ajusta(); return; }
      if (!temOculos || tSumiu) return; tSumiu = setTimeout(() => { tSumiu = 0; manual = false; temOculos = false; ajusta(); }, TOLERA);   // uma engasgada do Wi-Fi não solta o mouse nem tira a barra
    },
    ligado: () => ligado,
  };
}
