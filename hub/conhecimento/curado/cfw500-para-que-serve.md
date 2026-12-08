<!-- simuladores: bancada-cfw500, cfw500, estacao-bombeamento-tq01 -->
# Para que serve cada parâmetro do CFW500

Explicação didática dos parâmetros mais usados do inversor WEG CFW500, com base no manual de programação. Valem para a bancada didática, para o CFW500 em rede e para a estação de bombeamento TQ-01. Faixas, padrões e opções de cada simulador estão na lista de parâmetros dele. Confira sempre no manual do equipamento real.

## P0000 – Acesso aos Parâmetros

Para que serve: libera a alteração dos parâmetros quando a senha está ativa (P0200 = 1). Coloque a senha em P0000 (de fábrica: 5) e os outros parâmetros passam a aceitar mudança. Com a senha desativada, nem é preciso mexer nele.

## P0001 – Referência de Velocidade

Para que serve: mostra a referência que o inversor está recebendo agora, venha de onde vier (HMI, AI1, multispeed, rede). Somente leitura. Compare com P0002/P0005 para ver se o motor chegou na velocidade pedida.

## P0002 – Velocidade de Saída (Motor)

Para que serve: mostra a velocidade real aplicada ao motor, na escala de P0208/P0209 (normalmente em rpm ou Hz). Somente leitura. É o valor que aparece na monitoração da HMI.

## P0003 – Corrente do Motor

Para que serve: mostra a corrente de saída do inversor, em ampères. Somente leitura. Use para ver se o motor está carregado demais (compare com a corrente de placa em P0401) e para conferir a proteção de sobrecarga.

## P0004 – Tensão do Link DC (Ud)

Para que serve: mostra a tensão do barramento CC interno, em volts. Somente leitura. Sobe quando o motor desacelera com carga de inércia alta (o motor vira gerador); se passar do limite, o inversor dá F0022 (sobretensão). Cai com rede baixa ou falta de fase (F0021).

## P0005 – Frequência de Saída (Motor)

Para que serve: mostra a frequência aplicada ao motor, em Hz. Somente leitura.

## P0006 – Estado do Inversor

Para que serve: mostra em que situação o inversor está: pronto (ready), em execução (run), subtensão, falha, autoajuste, configuração (CONF), desabilitado geral etc. Somente leitura. É o primeiro parâmetro a olhar quando o motor não parte.

## P0007 – Tensão de Saída

Para que serve: mostra a tensão aplicada ao motor, em volts. Somente leitura. No controle V/f ela sobe junto com a frequência.

## P0009 – Torque no Motor

Para que serve: mostra o torque estimado no eixo, em % do nominal. Somente leitura.

## P0012 – Estado DI8 a DI1

Para que serve: mostra quais entradas digitais estão acionadas. Somente leitura. Ótimo para diagnóstico de fiação: aperte o botão e veja se o bit da DI muda.

## P0013 – Estado DO5 a DO1

Para que serve: mostra quais saídas digitais (relé e transistor) estão ligadas. Somente leitura.

## P0030 – Temperatura do Módulo de Potência

Para que serve: mostra a temperatura dos IGBTs. Somente leitura. Perto do limite aparece A0050 e depois F0051.

## P0037 – Sobrecarga do Motor Ixt

Para que serve: mostra quanto da proteção de sobrecarga do motor já foi usada, em %. Somente leitura. Em 100 % o inversor dá F0072 (sobrecarga no motor). Sobe com corrente acima de P0156/P0157/P0158 e desce com o motor folgado.

## P0047 – Estado CONFIG

Para que serve: quando o display mostra CONF, este parâmetro diz qual é a situação de configuração incompatível (por exemplo, duas DIs com a mesma função exclusiva). Corrija a programação e o CONF some.

## P0048 – Alarme Atual

Para que serve: mostra o número do alarme ativo (A0046, A0050...). Somente leitura.

## P0049 – Falha Atual

Para que serve: mostra o número da falha ativa (F0021, F0072...). Somente leitura. Para resetar: tecla O (parada) na HMI, DI programada para Reset (20) ou pela rede.

## P0050 – Última Falha

Para que serve: guarda a última falha que aconteceu, mesmo depois do reset. Somente leitura. Os parâmetros seguintes guardam o histórico das falhas anteriores.

## P0100 – Tempo de Aceleração

