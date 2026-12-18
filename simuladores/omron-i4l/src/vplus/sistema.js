'use strict';
/**
 * Sistema eV+ simulado: tarefas (0 a 27), variáveis, instruções, funções e comandos da janela Monitor.
 * O robô (src/robo.js) e os sinais digitais chegam pelo "host" (o núcleo).
 */
const C = require('../cinematica');
const { VErro, BLOQ, V, compila, lex, P, num } = require('./compilador');
const { ERROS } = require('../robo');

const N_TAREFAS = 28, CICLO = 0.016;
const D = Math.PI / 180;
const fN = (v, d = 3) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(d);
const ehLoc = (v) => v && typeof v === 'object' && (v.t === 'trans' || v.t === 'pp');
function loc(v) { if (!v || v.t !== 'trans') throw new VErro('*Illegal value* (esperava uma location)'); return v; }

class Sistema {
  constructor(host) {
    this.h = host; this.robo = host.robo;
    this.progs = new Map(); this.vars = new Map();
    this.t = 0; this.timers = {}; this.dono = -1;
    this.sw = { 'DRY.RUN': 0, CP: 1, UPPER: 1, MESSAGES: 1 };
    this.par = { 'HAND.TIME': 0.05 };
    this.saida = [];                      // linhas da janela Monitor
    this.eventos = new Array(N_TAREFAS).fill(false);
    this.mv = this.mvPadrao();            // velocidade/aceleração são do robô: valem para todas as tarefas
    this.tarefas = []; for (let n = 0; n < N_TAREFAS; n++) this.tarefas.push(this.nova(n));
    this.destino = null;
  }
  nova(n) { return { n, estado: 0, pilha: [], sono: 0, motivo: '', prog: '', erro: null, mv: this.mv, reacts: new Map(), reacte: null, ultErro: 0, garra: null }; }
  mvPadrao() { return { vel: 100, vel1: null, mmps: null, mmps1: null, acc: 100, dec: 100, dur: 0, dur1: 0, cfg: null }; }
  escreve(txt) { String(txt).split('\n').forEach((l) => this.saida.push(l)); if (this.saida.length > 400) this.saida.splice(0, this.saida.length - 400); this.nSaida = (this.nSaida || 0) + 1; }

  // ---------------------------------------------------------------- programas
  carrega(texto, modulo) {
    const p = compila(texto, INST, FUNS); p.modulo = modulo || 'a.robot';
    if (!p.nome) return p;
    for (const tk of this.tarefas) if (tk.estado === 4 && tk.pilha.some((f) => f.prog.nome === p.nome)) { p.erros.unshift({ linha: 1, msg: `o programa está em execução na tarefa ${tk.n}: aborte antes de alterar` }); return p; }
    this.progs.set(p.nome, p); return p;
  }
  apaga(nome) { for (const tk of this.tarefas) if (tk.pilha.some((f) => f.prog.nome === nome)) { if (tk.estado === 4) return false; this.mata(tk); } return this.progs.delete(nome); }

  // ---------------------------------------------------------------- variáveis
  escopo(f, nome) { return f && f.locais.has(nome) ? f.locais : this.vars; }
  pega(f, nome, chave, inteiro) {
    const e = this.escopo(f, nome); let v = e.get(nome);
    if (inteiro) { if (!v || !v.vet) { v = { vet: true, d: {} }; e.set(nome, v); } return v; }
    if (chave != null) { if (!v || !v.vet) throw new VErro(`*Undefined value* (${nome}[${chave}])`); v = v.d[chave]; }
    else if (v && v.vet) throw new VErro(`*Illegal value* (${nome} é um vetor: use ${nome}[índice])`);
    if (v === undefined) throw new VErro(`*Undefined value* (${nome}${chave != null ? '[' + chave + ']' : ''})`);
    return v;
  }
  poe(f, nome, chave, v) {
    const e = this.escopo(f, nome);
    if (chave == null) { e.set(nome, v); return; }
    let a = e.get(nome); if (!a || !a.vet) { a = { vet: true, d: {} }; e.set(nome, a); }
    a.d[chave] = v;
  }
  compoe(a, b) {
    if (!a || !b || a.t !== 'trans' || b.t !== 'trans') throw new VErro('*Illegal value* (":" só compõe transformações)');
    return C.compor(a, b);
  }

