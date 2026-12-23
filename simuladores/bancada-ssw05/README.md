# Bancada didática Soft-Starter SSW05

> **No HUB de Simuladores** este simulador aparece como **Bancada didática Soft-Starter SSW05**, abre na porta **3400** e não usa CLP nem rede industrial.
> O guia de uso está em `GUIA.md` (botão *Guia* do cartão). Os ajustes feitos para o HUB estão marcados com `[HUB]` no código:
> porta da tela vinda de `SIM_HTTP_PORT`, o HUB abre a tela (`HUB=1`), trecho do "Restaurar original" no `index.html`,
> nome no topo e na aba do navegador, porta padrão 3400 (a 3001 é da Keyence CV-X400) e os arquivos `INICIAR_SIMULADOR.bat`, `INSTALAR.bat` e `TESTAR.bat`.
> Versão no HUB: 3.4.0 (a 3.3.1 original com esses ajustes, a vista 3D refeita e a realidade virtual no celular, feitas na cópia do HUB).
> **Realidade virtual:** o botão *Realidade virtual* abre um QR Code para o celular (óculos tipo VR Box). A página do celular sai por HTTPS na porta da tela + 5000 (**8400**), com certificado próprio gravado em `data/`. A simulação roda na tela do PC, que publica o estado para o celular e executa o que o óculos pede (lista fechada em `server.js`, `validarVR`). Variáveis: `SIM_VR_PORT`, `SIM_SEM_VR=1`, `SIM_SEM_GRAVAR=1` (testes). Testes: `npm run teste-rede` e `node tools/teste-vr-navegador.js <pasta>` (este precisa do Playwright, que não vai no pacote). O `.exe` não foi regerado com esta versão.

Simulador web (Node.js) do kit didático Labtronix/Auttom com a soft-starter **WEG SSW-05 Plus (3 A)**,
motor Eberle 3/4 cv, relés auxiliares KA1–KA6, botoeiras, seletoras, lâmpadas 24 Vcc, emergência e fonte.

O aluno monta as ligações com cabos (painel **2D** ou **3D**), ajusta a SSW-05 (trimpots, dip-switches, reset),
liga a bancada e vê o motor funcionar. O simulador **verifica a montagem** contra o gabarito do exercício,
roda **testes funcionais automáticos** e reproduz as **proteções, falhas e danos** reais
(curto-circuito desarma o disjuntor, lâmpada 24 V em 220 V queima, A1-A2 em 380 V queima a eletrônica, etc.).

Cada aluno tem a sua sessão (cookie): cabos, ajustes e progresso ficam salvos no servidor.

---

## 1. Instalação (passo a passo)

### 1.1 Instalar o Node.js (uma vez por computador)
1. Acesse https://nodejs.org e baixe a versão **LTS** (Windows Installer .msi).
2. Instale com as opções padrão (deixe marcado *Add to PATH*).
3. Confira: abra o *Prompt de Comando* e digite `node -v` → deve aparecer algo como `v22.x.x`.

### 1.2 Instalar o simulador
1. Descompacte a pasta `ssw05-simulador` em um local fixo (ex.: `C:\Simuladores\ssw05-simulador`).
2. Dê dois cliques em **`INSTALAR.bat`** (Windows) ou rode `./instalar.sh` (Linux/macOS).
   Ele executa `npm install` e baixa apenas duas dependências: `express` e `three` (3D).
   É preciso internet só nesse passo.

### 1.3 Iniciar
1. Dê dois cliques em **`INICIAR_SIMULADOR.bat`** (ou `./iniciar.sh`).
2. A janela mostra os endereços:
   ```
   Local:     http://localhost:3400
   Na rede:   http://192.168.x.x:3400   (alunos)
   Instrutor: http://localhost:3400/instrutor.html?token=professor
   ```
3. Abra o endereço no navegador (Chrome/Edge/Firefox). Os alunos acessam pelo endereço "Na rede"
   a partir de qualquer PC na mesma rede.
4. Para parar, feche a janela ou tecle `Ctrl+C`.

> **Firewall do Windows:** na primeira execução o Windows pergunta se libera o Node.js na rede — clique em *Permitir acesso*.
> Se os alunos não conseguirem abrir, libere a porta 3400 no firewall (e a 8400, para a realidade virtual no celular).

---

## 2. Configuração — `config.json`

