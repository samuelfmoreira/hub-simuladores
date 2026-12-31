# Bancada didática Soft-Starter SSW05

Bancada didática com a **soft-starter WEG SSW-05 Plus**, igual ao kit da sala de aula: você liga os cabos de borne a borne, ajusta os trimpots e os dip-switches da chave, energiza a bancada e vê o motor partir. Não tem CLP nem rede.

![A bancada com o exercício 2 montado e o motor em tensão plena](guia/tela-geral.png)

## 1. Para quem é

Para quem vai aprender ou ensinar partida suave de motores: ligação de força, alimentação da eletrônica, comando por seletora e por botoeiras, sinalização pelos relés da chave, ajustes, proteções e diagnóstico de falhas. O simulador abre direto na bancada, sem pedir nome nem cadastro.

| Equipamento simulado | Dado |
|---|---|
| Soft-starter | WEG SSW-05 Plus de 3 A (SSW050003T2246TPZ), com 2 entradas digitais em 220 Vca (D1 e D2) e 2 saídas a relé |
| Motor | Eberle URL71B4, 3/4 cv (0,55 kW), 4 polos, 60 Hz, 1675 rpm, 6 pontas: 220 V em triângulo (2,70 A) ou 380 V em estrela (1,55 A), Ip/In 5,0 |
| Rede da bancada | Trifásica 60 Hz, à escolha: 380 V entre fases (220 V fase-neutro) ou 220 V (127 V fase-neutro) |
| Fonte de comando | 24 Vcc e 10 Vcc |
| Comando e sinalização | Botões S0 a S4, seletoras SEL1 e SEL2, emergência, sinaleiros H1 a H7, relés auxiliares KA1 a KA6 e contator KM1 |
| Proteção da bancada | Chave geral, disjuntor C10 com DR de 30 mA e emergência da bancada |

## 2. No HUB

| Item | Como fica |
|---|---|
| CLP e rede | Não usa. O cartão mostra "sem rede, sem CLP" e não é preciso configurar IP |
| Tela | Porta **3400**. Se ela estiver ocupada, o HUB escolhe outra e avisa em "Mensagens do simulador" |
| Alunos em outros PCs | Abrem no navegador o endereço "Na rede" que aparece em "Mensagens do simulador" (ex.: `http://192.168.1.50:3400`). O Firewall do Windows pode pedir permissão na primeira vez |
| Bancada de cada aluno | Cada navegador tem a sua bancada: cabos, ajustes, exercício e progresso ficam guardados no PC onde o simulador roda e voltam na próxima abertura |
| Restaurar original | Apaga as bancadas de todos os alunos, o progresso e as preferências da tela, e volta a porta ao padrão |

Duas abas do mesmo navegador mostram a mesma bancada. Para dois alunos no mesmo PC, use dois navegadores (Chrome e Edge) ou uma janela anônima.

## 3. A tela

| Como fazer | Ação |
|---|---|
| Passar um cabo | Clique num borne e depois no outro. Não precisa acertar o centro: o clique vai para o borne mais próximo. A cor vem da paleta "Cabos", à direita. Esc cancela |
| Tirar um cabo | Dois toques rápidos (ou duplo clique) sobre ele; aparece **Desfazer** por 6 segundos. Também dá para selecionar o cabo e usar Delete ou "Remover cabo" |
| Arrumar um cabo | Clique no cabo e arraste o ✚ do meio para curvar, ou arraste uma ponta para outro borne. "Endireitar" desfaz a curva |
| Ligar a bancada | Painel **Bancada**, à direita: "Ligar chave geral", "Rearmar disjuntor/DR" e "Emergência". Os mesmos comandos funcionam clicando nas peças do painel |
| Botões, seletoras e emergência | Botões: pressione e segure. Seletoras e emergência: um clique alterna |
| Trimpots da SSW-05 | Arraste para cima ou para baixo, use a roda do mouse ou dê duplo clique para digitar o valor |
| Dip-switches e RESET | Clique no dip-switch; segure o botão RESET |
| Ver a SSW-05 de perto | Botão **SSW**, no topo do painel. O ⤢ volta a mostrar a bancada inteira |
| Mover a bancada e dar zoom | Arraste uma área vazia; roda do mouse ou os botões + e − |
| Ficha de um componente | Botão direito sobre ele: foto do componente real e orientações de uso |
| Mudar os módulos de lugar | Botão **Montagem**: arraste os módulos, selecione e gire com ↻ (ou tecla R). "Restaurar posições" volta ao original |
| Tela cheia para a bancada | ☰ esconde o roteiro da esquerda; ⫸ esconde o painel da direita |
| Identificar o aluno | Clique em "Bancada", no canto de cima à direita, e digite nome e turma. É opcional |

