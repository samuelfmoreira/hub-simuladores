<!-- simuladores: sca06 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de sca06 1.4.0.1 -->
# Parâmetros do servo WEG SCA06

Parâmetros do servoconversor WEG SCA06 + ECO5 (firmware V2.1X). Na rede o valor vai inteiro, sem casas decimais. [SIM] = valor escolhido pelo simulador: confira no manual.

## P00000 – Acesso aos Parâmetros (senha)

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Senha padrão = 5 (com P00200 = 1).
- Fonte: PROG

## P00002 – Velocidade do Motor

- Faixa: -9999 a 9999 rpm
- Padrão: 0 rpm
- Observação: somente leitura
- Fonte: PROG

## P00003 – Corrente do Motor (Iq)

- Faixa: -999,9 a 999,9 A
- Padrão: 0,0 A
- Observação: somente leitura
- Fonte: PROG

## P00004 – Tensão do Link DC

- Faixa: 0 a 999 V
- Padrão: 0 V
- Observação: somente leitura
- Fonte: PROG

## P00006 – Estado do Servoconversor

- Faixa: 0 a 6
- Padrão: 0
- Observação: somente leitura
- Opções: 0 = Desabilitado sem erro, Link DC OK; 1 = Servo ready: habilitado; 2 = Falha; 3 = Potência desligada/energizando; 4 = Autoajuste; 5 = Stop ativo; 6 = STO ativo
- Fonte: PROG

## P00008 – Estado DI1 a DI3

- Faixa: 0 a 111
- Padrão: 0
- Observação: somente leitura
- Nota: Dígito 1 = DI1, dígito 2 = DI2, dígito 3 = DI3.
- Fonte: PROG

## P00021 – Temperatura do Ar Interno

- Faixa: 0 a 1000 °C
- Padrão: 0 °C
- Observação: somente leitura
- Fonte: PROG

## P00022 – Temperatura do Dissipador

- Faixa: 0 a 1000 °C
- Padrão: 0 °C
- Observação: somente leitura
- Fonte: PROG

## P00023 – Versão de Firmware

- Faixa: 0,00 a 655,35
- Padrão: 2,10
- Observação: somente leitura
- Fonte: PROG

## P00030 – Alarme Atual

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00031 – Último Alarme

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00035 – Falha Atual

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00036 – Última Falha

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00040 – Segunda Falha

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00044 – Terceira Falha

- Faixa: 0 a 2000
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00048 – Erro de Lag Atual

- Faixa: 0 a 65535 pulsos
- Padrão: 0 pulsos
- Observação: somente leitura
- Fonte: PROG

## P00050 – Posição do Eixo do Sensor

- Faixa: 0 a 16383 pulsos
- Padrão: 0 pulsos
- Observação: somente leitura
- Nota: 16384 pulsos = 360°.
- Fonte: PROG

## P00052 – Posição Angular: Fração de Volta (ref. usuário)

- Faixa: -16383 a 16383 pulsos
- Padrão: 0 pulsos
- Observação: somente leitura
- Fonte: PROG

## P00053 – Posição Angular: Número de Voltas (ref. usuário)

- Faixa: -32768 a 32767
- Padrão: 0
- Observação: somente leitura
- Fonte: PROG

## P00092 – Identificação do Slot 2

- Faixa: 0 a 65535
- Padrão: 257
- Observação: somente leitura
- Nota: ECO5 (EtherNet/IP) = 00257, somente no slot 2.
- Fonte: PROG

## P00095 – Identificação dos Cartões Opcionais

- Faixa: 0 a 1000
- Padrão: 10
- Observação: somente leitura
- Nota: 0010 = SSC (cartão de segurança STO).
- Fonte: PROG

## P00097 – Corrente Nominal do Servoconversor

- Faixa: 0,0 a 999,9 A
- Padrão: 8,0 A
- Observação: somente leitura
- Nota: Bancada: modelo 8 A / 220 V [SIM].
- Fonte: SIM

