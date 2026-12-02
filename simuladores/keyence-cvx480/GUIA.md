# Sistema de visão Keyence CV-X480 — modo avançado (telas do manual)

Simulador do controlador de visão **CV-X480** com as telas do *CV-X Series User's Manual*: modo de configuração
(Setup), modo de execução (Run), Catálogo de ferramentas, tela de edição de ferramenta, Saída EtherNet/IP,
Execução, Utilidade, Global e Ajustes da câmera. As ferramentas **processam a imagem de verdade**: a câmera
"fotografa" peças geradas pelo simulador (com defeitos que você escolhe) ou fotos suas, e o resultado vai ao CLP
pela EtherNet/IP, no mesmo mapa de memória do CV-X real.

Ele não substitui o simulador "Sistema de visão Keyence CV-X400" do HUB: os dois convivem, cada um no seu IP.

| | CV-X400 (simulador anterior) | **CV-X480 (este)** |
|---|---|---|
| IP na SIM-HUB | 192.168.100.21 | **192.168.100.25** |
| Tela | parecida com o CV-X | telas do manual, PT e EN |
| Ferramentas | resultado sorteado pelo cenário | **processamento da imagem** |
| Programas | 041 e 042 fixos | 041 e 042 + 5 exemplos + os que você criar |
| Imagem | desenho | peças geradas (6 cenas) e fotos carregadas |

![Modo de execução (Run)](guia/tela-run.webp)

## 1. Como a tela está organizada

O desenho segue a página 1-5 do manual (modo Setup) e a 1-7 (modo Run). A tela tem 1024 x 768, como o monitor do
CV-X, e se ajusta ao tamanho da janela (mouse ou tela de toque).

![Modo de configuração (Setup)](guia/tela-setup.webp)

| Área (Setup) | O que faz | Manual |
|---|---|---|
| **Conf.043 VALIDADE_LOTE ▼** | menu do programa: Trocar programa, Novo, Copiar, Excluir, Editar nome. Um `*` amarelo indica alteração ainda não salva | 1-23, 1-54 |
| **Salvar** | grava o programa (no simulador: pasta `data/`). Sem salvar, a alteração some ao fechar | 1-54 |
| **Edit ▼** | editar, excluir, copiar e colar ferramenta | 1-16 |
| **Global ▼** | Comunicação e E/S (Rede, EtherNet/IP), Sistema (idioma PT/EN, nome do controlador) | 5-1 |
| **Lista de erros** | aparece quando falta algo (ex.: imagem de referência não registrada) | 1-6 |
| **Prog. Hora / Interv** | tempo da última inspeção e intervalo entre triggers | 1-7 |
| **Executar / Saída / Utilidade** | condições de execução, saída EtherNet/IP, monitores e estatística | 3-95, 3-98, 4-2 |
| **Ir p/ Modo Execução** | liga o RUN: a câmera passa a aceitar o TRG1 do CLP | 1-18 |
| **Status Total** | OK (verde) ou NG (vermelho) da última inspeção | 1-6 |
| **Aj. câmera** | obturador, sensibilidade, shift/span, iluminação | 3-4 |
| **Adic. ferram. / Ajuste pos.** | abre o Catálogo de ferramentas / a ferramenta de ajuste de posição | 1-32, 1-53 |
| **Faixa de ferramentas** | uma miniatura por ferramenta (barra verde OK, vermelha NG). Toque = seleciona, toque duplo = edita, botão direito (ou segurar o dedo) = menu | 1-6 |
| **Barra de vista** | Imagem atual / de referência; Raw 1 (sem gráficos), Raw 2, Imagem extraída, Filtrada; mostrar todas as regiões; medir de novo; zoom | 1-13 |
| **Imagem** | roda do mouse = zoom; com zoom, arrastar = mover a imagem; botão direito = menu da ferramenta; engrenagem = perfil de intensidade (1-15) | 1-14 |
| **Resultado** | itens medidos com os limites inferior e superior; ◀ ▶ passa de ferramenta | 1-6 |
| **Faixa de imagens** (ícone de filme) | as últimas 60 imagens; no Setup, tocar numa imagem mede de novo com os ajustes atuais | 1-19 |
| **Registrar imagem** | grava a imagem exibida como referência (1 - 000 a 1 - 899) | 1-26 |
| **Exec** e captura contínua | no Setup é medição de teste (não vai ao CLP); no Run conta e atualiza a saída | 1-6 |

No modo Run (primeira figura) ficam a data e a hora da última medição, **Cont**, **Cont NG**, a aba **S00** da tela
de operação e o botão de **Estatística**.

## 2. A peça na frente da câmera (Painel do simulador)

