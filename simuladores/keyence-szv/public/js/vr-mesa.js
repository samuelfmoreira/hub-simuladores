// [Scanner de segurança SZ-V] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Scanner de segurança Keyence SZ-V',
    paginas: [
      { nome: 'Coluna de comando', col: 4,
        itens: [
          { id: 'partida', segura: '.bt22[data-b=partida]', txt: 'Partida', cor: 'verde' }, { id: 'parada', segura: '.bt22[data-b=parada]', txt: 'Parada', cor: 'vermelho' }, { id: 'reset', segura: '.bt22[data-b=reset]', txt: 'Reset', cor: 'azul' },
          { id: 'emerg', clique: '#btEmerg', txt: 'Emergência', cor: 'vermelho', on: apertado('#btEmerg') },
          { id: 'autoop', clique: '#ckAutoOp', txt: 'Operador automático', val: simNao('#ckAutoOp'), on: marcada('#ckAutoOp'), w: 2 },
          { id: 'zonas', clique: '#ckZonas', txt: 'Zonas no piso', val: simNao('#ckZonas', 'à mostra', 'ocultas'), on: marcada('#ckZonas'), w: 2 },
        ] },
      { nome: 'SZ-V', col: 4,
        itens: [
          { id: 'energia', clique: '#btEnergia', txt: texto('#btEnergia', 'Energia do SZ-V'), w: 2 }, { id: 'precfg', clique: '#btPreCfg', txt: 'Configuração do guia', val: 'gravar', w: 2 },
          { id: 'mestre', clique: '#btMestre', txt: texto('#btMestre', 'CLP de teste'), val: texto('#mestreEstado'), w: 2 },
          { id: 'sujeira', num: '#rgSujeira', txt: 'Sujeira na janela', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'edm', clique: '#ckEdm', txt: 'EDM ligado', val: simNao('#ckEdm', 'sim', 'não'), on: marcada('#ckEdm'), w: 2 },
          { id: 'laser', clique: '#ckLaserOff', txt: 'Chave Laser OFF', val: simNao('#ckLaserOff'), on: marcada('#ckLaserOff'), w: 2 },
        ] },
    ],
  });
}
