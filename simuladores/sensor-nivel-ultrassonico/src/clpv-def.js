'use strict';
// O que o "S7-1200 virtual · Ladder" encontra neste simulador: instrumentos, botoeiras e sinaleiros, a ligação certa,
// os programas prontos e os exercícios. O módulo src/clpv/ é igual nos simuladores que têm esse modo.
const c = (t, e) => ({ t, e }), cmp = (a, op, b) => ({ t: 'cmp', a, op, b }), ou = (...r) => ({ par: r }), n = (com, itens, out) => ({ com, itens, out });
const perto = (a, b, t) => Math.abs(a - b) <= t, MDS = (x) => Object.entries(x.clp.n).filter(([k]) => /^MD/.test(k)).map(([, v]) => v);
const ESCALA = [n('Nível: palavra do cartão (0 a 27648) para 0,0 a 1,0', [], { t: 'norm', in: 'IW96', min: 0, max: 27648, out: 'MD20' }), n('Nível em %: 4 mA = 0 % e 20 mA = 100 %', [], { t: 'scale', in: 'MD20', min: 0, max: 100, out: 'MD24' })];
const NM = { MD20: 'Nivel_Norm', MD24: 'Nivel_Pct', 'M0.0': 'Falha_LT01', 'M0.1': 'Mem_LAH', 'M0.2': 'Mem_LAL' };
const alarme = (nome, m, op1, v1, op2, v2) => [n(`${nome}: liga em ${v1} %`, [cmp('MD24', op1, v1), c('nf', 'M0.0')], { t: 'set', e: m }), n(`${nome}: desliga em ${v2} % (histerese) ou com falha`, [ou([cmp('MD24', op2, v2)], [c('na', 'M0.0')])], { t: 'reset', e: m })];
module.exports = {
  titulo: 'Tanque TQ-01 com LT-01', processo: 'nível',
  texto: 'O CLP lê o transmissor ultrassônico em 4–20 mA, calcula o nível e acende os sinaleiros de alarme.',
  dispositivos: [
    { id: 'LT-01', tipo: 'tx', nome: 'Transmissor ultrassônico de nível', faixa: '0 a 100 %' },
    { id: 'B1', tipo: 'contato', painel: true, cor: 'azul', nome: 'RECONHECE', texto: 'contato NA' },
    { id: 'B2', tipo: 'contato', painel: true, cor: 'preto', nome: 'TESTE LÂMP.', texto: 'contato NA' },
    { id: 'H1', tipo: 'carga', cor: 'vermelho', nome: 'LALL' },
    { id: 'H2', tipo: 'carga', cor: 'amarelo', nome: 'LAL' },
    { id: 'H3', tipo: 'carga', cor: 'amarelo', nome: 'LAH' },
    { id: 'H4', tipo: 'carga', cor: 'vermelho', nome: 'LAHH' },
    { id: 'H5', tipo: 'carga', cor: 'branco', nome: 'FALHA' },
  ],
  gabarito: [
    ['ps:+', 'LT-01:+'], ['LT-01:-', 'sm:AI0+'], ['sm:AI0-', 'ps:-'], ['ps:+', 'B1:13'], ['B1:14', 'cpu:I0'], ['ps:+', 'B2:13'], ['B2:14', 'cpu:I1'],
    ...[1, 2, 3, 4, 5].flatMap((k) => [[`cpu:Q${k - 1}`, `H${k}:X1`], [`H${k}:X2`, 'ps:-']]),
  ],
  nomes: {}, iniciais: {},
  exemplos: [
    { id: 'teste', nome: '1. Teste de lâmpadas', texto: 'B2 acende o sinaleiro H3. Serve para conferir a ligação das entradas e saídas.', prog: [n('B2 acende o H3', [c('na', 'I0.1')], { t: 'bobina', e: 'Q0.2' })] },
    { id: 'escala', nome: '2. Ler o nível em % (entrada analógica)', texto: 'NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal. A IHM do processo mostra Nivel_Pct.', nomes: NM, prog: ESCALA },
    { id: 'alto', nome: '3. Alarme de nível alto com tempo', texto: 'Acima de 80 % por 2 s, o H3 acende. O temporizador evita alarme por onda no tanque.', nomes: NM, prog: [...ESCALA, n('Nível acima de 80 %: conta 2 s', [cmp('MD24', '>=', 80)], { t: 'ton', e: 'T1', pt: 2 }), n('Alarme de nível alto', [c('na', 'T1')], { t: 'bobina', e: 'Q0.2' })] },
    { id: 'completo', nome: '4. Todos os alarmes, com falha do laço', texto: 'A mesma lógica do programa de referência: 10, 20, 80 e 90 % com histerese de 2 % e falha do transmissor.', nomes: NM,
      prog: [...ESCALA, n('Falha: sinal abaixo de 3,8 mA, acima de 21 mA ou fio partido (32767)', [ou([cmp('IW96', '<', -346)], [cmp('IW96', '>', 29376)])], { t: 'bobina', e: 'M0.0' }), n('Com falha, a IHM mostra 0 %', [c('na', 'M0.0')], { t: 'move', in: 0, out: 'MD24' }),
        ...alarme('LAL, nível baixo', 'M0.2', '<=', 20, '>', 22), ...alarme('LAH, nível alto', 'M0.1', '>=', 80, '<', 78), ...alarme('LALL, nível muito baixo', 'M0.3', '<=', 10, '>', 12), ...alarme('LAHH, nível muito alto', 'M0.4', '>=', 90, '<', 88),
        n('H1: LALL ou teste de lâmpadas (B2)', [ou([c('na', 'M0.3')], [c('na', 'I0.1')])], { t: 'bobina', e: 'Q0.0' }), n('H2: LAL ou teste', [ou([c('na', 'M0.2')], [c('na', 'I0.1')])], { t: 'bobina', e: 'Q0.1' }), n('H3: LAH ou teste', [ou([c('na', 'M0.1')], [c('na', 'I0.1')])], { t: 'bobina', e: 'Q0.2' }), n('H4: LAHH ou teste', [ou([c('na', 'M0.4')], [c('na', 'I0.1')])], { t: 'bobina', e: 'Q0.3' }), n('H5: falha do transmissor ou teste', [ou([c('na', 'M0.0')], [c('na', 'I0.1')])], { t: 'bobina', e: 'Q0.4' })] },
  ],
  exercicios: [
    { id: 'e1', t: 'Ligue o laço do LT-01', txt: 'Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.', ok: (x) => x.certo('LT-01') },
    { id: 'e2', t: 'Ligue os sinaleiros H1 a H5', txt: 'Uma saída da CPU em cada X1 e o 0 V em cada X2.', ok: (x) => x.certo('H1', 'H2', 'H3', 'H4', 'H5') },
    { id: 'e3', t: 'Teste a entrada B2', txt: 'Ligue o B2 e faça um network em que ele acende um sinaleiro. Segure o botão.', ok: (x) => x.certo('B2') && x.r.di[x.diag.B2.i] && Object.values(x.r.cargas).some(Boolean) && x.clp.prog.length > 0 },
    { id: 'e4', t: 'Mostre o nível em %', txt: 'NORM_X e SCALE_X em %IW96. O valor tem de bater com a medição do transmissor.', seg: 2, ok: (x) => x.tem('scale') && x.certo('LT-01') && x.proc.pct > 3 && MDS(x).some((v) => perto(v, x.proc.pct, 0.6)) },
    { id: 'e5', t: 'Alarme de nível alto', txt: 'Encha o tanque acima de 80 %: o H3 acende. Abaixo de 80 % ele estava apagado.', seg: 1, ok: (x) => x.ativo && x.proc.pct >= 80.5 && !!x.r.cargas.H3 && !x.r.di[1] },
    { id: 'e6', t: 'Alarme de nível baixo', txt: 'Esvazie abaixo de 20 %: o H2 acende.', seg: 1, ok: (x) => x.ativo && x.proc.pct <= 19.5 && x.proc.pct > 1 && !!x.r.cargas.H2 && !x.r.di[1] },
    { id: 'e7', t: 'Alarme de fio partido', txt: 'Rompa o cabo do laço ou solte um fio: %IW96 vai a 32767 e o H5 acende.', seg: 1, ok: (x) => x.clp.n.IW96 === 32767 && !!x.r.cargas.H5 && !x.r.di[1] && x.clp.prog.length > 0 },
  ],
  vivo: (p) => [['Nível medido', (p.pct || 0).toFixed(1).replace('.', ',') + ' %'], ['Corrente', (p.mA || 0).toFixed(2).replace('.', ',') + ' mA'], ['Transmissor', p.status || 'ok']],
};
