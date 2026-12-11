<!-- simuladores: bancada-eletropneumatica -->
# Para que serve cada componente da bancada de eletropneumática

Explicação didática de cada peça da Bancada didática de eletropneumática do HUB: para que serve, como ligar e o que o simulador respeita. Os valores medidos e as vias são os do guia do simulador. A numeração das vias segue a ISO 5599: 1 alimentação, 2 e 4 saídas de trabalho, 3 e 5 escapes, 12 e 14 pilotagem.

## Compressor 0P (Ingersoll Rand R5.5i) e reservatório

Para que serve: produz o ar comprimido da bancada. É um compressor de parafuso de 5,5 kW, 0,85 m³/min a 7,5 bar, com reservatório de 200 L.

Como funciona no simulador: entra em **carga** com 6,5 bar e em **alívio** com 7,5 bar. O motor não para a cada ciclo: a válvula de admissão abre (carga) ou fecha (alívio). Depois de 90 s em alívio sem consumo ele entra em espera e volta sozinho quando a pressão cai. A partida é estrela-triângulo (4 s). Ligação fixa: não precisa de tubo.

## Lubrefil 0Z (unidade de conservação)

Para que serve: prepara o ar antes da bancada.

- **Válvula de fechamento** (manopla azul): aberta deixa o ar entrar; fechada corta e **descarrega** a bancada. Feche antes de mexer nos tubos.
- **Filtro**: tira água e sujeira; o condensado junta no copo e o botão preto embaixo drena.
- **Regulador com manômetro**: mantém a pressão de trabalho (use 6 bar). É do tipo com alívio: baixando o ajuste, a pressão da bancada cai junto.
- **Lubrificador**: névoa de óleo para válvulas e cilindros.

## Bloco distribuidor 0D

Para que serve: distribui o ar do Lubrefil para as válvulas. Tem 8 saídas com engate de fechamento automático: saída sem tubo fica fechada. Ligue um tubo de uma saída do 0D até a **via 1** de cada válvula que precisa de ar.

## Cilindro de dupla ação 1A e 2A (Ø20 × 100 mm)

Para que serve: faz força nos dois sentidos. Ar na **via A** (traseira) avança; ar na **via B** (dianteira) recua. Na bancada, 1A empurra a peça do magazine e 2A expulsa a peça para a rampa.

Como ligar: via 4 da válvula 5/2 na A e via 2 na B (assim o cilindro fica recuado em repouso). A 6 bar a força teórica é 189 N no avanço e 158 N no recuo; sem estrangular, avança 100 mm em 0,11 s. O êmbolo é magnético: os sensores 1B1/1B2 e 2B1/2B2 detectam recuado e avançado.

## Cilindro de simples ação 3A (Ø20 × 50 mm, retorno por mola)

Para que serve: faz força só no avanço; a mola recua. Na bancada é o carimbo.

Como ligar: tem **uma via só** (A, no cabeçote traseiro); ligue nela a via 2 de uma válvula 3/2 NF (3V1 ou botão 1S1). No lugar da segunda via fica o respiro com filtro de bronze. Avança 50 mm em 0,06 s e recua pela mola em 0,42 s.

## Válvula 5/2 simples solenoide 1V1 (monoestável)

Para que serve: comanda um cilindro de dupla ação enquanto o solenoide **1M1** estiver energizado. Soltou o comando, a mola volta a válvula e o cilindro recua. Por isso, para manter o cilindro avançado com um pulso, é preciso selo (relé K1 ou Ladder).

Vias: repouso 1 → 2 e 4 → 5; acionada 1 → 4 e 2 → 3. É servopilotada: só comuta com **2,5 bar** ou mais na via 1. Liga em 14 ms e desliga em 21 ms. O parafuso azul é o acionamento manual auxiliar (também precisa da pressão de pilotagem).

## Válvula 5/2 duplo solenoide 2V1 (memória, biestável)

Para que serve: guarda a última posição. Um pulso em **2M1** comuta para 1 → 4 (avança); um pulso em **2M2** comuta para 1 → 2 (recua). Sem sinal, fica onde estava: não precisa de selo.

Detalhes: o piloto pede 1,5 bar; com os dois solenoides ligados ao mesmo tempo ela não muda de posição.

## Válvula 3/2 NF solenoide 3V1

Para que serve: comandar o cilindro de simples ação. Em repouso a via 1 fica fechada e a 2 descarrega pela 3; com o solenoide **3M1** energizado passa 1 → 2 e o cilindro avança.

## Válvula 5/2 duplo piloto pneumático 4V1

