# Novidades do HUB de Simuladores

As notas de cada versão aparecem no HUB quando a atualização é oferecida. Escreva a seção da versão nova antes do push.

## 1.106.0
**Andar pelo mouse no óculos, corrigido, e oito processos industriais no Laboratório de Comandos e Acionamentos**

Inversor CFW500 em rede EtherNet/IP (1.3.1)
- **Corrigido: andar de óculos.** Ao apertar para a frente ou para trás, no mouse ou no teclado, a pessoa era jogada direto na parede do galpão. Agora anda na velocidade certa.
- A animação da esteira na tela do PC usava o mesmo tempo errado e foi corrigida junto.

Realidade virtual de todos os simuladores
- **O mouse não para mais de andar quando o ponteiro se solta** (Esc, troca de janela). Os botões continuam andando em cima do 3D e o clique prende o mouse de novo.
- A barra do PC mostra o que está indo para o óculos: "andando para a frente", "andando para trás", "clicando".
- Andar nunca fica sem botão do mouse, mesmo com uma configuração antiga guardada no navegador.

Laboratório de Comandos e Acionamentos (1.14.0.1)
- **Oito processos industriais em 3D** que obedecem ao circuito do quadro: caixa d'água com boias, duas esteiras, prensa bimanual, rede de água com pressão constante, nível do tanque, célula de solda com robôs e forno.
- CLP com sinais analógicos (módulo SM 1234), comparador, escala e PID. VEGASON 61, Smar LD301 e TR66 para instalar e configurar. Relés de interface Finder.
- Realidade virtual dentro da planta: o óculos entra no processo aberto no PC, perto do tanque, da bomba, do instrumento e dos robôs. A mesa de comandos ganhou as páginas Processo, VEGASON e LD301.
- Continua abrindo direto na bancada, com as montagens prontas.

## 1.105.0
**Simulador novo: Laboratório de Comandos e Acionamentos**

Laboratório de Comandos e Acionamentos (1.13.0)
- Bancada elétrica em 3D que abre direto, pronta para montar: comandos elétricos, inversor WEG CFW500, soft-starter WEG SSW-05 e CLP S7-1200 virtual com Ladder.
- Dez montagens já ligadas fio por fio (partida direta, reversão, estrela-triângulo, compensadora, sequencial, Dahlander, soft-starter, inversor por teclas e por potenciômetro, relé de segurança) e três com CLP.
- Mede com multímetro, alicate, fasímetro e osciloscópio. A montagem vira painel elétrico numa fábrica em 3D e diagrama de força e comando.
- Realidade virtual igual à dos outros simuladores: o celular entra na mesma bancada da tela, com comando pelo olhar ou pelo teclado e mouse do PC, mesa de comandos, giro de 180° com os dois botões do mouse e espelho do óculos em janela grande. De óculos dá para ligar fio, acionar e medir, na bancada e no painel.
- Cartão com ícone novo.

## 1.104.0
**Espelho do óculos em janela grande e meia-volta com os dois botões do mouse**

Sistema de Incêndio (2.4.0) e Estação de bombeamento (0.21.0)
- **Ver o que o óculos vê** agora abre uma janela grande, quase do tamanho da tela. **Fechar** (ou Esc) fecha a janela e o 3D volta ao mesmo lugar e tamanho. A tela normal do simulador não mudou.

Todos os simuladores com realidade virtual
- **Botões esquerdo e direito do mouse juntos = 180°.** De frente, vira de costas; de costas, volta para a frente. Serve para quem está sentado e não tem como girar a cadeira.
- Funciona com o mouse preso (**Usar o mouse**), com o mouse livre em cima do 3D e na prévia aberta no próprio computador. A tecla V continua igual.
- Cada botão sozinho continua andando: direito para a frente, esquerdo para trás.
- A ajuda da tela, a janela Configurar e os guias explicam o novo comando.
- Uma falha rápida do Wi-Fi do celular não solta mais o mouse do PC: o comando espera 5 segundos o óculos voltar.

## 1.103.0
**Bancada CFW500 com componentes em medida real**

Bancada didática WEG CFW500 (1.13.0)
- Todos os componentes foram refeitos um por um, com medida de catálogo, cantos arredondados, parafusos, etiquetas e reflexo de metal e plástico: inversor CFW500, chave geral, minidisjuntor MDWH-C10-3, minicontator CWC07, fonte PSS24-W/2,5, botões, seletoras, emergência, sinaleiros, potenciômetro, gerador, multímetro e osciloscópio.
- Bornes de segurança de 4 mm com o contato de latão no fundo e pinos banana com pega estriada.
- Motor W22 IR3 Premium na cor do catálogo (azul RAL 5009), placa em inox, acoplamento de garras, freio a disco e mancal.
- Moldura do painel em perfil de alumínio, mesa com borda e luz nova.
- Na lista de missões, os dados da placa do motor não ficam mais cortados.
- Guia com as figuras refeitas (inclusive as do óculos) e a tabela de medidas. As fontes estão em docs/fontes.md.

## 1.102.0
**Realismo: instrumentos com a aparência do fabricante e processo com cara de fábrica**

Instrumentação 4–20 mA Smar (1.8.0)
- LD301, TT301 e FY301 refeitos pelos desenhos dimensionais dos manuais e pelas fotos do fabricante, em tamanho real: carcaça cinza Munsell N 6,5, tampa com o aviso em relevo, visor redondo, flanges de inox, manômetros e ímã linear do FY301.
- Manifold de 3 vias, bocal flangeado do tanque, pedestal com grampo U e filtro-regulador de ar. Os manômetros do posicionador marcam o suprimento e a saída 1 ao vivo.
- O frontal da aba Instrumentos acompanha o novo visual. As outras pinturas do catálogo continuam na lista.

Sensor ultrassônico VEGA (1.7.0)
- VEGASON 61 com o invólucro amarelo, a etiqueta preta e o módulo de quatro teclas amarelas, como no produto.
- O teto do tanque agora aparece, em corte: o sensor está montado na chapa e a frente fica aberta para mostrar o feixe.

Unidade hidráulica (1.5.0)
- As cores de separação do CAD deram lugar a acabamento de fábrica: tanque cinza, motor azul, blocos de aço usinado, válvulas fosfatizadas, bobinas pretas e conexões zincadas.
- Luz corrigida (estava estourada), parede de alvenaria, piso de concreto, linha de ar, tomada industrial, tambor de óleo e avisos.

Estação de bombeamento (0.20.1.1)
- O LT-01 passou a ser o VEGASON 61, em tamanho real, com o nível no visor.

## 1.101.0
**Bancada CFW500 e robô KUKA KR AGILUS: correções pedidas em aula**

Bancada CFW500 (1.12.1.4)
- Rampas revisadas: P0100 e P0101 valem entre 0 e P0134 (66 Hz de fábrica), como no manual. A limitação de corrente só segura a rampa quando a corrente chega de fato em P0135; antes ela começava a atrasar a 90 % dele.
- Rampa S (P0104 = 1): mesmo tempo total da linear. Antes demorava mais.
- Parada rápida (P0229 = 2) usa a 3ª rampa (P0106). Antes usava P0101.
- Corrente de partida: mostra o tempo real de aceleração e de desaceleração, o tempo esperado e, se a rampa esticou, o motivo. Avisa quando a curva na tela é de um P0100 antigo.
- Seta do sentido de giro no display: maior, vira na hora em que se aperta a tecla (também parado) e pisca enquanto o motor ainda gira no sentido antigo. Se a tecla não atua (P0223 ou P0226), a HMI explica.

Robô KUKA KR AGILUS (1.7.0.4)
- A demonstração não partia depois do jog com a habilitação travada no Meio: era preciso fechar o simulador. Corrigido, inclusive no CLP virtual da gaveta Rede e CLP.
- Emergência, porta ou proteção no meio da demonstração: depois de resolvida, o robô continua de onde parou. Antes ficava parado.
- A faixa da demonstração fica amarela e diz o que falta quando está parada.

## 1.100.0
- **Planta piloto de controle PID 1.5.0: processo e instrumentos refeitos no 3D.** O processo deixou de ter cara de maquete.
- **Processo:** base de perfil U com chapa xadrez, reservatório de inox escovado com boca de visita, visor de nível e bocais, estrutura de perfis no TQ-02, bomba com válvulas de bloqueio e de retenção e o cabo do motor, aquecedor com cabeçote flangeado, válvula de alívio e dreno, resfriador com serpentina de cobre, hélice e grade de proteção, suportes de tubo com grampo U e rótulos impressos na tubulação. O metal reflete o próprio galpão.
- **Instrumentos iguais aos de verdade.** Cada um foi conferido com a foto oficial e o desenho dimensional do fabricante, e vários estavam errados: os **Smar são cinza** (não azuis), com a tampa de duas nervuras e os flanges recortados com parafusos passantes; o **FY301** é uma torre de 260 mm com três manômetros e as conexões ao lado, lendo um ímã preso à haste; os **VEGA são amarelos** com etiqueta preta; o **SI5000** é um copo de inox com a frente inclinada; o **KP 81** é uma caixa branca deitada, com o rearme verde em cima; **Promag W 10** e **EPack** ganharam a forma e a frente do produto.
- **Plaqueta dos Smar:** ao focar o instrumento, ela gira e descobre os furos Z e S, como se faz no campo.
- **A água se mexe com a vazão:** ondas, espuma e bolhas no TQ-02; o visor do TQ-01 acompanha o nível; se a água ferver, sai vapor pela descarga do alívio.
- **Corrigido:** a entrada do aquecedor atravessava a caixa de ligação, o tubo do ladrão cruzava o resfriador e alguns cabos terminavam no ar.

## 1.99.0
- **Planta piloto de controle PID 1.4.0: selecionou o instrumento, a câmera vai até ele.** Barra **Focar** com um botão para cada um dos 13 instrumentos e para cada peça do painel. Escolher o instrumento na aba Instrum. ou dar dois cliques nele também leva a câmera.
- **Os aparelhos funcionam no 3D.** De perto, clica-se no próprio equipamento: furos Z e S dos Smar, teclas do VEGASON 61, do CFW500 e do EPack, botões do SI5000 (segurar 5 s faz o ajuste de vazão), fuso e rearme do KP 81, chaves DIL do VEGASWING 61 com a tampa aberta e a tampa do cabeçote do TR66.
- **O painel elétrico funciona:** Q0, Q1, Q2, F1, F2, F3, F10 e a emergência BE-01 têm a consequência de um painel de verdade. Sem os 24 Vcc os transmissores vão a 0 mA; sem o switch o CLP perde a rede; a emergência derruba o disjuntor-motor pela bobina de subtensão, e ele só volta à mão.
- **Multímetro:** mede V~, V⎓ e mA em 50 pontos do painel, com as pontas de prova no 3D.
- **Instrumentos refeitos com as medidas de catálogo:** Promag W 10, VEGASWING 61, SI5000, KP 81, EPack e o cabeçote do TR66 com o TMT182. No painel, disjuntor-motor WEG MPW18 e contator WEG CWB32. O EPack se configura pelas quatro teclas, no menu QuickCode.
- **Duas falhas novas** (fio solto na cadeia do aquecedor e malha do PT-01 aberta), para achar com o multímetro, e a **missão 16**, emergência e religamento.
- **Mais leve:** com a porta do painel fechada o interior não é desenhado (na vista geral, cerca de 30 % menos chamadas de desenho que na 1.3.0).

## 1.98.0
- **Planta piloto de controle PID 1.3.0: botão ▶ Demonstração.** Configura todos os instrumentos e o inversor e liga um **CLP virtual** já programado, que controla a pressão pelo inversor, o nível em cascata com a vazão pela válvula e a temperatura pelo aquecedor. É só olhar o processo rodando no 3D. O CLP virtual fala com o simulador pelos mesmos caminhos de um CLP de verdade: Modbus TCP e EtherNet/IP. Na aba CLP aparece a IHM dele (PV, SP, saída, automático ou manual).
- **Botão Zerar tudo.** Instrumentos e inversor como vieram na caixa, sem CLP, malhas em manual e missões por fazer: o aluno configura, parametriza, comunica com o CLP e testa.
- **Inversor CFW500 fiel ao produto**, na aba Inversor e no 3D: a mesma frente do simulador Inversor CFW500, com a aba de fixação, a grade, a HMI azul-marinho, o visor amarelo-esverdeado de 7 segmentos e as nove teclas no lugar.
- **Painel refeito por dentro:** placa de montagem laranja, canaletas com rasgos, trilhos DIN, disjuntor geral, DPS, minidisjuntores, fonte de 24 Vcc, switch de rede com o cabo até o inversor, disjuntor-motor, EPack, contator K2, relés de interface, réguas de bornes, barra de terra, fiação por cor com anilhas, luminária e ventilador com filtro. Na porta, o verso dos indicadores e dos sinaleiros, com o chicote. Botão **Ver o inversor de perto**.

## 1.97.0
- **Planta piloto de controle PID 1.2.0: instrumentos de verdade, comissionados pelo aluno.** A planta passou a usar os mesmos modelos dos simuladores do HUB: Smar LD301, TT301 e FY301 (visor e chave magnética), VEGASON 61 (módulo de ajuste de quatro teclas) e Omnigrad S TR66 com iTEMP TMT182. Os instrumentos que eram genéricos viraram equipamentos reais, com os ajustes de cada um: medidor de vazão Proline Promag 10, chaves de nível VEGASWING 61, monitor de fluxo ifm SI5000, termostato Danfoss KP 81 e controlador de potência Eurotherm EPack.
- **Aba Instrum.**: cada instrumento com a tela de configuração do equipamento, a lista do que falta ajustar, e os botões **Comissionar do zero** (tudo como veio na caixa, inclusive o inversor) e **Deixar tudo pronto**. Instrumento mal configurado dá medição errada na sala de controle e no CLP.
- **Cadeia de segurança do aquecedor pelos equipamentos:** relé do VEGASWING de nível baixo, contato do SI5000 e termostato KP 81 em série com o contator K2. Sem segurança ajustada, a água chega a ferver.
- **7 missões novas (9 a 15):** VEGASON 61, transmissores Smar, FY301, TR66 com TMT182, CFW500 na rede, Promag 10 e segurança do aquecedor.
- **Rede:** o mapa Modbus ganhou os endereços 14 a 19, com a corrente de cada malha em µA, para fazer a escala no programa do CLP. A missão 13 pede o CFW500 parametrizado pela HMI depois do padrão de fábrica.
- **3D refeito nos instrumentos e na planta:** cada instrumento com a cara do equipamento e o visor ao vivo (a chave magnética aparece no transmissor); **VEGASON 61 com as cotas do desenho dimensional e CFW500 mecânica A em tamanho real, com a HMI do produto**; painel fechado como o de verdade, com a **porta que abre** (clique nela ou botão Abrir o painel) e, por dentro, placa de montagem, canaletas, disjuntores, fonte, switch, bornes e fiação; TQ-02 como vaso de inox com visor de nível; leitos de cabos, eletrodutos, coletor de ar de instrumentos com filtro regulador, caixa de junção, isolamento térmico na linha quente, termômetro local, válvula de retenção e contator K2 no painel.
- **Realidade virtual:** a mesa de comandos ganhou as páginas **VEGASON 61** (as quatro teclas e o visor) e **Instrumentos** (chave magnética, SI5000, rearme, comissionar).

## 1.96.0
- **Bancada didática WEG CFW500 1.12.1.3: monitor de corrente de partida.**
  - Botão **Corrente de partida**, no topo: janela com o gráfico ao vivo da corrente eficaz de linha do motor. Guarda a última **partida direta** (vermelha) e a última **partida pelo inversor** (azul), uma por cima da outra, com o pico de cada uma marcado.
  - Cartões com pico (em A e em × In), tempo de aceleração, corrente e rotação de regime; frase de comparação ("o pico foi 9,8 vezes maior") e aquecimento dos enrolamentos na aceleração.
  - Rotação no mesmo gráfico, escala de tempo automática ou fixa (para ver o começo da partida de perto), eixo em × In e exportação em CSV.
  - **Como comparar** monta os fios das duas partidas com um clique. A janela pode ser arrastada, diminuída e ocultada (botão Exibir e tecla P).
  - **Corrente de partida do motor corrigida:** com rotor parado e tensão plena o modelo dava 3,5 × In; agora dá **7,2 × In**, o Ip/In da placa (21,5 A). A corrente nominal (2,98 A a 1725 rpm) não mudou.
  - Missão nova (15): **Corrente de partida: direta × inversor**. Na realidade virtual, a mesa de comandos ganhou a página **Corrente de partida**.

## 1.95.0
- **Robô industrial KUKA KR AGILUS 1.7.0.3: mesa de comandos da realidade virtual refeita.**
  - **Defeito corrigido:** de óculos, o botão **Demonstração** não fazia nada. Ele apertava o botão da tela do PC, que só abre um menu; quem está de óculos não vê esse menu. Agora cada processo tem o seu botão e começa direto.
  - **O smartPAD entrou no óculos.** Antes a mesa só tinha a demonstração e três opções de visualização. Agora são cinco páginas: **Demonstração**, **smartPAD** (T1, T2, AUT, AUT EXT, habilitação, emergência, acionamentos, START, STOP, POV, All OK), **Jog** (as doze teclas, sistema de coordenadas, HOV e passo), **Programa** (selecionar, START para trás, modo de execução, Reset e Cancel) e **Célula** (garra, esteira, vácuo, porta, morsa, porta da célula, RESET PROTEÇÃO, emergência, repor peças, trocar palete).
  - As regras do robô continuam valendo, e quando ele recusa um comando a mesa mostra o motivo (por exemplo: "segure o botão de habilitação"). O visor diz qual é o próximo passo.
- **Robô Yaskawa GP25 · solda MAG 1.4.0.3: teclas de eixo da mesa corrigidas.** Na realidade virtual, toda tecla "−" (S−, L−, U−, R−, B−, T−) movia o eixo para o "+": os dois botões de cada eixo ficavam com o mesmo nome interno.
- As outras mesas foram conferidas: nenhuma tem botão com nome repetido nem botão que só abre menu.

## 1.94.0
- **Planta piloto de controle PID 1.1.0: a planta agora fica dentro de um galpão industrial.**
  - **Estrutura:** pórticos e pilares metálicos, fechamento de telha trapezoidal com barrado de bloco, faixa translúcida, telhado com zenitais e luminárias, ponte rolante de 5 t.
  - **Utilidades:** pipe rack com as linhas nas cores da NBR 6493 (água, ar comprimido, vapor, gás, incêndio), eletrocalhas até o painel da planta, descida do ar de instrumentos, central de ar comprimido (compressor, reservatório e secador) e um CCM de seis colunas.
  - **Vizinhança:** dois tanques de inox com plataforma, guarda-corpo e escada; pátio com tambores, contentor IBC, caixas e paleteira; posto do operador com dois monitores; bancada de manutenção.
  - **Segurança:** chuveiro e lava-olhos, extintores, hidrante, sprinklers, saída de emergência, corredor de pedestres verde, rota de empilhadeira e canaleta com grelha.
  - Girando a câmera para fora, a parede ou o telhado que ficaria na frente some sozinho. Na realidade virtual a pessoa anda por dentro do galpão.
  - É cenário: nada disso entra na simulação nem muda os números da planta.

