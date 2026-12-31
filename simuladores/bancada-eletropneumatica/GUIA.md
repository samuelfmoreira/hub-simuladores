# Bancada didática de eletropneumática

> Para ensinar comando elétrico e CLP básico com eletropneumática: o aluno põe os tubos e os cabos, opera com botoeiras e relés, mede com o multímetro e depois passa o comando para um S7-1200 virtual programado em Ladder. Tudo acontece na tela, sem rede e sem CLP de verdade.

![A tela com o processo rodando](guia/tela.jpg)

## 1. O que tem na bancada

![A bancada inteira](guia/3d-geral.jpg)

A bancada foi montada com a instrumentação pneumática da **Festo** como referência (kit de eletropneumática básica), um compressor de parafuso **Ingersoll Rand R5.5i** e um **SIMATIC S7-1200 CPU 1212C** num módulo de treinamento. As peças foram modeladas em escala a partir das medidas e dos dados de catálogo; não são o CAD do fabricante.

**Pneumática**

| Identificação | O que é | Referência | Vias |
|---|---|---|---|
| **0P** | Compressor de parafuso Ingersoll Rand R5.5i com reservatório de 200 L | Ingersoll Rand R5.5i (5,5 kW, 0,85 m³/min a 7,5 bar) | ligação fixa |
| **0Z** | Lubrefil: válvula de fechamento, filtro, regulador com manômetro e lubrificador | unidade de conservação série MS4 | ligação fixa |
| **0D** | Bloco distribuidor de 8 saídas com engate de fechamento automático | bloco distribuidor didático | 1, 2, 3, 4, 5, 6, 7, 8 |
| **1A** | Cilindro de dupla ação Ø20 × 100 mm com êmbolo magnético (empurra a peça do magazine) | DSNU-20-100-PPV-A (ISO 6432) | A, B |
| **2A** | Cilindro de dupla ação Ø20 × 100 mm com êmbolo magnético (expulsa a peça para a rampa) | DSNU-20-100-PPV-A (ISO 6432) | A, B |
| **3A** | Cilindro de simples ação Ø20 × 50 mm, retorno por mola (carimbo) | cilindro Ø20 × 50 de simples ação | A |
| **1V1** | Válvula 5/2 vias, simples solenoide, retorno por mola | VUVS-L20, 5/2 monoestável | 1, 2, 3, 4, 5 |
| **2V1** | Válvula 5/2 vias, duplo solenoide (memória) | VUVS-L20, 5/2 biestável | 1, 2, 3, 4, 5 |
| **3V1** | Válvula 3/2 vias NF, simples solenoide, retorno por mola | 3/2 NF, G1/8 | 1, 2, 3 |
| **4V1** | Válvula 5/2 vias, duplo piloto pneumático (memória) | 5/2 duplo piloto | 1, 2, 3, 4, 5, 14, 12 |
| **1V2** | Reguladora de fluxo unidirecional | GRLA, regulagem na saída | 1, 2 |
| **1V3** | Reguladora de fluxo unidirecional | GRLA, regulagem na saída | 1, 2 |
| **2V2** | Reguladora de fluxo unidirecional | GRLA, regulagem na saída | 1, 2 |
| **2V3** | Reguladora de fluxo unidirecional | GRLA, regulagem na saída | 1, 2 |
| **1S1** | Válvula 3/2 vias NF acionada por botão (verde) | 3/2 NF de botão | 1, 2, 3 |
| **1S2** | Válvula 3/2 vias NF acionada por botão (vermelho) | 3/2 NF de botão | 1, 2, 3 |
| **0V1** | Válvula alternadora (elemento OU) | OS (alternadora) | 1, 1, 2 |
| **0V2** | Válvula de simultaneidade (elemento E) | ZK (simultaneidade) | 1, 1, 2 |
| **0V3** | Válvula de escape rápido | SE (escape rápido) | 1, 2, 3 |
| **0P1** | Manômetro avulso 0 a 10 bar | manômetro 0–10 bar | 1 |
| **B3** | Pressostato ajustável com contato NA (13-14) | pressostato com contato | 1 |
| **T1** | Conexão T | QST (conexão T) | a, b, c |
| **T2** | Conexão T | QST (conexão T) | a, b, c |
| **T3** | Conexão T | QST (conexão T) | a, b, c |

**Elétrica (24 Vcc, bornes de 4 mm)**

| Identificação | O que é | Bornes |
|---|---|---|
| **G1** | Fonte 24 Vcc / 4,5 A | +, - |
| **CLP** | SIMATIC S7-1200 CPU 1212C DC/DC/DC | L+, M, 1M, %I0.0 a %I0.7, 3L+, 3M, %Q0.0 a %Q0.5 |
| **S0** | Botão de emergência (cogumelo com trava) | 11, 12, 23, 24 |
| **S1** | Botão pulsador verde | 13, 14, 21, 22 |
| **S2** | Botão pulsador vermelho | 13, 14, 21, 22 |
| **S3** | Chave seletora de 2 posições com trava | 13, 14, 21, 22 |
| **K1** | Relé auxiliar K1 (bobina 24 Vcc) | A1, A2, 13, 14, 23, 24, 31, 32 |
| **K2** | Relé auxiliar K2 (bobina 24 Vcc) | A1, A2, 13, 14, 23, 24, 31, 32 |
| **K3** | Relé auxiliar K3 (bobina 24 Vcc) | A1, A2, 13, 14, 23, 24, 31, 32 |
| **KT1** | Relé de tempo KT1, retardo na energização (0,5 a 10 s) | A1, A2, 15, 16, 18 |
| **1M1** | Solenoide 1M1 da válvula 1V1 (24 Vcc, 2,6 W) | 1, 2 |
| **2M1** | Solenoide 2M1 da válvula 2V1 (24 Vcc, 2,6 W) | 1, 2 |
| **2M2** | Solenoide 2M2 da válvula 2V1 (24 Vcc, 2,6 W) | 1, 2 |
| **3M1** | Solenoide 3M1 da válvula 3V1 (24 Vcc, 2,6 W) | 1, 2 |
| **1B1** | Sensor magnético 1B1 (PNP, NA): cilindro 1A recuado | BN, BU, BK |
| **1B2** | Sensor magnético 1B2 (PNP, NA): cilindro 1A avançado | BN, BU, BK |
| **2B1** | Sensor magnético 2B1 (PNP, NA): cilindro 2A recuado | BN, BU, BK |
| **2B2** | Sensor magnético 2B2 (PNP, NA): cilindro 2A avançado | BN, BU, BK |
| **B3** | Contato do pressostato B3 | 13, 14 |
| **H1** | Sinaleiro verde | X1, X2 |
| **H2** | Sinaleiro vermelho | X1, X2 |
| **H3** | Sinaleiro amarelo | X1, X2 |
| **H4** | Sinal sonoro (buzzer) | 1, 2 |

**A bancada começa limpa.** Na placa ficam só o Lubrefil, o distribuidor, o multímetro e a estação de processo; no quadro, os módulos elétricos. As válvulas, as reguladoras, os elementos lógicos e os acessórios ficam na **Biblioteca** (a primeira aba da esquerda) e vão para a placa quando o exercício pede: é só arrastar. As tabelas acima são o kit de fábrica. Além dele dá para pôr na bancada **quantas unidades quiser de cada tipo**: cada uma ganha a sua identificação, na sequência (segunda válvula 5/2 de simples solenoide: **5V1** com o solenoide **5M1**; cilindro avulso: **4A** com os sensores **4B1** e **4B2**; segundo módulo de relés: **K4, K5 e K6**).

A identificação segue a ISO 1219-2: **A** atuador, **V** válvula, **S** botão ou chave, **M** solenoide, **B** sensor, **Z** unidade de conservação, **K** relé, **H** sinalizador. O número da frente é o circuito: 1V1 e 1M1 são a válvula e o solenoide do cilindro 1A.

## 2. Primeiros passos (5 minutos)

1. **Ar.** Aba *Operar*: **Ligar** o compressor, clicar em **Válvula de fechamento** (fica ABERTA) e deixar o regulador em **6,0 bar**. A barra "bar na bancada" enche. Também dá para clicar no botão verde do compressor e na manopla azul do Lubrefil, no 3D.
2. **Componentes.** Aba *Biblioteca*, grupo *Válvulas direcionais*: arraste o cartão **3/2 de botão** para a placa, no 3D (um clique no cartão também serve). A **1S1** aparece na placa e o símbolo dela aparece no diagrama.
3. **Tubos.** Na aba *Diagrama* (painel de baixo), na parte pneumática da folha, clique na bolinha da saída 1 do distribuidor **0D** e depois na via 1 do botão **1S1**. Depois, via 2 de 1S1 e via A do cilindro **3A**. Os tubos azuis aparecem na bancada 3D.
4. **Operar.** Segure o botão **1S1** (na aba Operar, no diagrama ou na própria bancada 3D): o cilindro 3A avança. Solte: a mola recua.
5. Montou errado? Clique em cima do tubo para tirar; clique numa peça e aperte **Delete** para excluir; **Ctrl+Z** desfaz. A aba **Montagem** diz o que o simulador está vendo.

![A bancada montada com o processo completo](guia/3d-bancada.jpg)

Quem quiser ver tudo funcionando de uma vez: aba *Montagem*, gabarito **7 · CLP: processo completo**, *Montar*, e depois um toque em **S1**. O gabarito põe na bancada o que a montagem usa e tira o resto.

### Biblioteca: clicar e arrastar, como no FluidSIM

![A aba Biblioteca: cada componente com a peça em 3D e o símbolo](guia/biblioteca-aba.jpg)

A aba **Biblioteca** é a primeira da esquerda. Cada cartão mostra a **peça em 3D** e, no canto, o **símbolo** dela no diagrama. Os filtros **Pneumática** e **Elétrica** e a caixa **Procurar** encurtam a lista. O botão azul **+ Componente**, em cima do 3D, abre a Biblioteca de qualquer lugar.

