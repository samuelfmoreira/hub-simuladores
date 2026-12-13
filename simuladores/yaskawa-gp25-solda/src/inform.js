'use strict';
/**
 * INFORM III (subconjunto) do YRC1000: texto de cada linha como o programming pendant mostra, compilador das instruções
 * que não são de movimento e o arquivo .JBI do job.
 *
 * Um job é { nome, coment, linhas: [...] }. Tipos de linha:
 *   { t: 'nop' } e { t: 'end' }                      primeira e última linhas, fixas
 *   { t: 'mov', k: 'MOVJ'|'MOVL'|'MOVC', q: [S,L,U,R,B,T em graus], vj | v, pl?, tool }   passo ensinado (posição em pulsos)
 *   { t: 'ins', txt: 'DOUT OT#(1) ON' }              qualquer outra instrução, em texto
 * Velocidades: VJ em % (0,01 a 100,00); V em cm/min (1 a 9000), como é usual na aplicação de solda a arco.
 *
 * Instruções aceitas (INFORM LIST):
 *   IN/OUT   DOUT OT#(n) ON|OFF · DOUT OG#(n) valor · PULSE OT#(n) [T=s] · DIN B000 IN#(n)|IG#(n)|OT#(n)|OG#(n) · WAIT IN#(n)=ON|OFF [T=s]
 *   CONTROL  JUMP *ROTULO [IF cond] · *ROTULO · CALL JOB:NOME [IF cond] · RET [IF cond] · TIMER T=s · PAUSE [IF cond] · 'comentário · NOP
 *   ARITH    SET · INC · DEC · ADD · SUB (variáveis B000..B099, I000..I099, D000..D099, R000..R099)
 *   DEVICE   ARCON [AC=A AVP=%] | ARCON ASF#(n) · ARCOF [AC=A AVP=% T=s] | ARCOF AEF#(n) · ARCSET AC=A [AVP=%]
 *   OTHER    MSG "texto"
 * cond:  IN#(n)=ON|OFF · OT#(n)=ON|OFF · B000=5 · B000<>5 · I001>=10 …
 */
const VARS = { B: [0, 255], I: [-32768, 32767], D: [-2147483648, 2147483647], R: [-3.4e38, 3.4e38] };
const erro = (m) => { throw new Error(m); };

