# Instrumentação 4–20 mA Smar (LD301 · TT301 · FY301)

Skid de aquecimento de água **TQ-101** em 3D, com instrumentos Smar da linha 301 (HART / 4–20 mA)
trocando dados com o CLP por **Modbus TCP**. Versão 1.5.0. Não tem dependências: só precisa do Node.js.

![Vista geral do skid](guia/01-geral.jpg)

## 1. O que tem

| TAG | Instrumento | Função | Sinal |
|---|---|---|---|
| LIT-101 | **LD301** flangeado | nível do tanque por pressão hidrostática | 4–20 mA → CLP |
| FIT-102 | **LD301** diferencial | vazão de água por ΔP em placa de orifício (raiz quadrada) | 4–20 mA → CLP |
| TIT-103 | **TT301** + Pt100 | temperatura da água | 4–20 mA → CLP |
| FY-104 | **FY301** | posicionador da válvula de água LV-104 | CLP → 4–20 mA |
| FY-105 | **FY301** | posicionador da válvula de vapor TV-105 | CLP → 4–20 mA |
| ZT-104 / ZT-105 | retorno de posição | posição real das hastes | 4–20 mA → CLP |
| B-101 / M-101 | motor de indução trifásico | bomba de descarga e agitador | discretas |

A linha 301 não tem Ethernet: no campo ela é 4–20 mA + HART (as versões 302 e 303 são Foundation Fieldbus e
Profibus PA). Aqui o simulador faz o papel do **cartão analógico remoto**: transforma cada corrente em um
registro de 16 bits e entrega ao CLP por Modbus TCP.

### A planta

O skid fica dentro de um galpão, montado como no campo:

- **tanque** em inox com boca de visita, plaqueta e **visor de nível** de vidro (o costado é opaco; o **Raio-X** mostra a água, a serpentina e o agitador);
- **plataforma de acesso** com piso gradeado, guarda-corpo e escada marinheiro com gaiola;
- **estações de controle**: cada válvula de controle tem bloqueio antes e depois e um **bypass**;
- linha de água em verde, linha de vapor com **isolamento térmico**, faixas com o fluido e o sentido;
- filtro Y, manômetros, válvula de retenção no recalque, purgador, suportes de tubulação;
- **eletrocalha** com os **eletrodutos** de cada instrumento e motor, e a linha de **ar de instrumento** com filtro-regulador para cada posicionador;
- **painel local PL-101** com IHM, sinaleiros, botões e sirene; bomba centrífuga com acoplamento protegido;
- sinalização de segurança, extintor, lava-olhos e canaleta de drenagem.

## 2. Primeiros passos (5 minutos)

1. Abra o simulador pelo HUB (ou `INICIAR_SIMULADOR.bat`, endereço `http://localhost:3470`).
2. Clique em **⚡ Ajuste rápido (demonstração)**: os instrumentos ficam comissionados e o CLP virtual liga o processo.
3. Mexa em **Consumo** e veja a malha de nível reagir na **Tendência**.
4. Clique em um instrumento no 3D: a câmera vai até ele e a aba **Instrumentos** abre.
5. Abra a aba **Aula** para a aula guiada: 8 passos, cada um prepara a cena e faz uma pergunta.

| Atalho | O que faz |
|---|---|
| `P` | esconde ou mostra o painel lateral |
| `R` | rótulos |
| `X` | Raio-X |
| `T` | tendência |
| `1` a `8` | vistas: Geral, Tanque, Vazão, Vapor, Bomba, Topo, Motor, Painel |
| `H` | oculta ou mostra tudo o que fica por cima do 3D |
| `?` | primeiros passos |

O seletor **Imagem** tem Automática (alivia sozinha se o PC ficar abaixo de 24 quadros por segundo), Alta e Leve.

![Aula guiada](guia/14-aula.jpg)

### O painel local PL-101 funciona no 3D

Clique na vista **Painel** (tecla `8`). Os comandos da porta são os mesmos da aba Operação e respondem no próprio 3D:

