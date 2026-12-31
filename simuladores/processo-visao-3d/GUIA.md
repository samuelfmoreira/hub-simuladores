# Processo com Sistema de Visão 3D

Linha de inspeção em 3D: um alimentador solta flanges na esteira, o **Sistema de Visão** fotografa cada peça,
o **cilindro de rejeito** tira as reprovadas e o **robô** leva as aprovadas para a caixa.
O simulador é a máquina: ele entrega os sensores ao CLP e obedece aos atuadores por **Modbus TCP**. Versão 1.3.1.

![Tela do simulador com a linha rodando](guia/01-tela.jpg)

## 1. O que tem

| Na linha | O que é | Sinal |
|---|---|---|
| Alimentador | coluna de flanges na entrada; solta uma peça por vez | CLP → `ALIMENTADOR` |
| Esteira TC-01 | 12 m de correia, 1,2 m/s, motorredutor M1 | CLP → `MOTOR_ESTEIRA` |
| S1, S2, S3 | sensores de entrada, de inspeção e de saída | `S1_ENTRADA`, `S2_INSPECAO`, `S3_SAIDA` → CLP |
| Sistema de Visão | câmera no pórtico com iluminação em anel; confere os furos e a superfície | CLP → `VISAO_TRIGGER`; `VISAO_OK` / `VISAO_NG` → CLP |
| Cilindro de rejeito | empurra a peça reprovada para a calha e a caixa vermelha | CLP → `CILINDRO_REJEITO`; `CIL_AVANCADO` → CLP |
| Robô | pega a peça aprovada no fim da esteira e põe na caixa verde | CLP → `ROBO_PICK`; `ROBO_FIM` → CLP |
| Painel PN-01 | controlador do Sistema de Visão com monitor, e o sinaleiro | lâmpadas e sirene |
| Botoeira | LIGA, DESLIGA e EMERGÊNCIA (na tela) | `BT_LIGA`, `BT_DESLIGA`, `BT_EMERGENCIA` → CLP |

## 2. Primeiros passos (5 minutos)

1. Abra o simulador pelo HUB. A tela abre em `http://localhost:3000`.
2. Deixe ligada a chave **Simulação (CLP virtual)**. Sem CLP de verdade, um CLP interno comanda a linha.
3. Aperte **LIGA** (botão verde). O alimentador solta as peças e a esteira anda.
4. Acompanhe uma peça: ela passa por S1, para em S2, a câmera dispara, e ela segue (OK) ou é empurrada (NG).
5. Troque a vista pelos botões **Geral, Entrada, Inspeção, Robô, Topo**, ou marque **Câmera dinâmica** para a tela seguir a peça.
6. Em **Produção**, mude o intervalo entre peças e a porcentagem de peças com defeito, ou solte uma peça boa ou ruim na hora.

O cartão **Câmera de inspeção** mostra a imagem do Sistema de Visão: ao vivo, e a captura com o resultado por 2 segundos depois de cada disparo.

### Cenário 3D: Realista ou Tradicional

O simulador tem dois cenários 3D. Escolha o que preferir nos botões **Realista | Tradicional**, na barra das vistas, ao lado de **Rótulos**.

| Botão | O que mostra |
|---|---|
| **Realista** | a linha num galpão claro, com os equipamentos detalhados |
| **Tradicional** | a linha no **fundo escuro**, como nas primeiras aulas |

![Os dois cenários: tradicional e realista](guia/09-modelos-3d.jpg)

1. Clique em **Tradicional** para ver a tela igual à das primeiras aulas gravadas, ou em **Realista** para o cenário novo.
2. A tela recarrega em alguns segundos. **O processo não para**: ele roda fora da cena.
3. O simulador **abre sempre no Realista**. O Tradicional é opcional e vale até você fechar a janela.

**Só o desenho muda.** CLP, endereços, comandos, painel, IHM e exercícios são os mesmos nos dois. A **Realidade virtual** usa sempre o cenário realista; por isso o botão dela só aparece com **Realista** escolhido.

## 3. Ligar no CLP (Modbus TCP)

O simulador é **cliente** Modbus TCP: ele conecta no servidor do CLP. Por isso não ocupa IP nem porta de rede própria.

1. No CLP, crie um servidor Modbus TCP na porta **502** com 10 coils (0 a 9) e 10 entradas discretas (10 a 19).
2. Na tela, em **Comunicação Modbus TCP**, digite o IP do CLP e a porta e clique em **Conectar**.
3. Conectado, o CLP virtual sai de cena: quem manda é o seu programa.