Para que serve: define em quantos segundos o motor vai de 0 até a velocidade máxima (P0134). Quanto maior o tempo, mais suave a partida e menor a corrente de pico; quanto menor, mais rápida a partida, mas com risco de sobrecorrente e de limitar a corrente em P0135.

Exemplo: P0134 = 60 Hz e P0100 = 10,0 s → o motor ganha 6 Hz por segundo. Para ir de 0 a 30 Hz leva 5 s.

Como ajustar: comece com 5 a 10 s. Cargas pesadas ou de inércia alta (ventilador grande, volante) pedem tempo maior. A 2ª rampa usa P0102.

## P0101 – Tempo de Desaceleração

Para que serve: define em quantos segundos o motor vai da velocidade máxima (P0134) até 0 quando a parada é por rampa (P0229 = 0). Tempo curto demais com carga de inércia alta faz o motor devolver energia ao inversor: a tensão do link DC (P0004) sobe e aparece F0022 (sobretensão). Aí aumente P0101 ou use a regulação do link DC (P0151).

## P0102 – Tempo de Aceleração da 2ª Rampa

Para que serve: tempo de aceleração usado quando a 2ª rampa está ativa (escolhida por P0105: DI programada para 2ª rampa, rede etc.). Útil para ter duas velocidades de rampa na mesma máquina, por exemplo uma rápida no ajuste e uma suave na produção.

## P0103 – Tempo de Desaceleração da 2ª Rampa

Para que serve: tempo de desaceleração da 2ª rampa. Funciona como P0101, mas vale quando a 2ª rampa está ativa (P0105).

## P0104 – Rampa S

Para que serve: arredonda o início e o fim das rampas (formato em S), em vez de uma rampa reta. Diminui o tranco mecânico em esteiras, elevadores e transportadores de garrafas. 0 = rampa linear.

## P0105 – Seleção 1ª/2ª Rampa

Para que serve: escolhe quem decide se vale a 1ª rampa (P0100/P0101) ou a 2ª (P0102/P0103): sempre a 1ª, sempre a 2ª, uma entrada digital, a serial/USB, a rede (CO/DN/PB/Eth) ou a SoftPLC. No CFW500 em rede, P0105 = 5 deixa o CLP escolher a rampa pela palavra de controle.

## P0120 – Backup da Referência de Velocidade

Para que serve: define se o inversor lembra a última referência ajustada pela HMI (P0121) quando é desligado e ligado de novo.

## P0121 – Referência via HMI

Para que serve: é a velocidade ajustada pelas setas ▲▼ da HMI, quando a referência está nas teclas (P0221 ou P0222 = 0). Pode ser escrita direto no parâmetro também.

## P0122 – Referência JOG

Para que serve: velocidade do JOG, o movimento de ajuste que só gira enquanto o comando está apertado (tecla JOG da HMI ou DI programada como JOG). Use um valor baixo, para posicionar a máquina com segurança.

## P0124 – Referência 1 Multispeed

Para que serve: é a 1ª das 8 velocidades fixas do multispeed. Vale quando a referência está em Multispeed (P0221/P0222 = 8) e todas as DIs de multispeed estão desligadas.

Como funciona o multispeed: até 3 entradas digitais programadas com a função 13 (Multispeed) formam um número binário de 3 bits (MS2, MS1, MS0). Cada combinação escolhe uma velocidade de P0124 a P0131. No CFW500, DI1 ou DI2 fazem o bit MS2, DI3 faz o MS1 e DI4 faz o MS0. Com só duas DIs (DI3 e DI4) você tem 4 velocidades (P0124 a P0127).

| MS2 | MS1 | MS0 | Velocidade |
|---|---|---|---|
| 0 | 0 | 0 | P0124 |
| 0 | 0 | 1 | P0125 |
| 0 | 1 | 0 | P0126 |
| 0 | 1 | 1 | P0127 |
| 1 | 0 | 0 | P0128 |
| 1 | 0 | 1 | P0129 |
| 1 | 1 | 0 | P0130 |
| 1 | 1 | 1 | P0131 |

Para montar o multispeed na bancada, siga a missão e o exercício "Multispeed: 4 velocidades por chaves".

## P0125 – Referência 2 Multispeed

Para que serve: 2ª velocidade fixa do multispeed (combinação MS2 = 0, MS1 = 0, MS0 = 1). Veja a explicação completa em P0124.

## P0126 – Referência 3 Multispeed

