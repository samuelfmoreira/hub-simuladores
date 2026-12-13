'use strict';
/**
 * A célula ao redor do robô: estação de solda MIG/MAG de carroceria (body-in-white) numa linha de skids.
 * Tudo em mm, no sistema ROBOT do GP25 (origem no cruzamento S/L; a base de fixação fica em Z = −505 e o piso em Z = −1105,
 * porque o robô está sobre um pedestal de 600 mm). A linha corre no sentido +Y, à frente do robô.
 * Determinístico: o tempo só anda pelo passo(dt).
 *
 * UMA tabela de sinais (ENTRADAS / SAIDAS) alimenta o núcleo, as telas de E/S do pendant, o painel da célula e o guia.
 * UMA geometria (GEO) alimenta a física, a colisão, a cena 3D e as figuras do guia.
 *
 * Modelo de solda (simplificado, dito no guia): o arco abre quando a ponta do arame (TCP real da tocha) está sobre a chapa,
 * com gás e arame. O cordão é avaliado ponto a ponto: desvio lateral, ângulo da tocha, aporte de calor (corrente ÷ velocidade),
 * gás e limpeza do bocal.
 */
const K = require('./cinematica');
const PISO = -1105, BASE_Z = -505;

const ENTRADAS = [
  { n: 1, nome: 'Carroceria na estacao', pt: 'Skid parado no batente da estação, carroceria sobre os pinos de localização' },
  { n: 2, nome: 'Grampos fechados', pt: 'Os 4 grampos pneumáticos da estação fecharam na soleira' },
  { n: 3, nome: 'Grampos abertos', pt: 'Os 4 grampos estão totalmente abertos' },
  { n: 4, nome: 'Limpeza concluida', pt: 'Estação de limpeza da tocha terminou o ciclo (fica ligada até a tocha sair)' },
  { n: 5, nome: 'Botao PARTIDA', pt: 'Botão verde PARTIDA da coluna de comando (pulso)' },
  { n: 6, nome: 'Protecao fechada', pt: 'Porta da célula fechada e cortinas de luz livres, com RESET feito' },
  { n: 7, nome: 'Gas OK', pt: 'Pressostato da linha de gás de proteção (Ar + CO2)' },
  { n: 8, nome: 'Arame OK', pt: 'Sensor de fim de arame da barrica' },
  { n: 9, nome: 'Transportador parado', pt: 'Linha de skids parada (sem carroceria entrando ou saindo)' },
];
const SAIDAS = [
  { n: 1, nome: 'Fechar grampos', pt: 'ON fecha os grampos da estação, OFF abre' },
  { n: 2, nome: 'Liberar saida', pt: 'Pulso: carroceria pronta, a linha leva para a próxima estação' },
  { n: 3, nome: 'Limpar tocha', pt: 'Pulso: inicia o ciclo da estação de limpeza (fresa + antirrespingo), com o bocal no ponto de limpeza' },
  { n: 4, nome: 'Sinaleiro verde', pt: 'Lâmpada verde da coluna luminosa (ciclo em andamento)' },
  { n: 5, nome: 'Sinaleiro amarelo', pt: 'Lâmpada amarela da coluna luminosa (aguardando carroceria)' },
  { n: 6, nome: 'Pedir carroceria', pt: 'Pulso: estação livre, a linha traz a próxima carroceria' },
];

// Tocha MIG/MAG montada na flange com sensor anticolisão. Geometria REAL (é o que a calibração de ferramenta precisa encontrar):
// corpo reto de 240 mm no eixo da flange, pescoço a 35° e ponta do arame (stick-out 15 mm) a 150 mm da dobra.
const TOCHA = { nome: 'Tocha MIG', tcp: K.frame(-86.04, 0, 362.87, 0, -35, 0), reto: 240, pesc: 150, ang: 35, stickout: 15 };
const FERRAMENTAS = { 1: TOCHA };

