# Sensor de temperatura PT100 TR66: guia passo a passo

Um termômetro **Omnigrad S TR66** (Pt100 com poço de barra usinada, flangeado) mede a temperatura na saída de um forno de carga de petróleo. O transmissor do cabeçote entrega **4…20 mA**. No CLP você recebe a corrente, faz a escala, programa a partida do forno e controla a temperatura.

![Tela do simulador com o Ajuste rápido em regime: o TR66 em 3D, o processo em 3D, a tendência e a aba Medição](guia/tela-geral.png)

A tela tem três colunas: o instrumento à esquerda, o processo no meio e os painéis à direita. Os botões **Instrumento** e **Painéis**, no topo (ou **Ocultar**, em cada coluna), escondem as laterais e deixam o processo na largura toda. O navegador lembra a escolha.

![Painéis laterais ocultos: o processo 3D, a tendência e o osciloscópio ocupam a largura toda](guia/paineis-ocultos.png)

## Para quem é

- Para quem vai **programar o CLP**: escala de entrada analógica, tratamento de falha do transmissor, sequência de partida com intertravamento e malha de controle PI.
- Para a **aula de instrumentação**, mesmo sem CLP: Pt100, poço termométrico, tempo de resposta, ligação a 2, 3 e 4 fios, laço de corrente e configuração do transmissor por HART.

O simulador troca dados com o CLP por **Modbus TCP**. Ele é o **cliente**; o CLP é o **servidor**.

## O processo em uma página

![Planta em 3D: bomba, forno H-101, tubo de saída com o TT-101 e os rótulos com os valores](guia/processo-3d-geral.jpg)

| Elemento | O que faz | Variável no CLP |
| --- | --- | --- |
| Bomba **P-101** | Empurra a carga (óleo cru) pela serpentina do forno | comando `LIGA_P101`, retorno `P101_LIGADA` |
| Transmissor de vazão **FT-101** | Mede a vazão de carga. Nominal: 80 m³/h | `FT101` |
| Forno **H-101** | Aquece o óleo de 120 °C para cerca de 340 °C | `BMS_ESTADO`, `BE101_CHAMA` |
| Válvula de bloqueio **XV-101** | Abre e fecha o gás. Quem comanda é o intertravamento do forno | `XV101_ABERTA` |
| Válvula de controle **TV-101** | Dosa o gás do queimador: é a saída do seu controle | comando `TV101_SP`, posição `ZT101` |
| Termômetro **TT-101** (o TR66) | Mede a temperatura de saída e entrega 4…20 mA | `TT101_uA` |
| Termostato **TSHH-101** | Segurança independente: desarma o forno em 390 °C | `TSHH101` |
| Chave de vazão **FSL-101** | Segurança: desarma com menos de 25 m³/h | `FSL101` |

O mesmo processo aparece como **sinótico 2D** (botão no topo do cartão do processo). Sem placa de vídeo ou WebGL, a tela usa o sinótico sozinha.

![Sinótico 2D do forno: bomba, serpentina, chama, válvulas, TT-101 e o estado do intertravamento](guia/sinotico-2d.png)

Na vista 3D: arraste para girar, role para aproximar, botão direito para deslocar. Os botões **Geral, Forno, TR66, Bomba, Válvulas** levam a câmera a cada equipamento. **Corte** abre o forno e o tubo. **Rótulos** liga e desliga os valores.

![Forno em corte: serpentina e chama](guia/processo-3d-forno-corte.jpg)

![Bomba P-101 e as válvulas de gás XV-101 e TV-101](guia/processo-3d-bomba-valvulas.jpg)

Números que valem decorar:

- **4 mA = 4000 µA = 0 °C** e **20 mA = 20000 µA = 400 °C** (faixa como o transmissor vem no pedido).
- Corrente abaixo de **3,8 mA** ou acima de **20,5 mA** não é temperatura: é **falha do transmissor**.
- Laço aberto (fio solto) = **0 mA**.
- O poço atrasa a leitura: **t50 = 37 s** e **t90 = 115 s** (ponta de 18 mm, dados do datasheet).

## O instrumento

A coluna da esquerda mostra o TR66 **em escala**. Ela abre com o modelo em **3D**, que gira com o mouse:

- **Corte** tira a metade da frente e mostra o furo do poço, o inserto e o Pt100 na ponta.
- **Explodir** separa tampa, transmissor, inserto, cabeçote, pescoço e poço.
- **Nomes** liga e desliga as etiquetas, que mostram os valores ao vivo (corrente do transmissor, temperatura do Pt100 e do cabeçote).
- **Centralizar** volta ao enquadramento inicial.

![Instrumento em 3D: montado, em corte com o Pt100 na ponta do inserto, e explodido](guia/instrumento-3d.png)

O botão **Desenho 2D** troca o 3D pelo desenho técnico montado no tubo, com vista externa, corte e cotas. As cotas mudam quando você troca pescoço, poço, flange ou imersão na aba **TR66**; o 3D usa as mesmas medidas.

![Desenho em escala do TR66: cabeçote, pescoço, flange, poço e o detalhe da ponta com o Pt100](guia/desenho-tr66.png)

| Parte | O que é |
| --- | --- |
| Cabeçote | Caixa com o transmissor iTEMP TMT182 dentro. O transmissor aguenta até 85 °C |
| Pescoço | Afasta o cabeçote do calor do processo. Mais longo = cabeçote mais frio |
| Flange | Fixa o termômetro no bocal do tubo |
| Poço termométrico | Barra usinada que fica dentro do fluido. Protege o sensor e permite trocar o inserto sem parar o processo |
| Inserto | Haste de 6 mm com o elemento **Pt100** na ponta, apertada por mola contra o fundo do poço |

Embaixo do instrumento aparece o **código de pedido** montado com as suas escolhas.

![TR66 em 3D com o tubo em corte: o poço dentro do óleo](guia/processo-3d-tr66-corte.jpg)

Regras de instalação que a tela confere e avisa:

- Imersão: **U > D/2 + h** (a ponta precisa passar do centro do tubo).
- Velocidade do fluido menor que a máxima permitida para aquela imersão.
- Cabeçote abaixo de 85 °C.

## Como o sinal viaja

A aba **Medição** mostra a cadeia inteira, de cima para baixo. É o melhor lugar para entender de onde vem cada erro.

![Aba Medição: fluido, poço e inserto, Pt100 e saída 4…20 mA](guia/aba-medicao.png)

