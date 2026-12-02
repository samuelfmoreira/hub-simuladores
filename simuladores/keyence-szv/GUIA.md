# Scanner de segurança Keyence SZ-V32N: guia passo a passo

O simulador coloca um SZ-V32N protegendo o posto de carga de uma célula de robô. Você configura o scanner pelo **SZ-V Configurator**, opera pelo **display** do aparelho e, se quiser, liga tudo a um **CLP no CODESYS**: o CLP lê o scanner por **EtherNet/IP** (com o EDS oficial da Keyence) e comanda a célula por **Modbus TCP**.

![Tela do simulador com a célula em ciclo e o carrinho na zona de aviso](guia/tela-geral.png)

## Dois jeitos de usar

| Modo (aba **Célula**) | O que acontece | Para que serve |
| --- | --- | --- |
| **Sem comunicação** | O SZ-V age só pelos fios: OSSD → relé de segurança → K1/K2 → potência do robô. Botoeiras, torre e robô têm lógica interna. | Aprender o scanner: zonas, display, Configurator, interlock, EDM, erros. Não precisa de CLP. |
| **Com comunicação (CLP)** | A segurança continua por fios. O CLP lê o estado do SZ-V por EtherNet/IP e liga torre, lâmpada do reset, habilitação e velocidade do robô por Modbus TCP. | Programar o CLP com dados reais de um scanner de segurança. |

Nos dois modos, **quem para o robô é a OSSD**. O CLP nunca liga a potência do robô; ele só habilita o ciclo.

## Atalhos da tela

| Botão | O que faz |
| --- | --- |
| **⚡ Pré-configurar** (topo) | Grava no SZ-V a configuração de exemplo deste guia (PNP, interlock Manual/Manual, EDM, 160 ms, zonas de proteção e aviso A, EtherNet/IP no IP do HUB), como se ela tivesse sido transferida e aprovada no Configurator. **Não dá partida na célula**: o SZ-V fica em **Interlock / Reset Ready** e a lâmpada do RESET acende. O operador aperta **RESET** e depois **PARTIDA**, como no real (e de novo a cada invasão). Se o SZ-V ainda estiver na partida de 8 s, o Reset Ready aparece quando ela terminar. Deixa a célula em **Sem comunicação** e o Operador automático desligado. |
| **Operador automático** (aba **Célula**) | **Vem desligado e não é um recurso do SZ-V**: é só para demonstração contínua. Ligado, depois de uma invasão, quando a zona de proteção fica livre por 1,5 s, um operador virtual dá o **RESET** e a **PARTIDA** e o robô volta sozinho. Só age quando o robô parou porque a segurança cortou a potência (depois de **PARADA** ou **EMERGÊNCIA** ele não religa nada) e só no modo **Sem comunicação**. No equipamento real, com interlock manual, a máquina nunca volta sozinha. |
| **↺ Zerar tudo** (topo) | Volta ao estado de fábrica: sem configuração (**WAITING FOR CONFIGURATION**), senha **1111**, históricos vazios, bancada sem defeitos, corpo de prova e carrinho guardados, célula parada e sem comunicação, CLP de teste desligado. O SZ-V reinicia (8 s). |
| **«** (barra das abas) | Oculta o painel da esquerda; a cena 3D ocupa a tela toda. **» Painel**, na barra de vistas, traz de volta. A tela lembra a escolha. |
| **Display** (barra de vistas) | Câmera de frente para o display do SZ-V. As **4 teclas e o BACK do aparelho em 3D funcionam como no real** (as mesmas funções das teclas da aba SZ-V). Clicar no SZ-V em 3D também leva a esta vista. |

Os atalhos servem para o professor preparar a aula ou recomeçar do zero. Para aprender, faça a configuração pelo **SZ-V Configurator** (Parte 2).

## Andar pela célula (primeira pessoa)

