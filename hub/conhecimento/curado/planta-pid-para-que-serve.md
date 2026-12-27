<!-- simuladores: planta-pid -->
# Para que serve cada parte da Planta piloto de controle PID

Explicação didática da planta piloto com quatro malhas PID (vazão, pressão, nível e temperatura). Os valores são os do guia do simulador; o tamanho dos tanques, a curva da bomba e a potência do aquecedor são valores de exemplo.

## O que é controle PID

Para que serve: manter uma medição (PV) igual ao valor desejado (SP) mexendo numa saída (MV). O **P** reage ao erro de agora, o **I** soma o erro que sobrou até zerar, o **D** freia quando a medição muda depressa. Kc é o ganho, Ti o tempo integral e Td o tempo derivativo.

Como usar: na aba Malhas, passe o controlador para AUTO e mude o SP. Veja a resposta na Tendência.

## FIC-01, a malha de vazão

Para que serve: mantém a vazão medida pelo FIT-01 (0 a 25 L/min) abrindo e fechando a válvula FV-01. É a malha mais rápida: constante de tempo perto de 1,4 s. Sintonia de partida: Kc 0,6 e Ti 1,5 s. Em malha de vazão quase nunca se usa a ação derivativa, porque o sinal tem ruído.

## PIC-01, a malha de pressão

Para que serve: mantém a pressão do recalque (PT-01, Smar LD301, 0 a 4 bar) mudando a velocidade da bomba pelo inversor CFW500. Na estratégia 3, a válvula vira o consumo e a pressão fica constante. Sintonia de partida: Kc 0,8 e Ti 0,6 s.

## LIC-01, a malha de nível

Para que serve: mantém o nível do vaso de inox TQ-02 (com visor de nível de vidro) (0 a 80 cm). Pode ler o ultrassom LT-01 (VEGASON 61) ou o hidrostático LT-02 (Smar LD301). É lenta: use Tempo × 10. Sintonia de partida: Kc 6 e Ti 120 s.

## Controle em cascata

Para que serve: o LIC-01 (mestre) não mexe na válvula; ele pede uma vazão ao FIC-01 (escravo), e o escravo cuida da válvula. Se a bomba mudar de velocidade, o escravo corrige a vazão antes de o nível sentir. Estratégias 5 e 6. Regra: sintonize primeiro o escravo, depois o mestre.

## TIC-01, a malha de temperatura

Para que serve: mantém a temperatura na saída do aquecedor (TT-01, Pt100 Omnigrad S TR66 com transmissor de cabeçote iTEMP TMT182, 0 a 100 °C) pela potência do aquecedor de 12 kW. Tem **tempo morto**: a água leva um tempo para ir do aquecedor ao sensor, e esse tempo cresce quando a vazão cai. Sintonia de partida: Kc 3, Ti 30 s e Td 4 s.

## Válvula de controle FV-01 e posicionador FY-01

Para que serve: é o elemento final das malhas de vazão e de nível. Globo DN25, igual porcentagem, com posicionador Smar FY301 de 4 a 20 mA. É **ar para abrir**: sem ar de instrumentos, ela fecha.

## Bomba B-01 e inversor SC-01 (CFW500)

Para que serve: a bomba centrífuga faz a água circular; o inversor WEG CFW500 muda a velocidade de 0 a 60 Hz. A pressão cai com o quadrado da velocidade e a vazão com a velocidade (leis de afinidade).

Como ligar: com CLP, o inversor é um adapter EtherNet/IP no IP do simulador (arquivo EDS na aba CLP). Palavra de controle 16#0017 gira; referência 8192 = 60 Hz. Antes, clique em Preparar para a rede na aba Inversor.

## Aquecedor TQ-03 e suas proteções

Para que serve: aquece a água de passagem. Só liga com a chave ligada, com vazão acima de 1,5 L/min (chave de fluxo FSL-01) e com o termostato de segurança TSHH-01 armado. Acima de 85 °C o termostato desarma; rearme depois de esfriar, na aba Processo.

## Ensaio em degrau (curva de reação)