## 1.93.0
- **Novo simulador: Planta piloto de controle PID** (1.0.0, tela na porta 3490). Junta num processo só os equipamentos que o HUB já tinha: sensor ultrassônico VEGA, transmissores Smar (LD301, TT301, FY301), válvula de controle, PT100 TR66 e o inversor CFW500 por EtherNet/IP. Mais os sensores novos: medidor de vazão eletromagnético, chaves de nível vibratórias, chave de fluxo e termostato de segurança.
  - **Quatro malhas PID:** vazão (FIC-01), pressão (PIC-01), nível (LIC-01) e temperatura (TIC-01), com manual/automático, Kc, Ti, Td, anti-windup e troca sem tranco.
  - **Seis estratégias:** vazão pela válvula ou pelo inversor, pressão constante, nível direto e **nível em cascata**.
  - **Sintonia como em campo:** ensaio em degrau (curva de reação, com K, τ e θ) e ensaio do relé (Ku e Pu), com as regras de Ziegler-Nichols, CHR, Cohen-Coon, IMC e Tyreus-Luyben, e os índices de desempenho (sobressinal, acomodação, IAE).
  - **Processo com física:** curva da bomba, válvula de igual porcentagem, tanque de acrílico com nível de verdade, aquecedor de 12 kW com tempo morto, termostato e chave de fluxo.
  - **Aula:** 8 missões conferidas, 11 falhas para diagnóstico (válvula agarrando, eco falso no ultrassom, PT100 aberto...), tendência com exportação em CSV, sinótico P&ID vivo, Raio-X e tempo acelerado até × 20.
  - **Com CLP:** instrumentos por Modbus TCP (o simulador é cliente; endereços opcionais) e inversor por EtherNet/IP (EDS do CFW500). O PID passa a ser o do programa do aluno; vai um exemplo em texto estruturado.
  - **Realidade virtual** com teclado e mouse do PC e mesa de comandos (Malhas, Planta e Inversor CFW500).

## 1.92.0
- **Realidade virtual nova em todos os simuladores** (menos os de Sistema de Visão, que não têm). O que estava só na Estação de bombeamento agora vale para os 23:
  - **Teclado e mouse do PC:** ↑ ↓ andam, ← → viram o corpo 30° (segurando, repete), **V** dá meia-volta para quem está sentado, Espaço clica, Enter troca de ponto. No mouse: direito anda, esquerdo volta, mexer para o lado vira, a rodinha clica.
  - **O rosto manda:** a cabeça sempre gira a câmera; o mouse só vira o corpo e espera enquanto a cabeça está virando.
  - **Mesa de comandos (tecla C):** os botões do equipamento dentro do óculos, em qualquer ponto. O que se aperta lá é apertado na tela do PC.
  - **O controle Bluetooth saiu de todos:** não funcionou no uso de verdade. A janela do QR Code agora oferece **Pelo olhar** ou **Pelo teclado ou mouse deste PC**.
- **O que cada mesa tem:**
  - **Sistema de Incêndio 2.3.0:** as bombas, a jockey e as duas **soft-starters SSW-05** (trimpots, chaves DIP, RESET e tampa).
  - **CFW500 1.3.0** e **Bancada CFW500:** o display e as teclas do inversor; na bancada, também carga, volante e eixo travado.
  - **Yaskawa GP25:** o pendant (modo, SERVO ON, START, HOLD, enable, eixos) e a demonstração. **UR5e:** ligar, executar, pausar, parar, freedrive, velocidade. **KUKA KR AGILUS, Omron i4L, AMR KMP 600P e Célula robótica:** partida, parada, reset, emergência, cenário e demonstração.
  - **Unidade hidráulica:** S0 a S7, Q0, válvula de alívio, carga e relé térmico. **Bancada SSW-05:** chave geral, rearme, emergência e carga no eixo. **Scanner SZ-V:** coluna de comando, zonas e sujeira na janela. **SCA06:** conectar, habilitar, velocidade e torque.
  - **Instrumentação Smar, válvula de controle, VEGA, PT100 TR66, TBEN-L, processo 3D, sensores e eletropneumática:** os comandos e ajustes da tela de cada um.
- **Estação de bombeamento 0.20.1:** a barra "Comandando o óculos" não some mais quando a vista 3D está oculta.
- Os guias de todos os simuladores trocaram a seção do controle pela do teclado, mouse e mesa de comandos.

## 1.91.0
- **Estação de bombeamento 0.20.0: mesa de comandos dentro do óculos, com o inversor CFW500.** De óculos, em qualquer lugar da estação, abre-se um painel com os botões de verdade do equipamento.
  - **Inversor CFW500:** o display (valor, parâmetro, LOC, REM, RUN) e as nove teclas. Dá para navegar nos parâmetros, passar de LOC para REM, ligar e parar.
  - **Painel:** S1, S2, S3, emergência S0, seletor S4, disjuntor Q1, velocidade e setpoint da IHM e a válvula HV-01.
  - Abre pela tecla **C** (computador) ou olhando **Comandos** (pelo olhar). Aciona com Espaço, com a rodinha do mouse ou olhando 0,9 s.
  - O que se aperta na mesa é apertado na tela do PC: a janela do simulador precisa estar aberta no computador.

## 1.90.0
- **Estação de bombeamento 0.19.0: o mouse voltou para a realidade virtual, junto com o teclado.** Botão direito anda para a frente, esquerdo anda para trás, mexer para o lado vira o corpo, apertar a rodinha clica.
  - **O rosto manda:** o mouse só gira o corpo, nunca o olhar. Enquanto a cabeça vira, o mouse não gira nada, e movimento pequeno da mão não conta.
  - Dois botões na janela: **Usar só o teclado** (o mouse fica livre no PC) ou **Usar o teclado e o mouse**.

## 1.89.0
- **Estação de bombeamento 0.18.0: realidade virtual só pelo olhar ou pelo teclado do PC.** O controle da VR Box foi retirado: não funcionou bem no uso de verdade.
  - Saíram também o mouse, o controle ligado no PC, a tela Testar o controle e o Ensinar os botões.
  - **Virar de costas sem torcer o pescoço:** a tecla V dá meia-volta no corpo. As setas ← e → viram para os lados e, segurando, continuam virando.
  - O resto do teclado continua igual: ↑ e ↓ andam, Espaço clica, Enter vai ao próximo ponto. A cabeça gira a câmera.
  - Quem já tinha trocado as teclas não perde a escolha.

## 1.88.0
- **Estação de bombeamento 0.17.0: o controle da VR Box funciona como vem de fábrica, sem configurar nada.** Escolheu Android ou iPhone, é só empurrar o joystick para a frente.
  - A página reconhece sozinha em qual modo o controle está: jogo (@ + B), em pé (@ + C) ou mouse, e acerta o joystick e os botões A, B, C, D e os gatilhos.
  - Se o controle ligar como mouse: segurar o A anda; toque curto no A aciona o que está na mira.
  - No iPhone, os botões A e C estavam trocados; corrigido. Lá continua sendo preciso segurar @ e apertar B uma vez.
  - O mesmo reconhecimento vale para a VR Box ligada no PC, no modo Pelo computador.
  - **Ensinar os botões** continua lá, só para lotes diferentes.

## 1.87.0
- **Estação de bombeamento 0.16.0: óculos comandado pelo computador**, com mouse sem fio, teclado ou controle ligado no PC. Serve igual em Android e iPhone, sem parear nada no celular.
  - A cabeça gira a câmera; o PC só anda e clica. Andar para a frente é ir para onde a pessoa olha.
  - Mouse: direito anda para a frente, esquerdo para trás, apertar a rodinha clica, girar a rodinha troca de ponto. Teclado: setas, Espaço e Enter.
  - **Configurar**: cada pessoa escolhe as teclas e os botões, e se quer usar teclado, mouse ou controle.
  - Neste modo, olhar não aciona nada: só o clique. Se a rede cair ou a janela do PC fechar, o óculos para sozinho.

## 1.86.0
- **Estação de bombeamento 0.15.0: três modos de comando na realidade virtual.** Pelo olhar (sem controle), **controle no Android** e **controle no iPhone (iOS)**, para o controle Bluetooth tipo VR Box.
  - A escolha é feita na janela do QR Code ou no celular, e cada modo mostra como ligar o controle.
  - **Testar o controle**: a tela mostra ao vivo o joystick, os botões e os sinais que chegaram.
  - **Ensinar os botões**: se o controle vier com os botões trocados ou o joystick virado, a pessoa faz cada movimento e a página guarda.
  - Se o controle ficar 20 segundos sem sinal dentro do óculos, o menu do olhar passa a funcionar.
  - É o piloto: depois do teste com o controle de verdade, vai para os outros simuladores.

## 1.85.0
- **Estação de bombeamento 0.14.1, Sistema de Incêndio 2.2.1, CFW500 em rede EtherNet/IP 1.2.1 e Processo com Sistema de Visão 3D 1.3.1: abrem sempre no cenário Realista.**
  - O **Tradicional** é opcional: o aluno clica quando quiser, e ele vale até fechar a janela do simulador.
  - Na próxima vez que abrir, volta ao Realista. Antes, a escolha ficava guardada no navegador.

## 1.84.0
- **Escolha do cenário 3D: Realista ou Tradicional**, em quatro simuladores: Estação de bombeamento 0.14.0, Sistema de Incêndio 2.2.0, CFW500 em rede EtherNet/IP 1.2.0 e Processo com Sistema de Visão 3D 1.3.0.
  - **Tradicional** é o cenário das primeiras aulas gravadas. No Processo com Sistema de Visão é o de fundo escuro.
  - **Só o desenho muda.** Layout, CLP, endereços, comandos, painel e IHM são os mesmos nos dois, e o processo continua rodando durante a troca.
  - A escolha fica guardada no navegador. A realidade virtual usa sempre o realista.
- **Estação de bombeamento, cenário realista refeito:** galpão industrial com piso epóxi, contenção amarela em volta do tanque, inox com brilho de metal, reservatório com guarda-corpo, estrutura de aço, tubovia, talha sobre a motobomba, sinalização e extintor.
- **CFW500 em rede EtherNet/IP, cenário realista modernizado:** esteira em perfil de alumínio com guias de inox, pés niveladores e redutor novo, dentro de um galpão com porta-paletes, cerca de proteção, eletrocalha, corredor de pedestres e luminárias LED.

## 1.83.0
- **Realismo nos cinco simuladores de instrumentação.** Flanges com a furação, os prisioneiros e as porcas da ASME B16.5, bombas com as cotas da ISO 2858 (voluta, lanterna, mancais, acoplamento com proteção, base grauteada), válvulas com castelo, jugo, haste e volante, curvas de raio longo com cordão de solda e suportes com chumbadores.
- **Motor de indução do seu desenho em todas as bombas** e também no motorredutor da esteira. O motor gira, e a ventoinha também.
- **PT100 TR66 1.6.0:** refinaria em volta do forno, bomba P-101 completa, FT-101 com placa de orifício e transmissor, forno com portas de visita, visores, nervuras e bocais, pipe rack em perfil H.
- **Transmissores Smar 1.7.0:** bomba B-101, estações de válvulas, filtro Y, retenção, válvulas de controle novas e linha de vapor com o isolamento cortado nas válvulas.
- **Sensor VEGA 1.6.0:** bomba B-01 (gira ao encher), reservatório TQ-02, válvulas novas e uma fábrica em volta do tanque.
- **Válvula de controle 1.3.0:** bomba monobloco com lanterna, válvulas manuais em aço fundido e contraflanges.
- **Bancada de sensores 1.11.0:** motorredutor de rosca sem-fim e laboratório mobiliado (bancada de eletrônica, armário, quadro de ferramentas).
- **Multímetro no próprio instrumento** no PT100, no VEGA e na válvula: a tampa abre, os bornes aparecem e você escolhe onde põe cada ponta. No PT100 dá para medir os ohms do sensor. No Smar, que já tinha, entrou o mesmo multímetro realista.

## 1.82.0
- **S7-1200 virtual com Ladder em mais quatro simuladores:** Sensor ultrassônico VEGA 1.5.0, Transmissores Smar 1.6.0, Válvula de controle 1.2.0 e PT100 TR66 1.5.0. É uma opção a mais, para treinar sem CLP externo. **A comunicação com o CLP de verdade por Modbus TCP continua igual.**
  - **Quadro elétrico em 3D:** fonte PM 1207, CPU 1212C, módulo analógico SM 1234, bornes, relés, canaletas abertas com os cabos correndo dentro, prensa-cabos e barra de terra. O aluno passa os cabos borne a borne; cada um chega com terminal ilhós e anilha escrita.
  - **Botoeiras e sinaleiros na tampa**, como na vida real, com os blocos de contato e o chicote atrás dela. Com o quadro aberto, **Botões da tampa** abre uma janela com o lado de fora, ao vivo.
  - **Multímetro** com visor de sete segmentos, chave seletora, pontas de prova e alicate de miliampère para o laço 4–20 mA.
  - **Vista 2D** da mesma ligação, com os componentes desenhados em detalhe.
  - **Ladder parecido com o TIA Portal**, com monitoração, NORM_X, SCALE_X, temporizadores, contadores e PID. Quatro programas prontos e de 7 a 9 exercícios em cada simulador, conferidos sozinhos.
- **Bancada de sensores 1.10.0:** o painel virou um quadro com tampa. B1, B2 e os sinaleiros H1 a H3 ficam na tampa; **Abrir quadro** mostra o interior, com os mesmos cabos e o mesmo multímetro novo, no 3D e no 2D. Vale também no óculos: olhe para o fecho por 1 segundo para abrir ou fechar.
- **Smar:** o alarme do programa pronto agora reconhece também a falha para baixo (3,6 mA).

## 1.81.0
- **Novo simulador: Válvula de controle com posicionador** (1.1.0.1, tela na porta 3440). Válvula globo 3/4" com atuador pneumático de diafragma e posicionador eletropneumático 4–20 mA, num skid industrial com tanque, bomba, bypass e painel do CLP.
  - **Ver por dentro:** corte, raio-X e vista explodida, com o obturador, a sede, a gaxeta, o diafragma e a mola se mexendo com o sinal.
  - **Calibração como na bancada:** tampa do posicionador, zero, span, trava, chave A/M e a **curva de 5 pontos** com erro e histerese. O aluno também liga as mangueiras de ar e os fios do 4–20 mA.
  - **12 passos guiados, 6 missões e 11 falhas** para diagnóstico, com falha surpresa.
  - **CLP por Modbus TCP:** o simulador é o cliente e o CLP o servidor, na porta 502. O cartão traz a `GVL_SIM.st` e o `PRG_EXEMPLO.st` (PI de vazão). Sem CLP, o **Ajuste rápido: demonstração** fecha a malha com um CLP interno.
  - **Realidade virtual no celular:** sete pontos de observação, entre eles a **válvula gigante em corte**, com espelho na tela do PC. O óculos só observa.
  - O cartão fica junto dos outros instrumentos, com ícone novo (a válvula em corte) e o **mini óculos**. Agora são vinte e quatro simuladores, vinte e dois com realidade virtual.
  - Ajustes do HUB: a tela foi para a **3440** e a realidade virtual para a **8440** (o pacote vinha na 3460 e na 8460, que são do AMR KMP 600P), e a página do celular vai sem o gancho de teste.
  - O assistente do HUB conhece o guia e tem uma ficha de "para que serve" de cada parte da válvula.
- **HUB:** *Configurar a rede* agora libera também a **8440** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.80.0
- **Bancada didática Soft-Starter SSW05 3.4.0: vista 3D como no laboratório e realidade virtual no celular.** O painel 2D, os exercícios, o multímetro e o núcleo da simulação continuam iguais.
  - **3D mais realista, com os componentes do kit:** bornes de segurança de 4 mm com colar e contato de latão, botoeiras e sinaleiros com aro cromado (o sinaleiro aceso ganha brilho em volta), seletoras com manopla, botão de emergência com a etiqueta amarela "EMERGÊNCIA / DESLIGA", chave geral rotativa com espelho 0 / I, disjuntor tripolar com DR, parafusos nos bornes dos contatores, e a SSW-05 com os cabos de potência entrando na placa, a etiqueta lateral e a advertência. Os cabos têm plugue banana de segurança. Tudo com sombra e reflexo.
  - **O quadro agora fica sobre a mesa**, com pés, suporte de cabos na lateral e um multímetro no tampo.
  - **Realidade virtual:** o botão **Realidade virtual**, no topo do painel, abre um QR Code. Com o celular num óculos tipo VR Box, o aluno fica diante do quadro e vê ao vivo a bancada que está montada na tela do PC: cabos, sinaleiros, contatores e o motor girando. São **oito pontos de observação**.
  - **O óculos opera a bancada pelo olhar**, direto nas peças: botoeiras (ficam apertadas enquanto a pessoa olha), seletoras, emergências, chave geral, rearme do disjuntor/DR e o RESET da SSW-05. Cabos, trimpots e dip-switches continuam só na tela do PC. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Motor por dentro** pelo menu do óculos, e **espelho do óculos** na tela do PC para a turma acompanhar pelo projetor.
  - A bancada do óculos é a da tela aberta no computador do simulador, que precisa ficar visível. Quem abre a bancada de outro PC não vê o botão.
- **Correção na vista 3D:** clicar na placa ou no fundo, ou mover o mouse com um cabo começado, dava erro na página (o plano de clique não era criado). Agora o cabo "elástico" e o toque perto de um borne funcionam no 3D.
- O card da Bancada didática Soft-Starter SSW05 ganhou o **mini óculos**. Agora são vinte e um simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **8400** no firewall (tela 3400 + 5000). Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.79.0
- **Servomotor WEG SCA06 1.4.0: bancada 3D nova e realidade virtual no celular.** As abas, os assistentes, a rede e a tela continuam iguais: mudou só o 3D.
  - **Drive com mais cara de SCA06:** corpo com relevo, aletas de ventilação nas laterais, grades em cima e embaixo, ventilador que gira, dissipador, tampas dos slots em relevo, moldura e lente do visor, conector X1 e etiqueta de identificação com a advertência dos capacitores.
  - **Bancada mais completa:** estrutura de perfil de alumínio com pés niveladores, manta antiestática, placa de montagem perfurada, placa de identificação, régua de LED, **fonte 24 Vcc** em trilho com os fios até o drive, quadro de entrada embaixo do tampo com chave geral, e switch e CLP redesenhados.
  - **Realidade virtual:** o botão **Realidade virtual**, na barra da bancada, abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra no laboratório e vê a bancada ao vivo. São **sete pontos de observação**: frente da bancada, drive, disco graduado, servomotor de lado, rede (switch e CLP), do alto e do fundo da sala.
  - **O óculos comanda pelo olhar:** diante do drive aparece um painel com o visor ampliado e as teclas da **HMI do SCA06** (as setas repetem enquanto a pessoa olha), a **emergência (STO)**, a botoeira **STOP**, o **disjuntor** e o **cabo de rede**. Só isso: parâmetros, mestre, IHM, missões, peso e cames continuam na tela do PC. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Motor aberto:** um botão do menu deixa a carcaça do servomotor translúcida e mostra os ímãs do rotor, as bobinas do estator, os rolamentos e o resolver, girando junto com o disco.
  - **Espelho do óculos** na tela do PC, para a turma acompanhar pelo projetor. Girar ou mover o motor na mesa pela tela do PC muda no óculos também. A sala (paredes, teto, quadro branco) só aparece para quem está de óculos e no espelho.