O botão **🚶 Andar**, junto dos botões de vista, põe a câmera na altura dos olhos de quem caminha pelo galpão.

- **Andar:** `W` `A` `S` `D` ou as setas (`Shift` corre, `Q` e `E` giram). **Olhar:** arraste o mouse (ou o dedo) pela cena. **Sair:** `Esc` ou o botão Sair. Em tela de toque, use os seis botões do canto.
- Você não atravessa paredes, cerca, mesa, coluna de comando, palete, esteira, carrinho nem corpo de prova.
- Botoeiras e teclas do SZ-V continuam clicáveis enquanto você anda.

No painel que aparece embaixo você escolhe como entra na cena:

| Modo | O que acontece |
| --- | --- |
| Só câmera | É um passeio. Nada na célula percebe você e o processo continua. |
| Sou uma pessoa (o SZ-V me enxerga) | Suas pernas passam a existir no plano do laser. Aparecem no display, no Configurator e nas distâncias da rede, como qualquer objeto. |

No modo pessoa a visão continua em primeira pessoa. Olhando para baixo você vê o próprio corpo (colete, pernas, botas) e a sua sombra no piso; a caixa **Mostrar meu corpo** esconde tudo isso sem mudar a detecção. A câmera do SZ-V e as fotos do histórico mostram a pessoa inteira.

No modo pessoa, **quem para o robô é o SZ-V**, pela zona de proteção que está configurada, com o tempo de resposta e o interlock de sempre. Não existe "sensor de proximidade" à parte. Por isso:

- com a zona configurada, entrar nela desliga a OSSD, abre K1/K2 e o robô fica sem potência; sair não religa sozinho se o interlock for manual (precisa do RESET);
- na zona de aviso o robô continua e só o alerta acende;
- **sem configuração, com a zona pequena demais ou com o SZ-V em erro, você chega até a mesa e o robô não para.** É a melhor demonstração de por que a zona precisa ser calculada.

![Modo pessoa: dentro da zona de proteção, o SZ-V em interlock e o robô sem potência](guia/andar-pessoa.png)

## Visão geral

- O scanner fica embaixo da mesa de carga, com o plano de detecção a 14 cm do piso, olhando para a área do operador.
- A **zona de proteção** (vermelha) desliga a OSSD. A **zona de aviso** (amarela) só avisa: a OSSD continua ligada e o robô passa para 30 % da velocidade.
- No piso há dois objetos que você arrasta com o mouse: o **corpo de prova Ø70 mm** (a peça de teste que o manual usa nos testes de verificação) e um **carrinho**. A coluna de comando, a coluna de aço, o palete e as paredes também refletem o laser.

![O SZ-V32N de perto](guia/cena-szv.png)

![Vista de cima: zonas no piso e os pontos medidos pelo laser](guia/cena-cima.png)

## Arquitetura

![Quem fala com quem](guia/arquitetura.svg)

| Quem | IP | Papel |
| --- | --- | --- |
| CODESYS (CLP) | 192.168.100.10 | Scanner EtherNet/IP e mestre Modbus TCP |
| SZ-V32N | 192.168.100.24 (o IP do cartão no HUB) | Adapter EtherNet/IP: TCP/UDP 44818, UDP 2222 |
| E/S da célula | mesmo IP, porta 502 | Servidor Modbus TCP (botoeiras, torre, robô) |

> O SZ-V real só fala EtherNet/IP depois que o **protocolo EtherNet/IP** e o **IP** são transferidos pelo SZ-V Configurator (Communications Manual, item 1-5). O simulador faz igual: de fábrica ele não responde na rede.

## Como o SZ-V funciona (o essencial do manual)

**Feixes.** O SZ-V varre 190° (de -5° a 185°). Na rede, os feixes vão de **0 a 952**, a cada 0,2°: feixe 0 = -5,2°, **26 = 0°** (direita), **476 = 90°** (frente), **926 = 180°** (esquerda). Em High Speed são 0 a 476, a cada 0,4°.

