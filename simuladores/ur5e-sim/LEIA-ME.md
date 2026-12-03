# Robô colaborativo UR5e — Universal Robots e-Series (PolyScope 5)

> **No HUB de Simuladores** este simulador aparece como **Robô colaborativo UR5e** (versão 1.2.2.1 = a 1.2.2 com os ajustes do HUB), no IP 192.168.100.26,
> tela na porta 3010 e Modbus TCP na 502. O guia de uso é o `GUIA.md` (botão *Guia* do cartão). Ajustes do HUB, marcados com `[HUB]` no código:
> `server.js` lê `SIM_IP` e `SIM_MODBUS`, a tela escuta em todas as placas e os dados do usuário foram de `dados/` para `data/`;
> `public/index.html` ganhou o trecho do "Restaurar original" e o nome no topo e na aba; entraram `simulador.json`, `GUIA.md`, `guia/`, `icone.svg`,
> `INICIAR_SIMULADOR.bat`, `INSTALAR.bat` e `scripts/` (o `iniciar.bat` saiu).

Simulador didático do cobot **UR5e** com Teach Pendant no estilo PolyScope 5, célula 3D e
comunicação industrial **real** (os protocolos funcionam na rede, com CLP de verdade):

- **Modbus TCP — servidor do robô** (porta 502), com o mapa oficial da UR ("ModBus Server Data").
- **Modbus TCP — cliente do robô** (Instalação > Fieldbus > MODBUS), como descrito no manual (seção 12.2).
- **EtherNet/IP — adapter do robô** (classe 1 / I/O implícito), Assemblies 100 e 112 com o leiaute de bytes oficial.

## Modelo 3D

O braço usa as **malhas oficiais do UR5e** publicadas pela Universal Robots no pacote `ur_description`
(licença BSD-3, em `public/modelos/ur5e/LICENSE-ur_description.txt`), posicionadas pela cadeia cinemática oficial —
a mesma do controlador simulado. Se as malhas não carregarem, o simulador volta sozinho ao modelo simplificado.

## Como rodar

```bash
npm install
node server.js            # ou: INSTALAR.bat e depois INICIAR_SIMULADOR.bat (Windows)
```

| Página | Endereço |
|---|---|
| Teach Pendant + célula 3D | http://localhost:3010 |
| CLP virtual (scanner EtherNet/IP + mestre Modbus) | http://localhost:3010/clp.html |
| Arquivo EDS para o CLP | http://localhost:3010/UR5e_sim.eds |

Opções: `--http 3010` · `--modbus 502` · `--ip 192.168.1.50` (escuta só nesse IP, útil no HUB com vários IPs) · `--sem-eip`.
No Linux, a porta 502 exige root: se não der, o simulador usa a 5020 automaticamente (aparece no topo da página).

> EtherNet/IP usa TCP/UDP 44818 e UDP 2222. Rode **um simulador EtherNet/IP por vez** (CFW500, SCA06, CV-X, TBEN-L e este disputam as mesmas portas), ou dê um IP diferente para cada um com `--ip`.

## Dois caminhos de uso

1. **Treinamento real** — o aluno liga o robô (botão vermelho "Desligado" → LIGAR → INICIAR), programa no pendant,
   configura a comunicação e programa o CLP (CODESYS, Studio 5000, TIA Portal com gateway...).
2. **Ajuste rápido (demo)** — botão ⚡ no topo: carrega a solução do processo selecionado, habilita EtherNet/IP e Controle Remoto,
   liga o robô e conecta o **CLP virtual** interno, que dá partida e libera os ciclos sozinho.

## Tela

- **Alça entre o pendant e a vista 3D:** arraste para redimensionar; duplo clique volta ao tamanho automático.
- **Painel da vista 3D:** botão "Ocultar painel" (ou tecla **H**); clique no título de cada caixa para recolher só ela.
- **Freedrive:** com o robô em Normal e sem programa rodando, clique em "✋ Freedrive" (ou segure a tecla **F**), arraste o braço na vista 3D e clique de novo para desligar.
- **CLP virtual em marcha / parado** (topo da tela): o Stop ou a Pausa do pendant desligam a marcha do CLP virtual, para ele não dar partida de novo sozinho. Clique no botão para dar partida outra vez.