- O card do Servomotor WEG SCA06 ganhou o **mini óculos**. Agora são vinte simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **8060** no firewall (tela 3060 + 5000). Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.78.0
- **Remoto IO-Link TBEN-L 0.4.0.1: célula 3D nova e realidade virtual no celular.**
  - **Célula 3D mais realista, com a mesma estrutura:** galpão com piso pintado, fechadora de caixas na entrada, esteira de rolos motorizados, empurrador pneumático com guias e terminal de válvulas, elevador com motorredutor (o motor de indução do modelo 3D do professor) e inversor com visor, painel de operação, painel elétrico com o cabo de rede até o TBEN-L, e o TBEN-L com as medidas do datasheet.
  - **Sinais IO-Link:** os oito cabos das portas acendem na cor do estado de cada porta.
  - **Realidade virtual:** o botão **Realidade virtual** abre um QR Code. Com o celular num óculos tipo VR Box, o aluno anda pela célula e vê tudo ao vivo. São **oito pontos de observação**: visão geral, painel de operação, TBEN-L e hub K1, fim da esteira e empurrador, elevador e saída de pallets, fechadora, painel elétrico e do alto.
  - **O óculos mexe pelo olhar:** Partir, Parar, Rearmar e Emergência no painel de operação, a chave de produção da fechadora e os cabos das portas X0 a X7 do TBEN-L (tirar e recolocar, para ver o mestre IO-Link perder o device). A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Espelho do óculos** na tela do PC, para a turma acompanhar pelo projetor.
- O card do Remoto IO-Link TBEN-L ganhou o **mini óculos**. Agora são dezenove simuladores com realidade virtual.
- Ajustes do HUB: a tela continua na porta **8081** (o pacote veio com 8080, que é do CFW500 em rede), a página do celular vai sem o gancho de teste, e o guia diz que, no HUB, o firewall é pelo botão **Configurar a rede**.
- **HUB:** *Configurar a rede* agora libera também a **13081** no firewall (tela 8081 + 5000). Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.77.0
- **CFW500 em rede EtherNet/IP 1.1.0: realidade virtual no celular e motor novo.** Na cena 3D, o botão **Realidade virtual** abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra no galpão da esteira e vê o motor, as caixas e o painel QC-01 ao vivo.
  - **O óculos comanda pelo olhar:** diante do painel aparecem dois visores ampliados, a **HMI do inversor** (as nove teclas; a tecla fica apertada enquanto a pessoa olha, como as setas do aparelho) e a **IHM do painel** (liga, sentido, reset e set point, quando a IHM está comunicando com o CLP). Na alimentação, o botão **Colocar caixa**. Só isso: energia, falhas de teste, inclinação e as abas continuam na tela do PC. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Motor novo, do modelo 3D do professor:** o motor de indução de gaiola veio do arquivo STEP, em tamanho real, com suporte, eletroduto flexível e caixa de passagem no piso. Vale também para a tela do PC.
  - **Motor aberto:** um botão do menu deixa a carcaça translúcida e mostra o estator, as bobinas, os rolamentos e a gaiola girando.
  - **HMI do inversor na porta do painel QC-01**, com o visor ao vivo (também na tela do PC).
  - **Seis pontos de observação**, pelo olhar ou por um controle Bluetooth: entrada do galpão, painel QC-01, alimentação, motor, descarga e do alto.
  - **Espelho do óculos** na tela do PC, para a turma acompanhar pelo projetor. O galpão fechado (paredes, teto e luminárias) só aparece para quem está de óculos e no espelho.
- O card do CFW500 em rede EtherNet/IP ganhou o **mini óculos**. Agora são dezoito simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **13080** no firewall (a tela deste simulador é a 8080, e a realidade virtual usa a porta da tela + 5000). Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.76.0
- **Sensor ultrassônico VEGA 1.4.0.1: realidade virtual no celular.** Na barra de câmeras, o botão **Realidade virtual** abre um QR Code. Com o celular num óculos tipo VR Box, o aluno anda pelo galpão, sobe na plataforma do teto do tanque e vê o transmissor de perto, com o feixe, o pulso e o eco ao vivo.
  - **Sete pontos de observação**, pelo olhar ou por um controle Bluetooth: visão geral do tanque, painel do CLP, válvula de entrada, válvula de saída, no teto junto ao transmissor, do alto da plataforma e ao lado do tanque, olhando o feixe.
  - **O óculos mexe pelo olhar:** abre e fecha as válvulas de entrada e de saída, aperta as teclas do módulo do transmissor (ESC, +, -> e OK, com o visor ampliado) e solta ou religa o cabo do laço 4–20 mA. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Som visível ou invisível:** um botão do menu esconde o feixe, o pulso, o eco e as cotas, para ver o tanque como ele é na fábrica.
  - **Espelho do óculos** na tela do PC. Cada QR Code leva à sessão (bancada) da tela que o mostrou.
- O card do Sensor ultrassônico VEGA ganhou o **mini óculos**. Agora são dezessete simuladores com realidade virtual.
- Ajustes do HUB: a página do celular vai sem o gancho de teste; os três `.bat` foram gravados no formato do Windows (vieram com fim de linha de Linux); e o guia diz que, no HUB, o firewall é pelo botão **Configurar a rede**. Os ajustes antigos do HUB já vieram dentro desta versão.
- **HUB:** *Configurar a rede* agora libera também a **8320** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.75.0
- **Estação de bombeamento 0.13.0.1: 3D em escala real e realidade virtual no celular.**
  - **3D refeito em escala real:** a motobomba B-01 agora usa o motor de indução do modelo 3D do professor, em tamanho 1:1, e a bomba e a tubulação (DN80/DN65) ficaram proporcionadas. O tanque ganhou régua, visor, escada com gaiola e guarda-corpo. A vista *Visão geral* passou para dentro do galpão.
  - **Realidade virtual:** na barra da vista 3D, o botão **Realidade virtual** abre um QR Code. Com o celular num óculos tipo VR Box, o aluno anda pela estação e vê o nível, a bomba e as vazões ao vivo. São **sete pontos de observação**: entrada do galpão, painel de operação, motobomba B-01, válvula HV-01, visor do tanque, reservatório visto de cima e o teto do tanque, junto ao LT-01.
  - **O óculos opera pelo olhar:** LIGA, DESLIGA e RESET, a emergência, o seletor S4, o disjuntor Q1, a velocidade e o setpoint da IHM (de 10 em 10) e a válvula HV-01 (de 20 em 20 %). A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Espelho do óculos** na tela do PC, para a turma acompanhar pelo projetor.
- O card da Estação de bombeamento ganhou o **mini óculos**. Agora são dezesseis simuladores com realidade virtual.
- Ajustes do HUB: a página do celular vai sem o gancho de teste, e a seção **No HUB** do guia ganhou a linha da realidade virtual. Os ajustes antigos do HUB já vieram dentro desta versão.
- **HUB:** *Configurar a rede* agora libera também a **8050** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.74.0
- **Sistema de Incêndio 2.1.1.1: realidade virtual no celular.** Na vista **3D**, o botão **Realidade virtual** abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra na casa de bombas e vê tudo ao vivo, em tamanho real: as bombas girando, o manômetro, as lâmpadas do painel e o jato do hidrante.
  - **Oito pontos de observação**, pelo olhar ou por um controle Bluetooth: entrada da casa de bombas, painel de operação, bombas principais, bomba jockey, instrumentos (do alto), hidrante, reservatório e o pátio.
  - **O óculos opera o painel e o hidrante pelo olhar:** as quatro chaves e as seis botoeiras do painel de operação e o volante do hidrante. Só isso: disjuntores, soft-starters, pressostatos, vazamento e a conexão com o CLP continuam na tela do PC. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Espelho do óculos** na tela do PC. Com várias bancadas, cada QR Code leva à bancada da tela que o mostrou.
  - A casa de bombas do 3D agora é um compartimento fechado, com porta corta-fogo, e o reservatório e o hidrante ficam no pátio.
- O card do Sistema de Incêndio ganhou o **mini óculos**. Agora são quinze simuladores com realidade virtual.
- Ajustes do HUB: a página do celular vai sem o gancho de teste, e a seção **No HUB** do guia ganhou a linha da realidade virtual. Os ajustes antigos do HUB já vieram dentro desta versão.
- **HUB:** *Configurar a rede* agora libera também a **8070** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.73.0
- **Unidade hidráulica 1.4.0.1: realidade virtual no celular.** O botão **Realidade virtual** da tela abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra numa oficina fechada e vê a unidade ao vivo, em tamanho real: motor, bomba, blocos, válvulas, cilindro e painel.
  - **Sete pontos de observação**, pelo olhar ou por um controle Bluetooth: vista geral, porta do painel, motor e bomba, blocos e válvulas, cilindro, de lado e do alto.
  - **O óculos aciona a porta do painel pelo olhar:** LIGA, DESLIGA, AVANÇA e RECUA (valem enquanto a pessoa olha), as seletoras Manual/Automático e Descarga e a emergência. Só isso: S7, chave geral, cabos, mangueiras e falhas continuam na tela do PC. A caixa **O que o óculos pode fazer**, na janela do QR Code, desliga a interação.
  - **Raio-X dentro do óculos:** carcaças transparentes, óleo colorido pela pressão e a direcional em corte.
  - **Espelho do óculos** na tela do PC, para a turma acompanhar pelo projetor.
  - A tela do simulador precisa ficar aberta no PC: é ela que simula, o óculos mostra.
- O card da unidade hidráulica ganhou o **mini óculos**. Agora são catorze simuladores com realidade virtual.
- Ajustes do HUB reaplicados: ícone do HUB e a página do celular sem o gancho de teste. No `LIBERAR_FIREWALL_VR.bat`, corrigi uma frase que dizia que o HUB libera "de 8401 a 8999" (o HUB libera a porta de cada simulador). Na tela, os avisos da cena (como "Alívio aberto") ficam agora abaixo da barra de botões: com os botões novos a barra ocupa duas linhas e o aviso caía em cima de **Realidade virtual**.
- **HUB:** *Configurar a rede* agora libera também a **8430** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.72.0
- **Processo com visão 3D 1.2.0: realidade virtual no celular.** O botão **Realidade virtual**, na barra de vistas, abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra no galpão e vê a linha trabalhando ao vivo, em tamanho real: as peças na esteira, o disparo da câmera, o cilindro de rejeito e o robô. O celular só observa: não comanda a máquina nem o CLP.
  - **Oito pontos de observação**, pelo olhar ou por um controle Bluetooth: frente da linha, entrada, inspeção, painel PN-01, refugo, célula do robô, do alto e a **carona numa peça** (o aluno vai pela esteira atrás de uma flange e passa por baixo da câmera).
  - **Campo do Sistema de Visão**, um recurso que só o óculos mostra: a pirâmide do que a câmera enxerga, da lente até a esteira, e um telão com a imagem. Fica verde na peça aprovada e vermelha na reprovada.
  - **Espelho do óculos:** o botão **Ver o que o óculos vê** mostra na tela do PC, para a turma, o que o colega está vendo.
  - Para quem está de óculos o galpão é fechado (teto, paredes, portão, luminárias). A tela do PC continua igual.
- O simulador ganhou o **guia** que faltava (o que tem, primeiros passos, mapa Modbus TCP, a sequência do CLP virtual e a realidade virtual) e o card ganhou o **mini óculos**. Agora são treze simuladores com realidade virtual.
- Na tela e nos sinais, onde estava só "visão" agora está **Sistema de Visão**.
- **HUB:** *Configurar a rede* agora libera também a **8000** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.71.0
- **Tela Dispositivos sem as seções.** Saíram os títulos de categoria e os botões de filtro da 1.68.0. Os cartões voltam a ficar numa grade só, mas continuam em sequência por área: processos em 3D, robôs, acionamentos, Sistema de Visão e segurança, instrumentação e comandos, pneumática e hidráulica.

## 1.70.0
- **Robô SCARA Omron i4L 1.2.0.1: realidade virtual no celular.** O botão **Realidade virtual**, na barra do 3D, abre um QR Code. Com o celular num óculos tipo VR Box, o aluno entra na célula e vê o robô e as esteiras trabalhando ao vivo, em tamanho real. Pelo olhar (ou por um controle Bluetooth) ele troca de ponto de observação (frente da célula, painel do operador e outros). O celular **só observa**: nada do que se faz de óculos comanda o robô, então dá para usar no meio da aula, com o ciclo rodando. A turma acompanha pelo espelho do óculos na tela do PC.
- O card do i4L ganhou o **mini óculos**. Agora são doze simuladores com realidade virtual.
- **Ajuste do HUB:** como a tela do i4L fica na 3480 (a 3460 é do AMR KMP 600P), a realidade virtual dele fica na **8480** (o pacote vinha na 8460, que é a do KMP). Troquei na ficha, nos `.bat`, no script de firewall e no guia.
- **HUB:** *Configurar a rede* agora libera também a **8480** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.69.0
- **AMR KMP 600P 1.6.0.1: mapeamento por SLAM.** Novo botão **Mapear (SLAM)** na aba AMR: com a KMP em manutenção, o aluno conduz o robô pela fábrica e os dois scanners a laser vão pintando o mapa do prédio (livre, ocupado ou desconhecido), como no comissionamento de um AMR da KUKA. Com 85 % do piso visto, o mapa serve e a missão **Mapeie a fábrica por SLAM** fica concluída. O guia ganhou a seção 12, com o passo a passo e o que é fiel e o que foi simplificado.
- No KMP também: o 3D anda liso (o AMR, os robôs, as peças e a porta não andam mais aos trancos quando o computador está ocupado).
- Ajustes do HUB reaplicados no KMP: ícone do HUB, fabricante "KUKA (simulado)", posição ao lado dos robôs, CLP de demonstração em 127.0.0.46:502 (também no guia) e a tela sem os ganchos de teste. O assistente aprendeu "SLAM".

## 1.68.0
- **Tela Dispositivos organizada por categoria.** Os cartões agora aparecem em seções: **Processos em 3D**, **Robôs industriais**, **Acionamentos** (inversores, servos e soft-starters), **Sistema de Visão e segurança**, **Instrumentação e comandos**, **Pneumática** e **Hidráulica**. Cada seção mostra quantos simuladores tem e para que serve.
- No alto, botões de categoria filtram a tela (**Todas** mostra tudo). A escolha fica guardada no navegador.
- Simulador novo cai sozinho na categoria certa pelo tipo e pelo nome (robô, inversor, sensor, hidráulica…); o que não se encaixar vai para **Outros**. A ficha (`simulador.json`) pode fixar a categoria com o campo `"categoria"`.

## 1.67.0
- **Novo simulador: Robô SCARA Omron i4L** (1.1.0.1, tela na porta 3480, IP 192.168.100.40). Os quatro modelos do i4L (i4-350L, 450L, 550L e 550L com Z de 350 mm), com dados do manual I658: Front Panel com High Power, Pendant T20 com botão de habilitação de três posições, LED do braço e freio.
  - Janela no padrão do **ACE 4**: Multiview Explorer, editor **V+** com breakpoints, Task Status Control, Monitor Window, V+ Jog Control, Variables e Controller Settings, com os 9 programas do template padrão da Omron.
  - **Célula de pick-and-place em 3D**: esteira de entrada com batente e sensor, garra de vácuo, esteira de saída com três pistas, descarte, porta com chave e unidade de ar.
  - **Duas redes, como numa célula real**: o robô fala **EtherNet/IP** (adapter; soft signals 2033 a 2048 e `q_int`/`i_int`) e o processo fala **Modbus TCP** (servidor na 502). O cartão traz o EDS, a `GVL_SIM.st` e o `PRG_Celula.st` para o CODESYS. Sem CODESYS, o botão **▶ Simular** faz a partida com o CLP virtual.
  - Ajustes do HUB: **ícone** novo (o i4L pegando uma peça na esteira, dentro da grade da célula, com a área de alcance desenhada na mesa), cartão ao lado dos outros robôs, fabricante "Omron (simulado)" e a **tela na porta 3480** (o pacote vinha na 3460, que é a do AMR KMP 600P).
  - O assistente do HUB conhece o guia, tem uma ficha de "para que serve" do i4L e entende "SCARA", "i4L", "eV+", "ACE", "T20" e "soft signals".
- **HUB:** o script de rede (`rede-hub.ps1`) voltou a ter quebras de linha do Windows (CRLF); as edições das versões 1.60.0 a 1.66.0 tinham deixado o arquivo só com LF. Ele funcionava assim mesmo, mas agora está como o original.

## 1.66.0
- **AMR KMP 600P 1.4.0.1: demonstração de um clique.** O botão **Demonstração** liga o CLP virtual já com o programa pronto (o mesmo do `PRG_AMR.st`) e faz sozinho, na ordem em que o aluno faria, o roteiro para a fábrica andar: solta as emergências, liga a KMP em automático, dá a partida pela botoeira S1 e chama o AMR. Serve para mostrar a fábrica funcionando antes de programar. No HUB, o CLP virtual continua em 127.0.0.46, porta 502.
- **Célula robótica 3D 1.4.1.1: a tela do CV-X480 diz por que não abriu.** Quando a tela do Sistema de Visão não aparece, a janela diz o motivo (CV-X480 parado, iniciando, não instalado ou sem resposta) e o que fazer, e confere de novo a cada 3 segundos. Se o HUB abrir o CV-X480 em outra porta, a célula descobre sozinha.
  - **Ajuste do HUB:** o HUB tem dois CV-X (o CV-X400 básico e o CV-X480), e a célula pegava o primeiro que achasse: com o CV-X480 rodando, dizia "o CV-X está parado" olhando para o CV-X400. Agora ela procura o CV-X480 primeiro.
- **Bancada didática WEG CFW500 1.12.1.1:** o inversor agora liga em **LOCAL**, como o de fábrica: quem manda são as teclas da HMI, e as DIs e a AI1 só valem em REMOTO (tecla LOC/REM ou P0220 = 1). O guia e as atividades comandadas pelos bornes já trazem o P0220 = 1.
- Ajustes do HUB reaplicados nos três: telas sem os ganchos de teste; no KMP, o ícone do HUB, o fabricante "KUKA (simulado)", a posição ao lado dos robôs e o CLP de demonstração em 127.0.0.46:502 (também no texto do guia).

