# Válvula de controle com posicionador

Guia do simulador da válvula de controle globo 3/4" com atuador pneumático de diafragma e posicionador eletropneumático 4–20 mA.

![Tela do simulador](guia/01-tela.jpg)

## 1. O que tem

| Parte | O que é |
|---|---|
| Válvula | Globo 3/4", classe 150, corpo WCB, flangeada, curso de 3/4" (19,05 mm) |
| Atuador | Diafragma com retorno por mola: o ar abre, a mola fecha (falha fecha) |
| Posicionador | Eletropneumático linear, simples ação, entrada 4–20 mA (tipo YT-1000L) |
| Ar | Filtro regulador com manômetro e manômetro na saída OUT1 |
| Sinal | Calibrador de malha 4–20 mA na bancada ou CLP por Modbus TCP |
| Processo | Skid industrial de água: tanque TQ-101, bomba B-101, FIT-101, PI-101 e PI-102, bloqueios e bypass, painel QC-101 com IHM |
| Realidade virtual | A fábrica inteira no celular com óculos, com a válvula gigante em corte |
| Aula | 12 passos guiados, 6 missões conferidas, 11 falhas e falha surpresa |

O skid e a fábrica não existem na bancada real. Eles estão aqui para mostrar o efeito da válvula no processo.

## 2. Primeiros passos (5 minutos)

1. Aba **Operar** → **Abrir rede de ar**. O regulador marca 1,40 kgf/cm².
2. No calibrador, clique em **12**. A haste sobe até 50 % (9,5 mm na régua).
3. Clique em **Corte** no topo e depois na vista **Corpo**. Mude o sinal e veja o obturador.
4. **Ligar bomba**. A vazão aparece no FIT-101 e nos instrumentos.
5. Aba **CLP** → **Ajuste rápido: demonstração**. Um CLP interno passa a controlar a vazão.

Dá para clicar nas peças no 3D: registro amarelo do ar, botão do regulador, tampa do posicionador, zero, span, trava, chave A/M, botoeira e teclas do calibrador.

| Tecla | Faz |
|---|---|
| P | Oculta e mostra tudo que fica sobre o 3D |
| C / X / E | Corte / Raio-X / Etiquetas |
| 0 a 9 | Vistas da câmera (9 = fábrica, 0 = painel do CLP) |
| ↑ ↓ | Sinal ±0,1 mA |
| PgUp PgDn | Sinal ±4 mA (25 %) |

No HUB, a tela abre na porta **3440** e a realidade virtual usa a **8440**.

## 3. A válvula e o atuador

![Válvula](guia/02-valvula.jpg)

O corpo globo tem a passagem em "S". A água entra por baixo da sede e o obturador regula a abertura.

![Corte do corpo](guia/04-corte-corpo.jpg)

No atuador, o ar entra por baixo do diafragma e vence a mola. A faixa da mola é de 0,2 a 1,0 kgf/cm².

| Sinal | Posição | Pressão em OUT1 | Força do ar (200 cm²) |
|---|---|---|---|
| 4 mA | 0 % | até 0,2 kgf/cm² | até 40 kgf |
| 12 mA | 50 % | 0,6 kgf/cm² | 120 kgf |
| 20 mA | 100 % | 1,0 kgf/cm² | 200 kgf |

![Corte do atuador](guia/05-corte-atuador.jpg)

## 4. O ar

1. A rede chega a 7 kgf/cm².
2. O filtro regulador limpa o ar e baixa a pressão.
3. O manual do posicionador pede de 1,4 a 7,0 kgf/cm², sempre acima do fim da faixa da mola.

Com o regulador em 0,7 kgf/cm², a válvula para em cerca de 62 %.

## 5. O posicionador

![Posicionador aberto](guia/03-posicionador.jpg)

| Peça | Função |
|---|---|
| Motor de torque | Transforma a corrente em força sobre a palheta |
| Bico e palheta | Geram a contrapressão que comanda o relé |
| Relé piloto | Amplifica: manda ar do suprimento para OUT1 ou descarrega |
| Alavanca e mola de realimentação | Informam a posição real da haste |
| Zero | Ponto de partida com 4 mA |
| Span e parafuso de trava | Curso total com 20 mA |
| Chave A/M | Em M, o suprimento vai direto ao atuador |
| Orifício | Reduz a vazão de ar para atuador pequeno e acaba com a oscilação |

