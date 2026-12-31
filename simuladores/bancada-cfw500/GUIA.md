# Bancada didática WEG CFW500

Bancada didática em 3D para **ligar, parametrizar e operar o inversor WEG CFW500** como na prática: você arrasta os componentes, passa os fios de borne a borne, mede com o multímetro e opera pela HMI do inversor. Não tem CLP nem rede.

![A bancada com o motor girando pelo potenciômetro](guia/tela-geral.png)

## 1. Para quem é

Para quem vai aprender ou ensinar a instalação do inversor: força, comando por entradas digitais, entrada analógica, multispeed, saídas digitais e diagnóstico. O simulador não pede nome nem cadastro: abre e está pronto para treinar. Cada aluno trabalha na sua própria bancada (sessões independentes, seção 3).

| Equipamento simulado | Dado |
|---|---|
| Inversor | WEG CFW500 de 4,3 A, mecânica A: CFW500A04P3B2 (200-240 V) na rede de 220 V ou CFW500A04P3T4 (380-480 V) na rede de 380 V |
| Plug-in | CFW500-IOS: 4 DIs, 1 AI, 1 AO, 1 relé, 1 transistor, RS-485 |
| Firmware de referência | V3.9X (Manual de Programação 10006739493/09) |
| Motor | WEG W22 IR3 Premium, 0,75 kW (1 cv), 4 polos, ligado em triângulo 220 V, 2,98 A, 1725 rpm, cos φ 0,80, rendimento 82,6 % |
| Rede da bancada | Trifásica 60 Hz, à escolha: 220 V entre fases (127 V fase-neutro) ou 380 V (220 V fase-neutro) |

## 2. A tela

| Como fazer | Ação |
|---|---|
| Passar um fio | Clique num borne e depois no outro, ou arraste de um borne ao outro. Esc cancela. |
| Tirar um fio | Clique no fio e no botão **Remover fio** (ou tecla Delete). Duplo clique ou botão direito no fio também tira. |
| Arrumar um fio | O cabo é maleável: pende entre os plugues, deita na mesa e contorna o inversor e o motor. Arraste qualquer ponto do fio para puxar; ao soltar, o ponto fica preso numa presilha. Arraste a presilha para mudar; duplo clique ou botão direito nela solta o cabo. |
| Trocar a cor de um fio | Clique no fio: aparece uma barra com as cores; clique na cor. A cor dos próximos fios fica nas bolinhas do canto de cima da bancada ("auto" escolhe pela função do borne). |
| Acrescentar ou tirar componentes | Botão **+ Componente**, no canto de cima da bancada. Para tirar: clique no componente e em **Remover** (ou tecla Delete). |
| Mover um componente | Arraste pela placa; os cabos ligados acompanham. O motor e o multímetro andam sobre a mesa. |
| Acionar | Clique na chave geral, na alavanca do disjuntor, nas chaves seletoras e no cogumelo. Segure os botões pulsadores e as teclas do inversor. Arraste o botão do potenciômetro (ou use a roda do mouse sobre ele). |
| Limpar a cena para projetar ou gravar | Botão **Exibir**, no topo: oculta e reexibe os botões e as janelas que ficam sobre a bancada. Cada grupo tem também um **×**. A tecla **P** oculta tudo e, apertada de novo, traz tudo de volta. |
| Entrar na bancada de óculos | Botão **Realidade virtual**, embaixo, junto dos botões de vista (seção 15). |
| Multímetro | Clique no seletor para trocar a função. Arraste cada ponta até o borne, ou toque na ponta e depois no borne. |
| Osciloscópio | Arraste as ponteiras até os bornes: amarelas = CH1, azuis = CH2; a de corpo colorido é o + e a preta com anel é o −. Os botões e as teclas do osciloscópio em 3D funcionam (os mesmos ajustes estão na aba Medições). Clicar na tela do osciloscópio abre essa aba. |
| Câmera | Arraste o fundo para girar; botão direito ou dois dedos para deslocar; roda do mouse ou pinça para aproximar. Os botões embaixo levam a cada parte. |
| Corrente de partida | Botão **Corrente de partida**, no topo: janela com o gráfico da corrente de linha em cada partida. Compara a partida direta com a partida pelo inversor. O **×** fecha; dá para arrastar pelo título. |
| Campo girante | Botão **Campo girante**, no topo: tela à parte com o motor em corte, o escorregamento e o memorial de cálculo. **Voltar à bancada** ou Esc fecha. |
| Motor por dentro | Clique no motor (ou botão **Motor por dentro**, no topo): ele abre no ar, com vista explodida, corte e as peças girando na rotação do inversor. |
| Explicação de um componente | Botão direito nele (em tela de toque, um toque rápido). |
| Ver a bancada em tela cheia | Botão **«** no canto da barra de abas oculta o painel lateral; o botão **» Painel**, no canto da bancada, traz de volta. Clicar no display do inversor em 3D também reabre o painel na aba Inversor. |

![Fio puxado e preso por uma presilha](guia/fio-maleavel.png)

As cinco abas da lateral:

| Aba | Para que serve |
|---|---|
| Missões | A trilha de exercícios. O simulador confere sozinho e marca ✓. Cada atividade mostra a lista dos seus parâmetros (valor atual → ajuste) e tem dois botões: **Montar automático** (faz a ligação) e **Parametrizar automático** (carrega o padrão de fábrica, a placa do motor e os parâmetros da atividade). |
| Inversor | A HMI em tamanho grande, o estado (P0006), a explicação da falha, do alarme ou do CONF e as leituras principais. |
| Parâmetros | A lista completa com busca e filtro por grupo. Clique no valor para alterar. |
| Medições | O multímetro e o osciloscópio em tamanho grande e o que o inversor enxerga em cada entrada e saída. |
| Bancada | Rede 220 ou 380 V, fechamento do motor, cor do fio, montagens prontas, componentes, freio de carga, volante de inércia, chave S1.1 do plug-in e o registro de acontecimentos. |
| Etiqueta do motor (M1 · rpm · A) | Clique nela para ocultar; para mostrar de novo, aba **Bancada** › Etiqueta do motor. A escolha fica guardada no navegador. |

![Aba Inversor](guia/aba-inversor.png) ![Aba Medições](guia/aba-medicoes.png)

## 3. Sessões independentes

Cada aba do navegador é uma **sessão**: uma bancada completa e separada, com os seus componentes, fios, parâmetros do inversor e missões. Vários alunos usam ao mesmo tempo sem um mexer na bancada do outro.

| Situação | O que acontece |
|---|---|
| Cada aluno no seu PC, abrindo a bancada do PC do instrutor pela rede | Cada navegador tem a sua sessão. O servidor só entrega a tela: não há limite de alunos nem bancada compartilhada |
| Dois alunos no mesmo PC | Uma aba para cada um: a segunda aba recebe outra sessão, em branco |
| Recarregar a página (F5) | A aba continua na mesma sessão, com tudo o que estava montado. A chave geral volta desligada |
| Fechar e abrir de novo | A aba nova continua a última bancada que não estiver aberta em outra aba |
| Aba duplicada, ou pedir uma sessão que já está aberta | A aba recebe uma sessão nova e avisa: uma bancada nunca fica dividida entre duas abas |

O código da sessão (quatro letras e números, por exemplo `C3BD`) aparece no topo da tela. Clicando nele abre a lista das sessões guardadas neste navegador, com os botões **Abrir aqui**, **Apagar** e **Nova sessão em branco nesta aba**. Para abrir direto numa sessão, use o endereço com `?sessao=C3BD`.

![Janela de sessões](guia/sessoes.png)

As sessões ficam guardadas no navegador de cada um (não no servidor). O simulador mantém as 12 mais recentes e apaga as que ficaram mais de 60 dias sem uso. O botão **Restaurar original** do HUB apaga as sessões do navegador em que for usado.

## 4. Os componentes da bancada

![Módulos de comando](guia/comando.png)

| Tag | Componente | Bornes |
|---|---|---|
| X1 | Alimentação trifásica 220 V | L1, L2, L3, N, PE |
| Q1 | Disjuntor tripolar | 1, 3, 5, 2, 4, 6 |
| A1 | Inversor CFW500 + plug-in CFW500-IOS | R/L1, S/L2, T/L3, PE, U, V, W, PE, 1 DI1, 3 DI2, 5 DI3, 7 DI4, 9 +24V, 11 DO1-RL-C, 13 DO1-RL-NA, 15 DO1-RL-NF, 2 AO1, 4 GND, 6 AI1, 8 +10V, 10 DO2-TR, 12 RS485-A, 14 RS485-B, 16 GND |
| RP1 | Potenciômetro 5 kΩ | 1, 2, 3 |
| G1 | Gerador de sinal 0-10 V / 4-20 mA | +, − |
| H1 | Sinaleiro 24 Vcc verde | X1, X2 |
| H2 | Sinaleiro 24 Vcc vermelho | X1, X2 |
| H3 | Sinaleiro 24 Vcc amarelo | X1, X2 |
| S1 | Botão pulsador verde | 13, 14, 21, 22 |
| S2 | Botão pulsador vermelho | 13, 14, 21, 22 |
| S3 | Botão pulsador preto | 13, 14, 21, 22 |
| S0 | Botão de emergência | 23, 24, 11, 12 |
| K1 | Chave seletora 2 posições | 13, 14, 21, 22 |
| K2 | Chave seletora 2 posições | 13, 14, 21, 22 |
| K3 | Chave seletora 2 posições | 13, 14, 21, 22 |
| K4 | Chave seletora 2 posições | 13, 14, 21, 22 |
| M1 | Motor trifásico 1 cv, 6 pontas (220 V Δ / 380 V Y) | U1, V1, W1, W2, U2, V2, PE |
| P1 | Multímetro digital | pontas VΩ e COM |
| P2 | Osciloscópio 2 canais com ponteiras diferenciais | pontas VΩ e COM |

Botões e chaves têm sempre um contato **NA** (azul) e um **NF** (vermelho).

### Acrescentar e tirar componentes

O botão **+ Componente**, no canto de cima da bancada, abre a lista do que dá para acrescentar, separada por função (comando, acionamento e alimentação, sinalização, sinais para a AI1). Cada item tem a miniatura do componente (feita a partir do mesmo modelo 3D da bancada), para que serve, como ligar e quantos já estão na bancada. O componente novo vai para o primeiro lugar livre do painel (de cima para baixo) e fica selecionado; arraste pela placa para mudar de lugar. Não há limite de quantidade: cabe o que couber no painel, e quando não houver mais espaço a tela avisa. Para ter mais espaço, aumente o painel: **Normal** (1,9 × 1,0 m), **Grande** (2,7 × 1,0 m) ou **Extra** (3,5 × 1,3 m), nos botões do topo da lista do + Componente ou na aba Bancada. A mesa acompanha a largura; ao voltar para um painel menor, o que ficaria de fora é trazido para dentro. O tamanho fica gravado na sessão. Para tirar, clique no componente e em **Remover** na barra que aparece (ou tecla Delete): os fios ligados nele saem junto. Rede, inversor, motor e os instrumentos fazem parte da bancada e não saem.

| Componente | Bornes | Observação |
|---|---|---|
| Botão pulsador (verde, vermelho, preto) | 13, 14, 21, 22 | Acionado só enquanto segura |
| Chave seletora 2 posições | 13, 14, 21, 22 | Duas posições fixas |
| Botão de emergência | 23, 24, 11, 12 | Com trava: clique de novo para soltar |
| Contatora tripolar, bobina 24 Vcc | A1, 1/L1, 3/L2, 5/L3, 13, 21, A2, 2/T1, 4/T2, 6/T3, 14, 22 | Fecha com mais de 18 V na bobina e só abre abaixo de 9,6 V. Cerca de 105 mA por bobina |
| Fonte 24 Vcc 2,5 A | L, N, PE, +24V, 0V | Liga com mais de 85 Vca entre L e N; até 2,5 A na saída |
| Sinaleiro 24 Vcc (verde, vermelho, amarelo, azul, branco) | X1, X2 | Cerca de 10 mA; acende acima de 15 V |
| Sinaleiro 220 Vca (verde, vermelho, amarelo) | X1, X2 | Acende com 220 V (entre duas fases); em 127 V acende fraco |
| Potenciômetro 5 kΩ | 1, 2, 3 | Linear |
| Disjuntor tripolar | 1, 3, 5, 2, 4, 6 | Manobra manual |
| Gerador de sinal 0-10 V / 4-20 mA | +, − | 0-10 V ou 0-24 mA |

