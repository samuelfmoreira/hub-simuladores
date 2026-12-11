'use strict';
/**
 * A célula ao redor do robô: cenários didáticos, sinais de E/S, peças, garra, esteira, máquina e colisões.
 * Tudo em mm, no sistema WORLD do robô (origem na base do robô; o piso fica em Z = -700, altura do pedestal).
 * Determinístico: o tempo só anda pelo passo(dt).
 *
 * UMA tabela de sinais (ENTRADAS / SAIDAS) alimenta o núcleo, a tela de E/S do smartHMI, o painel da célula e o guia.
 */
const K = require('./cinematica');
const PISO = -700;

const ENTRADAS = [
  { n: 1, nome: 'Peca na coleta', pt: 'Sensor no fim da esteira: peça parada no ponto de coleta' },
  { n: 2, nome: 'Esteira ligada', pt: 'Retorno do motor da esteira' },
  { n: 3, nome: 'Garra fechada', pt: 'Garra terminou de fechar (com ou sem peça)' },
  { n: 4, nome: 'Garra aberta', pt: 'Garra totalmente aberta' },
  { n: 5, nome: 'Peca na garra', pt: 'Os dedos pararam em uma peça' },
  { n: 6, nome: 'Porta maq. aberta', pt: 'Porta automática da máquina totalmente aberta' },
  { n: 7, nome: 'Porta maq. fechada', pt: 'Porta automática da máquina totalmente fechada' },
  { n: 8, nome: 'Morsa fechada', pt: 'Morsa da máquina fechada' },
  { n: 9, nome: 'Maquina em ciclo', pt: 'Máquina usinando' },
  { n: 10, nome: 'Ciclo concluido', pt: 'Usinagem terminada (fica ligado até a morsa abrir)' },
  { n: 11, nome: 'Botao PARTIDA', pt: 'Botão verde PARTIDA do painel da célula (pulso)' },
  { n: 12, nome: 'Protecao fechada', pt: 'Porta da célula fechada e travada' },
  { n: 13, nome: 'Vacuo OK', pt: 'Vacuostato da garra de ventosas: vácuo acima de 55 kPa (caixa presa)' },
  { n: 14, nome: 'Palete no lugar', pt: 'Sensor do posto de paletização: palete parado na posição de montagem' },
];
const SAIDAS = [
  { n: 1, nome: 'Fechar garra', pt: 'TRUE fecha a garra, FALSE abre' },
  { n: 2, nome: 'Ligar esteira', pt: 'TRUE liga o motor da esteira' },
  { n: 3, nome: 'Aplicador', pt: 'TRUE abre o bico aplicador (cola)' },
  { n: 4, nome: 'Abrir porta maq.', pt: 'TRUE abre a porta da máquina, FALSE fecha' },
  { n: 5, nome: 'Fechar morsa', pt: 'TRUE fecha a morsa da máquina' },
  { n: 6, nome: 'Iniciar ciclo', pt: 'Pulso: inicia a usinagem (porta e morsa fechadas, peça na morsa)' },
  { n: 7, nome: 'Sinaleiro verde', pt: 'Lâmpada verde da coluna luminosa' },
  { n: 8, nome: 'Sinaleiro amarelo', pt: 'Lâmpada amarela da coluna luminosa' },
  { n: 9, nome: 'Ligar vacuo', pt: 'TRUE liga o gerador de vácuo (ejetor) das 4 ventosas' },
  { n: 10, nome: 'Sopro', pt: 'TRUE sopra ar nas ventosas e solta a caixa na hora (blow-off)' },
];

// Ferramentas montadas na flange (geometria REAL: é o que a calibração XYZ 4 pontos precisa encontrar)
const FERRAMENTAS = {
  1: { nome: 'Garra', tcp: K.frame(0, 0, 150), abertura: 90, dedo: 40 },
  2: { nome: 'Bico', tcp: K.frame(25, 0, 165) },
  3: { nome: 'Ventosa', tcp: K.frame(0, 0, 190), copos: [[100, 60], [100, -60], [-100, 60], [-100, -60]], rCopo: 25 },   // 4 ventosas de fole Ø 50 no quadro de alumínio
};

// Placa inclinada da bancada de treinamento (frame real; BASE_DATA[1] já vem com ele) e o contorno desenhado nela
const PLACA = { frame: K.frame(480, -100, 30, 20, -12, 0), lx: 300, ly: 200, esp: 10 };
const PINO = [430, 330, 120];                       // ponta do pino de referência (WORLD)
const CONTORNO = [                                  // em mm, no frame da placa
  { t: 'lin', de: [40, 40], ate: [220, 40] },
  { t: 'arco', c: [220, 80], r: 40, a0: -90, a1: 0 },
  { t: 'lin', de: [260, 80], ate: [260, 160] },
  { t: 'lin', de: [260, 160], ate: [40, 160] },
  { t: 'lin', de: [40, 160], ate: [40, 40] },
];
function amostrasContorno(passo = 4) {
  const pts = [];
  for (const s of CONTORNO) {
    if (s.t === 'lin') { const L = Math.hypot(s.ate[0] - s.de[0], s.ate[1] - s.de[1]), n = Math.ceil(L / passo); for (let i = 0; i < n; i++) pts.push([s.de[0] + (s.ate[0] - s.de[0]) * i / n, s.de[1] + (s.ate[1] - s.de[1]) * i / n]); }
    else { const L = Math.abs(s.a1 - s.a0) * K.D2R * s.r, n = Math.ceil(L / passo); for (let i = 0; i < n; i++) { const a = (s.a0 + (s.a1 - s.a0) * i / n) * K.D2R; pts.push([s.c[0] + s.r * Math.cos(a), s.c[1] + s.r * Math.sin(a)]); } }
  }
  return pts;
}
const AMOSTRAS = amostrasContorno();

