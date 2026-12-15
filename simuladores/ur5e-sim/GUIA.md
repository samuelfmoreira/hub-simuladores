# Robô colaborativo UR5e

Cobot **UR5e** (Universal Robots e-Series) com o Teach Pendant no estilo PolyScope 5 e uma célula 3D, num laboratório de escola técnica ou num galpão de fábrica. Você liga o robô, ensina pontos, monta o programa e faz a comunicação com o CLP por **Modbus TCP** e **EtherNet/IP**, como no robô de verdade.

![Teach Pendant e célula 3D com o processo Pick & Place rodando](guia/tela-geral.png)

## 1. Dois jeitos de usar

| Jeito | Como é | Para quê |
|---|---|---|
| **Treinamento real** | Você liga o robô (LIGAR e INICIAR), programa no pendant, configura a comunicação e programa o CLP (CODESYS, MasterTool...) | Aprender de verdade: é o que se faz na fábrica |
| **⚡ Ajuste rápido (demo)** | Um clique carrega a solução do processo escolhido, liga o robô e conecta um **CLP virtual** interno, que dá a partida e libera os ciclos | Demonstração e conferência: ver o processo pronto funcionando |

O Ajuste rápido não ensina a programar: use para mostrar o resultado e depois volte ao treinamento real.

## 2. No HUB

| Item | Como fica |
|---|---|
| IP do robô | **192.168.100.26**, na rede virtual do HUB (botão *Configurar a rede*) |
| Tela | Porta **3010**. O CLP virtual de teste abre em `/clp.html`, pelo botão **CLP virtual** do topo |
| Modbus TCP do robô | Servidor do robô na porta **502** do IP do robô. Sem a rede virtual criada, o HUB usa a **5020** |
| Modbus TCP da célula | As esteiras, a máquina e os sensores têm um servidor separado, com IP próprio: **192.168.100.27**, porta **502**. Só vale quando a célula é comandada pelo CLP (seção 9). Sem a rede virtual criada, fica na porta **503** do IP do robô |
| EtherNet/IP | Adapter no IP do robô: TCP e UDP 44818, UDP 2222 |
| Arquivos para o CLP | No cartão: `UR5e_sim_nomes.eds` (recomendado), `UR5e_sim.eds`, `UR5e_CODESYS.txt` e as UDTs do Studio 5000 |
| Seus programas | Ficam guardados na pasta `data` do simulador e voltam na próxima abertura |
| Restaurar original | Apaga os seus programas e a instalação (nomes de sinais, fieldbus, TCP) e volta ao Pick & Place de fábrica |
| Realidade virtual | Porta **8010** (HTTPS), para o celular no óculos. Veja a seção 12 |

O IP e as portas em uso aparecem no topo da tela ("IP", "Robô Modbus", "Célula Modbus", "EtherNet/IP").

> **Atenção:** depois de instalar esta versão do HUB, clique em **Configurar a rede** uma vez, para o Windows ganhar os IPs 192.168.100.26 (robô) e 192.168.100.27 (célula).

## 3. A tela

| Parte | O que é |
|---|---|
| Barra do topo | Botões **Pendant**, **Pendant + 3D** e **3D**; IP e estado da comunicação (o indicador **EtherNet/IP ↗** abre o diagnóstico); **⚡ Ajuste rápido (demo)**; **CLP virtual** |
| Teach Pendant | A tela do robô: abas Executar, Programa, Instalação, Mover, E/S e Registro. Embaixo: estado do robô, velocidade, Executar, Pausa e Parar. O botão vermelho **STOP** é a parada de emergência |
| Vista 3D | A célula com o robô. Arraste para girar, roda do mouse para zoom |
| Painel da vista 3D | Vista 3D (câmeras e opções), **Processo industrial** (com o roteiro e o placar da Missão), Célula e Entradas de segurança |

| Atalho | O que faz |
|---|---|
| Alça entre o pendant e a vista 3D | Arraste para redimensionar. Duplo clique volta ao tamanho automático |
| **👁 Exibir ▾** | Lista tudo que fica por cima da vista 3D (botões, painel, cada caixa, legenda do TCP, faixa do espelho, rótulos). Desmarque o que quer esconder; **Mostrar tudo** e **Ocultar tudo** de uma vez. O **×** de cada caixa também esconde. O navegador lembra a escolha |
| Tecla **O** | Oculta tudo de uma vez (fica só o 👁) e, apertada de novo, mostra tudo. Boa para projetar ou filmar a cena limpa |
| **Ocultar painel** ou tecla **H** | Esconde o painel da vista 3D. Clique no título de uma caixa para recolher só ela |
| **🏷 Ocultar rótulos** ou tecla **R** | Esconde e mostra juntos os nomes dos pontos e dos equipamentos na vista 3D. O navegador lembra a escolha |
| **✋ Freedrive** ou tecla **F** (segurando) | Solta o braço: arraste o robô na vista 3D com o mouse |
| Câmeras: Geral, Frente, Topo, Garra, Operador, Fábrica | Vistas prontas da célula |
| **Mostrar o TCP** | O triedro colorido na ponta da ferramenta é o TCP, o ponto que o robô posiciona: X vermelho, Y verde, Z azul |
| **Mostrar o ambiente em volta** | Desmarque para ver só a célula |
| **Qualidade alta** | Sombras de contato. Desliga sozinha se o computador ficar lento |

## 4. Ligar o robô

Como no robô real, ele começa **Desligado**. Clique no botão redondo vermelho, no canto de baixo à esquerda do pendant.

1. **LIGAR**: energiza o braço. O estado vai para *Inativo* (freios travados).
2. **INICIAR**: libera os freios. O estado vai para **Normal** (bolinha verde) e o robô aceita movimento.

