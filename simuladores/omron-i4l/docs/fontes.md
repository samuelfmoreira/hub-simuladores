# Fontes e dados usados no simulador do SCARA Omron i4L

Documentos enviados pelo Samuel (dezembro de 2026). Nada foi tirado da web.

| Documento | Código | Para que foi usado |
|---|---|---|
| i4L Robots User's Manual | I658-E-09 (rev. J, ago/2025) | dimensões, envelope, juntas, velocidades, LED, Front Panel, High Power, freio, conectores, sinais, erros, READY, kits |
| i4L Series datasheet | R71I-E-01 | faixa das juntas, tempos de ciclo, pesos, códigos dos modelos, dimensões do Front Panel |
| i4L Product Introduction | Rev 1.0 | aparência do robô (preto e prata), painéis de interface, flyover |
| Industrial Robot Fieldbus Configuration User's Guide | M130-E-01 | variáveis externas do V+, FB.STATE, objetos de estado do robô, erros −1200 a −1203 |
| Guia Rápido ACE 4, template padrão V+ | Omron (M. Hayama) | os 9 programas rob.*, variáveis e sinais do template, AUTO START |
| Robôs Omron Adept, Nível 1 | apostila | Front Panel, Pendant T20, jog, ACE, V+ (variáveis, movimentos, estruturas, sinais, velocidade) |
| Omron Adept Robotics, Nível 2 | apostila | tarefas, EXECUTE/ABORT, WAIT.EVENT, STATUS/TASK, REACT, erros, STATE |

## Dados de catálogo (src/modelos.js)

| Grandeza | Valor | Unidade | De onde veio |
|---|---|---|---|
| Alcance | 350 / 450 / 550 | mm | I658 1-4 |
| Curso do eixo Z | 180 (350 no i4-550L longo) | mm | I658 1-4 |
| Elos L1 + L2 | 175+175 / 275+175 / 275+275 | mm | I658 2-1-6 (raios do envelope) e posição READY 4-8-2 |
| Faixa de J1 | ±136 | ° | I658 2-2-1 (o datasheet arredonda para ±135) |
| Faixa de J2 | ±136 (350L) / ±148 | ° | I658 2-2-1 |
| Faixa de J4 | ±360 | ° | datasheet; o manual rev. 09 traz "±300.000 rotations" |
| Velocidades máximas | 456 / 456 / 800 / 6000 | °/s, °/s, mm/s, °/s | I658 2-2-1 |
| Carga | 2 nominal, 5 máxima | kg | I658 2-2-1 |
| Repetibilidade | ±0,01 / ±0,01 | mm / ° | I658 2-2-1 |
| Peso | 15,1 / 15,9 / 16,4 / 16,5 | kg | I658 2-1-7 |
| Energia cinética máxima | 73 / 99 / 161 / 164 | J | I658 2-5-1 |
| Ciclo sustentado | 0,57 / 0,57 / 0,54 | s | I658 2-2-1 e datasheet |
| Altura do flange em J3 = 0 | 232,5 (350L) / 242,5 | mm | I658 2-1-1 |
| Altura do topo do fuso | 590 / 600 / 770 | mm | I658 2-1-1 |
| Altura do flyover | 656 / 642 | mm | I658 2-1-1 |
| Raio mínimo do envelope | 137 / 156,5 / 150 | mm | I658 2-1-6 |
| Flange da ferramenta | ISO 9409-1-50-4-M6, Ø 63 mm, furo Ø 11 mm no fuso | — | I658 2-1-3 e 3-4-1 |
| Fixação | 4 × M8 classe 10.9, 30 a 32 N·m, chapa de aço de 18 mm | — | I658 2-5-6 e 3-2-1 |
| Velocidade em Manual | 250 | mm/s | I658 4-3-1 |
| Timeout do High Power | 10 | s | I658 4-4-1 |
| Freio | segura 100 N com menos de 5 mm | — | I658 4-6 |
| Alimentação | 24 VCC 5 A · 48 VCC 15 A (20 A máx.) | — | I658 2-3-1 |
| E/S | XIO 12 entradas (1001–1012) e 8 saídas (1–8); TIO 5 entradas (1017–1021) e 4 saídas (17–20) | — | I658 3-7 e A-5 |
| IP de fábrica | 192.168.250.100 | — | I658 1-2-4 |
| Front Panel | 152 × 89 mm | mm | datasheet |

## Valores que NÃO são de catálogo (decisões do simulador)