| Para | Faça |
|---|---|
| Pôr um componente na bancada | **arraste** o cartão para a bancada 3D e solte onde quer a peça (válvulas e cilindros na placa; botões, relés e sinaleiros no quadro) |
| Pôr um componente no desenho | **arraste** o cartão para a folha do diagrama e solte onde quer o símbolo (pneumáticos e elétricos vão para a mesma folha) |
| Pôr sem escolher o lugar | um **clique** no cartão: o simulador acha o primeiro lugar livre |
| Pôr mais um do mesmo | arraste ou clique de novo. A bolinha verde do cartão conta quantos já estão na bancada |
| Selecionar | clique na peça, no 3D, ou no símbolo, no diagrama |
| **Excluir** | selecione e aperte **Delete** (ou **Excluir** na barra que aparece). Os tubos e os cabos da peça saem junto. Não há pergunta: **Ctrl+Z** traz tudo de volta |
| Excluir um tubo ou um cabo | clique em cima dele no diagrama, ou deixe o ponteiro em cima e aperte **Delete** |
| **Desfazer / refazer** | **Ctrl+Z** / **Ctrl+Y**, ou os botões **↶ Desfazer** e **↷** em cima do 3D |

![Arrastando um cilindro da Biblioteca para a placa](guia/arrastar.jpg)

Enquanto o cartão é arrastado, a borda verde tracejada mostra onde dá para soltar. Se o lugar escolhido estiver ocupado, a peça fica no lugar livre mais próximo. Soltar fora da bancada e do diagrama não adiciona nada.

![Peça selecionada: a barra com Excluir, Girar e Ver por dentro](guia/selecao.jpg)

**Componentes elétricos.** Estão na mesma Biblioteca, nos grupos *Comando elétrico: peças avulsas* (botão verde ou vermelho, chave, emergência, relé/contator, relé de tempo, sinaleiros, sinal sonoro) e *módulos prontos*. Use o filtro **Elétrica** para ver só eles. Cada peça nova vai para o quadro e o símbolo aparece no diagrama elétrico, já com os bornes para ligar.

**Teclado.**

| Tecla | O que faz |
|---|---|
| **Delete** (ou Backspace) | exclui a peça selecionada, ou o tubo/cabo sob o ponteiro |
| **Ctrl+Z** | desfaz a última mudança da montagem (até 40 passos) |
| **Ctrl+Y** (ou Ctrl+Shift+Z) | refaz |
| **R** | gira 90° a peça selecionada, na placa |
| **Esc** | solta a seleção e cancela a ligação começada |

O desfazer cobre a **montagem**: pôr e excluir peças, mudar de lugar (na bancada e no desenho), tubos, cabos, forma dos tubos, limpar a placa e montar gabarito. Ele não mexe no ar, na fonte, nos ajustes nem nas edições do programa Ladder, e a lista de passos recomeça quando a página é aberta de novo.

Sobre as unidades:

- as primeiras unidades de cada tipo são as do kit de fábrica (1V1, 2V1, 1V2...); depois delas, cada unidade nova ganha a próxima identificação livre;
- o símbolo aparece na folha do diagrama. Uma peça que tem ar e eletricidade (válvula de solenoide, cilindro com sensores, pressostato) ganha os dois símbolos: o pneumático e o elétrico;
- cada grupo da Biblioteca é uma **gaveta**: clique no nome para abrir ou fechar (o botão **Gavetas ±** abre ou fecha todas). Em **Mostrar**, escolha entre a **peça 3D** com o símbolo no canto e o **símbolo** grande;
- no fim da aba, **Na bancada agora** lista as unidades: clique na identificação para selecionar e ver a peça no 3D, e no **×** para excluir;
- **Limpar a placa** tira tudo da placa e mantém o quadro elétrico; **Lugares de fábrica** devolve peças, símbolos, tubos e cabos ao traçado original.

| Tipo | Identificação das unidades a mais | O que vem junto |
|---|---|---|
| Cilindro de dupla ação avulso | 4A, 5A, 6A... | sensores 4B1 e 4B2, numa caixa de bornes |
| Cilindro de simples ação avulso | na mesma sequência dos cilindros | — |
| Válvulas 5/2 e 3/2 de solenoide | 5V1, 6V1, 7V1... | solenoides 5M1 (e 5M2 na de duplo solenoide) |
| Válvula 5/2 de duplo piloto | na mesma sequência das válvulas | — |
| Válvula de botão | 1S3, 1S4... | — |
| Reguladora de fluxo | 3V2, 3V3, 4V2, 4V3... | ajuste próprio |
| OU, E e escape rápido | 0V4, 0V5... | — |
| Manômetro, pressostato, conexão T | 0P2..., B4..., T4... | o pressostato traz o contato 13-14 e o ajuste próprios |
| **Silenciador** de escape | SL1, SL2, SL3... | uma conexão; liga por tubo num escape (via 3 ou 5) de válvula |
| Bloco distribuidor | 0D2, 0D3... | 8 saídas; é alimentado por um tubo em qualquer uma delas |
| **Botão avulso** verde ou vermelho, **chave**, **emergência** | S4, S5, S6... (o próximo número livre) | 1 NA + 1 NF cada; cada um no seu módulo estreito |
| **Relé auxiliar avulso** | K4, K5, K6... | bobina 24 Vcc, 2 NA + 1 NF |
| **Contator WEG CWB9** com bloco auxiliar BFB-22 | na mesma sequência dos relés (K4, K5...) | bobina 24 Vcc (A1-A2), 3 polos de força, 1 NA + 1 NF incorporados e mais 2 NA + 2 NF do bloco frontal |
| **Sinaleiro avulso** verde, vermelho ou amarelo e **sinal sonoro** | H5, H6... | — |
| Relé de tempo | KT2, KT3... | ajuste próprio |
| Módulos prontos de 4 botoeiras, 3 relés ou 4 sinais | o primeiro bloco de números livres | para pôr vários de uma vez |

**Limites.** O que limita a quantidade é o **espaço**: a placa mede 1,55 × 0,65 m e o quadro tem **três fileiras** de módulos (cabem, por exemplo, mais de 20 relés avulsos além do kit). Quando não cabe mais, o simulador avisa. A **estação de processo** e o **CLP** são um só de cada (o CLP tem 8 entradas e 6 saídas). Há também um teto de 150 unidades a mais na mesma montagem, para o computador dar conta. Os gabaritos usam só o kit de fábrica: ao montar um gabarito, as unidades a mais saem.

### Folha única: pneumática e comando elétrico no mesmo desenho

![A folha única: circuito de ar e comando elétrico juntos](guia/folha.jpg)

A aba **Diagrama** é **uma folha só**, como a do FluidSIM. Os símbolos pneumáticos e os elétricos ficam no mesmo desenho, com um zoom e uma paleta (a aba Biblioteca):

| Para | Faça |
|---|---|
| Pôr um símbolo | arraste o cartão da Biblioteca para a folha e solte onde quiser. Válvula, cilindro, botão, relé, sinaleiro: tudo na mesma folha |
| Mudar de lugar | arraste o símbolo. Um símbolo elétrico pode ir para o lado da válvula que ele comanda, e o contrário |
| Pôr um tubo | clique numa **via** (bolinha azul) e depois em outra |
| Pôr um cabo | clique num **borne** e depois em outro, ou numa das barras de +24 V e 0 V |
| Tirar um tubo ou cabo | clique em cima dele |
| Excluir um símbolo | clique nele e aperte **Delete** |
| Aproximar e andar | role o mouse em cima do desenho e arraste o fundo; ou os botões **−** e **+** |
| Ir direto a uma parte | **Tudo**, **Pneumática** e **Elétrica** |

![Válvula, bobina do solenoide e botão lado a lado na mesma folha](guia/folha-perto.jpg)

Quando a folha está vazia, a parte pneumática nasce à esquerda e o comando elétrico à direita, com as barras de **+24 V** e **0 V**. A partir daí cada símbolo vai para onde você arrastar. Um símbolo elétrico levado para longe das barras e ligado ao +24 V ou ao 0 V ganha um **terminal de potencial** (bolinha vermelha "+24 V" ou azul "0 V") em vez de um cabo atravessando a folha: é a mesma ligação.

![A paleta de símbolos do painel, na seção Elétrica](guia/paleta-eletrica.jpg)

**Paleta de símbolos no painel.** À esquerda da folha fica a paleta **Símbolos**, com duas seções: **Pneumática** e **Elétrica**. Clique na seção, pegue o símbolo e arraste para a folha, do mesmo jeito para os dois tipos. Na seção Elétrica há as *peças avulsas* (botão verde e vermelho, chave seletora, emergência, relé/contator, relé de tempo, sinaleiros, sinal sonoro) e os *módulos prontos* (CLP, botoeiras, relés, sinais). Cada grupo é uma gaveta que abre e fecha. O título **Símbolos** recolhe a paleta para dar mais espaço ao desenho.

**Símbolos elétricos soltos como os pneumáticos.**

| Para | Faça |
|---|---|
| Mudar um símbolo elétrico de lugar | pegue em qualquer parte dele (o cabeçalho com o nome, os contatos, a bobina) e arraste. Os cabos acompanham |
| Selecionar | um clique no símbolo |
| Excluir | selecione e aperte **Delete** |
| Acionar um botão (S1, S4...) | um **toque curto** no cabeçalho dá um pulso; **segurando parado**, o botão fica apertado enquanto você segura. Se o ponteiro andar, é arrasto: o símbolo muda de lugar e o botão não aciona |
| Começar do zero | **Folha em branco**: saem todos os componentes, pneumáticos e elétricos. Ficam a alimentação de ar (compressor, Lubrefil, distribuidor) e a fonte G1 com as barras. **Ctrl+Z** desfaz |

Um relé novo, solto na folha, nasce com os contatos no ponto escolhido e a bobina logo abaixo. Uma válvula de solenoide nasce com a bobina ao lado; um cilindro com sensores, com os sensores embaixo. Os **módulos prontos** (botoeiras S0 a S3, relés K1 a K3, sinais H1 a H4) são uma peça só: cada botão ou relé dele se arrasta separado no desenho, mas excluir um exclui o módulo inteiro. Para peças independentes, use as avulsas.

### Contator WEG CWB9 com bloco de contatos auxiliares

![O contator WEG CWB9 com o bloco frontal BFB-22, no módulo de bornes](guia/contator.jpg)

Na seção **Elétrica** da paleta (gaveta *peças avulsas*) há o **Contator WEG CWB9**: é o contator tripolar **CWB9-11-30C03**, com bobina de 24 Vcc, e o bloco de contatos auxiliares frontal **BFB-22** encaixado na frente. Ele vem preso num trilho DIN, num módulo com os terminais levados a bornes de segurança de 4 mm, como nas bancadas didáticas.