O botão **Painel do simulador**, no alto, abre o que não existe no equipamento: a peça, os defeitos, as fotos, o
disparo automático, os sinais EtherNet/IP, o mapa de bytes e os eventos.

![Cenas geradas](guia/cenas.webp)

| Cena | Defeitos que você pode ligar |
|---|---|
| Etiqueta com validade e lote | sem etiqueta, logotipo ausente, falta caractere, impressão borrada, lote errado, faixa vermelha, tinta fraca, código de barras falhado. Os textos de validade e lote são editáveis |
| Placa eletrônica (PCB) | capacitor ausente, pino torto, pino faltando, LED vermelho, LED apagado, parafuso faltando, CI girado |
| Flange com furos (luz de fundo, 4 px/mm) | falta 1 furo, Ø externo 80,45 mm, Ø interno 39,70 mm, rebarba, sem peça |
| Bandeja de tampas (12) | falta tampa, tampa vermelha, tampa fora do lugar, tampa sem lacre, tampa solta a mais |
| Blister de comprimidos (10) | falta comprimido, quebrado, manchado, de outro produto (amarelo), dois num alvéolo |

- **Variação de posição e de ângulo**: cada peça chega um pouco deslocada e girada, como numa esteira. É por isso
  que os programas usam a ferramenta de **ajuste de posição**.
- **Produção**: sorteia um defeito em X % das peças (bom para deixar o CLP separando OK e NG sozinho).
- **Fotos**: carregue JPG/PNG da sua peça. A foto é ajustada para 640 x 480 (câmera VGA) e passa pelo obturador e
  pela sensibilidade da câmera. Em sequência, cada trigger pega a próxima foto.
- **Disparo automático**: um "sensor de presença" que manda trigger a cada N ms (só no modo Run).

![Painel do simulador](guia/painel.webp)

### Ligação com a célula robótica 3D

Com o cartão **Célula robótica 3D guiada por Sistema de Visão** aberto no HUB, a peça na frente da câmera passa a ser a que
está na esteira da célula: mesma posição, mesmo ângulo, mesmo defeito e a iluminação que o CLP ligou. O Painel do
simulador mostra o aviso **"Ligado à célula robótica 3D"** e as escolhas de peça e defeito deixam de valer enquanto
a ligação durar. Se a célula fechar, em 4 segundos a câmera volta a usar a peça do Painel.

- Vale para os programas genéricos (043 a 048 e os criados por você). Os programas 041 e 042 não usam a peça da célula.
- Disparo sem peça sob a câmera fotografa a esteira vazia; disparo com a esteira andando pode cortar a peça.
- Essa ligação é só entre os simuladores (faz o papel de "a câmera está apontada para a esteira"). O CLP continua
  falando com a câmera por EtherNet/IP, sem nenhuma mudança.


## 3. Os programas que já vêm na câmera

| Programa | Cena | Para que serve |
|---|---|---|
| 041 INSPECAO_ETIQUETA | 6 QR codes | o mesmo das aulas anteriores (resultado sorteado, mesmo mapa de dados) |
| 042 DISCO_FUROS | flange | o mesmo das aulas anteriores |
| **043 VALIDADE_LOTE** | etiqueta | ajuste de posição, cor, **OCR** de validade e lote, contagem de bordas |
| **044 PLACA_PCB** | placa | contagem de pinos, **passo** dos pinos, cor do LED, presença do capacitor |
| **045 BANDEJA_TAMPAS** | tampas | contagem por **cor** (azuis = 12, outras = 0) |
| **046 BLISTER** | blister | contagem, **menor e maior blob** (quebrado / dobrado), manchas, cor |
| **047 FLANGE_MEDIDAS** | flange | furos por blob em anel, Ø externo e interno por **largura de borda** |
| **048 CELULA_ROBO** | placa (PCB) | o 044 mais parafuso e CI girado; o padrão do T100 fica no **centro da placa** e X, Y e ângulo vão para a área de bytes, para guiar o robô da **célula robótica 3D** |

Ao trocar de programa genérico, a cena do painel acompanha (troca de produto na linha). Os programas 041 e 042 usam
os cenários e as falhas de antes.

**Exercícios prontos** (defeitos que os exemplos de propósito **não** pegam):

- 044: *parafuso faltando* e *CI girado*. Dica: Área preto/branco no furo do parafuso; Busca de padrão no CI.
- 045: *tampa fora do lugar* e *tampa sem lacre*. Dica: Blob com Rótulo julgado e centro de gravidade; Intensidade no anel.
- 043: *tinta fraca* passa às vezes. Dica: Intensidade nos textos ou Correlação mínima maior no OCR.

