'use strict';
/**
 * Núcleo da Bancada de Sensores: junta catálogo, física, circuito elétrico, CLP virtual e a esteira.
 * Determinístico: sem relógio próprio e sem sorteio. O tempo só anda por passo(dt), com dt fixo de 2 ms.
 *
 * Em cada passo:
 *   1. resolve o circuito (quem está alimentado);
 *   2. cada sensor alimentado avalia a peça que está na sua frente e pede para ligar a saída;
 *   3. as saídas puxam os nós e as entradas do CLP são lidas;
 *   4. o CLP varre o Ladder e escreve as saídas;
 *   5. a esteira, o expulsor e as peças andam.
 */
const { SENSORES, POR_ID, PECAS, PECA_POR_ID } = require('./catalogo');
const fisica = require('./fisica');
const el = require('./eletrica');
const { Clp, EXEMPLOS } = require('./clp');

const PROC = { comp: 1.6, entrada: 0.08, estacoes: [0.45, 0.70, 0.95, 1.20], expulsor: 1.42, vel: 0.12, velMin: 0.03, velMax: 0.30, acel: 0.6, espaco: 0.35, janela: 0.06,
  // o que cada estação faz na linha e os tipos de sensor indicados para ela (o aluno pode instalar qualquer um, para ver por que não serve)
  funcoes: [
    { nome: 'Chegada da peça', curto: 'Chegada', texto: 'Avisa o CLP que entrou uma peça na linha, seja qual for o material ou a cor.', tipos: ['difuso', 'bgs', 'fibra-difusa'] },
    { nome: 'Contagem', curto: 'Contagem', texto: 'Conta tudo o que passa. Precisa comutar uma vez por peça, sem depender da cor.', tipos: ['barreira', 'retro'] },
    { nome: 'Produto transparente', curto: 'Transparente', texto: 'Enxerga a garrafa PET, que deixa passar quase toda a luz.', tipos: ['fibra-barreira', 'retro'] },
    { nome: 'Seleção para o expulsor', curto: 'Seleção', texto: 'Decide o que o expulsor Y1 tira da linha: metal (indutivo) ou garrafa cheia (capacitivo).', tipos: ['indutivo', 'capacitivo'] },
  ] };
const SAIDAS = ['M1 · motor da esteira', 'Y1 · expulsor', 'H1 · sinaleiro verde', 'H2 · sinaleiro vermelho', 'H3 · sinaleiro amarelo', 'reserva'];
const CLP_REF = { cpu: 'CPU 1212C DC/DC/DC', cpuRef: '6ES7212-1AE40-0XB0', sm: 'SM 1221 DI 8x24 VDC', smRef: '6ES7221-1BF32-0XB0' };
const FILA_PADRAO = ['aco', 'papelao', 'preto', 'aluminio', 'branco', 'pet-vazio', 'inox', 'pet-cheio'];
const lim = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));

/** Faixa do ajuste de distância de montagem por tipo de sensor (mm). */
function faixaDist(s) {
  if (s.tipo === 'indutivo' || s.tipo === 'capacitivo') return { min: 0.5, max: 40, passo: 0.5, rotulo: 'Folga entre a face do sensor e a peça' };
  if (['retro', 'barreira', 'fibra-barreira'].includes(s.tipo)) return { min: 120, max: 2000, passo: 10, rotulo: s.tipo === 'retro' ? 'Distância até o refletor' : 'Distância entre emissor e receptor' };
  return { min: 10, max: 600, passo: 5, rotulo: 'Distância da face do sensor até a peça' };
}
function novaInstancia(s) {
  const i = { id: s.id, dist: 100, alinh: 0, trim: 1, modo: 'L', dset: s.dn || 0, cap: 1, fib: { thr: 1500, pot: 1, tune: null }, res: null };
  if (s.tipo === 'difuso') i.dist = s.dn <= 100 ? 60 : 150;
  else if (s.tipo === 'bgs') i.dist = 120;
  else if (s.tipo === 'retro' || s.tipo === 'barreira') { i.dist = 400; i.modo = 'D'; }
  else if (s.tipo === 'fibra-barreira') { i.dist = 300; i.modo = 'D'; }
  else if (s.tipo === 'fibra-difusa') i.dist = 40;
  else if (s.tipo === 'indutivo') i.dist = Math.max(1, s.sn / 2);
  else if (s.tipo === 'capacitivo') i.dist = 5;
  return i;
}

