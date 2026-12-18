(* =====================================================================================
   GVL_SIM: Robô SCARA Omron i4L (simulador do HUB) e a célula de pick-and-place
   Gerada da tabela "Comunicação com o CLP" do simulador: mesmos nomes, tipos, endereços e significados.
   Cada variável está presa ao seu endereço com AT: não há programa de cópia. Não há vetores.

   SÃO DUAS REDES, como numa célula de verdade, no MESMO IP do simulador:

   1) ROBÔ = ETHERNET/IP (o CODESYS é o scanner). Adicione PRIMEIRO na árvore:
        Ethernet > EtherNet_IP_Scanner > i4L-SIM (do arquivo i4L_SIM.eds), IP do simulador.
        A conexão tem 34 bytes de entrada e 10 de saída -> %IB0..%IB33 e %QB0..%QB9.

   2) PROCESSO = MODBUS TCP (o CODESYS é o mestre). Adicione DEPOIS:
        Ethernet > Modbus_TCP_Master > Modbus_TCP_Slave (IP do simulador, porta 502).
        Crie os 4 canais NESTA ORDEM, para os endereços baterem com os AT abaixo:
          1. FC02 Read Discrete Inputs      offset 0, 16 bits   -> %IB34..%IB35
          2. FC04 Read Input Registers      offset 0, 3 reg.    -> %IW18..%IW20
          3. FC15 Write Multiple Coils      offset 0, 16 bits   -> %QB10..%QB11
          4. FC16 Write Multiple Registers  offset 0, 2 reg.    -> %QW6..%QW7

   Os endereços abaixo valem com essa ordem e sem outro equipamento antes. São deduzidos (não foram
   conferidos num CODESYS de verdade): confira sempre a aba "I/O Mapping" e, se o seu projeto começar em
   outro endereço, ajuste os AT.
   Valores com casa decimal vêm como INT x 10 (2500 = 250,0 mm; -444 = -44,4 graus).
   ===================================================================================== *)
