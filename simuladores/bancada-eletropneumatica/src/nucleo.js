'use strict';
/**
 * Núcleo da bancada de eletropneumática: junta a rede pneumática, o circuito elétrico, o S7-1200 virtual e o processo
 * (alimentar, carimbar e expulsar peças). Determinístico, passo fixo de 2 ms, sem relógio e sem sorteio: o mesmo
 * núcleo roda na página (um arquivo .html só) e nos testes automáticos do Node.
 */
const { CORES_CABO, nomePonto, MONTAVEIS, POS, QUADRO, DE_FABRICA, dono, CATALOGO, TIPOS, TIPO_FABRICA, SEMPRE, novoId, gerar, montarKit } = require('./kit');
const NOME_ITEM = { EST: 'Estação de processo', CLP: 'CLP', BOT: 'Módulo de botoeiras', REL: 'Módulo de relés', SIN: 'Módulo de sinalização' };
const MAX_EXTRAS = 150;
const { Pneumatica } = require('./pneumatica');
const { resolver, resistencia, mapaClp, preparar } = require('./eletrica');
const { Clp } = require('./clp');
const { GABARITOS, EXEMPLOS } = require('./gabaritos');

const T_LIGA_RELE = 0.010, T_SOLTA_RELE = 0.006, MAG_CHEIO = 8;
const par = (a, b) => (a < b ? [a, b] : [b, a]);
const mesmo = (f, a, b) => (f[0] === a && f[1] === b) || (f[0] === b && f[1] === a);

// ------------------------------------------------------------------ missões (exercícios conferidos pelo simulador)
const MISSOES = [
  { id: 'ar', titulo: 'Preparar o ar comprimido', texto: 'Ligue o compressor, abra a válvula de fechamento do Lubrefil e ajuste o regulador para 6 bar.', dica: 'Aba Ar comprimido, ou clique no compressor e no Lubrefil no 3D. A rede só pressuriza com a válvula de fechamento aberta.' },
  { id: 'direto', titulo: 'Comando direto pneumático', texto: 'Com tubos: distribuidor → 1S1 (via 1) e 1S1 (via 2) → 3A. Aperte o botão 1S1: o cilindro de simples ação avança; solte: a mola recua.', dica: 'Primeiro ponha uma válvula de botão na bancada (aba Biblioteca; a primeira é a 1S1). No diagrama pneumático, clique numa via e depois na outra. Gabarito 1 mostra a resposta.' },
  { id: 'eletro', titulo: 'Comando eletropneumático direto', texto: 'Faça o botão elétrico S1 energizar o solenoide 3M1 (válvula 3V1) e avançar o cilindro 3A, sem CLP.', dica: 'Ponha uma válvula 3/2 de solenoide na bancada (aba Biblioteca; a primeira é a 3V1). +24 V → S1 (13-14) → 3M1 → 0 V. Não esqueça de ligar a fonte G1.' },
  { id: 'selo', titulo: 'Selo com relé', texto: 'Um toque em S1 avança o cilindro 1A e ele fica avançado depois de soltar o botão. Um toque em S2 recua. Use o relé K1.', dica: 'Ponha uma válvula 5/2 de simples solenoide na bancada (a primeira é a 1V1). O contato 13-14 de K1 em paralelo com S1 mantém a bobina. S2 (contato NF 21-22) em série desliga.' },
  { id: 'velocidade', titulo: 'Regular a velocidade', texto: 'Com as reguladoras de fluxo, faça o cilindro 1A avançar devagar (mais de 1,5 s) e recuar rápido (menos de 0,6 s).', dica: 'Ponha duas reguladoras de fluxo na bancada (as duas primeiras são 1V2 e 1V3), entre a válvula e o cilindro. 1V3 (linha da via 2, câmara dianteira) estrangula o ar que SAI no avanço. Feche 1V3 para uns 10 % e deixe 1V2 em 100 %.' },
  { id: 'memoria', titulo: 'Válvula de memória (biestável)', texto: 'Um pulso em 2M1 avança o cilindro 2A e ele fica lá sem nenhum solenoide ligado. Um pulso em 2M2 recua.', dica: 'Ponha uma válvula 5/2 de duplo solenoide na bancada (a primeira é a 2V1). S1 → 2M1 e S2 → 2M2, cada um com seu retorno no 0 V. A válvula 2V1 guarda a última posição.' },
  { id: 'clp', titulo: 'Primeiro programa no CLP', texto: 'Alimente o S7-1200, ligue S1 em %I0.0, S2 (NF) em %I0.1 e 1M1 em %Q0.0. Faça o selo no Ladder: S1 avança 1A e S2 recua.', dica: 'L+ e 3L+ no +24 V; M, 1M e 3M no 0 V. Carregue o programa pronto "Selo" e ponha a CPU em RUN.' },
  { id: 'ciclo', titulo: 'Ciclo único com sensores', texto: 'Um toque em S1: o cilindro 1A avança até o sensor 1B2 e volta sozinho até o 1B1, comandado pelo CLP.', dica: 'Sensor: marrom no +24 V, azul no 0 V e preto na entrada. 1B1 em %I0.2 e 1B2 em %I0.3.' },
  { id: 'processo', titulo: 'Processo completo', texto: 'Ponha três peças carimbadas na caixa, em ciclo automático, sem nenhuma batida: 1A alimenta, 3A carimba e 2A expulsa.', dica: 'Antes de dar a partida, na aba Processo: Repor as peças (isso também limpa a estação) e Zerar contadores. O gabarito 7 traz a ligação inteira e o programa em cadeia de passos.' },
];