const caixa = (id, cx, cy, cz, hx, hy, hz, extra = {}) => Object.assign({ id, p: [cx, cy, cz], h: [hx, hy, hz], R: K.I3(), apoio: false }, extra);
const ESTEIRA = { x: 560, y0: -1150, yPara: -330, larg: 160, topo: 0, vel: 150 };     // corre no sentido +Y até o batente
const PALETE = { base: K.frame(420, 280, -100), nx: 3, ny: 2, nz: 2, px: 70, py: 100, pz: 50, x0: 40, y0: 55 };
const NINHOS_PP = [[480, 340], [600, 340], [480, 480], [600, 480]];
const MAQ = { frente: 860, morsa: [950, 0, 60], ciclo: 5, portaVel: 1.25 };                         // topo da morsa em Z = 60
const RACK_IN = [[380, -430], [480, -430], [580, -430]], RACK_OUT = [[380, 430], [480, 430], [580, 430]];
// Paletização de caixas: esteira de roletes que entra pela cerca, caixa de papelão 400 x 300 x 220 mm e meio palete 800 x 600 sobre o transportador de paletes
const EST_CX = { x: 560, y0: -3600, yPara: -400, larg: 340, topo: -100, vel: 350, fila: 3 };          // corre no sentido +Y; yPara = face do batente
const CX = { d: [400, 300, 220], massa: 4 };
const PAL_CX = { base: K.frame(-50, 300, PISO + 244), lx: 800, ly: 600, alt: 144, transp: 100, nx: 2, ny: 2, nz: 3, px: 400, py: 300, pz: 220, x0: 200, y0: 150, curso: 2100, vel: 450, tPorta: 1.2 };
// Cortina de luz da saída de paletes, no plano do gradil: é a proteção da passagem e fica sempre ativa.
// Dois sensores de muting (um antes e um depois do feixe) inibem a cortina só enquanto o transportador leva o palete através dela.
const CORT = { y: 1300, ms: [1200, 1400], t: 1.5 };
const PEDESTAL = caixa('pedestal', 0, 0, -360, 150, 150, 340);

const CENARIOS = {
  treinamento: {
    nome: 'Bancada de treinamento', resumo: 'Jog, calibração de ferramenta e base, contorno com LIN e CIRC (aplicação de cola).', ferramenta: 2,
    obst: () => [PEDESTAL, caixa('mesa', 650, 0, -20, 320, 500, 20, { apoio: true, nome: 'mesa' }),
      { id: 'placa', nome: 'placa', p: K.add(PLACA.frame.p, K.mv(PLACA.frame.R, [PLACA.lx / 2, PLACA.ly / 2, -PLACA.esp / 2])), h: [PLACA.lx / 2, PLACA.ly / 2, PLACA.esp / 2], R: PLACA.frame.R, apoio: false },
      caixa('pino', PINO[0], PINO[1], 55, 9, 9, 55, { nome: 'pino de referência' })],
    pecas: () => [],
  },
  pickplace: {
    nome: 'Pick & place com esteira', resumo: 'Esperar a peça no sensor, pegar com a garra e colocar nos 4 ninhos do gabarito.', ferramenta: 1, total: 4, dim: [60, 60, 60], tipo: 'cubo',
    obst: () => [PEDESTAL, caixa('esteira', ESTEIRA.x, (ESTEIRA.y0 + ESTEIRA.yPara + 30) / 2, -60, ESTEIRA.larg / 2, (ESTEIRA.yPara + 30 - ESTEIRA.y0) / 2, 60, { apoio: true, nome: 'esteira' }),
      caixa('batente', ESTEIRA.x, ESTEIRA.yPara + 36, 20, 80, 6, 22, { nome: 'batente da esteira' }),
      caixa('mesa', 540, 410, -20, 170, 170, 20, { apoio: true, nome: 'mesa do gabarito' })],
    pecas: () => [],
  },
  paletizacao: {
    nome: 'Paletização', resumo: 'Montar 2 camadas de 3 × 2 caixas no palete, com laços FOR e deslocamento calculado.', ferramenta: 1, total: 12, dim: [60, 90, 50], tipo: 'caixa',
    obst: () => [PEDESTAL, caixa('esteira', ESTEIRA.x, (ESTEIRA.y0 + ESTEIRA.yPara + 45) / 2, -60, ESTEIRA.larg / 2, (ESTEIRA.yPara + 45 - ESTEIRA.y0) / 2, 60, { apoio: true, nome: 'esteira' }),
      caixa('batente', ESTEIRA.x, ESTEIRA.yPara + 51, 20, 80, 6, 22, { nome: 'batente da esteira' }),
      caixa('palete', 420 + 125, 280 + 105, -400, 150, 130, 300, { apoio: true, nome: 'palete' })],
    pecas: () => [],
  },
  maquina: {
    nome: 'Alimentação de máquina', resumo: 'Abrir a porta, carregar a morsa, dar o ciclo, esperar a usinagem e descarregar no rack de saída.', ferramenta: 1, dim: [60, 60, 60], tipo: 'cubo',
    obst: () => [PEDESTAL, caixa('rackIn', 480, -430, -20, 140, 80, 20, { apoio: true, nome: 'rack de entrada' }), caixa('rackOut', 480, 430, -20, 140, 80, 20, { apoio: true, nome: 'rack de saída' }),
      caixa('maqBase', 1160, 0, -350, 300, 350, 350, { nome: 'base da máquina' }), caixa('morsa', MAQ.morsa[0], 0, 30, 70, 60, 30, { apoio: true, nome: 'morsa' }),
      caixa('maqEsq', 1160, 290, 390, 300, 60, 390, { nome: 'lateral da máquina' }), caixa('maqDir', 1160, -290, 390, 300, 60, 390, { nome: 'lateral da máquina' }),
      caixa('maqTeto', 1160, 0, 820, 300, 350, 40, { nome: 'teto da máquina' }), caixa('maqFundo', 1430, 0, 390, 30, 230, 390, { nome: 'fundo da máquina' })],
    pecas: () => RACK_IN.map((p, i) => novaPeca(i + 1, 'cubo', [60, 60, 60], [p[0], p[1], 30])),
  },
  caixas: {
    nome: 'Paletização de caixas (ventosa)', resumo: 'Caixas de papelão de 400 × 300 × 220 mm chegam pela esteira de roletes; a garra de 4 ventosas monta 3 camadas de 2 × 2 no meio palete (Base 3).', ferramenta: 3, total: 12, dim: CX.d, tipo: 'cx',
    obst: () => [PEDESTAL, caixa('esteira', EST_CX.x, (EST_CX.y0 + EST_CX.yPara) / 2, EST_CX.topo - 60, EST_CX.larg / 2 + 40, (EST_CX.yPara - EST_CX.y0) / 2, 60, { apoio: true, nome: 'esteira de roletes' }),
      caixa('batente', EST_CX.x, EST_CX.yPara + 10, EST_CX.topo + 30, EST_CX.larg / 2 + 40, 10, 50, { nome: 'batente da esteira' }),
      caixa('transpPal', 350, 600, PISO + 50, 430, 330, 50, { nome: 'transportador de paletes' }),
      caixa('palete', 350, 600, PISO + 172, 400, 300, 72, { apoio: true, nome: 'palete' })],
    pecas: () => [],
  },
};

