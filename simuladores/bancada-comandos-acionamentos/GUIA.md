# Laboratório de Comandos e Acionamentos

Uma bancada elétrica em 3D que abre pronta para montar: comandos elétricos, inversor WEG CFW500, soft-starter WEG SSW-05, CLP S7-1200 virtual e oito processos industriais. Você põe os componentes, liga os fios de borne a borne, energiza e mede. A mesma montagem vira painel elétrico e diagrama.

![A bancada ao abrir](guia/abre.jpg)

## Primeiros passos

1. Na lateral, em **Começar de**, escolha **Partida direta**. Ela vem com os fios ligados.
2. Ligue a chave geral (manopla vermelha do X1) e o disjuntor Q1.
3. Segure o botão verde S1: a contatora fecha e o motor parte. O vermelho S0 para.
4. Agora monte você: escolha **Comandos elétricos** (só os componentes, sem fios), toque num borne e depois no outro.

| Em "Começar de" | O que vem |
|---|---|
| Bancada vazia | só a chave geral X1 |
| Comandos elétricos | disjuntor, contatoras, térmico, botões e motor, sem fios |
| Inversor e soft-starter | CFW500, SSW-05, botões, potenciômetro e motor, sem fios |
| Partida direta, com reversão, estrela-triângulo, compensadora, sequencial | montagens com os fios ligados |
| Motor de duas velocidades | Dahlander, com os fios ligados |
| Soft-starter, inversor pelas teclas, inversor pelo potenciômetro | com os fios ligados e a placa do motor gravada no inversor |
| Emergência com relé de segurança | CP-D com dois canais e rearme |
| CLP: partida direta, reversão, estrela-triângulo | fios ligados e programa gravado |
| **Processos industriais em 3D** (botão amarelo) | oito plantas com o quadro ligado e programado |

A montagem fica guardada neste navegador. Se você trocar, **Trazer de volta** recupera a anterior. Para abrir outros circuitos, use **Diagrama → Desenhar e montar → Diagrama pronto**.

## Mexer na bancada

A bancada fica num laboratório de elétrica, com armário, ferramentas, impressora 3D imprimindo e relógio na hora do computador. Isso é cenário: só a bancada faz parte do circuito.

![Bancada montada](guia/bancada.jpg)

| O que fazer | Como |
|---|---|
| Passar um fio | toque num borne e depois no outro. Esc cancela |
| Tirar um fio | toque nele e em Remover (ou Delete) |
| Ligar chaves e disjuntores | toque neles |
| Botões pulsadores | segure |
| Mudar o ajuste de um componente | segure o botão dele no 3D e arraste, ou toque nele e em **Ajustar**: aba **Componente** |
| Chegar perto de um componente | duplo clique nele, ou **Aproximar** |
| Pôr mais componentes | **+ Componente**. Inversores, soft-starters, contatoras e motores entram quantos couberem |
| Escolher o tamanho da bancada | Botão **Tamanho**, ao lado de + Componente: Automático (cresce com a montagem), Compacta, Normal, Grande, Extra, Gigante ou **Sob medida**, de 1,5 a 5 m de largura e de 0,9 a 1,8 m de altura. A escolha fica guardada. |
| Câmera | arraste para girar, dois dedos para deslocar, pinça ou roda para aproximar |

![Lista de componentes](guia/paleta.jpg)

## Ver os componentes de perto

Toque num componente e em **Ver de perto** (ou **Mais → Componentes de perto**). Ele abre grande, dá para girar, trocar o modelo, ver os LEDs em cada situação e ler a ficha do catálogo.

![Relé de falta de fase de perto](guia/rele.jpg)

| Grupo | Componentes |
|---|---|
| Relés eletrônicos | tempo RTW (sete funções), estrela-triângulo RTW-ET, falta e sequência de fase RPW (com ponte A-B para o neutro), sub e sobretensão RPW-SS, nível RNW com reservatório e eletrodos |
| Relés de segurança | CP-D (emergência e porta), CS-D (simultaneidade, bimanual), CPLS-D (cortina de luz) |
| Botões e chaves | Soft Switch, Palm Switch, emergência de dois canais, emergência por cabo CEC, pedal PISW, fim de curso LSW |
| Porta e zona de perigo | SICK i12S, SICK i10 Lock com bloqueio, cortina de luz LGW300 |
| Sinalização | torre luminosa LTW com sirene |

## Ajustar os componentes com o mouse

![Ajuste do relé de tempo direto no 3D](guia/ajuste.jpg)

Tudo que gira ou regula no componente real é ajustado no próprio 3D: na bancada, no painel elétrico, no "Ver de perto" e na frente do componente, no painel do lado.

- **Segure o botão e arraste:** para a direita ou para cima, aumenta. O valor aparece ao lado do ponteiro.
- **Rodinha do mouse** em cima do botão: muda aos poucos. Com `Shift`, o ajuste é fino.
- **Duplo clique no componente:** a câmera chega perto e os fios ficam quase transparentes. *Afastar* volta para onde estava.

| Componente | O que gira |
|---|---|
| Relé de tempo RTW e RTW-ET | faixa (botão de cima) e multiplicador (botão de baixo) |
| Relé térmico RW27 | corrente e o seletor H, HAND, AUTO, A |
| Disjuntor-motor MPW40 | corrente |
| Relés RPW, RPW-SS e RNW | limite de tensão, sub e sobretensão, sensibilidade |
| Relé CS-D | largura do pulso |
| Soft-starter SSW-05 | os quatro trimpots |
| Potenciômetro e gerador de sinal | posição e valor |
| Motor | manípulo amarelo do freio: carga no eixo |
| Reservatório | o nível, arrastando para cima e para baixo |
| Resistor, indutor e capacitor | o valor, na etiqueta |
| Osciloscópio | tempo, posição, nível e a escala de cada canal |
| Multímetro e alicate | a chave |

## Desenhar o diagrama e montar em 3D

![Folha de desenho com a estrela-triângulo](guia/desenho.jpg)

Aba **Diagrama → Desenhar e montar**.

