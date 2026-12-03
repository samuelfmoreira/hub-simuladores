/*
 * Avaliador de expressões no estilo do "Editor de Expressões" da PolyScope / URScript.
 * NÃO usa eval(): faz análise léxica + sintática própria (seguro).
 *
 * Exemplos aceitos:
 *   digital_in[0] == True and not tool_in[1]
 *   read_input_boolean_register(0)
 *   read_input_integer_register(2) > 10
 *   contador + 1
 *   SensorPeca            (nome definido pelo usuário em E/S ou em sinal MODBUS)
 *   set_standard_digital_out(3, True)    (em nós "Script")
 */
'use strict';

const OPS = ['==', '!=', '<=', '>=', '<', '>', '+', '-', '*', '/', '%', '(', ')', '[', ']', ',', '='];

function lexer(txt) {
  const t = [];
  let i = 0;
  while (i < txt.length) {
    const c = txt[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < txt.length && /[0-9.eE]/.test(txt[j])) j++;
      t.push({ k: 'num', v: parseFloat(txt.slice(i, j)) }); i = j; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < txt.length && txt[j] !== c) j++;
      t.push({ k: 'str', v: txt.slice(i + 1, j) }); i = j + 1; continue;
    }
    if (/[A-Za-z_À-ú]/.test(c)) {
      let j = i;
      while (j < txt.length && /[A-Za-z_0-9À-ú]/.test(txt[j])) j++;
      const w = txt.slice(i, j);
      if (w === 'True' || w === 'true') t.push({ k: 'num', v: true });
      else if (w === 'False' || w === 'false') t.push({ k: 'num', v: false });
      else if (w === 'and' || w === 'or' || w === 'not') t.push({ k: 'op', v: w });
      else t.push({ k: 'id', v: w });
      i = j; continue;
    }
    const two = txt.slice(i, i + 2);
    if (OPS.includes(two)) { t.push({ k: 'op', v: two }); i += 2; continue; }
    if (OPS.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
    throw new Error(`Caractere inesperado "${c}"`);
  }
  return t;
}

// Gramática (precedência crescente): or < and < not < comparação < soma < produto < unário < pós-fixo
function parser(tokens) {
  let p = 0;
  const ver = () => tokens[p];
  const eh = (v) => tokens[p] && tokens[p].k === 'op' && tokens[p].v === v;
  const exige = (v) => { if (!eh(v)) throw new Error(`Esperado "${v}"`); p++; };

  function expr() { return ou(); }
  function ou() { let a = e(); while (eh('or')) { p++; const b = e(); a = { t: 'bin', op: 'or', a, b }; } return a; }
  function e() { let a = nao(); while (eh('and')) { p++; const b = nao(); a = { t: 'bin', op: 'and', a, b }; } return a; }
  function nao() { if (eh('not')) { p++; return { t: 'un', op: 'not', a: nao() }; } return comp(); }
  function comp() {
    let a = soma();
    while (['==', '!=', '<', '>', '<=', '>='].some(eh)) { const op = ver().v; p++; a = { t: 'bin', op, a, b: soma() }; }
    return a;
  }
  function soma() { let a = prod(); while (eh('+') || eh('-')) { const op = ver().v; p++; a = { t: 'bin', op, a, b: prod() }; } return a; }
  function prod() { let a = un(); while (eh('*') || eh('/') || eh('%')) { const op = ver().v; p++; a = { t: 'bin', op, a, b: un() }; } return a; }
  function un() { if (eh('-')) { p++; return { t: 'un', op: '-', a: un() }; } return pos(); }
  function pos() {
    let a = prim();
    for (;;) {
      if (eh('[')) { p++; const i = expr(); exige(']'); a = { t: 'idx', a, i }; continue; }
      if (eh('(') && a.t === 'id') {
        p++; const args = [];
        if (!eh(')')) { args.push(expr()); while (eh(',')) { p++; args.push(expr()); } }
        exige(')'); a = { t: 'call', nome: a.v, args }; continue;
      }
      break;
    }
    return a;
  }
  function prim() {
    const tk = ver();
    if (!tk) throw new Error('Expressão incompleta');
    if (tk.k === 'num' || tk.k === 'str') { p++; return { t: 'lit', v: tk.v }; }
    if (tk.k === 'id') {
      p++;
      // literal de pose da URScript: p[x, y, z, rx, ry, rz]
      if (tk.v === 'p' && eh('[')) { p++; const it = []; if (!eh(']')) { it.push(expr()); while (eh(',')) { p++; it.push(expr()); } } exige(']'); return { t: 'lista', it }; }
      return { t: 'id', v: tk.v };
    }
    if (eh('(')) { p++; const x = expr(); exige(')'); return x; }
    if (eh('[')) { // lista literal
      p++; const it = [];
      if (!eh(']')) { it.push(expr()); while (eh(',')) { p++; it.push(expr()); } }
      exige(']'); return { t: 'lista', it };
    }
    throw new Error(`Token inesperado "${tk.v}"`);
  }
  const arv = expr();
  if (p < tokens.length) throw new Error(`Sobrou "${tokens[p].v}" no fim da expressão`);
  return arv;
}

function compilar(txt) { return parser(lexer(String(txt))); }

// ctx: { variavel(nome), indexado(nome,i), funcao(nome,args) }
function avaliar(no, ctx) {
  switch (no.t) {
    case 'lit': return no.v;
    case 'lista': return no.it.map(x => avaliar(x, ctx));
    case 'id': return ctx.variavel(no.v);
    case 'idx': {
      if (no.a.t === 'id') return ctx.indexado(no.a.v, Number(avaliar(no.i, ctx)));
      const arr = avaliar(no.a, ctx); return arr[Number(avaliar(no.i, ctx))];
    }
    case 'call': return ctx.funcao(no.nome, no.args.map(x => avaliar(x, ctx)));
    case 'un': {
      const v = avaliar(no.a, ctx);
      return no.op === 'not' ? !v : -v;
    }
    case 'bin': {
      if (no.op === 'and') return !!avaliar(no.a, ctx) && !!avaliar(no.b, ctx);
      if (no.op === 'or') return !!avaliar(no.a, ctx) || !!avaliar(no.b, ctx);
      let a = avaliar(no.a, ctx), b = avaliar(no.b, ctx);
      if (typeof a === 'boolean' && typeof b === 'number') a = a ? 1 : 0;
      if (typeof b === 'boolean' && typeof a === 'number') b = b ? 1 : 0;
      switch (no.op) {
        case '==': return a == b; // eslint-disable-line eqeqeq
        case '!=': return a != b; // eslint-disable-line eqeqeq
        case '<': return a < b; case '>': return a > b;
        case '<=': return a <= b; case '>=': return a >= b;
        case '+': return (typeof a === 'string' || typeof b === 'string') ? String(a) + String(b) : a + b;
        case '-': return a - b; case '*': return a * b;
        case '/': if (b === 0) throw new Error('Divisão por zero'); return a / b;
        case '%': return a % b;
      }
    }
  }
  throw new Error('Nó desconhecido');
}

module.exports = { compilar, avaliar };
