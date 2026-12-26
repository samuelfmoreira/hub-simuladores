// [Célula robótica com Sistema de Visão] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const apertado = (s) => () => !!$(s) && ($(s).getAttribute('aria-pressed') === 'true' || /\b(on|ativo|ativa|active|sel|travado|acionado|ligado)\b/.test($(s).className));
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  const op = (a) => `.op-botoes [data-acao=${a}]`, modo = (m) => `button[data-modo=${m}]`;
  return ligarMesa({
    titulo: 'Célula robótica com Sistema de Visão',
    paginas: [
      { nome: 'Operador', col: 4,
        visor: () => [texto('#opMsg')()],
        itens: [
          { id: 'liga', clique: op('liga'), txt: 'Liga', cor: 'verde' }, { id: 'desliga', clique: op('desliga'), txt: 'Desliga', cor: 'preto' }, { id: 'reset', clique: op('reset'), txt: 'Reset', cor: 'azul' },
          { id: 'emerg', clique: op('emergencia'), txt: 'Emergência', cor: 'vermelho', on: apertado(op('emergencia')) },
          { id: 'porta', clique: op('porta'), txt: texto(op('porta'), 'Porta'), on: apertado(op('porta')) },
          { id: 'demo', clique: '#btnDemo', txt: 'Demonstração', val: 'um clique', w: 2 },
          { id: 'mdemo', clique: modo('demo'), txt: 'CLP virtual', on: apertado(modo('demo')), quebra: true }, { id: 'mclp', clique: modo('clp'), txt: 'CLP real', on: apertado(modo('clp')) }, { id: 'mman', clique: modo('manual'), txt: 'Manual', on: apertado(modo('manual')) },
        ] },
    ],
  });
}
