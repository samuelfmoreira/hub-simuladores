// Planta piloto de controle PID (HUB de Simuladores) — variáveis do CLP
// O simulador é CLIENTE Modbus TCP; o CLP é o SERVIDOR (Modbus TCP Slave Device, porta 502).
//  - Holding Registers: o simulador ESCREVE  → no CODESYS aparecem como entradas (%IW)
//  - Input Registers:   o simulador LÊ       → no CODESYS são as saídas (%QW)
// Criar todos os endereços é opcional: o que faltar fica em 0 e a conexão continua.
// Confira o %IW e o %QW iniciais na aba "Modbus TCP Slave Device I/O Mapping" do seu projeto: os números abaixo supõem que o bloco começa em 0.
// O inversor CFW500 NÃO está aqui: ele entra como adapter EtherNet/IP (arquivo EDS), com 2 palavras de saída e 2 de entrada.
VAR_GLOBAL
    // ---- entradas (o simulador escreve)
    FIT_01   AT %IW0  : UINT;   // vazão de recalque, L/min x 100
    PT_01    AT %IW1  : UINT;   // pressão de recalque, bar x 1000
    LT_01    AT %IW2  : UINT;   // nível do TQ-02 pelo ultrassom, cm x 10
    LT_02    AT %IW3  : UINT;   // nível do TQ-02 pelo hidrostático, cm x 10
    TT_01    AT %IW4  : UINT;   // temperatura na saída do aquecedor, °C x 100
    TT_02    AT %IW5  : UINT;   // temperatura do reservatório, °C x 100
    ZT_01    AT %IW6  : UINT;   // posição da válvula FV-01, % x 100
    LSH_01   AT %IW7  : UINT;   // 1 = relé do VEGASWING 61 de nível alto desenergizado (alarme)
    LSL_01   AT %IW8  : UINT;   // 1 = relé do VEGASWING 61 de nível baixo desenergizado (alarme)
    FSL_01   AT %IW9  : UINT;   // 1 = contato do SI5000 aberto (sem vazão no aquecedor)
    TSHH_01  AT %IW10 : UINT;   // 1 = termostato de segurança atuado
    K2_AQUEC AT %IW11 : UINT;   // 1 = contator do aquecedor fechado
    SI_01    AT %IW12 : UINT;   // frequência de saída do inversor, Hz x 10
    II_01    AT %IW13 : UINT;   // corrente do motor, A x 100
    // ---- corrente crua de cada malha, em µA (4000 a 20000). Para fazer a escala no programa: PV := LRV + (URV - LRV) * (mA - 4000) / 16000
    FIT_01_mA AT %IW14 : UINT;  // malha do FIT-01 (Promag W 10)
    PT_01_mA  AT %IW15 : UINT;  // malha do PT-01 (LD301)
    LT_01_mA  AT %IW16 : UINT;  // malha do LT-01 (VEGASON 61)
    LT_02_mA  AT %IW17 : UINT;  // malha do LT-02 (LD301)
    TT_01_mA  AT %IW18 : UINT;  // malha do TT-01 (TMT182)
    TT_02_mA  AT %IW19 : UINT;  // malha do TT-02 (TT301)
    // ---- saídas (o simulador lê)
    FY_01    AT %QW0  : UINT;   // válvula FV-01, % x 100 (0 a 10000)
    TY_01    AT %QW1  : UINT;   // potência do aquecedor, % x 100 (0 a 10000)
    SY_01    AT %QW2  : UINT;   // só se NÃO usar EtherNet/IP: referência analógica para a AI1 do inversor, % x 100
    CMD_B01  AT %QW3  : UINT;   // só se NÃO usar EtherNet/IP: 1 = Gira (DI1 do inversor)
    // ---- inversor por EtherNet/IP (mapeie no I/O Mapping do adapter CFW500; os nomes são sugestão)
    CFW_CONTROLE   : UINT;      // palavra de controle (P0684): bit 0 Gira/Para, bit 1 Habilita Geral, bit 2 Sentido horário, bit 4 Remoto, bit 7 Reset
    CFW_REFERENCIA : UINT;      // referência de velocidade (P0685): 8192 = frequência nominal (60 Hz)
    CFW_ESTADO     : UINT;      // palavra de estado (P0680)
    CFW_VELOCIDADE : UINT;      // velocidade (P0681): 8192 = 60 Hz
END_VAR
