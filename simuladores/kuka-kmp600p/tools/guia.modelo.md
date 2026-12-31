# KUKA KMP 600P com KUKA.AMR Fleet: guia passo a passo

Um robô móvel autônomo (AMR) KUKA KMP 600P trabalha numa fábrica em 3D. Você programa o CLP que conversa com o gerenciador de frota: as chamadas do robô, a liberação de cada estação, a porta automática e o muting da célula.

![A fábrica com o AMR levando um contentor](guia/01-visao-geral.jpg)

**Para quem é:** quem vai programar o CLP (CODESYS) e quer entender como um AMR real se integra a uma fábrica. O robô, a segurança e o Fleet seguem os manuais da KUKA. O programa do CLP é com você.

Versão do simulador: {{VERSAO}}. Fontes: *Série KMP 600P, instruções de operação (BA KMP 600P series V1, 20.01.2026)* e *KUKA.AMR Fleet 2.16 (V1, 06.08.2026)*.

## 1. O robô em uma página

![A KMP 600P na estação de carregamento, vista de frente](guia/02-kmp-frente.jpg)

A KMP 600P é uma plataforma diferencial: duas rodas de acionamento no centro e quatro rodízios. Ela anda para a frente, de ré e gira no lugar. Entra embaixo do rack, levanta 80 mm e leva.

| Dado do manual | Valor | Onde aparece no simulador |
|---|---|---|
| Dimensões | 980 × 686 × 270 mm, 163 kg | modelo 3D em escala |
| Carga | 600 kg | massa de cada rack na aba Bancada |
| Velocidade | 2,0 m/s sem carga · 1,5 m/s com carga | limite automático pela detecção de carga |
| Aceleração | 0,8 m/s² sem carga · 0,6 m/s² com carga | rampas do movimento |
| Giro | 35 °/s | giro no lugar em cada curva |
| Elevação | 80 mm em 3 s | "Atenção, levantando" |
| Precisão por código QR | ±5 mm e ±0,5° | parada nos nós |
| Bateria | LiFePO4, 48 V, 24 Ah, 1152 Wh | aba AMR e touchscreen |
| Autonomia | 8,5 h sem carga · 5,5 h com carga plena | consumo da bateria |
| Recarga | 12 A, menos de 2 h | estação de carregamento |
| Segurança | 2 scanners a laser (360°), câmeras 3D, 4 botões de emergência, para-choque | campos de proteção desenhados no piso |

![A traseira da KMP: painel de operação, porta de carregamento e os dois botões de emergência](guia/03-kmp-tras.jpg)

O que cada parte faz:

- **Scanners a laser** (cantos dianteiro esquerdo e traseiro direito): enxergam um plano a 170 mm do piso. Se algo entra no campo de proteção, a KMP para.
- **Câmeras 3D** (frente e traseira): enxergam obstáculos até 4 m. A KMP reduz a velocidade antes de o campo ser violado.
- **Câmera voltada para baixo**: lê os códigos QR do piso. É assim que ela sabe onde está.
- **Câmera voltada para cima**: lê o código QR embaixo do rack e confere se é o rack certo.
- **Interruptores de proximidade na placa de carga**: sentem a chapa metálica do rack. Com carga, o limite cai para 1,5 m/s e os campos mudam.
- **Fitas de LED nos quatro lados**: mostram o estado (tabela na seção 9).

![Vista de cima: a placa de carga com a câmera no centro e os interruptores de proximidade](guia/03b-kmp-cima.jpg)

## 2. A fábrica e os processos

![Mapa de nós do layout M001](guia/mapa.svg)

O AMR navega por **códigos QR de piso**. Cada nó tem um número, um código no Fleet (`M001-A001-25`) e um código QR com a coordenada em milímetros (`12400AA3750`, como no manual da KMP, 5.7). Entre os nós há códigos QR a cada 1,2 m.

Quatro processos usam o mesmo robô:

| Processo | O que acontece | Fluxo de trabalho | O que o CLP faz |
|---|---|---|---|
| **Linha de montagem** (LM1) | A esteira traz uma carcaça de bomba a cada 8 s. No posto 1 o robô KR 10 coloca a tampa do kit, no posto 2 a parafusadeira automática de 4 fusos aperta os parafusos, no posto 3 a câmera confere. Cada produto consome um kit do rack. Um rack dura 12 min. | **W01**: leva o rack vazio ao supermercado e traz um cheio | chama o AMR, destrava o rack, para a esteira sem kit |
| **Injetora** (INJ1) | Um ciclo de 12 s por tampa. O molde abre, o robô cartesiano de extração tira a peça (3 s) e a solta na esteira de saída (2 s), que descarrega no contentor. Ele enche em 12 min. | **W02**: leva o contentor cheio à expedição e traz um vazio | chama o AMR, para a injetora e espera a esteira esvaziar |
| **Célula robotizada** (CEL1) | O robô GP25, com garra dupla, pega a peça bruta na bandeja, troca pela pronta na morsa do centro de usinagem e devolve a pronta no mesmo ninho (12 s). A máquina usina 33 s. Uma bandeja de 16 peças dura 12 min. | **W03**: troca a bandeja vazia por uma cheia | chama o AMR, põe o robô em casa, faz o muting da cortina |
| **Porta automática** (PT1) | Separa a produção da expedição. Abre em 3 s. | no caminho do W02 | abre, confirma aberta, fecha com o vão livre |

Há um quinto processo que não depende do AMR nem do CLP: a **bancada colaborativa BC1**, perto da parede sul. Nela o robô UR5e aparafusa 4 bombas por vez (16 parafusos em 28 s) e espera a troca das peças. Cada robô tem o seu processo e o seu espaço: o KR 10 fica na linha, o GP25 na célula, a 4 m dele, e o UR5e na bancada, a 10 m da linha.

O supermercado repõe um rack vazio em 20 s e a expedição esvazia um contentor em 25 s. Na fábrica real isso é trabalho dos operadores de logística.

### Os robôs dos processos

Além do AMR, quatro robôs trabalham na fábrica. Os três articulados são os mesmos modelos dos simuladores de robô do HUB (as malhas de código aberto dos fabricantes). Use os botões **GP25**, **KR 10**, **UR5e** e **Extração** no alto da cena para ver cada um de perto.

| Robô | Onde | O que faz | Quem manda nele |
|---|---|---|---|
| **R-01**, Yaskawa MOTOMAN GP25 (25 kg, 1,73 m) | célula, sobre pedestal, dentro do gradil | troca a peça na morsa com a garra dupla: a garra A leva a bruta, a garra B traz a pronta | `CEL_RoboHabilita`. Para na hora com a cortina de luz interrompida sem muting ou com emergência |
| **R-02**, KUKA KR 10 R1100-2 (10 kg, 1,1 m) | posto 1 da linha, enclausurado em policarbonato | pega a tampa no alimentador vibratório com a ventosa e coloca na carcaça com a esteira andando | a esteira (`LM_EsteiraLiga`) e a presença de kit no rack |
| **R-03**, Universal Robots UR5e (5 kg, 0,85 m) | bancada colaborativa BC1, perto da parede sul, sem gradil por ser colaborativo | aperta os 4 parafusos de cada uma das 4 bombas da bancada; o alimentador sopra os parafusos pela mangueira | controlador próprio: roda sozinho, sem ligação com o CLP nem com o AMR |
| **X-01**, cartesiano de 3 eixos | em cima da injetora | entra no molde aberto, tira a tampa com ventosas e solta na esteira de saída | o ciclo da injetora (`INJ_Habilita`) |

