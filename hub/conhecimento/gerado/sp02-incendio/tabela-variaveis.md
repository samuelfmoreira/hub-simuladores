<!-- simuladores: sp02-incendio -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de sp02-incendio 2.0.3.5 -->
# Tabela de variáveis (E/S) do sistema de incêndio

Tabela de variáveis do CLP do sistema de incêndio (situação-problema 02).

## Entradas do CLP

| Tag | Endereço | Borne | Descrição |
|---|---|---|---|
| B_SEL1 | I0.0 | I00 | Seleção da bomba 01 |
| B_SEL2 | I0.1 | I01 | Seleção da bomba 02 |
| B1_MAN | I0.2 | I02 | Bomba 01 em manual |
| B1_AUT | I0.3 | I03 | Bomba 01 em automático |
| B2_MAN | I0.4 | I04 | Bomba 02 em manual |
| B2_AUT | I0.5 | I05 | Bomba 02 em automático |
| BJ_MAN | I0.6 | I06 | Jockey em manual |
| BJ_AUT | I0.7 | I07 | Jockey em automático |
| B1_L | I1.0 | I10 | Liga bomba 01 (NA) |
| B1_D | I1.1 | I11 | Desliga bomba 01 (NF) |
| B2_L | I1.2 | I12 | Liga bomba 02 (NA) |
| B2_D | I1.3 | I13 | Desliga bomba 02 (NF) |
| BJ_L | I1.4 | I14 | Liga jockey (NA) |
| BJ_D | I1.5 | I15 | Desliga jockey (NF) |
| PJ | I1.6 | I16 | Pressostato da jockey |
| PB | I1.7 | I17 | Pressostato das principais |

## Saídas do CLP

| Tag | Endereço | Borne | Descrição |
|---|---|---|---|
| K_B1 | Q0.0 | Q00 | Contatora bomba 01 (DI1 da SS_01) |
| K_B2 | Q0.1 | Q01 | Contatora bomba 02 (DI1 da SS_02) |
| K_BJ | Q0.2 | Q02 | Contatora bomba jockey |
| RAX1 | Q0.3 | Q03 | LB1_S bomba 01 selecionada |
| RAX2 | Q0.4 | Q04 | LB2_S bomba 02 selecionada |
| RAX3 | Q0.5 | Q05 | LB1_L bomba 01 ligada |
| RAX4 | Q0.6 | Q06 | LB2_L bomba 02 ligada |
| RAX5 | Q0.7 | Q07 | LBJ_L jockey ligada |
| RAX6 | Q1.0 | Q10 | LB1_D bomba 01 desligada |
| RAX7 | Q1.1 | Q11 | LB2_D bomba 02 desligada |
| RAX8 | Q1.2 | Q12 | LBJ_D jockey desligada |