Em tela de toque tudo funciona com o dedo: um dedo arrasta a bancada, a pinça dá zoom, e segurar o dedo sobre um componente abre a ficha (sobre um trimpot, abre o campo para digitar o valor).

As quatro abas do meio:

| Aba | Para que serve |
|---|---|
| Painel | A bancada, em 2D ou 3D, com o multímetro e o gráfico |
| Diagrama | O esquema do exercício: verde é ligação feita, âmbar é incompleta, cinza é a que falta. Clique numa ligação para o painel mostrar os bornes |
| Como funciona | Teoria da soft-starter com gráficos calculados pelo simulador para a rede escolhida |
| Manual WEG | O manual da SSW-05 em PDF |

![Aba Diagrama com o exercício 2 completo](guia/diagrama.png)

![Aba Como funciona: teoria com gráficos calculados pelo simulador](guia/como-funciona.png)

## 4. Os módulos da bancada

Os módulos são os cassetes do kit real, encaixados em três fileiras.

| Módulo | O que tem |
|---|---|
| Comando da bancada | Chave geral, disjuntor C10 com DR de 30 mA e emergência da bancada |
| Alimentação | L1, L2, L3, N e PE (dois bornes de cada) e a fonte: 24 Vcc, 10 Vcc, 0 Vcc e PE |
| Soft-starter | SSW-05 Plus: A1 e A2 (eletrônica), D1 e D2 (entradas 220 Vca), 13, 14/23 e 24 (relés), 1/L1, 3/L2, 5/L3 (entrada) e 2/T1, 4/T2, 6/T3 (saída) |
| Motor | As seis pontas (U1, V1, W1, U2, V2, W2) e o PE, com tacômetro, amperímetro e imagem térmica |
| Contatores auxiliares | KA1 a KA6, bobina 24 Vcc, 2 NA + 2 NF cada (13-14, 21-22, 31-32, 43-44) |
| Botão de emergência | Cogumelo com 2 NF (11-12, 21-22) |
| Sinalização 24 Vcc | H1 verde, H2 vermelha e H3 amarela (X1 e X2) |
| Botões sem retenção | S1 (NA), S0 (NF) e S2 (NA + NF) |
| Sinalização / Acionamento | S3 e S4 (NA + NF), H4 verde e H5 vermelha |
| Sinalização / Comutação | Seletoras SEL1 e SEL2 (NA + NF), H6 e H7 amarelas |
| Contator 3P 9A | KM1, bobina 24 Vcc: potência 1-2, 3-4, 5-6; auxiliares 13-14 (NA) e 21-22 (NF); bobina A1 e A2 |

## 5. A SSW-05 Plus

![A SSW-05 de perto no simulador](guia/ssw05-perto.png)

![A frente da SSW-05 do kit real](public/img/componentes/ssw05-frente.jpg)

### Bornes

| Borne | Função |
|---|---|
| 1/L1, 3/L2, 5/L3 | Entrada de força (R, S, T), na ordem certa das fases |
| 2/T1, 4/T2, 6/T3 | Saída para o motor (U, V, W) |
| A1, A2 | Alimentação da eletrônica: 90 a 250 Vca. Na bancada de 380 V, uma fase e o neutro (220 V) |
| D1 | Aciona e desaciona, por nível: com 220 Vca o motor parte; sem tensão, para |
| D2 | Reset de falha: pulso de pelo menos 0,5 s |
| 13 - 14/23 | Relé **Operação**: fecha no comando de aciona e só abre no fim da desaceleração |
| 14/23 - 24 | Relé **Tensão plena**: fecha quando o by-pass fecha e abre no comando de desaciona |