class Nucleo {
  constructor(opt = {}) {
    const s = opt.salvos || {};
    this.aoGravar = opt.aoGravar || (() => {});
    this.t = 0;
    // unidades a mais que o aluno acrescentou (além do kit de fábrica): { identificação do item: tipo }
    this.extras = {}; for (const [id, tipo] of Object.entries(s.extras || {})) if (TIPOS[tipo] && !TIPOS[tipo].unico && gerar(tipo, id)) this.extras[id] = tipo;
    this.salvos = s; this.acion = {}; this.rele = {}; this.kts = {}; this.tempos = {}; this.kitRev = 0; this.pneu = null;
    this.refazerKit();
    // montagem gravada pela versão 1.0.0 (sem armário): tudo o que tinha tubo ou cabo continua na bancada
    const antigos = s.montados ? [] : (s.tubos || []).concat(s.fios || []).flat().map((p) => dono(String(p).split(':')[0]));
    this.montados = new Set((s.montados || DE_FABRICA).concat(antigos).filter((i) => MONTAVEIS.has(i)).concat(Object.keys(this.extras)));
    const posOk = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
    this.pos = {}; for (const id in POS) { const p = s.pos && s.pos[id]; this.pos[id] = posOk(p) ? p.slice() : POS[id].slice(); }
    for (const id in this.extras) { const p = s.pos && s.pos[id]; this.pos[id] = posOk(p) ? p.slice() : null; }       // null = o 3D ainda vai achar um lugar livre
    this.dpos = {}; for (const [k, p] of Object.entries(s.dpos || {})) if (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) this.dpos[k] = p.slice();
    this.formas = Object.assign({}, s.formas);
    this.cores = {}; for (const [k, v] of Object.entries(s.cores || {})) if (CORES_CABO[v]) this.cores[k] = v;          // cor escolhida de cada cabo: 'a|b' -> nome da cor
    this.tubos = (s.tubos || []).filter((t) => this.kit.VIAS.has(t[0]) && this.kit.VIAS.has(t[1]) && this.naBancada(t[0]) && this.naBancada(t[1]));
    this.fios = (s.fios || []).filter((f) => this.kit.BORNES.has(f[0]) && this.kit.BORNES.has(f[1]) && this.naBancada(f[0]) && this.naBancada(f[1]));
    { const tem = new Set(this.fios.map((f) => `${f[0]}|${f[1]}`)); for (const k of Object.keys(this.cores)) if (!tem.has(k)) delete this.cores[k]; }
    this.pneu = new Pneumatica({ tubos: this.tubos, pReg: s.pReg, fluxo: s.fluxo, press: s.press, pressos: s.pressos }, this.kit.PN);
    this.fonte = false;
    let prog = []; try { this.clp = new Clp(s.prog || []); } catch (e) { this.clp = new Clp(prog); }
    this.clp.run = s.clpRun !== undefined ? !!s.clpRun : true;
    this.progRev = 1; this.rev = 1;
    this.proc = { mag: MAG_CHEIO, frente: null, tQueda: 0, est: null, caindo: null, caixa: 0, carimbadas: 0, refugo: 0, batidas: 0, ultima: '', tUltima: -99, travas: {} };
    this.mm = { modo: 'V', v: null, p: null };
    this.refazerKit();
    this.feitas = new Set(s.feitas || []); this.mem = {};
    this.r = this.resolver();
  }

  /** Refaz as listas do kit vivo (fábrica + unidades a mais) e acerta o estado de cada componente que entrou ou saiu. */
  refazerKit() {
    const s = this.salvos || {}, K = this.kit = montarKit(this.extras); this.elK = preparar(K.EL);
    this.RELES = K.EL.filter((c) => c.tipo === 'rele').map((c) => c.id); this.SENS = K.EL.filter((c) => c.tipo === 'sensor');
    const mantem = (mapa, ids, novo) => { for (const k of Object.keys(mapa)) if (!ids.includes(k)) delete mapa[k]; for (const k of ids) if (!(k in mapa)) mapa[k] = novo(k); };
    mantem(this.acion, K.EL.filter((c) => c.tipo === 'botao' || c.tipo === 'chave' || c.tipo === 'emergencia').map((c) => c.id), () => false);
    mantem(this.rele, this.RELES, () => ({ on: false, t: 0 }));
    mantem(this.kts, K.EL.filter((c) => c.tipo === 'temporizador').map((c) => c.id), (k) => ({ on: false, t: 0, ajuste: s.kts && s.kts[k] !== undefined ? s.kts[k] : k === 'KT1' && s.kt !== undefined ? s.kt : 2 }));
    this.kt = this.kts.KT1;                                  // o de fábrica, pelo nome antigo
    mantem(this.tempos, K.PN.filter((c) => /^cil/.test(c.tipo)).map((c) => c.id), () => ({ fase: 'recuado', t0: 0, avanco: 0, recuo: 0 }));
    if (this.pneu) { this.pneu.tubos = this.tubos; this.pneu.setKit(K.PN); }
    if (this.mm) for (const k of ['v', 'p']) if (this.mm[k] && !K.BORNES.has(this.mm[k])) this.mm[k] = null;
    this.kitRev++;
    if (this.pneu && this.clp) this.r = this.resolver();     // o resultado elétrico já sai com os componentes novos
  }

  /** O componente desse ponto (ou desse id) está na placa? Os que não saem do armário estão sempre. */
  naBancada(pontoOuId) { const d = this.kit.dono(String(pontoOuId).split(':')[0]); return !d || this.montados.has(d); }

  /** O que a tela precisa saber do kit vivo. Muda quando kitRev muda. */
  fixos() { return Nucleo.fixosDe(this.kit, this.kitRev); }
  static fixos() { return Nucleo.fixosDe(montarKit({}), 0); }
  static fixosDe(K, kitRev) {
    const ids = K.PN.map((c) => c.id).concat(K.EL.map((c) => c.id));
    return { coresCabo: CORES_CABO, pn: K.PN, el: K.EL, donos: Object.fromEntries(ids.map((i) => [i, K.dono(i)])), catalogo: CATALOGO, tipos: TIPOS, tipoItem: K.tipoItem, comps: K.comps, sempre: SEMPRE, kitRev,
      posPadrao: POS, quadro: Object.keys(K.tipoItem).filter((i) => TIPOS[K.tipoItem[i]].plano === 'quadro').concat(['G1']), missoes: MISSOES, gabaritos: GABARITOS.map((g) => ({ id: g.id, nome: g.nome, texto: g.texto, clp: !!g.prog })), exemplos: EXEMPLOS.map((e) => ({ id: e.id, nome: e.nome, texto: e.texto })),
      clp: { cpu: 'CPU 1212C DC/DC/DC' }, magCheio: MAG_CHEIO };
  }