## P00098 – Tensão Nominal do Servoconversor

- Faixa: 2 a 3
- Padrão: 2
- Observação: somente leitura
- Opções: 2 = 220 V; 3 = 380 V
- Fonte: PROG

## P00099 – Habilitação

- Faixa: 0 a 2
- Padrão: 0
- Opções: 0 = Não habilitado; 1 = Habilita; 2 = Habilita sem salvar parâmetro
- Fonte: PROG

## P00100 – Rampa de Aceleração (modo velocidade)

- Faixa: 0 a 32767 ms/krpm
- Padrão: 0 ms/krpm
- Nota: Usada com P00202 = 2.
- Fonte: PROG

## P00101 – Rampa de Desaceleração (modo velocidade)

- Faixa: 0 a 32767 ms/krpm
- Padrão: 0 ms/krpm
- Nota: Usada com P00202 = 2.
- Fonte: PROG

## P00105 – Rampa da Função STOP

- Faixa: 1 a 32767 ms/krpm
- Padrão: 200 ms/krpm
- Nota: ATENÇÃO: o exemplo do manual Ethernet (5,0 s → 50) diverge do Manual de Programação (ms/krpm). O simulador segue o Manual de Programação.
- Fonte: PROG

## P00111 – Sentido de Giro

- Faixa: 0 a 1
- Padrão: 0
- Opções: 0 = Positiva = horário; 1 = Positiva = anti-horário
- Nota: Olhar o eixo do servomotor de frente.
- Fonte: PROG

## P00119 – Referência de Corrente

- Faixa: -3276,8 a 3276,7 A
- Padrão: 0,0 A
- Nota: Usada em modo torque (P00202 = 1).
- Fonte: PROG

## P00121 – Referência de Velocidade

- Faixa: -9999 a 9999 rpm
- Padrão: 0 rpm
- Nota: Usada em modo velocidade (P00202 = 2).
- Fonte: PROG

## P00133 – Limite Negativo de Velocidade

- Faixa: -9999 a 0 rpm
- Padrão: -9999 rpm
- Fonte: PROG

## P00134 – Limite Positivo de Velocidade

- Faixa: 0 a 9999 rpm
- Padrão: 9999 rpm
- Fonte: PROG

## P00136 – Relação Idinâmico/Inominal

- Faixa: 0 a 400 %
- Padrão: 300 %
- Fonte: PROG

## P00159 – Ganho Proporcional do Regulador de Posição (Kp)

- Faixa: 0 a 32767
- Padrão: 50
- Observação: pressione P para validar
- Fonte: PROG

## P00161 – Ganho Proporcional do Regulador de Velocidade (Kp)

- Faixa: 0,0 a 3276,7
- Padrão: 25,0
- Fonte: PROG

## P00162 – Ganho Integral do Regulador de Velocidade (Ki)

- Faixa: 0,00 a 327,67
- Padrão: 1,50
- Fonte: PROG

## P00200 – Senha

- Faixa: 0 a 2
- Padrão: 1
- Opções: 0 = Senha inativa; 1 = Senha ativa; 2 = Alterar senha
- Fonte: PROG

## P00202 – Modo de Operação

- Faixa: 1 a 6
- Padrão: 2
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Opções: 1 = Modo Torque; 2 = Modo Velocidade; 3 = Função Posicionador; 4 = Ladder; 5 = CANopen/DeviceNet/EtherCAT; 6 = Profibus DP/Ethernet
- Fonte: PROG

## P00204 – Carrega Parâmetros

- Faixa: 0 a 13
- Padrão: 0
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Nota: Simulado: 5 = carrega padrão de fábrica.
- Fonte: PROG

## P00219 – Reset de Falhas

- Faixa: 0 a 1
- Padrão: 0
- Nota: Borda de subida 0 → 1 reseta.
- Fonte: PROG