## 1.65.0
- **Novo simulador: AMR KMP 600P com KUKA.AMR Fleet** (1.3.0.1, tela na porta 3460). Um robô móvel autônomo KUKA KMP 600P numa fábrica em 3D: entra embaixo do rack, levanta e leva, navegando pelos códigos QR do piso.
  - Quatro processos usam o mesmo robô: **linha de montagem** (troca do rack de kits), **injetora** (contentor cheio para a expedição), **célula robotizada** (troca da bandeja, com muting da cortina de luz) e **porta automática** entre a produção e a expedição.
  - O gerenciador de frota (**KUKA.AMR Fleet**) é cliente **Modbus TCP** do CLP (CODESYS, 192.168.100.10, porta 502). O aluno programa o padrão **pede → libera** de cada zona; erros do programa aparecem como na fábrica (porta fechando sobre o AMR, peças no chão, cortina de luz atuando). O cartão entrega a `GVL_SIM.st` e o `PRG_AMR.st`. Sem CODESYS, o **CLP de demonstração** roda o mesmo programa.
  - Segurança como no manual: campos de proteção do scanner que crescem com a velocidade (desenhados no piso), câmeras 3D que reduzem antes do obstáculo, emergências e bateria com recarga.
  - **Realidade virtual no celular** (porta 8460): o aluno anda pela fábrica, entra na frente do AMR (o scanner vê a pessoa e ele para) e aperta as botoeiras pelo olhar.
  - Ajustes do HUB: **ícone** novo (o KMP levando um rack de caixas, com os campos do scanner no piso e a porta rápida ao fundo), cartão ao lado dos robôs da KUKA e da Yaskawa, o **CLP de demonstração em 127.0.0.46:502** (regra do HUB: Modbus sempre na 502, cada servidor no seu endereço; reserva em 127.0.0.1:1502) e a tela sem os ganchos de teste.
  - O assistente do HUB conhece o guia, tem uma ficha de "para que serve" do AMR e entende "AMR", "KMP", "robô móvel" e "Fleet".
- **HUB:** *Configurar a rede* agora libera também a **8460** no firewall (portas da realidade virtual: 8010, 8053, 8062, 8240, 8300, 8310, 8360, 8410, 8420, 8460 e 8470). Quem já tinha a rede criada precisa clicar de novo uma vez.

## 1.64.0
- **Sensor de temperatura PT100 TR66 1.4.0.1: realidade virtual no celular, mexendo na planta.** O botão **Realidade virtual**, na barra do processo em 3D, põe a pessoa dentro da planta: o forno H-101, a bomba, a linha de gás e o TR66 em tamanho real, com os valores ao vivo. Pelo olhar (ou por um controle Bluetooth), ela liga a bomba e o queimador na **botoeira local BL-101** (só com a fonte de comando em Manual, como numa chave Local/Remoto), abre o gás, dá RESET depois de um trip, gira o **volante da válvula de carga**, fecha a **válvula manual do gás** e **solta um fio do sensor** no cabeçote do TR66, vendo a corrente ir para 21,6 mA. Na janela do QR Code, a caixa "O que o óculos pode fazer" desliga a interação, e a tela do PC mostra o registro do que o óculos fez.
- No TR66 também: o botão **Ocultar o que fica por cima**, no canto do 3D, tira rótulos, registro e faixa do espelho de uma vez (para projetar ou gravar).
- O card do TR66 ganhou o **mini óculos**. Agora são dez simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **8410** no firewall (portas da realidade virtual: 8010, 8053, 8062, 8240, 8300, 8310, 8360, 8410, 8420 e 8470). Quem já tinha a rede criada precisa clicar de novo uma vez.
- Esta versão do TR66 já veio feita sobre a do HUB (com todos os ajustes `[HUB]`); aqui só saiu o gancho de teste da página do celular.

## 1.63.0
- **Bancada didática de eletropneumática 1.9.1.1: realidade virtual no celular.** O botão **Realidade virtual**, na barra de botões do 3D, abre um QR Code. Com o celular num óculos tipo VR Box, o aluno fica dentro do laboratório, diante da mesma bancada do PC, ao vivo: olha em volta, troca de lugar, anda e **aciona as botoeiras e as válvulas pelo olhar** (até 1,9 m da peça). Os botões do olhar aparecem maiores e afastados, porque os de verdade ficam juntos demais para mirar com a cabeça. O pulsador fica apertado enquanto se olha; a chave 0–1 troca e fica; a emergência aciona em 0,5 s e trava. O que ele aciona acontece de verdade na bancada do PC, e a turma acompanha pelo espelho do óculos. Fora do HUB, o `INICIAR_COM_REALIDADE_VIRTUAL.bat` sobe a bancada já com a realidade virtual.
- O card da eletropneumática ganhou o **mini óculos**. Agora são nove simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **8420** no firewall (portas da realidade virtual: 8010, 8053, 8062, 8240, 8300, 8310, 8360, 8420 e 8470). Quem já tinha a rede criada precisa clicar de novo uma vez.
- Ajustes do HUB reaplicados: o nome "Bancada didática de eletropneumática" (agora também na página do celular), o ícone do HUB e as páginas montadas de novo sem o gancho de teste.

## 1.62.0
- **Instrumentação 4–20 mA Smar 1.5.0.1: realidade virtual no celular, em que o óculos também mexe.** O botão **Realidade virtual** abre um QR Code; com o celular num óculos tipo VR Box, o aluno entra no galpão do skid TQ-101 e, pelo olhar (ou por um controle Bluetooth), usa a **chave magnética** dos instrumentos Smar (girar a plaqueta, chave em Z e em S, com o visor ampliado) e os comandos do **painel local PL-101**. Na tela do PC, a chave do professor libera ou trava a interação, e **Ver o que o óculos vê** mostra a visão da pessoa para a turma.
- No Smar também: o **painel local PL-101 funciona no 3D** (LIGA e DESLIGA de impulso, cogumelo de emergência, sinaleiros e IHM) e o botão **Medir no 3D** abre a tampa de trás do instrumento e leva o multímetro aos bornes `+`, `−` e `TEST` (em 1 a 5 V, às tomadas do painel).
- **Bancada de sensores industriais 1.9.0.1: realidade virtual no celular.** Com o celular no óculos, o aluno fica dentro do laboratório, diante da mesma bancada aberta no PC, ao vivo. Chegando perto (até 1,5 m), ele aperta B1 e B2, liga o disjuntor Q1, abre o quadro de ajuste de cada sensor (sensibilidade, alcance, Teach, teclas do amplificador de fibra) e pega o multímetro, tudo pelo olhar. O que ele faz acontece de verdade na bancada do PC. O professor libera ou trava a interação, e a turma acompanha pelo **Ver o que o óculos vê**. A realidade virtual precisa do servidor do simulador (pelo HUB ou pelo `INICIAR_REALIDADE_VIRTUAL.bat`); o arquivo aberto com dois cliques continua sem ela.
- Os dois cards ganharam o **mini óculos**. Agora são oito simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também **8360** e **8470** no firewall (portas da realidade virtual: 8010, 8053, 8062, 8240, 8300, 8310, 8360 e 8470). Quem já tinha a rede criada precisa clicar de novo uma vez.
- Ajustes do HUB reaplicados: no Smar, os endereços Modbus opcionais (o CLP pode ter só parte dos endereços), o ícone do HUB e a tela do celular sem o gancho de teste; na bancada de sensores, o ícone do HUB, as páginas montadas de novo sem os ganchos de teste e as imagens do guia compactadas. A ficha do assistente sobre o Smar ganhou o painel local e a realidade virtual.

## 1.61.0
- **Scanner de segurança Keyence SZ-V 1.5.2.1: de óculos, a pessoa aperta os botões da coluna de comando.** Quem entra na realidade virtual como pessoa sai da zona de proteção, vai até a coluna e aperta **RESET**, **PARTIDA**, **PARADA** ou a **emergência** com o olhar (o arco verde se fecha em 1,2 s) ou com o botão A do controle, sem tirar o óculos. Igual ao real: só alcança quem está a até 1,3 m do botão, do lado da porta; quem entrou como *Só câmera* não aperta nada; com o CLP no comando, o botão continua sendo só a entrada do CLP.
- No SZ-V também: o espelho na tela do PC (**Ver o que o óculos vê**) mostra o corpo da pessoa e o botão que ela está mirando, e o guia ganhou a seção **Apertar os botões da coluna de comando**, com figuras novas.
- Ajustes do HUB reaplicados no SZ-V: a tela sem os ganchos de teste.

## 1.60.0
- **Bancada didática WEG CFW500 1.12.0.1: realidade virtual no celular.** O botão **Realidade virtual**, embaixo, junto dos botões de vista, abre um QR Code. No celular, num óculos tipo VR Box ou Cardboard, o aluno fica diante **da bancada que montou no PC**: os mesmos componentes, fios e parâmetros. Pelo olhar (ou por um controle Bluetooth) ele aperta botões, gira chaves, mexe no potenciômetro, usa a HMI ampliada do inversor, lê o multímetro e o osciloscópio, e abre o **motor no ar**, girando na rotação que o inversor estiver dando, com corte, campo magnético e explicação de cada peça. O que se faz de um lado aparece no outro.
- Na bancada também: menu **Exibir** no topo e tecla **P** para ocultar e reexibir o que fica sobre a bancada (para projetar ou gravar).
- O card da bancada ganhou o **mini óculos** de realidade virtual. Agora são seis simuladores com realidade virtual.
- **HUB:** *Configurar a rede* agora libera também a **8053** no firewall (portas da realidade virtual: 8010, 8053, 8062, 8240, 8300 e 8310). Quem já tinha a rede criada precisa clicar de novo uma vez.
- Ajuste do HUB reaplicado: a tela da bancada sem o gancho de teste.

## 1.59.0
- **Célula robótica 3D guiada por Sistema de Visão 1.4.0.1: realidade virtual no celular.** O botão **Realidade virtual** abre um QR Code; o celular, num óculos tipo VR Box ou Cardboard, leva o aluno para dentro da linha, com a célula, a estação de montagem e o galpão se mexendo ao vivo. Comando pelo olhar ou pelo controle Bluetooth, pontos de observação, painel com a **foto do Sistema de Visão** e o **espelho** na tela do PC. Porta do celular: **8062**. A cena ganhou o galpão em volta e o guia, a seção 11.
- **Ocultar e reexibir o que fica sobre a cena 3D**, em quatro simuladores: botões, painéis e caixas que ficam por cima do 3D podem ser escondidos um a um (menu **👁 Exibir** ou o × de cada caixa) ou todos de uma vez (tecla **O**), para projetar ou filmar a cena limpa. O navegador lembra a escolha.
  - **Robô colaborativo UR5e 1.5.1.1**, **Robô Yaskawa GP25 · solda MAG 1.4.0.1**, **Robô industrial KUKA KR AGILUS 1.7.0.1** e **Scanner de segurança Keyence SZ-V 1.5.1.1**.
- **HUB: selo de realidade virtual no card.** Os simuladores que têm realidade virtual no celular ganham um **mini óculos** discreto no canto de cima, à direita do card (passe o mouse: "Tem realidade virtual no celular"). Hoje são cinco: a célula robótica, o UR5e, o Yaskawa, o Kuka e o SZ-V. O HUB descobre sozinho pela ficha do simulador, então um simulador novo com realidade virtual já chega com o selo.
- **HUB:** *Configurar a rede* agora libera **8010, 8062, 8240, 8300 e 8310** no firewall (as portas da realidade virtual dos cinco simuladores). Quem já tinha a rede criada precisa clicar de novo uma vez.
- Ajustes do HUB reaplicados nos cinco: nomes, ícones, IP da célula do UR5e, `data/`, e as telas sem os ganchos de teste (incluindo o novo `window.__szvSobre` do SZ-V).

## 1.58.0
- **Robô colaborativo UR5e 1.5.0.1: realidade virtual no celular**, como a dos outros robôs. O botão roxo **Realidade virtual**, na vista 3D, abre um QR Code; o celular, num óculos tipo VR Box ou Cardboard, leva o aluno para dentro do laboratório ou da fábrica, ao lado do robô, com tudo se mexendo ao vivo.
  - Comando pelo olhar (padrão) ou pelo controle Bluetooth, escolhido na janela do QR Code.
  - **7 pontos de observação por processo**, entre eles a "carona na garra". Quando o professor troca o processo, o óculos troca junto.
  - Painel de informações, etiquetas e o botão **Alcance** (esfera de 850 mm do UR5e).
  - Andar para dentro do campo do scanner com o robô em ciclo mostra o aviso "Aqui o scanner pararia o robô real". É só um aviso: o celular não comanda nada.
  - **Espelho:** o botão **Ver o que o óculos vê** mostra na tela do computador o que a pessoa de óculos vê.
  - Porta do celular: **8010** (HTTPS). **HUB:** *Configurar a rede* agora libera **8010, 8240, 8300 e 8310** no firewall; quem já tinha a rede criada precisa clicar de novo uma vez.
  - O guia do cartão ganhou a seção 12, **Realidade virtual no celular**, com 7 figuras.
  - Ajustes do HUB reaplicados: IP próprio da célula, `data/`, CLP virtual pelo IP do robô, Restaurar original, nome, guia, ícone, .bat, e as telas sem os ganchos de teste (`window.__cena3d` e `window.__vr`).

## 1.57.0
- **Scanner de segurança Keyence SZ-V 1.5.0.1: realidade virtual em que o aluno vira a pessoa detectada.** O botão **Realidade virtual**, junto dos botões de vista, abre um QR Code; o celular, num óculos tipo VR Box, leva o aluno para dentro da célula.
  - **Diferente dos robôs:** aqui quem está de óculos é **uma pessoa dentro da célula**. Ela anda pela área e o SZ-V a detecta como qualquer pessoa: na zona de aviso o scanner sinaliza; na zona de proteção a OSSD desliga e o robô para. Ao sair, o robô só volta com RESET e PARTIDA na tela do PC.
  - Na janela do QR Code escolhe-se **quem entra** (uma pessoa, que o SZ-V enxerga, ou só câmera, que nada percebe) e **como comanda** (pelo olhar ou pelo controle Bluetooth).
  - O menu do olhar tem o botão **Zonas**, que esconde as zonas: como no real, a pessoa só descobre onde a zona começa quando o robô para.
  - **Espelho:** a tela do PC mostra o que a pessoa de óculos vê. Até 8 pessoas de óculos ao mesmo tempo.
  - O celular não aperta botão nem muda parâmetro: o único efeito de quem está de óculos é o de uma pessoa de verdade, ser detectada.
  - Porta do celular: **8240** (HTTPS). **HUB:** "Criar ou completar a rede" agora libera **8240, 8300 e 8310** no firewall; quem já tinha a rede criada precisa clicar de novo uma vez.
  - Ajuste do HUB: as telas saem sem os ganchos de teste (`window.__szv`, que já vinha na 1.4.3, e o novo `window.__vr`).

## 1.56.0
- **Robô industrial KUKA KR AGILUS 1.6.0.1: realidade virtual no celular**, igual à do Yaskawa. O botão roxo **Realidade virtual**, no alto da cena, abre um QR Code; o celular, num óculos tipo VR Box ou Cardboard, mostra a célula ao vivo e só observa.
  - Menu do olhar (sem controle) ou controle Bluetooth, escolhidos na janela do QR Code, pontos de observação, painel de informações e um botão novo, **Alcance**, que mostra até onde o robô chega.
  - **Espelho:** o botão **Ver o que o óculos vê** mostra na tela do computador, ao vivo, o que a pessoa de óculos vê.
  - Porta do celular: **8300** (HTTPS, porta da tela + 5000). O celular avisa uma vez que "a conexão não é particular": é esperado.
  - **HUB:** "Criar ou completar a rede", na aba Rede virtual, agora libera as portas **8300 e 8310** no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez.
  - Ajustes do HUB reaplicados: nome do cartão, ícone e as telas sem os ganchos de teste.

## 1.55.0
- **Robô Yaskawa GP25 · solda MAG 1.3.0.1: menu do olhar e espelho do óculos.**
  - **Menu do olhar:** sem controle Bluetooth, a pessoa olha para os pés e aparece uma grade com seis botões (Próximo ponto, Painel, Andar/Parar, Recentrar, Etiquetas, Máscara). Fica 1 s olhando para um botão e ele é escolhido.
  - Na janela do QR Code, o professor escolhe **como a pessoa vai comandar: pelo olhar ou pelo controle**. A escolha vai dentro do QR Code e dá para trocar na tela de preparo do celular.
  - **Espelho:** quando alguém entra na realidade virtual, aparece o botão roxo **Ver o que o óculos vê**. A tela do computador passa a mostrar, ao vivo, a cena do ponto de vista da cabeça da pessoa. Bom para projetar para a turma. Com vários óculos ligados, dá para escolher qual mostrar.
  - O painel de informações agora começa oculto.
  - O celular continua sem comandar o robô: ele só manda para onde a cabeça olha.
  - Ajustes do HUB reaplicados: ícone e as telas sem os ganchos de teste.

## 1.54.0
- **Robô Yaskawa GP25 · solda MAG 1.2.0.1: realidade virtual no celular.** O botão roxo **Realidade virtual**, no alto da cena, abre um QR Code. O celular, encaixado num óculos do tipo VR Box ou Cardboard, mostra a mesma estação em tamanho real, com o estado ao vivo. O celular só observa: não comanda o robô.
  - Dá para olhar em volta com a cabeça, andar com o controle Bluetooth do óculos e passar por **7 pontos de observação**, entre eles "de carona na tocha".
  - Um **painel** à esquerda do olhar mostra modo, servo, job, linha, corrente e tensão do arco, cordões e contagens. A **máscara de solda** escurece quando o arco abre.
  - No computador, o mesmo endereço abre uma prévia com mouse e teclado.
  - O que precisa: celular e computador no **mesmo Wi-Fi** e a **porta 8310** (HTTPS) liberada no firewall do Windows. O celular mostra uma vez o aviso "a conexão não é particular": é esperado, o simulador usa um certificado próprio (toque em Avançado e em Continuar).
  - **HUB:** "Criar ou completar a rede", na aba Rede virtual, agora também libera a porta 8310 no firewall. Quem já tinha a rede criada precisa clicar de novo uma vez. A outra saída é rodar `scripts/liberar-firewall.ps1`, dentro da pasta do simulador.
  - Ajustes do HUB reaplicados: ícone e as telas sem os ganchos de teste (o da tela principal e o da página de realidade virtual).

## 1.53.0
- **Robô Yaskawa GP25 · solda MAG 1.1.1.1.** Na tela do pendant, a **linha do cursor não fica mais cortada** no pé da lista do job: o pendant mede quantas linhas cabem inteiras e rola a lista por essa conta, em TEACH e em PLAY/REMOTE.
  - Ajustes do HUB reaplicados: ícone e a tela sem o gancho de teste.

## 1.52.0
- **Robô Yaskawa GP25 · solda MAG 1.1.0.1: botão ▶ Demonstração.** Um clique no botão verde, no alto da cena 3D, e a estação roda sozinha: o simulador fecha a porta, confirma a proteção, põe a chave em REMOTE e liga o **CLP virtual**, que solda uma carroceria atrás da outra (5 cordões, cerca de 2 min 48 s cada).
  - Uma faixa no canto de baixo da cena diz a etapa e conta as carrocerias prontas e aprovadas. Com **Câmera automática**, a câmera acompanha cada etapa.
  - Dá para apertar a emergência, abrir a porta, cruzar a cortina de luz, apertar HOLD ou simular falta de gás e de arame para ver a reação. **Normalizar e continuar** desfaz tudo e o job segue de onde parou.
  - Os jobs, a ferramenta e as condições de solda do aluno ficam guardados e voltam ao sair. Nada é gravado e nenhuma missão é marcada durante a demonstração.
  - O relógio do simulador ficou exato: 1 s de simulação é 1 s de relógio.
  - Ajustes do HUB reaplicados: ícone e a tela sem o gancho de teste.

