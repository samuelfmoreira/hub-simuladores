// [KUKA KMP 600P] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'AMR KUKA KMP 600P', ligada: caixa,
    paginas: [
      { nome: 'Robô', col: 4,
        itens: [
          { id: 'standby', clique: '#btStandby', txt: 'Stand-by', val: 'liga e desliga', cor: 'branco' }, { id: 'start', segura: '#btStart', txt: 'Iniciar', cor: 'verde' },
          { id: 'reset', segura: '#btReset', txt: 'Reset', val: 'segure 2 s', cor: 'azul' }, { id: 'cabo', clique: '#btCabo', txt: 'Controle com fio', val: 'porta de depuração', cor: 'cinza' },
          { id: 'carregar', clique: '#btCarregar', txt: texto('#btCarregar', 'Recarregar') }, { id: 'pausar', clique: '#btPausar', txt: texto('#btPausar', 'Pausar') }, { id: 'recuperar', clique: '#btRecuperar', txt: 'Recuperar' },
          { id: 'demo', clique: '#btDemo', txt: texto('#btDemo', 'CLP de demonstração') },
          { id: 'soc', num: '#socSet', txt: 'Carga da bateria', passo: 10, fmt: (v) => v + ' %', w: 2 },
        ] },
      { nome: 'Planta', col: 4,
        itens: [
          { id: 'corpo', clique: '#btCorpo', txt: 'Corpo de prova', val: 'colocar' }, { id: 'palete', clique: '#btPalete', txt: 'Palete', val: 'colocar' }, { id: 'limpar', clique: '#btLimpar', txt: 'Tirar tudo', cor: 'cinza' }, { id: 'reiniciar', clique: '#btReiniciar', txt: 'Reiniciar a planta', cor: 'cinza' },
          { id: 'wifi', clique: '#fWifi', txt: 'Wi-Fi do AMR', val: simNao('#fWifi', 'caiu', 'normal'), on: marcada('#fWifi'), cor: 'amarelo', w: 2 },
          { id: 'scanner', clique: '#fScanner', txt: 'Scanner sujo', val: simNao('#fScanner', 'sim', 'não'), on: marcada('#fScanner'), cor: 'amarelo', w: 2 },
          { id: 'estop', clique: '#fEstopExt', txt: 'Emergência externa', val: simNao('#fEstopExt', 'acionada', 'solta'), on: marcada('#fEstopExt'), cor: 'vermelho', w: 2 },
        ] },
    ],
  });
}