## P00300 – Função da Entrada Digital DI1

- Faixa: 0 a 20
- Padrão: 0
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Fonte: PROG

## P00301 – Função da Entrada Digital DI2

- Faixa: 0 a 20
- Padrão: 0
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Fonte: PROG

## P00302 – Função da Entrada Digital DI3

- Faixa: 0 a 20
- Padrão: 0
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Fonte: PROG

## P00385 – Modelo do Servomotor

- Faixa: 0 a 99
- Padrão: 24
- Observação: pressione P para validar; só altera com o drive desabilitado (senão A00124)
- Nota: 0 = nenhum modelo: P00392…P00421 mantêm os valores programados. A tabela de modelos não é simulada.
- Fonte: PROG

## P00401 – Corrente Nominal do Motor

- Faixa: 0,0 a 999,9 Arms
- Padrão: 8,5 Arms
- Fonte: PROG

## P00402 – Velocidade Nominal do Motor

- Faixa: 0 a 9999 rpm
- Padrão: 3000 rpm
- Fonte: PROG

## P00417 – Constante de Torque (kt)

- Faixa: 0,000 a 32,767 N·m/A
- Padrão: 0,718 N·m/A
- Fonte: PROG

## P00418 – Inércia do Eixo do Servomotor (J)

- Faixa: 0,000 a 32,767 g·m²
- Padrão: 0,497 g·m²
- Fonte: PROG

## P00421 – Inércia da Carga Acoplada (J)

- Faixa: 0,00 a 327,67 g·m²
- Padrão: 0,00 g·m²
- Nota: Bancada real: disco ≈ 4,14 g·m² + peso ≈ 3,00 g·m² [SIM].
- Fonte: PROG

## P00531 – Função STOP: Nível ou Borda

- Faixa: 0 a 1
- Padrão: 1
- Opções: 0 = Borda (somente Ladder); 1 = Nível
- Nota: Padrão não confirmado no manual consultado [SIM].
- Fonte: PROG

## P00662 – Ação para Erro de Comunicação

- Faixa: 0 a 3
- Padrão: 0
- Opções: 0 = Mostra alarme; 1 = Gera falha; 2 = Executa função STOP; 3 = Desabilita drive
- Fonte: ETH

## P00664 – Guarda Parâmetros em Memória Não Volátil

- Faixa: 0 a 1
- Padrão: 1
- Opções: 0 = Não guarda; 1 = Guarda
- Fonte: PROG

## P00800 – Identificação do Módulo Ethernet

- Faixa: 0 a 3
- Padrão: 2
- Observação: somente leitura
- Opções: 0 = Não identificado; 1 = Modbus TCP; 2 = EtherNet/IP; 3 = PROFINET IO
- Fonte: ETH

## P00801 – Estado da Comunicação Ethernet

- Faixa: 0 a 8
- Padrão: 0
- Observação: somente leitura
- Opções: 0 = Setup; 1 = Init; 2 = Wait Comm; 3 = Idle; 4 = Data Active; 5 = Error; 6 = Reservado; 7 = Exception; 8 = Access Error
- Fonte: ETH

## P00803 – Taxa de Comunicação Ethernet

- Faixa: 0 a 4
- Padrão: 0
- Opções: 0 = Auto; 1 = 10 Mbit/s half; 2 = 10 Mbit/s full; 3 = 100 Mbit/s half; 4 = 100 Mbit/s full
- Fonte: ETH

## P00806 – Watchdog Modbus TCP

- Faixa: 0,0 a 65,5 s
- Padrão: 0,0 s
- Nota: 0,0 desabilita. Vale para as conexões Modbus TCP.
- Fonte: ETH

## P00810 – Configuração do Endereço IP

- Faixa: 0 a 1
- Padrão: 1
- Opções: 0 = Parâmetros; 1 = DHCP
- Fonte: ETH

