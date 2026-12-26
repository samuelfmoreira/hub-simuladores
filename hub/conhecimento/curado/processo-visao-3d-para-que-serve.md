<!-- simuladores: processo-visao-3d -->
# Para que serve cada parte do Processo com Sistema de Visão 3D

Explicação didática da linha de inspeção em 3D: para que serve cada equipamento, que sinal ele troca com o CLP e como ver tudo em realidade virtual. Os valores são os do guia do simulador.

## O que é a linha

Para que serve: treinar o programa de CLP de uma linha de inspeção. Um alimentador solta flanges numa esteira de 12 m (1,2 m/s). O Sistema de Visão fotografa cada peça, o cilindro de rejeito tira as reprovadas e o robô leva as aprovadas para a caixa. O simulador é a máquina: entrega os sensores ao CLP e obedece aos atuadores.

## Sensores S1, S2 e S3

Para que serve: dizer ao CLP onde a peça está. **S1** (entrada) conta a peça que caiu na esteira. **S2** (inspeção) avisa que a peça está embaixo da câmera: o CLP para a esteira e dispara o Sistema de Visão. **S3** (saída) avisa que a peça chegou ao robô. Use a borda de subida de cada sensor (R_TRIG).

## Sistema de Visão (câmera, anel de luz e controlador no painel PN-01)

Para que serve: aprovar ou reprovar cada peça. O CLP liga `VISAO_TRIGGER`; a câmera dispara o flash, confere os furos da flange e a superfície e devolve `VISAO_OK` ou `VISAO_NG` (furo faltante ou risco). O monitor do painel PN-01 e o cartão "Câmera de inspeção" da tela mostram a imagem e o resultado. Se não houver resposta em 3 s, o CLP virtual trata como reprovada e liga o alarme.

## Cilindro de rejeito

Para que serve: empurrar a peça reprovada para fora da esteira, para a calha e a caixa vermelha. O CLP liga `CILINDRO_REJEITO`, espera `CIL_AVANCADO` e desliga. Só volta a ligar a esteira com o cilindro recuado e o S2 livre.

## Robô

Para que serve: pegar a peça aprovada no fim da esteira e pôr na caixa verde. O CLP liga `ROBO_PICK` com a esteira parada e espera `ROBO_FIM`. O ciclo do robô é fixo: ele não é programado aqui.

## Botoeira, sinaleiro e sirene

Para que serve: `BT_LIGA` e `BT_DESLIGA` ligam e desligam o sistema; `BT_EMERGENCIA` trava tudo. O sinaleiro mostra peça OK (verde), peça NG (vermelha) e alarme (amarela piscando); `LAMP_SISTEMA` indica sistema ligado e a `SIRENE` toca na emergência ou no alarme do Sistema de Visão.

## Como os sinais chegam ao CLP (Modbus TCP)

O simulador é **cliente** e o CLP é **servidor** (porta 502, Unit ID 1, endereços base 0).

- Coils 0 a 9 (o simulador escreve, FC5): BT_LIGA, BT_DESLIGA, BT_EMERGENCIA, S1_ENTRADA, S2_INSPECAO, VISAO_OK, VISAO_NG, CIL_AVANCADO, S3_SAIDA, ROBO_FIM.
- Entradas discretas 10 a 19 (o simulador lê, FC2): MOTOR_ESTEIRA, VISAO_TRIGGER, CILINDRO_REJEITO, ROBO_PICK, LAMP_VERDE, LAMP_VERMELHA, LAMP_AMARELA, LAMP_SISTEMA, ALIMENTADOR, SIRENE.

O cartão "Mapa de endereços" da tela troca os endereços. Sem CLP conectado, a chave **Simulação (CLP virtual)** faz a linha rodar sozinha: aperte LIGA.

## Sequência do programa (a do CLP virtual)

1. **Transporte:** esteira ligada se o sistema está ligado e há peça na linha.
2. **Inspeção** (S2 subiu): para a esteira e liga o trigger. OK volta ao transporte; NG vai para o rejeito.
3. **Rejeito:** avança o cilindro até `CIL_AVANCADO`, recua e espera o S2 livre.
4. **Robô** (S3 subiu): para a esteira, liga `ROBO_PICK` até `ROBO_FIM` e espera o S3 livre.

## Realidade virtual no celular

**Para que serve:** entrar no galpão e ver a linha trabalhando ao vivo, em tamanho real, com o celular num óculos tipo VR Box. O celular só observa: não comanda a máquina nem o CLP.
**Como ligar:** aperte LIGA, clique em "Realidade virtual" na barra de vistas, escolha o comando (pelo olhar ou pelo teclado ou mouse deste PC) e aponte a câmera do celular para o QR Code. O celular precisa estar no mesmo Wi-Fi do PC. O endereço é https na porta 8000; o aviso de "conexão não é particular" é esperado.
**O que dá para fazer:** olhar para os pés abre o menu (Próximo ponto, Painel, Andar, Recentrar, Etiquetas e Câmera). São oito pontos de observação; no último, "Carona numa peça", o aluno vai pela esteira atrás de uma flange e passa por baixo da câmera. O botão **Câmera** mostra o campo do Sistema de Visão: a pirâmide do que a câmera enxerga e um telão com a imagem, verde na peça aprovada e vermelha na reprovada.
**Espelho:** com alguém de óculos, o botão "Ver o que o óculos vê" mostra na tela do PC o que a pessoa está vendo.