## 4. Montando um programa do zero (o fluxo do manual)

1. Toque em **Ir p/ Modo Config.** (no Run) para ir ao modo de configuração (Setup).
2. Toque no nome do programa (**▼**) **> Novo**: escolha o número (**No.**) e o nome e toque em **Executar**. Ele já
   é carregado e a tela mostra o **Guia de criação** (capturar, ajustar a câmera, adicionar ferramentas).
3. No **Painel do simulador**, escolha a cena **sem defeitos** e toque em **Exec** para capturar uma peça boa.
4. **Registrar imagem > Salvar >>** (em "Salvar em", 1 - 000). Essa é a imagem de referência: as regiões e os padrões são
   desenhados nela.
5. **Adic. ferram.**: escolha a categoria e a ferramenta no **Catálogo de ferramentas** e toque em **Adicionar**.
   Os itens com o traço vermelho existem no CV-X real, mas não estão simulados.

   ![Catálogo de ferramentas](guia/catalogo.webp)

6. A tela de edição abre (manual 1-32, passo 3). Siga as seções de cima para baixo, como o "Fluxo de ajuste" de
   cada ferramenta no capítulo 2:
   - **Região de inspeção**: arraste as alças **verdes** (tamanho), a **vermelha** (ângulo, no retângulo girado)
     ou o meio (mover). O ícone abre, no próprio painel da direita, a forma (retângulo, retângulo girado, círculo,
     anel, oval) e os valores da região.
   - **Extrair cores** (Cinza, Cor para binário, Cor para escala de cinza; botão **Pegar** e depois toque na
     imagem para escolher a cor) e **Realçar imagem** (Binário, Contraste, Expandir, Contrair, Mediana, Média, Remover ruído).
   - **Binário** (Área e Blob): histograma da região com LO e UP, e **Ajuste automático**.
   - **Gráfico de bordas** (ferramentas de borda): a curva da derivada e a linha da sensibilidade.
   - **Condições de detecção** e **Ajuste de posição** (qual ferramenta de ajuste a região segue).
   - **Condições de julgamento**: limite superior e inferior (toque no campo; "Sem limite" = `--------`).
     **+ Item de julgamento** acrescenta outro item medido.
   No topo aparecem o tempo e os valores medidos ao vivo. Os ícones da primeira caixa abrem os ajustes por cima do
   painel da direita (**. . . > Região de inspeção**, **. . . > Extrair cores**, **. . . > Realçar imagem**), com
   **OK** e **Cancelar** próprios, como no equipamento:

   ![Região por valores no painel da direita](guia/edicao-regiao.webp)

   ![Edição do OCR](guia/edicao-ocr.webp)

7. **OK** grava a ferramenta (o **Cancelar** de uma ferramenta nova a remove).
8. Repita para as outras ferramentas. A primeira deve ser a de **ajuste de posição** (categoria Ajuste de posição):
   as ferramentas criadas depois já seguem ela.

   ![Edição da busca de padrão: região do padrão (verde) e de busca (azul)](guia/edicao-padrao.webp)

9. **Saída > EtherNet/IP**: escolha o que vai para o CLP (seção 6).
10. **Salvar** e **Ir p/ Modo Execução**.

O botão **Executar** define quando cada ferramenta roda: Sempre, Nunca ou "Seguir o julgamento de" outra ferramenta
(OK ou NG). Ferramenta pulada não entra no julgamento e, na área de bytes, sai 0 ou mantém o valor anterior
(Saída > EtherNet/IP > "Saída quando a ferramenta é pulada").

![Condições de execução](guia/execucao.webp)

## 5. Ferramentas simuladas

| Ferramenta (Lista de funções) | Itens medidos | Condições de detecção | Também no Catálogo como |
|---|---|---|---|
| Área | Área (pixels) | cor de detecção + binário | Julgado c/ área preto/branco, Julgado c/ área de cor, Área preto e branco |
| Blob | Rótulos, Área, Centro de gravidade X/Y, Circularidade, Perímetro, Feret X/Y, Ângulo maior | cor, contagem, filtro de área, preencher furos, borda ativa, ordem, rótulo julgado | Contagem de clusters, Posição de cluster |
| Busca de padrão (Pattern Search) | Contagem, Posição X/Y, Ângulo, Match % | faixa de ângulo, contagem, sensibilidade, precisão, Match % mín., ordem | Julgado/Posição/Contagem p/ padrão (tons) |
| ShapeTrax2 | os mesmos | os mesmos (busca pelas bordas do padrão) | ... p/ padrão (perfil) |
| Posição de borda | Contagem de bordas, Posição X/Y | varredura →←↓↑, direção (claro p/ escuro...), sensibilidade %, filtro, intensidade mín., rótulo | Posição de borda, Contagem de bordas |
| Largura de borda | Largura, Contagem, Ponto médio | vão externo, interno ou bordas especificadas | Medir largura |
| Passo de borda | Contagem de passos, Passo máx./mín./médio | passo do vão ou de centro, primeira borda | Medir passo |
| Intensidade | Média, Desvio, Máx., Mín. | - | Julgado c/ sombreamento |
| Detecção de cor | Médias R, G, B (ou H, S, B), Desvio, Intensidade | RGB ou HSB | Julgado c/ componente de cor |
| OCR | String lida, Nº de caracteres, Correlação, Estabilidade | cor da fonte, suavização, correlação e estabilidade mín., restringir caracteres, biblioteca | Identificar caracteres |
| Ajuste de posição (padrão, perfil ou borda) | os da ferramenta de base | + direção de ajuste (X, Y, θ) | categoria Ajuste de posição |