## O que é fiel ao robô real

| Item | Fonte |
|---|---|
| Cinemática DH oficial do UR5e (d1 0,1625 · a2 −0,425 · a3 −0,3922 · d4 0,1333 · d5 0,0997 · d6 0,0996) — TCP em zero = (−817,2; −232,9; 62,8) mm | UR |
| Juntas ±360°, 180 °/s, alcance 850 mm, carga 5 kg, controle a 500 Hz | Manual, 2.1 |
| Modos do robô (3 desligado, 5 inativo, 7 executando…) e de segurança (1 normal … 9 falha), modos de junta (239, 255, 253…) | Primary Interface / Modbus |
| Inicialização LIGAR → INICIAR (liberação de freios), parada de emergência (cat. 1), parada protetiva, salvaguarda com redefinição automática, modo reduzido, recuperação | Manual, 10 e 13 |
| MoveJ (60 °/s, 80 °/s²) e MoveL (250 mm/s, 1200 mm/s²), redução automática de velocidade pelos limites de segurança (1500/750 mm/s) | PolyScope |
| Ações de E/S: Iniciar (só em Controle Remoto), Parar, Pausar, Freedrive; saídas "alta executando", "baixa em parada não programada", pulso… | Manual, 8.2.2 |
| Ação ao perder o Scanner EtherNet/IP: Nenhuma / Pausar / Parar | Manual, 12.3 |
| Cliente Modbus: códigos 0x02, 0x01→0x05, 0x04, 0x03→0x06; frequência, escravo 255, modo sequencial, estatísticas, E1–E6 | Manual, 12.2 |
| Correntes das juntas calculadas pelo torque de gravidade (massas e centros de massa do UR5e) e temperaturas com constante térmica | modelo do simulador |

## Servidor Modbus (resumo do mapa)

| Endereço | Conteúdo |
|---|---|
| 0 / 1 | Entradas / saídas (bits 0–7 DI/DO, 8–9 ferramenta) — 1 é R/W |
| 4–11, 16–19 | Analógicas (0–65535) e domínios |
| 20 / 21 / 22 | Tensão da ferramenta / TDI / TDO |
| 30 / 31 | Entradas / saídas configuráveis |
| 128–255 | Registradores de uso geral (R/W) — `read_port_register()` |
| 256–266 | Versão, modo do robô, ligado, protetiva, emergência, teach, power, modo de segurança |
| 270–275 / 320–325 | Ângulos (mrad, 0–6283) / número de voltas (65535 = −1) |
| 280 / 290 / 300 / 310 | Velocidades (mrad/s) / correntes (mA) / temperaturas (°C) / modos das juntas |
| 400–405 / 410–415 / 420–425 | Pose do TCP (0,1 mm e mrad, com sinal) / velocidade / offset do TCP |
| 450 / 451 / 768–770 | Corrente do robô / E/S / ferramenta (modo, temperatura, corrente) |
| Coils | 0–15 entradas, 16–31 saídas, 128–143 configuráveis, 260–265 status, 300–427 input_bit_reg, 500–627 output_bit_reg |

Unit ID ignorado; Siemens: endereço x também em 10000+x … 40000+x.

## EtherNet/IP (para configurar o CLP)

