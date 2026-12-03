/*
 * Peças comuns aos processos: primitivas da cena 3D, equipamentos reutilizados
 * (alimentador, esteira de entrada) e ajudantes para montar o programa-solução.
 */
'use strict';
const K = require('../../public/js/cinematica.js');
const DEG = Math.PI / 180;

// ---------- descrição da cena (o navegador desenha a partir desta lista: public/js/3d/equip.js) ----------
//  Equipamentos prontos (desenhados com detalhe):
//    est          esteira de correia  {id, o, dir, comp, larg, z, motor:'inicio'|'fim'|'nenhum', lado:±1}  -> corre com din[id].v
//    maq          máquina da linha (anterior / seguinte) {c:[x,y], d:[sx,sy], nome, modelo, cor, rz, bocas:[{y, z, larg, alt}]}
//    alim         alimentador por gravidade {A:[x,y,z] centro da peça na pega, id do sensor}
//    sensor       sensor fotoelétrico {p, rz, id, refletor}   -> acende com din[id].on
//    batente      batente baixo no fim da esteira {p, larg}
//    coletor      caixa plástica {c:[x,y], d:[sx,sy,h], cor, txt, z}
//    visao        Sistema de Visão {base:[x,y], alvo:[x,y,z], id} (flash com din[id].on)
//    pallet, mesaEsferas, trilhoPallet, magazinePallets, cnc, gabarito, estacaoTroca, reservatorio (ver cada processo)
//  Primitivas genéricas:
//    cx  = caixa   {d:[x,y,z], p:[x,y,z], cor, m:'metal'|'vidro'|'perfil', rot:[rx,ry,rz], g:'grupo'}
//    cil = cilindro{r, h, e:'x'|'y'|'z', p, cor}
//    led = lâmpada {p, cor, id, r}      -> acende com din[id].on
//    rot = rótulo  {txt, p}             lin = linha {pts, cor}
//  Primitivas com o mesmo "g" formam um grupo que se desloca com din[g].dp = [dx,dy,dz]
const cx = (d, p, cor, o = {}) => Object.assign({ t: 'cx', d, p, cor }, o);
const cil = (r, h, e, p, cor, o = {}) => Object.assign({ t: 'cil', r, h, e, p, cor }, o);
const led = (p, cor, id, r = 0.006) => ({ t: 'led', p, cor, id, r });
const rot = (txt, p) => ({ t: 'rot', txt, p });
const est = (e, o = {}) => Object.assign({ t: 'est', id: e.id, o: e.o, dir: e.dir, comp: e.comp, larg: e.larg, z: e.z }, o);

const CORES = { azul: '#2a7bd0', laranja: '#e0662a', verde: '#3fae4f', amarelo: '#d6b21d', bruta: '#8d949b', usinada: '#d9a441' };

// ---------- mini linha: máquinas vizinhas da célula (ficam no piso, à esquerda da mesa) ----------
// As esteiras de alimentação saem da máquina ANTERIOR e as de saída entram na máquina SEGUINTE.
const X_FACE = -1.80;            // face das máquinas voltada para a mesa
const X_MAQ = -1.95;             // as esteiras começam / terminam 150 mm dentro da máquina
const MAQ_ANTERIOR = { c: [-2.28, -0.45], d: [0.96, 0.86] };
const MAQ_SEGUINTE = { c: [-2.28, 0.45], d: [0.96, 0.86] };
function maquinaLinha(base, nome, modelo, cor, bocas, o = {}) {
  return Object.assign({ t: 'maq', c: base.c, d: base.d, nome, modelo, cor, bocas }, o);
}
const boca = (e, alt = 0.11) => ({ y: e.o[1], z: e.z, larg: e.larg, alt });

// ---------- alimentador por gravidade com sensor de presença (A = centro da peça na posição de pega) ----------
// Calha inclinada com as peças em fila sob uma tampa transparente. Um retentor segura a fila e
// libera uma peça por vez; ela desce por gravidade e para no batente do ninho.
const CALHA = { ang: 0.35, recuo: 0.03, fila: [0.20, 0.255, 0.31] };   // inclinação, distância do ninho ao pé da calha e posições de espera (m)
function alimentador(A, idLed) { return [{ t: 'alim', A, id: idLed, ang: CALHA.ang }]; }
function apoioAlimentador(A) {
  return { nome: 'alimentador', onde: 'alimentador', x0: A[0] - 0.045, x1: A[0] + 0.045, y0: A[1] - 0.045, y1: A[1] + 0.045, z: A[2] - 0.025, encaixe: { x: A[0], y: A[1], tol: 0.045 } };
}
function poseCalha(A, s, h) {
  const ca = Math.cos(CALHA.ang), sa = Math.sin(CALHA.ang), zs = A[2] - 0.025;
  return [A[0], A[1] - CALHA.recuo - s * ca + h * sa, zs + s * sa + h * ca, -CALHA.ang, 0, 0];
}
// Repõe uma peça no ninho ~2 s depois de a anterior sair. Devolve "peça presente".
function alimentar(c, A, dt, mk) {
  const e = c.e, T_DESCE = 0.55, F = CALHA.fila;
  if (!e.fila) e.fila = [];
  // o operador mantém o magazine abastecido (a peça de cima fica escondida sob a tampa de carga)
  while (c.alimentacaoAuto && e.fila.length < F.length) e.fila.push(c.novaPeca(Object.assign({ pos: A, onde: 'fila', sFila: F[e.fila.length] + (e.filaPronta ? 0.055 : 0) }, mk ? mk() : {})));
  e.filaPronta = true;
  e.fila = e.fila.filter(p => p.onde === 'fila');                              // alguém tirou uma peça da calha com a garra?
  e.fila.forEach((p, k) => { p.sFila = Math.max(F[k], p.sFila - dt * 0.22); p.pose = poseCalha(A, p.sFila, p.d[2] / 2); });
  const descendo = c.pecas.find(p => p.onde === 'calha');
  if (descendo) {
    descendo.tCalha += dt;
    const k = Math.min(1, descendo.tCalha / T_DESCE);                          // acelera pela gravidade
    if (k >= 1) { descendo.pose = [A[0], A[1], A[2], 0, 0, 0]; descendo.onde = 'alimentador'; }
    else descendo.pose = poseCalha(A, (1 - k * k) * F[0], descendo.d[2] / 2);
  } else if (!c.pecaEm(A, 0.035)) {
    e.tAlim = (e.tAlim == null ? 0.5 : e.tAlim) - dt;
    if (e.tAlim <= T_DESCE && e.fila.length && e.fila[0].sFila <= F[0] + 1e-6) { const p = e.fila.shift(); p.onde = 'calha'; p.tCalha = 0; e.tAlim = 2; }
  } else e.tAlim = 2;
  return !!c.pecas.find(p => p.onde === 'alimentador' && Math.abs(p.pose[0] - A[0]) < 0.02 && Math.abs(p.pose[1] - A[1]) < 0.02 && Math.abs(p.pose[2] - A[2]) < 0.03);
}