1. **Fluido no ponto de medição:** a temperatura real, que o instrumento não conhece.
2. **Poço e inserto:** o calor atravessa a parede do poço. Daí vem o **atraso**.
3. **Pt100:** a resistência sobe com a temperatura (100 Ω em 0 °C, IEC 60751).
4. **Saída 4…20 mA:** o transmissor converte a resistência em corrente, dentro da faixa configurada.

A linha **Erro total (medida − real)** mostra quanto a medição está errando agora.

## Três jeitos de usar

No topo da tela, escolha quem comanda o processo:

| Modo | Para quê | O que acontece |
| --- | --- | --- |
| **Manual** | Aula sobre o instrumento, sem CLP | Bomba, queimador e válvula pelos botões da aba Comando |
| **CLP real** | Treinamento | O simulador conecta no seu CLP. Você programa escala, sequência e controle |
| **Ajuste rápido** | Demonstração | Um CLP virtual parte o forno sozinho e controla em 340 °C |

A aba **Comando** muda conforme o modo.

**Manual:** os botões da bomba, do queimador e do reset, e a abertura da válvula de gás. Um aviso azul diz em que passo a partida está e, se travou, o que falta.

![Aba Comando no modo Manual, com o forno parado: "Comece ligando a bomba"](guia/aba-comando-manual.png)

Para acender: ligue a bomba; com vazão acima de 25 m³/h, clique em **Queimador** (15 s de purga e 4 s de ignição); depois abra a válvula de gás.

![Aba Comando no modo Manual com a chama acesa: "Abra a válvula TV-101 para aquecer"](guia/aba-comando-manual-chama.png)

**Ajuste rápido:** a IHM do CLP virtual.

![Aba Comando no Ajuste rápido: IHM do CLP virtual com setpoint, ganho, integral e escala da entrada analógica](guia/aba-comando-clp-virtual.png)

**CLP real:** só mostra o que o seu CLP está mandando.

![Aba Comando no modo CLP real: bits de comando recebidos, abertura pedida e setpoint informado](guia/aba-comando-clp.png)

O **Painel de campo**, na parte de baixo da aba Comando, existe nos três modos. Com ele o instrutor cria distúrbios: vazão de carga, temperatura de entrada, pressão do gás, temperatura ambiente e **Apagar a chama**.

Os botões **1× 2× 5× 10×**, no topo, aceleram o tempo do processo.

## Parte 1: ver funcionando (Ajuste rápido)

1. No HUB: **Dispositivos** → **Sensor de temperatura PT100 TR66** → **Iniciar**. Fora do HUB: clique duas vezes em `INICIAR_SIMULADOR.bat`.
2. Clique em **Ajuste rápido**, no topo.
3. Clique em **10×** para não esperar.

O CLP virtual liga a bomba, espera a vazão, pede o queimador, espera a purga e a ignição e sobe a temperatura em rampa até 340 °C.

Confira: o chip do topo mostra **CLP virtual 127.0.0.200:502** com a bolinha verde. A troca de dados é Modbus TCP de verdade, só que dentro deste PC.

![Tendência na partida: a medida (amarelo) vem atrasada em relação à temperatura real (vermelho)](guia/tendencia-partida.png)

No gráfico, a linha **medida pelo TR66** sempre chega depois da **temperatura real**. Esse é o atraso do poço. Por causa dele o CLP sobe o setpoint em **rampa**: se abrisse toda a válvula de uma vez, o forno passaria do ponto antes de o CLP perceber.

Na aba **Comando** fica a IHM do CLP virtual: ligar o forno, automático ou manual, setpoint, ganho, integral e a **escala da entrada analógica**.

## O forno e o intertravamento

O intertravamento de segurança do queimador (BMS) é "fiado": funciona **mesmo sem o CLP**, como numa planta real. O CLP só **pede** o queimador e **reseta**.

Sequência quando o CLP pede o queimador (`LIGA_QUEIMADOR`):

| Estado (`BMS_ESTADO`) | O que acontece | Duração |
| --- | --- | --- |
| 0 · Parado | Espera o pedido e os permissivos: bomba ligada, vazão ≥ 25 m³/h, gás ≥ 0,5 bar, temperatura < 390 °C | — |
| 1 · Purga | Ventila a câmara antes de acender | 15 s |
| 2 · Ignição | Abre a XV-101 e acende | 4 s |
| 3 · Chama acesa | A TV-101 passa a obedecer ao CLP | — |
| 4 · TRIP | Forno desarmado: gás fechado até o reset | — |

Causas de trip (`TRIP_CAUSA`):

| Código | Causa | Como provocar |
| --- | --- | --- |
| 1 | **FSL-101**: vazão baixa na serpentina por mais de 2 s | Baixe a vazão de carga para menos de 25 m³/h, ou desligue a bomba |
| 2 | **TSHH-101**: temperatura de saída em 390 °C | Abra demais a válvula de gás |
| 3 | **BE-101**: falha de chama | Botão **Apagar a chama** |
| 4 | **PSL-102**: pressão baixa de gás | Baixe a pressão do gás para menos de 0,5 bar |

![Forno em TRIP na vista 3D: XV-101 fechada e potência zero](guia/trip-3d.png)

**Para rearmar:** retire o pedido de queimador e dê um pulso em `RESET_TRIP` (o forno rearma na subida do bit). Com TSHH, espere a temperatura cair abaixo de 380 °C.

**Falha segura:** se a comunicação com o CLP cair por 3 ciclos seguidos, todos os comandos vão a zero.

## Mapa Modbus

A aba **Modbus** mostra o mapa com os valores ao vivo. Os endereços são contados a partir das **bases** configuradas na mesma aba (padrão 0).

Os endereços abaixo são **de protocolo** e começam em 0. Nos catálogos, o mesmo registrador aparece como **40001** (holding 0) ou **30001** (input 0). Em softwares que contam a partir de 1, some 1. A aba Modbus mostra as três notações lado a lado.

![Aba Modbus no modo CLP real: IP do CLP, porta, bases, função de leitura e as duas tabelas](guia/aba-modbus.png)

**O simulador escreve, o CLP lê** (FC 16, holding registers):