> **Cuidado:** A1-A2 acima de 250 V queima a eletrônica. Na rede de 380 V, nunca ligue duas fases em A1 e A2.

### Trimpots

| Trimpot | Faixa | Ajuste para o motor do kit |
|---|---|---|
| Motor Current | 30 a 100 % | O mais importante: corrente do motor ÷ 3 A. Rede 380 V (estrela): 1,55 ÷ 3 = **52 %**. Rede 220 V (triângulo): 2,70 ÷ 3 = **90 %** |
| Pedestal Voltage | 30 a 80 % | Tensão no instante do comando. Sem carga: 30 %. Com carga, aumente de 5 em 5 % até o motor começar a girar logo no comando |
| Accel Time | 1 a 20 s | Duração da rampa de tensão. No kit: 3 a 5 s |
| Decel Time | OFF a 20 s | Rampa de parada. No kit: OFF (o motor para por inércia). Para estudar a rampa: 5 s |

O valor de cada trimpot é a marca preta triangular na borda; a cruz cinza é só a fenda. O valor exato aparece no painel **SSW-05**, na linha "Ajustes".

### Dip-switches

| Chave | Função | Recomendado |
|---|---|---|
| 1 | Overcurrent (sobrecorrente em regime) | ON |
| 2 | Phase loss (falta de fase) | ON |
| 3 | Phase seq (sequência de fase) | ON |
| 4 | Stall (rotor bloqueado) | ON |
| 5 | Overload (sobrecarga classe 10). Desligar zera a imagem térmica | ON |
| 6 | Reset MAN (botão ou D2) ou AUTO | MAN |

### LEDs

| LED | Significado |
|---|---|
| READY | Aceso: pronta para partir (continua aceso em tensão plena). Piscando: em rampa de partida ou de parada |
| RUN | Tensão plena, com o by-pass fechado |
| FAULT | Falha. Sozinho e piscando, o número de piscadas é o código da falha interna |
| OVERCURRENT, PHASE LOSS, PHASE SEQ, STALL, OVERLOAD | A proteção que atuou |

## 6. Rede de 380 V ou 220 V

A rede é escolhida no painel **Bancada**. Trocar a rede desliga a chave geral.

| Rede | Fechamento do motor | Motor Current | Corrente nominal | Partida direta |
|---|---|---|---|---|
| 380 V entre fases | Estrela: una U2, V2 e W2 | 52 % | 1,55 A | 7,8 A |
| 220 V entre fases | Triângulo: U1-W2, V1-U2, W1-V2 | 90 % | 2,70 A | 13,5 A |

Os textos dos exercícios, os gabaritos, os testes automáticos e a aba "Como funciona" se ajustam sozinhos à rede escolhida.

## 7. Exercícios

A lista fica à esquerda. Cada exercício tem conceitos do manual WEG, roteiro, diagrama, perguntas e o botão **Verificar montagem**, que confere as ligações contra o gabarito e depois roda testes de funcionamento sobre a sua montagem. Clique num item com problema para o painel mostrar os bornes.

| Nº | Exercício | O que se monta | O que o teste confere |
|---|---|---|---|
| 1 | Energização e reconhecimento | Força em 1/L1, 3/L2, 5/L3 e a eletrônica em A1 e A2 | READY ao energizar; sequência de fase invertida é detectada |
| 2 | Partida e parada com seletora | Motor em estrela, SEL1 comandando D1, Motor Current ajustado | Partida e parada pela SEL1 |
| 3 | Sinalização pelos relés | H3 em operação, H1 em tensão plena e H2 parado, com KA1 | Sinalização parado, rampa e regime |
| 4 | Botoeiras com relé auxiliar | S1 liga, S0 desliga, emergência e selo em KA1 (24 Vcc); contato de KA1 leva 220 Vca a D1 | Liga, desliga e emergência |
| 5 | Selo pelo relé da SSW-05 | S1 e S0 em 220 Vca, selo pelo relé Operação e reset por S2 em D2 | Liga, selo, desliga e reset por D2 |
| 6 | Ajustes e sobrecarga | Os quatro trimpots, freio virtual, reset MAN e AUTO | OVERLOAD, OVERCURRENT, rotor bloqueado e reset automático |
| 7 | Diagnóstico | Cabo solto, fases trocadas na entrada e na saída | PHASE LOSS, PHASE SEQ e sentido invertido sem falha |
| 8 | Partida direta × soft-starter | Partida direta com KM1, S0, S1 e selo | Pico de corrente, regime e parada |
| ∞ | Modo livre | O que quiser, com toda a física e as proteções ativas | Só curtos e tensões erradas |

