// [Processo com Sistema de Visão] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from './vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Processo com Sistema de Visão',
    paginas: [
      { nome: 'Painel', col: 4,
        itens: [
          { id: 'liga', segura: '#btLiga', txt: 'I', val: 'liga', cor: 'verde' }, { id: 'desliga', segura: '#btDesliga', txt: 'O', val: 'desliga', cor: 'vermelho' },
          { id: 'emerg', clique: '#btEmerg', txt: 'Emergência', cor: 'vermelho', on: tem('#btEmerg.travado, #btEmerg.on, #btEmerg.ativo, #btEmerg.acionado'), w: 2 },
          { id: 'boa', clique: '#btPecaBoa', txt: 'Peça boa', val: 'colocar', cor: 'verde' }, { id: 'ruim', clique: '#btPecaRuim', txt: 'Peça ruim', val: 'colocar', cor: 'amarelo' },
          { id: 'auto', clique: '#chkAuto', txt: 'Alimentação', val: simNao('#chkAuto', 'automática', 'manual'), on: marcada('#chkAuto'), w: 2 },
          { id: 'interv', num: '#rngIntervalo', txt: 'Intervalo das peças', passo: 1, fmt: (v) => String(v).replace('.', ',') + ' s', w: 2 },
          { id: 'defeito', num: '#rngDefeito', txt: 'Peças com defeito', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'clp', clique: '#chkSim', txt: 'CLP virtual', val: simNao('#chkSim'), on: marcada('#chkSim'), w: 2 },
          { id: 'zerar', clique: '#btZerar', txt: 'Zerar contadores', cor: 'cinza' }, { id: 'reset', clique: '#btResetar', txt: 'Resetar simulador', cor: 'cinza' },
        ] },
    ],
  });
}