| End. | Variável | Unidade | Observação |
| --- | --- | --- | --- |
| 0 | `TT101_uA` | µA | 4000 = 4 mA, 20000 = 20 mA. Falha: 3600 ou 21600. Laço aberto: 0 |
| 1 | `TT101_PV` | PV × 10 | PV digital do transmissor, na unidade dele. −32768 = sensor em falha |
| 2 | `FT101` | m³/h × 10 | Vazão de carga |
| 3 | `ZT101` | % × 10 | Posição real da válvula de gás |
| 4 | `STATUS` | bits | Veja abaixo |
| 5 | `TT100` | °C × 10 | Temperatura de entrada |
| 6 | `BMS_ESTADO` | — | 0 parado, 1 purga, 2 ignição, 3 chama, 4 trip |
| 7 | `TRIP_CAUSA` | — | 0 nenhuma, 1 FSL, 2 TSHH, 3 chama, 4 gás |
| 8 | `TT101_CABECOTE` | °C × 10 | Temperatura no cabeçote (limite 850) |
| 9 | `BATIMENTO` | — | Muda a cada ciclo. Se parar, a comunicação caiu |

Bits do `STATUS`: 0 `P101_LIGADA` · 1 `BE101_CHAMA` · 2 `TRIP` · 3 `TT101_FALHA` · 4 `FSL101` · 5 `TSHH101` · 6 `PRONTO` · 7 `XV101_ABERTA`.

**O CLP escreve, o simulador lê** (FC 04 input registers, ou FC 03):

| End. | Variável | Unidade | Observação |
| --- | --- | --- | --- |
| 0 | `COMANDO` | bits | Veja abaixo |
| 1 | `TV101_SP` | % × 10 | Abertura pedida para a válvula de gás (0 a 1000) |
| 2 | `TIC101_SP` | °C × 10 | Setpoint. Só aparece no gráfico do simulador |
| 3 | reserva | — | |

Bits do `COMANDO`: 0 `LIGA_P101` · 1 `LIGA_QUEIMADOR` · 2 `RESET_TRIP` · 3 `SIRENE`.

## Parte 2: no CODESYS, a rede passo a passo

1. **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
2. Botão direito em **Device** → **Add Device** → **Ethernet**. Na aba General, em **Interface**, escolha a placa de rede por onde o simulador chega. No HUB: **SIM-HUB (192.168.100.10)**.
3. Botão direito em **Ethernet** → **Add Device** → Modbus → **Modbus TCP Slave Device**. O CODESYS passa a ser o servidor.
4. Na configuração do Slave Device: **Slave Port 502**, **Holding Registers (%IW)** com **10** e **Input Registers (%QW)** com **4** (para usar tudo), endereço inicial 0.

   > **Não é obrigatório criar todos os endereços.** Se o CLP tiver menos coils, entradas ou registradores do que o simulador usa (ou nenhum de uma área), o simulador troca só os que existem: os outros ficam em 0 (desligado) e o log avisa uma vez, por exemplo *"O CLP não tem todos os coils que o simulador usa (0 a 8): existem só até o 3"*. A conexão continua. Crie só o que o seu programa usa.

5. **MainTask**: Cyclic, 20 ms. Em **Add Call**, primeiro `PRG_Modbus_IO`, depois o seu programa.

| Quem | IP | Papel |
| --- | --- | --- |
| CODESYS (CLP) | No HUB, **192.168.100.10** (o campo do simulador já vem com ele). Fora do HUB, o IP do PC onde o CODESYS roda | Servidor Modbus TCP, porta 502 |
| Simulador | Cliente, sem IP próprio | Cliente Modbus TCP |

No simulador:

1. Clique em **CLP real**, no topo.
2. Aba **Modbus**: confira o **IP do CLP** e clique em **Conectar**.

Confira: o chip do topo fica verde com **CLP 192.168.100.10:502** e a linha **Ciclos ok / erros** conta só na esquerda.

**CLP com uma área só de registradores** (sem separar holding e input): escolha **FC 03** em Função de leitura e ponha a **Base de leitura** em outro endereço, por exemplo 100.

## Parte 3: as variáveis (GVL) e o mapeamento

Os três arquivos estão no cartão do HUB, em **Arquivos para o CLP**: `GVL_TR66.st`, `PRG_Modbus_IO.st` e `PRG_Forno.st`.

Crie uma GVL chamada `GVL_TR66` e cole o conteúdo do arquivo. É **uma variável por sinal**, com os mesmos nomes da aba Modbus:

```
VAR_GLOBAL
    (* o simulador escreve, o CLP lê *)
    TT101_uA        : INT;     (* holding 0   %IW0   corrente em µA: 4000 = 4 mA, 20000 = 20 mA *)
    TT101_PV        : INT;     (* holding 1   %IW1   PV digital x 10 *)
    FT101           : INT;     (* holding 2   %IW2   vazão, m³/h x 10 *)
    ZT101           : INT;     (* holding 3   %IW3   posição da válvula de gás, % x 10 *)
    P101_LIGADA     : BOOL;    (* holding 4   %IW4   bit 0 *)
    BE101_CHAMA     : BOOL;    (*                    bit 1 *)
    TRIP            : BOOL;    (*                    bit 2 *)
    TT101_FALHA     : BOOL;    (*                    bit 3 *)
    FSL101          : BOOL;    (*                    bit 4 *)
    TSHH101         : BOOL;    (*                    bit 5 *)
    PRONTO          : BOOL;    (*                    bit 6 *)
    XV101_ABERTA    : BOOL;    (*                    bit 7 *)
    TT100           : INT;     (* holding 5   %IW5   temperatura de entrada, °C x 10 *)
    BMS_ESTADO      : INT;     (* holding 6   %IW6   0 parado, 1 purga, 2 ignição, 3 chama, 4 trip *)
    TRIP_CAUSA      : INT;     (* holding 7   %IW7   0 nenhuma, 1 FSL, 2 TSHH, 3 chama, 4 gás *)
    TT101_CABECOTE  : INT;     (* holding 8   %IW8   °C x 10 *)
    BATIMENTO       : INT;     (* holding 9   %IW9   muda a cada ciclo *)
    (* o CLP escreve, o simulador lê *)
    LIGA_P101       : BOOL;    (* input 0     %QW0   bit 0 *)
    LIGA_QUEIMADOR  : BOOL;    (*                    bit 1 *)
    RESET_TRIP      : BOOL;    (*                    bit 2 *)
    SIRENE          : BOOL;    (*                    bit 3 *)
    TV101_SP        : INT;     (* input 1     %QW1   abertura pedida, % x 10 *)
    TIC101_SP       : INT;     (* input 2     %QW2   setpoint, °C x 10 *)
END_VAR
```

O `PRG_Modbus_IO` copia cada endereço para a variável de mesmo nome e monta a palavra de comando. Chame no início da MainTask. Trecho:

