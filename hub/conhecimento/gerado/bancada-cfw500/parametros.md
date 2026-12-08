<!-- simuladores: bancada-cfw500 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de bancada-cfw500 1.11.4.1 -->
# Parâmetros do CFW500 da bancada didática

Lista completa dos 504 parâmetros da bancada didática CFW500 (firmware V3.9X, inversor 4,3 A / 220 V). Na HMI: tecla P/menu PARAM, setas para escolher, P para editar, setas para mudar o valor e P para gravar. Para alterar, P0000 precisa estar liberado (senha 5).

## P0000 – Acesso aos Parâmetros

- Faixa: 0 a 9999
- Padrão de fábrica: 0

## P0001 – Referência Velocidade

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0002 – Velocidade de Saída (Motor)

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0003 – Corrente do Motor

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 0,0 A
- Grupos da HMI: READ
- Observação: somente leitura

## P0004 – Tensão Link DC (Ud)

- Faixa: 0 a 2000 V
- Padrão de fábrica: 0 V
- Grupos da HMI: READ
- Observação: somente leitura

## P0005 – Frequência de Saída (Motor)

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 0,0 Hz
- Grupos da HMI: READ
- Observação: somente leitura

## P0006 – Estado do Inversor

- Faixa: 0 a 10
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura
- Opções: 0 = Ready (Pronto); 1 = Run (Execução); 2 = Subtensão; 3 = Falha; 4 = Autoajuste; 5 = Configuração; 6 = Frenagem CC; 7 = STO; 8 = Fire Mode; 9 = Reservado; 10 = Modo dormir

## P0007 – Tensão de Saída

- Faixa: 0 a 2000 V
- Padrão de fábrica: 0 V
- Grupos da HMI: READ
- Observação: somente leitura

## P0009 – Torque no Motor

- Faixa: -1000,0 a 1000,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ
- Observação: somente leitura

## P0010 – Potência de Saída

- Faixa: 0,00 a 6553,50 kW
- Padrão de fábrica: 0,00 kW
- Grupos da HMI: READ
- Observação: somente leitura

## P0011 – Fator de Potência

- Faixa: -1,00 a 1,00
- Padrão de fábrica: 0,00
- Grupos da HMI: READ
- Observação: somente leitura

## P0012 – Estado DI8 a DI1

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: READ, I/O
- Observação: somente leitura

## P0013 – Estado DO5 a DO1

- Faixa: 0 a 31
- Padrão de fábrica: 0
- Grupos da HMI: READ, I/O
- Observação: somente leitura

## P0014 – Valor de AO1

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura

## P0015 – Valor de AO2

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0016 – Valor de FO em %

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0017 – Valor de FO em Hz

- Faixa: 0 a 20000 Hz
- Padrão de fábrica: 0 Hz
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0018 – Valor de AI1

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura

## P0019 – Valor de AI2

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0020 – Valor de AI3

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0021 – Valor de FI em %

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0022 – Valor de FI em Hz

- Faixa: 0 a 20000 Hz
- Padrão de fábrica: 0 Hz
- Grupos da HMI: READ, I/O
- Observação: somente leitura; guardado, sem efeito na bancada

## P0023 – Versão de SW Princ.

- Faixa: 0,00 a 655,35
- Padrão de fábrica: 3,90
- Grupos da HMI: READ
- Observação: somente leitura

## P0024 – Versão de SW Sec.

- Faixa: 0,00 a 655,35
- Padrão de fábrica: 1,03
- Grupos da HMI: READ
- Observação: somente leitura

## P0027 – Config. Mod. Plug-in

- Faixa: 0 a 17
- Padrão de fábrica: 1
- Grupos da HMI: READ
- Observação: somente leitura
- Opções: 0 = Sem Plug-in; 1 = CFW500-IOS; 2 = CFW500-IOD; 3 = CFW500-IOAD; 4 = CFW500-IOR; 5 = CFW500-CUSB; 6 = CFW500-CCAN; 7 = CFW500-CRS232; 8 = CFW500-CPDP; 9 = CFW500-CRS485; 10 = CFW500-ENC; 11 = CFW500-CETH-IP / CEMB-TCP / CEPN-IO; 12 = CFW500-ENC2; 13 = CFW500-IOSP; 14 = CFW500-ENC1; 15 = CFW500-CRS485P; 16 = CFW500-CETH2; 17 = CFW500-IORP

## P0028 – Módulo de Funções de Segurança

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura
- Opções: 0 = Conector Jumper STO; 1 = CFW500-SFY2

## P0029 – Config. HW Potência

- Faixa: 0 a 60
- Padrão de fábrica: 3
- Grupos da HMI: READ
- Observação: somente leitura
- Opções: 0 = Não Identificado; 1 = 200-240 V / 1,6 A; 2 = 200-240 V / 2,6 A; 3 = 200-240 V / 4,3 A; 4 = 200-240 V / 7,0 A; 5 = 200-240 V / 9,6 A; 9 = 380-480 V / 4,3 A

## P0030 – Temp. Módulo Potência

- Faixa: -20 a 150 °C
- Padrão de fábrica: 25 °C
- Grupos da HMI: READ
- Observação: somente leitura

## P0034 – Temper. Ar Interno

- Faixa: -20 a 150 °C
- Padrão de fábrica: 25 °C
- Grupos da HMI: READ
- Observação: somente leitura

## P0036 – Velocidade do Ventilador Int.

- Faixa: 0 a 15000 rpm
- Padrão de fábrica: 0 rpm
- Grupos da HMI: READ
- Observação: somente leitura

## P0037 – Sobrecarga Motor Ixt

- Faixa: 0 a 100 %
- Padrão de fábrica: 0 %
- Grupos da HMI: READ
- Observação: somente leitura

## P0038 – Velocidade do Encoder

- Faixa: 0 a 65535 rpm
- Padrão de fábrica: 0 rpm
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0039 – Contador Pulsos Enc.

- Faixa: 0 a 40000
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0040 – Variável Processo PID

- Faixa: 0,0 a 3000,0
- Padrão de fábrica: 0,0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0041 – Valor do Setpoint PID

- Faixa: 0,0 a 3000,0
- Padrão de fábrica: 0,0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0042 – Tempo Energizado

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; mostrado em hexadecimal

## P0043 – Tempo Ativado

- Faixa: 0,0 a 6553,5
- Padrão de fábrica: 0,0
- Grupos da HMI: READ
- Observação: somente leitura; mostrado em hexadecimal

## P0044 – Energia de Saída kWh

- Faixa: 0 a 65535 kWh
- Padrão de fábrica: 0 kWh
- Grupos da HMI: READ
- Observação: somente leitura

## P0047 – Estado CONFIG

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0048 – Alarme Atual

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0049 – Falha Atual

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0050 – Última Falha

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0051 – Corrente Últ. Falha

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 0,0 A
- Grupos da HMI: READ
- Observação: somente leitura

## P0052 – Link DC Últ. Falha

- Faixa: 0 a 2000 V
- Padrão de fábrica: 0 V
- Grupos da HMI: READ
- Observação: somente leitura

## P0053 – Frequência Últ. Falha

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 0,0 Hz
- Grupos da HMI: READ
- Observação: somente leitura

## P0054 – Temp. Últ. Falha

- Faixa: -20 a 150 °C
- Padrão de fábrica: 0 °C
- Grupos da HMI: READ
- Observação: somente leitura

## P0055 – Estado Lóg. Últ. Falha

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; mostrado em hexadecimal

## P0060 – Segunda Falha

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0061 – Corrente 2ª Falha

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 0,0 A
- Grupos da HMI: READ
- Observação: somente leitura

## P0062 – Link DC 2ª Falha

- Faixa: 0 a 2000 V
- Padrão de fábrica: 0 V
- Grupos da HMI: READ
- Observação: somente leitura

## P0063 – Frequência 2ª Falha

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 0,0 Hz
- Grupos da HMI: READ
- Observação: somente leitura

## P0064 – Temp. 2ª Falha

- Faixa: -20 a 150 °C
- Padrão de fábrica: 0 °C
- Grupos da HMI: READ
- Observação: somente leitura

## P0065 – Estado Lóg. 2ª Falha

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; mostrado em hexadecimal

## P0070 – Terceira Falha

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura

## P0071 – Corrente 3ª Falha

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 0,0 A
- Grupos da HMI: READ
- Observação: somente leitura

## P0072 – Link DC 3ª Falha

- Faixa: 0 a 2000 V
- Padrão de fábrica: 0 V
- Grupos da HMI: READ
- Observação: somente leitura

## P0073 – Frequência 3ª Falha

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 0,0 Hz
- Grupos da HMI: READ
- Observação: somente leitura

## P0074 – Temp. 3ª Falha

- Faixa: -20 a 150 °C
- Padrão de fábrica: 0 °C
- Grupos da HMI: READ
- Observação: somente leitura

