(* PRG_Celula - automação da célula com o SZ-V32N (chame na MainTask, ciclo de 20 ms)
   A segurança é por fios (OSSD -> K1/K2). Este programa só faz: partida/parada do ciclo, torre luminosa,
   lâmpada do reset, velocidade reduzida na zona de aviso e leitura de distâncias de 4 feixes. *)
PROGRAM PRG_Celula
VAR
    rtPartida       : R_TRIG;          (* partida pela borda de subida: segurar o botão não repete *)
    xCiclo          : BOOL;            (* memória "célula em ciclo" *)
    tPisca          : TON;             (* base de tempo para piscar (0,5 s) *)
    xPisca          : BOOL;
    tBip            : TP;              (* bip curto ao entrar na zona de aviso *)
    ftAvisoLivre    : F_TRIG;
    tPedido         : TON;             (* troca o número do conjunto a cada 300 ms *)
    xRespostaOk     : BOOL;
    rDistFrente_m   : REAL;            (* feixe 476 (90°) em metros *)
    rDistDireita_m  : REAL;            (* feixe 26 (0°) *)
    rDistEsquerda_m : REAL;            (* feixe 926 (180°) *)
    rDist55_m       : REAL;            (* feixe 301 (55°) *)
    sErro           : STRING(8);       (* código do erro como no display, ex. '0410' *)
    wCod            : WORD;
    iNib            : INT;
    k               : INT;
END_VAR

(* 1. Base de tempo para piscar *)
tPisca(IN := NOT tPisca.Q, PT := T#500MS);
IF tPisca.Q THEN xPisca := NOT xPisca; END_IF

(* 2. Partida e parada do ciclo do robô *)
rtPartida(CLK := S1_Partida);
IF rtPartida.Q AND KM_Potencia AND S2_Parada_NF AND S0_Emergencia_NF THEN
    xCiclo := TRUE;
END_IF
(* qualquer perda de potência (OSSD OFF -> K1/K2 abrem), parada ou emergência desfaz a memória:
   depois de uma detecção o operador precisa dar RESET no SZ-V e PARTIDA de novo *)
IF NOT KM_Potencia OR NOT S2_Parada_NF OR NOT S0_Emergencia_NF THEN
    xCiclo := FALSE;
END_IF
Robo_Habilita := xCiclo;

(* 3. Velocidade reduzida: alguém na zona de aviso (bit = 0 significa detectando) *)
Robo_VelReduzida := NOT SZV_AvisoA_Livre;

(* 4. Torre luminosa e buzzer *)
Torre_Verde    := Robo_EmCiclo;
Torre_Amarela  := NOT SZV_AvisoA_Livre;
Torre_Vermelha := NOT SZV_OSSD12 OR (SZV_ErroAlerta AND xPisca);
ftAvisoLivre(CLK := SZV_AvisoA_Livre);                 (* borda de descida = entrou na zona de aviso *)
tBip(IN := ftAvisoLivre.Q AND Robo_EmCiclo, PT := T#300MS);
Buzzer := tBip.Q;

(* 5. Lâmpada do reset: pisca quando o SZ-V está em "Interlock Reset Ready", acesa no interlock *)
IF SZV_ResetReady THEN
    Lampada_Reset := xPisca;
ELSE
    Lampada_Reset := SZV_Interlock;
END_IF

(* 6. Distâncias de 4 feixes (Measurement data): pede, espera o eco do conjunto e só então usa *)
SZV_Feixe01 := 476; SZV_Feixe02 := 26; SZV_Feixe03 := 926; SZV_Feixe04 := 301;
tPedido(IN := NOT tPedido.Q, PT := T#300MS);
IF tPedido.Q THEN
    SZV_ConjuntoPedido := SZV_ConjuntoPedido + 1;
    IF SZV_ConjuntoPedido = 0 THEN SZV_ConjuntoPedido := 1; END_IF
END_IF
xRespostaOk := SZV_DadoValido AND (SZV_ConjuntoLido = SZV_ConjuntoPedido);
IF xRespostaOk THEN
    rDistFrente_m   := UINT_TO_REAL(SZV_Dist01) / 1000.0;
    rDistDireita_m  := UINT_TO_REAL(SZV_Dist02) / 1000.0;
    rDistEsquerda_m := UINT_TO_REAL(SZV_Dist03) / 1000.0;
    rDist55_m       := UINT_TO_REAL(SZV_Dist04) / 1000.0;
END_IF

(* 7. Código do erro como aparece no display (hexadecimal com 4 dígitos, ex. 16#0410 -> '0410') *)
sErro := '';
IF SZV_CodigoErro <> 0 THEN
    wCod := UINT_TO_WORD(SZV_CodigoErro);
    FOR k := 3 TO 0 BY -1 DO
        iNib := WORD_TO_INT(SHR(wCod, k * 4) AND 16#000F);
        sErro := CONCAT(sErro, MID('0123456789ABCDEF', 1, iNib + 1));
    END_FOR
END_IF