function variavel(tok) { const m = /^([BIDR])(\d{1,3})$/.exec(tok); if (!m) return null; const i = +m[2]; if (i > 99) erro(`variável ${tok}: índice de 000 a 099`); return { tipo: m[1], i }; }
function numero(tok, min, max, nome) { if (!/^-?\d+(\.\d+)?$/.test(tok || '')) erro(`${nome}: número inválido`); const v = +tok; if (v < min || v > max) erro(`${nome}: de ${min} a ${max}`); return v; }
function sinal(tok) { const m = /^(IN|OT|IG|OG)#\((\d+)\)$/.exec(tok || ''); if (!m) return null; const n = +m[2], g = m[1] === 'IG' || m[1] === 'OG'; if (n < 1 || n > (g ? 8 : 64)) erro(`${m[1]}#(${n}): fora da faixa`); return { s: m[1], n }; }
function operando(tok) { const v = variavel(tok); if (v) return { v }; if (/^-?\d+(\.\d+)?$/.test(tok || '')) return { k: +tok }; erro(`valor inválido: ${tok || '(vazio)'}`); }
function condicao(toks) {
  const txt = toks.join(''); let m = /^(IN|OT)#\((\d+)\)=(ON|OFF)$/.exec(txt);
  if (m) { const n = +m[2]; if (n < 1 || n > 64) erro('sinal fora da faixa'); return { s: m[1], n, on: m[3] === 'ON' }; }
  m = /^([BIDR]\d{1,3})(=|<>|>=|<=|>|<)(.+)$/.exec(txt); if (!m) erro(`condição inválida: ${toks.join(' ')}`);
  return { v: variavel(m[1]), op: m[2], x: operando(m[3]) };
}
function parte(toks, i) { if (toks[i] !== 'IF') { if (toks.length > i) erro(`sobrou texto: ${toks.slice(i).join(' ')}`); return null; } if (toks.length <= i + 1) erro('falta a condição depois de IF'); return condicao(toks.slice(i + 1)); }
function pares(toks, i, aceitos) { const o = {}; for (; i < toks.length; i++) { const m = /^([A-Z]+#?)(?:=|\()(.+?)\)?$/.exec(toks[i]); if (!m || !(m[1] in aceitos)) erro(`item não aceito aqui: ${toks[i]}`); const [mn, mx] = aceitos[m[1]]; o[m[1].replace('#', '')] = numero(m[2], mn, mx, m[1]); } return o; }

/** compila UMA instrução (texto) para a forma que o núcleo executa. Lança Error com a explicação. */
function compilar(txt) {
  const bruto = String(txt || '').trim();
  if (!bruto) erro('linha vazia');
  if (bruto[0] === "'") return { c: 'coment' };
  if (bruto[0] === '*') { if (!/^\*[A-Z0-9_]{1,8}$/.test(bruto)) erro('rótulo: * e até 8 letras maiúsculas ou números'); return { c: 'rotulo', nome: bruto.slice(1) }; }
  const msg = /^MSG\s+"([^"]{0,32})"$/.exec(bruto); if (msg) return { c: 'msg', txt: msg[1] };
  const toks = bruto.toUpperCase().split(/\s+/), op = toks[0];
  switch (op) {
    case 'NOP': return { c: 'nop' };
    case 'DOUT': { const s = sinal(toks[1]); if (!s || (s.s !== 'OT' && s.s !== 'OG')) erro('DOUT OT#(n) ON|OFF  ou  DOUT OG#(n) valor');
      if (s.s === 'OT') { if (toks[2] !== 'ON' && toks[2] !== 'OFF') erro('DOUT OT#(n): falta ON ou OFF'); if (toks.length > 3) erro('sobrou texto'); return { c: 'dout', n: s.n, on: toks[2] === 'ON' }; }
      if (toks.length !== 3) erro('DOUT OG#(n) valor'); return { c: 'doutg', n: s.n, x: operando(toks[2]) }; }
    case 'PULSE': { const s = sinal(toks[1]); if (!s || s.s !== 'OT') erro('PULSE OT#(n) [T=s]'); const p = pares(toks, 2, { T: [0.01, 655.35] }); return { c: 'pulse', n: s.n, t: p.T === undefined ? 0.3 : p.T }; }
    case 'DIN': { const v = variavel(toks[1]); const s = sinal(toks[2]); if (!v || v.tipo !== 'B' || !s || toks.length !== 3) erro('DIN B000 IN#(n)  (ou IG#, OT#, OG#)'); return { c: 'din', v, s }; }
    case 'WAIT': { let fim = toks.length, t; if (/^T=/.test(toks[fim - 1])) { t = numero(toks[fim - 1].slice(2), 0.01, 655.35, 'T'); fim--; } return { c: 'wait', cond: condicao(toks.slice(1, fim)), t }; }
    case 'TIMER': { const p = pares(toks, 1, { T: [0.01, 655.35] }); if (p.T === undefined) erro('TIMER T=s'); return { c: 'timer', t: p.T }; }
    case 'JUMP': { if (/^\*[A-Z0-9_]{1,8}$/.test(toks[1] || '')) return { c: 'jump', rotulo: toks[1].slice(1), cond: parte(toks, 2) }; const j = /^JOB:([A-Z0-9_-]{1,32})$/.exec(toks[1] || ''); if (!j) erro('JUMP *ROTULO  ou  JUMP JOB:NOME'); return { c: 'jumpjob', job: j[1], cond: parte(toks, 2) }; }
    case 'CALL': { const j = /^JOB:([A-Z0-9_-]{1,32})$/.exec(toks[1] || ''); if (!j) erro('CALL JOB:NOME [IF condição]'); return { c: 'call', job: j[1], cond: parte(toks, 2) }; }
    case 'RET': return { c: 'ret', cond: parte(toks, 1) };
    case 'PAUSE': return { c: 'pause', cond: parte(toks, 1) };
    case 'SET': case 'ADD': case 'SUB': { const v = variavel(toks[1]); if (!v || toks.length !== 3) erro(`${op} B000 valor`); return { c: 'arit', op, v, x: operando(toks[2]) }; }
    case 'INC': case 'DEC': { const v = variavel(toks[1]); if (!v || toks.length !== 2) erro(`${op} B000`); return { c: 'arit', op, v, x: { k: 1 } }; }
    case 'ARCON': { const p = pares(toks, 1, { AC: [1, 999], AVP: [50, 150], 'ASF#': [1, 8], T: [0, 10], V: [1, 9000] }); if (p.ASF !== undefined && p.AC !== undefined) erro('ARCON: use AC=/AVP= ou ASF#( ), não os dois'); return Object.assign({ c: 'arcon' }, p); }
    case 'ARCOF': { const p = pares(toks, 1, { AC: [1, 999], AVP: [50, 150], 'AEF#': [1, 8], T: [0, 10] }); if (p.AEF !== undefined && p.AC !== undefined) erro('ARCOF: use AC=/AVP= ou AEF#( ), não os dois'); return Object.assign({ c: 'arcof' }, p); }
    case 'ARCSET': { const p = pares(toks, 1, { AC: [1, 999], AVP: [50, 150] }); if (p.AC === undefined && p.AVP === undefined) erro('ARCSET AC=A [AVP=%]'); return Object.assign({ c: 'arcset' }, p); }
    case 'MOVJ': case 'MOVL': case 'MOVC': erro('passos de movimento são ensinados com o robô (tecla ENTER), não digitados');
    // falls through
    default: erro(`instrução não suportada no simulador: ${op}`);
  }
}

/** compila o job inteiro: devolve { cod: [instrução por linha], rotulos: { nome: linha }, erros: [{ linha, msg }] } */
function compilarJob(job) {
  const cod = [], rotulos = {}, erros = [];
  job.linhas.forEach((l, i) => {
    if (l.t !== 'ins') { cod.push(null); return; }
    try { const c = compilar(l.txt); cod.push(c); if (c.c === 'rotulo') { if (rotulos[c.nome] !== undefined) throw new Error(`rótulo *${c.nome} repetido`); rotulos[c.nome] = i; } }
    catch (e) { cod.push({ c: 'erro', msg: e.message }); erros.push({ linha: i, msg: e.message }); }
  });
  cod.forEach((c, i) => { if (c && c.c === 'jump' && rotulos[c.rotulo] === undefined) erros.push({ linha: i, msg: `rótulo *${c.rotulo} não existe neste job` }); });
  return { cod, rotulos, erros };
}

const f2 = (v) => v.toFixed(2);
/** texto da linha como aparece na janela JOB CONTENT */
function textoLinha(l) {
  if (l.t === 'nop') return 'NOP'; if (l.t === 'end') return 'END';
  if (l.t === 'mov') return (l.k === 'MOVJ' ? `MOVJ VJ=${f2(l.vj)}` : `${l.k} V=${Math.round(l.v)}`) + (l.pl !== undefined && l.pl !== null && l.pl !== '' ? ` PL=${l.pl}` : '');
  return l.txt;
}
/** normaliza o texto digitado (maiúsculas fora de aspas e de comentário, um espaço entre itens) */
function normalizar(txt) {
  const s = String(txt || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 72);
  if (s[0] === "'") return s;
  const m = /^MSG\s+"([^"]*)"$/i.exec(s); if (m) return `MSG "${m[1]}"`;
  return s.toUpperCase().replace(/\s+/g, ' ').replace(/\s*=\s*/g, '=');
}