![Tela Inicializar: LIGAR, INICIAR e o estado de cada junta](guia/inicializar.png)

| Modo do robô | Número | Significado |
|---|---|---|
| Desligado | 3 | Braço sem energia |
| Ligado | 4 | Energizando |
| Inativo | 5 | Energizado, com os freios travados |
| Liberando freios | 6 | Transição |
| Em execução | 7 | Pronto: aceita movimento e programa |

O número é o que o CLP lê (Modbus, registrador 258; EtherNet/IP, byte 4).

## 5. Mover e ensinar pontos

Na aba **Mover** você leva o robô até a posição: setas de translação e rotação da ferramenta (TCP), uma barra para cada junta e os botões **Inicial** e **Freedrive**. Os botões são do tipo "segurar para mover".

![Aba Mover: ferramenta, juntas e Freedrive](guia/mover.png)

Para ensinar um ponto: leve o robô até lá, vá na aba Programa, selecione o ponto e clique em **Definir ponto (posição atual)**.

> **Dica:** o painel da vista 3D mostra os pontos de referência de cada processo (bolinhas rosa com nome). As coordenadas de cada um estão no roteiro do exercício.

## 6. Programar

Na aba **Programa**, a coluna da esquerda insere os comandos; a árvore do meio é o programa; a direita edita o item selecionado.

![Aba Programa com a solução do Pick & Place](guia/programa.png)

| Comando | Para que serve |
|---|---|
| **MoverJ** | Movimento por juntas: o mais rápido, sem linha reta. Use entre posições afastadas |
| **MoverL** | Movimento em linha reta da ferramenta. Use para descer na peça, subir e aplicar cola |
| **Ponto** | Ponto de passagem dentro de um Mover. Posição fixa (ensinada) ou variável (expressão) |
| **Esperar** | Espera um tempo ou uma condição (ex.: `Sensor_Alimentador and CLP_Libera_Ciclo`) |
| **Definir** | Liga ou desliga uma saída (ex.: `Fechar_Garra = True`) |
| **Pop-up** | Mensagem para o operador |
| **Parar**, **Comentário**, **Pasta**, **Definir carga** | Organização e carga útil |
| **Laço** | Repete um bloco: sempre, N vezes ou enquanto uma condição |
| **Se ... Senão** | Decisão |
| **Atribuição** | Variável recebe valor (ex.: `pecas ≔ pecas + 1`) |
| **Script** | Uma linha de URScript |

Funções aceitas nas expressões e no Script:

| Função | O que faz |
|---|---|
| `get_standard_digital_in(n)`, `get_standard_digital_out(n)` | Lê entrada ou saída digital |
| `set_standard_digital_out(n, True)`, `set_tool_digital_out(n, True)` | Liga saída digital do robô ou da ferramenta |
| `read_input_boolean_register(n)`, `read_input_integer_register(n)`, `read_input_float_register(n)` | Lê o que o **CLP mandou** pelo fieldbus |
| `write_output_boolean_register(n, v)`, `write_output_integer_register(n, v)`, `write_output_float_register(n, v)` | Escreve o que o **CLP vai ler** |
| `read_port_register(128..255)`, `write_port_register(128..255, v)` | Registradores de uso geral do servidor Modbus do robô |
| `pose_add(a, b)`, `pose_trans(a, b)`, `p[x, y, z, rx, ry, rz]` | Cálculo de posição (metros e radianos) |

Cada ponto ensinado cria duas variáveis: `<nome>_p` (a pose) e `<nome>_q` (as juntas). É com elas que se calcula posição, como na paletização.

O nome dado a um sinal em *Instalação > Configuração de E/S* pode ser usado direto no programa.

Para testar com calma, baixe o controle deslizante de **Velocidade** para 30 % antes de soltar a 100 %. A chave **Simulação / Robô real**, no rodapé, roda o programa só na simulação, sem mover o robô da célula.

## 7. Sinais do robô

A aba **E/S** mostra tudo ao vivo. Clique numa entrada para simular o sinal de campo; clique numa saída para forçar.

![Aba E/S: entradas e saídas digitais, configuráveis, da ferramenta e analógicas](guia/es.png)

| Sinal | Quantidade | Uso na célula |
|---|---|---|
| DI0 a DI7 | 8 entradas digitais | Sensores e sinais da máquina (mudam conforme o processo) |
| DO0 a DO7 | 8 saídas digitais | DO0, DO1 e DO2: torre verde, amarela e vermelha. As outras mudam conforme o processo |
| CI0 a CI7, CO0 a CO7 | Entradas e saídas configuráveis | Livres |
| TDI0, TDI1 | Entradas da ferramenta | TDI0 garra fechada, TDI1 peça na garra |
| TDO0, TDO1 | Saídas da ferramenta | TDO0 fecha a garra |
| Analógicas | 2 entradas, 2 saídas, 2 da ferramenta | 0 a 10 V ou 4 a 20 mA |

Em **Instalação > Configuração de E/S** você dá nome a cada sinal e escolhe uma **ação**: Iniciar programa, Parar, Pausar ou Freedrive. É assim que o CLP dá partida no robô.

![Instalação: nome e ação de cada sinal](guia/instalacao-es.png)

> **Atenção:** a ação **Iniciar programa** só funciona com o robô em **Controle Remoto** (botão Local/Remoto no topo do pendant). Em Controle Local, quem dá a partida é o botão Executar do pendant.

## 8. Processos industriais

No painel da vista 3D, em **Processo industrial**, escolha a célula. Mudam os equipamentos, os nomes dos sinais e a ferramenta. Ao trocar, você escolhe: **programar do zero** (o seu programa `meu_<processo>` fica salvo) ou **carregar a solução** de exemplo.

