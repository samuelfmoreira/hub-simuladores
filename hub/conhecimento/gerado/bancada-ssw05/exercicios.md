<!-- simuladores: bancada-ssw05 -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de bancada-ssw05 3.3.1.1 -->
# Exercícios da bancada SSW-05

Exercícios da bancada SSW-05: cada um tem objetivo, teoria, passos de montagem, testes automáticos e perguntas.

## EX01 (Básico): Energização e reconhecimento da SSW-05

Energizar corretamente a soft-starter (potência R/S/T e eletrônica A1/A2), reconhecer os LEDs de status e entender o que a sequência de fase faz.

### Teoria: Energização e reconhecimento da SSW-05

A SSW-05 Plus tem dois circuitos independentes:

Potência — entra em R/1L1, S/3L2, T/5L3 e sai para o motor em U/2T1, V/4T2, W/6T3. Aceita 220 a 460 Vca.
Eletrônica — alimentada em A1 e A2 com 90 a 250 Vca (manual, item 4). Na bancada 380/220 V isso significa fase + neutro (220 V). Duas fases (380 V) queimam a eletrônica. (rede 380/220 V) ou Na bancada 220/127 V pode ser fase + neutro (127 V) ou duas fases (220 V) — as duas ficam dentro de 90…250 Vca. O gabarito usa fase + neutro. (rede 220/127 V)

Com a eletrônica energizada e sem falha, o LED READY acende: a chave está pronta e aguardando o comando em D1.

A proteção Phase Seq (dip-switch 3) verifica se R, S e T recebem as fases na ordem direta (L1-L2-L3 ou uma rotação cíclica dela). Com duas fases trocadas a chave entra em falha e não há reset automático (item 16).

### Passos: Energização e reconhecimento da SSW-05

1. Ligue L1, L2 e L3 da fonte em 1/L1, 3/L2 e 5/L3 (nessa ordem).
2. Ligue uma fase em A1 e o neutro em A2 (controle 220 Vca).
3. Confira os dip-switches no padrão de fábrica (1 a 5 em ON, 6 em MAN) e ligue a chave geral.
4. Observe o LED READY. Depois, troque L1 e L2 entre si nas entradas e veja o LED PHASE SEQ. Desfaça a troca e dê reset.

### Perguntas: Energização e reconhecimento da SSW-05

- Qual faixa de tensão a eletrônica (A1-A2) da SSW-05 aceita? Resposta: 90 a 250 Vca. Item 4 do manual: 90…250 Vca 50/60 Hz. Por isso, na rede 380 V usa-se fase + neutro (item 11).
- O LED READY piscando indica: Resposta: Chave em rampa de aceleração ou desaceleração. Item 14: aceso = pronta ou tensão plena; piscando = em rampa.
- Com as fases R e S trocadas e a proteção habilitada, o que acontece? Resposta: A SSW-05 acusa PHASE SEQ e não parte. A proteção de sequência bloqueia a chave. Se ela estiver desabilitada, aí sim o motor gira ao contrário.

## EX02 (Básico): Partida e parada simplificada com chave seletora

Montar o circuito de partida/parada mais simples da SSW-05: seletora SEL1 comandando a entrada D1, motor fechado em estrela (rede 380/220 V) ou triângulo (rede 220/127 V) (rede 380 V (rede 380/220 V) ou 220 V (rede 220/127 V)) e ajustar a corrente do motor.

### Teoria: Partida e parada simplificada com chave seletora

A entrada D1 é um comando por nível: enquanto D1 receber 220 Vca (referência em A2) o motor fica acionado; quando a tensão some, a chave para o motor (com rampa de desaceleração, se ajustada).

A tensão em D1 deve vir da mesma fase que alimenta A1 — por isso o contato da seletora é ligado entre A1 e D1 (item 11.1).

Motor Eberle 3/4 cv: 220 V Δ / 380 V Y, 2,70 A / 1,55 A. Na rede 380 V (rede 380/220 V) ou 220 V (rede 220/127 V) o fechamento é estrela (rede 380/220 V) ou triângulo (rede 220/127 V): U2, V2 e W2 unidos; U1, V1 e W1 nas saídas T1, T2, T3. (rede 380/220 V) ou U1-W2, V1-U2 e W1-V2 em pares; cada par recebe uma saída (T1, T2, T3). (rede 220/127 V)

