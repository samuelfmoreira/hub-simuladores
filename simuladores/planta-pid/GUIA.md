# Planta piloto de controle PID

Uma planta piloto didática para aprender **controle PID de verdade**: quatro malhas (vazão, pressão, nível e temperatura), com os equipamentos que já existem no HUB trabalhando juntos num processo só.

![Tela da planta piloto](guia/01-tela.jpg)

## 1. O que tem

| Tag | Equipamento | Função |
|---|---|---|
| TQ-01 | Reservatório de inox, 200 L | de onde a água sai e para onde volta |
| B-01 + SC-01 | Bomba centrífuga, motor de 1,5 kW e **inversor WEG CFW500** | velocidade variável (0 a 60 Hz), por **EtherNet/IP** |
| HV-02 / HV-03 / VR-01 | Válvulas de bloqueio da sucção e do recalque e válvula de retenção | isolam a bomba para manutenção; ficam sempre abertas (não entram na conta) |
| PT-01 | Transmissor de pressão **Smar LD301** | pressão no recalque, 0 a 4 bar |
| FIT-01 | Medidor de vazão eletromagnético **Endress+Hauser Proline Promag W 10**, DN25 | vazão, 0 a 25 L/min |
| FV-01 + FY-01 | Válvula de controle globo DN25 com posicionador **Smar FY301** | igual porcentagem, ar para abrir |
| TQ-02 | Vaso de aço inox Ø 300 × 800 mm, com visor de nível de vidro | o nível que se controla |
| LT-01 | Sensor ultrassônico **VEGASON 61** | nível por cima, 0 a 80 cm |
| LT-02 | **Smar LD301** hidrostático | nível pelo fundo, 0 a 80 cm |
| LSH-01 / LSL-01 | Chaves de nível de garfo vibratório **VEGASWING 61** | alto (70 cm) e baixo (8 cm) |
| HV-01 | Válvula manual na saída do tanque | é o "consumo": o distúrbio do nível |
| TQ-03 + TY-01 | Aquecedor de passagem de 12 kW com controlador de potência **Eurotherm EPack** | aquece a água |
| TT-01 | Pt100 **Omnigrad S TR66** com transmissor de cabeçote **iTEMP TMT182** | temperatura na saída do aquecedor, 0 a 100 °C |
| TSHH-01 / FSL-01 | Termostato **Danfoss KP 81** (85 °C) e monitor de fluxo **ifm SI5000** | protegem o aquecedor |
| E-01 | Resfriador a ar | devolve a água fria ao reservatório |
| TT-02 | Pt100 no reservatório com transmissor **Smar TT301** | temperatura da água de entrada |

Todos os transmissores são de 4 a 20 mA. A coluna da direita mostra a medição e os miliampères de cada um.

**Cada instrumento é um equipamento de verdade, com a configuração dele.** A planta abre com tudo ajustado. Na aba **Instrum.**, o botão **Comissionar do zero** deixa todos como vieram na caixa, para o aluno configurar um por um (seção 8).

## 2. Primeiros passos (5 minutos)

**Dois botões na aba Aula decidem como começar:**

| Botão | O que faz | Para quê |
|---|---|---|
| **▶ Demonstração** | configura todos os instrumentos e o inversor, liga um **CLP virtual** já programado e põe as quatro malhas em automático | ver o processo rodando no 3D sem programar nada |
| **Zerar tudo** | instrumentos e inversor como vieram na caixa, sem CLP, malhas em manual, missões por fazer (pede dois cliques) | o aluno faz tudo: configura cada instrumento, parametriza o inversor, liga o CLP dele e testa |

![Demonstração com o CLP virtual](guia/34-demonstracao.jpg)

Na demonstração, a aba **CLP** mostra a IHM do CLP virtual: PV, SP e saída de cada malha, automático ou manual, e a bomba. Mude um SP e veja o CLP corrigir. **Encerrar a demonstração** devolve o comando aos controladores internos.

Roteiro do aluno depois de **Zerar tudo**: aba **Instrum.** (seção 8) → aba **Inversor** (seção 7) → aba **CLP** (seção 10).

Para usar sem CLP:

1. Abra o simulador pelo HUB. Na aba **Aula**, clique em **Ponto de partida**: a bomba liga em 85 %, a válvula fica em 58 % e a água circula.
2. Na aba **Malhas**, no **FIC-01**, clique em **AUTO** e mude o **SP** para 14 L/min.
3. Veja a resposta na **Tendência** (embaixo): verde é a PV, amarelo o SP, azul a saída.
4. Abra **Sintonia e desempenho** do FIC-01 e mude **Kc** e **Ti**. Repita o degrau e compare o sobressinal, o tempo de acomodação e o IAE.
5. Clique em **Sinótico** para ver o diagrama P&ID vivo, e em **Raio-X** para ver a água andando dentro dos tubos.

![Sinótico](guia/02-sinotico.jpg)

Teclas: **P** painéis · **S** sinótico · **T** tendência · **X** Raio-X · **E** etiquetas · **1 a 8** vistas.

Nível e temperatura são lentos de propósito, como numa planta real. Use **Tempo × 5, × 10 ou × 20** no topo para não ficar esperando.

## 3. As malhas e as estratégias

| Malha | Mede | Ação | Sintonia de partida |
|---|---|---|---|
| FIC-01 vazão | FIT-01 | reversa | Kc 0,6 · Ti 1,5 s |
| PIC-01 pressão | PT-01 | reversa | Kc 0,8 · Ti 0,6 s |
| LIC-01 nível | LT-01 ou LT-02 (você escolhe) | reversa | Kc 6 · Ti 120 s |
| TIC-01 temperatura | TT-01 | reversa | Kc 3 · Ti 30 s · Td 4 s |

