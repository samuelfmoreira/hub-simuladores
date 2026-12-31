# Dados usados e de onde vieram

| Dado | Valor | Origem |
|---|---|---|
| Motor trifásico | W22, 0,75 kW (1 cv), 4 polos, 220/380 V, 3,0/1,7 A, 1725 rpm, FP 0,80, η 82,6 %, Ip/In 7,2 | placa já usada na bancada CFW500 v1.13.0 |
| CFW500 | parâmetros, faixas, padrões, falhas, bornes do CFW500-IOS, mecânica A 75 × 189 × 150 mm | núcleo da bancada CFW500 v1.13.0, feito com o manual de programação e o guia de instalação WEG |
| SSW-05 Plus 3 A | bornes, trimpots, dips, LEDs, falhas, classe 10, 59 × 130 × 145 mm; tiristores só em R e S | bancada SSW05 v3.4 do HUB, feita com o manual WEG da SSW-05 |
| Demais aparelhos | medidas em `docs/fontes.md` da bancada CFW500 | catálogos WEG citados lá |
| Disjuntor curvas B e C | disparo magnético de 3 a 5 × In (usado 4) e de 5 a 10 × In (usado 7,5) | IEC 60898-1 e catálogo WEG MDW |
| Relé térmico classe 10 | não atua em 1,05 × e atua em 1,2 × o ajuste | IEC 60947-4-1 |
| DR | 30 e 300 mA; atua a partir de 70 % do valor (21 e 210 mA) no simulador | IEC 61008-1 admite atuação entre 15 e 30 mA |
| Cores e significados de sinaleiros | verde normal, amarelo anormal, vermelho perigo | IEC 60204-1 |
| Desenergização | seis passos | NR-10, item 10.5.1 |
| Símbolos do diagrama | contatos, bobinas, disjuntor, motor | IEC 60617 |

## Relés eletrônicos e segurança (versão 1.1.0)

| Aparelho | Dados usados | Origem |
|---|---|---|
| WEG RTW, RTW-ET, RPW, RPW-SS, RNW | caixa 22,5 × 79,7 × 85,5 mm; bornes; LEDs; funções; RTW 24 a 240 V; pausa Y-Δ de 100 ms; RPW 70 a 90 %, neutro acima de 20 V; RPW-SS ±3 a 15 %; RNW 100 a 240 V | catálogo 50058082, págs. 6 a 30: https://static.weg.net/medias/downloadcenter/h45/hb9/WEG-automation-electronic-relays-50058082-en.pdf |
| WEG CP-D | frente, bornes, LEDs, dois canais, rearme em Y1-Y2 | guia 10002375131: https://static.weg.net/medias/downloadcenter/h63/h53/WEG-CP-D-guia-de-instalacao-10002375131-pt.pdf e catálogo 50029132, pág. 71 |
| WEG CS-D | janela de 0,5 s, realimentação Y1-Y2, ponte P1-P2 (pulso) | guia 10004540219 e catálogo 50029132, pág. 70 |
| WEG CPLS-D | alimentação da cortina, S1 e S2, rearme | guia 10004530626 |
| WEG LGW300, CEC, Soft Switch, Palm Switch, emergência BCM, CSW, pedal PISW | forma, medidas e dados elétricos | catálogo Soluções em Segurança 50029132: https://static.weg.net/medias/downloadcenter/h98/hf3/WEG-catalogo-solucoes-em-seguranca-50029132-pt.pdf |
| WEG LSW | corpo 40 × 72,5 × 32 mm | https://static.weg.net/medias/downloadcenter/h02/he6/WEG-LSW-chaves-fim-de-curso-50100176-pt.pdf |
| WEG LTW | Ø 54 mm, 85 dB, IP55 | https://static.weg.net/medias/downloadcenter/hb0/hae/WEG-torres-de-sinalizacao-LTW-folder-50131845-pt.pdf |
| SICK i12S | forma e contatos (i12-SB213) | https://www.sick.com/media/pdf/8/18/218/dataSheet_i12-SB213_6025059_en.pdf |
| SICK i10 Lock | forma e princípio | https://cdn.sick.com/media/docs/7/77/677/Product_information_i10_Lock_Safety_Locking_Devices_en_IM0041677.PDF |
| Distância da cortina | S = K × T + C, K = 2000 mm/s, C = 8 (d − 14) | ISO 13855; o tempo de 0,20 s da aula é exemplo |

