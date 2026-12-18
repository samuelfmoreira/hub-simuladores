'use strict';
/**
 * Tabelas únicas de variáveis trocadas com o CLP. Duas redes, como numa célula real:
 *   ROBÔ     -> EtherNet/IP (o robô é o adapter; o CLP é o scanner)
 *   PROCESSO -> Modbus TCP  (a remota de E/S da célula é o servidor; o CLP é o cliente/mestre)
 * Estas tabelas geram o mapa Modbus, as palavras EtherNet/IP, as GVLs do CODESYS, o EDS, a tela e o guia.
 * Uma variável com nome próprio por sinal (sem vetores).
 * sent: 'E' = simulador → CLP (entrada do CLP) · 'S' = CLP → simulador (saída do CLP)
 */

// ============================================================ ROBÔ · EtherNet/IP
const EIP_BITS_E = [   // T→O, palavras 0 e 1 (bit = posição)
  ['Robo_Out1_Garra', 'Saída digital 1 do robô (XIO): vácuo da garra ligado (o.close)'],
  ['Robo_Out2_SemFalhas', 'Saída digital 2 do robô: robô sem falhas (o.sem.falhas do template)'],
  ['Robo_Out3_CicloAuto', 'Saída digital 3 do robô: ciclo automático em execução (o.ciclo.auto)'],
  ['Robo_Out4_PlaceOk', 'Saída digital 4 do robô: pulso de peça depositada (o.place.ok)'],
  ['Robo_Out5_PlaceFree', 'Saída digital 5 do robô: robô fora da zona de depósito (o.place.free)'],
  ['Robo_Out6', 'Saída digital 6 do robô (livre)'],
  ['Robo_Out7', 'Saída digital 7 do robô (livre)'],
  ['Robo_Out8', 'Saída digital 8 do robô (livre ou estado do High Power, conforme a configuração)'],
  ['Robo_HighPower', 'Robô com High Power ligado (servos energizados)'],
  ['Robo_Auto', 'Chave do Front Panel em Automático'],
  ['Robo_Estop', 'Cadeia de emergência do robô aberta'],
  ['Robo_Calibrado', 'Robô calibrado'],
  ['Robo_Tarefa0', 'Tarefa 0 do eV+ em execução (programa de movimento)'],
  ['Robo_In1001_Vacuo', 'Entrada digital 1001 do robô: vacuostato da garra (peça presa)'],
  ['Robo_EmMovimento', 'Robô executando um movimento'],
  ['Robo_ErroAtivo', 'Há erro de sistema ativo no robô (veja Robo_Erro)'],
  ['Robo_Soft2001', 'Soft signal 2001 do eV+ (o programa do robô liga com SIGNAL 2001)'],
  ['Robo_Soft2002', 'Soft signal 2002 do eV+'],
  ['Robo_Soft2003', 'Soft signal 2003 do eV+'],
  ['Robo_Soft2004', 'Soft signal 2004 do eV+'],
  ['Robo_Soft2005', 'Soft signal 2005 do eV+'],
  ['Robo_Soft2006', 'Soft signal 2006 do eV+'],
  ['Robo_Soft2007', 'Soft signal 2007 do eV+'],
  ['Robo_Soft2008', 'Soft signal 2008 do eV+'],
];
const EIP_REG_E = [    // T→O, palavras 2 em diante, INT
  ['Robo_X', 'Posição X da ferramenta, mm × 10 (2500 = 250,0 mm)'],
  ['Robo_Y', 'Posição Y da ferramenta, mm × 10'],
  ['Robo_Z', 'Posição Z da ferramenta, mm × 10'],
  ['Robo_Roll', 'Giro (roll) da ferramenta, graus × 10'],
  ['Robo_J1', 'Junta 1, graus × 10'],
  ['Robo_J2', 'Junta 2, graus × 10'],
  ['Robo_J3', 'Junta 3 (eixo Z), mm × 10'],
  ['Robo_J4', 'Junta 4, graus × 10'],
  ['Robo_VelMonitor', 'Velocidade de monitor, %'],
  ['Robo_Progresso', 'Percentual concluído do movimento atual (como STATE(10))'],
  ['Robo_Erro', 'Código do último erro do robô (negativo), 0 = nenhum'],
  ['i_int_1', 'Variável externa do V+ i_int_1 (o programa do robô escreve, o CLP lê)'],
  ['i_int_2', 'Variável externa do V+ i_int_2'],
  ['i_int_3', 'Variável externa do V+ i_int_3'],
  ['i_int_4', 'Variável externa do V+ i_int_4'],
];
const SOFT_E0 = 2033;  // primeiro soft signal que o CLP escreve (bloco "comunicação via soft signals" do template)
const SOFT_S0 = 2001;  // primeiro soft signal que o robô devolve ao CLP
const EIP_BITS_S = [   // O→T, palavra 0: soft signals 2033 a 2048
  ['Robo_EstopOk', 'Soft signal 2033: máquina sem emergência (i.estop.ok)'],
  ['Robo_CicloAuto', 'Soft signal 2034: parte máquina, inicia e mantém o ciclo (i.ciclo.auto)'],
  ['Robo_PlaceOk', 'Soft signal 2035: autoriza depositar a peça (i.place.ok)'],
  ['Robo_PlaceFree', 'Soft signal 2036: zona de depósito livre (i.place.free)'],
  ['Robo_HighSpeed', 'Soft signal 2037: velocidade alta (i.high.speed)'],
  ['Robo_Soft2038', 'Soft signal 2038 (livre)'],
  ['Robo_Setup0', 'Soft signal 2039: seleção de produto, bit 0 (i.setup.0)'],
  ['Robo_Setup1', 'Soft signal 2040: seleção de produto, bit 1 (i.setup.1)'],
  ['Robo_Setup2', 'Soft signal 2041: seleção de produto, bit 2 (i.setup.2)'],
  ['Robo_Soft2042', 'Soft signal 2042 (livre)'],
  ['Robo_Soft2043', 'Soft signal 2043 (livre)'],
  ['Robo_Soft2044', 'Soft signal 2044 (livre)'],
  ['Robo_Soft2045', 'Soft signal 2045 (livre)'],
  ['Robo_Soft2046', 'Soft signal 2046 (livre)'],
  ['Robo_Soft2047', 'Soft signal 2047 (livre)'],
  ['Robo_Soft2048', 'Soft signal 2048 (livre)'],
];
const EIP_REG_S = [    // O→T, palavras 1 a 4, INT
  ['q_int_1', 'Variável externa do V+ q_int_1 (o CLP escreve, o programa do robô lê)'],
  ['q_int_2', 'Variável externa do V+ q_int_2'],
  ['q_int_3', 'Variável externa do V+ q_int_3'],
  ['q_int_4', 'Variável externa do V+ q_int_4'],
];
const EIP_IN_WORDS = 2 + EIP_REG_E.length, EIP_OUT_WORDS = 1 + EIP_REG_S.length;   // 17 palavras (34 bytes) e 5 palavras (10 bytes)

