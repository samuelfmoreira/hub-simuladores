// [Válvula de controle] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Válvula de controle com posicionador',
    paginas: [
      { nome: 'Válvula', col: 4,
        itens: [
          { id: 'ma', num: '#rmA', txt: 'Sinal 4–20 mA', passo: 2, fmt: (v) => Number(v).toFixed(1).replace('.', ',') + ' mA', w: 2 },
          { id: 'sp', num: '#rSp', txt: 'Setpoint', passo: 0.5, fmt: (v) => Number(v).toFixed(1).replace('.', ','), w: 2 },
          { id: 'auto', clique: '#bAuto', txt: texto('#bAuto', 'Automático'), on: tem('#bAuto.on') },
          { id: 'mv', num: '#rMv', txt: 'Saída manual', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'corte', clique: '#bCorte', txt: 'Corte', on: tem('#bCorte.on'), quebra: true }, { id: 'raio', clique: '#bRaio', txt: 'Raio-X', on: tem('#bRaio.on') }, { id: 'etq', clique: '#bEtq', txt: 'Etiquetas', on: tem('#bEtq.on') },
        ] },
    ],
  });
}
