# CLAUDE.md — Estação TQ-01 (tanque com bomba e inversor) · simulador do HUB

Documento de passagem para quem (humano ou IA) continuar este projeto. Leia inteiro antes de mexer.
Versão atual: **0.13.0** (3D em escala real com o motor do STEP, realidade virtual com interação; inclui as adaptações do HUB até a 0.12.1.7, ver §9 e §10). Dono do projeto: **Samuel** (coordenador de Automação & IA). Idioma de tudo: **português do Brasil**.

---

## 1. O que é

Simulador didático de um processo industrial para ensinar **canal analógico de CLP** (uma entrada e uma saída analógica),
dentro do **HUB de simuladores** do Samuel. O aluno programa o CLP no **CODESYS** (ou MasterTool/Altus XP325) e o
simulador faz o papel da planta: transmissor, conversor A/D, inversor, bomba, tanque, painel e IHM.

Processo: reservatório → motobomba **B-01** acionada por inversor **WEG CFW500** → tanque **TQ-01** (2 m², 3 m, fundo a 6 m
de altura) → consumo por gravidade pela válvula manual **HV-01** (perturbação do instrutor).

- **Entrada analógica:** LT-01, nível ultrassônico 0–3,5 m, 4–20 mA → canal EA0 → contagem 15 bits (`LT01_Bruto`).
- **Saída analógica:** canal SA0, 0–10 V → AI1 do CFW500 → velocidade da bomba (`Ref_Bruto`, contagem 15 bits).
- Discretos: S1 liga (NA), S2 desliga (NF), S3 reset, S4 auto/manual, S0 emergência (NF), LSHH 2,8 m, LSLL 0,3 m,
  relés do inversor (DO1 sem falha → `Inv_OK`, DO2 F>Fx → `Inv_Rodando`), H1–H4, DI1 gira (`Inv_Gira`), DI3 reset.
- Alimentação do inversor: **disjuntor-motor Q1 manual** (NÃO é comandado pelo CLP). S0 tem 2 NF: um para o CLP,
  outro em série com a DI1 do inversor (hardware).
- **IHM do operador** (na porta do quadro): velocidade em % (manual), setpoint em cm (automático), mostra o nível em cm.

## 2. Como rodar e testar

```
npm install                      # Node 18+; o pacote "completo" já traz node_modules
node server.js                   # http://127.0.0.1:3050  (SIM_HTTP_PORT=3050, HOST=127.0.0.1)
node tools/test-sim.js tudo      # 40 testes: física, fila, OPC UA, OPC DA, Modbus — tem que dar "0 falha(s)"
node tools/teste-vr-rede.js      # 39 verificações da realidade virtual pela rede (HTTPS, espelho, lista fechada de comandos, trava)
python3 -u tools/teste-vr-navegador.py /tmp/fotos-vr > /tmp/teste-vr.log 2>&1   # 52 verificações no navegador (Playwright); ~2 min; grava as fotos do guia
python3 tools/gerar-guia.py      # docs/guia.md (+ docs/guia-no-hub.md + PONTOS do vr.js) -> public/guia.html + GUIA.md (copia guia/ para public/guia/)
node tools/gerar-codesys.js      # server/tags.js -> mastertool/GVL_SIM.st, GVL_SIMULADOR.st, tags-modbus-tq01.csv
node tools/gerar-figuras-guia.js /tmp/s.json && python3 tools/gerar-figuras-guia.py /tmp/s.json   # gráficos do guia
```

Windows (usuário final): `INSTALAR.bat`, `INICIAR_SIMULADOR.bat`, `TESTAR.bat`, `INSTALAR_OPCDA.bat`.
Apague `server/data/eeprom.json` antes de testes/prints (EEPROM do inversor) e `config/config.json` antes de empacotar.

**Empacotar** (sempre os dois, com a versão no nome; subir `version` em `package.json` e `versao` em `simulador.json`):
- `estacao-bombeamento-tq01-vX.Y.Z-hub.zip` → pasta `estacao-bombeamento-tq01/` **sem** `node_modules`, sem `server/data`, sem `config/*.json`;
- `estacao-bombeamento-tq01-vX.Y.Z-completo.zip` → idem **com** `node_modules`.

