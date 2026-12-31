<!-- simuladores: cfw500, estacao-bombeamento-tq01 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de cfw500 1.3.0.1 -->
# Parâmetros do CFW500 em rede EtherNet/IP e Modbus TCP

Parâmetros do CFW500 com módulo Ethernet (firmware V1.8X, modelo CFW500A04P3T4, 380-480 V / 4,3 A). Todo parâmetro trafega na rede como inteiro de 16 bits SEM casas decimais: P0100 = 10,0 s é lido/escrito como 100 (Modbus TCP, EtherNet/IP explícito classe A2h atributo 5 e palavras de I/O).

## P0000 – Acesso aos Parâmetros

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0

## P0001 – Referência Velocidade

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0002 – Velocidade de Saída

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0003 – Corrente do Motor

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 0,0 A
- Grupos: READ
- Observação: somente leitura

## P0004 – Tensão Barram. CC (Ud)

- Faixa: 0 a 2000 V (bruto na rede: 0 a 2000)
- Padrão: 0 V
- Grupos: READ
- Observação: somente leitura

## P0005 – Frequência de Saída

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,0 Hz
- Grupos: READ
- Observação: somente leitura

## P0006 – Estado do Inversor

- Faixa: 0 a 7 (bruto na rede: 0 a 7)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura
- Opções: 0 = Ready; 1 = Run; 2 = Subtensão; 3 = Falha; 4 = Autoajuste; 5 = Configuração; 6 = Frenagem CC; 7 = Estado Dormir

## P0007 – Tensão de Saída

- Faixa: 0 a 2000 V (bruto na rede: 0 a 2000)
- Padrão: 0 V
- Grupos: READ
- Observação: somente leitura

## P0009 – Torque no Motor

- Faixa: -1000,0 a 1000,0 % (bruto na rede: -10000 a 10000)
- Padrão: 0,0 %
- Grupos: READ
- Observação: somente leitura

## P0010 – Potência de Saída

- Faixa: 0,0 a 6553,5 kW (bruto na rede: 0 a 65535)
- Padrão: 0,0 kW
- Grupos: READ
- Observação: somente leitura

## P0011 – Fator de Potência

- Faixa: -1,00 a 1,00 (bruto na rede: -100 a 100)
- Padrão: 0,00
- Grupos: READ
- Observação: somente leitura

## P0012 – Estado DI8 a DI1

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: READ, I/O
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0013 – Estado DO5 a DO1

- Faixa: 0 a 31 (bruto na rede: 0 a 31)
- Padrão: 0
- Grupos: READ, I/O
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0014 – Valor de AO1

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0015 – Valor de AO2

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0016 – Valor de FO em %

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0017 – Valor de FO em Hz

- Faixa: 0 a 20000 Hz (bruto na rede: 0 a 20000)
- Padrão: 0 Hz
- Grupos: READ, I/O
- Observação: somente leitura

## P0018 – Valor de AI1

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0019 – Valor de AI2

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0020 – Valor de AI3

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0021 – Valor de FI em %

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: READ, I/O
- Observação: somente leitura

## P0022 – Valor de FI em Hz

- Faixa: 0 a 20000 Hz (bruto na rede: 0 a 20000)
- Padrão: 0 Hz
- Grupos: READ, I/O
- Observação: somente leitura

## P0023 – Versão de SW Princ.

- Faixa: 0,00 a 655,35 (bruto na rede: 0 a 65535)
- Padrão: 1,82
- Grupos: READ
- Observação: somente leitura

## P0024 – Versão de SW Sec.

- Faixa: 0,00 a 655,35 (bruto na rede: 0 a 65535)
- Padrão: 1,10
- Grupos: READ
- Observação: somente leitura

## P0027 – Config. Mod. Plug-in

- Faixa: 0 a 63 (bruto na rede: 0 a 63)
- Padrão: 11
- Grupos: READ
- Observação: somente leitura
- Opções: 0 = Sem Plug-in; 1 = CFW500-IOS; 2 = CFW500-IOD; 3 = CFW500-IOAD; 4 = CFW500-IOR; 5 = CFW500-CUSB; 6 = CFW500-CCAN; 7 = CFW500-CRS232; 8 = CFW500-CPDP; 9 = CFW500-CRS485; 11 = CFW500-CETH-IP/CEMB-TCP/CEPN-IO

## P0029 – Config. HW Potência

- Faixa: 0 a 63 (bruto na rede: 0 a 63)
- Padrão: 9
- Grupos: READ
- Observação: somente leitura
- Opções: 9 = 380-480 V / 4,3 A

## P0030 – Temp. Módulo Potência

- Faixa: -20 a 150 °C (bruto na rede: -20 a 150)
- Padrão: 25 °C
- Grupos: READ
- Observação: somente leitura

## P0037 – Sobrecarga Motor Ixt

- Faixa: 0 a 100 % (bruto na rede: 0 a 100)
- Padrão: 0 %
- Grupos: READ
- Observação: somente leitura

## P0040 – Variável Processo PID

- Faixa: 0,0 a 3000,0 (bruto na rede: 0 a 30000)
- Padrão: 0,0
- Grupos: READ
- Observação: somente leitura

## P0041 – Valor do Setpoint PID

- Faixa: 0,0 a 3000,0 (bruto na rede: 0 a 30000)
- Padrão: 0,0
- Grupos: READ
- Observação: somente leitura

## P0047 – Estado CONFIG

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0048 – Alarme Atual

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0049 – Falha Atual

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0050 – Última Falha

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0051 – Corrente Últ. Falha

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 0,0 A
- Grupos: READ
- Observação: somente leitura

## P0052 – Barram. CC Últ. Falha

- Faixa: 0 a 2000 V (bruto na rede: 0 a 2000)
- Padrão: 0 V
- Grupos: READ
- Observação: somente leitura