/** conteúdo do arquivo NOME.JBI (o que o controlador grava em EX. MEMORY): posições em pulsos + instruções */
function textoJBI(job, ppg) {
  const movs = job.linhas.filter((l) => l.t === 'mov'), pos = [], inst = []; let c = 0;
  const tools = [...new Set(movs.map((m) => m.tool || 0))]; let toolAt = null;
  for (const l of job.linhas) {
    if (l.t === 'mov') {
      if ((l.tool || 0) !== toolAt) { toolAt = l.tool || 0; pos.push(`///TOOL ${toolAt}`, '///POSTYPE PULSE', '///PULSE'); }
      const id = 'C' + String(c++).padStart(5, '0'); pos.push(`${id}=${l.q.map((v, i) => Math.round(v * ppg[i])).join(',')}`);
      inst.push(`${l.k} ${id} ` + (l.k === 'MOVJ' ? `VJ=${f2(l.vj)}` : `V=${(l.v / 6).toFixed(1)}`) + (l.pl !== undefined && l.pl !== null && l.pl !== '' ? ` PL=${l.pl}` : ''));
    } else inst.push(textoLinha(l));
  }
  return ['/JOB', `//NAME ${job.nome}`, '//POS', `///NPOS ${movs.length},0,0,0,0,0`].concat(tools.length ? pos : [], ['//INST', '///DATE 2026/12/13 12:00', '///ATTR SC,RW', '///GROUP1 RM1'], inst).join('\n');
}

function jobNovo(nome, coment) { return { nome, coment: coment || '', linhas: [{ t: 'nop' }, { t: 'end' }] }; }
const nomeJobOk = (n) => { n = String(n || '').trim().toUpperCase(); return /^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(n) ? n : ''; };

module.exports = { compilar, compilarJob, textoLinha, normalizar, textoJBI, jobNovo, nomeJobOk, VARS };