Prints de tela: Playwright (Python) + Chromium com `--use-gl=swiftshader --enable-webgl --ignore-gpu-blocklist`; suba o
servidor dentro do script (`subprocess.Popen(..., start_new_session=True)`), espere a porta e mate com `os.killpg`.
Depuração e testes: os ganchos só existem quando a página abre com **`?gancho`**. Tela do PC: `window.__sim = { p3d, enviar(c), estado() }`
(ex.: `__sim.enviar({tipo:'nivel', h:2.5})`, `{tipo:'ihm', vel:80}`, `{tipo:'cons', valor:0.6}`; `__sim.p3d.parar(true)`, `.desenhar(n, ms)`,
`.espelho(pose)`, `.camPose()`, `.tres`). Página do óculos: `window.__vr` (`entrar('mono'|'vr')`, `irPonto(i)`, `mirar({yaw,pitch})`, `mirarEm([x,y,z])`,
`estado()`, `desenhar`). Sem `?gancho` não há nenhum `window.__` no pacote.
Para fotografar o 3D: pare o laço (`parar(true)`), avance quadros (`desenhar`) e leia `canvas.toDataURL()` na mesma chamada.

## 3. Arquitetura (arquivos principais)

| Arquivo | Papel |
|---|---|
| `server/tags.js` | **Fonte única do endereçamento.** 22 variáveis nomeadas (sem vetores), tabela Modbus, endereço, escala, `SLAVE` (4 holding · 3 input · 9 coils · 6 discrete), cálculo do `%IX/%IW/%QX/%QW` como o CODESYS monta. Tela, guia, GVLs, clientes e CLPs falsos saem daqui. |
| `server/physics.js` | Física: tanque, bomba × altura estática (sem vazão abaixo de ~28 Hz), consumo HV-01, ladrão em 2,95 m, chaves LSHH/LSLL, transmissor com ruído/atraso/falhas, Q1, S0 em série com DI1. Comandos: `btn`, `cogumelo`, `seletor`, `disjuntor`, `cons`, `nivel`, `falha`, `tecla`, `param`, `comissionar`, `canal`, `reset`. |
| `server/catalog.js` · `xp325-channels.js` | Componentes/fiação e conversões engenharia ↔ mA/V ↔ contagem (fundo 32767). |
| `server/drive/cfw500-real.js` | Adaptador do **modelo real do CFW500 do HUB** (`server/drive/cfw500/*`, copiado sem alteração). `comissionar()` grava a parametrização da bancada. |
| `server/drive/planta-bomba.js` · `cfw500-stub.js` | Carga hidráulica no eixo; stub simples (usado no laboratório de histerese para não tocar a EEPROM). |
| `server/bridge.js` | Laço de 20 ms: publica as variáveis do simulador, aplica as lidas do CLP, heartbeats, watchdog, reconexão. |
| `server/queue.js` | Fila de escrita por prioridade (P0 imediato, P1 100 ms, P2 1 s), deadband, degradação adaptativa. |
| `server/modbus-client.js` · `modbus-opcional.js` | **Cliente Modbus TCP** (padrão). Lê FC2/FC4, escreve FC15/FC16 agrupando endereços vizinhos. Endereços opcionais: se o CLP tiver menos endereços, troca só os que existem (ver §9). |
| `server/opcua-client.js` · `opcda-client.js` + `tools/opcda/*` | Alternativas: OPC UA (CLP servidor) e OPC DA (MasterTool em simulação, ponte PowerShell + wrapper Graybox, porta 11739). GVL procurada como `GVL_SIMULADOR` (ou `GVL_SIM`). |
| `server/fake/*` | CLPs de demonstração (Modbus e OPC UA) com `programa-demo.js` = mesma lógica do Ladder da aula. |
| `server/lab-histerese.js` | Laboratório de histerese: roda o processo 2× acelerado (sem/com banda) e devolve curvas e contas. |
| `server/server.js` | HTTP + WebSocket (estado a 20 Hz), `/api/tags`, `/api/histerese`, config persistida. Realidade virtual: o mesmo WebSocket na porta HTTPS; cliente com `?vr=1` **só escuta**; `POST /api/vr/comando` = lista fechada do óculos; `set_vr` e `vrInterage` (a trava); poses em `{ v: [...] }`. `SIM_SEM_GRAVAR=1` não lê nem grava `config/`. |
| `public/index.html` + `js/app.js` | Tela principal (3D, sinótico, medidores, tendência, painel com IHM na porta, inversor, quadro elétrico com Q1, bancada, variáveis e endereços, instrutor). |
| `public/js/process3d.js` · `p3d-util.js` | Cena three.js (vendor local r160) em **escala real**: `createProcess3D(host, { onAction }, vr = null)`. Reservatório, motobomba B-01 (bomba centrífuga proporcionada + **motor do STEP em 1:1**), tubulação DN80/DN65 com curvas, flanges e suportes, tanque com régua, visor, escada com gaiola e guarda-corpo, HV-01, coluna de comando, eletrodutos e o galpão (só aparece para quem está dentro). `p3d-util.js`: texturas feitas na hora, `tubo()`, `flange()`, `fundir()` (junta as peças fixas por material: ~930 malhas viram ~35). Com `vr` preenchido é a página do óculos chamando. |
| `public/assets/motor-inducao.glb` | Motor de indução de gaiola do Samuel (`motor_inducao_gaiola_montado_reconstruido.step`) convertido: 36 mil triângulos, metros, eixo em X, nós `fixo` e `rotor`. Sem as peças internas. Conversão: occt-import-js + gerador de GLB (fora do pacote; refazer se o STEP mudar). |
| `public/vr.html` + `js/vr.js` + `css/vr.css` | **Página do celular (óculos)**: dois olhos, giroscópio, menu do olhar, painel, etiquetas e a **interação pelo olhar**. Módulo de realidade virtual do HUB adaptado; o que é desta estação está marcado `[TQ-01]`. |
| `public/js/tela-vr.js` + `vendor/qrcode-generator/` | Janela do QR Code e espelho do óculos na tela do PC (módulo do HUB, sem alterar). |
| `server/vr-servidor.js` · `certificado.js` | Porta HTTPS (tela + 5000 = **8050**), certificado próprio em `server/data/`, `/api/vr`, poses do espelho (módulo do HUB, sem alterar). |
| `public/js/ihm-view.js` · `cfw-view.js` · `sirene.js` | IHM 800×480 escalada (teclado numérico), IHM do CFW500, som da sirene H4 (Web Audio). |
| `public/histerese.html` + `js/histerese.js` | Laboratório de histerese (simulado + ao vivo, zoom de tempo, últimos períodos). |
| `public/diagrama.html` + `js/diagrama.js` | Diagrama de ligação ao vivo (força com Q1 + comando). |
| `docs/guia.md` → `public/guia.html` | Guia do aluno, com figuras em `guia/` (geradas do próprio simulador). |
| `mastertool/*` | Arquivos para o CODESYS (ver §5). |
| `simulador.json` | Ficha do HUB (id `estacao-bombeamento-tq01`, porta 3050, preserva `config/` e `server/data/`). |