1. Arraste os componentes da lista para a folha. No celular, toque neles.
2. Puxe o fio de um pino até o outro. Soltar no meio de um fio faz a emenda.
3. Toque num componente para mudar o nome ou pôr outro símbolo dele, como o contato 21-22 da contatora.
4. Clique em **Montar na bancada** ou **Montar no painel**. Os componentes entram um a um e cada fio é puxado de borne a borne, na velocidade 1×, 2× ou 4×.

![Montagem acontecendo, com o fio da vez aceso no desenho](guia/montagem.jpg)

- **Diagrama pronto** abre um dos circuitos prontos. **Trazer da bancada** transforma em desenho o que você ligou em 3D.
- **Ligação com outro ponto da folha** evita um fio comprido: escolha o borne onde ele chega, como Q1:4.
- Se as pontas U2, V2 e W2 do motor ficarem soltas, o laboratório fecha em triângulo (220 V) ou estrela (380 V) e avisa.
- **Voltar à bancada de antes** recupera o que estava montado.
- Em **Diagrama da bancada**, **Ver a montagem** desmonta e monta de novo o circuito atual, e o diagrama cresce junto.

### Importar um diagrama feito em outro programa

Em **Desenhar e montar**, toque em **Importar PDF ou imagem** (ou solte o arquivo em cima da folha).

| Arquivo | O que acontece |
|---|---|
| PDF salvo pelo programa de desenho | **Ler o diagrama** acha os componentes pelos nomes (Q1, KM1, FT1) e números de borne, segue as linhas e abre o desenho pronto na folha. Funciona sem internet. |
| Foto, PNG, JPG ou PDF escaneado | **Ler com IA**, quando houver uma IA ligada. Sem ela, **Desenhar por cima** põe o arquivo no fundo da folha para você copiar com os componentes. |

![Diagrama de outro programa lido e pronto para montar](guia/importar.jpg)

Depois de ler, compare com o original e corrija na folha antes de montar. O que ele não entendeu aparece na lista **Confira**.

Para a leitura sair boa: nome ao lado de cada símbolo, números nos bornes (1-2, 13-14, 95-96, A1-A2), ponto nas emendas e L1, L2, L3 e N escritos na ponta das linhas. A leitura sem IA foi feita para força e comando com contatora, disjuntor, fusível, relé térmico, relé de tempo, botões, sinaleiros e motor. Relé de segurança, bornes do inversor e folhas com o circuito repartido em várias páginas ainda não são lidos direito.

**IA no servidor (opcional).** Quem abre o laboratório pelo Node ou pelo HUB pode ligar a leitura de imagem com uma chave da API da Anthropic, que é paga por uso. Crie `data/ia.json` com `{"chave": "a sua chave", "porHora": 30}` e abra o laboratório de novo. A imagem do diagrama é enviada para a Anthropic nessa leitura. Sem esse arquivo, nada sai do computador.

## Força e comando: o que cada componente faz

![Contatora CWB9 com a ficha](guia/contatora.jpg)

- **Contatora CWB9 e auxiliar CAWB:** a peça do meio afunda quando ela fecha. Segure para empurrar à mão. Na aba **Componente** aparecem a tensão e a corrente da bobina, as manobras e o **intertravamento mecânico** entre duas contatoras.
- **Relé térmico RW27-2D:** a tecla **R** rearma quando ele atuou e testa quando não atuou. Em H e A o teste fica bloqueado; em AUTO e A ele volta sozinho depois de esfriar.
- **Disjuntor-motor MPW40:** a manopla para em **TRIP** quando desarma. Gire para OFF e depois para ON.
- **Minidisjuntor MDW:** curvas B e C.
- **DR RDW:** 30 mA ou 300 mA, e o botão T.
- **Porta-fusível:** clique na gaveta para abrir e ver o fusível. Aberta, ela interrompe o circuito.
- **Cadeado (NR-10):** disjuntores, disjuntor-motor, DR e porta-fusível aceitam cadeado. Ele só entra com o componente desligado e, com ele, ninguém liga.

## Relés eletrônicos e segurança de máquinas

![Relé de segurança com emergência em dois canais](guia/seguranca.jpg)

- **Comando bimanual:** na tela só dá para tocar um botão por vez. Na aba **Componente** do CS-D use **Segurar as duas juntas**, **Uma, e a outra 1 s depois** e **Soltar uma**.
- **Falta de fase e variação da rede:** aba **Componente**, X1. Tira L1, L2 ou L3 e varia a tensão de −20 a +20 %.
- **Nível:** aba **Componente** do reservatório. Mude o nível com a mão ou deixe o motor encher ou esvaziar.
- **Porta com bloqueio:** só abre com 24 V no solenoide E1-E2.
- **Por que o relé não rearma?** A aba **Componente** dele diz o motivo: canal aberto, canal que não abriu, realimentação aberta, curto entre canais.

> O simulador ensina a lógica e a ligação. O projeto de segurança de uma máquina real exige apreciação de risco, NR-12, manual do fabricante e profissional habilitado.

## CLP e Ladder

![O CLP na bancada](guia/clp.jpg)

A bancada ganhou um CLP: um **SIMATIC S7-1200, CPU 1214C DC/DC/Rly**, montado num módulo didático com um borne de 4 mm para cada ponto. Ele é virtual: não precisa de CLP de verdade, de CODESYS nem de rede.

| Borne | O que é |
|---|---|
| L+ e M | alimentação da CPU, 24 Vcc (a fonte G1 da bancada serve) |
| 1M | comum das 14 entradas. Com botões e sensores PNP, vai no 0 V |
| I0.0 a I0.7 e I1.0 a I1.5 | entradas digitais de 24 Vcc |
| 1L | comum dos relés Q0.0 a Q0.4 |
| 2L | comum dos relés Q0.5 a Q1.1 |
| Q0.0 a Q1.1 | saídas a relé: um contato entre o comum e o borne, 2 A |

Como as saídas são contatos, cada grupo pode chavear uma tensão diferente: 24 Vcc num grupo e 220 Vca no outro. Os LEDs da frente acendem como no aparelho: RUN/STOP verde em RUN e amarelo em STOP, um LED por entrada e um por saída.