```json
{
  "port": 3400,              // porta do servidor
  "host": "0.0.0.0",         // 0.0.0.0 = aceita conexões da rede; 127.0.0.1 = só este PC
  "rede": "380/220",         // rede simulada: "380/220" (380 V entre fases) ou "220/127"
  "autoResetMin": 15,        // tempo do reset automático da SSW-05 (manual: 15 min)
  "instrutorToken": "professor",  // senha do painel do instrutor — TROQUE
  "sessaoDias": 90           // sessões sem atividade são apagadas após N dias
}
```
Depois de alterar, reinicie o servidor.

---

## 3. Uso

| Ação | Como |
|---|---|
| Fazer um cabo | clique num borne e depois no outro (cor pela paleta à direita) |
| Remover cabo | clique no cabo → `Delete` ou "Remover cabo"; "Desfazer último"; "Limpar tudo" |
| Painel 2D | arrastar = mover; roda = zoom; "Zoom na SSW-05" aproxima a chave |
| Painel 3D | arrastar = girar; botão direito = mover; roda = zoom; "Vista frontal", "SSW 3D" |
| Trimpots | arrastar para cima/baixo, roda do mouse ou **duplo clique para digitar o valor** |
| Dip-switches / RESET | clique / segure |
| Botões, seletoras, emergência | botões: pressione e segure; seletoras e emergência: clique alterna |
| Bancada | "Ligar chave geral", "Rearmar disjuntor/DR", "Emergência" (também clicáveis no painel) |
| Ficha do componente | **botão direito** em qualquer componente (2D, 3D ou símbolo do diagrama) → foto real + explicação |
| Verificar montagem | botão no roteiro: confere ligações e roda os testes funcionais; clique num item para localizar os bornes |
| Diagrama | aba "Diagrama": verde = ligação feita, âmbar = incompleta, cinza = faltando; clique para localizar |
| Gabaritos | botão "Gabaritos" (topo do roteiro) ou "Ver gabarito" no exercício: diagrama + lista de cabos de todos os exercícios, com "Montar na bancada" |
| Freio virtual | carga no eixo (0–300 %) para sobrecarga e rotor bloqueado |
| Tempo acelerado | ×5 / ×20 para imagem térmica e reset automático |

### Novidades da versão 2.0
| Recurso | Como usar |
|---|---|
| Alimentação 220 V ou 380 V | Painel "Bancada" → "3~ 380 V" / "3~ 220 V" (desliga a chave geral). 380 V: motor em **estrela**, Motor Current **52 %**. 220 V: motor em **triângulo**, Motor Current **90 %**. Textos, gabaritos, testes e o guia se ajustam sozinhos. A escolha fica salva na sessão do aluno. |
| Multímetro virtual | Botão "Multímetro". Arraste a janela; arraste as pontas até os bornes (2D) ou use "▸ Ponta vermelha/preta" + clique no borne (2D e 3D). V~ (true RMS), V⎓ (com polaridade) e Ω/continuidade (só com a chave geral desligada; calcula bobinas 192 Ω, lâmpadas 1,5 kΩ, enrolamentos 18,6 Ω com os contatos no estado atual). HOLD congela a leitura. |
| Gráfico da partida ao vivo | Botão "Gráfico": corrente de linha (A), tensão no motor (%) e rotação (%), com marcadores de partida, by-pass, falha e parada. Janela arrastável e redimensionável; 10/30/60/120 s; pausar/limpar. |
| Aba "Como funciona" | Teoria completa da soft-starter com gráficos gerados pelo simulador (ângulo de disparo, torque × tensão, sequência da partida, partida direta × soft, relés, curva de sobrecarga), tabela de falhas com **como simular cada uma** e guia de ajuste dos trimpots a partir da placa do motor. |
| Montagem da bancada | Botão "Montagem": arraste os módulos para outra posição, selecione e gire 90° (↻ ou tecla R). "Restaurar posições" volta ao original. O 3D é reconstruído com o novo layout; a posição fica salva na sessão. |
| Cabos maleáveis | Clique num cabo: arraste o ✚ do meio para curvá-lo, ou arraste uma ponta para outro borne. "Endireitar" desfaz a curva. |
| Trimpots | A marca preta triangular indica o valor (a cruz cinza é a fenda). Valor exato no painel SSW-05 (linha "Ajustes") e na barra de dicas ao passar o mouse. |

> Para quem vai continuar o desenvolvimento (inclusive outro Claude): leia o **CLAUDE.md** na raiz do projeto.

