<!-- simuladores: sensor-nivel-ultrassonico -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de sensor-nivel-ultrassonico 1.3.0.4 -->
# Menu e parâmetros do sensor ultrassônico VEGA

Menu de configuração do VEGASON 61 simulado (faixa 5 m, zona morta 0,25 m, feixe 11°, 70 kHz). O número do menu é o caminho no display do aparelho.

## Menu 1.1 – Min. adjustment (%)

Porcentagem do ponto de mínimo

- Faixa: 0,00 a 100,00 %
- Valor no simulador: 0,00 %
- Depois do reset de fábrica: 0,00 %

## Menu 1.1 – Min. adjustment (distância)

Distância que corresponde à porcentagem de mínimo (tanque vazio)

- Faixa: 0,000 a 5,000 m(d)
- Valor no simulador: 3,000 m(d)
- Depois do reset de fábrica: 5,000 m(d)

## Menu 1.2 – Max. adjustment (%)

Porcentagem do ponto de máximo

- Faixa: 0,00 a 100,00 %
- Valor no simulador: 100,00 %
- Depois do reset de fábrica: 100,00 %

## Menu 1.2 – Max. adjustment (distância)

Distância que corresponde à porcentagem de máximo (tanque cheio)

- Faixa: 0,000 a 5,000 m(d)
- Valor no simulador: 0,500 m(d)
- Depois do reset de fábrica: 0,000 m(d)

## Menu 1.3 – Medium

Tipo de produto (guardado; não muda a simulação)

- Faixa: 0 a 3
- Valor no simulador: 0
- Depois do reset de fábrica: 0
- Opções: Liquid; Solid: Powder/Dust; Solid: Granular/Pellets; Solid: Ballast/Pebbels

## Menu 1.4 – Vessel form

Forma do reservatório (guardado; não muda a simulação)

- Faixa: 0 a 5
- Valor no simulador: 0
- Opções: Storage tank; Stilling tube; Open vessel; Stirred vessel; Silo; Bunker

## Menu 1.5 – Damping

Filtro da medição, em segundos

- Faixa: 0 a 999 s
- Valor no simulador: 0 s
- Depois do reset de fábrica: 0 s

## Menu 1.6 – Linearisation curve

Converte nível em volume para tanque cilíndrico deitado ou esférico

- Faixa: 0 a 2
- Valor no simulador: 0
- Depois do reset de fábrica: 0
- Opções: Linear; Horiz. cylinder; Spherical tank

## Menu 2.1 – Displayed value

O que o visor mostra na tela de medição

- Faixa: 0 a 5
- Valor no simulador: 4
- Depois do reset de fábrica: 1
- Opções: Height; Distance; Current; Scaled; Percent; Lin. percent

## Menu 2.2 – Display unit

Unidade do valor escalonado

- Faixa: 0 a 3
- Valor no simulador: 0
- Opções: m³; l; m; 

## Menu 2.3 – Scaling 0 %

Valor escalonado em 0 %

- Faixa: 0,0 a 9999,9
- Valor no simulador: 0,0

## Menu 2.3 – Scaling 100 %

Valor escalonado em 100 %

- Faixa: 0,0 a 9999,9
- Valor no simulador: 100,0

## Menu 2.4 – Backlight

Iluminação do visor

- Faixa: 0 a 1
- Valor no simulador: 0
- Opções: Switched off; Switched on

## Menu 4.2 – Extended setting

Variação rápida de nível (> 1 m/min): menos média, resposta mais rápida e mais ruído

- Faixa: 0 a 1
- Valor no simulador: 0
- Opções: None; Quick level change

## Menu 4.3 – Current output: characteristic

Sentido da saída

- Faixa: 0 a 1
- Valor no simulador: 0
- Depois do reset de fábrica: 0
- Opções: 4-20 mA; 20-4 mA

## Menu 4.3 – Current output: failure mode

Corrente de saída quando não há valor de medição

- Faixa: 0 a 3
- Valor no simulador: 0
- Depois do reset de fábrica: 0
- Opções: < 3,6 mA; Manter valor; 20,5 mA; 22 mA

## Menu 4.3 – Current output: min. current

Corrente mínima em operação

- Faixa: 0 a 1
- Valor no simulador: 0
- Depois do reset de fábrica: 1
- Opções: 3,8 mA; 4 mA

## Menu 4.3 – Current output: max. current

Corrente máxima em operação

- Faixa: 0 a 1
- Valor no simulador: 1
- Depois do reset de fábrica: 0
- Opções: 20 mA; 20,5 mA

## Menu 4.7 – Idioma

Idioma do visor: os textos em português seguem o guia rápido 51852-PT; os em inglês, o manual 28775-EN

- Faixa: 0 a 1
- Valor no simulador: 0
- Opções: Português; English

## Menu 4.8 – SIL

Com SIL ativado, os modos de falha Hold value e 20.5 mA e o Multidrop ficam bloqueados

- Faixa: 0 a 1
- Valor no simulador: 0
- Opções: Not activated; Activated

## Menu 4.9 – HART mode

Multidrop fixa a saída em 4 mA: a medição só sai pelo HART

- Faixa: 0 a 1
- Valor no simulador: 0
- Opções: Standard; Multidrop

## Menu — – Correção de temperatura

Didático: no aparelho real é fixa, sempre ligada (não existe no menu)

- Faixa: 0 a 1
- Valor no simulador: 1
- Opções: Desligada; Ligada

## Modo de falha da saída 4-20 mA

O que a corrente faz quando o sensor perde o eco: < 3,6 mA (3,55 mA); Manter valor; 20,5 mA (20,50 mA); 22 mA (22,00 mA).