**Objeto mínimo e alcance da zona de proteção** (manual 5-3):

| Objeto mínimo | Standard: proteção / aviso | High Speed: proteção / aviso |
| --- | --- | --- |
| 20 mm | 1,6 m / 21 m | 1,1 m / 15 m |
| 30 mm | 2,9 m / 23 m | 2,0 m / 18 m |
| 40 mm | 4,3 m / 24 m | 2,9 m / 20 m |
| 50 mm | 5,6 m / 25 m | 3,8 m / 21 m |
| 70 e 150 mm | 8,4 m / 26 m | 5,7 m / 23 m |

**Tempo de resposta** (5-4): de 2 a 16 varreduras. Uma varredura dura 80/84/88 ms (Standard, ciclo A/B/C) ou 40/42/44 ms (High Speed). Para religar (OFF → ON) soma 150 ms. No exemplo (160 ms = 2 varreduras), o simulador desligou a OSSD entre **88 e 118 ms** depois de o corpo de prova entrar na zona (depende de em que ponto da varredura ele entra; nunca passa de 160 ms) e religou cerca de **300 ms** depois de ele sair (160 + 150 ms, contados em varreduras de 80 ms), com Automatic/Automatic.

**Interlock** (5-7): *Automatic/Automatic*, *Manual/Automatic* (trava só na partida) ou *Manual/Manual* (trava também a cada detecção). Para sair do interlock: zona livre e pulso de **pelo menos 100 ms** no **Input 1** (fio amarelo, botão RESET). O SZ-V libera quando você **solta** o botão.

**EDM** (5-8): os contatos NF de K1 e K2 em série voltam no **Input 2** (fio vermelho). Com a OSSD desligada o EDM tem que estar ligado, e o contrário, dentro do tempo de tolerância (0,15 / 0,3 / 0,6 / 3 s). Se não estiver: **erro 001A**. Se o EDM estiver "Not used" e o fio continuar ligado: **erro 0028**.

**Saídas AUX** (7-x): não são de segurança. No exemplo: AUX1 = estado da OSSD, AUX2 = erro ou alerta, AUX3 = detecção na zona de aviso (vale 1 quando **não** há nada), AUX4 = interlock-reset-ready.

## Parte 1: o display do SZ-V

![Telas do display: partida, aguardando configuração, PC Connection, interlock, operação normal, monitor, câmera, menu, configuração, histórico, erro e Help](guia/display-telas.png)

| Botão | Tela básica | Troca de vista (depois de **View**) | Menu e listas |
| --- | --- | --- | --- |
| 1 | View | View sel. (estado → monitor → câmera) | — |
| 2 | History | Head / Head | ▼ |
| 3 | Error ou Alert (quando houver) | Zoom (5 níveis) / Mirror | ▲ |
| 4 | Menu | Rot. (90°) / Angle (centro, esquerda, direita) | Enter |
| BACK | — | volta à tela básica (ou sozinho depois de 10 s) | volta um nível |

- **Menu**: Detection History, Error History, Configuration (todos os ajustes, só leitura), Zone Config., IO Monitor (entradas 1 a 10, OSSD e AUX) e Other (brilho em 5 níveis e "Restart Request").
- **Erro**: o display fica vermelho com o nome do erro. **Error** mostra o detalhe e **Help** mostra o código (ex.: 0410) e o que fazer.
- **Travar as teclas**: segure o 1º e o 4º botão juntos por 3 s (aparece um cadeado). Repita para destravar.
- **No 3D**: na vista **Display** (ou clicando no SZ-V), as teclas do próprio aparelho funcionam igual às da aba SZ-V.
- Os **LEDs** à esquerda da tela são OSSD, S-COM, INTERLOCK, COM, WARNING A, WARNING B, MUTING e LINK (manual 9-8). O COM acende quando o CLP abre uma conexão EtherNet/IP.