## P0053 – Frequência Últ. Falha

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,0 Hz
- Grupos: READ
- Observação: somente leitura

## P0054 – Temp. Últ. Falha

- Faixa: -20 a 150 °C (bruto na rede: -20 a 150)
- Padrão: 0 °C
- Grupos: READ
- Observação: somente leitura

## P0055 – Estado Lóg. Últ. Falha

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0060 – Segunda Falha

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0061 – Corrente 2ª Falha

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 0,0 A
- Grupos: READ
- Observação: somente leitura

## P0062 – Barram. CC 2ª Falha

- Faixa: 0 a 2000 V (bruto na rede: 0 a 2000)
- Padrão: 0 V
- Grupos: READ
- Observação: somente leitura

## P0063 – Frequência 2ª Falha

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,0 Hz
- Grupos: READ
- Observação: somente leitura

## P0064 – Temp. 2ª Falha

- Faixa: -20 a 150 °C (bruto na rede: -20 a 150)
- Padrão: 0 °C
- Grupos: READ
- Observação: somente leitura

## P0065 – Estado Lóg. 2ª Falha

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0070 – Terceira Falha

- Faixa: 0 a 999 (bruto na rede: 0 a 999)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura

## P0071 – Corrente 3ª Falha

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 0,0 A
- Grupos: READ
- Observação: somente leitura

## P0072 – Barram. CC 3ª Falha

- Faixa: 0 a 2000 V (bruto na rede: 0 a 2000)
- Padrão: 0 V
- Grupos: READ
- Observação: somente leitura

## P0073 – Frequência 3ª Falha

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,0 Hz
- Grupos: READ
- Observação: somente leitura

## P0074 – Temp. 3ª Falha

- Faixa: -20 a 150 °C (bruto na rede: -20 a 150)
- Padrão: 0 °C
- Grupos: READ
- Observação: somente leitura

## P0075 – Estado Lóg. 3ª Falha

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0100 – Tempo Aceleração

- Faixa: 0,1 a 999,0 s (bruto na rede: 1 a 9990)
- Padrão: 10,0 s
- Grupos: BASIC

## P0101 – Tempo Desaceleração

- Faixa: 0,1 a 999,0 s (bruto na rede: 1 a 9990)
- Padrão: 10,0 s
- Grupos: BASIC

## P0102 – Tempo Acel. 2ª Rampa

- Faixa: 0,1 a 999,0 s (bruto na rede: 1 a 9990)
- Padrão: 10,0 s

## P0103 – Tempo Desac. 2ª Rampa

- Faixa: 0,1 a 999,0 s (bruto na rede: 1 a 9990)
- Padrão: 10,0 s

## P0104 – Rampa S

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Observação: só altera com o motor parado
- Opções: 0 = Inativa; 1 = Ativa

## P0105 – Seleção 1ª/2ª Rampa

- Faixa: 0 a 6 (bruto na rede: 0 a 6)
- Padrão: 2
- Grupos: I/O
- Opções: 0 = 1ª Rampa; 1 = 2ª Rampa; 2 = DIx; 3 = Serial/USB; 4 = Reservado; 5 = CO/DN/DP; 6 = SoftPLC

## P0106 – Tempo da 3ª Rampa

- Faixa: 0,1 a 999,0 s (bruto na rede: 1 a 9990)
- Padrão: 5,0 s

## P0120 – Backup da Ref. Veloc.

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 1
- Opções: 0 = Inativo; 1 = Ativo; 2 = Backup por P0121

## P0121 – Referência via HMI

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 3,0 Hz

## P0122 – Referência JOG

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 5,0 Hz

## P0124 – Ref. 1 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 3,0 Hz

## P0125 – Ref. 2 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 10,0 Hz

## P0126 – Ref. 3 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 20,0 Hz

## P0127 – Ref. 4 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 30,0 Hz

## P0128 – Ref. 5 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 40,0 Hz

## P0129 – Ref. 6 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 50,0 Hz

## P0130 – Ref. 7 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 60,0 Hz

## P0131 – Ref. 8 Multispeed

- Faixa: -500,0 a 500,0 Hz (bruto na rede: -5000 a 5000)
- Padrão: 66,0 Hz

## P0133 – Velocidade Mínima

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 3,0 Hz
- Grupos: BASIC

## P0134 – Velocidade Máxima

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 66,0 Hz
- Grupos: BASIC

## P0135 – Corrente Máxima Saída

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 6,5 A
- Grupos: BASIC, MOTOR

## P0136 – Boost de Torque Manual

- Faixa: 0,0 a 30,0 % (bruto na rede: 0 a 300)
- Padrão: 3,0 %
- Grupos: BASIC, MOTOR

## P0137 – Boost de Torque Autom.

- Faixa: 0,0 a 30,0 % (bruto na rede: 0 a 300)
- Padrão: 0,0 %
- Grupos: MOTOR

## P0138 – Compensação Escorreg.

- Faixa: -10,0 a 10,0 % (bruto na rede: -100 a 100)
- Padrão: 0,0 %
- Grupos: MOTOR

## P0139 – Filtro Corrente Saída

- Faixa: 0 a 9999 ms (bruto na rede: 0 a 9999)
- Padrão: 50 ms

## P0140 – Filtro Comp. Escorreg.

- Faixa: 0 a 9999 ms (bruto na rede: 0 a 9999)
- Padrão: 500 ms

## P0142 – Tensão Saída Máxima

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 100,0 %
- Observação: só altera com o motor parado

## P0143 – Tensão Saída Intermed.

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 66,7 %
- Observação: só altera com o motor parado

## P0144 – Tensão Saída Mínima

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 33,3 %
- Observação: só altera com o motor parado

## P0145 – Freq. Início Enf. Campo

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 60,0 Hz
- Observação: só altera com o motor parado