A caixa **Estratégia de controle** decide quem comanda o quê:

| Nº | Estratégia | O que acontece |
|---|---|---|
| 1 | Vazão pela válvula | FIC-01 → FV-01, bomba em velocidade fixa |
| 2 | Vazão pelo inversor | FIC-01 → velocidade da bomba, válvula toda aberta (gasta menos energia) |
| 3 | Pressão constante | PIC-01 → inversor; a válvula vira o consumo |
| 4 | Nível pela válvula | LIC-01 → FV-01 direto |
| 5 | Nível em cascata | LIC-01 (mestre) pede vazão ao FIC-01 (escravo) |
| 6 | Nível em cascata + pressão | a cascata na válvula e o PIC-01 no inversor |

O TIC-01 comanda o aquecedor em todas elas.

Cada controlador tem **MAN / AUTO** (e **CAS** no escravo), SP, saída, **Kc, Ti, Td**, ação direta ou reversa, e mostra as parcelas P, I e D ao vivo. A troca de manual para automático é sem tranco, e a integral para de crescer quando a saída satura (anti-windup).

![Cascata de nível com distúrbio na bomba](guia/15-cascata.jpg)

## 4. Sintonia

Na aba **Sintonia** há dois ensaios, os mesmos que se fazem em campo.

### Ensaio em degrau (curva de reação)

1. Deixe a malha em **manual** e espere estabilizar.
2. Escolha o degrau (por exemplo 10 %) e clique em **Iniciar ensaio**.
3. O simulador registra a PV e tira o **ganho K**, a **constante de tempo τ** e o **tempo morto θ** pelo método dos dois pontos (28,3 % e 63,2 %).
4. A tabela mostra as sintonias de **Ziegler-Nichols, CHR, Cohen-Coon e IMC**. Clique em **Aplicar** e teste.

![Curva de reação da vazão](guia/03-curva-de-reacao.jpg)

### Ensaio do relé (malha fechada)

1. Deixe a malha em **automático**, perto do ponto de trabalho.
2. Clique em **Iniciar relé**. A saída passa a alternar e a PV oscila.
3. Da oscilação saem o **ganho crítico Ku** e o **período crítico Pu**, e as sintonias de Ziegler-Nichols e Tyreus-Luyben.

![Ensaio do relé](guia/04-rele.jpg)

Valores medidos neste simulador, para conferir os seus: vazão K ≈ 0,7 a 1,4 %/% (muda com a abertura, porque a válvula é de igual porcentagem), τ ≈ 1,4 s, θ ≈ 0,8 s; temperatura K ≈ 0,17, τ ≈ 32 s, θ ≈ 11 s a 10 L/min (o tempo morto cresce quando a vazão cai).

## 5. A planta em 3D

Clique numa peça para saber o que ela faz. As vistas ficam em cima do 3D.

**Focar num equipamento.** A barra **Focar**, embaixo das vistas, tem um botão para cada instrumento e, em **Painel elétrico**, um para cada peça do painel. O botão leva a câmera até o equipamento, contorna-o por um instante e abre a configuração dele. Escolher um instrumento na aba **Instrum.** faz o mesmo (há uma caixa para desligar isso). Dois cliques no instrumento, no 3D, também. O **×** oculta a barra; **Focar** traz de volta.

**Mexer no próprio aparelho.** De perto, o que é de apertar no equipamento real se aperta no 3D. Passe o mouse: uma etiqueta diz o que é.

| Equipamento | O que funciona no 3D |
|---|---|
| LD301, TT301, FY301 | furos **Z** e **S**, embaixo da plaqueta do topo, que gira quando se foca o instrumento: clique põe a chave magnética, clique de novo tira |
| VEGASON 61 | as quatro teclas do módulo de ajuste |
| Promag W 10 | o visor passa entre a medição e os parâmetros |
| TR66 | a tampa do cabeçote abre: aparece o TMT182 com os seis bornes e os fios do Pt100 |
| VEGASWING 61 | a tampa abre; dentro, a chave de modo (A/B) e a de sensibilidade |
| SI5000 | toque curto em ◀ ▶ muda o ponto de comutação; **segurar 5 s** faz o ajuste de vazão |
| KP 81 | o botão preto da faixa, em cima à esquerda (segure para andar), e o **botão verde de rearme**, em cima à direita |
| EPack | as quatro teclas e o menu QuickCode |
| CFW500 | as nove teclas da HMI |
| Painel elétrico | disjuntores, fusíveis F10 e a emergência BE-01 (seção 7) |

**O processo se mexe com os números.** A superfície do TQ-02 forma ondas e bolhas em volta do jato conforme a vazão; o visor de vidro do TQ-01 acompanha o nível dele; a hélice do resfriador gira quando o ventilador liga; se a água do aquecedor chegar a 100 °C, sai vapor pela descarga da válvula de alívio.

**O que olhar na instalação:**

| Onde | O que tem |
|---|---|
| Base (skid) | quadro de perfil U, chapa xadrez, olhais de içamento, fixação ao piso e aterramento |
| TQ-01 | inox escovado com cordões de solda, boca de visita, respiro, visor de nível com régua, bocais flangeados |
| Bomba | base própria, válvula gaveta na sucção (HV-02), retenção (VR-01) e gaveta no recalque (HV-03), cabo do motor até o leito |
| FV-01 | posicionador FY301 no jugo, com os manômetros de suprimento e de saída; do outro lado, o filtro regulador; tubos de cobre até o atuador |
| TQ-03 | cabeçote flangeado das resistências, caixa de ligação, válvula de alívio com a descarga para baixo, dreno, selas |
| E-01 | serpentina de cobre aletada, bocal, hélice e grade de proteção |