// ---------------------------------------------------------------- carroceria (perfil lateral em u = comprimento, h = altura sobre a soleira)
// Carroceria: sedã de três volumes e quatro portas nas proporções do VW Jetta GLI (geração 7): 4747 x 1799 x 1455 mm, entre-eixos 2681 mm.
// É desenho próprio a partir das cotas públicas (não é o CAD da Volkswagen). u = 0 na traseira da carroceria nua (sem para-choques), h = 0 embaixo da soleira.
const CAR = { xc: 2015, meia: 890, u0: 1500, hSoleira: 520, comp: 4530, esp: 60, teto: 1270, deck: 890, entreEixos: 2681, modelo: 'Sedã 4 portas (proporções do VW Jetta GLI)' };
const XS = CAR.xc - CAR.meia;                        // face externa da lateral do lado do robô (X = 1150), até a linha de cintura
// acima da linha de cintura a lateral inclina para dentro (tumblehome), como em uma carroceria de verdade
const TUMB = { h0: 640, a: 0.10, b: 1.2e-4 };
const recuo = (h) => { const d = h - TUMB.h0; return d <= 0 ? 0 : TUMB.a * d + TUMB.b * d * d; };
const recuoD = (h) => { const d = h - TUMB.h0; return d <= 0 ? 0 : TUMB.a + 2 * TUMB.b * d; };
const xLat = (h) => XS + recuo(Math.max(0, Math.min(CAR.teto, h)));
const nLat = (h) => K.unit([-1, 0, recuoD(h)]);
const Z0 = PISO + CAR.hSoleira;                      // Z da parte de baixo da soleira
const arco = (cx, cy, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * K.D2R; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
const RODA_T = { c: [1050, 60], r: 340 }, RODA_D = { c: [1050 + CAR.entreEixos, 60], r: 340 };
/** arredonda os cantos de um polígono (raio r) com arcos de 4 segmentos */
function arredondar(pol, r) {
  const o = [], n = pol.length;
  for (let i = 0; i < n; i++) {
    const p = pol[i], a = pol[(i + n - 1) % n], b = pol[(i + 1) % n], da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, da / 2.2, db / 2.2);
    if (k < 6) { o.push(p); continue; }
    const A = [p[0] + (a[0] - p[0]) * k / da, p[1] + (a[1] - p[1]) * k / da], B = [p[0] + (b[0] - p[0]) * k / db, p[1] + (b[1] - p[1]) * k / db];
    for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  }
  return o.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
}
// a lateral (body side) vai do painel traseiro até a coluna da dobradiça dianteira; a frente (longarinas, torres, painel frontal) é estrutura à parte
// perfil: painel traseiro, tampa do porta-malas (só a borda da lateral), coluna C inclinada, teto, coluna A, coluna da dobradiça, soleira e caixa de roda traseira
const CONTORNO = arredondar([[70, 230], [12, 340], [0, 560], [10, 800], [40, 872], [110, 892], [700, 905], [760, 930], [1240, 1212], [1330, 1245], [1480, 1264], [1640, 1270], [2540, 1270], [2740, 1258], [2880, 1232], [2950, 1200],
  [3440, 800], [3470, 750], [3380, 670], [3330, 600], [3330, 160], [3280, 0], [1420, 0]], 26)
  .concat(arco(RODA_T.c[0], RODA_T.c[1], RODA_T.r, 10, 170, 24), [[690, 150]]);
const VAOS = {
  portaT: arredondar([[1520, 140], [2250, 140], [2250, 1165], [1730, 1165], [1490, 1060], [1400, 720], [1400, 520], [1520, 330]], 80),
  portaD: arredondar([[2370, 140], [3190, 140], [3250, 300], [3250, 740], [2900, 1150], [2370, 1165]], 80),
};
function noPoligono(pt, pol) { let d = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const a = pol[i], b = pol[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; }
/** há chapa da lateral no ponto (u, h)? */
function chapaLateral(u, h) { if (!noPoligono([u, h], CONTORNO)) return false; for (const k in VAOS) if (noPoligono([u, h], VAOS[k])) return false; return true; }

// ---------------------------------------------------------------- cordões (em coordenadas da estação, carroceria posicionada)
const mundo = (u, h) => [xLat(h), u - CAR.u0, Z0 + h];
function cordaoLin(id, nome, A, B, normal, proc) {
  const L = K.norma(K.sub(B, A)), n = Math.max(1, Math.round(L / 2)), pts = []; for (let i = 0; i <= n; i++) pts.push(K.add(A, K.esc(K.sub(B, A), i / n)));
  return { id, nome, tipo: 'lin', pts, normal: K.unit(normal), len: L, proc, ini: A, fim: B };
}
function cordaoArco(id, nome, c, r, a0, a1, proc) {
  const L = Math.abs(a1 - a0) * K.D2R * r, n = Math.round(L / 2), pts = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * K.D2R; pts.push(mundo(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a))); }
  const am = (a0 + a1) / 2 * K.D2R;
  return { id, nome, tipo: 'arco', pts, normal: [-1, 0, 0], len: L, proc, ini: pts[0], fim: pts[pts.length - 1], meio: mundo(c[0] + r * Math.cos(am), c[1] + r * Math.sin(am)) };
}
const CORDOES = [
  cordaoLin('C1', 'Coluna C (reforço)', mundo(1180, 800), mundo(1280, 900), nLat(850), 'MAG'),
  cordaoArco('C2', 'Caixa de roda traseira', RODA_T.c, 375, 125, 55, 'MAG'),
  cordaoLin('C3', 'Junta teto × lateral', [xLat(CAR.teto) + 40, 150, Z0 + CAR.teto], [xLat(CAR.teto) + 40, 450, Z0 + CAR.teto], [-0.5, 0, 0.866], 'MAG'),
  cordaoLin('C4', 'Soleira, cordão 1', mundo(1700, 70), mundo(1760, 70), [-1, 0, 0], 'MAG'),
  cordaoLin('C5', 'Soleira, cordão 2', mundo(1840, 70), mundo(1900, 70), [-1, 0, 0], 'MAG'),
];
const TOTAL_PTS = CORDOES.reduce((s, c) => s + c.pts.length, 0);

