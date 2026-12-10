'use strict';
/**
 * Circuito elétrico da bancada (24 Vcc). Cada cabo une dois bornes; bornes unidos por cabos e por contatos fechados
 * formam um "nó". O resolvedor descobre o potencial de cada nó:
 *   24   ligado ao + da fonte, a uma saída do CLP ligada ou à saída (BK) de um sensor PNP atuado
 *   0    ligado ao 0 V da fonte
 *   12   nó "no meio" de duas cargas em série (a tensão se divide e nenhuma das duas atua)
 *   null flutuando (nada puxa o nó)
 * Um nó que só chega à fonte atravessando UMA carga (bobina, lâmpada) fica com o potencial "fraco" do outro lado dela:
 * é o que o multímetro mede num borne A2 solto de uma bobina com +24 V no A1.
 * Uma carga atua quando tem 24 V firmes num borne e 0 V firme no outro, em qualquer sentido (não são polarizadas).
 * As entradas do S7-1200 (sink/source) ligam quando há 24 V entre o borne da entrada e o comum 1M.
 */
const { EL, CLP_I, CLP_Q } = require('./kit');

/** Separa a lista de componentes elétricos no que o resolvedor usa. Refazer sempre que o kit mudar. */
function preparar(lista) {
  return { cargas: lista.filter((c) => c.carga).map((c) => ({ id: c.id, a: `${c.id}:${c.carga[0]}`, b: `${c.id}:${c.carga[1]}`, ohm: c.ohm })), contatos: lista.filter((c) => c.contatos), sensores: lista.filter((c) => c.tipo === 'sensor') };
}
const FABRICA = preparar(EL), CARGAS = FABRICA.cargas;

/**
 * @param fios  [[a, b], ...]
 * @param K     o que preparar() devolveu para o kit vivo (sem ele, vale o kit de fábrica)
 * @param e     { fonte: ligada?, acion: { id: atuado? }, Q: [6 bool] (o que o programa pede), ativos: { idSensor: bool } }
 */