Cada processo é uma **mini linha**: a máquina anterior, as esteiras, a célula do robô e a máquina seguinte. O processo 1 fica num laboratório de escola técnica; os outros, num galpão de fábrica. A célula é aberta, sem gradil: o robô é colaborativo, e a proteção é um scanner de segurança a laser na frente da mesa.

Cada processo tem o **📋 Roteiro do exercício** (página para imprimir, com objetivo, sinais, pontos, passos e desafios) e o placar **Missão**, que confere o resultado sozinho.

| Processo | Cenário | O que se pratica | Sinais principais |
|---|---|---|---|
| 1 · Pick & Place | Laboratório: alimentador por gravidade → esteira → caixa coletora | Movimentos, garra, sensor e uma saída | DI0 sensor do alimentador · DO3 esteira |
| 2 · Paletização | Fim de linha: encaixotadora → esteira → pallet → envolvedora | Laços aninhados, um ponto ensinado e posições calculadas com `pose_add` | DI0 caixa na posição · DI1 pallet presente · DO3 esteira · DO4 trocar pallet |
| 3 · Alimentação de máquina (CNC) | Linha de usinagem: serra → esteira → centro de usinagem → esteira → lavadora | Troca de sinais e intertravamento com porta, morsa e ciclo | DI0 a DI6 (peça, porta, morsa, ciclo, alarme) · DO4 porta · DO5 morsa · DO6 iniciar ciclo · DO7 reset |
| 4 · Seleção com Sistema de Visão | Linha de inspeção: montagem → esteira → Sistema de Visão → Linha A, Linha B e Refugo | Disparo, leitura do resultado, Se/Senão e registrador Modbus | DI0 a DI3 · DO3 esteira · DO4 disparo · registrador Modbus 128 = classe da peça |
| 5 · Aplicação de cola | Linha de montagem: injetora → esteira → estação de transferência → gabarito → esteira → estufa de cura | MoverL com velocidade constante e sincronismo da válvula | DI0 peça no gabarito · DI1 última peça OK · DO4 válvula · DO5 peça pronta |

![1 · Pick & Place, no laboratório: do alimentador para a esteira de saída](guia/processo-pickplace.png)

![2 · Paletização: 12 caixas em 2 camadas, com o magazine de pallets ao fundo](guia/processo-paletizacao.png)

![3 · Alimentação de máquina: centro de usinagem com porta e morsa](guia/processo-maquina.png)

![4 · Seleção com Sistema de Visão: Linha A, Linha B e Refugo](guia/processo-visao.png)

![5 · Aplicação de cola: cordão sobre o traçado da peça](guia/processo-cola.png)

Erro de programação tem consequência, como no real: entrar na máquina com a porta fechada, puxar a peça com a morsa fechada, encostar o bico na peça ou soltar a peça do alto geram parada protetiva, alarme ou perda de pontos na Missão. No processo 3, o braço inteiro (não só a garra) é conferido contra a moldura da porta e o teto do centro de usinagem: entrar com o punho alto demais dá parada protetiva "o braço bateu na moldura da porta da máquina". Entre pela abertura com o punho baixo.

![Roteiro do exercício da Alimentação de máquina](guia/roteiro.png)

Nos cinco processos dá para escolher **quem comanda a célula**: o robô, pela fiação nas DI/DO (é como vem), ou o CLP, pelo Modbus da célula. Veja "A célula comandada pelo CLP", na seção 9.

Sinais iguais em todos os processos:

| Sinal | Nome | Sentido |
|---|---|---|
| `input_bit_reg[0]` | CLP_Iniciar | CLP → robô: ação "Iniciar programa" (em Controle Remoto) |
| `input_bit_reg[1]` | CLP_Libera_Ciclo | CLP → robô: libera o próximo ciclo |
| `output_bit_reg[0]` | Robo_Ciclo_OK | Robô → CLP: pulso a cada ciclo concluído |
| `output_int_reg[0]` | Contador_Pecas | Robô → CLP: contador de peças |

## 9. Comunicação com o CLP

O robô tem três recursos, todos em **Instalação > Fieldbus**:

| Recurso | Papel do robô | Para quê |
|---|---|---|
| **Servidor MODBUS** | Servidor (escravo) na porta 502 | O CLP lê o estado do robô e escreve saídas e registradores |
| **EtherNet/IP** | Adapter | Troca cíclica com o CLP (scanner): é o caminho mais usado em célula |
| **MODBUS (cliente)** | Cliente (mestre) | O robô lê e escreve em módulos de E/S ou em outro CLP |

A célula (esteiras, máquina, Sistema de Visão e sensores) também pode falar direto com o CLP, por um **servidor Modbus TCP só dela**. Isso fica no fim desta seção.

### Sinais do CLP para dar partida

1. No pendant: *Instalação > Configuração de E/S*, em Visualizar escolha **Registradores booleanos de entrada (fieldbus)**, e dar ao `input_bit_reg[0]` a ação **Iniciar programa**.
2. No menu **≡** do pendant: *Configurações > Sistema > Controle remoto*, marcar **Habilitar controle remoto**. Depois passar o robô para **Remoto** no botão Local/Remoto.
3. No programa do robô, esperar `CLP_Libera_Ciclo` antes de cada ciclo e dar o pulso em `Robo_Ciclo_OK` no fim.
4. No CLP: com o robô em modo 7 e segurança Normal, dar um pulso no bit 0 e manter o bit 1 enquanto a linha puder rodar.

### EtherNet/IP

![Instalação > EtherNet/IP: estado da conexão, arquivos e dados para o CLP](guia/instalacao-eip.png)