## 4. Mapa de variáveis (CODESYS "Modbus TCP Slave Device": 4 holding · 3 input · 9 coils · 6 discrete)

| Variável | Tipo | Modbus | CODESYS | Significado |
|---|---|---|---|---|
| S1_Liga … LSLL (9) | BOOL | coils 0–8 | %IX8.0–%IX9.0 | botoeiras, relés do inversor, chaves de nível |
| LT01_Bruto | INT | holding 0 | %IW0 | contagem A/D 0–32767 = 4–20 mA = 0–3,5 m (negativo < 4 mA) |
| HB_Sim | UINT | holding 1 | %IW1 | heartbeat do simulador +1/s |
| IHM_Velocidade | INT | holding 2 | %IW2 | **% inteiro** 0–100 |
| IHM_Setpoint | INT | holding 3 | %IW3 | **cm** (200 = 2,00 m) |
| H1 … Inv_Reset (6) | BOOL | discrete 0–5 | %QX6.0–%QX6.5 | sinaleiros, sirene, DI1 gira, DI3 reset |
| Ref_Bruto | INT | input 0 | %QW0 | contagem D/A 0–32767 = 0–10 V = 0–60 Hz |
| HB_CLP | UINT | input 1 | %QW1 | heartbeat do CLP +1 a cada 0,5 s |
| IHM_Nivel | INT | input 2 | %QW2 | nível para a IHM, **cm** |

