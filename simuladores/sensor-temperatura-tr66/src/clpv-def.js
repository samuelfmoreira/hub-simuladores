'use strict';
// O que o "S7-1200 virtual · Ladder" encontra neste simulador: instrumentos, botoeiras e sinaleiros, a ligação certa,
// os programas prontos e os exercícios. O módulo src/clpv/ é igual nos simuladores que têm esse modo.
const c = (t, e) => ({ t, e }), cmp = (a, op, b) => ({ t: 'cmp', a, op, b }), ou = (...r) => ({ par: r }), n = (com, itens, out) => ({ com, itens, out });
const perto = (a, b, t) => Math.abs(a - b) <= t, MDS = (x) => Object.entries(x.clp.n).filter(([k]) => /^MD/.test(k)).map(([, v]) => v);
const RUN = n('Operação e bomba: B1 liga, B2 (NF) e a emergência S0 (NF) desligam', [ou([c('na', 'I0.0')], [c('na', 'Q0.0')]), c('na', 'I0.1'), c('na', 'I0.2')], { t: 'bobina', e: 'Q0.0' });
const LAMP = n('Sinaleiro verde: em operação', [c('na', 'Q0.0')], { t: 'bobina', e: 'Q0.3' });
const ESCALA = [n('Temperatura: palavra do cartão (0 a 27648) para 0,0 a 1,0', [], { t: 'norm', in: 'IW96', min: 0, max: 27648, out: 'MD20' }), n('Temperatura em °C: faixa do TT-101 de 0 a 400 (a mesma do HART)', [], { t: 'scale', in: 'MD20', min: 0, max: 400, out: 'MD24' })];
const FALHA = n('Falha do TT-101: sinal de falha do transmissor (3,6 mA ou menos, 21 mA ou mais) ou fio partido', [ou([cmp('IW96', '<=', -604)], [cmp('IW96', '>=', 29376)])], { t: 'bobina', e: 'M0.0' });
const FOGO = [
  n('Pede o queimador: B1 com a bomba ligada, vazão boa (FSL, NF) e sem trip', [c('na', 'I0.0'), c('na', 'Q0.0'), c('na', 'I0.4'), c('nf', 'I0.7')], { t: 'set', e: 'Q0.1' }),
  n('Tira o pedido: parou, trip, vazão baixa ou falha do TT-101', [ou([c('nf', 'Q0.0')], [c('na', 'I0.7')], [c('nf', 'I0.4')], [c('na', 'M0.0')])], { t: 'reset', e: 'Q0.1' }),
  n('Rearme do forno: botão B3, só com o pedido retirado', [c('na', 'I0.3'), c('nf', 'Q0.1')], { t: 'bobina', e: 'Q0.2' }),
];
const NM = { MD20: 'Temp_Norm', MD24: 'Temp_C', MD40: 'SP_Temp', MD44: 'SP_Rampa', 'M0.0': 'Falha_TT', T1: 'Pulso_1s' };
module.exports = {
  titulo: 'Forno de carga H-101', processo: 'temperatura do forno',
  texto: 'O CLP lê o TR66 em 4–20 mA, liga a bomba, pede o queimador ao intertravamento do forno (BMS) e comanda a válvula de gás TV-101.',
  dispositivos: [
    { id: 'TT-101', tipo: 'tx', nome: 'Temperatura na saída do forno (TR66)', faixa: '0 a 400 °C, conforme a faixa gravada por HART' },
    { id: 'FT-101', tipo: 'tx', nome: 'Transmissor de vazão da carga', faixa: '0 a 120 m³/h' },
    { id: 'ZT-101', tipo: 'tx', nome: 'Posição da válvula de gás', faixa: '0 a 100 %' },
    { id: 'TT-100', tipo: 'tx', nome: 'Temperatura de entrada da carga', faixa: '0 a 250 °C' },
    { id: 'TV-101', tipo: 'rx', nome: 'Posicionador da válvula de gás', faixa: '4 mA fechada, 20 mA aberta' },
    { id: 'B1', tipo: 'contato', painel: true, cor: 'verde', nome: 'LIGA', texto: 'contato NA' },
    { id: 'B2', tipo: 'contato', painel: true, nf: true, cor: 'vermelho', nome: 'DESLIGA', texto: 'contato NF: vale 1 em repouso' },
    { id: 'S0', tipo: 'contato', painel: true, trava: true, nf: true, cor: 'emergencia', nome: 'EMERGÊNCIA', texto: 'contato NF: vale 0 acionada' },
    { id: 'B3', tipo: 'contato', painel: true, cor: 'azul', nome: 'REARME', texto: 'contato NA' },
    { id: 'FSL', tipo: 'contato', nf: true, nome: 'Vazão baixa na serpentina (FSL-101)', texto: 'NF: abre com menos de 25 m³/h' },
    { id: 'TSHH', tipo: 'contato', nf: true, nome: 'Temperatura muito alta (TSHH-101)', texto: 'NF: abre a 390 °C na saída do forno' },
    { id: 'BE', tipo: 'contato', nome: 'Chama acesa (BE-101)', texto: 'NA: fecha com chama' },
    { id: 'XA', tipo: 'contato', nome: 'Forno em trip (relé do BMS)', texto: 'NA: fecha quando o forno desarma' },
    { id: 'K1', tipo: 'carga', rele: true, nome: 'Relé da bomba P-101' },
    { id: 'K2', tipo: 'carga', rele: true, nome: 'Relé do pedido de queimador' },
    { id: 'K3', tipo: 'carga', rele: true, nome: 'Relé de rearme do BMS' },
    { id: 'H1', tipo: 'carga', cor: 'verde', nome: 'OPERAÇÃO' },
    { id: 'H2', tipo: 'carga', cor: 'vermelho', nome: 'ALARME' },
    { id: 'HA', tipo: 'carga', cor: 'amarelo', nome: 'SIRENE' },
  ],
  gabarito: [
    ...['TT-101', 'FT-101', 'ZT-101', 'TT-100'].flatMap((t, i) => [['ps:+', `${t}:+`], [`${t}:-`, `sm:AI${i}+`], [`sm:AI${i}-`, 'ps:-']]),
    ['sm:AQ0', 'TV-101:+'], ['TV-101:-', 'sm:AQ0M'],
    ...[['B1', 13, 14], ['B2', 11, 12], ['S0', 11, 12], ['B3', 13, 14], ['FSL', 11, 12], ['TSHH', 11, 12], ['BE', 13, 14], ['XA', 13, 14]].flatMap(([d, a, b], i) => [['ps:+', `${d}:${a}`], [`${d}:${b}`, `cpu:I${i}`]]),
    ...['K1', 'K2', 'K3'].flatMap((d, i) => [[`cpu:Q${i}`, `${d}:A1`], [`${d}:A2`, 'ps:-']]), ...['H1', 'H2', 'HA'].flatMap((d, i) => [[`cpu:Q${i + 3}`, `${d}:X1`], [`${d}:X2`, 'ps:-']]),
  ],
  nomes: {}, iniciais: {},
  exemplos: [
    { id: 'partida', nome: '1. Partida da bomba com selo e emergência', texto: 'B1 liga a bomba P-101, B2 e a emergência desligam.', prog: [RUN, LAMP] },
    { id: 'escala', nome: '2. Ler a temperatura e a falha do TT-101', texto: 'NORM_X e SCALE_X levam a palavra do cartão a °C. O sinal de falha do transmissor acende o alarme.', nomes: NM, prog: [...ESCALA, FALHA, n('Alarme: falha do TT-101', [c('na', 'M0.0')], { t: 'bobina', e: 'Q0.4' })] },
    { id: 'queimador', nome: '3. Partida do queimador e rearme (válvula fixa)', texto: 'Com a chama acesa, a TV-101 abre 50 %. Serve para ver a purga, a ignição, o trip e o rearme.', nomes: NM,
      prog: [RUN, LAMP, ...ESCALA, FALHA, ...FOGO, n('Chama acesa: válvula de gás em 50 % (12 mA)', [c('na', 'I0.6')], { t: 'move', in: 13824, out: 'QW96' }), n('Sem chama: válvula fechada (4 mA)', [c('nf', 'I0.6')], { t: 'move', in: 0, out: 'QW96' }), n('Alarme: trip ou falha do TT-101', [ou([c('na', 'I0.7')], [c('na', 'M0.0')])], { t: 'bobina', e: 'Q0.4' })] },
    { id: 'completo', nome: '4. Forno completo (PID com rampa e alarmes)', texto: 'O set point sobe em rampa de 1 °C por segundo até SP_Temp. Sem a rampa, o atraso do poço faz o forno passar do ponto.', nomes: NM, iniciais: { MD40: 340 },
      prog: [RUN, LAMP, ...ESCALA, FALHA, ...FOGO,
        n('Base de tempo: um pulso por segundo', [c('nf', 'T1')], { t: 'ton', e: 'T1', pt: 1 }),
        n('Sem chama: a rampa parte da temperatura atual', [c('nf', 'I0.6')], { t: 'move', in: 'MD24', out: 'MD44' }),
        n('Rampa: soma 1 °C por segundo até o set point', [c('na', 'T1'), c('na', 'I0.6'), cmp('MD44', '<', 'MD40')], { t: 'mat', op: '+', a: 'MD44', b: 1, out: 'MD44' }),
        n('Set point baixou: a rampa desce junto', [c('na', 'I0.6'), cmp('MD44', '>', 'MD40')], { t: 'move', in: 'MD40', out: 'MD44' }),
        n('PID de temperatura: abre o gás, só com chama e sem falha', [c('na', 'I0.6'), c('nf', 'M0.0')], { t: 'pid', e: 'PID1', sp: 'MD44', pv: 'MD24', out: 'QW96', kp: 0.25, ti: 70, td: 0, inv: false }),
        n('Alarme: trip, falha do TT-101, TSHH (NF) ou emergência (NF)', [ou([c('na', 'I0.7')], [c('na', 'M0.0')], [c('nf', 'I0.5')], [c('nf', 'I0.2')])], { t: 'bobina', e: 'Q0.4' }),
        n('Sirene: trip ou temperatura muito alta', [ou([c('na', 'I0.7')], [c('nf', 'I0.5')])], { t: 'bobina', e: 'Q0.5' })] },
  ],
  exercicios: [
    { id: 'e1', t: 'Ligue o laço do TT-101', txt: 'Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.', ok: (x) => x.certo('TT-101') },
    { id: 'e2', t: 'Ligue a válvula de gás', txt: 'AQ 0 no borne + da TV-101 e o retorno no 0M.', ok: (x) => x.certo('TV-101') },
    { id: 'e3', t: 'Ligue o comando e os contatos do forno', txt: 'B1, B2, S0, B3, FSL, TSHH, BE, XA, os relés e os sinaleiros.', ok: (x) => x.certo('B1', 'B2', 'S0', 'B3', 'FSL', 'TSHH', 'BE', 'XA', 'K1', 'K2', 'K3', 'H1', 'H2') },
    { id: 'e4', t: 'Mostre a temperatura em °C', txt: 'NORM_X e SCALE_X em %IW96. O valor tem de bater com a leitura do TR66.', seg: 2, ok: (x) => x.tem('scale') && x.certo('TT-101') && x.proc.temp > 20 && MDS(x).some((v) => perto(v, x.proc.temp, 1.5)) },
    { id: 'e5', t: 'Partida da bomba com selo', txt: 'B1 liga a bomba P-101, que continua ligada depois de soltar o botão.', seg: 2, ok: (x) => x.ativo && x.proc.bomba && !x.fechado.B1 && x.clp.prog.length > 0 },
    { id: 'e6', t: 'Acenda o queimador', txt: 'Peça o queimador com a vazão boa. O BMS faz a purga (15 s) e a ignição (4 s), e a chama acende.', seg: 1, ok: (x) => x.ativo && x.proc.chama && x.clp.prog.length > 0 },
    { id: 'e7', t: 'Feche a malha de temperatura', txt: 'Com o PID, a temperatura fica a menos de 3 °C do set point por 30 s. Use a velocidade 10× se quiser.', seg: 30, ok: (x) => { const p = x.clp.prog.find((d) => d.out.t === 'pid'); return x.ativo && x.proc.chama && !!p && x.proc.temp > 200 && perto(x.proc.temp, x.clp.num(p.out.sp), 3); } },
    { id: 'e8', t: 'Alarme de falha do sensor', txt: 'Na aba Falhas, ligue a ruptura do Pt100, ou solte um fio do TT-101 no painel. O sinaleiro vermelho tem de acender.', seg: 1, ok: (x) => (x.clp.n.IW96 >= 29376 || x.clp.n.IW96 <= -604) && x.certo('B1') && !!x.r.cargas.H2 && x.clp.prog.length > 0 },
    { id: 'e9', t: 'Trip e rearme', txt: 'Desarme o forno (apague a chama no painel de campo), rearme com o B3 e acenda de novo.', ok: (x) => { if (x.proc.trip) x.mem.trip = true; return x.ativo && x.mem.trip && x.proc.chama && x.clp.prog.length > 0; } },
  ],
  vivo: (p) => [['Temperatura', p.temp == null ? 'falha' : p.temp.toFixed(1).replace('.', ',') + ' °C'], ['Vazão', (p.vazao || 0).toFixed(0) + ' m³/h'], ['TV-101', (p.valv || 0).toFixed(0) + ' %'], ['Queimador', p.bms || 'parado']],
};