## Parte 2: configurar pelo SZ-V Configurator (sem CLP)

1. Espere o SZ-V partir (cerca de 8 s). De fábrica ele mostra **WAITING FOR CONFIGURATION** e a OSSD fica desligada.
2. Clique em **SZ-V Configurator**, no topo da tela. Escolha **b) Create a new configuration file** e **USB**. Na janela do modelo, deixe **SZ-V32N** e escolha o protocolo (pode mudar depois).
3. **Unit Config.**: preencha departamento e responsável (vão no impresso).

![Unit Config.](guia/cfg-unit.png)

4. **Operation**: escolha **PNP** (sem isso a transferência é recusada), o **Interlock** (o exemplo usa Manual/Manual), **EDM = Apply** (0,3 s), objeto mínimo **70 mm** e tempo de resposta **160 ms**.

![Operation](guia/cfg-operation.png)

5. **Zone**: clique em **Start real-time ranging** (botão verde da barra) para ver em azul as paredes, a cerca, a coluna de comando e o palete. Escolha **Prot. A** à direita e desenhe com **Set a rectangle**. A zona de proteção não pode encostar em nada fixo, senão a OSSD nunca liga. Depois escolha **Warn. A** e desenhe a zona de aviso. **Automatic** desenha a zona sozinho a partir da medição, com 100 mm de folga.

   Para **aumentar ou diminuir** uma zona já desenhada: com **Point selection** (a seta), arraste um dos **pontos azuis** das quinas; só o trecho entre os pontos vizinhos muda. Com **Add points**, clique no contorno e arraste para criar uma quina nova (puxar uma aresta). **Delete** apaga o ponto selecionado (anel vermelho) e liga os vizinhos em linha reta. **Undo** desfaz. Os retângulos e círculos com **×** continuam valendo para recortar a zona.

![Zone com a medição em tempo real](guia/cfg-zona.png)

6. **Others**: escolha a função de cada AUX e o modo do histórico. O botão **Wire color and assigned function** mostra a cor de cada fio com a função escolhida.

![Others](guia/cfg-others.png)

7. **Communication**: para o modo sem CLP, deixe como está.
8. **Transfer**: confirme, faça **Log-in** com a senha **1111**, espere a escrita (o display mostra **PC Connection**), role a tabela de confirmação até o fim, clique **Accept**, marque **Confirm all zones** e **Accept** de novo. Se você clicar **Not accept**, o SZ-V apaga a configuração e volta a **WAITING FOR CONFIGURATION**, como o real.
9. Com interlock manual, o display pede **Interlock / Reset Ready**: aperte **RESET** (aba Célula ou o botão azul no 3D) e solte. A OSSD liga. O SZ-V só aceita o RESET com pelo menos **100 ms** apertado; a tela segura qualquer clique por 250 ms, como um dedo num botão de verdade.
10. Aba **Célula** → **PARTIDA**: o robô começa o ciclo.

Confira: ponha o corpo de prova na zona de proteção (botão na aba Célula ou arrastando no 3D). A OSSD desliga, K1/K2 abrem, o robô para e o histórico guarda a posição. O monitoramento do Configurator mostra as câmeras e os pontos em vermelho dentro da zona:

![Monitoring](guia/cfg-monitor.png)

O menu **Monitoring tools → I/O monitoring** mostra a cor, a função e o estado de cada fio e faz o teste das saídas AUX:

![I/O monitoring](guia/cfg-io.png)

A aba **History** lista as detecções com a foto da câmera (tirada pela tela aberta no momento), posição, hora e duração:

![History](guia/cfg-historico.png)

## Mapa de dados

### EtherNet/IP: "Status data" (assembly 100, entrada, 40 bytes, Input Only)

Fonte: SZ-V32N Communications Manual, item 3-4, e o EDS Keyence_2600_0101.eds.

