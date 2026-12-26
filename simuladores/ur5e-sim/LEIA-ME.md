# Robô colaborativo UR5e — Universal Robots e-Series (PolyScope 5)

> **No HUB de Simuladores** este simulador aparece como **Robô colaborativo UR5e** (versão 1.5.1.1 = a 1.5.1 com os ajustes do HUB), no IP 192.168.100.26,
> tela na porta 3010 e Modbus TCP do robô na 502. O **Modbus da célula** ganha um IP só dele, **192.168.100.27, também na porta 502**
> (sem a rede virtual criada, fica na 503 do IP do robô). O guia de uso é o `GUIA.md` (botão *Guia* do cartão). Ajustes do HUB, marcados com `[HUB]` no código:
> `server.js` lê `SIM_IP`, `SIM_MODBUS` e `SIM_IP_CELULA`, a tela escuta em todas as placas e os dados do usuário foram de `dados/` para `data/`;
> `src/eip.js`: o CLP virtual sai pelo IP do robô (`localAddress`), senão o Ajuste rápido não recebe o I/O cíclico quando o robô tem IP próprio;
> `public/index.html` ganhou o trecho do "Restaurar original" e o nome no topo e na aba; `public/js/app.js`, `public/celula.html` e `public/roteiro.html`
> mostram o endereço real da célula (IP e porta); entraram `simulador.json`, `GUIA.md`, `guia/`, `icone.svg`,
> `INICIAR_SIMULADOR.bat`, `INSTALAR.bat` e `scripts/` (o `iniciar.bat` saiu).
> Realidade virtual (1.5.0): o celular entra pela porta **8010** (HTTPS); o certificado fica em `data/vr-certificado.json`; o HUB libera a 8010 no
> firewall em *Configurar a rede*; o `GUIA.md` ganhou a seção 12; as telas saem sem os ganchos de teste `window.__cena3d` e `window.__vr`
> (os `tools/fotos-vr.js` e `tools/testar-vr-navegador.js` dependem deles e não rodam nesta cópia).

Simulador didático do cobot **UR5e** com Teach Pendant no estilo PolyScope 5, célula 3D e
comunicação industrial **real** (os protocolos funcionam na rede, com CLP de verdade):

- **Modbus TCP — servidor do robô** (porta 502), com o mapa oficial da UR ("ModBus Server Data").
- **Modbus TCP — cliente do robô** (Instalação > Fieldbus > MODBUS), como descrito no manual (seção 12.2).
- **EtherNet/IP — adapter do robô** (classe 1 / I/O implícito), Assemblies 100 e 112 com o leiaute de bytes oficial.

## Vista 3D (versão 1.3.0)

- **Robô:** malhas oficiais do UR5e publicadas pela Universal Robots no pacote `ur_description` (licença BSD-3, em
  `public/modelos/ur5e/LICENSE-ur_description.txt`), posicionadas pela mesma cinemática do controlador simulado, com as
  superfícies alisadas, parafusos da base, garra elétrica detalhada e dispensador de cola.
- **Triedro colorido na ponta da ferramenta = TCP** (Ponto Central da Ferramenta): é o ponto que o robô posiciona e o que
  aparece em X/Y/Z na aba Mover. X vermelho, Y verde, Z azul. Pode ser escondido no painel da vista 3D.
- **Célula aberta, sem gradil:** é um robô colaborativo. A proteção é um **scanner de segurança a laser** na frente da
  mesa (entrada de salvaguarda): quando alguém entra no campo, o robô para e o campo fica vermelho no piso.
- **Mesa:** perfil de alumínio com tampo furado M6, Control Box, Teach Pendant, unidade de ar, ilha de válvulas, módulo de
  E/S remoto, botão de emergência e rearme.
- **Painel elétrico QCC-01:** coluna de 2,0 m com a IHM do operador na porta, na altura dos olhos, mostrando o estado real
  da célula e a missão do exercício.
- **Dois ambientes, escolhidos pelo processo:**
  - *Laboratório de escola técnica* (processo 1): sala limpa, quadro branco, TV com o placar do exercício e a bancada do
    CLP ligada ao robô por cabo de rede.
  - *Galpão de fábrica* (processos 2 a 5): cada processo é uma **mini linha**, com a máquina anterior, as esteiras e a
    máquina seguinte, quadro de produção (andon) com os números reais, eletrocalha e sinalização.
- **Qualidade alta (sombras de contato):** ligada por padrão; desliga sozinha se a placa de vídeo não der conta.

Arquivos: `public/js/cena3d.js` (laço e câmeras) e `public/js/3d/` (`robo3d`, `ambiente`, `galpao`, `laboratorio`,
`equip`, `linha`, `materiais`, `base`). Nada depende da internet: o three.js vai junto em `public/vendor`.