![Reservatório, bomba e as válvulas de bloqueio e retenção](guia/41-bomba-valvulas.jpg)

![Válvula de controle com o posicionador FY301 e o filtro regulador](guia/42-valvula-fy301.jpg)

![Aquecedor de passagem e resfriador, por trás](guia/43-aquecedor-resfriador.jpg)

![A água entrando no TQ-02](guia/44-agua.jpg)

A planta fica dentro de um **galpão industrial**: estrutura metálica com ponte rolante de 5 t, pipe rack com as utilidades nas cores da NBR 6493 (água verde, ar comprimido azul, incêndio vermelho, gás amarelo), central de ar comprimido, CCM, tanques de processo com plataforma, pátio de materiais, posto do operador e a sinalização de segurança (chuveiro e lava-olhos, extintores, hidrante, saída de emergência). Girando a câmera para fora, a parede ou o telhado que ficaria na frente some sozinho.

![O galpão visto do corredor de pedestres](guia/21-galpao.jpg)

![Central de ar comprimido, CCM e posto do operador](guia/22-utilidades.jpg)

![Bomba e motor](guia/05-bomba.jpg)

![Linha de recalque: pressão, filtro, vazão e válvula](guia/06-linha.jpg)

![Raio-X: a água dentro dos tubos e as resistências do aquecedor](guia/07-raio-x.jpg)

![Tanque de processo com o ultrassom em cima e o hidrostático embaixo](guia/08-tanque.jpg)

![Aquecedor e resfriador](guia/09-aquecedor.jpg)

![Painel com os indicadores e o inversor](guia/10-painel.jpg)

## 6. Aba Processo

![Aba Processo](guia/11-processo.jpg)

- **Bomba**: liga, desliga e velocidade em manual.
- **Válvula FV-01**: sinal em manual e o **ar de instrumentos** (sem ar, a válvula fecha).
- **HV-01**: a saída do tanque. Mexer nela é o distúrbio das malhas de nível.
- **Aquecedor**: a chave, a potência em manual, o **rearme** do termostato e o ventilador do resfriador.
- **Ruído dos sinais**: em 0 as curvas ficam limpas para estudar; na planta real ele sempre existe e limita o ganho e a ação derivativa.

Intertravamentos do aquecedor: só liga com a chave ligada, com vazão acima de 1,5 L/min (FSL-01) e com o termostato TSHH-01 armado. Se passar de 85 °C ele desarma e só rearma depois de esfriar.

## 7. Inversor CFW500

![Aba Inversor](guia/12-inversor.jpg)

A aba mostra a **frente do CFW500 como ela é**, a mesma do simulador Inversor CFW500: aba de fixação, grade, HMI de moldura azul-marinho, visor de 7 segmentos e as nove teclas nas posições do produto. No 3D o inversor é igual.

![Painel aberto](guia/35-painel-aberto.jpg)

O inversor fica **dentro do painel**, na placa de montagem, em tamanho real (mecânica A, 75 × 189 × 150 mm). **Ver o inversor de perto** abre a porta e leva a câmera até ele: ali as teclas funcionam no próprio 3D. O botão **Abrir o painel** (ou um clique na porta, no 3D) abre a porta: aparecem a placa de montagem laranja, as canaletas, o disjuntor geral, o DPS, os minidisjuntores, a fonte de 24 Vcc, o switch de rede, o CFW500 com a HMI viva, o disjuntor-motor WEG MPW18, o controlador de potência EPack, o contator WEG CWB32 (K2), os relés de interface, as réguas de bornes, a barra de terra e a fiação por cor. Na porta, o verso dos indicadores e dos sinaleiros com o chicote. Clique de novo para fechar.

A aba **Inversor** tem a HMI do CFW500, as leituras (frequência, corrente, torque, barramento CC) e a gravação de parâmetros. **Preparar para a rede** grava o que o comando pela rede precisa: P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4, P0228 = 5 e rampas de 1,0 s.

Com os controladores internos, o próprio simulador escreve a palavra de controle (P0684) e a referência (P0685) do inversor. Experimente trocar a rampa P0100 de 1,0 s para 10 s e veja a malha de pressão piorar: a rampa do inversor entra na dinâmica da malha.

### O painel elétrico funciona

Clique nos disjuntores dentro do painel, ou use o cartão **Painel elétrico** no fim da aba **Inversor**.

| Peça | Se desligar |
|---|---|
| **Q0** geral | painel morto. Os bornes de **entrada** do Q0 continuam com 380 V |
| **Q1** disjuntor-motor WEG MPW18 | o CFW500 perde a energia e sai da rede |
| **Q2** aquecedor | o K2 fecha, mas não passa corrente |
| **F1** comando | sem fonte de 24 Vcc; o Q1 também cai, porque a bobina de subtensão perde a tensão |
| **F2** 24 Vcc de campo | transmissores em **0 mA** (não 4 mA), chaves desenergizadas, válvula fecha, K2 abre |
| **F3** 24 Vcc da rede | o switch apaga: o CLP perde o inversor e as medições |
| **F10** fusíveis do EPack | há tensão até o F10 e nada depois |
| **BE-01** emergência (na porta) | o Q1 cai pela bobina de subtensão **URMP** e o K2 abre |

![Disjuntor-motor com a bobina de subtensão](guia/37-disjuntor-motor.jpg)

**Depois da emergência:** destravar o BE-01 não religa nada. Abra o painel e arme o **Q1** pela tecla **I**. É a missão 16.

