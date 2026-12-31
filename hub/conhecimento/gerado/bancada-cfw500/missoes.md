<!-- simuladores: bancada-cfw500 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de bancada-cfw500 1.13.0.2 -->
# Missões (exercícios) da bancada didática CFW500

Trilha de missões da bancada: cada missão tem o objetivo e os passos de montagem e parametrização. A bancada confere sozinha quando a missão está completa.

## Missão 1: Energizar o inversor

Leve a rede até o inversor passando pelo disjuntor Q1 e aterre o inversor. Depois feche Q1 e ligue a chave geral da bancada.

1. X1 L1, L2, L3 → Q1 bornes 1, 3, 5
2. Q1 bornes 2, 4, 6 → inversor R/L1, S/L2, T/L3
3. X1 PE → PE do inversor
4. Feche Q1 e ligue a chave geral: o display acende

## Missão 2: Fechar e ligar o motor, informar a placa

O motor tem 6 pontas: feche os enrolamentos conforme a rede da bancada (triângulo em 220 V, estrela em 380 V), ligue U, V, W e PE do inversor ao motor e grave os dados da placa no grupo MOTOR. A placa aparece clicando no motor (Explicação).

1. Rede 220 V: triângulo, com U1–W2, V1–U2 e W1–V2
2. Rede 380 V: estrela, com W2–U2–V2 juntos
3. U → U1, V → V1, W → W1 e PE → PE
4. P0400 = tensão do motor nesse fechamento (220 ou 380 V) · P0401 = corrente (3,0 ou 1,7 A)
5. P0402 = 1725 rpm · P0403 = 60 Hz · P0404 = 5 (1 HP) · P0399 = 82,6 % · P0407 = 0,80

Parâmetros da missão: P0400 = 220; P0401 = 3; P0402 = 1725; P0403 = 60; P0404 = 5; P0399 = 82,6; P0407 = 0,8

## Missão 3: Comando local pela HMI

Em modo LOCAL (fábrica), gire o motor pela tecla I, leve a referência a 30,0 Hz com as setas, inverta o sentido pela tecla de giro e pare com a tecla O.

1. Tecla I: o motor parte na velocidade mínima (P0133)
2. Setas ▲▼ na tela de monitoração: 30,0 Hz
3. Tecla de sentido de giro: desacelera, inverte e volta a 30 Hz
4. Tecla O: para por rampa

## Missão 4: Rampas e limites de velocidade

Ajuste aceleração de 3 s, desaceleração de 5 s, mínima de 5 Hz e máxima de 60 Hz. Depois acelere até a máxima e confira no display.

1. P0100 = 3,0 s · P0101 = 5,0 s
2. P0133 = 5,0 Hz · P0134 = 60,0 Hz
3. Gire e suba a referência até travar em 60,0 Hz

Parâmetros da missão: P0100 = 3; P0101 = 5; P0133 = 5; P0134 = 60

## Missão 5: Partida por entrada digital (2 fios)

Use a chave K1 para ligar e desligar pela DI1. De fábrica as DIs são NPN: ativam quando ligadas ao GND. As DIs só comandam em REMOTO: ajuste P0220 = 1 (sempre REMOTO) e deixe a referência do remoto na HMI.

1. GND (borne 16) → K1 13 · K1 14 → DI1 (borne 1)
2. P0220 = 1 (sempre REMOTO): aparece REM no display. Com o P0220 de fábrica, a tecla LOC/REM faz o mesmo
3. P0222 = 0 (referência REM pelas teclas da HMI)
4. K1 ligada: gira na mínima (3,0 Hz) e as setas ▲▼ mudam a velocidade · K1 desligada: para por rampa

Parâmetros da missão: P0220 = 1; P0222 = 0

## Missão 6: Sentido de giro pela DI2

Com o motor girando em REMOTO, use a chave K2 na DI2 (função de fábrica: sentido de giro) para inverter a rotação.