// ============================================================ PROCESSO · Modbus TCP
const MB_BITS_E = [    // discrete inputs (FC02), endereço = posição
  ['B1_PecaNoPick', 'Sensor fotoelétrico B1: peça parada no ponto de pega, no fim da esteira de entrada'],
  ['B2_ZonaPlace', 'Sensor fotoelétrico B2: há peça na zona de depósito da esteira de saída'],
  ['B3_SaidaPeca', 'Sensor fotoelétrico B3: peça passando no fim da esteira de saída (contagem)'],
  ['S1_Start', 'Botoeira S1 partida (NA): 1 enquanto pressionada'],
  ['S2_Stop_NF', 'Botoeira S2 parada (NF): 1 em repouso, 0 pressionada'],
  ['S3_Reset', 'Botoeira S3 reset (NA)'],
  ['S0_Emerg_NF', 'Emergência S0 da célula (NF): 1 destravada, 0 acionada'],
  ['SQ1_PortaFechada', 'Chave de segurança SQ1: 1 = porta da célula fechada'],
  ['Sel_Prod_b0', 'Seletor de produto, bit 0 (produto = 1 + b0 + 2·b1)'],
  ['Sel_Prod_b1', 'Seletor de produto, bit 1'],
  ['SP1_ArOk', 'Pressostato SP1 da unidade de ar: 1 = ar comprimido na pressão (≥ 0,45 MPa)'],
  ['Q1_M1_Ok', 'Disjuntor-motor Q1 da esteira de entrada: 1 = armado'],
  ['Q2_M2_Ok', 'Disjuntor-motor Q2 da esteira de saída: 1 = armado'],
];
const MB_BITS_S = [    // coils (FC01/05/15)
  ['M1_EsteiraEntrada', 'Motor M1: esteira de entrada (traz a peça até o ponto de pega)'],
  ['M2_EsteiraSaida', 'Motor M2: esteira de saída (leva a peça depositada)'],
  ['H1_Verde', 'Sinaleiro verde da coluna luminosa'],
  ['H2_Amarelo', 'Sinaleiro amarelo da coluna luminosa'],
  ['H3_Vermelho', 'Sinaleiro vermelho da coluna luminosa'],
];
const MB_REG_E = [     // input registers (FC04), INT
  ['Cont_Pecas', 'Peças entregues no fim da esteira de saída'],
  ['Cont_Descarte', 'Peças descartadas'],
  ['Pressao_Ar', 'Pressão do ar comprimido, MPa × 100 (55 = 0,55 MPa)'],
];
const MB_REG_S = [     // holding registers (FC03/06/16), INT
  ['Vel_M1', 'Velocidade da esteira de entrada, % (20 a 100; 0 = 100 %)'],
  ['Vel_M2', 'Velocidade da esteira de saída, % (20 a 100; 0 = 100 %)'],
];
const MB_N_BITS_E = 16, MB_N_BITS_S = 16;      // quantidades pedidas ao CLP (com reserva, em palavras inteiras)
// Endereços no CODESYS com o robô (EtherNet/IP) PRIMEIRO na árvore e a remota Modbus DEPOIS: o Modbus começa onde a EtherNet/IP termina
const IB0 = EIP_IN_WORDS * 2, QB0 = EIP_OUT_WORDS * 2;

