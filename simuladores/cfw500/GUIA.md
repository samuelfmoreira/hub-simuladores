# CFW500 em rede EtherNet/IP: IHM Modbus + CODESYS

Tutorial completo · Samuel Felipe Moreira

A IHM do simulador conversa com o CLP por **Modbus TCP**; o CLP conversa com o CFW500 por **EtherNet/IP**. Ao final, a IHM liga, desliga, inverte e reseta o inversor, envia o set point em REAL e mostra velocidade (REAL), corrente e estados. Os prints são do projeto funcionando.

## Arquitetura

A IHM nunca fala direto com o inversor. Tudo passa pelo CLP, que traduz Modbus em EtherNet/IP e vice-versa.

![Arquitetura: IHM → CLP → CFW500](guia/arquitetura.webp)

No print, a rede aparece como *CFW500-Rede*, o nome antigo. No HUB, a placa de rede virtual se chama **SIM-HUB**, com os mesmos endereços.

## Consulta rápida: palavras de controle e de estado

Para ter à mão durante a aula. Os valores das tabelas foram medidos no simulador, com o inversor configurado para obedecer à rede (seção 1.3).

### Control Word, P0684: o CLP manda

Cada bit é uma "chave" de comando. O CLP escreve a palavra inteira de uma vez.

| Bit | Valor | Comando | 1 = | 0 = | Precisa de |
| --- | --- | --- | --- | --- | --- |
| 0 | 1 | Gira/Para | gira (acelera pela rampa) | para (desacelera pela rampa) | P0227 = 4 |
| 1 | 2 | Habilita geral | habilitado | desabilita: o motor para **por inércia** | sempre 1 |
| 2 | 4 | Sentido de giro | **horário** | anti-horário | P0226 = 9 |
| 3 | 8 | JOG | JOG ativo | — | P0228 = 5 |
| 4 | 16 | Local/Remoto | remoto | local | P0220 = 9 ou 10 (com P0220 = 1 o inversor já fica sempre em remoto) |
| 5 | 32 | 2ª rampa | usa a 2ª rampa | 1ª rampa | P0105 = 5 |
| 6 | 64 | Parada rápida | para pela rampa rápida | — | — |
| 7 | 128 | Reset de falha | a **subida 0 → 1** reseta | — | — |
| 8 a 15 | — | reservados | deixe em 0 | | |

**Valores prontos** (some os "Valor" dos bits ligados):

| Situação | Bits ligados | Decimal | Hexa |
| --- | --- | --- | --- |
| Desabilitado | nenhum | 0 | 16#0000 |
| **Parado, habilitado, remoto, horário** | 1, 2, 4 | **22** | 16#0016 |
| **Girando horário** | 0, 1, 2, 4 | **23** | 16#0017 |
| **Girando anti-horário** | 0, 1, 4 | **19** | 16#0013 |
| Parado, anti-horário | 1, 4 | 18 | 16#0012 |
| Reset de falha (por um instante, depois volta a 22) | 1, 2, 4, 7 | 150 | 16#0096 |

### Status Word, P0680: o inversor responde

| Bit | Valor | Quando fica em 1 |
| --- | --- | --- |
| 0 | 1 | reservado |
| 1 | 2 | o inversor recebeu o comando de **girar** |
| 2 e 3 | 4, 8 | reservados |
| 4 | 16 | parada rápida em andamento |
| 5 | 32 | usando a 2ª rampa |
| 6 | 64 | em modo de configuração |
| 7 | 128 | **alarme** ativo (ex.: A0149, erro de comunicação) |
| 8 | 256 | **motor em operação** (girando) |
| 9 | 512 | **habilitado** e sem falha |
| 10 | 1024 | sentido **horário** |
| 11 | 2048 | JOG ativo |
| 12 | 4096 | em **remoto** |
| 13 | 8192 | subtensão no barramento |
| 14 | 16384 | reservado |
| 15 | 32768 | **em falha** |

**O que se lê em cada situação** (medido no simulador):

| Situação | Status Word | Hexa | Bits |
| --- | --- | --- | --- |
| Desabilitado (CW = 0) | 4096 | 16#1000 | 12 |
| Parado, pronto, horário (CW = 22) | **5632** | 16#1600 | 9, 10, 12 |
| Girando horário (CW = 23) | **5890** | 16#1702 | 1, 8, 9, 10, 12 |
| Girando anti-horário (CW = 19) | **4866** | 16#1302 | 1, 8, 9, 12 |
| Em falha | **37890** | 16#9402 | 1, 10, 12, **15** |

Cuidado: com o bit 15 ligado, a Status Word passa de 32767. Lida como **INT**, a falha aparece como número **negativo** (37890 vira −27646). Por isso a GVL usa **WORD**, e no Ladder se olha o bit (`GVL_CFW.SW.15`), e não o número.

### Velocidade: P0685 (o CLP manda) e P0681 (o inversor responde)

As duas usam a **escala de 13 bits**: **8192 = frequência nominal do motor (P0403 = 60 Hz) = 1800 rpm** para o motor de 4 polos do simulador.

| rpm | Valor na palavra |
| --- | --- |
| 0 | 0 |
| 450 | 2048 |
| **900** | **4096** |
| 1350 | 6144 |
| **1800** | **8192** |

- **rpm → palavra:** valor = rpm × 8192 ÷ 1800
- **palavra → rpm:** rpm = valor × 1800 ÷ 8192
- No P0681, o sentido anti-horário volta **negativo** (−4096 = −900 rpm). Por isso se converte com `WORD_TO_INT` antes da conta.

### Outras grandezas

| Grandeza | Parâmetro | Escala | Exemplo |
| --- | --- | --- | --- |
| Corrente do motor | P0003 | décimos de ampère (fator 0,1) | 26 = 2,6 A |
| Estado da rede EtherNet/IP | P0801 | 2 Wait Comm · 4 Data Active · 5 Error | 4 = trocando dados |

### Ordem das palavras na conexão EtherNet/IP

| Sentido | Palavra 1 | Palavra 2 | Palavra 3 (extra) |
| --- | --- | --- | --- |
| Inversor → CLP (entrada) | P0680 Status Word | P0681 velocidade | o que estiver no P0820 (ex.: 3 = corrente P0003) |
| CLP → inversor (saída) | P0684 Control Word | P0685 referência | o que estiver no P0835 |

## Mapa de dados

Cada sinal da IHM, onde ele mora no Modbus, a variável no CLP e o parâmetro do inversor. Cada área Modbus conta a partir de 0, separadamente.

| Sinal | IHM (tag) | Modbus | Variável no CLP | CFW500 |
| --- | --- | --- | --- | --- |
| Ligar/desligar | CMD_LIGA | Coil 0 | CMD_LIGA (%IX26.0) | P0684 bit 0 |
| Inverter sentido | CMD_REVERSO | Coil 1 | CMD_REVERSO (%IX26.1) | P0684 bit 2 (invertido) |
| Reset de falha | CMD_RESET | Coil 2 (pulso 500 ms) | CMD_RESET (%IX26.2) | P0684 bit 7 |
| Set point (rpm) | SP_VELOCIDADE | HR 0 + HR 1 (REAL) | aHR[0], aHR[1] | P0685 (13 bits) |
| Motor operando | ST_OPERANDO | Discrete Input 0 | ST_OPERANDO (%QX24.0) | P0680 bit 8 |
| Sentido anti-horário | ST_REVERSO | Discrete Input 1 | ST_REVERSO (%QX24.1) | NOT P0680 bit 10 |
| Inversor em falha | ST_FALHA | Discrete Input 2 | ST_FALHA (%QX24.2) | P0680 bit 15 |
| Velocidade atual (rpm) | VEL_ATUAL | IR 0 + IR 1 (REAL) | aIR[0], aIR[1] | P0681 (13 bits) |
| Corrente (×0,1 A) | CORRENTE | IR 2 | aIR[2] | P0003 (3ª palavra de entrada) |

Os endereços %IX/%QX são os do projeto dos prints; no seu podem ser outros.

## Lista de parâmetros da comunicação

Todos os parâmetros que entram na comunicação EtherNet/IP do CFW500, num lugar só, para consulta. As Partes seguintes mostram **como** configurar cada um (pelo assistente, pela HMI ou pela aba Parâmetros). Os marcados com "motor parado" só mudam com o motor parado (a HMI mostra CONF).

#### Acesso e estado