// ---------- esteira de alimentação: traz as peças da máquina anterior até o batente (posição de pega) ----------
function defEntrada(pega, o = {}) {
  const x0 = o.x0 != null ? o.x0 : X_MAQ, meio = (o.altPeca || 0.05) / 2;
  return Object.assign({ id: 'estE', o: [x0, pega[1]], dir: [1, 0], comp: pega[0] + 0.06 - x0, larg: 0.14, z: pega[2] - meio, vel: 0.10, batente: pega[0] - x0, folga: 0.04, pega, passo: 0.17, max: 9, visivel: 0.58 }, o);
}
const PEGA_ENTRADA = [-0.42, -0.34, 0.10];
const ENTRADA = defEntrada(PEGA_ENTRADA);
// gerar() devolve as propriedades de cada peça nova; ligada() diz se o motor está ligado (padrão: DO3 do robô)
function esteiraEntrada(c, gerar, def = ENTRADA, ligada) {
  const e = Object.assign({}, def, {
    ligada: ligada || (() => c.robo.io.do[3]),
    aoSair: () => { c.cont.quedas++; c.evento('Uma peça passou do fim da esteira e caiu.', 'aviso'); },
  });
  c.esteiras.push(e);
  c.e.entrada = { est: e, gerar, t: 0.5 };
  // a linha já estava produzindo: a esteira começa com peças a caminho (a primeira a "visivel" metros da pega)
  for (let s = e.batente - e.visivel, n = 0; s > 0.08 && n < e.max; s -= e.passo, n++) c.novaPeca(Object.assign({ pos: [e.o[0] + s, e.o[1], e.z + (def.altPeca || 0.05) / 2], onde: 'est:' + e.id }, gerar()));
  return e;
}
function passoEntrada(c, dt) {
  const en = c.e.entrada, e = en.est;
  const naEsteira = c.pecas.filter(p => p.onde === 'est:' + e.id);
  const livre = !naEsteira.some(p => c._sl(e, p.pose[0], p.pose[1])[0] < (e.livre || 0.16));
  if (c.alimentacaoAuto && livre && naEsteira.length < e.max) {
    en.t -= dt;
    if (en.t <= 0) { c.novaPeca(Object.assign({ pos: [e.o[0] + (e.nasce || 0.04), e.o[1], e.z + (e.altPeca || 0.05) / 2], onde: 'est:' + e.id }, en.gerar())); en.t = 1.2; }
  }
  // sensor no batente: peça parada na posição de pega
  return naEsteira.find(p => Math.abs(p.pose[0] - e.pega[0]) < 0.004) || null;
}
function cenaEntrada(def = ENTRADA, idLed = 'ledE') {
  const p = def.pega;
  return [
    est(def, { motor: 'nenhum' }),
    { t: 'batente', p: [p[0] + 0.034, def.o[1], def.z], larg: def.larg },                          // batente baixo (os dedos passam por cima)
    { t: 'sensor', p: [p[0], def.o[1] - def.larg / 2 - 0.036, def.z + 0.022], rz: Math.PI / 2, id: idLed, refletor: def.larg + 0.072 },
  ];
}
// Esteira de saída que continua até a máquina seguinte. "conta" = distância do sensor de contagem.
function defSaida(id, inicio, o = {}) {
  return Object.assign({ id, o: inicio, dir: [-1, 0], comp: inicio[0] - X_MAQ, larg: 0.14, z: 0.075, vel: 0.10 }, o);
}
// Caixa plástica aberta (coletor)
function coletor(c, d, cor, txt, z = 0) { return [{ t: 'coletor', c, d, cor, txt, z }]; }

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

module.exports = { cx, cil, led, rot, est, CORES, alimentador, apoioAlimentador, alimentar, defEntrada, defSaida, ENTRADA, PEGA_ENTRADA, esteiraEntrada, passoEntrada, cenaEntrada, coletor, maquinaLinha, boca, MAQ_ANTERIOR, MAQ_SEGUINTE, X_FACE, X_MAQ, ajudantes, SINAIS_COMUNS, DEG };