| Terminais | O que são |
|---|---|
| **A1 – A2** | bobina, 24 Vcc, 5,8 W (cerca de 99 Ω) |
| **1 – 2**, **3 – 4**, **5 – 6** | os três polos de força (1L1-2T1, 3L2-4T2, 5L3-6T3), todos NA |
| **13 – 14** | auxiliar incorporado, NA |
| **21 – 22** | auxiliar incorporado, NF |
| **53 – 54** e **83 – 84** | bloco frontal BFB-22, NA |
| **61 – 62** e **71 – 72** | bloco frontal BFB-22, NF |

Com a bobina energizada, os polos de força e os NA fecham e os NF abrem, todos juntos. O pino azul na frente do bloco afunda, como na peça de verdade. No diagrama o contator aparece com a bobina e os nove contatos; cada grupo se arrasta, e **Ver por dentro** mostra as partes.

Medidas e numeração vêm do catálogo da linha CWB da WEG: 45 mm de largura, 85 mm de altura, 98,5 mm de profundidade com bobina CC e 139,2 mm com o bloco frontal. Nesta bancada só há 24 Vcc, então os polos de força servem como contatos NA comuns (não há motor nem rede trifásica para manobrar). O **Relé auxiliar** avulso (2 NA + 1 NF) continua na paleta para quando um relé simples basta.

### Cor do cabo elétrico

Na barra do diagrama (e na faixa de dica de *Ligar cabos no 3D*) fica o seletor **Cor do cabo**: **auto** e dez cores (vermelho, azul, preto, verde, amarelo, laranja, marrom, cinza, branco, violeta).

| Para | Faça |
|---|---|
| Escolher a cor dos próximos cabos | clique na cor. Vale para os cabos postos no diagrama e no 3D, e fica guardada |
| Pintar um cabo que já existe | **botão direito** em cima dele; ou deixe o ponteiro em cima e aperte **C** |
| Voltar à cor automática | escolha **auto** e pinte o cabo de novo |

Em **auto**, o cabo sai vermelho quando uma das pontas está no +24 V, azul no 0 V e preto no resto. No 3D o cabo aparece na cor escolhida. No diagrama, a linha continua mostrando a **tensão** (vermelho 24 V, azul 0 V, laranja 12 V, cinza sem tensão) e a cor escolhida aparece como uma capa mais larga em volta dela. A cor não muda o funcionamento do circuito.

### Silenciador e escapes

![Silenciador SL1 ligado ao escape da válvula](guia/silenciador.jpg)

As válvulas direcionais já vêm com o silenciador de bronze em cada escape (vias **3** e **5**), como as de verdade. Sem tubo, o escape sai para a atmosfera por ele, e o diagrama mostra o triângulo de escape.

Quem quiser montar o escape como no esquema pode usar o **Silenciador** avulso (gaveta *Medição e acessórios*, identificação SL1, SL2...):

1. Puxe o silenciador para a folha (ou para a bancada).
2. Clique na via **3** (ou **5**) da válvula e depois na via do silenciador. No diagrama, as vias de escape são as bolinhas menores embaixo da válvula.
3. O triângulo de escape da válvula some: agora o ar sai pelo silenciador. No 3D, o silenciador embutido daquela via dá lugar a um engate rápido com o tubo.

O ar que sai pelo silenciador conta como escape, não como vazamento. Ele tem uma pequena perda de carga: com o escape levado por tubo até o silenciador, o cilindro fica um pouco mais lento no retorno.

O ar só liga com ar e a eletricidade só com eletricidade: tubo vai de via para via, cabo de borne para borne. Quem junta os dois mundos é o **solenoide**, que aparece na válvula (no símbolo pneumático) e como bobina (no símbolo elétrico): passe o ponteiro por um e o outro acende.

### Diagrama e bancada 3D: um sistema só, ao vivo

![A Biblioteca mostrando os símbolos, com as gavetas](guia/biblioteca.jpg)

Tudo o que se faz de um lado acontece no outro na mesma hora, porque a folha e a bancada desenham a mesma montagem. A bolinha verde em cada cartão da Biblioteca diz quantos daquele tipo já estão na bancada, e a peça nova aparece no 3D no mesmo instante em que o símbolo cai na folha.

**Desenho livre.** Arraste qualquer símbolo pneumático. Na parte elétrica, arraste cada grupo: os contatos de um botão ou de um relé, a bobina, um sensor, um sinaleiro, o CLP. Os tubos e os cabos acompanham. Sem mexer, o diagrama elétrico arruma sozinho o que entra (contatos e sensores em cima, cargas embaixo). As barras de +24 V e 0 V são fixas.

![O diagrama pneumático com uma válvula e um cilindro a mais](guia/dg-extras.jpg)

![A bancada com as mesmas peças](guia/3d-extras.jpg)

![Linha de elo entre o símbolo e a peça](guia/elo.jpg)

**Realce cruzado.**

- Passe o ponteiro por um símbolo: a peça ganha uma caixa azul pulsando no 3D e uma **linha** liga o símbolo à peça na tela.
- Passe o ponteiro por uma peça no 3D: o símbolo dela acende no diagrama.
- Passe o ponteiro por um tubo ou cabo, de qualquer lado: o mesmo tubo ou cabo acende do outro.
- Clique para manter selecionado (símbolo ou peça); **Esc** ou um clique no vazio solta. Com **Seguir a seleção** marcado, clicar num símbolo leva a câmera até a peça.
- Passar o ponteiro por uma unidade em *Na bancada agora*, na aba Biblioteca, também realça.

**Operar dos dois lados.** Botões, chaves, acionamento manual das válvulas, reguladoras e ajustes funcionam no diagrama, no 3D e na aba *Operar*, e os três mostram o mesmo estado. No diagrama pneumático, o tubo ligado a um cilindro em movimento fica tracejado, andando.

### Trajeto-tempo

![Registro ao vivo dos cilindros e dos sinais](guia/trajeto.jpg)

A aba **Trajeto-tempo** do painel de baixo registra, ao vivo, o que está na bancada: a posição de cada cilindro (de 0 a 100 % do curso), os sensores, os solenoides, os relés e os botões. É o diagrama que se desenha à mão para estudar uma sequência (A+ B+ B− A−), feito pelo simulador enquanto o circuito roda.

- **Janela**: 10, 20 ou 40 segundos na tela. **Pausar** congela para analisar; **Limpar** recomeça.
- As trilhas acompanham a bancada: pôs mais um cilindro ou mais um relé, ele entra no registro.

### Soltar o painel dos diagramas

![O painel dos diagramas solto numa janela, com o 3D ocupando a tela](guia/janela-solta.jpg)

O botão **⧉ Soltar**, na barra do painel de baixo, transforma o painel (diagrama, Ladder e trajeto-tempo) numa janela:

| Para | Faça |
|---|---|
| Mudar a janela de lugar | arraste pela barra das abas |
| Mudar o tamanho | puxe o canto de baixo, à direita |
| Tela cheia e voltar | dois cliques na barra das abas |
| Voltar ao painel de baixo | **⧉ Prender** |

Com o painel solto, o 3D ocupa a tela inteira atrás dele. O lugar e o tamanho da janela ficam guardados. A janela fica dentro da página do simulador; não vai para outro monitor.

### Mais espaço na tela

![Os botões do 3D recolhidos no ☰](guia/barra-recolhida.jpg)

| Para | Faça |
|---|---|
| Esconder os botões e as opções do 3D (vistas, ligar, multímetro, caixas de marcar, imagem) | botão **☰**, no canto de cima do 3D, ou tecla **B**. Fica só o **☰ Botões**; um clique traz tudo de volta |
| Limpar o 3D de uma vez: botões, nomes das peças, dicas, a orelha do painel, a peça selecionada, o multímetro e a faixa do espelho | botão **Ocultar tudo**, no canto de baixo à esquerda do 3D, ou tecla **H**. Fica só o **Mostrar tudo**, no mesmo lugar |
| Esconder os botões da barra do diagrama | o **☰** ao lado do título *Diagrama*. Ficam o título e o **Excluir (Del)** |
| Recolher a paleta de símbolos | clique no título **Símbolos** |
| Esconder o painel da esquerda | a orelha **◀ Painel** |
| Dar a tela toda ao diagrama ou ao 3D | os três botões de tamanho, à direita das abas do painel de baixo |

![O 3D limpo, só com o botão Mostrar tudo](guia/tudo-oculto.jpg)

Um modo que esteja ligado (por exemplo *Ligar cabos no 3D*) continua aparecendo mesmo com os botões recolhidos no ☰, para você poder desligar. Com **Ocultar tudo** some tudo, inclusive o modo ligado: é para ver ou mostrar no projetor, não para montar. O que foi recolhido ou ocultado fica assim nas próximas vezes.

### A imagem do 3D, de perto e de longe

![A cena inteira vista de longe](guia/de-longe.jpg)

- **A imagem está sempre na resolução cheia da tela**, de perto ou com a câmera lá longe, parada ou girando. Ela não muda sozinha no meio do uso.
- Em *Imagem* (junto dos botões do 3D) há três opções. **Automática** (a de fábrica): se o computador ficar muito lento (abaixo de uns 24 quadros por segundo), a sombra de contato entre as peças é desligada **uma vez**, com um aviso na tela; a resolução não muda. **Alta**: nunca desliga. **Leve**: já começa sem a sombra de contato, para computador com vídeo fraco.
- De longe, os **nomes das peças** diminuem, depois mostram só a sigla e por fim somem, para não cobrir a bancada. Chegou perto, voltam com o valor (pressão, curso, tempo).
- **Tubos e cabos** vistos de longe continuam como linhas inteiras, sem ficar pontilhados.

### Arrumar a bancada

![Arrumar a bancada: peça selecionada e as bolinhas dos tubos e dos cabos](guia/arrumar.jpg)

O botão **Arrumar a bancada** (em cima do 3D) muda o que o mouse ou o dedo faz:

| Para | Faça |
|---|---|
| Mudar uma peça de lugar | arraste a peça. Ela anda de 5 em 5 mm, não sai da placa e **não atravessa** as outras |
| Girar uma peça | clique nela e aperte **R** (ou **Girar 90°**, na barra) |
| Excluir uma peça | clique nela e aperte **Delete** (ou **Excluir**, na barra) |
| Mudar um módulo elétrico de lugar | arraste no quadro, para os lados ou para a outra fileira |
| Dar forma a um tubo, mangueira ou cabo | pegue o próprio tubo ou cabo, em qualquer ponto, e puxe (funciona também fora do modo Arrumar); ou puxe uma das duas bolinhas (azuis nos tubos, laranja nos cabos). A mangueira preta do reservatório e o tubo do Lubrefil também se moldam |
| Voltar um tubo ou cabo ao traçado automático | dois cliques na bolinha |