function novaPeca(id, tipo, d, p) { return { id, tipo, d, p: p.slice(), yaw: 0, R: K.I3(), preso: false, vz: 0, repouso: true, usinada: false, queda: 0, apoio: '' }; }

class Celula {
  constructor() { this.trocar('treinamento'); }

  trocar(id) {
    const c = CENARIOS[id]; if (!c) return false;
    this.id = id; this.def = c; this.obst = c.obst(); this.pecas = c.pecas(); this.prox = this.pecas.length + 1; this.gerados = 0;
    this.garra = { ab: FERRAMENTAS[1].abertura, alvoFechar: false, fechada: false, aberta: true, comPeca: false };
    this.esteira = { ligada: false, fase: 0 };
    this.maq = { porta: 0, morsa: 0, emCiclo: false, tCiclo: 0, concluido: false, prontas: 0, borda6: false };   // porta 0 = fechada, 1 = aberta
    this.vent = { kpa: 0, ok: false, tAviso: 0, avisou: false }; this.pal = { dy: 0, fase: '', prontos: 0 }; this.fTool = null; this.cort = { ativa: false, mut: false, ms: [false, false], inter: false }; this.invasao = 0; this.violacao = '';                 // porta: 0 = fechada, 1 = aberta
    this.rastro = []; this.rastroVer = 0; this.pulsoPartida = 0; this.quedas = 0; this.colisoes = 0;
    this.eventos = [];
    return true;
  }
  get ferramenta() { return this.def.ferramenta; }
  tcpReal() { return FERRAMENTAS[this.ferramenta].tcp; }
  dizer(txt) { this.eventos.push(txt); }

  // ---------------------------------------------------------------- passo da célula
  /** out = vetor $OUT (índice 1..), F = frame da flange. Devolve as entradas $IN como objeto { n: bool }. */
  passo(dt, out, F) {
    const fTool = K.fMul(F, this.tcpReal()); this.fTool = fTool;
    if (this.id === 'caixas') { this.passoVentosa(dt, !!out[9], !!out[10], fTool); this.passoEsteiraCx(dt, !!out[2]); this.passoCortina(dt); this.passoPalete(dt); }
    if (this.ferramenta === 1) this.passoGarra(dt, !!out[1], fTool);
    if (this.id === 'pickplace' || this.id === 'paletizacao') this.passoEsteira(dt, !!out[2]);
    if (this.id === 'maquina') this.passoMaquina(dt, out);
    if (this.id === 'treinamento' && out[3]) this.passoCola(fTool);
    for (const p of this.pecas) {
      if (p.preso) { const G = K.fMul(fTool, p.rel); p.p = G.p; p.R = G.R; continue; }
      if (!p.repouso) {                                                    // queda livre até o apoio
        p.vz -= 9810 * dt; let z = p.p[2] + p.vz * dt; const ap = this.apoioDe(p);
        if (z - p.d[2] / 2 <= ap.topo) { z = ap.topo + p.d[2] / 2; p.repouso = true; p.vz = 0; p.apoio = ap.id; if (ap.id === 'piso') { this.quedas++; this.dizer(`Peça ${p.id} caiu no piso.`); } }
        p.p[2] = z;
      }
    }
    if (this.pulsoPartida > 0) this.pulsoPartida = Math.max(0, this.pulsoPartida - dt);
    const naColeta = this.id === 'caixas' ? this.pecas.some((p) => !p.preso && p.repouso && p.apoio === 'esteira' && Math.abs(p.p[1] - (EST_CX.yPara - CX.d[0] / 2)) < 3)
      : this.pecas.some((p) => !p.preso && p.repouso && p.apoio === 'esteira' && Math.abs(p.p[1] - this.yPara(p)) < 3);
    return { 1: naColeta, 2: this.esteira.ligada, 3: this.garra.fechada, 4: this.garra.aberta, 5: this.garra.comPeca,
      6: this.maq.porta >= 0.999, 7: this.maq.porta <= 0.001, 8: this.maq.morsa >= 0.999, 9: this.maq.emCiclo, 10: this.maq.concluido, 11: this.pulsoPartida > 0, 13: this.vent.ok, 14: this.id === 'caixas' && this.pal.dy === 0 };
  }
  yPara(p) { return ESTEIRA.yPara + 30 - p.d[1] / 2; }                    // a face da frente encosta no batente

