# Bancada de sensores industriais

Para quem vai aprender a **ligar, ajustar e programar sensores**: fotoelétricos, fibra óptica, indutivos e capacitivos.
São 38 modelos reais da SICK, Omron e Keyence. O CLP é um **SIMATIC S7-1200 virtual** e o Ladder é feito na própria tela.
Este simulador **não usa rede** nem CLP externo.

![A tela da bancada com a separação de metal rodando](guia/tela.png)

## 1. A bancada em uma página

| Onde | O que tem |
|---|---|
| Esteira | 1,6 m de comprimento, 12 cm/s quando o motor M1 está ligado. Um alimentador solta as peças na entrada. |
| Estações E1 a E4 | Quatro pontos para montar sensor, um a cada 25 cm, cada um com uma função na linha: **E1 chegada da peça**, **E2 contagem**, **E3 produto transparente** e **E4 seleção para o expulsor**. Dá para instalar qualquer sensor em qualquer estação, para comparar. A peça passa encostada na guia do lado dos sensores. |
| Expulsor Y1 | Cilindro pneumático depois da E4. Empurra a peça para a caixa lateral ("Separadas"). |
| Fim da esteira | Caixa azul ("Passaram"). |
| Alimentador | Magazine na entrada. Com o modo automático ligado, mostra empilhadas as duas próximas peças. |
| Painel | Fonte 24 Vcc, disjuntor Q1, S7-1200 (CPU 1212C DC/DC/DC e módulo SM 1221 de 8 entradas), réguas de bornes e canaletas. Na tampa: botoeiras B1 (LIGA, contato NA) e B2 (DESLIGA, contato NF) e sinaleiros H1 (%Q0.2), H2 (%Q0.3) e H3 (%Q0.4), que repetem a torre. |
| Sinaleiro | Torre verde, amarela e vermelha na saída da esteira. |
| Ar comprimido | Unidade de tratamento com manômetro no pé da esteira, válvula 5/2 e mangueiras até o cilindro. |

![As quatro estações vistas de cima](guia/3d-sensores.png)

![O quadro fechado: botoeiras e sinaleiros ficam na tampa](guia/3d-painel.png)

**Abrir o quadro.** O botão **Abrir quadro** (ou um clique no fecho da tampa) mostra o que está dentro: disjuntor, fonte, S7-1200, bornes, relés, contator, canaletas e o chicote que vai até a tampa. **Botões da tampa** abre uma janela com o lado de fora dela, ao vivo, para apertar B1 e B2 com o quadro aberto. Arraste a janela pelo título; **Fechar** esconde.

![Quadro aberto, com a janela que mostra a tampa por fora](guia/quadro-aberto.png)

![O S7-1200 de perto: os LEDs das entradas e saídas acompanham a simulação](guia/3d-clp.png)

A tela tem três partes:

1. **Lateral**, com as abas *Sensores* (catálogo e estações), *Ajuste* (trimpot, chave, Teach, TUNE, distância, animação de funcionamento), *Esteira* (peças e contagem) e *Missões*.
2. **Cena 3D**, com os botões de vista (geral, sensores, E1 a E4, expulsor, painel e S7-1200) e o botão **Realidade virtual** (seção 9). As botoeiras do painel 3D funcionam com o mouse.
3. **Parte de baixo**, com *Ligação elétrica* e *Programa Ladder*. Os três botões à direita mudam o tamanho: só 3D, dividido ou só a parte de baixo.

## 2. Mapa de dados: os endereços do S7-1200

A referência é o SIMATIC S7-1200: **CPU 1212C DC/DC/DC** (6ES7212-1AE40-0XB0) com um módulo **SM 1221 DI 8x24 Vcc** (6ES7221-1BF32-0XB0) à direita.
Os bornes, os endereços e os comuns seguem esse conjunto. O editor de programa é um Ladder simplificado, não é o TIA Portal. A varredura é de 20 ms.

| Endereço | Onde | O que é | Ligação |
|---|---|---|---|
| %I0.0 | CPU, DI a .0 | B1 LIGA (NA): vale 1 com o botão apertado | de fábrica |
| %I0.1 | CPU, DI a .1 | B2 DESLIGA (NF): vale 1 em repouso e 0 com o botão apertado | de fábrica |
| %I0.2 a %I0.7 | CPU, DI a .2 a .7 | Livres para sensores. Dividem o comum **1M** da CPU com as botoeiras | o aluno liga |
| %I8.0 a %I8.3 | SM 1221, bornes de cima | Livres para sensores. Comum **1M do módulo** | o aluno liga |
| %I8.4 a %I8.7 | SM 1221, bornes de baixo | Livres para sensores. Comum **2M do módulo** | o aluno liga |
| %Q0.0 | CPU, DQ a .0 | M1, motor da esteira | fixa |
| %Q0.1 | CPU, DQ a .1 | Y1, expulsor | fixa |
| %Q0.2, %Q0.3, %Q0.4 | CPU, DQ a .2 a .4 | Sinaleiro verde, vermelho e amarelo | fixa |
| %Q0.5 | CPU, DQ a .5 | Reserva | fixa |
| %M0.0 a %M0.7 | | Memórias | |
| T1 a T4 | | Temporizadores TON, de 0,1 a 999 s | |
| C1 a C4 | | Contadores CTU, até 9999 | |

Três pontos do S7-1200 que a bancada reproduz:

- Na **CPU 1212C as 8 entradas têm um comum só** (1M). Não dá para misturar PNP e NPN nelas.
- No **SM 1221 de 8 entradas há dois grupos** de 4, cada um com o seu comum. É ali que entra o sensor NPN.
- O primeiro módulo à direita da CPU recebe o endereço **%I8.0**, que é o padrão do TIA Portal.

Sem alimentação nos bornes L+ e M, a CPU apaga e as saídas caem. Em STOP as saídas também caem e o LED RUN/STOP fica amarelo.

## 3. Os sensores do catálogo

Na aba *Sensores*, clique num modelo para abrir a ficha e escolha a estação. Os filtros separam por tipo, fabricante e saída.

![Ficha de um sensor no catálogo](guia/catalogo.png)

**Fotoelétricos**

| Modelo | Fabricante | Tipo | Saída | Alcance | Ajuste |
|---|---|---|---|---|---|
| E3Z-D61 | Omron | difuso (reflexivo) | NPN | 100 mm | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-D81 | Omron | difuso (reflexivo) | PNP | 100 mm | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-D62 | Omron | difuso (reflexivo) | NPN | 1 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-D82 | Omron | difuso (reflexivo) | PNP | 1 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-R61 | Omron | retrorreflexivo (com espelho) | NPN | 4 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-R81 | Omron | retrorreflexivo (com espelho) | PNP | 4 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-T61 | Omron | de barreira (emissor + receptor) | NPN | 15 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| E3Z-T81 | Omron | de barreira (emissor + receptor) | PNP | 15 m | Trimpot de sensibilidade de 1 volta e chave L·ON / D·ON |
| PZ-G41N | Keyence | difuso (reflexivo) | NPN | 1 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G41P | Keyence | difuso (reflexivo) | PNP | 1 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G42N | Keyence | difuso (reflexivo) | NPN | 300 mm | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G42P | Keyence | difuso (reflexivo) | PNP | 300 mm | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G61N | Keyence | retrorreflexivo (com espelho) | NPN | 4,2 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G61P | Keyence | retrorreflexivo (com espelho) | PNP | 4,2 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G51N | Keyence | de barreira (emissor + receptor) | NPN | 20 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| PZ-G51P | Keyence | de barreira (emissor + receptor) | PNP | 20 m | Trimmer de sensibilidade de 1 volta (230°) e seletor L (LIGHT-ON) / D (DARK-ON) |
| WTB16P-24161120A00 | SICK | difuso com supressão de fundo | push-pull | 1 m | Teach-Turn |
| WLA16P (W16) | SICK | retrorreflexivo (com espelho) | push-pull | 10 m | Sem ajuste manual |
| WSE16P-24161100A00 | SICK | de barreira (emissor + receptor) | push-pull | 45 m | Sem ajuste manual |

