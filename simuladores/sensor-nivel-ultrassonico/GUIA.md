# Sensor ultrassônico VEGA: guia passo a passo

Um tanque com transmissor ultrassônico de nível (dados do VEGASON 61) que entrega 4–20 mA. No CLP você recebe a contagem do nível, faz a escala e programa os alarmes.

## Para quem é

Para quem vai **programar o CLP**. O processo foi feito enxuto de propósito: **uma variável**, a entrada analógica do nível. Não há bomba nem válvula para comandar: você mexe no nível pela Bancada do simulador e o seu programa lê, calcula e sinaliza.

Onde os alarmes aparecem é escolha sua. Você pode tratá-los só dentro do CLP, ou ligar o **retorno do CLP** e ver cinco sinaleiros e uma IHM no painel 3D do simulador, comandados pelo seu programa.

O simulador também funciona **sem CLP**, para a aula sobre o sensor: tempo de voo, zona morta, eco falso, temperatura e espuma.

![Tela do simulador com o CLP de demonstração ligado](guia/tela-geral.png)

## O processo em uma página

| Elemento | O que faz | Sinal | Variável |
| --- | --- | --- | --- |
| Tanque TQ-01 | 3,00 m do sensor até o fundo; 100 % calibrado em 2,50 m | — | — |
| Transmissor LT-01 | Mede a distância até o líquido por ultrassom e entrega corrente | 4–20 mA, 2 fios | `LT01_Bruto` |
| Cartão analógico do CLP | Converte a corrente em contagem de 15 bits | 0–32767 | `%IW0` |
| Sinaleiros H1 a H5 (opcional) | Acendem com o que o seu programa mandar | 5 saídas digitais | `LALL_01`, `LAL_01`, `LAH_01`, `LAHH_01`, `Falha_LT01` |
| IHM do painel | Sem retorno: mostra o valor enviado pelo transmissor. Com retorno: o nível que o seu programa calculou | registrador | `Nivel_Pct` (opcional) |

Números que valem decorar:

- **4 mA = 0 = 0 %** e **20 mA = 32767 = 100 %**.
- **3,8 mA = −410**: abaixo disso é falha do transmissor ou cabo rompido, não é tanque vazio.
- **Cabo rompido = 0 mA = −8192**.
- Zona morta do sensor: **0,25 m**. Feixe: **11°**. Velocidade do som a 20 °C: **343,4 m/s**.

## Como o sinal viaja

![Cadeia do sinal, do tanque ao painel](guia/cadeia-sinal.svg)

Com 1,000 m no tanque: o sensor mede 2,000 m de distância (tempo de voo de 11,65 ms), a calibração transforma em 40,0 %, a saída vai a 10,40 mA e o cartão analógico entrega **13107** em `%IW0`. O seu programa desfaz a conta (13107 ÷ 32767 × 100 = 40,0 %). Se o retorno do CLP estiver ligado, ele devolve 4000 em `%QW0`, porque o `Nivel_Pct` viaja multiplicado por 100.

Duas pegadinhas de campo que o simulador reproduz:

1. **22 mA não é detectável neste cartão.** O A/D satura em 32767 com 20 mA. Se o modo de falha do transmissor for 22 mA (ou 20,5 mA), o CLP lê 32767 e conclui "tanque cheio". Por isso o modo de falha de fábrica, **< 3,6 mA**, é o seguro aqui: ele dá -922, bem abaixo de −410.
2. **Nível baixo não é falha.** Tanque vazio dá 0, nunca um número negativo grande. Só trate como falha o que estiver abaixo de −410.

## Mapa de dados

O simulador é o **cliente** Modbus TCP e o CLP é o **servidor**. Uma variável por sinal, sem vetores. Cada tabela Modbus conta a partir de 0.

| Variável | Sentido | Tipo | Tabela Modbus | Endereço | Clássico | CODESYS | Escala | O que é |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `LT01_Bruto` | simulador → CLP | INT | holding register (FC16) | 0 | 40001 | `%IW0` | 1 | Nível LT-01, contagem do A/D: 0–32767 = 4–20 mA = 0–100 % (negativo abaixo de 4 mA; cabo rompido = −8192) |
| `LALL_01` | CLP → simulador | BOOL | discrete input (FC2) | 0 | 10001 | `%QX0.0` | 1 | Alarme de nível muito baixo (sinaleiro H1) |
| `LAL_01` | CLP → simulador | BOOL | discrete input (FC2) | 1 | 10002 | `%QX0.1` | 1 | Alarme de nível baixo (sinaleiro H2) |
| `LAH_01` | CLP → simulador | BOOL | discrete input (FC2) | 2 | 10003 | `%QX0.2` | 1 | Alarme de nível alto (sinaleiro H3) |
| `LAHH_01` | CLP → simulador | BOOL | discrete input (FC2) | 3 | 10004 | `%QX0.3` | 1 | Alarme de nível muito alto (sinaleiro H4) |
| `Falha_LT01` | CLP → simulador | BOOL | discrete input (FC2) | 4 | 10005 | `%QX0.4` | 1 | Falha do transmissor ou do laço 4–20 mA (sinaleiro H5) |
| `Nivel_Pct` | CLP → simulador | REAL | input register (FC4) | 0 | 30001 | `%QW0` | × 100 | Nível calculado pelo CLP em % (Modbus: × 100; 4000 = 40,00 %). É o que a IHM do painel mostra |

Só a primeira linha é obrigatória. As outras seis são o **retorno do CLP**, que você liga ou desliga na aba CLP (veja a próxima seção).

## Sinaleiros no painel: o retorno do CLP (opcional)

Na aba **CLP** há a chave **Sinaleiros no painel (retorno do CLP)**. Ela vale só para a sua sessão e fica gravada.

| Chave | O que o simulador faz | O que o CLP precisa ter | No painel 3D |
| --- | --- | --- | --- |
| Desligada (padrão) | Só escreve o `LT01_Bruto`. Não lê nada | 1 holding register | Sem sinaleiros. A IHM mostra o valor que o transmissor envia (%, mA e contagem) |
| Ligada | Escreve o `LT01_Bruto` e lê os 5 sinaleiros e o `Nivel_Pct` | 1 holding, 1 input register e 8 discrete inputs | Cinco sinaleiros, e a IHM passa a mostrar o `Nivel_Pct` calculado pelo seu programa |

Use desligada quando os alarmes ficam só no CLP (lâmpadas na visualização do CODESYS, por exemplo). Use ligada quando quiser ver o resultado no painel do simulador ou cumprir as missões de alarme. O botão **Ligar CLP de demonstração** liga a chave sozinho.