A estação de processo desliza só para os lados (a rampa precisa ficar na borda da frente). O compressor e o reservatório ficam no piso. Tubos e cabos acompanham a peça quando ela muda de lugar. Com *Arrumar a bancada* desligado, arrastar gira a câmera e os cliques operam botões e manoplas, como antes.

![O quadro elétrico com os módulos em outra arrumação](guia/quadro.jpg)

## 3. O ar comprimido

![Compressor e reservatório](guia/3d-compressor.jpg)

| Item | Valor no simulador | De onde vem |
|---|---|---|
| Compressor | Ingersoll Rand R5.5i, parafuso lubrificado, 5,5 kW (7,5 cv) | catálogo da série R 4–11 kW |
| Vazão | 0,85 m³/min (14,2 NL/s) a 7,5 bar | catálogo |
| Gabinete | 960 × 690 × 1187 mm, 280 kg | catálogo |
| Arranjo | unidade compressora em cima do motor TEFC, correia na vertical | catálogo |
| Unidade compressora | "tudo em um": rotores e separador de ar e óleo na mesma peça | catálogo |
| Mangueiras | PTFE com malha de aço inox e vedação por O-ring | catálogo |
| Controlador | Xe-70M, visor monocromático de 240 × 160 pontos | catálogo |
| Reservatório | 200 L, vertical | escolha do simulador |
| Controle | entra em **carga** com 6,5 bar e em **alívio** com 7,5 bar | faixa típica; ajuste do controlador não conferido em manual |
| Enchimento | 0,071 bar por segundo em carga (14,2 NL/s em 200 L) | calculado e conferido no teste |
| Partida | estrela-triângulo, 4 s | escolha do simulador |

O compressor de parafuso não liga e desliga o motor a cada ciclo: o motor fica girando e a **válvula de admissão** abre (carga) ou fecha (alívio). Depois de 90 s em alívio sem consumo ele entra em espera e volta sozinho quando a pressão cai. O controlador mostra a pressão de descarga, a temperatura da unidade (sobe até 88 °C em carga) e as horas. No painel ficam também o botão de emergência e a chave geral.

![O compressor sem a porta e sem o painel do controlador](guia/3d-compressor-aberto.jpg)

Por dentro, de baixo para cima: o **motor** na placa articulada (o peso dele estica a correia), a **unidade compressora** com o filtro de ar e a válvula de admissão, o **separador de ar e óleo** com o cartucho separador e o filtro de óleo, o **ventilador** e o **resfriador** de óleo e de ar. À direita, o **quadro de partida** estrela-triângulo e, embaixo dele, o **separador de água ciclônico** com o dreno.

![Lubrefil](guia/3d-lubrefil.jpg)

O **Lubrefil** (unidade de conservação) fica na entrada da bancada:

- **Válvula de fechamento** (manopla azul): aberta, deixa o ar entrar; fechada, corta e **descarrega** a bancada. É a primeira coisa a fechar antes de mexer nos tubos.
- **Filtro**: tira a água e a sujeira. O condensado junta no copo (o nível sobe com o consumo); o botão preto embaixo drena.
- **Regulador com manômetro**: mantém a pressão de trabalho. É do tipo com alívio: baixando o ajuste, a pressão da bancada cai junto.
- **Lubrificador**: névoa de óleo para válvulas e cilindros.

Depois do Lubrefil o ar vai para o **bloco distribuidor 0D**, com 8 saídas de fechamento automático: saída sem tubo fica fechada.

## 4. Válvulas, cilindros e reguladoras

![Válvulas na placa](guia/3d-valvulas.jpg)

**Válvulas direcionais.** O símbolo tem um quadrado para cada posição. As vias ficam desenhadas na posição de repouso.

| Válvula | Repouso | Acionada | Detalhe que o simulador respeita |
|---|---|---|---|
| **1V1** 5/2 simples solenoide | 1 → 2, 4 → 5 | 1 → 4, 2 → 3 | servopilotada: só comuta com **2,5 bar** ou mais na via 1; liga em 14 ms, desliga em 21 ms |
| **2V1** 5/2 duplo solenoide | fica onde estava | pulso em 2M1: 1 → 4 · pulso em 2M2: 1 → 2 | memória; piloto pede **1,5 bar**; com os dois solenoides ligados ela não muda |
| **3V1** 3/2 NF solenoide | 2 → 3, via 1 fechada | 1 → 2 | para o cilindro de simples ação |
| **4V1** 5/2 duplo piloto | fica onde estava | ar na 14: 1 → 4 · ar na 12: 1 → 2 | comandada por ar (2 bar), para os exercícios só de pneumática |
| **1S1, 1S2** 3/2 NF de botão | 2 → 3 | 1 → 2 | acionamento direto pelo dedo |

Os dados da 5/2 (largura de 21 mm, vazão nominal de 700 l/min, valor C de 2,9 l/(s·bar), pressões mínimas, tempos de comutação e solenoide de 24 Vcc 2,6 W) são os da folha de dados da Festo VUVS-L20. O parafuso azul em cada solenoide é o **acionamento manual auxiliar**: serve para testar o ar sem a parte elétrica (e também precisa da pressão de pilotagem).

**Cilindros.** 1A e 2A são de dupla ação Ø20 × 100 mm (haste Ø8); 3A é de simples ação Ø20 × 50 mm com retorno por mola.

![Cilindro de simples ação: uma via, respiro e marcação no corpo](guia/cil-simples.jpg)

No 3D, o cilindro de **simples ação** se reconhece por três coisas: tem **uma via só** (A, no cabeçote traseiro); no lugar da segunda via fica o **respiro** com filtro de bronze, por onde a câmara da mola respira; e a camisa traz a marcação **SIMPLES AÇÃO · MOLA**. A mola fica dentro da camisa, como no cilindro de verdade: para vê-la, selecione o cilindro e use **Ver por dentro** (corte).

![O cilindro de simples ação em corte: a mola de retorno em volta da haste](guia/estudio-simples-corte.jpg)

| Grandeza | Valor | Observação |
|---|---|---|
| Força teórica de avanço a 6 bar | 189 N | igual ao catálogo do DSNU-20 |
| Força teórica de recuo a 6 bar | 158 N | a haste ocupa parte da área |
| Avanço de 100 mm sem estrangular | 0,11 s | medido no simulador a 6 bar |
| Recuo de 100 mm sem estrangular | 0,13 s | medido no simulador |
| 3A: avanço de 50 mm / recuo pela mola | 0,06 s / 0,42 s | o recuo é mais lento: só a mola empurra |

**Reguladoras de fluxo.** Cada reguladora tem a **via 1 do lado da válvula** e a **via 2 do lado do cilindro**: o ar entra livre no cilindro e é estrangulado ao sair (regulagem na saída, a mais usada). Por isso:

- **1V3** e **2V3** (na linha que vem da via 2 e vai para a câmara dianteira) controlam o **avanço**;
- **1V2** e **2V2** (na linha da via 4, câmara traseira) controlam o **recuo**.

Tempo de avanço do 1A a 6 bar conforme a abertura da 1V3 (medido no simulador):

| Abertura da 1V3 | Tempo de avanço |
|---|---|
| 100 % | 0,11 s |
| 50 % | 0,16 s |
| 30 % | 0,28 s |
| 20 % | 0,52 s |
| 10 % | 2,03 s |
| 5 % | 9,47 s |

Com a reguladora em 0 % o ar da câmara dianteira não tem por onde sair: o cilindro anda um pouco, comprime esse ar e para.

![Reguladora de fluxo em corte: agulha e retenção](guia/estudio-fluxo-corte.jpg)

**Elementos lógicos.** **0V1** (OU): qualquer uma das duas entradas chega à saída. **0V2** (E): só sai ar quando chegam as duas. **0V3** (escape rápido): descarrega o cilindro direto para a atmosfera.

## 5. Comando elétrico

![Módulos elétricos](guia/3d-eletrica.jpg)

Tudo em 24 Vcc. Ligue a fonte **G1** pela chave verde (o mostrador indica 24,0 V).

| Módulo | O que tem | Como usar |
|---|---|---|
| Fonte G1 | 6 bornes de +24 V (vermelhos) e 6 de 0 V (azuis) | todos os vermelhos são o mesmo ponto; idem os azuis |
| Entrada de sinais | **S0** emergência (NF 11-12 e NA 23-24, com trava) · **S1** e **S2** pulsadores (NA 13-14 e NF 21-22) · **S3** chave com trava | S1 e S2: segure. S0 e S3: um clique trava |
| Relés | **K1, K2, K3**: bobina A1-A2, contatos NA 13-14 e 23-24, NF 31-32 | o LED vermelho acende com a bobina; liga em 10 ms |
| Relé de tempo | **KT1**: bobina A1-A2, contato comutador 15 (comum), 16 (NF), 18 (NA) | retardo na energização, 0,5 a 10 s (clique no botão azul para ajustar) |
| Sinalização | **H1** verde, **H2** vermelho, **H3** amarelo, **H4** sonoro | cada um com dois bornes |
| Solenoides | **1M1, 2M1, 2M2, 3M1**: dois bornes em cima de cada bobina | não têm polaridade; o LED amarelo acende energizado |
| Sensores | **1B1, 1B2, 2B1, 2B2** nas caixas de bornes ao lado dos cilindros | PNP de 3 fios: **BN** (marrom) +24 V, **BU** (azul) 0 V, **BK** (preto) sinal |
| Pressostato | **B3**: contato NA 13-14 que fecha acima do ajuste | histerese de 0,4 bar |

**O que o simulador calcula no circuito**

- Uma carga (bobina, solenoide, lâmpada) atua quando tem +24 V firme num borne e 0 V firme no outro.
- **Duas cargas em série**: o ponto do meio fica com **12 V** e nenhuma das duas atua. A aba Montagem avisa.
- Bobina com +24 V só no A1: o A2 solto mede 24 V no multímetro (o potencial atravessa a bobina). Falta o retorno.
- **+24 V ligado direto no 0 V**: a fonte desarma e o mostrador escreve CURTO.
- Saída do CLP ou do sensor ligada direto no 0 V: curto na saída, apontado na aba Montagem.
- Sensor com marrom e azul trocados: não funciona, e o simulador avisa.