| Palavra | Bit | Nome no EDS | Significado |
| --- | --- | --- | --- |
| 0 | 0 | OSSD1/2 | 1 = OSSD ligada |
| 0 | 8 | Interlock conditon | 1 = em interlock |
| 0 | 9 | Interlock reset ready | 1 = pode dar reset |
| 0 | 10 | — | 1 = em ON-delay |
| 0 | 15 | Error/Alarm | 1 = erro ou alerta |
| 1 | 0 | Protection Zone A Head1 | **1 = NÃO detectando**; 0 = detectando ou detecção impossível |
| 1 | 2 | Warning Zone A Head1 | 1 = não detectando |
| 1 | 3 | Warning Zone B Head1 | 1 = não detectando |
| 3 | 0..11 | input | bit 0 reset, 1 EDM, 2 banco A, 3 a, 4 B, 5 b, 6 C, 7 c, 8 D, 9 d |
| 4 | 0..3 | AUX output | AUX1 a AUX4 |
| 6 | — | SZ-V state | 0 partindo, 1 normal, 2 esperando banco, 3 outro estado, 4 erro |
| 7 | — | Error/Alarm number | o código do display em hexadecimal (16#0410 = Window Error) |
| 8 | — | Bank number | 0 a 31; 255 = esperando entrada de banco |
| 9 | — | Setting reference code | o Configuration Code (CRC) do display; 16#FFFF = sem configuração |
| 10, 11 | — | Encoder speed Ch.1/Ch.2 | 0 (encoder não simulado) |

### EtherNet/IP: "Measurement data (Head1)" (O→T 111 = 68 bytes, T→O 101 = 100 bytes, Exclusive Owner)

| Sentido | Palavra | Nome no EDS | Significado |
| --- | --- | --- | --- |
| CLP → SZ-V | 0 | Measurement set number Head1 | número que identifica o pedido |
| CLP → SZ-V | 1..32 | Optical axis 1..32 | número do feixe pedido (0 a 952) |
| SZ-V → CLP | 0 bit 0 | Data status Head1 | 1 = dado válido (0 com erro ou feixe fora da faixa) |
| SZ-V → CLP | 0 bit 8 | Resolution Head1 | 1 = Standard (953 feixes), 0 = High Speed |
| SZ-V → CLP | 4 | Scan frequency Head1 | contador de varreduras 0..255 |
| SZ-V → CLP | 10 | Measurement set number Head1 | eco do número pedido |
| SZ-V → CLP | 11..42 | Measured value 1..32 | distância em mm; 65534 = sem eco; 0 = laser desligado; 2 = interferência |

Distâncias conferidas no simulador, sem nada na área: feixe 476 (frente) = **7000 mm**, feixe 26 (0°) = **6000 mm**, feixe 926 (180°) = **6000 mm**, feixe 301 (55°) = **8544 mm**.

Mensagem explícita: classe **0x6D**, instância 0, atributos 100 (OSSD) a 114; instância 1 atributo 200 (zonas) e 201 (varreduras). Ex.: atributo 106 = Operating Status.

### Modbus TCP: E/S da célula (porta 502, Unit ID 1, endereços base 0)

| Tipo | Endereço | Variável | Vale 1 quando |
| --- | --- | --- | --- |
| Coil | 0 | Torre_Verde | CLP acende o verde |
| Coil | 1 | Torre_Amarela | CLP acende o amarelo |
| Coil | 2 | Torre_Vermelha | CLP acende o vermelho |
| Coil | 3 | Buzzer | CLP toca o bip |
| Coil | 4 | Lampada_Reset | CLP acende a lâmpada do RESET |
| Coil | 5 | Robo_Habilita | o robô pode fazer ciclos |
| Coil | 6 | Robo_VelReduzida | o robô anda a 30 % |
| Discrete input | 0 | S1_Partida | botão verde apertado |
| Discrete input | 1 | S2_Parada_NF | botão vermelho **solto** |
| Discrete input | 2 | S0_Emergencia_NF | emergência **livre** |
| Discrete input | 3 | S3_Reset | botão azul apertado |
| Discrete input | 4 | KM_Potencia | K1 e K2 fechados |
| Discrete input | 5 | Robo_EmCiclo | robô se movendo |
| Discrete input | 6 | Robo_NaHome | robô na posição inicial |
| Input register | 0 | Robo_Ciclos | ciclos completos |

Se o CLP ficar **1 s** sem mandar telegrama Modbus, o simulador desliga todas as coils (estado seguro) e o robô para o ciclo.

## Parte 3: preparar o SZ-V para o CLP

1. No Configurator, **Communication**: marque **EtherNet/IP**.
2. Marque **Apply communication settings**, deixe **Static IP** e clique **Copy**: ele copia o IP que o HUB reservou (192.168.100.24) e a máscara 255.255.255.0.
3. **Transfer** (login 1111, Accept, Confirm all zones, Accept).
4. Aba **Rede / CLP** do simulador: "EtherNet/IP **pronto**". Se aparecer "não responde", a linha de baixo diz o porquê (protocolo, IP não configurado ou IP diferente do HUB).
5. Teste sem o CODESYS: **Ligar CLP de teste**. Ele abre as duas conexões com RPI de 20 ms, o LED **COM** do display acende e a tabela mostra as distâncias dos feixes.

![Comunicação](guia/cfg-comunicacao.png)

![Aba Rede / CLP com a Status data decodificada](guia/aba-rede.png)

## Parte 4: no CODESYS, passo a passo

1. **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
2. Botão direito em **Device → Add Device → Ethernet Adapter → Ethernet**. Interface **SIM-HUB (192.168.100.10)**. Desmarque "Adjust operating system settings".
3. **Tools → Device Repository → Install** → escolha **Keyence_2600_0101.eds** (no HUB: cartão → Arquivos para o CLP; ou o botão "Baixar EDS" da aba Rede).
4. Botão direito em **Ethernet → Add Device → EtherNet/IP Scanner**.
5. Botão direito em **EtherNet_IP_Scanner → Add Device → SZ-V Series** (Keyence Corporation). Aba **General**: **IP Address = 192.168.100.24**. Deixe o Electronic Keying como veio (vendor 367, produto 2600, revisão 1.1).
6. Aba **Connections**: apague o que vier e adicione **Status data** (Input Only, T→O 40 bytes) e **Measurement data (Head1)** (O→T 68 bytes, T→O 100 bytes). **RPI = 20 ms** nas duas.
7. Botão direito em **Ethernet → Add Device → Modbus TCP Master**; nele, **Add Device → Modbus TCP Slave**. IP **192.168.100.24**, porta **502**, Unit ID **1**.
8. Aba **Modbus Slave Channel** do escravo, três canais:
   - **Read Discrete Inputs (FC02)**, offset 0, length 7, ciclo 100 ms;
   - **Write Multiple Coils (FC15)**, offset 0, length 7, ciclo 100 ms;
   - **Read Input Registers (FC04)**, offset 0, length 1, ciclo 500 ms.
9. Adicione a **GVL_SZV** (arquivo GVL_SZV.st) e o programa **PRG_Celula** (PRG_Celula.st).
10. Aba **EtherNet/IP I/O Mapping** do SZ-V: ligue cada canal (os nomes são os do EDS, como "OSSD1/2", "Protection Zone A Head1", "Measured value 1") à variável de mesmo significado da GVL. Faça o mesmo na aba **ModbusGenericSlave I/O Mapping**, bit a bit.
11. **MainTask**: cíclica, 20 ms, **Add Call → PRG_Celula**.
12. **Build** (F11), **Login** (Alt+F8), **Start** (F5).
13. No simulador, aba **Célula → Com comunicação (CLP)**.

Confira: o LED **COM** acende, o chip "EtherNet/IP" mostra as conexões e o chip "Célula" mostra "CLP Modbus OK".

## Parte 5: a GVL e o programa em ST

A GVL tem uma variável com nome próprio por sinal, sem vetores (arquivo **GVL_SZV.st**). O programa completo está em **PRG_Celula.st**. Bloco a bloco:

| Bloco | O que faz | Por que é assim |
| --- | --- | --- |
| 1. Base de tempo | TON de 500 ms que inverte `xPisca` | piscar a lâmpada do reset e o vermelho em erro |
| 2. Partida e parada | `R_TRIG` no S1; memória `xCiclo` cai com perda de potência, parada ou emergência | segurar o botão não repete; depois de uma detecção o operador dá RESET no SZ-V **e** PARTIDA de novo |
| 3. Velocidade reduzida | `Robo_VelReduzida := NOT SZV_AvisoA_Livre` | o bit vale 1 quando **não** há detecção (Communications Manual) |
| 4. Torre e buzzer | verde = robô em ciclo; amarela = aviso; vermelha = OSSD OFF (pisca com erro); bip curto ao entrar no aviso | |
| 5. Lâmpada do reset | pisca em "Reset Ready", acesa no interlock | o operador sabe quando o reset vai funcionar |
| 6. Distâncias | pede os feixes 476, 26, 926 e 301; troca o número do conjunto a cada 300 ms; só usa quando `SZV_ConjuntoLido = SZV_ConjuntoPedido` e `SZV_DadoValido` | garante que a resposta é do pedido atual |
| 7. Código do erro | converte o número para o texto do display ("0410") | mostrar na IHM igual ao display |

A lógica foi conferida ciclo a ciclo (20 ms) contra o simulador (`tools/teste-programa.js`): partida, botão segurado, aviso, proteção, objeto saindo, reset, nova partida e emergência.

## Parte 6: testar

| Ação | Resultado esperado |
| --- | --- |
| Ligar o simulador | "SZ-V series Start Up" por cerca de 8 s; depois "WAITING FOR CONFIGURATION" |
| Transferir o exemplo (Manual/Manual) | "PC Connection" na escrita; depois "Interlock / Reset Ready" |
| RESET de 50 ms | nada (precisa de 100 ms) |
| RESET de 300 ms | OSSD ON, K1/K2 fecham, LED OSSD verde |
| PARTIDA | robô em ciclo, torre verde |
| Corpo de prova na zona de proteção | OSSD OFF em até 160 ms (medido: 88 a 118 ms); robô para; histórico com X ≈ 300 e Y ≈ 865 mm |
| Corpo de prova sai (Manual/Manual) | continua "Interlock / Reset Ready" até o RESET |
| Carrinho na zona de aviso | OSSD continua ON, LED WARNING A laranja, torre amarela, robô a 30 % |
| Janela 60 % suja (Instrutor) | alerta 0400, OSSD continua ON |
| Janela 90 % suja | erro 0410 Window Error, OSSD OFF; some sozinho quando limpa |
| K1 soldado + uma parada | erro 001A EDM; consertar e dar RESET |
| CLP para de falar Modbus por 1 s | coils zeradas, robô para o ciclo |
| Feixe 2000 pedido | Data status = 0 (dado inválido) |

## Erros e alertas simulados

| Código | Display | Tipo | Como sai |
| --- | --- | --- | --- |
| 0400 | Window Pollution (Head1) | alerta | limpar a janela |
| 0401 | Light Interference | alerta | tirar a interferência |
| 0402 | High Reflection | alerta | tirar o fundo reflexivo |
| 0003 | AUX Over Current | alerta | tirar a sobrecorrente |
| 0410 | Window Error (Head1) | erro 1 | volta sozinho ao limpar |
| 0421 | Window Error (janela quebrada) | erro 3 | trocar a janela e desligar/ligar |
| 0010 | OSSD 1 Error | erro 2 | tirar o curto e dar RESET |
| 001A | EDM (OSSD 1/2) Error | erro 2 | consertar K1/K2 e dar RESET |
| 001C | BANK Input Error | erro 2 | combinação de banco válida e RESET |
| 0028 | Incorrect Wiring Error (input2) | erro 2 | EDM "Not used" com o fio ligado: desligue o fio (aba Fiação) ou use EDM |

## Bancada, fiação e missões

- **Fiação**: cada fio do cabo do SZ-V32N com a cor, a função da configuração transferida e o estado. Ali você liga/desliga o EDM, a chave "Laser OFF", o cabo USB do Configurator e as entradas de banco (Input 3 a 10).

![Fiação](guia/aba-fiacao.png)

- **Célula**: modo de uso, botoeiras (PARTIDA, PARADA, RESET, EMERGÊNCIA), estado da torre, do robô e de K1/K2, objetos prontos para testar.

![Célula](guia/aba-celula.png)

- **Instrutor**: sujeira na janela, luz interferindo, fundo reflexivo, janela quebrada, OSSD em curto, sobrecorrente nas AUX e K1 soldado; desligar e ligar o SZ-V.
- **Missões**: dez desafios em ordem, do primeiro "WAITING FOR CONFIGURATION" até comandar a célula pelo CLP.

## O que não está simulado

Muting e override, encoder (AGV), pontos de referência, mais de uma cabeça, multi-OSSD (é do SZ-V04), PROFINET/PROFIsafe, CIP Safety e o protocolo UDP de medição. Eles aparecem no Configurator, mas ficam desabilitados ou só configuráveis. O desenho dinâmico (folha refletiva) também não está simulado. As telas e os textos seguem o manual K60GB, mas os ícones e o desenho do aparelho são próprios do simulador.

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| OSSD nunca liga, display vermelho "NORMAL OPERATION" | a zona de proteção pega algo fixo (cerca, mesa, coluna) | ligue o real-time ranging e recorte a zona |
| "Interlock" sem "Reset Ready" | ainda há algo na zona de proteção | tire o objeto; aí aparece "Reset Ready" |
| RESET não funciona | zona de proteção ainda ocupada ("Interlock" sem "Reset Ready") ou erro ativo no display | tire o objeto da zona; com erro, resolva a causa primeiro. Pela rede ou por fio, o pulso precisa ter 100 ms ou mais |
| Erro 0028 logo depois de transferir | EDM "Not used" mas o fio vermelho está nos contatos de K1/K2 | aba Fiação: desmarque o EDM, ou use EDM = Apply |
| Transferência recusada | PNP/NPN não escolhido, zona vazia ou maior que o alcance | leia a lista do aviso e corrija |
| CODESYS não acha o SZ-V | protocolo não é EtherNet/IP, IP não transferido ou diferente de 192.168.100.24 | aba Rede / CLP mostra o motivo; refaça a Parte 3 |
| Forward Open recusado 0x0109 | tamanho da conexão errado | Status data = 40 bytes; Measurement data = 68 (O→T) e 100 (T→O) |
| Distâncias "65534" | o feixe não tem eco (nada até 60 m) ou aponta para fora do galpão | escolha outro feixe |
| Coils voltam a zero sozinhas | o CLP parou de mandar Modbus por mais de 1 s | confira o canal FC15 e o ciclo |
| Robô não parte no modo CLP | `Robo_Habilita` = 0 ou K1/K2 abertos | dê RESET no SZ-V e PARTIDA |

## Instalar e usar fora do HUB

1. Rode **INSTALAR.bat** (instala o Node.js se precisar).
2. Rode **INICIAR_SIMULADOR.bat**: a tela abre em http://localhost:3240. Sem o HUB, o Modbus usa a porta 5020 e o EtherNet/IP escuta em todas as placas.
3. **TESTAR.bat** roda os testes do núcleo e do programa; a última linha deve dizer "0 falha(s)".
