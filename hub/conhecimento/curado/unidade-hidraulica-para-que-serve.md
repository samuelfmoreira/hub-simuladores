<!-- simuladores: unidade-hidraulica -->
# Para que serve cada componente da unidade hidráulica com painel de comando

Explicação didática de cada peça da Unidade hidráulica com painel de comando do HUB: para que serve, como funciona e o que o simulador respeita. Os valores são os de exemplo do simulador (bomba de 6 cm³/rot a 1750 rpm, motor de 2,2 kW e 4,9 A em 380 V, cilindro Ø50 × Ø28 × 300 mm, 40 L de óleo ISO VG 46) e podem ser trocados na aba Dados.

## Reservatório (tanque) 1

Para que serve: guarda o óleo, dissipa calor, deixa a sujeira decantar e o ar se separar.

Como funciona no simulador: o retorno e a sucção ficam em lados opostos de uma chicana. O óleo que volta precisa contornar a chapa antes de ser aspirado de novo. O visor mostra nível e temperatura. Abaixo de 15 L a chave de nível LS1 abre e a bomba não funciona.

## Motor elétrico 2 e bomba de engrenagens 3

Para que serve: o motor entrega rotação e a bomba transforma rotação em vazão de óleo. Bomba gera vazão; a pressão só aparece quando o óleo encontra resistência.

Como funciona no simulador: Q = Vg × n × ηv ÷ 1000, cerca de 10 L/min. O rendimento volumétrico cai um pouco com a pressão e com o óleo quente. Com o sentido de giro invertido (duas fases trocadas) a bomba não aspira: desligue e inverta duas fases. Pela janela da lanterna dá para ver a marca branca do acoplamento, que deve seguir a seta GIRO. A corrente do motor sobe com a pressão: perto de 2,5 A em descarga e 4,4 A com o alívio a 100 bar.

## Válvula de alívio 4

Para que serve: limita a pressão máxima e protege bomba, mangueiras e motor.

Como funciona: uma mola segura o obturador contra a sede; quando a pressão vence a mola, o obturador levanta e o óleo vai para o tanque. O parafuso comprime a mola e muda a pressão de abertura (20 a 120 bar). Todo óleo que passa pelo alívio perde a pressão e vira calor: calor = Q × Δp ÷ 600.

Como calibrar: bomba ligada, direcional no centro (sem solenoide), gire o parafuso olhando o manômetro até o valor desejado e trave a contraporca. O ponteiro vermelho do manômetro marca o ajuste.

## Válvula de ventagem Y3 9 (descarga da bomba)

Para que serve: com Y3 energizado (seletora S6 em 1), o piloto do alívio vai para o tanque, o alívio abre com cerca de 4 bar e a bomba circula sem esforço. Economiza energia e não aquece o óleo. É uma interpretação da segunda válvula com solenoide do desenho CAD.

## Manômetro 5

Para que serve: mostra a pressão na linha da bomba. A pressão lida é consequência da carga: com o cilindro andando é p = F ÷ A mais as perdas; no fim de curso sobe até o ajuste do alívio.

## Resfriador ar-óleo 6

Para que serve: retira do óleo o calor gerado nas perdas. O termostato TS1 liga o ventilador a 45 °C pelo contator K2 e desliga a 40 °C. Se o ventilador não girar, o óleo continua aquecendo até TS2 desligar a bomba a 90 °C.

## Válvula direcional 4/3 7

Para que serve: manda o óleo para um lado ou outro do cilindro, ou bloqueia tudo. Centro fechado, tamanho NG6, duplo solenoide 24 Vcc.

Como funciona: Y2 energizado liga P com A e B com T (avanço). Y1 energizado liga P com B e A com T (recuo). Sem tensão, as molas centram o carretel e P, A e B ficam bloqueados: a haste para e toda a vazão passa pelo alívio. O LED do conector mostra que a bobina recebe tensão. Os dois solenoides nunca são energizados juntos: os relés KA e KR são intertravados.

## Cilindro de dupla ação 8 e fins de curso FC1 e FC2

Para que serve: transforma pressão e vazão em força e movimento. F = p × A e v = Q ÷ A. A área do êmbolo é 19,63 cm² e a do lado da haste 13,48 cm²: o recuo é mais rápido (124 contra 84 mm/s) e mais fraco (13,5 contra 19,6 kN a 100 bar).