## P0146 – Freq. Saída Intermed.

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 40,0 Hz
- Observação: só altera com o motor parado

## P0147 – Freq. Saída Baixa

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 20,0 Hz
- Observação: só altera com o motor parado

## P0150 – Tipo Regul. Ud V/f

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 0
- Grupos: MOTOR
- Observação: só altera com o motor parado
- Opções: 0 = Hold_Ud e Desac_LC; 1 = Acel_Ud e Desac_LC; 2 = Hold_Ud e Hold_LC; 3 = Acel_Ud e Hold_LC

## P0151 – Nível Regul. Barram. CC

- Faixa: 339 a 1200 V (bruto na rede: 339 a 1200)
- Padrão: 800 V
- Grupos: MOTOR

## P0152 – Ganho Prop. Regul. Ud

- Faixa: 0,00 a 9,99 (bruto na rede: 0 a 999)
- Padrão: 1,50
- Grupos: MOTOR

## P0153 – Nível Frenagem Reost.

- Faixa: 339 a 1200 V (bruto na rede: 339 a 1200)
- Padrão: 750 V
- Grupos: MOTOR

## P0156 – Corr. Sobrecarga Vel.Nom.

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 4,7 A
- Grupos: MOTOR

## P0157 – Corr. Sobrecarga 50 %

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 4,3 A
- Grupos: MOTOR

## P0158 – Corr. Sobrecarga 5 %

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 3,4 A
- Grupos: MOTOR

## P0178 – Fluxo Nominal

- Faixa: 0,0 a 150,0 % (bruto na rede: 0 a 1500)
- Padrão: 100,0 %
- Grupos: MOTOR

## P0200 – Senha

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: HMI

## P0202 – Tipo de Controle

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 0
- Grupos: STARTUP
- Observação: só altera com o motor parado
- Opções: 0 = V/f; 1 = Sem Função; 2 = Sem Função; 3 = Sem Função; 4 = Sem Função; 5 = VVW

## P0203 – Sel. Função Especial

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 0
- Observação: só altera com o motor parado
- Opções: 0 = Nenhuma; 1 = PID via AI1; 2 = PID via AI3; 3 = PID via FI

## P0204 – Carrega/Salva Parâm.

- Faixa: 0 a 15 (bruto na rede: 0 a 15)
- Padrão: 0
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 5 = Carrega WEG 60 Hz; 6 = Carrega WEG 50 Hz; 7 = Carrega Usuário 1; 8 = Carrega Usuário 2; 9 = Salva Usuário 1; 10 = Salva Usuário 2; 11 = Carrega Padrão SoftPLC

## P0205 – Parâmetro Display Princ.

- Faixa: 0 a 1500 (bruto na rede: 0 a 1500)
- Padrão: 2
- Grupos: HMI

## P0206 – Parâmetro Display Secund.

- Faixa: 0 a 1500 (bruto na rede: 0 a 1500)
- Padrão: 1
- Grupos: HMI

## P0207 – Parâmetro para Barra

- Faixa: 0 a 1500 (bruto na rede: 0 a 1500)
- Padrão: 3
- Grupos: HMI

## P0208 – Referência Nominal

- Faixa: 1 a 65535 (bruto na rede: 1 a 65535)
- Padrão: 600
- Grupos: HMI

## P0209 – Unidade Eng. Ref.

- Faixa: 0 a 19 (bruto na rede: 0 a 19)
- Padrão: 13
- Grupos: HMI
- Opções: 0 = Sem Unidade; 1 = V; 2 = A; 3 = rpm; 4 = s; 5 = ms; 6 = N; 7 = m; 8 = Nm; 9 = mA; 10 = %; 11 = °C; 12 = CV; 13 = Hz; 14 = HP; 15 = h; 16 = W; 17 = kW; 18 = kWh; 19 = H

## P0210 – Forma Indicação Ref.

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 1
- Grupos: HMI
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0213 – Fator Escala da Barra

- Faixa: 1 a 65535 (bruto na rede: 1 a 65535)
- Padrão: 43
- Grupos: HMI

## P0216 – Iluminação HMI

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 1
- Grupos: HMI
- Observação: só altera com o motor parado
- Opções: 0 = Desliga; 1 = Liga

## P0217 – Frequência para Dormir

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,0 Hz

## P0218 – Tempo para Dormir

- Faixa: 0 a 999 s (bruto na rede: 0 a 999)
- Padrão: 0 s

## P0220 – Seleção LOC/REM

- Faixa: 0 a 11 (bruto na rede: 0 a 11)
- Padrão: 2
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sempre Local; 1 = Sempre Remoto; 2 = Tecla HMI (LOC); 3 = Tecla HMI (REM); 4 = Entrada Digital (DIx); 5 = Serial/USB (LOC); 6 = Serial/USB (REM); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (LOC); 10 = CO/DN/PB/Eth (REM); 11 = SoftPLC

## P0221 – Sel. Referência LOC

- Faixa: 0 a 17 (bruto na rede: 0 a 17)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Teclas HMI; 1 = AI1; 2 = AI2; 3 = AI3; 4 = FI; 5 = AI1 + AI2 > 0; 6 = AI1 + AI2; 7 = E.P.; 8 = Multispeed; 9 = Serial/USB; 10 = Sem Função; 11 = CO/DN/PB/Eth; 12 = SoftPLC; 13 = Sem Função; 14 = AI1 > 0; 15 = AI2 > 0; 16 = AI3 > 0; 17 = FI > 0

## P0222 – Sel. Referência REM

