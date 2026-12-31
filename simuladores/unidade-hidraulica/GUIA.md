# Unidade hidráulica com painel de comando

> Para ensinar hidráulica industrial junto com comandos elétricos: o aluno opera a unidade pelas botoeiras de um painel real, acompanha a corrente no diagrama de comando e o óleo no diagrama hidráulico, mede com o multímetro e, no modo Instalar, faz o comissionamento do zero. O painel também tem um CLP (A1): a unidade conecta por Modbus TCP no CLP do aluno, que pode comandar junto com os botões ou no lugar deles. Com um celular e um óculos tipo VR Box, a pessoa entra na oficina e aciona a unidade pelo olhar (seção 8).

![A tela com a unidade avançando o cilindro](guia/tela.jpg)

## 1. O que tem no simulador

A unidade foi modelada a partir do desenho CAD de uma unidade hidráulica compacta: tanque com tampa de inspeção, motor e bomba sobre a tampa, resfriador a ar e dois blocos manifold com válvulas NG6. O painel elétrico segue o padrão de um quadro de comando de máquina (QCM), com força em 380 V e comando em 24 Vcc.

**Hidráulica** (os números 1 a 8 são os mesmos do diagrama ISO 1219)

| Nº | Componente | Referência no simulador |
|---|---|---|
| 1 | Reservatório com chicana, visor de nível e termômetro | 40 L de óleo ISO VG 46 |
| 2 | Motor elétrico trifásico | 2,2 kW, 380 V, 4,9 A, 1750 rpm |
| 3 | Bomba de engrenagens, deslocamento fixo | 6 cm³/rot |
| 4 | Válvula de alívio com piloto | ajuste de 20 a 120 bar |
| 5 | Manômetro com glicerina e ponteiro vermelho de ajuste | 0 a 160 bar |
| 6 | Resfriador ar-óleo com ventilador | liga a 45 °C, desliga a 40 °C |
| 7 | Válvula direcional 4/3, centro fechado, duplo solenoide | NG6, Y1 (recua) e Y2 (avança), 24 Vcc |
| 8 | Cilindro de dupla ação com carro de carga | Ø50 × Ø28 × 300 mm |
| 9 | Válvula de ventagem do alívio (descarga da bomba) | 2/2, Y3, 24 Vcc |
| 10 a 15 | Filtro de sucção, bocal de enchimento, visor, blocos manifold, lanterna com acoplamento, tampa de inspeção | |
| 17 | Fins de curso indutivos | FC1 (recuado) e FC2 (avançado) |

**Elétrica**

| Identificação | O que é | Onde fica |
|---|---|---|
| **Q0** | Chave geral (seccionadora) | porta |
| **P1, P2, P3** | Voltímetro da rede (0 a 500 V), amperímetro da bomba (0 a 10 A) e horímetro da bomba | porta |
| **H0 a H3** | Sinaleiros: energizado, bomba ligada, falha térmica, temperatura alta | porta |
| **S0** | Botão de emergência com trava (NF) | porta |
| **S1, S2** | Botões Desliga (NF) e Liga (NA) | porta |
| **S5, S6** | Seletoras Manual/Automático e Descarga | porta |
| **S7, H4** | Seletora Painel / Paralelo / CLP e sinaleiro azul "CLP em comando" | porta |
| **S3, S4** | Botões Avança e Recua (pulsadores, NA) | porta |
| **Q1** | Disjuntor-motor | placa de montagem |
| **K1, FT1** | Contator da bomba e relé térmico (2,8 a 6,3 A) | placa de montagem |
| **K2** | Contator do ventilador do resfriador | placa de montagem |
| **KA, KR** | Relés de avanço e de recuo, intertravados | placa de montagem |
| **F3, G1** | Minidisjuntor do comando e fonte 24 Vcc | placa de montagem |
| **X1** | Régua de bornes com os cabos de campo | placa de montagem |
| **A1** | CLP compacto com Ethernet: representa o CLP do aluno, ligado por Modbus TCP | placa de montagem |
| **TS1, TS2** | Termostatos do óleo: 45 °C (ventilador) e 90 °C (desliga a bomba) | tanque |
| **LS1** | Chave de nível baixo (desliga a bomba) | tanque |

Os valores de placa são de exemplo. Na aba **Dados** dá para trocar cilindrada, rotação, potência do motor e diâmetros pelos da sua unidade, e o aluno confere os cálculos.

## 2. Operar pelo painel

![A porta do painel](guia/painel-porta.jpg)