Para que serve: 3ª velocidade fixa do multispeed (MS2 = 0, MS1 = 1, MS0 = 0). Veja P0124.

## P0127 – Referência 4 Multispeed

Para que serve: 4ª velocidade fixa do multispeed (MS2 = 0, MS1 = 1, MS0 = 1). Veja P0124.

## P0128 – Referência 5 Multispeed

Para que serve: 5ª velocidade fixa do multispeed (MS2 = 1, MS1 = 0, MS0 = 0). Só é alcançada se uma DI fizer o bit MS2 (DI1 ou DI2 com função 13). Veja P0124.

## P0129 – Referência 6 Multispeed

Para que serve: 6ª velocidade fixa do multispeed (MS2 = 1, MS1 = 0, MS0 = 1). Veja P0124.

## P0130 – Referência 7 Multispeed

Para que serve: 7ª velocidade fixa do multispeed (MS2 = 1, MS1 = 1, MS0 = 0). Veja P0124.

## P0131 – Referência 8 Multispeed

Para que serve: 8ª velocidade fixa do multispeed (MS2 = 1, MS1 = 1, MS0 = 1). Veja P0124.

## P0106 – Tempo da Rampa de Parada Rápida

Para que serve: tempo de desaceleração usado na parada rápida (P0229 = 2 ou DI programada com a função 3 – Parada rápida). É bem mais curto que P0101, para parar a máquina depressa.

## P0133 – Velocidade Mínima

Para que serve: menor velocidade em que o motor gira quando recebe o comando de girar, mesmo que a referência seja menor. Protege motores autoventilados, que esquentam em rotação muito baixa, e bombas que não podem girar devagar demais.

## P0134 – Velocidade Máxima

Para que serve: maior velocidade que o inversor aplica ao motor. Também é a referência das rampas (P0100 e P0101 contam o tempo de 0 até P0134) e o fim de escala das entradas analógicas: 10 V na AI1 corresponde a P0134.

## P0135 – Corrente Máxima de Saída

Para que serve: limite de corrente do inversor. Quando a corrente chega nesse valor durante a aceleração, o inversor segura a rampa até a corrente baixar; em regime, ele reduz a velocidade. Evita a falha de sobrecorrente em partidas pesadas.

## P0136 – Boost de Torque Manual

Para que serve: no controle V/f, soma uma tensão extra em baixa frequência para compensar a queda no estator e dar torque na partida. Pouco boost: o motor não arranca com carga. Boost demais: corrente alta e motor esquentando em baixa rotação.

## P0137 – Boost de Torque Automático

Para que serve: boost automático, proporcional à corrente de carga, que ajusta a tensão sozinho conforme a carga no eixo.

## P0138 – Compensação de Escorregamento

Para que serve: aumenta um pouco a frequência quando a carga aumenta, para compensar o escorregamento do motor de indução e manter a rotação mais constante.

## P0142 – Tensão de Saída Máxima

Para que serve: define a tensão no fim da curva V/f (em % da tensão de entrada), junto com P0143, P0144, P0145 e P0146, que desenham a curva V/f ajustável.

## P0145 – Frequência de Início do Enfraquecimento de Campo

Para que serve: frequência em que a tensão de saída chega no máximo (fim da curva V/f). Acima dela a tensão não sobe mais e o motor trabalha com campo enfraquecido. Normalmente igual à frequência de placa do motor (P0403).

## P0151 – Nível de Regulação do Link DC

Para que serve: quando a tensão do link DC (P0004) passa desse nível na desaceleração, o inversor estica a rampa sozinho para não dar F0022 (sobretensão). Ajuda em cargas de inércia alta sem resistor de frenagem.

## P0156 – Corrente de Sobrecarga 100 %

Para que serve: corrente de proteção contra sobrecarga do motor na velocidade nominal. Junto com P0157 (50 %) e P0158 (20 % ou 5 %) forma a curva Ixt: acima dessa corrente por tempo prolongado, P0037 sobe até 100 % e o inversor dá F0072. Normalmente 1,1 × a corrente de placa (P0401).

## P0157 – Corrente de Sobrecarga 50 %

Para que serve: corrente de sobrecarga do motor a 50 % da velocidade nominal. É menor que P0156 porque o motor autoventilado refrigera menos em baixa rotação. Veja P0156.

## P0158 – Corrente de Sobrecarga em baixa velocidade