Ajuste Motor Current (item 12.4): I_motor ÷ I_SSW = 1,55 A ÷ 3 A = 0,52 → 52 % (rede 380/220 V) ou I_motor ÷ I_SSW = 2,70 A ÷ 3 A = 0,90 → 90 % (rede 220/127 V). Esse valor define todas as proteções do motor.

### Passos: Partida e parada simplificada com chave seletora

1. Monte a potência: L1/L2/L3 → 1L1/3L2/5L3 e 2T1/4T2/6T3 → U1/V1/W1. Una U2-V2-W2 (estrela) (rede 380/220 V) ou Ligue U1-W2, V1-U2 e W1-V2 (triângulo) (rede 220/127 V) e aterre o motor (PE, cabo verde).
2. Controle: fase em A1, neutro em A2.
3. Comando: A1 → SEL1:13 e SEL1:14 → D1.
4. Ajuste Motor Current em 52 % (rede 380/220 V) ou 90 % (rede 220/127 V), Accel Time em 5 s, Pedestal 30 %, Decel OFF.
5. Ligue a chave geral, gire SEL1 para 1 e observe READY piscando na rampa, RUN em tensão plena. Volte SEL1 para 0.

### Perguntas: Partida e parada simplificada com chave seletora

- Por que o motor deste kit é fechado em estrela (rede 380/220 V) ou triângulo (rede 220/127 V) nesta bancada (380 V (rede 380/220 V) ou 220 V (rede 220/127 V) entre fases)? Resposta: Porque cada bobina é de 220 V e, em estrela (rede 380/220 V) ou triângulo (rede 220/127 V), recebe exatamente 220 V com 380 V (rede 380/220 V) ou 220 V (rede 220/127 V) entre fases. Em estrela cada bobina recebe 380 / √3 = 220 V, a tensão nominal da bobina. Em triângulo receberia 380 V e queimaria. (rede 380/220 V) ou Em triângulo cada bobina recebe a tensão de linha, 220 V, que é a nominal da bobina. Em estrela receberia só 127 V e o motor ficaria fraco. (rede 220/127 V)
- Nesta rede (380 V (rede 380/220 V) ou 220 V (rede 220/127 V)), o ajuste correto de Motor Current para o motor do kit com a SSW-05 de 3 A é: Resposta: 52 % (rede 380/220 V) ou 90 % (rede 220/127 V). I_motor ÷ I_SSW = 1,55 A ÷ 3 A = 0,52 → 52 % (rede 380/220 V) ou I_motor ÷ I_SSW = 2,70 A ÷ 3 A = 0,90 → 90 % (rede 220/127 V). 90 % (rede 380/220 V) ou 52 % (rede 220/127 V) seria o ajuste para a outra tensão (triângulo em 220 V (rede 380/220 V) ou estrela em 380 V (rede 220/127 V)).
- A entrada D1 da SSW-05 funciona como: Resposta: Nível: ligado enquanto houver 220 Vca. D1 é "Aciona/Desaciona" por nível (item 4). Para botoeiras sem retenção é preciso um selo (ex. 4 e 5).

## EX03 (Intermediário): Sinalização de estado pelas saídas a relé

Entender as duas saídas a relé da SSW-05 (item 13) e usá-las para sinalizar: H3 amarela = em operação (inclui rampas), H1 verde = tensão plena, H2 vermelha = parado (via contato NF de KA1).

### Teoria: Sinalização de estado pelas saídas a relé

A SSW-05 Plus tem dois relés com um borne em comum (item 13):

Operação (13 → 14/23): fecha ao receber o comando de aciona e abre só no fim da rampa de desaceleração ou no desaciona.
Tensão plena (14/23 → 24): fecha quando o motor está com 100 % da tensão (by-pass fechado).

Os contatos são secos (1 A 250 Vca): podem chavear 24 Vcc das lâmpadas e das bobinas KA. Alimente o 13 com +24 Vcc e distribua a partir de 14/23 e 24.