  /** Quem está atuado, para os contatos: botoeiras, relés, relés de tempo e pressostatos. */
  acionados() { const a = Object.assign({}, this.acion); for (const k in this.kts) a[k] = this.kts[k].on; for (const k in this.pneu.pressos) a[k] = this.pneu.pressos[k].on; for (const k of this.RELES) a[k] = this.rele[k].on; return a; }

  resolver() {
    const ativos = {};
    for (const s of this.SENS) { const c = this.kit.PN_ID[s.cilindro], x = this.pneu.cil[c.id].x; ativos[s.id] = s.pos === 'recuado' ? x <= 0.004 : x >= c.curso - 0.004; }
    this.ativos = ativos;
    return resolver(this.fios, { fonte: this.fonte, acion: this.acionados(), Q: this.clp.run ? this.clp.Q : Array(6).fill(false), ativos }, this.elK);
  }

  passo(dt) {
    this.t += dt;
    const r = this.r = this.resolver();
    for (const k of this.RELES) { const s = this.rele[k], e = !!r.energ[k]; if (e === s.on) s.t = 0; else { s.t += dt; if (s.t >= (e ? T_LIGA_RELE : T_SOLTA_RELE)) { s.on = e; s.t = 0; } } }
    for (const k in this.kts) { const q = this.kts[k]; if (r.energ[k]) { q.t = Math.min(q.ajuste, q.t + dt); q.on = q.t >= q.ajuste - 1e-9; } else { q.t = 0; q.on = false; } }
    this.clp.passo(dt, r.clpOn, r.entradas);
    this.pneu.passo(dt, r.energ);
    if (this.montados.has('EST')) this.processo(dt);
    for (const c of this.pneu.CIL) {                                   // cronômetro de avanço e de recuo de cada cilindro
      const x = this.pneu.cil[c.id].x, T = this.tempos[c.id], a = x <= 0.002, b = x >= c.curso - 0.002;
      if (T.fase === 'recuado' && !a) { T.fase = 'avancando'; T.t0 = this.t; } else if (T.fase === 'avancado' && !b) { T.fase = 'recuando'; T.t0 = this.t; }
      else if (T.fase === 'avancando') { if (b) { T.fase = 'avancado'; T.avanco = this.t - T.t0; } else if (a) T.fase = 'recuado'; }
      else if (T.fase === 'recuando') { if (a) { T.fase = 'recuado'; T.recuo = this.t - T.t0; } else if (b) T.fase = 'avancado'; }
    }
    this.acumMis = (this.acumMis || 0) + dt; if (this.acumMis >= 0.05) { this.acumMis = 0; this.conferirMissoes(0.05); }
  }

  // ------------------------------------------------------------------ processo: magazine, estação de carimbo e rampa
  processo(dt) {
    const P = this.proc, x1 = this.pneu.cil['1A'].x, x2 = this.pneu.cil['2A'].x, x3 = this.pneu.cil['3A'].x;
    const bate = (chave, cond, msg) => { if (cond && !P.travas[chave]) { P.travas[chave] = true; P.batidas++; P.ultima = msg; P.tUltima = this.t; } else if (!cond) P.travas[chave] = false; };
    // a peça de baixo do magazine desce na frente do empurrador quando o 1A está todo recuado
    if (!P.frente && P.mag > 0 && x1 <= 0.002) { P.tQueda += dt; if (P.tQueda >= 0.15) { P.frente = { px: 0 }; P.mag--; P.tQueda = 0; } } else P.tQueda = 0;
    if (P.frente) {
      const antes = P.frente.px; P.frente.px = Math.max(P.frente.px, x1);
      const andando = P.frente.px > antes;
      bate('carimbo1', andando && P.frente.px > 0.055 && x3 > 0.012, 'A peça chegou na estação com o carimbo 3A abaixado.');
      bate('expulsor', andando && P.frente.px > 0.055 && x2 > 0.012, 'O 1A empurrou a peça contra o cilindro 2A avançado.');
      if (P.est && P.frente.px > 0.05) { P.est = null; P.refugo++; bate('dupla', true, 'Duas peças na estação: a peça anterior não tinha sido expulsa e foi derrubada.'); } else P.travas.dupla = false;
      if (P.frente.px >= 0.0985 && !P.est) { P.est = { pz: 0, carimbada: false }; P.frente = null; }
    }
    this.pneu.cil['1A'].carga = P.frente && x1 >= P.frente.px - 1e-6 ? 0.12 : 0;
    if (P.est) {
      const antes = P.est.pz; P.est.pz = Math.max(P.est.pz, x2);
      bate('carimbo2', P.est.pz > antes && P.est.pz > 0.004 && x3 > 0.012, 'O 2A empurrou a peça com o carimbo 3A abaixado.');
      if (x3 >= 0.046 && P.est.pz < 0.004) P.est.carimbada = true;
      if (P.est.pz >= 0.097) { P.caindo = { t: 0, carimbada: P.est.carimbada }; P.caixa++; if (P.est.carimbada) P.carimbadas++; P.est = null; }
    } else { P.travas.carimbo2 = false; }
    if (P.caindo) { P.caindo.t += dt; if (P.caindo.t > 0.9) P.caindo = null; }
  }