A aba **Painel** repete a porta do quadro. Os mesmos botões podem ser clicados direto na porta do 3D.

1. Confira **Q0** ligada: o voltímetro P1 marca 380 V e H0 acende.
2. Aperte **S2 LIGA**. K1 atraca, o contato 13-14 faz o selo e H1 acende. O amperímetro P2 mostra a corrente do motor.
3. Com a direcional no centro, toda a vazão passa pela válvula de alívio: o manômetro marca a pressão de ajuste.
4. Segure **S3 AVANÇA**: KA atraca, Y2 energiza e a haste sai. Solte: as molas centram o carretel e a haste para.
5. Segure **S4 RECUA**: KR atraca, Y1 energiza e a haste recolhe, mais rápido que no avanço.
6. Com a haste recuada, passe **S5** para **AUTO**: os fins de curso FC1 e FC2 fazem o ciclo contínuo.
7. **S6 DESCARGA** energiza Y3: a bomba circula em baixa pressão, sem aquecer o óleo.
8. **S1 DESLIGA** ou **S0 EMERGÊNCIA** desfazem o selo de K1.

Teclas: **L** liga, **D** desliga, **E** emergência, setas **←** e **→** recuam e avançam. A opção *manter Avança e Recua pressionados ao clicar* serve para observar com calma.

Em **Dentro do painel**: abrir a porta, ligar e desligar Q1, ajustar o dial de FT1 e rearmar o relé térmico. Em **Na unidade**: o parafuso da válvula de alívio e a carga no cilindro.

## 3. Os três diagramas e o multímetro

![O diagrama de comando com o multímetro e a porta aberta](guia/comando.jpg)

- **Hidráulico (ISO 1219):** o envelope da direcional desliza conforme o carretel, as linhas ganham a cor da pressão e o tracejado corre no sentido da vazão.
- **Comando (24 Vcc):** fio vermelho é fio com +24 V. Os contatos abrem e fecham junto com os botões, relés, termostatos e fins de curso. Abaixo do diagrama fica a sequência de eventos (qual relé atracou e por quê).
- **Força (380 V):** Q0, Q1, K1, FT1 e o motor M1; o ramal de K2 e do ventilador M2; a fonte G1. Se duas fases do motor estiverem invertidas, o cruzamento aparece no desenho.

Com o diagrama de comando aberto, clique em **Multímetro** e depois em qualquer fio: a ponteira fica presa naquele ponto e mostra a tensão em relação ao 0 V, ao vivo. É o jeito de achar um contato que não fecha ou uma bobina que recebe tensão e não atua.

Arraste a divisória entre o 3D e os diagramas para redimensionar, ou use **Ampliar**. O botão **Ocultar painéis**, na barra do 3D (ou a tecla **P**), esconde as duas laterais de uma vez e o 3D ocupa a tela toda; o mesmo botão traz as duas de volta. Os botões **Painel** e **Diagramas** do topo escondem uma coluna de cada vez.

## 4. Ver por dentro

![Raio-X dos blocos com o óleo correndo](guia/raio-x.jpg)

- **Raio-X:** carcaças transparentes. Dá para ver as engrenagens da bomba, o carretel da direcional, o obturador e a mola do alívio, as galerias dos blocos, o êmbolo e o óleo no tanque contornando a chicana.
- **Válvula em corte:** com o Raio-X ligado, a direcional abre cortada ao meio. Aparecem o carretel com os ressaltos, os cinco canais do corpo (T, A, P, B, T), a ponte que une os dois canais T, as molas de centragem, o pino e o núcleo de cada solenoide e o enrolamento da bobina, que fica alaranjado quando energizado. O óleo de cada canal muda de cor com a pressão e faixas claras mostram por onde ele passa: P → A e B → T no avanço, P → B e A → T no recuo. A vista **Válvula em corte (Raio-X)**, no seletor de vistas, leva a câmera até ela; de perto aparecem as letras das vias e uma faixa dizendo o que o carretel está fazendo.

![A válvula direcional em corte, avançando: P para A e B para T](guia/valvula-corte.jpg)

- **Fluxo:** listras correndo sobre mangueiras e galerias. Azul é sucção e retorno; do verde ao vermelho é a pressão (escala de 0 a 110 bar).
- **Vista explodida:** separa as peças da unidade.
- **Etiquetas:** clique em um número para abrir a ficha do componente (função, como funciona, na prática).
- **Abrir a porta:** a luminária interna acende e aparece a placa de montagem com Q1, K1 e FT1, K2, F3, G1, KA, KR, X1, cada um com a etiqueta amarela de identificação, as canaletas, a fiação com anilhas, a barra de terra e a cordoalha de aterramento da porta. Os contatores atracam e os LEDs dos relés acendem. Fiação: preto força, vermelho +24 Vcc, azul 0 V, verde-amarelo terra.