O botão **Gabaritos** mostra o diagrama e a lista de cabos de todos os exercícios. "Montar na bancada" faz a ligação sozinho, para estudar o funcionamento.

![Gabarito do exercício 2: diagrama, lista de cabos e ajustes](guia/gabaritos.png)

> **Dica:** "Montar na bancada" faz só os cabos. Os trimpots e os dip-switches continuam por sua conta: confira o Motor Current antes de partir.

## 8. Instrumentos

### Multímetro

Botão **Multímetro**. Arraste a janela; arraste cada ponta até o borne, ou toque na ponta e depois no borne.

| Função | Como usar |
|---|---|
| V~ | Tensão alternada, true RMS |
| V⎓ | Tensão contínua, com polaridade |
| Ω | Resistência e continuidade, só com a chave geral desligada |
| A | Corrente em **série**: a ponta vermelha vai para a entrada A. Tire um cabo e ponha as pontas no lugar dele |
| Alicate | Toque em qualquer cabo para ver a corrente que passa por ele |

> **Atenção:** o multímetro em A ligado em paralelo com a fonte (por exemplo, entre L1 e L2) é um curto: o disjuntor desarma e o fusível do multímetro queima. O botão "Trocar fusível" repõe.

![Multímetro medindo a tensão entre L1 e L2](guia/multimetro.png)

### Gráfico da partida

Botão **Gráfico**: corrente de linha (A), tensão no motor (%) e rotação (%), ao vivo, com as marcas de partida, by-pass, falha e parada. A janela se arrasta, muda de tamanho pela alça ◢ e mostra 10, 30, 60 ou 120 s.

| Botão | O que faz |
|---|---|
| Fixar curva | Guarda a última partida como referência tracejada. Na partida seguinte as curvas ficam alinhadas e os picos marcados. Até 3 referências |
| 📷 Foto | Baixa um PNG com a curva, data e hora, aluno, exercício, rede e picos |

Roteiro da comparação: exercício 8, gráfico em 10 s, S1 (partida direta), S0, **Fixar curva**; depois Gabaritos, exercício 2, "Montar na bancada", Motor Current em 52 % e SEL1 em 1.

### Freio virtual e tempo acelerado

| Controle | Para que serve |
|---|---|
| Freio virtual (0 a 300 %) | Carga no eixo, para provocar sobrecarga e rotor bloqueado |
| ×5 e ×20 | Acelera o tempo, para esperar a imagem térmica e o reset automático |
| Reiniciar simulação | Volta a simulação ao início, mantendo cabos e ajustes |
| Injetar falha interna (instrutor) | Frequência, subtensão em A1-A2 e by-pass aberto |

## 9. Proteções e falhas