![Partida direta com contatora e selo](guia/contatora-perto.png)

A **contatora** é um minicontator montado num módulo compacto (160 × 200 mm, bornes a cada 24 mm) com bobina de 24 Vcc (A1-A2), três contatos principais (1-2, 3-4, 5-6) e os auxiliares 13-14 (NA) e 21-22 (NF). A janela da frente mostra **O** em verde com ela aberta e **I** em vermelho com ela fechada. O contato 21-22 fica no bloco auxiliar da frente. O +24 V do inversor fornece no máximo 150 mA: uma bobina fecha, mas na segunda a tensão cai para cerca de 17 V e ela não fecha (a primeira se mantém, porque uma contatora já fechada só abre abaixo de 9,6 V). Para várias contatoras e sinaleiros, use a **fonte de 24 Vcc**. A montagem pronta "Partida direta com contatora e selo" mostra o circuito clássico: S2 (NF) desliga, S1 (NA) liga, o auxiliar 13-14 sela a bobina, H1 acende com a contatora fechada e H2, pelo NF 21-22, com ela aberta.

### Medidas e aparência

As peças estão em **medida real** e com o acabamento do produto:

| Peça | Medida (largura × altura × profundidade) |
|---|---|
| Inversor WEG CFW500 mecânica A | 75 × 189 × 150 mm |
| Minicontator WEG CWC07 | 45 × 58 × 52 mm |
| Minidisjuntor tripolar WEG MDWH-C10-3 | 54 × 79 × 65,4 mm |
| Fonte WEG PSS24-W/2,5 | 50,7 × 126,4 × 111 mm |
| Botões, seletoras, sinaleiros e emergência (22 mm) | cogumelo de 40 mm |
| Multímetro (modelo genérico) | 84 × 167 × 46 mm |

O bloco auxiliar da contatora, a manopla da chave geral, o gerador, o osciloscópio e a base do motor foram proporcionados, sem cota de fabricante. A lista completa, com as fontes, está em `docs/fontes.md`.

![Motor com freio de carga](guia/motor.png)

### Fechamento do motor e tensão da rede

O motor tem **6 pontas** na caixa de ligação, na disposição padrão: U1, V1, W1 atrás e W2, U2, V2 na frente. Quem fecha é o aluno, com fios curtos entre os bornes. Cada enrolamento (U1-U2, V1-V2, W1-W2) foi feito para **220 V**; o fechamento serve para que ele receba esses 220 V em qualquer das duas redes.

![Caixa de ligação com o motor fechado em triângulo](guia/fechamento.png)

| Rede (aba Bancada) | Fase-neutro | Fechamento | Jumpers | Corrente de linha | P0400 | P0401 | Inversor da bancada |
|---|---|---|---|---|---|---|---|
| 220 V | 127 V | Triângulo Δ | U1–W2, V1–U2, W1–V2 | 2,98 A | 220 V | 3,0 A | CFW500A04P3B2 (200-240 V) |
| 380 V | 220 V | Estrela Y | W2–U2–V2 juntos | 1,72 A | 380 V | 1,7 A | CFW500A04P3T4 (380-480 V) |

Trocar a rede desliga a chave geral e troca o inversor pelo da classe correspondente, no padrão de fábrica. O que muda no inversor de 380-480 V: link DC perto de **537 V** (311 V no de 220 V), subtensão abaixo de 360 V (200 V), sobretensão F0022 acima de 810 V (410 V), P0151 = 800 V (400 V), P0296 = 1 e P0400 = 380 V.

| Situação | O que acontece na bancada |
|---|---|
| 6 pontas soltas (sem fechamento) | Não há caminho para a corrente: o motor não gira e a corrente é zero |
| Estrela na rede de 220 V | Só 127 V em cada enrolamento: fluxo em cerca de 58 %, o motor fica fraco e com carga perde rotação ou cai em falha |
| Triângulo direto na rede de 380 V | 380 V em cada enrolamento: o ferro satura, a corrente dispara e a proteção da bancada desarma em 4 s, dizendo o motivo |
| Triângulo na rede de 380 V pelo inversor, com P0400 = 220 V | Funciona: o inversor limita a tensão de saída em P0400 e entrega 220 V em 60 Hz |
| Fonte de 24 Vcc ou sinaleiro de 220 V entre duas fases em 380 V | Desarma: na rede de 380 V eles vão entre uma fase e o neutro (220 V) |

Para conferir com o multímetro em Ω (rede desligada): um enrolamento solto mede **10,2 Ω**; entre U1 e V1 dá **6,8 Ω** em triângulo e **20,4 Ω** em estrela. A aba Medições mostra o fechamento reconhecido e a tensão em cada enrolamento. A aba Bancada tem um atalho (Aberto / Triângulo / Estrela), e o **Montar automático** já fecha o motor do jeito certo para a rede escolhida.

## 5. Os bornes do CFW500

![Inversor energizado](guia/inversor.png)

Força: **R/L1, S/L2, T/L3** recebem a rede (este modelo aceita duas ou três fases de 220 V) e **U, V, W** vão ao motor. Os dois **PE** são o terra.

Controle (plug-in CFW500-IOS), com a mesma numeração do produto:

| Borne | Nome | Função |
|---|---|---|
| 1 | DI1 | Entrada digital 1 |
| 3 | DI2 | Entrada digital 2 |
| 5 | DI3 | Entrada digital 3 |
| 7 | DI4 | Entrada digital 4 |
| 9 | +24V | Fonte +24 Vcc (máx. 150 mA) |
| 11 | DO1-RL-C | Relé DO1: comum |
| 13 | DO1-RL-NA | Relé DO1: contato NA |
| 15 | DO1-RL-NF | Relé DO1: contato NF |
| 2 | AO1 | Saída analógica 1 (0-10 V) |
| 4 | GND | Referência 0 V |
| 6 | AI1 | Entrada analógica 1 |
| 8 | +10V | Referência +10 Vcc para potenciômetro |
| 10 | DO2-TR | Saída digital 2 (transistor NPN, coletor aberto) |
| 12 | RS485-A | RS-485 (terminal A) |
| 14 | RS485-B | RS-485 (terminal B) |
| 16 | GND | Referência 0 V |

![Bornes de controle](guia/bornes.png)

Três pontos que derrubam o iniciante:

1. **As DIs de fábrica são NPN** (P0271 = 0): ficam ativas quando ligadas ao **GND** (borne 4 ou 16), não ao +24 V. Aberta, a DI fica em 24 V; fechada ao GND, vai a 0 V.
2. **De fábrica o inversor liga em LOCAL**: quem manda são as teclas da HMI. As DIs e a AI1 só valem em REMOTO: tecla LOC/REM, ou P0220 = 1 (sempre REMOTO).
3. **Rede em U, V, W destrói o inversor.** Na bancada isso desarma a proteção e a tela diz o motivo.

## 6. A HMI do inversor

| Tecla | Função |
|---|---|
| I | Gira (quando o Gira/Para está nas teclas: LOCAL de fábrica) |
| O | Para. Com falha no display, faz o reset |
| ↻ | Inverte o sentido de giro |
| LOC/REM | Troca entre LOCAL e REMOTO |
| JOG | Com o motor parado, gira em P0122 enquanto apertada |
| ▲ ▼ | Na monitoração ajustam a referência (P0121). Nos menus escolhem grupo, parâmetro e valor. Segurando, aceleram |
| ENTER/MENU | Entra no próximo nível e grava o valor |
| BACK/ESC | Volta um nível sem gravar |

Para alterar um parâmetro (exemplo: P0100 para 3,0 s):

1. **ENTER/MENU**: acende o grupo PARAM (▲▼ trocam de grupo: READ, MODIF, BASIC, MOTOR, I/O, NET, HMI, SPLC, STARTUP).
2. **ENTER/MENU**: o display principal mostra o número do parâmetro e o secundário, o conteúdo. Use ▲▼ até **P0100**.
3. **ENTER/MENU**: o conteúdo vai para o display principal e pisca. Use ▼ até **3.0**.
4. **ENTER/MENU** grava. **BACK/ESC** duas vezes volta à monitoração.

Parâmetros marcados **cfg** só mudam com o motor parado. Com senha ativa (P0200 = 1) é preciso colocar a senha em P0000 (fábrica: 5).

## 7. Parâmetros mais usados na bancada

![Aba Parâmetros](guia/aba-parametros.png)

| Parâmetro | Nome | Fábrica | Para que serve |
|---|---|---|---|
| P0100 | Tempo Aceleração | 10,0 s | Tempo de 0 até a velocidade máxima |
| P0101 | Tempo Desaceleração | 10,0 s | Tempo da velocidade máxima até 0 |
| P0121 | Referência via HMI | 3,0 Hz | Referência ajustada pelas setas |
| P0133 | Velocidade Mínima | 3,0 Hz | Menor frequência com o motor girando |
| P0134 | Velocidade Máxima | 66,0 Hz | Maior frequência |
| P0135 | Corrente Máxima Saída | 6,5 A | Limite de corrente: segura a rampa |
| P0136 | Boost de Torque Manual | 3,0 % | Tensão extra em baixa frequência (curva V/f) |
| P0202 | Tipo de Controle | 0 (V/f) | 0 = V/f, 5 = VVW |
| P0204 | Carrega/Salva Parâm. | 0 (Sem Função) | 5 = volta tudo ao padrão de fábrica |
| P0220 | Seleção LOC/REM | 2 (Tecla HMI (LOC)) | Quem escolhe LOCAL ou REMOTO |
| P0221 | Sel. Referência LOC | 0 (Teclas HMI) | De onde vem a referência em LOCAL |
| P0222 | Sel. Referência REM | 1 (AI1) | De onde vem a referência em REMOTO |
| P0223 | Seleção Giro LOC | 2 (Tecla HMI (H)) | Sentido de giro em LOCAL |
| P0226 | Seleção Giro REM | 4 (DIx) | Sentido de giro em REMOTO |
| P0224 | Seleção Gira/Para LOC | 0 (Tecla HMI) | Gira/Para em LOCAL |
| P0227 | Seleção Gira/Para REM | 1 (DIx) | Gira/Para em REMOTO |
| P0229 | Seleção Modo Parada | 0 (Por Rampa) | Como para: rampa, inércia ou parada rápida |
| P0230 | Zona Morta (AIs) | 0 (Inativa) | Zona morta da entrada analógica |
| P0233 | Sinal da Entrada AI1 | 0 (0 a 10 V / 20 mA) | Tipo de sinal da AI1 |
| P0251 | Função da Saída AO1 | 2 (Veloc. Real) | O que a AO1 mostra |
| P0263 | Função da Entrada DI1 | 1 (Gira/Para) | Função da DI1 |
| P0264 | Função da Entrada DI2 | 8 (Sentido de Giro Horário) | Função da DI2 |
| P0265 | Função da Entrada DI3 | 20 (Reset) | Função da DI3 |
| P0266 | Função da Entrada DI4 | 10 (JOG) | Função da DI4 |
| P0271 | Sinal das DIs | 0 ((DI1...DI8) NPN) | DIs em NPN ou PNP |
| P0275 | Função da Saída DO1 | 13 (Sem Falha) | Função do relé DO1 |
| P0276 | Função da Saída DO2 | 2 (F > Fx) | Função do transistor DO2 |
| P0288 | Velocidade Fx | 3,0 Hz | Nível de frequência para F > Fx |
| P0401 | Corrente Nom. Motor | 4,3 A | Corrente de placa do motor |
| P0402 | Rotação Nom. Motor | 1710 rpm | Rotação de placa |
| P0404 | Potência Nom. Motor | 5 (1,00 HP (0,75 kW)) | Potência de placa |

