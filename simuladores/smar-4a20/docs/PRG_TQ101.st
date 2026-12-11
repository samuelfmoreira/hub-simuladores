(* ======================================================================
   PRG_TQ101 — programa de referencia (ST) para o skid TQ-101
   E a mesma logica do "CLP virtual" do simulador (src/clp-logica.js).
   Chame em uma tarefa ciclica de 100 ms. Formato da analogica: uA.
   Exemplo nao compilado: confira nomes e tipos no seu projeto.
   ====================================================================== *)
PROGRAM PRG_TQ101
VAR
    rT        : REAL := 0.1;      (* tempo de ciclo em s *)
    xRun      : BOOL;
    mA_L, mA_F, mA_T : REAL;
    rNivel    : REAL;             (* %    *)
    rVazao    : REAL;             (* m3/h *)
    rTemp     : REAL;             (* C    *)
    xFalhaL, xFalhaF, xFalhaT : BOOL;
    rSpNivel  : REAL := 60.0;     (* %  *)
    rSpTemp   : REAL := 55.0;     (* C  *)
    rErro, rP : REAL;
    rIntL, rIntT : REAL;          (* parcelas integrais *)
    rLV, rTV  : REAL;             (* saidas 0..100 % *)
END_VAR

(* ---- partida / parada ---- *)
IF GVL_SIM.BT_LIGA AND NOT GVL_SIM.EMERGENCIA THEN xRun := TRUE; END_IF
IF GVL_SIM.BT_DESLIGA OR GVL_SIM.EMERGENCIA THEN xRun := FALSE; END_IF

(* ---- 4-20 mA -> engenharia ---- *)
mA_L := WORD_TO_REAL(GVL_SIM.wLIT101) / 1000.0;
mA_F := WORD_TO_REAL(GVL_SIM.wFIT102) / 1000.0;
mA_T := WORD_TO_REAL(GVL_SIM.wTIT103) / 1000.0;
rNivel := (LIMIT(4.0, mA_L, 20.0) - 4.0) / 16.0 * 100.0;
rVazao := (LIMIT(4.0, mA_F, 20.0) - 4.0) / 16.0 * 20.0;
rTemp  := (LIMIT(4.0, mA_T, 20.0) - 4.0) / 16.0 * 100.0;

(* ---- NAMUR NE43: corrente de falha ---- *)
xFalhaL := (mA_L <= 3.65) OR (mA_L >= 20.95);
xFalhaF := (mA_F <= 3.65) OR (mA_F >= 20.95);
xFalhaT := (mA_T <= 3.65) OR (mA_T >= 20.95);

(* ---- PI de nivel -> LV-104 (Kp = 4, Ti = 40 s) ---- *)
IF xRun AND NOT xFalhaL AND NOT GVL_SIM.LSHH_101 THEN
    rErro := rSpNivel - rNivel;
    rP    := 4.0 * rErro;
    rIntL := LIMIT(-rP, rIntL + 4.0 * rErro * rT / 40.0, 100.0 - rP);   (* anti-windup *)
    rLV   := LIMIT(0.0, rP + rIntL, 100.0);
ELSE
    rIntL := 0.0; rLV := 0.0;
END_IF

(* ---- PI de temperatura -> TV-105 (Kp = 6, Ti = 90 s) ---- *)
IF xRun AND NOT xFalhaT AND NOT GVL_SIM.LSLL_101 THEN
    rErro := rSpTemp - rTemp;
    rP    := 6.0 * rErro;
    rIntT := LIMIT(-rP, rIntT + 6.0 * rErro * rT / 90.0, 100.0 - rP);
    rTV   := LIMIT(0.0, rP + rIntT, 100.0);
ELSE
    rIntT := 0.0; rTV := 0.0;
END_IF

(* ---- 0..100 % -> 4000..20000 uA ---- *)
GVL_SIM.wFY104 := REAL_TO_WORD(4000.0 + rLV * 160.0);
GVL_SIM.wFY105 := REAL_TO_WORD(4000.0 + rTV * 160.0);

(* ---- discretas ---- *)
GVL_SIM.BOMBA_B101    := xRun AND NOT xFalhaL AND (rNivel > 15.0) AND NOT GVL_SIM.LSLL_101;
GVL_SIM.AGITADOR_M101 := xRun AND NOT xFalhaL AND (rNivel > 20.0);
GVL_SIM.LAMP_OPERACAO := xRun;
GVL_SIM.LAMP_ALARME   := GVL_SIM.EMERGENCIA OR xFalhaL OR xFalhaT OR xFalhaF OR GVL_SIM.LSHH_101 OR (xRun AND GVL_SIM.LSLL_101);
GVL_SIM.SIRENE        := GVL_SIM.LSHH_101 OR xFalhaL OR xFalhaT;
END_PROGRAM
