# HUB de Simuladores Industriais

Bancada única para escolher um equipamento simulado, colocá-lo na rede e treinar a integração com o CLP. Inclui aulas de redes, Modbus TCP, EtherNet/IP, PROFINET e IO-Link.

Há duas formas de receber o HUB:

| | Usuário final | Desenvolvedor (você) |
|---|---|---|
| Recebe | um arquivo: `HUB-Simuladores.exe` | esta pasta do projeto |
| Faz | baixa e abre | publica versões novas |
| Configura | nada | só o GitHub, uma vez |

## Para o usuário final

1. Baixe o **`HUB-Simuladores.exe`**. O link fixo sempre entrega a versão mais recente: `https://github.com/SEU-USUARIO/hub-simuladores/releases/latest/download/HUB-Simuladores.exe`.
2. Dê dois cliques nele. Na primeira vez:
   - ele se instala sozinho na pasta do usuário (`%LOCALAPPDATA%\HUB-Simuladores`), sem pedir administrador;
   - cria o atalho **HUB de Simuladores** na Área de Trabalho e no Menu Iniciar;
   - abre o HUB e prepara a rede virtual dos simuladores (o Windows pede permissão uma vez).
3. Nas vezes seguintes, use o atalho.

**Atualizações:** quando o desenvolvedor publica uma versão nova, o HUB mostra ao abrir a mensagem **"Vamos atualizar o seu HUB"**, com o que muda. O usuário clica em **OK, atualizar agora** e em menos de um minuto o HUB volta atualizado, mantendo IPs, configurações e parâmetros salvos. Se clicar em **Depois**, o aviso fica no topo da tela até ele atualizar.

O usuário vê só o uso do HUB (Dispositivos, Rede virtual e Aprender). As funções de desenvolvimento não existem na versão dele.

**Avisos do Windows:** o `.exe` não tem assinatura digital de empresa. Na primeira vez pode aparecer "O Windows protegeu o computador": clique em **Mais informações** > **Executar assim mesmo**. Se o Firewall perguntar, clique em **Permitir acesso**.

**Desinstalar:** feche o HUB, apague a pasta `%LOCALAPPDATA%\HUB-Simuladores` (cole esse endereço na barra do Explorador de Arquivos) e os dois atalhos.

## Para o desenvolvedor (você)

O passo a passo completo, em linguagem simples, está no **GUIA-DO-DESENVOLVEDOR.md**. Na pasta do projeto você usa três arquivos:

| Arquivo | Quando |
|---|---|
| `CONFIGURAR-GITHUB.bat` | uma vez: instala o que faltar, gera a chave de assinatura, guia você pelas telas do GitHub e envia o projeto |
| `HUB-DESENVOLVEDOR.bat` | sempre: abre o HUB com a aba **Desenvolvedor**, onde você aplica o zip que o Claude entregar, testa, ajusta versão e notas e publica no GitHub. Roda sem janela preta (mensagens em `hub.log`); para ver as mensagens ao vivo, rode `HUB-DESENVOLVEDOR.bat janela` |
| `PUBLICAR-VERSAO.bat` | alternativa sem abrir o HUB: arraste o zip em cima dele e ele aplica e publica |

Ao receber uma versão nova, o GitHub Actions (`.github/workflows/publicar.yml`) monta, assina e cria o release `v<versão>` com o `HUB-Simuladores.exe` (para instalações novas), o pacote de atualização e o `versao.json` (para os HUBs instalados). Se o número da versão (`hub/package.json`) não mudou, nada é publicado.

> **Atenção:** perder ou trocar a chave privada (`construir/chave-privada.pem`) quebra a atualização automática dos HUBs já instalados. Guarde uma cópia.

## Simuladores incluídos

| Simulador | Protocolos | IP padrão | Tela |
|---|---|---|---|
| Inversor WEG CFW500 | EtherNet/IP adapter, Modbus TCP servidor | 192.168.100.20 | 8080 |
| Visão Keyence CV-X400 | EtherNet/IP adapter | 192.168.100.21 | 3001 |
| Servomotor WEG SCA06 | EtherNet/IP adapter, Modbus TCP servidor | 192.168.100.22 | 3000 |
| Processo com visão 3D | Modbus TCP cliente | (cliente) | 3000 → 3100 se ocupada |
| Remoto IO-Link TBEN-L | PROFINET device, mestre IO-Link | IP via DCP (CODESYS) | 8081 |
| Robô colaborativo UR5e | Modbus TCP servidor e cliente, EtherNet/IP adapter; Modbus TCP servidor da célula | 192.168.100.26 (robô) e 192.168.100.27 (célula) | 3010 |

