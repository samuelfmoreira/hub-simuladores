// [Bancada eletropneumática] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Bancada eletropneumática',
    paginas: [
      { nome: 'Bancada', col: 4,
        visor: () => [$('#mmFlutua') && !$('#mmFlutua').hidden ? `Multímetro: ${texto('#mmNum')()} ${texto('#mmPontas')()}` : ''],
        itens: [
          { id: 'pressao', clique: '#chkPressao', txt: 'Pressão nos tubos', val: simNao('#chkPressao', 'à mostra', 'oculta'), on: marcada('#chkPressao'), w: 2 },
          { id: 'mm', clique: '#btnMM3d', txt: 'Multímetro', on: apertado('#btnMM3d') }, { id: 'mmmodo', clique: '#mmModo', txt: 'V⎓ / Ω', hab: () => !!$('#mmFlutua') && !$('#mmFlutua').hidden },
          { id: 'rot', clique: '#chkRotulos', txt: 'Nomes das peças', val: simNao('#chkRotulos', 'à mostra', 'ocultos'), on: marcada('#chkRotulos'), w: 2 },
          { id: 'arrumar', clique: '#btnArrumar', txt: 'Arrumar a bancada', w: 2 },
        ] },
    ],
  });
}
