(* PRG_ROBO: sequência do Automático Externo da KUKA. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada contra o núcleo.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda. *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 acionamentos, 2 mensagens, 3 partida do CELL, 4 espera pedido, 5 numero valido, 6 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já mandou este pedido de partida *)
END_VAR

(* liberações permanentes: sem elas o robô não se move *)
Mov_Enable := NOT Cmd_Parar;
Drives_Off := TRUE;                       (* ativo em nível baixo: TRUE = acionamentos permitidos *)
Pgno       := Num_Programa;

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Drives_On := FALSE; Conf_Mess := FALSE; Ext_Start := FALSE; Pgno_Valid := FALSE;

IF NOT Modo_Ext THEN
    Passo := 0;                           (* o CLP só comanda com o robô em AUT EXT *)
END_IF

CASE Passo OF
0:  IF Modo_Ext THEN Passo := 1; END_IF
1:  IF Peri_Rdy THEN Passo := 2; ELSE Drives_On := Pisca; END_IF            (* liga os acionamentos *)
2:  IF NOT Stopmess THEN Passo := 3; ELSE Conf_Mess := Pisca; END_IF        (* confirma as mensagens *)
3:  IF Pro_Act THEN Passo := 4; ELSE Ext_Start := Pisca; END_IF             (* parte o CELL *)
4:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;
    ELSIF Pgno_Req AND Cmd_Partir AND NOT Feito AND Tempo.ET > T#300MS THEN Passo := 5; END_IF
5:  Pgno_Valid := TRUE;                                                     (* o número em Pgno vale *)
    IF Appl_Run OR Tempo.ET > T#1S THEN Feito := TRUE; Passo := 6; END_IF
6:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;                            (* emergência, porta, colisão: recomeça *)
    ELSIF NOT Appl_Run AND Pgno_Req THEN Passo := 4;                        (* programa terminou *)
    ELSIF NOT Appl_Run AND Tempo.ET > T#500MS THEN Ext_Start := Pisca; END_IF  (* parou no meio: continua *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                               (* novo pedido = nova borda de Cmd_Partir *)
