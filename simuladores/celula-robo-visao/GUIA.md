# Célula robótica 3D guiada por Sistema de Visão

Uma célula de fim de linha de placas eletrônicas, em 3D, para programar como na fábrica: **a máquina fala
Modbus TCP** com o CLP e **a câmera (simulador Keyence CV-X480) fala EtherNet/IP** com o mesmo CLP.

![A célula em produção](guia/tela-geral.webp)

A célula fica dentro de um **galpão de fábrica**: recebe as peças da estação de montagem da Linha 07, tem a
eletrocalha e o ar comprimido descendo até ela, e em volta estão o porta-paletes, os quadros elétricos, a passarela
de pedestres e a doca. Dá para ver tudo isso de dentro, com o celular num óculos de **realidade virtual** (seção 11).

![Vista Fábrica: a estação de montagem entrega as placas à esteira da célula](guia/vista-fabrica.webp)

## 1. O que a célula faz

1. As placas chegam pela esteira **fora de posição**: deslocadas de lado e giradas alguns graus. Parte delas tem
   defeito (capacitor ausente, pino torto, LED errado, parafuso faltando, CI girado...).
2. A placa para sob a câmera. O CLP liga a iluminação e manda o **TRG1** ao CV-X480.
3. O CV-X480 fotografa **a mesma placa que está na esteira 3D** (mesma posição, mesmo ângulo, mesmo defeito),
   processa a imagem e devolve **OK/NG** e a posição **X, Y e ângulo**.
4. Placa **NG**: a esteira segue e a placa cai na caixa de refugo.
5. Placa **OK**: o CLP converte pixel em milímetro e escreve a **correção** nos registradores do robô. O robô pega a
   placa com a ventosa, gira para alinhar e encaixa no berço da bandeja.
6. Com 6 placas, o CLP pede a **troca da bandeja**.

O que torna a célula boa para aula: **o erro de lógica aparece na cena**.

| Se o CLP... | Na célula acontece |
|---|---|
| não mandar a correção do Sistema de Visão | a placa fica torta no berço, com contorno vermelho ("Mal encaixadas") |
| mandar a correção com sinal ou escala errados | a ventosa desce fora da placa e o robô entra em falha |
| disparar a câmera com a esteira ainda andando | a foto sai com a placa cortada e o CV-X dá NG |
| esquecer a iluminação | a foto sai escura e o CV-X dá NG |
| paletizar sem olhar o resultado | "NG na bandeja" (escape de qualidade) |
| deixar a placa boa passar direto | "Boa no refugo" (falso refugo) |
| repetir o mesmo berço | falha 104 do robô (berço ocupado) |

![Sem a correção do Sistema de Visão as peças ficam tortas no berço](guia/sem-correcao.webp)

## 2. Dois caminhos: demonstração pronta ou treinamento com o CLP

### Caminho 1: ⚡ Demonstração pronta (um clique, tudo simulado)

Para quando você só quer **ver a célula e a inspeção do Sistema de Visão funcionando**, sem programar nada.
Abra o cartão da célula e, se quiser a câmera de verdade, o cartão do CV-X480. Clique em **⚡ Demonstração pronta**,
na barra de cima. O botão faz tudo sozinho:

1. Coloca a célula no modo **CLP virtual**: um CLP já programado, dentro do simulador, com a mesma lógica do
   exemplo da seção 6.
2. No CV-X480, carrega o programa **048 CELULA_ROBO** e passa para **Run**.
3. Destrava a emergência, fecha a porta, volta o processo para os valores de fábrica e esvazia a célula.
4. "Aperta" o **LIGA**.
5. Abre a tela do CV-X **lado a lado** com o 3D, para você acompanhar cada inspeção.

Se o CV-X480 estiver fechado, a demonstração roda assim mesmo, com uma **inspeção interna** simplificada. Ao abrir
o cartão do CV-X480 depois, ele é preparado sozinho e passa a inspecionar de verdade.

Nesse caminho não há rede industrial: o CLP virtual lê os sensores e comanda a esteira, o robô e a bandeja por
dentro do simulador, e pede o disparo ao CV-X pela ligação entre os dois simuladores. Serve para demonstrar e para
conferir um programa do CV-X, não para treinar comunicação.

### Caminho 2: CLP real (o treinamento)

É o uso completo, como na fábrica. Você faz tudo:

| O que | Onde | Protocolo |
|---|---|---|
| Programa do CLP (sequência, intertravamentos, contagem) | CODESYS | |
| Esteira, sensores, robô, bandeja, sinaleiro, botões | célula 3D | **Modbus TCP** (a célula é o cliente; seção 4) |
| Disparo da câmera, OK/NG, posição X, Y e ângulo | CV-X480 | **EtherNet/IP** (seções 5 e 6) |
| Programa de inspeção, ferramentas e o que sai para o CLP | CV-X480 | |

Escolha **CLP real** na barra de cima, configure a conexão na aba Conexões e programe. A célula só obedece: sem
CLP conectado, todos os atuadores ficam desligados.

### Manual

O modo **Manual** liga cada atuador com um clique na aba Sinais. Serve para testar um sinal de cada vez.

## 3. A tela