| Comando | Como age |
|---|---|
| **LIGA** (verde, marca `I`) e **DESLIGA** (vermelho, marca `O`) | botões de impulso de 22 mm: valem enquanto você segura o clique, e o atuador afunda |
| **EMERGÊNCIA** | cogumelo com trava: um clique aperta e ele fica; outro clique gira e solta |
| Sinaleiros | Operação, Alarme (pisca), Bomba B-101 e Agitador M-101, com a lente escura quando apagados |
| IHM | mostra nível, vazão, temperatura, as duas válvulas e os motores; escreve `FALHA` quando a corrente sai da faixa NE43 |
| Tomadas de medição | um par (vermelho e preto) por sinal analógico, para medir 1 a 5 V com o multímetro |

O que você aperta no 3D aparece na aba Operação, e o que aperta na aba aparece no 3D: é o mesmo sinal indo ao CLP.

![Painel local no 3D](guia/15-painel-3d.jpg)

## 3. Mexer no instrumento como no real

Os orifícios do ajuste local ficam **sob a plaqueta de identificação**, no topo da carcaça.

![Instrumento com a plaqueta fechada](guia/05-instrumento-plaqueta-fechada.jpg)

1. **Clique na plaqueta**: ela gira no parafuso e descobre os orifícios **Z** e **S**.
2. **Clique em Z**: a chave magnética entra no orifício **e fica lá**. O instrumento entra no menu e as
   opções vão passando sozinhas, uma a cada 1,4 s.
3. Quando aparecer a opção que você quer, **clique na chave para retirar**. O menu para nela.
4. **Clique em S** para atuar na opção (entrar no ramo, gravar). Retire a chave.
5. Nos valores (▲ e ▼), a chave **mantida em S** incrementa cada vez mais rápido. Depois vá com Z até `SAVE` e atue com S.
6. Sem chave por 90 s, o instrumento volta à monitoração.

Vale o mesmo no 3D e no frontal da aba Instrumentos: os dois estão sempre iguais.

![Chave magnética no orifício Z](guia/06-chave-em-z.jpg)

### O instrumento, peça por peça

O modelo segue o hardware: carcaça de dois compartimentos com **tampas rosqueadas de ressaltos** e parafuso de trava,
visor na tampa da frente, **plaqueta** no topo, conexões elétricas de 1/2 NPT dos dois lados (uma com bujão),
parafuso de aterramento externo e plaqueta de TAG em inox.

- **LD301:** célula capacitiva entre dois **flanges ovais** com quatro parafusos passantes, válvulas de dreno/purga e tomadas a 54 mm. O FIT-102 tem **manifold de 3 vias** e fica num pedestal de 2" com suporte em L e grampo U. O LIT-101 tem o flange de nível aparafusado no bocal do tanque.
- **TT301:** montado no poço com niple e união.
- **FY301:** carcaça sobre o transdutor pneumático, com dois manômetros, conexões de ar, respiro, suporte na torre da válvula e o tubo de cobre da saída até o atuador.

**Pintura da carcaça:** escolha na aba Instrumentos entre as opções do código de pedido (azul segurança, azul RAL 5010, cinza Munsell N 6,5, bege), para ficar igual ao instrumento que você tem na bancada.

### Jumpers (no Configurador)

| Jumper | Efeito |
|---|---|
| Ajuste local **simples** (de fábrica) | Z por 2 s = **zero com referência**; S por 2 s = **span com referência**. Sem menu. |
| Ajuste local **completo** | libera a árvore de menus |
| Ajuste local **desabilitado** | as chaves não fazem nada |
| **Proteção de escrita** | nada é alterado, nem pelo configurador |

### Árvores do ajuste local

- **LD301:** `SIMUL` (4, 8, 12, 16, 20 mA fixos) · `CONF` → `LCD_1`, `LCD_2`, `RANGE` (`UNIT`, `ZERO`, `SPAN`, `LRV`, `URV`, `DAMP`), `FUNCT` (`LINEAR`, `SQR`, `SQR3`, `SQR5`) · `TRIM` → `ZTRIM` · `QUIT`
- **TT301:** `SIMUL` · `CONF` → `LCD_1`, `LCD_2`, `RANGE`, `SENS` (2, 3 ou 4 fios), `BURN` (HIGH ou LOW) · `QUIT`
- **FY301:** `SP %` · `MODE` · `CHAR` (Lin, EP50, HY) · `AIR_T` · `SETUP` · `TR` · `TIME` · `KP` · `QUIT`

![Frontal do instrumento](guia/07-frontal.jpg)

## 4. A malha 4–20 mA (NAMUR NE43)

