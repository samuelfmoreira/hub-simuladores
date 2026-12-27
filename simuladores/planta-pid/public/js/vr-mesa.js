// [Planta piloto de controle PID] A MESA DE COMANDOS do óculos: os quatro controladores, a planta e o inversor dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js). O que a pessoa aperta de óculos vira, aqui na tela do PC,
// o mesmo comando que os botões da tela mandam (cmd) ou o aperto de verdade das teclas da HMI do inversor. Nada novo no servidor.
import { ligarMesa } from '../vr-nucleo/comandos.js';
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');

export function ligarMesaVR({ estado, cmd, LACOS, TX, inst }) {
  const R = () => estado() || null, L = (id) => (R() ? R().lacos[id] : null), calado = (c) => cmd(c, true);
  const COR = { FIC: 'azul', PIC: 'cinza', LIC: 'verde', TIC: 'amarelo' }, PASSO = { FIC: 1, PIC: 0.1, LIC: 5, TIC: 1 }, CASAS = { FIC: 1, PIC: 2, LIC: 1, TIC: 1 };
  const malha = (id) => {
    const T = () => TX[(L(id) || {}).tx || LACOS[id].pv], interno = () => !!R() && R().comando === 'interno';
    return [
      { id: id + 'pv', txt: LACOS[id].tag, val: () => (L(id) ? `${br(L(id).pv, CASAS[id])} ${T().un}` : ''), cor: COR[id] },
      { id: id + 'sp', txt: 'SP', num: { ler: () => (L(id) ? L(id).sp : 0), por: (v) => calado({ t: 'laco', id, sp: v }), min: () => T().lo, max: () => T().hi }, passo: PASSO[id], fmt: (v) => br(v, CASAS[id]), hab: interno },
      { id: id + 'md', txt: () => (L(id) && L(id).modo !== 'MAN' ? 'AUTOMÁTICO' : 'MANUAL'), val: 'trocar', on: () => !!L(id) && L(id).modo !== 'MAN', clique: () => cmd({ t: 'laco', id, modo: L(id) && L(id).modo !== 'MAN' ? 'MAN' : 'AUTO' }), hab: interno },
      { id: id + 'mv', txt: 'Saída', num: { ler: () => (L(id) ? L(id).u : 0), por: (v) => calado({ t: 'laco', id, mv: v }), min: 0, max: 100 }, passo: 5, fmt: (v) => br(v, 0) + ' %', hab: () => interno() && !!L(id) && L(id).modo === 'MAN' },
    ];
  };
  const tecla = (k) => `.inversor .tc[data-k=${k}]`, hmi = () => (R() && R().inv.hmi) || {};
  // ----- instrumentos: o módulo de ajuste do VEGASON 61, a chave magnética dos Smar e os botões dos demais (os mesmos comandos da aba Instrumentos)
  const SM = ['PT', 'LT2', 'TT2', 'FY'], NSM = { PT: 'PT-01 LD301', LT2: 'LT-02 LD301', TT2: 'TT-02 TT301', FY: 'FY-01 FY301' }; let qSm = 0;
  const I = () => (R() ? R().inst : null), sm = () => (I() ? I().smar[SM[qSm]] : null), pend = () => (I() ? Object.values(I().pend).filter((l) => l.length).length : 0);
  const telaVega = () => { if (!I() || !inst) return ['']; const T = inst.modulo.tela(), L = [`${T.titulo || ''}  ${T.num || ''}`.trim()]; if (T.lista) T.lista.itens.forEach((x, i) => L.push((i === T.lista.sel ? '▶ ' : '   ') + x)); for (const l of T.linhas || []) L.push(l.t); return L.slice(0, 6); };
  const tv = (k) => ({ id: 'vg_' + k, txt: { esc: 'ESC', mais: '+', seta: '->', ok: 'OK' }[k], clique: () => inst && inst.tecla(k), cor: 'cinza' });
  const chave = (f) => ({ id: 'ch_' + f, txt: 'Chave em ' + f, val: () => (sm() && sm().chave === f ? 'no furo' : 'fora'), on: () => !!sm() && sm().chave === f, clique: () => calado({ t: 'inst', id: SM[qSm], acao: 'chave', v: sm() && sm().chave === f ? null : f }), cor: 'azul', w: 2 });
  const cp = (id, v, txt, val, cor) => ({ id: `cp_${id}_${v}`, txt, val, clique: () => cmd({ t: 'campo', id, acao: 'agir', v }), cor, w: 2 });
  return ligarMesa({
    titulo: 'Planta piloto de controle PID',
    paginas: [
      { nome: 'Malhas', col: 4,
        visor: () => { const r = R(); return r ? [r.comando === 'clp' ? 'CLP da rede no comando: aqui só se observa.' : `Estratégia ${r.estrategia} · bomba ${br(r.inv.f, 1)} Hz · válvula ${br(r.x, 0)} % · nível ${br(r.h, 1)} cm`] : ['']; },
        itens: [...malha('FIC'), ...malha('PIC'), ...malha('LIC'), ...malha('TIC')] },
      { nome: 'Planta', col: 4,
        visor: () => { const r = R(); return r ? [`Vazão ${br(r.q, 1)} L/min · pressão ${br(r.p, 2)} bar · nível ${br(r.h, 1)} cm · saída ${br(r.tx.TT.pv, 1)} °C`] : ['']; },
        itens: [
          { id: 'partida', txt: 'Ponto de partida', val: 'bomba ligada, manual', clique: () => cmd({ t: 'gabarito' }), cor: 'azul', w: 2 },
          { id: 'bomba', txt: () => (R() && R().bomba ? 'Bomba ligada' : 'Bomba desligada'), val: 'trocar', on: () => !!R() && R().bomba, clique: () => cmd({ t: 'bomba', v: !(R() && R().bomba) }), cor: 'verde', w: 2 },
          { id: 'estr', txt: 'Estratégia', num: { ler: () => (R() ? R().estrategia : 1), por: (v) => cmd({ t: 'estrategia', v }), min: 1, max: 6 }, passo: 1, fmt: (v) => String(v), w: 2 },
          { id: 'hv', txt: 'HV-01 (consumo)', num: { ler: () => (R() ? R().hv : 0), por: (v) => calado({ t: 'hv', v }), min: 0, max: 100 }, passo: 10, fmt: (v) => br(v, 0) + ' %', w: 2 },
          { id: 'sc', txt: 'Velocidade SC-01', num: { ler: () => (R() ? R().at.SC.u : 0), por: (v) => calado({ t: 'atuador', id: 'SC', v }), min: 0, max: 100 }, passo: 5, fmt: (v) => br(v, 0) + ' %', hab: () => !!R() && R().at.SC.fonte === 'MAN' && R().comando === 'interno', w: 2 },
          { id: 'fv', txt: 'Válvula FV-01', num: { ler: () => (R() ? R().at.FV.u : 0), por: (v) => calado({ t: 'atuador', id: 'FV', v }), min: 0, max: 100 }, passo: 5, fmt: (v) => br(v, 0) + ' %', hab: () => !!R() && R().at.FV.fonte === 'MAN' && R().comando === 'interno', w: 2 },
          { id: 'aq', txt: () => (R() && R().aquecedor ? 'Aquecedor ligado' : 'Aquecedor desligado'), val: 'chave', on: () => !!R() && R().aquecedor, clique: () => cmd({ t: 'aquecedor', v: !(R() && R().aquecedor) }), cor: 'amarelo', w: 2 },
          { id: 'ty', txt: 'Potência TY-01', num: { ler: () => (R() ? R().at.TY.u : 0), por: (v) => calado({ t: 'atuador', id: 'TY', v }), min: 0, max: 100 }, passo: 5, fmt: (v) => br(v, 0) + ' %', hab: () => !!R() && R().at.TY.fonte === 'MAN' && R().comando === 'interno', w: 2 },
          { id: 'rearme', txt: 'Rearmar termostato', clique: () => cmd({ t: 'rearme' }), hab: () => !!R() && R().termico, cor: 'vermelho', w: 2 },
          { id: 'tempo', txt: 'Tempo da planta', num: { ler: () => (R() ? [1, 2, 5, 10, 20].indexOf(R().tempo) : 0), por: (v) => cmd({ t: 'tempo', v: [1, 2, 5, 10, 20][v] }), min: 0, max: 4 }, passo: 1, fmt: (v) => '× ' + [1, 2, 5, 10, 20][v], w: 2 },
        ] },
      { nome: 'VEGASON 61', col: 4,
        visor: telaVega,
        itens: [tv('esc'), tv('mais'), tv('seta'), tv('ok'),
          { id: 'vg_fab', txt: 'Reset de fábrica', val: '0 % = 5,000 m', clique: () => cmd({ t: 'vega', c: { tipo: 'reset', qual: 'basico' } }), cor: 'vermelho', w: 2 },
          { id: 'vg_pro', txt: 'Calibração de projeto', val: '1,100 m e 0,300 m', clique: () => cmd({ t: 'vegaPronto' }), cor: 'verde', w: 2 }] },
      { nome: 'Instrumentos', col: 4,
        visor: () => { const x = sm(); if (!x) return ['']; const l = x.lcd || {}; return [`${NSM[SM[qSm]]}:  ${l.num ?? ''}  ${(l.seta ? l.seta + ' ' : '') + (l.alfa ?? '')}`, pend() ? `${pend()} instrumento(s) com ajuste por fazer` : 'Todos os instrumentos de acordo com o projeto']; },
        itens: [
          { id: 'sm_qual', txt: 'Transmissor Smar', num: { ler: () => qSm, por: (v) => { qSm = Math.max(0, Math.min(3, Math.round(v))); }, min: 0, max: 3 }, passo: 1, fmt: (v) => NSM[SM[v]], w: 4 },
          chave('Z'), chave('S'),
          { id: 'sm_fab', txt: 'Smar de fábrica', clique: () => cmd({ t: 'inst', id: SM[qSm], acao: 'fabrica' }), cor: 'vermelho', w: 2 }, { id: 'sm_pro', txt: 'Smar de projeto', clique: () => cmd({ t: 'inst', id: SM[qSm], acao: 'pronto' }), cor: 'verde', w: 2 },
          cp('FSL', 'alta', 'SI5000', 'ajuste de vazão alta', 'amarelo'), cp('FSL', 'spMenos', 'SI5000 ◀', 'ponto de comutação', 'amarelo'), cp('FSL', 'spMais', 'SI5000 ▶', 'ponto de comutação', 'amarelo'), cp('TSHH', 'rearme', 'KP 81', 'rearme', 'vermelho'),
          { id: 'tudo_fab', txt: 'Comissionar do zero', val: 'tudo de fábrica', clique: () => cmd({ t: 'comissionar', v: 'fabrica' }), cor: 'vermelho', w: 2 }, { id: 'tudo_pro', txt: 'Deixar tudo pronto', val: 'ajuste de projeto', clique: () => cmd({ t: 'comissionar', v: 'pronto' }), cor: 'verde', w: 2 },
        ] },
      { nome: 'Inversor CFW500', col: 4,
        lcd: () => { const h = hmi(), on = (v) => !!(h.ligado && (h.boot || v)); return { apagado: !h.ligado, pri: h.principal, sec: h.secundario, un: h.unidade, pisca: !!h.piscar, barra: h.barra || 0, selos: [['LOC', on(h.loc)], ['REM', on(h.rem)], ['RUN', on(h.run)], ['CONF', on(h.conf)], ['SUB', on(h.sub)], ['↻', on(h.giroAtivo || h.run)], [h.menu || '', on(true)]] }; },
        visor: () => { const r = R(); return r ? [`${br(r.inv.f, 1)} Hz · ${r.inv.rpm} rpm · ${br(r.inv.i, 2)} A · ${r.inv.locRem}${r.inv.falha ? ' · FALHA F' + String(r.inv.falha).padStart(4, '0') : ''}`] : ['']; },
        itens: [
          { id: 'back', segura: tecla('back'), txt: 'BACK ESC' }, { id: 'up', segura: tecla('up'), txt: '▲' }, { id: 'down', segura: tecla('down'), txt: '▼' }, { id: 'enter', segura: tecla('enter'), txt: 'MENU ENTER' },
          { id: 'giro', segura: tecla('giro'), txt: '↻', val: 'sentido', cor: 'cinza' }, { id: 'locrem', segura: tecla('locrem'), txt: 'LOC REM', cor: 'cinza' }, { id: 'jog', segura: tecla('jog'), txt: 'JOG', cor: 'cinza', w: 2 },
          { id: 'start', segura: tecla('start'), txt: 'I', val: 'gira', cor: 'verde', w: 2 }, { id: 'stop', segura: tecla('stop'), txt: 'O', val: 'para', cor: 'vermelho', w: 2 },
          { id: 'porta', txt: () => (R() && R().porta ? 'Painel aberto' : 'Painel fechado'), val: 'abrir ou fechar a porta', on: () => !!R() && R().porta, clique: () => calado({ t: 'porta' }), cor: 'cinza', w: 4 },
        ] },
      { nome: 'Painel elétrico', col: 4,
        visor: () => { const p = R() && R().painel; return p ? [p.BE ? 'EMERGÊNCIA apertada' : !p.v24 ? 'Sem 24 Vcc no painel' : p.disparo && !p.Q1 ? 'Q1 aberto pela bobina de subtensão: religue à mão' : 'Painel energizado', R().k2 ? 'Contator K2 fechado' : 'Contator K2 aberto'] : ['']; },
        itens: [
          ...['Q0', 'Q1', 'Q2', 'F1', 'F2', 'F3', 'F10'].map((k) => ({ id: 'pn_' + k, txt: k, val: { Q0: 'geral', Q1: 'inversor', Q2: 'aquecedor', F1: 'comando', F2: '24 V campo', F3: '24 V rede', F10: 'fusíveis EPack' }[k], on: () => !!R() && !!R().painel[k], clique: () => cmd({ t: 'painel', id: k }), cor: 'cinza' })),
          { id: 'pn_BE', txt: 'BE-01', val: () => (R() && R().painel.BE ? 'APERTADA' : 'emergência'), on: () => !!R() && R().painel.BE, clique: () => cmd({ t: 'painel', id: 'BE' }), cor: 'vermelho' },
          { id: 'pn_porta', txt: () => (R() && R().porta ? 'Painel aberto' : 'Painel fechado'), val: 'abrir ou fechar', on: () => !!R() && R().porta, clique: () => calado({ t: 'porta' }), cor: 'cinza', w: 4 },
        ] },
    ],
  });
}
