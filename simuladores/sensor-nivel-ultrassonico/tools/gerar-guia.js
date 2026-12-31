'use strict';
// Gera o GUIA.md a partir das fontes do simulador (tabela de variáveis, parâmetros, programas ST e números do núcleo),
// para o guia nunca divergir do código. Rode com: node tools/gerar-guia.js
const fs = require('fs');
const path = require('path');
const { Nucleo, PARAMETROS, brutoDe, SENSOR, TEMPO_SEM_ECO } = require('../src/nucleo');
const TG = require('../src/tags');
const { LIMITES } = require('../src/modbus/programa-demo');
const { REDE, MAX_SESSOES } = require('../src/sessoes');

(async () => {
const { arvore } = await import('../public/js/modulo-ajuste.mjs');
const { MISSOES } = await import('../public/js/missoes.mjs');
const raiz = path.join(__dirname, '..');
const st = (n) => fs.readFileSync(path.join(raiz, 'docs', n), 'utf8').trim();
const v = (x, n = 2) => Number(x).toFixed(n).replace('.', ',').replace('-', '−');
const rodar = (n, s) => { for (let t = 0; t < s; t += 0.002) n.passo(0.002); };
const medir = (prep) => { const n = new Nucleo(); prep(n); rodar(n, 6); return n; };
const C = (tipo, a, b) => (n) => n.comando(tipo === 'proc' ? { tipo, campo: a, v: b } : { tipo: 'param', id: a, v: b });

// ---- tabelas geradas
const tabTags = ['| Variável | Sentido | Tipo | Tabela Modbus | Endereço | Clássico | CODESYS | Escala | O que é |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |']
  .concat(TG.tabelaDocs().map((t) => `| \`${t.nome}\` | ${t.sentido} | ${t.tipo} | ${t.tabela} (${t.fc}) | ${t.endereco} | ${t.classico} | \`${t.codesys}\` | ${t.escala === 1 ? '1' : '× ' + t.escala} | ${t.desc} |`)).join('\n');
const valPar = (p, x) => (p.opcoes ? (p.opcoes[x] || '(vazio)') : `${v(x, p.dec)} ${p.un}`.trim());
const tabPar = ['| Menu | Parâmetro | No simulador | Depois do Reset | Faixa ou opções | O que faz |', '| --- | --- | --- | --- | --- | --- |']
  .concat(PARAMETROS.map((p) => `| ${p.menu} | ${p.nome} | ${valPar(p, p.padrao)} | ${'reset' in p ? valPar(p, p.reset) : 'não muda'} | ${p.opcoes ? p.opcoes.map((o) => o || '(sem unidade)').join(' · ') : `${v(p.min, p.dec)} a ${v(p.max, p.dec)} ${p.un}`} | ${p.faz} |`)).join('\n');
const tabMenus = ['| Nº | No visor (português) | No visor (inglês) |', '| --- | --- | --- |']
  .concat(arvore().flatMap((m) => [`| **${m.num}** | **${m.pt}** | **${m.en}** |`].concat(m.filhos.map((f) => `| ${f.num} | ${f.pt} | ${f.en} |`)))).join('\n');
const linhasRef = [0, 0.25, 0.5, 1.0, 1.25, 2.0, 2.25, 2.5].map((L) => {
  const n = medir(C('proc', 'nivel', L)); const pct = L / 2.5 * 100, mA = 4 + 16 * pct / 100;
  return `| ${v(L, 2)} m | ${v(3 - L, 2)} m | ${v(n.m.tof, 2)} ms | ${v(pct, 0)} % | ${v(mA, 2)} mA | ${brutoDe(mA)} |`;
});
const tabRef = ['| Nível real | Distância D | Tempo de voo | Nível | Corrente | `LT01_Bruto` |', '| --- | --- | --- | --- | --- | --- |'].concat(linhasRef).join('\n');

// ---- números conferidos no núcleo
const nFalso = medir((n) => { C('proc', 'nivel', 0.8)(n); C('proc', 'obstaculo', 1)(n); });
const nFalsoOk = medir((n) => { C('proc', 'nivel', 0.8)(n); C('proc', 'obstaculo', 1)(n); C('par', 'supressao', 1)(n); });
const nTemp = medir((n) => { C('proc', 'temp', 50)(n); C('par', 'correcaoTemp', 0)(n); });
const nZona = medir(C('proc', 'nivel', 2.85));
const nEspuma = medir(C('proc', 'espuma', 95));
const nCabo = medir(C('proc', 'cabo', 1));
const n22 = medir((n) => { C('proc', 'espuma', 95)(n); C('par', 'modoFalha', 3)(n); });
// ---- realidade virtual: os pontos de observação lidos do próprio vr.js (o guia nunca diverge da página do celular)
const fonteVR = fs.readFileSync(path.join(raiz, 'public', 'js', 'vr.js'), 'utf8');
const PONTOS_VR = new Function('ROOF_Y', 'return ' + fonteVR.match(/const PONTOS = (\[[\s\S]*?\n\]);/)[1])(0.30 + 3.05);
const MEXE = { entrada: 'Abrir e fechar a válvula de entrada (olhando o volante)', saida: 'Abrir e fechar a válvula de saída (olhando o volante)', transmissor: 'Visor ampliado, teclas ESC, +, ->, OK e o cabo do laço' };
const tabPontos = ['| Nº | Ponto de observação | Altura dos olhos | O que se faz ali |', '| --- | --- | --- | --- |']
  .concat(PONTOS_VR.map((p, i) => `| ${i + 1} | ${p.nome} | ${p.alt ? v(p.alt, 2) + ' m' + (p.alt > 3 ? ' (na plataforma do teto)' : p.alt < 1.2 ? ' (agachado)' : '') : '1,65 m (de pé, ajustável)'} | ${p.mexe ? MEXE[p.mexe] : 'Só observar'} |`)).join('\n');
const PORTA_VR = 3320 + 5000;
const cargaEnvio = 1000 / REDE.escritaMs + 1000 / REDE.sincMs;
const cargaMax = (1000 / REDE.leituraMs) * 2 + cargaEnvio;

const guia = `# Sensor ultrassônico VEGA: guia passo a passo

Um tanque com transmissor ultrassônico de nível (dados do VEGASON 61) que entrega 4–20 mA. No CLP você recebe a contagem do nível, faz a escala e programa os alarmes.

## Para quem é

Para quem vai **programar o CLP**. O processo foi feito enxuto de propósito: **uma variável**, a entrada analógica do nível. Não há bomba nem válvula para comandar: você mexe no nível pela Bancada do simulador e o seu programa lê, calcula e sinaliza.

Onde os alarmes aparecem é escolha sua. Você pode tratá-los só dentro do CLP, ou ligar o **retorno do CLP** e ver cinco sinaleiros e uma IHM no painel 3D do simulador, comandados pelo seu programa.

O simulador também funciona **sem CLP**, para a aula sobre o sensor: tempo de voo, zona morta, eco falso, temperatura e espuma.

![Tela do simulador com o CLP de demonstração ligado](guia/tela-geral.png)

## O processo em uma página

| Elemento | O que faz | Sinal | Variável |
| --- | --- | --- | --- |
| Tanque TQ-01 | 3,00 m do sensor até o fundo; 100 % calibrado em 2,50 m | — | — |
| Transmissor LT-01 | Mede a distância até o líquido por ultrassom e entrega corrente | 4–20 mA, 2 fios | \`LT01_Bruto\` |
| Cartão analógico do CLP | Converte a corrente em contagem de 15 bits | 0–32767 | \`%IW0\` |
| Sinaleiros H1 a H5 (opcional) | Acendem com o que o seu programa mandar | 5 saídas digitais | \`LALL_01\`, \`LAL_01\`, \`LAH_01\`, \`LAHH_01\`, \`Falha_LT01\` |
| IHM do painel | Sem retorno: mostra o valor enviado pelo transmissor. Com retorno: o nível que o seu programa calculou | registrador | \`Nivel_Pct\` (opcional) |

Números que valem decorar:

- **4 mA = 0 = 0 %** e **20 mA = 32767 = 100 %**.
- **3,8 mA = −410**: abaixo disso é falha do transmissor ou cabo rompido, não é tanque vazio.
- **Cabo rompido = 0 mA = −8192**.
- Zona morta do sensor: **0,25 m**. Feixe: **11°**. Velocidade do som a 20 °C: **343,4 m/s**.

## Como o sinal viaja

![Cadeia do sinal, do tanque ao painel](guia/cadeia-sinal.svg)

Com 1,000 m no tanque: o sensor mede 2,000 m de distância (tempo de voo de ${v(medir(C('proc', 'nivel', 1)).m.tof, 2)} ms), a calibração transforma em 40,0 %, a saída vai a 10,40 mA e o cartão analógico entrega **13107** em \`%IW0\`. O seu programa desfaz a conta (13107 ÷ 32767 × 100 = 40,0 %). Se o retorno do CLP estiver ligado, ele devolve 4000 em \`%QW0\`, porque o \`Nivel_Pct\` viaja multiplicado por 100.

Duas pegadinhas de campo que o simulador reproduz:

1. **22 mA não é detectável neste cartão.** O A/D satura em 32767 com 20 mA. Se o modo de falha do transmissor for 22 mA (ou 20,5 mA), o CLP lê 32767 e conclui "tanque cheio". Por isso o modo de falha de fábrica, **< 3,6 mA**, é o seguro aqui: ele dá ${nEspuma.m.bruto}, bem abaixo de −410.
2. **Nível baixo não é falha.** Tanque vazio dá 0, nunca um número negativo grande. Só trate como falha o que estiver abaixo de −410.

## Mapa de dados

O simulador é o **cliente** Modbus TCP e o CLP é o **servidor**. Uma variável por sinal, sem vetores. Cada tabela Modbus conta a partir de 0.

${tabTags}

Só a primeira linha é obrigatória. As outras seis são o **retorno do CLP**, que você liga ou desliga na aba CLP (veja a próxima seção).

## Sinaleiros no painel: o retorno do CLP (opcional)

Na aba **CLP** há a chave **Sinaleiros no painel (retorno do CLP)**. Ela vale só para a sua sessão e fica gravada.

| Chave | O que o simulador faz | O que o CLP precisa ter | No painel 3D |
| --- | --- | --- | --- |
| Desligada (padrão) | Só escreve o \`LT01_Bruto\`. Não lê nada | 1 holding register | Sem sinaleiros. A IHM mostra o valor que o transmissor envia (%, mA e contagem) |
| Ligada | Escreve o \`LT01_Bruto\` e lê os 5 sinaleiros e o \`Nivel_Pct\` | 1 holding, 1 input register e 8 discrete inputs | Cinco sinaleiros, e a IHM passa a mostrar o \`Nivel_Pct\` calculado pelo seu programa |

Use desligada quando os alarmes ficam só no CLP (lâmpadas na visualização do CODESYS, por exemplo). Use ligada quando quiser ver o resultado no painel do simulador ou cumprir as missões de alarme. O botão **Ligar CLP de demonstração** liga a chave sozinho.

## Parametrizar pelo módulo do transmissor

Na aba **Bancada** fica o **módulo de visualização e configuração**, com o visor e as quatro teclas do aparelho. Os menus, os números e os nomes seguem o plano de menus do guia rápido do VEGASON 61 (51852-PT) e o capítulo 6 do manual (28775).

![Módulo na tela de medição](guia/modulo-medicao.png)

| Tecla | Na tela de medição | Num menu | Editando um valor |
| --- | --- | --- | --- |
| **[OK]** | Abre o menu principal | Entra no item; num parâmetro, começa a edição | Salva o valor |
| **[->]** | Troca a apresentação do valor | Vai para o próximo item | Vai para a próxima casa |
| **[+]** | — | — | Muda o dígito ou a opção |
| **[ESC]** | — | Volta um nível | Cancela sem salvar |

Valor que não for confirmado com [OK] não é salvo. Segurar [+] ou [->] por mais de 1 s muda continuamente. Depois de 60 minutos sem tecla, o visor volta sozinho para a tela de medição.

O mesmo módulo está na tampa do sensor, na cena 3D. Clique em **Câmera → Visor** (ou no quadro de detalhe do sensor, no canto) e use as teclas com o mouse, direto no aparelho. É a mesma tela da Bancada: o que você faz em um aparece no outro.

![O módulo na tampa do sensor, na cena 3D](guia/visor-3d.png)

### Calibrar (menus 1.1 e 1.2)

![Calibrar mín. em edição](guia/modulo-calibrar.png)

1. [OK] abre o menu principal. Com **Ajuste básico** marcado, [OK] de novo: aparece **1.1 Calibrar mín.**
2. [OK] começa a edição da porcentagem. [->] escolhe a casa, [+] muda o dígito, [OK] salva. O cursor passa para a distância.
3. Digite a distância em m(d) do sensor até o fundo (tanque vazio) e salve com [OK]. No TQ-01: **0.00 % = 3.000 m(d)**.
4. [->] vai para **1.2 Calibração Máx.** Repita: **100.00 % = 0.500 m(d)**. O nível máximo tem de ficar abaixo da zona morta (0,25 m).

A linha pequena embaixo, à direita, é a distância que o sensor está medindo agora. O nível atual não interfere: a calibração pode ser feita com o tanque vazio.

### Supressão de sinais falsos (menu 4.1)

1. Menu principal → **Serviço** → [OK]: aparece **4.1 Supressão de sinais de interferência**, "Alterar agora?".
2. [OK] → **Criar novo** → [OK].
3. Digite a **distância real** do sensor até a superfície do produto e confirme com [OK].

Todos os ecos que estiverem antes dessa distância são gravados como falsos. Faça com o nível baixo. **Cuidado:** o visor sugere a distância que o sensor está medindo, e com um obstáculo no feixe esse valor já é o do obstáculo. Se você informar uma distância grande demais, o próprio nível é gravado como sinal falso e a medição se perde (E013). Para desfazer: 4.1 → **Apagar**.

### Saída de corrente (menu 4.3)

![Saída de corrente](guia/modulo-corrente.png)

[OK] percorre os quatro campos, um de cada vez: curva característica (4-20 ou 20-4 mA), modo de falha (Manter valor, 20.5 mA, 22 mA, < 3.6 mA), corrente mínima (3.8 ou 4 mA) e corrente máxima (20 ou 20.5 mA).

### Simulação (menu 4.4)

![Simulação em curso](guia/modulo-simulacao.png)

Força a saída para testar o laço e a escala no CLP sem mexer no processo. [OK] em "Iniciar a simulação?", escolha **Percentual** ou **Corrente**, ajuste o valor e confirme. Com 50 %, o transmissor manda 12,00 mA e o CLP lê ${brutoDe(12)}. [ESC] encerra. Sem tecla por 10 minutos, ela termina sozinha.

### Reset (menu 4.5)

"Selecionar reset?" → **Reset**, **Ajuste de fábrica** ou **Indicador de valor de pico** → confirmar. O Reset devolve a calibração para **0 % = 5,000 m(d)** e **100 % = 0,000 m(d)**: o tanque passa a indicar um nível errado e precisa ser calibrado de novo. Idioma, iluminação e modo HART não mudam.

### Diagnóstico (menus 3.1 a 3.4)

![Curva do eco no visor](guia/modulo-curva.png)

Valores de pico (distância e temperatura mínimas e máximas), segurança de medição em dB com o status do dispositivo, e a curva do eco ou a curva de sinais falsos, escolhida em 3.3.

### Plano de menus

${tabMenus}

### Lista de parâmetros

"No simulador" é o valor com que a sessão começa, já comissionada para o TQ-01. "Depois do Reset" é a tabela do manual.

${tabPar}

Se a calibração mín. e a máx. ficarem a menos de 10 mm uma da outra, o transmissor acusa **E017** (faixa de calibração muito pequena).

Para ir rápido em aula, a seção **Ajuste rápido (atalho do instrutor)** tem os principais parâmetros em campos diretos, sem passar pelos menus.

## Escalonamento na prática

![Corrente, contagem e porcentagem](guia/escala.png)

A conta do cartão analógico (feita pelo simulador):

\`\`\`
LT01_Bruto = (I − 4) ÷ 16 × 32767
\`\`\`

A conta do seu programa:

\`\`\`
rPct := INT_TO_REAL(GVL_SIM.LT01_Bruto) / 32767.0 * 100.0;
\`\`\`

Tabela de referência, conferida no simulador a 20 °C:

${tabRef}

Fora da faixa: 3,55 mA (modo de falha < 3,6 mA) = **${brutoDe(3.55)}**; 3,8 mA = **${brutoDe(3.8)}**; 0 mA = **${brutoDe(0)}**; 20,5 mA e 22 mA = **32767** (saturado).

## Alarmes com histerese

![Enchendo e esvaziando o tanque com o programa de referência](guia/alarmes.png)

| Alarme | Liga | Desliga | Sinaleiro |
| --- | --- | --- | --- |
| \`LAHH_01\` muito alto | ≥ ${LIMITES.HH} % | < ${LIMITES.HH - LIMITES.histerese} % | H4 |
| \`LAH_01\` alto | ≥ ${LIMITES.H} % | < ${LIMITES.H - LIMITES.histerese} % | H3 |
| \`LAL_01\` baixo | ≤ ${LIMITES.L} % | > ${LIMITES.L + LIMITES.histerese} % | H2 |
| \`LALL_01\` muito baixo | ≤ ${LIMITES.LL} % | > ${LIMITES.LL + LIMITES.histerese} % | H1 |

Sem a histerese de ${LIMITES.histerese} %, o alarme fica piscando quando o nível para em cima do limite. No gráfico, o tanque enche e esvazia a 0,10 m/s: o LAH liga em 80,2 % e só desliga em 77,8 %.

## Falhas: perda de eco e cabo rompido

![Corrente e Falha_LT01 durante a perda de eco e o cabo rompido](guia/falhas.png)

| Situação | O que o transmissor faz | O que chega no CLP | O que o programa deve fazer |
| --- | --- | --- | --- |
| Espuma densa (eco abaixo do limiar) | Segura o último valor por ${TEMPO_SEM_ECO} s e depois mostra **E013** | ${v(nEspuma.m.mA, 2)} mA = ${nEspuma.m.bruto} | \`Falha_LT01\` = 1, alarmes de nível apagados |
| Cabo do laço rompido | Apaga (dois fios: sem laço, sem alimentação) | 0 mA = ${nCabo.m.bruto} | \`Falha_LT01\` = 1 |
| Modo de falha em 22 mA, sem eco | Mostra E013 e manda 22 mA | ${n22.m.bruto} (saturado) | Não há como detectar: evite este modo neste cartão |

![Curva de eco e conta do transmissor em E013](guia/perda-de-eco.png)

## Como o sensor se comporta

| Situação na Bancada | O que acontece | O que o CLP enxerga |
| --- | --- | --- |
| Nível 0,80 m com obstáculo no feixe | O eco do tubo (a 1,20 m) chega antes: indicação presa em ${v(nFalso.nivelIndicado(), 2)} m | ${v(nFalso.pctIndicado(), 0)} % fixos, sem falha. O CLP não tem como saber |
| O mesmo, com supressão de sinal falso | O limiar cobre o eco fixo: volta a ${v(nFalsoOk.nivelIndicado(), 2)} m | ${v(nFalsoOk.pctIndicado(), 0)} % |
| 50 °C com a correção de temperatura desligada | Distância sai 5 % menor: erro de +${v((nTemp.nivelIndicado() - 1) * 1000, 0)} mm com 1,00 m reais | ${v(nTemp.pctIndicado(), 1)} % em vez de 40,0 % |
| Nível 2,85 m (dentro da zona morta) | O eco some no pulso de emissão e o sensor agarra o 2º eco: indica ${v(nZona.nivelIndicado(), 2)} m | ${v(Math.min(100, nZona.pctIndicado()), 0)} % com o tanque quase transbordando |

![Eco falso: o obstáculo responde antes do líquido](guia/eco-falso.png)

Este é o motivo de a proteção contra transbordo usar uma chave de nível separada e de o 100 % ficar abaixo da zona morta.

## Parte 1: abrir o simulador e entrar na sua sessão

1. No HUB: **Dispositivos** → **Sensor ultrassônico VEGA** → **Iniciar**. Fora do HUB: clique duas vezes em \`INICIAR_SIMULADOR.bat\`.
2. A tela abre direto, sem pedir nada: cada navegador ganha sozinho uma sessão própria (Bancada 1, Bancada 2...), que fica lembrada nele.
3. Para dar um nome à sessão, trocar de sessão ou excluir uma, clique no chip **Sessão**, no topo.

![Janela do chip Sessão: renomear, criar outra ou trocar](guia/sessao.png)

**Vários alunos:** o professor inicia o simulador em um PC e os alunos abrem pelo navegador, no endereço que aparece na janela do simulador e no rodapé da tela de sessões (por exemplo \`http://192.168.0.15:3320\`). Cada navegador entra na sua sessão: o tanque, o transmissor e a conexão com o CLP são só dele. O limite é de ${MAX_SESSOES} sessões.

Confira: o chip **Sessão** mostra o seu nome e o chip do transmissor mostra \`LT-01 10,40 mA · 13107\`.

Para a cena 3D ocupar a tela toda, clique em **Ocultar painel**, no topo. Dentro das abas, cada seção tem um botão **ocultar/mostrar**; a tela lembra a sua escolha.

## Parte 2: no CODESYS, a rede passo a passo

O botão **Comunicação com o CLP**, no topo da tela, tem este mesmo roteiro com os programas prontos para copiar.

![Assistente de comunicação com o CLP](guia/assistente.png)

1. **File → New Project → Standard project**, device **CODESYS Control Win V3 x64**.
2. Botão direito em **Device** → **Add Device** → **Ethernet**. Na aba General, em **Interface**, escolha a placa de rede por onde o simulador chega: a do Wi-Fi ou do cabo em sala; no HUB, a **SIM-HUB (192.168.100.10)**.
3. Botão direito em **Ethernet** → **Add Device** → Modbus → **Modbus TCP Slave Device**. O CODESYS passa a ser o servidor.
4. Na configuração do Slave Device: **Slave Port 502** e **Holding Registers (%IW)** com 1 ou mais, endereço inicial 0. Só se for usar o retorno do CLP: **Input Registers (%QW)** com 1 ou mais, e marque **Discrete Bit Areas** com 8 ou mais **Discrete Inputs (%QX)**.
5. Desmarque o **Watchdog** do Slave Device, ou use 5000 ms. O simulador só reescreve o nível quando ele muda e uma vez por segundo.
6. **MainTask**: Cyclic, 20 ms. Em **Add Call**, primeiro \`PRG_Modbus_IO\`, depois o seu programa.

| Quem | IP | Papel |
| --- | --- | --- |
| CODESYS (CLP) | no HUB, **192.168.100.10** (o CODESYS na rede virtual SIM-HUB; o campo já vem com ele). Fora do HUB, o IP do PC onde o CODESYS roda | servidor Modbus TCP, porta 502 |
| Simulador | cliente, sem IP próprio | cliente Modbus TCP |

## Parte 3: as variáveis (GVL) e o mapeamento

Crie uma GVL chamada \`GVL_SIM\`. Os três arquivos também estão no cartão do HUB, em "Arquivos para o CLP".

\`\`\`
${st('GVL_SIM.st')}
\`\`\`

O \`PRG_Modbus_IO\` copia cada endereço para a variável de mesmo nome, uma linha por sinal. Sem o retorno do CLP, só a linha do \`LT01_Bruto\` é necessária:

\`\`\`
${st('PRG_Modbus_IO.st')}
\`\`\`

Se o CODESYS mapear o Slave Device a partir de outro endereço (veja a aba **Modbus TCP Slave Device I/O Mapping**), some esse início a todos os endereços.

## Parte 4: o programa em texto estruturado

Esta é a solução de referência. Tente escrever a sua antes de olhar.

\`\`\`
${st('PRG_Nivel.st')}
\`\`\`

| Bloco | O que faz | Por que é assim |
| --- | --- | --- |
| 1. Escala | Contagem → % | O cartão entrega 0–32767; quem dá sentido ao número é o programa |
| 2. Falha | \`LT01_Bruto\` < −410 | Abaixo de 3,8 mA o transmissor está em falha ou o cabo rompeu |
| 3. Alarmes | Liga no limite, desliga 2 % depois | Histerese evita o alarme piscando; em falha, nenhum alarme de nível vale |
| 4. Saídas | \`Nivel_Pct\` limitado a 0–100; 0 em falha | A IHM não deve mostrar um número em que ninguém pode confiar |

## Parte 5: testar

Na aba **CLP**, digite o IP do **seu** CLP e clique em **Conectar**. A tarja logo abaixo dos botões mostra o que aconteceu: amarela enquanto conecta, **verde "Conectado ao CLP"** com o último valor entregue, ou **vermelha "Não conectou"** com o motivo. Para ver os sinaleiros no painel 3D, ligue **Sinaleiros no painel (retorno do CLP)**. Com a chave desligada, confira os mesmos resultados nas variáveis da \`GVL_SIM\`, online no CODESYS.

![Aba CLP com a tabela de variáveis ao vivo](guia/aba-clp.png)

| Ação na Bancada | O que deve acontecer |
| --- | --- |
| Nível em 1,00 m | \`LT01_Bruto\` = 13107; \`Nivel_Pct\` = 40,00 %; nenhum sinaleiro |
| Nível em 2,10 m | 84 %: acende **LAH** |
| Nível em 2,30 m | 92 %: acendem **LAH** e **LAHH** |
| Nível em 0,20 m | 8 %: acendem **LAL** e **LALL** |
| Espuma em 95 % e esperar ${TEMPO_SEM_ECO} s | E013, ${v(nEspuma.m.mA, 2)} mA, \`LT01_Bruto\` = ${nEspuma.m.bruto}: acende **FALHA**, apagam os de nível |
| Romper o cabo do laço | \`LT01_Bruto\` = ${nCabo.m.bruto}: acende **FALHA** |

![Painel do CLP com LAH e LAHH acesos](guia/painel.png)

## Vários alunos, fila e varredura

- Cada sessão tem a sua conexão. Se dois alunos tentarem o mesmo IP e porta, o segundo é recusado e a tela diz quem já está lá.
- A troca com o CLP é **uma requisição de cada vez**, com 10 ms entre frames, por uma fila com prioridade. Pedidos repetidos se fundem: nunca se acumula valor velho.
- Escrita do nível só quando muda mais que ${TG.porNome.LT01_Bruto.deadband} contagens, no máximo a cada ${REDE.escritaMs} ms. A cada ${REDE.sincMs / 1000} s o valor é reenviado.
- Leitura dos sinaleiros e da IHM a cada ${REDE.leituraMs} ms, **só com o retorno do CLP ligado**.
- Sem retorno: no máximo ${v(cargaEnvio, 0)} requisições por segundo por CLP, e 1 por segundo com o nível parado. Com retorno: no máximo ${v(cargaMax, 0)}, e cerca de 9 com o nível parado.
- Se o CLP demorar mais de ${REDE.rtLento} ms em média, a varredura fica ${REDE.fatorLento} vezes mais lenta até ele se recuperar.
- Se a conexão cair, o simulador apaga os sinaleiros e a IHM e tenta de novo a cada ${REDE.reconexaoMs / 1000} s.

## Missões

Na aba **Missões** há ${MISSOES.length} tarefas, da comunicação até a armadilha do 22 mA, incluindo comissionar o transmissor pelas teclas e simular a saída. Elas fecham sozinhas quando o seu CLP faz o que foi pedido. As de alarme leem os sinaleiros do CLP, então precisam do **retorno do CLP ligado**. Com o CLP de demonstração elas acendem, mas não ficam gravadas.

![Aba Missões](guia/missoes.png)

## Sem CLP

- Aba **Aula**: oito passos guiados, cada um com um botão que monta a experiência.
- Aba **CLP** → **Ligar CLP de demonstração**: um CLP interno, só da sua sessão, roda o programa de referência. Serve para ver os sinaleiros e a IHM funcionando antes de programar.

${fs.readFileSync(path.join(raiz, 'guia', 'treino-ladder.md'), 'utf8')}## Realidade virtual no celular

O mesmo tanque, ao vivo, num celular encaixado num óculos tipo VR Box. A pessoa anda pelo galpão, sobe na plataforma do teto e, pelo olhar, **abre e fecha as válvulas**, **usa o módulo do transmissor** e **solta o cabo do laço**. Tudo o que ela faz aparece na tela do PC, porque é o mesmo tanque da mesma sessão.

**O que precisa:** um celular com giroscópio (quase todos têm), um óculos tipo VR Box e o celular no **mesmo Wi-Fi** do PC do simulador. Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### Entrar

1. Na tela do PC, na barra de câmeras, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar**: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC. A escolha vai dentro do QR Code.
3. Aponte a câmera do celular para o QR Code e abra o endereço. Ele começa com \`https://\`, usa a porta **${PORTA_VR}** e leva o código da sua sessão: o celular entra no **mesmo tanque** da tela que mostrou o QR Code.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android: **Avançado** → **Continuar**. No iPhone: **Mostrar detalhes** → **visitar este site**. Esse aviso aparece uma vez por celular.
5. Toque em **Entrar com o óculos** (no iPhone, permita **Movimento e orientação**), deite o celular e encaixe no óculos.

![Janela do QR Code na tela do PC](guia/vr-janela.jpg)

### Olhar, andar e o menu do olhar

A cena acompanha a cabeça. Para ver sem óculos, toque em **Ver sem óculos** e mova o celular (ou arraste o dedo).

![Os dois olhos no celular, junto ao transmissor](guia/vr-transmissor.jpg)

**Sem controle**, olhe para os seus pés: aparece um menu. Ficar olhando um botão por 1 segundo escolhe. Olhar reto para baixo não escolhe nada (o meio é um vão).

| Botão do menu | O que faz |
| --- | --- |
| Próximo ponto | Vai para o próximo ponto de observação |
| Painel | Liga ou oculta o painel de informações, à esquerda do olhar (começa oculto) |
| Andar / Parar | Anda para onde você olha, devagar, até escolher Parar |
| Recentrar | Põe o tanque (ou o que interessa no ponto) à sua frente |
| Etiquetas | Liga ou oculta as etiquetas presas ao transmissor, ao tanque, ao painel e às válvulas |
| Som: visível / invisível | Mostra ou esconde o feixe, o pulso, o eco, a zona morta e as cotas (invisível = como se vê na fábrica) |

![Menu do olhar](guia/vr-menu.jpg)

**Pelo computador:** ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos. Na prévia sem óculos, no próprio computador: setas ou W A S D andam, Enter troca de ponto, F aciona o que está na mira, P mostra o painel.

### Mexer pelo olhar

O óculos comanda **só** isto, e só com a caixa **O que o óculos pode fazer** marcada na janela do QR Code (vem marcada):

1. **Válvula de entrada (encher):** no ponto 3, fique olhando o **volante vermelho**. Um anel verde em volta da mira mostra o tempo; em 0,9 s a válvula abre e o tanque enche. Olhar de novo fecha (0,5 s).
2. **Válvula de saída (esvaziar):** no ponto 4, do mesmo jeito.
3. **Módulo do transmissor:** no ponto 5, agachado na plataforma do teto, aparecem o **visor ampliado** (o mesmo visor da tampa) e as teclas **ESC** e **+** à esquerda, **->** e **OK** à direita. Olhar uma tecla por 0,9 s aperta a tecla, como no aparelho. Para apertar a mesma tecla de novo, tire o olhar e volte. Os menus são os mesmos da Bancada.
4. **Cabo do laço:** no ponto 5, em cima do visor, **Soltar o cabo** abre o laço 4–20 mA no prensa-cabo do transmissor (ele apaga e o CLP lê 0 mA); **Religar o cabo** refaz.

Comandando pelo computador, **Espaço** aciona na hora o que está na mira (na prévia sem óculos, a tecla F). Olhar, nesse modo, não aciona nada.

![Válvula de entrada: o volante é o alvo do olhar](guia/vr-valvula.jpg)

Cada coisa feita pelo óculos aparece nas mensagens da sessão com "Óculos:", para o professor ver. Desmarcar a caixa na janela do QR Code faz o óculos **só observar**, na hora: somem as teclas e o cabo, e as válvulas não respondem. O visor ampliado continua, para leitura.

### Pontos de observação

${tabPontos}

O ponto 1 é onde a pessoa nasce. Na válvula de saída ela fica agachada; no teto, na plataforma de grade, que tem escada com gaiola e guarda-corpo.

### Espelho do óculos

Com alguém de óculos, aparece na barra de câmeras o botão **Ver o que o óculos vê**: a cena do PC passa a ser desenhada da cabeça da pessoa, ao vivo, e a turma acompanha pelo projetor. A faixa no alto diz o ponto de observação e o modo de comando. Clicar numa vista (Geral, Sensor…) sai do espelho. Com mais de um óculos na mesma sessão, a faixa mostra uma lista para escolher.

![Espelho do óculos na tela do PC](guia/vr-espelho.jpg)

### Problemas comuns na realidade virtual

| O que acontece | O que fazer |
| --- | --- |
| O celular não abre o endereço | Conferir se está no mesmo Wi-Fi; escolher outro endereço na lista da janela; liberar as portas no firewall (no HUB, o botão **Configurar a rede**; fora do HUB, o \`INSTALAR.bat\`). Possível causa: a rede da escola isola os aparelhos entre si; nesse caso, usar um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por \`http://\` (digitada à mão). Usar o QR Code. No iPhone, permitir "Movimento e orientação" quando perguntar |
| Aparece "a conexão não é particular" | É esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Ajustes → distância entre as lentes |
| "Endereço sem a sessão" no celular | O endereço foi digitado sem o \`?s=\`. Leia o QR Code da tela do PC |
| Olho a válvula e nada acontece | A caixa "O que o óculos pode fazer" está desmarcada na tela do PC, ou o olhar já estava no volante ao chegar: tire o olhar e volte |
| A janela diz que a realidade virtual não iniciou | A porta ${PORTA_VR} está em uso por outro programa; a janela mostra o motivo |

### O que é aproximação na realidade virtual

- Sem correção da distorção das lentes; o campo de visão é estimado pelo tamanho da tela.
- A cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera. Para andar, use o menu ou o controle.
- O óculos mostra o estado com o atraso da rede (não medido numa rede Wi-Fi real).
- As duas válvulas comandam um único sentido de vazão: abrir a entrada fecha a saída, e o contrário.
- O feixe, o pulso, o eco e as cotas são desenho didático; na fábrica o som não se vê (botão **Som: invisível**).
- O galpão, a escada e a plataforma são cenário: não fazem parte do modelo do sensor.

## Instalar fora do HUB

1. Extraia o .zip em uma pasta.
2. Clique duas vezes em \`INSTALAR.bat\` (instala o Node.js se faltar e cria o atalho). Responda **S** para liberar as portas 3320 (tela) e ${PORTA_VR} (realidade virtual no celular) no firewall se outros PCs ou celulares forem abrir o simulador.
3. Clique duas vezes em \`INICIAR_SIMULADOR.bat\`. A janela preta mostra o endereço para os outros PCs.
4. Para conferir a instalação: \`TESTAR.bat\` deve terminar com "0 falha(s)".

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| "recusou a conexão na porta 502" | CLP em STOP, sem o Slave Device, ou IP de outra placa | Ponha em RUN; confira a Interface do nó Ethernet e o IP digitado |
| "sem resposta de ...: confira o IP" | IP errado, firewall do Windows ou PCs em redes diferentes | Teste com ping; libere a porta 502 no PC do CLP |
| "já está conectada em ..." | Outro aluno usou o mesmo IP | Cada aluno usa o IP do próprio PC |
| "não tem esse endereço" | Áreas do Slave Device menores que o mapa | 1 holding register; com o retorno ligado, também 1 input register e Discrete Bit Areas com 8 discrete inputs |
| Painel 3D sem sinaleiros | Retorno do CLP desligado na sessão | Aba CLP → ligue **Sinaleiros no painel (retorno do CLP)** |
| Conectado, mas nada acontece no CLP | O simulador só sabe que a conexão está aberta, não se o seu programa está rodando | Confira online no CODESYS se o CLP está em RUN e se o \`LT01_Bruto\` muda |
| \`LT01_Bruto\` volta a 0 sozinho no CODESYS | Watchdog do Slave Device zerando as entradas | Desmarque o Watchdog ou use 5000 ms |
| IHM mostra 0,4 em vez de 40 | Faltou multiplicar por 100 no \`%QW0\` | \`REAL_TO_INT(Nivel_Pct * 100.0)\` |
| FALHA acende com o tanque vazio | Comparação com 0 em vez de −410 | Falha é só abaixo de −410 |
| Faixa vermelha no topo: "a tela é da versão X, mas o programa... é da versão Y" | Os arquivos foram trocados com o simulador aberto | Feche o simulador (janela preta ou cartão do HUB) e abra de novo |
| Tela 3D não aparece | WebGL desligado no navegador | Use Chrome ou Edge atualizados; o resto da tela funciona |
| Outros PCs não abrem a tela | Firewall bloqueando a porta 3320 | Rode o \`INSTALAR.bat\` e responda S, ou libere a porta à mão |
| O celular não abre a realidade virtual | Firewall bloqueando a porta ${PORTA_VR} | No HUB, clique em **Configurar a rede**. Fora do HUB, rode o \`INSTALAR.bat\` e responda S (libera as duas portas) |

## O que é modelo didático

- A aparência do sensor (invólucro plástico amarelo, etiqueta preta, corpo preto e o módulo de visualização com as quatro teclas amarelas) foi feita pelas fotos do produto; o texto da etiqueta é de exemplo. O teto do tanque aparece em corte: a metade da frente fica aberta para mostrar o feixe.
- A bomba B-01, o reservatório TQ-02, a ponte de tubulação e os tanques ao fundo são cenário. As cotas principais da bomba seguem a ISO 2858 (65-40-160), os flanges a ASME B16.5 classe 150 e o motor é o do desenho do Samuel. A bomba gira só quando o tanque está enchendo.
- O compartimento de bornes do sensor foi modelado por código: a numeração 1 (+) e 2 (−) é a do aparelho, a forma da régua é aproximada.
- Os dados técnicos (zona morta 0,25 m, 70 kHz, feixe de 11°, faixa de 5 m, modos de falha, E013 e E017), as cotas do sensor em 3D e o plano de menus vêm do manual de operação (28775), da folha de especificação (34584) e do guia rápido em português (51852-PT) do VEGASON 61, versão dois condutores. O acabamento do sensor e do módulo é genérico. Simulador independente, sem vínculo com o fabricante.\n- No módulo, vêm do guia em português os nomes dos menus e das telas mostradas nele. São tradução do simulador, por não aparecerem nesse guia: as opções de sólidos, as formas de reservatório além de \"Tanque de armazenamento\", as curvas de linearização, os valores exibidos além de \"Escalado\", e as opções \"Atualizar\" e \"Apagar\" da supressão.\n- Produto, forma do reservatório, unidade de leitura e unidade de calibração são guardados, mas não mudam a simulação. Zoom da curva, curva de tendência, copiar dados do sensor e PIN aparecem no menu e respondem \"Não simulado\".\n- A segurança de medição em dB é a margem do eco sobre o limiar do modelo, não o cálculo do aparelho.
- A escolha do eco ("primeiro eco acima do limiar"), as amplitudes da curva e os ${TEMPO_SEM_ECO} s até o E013 são um modelo simplificado. O aparelho real mede a cada 2 s ou mais e usa processamento próprio.
- A correção de temperatura é fixa no aparelho real; a chave existe só para mostrar o erro.
- O roteiro do CODESYS e os programas ST foram conferidos contra o CLP de demonstração interno e os testes automáticos, **não em um CODESYS real**. Os nomes dos campos são os do CODESYS V3.5 e podem variar com a versão.
`;
fs.writeFileSync(path.join(raiz, 'GUIA.md'), guia);
console.log(`GUIA.md gerado: ${guia.length} caracteres, ${(guia.match(/!\[/g) || []).length} imagens`);
})().catch((e) => { console.error(e); process.exit(1); });