// ---------------------------------------------------------------- estação
const CERCA = { x0: -1700, x1: 2 * CAR.xc + 1700, y0: -2600, y1: 3500, alt: 2200 };   // célula simétrica: o robô R2 (espelho) fica do outro lado da linha
const LINHA = { espera: -6600, saida: 7600, vel: 700, acel: 900, fila: -11700, meiaLarg: 620, topo: PISO + 400 };   // transportador de roletes de skids
const VAO = { x0: CAR.xc - 1150, x1: CAR.xc + 1150 };                                                            // abertura da cerca para a carroceria
const LIMPEZA = { p: [330, 1180, -260], cabine: [330, 1180], tempo: 3.0, raio: 12 };                              // ponta do arame dentro do bocal da fresa
const PINO = [520, -1150, -250];                                                                                  // ponta do pino de referência para calibrar a ferramenta
const GRAMPOS = [[1460, 60], [2150, 60], [2700, 60], [3200, 60]];                                                 // (u, h) na soleira, lado do robô (espelhados no outro lado)
const ZONA_SEG = { x: 950 };                                                                                      // robô recolhido: TCP com X menor que isto
const SOLDA = { hMin: 1.2, hMax: 3.0, desvio: 1.5, angulo: 22, dist: [-1.5, 4], respPorMm: 0.036, respMax: 100, preGas: 0.2, abre: 0.15, posGas: 0.5, falha: 1.2 };

const caixa = (id, cx, cy, cz, hx, hy, hz, extra = {}) => Object.assign({ id, p: [cx, cy, cz], h: [hx, hy, hz], R: K.I3() }, extra);
const FIXOS = [
  caixa('pedestal', -30, 0, (PISO + BASE_Z) / 2, 260, 260, (BASE_Z - PISO) / 2, { nome: 'pedestal do robô' }),
  caixa('transportador', CAR.xc, 0, (PISO + LINHA.topo) / 2, LINHA.meiaLarg + 80, 9000, (LINHA.topo - PISO) / 2, { nome: 'transportador de skids' }),
  caixa('pino', PINO[0], PINO[1], (PISO + PINO[2] - 14) / 2, 22, 22, (PINO[2] - 14 - PISO) / 2, { nome: 'pino de referência' }),
  caixa('limpeza', LIMPEZA.cabine[0], LIMPEZA.cabine[1], (PISO + LIMPEZA.p[2] - 60) / 2, 150, 150, (LIMPEZA.p[2] - 60 - PISO) / 2, { nome: 'estação de limpeza da tocha' }),
];

for (const [u] of GRAMPOS) FIXOS.push(caixa('grampo', XS - 125, u - CAR.u0, (PISO + Z0 + 150) / 2, 75, 60, (Z0 + 150 - PISO) / 2, { nome: 'grampo da estação' }));

const GEO = { piso: PISO, baseZ: BASE_Z, car: CAR, xs: XS, z0: Z0, tumb: TUMB, contorno: CONTORNO, vaos: VAOS, rodas: [RODA_T, RODA_D], cerca: CERCA, linha: LINHA, vao: VAO, limpeza: LIMPEZA, pino: PINO, grampos: GRAMPOS, tocha: { reto: TOCHA.reto, pesc: TOCHA.pesc, ang: TOCHA.ang },
  cordoes: CORDOES.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, normal: c.normal, len: Math.round(c.len), pts: c.pts.map((p) => p.map((v) => Math.round(v * 10) / 10)) })) };

const CENARIOS = { carroceria: { nome: 'Solda MIG/MAG de carroceria', resumo: 'Estação de linha de skids: a carroceria entra, é grampeada, o GP25 solda 5 cordões (coluna C, caixa de roda, teto e soleira), limpa a tocha e libera a saída.', ferramenta: 1 } };

class Celula {
  constructor() { this.trocar('carroceria'); }

  trocar(id) {
    const c = CENARIOS[id]; if (!c) return false;
    this.id = id; this.def = c;
    this.corpos = [{ id: 1, dy: LINHA.espera, v: 0 }, { id: 2, dy: LINHA.fila, v: 0 }]; this.prox = 3; this.transf = '';
    this.gramp = 0; this.limp = { t: 0, ativo: false, ok: false, borda: false }; this.borda2 = false; this.borda6 = false;
    this.arco = { cmd: false, aceso: false, fase: '', t: 0, ac: 0, avp: 100, falha: '', gasAte: 0, a: 0, v: 0 };
    this.gasOk = true; this.arameOk = true; this.gasManual = false; this.arame = 15; this.respingo = 0; this.arameUsado = 0;
    this.solda = new Uint8Array(TOTAL_PTS); this.soltos = []; this.cordaoVer = 0; this.pAnt = null; this.vTcp = 0;
    this.cort = { ent: { inter: false, mut: false, inv: 0 }, sai: { inter: false, mut: false, inv: 0 } }; this.violacao = '';
    this.pulsoPartida = 0; this.colisoes = 0; this.prontas = 0; this.aprovadas = 0; this.retrabalho = 0; this.ultima = null;
    this.eventos = []; this.fTool = null;
    return true;
  }
  get ferramenta() { return this.def.ferramenta; }
  tcpReal() { return TOCHA.tcp; }
  dizer(txt) { this.eventos.push(txt); }
  /** carroceria que está (ou vai ficar) na estação */
  get ativa() { return this.corpos[0]; }
  naEstacao() { return this.ativa.dy === 0 && !this.transf; }

