// [Yaskawa GP25 · solda MAG] A MESA DE COMANDOS do óculos: o pendant e a célula dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela
// (o pendant de programação e a barra do 3D), e o que a pessoa aperta de óculos é apertado aqui, de verdade. Nada novo no servidor.
import { ligarMesa, texto } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a, b) => () => (marcada(s)() ? a : b);
const tem = (s, c) => () => !!$(s) && $(s).classList.contains(c), k = (id) => `#pad [data-k="${id}"], .pendant [data-k="${id}"], [data-k="${id}"]`;
export function ligarMesaVR() {
  const modo = (m) => ({ id: 'm' + m, clique: `[data-modo=${m}]`, txt: m, on: tem(`[data-modo=${m}]`, 'at') });
  const hab = (n, t) => ({ id: 'h' + n, clique: `[data-hab="${n}"]`, txt: t, on: tem(`[data-hab="${n}"]`, 'at') });
  const eixo = (id, t) => ({ id: 'e' + id.replace('-', 'n').replace('+', 'p'), segura: k(id), txt: t });   // o nome do item só pode ter letras, números e _: com + e − os dois botões do eixo ficavam com o MESMO nome e o − movia para o +
  return ligarMesa({
    titulo: 'Robô Yaskawa GP25 · pendant',
    paginas: [
      { nome: 'Pendant', col: 6,
        itens: [
          { ...modo('REMOTE'), w: 2 }, { ...modo('PLAY'), w: 2 }, { ...modo('TEACH'), w: 2 },
          { id: 'servo', clique: k('servo'), txt: 'SERVO ON', on: tem('[data-k=servo]', 'on'), cor: 'verde', w: 2 },
          { id: 'start', segura: k('start'), txt: 'START', cor: 'verde', w: 2 }, { id: 'hold', segura: k('hold'), txt: 'HOLD', cor: 'amarelo', w: 2 },
          { ...hab(0, 'Enable: solto'), w: 2 }, { ...hab(1, 'Enable: meio'), w: 2 }, { id: 'emerg', clique: k('emerg'), txt: 'Emergência', cor: 'vermelho', on: tem('[data-k=emerg]', 'on'), w: 2 },
          { id: 'inter', clique: k('inter'), txt: 'INTERLOCK', on: tem('[data-k=inter]', 'trav'), w: 2 }, { id: 'test', segura: k('test'), txt: 'TEST START', w: 2 }, { id: 'fwd', segura: k('fwd'), txt: 'FWD', w: 2 },
        ] },
      { nome: 'Eixos', col: 4,
        itens: [
          eixo('j0-', 'S− / X−'), eixo('j0+', 'S+ / X+'), eixo('j3-', 'R−'), eixo('j3+', 'R+'),
          eixo('j1-', 'L− / Y−'), eixo('j1+', 'L+ / Y+'), eixo('j4-', 'B−'), eixo('j4+', 'B+'),
          eixo('j2-', 'U− / Z−'), eixo('j2+', 'U+ / Z+'), eixo('j5-', 'T−'), eixo('j5+', 'T+'),
          { id: 'coord', clique: k('coord'), txt: 'COORD' }, { id: 'fast', clique: k('fast'), txt: 'FAST' }, { id: 'slow', clique: k('slow'), txt: 'SLOW' }, { id: 'alta', clique: k('alta'), txt: 'HIGH SPEED', on: tem('[data-k=alta]', 'trav') },
        ] },
      { nome: 'Célula', col: 4,
        itens: [
          { id: 'show', clique: '#btShow', txt: 'Demonstração', val: 'iniciar', cor: 'verde', w: 2 }, { id: 'sair', clique: '#showSair', txt: 'Sair da demonstração', cor: 'vermelho', w: 2 },
          { id: 'norm', clique: '#showNorm', txt: 'Normalizar e continuar', hab: () => !!$('#showNorm') && !$('#showNorm').hidden, w: 2 },
          { id: 'diag', clique: '#opDiag', txt: 'Cores de diagnóstico da solda', val: simNao('#opDiag', 'ligadas', 'desligadas'), on: marcada('#opDiag'), w: 2 },
          { id: 'rastro', clique: '#opRastro', txt: 'Rastro do TCP', val: simNao('#opRastro', 'à mostra', 'oculto'), on: marcada('#opRastro') },
          { id: 'env', clique: '#opEnvelope', txt: 'Envelope de trabalho', val: simNao('#opEnvelope', 'à mostra', 'oculto'), on: marcada('#opEnvelope') },
          { id: 'pontos', clique: '#opPontos', txt: 'Passos ensinados', val: simNao('#opPontos', 'à mostra', 'ocultos'), on: marcada('#opPontos') },
          { id: 'som', clique: '#opSom', txt: 'Som do arco', val: simNao('#opSom', 'ligado', 'desligado'), on: marcada('#opSom') },
        ] },
    ],
  });
}
