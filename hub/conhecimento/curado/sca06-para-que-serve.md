<!-- simuladores: sca06 -->
# Para que serve cada parâmetro do SCA06

Explicação didática dos parâmetros mais usados do servoconversor WEG SCA06 com o módulo ECO5 (EtherNet/IP), firmware V2.1X, com base no manual de programação e no manual da comunicação Ethernet. Faixas, padrões e opções estão na lista de parâmetros do simulador. Valores marcados [SIM] foram escolhidos pelo simulador: confira no equipamento real.

## P00000 – Acesso aos Parâmetros

Para que serve: libera a alteração dos outros parâmetros. Com a senha ativa (P00200 = 1, padrão de fábrica), coloque **5** em P00000 antes de mudar qualquer coisa.

## P00002 – Velocidade do Motor

Para que serve: mostra a velocidade real do eixo, em rpm (negativa no sentido contrário). Somente leitura.

## P00003 – Corrente do Motor (Iq)

Para que serve: mostra a corrente de torque (Iq) do servomotor, em ampères. Somente leitura. Sobe quando há carga no eixo ou na aceleração.

## P00006 – Estado do Servoconversor

Para que serve: mostra a situação do drive: 0 desabilitado sem erro, 1 habilitado (servo ready), 2 falha, 3 potência desligada, 4 autoajuste, 5 STOP ativo, 6 STO (torque seguro desligado). Somente leitura. É o primeiro parâmetro a olhar quando o motor não gira.

## P00048 – Erro de Lag

Para que serve: diferença, em pulsos, entre a posição pedida e a posição real durante um movimento. Somente leitura. Erro grande indica carga pesada, rampa curta demais ou ganhos baixos.

## P00052 – Posição: fração de volta

Para que serve: posição atual do eixo dentro da volta: 16384 pulsos = 1 volta (4096 = 90°, 8192 = 180°). Junto com P00053 dá a posição completa. O CLP lê pela rede no modo posição.

## P00053 – Posição: número de voltas

Para que serve: quantas voltas inteiras o eixo deu a partir do zero. Junto com P00052 dá a posição completa.

## P00099 – Habilitação

Para que serve: habilita ou desabilita o drive quando ele está na Função Posicionador (P00202 = 3): 0 desabilita, 1 habilita, 2 habilita sem gravar na memória. No modo posição pela rede, o CLP escreve 2 aqui.

## P00100 – Rampa de Aceleração (modo velocidade)

Para que serve: define quão depressa o servo acelera no modo velocidade (P00202 = 2). Rampa curta dá resposta rápida mas exige mais corrente; rampa longa é mais suave. No modo posição, as rampas são as de cada movimento (P0120X e P0121X).

## P00101 – Rampa de Desaceleração (modo velocidade)

Para que serve: define quão depressa o servo desacelera no modo velocidade (P00202 = 2). Com carga de inércia alta, desaceleração curta demais pode sobrecarregar o drive.

## P00105 – Rampa da Função STOP

Para que serve: define como o motor para quando a função STOP é acionada (bit de STOP da rede ou entrada digital programada como STOP), em ms/krpm: o tempo para reduzir 1000 rpm.

## P00111 – Sentido de Giro

Para que serve: define para que lado o eixo gira com referência positiva: 0 = horário, 1 = anti-horário, olhando o eixo do servomotor de frente.

## P00119 – Referência de Corrente

Para que serve: referência de corrente (torque) usada no modo torque (P00202 = 1).

## P00121 – Referência de Velocidade

Para que serve: referência de velocidade, em rpm, usada no modo velocidade pela HMI (P00202 = 2).

## P00133 – Limite Negativo de Velocidade

Para que serve: maior velocidade permitida no sentido negativo, em rpm. Protege a máquina contra referência fora da faixa.

## P00134 – Limite Positivo de Velocidade

Para que serve: maior velocidade permitida no sentido positivo, em rpm.

## P00136 – Relação Idinâmico/Inominal

Para que serve: limita a corrente dinâmica (de pico) em relação à corrente nominal. Limita o torque máximo nas acelerações.

## P00159 – Ganho Proporcional do Regulador de Posição (Kp)

