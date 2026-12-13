'use strict';
/**
 * Jobs de fábrica (exemplos prontos). As posições são calculadas pela cinemática a partir da geometria da célula
 * (src/celula.js) e gravadas em pulsos, como o controlador faz ao ensinar.
 */
const K = require('./cinematica');
const { CORDOES, TOCHA, LIMPEZA, XS } = require('./celula');

const HOME = K.ROBO.home;
function eixos(p, normal, xDica, ref) {
  const r = K.inversa(K.fMul(K.frameZX(p, K.esc(normal, -1), xDica), K.fInv(TOCHA.tcp)), ref);
  if (!r.q) throw new Error('job de fábrica: ponto fora de alcance ' + JSON.stringify(p));
  return r.q.map((v) => Math.round(v * 1e4) / 1e4);
}
const dicaX = (c) => (c.normal[2] > 0.5 ? [0.866, 0, 0.5] : [0, 0, -1]);
const movj = (q, vj) => ({ t: 'mov', k: 'MOVJ', q, vj, tool: 0 });
const movl = (q, v) => ({ t: 'mov', k: 'MOVL', q, v, tool: 0 });
const movc = (q, v) => ({ t: 'mov', k: 'MOVC', q, v, tool: 0 });
const ins = (txt) => ({ t: 'ins', txt });
const ascii = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('×', 'X').toUpperCase();

/** linhas que soldam um cordão: ponto de passagem fora da carroceria, aproxima, abre o arco, percorre, fecha e afasta. Devolve { linhas, q } */
function soldar(c, ref, { vSolda = 60, cond = 'AC=110 AVP=100', afasta = 250 } = {}) {
  const xd = dicaX(c), L = [], teto = c.normal[2] > 0.5;
  // no teto a tocha chega por cima: o ponto de passagem fica fora da lateral e acima do teto, e a aproximação é em linha reta
  const fora = (p) => (teto ? [XS - 270, p[1], p[2] + 250] : K.add(p, K.esc(c.normal, afasta)));
  // das duas soluções do punho (R e R±180° com B invertido), fica a de menor giro do eixo R: o cabo da tocha agradece
  const pa = fora(c.ini), q1 = eixos(pa, c.normal, xd, [ref[0], ref[1], ref[2], 0, -60, 0]), q2 = eixos(pa, c.normal, xd, [ref[0], ref[1], ref[2], 0, 60, 0]);
  const qa = Math.abs(q1[3]) <= Math.abs(q2[3]) ? q1 : q2; let q = qa;
  L.push(ins(`'${c.id} ${ascii(c.nome)}`.slice(0, 32)));
  if (ref[4] * qa[4] < 0) L.push(movj(HOME, 50));                     // o punho muda de lado (eixo B troca de sinal): passa pela posição de trabalho, longe da carroceria
  L.push(movj(qa, 40));
  if (teto) { q = eixos(K.add(c.ini, K.esc(c.normal, 80)), c.normal, xd, q); L.push(movl(q, 1200)); }
  const qi = eixos(c.ini, c.normal, xd, q); L.push(c.tipo === 'arco' ? movc(qi, 1200) : movl(qi, teto ? 600 : 1200), ins(`ARCON ${cond}`)); q = qi;
  if (c.tipo === 'arco') { const qm = eixos(c.meio, c.normal, xd, q), qf = eixos(c.fim, c.normal, xd, qm); L.push(movc(qm, vSolda), movc(qf, vSolda)); q = qf; }
  else { const qf = eixos(c.fim, c.normal, xd, q); L.push(movl(qf, vSolda)); q = qf; }
  L.push(ins('ARCOF'));
  if (teto) { q = eixos(K.add(c.fim, K.esc(c.normal, 80)), c.normal, xd, q); L.push(movl(q, 600)); }
  const qs = eixos(fora(c.fim), c.normal, xd, q); L.push(movl(qs, 1200));
  return { linhas: L, q: qs };
}
function limpeza(ref) {
  const qc = eixos(K.add(LIMPEZA.p, [0, 0, 150]), [0, 0, 1], [1, 0, 0], ref), qp = eixos(LIMPEZA.p, [0, 0, 1], [1, 0, 0], qc);
  return [ins("'Limpeza da tocha"), movj(qc, 50), movl(qp, 300), ins('PULSE OT#(3) T=0.50'), ins('WAIT IN#(4)=ON'), movl(qc, 300)];
}

function fabrica() {
  const jobs = [];
  // ---- ciclo completo da estação
  { let ref = HOME.slice(); const L = [{ t: 'nop' }, ins("'SOLDA MIG/MAG DA CARROCERIA"), movj(HOME, 30), ins('JUMP *SOLDA IF IN#(1)=ON'), ins('DOUT OT#(5) ON'), ins('WAIT IN#(9)=ON'), ins('PULSE OT#(6) T=0.50'), ins('WAIT IN#(1)=ON'), ins('*SOLDA'),
      ins('DOUT OT#(5) OFF'), ins('DOUT OT#(4) ON'), ins('DOUT OT#(1) ON'), ins('WAIT IN#(2)=ON')];
    for (const c of CORDOES) { const r = soldar(c, ref, { vSolda: c.id === 'C3' ? 55 : 60, cond: c.id === 'C2' ? 'ASF#(1)' : c.id === 'C3' ? 'AC=100 AVP=98' : 'AC=110 AVP=100' }); L.push(...r.linhas); ref = r.q; }
    L.push(movj(HOME, 50), ...limpeza([80, 20, -20, 0, -50, 0]), movj(HOME, 50), ins('DOUT OT#(1) OFF'), ins('WAIT IN#(3)=ON'), ins('PULSE OT#(2) T=0.50'), ins('DOUT OT#(4) OFF'), ins('INC B000'), { t: 'end' });
    jobs.push({ nome: 'SOLDA-CARROCERIA', coment: 'CICLO COMPLETO 5 CORDOES', linhas: L, fabrica: true }); }
  // ---- um cordão só (o mais simples, para estudar ARCON/ARCOF)
  { const r = soldar(CORDOES[3], HOME.slice()); jobs.push({ nome: 'CORDAO-SOLEIRA', coment: 'UM CORDAO RETO (C4)', linhas: [{ t: 'nop' }, movj(HOME, 30)].concat(r.linhas, [movj(HOME, 40), { t: 'end' }]), fabrica: true }); }
  // ---- limpeza da tocha
  jobs.push({ nome: 'LIMPA-TOCHA', coment: 'FRESA + ANTIRRESPINGO', linhas: [{ t: 'nop' }, movj(HOME, 30)].concat(limpeza([80, 20, -20, 0, -50, 0]), [movj(HOME, 50), { t: 'end' }]), fabrica: true });
  // ---- job mestre: o CLP escolhe o que fazer pelo grupo IG#(3)
  jobs.push({ nome: 'MASTER', coment: 'JOB MESTRE (CLP ESCOLHE)', fabrica: true, linhas: [{ t: 'nop' }, ins("'O CLP ESCREVE O NUMERO EM IG#(3)"), ins('DIN B001 IG#(3)'), ins('CALL JOB:SOLDA-CARROCERIA IF B001=1'), ins('CALL JOB:LIMPA-TOCHA IF B001=2'), ins('CALL JOB:CORDAO-SOLEIRA IF B001=3'), { t: 'end' }] });
  return jobs;
}

module.exports = { fabrica, eixos, dicaX, HOME };