Para sinalizar "parado" não há saída direta: usa-se KA1 energizado pelo relé de operação e um contato NF (21-22) de KA1 para a lâmpada vermelha — um inversor lógico com relé.

### Passos: Sinalização de estado pelas saídas a relé

1. Mantenha o circuito do exercício 2 (potência, A1/A2 e SEL1).
2. +24 Vcc → SSW:13. SSW:14/23 → H3:X1 (amarela) e → KA1:A1. SSW:24 → H1:X1 (verde).
3. KA1:21 ← +24 Vcc (junto com o 13). KA1:22 → H2:X1 (vermelha).
4. Todos os X2 e KA1:A2 → 0 Vcc.
5. Teste: parado = H2; na rampa = H3; em regime = H3 + H1.

### Perguntas: Sinalização de estado pelas saídas a relé

- O contato 14/23-24 (Tensão plena) fecha quando: Resposta: O motor está com 100 % da tensão (by-pass). Item 13: fecha com tensão plena e abre no comando de desaciona.
- Para acender uma lâmpada "motor parado" foi preciso usar KA1 porque: Resposta: A SSW-05 não tem saída NF; o NF de KA1 inverte o sinal de operação. Os dois relés da SSW-05 são NA. O contato NF 21-22 de KA1 inverte a lógica.

## EX04 (Intermediário): Comando por botoeiras com relé auxiliar (selo em 24 Vcc)

Separar o circuito de comando (24 Vcc, botoeiras e KA1) do circuito da soft-starter (220 Vca em D1), usando um contato NA de KA1 como interface — a forma mais comum de integrar botoeiras e CLPs à SSW-05.

### Teoria: Comando por botoeiras com relé auxiliar (selo em 24 Vcc)

Como D1 é por nível, botoeiras sem retenção precisam de um circuito de selo. Aqui o selo é feito em 24 Vcc com o relé auxiliar KA1:

+24 → EMG (NF) → S0 (NF) → S1 (NA) → bobina KA1 → 0 V.
Selo: contato NA 13-14 de KA1 em paralelo com S1.
Interface: contato NA 43-44 de KA1 entre a fase de A1 e D1 (220 Vca). Os contatos do CA3KN suportam 230 Vca.

Com a emergência acionada o selo cai e D1 perde tensão: a SSW-05 para o motor. Enquanto EMG estiver travada, S1 não consegue ligar KA1.

Atenção: nunca misture os dois circuitos. Bobina de KA em 220 Vca ou D1 em 24 Vcc não funcionam — e a bobina queima.

### Passos: Comando por botoeiras com relé auxiliar (selo em 24 Vcc)

1. Mantenha potência, motor, A1 e A2 do exercício 2 (remova a seletora SEL1 do D1).
2. Comando 24 Vcc: +24 → EMG:11; EMG:12 → S0:11; S0:12 → S1:13; S1:14 → KA1:A1; KA1:A2 → 0 Vcc.
3. Selo: S0:12 → KA1:13 e KA1:14 → KA1:A1 (paralelo com S1).
4. Interface 220 Vca: A1 → KA1:43; KA1:44 → D1.
5. Teste: S1 liga e mantém; S0 desliga; emergência bloqueia.

### Perguntas: Comando por botoeiras com relé auxiliar (selo em 24 Vcc)

- Por que a bobina de KA1 não pode ser ligada entre A1 e D1? Resposta: Porque a bobina é 24 Vcc e ali há 220 Vca. Os KA do kit são CA3KN22BD, bobina 24 Vcc. Em 220 Vca a bobina queima.
- A função do contato 43-44 de KA1 neste circuito é: Resposta: Isolar o comando 24 Vcc do circuito 220 Vca da SSW-05. É a interface: o comando é feito em 24 Vcc e o contato seco leva a fase até D1.
- Se a rampa de desaceleração estiver em 10 s e for pressionado S0, o motor: Resposta: Desacelera em rampa e o relé Operação abre só no fim. Item 13: o relé Operação abre no final da rampa de desaceleração.

## EX05 (Intermediário): Botoeiras com selo pelo relé de operação da própria SSW-05