**Multímetro.** Botão *Multímetro* (em cima do 3D ou na barra do diagrama): clique num borne para a ponta vermelha e em outro para a preta.

![Multímetro medindo a bobina de K1](guia/multimetro.jpg)

- **V⎓**: tensão entre as duas pontas (24, 12 ou 0 V).
- **Ω**: com a fonte **desligada**. Mesmo ponto ou contato fechado: 0,2 Ω e o apito de continuidade. Bobina de relé: 480 Ω. Solenoide: 222 Ω (24 V, 2,6 W). Contato aberto: OL.

## 6. O S7-1200 e o Ladder

![O S7-1200 no módulo de treinamento](guia/3d-clp.jpg)

| Borne | Onde ligar | Para quê |
|---|---|---|
| **L+** e **M** | +24 V e 0 V | alimentação da CPU (acende RUN/STOP) |
| **1M** | 0 V | comum das entradas: com sensores PNP e botões no +24 V, o comum vai no 0 V |
| **%I0.0 a %I0.7** | botão, chave ou fio preto (BK) do sensor | 8 entradas de 24 Vcc |
| **3L+** e **3M** | +24 V e 0 V | alimentação das saídas a transistor |
| **%Q0.0 a %Q0.5** | um borne da carga; o outro borne da carga vai no 0 V | 6 saídas de 24 Vcc |

![Editor Ladder](guia/ladder.jpg)

O editor é o mesmo da Bancada de sensores do HUB, parecido com o do TIA Portal: networks numerados, barra de favoritos, endereço e nome da variável em cima de cada elemento. **O nome da variável vem da ligação**: ligou o S1 em %I0.0, o contato passa a se chamar "S1".

- Cada network: contatos em série (até 8), ramos em paralelo (OU) e **uma** instrução de saída.
- Contatos: normalmente aberto, normalmente fechado e borda de subida (P).
- Saídas: bobina, liga (S), desliga (R), temporizador **TON** (T1 a T4), contador **CTU** (C1 a C4) e zerar contador.
- Endereços: %I0.0–%I0.7, %Q0.0–%Q0.5, memórias %M0.0–%M0.7 e %M1.0–%M1.7. Até 32 networks. Ciclo de 20 ms.
- Em **STOP** ou sem alimentação as saídas desligam. Sem alimentação as memórias, temporizadores e contadores zeram.
- Verde contínuo: conduz. Azul tracejado: não conduz.

Não é o TIA Portal: não tem blocos de função, comparadores, palavras nem download para CPU de verdade.

![Parte elétrica da folha, com o CLP: botoeiras e sensores nas entradas, solenoides e sinaleiros nas saídas](guia/dg-eletrico.jpg)

## 7. O processo: alimentar, carimbar e expulsar

![O processo](guia/3d-processo.jpg)

1. O **magazine** guarda 8 peças. Com o 1A todo recuado, a peça de baixo desce na frente do empurrador (0,15 s).
2. **1A avança** (100 mm) e leva a peça até a estação. O sensor **1B2** liga no fim. A chapa presa no empurrador segura a pilha.
3. **1A recua** (sensor **1B1**).
4. **3A desce** e carimba (precisa chegar a 46 mm dos 50 mm de curso). O 3A não tem sensor: o tempo é dado por temporizador.
5. **3A sobe** pela mola (0,42 s).
6. **2A avança** e empurra a peça para a rampa; ela cai na caixa. Sensor **2B2**. Depois **2A recua** (sensor **2B1**).

Com o programa do gabarito 7, a primeira peça chega na caixa 1,9 s depois da partida e o ciclo leva 2,3 s por peça.

**Batidas** que o simulador registra (aba *Processo*):

| Situação | Mensagem |
|---|---|
| peça chega na estação com o 3A abaixado | A peça chegou na estação com o carimbo 3A abaixado |
| 1A empurra a peça com o 2A avançado | O 1A empurrou a peça contra o cilindro 2A avançado |
| 2A empurra com o 3A abaixado | O 2A empurrou a peça com o carimbo 3A abaixado |
| 1A traz outra peça sem a anterior ter saído | Duas peças na estação (a anterior é derrubada e conta como "Derrubadas") |

**Repor as peças** enche o magazine e limpa a estação. Espere a peça descer (meio segundo) antes de dar a partida: o programa do gabarito não confere se há peça, então um ciclo sem peça roda vazio. **Zerar contadores** zera caixa, carimbadas, derrubadas e batidas.

## 8. Como ligar: diagramas e 3D

![Parte pneumática da folha (botão Pneumática)](guia/dg-pneumatico.jpg)

**Parte pneumática** (simbologia ISO 1219, a mesma do FluidSIM): clique numa via (bolinha) e depois em outra. Linha azul-escura e grossa: com pressão. Azul-clara: sem pressão. As válvulas trocam de quadrado, os êmbolos andam e os sensores acendem. Componente apagado: ainda sem tubo. Cada conexão aceita **um tubo só**; para dividir o ar use outra saída do distribuidor ou uma conexão **T**.

![Parte elétrica da folha: selo com relé (botão Elétrica)](guia/dg-eletrico-selo.jpg)

**Parte elétrica**: as barras de **+24 V** (em cima) e **0 V** são a fonte; clique na barra e depois num borne (ou o contrário). Vermelho: 24 V. Azul: 0 V. Laranja: 12 V. Cinza: sem tensão. Os contatos fecham, as bobinas e lâmpadas acendem. Os cabeçalhos azuis (S1, S2, S3, S0) são clicáveis.

![Ligando os cabos no 3D](guia/ligar-3d.jpg)

**Direto no 3D, puxando o fio**: botões *Ligar tubos no 3D* e *Ligar cabos no 3D*. Aparecem pontos azuis (ar) ou amarelos (bornes):

![Puxando um cabo de um borne ao outro no 3D](guia/fio-3d.jpg)

| Para | Faça |
|---|---|
| Ligar | aperte num ponto, **arraste**: o cabo (ou o tubo) sai do ponto e acompanha o ponteiro, com barriga. Solte em cima do outro ponto, que fica vermelho quando o fio vai prender |
| Ligar com dois cliques | clique num ponto e depois no outro (continua valendo) |
| Desistir | solte no vazio: nada é ligado |
| Dar forma | pegue o cabo ou o tubo pelo meio e puxe |
| Tirar | um clique em cima do cabo ou do tubo |

As duas formas (diagrama e 3D) mexem na mesma montagem.

## 9. Peças por dentro

Botão **Peças por dentro** (ou dois cliques numa peça no 3D): cada componente sozinho, com **Explodir** (as partes se afastam, com os nomes), **Corte** (a peça fatiada ao meio, mostrando os internos) e **Funcionando** (o êmbolo anda, o carretel comuta, os rotores giram).

![Cilindro explodido: cabeçotes, camisa, êmbolo com ímã, haste e sensores](guia/estudio-cilindro.jpg)

![Cilindro em corte](guia/estudio-cilindro-corte.jpg)

![Válvula 5/2 em corte: bobina, núcleo, carretel e vias](guia/estudio-valvula-corte.jpg)

![Válvula 5/2 explodida](guia/estudio-valvula-explodida.jpg)

![Lubrefil em corte](guia/estudio-lubrefil-corte.jpg)

![Compressor de parafuso explodido: 20 partes com nome](guia/estudio-compressor.jpg)

![Compressor em corte: os rotores de 4 lóbulos e 6 canais, o motor, o separador e o quadro de partida](guia/estudio-compressor-corte.jpg)

## 10. Exercícios (missões) e gabaritos

A aba **Missões** confere sozinha cada exercício. A aba **Montagem** tem a resposta pronta de cada um.

| Nº | Missão | O que fazer | Dica |
|---|---|---|---|
| 1 | **Preparar o ar comprimido** | Ligue o compressor, abra a válvula de fechamento do Lubrefil e ajuste o regulador para 6 bar. | Aba Ar comprimido, ou clique no compressor e no Lubrefil no 3D. A rede só pressuriza com a válvula de fechamento aberta. |
| 2 | **Comando direto pneumático** | Com tubos: distribuidor → 1S1 (via 1) e 1S1 (via 2) → 3A. Aperte o botão 1S1: o cilindro de simples ação avança; solte: a mola recua. | Primeiro ponha uma válvula de botão na bancada (aba Biblioteca; a primeira é a 1S1). No diagrama pneumático, clique numa via e depois na outra. Gabarito 1 mostra a resposta. |
| 3 | **Comando eletropneumático direto** | Faça o botão elétrico S1 energizar o solenoide 3M1 (válvula 3V1) e avançar o cilindro 3A, sem CLP. | Ponha uma válvula 3/2 de solenoide na bancada (aba Biblioteca; a primeira é a 3V1). +24 V → S1 (13-14) → 3M1 → 0 V. Não esqueça de ligar a fonte G1. |
| 4 | **Selo com relé** | Um toque em S1 avança o cilindro 1A e ele fica avançado depois de soltar o botão. Um toque em S2 recua. Use o relé K1. | Ponha uma válvula 5/2 de simples solenoide na bancada (a primeira é a 1V1). O contato 13-14 de K1 em paralelo com S1 mantém a bobina. S2 (contato NF 21-22) em série desliga. |
| 5 | **Regular a velocidade** | Com as reguladoras de fluxo, faça o cilindro 1A avançar devagar (mais de 1,5 s) e recuar rápido (menos de 0,6 s). | Ponha duas reguladoras de fluxo na bancada (as duas primeiras são 1V2 e 1V3), entre a válvula e o cilindro. 1V3 (linha da via 2, câmara dianteira) estrangula o ar que SAI no avanço. Feche 1V3 para uns 10 % e deixe 1V2 em 100 %. |
| 6 | **Válvula de memória (biestável)** | Um pulso em 2M1 avança o cilindro 2A e ele fica lá sem nenhum solenoide ligado. Um pulso em 2M2 recua. | Ponha uma válvula 5/2 de duplo solenoide na bancada (a primeira é a 2V1). S1 → 2M1 e S2 → 2M2, cada um com seu retorno no 0 V. A válvula 2V1 guarda a última posição. |
| 7 | **Primeiro programa no CLP** | Alimente o S7-1200, ligue S1 em %I0.0, S2 (NF) em %I0.1 e 1M1 em %Q0.0. Faça o selo no Ladder: S1 avança 1A e S2 recua. | L+ e 3L+ no +24 V; M, 1M e 3M no 0 V. Carregue o programa pronto "Selo" e ponha a CPU em RUN. |
| 8 | **Ciclo único com sensores** | Um toque em S1: o cilindro 1A avança até o sensor 1B2 e volta sozinho até o 1B1, comandado pelo CLP. | Sensor: marrom no +24 V, azul no 0 V e preto na entrada. 1B1 em %I0.2 e 1B2 em %I0.3. |
| 9 | **Processo completo** | Ponha três peças carimbadas na caixa, em ciclo automático, sem nenhuma batida: 1A alimenta, 3A carimba e 2A expulsa. | Antes de dar a partida, na aba Processo: Repor as peças (isso também limpa a estação) e Zerar contadores. O gabarito 7 traz a ligação inteira e o programa em cadeia de passos. |

