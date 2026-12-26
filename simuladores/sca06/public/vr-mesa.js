// [SCA06] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from './vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Servoconversor WEG SCA06', ligada: caixa,
    paginas: [
      { nome: 'Mestre (CLP)', col: 4,
        visor: () => [texto('#hmiState')() || texto('#hmiStateF')()],
        itens: [
          { id: 'con', clique: '#scConnect', txt: 'Conectar', cor: 'verde' }, { id: 'open', clique: '#scOpen', txt: 'Forward Open', cor: 'verde' }, { id: 'close', clique: '#scClose', txt: 'Forward Close', cor: 'cinza' }, { id: 'des', clique: '#scDisconnect', txt: 'Desconectar', cor: 'cinza' },
          { id: 'hab', clique: '#cwB3', txt: 'Habilita', val: simNao('#cwB3', 'bit 3 = 1', 'bit 3 = 0'), on: marcada('#cwB3'), cor: 'verde' },
          { id: 'stop', clique: '#cwB2', txt: 'STOP', val: simNao('#cwB2', 'bit 2 = 1', 'bit 2 = 0'), on: marcada('#cwB2'), cor: 'vermelho' },
          { id: 'rst', clique: '#cwB7', txt: 'Reset de falhas', cor: 'azul', w: 2 },
          { id: 'rpm', num: '#spdSlider', txt: 'Velocidade', passo: 100, fmt: (v) => v + ' rpm', w: 2 },
          { id: 'tq', num: '#tqSlider', txt: 'Torque', passo: 5, fmt: (v) => (v / 10).toFixed(1).replace('.', ',') + ' A', w: 2 },
        ] },
    ],
  });
}