- Vendor **1399** (Universal Robots A/S), tipo **43**, código **1**, revisão **1.1**, nome "Universal Robot".
- **Entrada** (robô → CLP): Assembly **100**, **480 bytes** · **Saída** (CLP → robô): Assembly **112**, **224 bytes** · Configuração: Assembly **1**, 0 bytes.
- Exclusive Owner `20 04 24 01 2C 70 2C 64` · Input Only `… 2C FE 2C 64` · Listen Only `… 2C FF 2C 64`.
- RPI de 2 a 3200 ms. Só I/O implícito (o UR real recusa mensagem explícita no Assembly).
- Saída do CLP: byte 8 = máscara DO, byte 10 = DO; bytes 24–31 = input_bit_reg 0–63; 32–124 = input_int_reg 0–23 (DINT); 128–220 = input_float_reg 0–23 (REAL).
- Entrada do CLP: byte 4 = modo do robô; 16 = bits (ligado, programa rodando); 24 = modo de segurança; 32–35 = DI/CI/DO/CO; 100–120 = juntas (rad); 204–224 = TCP (m, rad); 280–287 = output_bit_reg; 288–380 = output_int_reg; 384–476 = output_float_reg.

**CODESYS:** instale o `UR5e_sim.eds` (Ferramentas > Repositório de dispositivos), adicione Ethernet > EtherNet/IP Scanner > "Universal Robot", coloque o IP do PC do simulador e use a conexão Exclusive Owner.

## Processos industriais (para programar na prática)

No painel da vista 3D, escolha o **Processo industrial**. A célula, os nomes dos sinais e a ferramenta mudam, e cada processo traz
um **roteiro do exercício** (página imprimível em `/roteiro.html`), um placar **Missão** que confere o resultado sozinho e uma **solução de exemplo**.

| Processo | O que se pratica | Sinais principais |
|---|---|---|
| 1 · Pick & Place | Movimentos, garra, sensor e uma saída | DI0 sensor do alimentador · DO3 esteira |
| 2 · Paletização | Laços aninhados, um ponto ensinado e posições calculadas (`pose_add`, pontos variáveis) | DI0 caixa na posição · DI1 pallet presente · DO3 esteira · DO4 trocar pallet |
| 3 · Alimentação de máquina (CNC) | Handshake e intertravamento com porta, morsa e ciclo | DI0–DI6 (porta, morsa, ciclo, alarme) · DO4 porta · DO5 morsa · DO6 iniciar · DO7 reset |
| 4 · Seleção com Sistema de Visão | Disparo, leitura de resultado, Se/Senão, registrador Modbus | DI0–DI3 · DO3 esteira · DO4 trigger · Modbus 128 = classe da peça |
| 5 · Aplicação de cola | MoverL com velocidade constante, sincronismo da válvula | DI0 peça no gabarito · DI1 última OK · DO4 válvula · DO5 peça pronta |

Ao trocar de processo você escolhe: **programar do zero** (o programa `meu_<processo>` é salvo e reaberto) ou **carregar a solução** (`sol_<processo>`).
Erros de programação têm consequência, como no robô real: entrar na máquina com a porta fechada, puxar a peça com a morsa fechada,
encostar o bico na peça ou soltar a peça de alto geram parada protetiva, alarme ou perda de pontos na missão.

Recursos de programação usados nos processos: pontos de posição **variável** (expressão), literal de pose `p[x, y, z, rx, ry, rz]`,
`pose_add`, `pose_trans`, e as variáveis `<nome do ponto>_p` e `<nome do ponto>_q` criadas para cada ponto ensinado.

Para criar um processo novo, copie um arquivo de `src/processos/` (cena 3D, sinais, lógica, missão, roteiro e solução ficam no mesmo arquivo) e registre em `src/processos/index.js`.

Sinais comuns a todos: garra **TDO0** fecha, **TDI0** garra fechada, **TDI1** peça na garra; torre DO0 verde, DO1 amarela, DO2 vermelha;
**input_bit_reg[0]** = iniciar (ação, em Controle Remoto), **input_bit_reg[1]** = libera ciclo; **output_int_reg[0]** = contador; **output_bit_reg[0]** = pulso de ciclo OK.

## Limitações (por enquanto)

Sem interfaces URScript (Primary/Secondary 30001/30002, RTDE 30004, Dashboard 29999) e sem PROFINET; raio de mesclagem (blend) e MoveP não implementados;
o URScript aceito no nó Script é um subconjunto (uma chamada ou atribuição por linha).
