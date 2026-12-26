// [Bancada SSW-05] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Bancada soft-starter SSW-05', ligada: caixa,
    paginas: [
      { nome: 'Bancada', col: 4,
        itens: [
          { id: 'chave', clique: '#btn-chave', txt: texto('#btn-chave', 'Chave geral'), cor: 'verde', w: 2 },
          { id: 'rearm', clique: '#btn-rearm', txt: 'Rearmar', val: 'disjuntor / DR', cor: 'azul' }, { id: 'emg', clique: '#btn-emg', txt: 'Emergência', cor: 'vermelho', on: apertado('#btn-emg') },
          { id: 'gab', clique: '#btn-gabarito', txt: 'Montar gabarito', w: 2 },
          { id: 'rep', clique: '#btn-repair', txt: 'Reparar', val: 'substituir', hab: () => !!$('#dmg-box') && !$('#dmg-box').classList.contains('hidden') },
          { id: 'rst', clique: '#btn-reset-sim', txt: 'Reiniciar simulação', cor: 'cinza' },
          { id: 'carga', num: '#load', txt: 'Carga no eixo do motor', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'xray', clique: '#btn-3d-xray', txt: 'Motor por dentro', on: apertado('#btn-3d-xray'), w: 2 },
        ] },
    ],
  });
}
