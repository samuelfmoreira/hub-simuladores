# Robô SCARA Omron i4L: guia passo a passo

Versão 1.2.0. Simulador didático do robô SCARA **Omron i4L** (i4-350L, i4-450L, i4-550L e i4-550L com Z de 350 mm), feito a partir do manual do usuário **I658-E-09**, do datasheet, do guia de fieldbus **M130**, do manual do **ACE 4 (I633)**, do guia de conexão EtherNet/IP **P649**, do **Guia Rápido do template ACE 4** e das apostilas Omron **Nível 1 e 2**. O aluno energiza o robô, faz jog, ensina posições, programa em **eV+** numa janela que reproduz o **ACE 4**, usa o **Pendant T20** e troca sinais com o CLP (CODESYS) por **Modbus TCP** ou **EtherNet/IP**.

![Tela do simulador](guia/01-tela-inicial.jpg)

## 1. O que tem, em uma página

| Parte | O que é | Onde fica na tela |
|---|---|---|
| Botão **▶ Simular** | Liga o controlador, o High Power, roda o `rob.monitor` e dá a partida, com o **CLP virtual** no comando | barra do alto |
| Janela do **ACE 4** | Reprodução do software de programação da Omron: Multiview Explorer, editor V+ com breakpoints, Variables, Monitor Window, Controller Settings, Task Status Control, V+ Jog Control | lado esquerdo |
| Robô | Os 4 modelos do i4L, em 3D, com LED, freio, Front Panel e Pendant T20 | cena 3D e botões **Front Panel** e **Pendant T20** |
| Processo | Esteira de entrada com batente e sensor B1, garra de vácuo, esteira de saída com 3 pistas (B2, B3), descarte, porta com chave SQ1, unidade de ar com pressostato SP1, disjuntores-motor Q1/Q2, painel do CLP | cena 3D e botão **Célula** |
| Rede do **robô** | **EtherNet/IP** (o robô é o adapter): soft signals, saídas digitais, estado e posição | botão **Comunicação com o CLP** |
| Rede do **processo** | **Modbus TCP** (a remota de E/S é o servidor, porta 502): sensores, botoeiras, motores, sinaleiros | botão **Comunicação com o CLP** |
| Programas prontos | Os 9 programas do template padrão da Omron (módulo `a.robot`) e 3 exemplos (`b.exemplos`) | Multiview Explorer › V+ Modules |
| Realidade virtual | O celular num óculos tipo VR Box entra na célula, ao vivo, e só observa (seção 15) | botão **Realidade virtual**, na barra do 3D |

## 2. Primeiros passos

### 2.1 Ver funcionando em um clique

1. Clique em **▶ Simular**, no alto da tela.
2. Espere uns 8 segundos: o simulador liga o controlador, pede o High Power, "aperta" o botão piscante, executa o `rob.monitor` na tarefa 5 e dá a partida (S1).
3. O robô começa o ciclo: pega a peça no batente da esteira de entrada e deposita na pista do produto escolhido.
4. Para parar, clique em **■ Parar simulação**: o robô termina a peça e volta para a posição segura.

Quem faz o papel do CLP é o **CLP virtual** interno, com a mesma lógica do programa de exemplo `PRG_Celula.st`. Ele já vem pronto: não precisa de CODESYS para ver o processo rodar.

![Simulação rodando com o CLP virtual](guia/20-simular.jpg)

### 2.2 Fazer na mão, como no robô de verdade

1. Deixe a chave do **Front Panel** em **AUTO** (botão **Front Panel** no alto, ou tecla **F**).
2. No **Task Status Control**, clique no botão **Robot Power** (⏻ OFF). A lâmpada âmbar do Front Panel pisca.
3. Em até **10 segundos**, aperte o botão **HIGH POWER** piscante do Front Panel. O LED do braço fica verde.
4. No **V+ Jog Control**, escolha **Joint** e segure **+** na linha do **J1**: a junta 1 gira. Troque para **World** e mova em X, Y, Z.
5. Clique em **Célula** e marque **CLP virtual (interno)**.
6. No **Multiview Explorer**, dê dois cliques em **rob.monitor** e clique em **▶ Execute** (a tarefa 5 já vem escolhida).
7. Na janela **Célula**, aperte **S1 PARTIDA**. Quando o High Power piscar de novo, confirme no Front Panel.

![High Power pedido: a lâmpada pisca por 10 s](guia/07-high-power-pedido.jpg)

## 3. O robô

![Robô i4L no simulador](guia/03-robo.jpg)

### 3.1 Modelos (dados do manual I658 e do datasheet)

