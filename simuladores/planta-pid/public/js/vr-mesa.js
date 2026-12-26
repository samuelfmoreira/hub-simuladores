// [Planta piloto de controle PID] A MESA DE COMANDOS do óculos: os quatro controladores, a planta e o inversor dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js). O que a pessoa aperta de óculos vira, aqui na tela do PC,
// o mesmo comando que os botões da tela mandam (cmd) ou o aperto de verdade das teclas da HMI do inversor. Nada novo no servidor.
import { ligarMesa } from '../vr-nucleo/comandos.js';
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');

export function ligarMesaVR({ estado, cmd, LACOS, TX }) {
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
  const tecla = (k) => `.hmi-teclas [data-k=${k}]`, hmi = () => (R() && R().inv.hmi) || {};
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
      { nome: 'Inversor CFW500', col: 4,
        lcd: () => { const h = hmi(), on = (v) => !!(h.ligado && (h.boot || v)); return { apagado: !h.ligado, pri: h.principal, sec: h.secundario, un: h.unidade, pisca: !!h.piscar, barra: h.barra || 0, selos: [['LOC', on(h.loc)], ['REM', on(h.rem)], ['RUN', on(h.run)], ['CONF', on(h.conf)], ['SUB', on(h.sub)], ['↻', on(h.giroAtivo || h.run)], [h.menu || '', on(true)]] }; },
        visor: () => { const r = R(); return r ? [`${br(r.inv.f, 1)} Hz · ${r.inv.rpm} rpm · ${br(r.inv.i, 2)} A · ${r.inv.locRem}${r.inv.falha ? ' · FALHA F' + String(r.inv.falha).padStart(4, '0') : ''}`] : ['']; },
        itens: [
          { id: 'back', segura: tecla('back'), txt: 'BACK ESC' }, { id: 'up', segura: tecla('up'), txt: '▲' }, { id: 'down', segura: tecla('down'), txt: '▼' }, { id: 'enter', segura: tecla('enter'), txt: 'MENU ENTER' },
          { id: 'giro', segura: tecla('giro'), txt: '↻', val: 'sentido', cor: 'cinza' }, { id: 'locrem', segura: tecla('locrem'), txt: 'LOC REM', cor: 'cinza' }, { id: 'jog', segura: tecla('jog'), txt: 'JOG', cor: 'cinza', w: 2 },
          { id: 'start', segura: tecla('start'), txt: 'I', val: 'gira', cor: 'verde', w: 2 }, { id: 'stop', segura: tecla('stop'), txt: 'O', val: 'para', cor: 'vermelho', w: 2 },
        ] },
    ],
  });
}