### Versão 3.3.1 — motor girando de forma realista
- O motor agora gira na **velocidade real** (1800 rpm = 30 voltas por segundo), no 2D e no 3D. Antes a rotação era mostrada 4 vezes mais lenta e, em regime, o disco parecia parado ou "pulando".
- **Rastro de movimento:** devagar (início da rampa da soft-starter) dá para acompanhar a marca vermelha, a chaveta e as pás; acelerando, elas esticam num arco borrado e, acima de ~720 rpm, fecham um anel — é o que o olho vê num motor de verdade. Na desaceleração acontece o inverso. O sentido de giro continua visível pelo arco.
- **"Motor por dentro"** agora também **corta o estator** (núcleo e enrolamento) na frente-direita, deixando o **rotor de gaiola** à vista girando.

### Versão 3.3 — motor 3D real
- O motor da bancada agora é o **modelo 3D do motor de indução com rotor de gaiola** (convertido do arquivo STEP): carcaça aletada, tampas, caixa de ligação, prensa-cabo, olhal, tampa defletora e ventilador. Eixo, chaveta, rotor e ventilador **giram** com a rotação e o sentido calculados pelo simulador.
- Novo botão **"Motor por dentro"** (aparece na vista 3D): deixa a carcaça transparente para mostrar rotor de gaiola, núcleo e enrolamento do estator, rolamentos e a placa de bornes com as pontes. Clique de novo para fechar.
- O **painel 2D** mostra o mesmo motor (imagem do modelo visto de frente), na mesma posição do 3D. A placa de identificação com os dados do motor do kit (Eberle URL71B4, 3/4 cv) fica logo abaixo dele.
- Os dados elétricos e os exercícios **não mudaram**: continua sendo o motor do kit (3/4 cv, 220 Δ / 380 Y).

### Versão 3.2
- O simulador **não pede mais o nome ao abrir**: entra direto na bancada (aparece "Bancada" no canto superior direito).
- Identificar-se é opcional: clique em "Bancada" no topo e digite o nome. No HTML offline, cada nome tem a sua bancada salva no computador (o mesmo nome continua de onde parou).

### Versão 3.1 — programa .exe (porta 3400)

**SimuladorSSW05.exe** é o simulador com servidor num único arquivo: não precisa instalar o Node nem rodar `INSTALAR.bat`.

1. Crie uma pasta (ex.: `C:\SimuladorSSW05`) e coloque o `SimuladorSSW05.exe` dentro.
2. Dê dois cliques. Abre uma janela preta (o servidor) e o navegador abre sozinho em `http://localhost:3400`.
3. **Deixe a janela preta aberta** durante a aula. Para encerrar, feche-a.
4. Na primeira vez, o programa cria ao lado dele o `config.json` (porta, rede 380/220, senha do instrutor, abrir navegador) e a pasta `data` com as bancadas dos alunos.
5. Alunos em outros computadores da mesma rede: o endereço aparece na janela preta (`http://192.168.x.x:3400`). Painel do instrutor: `http://localhost:3400/instrutor.html?token=professor`.

Avisos do Windows na primeira execução: o SmartScreen pode dizer "O Windows protegeu o computador" (o programa não tem assinatura digital) → **Mais informações → Executar assim mesmo**. O Firewall pode perguntar sobre acesso à rede → permita em **redes privadas** se os alunos forem acessar de outros computadores (se for usar só neste computador, pode cancelar).

Para gerar o .exe de novo depois de alterar o código: `npm install` e `npm run build-exe` (sai em `dist/SimuladorSSW05.exe`).

### Versão 3.0 — HTML único, sem Node e sem rede

**Para usar em sala (recomendado):** copie o arquivo `simulador-ssw05.html` para o computador (pendrive, pasta, área de trabalho) e abra com **dois cliques** no Chrome ou Edge. Não precisa instalar nada, não precisa de internet nem de servidor.

- Tudo vem dentro do arquivo: o simulador, a vista 3D, as fotos dos componentes e o PDF do manual WEG.
- **Cada aluno pode ter a sua bancada salva no próprio computador.** O simulador abre direto na bancada padrão; para usar uma bancada com nome, clique em "Bancada" no canto superior direito. Digitando o mesmo nome depois, ele continua de onde parou (cabos, ajustes, exercício, progresso).
- Os dados ficam no navegador daquele computador (não vão para outro computador). Limpar os dados de navegação do Chrome apaga o progresso.
- O cabeçalho mostra `v3.0.0 · offline`.
- A versão com servidor (pasta do projeto, `INICIAR_SIMULADOR.bat`) continua funcionando igual, para quem quiser o painel do instrutor na rede.