## Parametrizar pelo módulo do transmissor

Na aba **Bancada** fica o **módulo de visualização e configuração**, com o visor e as quatro teclas do aparelho. Os menus, os números e os nomes seguem o plano de menus do guia rápido do VEGASON 61 (51852-PT) e o capítulo 6 do manual (28775).

![Módulo na tela de medição](guia/modulo-medicao.png)

| Tecla | Na tela de medição | Num menu | Editando um valor |
| --- | --- | --- | --- |
| **[OK]** | Abre o menu principal | Entra no item; num parâmetro, começa a edição | Salva o valor |
| **[->]** | Troca a apresentação do valor | Vai para o próximo item | Vai para a próxima casa |
| **[+]** | — | — | Muda o dígito ou a opção |
| **[ESC]** | — | Volta um nível | Cancela sem salvar |

Valor que não for confirmado com [OK] não é salvo. Segurar [+] ou [->] por mais de 1 s muda continuamente. Depois de 60 minutos sem tecla, o visor volta sozinho para a tela de medição.

O mesmo módulo está na tampa do sensor, na cena 3D. Clique em **Câmera → Visor** (ou no quadro de detalhe do sensor, no canto) e use as teclas com o mouse, direto no aparelho. É a mesma tela da Bancada: o que você faz em um aparece no outro.

![O módulo na tampa do sensor, na cena 3D](guia/visor-3d.png)

### Calibrar (menus 1.1 e 1.2)

![Calibrar mín. em edição](guia/modulo-calibrar.png)

1. [OK] abre o menu principal. Com **Ajuste básico** marcado, [OK] de novo: aparece **1.1 Calibrar mín.**
2. [OK] começa a edição da porcentagem. [->] escolhe a casa, [+] muda o dígito, [OK] salva. O cursor passa para a distância.
3. Digite a distância em m(d) do sensor até o fundo (tanque vazio) e salve com [OK]. No TQ-01: **0.00 % = 3.000 m(d)**.
4. [->] vai para **1.2 Calibração Máx.** Repita: **100.00 % = 0.500 m(d)**. O nível máximo tem de ficar abaixo da zona morta (0,25 m).

A linha pequena embaixo, à direita, é a distância que o sensor está medindo agora. O nível atual não interfere: a calibração pode ser feita com o tanque vazio.

### Supressão de sinais falsos (menu 4.1)

1. Menu principal → **Serviço** → [OK]: aparece **4.1 Supressão de sinais de interferência**, "Alterar agora?".
2. [OK] → **Criar novo** → [OK].
3. Digite a **distância real** do sensor até a superfície do produto e confirme com [OK].

Todos os ecos que estiverem antes dessa distância são gravados como falsos. Faça com o nível baixo. **Cuidado:** o visor sugere a distância que o sensor está medindo, e com um obstáculo no feixe esse valor já é o do obstáculo. Se você informar uma distância grande demais, o próprio nível é gravado como sinal falso e a medição se perde (E013). Para desfazer: 4.1 → **Apagar**.

### Saída de corrente (menu 4.3)

![Saída de corrente](guia/modulo-corrente.png)

[OK] percorre os quatro campos, um de cada vez: curva característica (4-20 ou 20-4 mA), modo de falha (Manter valor, 20.5 mA, 22 mA, < 3.6 mA), corrente mínima (3.8 ou 4 mA) e corrente máxima (20 ou 20.5 mA).

### Simulação (menu 4.4)

![Simulação em curso](guia/modulo-simulacao.png)

Força a saída para testar o laço e a escala no CLP sem mexer no processo. [OK] em "Iniciar a simulação?", escolha **Percentual** ou **Corrente**, ajuste o valor e confirme. Com 50 %, o transmissor manda 12,00 mA e o CLP lê 16384. [ESC] encerra. Sem tecla por 10 minutos, ela termina sozinha.

### Reset (menu 4.5)

"Selecionar reset?" → **Reset**, **Ajuste de fábrica** ou **Indicador de valor de pico** → confirmar. O Reset devolve a calibração para **0 % = 5,000 m(d)** e **100 % = 0,000 m(d)**: o tanque passa a indicar um nível errado e precisa ser calibrado de novo. Idioma, iluminação e modo HART não mudam.

### Diagnóstico (menus 3.1 a 3.4)

![Curva do eco no visor](guia/modulo-curva.png)

Valores de pico (distância e temperatura mínimas e máximas), segurança de medição em dB com o status do dispositivo, e a curva do eco ou a curva de sinais falsos, escolhida em 3.3.

### Plano de menus

| Nº | No visor (português) | No visor (inglês) |
| --- | --- | --- |
| **1** | **Ajuste básico** | **Basic adjustment** |
| 1.1 | Calibrar mín. | Min. adjustment |
| 1.2 | Calibração Máx. | Max. adjustment |
| 1.3 | Produto | Medium |
| 1.4 | Forma do reservatório | Vessel form |
| 1.5 | Atenuação | Damping |
| 1.6 | Curva de linearização | Linearisation curve |
| 1.7 | TAG do sensor | Sensor-TAG |
| **2** | **Display** | **Display** |
| 2.1 | Valor exibido | Displayed value |
| 2.2 | Unidade de leitura | Display unit |
| 2.3 | Escalação | Scaling |
| 2.4 | Iluminação | Backlight |
| **3** | **Diagnóstico** | **Diagnostics** |
| 3.1 | Indicador de valor de pico | Peak value indicator |
| 3.2 | Segurança de medição | Meas. reliability |
| 3.3 | Seleção de curva | Curve selection |
| 3.4 | Curva do eco | Echo curve |
| **4** | **Serviço** | **Service** |
| 4.1 | Supressão de sinais de interferência | False signal suppression |
| 4.2 | Ajuste avançado | Extended setting |
| 4.3 | Saída de corrente | Current output |
| 4.4 | Simulação | Simulation |
| 4.5 | Reset | Reset |
| 4.6 | Unidade de calibração | Unit of measurement |
| 4.7 | Idioma | Language |
| 4.8 | SIL | SIL |
| 4.9 | Modo operacional HART | HART mode |
| 4.10 | Copiar dados do sensor | Copy sensor data |
| 4.11 | PIN | PIN |
| **5** | **Info** | **Info** |
| 5.1 | Tipo de dispositivo | Instrument type |
| 5.2 | Data de calibração | Date of manufacture |
| 5.3 | Última alteração através do PC | Last change using PC |
| 5.4 | Características do sensor | Sensor characteristics |

