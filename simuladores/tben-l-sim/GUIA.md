# TBEN-L-SIM: CODESYS + EtherNet/IP + IO-Link

Tutorial completo (versão 0.4.0: célula 3D nova e realidade virtual no celular)

O TBEN-L-SIM é um remoto IO-Link de 8 portas (X0 a X7) que comanda uma célula 3D de paletização com elevador. Como o TBEN-L real da Turck, ele é **multiprotocolo**. Neste guia ele fala **EtherNet/IP** com o CODESYS, direto no Windows, pela rede virtual do HUB. O CODESYS é o **scanner**, e o TBEN-L-SIM é o **adapter**.

O programa pronto do CLP (`PRG_Paletizador`) faz a célula inteira funcionar: recebe caixas, empurra cada camada para o pallet no elevador, desce camada a camada e descarrega o pallet cheio.

## Arquitetura

```
  CODESYS (CLP)  192.168.100.10                  TBEN-L-SIM  192.168.100.23
  EtherNet/IP Scanner                            Adapter EtherNet/IP + mestre IO-Link
  ┌──────────────────────┐  O→T 12 bytes (saídas das portas)   ┌───────────────────────┐   IO-Link   ┌───────────────┐
  │ PRG_Paletizador      │ ─────────────────────────────────▶ │ X0…X7                 │ ──────────▶ │ esteiras,     │
  │ GVL_TBEN             │ ◀───────────────────────────────── │ dados + PQI por porta │ ◀────────── │ lasers, …     │
  └──────────────────────┘  T→O 34 bytes (entradas + PQI)     └───────────────────────┘             └───────────────┘
```

O EtherNet/IP vai do CLP ao TBEN. O **IO-Link** vai do TBEN até cada device (esteira, laser, válvulas…): é ponto a ponto, num cabo de 3 fios, e por isso é simulado dentro do TBEN.

## Mapa de dados

### As portas e os devices

| Porta | Device | Entradas (bytes) | Saídas (bytes) |
| --- | --- | --- | --- |
| X0 | C1 esteira de entrada | 2 | 2 |
| X1 | B1 laser de altura da caixa | 4 | — |
| X2 | Y1 válvulas do empurrador | 1 | 1 |
| X3 | K1 hub de entradas digitais | 2 | — |
| X4 | M1 inversor do elevador | 4 | 4 |
| X5 | B2 laser de posição do elevador | 4 | — |
| X6 | C2 esteira de saída de pallets | 2 | 2 |
| X7 | H1 torre sinaleira | — | 1 |

### Entradas: 34 bytes (T→O)

Cada porta começa num endereço par, para as WORDs ficarem alinhadas. Depois dos dados de cada porta vem o **PQI** dela (qualidade da porta). Os bytes "reservado" só alinham e ficam sem variável.

| Byte | Canal no CODESYS | Tipo | Conteúdo |
| --- | --- | --- | --- |
| 0 | X0_In_Status | BYTE | .0 rodando · .1 falha |
| 1 | X0_In_Speed | BYTE | velocidade atual (%) |
| 2 | X0_PQI | BYTE | qualidade da porta X0 |
| 4 | X1_In_Dist | WORD | distância medida (mm) |
| 6 | X1_In_Flags | BYTE | .0 medição válida · .1 SP1 |
| 7 | X1_In_Quality | BYTE | qualidade do sinal |
| 8 | X1_PQI | BYTE | |
| 10 | X2_In_Status | BYTE | .0 pressão OK · .1 falha de bobina |
| 11 | X2_PQI | BYTE | |
| 12 | X3_In_B0 | BYTE | .0 recuado · .1 avançado · .2 elevador embaixo · .3 elevador em cima · .4 pallet no elevador · .5 pallet na saída · .6 Partir · .7 Parar (NF) |
| 13 | X3_In_B1 | BYTE | .0 Rearmar · .1 emergência OK (NF) |
| 14 | X3_PQI | BYTE | |
| 16 | X4_In_Status | BYTE | .0 pronto · .1 em movimento · .2 falha · .3 freio liberado |
| 17 | X4_In_Fault | BYTE | código de falha do inversor |
| 18 | X4_In_Speed | WORD | velocidade (mm/s) |
| 20 | X4_PQI | BYTE | |
| 22 | X5_In_Dist | WORD | distância (mm): altura = 2900 − distância |
| 24 | X5_In_Flags | BYTE | |
| 25 | X5_In_Quality | BYTE | |
| 26 | X5_PQI | BYTE | |
| 28 | X6_In_Status | BYTE | .0 rodando · .1 falha |
| 29 | X6_In_Speed | BYTE | velocidade atual (%) |
| 30 | X6_PQI | BYTE | |
| 32 | X7_PQI | BYTE | |