![Emergência apertada](guia/38-emergencia.jpg)

### Multímetro

![Multímetro na régua X1](guia/36-multimetro.jpg)

1. Na barra **Focar**, em **Painel elétrico**, clique em **Multímetro**. Os pontos de medição aparecem em dourado.
2. Escolha a escala: **V~**, **V⎓** ou **mA⎓**.
3. Escolha a ponta (vermelha ou preta) e clique no ponto. Também dá para escolher na lista.

O que medir:

| Onde | Escala | O que esperar |
|---|---|---|
| Q0:2 e Q0:4 | V~ | 380 V entre fases |
| X1:1 a X1:16 | mA⎓ | a corrente da malha, com o multímetro em série no borne seccionável |
| X1:4 e G1 − | V⎓ | a queda no resistor de 250 Ω do cartão: 1 a 5 V para 4 a 20 mA |
| X1:20 a X1:24 e G1 − | V⎓ | a cadeia de segurança do aquecedor: onde os 24 V somem está o contato aberto |
| EPack 2/T1 e F10:4 | V~ | a tensão na carga, que cresce com a raiz da potência |

A cadeia: X1:20 (início) → LSL-01 → X1:21 → FSL-01 → X1:22 → TSHH-01 → X1:23 → emergência → X1:24 → chave do aquecedor → bobina do K2.

## 8. Instrumentos: comissionamento

![Aba Instrumentos](guia/33-de-fabrica.jpg)

O controlador (e o CLP) só recebe os **4 a 20 mA** de cada malha e converte com a escala de projeto: 0 a 25 L/min, 0 a 4 bar, 0 a 80 cm, 0 a 100 °C. Se o instrumento estiver com outra faixa, **a sala de controle lê errado**, como na planta de verdade.

1. Abra a aba **Instrum.**. Cada botão é um instrumento: **✓** está de acordo com o projeto, **!** tem ajuste por fazer.
2. Clique em **Comissionar do zero** e confirme. Todos voltam ao estado de fábrica, as malhas vão para manual e o inversor recebe o padrão de fábrica assim que a bomba para.
3. Escolha um instrumento. Em **O que falta neste instrumento** está a lista do que ajustar.
4. Faça o ajuste pelo próprio equipamento (teclas, chave magnética, botões) ou pelo configurador.
5. As missões 9 a 15 conferem cada grupo. **Deixar tudo pronto** aplica o ajuste de projeto em todos de uma vez.

Escolher um instrumento leva a câmera até ele. Clicar nele no 3D abre a janelinha com **Ver de perto** e **Configurar**.

| Instrumento | Como vem de fábrica | O que acontece | Ajuste de projeto |
|---|---|---|---|
| PT-01 · LD301 | faixa inteira do sensor (0 a 25 bar) | lê 0,24 bar com 1,5 bar na linha | 0 a 4,000 bar, função LINEAR |
| LT-01 · VEGASON 61 | 0 % = 5,000 m e 100 % = 0,000 m | o nível lido não tem relação com o tanque | 0 % = 1,100 m e 100 % = 0,300 m |
| LT-02 · LD301 | 0 a 5099 mmH2O | lê cerca de um sexto do nível | 0 a 800 mmH2O |
| TT-01 · TR66 + TMT182 | 0 a 400 °C | lê um quarto da temperatura | Pt100, 3 fios, 0 a 100 °C |
| TT-02 · TT301 | −200 a 850 °C, 2 fios | lê errado e soma a resistência do cabo | 0 a 100 °C, 3 fios |
| FY-01 · FY301 | sem auto setup | a válvula não chega à posição pedida | auto setup, Lin, ar para abrir, Auto |
| FIT-01 · Promag W 10 | 20 mA = 75 dm³/min, corte de 1 dm³/min | lê um terço da vazão | 20 mA = 25 dm³/min, corte de 0,3 dm³/min |
| LSH-01 · VEGASWING 61 | modo A | já é o certo para nível alto | modo A |
| LSL-01 · VEGASWING 61 | modo A | o relé cai com água no garfo: o aquecedor não liga | modo B |
| FSL-01 · SI5000 | faixa de 5 a 100 cm/s, comutação no LED 7 | não enxerga a vazão da planta: o aquecedor não liga | ajuste de vazão alta e comutação no LED 2 |
| TSHH-01 · KP 81 | escala em 150 °C | a água ferve antes de o termostato abrir | 85 °C |
| TY-01 · EPack | entrada em 0-10 V | não entende os 4 a 20 mA: potência zero | 4-20 mA, disparo em burst |
| SC-01 · CFW500 | comando e referência pela HMI | não obedece ao controlador | P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4, P0228 = 5 |

### VEGASON 61 (LT-01): módulo de ajuste

![VEGASON 61](guia/23-inst-vegason.jpg)

É o mesmo módulo do simulador **Sensor ultrassônico VEGA**, com as quatro teclas.

1. **OK** abre o menu. **->** anda, **OK** entra, **ESC** volta.
2. Ajuste básico ▸ **Calibrar mín.**: 0,00 % = **1,100 m** (distância do sensor ao fundo). **->** escolhe o dígito, **+** muda, **OK** grava.
3. **Calibração Máx.**: 100,00 % = **0,300 m** (distância do sensor à água com 80 cm).
4. Confira em **Nível de verdade** e **Na sala de controle**.

A falha 4 (eco falso) se resolve aqui: Serviço ▸ **Supressão de sinais de interferência**, com o nível baixo.

### Smar LD301, TT301 e FY301: visor e chave magnética

![LD301 com a chave magnética no furo Z](guia/24-inst-ld301.jpg)