Coils começam em `%IB8` porque o CODESYS põe os coils **depois** dos holding registers (2 × 4 = 8 bytes); discrete em `%QB6`.

## 5. Como o Samuel montou o CODESYS (respeitar)

- Lista `GVL_SIMULADOR` **sem AT**, cada canal ligado pela coluna *Variable* da aba de mapeamento do Slave Device
  (`mastertool/GVL_SIMULADOR.st`). Alternativa com `AT`: `GVL_SIM.st` (não misturar as duas formas).
- Variáveis internas dele: `IHM_Nivel_Real`, `IHM_Nivel_SP_Real`, `IHM_Nivel_SP_Liga`, `IHM_Nivel_SP_Desl` (REAL).
- Os cálculos dele (exatos):
  ```
  Ref_Bruto := REAL_TO_INT(IHM_Velocidade / 100.0 * 32767.0);
  IHM_Nivel := REAL_TO_INT((LT01_Bruto) / 32767.0 * 350);
  IHM_Nivel_Real := TO_REAL(IHM_Nivel) / 100.0;
  IHM_Nivel_SP_Real := INT_TO_REAL(IHM_Setpoint) / 100.0;   (+ SP_Liga = SP − 0,10 ; SP_Desl = SP + 0,10)
  ```
- Automático em **Ladder**, sem TON: (1) `AUTO` · `S0_Emerg_NF` · NOT `LSHH` · LE(`IHM_Nivel_Real` ≤ `SP_Liga`) → SET `Inv_Gira`;
  (2) mesmos contatos · GE(`IHM_Nivel_Real` ≥ `SP_Desl`) → RESET; (3) segurança: NOT AUTO ∥ NOT S0 ∥ LSHH → RESET.
  Equivalente em ST: `mastertool/PRG_TQ01_GVL_SIMULADOR.st`.
- CFW500 (botão "Parametrizar inversor" e 1ª energização): P0220=1, P0222=1, P0227=1, P0233=0 (conforme canal SA0),
  P0133=3 Hz, P0134=60 Hz, P0100=P0101=2 s, P0263=1, P0265=20, P0275=13, P0276=2, P0251=5.

## 6. Decisões e preferências do Samuel (não repetir os erros)

**Ele quer:** realismo industrial; tudo em português; explicações passo a passo e simples para software; iterações curtas
com prints conferidos; números verificados (ele confere com cronômetro e no CODESYS).

**Rejeitado (não volte a fazer):**
- Tela "de monitor" genérica; processo grande (FV, PT, FT, RTD, XV…) — ficou **1 entrada + 1 saída analógica**.
- **Vetores** na troca de dados (`DI[..]`, `AI_RAW[..]`) — uma variável nomeada por sinal.
- Dois formatos do mesmo sinal (`LT01_Nivel`/`Ref_Pct` + chave `bModoBruto`) — **só contagem**, como no hardware.
- REAL na troca e "× 100" onde não faz sentido — velocidade em %, nível/setpoint em **cm**.
- K1 comandado pelo CLP para alimentar o inversor — é **disjuntor Q1 manual**.
- Quadro baixo/fora de escala; **boneco** de operador na cena; placa da IHM do inversor na porta; IHM em seção separada
  (ela fica **na porta do painel**, 2D e 3D); atalhos de % na IHM (campo digitável com teclado numérico).
- Bits de estado/falha do inversor na IHM; TON de confirmação no exemplo de histerese (deixa a histerese "pura").
- Comentários da GVL diferentes da coluna *Significado* da tela (a GVL é **gerada** de `tags.js`).

**Pedido em 22/dez/2026 (feito na 0.13.0, aguardando o retorno dele):** usar o motor do STEP; subir o realismo do 3D mantendo a estrutura;
realidade virtual com interação com os comandos do painel "e outros" (entrou a HV-01 e a IHM).