Como os algoritmos funcionam (o suficiente para explicar em aula):

- **Binário**: o pixel com intensidade entre LO e UP vira branco. "Cor para binário" deixa branco só o que está perto
  da cor escolhida (H, S, B com tolerância).
- **Blob**: separa as manchas brancas (ou pretas) ligadas entre si e mede cada uma. A **ordem** e o **rótulo julgado**
  escolhem qual mancha é julgada: no 046, ordem "Área: Cresc" e rótulo 0 = o **menor** comprimido.
- **Busca de padrão**: compara a imagem com o padrão registrado (correlação normalizada) em vários ângulos, primeiro
  numa imagem reduzida e depois com precisão de subpixel. O Match % é a correlação.
- **Bordas**: a região vira um perfil (média das linhas na direção da varredura); a borda é um pico da derivada maior que
  a **sensibilidade %** do maior pico e que a **intensidade mínima**.
- **OCR**: separa linhas e caracteres pela projeção ("onda"), normaliza cada caractere e compara com a **biblioteca**
  (a fonte matricial da cena + os caracteres que você registrar em **Ajustes da biblioteca > Registrar em lote**, para
  as suas fotos). Na string registrada, `?` vale qualquer caractere e os espaços não contam.
- **Ajuste de posição**: mede onde o padrão está agora e onde estava na imagem de referência; as regiões das outras
  ferramentas são deslocadas e giradas pela diferença. Se o ajuste falhar, as ferramentas que dependem dele dão NG.

**Câmera** (Aj. câmera): obturador mais rápido escurece a imagem; sensibilidade maior clareia e aumenta o ruído;
Shift e Span são o controle de ganho (página 3-5). A **intensidade da iluminação** é do simulador.

**Tempo**: o Prog. Hora mostra um tempo de controlador (o processamento real em JavaScript é ~4 vezes mais lento e
roda separado, num *worker*, para não atrasar a EtherNet/IP).

![Blob com o histograma do Binário](guia/edicao-blob.webp)

## 6. EtherNet/IP: o que vai para o CLP

O simulador é um **adapter EtherNet/IP** com a identidade do EDS `Keyence_5005_0102.eds` (CV-X400 Series, ao qual o
CV-X480 pertence). O CLP é o scanner: assembly **101** (saída do CLP, O→T) e **100** (entrada do CLP, T→O).
Mapa conforme o manual (6-141 e 6-142):

| Assembly 100 (CLP lê) | Conteúdo |
|---|---|
| byte 0 | bit0 Cmd Complete · bit1 Cmd Err · bit2 Cmd Ready · bit3 **Result Ready** · bit4 Result OR |
| byte 1 | bit0 **READY1** (aceita trigger) |
| byte 2 | bit0 **ACK1** (trigger aceito) |
| byte 3 | bit0 **BUSY** · bit1 ERROR · bit3 **RUN** |
| bytes 4..11 | **área de bits**: Tool Judge Value 0..63 (0004:bit0 ... 0011:bit7) |
| bytes 12..13 | Error code |
| bytes 16..19 | Total count |
| bytes 48.. | **área de bytes**: Result Data 1, 2, 3... (4 bytes cada) |

| Assembly 101 (CLP escreve) | Conteúdo |
|---|---|
| byte 0 | bit0 Command request (recusado: a troca de programa é feita na câmera) · bit3 **Result ack** · bit4 Error reset |
| byte 1 | bit0 **TRG1** |

**Sequência de uma inspeção**: TRG1 sobe → ACK1 = 1, READY1 = 0, BUSY = 1, Result ready = 0 → fim: dados e bits
atualizados, Total count + 1, BUSY = 0, READY1 = 1, **Result ready = 1** → o CLP lê e liga o **Result ack** → Result
ready = 0. TRG1 desce → ACK1 = 0. No modo Setup o TRG1 é ignorado (RUN = 0).