## P0075 – Estado Lóg. 3ª Falha

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; mostrado em hexadecimal

## P0080 – Última Falha em "Fire Mode"

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0081 – Segunda Falha em "Fire Mode"

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0082 – Terceira Falha em "Fire Mode"

- Faixa: 0 a 999
- Padrão de fábrica: 0
- Grupos da HMI: READ
- Observação: somente leitura; guardado, sem efeito na bancada

## P0100 – Tempo Aceleração

- Faixa: 0,1 a 999,0 s
- Padrão de fábrica: 10,0 s
- Grupos da HMI: BASIC

## P0101 – Tempo Desaceleração

- Faixa: 0,1 a 999,0 s
- Padrão de fábrica: 10,0 s
- Grupos da HMI: BASIC

## P0102 – Tempo Acel. 2ª Rampa

- Faixa: 0,1 a 999,0 s
- Padrão de fábrica: 10,0 s

## P0103 – Tempo Desac. 2ª Rampa

- Faixa: 0,1 a 999,0 s
- Padrão de fábrica: 10,0 s

## P0104 – Rampa S

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Inativa; 1 = Ativa

## P0105 – Seleção 1ª/2ª Rampa

- Faixa: 0 a 6
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Opções: 0 = 1ª Rampa; 1 = 2ª Rampa; 2 = DIx; 3 = Serial/USB; 4 = Reservado; 5 = CO/DN/PB/Eth; 6 = SoftPLC

## P0106 – Tempo da 3ª Rampa

- Faixa: 0,1 a 999,0 s
- Padrão de fábrica: 5,0 s

## P0120 – Backup da Ref. Veloc.

- Faixa: 0 a 2
- Padrão de fábrica: 1
- Opções: 0 = Inativo; 1 = Ativo; 2 = Backup por P0121

## P0121 – Referência via HMI

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 3,0 Hz

## P0122 – Referência JOG

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 5,0 Hz

## P0124 – Ref. 1 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 3,0 Hz

## P0125 – Ref. 2 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 10,0 Hz

## P0126 – Ref. 3 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 20,0 Hz

## P0127 – Ref. 4 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 30,0 Hz

## P0128 – Ref. 5 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 40,0 Hz

## P0129 – Ref. 6 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 50,0 Hz

## P0130 – Ref. 7 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 60,0 Hz

## P0131 – Ref. 8 Multispeed

- Faixa: -500,0 a 500,0 Hz
- Padrão de fábrica: 66,0 Hz

## P0132 – Nível Máx. Sobreveloc

- Faixa: 0 a 100 %
- Padrão de fábrica: 10 %
- Grupos da HMI: BASIC
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0133 – Velocidade Mínima

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 3,0 Hz
- Grupos da HMI: BASIC

## P0134 – Velocidade Máxima

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 66,0 Hz
- Grupos da HMI: BASIC

## P0135 – Corrente Máxima Saída

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 6,5 A
- Grupos da HMI: BASIC, MOTOR

## P0136 – Boost de Torque Manual

- Faixa: 0,0 a 30,0 %
- Padrão de fábrica: 3,0 %
- Grupos da HMI: BASIC, MOTOR

## P0137 – Boost de Torque Autom.

- Faixa: 0,0 a 30,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: MOTOR

## P0138 – Compensação Escorreg.

- Faixa: -10,0 a 10,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: MOTOR

## P0139 – Filtro Corrente Saída

- Faixa: 0 a 9999 ms
- Padrão de fábrica: 50 ms

## P0140 – Filtro Comp. Escorreg.

- Faixa: 0 a 9999 ms
- Padrão de fábrica: 500 ms

## P0142 – Tensão Saída Máxima

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 100,0 %
- Observação: só altera com o motor parado (cfg)

## P0143 – Tensão Saída Intermed.

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 66,7 %
- Observação: só altera com o motor parado (cfg)

## P0144 – Tensão Saída Mínima

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 33,3 %
- Observação: só altera com o motor parado (cfg)

## P0145 – Freq. Início Enf. Campo

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 60,0 Hz
- Observação: só altera com o motor parado (cfg)

## P0146 – Freq. Saída Intermed.

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 40,0 Hz
- Observação: só altera com o motor parado (cfg)

## P0147 – Freq. Saída Baixa

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 20,0 Hz
- Observação: só altera com o motor parado (cfg)

## P0148 – Ação do V/f

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = V/f padrão; 1 = Soft-Starter (tensão)

## P0150 – Tipo Regul. Link DC V/f

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Hold_Ud e Desac_LC; 1 = Acel_Ud e Desac_LC; 2 = Hold_Ud e Hold_LC; 3 = Acel_Ud e Hold_LC

## P0151 – Nível Regul. Ud V/f

- Faixa: 339 a 1200 V
- Padrão de fábrica: 400 V

## P0152 – Ganho Prop. Regul. Ud V/f

- Faixa: 0,00 a 9,99
- Padrão de fábrica: 1,50
- Observação: guardado, sem efeito na bancada

## P0153 – Nível Frenagem Reost.

- Faixa: 339 a 1200 V
- Padrão de fábrica: 375 V
- Observação: guardado, sem efeito na bancada

## P0156 – Corr. Sobrecarga 100 %

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 4,7 A

## P0157 – Corr. Sobrecarga 50 %

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 4,3 A

## P0158 – Corr. Sobrecarga 20 %

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 3,4 A

## P0161 – Ganho Prop. Veloc.

- Faixa: 0,0 a 63,9
- Padrão de fábrica: 7,0
- Observação: guardado, sem efeito na bancada

## P0162 – Ganho Integral Veloc.

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,005
- Observação: guardado, sem efeito na bancada

## P0165 – Filtro de Velocidade

- Faixa: 0,012 a 1,000 s
- Padrão de fábrica: 0,012 s
- Observação: guardado, sem efeito na bancada

## P0166 – Ganho Difer. Veloc.

- Faixa: 0,00 a 7,99
- Padrão de fábrica: 0,00
- Observação: guardado, sem efeito na bancada

## P0167 – Ganho Prop. Corrente

- Faixa: 0,00 a 1,99
- Padrão de fábrica: 0,50
- Observação: guardado, sem efeito na bancada

## P0168 – Ganho Integ. Corrente

- Faixa: 0,000 a 1,999
- Padrão de fábrica: 0,010
- Observação: guardado, sem efeito na bancada

## P0169 – Máx.Corrente Torque +

- Faixa: 0,0 a 350,0 %
- Padrão de fábrica: 125,0 %
- Grupos da HMI: BASIC
- Observação: guardado, sem efeito na bancada

## P0170 – Máx.Corrente Torque -

- Faixa: 0,0 a 350,0 %
- Padrão de fábrica: 125,0 %
- Grupos da HMI: BASIC
- Observação: guardado, sem efeito na bancada

## P0175 – Ganho Propor. Fluxo

- Faixa: 0,0 a 31,9
- Padrão de fábrica: 2,0
- Observação: guardado, sem efeito na bancada

## P0176 – Ganho Integral Fluxo

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,020
- Observação: guardado, sem efeito na bancada

## P0177 – Conf. Saturação do Estabilizador de Corrente

- Faixa: 0,0 a 10,0 %
- Padrão de fábrica: 5,0 %
- Grupos da HMI: BASIC
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0178 – Fluxo Nominal

- Faixa: 0,0 a 150,0 %
- Padrão de fábrica: 100,0 %

## P0179 – Sobre-Modulação

- Faixa: 100,0 a 110,0 %
- Padrão de fábrica: 100,0 %
- Observação: guardado, sem efeito na bancada

## P0181 – Modo de Magnetização

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Habilita Geral; 1 = Gira/Para

## P0182 – Veloc. p/ Atuação I/f

- Faixa: 0 a 180 rpm
- Padrão de fábrica: 30 rpm
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0183 – Corrente no Modo I/f

- Faixa: 15,0 a 300,0 %
- Padrão de fábrica: 120,0 %
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0184 – Modo Regulação Ud

- Faixa: 0 a 2
- Padrão de fábrica: 1
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Com Perdas; 1 = Sem Perdas; 2 = Hab./Desab. DIx

## P0185 – Nível Regulação Ud

- Faixa: 339 a 1000 V
- Padrão de fábrica: 400 V
- Observação: guardado, sem efeito na bancada

## P0186 – Ganho Proporcional Ud

- Faixa: 0,0 a 63,9
- Padrão de fábrica: 18,0
- Observação: guardado, sem efeito na bancada

## P0187 – Ganho Integral Ud

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,002
- Observação: guardado, sem efeito na bancada

## P0188 – Ganho Prop. V. Saída

- Faixa: 0,000 a 7,999
- Padrão de fábrica: 0,200
- Observação: guardado, sem efeito na bancada

## P0189 – Ganho Integ. V. Saída

- Faixa: 0,000 a 7,999
- Padrão de fábrica: 0,001
- Observação: guardado, sem efeito na bancada

