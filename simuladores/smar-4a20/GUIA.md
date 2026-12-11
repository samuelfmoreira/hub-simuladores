# Instrumentação 4–20 mA Smar (LD301 · TT301 · FY301)

Skid de aquecimento de água **TQ-101** em 3D, com instrumentos Smar da linha 301 (HART / 4–20 mA)
trocando dados com o CLP por **Modbus TCP**. Versão 1.3.0. Não tem dependências: só precisa do Node.js.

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
| `1` a `7` | vistas: Geral, Tanque, Vazão, Vapor, Bomba, Topo, Motor |
| `?` | primeiros passos |

O seletor **Imagem** tem Automática (alivia sozinha se o PC ficar abaixo de 24 quadros por segundo), Alta e Leve.

![Aula guiada](guia/14-aula.jpg)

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

A aba Instrumentos tem um multímetro ligado nos bornes do instrumento selecionado. A malha é a de sempre:
fonte de 24 Vcc, transmissor a 2 fios e a carga de 250 Ω do cartão do CLP.

| Medida | O que mostra |
|---|---|
| mA nos bornes **TEST** | a corrente da malha, sem abrir o circuito |
| V nos bornes **+ −** | 24 V menos a queda na carga. O transmissor precisa de 12 V |
| V na **carga de 250 Ω** | 1 a 5 V para 4 a 20 mA |

No FY301 a queda é a da impedância equivalente de 550 Ω (11 V a 20 mA).

![Multímetro](guia/13-multimetro.jpg)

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

## 9. O que é fiel e o que foi simplificado

| | |
|---|---|
| **De catálogo / manual** | correntes NE43 (3,6 · 3,8 · 20,5 · 21 mA), DAMP 0 a 128 s, funções do LD301, faixa 2 (±50 kPa) e spans mínimos, LCD de 4½ dígitos + 5 caracteres, orifícios Z e S sob a plaqueta, jumpers de ajuste local, árvore do LD301, itens do FY301, 3,8 mA mínimos e ação na falha do FY301, Pt100 −200 a 850 °C |
| **Do desenho** | motor: 28 peças do STEP, montadas pelas cotas do próprio desenho (assentos dos rolamentos, encostos das tampas) |
| **Calculado** | hidrostática com densidade da água pela temperatura, ΔP ∝ Q², balanço de massa e de energia |
| **Interpretado** | árvore do TT301 (segue o padrão da linha 301), tempo de 1,4 s por opção, mensagens `PROT` e `LOCK`, valores das falhas |
| **Simplificado** | auto setup do FY301 em ~24 s (o real leva cerca de 4 min); servo do FY301 reduzido a 1ª ordem; senha do TRIM, totalizador, PID interno, tabela de 16 pontos e HART digital não foram feitos |
| **Visual dos instrumentos** | detalhes tirados das listas de materiais e conexões dos manuais (1/2-14 NPT, 1/4-18 NPT, parafusos 7/16 UNF, manômetros 1/8 NPT, opções de pintura). As **fotos e os desenhos dimensionais não foram lidos**: a forma exata das peças é interpretação |
| **Escala** | 1 unidade = 1 m. Tanque, tubos e motor em medida real. As carcaças dos instrumentos foram **proporcionadas sem cota** (cerca de Ø 110 mm): os desenhos dimensionais dos manuais são imagens e não foram lidos |
| **Malha elétrica** | fonte de 24 Vcc e carga de 250 Ω são valores de exemplo; os 12 V mínimos, a proteção contra polaridade reversa e os 550 Ω do FY301 vêm dos manuais |

Fontes e valores em `docs/fontes.md`.

## 10. Abrir, guardar e restaurar

O que você altera (rede e parâmetros dos instrumentos) fica em `data/config.json`. A qualidade da imagem e o aviso de primeiros passos ficam no navegador.
O **Restaurar original** do HUB apaga a pasta e limpa o navegador (`?hubRestaurar=1`). **Padrão de fábrica** e **Ajuste rápido** mudam só os instrumentos.

## 11. Instalar fora do HUB

1. Instale o Node.js 18 ou mais novo (`INSTALAR.bat` confere). Não há `npm install`: o simulador não tem dependências e o three.js vai junto.
2. `INICIAR_SIMULADOR.bat` ou `node server.js`. Outra porta: `node server.js --http 3471`.
3. Testes do núcleo e do Modbus: `node tools/teste.js` (85 verificações).

## 12. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Aviso: o CLP recusou…" | a área não existe no CLP; crie-a ou ignore (fica em 0) |
| Válvulas não abrem com o CLP conectado | o CLP está mandando 0: abaixo de 3,8 mA o FY301 desliga. Em µA, mande de 4000 a 20000 |
| Vazão indicada "estranha" | FIT-102 em LINEAR: falta a função SQR |
| Nível lê menos com a água quente | é real: a densidade cai e a coluna pesa menos |
| A chave magnética não faz nada | plaqueta fechada, jumper em desabilitado ou proteção de escrita ligada |
| 3D lento | Imagem: leve. A vista Motor desenha um motor a mais |
| CLP de teste interno não sobe na 502 | o sistema reservou a porta; ele cai sozinho para `127.0.0.1:5020` e avisa no registro |
