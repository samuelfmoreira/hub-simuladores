# Robô industrial KUKA KR AGILUS

Um robô industrial KUKA de 6 eixos com o terminal de programação smartPAD, para treinar operação, jog, calibração e programação como na célula de verdade. No CLP você programa a partida do robô pelo **Automático Externo**, por EtherNet/IP ou Modbus TCP, e lê os sinais do processo.

![A tela do simulador: smartPAD à esquerda, célula em 3D à direita](guia/tela.jpg)

## 1. O que está na tela

| Parte | O que é |
|---|---|
| **smartPAD** (esquerda) | O terminal de programação, com as teclas físicas e a tela smartHMI. Tudo o que se faz no robô real se faz por ele. |
| **Faixa abaixo do smartPAD** | A parte de trás do aparelho: o botão de habilitação de 3 posições e o Start verde. |
| **Célula 3D** (direita) | O robô, a ferramenta, as peças, a cerca com porta e a coluna de comando. Arraste para girar, role para aproximar. |
| **Botões e painéis sobre a célula** | Cada um recolhe e volta pelo próprio botão: **◂ / Vistas ▸** nos botões de vista, **– / +** no painel *Exibir na cena* e nas faixas da Demonstração e do espelho do óculos, **×** na dica. **Ocultar painéis** (canto de baixo, à esquerda) ou a tecla **P** escondem tudo de uma vez; **Mostrar painéis** ou **P** trazem de volta. A escolha fica guardada neste navegador. Os rótulos da cena (Vácuo, Palete, B1…) seguem a opção *Rótulos*. |
| **Topo** | Modo, acionamentos, quem comanda (CLP), programa e linha, posição e velocidade do TCP, o botão **▶ Demonstração**, o cenário, e os botões Missões, Rede, Célula e Ajuda. |
| **Realidade virtual** (botão roxo no alto da cena) | Abre o QR Code para ver a célula num celular com óculos. O celular só observa; os comandos de quem está de óculos passam pela mesa de comandos, nesta tela. Detalhes na seção 12. |

### Demonstração (um clique)

Para mostrar o processo funcionando sem montar o Ladder nem programar o robô, toque em **▶ Demonstração** no topo e escolha o processo. A **Paletização de caixas** vem em primeiro.

| O que acontece | Detalhe |
|---|---|
| Quem comanda | Um **CLP virtual** põe o robô em **AUT EXT** e faz a sequência que o Ladder do aluno faria: $DRIVES_ON, $CONF_MESS, $EXT_START, PGNO e $PGNO_VALID. Acompanhe os sinais em **Rede**. |
| Programa | Uma cópia intacta do exemplo de fábrica (por exemplo *demo_palete_caixas*). Ela não aparece no Navegador. |
| Ferramenta e base | As de fábrica, emprestadas só durante a demonstração. |
| Repetição | O ciclo se repete sozinho. Na paletização de caixas o CLP virtual troca o palete cheio (cortina de luz em muting) e recomeça no vazio; nos outros cenários ele repõe as peças. |
| O que não é tocado | O CLP real (os telegramas dele são ignorados enquanto a demonstração roda), os programas, ferramentas e bases do aluno, e as missões (a demonstração não conta missão). |
| Segurança | Emergência, porta e cortina de luz continuam valendo. Com a emergência pressionada ou a porta aberta, a demonstração nem começa. Se uma parada acontecer no meio, a faixa fica amarela e diz o que falta; resolvido, o CLP virtual confirma as mensagens e o robô continua de onde parou. |
| Vindo do jog | Pode iniciar direto, mesmo com a habilitação travada no **Meio**: a demonstração solta a habilitação, leva o robô a HOME e passa para AUT EXT. Não precisa do Start. Ao encerrar, o robô volta ao modo e ao POV de antes. |
| Para encerrar | Toque em **Encerrar** ou gire a chave do smartPAD. O robô volta ao modo anterior com tudo o que é do aluno. |

Dá para mudar o override (POV) no smartPAD durante a demonstração, para explicar um movimento devagar.

A tela do smartPAD está em inglês, como no manual da KUKA usado de referência. As explicações ao redor estão em português, e as mensagens que começam com **Simulador:** são dicas do simulador, não mensagens do robô.

## 2. O robô: KUKA KR 10 R1100-2

![O robô na célula](guia/robo.jpg)

É o KR 10 R1100-2 da família KR AGILUS-2, a geração atual do pequeno robô da KUKA. O desenho 3D é a geometria CAD do próprio robô, com a pintura no laranja KUKA e a base preta (de fábrica esta geração sai branca; o laranja é o da linha KUKA que todo mundo reconhece). A cinemática usa as cotas do fabricante.

| Dado | Valor |
|---|---|
| Alcance máximo | 1101 mm |
| Carga nominal / máxima | 10 kg / 11,1 kg |
| Repetibilidade | ± 0,02 mm |
| Eixos | 6 |
| Controlador | KR C4 compact (o mesmo robô também é vendido com KR C5 micro) |
| Cotas das juntas | 400 / 25 / 560 / 25 / 515 / 90 mm (altura de A2, recuo A1–A2, braço, desvio A3–A4, antebraço, flange) |
| HOME | A1 0°, A2 −90°, A3 +90°, A4 0°, A5 0°, A6 0° → flange em X 630, Y 0, Z 985 mm |

| Eixo | Faixa (limite de software) | Velocidade máxima |
|---|---|---|
| A1 | -170° a +170° | 300 °/s |
| A2 | -190° a +45° | 225 °/s |
| A3 | -120° a +156° | 330 °/s |
| A4 | -185° a +185° | 360 °/s |
| A5 | -120° a +120° | 360 °/s |
| A6 | -350° a +350° | 433 °/s |

Convenções KUKA que valem aqui: WORLD fica na base do robô, **X para a frente, Y para a esquerda, Z para cima**. Os ângulos **A, B, C** são giros em torno de **Z, Y, X**. A1 positivo gira no sentido horário visto de cima. O piso da célula está em Z = −700 mm (o robô fica sobre um pedestal de 700 mm).

## 3. O smartPAD

![smartPAD com um programa selecionado](guia/smartpad.jpg)

**Tamanho e posição do smartPAD na tela:** arraste a borda entre o smartPAD e a célula 3D para aumentar ou diminuir. **Desprender** (na barra acima do aparelho) transforma o smartPAD em uma janela: arraste a barra para mover e o canto laranja para mudar o tamanho, e a célula 3D ocupa a tela inteira por trás. **Ocultar** some com ele; o botão **Mostrar TP**, no topo, traz de volta. Dois cliques na barra alternam entre encaixado e solto. A escolha fica guardada no navegador.

![smartPAD solto, como janela sobre a célula 3D](guia/smartpad-solto.jpg)

### Teclas (numeração do manual, "smartPAD, front view")

| Nº | Elemento | Aqui no simulador |
|---|---|---|
| 1 | Botão para desconectar o smartPAD | desenhado, sem função |
| 2 | Chave do gerenciador de conexão | clique para girar; escolha o modo na tela; clique de novo para voltar a chave |
| 3 | Parada de emergência | clique trava, clique destrava |
| 4 | Space Mouse | arraste o pino para mover o TCP em X/Y; botões Z − / Z + |
| 5 | Teclas de jog (6 pares − / +) | segure para mover; o rótulo ao lado mostra A1…A6 ou X, Y, Z, A, B, C |
| 6 | Override de programa (POV) | − / + em degraus 100, 75, 50, 30, 10, 3, 1 % |
| 7 | Override manual (HOV) | idem, para o jog |
| 8 | Tecla do menu principal | abre o menu principal |
| 9 | Teclas de estado | ligadas às saídas da célula (garra, esteira, aplicador, porta, morsa); − desliga, + liga, com habilitação |
| 10 | Start | em T1/T2 segure; em AUT um toque |
| 11 | Start para trás | volta um movimento por vez (T1/T2) |
| 12 | STOP | para o programa |
| 13 | Tecla do teclado | o teclado da tela abre sozinho ao tocar num campo |
| trás | Botão de habilitação | **Solto**, **Meio** (habilitado; um clique trava, outro solta) e **Pânico** (apertado até o fundo: para) |

### Barra de status (da esquerda para a direita)

| Item | Significado |
|---|---|
| Botão do menu principal | igual à tecla 8 |
| Nome do robô e do programa | programa selecionado (ou aberto) |
| **S** | interpretador Submit (verde = rodando) |
| **I / O** | acionamentos ligados (I verde) ou desligados (O cinza); toque para abrir a janela e ligar em AUT |
| **R** | interpretador do robô: cinza sem programa, **amarelo** ponteiro na primeira linha, **verde** rodando, **vermelho** parado, **preto** fim do programa; toque para Cancel program / Reset program |
| T1 / T2 / AUT / AUT EXT | modo de operação |
| POV / HOV | overrides de programa e manual; toque para ajustar de 1 em 1 % |
| Modo de execução | Go, Motion (para a cada movimento), Single Step (para a cada linha, grupo Expert) |
| T / B | ferramenta e base ativas (valem para o jog cartesiano e para a posição mostrada) |
| Jog incremental | contínuo, 100 mm/10°, 10 mm/3°, 1 mm/1°, 0,1 mm/0,005° |

Abaixo fica a **janela de mensagens**, com o contador por tipo e os botões **OK** e **All OK**. Na borda direita da tela ficam o sistema de coordenadas do mouse e das teclas, os rótulos das teclas de jog e os overrides.

## 4. Primeiros passos: ligar e mover