## P0190 – Tensão Saída Máxima

- Faixa: 0 a 600 V
- Padrão de fábrica: 220 V
- Observação: guardado, sem efeito na bancada

## P0193 – Dia da Semana

- Faixa: 0 a 6
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Domingo; 1 = Segunda-feira; 2 = Terça-feira; 3 = Quarta-feira; 4 = Quinta-feira; 5 = Sexta-feira; 6 = Sábado

## P0194 – Dia

- Faixa: 1 a 31
- Padrão de fábrica: 1
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0195 – Mês

- Faixa: 1 a 12
- Padrão de fábrica: 1
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0196 – Ano

- Faixa: 0 a 99
- Padrão de fábrica: 20
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0197 – Hora

- Faixa: 0 a 23
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0198 – Minutos

- Faixa: 0 a 59
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0199 – Segundos

- Faixa: 0 a 59
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0200 – Senha

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Opções: 0 = Inativa; 1 = Ativa

## P0201 – Idioma

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Português; 1 = Inglês; 2 = Espanhol

## P0202 – Tipo de Controle

- Faixa: 0 a 10
- Padrão de fábrica: 0
- Grupos da HMI: STARTUP
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = V/f; 1 = Sem Função; 2 = Sem Função; 3 = Sensorless; 4 = Controle Vetorial com Sensor; 5 = VVW; 6 = Sem Função; 7 = Sem Função; 8 = VVW PM; 9 = Reservado; 10 = VVW HSRM

## P0203 – Sel. Função Especial

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Nenhuma; 1 = PID via AI1; 2 = PID via AI3; 3 = PID via FI

## P0204 – Carrega/Salva Parâm.

- Faixa: 0 a 15
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sem Função; 1 = Sem Função; 2 = Sem Função; 3 = Reset P0043; 4 = Reset P0044; 5 = Carrega WEG 60 Hz; 6 = Carrega WEG 50 Hz; 7 = Carr. Usuário 1; 8 = Carr. Usuário 2; 9 = Salva Usuário 1; 10 = Salva Usuário 2; 11 = Carrega Padrão SoftPLC; 12 = Reservado; 13 = Reservado; 14 = Reservado; 15 = Reservado

## P0205 – Parâmetro Display Princ.

- Faixa: 0 a 1500
- Padrão de fábrica: 2
- Grupos da HMI: HMI

## P0206 – Parâmetro Display Auxiliar

- Faixa: 0 a 1500
- Padrão de fábrica: 1
- Grupos da HMI: HMI

## P0207 – Parâmetro para Barra

- Faixa: 0 a 1500
- Padrão de fábrica: 3
- Grupos da HMI: HMI

## P0208 – Escala da Referência

- Faixa: 1 a 65535
- Padrão de fábrica: 600
- Grupos da HMI: HMI

## P0209 – Unidade Eng. Ref.

- Faixa: 0 a 58
- Padrão de fábrica: 13
- Grupos da HMI: HMI
- Opções: 0 = Nenhuma; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H; 20 = P0510; 21 = P0512; 22 = P0514; 23 = P0516; 24 = min; 25 = °F; 26 = bar; 27 = mbar; 28 = psi; 29 = Pa; 30 = kPa; 31 = MPa; 32 = mwc; 33 = mca; 34 = gal; 35 = l; 36 = in; 37 = ft; 38 = m3; 39 = ft3; 40 = gal/s; 41 = gal/min; 42 = gal/h; 43 = l/s; 44 = l/min; 45 = l/h; 46 = m/s; 47 = m/min; 48 = m/h; 49 = ft/s; 50 = ft/min; 51 = ft/h; 52 = m3/s; 53 = m3/min; 54 = m3/h; 55 = ft3/s; 56 = ft3/min; 57 = ft3/h; 58 = K

## P0210 – Forma Indicação Ref.

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0213 – Fator Escala da Barra

- Faixa: 1 a 65535
- Padrão de fábrica: 43
- Grupos da HMI: HMI

## P0215 – Seleção HMI Remota

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Segmentada; 1 = Alfanumérica

## P0216 – Iluminação HMI

- Faixa: 0 a 1
- Padrão de fábrica: 1
- Grupos da HMI: HMI
- Opções: 0 = Desliga; 1 = Liga

## P0217 – Frequência para Dormir

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 0,0 Hz
- Observação: só altera com o motor parado (cfg)

## P0218 – Tempo para Dormir

- Faixa: 0 a 999 s
- Padrão de fábrica: 0 s

## P0220 – Seleção LOC/REM

- Faixa: 0 a 11
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sempre Local; 1 = Sempre Remoto; 2 = Tecla HMI (LOC); 3 = Tecla HMI (REM); 4 = Entrada Digital (DIx); 5 = Serial/USB (LOC); 6 = Serial/USB (REM); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (LOC); 10 = CO/DN/PB/Eth (REM); 11 = SoftPLC

## P0221 – Sel. Referência LOC

- Faixa: 0 a 17
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Teclas HMI; 1 = AI1; 2 = AI2; 3 = AI3; 4 = FI; 5 = AI1 + AI2 > 0; 6 = AI1 + AI2; 7 = E.P.; 8 = Multispeed; 9 = Serial/USB; 10 = Sem Função; 11 = CO/DN/PB/Eth; 12 = SoftPLC; 13 = Sem Função; 14 = AI1 > 0; 15 = AI2 > 0; 16 = AI3 > 0; 17 = FI > 0

## P0222 – Sel. Referência REM

- Faixa: 0 a 17
- Padrão de fábrica: 1
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Teclas HMI; 1 = AI1; 2 = AI2; 3 = AI3; 4 = FI; 5 = AI1 + AI2 > 0; 6 = AI1 + AI2; 7 = E.P.; 8 = Multispeed; 9 = Serial/USB; 10 = Sem Função; 11 = CO/DN/PB/Eth; 12 = SoftPLC; 13 = Sem Função; 14 = AI1 > 0; 15 = AI2 > 0; 16 = AI3 > 0; 17 = FI > 0

## P0223 – Seleção Giro LOC

- Faixa: 0 a 12
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Horário; 1 = Anti-horário; 2 = Tecla HMI (H); 3 = Tecla HMI (AH); 4 = DIx; 5 = Serial/USB (H); 6 = Serial/USB (AH); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (H); 10 = CO/DN/PB/Eth (AH); 11 = Sem Função; 12 = SoftPLC

## P0224 – Seleção Gira/Para LOC

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Tecla HMI; 1 = DIx; 2 = Serial/USB; 3 = Sem Função; 4 = CO/DN/PB/Eth; 5 = SoftPLC

## P0225 – Seleção JOG LOC

- Faixa: 0 a 6
- Padrão de fábrica: 1
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Inativo; 1 = Teclas HMI; 2 = DIx; 3 = Serial/USB; 4 = Sem Função; 5 = CO/DN/PB/Eth; 6 = SoftPLC

## P0226 – Seleção Giro REM

- Faixa: 0 a 12
- Padrão de fábrica: 4
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Horário; 1 = Anti-horário; 2 = Tecla HMI (H); 3 = Tecla HMI (AH); 4 = DIx; 5 = Serial/USB (H); 6 = Serial/USB (AH); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (H); 10 = CO/DN/PB/Eth (AH); 11 = Sem Função; 12 = SoftPLC

## P0227 – Seleção Gira/Para REM

- Faixa: 0 a 5
- Padrão de fábrica: 1
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Tecla HMI; 1 = DIx; 2 = Serial/USB; 3 = Sem Função; 4 = CO/DN/PB/Eth; 5 = SoftPLC

## P0228 – Seleção JOG REM

- Faixa: 0 a 6
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Inativo; 1 = Teclas HMI; 2 = DIx; 3 = Serial/USB; 4 = Sem Função; 5 = CO/DN/PB/Eth; 6 = SoftPLC

## P0229 – Seleção Modo Parada

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Por Rampa; 1 = Por Inércia; 2 = Parada Rápida

## P0230 – Zona Morta (AIs)

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Inativa; 1 = Ativa

## P0231 – Função do Sinal AI1

- Faixa: 0 a 18
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Máxima Corrente de Torque; 3 = Fluxo Nominal V/f; 4 = PTC; 5 = Sem Função; 6 = Sem Função; 7 = Uso SoftPLC; 8 = Função 1 Aplicação; 9 = Função 2 Aplicação; 10 = Função 3 Aplicação; 11 = Função 4 Aplicação; 12 = Função 5 Aplicação; 13 = Função 6 Aplicação; 14 = Função 7 Aplicação; 15 = Função 8 Aplicação; 16 = Fback 1 do PIDInt; 17 = Fback 2 do PIDInt; 18 = Fback do PIDExt

## P0232 – Ganho da Entrada AI1

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O

## P0233 – Sinal da Entrada AI1

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA

## P0234 – Offset da Entrada AI1

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: I/O

## P0235 – Filtro da Entrada AI1