Para que serve: descobrir como o processo responde. Em manual, dá-se um degrau na saída e mede-se o ganho K, a constante de tempo τ e o tempo morto θ. Com eles, as regras de Ziegler-Nichols, CHR, Cohen-Coon e IMC sugerem Kc, Ti e Td. Fica na aba Sintonia.

## Ensaio do relé

Para que serve: sintonizar sem abrir a malha. Em automático, a saída alterna e a medição oscila; da oscilação saem o ganho crítico Ku e o período crítico Pu. Fica na aba Sintonia.

## Como ligar no CLP

Os instrumentos vão por Modbus TCP: o simulador é cliente e o CLP é o servidor, na porta 502. O simulador escreve 14 Holding Registers (FIT_01, PT_01, LT_01, LT_02, TT_01, TT_02, ZT_01, chaves, frequência e corrente) e lê 4 Input Registers (FY_01, TY_01, SY_01, CMD_B01). Criar todos os endereços é opcional. O inversor vai por EtherNet/IP. Com o CLP conectado, o PID é o do programa do CLP: use o exemplo PRG_PID.st.

## Realidade virtual

A planta abre no celular com óculos, pelo QR Code. A mesa de comandos (tecla C no PC) tem três páginas: Malhas, Planta e Inversor CFW500.


## Botão Demonstração e botão Zerar tudo da planta PID

Para que serve o botão Demonstração: ver o processo rodando no 3D sem programar nada. Ele configura todos os instrumentos e o inversor e liga um CLP virtual já programado, que controla a pressão pelo inversor, o nível em cascata com a vazão pela válvula e a temperatura pelo aquecedor.

Como usar: aba Aula, botão Demonstração. Na aba CLP aparece a IHM do CLP virtual, com PV, SP e saída de cada malha. Para parar, clique em Encerrar a demonstração.

Para que serve o botão Zerar tudo: começar do zero. Os instrumentos e o inversor voltam ao estado de fábrica, o CLP é desligado, as malhas ficam em manual e as missões voltam a ficar por fazer. Pede dois cliques.

Como usar depois de zerar: configure cada instrumento na aba Instrum., parametrize o inversor pela HMI na aba Inversor (P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4, P0228 = 5), depois ligue o seu CLP na aba CLP e teste.

## Abrir o painel e ver o inversor CFW500

Para que serve: ver o inversor montado na placa do painel, como na instalação real.

Como usar: aba Inversor, botão Abrir o painel, ou clique na porta do painel no 3D. O botão Ver o inversor de perto leva a câmera até o CFW500. A HMI da aba Inversor é igual à do produto: visor de 7 segmentos e nove teclas.

## Comissionamento dos instrumentos (aba Instrum.)

Para que serve: cada instrumento da planta é um equipamento de verdade, com a configuração dele. O controlador e o CLP só recebem os 4 a 20 mA e convertem com a escala de projeto. Instrumento com a faixa errada dá medição errada na sala de controle.

Como usar: na aba Instrum., clique em Comissionar do zero e confirme. Todos voltam ao estado de fábrica. Escolha um instrumento, veja a lista "O que falta neste instrumento" e ajuste. As missões 9 a 15 conferem. "Deixar tudo pronto" aplica o ajuste de projeto em todos.

## Ajuste de projeto de cada instrumento da planta PID

- PT-01 (Smar LD301): 0 a 4,000 bar, função LINEAR. De fábrica vem com 0 a 25 bar e a sala de controle lê 0,24 bar com 1,5 bar na linha.
- LT-01 (VEGASON 61): Calibrar mín. 0 % = 1,100 m e Calibração Máx. 100 % = 0,300 m, pelo módulo de ajuste de quatro teclas (ESC, +, ->, OK).
- LT-02 (Smar LD301 de nível): 0 a 800 mmH2O. Cada centímetro de água vale 10 mmH2O.
- TT-01 (TR66 com TMT182): Pt100, ligação igual à do inserto (3 fios), 0 a 100 °C, saída 4-20 mA. O código 281 libera a configuração.
- TT-02 (Smar TT301): 0 a 100 °C, Pt100 a 3 fios.
- FY-01 (Smar FY301): auto setup, caracterização Lin, ar para abrir, modo Auto.
- FIT-01 (Proline Promag W 10 DN25): Upper range value output 25 dm³/min e On value low flow cutoff 0,3 dm³/min. De fábrica vem com 75 dm³/min e a sala de controle lê um terço da vazão.
- LSH-01 (VEGASWING 61 de nível alto): chave de modo em A. LSL-01 (nível baixo): chave de modo em B.
- FSL-01 (ifm SI5000): ajuste de vazão alta com a vazão de trabalho e ponto de comutação no LED 2.
- TSHH-01 (Danfoss KP 81): escala em 85 °C. Rearme manual.
- TY-01 (Eurotherm EPack): entrada analógica 4-20 mA e disparo em burst. Pelas quatro teclas: Enter até AnaIn Type, setas até 4-20mA, Enter, e Finish = Yes.
- SC-01 (CFW500): P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4 e P0228 = 5.

