/*
 * PROCESSO 4 — SELEÇÃO COM SISTEMA DE VISÃO (linha de inspeção)
 * As peças saem da montagem pela esteira de entrada, param no batente e são inspecionadas
 * por um Sistema de Visão. O resultado vem por entradas digitais (OK / NG) e pela classe
 * escrita no registrador 128 do servidor Modbus do robô. O robô separa as peças: Linha A
 * e Linha B seguem por esteira para a embalagem; as peças com defeito vão para o Refugo.
 */
'use strict';
const { rot, est, CORES, PEGA_ENTRADA, ENTRADA, defSaida, esteiraEntrada, passoEntrada, cenaEntrada, coletor, maquinaLinha, boca, MAQ_ANTERIOR, MAQ_SEGUINTE } = require('./comum.js');

const LINHA_A = defSaida('estA', [-0.50, 0.16], { tolQueda: 0.08 });
const LINHA_B = defSaida('estB', [-0.395, 0.36], { tolQueda: 0.08 });
const SAIDAS = [
  { classe: 1, nome: 'Linha A', c: [-0.62, 0.16], est: LINHA_A },
  { classe: 2, nome: 'Linha B', c: [-0.47, 0.36], est: LINHA_B },
  { classe: 3, nome: 'Refugo', c: [-0.27, 0.44], cor: '#b3312b' },
];
const REFUGO = SAIDAS[2], D_REFUGO = [0.15, 0.15, 0.07];
const T_VISAO = 0.35;