1. Confira o modo **T1** na barra de status.
2. Na faixa abaixo do smartPAD, clique em **Meio**. O indicador de acionamentos vira **I** verde.
3. Na borda direita da tela, toque em **teclas** e escolha o sistema: **Axes** (eixo a eixo), **World**, **Base** ou **Tool**.
4. Ajuste o **HOV** (tecla da mãozinha). Comece com 10 %.
5. Segure uma tecla **−** ou **+**. Soltou, parou.

| Sistema | O que cada tecla faz | Quando usar |
|---|---|---|
| Axes | gira um eixo (A1…A6) | tirar o robô de uma posição ruim, sair de singularidade |
| World | X, Y, Z na base do robô; A, B, C giram a ferramenta com o TCP parado | aproximar de qualquer lugar |
| Base | igual, mas nos eixos da base ativa (a peça, o palete, a placa inclinada) | andar "ao longo da peça" |
| Tool | X, Y, Z da ferramenta (Z é a direção em que ela aponta) | entrar e sair de uma peça, furar, encaixar |

Números que valem decorar: em **T1 o TCP nunca passa de 250 mm/s**, no jog e no programa. Em **T2** o programa roda na velocidade programada e **não existe jog**. O jog incremental serve para o ajuste fino: a tecla anda um passo e para.

## 5. Rodar um programa

1. No **Navigator**, toque no programa e em **Select**. Os programas **ex_…** são exemplos prontos, um para cada cenário.
2. Com a habilitação no meio, **segure Start**. O robô vai devagar até o primeiro ponto e para com a mensagem **Programmed path reached (BCO)**. É a coincidência de bloco: o robô precisa estar sobre a trajetória antes de seguir.
3. **Segure Start de novo**. Em T1 e T2 o programa só anda com a tecla segurada; soltou, parou (o R fica vermelho).
4. A seta amarela é o **ponteiro de bloco** (a linha em execução). A linha azul é o **cursor**.
5. Se você mexer o robô no jog com o programa parado, o próximo Start faz a BCO outra vez.

**Seleção de bloco:** cursor na linha e **Block selection**. O ponteiro vai para lá e o próximo Start faz a BCO até aquele ponto.

**Automático (AUT):** clique na chave, escolha AUT, clique na chave de novo. Porta da célula fechada, botão azul **RESET PROTEÇÃO** na coluna de comando, toque no indicador de acionamentos e ligue com **I**. Depois BCO e um toque no Start. O STOP para; abrir a porta também.

## 6. Programar

![Formulário inline, Touch-Up, escolha do modo e mensagem de emergência](guia/hmi-telas.png)

1. Navigator > **New**, dê o nome, **Select**.
2. Leve o robô até o ponto (jog).
3. Toque na linha **depois da qual** a instrução vai entrar.
4. **Commands ▸ Motion ▸ PTP** (ou LIN, CIRC). O botão **Motion** repete o último tipo.
5. Confira o formulário e toque em **Cmd Ok**. O ponto é gravado na posição atual do robô.

| Formulário | Campos | Faixa |
|---|---|---|
| PTP | ponto, CONT, velocidade, dados de movimento, Tool, Base | 1 a 100 % |
| LIN | os mesmos | 0,001 a 2 m/s |
| CIRC | ponto auxiliar, ponto final, CONT, velocidade | 0,001 a 2 m/s |
| OUT | saída, State TRUE/FALSE, CONT | saída 1 a 4096 (na célula: 1 a 8) |
| PULSE | saída, State, duração | 0,1 a 3 s |
| WAIT | tempo | segundos |
| WAIT FOR | NOT, IN ou OUT, número | espera o sinal |

- **PTP** é o caminho mais rápido, a trajetória não é reta. **LIN** leva o TCP em linha reta. **CIRC** faz um arco pelo ponto auxiliar.
- **CONT** arredonda a passagem pelo ponto (o robô não para). Sem CONT a parada é exata.
- **CIRC:** leve ao ponto auxiliar, abra o formulário, **Teach Aux**, leve ao ponto final, **Cmd Ok**.
- **Corrigir um ponto:** robô na posição nova, cursor na linha, **Touch-Up**, confirme com Yes.
- **Mudar parâmetros:** cursor na linha, **Change**, altere, **Cmd Ok**.
- **Apagar:** cursor na linha, **Edit ▸ Delete**.

### Linhas de KRL (grupo Expert)

Em **Menu ▸ Configuration ▸ User group**, entre como **Expert** (senha de fábrica do KSS: `kuka`). Aí **Commands ▸ KRL line** aceita:

`DECL INT / REAL / BOOL / E6POS`, atribuições (`alvo.Z = alvo.Z + 50`), `$OUT[n] = TRUE`, `IF … THEN / ELSE / ENDIF`, `FOR … TO … / ENDFOR`, `WHILE / ENDWHILE`, `LOOP / ENDLOOP / EXIT`, `REPEAT / UNTIL`, `WAIT SEC`, `WAIT FOR`, `HALT`, `PTP alvo`, `LIN alvo`, `PTP_REL {…}`, `LIN_REL {Z 100}`, `C_PTP` / `C_DIS`, `$VEL.CP`, `$TOOL = TOOL_DATA[n]`, `$BASE = BASE_DATA[n]`, `BAS(#VEL_PTP, n)`. O ponto P1 do programa aparece no KRL como `XP1`.

Exemplo completo (pick & place com dois laços):

```
 1  DECL INT i, j
 2  DECL E6POS alvo
 3  INI
 4  
 5  PTP HOME Vel= 100 % DEFAULT
 6  OUT 1 'Fechar garra' State=FALSE
 7  OUT 2 'Ligar esteira' State=TRUE
 8  FOR j = 0 TO 1
 9  FOR i = 0 TO 1
10  WAIT FOR ( IN 1 'Peca na coleta' )
11  PTP P1 CONT Vel=100 % PDAT1 Tool[1]:Garra Base[0]
12  LIN P2 Vel=0.5 m/s CPDAT2 Tool[1]:Garra Base[0]
13  OUT 1 'Fechar garra' State=TRUE
14  WAIT FOR ( IN 5 'Peca na garra' )
15  LIN P1 CONT Vel=1 m/s CPDAT1 Tool[1]:Garra Base[0]
16  alvo = XP3
17  alvo.X = alvo.X + 120 * i
18  alvo.Y = alvo.Y + 140 * j
19  alvo.Z = alvo.Z + 100
20  PTP alvo C_PTP
21  alvo.Z = alvo.Z - 100
22  LIN alvo
23  OUT 1 'Fechar garra' State=FALSE
24  WAIT FOR ( IN 4 'Garra aberta' )
25  LIN_REL {Z 100}
26  ENDFOR
27  ENDFOR
28  OUT 2 'Ligar esteira' State=FALSE
29  PTP HOME Vel= 100 % DEFAULT
30  
31  END
```

## 7. Ferramenta e base

| Dado | Nome | X | Y | Z | A | B | C | O que é |
|---|---|---|---|---|---|---|---|---|
| TOOL_DATA[1] | Garra | 0 | 0 | 150 | 0 | 0 | 0 | centro entre os dedos da garra paralela (abre 90 mm) |
| TOOL_DATA[2] | Bico | 25 | 0 | 165 | 0 | 0 | 0 | ponta do bico aplicador |
| BASE_DATA[1] | Placa | 480 | -100 | 30 | 20 | -12 | 0 | placa inclinada da bancada (origem na marca O) |
| BASE_DATA[2] | Palete | 420 | 280 | -100 | 0 | 0 | 0 | canto do palete |

**Calibrar a ferramenta, XYZ 4 pontos** (Menu ▸ Start-up ▸ Calibrate ▸ Tool ▸ XYZ 4-Point), no cenário Bancada de treinamento:

1. Escolha um número livre (3 em diante), dê um nome, **Continue**.
2. Encoste a ponta do bico na ponta do pino de referência (X 430, Y 330, Z 120) e toque em **Calibrate**.
3. Repita mais três vezes, cada uma com a ferramenta **inclinada de outro jeito** (gire A, B ou C pelo menos 10°).
4. **Save**. A tela mostra X, Y, Z calculados e o erro. O valor certo é o do Tool[2].

Dica: selecione Tool[2] no indicador T/B enquanto aproxima. O rótulo do pino na cena 3D mostra a distância da ponta ao pino. Termine com jog incremental de 1 mm e 0,1 mm.

**Calibrar a base, 3 pontos** (Start-up ▸ Calibrate ▸ Base ▸ 3-Point), com o Tool[2] ativo:

1. Número livre (3 em diante), nome, **Continue**.
2. Ponta na **origem** (marca O da placa), **Calibrate**.
3. Ponta em um ponto do **eixo X** (marca X), **Calibrate**.
4. Ponta em um ponto do **plano XY** com Y positivo (marca XY), **Calibrate**. **Save**.

Também dá para digitar os valores em **Numeric input**.

**FOLDs e arquivo .dat (grupo Expert):** no editor, **Edit ▸ FOLD ▸ Open all FOLDs** mostra o KRL que cada formulário inline esconde (por exemplo `PDAT_ACT=PPDAT1`, `FDAT_ACT=FP1`, `BAS(#PTP_PARAMS,100)`, `PTP XP1 C_PTP`) e a FOLD INI. **Edit ▸ Open data list (.dat)** mostra o arquivo de dados do programa: os pontos `E6POS` com Status e Turn, os `FDAT` (Tool e Base de cada ponto) e os `PDAT` / `LDAT`. As duas vistas são só de leitura.

![FOLDs abertas no editor (grupo Expert)](guia/smartpad-folds.jpg)

![Arquivo .dat do programa](guia/smartpad-dat.jpg)