| Falha | Sinal | Causa | Como provocar |
|---|---|---|---|
| OVERCURRENT | LED OVERCURRENT | Em regime, corrente acima de 3 × a ajustada por mais de 1 s | Rede 380 V, Motor Current 52 %: parta sem carga, espere o RUN e leve o freio a 300 % |
| PHASE LOSS | LED PHASE LOSS | Falta de fase na entrada ou na saída por 1 s | Retire o cabo de 6/T3 (ou de 5/L3) e dê a partida |
| PHASE SEQ | LED PHASE SEQ | Sequência de fase invertida na entrada | Troque os cabos de 1/L1 e 3/L2 e ligue a bancada |
| STALL | LED STALL | No fim da rampa a corrente é 2 × a ajustada ou mais: o motor não acelerou | Freio a 300 % antes de dar a partida |
| OVERLOAD | LED OVERLOAD | Imagem térmica do motor (classe 10) excedida | Com o motor em regime, aplique o freio indicado no exercício 6 e use o tempo ×5 |
| Falha interna 1 | FAULT pisca 1× | Frequência da rede fora de ±10 % | Injetar falha: Frequência |
| Falha interna 2 | FAULT pisca 2× | Subtensão na eletrônica | Injetar falha: Subtensão A1-A2 |
| Falha interna 3 | FAULT pisca 3× | O by-pass interno não fechou | Injetar falha: By-pass aberto, com o motor em regime |
| Falha interna 4 | FAULT pisca 4× | Antes do by-pass, corrente de 6 A ou mais (2 × a corrente da chave) | Dip 4 em OFF e freio a 300 % antes da partida |
| Falha interna 5 | FAULT pisca 5× | Em regime, corrente acima de 6 A por 1 s | Motor Current em 100 % (ou rede 220 V) e freio a 300 % em regime |
| Falha interna 6 | FAULT pisca 6× | Sobrecarga dos tiristores durante as rampas | Rede 220 V, Accel Time 20 s e freio a 150 % antes da partida |
| Desarme do disjuntor | Bancada | Curto entre fases, fase-neutro ou rede CA na fonte CC | Ligue L1 em L2 |
| Desarme do DR | Bancada | Fase ou neutro ligado ao PE | Ligue L1 no PE |

Reset: botão RESET, pulso de 0,5 s ou mais em D2, ou desligar e religar A1-A2. Com a imagem térmica alta o reset é recusado: espere esfriar. A sequência de fase nunca reseta sozinha, nem em AUTO.

Ligações erradas também causam dano, como na bancada real: sinaleiro ou bobina de 24 Vcc ligado em corrente alternada queima. O botão **Reparar**, que aparece no painel da direita, troca os componentes.

> **Nota:** na rede de 220 V, com o Motor Current certo (90 %), travar o eixo em regime dá falha interna 5, e não OVERCURRENT, porque a corrente passa dos 6 A em que a chave de 3 A se protege. Para mostrar OVERCURRENT, use a rede de 380 V.

## 10. Números para conferir

| Medida | Valor no simulador |
|---|---|
| Tensão entre L1 e L2, rede 380 V | cerca de 381 V~ |
| Motor em vazio, rede 380 V em estrela | 1,09 A por linha, 1796 rpm |
| Motor em vazio, rede 220 V em triângulo | 1,88 A na linha e 1,09 A no jumper do fechamento |
| Pico da partida direta, rede 380 V | cerca de 6,6 A |
| Pico da partida pela SSW-05 (pedestal 30 %, rampa 5 s), rede 380 V | cerca de 3,0 A |
| Bobina do contator KM1 | 0,125 A⎓ |
| Resistências (Ω) | Bobina de relé 192 Ω, sinaleiro 1,5 kΩ, enrolamento do motor 18,6 Ω |

## 11. Vista 3D

O botão **3D**, no topo do painel, mostra a mesma bancada em três dimensões, como ela fica no laboratório: o quadro de alumínio sobre a mesa, os bornes de segurança, as botoeiras e os sinaleiros com aro cromado, o disjuntor tripolar com o DR, a chave geral rotativa, a SSW-05 com os cabos de potência e os plugues dos cabos, com sombra e reflexo. Os comandos são os mesmos: arraste para girar, botão direito para mover, roda para zoom, roda sobre um trimpot para ajustar. Cabos, multímetro e fichas funcionam igual. "Frontal" volta à vista de frente.

![A bancada em 3D com o exercício 2 montado e o motor girando](guia/vista-3d.png)

O motor da bancada é o modelo 3D do motor de indução do kit (Eberle URL71B4, 3/4 cv), com carcaça aletada, caixa de ligação, tampa defletora e ventilador. Eixo, chaveta, rotor e ventilador giram na **rotação e no sentido calculados pelo simulador**, na velocidade real (1800 rpm = 30 voltas por segundo):