**Área de bits** (Saída > EtherNet/IP > Área de bits): cada endereço recebe um item (Status Total ou uma ferramenta) e
o momento de ligar (**No estado NG** ou **No estado OK**). Deixe o **0004:bit6** livre: no EDS da Keyence o "Tool Judge
Value6" aponta para o parâmetro errado e o CODESYS não o mapeia como BOOL.

![Área de bits](guia/saida-bits.webp)

**Área de bytes** (Saída > EtherNet/IP > Área de bytes > **Selecionar dados**): os itens saem na ordem da lista, a
partir do byte 48, 4 bytes cada.

| Tipo de dado | Como sai |
|---|---|
| Valor medido com casas decimais (posição, ângulo, Match %, largura...) | **ponto fixo**: DINT = valor x 1000 (padrão) ou **ponto flutuante**: REAL (Global > EtherNet/IP > Ponto decimal) |
| Valor medido inteiro (contagem, rótulos, área) | DINT sem x 1000 |
| Valor julgado | DINT 0 = OK, 1 = NG |
| Variáveis | Cont total, Cont OK, Cont NG, Prog. Hora e Interv (ms, como os decimais), Nº de execução; Data e hora = 6 DINT (ano, mês, dia, hora, min, s) |
| String do OCR | 20 DINT, 1 caractere ASCII por DINT (0 depois do fim) |

![Área de bytes](guia/saida-bytes.webp)

O **mapa de cada programa** aparece no Painel do simulador ("Mapa da área de bytes") com o número de bytes que o
scanner precisa ler. O **Monitor de memória EtherNet/IP** (Utilidade) tem a mesma organização do equipamento: a
primeira tela mostra as áreas e o estado da comunicação cíclica (Conectado, em verde, quando o CLP abre a conexão), e
**Ver lista** abre os dados recebidos ou enviados, bit a bit e de 4 em 4 bytes (decimal sem sinal, com sinal ou hexa).

![Monitor de memória EtherNet/IP](guia/monitor-eip.webp)

![Lista de dados enviados ao CLP: bits de estado, Tool Judge Value e Result Data](guia/monitor-eip-lista.webp)

**Utilidade** mostra todas as funções do CV-X, na mesma ordem do equipamento. As que estão em cinza existem no
controlador real, mas não neste simulador (seção 10). **Estatística** guarda os valores medidos de cada inspeção dos
programas genéricos: lista de medidas, acumulado (executadas, OK, NG, rendimento), dados estatísticos (máx., mín.,
desvio, média, Cpk) e gráfico de tendência com os limites.

![Utilidade](guia/utilidade.webp)

![Estatística](guia/estatistica.webp)

### Mapas dos programas de exemplo

(Gerados do próprio código do simulador; ponto decimal = ponto fixo.)

#### 043 VALIDADE_LOTE

| Ferramenta | Tipo (Catálogo) | O que verifica | Tolerância |
|---|---|---|---|
| T100 | Ajuste de posição c/ padrão (tons) | Posição da etiqueta (logotipo) | Match % ≥ 70 |
| T101 | Julgado c/ componente de cor | Faixa de cor verde | Média R ≤ 100; Média G ≥ 110 |
| T102 | Identificar caracteres (OCR) | Validade | String lida = "VAL29/11/27"; Correlação ≥ 70 |
| T103 | Identificar caracteres (OCR) | Lote e hora | String lida = "L2611A14:32"; Correlação ≥ 70 |
| T104 | Contagem de bordas | Barras do código | Contagem de bordas = 22 |

Área de bits: 0004:bit0 = Status Total NG · 0004:bit1 = Status Total OK · 0004:bit2 = T100 NG · 0004:bit3 = T101 NG · 0004:bit4 = T102 NG · 0004:bit5 = T103 NG · 0004:bit7 = T104 NG

| Bytes | Result Data | Dado | Formato |
|---|---|---|---|
| 48..51 | 1 | T100 Posição X | DINT (valor x 1000) |
| 52..55 | 2 | T100 Posição Y | DINT (valor x 1000) |
| 56..59 | 3 | T100 Ângulo | DINT (valor x 1000) |
| 60..63 | 4 | T100 Match % | DINT (valor x 1000) |
| 64..67 | 5 | T104 Contagem de bordas | DINT |
| 68..147 | 6 | T102 String lida | 20 x DINT (1 caractere ASCII por DINT) |
| 148..227 | 26 | T103 String lida | 20 x DINT (1 caractere ASCII por DINT) |