A aba **Posicionador** tem o esquema vivo, com corrente, erro e pressões.

![Esquema vivo](guia/10-esquema.jpg)

### Calibrar zero e span

1. Abra a rede de ar e confira 1,4 kgf/cm².
2. Abra a tampa do posicionador.
3. Ponha 4 mA. Gire o **zero** até a válvula fechar, no limite de começar a abrir.
4. Ponha 20 mA. Solte a **trava** e ajuste o **span** até 100 % (19 mm).
5. Volte a 4 mA e confira o zero. Repita os passos 3 e 4 até os dois baterem.
6. Aperte a trava e feche a tampa.

Para treinar, use **Descalibrar (treino)**.

### Tabela de 5 pontos

![Tabela de calibração](guia/09-tabela.jpg)

1. Pare em 4, 8, 12, 16 e 20 mA subindo.
2. Em cada ponto, espere a haste parar e clique em **Anotar ponto**.
3. Desça parando em 16, 12, 8 e 4 mA e anote.
4. A tabela é aprovada com erro e histerese até ±1 %.

## 6. Como ligar

![Ligações](guia/11-ligacoes.jpg)

| De | Para | Tipo |
|---|---|---|
| Rede | IN do filtro regulador | Mangueira |
| OUT do filtro regulador | SUP do posicionador | Mangueira |
| OUT1 do posicionador | Atuador | Mangueira |
| Calibrador (+) | Borne + do posicionador | Fio vermelho |
| Calibrador (−) | Borne − do posicionador | Fio preto |

Na aba **Ligações**, clique em um ponto e depois em outro. Clique na linha para soltar. **Soltar tudo** deixa a bancada para montar do zero.

| Erro de ligação | O que acontece |
|---|---|
| SUP e OUT1 trocados | A válvula não abre e o ar sai pelo escape do relé |
| Regulador direto no atuador | Carga manual: a válvula abre com a pressão do regulador |
| Polaridade invertida | Há corrente, mas a válvula não responde |
| Laço aberto | 0 mA, válvula fechada |
| Saída do regulador sem mangueira | Ar escapando e consumo alto |
| Rede direto no atuador | O simulador recusa: a rede entra sempre pelo filtro regulador |

## 7. Peças por dentro

![Vista explodida](guia/06-explodida.jpg)

- **Corte**: mostra sede, obturador, gaxetas, diafragma, prato e mola. O ar do atuador muda de cor com a pressão.
- **Raio-X**: deixa a carcaça translúcida, sem cortar. No motor da bomba, mostra rotor, gaiola, enrolamento e rolamentos.
- **Explodir**: separa corpo, castelo, arcada, diafragma, mola e tampa.

## 8. O processo

![Skid na fábrica](guia/13-fabrica.jpg)

| TAG | Equipamento | No simulador |
|---|---|---|
| TQ-101 | Tanque de água, 1000 L, com visor de nível | Cenário: nível fixo |
| B-101 | Bomba centrífuga com motor de indução (28 itens) | Liga pela botoeira ou pelo CLP; o eixo gira |
| HV-100, HV-101, HV-102, HV-104 | Válvulas de bloqueio | Sempre abertas, não operam |
| HV-103 | Válvula do bypass | Sempre fechada, não opera |
| FIT-101, PI-101, PI-102 | Vazão e pressões | Valores ao vivo |
| FV-101 | A válvula de controle | É o equipamento da aula |
| QC-101 | Painel do CLP com IHM | A tela mostra os valores ao vivo; os botões são cenário |
| Coluna luminosa | Verde: bomba ligada. Azul: CLP no comando. Vermelha: há aviso na bancada | Ao vivo |

O bypass serve para tirar a válvula de controle de serviço sem parar o processo: fecha HV-101 e HV-102 e regula por HV-103.

![Bomba e transmissor de vazão](guia/07-bomba.jpg)

