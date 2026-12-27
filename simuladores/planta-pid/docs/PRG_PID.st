// Planta piloto de controle PID (HUB de Simuladores) — programa exemplo em texto estruturado (CODESYS)
// Quatro malhas com um bloco PID escrito aqui mesmo (FB_PID_SIMPLES), para o aluno ver a conta inteira.
// Chame o PRG_PID numa tarefa cíclica de 100 ms. Estratégia deste exemplo: vazão pela válvula, pressão pelo inversor, temperatura pelo aquecedor.
// Para a cascata de nível, troque o SP do FIC pela saída do LIC (está comentado no fim).
// O CLP virtual do botão Demonstração roda este mesmo programa, com a cascata de nível ligada e as quatro malhas em automático.

FUNCTION_BLOCK FB_PID_SIMPLES
VAR_INPUT
    PV, SP : REAL;          // em unidade de engenharia
    LO, HI : REAL;          // faixa do transmissor (para trabalhar em %)
    KC : REAL := 1.0;       // ganho, %/%
    TI : REAL := 10.0;      // tempo integral, s (0 desliga)
    TD : REAL := 0.0;       // tempo derivativo, s (0 desliga)
    DT : REAL := 0.1;       // período da tarefa, s
    AUTO : BOOL;            // FALSE = manual (a saída segue MAN)
    MAN : REAL;             // saída em manual, 0 a 100 %
    DIRETA : BOOL;          // FALSE = ação reversa (PV sobe, saída desce)
END_VAR
VAR_OUTPUT
    MV : REAL;              // saída, 0 a 100 %
END_VAR
VAR
    e, p, i, d, pvp, spp, pvAnt, u : REAL;
END_VAR
pvp := 100.0 * (PV - LO) / (HI - LO);
spp := 100.0 * (SP - LO) / (HI - LO);
IF DIRETA THEN e := pvp - spp; ELSE e := spp - pvp; END_IF
p := KC * e;
IF NOT AUTO THEN
    MV := LIMIT(0.0, MAN, 100.0);
    i := MV - p;                      // a integral acompanha a saída: a volta ao automático é sem tranco
    d := 0.0;
ELSE
    IF TD > 0.0 THEN                  // derivada sobre a PV, com filtro Td/8
        IF DIRETA THEN u := KC * TD * (pvp - pvAnt) / DT; ELSE u := -KC * TD * (pvp - pvAnt) / DT; END_IF
        d := d + (u - d) * DT / (TD / 8.0 + DT);
    ELSE
        d := 0.0;
    END_IF
    u := p + i + d;
    IF TI > 0.0 AND NOT ((u >= 100.0 AND e > 0.0) OR (u <= 0.0 AND e < 0.0)) THEN
        i := i + KC * e * DT / TI;    // anti-windup: não integra com a saída saturada no sentido do erro
    END_IF
    MV := LIMIT(0.0, p + i + d, 100.0);
END_IF
pvAnt := pvp;
END_FUNCTION_BLOCK

PROGRAM PRG_PID
VAR
    FIC, PIC, LIC, TIC : FB_PID_SIMPLES;
    // comandos do operador (ligue numa IHM ou force pelo CODESYS)
    xLigarBomba : BOOL;
    xAutoFIC, xAutoPIC, xAutoLIC, xAutoTIC : BOOL;
    rSP_Vazao   : REAL := 10.0;   // L/min
    rSP_Pressao : REAL := 1.2;    // bar
    rSP_Nivel   : REAL := 40.0;   // cm
    rSP_Temp    : REAL := 40.0;   // °C
    rManValvula : REAL := 58.0;   // %
    rManBomba   : REAL := 85.0;   // %
    rManAquec   : REAL := 0.0;    // %
    rVazao, rPressao, rNivel, rTemp : REAL;
END_VAR
// 1. medições em unidade de engenharia
rVazao   := UINT_TO_REAL(GVL_SIM.FIT_01) / 100.0;
rPressao := UINT_TO_REAL(GVL_SIM.PT_01) / 1000.0;
rNivel   := UINT_TO_REAL(GVL_SIM.LT_01) / 10.0;
rTemp    := UINT_TO_REAL(GVL_SIM.TT_01) / 100.0;

// 2. FIC-01: vazão pela válvula FV-01
FIC(PV := rVazao, SP := rSP_Vazao, LO := 0.0, HI := 25.0, KC := 0.6, TI := 1.5, TD := 0.0, AUTO := xAutoFIC, MAN := rManValvula);
GVL_SIM.FY_01 := REAL_TO_UINT(FIC.MV * 100.0);

// 3. PIC-01: pressão pelo inversor (EtherNet/IP). Em manual, a bomba segue rManBomba.
PIC(PV := rPressao, SP := rSP_Pressao, LO := 0.0, HI := 4.0, KC := 0.8, TI := 0.6, TD := 0.0, AUTO := xAutoPIC, MAN := rManBomba);
GVL_SIM.CFW_REFERENCIA := REAL_TO_UINT(PIC.MV * 0.6 * 8192.0 / 60.0);     // 0 a 100 % = 0 a 60 Hz; 8192 = 60 Hz
IF xLigarBomba THEN GVL_SIM.CFW_CONTROLE := 16#0017; ELSE GVL_SIM.CFW_CONTROLE := 16#0016; END_IF   // Gira + Habilita + Horário + Remoto

// 4. TIC-01: temperatura pelo aquecedor (só com a chave do aquecedor ligada no painel do simulador)
TIC(PV := rTemp, SP := rSP_Temp, LO := 0.0, HI := 100.0, KC := 4.3, TI := 32.0, TD := 0.0, AUTO := xAutoTIC AND GVL_SIM.TSHH_01 = 0, MAN := rManAquec);
GVL_SIM.TY_01 := REAL_TO_UINT(TIC.MV * 100.0);

// 5. cascata de nível (opcional): o LIC-01 calcula o SP de vazão. Para usar, tire o comentário das duas linhas abaixo.
// LIC(PV := rNivel, SP := rSP_Nivel, LO := 0.0, HI := 80.0, KC := 6.0, TI := 120.0, TD := 0.0, AUTO := xAutoLIC, MAN := 100.0 * rSP_Vazao / 25.0);
// IF xAutoLIC THEN rSP_Vazao := LIC.MV * 25.0 / 100.0; END_IF
END_PROGRAM