| Grandeza | Valor | Por quê |
|---|---|---|
| Aceleração por junta a 100 % | 5200 / 5200 °/s², 10000 mm/s², 30000 °/s² | não publicada; escolhida para o ciclo Adept ficar perto do catálogo |
| Velocidade em linha reta a 100 % | 2400 mm/s | não publicada |
| Aceleração em linha reta a 100 % | 10 m/s² | leitura do gráfico 4-2 do manual (100 % ↔ 10 m/s²) |
| Tempo de partida | 1,5 s (LED branco) + 4,5 s (LED azul) | encurtado para a aula |
| Z do World | plano de fixação da base | interpretação do desenho 2-1-1 |
| Códigos −604, −610 e −400 | Robot power off, Location out of range, Aborted | códigos do eV+ lembrados de memória; os demais códigos vêm dos documentos |
| Célula (esteiras, sensores, garra, painel) | projeto do simulador | não existe no manual: é o processo de exemplo |
| Mapa Modbus TCP / EtherNet/IP | projeto do simulador | o robô real usa EtherCAT ou PROFINET |

## Versão 1.1.0: fontes novas e decisões

| Assunto | Fonte | O que veio dela |
|---|---|---|
| Janela do ACE 4 | ACE 4 User's Manual, Omron, Cat. No. I633 (capítulo 5, "Understanding the ACE User Interface") | nomes e conteúdo das áreas: menus, barra de ferramentas (Online, Offline, Synchronize, Push/Pull/Check V+ Memory), Multiview Explorer, Edit Pane, Multifunction Tabs (Output, Cross Reference, Build, Event Log, V+ Watch), V+ Jog Control (Robot, Current Position, Jog Control, Location), Task Status Control (Online/Offline, Robot Power, Monitor Speed, Task Manager e seus 7 botões, I/O Watcher, V+ File Browser, Virtual Front Panel, Profiler, Application Manager Control), tarefas 0 a 27 com as do ACE contadas a partir da 27 |
| Aparência do ACE 4 | telas do "Guia Rápido - ACE 4 - Template Exemplo" (Omron Brasil) | tema escuro, árvore do Multiview Explorer, grade de Variables (Name, Type, Value, Robot, Display Mode, Category, Class), Controller Settings (Upgrade, Configure, Backup/Restore, Encoders; Configure Options), Save Configuration (Program to Execute, Task Number, Generate Auto Module) |
| Soft signals do template | o mesmo Guia Rápido: bloco "Entradas softsignal" do rob.variaveis e a tela de Variables | i.estop.ok = 2033, i.ciclo.auto = 2034, i.place.ok = 2035, i.place.free = 2036, i.high.speed = 2037, i.setup.0/1/2 = 2039/2040/2041 |
| Robô em EtherNet/IP | apresentação do i4L ("i4L via Ethernet I/P, the Omron ePLC Library") e NJ-series EtherNet/IP Connection Guide, Omron, P649-E1-01 (ePLC) | confirma que o robô Omron troca dados com o CLP por EtherNet/IP como alvo de uma conexão cíclica, com saídas digitais e soft signals no pacote |
| Variáveis i_/q_ e FB.STATE | Industrial Robot Fieldbus Configuration User's Guide, Omron, M130-E-01 | nomes e a ideia de variáveis V+ trocadas com o CLP; FB.STATE = 3 quando a rede está ativa |

Decisões do simulador (não são do fabricante):

- O **desenho dos dados** da EtherNet/IP (34 bytes de entrada, 10 de saída, instâncias do EDS) é próprio do simulador. O ePLC Connect real usa 284 e 214 bytes com um protocolo de comando e resposta que não está simulado.
- O **processo** em Modbus TCP (remota de E/S com sensores, botoeiras, motores e sinaleiros) e o painel de rede e E/S são uma célula didática inventada para o simulador, com componentes típicos.
- Pressões do ar (0,55 MPa nominal, SP1 em 0,45 MPa, garra solta abaixo de 0,30 MPa) e os tempos de queda e subida são valores didáticos.
- **Depuração com o template**: com uma tarefa parada num breakpoint ou no passo a passo, o EXECUTE de outra tarefa para ela fica esperando. No controlador real o rob.monitor reiniciaria o rob.main; aqui isso foi evitado para o aluno poder depurar o ciclo.
- Ícones, cores exatas e os itens em cinza da janela do ACE não reproduzem o software pixel a pixel. Não foram usados logotipos da Omron.