**Ver variáveis:** Menu ▸ Display ▸ Variable ▸ Single mostra ao vivo `$POS_ACT`, `$AXIS_ACT`, `$IN[n]`, `$OUT[n]`, `$OV_PRO`, `$MODE_OP`, `XP1` e as variáveis do programa selecionado. No grupo Expert, **Set value** altera o valor.

## 8. Sinais da célula (mapa de dados)

O robô comanda a célula pelas próprias entradas e saídas. Veja ao vivo em **Menu ▸ Display ▸ Inputs/outputs ▸ Digital I/O** ou no botão **Célula e E/S**. Na janela Digital I/O, o botão **Value** força uma saída (só em T1/T2 e com a habilitação apertada, como no robô).

| Entrada | Nome na tela | Significado |
|---|---|---|
| $IN[1] | Peca na coleta | Sensor no fim da esteira: peça parada no ponto de coleta |
| $IN[2] | Esteira ligada | Retorno do motor da esteira |
| $IN[3] | Garra fechada | Garra terminou de fechar (com ou sem peça) |
| $IN[4] | Garra aberta | Garra totalmente aberta |
| $IN[5] | Peca na garra | Os dedos pararam em uma peça |
| $IN[6] | Porta maq. aberta | Porta automática da máquina totalmente aberta |
| $IN[7] | Porta maq. fechada | Porta automática da máquina totalmente fechada |
| $IN[8] | Morsa fechada | Morsa da máquina fechada |
| $IN[9] | Maquina em ciclo | Máquina usinando |
| $IN[10] | Ciclo concluido | Usinagem terminada (fica ligado até a morsa abrir) |
| $IN[11] | Botao PARTIDA | Botão verde PARTIDA do painel da célula (pulso) |
| $IN[12] | Protecao fechada | Porta da célula fechada e travada |
| $IN[13] | Vacuo OK | Vacuostato da garra de ventosas: vácuo acima de 55 kPa (caixa presa) |
| $IN[14] | Palete no lugar | Sensor do posto de paletização: palete parado na posição de montagem |

| Saída | Nome na tela | Significado |
|---|---|---|
| $OUT[1] | Fechar garra | TRUE fecha a garra, FALSE abre |
| $OUT[2] | Ligar esteira | TRUE liga o motor da esteira |
| $OUT[3] | Aplicador | TRUE abre o bico aplicador (cola) |
| $OUT[4] | Abrir porta maq. | TRUE abre a porta da máquina, FALSE fecha |
| $OUT[5] | Fechar morsa | TRUE fecha a morsa da máquina |
| $OUT[6] | Iniciar ciclo | Pulso: inicia a usinagem (porta e morsa fechadas, peça na morsa) |
| $OUT[7] | Sinaleiro verde | Lâmpada verde da coluna luminosa |
| $OUT[8] | Sinaleiro amarelo | Lâmpada amarela da coluna luminosa |
| $OUT[9] | Ligar vacuo | TRUE liga o gerador de vácuo (ejetor) das 4 ventosas |
| $OUT[10] | Sopro | TRUE sopra ar nas ventosas e solta a caixa na hora (blow-off) |

## 9. Rede: o CLP comanda o robô (Automático Externo)

![A gaveta Rede, com o CLP virtual rodando o pick & place em AUT EXT](guia/rede.jpg)

No robô real o CLP não manda "vá para o ponto tal". Ele **libera, liga, confirma, dá a partida e diz qual programa rodar**; o caminho está no programa do robô. Essa interface se chama Automático Externo e funciona com o robô em **AUT EXT**.

| Quem | Papel | Endereço |
|---|---|---|
| CLP (CODESYS Control Win) | scanner EtherNet/IP **ou** cliente Modbus TCP | 192.168.100.10 (placa SIM-HUB) |
| Robô (este simulador) | adapter EtherNet/IP **e** servidor Modbus TCP | o IP do cartão no HUB (sugerido 192.168.100.30) |

EtherNet/IP: TCP/UDP 44818 e UDP 2222, conexão Exclusive Owner com **4 bytes do CLP para o robô** e **8 bytes do robô para o CLP**, RPI 20 ms. Modbus TCP: porta 502, os mesmos sinais. Os dois protocolos usam o mesmo mapa; use um de cada vez. No robô, os sinais do CLP aparecem em `$IN[101]` em diante e os do robô em `$OUT[101]` em diante (Menu ▸ Display ▸ Inputs/outputs).

### Mapa de dados: CLP → robô

| Variável | EtherNet/IP | Modbus | No robô | Significado |
|---|---|---|---|---|
| Mov_Enable | Ctrl_Robo.0 | coil 0 | $MOVE_ENABLE | Liberação geral de movimento. Em 0 o robô para e não parte |
| Drives_Off | Ctrl_Robo.1 | coil 1 | $DRIVES_OFF | Ativo em nível BAIXO: mantenha em 1; em 0 desliga os acionamentos |
| Drives_On | Ctrl_Robo.2 | coil 2 | $DRIVES_ON | Pulso (≥ 20 ms): liga os acionamentos. Segure até Peri_Rdy = 1 |
| Conf_Mess | Ctrl_Robo.3 | coil 3 | $CONF_MESS | Pulso: confirma as mensagens do robô. Segure até Stopmess = 0 |
| Ext_Start | Ctrl_Robo.4 | coil 4 | $EXT_START | Pulso: inicia o CELL ou continua o programa parado |
| Pgno_Valid | Ctrl_Robo.5 | coil 5 | $PGNO_VALID | Borda de subida: o número em Pgno vale. Responda a Pgno_Req |
| Pgno | byte 1 (BYTE) | holding register 0 | PGNO ($IN[109]..[116]) | Número do programa (1 a 255), em binário |
| Clp_Bit1 | Clp_Bits.0 | coil 16 | $IN[117] | Sinal livre para o programa do robô |
| Clp_Bit2 | Clp_Bits.1 | coil 17 | $IN[118] | Sinal livre |
| Clp_Bit3 | Clp_Bits.2 | coil 18 | $IN[119] | Sinal livre |
| Clp_Bit4 | Clp_Bits.3 | coil 19 | $IN[120] | Sinal livre |
| Clp_Bit5 | Clp_Bits.4 | coil 20 | $IN[121] | Sinal livre |
| Clp_Bit6 | Clp_Bits.5 | coil 21 | $IN[122] | Sinal livre |
| Clp_Bit7 | Clp_Bits.6 | coil 22 | $IN[123] | Sinal livre |
| Clp_Bit8 | Clp_Bits.7 | coil 23 | $IN[124] | Sinal livre |

### Mapa de dados: robô → CLP

| Variável | EtherNet/IP | Modbus | No robô | Significado |
|---|---|---|---|---|
| Peri_Rdy | Estado1.0 | discrete input 0 | $PERI_RDY | Acionamentos ligados |
| Alarm_Stop | Estado1.1 | discrete input 1 | $ALARM_STOP | 1 = sem emergência; 0 = emergência atuada |
| User_Saf | Estado1.2 | discrete input 2 | $USER_SAF | 1 = proteção do operador fechada e confirmada |
| Stopmess | Estado1.3 | discrete input 3 | $STOPMESS | Há mensagem que impede o movimento (confirme com Conf_Mess) |
| Pgno_Req | Estado1.4 | discrete input 4 | $PGNO_REQ | O robô pede um número de programa |
| Appl_Run | Estado1.5 | discrete input 5 | $APPL_RUN | Programa de aplicação em execução |
| Pro_Act | Estado1.6 | discrete input 6 | $PRO_ACT | Programa ativo no nível do robô (CELL rodando) |
| In_Home | Estado1.7 | discrete input 7 | $IN_HOME | Robô na posição HOME |
| On_Path | Estado2.0 | discrete input 8 | $ON_PATH | Robô sobre a trajetória programada |
| Modo_T1 | Estado2.1 | discrete input 9 | $T1 | Modo T1 |
| Modo_T2 | Estado2.2 | discrete input 10 | $T2 | Modo T2 |
| Modo_Aut | Estado2.3 | discrete input 11 | $AUT | Modo AUT |
| Modo_Ext | Estado2.4 | discrete input 12 | $EXT | Modo AUT EXT: só neste modo o CLP comanda |
| Io_ActConf | Estado2.5 | discrete input 13 | $I_O_ACTCONF | Interface Automático Externo ativa |
| Rob_Stopped | Estado2.6 | discrete input 14 | $ROB_STOPPED | Robô parado |
| Rob_Bit1 | Rob_Bits.0 | discrete input 16 | $OUT[117] | Sinal livre: $OUT[117] do programa do robô |
| Rob_Bit2 | Rob_Bits.1 | discrete input 17 | $OUT[118] | $OUT[118] |
| Rob_Bit3 | Rob_Bits.2 | discrete input 18 | $OUT[119] | $OUT[119] |
| Rob_Bit4 | Rob_Bits.3 | discrete input 19 | $OUT[120] | $OUT[120] |
| Rob_Bit5 | Rob_Bits.4 | discrete input 20 | $OUT[121] | $OUT[121] |
| Rob_Bit6 | Rob_Bits.5 | discrete input 21 | $OUT[122] | $OUT[122] |
| Rob_Bit7 | Rob_Bits.6 | discrete input 22 | $OUT[123] | $OUT[123] |
| Rob_Bit8 | Rob_Bits.7 | discrete input 23 | $OUT[124] | $OUT[124] |
| Peca_Na_Coleta | Processo1.0 | discrete input 24 | célula $IN[1] | Sensor B1: peça parada no fim da esteira |
| Esteira_Ligada | Processo1.1 | discrete input 25 | célula $IN[2] | Motor da esteira ligado |
| Garra_Fechada | Processo1.2 | discrete input 26 | célula $IN[3] | Garra fechada |
| Garra_Aberta | Processo1.3 | discrete input 27 | célula $IN[4] | Garra aberta |
| Peca_Na_Garra | Processo1.4 | discrete input 28 | célula $IN[5] | Peça presa na garra |
| Porta_Maq_Aberta | Processo1.5 | discrete input 29 | célula $IN[6] | Porta da máquina aberta |
| Porta_Maq_Fechada | Processo1.6 | discrete input 30 | célula $IN[7] | Porta da máquina fechada |
| Morsa_Fechada | Processo1.7 | discrete input 31 | célula $IN[8] | Morsa fechada |
| Maq_Em_Ciclo | Processo2.0 | discrete input 32 | célula $IN[9] | Máquina usinando |
| Ciclo_Concluido | Processo2.1 | discrete input 33 | célula $IN[10] | Usinagem terminada |
| Botao_Partida | Processo2.2 | discrete input 34 | célula $IN[11] | Botão PARTIDA da coluna de comando |
| Protecao_Fechada | Processo2.3 | discrete input 35 | célula $IN[12] | Porta da célula fechada |
| Vacuo_Ok | Processo2.4 | discrete input 36 | célula $IN[13] | Vacuostato da garra de ventosas: caixa presa |
| Palete_No_Lugar | Processo2.5 | discrete input 37 | célula $IN[14] | Palete parado no posto de paletização |
| Pgno_Atual | byte 5 (BYTE) | input register 0 | $OUT[141] | Número do programa em execução (0 = nenhum) |
| Contador_Pecas | byte 6 (INT, bytes 6 e 7) | input register 1 | $OUT[149] | Peças prontas no cenário (ninhos, caixas no palete, rack de saída) ou % do contorno coberto |