Para que serve: corrente de sobrecarga do motor em baixa rotação (20 % ou 5 % da nominal, conforme a versão). Veja P0156.

## P0200 – Senha

Para que serve: ativa ou desativa a senha que protege os parâmetros. Com a senha ativa, é preciso colocar o valor certo em P0000 antes de alterar qualquer parâmetro.

## P0202 – Tipo de Controle

Para que serve: escolhe como o inversor controla o motor. V/f (escalar): simples, serve para bombas, ventiladores e esteiras, vários motores no mesmo inversor. VVW (vetorial de tensão): melhor torque em baixa rotação e velocidade mais precisa; exige os dados de placa do motor e o autoajuste (P0408).

## P0204 – Carrega/Salva Parâmetros

Para que serve: carrega o padrão de fábrica (5 = 60 Hz) ou salva/carrega os conjuntos do usuário. Use para "zerar" o inversor antes de uma programação nova. Depois de carregar o padrão de fábrica, confira de novo os dados do motor.

## P0205 – Parâmetro do Display Principal

Para que serve: escolhe qual parâmetro aparece no display principal da HMI na monitoração (por exemplo, P0002 velocidade ou P0003 corrente).

## P0206 – Parâmetro do Display Secundário

Para que serve: escolhe qual parâmetro aparece no display menor (secundário) da HMI na monitoração.

## P0208 – Escala da Referência (Referência Nominal)

Para que serve: define o valor que a HMI mostra na velocidade nominal, para indicar em rpm, Hz ou numa unidade do processo. Junto com P0209 (unidade) e P0210 (casas decimais).

## P0220 – Seleção LOCAL/REMOTO

Para que serve: decide quem escolhe entre LOCAL e REMOTO: sempre local, sempre remoto, a tecla LOC/REM da HMI, uma DI, a serial ou a rede. Em LOCAL valem P0221, P0223, P0224 e P0225; em REMOTO valem P0222, P0226, P0227 e P0228.

Exemplo: comando por botões no painel → P0220 = 1 (sempre remoto) e as DIs configuradas nos parâmetros REM. Comando pelo CLP em rede → P0220 = 1 e a referência e o gira/para em REM apontando para a rede.

## P0221 – Seleção da Referência em LOCAL

Para que serve: de onde vem a velocidade quando o inversor está em LOCAL: teclas da HMI (P0121), AI1, multispeed, potenciômetro eletrônico (E.P.), serial, rede etc.

## P0222 – Seleção da Referência em REMOTO

Para que serve: de onde vem a velocidade quando o inversor está em REMOTO. Valores comuns: 0 = teclas da HMI, 1 = AI1 (potenciômetro ou 0-10 V / 4-20 mA), 8 = multispeed (DIs escolhem P0124 a P0131), 11 = rede (CO/DN/PB/Eth: a referência vem do CLP em P0685).

## P0223 – Seleção do Sentido de Giro em LOCAL

Para que serve: quem define o sentido de giro em LOCAL: sempre horário, sempre anti-horário, tecla da HMI, DI, serial ou rede.

## P0224 – Seleção Gira/Para em LOCAL

Para que serve: quem dá o comando de girar e parar em LOCAL: as teclas I e O da HMI, uma DI, a serial ou a rede.

## P0225 – Seleção do JOG em LOCAL

Para que serve: quem comanda o JOG em LOCAL: tecla JOG da HMI, DI, serial, rede ou inativo.

## P0226 – Seleção do Sentido de Giro em REMOTO

Para que serve: quem define o sentido de giro em REMOTO: sempre horário, sempre anti-horário, tecla da HMI, DI (4), serial ou rede (9 no CFW500 em rede).

## P0227 – Seleção Gira/Para em REMOTO

Para que serve: quem dá o comando de girar e parar em REMOTO: tecla da HMI (0), DIx (1), serial, rede (4) ou SoftPLC. Com P0227 = 1, a DI programada como Gira/Para (função 1) ou Start/Stop (6/7, partida a 3 fios) comanda o motor.

## P0228 – Seleção do JOG em REMOTO

Para que serve: quem comanda o JOG em REMOTO: DI, serial, rede ou inativo.

## P0229 – Seleção do Modo de Parada

Para que serve: como o motor para quando recebe o comando de parar. 0 = por rampa (segue P0101, parada controlada). 1 = por inércia (o inversor corta a saída e o motor para sozinho, devagar). 2 = parada rápida (usa a rampa curta de P0106). A parada rápida também pode vir de uma DI programada com a função 3.

