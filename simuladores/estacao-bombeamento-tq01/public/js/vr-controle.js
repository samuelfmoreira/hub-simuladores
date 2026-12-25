// Controle Bluetooth da realidade virtual (tipo VR Box), igual para qualquer simulador do HUB.
//
// O mesmo controle fala línguas diferentes conforme a chave lateral:
//   - ANDROID: aparece como gamepad (joystick com eixos e botões numerados) ou como teclas soltas;
//   - IOS: o iPhone não aceita esse gamepad. No modo jogo o controle se apresenta como TECLADO e manda letras (padrão iCade):
//     uma letra quando aperta e OUTRA letra quando solta (ex.: joystick para a frente = "w" ao empurrar, "e" ao voltar).
// Sai funcionando COMO VEM DE FÁBRICA: a página reconhece sozinha em qual dos modos o controle está (criarPadraoDeFabrica, abaixo).
// Se um lote for diferente de tudo isso, ainda dá para ENSINAR: a pessoa faz cada movimento e a página guarda o sinal que chegou.
//
// Cada sinal vira um nome curto: "k:w" (letra), "k:ArrowUp" (tecla), "b3" (botão 3), "a1-" (eixo 1 para o lado negativo).

const PARES = { w: 'e', x: 'z', a: 'q', d: 'c', y: 't', h: 'r', u: 'f', j: 'n', i: 'm', k: 'p', o: 'g', l: 'v' };   // iCade: letra ao apertar → letra ao soltar
const SOLTA = Object.fromEntries(Object.entries(PARES).map(([a, b]) => [b, a]));
const DIRECOES = ['frente', 'tras', 'esq', 'dir'];
const TECLAS = { ArrowUp: 'frente', ArrowDown: 'tras', ArrowLeft: 'esq', ArrowRight: 'dir', ShiftLeft: 'correr', ShiftRight: 'correr', Enter: 'ponto', Space: 'ponto', Backspace: 'pontoAnt', Escape: 'sair' };
const TECLAS_PC = { KeyW: 'frente', KeyS: 'tras', KeyA: 'esq', KeyD: 'dir', KeyP: 'painel', KeyF: 'agir', KeyM: 'fluxo', KeyR: 'recentrar', KeyE: 'etiquetas' };
// pelo computador: a tela do PC já manda a ação pronta ("x:frente"); quem escolhe a tecla é a janela "Configurar" de lá
const NOME_ACAO = { frente: 'andar para a frente', tras: 'andar para trás', esq: 'girar à esquerda', dir: 'girar à direita', agir: 'clicar', ponto: 'próximo ponto', pontoAnt: 'ponto anterior', recentrar: 'recentrar', painel: 'painel', correr: 'mais rápido' };
const LETRAS_IOS = { w: 'frente', x: 'tras', a: 'esq', d: 'dir', o: 'correr', l: 'correr', u: 'ponto', h: 'painel', y: 'agir', j: 'recentrar', i: 'pontoAnt', k: 'etiquetas' };   // A = u, B = h, C = y, D = j
const BOTOES = { 0: 'ponto', 1: 'painel', 2: 'agir', 3: 'recentrar', 4: 'pontoAnt', 5: 'correr', 6: 'pontoAnt', 7: 'correr', 8: 'etiquetas', 9: 'ponto', 12: 'frente', 13: 'tras', 14: 'esq', 15: 'dir' };
const EIXOS = { 'a1-': 'frente', 'a1+': 'tras', 'a0-': 'esq', 'a0+': 'dir', 'a3-': 'frente', 'a3+': 'tras', 'a2-': 'esq', 'a2+': 'dir' };

