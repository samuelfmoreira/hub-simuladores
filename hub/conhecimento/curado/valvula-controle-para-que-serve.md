<!-- simuladores: valvula-controle -->
# Para que serve cada parte da Válvula de controle com posicionador

Explicação didática da válvula globo 3/4" com atuador pneumático de diafragma e posicionador eletropneumático 4–20 mA (tipo YT-1000L), do ar, da calibração e da malha de vazão com o CLP. Os valores são os do guia do simulador.

## A válvula de controle (FV-101)

Para que serve: é o elemento final de controle. O CLP decide quanto abrir, e ela regula a vazão de água. É do tipo globo: a água entra por baixo da sede, e o **obturador** sobe ou desce para abrir a passagem. Curso de 3/4" (19,05 mm).

Falta de ar ou de sinal: a mola fecha a válvula. Esse tipo se chama **ar abre, falha fecha**.

## Atuador de diafragma

Para que serve: transformar pressão de ar em força na haste. O ar entra por baixo do diafragma e vence a mola, que trabalha de 0,2 a 1,0 kgf/cm². Com 0,6 kgf/cm² a válvula fica em 50 %; com 1,0 kgf/cm², em 100 %.

## Posicionador eletropneumático

Para que serve: garantir que a haste fique na posição pedida pelo sinal, mesmo com atrito e variação de pressão. Ele compara o sinal 4–20 mA com a posição real, que chega pela **alavanca**, e manda mais ou menos ar para o atuador. 4 mA = 0 %, 12 mA = 50 %, 20 mA = 100 %.

- **Motor de torque**: transforma a corrente em força sobre a palheta.
- **Bico e palheta**: geram a contrapressão que comanda o relé piloto.
- **Relé piloto**: manda ar do suprimento (SUP) para o atuador (OUT1) ou descarrega.
- **Chave A/M**: em A o posicionador trabalha; em **M** o suprimento vai direto ao atuador e a válvula abre toda, ignorando o sinal.
- **Orifício**: reduz a vazão de ar quando o atuador é pequeno e acaba com a oscilação (válvula "caçando").

## Filtro regulador

Para que serve: limpar o ar da rede (7 kgf/cm²) e baixar para a pressão do posicionador. O manual pede de **1,4 a 7,0 kgf/cm²**, sempre acima do fim da faixa da mola. Com pouca pressão a válvula não chega a 100 %.

## Calibrar zero e span

Para que serve: fazer 4 mA ser válvula fechada e 20 mA ser curso total.

1. Abra o ar e confira 1,4 kgf/cm². Abra a tampa do posicionador.
2. Com 4 mA, gire o **zero** até a válvula fechar, no limite de começar a abrir.
3. Com 20 mA, solte a **trava** e ajuste o **span** até 100 % (19 mm).
4. Volte a 4 mA e confira: um ajuste mexe no outro. Repita até os dois baterem.
5. Aperte a trava e feche a tampa.

Para treinar, use o botão **Descalibrar (treino)**, na aba Posicionador.

## Curva de 5 pontos, erro e histerese

Para que serve: provar que a válvula está calibrada. Anota-se a posição em 4, 8, 12, 16 e 20 mA subindo e depois descendo. **Histerese** é a diferença entre a subida e a descida no mesmo ponto. A tabela é aprovada com erro e histerese de até ±1 %.

## Característica do obturador e Cv

Para que serve: dizer como a vazão muda com a abertura. **Igual porcentagem** (50:1): pouca vazão no começo e muita no fim. **Linear**: vazão proporcional à abertura. **Abertura rápida**: muita vazão logo no começo. A conta é Q = Kv · √ΔP, com Kv = 0,865 · Cv. No simulador o Cv é 6,0, um valor de exemplo.

## Bypass e válvulas de bloqueio

Para que serve: tirar a válvula de controle de serviço sem parar o processo. Fecham-se HV-101 e HV-102 e regula-se a vazão por HV-103. No simulador essas válvulas manuais são cenário e não operam.

## Válvula não abre, não responde ou oscila: roteiro de diagnóstico

Pergunte nesta ordem: tem ar em SUP? Tem corrente nos bornes? OUT1 responde ao sinal? A haste acompanha OUT1?

- Não chega a 100 %: suprimento baixo (regulador em 1,4) ou diafragma furado (consumo de ar alto).
- 0 mA e válvula fechada: fio solto.
- Tem corrente e não responde: polaridade invertida ou bico entupido.
- Abre toda com qualquer sinal: alavanca de realimentação solta. Toda aberta e ignorando o sinal: chave A/M em M.
- Haste aos trancos: gaxeta apertada demais. Oscila sem parar: falta o orifício.
- Ar escapando e válvula fechada: mangueira OUT1 solta.

## Registradores Modbus da válvula de controle: como ela conversa com o CLP

O simulador é o **cliente** e o CLP é o **servidor**, na porta 502. O simulador não ocupa IP: digite o IP do CLP na aba CLP.

- Holding registers 0 a 10 (o simulador escreve): ZT_101 posição, FT_101 vazão, PT_101 e PT_102 pressões, PT_ATU, PT_SUP, II_101 corrente, ZSC_101 fechada, ZSO_101 aberta, BOMBA_LIGADA e CHAVE_REMOTO.
- Input registers 0 e 1 (o simulador lê): FY_101, a saída para a válvula (0 a 10000 = 0 a 100,00 % = 4 a 20 mA), e CMD_BOMBA.

A chave precisa estar em **Remoto** para o CLP mandar. No CODESYS, use um Modbus TCP Slave Device com 11 holding registers e 2 input registers, importe a `GVL_SIM.st` e parta do `PRG_EXEMPLO.st` (PI de vazão). Criar todos os endereços é opcional. Sem CLP à mão, use **Ajuste rápido: demonstração**, na aba CLP.

## Realidade virtual no celular

**Para que serve:** andar pela fábrica com o celular num óculos tipo VR Box e ficar na frente da **válvula gigante em corte**, vendo o obturador, a mola e a água passando pela sede.
**Como ligar:** clique em "Realidade virtual" no topo da tela, escolha o comando (olhar ou controle Bluetooth) e aponte a câmera do celular para o QR Code. O celular precisa estar no mesmo Wi-Fi do PC. O endereço é https na porta 8440; o aviso de "conexão não é particular" é esperado.
**O que o óculos faz:** só observa. A válvula e a bomba são comandadas na tela do PC. O botão "Ver o que o óculos vê" mostra a imagem para a turma.
