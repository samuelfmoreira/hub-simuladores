<!-- simuladores: kuka-kr-agilus -->
# Para que serve cada parte do Robô industrial KUKA KR AGILUS

Explicação didática do robô KUKA KR 10 R1100-2 com o smartPAD: para que serve cada tecla, cada modo e cada sinal trocado com o CLP. Os valores são os do guia do simulador.

## O robô KR 10 R1100-2 e o controlador KR C4 compact

Para que serve: robô industrial de 6 eixos (A1 a A6) para manipular peças, paletizar, alimentar máquinas e aplicar cola. Alcance de 1101 mm, carga nominal de 10 kg, repetibilidade de ± 0,02 mm. WORLD fica na base do robô: X para a frente, Y para a esquerda, Z para cima. Os ângulos A, B e C giram em torno de Z, Y e X. HOME: A1 0°, A2 −90°, A3 +90°, A4 0°, A5 0°, A6 0°.

## O smartPAD e a tela smartHMI

Para que serve: é o terminal de programação. Tudo o que se faz no robô real se faz por ele: escolher o modo, ligar os acionamentos, mover no jog, criar e rodar programas, calibrar ferramenta e base. A tela está em inglês, como no manual da KUKA. As mensagens que começam com "Simulador:" são dicas do simulador, não do robô.

## Botão de habilitação de 3 posições

Para que serve: é a segurança de quem está perto do robô em T1 e T2. Solto: sem acionamentos. Meio: habilitado (o indicador vira "I" verde). Pânico (apertado até o fundo): para. Na tela fica na faixa abaixo do smartPAD. Soltou o botão, o robô para.

## Modos T1, T2, AUT e AUT EXT

Para que serve cada um: **T1** é o modo de ensino, com o TCP limitado a 250 mm/s no jog e no programa. **T2** roda o programa na velocidade programada, sem jog. **AUT** roda em automático, com um toque no Start, e exige a porta da célula fechada e o RESET PROTEÇÃO. **AUT EXT** (Automático Externo) é o modo em que o CLP comanda o robô. Troca de modo: clique na chave do smartPAD, escolha o modo na tela e clique na chave de novo.

## Jog: Axes, World, Base e Tool

Para que serve: mover o robô à mão para ensinar pontos. **Axes** gira um eixo por vez (bom para sair de singularidade). **World** anda em X, Y, Z da base do robô. **Base** anda nos eixos da peça ou do palete. **Tool** anda nos eixos da ferramenta (Z é a direção em que ela aponta). O HOV é o override manual. O jog incremental dá passos de 100, 10, 1 ou 0,1 mm para o ajuste fino. Só existe jog em T1.

## BCO: o que é a coincidência de bloco

O que é BCO: é a coincidência de bloco (Block Coincidence). Antes de seguir o programa, o robô precisa estar sobre a trajetória. Por isso, no primeiro Start, ele vai devagar até o primeiro ponto e para com a mensagem "Programmed path reached (BCO)". Segure o Start de novo para o programa seguir. Se o robô foi movido no jog com o programa parado, o próximo Start refaz a BCO. O programa que "para sozinho logo no começo" é a BCO, não é defeito.

## Start e ponteiro de bloco

Para que serve: em T1 e T2 o programa só anda com o Start segurado; soltou, parou. Em AUT basta um toque. A seta amarela é o ponteiro de bloco (a linha em execução) e a linha azul é o cursor. Seleção de bloco: cursor na linha e Block selection; o próximo Start faz a BCO até aquele ponto.

## Overrides POV e HOV

Para que serve: POV é a porcentagem de velocidade do programa; HOV é a do jog. Degraus: 100, 75, 50, 30, 10, 3 e 1 %.

## Ferramenta (Tool) e Base

Para que serve: a ferramenta diz onde está o TCP (a ponta que trabalha); a base diz onde está a peça ou o palete. Calibração da ferramenta: **XYZ 4 pontos**, encostando a ponta no pino de referência com 4 orientações. Calibração da base: **3 pontos** (origem, um ponto no eixo X e um no plano XY). No simulador: Tool 2 é o bico aplicador, Tool 3 a garra de ventosas; Base 1 é a placa inclinada, Base 2 o palete e Base 3 o palete de caixas.

## Automático Externo: como o CLP comanda o robô

Para que serve: o CLP não manda o robô para um ponto. Ele libera, liga os acionamentos, confirma mensagens, dá a partida e diz o número do programa; o caminho está no programa do robô. Sequência: robô em AUT EXT com a proteção fechada (Modo_Ext = 1, User_Saf = 1); o CLP mantém Mov_Enable = 1 e Drives_Off = 1; pulso em Drives_On até Peri_Rdy = 1; se Stopmess = 1, pulso em Conf_Mess; pulso em Ext_Start até Pro_Act = 1; o robô sobe Pgno_Req, o CLP escreve Pgno e sobe Pgno_Valid; o robô roda o programa (Appl_Run = 1). Para parar no meio: Mov_Enable = 0.

## Sinais do CLP para o robô

