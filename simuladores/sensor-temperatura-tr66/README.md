# Sensor de temperatura PT100 TR66 (Omnigrad S) + Forno de carga H-101

> **No HUB de Simuladores** este simulador aparece como **Sensor de temperatura PT100 TR66** (versão 1.4.0 = a 1.3.1.2 mais a realidade virtual no celular; a 1.3.1.2 era a 1.3.1 com os ajustes do HUB, entre eles os endereços Modbus opcionais),
> com a tela na porta **3410**. O guia de uso é o `GUIA.md` (botão *Guia* do cartão). Ajustes do HUB, marcados com `[HUB]` no código:
> `server.js`: porta padrão 3410 (a 3070 já é de outro simulador), configuração do usuário em `data/config.json` (era `config.json`),
> IP pré-definido do CLP 192.168.100.10 e CLP virtual do Ajuste rápido em 127.0.0.200, porta 502 (reserva: 127.0.0.1:5502);
> `src/clp-virtual.js`: aceita o endereço; `public/app.js`: mostra o endereço real do CLP virtual; `public/index.html`: trecho do
> "Restaurar original" e nome na aba. Entraram `simulador.json`, `GUIA.md`, `guia/`, `icone.svg`, `docs/` (GVL e programas ST para o CODESYS),
> `INSTALAR.bat`, `INICIAR_SIMULADOR.bat` e `scripts/` (o `iniciar.bat` saiu).

Simulador do termômetro **Omnigrad S TR66** (Pt100 com poço de barra usinada, flangeado, Ex d),
montado na saída de um forno de pré-aquecimento de petróleo. Troca dados com o CLP por **Modbus TCP**.

Baseado no datasheet TI284T/02/en (TR66) e, para o transmissor de cabeçote, na Informação Técnica
TI078R e nas Instruções Resumidas KA142R do iTEMP HART TMT182 (Endress+Hauser).

Versão 1.1: processo em 3D e transmissor TMT182 com parâmetros configuráveis por comunicador HART.
Versão 1.2: osciloscópio do laço com os quadros HART de cada comando.
Versão 1.3: instrumento em 3D (corte e vista explodida) e painéis laterais que podem ser ocultados.

## Como rodar

1. Instale o Node.js 18 ou mais novo. Não precisa de `npm install`: não há dependências.
2. Na pasta do simulador: `node server.js` (no Windows, `INSTALAR.bat` uma vez e depois `INICIAR_SIMULADOR.bat`).
3. Abra `http://localhost:3410`.

**Realidade virtual no celular (versão 1.4.0):** o botão *Realidade virtual* da tela abre um QR Code. O celular entra por HTTPS na porta **8410** (porta da tela + 5000; `SIM_VR_PORT` muda, `SIM_SEM_VR=1` desliga). O certificado é gerado no primeiro uso e fica em `data/vr-certificado.json`. Arquivos: `src/vr-servidor.js`, `src/certificado.js`, `public/vr.html`, `public/vr.js`, `public/vr.css`, `public/tela-vr.js`, `public/vr-pc.js`. Comandos do óculos: `POST /api/vr/comando` (lista fechada no `server.js`). Testes: `node tools/teste-rede.js` e `python tools/teste-vr.py <pasta>` (este precisa do Playwright).

Outra porta: `node server.js --http 3340`. Conferir o modelo: `node tools/teste.js`.

## Três jeitos de usar

| Modo | O que faz |
|---|---|
| **Manual** | Bomba, queimador e válvula pelos botões da tela. Sem CLP. |
| **CLP real** | Treinamento. O simulador conecta no seu CLP (CODESYS, MasterTool…). Você programa a escala, a sequência e o PID. |
| **Ajuste rápido** | Demonstração. Sobe um CLP virtual em `127.0.0.200:502` (reserva: `127.0.0.1:5502`), conecta nele por Modbus TCP e parte o forno sozinho. |

## Processo em 3D

O cartão do processo abre em 3D (three.js embutido na pasta `public/vendor`, funciona sem internet).