| Parte | O que mostra |
|---|---|
| Barra de cima | **⚡ Demonstração pronta**, quem comanda (CLP virtual, CLP real ou Manual), estado do Modbus TCP e do CV-X480 (programa carregado, Run ou Setup) |
| Vistas | Geral, Câmera, Robô, Bandeja, Motor, Topo, Operador e **Fábrica** (a célula dentro da linha, com o galpão ao fundo). Arraste para girar, role para aproximar |
| Quadro **Câmera** | a última foto, OK/NG e a posição medida em pixels e em milímetros |
| Monitor dentro da célula | a mesma foto, como o monitor da máquina |
| Painel do operador | LIGA, DESLIGA, RESET, EMERGÊNCIA e a porta. Também dá para clicar nos botões e na porta no 3D |
| Indicadores | boas na bandeja, refugo correto, bandejas, peças por minuto e os quatro erros |
| **Tela do CV-X** | abre o simulador da câmera dentro da célula, em três tamanhos (veja abaixo) |
| **Painel** | abas Sinais, Conexões, Processo e Eventos. O **»** ao lado das abas oculta o painel; o botão Painel mostra de novo |
| Botão **–** de cada quadro | oculta aquele quadro e deixa só uma etiqueta pequena com o **+**, que mostra de novo. Tudo que fica por cima do 3D tem o seu: a barra de **Vistas**, a imagem da **Câmera**, os botões do **operador**, os **Indicadores**, o **aviso** amarelo e a faixa do espelho do óculos. Na Câmera e nos Indicadores, clicar no título faz o mesmo. O navegador lembra a escolha |
| **Limpar tela** (barra de cima) | oculta todos esses quadros de uma vez, para o 3D ficar livre. O botão vira **Mostrar quadros** e traz todos de volta |
| **Realidade virtual** (barra de cima) | abre a janela com o QR Code para o celular entrar na célula (seção 11) |

![Vista Câmera: a placa parada no campo da imagem, o robô esperando e a bandeja](guia/vista-camera.webp)

![Depois de Limpar tela: cada quadro vira uma etiqueta com o +, e o botão passa a se chamar Mostrar quadros](guia/tela-limpa.webp)

### A tela do CV-X junto com o 3D

O botão **Tela do CV-X** abre o simulador da câmera sem sair da célula. No título da tela do CV-X escolha:

| Tamanho | Para quê |
|---|---|
| **Lado a lado** | CV-X de um lado e a célula 3D do outro. Arraste a divisória do meio para dar mais espaço a um ou a outro |
| **Tela cheia** | o CV-X ocupa tudo, para programar ferramentas e saídas. A célula continua rodando por trás. Esc volta para lado a lado |
| **Janela** | janela solta sobre o 3D: arraste pelo título e redimensione pelo canto de baixo |

O navegador lembra o último tamanho usado. "outra aba" abre o CV-X numa aba separada, útil com dois monitores.

Se a tela do CV-X não abrir, a janela diz o motivo e o que fazer, e confere de novo a cada 3 segundos:

| A janela diz | O que fazer |
|---|---|
| **O simulador Keyence CV-X480 está parado** | no HUB, clique em **Iniciar** no cartão do Keyence CV-X480. A tela aparece sozinha |
| **O CV-X480 está iniciando…** | espere alguns segundos |
| **…não está instalado neste HUB** | instale o Keyence CV-X480 (1.2.0 ou mais novo) no HUB e inicie |
| **A tela do CV-X480 não respondeu** | fora do HUB: abra o CV-X480 e confira o endereço em **Painel › Conexões** |

Se o HUB abrir o CV-X480 numa porta diferente da 3061 (porque a 3061 estava ocupada), a célula descobre a porta nova sozinha e passa a usá-la.

![Lado a lado: o CV-X inspeciona a placa que está parada sob a câmera da célula](guia/tela-cvx.webp)

![Tela cheia: o programa 048 aberto para edição, com a célula rodando por trás](guia/tela-cvx-cheia.webp)

**Segurança.** A emergência e a porta cortam a esteira e o robô **na própria máquina**, mesmo que o CLP continue
mandando ligar, como um relé de segurança. O CLP recebe `EMERGENCIA_OK` e `PORTA_FECHADA` para saber o que houve.

![Porta aberta: o intertravamento parou a célula](guia/porta-aberta.webp)

## 4. Mapa Modbus TCP

A célula é o **cliente** e o CLP é o **servidor** (porta 502, ID 1). A cada ciclo (50 ms) a célula escreve tudo o
que é da máquina e lê tudo o que é do CLP. Os endereços abaixo são o padrão e podem ser mudados na aba Conexões.

![Aba Sinais: o mapa com os valores ao vivo](guia/aba-sinais.webp)

### Máquina → CLP: bits (coils, a célula escreve com FC15)