  // ---------------------------------------------------------------- tarefas
  executa(n, nome, args, f0, passo) {
    const tk = this.tarefas[n]; if (!tk) throw new VErro('*Invalid argument* (tarefa de 0 a 27)');
    const prog = this.progs.get(nome); if (!prog) throw new VErro(`*Undefined program or variable name* (${nome})`);
    if (prog.erros.length) throw new VErro(`*Program not executable* (${nome}: linha ${prog.erros[0].linha} ${prog.erros[0].msg})`);
    if (tk.estado === 4) throw new VErro(`*Program already active* (tarefa ${n})`);
    Object.assign(tk, this.nova(n), { estado: 4, prog: nome, passoUnico: !!passo });
    this.eventos[n] = false;
    this.empilha(tk, prog, args || [], f0);
    if (n === 0) { if (this.dono < 0) this.dono = 0; Object.assign(this.mv, { vel: 100, vel1: null, mmps: null, mmps1: null, dur: 0, dur1: 0, cfg: null }); }   // a tarefa 0 já nasce com o robô e com SPEED 100
    return tk;
  }
  empilha(tk, prog, vals, fChamador, refs) {
    if (tk.pilha.length > 60) throw new VErro('*Too many subroutine calls*');
    const f = { prog, pc: 0, locais: new Map(), lacos: {}, refs: [], tk };
    prog.args.forEach((a, i) => { if (vals[i] !== undefined) f.locais.set(a.nome, vals[i]); else f.locais.set(a.nome, undefined); if (refs && refs[i]) f.refs.push({ nome: a.nome, ref: refs[i], fc: fChamador }); });
    tk.pilha.push(f); return f;
  }
  retorna(tk) {
    const f = tk.pilha.pop();
    if (f) for (const r of f.refs) { const v = f.locais.get(r.nome); if (v !== undefined) r.ref.set(this, r.fc, v); }
    if (!tk.pilha.length) this.fim(tk, 1, 'Program completed');
  }
  fim(tk, estado, motivo) {
    tk.estado = estado; tk.motivo = motivo || ''; tk.sono = 0;
    if (this.dono === tk.n) { this.dono = -1; if (estado !== 1) this.robo.mov.parar(0.2); }
  }
  mata(tk) { tk.pilha = []; tk.estado = 0; tk.prog = ''; tk.motivo = ''; tk.erro = null; tk.reacts.clear(); if (this.dono === tk.n) this.dono = -1; }
  aborta(n) { const tk = this.tarefas[n]; if (!tk || tk.estado !== 4) return false; this.fim(tk, 2, 'Aborted'); tk.erro = { cod: -400, msg: '*Aborted*' }; this.escreve(`Program task ${n} stopped at ${this.onde(tk)}`); return true; }
  onde(tk) { const f = tk.pilha[tk.pilha.length - 1]; return f ? `${f.prog.nome}, step ${f.pc + 1}` : tk.prog; }
  falha(tk, e) {
    tk.ultErro = e.cod || -1; tk.ultMsg = e.message;
    if (tk.reacte && !tk.emReacte && this.progs.get(tk.reacte)) {
      tk.emReacte = true; const f = tk.pilha[tk.pilha.length - 1]; if (f) f.pc++;
      try { this.empilha(tk, this.progs.get(tk.reacte), []).reacteFim = true; return; } catch (_) { /* cai para a parada */ }
    }
    tk.erro = { cod: e.cod || 0, msg: e.message }; this.fim(tk, 2, e.message);
    this.escreve(`${e.message}${e.cod ? ' (' + e.cod + ')' : ''}`); this.escreve(`Program task ${tk.n} stopped at ${this.onde(tk)}`);
  }
  /** o robô acusou um erro (E-STOP, motor travado...): a tarefa que comanda o robô para com esse erro */
  erroDoRobo(cod, msg) {
    const tk = this.tarefas[this.dono]; if (!tk || tk.estado !== 4) return;
    if (tk.emMov || this.robo.mov.cur || this.robo.mov.parando) this.falha(tk, new VErro(msg, cod));
  }
  passo(dt) {
    this.t += dt;
    for (const tk of this.tarefas) {
      if (tk.estado !== 4) continue;
      if (tk.sono > 0) { tk.sono -= dt; if (tk.sono > 0) continue; }
      this.roda(tk);
    }
  }
  roda(tk) {
    for (const [s, r] of tk.reacts) {                    // REACT / REACTI
      const on = this.h.sinal(Math.abs(s)) === (s > 0);
      if (on && !r.ant && this.progs.get(r.prog)) { if (r.imediato) { this.robo.mov.parar(0.12); tk.emMov = false; } try { this.empilha(tk, this.progs.get(r.prog), []); } catch (e) { this.falha(tk, e); } }
      r.ant = on;
    }
    let n = 0;
    while (tk.estado === 4 && n++ < 300) {
      const f = tk.pilha[tk.pilha.length - 1];
      if (!f) { this.fim(tk, 1, 'Program completed'); break; }
      const st = f.prog.cod[f.pc];
      if (!st) { if (++f.pc >= f.prog.cod.length) this.retorna(tk); continue; }
      // depuração do ACE: breakpoint (F9) e Step Over (F10)
      const chave = f.prog.nome + ':' + (f.pc + 1);
      if (this.bp && this.bp.has(chave) && tk.bpPulou !== chave) { tk.bpPulou = chave; tk.estado = 2; tk.motivo = 'Breakpoint'; tk.passoSobre = null; this.escreve(`(BREAKPOINT) Program task ${tk.n} stopped at ${f.prog.nome}, step ${f.pc + 1}`); break; }
      if (tk.passoSobre != null && tk.andou && tk.pilha.length <= tk.passoSobre) { tk.passoSobre = null; tk.estado = 2; tk.motivo = 'pausada (passo a passo)'; break; }
      try {
        const r = st.x(this, f, tk);
        if (r === BLOQ) break;
        f.pc++; tk.andou = true; tk.bpPulou = null;
        if (f.reacteFim && tk.pilha.indexOf(f) < 0) tk.emReacte = false;
      } catch (e) {
        if (!e.vplus) { this.falha(tk, new VErro('*Erro interno do simulador* ' + e.message)); break; }
        this.falha(tk, e); if (tk.estado !== 4) break; continue;
      }
      if (tk.passoUnico && tk.estado === 4) { tk.estado = 2; tk.motivo = 'pausada (passo a passo)'; break; }
      if (tk.sono > 0) break;
    }
  }
  /** continua uma tarefa parada (PROCEED), repete a instrução que falhou (RETRY) ou anda um passo */
  continua(n, modo) {
    const tk = this.tarefas[n]; if (!tk || tk.estado !== 2 || !tk.pilha.length) return false;
    if (tk.erro && tk.erro.cod === -400) { /* abortada: continua de onde parou */ }
    tk.erro = null; tk.motivo = ''; tk.estado = 4; tk.passoUnico = modo === 'passo'; tk.passoSobre = modo === 'sobre' ? tk.pilha.length : null; tk.andou = false;
    if (n === 0 && this.dono < 0) this.dono = 0;
    return true;
  }
  linhaAtual(tk) { const f = tk.pilha[tk.pilha.length - 1]; return f ? { prog: f.prog.nome, linha: f.pc + 1 } : null; }

  // ---------------------------------------------------------------- movimento
  podeMover(tk) {
    if (this.dono !== tk.n) throw new VErro('*Robot not attached to this program*');
    const rb = this.robo;
    if (this.h.pend && this.h.pend.modo !== 'comp') throw new VErro('*COMP mode disabled*');
    if (rb.hp !== 2) throw new VErro(ERROS[-604], -604);
    if (!rb.calibrado) throw new VErro('*Robot not calibrated*');
    return !(rb.mov.filaCheia || rb.mov.parando);
  }
  move(tk, alvo, reta) {
    if (!this.podeMover(tk)) return BLOQ;
    const rb = this.robo, mov = rb.mov, m = tk.mv;
    const o = { vel: m.vel1 != null ? m.vel1 : m.vel, mmps: m.vel1 != null ? m.mmps1 : m.mmps, acc: m.acc, dec: m.dec, dur: m.dur1 || m.dur };
    let r;
    if (alvo && alvo.t === 'pp') r = reta ? mov.planLinear(C.direta(rb.M, alvo.j), o) : mov.planJuntas(alvo.j.slice(0, 4), o);
    else {
      const fl = C.compor(loc(alvo), C.inverso(rb.tool));
      if (reta) r = mov.planLinear(fl, o);
      else {
        const q0 = mov.qFinal(), ik = C.inversa(rb.M, fl, m.cfg != null ? m.cfg : q0[1] >= 0, q0, rb.lim);
        r = ik.erro === 'alcance' ? { erro: 'alcance' } : ik.erro ? { erro: 'faixa', junta: ik.junta } : mov.planJuntas(ik.q, o);
      }
    }
    if (r.erro === 'alcance') throw new VErro(ERROS[-610], -610);
    if (r.erro) throw new VErro(`${ERROS[-1002]} ${r.junta}`, -1002);
    if (tk.garra != null) { r.seg.aoIniciar = tk.garra; this.garra(tk.garra); tk.garra = null; }
    mov.enfileira(r.seg); tk.emMov = true; this.destino = alvo; m.vel1 = null; m.mmps1 = null; m.dur1 = 0;
    return undefined;
  }
  garra(abre) {            // sinais configurados no objeto Gripper
    const g = this.h.garra();
    if (abre === 'relax') { [g.abrir, g.fechar].forEach((s) => { if (s > 0) this.h.setSinal(s, false); }); return; }
    const s = abre ? g.abrir : g.fechar; if (s) this.h.setSinal(Math.abs(s), s > 0);
    const o = abre ? g.fechar : g.abrir; if (o > 0 && Math.abs(o) !== Math.abs(s)) this.h.setSinal(o, false);
  }
  finalDoPlano() { return C.compor(C.direta(this.robo.M, this.robo.mov.qFinal()), this.robo.tool); }
  parado(tk) { if (this.robo.mov.ocupado && this.robo.hp === 2) return false; tk.emMov = false; return true; }

