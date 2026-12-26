# Planta piloto de controle PID

Uma planta piloto didática para aprender **controle PID de verdade**: quatro malhas (vazão, pressão, nível e temperatura), com os equipamentos que já existem no HUB trabalhando juntos num processo só.

![Tela da planta piloto](guia/01-tela.jpg)

## 1. O que tem

| Tag | Equipamento | Função |
|---|---|---|
| TQ-01 | Reservatório de inox, 200 L | de onde a água sai e para onde volta |
| B-01 + SC-01 | Bomba centrífuga, motor de 1,5 kW e **inversor WEG CFW500** | velocidade variável (0 a 60 Hz), por **EtherNet/IP** |
| PT-01 | Transmissor de pressão **Smar LD301** | pressão no recalque, 0 a 4 bar |
| FIT-01 | Medidor de vazão eletromagnético | vazão, 0 a 25 L/min |
| FV-01 + FY-01 | Válvula de controle globo DN25 com posicionador **Smar FY301** | igual porcentagem, ar para abrir |
| TQ-02 | Tanque de acrílico Ø 300 × 800 mm | o nível que se controla |
| LT-01 | Sensor ultrassônico **VEGASON 61** | nível por cima, 0 a 80 cm |
| LT-02 | **Smar LD301** hidrostático | nível pelo fundo, 0 a 80 cm |
| LSH-01 / LSL-01 | Chaves de nível vibratórias | alto (70 cm) e baixo (8 cm) |
| HV-01 | Válvula manual na saída do tanque | é o "consumo": o distúrbio do nível |
| TQ-03 + TY-01 | Aquecedor de passagem de 12 kW com unidade de potência | aquece a água |
| TT-01 | **PT100 TR66** com transmissor **Smar TT301** | temperatura na saída do aquecedor, 0 a 100 °C |
| TSHH-01 / FSL-01 | Termostato de segurança (85 °C) e chave de fluxo | protegem o aquecedor |
| E-01 | Resfriador a ar | devolve a água fria ao reservatório |
| TT-02 | PT100 no reservatório | temperatura da água de entrada |

Todos os transmissores são de 4 a 20 mA. A coluna da direita mostra a medição e os miliampères de cada um.

## 2. Primeiros passos (5 minutos)

1. Abra o simulador pelo HUB. Na aba **Aula**, clique em **Ponto de partida**: a bomba liga em 85 %, a válvula fica em 58 % e a água circula.
2. Na aba **Malhas**, no **FIC-01**, clique em **AUTO** e mude o **SP** para 14 L/min.
3. Veja a resposta na **Tendência** (embaixo): verde é a PV, amarelo o SP, azul a saída.
4. Abra **Sintonia e desempenho** do FIC-01 e mude **Kc** e **Ti**. Repita o degrau e compare o sobressinal, o tempo de acomodação e o IAE.
5. Clique em **Sinótico** para ver o diagrama P&ID vivo, e em **Raio-X** para ver a água andando dentro dos tubos.

![Sinótico](guia/02-sinotico.jpg)

Teclas: **P** painéis · **S** sinótico · **T** tendência · **X** Raio-X · **E** etiquetas · **1 a 8** vistas.

Nível e temperatura são lentos de propósito, como numa planta real. Use **Tempo × 5, × 10 ou × 20** no topo para não ficar esperando.

## 3. As malhas e as estratégias

| Malha | Mede | Ação | Sintonia de partida |
|---|---|---|---|
| FIC-01 vazão | FIT-01 | reversa | Kc 0,6 · Ti 1,5 s |
| PIC-01 pressão | PT-01 | reversa | Kc 0,8 · Ti 0,6 s |
| LIC-01 nível | LT-01 ou LT-02 (você escolhe) | reversa | Kc 6 · Ti 120 s |
| TIC-01 temperatura | TT-01 | reversa | Kc 3 · Ti 30 s · Td 4 s |

A caixa **Estratégia de controle** decide quem comanda o quê:

| Nº | Estratégia | O que acontece |
|---|---|---|
| 1 | Vazão pela válvula | FIC-01 → FV-01, bomba em velocidade fixa |
| 2 | Vazão pelo inversor | FIC-01 → velocidade da bomba, válvula toda aberta (gasta menos energia) |
| 3 | Pressão constante | PIC-01 → inversor; a válvula vira o consumo |
| 4 | Nível pela válvula | LIC-01 → FV-01 direto |
| 5 | Nível em cascata | LIC-01 (mestre) pede vazão ao FIC-01 (escravo) |
| 6 | Nível em cascata + pressão | a cascata na válvula e o PIC-01 no inversor |

O TIC-01 comanda o aquecedor em todas elas.

Cada controlador tem **MAN / AUTO** (e **CAS** no escravo), SP, saída, **Kc, Ti, Td**, ação direta ou reversa, e mostra as parcelas P, I e D ao vivo. A troca de manual para automático é sem tranco, e a integral para de crescer quando a saída satura (anti-windup).

![Cascata de nível com distúrbio na bomba](guia/15-cascata.jpg)

## 4. Sintonia

Na aba **Sintonia** há dois ensaios, os mesmos que se fazem em campo.

### Ensaio em degrau (curva de reação)

1. Deixe a malha em **manual** e espere estabilizar.
2. Escolha o degrau (por exemplo 10 %) e clique em **Iniciar ensaio**.
3. O simulador registra a PV e tira o **ganho K**, a **constante de tempo τ** e o **tempo morto θ** pelo método dos dois pontos (28,3 % e 63,2 %).
4. A tabela mostra as sintonias de **Ziegler-Nichols, CHR, Cohen-Coon e IMC**. Clique em **Aplicar** e teste.

![Curva de reação da vazão](guia/03-curva-de-reacao.jpg)

### Ensaio do relé (malha fechada)

1. Deixe a malha em **automático**, perto do ponto de trabalho.
2. Clique em **Iniciar relé**. A saída passa a alternar e a PV oscila.
3. Da oscilação saem o **ganho crítico Ku** e o **período crítico Pu**, e as sintonias de Ziegler-Nichols e Tyreus-Luyben.

![Ensaio do relé](guia/04-rele.jpg)

Valores medidos neste simulador, para conferir os seus: vazão K ≈ 0,7 a 1,4 %/% (muda com a abertura, porque a válvula é de igual porcentagem), τ ≈ 1,4 s, θ ≈ 0,8 s; temperatura K ≈ 0,17, τ ≈ 32 s, θ ≈ 11 s a 10 L/min (o tempo morto cresce quando a vazão cai).

## 5. A planta em 3D

Clique numa peça para saber o que ela faz. As vistas ficam em cima do 3D.

A planta fica dentro de um **galpão industrial**: estrutura metálica com ponte rolante de 5 t, pipe rack com as utilidades nas cores da NBR 6493 (água verde, ar comprimido azul, incêndio vermelho, gás amarelo), central de ar comprimido, CCM, tanques de processo com plataforma, pátio de materiais, posto do operador e a sinalização de segurança (chuveiro e lava-olhos, extintores, hidrante, saída de emergência). Girando a câmera para fora, a parede ou o telhado que ficaria na frente some sozinho.

![O galpão visto do corredor de pedestres](guia/21-galpao.jpg)

![Central de ar comprimido, CCM e posto do operador](guia/22-utilidades.jpg)

![Bomba e motor](guia/05-bomba.jpg)

![Linha de recalque: pressão, filtro, vazão e válvula](guia/06-linha.jpg)

![Raio-X: a água dentro dos tubos e as resistências do aquecedor](guia/07-raio-x.jpg)

![Tanque de processo com o ultrassom em cima e o hidrostático embaixo](guia/08-tanque.jpg)

![Aquecedor e resfriador](guia/09-aquecedor.jpg)

![Painel com os indicadores e o inversor](guia/10-painel.jpg)

## 6. Aba Processo

![Aba Processo](guia/11-processo.jpg)

- **Bomba**: liga, desliga e velocidade em manual.
- **Válvula FV-01**: sinal em manual e o **ar de instrumentos** (sem ar, a válvula fecha).
- **HV-01**: a saída do tanque. Mexer nela é o distúrbio das malhas de nível.
- **Aquecedor**: a chave, a potência em manual, o **rearme** do termostato e o ventilador do resfriador.
- **Ruído dos sinais**: em 0 as curvas ficam limpas para estudar; na planta real ele sempre existe e limita o ganho e a ação derivativa.