- **Devagar**, no começo da rampa da soft-starter, dá para acompanhar a marca vermelha, a chaveta e as pás.
- **Acelerando**, elas viram um arco borrado e, acima de uns 720 rpm, fecham um anel, como o olho vê num motor de verdade. O arco continua mostrando o sentido de giro.

O botão **Motor por dentro** (só na vista 3D) deixa a carcaça transparente e corta o estator na frente: aparecem o rotor de gaiola girando, o núcleo e o enrolamento do estator, os rolamentos e a placa de bornes com as pontes. Clique de novo para fechar.

![Motor por dentro: carcaça transparente, placa de bornes e o rotor girando](guia/motor-por-dentro.png)

No painel 2D o motor aparece na mesma posição, visto de frente, com a placa de identificação logo abaixo.

## 12. Realidade virtual no celular

Com um celular e um óculos de encaixar (tipo VR Box), o aluno entra no laboratório e fica diante do quadro: vê os cabos que estão montados, os sinaleiros, os contatores e o motor girando ao vivo, igual à tela do PC. De perto, ele aciona **pelo olhar** as botoeiras, as seletoras, as emergências, a chave geral, o disjuntor e o RESET da SSW-05.

A montagem continua na tela do PC: cabos, trimpots, dip-switches, multímetro e exercícios. A realidade virtual é mais um jeito de ver e de operar a bancada que já foi montada.

**A bancada que aparece no óculos é a da tela aberta no computador do simulador.** Essa tela precisa ficar visível enquanto alguém estiver de óculos (se a aba for para o fundo, o óculos congela). Quem abre a bancada de outro PC não vê o botão.

### O que precisa

- Celular com giroscópio (Android ou iPhone) no **mesmo Wi-Fi** do PC.
- Óculos de encaixar o celular (VR Box, Cardboard e parecidos).
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.
- O simulador iniciado pelo HUB ou pelo `INICIAR_SIMULADOR.bat`. No arquivo único (`dist/simulador-ssw05.html`) e no `.exe` antigo não há realidade virtual.

### Como entrar

1. Monte o circuito na tela do PC (ou use **Ver gabarito** e **Montar**).
2. No topo do painel, clique em **Realidade virtual**. Abre uma janela com um QR Code.
3. Escolha como a pessoa vai comandar: **Pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
4. Aponte a câmera do celular para o QR Code e abra o endereço.
5. O celular avisa que "a conexão não é particular". É esperado. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e depois **visitar este site**.
6. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos. No iPhone, permita "Movimento e orientação" quando ele perguntar.

![Janela do QR Code na tela do PC](guia/vr-janela-qr.webp)

![Tela de preparo no celular](guia/vr-preparo.webp)

![A bancada em dois olhos, pronta para o óculos](guia/vr-dois-olhos.webp)

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu com seis botões. Fique olhando um botão por 1 segundo para escolher. Levante a cabeça e o menu some.

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | liga e oculta o painel de informações (estado da SSW-05, rotação, corrente e tensão do motor, bancada e rede) |
| Andar / Parar | o corpo anda para onde você olha, até escolher Parar |
| Recentrar | põe o quadro de novo à sua frente |
| Etiquetas | liga e oculta as etiquetas sobre a SSW-05, o motor e a bancada |
| Motor | deixa a carcaça do motor transparente e corta o estator: aparecem o rotor de gaiola girando, o enrolamento e os rolamentos |

![Menu do olhar](guia/vr-menu.webp)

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

### Operar a bancada de óculos

1. Vá a um dos pontos perto do quadro (do 2 ao 6 da tabela abaixo).
2. Olhe para a peça de verdade: um **aro verde** marca a peça e uma etiqueta diz o que vai acontecer ("Chave geral · ligar", "Seletora SEL1 · 0 → 1").
3. Fique olhando por **1 segundo**: a peça aciona e você vê o efeito no quadro (a manopla gira, o sinaleiro acende, o motor parte).
4. **Botoeira e RESET** ficam apertados enquanto você olha para eles (o aro fica amarelo). Tire o olhar e eles soltam.
5. Para soltar uma emergência, meio segundo de olhar basta.