| Parâmetro | Nome | Fábrica | Para a rede | O que faz |
| --- | --- | --- | --- | --- |
| P0000 / P0200 | Acesso / senha | 0 | 0 | de fábrica o CFW500 não pede senha |
| P0800 | Eth: identificação do módulo | 2 | — | só leitura: 2 = módulo EtherNet/IP (CFW500-CETH-IP) |
| P0801 | Eth: estado da comunicação | 0 | — | só leitura: 2 Wait Comm (esperando o CLP) · **4 Data Active** (trocando dados) · 5 Error |

#### Quem manda no inversor (grupo I/O, motor parado)

| Parâmetro | Nome | Fábrica | Para a rede | O que faz |
| --- | --- | --- | --- | --- |
| P0220 | Seleção LOC/REM | 2 (tecla HMI, LOC) | **1** (sempre remoto) | quem decide entre local e remoto |
| P0222 | Seleção da referência REM | 1 (AI1) | **11** (CO/DN/PB/Eth) | de onde vem a velocidade em remoto |
| P0226 | Seleção do giro REM | 4 (DIx) | **9** (CO/DN/PB/Eth) | quem escolhe o sentido em remoto |
| P0227 | Seleção gira/para REM | 1 (DIx) | **4** (CO/DN/PB/Eth) | quem manda girar e parar em remoto |
| P0228 | Seleção do JOG REM | 2 (DIx) | **5** (CO/DN/PB/Eth) | quem comanda o JOG em remoto |
| P0105 | Seleção 1ª/2ª rampa | 2 (DIx) | **5** (CO/DN/DP) | quem escolhe a rampa |

#### Endereço IP (grupo NET, motor parado)

| Parâmetro | Nome | Fábrica | Para a rede do HUB | O que faz |
| --- | --- | --- | --- | --- |
| P0803 | Eth: taxa de comunicação | 0 (Auto) | 0 | velocidade da porta Ethernet |
| P0810 | Eth: config. do endereço IP | 1 (DHCP) | **0** (Parâmetros) | de onde vem o IP: 0 parâmetros · 1 DHCP · 2 DCP |
| P0811…P0814 | Eth: endereço IP | 192.168.0.14 | **192.168.100.20** | um número em cada parâmetro |
| P0815 | Eth: sub-rede (CIDR) | 24 | 24 | 24 = 255.255.255.0 |
| P0816…P0819 | Eth: gateway | 0.0.0.0 | 0.0.0.0 | só se o CLP estiver em outra rede |

#### Palavras de troca

As **2 primeiras palavras** de cada sentido são **fixas**: entradas = **P0680** (Status Word) e **P0681** (velocidade em 13 bits); saídas = **P0684** (Control Word) e **P0685** (referência em 13 bits). As extras são escolhidas por parâmetro: cada uma diz **qual parâmetro** vai naquela palavra (0 = sem palavra; a lista para no primeiro 0).

| Parâmetro | Nome | Fábrica | Para o guia | O que faz |
| --- | --- | --- | --- | --- |
| P0820 | Eth: leitura #3 | 0 | **3** (corrente, P0003) | o que vai na 3ª palavra de entrada (seção 3.4) |
| P0821…P0831 | Eth: leitura #4 a #14 | 0 | 0 | entradas 4 a 14 |
| P0835 | Eth: escrita #3 | 0 | 0 (no Extra 1: **100**, rampa de aceleração) | onde o CLP escreve a 3ª palavra de saída |
| P0836…P0846 | Eth: escrita #4 a #14 | 0 | 0 (no Extra 1: P0836 = **101**, desaceleração) | saídas 4 a 14 |

Cada palavra extra soma **2 bytes** na conexão do CLP: com P0820 = 3, a entrada passa de 4 para **6 bytes**.

#### Segurança, aplicar e fábrica

| Parâmetro | Nome | Fábrica | Para a rede | O que faz |
| --- | --- | --- | --- | --- |
| P0313 | Ação para erro de comunicação | 1 (para por rampa) | 1 | o que fazer se a rede cair: 0 inativo · 1 para por rampa · 2 desabilita geral · 3 vai para LOC · 5 causa falha |
| P0849 | Eth: atualiza configuração | 0 | **1** | **aplica** o IP e as palavras de troca; volta sozinho para 0 |
| P0204 | Carrega/salva parâmetros | 0 | — | **5** = volta ao padrão WEG de 60 Hz (motor parado) |
| P0806 | Eth: timeout Modbus TCP | 0 | 0 | só para o Modbus TCP do inversor (não usado na EtherNet/IP) |

## Parte 1: No HUB e no simulador

### 1.1 Rede e IP

- No HUB, a aba **Rede virtual** deve mostrar **Rede pronta**. Ela cria 192.168.100.10 para o CODESYS e 192.168.100.20 para o CFW500.
- Em **Dispositivos**, escolha o **Inversor WEG CFW500** e clique em **Iniciar** antes de iniciar o CODESYS Control Win.
- No simulador, aba **Rede EtherNet/IP**, quadro **Endereço IP e configurações da rede EtherNet/IP**: deve dizer "Respondendo em 192.168.100.20".

Fora do HUB, os mesmos passos são feitos pelos arquivos **2-criar-rede-virtual.bat** e **3-iniciar-simulador.bat**, na pasta do simulador.

### 1.2 Endereço IP do inversor

Antes de o CLP conversar com o inversor, o inversor precisa de um **endereço IP**. No CFW500, ele é configurado por parâmetros, no grupo **NET**.

**Como sai de fábrica:**

| Parâmetro | O que é | Fábrica | Para a rede do HUB |
| --- | --- | --- | --- |
| P0810 | de onde vem o IP: 0 = parâmetros · 1 = DHCP · 2 = DCP | **1 (DHCP)** | **0 (parâmetros)** |
| P0811 | IP, 1º número | 192 | 192 (já está certo) |
| P0812 | IP, 2º número | 168 | 168 (já está certo) |
| P0813 | IP, 3º número | **0** | **100** |
| P0814 | IP, 4º número | **14** | **20** |
| P0815 | máscara, em CIDR (24 = 255.255.255.0) | 24 | 24 (já está certo) |
| P0816…P0819 | gateway | 0.0.0.0 | 0.0.0.0 (o CLP está na mesma rede) |
| P0849 | aplica a configuração Ethernet | 0 | **1** (volta sozinho para 0) |

**Por que mudar o P0810:** com **DHCP**, o inversor pede um IP a um servidor DHCP da rede. Numa máquina industrial normalmente não há esse servidor, e o CLP precisa saber o IP do inversor de antemão. Por isso se usa **IP fixo pelos parâmetros**.

**No simulador:** dentro do HUB, mesmo em DHCP, o inversor responde no IP que o HUB reservou para ele (192.168.100.20), para facilitar. O quadro **Endereço IP e configurações da rede EtherNet/IP**, na aba **Rede EtherNet/IP**, mostra **"origem: inicialização"**. Mas treine o caminho real: depois da configuração, ele passa a mostrar **"origem: parâmetros"**.

**Regras do IP:** ele precisa estar na **mesma rede** do CLP (192.168.100.x, máscara 24) e ser **único**. O 192.168.100.10 é do CODESYS: nunca use o mesmo nos dois. No simulador, o IP também precisa existir no computador, e a rede virtual do HUB já cria o 192.168.100.20. Se você programar um IP que não existe, o simulador avisa e continua no IP de inicialização.

Motor parado: parâmetros de configuração não mudam com o motor girando.

#### Caminho A: pelo assistente de comunicação

O assistente faz o mesmo que você faria na HMI, **na mesma ordem e explicando cada parâmetro**. Ele configura o IP (esta seção) e o resto da comunicação (seção 1.3) numa sequência só.

1. Clique em **Comunicação com o CLP**, no topo da tela do simulador (o mesmo botão aparece na aba Rede EtherNet/IP e na aba CLP virtual).
2. O assistente mostra **5 etapas**: Endereço IP → Quem manda no inversor → O que vai nas palavras de troca → Segurança se a comunicação cair → Aplicar.
3. Em cada etapa você vê **para que ela serve**, uma tabela com cada parâmetro (**o que faz**, valor **atual** e valor **novo**) e **como seria na HMI**.
4. Clique em **Gravar esta etapa**. Os parâmetros são gravados um por um: cada linha fica com **✓ gravado** (ou **✓ já estava assim**, quando o valor de fábrica já é o certo), e o **display da HMI do inversor mostra o parâmetro** que acabou de ser gravado. Depois, **Próxima etapa**.
5. No fim, o assistente mostra **o que configurar no CLP**: IP, arquivo EDS, conexão e tamanhos.