**Fibra óptica**

| Modelo | Fabricante | Tipo | Saída | Alcance | Ajuste |
|---|---|---|---|---|---|
| E3X-HD11 + E32-T11R | Omron | Fibra óptica em barreira | NPN | 1,5 m | Botões UP, DOWN, MODE, L/D e TUNE (Smart Tuning de 2 pontos) |
| E3X-HD41 + E32-T11R | Omron | Fibra óptica em barreira | PNP | 1,5 m | Botões UP, DOWN, MODE, L/D e TUNE (Smart Tuning de 2 pontos) |
| E3X-HD11 + E32-D11R | Omron | Fibra óptica reflexiva | NPN | 520 mm | Botões UP, DOWN, MODE, L/D e TUNE (Smart Tuning de 2 pontos) |
| E3X-HD41 + E32-D11R | Omron | Fibra óptica reflexiva | PNP | 520 mm | Botões UP, DOWN, MODE, L/D e TUNE (Smart Tuning de 2 pontos) |

**Indutivos**

| Modelo | Fabricante | Tipo | Saída | Alcance | Ajuste |
|---|---|---|---|---|---|
| E2E-X2E1 | Omron | Indutivo | NPN | 2 mm | Sem ajuste |
| E2E-X2F1 | Omron | Indutivo | PNP | 2 mm | Sem ajuste |
| E2E-X5ME1 | Omron | Indutivo | NPN | 5 mm | Sem ajuste |
| E2E-X5MF1 | Omron | Indutivo | PNP | 5 mm | Sem ajuste |
| E2E-X10ME1 | Omron | Indutivo | NPN | 10 mm | Sem ajuste |
| E2E-X10MF1 | Omron | Indutivo | PNP | 10 mm | Sem ajuste |
| IME12-04BNSZW2K | SICK | Indutivo | NPN | 4 mm | Sem ajuste |
| IME12-04BPSZC0S | SICK | Indutivo | PNP | 4 mm | Sem ajuste |
| IME18-08BNSZW2K | SICK | Indutivo | NPN | 8 mm | Sem ajuste |
| IME18-08BPSZC0S | SICK | Indutivo | PNP | 8 mm | Sem ajuste |

**Capacitivos**

| Modelo | Fabricante | Tipo | Saída | Alcance | Ajuste |
|---|---|---|---|---|---|
| E2K-C25ME1 | Omron | Capacitivo | NPN | 3 a 25 mm (ajustável) | Ajuste de sensibilidade (parafuso) |
| E2K-C25MF1 | Omron | Capacitivo | PNP | 3 a 25 mm (ajustável) | Ajuste de sensibilidade (parafuso) |
| CM18-08BPP-EC1 | SICK | Capacitivo | PNP | 1 a 8 mm (ajustável) | Potenciômetro de sensibilidade |
| CM30-16BNP-EC1 | SICK | Capacitivo | NPN | 2 a 16 mm (ajustável) | Potenciômetro de sensibilidade |
| CM30-25NPP-EC1 | SICK | Capacitivo | PNP | 4 a 25 mm (ajustável) | Potenciômetro de sensibilidade |


**De onde vêm os dados.** Alcance, luz, tipo de saída, cores dos fios, indicadores e forma de ajuste foram tirados das
folhas de dados e manuais dos fabricantes. A ficha de cada modelo mostra a fonte. Confira sempre a folha de dados da
variante exata antes de usar o valor num projeto real.

## 4. Ligação elétrica

### 4.1 Os três fios

Todo sensor de 3 fios em corrente contínua tem as mesmas cores:

| Fio | Função | Onde ligar |
|---|---|---|
| Marrom | +V | + da fonte (24 V) |
| Azul | 0 V | − da fonte |
| Preto | Saída | uma entrada do S7-1200 |
| Branco (só em alguns) | Segunda saída, com a lógica contrária | outra entrada, se quiser usar |

A barreira tem dois cabos. O **emissor** tem só marrom e azul. Sem ele alimentado não existe feixe.

Para ligar: arraste de um borne até o outro. Ou clique num borne e depois no outro. Para tirar um fio, clique nele.
Cada fio do cabo do sensor vai a um lugar só: se você ligar de novo, o fio muda de lugar.

![Bancada de ligação com as tensões marcadas: vermelho é 24 V, azul é 0 V](guia/ligacao.png)

### 4.2 PNP ou NPN: quem decide é o comum

A entrada do S7-1200 liga quando existe 24 V entre o borne da entrada e o **comum** do grupo. Ela aceita os dois sentidos (sink/source).

![Sensor PNP: o comum das entradas vai no 0 V](guia/ligacao-pnp.svg)

![Sensor NPN: o comum das entradas vai no +24 V](guia/ligacao-npn.svg)

| Sensor | O que a saída faz quando liga | Comum do grupo | Entradas para usar |
|---|---|---|---|
| PNP | fornece +24 V no fio preto | no 0 V | %I0.2 a %I0.7 da CPU (o 1M já está no 0 V), ou um grupo do SM 1221 com o comum no 0 V |
| NPN | fecha o fio preto para o 0 V | no +24 V | SM 1221: %I8.0 a %I8.3 com o 1M do módulo no +24 V, ou %I8.4 a %I8.7 com o 2M no +24 V |
| Push-pull (SICK W16) | fornece +24 V ligado e 0 V desligado | no 0 V | qualquer uma. Com o comum no +24 V funciona invertido |

PNP e NPN **não podem dividir o mesmo grupo**. As botoeiras usam o 1M da CPU no 0 V, então sensor NPN vai para o SM 1221.
No SM 1221 os bornes de cima são o grupo do 1M e os de baixo são o grupo do 2M.

### 4.3 O que acontece quando a ligação está errada

| Erro | O que o simulador faz |
|---|---|
| Marrom e azul trocados | O sensor não liga. Os modelos do catálogo têm proteção contra inversão, então não queimam. |
| Preto ligado direto no 0 V (PNP) ou no +24 V (NPN) | Curto na saída quando o sensor liga. A proteção atua e o LED pisca. |
| Sensor PNP com o comum no +24 V | A entrada nunca liga. |
| Comum do grupo sem fio | A entrada nunca fecha o circuito. |
| + ligado no − | Curto na fonte. Tudo apaga até tirar o fio. |
| Sensor NPN numa entrada da CPU | A entrada nunca liga, porque o 1M da CPU está no 0 V. |
| Emissor da barreira sem alimentação | O receptor fica sem luz. |

Embaixo da barra de botões há uma linha de **diagnóstico** por estação. Ela diz o que falta. O botão **Gabarito** faz a
ligação certa daquele sensor numa entrada livre. Use para conferir, ou quando a aula é só sobre Ladder.

### Ligação no 3D, no próprio painel