- Faixa: 0 a 17 (bruto na rede: 0 a 17)
- Padrão: 1
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Teclas HMI; 1 = AI1; 2 = AI2; 3 = AI3; 4 = FI; 5 = AI1 + AI2 > 0; 6 = AI1 + AI2; 7 = E.P.; 8 = Multispeed; 9 = Serial/USB; 10 = Sem Função; 11 = CO/DN/PB/Eth; 12 = SoftPLC; 13 = Sem Função; 14 = AI1 > 0; 15 = AI2 > 0; 16 = AI3 > 0; 17 = FI > 0

## P0223 – Seleção Giro LOC

- Faixa: 0 a 12 (bruto na rede: 0 a 12)
- Padrão: 2
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Horário; 1 = Anti-horário; 2 = Tecla HMI (H); 3 = Teclas HMI (AH); 4 = DIx; 5 = Serial/USB (H); 6 = Serial/USB (AH); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (H); 10 = CO/DN/PB/Eth (AH); 11 = Sem Função; 12 = SoftPLC

## P0224 – Seleção Gira/Para LOC

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Tecla HMI; 1 = DIx; 2 = Serial/USB; 3 = Sem Função; 4 = CO/DN/PB/Eth; 5 = SoftPLC

## P0225 – Seleção JOG LOC

- Faixa: 0 a 6 (bruto na rede: 0 a 6)
- Padrão: 1
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Inativo; 1 = Teclas HMI; 2 = DIx; 3 = Serial/USB; 4 = Sem Função; 5 = CO/DN/PB/Eth; 6 = SoftPLC

## P0226 – Seleção Giro REM

- Faixa: 0 a 12 (bruto na rede: 0 a 12)
- Padrão: 4
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Horário; 1 = Anti-horário; 2 = Tecla HMI (H); 3 = Teclas HMI (AH); 4 = DIx; 5 = Serial/USB (H); 6 = Serial/USB (AH); 7 = Sem Função; 8 = Sem Função; 9 = CO/DN/PB/Eth (H); 10 = CO/DN/PB/Eth (AH); 11 = Sem Função; 12 = SoftPLC

## P0227 – Seleção Gira/Para REM

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 1
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Tecla HMI; 1 = DIx; 2 = Serial/USB; 3 = Sem Função; 4 = CO/DN/PB/Eth; 5 = SoftPLC

## P0228 – Seleção JOG REM

- Faixa: 0 a 6 (bruto na rede: 0 a 6)
- Padrão: 2
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Inativo; 1 = Teclas HMI; 2 = DIx; 3 = Serial/USB; 4 = Sem Função; 5 = CO/DN/PB/Eth; 6 = SoftPLC

## P0229 – Seleção Modo Parada

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Por Rampa; 1 = Por Inércia; 2 = Parada Rápida

## P0230 – Zona Morta (AIs)

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Inativa; 1 = Ativa

## P0231 – Função do Sinal AI1

- Faixa: 0 a 15 (bruto na rede: 0 a 15)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Ref. Veloc.; 4 = PTC; 7 = Uso SoftPLC

## P0232 – Ganho da Entrada AI1

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0233 – Sinal da Entrada AI1

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA; 4 = -10 a +10 V

## P0234 – Offset da Entrada AI1

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: I/O

## P0235 – Filtro da Entrada AI1

- Faixa: 0,00 a 16,00 s (bruto na rede: 0 a 1600)
- Padrão: 0,00 s
- Grupos: I/O

## P0236 – Função do Sinal AI2

- Faixa: 0 a 15 (bruto na rede: 0 a 15)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Ref. Veloc.; 4 = PTC; 7 = Uso SoftPLC

## P0237 – Ganho da Entrada AI2

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0238 – Sinal da Entrada AI2

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA; 4 = -10 a +10 V

## P0239 – Offset da Entrada AI2

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: I/O

## P0240 – Filtro da Entrada AI2

- Faixa: 0,00 a 16,00 s (bruto na rede: 0 a 1600)
- Padrão: 0,00 s
- Grupos: I/O

## P0241 – Função do Sinal AI3

- Faixa: 0 a 15 (bruto na rede: 0 a 15)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Ref. Veloc.; 4 = PTC; 7 = Uso SoftPLC

## P0242 – Ganho da Entrada AI3

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0243 – Sinal da Entrada AI3

- Faixa: 0 a 4 (bruto na rede: 0 a 4)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = 0 a 10 V / 20 mA; 1 = 4 a 20 mA; 2 = 10 V / 20 mA a 0; 3 = 20 a 4 mA; 4 = -10 a +10 V

## P0244 – Offset da Entrada AI3

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: I/O

## P0245 – Filtro da Entrada AI3

- Faixa: 0,00 a 16,00 s (bruto na rede: 0 a 1600)
- Padrão: 0,00 s
- Grupos: I/O

## P0246 – Entrada em Freq. FI

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = Inativa; 1 = Ativa

## P0247 – Ganho da Entrada FI

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0248 – Entrada FI Mínima

- Faixa: 10 a 20000 Hz (bruto na rede: 10 a 20000)
- Padrão: 10 Hz
- Grupos: I/O

## P0249 – Offset da Entrada FI

- Faixa: -100,0 a 100,0 % (bruto na rede: -1000 a 1000)
- Padrão: 0,0 %
- Grupos: I/O

## P0250 – Entrada FI Máxima

- Faixa: 10 a 20000 Hz (bruto na rede: 10 a 20000)
- Padrão: 10000 Hz
- Grupos: I/O

## P0251 – Função da Saída AO1

- Faixa: 0 a 28 (bruto na rede: 0 a 28)
- Padrão: 2
- Grupos: I/O
- Opções: 0 = Ref. Veloc.; 2 = Veloc. Real; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 9 = Setpoint PID; 11 = Torque Motor; 12 = SoftPLC; 15 = Desabilita F.O.; 16 = Ixt Motor; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698