**Para gerar o HTML de novo depois de alterar o código** (só para quem mantém o projeto): na pasta do projeto, `INSTALAR.bat` uma vez e depois, no terminal, `npm run build-offline`. O arquivo sai em `dist/simulador-ssw05.html`.

### Check-up de layout (3.0)
Revisão módulo por módulo: os rótulos pequenos (contatores, placas) voltaram ao tamanho e à cor certos; rótulos da fileira de baixo ficam **abaixo** do borne quando há símbolo entre as fileiras (KA, KM1, botões, SSW 2/T1-6/T3); caixas com folga para os rótulos (SSW: CONTROLE, ENTRADAS, SAÍDA); texto do motor abaixo dos bornes (borne de terra livre); fonte com aviso de perigo à esquerda e indicação da rede legível; emergência, sinalizações e seletoras sem sobrepor o título do módulo; pontas de prova sempre abaixo da janela do multímetro.

### Novidades da versão 2.8 — ergonomia (touch e mouse) e medição de corrente
- **Ligar cabos sem mirar na borda:** o toque/clique vai para o **borne mais próximo** (raio maior com o dedo), mesmo que caia em cima do plugue de um cabo já ligado. Vale no 2D e no 3D, e também ao soltar uma ponta de cabo arrastada.
- **Pontas de prova:** toque na ponta e depois toque no borne (ou arraste até perto do borne — ela "gruda").
- **Multímetro com corrente:**
  - **A (série):** a ponta vermelha passa para a entrada **A**. Tire um fio e coloque as pontas no lugar dele — o medidor entra no circuito e mostra a corrente (A~ ou A⎓).
  - Ligado em **paralelo com a fonte** (ex.: entre L1 e L2) dá curto: o disjuntor desarma e o **fusível do multímetro queima** (botão "Trocar fusível").
  - **Alicate:** toque em qualquer fio para ver a corrente que passa por ele (no modo alicate o toque no fio tem prioridade sobre os bornes).
  - Valores de referência: motor em vazio 380 V Y ≈ 1,09 A por linha; 220 V Δ ≈ 1,88 A na linha e 1,09 A no jumper do fechamento (÷ √3); bobina do contator 0,125 A⎓; eletrônica da SSW ≈ 0,02 A.

### Novidades da versão 2.7
- **Apagar cabo com dois toques** (ou duplo clique com o mouse) sobre o fio. Aparece um aviso com o botão **Desfazer** por 6 segundos, caso o fio errado seja apagado.
- Em telas touch a área de toque dos fios ficou mais larga.

### Novidades da versão 2.6
- **📷 Salvar** no gráfico: baixa uma imagem PNG (pasta Downloads) com a curva, data/hora, nome do aluno, exercício, rede e os picos/referências.
- **Ocultar o painel lateral direito** (Bancada, SSW-05, Motor, Cabos, Simulação): botão ⫸ no topo ou "Ocultar painel ▸". Para mostrar de novo, botão ⫷ no topo. A escolha fica salva no navegador.

### Novidades da versão 2.5 — tela touch
Tudo funciona com dedo, caneta ou mouse:
| Ação | No toque |
|---|---|
| Mover o **gráfico** ou o **multímetro** | encoste o dedo em qualquer parte da janela e arraste |
| Mudar o tamanho do gráfico | arraste a alça ◢ no canto inferior direito |
| Mover a bancada | arraste com um dedo sobre uma área vazia |
| Zoom | pinça com dois dedos (abrir = aproximar) |
| Ficha do componente ("botão direito") | **segure o dedo** sobre o componente (~0,7 s) |
| Digitar o valor de um trimpot | segure o dedo sobre o trimpot |
| Botões S0, S1, S2… | ficam pressionados enquanto o dedo estiver em cima |
| Ligar cabos | toque num borne e depois no outro |

Em telas touch os botões ficam maiores automaticamente e a ficha do componente abre dentro do simulador (sem janela separada).

### Novidades da versão 2.4
- O módulo "Contator 3P c/ bloco pneum." (KM4/KM5/KM6) foi **substituído pelo módulo "Contator 3P 9A"** da bancada: um contator **KM1** Schneider LC1D09BD (bobina 24 Vcc) com tampa transparente; bornes 13-14 (NA), 21-22 (NF), A1/A2 e potência 1-2, 3-4, 5-6. Ele ocupa o espaço livre da terceira fileira (a bancada voltou a ter 3 fileiras).
- O exercício 8 (partida direta × soft-starter) usa o KM1.

