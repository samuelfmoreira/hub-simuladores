'use strict';
// O que o "S7-1200 virtual · Ladder" encontra neste simulador: instrumentos, botoeiras e sinaleiros, a ligação certa,
// os programas prontos e os exercícios. O módulo src/clpv/ é igual nos simuladores que têm esse modo.
const c = (t, e) => ({ t, e }), cmp = (a, op, b) => ({ t: 'cmp', a, op, b }), ou = (...r) => ({ par: r }), n = (com, itens, out) => ({ com, itens, out });
const perto = (a, b, t) => Math.abs(a - b) <= t, MDS = (x) => Object.entries(x.clp.n).filter(([k]) => /^MD/.test(k)).map(([, v]) => v);
const PARTIDA = n('Bomba: B1 liga, B2 (NF) desliga, selo na própria saída', [ou([c('na', 'I0.0')], [c('na', 'Q0.0')]), c('na', 'I0.1'), c('na', 'I0.2')], { t: 'bobina', e: 'Q0.0' });
const NORM = n('Vazão: palavra do cartão (0 a 27648) para 0,0 a 1,0', [], { t: 'norm', in: 'IW96', min: 0, max: 27648, out: 'MD20' });
const SCALE = n('Vazão em m³/h: faixa do FIT-101 de 0 a 8', [], { t: 'scale', in: 'MD20', min: 0, max: 8, out: 'MD24' });
module.exports = {
  titulo: 'Válvula de controle FV-101', processo: 'vazão de água',
  texto: 'O CLP lê a vazão (FIT-101) em 4–20 mA, manda 4–20 mA para o posicionador e liga a bomba.',
  dispositivos: [
    { id: 'FIT-101', tipo: 'tx', nome: 'Transmissor de vazão', faixa: '0 a 8 m³/h' },
    { id: 'ZT-101', tipo: 'tx', nome: 'Transmissor de posição da haste', faixa: '0 a 100 %' },
    { id: 'PT-101', tipo: 'tx', nome: 'Transmissor de pressão, montante', faixa: '0 a 4 bar' },
    { id: 'FY-101', tipo: 'rx', nome: 'Posicionador da válvula', faixa: '4 mA fechada, 20 mA aberta' },
    { id: 'B1', tipo: 'contato', painel: true, cor: 'verde', nome: 'LIGA', texto: 'contato NA' },
    { id: 'B2', tipo: 'contato', painel: true, nf: true, cor: 'vermelho', nome: 'DESLIGA', texto: 'contato NF: vale 1 em repouso' },
    { id: 'S1', tipo: 'contato', nome: 'Chave Local/Remoto', texto: 'fecha em Remoto' },
    { id: 'ZSC-101', tipo: 'contato', nome: 'Fim de curso: válvula fechada', texto: 'fecha com a válvula fechada' },
    { id: 'ZSO-101', tipo: 'contato', nome: 'Fim de curso: válvula aberta', texto: 'fecha com a válvula aberta' },
    { id: 'K1', tipo: 'carga', rele: true, nome: 'Relé da bomba' },
    { id: 'H1', tipo: 'carga', cor: 'verde', nome: 'OPERAÇÃO' },
    { id: 'H2', tipo: 'carga', cor: 'vermelho', nome: 'ALARME' },
  ],
  gabarito: [
    ['ps:+', 'FIT-101:+'], ['FIT-101:-', 'sm:AI0+'], ['sm:AI0-', 'ps:-'], ['ps:+', 'ZT-101:+'], ['ZT-101:-', 'sm:AI1+'], ['sm:AI1-', 'ps:-'], ['ps:+', 'PT-101:+'], ['PT-101:-', 'sm:AI2+'], ['sm:AI2-', 'ps:-'],
    ['sm:AQ0', 'FY-101:+'], ['FY-101:-', 'sm:AQ0M'],
    ['ps:+', 'B1:13'], ['B1:14', 'cpu:I0'], ['ps:+', 'B2:11'], ['B2:12', 'cpu:I1'], ['ps:+', 'S1:13'], ['S1:14', 'cpu:I2'], ['ps:+', 'ZSC-101:13'], ['ZSC-101:14', 'cpu:I3'], ['ps:+', 'ZSO-101:13'], ['ZSO-101:14', 'cpu:I4'],
    ['cpu:Q0', 'K1:A1'], ['K1:A2', 'ps:-'], ['cpu:Q2', 'H1:X1'], ['H1:X2', 'ps:-'], ['cpu:Q3', 'H2:X1'], ['H2:X2', 'ps:-'],
  ],
  nomes: {}, iniciais: {},
  exemplos: [
    { id: 'bomba', nome: '1. Partida da bomba (selo)', texto: 'B1 liga, B2 desliga e o contato da própria saída mantém a bomba ligada.', prog: [PARTIDA, n('Sinaleiro verde: bomba ligada', [c('na', 'Q0.0')], { t: 'bobina', e: 'Q0.2' })] },
    { id: 'abrir', nome: '2. Abrir a válvula em % (saída analógica)', texto: 'Mude Abertura_Pct na aba Variáveis: 0 a 100 % viram 4 a 20 mA no posicionador.', nomes: { MD40: 'Abertura_Pct', MD44: 'Abertura_Norm' }, iniciais: { MD40: 50 },
      prog: [PARTIDA, n('Abertura de 0 a 100 % para 0,0 a 1,0', [], { t: 'norm', in: 'MD40', min: 0, max: 100, out: 'MD44' }), n('De 0,0 a 1,0 para a palavra da saída (0 a 27648)', [], { t: 'scale', in: 'MD44', min: 0, max: 27648, out: 'QW96' })] },
    { id: 'escala', nome: '3. Ler a vazão em m³/h (entrada analógica)', texto: 'NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal.', nomes: { MD20: 'Vazao_Norm', MD24: 'Vazao_m3h' }, prog: [NORM, SCALE] },
    { id: 'malha', nome: '4. Malha de vazão completa (PID)', texto: 'Partida, escala, alarme de fio partido e PID. O set point é a variável SP_Vazao.', nomes: { MD20: 'Vazao_Norm', MD24: 'Vazao_m3h', MD40: 'SP_Vazao', 'M0.0': 'Falha_FIT' }, iniciais: { MD40: 3 },
      prog: [PARTIDA, NORM, SCALE,
        n('Falha do transmissor: 3,6 mA ou menos, ou 21 mA ou mais (NAMUR NE43)', [ou([cmp('IW96', '<=', -604)], [cmp('IW96', '>=', 29376)])], { t: 'bobina', e: 'M0.0' }),
        n('PID de vazão: só com a bomba ligada e o sinal bom', [c('na', 'Q0.0'), c('nf', 'M0.0')], { t: 'pid', e: 'PID1', sp: 'MD40', pv: 'MD24', out: 'QW96', kp: 8, ti: 1, td: 0, inv: false }),
        n('Sinaleiro verde: malha em operação', [c('na', 'Q0.0'), c('nf', 'M0.0')], { t: 'bobina', e: 'Q0.2' }), n('Sinaleiro vermelho: falha do transmissor', [c('na', 'M0.0')], { t: 'bobina', e: 'Q0.3' })] },
  ],
  exercicios: [
    { id: 'e1', t: 'Ligue o laço do FIT-101', txt: 'Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.', ok: (x) => x.certo('FIT-101') },
    { id: 'e2', t: 'Ligue o posicionador FY-101', txt: 'AQ 0 no borne + e o retorno no 0M do cartão.', ok: (x) => x.certo('FY-101') },
    { id: 'e3', t: 'Ligue o comando da bomba', txt: 'B1, B2, a chave S1 e o relé K1.', ok: (x) => x.certo('B1', 'B2', 'S1', 'K1') },
    { id: 'e4', t: 'Ligue a bomba pelo Ladder', txt: 'B1 liga, B2 desliga, com selo. A chave precisa estar em Remoto.', seg: 2, ok: (x) => x.ativo && x.proc.bomba && x.proc.remoto && x.clp.prog.length > 0 },
    { id: 'e5', t: 'Leve a válvula a 50 %', txt: 'Escreva em %QW96 o valor que dá 12 mA. Dica: metade de 27648.', seg: 2, ok: (x) => x.ativo && x.proc.remoto && perto(x.proc.pos, 50, 2) },
    { id: 'e6', t: 'Mostre a vazão em m³/h', txt: 'NORM_X e SCALE_X em %IW96, com a faixa de 0 a 8. Precisa haver vazão.', seg: 2, ok: (x) => x.proc.q > 0.5 && x.tem('scale') && MDS(x).some((v) => perto(v, x.proc.q, 0.06)) },
    { id: 'e7', t: 'Feche a malha de vazão', txt: 'Com o PID, a vazão fica no set point (±0,1 m³/h) por 10 s.', seg: 10, ok: (x) => { const p = x.clp.prog.find((d) => d.out.t === 'pid'); return x.ativo && !!p && x.proc.q > 0.5 && perto(x.proc.q, x.clp.num(p.out.sp), 0.1); } },
    { id: 'e8', t: 'Alarme de fio partido', txt: 'Solte um fio do FIT-101: %IW96 vai a 32767 e o sinaleiro vermelho tem de acender.', seg: 1, ok: (x) => x.clp.n.IW96 === 32767 && !!x.r.cargas.H2 && x.clp.prog.length > 0 },
  ],
  vivo: (p) => [['Vazão', (p.q || 0).toFixed(2).replace('.', ',') + ' m³/h'], ['Válvula', (p.pos || 0).toFixed(1).replace('.', ',') + ' %'], ['Bomba', p.bomba ? 'ligada' : 'parada'], ['Chave', p.remoto ? 'Remoto' : 'Local']],
};