Os valores "conforme o modelo do inversor" do manual foram fixados para o modelo de 4,3 A: P0135 = 6,5 A, P0156 = 4,7 A, P0157 = 4,3 A, P0158 = 3,4 A, P0290 = 4,3 A, P0401 = 4,3 A, P0404 = 1 HP. P0136 = 3,0 % e P0409 = 3,50 Ω seguem o simulador CFW500 do HUB.

## 8. Trilha de exercícios

Em cada atividade, **Montar automático** faz a ligação e **Parametrizar automático** carrega o padrão de fábrica, os dados de placa do motor (P0399 a P0407) e os parâmetros da tabela. Nas atividades comandadas pelos bornes (chaves, botões, potenciômetro, gerador), a tabela traz **P0220 = 1 (sempre REMOTO)**: depois de parametrizar, o inversor já obedece às entradas, sem a tecla LOC/REM, e continua assim ao desligar e religar a bancada. Nas atividades pela HMI o P0220 fica no valor de fábrica e o inversor fica em LOCAL. O aviso que aparece ao parametrizar diz em qual dos dois ele ficou. Quem preferir fazer na mão pode deixar o P0220 de fábrica e usar a tecla LOC/REM: a missão é aceita do mesmo jeito.

### 1. Energizar o inversor

Leve a rede até o inversor passando pelo disjuntor Q1 e aterre o inversor. Depois feche Q1 e ligue a chave geral da bancada.

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. X1 L1, L2, L3 → Q1 bornes 1, 3, 5
2. Q1 bornes 2, 4, 6 → inversor R/L1, S/L2, T/L3
3. X1 PE → PE do inversor
4. Feche Q1 e ligue a chave geral: o display acende

**O que observar:** O display acende, passa cerca de 1,5 s inicializando e mostra a monitoração. P0004 (link DC) fica perto de **311 V**. Com o multímetro em V~: **220 V** entre R e S e **127 V** entre fase e neutro. Se ligar só uma fase e o neutro (127 V), o inversor acende mas fica em **SUB** (subtensão, link DC em 179 V).

### 2. Fechar e ligar o motor, informar a placa

O motor tem 6 pontas: feche os enrolamentos conforme a rede da bancada (triângulo em 220 V, estrela em 380 V), ligue U, V, W e PE do inversor ao motor e grave os dados da placa no grupo MOTOR. A placa aparece clicando no motor (Explicação).

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. Rede 220 V: triângulo, com U1–W2, V1–U2 e W1–V2
2. Rede 380 V: estrela, com W2–U2–V2 juntos
3. U → U1, V → V1, W → W1 e PE → PE
4. P0400 = tensão do motor nesse fechamento (220 ou 380 V) · P0401 = corrente (3,0 ou 1,7 A)
5. P0402 = 1725 rpm · P0403 = 60 Hz · P0404 = 5 (1 HP) · P0399 = 82,6 % · P0407 = 0,80

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0400 | Tensão Nom. Motor | 220 V |
| P0401 | Corrente Nom. Motor | 3,0 A |
| P0402 | Rotação Nom. Motor | 1725 rpm |
| P0403 | Frequência Nom. Motor | 60 Hz |
| P0404 | Potência Nom. Motor | 5 (1,00 HP (0,75 kW)) |
| P0399 | Rendimento Nom. Motor | 82,6 % |
| P0407 | Fator Pot. Nom. Motor | 0,80 |

**O que observar:** A figura mostra a rede de 220 V (triângulo). P0401 tem uma casa decimal: 2,98 A vira 3,0 A; em estrela, 1,72 A vira 1,7 A. Estes dados alimentam a proteção de sobrecarga (P0156 a P0158 continuam os de fábrica) e o controle VVW.

### 3. Comando local pela HMI

Em modo LOCAL (fábrica), gire o motor pela tecla I, leve a referência a 30,0 Hz com as setas, inverta o sentido pela tecla de giro e pare com a tecla O.

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. Tecla I: o motor parte na velocidade mínima (P0133)
2. Setas ▲▼ na tela de monitoração: 30,0 Hz
3. Tecla de sentido de giro: desacelera, inverte e volta a 30 Hz
4. Tecla O: para por rampa

**O que observar:** Com 30 % de carga no freio: em 30 Hz o motor gira a cerca de **875 rpm** com **110 V** na saída; em 60 Hz, **1776 rpm**, **220 V** e **2,0 A**. A seta do display vira para o outro lado assim que se aperta a tecla de sentido (também com o motor parado) e pisca enquanto o motor ainda gira no sentido antigo.

### 4. Rampas e limites de velocidade

Ajuste aceleração de 3 s, desaceleração de 5 s, mínima de 5 Hz e máxima de 60 Hz. Depois acelere até a máxima e confira no display.

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. P0100 = 3,0 s · P0101 = 5,0 s
2. P0133 = 5,0 Hz · P0134 = 60,0 Hz
3. Gire e suba a referência até travar em 60,0 Hz

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0100 | Tempo Aceleração | 3,0 s |
| P0101 | Tempo Desaceleração | 5,0 s |
| P0133 | Velocidade Mínima | 5,0 Hz |
| P0134 | Velocidade Máxima | 60,0 Hz |

**O que observar:** O tempo de rampa vale de zero até a velocidade máxima (P0134). Com P0134 = 60 Hz e P0100 = 3 s, sair de 5 Hz e chegar em 60 Hz leva 2,75 s. Com o P0134 de fábrica (66 Hz), P0100 = 1 s leva 0,91 s até 60 Hz. A aba Inversor e o monitor **Corrente de partida** mostram o tempo medido e o esperado de cada rampa.

### 5. Partida por entrada digital (2 fios)

Use a chave K1 para ligar e desligar pela DI1. De fábrica as DIs são NPN: ativam quando ligadas ao GND. As DIs só comandam em REMOTO: ajuste P0220 = 1 (sempre REMOTO) e deixe a referência do remoto na HMI.

![Ligação: Gira/Para (K1 em DI1) e sentido (K2 em DI2)](guia/montagem-dois_fios.png)

Passo a passo:

1. GND (borne 16) → K1 13 · K1 14 → DI1 (borne 1)
2. P0220 = 1 (sempre REMOTO): aparece REM no display. Com o P0220 de fábrica, a tecla LOC/REM faz o mesmo
3. P0222 = 0 (referência REM pelas teclas da HMI)
4. K1 ligada: gira na mínima (3,0 Hz) e as setas ▲▼ mudam a velocidade · K1 desligada: para por rampa

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0222 | Sel. Referência REM | 0 (Teclas HMI) |

**O que observar:** Meça com o multímetro em V⎓ entre a DI1 (borne 1) e o GND: **24 V** com a chave aberta e **0 V** com ela fechada. É assim que uma entrada NPN enxerga o comando. A aba Medições mostra a mesma coisa para as quatro DIs.

### 6. Sentido de giro pela DI2

Com o motor girando em REMOTO, use a chave K2 na DI2 (função de fábrica: sentido de giro) para inverter a rotação.

![Ligação: Gira/Para (K1 em DI1) e sentido (K2 em DI2)](guia/montagem-dois_fios.png)

Passo a passo:

1. GND → K2 13 · K2 14 → DI2 (borne 3)
2. P0220 = 1 (sempre REMOTO) · P0222 = 0
3. K1 ligada: gira no sentido horário
4. K2 ligada: desacelera, inverte e acelera no anti-horário

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0222 | Sel. Referência REM | 0 (Teclas HMI) |

**O que observar:** A função de fábrica da DI2 é o sentido de giro: aberta = horário, fechada = anti-horário. O inversor desacelera pela rampa, passa por zero e acelera no outro sentido.

### 7. Referência pelo potenciômetro (AI1)

Ligue o potenciômetro: +10 V no extremo 3, cursor na AI1 e extremo 1 no GND. Com P0220 = 1 (sempre REMOTO) e P0222 = 1 (fábrica) a velocidade acompanha o botão.

![Ligação: Gira/Para em DI1 + potenciômetro em AI1](guia/montagem-pot.png)

Passo a passo:

1. +10 V (borne 8) → RP1 3
2. AI1 (borne 6) → RP1 2 (cursor)
3. GND (borne 4) → RP1 1
4. P0220 = 1 (sempre REMOTO) · P0222 = 1 · K1 ligada
5. Gire o potenciômetro do mínimo ao máximo e veja P0018 e a frequência

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0222 | Sel. Referência REM | 1 (AI1) |

**O que observar:** Valores medidos na bancada (P0133 = 3 Hz, P0134 = 66 Hz): no mínimo **3,0 Hz**; no meio **4,92 V**, P0018 = **49,2 %** e **34,0 Hz**; no máximo **9,96 V**, **99,6 %** e **65,7 Hz**. O meio não dá 5,00 V porque a AI1 (100 kΩ) carrega o cursor do potenciômetro. Com a zona morta inativa (P0230 = 0) a referência vai de P0133 a P0134.

### 8. Medir a AI1 com o multímetro

Ponha o multímetro em V⎓, a ponta vermelha na AI1 (borne 6) e a preta no GND (borne 4). Ajuste o potenciômetro até ler 5,00 V e compare com P0018 (50 %).

![Ligação: Gira/Para em DI1 + potenciômetro em AI1](guia/montagem-pot.png)

Passo a passo:

1. Seletor do multímetro em V⎓
2. Ponta vermelha no borne 6 (AI1) · ponta preta no borne 4 (GND)
3. Gire o potenciômetro até 5,00 V (± 0,10 V)

**O que observar:** Compare o que o multímetro lê com P0018: 5,00 V = 50,0 %. Aproveite para medir a AO1 (borne 2): de fábrica ela repete a velocidade real, **10 V em 66 Hz** (5,15 V em 34 Hz).

### 9. Partida a 3 fios (Start / Stop)

Botão verde S1 (contato NA) dá a partida com um pulso e o vermelho S2 (contato NF) para. Programe DI1 = Start e DI2 = Stop. Se aparecer CONF, falta programar uma das duas.

![Ligação: Start (S1 NA em DI1) e Stop (S2 NF em DI2)](guia/montagem-tres_fios.png)

Passo a passo:

1. GND → S1 13 · S1 14 → DI1
2. GND → S2 21 · S2 22 → DI2 (contato NF: fio partido = motor parado)
3. P0263 = 6 (Start) · P0264 = 7 (Stop)
4. P0220 = 1 (sempre REMOTO) · P0226 = 0 (sentido horário fixo no REM) · P0222 = 0
5. Pulso em S1: gira e continua · pulso em S2: para

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0263 | Função da Entrada DI1 | 6 (Start) |
| P0264 | Função da Entrada DI2 | 7 (Stop) |
| P0222 | Sel. Referência REM | 0 (Teclas HMI) |
| P0226 | Seleção Giro REM | 0 (Horário) |

**O que observar:** O contato do Stop é NF de propósito: se o fio partir, o motor para. Segurar o S1 não muda nada depois da partida: o Start só age na borda de subida.

### 10. Multispeed: 4 velocidades por chaves

K1 liga o motor (DI1) e as chaves K3 (DI3) e K4 (DI4) escolhem a velocidade: 10, 20, 40 e 60 Hz. DI4 é o bit menos significativo. K2 (DI2) continua invertendo o sentido de giro.

![Ligação: Multispeed: K1 em DI1, K2 em DI2, K3 em DI3 e K4 em DI4](guia/montagem-multispeed.png)

Passo a passo:

1. K1 → DI1 · K2 → DI2 · K3 → DI3 · K4 → DI4 (todas com o comum no GND)
2. P0220 = 1 (sempre REMOTO) · P0222 = 8 (Multispeed) · P0265 = 13 · P0266 = 13
3. P0124 = 10 · P0125 = 20 · P0126 = 40 · P0127 = 60 Hz
4. K1 ligada · passe pelas 4 combinações de K3 e K4
5. K2 ligada: inverte o sentido (a DI2 fica com a função de fábrica, P0264 = 8)

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0222 | Sel. Referência REM | 8 (Multispeed) |
| P0265 | Função da Entrada DI3 | 13 (Multispeed) |
| P0266 | Função da Entrada DI4 | 13 (Multispeed) |
| P0124 | Ref. 1 Multispeed | 10,0 Hz |
| P0125 | Ref. 2 Multispeed | 20,0 Hz |
| P0126 | Ref. 3 Multispeed | 40,0 Hz |
| P0127 | Ref. 4 Multispeed | 60,0 Hz |
| P0134 | Velocidade Máxima | 66,0 Hz |

**O que observar:** DI4 é o bit menos significativo, DI3 o do meio e DI1 ou DI2 o mais significativo (aqui não usado, então só as quatro primeiras referências aparecem). Se programar P0222 = 8 sem nenhuma DI em Multispeed, o inversor entra em **CONF 17**.

### 11. Sinalização pelas saídas digitais

O relé DO1 acende o sinaleiro verde H1 enquanto o motor gira (Run) e o transistor DO2 acende o amarelo H3 acima de 30 Hz (F > Fx).

![Ligação: Potenciômetro + DO1 (relé) em H1 e DO2 (transistor) em H3](guia/montagem-sinalizacao.png)

Passo a passo:

1. +24 V (9) → DO1-RL-C (11) · DO1-RL-NA (13) → H1 X1 · H1 X2 → GND (16)
2. +24 V (9) → H3 X1 · H3 X2 → DO2-TR (10): o transistor fecha para o GND
3. P0275 = 11 (Run) · P0276 = 2 (F > Fx) · P0288 = 30,0 Hz
4. P0220 = 1 (sempre REMOTO) · K1 ligada
5. Leve o potenciômetro abaixo e acima de 30 Hz e depois desligue K1

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0275 | Função da Saída DO1 | 11 (Run) |
| P0276 | Função da Saída DO2 | 2 (F > Fx) |
| P0288 | Velocidade Fx | 30,0 Hz |

**O que observar:** O relé DO1 é contato seco: precisa receber o +24 V no comum (11) para alimentar o sinaleiro pelo NA (13). O DO2 é um transistor NPN que fecha para o GND: o sinaleiro fica entre o +24 V e o borne 10.

### 12. Emergência como falha externa

Ligue o contato NF do botão de emergência S0 entre o GND e a DI4 e programe a DI4 como "Sem Falha Ext.". Apertando S0 o inversor mostra F0091; solte S0 e rearme com a tecla O.

![Ligação: Gira/Para (K1), sentido (K2) e emergência S0 (NF) em DI4](guia/montagem-falha_ext.png)

Passo a passo:

1. GND → S0 11 · S0 12 → DI4 (borne 7)
2. P0220 = 1 (sempre REMOTO) · P0266 = 19 (Sem Falha Ext.)
3. K1 ligada: o motor gira. Aperte S0: F0091 e o motor para por inércia
4. Desligue K1, gire para soltar S0 e aperte a tecla O para o reset

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0266 | Função da Entrada DI4 | 19 (Sem Falha Ext.) |

**O que observar:** Com a DI4 em "Sem Falha Ext." a entrada precisa ficar ativa o tempo todo. Abriu (emergência apertada ou fio solto): **F0091**, os pulsos são cortados e o motor para por inércia. O relé DO1 de fábrica (Sem Falha) desliga junto.

### 13. Entrada analógica em 4-20 mA

Troque o potenciômetro pelo gerador de sinal em mA. Mude a chave S1.1 do plug-in para corrente (aba Bancada) e P0233 = 1. Com 12 mA a AI1 mostra 50 %. Solte um fio do laço e veja o alarme A0163.

![Ligação: Gira/Para em DI1 + gerador 4-20 mA em AI1](guia/montagem-gerador.png)

Passo a passo:

1. G1 + → AI1 (6) · G1 − → GND (4) · gerador em mA
2. Chave S1.1 do plug-in em mA (aba Bancada) · P0233 = 1 (4 a 20 mA)
3. Ajuste 12,0 mA: P0018 = 50,0 %. Com P0220 = 1 e K1 ligada, o motor acompanha o sinal
4. Remova um fio do laço: A0163 (sinal abaixo de 2 mA)

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0220 | Seleção LOC/REM | 1 (Sempre Remoto) |
| P0233 | Sinal da Entrada AI1 | 1 (4 a 20 mA) |
| P0222 | Sel. Referência REM | 1 (AI1) |

**O que observar:** Em corrente a AI1 passa a ter 500 Ω: 12 mA aparecem como 6,0 V no borne. Com P0233 = 1 a escala é 4 mA = 0 % e 20 mA = 100 %. Abaixo de 2 mA o inversor mostra o alarme **A0163** (laço aberto).

### 14. Inércia alta e a regulação do link DC

Acople o volante de inércia (aba Bancada) e ajuste a desaceleração para 1 s. Pare o motor a partir de 60 Hz: a tensão do link DC (P0004) sobe e o inversor estica a rampa sozinho para não cair em F0022.

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. Aba Bancada: acople o volante de inércia
2. P0101 = 1,0 s
3. Gire até 60 Hz e pare: acompanhe P0004 e o aviso "regulação do link DC"

| Parâmetro | Nome | Ajuste |
|---|---|---|
| P0101 | Tempo Desaceleração | 1,0 s |

**O que observar:** Medido na bancada: com o volante e P0101 = 1 s o motor leva cerca de **5,5 s** para parar e o link DC chega a **396 V**, sem falha. Se subir P0151 para 600 V (regulação fora de ação), a mesma parada dá **F0022**.

### 15. Corrente de partida: direta × inversor

Abra o monitor "Corrente de partida" (botão no topo). Parta o motor direto da rede, pela contatora, e veja o pico de corrente. Depois monte a partida pelo inversor, leve a referência a 60 Hz e compare as duas curvas: com o inversor a corrente mal passa da nominal.

![Ligação: Partida direta com contatora e selo (fonte U1, S1 liga, S2 desliga, KM1)](guia/montagem-contatora.png)

Passo a passo:

1. Botão "Corrente de partida", no topo
2. Montagem com contatora: Q1 e chave geral ligados, aperte S1. Pico perto de 7 × In (a placa diz Ip/In = 7,2)
3. S2 desliga. Espere o motor parar
4. Montagem "Só a força": na HMI, referência em 60 Hz e tecla I
5. Compare os picos, o tempo de aceleração e o aquecimento. Repita com o volante de inércia

**O que observar:** Medido na bancada, com 30 % de carga: na partida direta o pico é de **21,5 A (7,2 × In)** e o motor acelera em cerca de **0,1 s** (com o volante de inércia, **0,9 s**). Pelo inversor, com P0100 = 10 s, o pico fica perto de **2,0 A (0,7 × In)** e a aceleração leva **9 s**. O pico da direta sai cerca de **10 vezes** maior. Com o eixo travado a corrente fica em 7,2 × In e a proteção da bancada desarma em 4 s.

### 16. Ver a onda da saída no osciloscópio

Ponha o CH1 do osciloscópio entre duas saídas do inversor (U e V) e gire o motor a 30 Hz. Sem filtro aparecem os pulsos do PWM entre +Ud e −Ud; com o filtro ligado aparece a senoide que o motor aproveita. Compare o valor eficaz dos dois casos com P0007.

![Ligação: Só a força (rede, disjuntor, inversor, motor)](guia/montagem-forca.png)

Passo a passo:

1. Ponteira CH1 + (amarela) em U e CH1 − (preta com anel amarelo) em V
2. Gire o motor e leve a referência a 30,0 Hz
3. Aba Medições: botão Auto. Aparece o PWM, com cerca de 620 V pico a pico
4. Diminua o tempo por divisão até 200 µs para ver os pulsos de 5 kHz (P0297)
5. Ligue o filtro: senoide de 30 Hz com o mesmo valor de P0007 (110 V)

**O que observar:** Medido na bancada a 30 Hz: sem filtro, pulsos entre +Ud e −Ud (**618 V pico a pico**, com Ud = 309 V) e **170 V eficazes**; com o filtro, senoide de 30 Hz com **110 V eficazes** e 311 V pico a pico, o mesmo valor de P0007. A diferença entre 170 V e 110 V é o conteúdo do PWM: é por isso que um multímetro comum lê a saída do inversor errado. Entre fases o PWM só tem três níveis: +Ud, 0 e −Ud.

### Fios de cada montagem pronta

A aba Bancada e o botão **Montar automático** usam estas ligações, mais o fechamento do motor conforme a rede (triângulo em 220 V, estrela em 380 V). Se a montagem usar um componente que não está na bancada, ele é recolocado:

- **Só a força (rede, disjuntor, inversor, motor):** X1 L1 → Q1 1; X1 L2 → Q1 3; X1 L3 → Q1 5; Q1 2 → A1 R/L1; Q1 4 → A1 S/L2; Q1 6 → A1 T/L3; X1 PE → A1 PE; A1 U → M1 U1; A1 V → M1 V1; A1 W → M1 W1; A1 PE → M1 PE.
- **Gira/Para (K1 em DI1) e sentido (K2 em DI2):** A1 16 GND → K1 13; K1 14 → A1 1 DI1; K1 13 → K2 13; K2 14 → A1 3 DI2 (mais os fios da força).
- **Gira/Para em DI1 + potenciômetro em AI1:** A1 8 +10V → RP1 3; A1 6 AI1 → RP1 2; A1 4 GND → RP1 1; A1 16 GND → K1 13; K1 14 → A1 1 DI1; K1 13 → K2 13; K2 14 → A1 3 DI2 (mais os fios da força).
- **Start (S1 NA em DI1) e Stop (S2 NF em DI2):** A1 16 GND → S1 13; S1 14 → A1 1 DI1; S1 13 → S2 21; S2 22 → A1 3 DI2 (mais os fios da força).
- **Multispeed: K1 em DI1, K2 em DI2, K3 em DI3 e K4 em DI4:** A1 16 GND → K1 13; K1 14 → A1 1 DI1; K1 13 → K2 13; K2 14 → A1 3 DI2; K2 13 → K3 13; K3 14 → A1 5 DI3; K3 13 → K4 13; K4 14 → A1 7 DI4 (mais os fios da força).
- **Potenciômetro + DO1 (relé) em H1 e DO2 (transistor) em H3:** A1 8 +10V → RP1 3; A1 6 AI1 → RP1 2; A1 4 GND → RP1 1; A1 16 GND → K1 13; K1 14 → A1 1 DI1; A1 9 +24V → A1 11 DO1-RL-C; A1 13 DO1-RL-NA → H1 X1; H1 X2 → A1 16 GND; A1 9 +24V → H3 X1; H3 X2 → A1 10 DO2-TR (mais os fios da força).
- **Gira/Para (K1), sentido (K2) e emergência S0 (NF) em DI4:** A1 16 GND → K1 13; K1 14 → A1 1 DI1; K1 13 → K2 13; K2 14 → A1 3 DI2; K2 13 → S0 11; S0 12 → A1 7 DI4 (mais os fios da força).
- **Partida direta com contatora e selo (fonte U1, S1 liga, S2 desliga, KM1):** X1 L1 → Q1 1; X1 L2 → Q1 3; X1 L3 → Q1 5; Q1 2 → KM1 1/L1; Q1 4 → KM1 3/L2; Q1 6 → KM1 5/L3; KM1 2/T1 → M1 U1; KM1 4/T2 → M1 V1; KM1 6/T3 → M1 W1; X1 PE → M1 PE; Q1 2 → U1 L; X1 N → U1 N; X1 PE → U1 PE; U1 +24V → S2 21; S2 22 → S1 13; S1 14 → KM1 A1; S1 13 → KM1 13; KM1 14 → KM1 A1; KM1 A2 → U1 0V; KM1 A1 → H1 X1; H1 X2 → U1 0V; U1 +24V → KM1 21; KM1 22 → H2 X1; H2 X2 → U1 0V.
- **Gira/Para em DI1 + gerador 4-20 mA em AI1:** A1 16 GND → K1 13; K1 14 → A1 1 DI1; G1 + → A1 6 AI1; G1 − → A1 4 GND (mais os fios da força).

