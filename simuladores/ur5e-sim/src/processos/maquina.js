/*
 * PROCESSO 3 — ALIMENTAÇÃO DE MÁQUINA (machine tending), em uma linha de usinagem
 * Os blanks chegam da serra pela esteira de alimentação. O robô carrega a peça bruta na
 * morsa do centro de usinagem, troca sinais com a máquina (porta, morsa, início e fim de
 * ciclo) e coloca a peça usinada na esteira de saída, que segue para a lavadora.
 */
'use strict';
const { rot, est, CORES, defEntrada, defSaida, esteiraEntrada, passoEntrada, cenaEntrada, maquinaLinha, boca, MAQ_ANTERIOR, MAQ_SEGUINTE } = require('./comum.js');

const A = [-0.30, -0.37, 0.10];                 // peça bruta parada no batente da esteira de alimentação
const ALIM = defEntrada(A, { id: 'estE', visivel: 0.02, passo: 0.10, max: 6 });
const MORSA = [-0.66, 0.0, 0.13];               // centro da peça bruta apoiada na morsa (base em z = 0,105)
const SAIDA = defSaida('estS', [-0.16, 0.42]);
const CONTA = 0.74;                             // sensor de contagem na esteira de saída
const DENTRO = (p) => p[0] < -0.50 && p[0] > -0.92 && Math.abs(p[1]) < 0.20 && p[2] < 0.78;
// Moldura da máquina: abertura da porta de 0,78 m de altura e |y| < 0,178 m; teto em 0,81 m.
// Testa o braço inteiro (não só o punho): segmentos entre as juntas, com o raio de cada elo do UR5e.
const ABERTURA_Z = 0.78, ABERTURA_Y = 0.178, PLANO_X = -0.495, TETO_Z = 0.81;
const RAIO_ELO = [0, 0.06, 0.045, 0.045, 0.045, 0.045, 0.04];
function bateuNaMoldura(fk) {
  if (!fk) return null;
  const P = fk.frames.map(F => [F[3], F[7], F[11]]).concat([[fk.tcp[3], fk.tcp[7], fk.tcp[11]]]);
  for (let i = 1; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], R = RAIO_ELO[i];
    for (let s = 0; s <= 1.0001; s += 0.1) {
      const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s, z = a[2] + (b[2] - a[2]) * s;
      if (Math.abs(y) > 0.26) continue;
      const naMoldura = Math.abs(x - PLANO_X) < 0.015 + R;            // atravessando o plano da porta
      if (naMoldura && (z + R > ABERTURA_Z || Math.abs(y) + R > ABERTURA_Y + 0.01 && z - R < ABERTURA_Z)) return 'o braço bateu na moldura da porta da máquina';
      if (x < PLANO_X - 0.015 && x > -0.92 && z + R > TETO_Z - 0.008 && z - R < TETO_Z + 0.008) return 'o braço bateu no teto da máquina';
    }
  }
  return null;
}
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
    esteiraEntrada(c, () => ({ cor: CORES.bruta, tipo: 'bruta' }), ALIM, () => true);   // a esteira de alimentação é comandada pela linha (sempre ligada)
    c.apoios = [
      { nome: 'morsa', onde: 'morsa', x0: -0.69, x1: -0.63, y0: -0.03, y1: 0.03, z: 0.105, encaixe: { x: MORSA[0], y: MORSA[1], tol: 0.03 } },
      { nome: 'mesa da máquina', onde: 'maquina', x0: -0.90, x1: -0.50, y0: -0.20, y1: 0.20, z: 0.04, tolQueda: 0 },
    ];
    c.esteiras.push(Object.assign({}, SAIDA, { ligada: () => true }));
  },
  cena() {
    return [
      ...cenaEntrada(ALIM), rot('Peças brutas', [-0.62, A[1], 0.2]),
      maquinaLinha(MAQ_ANTERIOR, 'SERRA DE BLANKS', 'SB-90', '#b3541e', [boca(ALIM)]),
      est(SAIDA, { motor: 'nenhum' }), rot('Saída (peças usinadas)', [-0.72, 0.42, 0.2]),
      { t: 'sensor', p: [SAIDA.o[0] - CONTA, SAIDA.o[1] + SAIDA.larg / 2 + 0.036, SAIDA.z + 0.022], rz: -Math.PI / 2, id: 'ledS', refletor: SAIDA.larg + 0.072 },
      maquinaLinha(MAQ_SEGUINTE, 'LAVADORA', 'LV-40', '#2e7d5b', [boca(SAIDA)]),
      { t: 'cnc' }, rot('Centro de usinagem', [-0.70, 0, 0.70]),
    ];
  },

  passo(c, dt) {
    const e = c.e, io = c.robo.io, r = c.robo;
    c.setDI(0, !!passoEntrada(c, dt));
    c.din.ledE = { on: c.sen(0) };
    // sensor de contagem na saída: só conta peça usinada
    let passando = false;
    for (const p of c.pecas) {
      if (p.onde !== 'est:estS') continue;
      const s = SAIDA.o[0] - p.pose[0];
      if (Math.abs(s - CONTA) < 0.03) passando = true;
      if (s >= CONTA && !p.contada) { p.contada = true; if (p.tipo === 'usinada') c.produziu(); else { e.brutasNaSaida++; c.evento('Uma peça NÃO usinada chegou à saída.', 'aviso'); } }
    }
    c.din.ledS = { on: passando };
    const emCiclo = e.estado === 'ciclo';
    // ---------- porta (DO4 em nível: 1 abre, 0 fecha; travada durante o ciclo) ----------
    let alvoP = emCiclo ? 0 : (c.cmd(4) ? 1 : 0);
    const dentro = c.pontosRobo().some(DENTRO);
    const moldura = bateuNaMoldura(r.fk);
    if (moldura && !e.bateuMoldura && r.pronto()) { e.colisoes++; r.paradaProtetiva('Colisão: ' + moldura + '. Entre pela abertura da porta com o punho mais baixo.'); }
    e.bateuMoldura = !!moldura;
    if (dentro && e.porta < 0.98) {
      if (!e.colidiu && r.pronto()) {
        e.colidiu = true; e.colisoes++;
        r.paradaProtetiva(e.porta > 0.03 ? 'Colisão: a porta da máquina estava em movimento com o braço na abertura.' : 'Colisão: o robô entrou na máquina com a porta fechada (espere Porta_Aberta).');
      }
      if (e.porta > 0.03) alvoP = 1;      // borda sensível: a porta reabre
    } else if (!dentro) e.colidiu = false;
    e.porta = Math.max(0, Math.min(1, e.porta + Math.sign(alvoP - e.porta) * dt / 1.2));
    c.din.porta = { dp: [0, 0, 0.78 * e.porta] };
    c.setDI(1, e.porta > 0.98); c.setDI(2, e.porta < 0.02);
    // ---------- morsa (DO5 em nível) ----------
    const alvoM = emCiclo || c.cmd(5) ? 1 : 0;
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
    if (c.cmd(6) && !e.ant6 && (e.estado === 'parada' || e.estado === 'concluido')) {
      if (e.porta > 0.02) alarmar('início de ciclo com a porta aberta.');
      else if (dentro) alarmar('robô dentro da área de usinagem.');
      else if (!fechada) alarmar('morsa aberta.');
      else if (!naMorsa) alarmar('não há peça na morsa.');
      else if (naMorsa.tipo !== 'bruta') alarmar('a peça na morsa já foi usinada.');
      else if (c.pecaNaGarra === naMorsa || c.presa === naMorsa) alarmar('a garra ainda está segurando a peça.');
      else { e.estado = 'ciclo'; e.tc = 0; c.evento('Máquina: ciclo de usinagem iniciado.'); }
    }
    e.ant6 = c.cmd(6);
    if (c.cmd(7) && !e.ant7 && e.estado === 'alarme') { e.estado = naMorsa && naMorsa.tipo === 'usinada' ? 'concluido' : 'parada'; c.evento('Máquina: alarme reconhecido.'); }
    e.ant7 = c.cmd(7);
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
    c.din.cnc = { st: e.estado, corte: e.estado === 'ciclo' && e.tc > 1.8 && e.tc < T_CICLO - 1.8, prog: e.estado === 'ciclo' ? e.tc / T_CICLO : 0 };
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
    celula: 'Linha de usinagem: os blanks chegam da serra pela esteira de alimentação (batente e sensor), o centro de usinagem tem porta automática, morsa pneumática e torre de status, e a esteira de saída leva as peças usinadas para a lavadora. As duas esteiras são comandadas pela linha (sempre ligadas).',
    sinais: [
      ['DI0', 'Peca_Bruta', 'Peça bruta parada no batente da esteira de alimentação'],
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
      ['Pega_Bruta', -300, -370, 100, 'Peça bruta no batente da esteira de alimentação'],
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
      'Acione o scanner de segurança (salvaguarda) durante o ciclo e veja o robô pausar e retomar.',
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