1. GND → K2 13 · K2 14 → DI2 (borne 3)
2. P0220 = 1 (sempre REMOTO) · P0222 = 0
3. K1 ligada: gira no sentido horário
4. K2 ligada: desacelera, inverte e acelera no anti-horário

Parâmetros da missão: P0220 = 1; P0222 = 0

## Missão 7: Referência pelo potenciômetro (AI1)

Ligue o potenciômetro: +10 V no extremo 3, cursor na AI1 e extremo 1 no GND. Com P0220 = 1 (sempre REMOTO) e P0222 = 1 (fábrica) a velocidade acompanha o botão.

1. +10 V (borne 8) → RP1 3
2. AI1 (borne 6) → RP1 2 (cursor)
3. GND (borne 4) → RP1 1
4. P0220 = 1 (sempre REMOTO) · P0222 = 1 · K1 ligada
5. Gire o potenciômetro do mínimo ao máximo e veja P0018 e a frequência

Parâmetros da missão: P0220 = 1; P0222 = 1

## Missão 8: Medir a AI1 com o multímetro

Ponha o multímetro em V⎓, a ponta vermelha na AI1 (borne 6) e a preta no GND (borne 4). Ajuste o potenciômetro até ler 5,00 V e compare com P0018 (50 %).

1. Seletor do multímetro em V⎓
2. Ponta vermelha no borne 6 (AI1) · ponta preta no borne 4 (GND)
3. Gire o potenciômetro até 5,00 V (± 0,10 V)

## Missão 9: Partida a 3 fios (Start / Stop)

Botão verde S1 (contato NA) dá a partida com um pulso e o vermelho S2 (contato NF) para. Programe DI1 = Start e DI2 = Stop. Se aparecer CONF, falta programar uma das duas.

1. GND → S1 13 · S1 14 → DI1
2. GND → S2 21 · S2 22 → DI2 (contato NF: fio partido = motor parado)
3. P0263 = 6 (Start) · P0264 = 7 (Stop)
4. P0220 = 1 (sempre REMOTO) · P0226 = 0 (sentido horário fixo no REM) · P0222 = 0
5. Pulso em S1: gira e continua · pulso em S2: para

Parâmetros da missão: P0220 = 1; P0263 = 6; P0264 = 7; P0222 = 0; P0226 = 0

## Missão 10: Multispeed: 4 velocidades por chaves

K1 liga o motor (DI1) e as chaves K3 (DI3) e K4 (DI4) escolhem a velocidade: 10, 20, 40 e 60 Hz. DI4 é o bit menos significativo. K2 (DI2) continua invertendo o sentido de giro.

1. K1 → DI1 · K2 → DI2 · K3 → DI3 · K4 → DI4 (todas com o comum no GND)
2. P0220 = 1 (sempre REMOTO) · P0222 = 8 (Multispeed) · P0265 = 13 · P0266 = 13
3. P0124 = 10 · P0125 = 20 · P0126 = 40 · P0127 = 60 Hz
4. K1 ligada · passe pelas 4 combinações de K3 e K4
5. K2 ligada: inverte o sentido (a DI2 fica com a função de fábrica, P0264 = 8)

Parâmetros da missão: P0220 = 1; P0222 = 8; P0265 = 13; P0266 = 13; P0124 = 10; P0125 = 20; P0126 = 40; P0127 = 60; P0134 = 66

## Missão 11: Sinalização pelas saídas digitais

O relé DO1 acende o sinaleiro verde H1 enquanto o motor gira (Run) e o transistor DO2 acende o amarelo H3 acima de 30 Hz (F > Fx).

1. +24 V (9) → DO1-RL-C (11) · DO1-RL-NA (13) → H1 X1 · H1 X2 → GND (16)
2. +24 V (9) → H3 X1 · H3 X2 → DO2-TR (10): o transistor fecha para o GND
3. P0275 = 11 (Run) · P0276 = 2 (F > Fx) · P0288 = 30,0 Hz
4. P0220 = 1 (sempre REMOTO) · K1 ligada
5. Leve o potenciômetro abaixo e acima de 30 Hz e depois desligue K1