Só no Modbus, em **input registers** (inteiros de 16 bits, base 0): 0 = Pgno_Atual (Número do programa em execução); 1 = Contador_Pecas (Peças prontas / % do contorno); 2 = Tcp_X (Posição X do TCP em WORLD, mm); 3 = Tcp_Y (Posição Y do TCP, mm); 4 = Tcp_Z (Posição Z do TCP, mm); 5 = Vel_Tcp (Velocidade do TCP, mm/s); 6 = Override_Pov (Override de programa, %); 7 = Linha_Programa (Linha em execução).

Os bits **Clp_Bit1…8** e **Rob_Bit1…8** são livres: no programa do robô use `WAIT FOR ( IN 117 )` para esperar o Clp_Bit1 e `OUT 117` para ligar o Rob_Bit1.

### A sequência, passo a passo

1. Robô em **AUT EXT**, porta da célula fechada e RESET PROTEÇÃO. O CLP vê **Modo_Ext = 1** e **User_Saf = 1**.
2. O CLP mantém **Mov_Enable = 1** e **Drives_Off = 1** (este é ativo em nível baixo: em 0 desliga).
3. Pulso em **Drives_On** até **Peri_Rdy = 1** (acionamentos ligados).
4. Se **Stopmess = 1**, pulso em **Conf_Mess** até ele cair.
5. Pulso em **Ext_Start** até **Pro_Act = 1**: o CELL.SRC está rodando e o robô sobe **Pgno_Req**.
6. O CLP põe o número em **Pgno** e sobe **Pgno_Valid**. O robô seleciona o programa da tabela PGNO, sobe **Appl_Run** e baixa Pgno_Req.
7. No fim do programa, Appl_Run cai e Pgno_Req sobe de novo: o robô espera o próximo número.
8. Para parar no meio: **Mov_Enable = 0**. Para continuar: Mov_Enable = 1 e pulso em Ext_Start.

A tabela PGNO (qual número chama qual programa) fica no botão **Rede**. De fábrica: 1 = ex_contorno, 2 = ex_pick_place, 3 = ex_palete, 4 = ex_maquina, 5 = ex_palete_caixas.

**Estado seguro:** se o cabo cair, o CLP for para STOP (EtherNet/IP) ou o cliente Modbus ficar 2 s sem falar, todos os sinais do CLP vão a zero. Sem Mov_Enable o robô para, e aparece KSS00203.

### CODESYS com EtherNet/IP

1. **File ▸ New Project ▸ Standard project**, device **CODESYS Control Win V3 x64**.
2. **Device ▸ Add Device ▸ Ethernet Adapter ▸ Ethernet**. Interface **SIM-HUB (192.168.100.10)**; desmarque "Adjust operating system settings".
3. **Ethernet ▸ Add Device ▸ EtherNet/IP Scanner**.
4. **Tools ▸ Device Repository ▸ Install**: o EDS do cartão (no HUB: Arquivos para o CLP; na tela: Rede ▸ Baixar EDS).
5. **EtherNet_IP_Scanner ▸ Add Device ▸ KR C4 compact SIM**. Aba General: o **IP do robô**.
6. Aba **Connections**: Exclusive Owner, O→T 4 bytes, T→O 8 bytes, **RPI 20 ms**, T→O Point to Point.
7. Crie a **GVL_ROBO** (arquivo pronto, abaixo) e, na aba **EtherNet/IP I/O Mapping**, abra cada byte e ligue bit a bit: Ctrl_Robo.0 → Mov_Enable, Estado1.0 → Peri_Rdy, e assim por diante. O comentário de cada variável diz o bit.
8. Crie o **PRG_ROBO** (abaixo) numa tarefa de 20 ms. Login, Start.

### CODESYS com Modbus TCP

1. Passos 1 e 2 iguais.
2. **Ethernet ▸ Add Device ▸ Modbus TCP Master** e, nele, **Modbus TCP Slave** com o IP do robô, porta 502.
3. Canais: **Read Discrete Inputs (02)**, offset 0, 40 bits; **Read Input Registers (04)**, offset 0, 8 registradores; **Write Multiple Coils (15)**, offset 0, 24 bits; **Write Single Register (06)**, offset 0 (Pgno). Ciclo de 50 ms.
4. Mapeie cada bit na variável de mesmo nome da GVL_ROBO.

O KR C4 de verdade não tem Modbus TCP de fábrica; a rede dele com o CLP é EtherNet/IP, PROFINET ou EtherCAT. O Modbus está aqui porque é o protocolo que os alunos já dominam no CODESYS, com o mesmo mapa.

### GVL_ROBO