- Faixa: 0,00 a 16,00 s
- Padrão de fábrica: 0,00 s
- Grupos da HMI: I/O

## P0236 – Função do Sinal AI2

- Faixa: 0 a 18
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Máxima Corrente de Torque; 3 = Fluxo Nominal V/f; 4 = PTC; 5 = Sem Função; 6 = Sem Função; 7 = Uso SoftPLC; 8 = Função 1 Aplicação; 9 = Função 2 Aplicação; 10 = Função 3 Aplicação; 11 = Função 4 Aplicação; 12 = Função 5 Aplicação; 13 = Função 6 Aplicação; 14 = Função 7 Aplicação; 15 = Função 8 Aplicação; 16 = Fback 1 do PIDInt; 17 = Fback 2 do PIDInt; 18 = Fback do PIDExt

## P0237 – Ganho da Entrada AI2

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0238 – Sinal da Entrada AI2

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA

## P0239 – Offset da Entrada AI2

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0240 – Filtro da Entrada AI2

- Faixa: 0,00 a 16,00 s
- Padrão de fábrica: 0,00 s
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0241 – Função do Sinal AI3

- Faixa: 0 a 18
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Máxima Corrente de Torque; 3 = Fluxo Nominal V/f; 4 = PTC; 5 = Sem Função; 6 = Sem Função; 7 = Uso SoftPLC; 8 = Função 1 Aplicação; 9 = Função 2 Aplicação; 10 = Função 3 Aplicação; 11 = Função 4 Aplicação; 12 = Função 5 Aplicação; 13 = Função 6 Aplicação; 14 = Função 7 Aplicação; 15 = Função 8 Aplicação; 16 = Fback 1 do PIDInt; 17 = Fback 2 do PIDInt; 18 = Fback do PIDExt

## P0242 – Ganho da Entrada AI3

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0243 – Sinal da Entrada AI3

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA; 4 = -10 a +10 V

## P0244 – Offset da Entrada AI3

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0245 – Filtro da Entrada AI3

- Faixa: 0,00 a 16,00 s
- Padrão de fábrica: 0,00 s
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0246 – Entrada em Freq. FI

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Inativa; 1 = Ativa; 2 = DI2 Conta Pulso

## P0247 – Ganho da Entrada FI

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0248 – Entrada FI Mínima

- Faixa: 10 a 20000 Hz
- Padrão de fábrica: 10 Hz
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0249 – Offset da Entrada FI

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0250 – Entrada FI Máxima

- Faixa: 10 a 20000 Hz
- Padrão de fábrica: 10000 Hz
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0251 – Função da Saída AO1

- Faixa: 0 a 29
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Veloc. Real; 3 = Ref. Cor. Torque; 4 = Corr. Torque; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 8 = Potência de Saída; 9 = Setpoint PID; 10 = Corrente de Torque > 0; 11 = Torque Motor; 12 = SoftPLC; 13 = Sem Função; 14 = Sem Função; 15 = Sem Função; 16 = Ixt Motor; 17 = Sem Função; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698; 21 = Função 1 Aplicação; 22 = Função 2 Aplicação; 23 = Função 3 Aplicação; 24 = Função 4 Aplicação; 25 = Função 5 Aplicação; 26 = Função 6 Aplicação; 27 = Função 7 Aplicação; 28 = Função 8 Aplicação; 29 = Saída do PIDExt

## P0252 – Ganho da Saída AO1

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O

## P0253 – Sinal da Saída AO1

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Opções: 0 = 0 a 10 V; 1 = 0 a 20 mA; 2 = 4 a 20 mA; 3 = 10 a 0 V; 4 = 20 a 0 mA; 5 = 20 a 4 mA

## P0254 – Função da Saída AO2

- Faixa: 0 a 29
- Padrão de fábrica: 5
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Veloc. Real; 3 = Ref. Cor. Torque; 4 = Corr. Torque; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 8 = Potência de Saída; 9 = Setpoint PID; 10 = Corrente de Torque > 0; 11 = Torque Motor; 12 = SoftPLC; 13 = Sem Função; 14 = Sem Função; 15 = Sem Função; 16 = Ixt Motor; 17 = Sem Função; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698; 21 = Função 1 Aplicação; 22 = Função 2 Aplicação; 23 = Função 3 Aplicação; 24 = Função 4 Aplicação; 25 = Função 5 Aplicação; 26 = Função 6 Aplicação; 27 = Função 7 Aplicação; 28 = Função 8 Aplicação; 29 = Saída do PIDExt

## P0255 – Ganho da Saída AO2

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0256 – Sinal da Saída AO2

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = 0 a 10 V; 1 = 0 a 20 mA; 2 = 4 a 20 mA; 3 = 10 a 0 V; 4 = 20 a 0 mA; 5 = 20 a 4 mA

## P0257 – Função da Saída FO

- Faixa: 0 a 29
- Padrão de fábrica: 15
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Ref. Veloc.; 1 = Sem Função; 2 = Veloc. Real; 3 = Ref. Cor. Torque; 4 = Corr. Torque; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 8 = Potência de Saída; 9 = Setpoint PID; 10 = Corrente de Torque > 0; 11 = Torque Motor; 12 = SoftPLC; 13 = Sem Função; 14 = Sem Função; 15 = Sem Função; 16 = Ixt Motor; 17 = Sem Função; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698; 21 = Função 1 Aplicação; 22 = Função 2 Aplicação; 23 = Função 3 Aplicação; 24 = Função 4 Aplicação; 25 = Função 5 Aplicação; 26 = Função 6 Aplicação; 27 = Função 7 Aplicação; 28 = Função 8 Aplicação; 29 = Saída do PIDExt

## P0258 – Ganho Saída FO

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0259 – Saída FO Mínima

- Faixa: 10 a 20000 Hz
- Padrão de fábrica: 10 Hz
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0260 – Saída FO Máxima

- Faixa: 10 a 20000 Hz
- Padrão de fábrica: 10000 Hz
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0263 – Função da Entrada DI1

- Faixa: 0 a 53
- Padrão de fábrica: 1
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0264 – Função da Entrada DI2

- Faixa: 0 a 53
- Padrão de fábrica: 8
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0265 – Função da Entrada DI3

- Faixa: 0 a 53
- Padrão de fábrica: 20
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0266 – Função da Entrada DI4

- Faixa: 0 a 53
- Padrão de fábrica: 10
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0267 – Função da Entrada DI5

- Faixa: 0 a 53
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0268 – Função da Entrada DI6

- Faixa: 0 a 53
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0269 – Função da Entrada DI7

- Faixa: 0 a 53
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0270 – Função da Entrada DI8

- Faixa: 0 a 53
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 15 = Sem Função; 16 = Sem Função; 17 = Sem Função; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset; 21 = SoftPLC; 22 = Man./Auto PID; 23 = Sem Função; 24 = Desab. Flying Start; 25 = Regul. Link DC; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 30 = Sem Função; 31 = Sem Função; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.; 39 = Função 1 Aplicação; 40 = Função 2 Aplicação; 41 = Função 3 Aplicação; 42 = Função 4 Aplicação; 43 = Função 5 Aplicação; 44 = Função 6 Aplicação; 45 = Função 7 Aplicação; 46 = Função 8 Aplicação; 47 = Auto/Man. PIDInt; 48 = Auto/Man. PIDExt; 49 = Sem Função; 50 = Fire Mode; 51 = Gira/Para On-Lock; 52 = Avanço On-Lock; 53 = Retorno On-Lock

## P0271 – Sinal das DIs

- Faixa: 0 a 8
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = (DI1...DI8) NPN; 1 = (DI1) PNP; 2 = (DI1..DI2) PNP; 3 = (DI1..DI3) PNP; 4 = (DI1..DI4) PNP; 5 = (DI1..DI5) PNP; 6 = (DI1..DI6) PNP; 7 = (DI1..DI7) PNP; 8 = (DI1..DI8) PNP

## P0275 – Função da Saída DO1

- Faixa: 0 a 52
- Padrão de fábrica: 13
- Grupos da HMI: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 5 = Sem Função; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 15 = Sem Função; 16 = Sem F0021/22; 17 = Sem Função; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 27 = Sem Função; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme; 37 = Função 1 Aplicação; 38 = Função 2 Aplicação; 39 = Função 3 Aplicação; 40 = Função 4 Aplicação; 41 = Função 5 Aplicação; 42 = Função 6 Aplicação; 43 = Função 7 Aplicação; 44 = Função 8 Aplicação; 45 = F/A Bomba Seca; 46 = F/A Correia Partida; 47 = F/A Man. do Filtro; 48 = MP Modo Dormir; 51 = Fire Mode; 52 = Sentido anti-horário

## P0276 – Função da Saída DO2