**Aprovado:** Modbus TCP como caminho principal; modelo real do CFW500 do HUB; parametrização automática do inversor;
coluna de comando de 2 m com dispositivos de 22 mm na altura do operador; régua graduada real; ladrão; escada marinheiro;
som da sirene; Laboratório de histerese (simulado + ao vivo, partidas/h, "liga de novo a cada", últimos períodos, zoom).

## 7. Armadilhas conhecidas

- `.classe[hidden]{display:none}` sempre que a classe tiver `display:flex` (botão Fechar já quebrou por isso).
- Botões do topo: classe `btn ghost` (o `btn` simples tem texto branco e some no fundo claro).
- Tabelas com valor ao vivo: `table-layout: fixed` + `tabular-nums`, senão "treme".
- Depois de mudar o processo, **abra diagrama.html, guia.html e histerese.html** e confira erros de JavaScript
  (o diagrama já ficou vazio por uma variável redeclarada).
- Figuras do guia vêm de `tools/gerar-figuras-guia.*` — refaça-as se mudar física, endereços ou formato do canal.
- Velocidade abaixo de ~28 Hz não enche o tanque (altura estática); o nível sobe ~15 cm/min a 60 Hz (tanque de 2 m²).
- A parametrização automática do inversor só roda sem EEPROM; com EEPROM salva, use o botão.
- OPC DA: a ponte PowerShell/COM **não** roda em Linux; o lado Node é testado com `tools/opcda/fake-ponte.js`.

## 8. Pendências / ideias abertas

- **Retorno do Samuel sobre a 0.13.0:** (a) a motobomba e a tubulação em escala real ficaram pequenas na visão geral (antes eram ~4× maiores): ele pode
  preferir outra coisa; (b) teste com o óculos de verdade (nada de celular, óculos, controle, iPhone, Windows ou HUB foi testado); (c) os passos dos
  ajustes pelo óculos (velocidade ±10 %, setpoint ±10 cm, HV-01 ±20 %) e os tempos do olhar (0,9 s; 0,5 s para destravar a emergência).
- O HUB lê `rede.portas` da ficha para alguma coisa? Não confirmado (a 8050 está lá).

- Validar em bancada com o XP325 real (MODBUS Symbol Server ou OPC UA) e a escala do A/D do Nexto (32767 assumido).
- Ofereceu-se e não foi feito: tanque menor (0,5 m²) para resposta mais rápida; exercício de controle por velocidade (P/PID)
  com os nomes do Samuel; solução do exercício 4 em Ladder no guia como imagem.
- A skill do HUB (`simulador-hub`) registra as regras gerais destes simuladores; mantê-la atualizada quando surgir regra nova.
- O guia e o medidor de frequência ainda citam "36 Hz" como limite de vazão em alguns pontos (`docs/guia.md` linhas 29, 230
  e 270; `public/js/medidores.js`; título de um teste). O valor medido no simulador é ~27 a 32 Hz conforme o nível (~28 Hz).

## 9. Adaptações do HUB (pacote do HUB, versão com 4 números)

O pacote que roda dentro do HUB de Simuladores tem mudanças próprias, marcadas no código com `[HUB]`. **Não perder** ao
trazer uma versão nova do simulador:

- `server/server.js`: CLP Modbus de demonstração em **127.0.0.50:502** (se o Windows recusar, 127.0.0.1 em 1502–1510);
  XP325 de demonstração (OPC UA) em **4841–4850** (a 4840 fica para o CODESYS); conexão OPC UA gravada por versão antiga
  (sem `protocolo`) é descartada uma vez para a tela abrir no Modbus TCP.
- `server/bridge.js`: o cliente OPC UA (`node-opcua`) só é carregado quando o protocolo OPC UA é usado (abre mais rápido).
- `server/opcua-client.js` e `public/index.html`: IP padrão **192.168.100.10** (CODESYS na rede SIM-HUB).
- `public/js/app.js`: o texto "CLP de demonstração ligado" reconhece os endereços acima.
- `public/*.html`: script `?hubRestaurar=1` (o **Restaurar original** do HUB limpa o que a tela guardou no navegador) e
  títulos sem "TQ-01" ("Estação de bombeamento").