class Nucleo {
  constructor({ salvos = {}, aoGravar = () => {}, log = () => {} } = {}) {
    this.aoGravar = aoGravar; this.log = log;
    this.t = 0; this.rev = 1; this.progRev = 1;
    this.fonte = { ligada: !!salvos.fonte, curto: false };
    this.botoes = { b1: false, b2: false };
    this.est = [null, null, null, null];
    (salvos.est || []).slice(0, 4).forEach((e, n) => {
      if (e && POR_ID[e.id]) { const i = novaInstancia(POR_ID[e.id]); Object.assign(i, e, { res: null }); i.fib = Object.assign({ thr: 1500, pot: 1 }, e.fib, { tune: null }); this.est[n] = i; }
    });
    this.fios = Array.isArray(salvos.fios) ? salvos.fios.filter((f) => Array.isArray(f) && f.length === 2) : el.FIOS_FABRICA.map((f) => f.slice());
    this.limparFiosInvalidos();
    let prog = EXEMPLOS[0].prog;
    this.clp = new Clp(prog);
    if (salvos.prog) { try { this.clp.carregar(salvos.prog); } catch (e) { log(`programa gravado inválido, voltei ao exemplo: ${e.message}`); } }
    if (salvos.run === false) this.clp.run = false;
    this.proc = { vref: lim(salvos.vel || PROC.vel, PROC.velMin, PROC.velMax), v: 0, ext: 0, pecas: [], seq: 1, sep: {}, pass: {}, auto: !!salvos.auto, fila: Array.isArray(salvos.fila) && salvos.fila.length ? salvos.fila.filter((m) => PECA_POR_ID[m]) : FILA_PADRAO.slice(), iFila: 0 };
    this.circ = { sens: [], entradas: Array(16).fill(false), clpOn: false, niveis: {}, curtoFonte: false, nos: (b) => b };
    this.dicas = [null, null, null, null];
    this.passo(0);
  }

  // ---------------------------------------------------------------- persistência
  paraGravar() {
    return { fonte: this.fonte.ligada, fios: this.fios, prog: this.clp.prog, run: this.clp.run, auto: this.proc.auto, fila: this.proc.fila, vel: this.proc.vref,
      est: this.est.map((e) => e && { id: e.id, dist: e.dist, alinh: e.alinh, trim: e.trim, modo: e.modo, dset: e.dset, cap: e.cap, fib: { thr: e.fib.thr, pot: e.fib.pot } }) };
  }
  mudou() { this.rev++; this.aoGravar(this.paraGravar()); }
  limparFiosInvalidos() {
    const ok = el.bornesValidos(this.est, POR_ID);
    this.fios = this.fios.filter(([a, b]) => ok.has(a) && ok.has(b) && a !== b);
  }

  // ---------------------------------------------------------------- simulação
  pecaNaEstacao(n) {
    const x = PROC.estacoes[n];
    for (const p of this.proc.pecas) if (p.estado === 'esteira' && Math.abs(p.x - x) <= PECA_POR_ID[p.mat].comp / 2) return p;
    return null;
  }

