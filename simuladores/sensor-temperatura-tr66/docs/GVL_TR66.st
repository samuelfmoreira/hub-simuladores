(* GVL_TR66 — uma variável por sinal, sem vetores. Os nomes são os mesmos da aba Modbus do simulador.
   O PRG_Modbus_IO copia os %IW do "Modbus TCP Slave Device" para cá e leva os comandos de volta nos %QW.
   Os valores ficam como chegam pela rede (inteiros, com a escala indicada). O PRG_Forno converte para engenharia. *)
VAR_GLOBAL
    (* ===== o simulador escreve, o CLP lê ===== *)
    (* medições                              Modbus holding  CODESYS *)
    TT101_uA        : INT;                (* holding 0      %IW0     corrente do laço do TT-101 em µA: 4000 = 4 mA, 20000 = 20 mA.
                                                                     Falha do transmissor: 3600 ou 21600. Laço aberto: 0 *)
    TT101_PV        : INT;                (* holding 1      %IW1     PV digital do transmissor (HART) x 10, na unidade dele. -32768 = sensor em falha *)
    FT101           : INT;                (* holding 2      %IW2     vazão de carga, m³/h x 10 (800 = 80,0 m³/h) *)
    ZT101           : INT;                (* holding 3      %IW3     posição real da válvula de gás TV-101, % x 10 *)
    (* bits da palavra STATUS                holding 4      %IW4 *)
    P101_LIGADA     : BOOL;               (* bit 0   bomba de carga rodando *)
    BE101_CHAMA     : BOOL;               (* bit 1   chama detectada *)
    TRIP            : BOOL;               (* bit 2   forno desarmado: precisa de reset *)
    TT101_FALHA     : BOOL;               (* bit 3   corrente do TT-101 fora de 3,8 a 20,5 mA *)
    FSL101          : BOOL;               (* bit 4   vazão baixa na serpentina *)
    TSHH101         : BOOL;               (* bit 5   temperatura muito alta (termostato independente) *)
    PRONTO          : BOOL;               (* bit 6   permissivos de partida satisfeitos *)
    XV101_ABERTA    : BOOL;               (* bit 7   válvula de bloqueio do gás aberta *)
    TT100           : INT;                (* holding 5      %IW5     temperatura de entrada da carga, °C x 10 *)
    BMS_ESTADO      : INT;                (* holding 6      %IW6     0 parado, 1 purga, 2 ignição, 3 chama acesa, 4 trip *)
    TRIP_CAUSA      : INT;                (* holding 7      %IW7     0 nenhuma, 1 FSL (vazão), 2 TSHH (temperatura), 3 chama, 4 gás *)
    TT101_CABECOTE  : INT;                (* holding 8      %IW8     temperatura no cabeçote do TR66, °C x 10 (limite do transmissor: 850) *)
    BATIMENTO       : INT;                (* holding 9      %IW9     muda a cada ciclo; se parar de mudar, a comunicação caiu *)

    (* ===== o CLP escreve, o simulador lê ===== *)
    (* bits da palavra COMANDO               Modbus input    CODESYS
                                             input 0        %QW0 *)
    LIGA_P101       : BOOL;               (* bit 0   liga a bomba de carga *)
    LIGA_QUEIMADOR  : BOOL;               (* bit 1   pede o queimador (o BMS do forno faz a purga e a ignição) *)
    RESET_TRIP      : BOOL;               (* bit 2   rearma o forno na borda de subida, com o pedido de queimador retirado *)
    SIRENE          : BOOL;               (* bit 3   liga o alarme sonoro e visual do campo *)
    TV101_SP        : INT;                (* input 1        %QW1     abertura pedida para a válvula de gás, % x 10 (0 a 1000) *)
    TIC101_SP       : INT;                (* input 2        %QW2     setpoint de temperatura, °C x 10 (só aparece no gráfico do simulador) *)
END_VAR