| Dado | Valor |
|---|---|
| Identidade | Vendor 1399, tipo 43, código 1, nome "Universal Robot" |
| Entrada (robô → CLP) | Assembly **100**, **480 bytes** |
| Saída (CLP → robô) | Assembly **112**, **224 bytes** |
| Configuração | Assembly 1, 0 bytes |
| Conexão | Exclusive Owner (também Input Only e Listen Only) |
| RPI | 2 a 3200 ms (sugestão: 20 ms) |
| Ao perder o scanner | Nenhuma ação, Pausar ou Parar o programa (você escolhe) |

Arquivos prontos (em *Arquivos para o CLP*, no cartão do HUB, e na tela *Instalação > EtherNet/IP*):

| Arquivo | Para quê |
|---|---|
| `UR5e_sim_nomes.eds` | EDS com **cada dado nomeado e tipado** (revisão 1.2). No CODESYS cada sinal aparece com o seu nome, sem vetor e sem conta de byte. É o recomendado |
| `UR5e_sim.eds` | EDS simples (revisão 1.1): dois blocos, de 480 e de 224 bytes, como se usa com o robô real |
| `UR5e_CODESYS.txt` | Lista de variáveis com os nomes, programa de exemplo em texto estruturado (partida e liberação de ciclo) e as estruturas completas |
| `UR_Entrada.L5X`, `UR_Saida.L5X` | UDTs para o Studio 5000 |

Saída do CLP (Assembly 112), com os nomes do EDS:

| Byte | Tipo | Nome | Conteúdo |
|---|---|---|---|
| 0 | DWORD | Mascara_Velocidade | Bit 0 = 1: o CLP comanda a velocidade |
| 4 | REAL | Velocidade | 0,0 a 1,0 |
| 8 | BYTE | Mascara_Saidas_Digitais | Quais saídas digitais o CLP comanda (1 bit por saída) |
| 10 | BYTE | Saidas_Digitais | Valor das saídas DO0 a DO7 |
| 9 e 11 | BYTE | Mascara_Saidas_Configuraveis, Saidas_Configuraveis | O mesmo para as saídas configuráveis |
| 14 e 15 | BYTE | Mascara_Saidas_Ferramenta, Saidas_Ferramenta | O mesmo para as saídas da ferramenta |
| 24 | DWORD | input_bit_reg_0_31 | Bit 0 = CLP_Iniciar, bit 1 = CLP_Libera_Ciclo |
| 28 | DWORD | input_bit_reg_32_63 | |
| 32 a 124 | DINT | input_int_reg_0 a input_int_reg_23 | Inteiros para o programa do robô |
| 128 a 220 | REAL | input_float_reg_0 a input_float_reg_23 | Reais para o programa do robô |

Entrada do CLP (Assembly 100):

| Byte | Tipo | Nome | Conteúdo |
|---|---|---|---|
| 4 | USINT | Modo_Robo | 3 desligado, 5 inativo, 7 em execução |
| 16 | DWORD | Status_Robo | Bit 0 robô ligado, bit 1 programa rodando |
| 20 | REAL | Fracao_Velocidade | 0,0 a 1,0 |
| 24 | USINT | Modo_Seguranca | 1 normal, 2 reduzido, 3 parada protetiva, 5 salvaguarda, 6 e 7 emergência, 9 falha |
| 28 | DWORD | Status_Seguranca | Bit 0 normal, bit 2 parada protetiva, bit 7 emergência |
| 32, 33 | BYTE | Entradas_Digitais, Entradas_Configuraveis | 1 bit por sinal |
| 34, 35 | BYTE | Saidas_Digitais, Saidas_Configuraveis | Estado atual das saídas |
| 80, 81 | BYTE | Ferramenta_Entradas, Ferramenta_Saidas | TDI0 e TDI1; TDO0 e TDO1 |
| 100 a 120 | REAL | Junta1_Posicao a Junta6_Posicao | Ângulo das juntas, em rad |
| 204 a 224 | REAL | TCP_X, TCP_Y, TCP_Z, TCP_RX, TCP_RY, TCP_RZ | Posição da ferramenta: metros e rad |
| 280 | DWORD | output_bit_reg_0_31 | Bit 0 = Robo_Ciclo_OK |
| 288 a 380 | DINT | output_int_reg_0 a output_int_reg_23 | O 0 é o Contador_Pecas |
| 384 a 476 | REAL | output_float_reg_0 a output_float_reg_23 | Reais escritos pelo programa do robô |

### No CODESYS, passo a passo (EtherNet/IP)

1. *Ferramentas > Repositório de dispositivos > Instalar*: escolha o `UR5e_sim_nomes.eds`.
2. No projeto: *Ethernet* (placa SIM-HUB, 192.168.100.10) > *Adicionar dispositivo* > **EtherNet/IP Scanner**.
3. No scanner, *Adicionar dispositivo* > **Universal Robot**.
4. No dispositivo, aba *Geral*: IP **192.168.100.26**.
5. Aba *Conexões*: **Exclusive Owner**, RPI 20 ms.
6. Aba *EtherNet/IP I/O Mapping*: cada dado aparece com o seu nome. Escreva a sua variável ao lado de cada sinal que for usar (ex.: `GVL_UR.Modo_Robo`). A lista de variáveis pronta está no `UR5e_CODESYS.txt`.
7. No pendant, em *Instalação > EtherNet/IP*, marque **Habilitar EtherNet/IP Adapter**.
8. Compile, faça Login e Start. No topo da tela do simulador, "EtherNet/IP" fica verde com o IP do CLP.

Se o seu CODESYS não aceitar o EDS com nomes, use o `UR5e_sim.eds` simples com as estruturas do `UR5e_CODESYS.txt`.

> **Atenção:** o CLP virtual do simulador também é um scanner. Antes de conectar o CODESYS, desconecte o CLP virtual (página *CLP virtual*, botão **Desconectar**): o robô aceita só um Exclusive Owner.

