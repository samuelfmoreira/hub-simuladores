// Núcleo da realidade virtual: a MESA DE COMANDOS descrita pela tela do PC.
// Igual para qualquer simulador do HUB (o mestre é um arquivo único). Sem dependências; não precisa de nada do simulador.
//
// A ideia: a tela do PC já tem os botões do equipamento. Aqui você só APONTA para eles. O óculos mostra uma mesa com esses
// botões e, quando a pessoa aperta um, este arquivo aperta o botão DE VERDADE da tela (clique ou segurar), como se fosse o mouse.
// Nada novo passa a existir no servidor: o que o óculos consegue fazer é exatamente o que a tela já fazia.
//
// ------------------------------------------------------------------ uso (funciona em módulo e em página de arquivo único)
//
//   <script type="module">
//   import { ligarMesa, texto, tem } from './vr-nucleo/comandos.js';
//   const mesa = ligarMesa({
//     titulo: 'Inversor CFW500',
//     ligada: () => document.querySelector('#vrInterage').checked,      // opcional: a caixa "O que o óculos pode fazer"
//     paginas: [{
//       nome: 'Inversor', col: 4,
//       lcd: () => ({ pri: '60.0', sec: 'P0002', un: 'Hz', selos: [['LOC', true], ['RUN', false]] }),   // opcional: display grande
//       visor: () => ['Motor girando', 'Corrente 2,1 A'],                                               // opcional: até 4 linhas
//       itens: [
//         { segura: '#teclado [data-k=up]', txt: '▲' },                 // botão de segurar: aperta e solta de verdade
//         { clique: '#btnLigar', cor: 'verde' },                        // botão de clicar (o texto vem do próprio botão)
//         { clique: '#btnModo', txt: 'Modo', val: texto('#modoAtual'), on: tem('#btnModo.ativo') },
//         { num: '#rngVazao', txt: 'Vazão', passo: 10, fmt: (v) => v + ' %' },                 // <input type=range|number>: − e +
//         { num: { ler: () => sp, por: (v) => mudaSp(v), min: 0, max: 3 }, txt: 'Setpoint', passo: 0.1 },
//         { txt: 'Só texto' },
//       ],
//     }],
//   });
//   // opcional: chame mesa.atualizar() onde a tela recebe o estado novo (a mesa também se confere sozinha 5 vezes por segundo)
//   </script>
//
// ------------------------------------------------------------------ cada item
//   clique   seletor CSS, elemento ou função. Faz o clique completo (aperta, espera um instante, solta e clica).
//            Função: se devolver um elemento, ele é clicado; se não devolver nada, entende-se que ela mesma já fez o serviço.
//   segura   seletor, elemento ou função(apertado). Aperta quando o óculos aperta e solta quando ele solta, tira a mira ou a rede cai.
//   num      seletor de um <input> (range ou number) ou { ler, por, min, max }. Vira "− valor +" na mesa. passo e fmt ficam no item.
//   txt      texto do botão (se faltar, usa o texto do próprio botão da tela)         val   segunda linha, menor (ou o valor do "num")
//   on       aceso? (se faltar: aria-pressed="true" ou caixa marcada)                 cor   verde, vermelho, azul, amarelo, preto, cinza, branco
//   hab      habilitado? (se faltar: o botão existe e não está "disabled")            led   bolinha de estado no canto (true/false)
//   w        largura em colunas          quebra   começa uma linha nova               se    mostra o item só quando for verdadeiro
//   id       nome do item (se faltar, é criado pela posição: dê um quando a lista de itens muda de tamanho)
// Tudo o que muda com o tempo (txt, val, on, hab, led, se, lcd, visor, ligada) pode ser um valor fixo ou uma FUNÇÃO que devolve o valor.
import { ligarCanalPC } from './pc.js';

/** texto de um elemento da tela, lido na hora: val: texto('#nivel') */
export const texto = (seletor, padrao = '') => () => { const e = document.querySelector(seletor); return e ? (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) ? String(e.value) : e.textContent.replace(/\s+/g, ' ').trim()) : padrao; };
/** existe na tela agora? on: tem('#btnBomba.ligado') */
export const tem = (seletor) => () => !!document.querySelector(seletor);

const T_CLIQUE = 120;                  // ms entre apertar e soltar num clique (botão de pulso precisa ser visto apertado)
const T_ESQUECIDO = 1200;              // ms sem renovação: solta o botão de segurar (o servidor também vigia)
const PONTEIRO = 7707;                 // nº de ponteiro que não existe: nenhum botão "captura" o mouse de verdade por nossa causa

/**
 * @param d.titulo    nome que aparece na mesa quando há uma página só
 * @param d.paginas   lista de páginas (ou função que devolve a lista): { nome, col, lcd, visor, itens, se }
 * @param [d.ligada]  valor ou função: false desliga todos os comandos do óculos (a mesa avisa "desligados na tela do PC")
 * @param [d.sala]    sala (simuladores com sessão)
 * @param [d.aoContar] aoContar({ ligados, emVR, pc }): quantos celulares estão ligados, de óculos e comandados pelo PC
 * @param [d.aoAcionar] aoAcionar(item, f): avisa o simulador de cada comando do óculos (para registrar, por exemplo)
 */
