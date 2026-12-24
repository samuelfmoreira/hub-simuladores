'use strict';
/**
 * Circuito do painel: fonte 24 Vcc, CPU 1212C, SM 1234, bornes de campo, botoeiras, sinaleiros e os laços 4–20 mA.
 * Cada fio une dois bornes; bornes unidos formam um nó. Primeiro se resolve quem está em 24 V e em 0 V, depois os laços:
 *   transmissor a 2 fios  +24 V → (+) transmissor (−) → AI n+ → AI n− → 0 V   (o transmissor limita a corrente)
 *   saída analógica       AQ n → (+) posicionador (−) → AQ nM                  (o cartão empurra a corrente)
 * Trocar a polaridade, esquecer um fio ou o 0 V do laço dá 0 mA, como na bancada.
 *
 * Dispositivos de campo (definição do simulador):
 *   { id, tipo: 'tx' }        bornes id:+ e id:-      transmissor 4–20 mA a 2 fios
 *   { id, tipo: 'rx' }        bornes id:+ e id:-      posicionador (recebe 4–20 mA)
 *   { id, tipo: 'contato' }   bornes id:13 e id:14 (NA) ou id:11 e id:12 (NF)
 *   { id, tipo: 'carga' }     bornes id:X1 e id:X2 (sinaleiro) ou id:A1 e id:A2 (relé)
 */
const R_AI = 280, R_RX = 250;                                          // ohms: entrada de corrente do SM 1234 e bobina do posicionador
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const BORNES_CLP = ['ps:+', 'ps:-', 'cpu:L+', 'cpu:M', 'cpu:1M', ...seq(8).map((i) => `cpu:I${i}`), 'cpu:3L+', 'cpu:3M', ...seq(6).map((i) => `cpu:Q${i}`), 'sm:L+', 'sm:M', ...seq(4).flatMap((i) => [`sm:AI${i}+`, `sm:AI${i}-`]), 'sm:AQ0M', 'sm:AQ0', 'sm:AQ1M', 'sm:AQ1'];
const FABRICA = [['ps:+', 'cpu:L+'], ['ps:-', 'cpu:M'], ['ps:-', 'cpu:1M'], ['ps:+', 'cpu:3L+'], ['ps:-', 'cpu:3M'], ['ps:+', 'sm:L+'], ['ps:-', 'sm:M']];
const bornesDe = (d) => (d.tipo === 'tx' || d.tipo === 'rx' ? [`${d.id}:+`, `${d.id}:-`] : d.tipo === 'contato' ? (d.nf ? [`${d.id}:11`, `${d.id}:12`] : [`${d.id}:13`, `${d.id}:14`]) : d.rele ? [`${d.id}:A1`, `${d.id}:A2`] : [`${d.id}:X1`, `${d.id}:X2`]);
const bornes = (disp) => new Set([...BORNES_CLP, ...disp.flatMap(bornesDe)]);
const mesmo = (f, a, b) => (f[0] === a && f[1] === b) || (f[0] === b && f[1] === a);