São os mesmos transmissores do simulador **Instrumentação 4–20 mA Smar**.

1. Clique em **Z**: a chave magnética entra no furo e as opções passam no visor.
2. Na opção que você quer, clique em **Z** de novo (tira a chave) e em **S** para entrar.
3. Num valor (LRV, URV, DAMP), **S** aumenta ou diminui conforme a seta.
4. Quem preferir usa o **Configurador**, como num programador HART: unidade, LRV, URV, amortecimento, função.

No 3D, a chave aparece espetada em cima do transmissor, e o visor mostra o mesmo que a tela.

![FY301 na válvula](guia/25-inst-fy301.jpg)

No **FY-01**, o botão **Auto setup** faz o posicionador percorrer o curso da válvula (25 s aqui; uns 4 minutos no real).

### TR66 com TMT182 (TT-01)

![TR66 com TMT182](guia/26-inst-tr66.jpg)

O transmissor fica dentro do cabeçote e não tem visor. Configure o tipo de sensor, a ligação (igual à do inserto), a faixa e a saída. O código **281** libera a configuração; qualquer outro bloqueia. Trocar o **poço** muda o atraso da malha de temperatura.

### Promag W 10 (FIT-01)

![Promag W 10](guia/27-inst-promag.jpg)

Os parâmetros têm o nome do aparelho, em inglês. Vazão em dm³/min, que é o mesmo que L/min.

| Parâmetro | Para que serve |
|---|---|
| Upper range value output | vazão que corresponde a 20 mA |
| Flow damping | filtro da medição; ajuda na falha 3 (ruído), mas atrasa a malha |
| On value low flow cutoff | abaixo deste valor o medidor mostra zero |
| Installation direction | sentido da seta do medidor |
| Fixed current | prende a saída num valor, para testar a malha |

Para DN25 o fim de escala vai de 9 a 300 dm³/min: fora disso o medidor recusa.

### SI5000 (FSL-01)

![SI5000](guia/28-inst-si5000.jpg)

No aparelho só há 10 LEDs e dois botões. Os dois funcionam no 3D.

1. Ligue a bomba e deixe a vazão de trabalho passar pelo aquecedor (HV-01 em 40 %).
2. **Ajuste de vazão alta** (segure ▶ por 5 s no 3D, ou use o botão da aba): os LEDs passam a mostrar de zero até a vazão de agora.
3. Leve o **ponto de comutação** para o LED 2 com ◀.
4. Feche a HV-01: o LED do ponto fica vermelho e o aquecedor desliga.

O ajuste de vazão baixa só é aceito depois do de vazão alta, e com a vazão no mínimo.

### VEGASWING 61, KP 81 e EPack

![VEGASWING 61](guia/29-inst-vegaswing.jpg)

- **VEGASWING 61:** duas chaves DIL. No 3D, clique na tampa para abrir e depois na chave. Modo **A** para nível alto (o relé cai com o garfo coberto) e **B** para nível baixo (o relé cai com o garfo descoberto). Lâmpada verde = relé energizado.
- **KP 81:** ajuste da escala em **85 °C**, pelo botão preto em cima da caixa. Depois de atuar, o botão verde de rearme só arma com o bulbo 8 °C abaixo do ajuste.
- **EPack:** entrada analógica em **4-20 mA** e disparo em **burst**. Em 0-20 mA sobram 20 % de potência com o controlador em zero. No modo lógico o aquecedor só liga e desliga.

O EPack se configura pelas quatro teclas (na aba ou no 3D):

1. **↵ Enter** abre o **QuickCode** e passa ao próximo item. De fábrica ele já abre ali.
2. Em **AnaIn Type**, use **▲ ▼** até **4-20mA** e confirme com **↵**. **↶ Return** cancela.
3. Em **Finish**, escolha **Yes** e **↵**.

![KP 81 no aquecedor](guia/30-inst-kp81.jpg)

![EPack e contator K2 no painel](guia/31-inst-epack.jpg)

A cadeia do contator **K2** é a dos equipamentos: chave do aquecedor, relé do LSL-01, contato do FSL-01 e contato do TSHH-01, em série. Se nenhuma segurança desligar, a água chega a 100 °C e o simulador avisa que ferveu.

### CFW500 (SC-01)

![CFW500](guia/32-inst-cfw500.jpg)

A tabela mostra os parâmetros que a rede precisa e o valor de agora. O padrão de fábrica (P0204 = 5) só é aceito com o motor parado. Depois, parametrize pela HMI na aba **Inversor**.

## 9. Missões e falhas

![Aba Aula](guia/13-aula.jpg)

| Nº | Missão | O que o simulador confere |
|---|---|---|
| 1 | Curva de reação da vazão | ensaio em degrau concluído no FIC-01 |
| 2 | Vazão sintonizada | SP de 8 para 14 L/min, sobressinal < 10 %, acomodação < 20 s |
| 3 | Pressão constante | 1,2 bar pelo inversor; válvula entre 30 % e 80 %; ±0,10 bar por 30 s |
| 4 | Nível sem transbordar | de 20 para 50 cm sem passar de 53 cm; ±1 cm por 30 s |
| 5 | Cascata contra distúrbio | cascata em 40 cm; bomba de 85 % para 65 %; nível dentro de ±1,5 cm |
| 6 | Temperatura com tempo morto | de 30 para 45 °C, sobressinal < 2 °C; ±0,5 °C por 60 s |
| 7 | Método do relé | ensaio do relé e uma sintonia aplicada |
| 8 | Diagnóstico | acertar a falha surpresa |
| 9 | Calibrar o VEGASON 61 | depois do Reset: 0 % = 1,100 m e 100 % = 0,300 m; nível lido igual ao do tanque |
| 10 | Transmissores Smar em faixa | PT-01, LT-02 e TT-02 de fábrica ajustados para o projeto |
| 11 | Posicionador FY301 | auto setup, Lin, ar para abrir, Auto |
| 12 | PT100 TR66 com TMT182 | Pt100, ligação certa, 0 a 100 °C, 4-20 mA |
| 13 | CFW500 na rede | padrão de fábrica e os cinco parâmetros pela HMI; a bomba obedece |
| 14 | Medidor de vazão Promag W 10 | 25 dm³/min e corte de 0,3; leitura igual à vazão real |
| 15 | Segurança do aquecedor | VEGASWING, SI5000, KP 81 e EPack ajustados e o aquecedor ligado |
| 16 | Emergência e religamento | BE-01 apertado com a planta rodando, destravado, Q1 religado e bomba e aquecedor de volta |