| Endereço | Variável | Sentido | Função |
|---|---|---|---|
| Coil 0 | `BT_LIGA` | simulador → CLP | FC5 |
| Coil 1 | `BT_DESLIGA` | simulador → CLP | FC5 |
| Coil 2 | `BT_EMERGENCIA` | simulador → CLP | FC5 |
| Coil 3 | `S1_ENTRADA` | simulador → CLP | FC5 |
| Coil 4 | `S2_INSPECAO` | simulador → CLP | FC5 |
| Coil 5 | `VISAO_OK` | simulador → CLP | FC5 |
| Coil 6 | `VISAO_NG` | simulador → CLP | FC5 |
| Coil 7 | `CIL_AVANCADO` | simulador → CLP | FC5 |
| Coil 8 | `S3_SAIDA` | simulador → CLP | FC5 |
| Coil 9 | `ROBO_FIM` | simulador → CLP | FC5 |
| Entrada 10 | `MOTOR_ESTEIRA` | CLP → simulador | FC2 |
| Entrada 11 | `VISAO_TRIGGER` | CLP → simulador | FC2 |
| Entrada 12 | `CILINDRO_REJEITO` | CLP → simulador | FC2 |
| Entrada 13 | `ROBO_PICK` | CLP → simulador | FC2 |
| Entrada 14 | `LAMP_VERDE` | CLP → simulador | FC2 |
| Entrada 15 | `LAMP_VERMELHA` | CLP → simulador | FC2 |
| Entrada 16 | `LAMP_AMARELA` | CLP → simulador | FC2 |
| Entrada 17 | `LAMP_SISTEMA` | CLP → simulador | FC2 |
| Entrada 18 | `ALIMENTADOR` | CLP → simulador | FC2 |
| Entrada 19 | `SIRENE` | CLP → simulador | FC2 |

Os endereços são base 0 e o Unit ID é 1. Dá para trocar os endereços e o tipo de cada leitura (coil ou entrada discreta) no cartão **Mapa de endereços** da tela; **Restaurar padrão** volta à tabela acima.

### A sequência que o CLP virtual faz (modelo para o seu programa)

| Etapa | O que o CLP faz | Sai quando |
|---|---|---|
| TRANSPORTE | liga a esteira se o sistema está ligado e há peça na linha | S2 sobe (vai para a inspeção) ou S3 sobe (vai para o robô) |
| INSPEÇÃO | para a esteira e liga `VISAO_TRIGGER` | chega `VISAO_OK` (volta ao transporte) ou `VISAO_NG` (rejeito). Sem resposta em 3 s: alarme e rejeito |
| REJEITO · AVANÇA | liga `CILINDRO_REJEITO` | `CIL_AVANCADO` |
| REJEITO · RECUA | desliga o cilindro | cilindro recuado e S2 livre |
| ROBÔ · PICK | esteira parada, liga `ROBO_PICK` | `ROBO_FIM` |
| ROBÔ · RETORNO | desliga `ROBO_PICK` | `ROBO_FIM` desligado e S3 livre |

A emergência desliga tudo e pisca a lâmpada amarela e a sirene.

## 4. Realidade virtual no celular

Com o celular num óculos tipo VR Box, o aluno fica **dentro do galpão**, ao lado da linha, vendo tudo ao vivo:
as peças andando, o disparo da câmera, o cilindro e o robô. Dá para pegar **carona numa peça** e passar por baixo da câmera.
O óculos **só observa**: nada do que se faz lá dentro comanda a máquina nem o CLP.

**O que precisa:** celular com giroscópio, óculos tipo VR Box (ou Cardboard) e o celular no **mesmo Wi-Fi** do PC. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. Na tela do simulador, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado (o certificado é do próprio simulador). Android: **Avançado** e **Continuar**. iPhone: **Mostrar detalhes** e **visitar este site**. No iPhone, permita **Movimento e orientação**.
5. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos.

Para a linha estar andando, aperte **LIGA** na tela do PC antes de pôr o óculos.

![Janela do QR Code](guia/02-vr-janela-qr.jpg)

![Tela de preparo no celular](guia/03-vr-preparo.jpg)

![Os dois olhos](guia/04-vr-dois-olhos.jpg)

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece o menu. Ficar olhando um botão por 1 segundo escolhe.

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao ponto de observação seguinte |
| Painel | liga ou oculta o painel de informações (fica à esquerda; começa oculto) |
| Andar / Parar | anda para onde você olha, até escolher Parar |
| Recentrar | põe a linha de novo à sua frente |
| Etiquetas | liga ou oculta as etiquetas (esteira, Sistema de Visão, cilindro, robô e as duas caixas) |
| Câmera | mostra ou oculta o **campo do Sistema de Visão** |

![Menu do olhar](guia/05-vr-menu.jpg)

### O campo do Sistema de Visão

É o recurso deste simulador que só a realidade virtual mostra. Com o botão **Câmera** ligado:

- aparece no ar a **pirâmide** do que a câmera enxerga, da lente até a esteira, e o quadrado da **janela de busca**;
- um **telão** acima da estação mostra a imagem da câmera, ao vivo e com o resultado de cada inspeção;
- a pirâmide é azul em espera, pisca no disparo e fica **verde (OK)** ou **vermelha (NG)** por 2 segundos.

