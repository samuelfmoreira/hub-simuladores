// [Smar 4–20 mA] A MESA DE COMANDOS do óculos: os botões do equipamento dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela,
// e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto, tem } from './vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a = 'ligado', b = 'desligado') => () => (marcada(s)() ? a : b);
const caixa = () => !$('#vrInterage') || $('#vrInterage').checked;   // a caixa "O que o óculos pode fazer" da janela do QR Code (quando o simulador tem)

export function ligarMesaVR() {
  return ligarMesa({
    titulo: 'Instrumentação 4–20 mA Smar', ligada: caixa,
    paginas: [
      { nome: 'Processo', col: 4,
        itens: [
          { id: 'emerg', clique: '#btEmergencia', txt: 'Emergência', cor: 'vermelho', on: tem('#btEmergencia.travado, #btEmergencia.on, #btEmergencia.ativo, #btEmergencia.acionado') },
          { id: 'reset', clique: '#btReset', txt: 'Reiniciar processo', cor: 'cinza' },
          { id: 'clp', clique: '#chkSim', txt: 'CLP virtual', val: simNao('#chkSim'), on: marcada('#chkSim'), w: 2 },
          { id: 'spn', num: '#rgSpNivel', txt: 'Setpoint de nível', passo: 5, fmt: (v) => v + ' %', w: 2 },
          { id: 'spt', num: '#rgSpTemp', txt: 'Setpoint de temperatura', passo: 5, fmt: (v) => v + ' °C', w: 2 },
          { id: 'cons', num: '#rgConsumo', txt: 'Consumo', passo: 10, fmt: (v) => v + ' %', w: 2 },
          { id: 'rede', num: '#rgRede', txt: 'Pressão da rede', passo: 0.5, fmt: (v) => String(v).replace('.', ',') + ' bar', w: 2 },
          { id: 'tin', num: '#rgTin', txt: 'Água fria', passo: 2, fmt: (v) => v + ' °C', w: 2 },
          { id: 'rapido', clique: '#btRapido', txt: 'Ajuste rápido', val: 'demonstração', w: 2 },
        ] },
    ],
  });
}