- Faixa: 0 a 52
- Padrão de fábrica: 2
- Grupos da HMI: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 5 = Sem Função; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 15 = Sem Função; 16 = Sem F0021/22; 17 = Sem Função; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 27 = Sem Função; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme; 37 = Função 1 Aplicação; 38 = Função 2 Aplicação; 39 = Função 3 Aplicação; 40 = Função 4 Aplicação; 41 = Função 5 Aplicação; 42 = Função 6 Aplicação; 43 = Função 7 Aplicação; 44 = Função 8 Aplicação; 45 = F/A Bomba Seca; 46 = F/A Correia Partida; 47 = F/A Man. do Filtro; 48 = MP Modo Dormir; 51 = Fire Mode; 52 = Sentido anti-horário

## P0277 – Função da Saída DO3

- Faixa: 0 a 52
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 5 = Sem Função; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 15 = Sem Função; 16 = Sem F0021/22; 17 = Sem Função; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 27 = Sem Função; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme; 37 = Função 1 Aplicação; 38 = Função 2 Aplicação; 39 = Função 3 Aplicação; 40 = Função 4 Aplicação; 41 = Função 5 Aplicação; 42 = Função 6 Aplicação; 43 = Função 7 Aplicação; 44 = Função 8 Aplicação; 45 = F/A Bomba Seca; 46 = F/A Correia Partida; 47 = F/A Man. do Filtro; 48 = MP Modo Dormir; 51 = Fire Mode; 52 = Sentido anti-horário

## P0278 – Função da Saída DO4

- Faixa: 0 a 52
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 5 = Sem Função; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 15 = Sem Função; 16 = Sem F0021/22; 17 = Sem Função; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 27 = Sem Função; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme; 37 = Função 1 Aplicação; 38 = Função 2 Aplicação; 39 = Função 3 Aplicação; 40 = Função 4 Aplicação; 41 = Função 5 Aplicação; 42 = Função 6 Aplicação; 43 = Função 7 Aplicação; 44 = Função 8 Aplicação; 45 = F/A Bomba Seca; 46 = F/A Correia Partida; 47 = F/A Man. do Filtro; 48 = MP Modo Dormir; 51 = Fire Mode; 52 = Sentido anti-horário

## P0279 – Função da Saída DO5

- Faixa: 0 a 52
- Padrão de fábrica: 0
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 5 = Sem Função; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 15 = Sem Função; 16 = Sem F0021/22; 17 = Sem Função; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 27 = Sem Função; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme; 37 = Função 1 Aplicação; 38 = Função 2 Aplicação; 39 = Função 3 Aplicação; 40 = Função 4 Aplicação; 41 = Função 5 Aplicação; 42 = Função 6 Aplicação; 43 = Função 7 Aplicação; 44 = Função 8 Aplicação; 45 = F/A Bomba Seca; 46 = F/A Correia Partida; 47 = F/A Man. do Filtro; 48 = MP Modo Dormir; 51 = Fire Mode; 52 = Sentido anti-horário

## P0287 – Histerese Fx

- Faixa: 0,0 a 10,0 Hz
- Padrão de fábrica: 0,5 Hz
- Grupos da HMI: I/O

## P0288 – Velocidade Fx

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 3,0 Hz
- Grupos da HMI: I/O

## P0290 – Corrente Ix

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 4,3 A
- Grupos da HMI: I/O

## P0293 – Torque Tx

- Faixa: 0 a 200 %
- Padrão de fábrica: 100 %
- Grupos da HMI: I/O

## P0295 – Corr. Nom. Inv.

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 4,3 A
- Grupos da HMI: READ
- Observação: somente leitura

## P0296 – Tensão Nominal Rede

- Faixa: 0 a 7
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = 200 - 240 V; 1 = 380 V; 2 = 400 - 415 V; 3 = 440 - 460 V; 4 = 480 V; 5 = 500 - 525 V; 6 = 550 - 575 V; 7 = 600 V

## P0297 – Freq. de Chaveamento

- Faixa: 2000 a 15000 Hz
- Padrão de fábrica: 5000 Hz
- Observação: só altera com o motor parado (cfg)

## P0298 – Aplicação

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Uso Normal (ND); 1 = Uso Pesado (HD)

## P0299 – Tempo Frenag. Partida

- Faixa: 0,0 a 15,0 s
- Padrão de fábrica: 0,0 s

## P0300 – Tempo Frenagem Parada

- Faixa: 0,0 a 15,0 s
- Padrão de fábrica: 0,0 s

## P0301 – Frequência de Início

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 3,0 Hz

## P0302 – Tensão Frenagem CC

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 20,0 %

## P0303 – Frequência Evitada 1

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 20,0 Hz

## P0304 – Frequência Evitada 2

- Faixa: 0,0 a 500,0 Hz
- Padrão de fábrica: 30,0 Hz

## P0306 – Faixa Evitada

- Faixa: 0,0 a 25,0 Hz
- Padrão de fábrica: 0,0 Hz

## P0308 – Endereço Serial

- Faixa: 1 a 247
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0310 – Taxa Comunic. Serial

- Faixa: 0 a 2
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada
- Opções: 0 = 9600 bits/s; 1 = 19200 bits/s; 2 = 38400 bits/s

## P0311 – Config. Bytes Serial

- Faixa: 0 a 5
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada
- Opções: 0 = 8 bits, sem, 1; 1 = 8 bits, par, 1; 2 = 8 bits, ímp, 1; 3 = 8 bits, sem, 2; 4 = 8 bits, par, 2; 5 = 8 bits, ímp, 2

## P0312 – Protocolo Serial (1) (2)

- Faixa: 0 a 15
- Padrão de fábrica: 2
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = HMIR (1); 1 = SymbiNet (1); 2 = Modbus RTU (1); 3 = BACnet (1); 4 = Reservado; 5 = Mestre RTU (1); 6 = HMIR (1) + Modbus RTU (2); 7 = Modbus RTU (2); 8 = HMI (1) + BACnet (2); 9 = BACnet (2); 12 = HMI (1) / RTU Mestre (2); 13 = RTU Master (2); 14 = HMI (1) / SymbiNet (2); 15 = SymbiNet (2)

## P0313 – Ação p/ Erro Comunic.

- Faixa: 0 a 5
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Inativo; 1 = Para por Rampa; 2 = Desab. Geral; 3 = Vai para LOC; 4 = LOC Mantém Hab.; 5 = Causa Falha

## P0314 – Watchdog Serial

- Faixa: 0,0 a 999,0 s
- Padrão de fábrica: 0,0 s
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0316 – Estado Interf. Serial

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0317 – Start-Up Orientado

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: STARTUP
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Não; 1 = Sim

## P0318 – Upload de Plug-in

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0319 – Função Copy HMI Alfa

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: HMI
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0320 – Flying Start/Ride-Through

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Inativas; 1 = Flying Start (FS); 2 = FS / RT; 3 = Ride-Through (RT)

## P0321 – Ud para Falta de Rede

- Faixa: 178 a 770 V
- Padrão de fábrica: 252 V
- Observação: guardado, sem efeito na bancada

## P0322 – Ud para Ride-Through

- Faixa: 178 a 770 V
- Padrão de fábrica: 243 V
- Observação: guardado, sem efeito na bancada

## P0323 – Ud para Retorno Rede

- Faixa: 178 a 770 V
- Padrão de fábrica: 267 V
- Observação: guardado, sem efeito na bancada

## P0325 – Ganho Prop. RT

- Faixa: 0,0 a 63,9
- Padrão de fábrica: 22,8
- Observação: guardado, sem efeito na bancada

## P0326 – Ganho Integr. RT

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,128
- Observação: guardado, sem efeito na bancada

## P0327 – Rampa Corr. I/f F.S.

- Faixa: 0,000 a 1,000
- Padrão de fábrica: 0,070
- Observação: guardado, sem efeito na bancada

## P0328 – Filtro Flying Start

- Faixa: 0,000 a 1,000
- Padrão de fábrica: 0,085
- Observação: guardado, sem efeito na bancada

## P0329 – Rampa Freq. I/f F.S.

- Faixa: 2,0 a 50,0
- Padrão de fábrica: 6,0
- Observação: guardado, sem efeito na bancada

## P0331 – Rampa de Tensão FS e RT

- Faixa: 0,2 a 60,0 s
- Padrão de fábrica: 2,0 s

## P0339 – Compensação da Tensão de Saída em V/f

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0340 – Tempo Auto-Reset

- Faixa: 0 a 255 s
- Padrão de fábrica: 0 s

## P0343 – Máscara Falha/Alarme

- Faixa: 0 a 65535
- Padrão de fábrica: 143
- Observação: só altera com o motor parado (cfg); mostrado em hexadecimal

## P0345 – Parada Prioritária HMI

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Opções: 0 = Inativo; 1 = Ativo

## P0349 – Nível para Alarme Ixt

- Faixa: 70 a 100 %
- Padrão de fábrica: 85 %
- Observação: só altera com o motor parado (cfg)

## P0352 – Config. do Ventilador Dissipador

