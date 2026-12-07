(* PRG_Modbus_IO — copia cada endereço do "Modbus TCP Slave Device" para a variável de mesmo nome da GVL_TR66, e de volta.
   Uma linha por sinal, na ordem da aba Modbus do simulador. Chame no início da MainTask, antes do seu programa.
   Se o CODESYS mapear o dispositivo a partir de outro endereço (por exemplo %IW100), some esse início a todos os
   %IW e %QW. Confira os endereços na aba "Modbus TCP Slave Device I/O Mapping". *)
PROGRAM PRG_Modbus_IO
VAR
    wStatus  : WORD;          (* cópia do holding 4, para separar os bits *)
    wComando : WORD;          (* palavra de comando montada bit a bit *)
END_VAR

(* ===== entradas: holding registers que o simulador escreve ===== *)
GVL_TR66.TT101_uA       := WORD_TO_INT(%IW0);      (* holding 0 *)
GVL_TR66.TT101_PV       := WORD_TO_INT(%IW1);      (* holding 1 *)
GVL_TR66.FT101          := WORD_TO_INT(%IW2);      (* holding 2 *)
GVL_TR66.ZT101          := WORD_TO_INT(%IW3);      (* holding 3 *)
wStatus                 := %IW4;                   (* holding 4: palavra de estado *)
GVL_TR66.P101_LIGADA    := wStatus.0;
GVL_TR66.BE101_CHAMA    := wStatus.1;
GVL_TR66.TRIP           := wStatus.2;
GVL_TR66.TT101_FALHA    := wStatus.3;
GVL_TR66.FSL101         := wStatus.4;
GVL_TR66.TSHH101        := wStatus.5;
GVL_TR66.PRONTO         := wStatus.6;
GVL_TR66.XV101_ABERTA   := wStatus.7;
GVL_TR66.TT100          := WORD_TO_INT(%IW5);      (* holding 5 *)
GVL_TR66.BMS_ESTADO     := WORD_TO_INT(%IW6);      (* holding 6 *)
GVL_TR66.TRIP_CAUSA     := WORD_TO_INT(%IW7);      (* holding 7 *)
GVL_TR66.TT101_CABECOTE := WORD_TO_INT(%IW8);      (* holding 8 *)
GVL_TR66.BATIMENTO      := WORD_TO_INT(%IW9);      (* holding 9 *)

(* ===== saídas: input registers que o simulador lê ===== *)
wComando   := 0;
wComando.0 := GVL_TR66.LIGA_P101;
wComando.1 := GVL_TR66.LIGA_QUEIMADOR;
wComando.2 := GVL_TR66.RESET_TRIP;
wComando.3 := GVL_TR66.SIRENE;
%QW0 := wComando;                                  (* input 0: palavra de comando *)
%QW1 := INT_TO_WORD(GVL_TR66.TV101_SP);            (* input 1 *)
%QW2 := INT_TO_WORD(GVL_TR66.TIC101_SP);           (* input 2 *)