- `simulador.json`: nome curto, `icone.svg`, `ordem`, `arquivos.eds` (arquivos para o CLP), `aprender` com `modbus-tcp`.
- `GUIA.md`: começa com a seção **No HUB**; `scripts/liberar-firewall.ps1` usa a porta 3050.
- `server/modbus-opcional.js` + `server/modbus-client.js` (0.12.1.7): **endereços Modbus opcionais**. Se o CLP responder
  exceção 2 ou 3 (tem menos coils, discrete inputs ou registradores do que a estação usa), o simulador descobre uma vez,
  por busca binária, até onde a tabela existe e troca só esses; o resto lê 0/falso e não é escrito. A conexão continua e
  o log avisa uma vez. O limite vale até a próxima conexão. O guia (`docs/guia.md`, seção *Interligar*) explica ao aluno.

Desde a 0.13.0, `tools/gerar-guia.py` **já gera** `public/guia.html` e `GUIA.md` com essas adaptações (título sem "TQ-01", script do HUB e a
seção *No HUB*, que mora em `docs/guia-no-hub.md`). Edite `docs/guia.md` e `docs/guia-no-hub.md`, nunca o `GUIA.md`.

Histórico: 0.12.1.6 (HUB, base 0.12.1) → **0.12.4.1** = adaptações do HUB + o que entrou até a 0.12.4 (escada marinheiro
no 3D, figuras do guia refeitas, `tools/gerar-figuras-guia.*`, este documento) → 0.12.1.7 (HUB, ainda na base 0.12.1:
endereços Modbus opcionais) → **0.12.4.2** = 0.12.4.1 + endereços Modbus opcionais. → **0.13.0** = 0.12.4.2 (nunca chegou a ser entregue) + §10.

**Atenção:** a linha do HUB (0.12.1.x) continua saindo da base 0.12.1, sem a escada marinheiro e com as figuras antigas
do guia. Para isso parar de se repetir, o projeto do HUB precisa adotar a linha 0.12.4.x como origem.

## 10. Versão 0.13.0 (22/dez/2026): motor do STEP, 3D em escala real e realidade virtual

- **Motor:** `public/assets/motor-inducao.glb` (ver §3). Fica em `(XP, YE, ZM) = (−2,2; 0,35; −0,213)`, com `rotation.y = π/2` (ponta do eixo para a bomba).
  A placa usa os dados do simulador (1,5 kW, 4,3 A, 1710 rpm, 60 Hz).
- **Escala real:** a motobomba e a tubulação deixaram de ser ~4× maiores. Bomba, base e diâmetros (DN80/DN65) são proporcionados, sem catálogo
  (o guia diz isso na seção *O que é fiel e o que foi proporcionado no 3D*). A vista *Visão geral* passou para dentro do galpão.
- **Realidade virtual** (skill `realidade-virtual-simuladores`): botão **Realidade virtual** na barra da vista 3D → QR Code → celular no óculos.
  7 pontos de observação (`PONTOS` no `vr.js`; a tabela do guia é lida de lá). Comando padrão pelo olhar; painel de informações começa oculto;
  espelho do óculos na tela do PC.
- **Interação pelo óculos** (ele pediu): lista fechada no servidor (`comandoVR` em `server.js`): `botao` S1/S2/S3 (impulso solto pelo servidor em 0,6 s),
  `emergencia`, `seletor`, `disjuntor`, `ihm` (vel ±10 %, sp ±10 cm) e `hv` (±20 %). A caixa **O que o óculos pode fazer** (janela do QR Code) desliga.
  Vem ligada. Cada comando vai para o registro com "Óculos:".
- **Armadilhas novas:** peça que se mexe, acende ou é clicada precisa de `userData.dyn = true` **antes** do `fundir(scene)`, senão é fundida e some
  da animação; o laço da cena começa no quadro seguinte (`requestAnimationFrame(loop)`), porque a página do óculos ainda está montando quando a cena volta;
  `vr.quadro(dt, t)` recebe `t` em milissegundos; no óculos `preserveDrawingBuffer` é falso (foto só na mesma chamada do desenho).
- **Testes desta versão:** 40 (antigos) + 15 (módulo do servidor, roteiro da skill) + 39 (rede) + 52 (navegador), tudo em Linux com desenho por software.