| Modelo | Código | Alcance (mm) | Elos L1 + L2 (mm) | Curso Z (mm) | J1 (°) | J2 (°) | Raio mínimo (mm) | Peso (kg) | Energia máx. (J) | Ciclo sustentado (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| i4-350L | RS4-2053002 | 350 | 175 + 175 | 180 | ±136 | ±136 | 137 | 15.1 | 73 | 0.57 |
| i4-450L | RS4-2054002 | 450 | 275 + 175 | 180 | ±136 | ±148 | 156.5 | 15.9 | 99 | 0.57 |
| i4-550L | RS4-2055002 | 550 | 275 + 275 | 180 | ±136 | ±148 | 150 | 16.4 | 161 | 0.54 |
| i4-550L (350 mm Z) | RS4-2055004 | 550 | 275 + 275 | 350 | ±136 | ±148 | 150 | 16.5 | 164 | 0.54 |

- Carga: **2 kg nominal, 5 kg máxima**. Repetibilidade ±0,01 mm (XY e Z) e ±0,01° (J4).
- Velocidades máximas: J1 e J2 **456 °/s**, J3 **800 mm/s**, J4 **6000 °/s**.
- Alimentação: **24 VCC 5 A** (Control Power) e **48 VCC 15 A** (High Power). Proteção IP20.
- Troque o modelo na janela **Bancada** ou em *Change Device*, no ícone do controlador do ACE. O workspace de fábrica funciona nos quatro.

### 3.2 Juntas, World e as locations

| Junta | Movimento | Sentido positivo |
|---|---|---|
| J1 | elo interno gira na base | anti-horário, visto de cima |
| J2 | elo externo gira no cotovelo | anti-horário, visto de cima |
| J3 | fuso sobe e desce (eixo Z) | **para baixo** (0 = recolhido em cima) |
| J4 | giro da flange | horário, visto de cima |

- **World**: origem no centro da base, no plano de fixação; X para a frente, Z para cima.
- **Location** (transformação): `X Y Z yaw pitch roll`. Num SCARA com a ferramenta para baixo: yaw 0, pitch 180, e o roll é o giro. Exemplo: `TRANS(250, 0, 150, 0, 180, 180)`.
- **Precision point** (`#nome`): os quatro valores de junta.
- **RIGHTY** é o braço com J2 positivo (é como ele fica em READY); **LEFTY** é J2 negativo.

Posição **READY** do manual (seção 4-8-2):

| Modelo | J1 (°) | J2 (°) | J3 (mm) | J4 (°) |
|---|---|---|---|---|
| i4-350L | -44.42 | 88.83 | 10 | 44.42 |
| i4-450L | -35.1 | 99.72 | 10 | 64.5 |
| i4-550L | -50.48 | 100.96 | 10 | 50.48 |

![Envelope de trabalho e locations vistos de cima](guia/04-envelope.jpg)

O botão **Envelope** desenha a área alcançável do modelo; **Locations** mostra os pontos gravados; **Rastro** risca o caminho da ponta.

### 3.3 LED do braço (manual 4-5-1)

| LED | Estado do robô |
|---|---|
| Apagado | sem 24 VCC |
| Branco fixo | iniciando |
| Azul fixo | dando partida (boot) |
| Azul claro/escuro | parado, sem erro |
| Verde claro/escuro, 1 Hz | operando em Automático |
| Verde claro/escuro, 0,25 Hz | operando em Manual |
| Vermelho claro/escuro | parada de emergência |
| Vermelho piscando | erro de sistema |

O LED **não** mostra o High Power: quem mostra é a lâmpada âmbar do Front Panel. O LED também é o **botão do freio** (clique e segure nele no 3D, ou use a janela Bancada).

### 3.4 Front Panel e High Power

![Front Panel](guia/02-front-panel.jpg)

| Situação | O que acontece |
|---|---|
| Pedido de High Power em AUTO | a lâmpada pisca até 10 s; apertar o botão HIGH POWER liga; sem apertar, o pedido expira |
| Pedido em MANUAL | liga quando o botão de habilitação do T20 fica **no meio**; soltar ou apertar até o fim desliga |
| Botão HIGH POWER com o robô ligado | desliga o High Power |
| Mudar a chave MANUAL/AUTO | desliga o High Power |
| E-STOP (Front Panel, T20, emergência S0 da célula) | abre a cadeia de emergência: High Power cai, erro −643 |
| Porta da célula aberta | em AUTO abre a emergência; em MANUAL não (entrada de emergência "só em automático" do XUSR) |
| Botão do freio com High Power ligado | desliga o High Power |
| Lâmpada do High Power queimada | o robô recusa o High Power com o erro −924 |

Em **MANUAL** a ponta fica limitada a **250 mm/s**.

### 3.5 Freio e braço solto

- J1 e J2 **não têm freio**: com o High Power desligado dá para empurrar o braço (sliders da janela Bancada).
- J3 e J4 **têm freio**. Ele só solta com 24 VCC presente e o botão do LED apertado. Solto e sem apoio, o fuso desce pelo peso.

## 4. Pendant T20

![Pendant T20 em modo World](guia/11-pendant-t20.jpg)

| Tecla | Função |
|---|---|
| MENU | tela Home 1 |
| F1 a F4 | a função escrita na tela, acima da tecla (Home 1: Disp, Loc, I/O, Next · Home 2: Frame, Tool, Maint, Next) |
| JOG MODE | COMP → JOINT → WORLD → TOOL → FREE → COMP |
| SPD − / SPD + | em COMP mudam a velocidade de monitor; fora de COMP, a velocidade do jog |
| SLOW | limita a velocidade do jog a 20 % (linha vermelha na barra) |
| X1 Y2 Z3 RX4 RY5 RZ6 (− e +) | movem a junta (JOINT) ou a direção (WORLD/TOOL) enquanto apertadas. Num SCARA, RX e RY não existem |
| ROBOT POWER | pede ou desliga o High Power (parada controlada) |
| OK / CANCEL | limpam a mensagem de erro; em I/O, OK liga/desliga a saída escolhida |
| E-STOP | emergência de dois canais |
| LEDs | ACE (falando com o ACE), ERR (erro), JOG (fora do modo COMP) |

**Energizar em Manual:** chave do Front Panel em MANUAL → ROBOT POWER → botão de habilitação em **Meio**. Para mover: JOG MODE em JOINT, WORLD ou TOOL e segure a tecla do eixo.

**Modo FREE:** a tecla **+** solta a junta (mova pela janela Bancada) e a **−** devolve ao servo.

Com o T20 fora de COMP, os programas não movem o robô (`*COMP mode disabled*`) e o jog do ACE fica bloqueado.

## 5. A janela do ACE 4

A janela escura reproduz o **ACE 4** (Automation Control Environment) em **modo de emulação**, com os mesmos nomes do software: é para o aluno chegar no ACE de verdade e reconhecer tudo. Os itens que o simulador não tem aparecem em cinza. As fontes foram o manual **ACE 4 User's Manual (I633)** e as telas do **Guia Rápido do template ACE 4**.

![Janela no padrão do ACE 4](guia/01-tela-inicial.jpg)

| Área | O que tem |
|---|---|
| Barra de menus | File, Edit, View, Insert, Controller, Tools, Window, Help |
| Barra de ferramentas | Save, Cut, Copy, Undo, Redo, Search, 3D Visualizer, Build, Jog Control, Task Status Control, **Online**, **Offline**, Synchronize, Push/Pull/Check V+ Memory |
| **Multiview Explorer** | *Configurations and Setup* (Controller Settings, Save Configuration, Monitor Window, Robots) e *Programming* (V+ Modules, Variables) |
| **Edit Pane** | uma aba por item aberto (dois cliques no Multiview Explorer) |
| **Multifunction Tabs** | Build (erros de compilação), Event Log, V+ Watch, Output |
| **Task Status Control** | Online/Offline, Robot Power, Monitor Speed, Task Manager, IO Watcher, V+ File Browser, Virtual Front Panel |
| **V+ Jog Control** | Robot, Current Position, Jog Control e Location |
| Barra de status | Online/Offline, Emulation Mode, tarefa 0 e posição |

Arraste a faixa entre o ACE e o 3D para mudar o tamanho. A tecla **P** esconde tudo e deixa só o 3D.

### 5.1 Editor V+ e depuração

1. No Multiview Explorer, abra **V+ Modules › a.robot** e dê **dois cliques** em um programa.
2. Edite. Palavras do eV+ ficam azuis, funções verde-água, comentários verdes, números e textos em outras cores.
3. **Ctrl+S** (ou 💾) compila e grava no controlador. Erros aparecem na aba **Build**: dois cliques levam à linha.
4. Escolha a **Task** e clique em **▶ Execute**.

| Tecla | Botão | O que faz |
|---|---|---|
| **F9** | ● | põe ou tira um **breakpoint** na linha do cursor (ou clique no número da linha) |
| **F11** | ⇣ Step Into | executa uma instrução, entrando nos `CALL` |
| **F10** | ⤼ Step Over | executa uma instrução, sem entrar nos `CALL` |
| **F5** | ⏵⏵ Proceed | continua a tarefa parada |
| | ➤ | vai para a linha em execução |
| **Ctrl+F** | 🔍 | Search and Replace |

A linha em execução fica **amarela** com a seta ➤; o breakpoint é a bolinha vermelha.

![Editor V+ com o programa em execução](guia/12-editor.jpg)

![Tarefa parada num breakpoint do rob.place](guia/22-depuracao.jpg)

Botão direito num programa: *Execute on Task 0*, *Debug on Task…*, *Delete*. Botão direito num módulo: *New V+ Program…* e *Save to PC File…* (baixa o módulo em texto).

### 5.2 Task Status Control

- **Online / Offline**: em Offline o ACE para de comandar (o controlador continua rodando).
- **Robot Power**: pede o High Power. Em Automático, confirme no botão piscante do Front Panel em 10 s.
- **Speed**: é a *Monitor Speed*, que escala todos os movimentos.
- **Task Manager**: tarefas 0 a 27 com a bandeira de estado (verde executando, amarela parada, vermelha com erro, azul concluída) e a **pilha de chamadas**. Dois cliques numa linha abrem o programa naquela linha. As tarefas 25 a 27 são do próprio ACE.
- Botões: Execute Task, Pause Task, Stop All Tasks, Retry Step, Proceed Task, Kill Task, Copy Stack.

![Task Manager com as três tarefas do template](guia/13-task-manager.jpg)

- **IO Watcher**: saídas 0001–0008 e 0017–0020, entradas 1001–1012 e 1017–1021, soft signals 2001–2008 (robô → CLP) e 2033–2048 (CLP → robô). Clique para ligar e desligar. Com o CLP no comando, os 2033–2048 só mudam com **Forçar**.

![IO Watcher](guia/10-io-watcher.jpg)

- **Virtual Front Panel**: Manual/Automatic, Robot Power, E-Stop e os canais da cadeia de emergência.

![Virtual Front Panel](guia/23-virtual-front-panel.jpg)

- **Profiler**: não existe em modo de emulação (como no ACE). **V+ File Browser**: mostra os módulos em `D:\ARCHIVE\`, só leitura.

### 5.3 Monitor Window

Dois cliques em **Monitor Window** (ou o botão **Monitor** do Task Status Control). Digite comandos do eV+: `STATUS`, `WHERE`, `IO`, `EXECUTE 5 rob.monitor`, `ABORT 0`, `DO MOVE safe.loc`, `SPEED 30`, `ENABLE POWER`. Seta para cima repete o comando anterior.

![Monitor Window](guia/14-monitor.jpg)

### 5.4 V+ Jog Control

1. **Robot**: botão ⏻ (Power). O *Align* é só para robôs de 6 eixos.
2. **Current Position**: escolha ver em **World** (X Y Z Yaw Pitch Roll) ou **Joint** (J1 a J4). A linha de estado diz *Ready* ou o motivo de não poder mover (*Robot power is off*, *Robot under program control*…).
3. **Jog Control**: modo **Joint**, **World** ou **Tool**; segure **−** ou **+** do eixo. **Speed** em % ou **Increment** em mm/graus.
4. **Location**: escolha a location, **Jog To** e **Jog Appro** (segure), **Here** grava a posição atual, **✚** cria uma variável nova com a posição atual.

No ACE o jog funciona com a chave em Automático, High Power ligado e o T20 em COMP. Em Manual quem move é o T20.

![V+ Jog Control](guia/08-jog.jpg)

### 5.5 Variables

Dois cliques em **Variables**. A grade tem as colunas do ACE (Name, Type, Value, Robot, Display Mode, Category, Class) e o filtro por tipo. Edite direto na coluna **Value**: uma location são 6 números (X Y Z yaw pitch roll), um precision point são 4 (J1 J2 J3 J4). **✚** cria e 🗑 apaga.

![Variables](guia/09-variaveis.jpg)

A aba **V+ Watch** (embaixo) acompanha variáveis ao vivo: digite o nome e clique em **New**.

### 5.6 Controller Settings e Save Configuration

- **Controller Settings › Configure**: *Configure Robots Safety Timeout* (os 10 s do High Power), *Configure System Settings* (**Auto Start**), *Configure Network Settings* (IP). As opções de encoder e latches não são simuladas.
- **Save Configuration**: escolha *Program to Execute* e *Task Number* e clique em **Generate Auto Module**: nasce o módulo `auto` com o programa `auto()`, como no Guia Rápido da Omron.
- **Trocar o modelo do robô**: clique no ícone do controlador (ao lado do nome do dispositivo) › **Change Device**.

![Controller Settings](guia/21-controller-settings.jpg)

## 6. O eV+ do simulador

**Instruções aceitas:** ABORT, ABOVE, ACCEL, APPRO, APPROS, ATTACH, AUTO, BASE, BELOW, BITS, BREAK, CALIBRATE, CALL, CLEAR.EVENT, CLOSE, CLOSEI, COARSE, CPOFF, CPON, DECOMPOSE, DELAY, DEPART, DEPARTS, DETACH, DISABLE, DRIVE, DURATION, ENABLE, EXECUTE, FINE, FLIP, GLOBAL, HALT, HERE, IGNORE, KILL, LEFTY, LOCAL, MC, MOVE, MOVES, MOVEST, MOVET, MULTIPLE, NOFLIP, NONULL, NULL, OPEN, OPENI, PARAMETER, PAUSE, REACT, REACTE, REACTI, READY, RELAX, RELAXI, RELEASE, RETURN, RIGHTY, SET, SET.EVENT, SIGNAL, SINGLE, SPEED, STOP, TIMER, TOOL, TYPE, WAIT, WAIT.EVENT, e as estruturas IF…THEN…ELSE…END, IF…GOTO, WHILE…DO…END, DO…UNTIL, FOR…TO…STEP…END, CASE…OF…VALUE…ANY…END, GOTO, EXIT, NEXT.

**Funções aceitas:** #PPOINT, $CHR, $ENCODE, $ERROR, $MID, $TRUNCATE, ABS, ACCEL, ASC, ATAN2, BASE, BITS, CONFIG, COS, DEFINED, DEST, DISTANCE, DX, DY, DZ, ERROR, FALSE, FB.ERROR, FB.STATE, FRACT, FRAME, GET.EVENT, HERE, IDENTICAL, INRANGE, INT, INVERSE, LEN, MAX, MIN, NULL, OFF, ON, PARAMETER, PI, POS, RANDOM, RX, RY, RZ, SHIFT, SIG, SIGN, SIN, SPEED, SQR, SQRT, STATE, STATUS, SWITCH, TAN, TASK, TIMER, TOOL, TPS, TRANS, TRUE, VAL, VLOCATION, VPARAMETER.

Regras que valem como no V+:

- Uma instrução de movimento **não espera** o robô chegar: o programa segue e o próximo movimento emenda no anterior (trajetória contínua). Use `BREAK` para esperar parar.
- `SPEED n` vale só para o próximo movimento; `SPEED n ALWAYS` vale daí em diante. A velocidade real é a do programa vezes a de monitor. `SPEED n MMPS` fixa mm/s nos movimentos em linha reta.
- `MOVE` interpola as juntas; `MOVES` anda em linha reta. `APPRO loc, d` chega `d` mm acima; `DEPART d` recua.
- A **tarefa 0** já nasce com o robô. As outras precisam de `ATTACH ()`.
- TRUE vale −1 e FALSE vale 0. `SIGNAL 3` liga a saída 3; `SIGNAL -3` desliga.
- `q_int_1` a `q_int_4` chegam do CLP; o que o programa escrever em `i_int_1` a `i_int_4` vai para o CLP (como as *V+ External Variables* do guia de fieldbus).

## 7. O processo: a célula de pick-and-place

![Célula vista de frente](guia/05-celula-3d.jpg)

| Item | Tag | O que faz | Rede |
|---|---|---|---|
| Esteira de entrada | M1, Q1 | traz as peças até o batente do ponto de pega; a fila acumula | Modbus TCP |
| Sensor do pick | B1 | fotoelétrico: peça parada no batente | Modbus TCP |
| Garra de vácuo | saída 1, entrada 1001 | ejetor venturi com sopro; o vacuostato vai fiado no XIO do robô | fio |
| Esteira de saída | M2, Q2 | 3 pistas (produtos 1, 2 e 3) | Modbus TCP |
| Sensores da saída | B2, B3 | B2: há peça na zona de depósito · B3: peça saindo (contagem) | Modbus TCP |
| Unidade de ar | SP1 | filtro-regulador e pressostato com visor; abaixo de 0,45 MPa o SP1 cai, e abaixo de 0,30 MPa a garra não segura | Modbus TCP |
| Caixa de descarte | `descarte.loc` | para onde vai a peça quando o ciclo é interrompido com ela na garra | |
| Porta | SQ1 | chave de segurança: em Automático, abrir é parada de emergência | Modbus TCP e XUSR |
| Painel do CLP | S1, S2, S3, S0, seletor, H1–H3 | partida, parada (NF), reset, emergência (NF), produto 1-2-3, coluna luminosa | Modbus TCP |
| Painel de rede e E/S | Switch, Remota, Q1·K1, Q2·K2 | atrás da célula: os LEDs do switch piscam com cada rede viva, e os da remota mostram cada entrada e saída | |

![Painel do CLP, Front Panel e T20 na altura do operador](guia/06-paineis-3d.jpg)

![Painel de rede e E/S: switch, remota Modbus TCP, disjuntores-motor e contatores](guia/19-rede-es-3d.jpg)

A janela **Célula** (tecla **C**) repete as botoeiras, mostra os contadores, a pressão do ar e a velocidade das esteiras, e tem os sinais ao vivo com a rede de cada um.

![Janela Célula](guia/15-celula-janela.jpg)

No 3D dá para clicar nas botoeiras, no seletor, na emergência e na porta.

## 8. O ciclo do template da Omron

![Ciclo automático com o rastro da ponta](guia/16-ciclo.jpg)

| Programa | Tarefa | O que faz |
|---|---|---|
| `rob.monitor` | 5 | vigia a emergência e a tarefa 0; quando o CLP liga `i.ciclo.auto`, chama `rob.init` e executa `rob.main` na tarefa 0 |
| `rob.sinais` | 3 | lê o setup de produto (soft signals 2039 a 2041), ajusta a velocidade de monitor, liga `o.place.free` com o robô fora da zona (X ≤ 220) e encerra o pulso de `o.place.ok` |
| `rob.variaveis` | — | dá nome aos sinais (`o.sem.falhas = 2`, `i.ciclo.auto = 2034`…) |
| `rob.init` | — | velocidade, aceleração, ferramenta da garra, `ENABLE POWER` e calibração |
| `rob.move.safe` | — | sobe até a altura segura e vai para `safe.loc`; recusa se estiver em zona de risco |
| `rob.main` | 0 | laço: `rob.pick`, depois `rob.place` se o vacuostato confirmou |
| `rob.pick` / `rob.place` | — | aproxima, desce, atua a garra, recua; no place espera `i.place.ok` e `i.place.free` |
| `rob.grip` | — | liga ou desliga o vácuo |

Sinais do template:

| Sentido | Sinal | Nome no template | Para que serve |
|---|---|---|---|
| CLP → robô | soft 2033 | `i.estop.ok` | máquina sem emergência |
| CLP → robô | soft 2034 | `i.ciclo.auto` | parte máquina: mantém o ciclo |
| CLP → robô | soft 2035 | `i.place.ok` | pode depositar |
| CLP → robô | soft 2036 | `i.place.free` | zona de depósito livre |
| CLP → robô | soft 2037 | `i.high.speed` | 1 = `speed.high`, 0 = `speed.low` |
| CLP → robô | soft 2039–2041 | `i.setup.0/1/2` | produto em binário: 1 → pista 1, 2 ou 3 → pista 2, 4 → pista 3 |
| robô → CLP | 2 | `o.sem.falhas` | robô sem falhas |
| robô → CLP | 3 | `o.ciclo.auto` | ciclo em execução |
| robô → CLP | 4 | `o.place.ok` | pulso: peça depositada |
| robô → CLP | 5 | `o.place.free` | robô fora da zona de depósito |
| garra | 1 / 1001 | `o.close` / `i.vacuo.ok` | vácuo e vacuostato |

Se o ciclo parar com uma peça na garra (emergência, por exemplo), o `rob.move.safe` desliga o vácuo na posição segura e a peça cai na mesa: é o que o template faz. Tire a peça com **Tirar peças caídas**.

**AUTO START:** no ACE, abra **Save Configuration**, escolha `rob.monitor` e a tarefa 5 e clique em **Generate Auto Module**. Depois, em **Controller Settings › Configure › Configure System Settings**, marque **Auto Start**. Desligue e ligue os 24 VCC (janela Bancada): o controlador dá partida e executa sozinho.

## 9. Comunicação com o CLP

São **duas redes**, como numa célula de verdade, no mesmo IP do simulador:

| Rede | Quem | Papel do simulador | Porta | O que trafega |
|---|---|---|---|---|
| **EtherNet/IP** | o **robô** | adapter (o CLP é o scanner) | TCP 44818 / UDP 2222 | soft signals 2033–2048 e `q_int` (CLP → robô); saídas digitais 1–8, estado, posição, erro, soft signals 2001–2008 e `i_int` (robô → CLP) |
| **Modbus TCP** | o **processo** | servidor (o CLP é o cliente/mestre) | 502 | sensores, botoeiras e falhas (célula → CLP); motores, sinaleiros e velocidade das esteiras (CLP → célula) |

![Comunicação com o CLP](guia/17-comunicacao-clp.jpg)

**Por que soft signals?** O template da Omron já traz, no `rob.variaveis`, o bloco "Entradas softsignal" (2033 a 2041). No robô de verdade, a rede de campo entrega os dados do CLP ao programa eV+; aqui o CLP escreve esses soft signals pela EtherNet/IP e o programa lê com `SIG(i.ciclo.auto)`. As variáveis `q_int_1..4` e `i_int_1..4` e a função `FB.STATE` seguem o guia de fieldbus M130.

**Estado seguro:** se a EtherNet/IP cair (ou o CLP for para STOP), os soft signals 2033–2048 vão a zero e `FB.STATE` volta a 1. Se o Modbus cair, motores e sinaleiros desligam. Uma rede não mexe na outra.

**Sem CLP:** clique em **▶ Simular** (ou marque *CLP virtual* na janela Célula). Com o CLP virtual ligado, o CLP externo é ignorado.

### 9.1 Mapa de dados do robô (EtherNet/IP)

Conexão *Exclusive Owner*: **34 bytes** de entrada (T→O) e **10 bytes** de saída (O→T).

**Robô → CLP (o CLP lê)**

| Variável | Tipo | Posição | CODESYS | Significado |
|---|---|---|---|---|
| `Robo_Out1_Garra` | BOOL | T→O palavra 0, bit 0 | `%IX0.0` | Saída digital 1 do robô (XIO): vácuo da garra ligado (o.close) |
| `Robo_Out2_SemFalhas` | BOOL | T→O palavra 0, bit 1 | `%IX0.1` | Saída digital 2 do robô: robô sem falhas (o.sem.falhas do template) |
| `Robo_Out3_CicloAuto` | BOOL | T→O palavra 0, bit 2 | `%IX0.2` | Saída digital 3 do robô: ciclo automático em execução (o.ciclo.auto) |
| `Robo_Out4_PlaceOk` | BOOL | T→O palavra 0, bit 3 | `%IX0.3` | Saída digital 4 do robô: pulso de peça depositada (o.place.ok) |
| `Robo_Out5_PlaceFree` | BOOL | T→O palavra 0, bit 4 | `%IX0.4` | Saída digital 5 do robô: robô fora da zona de depósito (o.place.free) |
| `Robo_Out6` | BOOL | T→O palavra 0, bit 5 | `%IX0.5` | Saída digital 6 do robô (livre) |
| `Robo_Out7` | BOOL | T→O palavra 0, bit 6 | `%IX0.6` | Saída digital 7 do robô (livre) |
| `Robo_Out8` | BOOL | T→O palavra 0, bit 7 | `%IX0.7` | Saída digital 8 do robô (livre ou estado do High Power, conforme a configuração) |
| `Robo_HighPower` | BOOL | T→O palavra 0, bit 8 | `%IX1.0` | Robô com High Power ligado (servos energizados) |
| `Robo_Auto` | BOOL | T→O palavra 0, bit 9 | `%IX1.1` | Chave do Front Panel em Automático |
| `Robo_Estop` | BOOL | T→O palavra 0, bit 10 | `%IX1.2` | Cadeia de emergência do robô aberta |
| `Robo_Calibrado` | BOOL | T→O palavra 0, bit 11 | `%IX1.3` | Robô calibrado |
| `Robo_Tarefa0` | BOOL | T→O palavra 0, bit 12 | `%IX1.4` | Tarefa 0 do eV+ em execução (programa de movimento) |
| `Robo_In1001_Vacuo` | BOOL | T→O palavra 0, bit 13 | `%IX1.5` | Entrada digital 1001 do robô: vacuostato da garra (peça presa) |
| `Robo_EmMovimento` | BOOL | T→O palavra 0, bit 14 | `%IX1.6` | Robô executando um movimento |
| `Robo_ErroAtivo` | BOOL | T→O palavra 0, bit 15 | `%IX1.7` | Há erro de sistema ativo no robô (veja Robo_Erro) |
| `Robo_Soft2001` | BOOL | T→O palavra 1, bit 0 | `%IX2.0` | Soft signal 2001 do eV+ (o programa do robô liga com SIGNAL 2001) |
| `Robo_Soft2002` | BOOL | T→O palavra 1, bit 1 | `%IX2.1` | Soft signal 2002 do eV+ |
| `Robo_Soft2003` | BOOL | T→O palavra 1, bit 2 | `%IX2.2` | Soft signal 2003 do eV+ |
| `Robo_Soft2004` | BOOL | T→O palavra 1, bit 3 | `%IX2.3` | Soft signal 2004 do eV+ |
| `Robo_Soft2005` | BOOL | T→O palavra 1, bit 4 | `%IX2.4` | Soft signal 2005 do eV+ |
| `Robo_Soft2006` | BOOL | T→O palavra 1, bit 5 | `%IX2.5` | Soft signal 2006 do eV+ |
| `Robo_Soft2007` | BOOL | T→O palavra 1, bit 6 | `%IX2.6` | Soft signal 2007 do eV+ |
| `Robo_Soft2008` | BOOL | T→O palavra 1, bit 7 | `%IX2.7` | Soft signal 2008 do eV+ |
| `Robo_X` | INT | T→O palavra 2 | `%IW2` | Posição X da ferramenta, mm × 10 (2500 = 250,0 mm) |
| `Robo_Y` | INT | T→O palavra 3 | `%IW3` | Posição Y da ferramenta, mm × 10 |
| `Robo_Z` | INT | T→O palavra 4 | `%IW4` | Posição Z da ferramenta, mm × 10 |
| `Robo_Roll` | INT | T→O palavra 5 | `%IW5` | Giro (roll) da ferramenta, graus × 10 |
| `Robo_J1` | INT | T→O palavra 6 | `%IW6` | Junta 1, graus × 10 |
| `Robo_J2` | INT | T→O palavra 7 | `%IW7` | Junta 2, graus × 10 |
| `Robo_J3` | INT | T→O palavra 8 | `%IW8` | Junta 3 (eixo Z), mm × 10 |
| `Robo_J4` | INT | T→O palavra 9 | `%IW9` | Junta 4, graus × 10 |
| `Robo_VelMonitor` | INT | T→O palavra 10 | `%IW10` | Velocidade de monitor, % |
| `Robo_Progresso` | INT | T→O palavra 11 | `%IW11` | Percentual concluído do movimento atual (como STATE(10)) |
| `Robo_Erro` | INT | T→O palavra 12 | `%IW12` | Código do último erro do robô (negativo), 0 = nenhum |
| `i_int_1` | INT | T→O palavra 13 | `%IW13` | Variável externa do V+ i_int_1 (o programa do robô escreve, o CLP lê) |
| `i_int_2` | INT | T→O palavra 14 | `%IW14` | Variável externa do V+ i_int_2 |
| `i_int_3` | INT | T→O palavra 15 | `%IW15` | Variável externa do V+ i_int_3 |
| `i_int_4` | INT | T→O palavra 16 | `%IW16` | Variável externa do V+ i_int_4 |

**CLP → robô (o CLP escreve)**

| Variável | Tipo | Posição | CODESYS | Significado |
|---|---|---|---|---|
| `Robo_EstopOk` | BOOL | O→T palavra 0, bit 0 | `%QX0.0` | Soft signal 2033: máquina sem emergência (i.estop.ok) |
| `Robo_CicloAuto` | BOOL | O→T palavra 0, bit 1 | `%QX0.1` | Soft signal 2034: parte máquina, inicia e mantém o ciclo (i.ciclo.auto) |
| `Robo_PlaceOk` | BOOL | O→T palavra 0, bit 2 | `%QX0.2` | Soft signal 2035: autoriza depositar a peça (i.place.ok) |
| `Robo_PlaceFree` | BOOL | O→T palavra 0, bit 3 | `%QX0.3` | Soft signal 2036: zona de depósito livre (i.place.free) |
| `Robo_HighSpeed` | BOOL | O→T palavra 0, bit 4 | `%QX0.4` | Soft signal 2037: velocidade alta (i.high.speed) |
| `Robo_Soft2038` | BOOL | O→T palavra 0, bit 5 | `%QX0.5` | Soft signal 2038 (livre) |
| `Robo_Setup0` | BOOL | O→T palavra 0, bit 6 | `%QX0.6` | Soft signal 2039: seleção de produto, bit 0 (i.setup.0) |
| `Robo_Setup1` | BOOL | O→T palavra 0, bit 7 | `%QX0.7` | Soft signal 2040: seleção de produto, bit 1 (i.setup.1) |
| `Robo_Setup2` | BOOL | O→T palavra 0, bit 8 | `%QX1.0` | Soft signal 2041: seleção de produto, bit 2 (i.setup.2) |
| `Robo_Soft2042` | BOOL | O→T palavra 0, bit 9 | `%QX1.1` | Soft signal 2042 (livre) |
| `Robo_Soft2043` | BOOL | O→T palavra 0, bit 10 | `%QX1.2` | Soft signal 2043 (livre) |
| `Robo_Soft2044` | BOOL | O→T palavra 0, bit 11 | `%QX1.3` | Soft signal 2044 (livre) |
| `Robo_Soft2045` | BOOL | O→T palavra 0, bit 12 | `%QX1.4` | Soft signal 2045 (livre) |
| `Robo_Soft2046` | BOOL | O→T palavra 0, bit 13 | `%QX1.5` | Soft signal 2046 (livre) |
| `Robo_Soft2047` | BOOL | O→T palavra 0, bit 14 | `%QX1.6` | Soft signal 2047 (livre) |
| `Robo_Soft2048` | BOOL | O→T palavra 0, bit 15 | `%QX1.7` | Soft signal 2048 (livre) |
| `q_int_1` | INT | O→T palavra 1 | `%QW1` | Variável externa do V+ q_int_1 (o CLP escreve, o programa do robô lê) |
| `q_int_2` | INT | O→T palavra 2 | `%QW2` | Variável externa do V+ q_int_2 |
| `q_int_3` | INT | O→T palavra 3 | `%QW3` | Variável externa do V+ q_int_3 |
| `q_int_4` | INT | O→T palavra 4 | `%QW4` | Variável externa do V+ q_int_4 |

### 9.2 Mapa de dados do processo (Modbus TCP)

**Célula → CLP (o CLP lê)**

| Variável | Tipo | Endereço | CODESYS | Significado |
|---|---|---|---|---|
| `B1_PecaNoPick` | BOOL | Discrete input 0 (FC02) · 10001 | `%IX34.0` | Sensor fotoelétrico B1: peça parada no ponto de pega, no fim da esteira de entrada |
| `B2_ZonaPlace` | BOOL | Discrete input 1 (FC02) · 10002 | `%IX34.1` | Sensor fotoelétrico B2: há peça na zona de depósito da esteira de saída |
| `B3_SaidaPeca` | BOOL | Discrete input 2 (FC02) · 10003 | `%IX34.2` | Sensor fotoelétrico B3: peça passando no fim da esteira de saída (contagem) |
| `S1_Start` | BOOL | Discrete input 3 (FC02) · 10004 | `%IX34.3` | Botoeira S1 partida (NA): 1 enquanto pressionada |
| `S2_Stop_NF` | BOOL | Discrete input 4 (FC02) · 10005 | `%IX34.4` | Botoeira S2 parada (NF): 1 em repouso, 0 pressionada |
| `S3_Reset` | BOOL | Discrete input 5 (FC02) · 10006 | `%IX34.5` | Botoeira S3 reset (NA) |
| `S0_Emerg_NF` | BOOL | Discrete input 6 (FC02) · 10007 | `%IX34.6` | Emergência S0 da célula (NF): 1 destravada, 0 acionada |
| `SQ1_PortaFechada` | BOOL | Discrete input 7 (FC02) · 10008 | `%IX34.7` | Chave de segurança SQ1: 1 = porta da célula fechada |
| `Sel_Prod_b0` | BOOL | Discrete input 8 (FC02) · 10009 | `%IX35.0` | Seletor de produto, bit 0 (produto = 1 + b0 + 2·b1) |
| `Sel_Prod_b1` | BOOL | Discrete input 9 (FC02) · 10010 | `%IX35.1` | Seletor de produto, bit 1 |
| `SP1_ArOk` | BOOL | Discrete input 10 (FC02) · 10011 | `%IX35.2` | Pressostato SP1 da unidade de ar: 1 = ar comprimido na pressão (≥ 0,45 MPa) |
| `Q1_M1_Ok` | BOOL | Discrete input 11 (FC02) · 10012 | `%IX35.3` | Disjuntor-motor Q1 da esteira de entrada: 1 = armado |
| `Q2_M2_Ok` | BOOL | Discrete input 12 (FC02) · 10013 | `%IX35.4` | Disjuntor-motor Q2 da esteira de saída: 1 = armado |
| `Cont_Pecas` | INT | Input register 0 (FC04) · 30001 | `%IW18` | Peças entregues no fim da esteira de saída |
| `Cont_Descarte` | INT | Input register 1 (FC04) · 30002 | `%IW19` | Peças descartadas |
| `Pressao_Ar` | INT | Input register 2 (FC04) · 30003 | `%IW20` | Pressão do ar comprimido, MPa × 100 (55 = 0,55 MPa) |

**CLP → célula (o CLP escreve)**

| Variável | Tipo | Endereço | CODESYS | Significado |
|---|---|---|---|---|
| `M1_EsteiraEntrada` | BOOL | Coil 0 (FC15) · 00001 | `%QX10.0` | Motor M1: esteira de entrada (traz a peça até o ponto de pega) |
| `M2_EsteiraSaida` | BOOL | Coil 1 (FC15) · 00002 | `%QX10.1` | Motor M2: esteira de saída (leva a peça depositada) |
| `H1_Verde` | BOOL | Coil 2 (FC15) · 00003 | `%QX10.2` | Sinaleiro verde da coluna luminosa |
| `H2_Amarelo` | BOOL | Coil 3 (FC15) · 00004 | `%QX10.3` | Sinaleiro amarelo da coluna luminosa |
| `H3_Vermelho` | BOOL | Coil 4 (FC15) · 00005 | `%QX10.4` | Sinaleiro vermelho da coluna luminosa |
| `Vel_M1` | INT | Holding register 0 (FC16) · 40001 | `%QW6` | Velocidade da esteira de entrada, % (20 a 100; 0 = 100 %) |
| `Vel_M2` | INT | Holding register 1 (FC16) · 40002 | `%QW7` | Velocidade da esteira de saída, % (20 a 100; 0 = 100 %) |

Os endereços do CODESYS valem com o robô (EtherNet/IP) **primeiro** na árvore e o Modbus **depois**. São deduzidos, não foram conferidos num CODESYS de verdade: confira a aba *I/O Mapping*.

### 9.3 CODESYS, passo a passo

**Parte A: o robô (EtherNet/IP)**

1. No HUB, confira o IP do simulador (cartão do Robô SCARA) e o do CODESYS (192.168.100.10).
2. No CODESYS: *Tools › Device Repository › Install* e escolha o arquivo **i4L_SIM.eds** (baixe na janela Comunicação com o CLP).
3. Botão direito em *Device › Add Device › Ethernet*. Em *General*, escolha a placa da rede SIM-HUB.
4. Botão direito em *Ethernet › Add Device › EtherNet/IP Scanner*.
5. Botão direito no scanner › *Add Device* › **i4L-SIM robo**. Em *General*, digite o IP do simulador.
6. Em *Connections*, confira a conexão *Exclusive Owner*: 34 bytes T→O, 10 bytes O→T, RPI 20 ms.

**Parte B: o processo (Modbus TCP)**

7. Botão direito em *Ethernet › Add Device › Modbus TCP Master*.
8. Botão direito no mestre › *Add Device › Modbus TCP Slave*. IP do simulador, porta **502**.
9. Na aba *Modbus Slave Channel*, crie 4 canais, **nesta ordem**:
   - FC02 *Read Discrete Inputs*, offset 0, 16 bits
   - FC04 *Read Input Registers*, offset 0, 3 registradores
   - FC15 *Write Multiple Coils*, offset 0, 16 bits
   - FC16 *Write Multiple Registers*, offset 0, 2 registradores

**Parte C: o programa**

10. Crie uma *Global Variable List* chamada **GVL_SIM** e cole o conteúdo de **GVL_SIM.st**.
11. Crie o programa **PRG_Celula** e cole o conteúdo de **PRG_Celula.st**. Chame numa tarefa cíclica de 20 ms.
12. No simulador, **desmarque o CLP virtual** (janela Célula) e deixe o `rob.monitor` rodando na tarefa 5.
13. *Login* e *Start*. O chip do alto deve mostrar **CLP: EtherNet/IP ✓ Modbus ✓**.
14. Aperte **S1** no painel da célula e confirme o High Power.

Se a porta 502 estiver ocupada, o simulador usa a 5020 (a janela Comunicação com o CLP mostra a porta em uso).

### 9.4 O programa de exemplo

O `PRG_Celula.st` tem a mesma lógica do CLP virtual: memória do ciclo (S1/S2), esteira de entrada até o B1, esteira de saída no pulso `o.place.ok`, os soft signals para o robô, a coluna luminosa e a parada por falha do processo (SP1, Q1, Q2). A lógica foi validada no núcleo do simulador; o texto ST **não foi compilado num CODESYS de verdade**.

## 10. Testes com números

| Faça | Confira |
|---|---|
| Monitor: `DO READY` e depois `WHERE` (i4-350L) | J1 −44,42 · J2 88,83 · J3 10 · J4 44,42 e X 250 (flange em Z 222,5; com a garra de 60 mm, Z 162,5) |
| Chave em MANUAL e jog a 100 % | **ponta** no máximo a 250 mm/s (canto de baixo da cena) |
| Peça High Power e não aperte o botão | em 10 s o pedido expira |
| `DO MOVE TRANS(600,0,100,0,180,180)` | `*Location out of range*` (−610) |
| `DO MOVE #PPOINT(150,0,10,0)` | `*Position out of range* Jt 1` (−1002) |
| Execute `ex.ciclo.adept` com a velocidade de monitor em 100 % | tempo de ciclo perto do da tabela abaixo |
| Abra a porta com o ciclo rodando | `*E-STOP detected by robot*` (−643), LED vermelho, `Robo_Out2_SemFalhas` em 0 |
| CLP: escreva 1 em `Robo_CicloAuto` | o soft signal 2034 acende no IO Watcher |
| CLP: leia `Robo_X` com o robô em READY | 2500 (250,0 mm) |
| Clique em **▶ Simular** e conte 30 s | pelo menos 8 peças entregues (janela Célula) |
| Janela Célula: feche o registro de ar | em ~1 s o SP1 cai (pressão < 0,45 MPa), o ciclo para e o vermelho acende |
| CLP: escreva 50 em `Vel_M1` | a esteira de entrada anda na metade da velocidade |

Ciclo "Adept" (sobe 25, anda 305, desce 25 e volta, em linha reta com trajetória contínua):

| Modelo | Catálogo (sustentado) | Simulado com ACCEL 250 | Simulado com ACCEL 100 |
|---|---|---|---|
| i4-350L | 0.57 s | 0.63 s | 0.86 s |
| i4-450L | 0.57 s | 0.55 s | 0.86 s |
| i4-550L | 0.54 s | 0.55 s | 0.86 s |
| i4-550L (350 mm Z) | 0.54 s | 0.55 s | 0.86 s |

## 11. Missões

O botão **Missões** abre 13 desafios conferidos pelo próprio simulador, do primeiro High Power até o ciclo com o seu CLP.

## 12. Falhas para diagnóstico

**Do robô (janela Bancada, tecla B)**

![Janela Bancada](guia/18-bancada.jpg)

| Falha | O que acontece | Como achar |
|---|---|---|
| Lâmpada do High Power queimada | o High Power não liga | erro −924 no Monitor Window e no Event Log |
| Robô superaquecido | o High Power cai | erro −606, LED vermelho piscando |
| Baterias dos encoders | na próxima partida o robô perde a calibração | `*Robot not calibrated*`; digite `CALIBRATE` |
| Sem 24 VCC / sem 48 VCC | controlador apaga / High Power cai (−670) | LED apagado ou erro |

**Do processo (janela Célula, tecla C)**

| Falha | O que acontece | Como achar |
|---|---|---|
| Registro de ar fechado | a pressão cai, o SP1 vai a 0, a garra solta a peça, o CLP tira o ciclo e acende o vermelho | visor do SP1 no 3D, `SP1_ArOk`, `Pressao_Ar` |
| Disjuntor-motor Q1 ou Q2 desarmado | o contator fecha mas a esteira não gira | manopla virada no painel de rede e E/S, `Q1_M1_Ok` / `Q2_M2_Ok` |
| Sensor B1 desalinhado | a peça chega ao batente mas o CLP não vê; a esteira não para e o robô não é chamado | LED do B1 apagado com peça na frente |

### Códigos de erro do robô (manual I658, seção 5-4)

| Código | Mensagem |
|---|---|
| -400 | `*Aborted*` |
| -604 | `*Robot power off*` |
| -606 | `*Robot overheated*` |
| -610 | `*Location out of range*` |
| -643 | `*E-STOP detected by robot*` |
| -648 | `*Safety System Not Commissioned*` |
| -651 | `*RSC communications failure*` |
| -670 | `*RSC power failure*` |
| -924 | `*Front panel HIGH POWER lamp failure*` |
| -1002 | `*Position out of range* Jt` |
| -1003 | `*Time-out nulling errors* Mtr` |
| -1006 | `*Soft envelope error* Mtr` |
| -1007 | `*Motor stalled* Mtr` |
| -1009 | `*Safety System Fault* Code` |
| -1016 | `*Motor overheating* Mtr` |
| -1018 | `*Motor Amplifier Fault*` |
| -1021 | `*Duty-cycle exceeded* Mtr` |
| -1025 | `*Encoder Fault*` |
| -1027 | `*Hard envelope error* Mtr` |
| -1115 | `*Power system failure* Code` |
| -1200 | `*Fieldbus invalid configuration*` |
| -1201 | `*Fieldbus connection loss*` |
| -1202 | `*Fieldbus system initialization fault*` |
| -1203 | `*Fieldbus data is invalid*` |

## 13. O que é fiel e o que foi simplificado

| Assunto | Situação |
|---|---|
| Alcance, elos, curso, limites de J1/J2, velocidades das juntas, pesos, energia, READY, LED, Front Panel, timeout de 10 s, 250 mm/s em Manual, sinais 1–8 / 17–20 / 1001–1012 / 1017–1021, erros da seção 5-4 | **do manual I658-E-09 e do datasheet** |
| Programas `rob.*` | **do Guia Rápido do template**, com uma linha a mais em `rob.main` (`SIGNAL o.ciclo.auto`, marcada no código) |
| Z do World no plano de fixação; J4 ±360° (datasheet; o manual rev. 09 fala em ±300.000 voltas) | **interpretação** dos desenhos |
| Aceleração por junta, velocidade e aceleração em linha reta a 100 % | **não publicadas**: valores de simulação, calibrados para o ciclo Adept ficar perto do catálogo (tabela da seção 10) |
| Desenho 3D do robô | proporções do manual e das fotos do catálogo; detalhes dos conectores são ilustrativos |
| Pendant T20 | funções da apostila Nível 1; **o desenho e as telas são uma interpretação** (não havia foto nem o manual I601) |
| Tela "ACE" | organização do ACE 4 (árvore, editor, tarefas, monitor, E/S, jog, variáveis), sem copiar a aparência |
| eV+ | subconjunto das apostilas Nível 1 e 2 (lista na seção 6). Códigos de erro só onde a documentação enviada traz o número; os demais aparecem só com o texto |
| Tempo de partida do controlador | encurtado para 6 s |
| Rede de campo | no i4L real: EtherCAT ou PROFINET (guia M130), ou EtherNet/IP pelo ePLC Connect (guia P649). Aqui o robô fala EtherNet/IP com um desenho de dados **próprio do simulador** (EDS didático) e o processo fala Modbus TCP |
| Janela do ACE 4 | reprodução didática feita a partir do manual I633 e das telas do Guia Rápido: nomes, áreas e fluxo são os do ACE; ícones, cores exatas e as funções em cinza não |
| Realidade virtual | aproximações listadas na seção 15 |
| **Não simulado** | Sistema de Visão (Robot Vision Manager), PackManager, rastreamento de esteira por encoder, IO Blox, RS-232, comissionamento de segurança (Teach Restrict / E-Stop delay), arquivos no cartão SD, PROMPT e leitura de teclado no V+ |

## 14. Abrir, guardar e restaurar

- Pelo HUB: clique no cartão **Robô SCARA Omron i4L**. Sozinho: `INICIAR_SIMULADOR.bat`.
- Programas, variáveis e configurações ficam na pasta `data/` e voltam ao reabrir. Quem instalou a versão 1.0 começa com o workspace de fábrica novo (os sinais do CLP mudaram para soft signals).
- **Restaurar programas e variáveis de fábrica**: janela Bancada. **Restaurar original** do HUB apaga tudo, inclusive o que a tela guardou no navegador.

## 15. Realidade virtual no celular

Com um celular e um óculos simples (tipo **VR Box**), o aluno entra na célula: o mesmo robô e as mesmas esteiras da tela, se mexendo ao vivo. O celular **só observa**: nada do que se faz de óculos comanda o robô ou a célula, então dá para usar no meio da aula, com o ciclo rodando.

**O que precisa:** um celular com giroscópio (quase todos têm), um óculos tipo VR Box e o celular no **mesmo Wi-Fi** do computador do simulador. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### 15.1 Entrar

1. No simulador, clique em **Realidade virtual** (na barra de botões do 3D). Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: *pelo olhar* (sem nada na mão) ou *pelo teclado ou mouse deste PC*. A escolha vai dentro do QR Code.
3. Aponte a câmera do celular para o QR Code e abra o endereço (começa com `https://` e termina na porta **8480**).
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** → **Continuar**. No iPhone: **Mostrar detalhes** → **visitar este site**. Esse aviso aparece uma vez por celular.
5. Na tela de preparo, espere as luzes ficarem verdes e toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação** quando ele perguntar.
6. Deite o celular, encaixe no óculos e olhe em volta: a cena acompanha a cabeça.

![Janela do QR Code na tela do PC](guia/24-vr-janela-qr.jpg)

![Tela de preparo no celular](guia/25-vr-preparo.jpg)

![Os dois olhos dentro do óculos](guia/26-vr-dois-olhos.jpg)

Sem óculos também funciona: **Ver sem óculos** mostra uma imagem só, e arrastar o dedo (ou mover o celular) olha em volta.

### 15.2 Comandar pelo olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu. Fique olhando um botão por **1 segundo** para escolher. Olhar reto para baixo não escolhe nada (o meio do menu é um vão), e o botão que já estava na mira quando o menu abriu só vale depois que o olhar sai e volta.

| Botão | O que faz |
|---|---|
| Próximo ponto | vai para o próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações (fica à sua esquerda: vire um pouco a cabeça). Começa oculto |
| Andar / Parar | anda para onde você olha (1,2 m/s) até escolher **Parar**. Com o menu aberto, espera parado |
| Recentrar | põe a cena de novo à sua frente (andando livre, vira para o robô) |
| Etiquetas | mostra ou oculta as etiquetas no ar (robô, esteiras, painel do CLP) |
| Área do robô | mostra no ar a **área de trabalho** do i4L: até onde a garra alcança |

![Menu do olhar](guia/27-vr-menu-olhar.jpg)

![Área de trabalho do robô vista de óculos](guia/28-vr-area-trabalho.jpg)

### 15.3 Pelo teclado e mouse do computador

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

**Mesa de comandos:** os botões do equipamento dentro do óculos, em qualquer ponto. Pelo computador, tecla **C**. Pelo olhar, baixar um pouco a cabeça e ficar olhando **Comandos**. O que a pessoa aperta lá é apertado na tela do PC, de verdade.

### 15.4 Pontos de observação

| Ponto | Onde | Altura |
|---|---|---|
| 1 | Frente da célula, visão geral (onde a pessoa começa) | em pé |
| 2 | Painel do operador (CLP) | em pé |
| 3 | De frente para o robô | olhos a 1,5 m do chão |
| 4 | Entrada das peças | em pé |
| 5 | Saída e descarte | em pé |
| 6 | Painel de rede e E/S | olhos a 1,9 m do chão |
| 7 | Do alto | olhos a 3,6 m do chão |

### 15.5 Espelho do óculos

Quando alguém entra de óculos, aparece na tela do PC o botão **Ver o que o óculos vê**. A cena do PC passa a ser desenhada da cabeça da pessoa: a turma acompanha no projetor. A faixa no canto de baixo diz o ponto e o comando; **Sair do espelho** devolve a câmera de antes. Com dois ou mais óculos, a faixa deixa escolher qual mostrar. A tecla **P** esconde a faixa junto com as outras barras.

![Espelho do óculos na tela do PC](guia/29-vr-espelho.jpg)

### 15.6 Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A janela diz que a realidade virtual não iniciou | a porta 8480 está em uso por outro programa; a janela mostra o motivo |

### 15.7 O que é aproximação

- sem correção da distorção das lentes; o campo de visão é estimado pelo tamanho da tela (dá para ajustar);
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- o óculos mostra o estado com o atraso da rede (imperceptível no teste daqui; não medido num Wi-Fi de escola);
- o galpão (paredes, cobertura e luminárias) só aparece de óculos e no espelho; na tela do PC a câmera olha de fora, como antes;
- a área de trabalho é o envelope do catálogo desenhado na mesa, como no botão **Envelope** da tela do PC; não é uma zona de segurança configurada.

## 16. Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Cliquei em Simular e não partiu | emergência travada, porta aberta ou robô não calibrado | leia o aviso ao lado do botão; solte a emergência, feche a porta ou digite `CALIBRATE` |
| O High Power não liga | não apertou o botão piscante em 10 s; emergência; lâmpada queimada | veja o Event Log; refaça o pedido |
| `*COMP mode disabled*` | o T20 está fora do modo COMP | no T20, volte para COMP |
| O programa para em `WAIT` no `rob.place` | o CLP não deu `i.place.ok` e `i.place.free` (2035 e 2036) | veja o IO Watcher; confira a esteira de saída e o B2 |
| O robô não parte com S1 | `rob.monitor` não está rodando, ou o CLP não escreve o 2034 | Task Manager: tarefa 5; IO Watcher: 2034 |
| Chip **EtherNet/IP ✗** | scanner sem conexão, EDS errado ou tamanho diferente de 34/10 bytes | confira IP, EDS e a conexão |
| Chip **Modbus ✗** | IP, porta ou canais errados | porta 502 (ou 5020), 4 canais na ordem do item 9.3 |
| Os valores chegam trocados no CODESYS | a ordem dos equipamentos na árvore mudou os endereços | confira o *I/O Mapping* e ajuste os `AT` da GVL |
| Esteira comandada e parada | disjuntor-motor desarmado | janela Célula, falhas do processo |
| O robô bate (−1007) | location errada ou altura de aproximação pequena | confira `pick.loc`, `place.loc[]`, `ap.pick`, `ap.place` |
| Tecla F5 recarregou a página | o foco estava fora do editor | clique no editor antes de usar F5/F10/F11 |