**Navegue à vontade:** clique em qualquer etapa na **trilha do topo** do assistente para ir direto a ela (as gravadas aparecem com ✓), use **Pular ›** para seguir sem gravar a etapa (por exemplo, só para ler a explicação) ou as **setas ← →** do teclado.

Quer só testar o CODESYS? **Fazer tudo** grava a etapa atual e as seguintes, uma depois da outra, com a mesma explicação na tela.

Se o motor estiver girando, o assistente avisa e não grava: parâmetros de configuração só mudam com o motor parado.

#### Caminho B: pela HMI do inversor

**Resumo das teclas** (explicação completa na seção 1.3, Caminho B): **ENTER** entra no grupo, entra no parâmetro e grava; **BACK** volta sem gravar; nos grupos, **▼** vai para o próximo; na lista, **▲** vai para o próximo parâmetro e **▼** volta; na edição, **▲ ▼** mudam o valor (segure para andar rápido). Comece na monitoração:

1. **ENTER** → aparece **PARAM**. Aperte **▼ 6 vezes** até **NET** e **ENTER**. A lista começa no **P0308**.
2. Segure **▲** (são 28 toques) até **P0810** → **ENTER** (mostra **1**) → **▼ 1 vez** (**0**) → **ENTER**.
3. **▲ 1 vez** → **P0811**: confira que vale **192**. **▲ 1 vez** → **P0812**: confira **168**. Não precisa mudar.
4. **▲ 1 vez** → **P0813** → **ENTER** → segure **▲** até **100** → **ENTER**.
5. **▲ 1 vez** → **P0814** → **ENTER** → **▲ 6 vezes** (de 14 para **20**) → **ENTER**.
6. **▲ 1 vez** → **P0815**: confira que vale **24**.
7. **BACK** e **ENTER** de novo: a lista volta ao começo. **▼ 1 vez** → **P0849** → **ENTER** → **▲** (**1**) → **ENTER**. A interface reinicia com o IP novo.

Se for seguir para a seção 1.3 pela HMI, dá para continuar daqui mesmo, no grupo NET.

#### Caminho C: pela aba Parâmetros

Busque cada número e grave: **P0810 = 0**, **P0813 = 100**, **P0814 = 20** e, por último, **P0849 = 1**. Confira de passagem P0811 = 192, P0812 = 168 e P0815 = 24.

#### Como saber que deu certo

- Aba **Rede EtherNet/IP**, quadro **Endereço IP e configurações da rede EtherNet/IP**: **"Respondendo em 192.168.100.20 · origem: parâmetros"**. O mesmo quadro mostra, numa tabela, tudo o que está nos parâmetros de rede (IP, máscara, gateway, palavras de troca, tamanho da conexão, se o comando vem da rede, a ação se a comunicação cair e o P0801), e avisa quando algo foi gravado mas ainda não aplicado com P0849 = 1.
- No CODESYS, o IP que você coloca no CFW500 (seção 3.1) é esse mesmo: **192.168.100.20**.

O **Restaurar padrão de fábrica** volta o P0810 para **1 (DHCP)** e o IP para 192.168.0.14.

### 1.3 Configurar o inversor para obedecer à rede

O simulador sai **de fábrica**, como um inversor novo: comandado pela própria HMI e pelas entradas digitais. Para o CLP comandar pela EtherNet/IP, **9 parâmetros** precisam mudar. Você escolhe o caminho; o resultado é o mesmo.

| Parâmetro | Valor | O que faz | Grupo na HMI |
| --- | --- | --- | --- |
| P0105 | 5 | quem escolhe entre a 1ª e a 2ª rampa: a rede | I/O |
| P0220 | 1 | situação LOC/REM: **sempre remoto** | I/O |
| P0222 | 11 | de onde vem a velocidade em remoto: **da rede** (CO/DN/PB/Eth) | I/O |
| P0226 | 9 | quem escolhe o sentido de giro em remoto: a rede | I/O |
| P0227 | 4 | quem manda girar e parar em remoto: a rede | I/O |
| P0228 | 5 | quem comanda o JOG em remoto: a rede | I/O |
| P0313 | 1 | se a comunicação cair: **para por rampa** (já vem 1 de fábrica: só confira) | NET |
| P0820 | 3 | 3ª palavra de entrada = **P0003** (corrente do motor): veja a seção 3.4 | NET |
| P0849 | 1 | **aplica** a configuração Ethernet (volta sozinho para 0) | NET |

Antes de qualquer caminho: **motor parado**. Parâmetros de configuração não mudam com o motor girando (a HMI mostra **CONF**).

#### Caminho A: pelo assistente de comunicação

É o mesmo assistente da seção 1.2: as etapas **2 a 5** (Quem manda no inversor, O que vai nas palavras de troca, Segurança se a comunicação cair e Aplicar) gravam exatamente os parâmetros da tabela acima, explicando cada um. Se você já fez o IP pelo assistente, é só seguir com **Próxima etapa**.

#### Caminho B: pela HMI do inversor, como na vida real

**As teclas que você vai usar:** **ENTER/MENU**, **BACK/ESC**, **▲** e **▼**. A HMI tem quatro níveis:

| Nível | O que aparece | Como chegar |
| --- | --- | --- |
| Monitoração | a velocidade do motor | é a tela normal |
| Grupos | PARAM, READ, MODIF, BASIC, MOTOR, I/O, NET… | ENTER na monitoração |
| Lista de parâmetros | o número do parâmetro (ex.: P0220) | ENTER num grupo |
| Edição | o valor, piscando | ENTER num parâmetro |

**As setas funcionam assim:**

- nos **grupos**, **▼** vai para o próximo grupo e **▲** volta;
- na **lista**, **▲** vai para o próximo parâmetro e **▼** volta. A lista "dá a volta": **▼** no primeiro parâmetro vai para o último;
- segure a seta para andar rápido.

**Para gravar qualquer parâmetro (sempre igual):** com o número na tela, **ENTER** (o valor pisca) → **▲ ▼** até o valor certo → **ENTER** (grava e volta para a lista). **BACK** cancela sem gravar.

**Passo 1: grupo I/O**

1. Na monitoração, aperte **ENTER**: aparece **PARAM**.
2. Aperte **▼ 5 vezes**: PARAM → READ → MODIF → BASIC → MOTOR → **I/O**. Aperte **ENTER**. A lista começa no **P0012**.
3. **▲ 11 vezes** → **P0105** → grave **5**.
4. **▲ 1 vez** → **P0220** → grave **1**.
5. **▲ 2 vezes** → **P0222** → grave **11**.
6. **▲ 4 vezes** → **P0226** → grave **9**.
7. **▲ 1 vez** → **P0227** → grave **4**.
8. **▲ 1 vez** → **P0228** → grave **5**.

**Passo 2: grupo NET**

9. Aperte **BACK**: volta aos grupos, mostrando **I/O**. Aperte **▼ 1 vez** → **NET** → **ENTER**. A lista começa no **P0308**.
10. **▲ 4 vezes** → **P0313**. Ele já vem com **1** de fábrica: aperte **ENTER** só para conferir o valor e **BACK** para sair sem mudar.
11. Segure **▲** (são 34 toques) → **P0820** → grave **3**.
12. Aperte **BACK** e **ENTER** de novo: a lista volta ao começo (P0308). Aperte **▼ 1 vez**: vai direto para o último, **P0849** → grave **1**. A configuração Ethernet é aplicada e o P0849 volta sozinho para 0.

**Passo 3: conferir o que você fez**

13. Aperte **BACK**. Nos grupos, aperte **▲ 4 vezes** (NET → I/O → MOTOR → BASIC → **MODIF**) e **ENTER**. O grupo **MODIF** mostra **só os parâmetros diferentes do padrão de fábrica**: devem aparecer **7**, que são P0105, P0220, P0222, P0226, P0227, P0228 e P0820. O P0313 não aparece porque o valor 1 já é o de fábrica, e o P0849 porque volta sozinho para 0.
14. Aperte **BACK** duas vezes para voltar à monitoração. O display mostra **REM**.

#### Caminho C: pela aba Parâmetros, parâmetro por parâmetro

É o equivalente a configurar pelo software do fabricante no PC.