Montar o comando liga/desliga sem relé auxiliar, usando o relé de operação da SSW-05 como selo, e fazer o reset remoto pela entrada D2 (item 16).

### Teoria: Botoeiras com selo pelo relé de operação da própria SSW-05

O relé Operação (13-14/23) fecha assim que a SSW-05 recebe o comando de aciona. Se o colocarmos em paralelo com S1, ele mantém D1 energizado depois que S1 é solto — um selo feito pela própria chave (item 11.3).

S0 (NF) em série interrompe o selo. Como os contatos das botoeiras do kit suportam 230 Vca, todo o comando fica em 220 Vca na mesma fase de A1.

Reset remoto: uma botoeira NA ligada entre a fase e D2 faz o reset com pulso de ≥ 0,5 s. Use-a apenas após uma falha: reset com o motor em regime abre os relés de by-pass sob carga (item 16).

Por que a rampa de desaceleração fica OFF aqui? Com rampa, o relé Operação só abre no fim da desaceleração; se S0 for solto antes disso, o selo re-energiza D1 e o motor volta a acelerar.

### Passos: Botoeiras com selo pelo relé de operação da própria SSW-05

1. Mantenha potência, motor, A1 e A2 do exercício 2 (sem SEL1 e sem KA1).
2. Comando 220 Vca: A1 → S0:11; S0:12 → S1:13; S1:14 → D1.
3. Selo: S0:12 → SSW:13; SSW:14/23 → D1.
4. Reset: A1 → S2:13; S2:14 → D2.
5. Decel Time em OFF. Teste liga/desliga. Provoque uma falha (freio virtual 300 %) e faça o reset por S2.

### Perguntas: Botoeiras com selo pelo relé de operação da própria SSW-05

- Qual contato da SSW-05 é usado como selo no item 11.3 do manual? Resposta: 13 – 14/23 (Operação). O relé Operação fecha com o comando de aciona, logo mantém D1 após soltar S1.
- O pulso mínimo em D2 para efetuar o reset é de: Resposta: 0,5 s. Item 16: botoeira pulsante (0,5 segundos) na DI2.
- Acionar o reset com o motor em tensão plena: Resposta: Abre os relés de by-pass sob carga, reduzindo a vida útil. Item 16 – ATENÇÃO: reset só após a ocorrência de erro.

## EX06 (Avançado): Ajustes, imagem térmica e proteção de sobrecarga

Dominar os ajustes da SSW-05 (item 12), observar a atuação da sobrecarga eletrônica classe 10 (item 15) e do rotor bloqueado, e entender o reset manual e automático (item 16).

### Teoria: Ajustes, imagem térmica e proteção de sobrecarga

Trimpots (item 12): Pedestal Voltage 30–80 % (tensão inicial — ajuste para o motor começar a girar logo no comando); Accel Time 1–20 s; Decel Time OFF–20 s (só para bombas, golpe de aríete); Motor Current 30–100 % = I_motor/I_SSW.

Sobrecarga eletrônica (item 15.1): a chave calcula uma imagem térmica do motor com a corrente eficaz. A curva é classe 10: quanto maior a corrente em relação à ajustada, menor o tempo até o desarme (≈ 40 s a 200 %, ≈ 10 s a 400 %). A imagem é guardada mesmo sem alimentação e só é zerada se a proteção for desabilitada.

Rotor bloqueado (STALL): na transição fim de rampa → by-pass, se I ≥ 2 × I_ajustada. Sobrecorrente: em regime, I > 3 × I_ajustada por mais de 1 s.

Reset: MAN = botão ou D2; AUTO = 15 min para a maioria das falhas; para sobrecarga, após o tempo de resfriamento. Phase Seq nunca reseta sozinha.

Use o freio virtual (painel de instrumentos) para simular carga no eixo. Ative o tempo acelerado para não esperar minutos.

### Passos: Ajustes, imagem térmica e proteção de sobrecarga