## Por que o aquecedor da planta PID não liga

Para que serve a pergunta: o contator K2 só fecha com cinco coisas em série: o relé da chave de nível baixo LSL-01 energizado, o contato do monitor de fluxo FSL-01 fechado, o termostato TSHH-01 armado, a emergência BE-01 destravada e a chave do aquecedor ligada. Também precisa dos 24 Vcc de campo (disjuntores F1 e F2).

Como resolver: na coluna da direita, veja as lâmpadas. LSL-01 acesa com água no tanque: o VEGASWING está no modo A; passe para B. FSL-01 acesa com água passando: faça o ajuste de vazão alta do SI5000 e baixe o ponto de comutação para o LED 2. TSHH-01 acesa: espere esfriar e aperte o rearme. K2 fechado e potência zero: o EPack está com a entrada em tensão; passe para 4-20 mA; ou o disjuntor Q2 ou os fusíveis F10 estão abertos. Se tudo parece normal, siga os 24 Vcc com o multímetro de X1:20 a X1:24: onde somem está o contato aberto ou o fio solto.

## Chave magnética dos transmissores Smar

Para que serve: fazer o ajuste local sem abrir o transmissor. Há dois furos em cima: Z e S.

Como usar: clique em Z para pôr a chave; as opções passam no visor. Tire a chave na opção desejada e use S para entrar ou mudar o valor. Com o jumper em "simples", Z por 2 s faz o zero e S por 2 s faz o span com a pressão aplicada no momento.

## Painel elétrico da planta PID: para que serve cada disjuntor

- Q0: disjuntor geral. Desligado, os bornes de entrada continuam com 380 V.
- Q1: disjuntor-motor WEG MPW18 que alimenta o inversor CFW500. Tem bobina de subtensão URMP: na emergência ou na falta de energia ele abre sozinho e só volta à mão.
- Q2: alimenta o contator K2, os fusíveis F10 e o EPack do aquecedor.
- F1: comando. Alimenta a fonte de 24 Vcc G1 e a bobina URMP.
- F2: 24 Vcc de campo. Desligado, os transmissores vão a 0 mA e a válvula fecha.
- F3: 24 Vcc do switch SW1. Desligado, o CLP perde o inversor e as medições.
- F10: fusíveis ultrarrápidos do EPack.
- BE-01: botão de emergência na porta. Derruba o Q1 e o K2.

Como usar: clique nos disjuntores dentro do painel no 3D, ou no cartão Painel elétrico da aba Inversor.

## A bomba não volta depois da emergência na planta PID

Como resolver: destrave o BE-01, abra o painel e arme o disjuntor-motor Q1 pela tecla I. Com a emergência apertada o Q1 não arma, porque a bobina de subtensão está sem tensão.

## Multímetro da planta PID

Para que serve: medir tensão alternada, tensão contínua e a corrente das malhas dentro do painel.

Como usar: na barra Focar, em Painel elétrico, clique em Multímetro. Escolha a escala, escolha a ponta vermelha ou preta e clique num ponto dourado. Zero miliampère é malha aberta ou sem 24 V; quatro miliampères é o zero da medição.

## Levar a câmera até um instrumento na planta PID

Como usar: escolha o instrumento na aba Instrum. ou na barra Focar, embaixo das vistas. De perto, as teclas, os furos Z e S, as chaves e as tampas funcionam no próprio 3D.