A chave **STOP / RUN** e o botão azul **LADDER** ficam na placa do módulo. No S7-1200 de verdade o modo muda pelo programa de engenharia; a chave é um recurso da bancada.

### Programar

![O editor Ladder ao lado da bancada](guia/ladder.jpg)

1. Toque em **CLP · Ladder** no alto da tela (ou no botão azul **LADDER** do módulo, que abre o editor ao lado da bancada).
2. Toque em **+ Network**. Cada network tem contatos em série, ramos em paralelo e uma instrução de saída no fim.
3. Toque num **+** da linha para pôr um contato e escolha o endereço. O nome que aparece em cima do contato é o do componente ligado por fio àquele borne ("S1", "K1").
4. Para um OU, toque no contato e em **+ Ramo em paralelo**.
5. Toque na saída para trocar a instrução: bobina, S, R, TON, TOF, CTU ou zerar contador.

Com a CPU em RUN o editor monitora ao vivo: **verde contínuo** conduz, **azul tracejado** não conduz. À direita fica a tabela de variáveis: entradas, saídas, memórias, temporizadores e contadores, com o valor do instante.

| Instrução | O que faz |
|---|---|
| Contato aberto / fechado | conduz com o endereço em 1 / em 0 |
| Borda P / N | vale 1 por uma varredura quando o endereço sobe / desce |
| Bobina, S, R | atribui, liga e mantém, desliga |
| TON | atraso para ligar: Q liga quando IN fica conduzindo pelo tempo PT |
| TOF | atraso para desligar: Q liga com IN e só desliga PT depois que IN cai |
| CTU | soma 1 a cada subida de CU; Q liga quando CV chega em PV |

Endereços: I0.0 a I1.5, Q0.0 a Q1.1, M0.0 a M3.7, T1 a T8 e C1 a C8. Até 32 networks. Varredura de 10 ms.

**Programas prontos** (no alto do editor): entrada acende a saída, partida direta com selo, reversão com intertravamento, estrela-triângulo com temporizador, pisca-pisca com contagem e partida sequencial de dois motores.

**Montagens prontas** (aba Montagem, em "Começar de"): *CLP: partida direta*, *CLP: reversão* e *CLP: estrela-triângulo*. Vêm com as peças, os fios e o programa. É só ligar a chave geral e o Q1.

### Dispositivos que trabalham com o CLP

![Sensores de 3 fios](guia/sensores.jpg)

| Dispositivo | Como usar |
|---|---|
| Sensor indutivo M18, capacitivo M30 e fotoelétrico difuso (SICK) | marrom no +24 V, azul no 0 V, preto na entrada. Toque no alvo para aproximar ou afastar. Na aba Componente dá para trocar entre PNP e NPN |
| Pressostato | toque no manômetro: a pressão sobe e o contato muda |
| Relé de interface mecânico ou de estado sólido | A1(+) e A2 na saída do CLP; 11 e 14 na carga (veja a seção seguinte) |
| Relé de estado sólido | 3(+) e 4(−) em 24 Vcc; a fase da carga passa por 1 e 2. Desligado, ainda deixa passar a fuga do circuito de proteção: o multímetro mostra |
| Válvula solenoide com cilindro | 24 Vcc em A1-A2 e a haste avança |
| Botão iluminado | contato 13-14 para a entrada e LED X1-X2 para uma saída |

![Válvula com cilindro](guia/valvula.jpg)

### Relés de interface: mecânico e de estado sólido

![Os dois relés e o interior de cada um](guia/reles.jpg)

São os relés de trilho Finder da série 38, com 6,2 mm de largura. A base azul é a mesma; muda o relé de encaixe. Na bancada ele fica de lado, para a impressão e o interior ficarem à vista. No painel elétrico vai no trilho, de frente, como na instalação.

| | Mecânico | Estado sólido CC | Estado sólido CA |
|---|---|---|---|
| Carga | 6 A em 250 Vca | 6 A em 24 Vcc | 2 A em 240 Vca |
| Liga em | 5 ms | 0,2 ms | até 12 ms, no zero da senoide |
| Fuga desligado | não tem | 0,001 mA | até 1,5 mA |
| Queda ligado | quase zero | 0,4 V | 1,6 V |
| Carga mínima | 12 V e 10 mA | 1 mA | 35 mA |
| Desgaste | 60 mil manobras a 6 A | não tem contato | não tem contato |
| Contato NF | tem (12) | não tem | não tem |

O que dá para fazer:

- **Ver por dentro**: toque no corpo preto do relé. No mecânico a bobina puxa a armadura e a lâmina muda de contato. No de estado sólido o LED acende e a luz liga a saída.
- **Puxar a trava**: toque na peça preta de cima. O relé solta da base e o LED continua mostrando a tensão em A1-A2.
- **Trocar o relé de encaixe**: na aba Componente, sem mexer nos fios.
- **Errar e ver o que acontece**: polaridade trocada em A1-A2, saída CA em carga de corrente contínua (liga e não desliga), saída CC na rede (queima em curto), curto na carga (o contato solda).
- **Diagnóstico**: o botão **Defeito** também sorteia bobina aberta, contato soldado e saída em curto.

Cuidado com a tensão que engana: sem carga, o multímetro lê 220 V na saída do relé de estado sólido desligado.

## Osciloscópio Minipa MO-1102E

![O MO-1102E na mesa](guia/osc-minipa-3d.jpg)

O osciloscópio da bancada é o **Minipa MO-1102E**, o lançamento da linha: 100 MHz, 1 GSa/s, **2 canais**, tela de 7" e memória de 64 k pontos. O modelo 3D segue a foto do produto no site da Minipa, tecla por tecla, e os menus seguem o manual.