1. Mantenha o circuito do exercício 2 (seletora SEL1).
2. Ajuste: Motor Current 52 % (rede 380/220 V) ou 90 % (rede 220/127 V), Accel Time 10 s, Pedestal 40 %, Decel Time 5 s. Dip 1-5 ON, reset MAN.
3. Parta o motor. Com ele em regime, aplique freio virtual 250 % (rede 380/220 V) ou 160 % (rede 220/127 V) e aguarde OVERLOAD (use tempo acelerado).
4. Tente o reset logo em seguida (é recusado: imagem térmica alta). Retire a carga, espere esfriar e faça o reset.
5. Com o motor parado, aplique freio 300 % e parta: observe STALL na transição para o by-pass.
6. Mude o dip 6 para AUTO e repita a sobrecarga: a chave volta a READY sozinha após resfriar.

### Perguntas: Ajustes, imagem térmica e proteção de sobrecarga

- Com Motor Current em 100 % (fábrica) e o motor de 1,55 A, a proteção de sobrecarga: Resposta: Só atuaria acima de ~3 A — o motor pode queimar antes. As proteções são relativas à corrente ajustada. Ajuste errado = motor desprotegido.
- O que acontece com a imagem térmica quando a eletrônica (A1-A2) é desligada? Resposta: É guardada e volta ao religar. Item 15.1, nota 1. Desligar e religar não "esfria" o motor.
- Com Motor Current em 100 % e o eixo travado em regime, a SSW-05 do kit acusa: Resposta: Falha interna de 5 piscadas (sobrecorrente no by-pass). O limite de OVERCURRENT passa a 3 × 3 A = 9 A; a corrente de rotor bloqueado (~6,5 A) não chega lá, mas passa de 2 × In da chave (6 A). Quem atua é a autoproteção da SSW — sinal de ajuste errado.
- A rampa de desaceleração deve ser usada principalmente para: Resposta: Reduzir o golpe de aríete em bombas. Item 12.3.

## EX07 (Avançado): Diagnóstico: falta de fase, sequência e sentido de rotação

Reconhecer pelos LEDs cada tipo de falha, saber onde está a causa (entrada, saída ou ajuste) e inverter o sentido de rotação da forma correta.

### Teoria: Diagnóstico: falta de fase, sequência e sentido de rotação

Falta de fase (item 14): atua 1 s após faltar uma fase na entrada ou na saída, ou quando a corrente fica abaixo de 30 % da ajustada. Um cabo solto no motor, portanto, aparece como PHASE LOSS — a chave também "enxerga" a saída.

Sequência de fase: a chave exige R-S-T na ordem direta. Trocar duas fases na entrada gera falha; trocar duas fases na saída (entre a SSW e o motor) inverte o sentido de rotação sem falha — é assim que se inverte o sentido com soft-starter.

Com a proteção Phase Seq desabilitada (dip 3 OFF), a inversão na entrada não gera falha, mas o motor gira ao contrário.

### Passos: Diagnóstico: falta de fase, sequência e sentido de rotação

1. Mantenha o circuito do exercício 2 e parta o motor normalmente.
2. Falta de fase: com o motor parado, retire o cabo 6/T3 → W1 e parta. Observe PHASE LOSS após ~1 s. Recoloque o cabo e dê reset.
3. Sequência: troque L1 e L2 nas entradas 1/L1 e 3/L2. Observe PHASE SEQ ao energizar. Tente o reset (não aceita). Corrija e dê reset.
4. Sentido: troque 4/T2 e 6/T3 entre V1 e W1. Parta: o motor gira no sentido anti-horário sem falha.
5. Desfaça a troca ao terminar. A verificação automática executa esses três cenários sobre a sua montagem.

### Perguntas: Diagnóstico: falta de fase, sequência e sentido de rotação

- Um cabo solto entre 6/T3 e W1 do motor provoca, na SSW-05: Resposta: PHASE LOSS (ela monitora também a saída). Item 14: falta de fase tanto na entrada quanto na saída.
- Para inverter o sentido de rotação com soft-starter, deve-se: Resposta: Trocar duas fases entre a saída da SSW e o motor. Na entrada a chave acusa PHASE SEQ; na saída a inversão é transparente para a chave.
- A proteção de falta de fase também atua quando: Resposta: A corrente é menor que 30 % da ajustada. Item 14 — por isso Motor Current precisa estar ajustado ao motor real.