// ---------------------------------------------------------------- o padrão de fábrica do controle tipo VR Box, segurado em pé
//   @ + B (jogo, feito para segurar deitado): empurrar para a FRENTE chega como "esquerda". No código do Android: A = Y, B = A, C = X, D = B; gatilho de cima = L1, de baixo = R1.
//   @ + C (em pé): o joystick chega certo e A = A, B = B, C = X, D = Y; gatilho de cima = R1, de baixo = L1.
//   sem apertar nada: alguns lotes ligam como MOUSE (tratado em criarControle).
// Fontes: tabela "VR Box Mode B" do Engine Driver, medição do VR BOX2 em ibiblio.org/e-notes/webxr e o código do Chrome para Android (GamepadMappings.java).
// Quem diz qual dos modos é: o PRIMEIRO EMPURRÃO do joystick, que é sempre para a frente. Daí saem o lado do joystick e a tabela dos botões.
const LADOS = ['a1-', 'a0+', 'a1+', 'a0-'], CRUZ = [12, 15, 13, 14], DEITADO = 3;               // frente, direita, trás, esquerda (com o controle em pé)
const JOGO = { 3: 0, 0: 1, 2: 2, 1: 3, 4: 5, 5: 4 };                                             // botões do modo @ + B → posição que eles têm no modo em pé
const CRU = { 3: 2, 4: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, 11: 9 };                                // fora do Android o Chrome entrega o número de fábrica do botão, sem arrumar

/** guarda para que lado chega o "para a frente" (0 a 3, na ordem de LADOS) */
function criarFrente(nome, aoDecidir) {
  let F = null, certo = false, pedindo = false; try { const v = localStorage.getItem(nome); if (v !== null && v !== '') F = Number(v) & 3; } catch (e) { /* sem armazenamento */ }
  return {
    /** lado cru do empurrão: na tela de preparo ou de teste (pedindo) vale qualquer lado; dentro do óculos, só os dois que o controle usa de fábrica */
    empurrou(l) { if (certo || (!pedindo && l !== 0 && l !== DEITADO)) return; F = l; certo = true; try { localStorage.setItem(nome, String(l)); } catch (e) { /* sem armazenamento */ } aoDecidir(l); },
    valor: (padrao) => (F === null ? padrao : F), certo: () => certo, pedir(v) { pedindo = v; }, zera() { certo = false; },
  };
}
const NO_ANDROID = () => /Android/i.test(navigator.userAgent);
/** gamepad que o navegador não reconhece como padrão (é o caso desses controles): devolve os sinais já no jeito "em pé", com A = b0, B = b1, C = b2, D = b3, gatilho de baixo = b4 e de cima = b5 */
export function criarPadraoDeFabrica({ chave = 'vrControle', aoDecidir = () => {} } = {}) {
  const frente = criarFrente(chave + 'Frente', aoDecidir); let visto = false; const cru = {};                    // cru: como o sinal chegou do controle (aparece na tela de teste)
  const padraoDe = (g) => (/vr.?(box|park)/i.test(g.id) ? DEITADO : 0);
  return {
    frente, cru, serve: (g) => g.mapping !== 'standard', visto: () => visto, lado: () => frente.valor(DEITADO),
    /** @returns Map sinal → força */
    ler(g) {
      visto = true; const s = new Map(), ax = g.axes || [], bt = g.buttons || [], num = (v) => (Number.isFinite(v) && Math.abs(v) <= 1.01 ? v : 0), x = num(ax[0]), y = num(ax[1]), lados = [-y, x, y, -x];
      const forte = lados.findIndex((v) => v > 0.6), fraco = Math.min(Math.abs(x), Math.abs(y)), ap = (i) => !!bt[i] && (bt[i].pressed || bt[i].value > 0.5);
      if (forte >= 0 && fraco < 0.4) frente.empurrou(forte); else { const c = CRUZ.findIndex(ap); if (c >= 0) frente.empurrou(c); }
      const F = frente.valor(padraoDe(g)); for (let k = 0; k < 4; k++) { const v = lados[(k + F) % 4]; if (v > 0) { s.set(LADOS[k], Math.min(1, v)); cru[LADOS[k]] = LADOS[(k + F) % 4]; } if (ap(CRUZ[(k + F) % 4])) { s.set('b' + CRUZ[k], 1); cru['b' + CRUZ[k]] = 'b' + CRUZ[(k + F) % 4]; } }
      for (let i = 0; i < bt.length; i++) { if (!ap(i) || CRUZ.includes(i)) continue; const c = NO_ANDROID() ? i : CRU[i] ?? i; const id = 'b' + (F === DEITADO ? JOGO[c] ?? c : c); s.set(id, 1); cru[id] = 'b' + i; }
      return s;
    },
  };
}