## P0252 – Ganho da Saída AO1

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0253 – Sinal da Saída AO1

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = 0 a 10 V; 1 = 0 a 20 mA; 2 = 4 a 20 mA; 3 = 10 a 0 V; 4 = 20 a 0 mA; 5 = 20 a 4 mA

## P0254 – Função da Saída AO2

- Faixa: 0 a 28 (bruto na rede: 0 a 28)
- Padrão: 5
- Grupos: I/O
- Opções: 0 = Ref. Veloc.; 2 = Veloc. Real; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 9 = Setpoint PID; 11 = Torque Motor; 12 = SoftPLC; 15 = Desabilita F.O.; 16 = Ixt Motor; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698

## P0255 – Ganho da Saída AO2

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0256 – Sinal da Saída AO2

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = 0 a 10 V; 1 = 0 a 20 mA; 2 = 4 a 20 mA; 3 = 10 a 0 V; 4 = 20 a 0 mA; 5 = 20 a 4 mA

## P0257 – Função da Saída FO

- Faixa: 0 a 28 (bruto na rede: 0 a 28)
- Padrão: 15
- Grupos: I/O
- Opções: 0 = Ref. Veloc.; 2 = Veloc. Real; 5 = Corrente Saída; 6 = Var. Processo; 7 = Corrente Ativa; 9 = Setpoint PID; 11 = Torque Motor; 12 = SoftPLC; 15 = Desabilita F.O.; 16 = Ixt Motor; 18 = Conteúdo P0696; 19 = Conteúdo P0697; 20 = Conteúdo P0698

## P0258 – Ganho Saída FO

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000
- Grupos: I/O

## P0259 – Saída FO Mínima

- Faixa: 10 a 20000 Hz (bruto na rede: 10 a 20000)
- Padrão: 10 Hz
- Grupos: I/O

## P0260 – Saída FO Máxima

- Faixa: 10 a 20000 Hz (bruto na rede: 10 a 20000)
- Padrão: 10000 Hz
- Grupos: I/O

## P0263 – Função da Entrada DI1

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 1
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0264 – Função da Entrada DI2

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 8
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0265 – Função da Entrada DI3

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 20
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0266 – Função da Entrada DI4

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 10
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0267 – Função da Entrada DI5

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0268 – Função da Entrada DI6

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0269 – Função da Entrada DI7

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0270 – Função da Entrada DI8

- Faixa: 0 a 46 (bruto na rede: 0 a 46)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Sem Função; 1 = Gira/Para; 2 = Habilita Geral; 3 = Parada Rápida; 4 = Avanço; 5 = Retorno; 6 = Start; 7 = Stop; 8 = Sentido de Giro Horário; 9 = LOC/REM; 10 = JOG; 11 = Acelera E.P.; 12 = Desacelera E.P.; 13 = Multispeed; 14 = 2ª Rampa; 18 = Sem Alarme Ext.; 19 = Sem Falha Ext.; 20 = Reset de Falha; 21 = SoftPLC; 22 = Man./Auto PID; 24 = Desab. Flying Start; 26 = Bloqueia Prog.; 27 = Carrega Usuário 1; 28 = Carrega Usuário 2; 29 = PTC; 32 = Multispeed 2ª Rampa; 33 = Ac. E.P. 2ª Rampa; 34 = De. E.P. 2ª Rampa; 35 = Avanço 2ª Rampa; 36 = Retorno 2ª Rampa; 37 = Liga / Ac. E.P.; 38 = De. E.P. / Desl.

## P0271 – Sinal das DIs

- Faixa: 0 a 8 (bruto na rede: 0 a 8)
- Padrão: 0
- Grupos: I/O
- Observação: só altera com o motor parado
- Opções: 0 = Todas DIx são NPN; 1 = (DI1) PNP; 2 = (DI1..DI2) PNP; 3 = (DI1..DI3) PNP; 4 = (DI1..DI4) PNP; 5 = (DI1..DI5) PNP; 6 = (DI1..DI6) PNP; 7 = (DI1..DI7) PNP; 8 = Todas DIx são PNP

## P0275 – Função da Saída DO1

- Faixa: 0 a 44 (bruto na rede: 0 a 44)
- Padrão: 13
- Grupos: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 16 = Sem F0021/22; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme

## P0276 – Função da Saída DO2

- Faixa: 0 a 44 (bruto na rede: 0 a 44)
- Padrão: 2
- Grupos: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 16 = Sem F0021/22; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme

## P0277 – Função da Saída DO3

- Faixa: 0 a 44 (bruto na rede: 0 a 44)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 16 = Sem F0021/22; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme

## P0278 – Função da Saída DO4

- Faixa: 0 a 44 (bruto na rede: 0 a 44)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 16 = Sem F0021/22; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme

## P0279 – Função da Saída DO5

- Faixa: 0 a 44 (bruto na rede: 0 a 44)
- Padrão: 0
- Grupos: I/O
- Opções: 0 = Sem Função; 1 = F* > Fx; 2 = F > Fx; 3 = F < Fx; 4 = F = F*; 6 = Is > Ix; 7 = Is < Ix; 8 = Torque > Tx; 9 = Torque < Tx; 10 = Remoto; 11 = Run; 12 = Ready; 13 = Sem Falha; 14 = Sem F0070; 16 = Sem F0021/22; 18 = Sem F0072; 19 = 4-20 mA OK; 20 = Conteúdo P0695; 21 = Sent. Horário; 22 = V. Proc. > VPx; 23 = V. Proc. < VPx; 24 = Ride-Through; 25 = Pré-Carga OK; 26 = Com Falha; 28 = SoftPLC; 35 = Sem Alarme; 36 = Sem Falha/Alarme

## P0287 – Histerese Fx

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 0,5 Hz
- Grupos: I/O

## P0288 – Velocidade Fx

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 3,0 Hz
- Grupos: I/O

## P0290 – Corrente Ix

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 4,3 A
- Grupos: I/O