| Endereço | Sinal | Significado |
|---|---|---|
| 0 | `BT_LIGA` | botão LIGA (pulso de 0,4 s) |
| 1 | `BT_DESLIGA` | botão DESLIGA (pulso) |
| 2 | `BT_RESET` | botão RESET de falhas (pulso) |
| 3 | `EMERGENCIA_OK` | 1 = circuito fechado (normal), 0 = emergência acionada |
| 4 | `PORTA_FECHADA` | 1 = porta fechada |
| 5 | `S1_ENTRADA` | peça entrando na esteira |
| 6 | `S2_INSPECAO` | peça na estação da câmera |
| 7 | `S3_REFUGO` | peça no fim da esteira, indo para o refugo |
| 8 | `ROBO_PRONTO` | robô em repouso, sem falha, pronto para iniciar |
| 9 | `ROBO_EM_CICLO` | robô executando o ciclo |
| 10 | `ROBO_FIM_CICLO` | robô terminou; fica em 1 até `ROBO_INICIAR` cair |
| 11 | `ROBO_FALHA` | robô em falha (o código está em `ROBO_ETAPA`) |
| 12 | `ROBO_VACUO_OK` | vacuostato: peça presa na ventosa |
| 13 | `ROBO_ZONA_LIVRE` | robô fora da área da esteira e da câmera |
| 14 | `BANDEJA_PRONTA` | bandeja na posição de carga |

### CLP → Máquina: bits (entradas discretas, a célula lê com FC2)

| Endereço | Sinal | Significado |
|---|---|---|
| 0 | `ESTEIRA_LIGA` | motor da esteira |
| 1 | `ALIMENTADOR` | libera peças na entrada (uma a cada 290 mm de esteira) |
| 2 | `ILUMINACAO` | iluminação da câmera |
| 3 | `ROBO_HABILITA` | habilita o robô; se cair, o robô para onde está e continua quando voltar |
| 4 | `ROBO_INICIAR` | borda de subida inicia o ciclo com os valores dos registradores |
| 5 | `ROBO_RESET` | pulso que limpa a falha do robô |
| 6 | `BANDEJA_TROCAR` | borda de subida troca a bandeja |
| 7 | `LAMP_VERDE` | sinaleiro verde |
| 8 | `LAMP_AMARELA` | sinaleiro amarelo |
| 9 | `LAMP_VERMELHA` | sinaleiro vermelho |
| 10 | `SIRENE` | sirene |

### CLP → Máquina: palavras (input registers, a célula lê com FC4, INT com sinal)

| Endereço | Sinal | Unidade | Significado |
|---|---|---|---|
| 10 | `ROBO_POSICAO` | 1 a 6 | berço de destino |
| 11 | `ROBO_CORR_X` | 0,1 mm | correção da pega no sentido da esteira |
| 12 | `ROBO_CORR_Y` | 0,1 mm | correção da pega atravessada na esteira |
| 13 | `ROBO_CORR_ANG` | 0,1° | giro da ventosa para alinhar a placa |

### Máquina → CLP: palavras (holding registers, a célula escreve com FC16)

| Endereço | Sinal | Significado |
|---|---|---|
| 10 | `ROBO_ETAPA` | 0 repouso · 1 indo até a peça · 2 descendo · 3 vácuo · 4 subindo · 5 levando · 6 descendo no berço · 7 soltando · 8 subindo · 9 voltando · 101 não pegou a peça · 102 berço inválido · 103 sem bandeja · 104 berço ocupado |
| 11 | `PECAS_NA_BANDEJA` | berços ocupados na bandeja em carga |
| 12 | `VELOC_ESTEIRA` | velocidade real, em mm/s |

Os berços são numerados assim, vistos do lado do operador: **1 e 2** na fileira do fundo, **3 e 4** no meio,
**5 e 6** na frente; ímpar à esquerda, par à direita.

**Por que as palavras começam no 10.** Em alguns servidores Modbus (o do CODESYS, sem a opção de áreas de bits
separadas) os coils são os bits dos próprios registradores. Com os bits de 0 a 14 e as palavras a partir do 10,
um não escreve em cima do outro nos dois casos.

![Aba Conexões](guia/aba-conexoes.webp)

## 5. A câmera: CV-X480 por EtherNet/IP

Abra o cartão **Sistema de visão CV-X480** do HUB (versão **1.2.0** ou mais nova) junto com a célula.

1. No CV-X480, carregue o programa **048 CELULA_ROBO** e toque em **Ir p/ modo Execução** (Run).
2. Na barra da célula, o indicador **CV-X480** fica verde: `048 CELULA_ROBO · Run`.
3. No Painel do simulador do CV-X aparece o aviso **"Ligado à célula robótica 3D"**: a peça, a posição, o defeito
   e a iluminação passam a vir da célula.

Essa ligação entre os dois simuladores **não é um protocolo industrial**. Ela faz o papel do mundo físico: a
câmera estar apontada para a esteira. O resultado da inspeção só chega ao CLP pelo EtherNet/IP.

### Programa 048 CELULA_ROBO

| Ferramenta | O que confere | Bit de NG |
|---|---|---|
| T100 Posição da placa (centro) | acha a placa e mede X, Y e ângulo | 0005:bit1 |
| T101 Pinos do conector | conta os 8 pinos | 0004:bit2 |
| T102 Passo dos pinos | pino torto | 0004:bit3 |
| T103 LED verde | LED apagado ou de cor errada | 0004:bit4 |
| T104 Capacitor | capacitor ausente | 0004:bit5 |
| T105 Parafuso (canto) | parafuso faltando | 0004:bit7 |
| T106 CI na posição | CI montado girado | 0005:bit0 |

Julgamento geral: **0004:bit0 = NG**, **0004:bit1 = OK**.