```
(* GVL_ROBO: sinais trocados com o robô KUKA (simulador). Gerado de src/mapa-rede.js.
   EtherNet/IP: mapeie cada variável no bit indicado (aba EtherNet/IP I/O Mapping).
   Modbus TCP: coil / discrete input / registrador indicado. *)
VAR_GLOBAL
    (* ---- CLP -> robô (saídas do CLP) ---- *)
    Mov_Enable        : BOOL;  (* Ctrl_Robo.0 | Modbus coil 0 | $MOVE_ENABLE | Liberacao geral de movimento. Em 0 o robo para e nao parte *)
    Drives_Off        : BOOL;  (* Ctrl_Robo.1 | Modbus coil 1 | $DRIVES_OFF | Ativo em nivel BAIXO: mantenha em 1; em 0 desliga os acionamentos *)
    Drives_On         : BOOL;  (* Ctrl_Robo.2 | Modbus coil 2 | $DRIVES_ON | Pulso ( 20 ms): liga os acionamentos. Segure ate Peri_Rdy = 1 *)
    Conf_Mess         : BOOL;  (* Ctrl_Robo.3 | Modbus coil 3 | $CONF_MESS | Pulso: confirma as mensagens do robo. Segure ate Stopmess = 0 *)
    Ext_Start         : BOOL;  (* Ctrl_Robo.4 | Modbus coil 4 | $EXT_START | Pulso: inicia o CELL ou continua o programa parado *)
    Pgno_Valid        : BOOL;  (* Ctrl_Robo.5 | Modbus coil 5 | $PGNO_VALID | Borda de subida: o numero em Pgno vale. Responda a Pgno_Req *)
    Pgno              : BYTE;  (* byte 1 | Modbus holding 0 | PGNO ($IN[109]..[116]) | Numero do programa (1 a 255), em binario *)
    Clp_Bit1          : BOOL;  (* Clp_Bits.0 | Modbus coil 16 | $IN[117] | Sinal livre para o programa do robo *)
    Clp_Bit2          : BOOL;  (* Clp_Bits.1 | Modbus coil 17 | $IN[118] | Sinal livre *)
    Clp_Bit3          : BOOL;  (* Clp_Bits.2 | Modbus coil 18 | $IN[119] | Sinal livre *)
    Clp_Bit4          : BOOL;  (* Clp_Bits.3 | Modbus coil 19 | $IN[120] | Sinal livre *)
    Clp_Bit5          : BOOL;  (* Clp_Bits.4 | Modbus coil 20 | $IN[121] | Sinal livre *)
    Clp_Bit6          : BOOL;  (* Clp_Bits.5 | Modbus coil 21 | $IN[122] | Sinal livre *)
    Clp_Bit7          : BOOL;  (* Clp_Bits.6 | Modbus coil 22 | $IN[123] | Sinal livre *)
    Clp_Bit8          : BOOL;  (* Clp_Bits.7 | Modbus coil 23 | $IN[124] | Sinal livre *)
    (* ---- robô -> CLP (entradas do CLP) ---- *)
    Peri_Rdy          : BOOL;  (* Estado1.0 | Modbus discrete input 0 | $PERI_RDY | Acionamentos ligados *)
    Alarm_Stop        : BOOL;  (* Estado1.1 | Modbus discrete input 1 | $ALARM_STOP | 1 = sem emergencia; 0 = emergencia atuada *)
    User_Saf          : BOOL;  (* Estado1.2 | Modbus discrete input 2 | $USER_SAF | 1 = protecao do operador fechada e confirmada *)
    Stopmess          : BOOL;  (* Estado1.3 | Modbus discrete input 3 | $STOPMESS | Ha mensagem que impede o movimento (confirme com Conf_Mess) *)
    Pgno_Req          : BOOL;  (* Estado1.4 | Modbus discrete input 4 | $PGNO_REQ | O robo pede um numero de programa *)
    Appl_Run          : BOOL;  (* Estado1.5 | Modbus discrete input 5 | $APPL_RUN | Programa de aplicacao em execucao *)
    Pro_Act           : BOOL;  (* Estado1.6 | Modbus discrete input 6 | $PRO_ACT | Programa ativo no nivel do robo (CELL rodando) *)
    In_Home           : BOOL;  (* Estado1.7 | Modbus discrete input 7 | $IN_HOME | Robo na posicao HOME *)
    On_Path           : BOOL;  (* Estado2.0 | Modbus discrete input 8 | $ON_PATH | Robo sobre a trajetoria programada *)
    Modo_T1           : BOOL;  (* Estado2.1 | Modbus discrete input 9 | $T1 | Modo T1 *)
    Modo_T2           : BOOL;  (* Estado2.2 | Modbus discrete input 10 | $T2 | Modo T2 *)
    Modo_Aut          : BOOL;  (* Estado2.3 | Modbus discrete input 11 | $AUT | Modo AUT *)
    Modo_Ext          : BOOL;  (* Estado2.4 | Modbus discrete input 12 | $EXT | Modo AUT EXT: so neste modo o CLP comanda *)
    Io_ActConf        : BOOL;  (* Estado2.5 | Modbus discrete input 13 | $I_O_ACTCONF | Interface Automatico Externo ativa *)
    Rob_Stopped       : BOOL;  (* Estado2.6 | Modbus discrete input 14 | $ROB_STOPPED | Robo parado *)
    Rob_Bit1          : BOOL;  (* Rob_Bits.0 | Modbus discrete input 16 | $OUT[117] | Sinal livre: $OUT[117] do programa do robo *)
    Rob_Bit2          : BOOL;  (* Rob_Bits.1 | Modbus discrete input 17 | $OUT[118] | $OUT[118] *)
    Rob_Bit3          : BOOL;  (* Rob_Bits.2 | Modbus discrete input 18 | $OUT[119] | $OUT[119] *)
    Rob_Bit4          : BOOL;  (* Rob_Bits.3 | Modbus discrete input 19 | $OUT[120] | $OUT[120] *)
    Rob_Bit5          : BOOL;  (* Rob_Bits.4 | Modbus discrete input 20 | $OUT[121] | $OUT[121] *)
    Rob_Bit6          : BOOL;  (* Rob_Bits.5 | Modbus discrete input 21 | $OUT[122] | $OUT[122] *)
    Rob_Bit7          : BOOL;  (* Rob_Bits.6 | Modbus discrete input 22 | $OUT[123] | $OUT[123] *)
    Rob_Bit8          : BOOL;  (* Rob_Bits.7 | Modbus discrete input 23 | $OUT[124] | $OUT[124] *)
    Peca_Na_Coleta    : BOOL;  (* Processo1.0 | Modbus discrete input 24 | celula $IN[1] | Sensor B1: peca parada no fim da esteira *)
    Esteira_Ligada    : BOOL;  (* Processo1.1 | Modbus discrete input 25 | celula $IN[2] | Motor da esteira ligado *)
    Garra_Fechada     : BOOL;  (* Processo1.2 | Modbus discrete input 26 | celula $IN[3] | Garra fechada *)
    Garra_Aberta      : BOOL;  (* Processo1.3 | Modbus discrete input 27 | celula $IN[4] | Garra aberta *)
    Peca_Na_Garra     : BOOL;  (* Processo1.4 | Modbus discrete input 28 | celula $IN[5] | Peca presa na garra *)
    Porta_Maq_Aberta  : BOOL;  (* Processo1.5 | Modbus discrete input 29 | celula $IN[6] | Porta da maquina aberta *)
    Porta_Maq_Fechada : BOOL;  (* Processo1.6 | Modbus discrete input 30 | celula $IN[7] | Porta da maquina fechada *)
    Morsa_Fechada     : BOOL;  (* Processo1.7 | Modbus discrete input 31 | celula $IN[8] | Morsa fechada *)
    Maq_Em_Ciclo      : BOOL;  (* Processo2.0 | Modbus discrete input 32 | celula $IN[9] | Maquina usinando *)
    Ciclo_Concluido   : BOOL;  (* Processo2.1 | Modbus discrete input 33 | celula $IN[10] | Usinagem terminada *)
    Botao_Partida     : BOOL;  (* Processo2.2 | Modbus discrete input 34 | celula $IN[11] | Botao PARTIDA da coluna de comando *)
    Protecao_Fechada  : BOOL;  (* Processo2.3 | Modbus discrete input 35 | celula $IN[12] | Porta da celula fechada *)
    Vacuo_Ok          : BOOL;  (* Processo2.4 | Modbus discrete input 36 | celula $IN[13] | Vacuostato da garra de ventosas: caixa presa *)
    Palete_No_Lugar   : BOOL;  (* Processo2.5 | Modbus discrete input 37 | celula $IN[14] | Palete parado no posto de paletizacao *)
    Pgno_Atual        : BYTE;  (* byte 5 | Modbus input register 0 | $OUT[141] | Numero do programa em execucao (0 = nenhum) *)
    Contador_Pecas    : INT;   (* byte 6 | Modbus input register 1 | $OUT[149] | Pecas prontas no cenario (ninhos, caixas no palete, rack de saida) ou % do contorno coberto *)
    (* ---- operação (use na sua IHM ou force no CODESYS) ---- *)
    Cmd_Partir        : BOOL;  (* pedido de partida do programa Num_Programa *)
    Cmd_Parar         : BOOL;  (* tira a liberação de movimento: o robô para *)
    Num_Programa      : BYTE := 2;  (* 1 ex_contorno, 2 ex_pick_place, 3 ex_palete, 4 ex_maquina *)
END_VAR
```

### PRG_ROBO (texto estruturado)

```
(* PRG_ROBO: sequência do Automático Externo da KUKA. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada contra o núcleo.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda. *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 acionamentos, 2 mensagens, 3 partida do CELL, 4 espera pedido, 5 numero valido, 6 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já mandou este pedido de partida *)
END_VAR

(* liberações permanentes: sem elas o robô não se move *)
Mov_Enable := NOT Cmd_Parar;
Drives_Off := TRUE;                       (* ativo em nível baixo: TRUE = acionamentos permitidos *)
Pgno       := Num_Programa;

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Drives_On := FALSE; Conf_Mess := FALSE; Ext_Start := FALSE; Pgno_Valid := FALSE;

IF NOT Modo_Ext THEN
    Passo := 0;                           (* o CLP só comanda com o robô em AUT EXT *)
END_IF

CASE Passo OF
0:  IF Modo_Ext THEN Passo := 1; END_IF
1:  IF Peri_Rdy THEN Passo := 2; ELSE Drives_On := Pisca; END_IF            (* liga os acionamentos *)
2:  IF NOT Stopmess THEN Passo := 3; ELSE Conf_Mess := Pisca; END_IF        (* confirma as mensagens *)
3:  IF Pro_Act THEN Passo := 4; ELSE Ext_Start := Pisca; END_IF             (* parte o CELL *)
4:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;
    ELSIF Pgno_Req AND Cmd_Partir AND NOT Feito AND Tempo.ET > T#300MS THEN Passo := 5; END_IF
5:  Pgno_Valid := TRUE;                                                     (* o número em Pgno vale *)
    IF Appl_Run OR Tempo.ET > T#1S THEN Feito := TRUE; Passo := 6; END_IF
6:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;                            (* emergência, porta, colisão: recomeça *)
    ELSIF NOT Appl_Run AND Pgno_Req THEN Passo := 4;                        (* programa terminou *)
    ELSIF NOT Appl_Run AND Tempo.ET > T#500MS THEN Ext_Start := Pisca; END_IF  (* parou no meio: continua *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                               (* novo pedido = nova borda de Cmd_Partir *)
```

| Bloco | O que faz | Por que é assim |
|---|---|---|
| Liberações | Mov_Enable e Drives_Off sempre em 1 | sem eles o robô nem liga; Cmd_Parar tira o Mov_Enable |
| Pisca | 300 ms ligado, 300 ms desligado | o robô reage à **borda de subida**; o pulso é 15 vezes maior que o RPI, não se perde na rede |
| Passos 1 a 3 | liga, confirma, parte | cada pulso se repete **até o robô responder** (Peri_Rdy, Stopmess, Pro_Act), em vez de contar tempo |
| Passos 4 e 5 | espera Pgno_Req e manda o número | o número só vale com Pgno_Valid; Feito evita mandar duas vezes o mesmo pedido |
| Passo 6 | acompanha o ciclo | emergência, porta ou colisão derrubam Peri_Rdy ou sobem Stopmess: a sequência recomeça sozinha |

### Testar

| Ação | Resultado esperado |
|---|---|
| Robô em AUT EXT, Cmd_Partir = TRUE, Num_Programa = 2 (cenário pick & place) | o robô liga, parte e enche os 4 ninhos; Contador_Pecas vai de 0 a 4; no fim Appl_Run = 0 e Pgno_Req = 1 |
| Cmd_Partir FALSE e TRUE de novo (depois de Repor peças) | roda outra vez |
| Cmd_Parar = TRUE no meio do ciclo | o robô para na hora, KSS00203; com FALSE ele continua |
| Abrir a porta da célula no meio do ciclo | para, User_Saf = 0, Stopmess = 1; fechar, RESET PROTEÇÃO e a sequência religa sozinha |
| Num_Programa = 9 | mensagem P00 no robô, Stopmess = 1, nada se move |
| Parar o CLP (Stop) ou desligar o cabo | sinais zerados, robô parado |