```
GVL_TR66.TT101_uA    := WORD_TO_INT(%IW0);      (* holding 0 *)
wStatus              := %IW4;                   (* holding 4: palavra de estado *)
GVL_TR66.P101_LIGADA := wStatus.0;
GVL_TR66.TRIP        := wStatus.2;
...
wComando   := 0;
wComando.0 := GVL_TR66.LIGA_P101;
wComando.1 := GVL_TR66.LIGA_QUEIMADOR;
%QW0 := wComando;                               (* input 0: palavra de comando *)
%QW1 := INT_TO_WORD(GVL_TR66.TV101_SP);         (* input 1 *)
```

Se o CODESYS mapear o Slave Device a partir de outro endereço (veja a aba **Modbus TCP Slave Device I/O Mapping**), some esse início a todos os endereços.

## Parte 4: o programa

O que o seu programa precisa fazer. Tente escrever antes de abrir o `PRG_Forno.st`, que é a solução de referência (a mesma lógica do CLP virtual).

**1. Escala.** Da corrente para a temperatura:

```
T (°C) = LRV + (uA − 4000) / 16000 × (URV − LRV)        como vem no pedido: LRV = 0, URV = 400
rPV := rLRV + (INT_TO_REAL(GVL_TR66.TT101_uA) - 4000.0) / 16000.0 * (rURV - rLRV);
```

**2. Falha do transmissor.** Corrente fora de 3,8 a 20,5 mA não é medição:

```
xFalhaTT := GVL_TR66.TT101_uA < 3700 OR GVL_TR66.TT101_uA > 20600;
```

**3. Sequência.** A bomba parte primeiro. O queimador só é pedido com vazão, sem falha do TT-101 e sem trip:

```
GVL_TR66.LIGA_P101      := xLigar;
GVL_TR66.LIGA_QUEIMADOR := xLigar AND NOT xFalhaTT AND NOT GVL_TR66.TRIP AND rVazao >= 30.0;
```

**4. Controle PI.** Só com chama acesa (`BMS_ESTADO = 3`). A saída vai para `TV101_SP` (% × 10). Use **rampa** no setpoint e anti-windup, como no arquivo de referência. Ajustes que funcionam: Kc = 0,25 %/°C, Ti = 70 s, rampa de 1 °C/s.

**5. Alarmes.** Falha do TT-101, trip e temperatura alta (por exemplo, PV > setpoint + 25 °C) ligam a `SIRENE`.

A escala fica **no programa do CLP**. Se alguém mudar a faixa do transmissor pelo HART e não mudar no CLP, o CLP passa a ler errado. É assim na planta, e é uma boa experiência para a aula.

## Parte 5: testar

| Ação | O que deve acontecer |
| --- | --- |
| Conectar (aba Modbus) | Chip verde, **Ciclos ok** subindo, `BATIMENTO` mudando no CODESYS |
| `xLigar := TRUE` | A bomba liga, a vazão sobe para 80 m³/h |
| Vazão acima de 30 m³/h | `BMS_ESTADO` passa por 1 (purga, 15 s), 2 (ignição, 4 s) e 3 (chama) |
| Chama acesa | A válvula abre aos poucos e a temperatura sobe em rampa até o setpoint |
| Aba Falhas → **Ruptura do Pt100** | Corrente vai a 21,6 mA, o seu programa detecta a falha e retira o queimador |
| Botão **Apagar a chama** | `TRIP` = TRUE e `TRIP_CAUSA` = 3. Depois do reset, o forno parte de novo |
| Parar o CLP | Em 3 ciclos o simulador zera os comandos: bomba e queimador desligam |

## O transmissor e o comunicador HART

O TR66 não tem teclas. Quem tem ajustes é o transmissor do cabeçote (iTEMP TMT182), configurado pelo próprio laço 4…20 mA com um **comunicador HART** de mão.

Na aba **HART**: clique em **Ligar no laço**, navegue com **▲ ▼** e **ENTER** (ou clique na linha) e envie as alterações.

![Comunicador HART ligado no laço: tela Online com PV, corrente e faixa](guia/hart-online.png)

Exemplo: mudar o fim da faixa. **Config. dispositivo** → **Ajustes básicos** → **Fim da faixa** → digite o valor → **ENTER**.

![Comunicador HART: menu Ajustes básicos](guia/hart-ajustes-basicos.png)

![Comunicador HART: edição do fim da faixa, com os limites do sensor](guia/hart-editar-fim.png)

| Parâmetro | Onde fica | Opções | Efeito na simulação |
| --- | --- | --- | --- |
| Tipo de sensor | Ajustes básicos | Pt100, Pt500, Pt1000, Pt100 JIS, Ni100/500/1000, resistência | Tipo errado para o inserto Pt100 dá leitura absurda |
| Conexão | Ajustes básicos | 2, 3 ou 4 fios | 4 fios com inserto de 3 = ruptura. 3 fios sofre com borne ruim. 2 fios soma a resistência dos fios |
| Unidade | Ajustes básicos | °C ou °F | Converte faixa, offset e o PV digital |
| Início e fim da faixa | Ajustes básicos | Limites do sensor, faixa mínima de 10 K | Definem o 4 mA e o 20 mA |
| Compensação 2 fios | Ajustes expandidos | 0 a 30 Ω | Desconta a resistência dos fios |
| Modo de falha | Ajustes expandidos | ≤ 3,6 mA ou ≥ 21,0 mA | Corrente em ruptura ou curto do sensor |
| Saída | Ajustes expandidos | 4…20 ou 20…4 mA | Inverte a saída |
| Filtro | Ajustes expandidos | 0 a 100 s | Amortece o PV |
| Offset | Ajustes expandidos | −9,9 a +9,9 K | Soma ao PV |
| TAG e descritor | Ajustes expandidos | 8 e 16 caracteres | Aparecem na plaqueta e no comunicador |
| Teste de malha | Diagnóstico e serviço | 3,58 a 21,7 mA | Fixa a corrente para conferir a escala do CLP |
| Código de liberação | Diagnóstico e serviço | **281** libera; outro valor bloqueia | Bloqueado, o transmissor recusa escritas |
| Reset de fábrica | Diagnóstico e serviço | Código **182** | Volta a Pt100, 3 fios, 0…100 °C |
| Endereço HART | HART e identificação | 0 a 15 | De 1 a 15 (multidrop) a saída fica fixa em 4 mA |

O comunicador só responde com o laço energizado e com pelo menos **250 Ω** de carga.

### O osciloscópio do laço