| Bytes do assembly 100 | Dado | Formato |
|---|---|---|
| 48 a 51 | T100 Posição X (pixels) | DINT, valor x 1000 |
| 52 a 55 | T100 Posição Y (pixels) | DINT, valor x 1000 |
| 56 a 59 | T100 Ângulo (graus) | DINT, valor x 1000 |
| 60 a 63 | T100 Match % | DINT, valor x 1000 |
| 64 a 67 | T101 quantidade de pinos | DINT |
| 68 a 71 | T104 área do capacitor | DINT |

O handshake é o do guia do CV-X480: `TRG1` sobe → `ACK1` → `Result ready` → o CLP lê e liga o `Result ack` →
`Result ready` cai.

### De pixel para milímetro

A câmera vê **160 x 120 mm** em **640 x 480 pixels**: **0,25 mm por pixel**. O centro da imagem (320, 240) é o
ponto onde o robô pega quando a correção é zero. A imagem e a célula têm o mesmo sentido: X cresce no sentido
da esteira, Y cresce para o lado do operador, e o ângulo positivo é horário visto de cima.

```
correção X (mm) = (X medido − 320) × 0,25
correção Y (mm) = (Y medido − 240) × 0,25
ângulo (graus)  =  ângulo medido
```

Exemplo: o CV-X mede X = 312,7 px, Y = 264,9 px e −3,85°. Correção: X = −1,8 mm, Y = +6,2 mm, ângulo = −3,9°.
Nos registradores, em décimos: `ROBO_CORR_X = −18`, `ROBO_CORR_Y = 62`, `ROBO_CORR_ANG = −39`.

Tolerância do berço: **2 mm e 2°**. O programa 048 mede com erro abaixo de 0,25 mm e 0,1°.

### Outros produtos

Com o produto em "Automático" (aba Processo), a esteira passa a trazer o produto do programa carregado no CV-X:
043 embalagem com etiqueta, 044 e 048 placa, 045 bandeja de tampas, 046 blister, 047 flange. Só o **048** já
manda X, Y e ângulo na área de bytes. Nos outros, zere a variação de posição na aba Processo ou acrescente uma
ferramenta de posição e inclua os valores em Saída > EtherNet/IP. Os programas 041 e 042 não usam a peça da célula.

## 6. No CODESYS

### Modbus TCP (a célula)

1. No dispositivo Ethernet do CLP, acrescente um **Modbus TCP Slave Device** (servidor), porta **502**.
2. Quantidades para usar tudo: **16 coils**, **16 entradas discretas**, **16 holding registers** e **16 input registers**.

   > **Não é obrigatório criar todos os endereços.** Se o CLP tiver menos coils, entradas ou registradores do que o simulador usa (ou nenhum de uma área), o simulador troca só os que existem: os outros ficam em 0 (desligado) e o log avisa uma vez, por exemplo *"O CLP não tem todos os coils que o simulador usa (0 a 8): existem só até o 3"*. A conexão continua. Crie só o que o seu programa usa.

3. No **I/O Mapping**, ligue uma variável com nome próprio a cada endereço das tabelas da seção 4. No servidor do
   CODESYS, o que o cliente **escreve** (coils e holding registers) chega ao programa como **entrada**, e o que o
   cliente **lê** (entradas discretas e input registers) sai do programa como **saída**.
4. Na célula: modo **CLP real**, aba **Conexões**, IP do CLP (**192.168.100.10** na rede do HUB, ou 127.0.0.1 se
   o CODESYS Control roda no mesmo PC), porta 502, **Conectar ao CLP**. O indicador Modbus TCP fica verde e mostra
   os ciclos por segundo.

Se aparecer "endereço não existe no CLP", aumente as quantidades do passo 2 ou ajuste os endereços na aba Conexões.

### EtherNet/IP (a câmera)

Siga a seção "No CODESYS" do guia do CV-X480: EDS `Keyence_5005_0102.eds`, dispositivo **CV_X400_Series** no IP
da câmera (192.168.100.25), RPI 20 ms, multiplicador de timeout x64. A área de bytes começa no byte 48 do
assembly 100: com a entrada em %IB0, X é o **%ID12**, Y o **%ID13** e o ângulo o **%ID14**.

### Exemplo em texto estruturado

É a mesma lógica do CLP virtual e do CLP de teste (`clp-logica.js`), escrita em ST. São duas sequências: a da
**linha** (esteira e câmera) e a do **robô** (robô e bandeja). Assim a esteira já traz e inspeciona a próxima
placa enquanto o robô leva a anterior.