/** o que ensinar, na ordem: [ação, texto do pedido] */
export const LICOES = [
  ['frente', 'Empurre o joystick para a FRENTE'], ['tras', 'Puxe o joystick para TRÁS'], ['esq', 'Joystick para a ESQUERDA'], ['dir', 'Joystick para a DIREITA'],
  ['ponto', 'Aperte o botão A (próximo ponto)'], ['painel', 'Aperte o botão B (painel de informações)'], ['agir', 'Aperte o botão C (acionar o que está na mira)'], ['recentrar', 'Aperte o botão D (recentrar)'],
  ['correr', 'Aperte o gatilho de cima (andar mais rápido)'], ['pontoAnt', 'Aperte o gatilho de baixo (ponto anterior)'],
];
export const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);

/**
 * modo(): 'olhar' | 'android' | 'ios' | 'pc' (os sinais vêm da tela do PC, por doPC)   ·   sinal(texto, id): chamado a cada sinal que chega   ·   campo: <input> de reserva para o teclado do iPhone
 */
export function criarControle({ modo, sinal = () => {}, campo = null, chave = 'vrControle', frenteAchada = () => {} }) {
  const ativos = new Map(); let novos = [], ouvinte = null, ultLetra = '', tLetra = 0, icade = false, tDesce = 0, porCampo = false; try { porCampo = localStorage.getItem(chave + 'Campo') === '1'; } catch (e) { /* sem armazenamento */ }
  const usouCampo = () => { if (porCampo) return; porCampo = true; try { localStorage.setItem(chave + 'Campo', '1'); } catch (e) { /* sem armazenamento */ } };
  let aprendido = {}; try { aprendido = JSON.parse(localStorage.getItem(chave) || '{}') || {}; } catch (e) { aprendido = {}; }
  const guardar = () => { try { localStorage.setItem(chave, JSON.stringify(aprendido)); } catch (e) { /* sem armazenamento */ } };
  let letrasNoAndroid = false;                                                             // chave em IOS com celular Android: chegam as letras do iPhone, e valem igual
  const ios = () => modo() === 'ios' || (letrasNoAndroid && modo() === 'android'), pc = () => modo() === 'pc', gaveta = () => (modo() === 'ios' ? 'ios' : pc() ? 'pc' : 'android'), mapa = () => aprendido[gaveta()] || null; let tPC = 0, qPC = 0;

  function aperta(id, v, texto) {
    if (ativos.has(id)) { ativos.get(id).v = v; return; }
    ativos.set(id, { v, t: performance.now() }); sinal(texto, id);
    if (ouvinte) { const f = ouvinte; ouvinte = null; f(id); } else novos.push(id);
  }
  const solta = (id) => ativos.delete(id);
  function limpar() { ativos.clear(); novos = []; tBotao = tMexe = 0; }

  // ---- padrão de fábrica: para que lado chega o "para a frente" em cada jeito de falar (gamepad, letras do iPhone, mouse)
  const decidiu = () => { for (const id of [...ativos.keys()]) if (id[0] !== 'x') ativos.delete(id); frenteAchada(); };
  const fabrica = criarPadraoDeFabrica({ chave, aoDecidir: decidiu }), frenteIOS = criarFrente(chave + 'FrenteIOS', decidiu), frenteMouse = criarFrente(chave + 'FrenteMouse', () => {});
  const LETRAS_JOY = ['w', 'd', 'x', 'a'], SETAS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'], ACAO_LADO = ['frente', 'dir', 'tras', 'esq'], vira = (l, F) => ACAO_LADO[(l - F + 4) % 4];

  // ---- teclado (é o que o controle vira no iPhone)
  let lAntes = '', tAntes = 0, curta = false, pares = 0;
  function chaveEmIOS(l) { if (modo() !== 'android' || letrasNoAndroid || !l) return; if (SOLTA[l] && SOLTA[l] === lAntes && performance.now() - tAntes < 15000) pares += curta ? 2 : 1; else if (SOLTA[l]) pares = 0; if (pares >= 2) { letrasNoAndroid = true; limpar(); } }   // letra e depois a letra par dela, com toque curtíssimo ou duas vezes seguidas: é o controle, não um teclado
  const letraDe = (e) => { const m = /^Key([A-Z])$/.exec(e.code || ''); return m ? m[1].toLowerCase() : /^[a-z]$/i.test(e.key || '') ? e.key.toLowerCase() : ''; };   // pela posição da tecla: não depende de maiúscula nem do idioma do teclado
  function letra(l) { ultLetra = l; tLetra = performance.now(); const lado = LETRAS_JOY.indexOf(l); if (lado >= 0 && !mapa()) frenteIOS.empurrou(lado); if (SOLTA[l]) { icade = true; solta('k:' + SOLTA[l]); } else aperta('k:' + l, 1, `letra "${l}"`); }
  window.addEventListener('keydown', (e) => {
    if (pc()) return;
    if (e.target !== campo && e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!e.repeat && !ios()) { const l = letraDe(e); chaveEmIOS(l); lAntes = l; tAntes = performance.now(); curta = false; tDesce = e.timeStamp; }
    if (ios()) {
      const l = letraDe(e); if (l) { if (!e.repeat) { tDesce = e.timeStamp; letra(l); } if (e.target === campo) usouCampo(); e.preventDefault(); return; }
      if (e.key === 'Unidentified' || e.keyCode === 229) return;                              // sem identificação: o campo de reserva lê a letra logo abaixo
    }
    if (!e.repeat) aperta('k:' + (e.code || e.key), 1, `tecla "${e.key}" (${e.code})`);
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (!ios() && letraDe(e) === lAntes) curta = e.timeStamp - tDesce < 40;
    const l = ios() ? letraDe(e) : '', id = 'k:' + (l || e.code || e.key), a = ativos.get(id);
    if (l && PARES[l] && a && (icade || e.timeStamp - tDesce < 300)) return;                  // iCade: a letra sobe na hora; quem avisa que soltou é a letra par. (Hora do aperto, não a do processamento: celular lento não confunde.)
    solta(id);
  });
  if (campo) campo.addEventListener('input', () => { const t = campo.value.toLowerCase(); campo.value = ''; if (!ios()) return; for (const l of t) if (/[a-z]/.test(l) && !(l === ultLetra && performance.now() - tLetra < 80)) { usouCampo(); letra(l); } });
  window.addEventListener('blur', limpar); document.addEventListener('visibilitychange', () => { if (document.hidden) limpar(); });
  window.addEventListener('gamepadconnected', (e) => { fabrica.frente.zera(); sinal(`controle "${e.gamepad.id}" ligado`, ''); });

  // ---- mouse: é como alguns lotes ligam, sem apertar nada. Joystick = ponteiro andando; botão A = clique. Toque curto no A clica; segurar o A anda para onde a pessoa olha.
  let tUso = 0, tMexe = 0, tBotao = 0, segurando = false, comMouse = false; const LADO_M = ['m1-', 'm0+', 'm1+', 'm0-'];
  const emUso = () => performance.now() - tUso < 1500, doRato = (e) => modo() === 'android' && e.pointerType === 'mouse' && emUso() && !(e.target.closest && e.target.closest('button, a, input, label, select, summary'));
  const soltaMexe = () => { for (const id of LADO_M) solta(id); };
  window.addEventListener('pointermove', (e) => {
    if (!doRato(e)) return; const x = e.movementX || 0, y = e.movementY || 0, m = Math.max(Math.abs(x), Math.abs(y)); if (m < 2) return;
    const l = Math.abs(y) >= Math.abs(x) ? (y < 0 ? 0 : 2) : x > 0 ? 1 : 3; comMouse = true; if (modoVR) frenteMouse.empurrou(l); tMexe = performance.now(); for (const id of LADO_M) if (id !== LADO_M[l]) solta(id); aperta(LADO_M[l], 1, 'ponteiro de mouse andando');
  });
  window.addEventListener('pointerdown', (e) => {
    if (!doRato(e)) return; e.preventDefault(); comMouse = true; if (e.button === 0) { tBotao = performance.now(); segurando = false; } else { aperta('mb' + e.button, 1, 'botão ' + e.button + ' do mouse'); solta('mb' + e.button); }
    if (modoVR && !document.pointerLockElement) { try { const r = document.body.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (x) { /* o navegador não prende o ponteiro: ele para na borda, e segurar o A continua andando */ } }
  });
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' || !tBotao || e.button !== 0) return; const curto = performance.now() - tBotao < 350; tBotao = 0; solta('mf'); if (curto) { aperta('mc', 1, 'clique do mouse (botão A)'); solta('mc'); } });
  window.addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') { tBotao = 0; solta('mf'); } });
  let modoVR = false;

  // ---- gamepad (Android; e também controles de videogame que o iPhone aceita)
  function lerGamepads() {
    let gps = []; try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* bloqueado fora de HTTPS */ }
    const vivos = new Map();
    for (const g of gps) { if (!g) continue; const n = g.id;
      if (fabrica.serve(g)) { for (const [id, v] of fabrica.ler(g)) vivos.set(id, [v, n]); continue; }
      (g.axes || []).forEach((v, i) => { if (i < 8 && Math.abs(v) <= 1.01 && v) vivos.set(`a${i}${v > 0 ? '+' : '-'}`, [Math.min(1, Math.abs(v)), n]); });
      (g.buttons || []).forEach((b, i) => { if (b.pressed || b.value > 0.5) vivos.set('b' + i, [1, n]); }); }
    for (const id of [...ativos.keys()]) if (/^[ab]\d/.test(id) && !(vivos.has(id) && vivos.get(id)[0] > 0.25)) solta(id);
    for (const [id, [v, n]] of vivos) if (id[0] === 'b' || v > (ativos.has(id) ? 0.25 : 0.45)) aperta(id, v, (id[0] === 'b' ? `botão ${id.slice(1)}` : `joystick ${{ 'a1-': 'frente', 'a1+': 'trás', 'a0-': 'esquerda', 'a0+': 'direita' }[id] || id}`) + (fabrica.cru[id] ? ` [${fabrica.cru[id]}]` : '') + ` do "${n}"`);
  }

  // ---- de sinal para ação: primeiro o que foi ensinado; depois o padrão
  function padrao(id) {
    if (id[0] === 'x') return NOME_ACAO[id.slice(2)] ? id.slice(2) : null;
    if (id[0] === 'a') return EIXOS[id] || null;
    if (id[0] === 'b') return BOTOES[id.slice(1)] || 'ponto';
    if (id[0] === 'm') { const l = LADO_M.indexOf(id); return l >= 0 ? vira(l, frenteMouse.valor(0)) : { mf: 'frente', mc: 'principal', mb1: 'painel', mb2: 'pontoAnt' }[id] || null; }
    if (id[0] !== 'k') return null;
    const k = id.slice(2); if (ios() && LETRAS_JOY.includes(k)) return vira(LETRAS_JOY.indexOf(k), frenteIOS.valor(0));
    if (fabrica.visto() && SETAS.includes(k)) return vira(SETAS.indexOf(k), fabrica.lado());   // no modo jogo o joystick também manda as setas, viradas do mesmo jeito
    return (ios() ? LETRAS_IOS[k] : TECLAS_PC[k]) || TECLAS[k] || null;
  }
  function acaoDe(id) {
    const m = mapa(); if (m) { for (const [a, s] of Object.entries(m)) if (s === id) return a; const p = padrao(id); return p && m[p] ? null : p; }   // ação já ensinada em outro sinal: o padrão dela deixa de valer
    return padrao(id);
  }

  // ---- sinais que a tela do PC mandou: o que está apertado agora (s) e o que foi apertado desde o último envio (n)
  const nomePC = (id) => NOME_ACAO[id.slice(2)] || id;
  function doPC(m) {
    if (!pc() || !m || !(m.q > qPC)) return; qPC = m.q; const antes = tPC; tPC = performance.now(); if (!antes) sinal('computador ligado', '');
    const s = new Map(m.s); for (const id of [...ativos.keys()]) if (!s.has(id)) ativos.delete(id);
    for (const [id, v] of s) { if (ativos.has(id)) ativos.get(id).v = v; else ativos.set(id, { v, t: tPC }); }
    for (const id of m.n) { sinal(nomePC(id), id); if (ouvinte) { const f = ouvinte; ouvinte = null; f(id); } else novos.push(id); }
  }

  const tAcao = {};
  return {
    /** com a tela de preparo ou de teste aberta: o próximo empurrão diz qual é a frente (de novo = esquece a de antes) */
    pedirFrente(v, deNovo) { for (const f of [fabrica.frente, frenteIOS]) { f.pedir(v); if (deNovo) f.zera(); } }, frenteCerta: () => fabrica.frente.certo() || frenteIOS.certo() || comMouse, comoMouse: () => comMouse && !fabrica.visto(),
    /** entrou (ou saiu) do óculos */ emVR(v) { modoVR = v; if (v) frenteMouse.zera(); else if (document.pointerLockElement === document.body) document.exitPointerLock(); },
    doPC, /** a tela do PC está mandando sinal agora? */ pcVivo: () => performance.now() - tPC < 1500 && tPC > 0,
    /** chamado a cada quadro: para onde andar (−1 a 1), se corre, e os botões que acabaram de ser apertados */
    ler() {
      tUso = performance.now(); if (tMexe && tUso - tMexe > 220) { tMexe = 0; soltaMexe(); } if (tBotao && !segurando && tUso - tBotao > 350) { segurando = true; aperta('mf', 1, 'botão A segurado (mouse)'); }
      if (!pc()) lerGamepads(); else if (tPC && performance.now() - tPC > 900) ativos.clear();   // a rede caiu ou a tela do PC fechou: para de andar
      const agora = performance.now(), s = { frente: 0, tras: 0, esq: 0, dir: 0 }; let correr = false;
      for (const [id, a] of ativos) {
        if (ios() && id[0] === 'k' && agora - a.t > 12000) { ativos.delete(id); continue; }    // a letra de "soltou" se perdeu no Bluetooth: não anda para sempre
        const q = acaoDe(id); if (q in s) s[q] = Math.max(s[q], a.v); else if (q === 'correr') correr = true; }
      const ap = []; for (const q of novos.map(acaoDe)) { if (!q || q in s || q === 'correr') continue; const dobrado = !pc() && agora - (tAcao[q] || -1e9) < 90; tAcao[q] = agora; if (!dobrado) ap.push(q); } novos = [];   // o mesmo botão chegando por dois caminhos (gamepad e tecla) vale uma vez
      return { fy: s.frente - s.tras, fx: s.dir - s.esq, correr, ap };
    },
    /** ações com sinal ligado agora (para a tela de teste) */
    ligadas: () => [...ativos.keys()].map(acaoDe).filter(Boolean), clicou: () => performance.now() - (tAcao.principal || -1e9) < 250,
    parado: () => ativos.size === 0,
    ouvir(f) { ouvinte = f; }, calar() { ouvinte = null; },
    ensinado: () => mapa(), ensinar(m) { aprendido[gaveta()] = m; guardar(); limpar(); }, esquecer() { delete aprendido[gaveta()]; guardar(); limpar(); },
    limpar, usaCampo: () => porCampo, DIRECOES,
  };
}