## P0293 – Torque Tx

- Faixa: 0 a 200 % (bruto na rede: 0 a 200)
- Padrão: 100 %
- Grupos: I/O

## P0295 – Corr. Nom. Inv.

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 4,3 A
- Grupos: READ
- Observação: somente leitura

## P0296 – Tensão Nominal Rede

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 1
- Grupos: READ
- Observação: somente leitura; só altera com o motor parado
- Opções: 0 = 200 - 240 V; 1 = 380 - 480 V; 2 = 500 - 600 V

## P0297 – Freq. de Chaveamento

- Faixa: 2500 a 15000 Hz (bruto na rede: 2500 a 15000)
- Padrão: 5000 Hz

## P0299 – Tempo Frenag. Partida

- Faixa: 0,0 a 15,0 s (bruto na rede: 0 a 150)
- Padrão: 0,0 s

## P0300 – Tempo Frenagem Parada

- Faixa: 0,0 a 15,0 s (bruto na rede: 0 a 150)
- Padrão: 0,0 s

## P0301 – Frequência de Início

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 3,0 Hz

## P0302 – Tensão Frenagem CC

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 20,0 %

## P0303 – Frequência Evitada 1

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 20,0 Hz

## P0304 – Frequência Evitada 2

- Faixa: 0,0 a 500,0 Hz (bruto na rede: 0 a 5000)
- Padrão: 30,0 Hz

## P0306 – Faixa Evitada

- Faixa: 0,0 a 25,0 Hz (bruto na rede: 0 a 250)
- Padrão: 0,0 Hz

## P0308 – Endereço Serial

- Faixa: 1 a 247 (bruto na rede: 1 a 247)
- Padrão: 1
- Grupos: NET

## P0310 – Taxa Comunic. Serial

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 1
- Grupos: NET
- Opções: 0 = 9600 bits/s; 1 = 19200 bits/s; 2 = 38400 bits/s

## P0311 – Config. Bytes Serial

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 1
- Grupos: NET
- Opções: 0 = 8 bits, sem, 1; 1 = 8 bits, par, 1; 2 = 8 bits, ímp, 1; 3 = 8 bits, sem, 2; 4 = 8 bits, par, 2; 5 = 8 bits, ímp, 2

## P0312 – Protocolo Serial

- Faixa: 0 a 13 (bruto na rede: 0 a 13)
- Padrão: 2
- Grupos: NET
- Observação: só altera com o motor parado
- Opções: 0 = HMIR; 2 = Modbus RTU; 5 = Mestre RTU; 6 = HMIR + Modbus RTU; 7 = Modbus RTU (2); 12 = HMI/Mestre RTU; 13 = Mestre RTU (2)

## P0313 – Ação p/ Erro Comunic.

- Faixa: 0 a 5 (bruto na rede: 0 a 5)
- Padrão: 1
- Grupos: NET
- Opções: 0 = Inativo; 1 = Para por Rampa; 2 = Desab. Geral; 3 = Vai para LOC; 4 = LOC Mantém Hab; 5 = Causa Falha

## P0314 – Watchdog Serial

- Faixa: 0,0 a 999,0 s (bruto na rede: 0 a 9990)
- Padrão: 0,0 s
- Grupos: NET

## P0316 – Estado Interf. Serial

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura
- Opções: 0 = Inativo; 1 = Ativo; 2 = Erro Watchdog

## P0320 – Flying Start/Ride-Through

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 0
- Observação: só altera com o motor parado
- Opções: 0 = Inativas; 1 = Flying Start (FS); 2 = FS / RT; 3 = Ride-Through (RT)

## P0331 – Rampa de Tensão FS e RT

- Faixa: 0,2 a 60,0 s (bruto na rede: 2 a 600)
- Padrão: 2,0 s

## P0340 – Tempo Auto-Reset

- Faixa: 0 a 255 s (bruto na rede: 0 a 255)
- Padrão: 0 s

## P0343 – Máscara Falha/Alarme

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 7
- Observação: só altera com o motor parado; palavra de bits (hexadecimal)

## P0349 – Nível para Alarme Ixt

- Faixa: 70 a 100 % (bruto na rede: 70 a 100)
- Padrão: 85 %
- Observação: só altera com o motor parado

## P0397 – Configuração do Controle

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 11
- Observação: só altera com o motor parado; palavra de bits (hexadecimal)

## P0399 – Rendimento Nom. Motor

- Faixa: 50,0 a 99,9 % (bruto na rede: 500 a 999)
- Padrão: 75,0 %
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0400 – Tensão Nom. Motor

- Faixa: 200 a 600 V (bruto na rede: 200 a 600)
- Padrão: 380 V
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0401 – Corrente Nom. Motor

- Faixa: 0,0 a 200,0 A (bruto na rede: 0 a 2000)
- Padrão: 4,3 A
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0402 – Velocidade Nom. Motor

- Faixa: 0 a 30000 rpm (bruto na rede: 0 a 30000)
- Padrão: 1710 rpm
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0403 – Frequência Nom. Motor

- Faixa: 0 a 500 Hz (bruto na rede: 0 a 500)
- Padrão: 60 Hz
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0404 – Potência Nom. Motor

- Faixa: 0 a 19 (bruto na rede: 0 a 19)
- Padrão: 7
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado
- Opções: 0 = 0,16 HP (0,12 kW); 1 = 0,25 HP (0,19 kW); 2 = 0,33 HP (0,25 kW); 3 = 0,50 HP (0,37 kW); 4 = 0,75 HP (0,55 kW); 5 = 1,00 HP (0,75 kW); 6 = 1,50 HP (1,10 kW); 7 = 2,00 HP (1,50 kW); 8 = 3,00 HP (2,20 kW); 9 = 4,00 HP (3,00 kW); 10 = 5,00 HP (3,70 kW); 11 = 5,50 HP (4,00 kW); 12 = 6,00 HP (4,50 kW); 13 = 7,50 HP (5,50 kW); 14 = 10,00 HP (7,50 kW); 15 = 12,50 HP (9,00 kW); 16 = 15,00 HP (11,00 kW); 17 = 20,00 HP (15,00 kW); 18 = 25,00 HP (18,50 kW); 19 = 30,00 HP (22,00 kW)

