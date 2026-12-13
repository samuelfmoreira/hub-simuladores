'use strict';
/**
 * Mapa único da troca de dados com o CLP (EtherNet/IP e Modbus TCP usam os MESMOS sinais).
 * Daqui saem: o empacotamento da rede, o EDS, a tela "Rede e CLP", as tabelas do guia e a GVL do CODESYS.
 *
 * No YRC1000 o CLP comanda o robô em modo REMOTE pelos sinais específicos de entrada (EXTERNAL SERVO ON, EXTERNAL START,
 * EXTERNAL HOLD, ALARM/ERROR RESET, CALL MASTER JOB) e lê os sinais específicos de saída (RUNNING, SERVO IS ON,
 * TOP OF MASTER JOB, ALARM/ERROR OCCURRED, modo selecionado, WORK HOME POSITION, sinais de solda). No controlador real
 * quem liga os bytes do barramento a esses sinais é o ladder de E/S concorrente; aqui a ligação já vem feita.
 * O número do job vai em um grupo de entradas de uso geral (IG#(3) = IN#(17) a IN#(24)), lido pelo job mestre com DIN.
 * Regra do HUB: uma variável com nome próprio por sinal, sem vetores.
 */
// CLP -> robô: assembly 150 (O->T), 4 bytes.  bit = posição no telegrama
const DO_CLP = [
  { n: 'Ext_Servo_On', bit: 0, sys: 'EXTERNAL SERVO ON', pt: 'Pulso (≥ 100 ms): liga a potência dos servos em REMOTE. Segure até Servo_On = 1' },
  { n: 'Ext_Start', bit: 1, sys: 'EXTERNAL START', pt: 'Pulso: mesmo efeito do botão START. Só vale em REMOTE, com servo ligado e sem alarme' },
  { n: 'Ext_Hold', bit: 2, sys: 'EXTERNAL HOLD', pt: 'Nível: em 1 o robô fica em HOLD (para e não parte). Mantenha em 0 para rodar' },
  { n: 'Alarm_Reset', bit: 3, sys: 'ALARM/ERROR RESET', pt: 'Pulso: apaga alarmes e erros (com a causa removida)' },
  { n: 'Call_Master_Job', bit: 4, sys: 'CALL MASTER JOB', pt: 'Pulso: chama o início do job mestre (robô parado)' },
  { n: 'Proibir_Solda', bit: 5, sys: 'WORK PROHIBITED', pt: 'Nível: em 1 o job roda sem abrir o arco (teste de trajetória)' },
  { n: 'Num_Job', bit: 8, bits: 8, sys: 'IG#(3) = IN#(17)..IN#(24)', pt: 'Número do job (1 a 255), em binário; o job mestre lê com DIN B001 IG#(3)' },
  { n: 'Clp_Bit1', bit: 16, pt: 'Sinal livre para o job: IN#(25)' }, { n: 'Clp_Bit2', bit: 17, pt: 'IN#(26)' }, { n: 'Clp_Bit3', bit: 18, pt: 'IN#(27)' }, { n: 'Clp_Bit4', bit: 19, pt: 'IN#(28)' },
  { n: 'Clp_Bit5', bit: 20, pt: 'IN#(29)' }, { n: 'Clp_Bit6', bit: 21, pt: 'IN#(30)' }, { n: 'Clp_Bit7', bit: 22, pt: 'IN#(31)' }, { n: 'Clp_Bit8', bit: 23, pt: 'IN#(32)' },
];
// robô -> CLP: assembly 100 (T->O), 8 bytes
const DO_ROBO = [
  { n: 'Running', bit: 0, sys: 'RUNNING', pt: 'Job em execução (lâmpada START acesa)' },
  { n: 'Servo_On', bit: 1, sys: 'SERVO IS ON', pt: 'Potência dos servos ligada' },
  { n: 'Top_Master_Job', bit: 2, sys: 'TOP OF MASTER JOB', pt: 'A execução está no início do job mestre' },
  { n: 'Alarm_Occur', bit: 3, sys: 'ALARM/ERROR OCCURRED', pt: 'Há alarme ou erro ativo (apague com Alarm_Reset)' },
  { n: 'Remote_Sel', bit: 4, sys: 'REMOTE MODE SELECTED', pt: 'Chave do pendant em REMOTE: só neste modo o CLP comanda' },
  { n: 'Play_Sel', bit: 5, sys: 'PLAY MODE SELECTED', pt: 'Chave em PLAY' }, { n: 'Teach_Sel', bit: 6, sys: 'TEACH MODE SELECTED', pt: 'Chave em TEACH' },
  { n: 'Work_Home', bit: 7, sys: 'WORK HOME POSITION', pt: 'Robô no cubo da posição de trabalho (tocha recolhida, fora da linha)' },
  { n: 'Hold_Status', bit: 8, sys: 'HOLD', pt: 'Robô em HOLD (botão, Ext_Hold ou falha do processo de solda)' },
  { n: 'Estop_Ok', bit: 9, pt: '1 = nenhuma emergência atuada' },
  { n: 'Protecao_Ok', bit: 10, pt: '1 = porta fechada, cortinas livres e RESET feito' },
  { n: 'Arc_On', bit: 11, sys: 'ARC ON', pt: 'Arco aberto (corrente de solda detectada)' },
  { n: 'Gas_Shortage', bit: 12, sys: 'GAS SHORTAGE (MONITOR)', pt: 'Falta de gás de proteção' },
  { n: 'Wire_Shortage', bit: 13, sys: 'WIRE SHORTAGE (MONITOR)', pt: 'Fim do arame' },
  { n: 'Arc_Shortage', bit: 14, sys: 'ARC SHORTAGE (MONITOR)', pt: 'O arco não abriu ou apagou durante o cordão' },
  { n: 'Rob_Parado', bit: 15, pt: 'Robô sem movimento' },
  { n: 'Rob_Bit1', bit: 16, pt: 'Sinal livre: OT#(17) do job' }, { n: 'Rob_Bit2', bit: 17, pt: 'OT#(18)' }, { n: 'Rob_Bit3', bit: 18, pt: 'OT#(19)' }, { n: 'Rob_Bit4', bit: 19, pt: 'OT#(20)' },
  { n: 'Rob_Bit5', bit: 20, pt: 'OT#(21)' }, { n: 'Rob_Bit6', bit: 21, pt: 'OT#(22)' }, { n: 'Rob_Bit7', bit: 22, pt: 'OT#(23)' }, { n: 'Rob_Bit8', bit: 23, pt: 'OT#(24)' },
  // processo: espelho dos sensores da estação (o CLP supervisiona sem depender do job)
  { n: 'Carroceria_Na_Estacao', bit: 24, cel: 1, pt: 'Skid no batente, carroceria nos pinos' }, { n: 'Grampos_Fechados', bit: 25, cel: 2, pt: 'Grampos fechados' }, { n: 'Grampos_Abertos', bit: 26, cel: 3, pt: 'Grampos abertos' },
  { n: 'Limpeza_Concluida', bit: 27, cel: 4, pt: 'Ciclo da limpeza da tocha terminado' }, { n: 'Botao_Partida', bit: 28, cel: 5, pt: 'Botão PARTIDA da coluna de comando' }, { n: 'Protecao_Fechada', bit: 29, cel: 6, pt: 'Porta fechada e cortinas livres' },
  { n: 'Gas_Ok', bit: 30, cel: 7, pt: 'Pressostato do gás' }, { n: 'Arame_Ok', bit: 31, cel: 8, pt: 'Sensor de fim de arame' }, { n: 'Transportador_Parado', bit: 32, cel: 9, pt: 'Linha de skids parada' },
  { n: 'Num_Job_Atual', bit: 40, bits: 8, pt: 'Número do job que o CLP pediu, enquanto Running = 1 (0 = parado)' },
  { n: 'Contador_Carrocerias', bit: 48, bits: 16, pt: 'Carrocerias que já saíram da estação' },
];
const BYTES_CLP = 4, BYTES_ROBO = 8;
// registradores só do Modbus (inteiros de 16 bits)
const MB_IR = [{ n: 'Num_Job_Atual', end: 0, pt: 'Número do job em execução' }, { n: 'Contador_Carrocerias', end: 1, pt: 'Carrocerias que saíram da estação' }, { n: 'Tcp_X', end: 2, pt: 'Posição X do TCP em ROBOT, mm' }, { n: 'Tcp_Y', end: 3, pt: 'Posição Y do TCP, mm' }, { n: 'Tcp_Z', end: 4, pt: 'Posição Z do TCP, mm' },
  { n: 'Vel_Tcp', end: 5, pt: 'Velocidade do TCP, mm/s' }, { n: 'Corrente_Solda', end: 6, pt: 'Corrente de solda medida, A' }, { n: 'Tensao_Solda', end: 7, pt: 'Tensão de solda medida, V × 10' }, { n: 'Linha_Job', end: 8, pt: 'Linha do job em execução' }, { n: 'Carrocerias_Aprovadas', end: 9, pt: 'Carrocerias com os 5 cordões conformes' }];
const MB_HR = [{ n: 'Num_Job', end: 0, pt: 'Número do job (o mesmo dado dos bits Num_Job do EtherNet/IP)' }];

const lerBits = (buf, bit, n = 1) => { let v = 0; for (let i = 0; i < n; i++) if (buf[(bit + i) >> 3] & (1 << ((bit + i) & 7))) v |= 1 << i; return v; };
const porBits = (buf, bit, n, v) => { for (let i = 0; i < n; i++) { const B = (bit + i) >> 3, m = 1 << ((bit + i) & 7); if (v & (1 << i)) buf[B] |= m; else buf[B] &= ~m; } };

module.exports = { DO_CLP, DO_ROBO, BYTES_CLP, BYTES_ROBO, MB_IR, MB_HR, lerBits, porBits };
