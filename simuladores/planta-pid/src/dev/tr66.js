// ============================================================================
//  tr66.js — Modelo do termômetro Omnigrad S TR66 (Endress+Hauser, TI284T)
// ----------------------------------------------------------------------------
//  Cadeia simulada, na mesma ordem do equipamento real:
//
//   fluido ──> poço termométrico (barra usinada) ──> inserto Ø6 com Pt100
//          ──> transmissor de cabeçote iTEMP TMT182 (arquivo tmt182.js) ──> 4...20 mA
//
//  Tudo o que tem número aqui saiu do datasheet; quando o valor foi lido de
//  um gráfico (e por isso é aproximado) o comentário avisa.
// ============================================================================

const pt100 = require('./pt100');
const { TMT182 } = require('./tmt182');

// [Planta piloto de controle PID] cópia do simulador "Sensor de temperatura PT100 TR66" do HUB; a única mudança é o sorteio fixo (a planta é determinística).
let semente_ = 20261226; const sorteio = () => { semente_ = (semente_ * 16807) % 2147483647; return semente_ / 2147483647; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ----------------------------------------------------------------------------
//  CATÁLOGO — opções do código de pedido (págs. 16 e 17)
// ----------------------------------------------------------------------------

// "Neck Length N; Material; Fitting" + tabela "Extension neck length" (pág. 14)
const PESCOCOS = {
  B: { N: 69, tipo: 'N', desc: '69 mm; 316; N ½" NPT M' },
  C: { N: 109, tipo: 'N', desc: '109 mm; 316; N ½" NPT M' },
  E: { N: 148, tipo: 'NUN', desc: '148 mm; 316; NUN ½" NPT M' },
};

// "Extension T; D1; Df; Q1; Q2" (mm) + tempo de resposta (pág. 5).
// A tabela de resposta é dada pela ponta Q2: 14 mm -> t50 34 s / t90 105 s,
// 18 mm -> t50 37 s / t90 115 s (água a 0,4 m/s, degrau de 10 K).
// tau1 e tau2 são duas constantes de tempo em série ajustadas para reproduzir
// exatamente esses t50 e t90 (ver tools/teste.js).
const POCOS = {
  1: { T: 70, D1: 30, Df: 7, Q1: 20, Q2: 14, tau1: 44.1, tau2: 3.3, t50: 34, t90: 105 },
  2: { T: 75, D1: 35, Df: 7, Q1: 24, Q2: 14, tau1: 44.1, tau2: 3.3, t50: 34, t90: 105 },
  6: { T: 100, D1: 35, Df: 8, Q1: 25, Q2: 18, tau1: 48.45, tau2: 3.3, t50: 37, t90: 115 },
};

// Flanges ASME B16.5 RF SO — tabela "Process connection" (pág. 11), em mm.
//   d = diâmetro do ressalto (raised face), D = diâmetro externo,
//   L = diâmetro dos furos, b = espessura, f = altura do ressalto.
// K (círculo de furação) não está no datasheet: é o valor da ASME B16.5.
const CONEXOES = {
  CH: { desc: 'Flange 1½" ANSI 150 RF SO; 316', d: 73, D: 127, L: 15.7, furos: 4, f: 1.6, b: 17.5, K: 98.4, classe: 150 },
  CK: { desc: 'Flange 1½" ANSI 300 RF SO; 316', d: 73, D: 155.4, L: 22.4, furos: 4, f: 1.6, b: 20.6, K: 114.3, classe: 300 },
  CV: { desc: 'Flange 2" ANSI 300 RF SO; 316', d: 92.1, D: 165.1, L: 19.1, furos: 8, f: 1.6, b: 22.4, K: 127, classe: 300 },
};

const MATERIAIS = {
  B: { desc: '316Ti (1.4571)', tmax: 700 },
  C: { desc: '316 (1.4401)', tmax: 650 },
  D: { desc: '316L (1.4404)', tmax: 650 },
};

// ----------------------------------------------------------------------------
//  Aquecimento do cabeçote em função do pescoço (gráfico da pág. 14)
//  "Temperatura no cabeçote = ambiente + ΔT". Valores LIDOS DO GRÁFICO.
// ----------------------------------------------------------------------------
const AQ_N = [75, 100, 125, 150, 175, 200, 225, 250];          // mm
const AQ_CURVAS = [
  { t: 220, dT: [50, 40, 35, 31, 28, 25, 22, 20] },
  { t: 400, dT: [92, 76, 66, 58, 52, 47, 42, 38] },
  { t: 570, dT: [130, 107, 92, 82, 72, 63, 56, 50] },
];

function interp(xs, ys, x) {
  if (x <= xs[0]) {                       // extrapola para a esquerda (N = 69 mm)
    const m = (ys[1] - ys[0]) / (xs[1] - xs[0]);
    return ys[0] + m * (x - xs[0]);
  }
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const k = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return ys[i - 1] + k * (ys[i] - ys[i - 1]);
    }
  }
  return ys[ys.length - 1];
}