O CLP / CODESYS fica em **192.168.100.10**.

O TBEN-L tem dois modos, escolhidos no detalhe do simulador:
- **Demonstração (sem PROFINET):** roda no próprio Windows. Inclui a planta 3D, o mestre IO-Link, o CLP demo e o modo manual.
- **PROFINET real (p-net):** só numa VM Linux com placa host-only, como root. O HUB guarda o endereço da VM, verifica se ela está no ar e abre a tela de lá.

Detalhes no guia do simulador e na aula de PROFINET.

## Adicionar um simulador novo

Leia `modelo-simulador/CONTRATO.md`. Em resumo: uma ficha `simulador.json` (com a ilustração em `"icone"`) e o programa lendo `SIM_HTTP_PORT` e `SIM_IP` (e `SIM_<VARIAVEL>` se precisar).

## Estrutura

No PC do usuário final (`%LOCALAPPDATA%\HUB-Simuladores`):

```
HUB Simuladores.exe   o HUB (Node embutido); as atualizações trocam os arquivos ao lado dele
hub/  simuladores/  rede/  runtime/  canal.json  hub-config.json  backups/
```

Pasta do projeto (desenvolvedor):

```
CONFIGURAR-GITHUB.bat  HUB-DESENVOLVEDOR.bat  PUBLICAR-VERSAO.bat
GUIA-DO-DESENVOLVEDOR.md  README.md  NOVIDADES.md (notas de cada versão, aparecem no HUB)
hub/                  servidor, tela (public/), aulas (aprender/), atualizador, chave-publica.pem
simuladores/          um simulador por pasta, cada um com simulador.json
rede/                 rede-hub.ps1 (Windows) e rede-hub.sh (Linux)
modelo-simulador/     CONTRATO.md (como criar um simulador novo)
construir/            montagem do .exe (construir.js, publicar.js), assistentes (publicacao/), chaves
.github/workflows/    publicação automática (GitHub Actions)
```

Para gerar o `HUB-Simuladores.exe` no seu PC sem passar pelo GitHub: `node construir/construir.js` (sai em `construir/dist/`; essa cópia não procura atualizações).

## Alterações feitas nos simuladores originais

Todas marcadas com `[HUB]` no código. Mantenha nas suas cópias principais:

| Simulador | Alteração |
|---|---|
| CFW500 | o CLP virtual usa o IP do adapter quando o campo está em 127.0.0.1 |
| SCA06 | lê `SIM_HTTP_PORT`, `SIM_IP` e `SIM_MODBUS`; Modbus no IP do adapter; ListIdentity informa o IP certo; CLP virtual usa o IP do adapter |
| Keyence CV-X400 | lê `SIM_HTTP_PORT`; sem `config_cameras.json`, a câmera 1 usa `SIM_IP` |
| Processo com visão 3D | lê `SIM_HTTP_PORT` |
| Robô colaborativo UR5e 1.4.2.1 | `server.js`: lê `SIM_IP`, `SIM_MODBUS` e `SIM_IP_CELULA` (com esse IP, o Modbus da célula escuta nele na porta 502; sem ele, fica na 503 do IP do robô), tela em todas as placas, dados em `data/` (era `dados/`); `src/eip.js`: o CLP virtual sai pelo IP do robô; `public/index.html`: trecho do "Restaurar original", nome no topo ("Robô UR5e") e na aba; `public/js/app.js`, `public/celula.html` e `public/roteiro.html`: mostram o IP e a porta reais da célula; entraram `simulador.json` (com `rede.ipsAdicionais`), `GUIA.md`, `guia/`, `icone.svg`, `INICIAR_SIMULADOR.bat`, `INSTALAR.bat`, `scripts/` (saiu o `iniciar.bat`); nota no topo do `LEIA-ME.md`; ficou de fora o `PASSAGEM-PARA-OUTRO-CLAUDE.md` do zip original; a ficha lista os EDS em `arquivos.eds` e os demais em `arquivos.downloads` |
| Célula robótica 3D guiada por Sistema de Visão 1.3.2.1 | endereços Modbus opcionais (veja abaixo): `modbus-opcional.js`, bloco `[HUB]` no fim do `modbus.js`, uma linha `[HUB]` depois do `new ClienteModbus()` no `server.js` e o item 2 da seção Modbus do `GUIA.md` |
| Sistema de visão CV-X480 (modo avançado) 1.2.0.1 | nome da célula ("guiada por Sistema de Visão") na seção "Ligação com a célula robótica 3D" do GUIA.md |
| Bancada didática Soft-Starter SSW05 | lê `SIM_HTTP_PORT`; com `HUB=1` não abre o navegador; porta padrão 3400 (era 3001); trecho do "Restaurar original" no `index.html`; nome no topo e na aba; `APP_VERSION` e `package.json` em 3.3.1.1; nome no `instrutor.html` e no gráfico (`livechart.js`); porta 3400 no `tests/e2e/smoke.py` e no `tools/LEIA-ME-exe.txt`; .bat no padrão do HUB; ficou de fora o `CLAUDE.md` do zip original |
| Sensor de temperatura PT100 TR66 1.3.1.2 | endereços Modbus opcionais: `src/modbus-opcional.js`, bloco `[HUB]` no fim do `src/modbus.js`, `rede.aviso` no `server.js` e no `public/app.js`, item 4 e tabela de falhas do `GUIA.md`;  `server.js`: porta padrão 3410 (era 3070, que já é do Sistema de Incêndio), configuração do usuário em `data/config.json` (era `config.json`, com migração), IP pré-definido do CLP 192.168.100.10, CLP virtual do Ajuste rápido em 127.0.0.200:502 (reserva: 127.0.0.1:5502), versão e nome nas mensagens; `src/clp-virtual.js`: aceita o endereço; `public/app.js`: mostra o endereço real do CLP virtual; `public/index.html`: trecho do "Restaurar original" e nome na aba; entraram `simulador.json`, `GUIA.md`, `guia/`, `icone.svg`, `docs/` (GVL e programas ST), `INSTALAR.bat`, `INICIAR_SIMULADOR.bat`, `scripts/` (saiu o `iniciar.bat`); nota no topo do `README.md`; nome do cartão com "PT100" (no `simulador.json`, `GUIA.md`, `public/index.html`, mensagem do `server.js`, `.bat` e `scripts/`) |
| Bancada de sensores industriais 1.8.0.1 | chegou pronta para o HUB (ficha, guia, .bat, porta 3360, Restaurar original); ajustes: retirado o gancho de teste `window.__bancada` do `public/js/app.js` e do `bancada-sensores.html` (ganchos de teste não vão no pacote); `icone.svg` novo, com os quatro tipos de sensor; imagens de `guia/` compactadas (de 21 MB para 4,7 MB); versão com o quarto número em `package.json`, `simulador.json` e na página |
| Bancada didática de eletropneumática 1.8.1.1 | chegou pronta para o HUB (ficha, `GUIA.md` com imagens, .bat, porta 3420, hubRestaurar, sem dependências, sem gancho de teste no arquivo montado); único ajuste: o nome do cartão no `simulador.json` passou de "Bancada de eletropneumática" para "Bancada didática de eletropneumática", igual ao título da tela; o `icone.svg` foi redesenhado no HUB (desde a 1.6.0.2); a versão ganhou o 4º dígito em `simulador.json` e `package.json` |
| Unidade hidráulica com painel de comando 1.3.1.1 | chegou pronta para o HUB (ficha, `GUIA.md` com imagens, .bat, porta 3430, hubRestaurar, sem dependências, sem gancho de teste; desde a 1.3.1 é cliente Modbus TCP do CLP do aluno, já com o `modbus-opcional.js` do HUB e CLP de demonstração em 127.0.0.201:502); único ajuste: o `icone.svg`, redesenhado no HUB, e o 4º dígito em `simulador.json` e `package.json` |
| Instrumentação 4–20 mA Smar 1.3.0.1 | chegou pronta para o HUB (ficha, guia com imagens, .bat, porta 3470, hubRestaurar, testes, CLP de teste em 127.0.0.2:502). Ajustes: **endereços Modbus opcionais em parte** (`src/modbus/modbus-opcional.js` + linhas `[HUB]` no `server.js`: `opc`, `opc.zerar()` na conexão, as quatro transações do `ciclo` e `rede.ausentes`; frase no item 8 do `GUIA.md`), `icone.svg` redesenhado no HUB e o 4º dígito em `simulador.json` e `package.json` |
| Válvula de controle com posicionador 1.1.0.1 | chegou pronta para o HUB (ficha, guia com imagens, .bat, hubRestaurar, testes, endereços Modbus opcionais, CLP de demonstração em 127.0.0.77:502). Ajustes: tela na porta **3440** e realidade virtual na **8440** (o pacote vinha na 3460/8460, que são do AMR KMP 600P) no `server.js`, na ficha, nos .bat, no `scripts/`, no `tools/` e no `GUIA.md`; gancho de teste `window.__vr` retirado do fim do `public/js/vr.js`; `icone.svg` redesenhado no HUB; `guia/16-vr-janela.jpg` refeita; `categoria` e linha do fabricante na ficha; 4º dígito em `simulador.json` e `package.json` |
| Laboratório de Comandos e Acionamentos 1.14.0.1 | veio da 1.14.0 (processos industriais em 3D): abre direto na bancada (sem página de início e sem aulas), montagens prontas, realidade virtual do HUB (celular na mesma bancada do PC, mesa de comandos, espelho em janela grande, na bancada, no painel elétrico e dentro da planta do processo) e ícone novo. Tela na porta **3500**, realidade virtual na **8500** |
| Planta piloto de controle PID 1.3.0 | feita dentro do projeto do HUB; os instrumentos usam cópias dos modelos do Smar 4–20 mA, do sensor ultrassônico VEGA e do PT100 TR66 (pasta `src/dev/`): tela na porta **3490**, realidade virtual na **8490**, inversor CFW500 como adapter EtherNet/IP no IP reservado (sugestão 192.168.100.49), instrumentos como cliente Modbus TCP (endereços opcionais) |
| Sensor ultrassônico VEGA 1.3.0.4 | endereços Modbus opcionais: `src/modbus/modbus-opcional.js`, bloco `[HUB]` no fim do `src/modbus/cliente.js`, linha `[HUB]` do aviso no `src/sessoes.js`, teste da seção 3 do `tools/teste.js` e item 4 do `GUIA.md`;  `public/js/app.js`: o IP, a porta e o Unit ID digitados na aba CLP só são substituídos pelos do servidor depois do Conectar (antes voltavam para o IP gravado menos de 1 s depois de sair do campo); Enter no campo conecta; a tarja mostra quando o pedido é recusado; `VERSAO_TELA`, `package.json` e `simulador.json` em 1.3.0.3 |
| Estação de bombeamento TQ-01 0.12.1.7 | endereços Modbus opcionais: `server/modbus-opcional.js` e as quatro funções de leitura e escrita do `server/modbus-client.js` (as originais viraram `...Real`); nota no passo do Slave Device do `GUIA.md`, `docs/guia.md` e `public/guia.html` |
| Sistema de incêndio SP02 2.0.3.6 | endereços Modbus opcionais: `src/modbus-opcional.js`, bloco `[HUB]` no fim do `src/modbus-client.js`, linha `[HUB]` do aviso no `src/session-manager.js`; nota antes do 4A.1 e linha "Endereço errado" nos guias (`GUIA.md`, `docs/guia.md`, `public/guia.html`) |

