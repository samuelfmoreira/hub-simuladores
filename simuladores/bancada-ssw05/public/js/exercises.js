/* =====================================================================
   EXERCISES.JS — Roteiro didático (Soft-Starter WEG SSW-05 Plus)
   Cada exercício: objetivo, teoria, passos, regras de montagem (gabarito),
   diagrama interativo, testes funcionais e perguntas.
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- Blocos de diagrama reutilizáveis ---------- */
  const BUS = { type: 'bus', x1: 40, x2: 960, lines: [
    { y: 40, label: 'L1', term: 'FONTE.L1a' }, { y: 60, label: 'L2', term: 'FONTE.L2a' }, { y: 80, label: 'L3', term: 'FONTE.L3a' },
    { y: 100, label: 'N', term: 'FONTE.Na' }, { y: 120, label: 'PE', term: 'FONTE.PEa' }] };
  const SSWB = { type: 'ssw', x: 120, y: 200 };
  const MOT = { type: 'motor', x: 230, y: 500 };

  const LINKS_POT_IN = [
    { a: 'FONTE.L1a', b: 'SSW.1L1', via: [[160, 40]] },
    { a: 'FONTE.L2a', b: 'SSW.3L2', via: [[230, 60]] },
    { a: 'FONTE.L3a', b: 'SSW.5L3', via: [[300, 80]] }
  ];
  const LINKS_CTRL = [
    { a: 'SSW.A1', b: 'FONTE.L1a', via: [[400, 215], [400, 40]] },
    { a: 'SSW.A2', b: 'FONTE.Na', via: [[420, 235], [420, 100]] }
  ];
  // star = só na rede 380 V (estrela); delta = só na rede 220 V (triângulo)
  const LINKS_MOTOR = [
    { a: 'SSW.2T1', b: 'MOTOR.U1', via: [[160, 420], [200, 420]] },
    { a: 'SSW.4T2', b: 'MOTOR.V1' },
    { a: 'SSW.6T3', b: 'MOTOR.W1', via: [[300, 420], [260, 420]] },
    { a: 'MOTOR.U2', b: 'MOTOR.V2', via: [[200, 585], [230, 585]], star: true },
    { a: 'MOTOR.V2', b: 'MOTOR.W2', via: [[230, 585], [260, 585]], star: true },
    { a: 'MOTOR.U1', b: 'MOTOR.W2', via: [[200, 438], [330, 438], [330, 562], [260, 562]], delta: true },
    { a: 'MOTOR.V1', b: 'MOTOR.U2', via: [[230, 446], [170, 446], [170, 580], [200, 580]], delta: true },
    { a: 'MOTOR.W1', b: 'MOTOR.V2', via: [[260, 452], [312, 452], [312, 575], [230, 575]], delta: true },
    { a: 'MOTOR.PE', b: 'FONTE.PEa', via: [[290, 612], [60, 612], [60, 120]] }
  ];
  const SEL = { type: 'contact', x: 560, y: 250, kind: 'NA', style: 'sel', label: 'SEL1', top: 'SEL1.13', bottom: 'SEL1.14' };
  const LINKS_SEL = [
    { a: 'FONTE.L1a', b: 'SEL1.13', via: [[560, 40]] },
    { a: 'SEL1.14', b: 'SSW.D1', via: [[560, 300], [470, 300], [470, 262]] }
  ];

  /* ---------- Regras reutilizáveis ---------- */
  const R_POT = [
    { type: 'sswPower', label: 'Alimentação de potência R/S/T (1/L1, 3/L2, 5/L3)' },
    { type: 'oneOf', term: 'SSW.A1', of: ['FONTE.L1a', 'FONTE.L2a', 'FONTE.L3a'], label: 'A1 em uma fase (controle 220 Vca)' },
    { type: 'oneOf', term: 'SSW.A2', of: ['FONTE.Na'], label: 'A2 no neutro' },
    { type: 'notNet', terms: ['SSW.A1', 'SSW.A2'], label: 'A1 e A2 em potenciais diferentes', msg: 'A1 e A2 estão no mesmo nó — a eletrônica não recebe tensão.' }
  ];
  const R_MOTOR = [
    { type: 'motor', conn: 'auto', label: 'Motor em {FECH} nas saídas 2/T1, 4/T2, 6/T3' },
    { type: 'pe', label: 'Aterramento da carcaça (PE)' }
  ];
  const R_SEL = [
    { type: 'net', terms: ['SSW.A1', 'SEL1.13'], label: 'Fase (do A1) no contato NA 13 da SEL1' },
    { type: 'net', terms: ['SEL1.14', 'SSW.D1'], label: 'Contato 14 da SEL1 na entrada D1 (aciona)' },
    { type: 'notNet', terms: ['SSW.D1', 'SSW.A1'], label: 'D1 passa pelo contato (não direto)', msg: 'D1 está ligado direto à fase: o motor partiria sozinho ao energizar.' }
  ];

  /* ---------- Testes reutilizáveis ---------- */
  const T_PARTIDA_SEL = {
    nome: 'Partida e parada pela seletora SEL1',
    passos: [
      { do: 'bench', on: true, log: 'Chave geral ligada' },
      { do: 'wait', s: 1 },
      { expect: 'ssw.state', eq: 'ready', msg: 'SSW-05 em READY (eletrônica alimentada, sem falha)' },
      { expect: 'motor.n', lt: 10, msg: 'Motor parado antes do comando' },
      { do: 'act', id: 'SEL1', v: true, log: 'SEL1 → posição 1' },
      { do: 'wait', s: 0.5 },
      { expect: 'ssw.state', eq: 'accel', msg: 'SSW-05 iniciou a rampa de aceleração' },
      { expect: 'ssw.state', eq: 'run', within: 25, msg: 'Chegou a tensão plena (by-pass, LED RUN)' },
      { expect: 'motor.n', gt: 1650, within: 5, msg: 'Motor em rotação nominal (> 1650 rpm)' },
      { expect: 'motor.dir', eq: 1, msg: 'Sentido de rotação horário (sequência L1-L2-L3)' },
      { expect: 'noFault', msg: 'Nenhuma falha durante a partida' },
      { do: 'act', id: 'SEL1', v: false, log: 'SEL1 → posição 0' },
      { do: 'wait', s: 0.5 },
      { expect: 'ssw.relayOp', eq: false, within: 25, msg: 'SSW-05 encerrou a operação' },
      { expect: 'motor.n', lt: 50, within: 15, msg: 'Motor parou' },
      { expect: 'noDamage', msg: 'Nenhum componente danificado' }
    ]
  };

  const EX = [];

  /* =====================================================================
     EX01
     ===================================================================== */
  EX.push({
    id: 'ex01', nivel: 'Básico', titulo: 'Energização e reconhecimento da SSW-05',
    resumo: 'Alimentar a potência e a eletrônica, identificar LEDs, dip-switches e trimpots.',
    objetivo: 'Energizar corretamente a soft-starter (potência R/S/T e eletrônica A1/A2), reconhecer os LEDs de status e entender o que a sequência de fase faz.',
    teoria: `
<p>A <b>SSW-05 Plus</b> tem dois circuitos independentes:</p>
<ul>
<li><b>Potência</b> — entra em <b>R/1L1, S/3L2, T/5L3</b> e sai para o motor em <b>U/2T1, V/4T2, W/6T3</b>. Aceita 220 a 460 Vca.</li>
<li><b>Eletrônica</b> — alimentada em <b>A1 e A2</b> com 90 a 250 Vca (manual, item 4). {A1A2TXT}</li>
</ul>
<p>Com a eletrônica energizada e sem falha, o LED <b>READY</b> acende: a chave está pronta e aguardando o comando em D1.</p>
<p>A proteção <b>Phase Seq</b> (dip-switch 3) verifica se R, S e T recebem as fases na ordem direta (L1-L2-L3 ou uma rotação cíclica dela). Com duas fases trocadas a chave entra em falha e não há reset automático (item 16).</p>`,
    passos: [
      'Ligue L1, L2 e L3 da fonte em 1/L1, 3/L2 e 5/L3 (nessa ordem).',
      'Ligue uma fase em A1 e o neutro em A2 (controle 220 Vca).',
      'Confira os dip-switches no padrão de fábrica (1 a 5 em ON, 6 em MAN) e ligue a chave geral.',
      'Observe o LED READY. Depois, troque L1 e L2 entre si nas entradas e veja o LED PHASE SEQ. Desfaça a troca e dê reset.'
    ],
    regras: [...R_POT],
    diagrama: { components: [BUS, SSWB], links: [...LINKS_POT_IN, ...LINKS_CTRL] },
    testes: [
      { nome: 'READY ao energizar', passos: [
        { do: 'bench', on: true, log: 'Chave geral ligada' }, { do: 'wait', s: 1 },
        { expect: 'ssw.elec', eq: true, msg: 'Eletrônica alimentada (A1-A2 entre 90 e 250 Vca)' },
        { expect: 'ssw.leds.ready', eq: 1, msg: 'LED READY aceso' },
        { expect: 'noFault', msg: 'Sem falha' }, { expect: 'noDamage', msg: 'Nada danificado' }] },
      { nome: 'Sequência de fase invertida é detectada', passos: [
        { do: 'swapWires', t1: 'SSW.1L1', t2: 'SSW.3L2' }, { do: 'bench', on: true }, { do: 'wait', s: 1 },
        { expect: 'fault', code: 'PHASE_SEQ', within: 2, msg: 'Com duas fases trocadas a SSW-05 acusa PHASE SEQ' },
        { do: 'reset', log: 'Tentativa de reset com a sequência ainda errada' }, { do: 'wait', s: 0.5 },
        { expect: 'fault', code: 'PHASE_SEQ', msg: 'O reset não limpa a falha enquanto a sequência estiver errada' },
        { do: 'swapWires', t1: 'SSW.1L1', t2: 'SSW.3L2', log: 'Sequência corrigida' }, { do: 'wait', s: 0.5 }, { do: 'reset' }, { do: 'wait', s: 0.5 },
        { expect: 'ssw.state', eq: 'ready', msg: 'Após corrigir e resetar, volta a READY' }] }
    ],
    perguntas: [
      { q: 'Qual faixa de tensão a eletrônica (A1-A2) da SSW-05 aceita?', opcoes: ['24 Vcc', '90 a 250 Vca', '220 a 460 Vca', '380 a 575 Vca'], certa: 1, exp: 'Item 4 do manual: 90…250 Vca 50/60 Hz. Por isso, na rede 380 V usa-se fase + neutro (item 11).' },
      { q: 'O LED READY piscando indica:', opcoes: ['Falha interna', 'Chave em rampa de aceleração ou desaceleração', 'Motor em tensão plena', 'Eletrônica sem alimentação'], certa: 1, exp: 'Item 14: aceso = pronta ou tensão plena; piscando = em rampa.' },
      { q: 'Com as fases R e S trocadas e a proteção habilitada, o que acontece?', opcoes: ['O motor gira ao contrário', 'A SSW-05 acusa PHASE SEQ e não parte', 'O disjuntor desarma', 'Nada, a chave corrige sozinha'], certa: 1, exp: 'A proteção de sequência bloqueia a chave. Se ela estiver desabilitada, aí sim o motor gira ao contrário.' }
    ]
  });

  /* =====================================================================
     EX02
     ===================================================================== */
  EX.push({
    id: 'ex02', nivel: 'Básico', titulo: 'Partida e parada simplificada com chave seletora',
    resumo: 'Circuito do item 11.1 do manual: motor em {FECH} e comando em D1 por uma seletora.',
    objetivo: 'Montar o circuito de partida/parada mais simples da SSW-05: seletora SEL1 comandando a entrada D1, motor fechado em {FECH} (rede {VFF}) e ajustar a corrente do motor.',
    teoria: `
<p>A entrada <b>D1</b> é um comando por <b>nível</b>: enquanto D1 receber 220 Vca (referência em A2) o motor fica acionado; quando a tensão some, a chave para o motor (com rampa de desaceleração, se ajustada).</p>
<p>A tensão em D1 deve vir <b>da mesma fase que alimenta A1</b> — por isso o contato da seletora é ligado entre A1 e D1 (item 11.1).</p>
<p><b>Motor Eberle 3/4 cv</b>: 220 V Δ / 380 V Y, 2,70 A / 1,55 A. Na rede {VFF} o fechamento é <b>{FECH}</b>: {FECHDESC}</p>
<p><b>Ajuste Motor Current</b> (item 12.4): {MCCALC}. Esse valor define todas as proteções do motor.</p>`,
    passos: [
      'Monte a potência: L1/L2/L3 → 1L1/3L2/5L3 e 2T1/4T2/6T3 → U1/V1/W1. {FECHLIG} e aterre o motor (PE, cabo verde).',
      'Controle: fase em A1, neutro em A2.',
      'Comando: A1 → SEL1:13 e SEL1:14 → D1.',
      'Ajuste Motor Current em {MC}, Accel Time em 5 s, Pedestal 30 %, Decel OFF.',
      'Ligue a chave geral, gire SEL1 para 1 e observe READY piscando na rampa, RUN em tensão plena. Volte SEL1 para 0.'
    ],
    regras: [...R_POT, ...R_MOTOR, ...R_SEL,
      { type: 'trim', key: 'current', auto: 0.07, label: 'Trimpot Motor Current ≈ {MC}' }],
    diagrama: { components: [BUS, SSWB, MOT, SEL], links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR, ...LINKS_SEL] },
    testes: [T_PARTIDA_SEL],
    perguntas: [
      { q: 'Por que o motor deste kit é fechado em {FECH} nesta bancada ({VFF} entre fases)?', opcoes: ['Porque a soft-starter exige {FECH}', 'Porque cada bobina é de 220 V e, em {FECH}, recebe exatamente 220 V com {VFF} entre fases', 'Porque reduz a corrente de partida', 'Porque o motor tem 4 polos'], certa: 1, exp: '{FECHEXP}' },
      { q: 'Nesta rede ({VFF}), o ajuste correto de Motor Current para o motor do kit com a SSW-05 de 3 A é:', opcoes: ['100 %', '30 %', '{MC}', '{MCWRONG}'], certa: 2, exp: '{MCCALC}. {MCWRONG} seria o ajuste para a outra tensão ({FECHOUTRO}).' },
      { q: 'A entrada D1 da SSW-05 funciona como:', opcoes: ['Pulso: um toque liga, outro desliga', 'Nível: ligado enquanto houver 220 Vca', 'Entrada analógica 0-10 V', 'Entrada 24 Vcc'], certa: 1, exp: 'D1 é "Aciona/Desaciona" por nível (item 4). Para botoeiras sem retenção é preciso um selo (ex. 4 e 5).' }
    ]
  });

  /* =====================================================================
     EX03
     ===================================================================== */
  const H1 = { type: 'lamp', x: 520, y: 520, label: 'H1', color: '#19b56a', top: 'H1.X1', bottom: 'H1.X2' };
  const H3 = { type: 'lamp', x: 600, y: 520, label: 'H3', color: '#f3c412', top: 'H3.X1', bottom: 'H3.X2' };
  const KA1C = { type: 'coil', x: 680, y: 520, label: 'KA1', top: 'KA1.A1', bottom: 'KA1.A2' };
  const KA1NF = { type: 'contact', x: 760, y: 470, kind: 'NF', style: 'relay', label: 'KA1', top: 'KA1.21', bottom: 'KA1.22' };
  const H2 = { type: 'lamp', x: 760, y: 545, label: 'H2', color: '#e03a2e', top: 'H2.X1', bottom: 'H2.X2' };
  const STUB24 = { type: 'rail', x1: 440, x2: 480, y: 420, label: '+24 Vcc', term: 'FONTE.24Va' };
  const RAIL0 = { type: 'rail', x1: 480, x2: 960, y: 600, label: '0 Vcc', term: 'FONTE.0Va' };

  EX.push({
    id: 'ex03', nivel: 'Intermediário', titulo: 'Sinalização de estado pelas saídas a relé',
    resumo: 'Usar os relés "Operação" (13-14/23) e "Tensão plena" (14/23-24) para acender lâmpadas 24 Vcc e um relé auxiliar.',
    objetivo: 'Entender as duas saídas a relé da SSW-05 (item 13) e usá-las para sinalizar: H3 amarela = em operação (inclui rampas), H1 verde = tensão plena, H2 vermelha = parado (via contato NF de KA1).',
    teoria: `
<p>A SSW-05 Plus tem <b>dois relés</b> com um borne em comum (item 13):</p>
<ul>
<li><b>Operação</b> (13 → 14/23): fecha ao receber o comando de aciona e abre só no fim da rampa de desaceleração ou no desaciona.</li>
<li><b>Tensão plena</b> (14/23 → 24): fecha quando o motor está com 100 % da tensão (by-pass fechado).</li>
</ul>
<p>Os contatos são <b>secos</b> (1 A 250 Vca): podem chavear 24 Vcc das lâmpadas e das bobinas KA. Alimente o 13 com +24 Vcc e distribua a partir de 14/23 e 24.</p>
<p>Para sinalizar <b>"parado"</b> não há saída direta: usa-se KA1 energizado pelo relé de operação e um contato <b>NF</b> (21-22) de KA1 para a lâmpada vermelha — um inversor lógico com relé.</p>`,
    passos: [
      'Mantenha o circuito do exercício 2 (potência, A1/A2 e SEL1).',
      '+24 Vcc → SSW:13. SSW:14/23 → H3:X1 (amarela) e → KA1:A1. SSW:24 → H1:X1 (verde).',
      'KA1:21 ← +24 Vcc (junto com o 13). KA1:22 → H2:X1 (vermelha).',
      'Todos os X2 e KA1:A2 → 0 Vcc.',
      'Teste: parado = H2; na rampa = H3; em regime = H3 + H1.'
    ],
    regras: [...R_POT, ...R_MOTOR, ...R_SEL,
      { type: 'net', terms: ['FONTE.24Va', 'SSW.13', 'KA1.21'], label: '+24 Vcc no comum 13 da SSW e no NF 21 de KA1' },
      { type: 'net', terms: ['SSW.1423', 'H3.X1', 'KA1.A1'], label: 'Relé Operação (14/23) → H3 amarela e bobina KA1' },
      { type: 'net', terms: ['SSW.24', 'H1.X1'], label: 'Relé Tensão plena (24) → H1 verde' },
      { type: 'net', terms: ['KA1.22', 'H2.X1'], label: 'Contato NF de KA1 (22) → H2 vermelha' },
      { type: 'net', terms: ['FONTE.0Va', 'H1.X2', 'H3.X2', 'H2.X2', 'KA1.A2'], label: 'Retorno 0 Vcc das lâmpadas e de KA1' }],
    diagrama: { components: [BUS, SSWB, MOT, SEL, STUB24, RAIL0, H1, H3, KA1C, KA1NF, H2],
      links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR, ...LINKS_SEL,
        { a: 'FONTE.24Va', b: 'SSW.13', via: [[450, 420], [450, 308]] },
        { a: 'SSW.13', b: 'KA1.21', via: [[760, 308]] },
        { a: 'SSW.1423', b: 'H3.X1', via: [[600, 328]] },
        { a: 'H3.X1', b: 'KA1.A1', via: [[600, 328], [680, 328]] },
        { a: 'SSW.24', b: 'H1.X1', via: [[520, 348]] },
        { a: 'H1.X2', b: 'FONTE.0Va', via: [[520, 600]] },
        { a: 'H3.X2', b: 'FONTE.0Va', via: [[600, 600]] },
        { a: 'KA1.A2', b: 'FONTE.0Va', via: [[680, 600]] },
        { a: 'KA1.22', b: 'H2.X1' },
        { a: 'H2.X2', b: 'FONTE.0Va', via: [[760, 600]] }] },
    testes: [
      { nome: 'Sinalização parado / rampa / regime', setup: sb => { sb.setTrim('accel', 8); sb.setTrim('decel', 0); }, passos: [
        { do: 'bench', on: true, log: 'Chave geral ligada (Accel Time forçado em 8 s para o teste)' }, { do: 'wait', s: 1 },
        { expect: 'lamp', id: 'H2', msg: 'Parado: H2 vermelha acesa' },
        { expect: 'lamps.H3', lt: 0.5, msg: 'Parado: H3 apagada' }, { expect: 'lamps.H1', lt: 0.5, msg: 'Parado: H1 apagada' },
        { do: 'act', id: 'SEL1', v: true, log: 'SEL1 → 1' }, { do: 'wait', s: 2 },
        { expect: 'lamp', id: 'H3', msg: 'Em rampa: H3 amarela acesa' }, { expect: 'lamps.H1', lt: 0.5, msg: 'Em rampa: H1 ainda apagada' },
        { expect: 'lamps.H2', lt: 0.5, msg: 'Em rampa: H2 apagada (KA1 energizado)' },
        { expect: 'ssw.state', eq: 'run', within: 15, msg: 'Chegou a tensão plena' }, { do: 'wait', s: 0.3 },
        { expect: 'lamp', id: 'H1', msg: 'Regime: H1 verde acesa' }, { expect: 'lamp', id: 'H3', msg: 'Regime: H3 continua acesa' },
        { do: 'act', id: 'SEL1', v: false, log: 'SEL1 → 0' }, { do: 'wait', s: 1 },
        { expect: 'lamp', id: 'H2', msg: 'Parado novamente: H2 acesa' }, { expect: 'noDamage', msg: 'Nada danificado' }] }
    ],
    perguntas: [
      { q: 'O contato 14/23-24 (Tensão plena) fecha quando:', opcoes: ['Recebe o comando de aciona', 'O motor está com 100 % da tensão (by-pass)', 'Ocorre uma falha', 'A eletrônica é energizada'], certa: 1, exp: 'Item 13: fecha com tensão plena e abre no comando de desaciona.' },
      { q: 'Para acender uma lâmpada "motor parado" foi preciso usar KA1 porque:', opcoes: ['Os relés da SSW não suportam 24 Vcc', 'A SSW-05 não tem saída NF; o NF de KA1 inverte o sinal de operação', 'As lâmpadas precisam de 220 V', 'KA1 amplifica a corrente'], certa: 1, exp: 'Os dois relés da SSW-05 são NA. O contato NF 21-22 de KA1 inverte a lógica.' }
    ]
  });

  /* =====================================================================
     EX04
     ===================================================================== */
  const RAIL24 = { type: 'rail', x1: 440, x2: 960, y: 420, label: '+24 Vcc', term: 'FONTE.24Va' };
  const RAIL0B = { type: 'rail', x1: 440, x2: 960, y: 630, label: '0 Vcc', term: 'FONTE.0Va' };
  const EMGC = { type: 'contact', x: 560, y: 452, kind: 'NF', style: 'estop', label: 'EMG', top: 'EMG.11', bottom: 'EMG.12', h: 40 };
  const S0C = { type: 'contact', x: 560, y: 497, kind: 'NF', style: 'pb', label: 'S0', top: 'S0.11', bottom: 'S0.12', h: 40 };
  const S1C = { type: 'contact', x: 560, y: 542, kind: 'NA', style: 'pb', label: 'S1', top: 'S1.13', bottom: 'S1.14', h: 40 };
  const KA1NA = { type: 'contact', x: 640, y: 542, kind: 'NA', style: 'relay', label: 'KA1', top: 'KA1.13', bottom: 'KA1.14', h: 40 };
  const KA1C2 = { type: 'coil', x: 560, y: 592, label: 'KA1', top: 'KA1.A1', bottom: 'KA1.A2', h: 36 };
  const KA1NA2 = { type: 'contact', x: 470, y: 250, kind: 'NA', style: 'relay', label: 'KA1', top: 'KA1.43', bottom: 'KA1.44' };

  EX.push({
    id: 'ex04', nivel: 'Intermediário', titulo: 'Comando por botoeiras com relé auxiliar (selo em 24 Vcc)',
    resumo: 'Circuito liga/desliga com S1 (liga), S0 (desliga), emergência e selo em KA1; o contato de KA1 leva 220 Vca à entrada D1.',
    objetivo: 'Separar o circuito de comando (24 Vcc, botoeiras e KA1) do circuito da soft-starter (220 Vca em D1), usando um contato NA de KA1 como interface — a forma mais comum de integrar botoeiras e CLPs à SSW-05.',
    teoria: `
<p>Como D1 é por nível, botoeiras sem retenção precisam de um <b>circuito de selo</b>. Aqui o selo é feito em 24 Vcc com o relé auxiliar <b>KA1</b>:</p>
<ul>
<li>+24 → EMG (NF) → S0 (NF) → S1 (NA) → bobina KA1 → 0 V.</li>
<li>Selo: contato NA 13-14 de KA1 em paralelo com S1.</li>
<li>Interface: contato NA <b>43-44</b> de KA1 entre a fase de A1 e D1 (220 Vca). Os contatos do CA3KN suportam 230 Vca.</li>
</ul>
<p>Com a emergência acionada o selo cai e D1 perde tensão: a SSW-05 para o motor. Enquanto EMG estiver travada, S1 não consegue ligar KA1.</p>
<p><b>Atenção:</b> nunca misture os dois circuitos. Bobina de KA em 220 Vca ou D1 em 24 Vcc não funcionam — e a bobina queima.</p>`,
    passos: [
      'Mantenha potência, motor, A1 e A2 do exercício 2 (remova a seletora SEL1 do D1).',
      'Comando 24 Vcc: +24 → EMG:11; EMG:12 → S0:11; S0:12 → S1:13; S1:14 → KA1:A1; KA1:A2 → 0 Vcc.',
      'Selo: S0:12 → KA1:13 e KA1:14 → KA1:A1 (paralelo com S1).',
      'Interface 220 Vca: A1 → KA1:43; KA1:44 → D1.',
      'Teste: S1 liga e mantém; S0 desliga; emergência bloqueia.'
    ],
    regras: [...R_POT, ...R_MOTOR,
      { type: 'net', terms: ['FONTE.24Va', 'EMG.11'], label: '+24 Vcc na emergência (11)' },
      { type: 'net', terms: ['EMG.12', 'S0.11'], label: 'Emergência (12) → S0 desliga (11)' },
      { type: 'net', terms: ['S0.12', 'S1.13', 'KA1.13'], label: 'S0 (12) → S1 liga (13) e selo KA1 (13)' },
      { type: 'net', terms: ['S1.14', 'KA1.14', 'KA1.A1'], label: 'S1 (14) e selo (14) → bobina KA1 (A1)' },
      { type: 'net', terms: ['KA1.A2', 'FONTE.0Va'], label: 'Bobina KA1 (A2) → 0 Vcc' },
      { type: 'net', terms: ['SSW.A1', 'KA1.43'], label: 'Fase (do A1) no contato NA 43 de KA1' },
      { type: 'net', terms: ['KA1.44', 'SSW.D1'], label: 'Contato 44 de KA1 → D1' },
      { type: 'notNet', terms: ['SSW.D1', 'SSW.A1'], label: 'D1 passa pelo contato de KA1', msg: 'D1 está ligado direto à fase.' },
      { type: 'notNet', terms: ['FONTE.24Va', 'KA1.A1'], label: 'Bobina KA1 só energiza pelos botões', msg: 'KA1:A1 está direto no +24 Vcc: o relé fica sempre ligado.' }],
    diagrama: { components: [BUS, SSWB, MOT, KA1NA2, RAIL24, RAIL0B, EMGC, S0C, S1C, KA1NA, KA1C2],
      links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR,
        { a: 'FONTE.L1a', b: 'KA1.43', via: [[470, 40]] },
        { a: 'KA1.44', b: 'SSW.D1', via: [[470, 290], [380, 290], [380, 262]] },
        { a: 'FONTE.24Va', b: 'EMG.11', via: [[560, 420]] },
        { a: 'EMG.12', b: 'S0.11' },
        { a: 'S0.12', b: 'S1.13' },
        { a: 'S0.12', b: 'KA1.13', via: [[560, 519], [640, 519]] },
        { a: 'S1.14', b: 'KA1.A1' },
        { a: 'KA1.14', b: 'KA1.A1', via: [[640, 568], [560, 568]] },
        { a: 'KA1.A2', b: 'FONTE.0Va', via: [[560, 630]] }] },
    testes: [
      { nome: 'Liga / desliga / emergência', passos: [
        { do: 'bench', on: true, log: 'Chave geral ligada' }, { do: 'wait', s: 1 },
        { expect: 'ssw.state', eq: 'ready', msg: 'SSW-05 em READY' }, { expect: 'act', id: 'KA1', eq: false, msg: 'KA1 desligado ao energizar' },
        { do: 'press', id: 'S1', dur: 0.4, log: 'Pulso em S1 (liga)' }, { do: 'wait', s: 0.3 },
        { expect: 'act', id: 'KA1', msg: 'KA1 energizado e selado após soltar S1' },
        { expect: 'ssw.state', eq: 'accel', msg: 'D1 recebeu 220 Vca pelo contato 43-44: partida iniciada' },
        { expect: 'ssw.state', eq: 'run', within: 25, msg: 'Motor em tensão plena' },
        { do: 'press', id: 'S0', dur: 0.4, log: 'Pulso em S0 (desliga)' }, { do: 'wait', s: 0.3 },
        { expect: 'act', id: 'KA1', eq: false, msg: 'KA1 desligou' }, { expect: 'ssw.relayOp', eq: false, within: 25, msg: 'SSW-05 parou o motor' },
        { do: 'press', id: 'S1', dur: 0.4, log: 'Liga de novo' }, { expect: 'ssw.state', eq: 'run', within: 25, msg: 'Partiu de novo' },
        { do: 'act', id: 'EMG', v: true, log: 'Emergência acionada' }, { do: 'wait', s: 0.3 },
        { expect: 'act', id: 'KA1', eq: false, msg: 'Emergência derrubou KA1' }, { expect: 'ssw.relayOp', eq: false, within: 25, msg: 'Motor parado pela emergência' },
        { do: 'press', id: 'S1', dur: 0.4, log: 'S1 com emergência travada' }, { do: 'wait', s: 0.3 },
        { expect: 'act', id: 'KA1', eq: false, msg: 'Com a emergência travada, S1 não liga' },
        { do: 'act', id: 'EMG', v: false, log: 'Emergência destravada' }, { do: 'wait', s: 0.3 },
        { expect: 'act', id: 'KA1', eq: false, msg: 'Destravar a emergência não religa sozinho (sem selo)' },
        { expect: 'noDamage', msg: 'Nada danificado' }] }
    ],
    perguntas: [
      { q: 'Por que a bobina de KA1 não pode ser ligada entre A1 e D1?', opcoes: ['Porque a bobina é 24 Vcc e ali há 220 Vca', 'Porque KA1 não tem contatos suficientes', 'Porque D1 precisa de 24 Vcc', 'Pode ser ligada normalmente'], certa: 0, exp: 'Os KA do kit são CA3KN22BD, bobina 24 Vcc. Em 220 Vca a bobina queima.' },
      { q: 'A função do contato 43-44 de KA1 neste circuito é:', opcoes: ['Fazer o selo', 'Isolar o comando 24 Vcc do circuito 220 Vca da SSW-05', 'Proteger contra sobrecarga', 'Sinalizar falha'], certa: 1, exp: 'É a interface: o comando é feito em 24 Vcc e o contato seco leva a fase até D1.' },
      { q: 'Se a rampa de desaceleração estiver em 10 s e for pressionado S0, o motor:', opcoes: ['Para instantaneamente', 'Desacelera em rampa e o relé Operação abre só no fim', 'Continua ligado', 'Entra em falha'], certa: 1, exp: 'Item 13: o relé Operação abre no final da rampa de desaceleração.' }
    ]
  });

  /* =====================================================================
     EX05
     ===================================================================== */
  const S0C5 = { type: 'contact', x: 480, y: 250, kind: 'NF', style: 'pb', label: 'S0', top: 'S0.11', bottom: 'S0.12' };
  const S1C5 = { type: 'contact', x: 480, y: 330, kind: 'NA', style: 'pb', label: 'S1', top: 'S1.13', bottom: 'S1.14' };
  const SELO5 = { type: 'contact', x: 560, y: 330, kind: 'NA', style: 'relay', label: 'SSW 13-14/23', top: 'SSW.13@c', bottom: 'SSW.1423@c' };
  const S2C5 = { type: 'contact', x: 640, y: 330, kind: 'NA', style: 'pb', label: 'S2 reset', top: 'S2.13', bottom: 'S2.14' };

  EX.push({
    id: 'ex05', nivel: 'Intermediário', titulo: 'Botoeiras com selo pelo relé de operação da própria SSW-05',
    resumo: 'Circuito do item 11.3 do manual: S1/S0 em 220 Vca, selo pelo contato 13-14/23 e reset por botoeira em D2.',
    objetivo: 'Montar o comando liga/desliga sem relé auxiliar, usando o relé de operação da SSW-05 como selo, e fazer o reset remoto pela entrada D2 (item 16).',
    teoria: `
<p>O relé <b>Operação (13-14/23)</b> fecha assim que a SSW-05 recebe o comando de aciona. Se o colocarmos em <b>paralelo com S1</b>, ele mantém D1 energizado depois que S1 é solto — um selo feito pela própria chave (item 11.3).</p>
<p>S0 (NF) em série interrompe o selo. Como os contatos das botoeiras do kit suportam 230 Vca, todo o comando fica em <b>220 Vca</b> na mesma fase de A1.</p>
<p><b>Reset remoto:</b> uma botoeira NA ligada entre a fase e <b>D2</b> faz o reset com pulso de ≥ 0,5 s. Use-a apenas após uma falha: reset com o motor em regime abre os relés de by-pass sob carga (item 16).</p>
<p><b>Por que a rampa de desaceleração fica OFF aqui?</b> Com rampa, o relé Operação só abre no fim da desaceleração; se S0 for solto antes disso, o selo re-energiza D1 e o motor volta a acelerar.</p>`,
    passos: [
      'Mantenha potência, motor, A1 e A2 do exercício 2 (sem SEL1 e sem KA1).',
      'Comando 220 Vca: A1 → S0:11; S0:12 → S1:13; S1:14 → D1.',
      'Selo: S0:12 → SSW:13; SSW:14/23 → D1.',
      'Reset: A1 → S2:13; S2:14 → D2.',
      'Decel Time em OFF. Teste liga/desliga. Provoque uma falha (freio virtual 300 %) e faça o reset por S2.'
    ],
    regras: [...R_POT, ...R_MOTOR,
      { type: 'net', terms: ['SSW.A1', 'S0.11', 'S2.13'], label: 'Fase (do A1) em S0 desliga (11) e em S2 reset (13)' },
      { type: 'net', terms: ['S0.12', 'S1.13', 'SSW.13'], label: 'S0 (12) → S1 liga (13) e comum 13 do relé Operação' },
      { type: 'net', terms: ['S1.14', 'SSW.1423', 'SSW.D1'], label: 'S1 (14) e relé Operação (14/23) → D1' },
      { type: 'net', terms: ['S2.14', 'SSW.D2'], label: 'S2 (14) → D2 (reset)' },
      { type: 'notNet', terms: ['SSW.D1', 'SSW.A1'], label: 'D1 passa pelas botoeiras', msg: 'D1 está ligado direto à fase.' },
      { type: 'notNet', terms: ['SSW.24', 'SSW.D1', 'SSW.1423'], label: 'Borne 24 (tensão plena) fora do selo', msg: 'O borne 24 não deve entrar no selo (ele só fecha em tensão plena).' },
      { type: 'trim', key: 'decel', min: 0, max: 0, label: 'Decel Time em OFF' }],
    diagrama: { components: [BUS, SSWB, MOT, S0C5, S1C5, SELO5, S2C5],
      links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR,
        { a: 'FONTE.L1a', b: 'S0.11', via: [[480, 40]] },
        { a: 'S0.12', b: 'S1.13' },
        { a: 'S0.12', b: 'SSW.13@c', via: [[480, 290], [560, 290]] },
        { a: 'S1.14', b: 'SSW.D1', via: [[480, 370], [440, 370], [440, 262]] },
        { a: 'SSW.1423@c', b: 'S1.14', via: [[560, 370], [480, 370]] },
        { a: 'FONTE.L1a', b: 'S2.13', via: [[640, 40]] },
        { a: 'S2.14', b: 'SSW.D2', via: [[640, 390], [380, 390], [380, 282]] }] },
    testes: [
      { nome: 'Liga, selo, desliga e reset por D2', setup: sb => { sb.setTrim('decel', 0); }, passos: [
        { do: 'bench', on: true, log: 'Chave geral ligada' }, { do: 'wait', s: 1 },
        { expect: 'ssw.state', eq: 'ready', msg: 'SSW-05 em READY' },
        { do: 'press', id: 'S1', dur: 0.4, log: 'Pulso em S1' }, { do: 'wait', s: 0.3 },
        { expect: 'ssw.state', eq: 'accel', msg: 'Partida iniciada e mantida pelo selo 13-14/23' },
        { expect: 'ssw.state', eq: 'run', within: 25, msg: 'Motor em tensão plena' },
        { do: 'press', id: 'S0', dur: 0.4, log: 'Pulso em S0' }, { do: 'wait', s: 0.3 },
        { expect: 'ssw.relayOp', eq: false, within: 5, msg: 'S0 derrubou o selo: SSW-05 parou' },
        { expect: 'motor.n', lt: 100, within: 15, msg: 'Motor parado' },
        { do: 'load', v: 3.0, log: 'Freio virtual em 300 % (rotor bloqueado)' },
        { do: 'press', id: 'S1', dur: 0.4, log: 'Pulso em S1 com o motor travado' },
        { expect: 'fault', within: 30, msg: 'SSW-05 entrou em falha (STALL ou OVERCURRENT)' },
        { expect: 'ssw.relayOp', eq: false, msg: 'Na falha o relé Operação abriu e o selo caiu' },
        { do: 'load', v: 0, log: 'Freio virtual removido' },
        { do: 'press', id: 'S2', dur: 0.7, log: 'Pulso de 0,7 s em S2 (reset por D2)' }, { do: 'wait', s: 0.5 },
        { expect: 'ssw.state', eq: 'ready', msg: 'Falha resetada pela entrada D2 → READY' },
        { expect: 'noDamage', msg: 'Nada danificado' }] }
    ],
    perguntas: [
      { q: 'Qual contato da SSW-05 é usado como selo no item 11.3 do manual?', opcoes: ['14/23 – 24 (Tensão plena)', '13 – 14/23 (Operação)', 'DI1 – DI2', 'A1 – A2'], certa: 1, exp: 'O relé Operação fecha com o comando de aciona, logo mantém D1 após soltar S1.' },
      { q: 'O pulso mínimo em D2 para efetuar o reset é de:', opcoes: ['50 ms', '0,5 s', '5 s', '15 min'], certa: 1, exp: 'Item 16: botoeira pulsante (0,5 segundos) na DI2.' },
      { q: 'Acionar o reset com o motor em tensão plena:', opcoes: ['Não tem efeito', 'Abre os relés de by-pass sob carga, reduzindo a vida útil', 'Aumenta a corrente do motor', 'Desarma o disjuntor'], certa: 1, exp: 'Item 16 – ATENÇÃO: reset só após a ocorrência de erro.' }
    ]
  });

  /* =====================================================================
     EX06
     ===================================================================== */
  EX.push({
    id: 'ex06', nivel: 'Avançado', titulo: 'Ajustes, imagem térmica e proteção de sobrecarga',
    resumo: 'Ajustar os quatro trimpots, provocar sobrecarga e rotor bloqueado com o freio virtual e comparar reset MAN e AUTO.',
    objetivo: 'Dominar os ajustes da SSW-05 (item 12), observar a atuação da sobrecarga eletrônica classe 10 (item 15) e do rotor bloqueado, e entender o reset manual e automático (item 16).',
    teoria: `
<p><b>Trimpots</b> (item 12): Pedestal Voltage 30–80 % (tensão inicial — ajuste para o motor começar a girar logo no comando); Accel Time 1–20 s; Decel Time OFF–20 s (só para bombas, golpe de aríete); Motor Current 30–100 % = I<sub>motor</sub>/I<sub>SSW</sub>.</p>
<p><b>Sobrecarga eletrônica</b> (item 15.1): a chave calcula uma <i>imagem térmica</i> do motor com a corrente eficaz. A curva é classe 10: quanto maior a corrente em relação à ajustada, menor o tempo até o desarme (≈ 40 s a 200 %, ≈ 10 s a 400 %). A imagem é guardada mesmo sem alimentação e só é zerada se a proteção for desabilitada.</p>
<p><b>Rotor bloqueado</b> (STALL): na transição fim de rampa → by-pass, se I ≥ 2 × I<sub>ajustada</sub>. <b>Sobrecorrente</b>: em regime, I > 3 × I<sub>ajustada</sub> por mais de 1 s.</p>
<p><b>Reset</b>: MAN = botão ou D2; AUTO = 15 min para a maioria das falhas; para sobrecarga, após o tempo de resfriamento. Phase Seq nunca reseta sozinha.</p>
<p>Use o <b>freio virtual</b> (painel de instrumentos) para simular carga no eixo. Ative o <b>tempo acelerado</b> para não esperar minutos.</p>`,
    passos: [
      'Mantenha o circuito do exercício 2 (seletora SEL1).',
      'Ajuste: Motor Current {MC}, Accel Time 10 s, Pedestal 40 %, Decel Time 5 s. Dip 1-5 ON, reset MAN.',
      'Parta o motor. Com ele em regime, aplique freio virtual {LOADOVL} e aguarde OVERLOAD (use tempo acelerado).',
      'Tente o reset logo em seguida (é recusado: imagem térmica alta). Retire a carga, espere esfriar e faça o reset.',
      'Com o motor parado, aplique freio 300 % e parta: observe STALL na transição para o by-pass.',
      'Mude o dip 6 para AUTO e repita a sobrecarga: a chave volta a READY sozinha após resfriar.'
    ],
    regras: [...R_POT, ...R_MOTOR, ...R_SEL,
      { type: 'trim', key: 'current', auto: 0.05, label: 'Motor Current = {MC} (±5)' },
      { type: 'trim', key: 'accel', min: 9, max: 11, label: 'Accel Time = 10 s' },
      { type: 'trim', key: 'pedestal', min: 0.36, max: 0.44, label: 'Pedestal Voltage = 40 %' },
      { type: 'trim', key: 'decel', min: 4, max: 6, label: 'Decel Time = 5 s' },
      { type: 'dip', want: { 0: true, 1: true, 2: true, 3: true, 4: true }, label: 'Proteções 1 a 5 habilitadas (ON)' }],
    diagrama: { components: [BUS, SSWB, MOT, SEL], links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR, ...LINKS_SEL] },
    testes: [
      { nome: 'Sobrecarga em regime desarma por OVERLOAD', passos: [
        { do: 'bench', on: true }, { do: 'wait', s: 1 }, { do: 'act', id: 'SEL1', v: true, log: 'Partida' },
        { expect: 'ssw.state', eq: 'run', within: 30, msg: 'Motor em regime' },
        { do: 'load', v: 2.5, v220: 1.6, log: 'Freio virtual {LOADOVL}' },
        { expect: 'fault', code: 'OVERLOAD', within: 120, msg: 'Sobrecarga eletrônica atuou (LED OVERLOAD)' },
        { do: 'load', v: 0 }, { do: 'act', id: 'SEL1', v: false },
        { do: 'reset', log: 'Reset imediato' }, { do: 'wait', s: 0.5 },
        { expect: 'fault', code: 'OVERLOAD', msg: 'Reset recusado com a imagem térmica ainda alta' },
        { do: 'wait', s: 400, log: 'Aguardando resfriamento (400 s simulados)' },
        { do: 'reset', log: 'Reset após resfriar' }, { do: 'wait', s: 0.5 },
        { expect: 'ssw.state', eq: 'ready', msg: 'Reset aceito → READY' }, { expect: 'noDamage', msg: 'Motor íntegro (proteção atuou a tempo)' }] },
      { nome: 'Eixo travado em regime → OVERCURRENT', rede: '380/220', passos: [
        { do: 'bench', on: true }, { do: 'wait', s: 1 }, { do: 'act', id: 'SEL1', v: true, log: 'Partida sem carga' },
        { expect: 'ssw.state', eq: 'run', within: 30, msg: 'Motor em regime (LED RUN)' },
        { do: 'load', v: 3.0, log: 'Freio virtual 300 % com o motor em regime' },
        { expect: 'fault', code: 'OVERCURRENT', within: 5, msg: 'OVERCURRENT: I > 3 × ajustada por mais de 1 s' },
        { do: 'load', v: 0 }, { do: 'act', id: 'SEL1', v: false }, { expect: 'noDamage', msg: 'Motor íntegro' }] },
      { nome: 'Eixo travado em regime (rede 220 V) → autoproteção da SSW', rede: '220/127', passos: [
        { do: 'bench', on: true }, { do: 'wait', s: 1 }, { do: 'act', id: 'SEL1', v: true, log: 'Partida sem carga' },
        { expect: 'ssw.state', eq: 'run', within: 30, msg: 'Motor em regime (LED RUN)' },
        { do: 'load', v: 3.0, log: 'Freio virtual 300 % com o motor em regime' },
        { expect: 'fault', code: 'INTERNAL_5', within: 5, msg: 'Com 90 % o limite de OVERCURRENT (8,1 A) fica acima de 2 × In da chave (6 A): atua a falha interna 5' },
        { do: 'load', v: 0 }, { do: 'act', id: 'SEL1', v: false }, { expect: 'noDamage', msg: 'Motor íntegro' }] },
      { nome: 'Rotor bloqueado na partida', passos: [
        { do: 'bench', on: true }, { do: 'wait', s: 1 }, { do: 'load', v: 3.0, log: 'Freio virtual 300 % (eixo travado)' },
        { do: 'act', id: 'SEL1', v: true, log: 'Partida com o eixo travado' },
        { expect: 'fault', within: 30, msg: 'Falha na partida com rotor bloqueado' },
        { expect: 'fault', code: 'STALL', msg: 'LED STALL (rotor bloqueado) na transição para o by-pass' },
        { do: 'load', v: 0 }, { do: 'act', id: 'SEL1', v: false }, { expect: 'noDamage', msg: 'Motor íntegro' }] },
      { nome: 'Reset automático (dip 6 em AUTO)', passos: [
        { do: 'dip', i: 5, v: true, log: 'Dip 6 → AUTO (forçado no teste)' },
        { do: 'bench', on: true }, { do: 'wait', s: 1 }, { do: 'act', id: 'SEL1', v: true },
        { expect: 'ssw.state', eq: 'run', within: 30, msg: 'Motor em regime' },
        { do: 'load', v: 2.5, v220: 1.6 }, { expect: 'fault', code: 'OVERLOAD', within: 120, msg: 'OVERLOAD' },
        { do: 'load', v: 0 }, { do: 'act', id: 'SEL1', v: false },
        { expect: 'ssw.state', eq: 'ready', within: 900, msg: 'Voltou a READY sozinha após o tempo de resfriamento' }] }
    ],
    perguntas: [
      { q: 'Com Motor Current em 100 % (fábrica) e o motor de 1,55 A, a proteção de sobrecarga:', opcoes: ['Atua mais cedo', 'Só atuaria acima de ~3 A — o motor pode queimar antes', 'Não muda nada', 'Bloqueia a partida'], certa: 1, exp: 'As proteções são relativas à corrente ajustada. Ajuste errado = motor desprotegido.' },
      { q: 'O que acontece com a imagem térmica quando a eletrônica (A1-A2) é desligada?', opcoes: ['É zerada', 'É guardada e volta ao religar', 'Dobra', 'Passa para o motor'], certa: 1, exp: 'Item 15.1, nota 1. Desligar e religar não "esfria" o motor.' },
      { q: 'Com Motor Current em 100 % e o eixo travado em regime, a SSW-05 do kit acusa:', opcoes: ['OVERCURRENT', 'Falha interna de 5 piscadas (sobrecorrente no by-pass)', 'PHASE LOSS', 'Nenhuma falha'], certa: 1, exp: 'O limite de OVERCURRENT passa a 3 × 3 A = 9 A; a corrente de rotor bloqueado (~6,5 A) não chega lá, mas passa de 2 × In da chave (6 A). Quem atua é a autoproteção da SSW — sinal de ajuste errado.' },
      { q: 'A rampa de desaceleração deve ser usada principalmente para:', opcoes: ['Economizar energia', 'Reduzir o golpe de aríete em bombas', 'Evitar sobrecorrente', 'Resetar falhas'], certa: 1, exp: 'Item 12.3.' }
    ]
  });

  /* =====================================================================
     EX07
     ===================================================================== */
  EX.push({
    id: 'ex07', nivel: 'Avançado', titulo: 'Diagnóstico: falta de fase, sequência e sentido de rotação',
    resumo: 'Provocar e interpretar PHASE LOSS e PHASE SEQ; inverter o sentido do motor trocando fases na saída.',
    objetivo: 'Reconhecer pelos LEDs cada tipo de falha, saber onde está a causa (entrada, saída ou ajuste) e inverter o sentido de rotação da forma correta.',
    teoria: `
<p><b>Falta de fase</b> (item 14): atua 1 s após faltar uma fase na entrada ou na saída, ou quando a corrente fica abaixo de 30 % da ajustada. Um cabo solto no motor, portanto, aparece como PHASE LOSS — a chave também "enxerga" a saída.</p>
<p><b>Sequência de fase</b>: a chave exige R-S-T na ordem direta. Trocar duas fases <b>na entrada</b> gera falha; trocar duas fases <b>na saída</b> (entre a SSW e o motor) inverte o sentido de rotação <b>sem falha</b> — é assim que se inverte o sentido com soft-starter.</p>
<p>Com a proteção Phase Seq desabilitada (dip 3 OFF), a inversão na entrada não gera falha, mas o motor gira ao contrário.</p>`,
    passos: [
      'Mantenha o circuito do exercício 2 e parta o motor normalmente.',
      'Falta de fase: com o motor parado, retire o cabo 6/T3 → W1 e parta. Observe PHASE LOSS após ~1 s. Recoloque o cabo e dê reset.',
      'Sequência: troque L1 e L2 nas entradas 1/L1 e 3/L2. Observe PHASE SEQ ao energizar. Tente o reset (não aceita). Corrija e dê reset.',
      'Sentido: troque 4/T2 e 6/T3 entre V1 e W1. Parta: o motor gira no sentido anti-horário sem falha.',
      'Desfaça a troca ao terminar. A verificação automática executa esses três cenários sobre a sua montagem.'
    ],
    regras: [...R_POT, ...R_MOTOR, ...R_SEL],
    diagrama: { components: [BUS, SSWB, MOT, SEL], links: [...LINKS_POT_IN, ...LINKS_CTRL, ...LINKS_MOTOR, ...LINKS_SEL] },
    testes: [
      { nome: 'Cabo solto no motor → PHASE LOSS', passos: [
        { do: 'removeWireAt', term: 'SSW.6T3' }, { do: 'bench', on: true }, { do: 'wait', s: 1 },
        { do: 'act', id: 'SEL1', v: true, log: 'Partida com W1 desligado' },
        { expect: 'fault', code: 'PHASE_LOSS', within: 6, msg: 'PHASE LOSS em ~1 s' },
        { expect: 'motor.n', lt: 300, msg: 'Motor não chegou a acelerar' }] },
      { nome: 'Fases trocadas na entrada → PHASE SEQ', passos: [
        { do: 'swapWires', t1: 'SSW.1L1', t2: 'SSW.3L2' }, { do: 'bench', on: true }, { do: 'wait', s: 1 },
        { expect: 'fault', code: 'PHASE_SEQ', within: 2, msg: 'PHASE SEQ ao energizar' },
        { do: 'act', id: 'SEL1', v: true }, { do: 'wait', s: 2 }, { expect: 'motor.n', lt: 10, msg: 'Com a falha, o comando em D1 não parte o motor' },
        { do: 'act', id: 'SEL1', v: false }] },
      { nome: 'Fases trocadas na saída → sentido invertido, sem falha', passos: [
        { do: 'swapWires', t1: 'SSW.4T2', t2: 'SSW.6T3' }, { do: 'bench', on: true }, { do: 'wait', s: 1 },
        { do: 'act', id: 'SEL1', v: true, log: 'Partida com T2/T3 trocados' },
        { expect: 'ssw.state', eq: 'run', within: 30, msg: 'Partiu normalmente' },
        { expect: 'motor.dir', eq: -1, msg: 'Motor girando no sentido anti-horário' },
        { expect: 'noFault', msg: 'Nenhuma falha' }] }
    ],
    perguntas: [
      { q: 'Um cabo solto entre 6/T3 e W1 do motor provoca, na SSW-05:', opcoes: ['PHASE SEQ', 'PHASE LOSS (ela monitora também a saída)', 'OVERLOAD', 'Nada — só o motor vibra'], certa: 1, exp: 'Item 14: falta de fase tanto na entrada quanto na saída.' },
      { q: 'Para inverter o sentido de rotação com soft-starter, deve-se:', opcoes: ['Trocar duas fases na entrada R/S/T', 'Trocar duas fases entre a saída da SSW e o motor', 'Mudar o dip 3', 'Ajustar o Pedestal'], certa: 1, exp: 'Na entrada a chave acusa PHASE SEQ; na saída a inversão é transparente para a chave.' },
      { q: 'A proteção de falta de fase também atua quando:', opcoes: ['A corrente é menor que 30 % da ajustada', 'A tensão A1-A2 cai', 'O motor está em estrela', 'O reset é acionado'], certa: 0, exp: 'Item 14 — por isso Motor Current precisa estar ajustado ao motor real.' }
    ]
  });


  /* =====================================================================
     EX08 — Partida direta com contator (comparação com a soft-starter)
     ===================================================================== */
  const KMC = [
    { type: 'contact', x: 160, y: 300, kind: 'NA', style: 'relay', label: 'KM1', top: 'KM1.1', bottom: 'KM1.2', h: 60 },
    { type: 'contact', x: 230, y: 300, kind: 'NA', style: 'relay', label: '', top: 'KM1.3', bottom: 'KM1.4', h: 60 },
    { type: 'contact', x: 300, y: 300, kind: 'NA', style: 'relay', label: '', top: 'KM1.5', bottom: 'KM1.6', h: 60 }
  ];
  const S0D = { type: 'contact', x: 560, y: 470, kind: 'NF', style: 'pb', label: 'S0', top: 'S0.11', bottom: 'S0.12', h: 40 };
  const S1D = { type: 'contact', x: 560, y: 520, kind: 'NA', style: 'pb', label: 'S1', top: 'S1.13', bottom: 'S1.14', h: 40 };
  const SELOD = { type: 'contact', x: 640, y: 520, kind: 'NA', style: 'relay', label: 'KM1', top: 'KM1.13', bottom: 'KM1.14', h: 40 };
  const KM1C = { type: 'coil', x: 560, y: 585, label: 'KM1', top: 'KM1.A1', bottom: 'KM1.A2', h: 50 };
  const LINKS_MOTOR_KM = LINKS_MOTOR.map(l => {
    const map = { 'SSW.2T1': 'KM1.2', 'SSW.4T2': 'KM1.4', 'SSW.6T3': 'KM1.6' };
    return Object.assign({}, l, { a: map[l.a] || l.a, b: map[l.b] || l.b, via: l.a === 'SSW.2T1' ? [[160, 420], [200, 420]] : l.a === 'SSW.6T3' ? [[300, 420], [260, 420]] : l.via });
  });
  EX.push({
    id: 'ex08', nivel: 'Comparativo', titulo: 'Partida direta com contator × soft-starter',
    resumo: 'Partida direta com o contator KM1 (LC1D09, módulo "Contator 3P 9A") para medir o pico de corrente e comparar, no mesmo gráfico, com a partida pela SSW-05.',
    objetivo: 'Montar a partida direta clássica (S0, S1, selo 13-14, contator KM1), registrar o pico de corrente no gráfico ao vivo, fixá-lo como referência e depois fazer a partida suave com a SSW-05 para ver a diferença sobre a mesma curva.',
    teoria: `
<p>Na <b>partida direta</b> os contatos principais de KM1 ligam a rede inteira ao motor de uma vez. O motor parado se comporta quase como um transformador em curto: a corrente salta para <b>Ip/In = 5,0</b> vezes a nominal (placa), cerca de {IPDOL} nesta rede, e cai à medida que o motor acelera — em menos de 1 s com o disco leve do kit. O torque de partida também vem cheio, de uma vez: o "tranco".</p>
<p>Com a <b>SSW-05</b>, a tensão começa no pedestal e sobe em rampa. A corrente fica limitada pela tensão (≈ pedestal × corrente de partida direta no primeiro instante) e o pico se espalha ao longo da rampa.</p>
<p><b>Como fazer a comparação no gráfico ao vivo:</b> 1) faça a partida direta; 2) no gráfico clique em <b>"Fixar curva"</b> — a partida fica guardada como referência tracejada; 3) monte a partida com a SSW-05 (exercício 2, ou "Montar gabarito") e dê a partida: o gráfico alinha as duas partidas no mesmo instante e mostra os dois picos lado a lado.</p>
<p class="muted">Na bancada real a partida direta deve ter proteção de sobrecarga (relé térmico ou disjuntor-motor). Aqui a proteção é o disjuntor C10 da bancada, que não atua com a corrente de partida (curva C: atuação magnética acima de 5–10 × 10 A).</p>`,
    passos: [
      'Potência: L1 → KM1:1, L2 → KM1:3, L3 → KM1:5; KM1:2 → U1, KM1:4 → V1, KM1:6 → W1. {FECHLIG} e aterre o motor (PE).',
      'Comando 24 Vcc: +24 → S0:11; S0:12 → S1:13; S1:14 → KM1:A1; KM1:A2 → 0 Vcc.',
      'Selo: S0:12 → KM1:13 e KM1:14 → KM1:A1 (paralelo com S1).',
      'Abra o gráfico (janela de 10 s), ligue a chave geral e pressione S1: observe o pico. Pressione S0.',
      'Clique em "Fixar curva" no gráfico. Depois monte a partida com a SSW-05 (exercício 2) e compare os picos.'
    ],
    regras: [
      { type: 'sswPower', ins: ['KM1.1', 'KM1.3', 'KM1.5'], allowWrongSeq: true, label: 'Rede L1/L2/L3 nos contatos principais 1, 3, 5 de KM1' },
      { type: 'motor', conn: 'auto', outs: ['KM1.2', 'KM1.4', 'KM1.6'], label: 'Motor em {FECH} nas saídas 2, 4, 6 de KM1' },
      { type: 'pe', label: 'Aterramento da carcaça (PE)' },
      { type: 'net', terms: ['FONTE.24Va', 'S0.11'], label: '+24 Vcc em S0 desliga (11)' },
      { type: 'net', terms: ['S0.12', 'S1.13', 'KM1.13'], label: 'S0 (12) → S1 liga (13) e selo KM1 (13)' },
      { type: 'net', terms: ['S1.14', 'KM1.14', 'KM1.A1'], label: 'S1 (14) e selo (14) → bobina KM1 (A1)' },
      { type: 'net', terms: ['KM1.A2', 'FONTE.0Va'], label: 'Bobina KM1 (A2) → 0 Vcc' },
      { type: 'notNet', terms: ['FONTE.24Va', 'KM1.A1'], label: 'Bobina só energiza pelos botões', msg: 'KM1:A1 está direto no +24 Vcc: o motor partiria sozinho ao ligar a bancada.' }
    ],
    diagrama: { components: [BUS, MOT, ...KMC, RAIL24, RAIL0B, S0D, S1D, SELOD, KM1C],
      links: [
        { a: 'FONTE.L1a', b: 'KM1.1', via: [[160, 40]] }, { a: 'FONTE.L2a', b: 'KM1.3', via: [[230, 60]] }, { a: 'FONTE.L3a', b: 'KM1.5', via: [[300, 80]] },
        ...LINKS_MOTOR_KM,
        { a: 'FONTE.24Va', b: 'S0.11', via: [[560, 420]] },
        { a: 'S0.12', b: 'S1.13' },
        { a: 'S0.12', b: 'KM1.13', via: [[560, 495], [640, 495]] },
        { a: 'S1.14', b: 'KM1.A1' },
        { a: 'KM1.14', b: 'KM1.A1', via: [[640, 550], [560, 550]] },
        { a: 'KM1.A2', b: 'FONTE.0Va', via: [[560, 630]] }] },
    testes: [
      { nome: 'Partida direta: pico de corrente, regime e parada', passos: [
        { do: 'bench', on: true, log: 'Chave geral ligada' }, { do: 'wait', s: 0.5 },
        { expect: 'act', id: 'KM1', eq: false, msg: 'KM1 desligado ao energizar' },
        { do: 'act', id: 'S1', v: true, log: 'S1 pressionado' }, { do: 'wait', s: 0.1 },
        { expect: 'motor.Iline', gt: 5, gt220: 9, msg: 'Corrente de partida direta alta (> 5 A em 380 V / > 9 A em 220 V)' },
        { do: 'act', id: 'S1', v: false, log: 'S1 solto' },
        { expect: 'act', id: 'KM1', msg: 'KM1 selado pelo contato 13-14' },
        { expect: 'motor.n', gt: 1650, within: 3, msg: 'Motor em rotação nominal em menos de 3 s' },
        { expect: 'motor.fedBy', eq: 'dol', msg: 'Motor alimentado direto da rede (sem soft-starter)' },
        { do: 'press', id: 'S0', dur: 0.3, log: 'S0 (desliga)' },
        { expect: 'act', id: 'KM1', eq: false, msg: 'KM1 desligou' },
        { expect: 'motor.n', lt: 100, within: 15, msg: 'Motor parou' },
        { expect: 'noDamage', msg: 'Nada danificado' }] }
    ],
    perguntas: [
      { q: 'Na partida direta deste motor, a corrente no primeiro instante fica em torno de:', opcoes: ['A corrente nominal', '2 × a nominal', '5 × a nominal (Ip/In da placa)', '20 × a nominal'], certa: 2, exp: 'A placa informa Ip/In = 5,0. Com o motor parado não há força contraeletromotriz e a corrente só é limitada pela impedância do motor.' },
      { q: 'Por que o pico de corrente da SSW-05 é menor que o da partida direta?', opcoes: ['Porque ela reduz a frequência', 'Porque ela aplica tensão reduzida (pedestal) e sobe em rampa; a corrente acompanha a tensão', 'Porque ela usa capacitores', 'Porque o motor fica em estrela'], certa: 1, exp: 'A soft-starter controla a tensão eficaz por tiristores. Corrente ∝ tensão; torque ∝ tensão².' },
      { q: 'Qual contato de KM1 faz o selo do botão liga?', opcoes: ['1-2', '13-14', '21-22', '61-62'], certa: 1, exp: '13-14 é o auxiliar NA do contator; em paralelo com S1 mantém a bobina energizada.' }
    ]
  });

  /* ---------- Modo livre ---------- */
  EX.push({
    id: 'livre', nivel: 'Livre', titulo: 'Modo livre (bancada aberta)',
    resumo: 'Monte o que quiser. Sem gabarito, mas com toda a física e proteções ativas.',
    objetivo: 'Explorar o kit sem roteiro. Curto-circuitos desarmam o disjuntor, tensões erradas queimam componentes e a SSW-05 responde como a real.',
    teoria: '<p>Dicas: use <b>Zoom na SSW-05</b> para ajustar trimpots e dip-switches; o painel de instrumentos mostra rotação, corrente e imagem térmica; o botão <b>Reparar</b> substitui componentes queimados.</p>',
    passos: ['Monte livremente.', 'Use "Verificar montagem" para checar curtos e tensões erradas.'],
    regras: [], diagrama: null, testes: [], perguntas: []
  });

  const TOKENS = {
    '380/220': { REDE: '380 V entre fases / 220 V fase-neutro', VFF: '380 V', VFN: '220 V', FECH: 'estrela', FECHOUTRO: 'triângulo em 220 V', FECHLIG: 'Una U2-V2-W2 (estrela)',
      FECHDESC: 'U2, V2 e W2 unidos; U1, V1 e W1 nas saídas T1, T2, T3.', FECHEXP: 'Em estrela cada bobina recebe 380 / √3 = 220 V, a tensão nominal da bobina. Em triângulo receberia 380 V e queimaria.',
      INOM: '1,55 A', IPDOL: '7,8 A (1,55 A × 5)', MC: '52 %', MCWRONG: '90 %', MCCALC: 'I<sub>motor</sub> ÷ I<sub>SSW</sub> = 1,55 A ÷ 3 A = 0,52 → <b>52 %</b>', LOADOVL: '250 %',
      A1A2TXT: 'Na bancada 380/220 V isso significa <b>fase + neutro</b> (220 V). Duas fases (380 V) queimam a eletrônica.' },
    '220/127': { REDE: '220 V entre fases / 127 V fase-neutro', VFF: '220 V', VFN: '127 V', FECH: 'triângulo', FECHOUTRO: 'estrela em 380 V', FECHLIG: 'Ligue U1-W2, V1-U2 e W1-V2 (triângulo)',
      FECHDESC: 'U1-W2, V1-U2 e W1-V2 em pares; cada par recebe uma saída (T1, T2, T3).', FECHEXP: 'Em triângulo cada bobina recebe a tensão de linha, 220 V, que é a nominal da bobina. Em estrela receberia só 127 V e o motor ficaria fraco.',
      INOM: '2,70 A', IPDOL: '13,5 A (2,70 A × 5)', MC: '90 %', MCWRONG: '52 %', MCCALC: 'I<sub>motor</sub> ÷ I<sub>SSW</sub> = 2,70 A ÷ 3 A = 0,90 → <b>90 %</b>', LOADOVL: '160 %',
      A1A2TXT: 'Na bancada 220/127 V pode ser <b>fase + neutro</b> (127 V) ou <b>duas fases</b> (220 V) — as duas ficam dentro de 90…250 Vca. O gabarito usa fase + neutro.' }
  };
  const MOTOR_I = { '380/220': 1.55, '220/127': 2.70 };
  function tk(str, rede) { const T = TOKENS[rede] || TOKENS['380/220']; return String(str).replace(/\{([A-Z0-9]+)\}/g, (m, k) => (T[k] !== undefined ? T[k] : m)); }
  function diagramaPara(ex, rede) {
    if (!ex.diagrama) return null;
    const d220 = rede === '220/127';
    return { components: ex.diagrama.components, links: ex.diagrama.links.filter(l => d220 ? !l.star : !l.delta) };
  }
  global.EXERCICIOS = EX;
  global.EX_UTIL = { tk, diagramaPara, MOTOR_I, TOKENS, mcIdeal: rede => MOTOR_I[rede] / 3 };
})(typeof window !== 'undefined' ? window : globalThis);