  passoGarra(dt, fechar, fTool) {
    const g = this.garra, vmax = 300 * dt, preso = this.pecas.find((p) => p.preso);
    if (fechar && !g.fechada) {
      let limite = 0, alvo = null;
      for (const p of this.pecas) { if (p.preso) continue; const w = this.encaixe(p, fTool); if (w && w.larg < g.ab + 0.5 && w.larg > limite) { limite = w.larg; alvo = { p, w }; } }
      g.ab = Math.max(limite, g.ab - vmax); g.aberta = false;
      if (g.ab <= limite + 1e-6) {
        g.fechada = true;
        if (alvo) { alvo.p.preso = true; alvo.p.repouso = false; alvo.p.vz = 0; alvo.p.rel = K.fMul(K.fInv(fTool), { p: alvo.p.p, R: K.rotZ(alvo.p.yaw * K.D2R) }); alvo.p.R = K.rotZ(alvo.p.yaw * K.D2R); g.comPeca = true; }
        else if (this.pecas.some((p) => !p.preso && K.norma(K.sub(p.p, fTool.p)) < 45)) this.dizer('A garra fechou sem pegar: alinhe os dedos com as faces da peça e centralize o TCP nela.');
      }
    } else if (!fechar && !g.aberta) {
      if (preso) { this.soltar(preso); g.comPeca = false; }
      g.fechada = false; g.ab = Math.min(FERRAMENTAS[1].abertura, g.ab + vmax); if (g.ab >= FERRAMENTAS[1].abertura - 1e-6) g.aberta = true;
    }
  }
  /** A peça cabe entre os dedos? Eixo dos dedos = Y da ferramenta. Devolve { larg } ou null. */
  encaixe(p, fTool) {
    const Rp = K.rotZ(p.yaw * K.D2R), d = K.mv(K.tr(fTool.R), K.sub(p.p, fTool.p));
    const yT = [fTool.R[1], fTool.R[4], fTool.R[7]];                       // eixo Y da ferramenta em WORLD
    let larg = 0, ok = false;
    for (let i = 0; i < 3; i++) { const e = [Rp[i], Rp[3 + i], Rp[6 + i]]; if (Math.abs(K.dot(e, yT)) > Math.cos(12 * K.D2R)) { ok = true; larg = p.d[i]; } }
    if (!ok || Math.abs(d[0]) > 14 || Math.abs(d[1]) > 12 || Math.abs(d[2]) > 22) return null;
    return { larg };
  }
  soltar(p) {
    p.preso = false; p.yaw = Math.atan2(p.R[3], p.R[0]) * K.R2D;
    if (Math.abs(p.R[8]) < 0.96 && Math.abs(p.R[2]) < 0.96 && Math.abs(p.R[5]) < 0.96) this.dizer(`Peça ${p.id} solta inclinada: ela assentou de lado.`);
    p.R = K.rotZ(p.yaw * K.D2R);
    const ap = this.apoioDe(p), h = p.p[2] - p.d[2] / 2 - ap.topo; p.queda = h;
    if (h > 1.5) { p.repouso = false; p.vz = 0; if (h > 25) this.dizer(`Peça ${p.id} solta a ${h.toFixed(0)} mm de altura: aproxime mais antes de abrir a garra.`); }
    else { p.p[2] = ap.topo + p.d[2] / 2; p.repouso = true; p.apoio = ap.id; }
  }
  /** superfície mais alta embaixo do centro da peça */
  apoioDe(p) {
    let topo = PISO, id = 'piso'; const zb = p.p[2] - p.d[2] / 2 + 3;
    for (const o of this.obstAtivos()) { if (!o.apoio) continue; const t = o.p[2] + o.h[2]; if (Math.abs(p.p[0] - o.p[0]) <= o.h[0] && Math.abs(p.p[1] - o.p[1]) <= o.h[1] && t <= zb && t > topo) { topo = t; id = o.id; } }
    for (const q of this.pecas) { if (q === p || q.preso || !q.repouso) continue; const t = q.p[2] + q.d[2] / 2, m = meiaXY(q); if (Math.abs(p.p[0] - q.p[0]) <= m[0] && Math.abs(p.p[1] - q.p[1]) <= m[1] && t <= zb && t > topo) { topo = t; id = q.apoio === 'esteira' ? 'sobre-peca' : 'peca' + q.id; } }
    return { topo, id };
  }