## 9. Números para conferir

Medidos no próprio simulador, com os parâmetros de fábrica e 30 % no freio de carga, salvo indicação.

| Situação | Resultado |
|---|---|
| Rede ligada, inversor parado | P0004 = 311 V; +24 V = 24,0 V; +10 V = 10,0 V |
| Tecla I em LOCAL | Parte e fica em 3,0 Hz (P0133) |
| 30 Hz | 875 rpm, 110 V, 1,9 A |
| 60 Hz | 1776 rpm, 220 V, 2,0 A |
| 60 Hz com 100 % no freio | 1725 rpm, 3,0 A, torque 99 %, 0,90 kW (a placa do motor) |
| Partida pelo inversor com 100 % no freio | Parte e chega a 1725 rpm com 3,0 A |
| Partida pelo inversor com 150 % no freio | O motor não parte: a corrente vai ao limite de 6,5 A (P0135) e a frequência fica presa perto de 20 Hz |
| Partida direta (contatora) com 100 % no freio | Parte com pico de 9,9 A (3,3 × a corrente de placa) e chega a 1725 rpm |
| Potenciômetro no meio | 4,92 V, P0018 = 49,2 %, 34,0 Hz |
| Gerador em 12 mA, S1.1 em mA, P0233 = 1 | P0018 = 50,0 % |
| Resistência entre U1 e V1 do motor | 6,8 Ω |
| Potenciômetro solto, bornes 1 e 3 | 5,00 kΩ (ligado ao inversor lê 4,94 kΩ: a AI1 fica em paralelo) |
| Osciloscópio entre U e V a 30 Hz | PWM com 618 V pico a pico e 170 V eficazes; com o filtro, 110 V eficazes (P0007) e 311 V pico a pico |
| Partida direta com contatora e selo | Pulso em S1: KM1 fecha, sela e o motor chega a 1776 rpm direto da rede; pulso em S2: abre |
| Duas bobinas de contatora no +24 V do inversor | A tensão cai para 17,2 V: a primeira se mantém fechada e a segunda não fecha |
| Sinaleiro 220 Vca entre fase e neutro | Acende fraco (127 V) |
| Rede 380 V, motor em estrela, carga nominal a 60 Hz | 1725 rpm, 1,72 A de linha, 380 V na saída, 220 V em cada enrolamento, link DC 537 V |
| Motor com duas fases trocadas | Gira ao contrário |
| Motor com uma fase solta | Não parte e a corrente sobe ao limite |
| Motor direto na rede (sem inversor) | Partida direta: 1776 rpm |
| P0156 a P0158 = 2,0 A com carga nominal | F0072 (sobrecarga do motor) depois de alguns segundos |
| Volante de inércia, P0101 = 1 s, parada a partir de 60 Hz | A regulação do link DC estica a rampa para cerca de 5,5 s; Ud chega a 396 V |
| O mesmo com P0151 = 600 V | F0022 (sobretensão no link DC) |
| Volante de inércia, 30 % de carga e P0100 = 0,5 s | A limitação de corrente segura a rampa: 1,0 s até 60 Hz, pico de 6,5 A |

![Multímetro medindo a AI1](guia/multimetro.png)

### Campo girante (janela flutuante e tela à parte)

O botão **Campo girante**, no topo da tela, abre uma **janela flutuante** sobre a bancada com o motor de indução de 4 polos em **3D**: o estator com um setor recortado para ver por dentro, as ranhuras com as três fases, o campo girando no entreferro (vermelho = polo norte, azul = polo sul), os laços de fluxo com setas amarelas mostrando o sentido, uma seta amarela em cada ranhura mostrando a corrente (apontando para fora = saindo, para dentro = entrando), o rotor de gaiola com as correntes induzidas nas barras e a seta do conjugado. Assim dá para operar o inversor e ver o campo ao mesmo tempo. Tem dois modos: **Motor da bancada (ao vivo)**, que acompanha o que o inversor está fazendo, e **Demonstração** (frequência e carga em controles).

![Janela flutuante do campo girante sobre a bancada](guia/campo-popup.png)

| Como fazer | Ação |
|---|---|
| Mover a janela | Arraste pelo título |
| Mudar o tamanho | Puxe o canto de baixo à direita |
| Girar o motor 3D | Arraste sobre o desenho; roda do mouse aproxima; duplo clique volta à posição inicial |
| Visual | **3D**, **3D de frente** (o mesmo modelo quase de frente, com uma leve inclinação para as setas das ranhuras aparecerem) ou **Corte 2D** (desenho plano, com ponto e cruz) |
| Ver o memorial de cálculo inteiro | Botão **Tela cheia**; **Janela flutuante** volta para a janela. Na janela ele também aparece, rolando para baixo |
| Fechar | Botão × (ou Esc) |

![Tela do campo girante com o memorial de cálculo](guia/campo-girante.png)

| Controle | Para que serve |
|---|---|
| Frequência do estator (0 a 90 Hz) | Muda a velocidade do campo: ns = 120 × f ÷ p |
| Carga no eixo (0 a 250 %) | Mais carga = rotor mais atrás do campo = mais escorregamento |
| Manter V/f | Ligado, a tensão acompanha a frequência (como o inversor) e o fluxo fica constante. Desligado, a tensão fica em 220 V: em baixa frequência o fluxo satura |
| Rotor travado | Escorregamento de 100 %: a frequência no rotor é igual à do estator |
| Ponto de vista | Parado no estator; girando com o campo (vê-se o rotor escorregar para trás); girando com o rotor (vê-se o campo passar na frequência f2) |
| Câmera lenta | 1/300 a 1/3. Campo e rotor são desacelerados pelo mesmo fator, então a diferença entre eles é a real |

**Memorial de cálculo** (a tela mostra estas contas com os valores do instante). Exemplo na carga nominal a 60 Hz:

| Grandeza | Fórmula | Conta | Resultado |
|---|---|---|---|
| Velocidade síncrona | ns = 120 × f ÷ p | 120 × 60 ÷ 4 | 1800 rpm |
| Escorregamento | s = (ns − n) ÷ ns | (1800 − 1725) ÷ 1800 | 4,17 % (75 rpm) |
| Frequência no rotor | f2 = s × f | 0,0417 × 60 | 2,50 Hz |
| Relação V/f | V ÷ f | 220 ÷ 60 | 3,67 V/Hz (fluxo 100 %) |
| Conjugado nominal | Tn = P ÷ ω | 750 ÷ (2π × 1725 ÷ 60) | 4,15 N·m |
| Conjugado desenvolvido (Kloss) | T = 2·Tmáx·Φ²·x ÷ (1 + x²), x = f2 ÷ fk | Tmáx = 11,6 N·m, fk = 13,54 Hz, x = 0,185 | 4,15 N·m |
| Potência no entreferro | Pg = T × ωs | 4,15 × 188,5 | 783 W |
| Perdas no rotor | Pj2 = s × Pg | 0,0417 × 783 | 33 W |
| Potência no eixo | P = T × ω = (1 − s) × Pg | 4,15 × 180,6 | 750 W |

O que observar: com V/f constante e a mesma carga, o rotor fica sempre a mesma distância atrás do campo. A 60 Hz são 75 rpm (4,2 %); a 30 Hz, cerca de 80 rpm, que já são 8,9 %. Em vazio o escorregamento quase some (0,2 %) e as barras do rotor apagam: sem diferença de velocidade não há corrente induzida nem conjugado. Com o rotor travado, s = 100 % e f2 = 60 Hz: é a condição da partida direta.

O conjugado segue a fórmula de Kloss na faixa de trabalho (erro menor que 1 %). Com escorregamento alto o modelo soma o efeito de barra profunda da gaiola, que dá o conjugado de partida de um motor real (cerca de 1,5 × o nominal com a queda de tensão no estator); a tela mostra esse fator quando ele pesa.

### Motor por dentro (o motor da bancada aberto, girando)

O motor da bancada é o modelo CAD de um motor de indução de gaiola, com 28 peças diferentes (46 corpos, contando parafusos e pontes repetidos), reduzido a 80 % para ficar no tamanho de um motor de 1 cv. Os seis bornes e o terra ficam numa placa didática sobre a caixa de ligação.

**Clique no motor** (ou no botão **Motor por dentro**, no topo) para abri-lo. As peças sobem e se abrem no ar, sobre a mesa, e o que gira de verdade (eixo, rotor, gaiola, chaveta e ventilador) gira na rotação que o inversor estiver dando naquele momento, em câmera lenta. Mude a frequência no inversor e o motor aberto acompanha na hora.

![Motor da bancada aberto no ar, com os números das peças](guia/motor-pecas.png)

| Controle da barra | Para que serve |
|---|---|
| Montado / Meio aberto / Explodido e o controle deslizante | Abre o motor aos poucos e monta de volta |
| ☑ Números das peças | Liga e desliga os balões numerados (aparecem com o motor aberto). A escolha fica guardada no navegador |
| ☑ Campo magnético | Liga a camada do campo sobre o próprio motor: faixa vermelha (polo N) e azul (polo S) girando no furo do estator e em volta do rotor, bobinas acendendo na cor de cada fase, barras da gaiola acendendo com a corrente induzida e as letras N e S dos polos. Com o motor fechado, liga o corte junto para dar para ver |
| ☑ Corte | Corta ao meio a carcaça, as tampas e o estator; o rotor e os rolamentos ficam inteiros. Funciona com o motor montado, no lugar dele na bancada. Com o corte ligado, a placa de dados sai da frente e volta quando o corte é desligado |
| Câmera lenta 1/1, 1/6, 1/30, 1/100 | Quanto o giro é desacelerado na tela. A barra mostra a frequência, a rotação real e a rotação na tela. Na **1/1** (velocidade real) a tela, com cerca de 60 quadros por segundo, não acompanha um motor que dá quase 29 voltas por segundo: aparece o efeito estroboscópico, e o rotor pode parecer parado, lento ou girando para trás, como roda de carro em filme. É um bom gancho para explicar o estroboscópio e por que não se mede rotação a olho |
| Clicar em uma peça ou em um número | Destaca a peça e mostra o que ela é e para que serve. A ficha tem o botão **Esconder esta peça** |
| Personalizar | Abre as opções de montar a vista do seu jeito (tabela abaixo) |
| Fechar (ou Esc) | Monta o motor e volta para a bancada |
| Mover e diminuir a janela | Arraste pela linha do título para tirá-la de cima do motor; o botão **–** deixa só essa linha (o **▢** abre de novo); o canto de baixo à direita muda a largura; duplo clique no título volta ao lugar. A posição fica guardada no navegador |

Ao abrir, o motor primeiro sai para a frente e só depois sobe e se abre: a placa de bornes fica no suporte dela, com os fios ligados. Arrastar sobre as peças gira a câmera.

A **placa de dados** fica nas aletas da carcaça e acompanha a carcaça na vista explodida. Ela traz os dados do motor e os dois esquemas de ligação, com o nome e o número de cada ponta: U1 (1), V1 (2), W1 (3), U2 (4), V2 (5), W2 (6). Triângulo 220 V: 1-6, 2-4, 3-5. Estrela 380 V: 4-5-6 juntos. A rede entra em 1, 2 e 3. A placa de bornes mostra os mesmos números.

**Personalizar.** Tudo liga e desliga ao vivo, com o motor montado, meio aberto ou explodido, e as opções se combinam:

| Opção | O que faz |
|---|---|
| Prontos: Só as peças | Tudo à vista, sem campo, sem corte |
| Prontos: Peças + campo | Liga a camada inteira do campo (com o motor fechado, deixa a carcaça transparente) |
| Prontos: Só a parte elétrica | Ficam núcleo do estator, enrolamento, gaiola, núcleo do rotor e eixo |
| Prontos: Só o que gira | Ficam eixo, rotor, gaiola, chaveta, ventilador, anel elástico e V-ring |
| Prontos: Mostrar tudo | Traz de volta as peças escondidas |
| Peças (grupos) | Estrutura, Parte elétrica, Parte girante, Mancais, Ventilação, Fixação, Vedação e Ligação elétrica: clique para esconder ou mostrar o grupo |
| Campo: Polos N/S no entreferro, Bobinas por fase, Corrente nas barras, Letras N e S, Setas do fluxo | Cada parte da camada do campo liga e desliga sozinha. As setas amarelas atravessam o entreferro: saem do rotor no polo N e entram no polo S |
| Carcaça transparente | Deixa carcaça, tampas e núcleo do estator transparentes: dá para ver o campo e o rotor com o motor fechado, sem cortar |
| Peças girando | Desmarcado, congela o giro para olhar com calma |

![Motor fechado com a carcaça transparente e o campo ligado](guia/motor-transparente.png)

As escolhas de números, câmera lenta e partes do campo ficam guardadas no navegador. As peças escondidas voltam ao fechar o motor.

![Camada do campo magnético no motor aberto](guia/motor-campo.png)

Com o **campo magnético** ligado, a barra mostra a rotação do campo, a do rotor e o escorregamento. Campo e rotor são desacelerados pelo mesmo fator: o campo anda sempre um pouco à frente do rotor, na proporção exata do escorregamento. O modelo tem 36 ranhuras no estator e 28 barras na gaiola (4 polos, 3 ranhuras por polo e fase); como o enrolamento e a gaiola são peças únicas no CAD, as cores aparecem por região. As contas (ns, s, f2, conjugado) estão na tela **Campo girante**.

As três **pontes de ligação** dentro da caixa mostram o fechamento que o aluno fez nos bornes: em pé no triângulo, em linha na estrela e fora quando não há fechamento. A ficha das peças 22 e 23 diz qual é o fechamento naquele momento.

![Motor montado em corte, com o rotor girando](guia/motor-corte.png)

| Nº | Peça | Grupo | O que é e para que serve |
|---|---|---|---|
| 1 | Carcaça | Estrutura | Corpo de ferro fundido com aletas e pés. Sustenta o estator, alinha as tampas e joga para o ar o calor das perdas do motor. |
| 2 | Núcleo do estator | Parte elétrica | Pacote de chapas finas de aço-silício com as ranhuras do enrolamento. Conduz o fluxo magnético; as chapas isoladas entre si reduzem as perdas no ferro. |
| 3 | Enrolamento do estator | Parte elétrica | Bobinas de cobre esmaltado das três fases, alojadas nas ranhuras. Alimentadas pela rede ou pelo inversor, criam o campo magnético girante. As pontas vão para a placa de bornes. |
| 4 | Gaiola de esquilo | Parte elétrica | Barras de alumínio fechadas em curto por dois anéis. O campo girante induz corrente nelas (por isso "motor de indução") e essa corrente, dentro do campo, produz o conjugado. Não tem escovas nem ligação elétrica externa. |
| 5 | Núcleo do rotor | Parte elétrica | Chapas de aço-silício prensadas no eixo, com as ranhuras onde ficam as barras da gaiola. Fecha o caminho do fluxo do outro lado do entreferro. |
| 6 | Eixo | Parte girante | Aço. Leva o conjugado do rotor até a carga, apoiado nos dois rolamentos. A ponta com rasgo de chaveta recebe a polia ou o acoplamento. |
| 7 | Chaveta | Parte girante | Trava a polia ou o acoplamento no eixo e transmite o conjugado. |
| 8 | Rolamento dianteiro 6206 | Mancais | Rolamento de esferas do lado do acionamento. É o maior dos dois porque recebe o esforço da ponta do eixo (correia, acoplamento). |
| 9 | Rolamento traseiro 6205 | Mancais | Rolamento de esferas do lado do ventilador. Junto com o dianteiro mantém o rotor centrado: o entreferro tem só décimos de milímetro. |
| 10 | Tampa dianteira | Estrutura | Fecha a carcaça do lado do acionamento e aloja o rolamento dianteiro. O encaixe na carcaça é o que centraliza o rotor dentro do estator. |
| 11 | Ventilador | Ventilação | Preso na ponta traseira do eixo, sopra ar sobre as aletas da carcaça. Como gira junto com o motor, em baixa rotação com inversor ele ventila pouco: por isso a proteção de sobrecarga é mais baixa em baixa velocidade (P0157, P0158) ou usa-se ventilação independente (P0406). |
| 12 | Anel elástico | Ventilação | Anel de retenção que trava o ventilador no eixo. |
| 13 | Arruela ondulada | Mancais | Mola que dá pré-carga axial no rolamento traseiro. Tira a folga, reduz ruído e deixa o eixo dilatar com o calor. |
| 14 | Tampa traseira | Estrutura | Fecha a carcaça do lado do ventilador e aloja o rolamento traseiro. |
| 15 | Parafusos M6 das tampas | Fixação | Oito parafusos que prendem as duas tampas na carcaça. |
| 16 | Tampa defletora | Ventilação | Chapa que protege o ventilador e direciona o ar para as aletas. A grade traseira é a entrada de ar: não pode ficar obstruída. |
| 17 | Parafusos M5 da defletora | Fixação | Quatro parafusos que prendem a tampa defletora. |
| 18 | Anel V-ring | Vedação | Vedação de borracha no eixo. Impede a entrada de pó e respingos pelo rolamento (grau de proteção IP55). |
| 19 | Olhal M8 | Estrutura | Ponto de içamento para transportar o motor. |
| 20 | Caixa de ligação | Ligação elétrica | Abriga a placa de bornes, no topo da carcaça. É aqui que chegam os cabos U, V, W e o terra. |
| 21 | Parafusos M5 da caixa | Fixação | Prendem a caixa de ligação na carcaça. |
| 22 | Placa de bornes | Ligação elétrica | Seis bornes: U1, V1, W1 de um lado e W2, U2, V2 do outro, que são o começo e o fim de cada fase do enrolamento. A ordem cruzada é para as pontes de triângulo ficarem retas. |
| 23 | Pontes de ligação | Ligação elétrica | Três chapinhas de latão. Ligadas na vertical (U1–W2, V1–U2, W1–V2) fecham o motor em triângulo, para a menor tensão da placa. As três em linha, juntando W2, U2 e V2, fecham em estrela, para a maior tensão. |
| 24 | Junta de vedação | Vedação | Veda a tampa da caixa de ligação contra pó e umidade. |
| 25 | Tampa da caixa | Ligação elétrica | Fecha a caixa de ligação. Só se abre com o motor desenergizado. |
| 26 | Parafusos da tampa da caixa | Fixação | Quatro parafusos M5 que prendem a tampa da caixa de ligação. |
| 27 | Prensa-cabo M20 | Ligação elétrica | Entrada do cabo de alimentação. Aperta o cabo, veda a caixa e alivia o esforço nos bornes. |
| 28 | Placa de identificação | Estrutura | Traz os dados que vão para o inversor: potência, tensões de triângulo e estrela, corrente, rotação, frequência, cos φ e rendimento (P0399 a P0407). |

O modelo CAD original é de um motor de carcaça maior (200 mm de diâmetro); na bancada ele aparece a 80 %. Os dados elétricos continuam sendo os da placa do motor de 0,75 kW.

### Osciloscópio

Osciloscópio digital de 2 canais com **ponteiras diferenciais**: cada canal tem uma ponteira + e uma −, e nenhuma é aterrada. É assim que se mede a saída de um inversor na prática; com ponteira comum, o terra do osciloscópio fecharia curto.

![Osciloscópio na bancada medindo a saída do inversor](guia/osciloscopio.png)

| Onde pôr o canal | O que aparece |
|---|---|
| Entre duas saídas do inversor (U e V), sem filtro | Pulsos do PWM entre +Ud e −Ud, com a largura variando em forma de senoide. Em 10 ms/div aparece o envelope; em 200 µs/div, os pulsos de 5 kHz (P0297) |
| O mesmo, com o filtro ligado | A senoide fundamental, na frequência de saída e com o valor eficaz de P0007 |
| Entre U1 e V1 do motor | A mesma onda da saída do inversor |
| Entre uma saída e o PE | Pulsos entre +Ud/2 e −Ud/2 (tensão de fase com o modo comum) |
| Entre duas fases da rede | Senoide de 60 Hz, 220 V eficazes, 622 V pico a pico |
| No +24 V, no +10 V, na AI1 ou na AO1 | Linha reta no valor contínuo (a AO1 sobe e desce com a velocidade) |

Os controles funcionam no próprio osciloscópio em 3D e também na aba Medições. Nos botões giratórios: clique = um passo para mais, botão direito = um passo para menos, ou gire com a roda do mouse ou arrastando.

| Controle | Função |
|---|---|
| Tempo − / + | Tempo por divisão, de 100 µs a 100 ms |
| CH1 e CH2 − / + | Volts por divisão de cada canal, de 0,5 V a 200 V |
| Auto | Ajusta sozinho para 2 a 3 ciclos na tela e a onda ocupando boa parte da altura |
| POSIÇÃO | Desloca a onda na horizontal, de meia em meia divisão (a seta laranja no topo marca o início do ciclo) |
| RUN/STOP (Parar / Rodar) | Congela a tela; a tecla fica vermelha parada |
| FILTRO | Tira o PWM e deixa só a fundamental; a tecla acende ligada |

A tela mostra, para cada canal, a frequência, o valor eficaz e o pico a pico. Com os dois canais ligados, o CH1 fica na metade de cima e o CH2 na de baixo. O disparo é fixo no início do ciclo, então a imagem fica parada.

![Dois canais: saída filtrada a 30 Hz e rede a 60 Hz](guia/aba-osciloscopio.png)

### Monitor de corrente de partida

O botão **Corrente de partida**, no topo, abre uma janela com o gráfico da **corrente eficaz de linha** do motor, a mesma que um alicate amperímetro mostraria. Ele serve para ver o pico de corrente de cada partida e comparar a **partida direta** (rede, contatora, motor) com a **partida pelo inversor**.

![Monitor de corrente: partida direta em vermelho e partida pelo inversor em azul](guia/corrente-comparacao.jpg)

Como comparar:

1. Abra o monitor e clique em **Como comparar**. Em "Partida direta", clique em **Montar os fios** (é a montagem com contatora).
2. Ligue o disjuntor Q1 e a chave geral e aperte **S1**. A curva vermelha aparece na hora, com o pico marcado.
3. Desligue com **S2** e espere o motor parar.
4. Em "Pelo inversor", clique em **Montar os fios**. Na aba Inversor, leve a referência a 60 Hz e aperte **I**. A curva azul sobe junto com a rampa.
5. Leia os dois cartões e a frase de comparação. Repita com o **volante de inércia** ou com mais **carga** (aba Bancada).

| Na janela | O que é |
|---|---|
| Linha do topo | a corrente de agora, em ampères e em múltiplos da nominal (× In), e o maior pico já visto. **Zerar pico** apaga esse valor |
| Curva cheia | a corrente. A linha tracejada âmbar é a corrente nominal do motor (In) |
| Curva tracejada | a rotação do motor (eixo da direita). **Rotação** liga e desliga |
| Cartões | de cada partida: pico, tempo (na direta, até 95 % da rotação final; pelo inversor, o tempo da rampa, até a frequência chegar à referência), corrente e rotação de regime, rampa, carga e volante. O **×** do cartão apaga só aquela curva |
| Frase de comparação | quantas vezes o pico da direta foi maior, e o aquecimento dos enrolamentos na aceleração, ∫(I/In)² dt |
| Tempo | automático ou fixo (0,5 a 20 s). Use 1 ou 2 s para ver o começo da partida direta de perto |
| Em × In | mostra o eixo da corrente em múltiplos da nominal |
| CSV | salva as curvas num arquivo que abre no Excel |