/** lista plana para a tela e o guia; rede: 'eip' (robô) ou 'mb' (processo) */
function tabela() {
  const t = [];
  EIP_BITS_E.forEach(([n, s], i) => t.push({ rede: 'eip', nome: n, sent: 'E', tipo: 'BOOL', end: `T→O palavra ${i >> 4}, bit ${i & 15}`, codesys: `%IX${i >> 3}.${i & 7}`, i, sig: s }));
  EIP_REG_E.forEach(([n, s], i) => t.push({ rede: 'eip', nome: n, sent: 'E', tipo: 'INT', end: `T→O palavra ${2 + i}`, codesys: `%IW${2 + i}`, i, sig: s }));
  EIP_BITS_S.forEach(([n, s], i) => t.push({ rede: 'eip', nome: n, sent: 'S', tipo: 'BOOL', end: `O→T palavra 0, bit ${i}`, codesys: `%QX${i >> 3}.${i & 7}`, i, sig: s }));
  EIP_REG_S.forEach(([n, s], i) => t.push({ rede: 'eip', nome: n, sent: 'S', tipo: 'INT', end: `O→T palavra ${1 + i}`, codesys: `%QW${1 + i}`, i, sig: s }));
  MB_BITS_E.forEach(([n, s], i) => t.push({ rede: 'mb', nome: n, sent: 'E', tipo: 'BOOL', end: `Discrete input ${i} (FC02)`, codesys: `%IX${IB0 + (i >> 3)}.${i & 7}`, classico: String(10001 + i), i, sig: s }));
  MB_REG_E.forEach(([n, s], i) => t.push({ rede: 'mb', nome: n, sent: 'E', tipo: 'INT', end: `Input register ${i} (FC04)`, codesys: `%IW${(IB0 + MB_N_BITS_E / 8) / 2 + i}`, classico: String(30001 + i), i, sig: s }));
  MB_BITS_S.forEach(([n, s], i) => t.push({ rede: 'mb', nome: n, sent: 'S', tipo: 'BOOL', end: `Coil ${i} (FC15)`, codesys: `%QX${QB0 + (i >> 3)}.${i & 7}`, classico: String(1 + i).padStart(5, '0'), i, sig: s }));
  MB_REG_S.forEach(([n, s], i) => t.push({ rede: 'mb', nome: n, sent: 'S', tipo: 'INT', end: `Holding register ${i} (FC16)`, codesys: `%QW${(QB0 + MB_N_BITS_S / 8) / 2 + i}`, classico: String(40001 + i), i, sig: s }));
  return t;
}
const i16 = (v) => { v = Math.round(v) || 0; v = Math.max(-32768, Math.min(32767, v)); return v; };
/** palavras T→O (entrada do CLP) a partir de { bitsE: [bool], regE: [int] } do robô */
function palavrasEntrada(d) {
  const w = [0, 0]; d.bitsE.forEach((b, i) => { if (b) w[i >> 4] |= (1 << (i & 15)); });
  return w.map((x) => (x > 32767 ? x - 65536 : x)).concat(d.regE.map(i16));
}
/** aplica as palavras O→T (saída do CLP) em { bitsS, regS } do robô */
function aplicaSaida(words, d) {
  const w0 = (words[0] || 0) & 0xFFFF; for (let i = 0; i < EIP_BITS_S.length; i++) d.bitsS[i] = !!(w0 & (1 << i));
  for (let i = 0; i < EIP_REG_S.length; i++) d.regS[i] = i16(words[1 + i] || 0);
}
module.exports = { EIP_BITS_E, EIP_REG_E, EIP_BITS_S, EIP_REG_S, EIP_IN_WORDS, EIP_OUT_WORDS, SOFT_E0, SOFT_S0,
  MB_BITS_E, MB_BITS_S, MB_REG_E, MB_REG_S, MB_N_BITS_E, MB_N_BITS_S, tabela, palavrasEntrada, aplicaSaida, i16 };
