<!-- simuladores: smar-4a20 -->
# Para que serve cada instrumento da Instrumentação 4–20 mA Smar

Explicação didática dos instrumentos do skid de aquecimento TQ-101 (Smar LD301, TT301 e FY301): para que serve cada um, como parametrizar pela chave magnética e como o sinal chega ao CLP. Os valores são os do guia do simulador.

## O que é a malha 4–20 mA e por que começa em 4

Para que serve: levar uma medida (ou um comando) por um par de fios, como corrente. 4 mA é 0 % e 20 mA é 100 %. O zero "vivo" em 4 mA permite separar medição de defeito: 0 mA é fio rompido. O transmissor é a 2 fios: a mesma malha o alimenta (fonte de 24 Vcc) e carrega o sinal; ele precisa de pelo menos 12 V nos bornes. No cartão do CLP uma carga de 250 Ω transforma 4 a 20 mA em 1 a 5 V.

Conta de escala: valor = LRV + (mA − 4) ÷ 16 × (URV − LRV). Exemplo: 12 mA numa faixa de 0 a 2500 mmH2O são 1250 mmH2O (50 %).

## NAMUR NE43: correntes de falha e de saturação

Para que serve: padronizar o que o CLP deve entender fora da faixa. 0 mA = malha aberta; **3,6 mA** = alarme de falha baixa; **3,8 mA** = saturação inferior; 4,0 a 20,0 mA = medição; **20,5 mA** = saturação superior; **21,0 mA** = alarme de falha alta. No programa do CLP: abaixo de 3,6 ou acima de 21 mA, trate como falha do instrumento, não como medida.

## LIT-101 – LD301 flangeado (nível do tanque)

Para que serve: medir o nível pela pressão hidrostática no fundo do tanque (p = ρ·g·h): cada milímetro de água pesa 1 mmH2O. Parametrização da missão: faixa **0 a 2500 mmH2O** (de fábrica o URV vem no limite do sensor, 5099). Sinal 4–20 mA para o CLP.

## FIT-102 – LD301 diferencial (vazão por placa de orifício)

Para que serve: medir a vazão de água pela pressão diferencial na placa de orifício. Como o ΔP cresce com o quadrado da vazão, o transmissor precisa da função **SQR** (raiz quadrada): sem ela a vazão indicada fica errada. Parametrização da missão: faixa 0 a 2500 mmH2O e `FUNCT` = `SQR`. Tem manifold de 3 vias (bloqueios e equalização).

## TIT-103 – TT301 com Pt100 (temperatura)

Para que serve: medir a temperatura da água com um Pt100 e transmitir em 4–20 mA. Parametrização da missão: faixa **0 a 100 °C** e sensor a **3 fios** (`SENS`): a 2 fios a resistência do cabo soma cerca de 3 °C. `BURN` escolhe para onde a corrente vai se o sensor abrir: HIGH (21 mA) ou LOW (3,6 mA).

## FY-104 e FY-105 – FY301 (posicionadores das válvulas)

Para que serve: receber o 4–20 mA do CLP e colocar a haste da válvula na posição pedida, usando ar de instrumento. FY-104 posiciona a válvula de água LV-104 e FY-105 a válvula de vapor TV-105. É preciso executar o **SETUP** (auto setup): sem ele a válvula não fecha nem abre 100 %. O FY301 precisa de **3,8 mA** para funcionar; abaixo disso ele desliga e a mola leva a válvula à posição de falha. Itens do menu: `SP %`, `MODE`, `CHAR` (Lin, EP50, HY), `AIR_T`, `SETUP`, `TR`, `TIME`, `KP`.

## ZT-104 e ZT-105 – retorno de posição

Para que serve: informar ao CLP, em 4–20 mA, a posição real da haste de cada válvula. Comparando com o comando dá para ver haste emperrada: o retorno não acompanha.

## Chave magnética, orifícios Z e S (ajuste local)

Para que serve: parametrizar o instrumento sem abrir a carcaça nem usar configurador. Os orifícios ficam **sob a plaqueta de identificação**, no topo.

1. Clique na plaqueta: ela gira e descobre **Z** e **S**.
2. Chave em **Z**: entra no menu e as opções passam sozinhas (uma a cada 1,4 s). Retire a chave para parar na opção.
3. Chave em **S**: atua na opção (entra no ramo, grava). Nos valores, mantida em S, incrementa cada vez mais rápido.
4. Vá com Z até `SAVE` e atue com S. Sem chave por 90 s, volta à monitoração.