- Faixa: 0 a 6
- Padrão de fábrica: 4
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Sempre desligado; 1 = Sempre ligado; 2 = Controle 60 °C; 3 = Controle 70 °C; 4 = Controle 60 °C RUN; 5 = Controle 70 °C RUN; 6 = Controle RUN+60 s

## P0357 – Tempo Falta Fase Rede

- Faixa: 0 a 60 s
- Padrão de fábrica: 0 s
- Observação: guardado, sem efeito na bancada

## P0360 – Histerese de Velocidade

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 10,0 %
- Observação: guardado, sem efeito na bancada

## P0361 – Tempo com Velocidade Diferente da Referência

- Faixa: 0,0 a 999,0 s
- Padrão de fábrica: 0,0 s
- Observação: guardado, sem efeito na bancada

## P0372 – Nível para Frenagem CC Sensorless

- Faixa: 0,0 a 90,0 %
- Padrão de fábrica: 40,0 %
- Observação: guardado, sem efeito na bancada

## P0397 – Configuração do Controle

- Faixa: 0 a 65535
- Padrão de fábrica: 3695
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada; mostrado em hexadecimal

## P0398 – Fator Serviço Motor

- Faixa: 1,00 a 1,50
- Padrão de fábrica: 1,00
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0399 – Rendimento Nom. Motor

- Faixa: 50,0 a 99,9 %
- Padrão de fábrica: 75,0 %
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0400 – Tensão Nom. Motor

- Faixa: 200 a 600 V
- Padrão de fábrica: 220 V
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0401 – Corrente Nom. Motor

- Faixa: 0,0 a 400,0 A
- Padrão de fábrica: 4,3 A
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0402 – Rotação Nom. Motor

- Faixa: 0 a 30000 rpm
- Padrão de fábrica: 1710 rpm
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0403 – Frequência Nom. Motor

- Faixa: 0 a 500 Hz
- Padrão de fábrica: 60 Hz
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0404 – Potência Nom. Motor

- Faixa: 0 a 27
- Padrão de fábrica: 5
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = 0,16 HP (0,12 kW); 1 = 0,25 HP (0,19 kW); 2 = 0,33 HP (0,25 kW); 3 = 0,50 HP (0,37 kW); 4 = 0,75 HP (0,55 kW); 5 = 1,00 HP (0,75 kW); 6 = 1,50 HP (1,10 kW); 7 = 2,00 HP (1,50 kW); 8 = 3,00 HP (2,20 kW); 9 = 4,00 HP (3,00 kW); 10 = 5,00 HP (3,70 kW); 11 = 5,50 HP (4,00 kW); 12 = 6,00 HP (4,50 kW); 13 = 7,50 HP (5,50 kW); 14 = 10,00 HP (7,50 kW); 15 = 12,50 HP (9,00 kW); 16 = 15,00 HP (11,00 kW); 17 = 20,00 HP (15,00 kW); 18 = 25,00 HP (18,50 kW); 19 = 30,00 HP (22,00 kW); 20 = 40,00 HP (30,00 kW); 21 = 50,00 HP (37,00 kW); 22 = 60,00 HP (45,00 kW); 23 = 75,00 HP (55,00 kW); 24 = 100,00 HP (75,00 kW); 25 = 125,00 HP (93,75 kW); 26 = 150,00 HP (112,50 kW); 27 = 175,00 HP (131,25 kW)

## P0405 – Número Pulsos Encoder

- Faixa: 100 a 9999
- Padrão de fábrica: 1024
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0406 – Ventilação do Motor

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Autoventilado; 1 = Independente

## P0407 – Fator Pot. Nom. Motor

- Faixa: 0,50 a 0,99
- Padrão de fábrica: 0,80
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0408 – Autoajuste

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: STARTUP
- Observação: só altera com o motor parado (cfg)
- Opções: 0 = Não; 1 = Sem Girar; 2 = Girar para Im; 3 = Girar para Tm; 4 = Estimar Tm

## P0409 – Resistência Estator

- Faixa: 0,01 a 99,99 Ω
- Padrão de fábrica: 3,50 Ω
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0410 – Corrente Magnetização

- Faixa: 0,0 a 100,0 A
- Padrão de fábrica: 0,0 A
- Grupos da HMI: MOTOR, STARTUP

## P0411 – Indutância Dispersão

- Faixa: 0,00 a 99,99 mH
- Padrão de fábrica: 0,00 mH
- Grupos da HMI: MOTOR, STARTUP
- Observação: só altera com o motor parado (cfg)

## P0412 – Constante Tr

- Faixa: 0,000 a 9,999 s
- Padrão de fábrica: 0,000 s
- Grupos da HMI: MOTOR, STARTUP

## P0413 – Constante Tm

- Faixa: 0,00 a 99,99 s
- Padrão de fábrica: 0,00 s
- Grupos da HMI: MOTOR, STARTUP

## P0431 – Número de Pólos

- Faixa: 2 a 48
- Padrão de fábrica: 6
- Grupos da HMI: STARTUP
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0435 – Constante Eletromotriz Ke

- Faixa: 0 a 6000
- Padrão de fábrica: 0
- Grupos da HMI: STARTUP
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0445 – Ganho de Ajuste do MTPA

- Faixa: 0,00 a 4,00
- Padrão de fábrica: 0,50
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0446 – Ganho Proporcional do MTPA

- Faixa: 0,00 a 5,00
- Padrão de fábrica: 0,50
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0447 – Ganho Integral do MTPA

- Faixa: 0,000 a 0,500
- Padrão de fábrica: 0,012
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0448 – Estabilizador da Corrente

- Faixa: 0,00 a 30,00
- Padrão de fábrica: 0,75
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0449 – Corrente I/f

- Faixa: 0,0 a 200,0 %
- Padrão de fábrica: 100,0 %
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0450 – Tempo da Pré-partida

- Faixa: 0,0 a 15,0 s
- Padrão de fábrica: 2,0 s
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0451 – Velocidade Rampa de Partida

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 8,0 %
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0452 – Filtro de Corrente DQ

- Faixa: 1 a 10000 ms
- Padrão de fábrica: 1 ms
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0453 – Tempo Rampa de Partida

- Faixa: 0,0 a 999,0 s
- Padrão de fábrica: 3,0 s
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0454 – Tensão Mínima do MTPA

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 70,0 %
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0455 – Corrente Frenagem CC

- Faixa: 0,0 a 200,0 %
- Padrão de fábrica: 20,0 %
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0456 – Ganho Proporcional I/f

- Faixa: 0,00 a 1,99
- Padrão de fábrica: 0,50
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0457 – Ganho Integral I/f

- Faixa: 0,000 a 1,999
- Padrão de fábrica: 0,010
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0458 – Velocidade de Atuação do Modo I/f

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 30,0 %
- Grupos da HMI: MOTOR
- Observação: guardado, sem efeito na bancada

## P0470 – Nível Corrente F0073

- Faixa: 100,0 a 250,0 %
- Padrão de fábrica: 200,0 %
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0471 – Constante Tempo F0073

- Faixa: 0 a 1000 ms
- Padrão de fábrica: 0 ms
- Grupos da HMI: MOTOR
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0510 – Unidade de Engenharia 1 SoftPLC

- Faixa: 0 a 58
- Padrão de fábrica: 10
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Nenhuma; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H; 20 = P0510; 21 = P0512; 22 = P0514; 23 = P0516; 24 = min; 25 = °F; 26 = bar; 27 = mbar; 28 = psi; 29 = Pa; 30 = kPa; 31 = MPa; 32 = mwc; 33 = mca; 34 = gal; 35 = l; 36 = in; 37 = ft; 38 = m3; 39 = ft3; 40 = gal/s; 41 = gal/min; 42 = gal/h; 43 = l/s; 44 = l/min; 45 = l/h; 46 = m/s; 47 = m/min; 48 = m/h; 49 = ft/s; 50 = ft/min; 51 = ft/h; 52 = m3/s; 53 = m3/min; 54 = m3/h; 55 = ft3/s; 56 = ft3/min; 57 = ft3/h; 58 = K

## P0511 – Ponto Decimal para Unidade de Engenharia 1 SoftPLC

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0512 – Unidade de Engenharia 2 SoftPLC

- Faixa: 0 a 58
- Padrão de fábrica: 10
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Nenhuma; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H; 20 = P0510; 21 = P0512; 22 = P0514; 23 = P0516; 24 = min; 25 = °F; 26 = bar; 27 = mbar; 28 = psi; 29 = Pa; 30 = kPa; 31 = MPa; 32 = mwc; 33 = mca; 34 = gal; 35 = l; 36 = in; 37 = ft; 38 = m3; 39 = ft3; 40 = gal/s; 41 = gal/min; 42 = gal/h; 43 = l/s; 44 = l/min; 45 = l/h; 46 = m/s; 47 = m/min; 48 = m/h; 49 = ft/s; 50 = ft/min; 51 = ft/h; 52 = m3/s; 53 = m3/min; 54 = m3/h; 55 = ft3/s; 56 = ft3/min; 57 = ft3/h; 58 = K