Para que serve cada um: **Mov_Enable** libera o movimento (em 0 o robô para). **Drives_Off** é ativo em nível baixo: mantenha em 1. **Drives_On** liga os acionamentos (pulso). **Conf_Mess** confirma as mensagens (pulso). **Ext_Start** inicia ou continua o programa (pulso). **Pgno** é o número do programa (1 a 255) e **Pgno_Valid** valida o número na borda de subida. Clp_Bit1 a Clp_Bit8 são sinais livres para o programa do robô. No robô aparecem em $IN[101] em diante.

## Sinais do robô para o CLP

Para que serve cada um: **Peri_Rdy** acionamentos ligados. **Alarm_Stop** 1 = sem emergência. **User_Saf** 1 = proteção do operador fechada e confirmada. **Stopmess** há mensagem que impede o movimento. **Pgno_Req** o robô pede o número do programa. **Appl_Run** programa em execução. **Pro_Act** CELL rodando. **In_Home** robô em HOME. **Modo_Ext** robô em AUT EXT. Há também os sensores da célula (peça na coleta, garra, porta e morsa da máquina, vácuo, palete no lugar), Pgno_Atual e Contador_Pecas. No robô aparecem em $OUT[101] em diante.

## Tabela PGNO

Para que serve: diz qual número chama qual programa. De fábrica: 1 = ex_contorno, 2 = ex_pick_place, 3 = ex_palete, 4 = ex_maquina, 5 = ex_palete_caixas. Fica no botão Rede. Número sem programa: mensagem no robô, Stopmess = 1 e nada se move.

## Rede com o CLP: EtherNet/IP e Modbus TCP

Para que serve: os dois protocolos levam os mesmos sinais; use um de cada vez. **EtherNet/IP**: o robô é adapter, o CLP é scanner; conexão Exclusive Owner com 4 bytes do CLP para o robô e 8 bytes do robô para o CLP, RPI 20 ms; instale o EDS do cartão (Arquivos para o CLP) em Tools ▸ Device Repository ▸ Install. **Modbus TCP**: o robô é servidor na porta 502; leia 40 entradas discretas e 8 input registers, escreva 24 coils e o holding register 0 (Pgno). IP sugerido do robô: 192.168.100.30; CLP em 192.168.100.10. O cartão também entrega GVL_ROBO.st e PRG_ROBO.st.

## Estado seguro quando a comunicação cai

Para que serve: se o cabo cair, o CLP for para STOP ou o cliente Modbus ficar 2 s sem falar, todos os sinais do CLP vão a zero. Sem Mov_Enable o robô para e aparece a mensagem KSS00203.

## CLP virtual do botão Rede

Para que serve: testar o Automático Externo sem o CODESYS. Em Rede ▸ Ligar o CLP virtual, ele faz a sequência de sinais por dentro e dá para ver cada sinal acendendo.

## Botão Demonstração: o robô roda o processo sozinho

Para que serve: mostrar o processo funcionando com um clique, sem montar o Ladder nem programar o robô. Toque em **▶ Demonstração** no topo da tela e escolha o processo (a Paletização de caixas vem em primeiro). Um CLP virtual põe o robô em AUT EXT e faz a sequência que o Ladder do aluno faria ($DRIVES_ON, $CONF_MESS, $EXT_START, PGNO e $PGNO_VALID), com uma cópia intacta do exemplo de fábrica (por exemplo demo_palete_caixas, que não aparece no Navegador). O ciclo se repete sozinho; na paletização de caixas o palete cheio é trocado. Os programas, ferramentas, bases e missões do aluno não são tocados, e o CLP real é ignorado enquanto a demonstração roda. Emergência, porta e cortina de luz continuam valendo: com a emergência pressionada ou a porta aberta a demonstração nem começa. Para encerrar: Encerrar ou gire a chave do smartPAD. Dá para mudar o POV durante a demonstração para explicar um movimento devagar.

## Realidade virtual no celular: ver a célula por dentro

Para que serve: entrar na célula com um óculos de celular (tipo VR Box ou Cardboard) e ver o robô em tamanho real, se mexendo ao vivo. O celular só observa: nada do que se faz de óculos comanda o robô nem a célula. Como entrar: clique no botão roxo **Realidade virtual**, no alto da cena; escolha como a pessoa vai comandar (Pelo olhar, sem nada na mão, ou pelo teclado ou mouse deste PC: a escolha vai dentro do QR Code); aponte a câmera do celular para o QR Code e abra o endereço; o celular avisa que "a conexão não é particular" (é esperado, o simulador usa um certificado próprio: Avançado e Continuar; no iPhone, Mostrar detalhes e visitar este site); espere as luzes ficarem verdes, toque em Entrar com o óculos, deite o celular e encaixe no óculos. Precisa de celular com giroscópio e de celular e computador no mesmo Wi-Fi. O endereço é https://IP-do-computador:8300/vr.html (porta 8300 = porta da tela + 5000). Sem óculos: botão Ver sem óculos.

## Realidade virtual: menu do olhar, controle e alcance do robô

