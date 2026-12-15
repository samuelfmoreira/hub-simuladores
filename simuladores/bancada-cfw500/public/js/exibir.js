// Veio da skill realidade-virtual-simuladores (assets/tela-pc/exibir.js, do GP25 1.4.0), sem mudança de comportamento:
// só deixou de ser módulo (export) para ser SIM.criarExibir, porque esta tela carrega scripts comuns e é montada em arquivo único.
// Exibir: tudo que fica por cima da cena 3D (janelas, faixas e grupos de botões) pode ser ocultado e reexibido.
//
// Três jeitos, que fazem a mesma coisa:
//   1. o "×" no canto de cada janela ou grupo de botões oculta só aquele;
//   2. o botão "Exibir", no topo (fora da cena, então nunca some), lista tudo com uma caixa de marcar, e tem "Ocultar tudo" e "Mostrar tudo";
//   3. a tecla P oculta tudo ou mostra tudo.
// A escolha fica guardada neste navegador (some com "Restaurar original" do HUB).
//
// Uso:
//   const ex = criarExibir({ botao: $('#btExibir'), chave: 'gp25Exibir', itens: [
//     { id: 'vistas', nome: 'Botões da cena', alvo: '#vistas' },                       // item comum: some com uma classe CSS
//     { id: 'pad', nome: 'Pendant (TP)', ler: () => visivel, por: (v) => {...}, limpar: () => flutuando },   // item que a tela já controla
//   ], aoLimpar: () => {...}, sobra: () => gavetaAberta, teclaLivre: () => true });
//   aoLimpar: fecha o que mais estiver aberto sobre a cena (gaveta). sobra: diz se ainda há algo assim aberto. teclaLivre: false = a letra P é de outro (teclado na tela).
//   ex.atencao('demo', true)   // um item oculto está esperando a pessoa: o botão Exibir fica âmbar e diz qual
//
// Item comum:   alvo = seletor CSS (um ou mais elementos). Ganha o "×" e a classe "ex-oculto"; o <body> ganha "oc-<id>".
//               semX: true = não ganha o "×" (para avisos passageiros, em que o "×" natural é fechar só aquele aviso).
// Item externo: ler() diz se está visível e por(v) mostra ou oculta. limpar (true, false ou função) diz se "Ocultar tudo" mexe nele.

