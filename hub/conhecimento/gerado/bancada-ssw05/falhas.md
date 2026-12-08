<!-- simuladores: bancada-ssw05, sp02-incendio -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de bancada-ssw05 3.3.1.1 -->
# Falhas e proteções da soft-starter SSW-05 Plus

Proteções da soft-starter WEG SSW-05 Plus. A falha aparece nos LEDs do frontal; algumas falhas internas piscam o LED Fault um número de vezes.

## Sobrecorrente (LED overcurrent)

Sobrecorrente: corrente > 3× o valor ajustado (Motor Current) por mais de 1 s em regime.

## Falta de fase (LED phaseloss)

Falta de fase na entrada ou na saída (motor), ou corrente < 30% do valor ajustado.

## Sequência de fase (LED phaseseq)

Sequência de fase incorreta em R/S/T. Inverta duas fases da entrada. Não há reset automático.

## Rotor bloqueado (LED stall)

Rotor bloqueado: corrente ≥ 2× o valor ajustado na transição para o by-pass.

## Sobrecarga do motor (LED overload)

Sobrecarga eletrônica do motor (imagem térmica classe 10). Aguarde resfriar e faça o reset.

## Falha interna 1 (LED fault, 1 piscada)

Falha interna (1 piscada): frequência da rede fora de ±10%.

## Falha interna 2 (LED fault, 2 piscadas)

Falha interna (2 piscadas): subtensão na alimentação da eletrônica (A1-A2 < 80 Vca).

## Falha interna 3 (LED fault, 3 piscadas)

Falha interna (3 piscadas): contato do relé de by-pass interno aberto.

## Falha interna 4 (LED fault, 4 piscadas)

Falha interna (4 piscadas): sobrecorrente antes do by-pass (≥ 2× In da SSW).

## Falha interna 5 (LED fault, 5 piscadas)

Falha interna (5 piscadas): sobrecorrente imediata no relé de by-pass (> 2× In da SSW por 1 s).

## Falha interna 6 (LED fault, 6 piscadas)

Falha interna (6 piscadas): sobrecarga nos tiristores durante a rampa.

## Dados da bancada

- Soft-starter: SSW050003T2246TPZ, 3,0 A
- Motor: Eberle URL71B4, 550 W, 220 V por bobina (220 V triângulo / 380 V estrela), 1,55 A em 220 V, 1675 rpm
- Redes: 380 V entre fases / 220 V fase-neutro; 220 V entre fases / 127 V fase-neutro
