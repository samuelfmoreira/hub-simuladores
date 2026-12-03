/*
 * Peças comuns aos processos: primitivas da cena 3D, equipamentos reutilizados
 * (alimentador, esteira de entrada) e ajudantes para montar o programa-solução.
 */
'use strict';
const K = require('../../public/js/cinematica.js');
const DEG = Math.PI / 180;

// ---------- primitivas da cena (o navegador desenha a partir desta lista) ----------
//  cx  = caixa   {d:[x,y,z], p:[x,y,z], cor, m:'metal'|'vidro'|..., rot:[rx,ry,rz], g:'grupo', op}
//  cil = cilindro{r, h, e:'x'|'y'|'z', p, cor}
//  led = lâmpada {p, cor, id, r}      -> acende com din[id].on
//  est = esteira {id, o, dir, comp, larg, z} -> corre com din[id].v
//  rot = rótulo  {txt, p}             lin = linha {pts, cor}
//  Primitivas com o mesmo "g" formam um grupo que se desloca com din[g].dp = [dx,dy,dz]
const cx = (d, p, cor, o = {}) => Object.assign({ t: 'cx', d, p, cor }, o);
const cil = (r, h, e, p, cor, o = {}) => Object.assign({ t: 'cil', r, h, e, p, cor }, o);
const led = (p, cor, id, r = 0.006) => ({ t: 'led', p, cor, id, r });
const rot = (txt, p) => ({ t: 'rot', txt, p });
const est = (e) => ({ t: 'est', id: e.id, o: e.o, dir: e.dir, comp: e.comp, larg: e.larg, z: e.z });

const CORES = { azul: '#2a7bd0', laranja: '#e0662a', verde: '#3fae4f', amarelo: '#d6b21d', bruta: '#8d949b', usinada: '#d9a441' };

// Alimentador por gravidade com sensor de presença (A = centro da peça na posição de pega)
function alimentador(A, idLed) {
  return [
    cx([0.12, 0.12, A[2] - 0.025], [A[0], A[1], (A[2] - 0.025) / 2], '#2f6fa8'),
    cx([0.07, 0.28, 0.01], [A[0], A[1] - 0.19, A[2] + 0.02], '#c8cdd2', { rot: [-0.35, 0, 0], m: 'metal' }),
    cx([0.012, 0.03, 0.03], [A[0] + 0.066, A[1], A[2] - 0.01], '#17191b'),
    led([A[0] + 0.073, A[1] - 0.01, A[2]], '#ff9900', idLed, 0.005),
  ];
}
function apoioAlimentador(A) {
  return { nome: 'alimentador', onde: 'alimentador', x0: A[0] - 0.045, x1: A[0] + 0.045, y0: A[1] - 0.045, y1: A[1] + 0.045, z: A[2] - 0.025, encaixe: { x: A[0], y: A[1], tol: 0.045 } };
}
// Repõe uma peça no alimentador ~2 s depois de a anterior sair; devolve "peça presente"
function alimentar(c, A, dt, mk) {
  const e = c.e;
  if (!c.pecaEm(A, 0.035) && c.alimentacaoAuto) {
    e.tAlim = (e.tAlim == null ? 0.5 : e.tAlim) - dt;
    if (e.tAlim <= 0) { c.novaPeca(Object.assign({ pos: A, onde: 'alimentador' }, mk ? mk() : {})); e.tAlim = 2; }
  } else e.tAlim = 2;
  return !!c.pecaEm(A, 0.02);
}

