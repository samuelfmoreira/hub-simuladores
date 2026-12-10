'use strict';
/**
 * Montagens prontas (gabaritos) e programas de exemplo. Cada gabarito traz os tubos, os cabos e, quando usa o CLP, o
 * programa Ladder. Servem de resposta dos exercícios e são conferidos pelos testes automáticos (tools/teste.js).
 * Reguladoras de fluxo: a via 1 fica do lado da válvula e a via 2 do lado do cilindro (regulagem na saída do ar).
 */
const c = (t, e) => ({ t, e });
const selo = (liga, desliga, saida) => [{ par: [[c('na', liga)], [c('na', saida)]] }, c('na', desliga)];

// ------------------------------------------------------------------ trechos de montagem reaproveitados
const AR_1A = [['0D:1', '1V1:1'], ['1V1:4', '1V2:1'], ['1V2:2', '1A:A'], ['1V1:2', '1V3:1'], ['1V3:2', '1A:B']];
const AR_2A = [['0D:2', '2V1:1'], ['2V1:4', '2V2:1'], ['2V2:2', '2A:A'], ['2V1:2', '2V3:1'], ['2V3:2', '2A:B']];
const AR_3A = [['0D:3', '3V1:1'], ['3V1:2', '3A:A']];
const CLP_FORCA = [['G1:+', 'CLP:L+'], ['G1:-', 'CLP:M'], ['G1:-', 'CLP:1M'], ['G1:+', 'CLP:3L+'], ['G1:-', 'CLP:3M']];
const BOTOES_CLP = [['G1:+', 'S1:13'], ['S1:14', 'CLP:I0'], ['G1:+', 'S2:21'], ['S2:22', 'CLP:I1']];
const sensor = (id, entrada) => [['G1:+', `${id}:BN`], ['G1:-', `${id}:BU`], [`${id}:BK`, `CLP:I${entrada}`]];
const carga = (saida, id, a = '1', b = '2') => [[`CLP:Q${saida}`, `${id}:${a}`], [`${id}:${b}`, 'G1:-']];