  // ---------------------------------------------------------------- passo da célula
  /** out = vetor OT# (índice 1..), F = frame da flange, ctx = { soldar: bool (arco liberado), parado: bool }. Devolve as entradas IN#. */
  passo(dt, out, F) {
    const fTool = K.fMul(F, TOCHA.tcp); this.fTool = fTool;
    if (this.pAnt) this.vTcp = this.vTcp * 0.8 + 0.2 * K.norma(K.sub(fTool.p, this.pAnt)) / dt; this.pAnt = fTool.p;
    // grampos
    this.gramp = Math.max(0, Math.min(1, this.gramp + (out[1] ? 1 : -1) * dt / 0.8));
    // pedidos do robô para a linha (bordas de subida)
    if (out[6] && !this.borda6) this.pedirCarroceria();
    if (out[2] && !this.borda2) this.liberarSaida();
    this.borda6 = !!out[6]; this.borda2 = !!out[2];
    this.passoLinha(dt); this.passoCortinas(dt); this.passoLimpeza(dt, !!out[3], fTool); this.passoArco(dt, fTool);
    if (this.pulsoPartida > 0) this.pulsoPartida = Math.max(0, this.pulsoPartida - dt);
    return { 1: this.naEstacao(), 2: this.gramp >= 0.999, 3: this.gramp <= 0.001, 4: this.limp.ok, 5: this.pulsoPartida > 0, 7: this.gasOk, 8: this.arameOk, 9: !this.transf };
  }

  // ---------------------------------------------------------------- linha de skids
  roboRecolhido() { return !this.fTool || this.fTool.p[0] < ZONA_SEG.x; }
  pedirCarroceria() {
    if (this.transf) return { ok: false, erro: 'A linha já está em movimento.' };
    if (this.ativa.dy === 0) return { ok: false, erro: 'Já existe uma carroceria na estação: libere a saída antes de pedir outra.' };
    if (!this.roboRecolhido()) return { ok: false, erro: 'Entrada recusada: o robô está na área da linha. Recolha para a posição de trabalho (home) antes.' };
    this.transf = 'entrando'; this.dizer('Linha: carroceria entrando na estação.'); return { ok: true };
  }
  liberarSaida() {
    if (this.transf) return { ok: false, erro: 'A linha já está em movimento.' };
    if (this.ativa.dy !== 0) return { ok: false, erro: 'Não há carroceria na estação.' };
    if (this.gramp > 0.001) return { ok: false, erro: 'Saída recusada: os grampos não estão abertos (IN#(3)).' };
    if (this.arco.aceso) return { ok: false, erro: 'Saída recusada: arco aberto.' };
    if (!this.roboRecolhido()) return { ok: false, erro: 'Saída recusada: o robô está na área da linha. Recolha para a posição de trabalho (home) antes.' };
    this.transf = 'saindo'; this.fecharCarroceria(); return { ok: true };
  }
  passoLinha(dt) {
    const mover = (c, alvo) => {                                               // rampa trapezoidal até o alvo
      const d = alvo - c.dy; if (Math.abs(d) < 0.01 && Math.abs(c.v) < 1) { c.dy = alvo; c.v = 0; return true; }
      const vLim = Math.min(LINHA.vel, Math.sqrt(2 * LINHA.acel * Math.abs(d)) + 5); c.v = Math.min(vLim, c.v + LINHA.acel * dt);
      const p = Math.min(Math.abs(d), c.v * dt); c.dy += Math.sign(d) * p; if (Math.abs(alvo - c.dy) < 0.01) { c.dy = alvo; c.v = 0; return true; } return false;
    };
    const parada = (this.cort.ent.inter && !this.cort.ent.mut) || (this.cort.sai.inter && !this.cort.sai.mut);
    if (parada) { for (const c of this.corpos) c.v = 0; return; }             // alguém no feixe: a linha para até a passagem ficar livre
    const a = this.ativa, f = this.corpos[1];
    if (this.transf === 'entrando') { if (mover(a, 0)) { this.transf = ''; this.dizer('Carroceria na estação: IN#(1) ligou.'); } }
    else if (this.transf === 'saindo') {
      if (mover(a, LINHA.saida)) { this.corpos.shift(); this.corpos.push({ id: this.prox++, dy: LINHA.fila, v: 0 }); this.transf = ''; this.solda.fill(0); this.soltos = []; this.cordaoVer++; this.dizer('Carroceria seguiu para a próxima estação. Estação livre.'); }
    }
    // a fila avança até a posição de espera quando a da frente libera o espaço
    if (f && this.corpos[0] !== f) { if (this.corpos[0].dy - LINHA.espera > CAR.comp + 500 || this.corpos[0].dy > 0) mover(f, LINHA.espera); else f.v = 0; }
    if (this.corpos[0].dy < LINHA.espera) mover(this.corpos[0], LINHA.espera);
  }
  passoCortinas(dt) {
    for (const [k, y, ms] of [['ent', CERCA.y0, [-300, 300]], ['sai', CERCA.y1, [-300, 300]]]) {
      const C = this.cort[k]; if (C.inv > 0) C.inv = Math.max(0, C.inv - dt);
      const cobre = (yy) => this.corpos.some((c) => yy >= c.dy - CAR.u0 && yy <= c.dy - CAR.u0 + CAR.comp);
      const sens = [cobre(y + ms[0]), cobre(y + ms[1])];
      C.ms = sens; C.mut = !!this.transf && (sens[0] || sens[1]);
      const inter = C.inv > 0 || cobre(y);
      if (inter && !C.mut && !C.inter) this.violacao = `Cortina de luz da ${k === 'ent' ? 'entrada' : 'saída'} da linha interrompida (pessoa na passagem): parada de proteção. Libere a passagem e dê o RESET PROTEÇÃO.`;
      C.inter = inter;
    }
  }
  cortinasLivres() { return !(this.cort.ent.inter && !this.cort.ent.mut) && !(this.cort.sai.inter && !this.cort.sai.mut); }
  emMuting() { return this.cort.ent.mut || this.cort.sai.mut; }