### Lista de parâmetros

"No simulador" é o valor com que a sessão começa, já comissionada para o TQ-01. "Depois do Reset" é a tabela do manual.

| Menu | Parâmetro | No simulador | Depois do Reset | Faixa ou opções | O que faz |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Min. adjustment (%) | 0,00 % | 0,00 % | 0,00 a 100,00 % | Porcentagem do ponto de mínimo |
| 1.1 | Min. adjustment (distância) | 3,000 m(d) | 5,000 m(d) | 0,000 a 5,000 m(d) | Distância que corresponde à porcentagem de mínimo (tanque vazio) |
| 1.2 | Max. adjustment (%) | 100,00 % | 100,00 % | 0,00 a 100,00 % | Porcentagem do ponto de máximo |
| 1.2 | Max. adjustment (distância) | 0,500 m(d) | 0,000 m(d) | 0,000 a 5,000 m(d) | Distância que corresponde à porcentagem de máximo (tanque cheio) |
| 1.3 | Medium | Liquid | Liquid | Liquid · Solid: Powder/Dust · Solid: Granular/Pellets · Solid: Ballast/Pebbels | Tipo de produto (guardado; não muda a simulação) |
| 1.4 | Vessel form | Storage tank | não muda | Storage tank · Stilling tube · Open vessel · Stirred vessel · Silo · Bunker | Forma do reservatório (guardado; não muda a simulação) |
| 1.5 | Damping | 0 s | 0 s | 0 a 999 s | Filtro da medição, em segundos |
| 1.6 | Linearisation curve | Linear | Linear | Linear · Horiz. cylinder · Spherical tank | Converte nível em volume para tanque cilíndrico deitado ou esférico |
| 2.1 | Displayed value | Percent | Distance | Height · Distance · Current · Scaled · Percent · Lin. percent | O que o visor mostra na tela de medição |
| 2.2 | Display unit | m³ | não muda | m³ · l · m · (sem unidade) | Unidade do valor escalonado |
| 2.3 | Scaling 0 % | 0,0 | não muda | 0,0 a 9999,9  | Valor escalonado em 0 % |
| 2.3 | Scaling 100 % | 100,0 | não muda | 0,0 a 9999,9  | Valor escalonado em 100 % |
| 2.4 | Backlight | Switched off | não muda | Switched off · Switched on | Iluminação do visor |
| 4.2 | Extended setting | None | não muda | None · Quick level change | Variação rápida de nível (> 1 m/min): menos média, resposta mais rápida e mais ruído |
| 4.3 | Current output: characteristic | 4-20 mA | 4-20 mA | 4-20 mA · 20-4 mA | Sentido da saída |
| 4.3 | Current output: failure mode | < 3,6 mA | < 3,6 mA | < 3,6 mA · Manter valor · 20,5 mA · 22 mA | Corrente de saída quando não há valor de medição |
| 4.3 | Current output: min. current | 3,8 mA | 4 mA | 3,8 mA · 4 mA | Corrente mínima em operação |
| 4.3 | Current output: max. current | 20,5 mA | 20 mA | 20 mA · 20,5 mA | Corrente máxima em operação |
| 4.7 | Idioma | Português | não muda | Português · English | Idioma do visor: os textos em português seguem o guia rápido 51852-PT; os em inglês, o manual 28775-EN |
| 4.8 | SIL | Not activated | não muda | Not activated · Activated | Com SIL ativado, os modos de falha Hold value e 20.5 mA e o Multidrop ficam bloqueados |
| 4.9 | HART mode | Standard | não muda | Standard · Multidrop | Multidrop fixa a saída em 4 mA: a medição só sai pelo HART |
| — | Correção de temperatura | Ligada | não muda | Desligada · Ligada | Didático: no aparelho real é fixa, sempre ligada (não existe no menu) |

Se a calibração mín. e a máx. ficarem a menos de 10 mm uma da outra, o transmissor acusa **E017** (faixa de calibração muito pequena).

Para ir rápido em aula, a seção **Ajuste rápido (atalho do instrutor)** tem os principais parâmetros em campos diretos, sem passar pelos menus.

## Escalonamento na prática

![Corrente, contagem e porcentagem](guia/escala.png)

A conta do cartão analógico (feita pelo simulador):

```
LT01_Bruto = (I − 4) ÷ 16 × 32767
```

A conta do seu programa:

```
rPct := INT_TO_REAL(GVL_SIM.LT01_Bruto) / 32767.0 * 100.0;
```

Tabela de referência, conferida no simulador a 20 °C:

| Nível real | Distância D | Tempo de voo | Nível | Corrente | `LT01_Bruto` |
| --- | --- | --- | --- | --- | --- |
| 0,00 m | 3,00 m | 17,47 ms | 0 % | 4,00 mA | 0 |
| 0,25 m | 2,75 m | 16,02 ms | 10 % | 5,60 mA | 3277 |
| 0,50 m | 2,50 m | 14,56 ms | 20 % | 7,20 mA | 6553 |
| 1,00 m | 2,00 m | 11,65 ms | 40 % | 10,40 mA | 13107 |
| 1,25 m | 1,75 m | 10,19 ms | 50 % | 12,00 mA | 16384 |
| 2,00 m | 1,00 m | 5,82 ms | 80 % | 16,80 mA | 26214 |
| 2,25 m | 0,75 m | 4,37 ms | 90 % | 18,40 mA | 29490 |
| 2,50 m | 0,50 m | 2,91 ms | 100 % | 20,00 mA | 32767 |

Fora da faixa: 3,55 mA (modo de falha < 3,6 mA) = **-922**; 3,8 mA = **-410**; 0 mA = **-8192**; 20,5 mA e 22 mA = **32767** (saturado).

## Alarmes com histerese

![Enchendo e esvaziando o tanque com o programa de referência](guia/alarmes.png)

| Alarme | Liga | Desliga | Sinaleiro |
| --- | --- | --- | --- |
| `LAHH_01` muito alto | ≥ 90 % | < 88 % | H4 |
| `LAH_01` alto | ≥ 80 % | < 78 % | H3 |
| `LAL_01` baixo | ≤ 20 % | > 22 % | H2 |
| `LALL_01` muito baixo | ≤ 10 % | > 12 % | H1 |

Sem a histerese de 2 %, o alarme fica piscando quando o nível para em cima do limite. No gráfico, o tanque enche e esvazia a 0,10 m/s: o LAH liga em 80,2 % e só desliga em 77,8 %.