| Corrente | Significado |
|---|---|
| 0 mA | malha aberta (fio rompido) |
| 3,6 mA | alarme de falha, baixa |
| 3,8 mA | saturação inferior |
| 4,0 a 20,0 mA | medição (0 a 100 %) |
| 20,5 mA | saturação superior |
| 21,0 mA | alarme de falha, alta |

O FY301 precisa de **3,8 mA** para funcionar. Abaixo disso ele desliga e a mola leva a válvula à posição de falha.

![Posicionador FY301 na válvula de vapor](guia/08-posicionador.jpg)

### Multímetro: a malha elétrica

A aba Instrumentos tem um multímetro ligado no instrumento selecionado. A malha é a de sempre:
fonte de 24 Vcc, transmissor a 2 fios e a carga de 250 Ω do cartão do CLP.

| Medida | Onde ficam as pontas | O que mostra |
|---|---|---|
| mA | bornes **TEST** do instrumento | a corrente da malha, sem abrir o circuito |
| V | bornes **+ −** do instrumento | 24 V menos a queda na carga. O transmissor precisa de 12 V |
| V na carga | tomadas de medição do **painel** | 1 a 5 V no resistor de 250 Ω, para 4 a 20 mA |

No FY301 a queda é a da impedância equivalente de 550 Ω (11 V a 20 mA), e a terceira medida é o retorno de
posição (ZT) nas tomadas do painel: 1 V = fechada, 5 V = aberta.

![Multímetro](guia/13-multimetro.jpg)

### Medir no 3D

Clique em **Medir no 3D** (ou, com o instrumento selecionado, clique na tampa de trás dele):

1. a tampa traseira desrosqueia e aparece a borneira, com os bornes `+`, `−` e `TEST`;
2. o multímetro vem para o lado do instrumento e as pontas vão aos bornes da medida escolhida;
3. clique no **seletor** do multímetro para trocar a medida: as pontas mudam de borne;
4. na medida de 1 a 5 V o multímetro vai para a porta do painel, preso pelo ímã da alça, nas tomadas daquele sinal.

O visor do multímetro 3D mostra o mesmo valor do multímetro da aba. **Guardar o multímetro** fecha a tampa.

![Multímetro nos bornes TEST](guia/16-multimetro-3d-bornes.jpg)

![Multímetro nas tomadas do painel](guia/17-multimetro-3d-painel.jpg)

## 5. Peças por dentro: Raio-X e o motor de indução

O **Raio-X** (tecla `X`) deixa as carcaças translúcidas:

- **LD301:** o diafragma sensor entre as duas placas fixas da célula capacitiva (ele se move com a pressão), a placa eletrônica e a borneira;
- **válvulas:** a sede e o obturador subindo com a haste, e o diafragma do atuador;
- **motores:** rotor, gaiola e enrolamento dentro da carcaça.

![Raio-X no transmissor](guia/12-raio-x.jpg)

### O motor de indução

A bomba B-101 e o agitador M-101 usam o mesmo motor: trifásico, gaiola de esquilo, 28 itens, do desenho
`motor_inducao_gaiola_explodido.step`. O eixo e o ventilador giram quando o CLP liga o motor.

![Bomba B-101 com o motor](guia/02-bomba-motor.jpg)

O botão **Motor** leva a uma bancada com o motor sozinho. O controle **Vista explodida** separa as peças
como no desenho, com os balões numerados e a legenda.

![Motor em vista explodida](guia/04-motor-explodido.jpg)

## 6. Missões e os dois caminhos

- **⚡ Ajuste rápido (demonstração):** tudo pronto, com o CLP virtual controlando nível e temperatura.
- **Padrão de fábrica (treinamento):** os instrumentos voltam de fábrica e as **missões** da aba Operação conferem o trabalho:

| Missão | O que fazer |
|---|---|
| LIT-101 | faixa 0 a 2500 mmH2O (de fábrica o URV está no limite do sensor, 5099) |
| FIT-102 | faixa 0 a 2500 mmH2O **e função SQR** (sem a raiz, a vazão indicada fica errada) |
| TIT-103 | faixa 0 a 100 °C e sensor a **3 fios** (a 2 fios o cabo soma cerca de 3 °C) |
| FY-104 e FY-105 | executar o **SETUP** (sem ele a válvula não fecha nem abre 100 %) |
| CLP da rede | conectar e trocar dados sem área recusada |
| Regime | nível entre 1,0 e 2,0 m, sem alarme, por 60 s |

