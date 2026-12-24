// PRG_EXEMPLO — controle de vazão FIC-101 (PI) para o simulador da válvula de controle
// Chame este programa em uma tarefa cíclica de 100 ms.
PROGRAM PRG_EXEMPLO
VAR
    SP      : REAL := 3.0;     // set point de vazão, m³/h
    PV      : REAL;            // vazão medida, m³/h
    MV      : REAL;            // saída do controlador, 0..100 %
    Erro    : REAL;
    Integral: REAL;
    KC      : REAL := 5.0;     // ganho, % por m³/h
    TI      : REAL := 0.6;     // tempo integral, s
    TS      : REAL := 0.1;     // tempo de ciclo da tarefa, s
    Auto    : BOOL := TRUE;
    MVman   : REAL := 0.0;     // saída em manual, %
    Liga    : BOOL := TRUE;    // comando da bomba
END_VAR

PV := UINT_TO_REAL(GVL_SIM.FT_101) / 100.0;

IF Auto AND GVL_SIM.CHAVE_REMOTO = 1 THEN
    Erro := SP - PV;                                   // ação reversa: vazão baixa, saída sobe
    IF (MV < 100.0 OR Erro < 0.0) AND (MV > 0.0 OR Erro > 0.0) THEN
        Integral := Integral + KC * Erro * TS / TI;    // integra só fora da saturação (anti-windup)
    END_IF
    Integral := LIMIT(0.0, Integral, 100.0);
    MV := LIMIT(0.0, KC * Erro + Integral, 100.0);
ELSE
    MV := MVman;
    Integral := MV;                                    // transferência sem tranco de manual para automático
END_IF

GVL_SIM.FY_101 := REAL_TO_UINT(MV * 100.0);            // 0..10000 = 4..20 mA no posicionador
GVL_SIM.CMD_BOMBA := BOOL_TO_UINT(Liga);
END_PROGRAM