![O começo das duas partidas, com o tempo fixo em 2 s](guia/corrente-zoom.jpg)

A curva começa sozinha quando passa corrente com o motor **parado**. Trocar os fios não apaga as curvas: cada partida nova substitui só a do mesmo tipo. Um toque curto, que nem chega a formar curva, não conta.

O que observar:

- **Partida direta:** o motor recebe a tensão toda de uma vez, parado. A corrente vai a **7,2 × In** (o Ip/In da placa: 21,5 A em triângulo, 220 V) e só cai quando ele chega perto da rotação nominal.
- **Pelo inversor:** tensão e frequência sobem juntas (V/f). O escorregamento fica pequeno o tempo todo, então a corrente fica perto da nominal ou abaixo dela.
- **Inércia e carga:** não mudam o pico da partida direta, mas aumentam o tempo com corrente alta. É isso que aquece o motor e derruba a tensão da rede.
- **Conferir a rampa.** Deixe a referência pronta (ex.: 60 Hz) antes de partir. A linha pontilhada azul marca o instante em que a frequência chegou, e as linhas **Aceleração** e **Desaceleração**, embaixo, comparam o tempo medido com o parametrizado. P0100 e P0101 valem entre 0 e a velocidade máxima (P0134): para ler exatamente P0100 no gráfico até 60 Hz, use P0134 = 60 Hz. Barra verde = no tempo; amarela = o inversor esticou a rampa, e o texto diz se foi a corrente (P0135) ou o link DC (P0151).
- **Curva antiga.** Uma curva nova só começa com o motor parado. Se você mudou P0100 depois da partida, o cartão avisa que a curva é antiga.
- **Rampa curta demais no inversor** (P0100 pequeno com o volante): a corrente sobe até a limitação (P0135) e o inversor estica a rampa.

## 10. Falhas, alarmes e CONF que a bancada provoca

| Código | Nome | Como aparece na bancada |
|---|---|---|
| F0021 | Subtensão no Link DC | Tensão de alimentação baixa ou falta de fase na entrada (Ud < 200 Vcc em 200-240 Vca). |
| F0022 | Sobretensão no Link DC | Inércia de carga muito alta ou rampa de desaceleração muito rápida (Ud > 410 Vcc em 200-240 Vca). |
| F0033 | Falha no Autoajuste | Erro nas conexões do motor: verifique a caixa de ligações e os bornes U, V e W. |
| F0048 | Sobrecarga nos IGBTs | Corrente alta na saída do inversor. |
| F0051 | Sobretemperatura nos IGBTs | Temperatura ambiente alta e corrente de saída elevada, ventilador bloqueado. |
| F0070 | Sobrecorrente/Curto-circuito | Curto-circuito entre duas fases do motor, rampa de aceleração muito curta ou partida com o motor girando sem Flying Start. |
| F0072 | Sobrecarga no Motor | Ajuste de P0156, P0157 e P0158 baixo para o motor ou carga no eixo muito alta (60 s em 1,5 x P0401). |
| F0074 | Falta à Terra | Curto para o terra em uma ou mais fases de saída. |
| F0076 | Erro de Conexão no Motor | Motor com falta de fase, desconectado ou com correntes desequilibradas. |
| F0079 | Falha Sinais Encoder | Controle vetorial com sensor (P0202 = 4) sem módulo de encoder. |
| F0091 | Falha Externa | Fiação da DIx programada para "Sem Falha Ext." aberta ou com mau contato. |
| A0046 | Carga Alta no Motor | Ajuste de P0156, P0157 e P0158 baixo para o motor ou carga no eixo alta. |
| A0047 | Carga Alta nos IGBTs | Corrente alta na saída do inversor. |
| A0050 | Temperatura Elevada no Módulo de Potência | Temperatura ambiente alta e corrente de saída elevada. |
| A0090 | Alarme Externo | Fiação da DIx programada para "Sem Alarme Ext." aberta ou com mau contato. |
| A0163 | Falha Sinal AIx 4..20 mA | Sinal de corrente na entrada analógica interrompido ou abaixo de 2 mA. |

Reset de falha: tecla **O**, uma DI programada para Reset (20), desligar e ligar, ou auto-reset (P0340). F0076 vem desabilitada de fábrica (bit 4 de P0343), como no produto.

**CONF** aparece quando a programação é incoerente; o motor não parte e P0047 diz o motivo:

| P0047 | Motivo |
|---|---|
| 1 | Duas ou mais DIx programadas para Avanço (4) |
| 2 | Duas ou mais DIx programadas para Retorno (5) |
| 3 | Duas ou mais DIx programadas para Start (6) |
| 4 | Duas ou mais DIx programadas para Stop (7) |
| 5 | Duas ou mais DIx para Sentido de Giro (8), ou Sentido de Giro junto com Avanço/Retorno |
| 6 | Duas ou mais DIx programadas para LOC/REM (9) |
| 7 | Duas ou mais DIx programadas para Acelera E.P. (11) |
| 8 | Duas ou mais DIx programadas para Desacelera E.P. (12) |
| 9 | Duas ou mais DIx programadas para 2ª Rampa (14) |
| 12 | Duas ou mais DIx programadas para Bloqueia Programação (26) |
| 13 | Duas ou mais DIx programadas para Carrega Usuário 1 (27) |
| 14 | Duas ou mais DIx programadas para Carrega Usuário 2 (28) |
| 15 | DIx programada para Avanço (4) sem DIx para Retorno (5), ou o inverso |
| 16 | DIx programada para Start (6) sem DIx para Stop (7), ou o inverso |
| 17 | Referência programada para Multispeed (8) sem DIx para Multispeed (13), ou o inverso |
| 18 | Referência programada para E.P. (7) sem DIx para Acelera E.P. (11), ou o inverso |
| 19 | Gira/Para programado para DIx (1) sem DIx para Gira/Para, Habilita Geral, Parada Rápida, Avanço ou Start |
| 20 | DI2 (P0264) programada para PTC (29) |
| 21 | P0203 em PID via AI1 e referência programada para AI1 |
| 25 | Referência programada para AI2 ou AI3 e o módulo plug-in não tem AI2 e AI3 |
| 27 | Má configuração da curva V/f (P0142 a P0147) |
| 28 | Autoajuste em andamento (P0408) |
| 30 | Start-Up Orientado está ativo |
| 31 | Controle vetorial ativo com P0409 a P0413 em zero |
| 32 | Duas ou mais DIx para o mesmo bit de Multispeed: MS2 (DI1, DI2), MS1 (DI3) ou MS0 (DI4) |
| 33 | Rampa S (P0104) com referência por entrada analógica |
| 37 | Controle VVW PM e VVW HSRM não disponível na mecânica A IP20 |
| 40 | Duas ou mais DIx programadas para JOG (10) |

## 11. Erros de ligação que a bancada acusa

![Proteção desarmada por erro de ligação](guia/erro-ligacao.png)

| Erro | O que acontece |
|---|---|
| Curto entre fases, ou fase com neutro ou terra | A proteção geral desarma e a tela diz entre quais bornes |
| 220 V em borne de comando, potenciômetro, sinaleiro ou gerador | Desarma e aponta o borne |
| Rede ligada em U, V ou W | Desarma, avisa e o inversor registra F0070 |
| Curto entre duas saídas (U com V, por exemplo) | F0070 ao dar a partida |
| Saída ligada ao PE | F0074 ao dar a partida |
| Curto no +24 V ou no +10 V | A fonte limita a corrente, a tensão cai e aparece um aviso |
| Multímetro em Ω ou continuidade com tensão no circuito | O visor mostra Err e a aba Medições explica |

Depois de corrigir, gire a chave geral de novo para rearmar.

## 12. O que é simulado e o que não é

A lista tem os **504 parâmetros** da referência rápida do manual V3.9X, todos navegáveis e graváveis pela HMI. **167** têm efeito na bancada; os demais aparecem com a etiqueta "guardado".

| Simulado | Só guarda o valor |
|---|---|
| Comando e referência por HMI, DIs, AI1, multispeed e E.P.; LOCAL/REMOTO; JOG; 2ª rampa; parada por rampa, inércia e parada rápida | Redes (serial, CAN, Profibus, Ethernet, BACnet, Bluetooth) |
| Rampas, rampa S, limites, frequência evitada, modo dormir | SoftPLC e aplicativo residente (PID interno e externo, bomba seca...) |
| Curva V/f com boost e compensações; VVW com autoajuste (P0408) | PID (P0203, P0520...) e Fire Mode |
| Limitação de corrente, regulação do link DC, frenagem CC, Flying Start | Ganhos do controle vetorial, encoder, VVW PM e HSRM |
| DO1, DO2, AO1 com as funções de fábrica e as de comparação (Fx, Ix, Tx) | AI2, AI3, entrada e saída em frequência, DI5 a DI8, DO3 a DO5 (não existem no plug-in IOS) |
| F0021, F0022, F0033, F0048, F0070, F0072, F0074, F0076, F0079, F0091; A0046, A0047, A0090, A0163; histórico de falhas; auto-reset | Relógio, HMI remota, função Copy |

O monitor de corrente mostra a corrente **eficaz**. O transitório assimétrico dos primeiros ciclos da partida direta (o pico instantâneo, que chega a passar de 10 × In) e a queda de tensão da rede durante a partida **não** são simulados. A corrente de partida segue o Ip/In da placa; a curva entre a partida e a rotação nominal é aproximada.

Pontos em que o comportamento é dedução, e não leitura direta do manual:

- **DI 37 e 38** (Liga / Ac. E.P. e De. E.P. / Desl.): 37 liga no pulso e acelera enquanto apertada; 38, com contato NF, desacelera enquanto aberta e desliga ao chegar na mínima.
- **Zona morta da AI (P0230):** inativa, a referência vai de P0133 a P0134; ativa, vale AI × P0134 e nunca abaixo de P0133.
- **Saída analógica em corrente (P0253 = 1, 2, 4, 5):** aparece como a tensão equivalente sobre 500 Ω.
- **Modelo do motor:** conjugado, corrente e escorregamento seguem a placa; não é um modelo de fabricante.
- **Tempos internos:** inicialização de 1,4 s, autoajuste de 4 s.

## 13. Usar fora do HUB

1. Copie a pasta do simulador para o PC.
2. Clique duas vezes em **INSTALAR.bat** (instala o Node.js se faltar e cria o atalho).
3. Clique duas vezes em **INICIAR_SIMULADOR.bat**: o navegador abre em `http://localhost:3053`. Os alunos da mesma rede abrem `http://IP-DO-PC:3053` e cada um recebe a sua sessão. A realidade virtual usa mais uma porta, a **8053** (HTTPS). O instalador oferece liberar as duas no firewall.
4. **TESTAR.bat** roda as verificações automáticas; a última linha deve dizer "0 falha(s)".

A simulação inteira roda no navegador. O comando `node tools/build-demo.js` gera `dist/bancada-cfw500.html`, um arquivo único que abre com dois cliques; ele precisa de internet só para baixar o three.js. O arquivo único não tem a realidade virtual: ela precisa do simulador iniciado pelo HUB ou pelo INICIAR_SIMULADOR.bat.