![Aba Operação com as missões](guia/11-operacao.jpg)

## 7. Falhas para diagnóstico

Aba Instrumentos → **Falhas (instrutor)**.

| Falha | O que o aluno vê |
|---|---|
| Fio da malha rompido | 0 mA, display apagado, 0 V nos bornes |
| Polaridade invertida | 0 mA, display apagado, −24 V nos bornes (o instrumento é protegido) |
| Fonte da malha fraca (14 V) | a corrente não passa de 8 mA: faltam os 12 V nos bornes |
| Falha do sensor / Pt100 aberto | 3,6 ou 21 mA, `SFAIL` ou `BURN` piscando |
| Deriva de zero | leitura deslocada; corrige-se com `ZTRIM` com o processo em zero |
| Tomada de impulso entupida | leitura congelada |
| Mau contato na borneira (TT301) | cerca de 4 °C a mais |
| Falta de ar (FY301) | válvula na posição de falha, `FAIL` no visor |
| Haste emperrada (FY301) | o retorno ZT não acompanha o comando |

## 8. Mapa de dados e passo a passo no CODESYS

O simulador é **cliente**; o CLP é **servidor** (Unit ID 1, porta 502).

| Função | Endereços | Sentido | Sinais |
|---|---|---|---|
| FC15 · coils | 0 a 4 | máquina → CLP | BT_LIGA, BT_DESLIGA, EMERGENCIA, LSHH_101, LSLL_101 |
| FC16 · holding registers | 0 a 4 | máquina → CLP | LIT-101, FIT-102, TIT-103, ZT-104, ZT-105 |
| FC2 · discrete inputs (ou FC1) | 10 a 14 | CLP → máquina | BOMBA_B101, AGITADOR_M101, LAMP_OPERACAO, LAMP_ALARME, SIRENE |
| FC4 · input registers (ou FC3) | 0 a 1 | CLP → máquina | FY-104, FY-105 |

**Criar todos os endereços é opcional.** Se o CLP tiver menos endereços do que o simulador usa (ou nenhum de uma
área), o simulador troca só os que existem: os outros ficam em 0, aparece um aviso no registro de eventos e a
conexão continua.

Formato do registro analógico (aba Rede): `µA` (4000 a 20000, padrão) ou contagem `0…27648`, `0…30000`,
`0…32767`, `0…4095` (4 mA = 0, 20 mA = fundo de escala, INT com sinal).

1. No CODESYS, adicione um **Modbus TCP Slave Device** na Ethernet do CLP.
2. Dimensione as áreas: 5 holding registers, 2 input registers; marque *Discrete Bit Areas* para ter coils e discrete inputs.
3. Importe `docs/GVL_SIM.st` e confira os endereços `AT` com o I/O Mapping do seu projeto.
4. Use `docs/PRG_TQ101.st` como referência (escala, NE43, dois PI e intertravamentos) numa tarefa de 100 ms.
5. No simulador, aba **Rede**: IP do CLP, porta 502, **Conectar**.

![Aba Rede](guia/10-rede.jpg)

A aba **Malhas** mostra, ao vivo, a corrente e o registro de cada sinal.

![Aba Malhas](guia/09-malhas.jpg)

**Sem CLP à mão:** na aba Rede, o botão **CLP de teste interno** sobe um servidor Modbus TCP de verdade com a lógica
de referência (em `127.0.0.2:502`; se o sistema recusar, em `127.0.0.1:5020`) e já conecta nele.
O `TESTAR.bat` faz o mesmo em um processo separado, na porta 5020.

## Treino sem CLP externo: S7-1200 virtual e Ladder

É uma opção a mais. A comunicação com o CLP de verdade por Modbus TCP continua igual, com os mesmos endereços e programas.
O CLP lê os transmissores Smar em 4–20 mA, comanda os dois posicionadores FY301 e liga a bomba e o agitador.

O botão verde **S7-1200 virtual · Ladder** abre um quadro elétrico dentro do simulador, com fonte PM 1207, CPU 1212C, módulo SM 1234 (4 entradas e 2 saídas analógicas), bornes, relés e canaletas. O aluno passa os cabos, mede com o multímetro e faz o programa ali mesmo.

![Quadro aberto, com a janela que mostra o lado de fora da tampa](guia/clpv-tampa.jpg)

### Passo a passo