Intertravamentos do aquecedor: só liga com a chave ligada, com vazão acima de 1,5 L/min (FSL-01) e com o termostato TSHH-01 armado. Se passar de 85 °C ele desarma e só rearma depois de esfriar.

## 7. Inversor CFW500

![Aba Inversor](guia/12-inversor.jpg)

A aba **Inversor** tem a HMI do CFW500, as leituras (frequência, corrente, torque, barramento CC) e a gravação de parâmetros. **Preparar para a rede** grava o que o comando pela rede precisa: P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4, P0228 = 5 e rampas de 1,0 s.

Com os controladores internos, o próprio simulador escreve a palavra de controle (P0684) e a referência (P0685) do inversor. Experimente trocar a rampa P0100 de 1,0 s para 10 s e veja a malha de pressão piorar: a rampa do inversor entra na dinâmica da malha.

## 8. Missões e falhas

![Aba Aula](guia/13-aula.jpg)

| Nº | Missão | O que o simulador confere |
|---|---|---|
| 1 | Curva de reação da vazão | ensaio em degrau concluído no FIC-01 |
| 2 | Vazão sintonizada | SP de 8 para 14 L/min, sobressinal < 10 %, acomodação < 20 s |
| 3 | Pressão constante | 1,2 bar pelo inversor; válvula entre 30 % e 80 %; ±0,10 bar por 30 s |
| 4 | Nível sem transbordar | de 20 para 50 cm sem passar de 53 cm; ±1 cm por 30 s |
| 5 | Cascata contra distúrbio | cascata em 40 cm; bomba de 85 % para 65 %; nível dentro de ±1,5 cm |
| 6 | Temperatura com tempo morto | de 30 para 45 °C, sobressinal < 2 °C; ±0,5 °C por 60 s |
| 7 | Método do relé | ensaio do relé e uma sintonia aplicada |
| 8 | Diagnóstico | acertar a falha surpresa |

Falhas para diagnóstico (o professor escolhe uma, ou sorteia uma **surpresa**):

| Nº | Falha | Pista |
|---|---|---|
| 1 | Válvula FV-01 agarrando | a vazão anda em degraus e a malha oscila em dente de serra |
| 2 | Falta de ar no posicionador | a saída vai a 100 % e a vazão fica em zero |
| 3 | Ruído no medidor de vazão | o FIT-01 treme e a válvula não para |
| 4 | Eco falso no LT-01 | o ultrassom trava num valor; o LT-02 continua mudando |
| 5 | PT100 do TT-01 aberto | a temperatura salta para o fim da escala (21,0 mA) |
| 6 | Tomada do PT-01 entupida | a pressão não muda quando a bomba muda |
| 7 | Uma resistência queimada | com 100 %, aquece menos do que antes |
| 8 | Rotor da bomba desgastado | menos pressão e vazão na mesma velocidade |
| 9 | Vazamento no TQ-02 | com a HV-01 fechada, o nível cai devagar |
| 10 | Zero do LT-02 deslocado | LT-01 e LT-02 discordam sempre do mesmo tanto |
| 11 | Filtro Y entupido | a vazão máxima caiu e a pressão subiu |

## 9. Com o CLP (CODESYS)

Sem CLP, os quatro controladores são do simulador. Com o CLP conectado, **o PID passa a ser o do seu programa**: o simulador só entrega as medições e obedece às saídas.

![Aba CLP](guia/14-clp.jpg)

Há duas redes ao mesmo tempo, como numa planta real:

- **Instrumentos por Modbus TCP.** O simulador é **cliente**; o CLP é o **servidor** (porta 502). O simulador não ocupa IP para isso.
- **Inversor por EtherNet/IP.** O CFW500 do simulador é um **adapter** no IP que o HUB reservou para ele (sugestão: 192.168.100.49).

### O simulador escreve no CLP (Holding Registers)

