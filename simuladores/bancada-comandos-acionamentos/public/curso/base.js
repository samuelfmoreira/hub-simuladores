/* Laboratório de Acionamentos - a linguagem das aulas. Uma aula é uma montagem e uma lista de passos; o mesmo texto serve para a tela, para o
 * "Fazer para mim" e para o teste automático, que monta e confere todas as aulas sem ninguém clicar. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; SIM.CURSOS = SIM.CURSOS || {};
  // ---------------------------------------------------------------- fios: "Q1.2>R1.1" (o sinal ! pede o fio direto entre os dois bornes)
  const pares = (t) => (t || '').trim().split(/\s+/).filter(Boolean).flatMap((s) => { const d = s.endsWith('!'), [c, cor] = s.replace(/!$/, '').split(':'), p = c.split('>'); return p.slice(1).map((q, i) => ({ a: p[i], b: q, cor: cor || '', d })); });
  const acha = (b, a, c) => b.fios.find((f) => (f.a === a && f.b === c) || (f.a === c && f.b === a));
  const temPar = (b, p) => { const f = acha(b, p.a, p.b); if (f && f.a !== p.a) { f.a = p.a; f.b = p.b; b.sujo = true; b.avisaVirou && b.avisaVirou(f); } return !!f || (!p.d && b.fioEntre(p.a, p.b)); };
  const ligaPar = (b, p) => { if (!temPar(b, p)) { if (!b.existe(p.a) || !b.existe(p.b)) throw new Error(`borne inexistente: ${p.a} ${p.b}`); b.addFio(p.a, p.b, p.cor); } };
  const liga = (b, t) => pares(t).forEach((p) => ligaPar(b, p)), tira = (b, t) => pares(t).forEach((p) => { const f = acha(b, p.a, p.b); if (f) b.removerFio(f.id); });

  // ---------------------------------------------------------------- ações: "X1:1 Q1:1 S1! 2 S0! 1" (número = espera em segundos)
  const estado = (b, id, v) => { const c = b.comp(id); if (!c) throw new Error('sem ' + id); const t = c.tipo; if (t === 'rede') b.acao(id, { ligada: !!v }); else if (t === 'chave3') b.acao(id, { p: v }); else if (['chave', 'fimc', 'boia', 'porta', 'trava', 'cortina', 'sind', 'scap', 'sfoto', 'press'].includes(t)) b.acao(id, { on: !!v }); else if (['emerg', 'emergs', 'bot', 'botl', 'soft', 'palm', 'cabo', 'pedal'].includes(t)) b.acao(id, { ap: !!v }); else if (t === 'pot') b.acao(id, { pos: v }); else if (t === 'eletrodo') b.acao(id, { n: v }); else if (t === 'rt') { b.acao(id, { disp: false }); c.th = 0; } else b.acao(id, { fechado: !!v }); };
  /** transforma a receita em passos [função | segundos] */
  const receita = (r) => (Array.isArray(r) ? r : [r]).flatMap((x) => typeof x !== 'string' ? [x] : x.trim().split(/\s+/).filter(Boolean).flatMap((k) => { if (/^[\d.]+$/.test(k)) return [+k]; const m = /^([A-Z][A-Za-z0-9]*)(!|\+|-|:([\d.]+))$/.exec(k); if (!m) throw new Error('ação: ' + k); if (m[2] === '!') return [(b) => estado(b, m[1], 1), 0.35, (b) => estado(b, m[1], 0), 0.15]; return [(b) => estado(b, m[1], m[2] === '+' ? 1 : m[2] === '-' ? 0 : +m[3])]; }));

  // ---------------------------------------------------------------- multímetro e osciloscópio
  const MODO = { V: 1, CC: 2, R: 3, BIP: 4 };
  /** o mesmo no alicate ET-3367C, que também tem pontas: posições da chave que servem e a função da tecla FUNC */
  const MAL = { V: { p: [3, 2], fn: 0 }, CC: { p: [3, 2], fn: 1 }, R: { p: [4], fn: 0 }, BIP: { p: [4], fn: 1 } };
  const medeMM = (b, modo, a, c) => { const m = b.porTipo('multi'); b.acao(m.id, Object.assign({ modo: MODO[modo], pv: a, pc: c }, SIM.mmLimpo())); };
  const medeAl = (b, modo, a, c) => b.acao(b.porTipo('alic').id, { pos: MAL[modo].p[0], fn: MAL[modo].fn, vfd: 0, hz: 0, rg: null, rel: null, h: 0, apv: a, apc: c });
  /** mede com o aparelho que a pessoa escolheu (o multímetro, se não escolheu) */
  const mede = (b, modo, a, c) => (b.medeCom === 'alic' ? medeAl : medeMM)(b, modo, a, c);
  const mediu = (b, modo, a, c) => { const m = b.porTipo('multi').st, n = (x, y) => x && (x === y || b.mesmo(x, y)); return m.modo === MODO[modo] && (m.jk || 'V') === 'V' && ((n(m.pv, a) && n(m.pc, c)) || (modo !== 'CC' && n(m.pv, c) && n(m.pc, a))); };
  const mediuAl = (b, modo, a, c) => { const q = b.porTipo('alic'), s = q && q.st, M = MAL[modo], n = (x, y) => x && (x === y || b.mesmo(x, y)); return !!s && !s.h && M.p.includes(s.pos) && (s.fn || 0) === M.fn && ((n(s.apv, a) && n(s.apc, c)) || (modo !== 'CC' && n(s.apv, c) && n(s.apc, a))); };
  /** leitura de quem mediu estes dois pontos na função certa e passou no teste f: vale o multímetro ou o alicate com as pontas */
  const leu = (b, modo, a, c, f) => [mediu(b, modo, a, c) && b.leitura, mediuAl(b, modo, a, c) && b.leituraAl].find((l) => l && (!f || f(l))) || null;
  const VD = SIM.OSC_V, AD = SIM.OSC_A, TB = SIM.OSC_TB, perto = (L, v) => L.reduce((m, x, i) => (Math.abs(Math.log(x / v)) < Math.abs(Math.log(L[m] / v)) ? i : m), 0);
  /** canais: { 1: 'V X1.L1 X1.N 100', 2: 'I X1.L1>Q1.1 1 10' , tb: 0.005, mat: '1*2', filtro: 1 } (corrente: fio, A/div, quantas voltas do fio na garra são ignoradas) */
  const canais = (s) => [1, 2, 3, 4].filter((k) => s[k]).map((k) => { const p = s[k].split(/\s+/); return p[0] === 'V' ? { k, tipo: 'V', a: p[1], b: p[2], v: +p[3] || 100, f: p[4] === 'f' } : { k, tipo: 'I', fio: pares(p[1])[0], v: +p[2] || 1, f: p[3] === 'f' }; });
  function poeOsc(b, s) { const o = b.porTipo('osc').st, C = canais(s); o.ch.forEach((c, i) => { c.on = false; void i; }); for (const c of C) { const ch = o.ch[c.k - 1]; Object.assign(ch, { on: true, tipo: c.tipo, y: 0, inv: false, ac: 'CC', filtro: !!c.f }); if (c.tipo === 'V') { o['a' + c.k] = c.a; o['b' + c.k] = c.b; ch.v = perto(VD, c.v); } else { temPar(b, c.fio); const f = acha(b, c.fio.a, c.fio.b); o['g' + c.k] = f ? f.id : null; ch.v = perto(AD, c.v); } }
    o.tb = perto(TB, s.tb || 0.005); o.pos = 0; o.parado = false; o.trig = Object.assign(o.trig, { f: C[0].k - 1, n: s.n || 0, b: 1, m: s.trig || 'AUTO' }); o.mat = s.mat || ''; o.xy = !!s.xy; o.fft = s.fft || 0; if (s.med) o.med = s.med; b.aoGravar(); }
  function oscOk(b, s) { const o = b.porTipo('osc').st, n = (x, y) => !!x && (x === y || b.mesmo(x, y)); return canais(s).every((c) => { const ch = o.ch[c.k - 1]; if (!ch.on || ch.tipo !== c.tipo) return false; if (c.tipo === 'V') return n(o['a' + c.k], c.a) && n(o['b' + c.k], c.b); const f = acha(b, c.fio.a, c.fio.b); if (f && o['g' + c.k] === f.id) { temPar(b, c.fio); return true; } return false; }) && (!s.mat || o.mat === s.mat); }
  /** defasagem entre dois canais, em graus (negativo = o segundo está atrasado) */
  const fase = (b, i = 0, j = 1) => SIM.faseOsc(SIM.quadroOsc(b), i, j);

  // ---------------------------------------------------------------- verificações curtas usadas nas aulas
  const H = { lig: (b, id) => !!b.comp(id).st.fechado, ac: (b, id) => !!b.comp(id).st.aceso, rpm: (b, id) => (id ? b.comp(id).dev.rpm : b.motor.rpm), pe: (x, y, t) => Math.abs(x - y) <= t, viva: (b) => b.porTipo('rede').st.ligada && !b.porTipo('rede').st.desarmada, I: (b, id) => (id ? b.comp(id).iL || 0 : b.iLinha), mede, medeMM, mediu, leu, poeOsc, oscOk, fase, liga, tira, estado,
    par: (L, id) => (b) => (id ? b.comp(id).dev : b.inv).parametrizar(L), ajuste: (id, o) => (b) => { const c = b.comp(id); if (c.tipo === 'ssw') { Object.assign(c.dev.trim, o); b.aoGravar(); } else if (c.dev && c.dev.D) { if ('travado' in o) c.dev.travado = o.travado; b.acao(id, o); } else b.acao(id, o); }, tecla: (k, id) => (b) => (id ? b.comp(id).dev : b.inv).hmi.tecla(k) };

  // ---------------------------------------------------------------- passos
  const L = (t, p, o) => ({ k: 'ler', t, p, ...o }), F = (t, p, f, o) => ({ k: 'fios', t, p, f, ...o }), T = (t, p, f, o) => ({ k: 'tira', t, p, f, ...o }), A = (t, p, faz, ok, o) => ({ k: 'acao', t, p, faz, ok, ...o }), P = (q, op, c, ex, o) => ({ k: 'per', t: 'Pense e responda', q, op, c, ex, ...o });
  const M = (t, p, modo, a, c, esp, o) => ({ k: 'med', t, p, modo, a, c, esp, faz: [(b) => mede(b, modo, a, c), 0.4], ok: (b) => { const f = (l) => !esp || (l.v !== undefined && l.v >= esp[0] && l.v <= esp[1]); return o && o.so ? mediu(b, modo, a, c) && f(b.leitura) : !!leu(b, modo, a, c, f); }, ...o });
  const O = (t, p, s, o) => ({ k: 'osc', t, p, s, faz: [(b) => poeOsc(b, s), 0.3], ok: (b, m) => oscOk(b, s) && (!o || !o.ve || o.ve(b, m)), ...o });
  const C = (t, p, un, v, ex, o) => ({ k: 'conta', t, p, un, v, ex, tol: 0.05, ...o });

  /** garra do alicate num fio: G(título, texto, 'R1.2>X1.N', [mín, máx]) */
  const G = (t, p, f, esp, o) => { const w = () => pares(f)[0], id = (b) => { const x = acha(b, w().a, w().b); return x && x.id; }; return { k: 'acao', t, p, onde: [w().a, w().b], faz: [(b) => { temPar(b, w()); b.acao(b.porTipo('alic').id, { fio: id(b), pos: 6, fn: 0, n: 1, rel: null, h: 0, vfd: 0 }); }, 0.5], ok: (b) => { const i = id(b), al = b.porTipo('alic').st; if (!i || al.fio !== i || b.sujo || ![6, 7].includes(al.pos) || al.fn) return false; if (!esp) return true; const v = b.iFio(i); return v >= esp[0] && v <= esp[1]; }, le: (b) => { const al = b.porTipo('alic').st, i = al.fio; return i && (![6, 7].includes(al.pos) || al.fn) ? 'gire o alicate para 60/600 A, em CA' : i ? b.iFio(i).toFixed(2).replace('.', ',') + ' A' : 'alicate fora do fio'; }, ...o }; };

  /** faz de uma vez os passos anteriores ao passo n, como se a pessoa tivesse feito: fios, chaves, ajustes e medidas */
  function refaz(b, a, n) { b.acelTermico = a.acel || 1; b.arranjo(a.pecas, a.rede || 220); if (a.base) liga(b, a.base); if (a.ini) a.ini(b); b.avanca(0.05); for (const p of a.pas.slice(0, n)) umPasso(b, p); }
  function umPasso(b, p, ve) { if (p.prep) p.prep(b); if (p.k === 'fios') liga(b, p.f); else if (p.k === 'tira') tira(b, p.f); if (p.faz) for (const x of receita(p.faz)) { if (typeof x === 'number') b.avanca(x); else x(b); if (ve) ve(); } b.avanca(0.05); }
  /** chaves que alimentam a montagem: geral, disjuntores e DR */
  const CHAVES = /^(rede|disj\d?|dr|dmotor)$/, ligadas = (b) => b.comps.filter((c) => CHAVES.test(c.tipo) && (c.tipo === 'rede' ? c.st.ligada && !c.st.desarmada : c.st.fechado)).map((c) => c.id);
  /** percorre a aula numa bancada à parte, em fatias curtas, e devolve por passo as chaves que deveriam estar ligadas do começo ao fim dele (menos as que o próprio passo mexe) */
  function* energias(a, R) {
    const b = new SIM.Bancada({ pecas: 'X1 |' }); refaz(b, a, 0); yield; for (let i = 0; i < a.pas.length; i++) { const p = a.pas[i]; let L = ligadas(b); const ve = () => { const q = ligadas(b); L = L.filter((x) => q.includes(x)); }; if (p.prep) p.prep(b); if (p.k === 'fios') liga(b, p.f); else if (p.k === 'tira') tira(b, p.f); for (const x of p.faz ? receita(p.faz) : []) { if (typeof x === 'number') { for (let t = 0; t < x - 1e-9; t += 0.05) { b.avanca(Math.min(0.05, x - t)); yield; } } else x(b); ve(); } b.avanca(0.05); ve(); R[i] = L; yield; }
  }

  /** montagens já ligadas, fio por fio (as mesmas que o teste automático confere) */
  SIM.PRONTAS = [['m:c-direta', 'Partida direta', 'Contatora, relé térmico, S0 e S1 com selo'], ['m:c-reversora', 'Partida com reversão', 'Duas contatoras com intertravamento'], ['m:c-estrela-triangulo', 'Partida estrela-triângulo', 'Três contatoras e relé de tempo'], ['m:c-compensadora', 'Partida compensadora', 'Autotransformador em 65 % e 80 %'], ['m:c-dahlander', 'Motor de duas velocidades', 'Dahlander, 4 e 2 polos'], ['m:c-sequencial', 'Partida sequencial', 'O segundo motor só depois do primeiro'], ['m:s-partida', 'Soft-starter SSW-05', 'Partida suave com pedestal e rampa'], ['m:i-hmi', 'Inversor pelas teclas', 'CFW500 com a placa do motor gravada'], ['m:i-pot', 'Inversor pelo potenciômetro', 'Entrada analógica AI1 de 0 a 10 V'], ['m:s-cpd', 'Emergência com relé de segurança', 'CP-D com dois canais e rearme']];
  SIM.montaPronta = (banc, k) => { const id = k.slice(2), a = Object.values(SIM.CURSOS).flatMap((q) => q.aulas).find((q) => q.id === id); const curvas = banc.partidas.slice(); refaz(banc, a, a.pas.length); banc.partidas = curvas; /* as partidas feitas para montar não entram no gráfico */ banc.acelTermico = 1; banc.defeitos = []; for (const c of banc.comps) { if (c.tipo === 'rede') c.st.ligada = c.st.desarmada = false; else if (/^(disj\d?|dr|dmotor)$/.test(c.tipo)) c.st.fechado = false; if (/^(rt|dmotor)$/.test(c.tipo)) { c.st.disp = false; c.th = 0; } if (c.tipo === 'chave') c.st.on = false; if (c.tipo === 'pot') c.st.pos = 0.3; if ('ap' in c.st) c.st.ap = false; for (const k of SIM.PONTAS[c.tipo] || []) c.st[k] = null; if (c.tipo === 'alic') c.st.fio = null; if (c.tipo === 'osc') for (const k of ['g1', 'g2', 'g3', 'g4']) c.st[k] = null; } /* inversor, soft-starter e motor nascem de novo, parados */ banc.carregar(JSON.parse(JSON.stringify(banc.salvar()))); banc.erros = []; banc.avisos = []; banc.eventos = []; banc.sujo = true; };
  Object.assign(SIM, { curso: { refaz, umPasso, energias, ligadas, G, pares, temPar, ligaPar, liga, tira, acha, receita, estado, mede, medeMM, medeAl, mediu, mediuAl, leu, MAL, poeOsc, oscOk, fase, H, L, F, T, A, P, M, O, C, MODO } });
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