## Falhas: perda de eco e cabo rompido

![Corrente e Falha_LT01 durante a perda de eco e o cabo rompido](guia/falhas.png)

| Situação | O que o transmissor faz | O que chega no CLP | O que o programa deve fazer |
| --- | --- | --- | --- |
| Espuma densa (eco abaixo do limiar) | Segura o último valor por 4 s e depois mostra **E013** | 3,55 mA = -922 | `Falha_LT01` = 1, alarmes de nível apagados |
| Cabo do laço rompido | Apaga (dois fios: sem laço, sem alimentação) | 0 mA = -8192 | `Falha_LT01` = 1 |
| Modo de falha em 22 mA, sem eco | Mostra E013 e manda 22 mA | 32767 (saturado) | Não há como detectar: evite este modo neste cartão |

![Curva de eco e conta do transmissor em E013](guia/perda-de-eco.png)

## Como o sensor se comporta

| Situação na Bancada | O que acontece | O que o CLP enxerga |
| --- | --- | --- |
| Nível 0,80 m com obstáculo no feixe | O eco do tubo (a 1,20 m) chega antes: indicação presa em 1,80 m | 72 % fixos, sem falha. O CLP não tem como saber |
| O mesmo, com supressão de sinal falso | O limiar cobre o eco fixo: volta a 1,80 m | 72 % |
| 50 °C com a correção de temperatura desligada | Distância sai 5 % menor: erro de +101 mm com 1,00 m reais | 44,0 % em vez de 40,0 % |
| Nível 2,85 m (dentro da zona morta) | O eco some no pulso de emissão e o sensor agarra o 2º eco: indica 2,70 m | 100 % com o tanque quase transbordando |

![Eco falso: o obstáculo responde antes do líquido](guia/eco-falso.png)

Este é o motivo de a proteção contra transbordo usar uma chave de nível separada e de o 100 % ficar abaixo da zona morta.

## Parte 1: abrir o simulador e entrar na sua sessão

1. No HUB: **Dispositivos** → **Sensor ultrassônico VEGA** → **Iniciar**. Fora do HUB: clique duas vezes em `INICIAR_SIMULADOR.bat`.
2. A tela abre direto, sem pedir nada: cada navegador ganha sozinho uma sessão própria (Bancada 1, Bancada 2...), que fica lembrada nele.
3. Para dar um nome à sessão, trocar de sessão ou excluir uma, clique no chip **Sessão**, no topo.

![Janela do chip Sessão: renomear, criar outra ou trocar](guia/sessao.png)

**Vários alunos:** o professor inicia o simulador em um PC e os alunos abrem pelo navegador, no endereço que aparece na janela do simulador e no rodapé da tela de sessões (por exemplo `http://192.168.0.15:3320`). Cada navegador entra na sua sessão: o tanque, o transmissor e a conexão com o CLP são só dele. O limite é de 60 sessões.

Confira: o chip **Sessão** mostra o seu nome e o chip do transmissor mostra `LT-01 10,40 mA · 13107`.

Para a cena 3D ocupar a tela toda, clique em **Ocultar painel**, no topo. Dentro das abas, cada seção tem um botão **ocultar/mostrar**; a tela lembra a sua escolha.

## Parte 2: no CODESYS, a rede passo a passo

O botão **Comunicação com o CLP**, no topo da tela, tem este mesmo roteiro com os programas prontos para copiar.

![Assistente de comunicação com o CLP](guia/assistente.png)

1. **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
2. Botão direito em **Device** → **Add Device** → **Ethernet**. Na aba General, em **Interface**, escolha a placa de rede por onde o simulador chega: a do Wi-Fi ou do cabo em sala; no HUB, a **SIM-HUB (192.168.100.10)**.
3. Botão direito em **Ethernet** → **Add Device** → Modbus → **Modbus TCP Slave Device**. O CODESYS passa a ser o servidor.
4. Na configuração do Slave Device: **Slave Port 502** e **Holding Registers (%IW)** com 1 ou mais, endereço inicial 0. Só se for usar o retorno do CLP: **Input Registers (%QW)** com 1 ou mais, e marque **Discrete Bit Areas** com 8 ou mais **Discrete Inputs (%QX)**.
5. Desmarque o **Watchdog** do Slave Device, ou use 5000 ms. O simulador só reescreve o nível quando ele muda e uma vez por segundo.
6. **MainTask**: Cyclic, 20 ms. Em **Add Call**, primeiro `PRG_Modbus_IO`, depois o seu programa.

| Quem | IP | Papel |
| --- | --- | --- |
| CODESYS (CLP) | no HUB, **192.168.100.10** (o CODESYS na rede virtual SIM-HUB; o campo já vem com ele). Fora do HUB, o IP do PC onde o CODESYS roda | servidor Modbus TCP, porta 502 |
| Simulador | cliente, sem IP próprio | cliente Modbus TCP |

## Parte 3: as variáveis (GVL) e o mapeamento

Crie uma GVL chamada `GVL_SIM`. Os três arquivos também estão no cartão do HUB, em "Arquivos para o CLP".

```
(* GVL_SIM — uma variável por sinal, sem vetores. Os nomes são os mesmos da aba CLP do simulador.
   O PRG_Modbus_IO copia o %IW do "Modbus TCP Slave Device" para cá.
   As variáveis do bloco "retorno" só são lidas pelo simulador se a opção "Sinaleiros no painel (retorno do CLP)" estiver
   ligada na sessão. Se você vai usar os alarmes só dentro do CLP, o mapa inteiro é uma variável: LT01_Bruto. *)
VAR_GLOBAL
    (* ===== o simulador escreve, o CLP lê ===== *)
    (* entrada analógica                     Modbus holding  CODESYS *)
    LT01_Bruto  : INT;                    (* holding 0      %IW0     0..32767 = 4..20 mA = 0..100 %; negativo abaixo de 4 mA *)

    (* ===== retorno opcional: o CLP escreve, o simulador lê ===== *)
    (* sinaleiros do painel                  Modbus discrete CODESYS *)
    LALL_01     : BOOL;                   (* discrete 0     %QX0.0   alarme de nível muito baixo (H1)                        *)
    LAL_01      : BOOL;                   (* discrete 1     %QX0.1   alarme de nível baixo (H2)                              *)
    LAH_01      : BOOL;                   (* discrete 2     %QX0.2   alarme de nível alto (H3)                               *)
    LAHH_01     : BOOL;                   (* discrete 3     %QX0.3   alarme de nível muito alto (H4)                         *)
    Falha_LT01  : BOOL;                   (* discrete 4     %QX0.4   falha do transmissor ou do laço 4-20 mA (H5)            *)
    (* valor para a IHM                      Modbus input    CODESYS *)
    Nivel_Pct   : REAL;                   (* input 0        %QW0     nível em %, calculado no CLP (Modbus: x 100)            *)
END_VAR
```