Falhas para diagnóstico (o professor escolhe uma, ou sorteia uma **surpresa**):

| Nº | Falha | Pista |
|---|---|---|
| 1 | Válvula FV-01 agarrando | a vazão anda em degraus e a malha oscila em dente de serra |
| 2 | Falta de ar no posicionador | a saída vai a 100 % e a vazão fica em zero |
| 3 | Ruído no medidor de vazão | o FIT-01 treme e a válvula não para |
| 4 | Eco falso no LT-01 | abaixo de 50 cm o ultrassom trava em 55 cm; o LT-02 continua mudando |
| 5 | PT100 do TT-01 aberto | a temperatura salta para o fim da escala (21,0 mA) |
| 6 | Tomada do PT-01 entupida | a pressão não muda quando a bomba muda |
| 7 | Uma resistência queimada | com 100 %, aquece menos do que antes |
| 8 | Rotor da bomba desgastado | menos pressão e vazão na mesma velocidade |
| 9 | Vazamento no TQ-02 | com a HV-01 fechada, o nível cai devagar |
| 10 | Zero do LT-02 deslocado | LT-01 e LT-02 discordam sempre do mesmo tanto |
| 11 | Filtro Y entupido | a vazão máxima caiu e a pressão subiu |
| 12 | Fio solto na segurança do aquecedor | tudo normal, mas o K2 não fecha: siga os 24 Vcc com o multímetro |
| 13 | Malha do PT-01 aberta | a pressão vai abaixo de zero e o PT-01 está em 0 mA |

## 10. Com o CLP (CODESYS)

**Quer ver funcionando antes de programar?** O botão **▶ Demonstração** liga um CLP virtual que conversa com o simulador pelos mesmos caminhos do seu: Modbus TCP (em 127.0.0.90:502; se o computador recusar, numa porta alternativa de 127.0.0.1) e EtherNet/IP com o inversor. O programa dele é o `PRG_PID.st`, com a cascata de nível ligada. Conectar ao seu CLP encerra a demonstração.

Sem CLP, os quatro controladores são do simulador. Com o CLP conectado, **o PID passa a ser o do seu programa**: o simulador só entrega as medições e obedece às saídas.

![Aba CLP](guia/14-clp.jpg)

Há duas redes ao mesmo tempo, como numa planta real:

- **Instrumentos por Modbus TCP.** O simulador é **cliente**; o CLP é o **servidor** (porta 502). O simulador não ocupa IP para isso.
- **Inversor por EtherNet/IP.** O CFW500 do simulador é um **adapter** no IP que o HUB reservou para ele (sugestão: 192.168.100.49).

### O simulador escreve no CLP (Holding Registers)

| Endereço | Variável | Conteúdo |
|---|---|---|
| 0 | FIT_01 | vazão, L/min × 100 |
| 1 | PT_01 | pressão, bar × 1000 |
| 2 | LT_01 | nível pelo ultrassom, cm × 10 |
| 3 | LT_02 | nível pelo hidrostático, cm × 10 |
| 4 | TT_01 | temperatura na saída do aquecedor, °C × 100 |
| 5 | TT_02 | temperatura do reservatório, °C × 100 |
| 6 | ZT_01 | posição da válvula, % × 100 |
| 7 | LSH_01 | 1 = relé da chave de nível alto desenergizado (alarme) |
| 8 | LSL_01 | 1 = relé da chave de nível baixo desenergizado (alarme) |
| 9 | FSL_01 | 1 = contato do monitor de fluxo aberto (sem vazão) |
| 10 | TSHH_01 | 1 = termostato atuado |
| 11 | K2_AQUEC | 1 = contator do aquecedor fechado |
| 12 | SI_01 | frequência do inversor, Hz × 10 |
| 13 | II_01 | corrente do motor, A × 100 |
| 14 a 19 | FIT_01_mA, PT_01_mA, LT_01_mA, LT_02_mA, TT_01_mA, TT_02_mA | corrente de cada malha, em µA (4000 a 20000) |

Os endereços 0 a 6 já vêm convertidos com a escala de projeto. Os endereços 14 a 19 trazem a corrente crua, para quem quiser fazer a escala no programa do CLP. Os dois saem dos mesmos 4 a 20 mA: instrumento mal configurado erra nos dois.

### O simulador lê do CLP (Input Registers)

| Endereço | Variável | Conteúdo |
|---|---|---|
| 0 | FY_01 | válvula FV-01, % × 100 |
| 1 | TY_01 | potência do aquecedor, % × 100 |
| 2 | SY_01 | referência analógica do inversor (AI1), % × 100: só se não usar EtherNet/IP |
| 3 | CMD_B01 | 1 = gira a bomba (DI1): só se não usar EtherNet/IP |