![O GP25 (R-01) trocando a peça no centro de usinagem](guia/12c-robo.jpg)

![O KR 10 (R-02) colocando a tampa com a esteira em movimento](guia/10b-scara.jpg)

![O UR5e (R-03) aparafusando na bancada colaborativa BC1, sem gradil](guia/10c-cobot.jpg)

![O robô de extração (X-01) dentro do molde aberto](guia/11c-extracao.jpg)

O que é modelo e o que é desenho: o núcleo calcula as fases e os tempos (a peça fica 3 s com o X-01, o R-01 leva 12 s por troca, o produto ganha a tampa ao passar pelo posto 1). O movimento dos eixos na tela segue essas fases, com a cinemática de cada robô. Aqui eles não têm programa próprio para editar: quem você programa é o CLP. Para programar o KR 10, o GP25 ou o UR5e, abra o simulador de cada um no HUB. Garras, ventosa, parafusadeira e o X-01 são desenho deste simulador. A origem e a licença de cada modelo estão em `public/modelos/LEIA-ME.txt`.

A caixa **Qualidade**, no alto da cena, liga a sombra de contato (oclusão de ambiente). Se o desenho cair abaixo de uns 24 quadros por segundo, ela se desliga sozinha, avisa na tela e continua desligada nas próximas vezes. Para ligar de novo, marque a caixa.

No piso, tudo o que foi desenhado (postos, bancada colaborativa, gabinete do robô, secador, estantes, porta-paletes) existe também para os scanners do AMR.

![A linha de montagem com o rack de kits ao lado do posto](guia/10-linha.jpg)

![A injetora descarregando no contentor, com o AMR embaixo](guia/11b-injetora-rack.jpg)

![O AMR entrando na célula com o muting da cortina de luz ativo](guia/12-celula.jpg)

![A porta automática aberta para o AMR passar com o contentor](guia/09b-porta-rack.jpg)

**Números que valem decorar** (medidos no simulador, com o programa de exemplo):

| Fluxo | Tempo | Distância |
|---|---|---|
| W01 · abastecer a linha | {{DUR_W01}} s | {{DIST_W01}} m |
| W02 · retirar o produto da injetora | {{DUR_W02}} s | {{DIST_W02}} m |
| W03 · abastecer a célula | {{DUR_W03}} s | {{DIST_W03}} m |

Os três juntos somam uns 9 minutos e cada estação pede o robô a cada 12 minutos. Um AMR dá conta, mas com pouca folga. Em 30 minutos de produção o simulador mediu {{KPI_MONT}} produtos montados, {{KPI_PECAS}} peças injetadas, {{KPI_CEL}} peças na célula, {{KPI_JOBS}} jobs completos e a linha parada {{KPI_PARADA}} s ({{KPI_PARADA_PCT}} % do tempo, durante as trocas de rack).

### Tabela de nós

{{TAB_NOS}}

## 3. Quem é quem na rede

![Arquitetura: CLP servidor, Fleet cliente, AMR e API](guia/rede.svg)

| Equipamento | IP | Papel |
|---|---|---|
| CODESYS (CLP) | 192.168.100.10 | **servidor** Modbus TCP, porta 502 (Modbus TCP Slave Device) |
| KUKA.AMR Fleet (este simulador) | cliente, sem IP próprio | **cliente** Modbus TCP: escreve os bits e as palavras, lê as saídas do CLP |

No Fleet de verdade, quem fala com CLPs, portas e elevadores é o serviço **ECS**. Ele é o mestre (cliente) Modbus e o CLP é o escravo (servidor). A leitura é periódica: o padrão é 1000 ms e o mínimo é 200 ms (manual do Fleet, 5.14.6.1). O simulador usa 200 ms.

Isso tem uma consequência prática: **um pulso de 20 ms no CLP o Fleet não vê**. Todo sinal para o Fleet precisa durar mais que a varredura. O programa de exemplo memoriza a chamada até o robô chegar.

## 4. O padrão que se repete: pede → libera

![Diagrama de tempo do pedido e da liberação](guia/pede-libera.svg)

Antes de entrar numa zona controlada pelo CLP, o AMR para no **nó de espera** e o Fleet sobe um pedido. O CLP prepara a estação e responde com a liberação. O pedido fica em 1 enquanto o AMR estiver na zona e cai quando ele sai.

| Zona | Nó de espera | O Fleet pede | O CLP prepara | O CLP libera |
|---|---|---|---|---|
| Porta | 5 ou 6 | `AMR_PedePorta` | abre a porta até `PT_FC_Aberta` | `Libera_Porta` |
| Linha | 16 | `AMR_PedeLinha` | solta a trava do rack (`LM_Trava` = 0) | `Libera_Linha` |
| Injetora | 18 | `AMR_PedeInjetora` | para a injetora e espera 6 s | `Libera_Injetora` |
| Célula | 17 | `AMR_PedeCelula` | robô em casa e `CEL_Muting` = 1 | `Libera_Celula` |

Enquanto a liberação não vem, o job fica em **Waiting (25)** e a mensagem diz qual sinal falta. O AMR não entra sozinho.

O que acontece quando o programa erra (é assim que se aprende):

| Erro no programa | O que o simulador mostra |
|---|---|
| Liberar a porta antes de ela abrir toda | o scanner vê a folha: fita roxa, AMR parado diante da porta |
| Fechar a porta sem olhar a fotocélula | "A porta fechou sobre o AMR": porta em falha até o reset em S3 |
| Liberar a linha com o rack travado | erro de elevação no AMR, job em aviso (50), precisa de reset e "Recuperar" |
| Liberar a injetora com a esteira cheia | peças caem no chão (indicador na aba Bancada) |
| Liberar a célula sem muting | a cortina de luz atua, o robô da célula para e a torre fica vermelha |
| Habilitar o robô com o AMR dentro da célula | aviso de condição insegura no diário |
| Pulso de chamada curto demais | o Fleet não vê e nenhum job é criado |

![Fluxo W01 medido no simulador](guia/g-w01.png)

No gráfico: o B1 memoriza `Chama_Linha`. O AMR chega ao nó 16 aos 33 s e sobe `AMR_PedeLinha`. O CLP solta a trava, espera 1 s e libera. A esteira para porque o rack vai sair. O AMR volta com o rack cheio aos 167 s, pede de novo e entra. Quando ele sai, o pedido cai, a trava fecha e a esteira religa.

## 5. Mapa de dados: variáveis e endereços

São {{N_TAGS}} variáveis, **uma por sinal, cada uma no seu endereço**. Não há vetores nem REAL. O que tem casa decimal viaja como inteiro × 100 (8650 = 86,50 %).

No CODESYS, o Modbus TCP Slave Device põe as áreas em sequência:

- Holding registers em `%IW0`. Coils logo depois, a partir de `%IX{{IX0}}.0`.
- Input registers em `%QW0`. Discrete inputs logo depois, a partir de `%QX{{QX0}}.0`.