  // ---------------------------------------------------------------- estação de limpeza da tocha
  noPontoLimpeza(fTool) { const d = K.sub(fTool.p, LIMPEZA.p), z = [fTool.R[2], fTool.R[5], fTool.R[8]]; return Math.hypot(d[0], d[1]) <= LIMPEZA.raio && Math.abs(d[2]) <= 15 && z[2] < -0.985; }
  passoLimpeza(dt, pulso, fTool) {
    const L = this.limp, noPonto = this.noPontoLimpeza(fTool);
    if (pulso && !L.borda) {
      if (L.ativo) { /* já limpando */ } else if (this.arco.aceso) this.dizer('Limpeza recusada: arco aberto.');
      else if (!noPonto) this.dizer('Limpeza recusada: o bocal não está no ponto de limpeza (ponta do arame no centro da fresa, tocha na vertical).');
      else { L.ativo = true; L.t = 0; L.ok = false; }
    }
    L.borda = pulso;
    if (L.ativo) { if (!noPonto) { L.ativo = false; this.dizer('Limpeza interrompida: a tocha saiu da fresa antes do fim do ciclo.'); } else { L.t += dt; if (L.t >= LIMPEZA.tempo) { L.ativo = false; L.ok = true; this.respingo = 0; this.arame = TOCHA.stickout; this.dizer('Tocha limpa: bocal sem respingo, antirrespingo aplicado, arame cortado no comprimento.'); } } }
    if (L.ok && !noPonto) L.ok = false;
  }