- Arraste para girar, role para aproximar, botão direito para deslocar.
- Botões **Geral, Forno, TR66, Bomba, Válvulas** levam a câmera até cada equipamento.
- **Corte** abre o costado do forno (serpentina e chama) e a tubulação no TT-101 (poço dentro do óleo).
- **Rótulos** liga e desliga os valores vivos. **Sinótico 2D** volta ao desenho da versão 1.0.
- O TR66 em 3D usa as mesmas medidas do desenho 2D: trocar pescoço, poço, flange ou imersão refaz o modelo.

Sem WebGL (acesso remoto, driver antigo) a tela cai sozinha para o sinótico 2D.

## Transmissor TMT182 e comunicador HART

O TR66 não tem ajustes; quem tem é o transmissor do cabeçote. Na aba **HART** há um comunicador de mão:
ligue no laço, navegue com as setas e ENTER (ou clique nas linhas) e envie as alterações.

| Parâmetro | Opções / limites | Efeito na simulação |
|---|---|---|
| Tipo de sensor | Pt100, Pt500, Pt1000, Pt100 JIS, Ni100/500/1000, resistência | Tipo errado para o inserto Pt100 gera leitura absurda. Trocar o tipo ajusta a faixa aos limites do novo sensor |
| Conexão | 2, 3 ou 4 fios | 4 fios com inserto de 3 = ruptura. 3 fios sofre com borne ruim. 2 fios soma a resistência dos fios |
| Unidade | °C ou °F | Converte faixa, offset e o PV digital |
| Início / fim da faixa | limites do sensor, faixa mínima 10 K | Define 4 e 20 mA |
| Compensação 2 fios | 0 a 30 Ω | Desconta a resistência dos fios |
| Modo de falha | ≤ 3,6 mA ou ≥ 21,0 mA | Corrente em ruptura ou curto do sensor |
| Saída | 4…20 ou 20…4 mA | Inverte a saída |
| Filtro | 0 a 100 s | Amortece o PV |
| Offset | −9,9 a +9,9 K | Soma ao PV |
| TAG / descritor | 8 / 16 caracteres | Aparece na plaqueta, no indicador de campo e no comunicador |
| Teste de malha | 3,58 a 21,7 mA | Fixa a corrente para conferir a escala do CLP |
| Código de liberação | 281 libera; outro valor bloqueia | Bloqueado, o transmissor recusa escritas |
| Reset de fábrica | código 182 | Volta a Pt100, 3 fios, 0…100 °C |
| Endereço HART | 0 a 15 | De 1 a 15 (multidrop) a saída fica fixa em 4 mA |

Também simulados: atraso de partida de 4 s com 3,8 mA, saturação em 3,8 e 20,5 mA, tensão mínima de
11,5 V nos bornes, carga máxima (fonte − 11,5 V) / 0,022 A, exigência de 250 Ω para o HART responder,
tempo de resposta de 1,5 s, exatidão de 0,2 K ou 0,08 % e derivas com a temperatura do cabeçote.
A fonte e a carga do laço são ajustadas na aba **TR66**.

O CLP virtual tem a sua própria escala da entrada analógica (aba Comando). Mudar a faixa no transmissor
sem mudar no CLP faz o CLP ler errado, como na planta.

## Instrumento em 3D e painéis laterais

- No cartão do instrumento, **3D** troca o desenho por um modelo que gira. **Corte** remove a metade da frente e mostra
  o furo do poço, o inserto e o Pt100 na ponta; **Explodir** separa tampa, transmissor, inserto, cabeçote, pescoço e poço.
- Os botões **Instrumento** e **Painéis** do topo (ou **Ocultar** em cada painel) escondem as colunas laterais e o
  processo ocupa a largura toda. A escolha fica guardada no navegador.
- As formas internas do cabeçote, a placa do inserto e o transmissor seguem as cotas do datasheet (Ø 42, Ø 33, Ø 6);
  o aspecto do transmissor é genérico.