## P0407 – Fator Pot. Nom. Motor

- Faixa: 0,50 a 0,99 (bruto na rede: 50 a 99)
- Padrão: 0,80
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0408 – Autoajuste

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: STARTUP
- Observação: só altera com o motor parado
- Opções: 0 = Não; 1 = Sim

## P0409 – Resistência Estator

- Faixa: 0,01 a 99,99 Ω (bruto na rede: 1 a 9999)
- Padrão: 3,50 Ω
- Grupos: MOTOR, STARTUP
- Observação: só altera com o motor parado

## P0520 – Ganho Proporc. PID

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 1,000

## P0521 – Ganho Integral PID

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 0,430

## P0522 – Ganho Diferencial PID

- Faixa: 0,000 a 9,999 (bruto na rede: 0 a 9999)
- Padrão: 0,000

## P0525 – Setpoint PID pela HMI

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 0,0 %

## P0526 – Filtro Setpoint PID

- Faixa: 0 a 9999 ms (bruto na rede: 0 a 9999)
- Padrão: 50 ms

## P0527 – Tipo de Ação PID

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Opções: 0 = Direto; 1 = Reverso

## P0528 – Escala Indicação VP

- Faixa: 10 a 30000 (bruto na rede: 10 a 30000)
- Padrão: 1000
- Grupos: HMI

## P0529 – Forma Indicação VP

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 1
- Grupos: HMI
- Opções: 0 = wxyz; 1 = wxy.z; 2 = wx.yz; 3 = w.xyz

## P0533 – Valor VPx

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 90,0 %
- Grupos: I/O

## P0535 – Faixa p/ Acordar

- Faixa: 0,0 a 100,0 % (bruto na rede: 0 a 1000)
- Padrão: 0,0 %
- Grupos: I/O

## P0536 – Ajuste Autom. P0525

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Observação: só altera com o motor parado
- Opções: 0 = Inativo; 1 = Ativo

## P0680 – Estado Lógico

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0681 – Velocidade 13 bits

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura

## P0682 – Controle Serial/USB

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: NET
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0683 – Ref. Vel. Serial/USB

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura

## P0684 – Controle CO/DN/PB/Eth

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede; palavra de bits (hexadecimal)

## P0685 – Ref.Vel. CO/DN/PB/Eth

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede

## P0690 – Estado Lógico 2

- Faixa: 0 a 65535 (bruto na rede: 0 a 65535)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura; palavra de bits (hexadecimal)

## P0695 – Valor para DOx

- Faixa: 0 a 31 (bruto na rede: 0 a 31)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede; palavra de bits (hexadecimal)

## P0696 – Valor 1 para AOx

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede

## P0697 – Valor 2 para AOx

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede

## P0698 – Valor 3 para AOx

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: READ, NET
- Observação: só pode ser escrito pela rede

## P0700 – Protocolo CAN

- Faixa: 1 a 2 (bruto na rede: 1 a 2)
- Padrão: 2
- Grupos: NET
- Opções: 1 = CANopen; 2 = DeviceNet

## P0701 – Endereço CAN

- Faixa: 0 a 127 (bruto na rede: 0 a 127)
- Padrão: 63
- Grupos: NET

## P0702 – Taxa Comunicação CAN

- Faixa: 0 a 8 (bruto na rede: 0 a 8)
- Padrão: 0
- Grupos: NET

## P0703 – Reset de Bus Off

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: NET
- Opções: 0 = Manual; 1 = Automático

## P0705 – Estado Controlador CAN

- Faixa: 0 a 6 (bruto na rede: 0 a 6)
- Padrão: 6
- Grupos: READ, NET
- Observação: somente leitura
- Opções: 0 = Inativo; 1 = Auto-baud; 2 = CAN Ativo; 3 = Warning; 4 = Error Passive; 5 = Bus Off; 6 = Não Alimentado

## P0799 – Eth:Habilita protocolos

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado; palavra de bits (hexadecimal)

## P0800 – Eth:Ident do Módulo

- Faixa: 0 a 3 (bruto na rede: 0 a 3)
- Padrão: 2
- Grupos: READ, NET
- Observação: somente leitura
- Opções: 0 = Não Identifica; 1 = Modbus TCP; 2 = EtherNet/IP; 3 = PROFINET IO

## P0801 – Eth:Estado Comunicac

- Faixa: 0 a 8 (bruto na rede: 0 a 8)
- Padrão: 0
- Grupos: READ, NET
- Observação: somente leitura
- Opções: 0 = Setup; 1 = Init; 2 = Wait Comm; 3 = Idle; 4 = Data Active; 5 = Error; 6 = Reservado; 7 = Exception; 8 = Erro de Acesso

## P0803 – Eth:Taxa Comunicação

- Faixa: 0 a 4 (bruto na rede: 0 a 4)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado
- Opções: 0 = Auto; 1 = 10Mbit, half; 2 = 10Mbit, full; 3 = 100Mbit, half; 4 = 100Mbit, full

## P0806 – Eth:Timeout ModbusTCP

- Faixa: 0,0 a 65,5 s (bruto na rede: 0 a 655)
- Padrão: 0,0 s
- Grupos: NET
- Observação: só altera com o motor parado

## P0810 – Eth:Config EndereçoIP

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 1
- Grupos: NET
- Observação: só altera com o motor parado
- Opções: 0 = Parâmetros; 1 = DHCP; 2 = DCP

