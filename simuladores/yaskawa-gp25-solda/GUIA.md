# Robô Yaskawa MOTOMAN GP25 · solda MIG/MAG de carroceria

Um robô industrial Yaskawa de 6 eixos com o *programming pendant* do controlador YRC1000, soldando a carroceria de um sedã em uma linha de skids. Serve para treinar operação, jog, ensino de passos, a linguagem INFORM, solda a arco e o comando do robô por um CLP (CODESYS) em modo REMOTE, por EtherNet/IP ou Modbus TCP.

![A tela do simulador: pendant à esquerda, célula em 3D à direita](guia/tela.jpg)

## 1. O que é e para quem é

| Parte da tela | O que é |
|---|---|
| Esquerda | o **programming pendant** (PP) do YRC1000, com as teclas e a tela do aparelho |
| Direita | a **célula em 3D**: robô R1, carroceria, linha de skids, gradil, cortinas de luz, coluna de comando |
| Barra de cima | estado ao vivo (modo, servo, CLP, job, arco, posição do TCP) e os botões **Exibir**, **Ocultar TP**, **Missões**, **Rede**, **Célula** e **Ajuda** |
| Alto da cena | as vistas prontas da câmera, o botão verde **▶ Demonstração** e o botão roxo **Realidade virtual** |

A tela do pendant está em inglês, como no aparelho. As explicações ao redor estão em português, e a faixa "Simulador:" traduz o que aconteceu e diz o que fazer.

### Limpar a cena: ocultar e reexibir

Tudo que fica por cima da cena 3D pode ser ocultado e reexibido, para projetar ou gravar a célula sem nada na frente. Há três jeitos, e os três fazem a mesma coisa:

1. **O × de cada um.** Cada janela ou grupo de botões sobre a cena tem um **×** pequeno. Ele oculta só aquele. Na faixa "Simulador:", o × fecha só aquela dica; a próxima aparece normalmente.
2. **O botão Exibir**, na barra de cima. Ele abre a lista de tudo, com uma caixa de marcar para cada item, e os botões **Ocultar tudo** e **Mostrar tudo**. Ele fica fora da cena, então nunca some.
3. **A tecla P.** Limpa a cena de uma vez. Com a cena já limpa, traz tudo de volta.

| Item da lista | O que é |
|---|---|
| Botões da cena | as vistas, **▶ Demonstração** e **Realidade virtual** |
| Opções da cena | as caixas de passos, rastro, sistemas de coordenadas, qualidade, som |
| Dicas do simulador | a faixa "Simulador:" e as dicas que aparecem ao passar o mouse nas peças. Desmarque só se não quiser ver nenhuma |
| Painel da demonstração | a faixa de estado da demonstração |
| Faixa do espelho do óculos | o aviso de que a tela está mostrando o que o óculos vê |
| Rótulos sobre as peças | os nomes escritos sobre a cena (a mesma caixa **Rótulos** das opções) |
| Pendant (TP) | o mesmo que o botão **Ocultar TP** |
| Tela ampliada do pendant | a janela grande da tela do pendant |

![O botão Exibir aberto, com dois itens ocultos](guia/exibir.jpg)

Quando há algo oculto, o botão mostra quantos são, por exemplo **Exibir (2)**, e fica em destaque. Parar o mouse sobre ele diz quais são.

**Ocultar tudo** e a tecla **P** tiram também a gaveta aberta (Missões, Rede, Célula, Ajuda), o pendant solto e a tela ampliada. Eles não mexem nos rótulos, que têm caixa própria, nem no pendant encaixado, que fica ao lado da cena e não sobre ela. **Mostrar tudo** devolve o pendant solto e a tela ampliada que a limpeza tirou.

![A cena limpa: só a barra de cima continua](guia/cena-limpa.jpg)

Se a demonstração parar (uma emergência, por exemplo) com o painel dela oculto, o botão **Exibir** fica âmbar e a lista marca o item com "espera por você". Assim nada fica parado sem aviso.

A tecla P não funciona enquanto o teclado do pendant está aberto na tela: ali a letra vai para o nome que você está digitando. A escolha do que fica oculto é guardada neste navegador e volta ao normal com **Restaurar original**, no HUB.

### Dois jeitos de usar: treinamento e demonstração

**Treinamento (o jeito real).** Você opera o pendant, ensina e programa os jobs, programa o CLP no CODESYS e liga os dois pela rede. É o caminho das Partes 1 a 3 e da seção 10 deste guia, e é o que as Missões conferem.

**Demonstração (um clique).** Serve para mostrar a estação funcionando sem programar nada:

1. Clique no botão verde **▶ Demonstração**, no alto da cena 3D.
2. O simulador prepara a célula sozinho: destrava as emergências, fecha a porta, confirma a proteção, põe a chave em **REMOTE** e liga o **CLP virtual** com Num_Job = 1, repetindo o ciclo.
3. A estação solda uma carroceria atrás da outra: a carroceria entra, é grampeada, recebe os 5 cordões, a tocha é limpa e a carroceria sai. Cada uma leva cerca de 2 min 48 s.
4. A faixa **Demonstração**, no canto de baixo da cena, diz a etapa e conta as carrocerias prontas e aprovadas. Com **Câmera automática** marcada, a câmera acompanha cada etapa. Se você mexer na câmera, ela desmarca sozinha.
5. Para terminar, clique em **■ Sair da demonstração**.

![A demonstração rodando: o CLP virtual no comando, o robô soldando e a faixa de estado embaixo](guia/demo.jpg)

| Pergunta | Resposta |
|---|---|
| O que acontece com os meus jobs? | Ficam guardados. A demonstração roda com os jobs, a ferramenta e as condições de solda de fábrica. Ao sair, os seus voltam como estavam. |
| Alguma coisa é gravada? | Não. Durante a demonstração nada vai para a pasta data/ e nenhuma missão é marcada. |
| Como fica a estação ao sair? | Recomeça do início: robô na posição de trabalho, linha na posição inicial, contadores zerados e chave em TEACH. |
| Posso mexer durante a demonstração? | Pode apertar a emergência, abrir a porta, cruzar a cortina de luz, apertar HOLD e simular falta de gás ou de arame, para ver a reação. O botão **Normalizar e continuar** desfaz tudo, e o CLP virtual religa o servo e continua o job de onde parou. |
| O que fica travado? | A chave de modo, o jog, a edição de jobs e o CLP virtual da gaveta Rede. Para usar, saia da demonstração. |
| E se o meu CLP estiver conectado? | Com um CLP de verdade escrevendo no robô a demonstração não entra: ponha o CLP em STOP. Se ele aparecer no meio, os sinais dele são ignorados até você sair. |

### Realidade virtual no celular

O botão roxo **Realidade virtual** põe você dentro da célula: o celular, encaixado num óculos do tipo VR Box, mostra a mesma estação do simulador em tamanho real, com as informações ao vivo. O celular só observa. Ele não comanda o robô.

**O que precisa**

- Celular com giroscópio (Android com Chrome ou iPhone com Safari).
- Óculos para celular, do tipo VR Box ou Cardboard.
- Celular e computador no **mesmo Wi-Fi**.
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

**Como entrar**

1. Na tela do simulador, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Na janela, escolha **como a pessoa vai comandar**: **Pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**. A escolha vai dentro do QR Code.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o giroscópio do celular só funciona em página segura (https), e o simulador, que roda na sua rede, usa um certificado próprio. Toque em **Avançado** e em **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**. Isso é pedido uma vez.
5. Na tela de preparo do celular, confira as quatro luzes. A escolha do comando aparece marcada e dá para trocar ali mesmo. Toque em **Entrar com o óculos**.
6. Deite o celular e encaixe no óculos.
7. Tocar na tela mostra três botões: **Próximo ponto**, **Recentrar** e **Sair**.

![A janela com o QR Code, na tela do simulador](guia/vr-qr.jpg)

![A tela de preparo, no celular](guia/vr-celular.jpg)

![O que cada olho vê: de carona na tocha, com o arco aberto](guia/vr-oculos.jpg)

**Comando pelo olhar: o menu do olhar**

1. Olhe para os seus pés. Aparece uma grade com seis botões e uma mira no meio.
2. Leve a mira até um botão e fique olhando por 1 segundo. A barra do botão enche e ele é escolhido.
3. Levante a cabeça: o menu some.

![O menu do olhar, aos pés](guia/vr-menu.jpg)

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações |
| Andar / Parar | você passa a andar para onde olha, a 1,2 m/s; para parar, olhe para os pés e escolha Parar |
| Recentrar | traz a cena de volta para a sua frente |
| Etiquetas | mostra ou oculta as etiquetas presas à cena |
| Máscara | abaixa ou levanta a máscara de solda |

Olhar para baixo, por si só, não escolhe nada: o meio da grade é um vão, e um botão que já esteja na mira quando o menu abre só vale depois que o olhar sai dele e volta.

**Comando pelo teclado ou mouse do computador**

Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça continua girando a câmera; o computador anda, vira o corpo e clica. Com essa escolha, olhar para os pés não abre o menu.