module.exports = {
  id: 'visao',
  nome: '4 · Seleção com Sistema de Visão',
  resumo: 'Inspecionar cada peça com o Sistema de Visão e separar em Linha A, Linha B ou Refugo.',
  ferramenta: 'garra',
  // modo "CLP comanda a célula": o Sistema de Visão entrega a classe e o contador no Modbus da célula;
  // o CLP repassa a classe para o registrador 128 do robô (o programa lê com read_port_register(128))
  numerosCelula: [
    { chave: 'r0', nome: 'Classe_Peca', desc: 'Classe da peça: 0 = sem peça, 1 = A (azul), 2 = B (laranja), 3 = refugo', registroRobo: 128 },
    { chave: 'r1', nome: 'Contador_Inspecoes', desc: 'Contador de inspeções do Sistema de Visão', registroRobo: 129 },
  ],
  nomes: { di0: 'Peca_na_Inspecao', di1: 'Inspecao_Concluida', di2: 'Resultado_OK', di3: 'Resultado_NG', do3: 'Esteira', do4: 'Trigger_Visao' },

  iniciar(c) {
    c.e = { ant4: false, tVis: 0, flash: 0, corretas: 0, erradas: 0, semInspecao: 0, inspecoes: 0, res: null, noRefugo: 0 };
    esteiraEntrada(c, () => {
      const x = Math.random();
      const classe = x < 0.25 ? 3 : x < 0.65 ? 1 : 2;
      const azul = classe === 1 || (classe === 3 && Math.random() < 0.5);
      return { cor: azul ? CORES.azul : CORES.laranja, classe, marca: classe === 3 ? 1 : 0, tipo: 'peca' };
    });
    const conferir = (p, k) => {
      const e = c.e;
      if (!p.inspecionada) { e.semInspecao++; c.evento('Peça separada SEM inspeção do Sistema de Visão.', 'aviso'); }
      if (p.classe === k.classe) { e.corretas++; c.produziu(); } else { e.erradas++; c.evento(`Peça na saída errada: era classe ${p.classe} e foi para "${k.nome}".`, 'aviso'); }
    };
    c.e.conferir = conferir;
    for (const k of [LINHA_A, LINHA_B]) c.esteiras.push(Object.assign({}, k, { ligada: () => true }));   // as esteiras de saída são da linha (sempre ligadas)
    c.apoios = [{
      nome: REFUGO.nome, onde: 'refugo', x0: REFUGO.c[0] - 0.07, x1: REFUGO.c[0] + 0.07, y0: REFUGO.c[1] - 0.07, y1: REFUGO.c[1] + 0.07, z: 0.008, tolQueda: 0.30,
      aoPousar: (p) => {
        conferir(p, REFUGO);
        // acomoda a peça no fundo da caixa de refugo (4 posições por camada); a caixa é esvaziada quando enche
        const n = c.e.noRefugo++, k = n % 4;
        p.pose = [REFUGO.c[0] + (k % 2 ? 0.031 : -0.031), REFUGO.c[1] + (k < 2 ? -0.031 : 0.031), 0.008 + 0.025 + Math.floor(n / 4) * 0.05, 0, 0, ((p.id * 29) % 11 - 5) * 0.012];
        if (c.e.noRefugo > 8) { c.pecas = c.pecas.filter(x => x.onde !== 'refugo' || x === p); c.e.noRefugo = 1; p.pose[0] = REFUGO.c[0] - 0.031; p.pose[1] = REFUGO.c[1] - 0.031; p.pose[2] = 0.033; c.evento('Caixa de refugo cheia: esvaziada.'); }
      },
    }];
    c.num(0, 0);
  },
  // peça solta sobre uma das esteiras de saída: confere a classe
  aoPousar(c, p, m) {
    const k = SAIDAS.find(x => x.est && m.onde === 'est:' + x.est.id);
    if (k) c.e.conferir(p, k);
  },
  cena() {
    const x = PEGA_ENTRADA[0];
    return [
      ...cenaEntrada(), rot('Esteira de entrada', [-0.85, -0.34, 0.2]),
      maquinaLinha(MAQ_ANTERIOR, 'MONTAGEM', 'MT-30', '#b3541e', [boca(ENTRADA)]),
      { t: 'visao', base: [x, -0.54], alvo: [x, -0.34, 0.125], id: 'flash' }, rot('Sistema de Visão', [x, -0.54, 0.68]),
      est(LINHA_A, { motor: 'nenhum', guia: [0.02, 0.22], placa: 'A' }), est(LINHA_B, { motor: 'nenhum', guia: [0.0, 0.17], placa: 'B' }),
      rot('Linha A (azul)', [-0.80, 0.16, 0.2]), rot('Linha B (laranja)', [-0.80, 0.36, 0.26]),
      maquinaLinha(MAQ_SEGUINTE, 'EMBALADORA', 'EB-2L', '#1f5f9e', [boca(LINHA_A), boca(LINHA_B)]),
      ...coletor(REFUGO.c, D_REFUGO, REFUGO.cor, 'REFUGO'), rot('Refugo', [REFUGO.c[0], REFUGO.c[1], 0.17]),
    ];
  },
  passo(c, dt) {
    const e = c.e, io = c.robo.io;
    const naPos = passoEntrada(c, dt);
    c.setDI(0, !!naPos);
    c.din.ledE = { on: c.sen(0) };
    // disparo (borda de subida em DO4)
    if (c.cmd(4) && !e.ant4 && e.tVis <= 0) { e.tVis = T_VISAO; e.flash = 0.12; e.res = null; }
    e.ant4 = c.cmd(4);
    if (e.tVis > 0) {
      e.tVis -= dt;
      if (e.tVis <= 0) {
        e.inspecoes++;
        c.num(1, e.inspecoes & 0xffff);
        if (naPos) { naPos.inspecionada = true; e.res = { classe: naPos.classe, peca: naPos }; }
        else { e.res = { classe: 0, peca: null }; c.evento('Sistema de Visão: disparo sem peça parada no campo de visão (resultado NG, classe 0).', 'aviso'); }
        c.num(0, e.res.classe);
      }
    }
    // o resultado é mantido até a peça sair da posição de inspeção
    if (e.res && e.res.peca && e.res.peca !== naPos) { e.res = null; c.num(0, 0); }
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
      { t: 'Peças na saída errada', v: e.erradas, ok: e.erradas === 0, ruim: e.erradas > 0 },
      { t: 'Separadas sem inspeção', v: e.semInspecao, ok: e.semInspecao === 0, ruim: e.semInspecao > 0 },
      { t: 'Quedas', v: c.cont.quedas, ok: c.cont.quedas === 0, ruim: c.cont.quedas > 0 },
      { t: 'Último resultado (reg. 128)', v: e.res ? ['sem peça', 'A', 'B', 'refugo'][e.res.classe] : '—' },
    ];
  },

  roteiro: {
    objetivo: 'Programar o robô para disparar o Sistema de Visão, ler o resultado e separar cada peça: azul sem defeito na Linha A, laranja sem defeito na Linha B e peça com defeito (trinca escura no topo) no Refugo.',
    celula: 'Linha de inspeção: as peças saem da estação de montagem pela esteira de entrada (batente e sensor) e param sob o Sistema de Visão, com iluminação em anel. As saídas são duas esteiras que levam à embaladora (Linha A e Linha B, sempre ligadas) e uma caixa de Refugo. O Sistema de Visão entrega OK/NG por entradas digitais e a classe da peça no registrador 128 do servidor Modbus do robô.',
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
      ['Sobre_Linha_A', -620, 160, 160, 'Solta sobre a esteira da Linha A (entre as guias)'],
      ['Sobre_Linha_B', -470, 360, 160, 'Solta sobre a esteira da Linha B (entre as guias)'],
      ['Sobre_Refugo', -270, 440, 160, 'Solta dentro da caixa de Refugo'],
    ],
    passos: [
      'Etapa 1 (OK/NG): ligue a Esteira, espere Peca_na_Inspecao e dê um pulso de 0,2 s em Trigger_Visao.',
      'Espere Inspecao_Concluida. Use um Se com Resultado_OK: peça boa vai para a Linha A, senão para o Refugo.',
      'Etapa 2 (três classes): guarde a classe com a Atribuição classe ≔ read_port_register(128) ANTES de pegar a peça.',
      'Use Se classe == 1 (Linha A), Senão com outro Se classe == 2 (Linha B), Senão Refugo.',
      'Solte a peça de cima, entre as guias da esteira ou dentro da caixa (não precisa descer até encostar).',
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
        com('Seleção com Sistema de Visão: dispara, lê a classe no registrador Modbus 128 e separa em Linha A, Linha B e Refugo.'),
        def('do0', 'True'), def('tdo0', 'False'), def('do3', 'True'),
        mJ([wp('Casa', casa)], 60, 80),
        esp('Peca_na_Inspecao and CLP_Libera_Ciclo'),
        def('do4', 'True', 0.2),
        esp('Inspecao_Concluida'),
        atr('classe', 'read_port_register(128)'),
        mJ([wp('Aprox_Pega', ap)]), mL([wp('Pega', pg)]),
        def('tdo0', 'True'), esp(0.3),
        mL([wp('Sobe_Pega', ap)]),
        se('classe == 1', [mJ([wp('Sobre_Linha_A', sA)]), atr('boas', 'boas + 1')], [
          se('classe == 2', [mJ([wp('Sobre_Linha_B', sB)]), atr('boas', 'boas + 1')], [
            def('do2', 'True'), mJ([wp('Sobre_Refugo', sR)]), atr('refugo', 'refugo + 1'), def('do2', 'False'),
          ]),
        ]),
        def('tdo0', 'False'), esp(0.3),
        def('iout0', 'boas'), def('iout1', 'refugo'), def('bout0', 'True', 0.3),
      ],
    };
  },
};