## Osciloscópio do laço (sinal HART)

Com o comunicador ligado no laço, o cartão **Osciloscópio do laço** mostra cada transação:

- em cima, a pergunta do comunicador, a pausa e a resposta do transmissor, somadas à corrente contínua (±0,5 mA);
- os bytes do quadro coloridos por campo: preâmbulo, delimitador, endereço, comando, nº de bytes, status, dados e checksum;
- embaixo, o byte escolhido ampliado bit a bit: 1 = 1200 Hz, 0 = 2200 Hz, início, 8 dados, paridade ímpar e fim;
- a tradução dos dados (ponto flutuante, unidade, código de resposta, estado do dispositivo).

Ao ligar, o comunicador envia os comandos 0, 13 e 15 e depois lê a corrente e a PV (comando 3) uma vez por segundo.
Com menos de 250 Ω no laço a pergunta sai e não volta resposta.

Os comandos 0, 3, 6, 13, 15, 18, 34, 35, 40 e 44 usam a numeração e o formato do padrão HART (revisão 5).
Os comandos 130 a 138 (tipo de sensor, conexão, offset, modo de falha etc.) são específicos do fabricante:
a numeração e o código do tipo de dispositivo são ilustrativos.

## Roteiro sugerido para o aluno

1. **Conhecer o instrumento.** Ler as cotas no desenho, trocar pescoço e imersão e ver o código de pedido, a regra `U > D/2 + h` e a temperatura do cabeçote.
2. **Entender o processo no modo Manual.** Ligar bomba e queimador, abrir a válvula e observar no gráfico o atraso entre a temperatura real e a medida.
3. **Integrar com o CLP (modo CLP real).** Configurar o CLP como servidor Modbus TCP, mapear os registradores, converter µA em °C, detectar falha do transmissor, fazer a sequência de partida e o PID.
4. **Comissionar pelo HART.** Ligar o comunicador, conferir TAG e faixa, fazer o teste de malha em 4, 12 e 20 mA e comparar com o valor lido no CLP.
5. **Diagnosticar falhas.** O instrutor liga uma falha na aba Falhas; o aluno descobre pela corrente, pelo status HART e pelo comportamento do processo.
6. **Ver o protocolo.** Acompanhar no osciloscópio os bytes de cada comando e decodificar um valor em ponto flutuante.

## Modbus TCP

O simulador é o **cliente** (mestre). O CLP é o **servidor** (escravo). Unit ID, porta e endereços-base são ajustados na aba *Modbus*.

### Simulador → CLP (escreve com FC 16, holding registers)

| End. | Variável | Unidade | Observação |
|---|---|---|---|
| 0 | `TT101_uA` | µA | 4000 = 4 mA … 20000 = 20 mA. Falha: 3600 ou 21600. Laço aberto: 0 |
| 1 | `TT101_PV` | PV ×10 | PV digital, na unidade configurada no transmissor. INT com sinal. −32768 = falha |
| 2 | `FT101` | m³/h ×10 | vazão de carga |
| 3 | `ZT101` | % ×10 | posição real da válvula de gás |
| 4 | `STATUS` | bits | ver abaixo |
| 5 | `TT100` | °C ×10 | temperatura de entrada |
| 6 | `BMS_ESTADO` | — | 0 parado · 1 purga · 2 ignição · 3 chama · 4 trip |
| 7 | `TRIP_CAUSA` | — | 0 nenhuma · 1 FSL · 2 TSHH · 3 chama · 4 gás |
| 8 | `TT101_CABECOTE` | °C ×10 | temperatura no cabeçote (limite 850) |
| 9 | `BATIMENTO` | — | muda a cada ciclo |

`STATUS`: bit 0 bomba ligada · 1 chama · 2 trip · 3 falha do TT-101 · 4 FSL · 5 TSHH · 6 pronto para partir · 7 XV-101 aberta.

### CLP → simulador (lê com FC 04 input registers, ou FC 03)