**Endereços Modbus opcionais (HUB 1.45.0).** Nos simuladores que são cliente Modbus do CLP, o aluno não precisa criar todos os endereços: se o CLP responde exceção 2 ou 3, o simulador descobre uma vez quantos endereços existem naquele bloco, troca só esses, lê 0 nos que faltam e avisa no log. O mesmo `modbus-opcional.js` vai em todos; ao receber versão nova de um deles, copie o arquivo e reaplique o bloco `[HUB]`.

## Assistente do HUB

Botão **Assistente** no canto da tela. Responde pela base de conhecimento e inicia, para e abre os simuladores.

| Peça | Onde fica |
|---|---|
| Base: o que já é texto (GUIA.md, README, LEIA-ME, `docs/*.md`, páginas `.html` de ajuda, programas `.st`, `.csv`, `.txt`, EDS e a ficha) | lido na hora, direto da pasta de cada simulador; o índice se refaz sozinho quando um simulador muda de versão |
| Base: o que estava dentro do código ou em PDF (parâmetros, falhas, exercícios, mapas de E/S, manual da SSW-05, pressostato) | `hub/conhecimento/gerado/`, gerado por `node hub/tools/gerar-conhecimento.js` (precisa do `pdftotext`). **Rode de novo quando chegar versão nova de um simulador** |
| Manual de uso do HUB | `hub/conhecimento/hub/uso-do-hub.md` (escrito à mão) |
| Para que serve cada parâmetro | `hub/conhecimento/curado/cfw500-para-que-serve.md` e `sca06-para-que-serve.md` (escritos à mão, um `## P0xxx – Nome` por parâmetro) |
| Ficha do parâmetro (para que serve, valores, HMI, onde aparece) e menus do VEGA | `hub/lib/parametros.js` (`FAMILIAS` diz quais simuladores têm parâmetros numerados e qual HMI cada um usa) |
| Busca | `hub/lib/conhecimento.js` (BM25 com radicais em português, sem internet) |
| Pedidos, ações e IA opcional | `hub/lib/assistente.js`; tela em `hub/public/js/assistente.js` e `css/assistente.css` |
| Chave da IA | `hub-assistente.json` na raiz, uma chave por provedor; protegido no Git, na publicação e nas atualizações |
| Pacote da IA local | pasta `ia-local/` na raiz do HUB: `OllamaSetup.exe` (guardado depois de baixar) e `modelos/` (manifesto + blobs no formato do Ollama). Se existir, é usado no lugar do download. Gerado pelo botão da engrenagem (`/api/assistente/local/pacote`). Protegido no Git, na publicação e nas atualizações |
| IA local (padrão) | `hub/lib/ollama.js`: no Windows instala o Ollama (`OllamaSetup.exe /SP- /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`, sem administrador), liga (`ollama serve`), baixa o modelo (`/api/pull`) e deixa carregado (`keep_alive`); `comLocal()` no `assistente.js` manda o material da base e a resposta volta aos pedaços (NDJSON). Modelo padrão `qwen3:4b`, com `think: false` |