## P0811 – Eth:Endereço IP 1

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 192
- Grupos: NET
- Observação: só altera com o motor parado

## P0812 – Eth:Endereço IP 2

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 168
- Grupos: NET
- Observação: só altera com o motor parado

## P0813 – Eth:Endereço IP 3

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0814 – Eth:Endereço IP 4

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 14
- Grupos: NET
- Observação: só altera com o motor parado

## P0815 – Eth:CIDR Sub-rede

- Faixa: 1 a 31 (bruto na rede: 1 a 31)
- Padrão: 24
- Grupos: NET
- Observação: só altera com o motor parado

## P0816 – Eth:Gateway 1

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0817 – Eth:Gateway 2

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0818 – Eth:Gateway 3

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0819 – Eth:Gateway 4

- Faixa: 0 a 255 (bruto na rede: 0 a 255)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0820 – Eth:Leitura #3

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0821 – Eth:Leitura #4

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0822 – Eth:Leitura #5

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0823 – Eth:Leitura #6

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0824 – Eth:Leitura #7

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0825 – Eth:Leitura #8

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0826 – Eth:Leitura #9

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0827 – Eth:Leitura #10

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0828 – Eth:Leitura #11

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0829 – Eth:Leitura #12

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0830 – Eth:Leitura #13

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0831 – Eth:Leitura #14

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0835 – Eth:Escrita #3

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0836 – Eth:Escrita #4

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0837 – Eth:Escrita #5

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0838 – Eth:Escrita #6

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0839 – Eth:Escrita #7

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0840 – Eth:Escrita #8

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0841 – Eth:Escrita #9

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0842 – Eth:Escrita #10

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0843 – Eth:Escrita #11

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0844 – Eth:Escrita #12

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0845 – Eth:Escrita #13

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0846 – Eth:Escrita #14

- Faixa: 0 a 9999 (bruto na rede: 0 a 9999)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado

## P0849 – Eth:Atualiza Config.

- Faixa: 0 a 1 (bruto na rede: 0 a 1)
- Padrão: 0
- Grupos: NET
- Observação: só altera com o motor parado
- Opções: 0 = Oper. Normal; 1 = AtualizaConfig

## P1000 – Estado SoftPLC

- Faixa: 0 a 4 (bruto na rede: 0 a 4)
- Padrão: 0
- Grupos: READ, SPLC
- Observação: somente leitura
- Opções: 0 = Sem Aplicativo; 1 = Instal. Aplic.; 2 = Aplic. Incompat.; 3 = Aplic. Parado; 4 = Aplic. Rodando

## P1001 – Comando para SoftPLC

- Faixa: 0 a 2 (bruto na rede: 0 a 2)
- Padrão: 0
- Grupos: SPLC
- Opções: 0 = Para Aplic.; 1 = Executa Aplic.; 2 = Exclui Aplic.

## P1002 – Tempo Ciclo de Scan

- Faixa: 0 a 65535 ms (bruto na rede: 0 a 65535)
- Padrão: 0 ms
- Grupos: READ, SPLC
- Observação: somente leitura

## P1010 – Parâmetro SoftPLC 1

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1011 – Parâmetro SoftPLC 2

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1012 – Parâmetro SoftPLC 3

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1013 – Parâmetro SoftPLC 4

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1014 – Parâmetro SoftPLC 5

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1015 – Parâmetro SoftPLC 6

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1016 – Parâmetro SoftPLC 7

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1017 – Parâmetro SoftPLC 8

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1018 – Parâmetro SoftPLC 9

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1019 – Parâmetro SoftPLC 10

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1020 – Parâmetro SoftPLC 11

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1021 – Parâmetro SoftPLC 12

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1022 – Parâmetro SoftPLC 13

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1023 – Parâmetro SoftPLC 14

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1024 – Parâmetro SoftPLC 15

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1025 – Parâmetro SoftPLC 16

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1026 – Parâmetro SoftPLC 17

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1027 – Parâmetro SoftPLC 18

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1028 – Parâmetro SoftPLC 19

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1029 – Parâmetro SoftPLC 20

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1030 – Parâmetro SoftPLC 21

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1031 – Parâmetro SoftPLC 22

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1032 – Parâmetro SoftPLC 23

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1033 – Parâmetro SoftPLC 24

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1034 – Parâmetro SoftPLC 25

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1035 – Parâmetro SoftPLC 26

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1036 – Parâmetro SoftPLC 27

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1037 – Parâmetro SoftPLC 28

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1038 – Parâmetro SoftPLC 29

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1039 – Parâmetro SoftPLC 30

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1040 – Parâmetro SoftPLC 31

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1041 – Parâmetro SoftPLC 32

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1042 – Parâmetro SoftPLC 33

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1043 – Parâmetro SoftPLC 34

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1044 – Parâmetro SoftPLC 35

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1045 – Parâmetro SoftPLC 36

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1046 – Parâmetro SoftPLC 37

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1047 – Parâmetro SoftPLC 38

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1048 – Parâmetro SoftPLC 39

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1049 – Parâmetro SoftPLC 40

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1050 – Parâmetro SoftPLC 41

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1051 – Parâmetro SoftPLC 42

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1052 – Parâmetro SoftPLC 43

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1053 – Parâmetro SoftPLC 44

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1054 – Parâmetro SoftPLC 45

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1055 – Parâmetro SoftPLC 46

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1056 – Parâmetro SoftPLC 47

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1057 – Parâmetro SoftPLC 48

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1058 – Parâmetro SoftPLC 49

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC

## P1059 – Parâmetro SoftPLC 50

- Faixa: -32768 a 32767 (bruto na rede: -32768 a 32767)
- Padrão: 0
- Grupos: SPLC
