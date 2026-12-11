<!-- simuladores: smar-4a20 -->
# Instrumentação 4–20 mA Smar: para que serve e como ligar

Copie este arquivo para `hub/conhecimento/curado/` ao integrar o simulador no HUB.

## LD301 (LIT-101 e FIT-102)

**Para que serve:** transmissor de pressão a 2 fios. No LIT-101 mede o nível pela pressão da coluna de água no fundo do tanque. No FIT-102 mede a vazão pela pressão diferencial na placa de orifício, com a função SQR (raiz quadrada).

**Como ligar:** em série com a fonte de 24 Vcc e com a entrada analógica do CLP (carga de 250 Ω). Precisa de 12 V nos bornes. Os bornes TEST medem a corrente sem abrir a malha. É protegido contra polaridade invertida. No simulador a corrente chega ao CLP em um holding register (LIT-101 no 0, FIT-102 no 1), em µA por padrão.

## TT301 (TIT-103)

**Para que serve:** transmissor de temperatura. Lê a resistência do Pt100 dentro do poço e entrega 4 a 20 mA para 0 a 100 °C.

**Como ligar:** a malha é igual à do LD301. O Pt100 deve ir a 3 fios: a 2 fios a resistência do cabo soma cerca de 3 °C. Com o sensor aberto, a corrente vai para 21 mA (burnout alto) ou 3,6 mA (baixo). Holding register 2.

## FY301 (FY-104 e FY-105)

**Para que serve:** posicionador de válvula. Recebe 4 a 20 mA do CLP e posiciona a haste: FY-104 na válvula de água LV-104 e FY-105 na válvula de vapor TV-105.

**Como ligar:** na saída analógica do CLP. É alimentado pela própria malha e precisa de 3,8 mA; abaixo disso desliga e a mola leva a válvula à posição de falha. Queda de até 11 V a 20 mA (550 Ω). Depois de montar, faça o SETUP. O CLP escreve a corrente nos input registers 0 (FY-104) e 1 (FY-105); o retorno de posição volta nos holding registers 3 e 4.

## Chave magnética (ajuste local)

**Para que serve:** configurar o instrumento no campo, sem configurador HART.

**Como usar:** gire a plaqueta, coloque a chave em Z para percorrer as opções e em S para atuar. De fábrica o jumper está em ajuste simples: Z faz o zero e S faz o span, com a pressão aplicada. Para ver a árvore de menus, mude o jumper para completo.

## Falha de malha (NAMUR NE43)

**Para que serve:** deixar o CLP distinguir medição de defeito. De 4 a 20 mA é medição; 3,8 e 20,5 mA são saturação; 3,6 mA ou menos e 21 mA ou mais são falha do instrumento; 0 mA é fio rompido.

## Motor de indução (B-101 e M-101)

**Para que serve:** aciona a bomba de descarga e o agitador. É trifásico, com rotor de gaiola de esquilo. A vista Motor mostra as 28 peças em vista explodida.
