<!-- simuladores: bancada-comandos-acionamentos -->
# Laboratório de Comandos e Acionamentos: para que serve e como ligar

Bancada elétrica em 3D que abre pronta para montar. Tem comandos elétricos, inversor WEG CFW500, soft-starter WEG SSW-05 e CLP S7-1200 virtual com Ladder. O circuito é calculado com os fios que o aluno ligou.

## Como começo no Laboratório de Comandos e Acionamentos?

Na lateral, em **Começar de**, escolha **Partida direta**: ela vem com os fios ligados. Ligue a chave geral e o disjuntor Q1 e segure o botão verde S1. Para montar do zero, escolha **Comandos elétricos**, toque num borne e depois no outro.

## Que montagens prontas existem?

Partida direta, com reversão, estrela-triângulo, compensadora, sequencial, motor de duas velocidades (Dahlander), soft-starter, inversor pelas teclas, inversor pelo potenciômetro, emergência com relé de segurança e três com CLP. Outros circuitos: **Diagrama → Desenhar e montar → Diagrama pronto**.

## Contatora: para que serve e como ligar

Para que serve: liga e desliga o motor com pouca corrente no comando. Como ligar: força nos bornes 1-3-5 (entrada) e 2-4-6 (saída); bobina em A1 e A2; o contato 13-14 em paralelo com o botão S1 faz o selo.

## Relé térmico: para que serve e como ligar

Para que serve: desliga o motor na sobrecarga. Como ligar: a força passa por 1-3-5 e 2-4-6, depois da contatora; o contato 95-96 vai em série com o comando. Ajuste na corrente do motor. A tecla R rearma.

## Partida estrela-triângulo: para que serve

Para que serve: diminui a corrente de partida para um terço, e o conjugado também cai para um terço. Só serve para motor que trabalha em triângulo na tensão da rede.

## Como meço tensão e corrente na bancada?

Tensão: ponha a chave do multímetro em V~, a ponta vermelha num borne e a preta no outro. Corrente: abrace **um** fio só com o alicate. Aba **Medir**, ou toque nas pontas no 3D.

## A chave geral desarmou, e agora?

Leia o aviso na tela: ele diz se foi curto ou tensão errada num borne. Corrija o fio e gire a chave de novo.

## Como treino achar defeito?

Aba **Bancada → Sortear um defeito**. Meça, ache e confira em **Mostrar**. **Consertar** tira o defeito.

## O CLP dessa bancada conversa com o CODESYS?

Não. O CLP S7-1200 é virtual e roda na tela, com um Ladder simplificado. Este simulador não usa rede industrial.

## Realidade virtual no Laboratório de Comandos e Acionamentos

O celular no óculos entra na mesma bancada (ou no mesmo painel elétrico) da tela do PC. De óculos dá para ligar fio, apertar botão, virar chave e medir, pelo olhar ou pelo teclado e mouse do PC. O botão **Ver o que o óculos vê** abre uma janela grande no PC.