/** ΔT (K) do cabeçote acima do ambiente, para pescoço N (mm) e processo tProc (°C) */
function aquecimentoCabecote(N, tProc) {
  const c = AQ_CURVAS.map((k) => interp(AQ_N, k.dT, N));       // ΔT em 220, 400 e 570 °C
  if (tProc <= 20) return 0;
  if (tProc <= 220) return (c[0] * (tProc - 20)) / 200;       // abaixo da 1ª curva: proporcional
  if (tProc <= 400) return c[0] + ((c[1] - c[0]) * (tProc - 220)) / 180;
  return c[1] + ((c[2] - c[1]) * (tProc - 400)) / 170;         // inclui extrapolação > 570
}

// ----------------------------------------------------------------------------
//  Velocidade máxima permitida x comprimento de imersão (gráfico A da pág. 4:
//  água a 50 °C, 4 MPa). Linha cheia = ponta 18 mm; tracejada = ponta 14 mm.
//  Valores LIDOS DO GRÁFICO.
// ----------------------------------------------------------------------------
const VEL_U = [75, 100, 150, 200, 250, 300, 350, 400, 450, 500];
const VEL_18 = [60, 45, 28, 21, 17, 12, 9, 7, 5.5, 4.5];
const VEL_14 = [50, 38, 24, 18, 12, 8, 6, 5, 4, 3];

function velocidadeMaxima(U, Q2) {
  return Math.max(1, interp(VEL_U, Q2 >= 18 ? VEL_18 : VEL_14, clamp(U, 75, 500)));
}

// ----------------------------------------------------------------------------
//  Comprimento mínimo do inserto (pág. 6, coluna "com transmissor")
// ----------------------------------------------------------------------------
function ilMinimo(tProc) {
  if (tProc < -40) return 200;
  if (tProc < 0) return 160;
  if (tProc <= 250) return 150;
  if (tProc <= 550) return 300;
  return 400;
}

// ----------------------------------------------------------------------------
//  Configuração padrão: TR66-EBAEC6XCKHA0, U = 160 mm
// ----------------------------------------------------------------------------
const CONFIG_PADRAO = {
  tag: 'TT-101',
  pescoco: 'E',        // NUN 148 mm
  material: 'C',       // 316
  poco: '6',           // T 100; D1 35; Df 8; Q1 25; Q2 18
  U: 160,              // comprimento de imersão (mm)
  conexao: 'CK',       // flange 1½" ANSI 300
  sensor: 'A',         // 1x Pt100 WW, 3 fios, classe A
  // instalação na tubulação (pág. 13: h ~ d ; U > D/2 + h)
  tuboD: 150,          // diâmetro interno da tubulação (mm)
  bocalH: 60,          // altura do bocal h (mm), da parede interna até a face do flange
};

const FALHAS_PADRAO = {
  ruptura: false,      // elemento Pt100 aberto
  curto: false,        // curto-circuito no sensor
  borne: false,        // resistência de contato em um dos fios (só afeta 3 fios)
  borneOhm: 2.0,       // Ω adicionados
  deriva: false,       // envelhecimento do sensor
  derivaC: 3.0,        // °C de desvio
  inserto: false,      // inserto sem contato com o fundo do poço (mola frouxa)
  loop: false,         // laço 4-20 mA aberto / sem alimentação 24 V
};