## P0513 – Ponto Decimal para Unidade de Engenharia 2 SoftPLC

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0514 – Unidade de Engenharia 3 SoftPLC

- Faixa: 0 a 58
- Padrão de fábrica: 13
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Nenhuma; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H; 20 = P0510; 21 = P0512; 22 = P0514; 23 = P0516; 24 = min; 25 = °F; 26 = bar; 27 = mbar; 28 = psi; 29 = Pa; 30 = kPa; 31 = MPa; 32 = mwc; 33 = mca; 34 = gal; 35 = l; 36 = in; 37 = ft; 38 = m3; 39 = ft3; 40 = gal/s; 41 = gal/min; 42 = gal/h; 43 = l/s; 44 = l/min; 45 = l/h; 46 = m/s; 47 = m/min; 48 = m/h; 49 = ft/s; 50 = ft/min; 51 = ft/h; 52 = m3/s; 53 = m3/min; 54 = m3/h; 55 = ft3/s; 56 = ft3/min; 57 = ft3/h; 58 = K

## P0515 – Ponto Decimal para Unidade de Engenharia 3 SoftPLC

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0516 – Unidade de Engenharia 4 SoftPLC

- Faixa: 0 a 58
- Padrão de fábrica: 13
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Nenhuma; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H; 20 = P0510; 21 = P0512; 22 = P0514; 23 = P0516; 24 = min; 25 = °F; 26 = bar; 27 = mbar; 28 = psi; 29 = Pa; 30 = kPa; 31 = MPa; 32 = mwc; 33 = mca; 34 = gal; 35 = l; 36 = in; 37 = ft; 38 = m3; 39 = ft3; 40 = gal/s; 41 = gal/min; 42 = gal/h; 43 = l/s; 44 = l/min; 45 = l/h; 46 = m/s; 47 = m/min; 48 = m/h; 49 = ft/s; 50 = ft/min; 51 = ft/h; 52 = m3/s; 53 = m3/min; 54 = m3/h; 55 = ft3/s; 56 = ft3/min; 57 = ft3/h; 58 = K

## P0517 – Ponto Decimal para Unidade de Engenharia 4 SoftPLC

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI, SPLC
- Observação: guardado, sem efeito na bancada
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0520 – Ganho Proporc. PID

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 1,000
- Observação: guardado, sem efeito na bancada

## P0521 – Ganho Integral PID

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,430
- Observação: guardado, sem efeito na bancada

## P0522 – Ganho Diferencial PID

- Faixa: 0,000 a 9,999
- Padrão de fábrica: 0,000
- Observação: guardado, sem efeito na bancada

## P0525 – Setpoint PID pela HMI

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Observação: guardado, sem efeito na bancada

## P0526 – Filtro Setpoint PID

- Faixa: 0 a 9999 ms
- Padrão de fábrica: 50 ms
- Observação: guardado, sem efeito na bancada

## P0527 – Tipo de Ação PID

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: guardado, sem efeito na bancada
- Opções: 0 = Direto; 1 = Reverso

## P0528 – Escala Indicação VP

- Faixa: 10 a 30000
- Padrão de fábrica: 1000
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0529 – Forma Indicação VP

- Faixa: 0 a 3
- Padrão de fábrica: 1
- Grupos da HMI: HMI
- Observação: guardado, sem efeito na bancada

## P0533 – Valor VPx

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 90,0 %
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0535 – Faixa p/ Acordar

- Faixa: 0,0 a 100,0 %
- Padrão de fábrica: 0,0 %
- Grupos da HMI: I/O
- Observação: guardado, sem efeito na bancada

## P0536 – Ajuste Autom. P0525

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0580 – Configuração "Fire Mode"

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Inativo; 1 = Ativo; 2 = Ativo / P0134; 3 = Ativo / P0581; 4 = Ativo / Desab. Geral

## P0581 – Setpoint do PID em "Fire Mode"

- Faixa: -100,0 a 100,0 %
- Padrão de fábrica: 100,0 %
- Observação: guardado, sem efeito na bancada

## P0582 – Configuração Auto-Reset

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0588 – Máximo Torque EOC

- Faixa: 0 a 85 %
- Padrão de fábrica: 0 %
- Grupos da HMI: MOTOR, NET
- Observação: guardado, sem efeito na bancada

## P0589 – Tensão Mínima EOC

- Faixa: 8 a 40 %
- Padrão de fábrica: 40 %
- Grupos da HMI: MOTOR, NET
- Observação: guardado, sem efeito na bancada

## P0590 – Velocidade Mínima EOC

- Faixa: 360 a 18000 rpm
- Padrão de fábrica: 600 rpm
- Grupos da HMI: MOTOR, NET
- Observação: guardado, sem efeito na bancada

## P0591 – Histerese EOC

- Faixa: 0 a 30 %
- Padrão de fábrica: 10 %
- Grupos da HMI: MOTOR, NET
- Observação: guardado, sem efeito na bancada

## P0613 – Revisão do Software

- Faixa: -32768 a 32767
- Padrão de fábrica: 1
- Grupos da HMI: READ
- Observação: somente leitura

## P0639 – Nível de Subtensão

- Faixa: 50,0 a 100,0 %
- Padrão de fábrica: 100,0 %
- Observação: só altera com o motor parado (cfg)

## P0680 – Estado Lógico

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; mostrado em hexadecimal

## P0681 – Velocidade 13 bits

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura

## P0682 – Controle Serial/USB

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada; mostrado em hexadecimal

## P0683 – Ref. Vel. Serial/USB

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0684 – Controle CO/DN/PB/Eth

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada; mostrado em hexadecimal

## P0685 – Ref. Vel. CO/DN/PB/Eth

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0690 – Estado Lógico 2

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; mostrado em hexadecimal

## P0695 – Valor para DOx

- Faixa: 0 a 31
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0696 – Valor 1 para AOx

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0697 – Valor 2 para AOx

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0698 – Valor 3 para AOx

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0700 – Protocolo CAN

- Faixa: 1 a 3
- Padrão de fábrica: 2
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada
- Opções: 1 = CANopen; 2 = DeviceNet; 3 = Reservado

## P0701 – Endereço CAN

- Faixa: 0 a 127
- Padrão de fábrica: 63
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0702 – Taxa Comunicação CAN

- Faixa: 0 a 8
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0703 – Reset de Bus Off

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0705 – Estado Controlador CAN

- Faixa: 0 a 6
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0706 – Telegramas CAN RX

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0707 – Telegramas CAN TX

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0708 – Contador de Bus Off

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0709 – Mensagens CAN Perdidas

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0710 – Instâncias I/O DeviceNet

- Faixa: 0 a 6
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0711 – Leitura #3 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0712 – Leitura #4 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0713 – Leitura #5 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0714 – Leitura #6 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0715 – Escrita #3 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0716 – Escrita #4 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0717 – Escrita #5 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0718 – Escrita #6 DeviceNet

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0719 – Estado Rede DeviceNet

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0720 – Estado Mestre DNet

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0721 – Estado Com. CANopen

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0722 – Estado Nó CANopen

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0740 – Estado Com. Profibus

- Faixa: 0 a 6
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0741 – Perfil Dados Profibus

- Faixa: 0 a 1
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0742 – Leitura #3 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0743 – Leitura #4 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0744 – Leitura #5 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0745 – Leitura #6 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0746 – Leitura #7 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0747 – Leitura #8 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0750 – Escrita #3 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0751 – Escrita #4 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0752 – Escrita #5 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0753 – Escrita #6 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0754 – Escrita #7 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0755 – Escrita #8 Profibus

- Faixa: 0 a 1199
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0760 – Inst. Hi Equip. BACnet

- Faixa: 0 a 419
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0761 – Inst. Lo Equip. BACnet

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0762 – Número Máx. de Mestre

- Faixa: 0 a 127
- Padrão de fábrica: 127
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0763 – Núm. Máx. Frames MS/TP

- Faixa: 1 a 65535
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0764 – Transmissão Msg I-AM

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0765 – Qtde Token Recebidos

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0766 – Número de Registradores para Enviar

- Faixa: 0 a 36
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0767 – Status dos Grupos

- Faixa: 0 a 15
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0768 – Grupo 1: Endereço da Fonte

- Faixa: 0 a 63
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0769 – Grupo 1: Registrador da Fonte

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0770 – Grupo 1: Registrador do Destino

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0771 – Grupo 1: Quantidade de Registradores

- Faixa: 0 a 6
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0772 – Grupo 2: Endereço da Fonte

- Faixa: 0 a 63
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0773 – Grupo 2: Registrador da Fonte

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0774 – Grupo 2: Registrador do Destino

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0775 – Grupo 2: Quantidade de Registradores

