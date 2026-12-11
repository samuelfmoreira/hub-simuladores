(* ======================================================================
   GVL_SIM — variaveis trocadas com o simulador "Instrumentacao 4-20 mA Smar"
   O simulador e CLIENTE Modbus TCP; o CLP e o SERVIDOR (Modbus TCP Slave Device).
   Mapa padrao do simulador (aba Rede):
     coils 0..4              FC15  maquina -> CLP
     holding registers 0..4  FC16  maquina -> CLP   (corrente em uA: 4000..20000)
     discrete inputs 10..14  FC2   CLP -> maquina
     input registers 0..1    FC4   CLP -> maquina   (corrente em uA: 4000..20000)
   Os enderecos AT abaixo sao um EXEMPLO: confira no "I/O Mapping" do seu
   Modbus TCP Slave Device e ajuste. Criar todos os enderecos e opcional:
   o que faltar fica em 0 no simulador, com aviso no registro de eventos.
   ====================================================================== *)
VAR_GLOBAL
    (* ---- maquina -> CLP : discretas (coils 0..4) ---- *)
    BT_LIGA        AT %IX0.0 : BOOL;   (* botao LIGA (pulso) *)
    BT_DESLIGA     AT %IX0.1 : BOOL;   (* botao DESLIGA (pulso) *)
    EMERGENCIA     AT %IX0.2 : BOOL;   (* TRUE = emergencia acionada *)
    LSHH_101       AT %IX0.3 : BOOL;   (* chave de nivel muito alto *)
    LSLL_101       AT %IX0.4 : BOOL;   (* chave de nivel muito baixo *)

    (* ---- maquina -> CLP : analogicas (holding 0..4), corrente em uA ---- *)
    wLIT101        AT %IW2  : WORD;    (* nivel       LD301  4..20 mA = 0..2500 mmH2O *)
    wFIT102        AT %IW4  : WORD;    (* vazao       LD301  4..20 mA = 0..20 m3/h (SQR no transmissor) *)
    wTIT103        AT %IW6  : WORD;    (* temperatura TT301  4..20 mA = 0..100 C *)
    wZT104         AT %IW8  : WORD;    (* retorno de posicao da LV-104 *)
    wZT105         AT %IW10 : WORD;    (* retorno de posicao da TV-105 *)

    (* ---- CLP -> maquina : discretas (discrete inputs 10..14) ---- *)
    BOMBA_B101     AT %QX1.2 : BOOL;
    AGITADOR_M101  AT %QX1.3 : BOOL;
    LAMP_OPERACAO  AT %QX1.4 : BOOL;
    LAMP_ALARME    AT %QX1.5 : BOOL;
    SIRENE         AT %QX1.6 : BOOL;

    (* ---- CLP -> maquina : analogicas (input registers 0..1), corrente em uA ---- *)
    wFY104         AT %QW2  : WORD;    (* valvula de agua  LV-104 *)
    wFY105         AT %QW4  : WORD;    (* valvula de vapor TV-105 *)
END_VAR