A vazão segue Q = Kv · √ΔP, com Kv = 0,865 · Cv. A curva instalada aparece nos instrumentos. Troque o obturador na aba Operar.

| Obturador | Comportamento |
|---|---|
| Igual porcentagem (50:1) | Pouca vazão no começo, muita no fim |
| Linear | Vazão proporcional à abertura |
| Abertura rápida | Muita vazão logo no começo |

![Painel do CLP](guia/14-painel.jpg)

![Motor em Raio-X](guia/15-motor.jpg)

![Comando](guia/08-comando.jpg)

A chave **Local/Remoto** escolhe quem manda: em Local, o calibrador e os botões; em Remoto, o CLP.

## 9. Missões

| Nº | Missão | Como o simulador confere |
|---|---|---|
| 1 | Pôr a bancada em condição | Ar em 1,4 ±0,1, ligações certas, chave A/M em A |
| 2 | Acertar o zero | Com 4 mA, pedido de posição entre −1,0 e +0,3 % |
| 3 | Acertar o span e travar | Com 20 mA, 100 ±0,5 %, zero certo e trava apertada |
| 4 | Curva de 5 pontos | 10 anotações, erro e histerese até ±1 % |
| 5 | Falha surpresa | Diagnóstico certo e defeito corrigido |
| 6 | Controlar a vazão pelo CLP | Remoto, 3,0 ±0,15 m³/h por 10 s |

## 10. Falhas para diagnóstico

| Falha | Sintoma | Correção |
|---|---|---|
| Suprimento baixo | Não chega a 100 % | Regulador em 1,4 |
| Diafragma furado | Não abre toda, consumo de ar alto | Trocar o diafragma (Corrigir) |
| Gaxeta apertada demais | Haste aos trancos, oscila | Reapertar certo (Corrigir) |
| Bico entupido | Não responde | Enviar para reparo (Corrigir) |
| Fio solto | 0 mA | Religar na aba Ligações |
| Polaridade invertida | Corrente sem resposta | Desinverter os fios |
| Alavanca solta | Liga-desliga | Fixar a alavanca (Corrigir) |
| Mangueira OUT1 solta | Ar escapando, válvula fechada | Religar a mangueira |
| Zero e span fora | Posição não confere | Calibrar |
| Chave A/M em M | Toda aberta | Voltar para A |
| Falta o orifício | Válvula caçando | Instalar o orifício |

Roteiro: tem ar em SUP? Tem corrente nos bornes? OUT1 responde ao sinal? A haste acompanha OUT1?

## 11. Mapa de dados e CODESYS

O simulador é o **cliente** Modbus TCP. O CLP é o **servidor**, na porta 502. O simulador não ocupa IP.

| Endereço | Variável | Conteúdo | Escala |
|---|---|---|---|
| Holding 0 | ZT_101 | Posição da haste | % × 100 |
| Holding 1 | FT_101 | Vazão | m³/h × 100 |
| Holding 2 | PT_101 | Pressão a montante | bar × 100 |
| Holding 3 | PT_102 | Pressão a jusante | bar × 100 |
| Holding 4 | PT_ATU | Pressão no atuador | kgf/cm² × 100 |
| Holding 5 | PT_SUP | Pressão de suprimento | kgf/cm² × 100 |
| Holding 6 | II_101 | Corrente no posicionador | mA × 100 |
| Holding 7 | ZSC_101 | Válvula fechada | 0/1 |
| Holding 8 | ZSO_101 | Válvula aberta | 0/1 |
| Holding 9 | BOMBA_LIGADA | Bomba funcionando | 0/1 |
| Holding 10 | CHAVE_REMOTO | Chave em Remoto | 0/1 |
| Input 0 | FY_101 | Saída para a válvula (0–100 % = 4–20 mA) | % × 100 |
| Input 1 | CMD_BOMBA | Liga a bomba | 0/1 |

O simulador escreve os Holding Registers e lê os Input Registers.

1. No CODESYS, adicione um adaptador Ethernet e um **Modbus TCP Slave Device**.
2. Configure 11 Holding Registers e 2 Input Registers, porta 502.
3. Importe `docs/GVL_SIM.st` e confira os endereços na aba de mapeamento do Slave Device.
4. Use `docs/PRG_EXEMPLO.st` como base do PI de vazão, em tarefa de 100 ms.
5. No simulador, aba **CLP**: digite o IP do CLP e clique em **Conectar**.
6. Ponha a chave em **Remoto**.