(function (g) {
'use strict';
const SIM = g.SIM = g.SIM || {};
SIM.criarExibir = function ({ botao, chave, itens, aoLimpar = () => {}, sobra = () => false, teclaLivre = () => true }) {
  const oc = {}, pede = {}; let guardado = [], menu = null;
  try { const g = JSON.parse(localStorage.getItem(chave) || '{}'); for (const it of itens) if (it.alvo && g.oc && g.oc[it.id]) oc[it.id] = true; if (Array.isArray(g.guardado)) guardado = g.guardado; } catch (e) { /* sem armazenamento */ }
  const gravar = () => { try { localStorage.setItem(chave, JSON.stringify({ oc, guardado })); } catch (e) { /* sem armazenamento */ } };
  const visivel = (it) => (it.alvo ? !oc[it.id] : !!it.ler());
  const entraNoLimpar = (it) => (it.alvo ? it.limpar !== false : typeof it.limpar === 'function' ? !!it.limpar() : !!it.limpar);

  function aplica() {
    for (const it of itens) if (it.alvo) { document.body.classList.toggle('oc-' + it.id, !!oc[it.id]); for (const el of document.querySelectorAll(it.alvo)) el.classList.toggle('ex-oculto', !!oc[it.id]); }
    const ocultos = itens.filter((it) => !visivel(it) && (it.alvo || it.conta)), quer = itens.filter((it) => pede[it.id] && !visivel(it));
    botao.textContent = ocultos.length ? `Exibir (${ocultos.length})` : 'Exibir';        // curto de propósito: o topo é apertado; os nomes vão na dica do botão
    botao.classList.toggle('destaque', ocultos.length > 0 && !quer.length); botao.classList.toggle('ex-alerta', quer.length > 0);
    botao.title = quer.length ? `${quer.map((it) => it.nome).join(', ')}: está oculto e espera por você. Clique para reexibir.`
      : ocultos.length ? `Oculto agora: ${ocultos.map((it) => it.nome).join('; ')}. Clique para reexibir (tecla P: tudo de uma vez).` : 'Mostrar ou ocultar as janelas e os botões que ficam sobre a cena (tecla P: tudo de uma vez)';
    if (menu) desMenu();
  }
  function por(id, ver) { const it = itens.find((x) => x.id === id); if (!it) return; if (it.alvo) { if (ver) delete oc[id]; else oc[id] = true; } else it.por(!!ver); gravar(); aplica(); }
  function ocultarTudo() { const antes = guardado; guardado = []; for (const it of itens) if (entraNoLimpar(it) && visivel(it)) { if (!it.alvo) guardado.push(it.id); if (it.alvo) oc[it.id] = true; else it.por(false); }
    for (const id of antes) if (!guardado.includes(id)) { const it = itens.find((x) => x.id === id); if (it && !it.ler()) guardado.push(id); }   // o que uma limpeza anterior tirou e ainda não voltou continua na lista para voltar
    aoLimpar(); gravar(); aplica(); }
  function mostrarTudo() { for (const it of itens) { if (it.alvo) delete oc[it.id]; else if (guardado.includes(it.id) && !it.ler()) it.por(true); } guardado = []; gravar(); aplica(); }
  // a cena já está limpa? (nada do que "Ocultar tudo" tira está à vista, e nada mais está aberto sobre ela)
  const limpa = () => !sobra() && !itens.some((it) => entraNoLimpar(it) && visivel(it));

  // ---------------------------------------------------------------- o "×" de cada janela ou grupo de botões
  for (const it of itens) if (it.alvo && !it.semX) for (const el of document.querySelectorAll(it.alvo)) {
    if (el.querySelector(':scope > .ex-x')) continue;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'ex-x'; x.textContent = '×'; x.dataset.exOcultar = it.id;
    x.title = `Ocultar: ${it.nome}. Para reexibir: botão Exibir, no topo, ou tecla P.`; x.setAttribute('aria-label', `Ocultar ${it.nome}`);
    x.addEventListener('click', (e) => { e.stopPropagation(); por(it.id, false); }); el.appendChild(x);
  }

  // ---------------------------------------------------------------- o menu do botão Exibir
  function desMenu() {
    menu.innerHTML = '<b class="ex-tit">Sobre a cena 3D</b>' + itens.map((it) => `<label${pede[it.id] && !visivel(it) ? ' class="ex-pede"' : ''}><input type="checkbox" data-ex="${it.id}"${visivel(it) ? ' checked' : ''}> ${it.nome}${pede[it.id] && !visivel(it) ? ' <i>espera por você</i>' : ''}</label>`).join('')
      + '<div class="ex-linha"><button type="button" class="botao" data-ex-tudo="0">Ocultar tudo</button><button type="button" class="botao" data-ex-tudo="1">Mostrar tudo</button></div><small>Tecla <kbd>P</kbd>: oculta tudo ou mostra tudo.</small>';
    const r = botao.getBoundingClientRect(); menu.style.top = Math.round(r.bottom + 6) + 'px'; menu.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.left))) + 'px';
  }
  function abre(on) {
    if (!on) { if (menu) { menu.remove(); menu = null; } botao.setAttribute('aria-expanded', 'false'); return; }
    menu = document.createElement('div'); menu.className = 'ex-menu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Exibir ou ocultar o que fica sobre a cena'); document.body.appendChild(menu);
    menu.addEventListener('change', (e) => { const id = e.target.dataset.ex; if (id) por(id, e.target.checked); });
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-ex-tudo]'); if (!b) return; if (b.dataset.exTudo === '1') mostrarTudo(); else ocultarTudo(); });
    botao.setAttribute('aria-expanded', 'true'); desMenu();
  }
  botao.setAttribute('aria-haspopup', 'dialog'); botao.addEventListener('click', () => abre(!menu));
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target) && e.target !== botao) abre(false); });
  window.addEventListener('resize', () => { if (menu) desMenu(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu) { abre(false); return; }
    if ((e.key !== 'p' && e.key !== 'P') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest && e.target.closest('input, select, textarea, [contenteditable]')) return; if (!teclaLivre()) return;
    e.preventDefault(); if (limpa()) mostrarTudo(); else ocultarTudo();          // P limpa a cena; com a cena já limpa, traz tudo de volta
  });

  aplica();
  return { por, ocultarTudo, mostrarTudo, atualiza: aplica, visivel: (id) => { const it = itens.find((x) => x.id === id); return !!it && visivel(it); },
    /** um item (normalmente oculto) passou a esperar uma ação da pessoa, ou deixou de esperar */
    atencao(id, on) { if (!!pede[id] === !!on) return; pede[id] = !!on; aplica(); } };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