Serve para o aluno entender por que a peça precisa parar no lugar certo (S2) antes do disparo.

![Campo do Sistema de Visão com uma peça reprovada](guia/06-vr-campo.jpg)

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

| Nº | Ponto | Altura dos olhos |
|---|---|---|
| 1 | Frente da linha, vista geral | a sua |
| 2 | Entrada: alimentador e sensor S1 | a sua |
| 3 | Inspeção: Sistema de Visão e rejeito | a sua |
| 4 | Painel PN-01 e sinaleiro | a sua |
| 5 | Refugo: caixa das peças NG | a sua |
| 6 | Célula do robô e caixa das aprovadas | a sua |
| 7 | Do alto, sobre a linha | 4,40 m |
| 8 | Carona numa peça, pela esteira | 1,42 m (42 cm acima da correia) |

Na **carona** você vai 1,15 m atrás de uma peça, pelo meio da correia: para com ela na inspeção, passa por baixo do anel de luz e,
quando ela é rejeitada ou o robô a pega, passa para a peça que vem atrás.

![Carona numa peça](guia/07-vr-carona.jpg)

### Painel de informações

Começa oculto. Ligado, fica à esquerda do olhar e mostra: estado do sistema, quem comanda (CLP virtual ou CLP por Modbus TCP),
etapa, esteira, Sistema de Visão, cilindro, robô e os contadores. Ele avisa quando você entra na área do robô com o sistema ligado.

### Espelho do óculos

Com alguém de óculos, aparece na tela do PC o botão **Ver o que o óculos vê**. A turma acompanha pelo projetor.
A faixa diz o ponto, o comando e se o campo da câmera está à vista. **Sair do espelho** (ou clicar numa vista) devolve a câmera da tela.

![Espelho do óculos na tela do PC](guia/08-vr-espelho.jpg)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar as portas 3000 e 8000 no firewall. Possível causa: a rede isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| A imagem trava ou fica lenta | na tela de preparo, Ajustes → **Imagem leve** |
| Tudo parado lá dentro | o sistema está desligado: aperte LIGA na tela do PC |
| A janela diz que a realidade virtual não iniciou | a porta 8000 está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela;
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- a pirâmide do campo e o telão são um recurso de aula: não existem na máquina. A pirâmide mostra a área que aparece na imagem; na lente de verdade, parte dela ficaria tapada pelo anel de luz;
- na carona e no ponto do alto a pessoa é posta onde ninguém ficaria numa fábrica (em cima da correia, a 4,40 m do piso);
- dá para atravessar a máquina andando: não há colisão, só as paredes do galpão seguram;
- o galpão fechado (teto, paredes, portão) só é desenhado para quem está de óculos ou no espelho; a tela do PC continua com a vista aberta de sempre;
- o óculos mostra o estado com o atraso da rede (não medido em Wi-Fi real).

## 5. O que é fiel e o que foi simplificado

- a sequência, os sensores e os tempos seguem uma linha de inspeção típica; não é a cópia de uma máquina de um fabricante;
- o Sistema de Visão entrega só OK ou NG (furo faltante ou risco na superfície). Não há ajuste de ferramenta, exposição ou foco;
- o robô faz um ciclo fixo de pega e solta; não é programável aqui;
- a esteira não tem escorregamento nem acúmulo: peça que chega ao fim sem ser pega conta como perdida.

## 6. Abrir, guardar e restaurar

O IP do CLP, a taxa de leitura e os endereços ficam em `config.json`. As preferências da tela ficam no navegador.
A pasta `data/` guarda o certificado da realidade virtual deste PC.
O **Restaurar original** do HUB apaga os dois e limpa o navegador. **Resetar simulador** só esvazia a linha e zera os contadores.

## 7. Instalar fora do HUB

1. Instale o Node.js e rode `instalar_dependencias.bat` (faz o `npm install`).
2. Para a realidade virtual, o instalador pergunta se pode liberar no firewall as portas **3000** (tela) e **8000** (celular, HTTPS).
3. `iniciar_simulador.bat` ou `node server.js`. Outra porta para a tela: variável `SIM_HTTP_PORT`. Para o celular: `SIM_VR_PORT`. `SIM_SEM_VR=1` desliga a realidade virtual.
4. Teste: `TESTAR.bat` ou `node tools/teste-rede.js` (rede e realidade virtual, sem CLP).

## 8. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Nada se move | o sistema está desligado (aperte LIGA), ou não há CLP conectado e a Simulação está desligada |
| Não conecta no CLP | IP ou porta errados, ou o servidor Modbus TCP do CLP não está rodando |
| Conecta, mas a esteira não liga | o programa do CLP não está escrevendo `MOTOR_ESTEIRA` na entrada 10 |
| A sirene toca sem emergência | o Sistema de Visão não respondeu em 3 s (no CLP virtual). LIGA limpa o alarme |