### Gabarito 1 · Comando direto pneumático (1S1 e 3A)

O botão pneumático 1S1 manda o ar direto para o cilindro de simples ação 3A. Soltou o botão, a mola recua.

**Tubos**

| De | Para |
|---|---|
| saída 1 do distribuidor | via 1 de 1S1 |
| via 2 de 1S1 | via A de 3A |

### Gabarito 2 · Comando eletropneumático direto (S1, 3M1 e 3A)

O botão S1 energiza o solenoide 3M1 da válvula 3/2 e o carimbo 3A desce enquanto o botão estiver apertado.

**Tubos**

| De | Para |
|---|---|
| saída 3 do distribuidor | via 1 de 3V1 |
| via 2 de 3V1 | via A de 3A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne 13 de S1 |
| borne 14 de S1 | borne 1 de 3M1 |
| borne 2 de 3M1 | 0 V da fonte |

### Gabarito 3 · Selo com relé K1 (1V1 e 1A)

S1 liga o relé K1, que se mantém pelo próprio contato 13-14 (selo). S2 (NF) desliga. O contato 23-24 de K1 energiza 1M1 e o sinaleiro H1.

**Tubos**

| De | Para |
|---|---|
| saída 1 do distribuidor | via 1 de 1V1 |
| via 4 de 1V1 | via 1 de 1V2 |
| via 2 de 1V2 | via A de 1A |
| via 2 de 1V1 | via 1 de 1V3 |
| via 2 de 1V3 | via B de 1A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne 21 de S2 |
| borne 22 de S2 | borne 13 de S1 |
| borne 14 de S1 | borne A1 de K1 |
| borne A2 de K1 | 0 V da fonte |
| borne 22 de S2 | borne 13 de K1 |
| borne 14 de K1 | borne A1 de K1 |
| +24 V da fonte | borne 23 de K1 |
| borne 24 de K1 | borne 1 de 1M1 |
| borne 2 de 1M1 | 0 V da fonte |
| borne 24 de K1 | borne X1 de H1 |
| borne X2 de H1 | 0 V da fonte |

### Gabarito 4 · Válvula de memória 2V1 (S1 avança, S2 recua 2A)

Um pulso em 2M1 avança o cilindro 2A e ele fica lá, mesmo sem sinal. Um pulso em 2M2 recua.

**Tubos**

| De | Para |
|---|---|
| saída 2 do distribuidor | via 1 de 2V1 |
| via 4 de 2V1 | via 1 de 2V2 |
| via 2 de 2V2 | via A de 2A |
| via 2 de 2V1 | via 1 de 2V3 |
| via 2 de 2V3 | via B de 2A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne 13 de S1 |
| borne 14 de S1 | borne 1 de 2M1 |
| borne 2 de 2M1 | 0 V da fonte |
| +24 V da fonte | borne 13 de S2 |
| borne 14 de S2 | borne 1 de 2M2 |
| borne 2 de 2M2 | 0 V da fonte |

### Gabarito 5 · CLP: selo no Ladder (S1, S2 e 1M1)

As botoeiras entram no S7-1200 e o selo é feito no programa. I0.0 = S1, I0.1 = S2 (NF), Q0.0 = 1M1, Q0.4 = H1.

**Tubos**

| De | Para |
|---|---|
| saída 1 do distribuidor | via 1 de 1V1 |
| via 4 de 1V1 | via 1 de 1V2 |
| via 2 de 1V2 | via A de 1A |
| via 2 de 1V1 | via 1 de 1V3 |
| via 2 de 1V3 | via B de 1A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne L+ do CLP |
| 0 V da fonte | borne M do CLP |
| 0 V da fonte | borne 1M do CLP |
| +24 V da fonte | borne 3L+ do CLP |
| 0 V da fonte | borne 3M do CLP |
| +24 V da fonte | borne 13 de S1 |
| borne 14 de S1 | entrada %I0.0 do CLP |
| +24 V da fonte | borne 21 de S2 |
| borne 22 de S2 | entrada %I0.1 do CLP |
| saída %Q0.0 do CLP | borne 1 de 1M1 |
| borne 2 de 1M1 | 0 V da fonte |
| saída %Q0.4 do CLP | borne X1 de H1 |
| borne X2 de H1 | 0 V da fonte |

**Programa Ladder**

| Network | O que faz | Condição (contatos em série) | Saída |
|---|---|---|---|
| 1 | Selo: S1 liga, S2 (NF) desliga, %Q0.0 se mantém. 1M1 avança o cilindro 1A | ( %I0.0 OU %Q0.0 ) E %I0.1 | bobina %Q0.0 |
| 2 | Sinaleiro verde H1: cilindro comandado | %Q0.0 | bobina %Q0.4 |

### Gabarito 6 · CLP: ciclo único com sensores (1A)

Um toque em S1 e o cilindro 1A avança até o sensor 1B2 e volta sozinho até o 1B1.

**Tubos**

| De | Para |
|---|---|
| saída 1 do distribuidor | via 1 de 1V1 |
| via 4 de 1V1 | via 1 de 1V2 |
| via 2 de 1V2 | via A de 1A |
| via 2 de 1V1 | via 1 de 1V3 |
| via 2 de 1V3 | via B de 1A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne L+ do CLP |
| 0 V da fonte | borne M do CLP |
| 0 V da fonte | borne 1M do CLP |
| +24 V da fonte | borne 3L+ do CLP |
| 0 V da fonte | borne 3M do CLP |
| +24 V da fonte | borne 13 de S1 |
| borne 14 de S1 | entrada %I0.0 do CLP |
| +24 V da fonte | borne 21 de S2 |
| borne 22 de S2 | entrada %I0.1 do CLP |
| +24 V da fonte | borne BN de 1B1 |
| 0 V da fonte | borne BU de 1B1 |
| borne BK de 1B1 | entrada %I0.2 do CLP |
| +24 V da fonte | borne BN de 1B2 |
| 0 V da fonte | borne BU de 1B2 |
| borne BK de 1B2 | entrada %I0.3 do CLP |
| saída %Q0.0 do CLP | borne 1 de 1M1 |
| borne 2 de 1M1 | 0 V da fonte |
| saída %Q0.4 do CLP | borne X1 de H1 |
| borne X2 de H1 | 0 V da fonte |

**Programa Ladder**

| Network | O que faz | Condição (contatos em série) | Saída |
|---|---|---|---|
| 1 | Partida: S1 com o cilindro recuado (1B1) liga a memória de avanço | %I0.0 E %I0.2 | liga (S) %M0.0 |
| 2 | Fim de curso avançado (1B2): apaga a memória e o cilindro volta sozinho | %I0.3 | desliga (R) %M0.0 |
| 3 | S2 (NF aberto) também cancela o avanço | NÃO %I0.1 | desliga (R) %M0.0 |
| 4 | 1M1: avança o cilindro 1A enquanto a memória estiver ligada | %M0.0 | bobina %Q0.0 |
| 5 | Sinaleiro verde H1: ciclo em andamento | %M0.0 | bobina %Q0.4 |

### Gabarito 7 · CLP: processo completo (alimentar, carimbar, expulsar)

Os três cilindros em sequência: 1A empurra a peça do magazine, 3A carimba e 2A expulsa para a rampa. S1 liga o ciclo contínuo, S2 para no fim do ciclo.

**Tubos**

| De | Para |
|---|---|
| saída 1 do distribuidor | via 1 de 1V1 |
| via 4 de 1V1 | via 1 de 1V2 |
| via 2 de 1V2 | via A de 1A |
| via 2 de 1V1 | via 1 de 1V3 |
| via 2 de 1V3 | via B de 1A |
| saída 2 do distribuidor | via 1 de 2V1 |
| via 4 de 2V1 | via 1 de 2V2 |
| via 2 de 2V2 | via A de 2A |
| via 2 de 2V1 | via 1 de 2V3 |
| via 2 de 2V3 | via B de 2A |
| saída 3 do distribuidor | via 1 de 3V1 |
| via 2 de 3V1 | via A de 3A |

**Cabos**

| De | Para |
|---|---|
| +24 V da fonte | borne L+ do CLP |
| 0 V da fonte | borne M do CLP |
| 0 V da fonte | borne 1M do CLP |
| +24 V da fonte | borne 3L+ do CLP |
| 0 V da fonte | borne 3M do CLP |
| +24 V da fonte | borne 13 de S1 |
| borne 14 de S1 | entrada %I0.0 do CLP |
| +24 V da fonte | borne 21 de S2 |
| borne 22 de S2 | entrada %I0.1 do CLP |
| +24 V da fonte | borne BN de 1B1 |
| 0 V da fonte | borne BU de 1B1 |
| borne BK de 1B1 | entrada %I0.2 do CLP |
| +24 V da fonte | borne BN de 1B2 |
| 0 V da fonte | borne BU de 1B2 |
| borne BK de 1B2 | entrada %I0.3 do CLP |
| +24 V da fonte | borne BN de 2B1 |
| 0 V da fonte | borne BU de 2B1 |
| borne BK de 2B1 | entrada %I0.4 do CLP |
| +24 V da fonte | borne BN de 2B2 |
| 0 V da fonte | borne BU de 2B2 |
| borne BK de 2B2 | entrada %I0.5 do CLP |
| +24 V da fonte | borne 13 de S3 |
| borne 14 de S3 | entrada %I0.6 do CLP |
| +24 V da fonte | borne 11 de S0 |
| borne 12 de S0 | entrada %I0.7 do CLP |
| saída %Q0.0 do CLP | borne 1 de 1M1 |
| borne 2 de 1M1 | 0 V da fonte |
| saída %Q0.1 do CLP | borne 1 de 2M1 |
| borne 2 de 2M1 | 0 V da fonte |
| saída %Q0.2 do CLP | borne 1 de 2M2 |
| borne 2 de 2M2 | 0 V da fonte |
| saída %Q0.3 do CLP | borne 1 de 3M1 |
| borne 2 de 3M1 | 0 V da fonte |
| saída %Q0.4 do CLP | borne X1 de H1 |
| borne X2 de H1 | 0 V da fonte |
| saída %Q0.5 do CLP | borne X1 de H2 |
| borne X2 de H2 | 0 V da fonte |