  passo(dt) {
    this.t += dt;
    // 1. circuito: quem está alimentado
    const lista = [];
    this.est.forEach((e, n) => { if (e) { const s = POR_ID[e.id]; lista.push({ n: n + 1, saida: s.saida, temWh: s.fios.some((f) => f.t === 'wh'), temEmissor: s.fios.some((f) => f.t === 'ebn') }); } });
    const fase1 = el.resolver(this.fios, this.fonte.ligada, this.botoes, lista);
    // 2. sensores
    const pedidos = {};
    fase1.sens.forEach((c) => {
      const e = this.est[c.n - 1], s = POR_ID[e.id];
      if (!c.energ) { e.res = null; return; }
      const p = this.pecaNaEstacao(c.n - 1);
      e.res = fisica.avaliar(s, e, p ? PECA_POR_ID[p.mat] : null, e.res, c.emissor);
      e.res.peca = p ? p.mat : null;
      const a = e.res.ativo;
      if (s.logica === 'LD') pedidos[c.n] = { bk: e.modo === 'L' ? a : !a };
      else if (s.logica === 'NA') pedidos[c.n] = { bk: a };
      else pedidos[c.n] = { bk: a, wh: !a };            // QQ e NANF: branco é o contrário do preto
    });
    // 3. saídas dos sensores e entradas do CLP
    this.circ = fase1.fechar(pedidos);
    this.fonte.curto = this.circ.curtoFonte;
    // 4. CLP
    this.clp.passo(dt, this.circ.clpOn, this.circ.entradas);
    // 5. processo
    this.processo(dt);
  }

  processo(dt) {
    const P = this.proc, Q = this.clp.Q;
    const alvo = Q[0] ? P.vref : 0;                          // velocidade escolhida na aba Esteira (numa máquina real: inversor de frequência)
    P.v += lim(alvo - P.v, -PROC.acel * dt, PROC.acel * dt);
    P.ext = lim(P.ext + (Q[1] ? dt / 0.12 : -dt / 0.2), 0, 1);
    for (const p of P.pecas) {
      if (p.estado === 'esteira') {
        p.x += P.v * dt;
        if (P.ext >= 0.5 && Q[1] && Math.abs(p.x - PROC.expulsor) <= PROC.janela) { p.estado = 'expulsa'; P.sep[p.mat] = (P.sep[p.mat] || 0) + 1; }
        else if (p.x >= PROC.comp) { p.estado = 'fim'; p.tq = 0; P.pass[p.mat] = (P.pass[p.mat] || 0) + 1; }
      } else if (p.estado === 'expulsa') {
        p.y += 0.7 * dt; if (p.y >= 0.24) { p.estado = 'caixa'; p.tq = 0; }
      } else { p.tq += dt; }
    }
    if (P.pecas.length && P.pecas.some((p) => p.tq > 0.7)) P.pecas = P.pecas.filter((p) => !(p.tq > 0.7));
    if (P.auto && P.v > 0.01 && this.entradaLivre()) { this.soltar(P.fila[P.iFila % P.fila.length]); P.iFila++; }
  }
  entradaLivre() { return !this.proc.pecas.some((p) => p.estado === 'esteira' && p.x < PROC.entrada + PROC.espaco); }
  soltar(mat, x = PROC.entrada) { this.proc.pecas.push({ id: this.proc.seq++, mat, x, y: 0, estado: 'esteira', tq: 0 }); }