| No painel | O que faz |
|---|---|
| PrtSc | abre a tela cheia, de onde dá para salvar a imagem |
| MENU | fecha o menu da tela |
| F1 a F5 | escolhem o item do menu que está ao lado de cada uma |
| MULTIPURPOSE | move o cursor escolhido |
| RUN/STOP | verde adquirindo, vermelho parado |
| AUTO | acerta escalas, base de tempo e disparo sozinho |
| CH1, CH2 | escolhem o canal de POSITION e SCALE e abrem o menu dele. Tocar de novo desliga o canal. A tecla acende com o canal ligado |
| SET TO ZERO | zera as posições e o nível do disparo |
| DEFAULT, HELP | configuração de fábrica e ajuda |

Canal 1 é azul e canal 2 é laranja, como nos anéis dos conectores. A tela tem as barras do aparelho: em cima, o estado (TRIGED, AUTO, STOP, READY, SCAN), **M** com a base de tempo, a memória e **D** com o atraso; embaixo, **1**, **2**, **M** (matemática) e **T** (disparo).

![Tela cheia com o menu MEASURE](guia/osc-minipa.jpg)

| Tecla | Itens de F1 a F5 |
|---|---|
| CH1 / CH2 | acoplamento DC/AC/GND, limite de banda, volts/div, unidade (V com ponta, A com garra), inverter |
| MATH | tipo (Math ou FFT), operador (+ − × ÷), fonte da FFT, unidade vertical (Vrms ou dBVrms), escala |
| HORI MENU | base de tempo, formato YT ou XY, zerar a posição |
| TRIG MENU | fonte (CH1, CH2 ou rede), subida ou descida, Auto, Normal ou Único |
| ACQUIRE | amostragem, detecção de pico, alta resolução ou média (2 a 256) |
| DISPLAY | persistência desligada, curta, longa ou infinita, e limpar |
| MEASURE | fonte, **todos os parâmetros** numa tabela, e dois parâmetros no rodapé |
| CURSOR | tempo ou tensão, fonte e qual cursor o MULTIPURPOSE move |
| STORAGE | salvar o canal em **REF A**, mostrar, apagar |
| UTILITY | **passa/falha** contra a REF A, tolerância, zerar a contagem, frequencímetro |

CH1 ÷ CH2 com tensão no canal 1 e corrente no canal 2 dá a impedância em ohms; CH1 × CH2 dá a potência.

**Passa/falha na prática:** capture uma partida boa, guarde em REF A, ligue o passa/falha em UTILITY. A tela mostra a faixa de tolerância e conta quantas aquisições passaram e quantas falharam.

**Três fases com dois canais:** CH1 em L1 e CH2 em L2; guarde o CH2 em REF A e leve a ponta para L3. Ficam as três na tela.

## Imagem de cinema

A bancada 3D passou a ser desenhada com sombra de contato (os aparelhos e os cabos escurecem onde encostam), brilho em volta de LED e sinaleiro aceso, a luz do sinaleiro batendo na placa em volta, um risco de faísca quando a contatora abre com o motor puxando corrente (armar ou desarmar um disjuntor sem defeito não solta faísca: o arco fica preso na câmara dele), faísca no disjuntor que desarma por curto e clarão com fumaça quando a proteção geral desarma por curto. As placas dos módulos ganharam grão de pintura, etiqueta de patrimônio e aviso de tensão.

Em **Mais → Imagem de cinema** dá para desligar. Se o computador ficar lento (menos de 18 quadros por segundo), a bancada volta sozinha para a imagem padrão e avisa.

## Medir

![Multímetro, alicate e fasímetro na bancada](guia/instrumentos.jpg)

Os três instrumentos são modelos da Minipa. Escolha o instrumento em **+ Componente** ou na aba **Medir**: aparece a frente dele, igual à real, com a chave, as teclas e o visor funcionando, ligados na bancada. **Ampliar** abre a mesma frente em tela grande. O osciloscópio também está lá.

As teclas de borracha afundam e fazem clique, e a chave estala em cada posição. No celular, ele vibra. Para desligar, use **Mais → Som e vibração**.

| Instrumento | O que faz |
|---|---|
| Multímetro ET-2517A | V CA true RMS e V CC, mV, Ω, continuidade, nS, temperatura, capacitância, diodo, A, mA e µA. Teclas SELECT, RANGE, Δ, HOLD, CREST e REC. Segure HOLD para o detector de campo (EF) |
| Alicate ET-3367C | A CA e CC, V, LoZ, Ω, capacitância, temperatura e NCV. Segure FUNC para o modo VFD. Dá para escolher quantas voltas do fio passam na garra. As pontas de prova ficam plugadas em INPUT e COM: arraste-as até os bornes para medir tensão e resistência |
| Fasímetro MFA-862 | L1, L2 e L3 presentes e sequência direita ou esquerda, com as garras. Sem contato, encostado no motor, mostra o sentido de giro. Só indica com ON apertado |

### Levar o instrumento até o componente

![Multímetro ao lado da contatora](guia/perto.jpg)

- Toque no componente e depois em **Trazer o multímetro**. Ele fica preso no painel, ao lado do componente, e acompanha as pontas quando você muda o ponto de medida.
- Você também pode arrastar o multímetro, o alicate ou o fasímetro da mesa para o painel e de volta.
- **Alicate no fio:** segure a alavanca, do lado esquerdo do alicate. A garra abre. Leve a boca até o fio e solte: ela fecha com um estalo e só então a leitura aparece. Se você arrastar pelo corpo, a garra abre sozinha perto do fio.
- **Fio solto ou preso:** ao puxar um fio e soltar, ele volta a pender. Se quiser prender, toque em **Prender com presilha**, na barra que aparece. Para prender sempre, marque a opção na aba **Bancada**.
- Na aba **Medir**, escolha **Na mesa** ou **Junto de** (o componente).

- **Corrente com o multímetro:** passe a vermelha para o borne **A** ou **mA** e ponha o instrumento em série. Ligado em paralelo desse jeito ele queima o fusível, como na vida real; troque na aba **Medir**.
- **Ponta no borne errado:** ele apita e mostra **InEr**.
- **Saída do inversor:** o multímetro lê os pulsos também; o alicate em VFD lê só o que o motor sente.