**PQI** (Port Qualifier Information), em todas as portas: **.7 PQ** = dados válidos · **.6 DevCom** = device comunicando · **.5 DevErr** = device com erro. Com tudo certo, o PQI vale **16#C0**.

### Saídas: 12 bytes (O→T)

| Byte | Canal no CODESYS | Tipo | Conteúdo |
| --- | --- | --- | --- |
| 0 | X0_Out_Ctrl | BYTE | .0 liga · .1 reverso · .2 reset |
| 1 | X0_Out_Speed | BYTE | velocidade (%) |
| 2 | X2_Out_Valves | BYTE | .0 Y1 avançar · .1 Y2 recuar |
| 4 | X4_Out_Ctrl | BYTE | .0 habilita · .1 subir · .2 descer · .3 reset |
| 5 | X4_Out_Res | BYTE | reservado |
| 6 | X4_Out_Speed | WORD | velocidade (mm/s, máximo 400) |
| 8 | X6_Out_Ctrl | BYTE | .0 liga · .1 reverso · .2 reset |
| 9 | X6_Out_Speed | BYTE | velocidade (%) |
| 10 | X7_Out_Lamps | BYTE | .0 verde · .1 amarelo · .2 vermelho · .3 sirene |

No EtherNet/IP, as **WORDs já chegam na ordem de bytes do CODESYS**: uma distância de 800 mm aparece como 800. Por isso, na GVL, **xTrocarBytes fica FALSE**.

## Parte 1: No HUB e no simulador

1. No HUB, a aba **Rede virtual** deve mostrar **Rede pronta**. Ela cria 192.168.100.10 para o CODESYS e 192.168.100.23 para o TBEN-L-SIM.
2. Em **Dispositivos**, escolha o **Remoto IO-Link TBEN-L**. No campo de modo, deixe **EtherNet/IP (Windows)** e clique em **Iniciar**.
3. Na tela do simulador, embaixo do título, deve aparecer **"via EtherNet/IP"** e o link **Baixar EDS**. A faixa do módulo mostra **"EtherNet/IP: aguardando o CLP"**.
4. Por enquanto, deixe o simulador em **CLP demo**: ele mesmo comanda a célula. Clique em **Partir** para ver o ciclo completo antes de programar.

## A célula 3D

![Célula de paletização com o remoto TBEN-L](guia/celula-3d.jpg)

A célula fica dentro de um galpão, com piso pintado, área zebrada sob o elevador e painel elétrico na parede do fundo. Cada equipamento tem a etiqueta amarela com a mesma tag das portas do TBEN-L.

| Equipamento | Porta | O que observar no 3D |
| --- | --- | --- |
| Fechadora de caixas FC-01 | (fora do TBEN-L) | é dela que as caixas saem para a C1. A chave **PRODUÇÃO** e a lâmpada verde mostram a chegada de caixas |
| C1 esteira de rolos motorizados (MDR) | X0 | os rolos giram com a velocidade que o controlador de rolos devolve; LED verde = rodando, vermelho = falha |
| B1 laser de altura | X1 | o feixe vermelho desce até a caixa ou até os rolos; LED amarelo = SP1 |
| Y1 empurrador e terminal de válvulas | X2 | cilindro pneumático com guias; a placa acompanha a caixa até o pallet. LEDs amarelos nas bobinas |
| K1 hub de entradas e painel de operação | X3 | o hub fica ao lado do TBEN-L; o painel de operação (Partir, Parar, Rearmar e Emergência) fica preso na esteira, de frente para o operador |
| M1 elevador: motorredutor e inversor | X4 | motor de indução no topo, corrente e eixo girando; o visor do inversor mostra a velocidade em mm/s ou a falha |
| B2 laser de posição | X5 | feixe do alto até a placa refletora do carro |
| C2 saída de pallets | X6 | rolos girando e barreira de fim da saída (I5) |
| H1 torre sinaleira | X7 | verde, amarela e vermelha acendem com brilho |
| A1 TBEN-L-SIM | rede | na placa de montagem atrás da esteira, de frente para quem vem pela lateral. LEDs por porta, PWR, BUS e ERR; cabo de rede (verde) e alimentação vindos do painel elétrico pelo leito de cabos |