Com o comunicador ligado, o cartão **Osciloscópio do laço**, embaixo da tendência, mostra cada conversa HART:

- **Em cima:** a pergunta do comunicador, a pausa e a resposta do transmissor, somadas à corrente de 4…20 mA (±0,5 mA). A média continua igual, por isso o CLP não percebe o HART.
- **No meio:** os bytes de cada quadro, coloridos por campo: preâmbulo, delimitador, endereço, comando, nº de bytes, status, dados e checksum. Clique em um byte para ampliá-lo.
- **Embaixo:** o byte escolhido bit a bit: 1 = 1200 Hz, 0 = 2200 Hz, com início, 8 dados, paridade ímpar e fim.
- **A tradução:** o que a pergunta pede e o que a resposta traz, inclusive o valor em ponto flutuante.

![Osciloscópio do laço: comando 3 (ler corrente e PV), os bytes da pergunta e da resposta e o byte do comando ampliado](guia/osciloscopio-hart.png)

Ao ligar, o comunicador envia os comandos 0, 13 e 15 e depois lê a corrente e a PV (comando 3) uma vez por segundo. Cada ajuste que você envia aparece como um comando novo.

**Experiência boa:** use o **Teste de malha** para fixar 4, 12 e 20 mA e confira se o CLP mostra 0, 200 e 400 °C.

## Laço de corrente e ligação elétrica

Na aba **TR66** ficam a montagem do instrumento, o laço de corrente e o desenho da ligação.

![Aba TR66: pescoço, poço, material, imersão, flange, sensor, laço de corrente e ligação do transmissor](guia/aba-tr66.png)

- O transmissor precisa de **11,5 a 35 V** nos bornes.
- Carga máxima do laço = (fonte − 11,5 V) / 0,022 A. Com 24 V, cerca de 568 Ω.
- Com carga demais, a fonte não sustenta os 20 mA: a corrente "trava" abaixo do valor certo.
- A comunicação HART exige pelo menos 250 Ω.
- Na partida, o transmissor leva 4 s para medir e fica em 3,8 mA.

## Falhas para diagnosticar

Na aba **Falhas** você liga um defeito e vê o que chega ao CLP. O programa do aluno deve reconhecer cada um.

![Aba Falhas: as seis falhas que podem ser ligadas](guia/aba-falhas.png)

Com a **Ruptura do Pt100** ligada, a aba Medição mostra a corrente em 21,6 mA e "sensor em falha":

![Aba Medição com ruptura do Pt100: aviso no topo, resistência "aberto" e saída em 21,6 mA](guia/falha-ruptura-medicao.png)

| Falha | O que o CLP vê |
| --- | --- |
| Ruptura do Pt100 | Sinal de falha: 21,6 mA (ou 3,6 mA, conforme o modo de falha) |
| Curto-circuito no sensor | Também sinal de falha |
| Laço 4…20 mA aberto | 0 mA |
| Resistência de contato em um borne | Erro de leitura a 3 fios; a 4 fios não muda |
| Deriva do sensor | Nenhum alarme. Só comparando com um padrão se descobre |
| Inserto sem encostar no fundo do poço | Resposta mais lenta e leitura um pouco baixa |

## Experiências para a aula sem CLP

Com **Ajuste rápido** ou **Manual**:

1. **Atraso do poço:** no gráfico, compare a temperatura real com a medida durante a partida.
2. **Poço mais fino:** na aba TR66, troque o poço por um de ponta menor e veja o t50 e o t90 caírem.
3. **Pescoço curto:** troque o pescoço e veja a temperatura do cabeçote subir. Acima de 85 °C a tela avisa.
4. **3 fios × 4 fios:** ligue a falha de resistência de contato e compare a leitura nas duas ligações.
5. **Faixa errada:** mude o fim da faixa para 500 °C pelo HART, sem mudar a escala do CLP. O CLP passa a ler errado.
6. **Carga do laço:** aumente a carga para 700 Ω e veja a corrente travar.
7. **Ver o protocolo:** ligue o comunicador, escolha um comando no osciloscópio e decodifique um valor em ponto flutuante. Com menos de 250 Ω, a pergunta sai e a resposta não volta.

## Multímetro no próprio instrumento

Para medir **no campo**, sem ir ao painel.

![Multímetro nos bornes do TMT182, com o cabeçote do TR66 aberto](guia/multimetro-instrumento.jpg)

1. Clique em **Multímetro no TR66**. A tampa do cabeçote sai, aparecem os bornes do transmissor e o aparelho fica em pé sobre a linha.
2. Escolha a função: **Tensão**, **Corrente** ou **Ohms (Pt100)**.
3. Para mudar de borne, **clique no borne** no 3D (vai a ponta vermelha, depois a preta) ou use as listas da janela.
4. Na **Corrente**, o alicate abraça o fio **+** do laço: mede sem abrir o circuito.
5. **Ocultar** recolhe a janela. **Guardar** recolhe o aparelho e fecha a tampa.

| O que medir | O que esperar |
|---|---|
| Tensão, bornes 1 e 2 | a fonte menos a queda na carga (24 V e 250 Ω: perto de 21 V em 12 mA). O TMT182 precisa de 11,5 V |
| Ohms, um fio vermelho e um branco | a resistência do Pt100 mais a dos fios: 100 Ω em 0 °C, 138,5 Ω em 100 °C |
| Ohms, dois fios da mesma cor | só a resistência dos fios, décimos de ohm |
| `0L` nos ohms | circuito aberto: fio solto ou elemento rompido (ligue a falha **sensor aberto** e procure) |

Na planta, **solte os fios do Pt100 do transmissor antes de medir ohms**. Aqui a medida não derruba o sinal: é uma simplificação.

## Treino sem CLP externo: S7-1200 virtual e Ladder

É uma opção a mais. A comunicação com o CLP de verdade por Modbus TCP continua igual, com os mesmos endereços e programas.
O CLP lê o TR66 em 4–20 mA, liga a bomba, pede o queimador ao intertravamento do forno (BMS) e comanda a válvula de gás TV-101.

O botão verde **S7-1200 virtual · Ladder** abre um quadro elétrico dentro do simulador, com fonte PM 1207, CPU 1212C, módulo SM 1234 (4 entradas e 2 saídas analógicas), bornes, relés e canaletas. O aluno passa os cabos, mede com o multímetro e faz o programa ali mesmo.

![Quadro aberto, com a janela que mostra o lado de fora da tampa](guia/clpv-tampa.jpg)

### Passo a passo