O botão **Ligar no 3D**, em cima da cena, leva a câmera para o painel e mostra um ponto azul em cada lugar onde dá para ligar um fio.

1. Embaixo, à direita, ficam as **pontas dos cabos dos sensores**: um fio de cada cor por sensor instalado, com terminal ilhós.
2. **Clique numa ponta** (ela fica laranja) e depois **no borne de destino**: +24 V ou 0 V da fonte PM 1207, uma entrada da CPU ou do SM 1221. O fio aparece ligado de ponta a ponta.
3. O **comum** (1M, 2M) se liga do mesmo jeito: clique nele e depois no +24 V ou no 0 V da fonte.
4. **Clique num fio** para tirar. Passe o mouse num ponto para ver o nome do borne.
5. Em cima de cada cabo aparece o **diagnóstico** daquele sensor: o que falta, o que está errado, ou *Ligação correta*.

A caixa **Fios pela canaleta** escolhe como o fio aparece:

- **marcada** (de fábrica): o cabo do sensor chega por baixo, corre por dentro da canaleta aberta e entra no borne com terminal ilhós e anilha escrita (24V, 0V ou o endereço da entrada). É como fica um painel bem montado.
- **desmarcada**: o fio vai solto pela frente, de ponta a ponta. Fica feio, mas dá para seguir cada fio com o olho.

A ligação é a mesma nos dois modos: o que você liga no 3D aparece no desenho 2D, e o contrário também. As botoeiras B1 e B2 só se ligam no 2D.

![Ligação no 3D com os fios pela canaleta: um sensor PNP na CPU e um NPN no SM 1221, com o comum no +24 V](guia/ligacao-3d.png)

![A mesma ligação com os fios soltos, de ponta a ponta](guia/ligacao-3d-solto.png)

### Ligação guiada, um fio por vez

O botão **Passo a passo**, ao lado do Gabarito, ensina a ligar aquele sensor:

1. Ele tira os fios que o sensor já tinha.
2. Mostra o primeiro fio a ligar e faz os **dois bornes piscarem** no desenho.
3. Explica por que aquele fio vai ali (marrom no +24 V, azul no 0 V, preto na entrada, comum no 0 V para PNP ou no +24 V para NPN).
4. Quando você arrasta de um borne ao outro, passa para o fio seguinte. No fim, confere a ligação.

![Ligação guiada: o passo, os bornes piscando e a explicação](guia/ligacao-guiada.png)

### 4.4 Multímetro

**No quadro 2D:** clique em **Multímetro**, depois no borne da ponta vermelha e no borne da ponta preta. O aparelho
aparece desenhado no quadro, com as duas pontas de prova nos bornes clicados e a leitura no visor (e na barra). Dá para
arrastar o aparelho para ele não ficar em cima do que você quer ver.
**Mostrar tensões** pinta um anel em cada borne: vermelho para 24 V, azul para 0 V e cinza tracejado para ponto flutuando.

![Multímetro entre a saída do sensor e o 0 V](guia/multimetro.png)

Um detalhe que confunde na bancada real e está no simulador: com o sensor NPN **desligado**, o fio preto mede 24 V,
porque a própria entrada do CLP puxa o ponto para o comum.

**No painel 3D:** o botão **Multímetro 3D**, na barra de cima, leva a câmera até o painel e pendura um multímetro no
trilho, em V DC, com as duas pontas de prova soltas embaixo dele.

1. **Arraste a ponta vermelha** até um ponto azul (borne). Perto do ponto ela gruda; solte o mouse.
2. **Arraste a ponta preta** até o outro ponto, normalmente o **0 V** da fonte.
3. Leia a tensão no visor do aparelho e na faixa embaixo da tela.
4. Para medir em outro lugar, arraste a ponta de novo. Solta no ar, ela fica onde você largou e o visor volta a 0,0.
5. **Arraste o aparelho** pelo corpo amarelo para onde quiser no painel; os cabos acompanham.

Quem preferir pode só clicar nos pontos azuis: o primeiro clique leva a ponta vermelha, o segundo a preta.

![Multímetro 3D: ponta vermelha na entrada I0.2, preta no 0 V da fonte, 24 V com a peça na frente do sensor](guia/multimetro-3d.png)

Experimente a diferença entre PNP e NPN com ele: no sensor PNP a entrada mede 0 V sem peça e 24 V com peça; no NPN
(ligado no SM 1221 com o comum no +24 V), 24 V sem peça e 0 V com peça.

### 4.5 A saída por dentro

No *Estúdio do sensor*, a aba **Saída elétrica** mostra o caminho da corrente para o tipo de saída do sensor.

![Saída PNP: a corrente sai do sensor](guia/anim-saida-PNP.png)

![Saída NPN: a corrente desce pelo sensor](guia/anim-saida-NPN.png)

![Saída push-pull: o fio preto nunca fica solto](guia/anim-saida-PP.png)

## 5. As peças

| Peça | Reflete (difusa) | Brilho | Deixa passar | Fator indutivo | Fator capacitivo |
|---|---|---|---|---|---|
| Caixa de papelão | 55 % | 0 % | 0 % | — | 0,30 |
| Bloco de plástico branco | 90 % | 5 % | 0 % | — | 0,40 |
| Bloco de borracha preta | 6 % | 0 % | 0 % | — | 0,35 |
| Peça de aço carbono | 35 % | 40 % | 0 % | 1,00 | 1,00 |
| Peça de aço inox polido | 20 % | 90 % | 0 % | 0,80 | 1,00 |
| Bloco de alumínio | 50 % | 50 % | 0 % | 0,45 | 1,00 |
| Garrafa PET vazia | 8 % | 10 % | 85 % | — | 0,15 |
| Garrafa PET com água | 10 % | 10 % | 70 % | — | 0,90 |


Na aba *Esteira* você escolhe a sequência do alimentador, solta peças à mão e vê a contagem.
Na aba *Ajuste* dá para pôr uma **peça de teste** parada na frente do sensor. É assim que se ajusta.

## 6. Como cada tipo de sensor se comporta

### Ajustar o sensor no próprio 3D

Na aba *Ajuste*, o botão **Ajustar no 3D** aproxima a câmera do sensor da estação. Ali os controles funcionam com o mouse:

| Controle | O que fazer |
|---|---|
| Trimpot de sensibilidade (E3Z, PZ-G) | **Arraste** para os lados: o trimpot gira e o valor aparece em cima |
| Chave L·ON / D·ON | **Clique** para trocar |
| Teach-Turn (SICK W16) | **Arraste** para girar e mudar o corte. **Clique** para fazer o Teach com a peça na frente |
| Potenciômetro do capacitivo | **Arraste** para os lados |
| Amplificador de fibra E3X-HD | **Clique na tampa** para abrir. Depois clique nas teclas ▲ ▼ MODE L/D TUNE |

Passe o mouse em cima de um controle para ver o nome e o valor. Os mesmos ajustes continuam na aba *Ajuste*, e os dois andam juntos.

![Trimpot do E3Z ajustado no 3D](guia/ajuste-3d.png)

![Amplificador de fibra com a tampa aberta: teclas e display](guia/ajuste-3d-fibra.png)

### Testar o sensor sozinho, no estúdio

O **Estúdio do sensor** abre na aba **Testar**: uma bancada só para aquele sensor, separada da linha. Nada do que você faz ali mexe na bancada principal.