## 1.51.0
- **Robô industrial KUKA KR AGILUS 1.5.0.1: botão ▶ Demonstração.** Um clique no topo da tela e o robô roda o processo sozinho, sem montar o Ladder nem programar: um **CLP virtual** põe o robô em AUT EXT e faz a sequência do Automático Externo, com uma cópia intacta do exemplo de fábrica. A **Paletização de caixas** vem em primeiro; o ciclo se repete, com troca do palete cheio.
  - Nada do aluno é tocado: programas, ferramentas, bases e missões ficam como estavam, e o CLP real é ignorado enquanto a demonstração roda.
  - Emergência, porta e cortina de luz continuam valendo. Para encerrar: **Encerrar** ou a chave do smartPAD.
  - Na paletização de caixas, depois de erguer a caixa o robô vai sempre para a altura segura antes de andar até o palete.
  - Ajustes do HUB reaplicados: nome do cartão, ícone e a tela sem o gancho de teste.

## 1.50.0
- **Novo simulador: Robô Yaskawa GP25 · solda MAG** (1.0.3.1, tela na porta 3310, IP sugerido 192.168.100.31). Robô Yaskawa MOTOMAN GP25 com o **programming pendant do YRC1000** soldando por MIG/MAG a carroceria de um sedã, numa linha de skids com gradil, porta, cortinas de luz e coluna de comando.
  - O aluno liga o servo, move no **jog** (JOINT, XYZ, TOOL, USER), ensina passos, programa em **INFORM** (MOVJ, MOVL, MOVC, ARCON, ARCOF, DOUT, WAIT, CALL), confere com FWD/BWD e roda em TEACH, PLAY e REMOTE.
  - **Cinco cordões** na carroceria (coluna C, caixa de roda, teto e soleira). O simulador avalia cada ponto do cordão: posição do arame, ângulo da tocha, calor, gás, grampos e respingo no bocal. Tem arco, fagulhas, fumos, brasa e 18 missões.
  - Com o CLP: modo **REMOTE** por **EtherNet/IP** (o robô é adapter; 4 bytes do CLP, 8 bytes para o CLP) ou **Modbus TCP** (o robô é servidor na 502), com os mesmos sinais. O cartão entrega o EDS, a GVL_ROBO.st e o PRG_ROBO.st. Sem o CODESYS, o botão Rede tem um **CLP virtual**.
  - Ajustes do HUB: **ícone** novo e a tela sem o gancho de teste.
  - O assistente do HUB conhece o guia e tem uma ficha de "para que serve" do robô de solda.

## 1.49.0
- **Novo simulador: Robô industrial KUKA KR AGILUS** (1.4.2.1, tela na porta 3300, IP sugerido 192.168.100.30). Robô KUKA KR 10 R1100-2 de 6 eixos com o **smartPAD** e a tela smartHMI, numa célula 3D com gradil, porta e coluna de comando.
  - O aluno liga os acionamentos, move no **jog** (Axes, World, Base, Tool), calibra ferramenta (XYZ 4 pontos) e base (3 pontos), programa com **formulários inline** e linhas de **KRL** e roda em T1, T2, AUT e AUT EXT.
  - **Cinco cenários:** bancada de treinamento (contorno com cola), pick & place com esteira, paletização, paletização de caixas com garra de ventosas (com troca de palete e cortina de luz) e alimentação de máquina. Tem missões e exemplos prontos.
  - Com o CLP: **Automático Externo** por **EtherNet/IP** (o robô é adapter; 4 bytes do CLP, 8 bytes para o CLP) ou **Modbus TCP** (o robô é servidor na 502), com os mesmos sinais. O cartão entrega o EDS, a GVL_ROBO.st e o PRG_ROBO.st. Sem o CODESYS, o botão Rede tem um **CLP virtual**.
  - Ajustes do HUB: nome do cartão, **ícone** novo e a tela sem o gancho de teste.
  - O assistente do HUB conhece o guia e tem uma ficha de "para que serve" do robô.
- **Servomotor WEG SCA06 1.3.3.** Com **P0662 = 3**, se a comunicação com o CLP cair com o drive habilitado, o drive agora **desabilita na hora** e o disco para por inércia. Na 1.3.2 o motor continuava girando até o CLP voltar.

## 1.48.0
- **Novo simulador: Instrumentação 4–20 mA Smar (LD301 · TT301 · FY301)** (1.3.0.1, tela na porta 3470). Skid de aquecimento TQ-101 em 3D, dentro de um galpão, com transmissores de nível, vazão e temperatura e dois posicionadores de válvula.
  - O aluno parametriza os instrumentos pela **chave magnética** (orifícios Z e S sob a plaqueta), mede a malha com o **multímetro**, escala o 4–20 mA no CLP, trata as falhas **NAMUR NE43** e fecha as malhas de nível e de temperatura.
  - Aula guiada, missões de comissionamento, falhas para diagnóstico, Raio-X e o motor de indução em vista explodida.
  - Conversa com o CLP do aluno por **Modbus TCP** (o simulador é cliente; o CLP, servidor na 502). Tem **CLP de teste interno** e os arquivos GVL_SIM.st e PRG_TQ101.st no cartão.
  - Ajustes do HUB: criar os endereços no CLP é opcional também **em parte** (o simulador troca só os endereços que existem) e o **ícone** do cartão foi redesenhado.
  - O assistente do HUB conhece o guia e tem uma ficha de "para que serve" de cada instrumento.

## 1.47.7
- **Unidade hidráulica com painel de comando 1.3.1.1.** O painel ganhou um **CLP (A1)** e a unidade passou a conversar com o **CLP do aluno por Modbus TCP** (a unidade é o mestre; o CLP, servidor na 502, padrão 192.168.100.10).
  - Seletora **S7** na porta: **Painel** (o CLP só lê), **Paralelo** (o CLP comanda junto com os botões) ou **CLP** (o CLP comanda bomba, solenoides e ventilador e faz selo, intertravamento e proteções no programa). Sinaleiro azul **H4** "CLP em comando".
  - Aba **CLP** na tela: IP, porta e Unit ID, a lista de entradas, saídas e medidas, uma mesa de teste e o botão **Usar o CLP de demonstração** (CLP interno em 127.0.0.201:502 com o programa de exemplo).
  - **Arquivos para o CLP** no cartão: GVL_UH.st, PRG_UH_CLP.st e PRG_UH_Paralelo.st. Criar todos os endereços no CLP é opcional.
  - Ícone do HUB reaplicado; o assistente conhece o CLP A1 e a seletora S7.

## 1.47.6
- **Bancada didática de eletropneumática 1.8.1.1.** A imagem do 3D fica sempre na resolução cheia da tela, parada ou girando a câmera. Em *Imagem* automática, se o computador ficar abaixo de uns 24 quadros por segundo, só a sombra de contato é desligada, uma vez, com aviso na tela. Nome e ícone do HUB reaplicados.

## 1.47.5
- **Unidade hidráulica com painel de comando 1.2.4.1.**
  - **Válvula em corte**: com o Raio-X, a direcional abre cortada ao meio (carretel, os cinco canais T-A-P-B-T, molas, núcleo e bobina, que fica alaranjada energizada), com o óleo colorido pela pressão e o caminho P → A / B → T no avanço e P → B / A → T no recuo. Há uma vista própria, "Válvula em corte (Raio-X)", e a aula ganhou um passo sobre ela (agora são onze).
  - **Ligar os cabos** no modo Instalar ficou guiado: o botão "Ir para os bornes" abre a porta e aproxima a câmera, a câmera vai até o dispositivo e a chave de fenda aperta o parafuso. Dois cliques rápidos retiram o cabo.
  - Ícone do HUB reaplicado. O guia ganhou duas fotos.

## 1.47.4
- **Bancada didática de eletropneumática 1.8.0.1.**
  - Paleta **Símbolos** ao lado da folha, com as seções Pneumática e Elétrica: os símbolos elétricos agora se arrastam, selecionam e excluem como os pneumáticos. **Folha em branco** tira tudo para começar do zero.
  - Peças novas: **contator WEG CWB9** com bloco auxiliar BFB-22, **relé auxiliar avulso** (K4, K5...) e **silenciador** de escape avulso (as válvulas já vêm com silenciador de bronze nas vias 3 e 5).
  - **Cor do cabo**: auto ou dez cores, para os cabos do diagrama e do 3D.
  - Dá para ligar cabos e tubos puxando o fio direto no 3D, e o botão ☰ (tecla B) recolhe os botões para ganhar espaço.
  - Reaplicados os ajustes do HUB: nome "Bancada didática de eletropneumática" e o ícone desenhado no HUB. O assistente conhece as peças novas.

## 1.47.3
- **Unidade hidráulica com painel de comando 1.2.3.1.** Abastecimento: o MÍN do visor agora é 28 L (o MÁX continua 42 L) e, se passar do MÁX, o botão **Drenar** abre o bujão e o excesso desce para a bandeja. Ícone novo, desenhado no HUB: painel de comando, tanque com visor de óleo, motor, bomba, bloco com a válvula direcional (Y1 e Y2), manômetro e cilindro com as mangueiras.
- **Bancada didática de eletropneumática 1.6.0.2.** Ícone novo, desenhado no HUB: placa perfilada com Lubrefil e manômetro, botoeiras, CLP, válvula 5/2 com solenoide e cilindro de dupla ação com sensores, ligados por tubos azuis.

## 1.47.2
- **Unidade hidráulica com painel de comando 1.2.2.** Abastecer o tanque (modo Instalar) ficou visual: ao abrir a tampa do bocal entram o funil e o galão, o tanque fica translúcido e a câmera mostra o bocal e o visor juntos; o nível aparece numa etiqueta ao lado do visor e na régua da tarefa. O guia ganhou a foto do abastecimento.

## 1.47.1
- **Unidade hidráulica com painel de comando 1.2.1.** Novo botão **Ocultar painéis** na barra do 3D (ou a tecla **P**): esconde as duas laterais de uma vez e o 3D ocupa a tela toda; o mesmo botão traz as duas de volta. O guia explica.

## 1.47.0
- **Novo simulador: Unidade hidráulica com painel de comando** (1.2.0, tela na porta 3430, sem rede). Unidade hidráulica em 3D (tanque, motor, bomba de engrenagens, válvula de alívio com ventagem, direcional 4/3 de centro fechado, resfriador e cilindro com carga) comandada por um painel elétrico: chave geral, disjuntor-motor, contator com relé térmico, relés de avanço e recuo intertravados, fonte 24 Vcc, botoeiras, sinaleiros, voltímetro e amperímetro.
  - Três diagramas vivos (hidráulico ISO 1219, comando e força), multímetro, raio-X e vista explodida.
  - Modo Instalar: abastecer o óleo, ligar mangueiras e cabos, conferir o sentido de giro, calibrar o alívio e o relé térmico, com a consequência de cada erro.
  - Aula guiada em 10 passos, seis falhas para diagnóstico e aba de cálculos.
  - O assistente do HUB conhece o guia e tem uma ficha de "para que serve" de cada componente.

- **Novo simulador: Bancada didática de eletropneumática** (1.6.0.1, tela na porta 3420). Bancada em 3D com compressor de parafuso e reservatório, Lubrefil, válvulas 5/2 e 3/2 (solenoide, duplo solenoide, duplo piloto e de botão), válvulas de fluxo, alternadora, simultaneidade e escape rápido, cilindros com sensores magnéticos e um processo de alimentar, carimbar e expulsar peças.
  - O aluno põe os tubos e os cabos no diagrama (folha única, como no FluidSIM) ou direto no 3D, monta o comando com botoeiras, relés e relé de tempo, mede com o multímetro e depois passa o comando para um S7-1200 virtual programado em Ladder.
  - 7 montagens prontas com aviso de erro de ligação, missões, trajeto-tempo e cada peça em vista explodida e em corte.
  - Sem rede: o CLP é virtual. Restaurar original apaga o que ficou guardado no navegador.
  - O assistente do HUB já conhece o guia da bancada.

- **Modbus: criar os endereços no CLP ficou opcional.** Na estação de bombeamento TQ-01, no sistema de incêndio SP02, no sensor ultrassônico VEGA, no sensor de temperatura TR66 e na célula robótica 3D guiada por Sistema de Visão (os simuladores que conversam com o CLP como cliente Modbus), o aluno pode criar no Modbus TCP Slave Device (ou no XP325) só os coils, entradas e registradores que o programa dele usa, ou menos do que o simulador tem.
  - O simulador descobre sozinho, uma vez por conexão, até onde vai cada área do CLP e troca só esses endereços.
  - O que falta fica em 0 (desligado), e o log avisa uma vez, por exemplo "O CLP não tem todos os coils que o simulador usa (0 a 8): existem só até o 3".
  - A conexão não cai mais por causa disso. A estação TQ-01 também conecta num CLP sem nenhum input register.
  - Os guias dizem isso no passo de configurar o servidor Modbus.
- Versões: estação TQ-01 0.12.1.7, sistema de incêndio 2.0.3.6, VEGA 1.3.0.4, TR66 1.3.1.2, célula robótica 1.3.2.1.

## 1.44.3
- **Bancada de sensores industriais 1.8.0.1** (original 1.8.0), estúdio do sensor mais vivo:
  - **arrastar o objeto** no 3D, para perto ou para longe do sensor (até 350 mm) ou para o lado, para ver a saída ligar e desligar com a peça passando;
  - **arrastar o kit do sensor** (sensor, suporte, refletor ou emissor) e a base da fonte com a lâmpada pela mesa: o cabo, a régua e os fios acompanham sozinhos; o botão **Arrumar a mesa** devolve tudo ao lugar;
  - pontos correndo no feixe mostram a ida e a volta da luz, e anéis mostram o campo dos indutivos e capacitivos;
  - nova câmera **Teste** (agora são sete) e guia atualizado com a imagem nova do kit na mesa.
- Ajustes do HUB reaplicados: sem o gancho de teste, ícone do HUB e as imagens novas do guia otimizadas (24 MB do original viraram 5,4 MB).

## 1.44.2
- **Bancada de sensores industriais 1.7.1.1** (original 1.7.1): a garrafa PET de 500 ml ganhou um modelo 3D único, usado igual na esteira e no estúdio do sensor, com o rótulo por fora da garrafa (antes o desenho do rótulo aparecia como um disco dentro dela) e os frisos certos. Ajustes do HUB reaplicados: sem o gancho de teste, guia com imagens otimizadas e ícone do HUB.

## 1.44.1
- **IA local: respostas só em português.** A regra do idioma agora vai no começo e também no fim do pedido (modelo pequeno obedece mais ao que leu por último), e o raciocínio interno do Qwen3, que sai em inglês, fica desligado. Se mesmo assim a resposta sair misturada com inglês, o HUB percebe e pede ao próprio modelo para reescrever tudo em português, mantendo números, parâmetros, teclas e nomes de software ("Ajustando a resposta para português..."). Nomes de menu do aparelho e de software em inglês continuam como estão.
- Novo modelo na lista da engrenagem: **Gemma 3 4B** (3,3 GB), alternativa se o Qwen3 continuar misturando.

## 1.44.0
- **IA local configurada em português.** Depois de baixar o modelo, o HUB cria no Ollama o modelo **hub-assistente**, já configurado: responde sempre em português do Brasil, como instrutor (para que serve, passo a passo, cuidado), com os termos usados no Brasil, sem inventar parâmetros, valores ou endereços, e com "Sistema de Visão". Temperatura baixa (respostas firmes) e memória de conversa maior. Não baixa nada a mais: é feito a partir do modelo que já está no PC.
- O assistente passa a conversar com o hub-assistente. Ele também aparece na lista de modelos do aplicativo do Ollama: quem conversar por lá recebe as respostas em português.
- Na engrenagem, o estado mostra "pronta, configurada em português".

## 1.43.1
- **Assistente**: botão escrito **Limpar conversa**, logo acima do campo de digitar, sempre que há mensagens. Apaga a conversa e começa do zero (a lixeira do topo faz o mesmo).

## 1.43.0
- **IA local de fábrica.** O assistente sai configurado com a IA local (Ollama, modelo Qwen3 4B). Quem tinha uma configuração antiga (sem IA, ou com uma IA na nuvem escolhida em teste) passa uma vez para a configuração de fábrica; as chaves guardadas continuam lá. Depois disso, a escolha feita na engrenagem é respeitada.
- **Instala sozinho também ao abrir o assistente.** Além de preparar tudo quando o HUB abre, o HUB confere de novo sempre que o painel do assistente é aberto: se a IA local não estiver pronta (instalação cancelada, internet que caiu, Ollama desligado, modelo faltando), ele instala, liga e baixa o que faltar, mostrando o progresso.
- **Pacote para o laboratório, sem baixar 4 GB em cada PC.** Na engrenagem, **Gerar pacote para outros PCs** guarda o instalador do Ollama e o modelo na pasta **ia-local** do HUB. Copie essa pasta para dentro da pasta do HUB nos outros PCs (no aluno: `%LOCALAPPDATA%\HUB-Simuladores`): na abertura seguinte, o HUB instala e copia o modelo de lá, sem internet. A pasta ia-local é preservada nas atualizações do HUB.

## 1.42.1
- **IA local**: a tela não fica mais presa em "Instalando o Ollama". O instalador do Ollama abre o próprio Ollama no fim e não fechava, e o HUB ficava esperando. Agora a instalação conta como pronta assim que o Ollama responde (ou o programa aparece na pasta), e o HUB segue sozinho para baixar e carregar o modelo. O **Cancelar** passou a funcionar também durante a instalação.

## 1.42.0
- **IA local no assistente, pronta para usar.** O assistente agora usa por padrão uma IA que roda no próprio PC (Ollama), sem internet e sem chave. No Windows, na primeira vez que o HUB abre, ele instala o Ollama sozinho (cerca de 1,5 GB, sem pedir administrador), baixa o modelo **Qwen3 4B** (cerca de 2,5 GB, o melhor em português entre os leves) e deixa tudo carregado. Nas próximas vezes, liga a IA local junto com o HUB.
- Enquanto a IA local é preparada, uma faixa no topo do painel mostra o progresso (com Cancelar), e o assistente responde pela base. Pronta, o topo mostra **IA local**.
- A IA local recebe o material certo da base (a ficha do parâmetro, o passo a passo do guia) e explica com as próprias palavras. A resposta aparece **enquanto é escrita**, com o tempo decorrido. Pedidos diretos (iniciar, parar, IPs) continuam instantâneos, sem passar pela IA.
- Na engrenagem: escolher o modelo (Qwen3 4B, Llama 3.2 3B ou Gemma 3 1B, o mais leve, para PC com pouca memória), ligar ou baixar de novo, e desligar a instalação automática. Claude, Gemini e ChatGPT na nuvem continuam disponíveis.
- No Linux e no Mac, o HUB não instala o Ollama (pede senha de administrador): mostra o comando. Se ele já estiver instalado, o HUB liga e usa.