// ------------------------------------------------------------------ programas Ladder
const PROG_SELO = [
  { com: 'Selo: S1 liga, S2 (NF) desliga, %Q0.0 se mantém. 1M1 avança o cilindro 1A', itens: selo('I0.0', 'I0.1', 'Q0.0'), out: { t: 'bobina', e: 'Q0.0' } },
  { com: 'Sinaleiro verde H1: cilindro comandado', itens: [c('na', 'Q0.0')], out: { t: 'bobina', e: 'Q0.4' } },
];
const PROG_CICLO = [
  { com: 'Partida: S1 com o cilindro recuado (1B1) liga a memória de avanço', itens: [c('na', 'I0.0'), c('na', 'I0.2')], out: { t: 'set', e: 'M0.0' } },
  { com: 'Fim de curso avançado (1B2): apaga a memória e o cilindro volta sozinho', itens: [c('na', 'I0.3')], out: { t: 'reset', e: 'M0.0' } },
  { com: 'S2 (NF aberto) também cancela o avanço', itens: [c('nf', 'I0.1')], out: { t: 'reset', e: 'M0.0' } },
  { com: '1M1: avança o cilindro 1A enquanto a memória estiver ligada', itens: [c('na', 'M0.0')], out: { t: 'bobina', e: 'Q0.0' } },
  { com: 'Sinaleiro verde H1: ciclo em andamento', itens: [c('na', 'M0.0')], out: { t: 'bobina', e: 'Q0.4' } },
];
const PROG_PROCESSO = [
  { com: 'Ciclo ligado: S1 liga, S2 (NF) e a emergência S0 (NF) desligam', itens: [{ par: [[c('na', 'I0.0')], [c('na', 'M0.0')]] }, c('na', 'I0.1'), c('na', 'I0.7')], out: { t: 'bobina', e: 'M0.0' } },
  { com: 'Nenhum passo ativo', itens: [c('nf', 'M1.0'), c('nf', 'M1.1'), c('nf', 'M1.2'), c('nf', 'M1.3'), c('nf', 'M1.4'), c('nf', 'M1.5')], out: { t: 'bobina', e: 'M0.1' } },
  { com: 'Passo 1: 1A e 2A recuados (1B1, 2B1) e nenhum passo ativo -> avançar 1A', itens: [c('na', 'M0.0'), c('na', 'I0.2'), c('na', 'I0.4'), c('na', 'M0.1')], out: { t: 'set', e: 'M1.0' } },
  { com: 'Passo 2: 1A chegou na frente (1B2) -> recuar 1A', itens: [c('na', 'M1.0'), c('na', 'I0.3')], out: { t: 'set', e: 'M1.1' } },
  { com: 'O passo 2 desliga o passo 1', itens: [c('na', 'M1.1')], out: { t: 'reset', e: 'M1.0' } },
  { com: 'Passo 3: 1A recuou (1B1) -> descer o carimbo 3A', itens: [c('na', 'M1.1'), c('na', 'I0.2')], out: { t: 'set', e: 'M1.2' } },
  { com: 'O passo 3 desliga o passo 2', itens: [c('na', 'M1.2')], out: { t: 'reset', e: 'M1.1' } },
  { com: 'Tempo de carimbo: 3A não tem sensor, quem marca é o temporizador', itens: [c('na', 'M1.2')], out: { t: 'ton', e: 'T1', pt: 1 } },
  { com: 'Passo 4: fim do tempo -> subir o carimbo e esperar', itens: [c('na', 'T1')], out: { t: 'set', e: 'M1.3' } },
  { com: 'O passo 4 desliga o passo 3', itens: [c('na', 'M1.3')], out: { t: 'reset', e: 'M1.2' } },
  { com: 'Tempo para o carimbo subir (retorno por mola)', itens: [c('na', 'M1.3')], out: { t: 'ton', e: 'T2', pt: 0.6 } },
  { com: 'Passo 5: carimbo em cima -> avançar 2A (expulsar a peça)', itens: [c('na', 'T2')], out: { t: 'set', e: 'M1.4' } },
  { com: 'O passo 5 desliga o passo 4', itens: [c('na', 'M1.4')], out: { t: 'reset', e: 'M1.3' } },
  { com: 'Passo 6: 2A chegou na frente (2B2) -> recuar 2A', itens: [c('na', 'M1.4'), c('na', 'I0.5')], out: { t: 'set', e: 'M1.5' } },
  { com: 'O passo 6 desliga o passo 5', itens: [c('na', 'M1.5')], out: { t: 'reset', e: 'M1.4' } },
  { com: 'Fim: 2A recuou (2B1) -> desliga o passo 6 e o ciclo recomeça', itens: [c('na', 'M1.5'), c('na', 'I0.4')], out: { t: 'reset', e: 'M1.5' } },
  { com: '1M1: avança 1A (válvula 1V1, retorno por mola)', itens: [c('na', 'M1.0')], out: { t: 'bobina', e: 'Q0.0' } },
  { com: '3M1: desce o carimbo 3A', itens: [c('na', 'M1.2')], out: { t: 'bobina', e: 'Q0.3' } },
  { com: '2M1: avança 2A (válvula 2V1, memória)', itens: [c('na', 'M1.4')], out: { t: 'bobina', e: 'Q0.1' } },
  { com: '2M2: recua 2A', itens: [c('na', 'M1.5')], out: { t: 'bobina', e: 'Q0.2' } },
  { com: 'Sinaleiro verde H1: ciclo ligado', itens: [c('na', 'M0.0')], out: { t: 'bobina', e: 'Q0.4' } },
  { com: 'Sinaleiro vermelho H2: emergência acionada', itens: [c('nf', 'I0.7')], out: { t: 'bobina', e: 'Q0.5' } },
];

const EXEMPLOS = [
  { id: 'selo', nome: 'Selo: S1 liga e S2 desliga o 1M1', texto: 'I0.0 = S1 (NA), I0.1 = S2 (NF), Q0.0 = 1M1, Q0.4 = H1.', prog: PROG_SELO },
  { id: 'ciclo', nome: 'Ciclo único: 1A avança e volta sozinho', texto: 'I0.0 = S1, I0.1 = S2 (NF), I0.2 = 1B1, I0.3 = 1B2, Q0.0 = 1M1.', prog: PROG_CICLO },
  { id: 'processo', nome: 'Processo completo: alimentar, carimbar e expulsar', texto: 'Sequência 1A+ 1A− 3A+ 3A− 2A+ 2A− em cadeia de passos (M1.0 a M1.5).', prog: PROG_PROCESSO },
];