## P00811 – Endereço IP 1

- Faixa: 0 a 255
- Padrão: 192
- Fonte: ETH

## P00812 – Endereço IP 2

- Faixa: 0 a 255
- Padrão: 168
- Fonte: ETH

## P00813 – Endereço IP 3

- Faixa: 0 a 255
- Padrão: 0
- Fonte: ETH

## P00814 – Endereço IP 4

- Faixa: 0 a 255
- Padrão: 10
- Fonte: ETH

## P00815 – CIDR Sub-rede

- Faixa: 1 a 31
- Padrão: 24
- Fonte: ETH

## P00816 – Gateway 1

- Faixa: 0 a 255
- Padrão: 0
- Fonte: ETH

## P00817 – Gateway 2

- Faixa: 0 a 255
- Padrão: 0
- Fonte: ETH

## P00818 – Gateway 3

- Faixa: 0 a 255
- Padrão: 0
- Fonte: ETH

## P00819 – Gateway 4

- Faixa: 0 a 255
- Padrão: 0
- Fonte: ETH

## P00820 – Palavra de Leitura Ethernet #5

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00821 – Palavra de Leitura Ethernet #6

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00822 – Palavra de Leitura Ethernet #7

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00823 – Palavra de Leitura Ethernet #8

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00824 – Palavra de Leitura Ethernet #9

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00825 – Palavra de Leitura Ethernet #10

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00826 – Palavra de Leitura Ethernet #11

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00827 – Palavra de Leitura Ethernet #12

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00828 – Palavra de Leitura Ethernet #13

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00829 – Palavra de Leitura Ethernet #14

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00830 – Palavra de Leitura Ethernet #15

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00831 – Palavra de Leitura Ethernet #16

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro enviado ao mestre. 0 encerra a lista.
- Fonte: ETH

## P00835 – Palavra de Escrita Ethernet #5

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00836 – Palavra de Escrita Ethernet #6

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00837 – Palavra de Escrita Ethernet #7

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00838 – Palavra de Escrita Ethernet #8

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00839 – Palavra de Escrita Ethernet #9

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00840 – Palavra de Escrita Ethernet #10

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00841 – Palavra de Escrita Ethernet #11

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00842 – Palavra de Escrita Ethernet #12

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00843 – Palavra de Escrita Ethernet #13

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00844 – Palavra de Escrita Ethernet #14

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00845 – Palavra de Escrita Ethernet #15

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00846 – Palavra de Escrita Ethernet #16

- Faixa: 0 a 9999
- Padrão: 0
- Nota: Número do parâmetro escrito pelo mestre. 0 encerra a lista.
- Fonte: ETH

## P00849 – Atualiza Configuração Ethernet

- Faixa: 0 a 1
- Padrão: 0
- Opções: 0 = Operação normal; 1 = Atualiza configuração
- Fonte: ETH

## P01000 – Estado da PLC

- Faixa: 0 a 5
- Padrão: 0
- Observação: somente leitura
- Opções: 0 = Sem programa; 1 = Salvando programa; 2 = Cópia para cartão; 3 = Programa inválido; 4 = Programa parado; 5 = Programa em execução
- Fonte: PROG

## P01001 – Tempo de Scan

- Faixa: 0,0 a 6553,5 ms
- Padrão: 5,0 ms
- Observação: somente leitura
- Fonte: PROG

## P01020 – Comando da PLC

- Faixa: 0 a 1
- Padrão: 1
- Observação: pressione P para validar
- Opções: 0 = Para programa; 1 = Executa programa
- Fonte: PROG

## P01024 – Supervisão PLC

- Faixa: 0 a 2
- Padrão: 0
- Observação: pressione P para validar
- Opções: 0 = Inativa; 1 = Gera alarme A00708; 2 = Gera falha F00709
- Nota: Ação quando o aplicativo ladder não está rodando. O simulador não tem aplicativo ladder gravado.
- Fonte: PROG

