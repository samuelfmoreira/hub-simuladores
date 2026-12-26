// [Sensor de nível ultrassônico] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Sensor de nível ultrassônico', ligada: caixa,
    paginas: [
      { nome: 'Tanque', col: 4,
        itens: [
          { id: 'encher', clique: '#btnFill', txt: 'Encher', cor: 'azul' }, { id: 'parar', clique: '#btnStop', txt: 'Parado' }, { id: 'esvaziar', clique: '#btnDrain', txt: 'Esvaziar', cor: 'amarelo' },
          { id: 'pulso', clique: '#btnPause', txt: 'Pausar pulso' },
          { id: 'nivel', num: '#inLevel', txt: 'Nível do tanque', passo: 0.25, fmt: (v) => Number(v).toFixed(2).replace('.', ',') + ' m', w: 2 },
          { id: 'temp', num: '#inTemp', txt: 'Temperatura do ar', passo: 10, fmt: (v) => v + ' °C', w: 2 },
          { id: 'espuma', num: '#inFoam', txt: 'Espuma', passo: 20, fmt: (v) => v + ' %', w: 2 },
          { id: 'obs', clique: '#inObs', txt: 'Obstáculo no feixe', val: simNao('#inObs', 'sim', 'não'), on: marcada('#inObs'), cor: 'amarelo' },
          { id: 'demo', clique: '#btnDemo', txt: texto('#btnDemo', 'CLP de demonstração') },
        ] },
    ],
  });
}