1. Abra a aba **Parâmetros** do simulador.
2. No campo **Buscar**, digite o número (ex.: `220`).
3. Clique no **valor**, escolha ou digite o novo valor e confirme com **Enter**.
4. Repita para os 9 parâmetros da tabela.
5. Para conferir, escolha o grupo **MODIF** no seletor ao lado da busca.

#### Como saber que deu certo

- O display do inversor mostra **REM**.
- O quadro **"Configure no seu CLP"** mostra **Input 3 palavras (6 bytes)** e **Output 2 palavras (4 bytes)**.

#### Voltar ao padrão de fábrica (para treinar de novo)

- Botão **Restaurar padrão de fábrica**, na aba **CLP virtual** ou na aba **Parâmetros** (desfaz também o IP e tudo o que o assistente gravou); ou
- pela HMI, como no inversor real: grupo **PARAM**, segure **▲** até o **P0204** e grave **5** (carrega o padrão WEG de 60 Hz).

### 1.4 Tags da IHM (aba IHM Modbus)

A IHM do simulador é um **cliente Modbus TCP**: ela lê e escreve na memória do CLP. Cada elemento da tela (botão, mostrador, lâmpada) é uma **tag**, que diz **onde** o dado está no CLP (área e endereço) e **como** ele está guardado (tipo, fator e casas decimais).

#### A tabela de tags

| Elemento | Área | End. | Tipo | Fator | Dec. | Botão |
| --- | --- | --- | --- | --- | --- | --- |
| Set point | Holding Register | 0 | REAL | 1 | 1 | — |
| Liga/Desliga | Coil | 0 | BOOL | — | — | Alternar |
| Inverter sentido | Coil | 1 | BOOL | — | — | Alternar |
| Reset de falha | Coil | 2 | BOOL | — | — | Pulso 500 ms |
| Velocidade atual | Input Register | 0 | REAL | 1 | 1 | — |
| Corrente | Input Register | **2** | UINT | 0,1 | 1 | — |
| Motor operando | Discrete Input | 0 | BOOL | — | — | — |
| Sentido anti-horário | Discrete Input | 1 | BOOL | — | — | — |
| Inversor em falha | Discrete Input | 2 | BOOL | — | — | — |

Esse é o **mapa padrão** do simulador: o botão **Restaurar o mapa padrão** volta a ele.

Em cima: **IP do CLP = 192.168.100.10**, porta 502, Unit ID 1, **Ordem 32 bits = Palavra baixa primeiro (CODESYS)** → **Salvar configuração**. A comunicação só é ativada no teste (Parte 8).

#### As quatro áreas do Modbus

| Área | Guarda | Quem escreve | No CLP é |
| --- | --- | --- | --- |
| Coil | bits (BOOL) | a IHM | entrada (%IX) |
| Discrete Input | bits (BOOL) | o CLP | saída (%QX) |
| Holding Register | palavras de 16 bits | a IHM | entrada (%IW) |
| Input Register | palavras de 16 bits | o CLP | saída (%QW) |

Cada área conta a partir de 0, **separadamente**: Coil 0, Discrete Input 0, Holding Register 0 e Input Register 0 são quatro endereços diferentes.

#### O tipo da tag é o tipo do dado no registrador

A regra mais importante: **o tipo da tag descreve como o número está guardado no CLP**, e não a grandeza que ele representa.

| Tipo | Ocupa | Guarda | Quando usar |
| --- | --- | --- | --- |
| **BOOL** | 1 bit | verdadeiro ou falso | botões e lâmpadas (Coils e Discrete Inputs) |
| **UINT** | 1 registrador | inteiro de 0 a 65535 (sem sinal) | grandezas que nunca são negativas: corrente, contadores |
| **INT** | 1 registrador | inteiro de −32768 a 32767 (com sinal) | grandezas que podem ser negativas, sem casas decimais |
| **DINT / UDINT** | **2 registradores** | inteiros de 32 bits | números grandes |
| **REAL** | **2 registradores** | número com casas decimais (ponto flutuante) | valores já convertidos pelo CLP, com sinal e decimais |

Por que cada tag do mapa padrão tem o tipo que tem:

- **Set point e Velocidade são REAL:** o programa da Parte 7 converte esses valores para rpm, com casas decimais e sinal (a velocidade fica negativa no anti-horário). Um REAL ocupa **dois registradores**: o set point usa o **HR0 e o HR1**, e a velocidade usa o **IR0 e o IR1**.
- **Corrente é UINT com fator 0,1:** a corrente sai do inversor (P0003) como **inteiro em décimos de ampère**: 2,6 A chegam como **26**. O CLP só junta os dois bytes numa WORD (inteiro de 16 bits sem sinal) e coloca no IR2. A tag UINT lê o 26, e o **fator 0,1** mostra **2,6 A**. INT também funcionaria (a corrente nunca passa de 3276,7 A), mas UINT combina com uma WORD e com uma grandeza que nunca é negativa.
- **Botões e lâmpadas são BOOL:** um bit cada, em Coils (a IHM escreve) e Discrete Inputs (o CLP escreve).

#### Fator, offset e casas decimais

A tela mostra **valor do registrador × fator + offset**, com o número de **casas decimais** escolhido. Na corrente: 26 × 0,1 = **2,6 A**. Na tabela de tags, o número entre parênteses ao lado do valor, **(bruto …)**, é o que veio do registrador antes da conta: é o primeiro lugar para olhar quando um valor parece errado.

Mandar **inteiro com escala** (26 com fator 0,1) é o mais comum na indústria: ocupa **um registrador só**, é **exato** e é como os próprios equipamentos fazem. A alternativa seria o CLP calcular os ampères e mandar um REAL. Aí a tag seria **REAL no IR2, fator 1**, ocupando o IR2 **e** o IR3.

#### O mapa dos registradores

Para nenhuma tag cair em cima de outra, desenhe o mapa antes:

| Registrador | Holding (a IHM escreve) | Input (o CLP escreve) |
| --- | --- | --- |
| 0 | set point (REAL, 1ª parte) | velocidade (REAL, 1ª parte) |
| 1 | set point (REAL, 2ª parte) | velocidade (REAL, 2ª parte) |
| 2 | livre | **corrente (UINT)** |
| 3 em diante | livres | livres |

A tag seguinte a um REAL começa **dois** endereços depois dele. Se duas tags usarem o mesmo registrador, a tabela de tags mostra um aviso em amarelo, por exemplo: *"Input Register 1 é usado por VEL_ATUAL e por CORRENTE. Lembre: um REAL ocupa 2 registradores"*.

**Erro clássico:** a corrente no **IR1**, como **REAL**, aparece como **0,0 A (bruto 2,41E-39)**. Ela junta o pedaço final da velocidade com a corrente e forma um número sem sentido. O certo é **IR2, UINT, fator 0,1**.

#### Ordem 32 bits

Um REAL é guardado em duas palavras, e cada equipamento escolhe qual vem primeiro. O CODESYS manda a **palavra baixa primeiro**, e é essa a opção da IHM. Se outro equipamento mandar a palavra alta primeiro, o valor fica absurdo até a ordem ser trocada (veja o Extra 2).

### 1.5 Cenário 3D: Realista ou Tradicional

O simulador tem dois cenários 3D. Escolha o que preferir nos botões **Realista | Tradicional**, em cima da esteira 3D, à direita.

| Botão | O que mostra |
|---|---|
| **Realista** | a esteira em perfil de alumínio numa linha industrial: galpão, porta-paletes, cerca de proteção, eletrocalha e a HMI do inversor na porta do painel |
| **Tradicional** | a esteira com o desenho simples das primeiras aulas |

![Os dois cenários: tradicional e realista](guia/modelos-3d.jpg)

1. Clique em **Tradicional** para ver a tela igual à das primeiras aulas gravadas, ou em **Realista** para o cenário novo.
2. A tela recarrega em alguns segundos. **O processo não para**: ele roda fora da cena.
3. O simulador **abre sempre no Realista**. O Tradicional é opcional e vale até você fechar a janela.

**Só o desenho muda.** CLP, endereços, comandos, painel, IHM e exercícios são os mesmos nos dois. A **Realidade virtual** usa sempre o cenário realista; por isso o botão dela só aparece com **Realista** escolhido.

## Parte 2: No CODESYS, o projeto

O projeto tem **duas interfaces Ethernet**: uma para o Scanner EtherNet/IP (com o CFW500 embaixo) e outra para o Modbus TCP Server.