## 5. Instalar: o comissionamento do zero

![O modo Instalar com os pontos de conexão](guia/instalar.jpg)

Na aba **Instalar**, **Começar instalação do zero** deixa a unidade como chega da fábrica: sem óleo, com tampões vermelhos nas conexões, sem mangueiras, sem cabos e sem regulagem. O trabalho é feito com a mão no 3D: tirar tampão, arrastar mangueira, apertar com a chave. São oito tarefas, na ordem que o aluno achar correta:

| Tarefa | Como fazer | Se errar |
|---|---|---|
| 1. Abastecer o tanque | abrir a tampa do bocal (clique nela no 3D): entra o funil, o tanque fica translúcido e a câmera mostra o bocal e o visor juntos; segurar **Despejar** e acompanhar o nível pela etiqueta ao lado do visor e pela régua da tarefa, até ficar entre MÍN (28 L) e MÁX (42 L); fechar a tampa. Se passar do MÁX, segurar **Drenar**: o bujão abre e o excesso desce para a bandeja | com menos de 15 L, LS1 não deixa K1 atracar; acima do MÁX ou com a tampa aberta vira ocorrência |
| 2. Ligar as mangueiras | clicar em cada tampão vermelho para tirar; **arrastar** a mangueira de um ponto ao outro (ela acompanha o cursor e encaixa no ponto verde); **segurar o clique** em cada ponta para apertar com a chave de boca, até o ponto ficar verde | ponta só rosqueada à mão (laranja) vaza conforme a pressão; mangueira solta com a bomba ligada jorra óleo e o nível cai; A e B trocadas: a haste anda ao contrário |
| 3. Ligar os cabos | botão **Ir para os bornes** (abre a porta e aproxima a câmera): clicar no borne (ponto azul), clicar no dispositivo (ponto amarelo; a câmera vai até ele) e, de volta ao borne, **segurar o clique** até a chave de fenda apertar o parafuso (laranja = solto, verde = apertado); dois cliques rápidos retiram o cabo. O quadro 2D da aba faz a mesma ligação, e o × retira. Bornes: FT1 (motor), K2 (ventilador), X1:7 Y1, X1:8 Y2, X1:9 Y3, X1:10 FC1, X1:11 FC2 | borne solto dá mau contato (relé batendo, sensor falhando); no cabo do motor dá falta de fase: o motor ronca, a corrente sobe e FT1 desarma; bobinas trocadas invertem o movimento; sensores trocados travam o automático |
| 4. Conferir o sentido de giro | toque em LIGA e olhe a marca branca do acoplamento pela janela da lanterna | giro invertido: a bomba não aspira; desligue e inverta duas fases |
| 5. Calibrar a válvula de alívio | bomba ligada, direcional no centro, parafuso até 80 bar no manômetro, travar a contraporca | alívio baixo: a haste não vence a carga |
| 6. Ajustar o relé térmico | dial de FT1 na corrente de placa do motor (4,9 A) | ajuste baixo: FT1 desarma e H2 acende |
| 7. Testar em manual | AVANÇA deve fazer a haste sair e RECUA recolher | o simulador avisa se andar ao contrário |
| 8. Liberar em automático | haste recuada, S5 em AUTO, dois ciclos completos | |

![Ligando os cabos no painel: bornes em azul e a linha que diz o próximo passo](guia/bornes.jpg)

![Abastecendo: funil no bocal, galão despejando e o nível ao lado do visor](guia/abastecer.jpg)

Cores dos pontos de conexão: vermelho com tampão, azul livre, laranja ligado sem aperto, verde apertado. Dois cliques rápidos numa ponta soltam a mangueira. A lista de mangueiras da tarefa 2 é um atalho que liga sem apertar. As etiquetas Y1, Y2, Y3, FC1 e FC2 estão nas peças do 3D e as letras P, T, A e B estão gravadas no bloco. As **Ocorrências** listam o que deu errado no caminho. **Unidade pronta** volta tudo ligado e calibrado.

## 6. Aula guiada, falhas e cálculos