**Programa Ladder**

| Network | O que faz | Condição (contatos em série) | Saída |
|---|---|---|---|
| 1 | Ciclo ligado: S1 liga, S2 (NF) e a emergência S0 (NF) desligam | ( %I0.0 OU %M0.0 ) E %I0.1 E %I0.7 | bobina %M0.0 |
| 2 | Nenhum passo ativo | NÃO %M1.0 E NÃO %M1.1 E NÃO %M1.2 E NÃO %M1.3 E NÃO %M1.4 E NÃO %M1.5 | bobina %M0.1 |
| 3 | Passo 1: 1A e 2A recuados (1B1, 2B1) e nenhum passo ativo -> avançar 1A | %M0.0 E %I0.2 E %I0.4 E %M0.1 | liga (S) %M1.0 |
| 4 | Passo 2: 1A chegou na frente (1B2) -> recuar 1A | %M1.0 E %I0.3 | liga (S) %M1.1 |
| 5 | O passo 2 desliga o passo 1 | %M1.1 | desliga (R) %M1.0 |
| 6 | Passo 3: 1A recuou (1B1) -> descer o carimbo 3A | %M1.1 E %I0.2 | liga (S) %M1.2 |
| 7 | O passo 3 desliga o passo 2 | %M1.2 | desliga (R) %M1.1 |
| 8 | Tempo de carimbo: 3A não tem sensor, quem marca é o temporizador | %M1.2 | TON T1, PT = 1,0 s |
| 9 | Passo 4: fim do tempo -> subir o carimbo e esperar | T1 | liga (S) %M1.3 |
| 10 | O passo 4 desliga o passo 3 | %M1.3 | desliga (R) %M1.2 |
| 11 | Tempo para o carimbo subir (retorno por mola) | %M1.3 | TON T2, PT = 0,6 s |
| 12 | Passo 5: carimbo em cima -> avançar 2A (expulsar a peça) | T2 | liga (S) %M1.4 |
| 13 | O passo 5 desliga o passo 4 | %M1.4 | desliga (R) %M1.3 |
| 14 | Passo 6: 2A chegou na frente (2B2) -> recuar 2A | %M1.4 E %I0.5 | liga (S) %M1.5 |
| 15 | O passo 6 desliga o passo 5 | %M1.5 | desliga (R) %M1.4 |
| 16 | Fim: 2A recuou (2B1) -> desliga o passo 6 e o ciclo recomeça | %M1.5 E %I0.4 | desliga (R) %M1.5 |
| 17 | 1M1: avança 1A (válvula 1V1, retorno por mola) | %M1.0 | bobina %Q0.0 |
| 18 | 3M1: desce o carimbo 3A | %M1.2 | bobina %Q0.3 |
| 19 | 2M1: avança 2A (válvula 2V1, memória) | %M1.4 | bobina %Q0.1 |
| 20 | 2M2: recua 2A | %M1.5 | bobina %Q0.2 |
| 21 | Sinaleiro verde H1: ciclo ligado | %M0.0 | bobina %Q0.4 |
| 22 | Sinaleiro vermelho H2: emergência acionada | NÃO %I0.7 | bobina %Q0.5 |


O programa do gabarito 7 é uma **cadeia de passos**: cada passo é uma memória (%M1.0 a %M1.5). O passo seguinte é ligado (S) pela condição de avanço e desliga (R) o anterior. As saídas são bobinas comandadas pelos passos. É a forma mais simples de escrever uma sequência em Ladder básico sem se perder.

## 11. O que a aba Montagem avisa

![A aba Montagem apontando dois erros](guia/aba-montagem.jpg)

| Aviso | Causa | O que fazer |
|---|---|---|
| A fonte G1 está desligada | chave verde da fonte | ligar a fonte |
| CLP sem alimentação | L+ ou M sem cabo | L+ no +24 V e M no 0 V |
| As entradas do CLP estão sem o comum | 1M solto | 1M no 0 V |
| As saídas do CLP estão sem alimentação | 3L+ ou 3M soltos | 3L+ no +24 V e 3M no 0 V |
| A CPU está em STOP | botão RUN/STOP do editor | pôr em RUN |
| ... está ligado só num borne | carga sem retorno | fechar o circuito até o 0 V |
| ... está em série com outra carga | duas cargas no mesmo caminho | cada carga com o seu retorno |
| ... energizado, mas a válvula não comuta | menos de 2,5 bar (1V1) ou 1,5 bar (2V1) na via 1 | abrir o ar, subir o regulador, ligar a via 1 |
| Ar escapando pela via ... | via de trabalho sem tubo, ou conexão T com ponta aberta | ligar o tubo ou fechar o ar |
| A válvula de fechamento do Lubrefil está fechada | bancada sem ar | abrir |
| O reservatório está abaixo do ajuste | compressor desligado ou consumo alto | ligar o compressor |
| Curto-circuito | +24 V direto no 0 V | desfazer a ligação |
| Batida no processo | sequência errada | ver o item 7 |

## 12. O que é fiel e o que foi simplificado

- **Vem de catálogo**: dados do compressor R5.5i (potência, vazão, dimensões), valor C, pressões mínimas, tempos de comutação e potência do solenoide da VUVS-L20, forças do cilindro DSNU-20.
- **Calculado**: a rede de ar é resolvida a cada 2 ms com nós e condutâncias (vazão proporcional à diferença de pressão, ar isotérmico). Os êmbolos andam pela força das duas câmaras, com atrito e mola. Não há escoamento sônico nem aquecimento do ar.
- **Dimensões**: os cilindros seguem a ISO 6432 nas medidas principais (Ø20, haste Ø8, rosca M22×1,5); as demais cotas foram proporcionadas e não foram conferidas contra a tabela de dimensões do catálogo.
- **Não está simulado**: amortecimento regulável de fim de curso, vazamentos internos, queda de tensão nos cabos, consumo de corrente, sobrecarga da fonte, diodo de supressão dos solenoides, comunicação PROFINET do S7-1200.
- **Compressor**: o arranjo geral (unidade em cima do motor, separador integrado, mangueiras de malha de aço, resfriador combinado, separador ciclônico, controlador Xe-70M) vem do catálogo da série R 4–11 kW. A posição exata de cada peça dentro do gabinete, as cores e o desenho dos painéis são uma leitura desse catálogo, não uma cópia do desenho de fábrica. A tela e as teclas do controlador são representativas; não reproduzem os menus do aparelho real.
- **Componentes a mais**: usam o mesmo modelo físico e os mesmos dados das peças do kit. O cilindro avulso não empurra carga nenhuma. O bloco distribuidor a mais é desenhado com o mesmo corpo do bloco principal.
- **Folha do diagrama**: os símbolos elétricos se arrastam em grupos (os contatos de um mesmo componente andam juntos) e as barras de alimentação são fixas. Tubos e cabos não desviam dos símbolos, e os símbolos podem ficar um em cima do outro: quem arruma é você. Um símbolo elétrico novo nasce na parte elétrica quando é adicionado com um clique; arrastando o cartão, nasce onde for solto.
- **Trajeto-tempo**: guarda cerca de um minuto; não exporta arquivo.
- **Tubos e cabos**: cada um tem dois pontos de ajuste. Eles não desviam sozinhos das peças: se um tubo passar por dentro de uma válvula, puxe a bolinha para tirar.
- **Não foi testado** com TIA Portal nem com CLP de verdade: o CLP é virtual, por projeto.

## 13. Abrir, guardar e restaurar

- **Pelo HUB**: cartão *Bancada didática de eletropneumática*, botão Iniciar. A tela abre na porta 3420. Não usa rede industrial nem IP. A realidade virtual no celular (item 15) usa mais uma porta, a 8420.
- **Sem o HUB**: dois cliques em `INICIAR_SIMULADOR.bat` ou direto em `bancada-eletropneumatica.html`. É um arquivo só, funciona sem internet e sem instalar nada. Aberto assim, tudo funciona menos a realidade virtual: para ela, fora do HUB, use o `INICIAR_COM_REALIDADE_VIRTUAL.bat`.
- **O que fica guardado** (no navegador): os componentes que estão na bancada (os do kit e os a mais), o lugar de cada símbolo no diagrama, o lugar e o tamanho da janela solta, o lugar de cada um, a forma dos tubos e dos cabos, tubos, cabos, programa Ladder, ajustes do regulador, das reguladoras, do KT1 e do pressostato, e as missões cumpridas. Ao reabrir, a fonte volta desligada e o ar fechado, como ao chegar numa bancada.
- **Restaurar original** (botão do cartão no HUB): apaga tudo isso e volta à bancada limpa de fábrica.
- **Contator WEG**: as medidas, a numeração dos terminais e o consumo da bobina são os do catálogo; a aparência (cores e detalhes da carcaça) foi modelada a partir dessas medidas e não foi conferida contra a peça real. Há um modelo só (CWB9-11-30C03 com BFB-22); outros blocos (BFB-11, BFB-40, laterais BLB) não estão na paleta.
- **Cabos e tubos no 3D**: cada um tem dois pontos de forma, que você move puxando o cabo. Não é uma corda com física e presilhas como na bancada do CFW500: o cabo não cai sozinho nem se enrola, fica na forma que você deu.
- **Tela touch**: arrastar as peças e puxar as bolinhas funciona com o dedo (não foi testado em tablet de verdade); os botões de segurar (S1, S2, 1S1, acionamento manual) funcionam com o dedo; nos diagramas os pontos de ligação ficam maiores.

