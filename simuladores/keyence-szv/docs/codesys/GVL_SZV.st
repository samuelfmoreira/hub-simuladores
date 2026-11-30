(* GVL_SZV - variáveis do simulador Keyence SZ-V32N + célula de robô (HUB de simuladores)
   Uma variável com nome próprio por sinal (sem vetores). Mapeie cada uma na aba "I/O Mapping" do dispositivo.

   EtherNet/IP: dispositivo "SZ-V Series" (EDS oficial Keyence_2600_0101.eds), IP do SZ-V = o do cartão no HUB.
     Conexão "Status data"              : Input Only, T->O 40 bytes (assembly 100), RPI 20 ms
     Conexão "Measurement data (Head1)" : Exclusive Owner, O->T 68 bytes (111), T->O 100 bytes (101), RPI 20 ms
   Modbus TCP: escravo "Célula" no mesmo IP, porta 502, Unit ID 1
     Read Discrete Inputs (FC02) endereço 0, 7 bits  -> entradas da célula
     Write Multiple Coils (FC15) endereço 0, 7 bits   -> saídas da célula
     Read Input Registers (FC04) endereço 0, 1 palavra -> Robo_Ciclos

   ATENÇÃO: o CLP NÃO faz a segurança. A OSSD do SZ-V corta K1/K2 por fios (relé de segurança).
   O que vem pela rede é diagnóstico e automação (torre, velocidade reduzida, partida). *)
VAR_GLOBAL
    (* ---------- SZ-V: Status data (assembly 100) — nomes do EDS entre parênteses ---------- *)
    SZV_OSSD12          : BOOL;   (* "OSSD1/2" 1 = OSSD ON *)
    SZV_Interlock       : BOOL;   (* "Interlock conditon" 1 = em interlock *)
    SZV_ResetReady      : BOOL;   (* "Interlock reset ready" 1 = pode dar reset *)
    SZV_ErroAlerta      : BOOL;   (* "Error/Alarm" 1 = erro ou alerta *)
    SZV_ProtA_Livre     : BOOL;   (* "Protection Zone A Head1" 1 = NÃO detectando (Communications Manual 3-4) *)
    SZV_AvisoA_Livre    : BOOL;   (* "Warning Zone A Head1"    1 = NÃO detectando *)
    SZV_AvisoB_Livre    : BOOL;   (* "Warning Zone B Head1"    1 = NÃO detectando *)
    SZV_Entradas        : WORD;   (* "input": bit0 reset, bit1 EDM, bit2 banco A... *)
    SZV_SaidasAux       : WORD;   (* "AUX output": bit0 AUX1 ... bit3 AUX4 *)
    SZV_Estado          : UINT;   (* "SZ-V state": 0 partindo, 1 normal, 2 esperando banco, 3 outro, 4 erro *)
    SZV_CodigoErro      : UINT;   (* "Error/Alarm number": o código do display em hexa, ex. 16#0410 *)
    SZV_Banco           : UINT;   (* "Bank number" (255 = esperando entrada de banco) *)
    SZV_CodigoConfig    : UINT;   (* "Setting reference code" = Configuration Code (CRC) do display *)

    (* ---------- SZ-V: Measurement data (Head1) ---------- *)
    SZV_DadoValido      : BOOL;   (* "Data status Head1" 1 = dado normal *)
    SZV_ModoPadrao      : BOOL;   (* "Resolution Head1" 1 = Standard (953 feixes), 0 = High Speed (477) *)
    SZV_NumVarreduras   : UINT;   (* "Scan frequency Head1" conta varreduras 0..255 *)
    SZV_ConjuntoLido    : UINT;   (* "Measurement set number Head1" (entrada): eco do pedido *)
    SZV_Dist01          : UINT;   (* "Measured value 1"  mm; 65534 = sem eco; 0 = laser desligado *)
    SZV_Dist02          : UINT;   (* "Measured value 2" *)
    SZV_Dist03          : UINT;   (* "Measured value 3" *)
    SZV_Dist04          : UINT;   (* "Measured value 4" *)
    SZV_ConjuntoPedido  : UINT;   (* "Measurement set number Head1" (saída): número que identifica o pedido *)
    SZV_Feixe01         : UINT;   (* "Optical axis 1": 0..952 (Standard). 476 = 90° (frente) *)
    SZV_Feixe02         : UINT;   (* "Optical axis 2": 26 = 0° (direita do scanner) *)
    SZV_Feixe03         : UINT;   (* "Optical axis 3": 926 = 180° (esquerda) *)
    SZV_Feixe04         : UINT;   (* "Optical axis 4": 301 = 55° *)

    (* ---------- Célula: entradas (Modbus FC02, endereço 0..6) ---------- *)
    S1_Partida          : BOOL;   (* botão verde NA *)
    S2_Parada_NF        : BOOL;   (* botão vermelho NF: 1 = não apertado *)
    S0_Emergencia_NF    : BOOL;   (* cogumelo NF: 1 = livre *)
    S3_Reset            : BOOL;   (* botão azul (também vai por fio ao Input 1 do SZ-V) *)
    KM_Potencia         : BOOL;   (* K1 e K2 fechados = robô com potência *)
    Robo_EmCiclo        : BOOL;
    Robo_NaHome         : BOOL;

    (* ---------- Célula: saídas (Modbus FC15, endereço 0..6) ---------- *)
    Torre_Verde         : BOOL;
    Torre_Amarela       : BOOL;
    Torre_Vermelha      : BOOL;
    Buzzer              : BOOL;
    Lampada_Reset       : BOOL;   (* lâmpada do botão azul *)
    Robo_Habilita       : BOOL;   (* 1 = robô executa ciclos *)
    Robo_VelReduzida    : BOOL;   (* 1 = 30 % da velocidade *)

    Robo_Ciclos         : UINT;   (* Modbus FC04 endereço 0 *)
END_VAR
