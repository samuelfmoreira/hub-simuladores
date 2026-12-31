<!-- simuladores: cfw500, estacao-bombeamento-tq01 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de cfw500 1.3.0.1 -->
# Falhas e alarmes do CFW500 em rede

Falha bloqueia os IGBTs (motor para por inércia) e exige reset. Alarme só avisa.

## F0021 – Subtensão no Barramento CC

Falha. Causa provável: Ud abaixo de 360 Vcc (rede 380-480 V). Tensão de rede baixa ou falta de fase.

## F0022 – Sobretensão no Barramento CC

Falha. Causa provável: Ud acima de 810 Vcc. Rampa de desaceleração muito curta ou inércia alta.

## F0031 – Falha de Comunicação com Módulo Plug-in

Falha. Causa provável: Módulo plug-in mal conectado ou danificado.

## F0048 – Sobrecarga nos IGBTs

Falha. Causa provável: Corrente de saída muito alta (> 1,5 x P0295) por tempo prolongado.

## F0051 – Sobretemperatura nos IGBTs

Falha. Causa provável: Temperatura do módulo de potência elevada.

## F0070 – Sobrecorrente/Curto-circuito

Falha. Causa provável: Curto entre fases, rampa muito curta ou partida com motor girando sem Flying Start.

## F0072 – Sobrecarga no Motor

Falha. Causa provável: Ixt do motor chegou a 100 %. Carga no eixo muito alta (esteira travada/sobrecarregada).

## F0074 – Falta à Terra

Falha. Causa provável: Curto para o terra em uma das fases de saída.

## F0076 – Erro de Conexão no Motor

Falha. Causa provável: Motor com falta de fase ou desconectado (habilitada por P0343 bit 4).

## F0091 – Falha Externa

Falha. Causa provável: DIx programada para "Sem Falha Ext." (19) está inativa.

## F0248 – Erro de Acesso à Interface Ethernet

Falha. Causa provável: Falha na troca de dados entre o inversor e o acessório Ethernet.

## F0249 – Ethernet Offline

Falha. Causa provável: Timeout na conexão de I/O EtherNet/IP ou mestre em IDLE (P0313 = 5).

## A0046 – Carga Alta no Motor

Alarme. Causa provável: P0037 (Ixt) acima do nível P0349.

## A0047 – Carga Alta nos IGBTs

Alarme. Causa provável: Sobrecarga dos IGBTs acima do nível P0349.

## A0050 – Temperatura Elevada no Módulo de Potência

Alarme. Causa provável: NTC do módulo de potência com temperatura alta.

## A0090 – Alarme Externo

Alarme. Causa provável: DIx programada para "Sem Alarme Ext." (18) está inativa.

## A0148 – Erro de Acesso à Interface Ethernet

Alarme. Causa provável: Falha na troca de dados entre o inversor e o acessório Ethernet.

## A0149 – Ethernet Offline

Alarme. Causa provável: Timeout na conexão de I/O EtherNet/IP, mestre em IDLE ou timeout Modbus TCP (P0806).

## A0163 – Falha Sinal AIx 4..20 mA

Alarme. Causa provável: Sinal de corrente da AIx abaixo de 2 mA.
