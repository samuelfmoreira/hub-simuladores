# Fontes e dados usados

Este simulador é uma **planta piloto didática**: não copia um skid de catálogo. Os equipamentos de marca seguem os dados dos fabricantes; o processo (tanques, tubulação, curva da bomba, potência) foi dimensionado para a aula e está marcado como **valor de exemplo**.

## Documentos dos fabricantes

| Equipamento | Documento |
|---|---|
| Smar LD301 (pressão e nível) | https://www.smar.com.br/pt/produto/ld301-hart-4-20-ma-transmissor-de-pressao-industrial-smar · manual https://www.smar.com.br/public/img/produtos/arquivos/ld301mp.pdf |
| Smar TT301 (temperatura) | https://www.smar.com.br/pt/produto/tt301-transmissor-inteligente-de-temperatura-4-a-20-ma-hart |
| Smar FY301 (posicionador) | https://www.smar.com.br/pt/produto/fy301-posicionador-inteligente-de-valvulas · manual http://www.smarnet.com.br/litnet/Manuaispdf/FY301MP.pdf |
| WEG CFW500 | o mesmo modelo de inversor do simulador "CFW500 em rede EtherNet/IP" do HUB (parâmetros, HMI e EDS do módulo CFW500-CETH-IP) |
| VEGASON 61 e PT100 TR66 | os mesmos dados dos simuladores "Sensor ultrassônico VEGA" e "Sensor de temperatura PT100 TR66" do HUB |

## Dados e de onde vieram

| Grandeza | Valor | De onde |
|---|---|---|
| Saída dos transmissores | 4 a 20 mA, 2 fios | páginas do LD301 e do TT301 |
| Saturação em medição | 3,8 a 20,5 mA (NAMUR NE 43) | manual do LD301 |
| Falha de sensor (burnout) do TT301 | 21,0 mA (para cima) | apostila do TT301; o sentido é configurável, aqui foi fixado para cima |
| Posicionador FY301 | entrada 4 a 20 mA, ar para abrir | manual do FY301 |
| Motor da bomba | 1,5 kW, 4 polos, 380 V, 4,3 A, 1710 rpm, 60 Hz | parâmetros de fábrica do CFW500 (P0400 a P0404) |
| Palavras de rede do CFW500 | P0680 estado, P0681 velocidade, P0684 controle, P0685 referência; 8192 = frequência nominal | manual de comunicação do CFW500 (já usado no simulador CFW500 do HUB) |
| Flanges e face a face das válvulas | ASME B16.5 classe 150, DN25 | tabelas da norma (biblioteca 3D do HUB) |
| Cor da tubulação de água | verde | NBR 6493 |
| Leis de afinidade da bomba | pressão ∝ n², vazão ∝ n | teoria de bombas centrífugas |
| Curva de reação, Ziegler-Nichols, CHR, Cohen-Coon, IMC, método do relé | fórmulas clássicas | literatura de controle de processos (Ziegler e Nichols, 1942; Cohen e Coon, 1953; Chien, Hrones e Reswick, 1952; Åström e Hägglund, 1984; Rivera, Morari e Skogestad, 1986) |

## Valores de exemplo (dimensionados para a aula)

| Grandeza | Valor |
|---|---|
| Curva da bomba | 2,0 bar de shut-off e 40 L/min de vazão livre a 1710 rpm |
| Válvula FV-01 | DN25 com interno reduzido, Kvs 1,6 m³/h, igual porcentagem R = 50, constante de tempo 1,2 s |
| Tanque TQ-02 | Ø 300 × 800 mm (0,707 L/cm), ladrão em 78 cm |
| Saída do tanque | Q = 23 · abertura · √((h + 20 cm)/100) L/min |
| Aquecedor | 12 kW (3 × 4 kW), 4 L, termostato em 85 °C, vazão mínima 1,5 L/min |
| Poço termométrico do TT-01 | constante de tempo de 6 s; trecho de tubo de 0,6 L (tempo morto = volume/vazão) |
| Faixas calibradas | FIT 0 a 25 L/min · PT 0 a 4 bar · LT 0 a 80 cm · TT 0 a 100 °C |
| Ruído de medição | de 0,04 % a 0,35 % da faixa, ajustável na tela |


## Instrumentos reais desta planta (versão 1.2.0)