- **Aula:** onze passos. Em cada um o simulador prepara a unidade, posiciona a câmera, mostra o que observar e traz uma pergunta com resposta: unidade e painel, partida com selo, bomba gera vazão, centro fechado e alívio, por dentro da válvula direcional (em corte), avanço, fim de curso, recuo e intertravamento, ciclo automático, descarga da bomba, carga, calor e proteções.
- **Falhas:** seis falhas para inserir, ou **Sortear falha oculta** para o desafio de diagnóstico.

| Falha | Sintoma |
|---|---|
| Filtro de sucção entupido | vazão baixa, cilindro lento, vácuo alto na sucção, ruído de cavitação |
| Ventilador do resfriador não gira | K2 atraca a 45 °C, mas o óleo continua aquecendo |
| Vedação do êmbolo gasta | haste mais lenta sob carga; vazão no retorno com a haste parada no fim de curso |
| Válvula de alívio travada aberta | a pressão não passa de 5 bar |
| Contato de selo de K1 com defeito | a bomba só fica ligada enquanto LIGA está apertado |
| Bobina Y2 queimada | KA atraca e o LED do conector acende, mas a haste não avança |

- **Cálculos** (aba à direita, com os números do momento): Q = Vg × n × ηv ÷ 1000; p = F ÷ A; v = Q ÷ A; F = p × A; P = p × Q ÷ 600; calor no alívio = Q × Δp ÷ 600.
- **Instrumentos:** pressões, vazões, posição e velocidade da haste, força, corrente, potências, calor gerado e retirado, temperatura, viscosidade, ventilador e volume de óleo.

## 7. CLP por Modbus TCP

O painel tem um CLP compacto, o **A1**, no trilho de baixo, ao lado da régua X1. Ele representa o **CLP do aluno** (CODESYS, XP325 ou outro). A unidade hidráulica é o **mestre Modbus TCP** e o CLP é o **servidor**: a unidade conecta nele, escreve nas entradas (botões, sensores e medidas) e lê as saídas. Na porta, a seletora **S7** escolhe quem comanda e o sinaleiro azul **H4** mostra se o CLP está no comando.

![A aba CLP conectada ao CLP de demonstração, com a seletora em CLP](guia/clp.jpg)

![O CLP A1 no trilho de baixo do painel, com os LEDs de entradas e saídas](guia/clp-a1.jpg)

### As três posições de S7

| S7 | Quem comanda | O que o CLP faz | O que continua por relés |
|---|---|---|---|
| **Painel** | só os botões da porta | recebe todas as entradas e medidas; as saídas dele são ignoradas | tudo |
| **Paralelo** | os botões **e** o CLP | liga as saídas 0 a 5, que ficam em paralelo com S2, S3, S4, S5 e S6 e em série com S1 | tudo: selo de K1, intertravamento KA/KR, ciclo por FC1 e FC2 e as proteções |
| **CLP** | só o CLP | liga as saídas 8 a 12, que energizam K1, Y1, Y2, Y3 e K2 direto; os botões da porta viram entradas do programa | só a emergência S0 e o relé térmico FT1, em série com a bobina de K1 |

Em **CLP**, o selo da bomba, o intertravamento de Y1 com Y2, o ciclo automático, o ventilador e as proteções de nível (LS1) e de temperatura (TS2) ficam por conta do programa. Se o programa esquecer o nível, a bomba roda a seco; se energizar Y1 e Y2 juntos, o carretel fica no centro e o simulador avisa.

**H4:** aceso, o CLP está conectado e S7 está em Paralelo ou CLP. Piscando, S7 pede o CLP, mas não há CLP conectado.

![A porta com S7 e H4 e o diagrama de comando no modo CLP](guia/clp-porta.jpg)

### Ligação

Na aba **CLP** da tela, informe o **IP do CLP**, a **porta** e o **Unit ID** e clique em **Conectar**. O padrão é **192.168.100.10 : 502**, Unit ID 1, o endereço do CODESYS na rede virtual do HUB. O endereço fica guardado e a unidade reconecta sozinha ao abrir de novo.

A unidade não ocupa IP nem porta: quem escuta é o CLP. Se a conexão cair, as saídas vão a zero na hora e a unidade tenta de novo a cada 2 segundos.

A tela precisa estar aberta: a simulação roda nela. Com a tela fechada, todas as entradas vão a zero, inclusive `SIM_ATIVO`. A aba do navegador pode ficar em segundo plano: com S7 fora de Painel ou com o CLP conectado, a simulação continua andando.

**CLP de demonstração:** o botão **Usar o CLP de demonstração** liga um CLP interno, com o programa de exemplo `PRG_UH_CLP`, e conecta a unidade nele. Serve para mostrar o modo CLP sem abrir o CODESYS.