1. O sensor fica em cima de uma **mesa de bancada** (1,3 x 0,9 m, a câmera *Bancada* mostra inteira) e já vem ligado numa **fonte 24 V DC** de trilho e numa **lâmpada de teste H1**: marrom no +, azul no −, preto na lâmpada. A fonte e a lâmpada ficam numa base que dá para **arrastar** pela mesa (pegue por qualquer parte: a própria fonte, a lâmpada, a chapa ou a base; clicar na fonte sem arrastar liga e desliga). Os fios são maleáveis e acompanham: vêm pelo tampo da mesa, sobem na base e correm **por cima** dela até os bornes. A base não para em cima do sensor. Com sensor PNP a lâmpada volta para o 0 V; com NPN, para o +24 V. Clique em **Ligar a fonte 24 V** (ou na própria fonte, no 3D). Os LEDs do sensor acendem, e a H1 acende quando a saída liga.
2. Escolha o **objeto** que fica na frente do sensor (as mesmas oito peças da linha) ou *Sem objeto*.
3. Mude a **distância** no cursor ou **arrastando o objeto** no 3D, para perto ou para longe do sensor (até 350 mm). Arrastando o objeto para o lado, ele sai da frente do sensor: é o jeito de ver a saída ligar e desligar com a peça passando. Solto fora da frente, o objeto é retirado.
4. Faça o **ajuste**: trimpot, chave L·ON/D·ON, Teach, potenciômetro ou as teclas do amplificador de fibra. Dá para usar os controles da aba ou clicar e arrastar no próprio sensor em 3D (a câmera *Ajustes e LEDs* chega perto).
5. Leia o **resultado**: quanta luz voltou (ou o efeito do objeto, nos indutivos e capacitivos), se o sensor detecta, a tensão no fio preto e a entrada do CLP.

A animação em cima da aba acompanha o teste.

**Mudar as coisas de lugar na mesa.** O **kit do sensor** também se arrasta: pegue pelo sensor, pelo suporte, pelo refletor ou pelo emissor e leve para onde quiser. O suporte, o cabo, o objeto e a régua vão junto, e os fios se refazem sozinhos. O cabo sai por trás e vira para o lado da fonte, para os fios não passarem embaixo do objeto. Para levar o kit para o outro lado da fonte, siga com o mouse até passar por ela. Para **girar a câmera**, arraste o fundo; o botão **Arrumar a mesa** devolve tudo para o lugar.

![O kit do sensor levado para o outro lado da mesa, com o cabo e os fios acompanhando](guia/estudio-kit.png)

**O que se mexe na cena.** O objeto desce na frente do sensor, e a saída muda quando ele cruza o feixe. Os pontos que correm no feixe mostram o caminho da luz: a ida e, no difuso e no retrorreflexivo, a volta, mais forte quando volta mais luz. Nos indutivos e capacitivos, os anéis mostram o campo, do tamanho da distância de detecção. Isso é desenho para explicar: numa máquina real não se vê a luz andar nem o campo.

![Teste de um difuso no estúdio: fonte ligada, bloco branco a 300 mm](guia/estudio-teste.png)

![A bancada de teste do estúdio: mesa, painel perfurado, régua de tomadas, fonte e lâmpada de teste](guia/estudio-mesa.png)

O cenário é o de uma bancada de teste de verdade: mesa com manta antiestática, painel perfurado com as chaves de fenda
e a **tabela de cores dos fios**, prateleira com luminária, régua de tomadas (o cabo de força da fonte vai até ela),
multímetro e a chave de precisão do trimpot na ponta da mesa.

Os tamanhos são os reais e estão na mesma escala: o Omron E3Z tem 10,8 x 31 x 20 mm; a fonte é uma 24 V DC 5 A (120 W)
de trilho, 45 x 125 x 108 mm, tamanho típico dessa potência; o sinaleiro H1 é de 22 mm numa caixa de 42 x 55 x 40 mm.
Por isso a fonte parece grande perto do sensor: ela é mesmo umas quatro vezes mais alta.

![Teste de um indutivo: o alumínio a 4 mm não é detectado, o aço é](guia/estudio-teste-indutivo.png)

### Ver o sensor de perto

O botão **Estúdio do sensor**, na barra de cima, e o botão **Ver em 3D e como funciona**, na ficha do catálogo, abrem
o sensor sozinho, em tela cheia, fora da bancada:

- o modelo em tamanho real, preso no suporte de fixação, para girar e aproximar;
- os **nomes das partes** (lentes, LEDs, trimpot, chave, furos de fixação, conector);
- as **medidas** da folha de dados e uma régua de aço de 150 mm ao lado, para dar a escala;
- os **fios do cabo** com a cor e a função de cada um, ligados numa fonte 24 V DC e numa lâmpada de teste;
- sete câmeras prontas: *Teste*, *Sensor*, *Frente*, *Ajustes e LEDs*, *Fios do cabo*, *Conjunto* e *Bancada*;
- a lista de todos os modelos à esquerda, para trocar sem sair do estúdio.

Para sobrar mais tela para o 3D, cada janela lateral tem uma **orelha** na beirada (*◀ Modelos* à esquerda, *Teste ▶* à direita): um clique oculta, outro mostra. As caixas *Lista de modelos* e *Explicação*, na barra de cima, fazem o mesmo, e a escolha fica guardada. Na tela principal, a orelha *◀ Painel* oculta o painel da esquerda.

Se o sensor estiver instalado numa estação, os LEDs, o trimpot, a chave e a animação acompanham a bancada.

![Estúdio do sensor: SICK W16 com as partes e as medidas](guia/estudio.png)

![Os controles de ajuste vistos de cima](guia/estudio-ajuste.png)

![Os fios do cabo ligados na fonte e na lâmpada de teste](guia/estudio-fios.png)

![Barreira no estúdio: emissor, receptor e a régua entre os dois](guia/estudio-barreira.png)

Cada princípio tem uma animação. Na aba *Ajuste* ela roda ao vivo, com a peça de teste que você colocou.

O simulador trabalha com a **reserva de sinal**, igual às curvas de catálogo. Na distância nominal, com o alvo padrão e
a sensibilidade no máximo, o sinal vale 1, que é o limiar. Mais perto, cresce com o quadrado da distância.
O medidor da aba *Ajuste* mostra esse número. A faixa âmbar (0,8 a 1,2) é a zona instável.

### 6.1 Difuso (reflexivo)

A própria peça devolve a luz. Peça clara devolve muito, peça escura devolve pouco. E o fundo também devolve.

![Animação do difuso: a luz espalha na peça e uma parte volta](guia/anim-difuso.png)

![Difuso de 1 m olhando o bloco branco](guia/3d-difuso.png)

Omron E3Z-D82 (1 m), a 150 mm da peça, com o anteparo de alumínio 260 mm atrás:

| Peça na frente (150 mm) | Trimpot 100 % | Trimpot 55 % (ganho 12,6 %) |
|---|---|---|
| Nenhuma: só o fundo | 3,31 → **vê o fundo** | 0,42 → não vê |
| Papelão | 27,16 | 3,42 → **vê** |
| Plástico branco | 45,93 | 5,78 → **vê** |
| Borracha preta | 3,31 | 0,42 → não vê: o fundo devolve mais luz que a peça |
| Aço | 29,14 | 3,67 → **vê** |
| Inox polido | 36,54 | 4,60 → **vê** |
| Alumínio | 39,51 | 4,97 → **vê** |
| Garrafa vazia | 6,91 | 0,87 → não vê (perto do limiar) |
| Garrafa cheia | 7,90 | 0,99 → não vê (perto do limiar) |


