/*
 * PROCESSO 1 — PICK & PLACE (bancada didática, em laboratório de escola técnica)
 * Alimentador por gravidade (sensor em DI0) -> esteira de saída (motor em DO3),
 * que entrega as peças em uma caixa coletora ao lado da bancada.
 */
'use strict';
const { rot, est, CORES, alimentador, apoioAlimentador, alimentar, coletor } = require('./comum.js');

const A = [-0.45, -0.30, 0.10];                       // centro da peça no alimentador
const EST = { id: 'est1', o: [-0.14, 0.30], dir: [-1, 0], comp: 0.99, larg: 0.16, z: 0.075, vel: 0.12 };
const CONTA = 0.84;                                   // sensor de contagem, a 840 mm do início da esteira
const SOLTA = [-0.42, 0.30, 0.10];
const CAIXA = { c: [-1.295, 0.30], d: [0.26, 0.19, 0.12], z: -0.20 };   // caixa coletora pendurada na lateral da bancada
const NX = 4, NY = 3, CAMADAS = 2;

module.exports = {
  id: 'pickplace',
  nome: '1 · Pick & Place',
  resumo: 'Pegar a peça no alimentador e colocar na esteira de saída.',
  ferramenta: 'garra',
  nomes: { di0: 'Sensor_Alimentador', do3: 'Esteira' },

  ambiente: 'laboratorio',

  iniciar(c) {
    c.e = { naCaixa: 0 };
    c.apoios = [apoioAlimentador(A)];
    c.esteiras = [Object.assign({}, EST, {
      ligada: () => c.robo.io.do[3],
      aoSair: (p) => {                                // a peça cai da ponta da esteira na caixa coletora
        const n = c.e.naCaixa++, k = n % (NX * NY), cam = Math.floor(n / (NX * NY));
        const jx = ((p.id * 37) % 9 - 4) * 0.0008, jy = ((p.id * 53) % 9 - 4) * 0.0008;
        p.onde = 'caindo'; p.tCai = 0; p.de = p.pose.slice(0, 3);
        p.para = [CAIXA.c[0] + ((k % NX) - (NX - 1) / 2) * 0.06 + jx, CAIXA.c[1] + (Math.floor(k / NX) - (NY - 1) / 2) * 0.058 + jy, CAIXA.z + 0.008 + 0.025 + cam * 0.05];
        p.giro = ((p.id * 29) % 11 - 5) * 0.012;
        c.pecas.push(p);
      },
    })];
  },
  cena() {
    return [
      ...alimentador(A, 'ledA'), rot('Alimentador', [A[0], A[1] - 0.2, 0.26]),
      est(EST, { motor: 'inicio', lado: 1 }), rot('Esteira de saída', [-0.75, 0.30, 0.2]),
      { t: 'sensor', p: [EST.o[0] - CONTA, EST.o[1] - EST.larg / 2 - 0.036, EST.z + 0.022], rz: Math.PI / 2, id: 'ledS', refletor: EST.larg + 0.072 },
      ...coletor(CAIXA.c, CAIXA.d, '#2a6fb8', 'PEÇAS PRONTAS', CAIXA.z), { t: 'suporteCaixa', c: CAIXA.c, d: CAIXA.d, z: CAIXA.z },
    ];
  },
  passo(c, dt) {
    const tem = alimentar(c, A, dt, () => ({ cor: [CORES.laranja, CORES.azul, CORES.verde, CORES.amarelo][c._id % 4] }));
    c.setDI(0, tem);
    c.din.ledA = { on: c.robo.io.di[0] };
    // sensor de contagem no fim da esteira
    let passando = false;
    for (const p of c.pecas) {
      if (p.onde === 'est:est1') {
        const s = EST.o[0] - p.pose[0];
        if (Math.abs(s - CONTA) < 0.03) passando = true;
        if (s >= CONTA && !p.contada) { p.contada = true; c.produziu(); }
      } else if (p.onde === 'caindo') {               // queda da ponta da esteira até a caixa (0,3 s)
        p.tCai += dt;
        const k = Math.min(1, p.tCai / 0.32), f = 1 - (1 - k) * (1 - k);     // avança primeiro, depois cai
        p.pose = [p.de[0] + (p.para[0] - p.de[0]) * f, p.de[1] + (p.para[1] - p.de[1]) * f, p.de[2] + (p.para[2] - p.de[2]) * k * k * k + 0.02 * Math.sin(Math.PI * k), 0, 0, p.giro * k];
        if (k >= 1) p.onde = 'caixa';
      }
    }
    c.din.ledS = { on: passando };
    if (c.e.naCaixa >= NX * NY * CAMADAS && !c.pecas.some(p => p.onde === 'caindo')) {   // caixa cheia: o operador troca por uma vazia
      c.pecas = c.pecas.filter(p => p.onde !== 'caixa'); c.e.naCaixa = 0;
      c.evento('Caixa coletora cheia: trocada por uma vazia.');
    }
  },
  missao(c) {
    return [
      { t: 'Peças entregues pela esteira', v: c.cont.produzidas, meta: 5, ok: c.cont.produzidas >= 5 },
      { t: 'Peças caídas ou fora do lugar', v: c.cont.quedas, ok: c.cont.quedas === 0, ruim: c.cont.quedas > 0 },
      { t: 'Tempo do último ciclo', v: c.cont.ultimoCiclo ? c.cont.ultimoCiclo.toFixed(1) + ' s' : '—' },
    ];
  },

  roteiro: {
    objetivo: 'Programar o robô para retirar cada peça do alimentador e colocá-la sobre a esteira de saída, que leva a peça embora. É o primeiro programa de todo integrador: movimento, garra, sensor e uma saída digital.',
    celula: 'Bancada didática: alimentador por gravidade com sensor de presença, esteira de saída com motor comandado pelo robô (as peças caem em uma caixa coletora no fim da esteira) e torre luminosa.',
    sinais: [
      ['DI0', 'Sensor_Alimentador', 'Peça presente na posição de pega'],
      ['DO3', 'Esteira', 'Liga o motor da esteira de saída'],
    ],
    pontos: [
      ['Pega', -450, -300, 100, 'Centro da peça no alimentador'],
      ['Aprox_Pega', -450, -300, 220, '120 mm acima da pega'],
      ['Solta', -420, 300, 104, 'Peça apoiada na esteira (4 mm de folga)'],
      ['Aprox_Esteira', -420, 300, 240, 'Acima da esteira'],
      ['Casa', -300, -100, 380, 'Posição de espera'],
    ],
    passos: [
      'Inicialize o robô (LIGAR e INICIAR) e leve-o até "Casa" pela aba Mover.',
      'Crie um MoverJ com o ponto Casa. Depois um Esperar pela entrada Sensor_Alimentador.',
      'MoverJ até Aprox_Pega e MoverL até Pega (descida em linha reta).',
      'Definir Fechar_Garra = True, Esperar 0,4 s e confira Peca_na_Garra.',
      'MoverL de volta a Aprox_Pega, MoverJ até Aprox_Esteira e MoverL até Solta.',
      'Definir Fechar_Garra = False, Esperar 0,3 s, ligar a Esteira e subir em MoverL.',
      'Rode em velocidade baixa (controle deslizante em 30%) antes de soltar a 100%.',
    ],
    desafios: [
      'Use um Se com "not Peca_na_Garra" para acender a Torre_Vermelha e abrir um pop-up quando a pega falhar.',
      'Conte as peças em uma variável e envie o valor ao CLP pelo output_int_reg[0].',
      'Desligue a esteira quando não houver peça há mais de 5 s.',
      'Reduza o tempo de ciclo sem derrubar peças (veja "Tempo do último ciclo" na missão).',
    ],
    clp: [
      'Em Controle Remoto, o CLP inicia o programa pelo input_bit_reg[0] (ação "Iniciar").',
      'Faça o robô esperar CLP_Libera_Ciclo antes de cada pega e devolver um pulso em Robo_Ciclo_OK.',
    ],
  },

  solucao(c, H) {
    const { P, wp, mJ, mL, def, esp, com, atr, se } = H;
    const casa = P(-0.30, -0.10, 0.38), apA = P(A[0], A[1], A[2] + 0.12), pgA = P(A[0], A[1], A[2] + 0.002);
    const apE = P(SOLTA[0], SOLTA[1], SOLTA[2] + 0.14), plE = P(SOLTA[0], SOLTA[1], SOLTA[2] + 0.004);
    return {
      loopSempre: true, variaveisIniciais: [{ nome: 'pecas', expr: '0' }],
      filhos: [
        com('Pick & Place: alimentador -> esteira. Ciclo liberado pelo CLP (EtherNet/IP ou Modbus).'),
        def('do0', 'True'), def('tdo0', 'False'),
        mJ([wp('Casa', casa)], 60, 80),
        def('do1', 'True'),
        esp('Sensor_Alimentador and CLP_Libera_Ciclo'),
        def('do1', 'False'),
        mJ([wp('Aprox_Pega', apA)]), mL([wp('Pega', pgA)]),
        def('tdo0', 'True'), esp(0.4),
        se('not Peca_na_Garra', [def('do2', 'True'), { tipo: 'popup', nivel: 'aviso', msg: 'Peça não detectada na garra! Verifique o alimentador.' }, def('do2', 'False')]),
        mL([wp('Sobe_Pega', apA)]),
        mJ([wp('Aprox_Esteira', apE)]), mL([wp('Solta', plE)], 200),
        def('tdo0', 'False'), esp(0.3), def('do3', 'True'),
        mL([wp('Sobe_Esteira', apE)]),
        atr('pecas', 'pecas + 1'), def('iout0', 'pecas'), def('bout0', 'True', 0.5),
      ],
    };
  },
};
