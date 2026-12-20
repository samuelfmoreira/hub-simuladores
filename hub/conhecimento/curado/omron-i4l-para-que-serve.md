<!-- simuladores: omron-i4l -->
# Para que serve cada parte do robô SCARA Omron i4L

Explicação didática do robô SCARA Omron i4L, do controlador eV+ e da célula de pick-and-place do simulador. Os valores são os do guia do simulador, tirados do manual I658 e do datasheet da Omron.

## O robô SCARA i4L

Para que serve: o SCARA é o robô de montagem e de pick-and-place rápido. Os dois braços giram num plano horizontal (J1 e J2), a haste sobe e desce (J3, eixo Z) e gira a ferramenta (J4). É rígido na vertical e macio no plano, bom para pegar e colocar peças. O simulador tem os quatro modelos: i4-350L, i4-450L, i4-550L e i4-550L com curso Z de 350 mm. Carga de 2 kg nominal e 5 kg máxima; repetibilidade ±0,01 mm.

## Front Panel e High Power

Para que serve: o **Front Panel** é o painel do operador. Tem a chave MANUAL/AUTO, o botão HIGH POWER e o E-STOP. Sem **High Power** (48 VCC), os motores não têm força. Em AUTO, o pedido de High Power faz a lâmpada piscar até 10 s, e só liga se o operador apertar o botão. O E-STOP (do Front Panel, do pendant ou da emergência da célula) derruba o High Power e gera o erro −643.

## Pendant T20

Para que serve: é o controle de mão para mover o robô em MANUAL (jog) e ensinar posições. O botão de habilitação de três posições só libera o High Power quando fica **no meio**; soltar ou apertar até o fim desliga.

## A janela do ACE 4 e o eV+

Para que serve: o **ACE** é o software da Omron para programar e configurar o robô. A janela do simulador reproduz o Multiview Explorer, o editor V+ com breakpoints, Variables, Monitor Window, Task Status Control, V+ Jog Control e Controller Settings. O **eV+** é a linguagem e o sistema do controlador. Regras que valem como no V+: o movimento não espera o robô chegar (use `BREAK`), `SPEED n` vale só para o próximo movimento, `MOVE` interpola as juntas e `MOVES` anda em linha reta. Os 9 programas do template padrão da Omron já vêm prontos.

## A célula de pick-and-place

Para que serve: esteira de entrada com batente e sensor B1, garra de vácuo, esteira de saída com três pistas (B2, B3), descarte, porta com chave SQ1, unidade de ar com pressostato SP1, disjuntores-motor Q1 e Q2 e o painel do CLP. A porta aberta em AUTO abre a emergência.

## As duas redes com o CLP

Para que serve cada uma: são duas redes, como numa célula de verdade, no mesmo IP do simulador (no HUB, 192.168.100.40). O **robô** fala **EtherNet/IP** como adapter (o CLP é o scanner): o CLP escreve os soft signals 2033 a 2048 e os `q_int`, e lê as saídas digitais, o estado, a posição e os `i_int`. O **processo** fala **Modbus TCP** como servidor na porta 502: sensores, botoeiras, motores e sinaleiros. Se a EtherNet/IP cair, os soft signals vão a zero; se o Modbus cair, motores e sinaleiros desligam. O cartão traz o EDS (`i4L_SIM.eds`), a `GVL_SIM.st` e o `PRG_Celula.st` para o CODESYS.

## Realidade virtual no celular

Para que serve: com o celular num óculos tipo VR Box, o aluno entra na célula do i4L e vê o robô e as esteiras trabalhando ao vivo, em tamanho real, e troca de ponto de observação pelo olhar. O celular **só observa**: nada do que se faz de óculos comanda o robô, então dá para usar com o ciclo rodando. O professor acompanha na tela do PC o que o aluno está vendo. No HUB, a realidade virtual usa a porta 8480 (HTTPS).

## Sem CLP: o botão Simular

Para que serve: o botão **▶ Simular** liga o controlador e o High Power, roda o `rob.monitor` e dá a partida com o **CLP virtual** no comando, com a mesma lógica do `PRG_Celula.st`. Com o CLP virtual ligado, o CLP externo é ignorado.