## 1.41.0
- **Assistente: ficha completa de cada parâmetro.** Pergunte "para que serve o P100 do CFW500?" (ou do SCA06, ou "menu 1.5 do VEGA") e a resposta traz: **para que serve**, com exemplo e dica de ajuste; **faixa, padrão e todas as opções**; **o passo a passo para alterar na HMI** daquele equipamento (CFW500, SCA06 ou o módulo do VEGA), também pela aba Parâmetros; e **onde o parâmetro aparece nos guias, missões e exercícios do HUB**, com o valor usado em cada um.
- Explicações novas, escritas para o assistente: mais de 100 parâmetros do CFW500 (rampas, multispeed com a tabela das combinações, LOC/REM, referências, entradas e saídas digitais e analógicas, proteções, PID, rede e IP) e mais de 50 do servo SCA06 (modos de operação, ganhos, rede, Função Posicionador, movimentos e ciclos).
- **Respostas de "como faço"** (multispeed, partida a 3 fios, calibração do VEGA, conectar o CODESYS...) mostram o exercício do guia com a ligação e a tabela de parâmetros e, no fim, **uma linha explicando cada parâmetro citado**.
- Busca melhor para perguntas de procedimento: passo a passo numerado vale mais que a capa do guia; "multi-speed", "conexão/conecto", "ligação/ligo" e "IHM/HMI" são entendidos como a mesma coisa; palavra da pergunta no título da seção pesa mais. "Porta IO-Link" não é mais confundida com a porta de rede do simulador.

## 1.40.2
- **Assistente**: entende melhor perguntas longas, do jeito que a gente fala ("estou com dúvida, como é que faço a calibração mínima e máxima do sensor ultrassônico da VEGA?"). O nome do equipamento só escolhe o simulador e não puxa mais a capa do guia no lugar do passo a passo. Verbos no meio de uma dúvida não disparam mais ações: "configurar o PT100 **para** a faixa de 0 a 400 °C" não é mais entendido como "parar". Pedidos diretos continuam funcionando ("inicie o CFW500", "por favor, pode ligar o servo", "pare todos").

## 1.40.1
- **Assistente**: respostas melhores para "o que significa o parâmetro X do equipamento Y". Menus com ponto (ex.: **1.5** do sensor VEGA) agora são achados pelo número. Quando a resposta está numa tabela grande (plano de menus, parâmetros do transmissor HART, catálogo de sensores), o assistente mostra só a linha que interessa, com o cabeçalho; a tabela inteira continua a um clique, na fonte. Palavras juntas como na pergunta ("unit id", "tempo de aceleração") passam a pesar mais na busca.

## 1.40.0
- **Assistente do HUB**: botão **Assistente** no canto da tela. Pergunte qualquer coisa sobre o HUB e os simuladores, por escrito ou **falando** (microfone), e ouça a resposta em voz alta, se quiser. Ele responde a partir de uma base de conhecimento com mais de 1.700 trechos: os guias de todos os simuladores, README e leia-me, páginas de ajuda, programas de exemplo para o CLP, tabelas de E/S, arquivos EDS, as aulas da aba Aprender e o manual de uso do HUB. Também entram dados que estavam escondidos dentro dos simuladores: a lista completa de parâmetros do CFW500 (bancada e rede) e do servo SCA06, as falhas e alarmes, o menu do sensor VEGA, o transmissor do PT100, os dispositivos e eventos IO-Link do TBEN-L, as missões da bancada CFW500, os exercícios da SSW-05 com respostas, o manual da SSW-05 Plus e a ficha do pressostato.
- O assistente também **mexe nos simuladores**: "inicie o CFW500", "abra a tela do servo", "pare todos", "qual o IP de cada simulador?", "o que está rodando?". **Restaurar original** só acontece depois que o aluno confirma. Se faltar instalar dependências, ele oferece o botão.
- Respostas com passo a passo viram uma lista para ir marcando. As imagens dos guias aparecem na conversa e ampliam com um clique. Cada resposta mostra de onde veio, e um clique na fonte abre o trecho completo. Com um simulador selecionado em Dispositivos, as sugestões e as perguntas como "como conecto este simulador no CODESYS?" já se referem a ele.
- Funciona **sem internet e sem chave**: entende os pedidos diretos e mostra o trecho certo da base. Se quiser respostas escritas com as palavras dele, ligue uma IA na engrenagem do painel: Claude, Gemini, ChatGPT ou Ollama no próprio PC. A IA consulta a mesma base, e a chave fica só neste PC (`hub-assistente.json`, que nunca vai no pacote nem nas atualizações). Sem internet, ele volta sozinho para a base local.

## 1.39.1
- **Sensor ultrassônico VEGA (1.3.0.3)**: correção na aba CLP. O IP digitado voltava sozinho para 192.168.100.10 menos de 1 segundo depois de sair do campo, e o Conectar acabava enviando o IP antigo. Agora o que o aluno digita fica até ele clicar em Conectar. **Enter** no campo também conecta. Quando o simulador recusa o pedido (IP inválido ou já usado por outra sessão), a tarja mostra o motivo, em vez do estado da conexão anterior.

## 1.39.0
- Simulador novo: **Bancada de sensores industriais** (1.7.0.1). Uma linha com esteira e quatro estações (chegada, contagem, produto transparente e seleção) para trabalhar com sensores **fotoelétricos** (barreira, retrorreflexivo, difuso e com supressão de fundo), de **fibra óptica**, **indutivos** e **capacitivos**, em PNP e NPN. O aluno liga os fios com ajuda passo a passo, mede com o multímetro, ajusta cada sensor, vê o princípio de funcionamento em 3D e programa um CLP virtual num editor Ladder, com missões para cumprir. Não usa rede: tudo acontece na tela.
- Ícone novo no cartão, com os quatro tipos de sensor em ação. Tela na porta 3360.

## 1.38.2
- **Bancada didática Soft-Starter SSW05 (3.3.1.1)**: o motor da bancada agora é o modelo 3D do motor de indução do kit, com carcaça aletada, caixa de ligação e ventilador. Ele gira na velocidade real, com rastro de movimento (dá para acompanhar a rampa da soft-starter). Botão novo **Motor por dentro**: carcaça transparente e estator em corte, com o rotor de gaiola girando. No painel 2D, o motor visto de frente com a placa de identificação. Os exercícios e os dados elétricos não mudaram. Guia com prints novos.

## 1.38.1
- **Sensor de temperatura PT100 TR66 (1.3.1.1)**: o instrumento já abre em 3D, com o cabo do laço inteiro e o botão **Centralizar**; os nomes ficam com tamanho fixo e não se encavalam. No modo **Manual**, um aviso diz em que passo a partida do forno está e o que falta. Ao escolher o modo, o painel da direita reaparece se estiver oculto. A temperatura do cabeçote parte da temperatura ambiente ao reiniciar. Guia com os prints refeitos.

## 1.38.0
- **Sensor de temperatura PT100 TR66 (1.3.0.1)**: nome do cartão com "PT100" em maiúsculas. O instrumento ganhou um modelo em **3D** que gira, com **corte** (furo do poço, inserto e Pt100 na ponta) e **vista explodida**. Novo **osciloscópio do laço**: cada pergunta e resposta HART somadas ao 4–20 mA, byte a byte e bit a bit, com a tradução dos dados. Botões **Instrumento** e **Painéis** escondem as colunas laterais. A aba Modbus mostra os endereços em três notações (protocolo, 40001/30001 e CODESYS). Guia atualizado, com prints novos.

## 1.37.1
- O cartão do sensor de temperatura passa a se chamar **Sensor de temperatura Pt100 TR66** (simulador 1.1.0.2), para o aluno achar pelo nome do elemento sensor.

## 1.37.0
- Simulador novo: **Sensor de temperatura TR66** (1.1.0.1). Termômetro Pt100 Omnigrad S TR66, com poço de barra usinada, na saída de um forno de carga de petróleo, em 3D e em desenho em escala. O transmissor do cabeçote entrega 4–20 mA e é configurado por um comunicador HART. O CLP (servidor Modbus TCP) faz a escala, trata a falha do transmissor, parte o forno com intertravamento e controla a temperatura. Três modos: Manual, CLP real e Ajuste rápido (CLP virtual). Falhas para diagnosticar: ruptura, curto, laço aberto, borne ruim, deriva e inserto mal encostado.
- O cartão traz o guia com prints e três arquivos para o CODESYS: `GVL_TR66.st`, `PRG_Modbus_IO.st` e `PRG_Forno.st` (solução de referência).
- Tela na porta 3410. O CLP virtual do Ajuste rápido fica em 127.0.0.200, porta 502, só neste PC.

## 1.36.0
- **Robô colaborativo UR5e (1.4.2.1)**: cabos e mangueiras da mesa com montagem realista. Ficam apoiados no tampo, presos com abraçadeiras e entram em passa-cabos, sem pontas soltas nem flutuando: sensores, motor das esteiras, câmera do Sistema de Visão, mangueiras da cola, do alimentador e da morsa, e cabo da torre luminosa. Prints do guia refeitos.

## 1.35.0
- **Robô colaborativo UR5e (1.4.1.1)**: o centro de usinagem (processo 3) ficou mais alto, para o braço entrar pela porta sem atravessar a moldura. Agora o braço inteiro é conferido contra a moldura e o teto da máquina: entrar com o punho alto demais dá parada protetiva. Botão **🏷 Ocultar rótulos** (tecla R) na vista 3D, para esconder e mostrar os nomes dos pontos e dos equipamentos. Guia com três prints novos.

## 1.34.0
- **Robô colaborativo UR5e (1.4.0.1)**: agora dá para escolher **quem comanda a célula**. Além da fiação no robô (DI/DO), as esteiras, a máquina, o Sistema de Visão e os sensores podem ir para o **CLP**, por um servidor Modbus TCP só da célula. O CLP passa a conversar com dois equipamentos, a célula e o robô, como numa linha de verdade. Página nova **Mapa Modbus da célula**, com valores ao vivo, endereços e nomes que podem ser trocados e mapa em CSV. As soluções dos cinco processos e o Ajuste rápido funcionam nos dois modos.
- IP novo na rede virtual: **192.168.100.27**, para o Modbus da célula do UR5e, **na porta 502** (clique em *Configurar a rede* depois de atualizar). Sem esse IP, a célula responde na porta 503 do IP do robô, e o HUB avisa no registro do simulador.
- HUB: um simulador pode pedir mais de um IP na rede virtual (campo `rede.ipsAdicionais` da ficha). A aba Rede lista e cria todos.
- **Célula robótica 3D guiada por Sistema de Visão (1.3.2)**: botão **–** em cada quadro sobre o 3D (imagem da câmera, botões do operador e indicadores) e botão **»** no painel, para ocultar e deixar o 3D livre. O **+** mostra de novo, e o navegador lembra a escolha.

## 1.33.0
- **Robô colaborativo UR5e (1.3.0.1)**: cena 3D nova. Cada processo virou uma mini linha, com a máquina anterior, as esteiras e a máquina seguinte; o Pick & Place fica num laboratório de escola técnica e os outros quatro num galpão de fábrica. Célula aberta, sem gradil, protegida por scanner de segurança a laser. Mesa de perfil de alumínio, painel elétrico com IHM, mais câmeras (Operador, Fábrica), triedro do TCP e opção de qualidade alta, que desliga sozinha em computador lento.
- EtherNet/IP ampliado: EDS com **cada dado nomeado** (`UR5e_sim_nomes.eds`, sem vetor nem conta de byte no CODESYS), variáveis e programa de exemplo em texto estruturado, UDTs para o Studio 5000, tela de **diagnóstico** (conexões, RPI medido, dados byte a byte) e guia passo a passo. Todos os arquivos estão em *Arquivos para o CLP*, no cartão.
- Guia do HUB refeito para esta versão, com 16 imagens da tela nova.

## 1.32.0
- Novo: **Robô colaborativo UR5e** (1.2.2.1). Cobot Universal Robots com Teach Pendant no estilo PolyScope 5 e célula 3D com o modelo do robô. O aluno liga o robô (LIGAR e INICIAR), ensina pontos, monta o programa em árvore (MoverJ, MoverL, Esperar, Definir, Laço, Se, Script) e configura a comunicação como no real. Cinco processos industriais para praticar, cada um com roteiro, placar de missão e solução de exemplo: pick & place, paletização, alimentação de máquina CNC, seleção com Sistema de Visão e aplicação de cola. Com o CLP: servidor Modbus TCP com o mapa da UR, cliente Modbus e adapter EtherNet/IP (Assemblies 100 e 112, com arquivo EDS). Dois usos: o treinamento real ou o botão Ajuste rápido, que deixa tudo rodando com um CLP virtual.
- IP novo na rede virtual: **192.168.100.26** (clique em *Configurar a rede* depois de atualizar). Tela na porta 3010, Modbus TCP na 502. Ajustes do HUB: IP e porta do Modbus vindos do HUB, tela em todas as placas, dados do usuário na pasta data, "Restaurar original", nome e cartão desenhado, guia novo com 15 imagens da tela, INICIAR_SIMULADOR.bat e INSTALAR.bat. Correção: com o robô num IP próprio, o CLP virtual do Ajuste rápido passa a sair por esse mesmo IP (sem isso podia não receber os dados do robô).

## 1.31.0
- Scanner de segurança Keyence SZ-V (1.4.3): botão **🚶 Andar**, para caminhar pela célula em primeira pessoa (W A S D ou setas, mouse para olhar, botões na tela de toque), sem atravessar cerca, mesa, esteira e demais objetos. Dois modos: **Só câmera** (passeio, nada percebe você) e **Sou uma pessoa**, em que as pernas entram no plano do laser e aparecem no display, no Configurator e na rede. Quem para o robô é o SZ-V, pela zona configurada: entrar na zona de proteção desliga as OSSD e o robô fica sem potência; na zona de aviso ele continua com alerta; sem zona calculada, a pessoa chega à mesa e o robô não para. O corpo vem da malha-base do MakeHuman, em domínio público (CC0), vestido com colete, capacete, óculos e botas. Guia com a seção "Andar pela célula" e um teste automático novo (`teste-pessoa.js`).

## 1.30.0
- **Sistema de visão CV-X480 (1.2.0.1)** passa a trabalhar com a célula robótica: a câmera vê a placa que está na esteira da célula (posição, ângulo, defeito e iluminação), também nos programas criados pelo aluno, e ganha o programa pronto **048 CELULA_ROBO**, que mede X, Y e ângulo para guiar o robô. O Painel mostra "Ligado à célula robótica 3D". O EtherNet/IP com o CLP não mudou.
- **Célula robótica 3D guiada por Sistema de Visão (1.3.0)**: botão **⚡ Demonstração pronta**, que em um clique põe o CLP virtual no comando, carrega o 048 no CV-X480 em Run, reinicia a célula e liga. O guia passa a ter dois caminhos: a demonstração pronta e o treinamento com o CLP real (Modbus TCP com a célula, EtherNet/IP com a câmera).

## 1.29.0
- A célula robótica passa a se chamar **Célula robótica 3D guiada por Sistema de Visão** (1.2.1.1): no cartão, no topo da tela, na aba do navegador e no guia. O CV-X480 continua no seu próprio cartão, para o trabalho só com o Sistema de Visão.

## 1.28.0
- Novo: **Célula robótica 3D guiada por visão** (1.2.1). Célula de fim de linha de placas eletrônicas: as placas chegam pela esteira fora de posição, o CLP dispara o CV-X480 por EtherNet/IP, lê OK/NG, X, Y e ângulo, e manda a correção ao robô por Modbus TCP. Placa torta no berço, ventosa que não pega e NG na bandeja aparecem na cena. Três modos: Demonstração (CLP virtual), CLP real e Manual. A tela do CV-X480 abre em janela, lado a lado ou em tela cheia. Tela na porta 3062; a célula é cliente Modbus TCP e não ocupa IP.
- A câmera da célula precisa do Keyence CV-X480 1.2.0 ou mais novo (programa 048). Com o CV-X480 1.1.0.1 deste HUB, a célula avisa "versão antiga" e o modo Demonstração usa uma visão interna.

## 1.27.0
- Scanner de segurança Keyence SZ-V (1.3.2): a peça da célula foi redimensionada pela garra do robô. As quatro ventosas agora assentam inteiras na face de cima (260 x 200 mm), o ressalto central cabe entre elas, e a garra encosta na peça sem atravessá-la. A mesa de apoio, o gabarito e as peças da caixa acompanharam a medida nova. A garra ficou com acabamento de alumínio fosco. O comportamento do scanner e da célula não mudou.

## 1.26.0
- Scanner de segurança Keyence SZ-V (1.3.1): o robô da célula fica com cara de robô instalado. A pintura ganha volume nos cantos e rebaixos de cada peça, as ventosas da garra passam a ser de borracha preta, e o robô recebe conduíte corrugado no braço e no antebraço, cabos de potência (laranja) e de encoder (verde) nos servomotores, caixa de distribuição, mangueira de vácuo até a garra, parafusos da base, placa de identificação e etiquetas dos eixos. Sem marca de fabricante: a identificação é só "R-01". O comportamento do scanner e da célula não mudou.

## 1.25.0
- Novo: **Bancada didática Soft-Starter SSW05** (3.2.0.1). O kit didático da sala de aula com a soft-starter WEG SSW-05 Plus de 3 A: o aluno liga os cabos de borne a borne (painel 2D ou 3D), ajusta os trimpots e os dip-switches, energiza a bancada e vê o motor partir. Rede de 380 ou 220 V, motor de 6 pontas em estrela ou triângulo, botoeiras, seletoras, sinaleiros, relés KA1 a KA6, emergência e contator KM1. Oito exercícios com verificação automática, diagrama interativo, multímetro (tensão, resistência, corrente em série e alicate), gráfico da partida ao vivo e as proteções e falhas da SSW-05. Funciona com mouse ou tela de toque; cada navegador tem a sua bancada, e há um painel do instrutor. Não usa CLP nem rede.
- Tela na porta 3400 (fora do HUB o simulador usava a 3001, que é da Keyence CV-X400); o mapa de portas do CONTRATO.md foi atualizado. Ajustes do HUB: nome no cartão, no topo da tela e na aba do navegador, cartão desenhado no estilo dos outros, guia novo com imagens da tela, "Restaurar original" e os arquivos INICIAR_SIMULADOR.bat, INSTALAR.bat e TESTAR.bat.

## 1.24.0
- Scanner de segurança Keyence SZ-V (1.3.0): o robô da célula passa a ser o **modelo CAD fornecido** (montagem SolidWorks em STEP), convertido para malha e articulado pelos eixos das juntas do próprio modelo: base, torre com o motor do eixo 1, braço, cotovelo com os motores, antebraço, punho e garra de vácuo. A cinemática usa as medidas reais do modelo (escala 1,15) e a garra pega a peça pelo centro das ventosas. O conversor fica em tools/converter-robo.py e as medidas em public/modelos/LEIAME.md. Saem o robô desenhado por código e a mangueira calculada; ficam o pedestal, o protetor de cabos e a unidade de ar.