1. Clique em **S7-1200 virtual · Ladder**. Ele assume o comando do processo.
2. Na aba **Painel e ligação**, clique num borne (ponto azul). O cabo sai dele e acompanha o mouse. Clique no outro borne: o cabo entra na canaleta e chega com ilhós e anilha escrita.
3. Não sabe o que ligar? Na lista da direita, **Guiar** mostra um fio de cada vez e o porquê. **Ligar tudo certo** monta tudo.
4. Para tirar um cabo, clique nele.
5. Na aba **Programa Ladder**, carregue um programa pronto ou monte o seu. Verde conduz, azul tracejado não conduz.
6. Aperte os botões na tampa e veja o processo responder.
7. Para voltar ao CLP de verdade, clique em **CLP externo**, no alto.

### A tampa do painel

As botoeiras e os sinaleiros ficam na tampa, e o fio passa pela dobradiça até os blocos de contato atrás dela.

- **Porta** mostra a tampa fechada, de frente. Os botões se apertam com o mouse.
- **Fechar porta** e **Abrir porta** mexem nela.
- **Botões da tampa**, com o quadro aberto, abre uma janela com o lado de fora da tampa, ao vivo. Dá para apertar os botões e ver o CLP ao mesmo tempo. Arraste pelo título; **Fechar** esconde.

![Tampa fechada, com botoeiras e sinaleiros](guia/clpv-porta.jpg)

### Multímetro

1. Clique em **Multímetro**. Ele fica na mão, na frente da câmera, e dá para arrastar.
2. Clique num borne: vai a ponta vermelha. Clique em outro: vai a preta. O visor mostra a tensão.
3. Clique num **fio** do laço 4–20 mA para usar o alicate de miliampère, sem abrir o circuito.

![Multímetro medindo a tensão nos bornes do transmissor](guia/clpv-multimetro.jpg)

### Vista 2D

A mesma ligação, de frente. Dá para arrastar de um borne até o outro. O multímetro também funciona aqui.

![A mesma ligação na vista 2D](guia/clpv-2d.jpg)

### Onde liga cada coisa

| Dispositivo | O que é | Tipo | Onde fica | Endereço |
|---|---|---|---|---|
| TT-101 | Temperatura na saída do forno (TR66) | entrada 4–20 mA | no campo | %IW96 |
| FT-101 | Transmissor de vazão da carga | entrada 4–20 mA | no campo | %IW98 |
| ZT-101 | Posição da válvula de gás | entrada 4–20 mA | no campo | %IW100 |
| TT-100 | Temperatura de entrada da carga | entrada 4–20 mA | no campo | %IW102 |
| TV-101 | Posicionador da válvula de gás | saída 4–20 mA | no campo | %QW96 |
| B1 | Liga | entrada digital | na tampa | %I0.0 |
| B2 | Desliga | entrada digital | na tampa | %I0.1 |
| S0 | Emergência | entrada digital | na tampa | %I0.2 |
| B3 | Rearme | entrada digital | na tampa | %I0.3 |
| FSL | Vazão baixa na serpentina (FSL-101) | entrada digital | no campo | %I0.4 |
| TSHH | Temperatura muito alta (TSHH-101) | entrada digital | no campo | %I0.5 |
| BE | Chama acesa (BE-101) | entrada digital | no campo | %I0.6 |
| XA | Forno em trip (relé do BMS) | entrada digital | no campo | %I0.7 |
| K1 | Relé da bomba P-101 | saída digital | no quadro | %Q0.0 |
| K2 | Relé do pedido de queimador | saída digital | no quadro | %Q0.1 |
| K3 | Relé de rearme do BMS | saída digital | no quadro | %Q0.2 |
| H1 | Operação | saída digital | na tampa | %Q0.3 |
| H2 | Alarme | saída digital | na tampa | %Q0.4 |
| HA | Sirene | saída digital | na tampa | %Q0.5 |

### Entrada e saída analógica

| Corrente | Palavra no CLP |
|---|---|
| 4 mA | 0 |
| 12 mA | 13824 |
| 20 mA | 27648 |
| fio partido (abaixo de 1,185 mA) | 32767 |

### Programas prontos

- **1. Partida da bomba com selo e emergência** B1 liga a bomba P-101, B2 e a emergência desligam.
- **2. Ler a temperatura e a falha do TT-101** NORM_X e SCALE_X levam a palavra do cartão a °C. O sinal de falha do transmissor acende o alarme.
- **3. Partida do queimador e rearme (válvula fixa)** Com a chama acesa, a TV-101 abre 50 %. Serve para ver a purga, a ignição, o trip e o rearme.
- **4. Forno completo (PID com rampa e alarmes)** O set point sobe em rampa de 1 °C por segundo até SP_Temp. Sem a rampa, o atraso do poço faz o forno passar do ponto.

![Programa Ladder com a monitoração ligada](guia/clpv-ladder.jpg)

### Exercícios (o simulador confere sozinho)

1. **Ligue o laço do TT-101.** Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.
2. **Ligue a válvula de gás.** AQ 0 no borne + da TV-101 e o retorno no 0M.
3. **Ligue o comando e os contatos do forno.** B1, B2, S0, B3, FSL, TSHH, BE, XA, os relés e os sinaleiros.
4. **Mostre a temperatura em °C.** NORM_X e SCALE_X em %IW96. O valor tem de bater com a leitura do TR66.
5. **Partida da bomba com selo.** B1 liga a bomba P-101, que continua ligada depois de soltar o botão.
6. **Acenda o queimador.** Peça o queimador com a vazão boa. O BMS faz a purga (15 s) e a ignição (4 s), e a chama acende.
7. **Feche a malha de temperatura.** Com o PID, a temperatura fica a menos de 3 °C do set point por 30 s. Use a velocidade 10× se quiser.
8. **Alarme de falha do sensor.** Na aba Falhas, ligue a ruptura do Pt100, ou solte um fio do TT-101 no painel. O sinaleiro vermelho tem de acender.
9. **Trip e rearme.** Desarme o forno (apague a chama no painel de campo), rearme com o B3 e acenda de novo.

### O que é simplificado neste modo

- O editor é parecido com o TIA Portal, mas não é ele.
- O PID_Compact não tem autoajuste e roda no próprio Main. No TIA ele fica num OB cíclico.
- SCALE_X e as contas trabalham em Real.
- No quadro, os bornes do SM 1234 estão em duas fileiras.
- O quadro foi modelado com as medidas dos manuais, não com o CAD do fabricante. O multímetro é genérico.
- A realidade virtual do celular não mexe neste quadro.

