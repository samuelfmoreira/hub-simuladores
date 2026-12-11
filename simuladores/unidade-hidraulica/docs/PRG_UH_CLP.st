(* PRG_UH_CLP - exemplo para a seletora S7 em CLP (unidade hidráulica, HUB de simuladores)
   Nesta posição o CLP comanda direto pelas saídas 8 a 12 (Q1.0 a Q1.4) e os botões da porta são entradas dele.
   O CLP é o servidor Modbus TCP; a unidade hidráulica é o mestre e conecta nele.
   O programa faz o que a lógica de relés fazia: selo da bomba, intertravamento do cilindro, ciclo
   automático entre FC1 e FC2, descarga e ventilador, mais as proteções de nível e temperatura.
   Emergência S0 e relé térmico FT1 também cortam K1 por fios, no painel: aqui eles entram na
   permissão para o selo cair junto e a bomba não religar sozinha.
   Chame este programa na tarefa cíclica (20 a 100 ms). Exemplo didático, não testado em CLP real. *)
PROGRAM PRG_UH_CLP
VAR
    Permissao   : BOOL;   (* tudo certo para a bomba funcionar *)
    Bomba       : BOOL;   (* memória da bomba (selo) *)
    Pronto      : BOOL;   (* bomba ligada e contator confirmado *)
    Avanca      : BOOL;   (* memória do avanço *)
    Recua       : BOOL;   (* memória do recuo *)
    Pressao_bar : REAL;   (* medidas convertidas para a unidade de engenharia *)
    Posicao_mm  : REAL;
    Temp_C      : REAL;
    Corrente_A  : REAL;
    Ciclos      : UDINT;  (* avanços completos *)
    bordaFC2    : R_TRIG;
END_VAR

(* 1. Permissão: proteções e seletora na posição CLP *)
Permissao := GVL_UH.S0_EMERG_OK AND GVL_UH.FT1_OK AND GVL_UH.LS1_NIVEL_OK
         AND GVL_UH.TS2_TEMP_OK AND GVL_UH.Q1_OK AND GVL_UH.S7_CLP;

(* 2. Bomba: S2 liga, S1 desliga. S1 é contato NF: em 1 o botão está solto *)
Bomba := (GVL_UH.S2_LIGA OR Bomba) AND GVL_UH.S1_DESLIGA_NF AND Permissao;
GVL_UH.Q_K1_BOMBA := Bomba;
Pronto := Bomba AND GVL_UH.K1_BOMBA;

(* 3. Cilindro *)
IF NOT Pronto THEN
    Avanca := FALSE;
    Recua := FALSE;
ELSIF GVL_UH.S5_AUTO THEN
    (* automático: vai até FC2, volta até FC1 e repete *)
    IF GVL_UH.FC2_AVANCADO THEN
        Avanca := FALSE;
        Recua := TRUE;
    ELSIF GVL_UH.FC1_RECUADO THEN
        Recua := FALSE;
        Avanca := TRUE;
    ELSIF NOT Avanca AND NOT Recua THEN
        Recua := TRUE;                       (* parado no meio do curso: recua primeiro *)
    END_IF
ELSE
    (* manual: anda enquanto o botão estiver apertado *)
    Avanca := GVL_UH.S3_AVANCA AND NOT GVL_UH.S4_RECUA;
    Recua := GVL_UH.S4_RECUA AND NOT GVL_UH.S3_AVANCA;
END_IF

(* intertravamento: nunca os dois solenoides juntos *)
GVL_UH.Q_Y2_AVANCA := Avanca AND NOT Recua;
GVL_UH.Q_Y1_RECUA := Recua AND NOT Avanca;

(* 4. Descarga da bomba e ventilador do resfriador *)
GVL_UH.Q_Y3_DESCARGA := GVL_UH.S6_DESCARGA;
GVL_UH.Q_K2_VENTILADOR := GVL_UH.TS1_VENTILAR;

(* 5. Medidas: inteiro com escala -> unidade de engenharia *)
Pressao_bar := UINT_TO_REAL(GVL_UH.PRESSAO_P) / 10.0;
Posicao_mm := UINT_TO_REAL(GVL_UH.POSICAO_HASTE);
Temp_C := UINT_TO_REAL(GVL_UH.TEMP_OLEO) / 10.0;
Corrente_A := UINT_TO_REAL(GVL_UH.CORRENTE_MOTOR) / 10.0;

(* 6. Contador de ciclos *)
bordaFC2(CLK := GVL_UH.FC2_AVANCADO);
IF bordaFC2.Q THEN
    Ciclos := Ciclos + 1;
END_IF
END_PROGRAM
