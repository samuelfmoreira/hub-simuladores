/* Laboratório de Acionamentos - dispositivos de campo e de interface que trabalham com o CLP (versão 1.12): sensores de 3 fios PNP/NPN
 * (indutivo, capacitivo e fotoelétrico), pressostato, relé de estado sólido, relé de interface, válvula solenoide com cilindro e botão iluminado.
 * Valores elétricos típicos de catálogo: corrente de consumo de sensor 10 mA, bobina de válvula 24 Vcc 1,2 W, entrada de SSR 3 a 32 Vcc 12 mA. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.TIPOS) require('./componentes.js');
  const { TIPOS, PALETA } = SIM, T = (id, nome, x, y, cor, desc) => ({ id, nome, x, y, cor: cor || 'preto', desc: desc || '' });
  const Z = (X, c, a, b, r) => X.el({ k: 'Z', a: c.id + '.' + a, b: c.id + '.' + b, r }), vcc = (B, c, a, b) => B.vcc2(c.id + '.' + a, c.id + '.' + b);
  /** liga ou desliga com folga (histerese) e avisa a bancada que o circuito mudou */
  const troca = (c, B, k, v, m) => { if (!!c.st[k] === !!v) return; c.st[k] = !!v; B.sujo = true; if (m) B.evento(`${c.id}: ${m[v ? 0 : 1]}.`); };

  // ---------------------------------------------------------------- sensores de 3 fios: marrom (+), azul (−) e preto (saída)
  const SENSOR = (nome, alvo) => ({ nome, pre: 'B', w: 130, h: 250, plano: 'painel', st0: () => ({ on: false, alim: false, npn: false }),
    term: [T('BN', 'BN +', -40, -98, 'vermelho', 'Fio marrom: +24 Vcc'), T('BK', 'BK', 0, -98, 'preto', 'Fio preto: saída (PNP entrega +24 V; NPN entrega 0 V)'), T('BU', 'BU −', 40, -98, 'azul', 'Fio azul: 0 V')], alvo,
    mont(c, X) { Z(X, c, 'BN', 'BU', 2400); if (c.st.alim && c.st.on) Z(X, c, 'BK', c.st.npn ? 'BU' : 'BN', 4); },
    pos(c, B) { const u = vcc(B, c, 'BN', 'BU'); troca(c, B, 'alim', c.st.alim ? u > 8 : u > 10); c.st.sai = c.st.alim && c.st.on; } });
  TIPOS.sind = SENSOR('Sensor indutivo M18 (SICK IME18)', 'peça de aço'); TIPOS.scap = SENSOR('Sensor capacitivo M30 (SICK CM30)', 'frasco com produto'); TIPOS.sfoto = SENSOR('Sensor fotoelétrico difuso (SICK WTB12)', 'caixa');

  // ---------------------------------------------------------------- pressostato: um contato NA e um NF que mudam com a pressão
  TIPOS.press = { nome: 'Pressostato', pre: 'SP', w: 110, h: 230, plano: 'painel', st0: () => ({ on: false }),
    term: [T('13', '13', -24, -52, 'azul', 'Contato NA: fecha com pressão'), T('14', '14', 24, -52, 'azul', 'Contato NA'), T('21', '21', -24, -92, 'vermelho', 'Contato NF: abre com pressão'), T('22', '22', 24, -92, 'vermelho', 'Contato NF')],
    mont(c, X) { if (c.st.on) X.une(c, '13', '14'); else X.une(c, '21', '22'); } };

  // ---------------------------------------------------------------- relé de estado sólido: comando em 3 a 32 Vcc, carga em corrente alternada
  TIPOS.ssr = { nome: 'Relé de estado sólido 25 A (comando 3 a 32 Vcc)', pre: 'KS', w: 130, h: 240, plano: 'painel', st0: () => ({ on: false }),
    term: [T('1', '1 L1', -26, 92, 'preto', 'Carga: entrada da fase (24 a 380 Vca)'), T('2', '2 T1', 26, 92, 'preto', 'Carga: saída para a carga'), T('3', '3 +', -26, -92, 'vermelho', 'Comando: + (3 a 32 Vcc)'), T('4', '4 −', 26, -92, 'preto', 'Comando: − (0 V)')],
    mont(c, X) { Z(X, c, '3', '4', 2000); c.e = X.el({ k: 'Z', a: c.id + '.1', b: c.id + '.2', r: c.st.on ? 0.06 : 2.4e5 }); },      // desligado ainda deixa passar a corrente do circuito de proteção (snubber): por isso um voltímetro mede tensão na carga
    pos(c, B) { const u = vcc(B, c, '3', '4'); troca(c, B, 'on', c.st.on ? u > 2 : u > 3.2, ['conduzindo', 'bloqueado']); c.i = SIM.Iel(c.e); } };

  // ---------------------------------------------------------------- relé de interface: bobina de 24 Vcc e um contato reversível
  TIPOS.ri = { nome: 'Relé de interface 24 Vcc, 1 reversível', pre: 'KI', w: 120, h: 230, plano: 'painel', st0: () => ({ fechado: false }),
    term: [T('A1', 'A1', -26, 88, 'vermelho', 'Bobina + (24 Vcc)'), T('A2', 'A2', 26, 88, 'preto', 'Bobina − (0 V)'), T('11', '11', -34, -88, 'cinza', 'Comum'), T('12', '12', 0, -88, 'vermelho', 'NF'), T('14', '14', 34, -88, 'azul', 'NA')],
    mont(c, X) { Z(X, c, 'A1', 'A2', 1440); X.une(c, '11', c.st.fechado ? '14' : '12'); },
    pos(c, B, dt) { const u = Math.abs(vcc(B, c, 'A1', 'A2')), quer = c.st.fechado ? u > 4 : u > 16.8; if (quer !== c.st.fechado) { c.tm = (c.tm || 0) + dt; if (c.tm >= 0.008) { c.tm = 0; troca(c, B, 'fechado', quer, ['atracou (11-14 fechado)', 'soltou (11-12 fechado)']); } } else c.tm = 0; } };

  // ---------------------------------------------------------------- válvula solenoide 5/2 vias com cilindro: a bobina puxa o carretel e a haste avança
  TIPOS.valv = { nome: 'Válvula solenoide 24 Vcc com cilindro', pre: 'Y', w: 210, h: 260, plano: 'painel', st0: () => ({ on: false }),
    term: [T('A1', 'A1 +', -30, -104, 'vermelho', 'Bobina + (24 Vcc, 1,2 W)'), T('A2', 'A2 −', 30, -104, 'preto', 'Bobina − (0 V)')],
    mont(c, X) { Z(X, c, 'A1', 'A2', 480); },
    pos(c, B) { const u = Math.abs(vcc(B, c, 'A1', 'A2')); troca(c, B, 'on', c.st.on ? u > 6 : u > 16, ['energizada: o cilindro avança', 'desenergizada: o cilindro recua']); } };

  // ---------------------------------------------------------------- botão iluminado: um contato NA e um LED de 24 Vcc no mesmo corpo
  TIPOS.botl = { nome: 'Botão pulsador iluminado 24 Vcc', pre: 'S', w: 100, h: 190, plano: 'painel', st0: () => ({ ap: false }),
    term: [T('13', '13', -22, -30, 'azul', 'Contato NA'), T('14', '14', 22, -30, 'azul', 'Contato NA'), T('X1', 'X1', -22, -70, 'vermelho', 'LED +'), T('X2', 'X2', 22, -70, 'preto', 'LED −')],
    mont(c, X) { if (c.st.ap) X.une(c, '13', '14'); Z(X, c, 'X1', 'X2', 2400); },
    pos(c, B) { const u = Math.abs(vcc(B, c, 'X1', 'X2')); c.st.brilho = u < 8 ? 0 : Math.min(1, (u - 8) / 12); c.st.aceso = u > 15; } };

  PALETA.push(
    ['sind', '', 'Sensor indutivo M18', 'clp', 'Detecta metal sem encostar, a 8 mm.', 'Marrom no +24 V, azul no 0 V, preto na entrada do CLP.'], ['scap', '', 'Sensor capacitivo M30', 'clp', 'Detecta líquido, grão e plástico, até através do frasco.', 'Marrom no +24 V, azul no 0 V, preto na entrada do CLP.'], ['sfoto', '', 'Sensor fotoelétrico difuso', 'clp', 'A luz bate no objeto e volta para o próprio sensor.', 'Marrom no +24 V, azul no 0 V, preto na entrada do CLP.'],
    ['ri', '', 'Relé de interface 24 Vcc', 'clp', 'A saída do CLP comanda a bobina; o contato comanda a carga.', 'A1-A2 · comum 11, NF 12, NA 14.'], ['ssr', '', 'Relé de estado sólido', 'clp', 'Liga carga em corrente alternada sem contato mecânico.', '3(+) e 4(−) em 24 Vcc · a fase passa por 1 e 2.'], ['valv', '', 'Válvula solenoide com cilindro', 'clp', '24 Vcc na bobina e a haste avança.', 'A1 no +, A2 no 0 V.'],
    ['press', '', 'Pressostato', 'cmd', 'Muda o contato quando a pressão passa do ajuste.', 'NA 13-14 e NF 21-22.'], ['botl', 'verde', 'Botão iluminado verde', 'cmd', 'Pulso para ligar e LED para confirmar.', 'NA 13-14 · LED X1 no +, X2 no 0 V.'], ['botl', 'vermelho', 'Botão iluminado vermelho', 'cmd', 'Pulso e LED no mesmo corpo.', 'NA 13-14 · LED X1 no +, X2 no 0 V.'], ['botl', 'azul', 'Botão iluminado azul', 'cmd', 'Rearme com LED que pede a ação.', 'NA 13-14 · LED X1 no +, X2 no 0 V.']);

  Object.assign(SIM.INFO_SEG || (SIM.INFO_SEG = {}), {
    clp: 'SIMATIC S7-1200 CPU 1214C DC/DC/Rly. Alimentada em 24 Vcc por L+ e M. As 14 entradas leem 24 Vcc em relação ao comum 1M. As 10 saídas são contatos de relé de 2 A, em dois grupos com comuns separados (1L e 2L): cada grupo pode chavear uma tensão diferente, 24 Vcc ou 220 Vca. O programa é feito na tela CLP · Ladder.',
    sind: 'Sensor indutivo SICK IME18, rosca M18, alcance de 8 mm. Um oscilador cria um campo na face; metal por perto rouba energia do campo e a saída comuta. Só enxerga metal. Três fios: marrom +24 V, azul 0 V e preto saída.',
    scap: 'Sensor capacitivo SICK CM30, rosca M30. A face é uma placa de capacitor: qualquer material que mude a capacitância (água, grão, plástico, vidro) faz a saída comutar. O trimpot ajusta a sensibilidade para ignorar a parede do frasco.',
    sfoto: 'Sensor fotoelétrico difuso SICK WTB12. Emissor e receptor ficam no mesmo corpo: a luz vermelha bate no objeto e volta. Objeto escuro ou brilhante demais muda o alcance.',
    press: 'Pressostato com um contato NA e um NF. Abaixo do ajuste o NF fica fechado; acima, o NA fecha. Num compressor, o NF em série com a contatora desliga o motor quando o reservatório enche.',
    ssr: 'Relé de estado sólido: um LED interno (comando de 3 a 32 Vcc) dispara um triac que conduz a carga em corrente alternada. Não tem contato, não faz ruído e liga na passagem por zero. Desligado, ainda deixa passar perto de 1 mA pelo circuito de proteção.',
    ri: 'Relé de interface com base para trilho, bobina de 24 Vcc e um contato reversível de 10 A. Fica entre a saída do CLP e a carga: se a carga entrar em curto, quem queima é o relé de encaixe e não a saída do CLP.',
    valv: 'Válvula solenoide 5/2 vias de 24 Vcc com um cilindro de dupla ação. Sem tensão, a mola deixa o cilindro recuado. Com 24 V na bobina o carretel muda e a haste avança.',
    botl: 'Botão pulsador com LED de 24 Vcc no mesmo corpo. O contato NA 13-14 vai para a entrada do CLP e o LED X1-X2 é aceso por uma saída: o programa decide quando a luz acende.',
  });
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
