(* PRG_ROBO: sequência de comando do YRC1000 em modo REMOTE. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada pela rede em tools/teste-rede.js.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda.
   No pendant: chave em REMOTE e o job MASTER registrado como job mestre (já vem assim de fábrica no simulador). *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 apaga alarmes, 2 liga o servo, 3 chama o job mestre, 4 espera o pedido e parte, 5 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já atendeu este pedido de partida *)
    Retomar : BOOL;         (* o job parou em HOLD no meio: ao soltar, continuar *)
END_VAR

Ext_Hold      := Cmd_Parar;               (* nível: 1 = robô em HOLD *)
Proibir_Solda := Cmd_Sem_Arco;
Num_Job       := Num_Programa;            (* o job mestre lê este número em IG#(3) *)

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Ext_Servo_On := FALSE; Ext_Start := FALSE; Alarm_Reset := FALSE; Call_Master_Job := FALSE;

IF NOT Remote_Sel THEN
    Passo := 0;                           (* o CLP só comanda com a chave do pendant em REMOTE *)
END_IF

CASE Passo OF
0:  IF Remote_Sel THEN Passo := 1; END_IF
1:  IF NOT Alarm_Occur THEN Passo := 2; ELSE Alarm_Reset := Pisca; END_IF            (* apaga alarmes e erros *)
2:  IF Alarm_Occur THEN Passo := 1;
    ELSIF Servo_On THEN Passo := 3; ELSE Ext_Servo_On := Pisca; END_IF                (* liga a potência dos servos *)
3:  IF NOT Servo_On THEN Passo := 1;
    ELSIF Top_Master_Job THEN Passo := 4; ELSE Call_Master_Job := Pisca; END_IF       (* volta ao início do job mestre *)
4:  Retomar := FALSE;
    IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;
    ELSIF Running THEN Passo := 5;
    ELSIF Cmd_Partir AND NOT Feito AND NOT Cmd_Parar THEN Ext_Start := Pisca; END_IF  (* partida *)
5:  IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;                                   (* emergência, porta, colisão, falha de arco: recomeça *)
    ELSIF Hold_Status THEN Retomar := TRUE;                                           (* parado em HOLD: espera soltar *)
    ELSIF Running THEN Retomar := FALSE;
    ELSIF Retomar THEN Ext_Start := Pisca;                                            (* soltou o HOLD: continua de onde parou *)
    ELSIF Tempo.ET > T#500MS THEN Feito := TRUE; Passo := 3; END_IF                   (* o job terminou *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                                         (* novo pedido = nova borda de Cmd_Partir *)