![Árvore do projeto no CODESYS](guia/arvore-projeto.webp)

Montagem da árvore:

- **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
- Botão direito em **Device** → **Add Device** → **Ethernet**. Na aba General, interface **SIM-HUB (192.168.100.10)** e **desmarque** "Adjust operating system settings".
- Botão direito nessa **Ethernet** → Add Device → **EtherNet/IP Scanner**.
- Botão direito em **Device** → Add Device → outra **Ethernet** (fica Ethernet_1) → embaixo dela, **ModbusTCP Server Device**.
- Em **Application**: a DUT **U_REAL_2W**, a lista **GVL_CFW** e os programas **PLC_PRG** (Ladder) e **Conversao_Real_Word** (ST). Eles são criados nas Partes 5 a 7.

### A tarefa

Os dois programas precisam estar na **MainTask**: senão compilam, mas nunca rodam. Dois cliques em **MainTask** → **Add Call** → escolha cada programa.

![MainTask com os dois programas](guia/tarefa.webp)

No projeto dos prints: **Cyclic, 20 ms**, prioridade 1.

## Parte 3: EtherNet/IP com o CFW500

### 3.1 Adicionar o inversor

- Baixe o EDS no HUB: **Dispositivos** → **Inversor WEG CFW500** → **Arquivos para o CLP** → `eip_cfw500_ceth2_v11x.eds`.
- **Tools → Device Repository → Install** → escolha o EDS baixado.
- Botão direito em **EtherNet_IP_Scanner** → Add Device → **CFW500**.
- Dois cliques no **CFW500** → General → **IP Address = 192.168.100.20**.

### 3.2 Conexão e tamanhos

Aba **Connections** → dois cliques na conexão **100/150 Manufacturer Speed + I/O data**:

![Edição da conexão 100/150](guia/conexao-eip.webp)

| Campo | Valor | Por quê |
| --- | --- | --- |
| O→T size (saída) | **4 bytes** | Control Word + Speed Ref |
| T→O size (entrada) | **6 bytes** | Status Word + Motor Speed + corrente (P0820 = 3, seção 3.4) |
| RPI | 10 a 30 ms | 30 ms no print |
| Connection type T→O | Point to Point | evita problema com tudo no mesmo PC |

O tamanho tem de bater com o inversor. Diferente disso, o Forward Open é recusado e a conexão não abre.

Lembrete: **T→O** = do inversor (**T**arget) para o CLP (**O**riginator) = **entrada**.

### 3.3 I/O Mapping

Aba **EtherNet/IP I/O Mapping** → ligue cada canal a uma variável da GVL_CFW (Parte 5) com o botão **…** da coluna Variable:

![I/O Mapping do CFW500](guia/io-mapping-eip.webp)

| Canal | Variável | Parâmetro |
| --- | --- | --- |
| Status Word | GVL_CFW.SW | P0680 |
| Motor Speed | GVL_CFW.VEL | P0681 |
| 150 – …_Param2 (%IB4) | GVL_CFW.CORR_L | P0003, byte baixo |
| 150 – …_Param3 (%IB5) | GVL_CFW.CORR_H | P0003, byte alto |
| Control Word | GVL_CFW.CW | P0684 |
| Speed Ref | GVL_CFW.REF | P0685 |

A corrente aparece **picada em dois BYTEs** porque o EDS genérico não sabe o nome da 3ª palavra. O programa junta os dois na Parte 7.

### 3.4 Ler a corrente do motor pela rede

De fábrica, a conexão EtherNet/IP leva ao CLP só **2 palavras**: a Status Word (P0680) e a velocidade (P0681). **A corrente não vai.** Para o CLP enxergar a corrente, é preciso configurar o inversor e o CLP, nesta ordem.

