(* =====================================================================================
   PRG_Celula: programa de exemplo para a célula do Robô SCARA Omron i4L (use com a GVL_SIM).
   É a mesma lógica do "CLP virtual" do simulador (src/nucleo.js, clpDemo), escrita em ST.
   O robô roda o template padrão da Omron (rob.monitor na tarefa 5): quem manda no ciclo é o CLP.
   O CLP fala com o ROBÔ pela EtherNet/IP (soft signals) e com o PROCESSO pelo Modbus TCP (motores, sensores).
   Chame este programa numa tarefa cíclica de 20 ms.
   Atenção: este texto NÃO foi compilado num CODESYS de verdade; confira no seu projeto.
   ===================================================================================== *)
PROGRAM PRG_Celula
VAR
    xCiclo     : BOOL;      (* ciclo automático ligado (memória de S1/S2) *)
    xSaida     : BOOL;      (* esteira de saída pedida *)
    xFalhaProc : BOOL;      (* falha do processo: sem ar ou disjuntor-motor desarmado *)
    rtPlaceOk  : R_TRIG;    (* borda de subida do pulso "peça depositada" do robô *)
    tonVazia   : TON;       (* zona de depósito vazia há 2 s *)
END_VAR

(* 0. Falhas do processo (Modbus TCP) *)
xFalhaProc := NOT SP1_ArOk OR NOT Q1_M1_Ok OR NOT Q2_M2_Ok;

(* 1. Ciclo: S1 liga; S2 (NF), emergência (NF), porta aberta ou falha do processo desligam. Desligar tem prioridade. *)
IF S1_Start AND S0_Emerg_NF AND SQ1_PortaFechada AND NOT xFalhaProc THEN
    xCiclo := TRUE;
END_IF
IF NOT S2_Stop_NF OR NOT S0_Emerg_NF OR NOT SQ1_PortaFechada OR xFalhaProc THEN
    xCiclo := FALSE;
END_IF

(* 2. Esteira de saída: parte no pulso o.place.ok do robô (ou se sobrou peça na zona com o robô fora de ciclo)
      e anda até a zona esvaziar e mais 2 s. *)
rtPlaceOk(CLK := Robo_Out4_PlaceOk);
IF rtPlaceOk.Q OR (B2_ZonaPlace AND NOT Robo_Out3_CicloAuto) THEN
    xSaida := TRUE;
END_IF
tonVazia(IN := xSaida AND NOT B2_ZonaPlace, PT := T#2S);
IF tonVazia.Q THEN
    xSaida := FALSE;
END_IF
M2_EsteiraSaida := xSaida AND S0_Emerg_NF;

(* 3. Esteira de entrada: traz peça até o sensor B1 do ponto de pega. Velocidades dos inversores em % (0 = 100 %). *)
M1_EsteiraEntrada := xCiclo AND NOT B1_PecaNoPick;
Vel_M1 := 100;
Vel_M2 := 100;

(* 4. Sinais para o robô pela EtherNet/IP (soft signals 2033 a 2041, lidos pelo template com SIG). *)
Robo_EstopOk   := S0_Emerg_NF AND SQ1_PortaFechada;          (* 2033 i.estop.ok *)
Robo_CicloAuto := xCiclo;                                     (* 2034 i.ciclo.auto: parte máquina *)
Robo_PlaceOk   := NOT B2_ZonaPlace AND NOT M2_EsteiraSaida;   (* 2035 i.place.ok: pode depositar *)
Robo_PlaceFree := NOT M2_EsteiraSaida;                        (* 2036 i.place.free: esteira parada *)
Robo_HighSpeed := TRUE;                                       (* 2037 i.high.speed: FALSE = velocidade baixa *)
(* seletor de produto 1, 2, 3 -> "modelo" 1, 2, 4 do template (um bit por produto) *)
Robo_Setup0 := NOT Sel_Prod_b0 AND NOT Sel_Prod_b1;           (* 2039 *)
Robo_Setup1 := Sel_Prod_b0 AND NOT Sel_Prod_b1;               (* 2040 *)
Robo_Setup2 := Sel_Prod_b1;                                   (* 2041 *)

(* 5. Coluna luminosa (Modbus TCP) *)
H1_Verde    := xCiclo AND Robo_Out3_CicloAuto;
H2_Amarelo  := NOT xCiclo AND NOT xFalhaProc;
H3_Vermelho := NOT S0_Emerg_NF OR NOT Robo_Out2_SemFalhas OR xFalhaProc;
END_PROGRAM