Para que serve: válvula de memória comandada por ar, para os exercícios só de pneumática (sem eletricidade). Ar na **14** comuta para 1 → 4; ar na **12** comuta para 1 → 2. Pede 2 bar de pilotagem.

## Válvulas 3/2 NF de botão 1S1 (verde) e 1S2 (vermelho)

Para que serve: comando manual pneumático. Apertando, passa 1 → 2; soltando, a 2 descarrega pela 3. Use para comandar direto o cilindro de simples ação ou para mandar ar na pilotagem 14/12 da 4V1.

## Como regular a velocidade do cilindro: reguladoras de fluxo 1V2, 1V3, 2V2 e 2V3

Para que serve: regular a velocidade de avanço e de recuo dos cilindros 1A e 2A. São reguladoras de fluxo unidirecionais. O ar entra livre no cilindro e é estrangulado ao sair (regulagem na saída).

Como ligar: **via 1 do lado da válvula e via 2 do lado do cilindro**. 1V3 e 2V3, na linha da câmara dianteira (via B), controlam o **avanço**; 1V2 e 2V2, na linha da câmara traseira (via A), controlam o **recuo**. A 6 bar o avanço do 1A leva 0,11 s com 100 % de abertura, 0,52 s com 20 % e 9,47 s com 5 %. Em 0 % o cilindro anda um pouco e para.

## Válvula alternadora 0V1 (elemento OU)

Para que serve: deixa passar para a saída o ar que chegar em qualquer uma das duas entradas. Exemplo: avançar um cilindro tanto pelo botão 1S1 quanto pelo 1S2. Vias: duas entradas 1 e a saída 2.

## Válvula de simultaneidade 0V2 (elemento E)

Para que serve: só sai ar na saída quando chegam as duas entradas ao mesmo tempo. Exemplo: comando bimanual, em que o cilindro só avança com os dois botões apertados. Vias: duas entradas 1 e a saída 2.

## Válvula de escape rápido 0V3

Para que serve: aumentar a velocidade do cilindro descarregando a câmara direto para a atmosfera, perto do cilindro, sem o ar voltar pelo tubo e pela válvula direcional.

Como ligar: via 1 vem da válvula direcional, via 2 vai para a via do cilindro e a via 3 é o escape. Coloque-a o mais perto possível do cilindro, na câmara que você quer esvaziar mais rápido.

## Manômetro 0P1 e pressostato B3

Para que serve: o **manômetro** (0 a 10 bar) mostra a pressão do ponto onde for ligado. O **pressostato** transforma pressão em sinal elétrico: o contato NA 13-14 fecha acima do ajuste, com histerese de 0,4 bar. Use para só liberar o ciclo com pressão suficiente (contato em série no comando ou numa entrada do CLP).

## Silenciador de escape (SL1, SL2...)

Para que serve: abafar o ruído do ar que sai pelos escapes (vias 3 e 5) da válvula direcional. As válvulas já vêm com um silenciador de bronze em cada escape. O silenciador avulso (gaveta *Medição e acessórios*) serve para montar o escape como no esquema: ligue por tubo a via 3 ou 5 da válvula na via do silenciador. O ar que sai por ele conta como escape, não como vazamento, e tem uma pequena perda de carga: o cilindro fica um pouco mais lento no retorno.

## Conexões T (T1, T2, T3)

Para que serve: dividir uma linha de ar em duas (vias a, b e c). Exemplo: levar a mesma saída para o cilindro e para o manômetro.

## Fonte G1 (24 Vcc / 4,5 A)

Para que serve: alimenta todo o comando elétrico. Ligue pela chave verde (o mostrador indica 24,0 V). Os bornes vermelhos são todos +24 V e os azuis todos 0 V. +24 V ligado direto no 0 V desarma a fonte e o mostrador escreve CURTO.

## Botões S0, S1, S2 e chave S3

Para que serve: dar os comandos. **S0** é a emergência (NF 11-12 e NA 23-24, com trava): use o NF em série com o comando. **S1** (verde) e **S2** (vermelho) são pulsadores com NA 13-14 e NF 21-22: S1 no NA para ligar, S2 no NF para desligar o selo. **S3** é chave de 2 posições com trava (por exemplo, automático/manual).

## Relés auxiliares K1, K2 e K3

Para que serve: memória e lógica do comando elétrico. Bobina A1-A2, contatos NA 13-14 e 23-24, NF 31-32. O uso clássico é o **selo**: um contato NA do próprio K1 em paralelo com o botão S1 mantém a bobina ligada depois que você solta o botão; o NF de S2 em série desliga. Outro contato NA do K1 liga o solenoide 1M1. O LED vermelho acende com a bobina.

