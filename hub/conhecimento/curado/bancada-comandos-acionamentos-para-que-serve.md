<!-- simuladores: bancada-comandos-acionamentos -->
# Laboratório de Comandos e Acionamentos: para que serve e como ligar

Bancada elétrica em 3D que abre pronta para montar. Tem comandos elétricos, inversor WEG CFW500, soft-starter WEG SSW-05 e CLP S7-1200 virtual com Ladder e oito processos industriais em 3D. O circuito é calculado com os fios que o aluno ligou.

## Como começo no Laboratório de Comandos e Acionamentos?

Na lateral, em **Começar de**, escolha **Partida direta**: ela vem com os fios ligados. Ligue a chave geral e o disjuntor Q1 e segure o botão verde S1. Para montar do zero, escolha **Comandos elétricos**, toque num borne e depois no outro.

## Que montagens prontas existem?

Partida direta, com reversão, estrela-triângulo, compensadora, sequencial, motor de duas velocidades (Dahlander), soft-starter, inversor pelas teclas, inversor pelo potenciômetro, emergência com relé de segurança e três com CLP. Outros circuitos: **Diagrama → Desenhar e montar → Diagrama pronto**.

## Que processos industriais existem e como abro?

Aba **Montagem → Processos industriais em 3D**, ou o botão **Processos** no **Painel elétrico**. São oito: caixa d'água com duas boias, esteira que para na peça, esteira que separa peças, prensa hidráulica bimanual, rede de água com pressão constante, nível do tanque TQ-01, célula de solda com robôs e forno H-101. O quadro vem ligado e programado: ligue a chave geral e os disjuntores e aperte o botão de partida. A planta obedece ao circuito.

## Como configuro o VEGASON 61 nesse laboratório?

Abra o processo **Nível do tanque TQ-01**, toque em **Sensores do zero** e vá à aba **Componente**. Escolha o bocal A. **OK, OK, OK** chega em Calibrar mín.; **+** muda o número, a seta anda e **OK** grava. Vazio 3,300 m, cheio 0,300 m.

## Como configuro o LD301 nesse laboratório?

Processo **Rede de água com pressão constante**, aba **Componente**. Segure a chave magnética no furo **Z**: as opções passam; solte na que quer e toque no **S**. Com a linha sem pressão faça **TRIM → ZTRIM**, depois **CONF → RANGE → URV**.

## Como ligo um transmissor de 4 a 20 mA no CLP desse laboratório?

Dois fios: +24 V no positivo do transmissor; o negativo vai na entrada + do módulo SM 1234 (IW96 a IW102); a entrada − volta ao 0 V. O fundo de escala é 27648. Fio partido entrega 32767.

## Relé de interface Finder: para que serve e como ligar

Para que serve: separa a saída do CLP ou do sensor da carga. Como ligar: +24 V em A1 e 0 V em A2; a carga passa por 11 e 14. O de estado sólido não tem contato NF e deixa passar uma fuga pequena.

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

O celular no óculos entra na mesma bancada (ou no mesmo painel elétrico) da tela do PC. De óculos dá para ligar fio, apertar botão, virar chave e medir, pelo olhar ou pelo teclado e mouse do PC. Com um processo aberto, **Outro lugar** leva para dentro da planta. O botão **Ver o que o óculos vê** abre uma janela grande no PC.