| Endereço | Variável | Conteúdo |
|---|---|---|
| 0 | FIT_01 | vazão, L/min × 100 |
| 1 | PT_01 | pressão, bar × 1000 |
| 2 | LT_01 | nível pelo ultrassom, cm × 10 |
| 3 | LT_02 | nível pelo hidrostático, cm × 10 |
| 4 | TT_01 | temperatura na saída do aquecedor, °C × 100 |
| 5 | TT_02 | temperatura do reservatório, °C × 100 |
| 6 | ZT_01 | posição da válvula, % × 100 |
| 7 | LSH_01 | 1 = nível alto |
| 8 | LSL_01 | 1 = nível baixo |
| 9 | FSL_01 | 1 = vazão baixa no aquecedor |
| 10 | TSHH_01 | 1 = termostato atuado |
| 11 | K2_AQUEC | 1 = contator do aquecedor fechado |
| 12 | SI_01 | frequência do inversor, Hz × 10 |
| 13 | II_01 | corrente do motor, A × 100 |

### O simulador lê do CLP (Input Registers)

| Endereço | Variável | Conteúdo |
|---|---|---|
| 0 | FY_01 | válvula FV-01, % × 100 |
| 1 | TY_01 | potência do aquecedor, % × 100 |
| 2 | SY_01 | referência analógica do inversor (AI1), % × 100: só se não usar EtherNet/IP |
| 3 | CMD_B01 | 1 = gira a bomba (DI1): só se não usar EtherNet/IP |

**Criar todos os endereços é opcional.** O que faltar no CLP fica em 0, a tela avisa quais faltam e a conexão continua.

### Passo a passo

1. No CODESYS, no adaptador Ethernet do CLP, adicione um **Modbus TCP Slave Device** com 14 Holding Registers e 4 Input Registers, porta 502.
2. Importe a lista de variáveis `GVL_SIM.st` (link na aba CLP) e confira os endereços %IW e %QW com o mapeamento do seu projeto.
3. Para o inversor: instale o **arquivo EDS** do CFW500 (link na aba CLP), adicione um **EtherNet/IP Scanner** e, embaixo dele, o CFW500 com o IP do simulador. Conexão **100/150**, com 2 palavras de saída (controle e referência) e 2 de entrada (estado e velocidade).
4. Use o programa exemplo `PRG_PID.st`: ele traz um bloco PID escrito à mão e as quatro malhas.
5. No simulador, aba **Inversor**, clique em **Preparar para a rede**.
6. Na aba **CLP**, informe o IP do CLP e clique em **Conectar ao CLP**.

Palavra de controle do inversor (P0684): bit 0 Gira, bit 1 Habilita geral, bit 2 sentido horário, bit 4 remoto, bit 7 reset. Para girar: 16#0017. Referência (P0685): 8192 = 60 Hz.

Se o CLP cair, a válvula fecha e o aquecedor desliga (posição segura).

## 10. Realidade virtual no celular

Precisa de um celular, um óculos tipo VR Box e o celular no **mesmo Wi-Fi** do computador.

![Janela da realidade virtual](guia/16-vr-janela.jpg)

1. Clique em **Realidade virtual** no topo.
2. Escolha como a pessoa vai comandar: **pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o **QR Code**.
4. O celular avisa que "a conexão não é particular". É esperado: toque em **Avançado** e **Continuar** (no iPhone: **Mostrar detalhes** e **visitar este site**).
5. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos.

![Tela de preparo no celular](guia/17-vr-celular.jpg)

![Dentro do óculos](guia/18-vr-oculos.jpg)

### Comandando por este PC

| Tecla | O que faz |
|---|---|
| ↑ ↓ | anda para a frente e para trás, para onde a pessoa olha |
| ← → | vira o corpo 30° |
| V | vira de costas (meia-volta) |
| Espaço | clica no que está sendo olhado |
| Enter | próximo ponto de observação |
| C | abre e fecha a mesa de comandos |

Com **Usar o teclado e o mouse**, o mouse vira só o corpo, em passos de 30°. O rosto continua mandando no olhar.

![Barra de comando na tela do PC](guia/20-vr-comando-pc.jpg)