O `PRG_Modbus_IO` copia cada endereço para a variável de mesmo nome, uma linha por sinal. Sem o retorno do CLP, só a linha do `LT01_Bruto` é necessária:

```
(* PRG_Modbus_IO — copia cada endereço do "Modbus TCP Slave Device" para a variável de mesmo nome da GVL_SIM, e de volta.
   Uma linha por sinal, na ordem da tabela da aba CLP. Chame no início da MainTask, antes do seu programa.
   Se o CODESYS mapear o dispositivo a partir de outro endereço (por exemplo %IW100), some esse início a todos os
   %IW/%QW (e o equivalente nos %QX). Confira os endereços na aba "Modbus TCP Slave Device I/O Mapping". *)
PROGRAM PRG_Modbus_IO

(* ===== entrada: holding register que o simulador escreve ===== *)
GVL_SIM.LT01_Bruto := WORD_TO_INT(%IW0);                       (* holding 0 *)

(* ===== retorno opcional: só é preciso com "Sinaleiros no painel (retorno do CLP)" ligado no simulador ===== *)
%QX0.0 := GVL_SIM.LALL_01;            (* discrete 0 *)
%QX0.1 := GVL_SIM.LAL_01;             (* discrete 1 *)
%QX0.2 := GVL_SIM.LAH_01;             (* discrete 2 *)
%QX0.3 := GVL_SIM.LAHH_01;            (* discrete 3 *)
%QX0.4 := GVL_SIM.Falha_LT01;         (* discrete 4 *)
%QW0 := INT_TO_WORD(REAL_TO_INT(GVL_SIM.Nivel_Pct * 100.0));   (* input 0, % x 100 *)
```

Se o CODESYS mapear o Slave Device a partir de outro endereço (veja a aba **Modbus TCP Slave Device I/O Mapping**), some esse início a todos os endereços.

## Parte 4: o programa em texto estruturado

Esta é a solução de referência. Tente escrever a sua antes de olhar.

```
(* PRG_Nivel — solução de referência: escala do LT-01, alarmes de nível com histerese e falha do transmissor.
   Usa só as variáveis nomeadas da GVL_SIM. Chame depois do PRG_Modbus_IO, na MainTask (cíclica, 20 ms).
   É o mesmo programa que o "CLP de demonstração" do simulador executa. *)
PROGRAM PRG_Nivel
VAR
    rPct   : REAL;            (* nível em %, 0..100 *)
    xFalha : BOOL;            (* transmissor em falha ou cabo rompido *)
END_VAR
VAR CONSTANT
    LIM_LL      : REAL := 10.0;     (* % *)
    LIM_L       : REAL := 20.0;
    LIM_H       : REAL := 80.0;
    LIM_HH      : REAL := 90.0;
    HISTERESE   : REAL := 2.0;
    BRUTO_FALHA : INT  := -410;     (* contagem de 3,8 mA: abaixo disso o transmissor está em falha ou o cabo rompeu *)
END_VAR

(* 1. escala: contagem do A/D (0..32767 = 4..20 mA) para % (0..100) *)
rPct := INT_TO_REAL(GVL_SIM.LT01_Bruto) / 32767.0 * 100.0;

(* 2. falha do transmissor: corrente abaixo de 3,8 mA (modo de falha "< 3,6 mA" ou cabo rompido) *)
xFalha := GVL_SIM.LT01_Bruto < BRUTO_FALHA;

(* 3. alarmes com histerese. Em falha, nenhum alarme de nível vale: o valor não é confiável *)
IF xFalha THEN
    GVL_SIM.LALL_01 := FALSE;
    GVL_SIM.LAL_01  := FALSE;
    GVL_SIM.LAH_01  := FALSE;
    GVL_SIM.LAHH_01 := FALSE;
ELSE
    IF rPct >= LIM_HH THEN GVL_SIM.LAHH_01 := TRUE; ELSIF rPct < LIM_HH - HISTERESE THEN GVL_SIM.LAHH_01 := FALSE; END_IF
    IF rPct >= LIM_H  THEN GVL_SIM.LAH_01  := TRUE; ELSIF rPct < LIM_H  - HISTERESE THEN GVL_SIM.LAH_01  := FALSE; END_IF
    IF rPct <= LIM_L  THEN GVL_SIM.LAL_01  := TRUE; ELSIF rPct > LIM_L  + HISTERESE THEN GVL_SIM.LAL_01  := FALSE; END_IF
    IF rPct <= LIM_LL THEN GVL_SIM.LALL_01 := TRUE; ELSIF rPct > LIM_LL + HISTERESE THEN GVL_SIM.LALL_01 := FALSE; END_IF
END_IF

(* 4. saídas: use onde quiser no seu CLP. O painel do simulador só as mostra com o retorno do CLP ligado *)
GVL_SIM.Falha_LT01 := xFalha;
IF xFalha THEN
    GVL_SIM.Nivel_Pct := 0.0;
ELSE
    GVL_SIM.Nivel_Pct := LIMIT(0.0, rPct, 100.0);
END_IF
```

| Bloco | O que faz | Por que é assim |
| --- | --- | --- |
| 1. Escala | Contagem → % | O cartão entrega 0–32767; quem dá sentido ao número é o programa |
| 2. Falha | `LT01_Bruto` < −410 | Abaixo de 3,8 mA o transmissor está em falha ou o cabo rompeu |
| 3. Alarmes | Liga no limite, desliga 2 % depois | Histerese evita o alarme piscando; em falha, nenhum alarme de nível vale |
| 4. Saídas | `Nivel_Pct` limitado a 0–100; 0 em falha | A IHM não deve mostrar um número em que ninguém pode confiar |

## Parte 5: testar

Na aba **CLP**, digite o IP do **seu** CLP e clique em **Conectar**. A tarja logo abaixo dos botões mostra o que aconteceu: amarela enquanto conecta, **verde "Conectado ao CLP"** com o último valor entregue, ou **vermelha "Não conectou"** com o motivo. Para ver os sinaleiros no painel 3D, ligue **Sinaleiros no painel (retorno do CLP)**. Com a chave desligada, confira os mesmos resultados nas variáveis da `GVL_SIM`, online no CODESYS.