```iecst
VAR_GLOBAL
    // ---- Modbus: Máquina -> CLP (coils 0 a 14) ----
    BT_LIGA, BT_DESLIGA, BT_RESET     : BOOL;
    EMERGENCIA_OK, PORTA_FECHADA       : BOOL;
    S1_ENTRADA, S2_INSPECAO, S3_REFUGO : BOOL;
    ROBO_PRONTO, ROBO_EM_CICLO, ROBO_FIM_CICLO, ROBO_FALHA : BOOL;
    ROBO_VACUO_OK, ROBO_ZONA_LIVRE, BANDEJA_PRONTA         : BOOL;
    // ---- Modbus: CLP -> Máquina (entradas discretas 0 a 10) ----
    ESTEIRA_LIGA, ALIMENTADOR, ILUMINACAO          : BOOL;
    ROBO_HABILITA, ROBO_INICIAR, ROBO_RESET        : BOOL;
    BANDEJA_TROCAR                                 : BOOL;
    LAMP_VERDE, LAMP_AMARELA, LAMP_VERMELHA, SIRENE : BOOL;
    // ---- Modbus: CLP -> Máquina (input registers 10 a 13) ----
    ROBO_POSICAO, ROBO_CORR_X, ROBO_CORR_Y, ROBO_CORR_ANG : INT;
    // ---- EtherNet/IP: CV-X480 ----
    Vis_ResultReady : BOOL;    // assembly 100, byte 0 bit 3
    Vis_READY1      : BOOL;    // byte 1 bit 0
    Vis_ACK1        : BOOL;    // byte 2 bit 0
    Vis_RUN         : BOOL;    // byte 3 bit 3
    Vis_NG          : BOOL;    // byte 4 bit 0
    Vis_OK          : BOOL;    // byte 4 bit 1
    Vis_PosX        : DINT;    // bytes 48..51 (%ID12)  X em pixels x 1000
    Vis_PosY        : DINT;    // bytes 52..55 (%ID13)  Y em pixels x 1000
    Vis_Angulo      : DINT;    // bytes 56..59 (%ID14)  graus x 1000
    Vis_TRG1        : BOOL;    // assembly 101, byte 1 bit 0
    Vis_ResultAck   : BOOL;    // assembly 101, byte 0 bit 3
END_VAR
```

```iecst
PROGRAM PLC_PRG
VAR
    passoLinha  : INT;          // 0 parado, 10 traz, 20 acomoda, 30..33 câmera, 40..41 entrega ao robô, 90 e 95 falhas
    passoRobo   : INT;          // 0 livre, 10..12 ciclo do robô, 20..21 troca de bandeja
    passoAnt    : INT;
    tLinha      : TON;          // tempo no passo atual da linha
    tNg         : TP;           // sinaleiro vermelho por 1,5 s a cada NG
    tReset      : TP;           // pulso de reset do robô
    tPisca      : TON;
    pisca       : BOOL;
    bordaS2     : R_TRIG;
    seguranca   : BOOL;
    habilitado  : BOOL;         // liga com LIGA, cai com emergência ou porta
    pedidoParada: BOOL;
    visOk       : BOOL;
    visX, visY, visAng : REAL;
    contBandeja : INT;
    novoNg      : BOOL;
END_VAR

seguranca := EMERGENCIA_OK AND PORTA_FECHADA;
bordaS2(CLK := S2_INSPECAO);
tLinha(IN := (passoLinha = passoAnt), PT := T#1H);     // zera sozinho quando o passo muda
passoAnt := passoLinha;
novoNg := FALSE;

IF NOT seguranca THEN
    habilitado := FALSE;
    IF passoLinha <> 0 THEN
        passoLinha := 0; Vis_TRG1 := FALSE; Vis_ResultAck := FALSE;
    END_IF
END_IF
IF BT_DESLIGA THEN pedidoParada := TRUE; END_IF

// ================= LINHA: esteira + câmera =================
CASE passoLinha OF
0:  // parado
    ESTEIRA_LIGA := FALSE; ALIMENTADOR := FALSE; ILUMINACAO := FALSE;
    IF BT_LIGA AND seguranca AND NOT ROBO_FALHA THEN
        pedidoParada := FALSE; habilitado := TRUE;
        IF S2_INSPECAO THEN passoLinha := 20; ELSE passoLinha := 10; END_IF
    END_IF

10: // traz a próxima placa
    ESTEIRA_LIGA := TRUE; ALIMENTADOR := TRUE;
    IF pedidoParada THEN passoLinha := 0;
    ELSIF bordaS2.Q THEN passoLinha := 20; END_IF

20: // para e espera acomodar
    ESTEIRA_LIGA := FALSE;
    IF tLinha.ET >= T#400MS THEN passoLinha := 30; END_IF

30: // liga a luz; se sobrou resultado antigo, reconhece; dispara com a câmera pronta
    ILUMINACAO := TRUE;
    Vis_ResultAck := Vis_ResultReady;
    IF tLinha.ET >= T#120MS AND Vis_RUN AND Vis_READY1 AND NOT Vis_ResultReady THEN
        Vis_TRG1 := TRUE; passoLinha := 31;
    ELSIF tLinha.ET >= T#4S THEN passoLinha := 95; END_IF

31: // a câmera aceitou o trigger
    IF Vis_ACK1 THEN Vis_TRG1 := FALSE; passoLinha := 32;
    ELSIF tLinha.ET >= T#3S THEN Vis_TRG1 := FALSE; passoLinha := 95; END_IF

32: // resultado pronto: guarda e reconhece
    IF Vis_ResultReady THEN
        visOk  := Vis_OK AND NOT Vis_NG;
        visX   := DINT_TO_REAL(Vis_PosX) / 1000.0;
        visY   := DINT_TO_REAL(Vis_PosY) / 1000.0;
        visAng := DINT_TO_REAL(Vis_Angulo) / 1000.0;
        Vis_ResultAck := TRUE; passoLinha := 33;
    ELSIF tLinha.ET >= T#6S THEN passoLinha := 95; END_IF

33: // a câmera baixou o Result ready
    IF NOT Vis_ResultReady THEN
        Vis_ResultAck := FALSE; ILUMINACAO := FALSE;
        IF visOk THEN passoLinha := 40;
        ELSE novoNg := TRUE; passoLinha := 10; END_IF     // NG: a esteira leva para o refugo
    END_IF

40: // placa boa esperando o robô: escreve a correção e entrega
    IF ROBO_FALHA THEN passoLinha := 90;
    ELSIF passoRobo = 0 AND ROBO_PRONTO AND BANDEJA_PRONTA THEN
        // pixel -> mm: (medido - centro) x 0,25 ; registradores em décimos
        ROBO_CORR_X   := REAL_TO_INT((visX - 320.0) * 0.25 * 10.0);
        ROBO_CORR_Y   := REAL_TO_INT((visY - 240.0) * 0.25 * 10.0);
        ROBO_CORR_ANG := REAL_TO_INT(visAng * 10.0);
        ROBO_POSICAO  := contBandeja + 1;
        passoRobo := 10; passoLinha := 41;
    END_IF

41: // espera o robô tirar a placa da esteira
    IF ROBO_FALHA THEN passoLinha := 90;
    ELSIF ROBO_VACUO_OK AND ROBO_ZONA_LIVRE THEN passoLinha := 10; END_IF

90: // falha do robô: operador aperta RESET
    ESTEIRA_LIGA := FALSE; ALIMENTADOR := FALSE; ILUMINACAO := FALSE;
    ROBO_INICIAR := FALSE; passoRobo := 0;
    IF NOT ROBO_FALHA AND NOT tReset.Q THEN passoLinha := 10; END_IF

95: // a câmera não respondeu (está em Setup?)
    ILUMINACAO := FALSE; Vis_TRG1 := FALSE; Vis_ResultAck := FALSE;
    IF BT_RESET THEN passoLinha := 30; END_IF
END_CASE

// ================= ROBÔ e bandeja =================
CASE passoRobo OF
10: ROBO_INICIAR := TRUE; passoRobo := 11;
11: IF ROBO_FIM_CICLO THEN
        ROBO_INICIAR := FALSE; contBandeja := contBandeja + 1; passoRobo := 12;
    END_IF
12: IF NOT ROBO_FIM_CICLO THEN
        IF contBandeja >= 6 THEN passoRobo := 20; ELSE passoRobo := 0; END_IF
    END_IF
20: BANDEJA_TROCAR := TRUE;
    IF NOT BANDEJA_PRONTA THEN passoRobo := 21; END_IF
21: BANDEJA_TROCAR := FALSE;
    IF BANDEJA_PRONTA THEN contBandeja := 0; passoRobo := 0; END_IF
END_CASE

// ================= saídas gerais =================
tReset(IN := BT_RESET AND ROBO_FALHA, PT := T#500MS);
tNg(IN := novoNg, PT := T#1500MS);
tPisca(IN := NOT tPisca.Q, PT := T#500MS);
IF tPisca.Q THEN pisca := NOT pisca; END_IF

ROBO_HABILITA := habilitado;
ROBO_RESET    := tReset.Q;
LAMP_VERDE    := (passoLinha <> 0) AND (passoLinha < 90);
LAMP_AMARELA  := (passoLinha = 0 AND seguranca) OR (passoLinha = 95 AND pisca);
LAMP_VERMELHA := NOT seguranca OR (passoLinha = 90) OR tNg.Q;
SIRENE        := (passoLinha = 90) AND (tLinha.ET < T#2500MS);
```

