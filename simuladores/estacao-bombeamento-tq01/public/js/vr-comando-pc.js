// Comandar o óculos PELO COMPUTADOR: esta tela lê o teclado, o mouse e o controle ligado no PC e repassa ao celular pela rede.
// Serve em Android e iPhone do mesmo jeito, porque o celular não precisa enxergar controle nenhum. Igual para qualquer simulador do HUB.
// A câmera continua com a CABEÇA (giroscópio): daqui saem só andar, clicar e trocar de ponto. "Para a frente" é para onde a pessoa olha.
// Cada pessoa escolhe as suas teclas (janela "Configurar"); vai para o celular a AÇÃO ("x:frente"), não a tecla.

import { criarPadraoDeFabrica } from './vr-controle.js';

/** ação, nome na tela, teclado, mouse, controle ligado no PC */
const ACOES = [
  ['frente', 'Andar para a frente', 'k:ArrowUp', 'm2', 'a1-'],
  ['tras', 'Andar para trás', 'k:ArrowDown', 'm0', 'a1+'],
  ['agir', 'Clicar no que está na mira', 'k:Space', 'm1', 'b2'],
  ['ponto', 'Próximo ponto', 'k:Enter', 'r+', 'b0'],
  ['pontoAnt', 'Ponto anterior', 'k:Backspace', 'r-', 'b4'],
  ['esq', 'Girar o corpo para a esquerda', 'k:ArrowLeft', '', 'a0-'],
  ['dir', 'Girar o corpo para a direita', 'k:ArrowRight', '', 'a0+'],
  ['correr', 'Andar mais rápido (segurar)', 'k:ShiftLeft', '', 'b5'],
  ['recentrar', 'Recentrar', 'k:Home', '', 'b3'],
  ['painel', 'Mostrar o painel de informações', 'k:KeyP', '', 'b1'],
];
const MEIOS = ['k', 'm', 'g'], NOME_MEIO = { k: 'Teclado', m: 'Mouse', g: 'Controle no PC' };
const meioDe = (id) => (id[0] === 'k' ? 'k' : id[0] === 'm' || id[0] === 'r' ? 'm' : 'g');
// atalhos de reserva: valem enquanto a pessoa não usar a mesma tecla para outra coisa
const RESERVA = { 'k:KeyW': 'frente', 'k:KeyS': 'tras', 'k:KeyA': 'esq', 'k:KeyD': 'dir', 'k:ShiftRight': 'correr', 'k:NumpadEnter': 'ponto', b12: 'frente', b13: 'tras', b14: 'esq', b15: 'dir', b6: 'pontoAnt', b7: 'correr' };
const TECLA = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espaço', ShiftLeft: 'Shift esquerdo', ShiftRight: 'Shift direito', Backspace: 'Backspace', NumpadEnter: 'Enter do numérico' };
const nome = (id) => !id ? '—' : id[0] === 'k' ? TECLA[id.slice(2)] || id.slice(2).replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ') : id[0] === 'm' ? ['botão esquerdo', 'apertar a rodinha', 'botão direito'][id[1]] || 'botão ' + id[1] : id === 'r+' ? 'girar a rodinha para baixo' : id === 'r-' ? 'girar a rodinha para cima' : id[0] === 'b' ? 'botão ' + id.slice(1) : 'joystick ' + ({ 'a1-': '↑', 'a1+': '↓', 'a0-': '←', 'a0+': '→' }[id] || id.slice(1));
const TEXTO = (t) => t && (t.isContentEditable || /TEXTAREA|SELECT/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type)));