### Diagnóstico e guia do EtherNet/IP

O indicador **EtherNet/IP ↗**, no topo da tela, abre o **diagnóstico**: conexões abertas, RPI pedido e medido, pacotes perdidos, CLP em RUN ou IDLE, tempo até o timeout, e os dois Assemblies byte a byte, com nome e valor. Cada conexão recusada aparece no Monitor com a causa e o que corrigir no CLP.

![Diagnóstico EtherNet/IP: conexão, monitor e os dados byte a byte](guia/diagnostico-eip.png)

Na mesma tela, o link **Guia de configuração** abre um guia só de EtherNet/IP, com o CODESYS passo a passo, o programa do CLP, o Studio 5000, erros comuns e exercícios.

### Servidor Modbus do robô

![Instalação > Servidor MODBUS: o mapa com os valores ao vivo](guia/instalacao-modbus.png)

Endereços com base 0. O Unit ID é ignorado.

| Registrador | Conteúdo | Acesso |
|---|---|---|
| 0 | Entradas: bits 0 a 7 = DI0 a DI7, bits 8 e 9 = TDI0 e TDI1 | Leitura |
| 1 | Saídas: bits 0 a 7 = DO0 a DO7, bits 8 e 9 = TDO0 e TDO1 | Leitura e escrita |
| 4, 6 | Entradas analógicas 0 e 1 (0 a 65535) | Leitura |
| 16, 18 | Saídas analógicas 0 e 1 (0 a 65535) | Leitura e escrita |
| 30, 31 | Entradas e saídas configuráveis | 31 aceita escrita |
| **128 a 255** | Uso geral: no robô, `read_port_register()` e `write_port_register()` | Leitura e escrita |
| 256, 257 | Versão do controlador | Leitura |
| **258** | Modo do robô (7 = em execução) | Leitura |
| 260 | Robô ligado | Leitura |
| 261 | Parada protetiva | Leitura |
| 262 | Parada de emergência | Leitura |
| 266 | Modo de segurança (1 = normal) | Leitura |
| 270 a 275 | Ângulo das juntas, em mrad (0 a 6283) | Leitura |
| 280 a 285 | Velocidade das juntas, em mrad/s | Leitura |
| 290 a 295 | Corrente das juntas, em mA | Leitura |
| 300 a 305 | Temperatura das juntas, em °C | Leitura |
| 320 a 325 | Número de voltas de cada junta (65535 = −1) | Leitura |
| 400 a 402 | Posição X, Y, Z da ferramenta, em 0,1 mm, com sinal | Leitura |
| 403 a 405 | RX, RY, RZ, em mrad, com sinal | Leitura |

| Coil | Conteúdo | Acesso |
|---|---|---|
| 0 a 7, 8 e 9 | DI0 a DI7, TDI0 e TDI1 | Leitura |
| 16 a 23 | DO0 a DO7 | Leitura e escrita |
| 24, 25 | TDO0, TDO1 | Leitura e escrita |
| 128 a 135, 136 a 143 | Entradas e saídas configuráveis | 136 a 143 aceitam escrita |
| 260 a 265 | Status (ligado, protetiva, emergência...) | Leitura |
| **300 a 427** | `input_bit_reg` 0 a 127. Coil 300 = CLP_Iniciar, coil 301 = CLP_Libera_Ciclo | Leitura e escrita |
| **500 a 627** | `output_bit_reg` 0 a 127. Coil 500 = Robo_Ciclo_OK | Leitura |

No CODESYS: *Ethernet* > **Modbus TCP Master** > **Modbus TCP Slave**, IP 192.168.100.26, porta 502. Crie um canal por bloco (ex.: FC03, endereço 258, 1 registrador para o modo do robô; FC03, endereço 400, 6 registradores para a posição) e dê um nome a cada variável.

> **Nota:** drivers no padrão Siemens, com endereços 10001, 30001 e 40001, também funcionam: o endereço x é aceito em 10000 + x até 40000 + x.

### Cliente Modbus do robô

Em *Instalação > MODBUS (cliente)* o robô vira mestre: adicione a unidade (IP e porta), crie os sinais (entrada digital, saída digital, registrador de entrada ou de saída), dê nome a cada um e use o nome no programa. Serve para ler um módulo de E/S remoto ou conversar com o CLP sem o CLP ter de comandar o robô.

### A célula comandada pelo CLP (Modbus da célula)

Numa célula de verdade, nem sempre os sensores e as esteiras são ligados no robô. Muitas vezes eles vão para o **CLP da linha**, e o robô só recebe do CLP o que precisa saber. O simulador faz os dois jeitos. A escolha fica no painel **Célula** da vista 3D, em **Quem comanda a célula**:

| Opção | Como fica |
|---|---|
| **Fiação no robô (DI/DO)** | É o padrão. Os sensores entram nas entradas digitais do robô, e as esteiras e a máquina saem das saídas digitais do robô |
| **CLP, pelo Modbus da célula** | As esteiras, a máquina, o Sistema de Visão e os sensores saem do robô e passam para um servidor Modbus TCP próprio. O CLP conversa com **dois equipamentos**: a célula e o robô |

![Painel Célula com "CLP, pelo Modbus da célula" e o indicador Célula Modbus no topo](guia/celula-clp.png)

Endereços no HUB, com a rede virtual criada:

| Equipamento | IP | Protocolo |
|---|---|---|
| Robô | 192.168.100.26 | Modbus TCP na porta 502 **ou** EtherNet/IP |
| Célula | 192.168.100.27 | Modbus TCP na porta 502 |

Sem a rede virtual, a célula responde na porta **503** do IP do robô. O endereço em uso aparece no topo da tela ("Célula Modbus") e na nota do painel Célula.

