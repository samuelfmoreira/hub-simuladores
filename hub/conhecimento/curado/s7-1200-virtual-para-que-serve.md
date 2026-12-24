<!-- simuladores: valvula-controle, smar-4a20, sensor-nivel-ultrassonico, sensor-temperatura-tr66 -->
# S7-1200 virtual com Ladder: treinar sem CLP externo

## S7-1200 virtual: programar em Ladder dentro do simulador, sem CLP externo

Para que serve: treinar ligação elétrica e programação sem CODESYS nem CLP na rede. Existe no Sensor ultrassônico VEGA, nos Transmissores Smar, na Válvula de controle e no PT100 TR66. É uma opção a mais: a comunicação com o CLP de verdade por Modbus TCP continua igual.

Como abrir: botão verde **S7-1200 virtual · Ladder**. Para devolver o comando ao CLP de verdade, clique em **CLP externo**, no alto da área.

## Passar cabos no quadro elétrico

Para que serve: ligar os instrumentos ao CLP como na vida real. Clique num borne e depois no outro. **Guiar** mostra um fio por vez e **Ligar tudo certo** monta tudo. Clique num cabo para tirar.

## Botoeiras e sinaleiros na tampa do painel

Para que serve: comandar o processo pelo painel. A vista **Porta** mostra a tampa fechada. Com o quadro aberto, **Botões da tampa** abre uma janela com o lado de fora, ao vivo.

## Multímetro e alicate de miliampère no quadro

Para que serve: achar defeito de ligação. Dois cliques em bornes medem a tensão. Um clique num fio do laço mede os mA sem abrir o circuito.

## Entrada analógica do S7-1200: 0 a 27648 e NORM_X com SCALE_X

Para que serve: transformar 4–20 mA em valor de engenharia. 4 mA = 0, 12 mA = 13824, 20 mA = 27648 e fio partido = 32767. **NORM_X** leva a palavra para 0,0 a 1,0 e **SCALE_X** leva para a faixa do instrumento.