| End. | Variável | Unidade | Observação |
|---|---|---|---|
| 0 | `COMANDO` | bits | bit 0 liga P-101 · 1 liga queimador · 2 reset do trip (borda de subida) · 3 sirene |
| 1 | `TV101_SP` | % ×10 | abertura pedida para a válvula de gás (0…1000) |
| 2 | `TIC101_SP` | °C ×10 | setpoint, só para aparecer no gráfico |
| 3 | reserva | — | |

Os endereços da tela são de protocolo e começam em 0: o holding 0 é o 40001 dos catálogos e o input 0 é o
30001. Em softwares que contam a partir de 1, some 1. A aba Modbus mostra as três notações lado a lado.

No CODESYS (*Modbus TCP Slave Device*) os holding registers aparecem como entradas (`%IW`) e os input
registers como saídas (`%QW`); o número exato é o da aba de mapeamento de E/S do dispositivo. Em CLPs com
uma área só de registradores, use FC 03 e uma base de leitura diferente da de escrita (por exemplo 100).

Sem comunicação por 3 ciclos, o simulador zera todos os comandos (falha segura).

### Escala no CLP

```
T (°C) = LRV + (uA − 4000) / 16000 × (URV − LRV)        como vem no pedido: LRV = 0, URV = 400
falha do transmissor: uA < 3800 ou uA > 20500
```

## O que saiu do datasheet

- Pt100 IEC 60751, α = 0,003851; classes AA, A e B com as faixas de validade TF/WW.
- Tempo de resposta do poço: t50 34 s / t90 105 s (ponta 14 mm) e 37 s / 115 s (ponta 18 mm).
- Dimensões N, T, U, A, D1, Df, Q1, Q2 e `IL = U + T + N + 41 mm`; pescoços N 69/109 e NUN 148.
- Cabeçote TA30H (125 × 89,5 mm, tampa RAL 7035, corpo RAL 5012); flanges ASME B16.5 da tabela.
- Aquecimento do cabeçote × pescoço e limite de 85 °C do transmissor.
- Regra de instalação `U > D/2 + h`, comprimento mínimo do inserto, velocidade máxima × imersão.
- Ligação do transmissor: bornes 1/2 (laço), 5/6 vermelhos, 3/4 brancos; 3 ou 4 fios.
- Código de pedido montado pela *Product structure*.

## O que é modelo (não está nos documentos)

- Curvas de aquecimento do cabeçote e de velocidade máxima: lidas dos gráficos, valores aproximados.
- Erro de condução pela haste, efeito da velocidade na resposta e resistência dos fios do inserto: modelos simplificados.
- O comunicador HART é genérico: os parâmetros são os do TMT182, mas a árvore de menus não copia nenhum aparelho.
- Valores de fábrica do "reset 182" (Pt100, 3 fios, 0…100 °C), endereço HART e aviso de malha em manual: prática usual de HART, não constam nos documentos consultados.
- Todo o forno H-101 (potência, inércia, tempos do BMS, ajustes de trip) e a planta 3D são um processo de exemplo.

## Arquivos

```
server.js              servidor HTTP, laço de simulação e ciclo Modbus
src/pt100.js           IEC 60751
src/tr66.js            poço, inserto e cabeçote
src/tmt182.js          transmissor de cabeçote iTEMP TMT182 (parâmetros HART, laço)
src/processo.js        forno H-101 e BMS
src/modbus.js          cliente e servidor Modbus TCP (sem dependências)
src/mapa-modbus.js     mapa de registradores
src/clp-virtual.js     CLP de demonstração (escala, sequência, PI com rampa)
public/                tela (desenho em escala, sinótico, tendência)
public/processo3d.js   planta em 3D
public/hart.js         comunicador HART
public/osciloscopio.js sinal HART no laço, byte a byte
src/hart-quadros.js    monta os quadros HART de cada comando
public/vendor/         three.js (licença MIT)
tools/teste.js         confere o modelo contra os números do datasheet
```