Na barra de baixo da tela:

| Comando | O que faz |
| --- | --- |
| **Vista** | leva a câmera para a visão geral, o remoto TBEN-L, o painel de operação, o elevador, a fechadora ou o alto |
| **Sinais IO-Link** | os oito cabos que saem do TBEN-L acendem na cor do estado da porta (verde OPERATE, amarelo partindo, vermelho erro) e mostram a troca cíclica de dados correndo pelo cabo |
| **Ocultar informações** | esconde o quadro de estado e as dicas que ficam por cima do 3D (o botão volta a mostrar) |
| **Realidade virtual** | abre o QR Code para ver a célula no celular, com óculos (veja **Realidade virtual no celular**) |

Clique num equipamento, ou numa porta do TBEN-L, para abrir a porta dele no painel da direita. Arraste para girar, botão direito para deslocar e roda do mouse para aproximar.

![O TBEN-L-SIM e o hub K1 com os Sinais IO-Link ligados](guia/tben-3d.jpg)

Tire o cabo de uma porta (aba **Falhas** → "Desconectar o device da porta") e veja no 3D: o conector M12 sai da porta e fica pendurado, o LED da porta pisca, o ERR acende e, com os Sinais IO-Link ligados, o cabo fica vermelho.

### O que é fiel e o que é aproximação no 3D

- **TBEN-L:** carcaça preta de 60,4 x 230,5 x 38,8 mm (datasheet do TBEN-L5-8IOL), conectores M12 em duas colunas e dois furos de fixação. A posição exata dos conectores de rede (P1, P2) e de alimentação (X1, X2) é interpretação; a identificação "TBEN-L-SIM" é do simulador, não da Turck.
- **Motor do elevador:** o desenho do motor de indução (STEP) do professor, convertido sem alterar as cotas. O redutor, o inversor e os demais equipamentos têm proporções de catálogo, sem cotas de um fabricante.
- **Posições e alturas** da esteira, do empurrador, do elevador, dos lasers e da saída são as do núcleo da simulação: o que se vê é o que o CLP lê.
- **Trajeto dos cabos** é ilustrativo; o brilho dos Sinais IO-Link é representação.

## Parte 2: No CODESYS, o projeto

1. **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
2. Botão direito em **Device** → **Add Device** → **Ethernet**. Na aba General, interface **SIM-HUB (192.168.100.10)**, e **desmarque** "Adjust operating system settings".
3. Botão direito nessa **Ethernet** → Add Device → **EtherNet/IP Scanner**.

### 2.1 Adicionar o TBEN-L-SIM

1. Baixe o EDS: no HUB, **Dispositivos → Remoto IO-Link TBEN-L → Arquivos para o CLP** → `0493000C01010100_TBEN-L-SIM_EIP.eds` (ou **Baixar EDS**, na tela do simulador).
2. **Tools → Device Repository → Install** → escolha o EDS.
3. Botão direito em **EtherNet_IP_Scanner** → Add Device → **TBEN-L-SIM (simulador)**.
4. Dois cliques no TBEN → **General** → **IP Address = 192.168.100.23**.

### 2.2 Conexão e tamanhos

Aba **Connections** → conexão **Exclusive Owner (34 bytes de entrada, 12 de saída)**:

| Campo | Valor |
| --- | --- |
| O→T size (saída) | **12 bytes** |
| T→O size (entrada) | **34 bytes** |
| RPI | 10 a 30 ms (20 ms é um bom valor) |
| Connection type T→O | Point to Point |

Se o tamanho não bater, o Forward Open é recusado e a conexão não abre.

## Parte 3: GVL, funções e programa