## 1.23.0
- Scanner de segurança Keyence SZ-V (1.2.0):
  - **Os objetos não se atravessam mais.** O carrinho e o corpo de prova param na coluna de comando, na coluna de aço, no palete, na frente da célula (mesa, cerca e SZ-V), nas paredes e um no outro, e deslizam ao longo do obstáculo. A mesma regra vale no servidor e no arrasto do 3D (novo core/szv-colisao.js; teste tools/teste-colisao.js).
  - **Robô com acabamento industrial** (desenho próprio, sem marca): motores aletados nos eixos 1, 2 e 3 com tampa de encoder, flanges aparafusados nas juntas, flange do antebraço, etiqueta de perigo e plaqueta de identificação no braço, anel de sinalização no pedestal e chicote de cabos na base.
  - **Célula:** protetor de cabos no piso, do controlador até o robô, e unidade de preparação de ar na cerca, com mangueira até a base do robô.

## 1.22.7
- Scanner de segurança Keyence SZ-V (1.1.7): o "Pré-configurar" não dá mais partida na célula. Ele só grava a configuração no SZ-V, como uma transferência aprovada; o scanner fica em Interlock / Reset Ready, com a lâmpada do RESET acesa, e a partida é do operador (RESET e depois PARTIDA), como no equipamento real. Antes, um operador virtual apertava os dois botões e o robô começava a rodar sozinho.

## 1.22.6
- Scanner de segurança Keyence SZ-V (1.1.6): as zonas desenhadas no piso do 3D agora acompanham a configuração transferida. Antes, depois de transferir zonas novas pelo Configurator (ou de usar "Pré-configurar" e "Zerar tudo"), o piso continuava mostrando as zonas antigas até recarregar a página; o scanner já detectava pelas zonas novas, só o desenho ficava para trás.

## 1.22.5
- Scanner de segurança Keyence SZ-V (1.1.5): comportamento igual ao do equipamento real depois de uma invasão.
  - O "Pré-configurar" não liga mais o Operador automático: o robô parte uma vez e, a cada invasão, só volta com RESET e PARTIDA (interlock manual), esteja a pessoa na zona de aviso ou fora de tudo.
  - O Operador automático continua na aba Célula, desligado e marcado como "só demonstração; o SZ-V real não faz isso". Quem tinha a opção ligada pelas versões 1.1.2 a 1.1.4 volta a começar com ela desligada.
  - Corrigido: clicar em "Pré-configurar" com o scanner já em operação deixava o robô parado (o operador virtual dava a PARTIDA antes de a configuração nova entrar).

## 1.22.4
- Scanner de segurança Keyence SZ-V (1.1.4), desenho 3D do robô:
  - Mangueira do braço: aparecia como lascas finas porque o traçado atravessava a carcaça do braço. Agora corre por fora da face do braço, contorna o cotovelo e chega ao antebraço sem entrar em nenhuma peça (conferido em todo o ciclo); tubo mais redondo e luvas arredondadas nas pontas dos eletrodutos.
  - Punho: peça de transição no fim do antebraço e garfo com a ponta arredondada e tampa do mancal (antes, duas chapas retas soltas). Eletroduto do antebraço encostado no tubo, com ponta arredondada, e fora do cilindro do cotovelo.

## 1.22.3
- Scanner de segurança Keyence SZ-V (1.1.3): o editor de zonas do Configurator agora deixa aumentar e diminuir a área pelos pontos.
  - **Point selection** (a seta): arraste um ponto azul para mover a quina, com pré-visualização tracejada. Antes a ferramenta não fazia nada.
  - **Add points** (estava desabilitada): clique no contorno e arraste para criar uma quina nova.
  - **Delete** apaga o ponto selecionado e liga os vizinhos em linha reta; **Undo** desfaz.
  - Só o trecho entre os pontos vizinhos é recalculado; o resto da zona fica como estava, e a área configurável continua respeitada.
  - O editor não mostra mais ponto falso no meio de uma reta perto do scanner. Teste novo: tools/teste-zona.js.

## 1.22.2
- Scanner de segurança Keyence SZ-V (1.1.2):
  - Depois de uma invasão não é mais preciso clicar em "Pré-configurar" de novo. Os botões RESET, PARTIDA e PARADA (na tela e no 3D) seguram qualquer clique por 250 ms, como um dedo: o SZ-V exige RESET de pelo menos 100 ms e um clique rápido de mouse (60 a 120 ms) era ignorado.
  - Novo **Operador automático** (aba Célula): depois de uma invasão, quando a zona fica livre por 1,5 s, dá o RESET e a PARTIDA sozinho. O "Pré-configurar" já deixa ligado; "Zerar tudo" desliga. Não religa depois de PARADA nem de EMERGÊNCIA, e só vale no modo sem comunicação.

## 1.22.1
- Scanner de segurança Keyence SZ-V (1.1.1): o robô não treme mais. A tela recebe o estado 10 vezes por segundo e desenhava o robô direto nesses valores (parado em até 5 de cada 6 quadros e depois um salto); agora o 3D avança o ciclo a cada quadro pela velocidade real e só corrige aos poucos. Desenho 3D mais leve: sombras recalculadas 15 vezes por segundo, display enviado à placa de vídeo no máximo 10 vezes por segundo, resolução limitada a 1,5x em telas de alta densidade e cursor de mão testando só as teclas e os botões.

## 1.22.0
- Scanner de segurança Keyence SZ-V (1.1.0):
  - **⚡ Pré-configurar** (no topo): grava a configuração de exemplo do guia (PNP, interlock Manual/Manual, EDM, 160 ms, zonas A, EtherNet/IP no IP do HUB), dá o RESET e a PARTIDA, e o robô começa a trabalhar. Funciona até durante a partida de 8 s do scanner.
  - **↺ Zerar tudo** (no topo): volta ao estado de fábrica (WAITING FOR CONFIGURATION, senha 1111, históricos vazios, célula parada, CLP de teste desligado).
  - Botão **«** para ocultar o painel da esquerda; **» Painel** traz de volta (a tela lembra a escolha).
  - As **teclas do SZ-V em 3D funcionam como no aparelho**: vista nova **Display** (ou clique no SZ-V) mostra o aparelho de frente; as 4 teclas e o BACK fazem o mesmo que as teclas da aba SZ-V.
  - Topo da tela numa linha só, também em telas menores. Teste novo dos botões rápidos (tools/teste-rapido.js).

## 1.21.0
- Novo: **Scanner de segurança Keyence SZ-V** (1.0.0). Scanner laser SZ-V32N protegendo uma célula de robô: display e SZ-V Configurator fiéis ao manual, zonas de proteção e aviso, interlock, EDM, bancos e erros. Funciona sem rede (OSSD por fios) ou com o CLP: adapter EtherNet/IP com o EDS oficial (de fábrica ele fala o protocolo UDP da Keyence; o EtherNet/IP liga depois de configurado pelo Configurator, como no equipamento real) e as E/S da célula em Modbus TCP (porta 502). IP 192.168.100.24, tela na porta 3240; traz o programa do CLP (GVL_SZV e PRG_Celula) e o guia.

## 1.20.3
- Sistema de visão CV‑X480 (modo avançado) atualizado para a 1.1.0 (1.1.0.1 no HUB): estatística da inspeção (com "limpar"), utilidades, monitor EtherNet/IP em lista, edição de região e guia com imagens novas. Ajustes do HUB mantidos: nome do cartão, tipo "Ferramentas de imagem", ordem logo depois da básica, desenho do cartão feito a partir do catálogo e "(modo avançado)" no topo da tela e no guia. Porta 3061 e IP 192.168.100.25 sem mudança.

## 1.20.2
- Processo com visão 3D (1.1.1): corrigido o punho do robô, que aparecia solto (o antebraço terminava antes da carcaça do punho). Agora o antebraço chega a um garfo que abraça o eixo do punho, como nos robôs reais. As ventosas da garra viraram ventosas de fole fechadas (antes apareciam com as bordas "rasgadas").

## 1.20.1
- Cartões novos para as duas Keyence, desenhados a partir do catálogo da Série CV-X: controlador vertical com dissipador lateral, plaqueta KEYENCE, faixa vermelha, bornes e portas de câmera. Modo básico (CV-X400, 1.0.4): o controlador com a câmera iluminando a peça e o mouse. Modo avançado (CV-X480, 1.0.0.2): o controlador com os módulos de expansão (câmera e iluminação), o monitor com a inspeção, a câmera de alta resolução e o mouse.

## 1.20.0
- Novo: **Sistema de visão Keyence CV‑X480 (modo avançado)**, 1.0.0.1. Controlador com as telas do manual (modos Setup e Run, catálogo de ferramentas, edição de regiões, saída EtherNet/IP em área de bits e de bytes) e ferramentas que processam a imagem de verdade (Área, Blob, Pattern Search, ShapeTrax2, bordas, cor, intensidade, OCR, ajuste de posição), em peças geradas ou fotos carregadas. Adapter EtherNet/IP no IP 192.168.100.25, tela na porta 3061; usa o mesmo EDS da Keyence atual.
- A Keyence existente passa a se chamar **Sistema de visão CV‑X400 (modo básico)** (1.0.3); nada mais mudou nela. No cartão, a marca Keyence aparece na linha do fabricante; no topo da tela e no guia, o nome completo.

## 1.19.0
- Processo com visão 3D (1.1.0) com o 3D repaginado, no visual de uma fábrica de verdade: galpão claro com piso epóxi e faixas de corredor; esteira com perfis de alumínio, correia que dá a volta nos tambores, mancais e pés niveladores; motorredutor WEG com aletas e ventoinha girando; robô industrial de 6 eixos com garra de 3 ventosas; câmera numa coluna em balanço com iluminação em anel; painel elétrico com o monitor da inspeção na porta e o sinaleiro no topo; fotocélulas com refletor; cilindro pneumático ISO com válvula e mangueiras; caixas plásticas industriais. Só a aparência mudou: sinais, endereços Modbus, lógica e física são os mesmos. O cartão ganhou um desenho próprio.

## 1.18.5
- Bancada didática WEG CFW500 atualizada para a 1.11.4 (1.11.4.1 no HUB): ajustes na tela, no estilo e no guia. Porta da tela mantida na 3053. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.18.4
- Bancada didática WEG CFW500 atualizada para a 1.11.3 (1.11.3.1 no HUB): ajustes na tela, no 3D e no guia. Porta da tela mantida na 3053. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.18.3
- Bancada didática WEG CFW500 atualizada para a 1.11.1 (1.11.1.1 no HUB): motor em 3D a partir do modelo CAD, "Motor por dentro" e "Campo girante", montagem e parametrização automáticas em cada missão, guia com imagens novas. Porta da tela mantida na 3053. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.18.2
- Varredura de portas: nenhuma porta de tela repetida, nenhuma na faixa reservada do HUB (3100–3299) nem nas portas do CODESYS. Corrigida a sobreposição dos endereços dos CLPs de teste: o CLP virtual do Sistema de Incêndio (2.0.3.5) passa a usar 127.0.0.100 a .149 e o CLP de demonstração do sensor VEGA (1.3.0.2) 127.0.0.150 a .199, sempre na porta 502 (antes, 127.0.0.70–99 e 127.0.0.80–99 se cruzavam). Cada bloco comporta 50 sessões. O mapa de portas do CONTRATO.md foi atualizado.

## 1.18.1
- Bancada didática WEG CFW500 atualizada para a 1.6.3 (1.6.3.1 no HUB). A tela passa a usar a porta 3053, sem conflito com nenhum outro simulador; o mapa de portas do CONTRATO.md foi atualizado. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.18.0
- Bancada didática WEG CFW500 atualizada para a 1.5.1 (1.5.1.1 no HUB). A tela passa a usar a porta 3052, sem conflito com nenhum outro simulador; o mapa de portas do CONTRATO.md foi atualizado. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".
- Sensor ultrassônico VEGA atualizado para a 1.3.0 (1.3.0.1 no HUB); cada aba entra numa sessão sozinha. Ajustes do HUB reaplicados: nome "Sensor ultrassônico VEGA" e fabricante "Didático · VEGASON 61"; IP padrão do CLP 192.168.100.10 (o CODESYS na rede virtual); CLP de demonstração sempre na porta 502, num endereço próprio por sessão (127.0.0.80, .81…).

## 1.17.6
- Keyence (1.0.2): o nome passa a ser "Sistema de visão Keyence CV-X400" no cartão, no topo da tela, na aba do navegador e no guia. A linha de tipo do cartão fica "Controlador e câmeras", para não repetir.

## 1.17.5
- CFW500 (1.0.16): o nome passa a ser "CFW500 em rede EtherNet/IP" no cartão, no topo da tela, na aba do navegador e no guia, para não confundir com a Bancada didática WEG CFW500. O subtítulo do topo fica "Inversor WEG · IHM Modbus · Esteira 3D".

## 1.17.4
- Bancada didática WEG CFW500 atualizada para a 1.3.1 (1.3.1.1 no HUB). A tela passa a usar a porta 3051 (antes 3350), sem conflito com nenhum outro simulador; o mapa de portas do CONTRATO.md foi atualizado. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.17.3
- Bancada didática WEG CFW500 atualizada para a 1.2.0 (1.2.0.1 no HUB): osciloscópio na aba Medições, contatora na bancada, missões novas e guia com imagens novas. O painel lateral agora se oculta pelo botão « da própria bancada (e volta pelo » Painel); o botão "Ocultar painel" que o HUB tinha posto no topo saiu, para não haver dois botões fazendo o mesmo. Ajuste do HUB mantido: o topo e a aba do navegador mostram "Bancada didática WEG CFW500".

## 1.17.2
- Sistema de Incêndio (2.0.3.4): o nome passa a ser só "Sistema de Incêndio", sem "Simulador", no topo da tela, na aba do navegador, nos guias, no diagrama elétrico, nas janelas e no atalho da área de trabalho.

## 1.17.1
- Modbus TCP sempre na porta 502. Os CLPs de teste e demonstração internos voltam para a 502, cada um num endereço só deste PC, para não disputarem a 502 entre si nem com o CODESYS (192.168.100.10): estação de bombeamento 127.0.0.50, IHM do SCA06 127.0.0.60, Sistema de Incêndio 127.0.0.70, .71… (um por sessão) e sensor VEGA 127.0.0.80, .81… (um por sessão). A tela de cada um mostra e preenche o endereço certo. Se o Windows recusar o endereço, o CLP de teste volta para 127.0.0.1 numa porta alternativa e avisa.

## 1.17.0
- Estação de bombeamento abre na primeira tentativa: a biblioteca OPC UA (milhares de arquivos) só é carregada quando o OPC UA é usado. Antes, ela era lida sempre ao iniciar, e no Windows, na primeira vez, o antivírus conferia cada arquivo e a tela demorava a responder.
- HUB: espera até 90 s a tela do simulador responder (antes 25 s) e avisa depois de 8 s que a primeira vez pode demorar; a tela abre sozinha quando fica pronta, sem precisar de uma segunda tentativa.
- Portas sem conflito (mapa completo no CONTRATO.md): SCA06 passa para a 3060 e o Sistema de Incêndio para a 3070 (os dois dividiam a 3000 com o Processo 3D); o TBEN-L usa a 8081 também fora do HUB (antes 8080, a do CFW500). Os servidores internos de teste não ocupam mais as portas do CODESYS: o CLP da IHM do SCA06 vai para 5502–5510, o CLP virtual do Sistema de Incêndio para 5030–5099 no HUB, o XP325 de demonstração da estação para 4841–4850, e o CLP de demonstração do sensor VEGA para 1520–1579 (a 1502 é da estação).
- Ao adicionar um simulador cuja porta de tela já é de outro, o HUB avisa.

## 1.16.2
- Bancada didática WEG CFW500 (1.0.2.3): botão "Ocultar painel" no topo da tela. As abas somem e a bancada 3D ocupa a tela toda (também em tela estreita, como tablet); "Mostrar painel" traz as abas de volta, e a tela lembra a escolha. O título do topo passa a mostrar o nome novo.

## 1.16.1
- Nomes dos cartões: "Bancada didática WEG CFW500" e "Sensor ultrassônico VEGA" (sem o LT-01, que continua como a tag do transmissor no processo). O fabricante do sensor passa a ser "Didático · VEGASON 61", numa linha só.

## 1.16.0
- Novo: **Bancada didática CFW500** (1.0.2.1). Bancada 3D para ligar e parametrizar o inversor WEG CFW500 como na prática: arrastar componentes, passar os fios borne a borne, medir com o multímetro e operar pela HMI. Partida por entrada digital (2 e 3 fios), sentido de giro, potenciômetro e 4–20 mA na AI1, multispeed, saídas a relé e a transistor, rampas, falhas e link DC. Não usa CLP nem rede; cada aluno tem a sua sessão.
- Novo: **Sensor ultrassônico de nível LT-01** (1.1.1.1), com dados do VEGASON 61. Tanque com transmissor ultrassônico em 3D (tempo de voo, zona morta, eco falso, temperatura, espuma, perda de eco); o CLP recebe o nível como entrada analógica de 15 bits por Modbus TCP e faz a escala e os alarmes. CLP de demonstração interno em 127.0.0.1. Ajuste do HUB: o IP padrão do CLP passa a ser 192.168.100.10 (o CODESYS na rede virtual).

## 1.15.3
- CFW500: botão "Padrão de fábrica" no topo da tela (antes ficava escondido nas abas). Além do P0204 = 5 (padrão WEG 60 Hz), ele agora zera a imagem térmica do motor (Ixt, P0037) e limpa os alarmes: o inversor deixa de ligar com A0046 (Carga Alta no Motor) depois de uma aula com sobrecarga. Só funciona com o motor parado, como o P0204 real. O botão "Restaurar padrão de fábrica" das abas faz o mesmo.

## 1.15.2
- Guia do CFW500: nova seção "Consulta rápida", no começo do guia, com todos os bits da Control Word (P0684) e da Status Word (P0680), valores prontos (parado = 22, gira horário = 23, gira anti-horário = 19, reset = 150), o que o inversor responde em cada situação (medido no simulador), a escala de 13 bits da velocidade e a ordem das palavras na conexão EtherNet/IP.

## 1.15.1
- Estação de bombeamento: o cartão passa a mostrar "Didático · WEG CFW500".

## 1.15.0
- Sistema de Incêndio + Soft SSW-05 atualizado para a versão 2.0.3, com a soft-starter SSW-05 Plus atualizada. Ajustes do HUB mantidos: a tela abre na porta escolhida pelo HUB, o CLP virtual de teste escuta só neste PC e "Restaurar original" limpa todas as telas.
- Estação de bombeamento: o cartão e as telas passam a se chamar só "Estação de bombeamento" (TQ-01 continua como a tag do tanque no processo).

## 1.14.1
- Estação de bombeamento TQ-01: o Modbus TCP é o caminho principal. A tela abre com o Modbus marcado e o IP do CODESYS (192.168.100.10) preenchido; quem tinha a versão antiga, que guardava uma conexão OPC UA, passa a abrir no Modbus. O cartão traz em "Arquivos para o CLP" a GVL, o programa e a tabela de tags Modbus, e a aula de Modbus TCP em "Aprender".