**O que o CLP faz com a célula:** liga e desliga as esteiras, abre a porta, fecha a morsa, inicia o ciclo da máquina, dispara o Sistema de Visão; e lê os sensores, o "ciclo concluído" e a classe da peça.

**O que o CLP faz com o robô:** além de `CLP_Iniciar` e `CLP_Libera_Ciclo`, entrega ao robô a **cópia de cada sensor** que o programa do robô precisa e recebe os **pedidos** do robô:

| Sentido | No robô | Modbus do robô | Para quê |
|---|---|---|---|
| CLP → robô | `input_bit_reg[8+n]`, onde n é o número da entrada digital que o sensor usava | coil 308+n | Cópia dos sensores da célula (peça na posição, porta aberta, ciclo concluído...) |
| Robô → CLP | `output_bit_reg[8+n]`, onde n é o número da saída digital que o comando usava | coil 508+n | Pedidos do robô (abrir porta, fechar morsa, iniciar ciclo, disparar a inspeção...) que o CLP repassa à célula |
| CLP → robô | registrador 128 em diante | registrador 128 em diante | Números (classe da peça, contador de inspeções) |

A página **Mapa Modbus da célula** (`/celula.html`, pelo link do painel ou pelo indicador do topo) mostra tudo isso para o processo escolhido, com os valores ao vivo, e diz para cada sinal da célula **em qual bit do robô** o CLP deve repassar.

![Mapa Modbus da célula: comandos, sensores, números, o que repassar ao robô e as últimas requisições](guia/celula-modbus.png)

No print, o simulador rodava num PC de teste, com outros IPs. No HUB aparecem 192.168.100.26 e 192.168.100.27.

Nessa página você pode **trocar o endereço e o nome** de cada sinal (fica salvo por processo), **baixar o mapa em CSV** para montar a lista de variáveis do CLP e **restaurar o padrão**.

Mapa padrão da célula em cada processo. Coil = comando do CLP (FC 01 lê, FC 05 e 15 escrevem); entrada discreta = sensor ou estado (FC 02); registrador de entrada = número (FC 04):

| Processo | Coils (CLP comanda) | Entradas discretas (CLP lê) | Registradores de entrada |
|---|---|---|---|
| 1 · Pick & Place | 0 Liga_Esteira_Saida | 0 Sensor_Alimentador · 1 Esteira_Saida_Ligada | 0 Pecas_Produzidas |
| 2 · Paletização | 0 Liga_Esteira_Entrada · 1 Trocar_Pallet (pulso) | 0 Caixa_na_Posicao · 1 Pallet_Presente · 2 Esteira_Entrada_Ligada | 0 Pecas_Produzidas |
| 3 · Alimentação de máquina | 0 Liga_Esteira_Entrada · 1 Liga_Esteira_Saida · 2 Abrir_Porta · 3 Fechar_Morsa · 4 Iniciar_Ciclo (pulso) · 5 Reset_Maquina (pulso) | 0 Peca_Bruta · 1 Porta_Aberta · 2 Porta_Fechada · 3 Morsa_Fechada · 4 Maquina_em_Ciclo · 5 Ciclo_Concluido · 6 Alarme_Maquina · 7 Esteira_Entrada_Ligada · 8 Esteira_Saida_Ligada | 0 Pecas_Produzidas |
| 4 · Seleção com Sistema de Visão | 0 Liga_Esteira_Entrada · 1 Liga_Esteira_Linha_A · 2 Liga_Esteira_Linha_B · 3 Trigger_Visao (pulso) | 0 Peca_na_Inspecao · 1 Inspecao_Concluida · 2 Resultado_OK · 3 Resultado_NG · 4 Esteira_Entrada_Ligada · 5 Esteira_Linha_A_Ligada · 6 Esteira_Linha_B_Ligada | 0 Classe_Peca (0 sem peça, 1 A, 2 B, 3 refugo) · 1 Contador_Inspecoes · 2 Pecas_Produzidas |
| 5 · Aplicação de cola | 0 Liga_Esteira_Entrada · 1 Liga_Esteira_Saida · 2 Peca_Pronta (pulso) | 0 Peca_no_Gabarito · 1 Ultima_Peca_OK · 2 Esteira_Entrada_Ligada · 3 Esteira_Saida_Ligada | 0 Pecas_Produzidas |

Observações:

- A **solução de exemplo** de cada processo se converte sozinha para esse modo: as saídas da célula viram bits para o CLP e a esteira sai do programa do robô.
- No processo 5, a **válvula de cola** continua na saída do robô, porque acompanha o movimento.
- Endereço fora do mapa responde com exceção Modbus (código 2), como num equipamento real. Com a célula em "Fiação no robô", o servidor da célula responde com a exceção 4.
- O **Ajuste rápido** nesse modo liga o CLP virtual falando Modbus com o robô e com a célula, pelos dois servidores, para você ver o conjunto funcionando antes de programar o seu CLP.

## 10. CLP virtual (para testar sem CLP)

O botão **CLP virtual**, no topo, abre uma página com um scanner EtherNet/IP e um mestre Modbus de teste.

![CLP virtual: scanner EtherNet/IP, bits para o robô e mestre Modbus](guia/clp-virtual.png)

| Área | Para que serve |
|---|---|
| Scanner EtherNet/IP | Conecta no robô como um CLP e mostra o Assembly 100 decodificado |
| Saída do CLP → robô | Botões para ligar cada `input_bit_reg`, saídas digitais e registradores |
| Lógica automática (demo) | Faz o papel do CLP: envia Iniciar e mantém o Libera ciclo |
| Marcha da linha | Sem a marcha, o CLP virtual não dá partida. O Stop e a Pausa do pendant desligam a marcha |
| Mestre Modbus TCP | Requisições avulsas com atalhos (estado, ângulos, TCP, escrever no 128) |