Se a carga pedir mais pressão que o ajuste do alívio, a haste não anda e o alívio abre. FC1 detecta a haste recuada e FC2 a avançada; no automático FC2 corta KA e chama KR, e FC1 faz o inverso.

## Painel elétrico: força em 380 V

- **Q0, chave geral:** seccionadora na porta. Desligada, não há força nem comando; o voltímetro P1 vai a zero e H0 apaga.
- **Q1, disjuntor-motor:** protege o motor e o ventilador contra curto-circuito. Com Q1 desligado o comando funciona (K1 atraca), mas o motor não parte.
- **K1, contator da bomba:** fecha as três fases para o motor. O contato auxiliar 13-14 faz o selo e o 23-24 alimenta a linha das válvulas.
- **FT1, relé térmico:** protege o motor contra sobrecarga. Ajuste o dial na corrente de placa (4,9 A). Com corrente acima do ajuste por alguns segundos ele desarma: abre 95-96 (derruba K1) e fecha 97-98 (acende H2). O rearme é manual, pelo botão azul, depois de esfriar.
- **K2:** contator do ventilador do resfriador, comandado por TS1.
- **P2, amperímetro:** mostra a corrente do motor da bomba.

## Painel elétrico: comando em 24 Vcc

- **G1 e F3:** fonte chaveada 24 Vcc e o minidisjuntor que a protege.
- **S0, emergência:** contato NF com trava, em série com toda a linha de comando.
- **S1 desliga (NF) e S2 liga (NA):** S2 energiza a bobina de K1; o contato 13-14 de K1, em paralelo com S2, mantém a bobina (selo). S1 abre o circuito e desfaz o selo.
- **S5, manual ou automático:** em MAN valem os botões S3 (avança) e S4 (recua), que só atuam enquanto pressionados. Em AUTO valem os fins de curso: FC1 chama KA, que se sela; FC2 corta KA e chama KR; FC1 corta KR. O automático só parte com a haste recuada.
- **KA e KR:** relés de avanço e recuo. O contato NF de um fica em série com a bobina do outro (intertravamento).
- **S6, descarga:** energiza Y3.
- **TS2 e LS1:** termostato de 90 °C e chave de nível baixo, em série com a bobina de K1.
- **Fiação:** preto força, vermelho +24 Vcc, azul 0 V, verde-amarelo terra.

## Como diagnosticar com o multímetro

No diagrama de comando, ligue o Multímetro e clique em um fio: ele mostra 24 V ou 0 V naquele ponto em relação ao 0 V.

- A bomba não liga: siga a coluna de K1 de cima para baixo (S0, FT1 95-96, TS2, LS1, S1, S2). O primeiro ponto com 0 V está logo depois do contato aberto.
- A bomba só fica ligada com o botão apertado: há 24 V na bobina enquanto S2 está fechado e some ao soltar; o contato de selo 13-14 não está conduzindo.
- KA atraca e a haste não avança: se há 24 V em Y2 e o LED do conector acende, a bobina está queimada ou o carretel preso. Se a pressão não sobe, veja o alívio.
- A haste anda ao contrário do comando: mangueiras A e B trocadas ou cabos de Y1 e Y2 trocados na régua X1.
- O automático não parte: a haste precisa estar recuada (FC1 atuado) e os cabos de FC1 e FC2 nos bornes certos.

## Instalação e comissionamento

Ordem recomendada: abrir a tampa do bocal, abastecer até o nível ficar entre MÍN e MÁX no visor (36 a 42 L) e fechar a tampa; tirar os tampões vermelhos das conexões; arrastar as mangueiras (P da bomba ao bloco, retorno do bloco ao resfriador, A na traseira do cilindro e B no lado da haste) e apertar as oito pontas com a chave, segurando o clique em cada uma até o ponto ficar verde; ligar os cabos na régua X1 e apertar o parafuso de cada borne, conferir o sentido de giro com um toque em LIGA, calibrar o alívio em 80 bar com a direcional no centro e travar a contraporca, ajustar FT1 em 4,9 A, testar em manual e só então liberar o automático. Mangueira solta com a bomba ligada derrama óleo e baixa o nível até LS1 desligar a bomba. Ponta só rosqueada à mão vaza conforme a pressão da linha: desligue e aperte. Borne solto dá mau contato; no cabo do motor provoca falta de fase, o motor ronca sem partir e o relé térmico FT1 desarma. Dois cliques rápidos numa ponta soltam a mangueira; o × da régua retira o cabo.
