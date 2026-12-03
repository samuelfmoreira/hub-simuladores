/*
 * PROCESSO 1 — PICK & PLACE
 * Alimentador por gravidade (sensor em DI0) -> esteira de saída (motor em DO3).
 */
'use strict';
const { rot, est, CORES, alimentador, apoioAlimentador, alimentar } = require('./comum.js');

const A = [-0.45, -0.30, 0.10];                       // centro da peça no alimentador
const EST = { id: 'est1', o: [-0.14, 0.30], dir: [-1, 0], comp: 0.84, larg: 0.16, z: 0.075, vel: 0.12 };
const SOLTA = [-0.42, 0.30, 0.10];

module.exports = {
  id: 'pickplace',
  nome: '1 · Pick & Place',
  resumo: 'Pegar a peça no alimentador e colocar na esteira de saída.',
  ferramenta: 'garra',
  nomes: { di0: 'Sensor_Alimentador', do3: 'Esteira' },

  iniciar(c) {
    c.apoios = [apoioAlimentador(A)];
    c.esteiras = [Object.assign({}, EST, { ligada: () => c.robo.io.do[3], aoSair: () => c.produziu() })];
  },
  cena() {
    return [...alimentador(A, 'ledA'), est(EST), rot('Alimentador', [A[0], A[1] - 0.2, 0.26]), rot('Esteira de saída', [-0.75, 0.30, 0.2])];
  },
  passo(c, dt) {
    const tem = alimentar(c, A, dt, () => ({ cor: [CORES.laranja, CORES.azul, CORES.verde, CORES.amarelo][c._id % 4] }));
    c.setDI(0, tem);
    c.din.ledA = { on: c.robo.io.di[0] };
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
    celula: 'Alimentador por gravidade com sensor de presença, esteira de saída com motor comandado pelo robô e torre luminosa.',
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
