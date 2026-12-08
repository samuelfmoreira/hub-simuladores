<!-- simuladores: bancada-cfw500 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de bancada-cfw500 1.11.4.1 -->
# Falhas, alarmes e Config do CFW500 da bancada didática

Falhas (Fxxxx) bloqueiam o inversor e exigem reset (tecla, DIx ou rede). Alarmes (Axxxx) só avisam e somem quando a causa acaba.

## F0021 – Subtensão no Link DC

Falha. Causa provável: Tensão de alimentação baixa ou falta de fase na entrada (Ud < 200 Vcc em 200-240 Vca).

## F0022 – Sobretensão no Link DC

Falha. Causa provável: Inércia de carga muito alta ou rampa de desaceleração muito rápida (Ud > 410 Vcc em 200-240 Vca).

## F0033 – Falha no Autoajuste

Falha. Causa provável: Erro nas conexões do motor: verifique a caixa de ligações e os bornes U, V e W.

## F0048 – Sobrecarga nos IGBTs

Falha. Causa provável: Corrente alta na saída do inversor.

## F0051 – Sobretemperatura nos IGBTs

Falha. Causa provável: Temperatura ambiente alta e corrente de saída elevada, ventilador bloqueado.

## F0070 – Sobrecorrente/Curto-circuito

Falha. Causa provável: Curto-circuito entre duas fases do motor, rampa de aceleração muito curta ou partida com o motor girando sem Flying Start.

## F0072 – Sobrecarga no Motor

Falha. Causa provável: Ajuste de P0156, P0157 e P0158 baixo para o motor ou carga no eixo muito alta (60 s em 1,5 x P0401).

## F0074 – Falta à Terra

Falha. Causa provável: Curto para o terra em uma ou mais fases de saída.

## F0076 – Erro de Conexão no Motor

Falha. Causa provável: Motor com falta de fase, desconectado ou com correntes desequilibradas.

## F0079 – Falha Sinais Encoder

Falha. Causa provável: Controle vetorial com sensor (P0202 = 4) sem módulo de encoder.

## F0091 – Falha Externa

Falha. Causa provável: Fiação da DIx programada para "Sem Falha Ext." aberta ou com mau contato.

## A0046 – Carga Alta no Motor

Alarme. Causa provável: Ajuste de P0156, P0157 e P0158 baixo para o motor ou carga no eixo alta.

## A0047 – Carga Alta nos IGBTs

Alarme. Causa provável: Corrente alta na saída do inversor.

## A0050 – Temperatura Elevada no Módulo de Potência

Alarme. Causa provável: Temperatura ambiente alta e corrente de saída elevada.

## A0090 – Alarme Externo

Alarme. Causa provável: Fiação da DIx programada para "Sem Alarme Ext." aberta ou com mau contato.

## A0163 – Falha Sinal AIx 4..20 mA

Alarme. Causa provável: Sinal de corrente na entrada analógica interrompido ou abaixo de 2 mA.

## Config: configuração incompatível de parâmetros

O inversor mostra "Config" e o número da situação (lido em P0047) quando dois parâmetros se contradizem. Corrija a programação e o aviso some.

- Config 1: Duas ou mais DIx programadas para Avanço (4)
- Config 2: Duas ou mais DIx programadas para Retorno (5)
- Config 3: Duas ou mais DIx programadas para Start (6)
- Config 4: Duas ou mais DIx programadas para Stop (7)
- Config 5: Duas ou mais DIx para Sentido de Giro (8), ou Sentido de Giro junto com Avanço/Retorno
- Config 6: Duas ou mais DIx programadas para LOC/REM (9)
- Config 7: Duas ou mais DIx programadas para Acelera E.P. (11)
- Config 8: Duas ou mais DIx programadas para Desacelera E.P. (12)
- Config 9: Duas ou mais DIx programadas para 2ª Rampa (14)
- Config 12: Duas ou mais DIx programadas para Bloqueia Programação (26)
- Config 13: Duas ou mais DIx programadas para Carrega Usuário 1 (27)
- Config 14: Duas ou mais DIx programadas para Carrega Usuário 2 (28)
- Config 15: DIx programada para Avanço (4) sem DIx para Retorno (5), ou o inverso
- Config 16: DIx programada para Start (6) sem DIx para Stop (7), ou o inverso
- Config 17: Referência programada para Multispeed (8) sem DIx para Multispeed (13), ou o inverso
- Config 18: Referência programada para E.P. (7) sem DIx para Acelera E.P. (11), ou o inverso
- Config 19: Gira/Para programado para DIx (1) sem DIx para Gira/Para, Habilita Geral, Parada Rápida, Avanço ou Start
- Config 20: DI2 (P0264) programada para PTC (29)
- Config 21: P0203 em PID via AI1 e referência programada para AI1
- Config 25: Referência programada para AI2 ou AI3 e o módulo plug-in não tem AI2 e AI3
- Config 27: Má configuração da curva V/f (P0142 a P0147)
- Config 28: Autoajuste em andamento (P0408)
- Config 30: Start-Up Orientado está ativo
- Config 31: Controle vetorial ativo com P0409 a P0413 em zero
- Config 32: Duas ou mais DIx para o mesmo bit de Multispeed: MS2 (DI1, DI2), MS1 (DI3) ou MS0 (DI4)
- Config 33: Rampa S (P0104) com referência por entrada analógica
- Config 37: Controle VVW PM e VVW HSRM não disponível na mecânica A IP20
- Config 40: Duas ou mais DIx programadas para JOG (10)