### Saídas do CLP: a unidade lê (Discrete inputs, FC02)

| Endereço | No CLP | Variável | Vale com S7 em | O que faz |
|---|---|---|---|---|
| 0 | Q0.0 | `CMD_LIGA` | Paralelo | Liga a bomba. Pulso, em paralelo com S2 (K1 faz o selo) |
| 1 | Q0.1 | `CMD_DESLIGA` | Paralelo | Desliga a bomba. Em série com S1: 1 = desliga |
| 2 | Q0.2 | `CMD_AVANCA` | Paralelo | Avança enquanto estiver em 1, em paralelo com S3 |
| 3 | Q0.3 | `CMD_RECUA` | Paralelo | Recua enquanto estiver em 1, em paralelo com S4 |
| 4 | Q0.4 | `CMD_AUTO` | Paralelo | Ciclo automático, em paralelo com S5 |
| 5 | Q0.5 | `CMD_DESCARGA` | Paralelo | Descarga da bomba (Y3), em paralelo com S6 |
| 8 | Q1.0 | `Q_K1_BOMBA` | CLP | Bobina do contator K1 (motor da bomba). Sem selo: o programa mantém |
| 9 | Q1.1 | `Q_Y1_RECUA` | CLP | Solenoide Y1 da direcional (recuo) |
| 10 | Q1.2 | `Q_Y2_AVANCA` | CLP | Solenoide Y2 da direcional (avanço) |
| 11 | Q1.3 | `Q_Y3_DESCARGA` | CLP | Solenoide Y3 (ventagem do alívio: bomba em descarga) |
| 12 | Q1.4 | `Q_K2_VENTILADOR` | CLP | Contator K2 do ventilador do resfriador |

Os endereços 6, 7 e 13 a 15 são reserva.

### Entradas do CLP: a unidade escreve (Coils, FC15)

| Endereço | No CLP | Variável | Significado |
|---|---|---|---|
| 0 | I0.0 | `S0_EMERG_OK` | 1 = emergência solta (contato NF) |
| 1 | I0.1 | `S1_DESLIGA_NF` | 1 = botão solto, 0 = apertado (contato NF) |
| 2 | I0.2 | `S2_LIGA` | Botão LIGA apertado |
| 3 | I0.3 | `S3_AVANCA` | Botão AVANÇA apertado |
| 4 | I0.4 | `S4_RECUA` | Botão RECUA apertado |
| 5 | I0.5 | `S5_AUTO` | Seletora em AUTO |
| 6 | I0.6 | `S6_DESCARGA` | Seletora de descarga em 1 |
| 7 | I0.7 | `FC1_RECUADO` | Sensor: haste recuada |
| 8 | I1.0 | `FC2_AVANCADO` | Sensor: haste avançada |
| 9 | I1.1 | `FT1_OK` | 1 = relé térmico normal (95-96 fechado) |
| 10 | I1.2 | `LS1_NIVEL_OK` | 1 = nível de óleo normal |
| 11 | I1.3 | `TS1_VENTILAR` | 1 = óleo acima de 45 °C: pede o ventilador |
| 12 | I1.4 | `TS2_TEMP_OK` | 1 = óleo abaixo de 90 °C |
| 13 | I1.5 | `Q1_OK` | 1 = disjuntor-motor ligado |
| 14 | I1.6 | `K1_BOMBA` | Retorno: contator da bomba fechado |
| 15 | I1.7 | `K2_VENTILADOR` | Retorno: contator do ventilador fechado |
| 16 | I2.0 | `Y1_RECUA` | Retorno: borne de Y1 com tensão |
| 17 | I2.1 | `Y2_AVANCA` | Retorno: borne de Y2 com tensão |
| 18 | I2.2 | `Y3_DESCARGA` | Retorno: borne de Y3 com tensão |
| 19 | I2.3 | `S7_PARALELO` | Seletora S7 em PARALELO |
| 20 | I2.4 | `S7_CLP` | Seletora S7 em CLP |
| 21 | I2.5 | `SIM_ATIVO` | 1 = unidade conectada, com a tela aberta e simulando |

S0, S1, FT1, LS1 e TS2 chegam como contato **NF**: em 1 está tudo normal, e um fio partido vira 0. Com a chave geral Q0 desligada não há 24 Vcc e todas as entradas vão a 0.

### Medidas: a unidade escreve (Holding registers, FC16)