- **Osciloscópio de 2 canais:** cada canal ligado tem o plugue BNC e o cabo coaxial até a ponta de prova. Em tensão, o + é a ponta e o − é o jacaré dela; em corrente é uma garra que abraça o fio. No multímetro, no alicate e em cada canal do osciloscópio você escolhe a ponta: **Convencional** ou **Jacaré**. A escolha aparece na aba **Medir**, na tela do osciloscópio e no aviso verde ao pegar a ponta, e fica guardada. As entradas do simulador são isoladas entre si e do terra. Num osciloscópio de bancada comum o jacaré é aterrado e não pode ser preso numa fase.

![Osciloscópio e defasagem](guia/osc.jpg)

| Recurso | Para que serve |
|---|---|
| φ e Δt | defasagem entre os canais, com o diagrama fasorial |
| Matemática | soma, diferença e produto (potência instantânea) |
| SINGLE | captura a corrente de partida |
| XY | elipse de defasagem |
| HARMÔNICAS | espectro até a 25ª |
| FPB | filtro que mostra a senoide escondida no PWM |
| CURSORES | medir tempo e amplitude na tela |

A corrente é positiva do primeiro para o segundo borne do fio. Se a onda aparecer invertida, use **INV**.

![Tensão recortada pela soft-starter](guia/ssw.jpg)

## Do comando ao painel e ao diagrama

A tela **Painel elétrico** põe a mesma montagem dentro de um quadro: trilho DIN, canaletas, régua de bornes, botões e sinaleiros na porta e anilhas com o mesmo número do diagrama. É a mesma simulação da bancada: o que você muda aqui muda lá, e o contrário também.

![Medindo dentro do painel elétrico](guia/painel.jpg)

### Trabalhar dentro do painel

| O que fazer | Como |
|---|---|
| Ligar um fio | Arraste de um borne até o outro, ou toque nos dois. A cor vem da barra de cima. |
| Rotear um cabo | Arraste o cabo e solte em cima de uma canaleta: ele passa por ela. **Caminho mais curto** desfaz. |
| Mudar um componente de lugar | Arraste no trilho, para outra linha ou para baixo da última (cria uma linha nova). Na porta fechada, arraste os botões e sinaleiros. |
| Pôr um componente | **+ Componente** e arraste da lista para dentro do quadro. Motor, fim de curso e o que mais fica no campo aparecem na régua de bornes. |
| Medir tensão, resistência e continuidade | Arraste a ponta do multímetro, no suporte ao lado do quadro, até o borne. Vale também com as pontas do alicate. |
| Medir corrente | Arraste o alicate até o fio. O cabo sai da canaleta numa volta e a garra fecha nele. |
| Ver a forma de onda | O osciloscópio fica no carrinho, à direita (vista **Instrumentos**). Arraste as pontas até os bornes e as sondas de corrente até os fios. |
| Achar um defeito | **Defeito** esconde um problema na montagem. Depois de medir, o mesmo botão mostra a resposta e conserta. |
| Remover | Toque no fio ou no componente e use **Remover**. |

**Arrumar sozinho** volta para a posição automática dos componentes e dos cabos.

O fio que liga dois bornes do campo, como o fechamento do motor, aparece como ponte embaixo da régua. As canaletas, a volta do cabo no alicate e o carrinho são interpretação didática, não um modelo de catálogo.

### O processo que o quadro comanda

O quadro fica na coluna, ao lado da **bomba de transferência B-01**. O motor da montagem é o motor dessa bomba. A ordem do processo:

1. A planta de instrumentação prepara o produto.
2. A bomba B-01 manda o produto para o tanque da envasadora, pela tubulação que passa por cima do corredor.
3. A envasadora enche e tampa os galões de 10 L na esteira.
4. O robô GP25 arruma os galões no rack.
5. O robô móvel leva o rack cheio para a expedição e volta com um vazio.

| O que o aluno faz | O que acontece na fábrica |
|---|---|
| Parte o motor | a bomba gira, o manômetro sobe e o tanque do envase enche |
| Para o motor | a vazão cai a zero, o tanque baixa e, sem produto, a envasadora para e o robô espera |
| Inverte duas fases | a bomba gira ao contrário e quase não manda produto |
| Reduz a rotação no inversor | cai a vazão e, mais ainda, a pressão |

![A bomba ao lado do quadro e o envase ao fundo](guia/processo.jpg)

![Envasadora e robô](guia/envase.jpg)

Os botões **Processo**, **Bomba B-01** e **Envase** levam a câmera até cada parte. A linha no alto da tela mostra vazão, pressão, nível do tanque e galões prontos. Se a montagem não tem motor, a linha roda sozinha.

![Quadro fechado na fábrica](guia/fabrica.jpg)

A tela **Diagrama** desenha força e comando. Vermelho é o que está com tensão agora. As entradas dos relés de segurança, de nível e de falta de fase aparecem num bloco à parte, com os contatos de cada canal. Dá para imprimir, baixar em SVG e ver a lista de fios e de materiais. **Dividir** mostra a bancada ao lado.

![Diagrama](guia/diagrama.jpg)

## Cabos da bancada

Cada cabo procura sozinho um caminho pelos vãos entre os módulos. Ele não atravessa aparelho e não passa na frente do CLP, da fonte, do inversor, de botão nem de sinaleiro. Vale também para o cabo que você arrasta ou prende com a mão: se soltar em cima de um aparelho, ele vai para o lado. Nas montagens muito cheias o cabo pode passar sobre a placa de outro módulo, mas nunca sobre o aparelho.

## Processos industriais

Oito plantas em 3D em volta do quadro. A planta só obedece ao circuito: se um fio está errado, ela responde errado.

Para abrir: aba **Montagem** → **Processos industriais em 3D**, ou o botão **Processos** na tela **Painel elétrico**. O quadro já vem ligado e programado, com a chave geral desligada. Ligue a chave geral e os disjuntores em **Comandos do quadro** e aperte o botão de partida.

![Galeria de processos](guia/processos.jpg)

