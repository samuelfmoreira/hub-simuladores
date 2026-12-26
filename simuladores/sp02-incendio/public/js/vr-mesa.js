// [Sistema de Incêndio] A MESA DE COMANDOS do óculos: o painel de operação, o processo e as duas soft-starters SSW-05.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o que já existe nesta tela.
// A SSW-05 não tem teclado (como a de verdade): na mesa ficam os ajustes (trimpots), as chaves DIP, o RESET e os LEDs.
import { ligarMesa } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');

export function ligarMesaVR() {
  const selBombas = (i) => () => $(`.selector[aria-label="Seleção de bombas"] button.p${i}`);
  const selMA = (col, i) => () => { const s = $$('.selector[aria-label="Manual / automático"]')[col]; return s ? s.querySelector(`button.p${i}`) : null; };
  const pb = (nome) => `button.pb[aria-label$="(${nome})"]`;
  const bomba = (col, nome, L, D) => [
    { id: nome + 'a', clique: selMA(col, 0), txt: 'Auto', val: nome, on: () => { const b = selMA(col, 0)(); return !!b && b.getAttribute('aria-pressed') === 'true'; }, quebra: true },
    { id: nome + '0', clique: selMA(col, 1), txt: '0', val: nome, on: () => { const b = selMA(col, 1)(); return !!b && b.getAttribute('aria-pressed') === 'true'; } },
    { id: nome + 'm', clique: selMA(col, 2), txt: 'Man', val: nome, on: () => { const b = selMA(col, 2)(); return !!b && b.getAttribute('aria-pressed') === 'true'; } },
    { id: L, segura: pb(L), txt: 'Liga', val: nome, cor: 'verde' },
    { id: D, segura: pb(D), txt: 'Desliga', val: nome, cor: 'vermelho' },
  ];
  // ---- uma página por soft-starter
  const ssw = (i, nome) => {
    const H = () => $('#ssw' + i), linha = (k) => { const h = H(); return h ? txt(h.querySelectorAll('dl.kv dd')[k]) : ''; };
    const pot = (k, rotulo) => { const st = () => { const h = H(); return h ? h.querySelectorAll('.stepper')[k] : null; };
      return { id: `s${i}p${k}`, txt: rotulo, w: 3, passo: 1, fmt: () => txt(st() && st().querySelector('b')),
        num: { ler: () => 0, por: (v) => { const s = st(); if (s) s.querySelectorAll('button')[v > 0 ? 1 : 0].click(); }, min: -1, max: 1 } }; };
    const dip = (k, rotulo) => { const el = () => { const h = H(); return h ? h.querySelectorAll('[role=switch]')[k] : null; }, on = () => { const e = el(); return !!e && e.previousElementSibling && e.previousElementSibling.getAttribute('x') === '76'; };
      return { id: `s${i}d${k}`, clique: el, txt: rotulo, val: () => (k < 5 ? (on() ? 'ON' : 'OFF') : on() ? 'AUTO' : 'MAN'), on, quebra: k === 0 }; };
    return { nome, col: 6,
      visor: () => [`${txt(H() && H().querySelector('.soft-state'))} · saída ${linha(3)} · ${linha(4)} · rotação ${linha(5)}`, `Imagem térmica ${linha(6)} · Erro: ${linha(8) || 'nenhum'}`],
      itens: [pot(0, 'Rampa de aceleração'), pot(1, 'Rampa de desaceleração'), pot(2, 'Tensão inicial'), pot(3, 'Corrente do motor'),
        dip(0, 'Sobrecorrente'), dip(1, 'Falta de fase'), dip(2, 'Sequência'), dip(3, 'Rotor bloqueado'), dip(4, 'Sobrecarga'), dip(5, 'Reset'),
        { id: `s${i}r`, segura: () => H() && H().querySelector('g[role=button]'), txt: 'RESET', cor: 'azul', w: 2, quebra: true },
        { id: `s${i}t`, clique: () => { const h = H(); if (!h) return null; return [...h.querySelectorAll('svg g')].find((g) => g.querySelector('title') && /Tampa/.test(g.querySelector('title').textContent) && g.style.display !== 'none') || null; }, txt: 'Tampa', val: 'abrir ou fechar', cor: 'cinza', w: 2 },
      ] };
  };
  return ligarMesa({
    titulo: 'Sistema de Incêndio',
    ligada: () => !$('#vrInterage') || $('#vrInterage').checked,       // a caixa "O que o óculos pode fazer" da janela do QR Code
    paginas: [
      { nome: 'Bombas', col: 5,
        visor: () => [$$('.door-col').map((c) => { const on = [...c.querySelectorAll('.lamp.on')].map((l) => l.getAttribute('aria-label')); return on.length ? `${txt(c.querySelector('h3'))}: ${on.join(', ')}` : ''; }).filter(Boolean).join(' · ') || 'Painel de operação'],
        itens: [
          { id: 'selB1', clique: selBombas(0), txt: 'B01', val: 'seleção' }, { id: 'sel0', clique: selBombas(1), txt: '0', val: 'seleção' }, { id: 'selB2', clique: selBombas(2), txt: 'B02', val: 'seleção' },
          ...bomba(0, 'Bomba 01', 'B1_L', 'B1_D'), ...bomba(1, 'Bomba 02', 'B2_L', 'B2_D'),
        ] },
      { nome: 'Jockey', col: 5,
        itens: [...bomba(2, 'Jockey', 'BJ_L', 'BJ_D'),
          { id: 'hid', num: '#rngHyd', txt: 'Hidrante aberto', passo: 10, fmt: (v) => v + ' %', w: 2, quebra: true },
          { id: 'vaz', num: '#rngLeak', txt: 'Vazamento na rede', passo: 0.05, fmt: (v) => Math.round(v * 100) + ' %', w: 2 },
        ] },
      ssw(0, 'SSW-05 B01'), ssw(1, 'SSW-05 B02'),
    ],
  });
}
