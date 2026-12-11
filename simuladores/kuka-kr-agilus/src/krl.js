'use strict';
/**
 * Subconjunto de KRL (KUKA Robot Language) para as linhas digitadas em modo Expert.
 * Os formulários inline (PTP, LIN, CIRC, OUT, PULSE, WAIT, WAITFOR) não passam por aqui: já são dados estruturados.
 *
 * Aceita: DECL / INT / REAL / BOOL / E6POS / FRAME / POS, atribuição (inclusive pos.X = ...), $OUT[n] = ...,
 * IF / ELSE / ENDIF, FOR / ENDFOR, WHILE / ENDWHILE, LOOP / ENDLOOP / EXIT, REPEAT / UNTIL,
 * WAIT SEC x, WAIT FOR cond, HALT, PTP / LIN / PTP_REL / LIN_REL (com C_PTP / C_DIS),
 * $VEL.CP = x, $TOOL = TOOL_DATA[n], $BASE = BASE_DATA[n], BAS(#VEL_PTP, n), BAS(#TOOL, n), BAS(#BASE, n).
 * Expressões: + - * /, == <> < > <= >=, NOT AND OR EXOR, $IN[n], $OUT[n], $POS_ACT, XP1 (ponto P1 do .dat),
 * agregados {X 10, Z 50}.  O que não está nesta lista não está simulado.
 */
const RESERV = new Set(['DECL', 'INT', 'REAL', 'BOOL', 'E6POS', 'POS', 'FRAME', 'IF', 'THEN', 'ELSE', 'ENDIF', 'FOR', 'TO', 'STEP', 'ENDFOR', 'WHILE', 'ENDWHILE',
  'LOOP', 'ENDLOOP', 'EXIT', 'REPEAT', 'UNTIL', 'WAIT', 'SEC', 'HALT', 'PTP', 'LIN', 'PTP_REL', 'LIN_REL', 'NOT', 'AND', 'OR', 'EXOR', 'TRUE', 'FALSE', 'C_PTP', 'C_DIS', 'BAS']);
const TIPOS = new Set(['INT', 'REAL', 'BOOL', 'E6POS', 'POS', 'FRAME']);