  // ---------------------------------------------------------------- janela Monitor
  monitor(linha) {
    linha = String(linha || '').trim(); this.escreve('.' + linha); if (!linha) return;
    try { this.comando(linha); } catch (e) { if (!e.vplus) throw e; this.escreve(e.message + (e.cod ? ` (${e.cod})` : '')); }
  }
  comando(linha) {
    const m = /^([A-Za-z.]+)\s*(.*)$/.exec(linha); if (!m) throw new VErro('*Illegal monitor command*');
    const c = m[1].toUpperCase(), resto = m[2].trim();
    const ab = (nome, min) => c.length >= min && nome.startsWith(c);
    const tarefaDe = (s, pad) => (s === '' ? pad : (Number.isInteger(+s) ? +s : (() => { throw new VErro('*Invalid argument*'); })()));
    if (ab('EXECUTE', 2) || ab('XSTEP', 2)) {
      const mm = /^(?:\/C\s+)?(?:(\d+)\s*,?\s*)?([A-Za-z][\w.]*)\s*(\(.*\))?/i.exec(resto); if (!mm) throw new VErro('*No program specified*');
      const args = mm[3] ? this.avaliaLista(mm[3].slice(1, -1)) : [];
      this.executa(mm[1] != null ? +mm[1] : 0, mm[2].toLowerCase(), args, null, c[0] === 'X'); return;
    }
    if (ab('ABORT', 1)) { if (!this.aborta(tarefaDe(resto, 0))) this.escreve('*Program not executing*'); return; }
    if (ab('KILL', 1)) { const tk = this.tarefas[tarefaDe(resto, 0)]; if (!tk) throw new VErro('*Invalid argument*'); if (tk.estado === 4) throw new VErro('*Program already active* (use ABORT antes)'); this.mata(tk); return; }
    if (ab('PROCEED', 3)) { if (!this.continua(tarefaDe(resto, 0))) this.escreve('*Can\'t proceed*'); return; }
    if (ab('RETRY', 3)) { if (!this.continua(tarefaDe(resto, 0))) this.escreve('*Can\'t proceed*'); return; }
    if (ab('SSTEP', 2)) { if (!this.continua(tarefaDe(resto, 0), 'passo')) this.escreve('*Can\'t proceed*'); return; }
    if (ab('STATUS', 2)) { this.status(); return; }
    if (ab('WHERE', 1)) { this.where(); return; }
    if (ab('HERE', 1)) {
      if (!resto) throw new VErro('*Missing argument*');
      const nome = resto.toLowerCase();
      if (nome[0] === '#') this.vars.set(nome, { t: 'pp', j: this.robo.q.slice() }); else this.vars.set(nome, this.robo.aqui());
      this.escreve(this.fmtLoc(this.vars.get(nome))); return;
    }
    if (c === 'DO') {
      const tk = { n: this.tarefas[0].estado === 4 ? -2 : 0, mv: this.tarefas[0].estado === 4 ? this.mvPadrao() : this.tarefas[0].mv, reacts: new Map(), pilha: [] };
      const prog = compila(`.PROGRAM do.monitor()\n${resto}\n.END`, INST, FUNS);
      if (prog.erros.length) throw new VErro(prog.erros[0].msg);
      const t0 = this.tarefas[0];
      if (t0.estado === 4) { const f = { prog, pc: 1, locais: new Map(), lacos: {}, refs: [], tk }; const r = prog.cod[1].x(this, f, tk); if (r === BLOQ) throw new VErro('*Robot not attached to this program* (a tarefa 0 está ocupada)'); return; }
      this.progs.set('do.monitor', prog); prog.oculto = true; this.executa(0, 'do.monitor', []); return;
    }
    if (ab('SPEED', 2)) { const v = this.avalia(resto.replace(/\bMONITOR\b/i, '')); if (!(v > 0 && v <= 100)) throw new VErro('*Illegal value*'); this.robo.velMonitor = v; return; }
    if (ab('ENABLE', 2) || ab('DISABLE', 3)) { this.chave(resto.toUpperCase(), c[0] === 'E', null, true); return; }
    if (ab('SIGNAL', 2)) { this.avaliaLista(resto).forEach((s) => this.sinalSai(s)); return; }
    if (ab('RESET', 3)) { for (let s = 1; s <= 8; s++) this.h.setSinal(s, false); for (let s = 17; s <= 20; s++) this.h.setSinal(s, false); return; }
    if (c === 'IO') { this.io(); return; }
    if (ab('CALIBRATE', 3)) { this.calibra(); return; }
    if (ab('DIRECTORY', 3)) { for (const p of this.progs.values()) if (!p.oculto) this.escreve(` ${p.nome}${p.erros.length ? '   ?' : ''}`); return; }
    if (ab('LISTP', 5)) { const p = this.progs.get(resto.toLowerCase()); if (!p) throw new VErro('*Undefined program or variable name*'); p.linhas.forEach((l, i) => this.escreve(`${String(i + 1).padStart(4)}  ${l}`)); return; }
    if (ab('LISTR', 5) || ab('LISTL', 5) || ab('LISTS', 5)) {
      const tipo = c[4];
      for (const [k, v] of [...this.vars].sort()) {
        const it = v && v.vet ? Object.entries(v.d).map(([i, x]) => [`${k}[${i}]`, x]) : [[k, v]];
        for (const [nm, x] of it) {
          if (tipo === 'R' && typeof x === 'number') this.escreve(` ${nm.padEnd(22)} ${fN(x, 4)}`);
          else if (tipo === 'S' && typeof x === 'string') this.escreve(` ${nm.padEnd(22)} "${x}"`);
          else if (tipo === 'L' && ehLoc(x)) this.escreve(` ${nm.padEnd(22)} ${this.fmtLoc(x)}`);
        }
      }
      return;
    }
    if (ab('TOOL', 2)) { this.robo.tool = resto ? loc(this.avalia(resto)) : C.NULO(); return; }
    if (c === 'ID') { const K = require('../modelos'); this.escreve(`Software: eV+ ${K.VERSOES.firmware} (simulador didático)`); this.escreve(`Controller: ${K.VERSOES.controlador}`); this.escreve(`Robot 1: ${this.robo.M.nome}  ${this.robo.M.codigo}`); return; }
    if (ab('PARAMETER', 3) || ab('SWITCH', 2)) { Object.entries(c[0] === 'P' ? this.par : this.sw).forEach(([k, v]) => this.escreve(` ${k.padEnd(14)} ${c[0] === 'P' ? v : (v ? 'On' : 'Off')}`)); return; }
    if (ab('ZERO', 4)) throw new VErro('ZERO apagaria toda a memória: no simulador use "Restaurar original" no HUB');
    throw new VErro('*Illegal monitor command*');
  }
  avalia(txt, f) { const p = new P(lex(txt), FUNS); const e = p.expr(); p.termina(); return e(this, f || null); }
  avaliaLista(txt) { const p = new P(lex(txt), FUNS), out = []; while (!p.fim) { out.push(p.expr()(this, null)); if (p.ehOp(',')) p.i++; else break; } p.termina(); return out; }
  fmtLoc(v) { return v.t === 'pp' ? v.j.map((x) => fN(x).padStart(10)).join('') : C.decompor(v).map((x) => fN(x).padStart(10)).join(''); }
  where() {
    const h = this.robo.aqui(), q = this.robo.q;
    this.escreve('         X         Y         Z         y         p         r');
    this.escreve(this.fmtLoc(h));
    this.escreve('        J1        J2        J3        J4');
    this.escreve(q.map((x) => fN(x).padStart(10)).join(''));
  }
  status() {
    const rb = this.robo;
    this.escreve(`Robot status: ${rb.hp === 2 ? 'High power on' : 'High power off'}, ${rb.manual ? 'Manual' : 'Automatic'} mode${rb.emEstop ? ', E-STOP' : ''}`);
    this.escreve(`Monitor speed: ${rb.velMonitor}`);
    this.escreve(' Task   Status                 Program');
    const nomes = { 0: 'Idle', 1: 'Program completed', 2: 'Stopped', 4: 'Program running' };
    for (const tk of this.tarefas) if (tk.estado || tk.prog) this.escreve(`  ${String(tk.n).padStart(2)}    ${(tk.estado === 2 ? (tk.motivo || 'Stopped') : nomes[tk.estado]).padEnd(22)} ${tk.prog}${tk.estado ? ', step ' + ((this.linhaAtual(tk) || {}).linha || '-') : ''}`);
  }
  io() {
    const L = (a, b) => { let s = ''; for (let i = a; i <= b; i++) s += this.h.sinal(i) ? '1' : '0'; return s; };
    this.escreve(` Outputs 0001-0008 (XIO): ${L(1, 8)}    0017-0020 (TIO): ${L(17, 20)}`);
    this.escreve(` Inputs  1001-1012 (XIO): ${L(1001, 1012)}    1017-1021 (TIO): ${L(1017, 1021)}`);
    this.escreve(` Soft    2001-2016: ${L(2001, 2016)}   2033-2048: ${L(2033, 2048)}`);
  }
  sinalSai(s) { num(s); const n = Math.abs(Math.trunc(s)); if (!this.h.setSinal(n, s > 0)) throw new VErro(`*Illegal digital signal* (${n})`); }
  calibra() { const rb = this.robo; if (rb.hp !== 2) throw new VErro(ERROS[-604], -604); if (rb.falha.bateria) throw new VErro('*Encoder Fault* (troque as baterias dos encoders)', -1025); rb.calibrado = true; }
  chave(nome, liga, tk, doMonitor) {
    nome = nome.trim();
    if (nome === 'POWER' || nome === 'PO') {
      if (!liga) { this.robo.desligaHP('DISABLE POWER', 0.3); return undefined; }
      if (this.robo.hp === 2) { if (tk) tk.pediuHP = false; return undefined; }
      if (tk && tk.pediuHP) {                     // dentro de um programa: espera o botão piscante
        if (this.robo.hp === 1) return BLOQ;
        tk.pediuHP = false; if (this.robo.hp !== 2) throw new VErro('*HIGH POWER button not pressed*'); return undefined;
      }
      const r = this.robo.pedeHP(); if (!r.ok) throw new VErro(this.robo.emEstop ? ERROS[-643] : `*Robot power off* (${r.msg})`, this.robo.emEstop ? -643 : -604);
      if (doMonitor) { if (this.robo.hp === 1) this.escreve(r.msg); return undefined; }
      if (tk) { tk.pediuHP = true; return BLOQ; }
      return undefined;
    }
    if (!(nome in this.sw)) throw new VErro(`*Unknown switch* (${nome})`);
    this.sw[nome] = liga ? 1 : 0; return undefined;
  }
  /** retrato das variáveis para a janela Variables */
  listaVars() {
    const out = [];
    for (const [k, v] of [...this.vars].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const um = (nm, x) => { if (x === undefined) return; out.push({ n: nm, t: typeof x === 'number' ? 'real' : typeof x === 'string' ? 'string' : x.t === 'pp' ? 'pp' : 'loc', v: typeof x === 'object' ? (x.t === 'pp' ? x.j : C.decompor(x)).map((y) => +fN(y)) : x }); };
      if (v && v.vet) Object.entries(v.d).forEach(([i, x]) => um(`${k}[${i}]`, x)); else um(k, v);
    }
    return out;
  }
  /** grava uma variável pelo nome com índice opcional (janela Variables) */
  defineVar(nomeCompleto, valor) {
    const m = /^([#$]?[a-z][\w.]*)(?:\[(\d+(?:,\d+)*)\])?$/i.exec(String(nomeCompleto).trim()); if (!m) throw new VErro('*Invalid program or variable name*');
    this.poe(null, m[1].toLowerCase(), m[2] != null ? m[2] : null, valor);
  }
  apagaVar(nomeCompleto) { const m = /^([#$]?[a-z][\w.]*)(?:\[(\d+(?:,\d+)*)\])?$/i.exec(String(nomeCompleto).trim()); if (!m) return; const k = m[1].toLowerCase(); if (m[2] != null) { const a = this.vars.get(k); if (a && a.vet) delete a.d[m[2]]; } else this.vars.delete(k); }
}

// ==================================================================== funções do V+
const FUNS = {
  TRUE: () => -1, ON: () => -1, FALSE: () => 0, OFF: () => 0, PI: () => Math.PI,
  ABS: (r, f, a) => Math.abs(num(a[0])), SQRT: (r, f, a) => { if (a[0] < 0) throw new VErro('*Negative square root*'); return Math.sqrt(num(a[0])); }, SQR: (r, f, a) => num(a[0]) * a[0],
  SIN: (r, f, a) => Math.sin(num(a[0]) * D), COS: (r, f, a) => Math.cos(num(a[0]) * D), TAN: (r, f, a) => Math.tan(num(a[0]) * D),
  ATAN2: (r, f, a) => Math.atan2(num(a[0]), num(a[1])) / D, INT: (r, f, a) => Math.trunc(num(a[0])), FRACT: (r, f, a) => num(a[0]) - Math.trunc(a[0]),
  MAX: (r, f, a) => Math.max(...a.map(num)), MIN: (r, f, a) => Math.min(...a.map(num)), SIGN: (r, f, a) => (num(a[0]) < 0 ? -1 : 1),
  RANDOM: (r) => { r.semente = (((r.semente || 12345) * 1103515245 + 12345) >>> 0) % 2147483648; return r.semente / 2147483648; },
  SIG: (r, f, a) => V(a.every((s) => { num(s); return r.h.sinal(Math.abs(Math.trunc(s))) === (s > 0); })),
  BITS: (r, f, a) => { let v = 0; for (let i = 0; i < (a[1] || 1); i++) if (r.h.sinal(num(a[0]) + i)) v |= (1 << i); return v; },
  TIMER: (r, f, a) => (num(a[0]) > 0 ? r.t - (r.timers[a[0]] || 0) : r.t),
  HERE: (r) => r.robo.aqui(), DEST: (r) => r.finalDoPlano(), NULL: () => C.NULO(), TOOL: (r) => r.robo.tool, BASE: () => C.NULO(),
  TRANS: (r, f, a) => C.T(...[0, 1, 2, 3, 4, 5].map((i) => (a[i] === undefined ? 0 : num(a[i])))),
  SHIFT: (r, f, a) => { const l = loc(a[0]); return Object.assign({}, l, { x: l.x + (a[1] || 0), Y: l.Y + (a[2] || 0), z: l.z + (a[3] || 0) }); },
  INVERSE: (r, f, a) => C.inverso(loc(a[0])),
  RX: (r, f, a) => C.transDeMat({ R: [1, 0, 0, 0, Math.cos(a[0] * D), -Math.sin(a[0] * D), 0, Math.sin(a[0] * D), Math.cos(a[0] * D)], p: [0, 0, 0] }),
  RY: (r, f, a) => C.T(0, 0, 0, 0, num(a[0]), 0), RZ: (r, f, a) => C.T(0, 0, 0, 0, 0, num(a[0])),
  DX: (r, f, a) => loc(a[0]).x, DY: (r, f, a) => loc(a[0]).Y, DZ: (r, f, a) => loc(a[0]).z,
  DISTANCE: (r, f, a) => C.distancia(loc(a[0]), loc(a[1])),
  FRAME: (r, f, a) => {            // origem em a[3]; X de a[0] para a[1]; a[2] define o plano XY
    const o = loc(a[3]), p1 = loc(a[0]), p2 = loc(a[1]), p3 = loc(a[2]);
    const n = (v) => { const m = Math.hypot(...v) || 1; return v.map((x) => x / m); }, cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const X = n([p2.x - p1.x, p2.Y - p1.Y, p2.z - p1.z]), Z = n(cr(X, [p3.x - p1.x, p3.Y - p1.Y, p3.z - p1.z])), Y = cr(Z, X);
    return C.transDeMat({ R: [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], p: [o.x, o.Y, o.z] });
  },
  '#PPOINT': (r, f, a) => ({ t: 'pp', j: [0, 1, 2, 3].map((i) => (a[i] === undefined ? 0 : num(a[i]))) }),
  INRANGE: (r, f, a) => { const ik = C.inversa(r.robo.M, C.compor(loc(a[0]), C.inverso(r.robo.tool)), r.robo.righty(), r.robo.q, r.robo.lim); return ik.erro === 'alcance' ? 1024 : ik.erro ? (1 << (2 * (ik.junta - 1))) : 0; },
  CONFIG: (r) => (r.robo.righty() ? 1 : 0),
  STATE: (r, f, a) => {
    const rb = r.robo, s = num(a[0]);
    if (s === 1) return !rb.ligado ? 0 : rb.emEstop ? 8 : rb.hp !== 2 ? 1 : rb.manual ? 4 : 2;
    if (s === 2) return rb.mov.cur ? (rb.mov.cur.tipo === 'reta' ? 2 : 1) : 0;
    if (s === 3) return rb.manual ? 2 : 0;
    if (s === 4) return rb.emEstop ? 4 : 0;
    if (s === 8) return 1;
    if (s === 9) return rb.mov.restante();
    if (s === 10) return rb.mov.progresso();
    if (s === 13) return 250;
    if (s === 15) return rb.mov.cur ? rb.mov.cur.n : rb.mov.nMov;
    return 0;
  },
  TASK: (r, f, a) => { if (!a.length || a[0] === 0) return f && f.tk ? f.tk.n : 0; const tk = r.tarefas[num(a[1])]; if (!tk) throw new VErro('*Invalid argument*'); return a[0] === 1 ? tk.estado : (tk.estado === 4 ? 1 : 0); },
  STATUS: (r, f, a) => { const p = r.progs.get(String(a[0] || '').toLowerCase()); if (!p) return -2; if (p.erros.length) return -4; return r.tarefas.some((t) => t.estado === 4 && t.pilha.some((x) => x.prog === p)) ? -5 : -1; },
  SWITCH: (r, f, a, cru) => { const n = cru[0][0].u; if (n === 'POWER') return V(r.robo.hp === 2); if (!(n in r.sw)) throw new VErro(`*Unknown switch* (${n})`); return V(r.sw[n]); },
  PARAMETER: (r, f, a, cru) => { const n = cru[0][0].u; if (n === 'NOT.CALIBRATED') return r.robo.calibrado ? 0 : 1; if (!(n in r.par)) throw new VErro(`*Unknown parameter* (${n})`); return r.par[n]; },
  SPEED: (r, f, a) => (a[0] === 1 ? r.robo.velMonitor : f && f.tk ? f.tk.mv.vel : 100), ACCEL: (r, f, a) => (f && f.tk ? (a[0] === 2 ? f.tk.mv.dec : f.tk.mv.acc) : 100),
  ERROR: (r, f, a) => { const tk = a[0] >= 0 ? r.tarefas[a[0]] : (f && f.tk); return tk ? (tk.ultErro || 0) : 0; },
  $ERROR: (r, f, a) => ERROS[num(a[0])] || (r.tarefas.find((t) => t.ultErro === a[0]) || {}).ultMsg || `*Erro ${a[0]}*`,
  DEFINED: (r, f, a, cru) => { try { const p = new P(cru[0], FUNS); const v = p.variavel().get(r, f); return V(v !== undefined); } catch (_) { return 0; } },
  IDENTICAL: (r, f, a) => V(JSON.stringify(a[0]) === JSON.stringify(a[1])),
  LEN: (r, f, a) => String(a[0]).length, ASC: (r, f, a) => (String(a[0]).charCodeAt((a[1] || 1) - 1) || -1), VAL: (r, f, a) => parseFloat(a[0]) || 0,
  $CHR: (r, f, a) => String.fromCharCode(num(a[0])), $MID: (r, f, a) => String(a[0]).substr(num(a[1]) - 1, a[2]), POS: (r, f, a) => String(a[0]).indexOf(String(a[1]), (a[2] || 1) - 1) + 1,
  $ENCODE: (r, f, a) => a.map((x) => (typeof x === 'number' ? fmtNumero(x) : String(x))).join(''),
  $TRUNCATE: (r, f, a) => String(a[0]).replace(/\s+$/, ''),
  'FB.STATE': (r) => r.h.fbEstado(), 'FB.ERROR': () => 1, TPS: () => 1000,
  // lidos da configuração do objeto Gripper do workspace (como faz o template da Omron)
  VPARAMETER: (r, f, a) => { const g = r.h.garra(); return ({ 5511: g.abrir, 5512: g.fechar, 5514: g.entAberta, 5515: g.entFechada })[a[3]] || 0; },
  VLOCATION: (r) => { const g = r.h.garra(); return C.T(g.tool[0], g.tool[1], g.tool[2], 0, 0, g.tool[3] || 0); },
};
FUNS['GET.EVENT'] = (r, f, a) => V(r.eventos[a.length ? num(a[0]) : (f && f.tk ? f.tk.n : 0)]);
function fmtNumero(x) { return Number.isInteger(x) ? String(x) : String(+x.toPrecision(7)); }

// ==================================================================== instruções do V+
const INST = {};
const lista = (p) => { const o = []; if (p.fim || p.ehOp(')') || p.ehOp('=')) return o; for (;;) { o.push(p.expr()); if (p.ehOp(',')) { p.i++; continue; } return o; } };
const sempre = (p) => { if (p.ehKw('ALWAYS')) { p.i++; return true; } return false; };
function defMov(nome, fn) { INST[nome] = (p) => fn(p); }

defMov('MOVE', (p) => { const e = p.expr(); return (r, f, tk) => r.move(tk, e(r, f), false); });
defMov('MOVES', (p) => { const e = p.expr(); return (r, f, tk) => r.move(tk, e(r, f), true); });
INST.MOVET = (p) => { const e = p.expr(); p.come(','); const g = p.expr(); return (r, f, tk) => { tk.garra = g(r, f) !== 0; const x = r.move(tk, e(r, f), false); if (x === BLOQ) tk.garra = null; return x; }; };
INST.MOVEST = (p) => { const e = p.expr(); p.come(','); const g = p.expr(); return (r, f, tk) => { tk.garra = g(r, f) !== 0; const x = r.move(tk, e(r, f), true); if (x === BLOQ) tk.garra = null; return x; }; };
for (const [nome, reta] of [['APPRO', false], ['APPROS', true]]) INST[nome] = (p) => { const e = p.expr(); p.come(','); const d = p.expr(); return (r, f, tk) => { const l = e(r, f); const base = l.t === 'pp' ? C.compor(C.direta(r.robo.M, l.j), r.robo.tool) : loc(l); return r.move(tk, C.compor(base, C.T(0, 0, -num(d(r, f)))), reta); }; };
for (const [nome, reta] of [['DEPART', false], ['DEPARTS', true]]) INST[nome] = (p) => { const d = p.expr(); return (r, f, tk) => { if (!r.podeMover(tk)) return BLOQ; return r.move(tk, C.compor(r.finalDoPlano(), C.T(0, 0, -num(d(r, f)))), reta); }; };
INST.READY = () => (r, f, tk) => r.move(tk, { t: 'pp', j: r.robo.M.pronto.slice() }, false);
INST.DRIVE = (p) => { const a = lista(p); return (r, f, tk) => { if (!r.podeMover(tk)) return BLOQ; const q = r.robo.mov.qFinal(), j = num(a[0](r, f)); if (j < 1 || j > 4) throw new VErro('*Illegal joint number*'); q[j - 1] += num(a[1](r, f)); tk.mv.vel1 = a[2] ? a[2](r, f) : tk.mv.vel; return r.move(tk, { t: 'pp', j: q }, false); }; };
INST.BREAK = () => (r, f, tk) => (r.dono === tk.n && !r.parado(tk) ? BLOQ : undefined);
INST.DELAY = (p) => { const e = p.expr(); return (r, f, tk) => { if (r.dono === tk.n && !r.parado(tk)) return BLOQ; tk.sono = Math.max(0, num(e(r, f))); return undefined; }; };
INST.LEFTY = () => (r, f, tk) => { tk.mv.cfg = false; }; INST.RIGHTY = () => (r, f, tk) => { tk.mv.cfg = true; };
for (const n of ['SINGLE', 'MULTIPLE', 'NULL', 'NONULL', 'CPON', 'CPOFF', 'ABOVE', 'BELOW', 'FLIP', 'NOFLIP']) INST[n] = (p) => { sempre(p); return () => {}; };
INST.COARSE = (p) => { if (!p.fim && !p.ehKw('ALWAYS')) p.expr(); sempre(p); return (r) => { r.robo.fino = false; }; };
INST.FINE = (p) => { if (!p.fim && !p.ehKw('ALWAYS')) p.expr(); sempre(p); return (r) => { r.robo.fino = true; }; };
INST.SPEED = (p) => {
  const e = p.expr(); let un = '';
  if (p.ehKw('MMPS') || p.ehKw('IPS') || p.ehKw('MONITOR')) { un = p.olha().u; p.i++; }
  const s = sempre(p);
  return (r, f, tk) => {
    let v = num(e(r, f)); if (v <= 0) throw new VErro('*Illegal value*');
    if (un === 'MONITOR') { if (v > 100) throw new VErro('*Illegal value*'); r.robo.velMonitor = v; return; }
    if (un === 'IPS') v *= 25.4;
    const m = tk.mv;
    if (un) { if (s) { m.mmps = v; m.vel = 100; } m.mmps1 = v; m.vel1 = 100; } else { if (s) { m.vel = v; m.mmps = null; } m.vel1 = v; m.mmps1 = null; }
  };
};
INST.ACCEL = (p) => { if (p.ehOp('(')) { p.i++; p.expr(); p.come(')'); } const a = lista(p); return (r, f, tk) => { const x = a[0] ? num(a[0](r, f)) : tk.mv.acc; const y = a[1] ? num(a[1](r, f)) : x; if (x <= 0 || y <= 0) throw new VErro('*Illegal value*'); tk.mv.acc = x; tk.mv.dec = y; }; };
INST.DURATION = (p) => { const e = p.expr(); const s = sempre(p); return (r, f, tk) => { const v = Math.max(0, num(e(r, f))); if (s) tk.mv.dur = v; tk.mv.dur1 = v; }; };
INST.TOOL = (p) => { const e = p.fim ? null : p.expr(); return (r, f, tk) => { if (r.dono === tk.n && !r.parado(tk)) return BLOQ; r.robo.tool = e ? loc(e(r, f)) : C.NULO(); return undefined; }; };
INST.BASE = (p) => { lista(p); return () => {}; };
INST.SET = (p) => { const v = p.variavel(); p.come('='); const e = p.expr(); return (r, f) => { const x = e(r, f); if (!ehLoc(x)) throw new VErro('*Illegal assignment* (SET é para locations)'); v.set(r, f, x.t === 'pp' ? { t: 'pp', j: x.j.slice() } : Object.assign({}, x)); }; };
INST.HERE = (p) => { const v = p.variavel(); return (r, f) => v.set(r, f, v.nome[0] === '#' ? { t: 'pp', j: r.robo.q.slice() } : r.robo.aqui()); };
INST.DECOMPOSE = (p) => { const v = p.variavel(); p.come('='); const e = p.expr(); return (r, f) => { const x = e(r, f); const vals = x.t === 'pp' ? x.j : C.decompor(loc(x)); const a = r.pega(f, v.nome, null, true); vals.forEach((val, i) => { a.d[i] = val; }); }; };
for (const [nome, abre, ja] of [['OPEN', true, 0], ['CLOSE', false, 0], ['RELAX', 'relax', 0], ['OPENI', true, 1], ['CLOSEI', false, 1], ['RELAXI', 'relax', 1]]) INST[nome] = () => (r, f, tk) => { if (!ja) { tk.garra = abre; return undefined; } if (r.dono === tk.n && !r.parado(tk)) return BLOQ; r.garra(abre); tk.sono = r.par['HAND.TIME']; return undefined; };
INST.SIGNAL = (p) => { const a = lista(p); return (r, f) => a.forEach((e) => r.sinalSai(e(r, f))); };
INST.BITS = (p) => { const a = lista(p); p.come('='); const e = p.expr(); return (r, f) => { const ini = num(a[0](r, f)), n = a[1] ? a[1](r, f) : 1, v = e(r, f); for (let i = 0; i < n; i++) r.sinalSai((v >> i) & 1 ? ini + i : -(ini + i)); }; };
INST.TIMER = (p) => { const n = p.expr(); p.come('='); const e = p.expr(); return (r, f) => { r.timers[num(n(r, f))] = r.t - num(e(r, f)); }; };
INST.WAIT = (p) => { if (p.fim) return (r, f, tk) => { tk.sono = CICLO; }; const e = p.expr(); return (r, f) => (e(r, f) !== 0 ? undefined : BLOQ); };
INST['WAIT.EVENT'] = (p) => { let m = null, t = null; if (!p.fim && !p.ehOp(',')) m = p.expr(); if (p.ehOp(',')) { p.i++; t = p.expr(); } return (r, f, tk) => { if (t) { tk.sono = Math.max(CICLO / 8, num(t(r, f))); return undefined; } if (r.eventos[tk.n]) return undefined; return BLOQ; }; };
INST.RELEASE = (p) => { lista(p); return (r, f, tk) => { tk.sono = 0.001; }; };
INST['SET.EVENT'] = (p) => { const a = lista(p); return (r, f, tk) => { r.eventos[a[0] ? num(a[0](r, f)) : tk.n] = true; }; };
INST['CLEAR.EVENT'] = (p) => { const a = lista(p); return (r, f, tk) => { r.eventos[a[0] ? num(a[0](r, f)) : tk.n] = false; }; };
INST.CALL = (p) => {
  const n = p.olha(); if (!n || n.t !== 'id') throw new VErro('*Missing argument*'); p.i++; const nome = n.v; const args = [], refs = [];
  if (p.ehOp('(')) { p.i++; while (!p.ehOp(')')) { if (p.ehOp(',')) { args.push(null); refs.push(null); p.i++; continue; } const ini = p.i; let ref = null;
    if (p.olha().t === 'id' && !FUNS[p.olha().u] && (p.ehOp(',', 1) || p.ehOp(')', 1) || (p.ehOp('[', 1) && p.ehOp(']', 2)))) { ref = p.variavel(); args.push(ref.inteiro ? ref.get : ((r, f) => { try { return ref.get(r, f); } catch (_) { return undefined; } })); refs.push(ref.inteiro ? null : ref); }
    else { p.i = ini; args.push(p.expr()); refs.push(null); }
    if (p.ehOp(',')) p.i++; else if (!p.ehOp(')')) throw new VErro('*Missing parenthesis*'); } p.i++; }
  return (r, f, tk) => { const prog = r.progs.get(nome); if (!prog) throw new VErro(`*Undefined program or variable name* (${nome})`); if (prog.erros.length) throw new VErro(`*Program not executable* (${nome})`); if (tk.n < 0) throw new VErro('CALL não é aceito no DO com a tarefa 0 ocupada'); r.empilha(tk, prog, args.map((a) => (a ? a(r, f) : undefined)), f, refs); };
};
INST.RETURN = () => (r, f, tk) => r.retorna(tk);
INST.HALT = () => (r, f, tk) => { r.escreve('(HALTED)'); r.fim(tk, 2, 'Halted'); r.mata(tk); tk.estado = 1; tk.motivo = 'Halted'; };
INST.STOP = () => (r, f, tk) => { r.fim(tk, 1, 'Program completed'); tk.pilha = []; };
INST.PAUSE = () => (r, f, tk) => { f.pc++; tk.estado = 2; tk.motivo = 'Paused'; r.escreve(`(PAUSED) Program task ${tk.n} stopped at ${r.onde(tk)}`); f.pc--; };
INST.EXECUTE = (p) => {
  let t = null;
  if (p.olha() && (p.olha().t === 'num' || p.ehOp('(') || (p.olha().t === 'id' && p.olha(1) && p.olha(1).t === 'id'))) { t = p.prim(); if (p.ehOp(',')) p.i++; }
  const n = p.olha(); if (!n || n.t !== 'id') throw new VErro('*No program specified*'); p.i++; const nome = n.v; let args = [];
  if (p.ehOp('(')) { p.i++; while (!p.ehOp(')')) { args.push(p.expr()); if (p.ehOp(',')) p.i++; } p.i++; }
  if (p.ehOp(',')) { p.i++; lista(p); }
  return (r, f) => {
    const n = t ? num(t(r, f)) : 0, alvo = r.tarefas[n];
    // (simulador) tarefa parada pelo depurador (breakpoint ou passo a passo): quem manda EXECUTE nela espera, para o
    // rob.monitor do template não reiniciar o rob.main no meio de uma depuração; quando ela volta a rodar, o EXECUTE é dispensado
    if (alvo && alvo.estado === 2 && /^(Breakpoint|pausada \(passo a passo\))$/.test(alvo.motivo)) { f.esperaDepura = true; return BLOQ; }
    if (f.esperaDepura) { f.esperaDepura = false; if (alvo && alvo.estado === 4) return undefined; }
    r.executa(n, nome, args.map((a) => a(r, f)), f); return undefined;
  };
};
INST.ABORT = (p) => { const a = lista(p); return (r, f, tk) => { r.aborta(a[0] ? num(a[0](r, f)) : 0); }; };
INST.KILL = (p) => { const a = lista(p); return (r, f) => { const t = r.tarefas[a[0] ? num(a[0](r, f)) : 0]; if (t && t.estado !== 4) r.mata(t); }; };
INST.ATTACH = (p) => { if (p.ehOp('(')) { p.i++; lista(p); p.come(')'); } if (p.ehOp(',')) { p.i++; lista(p); } return (r, f, tk) => { if (r.dono === tk.n) return undefined; if (r.dono >= 0 && r.tarefas[r.dono].estado === 4) return BLOQ; r.dono = tk.n; return undefined; }; };
INST.DETACH = (p) => { if (p.ehOp('(')) { p.i++; lista(p); p.come(')'); } return (r, f, tk) => { if (r.dono === tk.n) { if (!r.parado(tk)) return BLOQ; r.dono = -1; } return undefined; }; };
INST.ENABLE = (p) => { const n = p.olha(); p.i++; return (r, f, tk) => r.chave(n.u, true, tk); };
INST.DISABLE = (p) => { const n = p.olha(); p.i++; return (r, f, tk) => r.chave(n.u, false, tk); };
INST.CALIBRATE = (p) => { lista(p); return (r) => r.calibra(); };
INST.PARAMETER = (p) => { const n = p.olha(); p.i++; p.come('='); const e = p.expr(); return (r, f) => { r.par[n.u] = num(e(r, f)); }; };
INST.REACT = (p) => { const s = p.expr(); p.come(','); const n = p.olha(); p.i++; if (p.ehOp(',')) { p.i++; lista(p); } return (r, f, tk) => { const x = num(s(r, f)); tk.reacts.set(x, { prog: n.v, imediato: false, ant: r.h.sinal(Math.abs(x)) === (x > 0) }); }; };
INST.REACTI = (p) => { const s = p.expr(); p.come(','); const n = p.olha(); p.i++; if (p.ehOp(',')) { p.i++; lista(p); } return (r, f, tk) => { const x = num(s(r, f)); tk.reacts.set(x, { prog: n.v, imediato: true, ant: r.h.sinal(Math.abs(x)) === (x > 0) }); }; };
INST.IGNORE = (p) => { const s = p.expr(); sempre(p); return (r, f, tk) => { const x = num(s(r, f)); tk.reacts.delete(x); tk.reacts.delete(-x); }; };
INST.REACTE = (p) => { const n = p.fim ? null : p.olha(); if (n) p.i++; return (r, f, tk) => { tk.reacte = n ? n.v : null; }; };
for (const n of ['AUTO', 'LOCAL', 'GLOBAL']) INST[n] = (p) => {
  const nomes = []; if (p.ehKw('REAL') || p.ehKw('DOUBLE') || p.ehKw('LOC')) p.i++;
  while (!p.fim) { const t = p.olha(); if (t.t !== 'id') throw new VErro('*Invalid program or variable name*'); p.i++; let vet = false; if (p.ehOp('[')) { while (!p.ehOp(']')) p.i++; p.i++; vet = true; } nomes.push({ nome: t.v, vet }); if (p.ehOp(',')) p.i++; }
  if (n === 'GLOBAL') return () => {};
  return (r, f) => { for (const v of nomes) if (!f.locais.has(v.nome)) f.locais.set(v.nome, v.vet ? { vet: true, d: {} } : (n === 'AUTO' ? undefined : (v.nome[0] === '$' ? '' : 0))); };
};
INST.TYPE = (p) => {
  const itens = [];
  while (!p.fim) {
    if (p.ehOp('/')) { p.i++; const t = p.olha(); if (!t || t.t !== 'id') throw new VErro('*Invalid format specifier*'); p.i++; itens.push({ f: t.u }); }
    else itens.push({ e: p.expr() });
    if (p.ehOp(',')) p.i++; else break;
  }
  return (r, f) => {
    let s = '', fm = null, semNL = false;
    for (const it of itens) {
      if (it.f) { const m = /^([A-Z])(\d*)(?:\.(\d+))?$/.exec(it.f) || []; if (m[1] === 'C') s += '\n'.repeat(+m[2] || 1); else if (m[1] === 'S') semNL = true; else if (m[1] === 'X') s += ' '.repeat(+m[2] || 1); else if ('FID'.includes(m[1] || '?')) fm = m; continue; }
      const v = it.e(r, f);
      if (typeof v === 'number') { if (fm && fm[1] === 'F') s += v.toFixed(+fm[3] || 0).padStart(+fm[2] || 0); else if (fm && fm[1] === 'I') s += String(Math.round(v)).padStart(+fm[2] || 0); else s += fmtNumero(v); }
      else if (typeof v === 'string') s += v; else if (ehLoc(v)) s += r.fmtLoc(v); else throw new VErro('*Undefined value*');
    }
    if (s.endsWith('\n')) s = s.slice(0, -1);
    r.escreve(s);
  };
};
INST.MC = (p) => { const resto = p.tk.slice(p.i); p.i = p.tk.length; return (r) => { r.escreve('MC não é aceito no simulador'); void resto; }; };

module.exports = { Sistema, INST, FUNS, N_TAREFAS };