## P01070 – Seleciona Slot (entradas da Função Posicionador)

- Faixa: 0 a 3
- Padrão: 0
- Opções: 0 = DIs padrão do drive; 1 = Slot 1; 2 = Slot 2; 3 = Slot 3
- Nota: Disparo por entrada digital não simulado: use o P01079 pela rede.
- Fonte: PROG

## P01071 – Reseta Ciclo

- Faixa: 0 a 1
- Padrão: 0
- Nota: Na transição 0 → 1, todos os ciclos voltam para o primeiro movimento.
- Fonte: PROG

## P01072 – Mapeia Parâmetros da Função Move do SCA05

- Faixa: 0 a 1
- Padrão: 0
- Nota: Não simulado.
- Fonte: PROG

## P01074 – Mestre do Movimento Tipo Seguimento

- Faixa: 0 a 4
- Padrão: 0
- Opções: 0 = Sem função; 1 = Entradas rápidas; 2 = Rede CANopen; 3 = Entrada de encoder 1; 4 = Entrada de encoder 2
- Nota: Seguidor não simulado.
- Fonte: PROG

## P01075 – Tipo da Busca de Zero Máquina

- Faixa: 0 a 1
- Padrão: 0
- Nota: Busca de zero não simulada.
- Fonte: PROG

## P01076 – Tipo de Borda da Busca de Zero Máquina

- Faixa: 0 a 1
- Padrão: 0
- Nota: Busca de zero não simulada.
- Fonte: PROG

## P01077 – Acionamento dos Ciclos por Borda ou Nível

- Faixa: 0 a 1
- Padrão: 0
- Opções: 0 = Borda de subida; 1 = Nível
- Fonte: PROG

## P01078 – Filtro do Acionamento dos Ciclos

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Fonte: PROG

## P01079 – Acionamento do Ciclo por Parâmetro

- Faixa: 0 a 1
- Padrão: 0
- Nota: Em 1, aciona o ciclo programado em P01080.
- Fonte: PROG

## P01080 – Ciclo Acionado pelo Parâmetro P01079

- Faixa: -10 a 10
- Padrão: 0
- Nota: Positivo: um movimento do ciclo por acionamento. Negativo: ciclo completo.
- Fonte: PROG

## P01081 – Ciclo Acionado pela Entrada Digital 01

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01082 – Ciclo Acionado pela Entrada Digital 02

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01083 – Ciclo Acionado pela Entrada Digital 03

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01084 – Ciclo Acionado pela Entrada Digital 04

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01085 – Ciclo Acionado pela Entrada Digital 05

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01086 – Ciclo Acionado pela Entrada Digital 06

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01087 – Ciclo Acionado pela Entrada Digital 07

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01088 – Ciclo Acionado pela Entrada Digital 08

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01089 – Ciclo Acionado pela Entrada Digital 09

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01090 – Ciclo Acionado pela Entrada Digital 10

- Faixa: -10 a 10
- Padrão: 0
- Nota: Disparo por entrada digital não simulado.
- Fonte: PROG

## P01091 – Ref. de Posição (fração de volta) p/ Saída Digital

- Faixa: 0 a 16383
- Padrão: 0
- Nota: Não simulado.
- Fonte: PROG

## P01092 – Ref. de Posição (número de voltas) p/ Saída Digital

- Faixa: 0 a 32767
- Padrão: 0
- Nota: Não simulado.
- Fonte: PROG