## Novidades da 1.5.1

- Tudo o que fica por cima da vista 3D pode ser ocultado e reexibido. O botão **👁 Exibir** (sempre visível, no alto à direita) abre a lista: botões do alto (Realidade virtual, espelho do óculos, Rótulos, Painel), o painel lateral inteiro e cada uma das suas caixas, as coordenadas do TCP, a faixa do espelho do óculos, os rótulos dos pontos e os nomes dos equipamentos. Tem **Mostrar tudo** e **Ocultar tudo**.
- Cada caixa do painel e as coordenadas do TCP têm um **×** para ocultar na hora. A escolha fica lembrada neste navegador.
- Teclas: **O** oculta/mostra tudo · **H** painel · **R** rótulos.

## Realidade virtual no celular (versão 1.5.0)

Na vista 3D há o botão **Realidade virtual**. Ele abre uma janela com um **QR Code**: o aluno aponta o celular (no mesmo Wi-Fi),
aceita o aviso de segurança, toca em **Entrar com o óculos** e encaixa o celular num óculos tipo VR Box. Ele passa a estar dentro
da célula, vendo o mesmo robô da tela, ao vivo.

- **O celular só observa.** Nada do que se faz de óculos comanda o robô, o programa ou a célula.
- **Sem controle:** olhar para os pés abre um menu; ficar olhando um botão por 1 segundo escolhe (Próximo ponto, Painel, Andar,
  Recentrar, Etiquetas, Alcance). Também dá para comandar pelo teclado e mouse do PC (escolhe-se na janela do QR Code).
- **7 pontos de observação por processo** (visão geral, painel do operador, ao lado do robô, entrada e saída da linha, do alto e
  carona na garra).
- **Alcance:** mostra no ar a esfera de 850 mm que o UR5e alcança.
- **Espelho do óculos:** o botão **Ver o que o óculos vê** mostra na tela do PC (no projetor) o que o colega está vendo.
- O celular entra por **HTTPS na porta 8010** (porta da tela + 5000), porque o giroscópio só funciona em página segura. O aviso
  "a conexão não é particular" é esperado e aparece uma vez por celular.

Passo a passo, com figuras e a tabela de problemas comuns: **http://localhost:3010/guia-vr.html**.
No Windows, se o celular não abrir o endereço, rode `liberar-firewall-vr.bat` como administrador (libera a porta 8010).

## Novidades da 1.4.2

- Cabos e mangueiras da mesa com montagem realista: apoiados no tampo, presos com abraçadeiras e entrando em passa-cabos (nada termina solto nem flutua).

## Novidades da 1.4.1

- Centro de usinagem (processo 3) com abertura de porta mais alta: o braço não atravessa mais a moldura; e agora existe **colisão com a moldura e o teto** (parada protetiva se o aluno entrar com o punho alto demais).
- Botão **🏷 Ocultar rótulos** na vista 3D (tecla **R**) para esconder e mostrar os nomes dos pontos e dos equipamentos.

## Como rodar

```bash
npm install
node server.js            # ou: iniciar.bat (Windows)
```

| Página | Endereço |
|---|---|
| Teach Pendant + célula 3D | http://localhost:3010 |
| CLP virtual (scanner EtherNet/IP + mestre Modbus) | http://localhost:3010/clp.html |
| Diagnóstico EtherNet/IP (conexões, RPI medido, dados byte a byte) | http://localhost:3010/eip.html |
| Guia EtherNet/IP passo a passo (CODESYS, Studio 5000, erros comuns) | http://localhost:3010/guia-eip.html |
| Mapa Modbus da célula (endereços editáveis, valores ao vivo) | http://localhost:3010/celula.html |
| Guia da realidade virtual (óculos, QR Code, menu do olhar, espelho) | http://localhost:3010/guia-vr.html |
| Página que o celular abre (só pelo QR Code, por HTTPS) | https://IP-do-PC:8010/vr.html |
| Arquivos EDS para o CLP | http://localhost:3010/eip/UR5e_sim_nomes.eds · http://localhost:3010/UR5e_sim.eds |

Opções: `--http 3010` · `--vr 8010` (porta HTTPS da realidade virtual; padrão: a da tela + 5000) · `--sem-vr` (desliga a realidade virtual) · `--modbus 502` · `--modbus-celula 503` · `--ip-celula 192.168.1.51` (IP próprio para a célula) · `--ip 192.168.1.50` (escuta só nesse IP, útil no HUB com vários IPs) · `--sem-eip`.
No Linux, a porta 502 exige root: se não der, o simulador usa a 5020 automaticamente (aparece no topo da página).

