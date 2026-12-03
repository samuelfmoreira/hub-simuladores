/*
 * PROCESSO 4 — SELEÇÃO COM SISTEMA DE VISÃO
 * Peças chegam pela esteira, param no batente e são inspecionadas por um Sistema de
 * Visão. O resultado vem por entradas digitais (OK / NG) e pela classe escrita no
 * registrador 128 do servidor Modbus do robô. O robô separa as peças em três coletores.
 */
'use strict';
const { cx, cil, led, rot, CORES, PEGA_ENTRADA, esteiraEntrada, passoEntrada, cenaEntrada, coletor } = require('./comum.js');

const COLETORES = [
  { classe: 1, nome: 'Coletor A (azul)', c: [-0.62, 0.16], cor: '#2a6fb8' },
  { classe: 2, nome: 'Coletor B (laranja)', c: [-0.47, 0.36], cor: '#d9742c' },
  { classe: 3, nome: 'Refugo', c: [-0.27, 0.44], cor: '#b3312b' },
];
const T_VISAO = 0.35;

module.exports = {
  id: 'visao',
  nome: '4 · Seleção com Sistema de Visão',
  resumo: 'Inspecionar cada peça com o Sistema de Visão e separar em Coletor A, Coletor B ou Refugo.',
  ferramenta: 'garra',
  nomes: { di0: 'Peca_na_Inspecao', di1: 'Inspecao_Concluida', di2: 'Resultado_OK', di3: 'Resultado_NG', do3: 'Esteira', do4: 'Trigger_Visao' },

  iniciar(c) {
    c.e = { ant4: false, tVis: 0, flash: 0, corretas: 0, erradas: 0, semInspecao: 0, inspecoes: 0, res: null };
    esteiraEntrada(c, () => {
      const x = Math.random();
      const classe = x < 0.25 ? 3 : x < 0.65 ? 1 : 2;
      const azul = classe === 1 || (classe === 3 && Math.random() < 0.5);
      return { cor: azul ? CORES.azul : CORES.laranja, classe, marca: classe === 3 ? 1 : 0, tipo: 'peca' };
    });
    c.apoios = COLETORES.map(k => ({
      nome: k.nome, onde: 'coletor', x0: k.c[0] - 0.07, x1: k.c[0] + 0.07, y0: k.c[1] - 0.07, y1: k.c[1] + 0.07, z: 0.012, tolQueda: 0.30,
      aoPousar: (p) => {
        const e = c.e;
        if (!p.inspecionada) { e.semInspecao++; c.evento('Peça separada SEM inspeção do Sistema de Visão.', 'aviso'); }
        if (p.classe === k.classe) { e.corretas++; c.produziu(); } else { e.erradas++; c.evento(`Peça no coletor errado: era classe ${p.classe} e foi para "${k.nome}".`, 'aviso'); }
        p.expira = c.t + 2.5;
      },
    }));
    c.robo.reg.porta[0] = 0;
  },
  cena() {
    const L = [...cenaEntrada(), rot('Esteira de entrada', [-0.85, -0.34, 0.2])];
    for (const k of COLETORES) { L.push(...coletor(k.c, [0.15, 0.15, 0.07], k.cor)); L.push(rot(k.nome, [k.c[0], k.c[1], 0.17])); }
    // Sistema de Visão: coluna, câmera inclinada e iluminação em anel
    const x = PEGA_ENTRADA[0];
    L.push(cx([0.03, 0.03, 0.46], [x, -0.52, 0.23], '#c8cdd2', { m: 'metal' }), cx([0.03, 0.10, 0.03], [x, -0.485, 0.445], '#c8cdd2', { m: 'metal' }),
      cx([0.05, 0.05, 0.08], [x, -0.445, 0.415], '#1c1f22', { rot: [0.72, 0, 0] }), cil(0.022, 0.03, 'z', [x, -0.418, 0.385], '#2b2f33', { rot: [0.72, 0, 0] }),
      led([x, -0.408, 0.374], '#ffffff', 'flash', 0.02), rot('Sistema de Visão', [x, -0.52, 0.52]));
    return L;
  },
  passo(c, dt) {
    const e = c.e, io = c.robo.io;
    const naPos = passoEntrada(c, dt);
    c.setDI(0, !!naPos);
    c.din.ledE = { on: io.di[0] };
    // disparo (borda de subida em DO4)
    if (io.do[4] && !e.ant4 && e.tVis <= 0) { e.tVis = T_VISAO; e.flash = 0.12; e.res = null; }
    e.ant4 = io.do[4];
    if (e.tVis > 0) {
      e.tVis -= dt;
      if (e.tVis <= 0) {
        e.inspecoes++;
        c.robo.reg.porta[1] = e.inspecoes & 0xffff;
        if (naPos) { naPos.inspecionada = true; e.res = { classe: naPos.classe, peca: naPos }; }
        else { e.res = { classe: 0, peca: null }; c.evento('Sistema de Visão: disparo sem peça parada no campo de visão (resultado NG, classe 0).', 'aviso'); }
        c.robo.reg.porta[0] = e.res.classe;
      }
    }
    // o resultado é mantido até a peça sair da posição de inspeção
    if (e.res && e.res.peca && e.res.peca !== naPos) { e.res = null; c.robo.reg.porta[0] = 0; }
    e.flash = Math.max(0, e.flash - dt);
    c.din.flash = { on: e.flash > 0 };
    c.setDI(1, !!e.res && e.tVis <= 0);
    c.setDI(2, !!e.res && (e.res.classe === 1 || e.res.classe === 2));
    c.setDI(3, !!e.res && (e.res.classe === 3 || e.res.classe === 0));
  },
  missao(c) {
    const e = c.e;
    return [
      { t: 'Peças separadas corretamente', v: e.corretas, meta: 6, ok: e.corretas >= 6 },
      { t: 'Peças no coletor errado', v: e.erradas, ok: e.erradas === 0, ruim: e.erradas > 0 },
      { t: 'Separadas sem inspeção', v: e.semInspecao, ok: e.semInspecao === 0, ruim: e.semInspecao > 0 },
      { t: 'Quedas', v: c.cont.quedas, ok: c.cont.quedas === 0, ruim: c.cont.quedas > 0 },
      { t: 'Último resultado (reg. 128)', v: e.res ? ['sem peça', 'A', 'B', 'refugo'][e.res.classe] : '—' },
    ];
  },

  roteiro: {
    objetivo: 'Programar o robô para disparar o Sistema de Visão, ler o resultado e separar cada peça: azul sem defeito no Coletor A, laranja sem defeito no Coletor B e peça com defeito (trinca escura no topo) no Refugo.',
    celula: 'Esteira de entrada com batente e sensor, Sistema de Visão com iluminação, três coletores. O Sistema de Visão entrega OK/NG por entradas digitais e a classe da peça no registrador 128 do servidor Modbus do robô.',
    sinais: [
      ['DI0', 'Peca_na_Inspecao', 'Peça parada no batente, no campo de visão'],
      ['DI1', 'Inspecao_Concluida', 'Resultado disponível (0,35 s após o disparo)'],
      ['DI2 / DI3', 'Resultado_OK / Resultado_NG', 'OK = sem defeito; NG = com defeito ou sem peça'],
      ['DO3', 'Esteira', 'Liga o motor da esteira de entrada'],
      ['DO4', 'Trigger_Visao', 'Pulso: dispara a inspeção'],
      ['Modbus 128', 'read_port_register(128)', 'Classe: 0 = sem peça, 1 = A (azul), 2 = B (laranja), 3 = refugo'],
      ['Modbus 129', 'read_port_register(129)', 'Contador de inspeções'],
    ],
    pontos: [
      ['Pega', -420, -340, 100, 'Peça parada no batente'],
      ['Aprox_Pega', -420, -340, 240, 'Acima da pega'],
      ['Sobre_Coletor_A', -620, 160, 160, 'Solta dentro do Coletor A'],
      ['Sobre_Coletor_B', -470, 360, 160, 'Solta dentro do Coletor B'],
      ['Sobre_Refugo', -270, 440, 160, 'Solta dentro do Refugo'],
    ],
    passos: [
      'Etapa 1 (OK/NG): ligue a Esteira, espere Peca_na_Inspecao e dê um pulso de 0,2 s em Trigger_Visao.',
      'Espere Inspecao_Concluida. Use um Se com Resultado_OK: peça boa vai para o Coletor A, senão para o Refugo.',
      'Etapa 2 (três classes): guarde a classe com a Atribuição classe ≔ read_port_register(128) ANTES de pegar a peça.',
      'Use Se classe == 1 (Coletor A), Senão com outro Se classe == 2 (Coletor B), Senão Refugo.',
      'Solte a peça de cima do coletor (não precisa descer até o fundo).',
    ],
    desafios: [
      'Dispare o Sistema de Visão com a esteira ligada e a peça ainda andando: veja o resultado "sem peça".',
      'Conte peças A, B e refugo em variáveis e mande ao CLP (output_int_reg[1], [2] e [3]).',
      'Pare a célula e acenda a torre vermelha se vierem 3 refugos seguidos.',
      'Leia o registrador 128 com um mestre Modbus (página CLP virtual) enquanto o robô trabalha.',
    ],
    clp: [
      'Variante de integração: o CLP dispara o Sistema de Visão e repassa a classe ao robô por input_int_reg[0]; troque no programa read_port_register(128) por read_input_integer_register(0).',
    ],
  },

  solucao(c, H) {
    const { P, wp, mJ, mL, def, esp, com, atr, se } = H;
    const casa = P(-0.30, -0.10, 0.38), ap = P(PEGA_ENTRADA[0], PEGA_ENTRADA[1], 0.24), pg = P(PEGA_ENTRADA[0], PEGA_ENTRADA[1], 0.102);
    const sA = P(-0.62, 0.16, 0.16), sB = P(-0.47, 0.36, 0.16), sR = P(-0.27, 0.44, 0.16);
    return {
      loopSempre: true, variaveisIniciais: [{ nome: 'boas', expr: '0' }, { nome: 'refugo', expr: '0' }],
      filhos: [
        com('Seleção com Sistema de Visão: dispara, lê a classe no registrador Modbus 128 e separa em 3 coletores.'),
        def('do0', 'True'), def('tdo0', 'False'), def('do3', 'True'),
        mJ([wp('Casa', casa)], 60, 80),
        esp('Peca_na_Inspecao and CLP_Libera_Ciclo'),
        def('do4', 'True', 0.2),
        esp('Inspecao_Concluida'),
        atr('classe', 'read_port_register(128)'),
        mJ([wp('Aprox_Pega', ap)]), mL([wp('Pega', pg)]),
        def('tdo0', 'True'), esp(0.3),
        mL([wp('Sobe_Pega', ap)]),
        se('classe == 1', [mJ([wp('Sobre_Coletor_A', sA)]), atr('boas', 'boas + 1')], [
          se('classe == 2', [mJ([wp('Sobre_Coletor_B', sB)]), atr('boas', 'boas + 1')], [
            def('do2', 'True'), mJ([wp('Sobre_Refugo', sR)]), atr('refugo', 'refugo + 1'), def('do2', 'False'),
          ]),
        ]),
        def('tdo0', 'False'), esp(0.3),
        def('iout0', 'boas'), def('iout1', 'refugo'), def('bout0', 'True', 0.3),
      ],
    };
  },
};
