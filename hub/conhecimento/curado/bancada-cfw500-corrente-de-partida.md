<!-- simuladores: bancada-cfw500 -->
# Corrente de partida na Bancada didática WEG CFW500: partida direta × inversor

## Para que serve o monitor de corrente de partida

Mostra, num gráfico ao vivo, a corrente eficaz de linha do motor em cada partida (a mesma que um alicate amperímetro mostraria). Guarda duas curvas, uma por cima da outra: a da última **partida direta** (vermelha) e a da última **partida pelo inversor** (azul). Abre pelo botão **Corrente de partida**, no topo da tela.

## Como comparar a partida direta com o inversor

1. Abra o monitor e clique em **Como comparar**.
2. Em "Partida direta", clique em **Montar os fios** (montagem com contatora). Ligue o disjuntor Q1 e a chave geral e aperte **S1**. S2 desliga.
3. Espere o motor parar.
4. Em "Pelo inversor", clique em **Montar os fios**. Na aba Inversor, leve a referência a 60 Hz e aperte **I**.
5. Leia os cartões e a frase de comparação.

## Que valores esperar

O motor é um W22 de 1 cv, 4 polos, 2,98 A em triângulo 220 V, com Ip/In = 7,2 na placa. Na partida direta o pico é de cerca de 21,5 A (7,2 × In) e o motor acelera em 0,1 s (0,9 s com o volante de inércia). Pelo inversor, com a rampa P0100 de 10 s, o pico fica perto de 2 A (0,7 × In) e a aceleração leva 9 s. O pico da direta sai umas 10 vezes maior.

## Por que a corrente da partida direta é tão alta

Com o motor parado e a tensão toda aplicada, o escorregamento é de 100 %: o rotor se comporta como o secundário de um transformador em curto e a corrente só cai quando a rotação chega perto da nominal. O inversor sobe tensão e frequência juntas (V/f), mantém o escorregamento pequeno e por isso a corrente fica perto da nominal.

## O que muda com carga e inércia

Carga e inércia não mudam o pico da partida direta, mas aumentam o tempo com corrente alta, que é o que aquece o motor. O monitor mostra esse aquecimento como ∫(I/In)² dt.

## O que não é simulado

O gráfico mostra a corrente eficaz. O pico instantâneo assimétrico dos primeiros ciclos e a queda de tensão da rede durante a partida não são simulados.