/** @param e { ligada, fechado: {id: bool}, tx: {id: mA}, aq: [mA, mA], Q: [6 bool] } */
function resolver(disp, fios, e) {
  const pai = new Map();
  const acha = (x) => { if (!pai.has(x)) pai.set(x, x); let r = x; while (pai.get(r) !== r) r = pai.get(r); let k = x; while (pai.get(k) !== r) { const q = pai.get(k); pai.set(k, r); k = q; } return r; };
  const une = (a, b) => { const x = acha(a), y = acha(b); if (x !== y) pai.set(x, y); };
  for (const [a, b] of fios) une(a, b);
  for (const d of disp) if (d.tipo === 'contato' && e.fechado[d.id]) une(...bornesDe(d));
  const curto = acha('ps:+') === acha('ps:-'), viva = e.ligada && !curto, V = new Map(), avisos = [];
  if (viva) { V.set(acha('ps:+'), 24); V.set(acha('ps:-'), 0); }
  if (curto) avisos.push('Curto na fonte: o +24 V e o 0 V estão unidos. Tire o último fio que você ligou.');
  const nv = (b) => { const v = V.get(acha(b)); return v === undefined ? null : v; }, em24 = (b) => nv(b) === 24, em0 = (b) => nv(b) === 0;
  const cpuOn = em24('cpu:L+') && em0('cpu:M'), smOn = cpuOn && em24('sm:L+') && em0('sm:M');
  // saídas digitais: fecham o 3L+ para o borne
  if (cpuOn && em24('cpu:3L+') && em0('cpu:3M')) (e.Q || []).forEach((q, i) => { if (!q) return; const n = acha(`cpu:Q${i}`); if (V.get(n) === 0) avisos.push(`Q0.${i} em curto com o 0 V: a proteção da saída atuou.`); else V.set(n, 24); });
  const di = seq(8).map((i) => { const a = nv(`cpu:I${i}`), c = nv('cpu:1M'); return cpuOn && ((a === 24 && c === 0) || (a === 0 && c === 24)); });
  const cargas = {}; for (const d of disp) if (d.tipo === 'carga') { const [a, b] = bornesDe(d).map(nv); cargas[d.id] = a !== null && b !== null && a !== b; }
  // laços de corrente
  const elem = [...seq(4).map((i) => ({ k: `ai${i}`, a: acha(`sm:AI${i}+`), b: acha(`sm:AI${i}-`), R: R_AI })), ...disp.filter((d) => d.tipo === 'rx').map((d) => ({ k: d.id, a: acha(`${d.id}:+`), b: acha(`${d.id}:-`), R: R_RX }))];
  const cor = {}; for (const el of elem) cor[el.k] = 0;
  /** Caminho de um nó até um alvo passando pelos elementos do laço: lista de { el, s } (s = +1 entra pelo borne +). */
  const caminho = (n, fim, usados = []) => {
    if (fim(n)) return []; let melhor = null;
    for (const el of elem) { if (usados.includes(el) || el.a === el.b) continue; const s = el.a === n ? 1 : el.b === n ? -1 : 0; if (!s) continue; const r = caminho(s > 0 ? el.b : el.a, fim, [...usados, el]); if (r && (!melhor || r.length + 1 < melhor.length)) melhor = [{ el, s }, ...r]; }
    return melhor;
  };
  const queda = (cam, i, v0, n0) => { let v = v0, n = n0; const nos = []; for (const p of cam) { nos.push([n, p]); n = p.s > 0 ? p.el.b : p.el.a; } for (let k = nos.length - 1; k >= 0; k--) { v += nos[k][1].el.R * i / 1000; if (!V.has(nos[k][0])) V.set(nos[k][0], v); } return v; };
  const zero = (n) => V.get(n) === 0, vinte = (n) => V.get(n) === 24, laco = {};
  for (const d of disp) {
    if (d.tipo !== 'tx') continue; const p = acha(`${d.id}:+`), m = acha(`${d.id}:-`); laco[d.id] = 0; if (!viva || p === m) continue;
    const baixo = caminho(m, zero), alto = caminho(p, vinte); if (!baixo || !alto) continue;
    const i = e.tx[d.id] || 0; laco[d.id] = i;
    for (const q of baixo) cor[q.el.k] += q.s * i; for (const q of alto) cor[q.el.k] -= q.s * i;
    queda(baixo, i, 0, m); { let v = 24, n = p; for (const q of [...alto].reverse()) { v -= q.el.R * i / 1000; n = q.s > 0 ? q.el.a : q.el.b; if (!V.has(n)) V.set(n, v); } }
  }
  if (smOn) seq(2).forEach((k) => {
    const s = acha(`sm:AQ${k}`), z = acha(`sm:AQ${k}M`), cam = s === z ? null : caminho(s, (n) => n === z || zero(n)), i = (e.aq || [])[k] || 0; if (!V.has(z)) V.set(z, 0);
    if (!cam) return; for (const q of cam) cor[q.el.k] += q.s * i; queda(cam, i, 0, s);
  });
  // 24 V direto numa entrada de corrente: passa muito dos 40 mA que o cartão aguenta
  seq(4).forEach((i) => { const a = nv(`sm:AI${i}+`), b = nv(`sm:AI${i}-`); if (a !== null && b !== null && Math.abs(a - b) > 12) { cor[`ai${i}`] = 85.7 * Math.sign(a - b); avisos.push(`24 V direto na entrada AI ${i}: num cartão real a corrente passa do limite de 40 mA.`); } });
  const niveis = {}; for (const b of pai.keys()) { const v = V.get(acha(b)); niveis[b] = v === undefined ? null : Math.round(v * 100) / 100; }
  return { cpuOn, smOn, curto, di, ai: seq(4).map((i) => cor[`ai${i}`]), rx: Object.fromEntries(disp.filter((d) => d.tipo === 'rx').map((d) => [d.id, cor[d.id]])), laco, cargas, niveis, avisos, no: acha };
}