## EX08 (Comparativo): Partida direta com contator × soft-starter

Montar a partida direta clássica (S0, S1, selo 13-14, contator KM1), registrar o pico de corrente no gráfico ao vivo, fixá-lo como referência e depois fazer a partida suave com a SSW-05 para ver a diferença sobre a mesma curva.

### Teoria: Partida direta com contator × soft-starter

Na partida direta os contatos principais de KM1 ligam a rede inteira ao motor de uma vez. O motor parado se comporta quase como um transformador em curto: a corrente salta para Ip/In = 5,0 vezes a nominal (placa), cerca de 7,8 A (1,55 A × 5) (rede 380/220 V) ou 13,5 A (2,70 A × 5) (rede 220/127 V) nesta rede, e cai à medida que o motor acelera — em menos de 1 s com o disco leve do kit. O torque de partida também vem cheio, de uma vez: o "tranco".

Com a SSW-05, a tensão começa no pedestal e sobe em rampa. A corrente fica limitada pela tensão (≈ pedestal × corrente de partida direta no primeiro instante) e o pico se espalha ao longo da rampa.

Como fazer a comparação no gráfico ao vivo: 1) faça a partida direta; 2) no gráfico clique em "Fixar curva" — a partida fica guardada como referência tracejada; 3) monte a partida com a SSW-05 (exercício 2, ou "Montar gabarito") e dê a partida: o gráfico alinha as duas partidas no mesmo instante e mostra os dois picos lado a lado.

Na bancada real a partida direta deve ter proteção de sobrecarga (relé térmico ou disjuntor-motor). Aqui a proteção é o disjuntor C10 da bancada, que não atua com a corrente de partida (curva C: atuação magnética acima de 5–10 × 10 A).

### Passos: Partida direta com contator × soft-starter

1. Potência: L1 → KM1:1, L2 → KM1:3, L3 → KM1:5; KM1:2 → U1, KM1:4 → V1, KM1:6 → W1. Una U2-V2-W2 (estrela) (rede 380/220 V) ou Ligue U1-W2, V1-U2 e W1-V2 (triângulo) (rede 220/127 V) e aterre o motor (PE).
2. Comando 24 Vcc: +24 → S0:11; S0:12 → S1:13; S1:14 → KM1:A1; KM1:A2 → 0 Vcc.
3. Selo: S0:12 → KM1:13 e KM1:14 → KM1:A1 (paralelo com S1).
4. Abra o gráfico (janela de 10 s), ligue a chave geral e pressione S1: observe o pico. Pressione S0.
5. Clique em "Fixar curva" no gráfico. Depois monte a partida com a SSW-05 (exercício 2) e compare os picos.

### Perguntas: Partida direta com contator × soft-starter

- Na partida direta deste motor, a corrente no primeiro instante fica em torno de: Resposta: 5 × a nominal (Ip/In da placa). A placa informa Ip/In = 5,0. Com o motor parado não há força contraeletromotriz e a corrente só é limitada pela impedância do motor.
- Por que o pico de corrente da SSW-05 é menor que o da partida direta? Resposta: Porque ela aplica tensão reduzida (pedestal) e sobe em rampa; a corrente acompanha a tensão. A soft-starter controla a tensão eficaz por tiristores. Corrente ∝ tensão; torque ∝ tensão².
- Qual contato de KM1 faz o selo do botão liga? Resposta: 13-14. 13-14 é o auxiliar NA do contator; em paralelo com S1 mantém a bobina energizada.

## LIVRE (Livre): Modo livre (bancada aberta)

Explorar o kit sem roteiro. Curto-circuitos desarmam o disjuntor, tensões erradas queimam componentes e a SSW-05 responde como a real.

### Teoria: Modo livre (bancada aberta)

Dicas: use Zoom na SSW-05 para ajustar trimpots e dip-switches; o painel de instrumentos mostra rotação, corrente e imagem térmica; o botão Reparar substitui componentes queimados.

### Passos: Modo livre (bancada aberta)

1. Monte livremente.
2. Use "Verificar montagem" para checar curtos e tensões erradas.