Para um simulador novo aparecer bem no assistente, basta ele ter um bom `GUIA.md`. Apelidos de busca ("inversor", "servo", "pt100") ficam em `APELIDOS`, no `hub/lib/conhecimento.js`.

## Pontos de atenção

- **CODESYS:** desmarque *Ajustar configurações do sistema operacional* no dispositivo Ethernet, senão ele apaga os IPs dos simuladores. Use T→O ponto a ponto (multicast não circula na placa virtual).
- **Placas antigas:** o `CFW500-Rede` e o `SIM_VISAO`, criados pelos .bat de cada simulador, usam a mesma faixa. Use *Migrar redes antigas* na aba Rede e não rode mais aqueles .bat.
- **Keyence:** programas criados ou editados na câmera não são gravados em disco; voltam ao padrão (041 e 042) ao reiniciar.
- **SCA06:** o CLP virtual pode dar timeout se for acionado no primeiro segundo depois de iniciar; com o uso normal da tela, conecta.

## O que ainda precisa de teste no Windows

Testado aqui:
- o caminho do usuário final, com o mesmo mecanismo do `.exe` (versão para Linux): baixar, abrir, instalar sozinho em 4 s, abrir o HUB sem assistente, rodar simuladores sem Node no PC e, na abertura seguinte, receber uma versão nova sozinho;
- o `.exe` do Windows gerado com o `node.exe` oficial: ícone, versão e o HUB embutido;
- a atualização com dados preservados e a recusa de pacotes alterados ou assinados por outra chave;
- os assistentes do desenvolvedor, com um repositório local no lugar do GitHub.

Falta testar no seu ambiente:
- **No Windows:** abrir o `.exe`, os atalhos, a permissão para a rede virtual, o reinício após a atualização e a janela do Edge.
- **No GitHub:** o login, o workflow em si e o caminho com token para repositório privado.
