// [Bancada de sensores] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Bancada de sensores',
    paginas: [
      { nome: 'Bancada', col: 4,
        itens: [
          { id: 'ligar', clique: '#btnLigar3d', txt: texto('#btnLigar3d', 'Ligar a bancada'), cor: 'verde', w: 2 },
          { id: 'porta', clique: '#btnPorta', txt: texto('#btnPorta', 'Quadro') }, { id: 'tampa', clique: '#btnTampa', txt: texto('#btnTampa', 'Tampa') },
          { id: 'medir', clique: '#btnMedir3d', txt: texto('#btnMedir3d', 'Multímetro'), on: apertado('#btnMedir3d'), w: 2 },
          { id: 'feixes', clique: '#chkFeixes', txt: 'Feixes dos sensores', val: simNao('#chkFeixes', 'à mostra', 'ocultos'), on: marcada('#chkFeixes'), w: 2 },
          { id: 'rot', clique: '#chkRotulos', txt: 'Rótulos', val: simNao('#chkRotulos', 'à mostra', 'ocultos'), on: marcada('#chkRotulos') },
          { id: 'canaleta', clique: '#chkCanaleta', txt: 'Fios pela canaleta', val: simNao('#chkCanaleta', 'sim', 'não'), on: marcada('#chkCanaleta') },
        ] },
    ],
  });
}
