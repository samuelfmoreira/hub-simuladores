/* Laboratório de Acionamentos - ajustes com o mouse: cada botão, trimpot, seletor ou manípulo dos aparelhos 3D, com a faixa e o passo dele.
 * A cena, o painel, o "Ver de perto" e a frente do aparelho usam a mesma tabela: segurar e arrastar, ou a rodinha do mouse. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.RWF) { require('./componentes.js'); require('./seguranca.js'); require('./forca.js'); }
  const br = (v, d = 1) => Number(v).toFixed(d).replace('.', ','), lim = (v, a, z) => Math.max(a, Math.min(z, v)), T = SIM.TIPOS;

  // ================================================================ relé de tempo: a faixa (botão de cima) e o multiplicador (botão de baixo) são independentes
  const FX = SIM.FAIXAS = [[1, '1 s'], [3, '3 s'], [10, '10 s'], [30, '30 s'], [100, '100 s'], [300, '300 s'], [180, '3 min'], [600, '10 min']];
  /** faixa em uso: a que o aluno escolheu, se o tempo couber nela; senão, a menor que serve */
  SIM.faixaRTW = (t, fx) => { let i = fx; if (!(i >= 0 && FX[i] && t <= FX[i][0] * 1.0001 && t >= FX[i][0] * 0.0999)) i = [0, 1, 2, 3, 4, 5, 7].find((k) => t <= FX[k][0] * 1.0001); if (i === undefined) i = 7; return { i, f: FX[i][0], k: Math.max(0.1, t / FX[i][0]) }; };
  const seg = (t) => (t >= 60 && t % 60 === 0 ? `${t / 60} min` : `${br(t, t < 10 ? 2 : 1).replace(/,?0+$/, '')} s`), casas = (v) => +v.toFixed(3);
  SIM.textoTempo = seg;

  // ================================================================ tabela: tipo do aparelho -> botão -> { n nome, a mínimo, z máximo, p passo, v lê, por muda, t texto }
  const D = SIM.DIAIS = {}, st = (k) => ({ v: (c) => c.st[k], por: (c, v) => ({ [k]: v }) }), pos = (L) => ({ a: 0, z: L.length - 1, p: 1, passos: 1 });
  const tempo = { aj: (c) => (c.st.modo === 'C2' ? { n: 'Tempo ligado', a: 0.5, z: 30, p: 0.5, ...st('t'), t: (q) => seg(q.st.t) } : { n: 'Faixa', ...pos(FX), v: (q) => SIM.faixaRTW(q.st.t, q.st.fx).i, por: (q, v) => ({ fx: v, t: casas(FX[v][0] * lim(SIM.faixaRTW(q.st.t, q.st.fx).k, 0.1, 1)) }), t: (q) => { const f = SIM.faixaRTW(q.st.t, q.st.fx); return `${FX[f.i][1]} × ${br(f.k, 2)} = ${seg(q.st.t)}`; } }),
    aj2: (c) => (c.st.modo === 'C2' ? { n: 'Tempo desligado', a: 0.5, z: 30, p: 0.5, v: (q) => q.st.t2 || q.st.t, por: (q, v) => ({ t2: v }), t: (q) => seg(q.st.t2 || q.st.t) } : { n: 'Tempo', a: 0.1, z: 1, p: 0.01, v: (q) => SIM.faixaRTW(q.st.t, q.st.fx).k, por: (q, v) => { const f = SIM.faixaRTW(q.st.t, q.st.fx); return { fx: f.i, t: casas(f.f * v) }; }, t: (q) => { const f = SIM.faixaRTW(q.st.t, q.st.fx); return `${br(f.k, 2)} × ${FX[f.i][1]} = ${seg(q.st.t)}`; } }) };
  D.tr = D.ty = tempo;
  D.rfase = { aj: { n: 'Limite de falta de fase', a: 70, z: 90, p: 1, ...st('aj'), t: (c) => `${br(c.st.aj, 0)} % da tensão` } };
  D.rtens = { aj: { n: 'Subtensão', a: 3, z: 15, p: 1, ...st('sub'), t: (c) => `− ${br(c.st.sub, 0)} %` }, aj2: { n: 'Sobretensão', a: 3, z: 15, p: 1, ...st('sob'), t: (c) => `+ ${br(c.st.sob, 0)} %` } };
  D.nivel = { aj: { n: 'Sensibilidade', a: 0, z: 100, p: 1, ...st('sens'), t: (c) => `${br(c.st.sens, 0)} kΩ` } };
  D.csd = { aj: { n: 'Largura do pulso', a: 0.2, z: 3, p: 0.1, ...st('t'), t: (c) => `${br(c.st.t)} s` } };
  const RF = Object.keys(SIM.RWF); D.rt = { aj: { n: 'Corrente de ajuste', a: 1.2, z: 4, p: 0.05, ...st('aj'), t: (c) => `${br(c.st.aj, 2)} A` }, fn: { n: 'Tecla R', ...pos(RF), v: (c) => Math.max(0, RF.indexOf(c.st.fn)), por: (c, v) => ({ fn: RF[v] }), t: (c) => `${c.st.fn}: ${SIM.RWF[c.st.fn][1].toLowerCase()}` } };
  D.dmotor = { aj: { n: 'Corrente de ajuste', a: 2.5, z: 4, p: 0.05, ...st('aj'), t: (c) => `${br(c.st.aj, 2)} A` } };
  const trim = (n, k, a, z, p, t) => ({ n, a, z, p, v: (c) => c.dev.trim[k], por: (c, v) => { c.dev.trim[k] = casas(v); return null; }, t: (c) => t(c.dev.trim[k]) }), pc = (v) => `${br(v * 100, 0)} %`;
  D.ssw = { current: trim('Motor Current', 'current', 0.3, 1, 0.01, pc), pedestal: trim('Pedestal Voltage', 'pedestal', 0.3, 0.8, 0.01, pc), accel: trim('Accel Time', 'accel', 1, 20, 0.5, (v) => `${br(v)} s`), decel: trim('Decel Time', 'decel', 0, 20, 0.5, (v) => (v ? `${br(v)} s` : 'OFF')) };
  D.pot = { pot: { n: 'Potenciômetro', a: 0, z: 1, p: 0.001, v: (c) => c.st.pos, por: (c, v) => ({ pos: v }), t: (c) => `${br(c.st.pos * 100, 1)} % do curso` } };
  D.gerador = { gerknob: (c) => { const V = c.st.modo === 'V'; return { n: 'Sinal', a: 0, z: V ? 10 : 24, p: V ? 0.05 : 0.1, ...st('valor'), t: (q) => (V ? `${br(q.st.valor, 2)} V` : `${br(q.st.valor, 1)} mA`) }; } };
  for (const k of ['res', 'ind', 'cap']) D[k] = { val: { n: 'Valor', ...pos(SIM.VALS[k]), ...st('v'), t: (c) => SIM.textoValor(c) } };
  for (const k of ['motor', 'motorm', 'motord']) D[k] = { carga: { n: 'Freio (carga no eixo)', a: 0, z: 2, p: 0.05, v: (c) => (c.dev ? c.dev.carga : c.st.carga), por: (c, v) => ({ carga: v }), t: (c) => `${br((c.dev ? c.dev.carga : c.st.carga) * 100, 0)} % da nominal` } };
  D.eletrodo = { nivel: { n: 'Nível', a: 0, z: 1, p: 0.01, vert: 1, v: (c) => c.st.n, por: (c, v) => ({ n: v, modo: 'mao' }), t: (c) => `${br(c.st.n * 100, 0)} %` } };
  D.multi = { mmknob: { n: 'Chave', a: 0, z: 9, p: 1, passos: 1, v: (c) => SIM.mmPos(c.st.modo), por: (c, v, B) => { SIM.giraMulti(B, v); return null; }, t: () => '' } };
  D.alic = { alknob: { n: 'Chave', a: 0, z: 8, p: 1, passos: 1, v: (c) => c.st.pos, por: (c, v, B) => { SIM.giraAlic(B, v); return null; }, t: () => '' } };
  // osciloscópio: escala e posição de cada canal, base de tempo, atraso e nível do disparo
  const canal = (i, m) => (c) => { const h = c.st.ch.map((q) => Object.assign({}, q)); Object.assign(h[i], m); return { ch: h }; }, osc = D.osc = { tb: { n: 'Base de tempo', a: 0, z: 17, p: 1, passos: 1, inv: 1, ...st('tb'), t: (c) => `${SIM.oscTempo ? SIM.oscTempo(SIM.OSC_TB[c.st.tb]) : SIM.OSC_TB[c.st.tb] + ' s'}/div` }, pos: { n: 'Posição horizontal', a: -5, z: 5, p: 0.1, ...st('pos'), t: (c) => `${br(c.st.pos)} div` },
    trig: (c) => { const f = c.st.trig.f, e = f === 'rede' ? 1 : SIM.oscDiv(c.st.ch[f]); return { n: 'Nível do disparo', a: -4, z: 4, p: 0.05, v: (q) => q.st.trig.n / e, por: (q, v) => ({ trig: Object.assign({}, q.st.trig, { n: casas(v * e) }) }), t: (q) => (f === 'rede' ? 'pela rede' : `${br(q.st.trig.n, e < 1 ? 2 : 1)} ${q.st.ch[f].tipo === 'I' ? 'A' : 'V'}`) }; } };
  for (let i = 0; i < 4; i++) { osc['v' + i] = (c) => ({ n: `CH${i + 1} vertical`, a: 0, z: c.st.ch[i].tipo === 'I' ? 10 : 9, p: 1, passos: 1, inv: 1, v: (q) => q.st.ch[i].v, por: (q, v) => canal(i, { v })(q), t: (q) => `${br(SIM.oscDiv(q.st.ch[i]), SIM.oscDiv(q.st.ch[i]) < 1 ? 2 : 0)} ${q.st.ch[i].tipo === 'I' ? 'A' : 'V'}/div` }); osc['y' + i] = { n: `CH${i + 1} posição`, a: -4, z: 4, p: 0.1, v: (q) => q.st.ch[i].y || 0, por: (q, v) => canal(i, { y: v })(q), t: (q) => `${br(q.st.ch[i].y || 0)} div` }; }
  // Minipa MO-1104C: Scale e Position verticais valem para o canal escolhido (tecla CH1 a CH4); o botão M move o cursor escolhido
  osc.vs = (c) => osc['v' + (c.st.sel || 0)](c); osc.ys = (c) => osc['y' + (c.st.sel || 0)]; osc.m = (c) => { const k = c.st.curSel === 'b' ? 'b' : 'a', kk = c.st.cur.m === 3 ? 't' + k : k; return { n: `Botão M: cursor ${k.toUpperCase()}`, a: -6, z: 6, p: 0.1, v: (q) => (q.st.cur[kk] === undefined ? (k === 'a' ? -2 : 2) : q.st.cur[kk]), por: (q, v) => ({ cur: Object.assign({}, q.st.cur, { [kk]: v }) }), t: (q) => (q.st.cur.m ? `${br(q.st.cur[kk] || 0)} div` : 'ligue os cursores na tecla Cursor') }; };

  /** o raio do ponteiro acerta também o que está escondido: só vale o que está à vista */
  SIM.aVista = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const chave = (u) => u && u.tipo === 'teclaR' ? 'fn' : u && (u.k && !/^(mm|al)/.test(u.tipo) ? u.k : u.tipo);
  /** botão que o objeto 3D representa, ou null se ele não regula nada */
  SIM.dial = (c, u) => { const L = c && D[c.tipo], d = L && u && u.kind === 'ctl' && L[chave(u)]; return d ? (typeof d === 'function' ? d(c) : d) : null; };
  SIM.textoDial = (c, u) => { const d = SIM.dial(c, u); if (!d) return ''; const t = d.t(c); return t ? `${d.n}: ${t}` : d.n; };
  /** começa a girar: guarda a posição (0 a 1) para o passo não comer o movimento */
  SIM.giraIni = (c, u) => { const d = SIM.dial(c, u); return d ? { c, u, x: (d.v(c) - d.a) / (d.z - d.a) } : null; };
  /** gira dx (fração do curso). Devolve true se o valor mudou. */
  SIM.giraAnda = (B, q, dx) => { const d = SIM.dial(q.c, q.u); if (!d) return false; q.x = lim(q.x + (d.inv ? -dx : dx), 0, 1); const v = +(lim(Math.round((d.a + q.x * (d.z - d.a)) / d.p) * d.p, d.a, d.z)).toFixed(4); if (Math.abs(v - d.v(q.c)) < d.p * 0.4) return false; const m = d.por(q.c, v, B); if (m) { if (B && B.comp(q.c.id) === q.c) B.acao(q.c.id, m); else Object.assign(q.c.st, m); } return true; };
  /** rodinha: um passo por dente nos seletores; nos outros, um vinte avos do curso (com Shift, um passo) */
  SIM.giraRoda = (B, c, u, s, fino) => { const d = SIM.dial(c, u); if (!d) return false; const q = SIM.giraIni(c, u), n = (d.z - d.a) / d.p; return SIM.giraAnda(B, q, s * (d.passos || fino || n <= 20 ? 1 / n : Math.max(1 / n, 0.025))); };
  void T;
})(typeof globalThis !== 'undefined' ? globalThis : this);
