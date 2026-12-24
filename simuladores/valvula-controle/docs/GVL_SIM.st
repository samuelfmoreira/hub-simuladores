// GVL_SIM — variáveis trocadas com o simulador "Válvula de controle com posicionador"
// O simulador é o CLIENTE Modbus TCP (mestre). O CLP é o SERVIDOR: Modbus TCP Slave Device, porta 502.
// No Slave Device: Holding Registers = 11 e Input Registers = 2 (ou menos: criar todos é opcional).
// Os endereços AT abaixo valem quando o Slave Device é o primeiro da árvore de I/O.
// Confira na aba "Modbus TCP Slave Device I/O Mapping" e acerte os números se forem outros.
// Não testado em CLP real: conferido só com o CLP de demonstração do simulador.
VAR_GLOBAL
    // ---- o simulador escreve (Holding Registers) → entradas do CLP ----
    ZT_101       AT %IW0  : UINT;   // HR 0  posição real da haste, 0..10000 = 0,00..100,00 %
    FT_101       AT %IW1  : UINT;   // HR 1  vazão, m³/h × 100
    PT_101       AT %IW2  : UINT;   // HR 2  pressão a montante, bar × 100
    PT_102       AT %IW3  : UINT;   // HR 3  pressão a jusante, bar × 100
    PT_ATU       AT %IW4  : UINT;   // HR 4  pressão no atuador (OUT1), kgf/cm² × 100
    PT_SUP       AT %IW5  : UINT;   // HR 5  pressão de suprimento, kgf/cm² × 100
    II_101       AT %IW6  : UINT;   // HR 6  corrente no posicionador, mA × 100
    ZSC_101      AT %IW7  : UINT;   // HR 7  válvula fechada (0/1)
    ZSO_101      AT %IW8  : UINT;   // HR 8  válvula aberta (0/1)
    BOMBA_LIGADA AT %IW9  : UINT;   // HR 9  bomba em funcionamento (0/1)
    CHAVE_REMOTO AT %IW10 : UINT;   // HR 10 chave Local/Remoto em Remoto (0/1)
    // ---- o simulador lê (Input Registers) ← saídas do CLP ----
    FY_101       AT %QW0  : UINT;   // IR 0  saída para a válvula, 0..10000 = 0,00..100,00 % (4..20 mA)
    CMD_BOMBA    AT %QW1  : UINT;   // IR 1  1 = liga a bomba
END_VAR