![Aba CLP com a tabela de variáveis ao vivo](guia/aba-clp.png)

| Ação na Bancada | O que deve acontecer |
| --- | --- |
| Nível em 1,00 m | `LT01_Bruto` = 13107; `Nivel_Pct` = 40,00 %; nenhum sinaleiro |
| Nível em 2,10 m | 84 %: acende **LAH** |
| Nível em 2,30 m | 92 %: acendem **LAH** e **LAHH** |
| Nível em 0,20 m | 8 %: acendem **LAL** e **LALL** |
| Espuma em 95 % e esperar 4 s | E013, 3,55 mA, `LT01_Bruto` = -922: acende **FALHA**, apagam os de nível |
| Romper o cabo do laço | `LT01_Bruto` = -8192: acende **FALHA** |

![Painel do CLP com LAH e LAHH acesos](guia/painel.png)

## Vários alunos, fila e varredura

- Cada sessão tem a sua conexão. Se dois alunos tentarem o mesmo IP e porta, o segundo é recusado e a tela diz quem já está lá.
- A troca com o CLP é **uma requisição de cada vez**, com 10 ms entre frames, por uma fila com prioridade. Pedidos repetidos se fundem: nunca se acumula valor velho.
- Escrita do nível só quando muda mais que 8 contagens, no máximo a cada 200 ms. A cada 1 s o valor é reenviado.
- Leitura dos sinaleiros e da IHM a cada 250 ms, **só com o retorno do CLP ligado**.
- Sem retorno: no máximo 6 requisições por segundo por CLP, e 1 por segundo com o nível parado. Com retorno: no máximo 14, e cerca de 9 com o nível parado.
- Se o CLP demorar mais de 200 ms em média, a varredura fica 3 vezes mais lenta até ele se recuperar.
- Se a conexão cair, o simulador apaga os sinaleiros e a IHM e tenta de novo a cada 5 s.

## Missões

Na aba **Missões** há 12 tarefas, da comunicação até a armadilha do 22 mA, incluindo comissionar o transmissor pelas teclas e simular a saída. Elas fecham sozinhas quando o seu CLP faz o que foi pedido. As de alarme leem os sinaleiros do CLP, então precisam do **retorno do CLP ligado**. Com o CLP de demonstração elas acendem, mas não ficam gravadas.

![Aba Missões](guia/missoes.png)

## Sem CLP

- Aba **Aula**: oito passos guiados, cada um com um botão que monta a experiência.
- Aba **CLP** → **Ligar CLP de demonstração**: um CLP interno, só da sua sessão, roda o programa de referência. Serve para ver os sinaleiros e a IHM funcionando antes de programar.

## Multímetro no próprio instrumento

Para medir **no campo**, sem ir ao painel.

![Multímetro nos bornes 1 e 2 do LT-01, com a tampa fora](guia/multimetro-instrumento.jpg)

1. Clique em **Multímetro no sensor**. A tampa com o módulo de ajuste sai, aparecem os bornes 1 (+) e 2 (−) e o aparelho fica em pé no teto do tanque.
2. Escolha a função: **Tensão** ou **Corrente**.
3. Para mudar de borne, **clique no borne** no 3D (vai a ponta vermelha, depois a preta) ou use as listas da janela.
4. Na **Corrente**, o alicate abraça o fio **+** do laço: mede sem abrir o circuito.
5. **Ocultar** recolhe a janela. **Guardar** recolhe o aparelho e fecha a tampa.

| O que medir | O que esperar |
|---|---|
| Tensão, bornes 1 e 2 | 24 V menos a queda na carga de 250 Ω: 23 V em 4 mA, 19 V em 20 mA |
| Corrente | a mesma do cartão analógico |
| Tudo em zero | cabo do laço rompido (aba Bancada) |

A carga de 250 Ω é um valor de exemplo.

## Treino sem CLP externo: S7-1200 virtual e Ladder

É uma opção a mais. A comunicação com o CLP de verdade por Modbus TCP continua igual, com os mesmos endereços e programas.
O CLP lê o transmissor ultrassônico em 4–20 mA, calcula o nível e acende os sinaleiros de alarme.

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
| LT-01 | Transmissor ultrassônico de nível | entrada 4–20 mA | no campo | %IW96 |
| B1 | Reconhece | entrada digital | na tampa | %I0.0 |
| B2 | Teste lâmp. | entrada digital | na tampa | %I0.1 |
| H1 | Lall | saída digital | na tampa | %Q0.0 |
| H2 | Lal | saída digital | na tampa | %Q0.1 |
| H3 | Lah | saída digital | na tampa | %Q0.2 |
| H4 | Lahh | saída digital | na tampa | %Q0.3 |
| H5 | Falha | saída digital | na tampa | %Q0.4 |

### Entrada e saída analógica

| Corrente | Palavra no CLP |
|---|---|
| 4 mA | 0 |
| 12 mA | 13824 |
| 20 mA | 27648 |
| fio partido (abaixo de 1,185 mA) | 32767 |

### Programas prontos

- **1. Teste de lâmpadas** B2 acende o sinaleiro H3. Serve para conferir a ligação das entradas e saídas.
- **2. Ler o nível em % (entrada analógica)** NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal. A IHM do processo mostra Nivel_Pct.
- **3. Alarme de nível alto com tempo** Acima de 80 % por 2 s, o H3 acende. O temporizador evita alarme por onda no tanque.
- **4. Todos os alarmes, com falha do laço** A mesma lógica do programa de referência: 10, 20, 80 e 90 % com histerese de 2 % e falha do transmissor.

![Programa Ladder com a monitoração ligada](guia/clpv-ladder.jpg)

### Exercícios (o simulador confere sozinho)

1. **Ligue o laço do LT-01.** Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.
2. **Ligue os sinaleiros H1 a H5.** Uma saída da CPU em cada X1 e o 0 V em cada X2.
3. **Teste a entrada B2.** Ligue o B2 e faça um network em que ele acende um sinaleiro. Segure o botão.
4. **Mostre o nível em %.** NORM_X e SCALE_X em %IW96. O valor tem de bater com a medição do transmissor.
5. **Alarme de nível alto.** Encha o tanque acima de 80 %: o H3 acende. Abaixo de 80 % ele estava apagado.
6. **Alarme de nível baixo.** Esvazie abaixo de 20 %: o H2 acende.
7. **Alarme de fio partido.** Rompa o cabo do laço ou solte um fio: %IW96 vai a 32767 e o H5 acende.