export function ligarMesa(d) {
  const vale = (v, ...a) => { if (typeof v !== 'function') return v; try { return v(...a); } catch (e) { return undefined; } };
  const acha = (alvo, ...a) => { const e = typeof alvo === 'function' ? vale(alvo, ...a) : alvo; return typeof e === 'string' ? document.querySelector(e) : e instanceof Element ? e : null; };
  const limpo = (t) => String(t === undefined || t === null ? '' : t).replace(/\s+/g, ' ').trim();
  let itens = new Map();               // id → item declarado (refeito a cada retrato)
  const apertados = new Map();         // id → { el, f, t }: botões de segurar apertados agora
  let tRetrato = 0, pendente = 0, relogio = null;

  // ---------------------------------------------------------------- apertar e soltar como o mouse faria
  function evento(el, tipo) {
    const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: /down$/.test(tipo) ? 1 : 0 };
    el.dispatchEvent(tipo.startsWith('pointer') && window.PointerEvent ? new PointerEvent(tipo, { ...o, pointerId: PONTEIRO, pointerType: 'mouse', isPrimary: true }) : new MouseEvent(tipo.replace('pointer', 'mouse'), o));
  }
  function aperta(el) {
    // o ponteiro é de mentira: "capturar" ele daria erro no código do simulador. Enquanto durar o aperto, capturar não faz nada
    el.setPointerCapture = () => {}; el.releasePointerCapture = () => {}; el.hasPointerCapture = () => false;
    evento(el, 'pointerdown'); if (window.PointerEvent) evento(el, 'mousedown');
  }
  function solta(el, comClique) {
    evento(el, 'pointerup'); if (window.PointerEvent) evento(el, 'mouseup');
    delete el.setPointerCapture; delete el.releasePointerCapture; delete el.hasPointerCapture;
    if (comClique) el.click();
  }

  // ---------------------------------------------------------------- valor com − e +
  function numero(it) {
    const n = it.num, e = typeof n === 'object' && n && !(n instanceof Element) && (n.ler || n.por) ? null : acha(n && n.el ? n.el : n);
    if (e) return { v: Number(e.value), min: e.min !== '' ? Number(e.min) : -Infinity, max: e.max !== '' ? Number(e.max) : Infinity, passo: it.passo || Number(e.step) || 1, hab: !e.disabled, por(v) { e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
    if (!n || typeof n !== 'object' || n instanceof Element) return null;
    return { v: Number(vale(n.ler)), min: n.min === undefined ? -Infinity : Number(vale(n.min)), max: n.max === undefined ? Infinity : Number(vale(n.max)), passo: it.passo || n.passo || 1, hab: true, por: (v) => vale(n.por, v) };
  }
  function passo(it, sentido) {
    const n = numero(it); if (!n || !isFinite(n.v)) return;
    const casas = (String(n.passo).split('.')[1] || '').length, v = Math.max(n.min, Math.min(n.max, Number((Math.round((n.v + sentido * n.passo) / n.passo) * n.passo).toFixed(casas))));   // cai sempre num múltiplo do passo
    if (v !== n.v) n.por(v);
  }

  // ---------------------------------------------------------------- o retrato da mesa (o que vai para o óculos)
  function retrato() {
    const novo = new Map(), ok = vale(d.ligada) !== false, paginas = [];
    (vale(d.paginas) || []).forEach((p, ip) => {
      if (!p || (p.se !== undefined && !vale(p.se))) return;
      const pg = { nome: limpo(vale(p.nome)) || 'Comandos', col: p.col || 4, itens: [] }, lcd = vale(p.lcd), visor = vale(p.visor);
      if (lcd && typeof lcd === 'object') pg.lcd = lcd;
      if (Array.isArray(visor)) pg.visor = visor.map(limpo).filter(Boolean).slice(0, 4);
      (vale(p.itens) || []).forEach((it, ii) => {
        if (!it || (it.se !== undefined && !vale(it.se))) return;
        const id = String(it.id || `i${ip}_${ii}`).replace(/[^\w.]/g, '_').slice(0, 50), o = { id }, alvo = it.clique !== undefined ? it.clique : it.segura;
        if (it.w) o.w = it.w; if (it.quebra) o.quebra = true; if (it.cor) o.cor = vale(it.cor);
        if (it.num !== undefined) {
          const n = numero(it); o.tipo = 'num'; o.txt = limpo(vale(it.txt));
          o.val = !n || !isFinite(n.v) ? '—' : limpo(it.fmt ? vale(it.fmt, n.v) : it.val !== undefined ? vale(it.val) : n.v);
          if ((it.hab !== undefined ? vale(it.hab) : n && n.hab) === false || !n) o.hab = false;
        } else if (alvo !== undefined) {
          // função só é chamada na hora de acionar (ela pode ser a própria ação); seletor e elemento são conferidos já
          const e = typeof alvo === 'function' ? null : acha(alvo), falta = typeof alvo !== 'function' && !e;
          o.tipo = it.segura !== undefined && it.clique === undefined ? 'segura' : 'toque';
          o.txt = limpo(it.txt !== undefined ? vale(it.txt) : e ? e.getAttribute('aria-label') && !e.textContent.trim() ? e.getAttribute('aria-label') : e.textContent : id);
          if (it.val !== undefined) o.val = limpo(vale(it.val));
          const on = it.on !== undefined ? vale(it.on) : e ? e.getAttribute('aria-pressed') === 'true' || e.checked === true : false; if (on) o.on = true;
          if ((it.hab !== undefined ? vale(it.hab) : !(falta || (e && e.disabled))) === false) o.hab = false;
          if (it.led !== undefined) o.led = !!vale(it.led);
        } else { o.tipo = 'txt'; o.txt = limpo(vale(it.txt)); }
        pg.itens.push(o); if (o.tipo !== 'txt') novo.set(id, it);
      });
      paginas.push(pg);
    });
    itens = novo; return { titulo: limpo(vale(d.titulo)) || 'Comandos', ok, paginas };
  }
  function atualizar() {                // confere se mudou e publica; no máximo ~10 vezes por segundo
    const agora = performance.now(); if (agora - tRetrato < 90) { if (!pendente) pendente = setTimeout(() => { pendente = 0; atualizar(); }, 100); return; }
    tRetrato = agora; canal.publicar(retrato());
  }
  const depois = () => { atualizar(); setTimeout(atualizar, 150); setTimeout(atualizar, 450); };   // o estado novo demora um instante para voltar do servidor

  // ---------------------------------------------------------------- executar o que o óculos pediu
  function soltaItem(id, comClique) {
    const a = apertados.get(id); if (!a) return; apertados.delete(id);
    try { if (a.el) solta(a.el, comClique); else vale(a.f, false); } catch (e) { console.error('[vr] erro ao soltar', id, e); }
  }
  function executar(id, f) {
    if (id === '*') { for (const k of [...apertados.keys()]) soltaItem(k, false); return; }
    if (f === 'x') { soltaItem(id, true); depois(); return; }
    if (vale(d.ligada) === false) return;
    const sinal = /[+-]$/.test(id) ? id.slice(-1) : '', it = itens.get(sinal ? id.slice(0, -1) : id) || (sinal && itens.get(id)); if (!it) return;
    if (it.hab !== undefined && vale(it.hab) === false) return;
    if (it.num !== undefined) { if (f === 't' && sinal) passo(it, sinal === '+' ? 1 : -1); }
    else if (f === 's') {
      const a = apertados.get(id); if (a) { a.t = performance.now(); return; }                    // renovação: continua apertado
      if (it.segura === undefined) return;
      const r = typeof it.segura === 'function' ? vale(it.segura, true) : acha(it.segura), el = r instanceof Element ? r : typeof r === 'string' ? document.querySelector(r) : null;
      if (el) { if (el.disabled) return; aperta(el); apertados.set(id, { el, t: performance.now() }); }
      else if (typeof it.segura === 'function') apertados.set(id, { f: it.segura, t: performance.now() });
    } else if (f === 't') {
      const alvo = it.clique !== undefined ? it.clique : it.segura, r = typeof alvo === 'function' ? vale(alvo, true) : acha(alvo), el = r instanceof Element ? r : typeof r === 'string' ? document.querySelector(r) : null;
      if (el && !el.disabled) { aperta(el); setTimeout(() => { try { solta(el, true); } catch (e) { console.error('[vr] erro ao clicar', id, e); } depois(); }, T_CLIQUE); }
      else if (!el && it.clique === undefined && typeof alvo === 'function') setTimeout(() => vale(alvo, false), T_CLIQUE);   // "segura" por função, acionado como toque: pulso
    }
    if (d.aoAcionar) vale(d.aoAcionar, it, f);
    depois();
  }

  const canal = ligarCanalPC({ sala: d.sala || '', aoAcao: executar, aoContar: d.aoContar, aoVez: (minha) => { if (minha) { tRetrato = 0; atualizar(); } } });
  relogio = setInterval(() => {
    const agora = performance.now(); for (const [id, a] of apertados) if (agora - a.t > T_ESQUECIDO) soltaItem(id, false);   // o óculos sumiu com o botão apertado
    atualizar();
  }, 200);
  atualizar();

  return {
    /** confere e publica já (chame onde a tela recebe o estado novo) */
    atualizar,
    /** o que a mesa está mostrando agora (para conferir no console) */
    retrato,
    canal,
    fechar() { clearInterval(relogio); clearTimeout(pendente); executar('*', 'x'); canal.fechar(); },
  };
}