### Simulador → CLP: bits (coils, o simulador escreve com FC15)

{{TAB_BITS_SIM}}

### Simulador → CLP: palavras (holding registers, FC16)

{{TAB_PAL_SIM}}

### CLP → simulador: bits (discrete inputs, o simulador lê com FC2)

{{TAB_BITS_CLP}}

### CLP → simulador: palavras (input registers, FC4)

{{TAB_PAL_CLP}}

A mesma tabela está na aba **CLP** da tela, com o valor ao vivo e o botão **Copiar tabela**.

![Aba CLP: conexão e tabela de variáveis com o valor ao vivo](guia/08-clp.png)

## Parte 1: HUB e simulador

1. Abra o **HUB de Simuladores**.
2. Em **Dispositivos**, ache o cartão **AMR KMP 600P com KUKA.AMR Fleet** e clique em **Iniciar**.
3. A tela abre com o AMR **desligado** na estação de carregamento. Ligar é com o operador, como na fábrica.

### Ligar a KMP (manual 8.1 e 8.2)

![Painel de operação da traseira da KMP, na aba AMR](guia/04-painel.png)

1. Na aba **AMR**, clique no botão **Stand-by**. A luz dele acende.
2. Clique em **Iniciar**. A fita de LED fica **amarela** por 6 s: é a inicialização.
3. Quando a luz do **Iniciar** começar a piscar, confira o interruptor de modo em **Automático** e clique em **Iniciar** de novo.
4. A fita fica **verde**: modo automático, parada e posicionada sobre o código QR.

**Confira:** o topo da tela mostra `Fleet: Idle (3)` e `Automático`.

### Conhecer a fábrica sem CLP: o botão Demonstração

Para ver a fábrica funcionando antes de programar, o simulador traz um **CLP virtual** com o programa já pronto. É o mesmo programa do arquivo `PRG_AMR.st`.

1. Clique em **▶ Demonstração**, o botão verde no topo da tela.
2. Na janela, clique em **Começar a demonstração**.
3. Espere uns 10 segundos. O aviso no meio da cena mostra o passo em andamento.

![A janela da demonstração, com os cinco passos](guia/27-demonstracao.png)

O simulador faz sozinho, na ordem, o que você faria à mão:

| Passo | O que acontece |
|---|---|
| 1 | Liga o CLP virtual (127.0.0.1) e conecta nele por Modbus TCP. |
| 2 | Solta as emergências (S0 e as da KMP) e tira as falhas de teste da aba Bancada. |
| 3 | Liga a KMP: stand-by, Iniciar, 6 s de inicialização e modo automático. Bateria abaixo de 35 % vai para 80 %. |
| 4 | Dá um pulso em **S1**: a torre fica verde, a esteira e a injetora partem. |
| 5 | Dá um pulso em **B1**: o AMR sai da estação e faz o fluxo W01. |

![A demonstração no passo 3: a KMP inicializando, com a fita amarela](guia/27b-demonstracao-preparando.jpg)

**Confira:** o botão do topo passa a mostrar `■ Demonstração ligada` e o primeiro chip mostra `CLP demo`. Daí em diante as estações chamam o AMR sozinhas.

Para sair, clique no mesmo botão e em **Sair da demonstração**. O CLP virtual desliga, as saídas vão para o estado seguro e a KMP continua ligada.

Três avisos:

- A demonstração é só para mostrar o simulador. Na aula, quem programa as chamadas, as liberações, a porta e o muting é o aluno, no CLP dele (partes 2 a 5).
- Se o seu CLP estiver conectado, a demonstração o desconecta enquanto estiver ligada.
- Soltar a emergência sozinho é comodidade do simulador. Numa fábrica, emergência só se rearma no local, por uma pessoa, depois de conferir a causa.

### Fazer o mesmo à mão

1. Ligue a KMP, como na seção acima.
2. Na aba **CLP**, clique em **Ligar CLP de demonstração**. Só o CLP virtual liga; o resto é com você.
3. Abra o **Painel QC-01** (canto de cima da cena) e dê um pulso em **S1**. A torre fica verde, a esteira e a injetora partem.
4. Dê um pulso em **B1**. O AMR sai da estação e faz o fluxo W01.

![Painel QC-01 e botoeiras de chamada](guia/16-painel-qc.png)

Os mesmos botões existem na cena 3D: na coluna de comando QC-01 e nas botoeiras azuis de cada estação. Botão de pulso: segure o clique.

![A coluna de comando QC-01 na fábrica](guia/17-coluna.jpg)

## Parte 2: CODESYS, a rede passo a passo

1. No CODESYS, crie um projeto padrão com o **CODESYS Control Win V3 x64** e linguagem **ST**.
2. Na árvore, clique com o botão direito em **Device** → **Add Device** → **Ethernet Adapter** → **Ethernet**.
3. Dê dois cliques no **Ethernet**. Em **Network interface**, clique em **...** e escolha a placa **SIM-HUB** (192.168.100.10).
4. Clique com o botão direito no **Ethernet** → **Add Device** → **Modbus** → **Modbus TCP Slave Device** → **Modbus TCP Slave Device**.
5. Dê dois cliques nele. Na aba de configuração, preencha:

| Campo | Valor |
|---|---|
| Slave port | 502 |
| Unit ID | 1 |
| Holding registers (%IW) | {{SL_H}} |
| Input registers (%QW) | {{SL_I}} |
| Coils (marque **Discrete Bit Areas**) | {{SL_C}} |
| Discrete inputs | {{SL_D}} |

6. Abra a aba **Modbus TCP Slave Device I/O Mapping** e confira os endereços iniciais: holding em `%IW0`, coils em `%IB{{IX0}}`, input em `%QW0`, discrete em `%QB{{QX0}}`. Se forem outros, ajuste os `AT` da GVL.
7. No canto de baixo da mesma aba, em **Always update variables**, escolha **Enabled 1**.

## Parte 3: GVL e I/O Mapping

1. Na aba **CLP** do simulador, baixe o arquivo **GVL_SIM.st**.
2. No CODESYS: botão direito em **Application** → **Add Object** → **Global Variable List**, nome `GVL_SIM`.
3. Apague o conteúdo e cole o do arquivo. Cada variável já está presa ao endereço com `AT`. Não precisa mapear nada à mão.

```
{{GVL_ST}}
```

## Parte 4: programa em ST

1. Baixe o **PRG_AMR.st** na aba CLP.
2. No CODESYS: **Add Object** → **POU**, nome `PRG_AMR`, tipo **Program**, linguagem **ST**. Cole a parte de cima (até `END_VAR`) na declaração e o resto no corpo.
3. Em **Task Configuration** → **MainTask**, ponha o intervalo em **20 ms** e adicione a chamada de `PRG_AMR`.
4. **Build**, depois **Login** e **Start**.

```
{{PRG_ST}}
```

### Bloco a bloco