Sem o CODESYS: botão **Rede ▸ Ligar o CLP virtual**. Ele faz essa mesma sequência por dentro, para você ver os sinais acendendo.

## 10. Os cinco cenários

Troque no seletor do topo. Cada um monta a ferramenta certa e tem um exemplo pronto. O botão **Repor peças / limpar a célula** (Célula e E/S) recomeça o cenário.

### Bancada de treinamento

![Contorno com cola na placa inclinada](guia/cenario-treinamento.jpg)

Bico aplicador (Tool 2), placa inclinada (Base 1) com um contorno desenhado e o pino de referência. Serve para jog, calibração e para o primeiro programa de trajetória. O bico solta cola com `$OUT[3]` ligado e a ponta entre 0 e 8 mm da placa. Meta do exercício: cobrir 90 % do traço, com no máximo 5 % de cola fora. Contorno na Base 1: (40, 40) → (220, 40) → arco de raio 40 até (260, 80) → (260, 160) → (40, 160) → (40, 40). Bico perpendicular à placa: A 0, B 0, C 180. Exemplo: **ex_contorno**.

### Pick & place com esteira

![Pick & place](guia/cenario-pickplace.jpg)

A esteira (`$OUT[2]`) traz cubos de 60 mm até o batente; o sensor B1 liga `$IN[1]`. Coleta em X 560, Y −330, centro da peça em Z 30. Os quatro ninhos do gabarito ficam em X 480 / 600 e Y 340 / 480, tampo em Z 0. A garra fecha com `$OUT[1]` e confirma a pega em `$IN[5]`. A próxima peça só avança quando a anterior saiu da zona de coleta. Exemplo: **ex_pick_place**.

### Paletização

![Paletização](guia/cenario-paletizacao.jpg)

Caixas de 60 × 90 × 50 mm. A garra abre 90 mm, então a pega é pelo lado de 60: garra girada 90° (A 90). Palete na Base 2: primeira caixa em X 40, Y 55, Z 25; passo de 70 mm em X (3 colunas), 100 mm em Y (2 linhas) e 50 mm em Z (2 camadas). Exemplo: **ex_palete**, com três laços FOR.

### Paletização de caixas com ventosa

![Paletização de caixas com a garra de ventosas](guia/cenario-caixas.jpg)

Fim de linha de embalagem: as caixas de papelão de 400 × 300 × 220 mm (4 kg) saem da seladora e vêm pela **esteira de roletes** (`$OUT[2]`), que entra na célula por um túnel de proteção fixa. A esteira acumula até 3 caixas; a da frente para no batente e liga o sensor B1 (`$IN[1]`), com o centro da tampa em X 560, Y −600, Z 120.

A ferramenta é o **Tool 3 (Ventosa)**: quadro de alumínio com 4 ventosas de fole de 50 mm, TCP no plano das ventosas (Z 190 da flange). `$OUT[9]` liga o gerador de vácuo e o vacuostato devolve `$IN[13]` quando o vácuo passa de 55 kPa. O vácuo só fecha com a garra na vertical e as **4 ventosas apoiadas na tampa**; com a ventosa aberta ou só parte delas na caixa o vácuo vaza e `$IN[13]` não liga. Para soltar, desligue `$OUT[9]`; o pulso em `$OUT[10]` (sopro) solta na hora. Descer mais de 14 mm além da tampa conta como colisão (caixa esmagada).

![Esteira de roletes, batente com o sensor B1 e a garra de ventosas](guia/caixas-esteira.jpg)

O **meio palete de 800 × 600 mm** fica sobre o transportador de paletes, na **Base 3 (PaleteCx)**, com a origem no canto do palete. São 3 camadas de 2 × 2 caixas: centro da primeira caixa em X 200, Y 150; passo de 400 mm em X, 300 mm em Y e 220 mm em Z. Na esteira o lado de 400 mm vem no sentido do transporte, então a garra gira 90° entre a coleta (A 90) e o palete (A 0). O exemplo **ex_palete_caixas** começa pelas posições mais longe do robô. Depois de erguer a caixa, o PTP vai sempre para a **altura segura** (300 mm acima da 3ª camada) e só então desce em LIN até a camada. Se a aproximação fosse 300 mm acima de cada camada, o PTP diagonal da 1ª camada faria a caixa carregada mergulhar sobre o batente e bater na caixa seguinte da esteira quando o robô anda mais devagar (override baixo). A 100 % isso passa despercebido porque a caixa seguinte ainda não chegou: um bom exemplo de programa que "funciona" só por sorte de tempo.

**Troca de palete:** com o palete cheio e o robô parado em HOME, clique no palete na cena 3D (ou use o botão **Trocar o palete** em Célula). O transportador leva o palete para fora pela passagem do gradil e traz um vazio. `$IN[14]` (palete no lugar) fica desligado enquanto o palete anda. A troca é recusada com o robô em movimento, sobre o palete ou com caixa na garra.

![Troca de palete pelo transportador](guia/caixas-troca.jpg)

![Túnel de proteção fixa sobre a esteira, do lado de fora do gradil](guia/caixas-tunel.jpg)

![Cortina de luz na saída de paletes](guia/caixas-saida.jpg)

**Segurança das passagens:** o gradil fecha a célula e fica sempre visível na cena. **Entrada das caixas:** o gradil fecha em volta da esteira (por cima e por baixo) e um túnel de proteção fixa de 1,0 m cobre a esteira do lado de fora, com a abertura do tamanho da caixa; não há sensor de segurança no caminho da caixa. **Saída de paletes:** onde o gradil abre para o palete sair, a proteção é uma **cortina de luz** no plano da cerca, de 150 mm do piso até 1,40 m, com emissor e receptor encostados nos postes e os feixes em vermelho na cena. Ela fica sempre ativa: se alguém cruzar o feixe, a proteção do operador abre (em AUT e AUT EXT o robô para, os acionamentos caem e aparece a KSS00207, igual à porta da célula aberta), o transportador de paletes para, e o robô só volta com a passagem livre e o **RESET PROTEÇÃO**. Para o palete não derrubar o processo, a cortina é inibida (muting, lâmpada branca acesa) só nos segundos em que o transportador leva o palete através do feixe, detectado por dois sensores, um antes e um depois da cortina. Durante o muting a segurança depende de o robô estar parado: se um programa mover o robô nesse instante, a proteção cai; por isso o programa espera `$IN[14]` antes de paletizar. Para ver a parada, clique na cortina na cena 3D. O acesso de pessoas continua sendo só pela porta da célula, com o RESET na coluna de comando, do lado de fora.

**O que é simplificado:** a caixa é rígida e não escorrega na ventosa; o vácuo é um modelo de primeira ordem (0,12 s para subir); o túnel e a cortina estão em medidas plausíveis, mas o tamanho da abertura, o comprimento do túnel e a distância de segurança da cortina de uma célula real saem das normas (ISO 13857, ISO 13855) e da análise de risco; o muting é a lógica de dois sensores com o transportador em movimento, sem a supervisão de tempo de um relé de segurança real, e uma pessoa que entre junto com o palete durante o muting não é detectada (limitação real desse arranjo); este simulador não substitui a análise de risco e a validação de segurança de uma célula real (NR-12, ISO 10218-2); em uma fábrica, paletes inteiros de 1200 × 1000 mm pedem um robô paletizador maior do que o KR 10 R1100-2.

### Alimentação de máquina

![Alimentação de máquina](guia/cenario-maquina.jpg)

Rack de entrada com 3 peças (X 380 / 480 / 580, Y −430), máquina com porta automática e morsa (centro em X 950, Y 0, tampo em Z 60), rack de saída (Y +430). Sequência: abrir a porta (`$OUT[4]`, espera `$IN[6]`), colocar a peça, fechar a morsa (`$OUT[5]`, `$IN[8]`), soltar, sair, fechar a porta (`$IN[7]`), pulso de ciclo (`$OUT[6]`), esperar `$IN[10]`, abrir, pegar, abrir a morsa e levar ao rack de saída. A usinagem dura 5 s. A máquina recusa o ciclo com a porta aberta, a morsa aberta ou sem peça centrada, e diz por quê. Entrar com a porta fechada é colisão. Exemplo: **ex_maquina**.

## 11. Segurança e mensagens

![Coluna de comando e controlador](guia/painel.jpg)

| Situação | O que acontece | Como sair |
|---|---|---|
| Emergência (smartPAD ou coluna) | para tudo, acionamentos caem, KSS00001 / KSS00020 | destrave e confirme a mensagem com OK |
| Soltar a habilitação em T1/T2 | o robô para | aperte de novo e Start |
| Porta da célula aberta em AUT | para tudo, KSS00207 | feche, RESET PROTEÇÃO, OK, ligue os acionamentos |
| Limite de software de um eixo | para, KSS00205 com o eixo e o sentido | OK e volte no sentido contrário |
| Ponto fora do alcance | KSS01342 | OK; aproxime o ponto ou mude a orientação |
| Colisão | para, KSS00117 e uma dica dizendo o que bateu em quê | OK e saia com o jog |
| Tentar mover com mensagem pendente | KSS01376 | confirme as mensagens |
| Tentar mover sem acionamentos | KSS00203 | habilitação (T1/T2) ou I (AUT) |

Tipos de mensagem: **confirmação** (X vermelho, precisa de OK), **estado** (triângulo amarelo, some quando a causa some), **aviso** (i azul) e **espera** (reticências, enquanto um WAIT FOR aguarda).