Bytes de entrada mínimos no scanner: **228**

#### 044 PLACA_PCB

| Ferramenta | Tipo (Catálogo) | O que verifica | Tolerância |
|---|---|---|---|
| T100 | Ajuste de posição c/ padrão (tons) | Posição da placa (conector) | Match % ≥ 70 |
| T101 | Contagem de clusters | Pinos do conector | Rótulos = 8 |
| T102 | Medir passo | Passo dos pinos | Passo máx. ≤ 23; Passo mín. ≥ 21 |
| T103 | Julgado c/ componente de cor | LED verde | Média R ≤ 200; Média G ≥ 200 |
| T104 | Julgado c/ área específica preto/branco | Capacitor | Área ≥ 2000 |

Área de bits: 0004:bit0 = Status Total NG · 0004:bit1 = Status Total OK · 0004:bit2 = T101 NG · 0004:bit3 = T102 NG · 0004:bit4 = T103 NG · 0004:bit5 = T104 NG

| Bytes | Result Data | Dado | Formato |
|---|---|---|---|
| 48..51 | 1 | T101 Rótulos | DINT |
| 52..55 | 2 | T102 Passo médio | DINT (valor x 1000) |
| 56..59 | 3 | T103 Média R | DINT (valor x 1000) |
| 60..63 | 4 | T103 Média G | DINT (valor x 1000) |
| 64..67 | 5 | T104 Área | DINT |

Bytes de entrada mínimos no scanner: **68**

#### 045 BANDEJA_TAMPAS

| Ferramenta | Tipo (Catálogo) | O que verifica | Tolerância |
|---|---|---|---|
| T100 | Ajuste de posição c/ padrão (tons) | Posição da bandeja | Match % ≥ 70 |
| T101 | Contagem de clusters | Tampas azuis | Rótulos = 12 |
| T102 | Contagem de clusters | Tampas de outra cor | Rótulos = 0 |

Área de bits: 0004:bit0 = Status Total NG · 0004:bit1 = Status Total OK · 0004:bit2 = T100 NG · 0004:bit3 = T101 NG · 0004:bit4 = T102 NG

| Bytes | Result Data | Dado | Formato |
|---|---|---|---|
| 48..51 | 1 | T101 Rótulos | DINT |
| 52..55 | 2 | T102 Rótulos | DINT |
| 56..59 | 3 | Cont total | DINT |
| 60..63 | 4 | Cont NG | DINT |

Bytes de entrada mínimos no scanner: **64**

#### 046 BLISTER

| Ferramenta | Tipo (Catálogo) | O que verifica | Tolerância |
|---|---|---|---|
| T100 | Ajuste de posição c/ padrão (tons) | Posição do blister | Match % ≥ 70 |
| T101 | Contagem de clusters | Quantidade de comprimidos | Rótulos = 10 |
| T102 | Blob | Menor comprimido (quebrado) | Área ≥ 1700 |
| T103 | Blob | Maior comprimido (dobrado) | Área ≤ 2500 |
| T104 | Área preto e branco | Manchas escuras | Área ≤ 15 |
| T105 | Contagem de clusters | Comprimido de outro produto | Rótulos = 0 |

Área de bits: 0004:bit0 = Status Total NG · 0004:bit1 = Status Total OK · 0004:bit2 = T101 NG · 0004:bit3 = T102 NG · 0004:bit4 = T103 NG · 0004:bit5 = T104 NG · 0004:bit7 = T105 NG

| Bytes | Result Data | Dado | Formato |
|---|---|---|---|
| 48..51 | 1 | T101 Rótulos | DINT |
| 52..55 | 2 | T102 Área | DINT |
| 56..59 | 3 | T103 Área | DINT |
| 60..63 | 4 | T104 Área | DINT |

Bytes de entrada mínimos no scanner: **64**

#### 047 FLANGE_MEDIDAS

| Ferramenta | Tipo (Catálogo) | O que verifica | Tolerância |
|---|---|---|---|
| T100 | Ajuste de posição c/ padrão (tons) | Posição da flange | Match % ≥ 70 |
| T101 | Contagem de clusters | Furos da furação | Rótulos = 6 |
| T102 | Medir largura | Ø externo (px, 4 px/mm) | Largura da borda ≥ 319.2 e ≤ 320.8 |
| T103 | Medir largura | Ø interno (px, 4 px/mm) | Largura da borda ≥ 159 e ≤ 160.6 |

Área de bits: 0004:bit0 = Status Total NG · 0004:bit1 = Status Total OK · 0004:bit2 = T100 NG · 0004:bit3 = T101 NG · 0004:bit4 = T102 NG · 0004:bit5 = T103 NG