Os instrumentos que já têm simulador no HUB usam **o mesmo modelo** (código copiado para `src/dev/`): Smar LD301, TT301 e FY301 (Instrumentação 4–20 mA Smar), VEGASON 61 (Sensor ultrassônico VEGA) e Omnigrad S TR66 com iTEMP TMT182 (Sensor de temperatura PT100 TR66). As fontes de cada um estão no `docs/fontes.md` do simulador de origem.

Os demais foram modelados para esta planta (`src/dev/campo.js`):

| Tag | Equipamento | Documento do fabricante |
|---|---|---|
| FIT-01 | Endress+Hauser Proline Promag W 10, DN25, HART | Description of Device Parameters GP01157D (https://bdih-download.endress.com/file/005056A5E3831EED90DE9CD197FB3CAA/GP01157DEN_0222-00.pdf); informação técnica do Promag 10 (tabela "Flow characteristic values") |
| LSH-01, LSL-01 | VEGASWING 61 com relé (DPDT) | Operating Instructions VEGASWING 61 · Relay (DPDT) (https://www.vega.com/en-in/products/product-catalog/switching/vibration/vegaswing-61) |
| FSL-01 | ifm SI5000 | Operating instructions SI5000 / SI5001 (https://www.ifm.com/mounting/704056UK.pdf); página "SI flow sensors: programming" da ifm |
| TSHH-01 | Danfoss KP 81 | Data sheet "Thermostat, type KP" (https://assets.danfoss.com/documents/85524/AI203586420959en-000701.pdf); página do produto 060L115566 |
| TY-01 | Eurotherm EPack-1PH | EPack-1PH Compact SCR Power Controller Data Sheet (https://docs.rs-online.com/28a9/A700000008831562.pdf) |

| Dado usado | Valor | De onde veio |
|---|---|---|
| Promag 10: nomes dos parâmetros | Flow damping, On value / Off value low flow cutoff, Empty pipe detection, Current range output, Lower / Upper range value output, Damping current output, Fixed current, Failure behavior current output | GP01157D |
| Promag 10, DN25: fim de escala de fábrica | 75 dm³/min (recomendado 9 a 300 dm³/min) | tabela de valores característicos de vazão (DN25) |
| Promag 10, DN25: corte de vazão baixa de fábrica | 1 dm³/min | tabela de valores característicos |
| Promag 10: valor de desligamento do corte | 50 % | valor de exemplo (é o de fábrica em outros medidores Proline; não conferido para o Promag 10) |
| Promag 10: faixas da saída de corrente | 4...20 mA NE (3,8 a 20,5 mA), US (3,9 a 20,8 mA), 4...20 mA (4 a 20,5 mA) | nomes das opções: GP01157D; os limites em mA são os usuais das recomendações NAMUR NE 43 e US, não reconferidos no documento |
| VEGASWING 61: elementos de ajuste | chave de modo A/B e chave de sensibilidade (≥ 0,7 ou ≥ 0,5 g/cm³); lâmpada de controle verde = relé energizado, vermelha = desenergizado, vermelha piscando = falha | manual de instruções |
| VEGASWING 61: função | modo A: detecção de máximo (proteção contra transbordo); modo B: detecção de mínimo (proteção contra funcionamento a seco) | tabela de função do manual |
| VEGASWING 61: garfo e atraso | garfo de 40 mm e histerese de cerca de 2 mm (manual de instruções 29223); cerca de 1200 Hz e atraso de comutação de 0,5 s são valores de exemplo | manual e interpretação |
| SI5000: de fábrica | faixa de 5 a 100 cm/s de água; ponto de comutação no LED 7; saída normalmente aberta | manual de instruções |
| SI5000: ajustes | ajuste de vazão alta (▶ por 5 s; o ponto de comutação sobe na proporção, no máximo até o LED 7), ajuste de vazão baixa (◀ por 5 s, sempre depois do de vazão alta), ponto de comutação pelos botões, ajuste de fábrica, trava | manual de instruções |
| SI5000: LEDs | verdes = vazão; LED do ponto de comutação laranja = saída fechada, vermelho = saída aberta | manual de instruções |
| SI5000: tempo de resposta | 1 a 10 s (aqui: 3 s, valor de exemplo) | manual de instruções |
| KP 81 | escala de 80 a 150 °C; rearme manual na máxima; contato SPDT; bulbo remoto com capilar de 2 m; diferencial fixo | página do produto 060L115566 |
| KP 81 (060L115566): diferencial | 8 K, fixo, com rearme na máxima; bulbo Ø 9,5 × 85 mm; capilar de 2 m | folha de dados AI203586420959en |
| EPack: entrada analógica | 0-5 V, 1-5 V, 0-10 V, 2-10 V (140 kΩ), 0-20 mA ou 4-20 mA (100 Ω) | folha de dados |
| EPack: modos de disparo | burst variável (16 ciclos de fábrica), período fixo (2 s de fábrica), lógico; controle V², I² ou potência | folha de dados (o ângulo de fase também existe no aparelho, não foi incluído) |
| EPack: entrada de fábrica 0-10 V | valor de exemplo (o aparelho sai configurado pelo código de pedido) | interpretação |

**Valores de exemplo desta planta:** o ajuste de projeto de cada instrumento (25 dm³/min, corte de 0,3 dm³/min, ponto de comutação do SI5000 entre 1,5 e 4 L/min, termostato em 85 °C), a seção interna do tubo de 1" (5,07 cm²) usada para converter L/min em cm/s e o ruído de cada medição.

## 3D dos instrumentos

**VEGASON 61:** as mesmas cotas do desenho dimensional usadas no simulador "Sensor ultrassônico VEGA" (transdutor Ø 39 × 66 mm, rosca G 1½, sextavado de 60 mm, corpo Ø 74, carcaça Ø 77, tampa estriada com o módulo de ajuste). **CFW500:** mecânica A (75 × 189 × 150 mm), com a frente do simulador "Inversor CFW500" (desenho baseado na foto do produto): aba de fixação com os furos de fechadura e a trava, grade de ventilação, HMI de moldura azul-marinho, LCD amarelo-esverdeado de 60 × 37 mm com os dígitos de 7 segmentos e as nove teclas nas posições do produto. A etiqueta de dados na frente é ilustrativa. Os demais foram feitos com formas simples, proporcionados pelas fotos e desenhos dos catálogos (não são modelos CAD do fabricante): invólucro do VEGASWING, cabeçote do TR66, transmissor redondo do Promag 10, garfo de 40 mm do VEGASWING, cabeça com 10 LEDs do SI5000, caixa do KP 81 com capilar e bulbo, EPack de 32 A. As cores são aproximadas. Leitos de cabos, eletrodutos, coletor de ar de instrumentos, caixa de junção, isolamento térmico, o interior do painel (placa de montagem laranja, canaletas, trilhos DIN, disjuntor geral, DPS, minidisjuntores, fonte, switch, disjuntor-motor, contator, relés de interface, bornes, barra de terra e fiação: componentes genéricos, sem modelo de fabricante) e o vaso TQ-02 de inox com visor de nível são ambientação de planta, sem modelo de fabricante.


## Versão 1.4.0: painel que funciona e aparelhos com as medidas de catálogo

| Dado | Valor | De onde veio |
|---|---|---|
| Promag W 10, DN25, compacto, alumínio | A 139 · B 178 · C 258 · D 84 · E 120 · L 200 mm (o significado de cada letra foi interpretado: C e D medidos do eixo do tubo) | informação técnica TI01580D (https://www.lenntech.com/Data-sheets/Endress-Hauser-Proline-Promag-W10-data-en-L.pdf) |
| VEGASWING 61, invólucro plástico | Ø 79 mm, 69 mm, altura de 117 mm; módulo eletrônico com chave de modo, chave de sensibilidade e lâmpada vista com a tampa fechada | manual de instruções 29223 (https://static.chipdip.ru/lib/502/DOC027502189.pdf) |
| SI5000 | cilíndrico, Ø 50 × 113 mm; haste de 45 mm, Ø 8,2; rosca interna M18 × 1,5; M12 | folhas de dados da família SI5xxx (SI5000, SI5001 e SI5010) em ifm.com |
| KP 81 | 61 × 84 × 44 mm | desenho dimensional "KP 75, 78, 79, 81" da Danfoss |
| EPack-1PH, 16 a 32 A | 129,2 × 51 × 136,2 mm; TFT de 1,4 a 1,5"; duas RJ45; E/S de 5 vias; relé de 3 vias; terra M5 | folha de dados (docs.rs-online.com/28a9/A700000008831562.pdf) |
| EPack: teclas e QuickCode | Return, Scroll Down, Scroll Up e Enter; itens V Nominal, I Nominal, Firing Mode (Burst Var, Burst Fix, Logic), Control (V2, I2, Power), AnaIn Type (0-10V, 1-5V, 2-10V, 0-5V, 0-20mA, 4-20mA), Finish | guia do usuário do EPack **2PH** (core.instrumart.com/assets/Eurotherm-EPack-2PH-User-Guide.pdf). Para o 1PH, supõe-se o mesmo menu |
| Disjuntor-motor WEG MPW18 | 45 × 97 × 77 mm; acionamento por tecla; MPW18-3-D063 = 4 a 6,3 A; bobina de subtensão URMP encaixada à direita (D1/D2) | catálogo WEG 50009822 (tabela de faixas: catálogo US300C) |
| Contator WEG CWB32 | 45 mm de largura; os modelos CWB9 a CWB38 têm a mesma largura | folder WEG 50043229 |
| Cabeçote TA30H e TMT182 | cotas, bornes e cores dos fios | simulador "Sensor de temperatura PT100 TR66" do HUB |

**Projeto de exemplo desta planta (não veio de documento):** a distribuição dos disjuntores (Q0 40 A, Q2 C40, F1 C6, F2 e F3 C2), a numeração da régua X1, a bobina URMP em série com a emergência, o resistor de 250 Ω no cartão analógico, a impedância de 550 Ω do posicionador na conta do multímetro, a posição do botão de rearme na frente do KP 81, o desenho da frente do MPW18 e do CWB32 e as cores dos aparelhos.

## Versão 1.5.0: instrumentos conferidos com a foto e o desenho do fabricante; processo refeito

| Instrumento | O que foi conferido | Fonte |
|---|---|---|
| Smar LD301 | cor cinza (a do catálogo: Munsell N 6,5), tampa com duas nervuras e aviso em relevo, carcaça Ø 83 × 114 mm, 97 mm do topo à base, flange de 72,5 mm, Y = 54 e Z = 69,6 mm, tomadas auxiliares a 41,3 mm, adaptador de 27,5 mm; versão flangeada com tubo de 96 mm e flange de 1" classe 150 (Ø 110) | figuras 1.1 (a) e (b) do manual LD301MP e fotos em smar.com.br |
| Smar FY301 | 260 mm de altura, 83 × 113 mm, bloco de 55 mm, manômetros a 39, 84 e 129 mm da base, conexões ¼" NPT a 53, 77 e 101 mm, ímã linear de 64,5 × 67 × 33 mm com canaleta de 18 mm | figura 1.5 do manual FY301MP e fotos em smar.com.br |
| Smar TT301 | mesma carcaça | fotos em smar.com.br |
| VEGASON 61 e VEGASWING 61 | invólucro plástico amarelo, etiqueta preta, duas entradas M20 pretas lado a lado; no VEGASON, corpo preto Ø 74 e módulo PLICSCOM com as quatro teclas amarelas | fotos de distribuidores (RS, Yodify, eBay) |
| Promag W 10 | corpo azul, tampa clara do visor, visor escuro, caixa do sensor de faces planas, entradas de cabo à esquerda do visor | fotos em endress.com |
| ifm SI5000 | copo de inox com a frente cortada em ângulo, régua de LEDs, "Setpoint" com dois botões, anel laranja, M12 na frente | fotos em automation24 e ifm |
| Danfoss KP 81 | caixa deitada (84 × 61 mm), janela preta com as escalas, botão da faixa em cima, capilar enrolado; rearme manual verde em cima, à direita (foto de um termostato KP de rearme manual) | fotos de distribuidores |
| EPack-1PH | corpo grafite, painel azul-escuro, quatro teclas com anel verde, duas RJ45 na frente sobre a faixa verde | fotos em eurotherm.com e distribuidores |

- **Flanges da tubulação:** tabela da ASME B16.5 classe 150, DN 25, já usada na biblioteca de peças.
- **Projeto de exemplo (não veio de documento):** base metálica, tanques com boca de visita e bocais, estrutura do TQ-02, válvula de alívio, resfriador, filtro regulador, posição das válvulas de bloqueio e de retenção, textos das etiquetas de dados.