Na cena 3D dá para clicar na porta da célula, no cogumelo, no botão azul RESET PROTEÇÃO e no verde PARTIDA (`$IN[11]`). A coluna luminosa acende verde com `$OUT[7]`, amarelo com `$OUT[8]` e vermelho em emergência ou colisão.

## 12. Realidade virtual no celular

Com um celular e um óculos simples (tipo VR Box ou Cardboard), a pessoa entra na célula: vê o mesmo robô da tela, se mexendo ao vivo, anda em volta dele e entende o tamanho real de cada coisa. O celular **só observa**: nada do que se faz de óculos comanda o robô nem a célula. O treino de verdade (smartPAD, programas, CLP) continua sendo feito na tela do PC, como antes.

![Janela do botão Realidade virtual, com o QR Code](guia/vr-janela.jpg)

### O que precisa

- um celular com giroscópio (a maioria tem), no **mesmo Wi-Fi** do computador do simulador;
- um óculos de encaixar o celular, tipo VR Box ou Cardboard;
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

O simulador abre uma segunda porta para o celular, a **8300** (porta da tela + 5000), com endereço `https://`. É assim porque o navegador do celular só libera o giroscópio para página segura. Se outros aparelhos não conseguem abrir, rode o `INSTALAR.bat` e aceite liberar as portas 3300 e 8300 no firewall do Windows.

### Como entrar

1. Na tela do simulador, clique em **Realidade virtual** (botão roxo, no alto da cena).
2. Na janela, escolha **como a pessoa vai comandar**: *Pelo olhar, sem nada na mão* (é o padrão) ou *pelo teclado ou mouse deste PC*. A escolha vai dentro do QR Code.
3. Aponte a câmera do celular para o **QR Code** e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por celular (volta se o endereço do PC mudar).
5. Espere as luzes da página ficarem verdes e toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação** quando ele perguntar.
6. Deite o celular, encaixe no óculos e olhe em volta.

![Página do celular antes de entrar](guia/vr-preparo.jpg)

![Dentro do óculos: uma imagem para cada olho](guia/vr-olhos.jpg)

Sem óculos também funciona: o botão **Ver sem óculos** mostra uma imagem só, e a cena acompanha o movimento do celular. No computador, o link **Abrir a prévia neste computador** (na janela do QR Code) abre a mesma página: arraste para olhar e use as setas para andar.

### Comando pelo olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu de seis botões. Ficar olhando um botão por cerca de 1 segundo escolhe. O centro do menu é um vão, então só baixar a cabeça não escolhe nada.

![Menu do olhar](guia/vr-menu.jpg)

| Botão | O que faz |
|---|---|
| **Próximo ponto** | leva ao próximo ponto de observação |
| **Painel** | mostra ou oculta o painel de informações, que fica à esquerda do olhar (começa oculto) |
| **Andar / Parar** | anda para onde você olha, no passo de uma pessoa, até escolher Parar |
| **Recentrar** | põe o robô de novo à sua frente |
| **Etiquetas** | mostra ou oculta as etiquetas presas ao robô, ao processo e às proteções |
| **Alcance** | mostra ou oculta o alcance do robô (veja abaixo) |

Tocar na tela do celular mostra **Próximo ponto**, **Recentrar** e **Sair**.

### Pelo teclado e mouse do computador

Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça de quem está de óculos continua girando a câmera; o computador só anda, vira o corpo e clica. Serve para quem está sentado, com o óculos no rosto e a mão no teclado.

| No computador | O que faz |
|---|---|
| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |
| ← e → | vira o corpo 30° por toque (segurando, repete) |
| V, ou botões esquerdo e direito do mouse juntos | meia-volta (180°), sem precisar virar a cadeira |
| Espaço | clica no que está na mira |
| Enter | próximo ponto |
| C | abre e fecha a mesa de comandos |
| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |

Enquanto a cabeça está virando, o mouse não vira o corpo: o rosto manda. Comandando pelo computador, olhar não aciona nada: só o clique. O botão **Configurar teclas e mouse** troca as teclas.

**Mesa de comandos:** o smartPAD e a célula dentro do óculos, em qualquer ponto. Pelo computador, tecla **C**. Pelo olhar, baixar um pouco a cabeça e ficar olhando **Comandos**. O que a pessoa aperta lá é apertado na tela do PC, de verdade, e as regras do robô continuam valendo (modo, habilitação, proteção). Quando o robô recusa um comando, a mesa mostra o motivo.

| Página | O que dá para fazer |
|---|---|
| Demonstração | iniciar direto qualquer um dos cinco processos, encerrar, mudar a velocidade (POV) e confirmar mensagens |
| smartPAD | modo T1, T2, AUT e AUT EXT; habilitação; emergência; acionamentos I e O; START (segurar em T1/T2) e STOP; POV; All OK. O visor diz qual é o próximo passo |
| Jog | habilitação; sistema de coordenadas (Axes, World, Base, Tool); as doze teclas de jog, de segurar; HOV; passo do jog. O visor mostra os eixos ou X, Y, Z, A, B, C |
| Programa | selecionar um programa da célula; START para trás; modo de execução (Go ou Motion Step); Reset program e Cancel program. O visor mostra a linha em execução |
| Célula | trocar a célula; ligar e desligar garra, esteira, vácuo, porta da máquina e morsa; porta da célula, RESET PROTEÇÃO, emergência da célula; repor as peças; trocar o palete; envelope, rastro e pontos |

Para rodar um programa de óculos, em T1: página **smartPAD** ▸ **T1** ▸ **Habilitação** (fica no MEIO) ▸ página **Programa** ▸ escolha o programa ▸ volte à **smartPAD** e **segure START**. O primeiro movimento é o BCO.

### Pontos de observação

A lista acompanha o cenário escolhido na tela do PC. Se o cenário for trocado com alguém de óculos, os pontos mudam na hora.

| Ponto de observação | Aparece em | Onde fica (sistema WORLD do robô) |
|---|---|---|
| **Corredor, visão geral da célula** | todos os cenários | X -3300 · Y -3000 mm |
| **Coluna de comando (operador)** | todos os cenários | X -2600 · Y 300 mm |
| **Porta da célula** | todos os cenários | X -2700 · Y -225 mm |
| **Dentro da célula, ao lado do robô** | todos os cenários | X -800 · Y -1300 mm |
| **Bancada de treinamento, pelo gradil** | cenário "Bancada de treinamento" | X 2800 · Y -250 mm |
| **Esteira e gabarito, pelo gradil** | cenário "Pick & place com esteira" | X 2800 · Y -250 mm |
| **Esteira e palete, pelo gradil** | cenário "Paletização" | X 2800 · Y -250 mm |
| **Entrada das caixas (seladora e túnel)** | cenário "Paletização de caixas (ventosa)" | X -1400 · Y -3900 mm |
| **Saída de paletes (cortina de luz)** | cenário "Paletização de caixas (ventosa)" | X -600 · Y 3300 mm |
| **Máquina CNC e racks, pelo gradil** | cenário "Alimentação de máquina" | X 300 · Y -2900 mm |
| **Do alto** | todos os cenários | X -2700 · Y -2900 mm · olhos a 4,3 m do piso |
| **Carona na ferramenta do robô** | todos os cenários | acompanha o TCP da ferramenta, a cerca de 1,2 m dela |

Na **carona**, o observador segue a ferramenta e vê a garra ou as ventosas trabalhando de perto. Andar (pelas setas do computador ou por Andar, no menu) solta o observador e ele volta para o chão.

### O que aparece por cima da cena

- **Etiquetas**: o robô (modo e estado), o processo do cenário (por exemplo, caixas no palete), a ferramenta (velocidade do TCP e vácuo ou peça na garra, quando ela trabalha), a proteção da porta e, na paletização de caixas, a cortina de luz. De longe elas crescem, para a letra continuar legível.
- **Painel de informações**: modo, acionamentos, estado, programa e linha, a linha de KRL em execução, posição e velocidade do TCP, ferramenta, resultado do processo e a mensagem do smartPAD, se houver.
- **Aviso de segurança**: quem entra no gradil com o robô em automático lê, no painel, que na fábrica isso não pode.

![Painel de informações, à esquerda do olhar](guia/vr-painel.jpg)

### Alcance do robô

O botão **Alcance** mostra o envelope de trabalho do KR 10 R1100-2: a esfera de 1101 mm em volta do eixo A2 e, no piso, um **círculo vermelho** com a projeção dela. Quem pisa dentro do círculo está ao alcance do punho do robô: a vista ganha um tom vermelho e um aviso aparece à frente. É o que só o óculos mostra: sentir, andando, até onde o robô chega e por que o gradil fica onde fica.

![Alcance do robô visto de dentro da célula (modo sem óculos)](guia/vr-alcance.jpg)

![Dentro do círculo: a vista fica avermelhada e o aviso aparece](guia/vr-alcance-dentro.jpg)

Na tela do PC, a opção **Envelope de trabalho** mostra a mesma esfera e o mesmo círculo no piso.

### Espelho do óculos (para a turma acompanhar)

Com alguém de óculos, aparece na tela do PC o botão **Ver o que o óculos vê**. A cena passa a ser desenhada da cabeça dessa pessoa, ao vivo: no projetor, a turma vê o que o colega está vendo. A faixa no canto de baixo diz o ponto de observação e o comando. Com dois ou mais óculos, a faixa deixa escolher qual mostrar. **Sair do espelho** (ou qualquer botão de vista) devolve a câmera.

![Espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Usar o QR Code. No iPhone, permitir "Movimento e orientação" quando perguntar |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A imagem fica travando | Ajustes → Imagem leve (desliga sombras e suavização) |
| A janela diz que a realidade virtual não iniciou | a porta 8300 está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- Não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela (dá para ajustar).
- A cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera.
- O observador atravessa o gradil e os equipamentos ao andar (ele é um visitante, não uma peça da simulação). Nada do que ele faz conta como invasão da célula.
- O alcance mostrado é o do ponto central do punho, da ficha técnica (1101 mm). A ferramenta vai um pouco além dele, e o robô não chega em todos os pontos da esfera.
- O óculos mostra o estado com o atraso da rede Wi-Fi, que não foi medido numa rede real.
- Não há som.
- **Não foi testado com celular, óculos e controle de verdade**, nem em iPhone, nem numa rede Wi-Fi real: passou nos testes automáticos, com celular emulado no computador.

## 13. Missões

**Primeiros passos**

- **Ligar os acionamentos em T1.** Com o robô em T1, segure o botão de habilitação na posição do meio. O indicador de acionamentos da barra de status passa para "I" verde.
- **Jog eixo a eixo (A1 a A6).** Com o sistema de coordenadas das teclas em "Axes", mova cada um dos 6 eixos pelo menos 5° com as teclas - / +.
- **Jog cartesiano em WORLD.** Troque as teclas para "World" e ande pelo menos 50 mm em X, em Y e em Z.
- **Jog no sistema da ferramenta (TOOL).** Troque para "Tool" e avance pelo menos 30 mm no Z da ferramenta (a direção de trabalho).
- **Parada de emergência e rearme.** Aperte a emergência do smartPAD, veja a mensagem, destrave o botão e confirme a mensagem de reconhecimento com OK.
- **Primeiro programa em T1.** Crie um programa novo, insira pelo menos dois movimentos (PTP e LIN) ensinando os pontos e rode até o END em T1.

**Bancada de treinamento**

- **Calibrar a ferramenta: XYZ 4 pontos.** Meça o TCP do bico em uma ferramenta livre (Tool 4 em diante; o Tool 3 é a garra de ventosas): encoste a ponta no pino de referência com 4 orientações diferentes. Meta: desvio de até 2 mm do TCP real.
- **Calibrar a base: 3 pontos na placa inclinada.** Com o Tool 2 (Bico), meça a placa em uma base livre (Base 4 em diante; a Base 3 é o palete de caixas): origem, um ponto no eixo X e um ponto no plano XY. Meta: até 3 mm e 1,5° da placa real.
- **Contorno com cola (LIN + CIRC).** Aplique o cordão de cola sobre o contorno desenhado na placa: pelo menos 90 % do traço coberto e no máximo 5 % de cola fora.

**Pick & place**

- **Primeira peça no ninho.** Ligue a esteira ($OUT[2]), espere a peça no sensor ($IN[1]), pegue com a garra ($OUT[1]) e coloque em um ninho do gabarito.
- **Os 4 ninhos, sem colisão.** Preencha os 4 ninhos sem nenhuma colisão e sem deixar peça cair.
- **Ciclo completo em automático (AUT).** Rode o ciclo inteiro em AUT: porta da célula fechada e confirmada, acionamentos em "I", BCO e Start.

**Paletização**

- **Primeira camada (6 caixas).** Monte a primeira camada do palete: 3 × 2 caixas, passo de 70 mm em X e 100 mm em Y, na Base 2 (Palete).
- **Palete completo (12 caixas).** Complete as duas camadas com laços FOR e posição calculada.

**Paletização de caixas**

- **Primeira caixa com vácuo.** Ligue a esteira ($OUT[2]), espere a caixa no batente ($IN[1]), encoste as 4 ventosas na tampa, ligue o vácuo ($OUT[9]), espere o vacuostato ($IN[13]) e leve a caixa a uma posição do palete.
- **Primeira camada (4 caixas).** Monte a camada de 2 × 2 caixas na Base 3 (PaleteCx): passo de 400 mm em X e 300 mm em Y, sem colisão e sem derrubar caixa.
- **Palete completo (12 caixas, 3 camadas).** Complete as 3 camadas com laços FOR e posição calculada (220 mm por camada).
- **Trocar o palete e continuar.** Com o palete cheio e o robô em HOME, clique no palete na cena 3D (ou em Célula ▸ Trocar palete). O transportador leva o palete para fora pela cortina de luz (em muting, lâmpada branca) e traz um vazio. Espere $IN[14] e monte a primeira camada do segundo palete.

**Alimentação de máquina**

- **Uma peça usinada.** Carregue a morsa, feche a porta, dê o pulso de ciclo ($OUT[6]) e espere $IN[10].
- **Lote de 3 peças no rack de saída.** Usine as 3 peças e deixe todas no rack de saída, sem colisão.

O progresso fica gravado e pode ser zerado no fim da lista. O botão **Restaurar original** do HUB apaga programas, calibrações e progresso.

## 14. O que é fiel, o que é simplificado, o que não está simulado

**Segue a documentação da KUKA:** disposição e função das teclas do smartPAD; barra de status e cores dos indicadores; modos T1, T2, AUT; habilitação de 3 posições; overrides em degraus; jog por eixo e cartesiano com incremental; seleção, BCO, ponteiro de bloco, modos Go / Motion / Single Step; formulários inline com as faixas do manual; Touch-Up; calibração XYZ 4 pontos e base 3 pontos; grupos de usuário; cotas, limites e velocidades do KR 10 R1100-2; geometria CAD do robô.

**Simplificado:** o CONT arredonda o canto por sobreposição dos dois movimentos (a distância de aproximação não é ajustável); a aceleração é uma rampa fixa; o Space Mouse só translada; a colisão usa pontos de amostra no braço e na ferramenta; a posição exata de algumas teclas e os ícones da tela foram desenhados a partir da descrição do manual, não medidos no aparelho; os textos das mensagens de confirmação ("Ackn. …") e de espera são aproximados.

**Rede:** o Automático Externo segue a sequência de sinais da KUKA ($MOVE_ENABLE, $DRIVES_OFF, $DRIVES_ON, $CONF_MESS, $EXT_START, PGNO, $PGNO_VALID e os de estado), sem paridade do PGNO e com o CELL.SRC fixo (a tabela PGNO da tela). O EDS é do simulador, não o oficial da KUKA. Testei pela rede com um scanner EtherNet/IP e um cliente Modbus de outro processo; **não testei com o CODESYS real**.

**Realidade virtual:** é mais um jeito de ver a célula, sem comando nenhum. As aproximações estão na seção 12. Passou nos testes automáticos com celular emulado; **não testei com celular, óculos e controle de verdade**.

**Não simulado nesta versão:** masterização, movimentos Spline, ferramenta fixa, arquivos e USB, WorkVisual. A tela é a do KSS 8.3 (manual conferido); o robô da geração -2 roda KSS 8.5 ou mais novo, cuja tela de operação é a mesma nestes pontos pelo que conheço, mas não conferi tela a tela.

## 15. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| As teclas de jog não movem nada | sem habilitação, ou modo diferente de T1, ou mensagem pendente | Meio na habilitação, T1, OK nas mensagens |
| "General motion enable" (KSS00203) | acionamentos desligados | T1/T2: habilitação; AUT: indicador I/O ▸ I |
| O Start não faz nada | programa não selecionado (só aberto), ou erro numa linha | Navigator ▸ Select; veja a dica do simulador com a linha do erro |
| O programa para sozinho logo no começo | é a BCO | segure Start outra vez |
| O jog cartesiano para e fala em singularidade | A5 perto de 0° | mude para Axes e gire A5 |
| A garra fecha e não pega | TCP fora do centro da peça ou dedos desalinhados | centralize o TCP e alinhe os dedos com as faces (A 0 ou 90) |
| A peça cai ao soltar | garra aberta longe do apoio | desça em LIN até encostar e só então abra |
| O ciclo da máquina não começa | porta ou morsa aberta, ou peça fora do centro | a dica do simulador diz qual |
| Não consigo inserir linha de KRL | grupo User | Configuration ▸ User group ▸ Expert (senha kuka) |
| Em AUT EXT nada acontece | CLP sem Mov_Enable / Drives_Off, ou proteção aberta | veja os sinais no botão Rede; confira User_Saf e Stopmess |
| O CLP conecta mas o robô ignora | robô fora de AUT EXT | chave do smartPAD ▸ AUT EXT (Modo_Ext = 1) |
| EtherNet/IP conecta e cai | tamanhos errados na conexão, ou robô e CLP no mesmo IP | O→T 4 bytes, T→O 8 bytes; cada um no seu IP da SIM-HUB |
| AUT não liga os acionamentos | porta aberta ou proteção não confirmada | feche a porta e aperte RESET PROTEÇÃO |

## 16. Fontes

- KUKA System Software 8.2 / 8.3, *Operating and Programming Instructions for End Users* (KUKA Roboter GmbH): smartPAD, smartHMI, modos, jog, programas, formulários inline, calibração.
- Ficha técnica KUKA da família KR AGILUS-2 (KR 10 R900-2 / R1100-2) e página do produto KR AGILUS em kuka.com: faixas dos eixos, alcance, cargas, cor padrão branca.
- kroshu/kuka_robot_descriptions (equipe de ROS 2 da KUKA, Apache-2.0): cotas das juntas, velocidades máximas e geometria 3D do kr10_r1100_2.
- KUKA System Software 8.3, *Operating and Programming Instructions for System Integrators*, capítulo "Configuring Automatic External": sinais e sequência do Automático Externo.
- KUKA *System Messages* (tabela de mensagens de sistema): números 1, 20, 117, 203, 205, 207, 1342, 1356, 1376.

KUKA, KR AGILUS, smartPAD e smartHMI são marcas da KUKA. Simulador didático independente, sem vínculo com o fabricante.