| Bytes | Result Data | Dado | Formato |
|---|---|---|---|
| 48..51 | 1 | T101 Rótulos | DINT |
| 52..55 | 2 | T102 Largura da borda | DINT (valor x 1000) |
| 56..59 | 3 | T103 Largura da borda | DINT (valor x 1000) |

Bytes de entrada mínimos no scanner: **60**

Programas 041 e 042: o mesmo mapa do simulador CV-X400 (041: QR maior nos bytes 48..263 e os 5 menores até o 463,
1 caractere por INT32; 042: Ø externo 48..51, Ø interno 52..55 em DINT mm x 1000 e furos 56..59).

![Flange com o Ø externo fora (T102 em NG)](guia/flange-ng.webp)

## 7. No CODESYS

1. Rede: o HUB cria o 192.168.100.10 (CODESYS) e o **192.168.100.25** para esta câmera na SIM-HUB.
2. Instale o EDS `Keyence_5005_0102.eds` (botão "Arquivos para o CLP" do cartão) e acrescente um **Ethernet** na
   placa SIM-HUB, um **EtherNet/IP Scanner** e, embaixo dele, o **CV_X400_Series** com o IP **192.168.100.25**.
3. Aba **Connections**: **RPI 20 ms** e multiplicador de timeout **x64** (1,28 s); T→O **ponto a ponto**. Tamanho de
   entrada de pelo menos o que o Painel do simulador pede (o padrão do EDS, 496 bytes, cobre todos os exemplos).
4. **I/O Mapping**: ligue uma variável com nome próprio a cada sinal: Result ready flag, READY1, ACK1, BUSY, ERROR,
   RUN, TRG1, Result ack. O "Tool Judge Value0" aparece como BYTE: é o **byte 4 inteiro** (bit0 = 0004:bit0...).
   A área de bytes fica em "User defined input data", que começa no **byte 24** do assembly: o Result Data 1
   (byte 48) é o 25º byte desse bloco. Com a entrada começando em %IB0, o byte 48 é o **%ID12**, o 52 é o %ID13 e
   assim por diante (confira o endereço inicial na coluna Address do I/O Mapping).
5. Em PLC Settings, ponha a "Bus cycle task" numa tarefa de 10 a 20 ms.

### Programa de exemplo (ST) para o 046 BLISTER

Variáveis ligadas no I/O Mapping (uma por sinal, sem vetores):

```iecst
VAR_GLOBAL
    Vis_READY1       : BOOL;    // assembly 100, byte 1 bit 0
    Vis_ACK1         : BOOL;    // byte 2 bit 0
    Vis_BUSY         : BOOL;    // byte 3 bit 0
    Vis_ERROR        : BOOL;    // byte 3 bit 1
    Vis_RUN          : BOOL;    // byte 3 bit 3
    Vis_ResultReady  : BOOL;    // byte 0 bit 3
    Vis_Julg         : BYTE;    // byte 4 (Tool Judge Value0..7)
    Vis_QtdComprim   : DINT;    // bytes 48..51  (%ID12)  T101 Rótulos
    Vis_AreaMenor    : DINT;    // bytes 52..55  (%ID13)  T102 Área
    Vis_AreaMaior    : DINT;    // bytes 56..59  (%ID14)  T103 Área
    Vis_AreaManchas  : DINT;    // bytes 60..63  (%ID15)  T104 Área
    Vis_TRG1         : BOOL;    // assembly 101, byte 1 bit 0
    Vis_ResultAck    : BOOL;    // assembly 101, byte 0 bit 3
    xSensorPeca      : BOOL;    // sensor de presença (ou um botão)
END_VAR
```

```iecst
PROGRAM PRG_Visao
VAR
    iEtapa       : INT := 0;
    rtSensor     : R_TRIG;
    tVigia       : TON;
    xPecaOk      : BOOL;
    xPecaNg      : BOOL;
    xFalhaVisao  : BOOL;
    udiPecas     : UDINT;
END_VAR

rtSensor(CLK := xSensorPeca);

CASE iEtapa OF
    0:  // pronto: espera a peça
        Vis_TRG1 := FALSE;
        Vis_ResultAck := FALSE;
        IF rtSensor.Q AND Vis_RUN AND Vis_READY1 THEN
            Vis_TRG1 := TRUE;                 // pede a captura
            iEtapa := 10;
        END_IF

    10: // a câmera aceitou o trigger
        IF Vis_ACK1 OR Vis_BUSY THEN
            Vis_TRG1 := FALSE;                // o pulso dura até o ACK1 (vários RPI)
            iEtapa := 20;
        END_IF

    20: // fim da inspeção
        IF Vis_ResultReady AND NOT Vis_BUSY THEN
            xPecaOk := Vis_Julg.1;            // 0004:bit1 = Status Total no estado OK
            xPecaNg := Vis_Julg.0;            // 0004:bit0 = Status Total no estado NG
            udiPecas := udiPecas + 1;
            Vis_ResultAck := TRUE;            // "li o resultado"
            iEtapa := 30;
        END_IF

    30: // a câmera baixa o Result ready
        IF NOT Vis_ResultReady THEN
            Vis_ResultAck := FALSE;
            iEtapa := 0;
        END_IF
END_CASE

// vigia: mais de 2 s esperando a câmera = falha
tVigia(IN := (iEtapa >= 10), PT := T#2S);
IF tVigia.Q OR Vis_ERROR THEN
    xFalhaVisao := TRUE;
    Vis_TRG1 := FALSE;
    Vis_ResultAck := FALSE;
    iEtapa := 0;
END_IF
```