Criar todos os endereços é opcional. O que faltar aparece marcado no mapa, e a conexão continua.

![Demonstração com o CLP interno](guia/12-clp.jpg)

Sem CLP, use **Ajuste rápido: demonstração**. O CLP interno é um servidor Modbus TCP de verdade em 127.0.0.77:502. Se o sistema recusar esse endereço, ele usa 127.0.0.1:15020 e avisa nas mensagens.

## Multímetro no próprio instrumento

Para medir **no campo**, sem ir ao painel.

![Multímetro na caixa de ligação do posicionador](guia/multimetro-instrumento.jpg)

1. Clique em **Multímetro**. A caixa de ligação do posicionador abre, a tampa fica pendurada pelo cabinho e o aparelho aparece na mesa do calibrador.
2. Escolha a função: **Tensão** ou **Corrente**.
3. Para mudar de borne, **clique no borne** no 3D (vai a ponta vermelha, depois a preta) ou use as listas da janela.
4. Na **Corrente**, o alicate abraça o fio **+** do laço: mede sem abrir o circuito.
5. **Ocultar** recolhe a janela. **Guardar** recolhe o aparelho e fecha a tampa.

| O que medir | O que esperar |
|---|---|
| Tensão entre + e − | 1 V em 4 mA, 3 V em 12 mA, 5 V em 20 mA (impedância de 250 Ω do manual) |
| Pontas trocadas | o mesmo valor com sinal de menos |
| Corrente | a mesma do calibrador ou do CLP; 0 mA com o fio do sinal solto |

## Treino sem CLP externo: S7-1200 virtual e Ladder

É uma opção a mais. A comunicação com o CLP de verdade por Modbus TCP continua igual, com os mesmos endereços e programas.
O CLP lê a vazão (FIT-101) em 4–20 mA, manda 4–20 mA para o posicionador e liga a bomba.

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
| FIT-101 | Transmissor de vazão | entrada 4–20 mA | no campo | %IW96 |
| ZT-101 | Transmissor de posição da haste | entrada 4–20 mA | no campo | %IW98 |
| PT-101 | Transmissor de pressão, montante | entrada 4–20 mA | no campo | %IW100 |
| FY-101 | Posicionador da válvula | saída 4–20 mA | no campo | %QW96 |
| B1 | Liga | entrada digital | na tampa | %I0.0 |
| B2 | Desliga | entrada digital | na tampa | %I0.1 |
| S1 | Chave Local/Remoto | entrada digital | no campo | %I0.2 |
| ZSC-101 | Fim de curso: válvula fechada | entrada digital | no campo | %I0.3 |
| ZSO-101 | Fim de curso: válvula aberta | entrada digital | no campo | %I0.4 |
| K1 | Relé da bomba | saída digital | no quadro | %Q0.0 |
| H1 | Operação | saída digital | na tampa | %Q0.2 |
| H2 | Alarme | saída digital | na tampa | %Q0.3 |

### Entrada e saída analógica

| Corrente | Palavra no CLP |
|---|---|
| 4 mA | 0 |
| 12 mA | 13824 |
| 20 mA | 27648 |
| fio partido (abaixo de 1,185 mA) | 32767 |

### Programas prontos

- **1. Partida da bomba (selo)** B1 liga, B2 desliga e o contato da própria saída mantém a bomba ligada.
- **2. Abrir a válvula em % (saída analógica)** Mude Abertura_Pct na aba Variáveis: 0 a 100 % viram 4 a 20 mA no posicionador.
- **3. Ler a vazão em m³/h (entrada analógica)** NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal.
- **4. Malha de vazão completa (PID)** Partida, escala, alarme de fio partido e PID. O set point é a variável SP_Vazao.

![Programa Ladder com a monitoração ligada](guia/clpv-ladder.jpg)

### Exercícios (o simulador confere sozinho)