### Novidades da versão 2.3
- **Rolagem** das abas "Como funciona" e "Manual WEG" refeita: área de rolagem própria com **barra sempre visível**, índice do guia fixo no topo (clique para ir à seção) e botão **▲ Topo**.
- **Número da versão** no cabeçalho (ex.: `v2.3.0`).
- **Aviso automático** quando a página ou o servidor estão desatualizados (por exemplo, servidor antigo ainda aberto em outra janela).
- O servidor e o `INICIAR_SIMULADOR.bat` avisam se a **porta 3400 já está em uso** (outro simulador aberto).

### Como atualizar sem ficar com a versão antiga
1. Feche **todas** as janelas pretas do simulador (se não tiver certeza, reinicie o computador).
2. Descompacte a nova versão por cima da pasta antiga.
3. Rode `INICIAR_SIMULADOR.bat`.
4. No navegador, recarregue com **Ctrl + F5**. Confira o número da versão no cabeçalho.

### Novidades da versão 2.2
- As abas **"Como funciona"** e **"Manual WEG"** agora têm barra de rolagem.
- **Gráfico** e **multímetro** são janelas que se arrastam por qualquer parte, têm botão **–** para minimizar (o gráfico fica só com a barra; o multímetro só com o visor) e **lembram a posição e o tamanho** neste navegador. O gráfico também pode ser redimensionado pelo canto inferior direito. A janela clicada vem para a frente.
- Clicar em "Multímetro" ou "Gráfico" estando em outra aba volta para o **Painel** (onde eles aparecem).
- Layout ajustado para telas de notebook (1366 × 768).
- O servidor não deixa mais o navegador usar arquivos de versões anteriores.

**Se algo parecer não funcionar depois de atualizar:** recarregue a página com **Ctrl + F5** (uma vez) para descartar arquivos antigos guardados pelo navegador.

### Novidades da versão 2.1
| Recurso | Como usar |
|---|---|
| Módulo "Contator 3P c/ bloco pneum." | Nova fileira inferior da bancada com **KM1, KM5, KM6** (Schneider LC1D09BD, bobina 24 Vcc). Contatos principais 1-2, 3-4, 5-6 (bornes brancos), auxiliares 13-14 (NA) e 21-22 (NF), bobina A1/A2. KM1 e KM5 com bloco **LADN11** (53-54 NA, 61-62 NF). KM6 com **bloco pneumático temporizado** (67-68 NA e 55-56 NF retardados na energização; duplo clique no dial ou roda do mouse para ajustar de 0,1 a 30 s). Ficha com as fotos no botão direito. |
| Exercício 8 — Partida direta × soft-starter | Partida direta com S0/S1 e selo em KM1. Verificação e teste automático (pico > 5 A em 380 V / > 9 A em 220 V). |
| Comparar partidas no gráfico | Cada partida é detectada e marcada automaticamente (direta ou soft-starter). **"Fixar curva"** guarda a última partida como referência tracejada; na próxima partida as curvas ficam alinhadas e os picos marcados. "Limpar ref." apaga. Até 3 referências. |

**Roteiro do experimento:** exercício 8 → gráfico em 10 s → S1 (partida direta, pico ≈ 6,6 A em 380 V) → S0 → "Fixar curva" → "Gabaritos" → exercício 2 → "Montar na bancada" → Motor Current 52 % → SEL1 em 1 (pico ≈ 3 A com pedestal 30 % e rampa de 5 s).

### Exercícios
1. Energização e reconhecimento (READY, sequência de fase)
2. Partida/parada simplificada com seletora (item 11.1) — motor em estrela, Motor Current 52 %
3. Sinalização pelas saídas a relé (13-14/23 e 14/23-24) + KA1 como inversor
4. Botoeiras com relé auxiliar — selo 24 Vcc + contato de KA1 em D1 (item 11.2 adaptado)
5. Botoeiras com selo pelo relé de operação da própria SSW-05 + reset por D2 (item 11.3)
6. Ajustes, imagem térmica classe 10, OVERLOAD, STALL, reset MAN × AUTO
7. Diagnóstico: PHASE LOSS, PHASE SEQ e inversão do sentido pela saída
8. Partida direta com contator KM1 × soft-starter (comparação de corrente no gráfico)
9. Modo livre

Cada exercício tem teoria (do manual WEG), roteiro, gabarito, diagrama interativo, testes automáticos e perguntas.