## P01101 – Primeiro Movimento do Ciclo 01

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01102 – Segundo Movimento do Ciclo 01

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01103 – Terceiro Movimento do Ciclo 01

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01104 – Quarto Movimento do Ciclo 01

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01105 – Quinto Movimento do Ciclo 01

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01106 – Primeiro Movimento do Ciclo 02

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01107 – Segundo Movimento do Ciclo 02

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01108 – Terceiro Movimento do Ciclo 02

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01109 – Quarto Movimento do Ciclo 02

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01110 – Quinto Movimento do Ciclo 02

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01111 – Primeiro Movimento do Ciclo 03

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01112 – Segundo Movimento do Ciclo 03

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01113 – Terceiro Movimento do Ciclo 03

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01114 – Quarto Movimento do Ciclo 03

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01115 – Quinto Movimento do Ciclo 03

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01116 – Primeiro Movimento do Ciclo 04

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01117 – Segundo Movimento do Ciclo 04

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01118 – Terceiro Movimento do Ciclo 04

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01119 – Quarto Movimento do Ciclo 04

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01120 – Quinto Movimento do Ciclo 04

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01121 – Primeiro Movimento do Ciclo 05

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01122 – Segundo Movimento do Ciclo 05

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01123 – Terceiro Movimento do Ciclo 05

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01124 – Quarto Movimento do Ciclo 05

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01125 – Quinto Movimento do Ciclo 05

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01126 – Primeiro Movimento do Ciclo 06

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01127 – Segundo Movimento do Ciclo 06

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01128 – Terceiro Movimento do Ciclo 06

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01129 – Quarto Movimento do Ciclo 06

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01130 – Quinto Movimento do Ciclo 06

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01131 – Primeiro Movimento do Ciclo 07

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01132 – Segundo Movimento do Ciclo 07

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01133 – Terceiro Movimento do Ciclo 07

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01134 – Quarto Movimento do Ciclo 07

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01135 – Quinto Movimento do Ciclo 07

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01136 – Primeiro Movimento do Ciclo 08

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01137 – Segundo Movimento do Ciclo 08

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01138 – Terceiro Movimento do Ciclo 08

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01139 – Quarto Movimento do Ciclo 08

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01140 – Quinto Movimento do Ciclo 08

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01141 – Primeiro Movimento do Ciclo 09

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01142 – Segundo Movimento do Ciclo 09

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01143 – Terceiro Movimento do Ciclo 09

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01144 – Quarto Movimento do Ciclo 09

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01145 – Quinto Movimento do Ciclo 09

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01146 – Primeiro Movimento do Ciclo 10

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01147 – Segundo Movimento do Ciclo 10

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01148 – Terceiro Movimento do Ciclo 10

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01149 – Quarto Movimento do Ciclo 10

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01150 – Quinto Movimento do Ciclo 10

- Faixa: 0 a 10
- Padrão: 0
- Nota: Número do movimento (1 a 10). 0 = fim do ciclo.
- Fonte: PROG