**Criar todos os endereços é opcional.** O que faltar no CLP fica em 0, a tela avisa quais faltam e a conexão continua.

### Passo a passo

1. No CODESYS, no adaptador Ethernet do CLP, adicione um **Modbus TCP Slave Device** com 14 Holding Registers e 4 Input Registers, porta 502.
2. Importe a lista de variáveis `GVL_SIM.st` (link na aba CLP) e confira os endereços %IW e %QW com o mapeamento do seu projeto.
3. Para o inversor: instale o **arquivo EDS** do CFW500 (link na aba CLP), adicione um **EtherNet/IP Scanner** e, embaixo dele, o CFW500 com o IP do simulador. Conexão **100/150**, com 2 palavras de saída (controle e referência) e 2 de entrada (estado e velocidade).
4. Use o programa exemplo `PRG_PID.st`: ele traz um bloco PID escrito à mão e as quatro malhas.
5. No simulador, aba **Inversor**, clique em **Preparar para a rede**.
6. Na aba **CLP**, informe o IP do CLP e clique em **Conectar ao CLP**.

Palavra de controle do inversor (P0684): bit 0 Gira, bit 1 Habilita geral, bit 2 sentido horário, bit 4 remoto, bit 7 reset. Para girar: 16#0017. Referência (P0685): 8192 = 60 Hz.

Se o CLP cair, a válvula fecha e o aquecedor desliga (posição segura).

## 11. Realidade virtual no celular

Precisa de um celular, um óculos tipo VR Box e o celular no **mesmo Wi-Fi** do computador.

![Janela da realidade virtual](guia/16-vr-janela.jpg)

1. Clique em **Realidade virtual** no topo.
2. Escolha como a pessoa vai comandar: **pelo olhar** (sem nada na mão) ou **pelo teclado ou mouse deste PC**.
3. Aponte a câmera do celular para o **QR Code**.
4. O celular avisa que "a conexão não é particular". É esperado: toque em **Avançado** e **Continuar** (no iPhone: **Mostrar detalhes** e **visitar este site**).
5. Toque em **Entrar com o óculos**, deite o celular e encaixe no óculos.

![Tela de preparo no celular](guia/17-vr-celular.jpg)

![Dentro do óculos](guia/18-vr-oculos.jpg)

### Comandando por este PC

| Tecla | O que faz |
|---|---|
| ↑ ↓ | anda para a frente e para trás, para onde a pessoa olha |
| ← → | vira o corpo 30° |
| V, ou botões esquerdo e direito do mouse juntos | vira de costas (meia-volta de 180°) |
| Espaço | clica no que está sendo olhado |
| Enter | próximo ponto de observação |
| C | abre e fecha a mesa de comandos |

Com **Usar o teclado e o mouse**, o mouse vira só o corpo, em passos de 30°. O rosto continua mandando no olhar.

![Barra de comando na tela do PC](guia/20-vr-comando-pc.jpg)

### Mesa de comandos

A tecla **C** (ou o botão **Comandos** do menu do olhar, olhando para os pés) abre uma mesa na frente da pessoa. Ela tem seis páginas:

| Página | O que dá para fazer |
|---|---|
| Malhas | SP, manual/automático e saída dos quatro controladores |
| Planta | ponto de partida, bomba, estratégia, HV-01, velocidade da bomba, válvula FV-01, aquecedor, rearme do termostato e tempo da planta |
| VEGASON 61 | o visor e as quatro teclas do módulo de ajuste, reset de fábrica e calibração de projeto |
| Instrumentos | chave magnética em Z ou S do transmissor Smar escolhido, ajustes do SI5000, rearme do KP 81, comissionar do zero e deixar tudo pronto |
| Inversor CFW500 | as teclas e o visor da HMI do inversor, e abrir ou fechar a porta do painel |
| Painel elétrico | disjuntores, fusíveis F10, emergência e a porta |

![Mesa de comandos dentro do óculos](guia/19-vr-mesa.jpg)

A mesa só funciona com a tela do simulador aberta neste PC: os comandos passam por ela.

### Pontos de observação

| Nº | Ponto |
|---|---|
| 1 | Visão geral da planta |
| 2 | Reservatório, bomba e motor |
| 3 | Pressão, vazão e válvula de controle |
| 4 | Tanque de processo e nível |
| 5 | Aquecedor, temperatura e resfriador |
| 6 | Painel: inversor e indicadores |
| 7 | Do alto |

O botão **Ver nesta tela o que o óculos vê** mostra para a turma, no projetor, o que o colega está vendo.

### Problemas comuns da realidade virtual

| O que acontece | O que fazer |
|---|---|
| O celular não abre o endereço | conferir o Wi-Fi; escolher outro endereço na lista da janela; liberar as portas no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos |
| A imagem não acompanha a cabeça | a página foi aberta por `http://`. Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Vejo duas imagens que não fecham | ajuste a distância entre as lentes do óculos |

## 12. O que é fiel e o que foi simplificado