| Bloco | O que faz | Por que é assim |
|---|---|---|
| 0. Sistema | Selo com S1, S2 (NF) e S0 (NF). Vigia o `HB_Fleet`. Soma o `HB_CLP`. | Botão de parada e emergência são NF: fio rompido derruba. O heartbeat mostra para cada lado que o outro está vivo. |
| 1. Porta | Abre com o pedido, libera só no fim de curso, fecha 2 s depois com a fotocélula livre. | Liberar com a porta a meio curso faz o scanner parar o AMR. Os dois contatores nunca juntos. |
| 2. Linha | Memoriza a chamada, destrava o rack, espera 1 s e libera. Para a esteira sem kit. | A chamada memorizada dura mais que a varredura do Fleet. A trava protege o rack em produção. |
| 3. Injetora | Para a injetora com o pedido e libera 6 s depois. | A última peça leva 3 s com o robô de extração e 2 s na esteira de saída. |
| 4. Célula | Desabilita o robô com o pedido, faz muting com o robô em casa, libera 0,5 s depois. | Muting só vale com o robô parado. Sem ele a cortina derruba a célula. |
| 5. Sinalização | Torre, sirene de 3 s na falha, pausa da frota na emergência. | `Frota_Pausa` é o jeito de o CLP parar o AMR, que é outra máquina. |

**Os porquês que mais pegam:**

- **Borda de subida (R_TRIG)** nas botoeiras e nos sensores: sem ela, segurar o botão cria chamadas sem fim.
- **A chamada cai quando o `AMR_Pede…` sobe**, não por tempo. Assim o CLP sabe que o Fleet entendeu.
- **`DadosOk`**: no primeiro ciclo os contatos NF ainda chegam em 0. Sem esse cuidado a sirene toca ao ligar.
- **Estado seguro**: se a rede cair ou o `HB_CLP` parar por 3 s, o simulador zera todas as saídas do CLP. Porta, esteira, injetora e robô param e nenhuma liberação vale.

### Conectar

1. No simulador, abra **Comunicação com o CLP**.
2. Confira o endereço `192.168.100.10 : 502`, Unit ID 1, e clique em **Conectar ao CLP**.
3. **Confira:** `HB_Fleet` e `HB_CLP` contando no passo 4 da janela. O topo da tela mostra `CLP 192.168.100.10:502` em verde.

![Assistente de comunicação com o CLP](guia/15-assistente.png)

## Parte 5: testar

| Ação | Resultado esperado |
|---|---|
| Pulso em S1 | `H1_Verde` = 1, esteira da linha e injetora em marcha |
| Aba Fleet, clique no nó 7 do mapa | o AMR para no nó 5, `AMR_PedePorta` = 1, a porta abre em 3 s, `Libera_Porta` = 1, ele passa e a porta fecha 2 s depois |
| Pulso em B1 | `Chama_Linha` = 1 e lâmpada azul acesa; job W01 criado com origem DEVICE; fim em cerca de {{DUR_W01}} s |
| Esperar o contentor encher (ou pulso em B2) | job W02; o AMR atravessa a porta duas vezes com o contentor; cerca de {{DUR_W02}} s; nenhuma peça no chão |
| Pulso em B3 | job W03; lâmpada branca de muting acesa na entrada; a célula não entra em falha; cerca de {{DUR_W03}} s |
| Corpo de prova 3 m à frente do AMR (aba Bancada) | reduz por níveis, para com a fita roxa a uns 0,5 m e segue quando você tira |
| Botão de emergência do AMR | para a 1,25 m/s², fita vermelha, `AMR_Falha` = 1, torre vermelha e sirene por 3 s |
| Soltar a emergência e segurar o Reset 2 s | a missão continua do ponto onde parou |
| S0 no painel | `Frota_Pausa` = 1: o AMR para onde está; esteira, injetora, robô e porta param |
| Parar o CLP (Stop no CODESYS) | em 3 s o simulador avisa "HB_CLP parado" e zera as saídas |

## 6. Segurança do AMR: o que o simulador reproduz

### Campos de proteção por velocidade (manual 3.4.2)

![Os quatro campos de proteção, em escala](guia/campos.svg)

Quanto mais rápido, maior o campo. A KMP escolhe o nível pela velocidade e pelo estado de carga:

{{TAB_CAMPOS}}

A última coluna mostra por que os campos têm esse tamanho: a distância de parada sempre cabe dentro do campo.

![O campo de proteção desenhado no piso, com o AMR a 1,2 m/s](guia/14-campo.jpg)

Marque **Campos** no canto da cena para ver o campo no piso. Laranja: normal. Roxo: obstáculo na trajetória. Vermelho: campo violado. Azul: AppCase.

### Obstáculo parado: a KMP reduz e espera

![Obstáculo no corredor](guia/g-obstaculo.png)

As câmeras 3D veem o obstáculo a 4 m. A navegação reduz a velocidade para um nível cujo campo ainda cabe até o obstáculo. Parada, a KMP fica com a fita **roxa** e fala "Obstáculo à frente". Quando o caminho libera, ela segue sozinha.

![Corpo de prova no corredor: fita roxa e o AMR aguardando](guia/14b-obstaculo.jpg)

### Obstáculo que aparece dentro do campo: parada de segurança 1

![Parada de segurança](guia/g-parada.png)

Se algo entra direto no campo (alguém atravessa na frente), o scanner reage em 368 ms e a KMP freia a 1,25 m/s². A navegação já começa a reduzir antes disso, porque as câmeras também viram o obstáculo. A 1,2 m/s ela percorre {{DIST_PARADA}} m até parar. A fita fica **vermelha**. Com o campo livre por 1 s, a confirmação é automática e o movimento continua.

### Uma pessoa na frente do AMR

Você pode ser essa pessoa, de dois jeitos: pelo botão **Andar pela fábrica**, na tela do PC, ou com o óculos de realidade virtual (seção 11). Para os scanners do AMR você é um par de pernas: um círculo de 0,22 m de raio.

1. Ligue o sistema (S1) e clique em **Andar pela fábrica**, no alto da cena.
2. Ande com **W A S D** ou com as setas. **Shift** corre. Arraste o mouse para olhar. **Esc** sai.
3. Chame o AMR (B2, por exemplo) e espere por ele no corredor.
4. Entre na frente dele e olhe para baixo.

![No modo Andar, o AMR parado na sua frente com a fita roxa](guia/25-andar.jpg)

O que o simulador mediu a 1,2 m/s:

| Situação | O que o AMR faz | Onde para | Quando você sai |
|---|---|---|---|
| Você está parado no corredor, {{PES_DIST1}} m à frente | reduz por níveis de campo e espera (fita roxa) | a {{PES_D1}} m das suas pernas, em {{PES_T1}} s | volta a andar em {{PES_V1}} s |
| Você aparece de repente a {{PES_DIST2}} m, já dentro do campo de proteção | parada de segurança 1 (fita vermelha) | a {{PES_D2}} m das suas pernas, em {{PES_T2}} s | volta a andar em {{PES_V2}} s |
| Você aparece de repente a {{PES_DIST3}} m | parada de segurança 1, mas não dá tempo | o para-choque encosta em você | afaste-se e segure o **Reset** do painel traseiro por 2 s |

A terceira linha é o motivo de o para-choque existir: a 1,2 m/s o AMR precisa de cerca de 1 m para parar. Os scanners evitam o toque quando há distância; o para-choque limita o dano quando não há.

**Ele para, não desvia.** Neste layout a KMP navega por códigos QR, em rotas fixas e sem caminho alternativo. Nos dois ensaios o desvio lateral medido foi de {{PES_DESVIO}} mm. Desviar de obstáculo é recurso da navegação SLAM, que não está simulada.