| Endereço | Variável | Escala | Significado |
|---|---|---|---|
| 0 | `PRESSAO_P` | bar × 10 | Pressão na linha P |
| 1 | `POSICAO_HASTE` | mm | Posição da haste do cilindro |
| 2 | `TEMP_OLEO` | °C × 10 | Temperatura do óleo no tanque |
| 3 | `CORRENTE_MOTOR` | A × 10 | Corrente do motor da bomba |
| 4 | `VAZAO_BOMBA` | L/min × 10 | Vazão da bomba |
| 5 | `NIVEL_TANQUE` | L × 10 | Volume de óleo no tanque |
| 6 | `PRESSAO_A` | bar × 10 | Pressão na via A (traseira do cilindro) |
| 7 | `PRESSAO_B` | bar × 10 | Pressão na via B (lado da haste) |

Exemplo: `PRESSAO_P` = 478 quer dizer 47,8 bar.

### No CODESYS

1. Botão direito em **Ethernet** → **Adicionar dispositivo** → Modbus → **ModbusTCP Server Device**. O CLP passa a ser o servidor.
2. Na aba **Geral** do Server Device:

| Campo | Valor |
|---|---|
| Server port | 502 |
| Bind to Adapter | desmarcado |
| Discrete Bit Areas | **marcado** |
| Coils | 24 (entradas I0.0 a I2.7; 22 usadas) |
| Discrete inputs | 16 (saídas Q0.0 a Q1.7; 11 usadas) |
| Holding registers | 8 (medidas) |
| Endereço inicial, se a versão mostrar | 0 |

3. Crie a lista de variáveis **GVL_UH** com o arquivo `GVL_UH.st` (em **Arquivos para o CLP** do cartão, ou pelo botão **Copiar a GVL** da aba CLP).
4. Na aba **I/O Mapping** do Server Device, ligue cada bit de **Coils** e de **Discrete inputs**, e cada palavra de **Holding registers**, à variável de mesmo número. Em **Sempre atualizar variáveis**, escolha **Habilitado 2**.
5. Importe um dos programas de exemplo e chame na tarefa cíclica:
   - `PRG_UH_Paralelo.st`, para S7 em **Paralelo**: pulsos de liga e desliga, avança, recua, automático e descarga, para ligar a botões de uma visualização;
   - `PRG_UH_CLP.st`, para S7 em **CLP**: selo da bomba, intertravamento, ciclo automático entre FC1 e FC2, descarga, ventilador e proteções.
6. Rode o CLP. Na aba **CLP** da unidade, informe o IP dele e clique em **Conectar**. Gire S7 e acompanhe os LEDs do A1.

**Não é obrigatório criar todos os endereços.** Se o CLP tiver menos coils, discrete inputs ou holding registers, a unidade troca só os que existem: os outros ficam em 0 e a aba CLP avisa uma vez. Só com os botões e as saídas, por exemplo, os holding registers podem ficar de fora.

Com **Discrete Bit Areas** desmarcado, as coils passam a ocupar os bits dos holding registers e as medidas escrevem por cima das entradas. Mantenha marcado.

### Mesa de teste, sem CLP

Na aba **CLP**, sem CLP conectado, as chaves ao lado de cada saída ligam daqui mesmo. Serve para mostrar os modos antes de abrir o CODESYS e é o que funciona quando a tela é aberta como arquivo, sem servidor.

### Problemas comuns

| O que acontece | Causa provável | O que fazer |
|---|---|---|
| "O CLP recusou a conexão" | o CLP não está em Run, ou não tem o Server Device na porta 502 | rode o CLP; confira a porta |
| "Não há caminho de rede" ou "sem resposta" | IP errado, rede virtual não criada ou firewall | confira o IP na aba CLP; crie a rede na aba Rede do HUB |
| Conecta, mas nada se mexe | S7 em Painel, ou saída do outro grupo | Paralelo usa as saídas 0 a 5; CLP usa as 8 a 12 |
| Entradas chegam trocadas no CLP | Discrete Bit Areas desmarcado, ou mapeamento fora de ordem | marque a opção; confira a aba I/O Mapping |
| Todas as entradas em 0 | tela do simulador fechada, ou Q0 desligada | abra a tela; ligue a chave geral |
| A bomba liga e cai em seguida (modo CLP) | o programa não faz o selo, ou S1 foi tratado como NA | `S1_DESLIGA_NF` vale 1 com o botão solto |
| H4 piscando | S7 fora de Painel sem CLP conectado | conecte o CLP ou volte S7 para Painel |

## 8. Realidade virtual no celular

