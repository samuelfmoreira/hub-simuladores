'use strict';
/**
 * "S7-1200 virtual · Ladder": o painel de treino que dispensa CLP externo. Junta o CLP (clp.js), a parte elétrica
 * (eletrica.js) e a definição do simulador (../clpv-def.js: dispositivos de campo, ligação certa, programas e exercícios).
 *
 *   const c = new ClpVirtual(def, salvos, aoGravar);
 *   c.passo(dt, { tx: { 'LIT-101': 12.3 }, contatos: { B1: true } })    a cada passo da simulação
 *   if (c.ativo) aplicar c.saidas = { cargas: {K1: bool}, rx: {'FY-104': mA}, on, bit(e), num(e) }
 *
 * ativo = true: quem comanda o processo é este CLP. ativo = false: ele roda ao lado e só observa (o CLP externo manda).
 */
const { Clp, ENDS, OPS_CMP, OPS_MAT, LIM, palavraParaMa } = require('./clp');
const el = require('./eletrica');
const copia = (o) => JSON.parse(JSON.stringify(o));
const PASSO = 0.02;

class ClpVirtual {
  constructor(def, salvos, aoGravar) {
    this.def = def; this.disp = def.dispositivos; this.validos = el.bornes(this.disp); this.aoGravar = aoGravar || (() => {});
    const s = salvos && typeof salvos === 'object' ? salvos : {};
    this.fios = Array.isArray(s.fios) ? s.fios.filter((f) => Array.isArray(f) && f.length === 2 && f.every((b) => this.validos.has(b))).map((f) => [f[0], f[1]]) : el.FABRICA.map((f) => [...f]);
    this.nomes = Object.assign({}, def.nomes, s.nomes); this.feitos = Object.assign({}, s.feitos);
    this.ligada = true; this.ativo = false; this.botoes = {}; this.pulso = {}; this.campo = { tx: {}, contatos: {} }; this.acum = 0; this.rev = 1; this.revProg = 1; this.tempoEx = {}; this.tEx = 0;
    try { this.clp = new Clp(s.prog || [], Object.assign({}, def.iniciais, s.iniciais)); } catch (e) { this.clp = new Clp([], def.iniciais); }
    this.saidas = { cargas: {}, rx: {}, on: false }; this.refazer(); this.resolver();
  }
  refazer() { this.diag = el.diagnostico(this.disp, this.fios); this.rev++; }
  mudou() { this.aoGravar(); }
  guardar() { return { fios: this.fios, prog: this.clp.prog, iniciais: this.clp.iniciais, nomes: this.nomes, feitos: this.feitos }; }

  resolver() {
    const fechado = {}; for (const d of this.disp) if (d.tipo === 'contato') { const v = d.painel && !d.externo ? !!this.botoes[d.id] || this.pulso[d.id] > 0 : !!this.campo.contatos[d.id]; fechado[d.id] = d.nf ? !v : v; }
    const C = this.clp; this.r = el.resolver(this.disp, this.fios, { ligada: this.ligada, fechado, tx: this.campo.tx, aq: ENDS.QW.map((e) => (C.on ? palavraParaMa(C.n[e]) : 0)), Q: ENDS.Q.map((e) => C.on && C.b[e]) }); this.fechado = fechado;
  }
  /** campo.contatos[id] = true quando o dispositivo está ATUADO (nível alto, botão apertado): o NF abre, o NA fecha. */
  passo(dt, campo) {
    if (campo) { this.campo.tx = campo.tx || {}; this.campo.contatos = campo.contatos || {}; this.proc = campo.proc; }
    this.acum += dt;
    while (this.acum >= PASSO - 1e-9) {
      this.acum -= PASSO; this.resolver(); const r = this.r; this.clp.passo(PASSO, r.cpuOn, r.di, r.smOn ? r.ai : null);
      for (const k of Object.keys(this.pulso)) if (this.pulso[k] > 0) this.pulso[k]--;
      this.tEx += PASSO; if (this.tEx >= 0.2) { this.exercicios(this.tEx); this.tEx = 0; }
    }
    const C = this.clp; this.saidas = { on: C.on, cargas: this.r.cargas, rx: this.r.rx, bit: (e) => C.on && !!C.b[e], num: (e) => (C.on ? C.n[e] : 0) };
  }
  exercicios(dt) {
    const C = this.clp, x = { diag: this.diag, clp: C, r: this.r, proc: this.proc || {}, ativo: this.ativo, campo: this.campo, fechado: this.fechado, mem: (this.memEx = this.memEx || {}), tem: (t) => C.prog.some((d) => d.out.t === t), usa: (e) => JSON.stringify(C.prog).includes(`"${e}"`), certo: (...ids) => ids.every((i) => this.diag[i] && this.diag[i].nivel === 'ok') };
    for (const ex of this.def.exercicios) {
      if (this.feitos[ex.id]) continue; let v = false; try { v = !!ex.ok(x); } catch (e) { v = false; }
      this.tempoEx[ex.id] = v ? (this.tempoEx[ex.id] || 0) + dt : 0;
      if (v && this.tempoEx[ex.id] >= (ex.seg || 0)) { this.feitos[ex.id] = true; this.mudou(); }
    }
  }

