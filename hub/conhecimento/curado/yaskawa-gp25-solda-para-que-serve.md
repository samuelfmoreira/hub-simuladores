<!-- simuladores: yaskawa-gp25-solda -->
# Para que serve cada parte do Robô Yaskawa GP25 de solda MAG

Explicação didática do robô Yaskawa MOTOMAN GP25 com o programming pendant do YRC1000, soldando a carroceria de um sedã por MIG/MAG. Os valores são os do guia do simulador.

## O robô GP25 e o controlador YRC1000

Para que serve: robô industrial de 6 eixos para solda a arco, com carga de 25 kg e alcance de 1730 mm. Os eixos se chamam S (giro da base), L (braço inferior), U (braço superior), R (giro do antebraço), B (dobra do punho) e T (giro da flange). O sistema ROBOT tem a origem no cruzamento dos eixos S e L, 505 mm acima da base: X para a frente, Y para a esquerda, Z para cima. A ferramenta TOOL 00 é a tocha: o TCP é a ponta do arame e o Z da ferramenta aponta para onde o arame sai.

## A estação de solda e os cinco cordões

Para que serve: é a estação 40 de uma linha de armação. A carroceria chega em chapa nua sobre um skid e o robô R1 faz cinco cordões MIG/MAG: C1 coluna C (142 mm, MOVL), C2 caixa de roda traseira (458 mm, MOVC), C3 junta teto × lateral (300 mm, MOVL), C4 e C5 soleira (60 mm cada, MOVL). O R2, do outro lado, só repete espelhado: não tem pendant. Sequência: pedir a carroceria (OT#(6)), esperar o skid no batente (IN#(1)), fechar os grampos (OT#(1), IN#(2)), soldar, limpar a tocha (OT#(3), IN#(4)), abrir os grampos (IN#(3)) e liberar a saída (OT#(2)). O ciclo completo leva cerca de 156 s.

## O programming pendant

Para que serve: é o terminal de programação do YRC1000. A chave escolhe **REMOTE / PLAY / TEACH**; **START** parte e **HOLD** pausa o job em PLAY; **SERVO ON READY** arma os servos; **COORD** troca JOINT, XYZ, TOOL e USER; as teclas de eixo movem o robô enquanto seguradas; **FAST / SLOW / HIGH SPEED** mudam a velocidade manual (INCH, LOW, MED, HIGH); **MOTION TYPE** escolhe MOVJ, MOVL ou MOVC; **INSERT, MODIFY, DELETE, ENTER** editam o job; **FWD / BWD** conferem passo a passo; **INTERLOCK + TEST START** roda seguido em TEACH; **INFORM LIST** abre as instruções; **WELD ON/OFF** habilita o arco em TEACH. Com o mouse, SHIFT e INTERLOCK ficam travadas até a próxima tecla.

## Enable switch e SERVO ON READY

Para que serve: em TEACH o servo só liga com SERVO ON READY (a lâmpada pisca) e o enable switch no **Meio** (a lâmpada fica acesa). Solto ou Apertado até o fundo (pânico): servo desligado. Na tela o enable switch é a faixa abaixo do pendant. Em PLAY e REMOTE, SERVO ON READY liga direto, mas só com a porta fechada, as cortinas livres e o RESET PROTEÇÃO feito.

## Modos TEACH, PLAY e REMOTE

Para que serve cada um: **TEACH** é o modo de ensino: jog, gravação de passos e conferência com FWD/BWD, com o TCP limitado a 250 mm/s e a porta podendo ficar aberta. **PLAY** roda o job com o START, com a célula fechada. **REMOTE** entrega o comando ao CLP: só neste modo os sinais Ext_Servo_On, Ext_Start e Call_Master_Job valem.

## Jog: JOINT, XYZ, TOOL e USER

Para que serve: mover o robô à mão para ensinar os passos. **JOINT** move um eixo por tecla (S, L, U, R, B, T). **XYZ** anda em linha reta no sistema ROBOT. **TOOL** anda nos eixos da tocha (Z+ avança na direção do arame). **USER** anda na coordenada de usuário (UF#1 = CARROCERIA). Velocidades manuais: INCH (0,02° ou 0,1 mm por toque), LOW, MED e HIGH. No limite de um eixo aparece "Pulse limit".

## Jobs e ciclo: STEP, 1 CYCLE e AUTO

Para que serve: o programa do robô Yaskawa se chama **job**. Jobs de fábrica: SOLDA-CARROCERIA (ciclo completo, 5 cordões), CORDAO-SOLEIRA (um cordão reto, C4), LIMPA-TOCHA e MASTER (job mestre, o CLP escolhe). Em JOB ▸ CYCLE: **STEP** roda uma linha por START, **1 CYCLE** roda o job uma vez, **AUTO** repete.

## Conferir o job: FWD, BWD e TEST START

Para que serve: antes de rodar em PLAY, confere-se o job em TEACH. Segurando **FWD** o robô vai até o próximo passo e para; **BWD** volta. **INTERLOCK** e depois **TEST START** segurado roda seguido. Nessa conferência o arco não abre, a menos que WELD ON/OFF esteja aceso.

## INFORM: as instruções do job

Para que serve cada uma: **MOVJ** movimento por eixo (VJ em %). **MOVL** linha reta (V em cm/min). **MOVC** arco de círculo, com 3 passos MOVC seguidos. **DOUT** liga ou desliga uma saída; **PULSE** dá um pulso; **DIN** lê uma entrada ou um grupo de 8; **WAIT** espera a condição; **TIMER** espera um tempo; **JUMP** desvia para um rótulo; **CALL / RET** chama outro job; **PAUSE** para o job; **SET, INC, DEC, ADD, SUB** fazem contas com variáveis. Os passos de movimento não são digitados: são ensinados com o robô no lugar e gravados com ENTER. DISPLAY ▸ EX. MEMORY mostra o job no formato .JBI.

## ARCON, ARCOF e ARCSET: como soldar um cordão

Para que serve: **ARCON AC=110 AVP=100** abre o arco (corrente em A, tensão em % da sinérgica), **ARCOF** fecha e **ARCSET** muda corrente ou tensão com o arco aberto. Receita do cordão: passo de aproximação (MOVJ, a 100 mm ou mais da chapa), início do cordão (MOVL, ponta do arame na junta), ARCON, fim do cordão (MOVL com a velocidade de solda: 60 cm/min é um bom começo para 110 A), ARCOF e passo de afastamento.

## Como o simulador avalia o cordão

Para que serve saber: cada ponto do cordão é avaliado. Arame na junta com desvio de até 1,5 mm; ângulo da tocha até 22° da normal; calor entre 1,2 e 3 A por cm/min (abaixo: cordão frio; acima: furo); robô parado com o arco aberto por menos de 0,8 s; gás presente (sem gás: poros); grampos fechados; bocal sem respingo demais (faça a limpeza da tocha). O rótulo da junta mostra a porcentagem conforme.

## Segurança da célula

Para que serve cada item: gradil em volta dos robôs; porta com trava (clique para abrir e fechar); cortinas de luz na entrada e na saída da linha, com muting só enquanto a carroceria passa; coluna de comando com emergência, RESET PROTEÇÃO (azul) e PARTIDA (verde). Em PLAY e REMOTE o servo só liga com a porta fechada, as cortinas livres e o RESET feito. É uma segurança didática: não substitui a análise de risco e as normas de uma célula real.

## REMOTE: como o CLP comanda o robô

Para que serve: o CLP não manda posição. Ele liga o servo, chama o job mestre, escolhe o número do job e dá a partida. Sequência: chave do pendant em REMOTE (Remote_Sel = 1) e proteção fechada (Protecao_Ok = 1); se Alarm_Occur = 1, pulso em Alarm_Reset; pulso em Ext_Servo_On até Servo_On = 1; pulso em Call_Master_Job até Top_Master_Job = 1; escrever o número em Num_Job e dar um pulso em Ext_Start (Running vai a 1); quando Running volta a 0, o job terminou. O job MASTER lê o número com DIN B001 IG#(3): 1 = SOLDA-CARROCERIA, 2 = LIMPA-TOCHA, 3 = CORDAO-SOLEIRA. Para pausar: Ext_Hold = 1.

## Sinais do CLP para o robô

Para que serve cada um: **Ext_Servo_On** liga os servos em REMOTE (pulso de 100 ms ou mais). **Ext_Start** tem o mesmo efeito do botão START (pulso). **Ext_Hold** em 1 deixa o robô em HOLD. **Alarm_Reset** apaga alarmes (pulso). **Call_Master_Job** vai para o início do job mestre (pulso). **Proibir_Solda** em 1 faz o job rodar sem abrir o arco. **Num_Job** é o número do job (1 a 255), lido no robô como IG#(3). Clp_Bit1 a Clp_Bit8 são sinais livres: IN#(25) a IN#(32).

## Sinais do robô para o CLP

Para que serve cada um: **Running** job em execução. **Servo_On** servos ligados. **Top_Master_Job** execução no início do job mestre. **Alarm_Occur** há alarme. **Remote_Sel / Play_Sel / Teach_Sel** posição da chave. **Work_Home** robô na posição de trabalho, fora da linha. **Hold_Status** robô em HOLD. **Estop_Ok** sem emergência. **Protecao_Ok** porta fechada, cortinas livres e RESET feito. **Arc_On** arco aberto. **Gas_Shortage, Wire_Shortage, Arc_Shortage** falta de gás, fim do arame, arco que não abriu ou apagou. **Rob_Parado** robô sem movimento. Do processo: Carroceria_Na_Estacao, Grampos_Fechados, Grampos_Abertos, Limpeza_Concluida, Botao_Partida, Protecao_Fechada, Gas_Ok, Arame_Ok, Transportador_Parado, Num_Job_Atual e Contador_Carrocerias.

## Rede com o CLP: EtherNet/IP e Modbus TCP

Para que serve: os dois protocolos levam os mesmos sinais; use um de cada vez. **EtherNet/IP**: o robô é adapter e o CLP é scanner; conexão Exclusive Owner com 4 bytes do CLP para o robô (assembly 150) e 8 bytes do robô para o CLP (assembly 100), RPI 20 ms; instale o EDS do cartão (Arquivos para o CLP) em Tools ▸ Device Repository ▸ Install. **Modbus TCP**: o robô é servidor na porta 502; leia 40 entradas discretas e 10 input registers, escreva 24 coils e o holding register 0 (Num_Job). Só no Modbus há TCP X, Y, Z, velocidade do TCP, corrente e tensão de solda, linha do job e carrocerias aprovadas. IP sugerido do robô: 192.168.100.31; CLP em 192.168.100.10. O cartão também entrega GVL_ROBO.st e PRG_ROBO.st. O YRC1000 real não tem Modbus TCP de fábrica, e o EDS não é o oficial da Yaskawa.

## Estado seguro quando a comunicação cai

Para que serve: se o cabo cair, o CLP for para STOP ou o cliente Modbus ficar 2 s sem falar, todos os sinais do CLP vão a zero e o robô para. A faixa "Simulador:" avisa.

## CLP virtual do botão Rede

Para que serve: testar o modo REMOTE sem o CODESYS. No botão Rede, ligue o CLP virtual: ele faz a sequência sozinho e dá para ver cada sinal mudando.

## Botão Demonstração: a estação solda sozinha

Para que serve: mostrar a estação funcionando com um clique, sem programar nada. Clique no botão verde **▶ Demonstração**, no alto da cena 3D. O simulador destrava as emergências, fecha a porta, confirma a proteção, põe a chave em REMOTE e liga o CLP virtual com Num_Job = 1, repetindo o ciclo. A estação solda uma carroceria atrás da outra: entra, é grampeada, recebe os 5 cordões, a tocha é limpa e a carroceria sai (cerca de 2 min 48 s cada). A faixa Demonstração, embaixo da cena, diz a etapa e conta as carrocerias prontas e aprovadas; com Câmera automática a câmera acompanha cada etapa. Durante a demonstração dá para apertar a emergência, abrir a porta, cruzar a cortina de luz, apertar HOLD e simular falta de gás ou de arame; o botão **Normalizar e continuar** desfaz tudo e o job segue de onde parou. Ficam travados: a chave de modo, o jog, a edição de jobs e o CLP virtual da gaveta Rede. Os jobs do aluno ficam guardados e voltam ao sair; nada é gravado e nenhuma missão é marcada. Com um CLP de verdade escrevendo no robô a demonstração não entra: ponha o CLP em STOP. Para terminar: **■ Sair da demonstração**; a estação recomeça do início, com a chave em TEACH.

## Realidade virtual no celular: ver a célula por dentro

Para que serve: entrar na célula com um óculos de celular (tipo VR Box ou Cardboard) e ver a estação em tamanho real, com as informações ao vivo. O celular só observa, não comanda o robô. Como entrar: clique no botão roxo **Realidade virtual**, no alto da cena; abre uma janela com um QR Code; aponte a câmera do celular e abra o endereço; o celular avisa que "a conexão não é particular" (é esperado, o simulador usa um certificado próprio: Avançado e Continuar; no iPhone, Mostrar detalhes e visitar este site); confira as quatro luzes da tela de preparo, toque em Entrar com o óculos, deite o celular e encaixe no óculos. Precisa de celular com giroscópio (Android com Chrome ou iPhone com Safari) e de celular e computador no mesmo Wi-Fi. O endereço é https://IP-do-computador:8310/vr.html (porta 8310 = porta da tela + 5000).

## Realidade virtual: olhar, andar e pontos de observação

Olhar em volta: mexa a cabeça (na prévia do computador, arraste com o mouse). Pelo teclado ou mouse do PC (escolha na janela do QR Code): ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos. Na prévia do computador: P painel, M máscara de solda, R recentrar. São 7 pontos: canto da célula, painel do operador, dentro da célula ao lado do R1, entrada da linha, saída da linha, do alto e de carona na tocha. Sem teclado: toque na tela para trocar de ponto ou ligue em Ajustes a opção de andar com o olhar. O painel, à esquerda do olhar, mostra modo, servo, job e linha, corrente e tensão do arco, cordões, contagens e alarmes. Com a máscara de solda abaixada, a cena escurece quando o arco abre.

## Realidade virtual: menu do olhar (sem nada na mão)

Para que serve: comandar a realidade virtual sem nada na mão. Na janela do QR Code, escolha "Pelo olhar, sem nada na mão" (a escolha vai dentro do QR Code; dá para trocar na tela de preparo do celular). Dentro do óculos, olhe para os seus pés: aparece uma grade com seis botões e uma mira no meio. Leve a mira até um botão e fique olhando 1 segundo: a barra enche e ele é escolhido. Botões: Próximo ponto (próximo ponto de observação), Painel (mostra ou oculta o painel de informações, que começa oculto), Andar / Parar (anda para onde olha, a 1,2 m/s), Recentrar, Etiquetas e Máscara (de solda). Levante a cabeça e o menu some. Com "Pelo controle" escolhido o menu do olhar não abre; se o controle não der sinal em 25 s, aparece um aviso para trocar para "Pelo olhar".

## Realidade virtual: espelho na tela do computador

Para que serve: mostrar para a turma, na tela do computador ou no projetor, o que a pessoa de óculos está vendo. Quando alguém entra na realidade virtual, aparece no alto da cena o botão roxo **Ver o que o óculos vê** (também na janela do QR Code). Clique: a cena do computador passa a ser desenhada da cabeça da pessoa, ao vivo. A faixa Espelho do óculos mostra o ponto de observação, o comando escolhido e se a pessoa está andando, com o menu aberto ou de máscara abaixada (com a máscara abaixada a tela escurece junto). Com mais de um óculos, a faixa deixa escolher qual mostrar. **Sair do espelho** devolve a câmera. O espelho é a cena 3D do computador vista daquele ponto, não uma cópia da tela do celular: não mostra o painel, o menu nem as etiquetas do óculos. O celular só envia a posição da cabeça; não comanda nada do robô.

## Realidade virtual: o celular não abre o endereço

Causas: celular em outra rede, Wi-Fi que isola os aparelhos entre si ou firewall do Windows fechando a porta 8310. O que fazer: ponha celular e computador no mesmo Wi-Fi; libere a porta 8310 (no HUB, clique de novo em Criar ou completar a rede, na aba Rede virtual; ou rode scripts/liberar-firewall.ps1 na pasta do simulador); se a janela do QR Code mostrar mais de um endereço, experimente o outro (o da placa SIM-HUB, 192.168.100.x, não serve para o celular). Se a cena não acompanha a cabeça: a página foi aberta sem https ou a permissão do giroscópio foi negada (abra pelo QR Code; no iPhone, feche a aba, abra de novo e permita o acesso ao movimento). Imagem dupla: ajuste as lentes do óculos e, em Ajustes, a Distância entre as lentes. Trava ou esquenta: marque Imagem leve.

## Treinamento e demonstração: os dois jeitos de usar

Treinamento é o jeito real: o aluno opera o pendant, ensina e programa os jobs, programa o CLP no CODESYS e liga os dois pela rede; é o que as Missões conferem. Demonstração é um clique, para mostrar a estação funcionando sem programar nada.

## Alarmes do YRC1000

Para que serve saber: **4315 COLLISION DETECT** a tocha ou o braço encostou em algo (RESET, servo em TEACH e saia com o jog). **4416 PULSE LIMIT** passo ou trajetória além do limite de um eixo (regrave o passo). **4414 EXCESSIVE SEGMENT** MOVL ou MOVC perto de singularidade (mude a orientação ou use MOVJ). **4489 DEFECTIVE TAUGHT POINT(CIRC)** os 3 pontos do MOVC estão em linha ou repetidos.

## Arc shortage: falta de gás, fim do arame ou arco que não abre

O que acontece: não gera alarme. O robô entra em HOLD com a mensagem "Arc shortage" e os sinais Gas_Shortage, Wire_Shortage e Arc_Shortage vão para o CLP. Resolva a causa no botão Célula, dê RESET e START: o arco reabre no ponto em que parou. "Arc shortage" logo no ARCON: sem carroceria na estação, ponta do arame longe da chapa, sem gás ou sem arame.

## As teclas de eixo não movem o robô: o que conferir

Servo desligado ou enable switch solto: aperte SERVO ON READY e clique em Meio na faixa abaixo do pendant. O modo precisa ser TEACH.

## O START não parte o job: o que conferir

Chave fora de PLAY, HOLD apertado, alarme ativo ou servo desligado. Em PLAY o servo só liga com a porta fechada e o RESET PROTEÇÃO (botão azul da coluna de comando). Veja a linha de mensagem e a faixa "Simulador:".

## O arco não abre em TEACH

É assim mesmo: em TEACH o arco só abre com WELD ON/OFF aceso. Acenda a tecla ou rode em PLAY.

## Em REMOTE nada acontece: o que conferir

O CLP precisa fazer a sequência (servo, job mestre, número, partida) e a proteção precisa estar fechada: confira Protecao_Ok e Alarm_Occur no botão Rede. Se o CLP conecta, mas o robô ignora, a chave do pendant está fora de REMOTE (Remote_Sel = 0).

## EtherNet/IP conecta e cai: o que conferir

Tamanhos errados na conexão (o certo é O→T 4 bytes e T→O 8 bytes) ou robô e CLP no mesmo IP: cada um no seu IP da placa SIM-HUB.

## Outros problemas comuns

Cordão reprovado com a trajetória certa: grampos abertos ou velocidade errada para a corrente (DOUT OT#(1) ON e WAIT IN#(2)=ON antes de soldar; 1,2 a 3 A por cm/min). Não consigo editar: o modo de segurança está em OPERATION (SYSTEM INFO ▸ SECURITY ▸ EDITING). A cena ficou lenta: desmarque "Alta qualidade".