| No computador | O que faz |
|---|---|
| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |
| ← e → | vira o corpo 30° por toque (segurando, repete) |
| V, ou botões esquerdo e direito do mouse juntos | meia-volta (180°), sem precisar virar a cadeira |
| Espaço | clica no que está na mira |
| Enter | próximo ponto |
| C | abre e fecha a mesa de comandos |
| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |

Na prévia aberta no próprio computador (sem óculos): arrastar com o mouse olha em volta, P mostra o painel, M abaixa a máscara de solda e R recentra.

**Mesa de comandos:** o pendant dentro do óculos (modo, SERVO ON, START, HOLD, enable, eixos e a demonstração). Tecla **C** no computador, ou baixar um pouco a cabeça e olhar **Comandos**.

No óculos o corpo gira aos saltos, de propósito: girar de forma contínua costuma enjoar.

**Pontos de observação.** O botão A passa por 7 lugares: 1. Canto da célula, visão geral · 2. Painel do operador · 3. Dentro da célula, ao lado do R1 · 4. Entrada da linha · 5. Saída da linha · 6. Do alto · 7. Carona na tocha. De qualquer um deles dá para sair andando.

**Ver na tela do computador o que a pessoa vê (espelho)**

1. Quando alguém entra na realidade virtual, aparece no alto da cena o botão roxo **Ver o que o óculos vê**. O mesmo botão fica na janela do QR Code.
2. Clique nele. A cena do computador passa a ser desenhada da cabeça da pessoa, ao vivo: ela vira a cabeça ou anda, e a tela acompanha.
3. A faixa **Espelho do óculos** diz o ponto de observação, o comando escolhido e se a pessoa está andando, com o menu aberto ou de máscara abaixada. Com a máscara abaixada, a tela do computador escurece junto.
4. **Sair do espelho** devolve a câmera para onde estava.

![O espelho: a tela do computador mostra o que a pessoa de óculos vê](guia/vr-espelho.jpg)

Com mais de um óculos ligado, a faixa deixa escolher qual mostrar. O espelho funciona igual com o simulador aberto dentro do HUB, porque é a própria tela do simulador.

**O que aparece por cima da cena**

| Item | O que mostra |
|---|---|
| Painel | Começa oculto. Liga pelo menu do olhar, pelo botão B do controle ou na tela de preparo do celular. Ligado, fica à sua esquerda e acende quando você vira a cabeça para ele. Mostra modo, servo, estado, job e linha em execução, a instrução, corrente e tensão do arco, velocidade de solda, a carroceria e os cordões, as contagens, alarmes e a etapa da demonstração. |
| Etiquetas | Presas à cena: sobre o R1 (job e linha), sobre o R2, sobre a carroceria (cordões conformes) e junto à tocha (corrente e tensão, só com o arco aberto). |
| Máscara de solda | Com ela abaixada a cena fica esverdeada. Quando o arco abre, escurece na hora e sobram o arco e as fagulhas, como numa máscara de escurecimento automático. |
| Aviso de área protegida | Se você entrar na área cercada com o robô em automático, o painel avisa que na fábrica isso não pode. |

![O painel, à esquerda do olhar](guia/vr-painel.jpg)

![Com a máscara de solda abaixada e o arco aberto](guia/vr-mascara.jpg)

**Se algo não funcionar**

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| O celular não abre o endereço | celular em outra rede, Wi-Fi que isola os aparelhos entre si ou firewall do Windows | ponha os dois no mesmo Wi-Fi; no computador, rode o INSTALAR.bat e aceite liberar as portas 3310 e 8310; se a janela mostrar mais de um endereço, experimente o outro |
| A cena não acompanha a cabeça | a página foi aberta sem https, ou a permissão do giroscópio foi negada (iPhone) | abra pelo QR Code; no iPhone, feche a aba, abra de novo e permita o acesso ao movimento |
| Imagem dupla ou cansaço nos olhos | as lentes do óculos e a imagem estão desalinhadas | ajuste as lentes do óculos; em Ajustes, mude "Distância entre as lentes" até as duas imagens se juntarem |
| O mundo parece esticar ao virar a cabeça | campo de visão diferente do óculos | em Ajustes, mude "Campo de visão" |
| Trava ou esquenta | celular mais fraco | em Ajustes, marque "Imagem leve" |

**O que é aproximação na realidade virtual:** o espelho desenha a cena do ponto de vista da pessoa (uma imagem só, com o campo de visão do computador), sem o painel, o menu e as etiquetas do óculos, e não é uma cópia da tela do celular; não há correção da distorção das lentes do óculos; a distância entre os olhos é fixa em 64 mm; o tamanho da tela do celular é estimado pelo navegador, por isso existem os ajustes de lentes e de campo de visão; o brilho do arco é mais simples que na tela do computador (o celular não roda a opção Alta qualidade).

**Leia isto antes de dar aula com ele.** O que foi conferido e o que é aproximação:

- **Conferido com a documentação da Yaskawa e o modelo público do robô:** cotas e limites dos eixos do GP25, velocidades máximas, sistema de coordenadas ROBOT, modos TEACH / PLAY / REMOTE, SERVO ON READY + enable switch de 3 posições, coordenadas JOINT / XYZ / TOOL / USER, FWD / BWD / TEST START, ciclo STEP / 1 CYCLE / AUTO, instruções INFORM usadas, formato do arquivo .JBI, alarmes 4315, 4416 e 4414.
- **Aproximado:** a posição exata das teclas e o desenho das telas do pendant (não tive foto do aparelho: foi montado pela folha de teclas do manual), os textos das mensagens em inglês, as velocidades do jog manual, os pulsos por grau de cada eixo, as senhas dos modos de segurança, o modelo de qualidade da solda e o alarme 4489.
- **Não existe no robô real:** Modbus TCP no YRC1000 (está aqui porque é o protocolo que os alunos já usam no CODESYS, com o mesmo mapa do EtherNet/IP) e a ligação pronta dos sinais da rede aos sinais específicos (no controlador real isso é feito no ladder de E/S concorrente).
- **Não simulado:** weaving, sensor de arco, variáveis de posição (P), eixos externos, ladder concorrente, unidade de segurança funcional (FSU).

A segurança da célula é didática. Ela mostra os conceitos (gradil, porta com trava, cortina de luz com muting, emergência, reset), mas **não substitui** a análise de risco e as normas (NR-12, ISO 10218-2, ISO 13855, ISO 13857) de uma célula de verdade.

## 2. O robô: Yaskawa MOTOMAN GP25

![O robô R1 sobre o pedestal, com a tocha e o alimentador de arame](guia/robo.jpg)

O desenho 3D é a geometria CAD do próprio GP25 (pacote público `motoman_gp25_support`, licença BSD-3-Clause), pintado no azul da Yaskawa.

| Dado | Valor |
|---|---|
| Carga | 25 kg |
| Alcance (ponto P, centro do punho) | 1730 mm |
| Controlador | YRC1000 |
| Eixos | S (giro da base), L (braço inferior), U (braço superior), R (giro do antebraço), B (dobra do punho), T (giro da flange) |

| Eixo | Faixa | Velocidade máxima |
|---|---|---|
| S | -180° a +180° | 210 °/s |
| L | -105° a +155° | 210 °/s |
| U | -86° a +160° | 265 °/s |
| R | -200° a +200° | 420 °/s |
| B | -150° a +150° | 420 °/s |
| T | -455° a +455° | 885 °/s |

**Sistema ROBOT:** a origem fica no cruzamento do eixo S com o eixo L, **505 mm acima da base**. X aponta para a frente, Y para a esquerda, Z para cima. Com todos os eixos em 0° a flange fica em X 1045, Y 0, Z 960 mm. A tela CURRENT POSITION mostra X, Y, Z em mm e Rx, Ry, Rz em graus, ou os **pulsos** de cada eixo.

O robô está sobre um pedestal de 600 mm. A ferramenta **TOOL 00** é a tocha MIG/MAG: o TCP é a ponta do arame, e o eixo Z da ferramenta aponta na direção em que o arame sai.

## 3. A célula e o processo

![A célula vista de dentro do gradil](guia/celula.jpg)

É a estação 40 de uma linha de armação. A carroceria chega em chapa nua (*body-in-white*) sobre um **skid**, vinda da estação anterior, já ponteada. Aqui dois robôs completam cinco juntas com cordões MIG/MAG. **O R1 é o robô do aluno.** O R2, do outro lado da linha, repete espelhado o que o R1 faz na lateral oposta: é só visual, não tem pendant nem programa próprio.

### A carroceria

![A lateral da carroceria: colunas, vãos das portas, pontos de solda e grampos na soleira](guia/carro-lado.jpg)

É um **sedã de três volumes e quatro portas nas proporções do Volkswagen Jetta GLI** (geração 7: 4.747 × 1.799 × 1.455 mm, entre-eixos de 2681 mm). É desenho próprio feito a partir dessas cotas públicas: não é o CAD da Volkswagen e as formas são aproximadas. A carroceria nua (sem para-choques, portas, capô e tampa) tem 4530 mm de comprimento.