## 14. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| O cilindro não se mexe | bancada sem ar | compressor ligado, válvula de fechamento aberta, regulador acima de 2,5 bar |
| Solenoide com LED aceso e cilindro parado | válvula sem pressão na via 1 | ligar a via 1 no distribuidor |
| O cilindro avança sozinho ao abrir o ar | tubos das vias 2 e 4 trocados | via 4 na câmara traseira (A), via 2 na dianteira (B) |
| O cilindro anda aos trancos ou muito devagar | reguladora quase fechada | abrir a reguladora |
| Entrada do CLP não acende | falta o 1M no 0 V, ou sensor sem alimentação | conferir 1M, BN e BU |
| Saída do CLP acende no LED mas o solenoide não liga | falta 3L+ e 3M, ou o retorno do solenoide | conferir os quatro cabos |
| S2 "não funciona" no programa | S2 é NF: a entrada fica em 1 com o botão solto | usar contato normalmente aberto para o S2 no Ladder |
| O 3D está lento | computador sem placa de vídeo | *Imagem*: leve; ou aumentar o painel de baixo e trabalhar no diagrama |
| Não consigo ligar um tubo: "não está na bancada" | a peça não está na placa | aba *Biblioteca*: arraste a peça para a bancada |
| A peça não sai do lugar quando arrasto | *Arrumar a bancada* desligado, ou a peça bateria em outra | ligar *Arrumar a bancada*; afastar a vizinha primeiro |
| "Não achei lugar livre" ao pôr uma peça | placa ou quadro cheio | excluir o que não está em uso ou aproximar as peças |
| Perdi a montagem | navegador diferente ou dados apagados | a montagem fica guardada por navegador; use os gabaritos para refazer |

## 15. Realidade virtual no celular

O botão **Realidade virtual**, na barra de botões do 3D, põe a pessoa dentro do laboratório: o celular, encaixado num óculos tipo VR Box, mostra a mesma bancada da tela do PC, ao vivo. Ela olha em volta, troca de lugar, anda e **aciona as botoeiras e as válvulas pelo olhar**. A turma acompanha pelo projetor (o espelho do óculos).

![O laboratório visto de dentro: a bancada, o reservatório e o compressor](guia/vr-sala.jpg)

### O que precisa

- um celular (Android ou iPhone) no **mesmo Wi-Fi** do computador;
- um óculos de encaixar o celular (VR Box, Cardboard e parecidos). Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador;
- o simulador **iniciado pelo HUB**. Fora do HUB, use o `INICIAR_COM_REALIDADE_VIRTUAL.bat` (precisa do Node.js, que o `INSTALAR.bat` instala). Aberto pelo `INICIAR_SIMULADOR.bat` ou com dois cliques no `.html`, o simulador funciona inteiro, menos a realidade virtual;
- a **tela do simulador aberta e à vista no PC**. A simulação roda nessa tela, e é ela que conta ao celular o que está acontecendo. Se a janela for minimizada ou ficar em outra aba, a bancada congela no óculos;
- as portas **3420** e **8420** liberadas no firewall do Windows (o `INSTALAR.bat` pergunta).

### Como entrar

1. Na tela do simulador, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: *Pelo olhar* (sem nada na mão) ou *pelo teclado ou mouse deste PC*. A escolha vai dentro do QR Code.
3. Em **O que o óculos pode fazer**, deixe a caixa marcada para a pessoa poder acionar. Desmarcada, o óculos só observa.
4. Aponte a câmera do celular para o **QR Code** e abra o endereço.
5. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por celular.
6. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos. No iPhone, permita **Movimento e orientação** quando ele perguntar.

![A janela do botão Realidade virtual, com o QR Code e as duas escolhas](guia/vr-janela.jpg)

![A tela de preparo do celular](guia/vr-preparo.jpg)

![Dentro do óculos: uma imagem para cada olho](guia/vr-olhos.jpg)

### O menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu. Fique olhando um botão por 1 segundo para escolher. Levantou a cabeça, o menu some.

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações (ar, 24 V, CLP, cilindros, entradas e saídas, peças). Ele fica à esquerda: vire um pouco a cabeça para ler. Começa oculto |
| Andar / Parar | anda na direção em que você olha, até escolher Parar. A pessoa não atravessa a bancada nem o compressor |
| Recentrar | volta a pôr a bancada à sua frente |
| Etiquetas | mostra ou oculta os avisos em cima do compressor, do Lubrefil, do CLP e da estação |
| Pressão | pinta ou não os tubos pela pressão (com ar, azul-escuro), como a opção *Pressão nos tubos* da tela do PC |

![O menu do olhar, aos pés](guia/vr-menu.jpg)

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

### Acionar pelo olhar

1. Vá a um ponto perto do que quer acionar (*Quadro elétrico* para as botoeiras, *Placa pneumática* para as válvulas) ou ande até lá. Funciona até 1,9 m da peça.
2. **Olhe para a peça.** Aparecem em cima dela os **botões do olhar**, um para cada acionamento, na mesma ordem em que estão na peça.
3. **Olhe para um deles e fique olhando.** A barra verde enche em 0,9 s e o acionamento acontece. Na tela do PC aparece um aviso de quem mexeu.

Os botões de verdade ficam muito juntos para mirar com a cabeça (as colunas do módulo de botoeiras têm 75 mm). Por isso os botões do olhar aparecem maiores e afastados um do outro. Olhar direto para a peça não aciona nada.

| Na bancada | Botão do olhar | O que acontece |
|---|---|---|
| Botão pulsador (S1, S2, 1S1…) | *S1: apertar* | fica **apertado enquanto você olha**; tirou o olhar, solta. O toque mais curto dura 0,4 s, para o CLP e o selo enxergarem |
| Chave 0–1 (S3) | *S3: girar para 1* | troca de posição e **fica**; olhar de novo volta para 0 |
| Emergência (S0) | *S0: EMERGÊNCIA* | aciona em **0,5 s** (tem de ser rápido) e fica travada; *S0: soltar* destrava em 0,9 s |
| Acionamento manual de válvula solenoide | *1V1: manual* | aciona **enquanto você olha** (a válvula precisa de ar na via 1). A válvula de dois solenoides mostra dois botões: *manual 14* e *manual 12* |

**O óculos não faz mais do que isso.** Pôr e tirar peças, ligar tubos e cabos, ligar a fonte, o compressor e o ar, ajustar regulador e reguladoras e programar o Ladder continuam só na tela do PC. E a caixa **O que o óculos pode fazer**, na janela do QR Code, desliga tudo na hora: os botões do olhar somem e o óculos volta a só observar.

Se o celular perder o Wi-Fi com um botão apertado, o simulador solta o botão sozinho em 1 segundo.

![Olhando para o módulo de botoeiras: os botões do olhar S0 a S3](guia/vr-botoes.jpg)

![O S1 apertado pelo olhar](guia/vr-apertado.jpg)

![O acionamento manual da válvula 1V1](guia/vr-valvula.jpg)

### Pontos de observação

| Nº | Ponto | O que se vê | Altura dos olhos |
|---|---|---|---|
| 1 | De frente para a bancada | a bancada inteira, com o compressor e o reservatório à esquerda; é onde a pessoa nasce | em pé |
| 2 | Quadro elétrico: botoeiras e CLP | a fonte, o S7-1200, as botoeiras, os relés e a sinalização; daqui se acionam as botoeiras | 1,50 m (inclinado sobre a bancada) |
| 3 | Placa pneumática: válvulas | as válvulas, as reguladoras e os tubos, de cima; daqui se usa o acionamento manual das válvulas | 1,42 m (inclinado sobre a bancada) |
| 4 | Estação de processo | o magazine, o carimbo, a rampa e a caixa de peças prontas | 1,35 m (inclinado sobre a bancada) |
| 5 | Lubrefil e entrada de ar | o filtro regulador, o manômetro da rede e o bloco distribuidor | 1,40 m (inclinado sobre a bancada) |
| 6 | Compressor e reservatório | o compressor de parafuso, o painel dele e o reservatório | em pé |
| 7 | Do fundo do laboratório | o laboratório inteiro, de longe | em pé |

Nos pontos junto da bancada a pessoa fica um pouco inclinada sobre a mesa, como quem trabalha ali. A altura dos olhos em pé se ajusta na tela de preparo do celular.

### O espelho do óculos

Com alguém de óculos, aparece na barra o botão **Ver o que o óculos vê**. A tela do PC passa a mostrar o 3D da cabeça dessa pessoa, ao vivo, para a turma acompanhar no projetor. A faixa *Espelho do óculos* diz em que ponto ela está e o que está apertando. **Sair do espelho** (ou qualquer botão de vista) devolve a câmera de antes. Com dois óculos ou mais, a faixa deixa escolher qual mostrar.

![O espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas na realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar a porta 8420 no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| A tela de preparo fica em "Esperando a tela do simulador" | abrir o simulador no computador (pelo HUB ou pelo `INICIAR_COM_REALIDADE_VIRTUAL.bat`) e deixar a tela dele à vista |
| A bancada congela no óculos | a tela do simulador foi minimizada ou ficou em outra aba do navegador. Deixe-a à vista no PC |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Usar o QR Code. No iPhone, permitir "Movimento e orientação" quando perguntar |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| Os botões do olhar não aparecem | chegar mais perto da peça (até 1,9 m) e olhar para ela; conferir a caixa *O que o óculos pode fazer* na janela do QR Code |
| A janela diz que a realidade virtual não iniciou | a porta 8420 está em uso por outro programa; a janela mostra o motivo |
| "Outra janela deste simulador já está mostrando a bancada" | o simulador está aberto em duas janelas do navegador. Feche uma |

### O que é aproximação na realidade virtual

- não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela do celular (há ajuste manual);
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- o óculos mostra a bancada com o atraso da rede. A tela do PC publica o estado 20 vezes por segundo e o desenho é mais rápido que isso: movimento muito rápido pode parecer menos liso no óculos do que na tela. O atraso não foi medido numa rede Wi-Fi de verdade;
- no óculos a imagem é mais simples que na tela do PC: sem a sombra de contato, e com sombras menores. Com *Imagem leve* (celular mais fraco), sem sombras;
- os nomes em cima de cada peça (os da tela do PC) não aparecem no óculos; no lugar deles há quatro etiquetas e o painel;
- a sala (teto, paredes e porta) existe só para quem olha de dentro. Nas vistas normais da tela do PC ela não aparece;
- nos pontos junto da bancada a pessoa aparece inclinada sobre a mesa; o corpo dela não é desenhado;
- os tempos do olhar (0,9 s para acionar, 0,5 s para a emergência, 1,1 s no menu) saíram de teste automático, não de gente usando.

**Não foi testado** com celular, óculos e controle de verdade, nem em iPhone, nem no Windows (o `INICIAR_COM_REALIDADE_VIRTUAL.bat`, o `INSTALAR.bat` e a regra do firewall para a porta 8420), nem dentro do HUB, nem numa rede Wi-Fi real. Passou nos testes automáticos com um celular emulado.
