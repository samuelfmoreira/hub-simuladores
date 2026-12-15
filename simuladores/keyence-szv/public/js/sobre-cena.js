'use strict';
/**
 * O que fica por cima da cena 3D: cada camada pode ser ocultada e reexibida.
 *
 * - Cada camada tem o seu botão de ocultar (✕ ou —, com data-ocultar="<camada>").
 * - O botão 👁 no canto de cima, à direita, da cena nunca some: abre a lista para reexibir ou ocultar cada uma,
 *   mostra quantas estão ocultas e tem "Ocultar tudo" / "Mostrar tudo".
 * - Tecla H (fora de campos de texto): oculta tudo ou mostra tudo de novo.
 *
 * As camadas são escondidas por classe CSS na <section class="cena"> (oc-<camada>), sem mexer no atributo hidden que
 * o resto do programa usa para ligar e desligar cada uma (modo Andar, espelho do óculos). Assim, ao reexibir, cada
 * camada volta exatamente como o programa a deixou. As janelas flutuantes (Configurator, Guia) usam o próprio hidden.
 * O que está oculto fica guardado neste navegador ("Ocultar tudo" não fica: ao abrir de novo, tudo aparece).
 */
(() => {
  const $ = (s) => document.querySelector(s);
  const cena = $('.cena'), bt = $('#sobreBt'), menu = $('#sobreMenu'), txt = $('#sobreTxt');
  if (!cena || !bt || !menu) return;
  const CAMADAS = [
    ['vistas', 'Botões de vista', 'Visão geral, SZ-V, Display, Andar, Realidade virtual…'],
    ['rotulos', 'Rótulos da cena', 'SZ-V32N, Robô R-01, Coluna de comando, Corpo de prova'],
    ['andar', 'Painel do modo Andar', 'modos, estado da zona e Sair'],
    ['toque', 'Botões de toque do modo Andar', 'setas no canto de baixo'],
    ['espelho', 'Barra do espelho do óculos', 'aparece em "Ver o que o óculos vê"'],
  ];
  const JANELAS = [['#winCfg', 'Janela do SZ-V Configurator'], ['#winGuia', 'Janela do Guia']];
  const CHAVE = 'szv-sobre-cena';
  let oculto = {}; try { oculto = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (_) { oculto = {}; }
  let tudo = false, janelasEscondidas = [];

  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(oculto)); } catch (_) { /* navegador sem armazenamento: só não lembra */ } };
  function aplicar() {
    for (const [k] of CAMADAS) cena.classList.toggle('oc-' + k, !!oculto[k]);
    cena.classList.toggle('oc-tudo', tudo);
    const n = CAMADAS.filter(([k]) => oculto[k]).length;
    txt.textContent = tudo ? 'Mostrar tudo (H)' : n ? `${n} oculto${n > 1 ? 's' : ''}` : 'Exibir';
    bt.classList.toggle('tem-oculto', tudo || n > 0);
    if (!menu.hidden) montar();
  }
  function montar() {
    const linhas = CAMADAS.map(([k, nome, dica]) => `<label><input type="checkbox" data-camada="${k}"${oculto[k] ? '' : ' checked'}><span><b>${nome}</b><i>${dica}</i></span></label>`);
    const jan = JANELAS.map(([sel, nome]) => { const w = $(sel); return w ? `<label><input type="checkbox" data-janela="${sel}"${w.hidden ? '' : ' checked'}><span><b>${nome}</b><i>${w.hidden ? 'fechada' : 'aberta'}</i></span></label>` : ''; });
    menu.innerHTML = `<div class="sobre-tit">Mostrar sobre a cena</div>${linhas.join('')}<div class="sobre-tit">Janelas</div>${jan.join('')}`
      + `<div class="sobre-bts"><button type="button" data-acao="todas">Mostrar todas</button><button type="button" data-acao="tudo">Ocultar tudo (H)</button></div>`;
  }
  function ocultarTudo(v) {
    if (v === tudo) return; tudo = v; menu.hidden = true;
    if (tudo) { janelasEscondidas = JANELAS.map(([s]) => $(s)).filter((w) => w && !w.hidden); janelasEscondidas.forEach((w) => { w.hidden = true; }); }
    else { janelasEscondidas.forEach((w) => { w.hidden = false; }); janelasEscondidas = []; }
    aplicar();
  }
  function camada(k, mostrar) { oculto[k] = !mostrar; if (!oculto[k]) delete oculto[k]; guardar(); aplicar(); }

  bt.addEventListener('click', (e) => { e.stopPropagation(); if (tudo) { ocultarTudo(false); return; } menu.hidden = !menu.hidden; if (!menu.hidden) montar(); });
  menu.addEventListener('click', (e) => e.stopPropagation());
  menu.addEventListener('change', (e) => {
    const c = e.target;
    if (c.dataset.camada) camada(c.dataset.camada, c.checked);
    if (c.dataset.janela) { const w = $(c.dataset.janela); if (w) { w.hidden = !c.checked; if (c.checked) w.classList.remove('min'); } montar(); }
  });
  menu.addEventListener('click', (e) => {
    const a = e.target.closest('[data-acao]'); if (!a) return;
    if (a.dataset.acao === 'todas') { oculto = {}; guardar(); aplicar(); }
    if (a.dataset.acao === 'tudo') ocultarTudo(true);
  });
  // botões de ocultar de cada camada (alguns são criados depois, pela cena 3D: por isso o clique é tratado aqui, no documento)
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ocultar]'); if (b) { e.preventDefault(); e.stopPropagation(); camada(b.dataset.ocultar, false); } }, true);
  document.addEventListener('click', () => { if (!menu.hidden) menu.hidden = true; });
  window.addEventListener('keydown', (e) => {
    const t = e.target, digitando = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (digitando || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'h' || e.key === 'H') { ocultarTudo(!tudo); e.preventDefault(); }
    else if (e.key === 'Escape' && !menu.hidden) menu.hidden = true;
  });
  // se o programa abrir uma janela (botão Configurator ou Guia) durante "Ocultar tudo", ela aparece e o modo sai sozinho
  for (const [sel] of JANELAS) { const w = $(sel); if (w) new MutationObserver(() => { if (tudo && !w.hidden) { janelasEscondidas = []; tudo = false; aplicar(); } if (!menu.hidden) montar(); }).observe(w, { attributes: true, attributeFilter: ['hidden'] }); }

  aplicar();
})();
