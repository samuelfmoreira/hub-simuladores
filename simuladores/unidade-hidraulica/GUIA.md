# Unidade hidráulica com painel de comando

> Para ensinar hidráulica industrial junto com comandos elétricos: o aluno opera a unidade pelas botoeiras de um painel real, acompanha a corrente no diagrama de comando e o óleo no diagrama hidráulico, mede com o multímetro e, no modo Instalar, faz o comissionamento do zero. Tudo acontece na tela, sem rede e sem CLP.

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
| **S3, S4** | Botões Avança e Recua (pulsadores, NA) | porta |
| **Q1** | Disjuntor-motor | placa de montagem |
| **K1, FT1** | Contator da bomba e relé térmico (2,8 a 6,3 A) | placa de montagem |
| **K2** | Contator do ventilador do resfriador | placa de montagem |
| **KA, KR** | Relés de avanço e de recuo, intertravados | placa de montagem |
| **F3, G1** | Minidisjuntor do comando e fonte 24 Vcc | placa de montagem |
| **X1** | Régua de bornes com os cabos de campo | placa de montagem |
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
- **Fluxo:** listras correndo sobre mangueiras e galerias. Azul é sucção e retorno; do verde ao vermelho é a pressão (escala de 0 a 110 bar).
- **Vista explodida:** separa as peças da unidade.
- **Etiquetas:** clique em um número para abrir a ficha do componente (função, como funciona, na prática).
- **Abrir a porta:** a luminária interna acende e aparece a placa de montagem com Q1, K1 e FT1, K2, F3, G1, KA, KR, X1, cada um com a etiqueta amarela de identificação, as canaletas, a fiação com anilhas, a barra de terra e a cordoalha de aterramento da porta. Os contatores atracam e os LEDs dos relés acendem. Fiação: preto força, vermelho +24 Vcc, azul 0 V, verde-amarelo terra.

## 5. Instalar: o comissionamento do zero

![O modo Instalar com os pontos de conexão](guia/instalar.jpg)

Na aba **Instalar**, **Começar instalação do zero** deixa a unidade como chega da fábrica: sem óleo, com tampões vermelhos nas conexões, sem mangueiras, sem cabos e sem regulagem. O trabalho é feito com a mão no 3D: tirar tampão, arrastar mangueira, apertar com a chave. São oito tarefas, na ordem que o aluno achar correta:

| Tarefa | Como fazer | Se errar |
|---|---|---|
| 1. Abastecer o tanque | abrir a tampa do bocal (clique nela no 3D): entra o funil, o tanque fica translúcido e a câmera mostra o bocal e o visor juntos; segurar **Despejar** e acompanhar o nível pela etiqueta ao lado do visor e pela régua da tarefa, até ficar entre MÍN e MÁX (36 a 42 L); fechar a tampa | com menos de 15 L, LS1 não deixa K1 atracar; acima do MÁX ou com a tampa aberta vira ocorrência |
| 2. Ligar as mangueiras | clicar em cada tampão vermelho para tirar; **arrastar** a mangueira de um ponto ao outro (ela acompanha o cursor e encaixa no ponto verde); **segurar o clique** em cada ponta para apertar com a chave de boca, até o ponto ficar verde | ponta só rosqueada à mão (laranja) vaza conforme a pressão; mangueira solta com a bomba ligada jorra óleo e o nível cai; A e B trocadas: a haste anda ao contrário |
| 3. Ligar os cabos | régua de bornes: clicar no borne e depois no dispositivo; **segurar o clique no borne** para apertar o parafuso (laranja = solto, verde = apertado); o × retira o cabo | borne solto dá mau contato (relé batendo, sensor falhando); no cabo do motor dá falta de fase: o motor ronca, a corrente sobe e FT1 desarma; bobinas trocadas invertem o movimento; sensores trocados travam o automático |
| 4. Conferir o sentido de giro | toque em LIGA e olhe a marca branca do acoplamento pela janela da lanterna | giro invertido: a bomba não aspira; desligue e inverta duas fases |
| 5. Calibrar a válvula de alívio | bomba ligada, direcional no centro, parafuso até 80 bar no manômetro, travar a contraporca | alívio baixo: a haste não vence a carga |
| 6. Ajustar o relé térmico | dial de FT1 na corrente de placa do motor (4,9 A) | ajuste baixo: FT1 desarma e H2 acende |
| 7. Testar em manual | AVANÇA deve fazer a haste sair e RECUA recolher | o simulador avisa se andar ao contrário |
| 8. Liberar em automático | haste recuada, S5 em AUTO, dois ciclos completos | |

![Abastecendo: funil no bocal, galão despejando e o nível ao lado do visor](guia/abastecer.jpg)

Cores dos pontos de conexão: vermelho com tampão, azul livre, laranja ligado sem aperto, verde apertado. Dois cliques rápidos numa ponta soltam a mangueira. A lista de mangueiras da tarefa 2 é um atalho que liga sem apertar. As etiquetas Y1, Y2, Y3, FC1 e FC2 estão nas peças do 3D e as letras P, T, A e B estão gravadas no bloco. As **Ocorrências** listam o que deu errado no caminho. **Unidade pronta** volta tudo ligado e calibrado.

## 6. Aula guiada, falhas e cálculos

- **Aula:** dez passos. Em cada um o simulador prepara a unidade, posiciona a câmera, mostra o que observar e traz uma pergunta com resposta: unidade e painel, partida com selo, bomba gera vazão, centro fechado e alívio, avanço, fim de curso, recuo e intertravamento, ciclo automático, descarga da bomba, carga, calor e proteções.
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

## 7. Proteções que o simulador respeita

| Proteção | Quando atua | O que acontece |
|---|---|---|
| FT1, relé térmico | corrente do motor acima do ajuste por alguns segundos | abre 95-96, K1 cai, H2 acende; rearme manual depois de esfriar |
| LS1, nível baixo | menos de 15 L no tanque | K1 não atraca ou cai |
| TS2, temperatura | óleo a 90 °C | K1 cai, H3 acende; só fecha de novo abaixo de 75 °C |
| TS1 e K2 | óleo a 45 °C | liga o ventilador do resfriador |
| S0, emergência | botão travado | corta toda a linha de comando |
| Intertravamento KA/KR | os dois botões juntos | o segundo relé não atraca |
| Válvula de alívio | pressão no ajuste | abre para o tanque; o óleo que passa por ela vira calor |

## 8. O que é exemplo ou interpretação

- A segunda válvula com solenoide que aparece no CAD foi interpretada como **ventagem do alívio (Y3)**. Confirme no projeto da unidade real.
- O circuito de comando é um comando típico de unidade hidráulica; o da sua máquina pode ser diferente.
- Motor, bomba e cilindro usam valores de exemplo, editáveis na aba **Dados**.
- A rotação das engrenagens é mostrada oito vezes mais lenta para ser visível, e o aquecimento do óleo pode ser acelerado (×1, ×20, ×60).
- Os componentes do painel são genéricos, sem fabricante.