## 14. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| O display não acende | Q1 aberto, chave geral desligada ou falta fio entre a rede e R/S/T | Confira os seis fios da força e meça 220 V entre R e S |
| Display com SUB | Só 127 V na entrada (uma fase e o neutro) | Ligue duas ou três fases |
| A chave fecha e o motor não gira | Inversor em LOCAL | P0220 = 1 (sempre REMOTO) ou tecla LOC/REM até aparecer REM |
| Em REM o motor gira só a 3 Hz | P0222 = 1 (AI1) sem potenciômetro ligado, ou P0222 = 0 com a referência ainda na mínima | Ligue o potenciômetro ou suba a referência com as setas ▲▼ |
| A DI não ativa | Chave ligada ao +24 V com as DIs em NPN | Ligue ao GND (borne 4 ou 16) ou mude P0271 |
| Display com CONF | Programação incoerente das DIs ou da referência | Veja P0047 na aba Inversor |
| Parâmetro não aceita o valor | É cfg e o motor está girando, ou a senha está ativa | Pare o motor; ponha a senha em P0000 |
| Motor gira ao contrário | Duas fases trocadas entre U V W e U1 V1 W1 | Destroque dois fios |
| O sinaleiro não acende no relé | Faltou levar o +24 V ao comum do relé (borne 11) | Ligue 9 em 11 e use o 13 (NA) |
| A bancada desarma ao ligar | Curto ou 220 V onde não pode | Leia a mensagem vermelha, corrija e gire a chave geral |
| O multímetro mostra Err | Medindo Ω com o circuito energizado | Desligue a chave geral |
| Quero começar do zero |  | Aba Bancada: "Repor componentes e fios" ou "Apagar tudo" (só desta sessão); no inversor, P0204 = 5 |
| A bancada abriu em branco | A sua sessão está aberta em outra aba, ou esta é uma aba nova com todas em uso | Clique em "Sessão", no topo, e escolha a sua em "Abrir aqui" |
| Apareceu a montagem de outra pessoa | Aba nova continuou a última bancada livre deste navegador | Clique em "Sessão" e em "Nova sessão em branco nesta aba" |

## 15. Realidade virtual no celular

Com o celular num óculos simples (tipo VR Box), você entra no laboratório e fica diante **da bancada que montou na tela do PC**: os mesmos componentes, os mesmos fios, os mesmos parâmetros. De óculos você olha em volta, anda, **aperta botões, gira chaves, mexe no potenciômetro, usa as teclas do inversor**, lê o multímetro e o osciloscópio e abre o motor no ar, na sua frente.

![Os dois olhos: a bancada vista de dentro do óculos](guia/vr-oculos.jpg)

### O que precisa

- o simulador iniciado pelo HUB ou pelo **INICIAR_SIMULADOR.bat** (o arquivo único de `dist/` não tem a realidade virtual);
- um celular com navegador (Chrome no Android, Safari no iPhone) no **mesmo Wi-Fi** do PC;
- um óculos de encaixar o celular (VR Box, Cardboard e parecidos);
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. **Monte a bancada no PC** como sempre (ou use uma montagem pronta da aba Bancada).
2. Clique em **Realidade virtual**, embaixo, junto dos botões de vista. Abre uma janela com um QR Code.
3. Escolha na janela **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC.
4. Aponte a câmera do celular para o QR Code e abra o endereço.
5. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por celular.
6. Na tela de preparo, confira a primeira linha: **"Sua bancada do PC está aqui"**, com o número de componentes e de fios.
7. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos. No iPhone, permita **Movimento e orientação** quando ele perguntar.

![A janela do QR Code na tela do PC](guia/vr-janela-qr.png)

![A tela de preparo no celular](guia/vr-preparo.png)

### Comando pelo olhar (sem nada na mão)

Uma **mira** (um anel) acompanha o seu olhar. Quando ela chega perto de um comando, gruda nele e aparece o nome. Pare o olhar: **o anel enche em 1 segundo e aciona**. O tempo é ajustável na tela de preparo (0,6 a 2,5 s).

| O que você olha | O que acontece |
|---|---|
| Botão pulsador | Aperta e **fica apertado enquanto você olha para ele**. Tirou o olhar, soltou. É assim que se dá o pulso de partida e de parada no comando a 3 fios. |
| Chave seletora, chave geral, alavanca do disjuntor | Muda de posição uma vez. Para mudar de novo, tire o olhar e volte. |
| Botão de emergência | Aciona e trava. Olhando de novo, destrava. |
| Potenciômetro e botão do gerador de sinal | Aparecem **−** e **+** dos lados. Mantenha o olhar num deles: o valor sobe ou desce aos poucos. |
| Inversor (display ou teclas) | Abre a **HMI ampliada** na sua frente: o display grande e as nove teclas. ▲, ▼ e JOG ficam apertadas enquanto você olha (com a repetição do inversor); as outras dão um toque. |
| Multímetro | Abre o **multímetro ampliado**: o visor grande e as cinco funções. As pontas ficam onde você as deixou no PC. |
| Osciloscópio | Abre o **osciloscópio ampliado**: a tela grande, AUTO, FILTRO, RUN/STOP, tempo, posição e volts por divisão. |
| Motor | Abre o **motor no ar** (logo abaixo). |
| Os seus pés | Abre o **menu**. |

![Botão pulsador apertado pelo olhar](guia/vr-botao.jpg)

![A HMI do inversor ampliada](guia/vr-hmi.jpg)

![Potenciômetro com − e +](guia/vr-ajuste.jpg)

**Menu do olhar.** Olhe para os seus pés: aparecem seis botões. O centro é um vão, então só baixar a cabeça não escolhe nada.

| Botão | O que faz |
|---|---|
| Próximo ponto | Leva ao ponto de observação seguinte |
| Painel | Liga ou oculta o painel de informações (rede, inversor, Hz, A, rpm, multímetro). Começa oculto e fica à sua esquerda. |
| Andar / Parar | Anda para onde você olha, a passo de gente, até escolher Parar |
| Recentrar | Põe a bancada de novo à sua frente |
| Etiquetas | Liga ou oculta as etiquetas do motor, do inversor e do que está na mira |
| Abrir o motor / Fechar o motor | Vista explodida do motor, diante de você |

![O menu do olhar](guia/vr-menu.jpg)

### Comando pelo teclado ou mouse deste PC

Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. Você aponta a mira com a cabeça e **aperta Espaço para acionar**: nesse modo, só olhar não aciona nada e o menu dos pés não abre.

| No computador | O que faz |
|---|---|
| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |
| ← e → | vira o corpo 30° por toque (segurando, repete) |
| V, ou botões esquerdo e direito do mouse juntos | meia-volta (180°), sem precisar virar a cadeira |
| Espaço | clica no que está na mira |
| Enter | próximo ponto |
| C | abre e fecha a mesa de comandos |
| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |

Na prévia aberta no próprio computador (sem óculos): setas ou W A S D andam, **F** ou um clique acionam, N troca de ponto, M abre o motor, P liga o painel, R recentra, E liga as etiquetas.

**Mesa de comandos:** as teclas da HMI do inversor e os ajustes da bancada (carga, volante, eixo travado, chave S1.1) sempre à mão. Tecla **C** no computador, ou baixar um pouco a cabeça e olhar **Comandos**.

### O motor aberto na sua frente

Olhe para o motor (ou escolha **Abrir o motor** no menu). As peças saem da bancada, sobem e abrem no ar, a cerca de 1 m de você, 25 % maiores que na bancada, **girando na rotação que o inversor estiver dando** (em câmera lenta). Olhe para uma peça: ela acende, e a caixa acima do motor diz o nome e para que serve.

![O motor aberto diante de quem está de óculos](guia/vr-motor.jpg)

| Botão no ar | O que faz |
|---|---|
| Montado, Meio aberto, Explodido | O quanto o motor abre |
| Campo magnético | Polos N e S no entreferro, bobinas na cor da fase, corrente nas barras da gaiola e setas do fluxo, girando com o campo |
| Corte | Corta a carcaça, as tampas e o estator ao meio, do lado de quem olha |
| Carcaça transparente | Vê o campo e o rotor sem cortar |
| Câmera lenta | 1/30, 1/6 ou 1/100 da rotação real |
| **Fundo escuro** | Opcional. Ligado: as luzes do laboratório baixam e uma penumbra escurece o que fica atrás das peças. Desligado: o laboratório fica como estava. |
| **Explicação** | Opcional. Liga ou oculta a caixa de texto acima do motor. |
| Fechar o motor | Monta o motor de volta na bancada |

As duas opções também estão na tela de preparo do celular, e o celular lembra o que você escolheu.

![Com o campo magnético ligado](guia/vr-motor-campo.jpg)

### Pontos de observação

| Nº | Ponto | Para quê |
|---|---|---|
| 1 | De frente para a bancada | É onde você nasce: a bancada inteira à frente, a 1,6 m do painel. |
| 2 | Painel de comando, de perto | Colado na mesa, diante dos botões e das chaves. O melhor lugar para acionar pelo olhar. |
| 3 | Diante do inversor | De perto, para ver o display e abrir a HMI ampliada. |
| 4 | Motor | De perto, olhando o motor de cima: o eixo, o disco de freio e a caixa de ligação. |
| 5 | Multímetro e osciloscópio | Os dois instrumentos sobre a mesa. |
| 6 | Ao lado da bancada | De lado, vendo a profundidade do painel, os cabos e o motor por trás. |
| 7 | Do fundo do laboratório | O laboratório inteiro, com a bancada ao fundo. |

Andando, você não atravessa as paredes nem a bancada.

### A tela do PC acompanha

- **O que você aciona de óculos acontece também na tela do PC**, e o contrário: quem estiver no PC pode virar uma chave ou mudar um parâmetro e o óculos acompanha.
- **Mudou a montagem no PC** (fio, componente, tamanho do painel, tensão da rede): o óculos recebe a bancada nova em cerca de 1 segundo, sem sair da realidade virtual. A bancada volta energizada, mas o inversor reinicia, como ao religar.
- **Espelho do óculos.** Com alguém de óculos, aparece na tela do PC o botão **Ver o que o óculos vê**: a cena passa a ser desenhada da cabeça da pessoa, para a turma acompanhar no projetor. Escolher uma vista sai do espelho.
- Ligar fios, arrastar componentes e mover as pontas de prova continua sendo só na tela do PC.
- Cada aba (cada sessão) tem o seu QR Code. Dois alunos no mesmo servidor não se misturam.

![O espelho do óculos na tela do PC](guia/vr-espelho.png)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | Confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere a porta 8053 no firewall (INSTALAR.bat). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio. |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação". |
| Aparece "a conexão não é particular" | É esperado. Avançado e Continuar (iPhone: Mostrar detalhes e visitar este site). |
| Vejo duas imagens que não fecham | Ajustes do óculos: distância entre as lentes. |
| A janela diz que a realidade virtual não iniciou | A porta 8053 está em uso por outro programa; a janela mostra o motivo. |
| A tela de preparo diz "bancada de demonstração" | O celular não achou a sua bancada: a aba do PC foi fechada ou o QR Code é antigo. Abra de novo o botão Realidade virtual e leia o QR Code. |
| Aciono sem querer | Aumente o **Tempo do olhar para acionar** na tela de preparo. |
| Não consigo parar a mira num botão | Vá para o ponto **Painel de comando, de perto** (a mira gruda mais fácil de perto). |
| O motor do óculos está parado e o do PC girando (ou o contrário) | As duas simulações rodam em paralelo; ao entrar, o inversor do óculos reinicia. Dê o comando de novo (tecla I, ou abra e feche a chave). |

### O que é aproximação

- **Duas simulações em paralelo.** O óculos e o PC rodam, cada um, a mesma bancada, e trocam os comandos. Podem diferir por frações de segundo; ao soltar uma tecla da HMI, o óculos manda ao PC o que está no display, para os dois ficarem iguais.
- **Sem correção da distorção das lentes**; o campo de visão é estimado pelo tamanho da tela (dá para ajustar).
- **A cabeça só gira** (3 graus de liberdade): inclinar o corpo ou dar um passo de verdade não move a câmera. Para chegar perto, use os pontos ou ande.
- **O motor aberto, a penumbra e as luzes que baixam** são recurso de aula, não uma cena real: nenhum motor abre no ar.
- **O laboratório em volta** (paredes, armário, quadro, mesas) é cenário: só a bancada é simulada.
- **O som** é um clique ao acionar e o bipe de continuidade do multímetro, sem posição no espaço.

Testado aqui por programa, com um celular emulado. **Não foi testado com celular, óculos e controle de verdade**, nem em iPhone, nem numa rede Wi-Fi real.