Interpretação ou exemplo: posição dos bornes na frente do CS-D e do CPLS-D; faixa do trimpot do CS-D (0,2 a 3 s); numeração 13-14/21-22 e LEDs das botoeiras eletrônicas; numeração dos contatos e medidas da i10 Lock (proporção por foto); alturas dos módulos da torre; rearme do CP-D pela subida do pulso; tensão que o motor devolve na fase perdida (perto de 185 V a vazio), que sai do modelo do motor desta bancada.

## Instrumentos Minipa (versão 1.2.0)

| Aparelho | Dados usados | Origem |
|---|---|---|
| ET-2517A | 103 × 208 × 64,5 mm; visor duplo; 9999 e 6000 contagens; faixas e precisões; barra de 41 segmentos; CREST, REC, EF; 10 MΩ; fusíveis de 11 A e 0,44 A; alarme de ponta; CAT IV 1000 V | proposta técnica ET-2517A: https://zjudnyiihqbobdgedgjb.supabase.co/storage/v1/object/public/product-files/et-2517a/proposal/et-2517a-proposal.pdf |
| ET-3367C | 240 × 83 × 40 mm; 6000 contagens; 60, 600 e 1000 A; mínimo de 2 A; garra de 42 mm; VFD, LoZ, NCV | proposta técnica: https://www.dicomp.com.br/downloads/materiais_apoio/datasheet/23192-1.pdf e manual: https://www.dicomp.com.br/downloads/materiais_apoio/datasheet/23192-2.pdf |
| MFA-862 | 71 × 123 × 29 mm; 90 a 600 V com contato, 30 a 600 V sem contato; 15 a 400 Hz; tabela de LEDs; aviso sobre inversores | proposta técnica: https://global.cdn.magazord.com.br/casadainstrumentacao/img/2023/03/produto/453/mfa-862-1300-br.pdf e manual: https://zjudnyiihqbobdgedgjb.supabase.co/storage/v1/object/public/product-files/mfa-862/manual/mfa-862-manual.pdf |

Interpretação ou exemplo: ordem das subfunções na tecla SELECT; toque longo de 0,7 s nas teclas; resistência do borne A (0,04 Ω) e do borne mA (1,5 Ω) tirada da queda de tensão do catálogo; LoZ de 300 kΩ; limite do bipe de continuidade em 30 Ω; frequência lida na saída do inversor sem filtro igual à da portadora; cores das garras do fasímetro.

## Força e comando (versão 1.5.0)

| Aparelho | Dados usados | Origem |
|---|---|---|
| Contatora WEG CWB9 e auxiliar CAWB | 45 × 78,4 × 89,5 mm (bobina CA) e 98,5 mm (CC); 9 A em AC-3; 13-14 e 21-22 no corpo; bobina CA 75 VA (cos φ 0,7) ao fechar e 7,5 VA (cos φ 0,27) mantida, fecha em 15 a 25 ms e abre em 8 a 12 ms; bobina CC 5,8 W, fecha em 35 a 45 ms; 0,8 a 1,1 Us; bloco lateral BLB 9 × 71 mm; intertravamento IM1 | catálogo da linha CWB: https://esa.com.br/wp-content/uploads/2022/05/Catalogo-contator-CWB.pdf (págs. 5, 8, 9, 15, 16, 37, 38 e 44) |
| Relé térmico WEG RW27-2D | faixas D018, D028 e U004, classe 10, 1NA + 1NF, tecla H, HAND, AUTO e A, montagem direta na CWB | https://static.weg.net/medias/downloadcenter/h3f/h86/WEG-reles-de-sobrecarga-termico-linha-rw-50042397-catalogo-portugues-br-dc.pdf (págs. 5 a 8 e 19) |
| Disjuntor-motor WEG MPW40 e bloco ACBF | manopla OFF, TRIP e ON, faixa 2,5 a 4 A, classe 10, 13 × a corrente máxima, bloqueio por cadeado | https://static.weg.net/medias/downloadcenter/h1b/h43/WEG-disjuntores-motores-linha-mpw-50009822-catalogo-portugues-br-dc.pdf (págs. 9 e 40) |
| Minidisjuntor WEG MDW e DR RDW | 18 mm por polo, altura 79 mm, profundidade 65,4 mm, curvas B e C, RDW de 30 e 300 mA, bloqueio conforme NR-10 | https://fisica.alegre.ufes.br/sites/fisica.alegre.ufes.br/files/field/anexo/weg-minidisjuntores-interruptores-supressores_de_surto.pdf (págs. 3, 4, 11 e 18) |

