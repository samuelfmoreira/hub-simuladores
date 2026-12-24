'use strict';
// O que o "S7-1200 virtual · Ladder" encontra neste simulador: instrumentos, botoeiras e sinaleiros, a ligação certa,
// os programas prontos e os exercícios. O módulo src/clpv/ é igual nos simuladores que têm esse modo.
const c = (t, e) => ({ t, e }), cmp = (a, op, b) => ({ t: 'cmp', a, op, b }), ou = (...r) => ({ par: r }), n = (com, itens, out) => ({ com, itens, out });
const perto = (a, b, t) => Math.abs(a - b) <= t, MDS = (x) => Object.entries(x.clp.n).filter(([k]) => /^MD/.test(k)).map(([, v]) => v);
const RUN = n('Partida: B1 liga, B2 (NF) e a emergência S0 (NF) desligam', [ou([c('na', 'I0.0')], [c('na', 'Q0.2')]), c('na', 'I0.1'), c('na', 'I0.2')], { t: 'bobina', e: 'Q0.2' });
const NIVEL = [n('Nível: palavra do cartão (0 a 27648) para 0,0 a 1,0', [], { t: 'norm', in: 'IW96', min: 0, max: 27648, out: 'MD20' }), n('Nível em %: faixa do LIT-101 de 0 a 100', [], { t: 'scale', in: 'MD20', min: 0, max: 100, out: 'MD24' })];
const TEMP = [n('Temperatura: palavra do cartão para 0,0 a 1,0', [], { t: 'norm', in: 'IW100', min: 0, max: 27648, out: 'MD28' }), n('Temperatura em °C: faixa do TIT-103 de 0 a 100', [], { t: 'scale', in: 'MD28', min: 0, max: 100, out: 'MD32' })];
const falha = (iw, m, q) => n(`Falha do ${q}: 3,6 mA ou menos, ou 21 mA ou mais (NAMUR NE43)`, [ou([cmp(iw, '<=', -604)], [cmp(iw, '>=', 29376)])], { t: 'bobina', e: m });
const NM = { MD20: 'Nivel_Norm', MD24: 'Nivel_Pct', MD28: 'Temp_Norm', MD32: 'Temp_C', MD40: 'SP_Nivel', MD44: 'SP_Temp', 'M0.0': 'Falha_LIT', 'M0.1': 'Falha_TIT' };
module.exports = {
  titulo: 'Skid de aquecimento TQ-101', processo: 'nível e temperatura',
  texto: 'O CLP lê os transmissores Smar em 4–20 mA, comanda os dois posicionadores FY301 e liga a bomba e o agitador.',
  dispositivos: [
    { id: 'LIT-101', tipo: 'tx', nome: 'Transmissor de nível LD301', faixa: '0 a 100 %' },
    { id: 'FIT-102', tipo: 'tx', nome: 'Transmissor de vazão LD301', faixa: '0 a 20 m³/h' },
    { id: 'TIT-103', tipo: 'tx', nome: 'Transmissor de temperatura TT301', faixa: '0 a 100 °C' },
    { id: 'ZT-104', tipo: 'tx', nome: 'Posição da LV-104', faixa: '0 a 100 %' },
    { id: 'ZT-105', tipo: 'tx', nome: 'Posição da TV-105', faixa: '0 a 100 %', reserva: 'O cartão tem 4 entradas: para ligar este, tire um dos outros.' },
    { id: 'FY-104', tipo: 'rx', nome: 'Posicionador FY301 da água (LV-104)', faixa: '4 mA fechada, 20 mA aberta' },
    { id: 'FY-105', tipo: 'rx', nome: 'Posicionador FY301 do vapor (TV-105)', faixa: '4 mA fechada, 20 mA aberta' },
    { id: 'B1', tipo: 'contato', painel: true, externo: true, cor: 'verde', nome: 'LIGA', texto: 'contato NA' },
    { id: 'B2', tipo: 'contato', painel: true, externo: true, nf: true, cor: 'vermelho', nome: 'DESLIGA', texto: 'contato NF: vale 1 em repouso' },
    { id: 'S0', tipo: 'contato', painel: true, externo: true, trava: true, nf: true, cor: 'emergencia', nome: 'EMERGÊNCIA', texto: 'contato NF: vale 0 acionada' },
    { id: 'LSHH', tipo: 'contato', nf: true, nome: 'Chave de nível muito alto', texto: 'NF: abre com nível muito alto' },
    { id: 'LSLL', tipo: 'contato', nf: true, nome: 'Chave de nível muito baixo', texto: 'NF: abre com nível muito baixo' },
    { id: 'K1', tipo: 'carga', rele: true, nome: 'Relé da bomba B-101' },
    { id: 'K2', tipo: 'carga', rele: true, nome: 'Relé do agitador M-101' },
    { id: 'H1', tipo: 'carga', cor: 'verde', nome: 'OPERAÇÃO' },
    { id: 'H2', tipo: 'carga', cor: 'vermelho', nome: 'ALARME' },
    { id: 'HA', tipo: 'carga', cor: 'amarelo', nome: 'SIRENE' },
  ],
  gabarito: [
    ...['LIT-101', 'FIT-102', 'TIT-103', 'ZT-104'].flatMap((t, i) => [['ps:+', `${t}:+`], [`${t}:-`, `sm:AI${i}+`], [`sm:AI${i}-`, 'ps:-']]),
    ['sm:AQ0', 'FY-104:+'], ['FY-104:-', 'sm:AQ0M'], ['sm:AQ1', 'FY-105:+'], ['FY-105:-', 'sm:AQ1M'],
    ['ps:+', 'B1:13'], ['B1:14', 'cpu:I0'], ['ps:+', 'B2:11'], ['B2:12', 'cpu:I1'], ['ps:+', 'S0:11'], ['S0:12', 'cpu:I2'], ['ps:+', 'LSHH:11'], ['LSHH:12', 'cpu:I3'], ['ps:+', 'LSLL:11'], ['LSLL:12', 'cpu:I4'],
    ['cpu:Q0', 'K1:A1'], ['K1:A2', 'ps:-'], ['cpu:Q1', 'K2:A1'], ['K2:A2', 'ps:-'], ['cpu:Q2', 'H1:X1'], ['H1:X2', 'ps:-'], ['cpu:Q3', 'H2:X1'], ['H2:X2', 'ps:-'], ['cpu:Q4', 'HA:X1'], ['HA:X2', 'ps:-'],
  ],
  nomes: {}, iniciais: {},
  exemplos: [
    { id: 'partida', nome: '1. Partida com selo e emergência', texto: 'B1 liga, B2 e a emergência desligam. O sinaleiro verde faz o selo.', prog: [RUN] },
    { id: 'escala', nome: '2. Ler nível e temperatura (entradas analógicas)', texto: 'NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal.', nomes: NM, prog: [...NIVEL, ...TEMP] },
    { id: 'ligadesliga', nome: '3. Nível liga e desliga (sem PID)', texto: 'Abaixo de 50 % a LV-104 abre toda; acima de 60 % fecha. É o controle on-off, com histerese.', nomes: { ...NM, 'M0.2': 'Pede_Agua' },
      prog: [RUN, ...NIVEL, n('Nível baixo: pede água', [cmp('MD24', '<', 50)], { t: 'set', e: 'M0.2' }), n('Nível alto: para de pedir', [cmp('MD24', '>', 60)], { t: 'reset', e: 'M0.2' }), n('Válvula toda aberta (20 mA)', [c('na', 'Q0.2'), c('na', 'M0.2')], { t: 'move', in: 27648, out: 'QW96' }), n('Válvula fechada (4 mA): sem pedido ou fora de operação', [ou([c('nf', 'M0.2')], [c('nf', 'Q0.2')])], { t: 'move', in: 0, out: 'QW96' }), n('Bomba: com nível acima de 15 %', [c('na', 'Q0.2'), c('na', 'I0.4'), cmp('MD24', '>', 15)], { t: 'bobina', e: 'Q0.0' })] },
    { id: 'completo', nome: '4. Skid completo (dois PID e alarmes)', texto: 'Partida, escalas, falhas NE43, intertravamentos e os PID de nível e temperatura.', nomes: NM, iniciais: { MD40: 60, MD44: 55 },
      prog: [RUN, ...NIVEL, ...TEMP, falha('IW96', 'M0.0', 'LIT-101'), falha('IW100', 'M0.1', 'TIT-103'),
        n('Bomba B-101: em operação, com nível e sem falha', [c('na', 'Q0.2'), c('na', 'I0.4'), c('nf', 'M0.0'), cmp('MD24', '>', 15)], { t: 'bobina', e: 'Q0.0' }),
        n('Agitador M-101: nível acima de 20 %', [c('na', 'Q0.2'), c('nf', 'M0.0'), cmp('MD24', '>', 20)], { t: 'bobina', e: 'Q0.1' }),
        n('PID de nível: abre a água. LSHH (NF) fecha tudo', [c('na', 'Q0.2'), c('nf', 'M0.0'), c('na', 'I0.3')], { t: 'pid', e: 'PID1', sp: 'MD40', pv: 'MD24', out: 'QW96', kp: 4, ti: 40, td: 0, inv: false }),
        n('PID de temperatura: abre o vapor, só com a serpentina coberta', [c('na', 'Q0.2'), c('nf', 'M0.1'), c('na', 'I0.4')], { t: 'pid', e: 'PID2', sp: 'MD44', pv: 'MD32', out: 'QW98', kp: 6, ti: 90, td: 0, inv: false }),
        n('Alarme: falha de sinal, emergência ou nível muito alto', [ou([c('na', 'M0.0')], [c('na', 'M0.1')], [c('nf', 'I0.2')], [c('nf', 'I0.3')])], { t: 'bobina', e: 'Q0.3' }),
        n('Sirene: nível muito alto ou falha de sinal', [ou([c('nf', 'I0.3')], [c('na', 'M0.0')], [c('na', 'M0.1')])], { t: 'bobina', e: 'Q0.4' })] },
  ],
  exercicios: [
    { id: 'e1', t: 'Ligue o laço do LIT-101', txt: 'Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.', ok: (x) => x.certo('LIT-101') },
    { id: 'e2', t: 'Ligue os outros transmissores', txt: 'FIT-102 e TIT-103, cada um no seu canal.', ok: (x) => x.certo('FIT-102', 'TIT-103') },
    { id: 'e3', t: 'Ligue os dois posicionadores', txt: 'AQ 0 no FY-104 e AQ 1 no FY-105, com os retornos no 0M e no 1M.', ok: (x) => x.certo('FY-104', 'FY-105') },
    { id: 'e4', t: 'Ligue o comando e as chaves de nível', txt: 'B1, B2, S0, LSHH, LSLL, os relés e os sinaleiros.', ok: (x) => x.certo('B1', 'B2', 'S0', 'LSHH', 'LSLL', 'K1', 'K2', 'H1', 'H2') },
    { id: 'e5', t: 'Mostre o nível em %', txt: 'NORM_X e SCALE_X em %IW96. O valor tem de bater com o visor do LIT-101.', seg: 2, ok: (x) => x.tem('scale') && x.certo('LIT-101') && x.proc.nivel > 3 && MDS(x).some((v) => perto(v, x.proc.nivel, 0.6)) },
    { id: 'e6', t: 'Partida com selo', txt: 'B1 liga o sinaleiro verde, que continua aceso depois de soltar o botão.', seg: 2, ok: (x) => x.ativo && x.proc.run && !x.campo.contatos.B1 && x.clp.prog.length > 0 },
    { id: 'e7', t: 'Feche a malha de nível', txt: 'Com o PID, o nível fica a menos de 2 % do set point por 20 s.', seg: 20, ok: (x) => { const p = x.clp.prog.find((d) => d.out.t === 'pid' && d.out.out === 'QW96'); return x.ativo && x.proc.run && !!p && perto(x.proc.nivel, x.clp.num(p.out.sp), 2); } },
    { id: 'e8', t: 'Feche a malha de temperatura', txt: 'O segundo PID segura a temperatura a menos de 2 °C do set point por 20 s. Use a velocidade 10× se quiser.', seg: 20, ok: (x) => { const p = x.clp.prog.find((d) => d.out.t === 'pid' && d.out.out === 'QW98'); return x.ativo && x.proc.run && !!p && perto(x.proc.temp, x.clp.num(p.out.sp), 2); } },
    { id: 'e9', t: 'Alarme de fio partido', txt: 'Solte um fio do LIT-101: %IW96 vai a 32767 e o sinaleiro vermelho tem de acender.', seg: 1, ok: (x) => x.clp.n.IW96 === 32767 && !!x.r.cargas.H2 && x.clp.prog.length > 0 },
  ],
  vivo: (p) => [['Nível', (p.nivel || 0).toFixed(1).replace('.', ',') + ' %'], ['Temperatura', (p.temp || 0).toFixed(1).replace('.', ',') + ' °C'], ['LV-104', (p.lv || 0).toFixed(0) + ' %'], ['TV-105', (p.tv || 0).toFixed(0) + ' %'], ['Bomba', p.bomba ? 'ligada' : 'parada']],
};
