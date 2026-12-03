/*
 * PROCESSO 3 — ALIMENTAÇÃO DE MÁQUINA (machine tending)
 * O robô carrega a peça bruta na morsa de um centro de usinagem, troca sinais com a
 * máquina (porta, morsa, início e fim de ciclo) e leva a peça usinada para a saída.
 */
'use strict';
const { cx, cil, led, rot, est, CORES, alimentador, apoioAlimentador, alimentar } = require('./comum.js');

const A = [-0.30, -0.34, 0.10];                 // peça bruta no alimentador
const MORSA = [-0.66, 0.0, 0.13];               // centro da peça bruta apoiada na morsa (base em z = 0,105)
const SAIDA = { id: 'estS', o: [-0.16, 0.42], dir: [-1, 0], comp: 0.74, larg: 0.14, z: 0.075, vel: 0.10 };
const DENTRO = (p) => p[0] < -0.50 && p[0] > -0.92 && Math.abs(p[1]) < 0.20 && p[2] < 0.56;
const T_CICLO = 7;

module.exports = {
  id: 'maquina',
  nome: '3 · Alimentação de máquina (CNC)',
  resumo: 'Carregar e descarregar um centro de usinagem, com intertravamento de porta, morsa e ciclo.',
  ferramenta: 'garra',
  nomes: {
    di0: 'Peca_Bruta', di1: 'Porta_Aberta', di2: 'Porta_Fechada', di3: 'Morsa_Fechada', di4: 'Maquina_em_Ciclo', di5: 'Ciclo_Concluido', di6: 'Alarme_Maquina',
    do4: 'Abrir_Porta', do5: 'Fechar_Morsa', do6: 'Iniciar_Ciclo', do7: 'Reset_Maquina',
  },

  iniciar(c) {
    c.e = { porta: 0, morsa: 0, estado: 'parada', tc: 0, ant6: false, ant7: false, alarmes: 0, colisoes: 0, brutasNaSaida: 0, colidiu: true };   // 'colidiu' começa ligado: só vigia a porta depois que o robô estiver fora da máquina
    c.apoios = [
      apoioAlimentador(A),
      { nome: 'morsa', onde: 'morsa', x0: -0.69, x1: -0.63, y0: -0.03, y1: 0.03, z: 0.105, encaixe: { x: MORSA[0], y: MORSA[1], tol: 0.03 } },
      { nome: 'mesa da máquina', onde: 'maquina', x0: -0.90, x1: -0.50, y0: -0.20, y1: 0.20, z: 0.04, tolQueda: 0 },
    ];
    c.esteiras = [Object.assign({}, SAIDA, { ligada: () => true, aoSair: (p) => { if (p.tipo === 'usinada') c.produziu(); else { c.e.brutasNaSaida++; c.evento('Uma peça NÃO usinada chegou à saída.', 'aviso'); } } })];
  },
  cena() {
    const cinza = '#d5d9dd', esc = '#3d444b';
    return [
      ...alimentador(A, 'ledA'), rot('Peças brutas', [A[0], A[1] - 0.2, 0.26]),
      est(SAIDA), rot('Saída (peças usinadas)', [-0.72, 0.42, 0.2]),
      // --- centro de usinagem ---
      cx([0.42, 0.44, 0.04], [-0.70, 0, 0.02], esc, { m: 'metal' }),
      cx([0.02, 0.44, 0.56], [-0.91, 0, 0.30], cinza),
      cx([0.40, 0.012, 0.52], [-0.70, -0.214, 0.30], '#9fc4d8', { m: 'vidro', op: 0.28 }), cx([0.40, 0.012, 0.52], [-0.70, 0.214, 0.30], '#9fc4d8', { m: 'vidro', op: 0.28 }),
      cx([0.44, 0.44, 0.02], [-0.70, 0, 0.57], cinza),
      cx([0.03, 0.03, 0.56], [-0.495, -0.215, 0.30], cinza), cx([0.03, 0.03, 0.56], [-0.495, 0.215, 0.30], cinza),
      cx([0.10, 0.16, 0.50], [-0.86, 0, 0.29], cinza),
      rot('Centro de usinagem', [-0.70, 0, 0.70]),
      led([-0.52, -0.17, 0.60], '#1fb84a', 'mVerde', 0.012), led([-0.52, -0.135, 0.60], '#f2b705', 'mAmarelo', 0.012), led([-0.52, -0.10, 0.60], '#e0332b', 'mVermelho', 0.012),
      // porta (sobe para abrir)
      cx([0.012, 0.40, 0.52], [-0.495, 0, 0.30], '#8fb8cc', { m: 'vidro', op: 0.35, g: 'porta' }), cx([0.02, 0.40, 0.03], [-0.495, 0, 0.055], cinza, { g: 'porta' }), cx([0.02, 0.10, 0.02], [-0.482, 0, 0.30], esc, { g: 'porta' }),
      // morsa
      cx([0.14, 0.11, 0.065], [MORSA[0], 0, 0.0725], '#59626a', { m: 'metal' }),
      cx([0.085, 0.014, 0.035], [MORSA[0], -0.032, 0.1225], '#aeb4ba', { m: 'metal', g: 'mordA' }), cx([0.085, 0.014, 0.035], [MORSA[0], 0.032, 0.1225], '#aeb4ba', { m: 'metal', g: 'mordB' }),
      // cabeçote e ferramenta (avança sobre a morsa durante o ciclo)
      cx([0.10, 0.10, 0.14], [-0.82, 0, 0.42], '#e9ecee', { g: 'fuso' }), cil(0.02, 0.03, 'z', [-0.82, 0, 0.335], '#59626a', { g: 'fuso', m: 'metal' }), cil(0.007, 0.05, 'z', [-0.82, 0, 0.295], '#c8cdd2', { g: 'fuso', m: 'metal' }),
    ];
  },

  passo(c, dt) {
    const e = c.e, io = c.robo.io, r = c.robo;
    c.setDI(0, alimentar(c, A, dt, () => ({ cor: CORES.bruta, tipo: 'bruta' })));
    c.din.ledA = { on: io.di[0] };
    const emCiclo = e.estado === 'ciclo';
    // ---------- porta (DO4 em nível: 1 abre, 0 fecha; travada durante o ciclo) ----------
    let alvoP = emCiclo ? 0 : (io.do[4] ? 1 : 0);
    const dentro = c.pontosRobo().some(DENTRO);
    if (dentro && e.porta < 0.98) {
      if (!e.colidiu && r.pronto()) {
        e.colidiu = true; e.colisoes++;
        r.paradaProtetiva(e.porta > 0.03 ? 'Colisão: a porta da máquina estava em movimento com o braço na abertura.' : 'Colisão: o robô entrou na máquina com a porta fechada (espere Porta_Aberta).');
      }
      if (e.porta > 0.03) alvoP = 1;      // borda sensível: a porta reabre
    } else if (!dentro) e.colidiu = false;
    e.porta = Math.max(0, Math.min(1, e.porta + Math.sign(alvoP - e.porta) * dt / 1.2));
    c.din.porta = { dp: [0, 0, 0.56 * e.porta] };
    c.setDI(1, e.porta > 0.98); c.setDI(2, e.porta < 0.02);
    // ---------- morsa (DO5 em nível) ----------
    const alvoM = emCiclo || io.do[5] ? 1 : 0;
    e.morsa = Math.max(0, Math.min(1, e.morsa + Math.sign(alvoM - e.morsa) * dt / 0.4));
    const fechada = e.morsa > 0.95;
    const naMorsa = c.pecas.find(p => Math.abs(p.pose[0] - MORSA[0]) < 0.012 && Math.abs(p.pose[1] - MORSA[1]) < 0.012 && Math.abs(p.pose[2] - (0.105 + p.d[2] / 2)) < 0.012);
    for (const p of c.pecas) if (p.preso && (p !== naMorsa || !fechada)) p.preso = false;
    if (naMorsa && fechada && !naMorsa.preso) { naMorsa.preso = true; naMorsa.pose = [MORSA[0], MORSA[1], 0.105 + naMorsa.d[2] / 2, 0, 0, 0]; if (naMorsa.onde !== 'garra') naMorsa.onde = 'morsa'; }
    if (naMorsa && naMorsa.preso && c.pecaNaGarra !== naMorsa) naMorsa.onde = 'morsa';
    const g = 0.012 * (1 - e.morsa);
    c.din.mordA = { dp: [0, -g, 0] }; c.din.mordB = { dp: [0, g, 0] };
    c.setDI(3, fechada);
    // ---------- início de ciclo (borda de subida em DO6) ----------
    const alarmar = (msg) => { e.estado = 'alarme'; e.alarmes++; c.evento('ALARME da máquina: ' + msg, 'erro'); };
    if (io.do[6] && !e.ant6 && (e.estado === 'parada' || e.estado === 'concluido')) {
      if (e.porta > 0.02) alarmar('início de ciclo com a porta aberta.');
      else if (dentro) alarmar('robô dentro da área de usinagem.');
      else if (!fechada) alarmar('morsa aberta.');
      else if (!naMorsa) alarmar('não há peça na morsa.');
      else if (naMorsa.tipo !== 'bruta') alarmar('a peça na morsa já foi usinada.');
      else if (c.pecaNaGarra === naMorsa || c.presa === naMorsa) alarmar('a garra ainda está segurando a peça.');
      else { e.estado = 'ciclo'; e.tc = 0; c.evento('Máquina: ciclo de usinagem iniciado.'); }
    }
    e.ant6 = io.do[6];
    if (io.do[7] && !e.ant7 && e.estado === 'alarme') { e.estado = naMorsa && naMorsa.tipo === 'usinada' ? 'concluido' : 'parada'; c.evento('Máquina: alarme reconhecido.'); }
    e.ant7 = io.do[7];
    // ---------- ciclo de usinagem ----------
    let fuso = [0, 0, 0];
    if (e.estado === 'ciclo') {
      e.tc += dt;
      const t = e.tc, k = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
      const avan = k(0, 1) - k(T_CICLO - 1, T_CICLO), desce = k(1, 1.8) - k(T_CICLO - 1.8, T_CICLO - 1);
      const corte = k(1.8, T_CICLO - 1.8);
      fuso = [0.16 * avan, 0.018 * Math.sin(corte * Math.PI * 6) * (corte > 0 && corte < 1 ? 1 : 0), -(0.115 + 0.006 * corte) * desce];
      if (naMorsa && corte > 0) { naMorsa.d[2] = 0.05 - 0.006 * corte; naMorsa.pose[2] = 0.105 + naMorsa.d[2] / 2; }
      if (t >= T_CICLO) {
        e.estado = 'concluido';
        if (naMorsa) { naMorsa.tipo = 'usinada'; naMorsa.cor = CORES.usinada; }
        c.evento('Máquina: ciclo concluído.');
      }
    } else if (e.estado === 'concluido' && !naMorsa) e.estado = 'parada';
    c.din.fuso = { dp: fuso };
    c.setDI(4, e.estado === 'ciclo'); c.setDI(5, e.estado === 'concluido'); c.setDI(6, e.estado === 'alarme');
    const pisca = Math.floor(c.t * 3) % 2 === 0;
    c.din.mVerde = { on: e.estado === 'parada' || e.estado === 'concluido' }; c.din.mAmarelo = { on: e.estado === 'ciclo' && pisca }; c.din.mVermelho = { on: e.estado === 'alarme' && pisca };
  },
  missao(c) {
    const e = c.e;
    return [
      { t: 'Peças usinadas entregues', v: c.cont.produzidas, meta: 3, ok: c.cont.produzidas >= 3 },
      { t: 'Alarmes da máquina', v: e.alarmes, ok: e.alarmes === 0, ruim: e.alarmes > 0 },
      { t: 'Colisões com a máquina', v: e.colisoes, ok: e.colisoes === 0, ruim: e.colisoes > 0 },
      { t: 'Peças brutas na saída / quedas', v: `${e.brutasNaSaida} / ${c.cont.quedas}`, ok: e.brutasNaSaida + c.cont.quedas === 0, ruim: e.brutasNaSaida + c.cont.quedas > 0 },
      { t: 'Tempo do último ciclo', v: c.cont.ultimoCiclo ? c.cont.ultimoCiclo.toFixed(1) + ' s' : '—' },
    ];
  },

  roteiro: {
    objetivo: 'Programar o robô para abastecer um centro de usinagem: carregar a peça bruta na morsa, sair, mandar fechar a porta, iniciar o ciclo, esperar o fim e retirar a peça usinada. O foco é a troca de sinais (handshake) e o intertravamento entre robô e máquina.',
    celula: 'Alimentador de peças brutas, centro de usinagem com porta automática, morsa pneumática e torre de status, e esteira de saída (sempre ligada).',
    sinais: [
      ['DI0', 'Peca_Bruta', 'Peça bruta disponível no alimentador'],
      ['DI1 / DI2', 'Porta_Aberta / Porta_Fechada', 'Fins de curso da porta (leva 1,2 s para abrir ou fechar)'],
      ['DI3', 'Morsa_Fechada', 'Morsa fechada (0,4 s)'],
      ['DI4', 'Maquina_em_Ciclo', 'Usinagem em andamento (porta e morsa travadas)'],
      ['DI5', 'Ciclo_Concluido', 'Peça usinada na morsa; fica em 1 até a peça ser retirada'],
      ['DI6', 'Alarme_Maquina', 'Início de ciclo recusado (veja o motivo na aba Registro)'],
      ['DO4', 'Abrir_Porta', 'Nível: 1 = abre, 0 = fecha'],
      ['DO5', 'Fechar_Morsa', 'Nível: 1 = fecha, 0 = abre'],
      ['DO6', 'Iniciar_Ciclo', 'Pulso: inicia a usinagem (7 s)'],
      ['DO7', 'Reset_Maquina', 'Pulso: reconhece o alarme'],
    ],
    pontos: [
      ['Pega_Bruta', -300, -340, 100, 'Peça bruta no alimentador'],
      ['Frente_Maquina', -360, 0, 280, 'Fora da máquina, em frente à porta'],
      ['Sobre_Morsa', -660, 0, 280, 'Dentro da máquina, acima da morsa'],
      ['Na_Morsa', -660, 0, 132, 'Peça bruta apoiada na morsa'],
      ['Tira_Morsa', -660, 0, 127, 'Pega da peça usinada (6 mm mais baixa)'],
      ['Saida', -340, 420, 101, 'Peça usinada sobre a esteira de saída'],
    ],
    passos: [
      'Comece abrindo a porta e a morsa e esperando Porta_Aberta.',
      'Pegue a peça bruta, vá a Frente_Maquina (MoverJ) e entre em linha reta (MoverL) até Sobre_Morsa e Na_Morsa.',
      'Feche a morsa, espere Morsa_Fechada e SÓ ENTÃO abra a garra. Saia até Frente_Maquina.',
      'Feche a porta, espere Porta_Fechada e dê um pulso em Iniciar_Ciclo.',
      'Espere Ciclo_Concluido, abra a porta e espere Porta_Aberta.',
      'Entre, feche a garra na peça, abra a morsa, espere "not Morsa_Fechada" e retire a peça.',
      'Leve a peça à esteira de saída e repita.',
    ],
    desafios: [
      'Enquanto a máquina usina, já busque a próxima peça bruta e espere em Frente_Maquina (reduz o tempo de ciclo).',
      'Trate o Alarme_Maquina: torre vermelha, pop-up para o operador e pulso em Reset_Maquina.',
      'Teste os erros de propósito: entrar com a porta fechada, puxar a peça com a morsa fechada, iniciar com a porta aberta.',
      'Use a cortina de luz (salvaguarda) durante o ciclo e veja o robô pausar e retomar.',
    ],
    clp: [
      'Em uma célula real, a máquina fala com o CLP e o CLP fala com o robô. Espelhe os sinais da máquina em registradores (input_bit_reg) e faça o robô usar os registradores.',
      'Mande para o CLP o estado do robô: "fora da máquina" (output_bit_reg[1]) para o CLP liberar o fechamento da porta.',
    ],
  },

  solucao(c, H) {
    const { P, wp, mJ, mL, def, esp, com, atr } = H;
    const casa = P(-0.30, -0.10, 0.38), apA = P(A[0], A[1], 0.24), pgA = P(A[0], A[1], 0.102);
    const fr = P(-0.36, 0, 0.28), sm = P(MORSA[0], 0, 0.28), nm = P(MORSA[0], 0, 0.132), tm = P(MORSA[0], 0, 0.127);
    const apS = P(-0.34, 0.42, 0.24), sd = P(-0.34, 0.42, 0.101);
    return {
      loopSempre: true, variaveisIniciais: [{ nome: 'pecas', expr: '0' }],
      filhos: [
        com('Alimentação de máquina: carrega, usina e descarrega, com handshake de porta, morsa e ciclo.'),
        def('do0', 'True'), def('tdo0', 'False'), def('do5', 'False'), def('do4', 'True'),
        mJ([wp('Casa', casa)], 60, 80),
        esp('Peca_Bruta and CLP_Libera_Ciclo'),
        mJ([wp('Aprox_Bruta', apA)]), mL([wp('Pega_Bruta', pgA)]),
        def('tdo0', 'True'), esp(0.3),
        mL([wp('Sobe_Bruta', apA)]),
        mJ([wp('Frente_Maquina', fr)]),
        esp('Porta_Aberta'),
        com('--- carrega a morsa ---'),
        mL([wp('Sobre_Morsa', sm), wp('Na_Morsa', nm)], 200),
        def('do5', 'True'), esp('Morsa_Fechada'),
        def('tdo0', 'False'), esp(0.3),
        mL([wp('Sobe_Morsa', sm), wp('Sai_Maquina', fr)]),
        com('--- usinagem ---'),
        def('do4', 'False'), esp('Porta_Fechada'),
        def('do1', 'True'), def('do6', 'True', 0.3),
        esp('Ciclo_Concluido'),
        def('do1', 'False'), def('do4', 'True'), esp('Porta_Aberta'),
        com('--- descarrega ---'),
        mL([wp('Sobre_Morsa_2', sm), wp('Tira_Morsa', tm)], 200),
        def('tdo0', 'True'), esp(0.3),
        def('do5', 'False'), esp('not Morsa_Fechada'),
        mL([wp('Sobe_Morsa_2', sm), wp('Sai_Maquina_2', fr)]),
        mJ([wp('Aprox_Saida', apS)]), mL([wp('Saida', sd)], 200),
        def('tdo0', 'False'), esp(0.3),
        mL([wp('Sobe_Saida', apS)]),
        atr('pecas', 'pecas + 1'), def('iout0', 'pecas'), def('bout0', 'True', 0.3),
      ],
    };
  },
};