## Valores de exemplo (não são de catálogo)

- Tensão em que a contatora abre (90 V na bobina de 220 V e 9,6 V na de 24 V) e resistência do líquido do reservatório (10 e 70 kΩ).
- Motor monofásico de 1/2 cv (4,3 A em 220 V, capacitor de 230 µF) e Dahlander de 0,63/0,8 kW: ordem de grandeza de motores comerciais.
- Pontas do osciloscópio: ponta passiva comum (BNC, cabo coaxial, gancho, chave 1X/10X e jacaré do terra), desenho genérico sem marca; a chave é só aparência e a leitura já sai em volts. As entradas são tratadas como isoladas, o que um osciloscópio de bancada comum não tem: a aula da senoide avisa. A garra de corrente é um desenho genérico CA/CC. BNC com corpo de 9,7 mm e dois pinos de baioneta.
- Resistor: aparência de resistor de fio tubular com esmalte vítreo, tipo que existe em catálogo (TE Connectivity, séries VE e TE, tubulares de fio; Micateck; comércio: tubular de 200 W com 35 × 230 mm). O comprimento foi reduzido para caber na placa e a potência não é limitada no simulador.
- Resistores, reatores e capacitores de carga; resistência dos reatores (1 Ω + 11 Ω por henry).
- Impedância da rede (0,12 Ω + 0,06 Ω de reatância por fase) e distorção da tensão (5ª e 7ª harmônicas pequenas).
- Fator de potência mínimo de 0,92 citado na aula: regra da ANEEL; confira a resolução em vigor antes de usar em projeto.

## Decisões de modelo

- Rede resolvida em regime senoidal a cada passo (2 ms), com superposição das frequências dos inversores e das harmônicas. O transitório de partida tem a componente contínua somada no osciloscópio.
- Saturação do motor aproximada: corrente de magnetização cresce acima de 112 % do fluxo nominal.

## Cenários e robôs (versão 1.6.0)

A sala é desenho próprio (`tools/cenario/sala`). A fábrica junta peças de dois simuladores do HUB: o galpão e a planta de instrumentação vêm da **Planta PID**; a célula do robô, a injetora e o robô móvel vêm do **KUKA KMP 600P**. A bomba, a tubulação, a envasadora, a esteira, os galões, o estoque e o portão da expedição são desenho próprio (`tools/cenario/proc`). A luz foi calculada antes, por traçado de raios (`tools/cenario`, com three.js, three-mesh-bvh e meshoptimizer, todos MIT), e gravada em `public/js/dados-*.js`.