/** Diagnóstico da ligação de cada dispositivo, com a CPU parada e os contatos em aberto: onde está ligado e o que falta. */
function diagnostico(disp, fios) {
  const r = resolver(disp, fios, { ligada: true, fechado: {}, tx: {}, aq: [0, 0], Q: [] }), no = r.no, out = {};
  const mais = no('ps:+'), zero = no('ps:-'), ligado = (b) => fios.some((f) => f[0] === b || f[1] === b), entrada = (n, pre, qt, suf = '') => seq(qt).find((i) => no(`${pre}${i}${suf}`) === n && ligado(`${pre}${i}${suf}`));
  const bom = (txt, x) => ({ nivel: 'ok', txt, ...x }), falta = (txt) => ({ nivel: 'falta', txt }), erro = (txt) => ({ nivel: 'erro', txt });
  for (const d of disp) {
    const [b1, b2] = bornesDe(d), l1 = ligado(b1), l2 = ligado(b2), n1 = no(b1), n2 = no(b2); let q;
    if (!l1 && !l2) q = { nivel: 'solto', txt: 'Sem ligação.' };
    else if (r.curto) q = erro('Curto entre +24 V e 0 V.');
    else if (d.tipo === 'tx') {
      const k = entrada(n2, 'sm:AI', 4, '+'), ki = entrada(n2, 'sm:AI', 4, '-');
      if (n1 === zero || (n2 === mais && n1 !== mais)) q = erro('Polaridade trocada: o borne + vai no +24 V.');
      else if (l1 && n1 !== mais) q = erro('O borne + tem de ir no +24 V da fonte.');
      else if (n2 === zero) q = erro('O borne − foi direto ao 0 V: o laço não passa pelo cartão.');
      else if (!l1) q = falta('Falta o fio do borne + ao +24 V.');
      else if (ki !== undefined) q = erro(`Entrou pelo borne ${ki}− do cartão: troque para o ${ki}+.`);
      else if (k === undefined) q = falta('Falta o fio do borne − até um AI + do SM 1234.');
      else if (no(`sm:AI${k}-`) !== zero) q = falta(`Feche o laço: ligue o AI ${k}− no 0 V da fonte.`);
      else q = bom(`Laço certo em %IW${96 + 2 * k}.`, { ai: k });
    } else if (d.tipo === 'rx') {
      const k = entrada(n1, 'sm:AQ', 2), ki = entrada(n2, 'sm:AQ', 2);
      if (ki !== undefined && ligado(`sm:AQ${ki}`)) q = erro('Polaridade trocada: a saída AQ vai no borne +.');
      else if (n1 === mais) q = erro('O posicionador recebe a corrente da saída AQ, não do +24 V.');
      else if (k === undefined) q = falta('Falta o fio de uma saída AQ até o borne +.');
      else if (n2 !== no(`sm:AQ${k}M`) && n2 !== zero) q = falta(`Falta o retorno: borne − no ${k}M do cartão.`);
      else q = bom(`Laço certo em %QW${96 + 2 * k}.`, { aq: k });
    } else if (d.tipo === 'contato') {
      const lado = n1 === mais ? n2 : n2 === mais ? n1 : null, k = [n1, n2].map((n) => entrada(n, 'cpu:I', 8)).find((x) => x !== undefined);
      if (n1 === zero || n2 === zero) q = erro('Este contato leva +24 V à entrada: tire do 0 V.');
      else if (n1 === mais && n2 === mais) q = erro('Os dois lados do contato estão no +24 V.');
      else if (k === undefined) q = falta('Falta o fio até uma entrada da CPU (DI a).');
      else if (lado === null) q = falta('Falta o comum do contato no +24 V.');
      else if (no('cpu:1M') !== zero) q = falta('O 1M da CPU precisa estar no 0 V.');
      else q = bom(`Ligado em %I0.${k}.`, { i: k });
    } else {
      const k1 = entrada(n1, 'cpu:Q', 6), k2 = entrada(n2, 'cpu:Q', 6), k = k1 !== undefined ? k1 : k2, outro = k1 !== undefined ? n2 : n1;
      if ((n1 === mais && n2 === zero) || (n2 === mais && n1 === zero)) q = erro('Ligado direto na fonte: o CLP não comanda.');
      else if (k === undefined) q = falta('Falta o fio de uma saída da CPU (DQ a).');
      else if (outro === mais) q = erro('O outro lado vai no 0 V: a saída da CPU já fornece +24 V.');
      else if (outro !== zero) q = falta('Falta o retorno no 0 V.');
      else if (no('cpu:3L+') !== mais || no('cpu:3M') !== zero) q = falta('As saídas precisam do 3L+ no +24 V e do 3M no 0 V.');
      else q = bom(`Ligado em %Q0.${k}.`, { q: k });
    }
    out[d.id] = q;
  }
  return out;
}
module.exports = { resolver, diagnostico, bornes, bornesDe, mesmo, FABRICA, BORNES_CLP, R_AI, R_RX };