const GABARITOS = [
  { id: 'direto', nome: '1 · Comando direto pneumático (1S1 e 3A)', texto: 'O botão pneumático 1S1 manda o ar direto para o cilindro de simples ação 3A. Soltou o botão, a mola recua.',
    tubos: [['0D:1', '1S1:1'], ['1S1:2', '3A:A']], fios: [], prog: null },
  { id: 'eletro', nome: '2 · Comando eletropneumático direto (S1, 3M1 e 3A)', texto: 'O botão S1 energiza o solenoide 3M1 da válvula 3/2 e o carimbo 3A desce enquanto o botão estiver apertado.',
    tubos: AR_3A, fios: [['G1:+', 'S1:13'], ['S1:14', '3M1:1'], ['3M1:2', 'G1:-']], prog: null },
  { id: 'selo_rele', nome: '3 · Selo com relé K1 (1V1 e 1A)', texto: 'S1 liga o relé K1, que se mantém pelo próprio contato 13-14 (selo). S2 (NF) desliga. O contato 23-24 de K1 energiza 1M1 e o sinaleiro H1.',
    tubos: AR_1A, fios: [['G1:+', 'S2:21'], ['S2:22', 'S1:13'], ['S1:14', 'K1:A1'], ['K1:A2', 'G1:-'], ['S2:22', 'K1:13'], ['K1:14', 'K1:A1'], ['G1:+', 'K1:23'], ['K1:24', '1M1:1'], ['1M1:2', 'G1:-'], ['K1:24', 'H1:X1'], ['H1:X2', 'G1:-']], prog: null },
  { id: 'biestavel', nome: '4 · Válvula de memória 2V1 (S1 avança, S2 recua 2A)', texto: 'Um pulso em 2M1 avança o cilindro 2A e ele fica lá, mesmo sem sinal. Um pulso em 2M2 recua.',
    tubos: AR_2A, fios: [['G1:+', 'S1:13'], ['S1:14', '2M1:1'], ['2M1:2', 'G1:-'], ['G1:+', 'S2:13'], ['S2:14', '2M2:1'], ['2M2:2', 'G1:-']], prog: null },
  { id: 'clp_selo', nome: '5 · CLP: selo no Ladder (S1, S2 e 1M1)', texto: 'As botoeiras entram no S7-1200 e o selo é feito no programa. I0.0 = S1, I0.1 = S2 (NF), Q0.0 = 1M1, Q0.4 = H1.',
    tubos: AR_1A, fios: [...CLP_FORCA, ...BOTOES_CLP, ...carga(0, '1M1'), ...carga(4, 'H1', 'X1', 'X2')], prog: PROG_SELO },
  { id: 'clp_ciclo', nome: '6 · CLP: ciclo único com sensores (1A)', texto: 'Um toque em S1 e o cilindro 1A avança até o sensor 1B2 e volta sozinho até o 1B1.',
    tubos: AR_1A, fios: [...CLP_FORCA, ...BOTOES_CLP, ...sensor('1B1', 2), ...sensor('1B2', 3), ...carga(0, '1M1'), ...carga(4, 'H1', 'X1', 'X2')], prog: PROG_CICLO },
  { id: 'processo', nome: '7 · CLP: processo completo (alimentar, carimbar, expulsar)', texto: 'Os três cilindros em sequência: 1A empurra a peça do magazine, 3A carimba e 2A expulsa para a rampa. S1 liga o ciclo contínuo, S2 para no fim do ciclo.',
    tubos: [...AR_1A, ...AR_2A, ...AR_3A],
    fios: [...CLP_FORCA, ...BOTOES_CLP, ...sensor('1B1', 2), ...sensor('1B2', 3), ...sensor('2B1', 4), ...sensor('2B2', 5), ['G1:+', 'S3:13'], ['S3:14', 'CLP:I6'], ['G1:+', 'S0:11'], ['S0:12', 'CLP:I7'],
      ...carga(0, '1M1'), ...carga(1, '2M1'), ...carga(2, '2M2'), ...carga(3, '3M1'), ...carga(4, 'H1', 'X1', 'X2'), ...carga(5, 'H2', 'X1', 'X2')], prog: PROG_PROCESSO },
];

module.exports = { GABARITOS, EXEMPLOS };