## P01151 – Tipo do Movimento 01

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01161 – Timer do Movimento 01

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01171 – Ref. de Posição (fração de volta) do Movimento 01

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01181 – Ref. de Posição (número de voltas) do Movimento 01

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01191 – Ref. de Velocidade/Iq do Movimento 01

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01201 – Aceleração do Movimento 01

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01211 – Desaceleração do Movimento 01

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01221 – Jerk do Movimento 01

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01152 – Tipo do Movimento 02

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01162 – Timer do Movimento 02

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01172 – Ref. de Posição (fração de volta) do Movimento 02

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01182 – Ref. de Posição (número de voltas) do Movimento 02

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01192 – Ref. de Velocidade/Iq do Movimento 02

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01202 – Aceleração do Movimento 02

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01212 – Desaceleração do Movimento 02

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01222 – Jerk do Movimento 02

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01153 – Tipo do Movimento 03

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01163 – Timer do Movimento 03

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01173 – Ref. de Posição (fração de volta) do Movimento 03

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01183 – Ref. de Posição (número de voltas) do Movimento 03

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01193 – Ref. de Velocidade/Iq do Movimento 03

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01203 – Aceleração do Movimento 03

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01213 – Desaceleração do Movimento 03

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01223 – Jerk do Movimento 03

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01154 – Tipo do Movimento 04

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01164 – Timer do Movimento 04

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01174 – Ref. de Posição (fração de volta) do Movimento 04

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01184 – Ref. de Posição (número de voltas) do Movimento 04

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01194 – Ref. de Velocidade/Iq do Movimento 04

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01204 – Aceleração do Movimento 04

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01214 – Desaceleração do Movimento 04

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01224 – Jerk do Movimento 04

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01155 – Tipo do Movimento 05

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01165 – Timer do Movimento 05

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01175 – Ref. de Posição (fração de volta) do Movimento 05

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01185 – Ref. de Posição (número de voltas) do Movimento 05

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01195 – Ref. de Velocidade/Iq do Movimento 05

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01205 – Aceleração do Movimento 05

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01215 – Desaceleração do Movimento 05

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01225 – Jerk do Movimento 05

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01156 – Tipo do Movimento 06

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01166 – Timer do Movimento 06

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01176 – Ref. de Posição (fração de volta) do Movimento 06

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01186 – Ref. de Posição (número de voltas) do Movimento 06

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01196 – Ref. de Velocidade/Iq do Movimento 06

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01206 – Aceleração do Movimento 06

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01216 – Desaceleração do Movimento 06

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01226 – Jerk do Movimento 06

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01157 – Tipo do Movimento 07

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01167 – Timer do Movimento 07

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01177 – Ref. de Posição (fração de volta) do Movimento 07

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01187 – Ref. de Posição (número de voltas) do Movimento 07

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01197 – Ref. de Velocidade/Iq do Movimento 07

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01207 – Aceleração do Movimento 07

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01217 – Desaceleração do Movimento 07

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01227 – Jerk do Movimento 07

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01158 – Tipo do Movimento 08

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01168 – Timer do Movimento 08

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01178 – Ref. de Posição (fração de volta) do Movimento 08

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01188 – Ref. de Posição (número de voltas) do Movimento 08

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01198 – Ref. de Velocidade/Iq do Movimento 08

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01208 – Aceleração do Movimento 08

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01218 – Desaceleração do Movimento 08

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01228 – Jerk do Movimento 08

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01159 – Tipo do Movimento 09

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01169 – Timer do Movimento 09

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01179 – Ref. de Posição (fração de volta) do Movimento 09

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01189 – Ref. de Posição (número de voltas) do Movimento 09

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01199 – Ref. de Velocidade/Iq do Movimento 09

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01209 – Aceleração do Movimento 09

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01219 – Desaceleração do Movimento 09

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01229 – Jerk do Movimento 09

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01160 – Tipo do Movimento 10

- Faixa: 0 a 11
- Padrão: 0
- Opções: 0 = Sem movimento; 1 = Controle de Iq (torque); 2 = Controle de velocidade; 3 = Posicionamento relativo; 4 = Posicionamento relativo; 5 = Posicionamento absoluto; 6 = Posicionamento absoluto; 7 = Jog; 8 = Seguidor de posição; 9 = Seguidor de velocidade; 10 = Busca de zero (sentido +); 11 = Busca de zero (sentido −)
- Fonte: PROG

## P01170 – Timer do Movimento 10

- Faixa: 0 a 32767 ms
- Padrão: 0 ms
- Nota: Espera entre o acionamento e o início do movimento.
- Fonte: PROG

## P01180 – Ref. de Posição (fração de volta) do Movimento 10

- Faixa: 0 a 32767 pulsos
- Padrão: 0 pulsos
- Nota: 16384 = 1 volta (4096 = 90°, 8192 = 180°).
- Fonte: PROG

## P01190 – Ref. de Posição (número de voltas) do Movimento 10

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01200 – Ref. de Velocidade/Iq do Movimento 10

- Faixa: -32768 a 32767
- Padrão: 0
- Nota: rpm (velocidade, jog e posicionamentos) ou décimos de A (Iq). Negativo inverte o sentido.
- Fonte: PROG