> EtherNet/IP usa TCP/UDP 44818 e UDP 2222. Rode **um simulador EtherNet/IP por vez** (CFW500, SCA06, CV-X, TBEN-L e este disputam as mesmas portas), ou dê um IP diferente para cada um com `--ip`.

## Dois caminhos de uso

1. **Treinamento real** — o aluno liga o robô (botão vermelho "Desligado" → LIGAR → INICIAR), programa no pendant,
   configura a comunicação e programa o CLP (CODESYS, Studio 5000, TIA Portal com gateway...).
2. **Ajuste rápido (demo)** — botão ⚡ no topo: carrega a solução do processo selecionado, habilita EtherNet/IP e Controle Remoto,
   liga o robô e conecta o **CLP virtual** interno, que dá partida e libera os ciclos sozinho.

## Quem comanda a célula: o robô ou o CLP (versão 1.4.0)

No painel **Célula** da vista 3D há a escolha **"Quem comanda a célula"**:

- **Fiação no robô (DI/DO):** como antes. Sensores nas entradas digitais do robô, esteiras e máquina nas saídas digitais.
- **CLP, pelo Modbus da célula:** as esteiras, a máquina, o Sistema de Visão e os sensores passam a ter um **servidor Modbus TCP próprio**,
  separado do robô (porta **503**; sem permissão, 5030). O CLP fala com **dois equipamentos**:
  - **célula** por Modbus: liga/desliga esteira, abre porta, inicia ciclo; lê sensores, "ciclo concluído", classe da peça;
  - **robô** por Modbus (porta 502) **ou** EtherNet/IP: `CLP_Iniciar`, `CLP_Libera_Ciclo`, a cópia de cada sensor em
    `input_bit_reg[8+n]` (coil 308+n), os pedidos do robô em `output_bit_reg[8+n]` (coil 508+n) e números nos registradores 128+.

O mapa da célula já vem pronto para cada processo (coils = comandos, entradas discretas = sensores e estados, registradores de entrada = números)
e cada endereço e nome pode ser trocado na página **/celula.html** (fica salvo por processo; há "Baixar mapa (CSV)" e "Restaurar padrão").
A solução de cada processo se converte sozinha para esse modo (as DO da célula viram bits para o CLP; a esteira sai do programa).
O **Ajuste rápido** nesse modo liga o CLP virtual falando **Modbus com o robô e com a célula** (dois servidores, pela rede).
A válvula de cola (processo 5) continua na saída do robô, porque acompanha o movimento.

## Tela

- **Alça entre o pendant e a vista 3D:** arraste para redimensionar; duplo clique volta ao tamanho automático.
- **Painel da vista 3D:** botão "Ocultar painel" (ou tecla **H**); clique no título de cada caixa para recolher só ela.
  Na caixa **Vista 3D**: câmeras (Geral, Frente, Topo, Garra, Operador, Fábrica), mostrar o TCP, mostrar o ambiente em volta e qualidade alta.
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

**Arquivos prontos** (pasta `public/eip`, gerados por `node tools/gerar-eip.js` a partir de um único mapa de dados, `public/js/eip-campos.js`):

| Arquivo | Para quê |
|---|---|
| `UR5e_sim_nomes.eds` | EDS com cada dado nomeado e tipado (revisão 1.2). No CODESYS cada sinal aparece com o seu nome, sem vetor nem conta de byte. |
| `UR5e_sim.eds` | EDS simples (revisão 1.1): blocos de 480 e 224 bytes. |
| `UR5e_CODESYS.txt` | GVL com os nomes, programa de exemplo em ST (partida e liberação de ciclo) e as estruturas completas. |
| `UR_Entrada.L5X`, `UR_Saida.L5X` | UDTs para o Studio 5000 (usar com `COP`). |

**Diagnóstico** (`/eip.html`, ou o atalho "EtherNet/IP ↗" no topo): conexões abertas, RPI pedido e medido, jitter, pacotes
perdidos, CLP em RUN ou IDLE, tempo até o timeout, e os dois assemblies byte a byte com nome e valor. Cada Forward Open
recusado aparece no monitor com a causa e o que corrigir no CLP.

**O adapter também responde** ao que as ferramentas de rede perguntam: ListIdentity, objeto Identity, TCP/IP Interface
(IP, máscara, nome) e Ethernet Link (MAC). Aceita Forward Open comum e Large Forward Open, com ou sem chave eletrônica,
e reabre a conexão quando o mesmo CLP reinicia.

**Guia** (`/guia-eip.html`): configuração no CODESYS passo a passo, programa do CLP, Studio 5000, erros comuns e exercícios.

## Processos industriais (para programar na prática)