### Mesa de comandos

A tecla **C** (ou o botão **Comandos** do menu do olhar, olhando para os pés) abre uma mesa na frente da pessoa. Ela tem três páginas:

| Página | O que dá para fazer |
|---|---|
| Malhas | SP, manual/automático e saída dos quatro controladores |
| Planta | ponto de partida, bomba, estratégia, HV-01, velocidade da bomba, válvula FV-01, aquecedor, rearme do termostato e tempo da planta |
| Inversor CFW500 | as teclas e o visor da HMI do inversor |

![Mesa de comandos dentro do óculos](guia/19-vr-mesa.jpg)

A mesa só funciona com a tela do simulador aberta neste PC: os comandos passam por ela.

### Pontos de observação

| Nº | Ponto |
|---|---|
| 1 | Visão geral da planta |
| 2 | Reservatório, bomba e motor |
| 3 | Pressão, vazão e válvula de controle |
| 4 | Tanque de processo e nível |
| 5 | Aquecedor, temperatura e resfriador |
| 6 | Painel: inversor e indicadores |
| 7 | Do alto |

O botão **Ver nesta tela o que o óculos vê** mostra para a turma, no projetor, o que o colega está vendo.

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir o Wi-Fi; escolher outro endereço na lista da janela; liberar as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos |
| A imagem não acompanha a cabeça | a página foi aberta por `http://`. Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Vejo duas imagens que não fecham | ajuste a distância entre as lentes do óculos |

## 11. O que é fiel e o que foi simplificado

- **De catálogo:** 4 a 20 mA e limites NAMUR dos transmissores Smar, ar para abrir do FY301, parâmetros, HMI e palavras de rede do CFW500, dados de placa do motor de 1,5 kW, flanges ASME classe 150.
- **Calculado:** leis de afinidade da bomba, válvula de igual porcentagem (R = 50), balanço de massa do tanque, balanço de energia do aquecedor, tempo morto pelo volume do tubo.
- **Valor de exemplo:** o tamanho dos tanques, a curva da bomba, o Kvs da válvula, a potência do aquecedor e os ruídos. É uma planta didática, não a cópia de um skid de catálogo. A lista completa está em `docs/fontes.md`.
- **Cenário:** o galpão e tudo que está fora da base azul da planta (ponte rolante, pipe rack, compressor, CCM, tanques TQ-101 e TQ-102, pátio) são ambientação. Não entram na simulação e não têm modelo de fabricante.
- **Não simulado:** comunicação HART dos transmissores (aqui eles só entregam o 4 a 20 mA), cavitação, golpe de aríete, perda de calor para o ambiente nos tubos.
- **Novos neste simulador, genéricos:** o medidor de vazão eletromagnético, as chaves de nível vibratórias, a chave de fluxo e a unidade de potência do aquecedor não copiam um modelo de fabricante.

## 12. Guardar e restaurar

O simulador guarda em `data/` as sintonias, a estratégia, as missões feitas e os parâmetros do inversor. **Restaurar original**, no HUB, apaga tudo e volta ao estado de fábrica.

## 13. Fora do HUB

1. Rode `INSTALAR.bat` uma vez (instala o Node.js se faltar e libera as portas 3490, 8490, 44818 e 2222 no firewall).
2. Rode `INICIAR_SIMULADOR.bat`.
3. Abra `http://localhost:3490`.

## 14. Problemas comuns

| O que acontece | O que fazer |
|---|---|
| A vazão não sai de zero | bomba desligada, válvula fechada ou sem ar de instrumentos (aba Processo) |
| O aquecedor não liga | chave desligada, vazão abaixo de 1,5 L/min ou termostato desarmado (use Rearmar depois de esfriar) |
| O controlador não aceita AUTO | o CLP está no comando (aba CLP) ou o atuador já está com outra malha: confira a estratégia |
| O nível demora muito | é assim mesmo: use Tempo × 10 ou × 20 |
| O inversor não obedece ao CLP | clique em Preparar para a rede e confira o IP do adapter no scanner |
| O CLP não conecta | confira o IP, a porta 502 e se o Modbus TCP Slave Device está no projeto |