1. **Ligue o laço do FIT-101.** Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.
2. **Ligue o posicionador FY-101.** AQ 0 no borne + e o retorno no 0M do cartão.
3. **Ligue o comando da bomba.** B1, B2, a chave S1 e o relé K1.
4. **Ligue a bomba pelo Ladder.** B1 liga, B2 desliga, com selo. A chave precisa estar em Remoto.
5. **Leve a válvula a 50 %.** Escreva em %QW96 o valor que dá 12 mA. Dica: metade de 27648.
6. **Mostre a vazão em m³/h.** NORM_X e SCALE_X em %IW96, com a faixa de 0 a 8. Precisa haver vazão.
7. **Feche a malha de vazão.** Com o PID, a vazão fica no set point (±0,1 m³/h) por 10 s.
8. **Alarme de fio partido.** Solte um fio do FIT-101: %IW96 vai a 32767 e o sinaleiro vermelho tem de acender.

### O que é simplificado neste modo

- O editor é parecido com o TIA Portal, mas não é ele.
- O PID_Compact não tem autoajuste e roda no próprio Main. No TIA ele fica num OB cíclico.
- SCALE_X e as contas trabalham em Real.
- No quadro, os bornes do SM 1234 estão em duas fileiras.
- O quadro foi modelado com as medidas dos manuais, não com o CAD do fabricante. O multímetro é genérico.
- A realidade virtual do celular não mexe neste quadro.

## 12. Realidade virtual no celular

![Os dois olhos](guia/18-vr-olhos.jpg)

### O que precisa

- Celular com giroscópio e óculos tipo VR Box.
- Celular e PC no **mesmo Wi-Fi**.
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. No PC, clique em **Realidade virtual**, no topo.
2. Escolha como a pessoa vai comandar: **pelo olhar** ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o certificado é do próprio simulador. No Android, toque em **Avançado** e **Continuar**. No iPhone, **Mostrar detalhes** e **visitar este site**.
5. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos.

![Janela do QR Code](guia/16-vr-janela.jpg)

![Tela de preparo](guia/17-vr-preparo.jpg)

### Comando pelo olhar

Olhe para os seus pés: aparece um menu. Fique olhando um botão por 1 segundo para escolher.

![Menu do olhar](guia/19-vr-menu.jpg)

| Botão | Faz |
|---|---|
| Próximo ponto | Vai ao próximo ponto de observação |
| Painel | Mostra ou oculta o painel de informações, à sua esquerda |
| Andar / Parar | Anda para onde você olha |
| Recentrar | Volta a olhar para o centro da cena |
| Etiquetas | Mostra ou oculta as etiquetas |
| Corte | Abre ou fecha o corte da válvula |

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

### Pontos de observação

| Nº | Ponto | O que ver |
|---|---|---|
| 1 | Visão geral da estação | O skid inteiro e o painel |
| 2 | Válvula e posicionador | A válvula de controle a 1 metro |
| 3 | Botoeira de comando | Chave Local/Remoto, botões e coluna luminosa |
| 4 | Bomba e motor | A sucção, o recalque e o motor girando |
| 5 | Painel do CLP | A IHM com os valores ao vivo |
| 6 | Do alto | O arranjo da fábrica |
| 7 | Válvula gigante, em corte | Você fica 12 vezes menor, na frente da válvula aberta |

![Válvula gigante](guia/20-vr-gigante.jpg)

Na válvula gigante, mude o sinal no PC. Quem está de óculos vê o obturador subir, a mola comprimir e a água passar pela sede.

### Espelho do óculos

Clique em **Ver o que o óculos vê**. A tela do PC passa a mostrar o que a pessoa está vendo, com o corte aberto junto.

![Espelho na tela do PC](guia/21-vr-espelho.jpg)

O celular só observa: ele não comanda a válvula nem a bomba.

### Problemas comuns no óculos

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | Confira se está no mesmo Wi-Fi, escolha outro endereço na janela e libere a porta 8440: no HUB, pelo botão **Configurar a rede**; fora do HUB, com o `INSTALAR.bat`. Possível causa: a rede da escola isola os aparelhos; nesse caso, use um roteador próprio |
| A imagem não acompanha a cabeça | A página foi aberta por `http://`. Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A imagem trava no celular | Ajustes → Imagem leve |
| A janela diz que não iniciou | A porta 8440 está em uso por outro programa |