Outras coisas que valem para quem anda:

- Você não atravessa máquinas, bancadas, gradis nem o AMR. A porta rápida fechada segura você.
- Passar no vão da porta interrompe a fotocélula: a porta não fecha em cima de você.
- Entrar na célula interrompe a cortina de luz e o GP25 para, como faria com qualquer pessoa.
- Em manutenção (T1/T2) a detecção de pessoas fica anulada, como no manual 3.4.2. Quem dirige o AMR é responsável.
- Se você fechar a página ou sair do modo, a pessoa some da fábrica em até 1,5 s.

### AppCase: campo reduzido nas docas (manual 5.3)

Para entrar embaixo de um rack, o campo normal veria as pernas do próprio rack. Nos últimos 2 m antes da vaga o simulador ativa o **AppCase 3**: 0,3 m/s, campo reduzido, limite de 2 min, reset automático. Parada sob o rack, a KMP fica em **AppCase 7** (sem limite de tempo). A fita pisca em amarelo e branco.

O tamanho do campo reduzido (200 mm à frente e 40 mm nas laterais) é um exemplo de integrador. No equipamento real, quem define e valida é o integrador, com avaliação de riscos.

### Emergência, para-choque e reset

- **4 botões de emergência** na KMP: clique neles na cena 3D ou na aba AMR. A parada inclui a elevação.
- **Para-choque**: só atua se houver contato, por exemplo ao bater num objeto em modo de manutenção.
- **Reset**: solte o botão e segure o Reset por 2 segundos. Com o botão ainda pressionado o reset é recusado.

### Modo de manutenção T1/T2 e o controle remoto (manual 8.4 e 13.2)

![Controle remoto com fio](guia/06-controle.png)

1. Na aba AMR, clique na **porta de depuração** (botão "Controle") para conectar o cabo.
2. Gire o interruptor para **Manutenção (T1/T2)** e clique em **Iniciar**. A fita pisca em amarelo e o AMR fica **offline** no Fleet.
3. Segure o **homem morto** na posição central (tecla Espaço) e mova o joystick (W A S D). T1 anda a 0,2 m/s. Com o botão T2 (Shift), 0,6 m/s.
4. **Atenção:** em T1/T2 os scanners ficam anulados. O operador responde pela segurança.
5. Para voltar ao automático, pare o AMR **em cima de um código QR** (a fita fica **branca**), gire para Automático e clique em Iniciar.

Fora de um código QR, o automático fica com a fita **azul** (não posicionada) e o Fleet não manda missão.

**Liberação do freio** (manual 8.5): gire o interruptor para a terceira posição e clique em Iniciar. A fita pisca em vermelho e aparecem os botões para empurrar a KMP 10 cm. Só sem carga.

## 7. Bateria e recarga

![Estação de carregamento: tela da estação](guia/13b-carregador-tela.png)

A porta de carregamento fica na **traseira** da KMP. Por isso ela entra de ré na estação (nó 10, CH1).

A estratégia é a do Fleet (5.2.3.4), com os valores de fábrica. Mude na aba Fleet:

| Parâmetro | Fábrica | O que faz |
|---|---|---|
| High Level | 95 % | para de carregar e volta ao nó de espera |
| Idle Level | 80 % | ociosa abaixo disso, vai carregar |
| Safety Level | 50 % | acima disso, uma missão nova pode interromper a recarga |
| Min Running Level | 30 % | abaixo disso, não aceita missão |
| Force Charge Level | 20 % | abaixo disso, carga completa até 100 % sem interrupção |

![Bateria em 30 minutos de produção](guia/g-bateria.png)

No simulador a bateria anda **20 vezes mais rápido** que a real, para caber numa aula. Mude em Bancada → Tempo da bateria (1× é o tempo real: 8,5 h).

No **modo forçado** da estação (botão "Auto mode" na tela dela), START e STOP carregam mesmo com a KMP desligada. É o caminho quando a bateria zera.

## 8. O Fleet: jobs, status e API

![Aba Fleet: monitor do layout, robô e fluxos de trabalho](guia/07-fleet.png)

**Status do robô** (os códigos do manual do Fleet, 7.3.2) em `AMR_Status`:

| Código | Nome | Quando |
|---|---|---|
| 2 | Offline | desligada, em manutenção ou sem Wi-Fi |
| 3 | Idle | livre |
| 4 | Executing | executando um job |
| 5 | Charging | carregando |
| 7 | Abnormal | emergência, para-choque, erro ou não posicionada |

**Status do job** em `Missao_Status`: 10 criado · 20 executando · 25 esperando · 28 cancelando · 30 completo · 31 cancelado · 50 aviso.

![Quadro de jobs](guia/07b-fleet-jobs.png)

### A API de verdade

O simulador atende a mesma API HTTP do Fleet (capítulo 7 do manual). Serve para treinar a integração com um sistema de cima (WMS, MES, um script em Python). O endereço aparece na aba Fleet, em **API KUKA-interface**.

Exemplo: mandar o AMR levar o rack da linha para o supermercado.

```
POST http://localhost:3460/interfaces/api/amr/submitMission

{
  "orgId": "UNIVERSAL",
  "requestId": "request0001",
  "missionCode": "mission0001",
  "missionType": "RACK_MOVE",
  "robotIds": ["1"],
  "robotType": "LIFT",
  "priority": 1,
  "missionData": [
    { "sequence": 1, "position": "M001-A001-25", "type": "NODE_POINT", "actionType": "UP_CONTAINER", "passStrategy": "AUTO", "waitingMillis": 0 },
    { "sequence": 2, "position": "SM-KIT", "type": "NODE_AREA", "actionType": "DOWN_CONTAINER", "passStrategy": "AUTO", "waitingMillis": 0 }
  ]
}
```

| API | Para quê |
|---|---|
| `submitMission` | cria uma missão `RACK_MOVE` ou `MOVE`, ou dispara um fluxo pelo `templateCode` (W01, W02, W03) |
| `missionCancel` | cancela (`FORCE` para onde está; `NORMAL` termina o passo atual) |
| `operationFeedback` | libera um passo com `passStrategy` = `MANUAL` |
| `pauseMission` / `recoverMission` | pausa e retoma; `recoverMission` também recupera um job em aviso |
| `jobQuery` / `robotQuery` / `containerQueryAll` | consultas de jobs, do robô e dos racks |
| `chargeRobot` / `robotMove` | recarga manual e movimento direto |

Os erros usam os códigos do manual: 100404 (falta parâmetro), 100204 (nó não existe), 100409 (missionCode repetido), 100013 (opção inválida).

Os **callbacks** de status (`MOVE_BEGIN`, `ARRIVED`, `UP_CONTAINER`, `DOWN_CONTAINER`, `WAITFEEDBACK`, `COMPLETED`, `CANCELED`) aparecem na aba Fleet. Se você preencher uma URL `http://` na configuração, o simulador faz o POST de cada um.

## 9. A tela, bloco por bloco

![A tela inteira](guia/22-tela-inteira.jpg)