Duas lições saem dessa tabela:

- No máximo, o sensor de 1 m **enxerga o fundo** e fica sempre ligado. Baixe o trimpot.
- A borracha preta devolve menos luz que o fundo. **Nenhuma posição do trimpot separa os dois.** Para isso existe a supressão de fundo.

![Sinal por distância para três peças e para o fundo](guia/grafico-difuso.png)

![Aba Ajuste de um difuso com trimpot e chave L·ON / D·ON](guia/ajuste-difuso.png)

**Ajuste do trimpot** (procedimento do manual da Keyence PZ-G, modo L·ON):

1. Com a peça na frente, gire do MIN para o MAX até o LED laranja acender. Esse é o ponto A.
2. Tire a peça. Gire do MIN para o MAX até o LED laranja acender de novo. Esse é o ponto B.
3. Deixe o trimpot no meio entre A e B. Confira que o LED verde fica aceso com e sem peça.

A chave **L·ON / D·ON** escolhe se a saída liga com luz ou sem luz.

### 6.2 Difuso com supressão de fundo (SICK WTB16P)

Corta por **distância**, e quase não depende da cor. O ajuste é o Teach-Turn. O BluePilot são os LEDs azuis.

![Animação da supressão de fundo: o ângulo de volta decide](guia/anim-bgs.png)

![WTB16P vendo a borracha preta](guia/3d-bgs.png)

1. Coloque a peça de teste na frente do sensor.
2. Clique em **Teach**. Com a peça a 120 mm, o corte vai para 138 mm.
3. O fundo está a 380 mm, depois do corte. O sensor ignora.

Com o corte assim, todas as peças do catálogo são vistas, inclusive a borracha preta.
A saída é push-pull: o fio preto (Q) liga com objeto e o branco (Q̄) liga sem objeto.

![Aba Ajuste do WTB16P](guia/ajuste-bgs.png)

### 6.3 Retrorreflexivo (com espelho)

O sensor manda a luz, o refletor devolve, e a peça corta o feixe. Use D·ON para a saída ligar com a peça.

![Animação do retrorreflexivo: o filtro polarizado barra a peça brilhante](guia/anim-retro.png)

![Retrorreflexivo com a caixa cortando o feixe](guia/3d-retro.png)

- Os modelos do catálogo são **polarizados** (MSR na Omron, P.R.O. na Keyence). Inox polido não devolve a luz como se fosse o refletor.
- O E3Z-R e o PZ-G61 pedem pelo menos 100 mm até o refletor. O SICK WLA16P não tem distância mínima.
- Peça transparente é o caso difícil. Veja o item 6.5.

### 6.4 Barreira (emissor e receptor)

É o tipo com mais reserva de sinal. A 400 mm, o E3Z-T81 trabalha com 1406 vezes o limiar.

![Animação da barreira: a peça corta o feixe](guia/anim-barreira.png)

![Barreira com a peça de aço cortando o feixe](guia/3d-barreira.png)

- Alimente os **dois** corpos.
- O ajuste *Desalinhamento do feixe* mostra o efeito de montar torto. Com 10° o sinal cai mais de 500 vezes.
- Sujeira, poeira e desalinhamento pequeno não derrubam uma barreira. É por isso que ela é a escolha para ambiente ruim.

### 6.5 Peça transparente

A garrafa PET vazia deixa passar 85 % da luz. Na barreira E3Z-T81 o sinal cai de 1406 para 1195: continua muito acima do limiar.
**A barreira não vê a garrafa**, em nenhuma posição do trimpot.

![Feixe livre e garrafa na frente, para barreira e retrorreflexivo](guia/grafico-transparente.png)

No retrorreflexivo a luz atravessa a garrafa duas vezes. No E3Z-R81 a 400 mm o sinal cai de 100 para 72,2.
Com o trimpot em 2 % (ganho de 1,1 %), o feixe livre dá 1,10 e a garrafa dá 0,79: agora o sensor vê a garrafa.
Fica no limite, e o LED verde de estabilidade apaga. O manual da Keyence diz o mesmo: se o sensor não comuta com o alvo, baixe a sensibilidade.

### 6.6 Fibra óptica (Omron E3X-HD)

O amplificador fica no trilho e só a ponta da fibra vai até a peça. O display mostra o **limiar** em verde e o **nível de luz** em vermelho.

![Animação da fibra óptica: a luz viaja dentro da fibra](guia/anim-fibra-barreira.png)

![Fibra em barreira com a garrafa PET](guia/3d-fibra.png)

Smart Tuning de 2 pontos:

1. Sem peça, aperte **TUNE**. O amplificador guarda o nível com feixe livre (3000 a 300 mm).
2. Coloque a peça e aperte **TUNE** de novo. Ele guarda o segundo nível (2550 com a garrafa vazia).
3. O limiar vai para o meio do caminho: 2775. Agora a garrafa transparente é detectada.

Se os dois níveis forem quase iguais, o ajuste é recusado. **▲** e **▼** mexem no limiar à mão. **L/D** troca Light-ON por Dark-ON. **MODE** cancela.

![Aba Ajuste do amplificador de fibra](guia/ajuste-fibra.png)

### 6.7 Indutivo

Só enxerga metal, e o alcance depende de **qual** metal. Os fatores de redução são os valores de referência da SICK:
aço 1, inox cerca de 0,8, alumínio cerca de 0,45.

![Animação do indutivo: o metal derruba a oscilação](guia/anim-indutivo.png)

![Indutivo M18 com a peça de inox](guia/3d-indutivo.png)

| Sensor | Rosca | Sn | Aço | Inox polido | Alumínio |
|---|---|---|---|---|---|
| E2E-X2F1 | M12 faceado | 2 mm | 2,0 mm | 1,6 mm | 0,9 mm |
| E2E-X5MF1 | M12 não faceado | 5 mm | 5,0 mm | 4,0 mm | 2,2 mm |
| E2E-X10MF1 | M18 não faceado | 10 mm | 10,0 mm | 8,0 mm | 4,5 mm |
| IME12-04BPSZC0S | M12 faceado | 4 mm | 4,0 mm | 3,2 mm | 1,8 mm |
| IME18-08BPSZC0S | M18 faceado | 8 mm | 8,0 mm | 6,4 mm | 3,6 mm |


![Alcance por material](guia/grafico-indutivo.png)

Exemplo para a aula: IME18 (Sn 8 mm) com 4 mm de folga vê aço e inox, e **não** vê alumínio (3,6 mm). Baixe a folga para 3 mm e ele passa a ver.
A meia esfera verde no 3D é o alcance nominal. Ela fica laranja quando o sensor detecta.

![Aba Ajuste de um indutivo: o único ajuste é a folga](guia/ajuste-indutivo.png)

### 6.8 Capacitivo

Enxerga quase tudo, com alcances diferentes: metal e água muito, plástico e papelão pouco. O ajuste é o potenciômetro.

![Animação do capacitivo: a peça aumenta a capacitância](guia/anim-capacitivo.png)

![Capacitivo vendo a garrafa com água](guia/3d-capacitivo.png)

- No máximo (25 mm), o E2K-C detecta a **estrutura da esteira**, que está 20 mm atrás da peça. A saída fica sempre ligada. Baixe o potenciômetro.
- Com o ajuste em 11,8 mm e 5 mm de folga:

| Peça | Fator | Alcance com o ajuste em 11,8 mm | Com 5 mm de folga |
|---|---|---|---|
| Papelão | 0,30 | 3,5 mm | não detecta |
| Plástico branco | 0,40 | 4,7 mm | não detecta |
| Borracha preta | 0,35 | 4,1 mm | não detecta |
| Aço | 1,00 | 11,8 mm | **detecta** |
| Inox polido | 1,00 | 11,8 mm | **detecta** |
| Alumínio | 1,00 | 11,8 mm | **detecta** |
| Garrafa vazia | 0,15 | 1,8 mm | não detecta |
| Garrafa cheia | 0,90 | 10,6 mm | **detecta** |


É assim que se separa garrafa cheia de garrafa vazia: o capacitivo enxerga a água através do plástico.

![Aba Ajuste de um capacitivo](guia/ajuste-capacitivo.png)

## 7. Programa Ladder

![Editor Ladder com o programa de separação rodando](guia/ladder.png)

### 7.1 Como montar

O editor tem a cara do editor LAD do TIA Portal: bloco **Main [OB1]**, barra de **Favoritos**, **networks** numerados com
título, barra de energia só à esquerda, endereço (`%I0.0`) e nome da variável (`"B1_Liga"`) em cima de cada elemento,
caixas **TON** e **CTU** com os pinos. Com a CPU em RUN, o que conduz fica **verde contínuo** e o que não conduz fica
**azul tracejado**, como na monitoração do TIA.

1. Clique em **Inserir network**.
2. Arraste um contato dos Favoritos até um **+** do network. Ou clique no **+**.
3. Clique no contato para escolher o endereço. A lista mostra o que está ligado em cada entrada da CPU e do SM 1221.
4. Clique na instrução de saída (à direita) para escolher o tipo e o endereço. Ou arraste uma bobina ou caixa dos Favoritos até ela.
5. Para fazer um **OU**, clique no contato e em **+ Ramo em paralelo**.
6. As setas ▲ ▼ mudam a ordem dos networks. O ✕ apaga o network.

![Janela de edição de um elemento](guia/ladder-editar.png)

| Bloco | O que faz |
|---|---|
| Contato aberto (NA) | Conduz quando o endereço vale 1 |
| Contato fechado (NF) | Conduz quando o endereço vale 0 |
| Borda de subida (P) | Conduz por uma varredura, no instante em que o endereço vai de 0 para 1 |
| Bobina | Copia o resultado do network para Q ou M |
| Liga e mantém (S) / Desliga (R) | Liga ou desliga Q ou M, e fica assim |
| Temporizador TON | Conta enquanto o network conduz. O contato T fecha quando chega no tempo |
| Contador CTU | Soma 1 a cada subida do network. O contato C fecha quando chega no valor |
| Zera contador | Zera o contador enquanto o network conduz |

Com a CPU em RUN, o que conduz fica **verde**. As mudanças valem na hora. Os endereços aparecem como no TIA Portal: %I0.2, %Q0.0, %M0.0.
Se a mesma bobina aparece em dois networks, a barra avisa: vale a do último network.

### 7.2 Programas prontos

O seletor **Carregar um programa pronto** tem quatro exemplos:

| Programa | O que ensina |
|---|---|
| Liga e desliga a esteira (selo) | Selo com B1, B2 e Q0.0 |
| Sensor acende o sinaleiro | Testar a ligação e o ajuste de um sensor em %I0.2 |
| Contar peças e parar no lote | CTU, contato do contador e zerar |
| Separar as peças de metal | Borda, memória, dois temporizadores e o expulsor |

### 7.3 A separação de metal, network a network

Sensor indutivo na **E4**, ligado em **%I0.2** (use o botão Gabarito, ou ligue o preto no borne .2 da CPU).

| Network | Lógica | Por quê |
|---|---|---|
| 1 | (I0.0 OU Q0.0) E I0.1 → Q0.0 | Selo da esteira. B2 é NF, por isso contato aberto em I0.1 |
| 2 | borda de I0.2 → liga M0.0 | Guarda o pedido no instante em que o metal chega na E4 |
| 3 | M0.0 E Q0.0 → TON T1 de 1,8 s | Espera a peça andar até o expulsor. Só conta com a esteira rodando |
| 4 | T1 → Q0.1 | Avança o expulsor |
| 5 | T1 → TON T2 de 0,4 s | Tempo do golpe |
| 6 | T2 → desliga M0.0 | Apaga o pedido. T1 e T2 zeram e o expulsor recua |

De onde sai o 1,8 s: da E4 até o expulsor são 22 cm. A 12 cm/s isso dá 1,83 s.

**Velocidade da esteira.** Na aba *Esteira* há um ajuste de 3 a 30 cm/s (de fábrica, 12 cm/s). Mudou a velocidade, mudou o tempo de viagem: a aba mostra a conta, e o PT do T1 precisa acompanhar. A 24 cm/s, por exemplo, o tempo cai para 0,9 s; com o PT ainda em 1,8 s o expulsor avança tarde e o metal passa direto. É um bom exercício: mudar a velocidade e corrigir o programa. Numa máquina real, esse ajuste é de um inversor de frequência no lugar do contator K1.
O sensor vê a frente da peça, e o expulsor precisa pegar o meio. Por isso o tempo fica um pouco abaixo da conta.
As peças entram a cada 35 cm, então só existe um pedido de cada vez.

![O expulsor mandando uma peça de aço para a caixa lateral](guia/3d-expulsor.png)

Teste feito no núcleo: 2 minutos de esteira com as 8 peças na sequência. Todo aço e inox foi para a caixa lateral.
Nenhuma outra peça foi expulsa. O alumínio passou direto, porque com 4 mm de folga o IME18 não o enxerga.

## 8. Missões

Onze exercícios em sequência, do fio marrom até a separação por tipo de peça. Cada um tem uma **Dica**.
O progresso fica guardado no navegador.

![As missões](guia/missoes.png)

| Missão | O que treina |
|---|---|
| 1 a 3 | Fonte, alimentação do sensor, sinal até a entrada |
| 4 | NPN no SM 1221, com o comum no +24 V |
| 5 | Peça preta contra fundo claro |
| 6 | Barreira e alimentação do emissor |
| 7 | Peça transparente |
| 8 e 9 | Selo e contador |
| 10 | Separar o metal |
| 11 | Garrafa cheia ou vazia com capacitivo |

## 9. Realidade virtual no celular

Com um celular e um óculos tipo VR Box, o aluno fica **dentro do laboratório**: vê a mesma bancada que está aberta no PC, ao vivo, chega perto e **mexe nela pelo olhar**.
A turma acompanha pelo projetor, com o botão **Ver o que o óculos vê**.

![O que aparece no celular: uma imagem para cada olho](guia/vr-dois-olhos.jpg)

### 9.1 O que precisa

- Um celular com giroscópio (Android ou iPhone) e um óculos tipo VR Box ou Cardboard.
- O celular no **mesmo Wi-Fi** do computador.
- O simulador aberto pelo **HUB** ou pelo **`INICIAR_REALIDADE_VIRTUAL.bat`**. Esse arquivo precisa do Node.js: rode o `INSTALAR.bat` uma vez.
- As portas **3360** e **8360** liberadas no firewall do Windows (o `INSTALAR.bat` pergunta).
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

Aberto com dois cliques no arquivo (`INICIAR_SIMULADOR.bat`), o simulador funciona como sempre, mas não há servidor para o celular se ligar: o botão **Realidade virtual** só mostra um aviso.
A bancada guardada num jeito de abrir não aparece no outro (o navegador guarda cada endereço separado).

