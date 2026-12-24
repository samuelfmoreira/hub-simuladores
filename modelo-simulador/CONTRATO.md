# Contrato do HUB

> O que um simulador precisa ter para entrar na bancada, rodar junto com os outros e ser atualizado por .zip.

## Resumo

Um simulador do HUB é uma pasta com:

| Item | Obrigatório | Para que serve |
|---|---|---|
| `package.json` | sim | nome do pacote (identifica o simulador nas atualizações), versão, dependências |
| `simulador.json` | recomendado | a ficha: nome, protocolos, porta da tela, IP, portas, EDS, guia |
| `server.js` (ou outro) | sim | o programa; deve ler as variáveis abaixo |
| `README.md` | recomendado | o guia que aparece no botão *Guia* |
| arquivo `.eds` | se for EtherNet/IP | aparece em *Arquivos para o CLP* |

## Variáveis que o HUB envia

Ao iniciar o simulador, o HUB define estas variáveis de ambiente:

| Variável | Exemplo | O simulador deve |
|---|---|---|
| `HUB` | `1` | saber que foi iniciado pelo HUB (opcional) |
| `SIM_HTTP_PORT` | `8080` | abrir a tela nesta porta |
| `SIM_IP` | `192.168.100.20` ou `0.0.0.0` | prender os servidores (EtherNet/IP, Modbus...) neste IP |
| `SIM_<VARIAVEL>` | `SIM_MODBUS=502` | uma para cada item de `variaveis` da ficha |

O jeito mais simples de seguir o contrato:

```
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT) || 3000;
const IP = process.env.SIM_IP || '0.0.0.0';
const PORTA_MODBUS = Number(process.env.SIM_MODBUS) || 502;

servidorWeb.listen(PORTA_WEB);
servidorModbus.listen(PORTA_MODBUS, IP);
```

Se preferir argumentos de linha de comando, use marcadores na ficha: `"args": ["server.js", "--ip", "{ip}", "--http", "{http}"]`. O HUB troca `{ip}`, `{http}` e `{nome-da-variavel}` pelos valores.

> **Atenção:** tudo que for servidor (EtherNet/IP, Modbus TCP, outro protocolo) precisa escutar em `SIM_IP`, e não em `0.0.0.0` fixo. É isso que permite vários equipamentos com a mesma porta no mesmo PC. A tela web pode escutar em todas as placas.

Também ajuda:

- escrever as mensagens no console (`console.log`): elas aparecem em *Mensagens do simulador*;
- gravar dados do usuário numa pasta `data/` e listar essa pasta em `preservarAoAtualizar`;
- se o simulador tiver um "CLP virtual" interno, conectar no `SIM_IP` em vez de `127.0.0.1`.

## Restaurar original

Todo cartão tem o botão **Restaurar original**, que volta o simulador ao estado de quando foi instalado. Ele para o simulador, **apaga os itens de `preservarAoAtualizar`** (só dentro da pasta do simulador), devolve IP, porta, modo e endereço remoto ao padrão e inicia de novo se estava rodando. Para funcionar:

- grave **todos** os dados do usuário (parâmetros, configurações, sessões) em itens listados em `preservarAoAtualizar`, e recrie a pasta ao gravar (`fs.mkdirSync(..., { recursive: true })`);
- não deixe arquivos de fábrica dentro desses itens: eles são apagados;
- se a tela guarda coisas no navegador (localStorage), ponha este trecho como **primeiro script** do `<head>`. Na primeira abertura depois de restaurar, o HUB abre a tela com `?hubRestaurar=1`:

```
<script>try { var u = new URL(location.href); if (u.searchParams.has('hubRestaurar')) { localStorage.clear(); sessionStorage.clear(); u.searchParams.delete('hubRestaurar'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}</script>
```

## A ficha `simulador.json`

```
{
  "id": "meu-equipamento",
  "nome": "Fabricante Modelo",
  "fabricante": "Fabricante",
  "tipo": "Inversor de frequência",
  "versao": "1.0.0",
  "descricao": "Uma ou duas frases sobre o que o simulador faz.",
  "protocolos": ["Modbus TCP"],
  "papel": "Servidor Modbus TCP",
  "iniciar": { "comando": "node", "args": ["server.js"] },
  "web": { "porta": 3200, "caminho": "/" },
  "rede": {
    "precisaIp": true,
    "ipSugerido": "192.168.100.30",
    "portas": [ { "proto": "tcp", "porta": "{modbus}", "uso": "Modbus TCP" } ],
    "seSemIp": { "modbus": 5021 }
  },
  "variaveis": { "modbus": 502 },
  "arquivos": { "guia": "README.md", "eds": [] },
  "preservarAoAtualizar": ["data/"],
  "aprender": ["modbus-tcp"],
  "cor": "#2C6CB0",
  "icone": "inversor"
}
```