**Como funciona:** o CFW500 deixa você escolher o que vai nas **palavras extras de leitura**. O **P0820** (Leitura #3) diz **qual parâmetro** o inversor manda na 3ª palavra de entrada do CLP; o P0821 (Leitura #4), na 4ª, e assim por diante. Com **P0820 = 3**, vai o **P0003, a corrente do motor**.

#### Passo 1: no inversor (P0820 = 3 e P0849 = 1)

Motor parado. Escolha um caminho:

- **Assistente:** **Comunicação com o CLP** → etapa **3. Ler a corrente do motor pela rede** → **Gravar esta etapa**. Depois, a etapa **Aplicar** grava o P0849 = 1.
- **HMI do inversor:** ENTER → **▼ 6 vezes** até **NET** → ENTER (a lista começa no P0308) → segure **▲** até **P0820** (38 toques) → ENTER → **▲ 3 vezes** → ENTER. Depois, **BACK** e **ENTER** (volta ao começo da lista) → **▼ 1 vez** → **P0849** → ENTER → **▲** → ENTER.
- **Aba Parâmetros:** busque `820`, grave **3**; busque `849`, grave **1**.

**Confira** no simulador, aba **Rede EtherNet/IP**, no quadro **Endereço IP e configurações da rede EtherNet/IP**:

- **Palavras extras de entrada:** "leitura #3 = P0003";
- **Conexão no CLP (aplicada):** "Input **3** palavras (**6** bytes)".

Se aparecer o aviso "Gravado, mas ainda não aplicado", falta o P0849 = 1.

#### Passo 2: no CODESYS (6 bytes e o mapeamento)

1. Na conexão do CFW500 (seção 3.2), **T→O size = 6 bytes**. Os dois lados têm de bater: com o inversor mandando 6 e o CLP esperando 4, a conexão é recusada.
2. No **I/O Mapping** (seção 3.3), a 3ª palavra aparece **picada em dois BYTEs**, porque o EDS genérico não sabe o nome dela:

| Canal | Variável | O que é |
| --- | --- | --- |
| 150 – …_Param2 (%IB4) | GVL_CFW.CORR_L | corrente, byte baixo |
| 150 – …_Param3 (%IB5) | GVL_CFW.CORR_H | corrente, byte alto |

#### Passo 3: no programa (juntar os bytes e converter para ampères)

```
VAR
    wCorrente  : WORD;   // P0003 cru: 26 = 2,6 A
    rCorrenteA : REAL;   // corrente em ampères
END_VAR

wCorrente  := SHL(BYTE_TO_WORD(GVL_CFW.CORR_H), 8) OR BYTE_TO_WORD(GVL_CFW.CORR_L);   // byte alto sobe 8 bits
rCorrenteA := WORD_TO_REAL(wCorrente) / 10.0;                                          // décimos de A → A
```

No programa da Parte 7, a mesma palavra vai direto para o IR2 da IHM, que aplica o fator 0,1.

#### Passo 4: testar

Com o CODESYS em RUN e o motor girando, aumente a **massa na esteira** (60 kg) e coloque caixas: **rCorrenteA** sobe. Compare com o **P0003** no display do inversor ou na aba Parâmetros: os dois têm de bater.

#### Outras grandezas do mesmo jeito

Qualquer parâmetro de leitura pode ir nas palavras extras. Alguns úteis:

| Parâmetro | Grandeza | Na rede |
| --- | --- | --- |
| P0003 | corrente do motor | décimos de A (26 = 2,6 A) |
| P0005 | frequência de saída | décimos de Hz (600 = 60,0 Hz) |
| P0009 | torque no motor | décimos de % (500 = 50,0 %) |
| P0004 | tensão do barramento CC | V |
| P0030 | temperatura do módulo de potência | °C |

Para ler mais de uma, use as palavras seguintes: por exemplo, **P0820 = 3** (corrente) e **P0821 = 9** (torque). Cada palavra extra soma **2 bytes** no T→O: com duas, a conexão fica com **8 bytes de entrada**. Faça **P0849 = 1** depois e ajuste o tamanho no CODESYS.

#### Problemas comuns da corrente

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Conexão caiu depois do P0849 = 1 | T→O do CODESYS continua em 4 bytes | T→O = 6 bytes (Passo 2) |
| Corrente sempre 0 | motor parado, ou canais sem variável no I/O Mapping | ligue o motor; confira o mapeamento de …_Param2 e …_Param3 |
| Valor 10 vezes maior | falta dividir por 10 | `rCorrenteA := WORD_TO_REAL(wCorrente) / 10.0` |
| Valor absurdo (ex.: 6656 no lugar de 26) | bytes alto e baixo trocados | CORR_L = …_Param2 e CORR_H = …_Param3 |

## Parte 4: Modbus TCP Server

### 4.1 Configuração (aba General)

- Dois cliques no **ModbusTCP_Server_Device** → **General**: porta **502**, Unit ID **1**.
- **Holding Registers = 10** e **Input Registers = 10** (sobra espaço para tags futuras).
- Ative as **áreas de bit** (Coils e Discrete Inputs). Sem isso, os botões da IHM recebem exceção.

### 4.2 I/O Mapping

Aba **Modbus TCP Server Device I/O Mapping**:

![I/O Mapping do Modbus TCP Server](guia/io-mapping-modbus.webp)

- **Holding Registers**: dois cliques na coluna Variable, digite `aHR` e Enter. O CODESYS cria o vetor `ARRAY[0..9] OF WORD` sozinho.
- **Input Registers**: o mesmo com `aIR`.
- **Coils**: clique no **+** até aparecerem os bits e dê nome a cada um: Bit0 = CMD_LIGA, Bit1 = CMD_REVERSO, Bit2 = CMD_RESET.
- **Discrete Inputs**: Bit0 = ST_OPERANDO, Bit1 = ST_REVERSO, Bit2 = ST_FALHA.
- **Always update variables = Enabled 1**.

| Área Modbus | No CLP é | Quem escreve |
| --- | --- | --- |
| Coils, Holding Registers | entrada (%IX, %IW) | a IHM |
| Discrete Inputs, Input Registers | saída (%QX, %QW) | o CLP |

Variáveis criadas digitando o nome aqui **não** são declaradas no programa. Declarar de novo dá erro de "declarada duas vezes".

## Parte 5: O tipo UNION e a GVL_CFW

### 5.1 UNION: o REAL e as duas palavras na mesma memória

Um REAL tem 32 bits e o Modbus só transporta palavras de 16. A UNION faz o REAL e um vetor de 2 WORDs ocuparem **os mesmos 4 bytes**: escreveu nas palavras, o REAL aparece montado (e vice-versa). É um **tipo** (um molde), não uma variável.

Botão direito em **Application** → Add Object → **DUT** → nome `U_REAL_2W`, tipo **Union**:

```
TYPE U_REAL_2W :
UNION
    Valor_Real : REAL;                  // o número real
    w          : ARRAY[0..1] OF WORD;   // w[0] = palavra baixa, w[1] = palavra alta
END_UNION
END_TYPE
```

### 5.2 GVL_CFW: as palavras do inversor

Botão direito em **Application** → Add Object → **Global Variable List** → `GVL_CFW`:

```
VAR_GLOBAL
    CW     : WORD;   // Control Word  -> P0684 (saída)
    REF    : WORD;   // Speed Ref     -> P0685 (saída)
    SW     : WORD;   // Status Word   <- P0680 (entrada)
    VEL    : WORD;   // Motor Speed   <- P0681 (entrada)
    CORR_L : BYTE;   // corrente P0003, byte baixo (entrada)
    CORR_H : BYTE;   // corrente P0003, byte alto  (entrada)
END_VAR
```

Depois de criar, faça o I/O Mapping da Parte 3.3.

## Parte 6: Programa Ladder (PLC_PRG), botões e sinais

O Ladder faz a parte digital: os botões da IHM viram bits da Control Word, e os bits da Status Word viram as lâmpadas da IHM.

![Ladder do PLC_PRG](guia/ladder.webp)

| Linha | Contato | Bobina | Função |
| --- | --- | --- | --- |
| 1 | CMD_LIGA (NA) | GVL_CFW.CW.0 | Gira/Para |
| 2 | TRUE | GVL_CFW.CW.1 | Habilita Geral (sempre) |
| 3 | CMD_REVERSO (**NF**) | GVL_CFW.CW.2 | bit 2 = 1 é horário, por isso o contato é fechado |
| 4 | TRUE | GVL_CFW.CW.4 | Remoto (sempre) |
| 5 | CMD_RESET (NA) | GVL_CFW.CW.7 | Reset de falha |
| 6 | GVL_CFW.SW.8 (NA) | ST_OPERANDO | motor girando |
| 7 | GVL_CFW.SW.10 (**NF**) | ST_REVERSO | bit 10 = 1 é horário, então NF = anti-horário |
| 8 | GVL_CFW.SW.15 (NA) | ST_FALHA | inversor em falha |

Sem a linha 2 (Habilita Geral) o motor não gira, mesmo com o botão LIGAR acionado.

## Parte 7: Programa ST (Conversao_Real_Word), velocidade e corrente

O ST faz a parte numérica: monta o REAL do set point, converte para 13 bits e faz o caminho de volta para a IHM.

![Programa ST Conversao_Real_Word](guia/programa-st.webp)

Código completo:

```
PROGRAM Conversao_Real_Word
VAR
    uSP          : U_REAL_2W;   // set point (IHM -> CLP)
    uVel         : U_REAL_2W;   // velocidade atual (CLP -> IHM)
    rSetPointRpm : REAL;
    rVelAtualRpm : REAL;
END_VAR

// 1) set point da IHM: HR0 + HR1 -> REAL
uSP.w[0] := aHR[0];
uSP.w[1] := aHR[1];
rSetPointRpm := uSP.Valor_Real;

// 2) set point para o CFW500: rpm -> 13 bits (8192 = P0403 = 60 Hz = 1800 rpm)
GVL_CFW.REF := INT_TO_WORD(REAL_TO_INT(LIMIT(0.0, rSetPointRpm, 1800.0) * 8192.0 / 1800.0));

// 3) velocidade real: P0681 (13 bits, com sinal) -> rpm REAL
rVelAtualRpm := INT_TO_REAL(WORD_TO_INT(GVL_CFW.VEL)) * 1800.0 / 8192.0;

// 4) REAL -> IR0 + IR1 (a IHM lê)
uVel.Valor_Real := rVelAtualRpm;
aIR[0] := uVel.w[0];
aIR[1] := uVel.w[1];

// 5) corrente: 2 bytes -> WORD -> IR2 (26 = 2,6 A; a IHM aplica o fator 0,1)
aIR[2] := SHL(BYTE_TO_WORD(GVL_CFW.CORR_H), 8) OR BYTE_TO_WORD(GVL_CFW.CORR_L);
```

| Trecho | O que faz |
| --- | --- |
| `uSP.w[...] := aHR[...]` | coloca as duas palavras na UNION; Valor_Real já sai montado |
| `* 8192.0 / 1800.0` | regra de três: 8192 vale 100% da P0403 (60 Hz = 1800 rpm síncronos) |
| `LIMIT(0.0, …, 1800.0)` | não deixa a IHM pedir fora da faixa |
| `WORD_TO_INT(VEL)` | no anti-horário a P0681 vem negativa; sem isso, –4096 viraria 61440 |
| `SHL(…, 8) OR …` | o byte alto sobe 8 bits e o baixo encaixa embaixo |

Os cálculos são feitos em REAL de propósito: em INT, 900 × 8192 estoura o limite de 32767.

## Parte 8: Testar e diagnosticar

### 8.1 Roteiro de teste

- **Build** (F11): 0 erros.
- **Online → Login** (Alt+F8) → aceite o download → **Start** (F5).
- No simulador: o chip **P0801** fica verde (**Data Active**) e os LEDs MS/NS do módulo ficam verdes fixos.
- Aba **IHM Modbus** → **Ativar comunicação**. A IHM mostra "MODBUS TCP" em verde.
- Abra a IHM (botão **IHM em janela**) e faça:

| Ação na IHM | Resultado esperado |
| --- | --- |
| Set point **900** | rSetPointRpm = 900.0 no CODESYS; P0685 = 4096 na aba Rede |
| **LIGAR** | motor acelera; lâmpada "MOTOR EM OPERAÇÃO" acende; mostrador sobe até ~900 rpm |
| **INVERTER SENTIDO** | motor desacelera, inverte; IHM mostra "ANTI-HORÁRIO" e velocidade negativa |
| Massa 60 kg + caixas | chip **CORRENTE** sobe |
| "Travar esteira" no simulador | após alguns segundos, F0072; faixa vermelha **FALHA** |
| Destravar + **RESET** | falha some; se LIGAR estiver ativo, o motor volta a girar |

### 8.2 Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| P0801 em Wait Comm | Forward Open recusado ou IP errado | confira IP 192.168.100.20 e os tamanhos 4 / 6 bytes |
| Conexão caiu após P0849 = 1 | T→O não é 6 bytes no CODESYS | ajuste a conexão (Parte 3.2) |
| IHM "SEM COMUNICAÇÃO" | Server Modbus parado ou IP do CLP errado na IHM | CLP em RUN; IP 192.168.100.10, porta 502 |
| Botão da IHM dá exceção | áreas de bit desativadas no Server | ative Coils e Discrete Inputs (Parte 4.1) |
| Set point ou velocidade com número absurdo (ex.: 4.3E-35) | palavras do REAL trocadas | troque w[0] e w[1] no programa, ou a "Ordem 32 bits" na IHM |
| Corrente errada | corrente no IR1 (em cima do REAL) | corrente no **IR2** |
| Tudo certo, mas nada muda | programa fora da MainTask | Add Call na MainTask (Parte 2) |
| Motor não gira com LIGAR | inversor em LOC ou CW.1 = 0 | display em REM; linha 2 do Ladder |
| Inversor já liga com **A0046** (Carga Alta no Motor) | a imagem térmica do motor (Ixt, P0037) ficou gravada alta depois de uma sobrecarga, como no inversor real | botão **Padrão de fábrica**, no topo da tela (motor parado): volta os parâmetros ao padrão WEG 60 Hz e zera o Ixt. Depois, refaça a comunicação pelo assistente |
| A0149 no inversor | CLP em STOP ou conexão perdida | Start no CODESYS |
| Depois de P0810 = 0, o inversor não responde no 192.168.100.20 | IP dos parâmetros diferente (P0813/P0814) ou falta o P0849 = 1 | confira P0811…P0814 = 192.168.100.20 e faça P0849 = 1 (seção 1.2) |
| Interface SIM-HUB não aparece no CODESYS | rede virtual não criada | aba **Rede virtual** do HUB → criar a rede |

## Realidade virtual no celular

Com um celular e um óculos de encaixar (tipo VR Box), o aluno entra no galpão da esteira: vê o motor girando, as caixas passando e o painel QC-01, tudo ao vivo, igual à tela do PC. Diante do painel, ele comanda **pelo olhar** a HMI do inversor e a IHM, e põe caixas na esteira.

O treino continua o mesmo: parametrizar, ligar na rede e programar o CLP se fazem na tela do PC. A realidade virtual é mais um jeito de ver e de operar.

### O que precisa

- Celular com giroscópio (Android ou iPhone) no **mesmo Wi-Fi** do PC.
- Óculos de encaixar o celular (VR Box, Cardboard e parecidos).
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. Na cena 3D, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha como a pessoa vai comandar: **Pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que "a conexão não é particular". É esperado. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e depois **visitar este site**.
5. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos. No iPhone, permita "Movimento e orientação" quando ele perguntar.

![Janela do QR Code na tela do PC](guia/vr-janela-qr.webp)

![Tela de preparo no celular](guia/vr-preparo.webp)

![A cena em dois olhos, pronta para o óculos](guia/vr-dois-olhos.webp)

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece um menu com seis botões. Fique olhando um botão por 1 segundo para escolher. Levante a cabeça e o menu some.

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | liga e oculta o painel de informações (inversor, frequência, motor, esteira, caixas, sensores) |
| Andar / Parar | o corpo anda para onde você olha, até escolher Parar |
| Recentrar | põe a cena de novo à sua frente |
| Etiquetas | liga e oculta as etiquetas sobre o motor, a esteira, o painel e a caçamba |
| Motor | abre o motor: a carcaça fica translúcida e aparecem o estator, as bobinas, os rolamentos e a gaiola girando |

![Menu do olhar](guia/vr-menu.webp)

![Motor aberto, com a gaiola girando](guia/vr-motor-aberto.webp)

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

### Comandar o inversor de óculos

1. Vá ao ponto **Painel QC-01**. Aparecem dois visores ampliados: a **IHM do painel** à esquerda e a **HMI do inversor** à direita. Em frente fica o painel de verdade, que não aciona nada.
2. Vire a cabeça para o visor e ponha a mira (o anel branco) sobre uma tecla. A tecla fica verde e um anel começa a fechar.
3. Fique olhando por **1 segundo**: a tecla é apertada.
4. Enquanto você olha, a tecla **continua apertada**. É assim que as setas sobem e descem a frequência, como no aparelho.
5. Tire o olhar e a tecla solta.

No ponto **Alimentação**, o botão **Colocar caixa** fica acima da entrada da esteira e funciona do mesmo jeito.

| Pelo óculos dá para | Como |
|---|---|
| Usar as 9 teclas da HMI do inversor | BACK/ESC, setas, MENU/ENTER, sentido de giro, LOC/REM, JOG, O (para) e I (liga) |
| Usar os botões da IHM do painel | liga e desliga, sentido, reset e o teclado do set point. Só funcionam com a IHM comunicando com o CLP, como na tela do PC |
| Pôr uma caixa na entrada da esteira | botão Colocar caixa |

Todo o resto fica só na tela do PC: energia, falhas e alarmes de teste, inclinação, massa, travar a esteira, abas de parâmetros e de rede.

**Para desligar a interação:** na janela do QR Code, desmarque a caixa em **O que o óculos pode fazer**. Os visores continuam, mas nada aciona, e a tela de preparo do celular passa a dizer "Você só observa". Marcar de novo devolve o comando.

![No ponto do painel: IHM à esquerda, painel de verdade em frente e HMI do inversor à direita](guia/vr-painel.webp)

![Tecla na mira: fica verde e o anel fecha em 1 segundo](guia/vr-hmi.webp)

![Botão Colocar caixa, no ponto da alimentação](guia/vr-caixa.webp)

### Pontos de observação

| Nº | Ponto | O que se vê |
|---|---|---|
| 1 | Entrada do galpão, vista geral | a esteira inteira, o painel ao fundo e a caçamba |
| 2 | Painel QC-01: HMI do inversor e IHM | os dois visores ampliados para comandar pelo olhar |
| 3 | Alimentação: colocar caixa | a entrada da esteira, o sensor S1 e o botão Colocar caixa |
| 4 | Motor e redutor | o motor de indução no suporte, o eletroduto até a caixa de passagem no piso |
| 5 | Descarga: sensor S2, calha e caçamba | o fim da esteira e o contador de caixas entregues |
| 6 | Do alto, sobre a esteira | a planta inteira, de cima |

### Espelho do óculos na tela do PC

Com alguém de óculos, aparece na cena o botão **Ver o que o óculos vê**. A tela do PC passa a mostrar o que a pessoa está vendo, em tempo real, para a turma acompanhar pelo projetor. Se ela abrir o motor, ele abre no espelho também. **Sair do espelho** devolve a câmera para onde estava.

![Espelho do óculos na tela do PC](guia/vr-espelho.webp)

### Problemas comuns

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | confira se está no mesmo Wi-Fi do PC; escolha outro endereço na lista da janela; libere a porta **13080** no firewall (no HUB, pelo botão **Configurar a rede**, que precisa ser clicado de novo uma vez depois desta versão; fora dele, pelo `2-criar-rede-virtual.bat`). Possível causa: a rede da escola isola os aparelhos entre si. Nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado e Continuar (iPhone: Mostrar detalhes e visitar este site) |
| Vejo duas imagens que não fecham | na tela de preparo, Ajustes: distância entre as lentes |
| Olho a tecla e nada acontece | confira na janela do QR Code se a caixa **O que o óculos pode fazer** está marcada; chegue perto do painel (os visores somem de longe); tire o olhar e volte, porque a tecla que já estava na mira ao chegar não conta |
| A tecla I não liga o motor | como no aparelho, as teclas I e O só comandam quando o gira/para vem da HMI (padrão de fábrica em LOCAL). Com o inversor em REMOTO pela rede, quem liga é o CLP |
| O botão da IHM diz "sem comunicação" | a IHM do painel precisa do CLP. Ative a comunicação na aba IHM Modbus, na tela do PC |
| A janela diz que a realidade virtual não iniciou | a porta 13080 está em uso por outro programa. A janela mostra o motivo |

### O que é aproximação

- Os **visores ampliados** e o botão **Colocar caixa** flutuando no ar não existem numa fábrica. São o jeito de acertar uma tecla pequena com o olhar.
- A **HMI do inversor na porta do painel** é uma HMI remota: mostra e comanda o mesmo que a HMI da tela do PC. No painel real, o CFW500 fica dentro do armário.
- **Motor aberto** é recurso de aula. O rotor é mostrado 12 vezes mais devagar que o real, para dar para ver a gaiola girar.
- O **galpão**, os porta-paletes, a cerca, a eletrocalha e a sinalização são ambientação: não entram na física nem na lógica.
- O **motor** veio do modelo 3D enviado pelo professor (motor de indução de gaiola). A plaqueta é ilustrativa.
- As **paredes e o teto do galpão** só aparecem para quem está de óculos e no espelho. Na tela do PC a cena continua aberta.
- O tempo de 1 segundo de olhar e o ângulo do menu saíram de teste automático, não de gente usando.

## Extra 1: Rampas de aceleração e desaceleração pelo CLP

O CFW500 deixa acrescentar palavras de **saída** na conexão EtherNet/IP. Cada palavra extra escreve um parâmetro a cada RPI. Aqui, a 3ª e a 4ª palavras escrevem as rampas.

| Parâmetro | Função | Unidade na rede | Exemplo |
| --- | --- | --- | --- |
| P0100 | Tempo de aceleração (0 até P0134) | décimos de segundo | 50 = 5,0 s |
| P0101 | Tempo de desaceleração | décimos de segundo | 30 = 3,0 s |

### E1.1 No inversor (aba Parâmetros, motor parado)

- **P0835 = 100**: a 3ª palavra de saída escreve a P0100.
- **P0836 = 101**: a 4ª palavra de saída escreve a P0101.
- **P0849 = 1**: aplica. O quadro "Configure no seu CLP" passa a mostrar **Output 4 palavras (8 bytes)**.

### E1.2 No CODESYS

- Conexão do CFW500 (Parte 3.2): **O→T size = 8 bytes**. O T→O continua com 6.
- No I/O Mapping aparecem quatro BYTEs de saída novos (100 – …_Param2 a _Param5). Como na corrente, cada palavra vem picada em dois bytes: baixo primeiro, alto depois.
- Acrescente na GVL_CFW e ligue no I/O Mapping, na ordem:

```
    ACEL_L  : BYTE;   // P0100, byte baixo  (100 - ..._Param2)
    ACEL_H  : BYTE;   // P0100, byte alto   (100 - ..._Param3)
    DESAC_L : BYTE;   // P0101, byte baixo  (100 - ..._Param4)
    DESAC_H : BYTE;   // P0101, byte alto   (100 - ..._Param5)
```

- No Conversao_Real_Word, acrescente no VAR e no fim do código:

```
VAR
    rRampaAcel_s  : REAL := 5.0;   // segundos (altere no online)
    rRampaDesac_s : REAL := 3.0;
    wAcel, wDesac : WORD;
END_VAR

// 6) rampas: segundos -> décimos -> 2 bytes cada
wAcel  := REAL_TO_WORD(LIMIT(0.1, rRampaAcel_s,  999.0) * 10.0);
wDesac := REAL_TO_WORD(LIMIT(0.1, rRampaDesac_s, 999.0) * 10.0);
GVL_CFW.ACEL_L  := WORD_TO_BYTE(wAcel);              // byte baixo
GVL_CFW.ACEL_H  := WORD_TO_BYTE(SHR(wAcel, 8));      // byte alto
GVL_CFW.DESAC_L := WORD_TO_BYTE(wDesac);
GVL_CFW.DESAC_H := WORD_TO_BYTE(SHR(wDesac, 8));
```

`SHR(…, 8)` é o contrário do SHL da corrente: desce o byte alto para poder separá-lo.

### E1.3 Testar

No online, mude `rRampaAcel_s` para 2.0 (Ctrl+F7) e ligue o motor: ele acelera bem mais rápido. Na aba Parâmetros do simulador, P0100 mostra **2,0 s**.

Cuidados:

- O `LIMIT(0.1, …)` existe porque 0 está fora da faixa da P0100 e o inversor recusa.
- Enquanto a conexão estiver aberta, o CLP manda o valor a cada RPI: o que for digitado na HMI do inversor é sobrescrito.
- Com O→T = 8 bytes e P0835/P0836 = 0, o Forward Open é recusado: os dois lados têm de bater.
- Este extra não foi testado num CODESYS real; os nomes dos canais podem variar.

## Extra 2: Swap de palavras e bytes do REAL

O simulador e o CODESYS usam a mesma ordem, então o programa da Parte 7 funciona direto. Outros equipamentos (outras IHMs, medidores, CLPs) podem mandar os 4 bytes do REAL em outra ordem. Os bytes são chamados **A B C D**, do mais para o menos significativo. Exemplo: 1500,5 = 16#44BB9000 (A = 44, B = BB, C = 90, D = 00).

| Nome | 1º registrador | 2º registrador | O que fazer no CODESYS |
| --- | --- | --- | --- |
| CDAB (palavra baixa primeiro) | 16#9000 | 16#44BB | nada: é a ordem nativa do CODESYS |
| ABCD (palavra alta primeiro) | 16#44BB | 16#9000 | trocar as palavras |
| DCBA | 16#0090 | 16#BB44 | trocar os bytes |
| BADC | 16#BB44 | 16#0090 | trocar bytes **e** palavras |

### E2.1 Função: registradores → REAL

Add Object → **POU** → tipo **Function**, retorno **REAL**. `ROL(w, 8)` gira 8 bits e troca os dois bytes de uma WORD.

```
FUNCTION FC_WORDS_TO_REAL : REAL
VAR_INPUT
    wReg0     : WORD;   // 1º registrador (endereço menor)
    wReg1     : WORD;   // 2º registrador
    xSwapWord : BOOL;   // TRUE em ABCD e BADC
    xSwapByte : BOOL;   // TRUE em DCBA e BADC
END_VAR
VAR
    u      : U_REAL_2W;
    w0, w1 : WORD;
END_VAR

w0 := wReg0;
w1 := wReg1;
IF xSwapByte THEN
    w0 := ROL(w0, 8);
    w1 := ROL(w1, 8);
END_IF
IF xSwapWord THEN
    u.w[0] := w1;  u.w[1] := w0;
ELSE
    u.w[0] := w0;  u.w[1] := w1;
END_IF
FC_WORDS_TO_REAL := u.Valor_Real;
```

### E2.2 Bloco: REAL → registradores

Add Object → **POU** → tipo **Function Block** (devolve duas saídas).

```
FUNCTION_BLOCK FB_REAL_TO_WORDS
VAR_INPUT
    rValor    : REAL;
    xSwapWord : BOOL;
    xSwapByte : BOOL;
END_VAR
VAR_OUTPUT
    wReg0 : WORD;   // vai para o 1º registrador
    wReg1 : WORD;   // vai para o 2º registrador
END_VAR
VAR
    u : U_REAL_2W;
END_VAR

u.Valor_Real := rValor;
IF xSwapWord THEN
    wReg0 := u.w[1];  wReg1 := u.w[0];
ELSE
    wReg0 := u.w[0];  wReg1 := u.w[1];
END_IF
IF xSwapByte THEN
    wReg0 := ROL(wReg0, 8);
    wReg1 := ROL(wReg1, 8);
END_IF
```

### E2.3 Usando no lugar dos blocos 1 e 4 da Parte 7

```
VAR
    fbVel  : FB_REAL_TO_WORDS;
    xSwapW : BOOL := FALSE;   // ajuste conforme a tabela
    xSwapB : BOOL := FALSE;
END_VAR

rSetPointRpm := FC_WORDS_TO_REAL(aHR[0], aHR[1], xSwapW, xSwapB);

fbVel(rValor := rVelAtualRpm, xSwapWord := xSwapW, xSwapByte := xSwapB);
aIR[0] := fbVel.wReg0;
aIR[1] := fbVel.wReg1;
```

`VAR_INPUT` é por onde a função recebe os valores de quem chama; `VAR` é rascunho interno que ninguém de fora enxerga.

### E2.4 Descobrir a ordem de um equipamento

- Mande **1500,5** do equipamento.
- No CODESYS online, veja os dois registradores em hexa e compare com a tabela.
- Ajuste `xSwapW` e `xSwapB` no online até `rSetPointRpm` mostrar 1500.5. São só quatro combinações.

Para treinar com o simulador: na aba IHM Modbus, mude **Ordem 32 bits** para "Palavra alta primeiro" (ABCD). O valor fica errado até `xSwapW := TRUE`.
