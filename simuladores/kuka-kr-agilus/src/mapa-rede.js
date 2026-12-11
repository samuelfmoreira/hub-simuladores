'use strict';
/**
 * Mapa único da troca de dados com o CLP (EtherNet/IP e Modbus TCP usam os MESMOS sinais).
 * Daqui saem: o empacotamento da rede, o EDS, a tela "Rede e CLP", as tabelas do guia e a GVL do CODESYS.
 *
 * Interface Automático Externo da KUKA (KSS, "Configuring Automatic External"): o CLP libera o movimento, liga os
 * acionamentos, confirma mensagens, dá a partida e informa o número do programa; o robô devolve o seu estado.
 * No robô os sinais do barramento aparecem como $IN[101...] e $OUT[101...] (as E/S da célula ficam em 1...).
 * Regra do HUB: uma variável com nome próprio por sinal, sem vetores.
 */
// CLP -> robô: assembly 150 (O->T), 4 bytes.  bit = posição no telegrama; $IN = 101 + bit
const DO_CLP = [
  { n: 'Mov_Enable', bit: 0, sys: '$MOVE_ENABLE', pt: 'Liberação geral de movimento. Em 0 o robô para e não parte' },
  { n: 'Drives_Off', bit: 1, sys: '$DRIVES_OFF', pt: 'Ativo em nível BAIXO: mantenha em 1; em 0 desliga os acionamentos' },
  { n: 'Drives_On', bit: 2, sys: '$DRIVES_ON', pt: 'Pulso (≥ 20 ms): liga os acionamentos. Segure até Peri_Rdy = 1' },
  { n: 'Conf_Mess', bit: 3, sys: '$CONF_MESS', pt: 'Pulso: confirma as mensagens do robô. Segure até Stopmess = 0' },
  { n: 'Ext_Start', bit: 4, sys: '$EXT_START', pt: 'Pulso: inicia o CELL ou continua o programa parado' },
  { n: 'Pgno_Valid', bit: 5, sys: '$PGNO_VALID', pt: 'Borda de subida: o número em Pgno vale. Responda a Pgno_Req' },
  { n: 'Pgno', bit: 8, bits: 8, sys: 'PGNO ($IN[109]..[116])', pt: 'Número do programa (1 a 255), em binário' },
  { n: 'Clp_Bit1', bit: 16, pt: 'Sinal livre para o programa do robô' }, { n: 'Clp_Bit2', bit: 17, pt: 'Sinal livre' }, { n: 'Clp_Bit3', bit: 18, pt: 'Sinal livre' }, { n: 'Clp_Bit4', bit: 19, pt: 'Sinal livre' },
  { n: 'Clp_Bit5', bit: 20, pt: 'Sinal livre' }, { n: 'Clp_Bit6', bit: 21, pt: 'Sinal livre' }, { n: 'Clp_Bit7', bit: 22, pt: 'Sinal livre' }, { n: 'Clp_Bit8', bit: 23, pt: 'Sinal livre' },
];
// robô -> CLP: assembly 100 (T->O), 8 bytes.  $OUT = 101 + bit (até o bit 23)
const DO_ROBO = [
  { n: 'Peri_Rdy', bit: 0, sys: '$PERI_RDY', pt: 'Acionamentos ligados' },
  { n: 'Alarm_Stop', bit: 1, sys: '$ALARM_STOP', pt: '1 = sem emergência; 0 = emergência atuada' },
  { n: 'User_Saf', bit: 2, sys: '$USER_SAF', pt: '1 = proteção do operador fechada e confirmada' },
  { n: 'Stopmess', bit: 3, sys: '$STOPMESS', pt: 'Há mensagem que impede o movimento (confirme com Conf_Mess)' },
  { n: 'Pgno_Req', bit: 4, sys: '$PGNO_REQ', pt: 'O robô pede um número de programa' },
  { n: 'Appl_Run', bit: 5, sys: '$APPL_RUN', pt: 'Programa de aplicação em execução' },
  { n: 'Pro_Act', bit: 6, sys: '$PRO_ACT', pt: 'Programa ativo no nível do robô (CELL rodando)' },
  { n: 'In_Home', bit: 7, sys: '$IN_HOME', pt: 'Robô na posição HOME' },
  { n: 'On_Path', bit: 8, sys: '$ON_PATH', pt: 'Robô sobre a trajetória programada' },
  { n: 'Modo_T1', bit: 9, sys: '$T1', pt: 'Modo T1' }, { n: 'Modo_T2', bit: 10, sys: '$T2', pt: 'Modo T2' }, { n: 'Modo_Aut', bit: 11, sys: '$AUT', pt: 'Modo AUT' }, { n: 'Modo_Ext', bit: 12, sys: '$EXT', pt: 'Modo AUT EXT: só neste modo o CLP comanda' },
  { n: 'Io_ActConf', bit: 13, sys: '$I_O_ACTCONF', pt: 'Interface Automático Externo ativa' },
  { n: 'Rob_Stopped', bit: 14, sys: '$ROB_STOPPED', pt: 'Robô parado' },
  { n: 'Rob_Bit1', bit: 16, pt: 'Sinal livre: $OUT[117] do programa do robô' }, { n: 'Rob_Bit2', bit: 17, pt: '$OUT[118]' }, { n: 'Rob_Bit3', bit: 18, pt: '$OUT[119]' }, { n: 'Rob_Bit4', bit: 19, pt: '$OUT[120]' },
  { n: 'Rob_Bit5', bit: 20, pt: '$OUT[121]' }, { n: 'Rob_Bit6', bit: 21, pt: '$OUT[122]' }, { n: 'Rob_Bit7', bit: 22, pt: '$OUT[123]' }, { n: 'Rob_Bit8', bit: 23, pt: '$OUT[124]' },
  // processo: espelho dos sensores da célula (o CLP supervisiona sem depender do programa do robô)
  { n: 'Peca_Na_Coleta', bit: 24, cel: 1, pt: 'Sensor B1: peça parada no fim da esteira' }, { n: 'Esteira_Ligada', bit: 25, cel: 2, pt: 'Motor da esteira ligado' },
  { n: 'Garra_Fechada', bit: 26, cel: 3, pt: 'Garra fechada' }, { n: 'Garra_Aberta', bit: 27, cel: 4, pt: 'Garra aberta' }, { n: 'Peca_Na_Garra', bit: 28, cel: 5, pt: 'Peça presa na garra' },
  { n: 'Porta_Maq_Aberta', bit: 29, cel: 6, pt: 'Porta da máquina aberta' }, { n: 'Porta_Maq_Fechada', bit: 30, cel: 7, pt: 'Porta da máquina fechada' }, { n: 'Morsa_Fechada', bit: 31, cel: 8, pt: 'Morsa fechada' },
  { n: 'Maq_Em_Ciclo', bit: 32, cel: 9, pt: 'Máquina usinando' }, { n: 'Ciclo_Concluido', bit: 33, cel: 10, pt: 'Usinagem terminada' }, { n: 'Botao_Partida', bit: 34, cel: 11, pt: 'Botão PARTIDA da coluna de comando' }, { n: 'Protecao_Fechada', bit: 35, cel: 12, pt: 'Porta da célula fechada' },
  { n: 'Vacuo_Ok', bit: 36, cel: 13, pt: 'Vacuostato da garra de ventosas: caixa presa' }, { n: 'Palete_No_Lugar', bit: 37, cel: 14, pt: 'Palete parado no posto de paletização' },
  { n: 'Pgno_Atual', bit: 40, bits: 8, pt: 'Número do programa em execução (0 = nenhum)' },
  { n: 'Contador_Pecas', bit: 48, bits: 16, pt: 'Peças prontas no cenário (ninhos, caixas no palete, rack de saída) ou % do contorno coberto' },
];
const BYTES_CLP = 4, BYTES_ROBO = 8;
// registradores só do Modbus (inteiros de 16 bits)
const MB_IR = [{ n: 'Pgno_Atual', end: 0, pt: 'Número do programa em execução' }, { n: 'Contador_Pecas', end: 1, pt: 'Peças prontas / % do contorno' }, { n: 'Tcp_X', end: 2, pt: 'Posição X do TCP em WORLD, mm' }, { n: 'Tcp_Y', end: 3, pt: 'Posição Y do TCP, mm' }, { n: 'Tcp_Z', end: 4, pt: 'Posição Z do TCP, mm' },
  { n: 'Vel_Tcp', end: 5, pt: 'Velocidade do TCP, mm/s' }, { n: 'Override_Pov', end: 6, pt: 'Override de programa, %' }, { n: 'Linha_Programa', end: 7, pt: 'Linha em execução' }];
const MB_HR = [{ n: 'Pgno', end: 0, pt: 'Número do programa (o mesmo dado dos bits Pgno do EtherNet/IP)' }];
const PGNO_PADRAO = { 1: 'ex_contorno', 2: 'ex_pick_place', 3: 'ex_palete', 4: 'ex_maquina', 5: 'ex_palete_caixas' };

const lerBits = (buf, bit, n = 1) => { let v = 0; for (let i = 0; i < n; i++) if (buf[(bit + i) >> 3] & (1 << ((bit + i) & 7))) v |= 1 << i; return v; };
const porBits = (buf, bit, n, v) => { for (let i = 0; i < n; i++) { const B = (bit + i) >> 3, m = 1 << ((bit + i) & 7); if (v & (1 << i)) buf[B] |= m; else buf[B] &= ~m; } };

module.exports = { DO_CLP, DO_ROBO, BYTES_CLP, BYTES_ROBO, MB_IR, MB_HR, PGNO_PADRAO, lerBits, porBits };
