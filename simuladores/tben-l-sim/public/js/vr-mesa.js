// [TBEN-L] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Módulo I/O remoto Turck TBEN-L', ligada: caixa,
    paginas: [
      { nome: 'Célula', col: 4,
        itens: [
          { id: 'start', segura: '#bStart', txt: 'Partir', cor: 'verde' }, { id: 'stop', segura: '#bStop', txt: 'Parar', cor: 'vermelho' }, { id: 'reset', segura: '#bReset', txt: 'Rearmar', cor: 'azul' },
          { id: 'estop', clique: '#bEstop', txt: 'Emergência', cor: 'vermelho', on: () => !!$('#bEstop') && $('#bEstop').getAttribute('aria-pressed') === 'true' },
          { id: 'feed', clique: '#feed', txt: 'Chegada de caixas', val: simNao('#feed', 'sim', 'não'), on: marcada('#feed'), w: 2 },
          { id: 'cena', clique: '#bScene', txt: 'Reiniciar cena', cor: 'cinza', w: 2 },
        ] },
    ],
  });
}
