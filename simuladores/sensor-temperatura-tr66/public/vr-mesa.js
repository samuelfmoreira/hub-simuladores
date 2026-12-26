// [TR66] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from './vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Sensor de temperatura TR66', ligada: caixa,
    paginas: [
      { nome: 'Forno', col: 4,
        itens: [
          { id: 'bomba', clique: '#bBomba', txt: 'Bomba P-101', on: tem('#bBomba.on, #bBomba.ativo, #bBomba.ligado') }, { id: 'queim', clique: '#bQueim', txt: 'Queimador', on: tem('#bQueim.on, #bQueim.ativo, #bQueim.ligado') },
          { id: 'reset', clique: '#bReset', txt: 'Reset do trip', cor: 'azul' },
          { id: 'valv', num: '#rValvMan', txt: 'Válvula de gás TV-101', passo: 5, fmt: (v) => v + ' %', w: 2, quebra: true },
          { id: 'vazao', num: '#rVazao', txt: 'Vazão de carga', passo: 10, fmt: () => texto('#vVazao')(), w: 2 },
          { id: 'tent', num: '#rTent', txt: 'Temperatura de entrada', passo: 10, fmt: () => texto('#vTent')(), w: 2 },
          { id: 'gas', num: '#rGas', txt: 'Pressão do gás', passo: 0.5, fmt: () => texto('#vGas')(), w: 2 },
        ] },
      { nome: 'CLP de demonstração', col: 4,
        itens: [
          { id: 'dliga', clique: '#bDemoLiga', txt: texto('#bDemoLiga', 'Ligar forno'), cor: 'verde' }, { id: 'dauto', clique: '#bDemoAuto', txt: texto('#bDemoAuto', 'Automático') }, { id: 'dreset', clique: '#bDemoReset', txt: 'Reset do trip', cor: 'azul' },
          { id: 'sp', num: '#iSP', txt: 'Setpoint', passo: 10, fmt: (v) => v + ' °C', w: 2, quebra: true },
          { id: 'man', num: '#iManual', txt: 'Saída manual', passo: 5, fmt: (v) => v + ' %', w: 2 },
        ] },
    ],
  });
}