## 11. Segurança

| Recurso | Onde | O que acontece |
|---|---|---|
| Parada de emergência | Botão **STOP** do pendant, ou "Emergência externa" no painel 3D | O robô para e perde potência. Solte o botão, abra a tela Inicializar, clique em **Redefinir** e ligue de novo |
| Parada protetiva | Colisão ou erro do processo ("Simular colisão") | O programa para. Na tela Inicializar, clique em **Habilitar robô (liberar parada protetiva)** |
| Salvaguarda | "Scanner de segurança (salvaguarda)" no painel 3D | Alguém entrou no campo do scanner: o robô pausa, o campo fica vermelho no piso e ele retoma quando o campo é liberado |
| Modo reduzido | "Modo reduzido" no painel 3D | Limites de velocidade menores |
| Limites | *Instalação > Segurança* | Velocidade da ferramenta e das juntas; o programa é reduzido para respeitar |

## 12. Realidade virtual no celular

O aluno põe o celular num óculos tipo VR Box ou Cardboard e passa a estar dentro do laboratório ou da fábrica, ao lado do robô. É a mesma célula da tela do computador, se mexendo ao vivo. **O celular só observa:** nada do que se faz de óculos comanda o robô, o programa ou a célula. Pendant, CLP e ⚡ Ajuste rápido continuam na tela do computador.

**Precisa de:** celular com giroscópio (Android com Chrome ou iPhone com Safari), óculos tipo VR Box ou Cardboard, celular e computador **no mesmo Wi-Fi** (não precisa de internet) e, se quiser, um controle Bluetooth.

### Como entrar

1. Na vista 3D, clique no botão roxo **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha como a pessoa vai comandar: **Pelo olhar, sem controle** (padrão) ou **Pelo controle Bluetooth**. A escolha vai dentro do QR Code.
3. No celular, aponte a câmera para o QR Code e toque no endereço.
4. O celular avisa que "a conexão não é particular". É esperado: o giroscópio só funciona em página segura (https), e o simulador usa um certificado feito por ele mesmo, na porta **8010**. Android: **Avançado** e **Continuar**. iPhone: **Mostrar detalhes** e **visitar este site**. O aviso aparece uma vez por celular.
5. Na tela de preparo, espere as luzes *Ligado ao simulador* e *Célula 3D carregada* ficarem verdes e toque em **Entrar com o óculos** (no iPhone, permita *Movimento e orientação*).
6. Deite o celular e encaixe no óculos.

![Janela Realidade virtual, com o QR Code e a escolha do comando](guia/vr-janela.jpg)

![Tela de preparo no celular](guia/vr-preparo.jpg)

Sem óculos: o botão **Ver sem óculos** mostra a cena em tela cheia. No computador, **Abrir a prévia neste computador** (na janela do QR Code) abre a mesma página: arraste para olhar, setas para andar.

### Comandar pelo olhar ou pelo controle

**Pelo olhar:** olhe para os seus pés. Aparece um menu com seis botões e um anel branco, que é a mira. Fique 1 segundo olhando um botão para escolher. Levante a cabeça e o menu some.

| Botão | O que faz |
|---|---|
| Próximo ponto | Vai ao próximo ponto de observação |
| Painel | Mostra ou oculta o painel de informações (começa oculto), à sua esquerda |
| Andar / Parar | Anda para onde olha, a 1,2 m/s |
| Recentrar | Vira o corpo de volta para a célula |
| Etiquetas | Mostra ou oculta os nomes presos à cena |
| Alcance | Mostra ou oculta a esfera de 850 mm do alcance do robô |

![Menu do olhar, com seis botões](guia/vr-menu.jpg)

**Pelo controle Bluetooth:** joystick para frente e para trás anda (1,4 m/s; com o gatilho, corre); para os lados, gira em saltos de 30°. Botão **A** próximo ponto, **B** painel, **C** alcance, **D** recentrar. Ainda não foi testado com um controle de verdade; na tela de preparo, em *Ajustes do óculos e do controle*, aparece o que o controle está mandando. Se ele não der sinal em 25 s, a cena avisa para voltar e escolher "Pelo olhar".

### Pontos de observação, painel e alcance

Cada processo tem **7 pontos**, como uma visita técnica: visão geral, painel do operador, ao lado do robô, a máquina de entrada, a de saída, do alto e **carona na garra** (acompanha a ponta da ferramenta). Quando o professor troca o processo na tela do computador, o óculos troca junto e a pessoa volta ao ponto 1.

![Seis vistas dos pontos de observação do processo Paletização](guia/vr-pontos.jpg)

O **painel de informações** mostra controle local ou remoto, estado de segurança, programa em ciclo, processo, ciclos, posição do TCP, garra, velocidade, missão e avisos. O **alcance** é a esfera azul de 850 mm em volta da base, o alcance nominal do UR5e.

![Painel de informações dentro do óculos](guia/vr-painel.jpg)

![Esfera azul do alcance do UR5e](guia/vr-alcance.jpg)

### Campo do scanner de segurança: o robô não para pelo óculos

Andar para dentro do campo do scanner de segurança (o meio círculo no piso) com o robô em ciclo mostra o aviso "Aqui o scanner pararia o robô real". É só um aviso: o robô não para, porque o celular não comanda nada. Para ver a salvaguarda de verdade, marque *Scanner de segurança (salvaguarda)* na tela do computador.

### Espelho na tela do computador