  passoEsteira(dt, ligar) {
    const e = this.esteira; e.ligada = ligar;
    const naEsteira = this.pecas.filter((p) => !p.preso && p.repouso && p.apoio === 'esteira').sort((a, b) => b.p[1] - a.p[1]);
    if (ligar) {
      e.fase += ESTEIRA.vel * dt;
      // uma peça ainda na zona de coleta (na garra, subindo) segura a fila: a próxima só avança com a zona livre
      let frente = Infinity;
      for (const q of this.pecas) if (q.preso && Math.abs(q.p[0] - ESTEIRA.x) < ESTEIRA.larg / 2 + q.d[0] / 2 && q.p[2] - q.d[2] / 2 < ESTEIRA.topo + q.d[2] + 15) frente = Math.min(frente, q.p[1] - 0 * q.d[1]);
      for (const p of naEsteira) { const lim = Math.min(this.yPara(p), frente - p.d[1] - 12); if (p.p[1] < lim) p.p[1] = Math.min(lim, p.p[1] + ESTEIRA.vel * dt); frente = p.p[1]; }
      const livre = !naEsteira.some((p) => p.p[1] < ESTEIRA.y0 + 260);
      if (livre && this.gerados < this.def.total) { const d = this.def.dim; const p = novaPeca(this.prox++, this.def.tipo, d, [ESTEIRA.x, ESTEIRA.y0 + 70, ESTEIRA.topo + d[2] / 2]); p.apoio = 'esteira'; this.pecas.push(p); this.gerados++; }
    }
  }

  // ---------------------------------------------------------------- garra de ventosas (Tool 3)
  /** Vácuo: o ejetor só fecha o vácuo com as 4 ventosas apoiadas na tampa de uma caixa e a ferramenta na vertical. */
  passoVentosa(dt, vac, sopro, fTool) {
    const v = this.vent, T = FERRAMENTAS[3], preso = this.pecas.find((p) => p.preso), zt = [fTool.R[2], fTool.R[5], fTool.R[8]];
    let alvo = null, apoiadas = 0, perto = null;
    if (vac && !preso && zt[2] < -Math.cos(6 * K.D2R)) {
      for (const p of this.pecas) {
        if (!p.repouso) continue; const dz = fTool.p[2] - (p.p[2] + p.d[2] / 2), m = meiaXY(p);
        if (Math.abs(fTool.p[0] - p.p[0]) > m[0] + 120 || Math.abs(fTool.p[1] - p.p[1]) > m[1] + 120 || dz < -14 || dz > 60) continue;
        if (dz > 4) { perto = dz; continue; }
        let n = 0; for (const c of T.copos) { const w = K.add(fTool.p, K.mv(fTool.R, [c[0], c[1], 0])); if (Math.abs(w[0] - p.p[0]) <= m[0] - T.rCopo && Math.abs(w[1] - p.p[1]) <= m[1] - T.rCopo) n++; }
        if (n === 4 && !this.pecas.some((q) => q !== p && q.repouso && q.apoio === 'peca' + p.id)) alvo = p; apoiadas = Math.max(apoiadas, n);
      }
    }
    const meta = vac ? (preso || alvo ? 78 : apoiadas ? 22 : 5) : 0, tau = vac ? 0.12 : sopro ? 0.02 : 0.1;
    v.kpa += (meta - v.kpa) * (1 - Math.exp(-dt / tau)); if (v.kpa < 0.05) v.kpa = 0;
    v.ok = v.ok ? v.kpa > 45 : v.kpa >= 55;
    if (alvo && v.ok) { alvo.preso = true; alvo.repouso = false; alvo.vz = 0; alvo.rel = K.fMul(K.fInv(fTool), { p: alvo.p, R: K.rotZ(alvo.yaw * K.D2R) }); alvo.R = K.rotZ(alvo.yaw * K.D2R); alvo.apoio = ''; }
    if (preso && v.kpa < 30) this.soltar(preso);
    if (vac && !preso && !alvo) { v.tAviso += dt; if (v.tAviso > 0.8 && !v.avisou) { v.avisou = true;
      this.dizer(zt[2] >= -Math.cos(6 * K.D2R) ? 'Vácuo não fechou: a garra de ventosas precisa estar na vertical sobre a caixa.' : apoiadas ? `Vácuo vazando: só ${apoiadas} das 4 ventosas estão sobre a tampa da caixa. Centralize o TCP na caixa e alinhe a garra com ela.` : perto !== null ? `Ventosas a ${perto.toFixed(0)} mm da caixa: desça até encostar. $IN[13] (vácuo OK) não liga com a ventosa aberta.` : 'Vácuo ligado sem caixa: $IN[13] (vácuo OK) fica desligado.'); } }
    else { v.tAviso = 0; v.avisou = false; }
  }