O que dá para ver nela: laterais externa e interna com o flange dos vãos das portas, colunas A, B e C, longarina do teto, teto com vincos e arcos, assoalho estampado com túnel, degrau do banco traseiro e poço do estepe, anteparo do banco e prateleira traseira, canaletas do porta-malas, painel traseiro, painel corta-fogo, torres de suspensão, longarinas e travessa do para-choque. Os reforços em cinza escuro são de aço estampado a quente; os pontos escuros em fila são os pontos de solda das estações anteriores.

![Traseira: vão do porta-malas, prateleira e coluna C](guia/carro-tras.jpg)

![Frente: torres de suspensão, longarinas e painel frontal](guia/carro-frente.jpg)

**A mesma geometria vale para a física:** o contorno da lateral, os vãos das portas e a caixa de roda que você vê são os que o simulador usa para detectar colisão. A tocha entra pelo vão da porta sem bater, e bate na coluna B.

### Os cinco cordões

| Cordão | Onde | Comprimento | Movimento |
|---|---|---|---|
| C1 | Coluna C (reforço) | 142 mm | reto (MOVL) |
| C2 | Caixa de roda traseira | 458 mm | circular (MOVC) |
| C3 | Junta teto × lateral | 300 mm | reto (MOVL) |
| C4 | Soleira, cordão 1 | 60 mm | reto (MOVL) |
| C5 | Soleira, cordão 2 | 60 mm | reto (MOVL) |

![Arco aberto no cordão C1, na coluna C](guia/arco.jpg)

![Cordão C3: a tocha chega por cima, na junta do teto com a lateral](guia/teto.jpg)

### Sequência da estação

