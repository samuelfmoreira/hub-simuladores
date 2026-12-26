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