No painel da vista 3D, escolha o **Processo industrial**. A célula, os nomes dos sinais e a ferramenta mudam, e cada processo traz
um **roteiro do exercício** (página imprimível em `/roteiro.html`), um placar **Missão** que confere o resultado sozinho e uma **solução de exemplo**.

| Processo | Cenário | O que se pratica | Sinais principais |
|---|---|---|---|
| 1 · Pick & Place | Laboratório: alimentador por gravidade → esteira → caixa coletora | Movimentos, garra, sensor e uma saída | DI0 sensor do alimentador · DO3 esteira |
| 2 · Paletização | Fim de linha: encaixotadora → esteira → pallet → envolvedora; magazine de pallets | Laços aninhados, um ponto ensinado e posições calculadas (`pose_add`, pontos variáveis) | DI0 caixa na posição · DI1 pallet presente · DO3 esteira · DO4 trocar pallet |
| 3 · Alimentação de máquina (CNC) | Linha de usinagem: serra → esteira → centro de usinagem → esteira → lavadora | Handshake e intertravamento com porta, morsa e ciclo | DI0–DI6 (porta, morsa, ciclo, alarme) · DO4 porta · DO5 morsa · DO6 iniciar · DO7 reset |
| 4 · Seleção com Sistema de Visão | Linha de inspeção: montagem → esteira → Sistema de Visão → Linha A, Linha B (esteiras) e Refugo | Disparo, leitura de resultado, Se/Senão, registrador Modbus | DI0–DI3 · DO3 esteira · DO4 trigger · Modbus 128 = classe da peça |
| 5 · Aplicação de cola | Linha de montagem: injetora → esteira → estação de transferência → gabarito → esteira → estufa de cura | MoverL com velocidade constante, sincronismo da válvula | DI0 peça no gabarito · DI1 última OK · DO4 válvula · DO5 peça pronta |

Ao trocar de processo você escolhe: **programar do zero** (o programa `meu_<processo>` é salvo e reaberto) ou **carregar a solução** (`sol_<processo>`).
Erros de programação têm consequência, como no robô real: entrar na máquina com a porta fechada, puxar a peça com a morsa fechada,
encostar o bico na peça ou soltar a peça de alto geram parada protetiva, alarme ou perda de pontos na missão.

Recursos de programação usados nos processos: pontos de posição **variável** (expressão), literal de pose `p[x, y, z, rx, ry, rz]`,
`pose_add`, `pose_trans`, e as variáveis `<nome do ponto>_p` e `<nome do ponto>_q` criadas para cada ponto ensinado.

Para criar um processo novo, copie um arquivo de `src/processos/` (cena 3D, sinais, lógica, missão, roteiro e solução ficam no mesmo arquivo) e registre em `src/processos/index.js`.
A cena é uma lista de equipamentos prontos (`est`, `maq`, `sensor`, `coletor`, `visao`, `cnc`…), descritos no começo de `src/processos/comum.js`; `ambiente: 'laboratorio'` troca o galpão pelo laboratório.

Sinais comuns a todos: garra **TDO0** fecha, **TDI0** garra fechada, **TDI1** peça na garra; torre DO0 verde, DO1 amarela, DO2 vermelha;
**input_bit_reg[0]** = iniciar (ação, em Controle Remoto), **input_bit_reg[1]** = libera ciclo; **output_int_reg[0]** = contador; **output_bit_reg[0]** = pulso de ciclo OK.

## Testes (rodam sem tela)

```bash
node tools/testar-solucoes.js      # roda a solução dos 5 processos em tempo acelerado e mostra a missão
node tools/testar-eip.js           # 32 verificações do EtherNet/IP por soquetes reais (simulador rodando, CLP virtual desconectado)
node tools/validar-st.js           # executa o programa de exemplo em ST, ciclo a ciclo, contra o simulador
node tools/testar-celula-clp.js    # as 5 soluções no modo "CLP comanda a célula", com a lógica do CLP virtual
node tools/testar-modbus-celula.js # Modbus da célula pela rede: mapa, exceções, endereço personalizado e Ajuste rápido (simulador rodando)
node tools/gerar-eip.js            # refaz os EDS, o texto do CODESYS e as UDTs a partir do mapa de dados
```

## Limitações (por enquanto)

O EtherNet/IP foi testado por fora com soquetes reais e com a biblioteca pycomm3, mas ainda não com um CLP físico nem com o CODESYS ou o Studio 5000 de verdade.
Sem interfaces URScript (Primary/Secondary 30001/30002, RTDE 30004, Dashboard 29999) e sem PROFINET; raio de mesclagem (blend) e MoveP não implementados;
o URScript aceito no nó Script é um subconjunto (uma chamada ou atribuição por linha).