| Campo | Explicação |
|---|---|
| `id` | identificador único, sem espaços; não mude depois de publicar |
| `iniciar` | comando e argumentos; `"node"` usa o Node do HUB (inclusive no executável) |
| `web.porta` | porta preferida da tela; se estiver ocupada, o HUB escolhe outra e avisa |
| `rede.precisaIp` | `true` para quem atende conexões (adapter, servidor); `false` para cliente |
| `rede.ipSugerido` | IP padrão na rede virtual; use a faixa 192.168.100.20 a .99 |
| `rede.portas` | portas que o simulador abre; o HUB verifica conflitos antes de iniciar |
| `rede.descricaoIp` | opcional, para quem não usa IP do HUB: texto mostrado no lugar do IP (ex.: "IP gravado pelo CLP via DCP") |
| `rede.seSemIp` | valores de variáveis quando não houver IP próprio (ex.: Modbus 502 → 5020) |
| `rede.ipsAdicionais` | opcional, para o simulador que tem mais de um equipamento na rede: lista de `{ "ip", "papel", "variavel", "semIp" }`. A aba Rede lista e cria cada IP. Ao iniciar, o HUB envia `SIM_<VARIAVEL>` com o IP **só se ele existir no PC**; se não existir, a variável não vai e o texto de `semIp` aparece como aviso no registro. Ex.: a célula do UR5e, `ip_celula` → `SIM_IP_CELULA` |
| `variaveis` | valores padrão enviados como `SIM_<NOME>` |
| `preservarAoAtualizar` | arquivos e pastas mantidos ao importar uma versão nova |
| `aprender` | aulas relacionadas, pelo id (`modbus-tcp`, `ethernetip-cip`, `arquivo-eds`, `redes-ip`, `diagnostico`) |
| `cor` | cor de destaque do cartão e da ilustração |
| `ordem` | opcional: posição do cartão em Dispositivos (menor primeiro). Sem o campo vale 100, e os empates seguem o nome da pasta. Ex.: o Sistema de Incêndio usa 900 para ficar por último |
| `modos` | opcional: jeitos de iniciar, escolhidos na tela. Lista de `{ "id", "nome", "args", "plataformas": ["win32", "linux"], "requerRoot", "observacao" }`. Modos de outro sistema aparecem desativados. Ex.: TBEN-L com "Demonstração" e "PROFINET real" |
| `remoto` | opcional: instância rodando em outra máquina (ex.: VM Linux). `{ "titulo", "texto", "urlPadrao" }`; o HUB guarda o endereço, verifica se está no ar e abre a tela |
| `icone` | desenho do cartão: o nome de um arquivo `.png`/`.svg` da pasta do simulador (ex.: `"icone.png"`, fundo transparente; o CFW500 e o SCA06 usam o desenho da própria tela) ou uma ilustração do HUB: `inversor`, `servo`, `visao` (controlador com câmera), `processo`, `remoto-io` (bloco de I/O IP67), `modbus`, `clp`, `ihm`, `robo`, `sensor`, `generico`. Sem o campo, o HUB escolhe pelo `tipo`. O arquivo é mantido nas atualizações por .zip |

## IPs já usados

| IP | Equipamento |
|---|---|
| 192.168.100.10 | CLP / CODESYS |
| 192.168.100.20 | CFW500 |
| 192.168.100.21 | Keyence CV-X400, modo básico (câmera 1) |
| 192.168.100.22 | SCA06 |
| 192.168.100.23 | TBEN-L (EtherNet/IP) |
| 192.168.100.24 | Scanner de segurança Keyence SZ-V (EtherNet/IP + Modbus TCP das E/S da célula, porta 502) |
| 192.168.100.25 | Keyence CV-X480, modo avançado (câmera 1; câmeras extras pedem IPs extras) |
| 192.168.100.26 | Robô colaborativo UR5e (Modbus TCP na 502 + EtherNet/IP) |
| 192.168.100.27 | Célula do UR5e: Modbus TCP na 502 das esteiras, máquina e sensores (IP adicional do mesmo simulador) |
| 192.168.100.30 | Robô industrial KUKA KR AGILUS (EtherNet/IP + Modbus TCP na 502) |
| 192.168.100.31 | Robô Yaskawa GP25 · solda MAG (EtherNet/IP + Modbus TCP na 502) |
| 192.168.100.40 | Robô SCARA Omron i4L (robô em EtherNet/IP + processo em Modbus TCP na 502) |
| — | Sistema de Incêndio + Soft SSW-05: cliente Modbus TCP, não ocupa IP (conecta no CLP) |
| — | Bancada didática WEG CFW500 e Bancada didática Soft-Starter SSW05: sem CLP e sem rede, não ocupam IP |
| — | Válvula de controle com posicionador: cliente Modbus TCP, não ocupa IP (conecta no CLP) |
| — | Estação de bombeamento TQ-01: cliente OPC UA, não ocupa IP (conecta no CLP, porta 4840) |

## Publicar e atualizar