class TR66 {
  constructor(cfg = {}, tInicial = 25, transmissor = {}, laco = {}) {
    this.cfg = { ...CONFIG_PADRAO, ...cfg };
    this.falhas = { ...FALHAS_PADRAO };
    this.tx = new TMT182(transmissor);                 // transmissor de cabeçote
    // Laço de corrente: fonte/barreira RN221N (24 V) e a carga total do laço.
    // A RN221N já traz os 250 Ω que a comunicação HART exige.
    this.laco = { ub: 24, r: 250, ...laco };
    // Cada instrumento real tem o seu desvio (dentro da classe). Sorteado uma vez,
    // como se fosse o número de série deste TR66. Fica entre -60 % e +60 % da tolerância.
    this.kClasse = sorteio() * 1.2 - 0.6;
    this.reiniciar(tInicial);
  }

  // t = temperatura do fluido no ponto de medição; tAmb = ambiente em volta do cabeçote
  reiniciar(t, tAmb = t) {
    this.x1 = t;            // temperatura da parede do poço
    this.x2 = t;            // temperatura do elemento Pt100
    this.tCabecote = t;     // temperatura dentro do cabeçote
    this.ruido = 0;
    this.tx.energizar();
    this.s = {};
    this.passo(0, { tFluido: t, vel: 0, tAmb });
  }

  // Dimensões derivadas — as mesmas letras do desenho de dimensões (pág. 10)
  geometria() {
    const c = this.cfg;
    const pc = PESCOCOS[c.pescoco];
    const po = POCOS[c.poco];
    const N = pc.N, T = po.T, U = c.U;
    return {
      N, T, U,
      A: U + T,                      // comprimento do poço
      IL: U + T + N + 41,            // comprimento do inserto: IL = U + T + N + 41 mm
      D1: po.D1, Df: po.Df, Q1: po.Q1, Q2: po.Q2,
      tipoPescoco: pc.tipo,
      flange: CONEXOES[c.conexao],
      tuboD: c.tuboD, bocalH: c.bocalH,
    };
  }

  /** Código de pedido conforme a "Product structure" (págs. 16-17) */
  codigoPedido() {
    const c = this.cfg;
    //      aprov. cabeçote entrada pescoço material extensão  U  conexão  transm. RTD  opção
    return `TR66-E` + `B` + `A` + c.pescoco + c.material + c.poco + `X` + c.conexao + `H` + c.sensor + `0`;
  }