O botão **Realidade virtual** da tela leva a unidade para dentro de um óculos tipo VR Box. A pessoa vê **ao vivo a mesma unidade da tela do PC**, dentro de uma oficina fechada (teto, paredes, bancada, tambor de óleo, extintor), troca de lugar pelo olhar e aciona os comandos da porta do painel olhando para eles. A turma acompanha pelo projetor.

![Os dois olhos, como aparecem no celular](guia/vr-olhos.jpg)

**O que precisa**

- um celular com giroscópio, no **mesmo Wi-Fi** do PC;
- um óculos tipo VR Box ou Cardboard;
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador;
- o simulador iniciado pelo **HUB** (ou pelo `INICIAR_COM_MODBUS.bat`). Aberto só como arquivo, o botão não aparece;
- a **tela do simulador aberta no PC** o tempo todo: é ela que simula, o óculos só mostra.

### Como entrar

1. Na tela do PC, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha como a pessoa vai comandar: **Pelo olhar** (padrão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com certificado próprio. No Android, toque em **Avançado** e em **Continuar**. No iPhone, **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por PC.
5. Toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação**.
6. Deite o celular e encaixe no óculos.

![A janela do QR Code na tela do PC](guia/vr-janela.jpg)

![A tela de preparo no celular](guia/vr-preparo.jpg)

A porta usada pelo celular é a da tela mais 5000: **8430**.

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu. Fique olhando um botão por 1 segundo e ele é escolhido. Levante a cabeça e o menu some.

![O menu do olhar](guia/vr-menu.jpg)

| Botão | O que faz |
|---|---|
| Próximo ponto | vai ao próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações (pressão, vazões, cilindro, solenoides, óleo, corrente). Começa oculto |
| Andar | anda para onde você olha; olhe para os pés e escolha **Parar** |
| Recentrar | põe a unidade de novo à sua frente |
| Etiquetas | mostra ou oculta as etiquetas presas à bomba, ao cilindro, ao painel e ao tanque |
| Raio-X | carcaças transparentes, óleo colorido pela pressão e a válvula direcional em corte |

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

### Acionar a unidade pelo olhar

1. Vá ao ponto **Porta do painel**.
2. Olhe para um botão ou uma seletora. Um anel em volta dele marca qual está na mira, e o nome aparece à esquerda da porta.
3. Continue olhando: um anel verde se fecha na mira e, em **0,9 s**, o comando é dado.
4. **AVANÇA** e **RECUA** são de manter apertado: valem enquanto você olha (anel laranja) e soltam quando o olhar sai.

![O botão AVANÇA na mira, no ponto Porta do painel](guia/vr-porta.jpg)

| Na mira | O que acontece |
|---|---|
| S2 LIGA, S1 DESLIGA | um toque no botão |
| S3 AVANÇA, S4 RECUA | apertado enquanto a pessoa olha |
| S5 Manual/Automático | troca de posição a cada olhada |
| S6 Descarga | troca de posição a cada olhada |
| S0 Emergência | aciona em 0,9 s; para soltar, 0,5 s |

O que o óculos **não** faz: trocar a seletora S7, mexer na chave geral, abrir a porta, ligar cabos e mangueiras, provocar falhas. Isso continua só na tela do PC.

A lógica é a mesma dos botões de verdade: com S7 em **CLP**, o botão olhado vai para o CLP como entrada, e é o programa que decide.

**Para o óculos só observar**, desmarque na janela do QR Code a caixa **O que o óculos pode fazer**. Vale na hora, para todos os celulares.

### Raio-X dentro do óculos

No ponto **Blocos e válvulas**, ligue o Raio-X e acione AVANÇA ou RECUA pela tela do PC (ou peça a um colega): o óleo aparece correndo pelas mangueiras, com a cor da pressão, e a direcional mostra o carretel.

![Raio-X visto de dentro do óculos](guia/vr-raiox.jpg)

### Pontos de observação

![Os pontos de observação na planta da oficina](guia/vr-pontos.jpg)

| Nº | Ponto | Altura dos olhos | O que se vê |
|---|---|---|---|
| 1 | **Visão geral, de frente** | 1,65 m | onde a pessoa nasce: a unidade inteira à frente, o tambor de óleo à direita, o quadro branco atrás |
| 2 | **Porta do painel** | 1,12 m | de frente para a porta do painel, a menos de 1 m: é daqui que se acionam os comandos pelo olhar |
| 3 | **Motor e bomba** | 1,0 m | o acoplamento, a bomba de engrenagens e o resfriador, vistos de cima |
| 4 | **Blocos e válvulas** | 1,0 m | os dois blocos, o alívio, a direcional 4/3 e o manômetro. O melhor lugar para ligar o Raio-X |
| 5 | **Cilindro** | 0,9 m | a haste avançando e recuando, os fins de curso e a carga |
| 6 | **De lado, pelo cilindro** | 1,3 m | o conjunto visto pela ponta do cilindro, com as mangueiras A e B |
| 7 | **Vista do alto** | 2,6 m | a 2,6 m do piso: o arranjo todo e a oficina |

### Espelho do óculos na tela do PC

Com alguém de óculos, aparece na barra da tela o botão **Ver o que o óculos vê**. A tela do PC passa a mostrar o que a pessoa vê, inclusive o Raio-X, e uma faixa diz o ponto e o comando. **Sair do espelho** devolve a câmera.

![O espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas comuns

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere a porta no firewall (no HUB, **Conferir a rede e o firewall**; fora do HUB, `LIBERAR_FIREWALL_VR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A unidade aparece parada, ou "esperando a tela do simulador" | a tela do simulador foi fechada no PC (minimizada, continua valendo). Abra de novo, pelo HUB |
| Olho para o botão e nada acontece | você precisa estar no ponto **Porta do painel**, com a porta fechada; e a caixa da janela do QR Code precisa estar marcada |
| A imagem trava num celular mais fraco | ela se alivia sozinha (tira as sombras e depois a definição). Se não bastar, marque **Imagem leve** em Ajustes |
| A janela diz que a realidade virtual não iniciou | a porta 8430 está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- A oficina em volta (bancada, armário, tambor, quadro, avisos) é cenário: não faz parte da unidade.
- O óculos recebe o estado da tela do PC 20 vezes por segundo; a haste e o carretel são alisados entre uma amostra e outra.
- Os tempos do olhar (1 s no menu, 0,9 s para acionar, 0,5 s para soltar a emergência) saíram de teste automático, não de gente usando.
- Não há mãos nem corpo: aciona-se pelo olhar ou pelo teclado ou mouse deste PC.
- Se o celular cair no meio de um AVANÇA, a tela do PC solta o botão sozinha em 0,6 s.

## 9. Proteções que o simulador respeita

| Proteção | Quando atua | O que acontece |
|---|---|---|
| FT1, relé térmico | corrente do motor acima do ajuste por alguns segundos | abre 95-96, K1 cai, H2 acende; rearme manual depois de esfriar |
| LS1, nível baixo | menos de 15 L no tanque | K1 não atraca ou cai |
| TS2, temperatura | óleo a 90 °C | K1 cai, H3 acende; só fecha de novo abaixo de 75 °C |
| TS1 e K2 | óleo a 45 °C | liga o ventilador do resfriador |
| S0, emergência | botão travado | corta toda a linha de comando |
| Intertravamento KA/KR | os dois botões juntos | o segundo relé não atraca |
| Válvula de alívio | pressão no ajuste | abre para o tanque; o óleo que passa por ela vira calor |

## 10. O que é exemplo ou interpretação

- A segunda válvula com solenoide que aparece no CAD foi interpretada como **ventagem do alívio (Y3)**. Confirme no projeto da unidade real.
- O circuito de comando é um comando típico de unidade hidráulica; o da sua máquina pode ser diferente.
- Motor, bomba e cilindro usam valores de exemplo, editáveis na aba **Dados**.
- A rotação das engrenagens é mostrada oito vezes mais lenta para ser visível, e o aquecimento do óleo pode ser acelerado (×1, ×20, ×60).
- **Acabamento das peças:** as medidas vêm do CAD; as cores do CAD (que serviam só para separar as peças) deram lugar ao acabamento usual de fábrica: tanque pintado de cinza, motor azul, blocos de aço usinado, corpo das válvulas fosfatizado, bobinas pretas e conexões zincadas. Não são de um fabricante específico.
- Os componentes do painel são genéricos, sem fabricante.
- O **CLP A1** é um módulo genérico, sem fabricante, que representa o CLP do aluno. O mapa Modbus foi criado para este simulador; não é o de um equipamento real.
- As medidas por holding register (pressões, posição, temperatura, corrente, vazão e nível) supõem transmissores que não estão no esquema original da unidade, que só tem o manômetro. Estão ali para o aluno praticar escala e leitura analógica.
- Em S7 = CLP, as proteções de nível e de temperatura passam para o programa. Numa máquina real, quais proteções ficam por fios é decisão do projeto e da análise de risco.
- Os programas de exemplo em ST não foram testados num CLP real.