function resolver(fios, e, K = FABRICA) {
  const CARGAS = K.cargas, COM_CONTATOS = K.contatos, SENSORES = K.sensores;
  const pai = new Map();
  const acha = (x) => { if (!pai.has(x)) pai.set(x, x); let r = x; while (pai.get(r) !== r) r = pai.get(r); let y = x; while (pai.get(y) !== r) { const n = pai.get(y); pai.set(y, r); y = n; } return r; };
  const une = (a, b) => { const ra = acha(a), rb = acha(b); if (ra !== rb) pai.set(ra, rb); };
  for (const [a, b] of fios) une(a, b);
  for (const c of COM_CONTATOS) for (const [a, b, t] of c.contatos) if (!!e.acion[c.id] !== (t === 'nf')) une(`${c.id}:${a}`, `${c.id}:${b}`);

  const alertas = [], forte = new Map();
  const n24 = acha('G1:+'), n0 = acha('G1:-');
  const curtoFonte = e.fonte && n24 === n0;
  if (e.fonte && !curtoFonte) { forte.set(n24, 24); forte.set(n0, 0); }
  if (curtoFonte) alertas.push({ nivel: 'erro', id: 'G1', msg: 'Curto-circuito: o +24 V está ligado direto no 0 V. A fonte desarmou (proteção). Desfaça a ligação.' });
  const nf = (b) => { const v = forte.get(acha(b)); return v === undefined ? null : v; };

  // saídas ativas (CLP e sensores) puxam o nó para 24 V; como uma pode alimentar a outra, repete até estabilizar
  const sens = {}, curtoQ = Array(6).fill(false); let clpOn = false, saidasOn = false;
  for (let volta = 0; volta < 4; volta++) {
    let mudou = false;
    const puxa = (borne) => { const no = acha(borne), at = forte.get(no); if (at === 0) return false; if (at !== 24) { forte.set(no, 24); mudou = true; } return true; };
    clpOn = nf('CLP:L+') === 24 && nf('CLP:M') === 0;
    saidasOn = clpOn && nf('CLP:3L+') === 24 && nf('CLP:3M') === 0;
    if (saidasOn) e.Q.forEach((q, i) => { if (q && !puxa(CLP_Q[i])) curtoQ[i] = true; });
    for (const s of SENSORES) {
      const bn = nf(`${s.id}:BN`), bu = nf(`${s.id}:BU`), o = sens[s.id] || (sens[s.id] = { energ: false, invertido: false, saida: false, curto: false });
      o.energ = bn === 24 && bu === 0; o.invertido = bn === 0 && bu === 24;
      o.saida = o.energ && !!e.ativos[s.id];
      if (o.saida && !puxa(`${s.id}:BK`)) o.curto = true;
    }
    if (!mudou) break;
  }
  curtoQ.forEach((c, i) => { if (c) alertas.push({ nivel: 'erro', id: 'CLP', msg: `A saída %Q0.${i} está ligada direto no 0 V: curto na saída do CLP. Ela precisa passar por uma carga (solenoide, bobina ou lâmpada).` }); });
  for (const s of SENSORES) {
    if (sens[s.id].invertido) alertas.push({ nivel: 'erro', id: s.id, msg: `${s.id} com a alimentação invertida: o marrom (BN) vai no +24 V e o azul (BU) no 0 V.` });
    if (sens[s.id].curto) alertas.push({ nivel: 'erro', id: s.id, msg: `A saída (BK, preto) de ${s.id} está ligada direto no 0 V: curto na saída do sensor.` });
  }

  // potencial fraco: atravessa uma carga a partir de um nó firme
  const fraco = new Map();
  const todas = CARGAS.concat(CLP_I.map((b, i) => ({ id: `I${i}`, a: b, b: 'CLP:1M', entrada: true })));
  for (let volta = 0; volta < 3; volta++) for (const c of todas) {
    const ra = acha(c.a), rb = acha(c.b);
    const va = forte.has(ra) ? forte.get(ra) : null, vb = forte.has(rb) ? forte.get(rb) : null;
    const marca = (no, v) => { if (!fraco.has(no)) fraco.set(no, new Set()); fraco.get(no).add(v); };
    if (va !== null && vb === null) marca(rb, va); else if (vb !== null && va === null) marca(ra, vb);
    else if (va === null && vb === null && !c.entrada) { const fa = fraco.get(ra), fb = fraco.get(rb); if (fa && !fb) fa.forEach((v) => marca(rb, v)); else if (fb && !fa) fb.forEach((v) => marca(ra, v)); }
  }
  const nivel = (b) => {
    const no = acha(b); if (forte.has(no)) return forte.get(no);
    const f = fraco.get(no); if (!f) return null; return f.size > 1 ? 12 : [...f][0];
  };

  const energ = {};
  for (const c of CARGAS) {
    const va = nf(c.a), vb = nf(c.b); energ[c.id] = va !== null && vb !== null && va !== vb;
    if (!energ[c.id] && nivel(c.a) === 12 !== (nivel(c.b) === 12) && (va !== null || vb !== null)) alertas.push({ nivel: 'aviso', id: c.id, msg: `${c.id} está em série com outra carga: a tensão se divide (12 V em cada uma) e nenhuma atua. Cada carga precisa do seu próprio caminho até o 0 V.` });
  }
  const um = nf('CLP:1M');
  const entradas = CLP_I.map((b) => { const v = nf(b); return clpOn && v !== null && um !== null && v !== um; });
  const saidas = e.Q.map((q, i) => saidasOn && q && !curtoQ[i]);
  return { nivel, no: acha, energ, sens, entradas, saidas, clpOn, saidasOn, curtoFonte, alertas };
}

/** Resistência vista entre dois bornes (multímetro em Ω, bancada desligada): 0,2 Ω no mesmo nó; a bobina, se estiver entre os dois. */
function resistencia(fios, e, a, b, K = FABRICA) {
  const CARGAS = K.cargas, r = resolver(fios, Object.assign({}, e, { fonte: false, Q: Array(6).fill(false), ativos: {} }), K);
  if (r.no(a) === r.no(b)) return 0.2;
  const entre = CARGAS.filter((c) => (r.no(c.a) === r.no(a) && r.no(c.b) === r.no(b)) || (r.no(c.a) === r.no(b) && r.no(c.b) === r.no(a)));
  if (!entre.length) return Infinity;
  return 1 / entre.reduce((s, c) => s + 1 / c.ohm, 0);
}

/** Quem está ligado (só por cabos) em cada entrada e saída do CLP: dá nome às variáveis do Ladder. */
function mapaClp(fios) {
  const pai = new Map(), acha = (x) => { if (!pai.has(x)) pai.set(x, x); let r = x; while (pai.get(r) !== r) r = pai.get(r); return r; }, une = (a, b) => { pai.set(acha(a), acha(b)); };
  for (const [a, b] of fios) une(a, b);
  const grupos = new Map(); for (const k of pai.keys()) { const r = acha(k); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(k); }
  const fixo = new Set([acha('G1:+'), acha('G1:-')]);
  const quem = (borne) => { const r = acha(borne); if (fixo.has(r)) return null; const o = (grupos.get(r) || []).filter((k) => !k.startsWith('CLP:') && !k.startsWith('G1:')); return o.length ? o[0] : null; };
  return { I: CLP_I.map(quem), Q: CLP_Q.map(quem) };
}

module.exports = { resolver, resistencia, mapaClp, preparar, CARGAS };