| Nº | Processo | O que tem no quadro |
|---|---|---|
| 1 | Caixa d'água com duas boias | contatora, relé térmico, boias |
| 2 | Esteira que para na peça | contatora, sensor SICK, relé de interface |
| 3 | Esteira que separa peças | CLP, inversor, três sensores, cilindro |
| 4 | Prensa hidráulica bimanual | relés CP-D e CS-D, eletroválvula, pressostato |
| 5 | Rede de água com pressão constante | CLP com PID, inversor, Smar LD301 |
| 6 | Nível do tanque TQ-01 | CLP com PID, inversor, VEGASON 61 |
| 7 | Célula de solda com robôs | relés CP-D e CPLS-D, cortina, porta, robô, CLP |
| 8 | Forno de aquecimento H-101 | soft-starter, CLP, PT100, queimador intertravado |

![Célula de solda](guia/proc-robo.jpg)

A aba **Processo** mostra as leituras da planta, os comandos do quadro, o que dá para mexer (consumo, torneiras, porta, emergência) e os desafios. Em **Quadro e diagrama**:

- **Ver o quadro se montar**: os componentes e os fios entram um a um.
- **Ver o diagrama**: a força e o comando do que está montado.
- **Desenhar e montar**: mexa no desenho e mande montar. A planta continua ligada ao quadro novo.
- **Sensores do zero**: devolve os sensores ao ajuste de fábrica, para você instalar e configurar.

As plantas ficam na pasta `cenas`, ao lado da tela. O arquivo `laboratorio.html` sozinho funciona, mas sem as plantas.

### Sinais analógicos no CLP

| Endereço | Onde liga | Sinal |
|---|---|---|
| IW64, IW66 | AI0 e AI1 da CPU, comum 2M | 0 a 10 V, 100 kΩ |
| IW96 a IW102 | entradas 0 a 3 do SM 1234 | 4 a 20 mA (280 Ω) ou 0 a 10 V |
| QW96, QW98 | saídas 0 e 1 do SM 1234 | 0 a 10 V ou 0 a 20 mA |
| MD20 a MD48 | memória | número real |

O fundo de escala é 27648. Fio partido em 4 a 20 mA entrega 32767. No Ladder há **comparador**, **escala**, **MOVE**, **PID** e **saída analógica**.

O inversor usa os dois sentidos: a saída do módulo manda a rotação para a AI1, e a AO1 devolve a rotação real para o IW64.

### Instalar e configurar os instrumentos

Tudo na aba **Componente**, com o instrumento alimentado.

**VEGASON 61**

1. Toque no bocal do tanque. O **A** é o certo; o **B** fica no jato e o **C** ao lado da escada.
2. **OK**, **OK**, **OK**: chega em Calibrar mín. **OK** abre a porcentagem e **OK** de novo abre a distância.
3. **+** muda o número, **▸** anda, **OK** grava. Vazio: 3,300 m. Cheio: 0,300 m.

**Smar LD301**

1. Segure a chave no furo **Z**: as opções passam sozinhas. Solte na que quer.
2. Toque no **S** para entrar ou gravar. Em ▲ e ▼, segure o S.
3. Com a linha sem pressão: **TRIM → ZTRIM**. Depois **CONF → RANGE → URV** no fim da faixa.

**TR66 (PT100)**: no Configurador HART, escolha o sensor, a ligação e a faixa, e toque em **Enviar**.

**Sensores de presença**: gire o parafuso de sensibilidade ou mude a distância. A barra mostra a força do sinal e a linha é o ponto em que a saída muda.

## Realidade virtual no celular

O celular no óculos simples (tipo VR Box) entra na **mesma bancada** que está na tela do PC, ou no mesmo painel elétrico. O que a pessoa liga, aperta ou mede de óculos acontece no PC, e o que você muda no PC aparece para ela.

![Os dois olhos](guia/rv.jpg)

### Como entrar

1. No PC, clique em **Realidade virtual**, embaixo da bancada ou do painel elétrico.

![Janela com o QR Code](guia/rv-janela.jpg)

2. Escolha **como a pessoa vai comandar**: pelo olhar ou pelo teclado e mouse deste PC.
3. Ligue o celular no **mesmo Wi-Fi** do PC e aponte a câmera para o QR Code.
4. O celular avisa que a conexão não é particular. É esperado: toque em **Avançado** e **Continuar** (iPhone: **Mostrar detalhes** e **visitar este site**).
5. Quando aparecer **Bancada do PC recebida**, toque em **Entrar com o óculos**, deite o celular e encaixe no óculos. No iPhone, permita o acesso ao movimento.

![Tela de preparo do celular](guia/rv-preparo.jpg)

### Pelo olhar

- Pare a mira sobre um botão, uma chave ou um borne: o anel enche e aciona. O botão pulsador fica apertado enquanto você olha para ele.
- **Ligar um fio:** olhe para um borne e depois para o outro.
- **Menu:** olhe para os pés. Ficar 1 segundo olhando um botão escolhe.

| Botão do menu | O que faz |
|---|---|
| Outro lugar | muda o ponto de onde você olha. Com um processo aberto, leva para dentro da planta: tanque, bomba, instrumento, robô |
| Andar / Parar | anda para onde você olha |
| Multímetro | pega as pontas: olhe para o primeiro borne e depois para o segundo |
| Alicate | olhe para o fio que quer medir |
| Tirar último fio / Cancelar | desfaz a última ligação ou cancela a que está no meio |
| Mais | recentrar, ligar a rede, ir para o painel ou para a bancada, abrir a porta do painel, sair |

### Pelo teclado ou mouse do PC

Clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça de quem está de óculos continua girando a câmera.

| Tecla | O que faz | Mouse (em "Usar o mouse") |
|---|---|---|
| ↑ ↓ | anda para onde a pessoa olha | direito: frente · esquerdo: trás |
| ← → | vira o corpo 30° | mexer para o lado |
| V | vira de costas; de novo, volta para a frente | **esquerdo e direito juntos** |
| Espaço | aciona o que está na mira; segurado, segura o botão | rodinha |
| Enter | próximo ponto | |
| C | abre e fecha a mesa de comandos | |

