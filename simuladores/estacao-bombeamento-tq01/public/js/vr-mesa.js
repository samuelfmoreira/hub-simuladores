// [TQ-01] A MESA DE COMANDOS do óculos: o inversor CFW500 e o painel de operação, dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js). Cada item aponta para o botão que já existe nesta tela:
// quando a pessoa de óculos aperta, o núcleo aperta o botão DE VERDADE (as teclas do inversor mandam o mesmo
// { tipo: 'tecla', tecla, pressionada } de sempre). Nada novo no servidor. A caixa "O que o óculos pode fazer" desliga tudo.
import { ligarMesa } from '../vr-nucleo/comandos.js';

const br = (v, d = 1) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const $ = (s) => document.querySelector(s);

/** @param estado função que devolve o último estado recebido do simulador (ou null) */
export function ligarMesaTQ01({ estado }) {
  const E = () => estado() || {}, hmi = () => (E().inv && E().inv.hmi) || {}, q = () => E().quadro || {}, ihm = () => E().ihm || {};
  const tecla = (k) => `#inversor .tc[data-k=${k}]`;                 // as teclas da IHM do inversor (cfw-view.js), estejam na aba ou na janela flutuante
  /** digita um valor no teclado numérico da IHM do operador, como o operador faria: abre o campo, limpa, digita e confirma */
  function digitaIHM(campo, v) {
    const h = $('.ihm-op'); if (!h) return;
    const bt = (k) => h.querySelector(`.ihm-kp-grid [data-k="${k}"]`).click();
    h.querySelector(campo === 'vel' ? '#fVel' : '#fSp').click(); bt('clr');
    for (const ch of (campo === 'vel' ? String(Math.round(v)) : v.toFixed(1).replace('.', ','))) bt(ch);
    bt('ok');
  }

  return ligarMesa({
    titulo: 'Estação de bombeamento TQ-01',
    ligada: () => E().vrInterage !== false,                           // a caixa "O que o óculos pode fazer" da janela do QR Code
    paginas: [
      { nome: 'Inversor CFW500', col: 5,
        lcd: () => { const h = hmi(), on = (v) => !!(h.ligado && (h.boot || v));
          return { apagado: !h.ligado, pri: h.principal, sec: h.secundario, un: h.unidade, pisca: !!h.piscar, barra: h.barra || 0,
            selos: [['LOC', on(h.loc)], ['REM', on(h.rem)], ['RUN', on(h.run)], ['CONF', on(h.conf)], ['SUB', on(h.sub)], [h.giro === 'AH' ? '↺' : '↻', on(h.giroAtivo || h.run)], [h.menu && h.menu !== 'TODOS' ? h.menu : '', on(true)]] }; },
        visor: () => { const h = hmi();
          if (!h.ligado) return ['Inversor desenergizado: ligue o disjuntor Q1 (página Painel).'];
          return [h.ajuda ? h.ajuda + (h.opcao ? ' — ' + h.opcao : '') : h.nivel === 'menu' ? '▲ ▼ escolhem o grupo de parâmetros. ENTER entra.' : 'Monitoração. MENU/ENTER abre os parâmetros.', h.msgDet || `${br(E().inv ? E().inv.fHz : 0)} Hz · ${br(E().iMot || 0)} A · ${E().inv && E().inv.rodando ? 'bomba rodando' : 'bomba parada'}`]; },
        itens: [
          { id: 'back', segura: tecla('back'), txt: 'BACK ESC' },
          { id: 'up', segura: tecla('up'), txt: '▲' },
          { id: 'down', segura: tecla('down'), txt: '▼' },
          { id: 'enter', segura: tecla('enter'), txt: 'MENU ENTER', w: 2 },
          { id: 'giro', segura: tecla('giro'), txt: '↻', val: 'sentido', cor: 'cinza' },
          { id: 'locrem', segura: tecla('locrem'), txt: 'LOC REM', cor: 'cinza' },
          { id: 'jog', segura: tecla('jog'), txt: 'JOG', cor: 'cinza' },
          { id: 'stop', segura: tecla('stop'), txt: 'O', val: 'para', cor: 'vermelho' },
          { id: 'start', segura: tecla('start'), txt: 'I', val: 'gira', cor: 'verde' },
        ] },
      { nome: 'Painel', col: 6,
        visor: () => { const e = E(); if (!e.inv) return ['Aguardando o simulador…'];
          const st = q().S0 ? 'EMERGÊNCIA' : !e.inv.power ? 'Q1 desligado' : e.inv.falha ? 'FALHA ' + e.inv.codFalha : e.inv.rodando ? 'Bomba rodando' : 'Bomba parada';
          return [`${q().S4 === 'auto' ? 'AUTOMÁTICO' : 'MANUAL'} · ${st} · ${br(e.inv.fHz)} Hz · ${e.comm && e.comm.clpConectado ? 'CLP ligado' : 'sem CLP: as botoeiras não partem a bomba'}`,
            `Nível ${br(e.h, 2)} m (${Math.round(e.h / 3 * 100)} %) · entra ${br(e.qIn)} · sai ${br(e.qOut)} m³/h${q().H2 ? ' · ALARME' : ''}${q().H3 ? ' · FALHA' : ''}${q().H4 ? ' · SIRENE' : ''}`]; },
        itens: [
          { id: 'S1', segura: '#doorHost .pb.go', txt: 'Liga B-01', val: 'S1', cor: 'verde', on: () => !!q().H1 },
          { id: 'S2', segura: '#doorHost .pb.stop', txt: 'Desliga', val: 'S2', cor: 'vermelho' },
          { id: 'S3', segura: '#doorHost .pb.reset', txt: 'Reset', val: 'S3', cor: 'azul' },
          { id: 'S0', clique: '#doorHost .pb.mush', txt: 'Emergência', val: () => (q().S0 ? 'TRAVADA: soltar' : 'S0'), cor: 'vermelho', on: () => !!q().S0 },
          { id: 'S4', clique: () => $(`#doorHost .selector button.${q().S4 === 'auto' ? 'p0' : 'p2'}`), txt: 'Seletor S4', val: () => (q().S4 === 'auto' ? 'AUTOMÁTICO' : 'MANUAL'), on: () => q().S4 === 'auto' },
          { id: 'Q1', clique: '#q1Btn', txt: 'Disjuntor Q1', val: () => (q().q1 ? 'ligado' : 'desligado'), on: () => !!q().q1 },
          { id: 'vel', txt: 'Velocidade (IHM)', passo: 10, fmt: (v) => `${v} %`, num: { ler: () => ihm().vel, por: (v) => digitaIHM('vel', v), min: 0, max: 100 } },
          { id: 'sp', txt: 'Setpoint (IHM)', passo: 0.1, fmt: (v) => `${br(v, 2)} m`, num: { ler: () => ihm().sp, por: (v) => digitaIHM('sp', v), min: 0, max: 3 } },
          { id: 'hv', txt: 'Válvula HV-01', passo: 20, fmt: (v) => `${v} % aberta`, num: '#rngCons' },
        ] },
    ],
  });
}