### O que é aproximação no óculos

- Não há correção da distorção das lentes, e o campo de visão é estimado.
- A cabeça só gira: dar um passo de verdade não move a câmera.
- Dá para atravessar equipamentos ao andar.
- O estado chega com o atraso da rede.

## 13. O que é fiel e o que foi simplificado

| Item | Situação |
|---|---|
| Dados do posicionador (sinal, 250 Ω, suprimento, linearidade, histerese, sensibilidade, consumo, capacidade) | Do manual YT-1000L |
| Procedimento de zero e span, chave A/M, orifício, tabela de defeitos | Do manual YT-1000L |
| Modelo do posicionador | Identificado pela aparência nas fotos; confira a plaqueta |
| Válvula 3/4" classe 150 WCB, curso 3/4" | Lido nas fotos |
| Face a face 184 mm e flange de 98,4 mm | Valores usuais de norma, não conferidos no texto da norma |
| Ação ar abre, falha fecha | Interpretação das fotos |
| Área do diafragma, faixa da mola, Cv, característica do obturador | Valores de exemplo |
| Filtro regulador, rede de ar, bomba, linha e FIT | Valores de exemplo |
| Demais dimensões do 3D | Proporcionadas pelas fotos |
| Dinâmica do bico-palheta e do relé | Modelo simplificado: ganho, atrasos e zona morta |
| Atrito da gaxeta | Estático maior que dinâmico, sem dependência da temperatura |
| Força do fluido sobre o obturador | Não simulada |
| Cavitação, flashing e ruído | Não simulados |
| Split range (meia faixa) | Não simulado |
| Motor da bomba | Desenho do Samuel, com 28 itens |
| Flanges, prisioneiros e face a face das válvulas manuais | ASME B16.5 classe 150 (disco, furação, parafusos) e ASME B16.10; o relevo de fundição é aproximado |
| Bomba B-101 | Monobloco de exemplo, modelada por código, com o motor do desenho. Não é de um fabricante |
| Interior da caixa de ligação do posicionador | Régua com + e − montada por código: a disposição interna não veio do manual |
| Fábrica, skid, tanque, bypass, painel e bomba | Cenário de exemplo; as válvulas manuais não operam |
| Marca do equipamento | A plaqueta do 3D é neutra, sem logotipo |

As fontes estão em `docs/fontes.md`.

## 14. Abrir, guardar e restaurar

- Ajustes, tabela e missões ficam em `data/estado.json`. A rede do CLP fica em `data/rede.json`.
- Ao abrir, a bancada volta sempre despressurizada, com 4 mA e bomba parada.
- **Restaurar original**: pelo HUB, ou abrindo `http://localhost:3440/?hubRestaurar=1`.

## 15. Instalar fora do HUB

1. Instale o Node.js 18 ou mais novo.
2. Extraia a pasta `valvula-controle`.
3. Abra `INICIAR_SIMULADOR.bat` ou rode `node server.js` na pasta.
4. Acesse `http://localhost:3440`.

Não há dependências para instalar. O `INSTALAR.bat` libera no firewall as portas 3440 (tela) e 8440 (realidade virtual). O `TESTAR.bat` roda os testes do núcleo e da rede.

## 16. Problemas comuns

| Problema | O que fazer |
|---|---|
| "A porta 3440 já está em uso" | Feche o outro programa ou rode com `SIM_HTTP_PORT=3441` |
| A válvula não mexe | Rede de ar aberta? Regulador em 1,4? Chave A/M em A? Laço ligado? |
| O calibrador não muda o sinal | A chave está em Remoto: quem manda é o CLP |
| "sem conexão" na aba CLP | Confira IP, porta 502, firewall e se o CLP está em RUN |
| Endereço marcado "não existe no CLP" | Aumente o número de registradores do Slave Device, se quiser esse sinal |
| Imagem lenta | Topo → Imagem: leve |
| Não dá para girar o zero | Abra a tampa do posicionador |
| O span não gira | Solte o parafuso de trava |