  /** Esteira de roletes de caixas: as caixas saem da seladora, entram na célula pelo túnel de proteção fixa e acumulam até EST_CX.fila no batente (B1). */
  passoEsteiraCx(dt, ligar) {
    const E = EST_CX, e = this.esteira, L = CX.d[0]; e.ligada = ligar; if (!ligar) return;
    e.fase += E.vel * dt;
    const fila = this.pecas.filter((p) => !p.preso && p.repouso && p.apoio === 'esteira').sort((a, b) => b.p[1] - a.p[1]);
    let frente = E.yPara;                                                   // face livre à frente da próxima caixa
    for (const q of this.pecas) if (q.preso && Math.abs(q.p[0] - E.x) < 380 && q.p[1] < E.yPara + 250 && q.p[2] - q.d[2] / 2 < E.topo + CX.d[2] + 25) frente = Math.min(frente, q.p[1] - 290);
    let n = 0;
    for (const p of fila) { const lim = frente - L / 2 - (n ? 30 : 0); if (p.p[1] < lim) p.p[1] = Math.min(lim, p.p[1] + E.vel * dt); frente = p.p[1] - L / 2; n++; }
    if (fila.length < E.fila && this.pecas.length < 34 && !fila.some((p) => p.p[1] < E.y0 + 900)) { const p = novaPeca(this.prox++, 'cx', CX.d, [E.x, E.y0 + 230, E.topo + CX.d[2] / 2]); p.yaw = 90; p.apoio = 'esteira'; this.pecas.push(p); this.gerados++; }
  }

  /** Troca de palete: o transportador leva o palete (com as caixas) para fora pela passagem do gradil e traz um vazio.
   *  A passagem é protegida pela cortina de luz, inibida (muting) só enquanto o palete atravessa o feixe. */
  passoPalete(dt) {
    const P = this.pal; if (!P.fase) return;
    if (this.cort.inter && !this.cort.mut) return;                                    // alguém no feixe: o transportador para até a passagem ficar livre
    const o = this.obst.find((x) => x.id === 'palete'), d = PAL_CX.vel * dt * (P.fase === 'saindo' ? 1 : -1), dy0 = P.dy;
    P.dy = Math.max(0, Math.min(PAL_CX.curso, P.dy + d)); const mov = P.dy - dy0; o.p[1] += mov;
    for (const p of this.pecas) if (p.noPalete) p.p[1] += mov;
    if (P.fase === 'saindo' && P.dy >= PAL_CX.curso) { const n = this.pecas.filter((p) => p.noPalete).length; if (n >= PAL_CX.nx * PAL_CX.ny * PAL_CX.nz) P.prontos++; this.pecas = this.pecas.filter((p) => !p.noPalete); P.fase = 'entrando'; this.dizer(`Palete retirado com ${n} caixa(s). Entrando um palete vazio.`); }
    else if (P.fase === 'entrando' && P.dy <= 0) { P.fase = ''; this.dizer('Palete vazio no lugar: $IN[14] ligou.'); }
  }
  passoCortina(dt) {
    const C = this.cort, P = this.pal, y0 = PAL_CX.base.p[1] + P.dy, y1 = y0 + PAL_CX.ly, cobre = (y) => y >= y0 && y <= y1;
    if (this.invasao > 0) this.invasao = Math.max(0, this.invasao - dt);
    C.ms = CORT.ms.map(cobre); C.ativa = true; C.mut = (P.fase === 'saindo' || P.fase === 'entrando') && (C.ms[0] || C.ms[1]);
    const inter = this.invasao > 0 || cobre(CORT.y);
    if (C.ativa && inter && !C.mut && !C.inter) this.violacao = 'Cortina de luz da saída de paletes interrompida (pessoa na passagem): parada de proteção. Libere a passagem e dê o RESET PROTEÇÃO.';
    C.inter = inter;
  }
  trocarPalete() {
    if (this.id !== 'caixas') return { ok: false, erro: 'Só no cenário de paletização de caixas.' };
    if (this.pal.fase) return { ok: false, erro: 'A troca de palete já está em andamento.' };
    const t = this.fTool, B = PAL_CX.base.p;
    if (this.pecas.some((p) => p.preso) || (t && t.p[0] > B[0] - 150 && t.p[0] < B[0] + PAL_CX.lx + 150 && t.p[1] > B[1] - 150 && t.p[2] < 700)) return { ok: false, erro: 'Troca de palete recusada: recolha o robô (HOME) e solte a caixa antes. O transportador só troca o palete com o robô fora do posto.' };
    for (const p of this.pecas) p.noPalete = !p.preso && p.repouso && p.apoio !== 'esteira' && p.apoio !== 'piso' && p.p[0] > B[0] - 60 && p.p[0] < B[0] + PAL_CX.lx + 60 && p.p[1] > B[1] - 60 && p.p[1] < B[1] + PAL_CX.ly + 60;
    this.pal.fase = 'saindo'; return { ok: true };
  }

