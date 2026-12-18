(* =====================================================================================
   PRG_AMR — programa de exemplo para o simulador KUKA KMP 600P com KUKA.AMR Fleet
   CODESYS, Structured Text. Chame este programa numa tarefa cíclica de 20 ms (MainTask).
   Usa as variáveis da GVL_SIM (arquivo GVL_SIM.st). É o mesmo programa do "CLP de demonstração" do simulador.

   A ideia que se repete quatro vezes (porta, linha, injetora, célula):
       o Fleet PEDE      (AMR_Pede...  = 1: o AMR está parado no nó de espera e quer entrar)
       o CLP PREPARA     (abre a porta, destrava o rack, para a esteira, põe o robô em casa e ativa o muting)
       o CLP LIBERA      (Libera...    = 1: só agora o AMR anda)
       o pedido CAI      (AMR_Pede...  = 0: o AMR já saiu da zona; o CLP volta a estação ao normal)
   ===================================================================================== *)
PROGRAM PRG_AMR
VAR
    Sistema       : BOOL;          (* selo "sistema ligado" *)
    DadosOk       : BOOL;          (* os dados do simulador já chegaram (o contato NF do S2 veio em 1) *)
    ComFalha      : BOOL;          (* o heartbeat do Fleet parou por 3 s *)
    hbFleetAnt    : UINT;
    tonHbFleet    : TON;
    tonHbClp      : TON;
    tonPisca      : TON;
    PiscaBit      : BOOL;

    (* chamadas pendentes (uma memória por estação) *)
    ChamLinha     : BOOL;
    ChamInj       : BOOL;
    ChamCel       : BOOL;
    rB1, rNivelBaixo, rPedeLinha : R_TRIG;
    rB2, rRackCheio,  rPedeInj   : R_TRIG;
    rB3, rRackVazio,  rPedeCel   : R_TRIG;

    (* porta *)
    Abre, Fecha   : BOOL;
    tonFecha      : TON;
    (* linha *)
    Trava         : BOOL;
    tonLibLinha   : TON;
    (* injetora *)
    HabInj        : BOOL;
    tonLibInj     : TON;
    (* célula *)
    HabRobo       : BOOL;
    Muting        : BOOL;
    tonLibCel     : TON;
    (* sinalização *)
    Falha         : BOOL;
    BateriaBaixa  : BOOL;
    rFalha        : R_TRIG;
    tpSirene      : TP;
END_VAR

(* ------------------------------------------------------------------ 0. Sistema ligado e comunicação *)
(* Selo clássico: S1 liga; S2 (NF) e a emergência S0 (NF) derrubam. *)
Sistema := (S1_Liga OR Sistema) AND S2_Desliga_NF AND S0_Emerg_NF;