function tokens(txt) {
  const out = []; let i = 0; const s = txt;
  while (i < s.length) {
    const c = s[i];
    if (c === ';') break;                                   // comentário até o fim da linha
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; out.push({ t: 'num', v: parseFloat(s.slice(i, j)) }); i = j; continue; }
    if (/[A-Za-z_$#]/.test(c)) { let j = i + 1; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++; out.push({ t: 'id', v: s.slice(i, j).toUpperCase() }); i = j; continue; }
    const dois = s.slice(i, i + 2);
    if (['==', '<>', '<=', '>='].includes(dois)) { out.push({ t: 'op', v: dois }); i += 2; continue; }
    if ('+-*/()[]{}=<>,.'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new Error(`caractere inesperado "${c}"`);
  }
  return out;
}

class Leitor {
  constructor(tk) { this.tk = tk; this.i = 0; }
  ver(k = 0) { return this.tk[this.i + k]; }
  fim() { return this.i >= this.tk.length; }
  e(v) { const t = this.ver(); return !!t && t.v === v && t.t !== 'num'; }
  come(v) { if (this.e(v)) { this.i++; return true; } return false; }
  exige(v) { if (!this.come(v)) throw new Error(`esperado "${v}"${this.ver() ? ` antes de "${this.ver().v}"` : ' no fim da linha'}`); }
  nome() { const t = this.ver(); if (!t || t.t !== 'id') throw new Error('esperado um nome'); this.i++; return t.v; }
  // --- expressões (precedência do KRL: NOT, * /, + -, comparações, AND, EXOR, OR)
  expr() { return this.ou(); }
  ou() { let a = this.exor(); while (this.come('OR')) a = { o: 'OR', a, b: this.exor() }; return a; }
  exor() { let a = this.eLog(); while (this.come('EXOR')) a = { o: 'EXOR', a, b: this.eLog() }; return a; }
  eLog() { let a = this.neg(); while (this.come('AND')) a = { o: 'AND', a, b: this.neg() }; return a; }
  neg() { if (this.come('NOT')) return { o: 'NOT', a: this.neg() }; return this.comp(); }
  comp() { let a = this.soma(); const t = this.ver(); if (t && t.t === 'op' && ['==', '<>', '<', '>', '<=', '>='].includes(t.v)) { this.i++; a = { o: t.v, a, b: this.soma() }; } return a; }
  soma() { let a = this.prod(); for (;;) { if (this.come('+')) a = { o: '+', a, b: this.prod() }; else if (this.come('-')) a = { o: '-', a, b: this.prod() }; else return a; } }
  prod() { let a = this.unario(); for (;;) { if (this.come('*')) a = { o: '*', a, b: this.unario() }; else if (this.come('/')) a = { o: '/', a, b: this.unario() }; else return a; } }
  unario() { if (this.come('-')) return { o: 'neg', a: this.unario() }; if (this.come('+')) return this.unario(); return this.atomo(); }
  atomo() {
    const t = this.ver(); if (!t) throw new Error('expressão incompleta');
    if (t.t === 'num') { this.i++; return { k: t.v }; }
    if (this.come('(')) { const x = this.expr(); this.exige(')'); return x; }
    if (this.e('{')) return { agg: this.agregado() };
    if (t.t === 'id') {
      this.i++;
      if (t.v === 'TRUE') return { k: true }; if (t.v === 'FALSE') return { k: false };
      let no = { v: t.v };
      if (this.come('[')) { no.idx = this.expr(); this.exige(']'); }
      while (this.come('.')) no = { de: no, comp: this.nome() };
      return no;
    }
    throw new Error(`"${t.v}" inesperado`);
  }
  agregado() {                    // {X 10, Y -20.5, Z 0}  (com ou sem "E6POS:" na frente)
    this.exige('{'); const o = {};
    while (!this.e('}')) {
      const n = this.nome(); let sinal = 1; if (this.come('-')) sinal = -1; else this.come('+');
      const t = this.ver(); if (!t || t.t !== 'num') throw new Error(`esperado um número depois de ${n}`); this.i++;
      o[n] = sinal * t.v; this.come(',');
    }
    this.exige('}'); return o;
  }
}

/** Compila UMA linha de KRL -> instrução { c: 'comando', ... }.  Lança Error com a causa em português. */
function compilarLinha(txt) {
  const tk = tokens(txt); if (!tk.length) return { c: 'nop' };
  const L = new Leitor(tk), p = tk[0].v;
  const acabou = (ins) => { if (!L.fim()) throw new Error(`sobrou "${L.ver().v}" no fim da linha`); return ins; };
  if (p === 'DECL' || TIPOS.has(p)) {
    if (p === 'DECL') L.i++;
    const tipo = L.nome(); if (!TIPOS.has(tipo)) throw new Error(`tipo "${tipo}" não simulado (use INT, REAL, BOOL, E6POS ou FRAME)`);
    const vars = [];
    do { const n = L.nome(); if (RESERV.has(n)) throw new Error(`"${n}" é palavra reservada`); let ini = null; if (L.come('=')) ini = L.expr(); vars.push({ n, ini }); } while (L.come(','));
    return acabou({ c: 'decl', tipo, vars });
  }
  if (p === 'IF') { L.i++; const cond = L.expr(); L.exige('THEN'); return acabou({ c: 'if', cond }); }
  if (p === 'ELSE') { L.i++; return acabou({ c: 'else' }); }
  if (p === 'ENDIF') { L.i++; return acabou({ c: 'endif' }); }
  if (p === 'FOR') { L.i++; const n = L.nome(); L.exige('='); const de = L.expr(); L.exige('TO'); const ate = L.expr(); let passo = { k: 1 }; if (L.come('STEP')) passo = L.expr(); return acabou({ c: 'for', n, de, ate, passo }); }
  if (p === 'ENDFOR') { L.i++; return acabou({ c: 'endfor' }); }
  if (p === 'WHILE') { L.i++; return acabou({ c: 'while', cond: L.expr() }); }
  if (p === 'ENDWHILE') { L.i++; return acabou({ c: 'endwhile' }); }
  if (p === 'LOOP') { L.i++; return acabou({ c: 'loop' }); }
  if (p === 'ENDLOOP') { L.i++; return acabou({ c: 'endloop' }); }
  if (p === 'EXIT') { L.i++; return acabou({ c: 'exit' }); }
  if (p === 'REPEAT') { L.i++; return acabou({ c: 'repeat' }); }
  if (p === 'UNTIL') { L.i++; return acabou({ c: 'until', cond: L.expr() }); }
  if (p === 'HALT') { L.i++; return acabou({ c: 'halt' }); }
  if (p === 'WAIT') {
    L.i++;
    if (L.come('SEC')) return acabou({ c: 'waitsec', x: L.expr() });
    if (L.come('FOR')) return acabou({ c: 'waitfor', cond: L.expr() });
    throw new Error('depois de WAIT use SEC ou FOR');
  }
  if (p === 'PTP' || p === 'LIN' || p === 'PTP_REL' || p === 'LIN_REL') {
    L.i++; const alvo = L.expr(); let cont = false;
    if (L.come('C_PTP') || L.come('C_DIS')) cont = true;
    return acabou({ c: 'mov', tipo: p.startsWith('PTP') ? 'ptp' : 'lin', rel: p.endsWith('_REL'), alvo, cont });
  }
  if (p === 'BAS') {
    L.i++; L.exige('('); const q = L.nome(); L.exige(','); const x = L.expr(); L.exige(')');
    if (!['#VEL_PTP', '#VEL_CP', '#TOOL', '#BASE'].includes(q)) throw new Error(`BAS(${q}, ...) não simulado (use #VEL_PTP, #VEL_CP, #TOOL ou #BASE)`);
    return acabou({ c: 'bas', q, x });
  }
  // atribuição
  const alvo = L.atomo(); L.exige('='); const x = L.expr();
  if (alvo.k !== undefined || alvo.agg) throw new Error('o lado esquerdo do "=" precisa ser uma variável');
  return acabou({ c: 'atrib', alvo, x });
}

/** Avalia uma expressão.  amb = { ler(nome, idx), ... } fornecido pelo núcleo. */
function avaliar(no, amb) {
  if (no.k !== undefined) return no.k;
  if (no.agg) return Object.assign({ __agg: true }, no.agg);
  if (no.v !== undefined) return amb.ler(no.v, no.idx !== undefined ? avaliar(no.idx, amb) : undefined);
  if (no.de) { const o = avaliar(no.de, amb); if (o === null || typeof o !== 'object' || !(no.comp in o)) throw new Error(`componente .${no.comp} não existe`); return o[no.comp]; }
  const a = avaliar(no.a, amb);
  switch (no.o) {
    case 'neg': return -num(a);
    case 'NOT': return !bool(a);
    case 'AND': return bool(a) && bool(avaliar(no.b, amb));
    case 'OR': return bool(a) || bool(avaliar(no.b, amb));
    case 'EXOR': return bool(a) !== bool(avaliar(no.b, amb));
  }
  const b = avaliar(no.b, amb);
  switch (no.o) {
    case '+': return num(a) + num(b); case '-': return num(a) - num(b); case '*': return num(a) * num(b);
    case '/': if (num(b) === 0) throw new Error('divisão por zero'); return num(a) / num(b);
    case '==': return a === b; case '<>': return a !== b;
    case '<': return num(a) < num(b); case '>': return num(a) > num(b); case '<=': return num(a) <= num(b); case '>=': return num(a) >= num(b);
  }
  throw new Error('operador desconhecido');
}
function num(v) { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('esperado um número'); return v; }
function bool(v) { if (typeof v !== 'boolean') throw new Error('esperado TRUE ou FALSE'); return v; }

/** Liga IF/ELSE/ENDIF, FOR/ENDFOR etc. cod = lista de instruções (uma por linha). Devolve lista de erros {linha, msg}. */
function ligarBlocos(cod) {
  const erros = [], pilha = [];
  const par = { endif: ['if', 'else'], endfor: ['for'], endwhile: ['while'], endloop: ['loop'], until: ['repeat'] };
  cod.forEach((ins, i) => {
    if (!ins) return;
    if (['if', 'for', 'while', 'loop', 'repeat'].includes(ins.c)) pilha.push({ c: ins.c, i });
    else if (ins.c === 'else') {
      const t = pilha[pilha.length - 1];
      if (!t || t.c !== 'if') erros.push({ linha: i, msg: 'ELSE sem IF' }); else { cod[t.i].senao = i; t.c = 'else'; t.se = t.i; t.i = i; }
    } else if (par[ins.c]) {
      const t = pilha.pop();
      if (!t || !par[ins.c].includes(t.c)) { erros.push({ linha: i, msg: `${ins.c.toUpperCase()} sem o início do bloco` }); return; }
      ins.ini = t.c === 'else' ? t.se : t.i;
      if (t.c === 'else') { cod[t.se].fim = i; cod[t.i].fim = i; } else cod[t.i].fim = i;
    } else if (ins.c === 'exit') {
      const l = [...pilha].reverse().find((x) => ['loop', 'for', 'while', 'repeat'].includes(x.c));
      if (!l) erros.push({ linha: i, msg: 'EXIT fora de um laço' }); else ins.laco = l.i;
    }
  });
  for (const t of pilha) erros.push({ linha: t.i, msg: `falta fechar o bloco ${t.c.toUpperCase()}` });
  return erros;
}

module.exports = { compilarLinha, avaliar, ligarBlocos, num, bool };