1. Clique em **S7-1200 virtual · Ladder**. Ele assume o comando do processo.
2. Na aba **Painel e ligação**, clique num borne (ponto azul). O cabo sai dele e acompanha o mouse. Clique no outro borne: o cabo entra na canaleta e chega com ilhós e anilha escrita.
3. Não sabe o que ligar? Na lista da direita, **Guiar** mostra um fio de cada vez e o porquê. **Ligar tudo certo** monta tudo.
4. Para tirar um cabo, clique nele.
5. Na aba **Programa Ladder**, carregue um programa pronto ou monte o seu. Verde conduz, azul tracejado não conduz.
6. Aperte os botões na tampa e veja o processo responder.
7. Para voltar ao CLP de verdade, clique em **CLP externo**, no alto.

### A tampa do painel

As botoeiras e os sinaleiros ficam na tampa, e o fio passa pela dobradiça até os blocos de contato atrás dela.

- **Porta** mostra a tampa fechada, de frente. Os botões se apertam com o mouse.
- **Fechar porta** e **Abrir porta** mexem nela.
- **Botões da tampa**, com o quadro aberto, abre uma janela com o lado de fora da tampa, ao vivo. Dá para apertar os botões e ver o CLP ao mesmo tempo. Arraste pelo título; **Fechar** esconde.

![Tampa fechada, com botoeiras e sinaleiros](guia/clpv-porta.jpg)

### Multímetro

1. Clique em **Multímetro**. Ele fica na mão, na frente da câmera, e dá para arrastar.
2. Clique num borne: vai a ponta vermelha. Clique em outro: vai a preta. O visor mostra a tensão.
3. Clique num **fio** do laço 4–20 mA para usar o alicate de miliampère, sem abrir o circuito.

![Multímetro medindo a tensão nos bornes do transmissor](guia/clpv-multimetro.jpg)

### Vista 2D

A mesma ligação, de frente. Dá para arrastar de um borne até o outro. O multímetro também funciona aqui.

![A mesma ligação na vista 2D](guia/clpv-2d.jpg)

### Onde liga cada coisa

| Dispositivo | O que é | Tipo | Onde fica | Endereço |
|---|---|---|---|---|
| LIT-101 | Transmissor de nível LD301 | entrada 4–20 mA | no campo | %IW96 |
| FIT-102 | Transmissor de vazão LD301 | entrada 4–20 mA | no campo | %IW98 |
| TIT-103 | Transmissor de temperatura TT301 | entrada 4–20 mA | no campo | %IW100 |
| ZT-104 | Posição da LV-104 | entrada 4–20 mA | no campo | %IW102 |
| ZT-105 | Posição da TV-105 | entrada 4–20 mA | no campo | reserva |
| FY-104 | Posicionador FY301 da água (LV-104) | saída 4–20 mA | no campo | %QW96 |
| FY-105 | Posicionador FY301 do vapor (TV-105) | saída 4–20 mA | no campo | %QW98 |
| B1 | Liga | entrada digital | na tampa | %I0.0 |
| B2 | Desliga | entrada digital | na tampa | %I0.1 |
| S0 | Emergência | entrada digital | na tampa | %I0.2 |
| LSHH | Chave de nível muito alto | entrada digital | no campo | %I0.3 |
| LSLL | Chave de nível muito baixo | entrada digital | no campo | %I0.4 |
| K1 | Relé da bomba B-101 | saída digital | no quadro | %Q0.0 |
| K2 | Relé do agitador M-101 | saída digital | no quadro | %Q0.1 |
| H1 | Operação | saída digital | na tampa | %Q0.2 |
| H2 | Alarme | saída digital | na tampa | %Q0.3 |
| HA | Sirene | saída digital | na tampa | %Q0.4 |

### Entrada e saída analógica

| Corrente | Palavra no CLP |
|---|---|
| 4 mA | 0 |
| 12 mA | 13824 |
| 20 mA | 27648 |
| fio partido (abaixo de 1,185 mA) | 32767 |

### Programas prontos

- **1. Partida com selo e emergência** B1 liga, B2 e a emergência desligam. O sinaleiro verde faz o selo.
- **2. Ler nível e temperatura (entradas analógicas)** NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal.
- **3. Nível liga e desliga (sem PID)** Abaixo de 50 % a LV-104 abre toda; acima de 60 % fecha. É o controle on-off, com histerese.
- **4. Skid completo (dois PID e alarmes)** Partida, escalas, falhas NE43, intertravamentos e os PID de nível e temperatura.