A lógica foi validada ciclo a ciclo (20 ms) contra o núcleo do simulador, com produção aleatória (8 peças, 5 OK e
3 NG, nenhuma falha de vigia). **Não foi testada no CODESYS real**: confira os nomes dos canais no seu I/O Mapping.

Teste sem CLP: com o simulador aberto, `TESTAR.bat` faz o papel do CLP (dispara 3 inspeções e mostra os 8 primeiros
Result Data e os textos do OCR).

## 8. Várias câmeras, gravação e idioma

- **+ Câmera** (barra de cima) cria outro controlador CV-X, com IP próprio e um CLP dono (um segundo CLP recebe
  "Ownership conflict", como no real). Os IPs extras são criados na rede virtual do HUB.
- **Salvar** grava os programas em `data/cam-<IP>.json`; as fotos ficam em `data/imagens/`; a biblioteca do OCR e os
  ajustes globais também. Essa pasta é mantida nas atualizações do HUB e apagada no "Restaurar original".
- **Global > Sistema > Idioma**: Português ou English (os nomes do manual).
- A câmera liga no modo Execução (Run) com o último programa carregado.

## 9. Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| O CLP manda TRG1 e nada acontece | câmera no modo Setup (RUN = 0): toque em **Ir p/ Modo Execução** |
| Tudo NG com "o ajuste de posição falhou" | a peça saiu do campo ou mudou: confira o Match % da T100; registre a imagem de referência de novo |
| "Registre a imagem de referência e a região do padrão" | Busca de padrão sem imagem de referência: **Registrar imagem** e depois edite a ferramenta |
| Região fica em outro lugar ao editar | com ajuste de posição, edite na **Imagem de referência** (barra de vista) |
| A borda não é achada | baixe a **sensibilidade %** ou a **intensidade mín.**; veja o Gráfico de bordas |
| OCR com `?` | registre os caracteres na biblioteca (Registrar em lote), ajuste a suavização ou a região |
| Dados não chegam ao CLP | tamanho de entrada menor que o necessário (o painel avisa); conexão caindo: RPI 20 ms e x64 |
| A conexão cai a cada 10 s | o CLP não recebe o T→O; no mesmo PC do CODESYS mude a Porta UDP de E/S para 2223 (Global > Rede) |

## 10. O que não está simulado

Ferramentas com traço vermelho no Catálogo (aprendizado de qualidade, defeito, OCR2, códigos 1D/2D genéricos,
cálculo, gráficos, Color Grouping...), multirregião, máscaras, várias capturas, câmeras 2 a 4 no mesmo controlador,
calibração e escala em mm, telas de operação S01 a S09, menu personalizado, PLC-Link, PROFINET, EtherCAT, comandos de
comunicação (o Command request é recusado) e exportar/importar programas. As telas desses itens existem quando o
manual as mostra, com o aviso "não simulado".

Alguns controles estão na tela só para ela ficar igual à do equipamento e você se localizar, mas não fazem nada aqui:
a caixa **Modo multirregião**, o botão **Menu personaliz.**, **Exibição** (na edição), **Exportar** (faixa de
imagens), **Achar tolerância**, **Histograma** e **Monitor de processo** (Estatística), os tipos de câmera e de
programa do **Novo** (só existe o programa genérico de câmera de área) e os parâmetros de comando do Monitor de
memória (ficam em zero).

As telas foram desenhadas a partir das figuras do manual do CV-X (posições, tamanhos e cores medidos nas capturas de
tela de 1024 x 768). Os ícones e as fotos de exemplo são desenhos próprios: lembram os do equipamento, mas não são
cópias. Os textos em português são tradução minha das telas em inglês do manual; **Global > Sistema > Idioma** mostra
os textos originais em inglês.