  // ------------------------------------------------------------------ missões
  conferirMissoes(dt) {
    const m = this.mem, pn = this.pneu, r = this.r, x = (id) => pn.cil[id].x, feita = (id) => { if (!this.feitas.has(id)) { this.feitas.add(id); this.gravar(); } };
    const semSol = (ids) => ids.every((i) => !r.energ[i]);
    const dura = (chave, cond, seg) => { m[chave] = cond ? (m[chave] || 0) + dt : 0; return m[chave] >= seg; };
    if (pn.registro && Math.abs(pn.P[2] - 1 - 6) <= 0.25 && pn.comp.ligado && dura('ar', true, 0.5)) feita('ar');
    // comando direto: 1S1 apertado avança 3A; soltou, recua
    if (pn.botao['1S1'] && x('3A') >= 0.045 && !r.energ['3M1']) m.direto = 1; if (m.direto === 1 && !pn.botao['1S1'] && x('3A') <= 0.003) feita('direto');
    if (this.acion.S1 && r.energ['3M1'] && !r.clpOn && x('3A') >= 0.045) m.eletro = 1; if (m.eletro === 1 && !this.acion.S1 && x('3A') <= 0.003) feita('eletro');
    // selo com relé (sem CLP): 1A avançado com S1 solto por 1 s, depois S2 recua
    if (!r.clpOn && this.rele.K1.on && r.energ['1M1'] && dura('selo', !this.acion.S1 && x('1A') >= 0.098, 1)) m.selo = 1;
    if (m.selo === 1 && !this.rele.K1.on && x('1A') <= 0.003) { feita('selo'); m.selo = 0; }
    const T = this.tempos['1A']; if (T.avanco >= 1.5 && T.recuo > 0 && T.recuo <= 0.6) feita('velocidade');
    if (dura('mem', x('2A') >= 0.098 && semSol(['2M1', '2M2']) && pn.valv['2V1'].s > 0.9, 1)) m.memoria = 1;
    if (m.memoria === 1 && x('2A') <= 0.003 && semSol(['2M1', '2M2'])) { feita('memoria'); m.memoria = 0; }
    // CLP: selo no programa
    const C = this.clp, clpOk = r.clpOn && C.run;
    if (clpOk && C.Q[0] && r.energ['1M1'] && dura('clp', !C.I[0] && x('1A') >= 0.098, 1)) m.clp = 1;
    if (m.clp === 1 && clpOk && !C.Q[0] && x('1A') <= 0.003) { feita('clp'); m.clp = 0; }
    // ciclo único: S1 solto antes do fim, chegou em 1B2 e voltou sozinho
    if (clpOk) {
      if (!m.ciclo && C.I[0] && x('1A') <= 0.003) m.ciclo = 1;
      else if (m.ciclo === 1 && !C.I[0] && x('1A') > 0.01 && x('1A') < 0.09) m.ciclo = 2;
      else if (m.ciclo === 2 && this.ativos['1B2']) m.ciclo = 3;
      else if (m.ciclo === 3 && this.ativos['1B1'] && !C.Q[0]) { if (!this.acion.S2) feita('ciclo'); m.ciclo = 0; }
      if (m.ciclo && this.acion.S2) m.ciclo = 0;
    } else m.ciclo = 0;
    if (clpOk && this.proc.carimbadas >= 3 && this.proc.batidas === 0 && this.proc.refugo === 0) feita('processo');
  }

  // ------------------------------------------------------------------ comandos da tela
  gravar() { this.aoGravar(this.paraGravar()); }
  paraGravar() { return { montados: [...this.montados].filter((i) => !this.extras[i]), extras: this.extras, pos: this.pos, dpos: this.dpos, pressos: Object.fromEntries(Object.entries(this.pneu.pressos).map(([k, v]) => [k, v.ajuste])), kts: Object.fromEntries(Object.entries(this.kts).map(([k, v]) => [k, v.ajuste])), formas: this.formas, cores: this.cores, tubos: this.tubos, fios: this.fios, prog: this.clp.prog, clpRun: this.clp.run, pReg: this.pneu.pReg, fluxo: this.pneu.fluxo, press: this.pneu.press.ajuste, kt: this.kt.ajuste, feitas: [...this.feitas] }; }
  mudouLigacao() { const tem = new Set(this.fios.map((f) => `${f[0]}|${f[1]}`)); for (const k of Object.keys(this.cores)) if (!tem.has(k)) delete this.cores[k]; this.rev++; this.gravar(); }