## Relé auxiliar avulso (K4, K5, K6...)

Para que serve: o mesmo papel dos relés K1 a K3 quando o circuito precisa de mais relés. Bobina 24 Vcc, 2 contatos NA e 1 NF. Fica na paleta Elétrica, gaveta *peças avulsas*, e ganha a identificação na sequência (K4, K5...).

## Contator WEG CWB9 com bloco auxiliar BFB-22

Para que serve: comandar cargas e multiplicar contatos, como num quadro de comando. É o contator tripolar CWB9-11-30C03 com bobina de 24 Vcc e o bloco de contatos auxiliares frontal BFB-22, num módulo com bornes de 4 mm.

Terminais: **A1-A2** bobina (24 Vcc, 5,8 W, cerca de 99 Ω); **1-2, 3-4, 5-6** os três polos de força, NA; **13-14** auxiliar NA e **21-22** auxiliar NF incorporados; **53-54** e **83-84** NA e **61-62** e **71-72** NF do bloco frontal. Com a bobina energizada, os NA fecham e os NF abrem, todos juntos, e o pino azul do bloco afunda. Como a bancada só tem 24 Vcc, os polos de força funcionam como contatos NA comuns (não há motor trifásico para manobrar).

## Cor do cabo elétrico

Para que serve: organizar a fiação. Na barra do diagrama fica o seletor **Cor do cabo** (auto e dez cores). A cor escolhida vale para os próximos cabos, no diagrama e no 3D; botão direito num cabo (ou a tecla C com o ponteiro em cima) pinta um cabo que já existe. Em auto o cabo sai vermelho no +24 V, azul no 0 V e preto no resto. A cor não muda o funcionamento: no diagrama a linha continua mostrando a tensão.

## Relé de tempo KT1 (retardo na energização)

Para que serve: atrasar uma ação. Com a bobina A1-A2 energizada, depois do tempo ajustado (0,5 a 10 s) o contato comuta: 15 é o comum, 15-18 fecha (NA) e 15-16 abre (NF). Desenergizou, volta na hora. Ajuste o tempo clicando no botão azul.

## Solenoides 1M1, 2M1, 2M2 e 3M1

Para que serve: são as bobinas das válvulas (24 Vcc, 2,6 W). Têm dois bornes sem polaridade: um no comando (+24 V por um contato ou por uma saída do CLP) e o outro no 0 V. O LED amarelo acende energizado. Duas cargas em série ficam com 12 V cada e nenhuma atua.

## Sensores magnéticos 1B1, 1B2, 2B1 e 2B2 (PNP, NA)

Para que serve: dizer onde está o cilindro. 1B1 = 1A recuado, 1B2 = 1A avançado, 2B1 = 2A recuado, 2B2 = 2A avançado. São PNP de 3 fios: **BN** (marrom) no +24 V, **BU** (azul) no 0 V e **BK** (preto) é o sinal, que vai numa entrada do CLP ou numa bobina de relé. Marrom e azul trocados: o sensor não funciona e o simulador avisa.

## Sinaleiros H1, H2, H3 e buzzer H4

Para que serve: sinalizar o estado da máquina. H1 verde, H2 vermelho, H3 amarelo (bornes X1 e X2) e H4 sonoro (bornes 1 e 2). Um borne no comando, o outro no 0 V.

## Multímetro

Para que serve: medir o circuito como na bancada real. Em **V⎓** mede tensão entre as pontas (24, 12 ou 0 V). Em **Ω**, com a fonte desligada: contato fechado 0,2 Ω com apito, bobina de relé 480 Ω, solenoide 222 Ω, contato aberto OL.

## CLP S7-1200 CPU 1212C DC/DC/DC

Para que serve: substituir os relés por um programa em Ladder.

Como ligar: **L+** no +24 V e **M** no 0 V (alimentação); **1M** no 0 V (comum das entradas); botões, chaves e fio preto dos sensores em **%I0.0 a %I0.7**; **3L+** no +24 V e **3M** no 0 V (alimentação das saídas); cada solenoide ou sinaleiro num borne **%Q0.0 a %Q0.5**, com o outro borne da carga no 0 V.

No Ladder: contatos NA, NF e borda P; saídas bobina, S, R, TON (T1 a T4), CTU (C1 a C4); memórias %M0.0 a %M1.7; até 32 networks; ciclo de 20 ms. O nome da variável vem da ligação: S1 em %I0.0 vira o contato "S1". Em STOP ou sem alimentação as saídas desligam.