  // ---------------------------------------------------------------- diagnóstico da ligação (texto para o aluno)
  dica(n) {
    const e = this.est[n]; if (!e) return null;
    const s = POR_ID[e.id], c = this.circ.sens.find((x) => x.n === n + 1) || {}, nv = this.circ.niveis, p = `s${n + 1}:`;
    const d = { entrada: null, end: null, nivel: 'aviso', txt: '' };
    if (this.fios.some(([a, b]) => a === p + 'bk' || b === p + 'bk')) for (const en of el.ENTRADAS) if (this.circ.nos(en.borne) === this.circ.nos(p + 'bk')) { d.entrada = en.i; d.end = en.end; }
    if (this.fonte.curto) { d.nivel = 'erro'; d.txt = 'Curto na fonte: o + e o − estão ligados um no outro.'; return d; }
    if (!this.fonte.ligada) { d.txt = 'Fonte desligada.'; return d; }
    if (c.invertido) { d.nivel = 'erro'; d.txt = 'Marrom e azul invertidos. O sensor tem proteção e não queima, mas não funciona.'; return d; }
    if (!c.energ) { d.txt = 'Sem alimentação: leve o marrom ao +24 V e o azul ao 0 V.'; return d; }
    if (c.falha === 'curto') { d.nivel = 'erro'; d.txt = 'Saída em curto: o fio de saída está ligado direto num potencial fixo. A proteção contra curto atuou.'; return d; }
    if (!c.emissor) { d.txt = 'Emissor sem alimentação: ele também precisa de marrom no +24 V e azul no 0 V.'; return d; }
    if (d.entrada === null) { d.txt = 'Sensor alimentado. Falta levar o fio preto (saída) a uma entrada do CLP.'; return d; }
    const comum = el.grupoDe(d.entrada), rot = el.ENTRADAS[d.entrada].nomeComum, nc = nv[comum];
    if (nc === null || nc === undefined) { d.txt = `O comum ${rot} desse grupo de entradas está sem ligação: a entrada nunca fecha o circuito.`; return d; }
    if (s.saida === 'PNP' && nc === 24) { d.nivel = 'erro'; d.txt = `Sensor PNP fornece +24 V. O comum ${rot} precisa estar no 0 V, e está no +24 V.`; return d; }
    if (s.saida === 'NPN' && nc === 0) { d.nivel = 'erro'; d.txt = `Sensor NPN fecha para o 0 V. O comum ${rot} precisa estar no +24 V, e está no 0 V.`; return d; }
    if (s.saida === 'PP' && nc === 24) { d.txt = `Push-pull com o comum ${rot} em +24 V: funciona, mas a entrada fica invertida.`; return d; }
    d.nivel = 'ok'; d.txt = `Ligação correta: sinal em ${d.end}, comum ${rot} no ${nc === 0 ? '0 V' : '+24 V'}.`;
    return d;
  }

  // ---------------------------------------------------------------- retrato para a tela
  retrato() {
    const C = this.clp, pisca = Math.floor(this.t * 4) % 2 === 0;
    return {
      t: Math.round(this.t * 1000) / 1000, rev: this.rev, progRev: this.progRev,
      fonte: this.fonte, botoes: this.botoes, fios: this.fios, niveis: this.circ.niveis,
      est: this.est.map((e, n) => {
        if (!e) return null;
        const s = POR_ID[e.id], c = this.circ.sens.find((x) => x.n === n + 1) || {}, r = e.res || {};
        const on = !!c.energ, a = !!r.ativo;
        const leds = {};
        if (s.familia === 'W16') { leds.pw = on; leds.luz = on && a; leds.bp = !on ? 0 : s.tipo === 'bgs' ? Math.max(1, Math.ceil(4 * (e.dset - s.dmin) / (s.dn - s.dmin))) : Math.min(4, r.sinal >= 1 ? 1 + Math.floor(Math.log2(Math.max(1, r.sinal)) / 1.5) : 0); }
        else { leds.op = c.falha === 'curto' ? pisca : !!c.bk; leds.est = on && !!r.estavel; if (s.leds.some((l) => l.id === 'rx')) leds.rx = on && a; }
        return { id: e.id, dist: e.dist, alinh: e.alinh, trim: e.trim, modo: e.modo, dset: e.dset, cap: e.cap,
          capMm: s.tipo === 'capacitivo' ? Math.round(fisica.alcanceCap(s, e.cap) * 10) / 10 : null,
          fib: { thr: e.fib.thr, pot: e.fib.pot, tune: e.fib.tune ? 1 : 0, nivel: r.nivel || 0 },
          energ: on, emissor: !!c.emissor, falha: c.falha || null, sinal: on ? Math.round((r.sinal || 0) * 1000) / 1000 : 0, ativo: on && a, estavel: on && !!r.estavel,
          fundo: on && !!r.fundo, motivo: r.motivo || '', bk: !!c.bk, wh: !!c.wh, peca: r.peca || null, leds, dica: this.dica(n) };
      }),
      clp: { on: this.circ.clpOn, run: C.run, I: this.circ.clpOn ? C.I : Array(16).fill(false), E: this.circ.entradas, Q: C.Q, M: C.M,
        T: C.T.map((t) => ({ et: Math.round(t.et * 100) / 100, q: t.q, pt: t.pt })), C: C.C.map((c) => ({ cv: c.cv, q: c.q, pv: c.pv })), live: C.live, avisos: C.avisos },
      proc: { vref: this.proc.vref, v: Math.round(this.proc.v * 1000) / 1000, ext: Math.round(this.proc.ext * 100) / 100, auto: this.proc.auto, fila: this.proc.fila, iFila: this.proc.iFila % this.proc.fila.length, sep: this.proc.sep, pass: this.proc.pass,
        pecas: this.proc.pecas.map((p) => ({ id: p.id, mat: p.mat, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000, estado: p.estado, tq: Math.round(p.tq * 100) / 100 })) },
    };
  }
  /** Dados que não mudam: catálogo, peças, geometria, exemplos. A tela busca uma vez. */
  static fixos() {
    return { sensores: SENSORES.map((s) => Object.assign({}, s, { faixa: faixaDist(s) })), pecas: PECAS, proc: PROC, saidas: SAIDAS, exemplos: EXEMPLOS.map((e) => ({ id: e.id, nome: e.nome, texto: e.texto })), clp: CLP_REF,
      fundoMm: fisica.FUNDO_MM, capFundoMm: fisica.CAP_FUNDO_MM, fiosFabrica: el.FIOS_FABRICA, entradas: el.ENTRADAS };
  }