- **Instrumentos reais:** LD301, TT301, FY301, VEGASON 61 e TR66 com TMT182 usam o mesmo modelo dos simuladores deles no HUB (menus, parâmetros e limites). Promag W 10, VEGASWING 61, SI5000, KP 81 e EPack foram modelados para esta planta com os elementos de ajuste e os valores de fábrica dos manuais; a lista do que veio de documento e do que é valor de exemplo está em `docs/fontes.md`.
- **De catálogo:** 4 a 20 mA e limites NAMUR dos transmissores Smar, ar para abrir do FY301, parâmetros, HMI e palavras de rede do CFW500, dados de placa do motor de 1,5 kW, flanges ASME classe 150.
- **Calculado:** leis de afinidade da bomba, válvula de igual porcentagem (R = 50), balanço de massa do tanque, balanço de energia do aquecedor, tempo morto pelo volume do tubo.
- **Valor de exemplo:** o tamanho dos tanques, a curva da bomba, o Kvs da válvula, a potência do aquecedor e os ruídos. É uma planta didática, não a cópia de um skid de catálogo. A lista completa está em `docs/fontes.md`.
- **Cenário:** o galpão e tudo que está fora da base azul da planta (ponte rolante, pipe rack, compressor, CCM, tanques TQ-101 e TQ-102, pátio) são ambientação. Não entram na simulação e não têm modelo de fabricante.
- **Não simulado:** comunicação HART pela rede (os parâmetros HART são ajustados na tela; para o CLP só vai o 4 a 20 mA), cavitação, golpe de aríete, perda de calor para o ambiente nos tubos.
- **Simplificado nos instrumentos novos:** o Promag W 10 não tem o menu do visor (o toque só troca de página; os parâmetros ficam na aba), nem totalizador, pulso ou detecção de tubo vazio atuando; o QuickCode do EPack tem só os itens que esta planta usa, com os nomes do guia da versão de duas fases, e o Enter reabre o QuickCode direto (no aparelho, passa pelo menu de acesso); o atraso do SI5000 (3 s) é valor de exemplo.
- **Painel elétrico:** o circuito (o que cada disjuntor alimenta, a cadeia X1:20 a X1:24, a bobina URMP em série com a emergência) é um projeto de exemplo desta planta. Não há curto-circuito, desarme por sobrecarga nem choque elétrico simulados. Num painel de verdade, medir com tensão exige habilitação (NR-10) e equipamento de proteção.
- **CLP virtual da demonstração:** é um programa dentro do simulador, não um CLP de mercado. Ele usa Modbus TCP e EtherNet/IP de verdade para falar com o simulador, mas não roda CODESYS nem aceita o seu programa.
- **Interior do painel:** o CFW500, o EPack, o disjuntor-motor WEG MPW18 (45 × 97 × 77 mm, com a bobina URMP) e o contator WEG CWB32 (45 mm de largura) seguem os catálogos; o desenho da frente do MPW18 e do CWB32 é aproximado. Os demais componentes são genéricos. A fiação é ilustrativa: mostra por onde cada tipo de cabo anda, não é o diagrama elétrico fio a fio.
- **3D dos instrumentos:** refeito na 1.5.0 olhando a foto oficial e o desenho dimensional de cada um.
  - **Com as cotas do desenho do fabricante:** Smar (carcaça Ø 83 × 114 mm; LD301 com flanges de 72,5 mm e 69,6 mm entre as faces; FY301 com 260 mm de altura e manômetros a cada 45 mm), VEGASON 61, CFW500 mecânica A (75 × 189 × 150 mm).
  - **Com as medidas principais do catálogo e a forma tirada das fotos:** Promag W 10 (258 mm do eixo ao topo, 200 mm de face a face), VEGASWING 61 (tampa Ø 79, 117 mm, garfo de 40), SI5000 (Ø 50 × 113 mm), KP 81 (84 × 61 × 44 mm), EPack (129 × 51 × 136 mm) e o cabeçote do TR66.
  - **Aproximado:** raios, detalhes pequenos, textos das etiquetas de dados (ilustrativos) e o desenho interno. Nenhum é modelo CAD do fabricante. Leitos de cabos, eletrodutos, coletor de ar e caixa de junção são ambientação.
- **3D do processo:** os flanges seguem a ASME B16.5 (algumas válvulas foram um pouco reduzidas para caber no skid). Tanques, base, estruturas, aquecedor, resfriador, válvula de alívio e filtro regulador têm a forma usual desses equipamentos, sem copiar um modelo de fabricante. As ondas, as bolhas e o vapor são ilustração: acompanham a vazão e a temperatura calculadas, mas não são cálculo de escoamento. HV-02, HV-03, VR-01 e a válvula de alívio são só desenho.

## 13. Guardar e restaurar

O simulador guarda em `data/` as sintonias, a estratégia, as missões feitas e os parâmetros do inversor. **Restaurar original**, no HUB, apaga tudo e volta ao estado de fábrica.

## 14. Fora do HUB

1. Rode `INSTALAR.bat` uma vez (instala o Node.js se faltar e libera as portas 3490, 8490, 44818 e 2222 no firewall).
2. Rode `INICIAR_SIMULADOR.bat`.
3. Abra `http://localhost:3490`.

## 15. Problemas comuns

| O que acontece | O que fazer |
|---|---|
| A vazão não sai de zero | bomba desligada, válvula fechada ou sem ar de instrumentos (aba Processo) |
| O aquecedor não liga | chave desligada, vazão abaixo de 1,5 L/min, termostato desarmado (use Rearmar depois de esfriar), Q2, F2 ou F10 desligados, ou emergência apertada. O cartão Painel elétrico (aba Inversor) diz onde a cadeia abriu |
| O inversor está apagado | Q0 ou Q1 desligado. Depois da emergência ou de falta de energia, o Q1 só volta à mão |
| Todos os transmissores em 0 mA | F1 ou F2 desligado no painel |
| O controlador não aceita AUTO | o CLP está no comando (aba CLP) ou o atuador já está com outra malha: confira a estratégia |
| O nível demora muito | é assim mesmo: use Tempo × 10 ou × 20 |
| O inversor não obedece ao CLP | clique em Preparar para a rede e confira o IP do adapter no scanner |
| O CLP não conecta | confira o IP, a porta 502 e se o Modbus TCP Slave Device está no projeto |
