'use strict';
/**
 * Circuito elétrico da bancada: fonte 24 Vcc, botoeiras, cabos dos sensores e bornes do CLP.
 *
 * Cada fio une dois bornes. Bornes unidos formam um "nó". O resolvedor descobre o potencial de cada nó:
 *   24 V -> ligado ao + da fonte, ou puxado por uma saída PNP (ou push-pull) ligada
 *   0 V  -> ligado ao - da fonte, ou puxado por uma saída NPN (ou push-pull) desligada/ligada conforme o tipo
 *   null -> flutuando (nada puxa o nó)
 * As entradas são bidirecionais (sink/source): ligam quando há 24 V entre o borne da entrada e o comum do grupo,
 * em qualquer sentido. É isso que faz o comum decidir PNP ou NPN. O CLP de referência é o SIMATIC S7-1200:
 *   CPU 1212C DC/DC/DC   I0.0 a I0.7, um comum só (1M)
 *   SM 1221 DI 8x24 Vcc  I8.0 a I8.3 com o comum 1M do módulo e I8.4 a I8.7 com o comum 2M
 */

const N_EST = 4;
/** As 16 entradas: índice 0 a 7 = CPU (I0.x), 8 a 15 = SM 1221 (I8.x). */
const ENTRADAS = Array.from({ length: 16 }, (_, i) => (i < 8
  ? { i, borne: `clp:I${i}`, comum: 'clp:1M', end: `I0.${i}`, grupo: 0, nomeComum: '1M da CPU' }
  : { i, borne: `sm:I${i - 8}`, comum: i < 12 ? 'sm:1M' : 'sm:2M', end: `I8.${i - 8}`, grupo: i < 12 ? 1 : 2, nomeComum: `${i < 12 ? '1M' : '2M'} do SM 1221` }));
const BORNES_FIXOS = ['ps:+', 'ps:-', 'clp:L+', 'clp:M', 'clp:1M', 'sm:1M', 'sm:2M', 'b1:13', 'b1:14', 'b2:11', 'b2:12'].concat(ENTRADAS.map((e) => e.borne));
const FIOS_FABRICA = [['ps:+', 'clp:L+'], ['ps:-', 'clp:M'], ['ps:-', 'clp:1M'], ['ps:+', 'b1:13'], ['b1:14', 'clp:I0'], ['ps:+', 'b2:11'], ['b2:12', 'clp:I1']];
const grupoDe = (i) => ENTRADAS[i].comum;

/** Bornes válidos agora (os dos sensores dependem do que está instalado). */
function bornesValidos(estacoes, POR_ID) {
  const v = new Set(BORNES_FIXOS);
  estacoes.forEach((e, n) => { if (e) POR_ID[e.id].fios.forEach((f) => v.add(`s${n + 1}:${f.t}`)); });
  return v;
}
const ehCaboSensor = (b) => /^s\d:/.test(b);

/**
 * Resolve o circuito.
 * @param fios      [[a, b], ...]
 * @param fonteLigada
 * @param botoes    { b1: apertado?, b2: apertado? }   (B1 é NA: fecha apertado; B2 é NF: abre apertado)
 * @param sens      [{ n, saida: 'PNP'|'NPN'|'PP', temWh, temEmissor, bk: ligada?, wh: ligada? }] (bk/wh pedidos pelo sensor, se energizado)
 */