- **Topo:** CLP, status no Fleet, modo, bateria, velocidade e job atual. À direita, os botões **Ocultar painéis**, **Demonstração** (CLP virtual com o programa pronto), **Comunicação com o CLP** e **Guia**. Em telas estreitas a velocidade e o job saem do topo; continuam nas abas AMR e Fleet.
- **Aba AMR:** painel traseiro, estado da plataforma, bateria e alto-falante. O botão **Mapear (SLAM)** abre a janela de mapeamento (seção 12).
- **Aba Fleet:** mapa ao vivo (clique num nó para mandar o AMR), fluxos, jobs, recarga e API.
- **Aba CLP:** conexão, tabela de variáveis ao vivo, arquivos para o CODESYS.
- **Aba Missões:** 14 missões de treino. O progresso fica no navegador.
- **Aba Bancada:** obstáculos, falhas, bateria, massa dos racks, indicadores e diário.
- **Cena 3D:** botões de vista em cima. **Campos**, **Rota**, **Rótulos** e **Qualidade** ligam e desligam os desenhos.
- **Câmera de perseguição:** anda 3,4 m atrás do AMR e vira junto com ele. **Câmera a bordo:** presa na frente do AMR, a 34 cm do piso, mostra o que o robô vê. Clique de novo no botão para sair.
- **Andar pela fábrica:** você vira uma pessoa a pé (seção 6). **Realidade virtual:** abre a janela do QR Code (seção 11).
- **Ocultar painéis:** esconde de uma vez o painel lateral e tudo o que fica por cima do 3D, e a fábrica ocupa a tela. Há três jeitos: o botão do topo, o botão no canto de baixo da cena e a tecla **P**. O mesmo comando traz tudo de volta.
- **Exibir…:** escolhe, item por item, o que aparece na tela: painel lateral, botões de vista e de câmera, opções, informações do AMR, rótulos das estações, avisos e dicas, janelas flutuantes e a faixa do espelho do óculos. A escolha fica guardada no navegador, e o botão mostra quantos itens estão ocultos.
- **Movimento liso:** o 3D mostra a fábrica com cerca de 0,1 s de atraso e desenha cada quadro entre duas amostras do servidor (ele manda 20 por segundo). Os valores das abas, as lâmpadas e a rede com o CLP não têm esse atraso.

![Câmera de perseguição: acompanha o AMR com o rack](guia/23-camera-perseguir.jpg)

![Câmera a bordo: o AMR diante da porta rápida, esperando ela abrir](guia/24-camera-bordo.jpg)

![O menu Exibir…, com cada item que pode ser escondido](guia/26-exibir.jpg)

![Com Ocultar painéis, a fábrica ocupa a tela; o topo continua para trazer tudo de volta](guia/29-tela-limpa.jpg)

![Aba AMR](guia/20-aba-amr.png)

### Touchscreen da KMP (manual 2.2.6)

![Touchscreen: página inicial](guia/05-touch.png)

Cinco páginas, como no equipamento: Home, Controle (fitas de LED, luzes de assistência dos códigos QR, carregamento), Meios de trabalho, Estado e Configurações. As telas do manual estão em inglês; o idioma troca em Configurações.

![Touchscreen: status de segurança](guia/05c-touch-seguranca.png)

### Fita de LED (manual 2.2.13)

| Cor | Como | Significado |
|---|---|---|
| Amarela | contínua | inicialização não terminou |
| Azul | contínua | automático, parada, **não** posicionada |
| Verde | contínua | automático, parada, posicionada |
| Verde | piscando 1 Hz | operação normal, virando |
| Verde | pulsando | carregando |
| Roxa | contínua | obstáculo na trajetória |
| Vermelha | contínua | emergência, para-choque ou parada de segurança |
| Vermelha | piscando 1 Hz | aviso anormal ou freios liberados |
| Branca | contínua | posicionada sobre um código QR pelo controle remoto |
| Amarela | piscando 1 Hz | modo de manutenção |
| Amarela | um piscar | precisa de reset |
| Amarela / branca | piscando | caso especial de segurança (AppCase) |

O **alto-falante** fala as frases do manual (2.2.14). Ele vem mudo de fábrica: suba o volume na aba AMR ou no touchscreen e o PC fala.

### Bancada do instrutor

![Aba Bancada](guia/18-bancada.png)

| Recurso | Para quê |
|---|---|
| Corpo de prova e palete | testar o campo de proteção. Clique no piso para colocar e no obstáculo para tirar. |
| Wi-Fi cai | o Fleet mostra o robô offline e ele para no lugar |
| Janela do scanner suja | erro do scanner: parada de segurança até limpar |
| Emergência externa (X21) | a entrada de emergência da interface de aplicação |
| Código QR danificado | o AMR passa pelo nó sem ler: erro, não posicionada, precisa do controle remoto |
| Massa extra no rack | acima de 600 kg o diário avisa. A KMP **não detecta** sobrecarga (manual 2.2.3). |
| Reiniciar a planta | volta tudo ao início |

## 10. Trilha de exercícios

Programe do zero, um bloco por vez. O gabarito é o `PRG_AMR.st`.

| # | Exercício | Variáveis | Critério |
|---|---|---|---|
| 1 | Sistema ligado e heartbeat | `S1_Liga`, `S2_Desliga_NF`, `S0_Emerg_NF`, `H1_Verde`, `HB_CLP` | torre verde com S1, apaga com S2; `HB_CLP` contando |
| 2 | Porta automática | `AMR_PedePorta`, `PT_Abre`, `PT_Fecha`, `PT_FC_Aberta`, `PT_FC_Fechada`, `PT_Fotocelula_OK`, `Libera_Porta` | o AMR vai ao nó 7 e volta; a porta nunca fecha sobre ele |
| 3 | Chamada da linha | `B1_Chama_Linha`, `LM_NivelBaixo`, `Chama_Linha`, `L1_Chamada_Linha`, `AMR_PedeLinha` | um pulso em B1 cria um só job W01 |
| 4 | Troca do rack na linha | `LM_Trava`, `Libera_Linha`, `LM_EsteiraLiga`, `LM_RackPresente`, `LM_Nivel` | W01 completo sem erro de elevação e sem produto sem kit |
| 5 | Injetora | `INJ_Habilita`, `INJ_RackCheio`, `INJ_RackPresente`, `AMR_PedeInjetora`, `Libera_Injetora` | W02 completo com zero peça no chão |
| 6 | Célula com muting | `CEL_RoboHabilita`, `CEL_Muting`, `CEL_RoboEmCasa`, `CEL_Cortina_OK`, `AMR_PedeCelula`, `Libera_Celula` | W03 completo sem atuar a segurança |
| 7 | Sinalização e emergência | `AMR_Falha`, `AMR_Bateria`, `Frota_Pausa`, `H2_Amarela`, `H3_Vermelha`, `H4_Sirene` | S0 para o AMR; sirene de 3 s na falha; amarela piscando com bateria abaixo de 25 % |
| 8 | Desafio | `AMR_Status`, `Missao_Status`, `LM_Nivel` | chamar a linha antes do nível baixo para a linha parar menos |

![Aba Missões](guia/19-missoes.png)

## 11. Realidade virtual no celular

O aluno entra na fábrica com o celular num óculos de encaixe (tipo VR Box). Lá dentro ele olha em volta, troca de ponto, anda, entra na frente do AMR e aperta as botoeiras pelo olhar. O professor vê na tela do PC o que o aluno está vendo.