  passoMaquina(dt, out) {
    const m = this.maq;
    if (!m.emCiclo) { m.porta = Math.max(0, Math.min(1, m.porta + (out[4] ? 1 : -1) * MAQ.portaVel * dt)); m.morsa = Math.max(0, Math.min(1, m.morsa + (out[5] ? 1 : -1) * 4 * dt)); }
    const naMorsa = this.pecas.find((p) => !p.preso && p.repouso && p.apoio === 'morsa' && Math.hypot(p.p[0] - MAQ.morsa[0], p.p[1]) < 8);
    if (m.concluido && m.morsa < 0.5) m.concluido = false;
    if (out[6] && !m.borda6) {
      if (m.emCiclo) { /* já usinando */ }
      else if (m.porta > 0.001) this.dizer('Máquina: ciclo recusado, a porta não está fechada ($IN[7]).');
      else if (m.morsa < 0.999) this.dizer('Máquina: ciclo recusado, a morsa não está fechada ($IN[8]).');
      else if (!naMorsa) this.dizer('Máquina: ciclo recusado, não há peça centrada na morsa.');
      else if (naMorsa.usinada) this.dizer('Máquina: esta peça já foi usinada.');
      else { m.emCiclo = true; m.tCiclo = 0; m.concluido = false; }
    }
    m.borda6 = !!out[6];
    if (m.emCiclo) { m.tCiclo += dt; if (m.tCiclo >= MAQ.ciclo) { m.emCiclo = false; m.concluido = true; m.prontas++; if (naMorsa) naMorsa.usinada = true; } }
  }

  passoCola(fTool) {
    const d = K.mv(K.tr(PLACA.frame.R), K.sub(fTool.p, PLACA.frame.p));
    if (d[2] < -1 || d[2] > 8 || d[0] < 0 || d[0] > PLACA.lx || d[1] < 0 || d[1] > PLACA.ly) return;
    const u = this.rastro[this.rastro.length - 1];
    if (!u || Math.hypot(u[0] - d[0], u[1] - d[1]) > 1.5) { if (this.rastro.length < 6000) { this.rastro.push([Math.round(d[0] * 10) / 10, Math.round(d[1] * 10) / 10]); this.rastroVer++; } }
  }
  limparRastro() { this.rastro = []; this.rastroVer++; }

  obstAtivos() {
    if (this.id !== 'maquina' || this.maq.porta > 0.98) return this.obst;
    // porta da máquina (corre para +Y ao abrir): a folha fechada ocupa o vão de -230 a +230
    const y0 = -230 + 460 * this.maq.porta;
    return this.obst.concat([caixa('maqPorta', 865, (y0 + 230) / 2, 420, 8, (230 - y0) / 2, 360, { nome: 'porta da máquina' })]);
  }