function resolver(fios, fonteLigada, botoes, sens) {
  const pai = new Map();
  const acha = (x) => { if (!pai.has(x)) pai.set(x, x); let r = x; while (pai.get(r) !== r) r = pai.get(r); pai.set(x, r); return r; };
  const une = (a, b) => { const ra = acha(a), rb = acha(b); if (ra !== rb) pai.set(ra, rb); };
  for (const [a, b] of fios) une(a, b);
  if (botoes.b1) une('b1:13', 'b1:14');
  if (!botoes.b2) une('b2:11', 'b2:12');

  const n24 = acha('ps:+'), n0 = acha('ps:-');
  const curtoFonte = fonteLigada && n24 === n0;
  const viva = fonteLigada && !curtoFonte;
  const forte = new Map();                 // nó -> 24 | 0 (fonte ou saída de sensor)
  if (viva) { forte.set(n24, 24); forte.set(n0, 0); }
  const nivelForte = (b) => { const v = forte.get(acha(b)); return v === undefined ? null : v; };

  const out = sens.map((s) => {
    const p = `s${s.n}:`;
    const bn = nivelForte(p + 'bn'), bu = nivelForte(p + 'bu');
    const energ = bn === 24 && bu === 0;
    const invertido = bn === 0 && bu === 24;
    const emissor = !s.temEmissor || (nivelForte(p + 'ebn') === 24 && nivelForte(p + 'ebu') === 0);
    return { n: s.n, energ, invertido, emissor, falha: invertido ? 'invertido' : null, bk: false, wh: false };
  });

  /** Segunda fase: as saídas dos sensores energizados puxam os nós. Devolve o resultado completo. */
  function fechar(pedidos) {           // pedidos: { [n]: { bk, wh } }
    const curto = new Set();
    const puxa = (n, borne, valor) => {
      const no = acha(borne);
      if (no === borne && !fios.some(([a, b]) => a === borne || b === borne)) return;   // fio solto: não liga em nada
      const atual = forte.get(no);
      if (atual !== undefined && atual !== valor) { curto.add(n); return; }              // saída contra um potencial oposto
      forte.set(no, valor);
    };
    sens.forEach((s, i) => {
      const o = out[i]; if (!o.energ) return;
      const ped = pedidos[s.n] || {};
      o.bk = !!ped.bk; o.wh = !!ped.wh && s.temWh;
      const alto = s.saida !== 'NPN', pp = s.saida === 'PP';
      const p = `s${s.n}:`;
      if (o.bk) puxa(s.n, p + 'bk', alto ? 24 : 0); else if (pp) puxa(s.n, p + 'bk', 0);
      if (s.temWh) { if (o.wh) puxa(s.n, p + 'wh', alto ? 24 : 0); else if (pp) puxa(s.n, p + 'wh', 0); }
    });
    out.forEach((o) => { if (curto.has(o.n)) o.falha = 'curto'; });

    const clpOn = nivelForte('clp:L+') === 24 && nivelForte('clp:M') === 0;
    const entradas = [];
    const fraco = new Map();               // nó flutuante ligado a uma entrada: a entrada puxa de leve para o comum
    for (const en of ENTRADAS) {
      const a = nivelForte(en.borne), c = nivelForte(en.comum);
      entradas.push(a !== null && c !== null && a !== c);
      if (a === null && c !== null) fraco.set(acha(en.borne), c);
    }
    const niveis = {};
    for (const b of pai.keys()) {
      const no = acha(b);
      niveis[b] = forte.has(no) ? forte.get(no) : (fraco.has(no) ? fraco.get(no) : null);
    }
    return { sens: out, entradas, clpOn, curtoFonte, niveis, nos: (b) => acha(b) };
  }
  return { sens: out, fechar, curtoFonte };
}

/**
 * Gabarito: os fios certos para ligar o sensor da estação n.
 * PNP e push-pull pedem o comum no 0 V; NPN pede o comum no +24 V. O grupo da CPU (1M) já está no 0 V por causa
 * das botoeiras, então NPN só entra no SM 1221. Um grupo que já tem sensor do outro tipo é recusado.
 * @returns { entrada, fios, comum, comumEm } ou { erro }
 */
function gabarito(n, modelo, fiosAtuais, entradaPedida) {
  const npn = modelo.saida === 'NPN', quer = npn ? 'ps:+' : 'ps:-', outro = npn ? 'ps:-' : 'ps:+';
  const liga = (a, b) => fiosAtuais.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const usada = (en) => fiosAtuais.some(([x, y]) => x === en.borne || y === en.borne);
  const grupoOcupado = (g) => ENTRADAS.some((en) => en.grupo === g && fiosAtuais.some(([x, y]) => (x === en.borne && ehCaboSensor(y)) || (y === en.borne && ehCaboSensor(x))));
  const serve = (g) => {
    const comum = ENTRADAS.find((en) => en.grupo === g).comum;
    if (g === 0) return !npn && !liga(comum, 'ps:+');
    return !(liga(comum, outro) && grupoOcupado(g));
  };
  let en;
  if (entradaPedida !== undefined && entradaPedida !== null) {
    en = ENTRADAS[entradaPedida];
    if (!en) return { erro: 'Entrada inválida.' };
    if (en.grupo === 0 && npn) return { erro: 'As entradas I0.0 a I0.7 da CPU dividem o comum 1M com as botoeiras, que está no 0 V. Sensor NPN precisa do comum no +24 V: use o módulo SM 1221 (I8.0 a I8.7).' };
    if (!serve(en.grupo)) return { erro: `O comum ${en.nomeComum} já está no potencial oposto por causa de outro sensor. PNP e NPN não podem dividir o mesmo grupo de entradas.` };
  } else {
    en = ENTRADAS.find((e) => e.i >= 2 && serve(e.grupo) && !usada(e));
    if (!en) return { erro: 'Não há entrada livre num grupo que sirva para esse sensor.' };
  }
  const p = `s${n}:`;
  const novos = [[p + 'bn', 'ps:+'], [p + 'bu', 'ps:-'], [p + 'bk', en.borne]];
  if (modelo.fios.some((f) => f.t === 'ebn')) novos.push([p + 'ebn', 'ps:+'], [p + 'ebu', 'ps:-']);
  novos.push([en.comum, quer]);
  return { entrada: en.i, end: en.end, fios: novos, comum: en.comum, nomeComum: en.nomeComum, comumEm: quer, borne: en.borne };
}

module.exports = { resolver, gabarito, bornesValidos, ehCaboSensor, grupoDe, ENTRADAS, BORNES_FIXOS, FIOS_FABRICA, N_EST };