  // --------------------------------------------------------------------------
  //  Um passo de simulação. dt em segundos.
  //  amb = { tFluido: °C no ponto de medição, vel: m/s, tAmb: °C }
  // --------------------------------------------------------------------------
  passo(dt, amb) {
    const c = this.cfg, f = this.falhas;
    const g = this.geometria();
    const po = POCOS[c.poco];
    const sen = pt100.SENSORES[c.sensor];
    const { tFluido, vel, tAmb } = amb;

    // ---- 1) Erro de condução pela haste -----------------------------------
    // Pág. 13: "se a imersão for pequena, há erro por condução de calor pela
    // conexão ao processo e pela parede". O poço só "enxerga" o fluido na parte
    // que passa do bocal: imersoNoFluxo = U - h.
    const imersoNoFluxo = g.U - g.bocalH;
    const Lc = g.Q2 >= 18 ? 14 : 12;                       // mm (modelo: aleta)
    let fatorCond = 0.6 * Math.exp(-Math.max(0, imersoNoFluxo) / Lc);
    if (f.inserto) fatorCond += 0.015;                      // folga de ar no fundo do poço
    const alvo = tFluido - fatorCond * (tFluido - tAmb);

    // ---- 2) Dinâmica térmica do poço + inserto ----------------------------
    // tau1/tau2 valem para água a 0,4 m/s. Com velocidade maior a troca de
    // calor melhora (resposta mais rápida) e, com fluido parado, piora.
    const kv = clamp(Math.pow(0.4 / Math.max(vel, 0.02), 0.4), 0.7, 5);
    const tau1 = po.tau1 * kv;
    const tau2 = po.tau2 + (f.inserto ? 25 : 0);
    if (dt > 0) {
      this.x1 += (alvo - this.x1) * (1 - Math.exp(-dt / tau1));
      this.x2 += (this.x1 - this.x2) * (1 - Math.exp(-dt / tau2));
    }

    // ---- 3) Elemento Pt100 -------------------------------------------------
    const tol = pt100.toleranciaSensor(c.sensor, this.x2);
    const tElem = this.x2 + this.kClasse * tol + (f.deriva ? f.derivaC : 0);
    let rSensor = pt100.resistencia(clamp(tElem, -200, 850));
    if (f.ruptura) rSensor = Infinity;
    if (f.curto) rSensor = 0.4;

    this.ruido = 0.8 * this.ruido + 0.2 * (sorteio() - 0.5) * 0.008;   // ruído de medição (Ω)
    if (isFinite(rSensor)) rSensor += this.ruido;

    // ---- 4) Temperatura do cabeçote (gráfico da pág. 14) -------------------
    const alvoCab = tAmb + aquecimentoCabecote(g.N, tFluido);
    if (dt > 0) this.tCabecote += (alvoCab - this.tCabecote) * (1 - Math.exp(-dt / 180));
    else this.tCabecote = alvoCab;

    // ---- 5) Transmissor de cabeçote TMT182 ---------------------------------
    // Fios internos do inserto (cabo de isolação mineral): quanto mais longo o
    // inserto, mais resistência. Só importa na ligação a 2 fios.
    const rFio = 0.05 + 0.25 * (g.IL / 1000);
    const x = this.tx.passo(dt, {
      rSensor, fios: sen.fios, rFio,
      rContato: f.borne ? f.borneOhm : 0,              // resistência de contato em um borne
      tCabecote: this.tCabecote,
      laco: { ub: this.laco.ub, r: this.laco.r, aberto: f.loop },
    });
    const mA = x.mA, tMedida = x.pvC, falhaSensor = x.falha;

    // ---- 6) Diagnósticos ---------------------------------------------------
    const av = [];
    for (const m of x.status) av.push({ n: /Ruptura|Curto|aberto|insuficiente|excessiva/.test(m) ? 'falha' : 'aviso', t: m });
    if (this.tCabecote > 85) av.push({ n: 'aviso', t: `Cabeçote a ${this.tCabecote.toFixed(0)} °C: acima do limite do transmissor (85 °C). Use pescoço mais longo.` });
    if (tFluido > sen.faixa[1] || tFluido < sen.faixa[0]) av.push({ n: 'aviso', t: `Processo fora da faixa do sensor ${sen.tipo} (${sen.faixa[0]}…${sen.faixa[1]} °C)` });
    if (g.U <= g.tuboD / 2 + g.bocalH) av.push({ n: 'aviso', t: `Imersão curta: regra U > D/2 + h pede U > ${(g.tuboD / 2 + g.bocalH).toFixed(0)} mm` });
    if (g.IL < ilMinimo(tFluido)) av.push({ n: 'aviso', t: `IL = ${g.IL} mm é menor que o mínimo de ${ilMinimo(tFluido)} mm para esta temperatura` });
    const vMax = velocidadeMaxima(g.U, g.Q2);
    if (vel > vMax) av.push({ n: 'falha', t: `Velocidade ${vel.toFixed(1)} m/s acima do permitido para U = ${g.U} mm (${vMax.toFixed(0)} m/s)` });
    if (f.borne && this.tx.p.conexao === 4 && sen.fios === 4) av.push({ n: 'info', t: 'Resistência de contato presente, mas a medição a 4 fios não é afetada' });
    if (sen.fios === 4 && this.tx.p.conexao === 3) av.push({ n: 'info', t: 'O inserto tem 4 fios, mas o transmissor está configurado para 3 fios' });
    if (this.tx.p.conexao === 2) av.push({ n: 'info', t: `Ligação a 2 fios: os fios somam ${(2 * rFio).toFixed(2)} Ω à leitura. Ajuste a compensação.` });

    this.s = {
      tFluido, tAlvo: alvo, tPoco: this.x1, tElemento: this.x2,
      erroConducao: alvo - tFluido,
      rSensor: isFinite(rSensor) ? rSensor : null,
      rMedida: x.rMedida,
      tMedida, mA,
      pv: x.pv, pvUnidade: x.unidade,
      pct: ((mA - 4) / 16) * 100,
      falhaSensor, falhaSinal: x.falhaSinal, rFio,
      tCabecote: this.tCabecote,
      tolerancia: tol, tau1, tau2, t50: po.t50, t90: po.t90,
      vMax, ilMin: ilMinimo(tFluido),
      avisos: av,
    };
    return this.s;
  }
}

const reiniciarSorteio = () => { semente_ = 20261226; };
module.exports = { reiniciarSorteio,
  TR66, PESCOCOS, POCOS, CONEXOES, MATERIAIS, CONFIG_PADRAO, FALHAS_PADRAO,
  aquecimentoCabecote, velocidadeMaxima, ilMinimo,
};