## P0230 – Zona Morta das Entradas Analógicas

Para que serve: com a zona morta ativa, valores muito baixos na entrada analógica (ruído perto de 0 V / 4 mA) são tratados como zero, e o motor fica parado em vez de girar devagar.

## P0231 – Função do Sinal AI1

Para que serve: o que a entrada analógica AI1 faz: referência de velocidade (padrão), limite de corrente, variável de processo do PID, PTC, uso da SoftPLC etc.

## P0232 – Ganho da Entrada AI1

Para que serve: multiplica o sinal da AI1. Com ganho 1,000, o fim de escala do sinal (10 V ou 20 mA) corresponde à velocidade máxima (P0134). Use para corrigir a escala.

## P0233 – Sinal da Entrada AI1

Para que serve: o tipo de sinal ligado na AI1: 0 = 0 a 10 V ou 0 a 20 mA, 1 = 4 a 20 mA, 2 = 10 a 0 V / 20 a 0 mA (invertido), 3 = 20 a 4 mA. A chave/jumper da AI1 tem de combinar (tensão ou corrente). Em 4-20 mA, sinal abaixo de 2 mA indica cabo rompido (A0163).

## P0234 – Offset da Entrada AI1

Para que serve: soma um deslocamento ao sinal da AI1, para corrigir um zero que não começa em 0.

## P0235 – Filtro da Entrada AI1

Para que serve: filtro (constante de tempo, em segundos) que suaviza o sinal da AI1. Aumente se a velocidade fica oscilando por ruído no sinal.

## P0251 – Função da Saída AO1

Para que serve: o que a saída analógica AO1 indica: referência de velocidade, velocidade real (padrão), corrente, torque, variável de processo etc. Serve para ligar um indicador no painel ou mandar o valor a um CLP.

## P0253 – Sinal da Saída AO1

Para que serve: o tipo de sinal da AO1: 0 a 10 V, 0 a 20 mA, 4 a 20 mA ou invertidos.

## P0263 – Função da Entrada DI1

Para que serve: o que a entrada digital DI1 faz. Funções comuns: 1 = Gira/Para (2 fios), 2 = Habilita geral, 3 = Parada rápida, 4 = Avanço, 5 = Retorno, 6 = Start e 7 = Stop (3 fios), 8 = Sentido de giro, 9 = LOC/REM, 10 = JOG, 13 = Multispeed, 14 = 2ª rampa, 19 = Sem falha externa, 20 = Reset de falhas.

## P0264 – Função da Entrada DI2

Para que serve: o que a DI2 faz. Mesmas opções da DI1 (veja P0263). Exemplo: 8 = sentido de giro (DI ligada inverte), 7 = Stop na partida a 3 fios, 13 = Multispeed.

## P0265 – Função da Entrada DI3

Para que serve: o que a DI3 faz. Mesmas opções da DI1 (veja P0263). Exemplo: 20 = reset de falhas, 13 = Multispeed (bit MS1).

## P0266 – Função da Entrada DI4

Para que serve: o que a DI4 faz. Mesmas opções da DI1 (veja P0263). Exemplo: 10 = JOG, 13 = Multispeed (bit MS0).

## P0271 – Sinal das DIs

Para que serve: define se as entradas digitais são acionadas por NPN (ligando a DI no 0 V/GND) ou PNP (ligando a DI no +24 V). 0 = todas NPN; de 1 a 8, as primeiras DIs passam a PNP (1 = só a DI1, 4 = DI1 a DI4, 8 = todas). Tem de combinar com a fiação dos botões, chaves e sensores.

## P0275 – Função da Saída DO1

Para que serve: o que o relé DO1 sinaliza: sem falha (13), inversor em execução (run), F > Fx (velocidade acima de P0288), corrente acima de Ix (P0290), comando pela rede ou SoftPLC etc. Use para acender uma lâmpada de "pronto", "falha" ou "em funcionamento".

## P0276 – Função da Saída DO2

Para que serve: o que a saída DO2 (transistor) sinaliza. Mesmas opções da DO1 (veja P0275).

## P0287 – Histerese Fx

Para que serve: histerese das funções F > Fx e F < Fx das saídas digitais, para a saída não ficar ligando e desligando quando a velocidade está bem em cima de P0288.