  comando(c) {
    const pn = this.pneu, ok = (msg) => ({ ok: true, msg }), erro = (msg) => ({ ok: false, msg }), K = this.kit, VIAS = K.VIAS, BORNES = K.BORNES, PN_ID = K.PN_ID, EL_ID = K.EL_ID, dono = K.dono;
    const semItem = (id) => { const fica = (p) => dono(p.split(':')[0]) !== id, nt = this.tubos.length, nf = this.fios.length; this.tubos = this.tubos.filter((t) => fica(t[0]) && fica(t[1])); this.fios = this.fios.filter((f) => fica(f[0]) && fica(f[1])); for (const k of Object.keys(this.formas)) if (!k.split('|').every(fica)) delete this.formas[k]; return (nt - this.tubos.length) + (nf - this.fios.length); };
    switch (c.cmd) {
      case 'tubo': {
        const [a, b] = par(c.a, c.b);
        if (!VIAS.has(a) || !VIAS.has(b)) return erro('Tubo só liga em via pneumática.');
        if (!c.tirar && !(this.naBancada(a) && this.naBancada(b))) return erro('Esse componente não está na bancada. Ponha primeiro (aba Biblioteca).');
        if (c.tirar) { const n = this.tubos.length; this.tubos = this.tubos.filter((t) => !mesmo(t, a, b)); if (this.tubos.length === n) return erro('Esse tubo não existe.'); pn.setTubos(this.tubos); this.mudouLigacao(); return ok(); }
        if (a === b) return erro('Escolha duas vias diferentes.');
        if (a.split(':')[0] === b.split(':')[0] && PN_ID[a.split(':')[0]].tipo === 'distribuidor') return erro('As saídas do distribuidor já são a mesma linha de ar.');
        for (const v of [a, b]) if (this.tubos.some((t) => t[0] === v || t[1] === v)) return erro(`A ${nomePonto(v, VIAS)} já tem um tubo. Cada conexão aceita um tubo só: para dividir o ar, use uma conexão T ou outra saída do distribuidor.`);
        this.tubos.push([a, b]); pn.setTubos(this.tubos); this.mudouLigacao(); return ok();
      }
      case 'fio': {
        const [a, b] = par(c.a, c.b);
        if (!BORNES.has(a) || !BORNES.has(b)) return erro('Cabo só liga em borne elétrico.');
        if (!c.tirar && !(this.naBancada(a) && this.naBancada(b))) return erro('Esse componente não está na bancada. Ponha primeiro (aba Biblioteca).');
        if (c.tirar) { const n = this.fios.length; this.fios = this.fios.filter((f) => !mesmo(f, a, b)); if (this.fios.length === n) return erro('Esse cabo não existe.'); this.mudouLigacao(); return ok(); }
        if (a === b) return erro('Escolha dois bornes diferentes.');
        if (this.fios.some((f) => mesmo(f, a, b))) return erro('Esses dois bornes já estão ligados.');
        if (this.fios.length >= 120) return erro('Acabaram os cabos da bancada (120). Tire os que não usa.');
        this.fios.push([a, b]); if (CORES_CABO[c.cor]) this.cores[`${a}|${b}`] = c.cor; this.mudouLigacao(); return ok();
      }
      case 'cor': {                                    // pintar um cabo que já existe (cor: nome da cor; sem cor = volta para a automática)
        const [a, b] = par(c.a, c.b); if (!this.fios.some((f) => mesmo(f, a, b))) return erro('Esse cabo não existe.');
        if (CORES_CABO[c.cor]) this.cores[`${a}|${b}`] = c.cor; else delete this.cores[`${a}|${b}`]; this.mudouLigacao(); return ok();
      }
      case 'limpar': {
        if (c.que !== 'fios') { this.tubos = []; pn.setTubos([]); }
        if (c.que !== 'tubos') this.fios = [];
        this.formas = {};
        this.mudouLigacao(); return ok(c.que === 'tubos' ? 'Tubos retirados.' : c.que === 'fios' ? 'Cabos retirados.' : 'Bancada desmontada: tubos e cabos guardados.');
      }
      case 'gabarito': {
        const g = GABARITOS.find((q) => q.id === c.id); if (!g) return erro('Gabarito desconhecido.');
        this.tubos = g.tubos.map((t) => par(t[0], t[1])); this.fios = g.fios.map((f) => par(f[0], f[1])); this.formas = {}; this.dpos = {};
        for (const id in this.extras) delete this.pos[id]; this.extras = {}; this.refazerKit(); pn.setTubos(this.tubos);         // as unidades a mais saem: o gabarito usa só o kit de fábrica
        // a bancada fica só com o que a montagem usa; o resto volta para o armário
        this.montados = new Set(QUADRO.filter((i) => MONTAVEIS.has(i))); for (const p of this.tubos.flat().concat(this.fios.flat())) { const d = this.kit.dono(p.split(':')[0]); if (d) this.montados.add(d); }
        for (const id of this.montados) this.pos[id] = POS[id].slice();
        if (g.prog) { this.clp.carregar(g.prog); this.clp.run = true; this.progRev++; }
        this.mudouLigacao(); return ok(`Montagem pronta: ${g.nome.replace(/^\d+ · /, '')}.`);
      }
      case 'montar': {                                 // põe na bancada: um item de fábrica (id) ou mais uma unidade de um tipo (tipo)
        let id = c.id; const tipo = c.tipo || TIPO_FABRICA[id]; if (!TIPOS[tipo]) return erro('Componente desconhecido.');
        if (id) { if (!MONTAVEIS.has(id)) return erro('Componente desconhecido.'); if (this.montados.has(id)) return erro('Esse componente já está na bancada.'); }
        else {
          id = Object.keys(TIPO_FABRICA).find((k) => TIPO_FABRICA[k] === tipo && !this.montados.has(k));          // primeiro as unidades do kit de fábrica
          if (!id) {
            if (TIPOS[tipo].unico) return erro(tipo === 'CLP' ? 'A bancada tem um CLP só, e ele já está no quadro.' : 'A estação de processo é uma só, e ela já está na bancada.');
            if (Object.keys(this.extras).length >= MAX_EXTRAS) return erro(`Limite de ${MAX_EXTRAS} componentes a mais na mesma montagem. Guarde os que não está usando.`);
            const usados = new Set(Object.keys(TIPO_FABRICA).concat(Object.keys(this.extras), K.PN.map((q) => q.id), K.EL.map((q) => q.id)));
            id = novoId(tipo, usados); if (!id) return erro('Não consegui criar mais uma unidade desse tipo.');
            this.extras[id] = tipo; this.refazerKit();
          }
        }
        this.montados.add(id); this.pos[id] = Number.isFinite(c.x) && Number.isFinite(c.z) ? [c.x, c.z, 0] : null;       // sem lugar definido: o 3D acha o primeiro lugar livre
        this.mudouLigacao(); return Object.assign(ok(), { id });
      }
      case 'retirar': {                                // sai da bancada: os tubos e cabos dele saem junto; unidade a mais deixa de existir
        if (!this.montados.has(c.id)) return erro('Esse componente não está na bancada.');
        const q = semItem(c.id), nome = NOME_ITEM[this.kit.tipoItem[c.id]] || c.id; this.montados.delete(c.id);
        for (const k of Object.keys(this.dpos)) if (dono(k.startsWith('e:') ? k.split(':')[1] : k) === c.id) delete this.dpos[k];
        if (this.extras[c.id]) { delete this.extras[c.id]; delete this.pos[c.id]; this.refazerKit(); }
        this.pneu.setTubos(this.tubos);
        if (c.id === 'EST') Object.assign(this.proc, { frente: null, est: null, caindo: null });
        this.mudouLigacao(); return ok(`${nome} saiu da bancada${q ? `, com ${q} tubo(s) e cabo(s) dele` : ''}. Ctrl+Z desfaz.`);
      }
      case 'guardar': {                                // placa limpa (os módulos do quadro ficam onde estão); com tudo: true, folha em branco (sai também o comando elétrico)
        const noQuadro = (i) => !c.tudo && TIPOS[K.tipoItem[i]] && TIPOS[K.tipoItem[i]].plano === 'quadro', fio = (p) => { const d = dono(p.split(':')[0]); return !d || noQuadro(d); };
        this.montados = new Set([...this.montados].filter(noQuadro)); this.tubos = []; this.fios = this.fios.filter((f) => fio(f[0]) && fio(f[1])); this.formas = {};
        for (const id of Object.keys(this.extras)) if (!noQuadro(id)) { delete this.extras[id]; delete this.pos[id]; } for (const k of Object.keys(this.dpos)) { const d = dono(k.startsWith('e:') ? k.split(':')[1] : k); if (d && !this.montados.has(d)) delete this.dpos[k]; }
        this.refazerKit(); this.pneu.setTubos([]); Object.assign(this.proc, { frente: null, est: null, caindo: null });
        this.mudouLigacao(); return ok(c.tudo ? 'Folha em branco: ficaram só a alimentação de ar e a fonte G1. Puxe os componentes da paleta. Ctrl+Z desfaz.' : 'Placa limpa. Ficaram o Lubrefil, o distribuidor e o quadro elétrico. Ctrl+Z desfaz.');
      }
      case 'restaurar': {                              // desfazer: volta peças, lugares, tubos e cabos de uma foto anterior; o estado físico continua
        const g = c.g || {}, posOk = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
        this.extras = {}; for (const [id, tipo] of Object.entries(g.extras || {})) if (TIPOS[tipo] && !TIPOS[tipo].unico && gerar(tipo, id)) this.extras[id] = tipo;
        this.tubos = []; this.fios = []; this.refazerKit();
        this.montados = new Set((g.montados || []).filter((i) => MONTAVEIS.has(i)).concat(Object.keys(this.extras)));
        for (const id in POS) this.pos[id] = posOk(g.pos && g.pos[id]) ? g.pos[id].slice() : POS[id].slice(); for (const id of Object.keys(this.pos)) if (!(id in POS) && !this.extras[id]) delete this.pos[id]; for (const id in this.extras) this.pos[id] = posOk(g.pos && g.pos[id]) ? g.pos[id].slice() : null;
        this.dpos = JSON.parse(JSON.stringify(g.dpos || {})); this.formas = JSON.parse(JSON.stringify(g.formas || {})); this.cores = {}; for (const [k, v] of Object.entries(g.cores || {})) if (CORES_CABO[v]) this.cores[k] = v;
        this.tubos = (g.tubos || []).filter((t) => this.kit.VIAS.has(t[0]) && this.kit.VIAS.has(t[1]) && this.naBancada(t[0]) && this.naBancada(t[1])); this.fios = (g.fios || []).filter((f) => this.kit.BORNES.has(f[0]) && this.kit.BORNES.has(f[1]) && this.naBancada(f[0]) && this.naBancada(f[1]));
        this.pneu.setTubos(this.tubos); if (!this.montados.has('EST')) Object.assign(this.proc, { frente: null, est: null, caindo: null });
        if (c.prog && g.prog) { try { this.clp.carregar(g.prog); this.progRev++; } catch (e) { /* programa da foto não serve mais: fica o atual */ } }
        this.mudouLigacao(); return { ok: true };
      }
      case 'fabrica': { for (const id in POS) this.pos[id] = POS[id].slice(); for (const id in this.extras) this.pos[id] = null; this.formas = {}; this.dpos = {}; this.mudouLigacao(); return ok('Peças nos lugares de fábrica, símbolos do diagrama no lugar e tubos e cabos no traçado automático.'); }
      case 'mover': {                                  // posição na placa (x, z em metros; giro em quartos de volta)
        if (!(c.id in this.pos)) return erro('Componente desconhecido.');
        const p = this.pos[c.id] || (this.pos[c.id] = [0, 0, 0]); if (Number.isFinite(c.x)) p[0] = Math.round(c.x * 1000) / 1000; if (Number.isFinite(c.z)) p[1] = Math.round(c.z * 1000) / 1000; if (Number.isFinite(c.r)) p[2] = ((Math.round(c.r) % 4) + 4) % 4;
        this.mudouLigacao(); return ok();
      }
      case 'dmover': {                                 // o aluno arrastou um símbolo no diagrama (x, y em unidades do desenho)
        if (c.x === null) { delete this.dpos[c.id]; this.mudouLigacao(); return ok(); }
        // id = componente pneumático, ou "e:<componente>:<parte>" para um grupo do diagrama elétrico (contatos, bobina, CLP...)
        const alvo = String(c.id).startsWith('e:') ? String(c.id).split(':')[1] : c.id; if (!(PN_ID[alvo] || EL_ID[alvo]) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return erro('Símbolo desconhecido.');
        this.dpos[c.id] = [Math.round(c.x), Math.round(c.y)]; this.mudouLigacao(); return ok();
      }
      case 'forma': {                                  // o aluno puxou um tubo ou cabo: guarda o desvio do traçado automático
        if (c.d === null || c.d === undefined) { if (c.k) delete this.formas[c.k]; else this.formas = {}; }
        else if (typeof c.k === 'string' && Array.isArray(c.d) && c.d.length === 6 && c.d.every(Number.isFinite)) this.formas[c.k] = c.d.map((v) => Math.round(Math.max(-0.8, Math.min(0.8, v)) * 1000) / 1000); else return erro('Forma inválida.');
        this.mudouLigacao(); return ok();
      }
      case 'botao': {                                  // pulsadores: S1, S2 (elétricos) e 1S1, 1S2 (pneumáticos)
        if (c.id in pn.botao) pn.botao[c.id] = !!c.v; else if (EL_ID[c.id] && EL_ID[c.id].tipo === 'botao') this.acion[c.id] = !!c.v; else return erro('Botão desconhecido.');
        return ok();
      }
      case 'chave': { if (!EL_ID[c.id] || (EL_ID[c.id].tipo !== 'chave' && EL_ID[c.id].tipo !== 'emergencia')) return erro('Chave desconhecida.'); this.acion[c.id] = c.v === undefined ? !this.acion[c.id] : !!c.v; return ok(); }
      case 'manual': { const k = `${c.id}:${c.lado || '14'}`; if (!PN_ID[c.id]) return erro('Válvula desconhecida.'); pn.manual[k] = !!c.v; return ok(); }
      case 'fonte': this.fonte = c.v === undefined ? !this.fonte : !!c.v; return ok();
      case 'compressor': { const k = pn.comp; if (c.emerg !== undefined) { k.emerg = !!c.emerg; if (k.emerg) k.ligado = false; return ok(k.emerg ? 'Emergência do compressor acionada.' : 'Emergência do compressor liberada.'); }
        if (k.emerg && c.v !== false) return erro('O botão de emergência do compressor está acionado. Gire para soltar.');
        k.ligado = c.v === undefined ? !k.ligado : !!c.v; return ok(); }
      case 'registro': pn.registro = c.v === undefined ? !pn.registro : !!c.v; return ok();
      case 'regulador': pn.pReg = Math.max(0, Math.min(10, Math.round(Number(c.p) * 10) / 10 || 0)); this.gravar(); return ok();
      case 'dreno': pn.condensado = 0; return ok('Condensado drenado do copo do filtro.');
      case 'fluxo': if (!(c.id in pn.fluxo)) return erro('Reguladora desconhecida.'); pn.fluxo[c.id] = Math.max(0, Math.min(100, Math.round(Number(c.v)) || 0)); this.gravar(); return ok();
      case 'pressostato': { const b = pn.pressos[c.id || 'B3']; if (!b) return erro('Pressostato desconhecido.'); b.ajuste = Math.max(0.5, Math.min(9, Math.round(Number(c.v) * 10) / 10 || 4)); this.gravar(); return ok(); }
      case 'tempo': { const q = this.kts[c.id || 'KT1']; if (!q) return erro('Relé de tempo desconhecido.'); q.ajuste = Math.max(0.5, Math.min(10, Math.round(Number(c.v) * 10) / 10 || 2)); this.gravar(); return ok(); }
      case 'clp': this.clp.run = c.run === undefined ? !this.clp.run : !!c.run; this.gravar(); return ok();
      case 'programa': try { this.clp.carregar(c.prog); } catch (e) { return erro(e.message); } this.progRev++; this.gravar(); return { ok: true, progRev: this.progRev };
      case 'exemplo': { const e = EXEMPLOS.find((q) => q.id === c.id); if (!e) return erro('Programa desconhecido.'); this.clp.carregar(e.prog); this.progRev++; this.gravar(); return { ok: true, msg: `Programa carregado: ${e.nome}. ${e.texto}`, progRev: this.progRev }; }
      case 'repor': Object.assign(this.proc, { mag: MAG_CHEIO, frente: null, est: null, caindo: null, tQueda: 0 }); return ok('Magazine reabastecido e estação limpa.');
      case 'zerar': Object.assign(this.proc, { caixa: 0, carimbadas: 0, refugo: 0, batidas: 0, ultima: '', tUltima: -99 }); return ok('Contadores zerados.');
      case 'multimetro': { if (c.modo) this.mm.modo = c.modo; for (const k of ['v', 'p']) if (c[k] !== undefined) this.mm[k] = c[k] && BORNES.has(c[k]) ? c[k] : null; return ok(); }
      case 'missoes': if (c.zerar) { this.feitas.clear(); this.mem = {}; this.gravar(); } return ok();
      default: return erro('Comando desconhecido.');
    }
  }

  // ------------------------------------------------------------------ diagnóstico: o que o instrutor falaria olhando a bancada
  diagnostico() {
    const d = this.r.alertas.slice(), pn = this.pneu, r = this.r, tem = (b) => this.fios.some((f) => f[0] === b || f[1] === b);
    const clpUsado = this.fios.some((f) => f[0].startsWith('CLP:') || f[1].startsWith('CLP:'));
    if (this.fios.length && !this.fonte) d.push({ nivel: 'aviso', id: 'G1', msg: 'A fonte G1 está desligada: nenhum circuito elétrico funciona.' });
    if (this.fonte && clpUsado && !r.clpOn) d.push({ nivel: 'erro', id: 'CLP', msg: 'CLP sem alimentação: ligue L+ no +24 V e M no 0 V.' });
    if (r.clpOn) {
      if ([0, 1, 2, 3, 4, 5, 6, 7].some((i) => tem(`CLP:I${i}`)) && r.nivel('CLP:1M') !== 0) d.push({ nivel: 'erro', id: 'CLP', msg: 'As entradas do CLP estão sem o comum: ligue o borne 1M no 0 V (sensores PNP e botões no +24 V).' });
      if ([0, 1, 2, 3, 4, 5].some((i) => tem(`CLP:Q${i}`)) && !r.saidasOn) d.push({ nivel: 'erro', id: 'CLP', msg: 'As saídas do CLP estão sem alimentação: ligue 3L+ no +24 V e 3M no 0 V.' });
      if (!this.clp.run) d.push({ nivel: 'aviso', id: 'CLP', msg: 'A CPU está em STOP: as saídas ficam desligadas. Ponha em RUN na aba Programa Ladder.' });
    }
    for (const c of this.kit.EL) if (c.carga && c.tipo !== 'clp') { const a = tem(`${c.id}:${c.carga[0]}`), b = tem(`${c.id}:${c.carga[1]}`); if (a !== b) d.push({ nivel: 'aviso', id: c.id, msg: `${c.id} está ligado só num borne: falta fechar o circuito (${a ? 'retorno no 0 V' : 'o outro lado'}).` }); }
    for (const v of pn.VALV) if (v.sol14) for (const m of [v.sol14, v.sol12]) if (m && r.energ[m] && v.tipo !== 'v32_sol' && pn.p(`${v.id}:1`) < (v.tipo === 'v52_sol' ? 2.5 : 1.5)) d.push({ nivel: 'aviso', id: v.id, msg: `${m} está energizado, mas a válvula ${v.id} não comuta: ela é servopilotada e precisa de pelo menos ${v.tipo === 'v52_sol' ? '2,5' : '1,5'} bar na via 1.` });
    for (const z of pn.vazamentos) d.push({ nivel: 'erro', id: z.via.split(':')[0], msg: `Ar escapando pela ${nomePonto(z.via, this.kit.VIAS)}, que está aberta (${z.q} NL/min). Ligue um tubo nela ou feche o ar.` });
    if (this.tubos.length && !pn.registro) d.push({ nivel: 'aviso', id: '0Z', msg: 'A válvula de fechamento do Lubrefil está fechada: a bancada está sem ar.' });
    else if (pn.registro && pn.tanque - 1 < pn.pReg - 0.3) d.push({ nivel: 'aviso', id: '0P', msg: `O reservatório está com ${(pn.tanque - 1).toFixed(1).replace('.', ',')} bar, abaixo do ajuste do regulador. ${pn.comp.ligado ? 'O compressor está enchendo.' : 'Ligue o compressor.'}` });
    if (this.t - this.proc.tUltima < 6) d.push({ nivel: 'erro', id: 'proc', msg: 'Batida no processo: ' + this.proc.ultima });
    return d;
  }

  multimetro() {
    const m = this.mm; if (m.modo === 'off') return { modo: 'off', v: null, p: null, texto: '', valor: null, bip: false };
    if (!m.v || !m.p) return { modo: m.modo, v: m.v, p: m.p, texto: m.modo === 'V' ? '0.00' : 'OL', valor: null, bip: false };
    if (m.modo === 'V') { const a = this.r.nivel(m.v), b = this.r.nivel(m.p), val = (a || 0) - (b || 0); return { modo: 'V', v: m.v, p: m.p, valor: val, texto: (val === 0 ? '0.00' : val.toFixed(val % 1 ? 1 : 2)), bip: false, flutua: a === null || b === null }; }
    if (this.fonte) return { modo: 'ohm', v: m.v, p: m.p, valor: null, texto: 'Err', bip: false, aviso: 'Meça resistência e continuidade com a fonte desligada.' };
    const ohm = resistencia(this.fios, { acion: this.acionados() }, m.v, m.p, this.elK);
    return { modo: 'ohm', v: m.v, p: m.p, valor: ohm, texto: ohm === Infinity ? 'OL' : ohm < 1 ? '0.2' : String(Math.round(ohm)), bip: ohm < 30 };
  }

  retrato() {
    const r = this.r, C = this.clp, niveis = {};
    for (const b of this.kit.BORNES) niveis[b] = r.nivel(b);
    const P = this.proc, x = (id) => this.pneu.cil[id].x;
    return {
      t: Math.round(this.t * 1000) / 1000, rev: this.rev, progRev: this.progRev, tubos: this.tubos, fios: this.fios, montados: [...this.montados], pos: this.pos, dpos: this.dpos, formas: this.formas, cores: this.cores, kitRev: this.kitRev, extras: this.extras,
      pn: this.pneu.retrato(),
      el: { fonte: this.fonte, curto: r.curtoFonte, niveis, energ: r.energ, acion: Object.assign({}, this.acion), rele: Object.fromEntries(this.RELES.map((k) => [k, this.rele[k].on])),
        kt: { on: this.kt.on, t: Math.round(this.kt.t * 100) / 100, ajuste: this.kt.ajuste }, kts: Object.fromEntries(Object.entries(this.kts).map(([k, q]) => [k, { on: q.on, t: Math.round(q.t * 100) / 100, ajuste: q.ajuste }])), sens: Object.fromEntries(this.SENS.map((s) => [s.id, { ativo: !!this.ativos[s.id], energ: r.sens[s.id].energ, saida: r.sens[s.id].saida }])) },
      clp: { on: r.clpOn, saidasOn: r.saidasOn, run: C.run, I: C.I.slice(), Q: C.Q.slice(), QF: r.saidas, M: C.M.slice(), T: C.T.map((t) => ({ et: Math.round(t.et * 100) / 100, q: t.q, pt: t.pt })), C: C.C.map((k) => ({ cv: k.cv, q: k.q, pv: k.pv })), live: C.live, avisos: C.avisos, mapa: mapaClp(this.fios) },
      proc: { mag: P.mag, frente: P.frente ? { px: Math.max(P.frente.px, 0) } : null, est: P.est ? { pz: P.est.pz, carimbada: P.est.carimbada } : null, caindo: P.caindo ? { t: P.caindo.t, carimbada: P.caindo.carimbada } : null,
        caixa: P.caixa, carimbadas: P.carimbadas, refugo: P.refugo, batidas: P.batidas, x1: x('1A'), x2: x('2A'), x3: x('3A') },
      tempos: Object.fromEntries(Object.entries(this.tempos).map(([k, v]) => [k, { avanco: Math.round(v.avanco * 100) / 100, recuo: Math.round(v.recuo * 100) / 100 }])),
      mm: this.multimetro(), diag: this.diagnostico(), feitas: [...this.feitas],
    };
  }
}

module.exports = { Nucleo, MISSOES };