O que a lógica cuida e vale mostrar em aula:

- **Borda do S2** (`R_TRIG`): depois de uma placa NG, o sensor continua em 1 até ela sair. Sem a borda, a
  esteira pararia de novo na mesma placa.
- **Tempo de acomodação** (passo 20): disparar antes da esteira parar corta a placa na foto.
- **Handshake completo** do robô (`ROBO_FIM_CICLO` cai só depois de `ROBO_INICIAR` cair) e da câmera
  (`Result ack`).
- **Habilitação**: depois de emergência ou porta aberta, o robô só volta com o botão LIGA.

## 7. Teste sem CODESYS

O `TESTAR.bat` (ou `node clp_teste.js`) faz o papel do CLP: abre um **servidor Modbus TCP** para a célula e um
**scanner EtherNet/IP** para o CV-X480, e roda a lógica da seção 6.

1. Abra a célula e o CV-X480 (programa 048, modo Run).
2. Feche o CODESYS Control, se ele estiver usando a porta 502, e rode o `TESTAR.bat`.
3. Na célula: modo **CLP real**, IP 127.0.0.1, porta 502, **Conectar ao CLP**. Aperte **LIGA**.
4. A janela do teste mostra cada inspeção e a correção enviada ao robô.

Responda **s** à pergunta "Rodar SEM a correção do Sistema de Visão?" para ver o efeito: as placas ficam tortas nos berços.

## 8. Atividades sugeridas

1. **Esteira e sensor.** Zere a variação (aba Processo) e a taxa de defeito. Parar a placa sob a câmera e contar.
2. **Câmera OK/NG.** Disparar o CV-X, separar: boa fica parada, NG segue para o refugo. Meta: zero em
   "Boa no refugo".
3. **Robô sem Sistema de Visão.** Com variação zero, paletizar as boas nos berços 1 a 6 e trocar a bandeja.
4. **Robô guiado.** Ligue a variação (8 mm e 8°). Ler X, Y e ângulo, converter e corrigir. Meta: zero em
   "Mal encaixadas".