## 1.14.0
- Estação de bombeamento TQ-01 atualizada para a versão 0.12.1: processo enxuto para a aula de canal analógico, com uma entrada analógica (transmissor de nível LT-01, 4–20 mA, no EA0) e uma saída analógica (referência de velocidade do inversor CFW500 da bomba, 0–10 V, no SA0), em contagens de 15 bits. O CFW500 é o mesmo modelo do simulador do HUB e já vem parametrizado. Válvula manual HV-01 para o instrutor perturbar o consumo, laboratório de histerese e guia novo.
- Três jeitos de conectar o CLP: Modbus TCP, OPC UA ou OPC DA (MasterTool em simulação, depois do INSTALAR_OPCDA.bat). Os dois CLPs de demonstração (Modbus e OPC UA) rodam só neste PC e usam a próxima porta livre se a padrão estiver ocupada pelo CODESYS.
- Desenho novo do cartão: reservatório, bomba, tanque TQ-01 com o LT-01, válvula HV-01 e o CFW500.

## 1.13.0
- Servomotor SCA06: nova aba IHM, um painel touch de 7" com as telas Início, Velocidade, Torque, Posição absoluta e Pulso. Como numa máquina real, a IHM conversa com o CLP por Modbus TCP e o CLP comanda o servo pela EtherNet/IP. Habilitar geral, STOP, reset, escolha do modo, referências, PARTIR/PARAR, IR PARA O DESTINO e PULSO, com lâmpadas, mostradores e um mostrador circular da posição.
- Os quatro modos funcionam sem reconfigurar o drive: o CLP escreve o tipo, a velocidade/corrente e as voltas do movimento da Função Posicionador. Nova conexão no EDS: Exclusive Owner, IHM (8 entrada / 11 saida). Nova opção no assistente de comunicação: IHM (todos os modos).
- CLP de demonstração na aba IHM, para usar a IHM sem o CODESYS: ele roda o mesmo programa do guia.
- Guia do SCA06: Parte 9 nova, com a configuração do drive, a conexão de 8/11 palavras, o servidor Modbus no CODESYS, o mapa de tags e o programa PRG_IHM_Servo em texto estruturado, bloco a bloco, com testes e problemas comuns.

## 1.12.0
- Novo dispositivo: Estação de bombeamento TQ-01. Processo 3D com entradas e saídas analógicas para programar o Altus XP325: tanque com transmissor de nível 4–20 mA, válvula de controle FV-01, bomba centrífuga com inversor CFW500 comandado por 0–10 V, pressão, vazão e PT100, quadro de comando operável. É cliente OPC UA (o CLP é o servidor, porta 4840) e traz um XP325 de demonstração; se a 4840 estiver ocupada (por exemplo, pelo CODESYS), a demonstração usa a próxima porta livre. Guia completo no botão Guia.
- A verificação do contrato dos simuladores passa a ler também o arquivo principal do package.json (simuladores organizados em subpastas).

## 1.11.0
- Novo em todos os simuladores: botão "Restaurar original", no painel do cartão. Volta o simulador ao estado de quando foi instalado: apaga parâmetros, configurações, sessões, progresso das missões e preferências da tela, e devolve IP, porta, modo e endereço da VM ao padrão. Se estiver rodando, ele é parado e iniciado de novo. A versão do simulador não muda.

## 1.10.6
- Ordem dos cartões em Dispositivos: o Sistema de Incêndio + Soft SSW-05 fica por último. A ficha dos simuladores ganhou o campo opcional "ordem" (menor primeiro; sem o campo, a ordem alfabética continua).

## 1.10.5
- Cartão do Sistema de Incêndio + Soft SSW-05 no mesmo estilo dos outros: desenho da casa de bombas (bomba, motor, manômetro, registro e chama) com a soft-starter SSW-05 ligada ao motor, sobre fundo claro. Embaixo, "cliente, sem IP próprio", como no Processo 3D.

## 1.10.4
- Sistema de Incêndio + Soft SSW-05 atualizado para a versão 1.9.3: cada sessão (bancada) tem o seu próprio CLP virtual de teste; se a porta 502 estiver ocupada, o simulador escolhe sozinho a próxima livre e preenche IP e porta. O simulador também não deixa duas sessões conectarem no mesmo CLP.

## 1.10.3
- Sistema de Incêndio + Soft SSW-05 atualizado para a versão 1.9.2: na casa de bombas 3D, manômetro, PJ e PB ganharam um rótulo único ("Instrumentos") acima deles, que mostra a pressão e o estado dos pressostatos sem cobrir os instrumentos.

## 1.10.2
- Sistema de Incêndio atualizado para a versão 1.9.0 (novo nome: Simulador Sistema de Incêndio; SP02 é o exercício). Novidades: botão Enunciado com a Situação-Problema 02 (páginas, diagrama elétrico, ficha do pressostato e tabela de variáveis) e endereçamento do Altus XP325 (I00, I17…).
- Cartão novo: "Sistema de Incêndio + Soft SSW-05", com um ícone que junta a casa de bombas (chama, bomba, motor, manômetro e registro) e a soft-starter SSW-05 ligada ao motor.

## 1.10.1
- Sistema de incêndio SP02 atualizado para a versão 1.7.9: gráfico de pressão redesenhado e, no guia, o Passo 11 virou um roteiro de simulação de falhas (SSW-05, pressostatos e jockey), com como provocar, o que observar e como corrigir cada falha.

## 1.10.0
- Novo dispositivo: Sistema de incêndio SP02. Simula a casa de bombas de um sistema de prevenção e combate a incêndio, que mantém a rede pressurizada e responde sozinho a emergências: bomba jockey, principal e reserva, duas soft-starters WEG SSW-05 Plus, pressostatos KP, painel de operação, quadro elétrico e casa de bombas em 3D. É cliente Modbus TCP: conecta no CLP (CODESYS na SIM-HUB: 192.168.100.10, porta 502) e traz um CLP virtual de teste.
- Guia do SP02 no botão Guia, com uma parte "No HUB" (qual IP usar para cada CLP) e o passo a passo completo do simulador.

## 1.9.0
- Servomotor SCA06 segue o firmware V2.1X e funciona só por controle via rede. Velocidade e torque continuam pelas palavras fixas (P0202 = 6). A posição passa a ser pela Função Posicionador do drive (P0202 = 3): movimentos programados em parâmetros, habilitados, disparados e com destino escritos pelo CLP nas palavras 5 a 8, sem programar ladder.
- O aplicativo ladder didático DISCO_POS saiu (no drive real, o ladder é feito no WLP). Com P0202 = 4 o drive avisa que não há programa ladder gravado. Valores antigos dele em P1100…P1113 são descartados uma vez.
- Assistente de comunicação, painel Posição da aba Mestre, missões 12 a 16, EDS, README e guia (Parte 8 nova) atualizados para a Função Posicionador.

## 1.8.5
- Guia do Servomotor SCA06: nova seção "Parâmetros por modo de controle", com velocidade, torque e posição lado a lado (o valor de cada parâmetro em cada modo, o que o CLP manda em cada palavra e o tamanho da conexão).
- A configuração do modo velocidade (seção 1.3) traz a tabela completa, com o IP e o P0849.
- O controle por torque (Parte 7) ganhou o passo a passo completo: como funciona, parâmetros, variáveis, programa com proteção de velocidade, teste com o peso (ângulos esperados), segurança e problemas comuns.

## 1.8.4
- Guias do Inversor CFW500 e do Servomotor SCA06: nova seção "Lista de parâmetros da comunicação", com todos os parâmetros da EtherNet/IP num lugar só (acesso e estado, quem manda, endereço IP, palavras de troca, segurança, aplicar e padrão de fábrica; no SCA06, também o posicionamento), com o valor de fábrica, o valor para a rede e o que cada um faz.

## 1.8.3
- Guia do CFW500: a seção 1.4 (tags da IHM Modbus) explica as quatro áreas do Modbus, por que cada tag tem o seu tipo (REAL, UINT, BOOL), fator e casas decimais, o mapa dos registradores, o erro clássico do REAL que ocupa dois registradores e a ordem das palavras de 32 bits.

## 1.8.2
- Inversor CFW500, aba IHM Modbus: o mapa padrão das tags agora é o mesmo do guia (set point e velocidade em REAL, corrente no Input Register 2). Antes a corrente ficava no Input Register 1, em cima da velocidade, e aparecia como 0,0 A.
- A tabela de tags avisa quando duas tags usam o mesmo registrador, lembrando que um REAL ocupa dois registradores.

## 1.8.1
- Inversor CFW500: ler a corrente do motor pela rede ficou explícito. No assistente, a etapa 3 se chama "Ler a corrente do motor pela rede" e o resumo diz onde a corrente chega no CLP. No guia, a seção nova 3.4 ensina o passo a passo (P0820 = 3, 6 bytes no CODESYS, mapeamento, conversão para ampères e teste) e mostra outras grandezas que dá para ler do mesmo jeito.

## 1.8.0
- Remoto IO-Link TBEN-L agora fala EtherNet/IP direto no Windows, sem máquina virtual: inicie no modo "EtherNet/IP (Windows)" e o CODESYS conecta pela SIM-HUB (IP 192.168.100.23), como o CFW500 e o SCA06. Como o TBEN-L real, ele é multiprotocolo: o PROFINET continua disponível na máquina virtual Linux.
- TBEN-L: EDS novo em "Arquivos para o CLP", com cada campo das portas com o nome da variável do programa pronto (GVL_TBEN).
- TBEN-L: guia novo, com mapa de dados, configuração no CODESYS, I/O Mapping, programa pronto da célula de paletização, testes e diagnóstico IO-Link.

## 1.7.12
- Correção: a tela do Remoto IO-Link TBEN-L abria uma página em branco (o endereço da máquina virtual Linux). Agora abre a célula de paletização que roda no seu PC. O endereço da máquina virtual continua no botão "Abrir" da seção "Instância remota".

## 1.7.11
- Fechou a janela da tela de um simulador? Ele para sozinho alguns segundos depois, liberando o IP e as portas. Recarregar a página não para. Para deixar o simulador rodando só para o CLP, desmarque a nova opção "Parar o simulador ao fechar a tela dele", na tela Dispositivos.
- O botão "Abrir tela" abre o simulador numa janela própria, maximizada, como ao iniciar.

## 1.7.10
- A janela do HUB e as dos simuladores voltam a abrir na frente e maximizadas (na 1.7.9 podiam abrir minimizadas na barra de tarefas).

## 1.7.9
- As janelas do HUB e dos simuladores abrem no Google Chrome, se ele estiver instalado. Sem o Chrome, abrem no Edge, como antes.

## 1.7.8
- O botão "Sair" fecha a janela do HUB também depois de você navegar pelas abas (antes, a janela às vezes ficava aberta em "HUB encerrado").

## 1.7.7
- A janela do HUB e as telas dos simuladores voltam a abrir maximizadas.

## 1.7.6
- Assistente de comunicação com o CLP: os títulos ficaram legíveis no fundo escuro (no SCA06 apareciam em azul-escuro), e a escolha do modo no SCA06 ficou mais clara: "Como o CLP vai comandar o servomotor?", com exemplos e o que muda no drive e no CLP em cada modo.

## 1.7.5
- Ao clicar em "Sair", a janela do HUB fecha sozinha (antes, às vezes ficava aberta mostrando "HUB encerrado"). As janelas dos simuladores abertas pelo HUB também fecham.
- A janela do HUB passa a usar um perfil próprio do Edge, separado do seu navegador do dia a dia. Por isso, na primeira vez, a escolha de fundo claro ou escuro volta ao padrão.

## 1.7.4
- Servomotor SCA06, aba Mestre (CLP virtual): novo painel Posição, que aparece quando o drive está em modo posição. Tem botões Habilitar, Pulso, STOP, Reset e Zerar posição, ângulo em graus, velocidade e tipo de movimento, mostra a posição atual e o que vai pela rede em cada palavra.
- A 4ª palavra (modo de controle) ganhou uma explicação: posição e pulso são o modo posição do drive (P0202 = 4), comandado pelas palavras 5 a 8.

## 1.7.3
- Assistente de comunicação com o CLP (CFW500 e SCA06): agora dá para navegar livremente. Clique em qualquer etapa na trilha do topo para ir direto a ela, use "Pular" para seguir sem gravar, ou as setas do teclado. No SCA06, o primeiro item da trilha troca entre velocidade/torque e posição.

## 1.7.2
- Inversor CFW500: o quadro da aba Rede EtherNet/IP agora se chama "Endereço IP e configurações da rede EtherNet/IP" e mostra tudo o que define a comunicação: origem do IP, endereço, máscara, gateway, taxa, palavras de troca, tamanho da conexão no CLP, se o comando vem da rede, a ação se a comunicação cair e o estado (P0801). Ele avisa quando algo foi gravado mas ainda não aplicado com P0849 = 1.

## 1.7.1
- Inversor CFW500 e Servomotor SCA06: novo "Assistente de comunicação com o CLP" (botão no topo de cada simulador). Ele configura o equipamento para a rede EtherNet/IP em etapas, na ordem de campo (IP, quem manda, palavras de troca, segurança e aplicar), explicando cada parâmetro, e a HMI do equipamento mostra cada gravação. No fim, mostra o que configurar no CLP.
- O assistente substitui os botões automáticos anteriores. Os guias explicam o assistente e o caminho parâmetro por parâmetro, lado a lado.

## 1.7.0
- Servomotor SCA06: os três modos de controle pela rede, velocidade, torque e posição. Na posição, o CLP manda o ângulo de destino ou faz o disco andar um ângulo a cada pulso.
- SCA06: botões "Preparar: velocidade e torque pela rede" e "Preparar: posição pela rede", na aba Parâmetros.
- SCA06: EDS novo, com duas conexões para escolher no CODESYS (4 palavras para velocidade e torque, 8 palavras para posição).
- SCA06: 4 missões novas de posição pela rede, incluindo "cada pulso gira 45°".
- SCA06: guia com as partes de torque e de posição, passo a passo.
- SCA06: a tela do simulador sempre conversa com o drive que o CLP enxerga, mesmo em computadores mais lentos.
- Inversor CFW500: o guia ensina a configurar o endereço IP pelos parâmetros (P0810 a P0815 e P0849), como no inversor real, pelo botão, pela HMI ou pela aba Parâmetros. O botão "Preparar para o tutorial" também grava o IP.

## 1.6.3
- Inversor CFW500 e Servomotor SCA06 saem de fábrica e podem ser configurados para a rede de dois jeitos: parâmetro por parâmetro (pela HMI ou pela aba Parâmetros, como na vida real) ou com um botão que faz tudo de uma vez.
- CFW500: novo botão "Preparar para o tutorial (CODESYS)", na aba CLP virtual.
- SCA06: novos botões "Preparar para EtherNet/IP" e "Restaurar padrão de fábrica", na aba Parâmetros.
- Guias dos dois com o passo a passo de cada caminho, tecla por tecla.

## 1.6.2
- Ajustes internos de manutenção. Nada muda no uso do HUB.

## 1.6.1
- Guia novo do Inversor CFW500: tutorial completo IHM Modbus + CODESYS + EtherNet/IP, com os prints do projeto funcionando.
- Guia novo do Servomotor SCA06: tutorial completo CODESYS + EtherNet/IP, com mapa de dados, Ladder, ST, roteiro de teste, problemas comuns e controle por torque.
- Os guias dos simuladores agora mostram imagens.

## 1.6.0
- A janela preta do HUB não fica mais aberta: o HUB roda por trás e você vê só a tela dele.
- Ao fechar a janela do HUB, ele se encerra sozinho em 20 segundos (se houver simulador aberto, espera o simulador ser parado).
- Novo botão "Sair", no topo, para encerrar o HUB e os simuladores de uma vez.

## 1.5.10
- "Procurar atualização" agora sempre responde: mostra "Procurando…" durante a busca e, depois, "Você já está na versão mais recente" com o horário, a mensagem de atualização ou o motivo do erro.

## 1.5.9
- A janela do HUB agora se chama "HUB de Simuladores de Dispositivos de Automação Industrial".

## 1.5.8
- A busca por versões novas não usa mais respostas guardadas em cache, e o HUB confere de novo 3 minutos depois de abrir. A mensagem de atualização aparece sem precisar clicar em "Procurar atualização".

## 1.5.7
- O HUB procura versões novas com mais frequência: a cada 30 minutos (antes, 6 horas) e também quando você volta para a janela dele.

## 1.5.6
- Ajuste no texto da tela Dispositivos: "Escolha um equipamento, inicie e conecte com o seu CLP."

## 1.5.5
- Botão no topo, à direita, para escolher o fundo claro ou escuro. A escolha fica guardada; sem escolha, o HUB segue o tema do Windows.

## 1.5.4
- A tela "Bancada" agora se chama "Dispositivos", no menu, no título e nas aulas.

## 1.5.3
- O simulador do SCA06 agora se chama "Servomotor WEG SCA06" (antes "Servo motor"), no cartão da Bancada e na ficha.

## 1.5.2
- Servo SCA06: divisórias arrastáveis entre o drive, o painel do meio e a bancada 3D. Arraste para mudar a largura de cada painel; dois cliques voltam ao padrão. As larguras ficam guardadas.

## 1.5.1
- Servo SCA06: as abas do painel do meio (Mestre, SCA06, Parâmetros, Missões, Rede, Bancada) aparecem inteiras em qualquer tamanho de tela.
- Aulas: em telas estreitas, o índice das aulas não fica mais grudado no topo cobrindo o conteúdo.

## 1.5.0
- Duas versões a partir do mesmo código: a do usuário final (instalada pelo HUB-Simuladores.exe) mostra só o uso do HUB; a do desenvolvedor (pasta do projeto) tem a aba Desenvolvedor.
- Atualização com mensagem: quando há versão nova, o HUB mostra "Vamos atualizar o seu HUB" e o usuário clica em OK.
- Aba Desenvolvedor: aplicar o zip do Claude, versão e notas, publicar no GitHub e link para o usuário final.

## 1.4.1
- Publicação e atualização automática pelo GitHub: cada versão nova vira um release e os HUBs instalados se atualizam ao abrir.
- Para o usuário final, um único HUB-Simuladores.exe: dois cliques e ele se instala, cria os atalhos, prepara a rede e abre, sem configurar nada.
- Para o desenvolvedor, os assistentes CONFIGURAR-GITHUB.bat e PUBLICAR-VERSAO.bat e o GUIA-DO-DESENVOLVEDOR.md.
- A chave pública não é apagada quando um zip sem ela é aplicado à mão.

## 1.4.0
- O HUB se atualiza sozinho: ao abrir, procura a versão nova, confere a assinatura e instala.
- Painel "Atualização do HUB" em Adicionar e atualizar, com a opção de instalar sozinho ao abrir.
- Pacote portátil para Windows (HUB Simuladores.exe) gerado automaticamente a cada versão.

## 1.3.1
- CFW500 1.0.1: o valor em edição na IHM pisca sem sumir e fica parado enquanto você ajusta.

## 1.3.0
- Remoto IO-Link TBEN-L (PROFINET), com modo Demonstração e instância remota na VM Linux.
- Aulas de PROFINET e IO-Link, com exercício de decodificação do PQI.

## 1.2.0
- A tela do simulador abre sozinha ao iniciar.
- Desenhos dos equipamentos nos cartões.