// Esteira de entrada com batente e sensor (usada na paletização e na seleção com Sistema de Visão)
const ENTRADA = { id: 'estE', o: [-1.04, -0.34], dir: [1, 0], comp: 0.68, larg: 0.14, z: 0.075, vel: 0.10, batente: 0.62, folga: 0.04 };
const PEGA_ENTRADA = [-0.42, -0.34, 0.10];
function esteiraEntrada(c, gerar) {
  const e = Object.assign({}, ENTRADA, {
    ligada: () => c.robo.io.do[3],
    aoSair: () => { c.cont.quedas++; c.evento('Uma peça passou do fim da esteira e caiu.', 'aviso'); },
  });
  c.esteiras.push(e);
  c.e.tEntrada = 0.5;
  c.e.gerarEntrada = gerar;
  return e;
}
function passoEntrada(c, dt) {
  const e = c.esteiras.find(x => x.id === 'estE');
  const naEsteira = c.pecas.filter(p => p.onde === 'est:estE');
  const livre = !naEsteira.some(p => c._sl(e, p.pose[0], p.pose[1])[0] < 0.16);
  if (c.alimentacaoAuto && livre && naEsteira.length < 4) {
    c.e.tEntrada -= dt;
    if (c.e.tEntrada <= 0) { c.novaPeca(Object.assign({ pos: [e.o[0] + 0.04, e.o[1], e.z + 0.025], onde: 'est:estE' }, c.e.gerarEntrada())); c.e.tEntrada = 1.2; }
  }
  // sensor no batente: peça parada na posição de pega
  return c.pecas.find(p => p.onde === 'est:estE' && Math.abs(p.pose[0] - PEGA_ENTRADA[0]) < 0.004) || null;
}
function cenaEntrada() {
  return [
    est(ENTRADA),
    cx([0.012, 0.15, 0.012], [PEGA_ENTRADA[0] + 0.034, -0.34, 0.081], '#d6b21d'),                 // batente baixo (os dedos passam por cima)
    cx([0.012, 0.03, 0.03], [PEGA_ENTRADA[0], -0.34 - 0.095, 0.10], '#17191b'),                   // sensor
    led([PEGA_ENTRADA[0], -0.34 - 0.088, 0.118], '#ff9900', 'ledE', 0.005),
  ];
}
// Caixa aberta (coletor) sobre a mesa
function coletor(c, d, cor) {
  const [sx, sy, h] = d, e = 0.006;
  return [
    cx([sx, sy, 0.012], [c[0], c[1], 0.006], cor),
    cx([sx, e, h], [c[0], c[1] - sy / 2 + e / 2, h / 2], cor), cx([sx, e, h], [c[0], c[1] + sy / 2 - e / 2, h / 2], cor),
    cx([e, sy, h], [c[0] - sx / 2 + e / 2, c[1], h / 2], cor), cx([e, sy, h], [c[0] + sx / 2 - e / 2, c[1], h / 2], cor),
  ];
}

// ---------- ajudantes para escrever o programa-solução ----------
function ajudantes(robo) {
  const sem = [0, -90, 90, -90, -90, 0].map(v => v * DEG);
  // Ponto com a ferramenta apontando para baixo (RX = 180°)
  const P = (x, y, z) => {
    const pose = [x, y, z, Math.PI, 0, 0];
    const ik = K.inversa(pose, sem, robo.tcpOffset);
    if (!ik.ok) throw new Error(`Ponto inalcançável na solução: ${x}, ${y}, ${z}`);
    return { pose, q: ik.q };
  };
  const wp = (nome, p) => ({ tipo: 'ponto', nome, q: p.q, pose: p.pose });
  const wpVar = (nome, expr) => ({ tipo: 'ponto', nome, variavel: true, expr });
  const mJ = (pts, vel = 90, acel = 120) => ({ tipo: 'mover', modo: 'J', vel, acel, filhos: pts });
  const mL = (pts, vel = 250, acel = 1200) => ({ tipo: 'mover', modo: 'L', vel, acel, filhos: pts });
  const def = (saida, valor, pulso) => ({ tipo: 'definir', saida, valor: String(valor), pulso: pulso || 0 });
  const esp = (x) => (typeof x === 'number' ? { tipo: 'espera', modo: 'tempo', tempo: x } : { tipo: 'espera', modo: 'expr', expr: x });
  const com = (texto) => ({ tipo: 'comentario', texto });
  const atr = (v, expr) => ({ tipo: 'atribuicao', var: v, expr });
  const se = (expr, filhos, senao) => ({ tipo: 'se', expr, filhos, senao: senao || [] });
  const laco = (n, contador, filhos) => ({ tipo: 'laco', modo: 'vezes', n, contador, filhos });
  const pasta = (nome, filhos, desabilitado) => ({ tipo: 'pasta', nome, filhos, desabilitado: !!desabilitado });
  return { P, wp, wpVar, mJ, mL, def, esp, com, atr, se, laco, pasta };
}

const SINAIS_COMUNS = [
  ['TDO0', 'Fechar_Garra', 'Saída da ferramenta: 1 = fecha a garra, 0 = abre'],
  ['TDI0', 'Garra_Fechada', 'Garra totalmente fechada (sem peça)'],
  ['TDI1', 'Peca_na_Garra', 'Peça presente entre os dedos'],
  ['DO0 / DO1 / DO2', 'Torre_Verde / Amarela / Vermelha', 'Torre luminosa da célula'],
  ['input_bit_reg[0]', 'CLP_Iniciar', 'CLP → robô (fieldbus): ação "Iniciar programa" em Controle Remoto'],
  ['input_bit_reg[1]', 'CLP_Libera_Ciclo', 'CLP → robô (fieldbus): libera o próximo ciclo'],
  ['output_bit_reg[0]', 'Robo_Ciclo_OK', 'Robô → CLP: pulso a cada ciclo concluído'],
  ['output_int_reg[0]', 'Contador_Pecas', 'Robô → CLP: contador de peças'],
];

module.exports = { cx, cil, led, rot, est, CORES, alimentador, apoioAlimentador, alimentar, ENTRADA, PEGA_ENTRADA, esteiraEntrada, passoEntrada, cenaEntrada, coletor, ajudantes, SINAIS_COMUNS, DEG };