export function criarComandoPC({ onde, url = 'api/vr/controle', chave = 'vrPC' }) {
  // ---------------------------------------------------------------- escolha da pessoa: tecla de cada ação e o que usar
  const padrao = () => ({ usar: { k: true, m: true, g: true }, mapa: Object.fromEntries(ACOES.map(([a, , k, m, g]) => [a, { k, m, g }])) });
  let cfg = padrao(); try { const g = JSON.parse(localStorage.getItem(chave) || 'null'); if (g) { Object.assign(cfg.usar, g.usar); for (const [a] of ACOES) Object.assign(cfg.mapa[a], g.mapa && g.mapa[a]); } } catch (e) { /* fica o padrão */ }
  const guardar = () => { try { localStorage.setItem(chave, JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
  function acaoDe(id) { const m = meioDe(id); if (!cfg.usar[m]) return null; for (const [a] of ACOES) if (cfg.mapa[a][m] === id) return a; return RESERVA[id] || null; }

  // ---------------------------------------------------------------- envio
  const ativos = new Map(); let novos = [], ligado = false, manual = false, parado = false, temOculos = false, seq = Date.now(), indo = false, tEnvio = 0, sujo = false, relogio = null, tRoda = 0, captura = null;
  const aperta = (id, v = 1) => { if (captura) { captura(id); return; } if (!acaoDe(id)) return; const a = ativos.get(id); if (a === undefined) { novos.push('x:' + acaoDe(id)); ativos.set(id, v); manda(true); } else if (Math.abs(a - v) > 0.12) { ativos.set(id, v); sujo = true; } };
  const solta = (id) => { if (ativos.delete(id)) manda(true); };
  const limpa = () => { if (ativos.size) { ativos.clear(); manda(true); } };
  function seguradas() { const s = new Map(); for (const [id, v] of ativos) { const a = acaoDe(id); if (a) s.set('x:' + a, Math.max(v, s.get('x:' + a) || 0)); } return [...s]; }
  async function manda(ja) {                                                     // um envio de cada vez, em ordem; o que mudar no meio vai no próximo
    if (!ligado) return; if (indo) { sujo = sujo || ja; return; }
    indo = true; sujo = false; tEnvio = performance.now(); const n = novos.splice(0, 12);
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: ++seq, s: seguradas(), n }) }); if (!r.ok) throw new Error(); } catch (e) { novos = n.concat(novos).slice(-6); }
    indo = false; if (sujo) manda(true);
  }
  const gpVisto = new Set(), fabrica = criarPadraoDeFabrica({ chave });
  function gamepads() {
    let gps = []; try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return; }
    const on = (id, v) => { if (captura) { if (!gpVisto.has(id)) { gpVisto.add(id); aperta(id, v); } } else { gpVisto.add(id); aperta(id, v); } }, off = (id) => { gpVisto.delete(id); solta(id); };
    const vivos = new Map(); for (const g of gps) { if (!g) continue;
      if (fabrica.serve(g)) { for (const [id, v] of fabrica.ler(g)) vivos.set(id, v); continue; }                       // controle tipo VR Box: já chega arrumado, com A = b0
      (g.axes || []).forEach((v, i) => { if (i < 8 && v && Math.abs(v) <= 1.01) vivos.set(`a${i}${v > 0 ? '+' : '-'}`, Math.min(1, Math.abs(v))); });
      (g.buttons || []).forEach((b, i) => { if (b.pressed || b.value > 0.5) vivos.set('b' + i, 1); }); }
    for (const id of [...gpVisto]) if (!(vivos.get(id) > 0.25)) off(id);
    for (const [id, v] of vivos) if (id[0] === 'b' || v > (gpVisto.has(id) ? 0.25 : 0.45)) on(id, v);
  }

  // ---------------------------------------------------------------- barra em cima do 3D
  const barra = document.createElement('div'); barra.className = 'pc-barra'; barra.hidden = true; barra.setAttribute('role', 'status');
  barra.innerHTML = '<i></i><div class="pc-txt"><b>Comandando o óculos por este PC</b><span class="pc-dica"></span><span class="pc-aviso">O teclado está em outra janela: clique aqui</span></div><button class="btn pc-mouse"></button><button class="btn pc-conf">Configurar</button><button class="btn pc-parar">Parar</button><button class="esp-mini pc-mini" title="Ocultar ou mostrar esta barra" aria-label="Ocultar ou mostrar esta barra">–</button>';
  onde.append(barra); const q = (s) => barra.querySelector(s), preso = () => document.pointerLockElement === barra;
  function dica() {
    const m = cfg.mapa, u = cfg.usar, p = (a) => [u.k && m[a].k && `<kbd>${nome(m[a].k)}</kbd>`, u.m && m[a].m && preso() && `<kbd>${nome(m[a].m)}</kbd>`].filter(Boolean).join(' ou ') || '—';
    q('.pc-dica').innerHTML = `Frente ${p('frente')} · Trás ${p('tras')} · Clica ${p('agir')} · Próximo ponto ${p('ponto')}`;
    q('.pc-mouse').hidden = !u.m; q('.pc-mouse').textContent = preso() ? 'Mouse ligado (Esc solta)' : 'Ligar o mouse';
  }
  function volta() { gamepads(); if (sujo || performance.now() - tEnvio > 250) manda(); const f = document.hasFocus(); barra.classList.toggle('sem', !f); if (!f) for (const id of [...ativos.keys()]) if (!/^[ab]\d/.test(id)) solta(id); }
  const roda = () => { if ((ligado || captura) && !relogio) relogio = setInterval(volta, 40); else if (!ligado && !captura) { clearInterval(relogio); relogio = null; } };
  function ajusta() {
    const on = (temOculos && !parado) || manual; if (on === ligado) return;
    if (on) { ligado = true; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); manda(true); }
    else { ativos.clear(); novos = []; manda(true); ligado = false; if (preso()) document.exitPointerLock(); }
    roda(); barra.hidden = !on; dica();
  }
  const mouse = () => { if (!cfg.usar.m || preso()) return; try { const r = barra.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* o navegador não prende o mouse */ } };

  // ---------------------------------------------------------------- o que a pessoa aperta (em captura: na frente dos botões da tela)
  const pegaRato = () => preso() || captura;
  window.addEventListener('keydown', (e) => {
    if (captura) { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') fimCaptura(); else if (!e.repeat && !/^(Tab|F\d+|Meta.*|Control.*|Alt.*)$/.test(e.code)) aperta('k:' + e.code); return; }
    if (!jan.hidden) { if (e.code === 'Escape') { e.stopImmediatePropagation(); fecha(); } return; }
    if (!ligado || TEXTO(e.target) || e.ctrlKey || e.altKey || e.metaKey || !acaoDe('k:' + e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) aperta('k:' + e.code);           // o Espaço não aciona o botão da tela que estiver selecionado
  }, true);
  window.addEventListener('keyup', (e) => { const id = 'k:' + e.code; if (ativos.has(id)) { e.preventDefault(); e.stopImmediatePropagation(); } solta(id); }, true);
  window.addEventListener('mousedown', (e) => { if (!pegaRato()) return; if (captura && e.target.closest && e.target.closest('.pcj-fim')) return; e.preventDefault(); e.stopImmediatePropagation(); aperta('m' + e.button); }, true);
  window.addEventListener('mouseup', (e) => { solta('m' + e.button); }, true);
  let tCap = 0; for (const ev of ['click', 'auxclick', 'contextmenu']) window.addEventListener(ev, (e) => { if (preso() || performance.now() - tCap < 400) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // o clique que serviu para configurar não aperta nada
  window.addEventListener('wheel', (e) => { if (!pegaRato() || !e.deltaY) return; e.preventDefault(); if (performance.now() - tRoda < 500) return; tRoda = performance.now(); const id = e.deltaY > 0 ? 'r+' : 'r-'; if (captura) captura(id); else if (acaoDe(id)) { novos.push('x:' + acaoDe(id)); manda(true); } }, { capture: true, passive: false });
  document.addEventListener('pointerlockchange', () => { dica(); if (!preso()) for (const id of [...ativos.keys()]) if (id[0] === 'm') solta(id); });
  q('.pc-mouse').onclick = (e) => { e.currentTarget.blur(); mouse(); }; q('.pc-conf').onclick = () => abre(); q('.pc-parar').onclick = () => { manual = false; parado = true; ajusta(); }; q('.pc-mini').onclick = (e) => { e.currentTarget.blur(); barra.classList.toggle('mini'); };
  window.addEventListener('pagehide', limpa);

  // ---------------------------------------------------------------- janela "Configurar": cada pessoa com as suas teclas
  const jan = document.createElement('div'); jan.className = 'vr-fundo pcj'; jan.hidden = true; document.body.append(jan);
  function desenha(msg = '') {
    jan.innerHTML = `<div class="vr-janela" role="dialog" aria-modal="true" aria-label="Teclas do óculos"><button class="vr-x pcj-fim" title="Fechar" aria-label="Fechar">×</button><h2>Comando do óculos por este PC</h2>
      <p class="pcj-in">A <b>cabeça</b> gira a câmera, como sempre. Aqui você escolhe o que <b>anda</b> e o que <b>clica</b>. Andar para a frente é ir para onde você está olhando.</p>
      <div class="pcj-usar"><b>Quero usar:</b>${MEIOS.map((m) => `<label><input type="checkbox" data-usar="${m}" ${cfg.usar[m] ? 'checked' : ''}> ${NOME_MEIO[m]}</label>`).join('')}</div>
      <p class="pcj-msg" role="status">${msg || 'Clique num quadrinho e aperte a tecla, o botão do mouse ou o botão do controle que você quer.'}</p>
      <table><thead><tr><th>Ação</th>${MEIOS.map((m) => `<th class="${cfg.usar[m] ? '' : 'nao'}">${NOME_MEIO[m]}</th>`).join('')}</tr></thead><tbody>${ACOES.map(([a, t]) => `<tr><td>${t}</td>${MEIOS.map((m) => `<td class="${cfg.usar[m] ? '' : 'nao'}"><button data-a="${a}" data-m="${m}" ${cfg.usar[m] ? '' : 'disabled'}>${nome(cfg.mapa[a][m])}</button></td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="pcj-bt"><button class="btn pcj-padrao">Voltar ao padrão</button><button class="btn go pcj-fim">Pronto</button></div></div>`;
    for (const b of jan.querySelectorAll('.pcj-fim')) b.onclick = fecha;
    jan.querySelector('.pcj-padrao').onclick = () => { cfg = padrao(); guardar(); desenha('Voltou ao padrão.'); };
    for (const c of jan.querySelectorAll('[data-usar]')) c.onchange = () => { cfg.usar[c.dataset.usar] = c.checked; if (!MEIOS.some((m) => cfg.usar[m])) cfg.usar[c.dataset.usar] = true; guardar(); limpa(); desenha(); };
    for (const b of jan.querySelectorAll('[data-a]')) b.onclick = () => pede(b);
  }
  function pede(b0) {
    const { a, m } = b0.dataset; desenha(); const b = jan.querySelector(`[data-a=${a}][data-m=${m}]`), t = ACOES.find((x) => x[0] === a)[1]; b.classList.add('espera'); b.textContent = 'aperte…'; jan.querySelector('.pcj-msg').textContent = `"${t}": ${{ k: 'aperte a tecla', m: 'aperte o botão do mouse ou gire a rodinha', g: 'aperte o botão ou mexa o joystick' }[m]}. Esc cancela.`;
    captura = (id) => {
      if (meioDe(id) !== m) return; const segurar = (x) => ['frente', 'tras', 'esq', 'dir', 'correr'].includes(x); if (id[0] === 'r' && segurar(a)) { jan.querySelector('.pcj-msg').textContent = 'A rodinha não dá para segurar: para andar, use um botão.'; return; }
      const dono = ACOES.find((x) => x[0] !== a && cfg.mapa[x[0]][m] === id); const velho = cfg.mapa[a][m], fica = dono && !(velho[0] === 'r' && segurar(dono[0])) ? velho : ''; if (dono) cfg.mapa[dono[0]][m] = fica; cfg.mapa[a][m] = id; /* já usado: os dois trocam de lugar */ guardar(); fimCaptura(`"${t}" agora é: ${nome(id)}.` + (dono ? ` Trocou de lugar: "${dono[1]}" ficou com ${fica ? nome(fica) : 'nada'}.` : ''));
    }; roda();
  }
  function fimCaptura(msg) { captura = null; tCap = performance.now(); limpa(); roda(); desenha(msg); }
  function abre() { if (preso()) document.exitPointerLock(); limpa(); desenha(); jan.hidden = false; }
  function fecha() { captura = null; roda(); jan.hidden = true; dica(); }
  dica();

  return {
    /** botão "Comandar por este computador" */
    ligar() { manual = true; parado = false; ajusta(); window.focus(); mouse(); },
    configurar: abre,
    /** avisa quantos óculos estão no modo "pelo computador": o comando liga e desliga sozinho */
    oculos(n) { const tem = n > 0; if (tem === temOculos) return; if (tem) parado = false; else manual = false; temOculos = tem; ajusta(); },
    ligado: () => ligado,
  };
}
