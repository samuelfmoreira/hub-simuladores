// [CFW500 em rede] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

/** @param estado função que devolve o último estado recebido do simulador (para o display do inversor) */
export function ligarMesaVR({ estado = () => null } = {}) {
  const hmi = () => (estado() && estado().hmi) || {}, tecla = (k) => `#inversor .tc[data-k=${k}]`;
  return ligarMesa({
    titulo: 'Inversor WEG CFW500', ligada: caixa,
    paginas: [
      { nome: 'Inversor CFW500', col: 5,
        lcd: () => { const h = hmi(), on = (v) => !!(h.ligado && (h.boot || v));
          return { apagado: !h.ligado, pri: h.principal, sec: h.secundario, un: h.unidade, pisca: !!h.piscar, barra: h.barra || 0,
            selos: [['LOC', on(h.loc)], ['REM', on(h.rem)], ['RUN', on(h.run)], ['CONF', on(h.conf)], ['SUB', on(h.sub)], [h.giro === 'AH' ? '↺' : '↻', on(h.giroAtivo || h.run)], [h.menu && h.menu !== 'TODOS' ? h.menu : '', on(true)]] }; },
        visor: () => { const h = hmi(); if (!h.ligado) return ['Inversor desenergizado: use Energizar, na página Bancada.'];
          return [h.ajuda ? h.ajuda + (h.opcao ? ' — ' + h.opcao : '') : h.nivel === 'menu' ? '▲ ▼ escolhem o grupo de parâmetros. ENTER entra.' : 'Monitoração. MENU/ENTER abre os parâmetros.', h.msgDet || '']; },
        itens: [
          { id: 'back', segura: tecla('back'), txt: 'BACK ESC' }, { id: 'up', segura: tecla('up'), txt: '▲' }, { id: 'down', segura: tecla('down'), txt: '▼' },
          { id: 'enter', segura: tecla('enter'), txt: 'MENU ENTER', w: 2 },
          { id: 'giro', segura: tecla('giro'), txt: '↻', val: 'sentido', cor: 'cinza' }, { id: 'locrem', segura: tecla('locrem'), txt: 'LOC REM', cor: 'cinza' }, { id: 'jog', segura: tecla('jog'), txt: 'JOG', cor: 'cinza' },
          { id: 'stop', segura: tecla('stop'), txt: 'O', val: 'para', cor: 'vermelho' }, { id: 'start', segura: tecla('start'), txt: 'I', val: 'gira', cor: 'verde' },
        ] },
      { nome: 'Bancada', col: 4,
        visor: () => [`Massa ${texto('#massaV')()} · inclinação ${texto('#inclV')()}`],
        itens: [
          { id: 'energia', clique: '#btnEnergia', txt: 'Alimentação', val: texto('#btnEnergia'), w: 2 },
          { id: 'cabo', clique: '#chkCabo', txt: 'Cabo de rede', val: simNao('#chkCabo', 'conectado', 'solto'), on: marcada('#chkCabo'), w: 2 },
          { id: 'ai1', num: '#ai1', txt: 'Entrada AI1', passo: 1, fmt: (v) => String(v).replace('.', ',') + ' V', w: 2 },
          { id: 'caixa', clique: '#btnCaixa', txt: 'Colocar caixa' }, { id: 'limpar', clique: '#btnLimpar', txt: 'Retirar caixas', cor: 'cinza' },
          { id: 'auto', clique: '#chkAuto', txt: 'Alimentador', val: simNao('#chkAuto', 'automático', 'parado'), on: marcada('#chkAuto'), w: 2 },
          { id: 'trava', clique: '#chkTrava', txt: 'Travar esteira', val: simNao('#chkTrava', 'travada', 'livre'), on: marcada('#chkTrava'), cor: 'vermelho', w: 2 },
          { id: 'massa', num: '#massa', txt: 'Massa da caixa', passo: 10, fmt: (v) => v + ' kg', w: 2 },
          { id: 'incl', num: '#incl', txt: 'Inclinação', passo: 2, fmt: (v) => v + '°', w: 2 },
        ] },
    ],
  });
}