Para que serve: quão forte o servo corrige o erro de posição. Ganho maior deixa o posicionamento mais rígido e preciso; alto demais faz o eixo vibrar.

## P00161 – Ganho Proporcional do Regulador de Velocidade (Kp)

Para que serve: quão forte o servo corrige o erro de velocidade. Aumente se o motor "afunda" com a carga; diminua se vibrar ou fizer ruído.

## P00162 – Ganho Integral do Regulador de Velocidade (Ki)

Para que serve: elimina o erro de velocidade que sobra em regime. Alto demais causa oscilação.

## P00200 – Senha

Para que serve: ativa (1) ou desativa (0) a senha dos parâmetros, ou permite alterar a senha (2). Com 1, é preciso colocar a senha em P00000 (5) antes de mudar parâmetros.

## P00202 – Modo de Operação

Para que serve: diz ao SCA06 quem manda e de que jeito. 1 = modo torque pela HMI, 2 = modo velocidade pela HMI (fábrica), 3 = Função Posicionador (movimentos e ciclos guardados no drive, disparados pela rede ou por entradas), 4 = Ladder (programa interno), 5 = CANopen/DeviceNet/EtherCAT, 6 = Profibus DP/Ethernet (o CLP manda pelas palavras fixas de saída: controle, velocidade, torque e modo). Para o CLP comandar pela EtherNet/IP em velocidade ou torque use 6; em posição, use 3. Só muda com o drive desabilitado.

## P00204 – Carrega Parâmetros

Para que serve: com 5, volta todos os parâmetros ao padrão de fábrica. Só com o drive desabilitado. Use antes de treinar uma configuração do zero.

## P00219 – Reset de Falhas

Para que serve: reseta as falhas na passagem de 0 para 1 (borda de subida). No modo posição, o CLP escreve aqui pela rede.

## P00300 – Função da Entrada Digital DI1

Para que serve: o que a DI1 faz: sem função, habilitação, STOP (nível alto ou baixo), contador rápido, zera contador, limpa falha, sentido de giro, armazena posição etc. Na bancada do HUB a DI1 é a botoeira STOP.

## P00301 – Função da Entrada Digital DI2

Para que serve: o que a DI2 faz. Mesmas opções da DI1 (veja P00300).

## P00302 – Função da Entrada Digital DI3

Para que serve: o que a DI3 faz. Mesmas opções da DI1 (veja P00300).

## P00385 – Modelo do Servomotor

Para que serve: escolhe o servomotor ligado ao drive, para carregar os dados dele (P00392 a P00421). 0 = nenhum modelo: os dados ficam como foram programados. A tabela de modelos não é simulada.

## P00401 – Corrente Nominal do Motor

Para que serve: corrente nominal do servomotor, base das proteções e dos limites de corrente.

## P00402 – Velocidade Nominal do Motor

Para que serve: velocidade nominal do servomotor, em rpm.

## P00417 – Constante de Torque (kt)

Para que serve: quanto torque o motor produz por ampère. Usada para converter corrente em torque.

## P00418 – Inércia do Eixo do Servomotor

Para que serve: inércia do rotor do motor. Junto com a inércia da carga (P00421) ajusta o regulador de velocidade.

## P00421 – Inércia da Carga Acoplada

Para que serve: inércia da carga no eixo (disco, peso, polia). Informar certo melhora a resposta e evita vibração. Na bancada do HUB: disco ≈ 4,14 g·m² e peso ≈ 3,00 g·m² [SIM].

## P00531 – Função STOP: Nível ou Borda

Para que serve: define se a função STOP age enquanto o sinal estiver ativo (nível) ou só na mudança (borda, usada no Ladder).

## P00662 – Ação para Erro de Comunicação

Para que serve: o que o drive faz se a comunicação com o CLP cair: 0 = só mostra alarme (o motor continua girando!), 1 = gera falha, 2 = executa a função STOP, 3 = desabilita o drive. Em máquina comandada pela rede, use 3 (ou 1/2), nunca 0.

## P00664 – Guarda Parâmetros em Memória Não Volátil