Os arquivos estão no HUB, em **Dispositivos → Remoto IO-Link TBEN-L → Arquivos para o CLP**: `GVL_TBEN.st`, `Tipos_e_Funcoes.st` e `PRG_Paletizador.st`. Abra cada um no Bloco de Notas e copie o conteúdo para o CODESYS.

1. **GVL_TBEN:** botão direito em **Application** → Add Object → **Global Variable List** → nome `GVL_TBEN`. Cole o conteúdo do `GVL_TBEN.st`. Confira que **`xTrocarBytes : BOOL := FALSE;`**.
2. **Tipos e funções:** o `Tipos_e_Funcoes.st` tem vários blocos. Crie **cada um como um objeto separado**, com o mesmo nome:
   - `E_Estado` e `E_Passo`: Add Object → **DUT** → tipo **Enumeration**;
   - `F_U16`, `F_W16` e `F_PortaOk`: Add Object → **POU** → tipo **Function**.
3. **Programa:** Add Object → **POU** → `PRG_Paletizador`, tipo **Program**, linguagem **ST**. Cole o conteúdo do `PRG_Paletizador.st`.
4. **Tarefa:** dois cliques em **MainTask** → **Add Call** → `PRG_Paletizador`. Sugestão: **Cyclic, 20 ms**.

## Parte 4: I/O Mapping

Dois cliques no TBEN → aba **EtherNet/IP I/O Mapping**. Os canais do EDS têm **o mesmo nome das variáveis da GVL**: em cada um, clique em **…** na coluna Variable e escolha a variável de mesmo nome em `GVL_TBEN`.

- **Entradas:** de `X0_In_Status` até `X7_PQI` (24 canais).
- **Saídas:** de `X0_Out_Ctrl` até `X7_Out_Lamps` (9 canais).
- Os canais **`_reservado`** ficam **sem variável**.

Exemplo: o canal `X1_In_Dist` vai para `GVL_TBEN.X1_In_Dist`; o canal `X4_Out_Speed` vai para `GVL_TBEN.X4_Out_Speed`.

## Parte 5: Testar

1. **Build** (F11): 0 erros.
2. **Online → Login** (Alt + F8) → aceite o download → **Start** (F5).
3. Na tela do simulador, clique em **CODESYS** (ao lado de CLP demo e Manual). A faixa do módulo muda para **"EtherNet/IP: CODESYS conectado (conexão de I/O ativa)"**.
4. Clique em **Partir**, na tela do simulador. O programa do CLP passa a comandar a célula:

| O que observar | Resultado esperado |
| --- | --- |
| Torre sinaleira | verde com a célula em automático |
| Esteira de entrada | traz as caixas até o empurrador |
| Laser de altura (X1) | `X1_In_Dist` muda quando a caixa passa |
| Empurrador (X2) | avança e recua a cada camada |
| Elevador (X4 e X5) | desce uma camada por vez; `X5_In_Dist` acompanha a altura |
| Contador | "x de 12" sobe a cada caixa |
| **Emergência**, na tela | tudo para; torre vermelha. Destrave e clique em **Rearmar** |

### Diagnóstico IO-Link

Na tela do simulador, selecione uma porta e injete uma falha (por exemplo, **cabo rompido**). No CODESYS, o **PQI** da porta muda (DevCom cai) e o programa mostra a mensagem de falha. Remova a falha e clique em **Rearmar**.

No EtherNet/IP, a **configuração das portas** (modo, validação, Data Storage) e os **parâmetros ISDU** dos devices são feitos pela tela do simulador, nas abas **Porta** e **ISDU**. No PROFINET, o CLP pode mandá-los pelos registros 0x0200 e 0xB400.

## Realidade virtual no celular

Com um celular e um óculos de realidade virtual simples (tipo VR Box), dá para entrar na célula: andar em volta do elevador, olhar o TBEN-L de perto e ver tudo se mexendo ao vivo. Pelo óculos também dá para usar o **painel de operação**, a **chave da fechadora** e os **cabos das portas do TBEN-L**.

### O que precisa

- um celular com giroscópio (quase todos têm);
- um óculos tipo VR Box, em que o celular encaixa deitado;
- o celular no **mesmo Wi-Fi** do computador que roda o simulador;
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