  // ---------------------------------------------------------------- colisões
  /** pontos do robô (esferas) contra obstáculos e peças.  Devolve texto ou null. */
  colisao(fk, F) {
    const fTool = K.fMul(F, this.tcpReal()), zt = [F.R[2], F.R[5], F.R[8]];
    const pts = [{ p: fk.cotovelo, r: 70, n: 'cotovelo (A3)' }, { p: K.add(fk.cotovelo, K.esc(K.sub(fk.punho, fk.cotovelo), 0.5)), r: 55, n: 'antebraço' }, { p: fk.punho, r: 50, n: 'punho' },
      { p: K.add(F.p, K.esc(zt, 20)), r: 36, n: 'flange' }];
    const obst = this.obstAtivos(), preso = this.pecas.find((p) => p.preso);
    if (this.ferramenta === 1) { pts.push({ p: K.add(F.p, K.esc(zt, 80)), r: 30, n: 'corpo da garra' }); pts.push({ p: K.add(fTool.p, K.esc(zt, -42)), r: 10, n: 'garra', pecas: true }); pts.push({ p: K.add(fTool.p, K.esc(zt, 12)), r: 3, n: 'dedos da garra', soObst: true }); }
    else if (this.ferramenta === 3) { pts.push({ p: K.add(F.p, K.esc(zt, 75)), r: 42, n: 'corpo da garra de ventosas' }); pts.push({ p: fTool.p, r: 0, n: 'ventosas', tol: 14, tolP: 14, pecas: true }); }
    else { pts.push({ p: K.add(F.p, K.esc(zt, 70)), r: 22, n: 'suporte do bico' }); pts.push({ p: fTool.p, r: 0, n: 'bico', tol: 1.2 }); }
    for (const s of pts) {
      if (s.p[2] - s.r < PISO) return `${s.n} bateu no piso`;
      for (const o of obst) if (dentroOBB(s.p, o, s.r - (s.tol || 2))) return `${s.n} bateu em: ${o.nome || o.id}`;
      if (!s.soObst) for (const q of this.pecas) { if (q.preso) continue; if (!s.pecas && s.r < 20) continue; if (dentroOBB(s.p, { p: q.p, h: q.d.map((v) => v / 2), R: K.rotZ(q.yaw * K.D2R) }, s.r - (s.tolP || 3))) return s.tolP ? `${s.n} esmagaram a caixa ${q.id}: desça só até encostar` : `${s.n} bateu na peça ${q.id}`; }
    }
    if (preso) {
      const h = preso.d.map((v) => v / 2 - 2.5);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const c = K.add(preso.p, K.mv(preso.R, [sx * h[0], sy * h[1], sz * h[2]]));
        if (c[2] < PISO) return 'a peça na garra bateu no piso';
        for (const o of obst) if (dentroOBB(c, o, 0)) return `a peça na garra bateu em: ${o.nome || o.id}`;
        for (const q of this.pecas) if (q !== preso && !q.preso && dentroOBB(c, { p: q.p, h: q.d.map((v) => v / 2), R: K.rotZ(q.yaw * K.D2R) }, 0)) return `a peça na garra bateu na peça ${q.id}`;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- ações do instrutor / operador
  comando(c) {
    if (c.acao === 'partida') { this.pulsoPartida = 0.5; return { ok: true }; }
    if (c.acao === 'repor') { const id = this.id; this.trocar(id); return { ok: true }; }
    if (c.acao === 'limparCola') { this.limparRastro(); return { ok: true }; }
    if (c.acao === 'trocarPalete') return this.trocarPalete();
    if (c.acao === 'invadir') {
      if (this.id !== 'caixas') return { ok: false };
      this.invasao = CORT.t; if (this.cort.mut) this.dizer('Cortina em muting (palete atravessando o feixe): neste instante a interrupção não é detectada. É a limitação real do muting.'); return { ok: true };
    }
    return { ok: false, erro: 'ação desconhecida' };
  }

  // ---------------------------------------------------------------- avaliação (missões)
  avaliar() {
    const a = { cenario: this.id, quedas: this.quedas };
    if (this.id === 'treinamento') {
      let cob = 0; for (const s of AMOSTRAS) if (this.rastro.some((r) => Math.hypot(r[0] - s[0], r[1] - s[1]) <= 3)) cob++;
      let fora = 0; for (const r of this.rastro) if (!AMOSTRAS.some((s) => Math.hypot(r[0] - s[0], r[1] - s[1]) <= 6)) fora++;
      a.cobertura = AMOSTRAS.length ? cob / AMOSTRAS.length : 0; a.fora = this.rastro.length ? fora / this.rastro.length : 0; a.pontosCola = this.rastro.length;
    }
    if (this.id === 'pickplace') a.nosNinhos = NINHOS_PP.filter((n) => this.pecas.some((p) => !p.preso && p.repouso && p.apoio === 'mesa' && Math.hypot(p.p[0] - n[0], p.p[1] - n[1]) <= 6)).length;
    if (this.id === 'paletizacao') {
      let n = 0; const P = PALETE;
      for (let k = 0; k < P.nz; k++) for (let j = 0; j < P.ny; j++) for (let i = 0; i < P.nx; i++) {
        const w = K.add(P.base.p, [P.x0 + P.px * i, P.y0 + P.py * j, 25 + P.pz * k]);
        if (this.pecas.some((p) => !p.preso && p.repouso && K.norma(K.sub(p.p, w)) <= 8)) n++;
      }
      a.noPalete = n;
    }
    if (this.id === 'caixas') {
      let n = 0; const P = PAL_CX;
      if (!this.pal.fase) for (let k = 0; k < P.nz; k++) for (let j = 0; j < P.ny; j++) for (let i = 0; i < P.nx; i++) {
        const w = K.add(P.base.p, [P.x0 + P.px * i, P.y0 + P.py * j, P.pz * k + P.pz / 2]);
        if (this.pecas.some((p) => !p.preso && p.repouso && K.norma(K.sub(p.p, w)) <= 15 && Math.abs(Math.sin(p.yaw * K.D2R)) < 0.09)) n++;
      }
      a.noPaleteCx = n; a.paletes = this.pal.prontos;
    }
    if (this.id === 'maquina') { a.usinadas = this.pecas.filter((p) => p.usinada).length; a.naSaida = RACK_OUT.filter((n) => this.pecas.some((p) => p.usinada && !p.preso && p.repouso && p.apoio === 'rackOut' && Math.hypot(p.p[0] - n[0], p.p[1] - n[1]) <= 8)).length; }
    return a;
  }

  retrato() {
    return { id: this.id, garra: Math.round(this.garra.ab * 10) / 10, esteira: this.esteira.ligada, fase: Math.round(this.esteira.fase), porta: Math.round(this.maq.porta * 1000) / 1000, morsa: Math.round(this.maq.morsa * 100) / 100,
      vac: Math.round(this.vent.kpa), vacOk: this.vent.ok, palDy: Math.round(this.pal.dy), paletes: this.pal.prontos, cort: { a: this.cort.ativa, m: this.cort.mut, i: this.invasao > 0, ms: this.cort.ms.map((v) => (v ? 1 : 0)) }, emCiclo: this.maq.emCiclo, tCiclo: Math.round(this.maq.tCiclo * 10) / 10, concluido: this.maq.concluido, rastroVer: this.rastroVer,
      pecas: this.pecas.map((p) => ({ id: p.id, t: p.tipo, d: p.d, p: p.p.map((v) => Math.round(v * 10) / 10), R: (p.preso ? p.R : K.rotZ(p.yaw * K.D2R)).map((v) => Math.round(v * 1e4) / 1e4), u: p.usinada, g: p.preso })) };
  }
}

/** meia largura em X e Y (WORLD) de uma peça girada em torno de Z */
function meiaXY(q) { const c = Math.abs(Math.cos(q.yaw * K.D2R)), s = Math.abs(Math.sin(q.yaw * K.D2R)); return [(c * q.d[0] + s * q.d[1]) / 2, (s * q.d[0] + c * q.d[1]) / 2]; }

function dentroOBB(pt, o, raio) {
  const d = K.mv(K.tr(o.R || K.I3()), K.sub(pt, o.p));
  return Math.abs(d[0]) < o.h[0] + raio && Math.abs(d[1]) < o.h[1] + raio && Math.abs(d[2]) < o.h[2] + raio;
}

module.exports = { Celula, CENARIOS, ENTRADAS, SAIDAS, FERRAMENTAS, PLACA, PINO, CONTORNO, AMOSTRAS, ESTEIRA, PALETE, EST_CX, CX, PAL_CX, CORT, NINHOS_PP, MAQ, RACK_IN, RACK_OUT, PISO };