Para que serve: define se os parâmetros escritos pela rede são gravados na memória (sobrevivem ao desligar) ou não. Escrever na memória o tempo todo desgasta a memória: para valores que mudam a cada ciclo, não guarde.

## P00801 – Estado da Comunicação Ethernet

Para que serve: mostra a situação do módulo Ethernet: 2 Wait Comm (esperando o CLP), 4 Data Active (trocando dados com o CLP), 5 Error. Somente leitura.

## P00806 – Watchdog Modbus TCP

Para que serve: tempo máximo sem mensagens Modbus TCP antes de considerar a comunicação perdida (ação em P00662). 0,0 desliga. Não vale para a EtherNet/IP.

## P00810 – Configuração do Endereço IP

Para que serve: de onde vem o IP do drive: 0 = dos parâmetros P00811 a P00819 (IP fixo), 1 = DHCP. No laboratório do HUB use 0.

## P00811 – Endereço IP 1

Para que serve: 1º número do IP do drive (P00811.P00812.P00813.P00814). No HUB: 192.168.100.22 → 192, 168, 100, 22. Depois aplique com P00849 = 1.

## P00815 – CIDR Sub-rede

Para que serve: máscara de sub-rede em notação CIDR: 24 = 255.255.255.0.

## P00820 – Palavra de Leitura Ethernet #5

Para que serve: número do parâmetro que o drive envia ao CLP na 5ª palavra de entrada (as 4 primeiras são fixas: estado, velocidade, corrente, modo). Vai até P00831 (#16). 0 encerra a lista. No modo posição: P00820 a P00823 = 52, 53, 6, 48.

## P00835 – Palavra de Escrita Ethernet #5

Para que serve: número do parâmetro que o CLP escreve na 5ª palavra de saída. Vai até P00846 (#16). 0 encerra a lista. No modo posição: P00835 a P00838 = 99, 1079, 1171, 219.

## P00849 – Atualiza Configuração Ethernet

Para que serve: aplica o IP e as palavras de troca configurados. Coloque 1: o módulo reinicia a comunicação e o parâmetro volta sozinho para 0.

## P01077 – Acionamento dos Ciclos por Borda ou Nível

Para que serve: na Função Posicionador, define se o ciclo é disparado na subida do sinal (0 = borda: um disparo por pulso) ou enquanto o sinal estiver em 1 (1 = nível: repete).

## P01079 – Acionamento do Ciclo por Parâmetro

Para que serve: é o "botão de disparo" da Função Posicionador pela rede: o CLP escreve 1 e o drive executa o ciclo escolhido em P01080.

## P01080 – Ciclo Acionado pelo Parâmetro P01079

Para que serve: qual ciclo o P01079 dispara. Número positivo: executa um movimento do ciclo a cada disparo. Negativo: executa o ciclo inteiro.

## P01101 – Primeiro Movimento do Ciclo 01

Para que serve: número do movimento (1 a 10) executado primeiro no ciclo 1. P01102 a P01105 são o 2º ao 5º movimento. 0 encerra o ciclo. Os ciclos 2 a 10 seguem a mesma lógica (P01106 em diante).

## P01151 – Tipo do Movimento 01

Para que serve: o que o movimento 1 faz: 1 controle de torque (Iq), 2 velocidade, 3 posicionamento relativo (anda X a partir de onde está), 5 posicionamento absoluto (vai até a posição X), 7 jog, além de seguidor e busca de zero. Os movimentos 2 a 10 usam P01152 a P01160.

## P01171 – Referência de Posição (fração de volta) do Movimento 01

Para que serve: destino (absoluto) ou deslocamento (relativo) do movimento 1, em fração de volta: 16384 = 1 volta, 4096 = 90°, 8192 = 180°. As voltas inteiras ficam em P01181.

## P01191 – Referência de Velocidade/Iq do Movimento 01

Para que serve: velocidade do movimento 1, em rpm (no tipo torque: décimos de ampère). Valor negativo inverte o sentido.

## P01201 – Aceleração do Movimento 01

Para que serve: aceleração do movimento 1, em rpm/s (no tipo torque: A/s).

## P01211 – Desaceleração do Movimento 01

Para que serve: desaceleração do movimento 1, em rpm/s.