![Janela do QR Code na tela do PC](guia/vr-janela-qr.jpg)

1. Na tela do simulador, clique em **Realidade virtual** (barra de baixo). Abre a janela com o QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC. A escolha vai dentro do QR Code.
3. Deixe marcada a caixa **O que o óculos pode fazer** se a pessoa for mexer na célula. Desmarcada, o óculos só observa.
4. Aponte a câmera do celular para o QR Code e abra o endereço (ele começa com `https://` e usa a porta da tela + 5000).
5. O celular avisa que **a conexão não é particular**. É esperado: o simulador usa um certificado próprio. Toque em **Avançado** e depois em **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**. O aviso volta só se o IP do PC mudar.
6. Na tela de preparo, espere as linhas verdes (simulador, célula 3D e interação) e toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação**.
7. Deite o celular, encaixe no óculos e olhe em volta.

![Tela de preparo no celular](guia/vr-preparo.jpg)

![O que aparece no celular: uma imagem para cada olho](guia/vr-dois-olhos.jpg)

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu com seis botões. Fique olhando um botão por 1 segundo para escolher. Olhar reto para baixo, no meio, não escolhe nada.

![Menu do olhar](guia/vr-menu.jpg)

| Botão | O que faz |
| --- | --- |
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações (fica à sua esquerda; começa oculto) |
| Andar / Parar | anda para onde você olha, até escolher Parar |
| Recentrar | volta a olhar para o equipamento do ponto (andando livre: para o elevador) |
| Etiquetas | liga ou desliga as etiquetas do TBEN-L, do elevador, da esteira e da torre |
| Sinais IO-Link | acende os cabos das oito portas na cor do estado de cada porta |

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

### Como mexer na célula pelo óculos

Perto do painel de operação, da fechadora ou do TBEN-L aparece, ao lado do equipamento, um visor ampliado (no meio, não aciona nada) e os botões do olhar em volta. Fique olhando um botão por **0,9 s** para acionar; desfazer (recolocar um cabo, soltar a emergência) leva **0,5 s**. Um anel verde mostra o tempo correndo.

1. Escolha **Próximo ponto** até chegar ao **Painel de operação**. Olhe para **Partir**: a célula parte em automático (o botão é um pulso, como no painel real). **Parar** para; **Rearmar** tira a célula de falha ou emergência.
2. A **Emergência** é o próprio cogumelo vermelho do painel: olhe para ele por 0,9 s para apertar e de novo por 0,5 s para destravar. Depois, olhe para **Rearmar**.
3. No ponto **Fechadora de caixas**, olhe para **Parar produção** para cortar a chegada de caixas, ou **Ligar produção** para voltar.
4. No ponto **Remoto TBEN-L e hub K1** aparece um botão por porta. Olhe para **X3 · tirar cabo**: o conector sai da porta, o mestre IO-Link perde o hub K1 (SEM_DEVICE, evento 0x1800) e o CLP vê o PQI cair. Olhe de novo para **X3 · recolocar**: a porta passa por STARTUP e volta a OPERATE.

![Painel de operação pelo óculos](guia/vr-painel.jpg)

![Cabos das portas do TBEN-L pelo óculos](guia/vr-tben.jpg)

| Pelo óculos | No simulador | Na tela do PC |
| --- | --- | --- |
| Partir, Parar, Rearmar | pulso de 0,6 s no botão (I6, I7 e I8 do hub K1) | o botão afunda no 3D; o log diz "Óculos: botão PARTIR…" |
| Emergência | aperta ou destrava (I9 do hub K1) | o cogumelo afunda; torre vermelha com sirene |
| Ligar / Parar produção | liga ou corta a chegada de caixas | a chave da fechadora gira; a caixa "Chegada de caixas" acompanha |
| X0 a X7 · tirar cabo / recolocar | a porta fica sem device (como a falha "Desconectar o device da porta") | o conector sai da porta; LEDs e aba Falhas acompanham |

Só isso é comandado pelo óculos. Para o óculos voltar a só observar, desmarque **O que o óculos pode fazer** na janela do QR Code: os botões somem do óculos na hora e o simulador recusa qualquer comando dele. O botão de pulso é solto pelo próprio simulador; se o celular perder o Wi-Fi com o dedo no botão, ele não fica apertado.