### O que é simplificado neste modo

- O editor é parecido com o TIA Portal, mas não é ele.
- O PID_Compact não tem autoajuste e roda no próprio Main. No TIA ele fica num OB cíclico.
- SCALE_X e as contas trabalham em Real.
- No quadro, os bornes do SM 1234 estão em duas fileiras.
- O quadro foi modelado com as medidas dos manuais, não com o CAD do fabricante. O multímetro é genérico.
- A realidade virtual do celular não mexe neste quadro.

## Realidade virtual no celular

O mesmo tanque, ao vivo, num celular encaixado num óculos tipo VR Box. A pessoa anda pelo galpão, sobe na plataforma do teto e, pelo olhar, **abre e fecha as válvulas**, **usa o módulo do transmissor** e **solta o cabo do laço**. Tudo o que ela faz aparece na tela do PC, porque é o mesmo tanque da mesma sessão.

**O que precisa:** um celular com giroscópio (quase todos têm), um óculos tipo VR Box e o celular no **mesmo Wi-Fi** do PC do simulador. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Entrar

1. Na tela do PC, na barra de câmeras, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC. A escolha vai dentro do QR Code.
3. Aponte a câmera do celular para o QR Code e abra o endereço. Ele começa com `https://`, usa a porta **8320** e leva o código da sua sessão: o celular entra no **mesmo tanque** da tela que mostrou o QR Code.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** → **Continuar**. No iPhone: **Mostrar detalhes** → **visitar este site**. Esse aviso aparece uma vez por celular.
5. Toque em **Entrar com o óculos** (no iPhone, permita **Movimento e orientação**), deite o celular e encaixe no óculos.

![Janela do QR Code na tela do PC](guia/vr-janela.jpg)

### Olhar, andar e o menu do olhar

A cena acompanha a cabeça. Para ver sem óculos, toque em **Ver sem óculos** e mova o celular (ou arraste o dedo).

![Os dois olhos no celular, junto ao transmissor](guia/vr-transmissor.jpg)

**Sem controle**, olhe para os seus pés: aparece um menu. Ficar olhando um botão por 1 segundo escolhe. Olhar reto para baixo não escolhe nada (o meio é um vão).

| Botão do menu | O que faz |
| --- | --- |
| Próximo ponto | Vai para o próximo ponto de observação |
| Painel | Liga ou oculta o painel de informações, à esquerda do olhar (começa oculto) |
| Andar / Parar | Anda para onde você olha, devagar, até escolher Parar |
| Recentrar | Põe o tanque (ou o que interessa no ponto) à sua frente |
| Etiquetas | Liga ou oculta as etiquetas presas ao transmissor, ao tanque, ao painel e às válvulas |
| Som: visível / invisível | Mostra ou esconde o feixe, o pulso, o eco, a zona morta e as cotas (invisível = como se vê na fábrica) |

![Menu do olhar](guia/vr-menu.jpg)

**Pelo computador:** ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos. Na prévia sem óculos, no próprio computador: setas ou W A S D andam, Enter troca de ponto, F aciona o que está na mira, P mostra o painel.

### Mexer pelo olhar

O óculos comanda **só** isto, e só com a caixa **O que o óculos pode fazer** marcada na janela do QR Code (vem marcada):

1. **Válvula de entrada (encher):** no ponto 3, fique olhando o **volante vermelho**. Um anel verde em volta da mira mostra o tempo; em 0,9 s a válvula abre e o tanque enche. Olhar de novo fecha (0,5 s).
2. **Válvula de saída (esvaziar):** no ponto 4, do mesmo jeito.
3. **Módulo do transmissor:** no ponto 5, agachado na plataforma do teto, aparecem o **visor ampliado** (o mesmo visor da tampa) e as teclas **ESC** e **+** à esquerda, **->** e **OK** à direita. Olhar uma tecla por 0,9 s aperta a tecla, como no aparelho. Para apertar a mesma tecla de novo, tire o olhar e volte. Os menus são os mesmos da Bancada.
4. **Cabo do laço:** no ponto 5, em cima do visor, **Soltar o cabo** abre o laço 4–20 mA no prensa-cabo do transmissor (ele apaga e o CLP lê 0 mA); **Religar o cabo** refaz.

Comandando pelo computador, **Espaço** aciona na hora o que está na mira (na prévia sem óculos, a tecla F). Olhar, nesse modo, não aciona nada.

![Válvula de entrada: o volante é o alvo do olhar](guia/vr-valvula.jpg)

Cada coisa feita pelo óculos aparece nas mensagens da sessão com "Óculos:", para o professor ver. Desmarcar a caixa na janela do QR Code faz o óculos **só observar**, na hora: somem as teclas e o cabo, e as válvulas não respondem. O visor ampliado continua, para leitura.

### Pontos de observação

| Nº | Ponto de observação | Altura dos olhos | O que se faz ali |
| --- | --- | --- | --- |
| 1 | Visão geral do tanque TQ-01 | 1,65 m (de pé, ajustável) | Só observar |
| 2 | Painel do CLP: IHM e sinaleiros | 1,65 m (de pé, ajustável) | Só observar |
| 3 | Válvula de entrada (encher) | 1,40 m | Abrir e fechar a válvula de entrada (olhando o volante) |
| 4 | Válvula de saída (esvaziar) | 1,05 m (agachado) | Abrir e fechar a válvula de saída (olhando o volante) |
| 5 | No teto, junto ao transmissor | 3,97 m (na plataforma do teto) | Visor ampliado, teclas ESC, +, ->, OK e o cabo do laço |
| 6 | Do alto da plataforma: o feixe | 4,95 m (na plataforma do teto) | Só observar |
| 7 | Ao lado do tanque, olhando o feixe | 1,65 m (de pé, ajustável) | Só observar |

O ponto 1 é onde a pessoa nasce. Na válvula de saída ela fica agachada; no teto, na plataforma de grade, que tem escada com gaiola e guarda-corpo.

### Espelho do óculos

Com alguém de óculos, aparece na barra de câmeras o botão **Ver o que o óculos vê**: a cena do PC passa a ser desenhada da cabeça da pessoa, ao vivo, e a turma acompanha pelo projetor. A faixa no alto diz o ponto de observação e o modo de comando. Clicar numa vista (Geral, Sensor…) sai do espelho. Com mais de um óculos na mesma sessão, a faixa mostra uma lista para escolher.

![Espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas comuns na realidade virtual

| O que acontece | O que fazer |
| --- | --- |
| O celular não abre o endereço | Conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar as portas no firewall (no HUB, o botão **Configurar a rede**; fora do HUB, o `INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por `http://` (digitada à mão). Usar o QR Code. No iPhone, permitir "Movimento e orientação" quando perguntar |
| Aparece "a conexão não é particular" | É esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| "Endereço sem a sessão" no celular | O endereço foi digitado sem o `?s=`. Leia o QR Code da tela do PC |
| Olho a válvula e nada acontece | A caixa "O que o óculos pode fazer" está desmarcada na tela do PC, ou o olhar já estava no volante ao chegar: tire o olhar e volte |
| A janela diz que a realidade virtual não iniciou | A porta 8320 está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- Sem correção da distorção das lentes; o campo de visão é estimado pelo tamanho da tela.
- A cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera. Para andar, use o menu ou o controle.
- O óculos mostra o estado com o atraso da rede (não medido numa rede Wi-Fi real).
- As duas válvulas comandam um único sentido de vazão: abrir a entrada fecha a saída, e o contrário.
- O feixe, o pulso, o eco e as cotas são desenho didático; na fábrica o som não se vê (botão **Som: invisível**).
- O galpão, a escada e a plataforma são cenário: não fazem parte do modelo do sensor.

## Instalar fora do HUB

1. Extraia o .zip em uma pasta.
2. Clique duas vezes em `INSTALAR.bat` (instala o Node.js se faltar e cria o atalho). Responda **S** para liberar as portas 3320 (tela) e 8320 (realidade virtual no celular) no firewall se outros PCs ou celulares forem abrir o simulador.
3. Clique duas vezes em `INICIAR_SIMULADOR.bat`. A janela preta mostra o endereço para os outros PCs.
4. Para conferir a instalação: `TESTAR.bat` deve terminar com "0 falha(s)".

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| "recusou a conexão na porta 502" | CLP em STOP, sem o Slave Device, ou IP de outra placa | Ponha em RUN; confira a Interface do nó Ethernet e o IP digitado |
| "sem resposta de ...: confira o IP" | IP errado, firewall do Windows ou PCs em redes diferentes | Teste com ping; libere a porta 502 no PC do CLP |
| "já está conectada em ..." | Outro aluno usou o mesmo IP | Cada aluno usa o IP do próprio PC |
| "não tem esse endereço" | Áreas do Slave Device menores que o mapa | 1 holding register; com o retorno ligado, também 1 input register e Discrete Bit Areas com 8 discrete inputs |
| Painel 3D sem sinaleiros | Retorno do CLP desligado na sessão | Aba CLP → ligue **Sinaleiros no painel (retorno do CLP)** |
| Conectado, mas nada acontece no CLP | O simulador só sabe que a conexão está aberta, não se o seu programa está rodando | Confira online no CODESYS se o CLP está em RUN e se o `LT01_Bruto` muda |
| `LT01_Bruto` volta a 0 sozinho no CODESYS | Watchdog do Slave Device zerando as entradas | Desmarque o Watchdog ou use 5000 ms |
| IHM mostra 0,4 em vez de 40 | Faltou multiplicar por 100 no `%QW0` | `REAL_TO_INT(Nivel_Pct * 100.0)` |
| FALHA acende com o tanque vazio | Comparação com 0 em vez de −410 | Falha é só abaixo de −410 |
| Faixa vermelha no topo: "a tela é da versão X, mas o programa... é da versão Y" | Os arquivos foram trocados com o simulador aberto | Feche o simulador (janela preta ou cartão do HUB) e abra de novo |
| Tela 3D não aparece | WebGL desligado no navegador | Use Chrome ou Edge atualizados; o resto da tela funciona |
| Outros PCs não abrem a tela | Firewall bloqueando a porta 3320 | Rode o `INSTALAR.bat` e responda S, ou libere a porta à mão |
| O celular não abre a realidade virtual | Firewall bloqueando a porta 8320 | No HUB, clique em **Configurar a rede**. Fora do HUB, rode o `INSTALAR.bat` e responda S (libera as duas portas) |

## O que é modelo didático

- A aparência do sensor (invólucro plástico amarelo, etiqueta preta, corpo preto e o módulo de visualização com as quatro teclas amarelas) foi feita pelas fotos do produto; o texto da etiqueta é de exemplo. O teto do tanque aparece em corte: a metade da frente fica aberta para mostrar o feixe.
- A bomba B-01, o reservatório TQ-02, a ponte de tubulação e os tanques ao fundo são cenário. As cotas principais da bomba seguem a ISO 2858 (65-40-160), os flanges a ASME B16.5 classe 150 e o motor é o do desenho do Samuel. A bomba gira só quando o tanque está enchendo.
- O compartimento de bornes do sensor foi modelado por código: a numeração 1 (+) e 2 (−) é a do aparelho, a forma da régua é aproximada.
- Os dados técnicos (zona morta 0,25 m, 70 kHz, feixe de 11°, faixa de 5 m, modos de falha, E013 e E017), as cotas do sensor em 3D e o plano de menus vêm do manual de operação (28775), da folha de especificação (34584) e do guia rápido em português (51852-PT) do VEGASON 61, versão dois condutores. O acabamento do sensor e do módulo é genérico. Simulador independente, sem vínculo com o fabricante.
- No módulo, vêm do guia em português os nomes dos menus e das telas mostradas nele. São tradução do simulador, por não aparecerem nesse guia: as opções de sólidos, as formas de reservatório além de "Tanque de armazenamento", as curvas de linearização, os valores exibidos além de "Escalado", e as opções "Atualizar" e "Apagar" da supressão.
- Produto, forma do reservatório, unidade de leitura e unidade de calibração são guardados, mas não mudam a simulação. Zoom da curva, curva de tendência, copiar dados do sensor e PIN aparecem no menu e respondem "Não simulado".
- A segurança de medição em dB é a margem do eco sobre o limiar do modelo, não o cálculo do aparelho.
- A escolha do eco ("primeiro eco acima do limiar"), as amplitudes da curva e os 4 s até o E013 são um modelo simplificado. O aparelho real mede a cada 2 s ou mais e usa processamento próprio.
- A correção de temperatura é fixa no aparelho real; a chave existe só para mostrar o erro.
- O roteiro do CODESYS e os programas ST foram conferidos contra o CLP de demonstração interno e os testes automáticos, **não em um CODESYS real**. Os nomes dos campos são os do CODESYS V3.5 e podem variar com a versão.