  // ---------------------------------------------------------------- comandos da tela
  comando(c) {
    try { return Object.assign({ ok: true }, this.executar(c || {})); }
    catch (e) { return { ok: false, msg: e.message }; }
  }
  estacao(c) {
    const n = Number(c.est) - 1;
    if (!(n >= 0 && n < 4)) throw new Error('estação inválida (use 1 a 4)');
    return n;
  }
  executar(c) {
    switch (c.cmd) {
      case 'fonte': this.fonte.ligada = !!c.ligada; this.mudou(); return {};
      case 'botao': if (c.b === 'b1' || c.b === 'b2') this.botoes[c.b] = !!c.v; return {};
      case 'instalar': {
        const n = this.estacao(c), s = POR_ID[c.id];
        if (!s) throw new Error('modelo de sensor desconhecido');
        this.est[n] = novaInstancia(s); this.fios = this.fios.filter(([a, b]) => !a.startsWith(`s${n + 1}:`) && !b.startsWith(`s${n + 1}:`));
        this.mudou(); return { msg: `${s.fab} ${s.modelo} instalado na estação E${n + 1}. O cabo está solto: falta ligar.` };
      }
      case 'remover': { const n = this.estacao(c); this.est[n] = null; this.limparFiosInvalidos(); this.mudou(); return {}; }
      case 'ajuste': {
        const n = this.estacao(c), e = this.est[n]; if (!e) throw new Error('não há sensor nessa estação');
        const s = POR_ID[e.id], f = faixaDist(s);
        if (c.campo === 'dist') e.dist = lim(c.valor, f.min, f.max);
        else if (c.campo === 'alinh') e.alinh = lim(c.valor, -10, 10);
        else if (c.campo === 'trim') e.trim = lim(c.valor, 0, 1);
        else if (c.campo === 'cap') e.cap = lim(c.valor, 0, 1);
        else if (c.campo === 'dset') e.dset = lim(c.valor, 50, s.dn);
        else if (c.campo === 'modo') e.modo = c.valor === 'D' ? 'D' : 'L';
        else if (c.campo === 'thr') e.fib.thr = Math.round(lim(c.valor, 1, 9999));
        else throw new Error('ajuste desconhecido');
        this.mudou(); return {};
      }
      case 'teach': {
        const n = this.estacao(c), e = this.est[n]; if (!e || POR_ID[e.id].ajuste !== 'teach-turn') throw new Error('esse sensor não tem Teach');
        if (!this.pecaNaEstacao(n)) return { ok: false, msg: 'Coloque uma peça na frente do sensor antes do Teach.' };
        e.dset = lim(Math.round(e.dist + Math.max(15, e.dist * 0.15)), 50, POR_ID[e.id].dn); this.mudou();
        return { msg: `Teach feito: distância de corte em ${e.dset} mm (a peça está a ${e.dist} mm).` };
      }
      case 'tecla': {
        const n = this.estacao(c), e = this.est[n]; if (!e || POR_ID[e.id].ajuste !== 'botoes') throw new Error('esse sensor não tem teclas');
        const s = POR_ID[e.id], f = e.fib;
        const circ = this.circ.sens.find((x) => x.n === n + 1);
        if (!circ || !circ.energ) return { ok: false, msg: 'O amplificador está sem alimentação.' };
        if (c.tecla === 'LD') { e.modo = e.modo === 'L' ? 'D' : 'L'; this.mudou(); return { msg: e.modo === 'L' ? 'Light-ON: saída liga com luz.' : 'Dark-ON: saída liga sem luz.' }; }
        if (c.tecla === 'UP' || c.tecla === 'DOWN') { const p = Math.max(1, Math.round(f.thr * 0.02)); f.thr = Math.round(lim(f.thr + (c.tecla === 'UP' ? p : -p), 1, 9999)); this.mudou(); return {}; }
        if (c.tecla === 'MODE') { f.tune = null; return { msg: 'Ajuste cancelado.' }; }
        if (c.tecla === 'TUNE') {
          const p = this.pecaNaEstacao(n);
          const cru = fisica.nivelFibraCru(s, e, p ? PECA_POR_ID[p.mat] : null) * (circ.emissor ? 1 : 0);
          if (!f.tune) { f.tune = { l1: cru }; return { msg: `1º ponto gravado ${p ? 'com' : 'sem'} peça. Agora ${p ? 'tire' : 'coloque'} a peça e aperte TUNE de novo.` }; }
          const alto = Math.max(cru, f.tune.l1), baixo = Math.min(cru, f.tune.l1); f.tune = null;
          if (alto <= 0 || (alto - baixo) / alto < 0.1) return { ok: false, msg: 'Diferença de luz pequena demais entre os dois pontos: a detecção ficaria instável. Mude a montagem e repita.' };
          f.pot = alto > 8000 ? 8000 / alto : 1;
          f.thr = Math.round(lim((alto + baixo) / 2 * f.pot, 1, 9999)); this.mudou();
          return { msg: `Smart Tuning de 2 pontos concluído: limiar em ${f.thr} (meio do caminho entre ${Math.round(baixo * f.pot)} e ${Math.round(alto * f.pot)}).` };
        }
        throw new Error('tecla desconhecida');
      }
      case 'fio': {
        const ok = el.bornesValidos(this.est, POR_ID);
        if (!ok.has(c.a) || !ok.has(c.b) || c.a === c.b) throw new Error('borne inválido');
        if (this.fios.some(([a, b]) => (a === c.a && b === c.b) || (a === c.b && b === c.a))) return {};
        for (const x of [c.a, c.b]) if (el.ehCaboSensor(x)) this.fios = this.fios.filter(([a, b]) => a !== x && b !== x);   // cada fio do cabo vai a um lugar só
        this.fios.push([c.a, c.b]); this.mudou(); return {};
      }
      case 'plano': {                                                              // a ligação correta deste sensor, sem fazer nada: usada pela ligação guiada
        const n = this.estacao(c), e = this.est[n]; if (!e) throw new Error('não há sensor nessa estação');
        const s = POR_ID[e.id], p = `s${n + 1}:`, semEste = this.fios.filter(([a, b]) => !a.startsWith(p) && !b.startsWith(p));
        const g = el.gabarito(n + 1, s, semEste, null); if (g.erro) return { ok: false, msg: g.erro };
        const tem = (a, b) => semEste.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
        return { plano: { est: n + 1, fios: g.fios.filter(([a, b]) => !tem(a, b)), end: g.end, nomeComum: g.nomeComum, comum: g.comum, npn: s.saida === 'NPN', saida: s.saida, modelo: s.modelo } };
      }
      case 'tirarFio': this.fios = this.fios.filter(([a, b]) => !((a === c.a && b === c.b) || (a === c.b && b === c.a))); this.mudou(); return {};
      case 'fiosFabrica': this.fios = el.FIOS_FABRICA.map((f) => f.slice()); this.mudou(); return { msg: 'Ligação de fábrica: fonte, CLP e botoeiras. Os sensores ficaram desligados.' };
      case 'limparFios': this.fios = []; this.mudou(); return {};
      case 'gabarito': {
        const n = this.estacao(c), e = this.est[n]; if (!e) throw new Error('não há sensor nessa estação');
        const s = POR_ID[e.id], p = `s${n + 1}:`;
        const semEste = this.fios.filter(([a, b]) => !a.startsWith(p) && !b.startsWith(p));
        const k = c.entrada === undefined || c.entrada === null || c.entrada === '' ? null : Number(c.entrada);
        const g = el.gabarito(n + 1, s, semEste, k);
        if (g.erro) return { ok: false, msg: g.erro };
        this.fios = semEste.filter(([a, b]) => !((a === g.comum && (b === 'ps:+' || b === 'ps:-')) || (b === g.comum && (a === 'ps:+' || a === 'ps:-'))) && a !== g.borne && b !== g.borne);
        g.fios.forEach((f) => this.fios.push(f)); this.mudou();
        return { msg: `E${n + 1} ligado: sinal em ${g.end}, comum ${g.nomeComum} no ${g.comumEm === 'ps:+' ? '+24 V' : '0 V'}.`, entrada: g.entrada, end: g.end };
      }
      case 'clp': this.clp.run = !!c.run; this.mudou(); return {};
      case 'programa': this.clp.carregar(c.prog); this.progRev++; this.mudou(); return { progRev: this.progRev };
      case 'exemplo': { const ex = EXEMPLOS.find((x) => x.id === c.id); if (!ex) throw new Error('exemplo desconhecido'); this.clp.carregar(ex.prog); this.progRev++; this.mudou(); return { msg: `Programa "${ex.nome}" carregado.` }; }
      case 'soltar': {
        if (!PECA_POR_ID[c.mat]) throw new Error('peça desconhecida');
        if (!this.entradaLivre()) return { ok: false, msg: 'A entrada da esteira está ocupada. Ligue a esteira ou espere a peça andar.' };
        this.soltar(c.mat); return {};
      }
      case 'auto': {
        this.proc.auto = !!c.ligado;
        if (Array.isArray(c.fila)) { const f = c.fila.filter((m) => PECA_POR_ID[m]); if (f.length) { this.proc.fila = f; this.proc.iFila = 0; } }
        this.mudou(); return {};
      }
      case 'pecaTeste': {
        const n = this.estacao(c); if (!PECA_POR_ID[c.mat]) throw new Error('peça desconhecida');
        const x = PROC.estacoes[n];
        this.proc.pecas = this.proc.pecas.filter((p) => !(p.estado === 'esteira' && Math.abs(p.x - x) < 0.12));
        this.soltar(c.mat, x); return {};
      }
      case 'tirarPecas': this.proc.pecas = []; return {};
      case 'tirarPecaDe': { const n = this.estacao(c), x = PROC.estacoes[n]; this.proc.pecas = this.proc.pecas.filter((p) => !(p.estado === 'esteira' && Math.abs(p.x - x) < 0.12)); return {}; }
      case 'velocidade': this.proc.vref = Math.round(lim(c.valor, PROC.velMin, PROC.velMax) * 1000) / 1000; this.aoGravar(this.paraGravar()); return {};       // em m/s
      case 'zerar': this.proc.sep = {}; this.proc.pass = {}; return {};
      default: throw new Error(`comando desconhecido: ${c.cmd}`);
    }
  }
}

module.exports = { Nucleo, PROC, SAIDAS, faixaDist, novaInstancia };