**O que precisa:** um celular com giroscópio, um óculos de encaixe e o celular no **mesmo Wi-Fi** do computador. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. Na tela do simulador, clique em **Realidade virtual**, no alto da cena. Abre a janela com o QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android toque em **Avançado** e depois em **Continuar**. No iPhone, **Mostrar detalhes** e **visitar este site**. Esse aviso aparece na primeira vez em cada celular e não tem como ser retirado numa rede local.
5. Na tela de preparo do celular, espere as linhas ficarem verdes e toque em **Entrar com o óculos**. No iPhone, permita "Movimento e orientação" quando ele perguntar.
6. Deite o celular, encaixe no óculos e olhe em volta.

**Ver sem óculos** mostra a mesma cena numa imagem só, para conferir no celular na mão ou no navegador do PC.

![A janela do QR Code na tela do PC](guia/vr-01-janela.png)

![A tela de preparo no celular](guia/vr-02-preparo.png)

![Dentro do óculos: uma imagem para cada olho](guia/vr-03-dois-olhos.jpg)

### O menu do olhar

Olhe para os seus pés: aparece um menu. Fique olhando um botão por 1 segundo para escolher. Olhar reto para baixo não escolhe nada, porque o centro do menu é um vão.

| Botão | O que faz |
|---|---|
| **Próximo ponto** | leva você ao ponto de observação seguinte |
| **Painel** | liga ou oculta o painel de informações (AMR, job do Fleet, linha, injetora e célula), que fica à sua esquerda. Começa oculto |
| **Andar** / **Parar** | anda para onde você olha, a 1,2 m/s, até escolher Parar |
| **Recentrar** | volta a olhar para o alvo do ponto de observação; se você saiu andando, vira você para o AMR |
| **Etiquetas** | liga ou oculta as etiquetas das estações |
| **Campos** | liga ou oculta os campos de proteção e a rota do AMR |

Tocar na tela do celular mostra **Próximo ponto**, **Recentrar** e **Sair**.

![O menu do olhar, aos seus pés](guia/vr-04-menu.jpg)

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

**Mesa de comandos:** os botões do equipamento dentro do óculos, em qualquer ponto. Pelo computador, tecla **C**. Pelo olhar, baixar um pouco a cabeça e ficar olhando **Comandos**. O que a pessoa aperta lá é apertado na tela do PC, de verdade.

### Mexer no processo de dentro do óculos

Dentro do óculos você é uma pessoa na fábrica.

1. No menu do olhar, escolha **Andar** e vá até o corredor.
2. Entre na frente do AMR: ele reduz, para e segue quando você sai. É o mesmo ensaio da seção 6.
3. Vá ao ponto **Coluna de comando QC-01** ou chegue a menos de 2,4 m de uma botoeira de chamada. Aparecem botões flutuantes.
4. Fique olhando um botão por 1 segundo para apertar. Chegar já olhando para ele não aperta: é preciso tirar o olhar e voltar.

| Onde | Botões pelo olhar |
|---|---|
| coluna QC-01 | S1 · Liga, S2 · Desliga, S3 · Reset, S0 · Emergência (trava e destrava) |
| ao lado da linha | Chamar AMR · linha (B1) |
| ao lado da injetora | Chamar AMR · injetora (B2) |
| ao lado da célula | Chamar AMR · célula (B3) |

O óculos só faz isso: ser uma pessoa e apertar esses 7 botões. Ele não muda o CLP, o Fleet, a bancada do instrutor nem o modo do AMR. Cada botão apertado fica registrado no diário ("Óculos: botão …").

Se você aparecer colado na frente do AMR e o para-choque encostar, o reset é no painel traseiro dele, na tela do PC: o óculos não alcança esse botão.

**Para desligar:** na janela do QR Code, desmarque a caixa **O que o óculos pode fazer**. O aluno continua vendo tudo, mas deixa de existir para o AMR e os botões somem.

![Os botões da coluna QC-01 pelo olhar: a barra enche em 1 segundo](guia/vr-05-botoes.jpg)

![De óculos na frente do AMR: ele parou e espera você sair](guia/vr-06-pessoa.jpg)

### Pontos de observação

{{TAB_PONTOS_VR}}

De qualquer ponto dá para sair andando. A pé, você não atravessa máquinas, gradis nem o AMR.

![Os pontos de observação, fotografados de dentro do óculos](guia/vr-08-pontos.jpg)

### O espelho do óculos

Na janela do QR Code, **Ver nesta tela o que o óculos vê** põe a tela do PC na cabeça do aluno: a câmera acompanha o olhar dele. Serve para o professor orientar ("olhe para a direita, a coluna está ali"). Com mais de um óculos ligado, escolha qual na faixa de baixo. **Sair do espelho** devolve a câmera.

![O espelho na tela do PC](guia/vr-07-espelho.jpg)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar a porta no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Usar o QR Code. No iPhone, permitir "Movimento e orientação" quando perguntar |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A janela diz que a realidade virtual não iniciou | a porta {{PORTA_VR}} está em uso por outro programa; a janela mostra o motivo |
| Os botões pelo olhar não aparecem | a caixa "O que o óculos pode fazer" está desmarcada no PC, ou você está a mais de 2,4 m da botoeira |
| A imagem fica lenta no celular | Ajustes → "Imagem leve" |

### O que é aproximação na realidade virtual

- Sem correção da distorção das lentes; o campo de visão é estimado.
- A cabeça só gira (3 graus de liberdade): inclinar o corpo ou dar um passo de verdade não move a câmera.
- O óculos mostra o estado com o atraso da rede. Não foi medido em rede Wi-Fi real.
- Não há som no óculos.
- Para o AMR, a pessoa é um círculo de 0,22 m no piso. Mãos, tronco e altura não existem para os scanners.
- A realidade virtual usa a porta **{{PORTA_VR}}** (a da tela + 5000), em HTTPS.
- **Não foi testado com celular, óculos nem controle de verdade**, nem em iPhone. O que foi conferido: a página num navegador de computador, nos modos com e sem óculos, com giroscópio simulado.

## 12. Mapear a fábrica por SLAM

A KMP 600P navega por códigos QR no piso ou por **SLAM**, em que o robô se localiza comparando o que os scanners a laser veem com um **mapa do prédio**. Esse mapa não vem pronto: alguém precisa fazê-lo no comissionamento. Aqui o aluno faz o mapa do zero.

No robô de verdade o mapa é feito no programa de comissionamento da KUKA (KUKA.AMR Studio): o robô é conduzido à mão, em modo de manutenção, pelo controle remoto com fio, até os scanners terem visto toda a área. Depois o mapa é retocado, salvo e enviado ao Fleet. O simulador segue esse procedimento.

### Passo a passo

1. Ligue a KMP (Parte 1).
2. Na aba **AMR**, escolha **Manutenção (T1/T2)** e aperte **Iniciar**. A fita de LED fica amarela piscando.
3. Abra o **Controle remoto** e conecte o cabo. Em T2 a KMP anda a 0,6 m/s; em T1, a 0,2 m/s (seção 6).
4. Ainda na aba AMR, clique em **Mapear (SLAM)**. Na janela, clique em **Iniciar mapeamento**.
5. Na caixa **Porta PT1**, escolha **aberta à mão**. Sem isso a KMP não entra na expedição.
6. Conduza a KMP por toda a área, contornando as máquinas.
7. Clique em **Parar mapeamento**.
8. Se sobrou alguma marca que não é do prédio, use **Retocar**.
9. Escreva um nome e clique em **Salvar**.