### Painel do instrutor
`http://<servidor>:3400/instrutor.html?token=professor` — lista alunos, exercício atual, progresso e permite apagar sessões.

---

## 4. Estrutura do projeto

```
ssw05-simulador/
├── server.js              servidor Express (sessões, API, estáticos)
├── config.json            configuração
├── package.json
├── INSTALAR.bat / instalar.sh     npm install
├── INICIAR_SIMULADOR.bat / iniciar.sh      node server.js
├── tests/run.js           testes automáticos (npm test)
├── data/sessions/         sessões dos alunos (criado automaticamente)
└── public/
    ├── index.html         interface
    ├── componente.html    ficha do componente (janela separada)
    ├── instrutor.html     painel do instrutor
    ├── css/style.css
    ├── img/componentes/   fotos reais do kit
    └── js/
        ├── kit.js         geometria do kit: módulos, bornes, contatos, lâmpadas, bobinas
        ├── engine.js      motor de simulação (redes elétricas, SSW-05, motor, proteções, danos)
        ├── checker.js     verificação estática + testes funcionais em sandbox
        ├── exercises.js   exercícios: textos, gabarito, diagrama, testes, perguntas
        ├── schematic.js   diagrama interativo
        ├── components.js  fichas dos componentes (fotos + explicações)
        ├── app.js         interface 2D, cabos, instrumentos, roteiro, sessão
        └── view3d.js      vista 3D (three.js, servido de node_modules)
```

### Como adicionar um exercício
Copie um bloco `EX.push({...})` em `public/js/exercises.js` e ajuste:
- `regras`: gabarito (`net` = bornes que devem estar no mesmo nó; `oneOf`; `sswPower`; `motor`; `pe`; `trim`; `dip`; `notNet`)
- `diagrama`: componentes e ligações (ids dos bornes iguais aos de `kit.js`)
- `testes`: roteiro de ações (`bench`, `act`, `press`, `wait`, `load`, `reset`, `swapWires`, `removeWireAt`) e expectativas (`ssw.state`, `motor.n`, `lamp`, `act`, `fault`, `noFault`, `noDamage`, com `within` para esperar)
- `perguntas`: múltipla escolha com explicação

Rode `npm test` para conferir que o gabarito de todos os exercícios passa **nas duas redes** (380 V e 220 V). Ligações com `star: true` só valem em 380 V e com `delta: true` só em 220 V; textos aceitam marcadores como `{MC}`, `{FECH}`, `{VFF}` (ver `TOKENS` em exercises.js).

---

## 5. Estrutura da bancada no 3D
Cada módulo é modelado como o cassete real: placa de alumínio na frente (com o desenho 2D como textura), laterais de
plástico verde-limão com painel rebaixado, guias de alumínio em cima e embaixo e cavidade escura atrás (≈100 mm de
profundidade). O quadro tem perfis horizontais entre as fileiras, montantes laterais e fundo escuro — o vão vazio no
canto inferior direito mostra como fica o lugar de um módulo retirado. A SSW-05 tem base azul parafusada na placa,
tampa cinza em relevo e porta aberta; os contatores CA3KN ficam sobre suportes de trilho DIN com jumpers vermelhos.

## 6. Modelo físico (resumo)
- **Rede**: fasores L1/L2/L3 (220 V fase-neutro, 380 V entre fases por padrão), N, PE; fonte +24/+10/0 Vcc.
- **Nós elétricos**: cabos + ligações internas + contatos (NA/NF conforme atuadores e bobinas); relés iteram até estabilizar.
- **SSW-05**: rampa de pedestal→100 % (Accel), by-pass, rampa de desaceleração, relés Operação/Tensão plena, DI1 por nível,
  DI2 reset ≥ 0,5 s, botão reset, reset automático, todas as proteções do item 14 com os códigos de piscada do LED FAULT,
  imagem térmica classe 10 (item 15) e sobrecarga dos tiristores.
- **Motor**: Kloss simplificado (Tmax 2,8 Tn, Ip/In ≈ 4,3), corrente de magnetização 70 % In, estrela/triângulo detectados
  pelas ligações, sentido pela sequência de fases, falta de fase (monofásico), saturação acima de 115 % V, imagem térmica própria.
- **Danos**: lâmpadas e bobinas KA em CA; A1-A2 ou D1/D2 acima de 250 V; motor com sobrecorrente prolongada sem proteção;
  curtos desarmam disjuntor/DR/fonte. "Reparar" substitui os componentes.