![Programa Ladder com a monitoração ligada](guia/clpv-ladder.jpg)

### Exercícios (o simulador confere sozinho)

1. **Ligue o laço do LIT-101.** Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.
2. **Ligue os outros transmissores.** FIT-102 e TIT-103, cada um no seu canal.
3. **Ligue os dois posicionadores.** AQ 0 no FY-104 e AQ 1 no FY-105, com os retornos no 0M e no 1M.
4. **Ligue o comando e as chaves de nível.** B1, B2, S0, LSHH, LSLL, os relés e os sinaleiros.
5. **Mostre o nível em %.** NORM_X e SCALE_X em %IW96. O valor tem de bater com o visor do LIT-101.
6. **Partida com selo.** B1 liga o sinaleiro verde, que continua aceso depois de soltar o botão.
7. **Feche a malha de nível.** Com o PID, o nível fica a menos de 2 % do set point por 20 s.
8. **Feche a malha de temperatura.** O segundo PID segura a temperatura a menos de 2 °C do set point por 20 s. Use a velocidade 10× se quiser.
9. **Alarme de fio partido.** Solte um fio do LIT-101: %IW96 vai a 32767 e o sinaleiro vermelho tem de acender.

### O que é simplificado neste modo

- O editor é parecido com o TIA Portal, mas não é ele.
- O PID_Compact não tem autoajuste e roda no próprio Main. No TIA ele fica num OB cíclico.
- SCALE_X e as contas trabalham em Real.
- No quadro, os bornes do SM 1234 estão em duas fileiras.
- O quadro foi modelado com as medidas dos manuais, não com o CAD do fabricante. O multímetro é genérico.
- A realidade virtual do celular não mexe neste quadro.

## 9. Realidade virtual no celular

Com o celular num óculos tipo VR Box, o aluno fica **dentro do galpão**, ao lado do skid, vendo tudo ao vivo.
Neste simulador o óculos também **mexe**: pelo olhar, usa a chave magnética dos instrumentos Smar e os três comandos do painel local.

**O que precisa:** celular com giroscópio, óculos tipo VR Box (ou Cardboard) e o celular no **mesmo Wi-Fi** do PC. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Como entrar

1. Na tela do simulador, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC.
3. Em **O que o óculos pode fazer**, deixe marcado para o aluno usar a chave magnética e o painel. Desmarcado, o óculos só observa.
4. Aponte a câmera do celular para o QR Code e abra o endereço.
5. O celular avisa que **a conexão não é particular**. É esperado (o certificado é do próprio simulador). Android: **Avançado** e **Continuar**. iPhone: **Mostrar detalhes** e **visitar este site**. No iPhone, permita **Movimento e orientação**.
6. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos.

![Janela do QR Code](guia/18-vr-janela-qr.jpg)

![Tela de preparo no celular](guia/19-vr-preparo.jpg)

![Os dois olhos](guia/20-vr-dois-olhos.jpg)

### Menu do olhar (sem nada na mão)

Olhe para os seus pés: aparece o menu. Ficar olhando um botão por 1 segundo escolhe.

| Botão | O que faz |
|---|---|
| Próximo ponto | leva ao ponto de observação seguinte |
| Painel | liga ou oculta o painel de informações (fica à esquerda; começa oculto) |
| Andar / Parar | anda para onde você olha, até escolher Parar |
| Recentrar | põe o equipamento de novo à sua frente |
| Etiquetas | liga ou oculta as etiquetas com TAG, corrente e valor |
| Raio-X | carcaças translúcidas: célula capacitiva, placas, obturador e rotor |

![Menu do olhar](guia/21-vr-menu.jpg)

### Pelo teclado e mouse do computador

Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça de quem está de óculos continua girando a câmera; o computador só anda, vira o corpo e clica. Serve para quem está sentado, com o óculos no rosto e a mão no teclado.

| No computador | O que faz |
|---|---|
| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |
| ← e → | vira o corpo 30° por toque (segurando, repete) |
| V | meia-volta, sem precisar virar a cadeira |
| Espaço | clica no que está na mira |
| Enter | próximo ponto |
| C | abre e fecha a mesa de comandos |
| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |

Enquanto a cabeça está virando, o mouse não vira o corpo: o rosto manda. Comandando pelo computador, olhar não aciona nada: só o clique. O botão **Configurar teclas e mouse** troca as teclas.

**Mesa de comandos:** os botões do equipamento dentro do óculos, em qualquer ponto. Pelo computador, tecla **C**. Pelo olhar, baixar um pouco a cabeça e ficar olhando **Comandos**. O que a pessoa aperta lá é apertado na tela do PC, de verdade.

### Mexer nos instrumentos pelo olhar

Vá com **Próximo ponto** até um instrumento. Ao lado dele aparecem o **visor ampliado** e três botões:

1. olhe para **Girar plaqueta**: a plaqueta gira e descobre os orifícios;
2. olhe para **Chave em Z**: a chave magnética entra em Z e as opções passam no visor;
3. quando chegar a opção que você quer, olhe para **Tirar de Z** (meio segundo basta);
4. olhe para **Chave em S** para atuar, e para **Tirar de S** para soltar;
5. **Fechar plaqueta** tira a chave e cobre os orifícios.

É o mesmo ajuste local da seção 3: a chave **fica** no orifício até ser tirada. O visor ampliado fica no meio para você ler enquanto usa a chave.

![Chave magnética em Z, pelo olhar](guia/22-vr-instrumento.jpg)

### Painel local pelo olhar

No ponto **Painel local PL-101**, olhe para **LIGA**, **DESLIGA** ou **EMERGÊNCIA** por 1 segundo. Um anel verde em volta da mira mostra o tempo.
LIGA e DESLIGA dão um pulso; a EMERGÊNCIA trava, e olhar de novo solta.

![Painel local pelo olhar](guia/23-vr-painel.jpg)

### Pontos de observação

| Nº | Ponto | Altura dos olhos |
|---|---|---|
| 1 | Frente do skid, visão geral | a sua |
| 2 | Painel local PL-101 | a sua |
| 3 | Vazão: FIT-102 (LD301) | 2,20 m (o instrumento fica no alto da tubulação) |
| 4 | Válvula de água: FY-104 (FY301) | 1,66 m |
| 5 | Nível: LIT-101 (LD301) | 1,05 m (agachado, ao pé do tanque) |
| 6 | Temperatura: TIT-103 (TT301) | 1,93 m |
| 7 | Válvula de vapor: FY-105 (FY301) | 2,86 m (linha de vapor, no alto) |
| 8 | Bomba B-101 e motor | a sua |

### Espelho do óculos

Com alguém de óculos, aparece na tela do PC o botão **Ver o que o óculos vê**. A turma acompanha pelo projetor.
A faixa diz o ponto, o comando e se o Raio-X ou a plaqueta estão abertos lá dentro.

![Espelho do óculos na tela do PC](guia/24-vr-espelho.jpg)

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar as portas 3470 e 8470 no firewall (`INSTALAR.bat`). Possível causa: a rede isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | a página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | é esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| Os botões do instrumento não aparecem | a caixa **O que o óculos pode fazer** está desmarcada na tela do PC, ou você está a mais de 0,9 m do instrumento |
| A janela diz que a realidade virtual não iniciou | a porta 8470 está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela;
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- os botões do olhar e o visor ampliado são um recurso de aula (de óculos não há mão para segurar a chave);
- nos pontos altos e no agachado a pessoa é posta na altura dos olhos de quem trabalharia ali; não há escada nem andaime desenhados;
- o óculos mostra o estado com o atraso da rede (não medido em Wi-Fi real).

## 10. O que é fiel e o que foi simplificado