### 9.2 Como entrar

1. No PC, clique em **Realidade virtual**, na barra de vistas da cena 3D. Abre uma janela com um QR Code.
2. Escolha como a pessoa vai comandar: **pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com certificado próprio. No Android, toque em **Avançado** e **Continuar**. No iPhone, **Mostrar detalhes** e **visitar este site**. Aparece uma vez.
5. Na tela de preparo, confira os avisos (bancada ligada, cena carregada, comandos liberados) e toque em **Entrar com o óculos**.
6. Deite o celular e encaixe no óculos.

Sem óculos também funciona: toque em **Ver sem óculos** e mova o celular para olhar em volta.

![A janela do PC, com o QR Code e a chave do professor](guia/vr-janela.png)

![A tela de preparo, no celular](guia/vr-preparo.png)

**Deixe a tela do simulador aberta e visível no PC.** É ela que roda a simulação. Minimizada ou em outra aba, a bancada do óculos para.

### 9.3 Andar e escolher

**Pelo olhar (sem nada na mão):** olhe para os seus pés. Aparece um menu com seis botões. Ficar olhando um botão por 1 segundo escolhe.

| Botão | O que faz |
|---|---|
| Próximo ponto | Leva ao próximo ponto de observação |
| Painel | Mostra ou esconde o painel de informações (fonte, CLP, esteira, saída de cada sensor, contagem). Ele fica à esquerda: vire um pouco a cabeça |
| Andar / Parar | Anda para onde você olha, até escolher Parar. Não atravessa a esteira, o painel elétrico nem as paredes |
| Recentrar | Põe a cena de volta à sua frente |
| Etiquetas | Mostra ou esconde as etiquetas das estações e do S7-1200 |
| Multímetro | Pega ou guarda o multímetro |

![O menu do olhar, aos pés](guia/vr-menu.jpg)

**Pelo teclado ou mouse deste PC:** ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos. A cabeça continua girando a câmera.

| Botão (nos controles mais comuns) | O que faz |
|---|---|
| A | Próximo ponto |
| B | Painel de informações |
| C (ou X) | Aciona na hora o que está na mira |
| D (ou Y) | Recentrar |
| Gatilho esquerdo | Ponto anterior |
| Gatilho direito, segurado | Correr |

Com o controle, o olhar de 1 segundo também aciona. No computador, para testar: setas ou W A S D andam, Enter troca de ponto, F aciona, M pega o multímetro, P mostra o painel, R recentra, E esconde as etiquetas e Esc sai.

Tocar na tela, a qualquer momento, mostra **Próximo ponto**, **Recentrar** e **Sair**.

### 9.4 Mexer na bancada pelo olhar

No centro da imagem há uma mira. Chegue perto (até 1,5 m, a distância do braço), ponha a mira no alvo e espere 1 segundo: o arco verde enche e o alvo é acionado.
De longe aparece **chegue mais perto** e nada acontece. Continuar olhando não repete: para acionar de novo, desvie o olhar e volte.

| Olhe para | O que acontece |
|---|---|
| Botoeira **B1** ou **B2** | Um toque no botão, como o clique do mouse |
| Disjuntor **Q1** | Liga ou desliga a fonte de 24 V |
| Um **sensor** (ou o amplificador de fibra) | Abre o quadro de ajuste daquele sensor |
| O **multímetro** amarelo, no painel | Pega o multímetro. Olhar de novo guarda |

O que você aciona acontece **de verdade na bancada do PC**, e a tela de lá mostra um aviso "Pelo óculos: …".

**Quadro de ajuste.** Mostra o modelo, o valor atual e se a saída está ligada. Os botões são os ajustes que aquele sensor tem: sensibilidade, alcance, corte, chave L/D, Teach ou as teclas do amplificador (TUNE, limiar, MODE, L/D). Ficar olhando um botão de **+** ou **−** repete o passo. **Fechar** fecha; olhar para fora por uns 2 segundos também.

![O quadro de ajuste de um sensor, aberto pelo olhar](guia/vr-ajuste.jpg)

**Multímetro.**

1. Vá ao ponto **Bornes do S7-1200, de perto**.
2. Olhe 1 segundo para o multímetro (ou escolha **Multímetro** no menu). Aparecem pontos azuis nos bornes.
3. Olhe 1 segundo para um ponto: vai a ponta **vermelha**.
4. Olhe para outro ponto: vai a ponta **preta**. A leitura aparece junto do multímetro.
5. Daí em diante a preta fica e a vermelha muda de ponto, como numa medição de verdade com a preta no 0 V.

![Multímetro pelo olhar: ponta vermelha no +24 V, preta no 0 V](guia/vr-multimetro.jpg)

**O que o óculos não faz:** não põe nem tira fio, não instala sensor, não mexe no programa Ladder e não zera nada. Isso continua na tela do PC.

### 9.5 A chave do professor

Na janela do QR Code há a caixa **Quem está de óculos pode comandar a bancada**. Ela vem marcada.
Desmarcada, quem está de óculos continua vendo tudo e usando o multímetro, mas não aciona botoeira, disjuntor nem ajuste. Vale para todos os óculos ligados, na hora.

### 9.6 Pontos de observação

| Nº | Ponto | Para quê |
|---|---|---|
| 1 | Visão geral da bancada | É onde a pessoa começa: a bancada inteira à frente |
| 2 | Painel elétrico (botoeiras e sinaleiros na tampa) | Alcança as botoeiras B1 e B2, o disjuntor Q1 e o multímetro |
| 3 | Bornes do S7-1200, de perto (para o multímetro) | Bem de perto, para pôr as pontas do multímetro |
| 4 | Estações E1 e E2, de perto | Alcança os sensores das estações E1 e E2, para ajustar |
| 5 | Estações E3 e E4, de perto | Alcança os sensores das estações E3 e E4, para ajustar |
| 6 | Expulsor e caixas | O cilindro empurrando a peça e as duas caixas |
| 7 | Do alto | A linha inteira vista de cima |
| 8 | Carona na peça | Acompanha a peça na esteira e vê o feixe de cada sensor bater nela. Na carona não se aciona nada |

Em qualquer ponto dá para sair andando. A carona acompanha a peça da entrada até antes do expulsor.

### 9.7 Mostrar para a turma

Com um celular ligado, o botão **Ver o que o óculos vê** (na janela e na barra de vistas) põe a cena 3D do PC na cabeça de quem está de óculos, ao vivo. Uma faixa mostra em que ponto a pessoa está. Qualquer botão de vista sai do espelho.

O espelho mostra a cena e para onde a pessoa olha. A mira, o quadro de ajuste, os avisos e as pontas do multímetro só aparecem no óculos.

![A tela do PC mostrando o que o óculos vê](guia/vr-espelho.png)

### 9.8 Problemas com a realidade virtual