- Faixa: 0 a 6
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0776 – Grupo 3: Endereço da Fonte

- Faixa: 0 a 63
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0777 – Grupo 3: Registrador da Fonte

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0778 – Grupo 3: Registrador do Destino

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0779 – Grupo 3: Quantidade de Registradores

- Faixa: 0 a 6
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0780 – Grupo 4: Endereço da Fonte

- Faixa: 0 a 63
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0781 – Grupo 4: Registrador da Fonte

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0782 – Grupo 4: Registrador do Destino

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0783 – Grupo 4: Quantidade de Registradores

- Faixa: 0 a 6
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0796 – Endereço Superior Permitido

- Faixa: 0 a 63
- Padrão de fábrica: 63
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0797 – Número de Tokens Recebidos

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0798 – Próximo Endereço Detectado

- Faixa: 0 a 63
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0800 – Eth: Identificação do Módulo

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0801 – Eth: Estado da Comunicação

- Faixa: 0 a 8
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0803 – Eth: Taxa de Comunicação

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0805 – Eth: Perfil de Dados

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0806 – Eth: Timeout Modbus TCP

- Faixa: 0,0 a 65,5 s
- Padrão de fábrica: 0,0 s
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0810 – Eth: Config Endereço IP

- Faixa: 0 a 2
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada
- Opções: 0 = Parâmetros; 1 = DHCP; 2 = DCP

## P0811 – Eth: Endereço IP 1

- Faixa: 0 a 255
- Padrão de fábrica: 192
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0812 – Eth: Endereço IP 2

- Faixa: 0 a 255
- Padrão de fábrica: 168
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0813 – Eth: Endereço IP 3

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0814 – Eth: Endereço IP 4

- Faixa: 0 a 255
- Padrão de fábrica: 14
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0815 – Eth: CIDR Sub-rede

- Faixa: 1 a 31
- Padrão de fábrica: 24
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0816 – Eth: Gateway 1

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0817 – Eth: Gateway 2

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0818 – Eth: Gateway 3

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0819 – Eth: Gateway 4

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0820 – Eth: Leitura #3

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0821 – Eth: Leitura #4

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0822 – Eth: Leitura #5

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0823 – Eth: Leitura #6

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0824 – Eth: Leitura #7

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0825 – Eth: Leitura #8

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0826 – Eth: Leitura #9

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0827 – Eth: Leitura #10

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0828 – Eth: Leitura #11

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0829 – Eth: Leitura #12

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0830 – Eth: Leitura #13

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0831 – Eth: Leitura #14

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0835 – Eth: Escrita #3

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0836 – Eth: Escrita #4

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0837 – Eth: Escrita #5

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0838 – Eth: Escrita #6

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0839 – Eth: Escrita #7

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0840 – Eth: Escrita #8

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0841 – Eth: Escrita #9

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0842 – Eth: Escrita #10

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0843 – Eth: Escrita #11

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0844 – Eth: Escrita #12

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0845 – Eth: Escrita #13

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0846 – Eth: Escrita #14

- Faixa: 0 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0849 – Eth: Atualiza Configuração

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0856 – Eth: End. IP Atual 1

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0857 – Eth: End. IP Atual 2

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0858 – Eth: End. IP Atual 3

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0859 – Eth: End. IP Atual 4

- Faixa: 0 a 255
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0860 – MBTCP: Estado da Comunicação

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0863 – MBTCP: Conexões Ativas

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0865 – MBTCP: Porta TCP

- Faixa: 0 a 9999
- Padrão de fábrica: 502
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0869 – EIP: Estado do Mestre

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0870 – EIP: Estado da Comunicação

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0871 – EIP: Perfil de Dados

- Faixa: 0 a 10
- Padrão de fábrica: 8
- Grupos da HMI: NET
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P0886 – EIP: Topologia DLR

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0887 – EIP: Estado DLR

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0889 – Eth: Estado da Interface

- Faixa: 0 a 3
- Padrão de fábrica: 0
- Grupos da HMI: READ, NET
- Observação: somente leitura; guardado, sem efeito na bancada; mostrado em hexadecimal

## P0890 – Eth: Controle da Interface

- Faixa: 0 a 63
- Padrão de fábrica: 9
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada; mostrado em hexadecimal

## P0918 – Endereço Profibus

- Faixa: 1 a 126
- Padrão de fábrica: 1
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0922 – Sel. Teleg. Profibus

- Faixa: 2 a 8
- Padrão de fábrica: 2
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0963 – Taxa Comunic. Profibus

- Faixa: 0 a 11
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada

## P0967 – Palavra de Controle 1

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada; mostrado em hexadecimal

## P0968 – Palavra de Status 1

- Faixa: 0 a 65535
- Padrão de fábrica: 0
- Grupos da HMI: NET
- Observação: somente leitura; guardado, sem efeito na bancada; mostrado em hexadecimal

## P0990 – Nome Local Bluetooth

- Faixa: 0 a 9999
- Padrão de fábrica: 1234
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P0991 – Senha PIN Bluetooth

- Faixa: 0 a 9999
- Padrão de fábrica: 1234
- Grupos da HMI: NET
- Observação: guardado, sem efeito na bancada

## P1000 – Estado SoftPLC

- Faixa: 0 a 4
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: somente leitura; guardado, sem efeito na bancada
- Opções: 0 = Sem Aplicativo; 1 = Instal. Aplic.; 2 = Aplic. Incomp.; 3 = Aplic. Parado; 4 = Aplic. Rodando

## P1001 – Comando para SoftPLC

- Faixa: 0 a 5
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P1002 – Tempo Ciclo de Scan

- Faixa: 0 a 65535 ms
- Padrão de fábrica: 0 ms
- Grupos da HMI: SPLC
- Observação: somente leitura; guardado, sem efeito na bancada

## P1003 – Seleção do Aplicativo SoftPLC

- Faixa: 0 a 1
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: só altera com o motor parado (cfg); guardado, sem efeito na bancada

## P1004 – Ação para Aplicativo SoftPLC não Rodando

- Faixa: 0 a 2
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1008 – Erro de Lag

- Faixa: -9999 a 9999
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: somente leitura; guardado, sem efeito na bancada

## P1009 – Ganho de Posição

- Faixa: 0,0 a 6553,5
- Padrão de fábrica: 10,0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1010 – Parâmetro SoftPLC 1

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1011 – Parâmetro SoftPLC 2

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1012 – Parâmetro SoftPLC 3

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1013 – Parâmetro SoftPLC 4

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1014 – Parâmetro SoftPLC 5

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1015 – Parâmetro SoftPLC 6

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1016 – Parâmetro SoftPLC 7

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1017 – Parâmetro SoftPLC 8

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1018 – Parâmetro SoftPLC 9

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1019 – Parâmetro SoftPLC 10

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1020 – Parâmetro SoftPLC 11

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1021 – Parâmetro SoftPLC 12

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1022 – Parâmetro SoftPLC 13

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1023 – Parâmetro SoftPLC 14

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1024 – Parâmetro SoftPLC 15

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1025 – Parâmetro SoftPLC 16

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1026 – Parâmetro SoftPLC 17

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1027 – Parâmetro SoftPLC 18

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1028 – Parâmetro SoftPLC 19

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1029 – Parâmetro SoftPLC 20

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1030 – Parâmetro SoftPLC 21

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1031 – Parâmetro SoftPLC 22

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1032 – Parâmetro SoftPLC 23

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1033 – Parâmetro SoftPLC 24

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1034 – Parâmetro SoftPLC 25

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1035 – Parâmetro SoftPLC 26

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1036 – Parâmetro SoftPLC 27

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1037 – Parâmetro SoftPLC 28

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1038 – Parâmetro SoftPLC 29

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1039 – Parâmetro SoftPLC 30

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1040 – Parâmetro SoftPLC 31

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1041 – Parâmetro SoftPLC 32

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1042 – Parâmetro SoftPLC 33

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1043 – Parâmetro SoftPLC 34

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1044 – Parâmetro SoftPLC 35

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1045 – Parâmetro SoftPLC 36

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1046 – Parâmetro SoftPLC 37

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1047 – Parâmetro SoftPLC 38

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1048 – Parâmetro SoftPLC 39

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1049 – Parâmetro SoftPLC 40

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1050 – Parâmetro SoftPLC 41

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1051 – Parâmetro SoftPLC 42

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1052 – Parâmetro SoftPLC 43

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1053 – Parâmetro SoftPLC 44

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1054 – Parâmetro SoftPLC 45

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1055 – Parâmetro SoftPLC 46

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1056 – Parâmetro SoftPLC 47

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1057 – Parâmetro SoftPLC 48

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1058 – Parâmetro SoftPLC 49

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada

## P1059 – Parâmetro SoftPLC 50

- Faixa: -32768 a 32767
- Padrão de fábrica: 0
- Grupos da HMI: SPLC
- Observação: guardado, sem efeito na bancada