5. **Segurança.** Tratar emergência e porta: parar, sinalizar e só voltar com LIGA.
6. **Produtividade.** Trazer e inspecionar a próxima placa enquanto o robô trabalha (`ROBO_ZONA_LIVRE`).
   Compare as peças por minuto.
7. **Diagnóstico.** Mostrar `ROBO_ETAPA` numa IHM e tratar as falhas 101 a 104.

![Aba Processo: variação de posição, taxa de defeito e velocidades](guia/aba-processo.webp)

## 9. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Indicador CV-X480 cinza, "não encontrado" | o cartão do CV-X480 não está aberto, ou o endereço na aba Conexões está errado |
| "versão antiga" | o CV-X480 aberto é anterior à 1.2.0: atualize pelo HUB |
| O CLP manda TRG1 e nada acontece | CV-X em Setup: toque em **Ir p/ modo Execução** |
| Todas as placas dão NG | iluminação desligada, disparo com a esteira andando, ou o programa do CV-X é de outro produto |
| Robô em falha 101 | a correção mandou a ventosa para fora da placa: confira sinal, escala (décimos) e o centro (320, 240) |
| Placas tortas no berço | a correção não está chegando: veja os valores na aba Sinais |
| Modbus "procurando o CLP" | servidor Modbus do CLP parado, IP ou porta errados, ou firewall |
| Modbus "endereço não existe" | o servidor tem menos coils ou registradores do que a célula usa |
| Realidade virtual: o celular não abre, a imagem não acompanha a cabeça ou vejo duas imagens | veja a tabela de problemas da seção 11 |

## 10. O que é simulado e o que não é

- A física é simplificada: movimentos com tempo fixo por distância, pega por vácuo decidida pela distância entre a
  ventosa e o centro da peça, encaixe decidido pela tolerância de 2 mm e 2°. Não há colisão entre robô e peças.
- O robô é o mesmo modelo CAD do simulador do scanner SZ-V, em escala de robô de bancada e sem marca de fabricante. Os eixos 1, 2, 3 e 5 se movem pela cinemática inversa, o eixo 6 gira a garra e o eixo 4 fica em zero.
- A tela 3D tem duas qualidades (Painel > Processo): **Alta**, com sombras de contato e brilho das luzes, e **Normal**, para computadores mais simples. Se a Alta ficar lenta, a célula troca sozinha para a Normal e avisa na aba Eventos.
- O robô é um bloco fechado, como um robô com programa pronto: o CLP manda o berço e a correção, e ele executa.
  Não se programa a trajetória.
- O trocador de bandejas também é um módulo fechado: o CLP pede a troca e espera `BANDEJA_PRONTA`.
- O braço do robô não aparece na foto: se o CLP disparar a câmera com o robô embaixo dela, a foto sai limpa.
- A imagem 3D da placa usa o mesmo gerador de imagens do CV-X480. Se o CV-X480 ganhar peças novas, a célula
  precisa ser atualizada junto.
- A ligação entre a célula e o CV-X480 é exclusiva dos simuladores e não existe na máquina real.
- O galpão é cenário: a estação de montagem, os quadros elétricos, o porta-paletes, a eletrocalha e o ar comprimido
  não funcionam nem trocam dados com o CLP. As placas aparecem dentro da entrada da esteira e as bandejas aparecem e
  somem nas pontas do transportador de roletes: não há o magazine de bandejas nem a máquina seguinte.
- Realidade virtual: as aproximações estão no fim da seção 11.
- O exemplo em ST foi escrito a partir da lógica em JavaScript que foi testada com Modbus TCP e EtherNet/IP reais
  entre os simuladores. **Ele não foi compilado nem testado no CODESYS**: confira nomes de tipos e temporizadores.
- Com o CODESYS real e com CLP físico, a célula ainda não foi testada.

## 11. Realidade virtual no celular

Com o celular num óculos de realidade virtual (tipo VR Box ou Cardboard), o aluno fica **dentro do galpão, ao lado
da célula**: a mesma célula da tela, se mexendo ao vivo, com as informações do processo em tempo real. Ele troca de
ponto de observação, anda pela fábrica e vê a última foto do Sistema de Visão em tamanho grande.

O celular **só observa**. Nada do que se faz de óculos comanda a célula: quem aperta LIGA, abre a porta ou programa
o CLP continua sendo quem está no computador. O treinamento com o CLP e o botão Demonstração pronta não mudam.

### O que precisa

- um celular com giroscópio (Android ou iPhone) e um óculos tipo VR Box. Sem óculos também funciona, pelo botão
  **Ver sem óculos**;
- o celular no **mesmo Wi-Fi** do computador do simulador;
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. No computador, clique em **Realidade virtual**, na barra de cima. Abre a janela com o QR Code.
2. Na janela, escolha como a pessoa vai comandar: **pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o QR Code e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado
   próprio. No Android: **Avançado** e depois **Continuar**. No iPhone: **Mostrar detalhes** e **visitar este site**.
   O aviso aparece uma vez por celular.
5. Espere as duas primeiras luzes ficarem verdes (ligado ao simulador e célula carregada) e toque em
   **Entrar com o óculos**. No iPhone, permita **Movimento e orientação** quando ele perguntar.