![A janela de mapeamento com a KMP no meio do caminho: a expedição ainda não foi vista](guia/31-slam-tela.jpg)

Como ler o mapa:

| Cor | O que é |
|---|---|
| Cinza | ainda não visto |
| Claro | piso livre |
| Preto | parede, máquina ou pé de rack |
| Vermelho | o que os scanners estão vendo agora |
| Laranja | a KMP, com a seta na frente |

**Confira:** a faixa abaixo do mapa mostra `piso visto`. Com 85 % ou mais o mapa serve, e a missão **Mapeie a fábrica por SLAM** fica concluída. Uma volta completa tem cerca de 95 m e leva 4 minutos em T2.

![O mapa da fábrica inteira, salvo](guia/32-slam-salvo.png)

### O que o mapa ensina

- **Sombra:** o laser não enxerga atrás das máquinas. É preciso contornar a injetora e entrar nos cantos.
- **Racks:** o plano dos scanners fica a 170 mm do piso, então um rack aparece como quatro pontos, os pés. Se o rack mudar de lugar, o mapa fica com pontos que não existem mais: apague-os com a borracha.
- **Pessoas:** quem fica parado na frente do robô entra no mapa. Se sair enquanto o mapeamento roda, some em poucos segundos.
- **Porta fechada vira parede.** Abra a PT1 antes de mapear aquele trecho.

### Números do mapeamento

| Grandeza | Valor | De onde vem |
|---|---|---|
| Célula da grade | 5 cm | exemplo |
| Varreduras | 5 por segundo | exemplo |
| Scanners | 2, em cantos opostos, 270° cada | disposição da KMP |
| Altura do plano de varredura | 170 mm | a mesma dos campos de proteção |
| Alcance usado para o mapa | 10 m | exemplo |
| Velocidade ao mapear | T1 0,2 m/s ou T2 0,6 m/s | manual, modo de manutenção |

### O que é fiel e o que foi simplificado

- **Segue o procedimento real:** modo de manutenção, controle remoto com fio, condução por toda a área, retoque e gravação do mapa. A fonte é a descrição pública do comissionamento de um KMP 1500P, que usa o mesmo software.
- **A posição usada é a verdadeira do simulador.** Não há erro de odometria nem o acerto que o SLAM real faz ao fechar uma volta.
- **A janela não é cópia do KUKA.AMR Studio.** As ferramentas de retoque são didáticas.
- **A caixa Porta PT1** representa a chave local da caixa de comando da porta. Com ela em manual, o CLP não comanda a porta.
- **Nesta versão o mapa ainda não é usado para navegar.** O AMR continua andando pelos códigos QR. O editor de nós e rotas sobre o mapa vem numa próxima versão.

## Instalar fora do HUB

1. Rode o **INSTALAR.bat** (instala o Node.js se faltar).
2. Rode o **INICIAR_SIMULADOR.bat**. A tela abre em `http://localhost:3460`.
3. O **TESTAR.bat** roda os testes automáticos. A última linha de cada bloco deve dizer `0 falha(s)`.
4. Para outros PCs abrirem a tela ou para usar a realidade virtual no celular, responda **S** quando o INSTALAR.bat perguntar do firewall. Ele libera as portas 3460 (tela) e {{PORTA_VR}} (realidade virtual).

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| "Não consegui conectar ao CLP" | CODESYS sem Login/Start, ou IP errado | faça Login e Start; o IP é o da placa SIM-HUB (192.168.100.10), não 127.0.0.1 |
| Conecta, mas "HB_CLP parado" | o programa não soma o `HB_CLP` | faça o bloco 0 do programa. Para testar sem ele, desmarque "Vigiar o HB_CLP" na aba CLP |
| Valores trocados ou tudo em 0 | quantidades do Slave Device diferentes | Holding {{SL_H}}, Input {{SL_I}}, Coils {{SL_C}}, Discrete {{SL_D}}; confira os endereços iniciais na aba I/O Mapping |
| As saídas não mudam no simulador | variáveis não atualizadas | "Always update variables" = Enabled 1 |
| O AMR não sai do lugar | desligado, em manutenção, não posicionado ou bateria abaixo de 30 % | veja a fita de LED e o chip "Fleet" no topo |
| Job parado em Waiting (25) | falta uma liberação do CLP | a mensagem do job diz qual sinal falta |
| Pulso em B1 e nada acontece | sistema desligado (S1) ou pulso curto | ligue em S1; memorize a chamada como no exemplo |
| AMR parado com a fita roxa na porta | `Libera_Porta` antes do fim de curso | libere só com `PT_FC_Aberta` |
| Job em aviso (50) | erro de elevação, rack não encontrado ou QR não lido | corrija a causa, segure o Reset 2 s no AMR e clique em **Recuperar** |
| Fita azul depois da manutenção | o AMR não está sobre um código QR | leve-o até um QR com o controle remoto (fita branca) |
| A célula não parte | segurança atuada | libere a cortina e dê um pulso em S3 |
| "Iniciar mapeamento" não começa | a KMP não está em manutenção | aba AMR: **Manutenção (T1/T2)** e **Iniciar** |
| O mapa não passa de 75 % | a expedição não foi vista | escolha **aberta à mão** na caixa Porta PT1 e leve a KMP até lá |
| A imagem anda aos trancos | computador sem placa de vídeo, ou muita coisa aberta | desmarque **Qualidade** no alto da cena e feche outras abas do navegador |
| A demonstração parou com "fora de um código QR" | a KMP foi levada para fora de um QR | leve-a até um QR com o controle remoto e clique em **Tentar de novo** |

## O que não está simulado

- Mais de um AMR, controle de tráfego e áreas proibidas do Fleet.
- Navegar pelo mapa de SLAM: dá para fazer o mapa (seção 12), mas o AMR ainda anda pelos códigos QR. Também não há desvio de obstáculos: diante de uma pessoa ou de um palete, o AMR para e espera.
- Editor de layout, PDA, elevadores, SECS, Order Engine e autenticação do Fleet.
- Outras missões da API (`ROLLER_MOVE`, `PICKER_MOVE`, `FORKLIFT_MOVE`, `ROBOTICS_MOVE`).
- Os protocolos do ECS além do Modbus TCP (S7, OPC UA, EtherNet/IP, MQTT).
- Carregamento indutivo, 5G e módulo de modo de suspensão.
- Programa próprio dos robôs dos processos e ligação da bancada colaborativa BC1 com o CLP.
- Códigos de erro numéricos do KUKA.AMR OS: o manual da KMP não os lista, então a tela mostra a descrição.

Os tempos de reação, campos, velocidades, acelerações, bateria e a tabela de LED são os do manual. O campo reduzido do AppCase, o layout da fábrica e os tempos dos processos são exemplos. O programa de exemplo foi validado ciclo a ciclo contra o simulador, mas **não foi testado com o CODESYS real**.
