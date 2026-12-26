// [UR5e] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Robô colaborativo UR5e',
    paginas: [
      { nome: 'Teach pendant', col: 4,
        visor: () => [`Robô: ${texto('#txtInit')()} · velocidade ${$('#slVel') ? $('#slVel').value : ''} %`],
        itens: [
          { id: 'init', clique: '#btInit', txt: 'Ligar o robô', val: texto('#txtInit'), w: 2 },
          { id: 'estop', clique: '#tpEstop', txt: 'Emergência', cor: 'vermelho', on: apertado('#tpEstop'), w: 2 },
          { id: 'play', clique: '#btPlay', txt: '▶ Executar', cor: 'verde' }, { id: 'pausa', clique: '#btStep', txt: 'Pausar', cor: 'amarelo' }, { id: 'stop', clique: '#btStop', txt: '■ Parar', cor: 'vermelho' },
          { id: 'free', clique: '#tpFreedrive', txt: 'Freedrive', on: apertado('#tpFreedrive') },
          { id: 'vel', num: '#slVel', txt: 'Velocidade', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'modo', clique: '#btOperacional', txt: 'Modo', val: texto('#btOperacional span') }, { id: 'remoto', clique: '#btRemoto', txt: 'Controle', val: texto('#btRemoto span') },
        ] },
      { nome: 'Célula', col: 4,
        itens: [
          { id: 'real', clique: '#chkReal', txt: 'Robô real', val: simNao('#chkReal', 'robô real', 'simulação'), on: marcada('#chkReal'), w: 2 },
          { id: 'ext', clique: '#chkEstopExt', txt: 'Emergência externa', val: simNao('#chkEstopExt', 'acionada', 'solta'), on: marcada('#chkEstopExt'), cor: 'vermelho', w: 2 },
          { id: 'reset', clique: '#btCelulaReset', txt: 'Reiniciar célula', cor: 'cinza', w: 2 },
        ] },
    ],
  });
}