**Esc** devolve o mouse. Com ele solto, os botões continuam andando em cima do 3D, e o clique prende o mouse de novo. A barra mostra o que está indo para o óculos ("andando para a frente"). **Configurar** troca teclas e botões.

### Dentro da planta

Abra um processo no PC: a pessoa de óculos vai junto para o quadro e, por **Outro lugar**, entra na planta. O que ela aperta no quadro mexe na planta das duas telas.

![Dentro da planta, de óculos](guia/rv-planta.jpg)

### Mesa de comandos

![Mesa de comandos](guia/rv-mesa.jpg)

Um quadro na altura das mãos com o que há na bancada naquele momento: chaves e botões, o display e as teclas do inversor, os ajustes da soft-starter, o CLP, a chave do multímetro e do alicate, e a troca entre bancada e painel. Com um processo aberto entram a página **Processo** (leituras, consumo, porta, emergência) e a frente do **VEGASON 61** e do **LD301**. Pelo PC, tecla **C**. Pelo olhar, baixe um pouco a cabeça e fique olhando **Comandos**.

### Ver o que o óculos vê

Com alguém de óculos aparece o botão **Ver o que o óculos vê**, ao lado de Realidade virtual. Ele abre uma janela grande com o que a pessoa vê, boa para o projetor. **Fechar** ou **Esc** volta à tela normal, do mesmo tamanho de antes.

![Espelho do óculos](guia/rv-espelho.jpg)

### Meta Quest ou só nesta tela

Na janela do QR Code, **Meta Quest ou só nesta tela** abre as outras duas formas. Nelas a bancada é a do próprio aparelho, sem ligação com o PC.

Se sentir enjoo, pare e tire o óculos. Use sentado ou com alguém por perto.

## Inversor e soft-starter

A HMI do CFW500 funciona no 3D e na aba **Componente**; a aba **Parâmetros** mostra a lista completa. A SSW-05 tem trimpots, dip-switches, LEDs, relés e as falhas com o número de piscadas.

![Inversor](guia/cfw.jpg)

## Gráfico de partida

O botão **Gráfico de partida**, na barra de cima, abre a curva de corrente e a de rotação do motor, ao vivo. A miniatura no próprio botão mostra a última partida. Funciona em qualquer tela: bancada, painel elétrico ou diagrama.

![Comparação das partidas](guia/corrente.jpg)

1. Abra o gráfico e dê a partida no motor. A curva nasce na hora, com o pico marcado.
2. Parta de outro jeito. As curvas ficam uma sobre a outra, cada tipo com a sua cor (até duas de cada tipo: a anterior fica tracejada).
3. Passe o mouse para ler corrente, vezes a nominal e rotação de cada curva no mesmo instante.
4. **Rever a partida** repete a cena em 1×, ¼ ou 1/10 da velocidade.

| Botão | O que faz |
|---|---|
| Ampères / × In | troca a escala da corrente |
| Rotação / Conjugado | troca o gráfico de baixo |
| Tudo / 1 s / 0,3 s | quanto tempo aparece. A rodinha do mouse também aproxima |
| Cartão da partida | mostra ou esconde a curva |
| ⤢ | ocupa a tela toda, para projetar |
| Imagem | baixa o gráfico em PNG, para o relatório |

## Defeitos

Aba **Bancada → Sortear um defeito**: fio partido, bobina aberta, contato que não fecha, polo queimado, fusível aberto ou contato de emergência colado, na montagem que estiver na bancada. O aluno mede, acha, confere em **Mostrar** e usa **Consertar**.

**Tempo das proteções térmicas** acelera 10 ou 60 vezes o relé térmico, para não esperar minutos.

## O que é fiel e o que foi simplificado

| Assunto | Como está |
|---|---|
| Circuito | todas as tensões e correntes saem da solução do circuito montado, com os fios de verdade |
| Motor de 1 cv | dados de placa do W22: 3,0 A em 220 V, 1725 rpm, FP 0,80, Ip/In perto de 7 |
| CFW500 | parâmetros, faixas, valores de fábrica, falhas e bornes do manual (plug-in CFW500-IOS) |
| SSW-05 | bornes, trimpots, dips, LEDs e falhas do manual. Só R e S são controladas; T passa direto |
| Forma de onda da soft-starter | calculada com a ponte de tiristores e um motor equivalente, não com o motor completo |
| PWM | portadora de P0297, sem tempo morto nem sobretensão por cabo longo |
| Motor monofásico e Dahlander | valores típicos de catálogo, como exemplo: não são de um modelo específico |
| Relés WEG RTW, RPW, RNW | forma, bornes, LEDs, faixas e funções do catálogo 50058082. No módulo da bancada estão 16 % maiores que o real; no painel, em escala 1:1 |
| CP-D, CS-D, CPLS-D | bornes, LEDs e lógica dos guias de instalação. A posição dos bornes na frente do CS-D e do CPLS-D, a faixa do trimpot do CS-D (0,2 a 3 s) e o rearme pela subida do pulso são interpretação |
| Soft e Palm Switch | forma e dados do catálogo; a numeração 13-14 e 21-22 é de exemplo |
| SICK i12S e i10 Lock | forma pelas fotos do fabricante. Na i10 Lock, as medidas e a numeração dos contatos são de exemplo |
| Cortina LGW300 | os feixes aparecem desenhados; na realidade são infravermelhos |
| Multímetro ET-2517A | faixas, contagens, fusíveis, bornes e teclas da proposta técnica. A precisão do catálogo está na ficha; a leitura simulada só varia no último dígito. O arranjo dos símbolos no visor é aproximado, e a posição de alguns em cada função é interpretação |
| Alicate ET-3367C | posições, faixas e teclas do manual. A resistência do LoZ (300 kΩ) é valor de exemplo |
| Fasímetro MFA-862 | tabela de LEDs, faixa e uso do manual. As cores das garras são de exemplo |
| Sala e fábrica | cenário com a luz calculada antes, por traçado de raios. Medidas aproximadas |
| Processo do envase | exemplo didático. A pressão da bomba segue o quadrado da rotação; a vazão, o nível e os tempos são valores de exemplo |
| Gráfico de partida | valor eficaz da corrente, calculado pelo modelo do motor. A componente contínua da partida aparece no osciloscópio, não aqui |
| Marcas | o nome do fabricante está escrito em letra comum, sem o logotipo |
| Relé térmico RW27-2D | o ajuste vai de 1,2 a 4 A para servir às várias montagens. No real são três modelos (1,2 a 1,8, 1,8 a 2,8 e 2,8 a 4 A): a etiqueta e a escala trocam sozinhas |
| Contatora CWB9 e auxiliar CAWB | tamanho, contatos, potência da bobina e tempos do catálogo. Ela abre abaixo de 90 V (bobina de 220 V) e de 9,6 V (bobina de 24 V): valor de exemplo. A 5ª via da CAWB (51-52) aparece no componente, mas não sai no módulo |
| Disjuntor-motor MPW40, minidisjuntor MDW e DR RDW | forma, medidas e faixas do catálogo. O magnético usa o meio da faixa: 4 × In na curva B e 7,5 × In na C. A numeração e a posição do bloco ACBF são interpretação |
| Intertravamento mecânico, cadeado e gaveta do fusível | o efeito é o real; o desenho do cadeado, da gaveta, da boia, da sirene, dos transformadores e do reator é genérico, sem modelo de fabricante |
| Líquido do reservatório | 10 kΩ e 70 kΩ são valores de exemplo, para usar a sensibilidade do RNW |
| Realidade virtual | mesma escala da bancada e do quadro. O PC manda: o óculos roda a mesma simulação e recebe o estado de cada componente cerca de 6 vezes por segundo, só o que mudou. A distância entre os olhos é de 64 mm. A correção das lentes do óculos simples é aproximada: só o centro da imagem é ajustado, sem compensar a curvatura |
| Aquecimento, desgaste e arco de contato | não são simulados |