| De óculos dá para | O que acontece no simulador |
|---|---|
| Botoeiras S0, S1, S2... | apertar e segurar |
| Seletoras | girar entre 0 e 1 |
| Emergência do módulo | acionar e soltar |
| Chave geral da bancada | ligar e desligar |
| Emergência da bancada | acionar e soltar |
| Disjuntor e DR | rearmar, quando estiverem desarmados |
| RESET da SSW-05 | apertar e segurar (rearme de falha) |

Todo o resto fica só na tela do PC: ligar e tirar cabos, trimpots, dip-switches, rede de 380 ou 220 V, freio virtual, falhas de teste e exercícios.

**Para desligar a interação:** na janela do QR Code, desmarque a caixa em **O que o óculos pode fazer**. A tela de preparo do celular passa a dizer "Você só observa". Marcar de novo devolve o comando.

![A chave geral na mira: o aro verde e a etiqueta com o que vai acontecer](guia/vr-chave.webp)

![Botoeira apertada pelo olhar: o aro fica amarelo enquanto a pessoa olha](guia/vr-botoeira.webp)

### Pontos de observação

| Nº | Ponto | O que se vê |
|---|---|---|
| 1 | Entrada da sala, vista geral | o quadro inteiro sobre a mesa, a 2,3 m |
| 2 | Comando da bancada: chave geral, disjuntor e emergência | a fileira de cima do quadro, de perto |
| 3 | Soft-starter SSW-05 e motor | a SSW-05 com os LEDs e os trimpots, e o motor ao lado |
| 4 | Contatores auxiliares, emergência e sinaleiros | KA1 a KA6, o botão de emergência e os sinaleiros de 24 Vcc |
| 5 | Botoeiras, seletoras e contator KM1 | a fileira de baixo, com os olhos mais baixos (como sentado no banco) |
| 6 | Motor e disco, de perto | o motor de frente; bom lugar para usar o botão Motor do menu |
| 7 | De lado, vendo o quadro de perfil | os cassetes de lado, os cabos saindo dos bornes e o suporte de cabos |
| 8 | Do fundo da sala | a sala inteira, com o quadro branco |

### Espelho do óculos na tela do PC

Com alguém de óculos, aparece no topo do painel o botão **Ver o que o óculos vê**. A tela do PC vai para a vista 3D e passa a mostrar o que a pessoa está vendo, em tempo real, para a turma acompanhar pelo projetor. Se ela abrir o motor, ele abre no espelho também. **Sair do espelho** devolve a câmera para onde estava.