## P0288 – Velocidade Fx

Para que serve: nível de velocidade usado pelas saídas digitais programadas como F > Fx ou F < Fx. Exemplo: liberar uma esteira seguinte só quando o motor passar de 30 Hz.

## P0290 – Corrente Ix

Para que serve: nível de corrente usado pelas saídas digitais programadas como Is > Ix ou Is < Ix, por exemplo para avisar carga alta ou esteira vazia.

## P0295 – Corrente Nominal do Inversor

Para que serve: mostra a corrente nominal do modelo do inversor. Somente leitura. É a base das proteções dos IGBTs.

## P0299 – Tempo de Frenagem CC na Partida

Para que serve: injeta corrente contínua no motor antes da partida, durante esse tempo, para segurar o eixo parado (por exemplo, ventilador girando ao contrário pelo vento).

## P0300 – Tempo de Frenagem CC na Parada

Para que serve: injeta corrente contínua no motor no fim da parada, durante esse tempo, para frear e segurar o eixo. Começa quando a frequência fica abaixo de P0301; a intensidade é P0302.

## P0301 – Frequência de Início da Frenagem CC

Para que serve: na parada, a frenagem CC começa quando a frequência cai abaixo desse valor.

## P0302 – Tensão da Frenagem CC

Para que serve: intensidade da frenagem CC (tensão aplicada). Valor alto freia mais, mas esquenta o motor.

## P0303 – Frequência Evitada 1

Para que serve: o inversor não fica parado em velocidades próximas a esse valor (faixa definida em P0306). Evita ressonância mecânica numa rotação específica.

## P0306 – Faixa Evitada

Para que serve: largura da faixa em volta das frequências evitadas (P0303, P0304) em que o motor não fica girando.

## P0313 – Ação para Erro de Comunicação

Para que serve: o que o inversor faz se a comunicação com o CLP cair (timeout da rede): 0 = nada, 1 = para por rampa, 2 = desabilita geral, 3 = vai para LOCAL, 4 = vai para LOCAL e mantém habilitado, 5 = gera falha (F0249). Em máquina comandada por rede, nunca deixe 0: o motor continuaria girando sem controle.

## P0340 – Tempo de Auto-Reset

Para que serve: depois de uma falha, o inversor faz o reset sozinho após esse tempo. 0 = desligado. Use com cuidado: o motor pode voltar a girar sozinho.

## P0343 – Máscara de Falhas e Alarmes

Para que serve: habilita ou desabilita algumas proteções, como a detecção de falta de fase no motor (F0076) e a falta à terra.

## P0398 – Fator de Serviço do Motor

Para que serve: fator de serviço de placa do motor, usado na proteção de sobrecarga.

## P0399 – Rendimento Nominal do Motor

Para que serve: rendimento de placa do motor, em %. Usado no controle VVW.

## P0400 – Tensão Nominal do Motor

Para que serve: tensão de placa do motor, conforme o fechamento usado (por exemplo, 220 V em triângulo ou 380 V em estrela). Base da curva V/f e do controle VVW.

## P0401 – Corrente Nominal do Motor

Para que serve: corrente de placa do motor, no fechamento usado. É a base das proteções de sobrecarga (P0156 a P0158) e do controle VVW. Informe sempre o valor da placa.

## P0402 – Rotação Nominal do Motor

Para que serve: rotação de placa do motor, em rpm (por exemplo, 1710 rpm num motor de 4 polos em 60 Hz). Usada na compensação de escorregamento e no VVW.

## P0403 – Frequência Nominal do Motor

Para que serve: frequência de placa do motor (60 Hz no Brasil).

## P0404 – Potência Nominal do Motor

Para que serve: potência de placa do motor, escolhida numa lista (em cv/HP e kW).

## P0407 – Fator de Potência Nominal do Motor

Para que serve: fator de potência de placa do motor (cos φ). Usado no controle VVW.

## P0408 – Autoajuste

Para que serve: faz o inversor medir os dados elétricos do motor (como a resistência do estator, P0409) para o controle VVW. Rode com o motor frio, desacoplado se possível e com os dados de placa já informados (P0399 a P0407).

## P0409 – Resistência do Estator

Para que serve: resistência do estator do motor, medida pelo autoajuste (P0408) ou informada à mão. Usada no controle VVW.

## P0520 – Ganho Proporcional do PID