As fontes estão em `docs/fontes.md`.
- **Relés de interface**: medidas, bornes, tensões, tempos, fuga e queda são do catálogo Finder das séries 34 e 38, e a forma foi conferida na foto do fabricante. O interior é um desenho didático. O contato que solda, a saída que queima em curto e o diodo que conduz com a saída CC invertida são o comportamento típico desses componentes, não um dado do catálogo.
- **CLP**: os bornes, as tensões, os LEDs e o comportamento em STOP e sem alimentação seguem o manual do S7-1200. O programa é um Ladder simplificado, **não é o TIA Portal**: uma saída por network, sem blocos de função e sem PROFINET. Escala, PID e saída analógica são versões simplificadas do SCALE_X, do PID_Compact e do NORM_X. A chave RUN/STOP na placa não existe no aparelho real.
- **Osciloscópio**: o painel segue a foto do MO-1102E em minipa.com.br. Os menus seguem o manual da família de origem do aparelho, porque o PDF do manual da Minipa não pôde ser lido daqui (ver docs/fontes.md): pode haver diferença de nome em algum item. Não estão simulados: disparo por pulso, rampa, vídeo e alternado, base de tempo estendida, filtros digitais passa-alta, passa-banda e rejeita-banda (só o passa-baixa), gravador de quadros, janelas da FFT (o espectro é o das harmônicas da rede) e pendrive. As pontas são diferenciais, para medir entre dois bornes quaisquer sem curto pelo terra.
- **Sensores, relé de estado sólido e válvula**: valores elétricos típicos de catálogo; o alcance do sensor é ligado ou desligado (alvo perto ou longe), sem ajuste fino de distância.


- **Plantas da galeria**: as máquinas vêm dos simuladores do HUB. O motor é sempre o W22 de 1 cv da bancada, e vazões, pressões e tempos foram escolhidos para ele. O tanque anda 20 a 60 vezes mais depressa e o forno 10 vezes, para a aula não esperar.
- **VEGASON 61**: menus, nomes e parâmetros seguem os manuais 28775-EN e 51852-PT. A regra do primeiro eco, as alturas da curva e o efeito dos bocais são modelo didático.
- **Smar LD301**: a árvore de ajuste local segue o manual da linha 301. O tempo entre as opções é aproximado.
- **TR66**: o Configurador HART é uma tela didática, não é o programa do fabricante.
- **SM 1234**: 280 Ω, 27648 e 32767 seguem a folha do módulo. Não são simulados o filtro da entrada e a faixa ±10 V negativa.
- **Controlador do robô**: os nomes EXESP e SAFF são da Yaskawa; a posição dos bornes na placa é didática.

## Abrir fora do HUB

- **Sem instalar nada:** abra `laboratorio.html` com dois cliques. Funciona sem internet.
- **Para a turma pela rede:** `INSTALAR.bat` uma vez e depois `INICIAR_SIMULADOR.bat`. O endereço para os alunos aparece na janela preta (porta 3500). A realidade virtual usa também a porta 8500.

## Problemas comuns

| Sintoma | Solução |
|---|---|
| "A bancada não abriu neste dispositivo" | ligue a aceleração de vídeo do navegador ou use o Chrome ou o Edge |
| A chave geral desarma | leia o aviso: curto ou tensão errada num borne. Corrija e gire de novo |
| Imagem pesada | feche outras abas 3D e use a tela **Bancada** sem dividir |
| O celular não abre o endereço da realidade virtual | confira o Wi-Fi, escolha outro endereço na lista da janela e libere a porta 8500 no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si |
| A janela diz que a realidade virtual não iniciou | a porta 8500 está em uso por outro programa. Feche a outra janela do laboratório e inicie de novo |
| No óculos, a imagem não acompanha a cabeça | a página foi aberta por `http://`: use o QR Code. No iPhone, permita o acesso ao movimento |
| Vejo duas imagens que não fecham | ajuste a distância entre as lentes |
| No celular aparece "A tela do PC fechou" | deixe o laboratório aberto no PC. Se você abriu outra aba, leia o QR Code dela |
| O mouse parou de comandar | clique de novo em **Usar o mouse**, na barra "Comandando o óculos" |