Quando alguém entra na realidade virtual, aparece na vista 3D o botão **Ver o que o óculos vê**. A tela do computador passa a mostrar, ao vivo, o que a pessoa de óculos vê: bom para projetar para a turma. A faixa *Espelho do óculos* diz o ponto, o comando e se a pessoa está andando, com o menu aberto ou com o alcance visível. Com dois ou mais óculos, a faixa deixa escolher qual mostrar. **Sair do espelho** (ou qualquer botão de vista) devolve a câmera.

![Tela do computador mostrando o que o óculos vê](guia/vr-espelho.jpg)

### Se o celular não abrir o endereço

- Confira se o celular está no mesmo Wi-Fi do computador. A rede da escola pode isolar os aparelhos entre si; nesse caso, use um roteador próprio.
- No HUB, clique de novo em **Configurar a rede** (aba Rede virtual): ela libera a porta 8010 no firewall do Windows. Fora do HUB, rode `liberar-firewall-vr.bat` como administrador.
- Se a janela do QR Code mostrar mais de um endereço, escolha outro. O da placa SIM-HUB (192.168.100.x) não serve para o celular.

O guia completo da realidade virtual, com os pontos de cada processo e as medidas, abre em `/guia-vr.html` na tela do simulador.

## 13. O que é simulado e o que não é

| É simulado | Não é simulado |
|---|---|
| Cinemática oficial do UR5e (alcance 850 mm, carga 5 kg, juntas ±360°, 180 °/s) | Interfaces de script e dados: portas 30001, 30002, 30004 (RTDE) e 29999 (Dashboard) |
| Modos do robô e de segurança, inicialização, freios, emergência, protetiva, salvaguarda por scanner a laser | PROFINET |
| MoverJ e MoverL com rampas, redução automática de velocidade | MoverP e raio de mesclagem (blend) |
| E/S digitais, analógicas, configuráveis e da ferramenta, com ações | URScript completo: o Script aceita uma chamada ou atribuição por linha |
| Servidor e cliente Modbus TCP, adapter EtherNet/IP classe 1 com diagnóstico | Mensagem explícita nos Assemblies: recusada, como no UR real (há uma opção didática para liberar) |
| Correntes e temperaturas das juntas calculadas pela carga | Sensor de força da ferramenta |

O braço 3D usa as malhas do pacote `ur_description`, publicado pela Universal Robots com licença BSD-3 (o texto está em `public/modelos/ur5e/`).

O EtherNet/IP foi testado por fora, com soquetes reais, mas ainda não com um CLP físico, o CODESYS ou o Studio 5000 de verdade.

## 14. Usar fora do HUB

1. Copie a pasta `ur5e-sim` para o PC.
2. Dê dois cliques em **INSTALAR.bat**: confere o Node.js, baixa as dependências (precisa de internet) e cria o atalho.
3. Dê dois cliques em **INICIAR_SIMULADOR.bat**. O navegador abre em `http://localhost:3010`. Deixe a janela preta aberta.

Fora do HUB o robô responde em todas as placas de rede do PC. Para prender num IP: `node server.js --ip 192.168.1.50`. Outras opções: `--http 3010`, `--modbus 502`, `--modbus-celula 503`, `--ip-celula 192.168.1.51` (IP próprio para a célula), `--sem-eip`, `--vr 8010` (porta da realidade virtual), `--sem-vr`. Fora do HUB, o Modbus da célula fica na porta 503 do mesmo IP do robô (sem permissão para a 503, vai para a 5030).

## 15. Problemas comuns

| O que acontece | O que fazer |
|---|---|
| O programa não executa | O robô precisa estar em **Normal**: LIGAR e INICIAR. Em Controle Remoto o botão Executar não vale: quem inicia é o CLP |
| O CLP manda Iniciar e nada acontece | Confira: robô em **Remoto**, ação "Iniciar programa" no `input_bit_reg[0]`, robô em modo 7 e segurança Normal. O Iniciar é por pulso (borda de subida) |
| O CODESYS não conecta por EtherNet/IP | Desconecte o CLP virtual; confira o IP 192.168.100.26, o adapter habilitado no pendant e a rede virtual criada |
| "Modbus TCP :5020" no topo | A porta 502 não estava livre ou a rede virtual não foi criada. Use a porta que aparece no topo ou clique em *Configurar a rede* no HUB |
| "Célula Modbus :503" no topo, e não o IP 192.168.100.27 | A rede virtual ainda não tem o IP da célula. No HUB, clique em *Configurar a rede*, pare e inicie o simulador |
| O CLP conecta no Modbus da célula, mas toda leitura dá erro (exceção 4) | A célula está em **Fiação no robô**. No painel Célula, escolha **CLP, pelo Modbus da célula** |
| O CLP não conecta no Modbus da célula | Confira o IP e a porta no topo da tela ("Célula Modbus") e se a rede virtual tem o IP 192.168.100.27 |
| As esteiras não ligam mais pelo programa do robô | A célula está no modo CLP. Volte para **Fiação no robô (DI/DO)** no painel Célula, ou comande pelo CLP |
| O robô para sozinho com parada protetiva | Leia o motivo na aba **Registro**: colisão com a máquina, bico encostado na peça ou limite de segurança |
| O programa volta a rodar depois do Stop | O CLP (ou o CLP virtual em marcha) está reenviando o Iniciar. Desligue a marcha |
| O celular não abre a realidade virtual | Mesmo Wi-Fi, porta 8010 liberada (*Configurar a rede* no HUB) e outro endereço na janela do QR Code. Veja a seção 12 |
| O braço aparece simplificado, sem detalhes | As malhas 3D não carregaram. Recarregue com Ctrl + F5 |
| A vista 3D fica lenta | No painel *Vista 3D*, desmarque **Qualidade alta** e **Mostrar o ambiente em volta**. Para programar, use o botão **Pendant** e volte ao 3D para testar |