| | |
|---|---|
| **De catálogo / manual** | correntes NE43 (3,6 · 3,8 · 20,5 · 21 mA), DAMP 0 a 128 s, funções do LD301, faixa 2 (±50 kPa) e spans mínimos, LCD de 4½ dígitos + 5 caracteres, orifícios Z e S sob a plaqueta, jumpers de ajuste local, árvore do LD301, itens do FY301, 3,8 mA mínimos e ação na falha do FY301, Pt100 −200 a 850 °C |
| **Do desenho** | motor: 28 peças do STEP, montadas pelas cotas do próprio desenho (assentos dos rolamentos, encostos das tampas) |
| **Calculado** | hidrostática com densidade da água pela temperatura, ΔP ∝ Q², balanço de massa e de energia |
| **Interpretado** | árvore do TT301 (segue o padrão da linha 301), tempo de 1,4 s por opção, mensagens `PROT` e `LOCK`, valores das falhas |
| **Simplificado** | auto setup do FY301 em ~24 s (o real leva cerca de 4 min); servo do FY301 reduzido a 1ª ordem; senha do TRIM, totalizador, PID interno, tabela de 16 pontos e HART digital não foram feitos |
| **Visual dos instrumentos** | detalhes tirados das listas de materiais e conexões dos manuais (1/2-14 NPT, 1/4-18 NPT, parafusos 7/16 UNF, manômetros 1/8 NPT, opções de pintura). As **fotos e os desenhos dimensionais não foram lidos**: a forma exata das peças é interpretação |
| **Escala** | 1 unidade = 1 m. Tanque, tubos e motor em medida real. As carcaças dos instrumentos foram **proporcionadas sem cota** (cerca de Ø 110 mm): os desenhos dimensionais dos manuais são imagens e não foram lidos |
| **Tubulação, válvulas e bomba** | flanges, furação e prisioneiros pela ASME B16.5 classe 150; cotas principais da bomba pela ISO 2858 (65-40-160); face a face das válvulas pelas normas usuais. Corpos fundidos, castelos e atuadores são modelados por código, sem marca |
| **Galpão** | cobertura, parede da frente com portão e parede da direita aparecem só para quem está **dentro** do galpão (de fora, tapariam a vista da tela do PC). São cenário: não vêm de projeto |
| **Painel e multímetro** | botões e sinaleiros de 22 mm em tamanho real, marcas `I` e `O` conforme IEC 60417. O multímetro é genérico (não é um modelo de catálogo). A **disposição dos bornes** `+`, `−` e `TEST` na borneira e as **tomadas de medição** na porta do painel são interpretação didática |
| **Malha elétrica** | fonte de 24 Vcc e carga de 250 Ω são valores de exemplo; os 12 V mínimos, a proteção contra polaridade reversa e os 550 Ω do FY301 vêm dos manuais |

Fontes e valores em `docs/fontes.md`.

## 11. Abrir, guardar e restaurar

O que você altera (rede e parâmetros dos instrumentos) fica em `data/config.json`. A qualidade da imagem e o aviso de primeiros passos ficam no navegador.
O **Restaurar original** do HUB apaga a pasta e limpa o navegador (`?hubRestaurar=1`). **Padrão de fábrica** e **Ajuste rápido** mudam só os instrumentos.

## 12. Instalar fora do HUB

1. Instale o Node.js 18 ou mais novo (`INSTALAR.bat` confere). Não há `npm install`: o simulador não tem dependências e o three.js vai junto.
2. `INICIAR_SIMULADOR.bat` ou `node server.js`. Outra porta: `node server.js --http 3471`.
3. Para a realidade virtual, o `INSTALAR.bat` pergunta se pode liberar no firewall as portas **3470** (tela) e **8470** (celular, HTTPS). Outra porta para o celular: variável `SIM_VR_PORT`; `SIM_SEM_VR=1` desliga.
4. Testes: `node tools/teste.js` (núcleo e Modbus, 85 verificações) e `node tools/teste-rede.js` (rede e realidade virtual, 18 verificações). O `TESTAR.bat` roda os dois.
5. As figuras deste guia saem do próprio simulador: `tools/gerar-prints.py` (01 a 17) e `tools/teste-vr.py` (18 a 24, realidade virtual). `tools/fotos-vr.py` gera a planta e a vista de cada ponto de observação, para conferir.

## 13. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Aviso: o CLP recusou…" | a área não existe no CLP; crie-a ou ignore (fica em 0) |
| Válvulas não abrem com o CLP conectado | o CLP está mandando 0: abaixo de 3,8 mA o FY301 desliga. Em µA, mande de 4000 a 20000 |
| Vazão indicada "estranha" | FIT-102 em LINEAR: falta a função SQR |
| Nível lê menos com a água quente | é real: a densidade cai e a coluna pesa menos |
| A chave magnética não faz nada | plaqueta fechada, jumper em desabilitado ou proteção de escrita ligada |
| 3D lento | Imagem: leve. A vista Motor desenha um motor a mais |
| CLP de teste interno não sobe na 502 | o sistema reservou a porta; ele cai sozinho para `127.0.0.1:5020` e avisa no registro |
