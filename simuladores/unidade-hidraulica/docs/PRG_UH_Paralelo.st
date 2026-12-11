(* PRG_UH_Paralelo - exemplo para a seletora S7 em PARALELO (unidade hidráulica, HUB de simuladores)
   Nesta posição o CLP dá os mesmos comandos dos botões da porta (saídas 0 a 5, Q0.0 a Q0.5) e a lógica de relés do
   painel continua valendo: K1 faz o selo, KA e KR se intertravam e as proteções cortam a bomba.
   Ligue as variáveis Cmd_... a botões de uma visualização do CODESYS ou force os valores online.
   Chame este programa na tarefa cíclica. Exemplo didático, não testado em CLP real. *)
PROGRAM PRG_UH_Paralelo
VAR
    Cmd_Liga     : BOOL;   (* botão da visualização: liga a bomba *)
    Cmd_Desliga  : BOOL;   (* botão da visualização: desliga a bomba *)
    Cmd_Avanca   : BOOL;   (* avança enquanto apertado *)
    Cmd_Recua    : BOOL;   (* recua enquanto apertado *)
    Cmd_Auto     : BOOL;   (* chave: ciclo automático *)
    Cmd_Descarga : BOOL;   (* chave: descarga da bomba *)
    pulsoLiga    : TP;     (* o painel só precisa de um pulso: K1 faz o selo *)
    pulsoDesliga : TP;
    BombaLigada  : BOOL;   (* retornos para a visualização *)
    Pressao_bar  : REAL;
END_VAR

pulsoLiga(IN := Cmd_Liga, PT := T#300MS);
pulsoDesliga(IN := Cmd_Desliga, PT := T#300MS);

GVL_UH.CMD_LIGA := pulsoLiga.Q AND GVL_UH.S7_PARALELO;
GVL_UH.CMD_DESLIGA := pulsoDesliga.Q;
GVL_UH.CMD_AVANCA := Cmd_Avanca AND NOT Cmd_Recua;
GVL_UH.CMD_RECUA := Cmd_Recua AND NOT Cmd_Avanca;
GVL_UH.CMD_AUTO := Cmd_Auto;
GVL_UH.CMD_DESCARGA := Cmd_Descarga;

BombaLigada := GVL_UH.K1_BOMBA;
Pressao_bar := UINT_TO_REAL(GVL_UH.PRESSAO_P) / 10.0;
END_PROGRAM