Para que serve: ganho P do regulador PID (controle de pressão, nível, vazão). Quanto maior, mais forte a reação ao erro; alto demais faz o processo oscilar.

## P0521 – Ganho Integral do PID

Para que serve: ganho I do PID. Elimina o erro que sobra em regime (o processo chega exatamente no setpoint). Alto demais deixa o processo lento para estabilizar e oscilando.

## P0522 – Ganho Diferencial do PID

Para que serve: ganho D do PID. Reage à velocidade de mudança do erro. Em bombas e ventiladores normalmente fica em 0.

## P0525 – Setpoint do PID pela HMI

Para que serve: valor desejado (setpoint) do processo, em %, quando o setpoint vem da HMI.

## P0527 – Tipo de Ação do PID

Para que serve: ação direta ou reversa. Direta: quando a variável de processo está abaixo do setpoint, a velocidade sobe (bomba de pressurização). Reversa: o contrário (por exemplo, exaustão).

## P0680 – Estado Lógico

Para que serve: palavra de estado do inversor (bits: habilitado, girando, sentido, falha, LOC/REM...). É o que o CLP lê pela rede para saber a situação do inversor. Somente leitura.

## P0681 – Velocidade em 13 bits

Para que serve: velocidade do motor em 13 bits (8192 = velocidade nominal), usada na troca de dados com a rede. Somente leitura.

## P0682 – Controle Serial/USB

Para que serve: palavra de controle recebida pela serial/USB (bits: habilita rampa, habilita geral, sentido, JOG, LOC/REM, reset).

## P0683 – Referência de Velocidade Serial/USB

Para que serve: referência de velocidade recebida pela serial/USB, em 13 bits.

## P0684 – Controle CO/DN/PB/Eth

Para que serve: palavra de controle que o CLP escreve pela rede (EtherNet/IP, Modbus TCP, CANopen...). Bits principais: bit 0 habilita rampa (gira), bit 1 habilita geral, bit 2 sentido de giro, bit 3 JOG, bit 4 LOC/REM, bit 7 reset de falhas. Só é aceita quando os parâmetros de comando (P0220, P0222, P0226, P0227) apontam para a rede.

## P0685 – Referência de Velocidade CO/DN/PB/Eth

Para que serve: referência de velocidade que o CLP escreve pela rede, em 13 bits: 8192 = velocidade nominal do motor. Exemplo: metade da velocidade = 4096.

## P0695 – Valor para as DOx

Para que serve: permite ao CLP ligar e desligar as saídas digitais do inversor pela rede, quando elas estão programadas para essa função.

## P0810 – Ethernet: Configuração do Endereço IP

Para que serve: como o módulo Ethernet recebe o IP: 0 = pelos parâmetros P0811 a P0819 (IP fixo), 1 = DHCP, 2 = DCP. No laboratório use 0 (IP fixo).

## P0811 – Ethernet: Endereço IP 1

Para que serve: 1º número do IP do inversor (P0811.P0812.P0813.P0814). Exemplo: 192.168.100.20 → P0811 = 192, P0812 = 168, P0813 = 100, P0814 = 20. Depois de mudar o IP, aplique com P0849 = 1.

## P0812 – Ethernet: Endereço IP 2

Para que serve: 2º número do IP do inversor. Veja P0811.

## P0813 – Ethernet: Endereço IP 3

Para que serve: 3º número do IP do inversor. Veja P0811.

## P0814 – Ethernet: Endereço IP 4

Para que serve: 4º número do IP do inversor. Veja P0811.

## P0815 – Ethernet: CIDR da Sub-rede

Para que serve: máscara de sub-rede em notação CIDR: 24 = 255.255.255.0.

## P0816 – Ethernet: Gateway 1

Para que serve: 1º número do gateway (P0816 a P0819). Numa rede só de máquina, sem saída para outras redes, pode ficar 0.0.0.0.

## P0820 – Ethernet: Leitura #3

Para que serve: escolhe qual parâmetro vai na 3ª palavra de entrada da conexão EtherNet/IP (do inversor para o CLP). Exemplo: P0820 = 3 → o CLP recebe a corrente do motor (P0003) a cada ciclo.

## P0849 – Ethernet: Atualiza Configuração

Para que serve: aplica as mudanças feitas nos parâmetros Ethernet (IP, máscara, palavras de troca). Coloque 1: o módulo reinicia com a configuração nova e o parâmetro volta sozinho para 0.