  // ---------------------------------------------------------------- arco elétrico
  /** o que há sob a ponta do arame: { tipo: 'cordao'|'chapa'|'nada', i (índice global), desvio, dist, normal } */
  sobAPonta(fTool) {
    if (!this.naEstacao()) return { tipo: 'nada' };
    const p = fTool.p; let melhor = null, base = 0;
    for (const c of CORDOES) {
      // caixa de busca rápida
      for (let i = 0; i < c.pts.length; i++) { const q = c.pts[i], dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2]; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < 64 && (!melhor || d2 < melhor.d2)) melhor = { d2, c, i, gi: base + i }; }
      base += c.pts.length;
    }
    if (melhor) {
      const c = melhor.c, q = c.pts[melhor.i], d = K.sub(p, q), dist = K.dot(d, c.normal), lat = K.norma(K.sub(d, K.esc(c.normal, dist)));
      // desvio lateral: componente perpendicular ao cordão no plano da chapa
      const tg = K.unit(K.sub(c.pts[Math.min(c.pts.length - 1, melhor.i + 1)], c.pts[Math.max(0, melhor.i - 1)])), latV = K.sub(K.sub(d, K.esc(c.normal, dist)), K.esc(tg, K.dot(d, tg)));
      return { tipo: 'cordao', c, i: melhor.i, gi: melhor.gi, dist, desvio: K.norma(latV), lat, normal: c.normal };
    }
    // chapa da lateral (face externa em X = XS) ou do teto
    const u = p[1] + CAR.u0, h = p[2] - Z0, dx = xLat(h) - p[0];
    if (dx > -3 && dx < 8 && chapaLateral(u, h)) return { tipo: 'chapa', dist: dx, normal: nLat(h) };
    const dz = p[2] - (Z0 + CAR.teto);
    if (dz > -3 && dz < 8 && p[0] > xLat(CAR.teto) + 10 && p[0] < 2 * CAR.xc - xLat(CAR.teto) - 10 && u > 1600 && u < 2550) return { tipo: 'chapa', dist: dz, normal: [0, 0, 1] };
    return { tipo: 'nada' };
  }
  /** comando do núcleo: abrir (ARCON) ou fechar (ARCOF) o arco */
  arcoCmd(on, ac, avp) {
    const A = this.arco;
    if (on) { A.cmd = true; A.ac = ac || A.ac || 110; A.avp = avp || 100; if (!A.aceso && A.fase !== 'pre' && A.fase !== 'abrindo') { A.fase = 'pre'; A.t = 0; A.falha = ''; } }
    else { A.cmd = false; if (A.aceso || A.fase === 'pre' || A.fase === 'abrindo') { A.fase = 'cratera'; A.t = 0; } }
  }
  arcoAjuste(ac, avp) { if (ac) this.arco.ac = ac; if (avp) this.arco.avp = avp; }
  arcoCortar(motivo) { const A = this.arco; if (A.aceso || A.fase) { A.aceso = false; A.cmd = false; A.fase = 'pos'; A.t = 0; A.falha = motivo || A.falha; } }
  gasAberto() { const A = this.arco; return this.gasManual || A.fase === 'pre' || A.fase === 'abrindo' || A.aceso || A.fase === 'cratera' || A.fase === 'pos'; }
  passoArco(dt, fTool) {
    const A = this.arco;
    if (A.fase === 'pre') { A.t += dt; if (A.t >= SOLDA.preGas) { A.fase = 'abrindo'; A.t = 0; } }
    else if (A.fase === 'abrindo') {
      A.t += dt; const s = this.sobAPonta(fTool);
      const motivo = !this.gasOk ? 'sem gás de proteção (IN#(7) desligada)' : !this.arameOk ? 'sem arame (IN#(8) desligada)' : Math.abs(this.arame - TOCHA.stickout) > 6 ? 'comprimento de arame errado (use FEED/RETRACT ou limpe a tocha)' : s.tipo === 'nada' ? 'a ponta do arame não está encostada na chapa' : (s.dist < SOLDA.dist[0] - 2 || s.dist > SOLDA.dist[1] + 3) ? 'a ponta do arame está longe da chapa' : '';
      if (!motivo && A.t >= SOLDA.abre) { A.aceso = true; A.fase = ''; A.t = 0; }
      else if (motivo && A.t >= SOLDA.falha) { A.fase = 'pos'; A.t = 0; A.cmd = false; A.falha = `Arco não abriu: ${motivo}.`; }
    } else if (A.fase === 'cratera') { A.t += dt; if (A.t >= 0.2) { A.aceso = false; A.fase = 'pos'; A.t = 0; } }
    else if (A.fase === 'pos') { A.t += dt; if (A.t >= SOLDA.posGas) { A.fase = ''; A.t = 0; } }
    if (!A.aceso) { A.a = 0; A.v = 0; return; }
    // arco aceso: corrente e tensão medidas, consumo de arame, respingo e depósito
    A.a = A.ac; A.v = Math.round((14 + 0.05 * A.ac) * A.avp) / 100;
    const s = this.sobAPonta(fTool), vCm = this.vTcp * 6;                        // mm/s -> cm/min
    if (!this.gasOk || !this.arameOk) { this.arcoCortar(!this.arameOk ? 'Arco apagou: acabou o arame.' : ''); if (!this.arameOk) return; }
    if (s.tipo === 'nada' || s.dist > SOLDA.dist[1] + 4) { this.arcoCortar('Arco apagou: a ponta do arame saiu da chapa com o arco aberto.'); return; }
    const mmPasso = this.vTcp * dt; this.arameUsado += mmPasso * 4; this.respingo = Math.min(130, this.respingo + mmPasso * SOLDA.respPorMm);
    const z = [fTool.R[2], fTool.R[5], fTool.R[8]], ang = Math.acos(Math.max(-1, Math.min(1, -K.dot(z, s.normal)))) * K.R2D;
    // parado com o arco aberto: tolera a abertura e a cratera (0,8 s); depois disso o calor fura a chapa
    A.tParado = this.vTcp < 1.5 ? (A.tParado || 0) + dt : 0;
    const hi = this.vTcp < 1.5 ? (A.tParado > 0.8 ? 99 : 2) : A.ac / vCm;
    // 1 bom, 2 fora da junta, 3 falta de fusão (rápido/frio), 4 furo (lento/quente), 5 ângulo, 6 porosidade (gás/bocal sujo), 7 sem grampo
    let q = 1;
    if (!this.gasOk || this.respingo >= SOLDA.respMax) q = 6; else if (this.gramp < 0.999) q = 7; else if (s.tipo === 'cordao' && s.desvio > SOLDA.desvio) q = 2; else if (ang > SOLDA.angulo) q = 5; else if (hi < SOLDA.hMin) q = 3; else if (hi > SOLDA.hMax) q = 4;
    if (s.tipo === 'cordao') {
      // marca os pontos vizinhos percorridos (o passo de 2 ms anda menos que a amostra de 2 mm)
      if (!this.solda[s.gi]) { this.solda[s.gi] = q; this.cordaoVer++; }
      else if (q === 4 && this.solda[s.gi] === 1 && A.tParado > 0.8) { this.solda[s.gi] = 4; this.cordaoVer++; }      // parado com o arco aberto: fura a chapa
    } else {
      const u = this.soltos[this.soltos.length - 1];
      if ((!u || K.norma(K.sub(u.p, fTool.p)) > 2) && this.soltos.length < 800) { this.soltos.push({ p: fTool.p.map((v) => Math.round(v * 10) / 10), n: s.normal }); this.cordaoVer++; }
    }
  }

  // ---------------------------------------------------------------- fechamento de uma carroceria e avaliação
  cordoesAv() {
    let base = 0; const lista = [];
    for (const c of CORDOES) {
      const n = c.pts.length, cont = [0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) cont[this.solda[base + i]]++;
      const feito = n - cont[0], bom = cont[1];
      lista.push({ id: c.id, nome: c.nome, len: Math.round(c.len), feito: feito / n, bom: bom / n, ok: bom / n >= 0.9, defeitos: { fora: cont[2], frio: cont[3], furo: cont[4], angulo: cont[5], poros: cont[6], solto: cont[7] } });
      base += n;
    }
    return lista;
  }
  fecharCarroceria() {
    const l = this.cordoesAv(), ok = l.every((c) => c.ok) && this.soltos.length < 5; this.prontas++; if (ok) this.aprovadas++; else this.retrabalho++;
    this.ultima = { id: this.ativa.id, ok, cordoes: l.map((c) => ({ id: c.id, ok: c.ok, bom: Math.round(c.bom * 100) })), soltos: this.soltos.length };
    this.dizer(ok ? `Carroceria ${this.ativa.id} APROVADA: 5 cordões conformes.` : `Carroceria ${this.ativa.id} para RETRABALHO: ${l.filter((c) => !c.ok).map((c) => c.id).join(', ') || 'solda fora da junta'}.`);
  }
  avaliar() {
    const l = this.cordoesAv();
    return { cenario: this.id, cordoes: l, nOk: l.filter((c) => c.ok).length, total: l.length, soltos: this.soltos.length, prontas: this.prontas, aprovadas: this.aprovadas, retrabalho: this.retrabalho, ultima: this.ultima,
      respingo: Math.round(this.respingo), arameM: Math.round(this.arameUsado / 100) / 10, quedas: 0 };
  }
  /** pontos soldados, para a cena desenhar o cordão: [x, y, z, qualidade] na posição de estação */
  cordaoPts() {
    const o = []; let base = 0;
    for (const c of CORDOES) { for (let i = 0; i < c.pts.length; i++) { const q = this.solda[base + i]; if (q) o.push([c.pts[i][0], c.pts[i][1], c.pts[i][2], q, CORDOES.indexOf(c)]); } base += c.pts.length; }
    return { ver: this.cordaoVer, pts: o.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 10) / 10, p[3], p[4]]), soltos: this.soltos };
  }

  // ---------------------------------------------------------------- colisões
  obstAtivos() { return FIXOS; }
  /** ponto (esfera) contra a carroceria na estação ou em movimento */
  bateNoCarro(p, r, tol) {
    for (const c of this.corpos) {
      const u = p[1] + CAR.u0 - c.dy, h = p[2] - Z0, xi = p[0] - xLat(h), larg = 2 * (CAR.xc - xLat(h));   // xi > 0 = para dentro da lateral
      if (u < -30 - r || u > CAR.comp + 30 + r || h < -200 || h > CAR.teto + r) continue;
      if (h < 0) { if (p[0] + r > CAR.xc - 520 && h + r > -160) return 'o skid'; continue; }
      if (xi + r <= tol) continue;                                                       // ainda do lado de fora da face
      if (xi - r < CAR.esp) {                                                           // na espessura da lateral: bate se houver chapa
        // a ponta do arame pode encostar na face de cima da lateral (junta do teto): só bate se entrar mais que a tolerância
        if ((r > 0 ? chapaLateral(u, h) : chapaLateral(u, h + tol) && chapaLateral(u, h)) || (r > 0 && (chapaLateral(u + r, h) || chapaLateral(u - r, h) || chapaLateral(u, h + r) || chapaLateral(u, h - r)))) return 'a lateral da carroceria';
      }
      if (xi > 0 && xi < larg) {
        if (h - r < 80 && u > 60 && u < 4450) return 'o assoalho da carroceria';
        if (u > 700 && u < 1015 && h + r > CAR.deck - 30 && h - r < CAR.deck && xi > 60) return 'a prateleira traseira da carroceria';
        if (u + r > 3405 && u - r < 3440 && h < 800 && h > 300) return 'o painel corta-fogo da carroceria';
        if (h + r > CAR.teto - 45 && h - r < CAR.teto - tol && u > 1260 && u < 2900 && xi > 20) return 'o teto da carroceria';
        if (xi + r > larg - CAR.esp && chapaLateral(u, h)) return 'a lateral oposta da carroceria';
      }
    }
    return null;
  }
  /** pontos do robô e da tocha (esferas) contra obstáculos e carroceria. Devolve texto ou null. */
  colisao(fk, F) {
    const fTool = K.fMul(F, TOCHA.tcp), zf = [F.R[2], F.R[5], F.R[8]], zt = [fTool.R[2], fTool.R[5], fTool.R[8]];
    const dobra = K.add(F.p, K.esc(zf, TOCHA.reto));
    const pts = [{ p: fk.cotovelo, r: 150, n: 'cotovelo (eixo U)' }, { p: K.add(fk.cotovelo, K.esc(K.sub(fk.punho, fk.cotovelo), 0.5)), r: 110, n: 'antebraço' }, { p: fk.punho, r: 85, n: 'punho' },
      { p: K.add(F.p, K.esc(zf, 45)), r: 42, n: 'sensor anticolisão da tocha' }, { p: K.add(F.p, K.esc(zf, 140)), r: 28, n: 'corpo da tocha' }, { p: K.add(F.p, K.esc(zf, 215)), r: 24, n: 'corpo da tocha' },
      { p: K.add(dobra, K.esc(zt, 55)), r: 16, n: 'pescoço da tocha' }, { p: K.add(fTool.p, K.esc(zt, -30)), r: 11, n: 'bocal da tocha' }, { p: fTool.p, r: 0, n: 'ponta do arame', tol: 3, ponta: true }];
    for (const s of pts) {
      if (s.p[2] - s.r < PISO) return `${s.n} bateu no piso`;
      for (const o of FIXOS) {
        if (s.ponta && o.id === 'limpeza') continue;                                    // a ponta entra na fresa
        if (dentroOBB(s.p, o, s.r - (s.tol || 2))) return `${s.n} bateu em: ${o.nome || o.id}`;
      }
      const c = this.bateNoCarro(s.p, s.r, s.tol || 2); if (c) return `${s.n} bateu em: ${c}`;
    }
    return null;
  }

  // ---------------------------------------------------------------- ações do instrutor / operador
  comando(c) {
    if (c.acao === 'partida') { this.pulsoPartida = 0.5; return { ok: true }; }
    if (c.acao === 'repor') { this.trocar(this.id); return { ok: true }; }
    if (c.acao === 'pedir') return this.pedirCarroceria();
    if (c.acao === 'liberar') return this.liberarSaida();
    if (c.acao === 'invadirEnt' || c.acao === 'invadirSai') { const C = this.cort[c.acao === 'invadirEnt' ? 'ent' : 'sai']; C.inv = 1.5; if (C.mut) this.dizer('Cortina em muting (carroceria atravessando o feixe): neste instante a interrupção não é detectada. É a limitação real do muting.'); return { ok: true }; }
    if (c.acao === 'gas') { this.gasOk = !!c.on; this.dizer(this.gasOk ? 'Gás de proteção restabelecido.' : 'Instrutor: falta de gás de proteção simulada (pressostato IN#(7) desligou).'); return { ok: true }; }
    if (c.acao === 'arame') { this.arameOk = !!c.on; this.dizer(this.arameOk ? 'Barrica de arame trocada.' : 'Instrutor: fim de arame simulado (IN#(8) desligou).'); return { ok: true }; }
    if (c.acao === 'limparSolda') { this.solda.fill(0); this.soltos = []; this.cordaoVer++; return { ok: true }; }
    return { ok: false, erro: 'ação desconhecida' };
  }
  /** avanço manual do arame pelas teclas FEED / RETRACT do pendant */
  arameJog(dir, dt, rapido) { this.arame = Math.max(0, Math.min(45, this.arame + dir * (rapido ? 60 : 15) * dt)); }

  retrato() {
    const A = this.arco;
    return { id: this.id, corpos: this.corpos.map((c) => ({ id: c.id, dy: Math.round(c.dy) })), transf: this.transf, gramp: Math.round(this.gramp * 100) / 100,
      arco: A.aceso ? 1 : 0, fase: A.fase, a: A.a, v: A.v, gas: this.gasAberto() ? 1 : 0, gasOk: this.gasOk, arameOk: this.arameOk, arame: Math.round(this.arame * 10) / 10, resp: Math.round(this.respingo),
      limp: this.limp.ativo ? Math.round(this.limp.t * 10) / 10 : (this.limp.ok ? -1 : 0), cordaoVer: this.cordaoVer,
      cort: { e: { m: this.cort.ent.mut, i: this.cort.ent.inter && !this.cort.ent.mut, ms: (this.cort.ent.ms || []).map((v) => (v ? 1 : 0)) }, s: { m: this.cort.sai.mut, i: this.cort.sai.inter && !this.cort.sai.mut, ms: (this.cort.sai.ms || []).map((v) => (v ? 1 : 0)) } } };
  }
}

function dentroOBB(pt, o, raio) {
  const d = K.mv(K.tr(o.R || K.I3()), K.sub(pt, o.p));
  return Math.abs(d[0]) < o.h[0] + raio && Math.abs(d[1]) < o.h[1] + raio && Math.abs(d[2]) < o.h[2] + raio;
}

module.exports = { Celula, CENARIOS, ENTRADAS, SAIDAS, FERRAMENTAS, TOCHA, GEO, PINO, xLat, nLat, CAR, CORDOES, CERCA, LINHA, LIMPEZA, SOLDA, ZONA_SEG, XS, Z0, PISO, BASE_Z, chapaLateral };