1. O job pede a carroceria (**OT#(6)**). A linha traz o skid até o batente; o sensor B1 liga **IN#(1)**.
2. O job fecha os grampos (**OT#(1)**) e espera **IN#(2)**.
3. O robô solda C1 a C5. Entre um cordão e outro ele passa por um ponto afastado 250 mm da chapa.
4. Limpeza da tocha (**OT#(3)**): fresa do bocal, antirrespingo e corte do arame. Leva 3 s; no fim liga **IN#(4)**.
5. Abre os grampos, espera **IN#(3)** e libera a saída (**OT#(2)**). A carroceria segue e a próxima fica na fila.

O ciclo completo do job de fábrica leva **cerca de 156 s** e termina com a mensagem "Carroceria 1 APROVADA: 5 cordões conformes".

### Entradas e saídas do robô com a estação

| Sinal | Nome | O que é |
|---|---|---|
| IN#(1) | Carroceria na estacao | Skid parado no batente da estação, carroceria sobre os pinos de localização |
| IN#(2) | Grampos fechados | Os 4 grampos pneumáticos da estação fecharam na soleira |
| IN#(3) | Grampos abertos | Os 4 grampos estão totalmente abertos |
| IN#(4) | Limpeza concluida | Estação de limpeza da tocha terminou o ciclo (fica ligada até a tocha sair) |
| IN#(5) | Botao PARTIDA | Botão verde PARTIDA da coluna de comando (pulso) |
| IN#(6) | Protecao fechada | Porta da célula fechada e cortinas de luz livres, com RESET feito |
| IN#(7) | Gas OK | Pressostato da linha de gás de proteção (Ar + CO2) |
| IN#(8) | Arame OK | Sensor de fim de arame da barrica |
| IN#(9) | Transportador parado | Linha de skids parada (sem carroceria entrando ou saindo) |

| Sinal | Nome | O que faz |
|---|---|---|
| OT#(1) | Fechar grampos | ON fecha os grampos da estação, OFF abre |
| OT#(2) | Liberar saida | Pulso: carroceria pronta, a linha leva para a próxima estação |
| OT#(3) | Limpar tocha | Pulso: inicia o ciclo da estação de limpeza (fresa + antirrespingo), com o bocal no ponto de limpeza |
| OT#(4) | Sinaleiro verde | Lâmpada verde da coluna luminosa (ciclo em andamento) |
| OT#(5) | Sinaleiro amarelo | Lâmpada amarela da coluna luminosa (aguardando carroceria) |
| OT#(6) | Pedir carroceria | Pulso: estação livre, a linha traz a próxima carroceria |

IN#(17) a IN#(32) e OT#(17) a OT#(24) são os sinais trocados com o CLP (seção 10).

### Segurança da célula

![Visão de cima: gradil, cortinas de luz na entrada e na saída da linha](guia/cima.jpg)

- **Gradil** de 2,2 m em volta dos dois robôs, com anteparo contra a luz do arco.
- **Porta** com trava, ao lado da coluna de comando. Clique nela para abrir e fechar.
- **Cortinas de luz** na entrada e na saída da linha, por onde a carroceria passa. Elas só fazem **muting** enquanto a carroceria atravessa o feixe; o robô fica parado nesse tempo. Clicar na cortina simula uma pessoa atravessando: sem muting, o servo desliga.
- **Coluna de comando** de 2 m, do lado de fora: emergência, RESET PROTEÇÃO (azul), PARTIDA (verde), sinaleiros e coluna luminosa.
- Em **PLAY e REMOTE** o servo só liga com a porta fechada, as cortinas livres e o RESET PROTEÇÃO feito. Em **TEACH** a porta pode ficar aberta: a segurança é o enable switch na mão e a velocidade limitada a 250 mm/s.

![A coluna de comando, na altura do operador](guia/painel.jpg)

### Em volta do robô

Cada robô tem o seu conjunto, fora do gradil: controlador YRC1000, fonte de solda MIG/MAG de 350 A, barrica de arame ER70S-6 de 1,0 mm com conduíte até o alimentador, descida da rede de gás (Ar + CO₂) com regulador e fluxômetro, cabo do robô em passa-cabos e cabo obra até o transportador. Dentro: estação de limpeza da tocha, pino de referência para calibrar o TCP, quatro grampos pneumáticos por lado, batente e sensor do skid, coifas de exaustão.

![O lado do R2, que espelha o R1](guia/r2.jpg)

## 4. O pendant

![O programming pendant](guia/pendant.jpg)

| Parte | Para que serve |
|---|---|
| Chave **REMOTE / PLAY / TEACH** | escolhe o modo (clique no nome) |
| **START** (verde) e **HOLD** (branco) | parte e pausa o job em PLAY |
| Cogumelo vermelho | emergência do pendant: clique para apertar e para destravar |
| **SERVO ON READY** | arma a potência dos servos |
| **Enable switch** (faixa abaixo do aparelho) | Solto, **Meio** (servo ligado em TEACH) ou Apertado (pânico: desliga). No aparelho real fica atrás, na mão esquerda |
| **COORD** | troca JOINT → XYZ → TOOL → USER |
| Teclas de eixo | X− X+ … (S− S+ … em JOINT). Segure para mover |
| **FAST / SLOW / HIGH SPEED** | velocidade manual: INCH, LOW, MED, HIGH |
| **MOTION TYPE** | escolhe MOVJ, MOVL ou MOVC para o próximo passo |
| **INSERT, MODIFY, DELETE, ENTER** | editar o job |
| **FWD / BWD** | conferir o job passo a passo, para a frente e para trás |
| **INTERLOCK + TEST START** | rodar o job seguido em TEACH |
| **INFORM LIST** | lista de instruções para inserir |
| **8 / 5 / 9 / 6** | ARCON, GAS/ARCOF, avanço e recuo do arame (aplicação de arco) |
| **WELD ON/OFF** | habilita o arco durante a conferência em TEACH |

**Teclas que no robô se apertam juntas:** com o mouse não dá para apertar duas teclas. Por isso **SHIFT** e **INTERLOCK** ficam travadas (contorno laranja) até a próxima tecla. Exemplo: clique em INTERLOCK e depois segure TEST START.

**Tela pequena?** O aparelho real tem tela de 5,7". Use **Ampliar tela** (ou dois cliques na tela) para abrir a tela em uma janela grande, que dá para arrastar e redimensionar. **Desprender** solta o aparelho inteiro sobre a célula, e **Ocultar** esconde. O botão **Exibir**, na barra de cima, também lista o pendant e a tela ampliada.

![Tela do pendant ampliada em janela](guia/ampliada.jpg)

![Pendant solto sobre a célula](guia/solto.jpg)

### Menus da tela

![MAIN MENU](guia/menu.jpg)

| MAIN MENU | Submenus |
|---|---|
| JOB | JOB, SELECT JOB, CREATE NEW JOB, MASTER JOB, CYCLE |
| ARC WELDING | ARC START COND., ARC END COND., ARC WELD DIAG. |
| VARIABLE | BYTE, INTEGER, DOUBLE, REAL |
| IN/OUT | GENERAL PURPOSE INPUT, GENERAL PURPOSE OUTPUT, SPECIFIC OUTPUT |
| ROBOT | CURRENT POSITION, TOOL, USER COORDINATE |
| SYSTEM INFO | VERSION, ALARM HISTORY, SECURITY |

No alto da tela ficam os menus **JOB, EDIT, DISPLAY, UTILITY** e a linha de estado (grupo, coordenada, velocidade manual, ferramenta, modo de segurança, ciclo, estado, modo).

**Modos de segurança (SYSTEM INFO ▸ SECURITY):** OPERATION só opera, EDITING edita jobs, MANAGEMENT muda dados do sistema. O simulador começa em EDITING. As senhas usadas aqui são 16 zeros (EDITING) e 16 noves (MANAGEMENT).

## 5. Parte 1: ligar e mover (TEACH)

1. Chave em **TEACH**.
2. Aperte **SERVO ON READY**: a lâmpada SERVO ON pisca.
3. Na faixa abaixo do pendant, clique em **Meio**: a lâmpada fica acesa. O servo está ligado.
4. **COORD** escolhe o sistema. Segure uma tecla de eixo.

| Coordenada | O que cada tecla faz |
|---|---|
| JOINT | cada tecla move um eixo só: S, L, U, R, B, T |
| XYZ | X, Y, Z movem o TCP em linha reta no sistema ROBOT; as teclas de giro giram em torno do TCP |
| TOOL | igual, mas nos eixos da ferramenta: Z+ avança na direção do arame |
| USER | nos eixos da coordenada de usuário ativa (UF#1 = CARROCERIA) |

| Velocidade manual | JOINT | Cartesiano |
|---|---|---|
| INCH | 0,02° por toque | 0,1 mm por toque |
| LOW | 3 % da máxima do eixo | 18 mm/s |
| MED | 10 % | 70 mm/s |
| HIGH | 25 % | 180 mm/s |

Em TEACH o TCP nunca passa de 250 mm/s. No limite de um eixo aparece "Pulse limit" e o movimento para.

**Confira:** em MED, segurar S+ por 1 s gira o eixo S cerca de 19°; segurar X+ por 1 s em XYZ anda cerca de 70 mm.

## 6. Parte 2: rodar um job pronto

Jobs de fábrica:

| Job | O que faz |
|---|---|
| SOLDA-CARROCERIA | CICLO COMPLETO 5 CORDOES |
| CORDAO-SOLEIRA | UM CORDAO RETO (C4) |
| LIMPA-TOCHA | FRESA + ANTIRRESPINGO |
| MASTER | JOB MESTRE (CLP ESCOLHE) |

**Conferir em TEACH**

1. **JOB ▸ SELECT JOB**, escolha CORDAO-SOLEIRA.
2. Servo ligado. Segure **FWD**: o robô vai até o próximo passo e para. Solte e segure de novo para o seguinte. **BWD** volta.
3. Para rodar seguido: clique em **INTERLOCK** e segure **TEST START**. O arco **não** abre, a menos que WELD ON/OFF esteja aceso.

**Rodar em PLAY**

1. Feche a porta (clique nela) e aperte o botão azul **RESET PROTEÇÃO** na coluna de comando.
2. Chave em **PLAY**. **SERVO ON READY**: o servo liga direto.
3. **JOB ▸ CYCLE** escolhe STEP (uma linha por START), 1 CYCLE (o job uma vez) ou AUTO (repete).
4. Botão verde **START**. **HOLD** pausa; solte o HOLD e aperte START para continuar.

![Job rodando em PLAY](guia/play.jpg)

Listagem do job mais simples, CORDAO-SOLEIRA:

```
0000 NOP
0001 MOVJ VJ=30.00
0002 'C4 SOLEIRA, CORDAO 1
0003 MOVJ VJ=50.00
0004 MOVJ VJ=40.00
0005 MOVL V=1200
0006 ARCON AC=110 AVP=100
0007 MOVL V=60
0008 ARCOF
0009 MOVL V=1200
0010 MOVJ VJ=40.00
0011 END
```

## 7. Parte 3: ensinar e programar (INFORM)

1. **JOB ▸ CREATE NEW JOB**, digite o nome.
2. Em TEACH, com o servo ligado, leve o robô ao ponto.
3. **MOTION TYPE** escolhe MOVJ, MOVL ou MOVC. Toque na velocidade da linha de edição para mudar.
4. **ENTER** grava o passo depois da linha do cursor. No meio do job: **INSERT** e depois ENTER.
5. **MODIFY + ENTER** regrava a posição do passo. **DELETE + ENTER** apaga a linha.
6. **INFORM LIST** abre as outras instruções.

![INFORM LIST aberta](guia/inform.jpg)

| Instrução | Exemplo | O que faz |
|---|---|---|
| MOVJ | MOVJ VJ=50.00 | movimento por eixo; VJ em % (0,78 a 100) |
| MOVL | MOVL V=60 | linha reta; V em cm/min (66 a 9000 na tabela de play) |
| MOVC | MOVC V=60 | arco de círculo; precisa de 3 passos MOVC seguidos |
| DOUT | DOUT OT#(1) ON | liga ou desliga uma saída |
| PULSE | PULSE OT#(3) T=0.50 | pulso em uma saída |
| DIN | DIN B001 IG#(3) | lê uma entrada ou um grupo de 8 entradas para uma variável |
| WAIT | WAIT IN#(2)=ON T=5.0 | espera a condição (com tempo limite opcional) |
| TIMER | TIMER T=1.00 | espera um tempo |
| JUMP / *rótulo | JUMP *SOLDA IF IN#(1)=ON | desvio, com condição opcional |
| CALL / RET | CALL JOB:LIMPA-TOCHA | chama outro job e volta |
| PAUSE | PAUSE IF IN#(5)=OFF | para o job |
| SET, INC, DEC, ADD, SUB | INC B000 | contas com variáveis B, I, D, R |
| ARCON | ARCON AC=110 AVP=100 | abre o arco: corrente em A, tensão em % da sinérgica |
| ARCON ASF# | ARCON ASF#(1) | abre o arco com o arquivo de condições de início |
| ARCOF | ARCOF | fecha o arco |
| ARCSET | ARCSET AC=120 | muda corrente ou tensão com o arco aberto |

Passos de movimento não são digitados: são **ensinados** com o robô no lugar, como no controlador. **DISPLAY ▸ EX. MEMORY** mostra o job no formato de arquivo **.JBI**, com as posições em pulsos.

### Soldar um cordão

1. Ensine um passo de aproximação (MOVJ), a 100 mm ou mais da chapa.
2. Ensine o **início do cordão** (MOVL): ponta do arame encostada na junta, tocha inclinada para a junta.
3. **INFORM LIST ▸ DEVICE ▸ ARCON**.
4. Ensine o **fim do cordão** com MOVL e a velocidade de solda (60 cm/min é um bom começo para 110 A).
5. **ARCOF**. Ensine um passo de afastamento.

### O que o simulador avalia em cada ponto do cordão

| Critério | Faixa boa | Fora da faixa |
|---|---|---|
| Posição do arame na junta | desvio até 1,5 mm | cordão fora da junta |
| Ângulo da tocha com a normal da junta | até 22° | falta de fusão de um lado |
| Calor: corrente ÷ velocidade | 1,2 a 3 A por cm/min | abaixo: cordão frio; acima: furo na chapa |
| Robô parado com o arco aberto | menos de 0,8 s | furo |
| Gás de proteção | presente | poros |
| Grampos | fechados | carroceria solta: cordão reprovado |
| Bocal | respingo abaixo de 100 % | com o bocal entupido de respingo o gás não protege a poça: poros. Faça a limpeza da tocha |

O rótulo de cada junta mostra a porcentagem conforme. Na chapa, o cordão aparece como o metal de verdade: escamas cinza sobrepostas, a auréola azulada da zona afetada pelo calor e respingos colados em volta. A forma conta o que aconteceu: cordão frio sai estreito e alto, o furo vira uma cratera escura, o ângulo errado deixa o cordão largo e chato, e a falta de gás enche de poros. Para pintar cada trecho pela causa do defeito, marque **Cores de diagnóstico da solda** na lista de opções da cena.

**Efeitos da solda:** clarão azulado do arco com a poça alaranjada, fagulhas que saem para fora da junta, caem, quicam no piso e esfriam, fumos subindo, e a **brasa**: o metal recém-depositado sai quase branco e passa por laranja e vermelho até apagar em cerca de 5 s. A opção **Som do arco** liga o chiado com estalos. O clarão e o brilho dependem da opção **Alta qualidade**.

![O cordão logo depois de soldado: a ponta ainda em brasa, a zona afetada pelo calor e os respingos](guia/brasa.jpg) A carroceria é **APROVADA** quando os cinco cordões estão conformes.

![Os cordões prontos na lateral](guia/cordoes.jpg)

**ARC WELDING ▸ ARC START COND.** guarda as condições de início (ASF#(1) = 115 A de fábrica); **ARC END COND.** as de fim; **ARC WELD DIAG.** mostra corrente, tensão, arco, gás e comprimento do arame ao vivo.

![Arquivo de condições de início do arco](guia/tela-asf.jpg)

## 8. Ferramenta e coordenada de usuário

- **ROBOT ▸ TOOL**: dados da ferramenta. A calibração por **5 pontos** usa o pino de referência da célula: encoste a ponta do arame no pino com cinco orientações diferentes.
- **ROBOT ▸ USER COORDINATE**: calibração por **3 pontos** (ORG, XX, XY). UF#1 = CARROCERIA já vem de fábrica.

![Dados da ferramenta](guia/tela-tool.jpg)

## 9. Alarmes e mensagens

| Número | Texto | Quando acontece aqui | O que fazer |
|---|---|---|---|
| 4315 | COLLISION DETECT | tocha ou braço encostou em algo | RESET, ligue o servo em TEACH e saia com o jog |
| 4416 | PULSE LIMIT (MIN./MAX.) | um passo ou a trajetória passa do limite de um eixo, ou o ponto está fora do alcance | regrave o passo |
| 4414 | EXCESSIVE SEGMENT | MOVL ou MOVC passa perto de uma singularidade e um eixo teria de girar rápido demais | mude a orientação ou use MOVJ no trecho |
| 4489 | DEFECTIVE TAUGHT POINT(CIRC) | os 3 pontos do MOVC estão em linha ou repetidos | regrave os passos do arco |

Falta de gás, fim de arame ou arco que não abre **não** geram alarme: o robô entra em HOLD com a mensagem "Arc shortage" e os sinais Gas_Shortage, Wire_Shortage e Arc_Shortage vão para o CLP. Resolva a causa (botão **Célula**), dê RESET e START: o arco reabre no ponto em que parou.

## 10. O CLP comanda o robô: modo REMOTE

![Botão Rede: estado da comunicação, sinais ao vivo e o CLP virtual](guia/rede.jpg)

### Quem é quem na rede

| Equipamento | IP (rede SIM-HUB) | Papel |
|---|---|---|
| CLP CODESYS Control Win | 192.168.100.10 | scanner EtherNet/IP ou cliente Modbus TCP |
| Robô (este simulador) | o IP do cartão no HUB (sugerido 192.168.100.31) | adapter EtherNet/IP (TCP/UDP 44818, UDP 2222) e servidor Modbus TCP (502) |

Os dois protocolos usam **os mesmos sinais**. Use um de cada vez.

### Mapa de dados: CLP → robô (4 bytes, assembly 150)

| Variável | EtherNet/IP | Modbus | No robô | Significado |
|---|---|---|---|---|
| Ext_Servo_On | Ctrl_Robo.0 | coil 0 | EXTERNAL SERVO ON | Pulso (≥ 100 ms): liga a potência dos servos em REMOTE. Segure até Servo_On = 1 |
| Ext_Start | Ctrl_Robo.1 | coil 1 | EXTERNAL START | Pulso: mesmo efeito do botão START. Só vale em REMOTE, com servo ligado e sem alarme |
| Ext_Hold | Ctrl_Robo.2 | coil 2 | EXTERNAL HOLD | Nível: em 1 o robô fica em HOLD (para e não parte). Mantenha em 0 para rodar |
| Alarm_Reset | Ctrl_Robo.3 | coil 3 | ALARM/ERROR RESET | Pulso: apaga alarmes e erros (com a causa removida) |
| Call_Master_Job | Ctrl_Robo.4 | coil 4 | CALL MASTER JOB | Pulso: chama o início do job mestre (robô parado) |
| Proibir_Solda | Ctrl_Robo.5 | coil 5 | WORK PROHIBITED | Nível: em 1 o job roda sem abrir o arco (teste de trajetória) |
| Num_Job | byte 1 | holding register 0 | IG#(3) = IN#(17)..IN#(24) | Número do job (1 a 255), em binário; o job mestre lê com DIN B001 IG#(3) |
| Clp_Bit1 | Clp_Bits.0 | coil 16 | IN#(25) | Sinal livre para o job: IN#(25) |
| Clp_Bit2 | Clp_Bits.1 | coil 17 | IN#(26) | IN#(26) |
| Clp_Bit3 | Clp_Bits.2 | coil 18 | IN#(27) | IN#(27) |
| Clp_Bit4 | Clp_Bits.3 | coil 19 | IN#(28) | IN#(28) |
| Clp_Bit5 | Clp_Bits.4 | coil 20 | IN#(29) | IN#(29) |
| Clp_Bit6 | Clp_Bits.5 | coil 21 | IN#(30) | IN#(30) |
| Clp_Bit7 | Clp_Bits.6 | coil 22 | IN#(31) | IN#(31) |
| Clp_Bit8 | Clp_Bits.7 | coil 23 | IN#(32) | IN#(32) |

### Mapa de dados: robô → CLP (8 bytes, assembly 100)

| Variável | EtherNet/IP | Modbus | No robô | Significado |
|---|---|---|---|---|
| Running | Estado1.0 | discrete input 0 | RUNNING | Job em execução (lâmpada START acesa) |
| Servo_On | Estado1.1 | discrete input 1 | SERVO IS ON | Potência dos servos ligada |
| Top_Master_Job | Estado1.2 | discrete input 2 | TOP OF MASTER JOB | A execução está no início do job mestre |
| Alarm_Occur | Estado1.3 | discrete input 3 | ALARM/ERROR OCCURRED | Há alarme ou erro ativo (apague com Alarm_Reset) |
| Remote_Sel | Estado1.4 | discrete input 4 | REMOTE MODE SELECTED | Chave do pendant em REMOTE: só neste modo o CLP comanda |
| Play_Sel | Estado1.5 | discrete input 5 | PLAY MODE SELECTED | Chave em PLAY |
| Teach_Sel | Estado1.6 | discrete input 6 | TEACH MODE SELECTED | Chave em TEACH |
| Work_Home | Estado1.7 | discrete input 7 | WORK HOME POSITION | Robô no cubo da posição de trabalho (tocha recolhida, fora da linha) |
| Hold_Status | Estado2.0 | discrete input 8 | HOLD | Robô em HOLD (botão, Ext_Hold ou falha do processo de solda) |
| Estop_Ok | Estado2.1 | discrete input 9 | simulador | 1 = nenhuma emergência atuada |
| Protecao_Ok | Estado2.2 | discrete input 10 | simulador | 1 = porta fechada, cortinas livres e RESET feito |
| Arc_On | Estado2.3 | discrete input 11 | ARC ON | Arco aberto (corrente de solda detectada) |
| Gas_Shortage | Estado2.4 | discrete input 12 | GAS SHORTAGE (MONITOR) | Falta de gás de proteção |
| Wire_Shortage | Estado2.5 | discrete input 13 | WIRE SHORTAGE (MONITOR) | Fim do arame |
| Arc_Shortage | Estado2.6 | discrete input 14 | ARC SHORTAGE (MONITOR) | O arco não abriu ou apagou durante o cordão |
| Rob_Parado | Estado2.7 | discrete input 15 | simulador | Robô sem movimento |
| Rob_Bit1 | Rob_Bits.0 | discrete input 16 | OT#(17) | Sinal livre: OT#(17) do job |
| Rob_Bit2 | Rob_Bits.1 | discrete input 17 | OT#(18) | OT#(18) |
| Rob_Bit3 | Rob_Bits.2 | discrete input 18 | OT#(19) | OT#(19) |
| Rob_Bit4 | Rob_Bits.3 | discrete input 19 | OT#(20) | OT#(20) |
| Rob_Bit5 | Rob_Bits.4 | discrete input 20 | OT#(21) | OT#(21) |
| Rob_Bit6 | Rob_Bits.5 | discrete input 21 | OT#(22) | OT#(22) |
| Rob_Bit7 | Rob_Bits.6 | discrete input 22 | OT#(23) | OT#(23) |
| Rob_Bit8 | Rob_Bits.7 | discrete input 23 | OT#(24) | OT#(24) |
| Carroceria_Na_Estacao | Processo1.0 | discrete input 24 | IN#(1) | Skid no batente, carroceria nos pinos |
| Grampos_Fechados | Processo1.1 | discrete input 25 | IN#(2) | Grampos fechados |
| Grampos_Abertos | Processo1.2 | discrete input 26 | IN#(3) | Grampos abertos |
| Limpeza_Concluida | Processo1.3 | discrete input 27 | IN#(4) | Ciclo da limpeza da tocha terminado |
| Botao_Partida | Processo1.4 | discrete input 28 | IN#(5) | Botão PARTIDA da coluna de comando |
| Protecao_Fechada | Processo1.5 | discrete input 29 | IN#(6) | Porta fechada e cortinas livres |
| Gas_Ok | Processo1.6 | discrete input 30 | IN#(7) | Pressostato do gás |
| Arame_Ok | Processo1.7 | discrete input 31 | IN#(8) | Sensor de fim de arame |
| Transportador_Parado | Processo2.0 | discrete input 32 | IN#(9) | Linha de skids parada |
| Num_Job_Atual | byte 5 | input register 0 | simulador | Número do job que o CLP pediu, enquanto Running = 1 (0 = parado) |
| Contador_Carrocerias | bytes 6 e 7 (INT) | input register 1 | simulador | Carrocerias que já saíram da estação |

### Só no Modbus: input registers

| Registrador | Variável | Significado |
|---|---|---|
| 0 | Num_Job_Atual | Número do job em execução |
| 1 | Contador_Carrocerias | Carrocerias que saíram da estação |
| 2 | Tcp_X | Posição X do TCP em ROBOT, mm |
| 3 | Tcp_Y | Posição Y do TCP, mm |
| 4 | Tcp_Z | Posição Z do TCP, mm |
| 5 | Vel_Tcp | Velocidade do TCP, mm/s |
| 6 | Corrente_Solda | Corrente de solda medida, A |
| 7 | Tensao_Solda | Tensão de solda medida, V × 10 |
| 8 | Linha_Job | Linha do job em execução |
| 9 | Carrocerias_Aprovadas | Carrocerias com os 5 cordões conformes |

Endereços base 0. Uma variável por sinal, sem vetores.

### A sequência que o CLP tem de fazer

1. No pendant: chave em **REMOTE**. O robô responde **Remote_Sel = 1**. Porta fechada e RESET PROTEÇÃO feito (**Protecao_Ok = 1**).
2. Se **Alarm_Occur = 1**: pulso em **Alarm_Reset**.
3. Pulso em **Ext_Servo_On** até **Servo_On = 1**.
4. Pulso em **Call_Master_Job** até **Top_Master_Job = 1**.
5. Escreva o número em **Num_Job** e dê um pulso em **Ext_Start**. **Running** vai a 1.
6. O job mestre lê o número com `DIN B001 IG#(3)` e chama o job: 1 = SOLDA-CARROCERIA, 2 = LIMPA-TOCHA, 3 = CORDAO-SOLEIRA.
7. Quando **Running** volta a 0, o job terminou. Volte ao passo 4 para o próximo.
8. Para pausar: **Ext_Hold = 1**. Para continuar: Ext_Hold = 0 e pulso em Ext_Start.

Job mestre de fábrica (MASTER):

```
0000 NOP
0001 'O CLP ESCREVE O NUMERO EM IG#(3)
0002 DIN B001 IG#(3)
0003 CALL JOB:SOLDA-CARROCERIA IF B001=1
0004 CALL JOB:LIMPA-TOCHA IF B001=2
0005 CALL JOB:CORDAO-SOLEIRA IF B001=3
0006 END
```

**Estado seguro:** se o cabo cair, o CLP for para STOP (EtherNet/IP) ou o cliente Modbus ficar 2 s sem falar, todos os sinais do CLP vão a zero e o robô para. A faixa "Simulador:" avisa.

**Sem CLP?** No botão **Rede**, ligue o **CLP virtual**: ele faz essa mesma sequência sozinho, para você ver os sinais mudando. Uma diferença: se o job parar no meio por emergência ou porta aberta, o CLP virtual continua de onde parou, e o PRG_ROBO deste guia volta ao início do job mestre. Para ver tudo funcionando com um clique, use o botão **▶ Demonstração** (seção 1).

### CODESYS com EtherNet/IP

1. **File ▸ New Project ▸ Standard project**, device **CODESYS Control Win V3 x64**.
2. **Device ▸ Add Device ▸ Ethernet Adapter ▸ Ethernet**. Interface **SIM-HUB (192.168.100.10)**; desmarque "Adjust operating system settings".
3. **Ethernet ▸ Add Device ▸ EtherNet/IP Scanner**.
4. **Tools ▸ Device Repository ▸ Install**: o EDS do cartão (no HUB: Arquivos para o CLP; na tela: Rede ▸ Baixar EDS).
5. **EtherNet_IP_Scanner ▸ Add Device ▸ YRC1000 SIM**. Aba General: o **IP do robô**.
6. Aba **Connections**: Exclusive Owner, O→T 4 bytes, T→O 8 bytes, **RPI 20 ms**, T→O Point to Point.
7. Crie a **GVL_ROBO** (arquivo pronto, abaixo) e, na aba **EtherNet/IP I/O Mapping**, abra cada byte e ligue bit a bit: Ctrl_Robo.0 → Ext_Servo_On, Estado1.0 → Running, e assim por diante. O comentário de cada variável diz o bit.
8. Crie o **PRG_ROBO** (abaixo) numa tarefa de 20 ms. Login, Start.

### CODESYS com Modbus TCP

1. Passos 1 e 2 iguais.
2. **Ethernet ▸ Add Device ▸ Modbus TCP Master** e, nele, **Modbus TCP Slave** com o IP do robô, porta 502.
3. Canais: **Read Discrete Inputs (02)**, offset 0, 40 bits; **Read Input Registers (04)**, offset 0, 10 registradores; **Write Multiple Coils (15)**, offset 0, 24 bits; **Write Single Register (06)**, offset 0 (Num_Job). Ciclo de 50 ms.
4. Mapeie cada bit na variável de mesmo nome da GVL_ROBO.

O YRC1000 de verdade não tem Modbus TCP de fábrica; a rede dele com o CLP é EtherNet/IP, PROFINET, EtherCAT ou CC-Link. O EDS deste simulador também **não** é o EDS oficial da Yaskawa.

### GVL_ROBO

```
(* GVL_ROBO: sinais trocados com o robô Yaskawa GP25 / YRC1000 (simulador). Gerado de src/mapa-rede.js.
   EtherNet/IP: mapeie cada variável no bit indicado (aba EtherNet/IP I/O Mapping).
   Modbus TCP: coil / discrete input / registrador indicado (endereços base 0). *)
VAR_GLOBAL
    (* ---- CLP -> robô (saídas do CLP) ---- *)
    Ext_Servo_On          : BOOL;  (* Ctrl_Robo.0 | Modbus coil 0 | EXTERNAL SERVO ON | Pulso ( 100 ms): liga a potencia dos servos em REMOTE. Segure ate Servo_On = 1 *)
    Ext_Start             : BOOL;  (* Ctrl_Robo.1 | Modbus coil 1 | EXTERNAL START | Pulso: mesmo efeito do botao START. So vale em REMOTE, com servo ligado e sem alarme *)
    Ext_Hold              : BOOL;  (* Ctrl_Robo.2 | Modbus coil 2 | EXTERNAL HOLD | Nivel: em 1 o robo fica em HOLD (para e nao parte). Mantenha em 0 para rodar *)
    Alarm_Reset           : BOOL;  (* Ctrl_Robo.3 | Modbus coil 3 | ALARM/ERROR RESET | Pulso: apaga alarmes e erros (com a causa removida) *)
    Call_Master_Job       : BOOL;  (* Ctrl_Robo.4 | Modbus coil 4 | CALL MASTER JOB | Pulso: chama o inicio do job mestre (robo parado) *)
    Proibir_Solda         : BOOL;  (* Ctrl_Robo.5 | Modbus coil 5 | WORK PROHIBITED | Nivel: em 1 o job roda sem abrir o arco (teste de trajetoria) *)
    Num_Job               : BYTE;  (* byte 1 | Modbus holding 0 | IG#(3) = IN#(17)..IN#(24) | Numero do job (1 a 255), em binario; o job mestre le com DIN B001 IG#(3) *)
    Clp_Bit1              : BOOL;  (* Clp_Bits.0 | Modbus coil 16 | IN#(25) | Sinal livre para o job: IN#(25) *)
    Clp_Bit2              : BOOL;  (* Clp_Bits.1 | Modbus coil 17 | IN#(26) | IN#(26) *)
    Clp_Bit3              : BOOL;  (* Clp_Bits.2 | Modbus coil 18 | IN#(27) | IN#(27) *)
    Clp_Bit4              : BOOL;  (* Clp_Bits.3 | Modbus coil 19 | IN#(28) | IN#(28) *)
    Clp_Bit5              : BOOL;  (* Clp_Bits.4 | Modbus coil 20 | IN#(29) | IN#(29) *)
    Clp_Bit6              : BOOL;  (* Clp_Bits.5 | Modbus coil 21 | IN#(30) | IN#(30) *)
    Clp_Bit7              : BOOL;  (* Clp_Bits.6 | Modbus coil 22 | IN#(31) | IN#(31) *)
    Clp_Bit8              : BOOL;  (* Clp_Bits.7 | Modbus coil 23 | IN#(32) | IN#(32) *)
    (* ---- robô -> CLP (entradas do CLP) ---- *)
    Running               : BOOL;  (* Estado1.0 | Modbus discrete input 0 | RUNNING | Job em execucao (lampada START acesa) *)
    Servo_On              : BOOL;  (* Estado1.1 | Modbus discrete input 1 | SERVO IS ON | Potencia dos servos ligada *)
    Top_Master_Job        : BOOL;  (* Estado1.2 | Modbus discrete input 2 | TOP OF MASTER JOB | A execucao esta no inicio do job mestre *)
    Alarm_Occur           : BOOL;  (* Estado1.3 | Modbus discrete input 3 | ALARM/ERROR OCCURRED | Ha alarme ou erro ativo (apague com Alarm_Reset) *)
    Remote_Sel            : BOOL;  (* Estado1.4 | Modbus discrete input 4 | REMOTE MODE SELECTED | Chave do pendant em REMOTE: so neste modo o CLP comanda *)
    Play_Sel              : BOOL;  (* Estado1.5 | Modbus discrete input 5 | PLAY MODE SELECTED | Chave em PLAY *)
    Teach_Sel             : BOOL;  (* Estado1.6 | Modbus discrete input 6 | TEACH MODE SELECTED | Chave em TEACH *)
    Work_Home             : BOOL;  (* Estado1.7 | Modbus discrete input 7 | WORK HOME POSITION | Robo no cubo da posicao de trabalho (tocha recolhida, fora da linha) *)
    Hold_Status           : BOOL;  (* Estado2.0 | Modbus discrete input 8 | HOLD | Robo em HOLD (botao, Ext_Hold ou falha do processo de solda) *)
    Estop_Ok              : BOOL;  (* Estado2.1 | Modbus discrete input 9 | simulador | 1 = nenhuma emergencia atuada *)
    Protecao_Ok           : BOOL;  (* Estado2.2 | Modbus discrete input 10 | simulador | 1 = porta fechada, cortinas livres e RESET feito *)
    Arc_On                : BOOL;  (* Estado2.3 | Modbus discrete input 11 | ARC ON | Arco aberto (corrente de solda detectada) *)
    Gas_Shortage          : BOOL;  (* Estado2.4 | Modbus discrete input 12 | GAS SHORTAGE (MONITOR) | Falta de gas de protecao *)
    Wire_Shortage         : BOOL;  (* Estado2.5 | Modbus discrete input 13 | WIRE SHORTAGE (MONITOR) | Fim do arame *)
    Arc_Shortage          : BOOL;  (* Estado2.6 | Modbus discrete input 14 | ARC SHORTAGE (MONITOR) | O arco nao abriu ou apagou durante o cordao *)
    Rob_Parado            : BOOL;  (* Estado2.7 | Modbus discrete input 15 | simulador | Robo sem movimento *)
    Rob_Bit1              : BOOL;  (* Rob_Bits.0 | Modbus discrete input 16 | OT#(17) | Sinal livre: OT#(17) do job *)
    Rob_Bit2              : BOOL;  (* Rob_Bits.1 | Modbus discrete input 17 | OT#(18) | OT#(18) *)
    Rob_Bit3              : BOOL;  (* Rob_Bits.2 | Modbus discrete input 18 | OT#(19) | OT#(19) *)
    Rob_Bit4              : BOOL;  (* Rob_Bits.3 | Modbus discrete input 19 | OT#(20) | OT#(20) *)
    Rob_Bit5              : BOOL;  (* Rob_Bits.4 | Modbus discrete input 20 | OT#(21) | OT#(21) *)
    Rob_Bit6              : BOOL;  (* Rob_Bits.5 | Modbus discrete input 21 | OT#(22) | OT#(22) *)
    Rob_Bit7              : BOOL;  (* Rob_Bits.6 | Modbus discrete input 22 | OT#(23) | OT#(23) *)
    Rob_Bit8              : BOOL;  (* Rob_Bits.7 | Modbus discrete input 23 | OT#(24) | OT#(24) *)
    Carroceria_Na_Estacao : BOOL;  (* Processo1.0 | Modbus discrete input 24 | celula IN#(1) | Skid no batente, carroceria nos pinos *)
    Grampos_Fechados      : BOOL;  (* Processo1.1 | Modbus discrete input 25 | celula IN#(2) | Grampos fechados *)
    Grampos_Abertos       : BOOL;  (* Processo1.2 | Modbus discrete input 26 | celula IN#(3) | Grampos abertos *)
    Limpeza_Concluida     : BOOL;  (* Processo1.3 | Modbus discrete input 27 | celula IN#(4) | Ciclo da limpeza da tocha terminado *)
    Botao_Partida         : BOOL;  (* Processo1.4 | Modbus discrete input 28 | celula IN#(5) | Botao PARTIDA da coluna de comando *)
    Protecao_Fechada      : BOOL;  (* Processo1.5 | Modbus discrete input 29 | celula IN#(6) | Porta fechada e cortinas livres *)
    Gas_Ok                : BOOL;  (* Processo1.6 | Modbus discrete input 30 | celula IN#(7) | Pressostato do gas *)
    Arame_Ok              : BOOL;  (* Processo1.7 | Modbus discrete input 31 | celula IN#(8) | Sensor de fim de arame *)
    Transportador_Parado  : BOOL;  (* Processo2.0 | Modbus discrete input 32 | celula IN#(9) | Linha de skids parada *)
    Num_Job_Atual         : BYTE;  (* byte 5 | Modbus input register 0 | simulador | Numero do job que o CLP pediu, enquanto Running = 1 (0 = parado) *)
    Contador_Carrocerias  : INT;   (* byte 6 | Modbus input register 1 | simulador | Carrocerias que ja sairam da estacao *)
    (* ---- operação (use na sua IHM ou force no CODESYS) ---- *)
    Cmd_Partir            : BOOL;  (* pedido de partida do job Num_Programa: cada borda de subida roda o job uma vez *)
    Cmd_Parar             : BOOL;  (* HOLD externo: o robô para; ao soltar, continua de onde parou *)
    Cmd_Sem_Arco          : BOOL;  (* roda o job sem abrir o arco (teste de trajetória) *)
    Num_Programa          : BYTE := 1;  (* 1 SOLDA-CARROCERIA, 2 LIMPA-TOCHA, 3 CORDAO-SOLEIRA *)
END_VAR
```

### PRG_ROBO (texto estruturado)

```
(* PRG_ROBO: sequência de comando do YRC1000 em modo REMOTE. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada pela rede em tools/teste-rede.js.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda.
   No pendant: chave em REMOTE e o job MASTER registrado como job mestre (já vem assim de fábrica no simulador). *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 apaga alarmes, 2 liga o servo, 3 chama o job mestre, 4 espera o pedido e parte, 5 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já atendeu este pedido de partida *)
    Retomar : BOOL;         (* o job parou em HOLD no meio: ao soltar, continuar *)
END_VAR

Ext_Hold      := Cmd_Parar;               (* nível: 1 = robô em HOLD *)
Proibir_Solda := Cmd_Sem_Arco;
Num_Job       := Num_Programa;            (* o job mestre lê este número em IG#(3) *)

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Ext_Servo_On := FALSE; Ext_Start := FALSE; Alarm_Reset := FALSE; Call_Master_Job := FALSE;

IF NOT Remote_Sel THEN
    Passo := 0;                           (* o CLP só comanda com a chave do pendant em REMOTE *)
END_IF

CASE Passo OF
0:  IF Remote_Sel THEN Passo := 1; END_IF
1:  IF NOT Alarm_Occur THEN Passo := 2; ELSE Alarm_Reset := Pisca; END_IF            (* apaga alarmes e erros *)
2:  IF Alarm_Occur THEN Passo := 1;
    ELSIF Servo_On THEN Passo := 3; ELSE Ext_Servo_On := Pisca; END_IF                (* liga a potência dos servos *)
3:  IF NOT Servo_On THEN Passo := 1;
    ELSIF Top_Master_Job THEN Passo := 4; ELSE Call_Master_Job := Pisca; END_IF       (* volta ao início do job mestre *)
4:  Retomar := FALSE;
    IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;
    ELSIF Running THEN Passo := 5;
    ELSIF Cmd_Partir AND NOT Feito AND NOT Cmd_Parar THEN Ext_Start := Pisca; END_IF  (* partida *)
5:  IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;                                   (* emergência, porta, colisão, falha de arco: recomeça *)
    ELSIF Hold_Status THEN Retomar := TRUE;                                           (* parado em HOLD: espera soltar *)
    ELSIF Running THEN Retomar := FALSE;
    ELSIF Retomar THEN Ext_Start := Pisca;                                            (* soltou o HOLD: continua de onde parou *)
    ELSIF Tempo.ET > T#500MS THEN Feito := TRUE; Passo := 3; END_IF                   (* o job terminou *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                                         (* novo pedido = nova borda de Cmd_Partir *)
```

| Bloco | O que faz | Por que é assim |
|---|---|---|
| Ext_Hold, Proibir_Solda, Num_Job | copia os comandos do operador para o robô a cada ciclo | são sinais de nível: valem enquanto estiverem em 1 |
| Tempo e Pisca | mede o tempo dentro do passo e gera 300 ms ligado / 300 ms desligado | o robô reage à borda de subida; um pulso de 300 ms é 15 vezes o RPI de 20 ms, então nunca se perde |
| Passo 0 | espera Remote_Sel | fora de REMOTE o robô ignora o CLP |
| Passos 1 e 2 | apaga alarmes e liga o servo | o servo não liga com alarme ativo |
| Passo 3 | chama o job mestre | garante que a execução começa da primeira linha |
| Passo 4 | parte quando há Cmd_Partir novo | Feito impede repetir o mesmo pedido |
| Passo 5 | acompanha a execução | Hold_Status separa "pausado" de "terminou"; ao soltar o HOLD ele manda Ext_Start de novo |
| Qualquer passo | volta ao passo 1 se o servo cair ou houver alarme | emergência, porta, colisão ou falha de arco: recomeça pela ordem certa |

### Testar

| Ação | Resultado esperado |
|---|---|
| Chave em REMOTE, CLP em RUN, Cmd_Partir = 0 | Servo_On = 1, Top_Master_Job = 1, robô parado |
| Num_Programa = 2, Cmd_Partir = 1 | LIMPA-TOCHA roda uma vez (cerca de 10 s); Num_Job_Atual = 2 enquanto Running = 1 |
| Num_Programa = 3 com a carroceria na estação | CORDAO-SOLEIRA: Arc_On = 1 durante o cordão |
| Num_Programa = 1, Cmd_Partir = 0 → 1 | ciclo completo: cerca de 156 s; Contador_Carrocerias sobe para 1 |
| Cmd_Parar = 1 no meio do job | Hold_Status = 1, robô para; Cmd_Parar = 0 e ele continua de onde parou |
| Cmd_Sem_Arco = 1 | o job roda sem abrir o arco (Arc_On fica em 0) |
| Tirar o CLP de RUN no meio do job | o robô para; a tela avisa que a comunicação caiu |
| Abrir a porta da célula | Servo_On = 0, Protecao_Ok = 0; o PRG_ROBO volta ao passo 1 e espera |

Esses resultados foram conferidos pela rede no teste automático (`tools/teste-rede.js`), com a mesma lógica do PRG_ROBO. **Não foi testado com o CODESYS real nem dentro do HUB.**

## 11. Problemas comuns

Os problemas da realidade virtual estão na seção 1, em "Realidade virtual no celular".

| Sintoma | Causa provável | Solução |
|---|---|---|
| As teclas de eixo não movem | servo desligado ou enable switch solto | SERVO ON READY e clique em Meio |
| SERVO ON READY não liga em PLAY | porta aberta, cortina interrompida ou falta o RESET PROTEÇÃO | feche a porta e aperte o botão azul da coluna |
| START não parte | chave fora de PLAY, HOLD apertado, alarme ativo ou servo desligado | veja a linha de mensagem e a faixa "Simulador:" |
| O arco não abre em TEACH | é assim: em TEACH o arco só abre com WELD ON/OFF aceso | acenda WELD ON/OFF ou rode em PLAY |
| "Arc shortage" logo no ARCON | sem carroceria na estação, ponta do arame longe da chapa, sem gás ou sem arame | confira IN#(1), o stick-out e o botão Célula |
| Cordão reprovado com a trajetória certa | grampos abertos ou velocidade errada para a corrente | DOUT OT#(1) ON e WAIT IN#(2)=ON antes de soldar; mantenha 1,2 a 3,0 A por cm/min |
| Alarme 4315 ao aproximar | a tocha encostou na chapa, no grampo ou na estação de limpeza | RESET, servo em TEACH e saia com o jog |
| Não consigo editar | modo OPERATION | SYSTEM INFO ▸ SECURITY ▸ EDITING |
| Em REMOTE nada acontece | CLP sem a sequência, ou proteção aberta | veja os sinais no botão Rede; confira Protecao_Ok e Alarm_Occur |
| O CLP conecta mas o robô ignora | chave fora de REMOTE | chave do pendant em REMOTE (Remote_Sel = 1) |
| EtherNet/IP conecta e cai | tamanhos errados na conexão, ou robô e CLP no mesmo IP | O→T 4 bytes, T→O 8 bytes; cada um no seu IP da SIM-HUB |
| A cena ficou lenta | computador sem placa de vídeo dedicada | desmarque "Alta qualidade" na lista de opções da cena |

## 12. Missões

O botão **Missões** traz 18 exercícios em sequência. Cada um é marcado sozinho quando você consegue.

![Missões](guia/missoes.jpg)

**1 · Ligar e mover (TEACH)**

- **Ligar o servo.** Com a chave em TEACH, aperte [SERVO ON READY] (a lâmpada SERVO ON pisca) e segure o enable switch no meio (faixa abaixo do pendant): a lâmpada fica acesa.
- **Mover os seis eixos em JOINT.** Com [COORD] em JOINT, mova cada eixo S, L, U, R, B e T pelo menos 5°. Mude a velocidade com [FAST] e [SLOW].
- **Mover em coordenadas cartesianas.** Aperte [COORD] até o ícone XYZ e desloque a tocha pelo menos 50 mm em X, em Y e em Z.
- **Mover no sistema da ferramenta.** Com [COORD] em TOOL, avance e recue a tocha pelo eixo Z da ferramenta (a direção do arame) e gire em torno da ponta.
- **Emergência e religar.** Aperte o botão de emergência do pendant, destrave e ligue o servo de novo.

**2 · Conferir e rodar**

- **Conferir um job passo a passo.** Em JOB ▸ SELECT JOB escolha CORDAO-SOLEIRA. Em TEACH, com o servo ligado, segure [FWD] até o robô chegar a cada passo (pelo menos 4 passos). Experimente voltar com [BWD].
- **Primeiro cordão em PLAY.** Peça uma carroceria (gaveta Célula) e feche os grampos (saída OT#(1) forçada na tela de E/S, em TEACH). Depois: chave em PLAY, porta fechada, RESET PROTEÇÃO, [SERVO ON READY] e [START] com o job CORDAO-SOLEIRA. O cordão C4 precisa sair conforme.
- **HOLD e continuar.** Com um job rodando em PLAY, aperte [HOLD] e depois [START] para continuar.

**3 · Programar em INFORM**

- **Criar um job e ensinar passos.** JOB ▸ CREATE NEW JOB, dê um nome. Leve o robô a três posições diferentes e grave cada uma com [ENTER] ([INSERT] + [ENTER] se o cursor não estiver na última linha).
- **Instruções de E/S.** Com [INFORM LIST], insira no seu job um DOUT (grupo IN/OUT) e um WAIT.
- **Soldar um cordão com o seu job.** Ensine o cordão C5 da soleira no seu job: aproximação (MOVJ), início (MOVL), ARCON, fim do cordão (MOVL com V=60), ARCOF e saída. Rode em PLAY até o C5 sair conforme.
- **Cordão em arco com MOVC.** Solde o cordão C2 da caixa de roda com o seu job: três passos MOVC seguidos (início, meio e fim do arco), com ARCON depois do primeiro.
- **Calibrar a ferramenta.** Em ROBOT ▸ TOOL abra a TOOL 01 e use UTILITY ▸ CALIBRATION: encoste a ponta do arame no pino de referência em cinco posturas diferentes (TC1 a TC5) e complete. O resultado deve ficar a menos de 3 mm do real.

**4 · Processo completo**

- **Uma carroceria aprovada.** Rode o job SOLDA-CARROCERIA em PLAY, ciclo 1 CYCLE: a carroceria entra, é grampeada, recebe os 5 cordões, a tocha é limpa e a carroceria sai aprovada.
- **Três carrocerias em ciclo AUTO.** Com o ciclo em AUTO (JOB ▸ CYCLE), produza três carrocerias aprovadas seguidas, sem retrabalho e sem colisão.
- **Recuperar de uma falha de arco.** Durante um cordão, simule a falta de gás (gaveta Célula). O robô entra em HOLD. Restabeleça o gás, dê RESET e parta de novo.

**5 · Robô em rede com o CLP**

- **Job mestre em REMOTE.** Chave em REMOTE. Pelo CLP (ou pelo CLP virtual da gaveta Rede): ligue o servo, chame o job mestre, escreva o número do job e dê a partida. O job mestre tem de chegar ao END.
- **Carroceria aprovada pelo CLP.** Com o CLP no comando (REMOTE, Num_Job = 1), produza uma carroceria aprovada.

## 13. Instalar e rodar fora do HUB

1. Descompacte a pasta.
2. Dê dois cliques em **INSTALAR.bat** (instala o Node.js se faltar e cria o atalho).
3. Dê dois cliques em **INICIAR_SIMULADOR.bat**. O navegador abre em `http://localhost:3310`.

Não precisa de internet: tudo o que a tela usa vai junto. Os jobs que você cria ficam na pasta `data/`; no HUB, "Restaurar original" apaga essa pasta e volta aos jobs de fábrica.

## 14. Fontes

- Yaskawa, *YRC1000 Operator's Manual* e *YRC1000 Instructions* (folha de teclas do programming pendant, modos, jog, ensino, INFORM, sinais específicos de E/S).
- Yaskawa, *YRC1000 Operator's Manual for Arc Welding* (ARCON, ARCOF, arquivos de condição, teclas da aplicação de arco).
- Yaskawa, ficha técnica do MOTOMAN GP25 (carga, alcance, faixas e velocidades dos eixos).
- ros-industrial/motoman, pacote `motoman_gp25_support` (BSD-3-Clause): cotas das juntas, limites e geometria 3D.
- Cotas do Volkswagen Jetta GLI (geração 7): comprimento 4.747 mm, largura 1.799 mm, altura 1.455 mm, entre-eixos 2.681 mm (auto-data.net).

Yaskawa, MOTOMAN e YRC1000 são marcas da Yaskawa Electric Corporation. Volkswagen e Jetta são marcas da Volkswagen AG. Simulador didático independente, sem vínculo com os fabricantes.