VAR_GLOBAL
    (* ============ ROBÔ · EtherNet/IP · robô -> CLP (o CLP lê) ============ *)
    Robo_Out1_Garra     AT %IX0.0    : BOOL;   (* Saída digital 1 do robô (XIO): vácuo da garra ligado (o.close) *)
    Robo_Out2_SemFalhas AT %IX0.1    : BOOL;   (* Saída digital 2 do robô: robô sem falhas (o.sem.falhas do template) *)
    Robo_Out3_CicloAuto AT %IX0.2    : BOOL;   (* Saída digital 3 do robô: ciclo automático em execução (o.ciclo.auto) *)
    Robo_Out4_PlaceOk   AT %IX0.3    : BOOL;   (* Saída digital 4 do robô: pulso de peça depositada (o.place.ok) *)
    Robo_Out5_PlaceFree AT %IX0.4    : BOOL;   (* Saída digital 5 do robô: robô fora da zona de depósito (o.place.free) *)
    Robo_Out6           AT %IX0.5    : BOOL;   (* Saída digital 6 do robô (livre) *)
    Robo_Out7           AT %IX0.6    : BOOL;   (* Saída digital 7 do robô (livre) *)
    Robo_Out8           AT %IX0.7    : BOOL;   (* Saída digital 8 do robô (livre ou estado do High Power, conforme a configuração) *)
    Robo_HighPower      AT %IX1.0    : BOOL;   (* Robô com High Power ligado (servos energizados) *)
    Robo_Auto           AT %IX1.1    : BOOL;   (* Chave do Front Panel em Automático *)
    Robo_Estop          AT %IX1.2    : BOOL;   (* Cadeia de emergência do robô aberta *)
    Robo_Calibrado      AT %IX1.3    : BOOL;   (* Robô calibrado *)
    Robo_Tarefa0        AT %IX1.4    : BOOL;   (* Tarefa 0 do eV+ em execução (programa de movimento) *)
    Robo_In1001_Vacuo   AT %IX1.5    : BOOL;   (* Entrada digital 1001 do robô: vacuostato da garra (peça presa) *)
    Robo_EmMovimento    AT %IX1.6    : BOOL;   (* Robô executando um movimento *)
    Robo_ErroAtivo      AT %IX1.7    : BOOL;   (* Há erro de sistema ativo no robô (veja Robo_Erro) *)
    Robo_Soft2001       AT %IX2.0    : BOOL;   (* Soft signal 2001 do eV+ (o programa do robô liga com SIGNAL 2001) *)
    Robo_Soft2002       AT %IX2.1    : BOOL;   (* Soft signal 2002 do eV+ *)
    Robo_Soft2003       AT %IX2.2    : BOOL;   (* Soft signal 2003 do eV+ *)
    Robo_Soft2004       AT %IX2.3    : BOOL;   (* Soft signal 2004 do eV+ *)
    Robo_Soft2005       AT %IX2.4    : BOOL;   (* Soft signal 2005 do eV+ *)
    Robo_Soft2006       AT %IX2.5    : BOOL;   (* Soft signal 2006 do eV+ *)
    Robo_Soft2007       AT %IX2.6    : BOOL;   (* Soft signal 2007 do eV+ *)
    Robo_Soft2008       AT %IX2.7    : BOOL;   (* Soft signal 2008 do eV+ *)
    Robo_X              AT %IW2      : INT ;   (* Posição X da ferramenta, mm × 10 (2500 = 250,0 mm) *)
    Robo_Y              AT %IW3      : INT ;   (* Posição Y da ferramenta, mm × 10 *)
    Robo_Z              AT %IW4      : INT ;   (* Posição Z da ferramenta, mm × 10 *)
    Robo_Roll           AT %IW5      : INT ;   (* Giro (roll) da ferramenta, graus × 10 *)
    Robo_J1             AT %IW6      : INT ;   (* Junta 1, graus × 10 *)
    Robo_J2             AT %IW7      : INT ;   (* Junta 2, graus × 10 *)
    Robo_J3             AT %IW8      : INT ;   (* Junta 3 (eixo Z), mm × 10 *)
    Robo_J4             AT %IW9      : INT ;   (* Junta 4, graus × 10 *)
    Robo_VelMonitor     AT %IW10     : INT ;   (* Velocidade de monitor, % *)
    Robo_Progresso      AT %IW11     : INT ;   (* Percentual concluído do movimento atual (como STATE(10)) *)
    Robo_Erro           AT %IW12     : INT ;   (* Código do último erro do robô (negativo), 0 = nenhum *)
    i_int_1             AT %IW13     : INT ;   (* Variável externa do V+ i_int_1 (o programa do robô escreve, o CLP lê) *)
    i_int_2             AT %IW14     : INT ;   (* Variável externa do V+ i_int_2 *)
    i_int_3             AT %IW15     : INT ;   (* Variável externa do V+ i_int_3 *)
    i_int_4             AT %IW16     : INT ;   (* Variável externa do V+ i_int_4 *)

    (* ============ ROBÔ · EtherNet/IP · CLP -> robô (o CLP escreve os soft signals 2033 a 2048) ============ *)
    Robo_EstopOk        AT %QX0.0    : BOOL;   (* Soft signal 2033: máquina sem emergência (i.estop.ok) *)
    Robo_CicloAuto      AT %QX0.1    : BOOL;   (* Soft signal 2034: parte máquina, inicia e mantém o ciclo (i.ciclo.auto) *)
    Robo_PlaceOk        AT %QX0.2    : BOOL;   (* Soft signal 2035: autoriza depositar a peça (i.place.ok) *)
    Robo_PlaceFree      AT %QX0.3    : BOOL;   (* Soft signal 2036: zona de depósito livre (i.place.free) *)
    Robo_HighSpeed      AT %QX0.4    : BOOL;   (* Soft signal 2037: velocidade alta (i.high.speed) *)
    Robo_Soft2038       AT %QX0.5    : BOOL;   (* Soft signal 2038 (livre) *)
    Robo_Setup0         AT %QX0.6    : BOOL;   (* Soft signal 2039: seleção de produto, bit 0 (i.setup.0) *)
    Robo_Setup1         AT %QX0.7    : BOOL;   (* Soft signal 2040: seleção de produto, bit 1 (i.setup.1) *)
    Robo_Setup2         AT %QX1.0    : BOOL;   (* Soft signal 2041: seleção de produto, bit 2 (i.setup.2) *)
    Robo_Soft2042       AT %QX1.1    : BOOL;   (* Soft signal 2042 (livre) *)
    Robo_Soft2043       AT %QX1.2    : BOOL;   (* Soft signal 2043 (livre) *)
    Robo_Soft2044       AT %QX1.3    : BOOL;   (* Soft signal 2044 (livre) *)
    Robo_Soft2045       AT %QX1.4    : BOOL;   (* Soft signal 2045 (livre) *)
    Robo_Soft2046       AT %QX1.5    : BOOL;   (* Soft signal 2046 (livre) *)
    Robo_Soft2047       AT %QX1.6    : BOOL;   (* Soft signal 2047 (livre) *)
    Robo_Soft2048       AT %QX1.7    : BOOL;   (* Soft signal 2048 (livre) *)
    q_int_1             AT %QW1      : INT ;   (* Variável externa do V+ q_int_1 (o CLP escreve, o programa do robô lê) *)
    q_int_2             AT %QW2      : INT ;   (* Variável externa do V+ q_int_2 *)
    q_int_3             AT %QW3      : INT ;   (* Variável externa do V+ q_int_3 *)
    q_int_4             AT %QW4      : INT ;   (* Variável externa do V+ q_int_4 *)

    (* ============ PROCESSO · Modbus TCP · célula -> CLP (o CLP lê) ============ *)
    B1_PecaNoPick       AT %IX34.0   : BOOL;   (* Sensor fotoelétrico B1: peça parada no ponto de pega, no fim da esteira de entrada *)
    B2_ZonaPlace        AT %IX34.1   : BOOL;   (* Sensor fotoelétrico B2: há peça na zona de depósito da esteira de saída *)
    B3_SaidaPeca        AT %IX34.2   : BOOL;   (* Sensor fotoelétrico B3: peça passando no fim da esteira de saída (contagem) *)
    S1_Start            AT %IX34.3   : BOOL;   (* Botoeira S1 partida (NA): 1 enquanto pressionada *)
    S2_Stop_NF          AT %IX34.4   : BOOL;   (* Botoeira S2 parada (NF): 1 em repouso, 0 pressionada *)
    S3_Reset            AT %IX34.5   : BOOL;   (* Botoeira S3 reset (NA) *)
    S0_Emerg_NF         AT %IX34.6   : BOOL;   (* Emergência S0 da célula (NF): 1 destravada, 0 acionada *)
    SQ1_PortaFechada    AT %IX34.7   : BOOL;   (* Chave de segurança SQ1: 1 = porta da célula fechada *)
    Sel_Prod_b0         AT %IX35.0   : BOOL;   (* Seletor de produto, bit 0 (produto = 1 + b0 + 2·b1) *)
    Sel_Prod_b1         AT %IX35.1   : BOOL;   (* Seletor de produto, bit 1 *)
    SP1_ArOk            AT %IX35.2   : BOOL;   (* Pressostato SP1 da unidade de ar: 1 = ar comprimido na pressão (≥ 0,45 MPa) *)
    Q1_M1_Ok            AT %IX35.3   : BOOL;   (* Disjuntor-motor Q1 da esteira de entrada: 1 = armado *)
    Q2_M2_Ok            AT %IX35.4   : BOOL;   (* Disjuntor-motor Q2 da esteira de saída: 1 = armado *)
    Cont_Pecas          AT %IW18     : INT ;   (* Peças entregues no fim da esteira de saída *)
    Cont_Descarte       AT %IW19     : INT ;   (* Peças descartadas *)
    Pressao_Ar          AT %IW20     : INT ;   (* Pressão do ar comprimido, MPa × 100 (55 = 0,55 MPa) *)

    (* ============ PROCESSO · Modbus TCP · CLP -> célula (o CLP escreve) ============ *)
    M1_EsteiraEntrada   AT %QX10.0   : BOOL;   (* Motor M1: esteira de entrada (traz a peça até o ponto de pega) *)
    M2_EsteiraSaida     AT %QX10.1   : BOOL;   (* Motor M2: esteira de saída (leva a peça depositada) *)
    H1_Verde            AT %QX10.2   : BOOL;   (* Sinaleiro verde da coluna luminosa *)
    H2_Amarelo          AT %QX10.3   : BOOL;   (* Sinaleiro amarelo da coluna luminosa *)
    H3_Vermelho         AT %QX10.4   : BOOL;   (* Sinaleiro vermelho da coluna luminosa *)
    Vel_M1              AT %QW6      : INT ;   (* Velocidade da esteira de entrada, % (20 a 100; 0 = 100 %) *)
    Vel_M2              AT %QW7      : INT ;   (* Velocidade da esteira de saída, % (20 a 100; 0 = 100 %) *)
END_VAR
