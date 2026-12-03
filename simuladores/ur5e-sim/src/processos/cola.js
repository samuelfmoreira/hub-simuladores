/*
 * PROCESSO 5 — APLICAÇÃO DE COLA (dispensação), em uma linha de montagem
 * A ferramenta é um dispensador. As tampas chegam da injetora por esteira até a estação de
 * transferência, que coloca uma tampa no gabarito; o gabarito traz a tampa até o robô, que
 * aplica um cordão de cola seguindo o traçado retangular. A tampa colada volta à estação
 * e segue por esteira para a estufa de cura. A célula mede cobertura, cola fora do traçado
 * e velocidade.
 */
'use strict';
const { rot, est, defEntrada, defSaida, esteiraEntrada, passoEntrada, maquinaLinha, boca, MAQ_ANTERIOR, MAQ_SEGUINTE } = require('./comum.js');

const C = [-0.50, 0.0], TOPO = 0.06;             // centro e topo da peça
const HX = 0.08, HY = 0.05;                      // meio-lados do traçado (160 x 100 mm)
const PASSO = 0.004;
const D_TAMPA = [0.22, 0.16, 0.02], COR_TAMPA = '#e9ebec';
const TROCA = 0.42;                              // curso do gabarito até a estação de transferência
// esteiras da linha (sempre ligadas): tampas novas chegam, tampas coladas seguem para a cura
const CHEGA = defEntrada([-0.96, -0.30, 0.05], { id: 'estT', larg: 0.20, altPeca: 0.02, comp: 1.13, vel: 0.08, folga: 0.05, passo: 0.30, max: 4, visivel: 0.02, livre: 0.30, nasce: 0.12 });
const SEGUE = defSaida('estS', [-0.82, 0.30], { larg: 0.20, z: 0.04 });
const ESTACAO = { x: [-1.10, -0.765], y: [-0.455, 0.455], h: 0.27 };
function amostras() {
  const pts = [], cantos = [[-HX, -HY], [HX, -HY], [HX, HY], [-HX, HY]];
  for (let k = 0; k < 4; k++) {
    const a = cantos[k], b = cantos[(k + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / PASSO);
    for (let i = 0; i < n; i++) pts.push([C[0] + a[0] + (b[0] - a[0]) * i / n, C[1] + a[1] + (b[1] - a[1]) * i / n]);
  }
  return pts;
}
function distTracado(x, y) {
  const dx = Math.abs(x - C[0]) - HX, dy = Math.abs(y - C[1]) - HY;
  if (dx > 0 || dy > 0) return Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return Math.min(-dx, -dy);
}

module.exports = {
  id: 'cola',
  nome: '5 · Aplicação de cola',
  resumo: 'Aplicar um cordão de cola contínuo sobre o traçado da peça, com MoverL em velocidade constante.',
  ferramenta: 'dispensador',
  tcp: [0, 0, 0.16, 0, 0, 0],
  payload: { massa: 0.8, cog: [0, 0, 0.07] },
  ficaNoRobo: ['do4'],   // a válvula de cola acompanha o movimento do robô: continua na saída do robô também no modo CLP
  nomes: { di0: 'Peca_no_Gabarito', di1: 'Ultima_Peca_OK', do4: 'Valvula_Cola', do5: 'Peca_Pronta' },

  iniciar(c) {
    c.e = { am: amostras(), cob: null, fora: 0, comp: 0, tDep: 0, ar: 0, estado: 'presente', pos: 0, ant5: false, serie: 1, aprovadas: 0, reprovadas: 0, ultima: null, ultOK: false, tocou: false, ult: null };
    c.e.cob = new Uint8Array(c.e.am.length);
    esteiraEntrada(c, () => ({ d: D_TAMPA.slice(), cor: COR_TAMPA, tipo: 'tampa' }), CHEGA, () => true);
    c.esteiras.push(Object.assign({}, SEGUE, { ligada: () => true }));
  },
  cena() {
    const pts = [[-HX, -HY], [HX, -HY], [HX, HY], [-HX, HY]].map(p => [C[0] + p[0], C[1] + p[1], TOPO + 0.0006]);
    return [
      { t: 'gabarito', c: C, g: 'gab' },
      { t: 'lin', pts, cor: '#1f6fd6', fechado: true, g: 'gab' },
      rot('Gabarito', [C[0], 0.16, 0.14]),
      // linha: injetora -> esteira -> estação de transferência -> esteira -> estufa de cura
      est(CHEGA, { motor: 'nenhum' }), est(SEGUE, { motor: 'nenhum' }),
      { t: 'estacaoTroca', x: ESTACAO.x, y: ESTACAO.y, h: ESTACAO.h, esteiras: [{ y: CHEGA.o[1], larg: CHEGA.larg, z: CHEGA.z }, { y: SEGUE.o[1], larg: SEGUE.larg, z: SEGUE.z }] },
      rot('Estação de transferência', [-0.93, 0, 0.36]),
      maquinaLinha(MAQ_ANTERIOR, 'INJETORA', 'IM-120', '#b3541e', [boca(CHEGA, 0.08)]),
      maquinaLinha(MAQ_SEGUINTE, 'ESTUFA DE CURA', 'EC-60', '#8a3b2b', [boca(SEGUE, 0.08)]),
      { t: 'reservatorio', p: [-0.20, 0.42] }, rot('Reservatório de cola', [-0.20, 0.42, 0.26]),
    ];
  },
  passo(c, dt) {
    const e = c.e, io = c.robo.io, r = c.robo, tcp = r.poseTcp();
    const naEstacao = passoEntrada(c, dt);       // tampa nova parada na estação de transferência
    const sobre = Math.abs(tcp[0] - C[0]) < 0.11 && Math.abs(tcp[1] - C[1]) < 0.08;
    const h = tcp[2] - TOPO;
    const presente = e.estado === 'presente';
    let depositando = false;
    if (presente && sobre && h < 0.0003) {
      if (!e.tocou && r.pronto()) { e.tocou = true; r.paradaProtetiva('Colisão: o bico do dispensador tocou a peça (mantenha 2 a 4 mm de altura).'); }
    } else e.tocou = false;
    if (c.cmd(4)) {
      if (presente && sobre && h >= 0.0003 && h <= 0.006) {
        depositando = true;
        const passo = e.ult ? Math.hypot(tcp[0] - e.ult[0], tcp[1] - e.ult[1]) : 0;
        e.comp += passo; e.tDep += dt;
        if (distTracado(tcp[0], tcp[1]) > 0.005) e.fora += passo;
        for (let i = 0; i < e.am.length; i++) if (!e.cob[i] && Math.hypot(e.am[i][0] - tcp[0], e.am[i][1] - tcp[1]) < 0.0045) e.cob[i] = 1;
        e.ult = [tcp[0], tcp[1]];
      } else { e.ar += dt; e.ult = null; }
    } else e.ult = null;
    c.din.cola = { ativo: depositando, serie: e.serie };
    // peça pronta: avalia e troca (borda de subida em DO5)
    if (c.cmd(5) && !e.ant5 && presente) {
      const cob = e.cob.reduce((a, b) => a + b, 0) / e.cob.length, vel = e.tDep > 0 ? e.comp / e.tDep : 0;
      const motivos = [];
      if (cob < 0.95) motivos.push(`cobertura de ${(cob * 100).toFixed(0)}% (mínimo 95%)`);
      if (e.fora > 0.02) motivos.push(`${Math.round(e.fora * 1000)} mm de cola fora do traçado`);
      if (e.tDep > 0 && (vel < 0.015 || vel > 0.15)) motivos.push(`velocidade média de ${Math.round(vel * 1000)} mm/s (faixa: 15 a 150)`);
      if (e.ar > 1.0) motivos.push(`válvula aberta ${e.ar.toFixed(1)} s fora da peça (cola desperdiçada)`);
      const ok = motivos.length === 0;
      e.ultima = { cob, fora: e.fora, vel, ok }; e.ultOK = ok;
      if (ok) { e.aprovadas++; c.produziu(); c.evento('Peça APROVADA na inspeção do cordão.'); } else { e.reprovadas++; c.evento('Peça REPROVADA: ' + motivos.join('; ') + '.', 'aviso'); }
      e.estado = 'saindo';
    }
    e.ant5 = c.cmd(5);
    if (e.estado !== 'presente') {
      if (sobre && tcp[2] < TOPO + 0.03 && e.pos > 0 && e.pos < 0.1 && r.pronto() && !e.tocou) { e.tocou = true; r.paradaProtetiva('Colisão: o gabarito se moveu com o bico ainda sobre a peça (suba antes de sinalizar Peca_Pronta).'); }
      if (e.estado === 'saindo') {
        e.pos = Math.min(TROCA, e.pos + dt * 0.35);
        // na estação: a tampa colada vai para a esteira de saída e uma tampa nova entra no gabarito
        if (e.pos >= TROCA && naEstacao) {
          c.remover(naEstacao);
          c.novaPeca({ pos: [SEGUE.o[0] - 0.14, SEGUE.o[1], SEGUE.z + D_TAMPA[2] / 2], d: D_TAMPA.slice(), cor: COR_TAMPA, tipo: 'tampaColada', marca: e.ultOK ? 0 : 2, onde: 'est:estS' });
          e.estado = 'voltando'; e.serie++; e.cob.fill(0); e.fora = 0; e.comp = 0; e.tDep = 0; e.ar = 0;
        }
      } else { e.pos -= dt * 0.35; if (e.pos <= 0) { e.pos = 0; e.estado = 'presente'; } }
    }
    c.din.gab = { dp: [-e.pos, 0, 0] };
    c.setDI(0, e.estado === 'presente'); c.setDI(1, e.ultOK);
  },
  missao(c) {
    const e = c.e, cob = e.cob.reduce((a, b) => a + b, 0) / e.cob.length, u = e.ultima;
    return [
      { t: 'Peças aprovadas', v: e.aprovadas, meta: 3, ok: e.aprovadas >= 3 },
      { t: 'Peças reprovadas', v: e.reprovadas, ok: e.reprovadas === 0, ruim: e.reprovadas > 0 },
      { t: 'Cobertura da peça atual', v: (cob * 100).toFixed(0) + '%', ok: cob >= 0.95 },
      { t: 'Cola fora do traçado (atual)', v: Math.round(e.fora * 1000) + ' mm', ok: e.fora <= 0.02, ruim: e.fora > 0.02 },
      { t: 'Última peça', v: u ? `${(u.cob * 100).toFixed(0)}% · ${Math.round(u.vel * 1000)} mm/s · ${u.ok ? 'OK' : 'NG'}` : '—' },
    ];
  },

  roteiro: {
    objetivo: 'Programar a aplicação de um cordão de cola contínuo sobre o traçado azul da peça (retângulo de 160 × 100 mm). O foco é o movimento linear (MoverL) com velocidade constante e o sincronismo da válvula com o movimento.',
    celula: 'Linha de montagem: as tampas chegam da injetora por esteira até a estação de transferência, que coloca uma tampa no gabarito sobre guias lineares; depois da cola, a tampa volta à estação e segue por esteira para a estufa de cura. Dispensador de cola na flange (TCP na ponta do bico, a 160 mm da flange) e inspeção do cordão a cada peça.',
    sinais: [
      ['DI0', 'Peca_no_Gabarito', 'Tampa posicionada e travada na frente do robô (0 durante a troca na estação de transferência)'],
      ['DI1', 'Ultima_Peca_OK', 'Resultado da inspeção da última peça'],
      ['DO4', 'Valvula_Cola', 'Nível: 1 = cola saindo'],
      ['DO5', 'Peca_Pronta', 'Pulso: inspeciona o cordão e manda o gabarito à estação para trocar a tampa'],
    ],
    pontos: [
      ['P1', -580, -50, 63, 'Canto 1 do traçado (bico 3 mm acima da peça)'],
      ['P2', -420, -50, 63, 'Canto 2'],
      ['P3', -420, 50, 63, 'Canto 3'],
      ['P4', -580, 50, 63, 'Canto 4'],
      ['Aprox_P1', -580, -50, 110, 'Acima do canto 1'],
      ['Casa', -300, -100, 380, 'Posição de espera'],
    ],
    passos: [
      'A cola só adere com o bico entre 0,3 e 6 mm da peça. Abaixo disso o bico colide; acima, a cola é desperdiçada.',
      'Espere Peca_no_Gabarito, vá em MoverJ até Aprox_P1 e desça em MoverL até P1.',
      'Abra a Valvula_Cola e percorra P2, P3, P4 e de novo P1 em UM MoverL com 4 pontos, a 80 mm/s.',
      'Feche a válvula, suba em MoverL e SÓ ENTÃO dê o pulso em Peca_Pronta.',
      'Espere "not Peca_no_Gabarito" para garantir que a troca começou antes de repetir.',
      'Critérios de aprovação: cobertura ≥ 95%, até 20 mm de cola fora do traçado e velocidade média entre 15 e 150 mm/s (o controle deslizante de velocidade também conta!).',
    ],
    desafios: [
      'Mude a velocidade do MoverL para 300 mm/s e veja a peça ser reprovada.',
      'Suba o bico para 8 mm e observe a cobertura cair a zero.',
      'Use a variável do ponto (P1_p) e pose_add para gerar os outros cantos a partir de um só ponto ensinado.',
      'Se Ultima_Peca_OK for falso, acenda a torre vermelha e conte os refugos para o CLP.',
    ],
    clp: [
      'O CLP pode escolher a receita (tamanho do traçado) por input_int_reg[0] e input_int_reg[1], em milímetros.',
    ],
  },

  solucao(c, H) {
    const { P, wp, mJ, mL, def, esp, com, atr, se } = H;
    const z = TOPO + 0.003;
    const casa = P(-0.30, -0.10, 0.38), ap = P(C[0] - HX, C[1] - HY, 0.11);
    const p1 = P(C[0] - HX, C[1] - HY, z), p2 = P(C[0] + HX, C[1] - HY, z), p3 = P(C[0] + HX, C[1] + HY, z), p4 = P(C[0] - HX, C[1] + HY, z);
    return {
      loopSempre: true, variaveisIniciais: [{ nome: 'aprovadas', expr: '0' }],
      filhos: [
        com('Aplicação de cola: cordão retangular em um único MoverL a 80 mm/s.'),
        def('do0', 'True'), def('do4', 'False'),
        mJ([wp('Casa', casa)], 60, 80),
        esp('Peca_no_Gabarito and CLP_Libera_Ciclo'),
        mJ([wp('Aprox_P1', ap)]), mL([wp('P1', p1)], 150),
        def('do4', 'True'),
        mL([wp('P2', p2), wp('P3', p3), wp('P4', p4), wp('P1_fim', p1)], 80),
        def('do4', 'False'),
        mL([wp('Sobe', ap)], 250),
        def('do5', 'True', 0.3),
        esp('not Peca_no_Gabarito'), esp('Peca_no_Gabarito'),
        se('Ultima_Peca_OK', [atr('aprovadas', 'aprovadas + 1')], [def('do2', 'True', 0.5)]),
        def('iout0', 'aprovadas'), def('bout0', 'True', 0.3),
      ],
    };
  },
};