Parâmetros da missão: P0220 = 1; P0275 = 11; P0276 = 2; P0288 = 30

## Missão 12: Emergência como falha externa

Ligue o contato NF do botão de emergência S0 entre o GND e a DI4 e programe a DI4 como "Sem Falha Ext.". Apertando S0 o inversor mostra F0091; solte S0 e rearme com a tecla O.

1. GND → S0 11 · S0 12 → DI4 (borne 7)
2. P0220 = 1 (sempre REMOTO) · P0266 = 19 (Sem Falha Ext.)
3. K1 ligada: o motor gira. Aperte S0: F0091 e o motor para por inércia
4. Desligue K1, gire para soltar S0 e aperte a tecla O para o reset

Parâmetros da missão: P0220 = 1; P0266 = 19

## Missão 13: Entrada analógica em 4-20 mA

Troque o potenciômetro pelo gerador de sinal em mA. Mude a chave S1.1 do plug-in para corrente (aba Bancada) e P0233 = 1. Com 12 mA a AI1 mostra 50 %. Solte um fio do laço e veja o alarme A0163.

1. G1 + → AI1 (6) · G1 − → GND (4) · gerador em mA
2. Chave S1.1 do plug-in em mA (aba Bancada) · P0233 = 1 (4 a 20 mA)
3. Ajuste 12,0 mA: P0018 = 50,0 %. Com P0220 = 1 e K1 ligada, o motor acompanha o sinal
4. Remova um fio do laço: A0163 (sinal abaixo de 2 mA)

Parâmetros da missão: P0220 = 1; P0233 = 1; P0222 = 1

## Missão 14: Inércia alta e a regulação do link DC

Acople o volante de inércia (aba Bancada) e ajuste a desaceleração para 1 s. Pare o motor a partir de 60 Hz: a tensão do link DC (P0004) sobe e o inversor estica a rampa sozinho para não cair em F0022.

1. Aba Bancada: acople o volante de inércia
2. P0101 = 1,0 s
3. Gire até 60 Hz e pare: acompanhe P0004 e o aviso "regulação do link DC"

Parâmetros da missão: P0101 = 1

## Missão 15: Corrente de partida: direta × inversor

Abra o monitor "Corrente de partida" (botão no topo). Parta o motor direto da rede, pela contatora, e veja o pico de corrente. Depois monte a partida pelo inversor, leve a referência a 60 Hz e compare as duas curvas: com o inversor a corrente mal passa da nominal.

1. Botão "Corrente de partida", no topo
2. Montagem com contatora: Q1 e chave geral ligados, aperte S1. Pico perto de 7 × In (a placa diz Ip/In = 7,2)
3. S2 desliga. Espere o motor parar
4. Montagem "Só a força": na HMI, referência em 60 Hz e tecla I
5. Compare os picos, o tempo de aceleração e o aquecimento. Repita com o volante de inércia

## Missão 16: Ver a onda da saída no osciloscópio

Ponha o CH1 do osciloscópio entre duas saídas do inversor (U e V) e gire o motor a 30 Hz. Sem filtro aparecem os pulsos do PWM entre +Ud e −Ud; com o filtro ligado aparece a senoide que o motor aproveita. Compare o valor eficaz dos dois casos com P0007.

1. Ponteira CH1 + (amarela) em U e CH1 − (preta com anel amarelo) em V
2. Gire o motor e leve a referência a 30,0 Hz
3. Aba Medições: botão Auto. Aparece o PWM, com cerca de 620 V pico a pico
4. Diminua o tempo por divisão até 200 µs para ver os pulsos de 5 kHz (P0297)
5. Ligue o filtro: senoide de 30 Hz com o mesmo valor de P0007 (110 V)