### Pontos de observação

| Ponto | Onde fica |
| --- | --- |
| Visão geral da célula | na frente da célula, à direita: vê a fechadora, a esteira, o elevador e a saída |
| Painel de operação | diante do painel preso na esteira (Partir, Parar, Rearmar e Emergência) |
| Remoto TBEN-L e hub K1 | atrás da esteira, de frente para a placa de montagem com o TBEN-L e o hub K1 |
| Fim da esteira e empurrador | ao lado do batente da C1: vê o laser B1, o empurrador e o pallet no elevador |
| Elevador e saída de pallets | na frente do elevador, olhando a C2 e o motorredutor |
| Fechadora de caixas (entrada) | diante da chave de produção da fechadora |
| Painel elétrico e cabo de rede | perto do painel elétrico (CLP), de onde sai o cabo de rede até o TBEN-L |
| Do alto (passarela) | a 4,8 m de altura, vendo o arranjo inteiro (não há escada desenhada) |

### O espelho do óculos

Quando alguém entra de óculos, aparece na barra de baixo o botão **Ver o que o óculos vê**. Ligado, a tela do PC mostra a cena da cabeça de quem está de óculos, ao vivo: a turma acompanha pelo projetor. A faixa no canto diz o ponto, o comando e se os Sinais IO-Link estão ligados. Com dois óculos ou mais, escolha qual mostrar. **Sair do espelho** devolve a câmera.

![Espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas comuns na realidade virtual

| O que acontece | O que fazer |
| --- | --- |
| O celular não abre o endereço | confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere as portas no firewall. No HUB: botão **Configurar a rede** (precisa ser clicado de novo uma vez depois desta versão). Fora do HUB: botão direito em `LIBERAR_FIREWALL_VR.bat`, na pasta do simulador, e **Executar como administrador**. Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" quando perguntar |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| Os botões não aparecem perto do painel | a caixa **O que o óculos pode fazer** está desmarcada na tela do PC (a tela de preparo do celular avisa "você só observa") |
| A janela diz que a realidade virtual não iniciou | a porta está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação

- sem correção da distorção das lentes; o campo de visão é estimado pelo tamanho da tela;
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- o óculos mostra o estado com o atraso da rede (em geral imperceptível no Wi-Fi local; não medido numa rede real);
- o brilho que corre nos cabos com os Sinais IO-Link representa a troca cíclica de dados; não é a velocidade real do IO-Link;
- não foi testado com celular, óculos e controle de verdade, nem no iPhone, nem dentro do HUB numa rede Wi-Fi real.

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| "Adapter not configured yet" no CODESYS | CLP fora de RUN, ou a placa SIM-HUB do nó Ethernet mudou | Login e Start; no nó **Ethernet**, escolha de novo a **SIM-HUB** |
| Forward Open recusado | tamanhos diferentes de 34 / 12 bytes | confira a conexão (Parte 2.2) |
| Conectou, mas a célula não se mexe | o simulador não está no modo **CODESYS** | clique em **CODESYS** na tela do simulador |
| Simulador sem "Baixar EDS" e sem rede | iniciado no modo **Demonstração** | no HUB, pare e inicie no modo **EtherNet/IP (Windows)** |
| Distância ou velocidade absurdas (ex.: 800 virando 8195) | `xTrocarBytes` em TRUE | no EtherNet/IP, deixe **FALSE** |
| Uma porta com PQI 16#00 | falha injetada ou device trocado | aba **Porta** da tela do simulador |
| Saídas zeradas de repente | CLP em STOP ou conexão perdida | Start no CODESYS |

## PROFINET (opcional, em máquina virtual Linux)

O mesmo TBEN-L-SIM também fala **PROFINET real**, mas esse modo usa a pilha p-net, que só roda no Linux. Ele exige uma máquina virtual (VirtualBox com Ubuntu), com uma placa host-only dedicada ao PROFINET, e o CODESYS usa essa placa, não a SIM-HUB. O passo a passo está no `README.md` do simulador e em `codesys/LEIA-ME.md`.