## P01210 – Aceleração do Movimento 10

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Nota: No tipo Iq: rampa em A/s.
- Fonte: PROG

## P01220 – Desaceleração do Movimento 10

- Faixa: 0 a 32767 rpm/s
- Padrão: 0 rpm/s
- Fonte: PROG

## P01230 – Jerk do Movimento 10

- Faixa: 0 a 32767 rpm/s²
- Padrão: 0 rpm/s²
- Nota: Aceito; o simulador usa perfil trapezoidal (sem curva S).
- Fonte: PROG

## P01050 – Parâmetro do Usuário 1050

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01051 – Parâmetro do Usuário 1051

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01052 – Parâmetro do Usuário 1052

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01053 – Parâmetro do Usuário 1053

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01054 – Parâmetro do Usuário 1054

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01055 – Parâmetro do Usuário 1055

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01056 – Parâmetro do Usuário 1056

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01057 – Parâmetro do Usuário 1057

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01058 – Parâmetro do Usuário 1058

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01059 – Parâmetro do Usuário 1059

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01060 – Parâmetro do Usuário 1060

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01061 – Parâmetro do Usuário 1061

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01062 – Parâmetro do Usuário 1062

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01063 – Parâmetro do Usuário 1063

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01064 – Parâmetro do Usuário 1064

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01065 – Parâmetro do Usuário 1065

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01066 – Parâmetro do Usuário 1066

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01067 – Parâmetro do Usuário 1067

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01068 – Parâmetro do Usuário 1068

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01069 – Parâmetro do Usuário 1069

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01073 – Parâmetro do Usuário 1073

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01093 – Parâmetro do Usuário 1093

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01094 – Parâmetro do Usuário 1094

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01095 – Parâmetro do Usuário 1095

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01096 – Parâmetro do Usuário 1096

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01097 – Parâmetro do Usuário 1097

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01098 – Parâmetro do Usuário 1098

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01099 – Parâmetro do Usuário 1099

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01100 – Parâmetro do Usuário 1100

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01231 – Parâmetro do Usuário 1231

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01232 – Parâmetro do Usuário 1232

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01233 – Parâmetro do Usuário 1233

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01234 – Parâmetro do Usuário 1234

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01235 – Parâmetro do Usuário 1235

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01236 – Parâmetro do Usuário 1236

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01237 – Parâmetro do Usuário 1237

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01238 – Parâmetro do Usuário 1238

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01239 – Parâmetro do Usuário 1239

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01240 – Parâmetro do Usuário 1240

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01241 – Parâmetro do Usuário 1241

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01242 – Parâmetro do Usuário 1242

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01243 – Parâmetro do Usuário 1243

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01244 – Parâmetro do Usuário 1244

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01245 – Parâmetro do Usuário 1245

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01246 – Parâmetro do Usuário 1246

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01247 – Parâmetro do Usuário 1247

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01248 – Parâmetro do Usuário 1248

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## P01249 – Parâmetro do Usuário 1249

- Faixa: -32768 a 32767
- Padrão: 0
- Fonte: PROG

## Funções das entradas digitais (P00300 a P00302)

0 = Sem função; 1 = Habilitação; 2 = STOP (nível alto); 3 = STOP (nível baixo); 4 = Contador rápido; 5 = Zera contador; 6 = Limpa falha; 7 = Sentido de giro; 8 = Armazena posição ↑; 9 = Armazena posição ↓; 10 = Armazena contador ↑; 11 = Armazena contador ↓; 12 = Fim de curso horário (alto); 13 = Fim de curso horário (baixo); 14 = Fim de curso anti-horário (alto); 15 = Fim de curso anti-horário (baixo); 16 = Reservado; 17 = Reservado; 18 = Armazena posição e contador ↑; 19 = Armazena posição e contador ↓; 20 = Falha externa