  comando(c) {
    const ok = (msg, x) => ({ ok: true, msg: msg || '', ...x });
    switch (c && c.c) {
      case 'fio': {
        const { a, b } = c; if (!this.validos.has(a) || !this.validos.has(b)) throw new Error('borne desconhecido');
        if (a === b) throw new Error('Escolha dois bornes diferentes.');
        if (this.fios.some((f) => el.mesmo(f, a, b))) throw new Error('Esse fio já existe.');
        if (this.fios.length >= 90) throw new Error('fios demais');
        const cheio = [a, b].find((t) => !/^ps:/.test(t) && this.fios.filter((f) => f.includes(t)).length >= 2); if (cheio) throw new Error('Esse borne já tem dois fios, que é o máximo. Tire um primeiro.');
        this.fios.push([a, b]); this.refazer(); this.resolver(); this.mudou(); return ok(this.r.curto ? 'Curto na fonte! Tire esse fio.' : '');
      }
      case 'tirar': { const n = this.fios.length; this.fios = this.fios.filter((f) => !el.mesmo(f, c.a, c.b)); if (n === this.fios.length) throw new Error('Esse fio não existe.'); this.refazer(); this.mudou(); return ok('Fio retirado.'); }
      case 'gabarito': {
        const d = c.id ? [c.id] : this.disp.map((x) => x.id), novos = this.def.gabarito.filter(([x, y]) => !c.id || d.some((i) => x.startsWith(i + ':') || y.startsWith(i + ':')) || this.fechaLaco(c.id, x, y));
        const nossos = new Set(this.disp.filter((x) => d.includes(x.id)).flatMap(el.bornesDe));
        this.fios = this.fios.filter((f) => !nossos.has(f[0]) && !nossos.has(f[1]));
        if (!c.id) this.fios = [];
        for (const f of [...el.FABRICA, ...novos]) if (!this.fios.some((g) => el.mesmo(g, f[0], f[1]))) this.fios.push([...f]);
        this.refazer(); this.mudou(); return ok(c.id ? `${c.id}: ligação certa montada.` : 'Ligação completa montada.');
      }
      case 'soFabrica': this.fios = el.FABRICA.map((f) => [...f]); this.refazer(); this.mudou(); return ok('Ficaram só a alimentação e os comuns. Os sinais de campo são com você.');
      case 'soltarTudo': this.fios = []; this.refazer(); this.mudou(); return ok('Painel sem nenhum fio: comece pela alimentação da CPU.');
      case 'botao': { const d = this.disp.find((x) => x.id === c.id && x.painel && x.tipo === 'contato'); if (!d) throw new Error('botão desconhecido'); if (d.externo) return ok();                       // o botão é do painel do processo: quem aciona é o simulador (aoComandar)
        if (d.trava) { if (c.v) this.botoes[c.id] = !this.botoes[c.id]; } else { this.botoes[c.id] = !!c.v; if (c.v) this.pulso[c.id] = 4; } return ok(); }
      case 'fonte': this.ligada = !!c.v; return ok(this.ligada ? 'Disjuntor Q1 ligado.' : 'Disjuntor Q1 desligado.');
      case 'run': this.clp.run = !!c.v; return ok(this.clp.run ? 'CPU em RUN.' : 'CPU em STOP.');
      case 'ativo': this.ativo = !!c.v; return ok(this.ativo ? 'O S7-1200 virtual comanda o processo.' : 'O S7-1200 virtual só observa.');
      case 'programa': this.clp.carregar(c.prog); this.revProg++; this.mudou(); return ok('', { revProg: this.revProg });
      case 'exemplo': { const e = this.def.exemplos.find((x) => x.id === c.id); if (!e) throw new Error('programa desconhecido'); this.clp.carregar(copia(e.prog)); if (e.nomes) Object.assign(this.nomes, e.nomes); if (e.iniciais) this.clp.definirIniciais(e.iniciais); this.revProg++; this.mudou(); return ok(`Programa "${e.nome}" carregado.`); }
      case 'valor': { if (!/^M[WD]\d+$/.test(c.e) || !Number.isFinite(Number(c.v))) throw new Error('Digite um número.'); this.clp.definirIniciais({ [c.e]: Number(c.v) }); this.mudou(); return ok(); }
      case 'nome': { const n = String(c.nome || '').replace(/[^\p{L}\p{N}_]/gu, '_').slice(0, 24); if (n) this.nomes[c.e] = n; else delete this.nomes[c.e]; this.rev++; this.mudou(); return ok(); }
      case 'zerarEx': this.feitos = {}; this.tempoEx = {}; this.mudou(); return ok('Exercícios zerados.');
      default: throw new Error('comando desconhecido');
    }
  }
  /** O fio AI n− → 0 V não encosta no transmissor, mas faz parte do laço dele. */
  fechaLaco(id, x, y) { const g = this.def.gabarito.find((f) => f.includes(`${id}:-`) && f.some((b) => /^sm:AI\d\+$/.test(b))); if (!g) return false; const m = g.find((b) => /^sm:AI/.test(b)).replace('+', '-'); return x === m || y === m; }