Menu do olhar: olhe para os seus pés; aparece um menu de seis botões; fique 1 segundo olhando um botão para escolher. Botões: Próximo ponto, Painel (mostra ou oculta o painel de informações, que começa oculto), Andar / Parar (anda para onde olha), Recentrar, Etiquetas e **Alcance** (mostra até onde o robô chega). Pelo teclado ou mouse do PC: ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos.

## Realidade virtual: espelho na tela do computador

Para que serve: mostrar para a turma, na tela ou no projetor, o que a pessoa de óculos vê. Quando alguém entra na realidade virtual, aparece no alto da cena o botão roxo **Ver o que o óculos vê**. A cena do computador passa a ser desenhada da cabeça da pessoa, ao vivo; a faixa Espelho do óculos diz o ponto de observação e o comando. Sair do espelho devolve a câmera. O celular só envia a posição da cabeça; não comanda nada.

## Realidade virtual: o celular não abre o endereço

Causas: celular em outra rede, Wi-Fi que isola os aparelhos entre si ou firewall do Windows fechando a porta 8300. O que fazer: ponha celular e computador no mesmo Wi-Fi; libere a porta 8300 (no HUB, clique de novo em Criar ou completar a rede, na aba Rede virtual; ou rode o INSTALAR.bat do simulador e aceite liberar as portas 3300 e 8300); o endereço da placa SIM-HUB (192.168.100.x) não serve para o celular. Se a cena não acompanha a cabeça, abra pelo QR Code (precisa ser https) e, no iPhone, permita Movimento e orientação.

## Os cinco cenários

Para que serve cada um: **Bancada de treinamento** (bico aplicador, placa inclinada e pino de referência: jog, calibração e contorno com cola). **Pick & place com esteira** (cubos da esteira para 4 ninhos, garra em $OUT[1], sensor B1 em $IN[1]). **Paletização** (12 caixas pequenas em 2 camadas, com laços FOR). **Paletização de caixas com ventosa** (caixas de papelão de 400 × 300 × 220 mm, vácuo em $OUT[9], vacuostato em $IN[13], 3 camadas de 2 × 2, troca de palete com cortina de luz em muting). **Alimentação de máquina** (porta automática, morsa e ciclo de usinagem de 5 s).

## Mensagens mais comuns

Para que serve saber: **KSS00001 / KSS00020** emergência (destrave e confirme com OK). **KSS00203** sem liberação de movimento ou sem acionamentos. **KSS00205** limite de software de um eixo (volte no sentido contrário). **KSS00207** proteção do operador aberta em AUT (feche a porta, RESET PROTEÇÃO, OK). **KSS00117** colisão (OK e saia com o jog). **KSS01342** ponto fora do alcance. **KSS01376** há mensagem pendente: confirme antes de mover.

## O jog não move o robô: o que conferir

O robô não move no jog quando falta uma destas três coisas: o botão de habilitação no **Meio** (o indicador de acionamentos tem de estar em "I" verde), o modo **T1** (em T2, AUT e AUT EXT não existe jog) e nenhuma mensagem pendente (confirme com OK ou All OK). Se o jog cartesiano para e fala em singularidade, o A5 está perto de 0°: mude para Axes e gire o A5. Se parou num limite de software (KSS00205), volte no sentido contrário.

## O Start não faz nada: o que conferir

O programa foi aberto, mas não selecionado: no Navigator, toque no programa e em **Select**. Pode haver erro numa linha: a dica do simulador mostra a linha. Em T1 e T2 é preciso a habilitação no Meio e o Start segurado. Em AUT EXT o Start do smartPAD não vale: quem dá a partida é o CLP (Ext_Start).

## Em AUT EXT nada acontece: o que conferir

O CLP precisa manter **Mov_Enable = 1** e **Drives_Off = 1**, e a proteção precisa estar fechada e confirmada (porta fechada e botão azul RESET PROTEÇÃO: **User_Saf = 1**). Se **Stopmess = 1**, dê o pulso em Conf_Mess. Se o CLP conecta, mas o robô ignora, o robô está fora de AUT EXT (Modo_Ext = 0): gire a chave do smartPAD e escolha AUT EXT. Os sinais aparecem ao vivo no botão Rede.

## EtherNet/IP conecta e cai: o que conferir

Tamanhos errados na conexão (o certo é O→T 4 bytes e T→O 8 bytes, Exclusive Owner, RPI 20 ms, T→O Point to Point) ou robô e CLP no mesmo IP: cada um no seu IP da placa SIM-HUB (CLP 192.168.100.10, robô 192.168.100.30).

## Outros problemas comuns

A garra fecha e não pega: TCP fora do centro da peça ou dedos desalinhados. A peça cai ao soltar: desça em LIN até encostar e só então abra. O ciclo da máquina não começa: porta ou morsa aberta, ou peça fora do centro. Não dá para inserir linha de KRL: mude para o grupo Expert em Configuration ▸ User group (senha kuka). AUT não liga os acionamentos: feche a porta e aperte RESET PROTEÇÃO.
