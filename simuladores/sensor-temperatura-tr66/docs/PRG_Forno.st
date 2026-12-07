(* PRG_Forno — solução de referência: escala do TT-101, falha do transmissor, sequência de partida e controle PI
   da temperatura de saída do forno H-101. Usa só as variáveis nomeadas da GVL_TR66.
   Chame depois do PRG_Modbus_IO, na MainTask (cíclica, 20 ms). É a mesma lógica do CLP virtual do "Ajuste rápido".
   Para operar: no online, escreva TRUE em xLigar (ou ligue a um botão da sua IHM). Reset do trip: pulso em xReset. *)
PROGRAM PRG_Forno
VAR
    (* comandos do operador *)
    xLigar      : BOOL;              (* liga o forno: bomba e, com vazão, o queimador *)
    xAuto       : BOOL := TRUE;      (* TRUE = PI em automático; FALSE = saída manual *)
    xReset      : BOOL;              (* rearma o forno depois de um trip *)
    rSP         : REAL := 340.0;     (* setpoint, °C *)
    rManual     : REAL := 20.0;      (* saída em manual, % *)
    (* ajustes *)
    rLRV        : REAL := 0.0;       (* °C em 4 mA: tem de ser igual ao início da faixa do transmissor *)
    rURV        : REAL := 400.0;     (* °C em 20 mA: tem de ser igual ao fim da faixa do transmissor *)
    rKc         : REAL := 0.25;      (* ganho, %/°C *)
    rTi         : REAL := 70.0;      (* tempo integral, s *)
    rRampa      : REAL := 1.0;       (* rampa de aquecimento do setpoint, °C/s *)
    (* resultados *)
    rPV         : REAL;              (* temperatura calculada da corrente, °C *)
    rVazao      : REAL;              (* m³/h *)
    rSPef       : REAL;              (* setpoint efetivo: o que o PI está seguindo agora *)
    rSaida      : REAL;              (* saída do PI, % *)
    rIntegral   : REAL := 8.0;
    rErro       : REAL;
    rPasso      : REAL;
    xFalhaTT    : BOOL;              (* corrente fora de 3,8 a 20,5 mA *)
    xEmControle : BOOL;
    xAlarme     : BOOL;
END_VAR
VAR CONSTANT
    T_CICLO     : REAL := 0.02;      (* s: o mesmo intervalo da MainTask *)
END_VAR

(* 1. escala: 4...20 mA (4000...20000 µA) para °C *)
rPV    := rLRV + (INT_TO_REAL(GVL_TR66.TT101_uA) - 4000.0) / 16000.0 * (rURV - rLRV);
rVazao := INT_TO_REAL(GVL_TR66.FT101) / 10.0;

(* 2. falha do transmissor: sinal de falha (3,6 ou 21,6 mA) ou laço aberto (0 mA) *)
xFalhaTT := GVL_TR66.TT101_uA < 3700 OR GVL_TR66.TT101_uA > 20600;

(* 3. sequência: a bomba parte primeiro; o queimador só é pedido com vazão, sem falha do TT-101 e sem trip *)
GVL_TR66.LIGA_P101      := xLigar;
GVL_TR66.LIGA_QUEIMADOR := xLigar AND NOT xFalhaTT AND NOT GVL_TR66.TRIP AND rVazao >= 30.0;
GVL_TR66.RESET_TRIP     := xReset;

(* 4. controle PI, só com chama acesa (BMS_ESTADO = 3) *)
IF GVL_TR66.LIGA_QUEIMADOR AND GVL_TR66.BMS_ESTADO = 3 THEN
    (* rampa: o setpoint efetivo parte da temperatura atual e sobe devagar. Sem isso o PI abre toda a válvula
       na partida e, como o poço termométrico atrasa a leitura, o forno passa do ponto antes de o CLP ver *)
    IF NOT xEmControle THEN
        rSPef := MIN(rPV, rSP);
        xEmControle := TRUE;
    END_IF
    rPasso := rRampa * T_CICLO;
    rSPef  := rSPef + LIMIT(-rPasso, rSP - rSPef, rPasso);
    IF xAuto THEN
        rErro := rSPef - rPV;
        (* anti-windup: só integra se a saída não estiver saturada no mesmo sentido *)
        IF (rSaida < 100.0 OR rErro < 0.0) AND (rSaida > 0.0 OR rErro > 0.0) THEN
            rIntegral := rIntegral + rKc * rErro / rTi * T_CICLO;
        END_IF
        rIntegral := LIMIT(0.0, rIntegral, 100.0);
        rSaida    := LIMIT(0.0, rKc * rErro + rIntegral, 100.0);
    ELSE
        rSaida    := LIMIT(0.0, rManual, 100.0);
        rIntegral := rSaida;             (* transferência suave de manual para automático *)
        rSPef     := rPV;
    END_IF
ELSE
    xEmControle := FALSE;
    rSPef       := 0.0;
    rSaida      := 0.0;
    rIntegral   := 8.0;                  (* parte perto do fogo mínimo *)
END_IF

(* 5. alarmes: falha do transmissor, trip ou temperatura alta *)
xAlarme := xLigar AND (xFalhaTT OR GVL_TR66.TRIP OR (NOT xFalhaTT AND rPV > rSP + 25.0));
GVL_TR66.SIRENE := xAlarme;

(* 6. saídas para o simulador *)
GVL_TR66.TV101_SP  := REAL_TO_INT(rSaida * 10.0);
GVL_TR66.TIC101_SP := REAL_TO_INT(rSPef * 10.0);