(* Vigia do Fleet: HB_Fleet soma 1 por segundo. Se ficar 3 s sem mudar, a comunicação caiu. *)
tonHbFleet(IN := (HB_Fleet = hbFleetAnt), PT := T#3S);
hbFleetAnt := HB_Fleet;
ComFalha := tonHbFleet.Q;

(* Heartbeat do CLP: soma 1 a cada 0,5 s. O Fleet usa para saber que o CLP está em RUN. *)
tonHbClp(IN := NOT tonHbClp.Q, PT := T#500MS);
IF tonHbClp.Q THEN
    HB_CLP := HB_CLP + 1;
    IF HB_CLP > 32000 THEN HB_CLP := 0; END_IF
END_IF

(* Pisca de 1 Hz para a sinalização *)
tonPisca(IN := NOT tonPisca.Q, PT := T#500MS);
IF tonPisca.Q THEN PiscaBit := NOT PiscaBit; END_IF

(* ------------------------------------------------------------------ 1. Porta automática *)
(* Abre enquanto o AMR pede; fecha 2 s depois que o pedido cai E a fotocélula está livre. *)
Abre := Sistema AND AMR_PedePorta AND NOT PT_FC_Aberta;
tonFecha(IN := NOT AMR_PedePorta AND PT_Fotocelula_OK, PT := T#2S);
Fecha := Sistema AND tonFecha.Q AND NOT PT_FC_Fechada AND NOT Abre;      (* nunca os dois contatores juntos *)
PT_Abre  := Abre;
PT_Fecha := Fecha;
Libera_Porta := Sistema AND AMR_PedePorta AND PT_FC_Aberta;              (* só libera com a porta TODA aberta *)
PT_Sinal := Abre OR Fecha OR AMR_PedePorta;

(* ------------------------------------------------------------------ 2. Linha de montagem (workflow W01) *)
rB1(CLK := B1_Chama_Linha);
rNivelBaixo(CLK := LM_NivelBaixo);
rPedeLinha(CLK := AMR_PedeLinha);
(* A chamada fica MEMORIZADA até o AMR chegar. Um pulso de um ciclo (20 ms) o Fleet não veria: ele lê a cada 200 ms. *)
IF (rB1.Q OR rNivelBaixo.Q) AND Sistema THEN ChamLinha := TRUE; END_IF
IF rPedeLinha.Q THEN ChamLinha := FALSE; END_IF
Chama_Linha      := ChamLinha;
L1_Chamada_Linha := ChamLinha;

Trava := LM_RackPresente AND NOT AMR_PedeLinha;          (* rack travado em produção, destravado para a troca *)
LM_Trava := Trava;
tonLibLinha(IN := Sistema AND AMR_PedeLinha AND NOT Trava, PT := T#1S);   (* 1 s para a trava abrir *)
Libera_Linha := tonLibLinha.Q;
LM_EsteiraLiga := Sistema AND LM_RackPresente AND (LM_Nivel > 0) AND NOT AMR_PedeLinha;   (* sem kit, a linha para *)

(* ------------------------------------------------------------------ 3. Injetora (workflow W02) *)
rB2(CLK := B2_Chama_Injetora);
rRackCheio(CLK := INJ_RackCheio);
rPedeInj(CLK := AMR_PedeInjetora);
IF (rB2.Q OR rRackCheio.Q) AND Sistema THEN ChamInj := TRUE; END_IF
IF rPedeInj.Q THEN ChamInj := FALSE; END_IF
Chama_Injetora      := ChamInj;
L2_Chamada_Injetora := ChamInj;

HabInj := Sistema AND INJ_RackPresente AND NOT INJ_RackCheio AND NOT AMR_PedeInjetora;
INJ_Habilita := HabInj;
(* A última peça leva 3 s com o robô de extração e 2 s na esteira de saída: espere 6 s com a injetora parada antes de liberar. *)
tonLibInj(IN := Sistema AND AMR_PedeInjetora AND NOT HabInj, PT := T#6S);
Libera_Injetora := tonLibInj.Q;

(* ------------------------------------------------------------------ 4. Célula robotizada (workflow W03) *)
rB3(CLK := B3_Chama_Celula);
rRackVazio(CLK := CEL_RackVazio);
rPedeCel(CLK := AMR_PedeCelula);
IF (rB3.Q OR rRackVazio.Q) AND Sistema THEN ChamCel := TRUE; END_IF
IF rPedeCel.Q THEN ChamCel := FALSE; END_IF
Chama_Celula      := ChamCel;
L3_Chamada_Celula := ChamCel;

(* O robô não trabalha com o AMR pedindo ou dentro da célula. *)
HabRobo := Sistema AND CEL_RackPresente AND NOT CEL_RackVazio AND NOT AMR_PedeCelula AND CEL_Cortina_OK;
CEL_RoboHabilita := HabRobo;
(* Muting só com o robô parado em casa. A liberação vem 0,5 s depois do muting. *)
Muting := Sistema AND AMR_PedeCelula AND CEL_RoboEmCasa AND NOT HabRobo;
CEL_Muting := Muting;
tonLibCel(IN := Muting, PT := T#500MS);
Libera_Celula := tonLibCel.Q;

(* ------------------------------------------------------------------ 5. Frota e sinalização *)
DadosOk := DadosOk OR S2_Desliga_NF;
Frota_Pausa := DadosOk AND NOT S0_Emerg_NF;              (* emergência geral: o Fleet para o AMR onde estiver *)

Falha := DadosOk AND (AMR_Falha OR NOT S0_Emerg_NF OR ComFalha OR NOT CEL_Cortina_OK);
BateriaBaixa := AMR_Bateria < 2500;                      (* 25,00 % *)
H1_Verde    := Sistema;
H2_Amarela  := ChamLinha OR ChamInj OR ChamCel OR (BateriaBaixa AND PiscaBit);
H3_Vermelha := Falha;
rFalha(CLK := Falha);
tpSirene(IN := rFalha.Q, PT := T#3S);
H4_Sirene := tpSirene.Q;
END_PROGRAM
