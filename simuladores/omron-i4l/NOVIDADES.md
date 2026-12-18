# Novidades

## 1.1.0 (18/12/2026)
- **Botão ▶ Simular**: um clique liga o controlador, o High Power, roda o rob.monitor e dá a partida, com o CLP virtual no comando.
- **Duas redes**: o robô fala **EtherNet/IP** (soft signals 2033 a 2048, saídas digitais, estado e posição) e o processo fala **Modbus TCP** (sensores, botoeiras, motores, sinaleiros). GVL, programa ST e EDS refeitos.
- **Janela de programação no padrão do ACE 4**: menus, Multiview Explorer, editor V+ com cores, **breakpoints (F9)**, Step Into (F11), Step Over (F10) e Proceed (F5), Variables, Monitor Window, Controller Settings, Save Configuration (Generate Auto Module), Build, Event Log, V+ Watch, Task Status Control (Task Manager com pilha de chamadas, IO Watcher, Virtual Front Panel) e V+ Jog Control.
- **Processo mais rico**: unidade de ar com pressostato SP1, disjuntores-motor Q1/Q2, velocidade das esteiras pelo CLP, painel de rede e E/S em 3D (switch, remota Modbus TCP com LEDs ao vivo), cabo EtherNet/IP até o robô e faixa de segurança no piso. Falhas novas para diagnóstico: ar fechado, Q1/Q2 desarmado, sensor B1 desalinhado.
- O template agora usa os soft signals (bloco "Entradas softsignal" do Guia Rápido da Omron). Quem tinha a versão 1.0 começa com o workspace de fábrica novo.
- Ainda sem realidade virtual.

## 1.0.0 (18/12/2026)
- Primeira versão do simulador do robô SCARA Omron i4L (i4-350L, i4-450L, i4-550L e i4-550L com Z de 350 mm).
- Robô em 3D, Front Panel, Pendant T20, eV+ e os 9 programas do template padrão da Omron.
- Célula de pick-and-place, CLP de demonstração, Modbus TCP e EtherNet/IP, 13 missões e guia.