Com o jumper em ajuste local **simples** (de fábrica) não há menu: Z por 2 s faz o zero e S por 2 s faz o span, com referência. O menu só aparece com o jumper em **completo**. Com **proteção de escrita**, nada é alterado.

## Menu do LD301: RANGE, LRV, URV, DAMP, FUNCT e ZTRIM

Para que serve: `LRV` e `URV` são os valores de 4 mA e de 20 mA (a faixa calibrada); `ZERO` e `SPAN` fazem o mesmo com a pressão aplicada como referência; `UNIT` é a unidade; `DAMP` é o amortecimento (0 a 128 s), que alisa o sinal e atrasa a resposta; `FUNCT` escolhe `LINEAR` ou raiz (`SQR`, `SQR3`, `SQR5`); `ZTRIM` corrige a deriva de zero com o processo em zero; `SIMUL` fixa a saída em 4, 8, 12, 16 ou 20 mA para testar a malha e a escala no CLP.

## Multímetro nos bornes do instrumento

Para que serve: diagnosticar a malha. mA nos bornes **TEST** mostra a corrente sem abrir o circuito; V nos bornes **+ −** mostra 24 V menos a queda na carga (o transmissor precisa de 12 V); V na **carga de 250 Ω** mostra 1 a 5 V. Sintomas: fio rompido = 0 mA e 0 V; polaridade invertida = 0 mA e −24 V; fonte fraca (14 V) = a corrente não passa de 8 mA.

## Como o sinal chega ao CLP (Modbus TCP)

A linha 301 não tem Ethernet. O simulador faz o papel do cartão analógico remoto: transforma cada corrente num registro de 16 bits e entrega ao CLP por Modbus TCP. O simulador é **cliente** e o CLP é **servidor** (porta 502, Unit ID 1).

- Coils 0 a 4 (o simulador escreve): BT_LIGA, BT_DESLIGA, EMERGENCIA, LSHH_101, LSLL_101.
- Holding registers 0 a 4 (o simulador escreve): LIT-101, FIT-102, TIT-103, ZT-104, ZT-105.
- Discrete inputs 10 a 14 (o simulador lê): BOMBA_B101, AGITADOR_M101, LAMP_OPERACAO, LAMP_ALARME, SIRENE.
- Input registers 0 e 1 (o simulador lê): FY-104 e FY-105.

Formato do registro (aba Rede): µA (4000 a 20000, padrão) ou contagem 0…27648, 0…30000, 0…32767, 0…4095. Criar todos os endereços no CLP é opcional: o que faltar fica em 0, com aviso no registro de eventos. Sem CLP à mão, use o botão **CLP de teste interno** da aba Rede.

## Painel local PL-101 (no 3D)

**Para que serve:** é a porta de comando do skid. Tem os botões LIGA e DESLIGA, o cogumelo de EMERGÊNCIA, os sinaleiros, a IHM e as tomadas de medição.
**Como usar:** clique na vista Painel (tecla 8) e aperte os comandos no próprio 3D. LIGA e DESLIGA são de impulso (valem enquanto o clique está seguro). O cogumelo trava com um clique e solta com outro. Os mesmos comandos estão na aba Operação.

## Realidade virtual no celular

**Para que serve:** ver o skid por dentro do galpão, com o celular num óculos tipo VR Box, e treinar o ajuste local dos instrumentos Smar sem sair do lugar.
**Como ligar:** clique em "Realidade virtual" na tela do simulador, escolha o comando (pelo olhar ou pelo teclado ou mouse deste PC) e aponte a câmera do celular para o QR Code. O celular precisa estar no mesmo Wi-Fi do PC. O endereço é https na porta 8470; o aviso de "conexão não é particular" é esperado.
**Como mexer:** olhar para os pés abre o menu. Perto de um instrumento aparecem o visor ampliado e os botões "Girar plaqueta", "Chave em Z" e "Chave em S"; ficar olhando 1 segundo aciona. No painel local, olhe para LIGA, DESLIGA ou EMERGÊNCIA. A caixa "O que o óculos pode fazer", na janela do QR Code, desliga a interação: aí o óculos só observa.