6. Deite o celular, encaixe no óculos e olhe em volta.
7. Para sair: toque na tela e escolha **Sair**.

![A janela do botão Realidade virtual: QR Code, endereço e a escolha do comando](guia/vr-janela-qr.webp)

![A tela de preparo no celular, antes de encaixar no óculos](guia/vr-preparo.webp)

![Dentro do óculos: uma imagem para cada olho. Aqui, da passarela de pedestres](guia/vr-dois-olhos.webp)

### Comando pelo olhar (sem nada na mão)

Olhe para os seus **pés**: aparece um menu com seis botões. Fique olhando um botão por **1 segundo** para escolher.
A barrinha verde do botão mostra o tempo. Levantar a cabeça fecha o menu.

| Botão | O que faz |
|---|---|
| **Próximo ponto** | leva ao próximo ponto de observação |
| **Painel** | mostra ou oculta o painel de informações, que fica à sua **esquerda** |
| **Andar** / **Parar** | anda para onde você olha (1,2 m/s) até escolher Parar |
| **Recentrar** | põe a célula de novo à sua frente |
| **Etiquetas** | mostra ou oculta as etiquetas sobre a célula (Sistema de Visão, Robô, Bandeja, Esteira) |
| **Foto** | mostra ou oculta a última foto do Sistema de Visão, que fica à sua **direita** |

![O menu do olhar, aos pés](guia/vr-menu.webp)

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

### Os pontos de observação

| Nº | Ponto | O que se vê |
|---|---|---|
| 1 | Passarela de pedestres, visão geral | a linha inteira: a estação de montagem, a célula e o galpão. É onde a pessoa começa |
| 2 | Posto do operador | a botoeira, a porta, o sinaleiro e o monitor, como o operador vê |
| 3 | Câmera do Sistema de Visão, de perto | agachado diante da câmera: a placa parando no campo da imagem, o flash e o robô |
| 4 | Robô e bandeja | do lado da saída: o robô colocando as placas nos berços |
| 5 | Entrada das placas | a ligação entre a estação de montagem e a esteira da célula |
| 6 | Por trás: controlador do robô | o armário do robô, os eletrodutos que descem da eletrocalha e o ar comprimido |
| 7 | Do alto | a 3,2 m, para entender o arranjo |

Andando, a pessoa não atravessa a célula, a estação de montagem, o guarda-corpo, o porta-paletes nem os quadros:
ela para e desliza ao longo deles, como numa visita à fábrica.

![Os sete pontos de observação e a planta do galpão](guia/vr-pontos.webp)

### O painel e a foto do Sistema de Visão

O **painel** (à esquerda do olhar) mostra quem comanda a célula (CLP virtual, CLP real ou Manual), o estado, o
produto, a velocidade da esteira, os berços ocupados, a etapa do robô, o resultado do Sistema de Visão (OK ou NG e a
correção em X, Y e ângulo) e a produção. Ele começa oculto.

A **foto** (à direita do olhar) é o mesmo desenho do monitor que está dentro da célula: programa, imagem, OK ou NG,
as ferramentas e os valores medidos. De longe o monitor da célula não se lê no óculos; por isso ele aparece grande.

Os dois ficam quase apagados quando se olha para a frente e acendem quando a cabeça vira para eles.

![O painel de informações, à esquerda do olhar](guia/vr-painel.webp)

![A última foto do Sistema de Visão, à direita do olhar](guia/vr-foto.webp)

### O espelho do óculos (para a turma acompanhar)

Quando alguém entra de óculos, aparece na barra de cima o botão **Ver o que o óculos vê**. Com ele, a tela do
computador (e o projetor) mostra ao vivo o que a pessoa está vendo. Uma faixa diz o ponto de observação e o comando.
Com dois ou mais óculos, a faixa tem uma lista para escolher qual mostrar. **Sair do espelho** devolve a câmera para
onde estava; clicar numa vista também sai.

![Espelho do óculos: a tela do computador mostra o que a pessoa de óculos vê](guia/vr-espelho.webp)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela (quando o computador tem mais de um); liberar a porta **8062** no firewall, rodando `LIBERAR_FIREWALL_VR.bat` como administrador. Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Usar o QR Code. No iPhone, permitir **Movimento e orientação** |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | na tela de preparo, Ajustes → **Distância entre as lentes** |
| A imagem está lenta ou o celular esquenta | Ajustes → **Imagem leve** |
| A janela diz que a realidade virtual não iniciou | a porta 8062 está em uso por outro programa; a janela mostra o motivo |
| A cena ficou escura de repente | o celular perdeu a imagem 3D (troca de aplicativo ou pouca memória). A página recarrega sozinha quando a imagem volta; toque em Entrar de novo |

### O que é aproximação na realidade virtual

- Não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela do celular (há ajuste
  manual).
- A cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera.
- O óculos mostra a célula com o atraso da rede. Esse atraso não foi medido numa rede Wi-Fi real.
- No celular a imagem não tem o acabamento da qualidade Alta da tela do computador (sombras de contato e brilho).
- Não há som.
- A realidade virtual usa a porta **8062** (a da tela mais 5000), em HTTPS, com um certificado gerado pelo próprio
  simulador e guardado na pasta `data/`.