## Realidade virtual no celular

O botão **Realidade virtual**, na barra do processo em 3D, põe a pessoa dentro da planta: o forno H-101, a bomba, a linha de gás e o TR66 em tamanho real, com os valores ao vivo. De óculos ela também **mexe na planta pelo olhar**: liga a bomba e o queimador na botoeira local, abre o gás, gira o volante da carga e solta um fio do sensor para ver a corrente de falha.

**O que precisa:** um celular com giroscópio, um óculos de encaixar o celular (tipo VR Box ou Cardboard) e o celular no **mesmo Wi-Fi** do computador. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador. Sem óculos também funciona (botão **Ver sem óculos**).

![Janela do botão Realidade virtual: QR Code, endereço, como a pessoa vai comandar e o que o óculos pode fazer](guia/vr-janela-qr.jpg)

### Como entrar

1. Na tela do simulador, deixe a fonte de comando em **Manual** (é com ela que a botoeira local vale).
2. Clique em **Realidade virtual**. Abre uma janela com um QR Code.
3. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC. A escolha vai dentro do QR Code.
4. Aponte a câmera do celular para o QR Code e abra o endereço (ele começa com `https://` e usa a porta **8410**).
5. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android, toque em **Avançado** e depois em **Continuar**. No iPhone, **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por celular.
6. Toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação** quando ele perguntar.
7. Deite o celular, encaixe no óculos e olhe em volta.

![Tela de preparo no celular, antes de encaixar no óculos](guia/vr-celular-preparo.jpg)

![Dentro do óculos: uma metade da tela para cada olho](guia/vr-dois-olhos.jpg)

### O menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu com seis botões. Fique olhando um botão por 1 segundo para escolher. O centro do menu é vazio de propósito: olhar para baixo, sozinho, não escolhe nada.

| Botão | O que faz |
| --- | --- |
| Próximo ponto | leva ao próximo ponto de observação (tabela abaixo) |
| Painel | mostra ou oculta o painel de informações (temperatura, corrente, vazão, gás e estado do forno), à sua esquerda |
| Andar / Parar | anda para onde você olha, até escolher Parar |
| Recentrar | põe o forno (ou o equipamento do ponto) de novo à sua frente |
| Sobre a cena | oculta ou mostra tudo que fica por cima do 3D: etiquetas, visor ampliado e botões do olhar |
| Raio-X | abre o costado do forno (serpentina e chama) e mostra o poço do TR66 dentro do tubo |

![Menu do olhar, aos pés de quem está de óculos](guia/vr-menu-do-olhar.jpg)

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

### Mexer na planta pelo olhar

1. Vá com **Próximo ponto** até a **Botoeira local BL-101**. A lâmpada **LOCAL** acesa diz que ela está valendo (fonte de comando em Manual).
2. Olhe para **LIGA BOMBA** por 1 segundo. Um anel verde corre em volta da mira; ao fechar, o botão afunda e a bomba parte.
3. Olhe para **LIGA QUEIMADOR**. A lâmpada **CHAMA** pisca durante a purga (15 s) e a ignição, e fica acesa com a chama.
4. Abra o gás com **GÁS +10 %**, uma olhada por vez. O mostrador mostra a saída para a válvula TV-101. Vire a cabeça: a chama e a fumaça estão no forno, ao lado.
5. Depois de um trip, corrija a causa e olhe para **RESET**.

![Botoeira local BL-101 com a mira sobre o botão LIGA BOMBA](guia/vr-botoeira.jpg)

Nos componentes de campo aparecem botões na altura dos olhos quando você chega perto:

| Onde | Botões do olhar | O que acontece |
| --- | --- | --- |
| Volante da válvula de carga HV-100 | Fechar / Abrir | muda a vazão pedida de 10 em 10 m³/h; o volante gira e a haste sobe. Abaixo de 25 m³/h o forno cai por vazão baixa |
| Válvula manual do gás HV-102 | Fechar o gás / Abrir o gás | a alavanca vira e o manômetro PI-102 vai a zero; o forno cai por pressão baixa de gás |
| Cabeçote do TR66 (TT-101) | Soltar um fio do sensor / Religar | a tampa sai, aparecem o transmissor e os fios, e a corrente vai para o valor de falha (21,6 mA de fábrica). Em cima fica o visor do indicador, ampliado |

![No TR66: visor ampliado em FALHA e o botão para religar o fio](guia/vr-tr66-fio-solto.jpg)

**O professor continua no comando.** Na janela do QR Code, a caixa **O que o óculos pode fazer** liga e desliga tudo isso; desmarcada, o óculos só observa. O óculos nunca muda a fonte de comando, os parâmetros do transmissor, a rede ou as outras falhas. Com o **CLP no comando** (CLP real ou Ajuste rápido), a botoeira é recusada, como uma chave Local/Remoto em Remoto; o volante, a válvula do gás e o fio continuam valendo, e o programa do CLP tem de reagir. Cada comando que chega do óculos aparece por cima do 3D, em **Comandos que vieram do óculos**.

### Pontos de observação

| Nº | Ponto |
| --- | --- |
| 1 | Frente da unidade, visão geral |
| 2 | Botoeira local BL-101 |
| 3 | Forno H-101: queimador e visor de chama |
| 4 | Bomba de carga P-101 |
| 5 | Volante da válvula de carga HV-100 |
| 6 | Válvula manual do gás HV-102 e PI-102 |
| 7 | Trem de gás: XV-101 e TV-101 |
| 8 | Termômetro TR66 (TT-101) na saída |
| 9 | Painel do CLP e sinaleiro |

![Raio-X com o forno aceso: a serpentina e a chama por dentro](guia/vr-raio-x-forno.jpg)

### O espelho do óculos

Quando alguém entra de óculos, aparece o botão **Ver o que o óculos vê**. A cena da tela do PC passa a ser desenhada da cabeça da pessoa, ao vivo: a turma acompanha pelo projetor. Uma faixa no canto diz em que ponto ela está. **Sair do espelho** (ou escolher uma vista) devolve a câmera.

![Espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Ocultar o que fica por cima do 3D

O botão **Ocultar o que fica por cima**, no canto do 3D, tira de uma vez os rótulos, o registro dos comandos do óculos e a faixa do espelho. Clicando de novo (**Mostrar o que fica por cima**), tudo volta. Ele também vale em tela cheia. Dentro do óculos, o botão equivalente é **Sobre a cena**, no menu do olhar.

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
| --- | --- |
| O celular não abre o endereço | Confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | É esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Na tela de preparo: Ajustes → distância entre as lentes |
| A janela diz que a realidade virtual não iniciou | A porta 8410 está em uso por outro programa; a janela mostra o motivo |
| Olho para o botão da botoeira e aparece "Quem comanda agora é o CLP" | A fonte de comando não está em Manual. Mude na tela do PC |
| Não aparece botão nenhum perto do volante ou do TR66 | A caixa "O que o óculos pode fazer" está desmarcada, ou "Sobre a cena" está em oculto |
| A imagem trava no celular | Na tela de preparo: Ajustes → Imagem leve |

## Instalar fora do HUB

1. Extraia o .zip em uma pasta.
2. Clique duas vezes em `INSTALAR.bat` (instala o Node.js se faltar e cria o atalho). Responda **S** para liberar as portas 3410 (tela) e 8410 (realidade virtual no celular) no firewall se outros PCs forem abrir a tela.
3. Clique duas vezes em `INICIAR_SIMULADOR.bat`. A tela abre em `http://localhost:3410`.

Não há dependências para baixar. Para conferir o modelo: `node tools/teste.js` deve terminar com "Tudo certo".

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Chip vermelho: "falha: connect ECONNREFUSED" | CLP em STOP, sem o Slave Device, ou IP de outra placa | Ponha o CLP em RUN; confira a Interface do nó Ethernet e o IP na aba Modbus |
| Chip vermelho: "falha: … ETIMEDOUT" ou sem resposta | IP errado, firewall ou PCs em redes diferentes | Teste com ping; libere a porta 502 no PC do CLP |
| Aviso "O CLP não tem todos os ... registers" | Áreas do Slave Device menores que o mapa (não é erro: só os endereços que existem são trocados) | Se precisar dos sinais que faltam: 10 holding registers e 4 input registers |
| Conectado, mas o forno não parte | O programa não ligou os bits, ou falta permissivo | Veja os bits em **Comandos recebidos do CLP** (aba Comando) e o `PRONTO` |
| O queimador não acende depois de um trip | Falta o reset, ou o pedido de queimador continua ligado | Retire `LIGA_QUEIMADOR` e dê um pulso em `RESET_TRIP` |
| Trip por TSHH logo na partida | Válvula aberta de uma vez | Use rampa no setpoint |
| O CLP mostra temperatura diferente da tela | Escala do CLP diferente da faixa do transmissor | Iguale LRV e URV do programa à faixa do transmissor (aba HART) |
| Comunicador: "Sem resposta" | Laço sem energia, transmissor inicializando ou carga menor que 250 Ω | Confira fonte e carga na aba TR66 |
| Escrita recusada no comunicador | Transmissor bloqueado | Diagnóstico e serviço → Código de liberação → 281 |
| Ajuste rápido não conecta | Outro programa usando o endereço do CLP virtual | O simulador tenta 127.0.0.200:502 e, se não der, 127.0.0.1:5502. Feche o outro programa e clique de novo |
| Processo em 3D não aparece | WebGL desligado no navegador | Use Chrome ou Edge atualizados. A tela mostra o sinótico 2D sozinha |

## O que é modelo didático

- Vêm dos documentos da Endress+Hauser: do datasheet do TR66 (TI284T), as dimensões, os pescoços, os poços, as flanges, o cabeçote, os tempos de resposta, as classes do Pt100, as regras de instalação e a estrutura do código de pedido; da Informação Técnica TI078R e das Instruções KA142R do TMT182, os parâmetros do transmissor e os limites do laço. Simulador independente, sem vínculo com o fabricante.
- As curvas de aquecimento do cabeçote e de velocidade máxima foram lidas dos gráficos: são valores aproximados.
- O erro de condução pela haste, o efeito da velocidade na resposta e a resistência dos fios do inserto são modelos simplificados.
- O comunicador HART é genérico: os parâmetros são os do TMT182, mas a árvore de menus não copia nenhum aparelho.
- Os comandos HART 0, 3, 6, 13, 15, 18, 34, 35, 40 e 44 seguem a numeração e o formato do padrão HART (revisão 5). Os comandos 130 a 138 (tipo de sensor, conexão, offset, modo de falha etc.) são específicos do fabricante: a numeração e o código do tipo de dispositivo são ilustrativos.
- No instrumento 3D, as formas internas do cabeçote e do inserto seguem as cotas do datasheet; o aspecto do transmissor é genérico.
- Os valores do reset de fábrica (Pt100, 3 fios, 0…100 °C), o endereço HART e o aviso de malha em manual seguem a prática usual de HART; não constam nos documentos consultados.
- Na planta 3D, flanges e parafusos seguem a ASME B16.5 classe 150 e as cotas principais da bomba P-101 seguem a ISO 2858 (100-65-200), com o motor de indução do desenho do Samuel. Corpos de válvula, atuadores, forno, tanques e colunas ao fundo são cenário modelado por código.
- Na medida de ohms, o multímetro mostra o Pt100 mais os fios sem derrubar o sinal do transmissor. A tensão entre os fios do sensor supõe corrente de medição de 0,2 mA.
- Todo o forno H-101 (potência, inércia, tempos do intertravamento, ajustes de trip) e a planta 3D são um processo de exemplo.
- O roteiro do CODESYS e os programas ST seguem a lógica do CLP virtual do simulador, que foi testada. **Não foram testados em um CODESYS real.** Os nomes dos campos são os do CODESYS V3.5 e podem variar com a versão.
- Na realidade virtual: a **botoeira local BL-101**, a **válvula manual do gás HV-102** e o volante com haste ascendente foram acrescentados à planta de exemplo; não vêm de nenhum documento. O interior do cabeçote aberto (transmissor, bornes e cores dos fios) é genérico.
- Soltar o fio do sensor pelo óculos liga a falha **sensor aberto** da aba Falhas; a tampa apoiada sobre o indicador é só a forma de mostrar isso.
- O volante muda a **vazão pedida** de 10 em 10 m³/h, e a válvula manual do gás é só aberta ou fechada: não há curva de válvula.
- De óculos não há colisão: dá para atravessar equipamento andando. A distância entre os olhos é fixa em 64 mm, e não há correção da distorção das lentes.
- Os tempos do olhar (1,1 s no menu e 0,9 s nos botões) saíram de teste automático, não de gente usando.
- **A realidade virtual foi testada com celular emulado no computador.** Não foi testada com celular, óculos e controle de verdade, nem em iPhone, nem numa rede Wi-Fi real.
