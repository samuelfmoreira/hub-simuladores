<!-- simuladores: sensor-temperatura-tr66 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de sensor-temperatura-tr66 1.3.1.2 -->
# Transmissor TMT182 do PT100 TR66: tipos de sensor e configuração

Tipos de sensor aceitos pelo transmissor TMT182 do TR66 e a configuração de fábrica. A configuração é feita por HART (comunicador) ou pela tela do simulador.

## Tipos de sensor do TMT182

| Código | Sensor | Faixa |
|---|---|---|
| Pt100 | Pt100 IEC 60751 (α 0,00385) | -200 a 850 °C |
| Pt500 | Pt500 IEC 60751 | -200 a 250 °C |
| Pt1000 | Pt1000 IEC 60751 | -200 a 250 °C |
| Pt100J | Pt100 JIS C1604 (α 0,003916) | -200 a 649 °C |
| Ni100 | Ni100 DIN 43760 | -60 a 250 °C |
| Ni500 | Ni500 DIN 43760 | -60 a 150 °C |
| Ni1000 | Ni1000 DIN 43760 | -60 a 150 °C |
| Ohm400 | Resistência 10…400 Ω | 10 a 400 °C |
| Ohm2000 | Resistência 10…2000 Ω | 10 a 2000 °C |

## Configuração de fábrica do TMT182

- Tipo de sensor: Pt100
- Ligação (fios): 3
- Unidade: C
- Início da faixa (4 mA): 0
- Fim da faixa (20 mA): 100
- Compensação a 2 fios (Ω): 0
- Saída em falha (alto/baixo): alto
- Saída: 4-20
- Filtro (s): 0
- Offset: 0
- Tag: (vazio)
- Descritor: (vazio)
- Endereço HART: 0

## Configuração pedida para o forno H-101

- Tipo de sensor: Pt100
- Ligação (fios): 3
- Unidade: C
- Início da faixa (4 mA): 0
- Fim da faixa (20 mA): 400
- Compensação a 2 fios (Ω): 0
- Saída em falha (alto/baixo): alto
- Saída: 4-20
- Filtro (s): 0
- Offset: 0
- Tag: TT-101
- Descritor: SAIDA FORNO H101
- Endereço HART: 0