1. Compacte a pasta do simulador num .zip (sem `node_modules` e sem `data/`).
2. No HUB: *Adicionar e atualizar*, solte o .zip.
3. Mesmo `id` (ou mesmo `name` no `package.json`): vira atualização, com backup. Caso contrário, entra como simulador novo.

## Mapa de portas (nenhuma se repete)

Cada simulador tem a **sua** porta de tela, a mesma dentro e fora do HUB. **O Modbus TCP usa sempre a porta 502**, a
padrão do protocolo. Para vários servidores Modbus conviverem na 502, cada um fica num **endereço próprio**: os
equipamentos no IP deles da rede virtual (192.168.100.x), o CODESYS em 192.168.100.10, e os CLPs de teste e
demonstração internos num endereço de loopback só deles (127.0.0.x, que o Windows trata como "este PC"). Se o Windows
recusar o endereço de loopback, o CLP de teste volta para 127.0.0.1 numa porta alternativa e avisa no log.

| Simulador | Tela | CLP de teste interno (Modbus 502) |
|---|---|---|
| HUB | 4000 (telas alternativas: 3100–3299) | — |
| Processo com visão 3D | 3000 | — (cliente Modbus TCP: conecta na 502 do CLP). **8000**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Keyence CV-X400 (modo básico) | 3001 | — |
| Keyence CV-X480 (modo avançado) | 3061 | — |
| Célula robótica 3D guiada por Sistema de Visão | 3062 | — (CLP virtual dentro do processo; o `TESTAR.bat` abre um CLP de teste na 502). **8062**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Robô colaborativo UR5e | 3010 | — (CLP virtual dentro do processo, por EtherNet/IP; Modbus próprio na 502 do IP .26; sem a rede virtual, 5020). **8010**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Estação de bombeamento | 3050 | 127.0.0.50 (OPC UA de demonstração: 127.0.0.1:4841–4850; a 4840 é do CODESYS). **8050**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Servomotor SCA06 | 3060 | IHM: 127.0.0.60. **8060**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Sistema de Incêndio | 3070 (fora do HUB, alternativas 3071–3099) | 127.0.0.100 a .149 (um por sessão). **8070**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Scanner de segurança Keyence SZ-V | 3240 | — (Modbus próprio na 502 do IP .24; sem a rede virtual, 5020). **8240**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Sensor ultrassônico VEGA | 3320 | 127.0.0.150 a .199 (um por sessão). **8320**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Bancada didática WEG CFW500 | 3053 | **8053**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Bancada didática Soft-Starter SSW05 | 3400 | — (sem CLP e sem rede industrial). **8400**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Bancada de sensores industriais | 3360 | **8360**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Sensor de temperatura PT100 TR66 | 3410 | 127.0.0.200 (CLP virtual do Ajuste rápido; reserva: 127.0.0.1:5502). **8410**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Inversor CFW500 | 8080 | — (CLP de teste à parte: `tools/clp-modbus-teste.js`). **13080**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Remoto TBEN-L | 8081 | — (CLP demo dentro do processo). **13081**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Bancada didática de eletropneumática | 3420 | **8420**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Unidade hidráulica com painel de comando | 3430 | 127.0.0.201 (CLP de demonstração; reserva 127.0.0.1:5503 a 5512). **8430**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Válvula de controle com posicionador | 3440 | 127.0.0.77 (CLP de demonstração; reserva 127.0.0.1:15020). **8440**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Instrumentação 4–20 mA Smar | 3470 | 127.0.0.2 (CLP de teste interno; reserva 127.0.0.1:5020). **8470**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Robô industrial KUKA KR AGILUS | 3300 | — (CLP virtual dentro do processo; Modbus próprio na 502 do IP .30; sem a rede virtual, 5020). **8300**: realidade virtual no celular (HTTPS, porta da tela + 5000, em todas as placas) |
| Robô Yaskawa GP25 · solda MAG | 3310 | — (CLP virtual dentro do processo; Modbus próprio na 502 do IP .31; sem a rede virtual, 5020). **8310**: realidade virtual no celular (HTTPS, porta da tela + 5000, em todas as placas) |
| AMR KMP 600P com KUKA.AMR Fleet | 3460 | 127.0.0.46:502 (CLP de demonstração; reserva 127.0.0.1:1502 a 1506). **8460**: realidade virtual no celular (HTTPS, porta da tela + 5000) |
| Robô SCARA Omron i4L | 3480 | — (CLP virtual dentro do processo; Modbus próprio na 502 do IP .40; sem a rede virtual, 5020). **8480**: realidade virtual no celular (HTTPS, porta da tela + 5000) |

Simulador novo: porta de tela livre nesta tabela (de preferência entre 3401 e 3999) e, se tiver CLP de teste Modbus,
um bloco de loopback livre que não cruze com os de cima (ex.: 127.0.0.201 a .229), sempre na porta 502. Ao adicionar um simulador cuja porta de tela já é de
outro, o HUB avisa.