| O que acontece | O que fazer |
|---|---|
| O botão diz que a realidade virtual não funciona | O simulador foi aberto pelo arquivo. Abra pelo HUB ou pelo `INICIAR_REALIDADE_VIRTUAL.bat` |
| A janela diz que a realidade virtual não iniciou | A porta 8360 está em uso por outro programa. A janela mostra o motivo |
| O celular não abre o endereço | Confira se está no mesmo Wi-Fi. Escolha outro endereço na lista da janela. Libere as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio |
| Aparece "a conexão não é particular" | É esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por `http://`, digitada à mão. Use o QR Code. No iPhone, permita "Movimento e orientação" quando perguntar |
| Vejo duas imagens que não fecham | Na tela de preparo, Ajustes → distância entre as lentes |
| A bancada do óculos parou | A tela do simulador no PC foi minimizada ou está em outra aba. Deixe-a visível |
| Olho para o botão e nada acontece | Chegue mais perto (até 1,5 m). Se aparecer "o professor desligou os comandos", marque a caixa na janela do QR Code |
| "A tela do PC não respondeu" | Possível causa: o PC está sobrecarregado e demorou mais de 2,5 s. Tente de novo; se repetir, em **Imagem**, escolha *leve* |
| É difícil acertar um borne com o multímetro | Use o ponto **Bornes do S7-1200, de perto** e apoie a cabeça. Os bornes são pequenos de verdade |
| A realidade virtual está "com a outra janela" | O simulador está aberto duas vezes no PC. Feche uma |

### 9.9 O que é aproximação na realidade virtual

- A cabeça só gira (giroscópio). Para andar, use o menu, o controle ou os pontos de observação.
- O estado da bancada chega ao óculos 20 vezes por segundo.
- Não há correção da distorção das lentes. Nos óculos comuns isso curva um pouco as bordas.
- As pontas do multímetro postas pelo óculos não aparecem na tela do PC, nem no espelho.
- O comando do óculos passa pela tela do PC. Em rede ou PC lento, pode levar uma fração de segundo.
- Os testes foram feitos com um celular emulado no computador. Com celular, óculos e controle de verdade, o primeiro teste é o seu.

## 10. Usar no HUB

1. Abra o HUB e clique no cartão **Bancada de sensores industriais**.
2. Não há rede para configurar. O cartão não pede IP.
   A realidade virtual (seção 9) usa a porta 8360, além da 3360 da tela.
3. O que você monta (sensores, fios, ajustes e programa) fica guardado na pasta `data` do simulador.
4. **Restaurar original**, no HUB, apaga essa pasta e as missões cumpridas.

### Abrir sem o HUB, com dois cliques

O simulador inteiro está num arquivo só: **`bancada-sensores.html`**. Dê dois cliques nele (ou em `INICIAR_SIMULADOR.bat`, que faz o mesmo) e ele abre no navegador.
Não precisa de Node, de instalação nem de internet. Dá para copiar só esse arquivo para um pen drive, outro computador ou um tablet.

- A simulação (sensores, circuito elétrico, CLP e esteira) roda dentro da página.
- O que você fez (sensores instalados, fios, ajustes e programa Ladder) fica guardado **no navegador daquele computador**. Em outro computador, ou em outro navegador, a bancada começa do zero.
- No HUB, o botão *Restaurar original* apaga o que foi guardado.
- Use um navegador atual (Edge, Chrome ou Firefox).
- A **realidade virtual** não funciona nesse jeito de abrir. Para ela, use o HUB ou o `INICIAR_REALIDADE_VIRTUAL.bat` (seção 9).

## 11. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Nada acende | Fonte desligada | Clique na chave da fonte, na bancada de ligação |
| S7-1200 apagado com a fonte ligada | Faltam os fios de L+ e M | Botão **Ligação de fábrica** |
| Sensor NPN não aciona a entrada da CPU | O 1M da CPU está no 0 V por causa das botoeiras | Leve o sensor para o SM 1221 e ponha o comum do grupo no +24 V |
| O sensor acende, mas a entrada não | Comum do grupo no potencial errado, ou sem fio | Leia o diagnóstico da estação. PNP pede comum no 0 V, NPN no +24 V |
| Sensor difuso sempre ligado | Está vendo o fundo | Baixe o trimpot, aproxime o sensor ou use supressão de fundo |
| Capacitivo sempre ligado | Sensibilidade alta demais | Baixe o potenciômetro |
| Barreira sem luz | Emissor sem alimentação ou feixe desalinhado | Ligue o cabo do emissor e zere o desalinhamento |
| O 3D está lento ou travando | Placa de vídeo fraca ou tela muito grande | Deixe **Imagem** em *automática*: o simulador diminui sozinho a resolução do 3D e, se não bastar, desliga as sombras de contato. Se ainda estiver lento, escolha *leve* |
| O 3D ficou menos nítido depois de um tempo | A imagem *automática* reduziu a resolução porque o computador não deu conta | Escolha *alta* para fixar a qualidade máxima (pode ficar mais lento) |
| A esteira não liga com B1 | CPU em STOP ou programa sem o network da esteira | Ponha em RUN (botão verde do editor Ladder) e carregue o programa do selo |
| O expulsor erra a peça | Tempo do T1 errado ou sensor em outra estação | O exemplo foi feito para o sensor na E4 |
| LED da saída piscando | Curto na saída | Tire o fio preto do potencial fixo |
| Quero começar do zero | | **Restaurar original**, no HUB |

## 12. O que é dado de catálogo e o que é aproximação

**De catálogo:** alcance nominal, distância mínima, alvo padrão, tipo de luz, polarização, tipo de saída, cores e funções dos fios,
indicadores, forma de ajuste, Sn dos indutivos, distância segura de 0,81 Sn, fatores de redução do aço, inox e alumínio.

**Aproximação didática:**

- A lei do quadrado da distância para o sinal óptico. As curvas reais de cada modelo têm outro formato.
- A curva do trimpot (de 1 % a 100 % do ganho).
- O efeito do desalinhamento.
- A refletância e a transparência das peças, fora o branco (90 %) e o preto (6 %).
- Os fatores das peças para o capacitivo.
- A escala do display do amplificador de fibra (a conta do Smart Tuning segue o manual, os números do display não).
- A distância das fibras E32-T11R e E32-D11R veio da página de especificação da Omron para esse par. Confira no catálogo do seu amplificador.
- No SICK W16, a função de cada pino (Q no pino 4 e Q̄ no pino 2) segue o padrão da família. Confira a variante.

**S7-1200:** modelos, dimensões, bornes da CPU, comum único das 8 entradas da CPU e endereço %I8.0 do primeiro módulo seguem o equipamento real.
Os dois grupos do SM 1221 (4 entradas por comum) estão como no manual do S7-1200: confira o esquema de ligação da sua versão.
A aparência do S7-1200 no 3D (cinza-azulado, marca em verde-azulado, bornes pretos) e a do editor Ladder seguem as fotos de referência do equipamento e do TIA Portal, mas são desenhos feitos por código. A fonte **PM 1207** (24 V DC, 2,5 A) e o disjuntor Q1 estão com as medidas reais; os impressos da PM 1207 são aproximados.
O programa **não** é o TIA Portal: os temporizadores e contadores usam nomes curtos (T1, C1) no lugar dos blocos IEC com DB,
não há blocos de função nem tabela de variáveis, e o RUN/STOP é um botão no editor. O 3D é modelado por código, sem os arquivos CAD dos fabricantes.

![O motorredutor da esteira](guia/3d-motorredutor.jpg)

**Motorredutor e laboratório:** o motor da esteira é o de indução do desenho do Samuel, em escala de carcaça 56, num redutor de rosca sem-fim genérico (redução 1:30). A bancada de eletrônica, o armário e o quadro de ferramentas são só cenário.

**Não está simulado:** PROFINET, entradas analógicas da CPU, IO-Link, temporização interna dos sensores, interferência entre sensores vizinhos, tempo de resposta,
sensores de 2 fios e de corrente alternada, modos de potência do E3X-HD e as funções do menu MODE.
