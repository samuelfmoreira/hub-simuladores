'use strict';
/**
 * Compilador de eV+ (subconjunto usado nos cursos Omron Nível 1 e 2): transforma cada linha do programa em uma
 * função pronta para executar. Sem dependências. Veja a lista do que é aceito em GUIA.md.
 */
class VErro extends Error { constructor(msg, cod) { super(msg); this.cod = cod || 0; this.vplus = true; } }
const BLOQ = Symbol('bloqueia');           // a instrução não terminou: tentar de novo no próximo ciclo
const V = (b) => (b ? -1 : 0);              // TRUE = -1, FALSE = 0 no V+

// ------------------------------------------------------------------ léxico
function lex(src) {
  const tk = []; let i = 0; const n = src.length;
  const ehId = (c) => /[A-Za-z0-9._]/.test(c);
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === ';') break;
    if (c === '"') { let j = i + 1; while (j < n && src[j] !== '"') j++; if (j >= n) throw new VErro('*Unmatched quotes*'); tk.push({ t: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue; }
    if (c === '^') {
      let j = i + 1, base = 8; const b = (src[j] || '').toUpperCase();
      if (b === 'B') { base = 2; j++; } else if (b === 'H') { base = 16; j++; } else if (b === 'D') { base = 10; j++; }
      let k = j; while (k < n && /[0-9A-Fa-f]/.test(src[k])) k++;
      const v = parseInt(src.slice(j, k), base); if (isNaN(v)) throw new VErro('*Invalid number format*');
      tk.push({ t: 'num', v }); i = k; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(\d+\.?\d*|\.\d+)([Ee][+-]?\d+)?/.exec(src.slice(i));
      tk.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue;
    }
    if (/[A-Za-z$#]/.test(c) || (c === '.' && /[A-Za-z]/.test(src[i + 1] || ''))) {
      let j = i + 1; while (j < n && ehId(src[j])) j++;
      const txt = src.slice(i, j); tk.push({ t: 'id', v: txt.toLowerCase(), u: txt.toUpperCase() }); i = j; continue;
    }
    const d = src.substr(i, 2);
    if (d === '==' || d === '<>' || d === '<=' || d === '>=') { tk.push({ t: 'op', v: d }); i += 2; continue; }
    if ('+-*/()[],:=<>'.includes(c)) { tk.push({ t: 'op', v: c }); i++; continue; }
    throw new VErro(`*Unexpected text at end of line* (${c})`);
  }
  return tk;
}

// ------------------------------------------------------------------ expressões
const FUN0 = new Set(['HERE', 'DEST', 'TRUE', 'FALSE', 'ON', 'OFF', 'PI', 'NULL', 'TOOL', 'FB.STATE', 'TPS', 'BASE']);
const CRUAS = new Set(['SWITCH', 'PARAMETER', 'DEFINED']);
class P {
  constructor(tk, funs) { this.tk = tk; this.i = 0; this.funs = funs; }
  get fim() { return this.i >= this.tk.length; }
  olha(k = 0) { return this.tk[this.i + k]; }
  ehOp(v, k = 0) { const t = this.tk[this.i + k]; return !!t && t.t === 'op' && t.v === v; }
  ehKw(u, k = 0) { const t = this.tk[this.i + k]; return !!t && t.t === 'id' && t.u === u; }
  come(v) { if (!this.ehOp(v)) throw new VErro(`*Unexpected text at end of line* (esperava "${v}")`); this.i++; }
  comeKw(u) { if (!this.ehKw(u)) throw new VErro(`*Missing argument* (esperava ${u})`); this.i++; }
  termina() { if (!this.fim) throw new VErro(`*Unexpected text at end of line* (${this.olha().u || this.olha().v})`); }

  expr(semDoisPontos) { this.sdp = semDoisPontos; const e = this.ou(); return e; }
  ou() { let a = this.e(); for (;;) { if (this.ehKw('OR')) { this.i++; const x = a, b = this.e(); a = (r, f) => V(x(r, f) !== 0 || b(r, f) !== 0); } else if (this.ehKw('XOR')) { this.i++; const x = a, b = this.e(); a = (r, f) => V((x(r, f) !== 0) !== (b(r, f) !== 0)); } else return a; } }
  e() { let a = this.bou(); while (this.ehKw('AND')) { this.i++; const x = a, b = this.bou(); a = (r, f) => V(x(r, f) !== 0 && b(r, f) !== 0); } return a; }
  bou() { let a = this.be(); for (;;) { if (this.ehKw('BOR')) { this.i++; const x = a, b = this.be(); a = (r, f) => (x(r, f) | b(r, f)); } else if (this.ehKw('BXOR')) { this.i++; const x = a, b = this.be(); a = (r, f) => (x(r, f) ^ b(r, f)); } else return a; } }
  be() { let a = this.rel(); while (this.ehKw('BAND')) { this.i++; const x = a, b = this.rel(); a = (r, f) => (x(r, f) & b(r, f)); } return a; }
  rel() {
    let a = this.soma();
    for (;;) {
      const t = this.olha(); if (!t || t.t !== 'op' || !['==', '<>', '<', '>', '<=', '>='].includes(t.v)) return a;
      this.i++; const x = a, b = this.soma(), o = t.v;
      a = (r, f) => { const p = x(r, f), q = b(r, f); return V(o === '==' ? p === q : o === '<>' ? p !== q : o === '<' ? p < q : o === '>' ? p > q : o === '<=' ? p <= q : p >= q); };
    }
  }
  soma() {
    let a = this.mod();
    for (;;) {
      if (this.ehOp('+')) { this.i++; const x = a, b = this.mod(); a = (r, f) => { const p = x(r, f), q = b(r, f); if (typeof p !== typeof q) throw new VErro('*Illegal value*'); return p + q; }; }
      else if (this.ehOp('-')) { this.i++; const x = a, b = this.mod(); a = (r, f) => num(x(r, f)) - num(b(r, f)); }
      else return a;
    }
  }
  mod() { let a = this.mult(); while (this.ehKw('MOD')) { this.i++; const x = a, b = this.mult(); a = (r, f) => { const q = num(b(r, f)); if (!q) throw new VErro('*Divide by zero*'); return num(x(r, f)) % q; }; } return a; }
  mult() {
    let a = this.un();
    for (;;) {
      if (this.ehOp('*')) { this.i++; const x = a, b = this.un(); a = (r, f) => num(x(r, f)) * num(b(r, f)); }
      else if (this.ehOp('/')) { this.i++; const x = a, b = this.un(); a = (r, f) => { const q = num(b(r, f)); if (!q) throw new VErro('*Divide by zero*'); return num(x(r, f)) / q; }; }
      else return a;
    }
  }
  un() {
    if (this.ehOp('-')) { this.i++; const x = this.un(); return (r, f) => -num(x(r, f)); }
    if (this.ehOp('+')) { this.i++; return this.un(); }
    if (this.ehKw('NOT')) { this.i++; const x = this.un(); return (r, f) => V(x(r, f) === 0); }
    if (this.ehKw('COM')) { this.i++; const x = this.un(); return (r, f) => ~x(r, f); }
    return this.comp();
  }
  comp() {                                    // location composta a:b:c
    let a = this.prim();
    while (!this.sdp && this.ehOp(':')) { this.i++; const x = a, b = this.prim(); a = (r, f) => r.compoe(x(r, f), b(r, f)); }
    return a;
  }
  prim() {
    const t = this.olha(); if (!t) throw new VErro('*Missing argument*');
    if (t.t === 'num') { this.i++; const v = t.v; return () => v; }
    if (t.t === 'str') { this.i++; const v = t.v; return () => v; }
    if (t.t === 'op' && t.v === '(') { this.i++; const s = this.sdp; this.sdp = false; const e = this.ou(); this.sdp = s; this.come(')'); return e; }
    if (t.t === 'id') {
      const F = this.funs[t.u];
      if (F && (this.ehOp('(', 1) || FUN0.has(t.u))) {
        this.i++; const args = [], crus = []; let by = -1;
        if (this.ehOp('(')) {
          this.i++; const s = this.sdp; this.sdp = false;
          while (!this.ehOp(')')) {
            const ini = this.i;
            if (this.ehOp(',')) { args.push(null); crus.push(null); this.i++; continue; }
            args.push(this.ou()); crus.push(this.tk.slice(ini, this.i));
            if (this.ehKw('BY')) { by = args.length; this.i++; continue; }
            if (this.ehOp(',')) this.i++; else if (!this.ehOp(')')) throw new VErro('*Missing parenthesis*');
          }
          this.i++; this.sdp = s;
        }
        const nome = t.u;
        if (CRUAS.has(nome)) return (r, f) => F(r, f, [], crus, nome);      // o argumento é um nome, não um valor
        return (r, f) => F(r, f, args.map((a) => (a ? a(r, f) : undefined)), crus, nome);
      }
      return this.variavel().get;
    }
    throw new VErro(`*Unexpected text at end of line* (${t.v})`);
  }
  /** variável (com índices): devolve { nome, get, set, vetorInteiro } */
  variavel() {
    const t = this.olha(); if (!t || t.t !== 'id') throw new VErro('*Missing argument* (variável)');
    if (/^[0-9.]/.test(t.v)) throw new VErro('*Invalid variable name*');
    this.i++; const nome = t.v; let idx = null, inteiro = false;
    if (this.ehOp('[')) {
      this.i++; idx = []; const s = this.sdp; this.sdp = false;
      if (this.ehOp(']')) inteiro = true;
      else for (;;) { idx.push(this.ou()); if (this.ehOp(',')) { this.i++; continue; } break; }
      this.come(']'); this.sdp = s;
    }
    const chave = (r, f) => (idx ? idx.map((e) => { const v = e(r, f); if (typeof v !== 'number' || v < 0) throw new VErro('*Illegal array index*'); return Math.trunc(v); }).join(',') : null);
    return {
      nome, inteiro, temIdx: !!idx,
      get: (r, f) => r.pega(f, nome, idx && !inteiro ? chave(r, f) : null, inteiro),
      set: (r, f, v) => r.poe(f, nome, idx && !inteiro ? chave(r, f) : null, v),
    };
  }
}
function num(v) { if (typeof v !== 'number') throw new VErro('*Illegal value*'); return v; }

// ------------------------------------------------------------------ instruções
/** compila o texto de um programa. Devolve { nome, args, cod, erros, rotulos, nLinhas } */
function compila(texto, INST, FUNS) {
  const linhas = texto.replace(/\r/g, '').split('\n');
  const prog = { nome: '', args: [], cod: [], erros: [], rotulos: {}, linhas, texto };
  const pilha = [];
  linhas.forEach((bruta, li) => {
    let st = null;
    try {
      const tk = lex(bruta);
      if (!tk.length) { prog.cod.push(null); return; }
      const p = new P(tk, FUNS);
      if (tk[0].t === 'id' && tk[0].u === '.PROGRAM') {
        p.i++; const n = p.olha(); if (!n || n.t !== 'id') throw new VErro('*Invalid program or variable name*');
        prog.nome = n.v; p.i++;
        if (p.ehOp('(')) { p.i++; while (!p.ehOp(')')) { const a = p.olha(); if (!a || a.t !== 'id') throw new VErro('*Invalid argument*'); p.i++; let vet = false; if (p.ehOp('[')) { p.i++; p.come(']'); vet = true; } prog.args.push({ nome: a.v, vet }); if (p.ehOp(',')) p.i++; } p.i++; }
        prog.cod.push(null); return;
      }
      if (tk[0].t === 'id' && tk[0].u === '.END') { prog.cod.push({ k: 'fim', x: (r, f, t) => r.retorna(t) }); return; }
      if (tk[0].t === 'num' && tk.length >= 1 && Number.isInteger(tk[0].v)) { prog.rotulos[tk[0].v] = li; p.i++; if (p.fim) { prog.cod.push(null); return; } }
      st = instrucao(p, INST, li);
      if (!st.livre) p.termina();
    } catch (e) {
      if (!e.vplus) throw e;
      prog.erros.push({ linha: li + 1, msg: e.message });
      st = { k: 'erro', x: () => { throw new VErro(e.message); } };
    }
    st.li = li; prog.cod.push(st);
  });
  // estruturas de controle
  const err = (li, msg) => prog.erros.push({ linha: li + 1, msg });
  prog.cod.forEach((s, li) => {
    if (!s) return;
    const topo = pilha[pilha.length - 1];
    switch (s.k) {
      case 'if': case 'while': case 'for': case 'do': case 'case': pilha.push({ s, li, valores: [], saidas: [] }); break;
      case 'else': if (!topo || topo.s.k !== 'if') { err(li, '*Control structure error*'); break; } topo.senao = li; topo.elseSt = s; break;
      case 'value': case 'any': if (!topo || topo.s.k !== 'case') { err(li, '*Control structure error*'); break; } topo.valores.push({ li, s }); break;
      case 'until': { if (!topo || topo.s.k !== 'do') { err(li, '*Control structure error*'); break; } pilha.pop(); s.volta = topo.li + 1; topo.saidas.forEach((x) => { x.s.alvo = x.next ? li : li + 1; }); break; }
      case 'exit': case 'next': {
        let lp = null; for (let k = pilha.length - 1, c = s.niv || 1; k >= 0; k--) if (['while', 'for', 'do'].includes(pilha[k].s.k) && --c === 0) { lp = pilha[k]; break; }
        if (!lp) err(li, '*Control structure error*'); else lp.saidas.push({ s, next: s.k === 'next' }); break;
      }
      case 'end': {
        if (!topo || topo.s.k === 'do') { err(li, '*Control structure error*'); break; }
        pilha.pop(); const a = topo.s; s.de = a.k;
        if (a.k === 'if') { a.falso = topo.senao != null ? topo.senao + 1 : li + 1; if (topo.elseSt) topo.elseSt.alvo = li + 1; }
        else if (a.k === 'while') { a.falso = li + 1; s.volta = topo.li; }
        else if (a.k === 'for') { a.falso = li + 1; s.forSt = a; s.volta = topo.li + 1; }
        else if (a.k === 'case') { a.clausulas = topo.valores.map((v) => ({ li: v.li, testes: v.s.testes, any: v.s.k === 'any' })); a.falso = li + 1; topo.valores.forEach((v) => { v.s.alvo = li + 1; }); }
        topo.saidas.forEach((x) => { x.s.alvo = x.next ? li : li + 1; });
        break;
      }
      default:
    }
  });
  pilha.forEach((t) => err(t.li, '*Control structure error* (falta END/UNTIL)'));
  prog.cod.forEach((s, li) => { if (s && s.rotulo != null && prog.rotulos[s.rotulo] == null) err(li, `*Undefined label* ${s.rotulo}`); });
  if (!prog.nome) prog.erros.unshift({ linha: 1, msg: 'falta a linha .PROGRAM nome()' });
  return prog;
}

function instrucao(p, INST, li) {
  const t = p.olha();
  if (t.t !== 'id') throw new VErro('*Unknown instruction*');
  const u = t.u;
  // --- controle de fluxo
  if (u === 'IF') {
    p.i++; const c = p.expr();
    if (p.ehKw('GOTO')) { p.i++; const r = p.olha(); if (!r || r.t !== 'num') throw new VErro('*Missing argument*'); p.i++; const rot = r.v; return { k: 'ifgoto', rotulo: rot, x: (rt, f) => { if (c(rt, f) !== 0) f.pc = f.prog.rotulos[rot] - 1; } }; }
    p.comeKw('THEN'); const s = { k: 'if' }; s.x = (rt, f) => { if (c(rt, f) === 0) f.pc = s.falso - 1; }; return s;
  }
  if (u === 'ELSE') { p.i++; const s = { k: 'else' }; s.x = (rt, f) => { f.pc = s.alvo - 1; }; return s; }
  if (u === 'END') { p.i++; const s = { k: 'end' }; s.x = (rt, f) => { if (s.de === 'while') f.pc = s.volta - 1; else if (s.de === 'for') { if (s.forSt.avanca(rt, f)) f.pc = s.volta - 1; } }; return s; }
  if (u === 'WHILE') { p.i++; const c = p.expr(); p.comeKw('DO'); const s = { k: 'while' }; s.x = (rt, f) => { if (c(rt, f) === 0) f.pc = s.falso - 1; }; return s; }
  if (u === 'DO' && p.tk.length === 1) { p.i++; return { k: 'do', x: () => {} }; }
  if (u === 'UNTIL') { p.i++; const c = p.expr(); const s = { k: 'until' }; s.x = (rt, f) => { if (c(rt, f) === 0) f.pc = s.volta - 1; }; return s; }
  if (u === 'FOR') {
    p.i++; const v = p.variavel(); p.come('='); const a = p.expr(); p.comeKw('TO'); const b = p.expr(); let st = null;
    if (p.ehKw('STEP')) { p.i++; st = p.expr(); }
    const s = { k: 'for' };
    const dentro = (x, lim, pa) => (pa >= 0 ? x <= lim + 1e-9 : x >= lim - 1e-9);
    s.x = (rt, f) => { const ini = num(a(rt, f)), lim = num(b(rt, f)), pa = st ? num(st(rt, f)) : 1; f.lacos[li] = { lim, pa }; v.set(rt, f, ini); if (!dentro(ini, lim, pa)) f.pc = s.falso - 1; };
    s.avanca = (rt, f) => { const L = f.lacos[li]; const x = num(v.get(rt, f)) + L.pa; v.set(rt, f, x); return dentro(x, L.lim, L.pa); };
    return s;
  }
  if (u === 'CASE') {
    p.i++; const e = p.expr(); p.comeKw('OF'); const s = { k: 'case' };
    s.x = (rt, f) => { const val = e(rt, f); let alvo = s.falso; for (const c of s.clausulas) { if (c.any || c.testes.some((tt) => tt(rt, f) === val)) { alvo = c.li + 1; break; } } f.pc = alvo - 1; };
    return s;
  }
  if (u === 'VALUE') { p.i++; const testes = []; for (;;) { testes.push(p.expr(true)); if (p.ehOp(',')) { p.i++; continue; } break; } p.come(':'); const s = { k: 'value', testes }; s.x = (rt, f) => { f.pc = s.alvo - 1; }; return s; }
  if (u === 'ANY') { p.i++; const s = { k: 'any' }; s.x = (rt, f) => { f.pc = s.alvo - 1; }; return s; }
  if (u === 'EXIT' || u === 'NEXT') { p.i++; let niv = 1; if (!p.fim && p.olha().t === 'num') { niv = p.olha().v; p.i++; } const s = { k: u.toLowerCase(), niv }; s.x = (rt, f) => { f.pc = s.alvo - 1; }; return s; }
  if (u === 'GOTO') { p.i++; const r = p.olha(); if (!r || r.t !== 'num') throw new VErro('*Missing argument*'); p.i++; const rot = r.v; return { k: 'goto', rotulo: rot, x: (rt, f) => { f.pc = f.prog.rotulos[rot] - 1; } }; }
  // --- instruções registradas
  if (INST[u]) { p.i++; const x = INST[u](p, u); return { k: 'i', x, livre: false }; }
  // --- atribuição
  if (p.ehOp('=', 1) || p.ehOp('[', 1)) {
    const v = p.variavel(); p.come('='); const e = p.expr();
    const ehTexto = v.nome[0] === '$';
    return { k: 'atr', x: (rt, f) => { const val = e(rt, f); if (ehTexto ? typeof val !== 'string' : typeof val !== 'number') throw new VErro('*Illegal assignment*' + (typeof val === 'object' ? ' (use SET para locations)' : '')); v.set(rt, f, val); } };
  }
  throw new VErro(`*Unknown instruction* (${t.u})`);
}

module.exports = { VErro, BLOQ, V, lex, P, compila, num };