  fixos() { const f = this.def; return { titulo: f.titulo, texto: f.texto, processo: f.processo, dispositivos: this.disp.map((d) => ({ ...d, bornes: el.bornesDe(d) })), gabarito: f.gabarito, fabrica: el.FABRICA, exemplos: f.exemplos.map(({ id, nome, texto }) => ({ id, nome, texto })), exercicios: f.exercicios.map(({ id, t, txt }) => ({ id, t, txt })), ends: ENDS, cmp: OPS_CMP, mat: OPS_MAT, lim: LIM }; }
  programa() { return { rev: this.revProg, prog: this.clp.prog }; }
  retrato() {
    const r = this.r; return { rev: this.rev, revProg: this.revProg, ativo: this.ativo, ligada: this.ligada, curto: r.curto, sm: r.smOn, avisos: r.avisos, fios: this.fios, diag: this.diag, niveis: r.niveis, laco: r.laco, ai: r.ai, rx: r.rx, cargas: r.cargas, fechado: this.fechado, botoes: this.botoes, clp: this.clp.retrato(), nomes: this.nomes, iniciais: this.clp.iniciais, feitos: this.feitos, vivo: this.def.vivo ? this.def.vivo(this.proc || {}) : [] };
  }
}

/** Rotas HTTP do módulo: /api/clpv/fixos, /programa, /estado, /eventos (SSE, 10 Hz) e /comando. obter(req) devolve o ClpVirtual de quem pediu. */
function criarRotas({ obter, aoComandar }) {
  const telas = new Map();
  setInterval(() => { for (const [res, c] of telas) res.write(`data: ${JSON.stringify(c.retrato())}\n\n`); }, 100).unref();
  const json = (res, o, cod) => { res.writeHead(cod || 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  return function tratar(req, res, url) {
    if (!url.startsWith('/api/clpv/')) return false;
    const c = obter(req), q = url.slice(10); if (!c) { json(res, { ok: false, msg: 'sessão não encontrada' }, 404); return true; }
    if (q === 'fixos') json(res, c.fixos());
    else if (q === 'programa') json(res, c.programa());
    else if (q === 'estado') json(res, c.retrato());
    else if (q === 'eventos') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write(`data: ${JSON.stringify(c.retrato())}\n\n`); telas.set(res, c); req.on('close', () => telas.delete(res)); }
    else if (q === 'comando' && req.method === 'POST') {
      let t = ''; req.on('data', (d) => { t += d; if (t.length > 2e5) req.destroy(); });
      req.on('end', async () => { let r; try { const cmd = JSON.parse(t || '{}'); r = c.comando(cmd); if (aoComandar) await aoComandar(cmd, c, req); } catch (e) { r = { ok: false, msg: e.message }; } json(res, r); });
    } else json(res, { ok: false, msg: 'não encontrado' }, 404);
    return true;
  };
}
module.exports = { ClpVirtual, criarRotas };
