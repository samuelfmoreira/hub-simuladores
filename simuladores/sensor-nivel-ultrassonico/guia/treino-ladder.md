## Multímetro no próprio instrumento

Para medir **no campo**, sem ir ao painel.

![Multímetro nos bornes 1 e 2 do LT-01, com a tampa fora](guia/multimetro-instrumento.jpg)

1. Clique em **Multímetro no sensor**. A tampa com o módulo de ajuste sai, aparecem os bornes 1 (+) e 2 (−) e o aparelho fica em pé no teto do tanque.
2. Escolha a função: **Tensão** ou **Corrente**.
3. Para mudar de borne, **clique no borne** no 3D (vai a ponta vermelha, depois a preta) ou use as listas da janela.
4. Na **Corrente**, o alicate abraça o fio **+** do laço: mede sem abrir o circuito.
5. **Ocultar** recolhe a janela. **Guardar** recolhe o aparelho e fecha a tampa.

| O que medir | O que esperar |
|---|---|
| Tensão, bornes 1 e 2 | 24 V menos a queda na carga de 250 Ω: 23 V em 4 mA, 19 V em 20 mA |
| Corrente | a mesma do cartão analógico |
| Tudo em zero | cabo do laço rompido (aba Bancada) |

A carga de 250 Ω é um valor de exemplo.

## Treino sem CLP externo: S7-1200 virtual e Ladder

É uma opção a mais. A comunicação com o CLP de verdade por Modbus TCP continua igual, com os mesmos endereços e programas.
O CLP lê o transmissor ultrassônico em 4–20 mA, calcula o nível e acende os sinaleiros de alarme.

O botão verde **S7-1200 virtual · Ladder** abre um quadro elétrico dentro do simulador, com fonte PM 1207, CPU 1212C, módulo SM 1234 (4 entradas e 2 saídas analógicas), bornes, relés e canaletas. O aluno passa os cabos, mede com o multímetro e faz o programa ali mesmo.

![Quadro aberto, com a janela que mostra o lado de fora da tampa](guia/clpv-tampa.jpg)

### Passo a passo

1. Clique em **S7-1200 virtual · Ladder**. Ele assume o comando do processo.
2. Na aba **Painel e ligação**, clique num borne (ponto azul). O cabo sai dele e acompanha o mouse. Clique no outro borne: o cabo entra na canaleta e chega com ilhós e anilha escrita.
3. Não sabe o que ligar? Na lista da direita, **Guiar** mostra um fio de cada vez e o porquê. **Ligar tudo certo** monta tudo.
4. Para tirar um cabo, clique nele.
5. Na aba **Programa Ladder**, carregue um programa pronto ou monte o seu. Verde conduz, azul tracejado não conduz.
6. Aperte os botões na tampa e veja o processo responder.
7. Para voltar ao CLP de verdade, clique em **CLP externo**, no alto.

### A tampa do painel

As botoeiras e os sinaleiros ficam na tampa, e o fio passa pela dobradiça até os blocos de contato atrás dela.

- **Porta** mostra a tampa fechada, de frente. Os botões se apertam com o mouse.
- **Fechar porta** e **Abrir porta** mexem nela.
- **Botões da tampa**, com o quadro aberto, abre uma janela com o lado de fora da tampa, ao vivo. Dá para apertar os botões e ver o CLP ao mesmo tempo. Arraste pelo título; **Fechar** esconde.

![Tampa fechada, com botoeiras e sinaleiros](guia/clpv-porta.jpg)

### Multímetro

1. Clique em **Multímetro**. Ele fica na mão, na frente da câmera, e dá para arrastar.
2. Clique num borne: vai a ponta vermelha. Clique em outro: vai a preta. O visor mostra a tensão.
3. Clique num **fio** do laço 4–20 mA para usar o alicate de miliampère, sem abrir o circuito.

![Multímetro medindo a tensão nos bornes do transmissor](guia/clpv-multimetro.jpg)

### Vista 2D

A mesma ligação, de frente. Dá para arrastar de um borne até o outro. O multímetro também funciona aqui.

![A mesma ligação na vista 2D](guia/clpv-2d.jpg)

### Onde liga cada coisa

| Dispositivo | O que é | Tipo | Onde fica | Endereço |
|---|---|---|---|---|
| LT-01 | Transmissor ultrassônico de nível | entrada 4–20 mA | no campo | %IW96 |
| B1 | Reconhece | entrada digital | na tampa | %I0.0 |
| B2 | Teste lâmp. | entrada digital | na tampa | %I0.1 |
| H1 | Lall | saída digital | na tampa | %Q0.0 |
| H2 | Lal | saída digital | na tampa | %Q0.1 |
| H3 | Lah | saída digital | na tampa | %Q0.2 |
| H4 | Lahh | saída digital | na tampa | %Q0.3 |
| H5 | Falha | saída digital | na tampa | %Q0.4 |

### Entrada e saída analógica

| Corrente | Palavra no CLP |
|---|---|
| 4 mA | 0 |
| 12 mA | 13824 |
| 20 mA | 27648 |
| fio partido (abaixo de 1,185 mA) | 32767 |

### Programas prontos

- **1. Teste de lâmpadas** B2 acende o sinaleiro H3. Serve para conferir a ligação das entradas e saídas.
- **2. Ler o nível em % (entrada analógica)** NORM_X e SCALE_X: o mesmo par de blocos do TIA Portal. A IHM do processo mostra Nivel_Pct.
- **3. Alarme de nível alto com tempo** Acima de 80 % por 2 s, o H3 acende. O temporizador evita alarme por onda no tanque.
- **4. Todos os alarmes, com falha do laço** A mesma lógica do programa de referência: 10, 20, 80 e 90 % com histerese de 2 % e falha do transmissor.

![Programa Ladder com a monitoração ligada](guia/clpv-ladder.jpg)

### Exercícios (o simulador confere sozinho)

1. **Ligue o laço do LT-01.** Transmissor a 2 fios: +24 V no borne +, borne − no AI 0+ e AI 0− no 0 V.
2. **Ligue os sinaleiros H1 a H5.** Uma saída da CPU em cada X1 e o 0 V em cada X2.
3. **Teste a entrada B2.** Ligue o B2 e faça um network em que ele acende um sinaleiro. Segure o botão.
4. **Mostre o nível em %.** NORM_X e SCALE_X em %IW96. O valor tem de bater com a medição do transmissor.
5. **Alarme de nível alto.** Encha o tanque acima de 80 %: o H3 acende. Abaixo de 80 % ele estava apagado.
6. **Alarme de nível baixo.** Esvazie abaixo de 20 %: o H2 acende.
7. **Alarme de fio partido.** Rompa o cabo do laço ou solte um fio: %IW96 vai a 32767 e o H5 acende.

### O que é simplificado neste modo

- O editor é parecido com o TIA Portal, mas não é ele.
- O PID_Compact não tem autoajuste e roda no próprio Main. No TIA ele fica num OB cíclico.
- SCALE_X e as contas trabalham em Real.
- No quadro, os bornes do SM 1234 estão em duas fileiras.
- O quadro foi modelado com as medidas dos manuais, não com o CAD do fabricante. O multímetro é genérico.
- A realidade virtual do celular não mexe neste quadro.