![Espelho do óculos na tela do PC](guia/vr-espelho.webp)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | confira se está no mesmo Wi-Fi do PC; escolha outro endereço na lista da janela; libere a porta **8400** no firewall (no HUB, pelo botão **Configurar a rede**, que precisa ser clicado de novo uma vez depois desta versão; fora dele, pelo `INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si. Nesse caso, use um roteador próprio |
| O celular fica em "Abra a tela do simulador no PC" | a bancada do óculos é a da tela do PC: abra o simulador no navegador do computador onde ele roda |
| A imagem do óculos congela | a aba do simulador no PC foi para o fundo ou a janela foi minimizada. Deixe a tela visível |
| Aparece "A bancada foi remontada no PC" | um módulo mudou de lugar no modo Montagem. Saia da realidade virtual e entre de novo |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado e Continuar (iPhone: Mostrar detalhes e visitar este site) |
| Vejo duas imagens que não fecham | na tela de preparo, Ajustes: distância entre as lentes |
| Olho a peça e nada acontece | confira na janela do QR Code se a caixa **O que o óculos pode fazer** está marcada; chegue perto do quadro; tire o olhar e volte, porque a peça que já estava na mira ao chegar não conta |
| Aperto a botoeira e o motor não parte | de óculos só se opera o que está montado: confira os cabos na tela do PC |
| Não vejo o botão Realidade virtual | a tela foi aberta de outro computador, ou pelo arquivo único. Abra no PC onde o simulador roda |
| A janela diz que a realidade virtual não iniciou | a porta 8400 está em uso por outro programa. A janela mostra o motivo |

### O que é aproximação na realidade virtual

- O **aro verde** e a etiqueta sobre a peça não existem numa bancada real. São o jeito de mostrar o que o olhar vai acionar.
- O retrato da bancada sai da tela do PC 20 vezes por segundo. Um movimento muito rápido pode parecer menos liso no óculos do que na tela.
- **Motor por dentro** é recurso de aula: carcaça transparente e estator em corte.
- A **sala** (paredes, teto, quadro branco, porta) só aparece para quem está de óculos e no espelho. Na tela do PC a bancada fica sobre a mesa, sem paredes.
- A **mesa**, o **suporte de cabos**, o **multímetro** sobre o tampo e a etiqueta lateral da SSW-05 são ilustrativos: mostram como a bancada fica no laboratório, sem copiar um produto.
- O multímetro e o gráfico da partida não aparecem no óculos.
- Sem correção da distorção das lentes; o campo de visão é estimado pelo tamanho da tela.
- A cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera.
- Os tempos do olhar (1 segundo para acionar e meio segundo para soltar a emergência) saíram de teste automático, não de gente usando.

## 13. Painel do instrutor

No PC onde o simulador roda, abra `http://localhost:3400/instrutor.html?token=professor`. A lista mostra cada bancada: aluno, turma, exercício atual, progresso por exercício (✓ concluído; número = verificações feitas), quantidade de cabos e a última atividade. "Apagar" remove a bancada daquele aluno.

![Painel do instrutor](guia/instrutor.png)

A senha (`professor`) e a rede inicial ficam no arquivo `config.json`, na pasta do simulador.

## 14. O que é simulado e o que não é

| É simulado | Não é simulado |
|---|---|
| Circuito elétrico completo: cabos, contatos, bobinas, lâmpadas, fonte, curtos, disjuntor e DR | Harmônicas do corte de fase: a tensão no motor é o valor eficaz |
| SSW-05: pedestal, rampa, by-pass, desaceleração, relés, D1 por nível, D2 em pulso, reset MAN e AUTO | A porta serial RS-232 da chave |
| Proteções e códigos de falha, imagem térmica classe 10 | Comunicação com CLP ou rede: esta bancada não tem |
| Motor: estrela ou triângulo pelas ligações, sentido pela sequência de fases, falta de fase, carga no eixo | Aquecimento dos cabos e queda de tensão na fiação |
| Danos por ligação errada | |

## 15. Usar fora do HUB

1. Copie a pasta `bancada-ssw05` para o PC.
2. Dê dois cliques em **INSTALAR.bat**: ele confere o Node.js, baixa as dependências (precisa de internet) e cria o atalho.
3. Dê dois cliques em **INICIAR_SIMULADOR.bat**. O navegador abre em `http://localhost:3400`. Deixe a janela preta aberta.
4. **TESTAR.bat** monta o gabarito dos 8 exercícios nas duas redes e confere.

## 16. Problemas comuns

| O que acontece | O que fazer |
|---|---|
| A SSW-05 fica "Sem alimentação (A1-A2)" | Ligue uma fase em A1 e o neutro em A2 e ligue a chave geral |
| READY aceso, mas o motor não parte | D1 precisa receber 220 Vca: confira o caminho de A1 até D1, passando pela seletora ou pelo contato |
| LED PHASE SEQ ao energizar | L1, L2 e L3 fora de ordem na entrada. Destroque e dê reset |
| O motor parte e a chave desarma | Confira o Motor Current (52 % em 380 V, 90 % em 220 V) e o fechamento do motor |
| O disjuntor desarma ao ligar a chave geral | Há um curto. Use "Verificar montagem" ou o multímetro em Ω com a chave desligada |
| O reset não funciona | Imagem térmica alta (espere esfriar, use o tempo ×5) ou sequência de fase ainda errada |
| A tela mostra "versão diferente" | Recarregue com Ctrl + F5 |
| Os alunos não abrem de outro PC | Libere o simulador no Firewall do Windows e confira se os PCs estão na mesma rede |