| Modelo | Origem | Licença |
|---|---|---|
| Yaskawa MOTOMAN GP25 | malhas do pacote motoman_gp25_support (https://github.com/ros-industrial/motoman), já convertidas no HUB; aqui simplificadas, pintadas e com a luz gravada | BSD-3-Clause: `docs/licencas/LICENSE-motoman_gp25_support.txt` |
| Descompactador `infla.js` | fflate (https://github.com/101arrowz/fflate) | MIT |

O processo de envase é um exemplo didático: vazão nominal de 4,4 m³/h, pressão de 2,6 bar (proporcional ao quadrado da rotação), tempo de enchimento de 5 s e rack de 9 galões não são de um equipamento específico. As marcas são dos seus donos; este é um simulador didático independente.

## CLP, dispositivos de campo e osciloscópio (versão 1.12.0)

- **SIMATIC S7-1200, CPU 1214C DC/DC/Rly (6ES7 214-1HG40-0XB0)**: 110 × 100 × 75 mm, 14 DI de 24 Vcc (comum 1M), 10 DQ a relé de 2 A em dois grupos (1L e 2L), alimentação 20,4 a 28,8 Vcc. Disposição dos bornes, LEDs e textos da frente conforme o manual do sistema S7-1200 (Siemens). Modelo e editor Ladder tomados da Bancada de sensores do HUB (CPU 1212C), ampliados.
- **Minipa MO-1102E** (lançamento, versão 1.12.1): página do produto e foto em https://www.minipa.com.br/categoria/osciloscopios/subcategoria/osciloscopios-digitais/mo-1102e/produto , consultada em 30/12/2026. De lá: 100 MHz, 1 GSa/s, 2 canais, tela de 7", 64 k pontos, 34 medidas, FFT, filtros digitais, passa/falha, 306 × 138 × 124 mm, 2,5 kg. A posição, o tamanho e a cor de cada tecla, botão e conector foram medidos na foto do produto (0,397 mm por ponto). O manual da Minipa (MO-1102E-1104-BR.pdf) está num visualizador que não entrega o texto; a estrutura dos menus veio do manual da série UNI-T UTD2000CEX (UTD2102CEX), que tem o mesmo painel, as mesmas dimensões e as mesmas especificações: https://asset.conrad.com/media10/add/160267/c1/-/en/003400003ML01/bedienungsanleitung-3400003-uni-t-utd2102cex-digital-oszilloskop-100-mhz-64-kpts-1-st.pdf . Que o MO-1102E tem origem nessa série é dedução por essas coincidências, não informação da Minipa.
- **Sensores SICK IME18, CM30 e WTB12**: formato do corpo e ligação de 3 fios (marrom, azul, preto) de catálogo; dimensões proporcionadas.
- **Relé de estado sólido de 25 A, válvula 5/2 e pressostato**: modelos genéricos com valores típicos (entrada do SSR 3 a 32 Vcc, bobina de válvula 24 Vcc 1,2 W).

## Relés de interface (versão 1.13.0)

- **Finder série 38 (38.51 e 38.81)**: https://cdn.findernet.com/app/uploads/S38PT.pdf , consultado em 31/12/2026. Contato 1 reversível 6 A 250 Vca; bobina 24 Vcc de 19,2 a 28,8 V, 10,4 mA; 5/6 ms; 60 mil ciclos em AC1. Estado sólido 9024: 6 A 24 Vcc, bloqueio 33 V, 0,001 mA, 0,4 V, 0,2/0,6 ms. Estado sólido 8240: 2 A 240 Vca, mínimo 35 mA, 1,5 mA, 1,6 V, 12/12 ms. Entrada do estado sólido: 16,8 a 30 V, 10,5 mA, solta em 10 V.
- **Forma, cores, impressão e nome dos bornes**: foto do produto em https://www.findernet.com (tipo 38.51), usada só como referência para desenhar; nenhuma imagem do fabricante vai no pacote. Tamanho 88,4 × 72,1 × 6,2 mm.

## Versão 1.14: sinais analógicos e instrumentos

| Dado | Valor usado | De onde |
|---|---|---|
| SM 1234, 4 AI e 2 AQ | 280 Ω em corrente, 24 Vcc 60 mA, saída com 1000 Ω ou mais em tensão e até 600 Ω em corrente, 45 x 100 x 75 mm | folha Siemens 6ES7234-4HE32-0XB0 |
| CPU 1214C, AI0 e AI1 | 0 a 10 V, 100 kΩ | manual de sistema do S7-1200 |
| VEGASON 61 | dois fios, 14 a 36 Vcc, até 5 m, zona morta de 0,25 m | folha VEGA 34584-EN, manuais 28775-EN e 51852-PT |
| Smar LD301 | dois fios, 12 a 45 Vcc, faixa 4 (-100 a 2500 kPa), ajuste local por chave magnética | manual da linha 301 |
| Omnigrad S TR66 | PT100, 100 Ω a 0 °C, transmissor de cabeçote | documentação reunida no simulador sensor-temperatura-tr66 do HUB |
| YRC1000 | EXESP e SAFF em dois canais | manual Yaskawa; posição dos bornes didática |
| Reserva de sinal dos sensores | sinal 1 na distância nominal, lei do quadrado | Bancada de sensores do HUB (modelo didático) |
