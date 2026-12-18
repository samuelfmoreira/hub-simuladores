<!-- simuladores: kuka-kmp600p -->
# Para que serve cada parte do AMR KMP 600P com KUKA.AMR Fleet

Explicação didática do robô móvel autônomo KUKA KMP 600P e do gerenciador de frota KUKA.AMR Fleet: o que cada parte faz e o que o CLP troca com o Fleet. Os valores são os do guia do simulador, tirados dos manuais da KUKA.

## A plataforma KMP 600P

Para que serve: é um robô móvel autônomo (AMR) que entra embaixo do rack, levanta 80 mm e leva o rack de uma estação a outra. Plataforma diferencial (duas rodas de acionamento no centro e quatro rodízios): anda para a frente, de ré e gira no lugar. Carga de 600 kg; 2,0 m/s sem carga e 1,5 m/s com carga. Navega pelos códigos QR do piso (precisão de ±5 mm e ±0,5°). Bateria LiFePO4 de 48 V; recarga em menos de 2 h na estação de carregamento.

## Sensores e segurança

Para que serve cada um: os **dois scanners a laser** (cantos dianteiro esquerdo e traseiro direito) enxergam um plano a 170 mm do piso e param a KMP se algo entra no **campo de proteção**. O campo cresce com a velocidade (quatro níveis), e a distância de parada sempre cabe dentro dele. As **câmeras 3D** veem obstáculos até 4 m e fazem a KMP reduzir antes de violar o campo. A **câmera para baixo** lê os códigos QR do piso (é assim que ela sabe onde está); a **câmera para cima** lê o QR embaixo do rack. Os **quatro botões de emergência** e o para-choque param tudo. Na cena, a opção **Campos** desenha o campo no piso: laranja normal, roxo obstáculo na trajetória, vermelho campo violado.

## O KUKA.AMR Fleet

Para que serve: é o gerenciador da frota. Recebe as chamadas, monta os jobs (fluxos de trabalho W01, W02, W03), escolhe o robô e conversa com o CLP. No simulador ele é o **cliente Modbus TCP** (no Fleet real, o serviço ECS): escreve os pedidos e o estado, e lê as saídas do CLP a cada 200 ms. Por isso um pulso curto no CLP o Fleet não vê: todo sinal para o Fleet precisa durar mais que a varredura.

## O CLP e a rede

Para que serve: o CLP (CODESYS, IP 192.168.100.10) é o **servidor Modbus TCP na porta 502**. O aluno programa as chamadas do AMR, a liberação de cada estação, a porta automática e o muting da célula. O cartão traz a `GVL_SIM.st` e o `PRG_AMR.st`. Sem CODESYS, o botão **Ligar CLP de demonstração** liga um CLP interno com o mesmo programa do `PRG_AMR.st` (no HUB, em 127.0.0.46, porta 502).

## O padrão pede → libera

Para que serve: antes de entrar numa zona do CLP, o AMR para no nó de espera e o Fleet sobe um pedido (`AMR_PedePorta`, `AMR_PedeLinha`, `AMR_PedeInjetora`, `AMR_PedeCelula`). O CLP prepara a estação e responde com a liberação (`Libera_Porta`, `Libera_Linha`, `Libera_Injetora`, `Libera_Celula`). Sem liberação, o job fica em Waiting (25) e a mensagem diz qual sinal falta.

## Os processos da fábrica

Para que serve cada um: **linha de montagem** (o AMR troca o rack de kits; o CLP destrava o rack), **injetora** (o AMR leva o contentor cheio à expedição; o CLP para a injetora e espera a esteira esvaziar), **célula robotizada** (o AMR troca a bandeja; o CLP põe o robô em casa e faz o muting da cortina de luz) e **porta automática** (o CLP abre, confirma aberta e só fecha com o vão livre). Erros do programa aparecem como na fábrica: porta fechando sobre o AMR, peças no chão, cortina de luz atuando.

## Mapa por SLAM

Para que serve: além dos códigos QR do piso, a KMP 600P pode navegar por **SLAM**, comparando o que os scanners a laser veem com um **mapa do prédio**. Esse mapa é feito no comissionamento, conduzindo o robô à mão em modo de manutenção até os scanners verem toda a área. No simulador, o botão **Mapear (SLAM)** (aba AMR) abre a janela de mapeamento; com 85 % ou mais do piso visto, o mapa serve. Neste layout a navegação continua sendo por QR: o robô para diante de obstáculo, não desvia.

## Realidade virtual no celular

Para que serve: o aluno entra na fábrica com o celular num óculos tipo VR Box, olha em volta, troca de ponto, anda, **entra na frente do AMR** (o scanner vê a pessoa e o AMR para) e aperta as botoeiras pelo olhar. O professor vê na tela do PC o que o aluno está vendo. No HUB, a realidade virtual usa a porta 8460 (HTTPS).
