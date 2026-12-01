/* =====================================================================
   CHECKER.JS — Verificação da montagem
   1) Verificação estática: redes elétricas formadas só pelos cabos
      (+ ligações internas fixas do kit), comparadas com o gabarito.
   2) Verificação funcional: roda a simulação em uma cópia "sandbox"
      com os cabos do aluno e executa um roteiro de ações/expectativas.
   ===================================================================== */
(function (global) {
  'use strict';

  const K = () => global.KIT;
  const E = () => global.SimEngine;

  class UF {
    constructor() { this.p = new Map(); }
    find(x) { if (!this.p.has(x)) this.p.set(x, x); let r = x; while (this.p.get(r) !== r) r = this.p.get(r); return r; }
    union(a, b) { const ra = this.find(a), rb = this.find(b); if (ra !== rb) this.p.set(ra, rb); }
  }

  /* Redes estáticas: cabos + ligações internas (sem contatos) */
  function staticNets(wires) {
    const kit = K();
    const uf = new UF();
    Object.keys(kit.jacks).forEach(j => uf.find(j));
    kit.links.forEach(([a, b]) => uf.union(a, b));
    wires.forEach(w => uf.union(w.a, w.b));
    const touched = new Set();
    wires.forEach(w => { touched.add(w.a); touched.add(w.b); });
    // Fontes por rede
    const src = new Map();
    Object.entries(kit.sources).forEach(([t, s]) => { const r = uf.find(t); if (!src.has(r)) src.set(r, new Set()); src.get(r).add(s); });
    const same = (a, b) => uf.find(a) === uf.find(b);
    const sourcesOf = t => src.get(uf.find(t)) || new Set();
    const wired = t => {
      // "wired": o borne (ou seu par interno) tem algum cabo
      const r = uf.find(t);
      return wires.some(w => uf.find(w.a) === r || uf.find(w.b) === r) && (touched.has(t) || kit.links.some(([a, b]) => (a === t && touched.has(b)) || (b === t && touched.has(a))));
    };
    const members = t => { const r = uf.find(t); return Object.keys(kit.jacks).filter(j => uf.find(j) === r); };
    return { uf, same, sourcesOf, wired, members, touched };
  }

  const nome = id => K().nomeBorne(id);

  /* ---------- Verificações estáticas gerais (sempre aplicadas) ---------- */
  function globalChecks(wires, nets, rede) {
    const items = [];
    const kit = K();
    // Curtos
    const seen = new Set();
    Object.keys(kit.sources).forEach(t => {
      const r = nets.uf.find(t); if (seen.has(r)) return; seen.add(r);
      const s = nets.sourcesOf(t);
      const ac = [...s].filter(x => x[0] === 'L' || x === 'N');
      const dc = [...s].filter(x => x === '+24' || x === '+10' || x === '0V');
      const pe = s.has('PE');
      if (ac.length > 1) items.push({ ok: false, kind: 'error', label: 'Curto-circuito na rede CA', msg: `${ac.join(' e ')} estão no mesmo nó. Ao ligar a chave geral o disjuntor vai desarmar.` });
      if (ac.length && dc.length) items.push({ ok: false, kind: 'error', label: 'Rede CA ligada à fonte CC', msg: `${ac[0]} e ${dc[0]} estão no mesmo nó.` });
      if (dc.length > 1) items.push({ ok: false, kind: 'error', label: 'Curto-circuito na fonte CC', msg: `${dc.join(' e ')} estão no mesmo nó.` });
      if (pe && ac.length) items.push({ ok: false, kind: 'error', label: 'Fase ou neutro no PE', msg: `${ac[0]} ligado ao PE: o DR vai desarmar.` });
    });
    // Cargas com tensão errada
    kit.devices.forEach(d => {
      if (d.type === 'lamp' || d.type === 'coil') {
        const sa = nets.sourcesOf(d.a), sb = nets.sourcesOf(d.b);
        const hasAC = s => [...s].some(x => x[0] === 'L' || x === 'N');
        if (hasAC(sa) || hasAC(sb)) items.push({ ok: false, kind: 'error', label: `${d.type === 'lamp' ? 'Lâmpada' : 'Bobina'} ${d.id.replace('.bob', '')} em tensão CA`, msg: `${d.type === 'lamp' ? 'As lâmpadas' : 'As bobinas dos KA'} são de 24 Vcc. Ligadas na rede CA, queimam.` });
      }
    });
    ['SSW.D1', 'SSW.D2', 'SSW.A1', 'SSW.A2'].forEach(t => {
      const s = nets.sourcesOf(t);
      if ([...s].some(x => x === '+24' || x === '+10' || x === '0V')) items.push({ ok: false, kind: 'error', label: `${nome(t)} ligado à fonte CC`, msg: 'A eletrônica (A1-A2) e as entradas D1/D2 da SSW-05 trabalham com 90 a 250 Vca. Com 24 Vcc não funcionam.' });
    });
    // A1-A2 com 380 V (duas fases)
    const sA1 = [...nets.sourcesOf('SSW.A1')].filter(x => x[0] === 'L'), sA2 = [...nets.sourcesOf('SSW.A2')].filter(x => x[0] === 'L');
    if (sA1.length && sA2.length && sA1[0] !== sA2[0] && rede !== '220/127') {
      items.push({ ok: false, kind: 'error', label: 'A1-A2 com 380 V', msg: `A1 em ${sA1[0]} e A2 em ${sA2[0]}: entre fases há 380 V. A eletrônica aceita no máximo 250 Vca — use fase e neutro.` });
    }
    // Motor ligado em triângulo numa rede 380 V
    const m = motorConnection(nets);
    if (m.conn === 'D' && rede !== '220/127') items.push({ ok: false, kind: 'error', label: 'Motor em triângulo com 380 V', msg: 'Em triângulo cada bobina recebe a tensão de linha (380 V) — o motor é 220 V Δ / 380 V Y. Feche em estrela.' });
    if (m.conn === 'Y' && rede === '220/127') items.push({ ok: true, kind: 'warn', label: 'Motor em estrela com 220 V', msg: 'Em estrela cada bobina recebe só 127 V (58 %): o motor fica com 1/3 do torque. Na rede 220 V feche em triângulo.' });
    // Boas práticas de cor
    wires.forEach(w => {
      const isPE = [w.a, w.b].some(t => /\.PE/.test(t) || t === 'MOTOR.PE');
      if (isPE && w.color !== 'verde') items.push({ ok: true, kind: 'warn', label: 'Cor do cabo de PE', msg: `O cabo ${nome(w.a)} – ${nome(w.b)} leva o PE: use cabo verde (verde/amarelo).` });
      const isN = [w.a, w.b].some(t => /^FONTE\.N/.test(t)) && !isPE;
      if (isN && w.color !== 'azul') items.push({ ok: true, kind: 'warn', label: 'Cor do cabo de neutro', msg: `O cabo ${nome(w.a)} – ${nome(w.b)} leva o neutro: a convenção é azul.` });
    });
    return items;
  }

  function motorConnection(nets, outs) {
    const same = nets.same;
    const line = ['MOTOR.U1', 'MOTOR.V1', 'MOTOR.W1'];
    const Tnets = outs || ['SSW.2T1', 'SSW.4T2', 'SSW.6T3'];
    const Y = same('MOTOR.U2', 'MOTOR.V2') && same('MOTOR.V2', 'MOTOR.W2') && !same('MOTOR.U1', 'MOTOR.U2') && !same('MOTOR.U1', 'MOTOR.V1') && !same('MOTOR.V1', 'MOTOR.W1') && !same('MOTOR.U1', 'MOTOR.W1');
    const D = same('MOTOR.U1', 'MOTOR.W2') && same('MOTOR.V1', 'MOTOR.U2') && same('MOTOR.W1', 'MOTOR.V2') && !same('MOTOR.U1', 'MOTOR.V1') && !same('MOTOR.V1', 'MOTOR.W1') && !same('MOTOR.U1', 'MOTOR.W1');
    const feed = line.map(l => Tnets.find(t => same(l, t)) || null);
    const feedL = line.map(l => ['FONTE.L1a', 'FONTE.L2a', 'FONTE.L3a'].find(t => same(l, t)) || null);
    return { conn: Y ? 'Y' : D ? 'D' : 'none', feed, feedL };
  }

  /* ---------- Verificações do gabarito do exercício ---------- */
  function runRule(rule, nets, ctx) {
    const kit = K();
    switch (rule.type) {
      case 'net': {
        const terms = rule.terms;
        const missing = terms.filter(t => !nets.same(t, terms[0]));
        if (!missing.length) return { ok: true, label: rule.label, msg: 'ok' };
        // detalhe: quais ainda não estão unidos
        const groups = [];
        terms.forEach(t => { const g = groups.find(g => nets.same(g[0], t)); if (g) g.push(t); else groups.push([t]); });
        const desc = groups.map(g => g.map(nome).join(' = ')).join('  |  ');
        return { ok: false, label: rule.label, msg: `Falta unir: ${desc}`, terms };
      }
      case 'oneOf': {
        const hit = rule.of.find(o => nets.same(rule.term, o));
        if (hit) return { ok: true, label: rule.label, msg: `${nome(rule.term)} em ${nome(hit)}` };
        return { ok: false, label: rule.label, msg: `${nome(rule.term)} deve ser ligado a ${rule.of.map(nome).join(' ou ')}.`, terms: [rule.term, ...rule.of] };
      }
      case 'notNet': {
        const bad = rule.terms.slice(1).filter(t => nets.same(rule.terms[0], t));
        if (!bad.length) return { ok: true, label: rule.label, msg: 'ok' };
        return { ok: false, label: rule.label, msg: rule.msg || `${nome(rule.terms[0])} não pode estar no mesmo nó que ${bad.map(nome).join(', ')}.` };
      }
      case 'sswPower': {
        const ins = rule.ins || ['SSW.1L1', 'SSW.3L2', 'SSW.5L3'];
        const ph = ins.map(i => ['FONTE.L1a', 'FONTE.L2a', 'FONTE.L3a'].find(l => nets.same(i, l)) || null);
        const missing = ins.filter((i, k) => !ph[k]);
        if (missing.length) return { ok: false, label: rule.label, msg: `Sem fase em ${missing.map(nome).join(', ')}. Ligue L1, L2 e L3 da fonte em ${ins.map(nome).join(', ')}.`, terms: ins };
        if (new Set(ph).size < 3) return { ok: false, label: rule.label, msg: 'Duas entradas estão na mesma fase. Cada entrada recebe uma fase diferente (L1, L2, L3).', terms: ins };
        const seq = ph.map(p => p.replace('FONTE.', '').replace('a', '')).join('');
        const ok = ['L1L2L3', 'L2L3L1', 'L3L1L2'].includes(seq);
        if (!ok && !rule.allowWrongSeq) return { ok: false, label: rule.label, msg: `Sequência de fase invertida (${seq.match(/L\d/g).join('-')}). A SSW-05 vai acusar PHASE SEQ. Troque duas fases entre si.`, terms: ins };
        return { ok: true, label: rule.label, msg: `Sequência ${seq.match(/L\d/g).join('-')} correta` };
      }
      case 'motor': {
        const m = motorConnection(nets, rule.outs);
        rule = Object.assign({}, rule, { conn: rule.conn === 'auto' ? (ctx.config.rede === '220/127' ? 'D' : 'Y') : rule.conn });
        if (m.conn !== rule.conn) {
          const want = rule.conn === 'Y' ? 'estrela (U2-V2-W2 unidos; U1, V1, W1 nas saídas)' : 'triângulo (U1-W2, V1-U2, W1-V2)';
          const got = m.conn === 'none' ? 'nenhum fechamento válido' : (m.conn === 'Y' ? 'estrela' : 'triângulo');
          return { ok: false, label: rule.label, msg: `Fechamento do motor: esperado ${want}; encontrado ${got}.`, terms: ['MOTOR.U1', 'MOTOR.V1', 'MOTOR.W1', 'MOTOR.U2', 'MOTOR.V2', 'MOTOR.W2'] };
        }
        if (rule.viaSSW !== false) {
          const miss = m.feed.map((f, i) => f ? null : ['MOTOR.U1', 'MOTOR.V1', 'MOTOR.W1'][i]).filter(Boolean);
          const outTxt = rule.outs ? rule.outs.map(nome).join(', ') : 'uma saída (2/T1, 4/T2, 6/T3) da SSW-05';
          if (miss.length) return { ok: false, label: rule.label, msg: `${miss.map(nome).join(', ')} não está ligado a ${outTxt}.`, terms: miss };
          if (new Set(m.feed).size < 3) return { ok: false, label: rule.label, msg: 'Duas entradas do motor estão na mesma saída.', terms: ['MOTOR.U1', 'MOTOR.V1', 'MOTOR.W1'] };
        }
        return { ok: true, label: rule.label, msg: `Fechamento em ${rule.conn === 'Y' ? 'estrela' : 'triângulo'} correto` };
      }
      case 'pe': {
        if (nets.same('MOTOR.PE', 'FONTE.PEa')) return { ok: true, label: rule.label, msg: 'Carcaça aterrada' };
        return { ok: false, label: rule.label, msg: 'Ligue o PE do motor ao PE da fonte (cabo verde).', terms: ['MOTOR.PE', 'FONTE.PEa'] };
      }
      case 'trim': {
        if (rule.auto) { const ideal = global.EX_UTIL.mcIdeal(ctx.config.rede); rule = Object.assign({}, rule, { min: +(ideal - rule.auto).toFixed(2), max: +(ideal + rule.auto).toFixed(2) }); }
        const v = ctx.ssw.trim[rule.key];
        const okv = v >= rule.min && v <= rule.max;
        const fmt = rule.key === 'current' || rule.key === 'pedestal' ? x => Math.round(x * 100) + '%' : x => x.toFixed(0) + ' s';
        return { ok: okv, label: rule.label, msg: okv ? `${fmt(v)} ok` : `Ajuste atual ${fmt(v)}; esperado ${fmt(rule.min)} a ${fmt(rule.max)}.`, ui: 'trim' };
      }
      case 'dip': {
        const bad = Object.entries(rule.want).filter(([i, v]) => ctx.ssw.dip[+i] !== v);
        if (!bad.length) return { ok: true, label: rule.label, msg: 'ok', ui: 'dip' };
        const names = ['Overcurrent', 'Phase loss', 'Phase seq', 'Stall', 'Overload', 'Reset AUTO'];
        return { ok: false, label: rule.label, msg: 'Dip-switch: ' + bad.map(([i, v]) => `${names[+i]} deve ficar ${(+i === 5) ? (v ? 'AUTO' : 'MAN') : (v ? 'ON' : 'OFF')}`).join('; '), ui: 'dip' };
      }
      case 'custom': return rule.fn(nets, ctx);
      default: return { ok: true, label: rule.label || rule.type, msg: '' };
    }
  }

  /* ---------- Verificação estática completa ---------- */
  function checkStatic(exercise, engine) {
    const wires = engine.wires;
    const nets = staticNets(wires);
    const ctx = { ssw: engine.ssw, config: engine.config };
    const items = [];
    const rules = (exercise.regras || []).map(r => { const o = Object.assign({ kind: 'error' }, runRule(r, nets, ctx), { rule: r }); o.label = global.EX_UTIL.tk(o.label, engine.config.rede); return o; });
    const globals = globalChecks(wires, nets, engine.config.rede);
    // Cabos "soltos": bornes usados que não aparecem no gabarito
    const expected = new Set();
    (exercise.regras || []).forEach(r => { (r.terms || []).forEach(t => expected.add(t)); if (r.term) expected.add(r.term); (r.of || []).forEach(t => expected.add(t)); });
    const implicit = ['SSW.1L1', 'SSW.3L2', 'SSW.5L3', 'SSW.2T1', 'SSW.4T2', 'SSW.6T3', 'MOTOR.U1', 'MOTOR.V1', 'MOTOR.W1', 'MOTOR.U2', 'MOTOR.V2', 'MOTOR.W2', 'MOTOR.PE', 'FONTE.PEa', 'FONTE.PEb', 'FONTE.PE2a', 'FONTE.PE2b'];
    const allowAny = (exercise.regras || []).some(r => r.type === 'sswPower' || r.type === 'motor' || r.type === 'pe');
    (exercise.regras || []).forEach(r => { (r.ins || []).forEach(t => expected.add(t)); (r.outs || []).forEach(t => expected.add(t)); });
    const sameBase = t => t.replace(/[ab]$/, '');
    const expBase = new Set([...expected].map(sameBase));
    const extra = [];
    if (exercise.regras && exercise.regras.length) {
      wires.forEach(w => {
        const unexpected = [w.a, w.b].filter(t => !expBase.has(sameBase(t)) && !(allowAny && implicit.includes(t)) && !/^FONTE\.(L\d|N|24V|10V|0V)/.test(t));
        if (unexpected.length) extra.push(w);
      });
    }
    if (extra.length) items.push({ ok: true, kind: 'warn', label: `${extra.length} cabo(s) fora do gabarito`, msg: extra.map(w => `${nome(w.a)} – ${nome(w.b)}`).join('; ') + '. Podem não atrapalhar, mas confira se são necessários.', wires: extra.map(w => w.id) });
    const all = [...rules, ...globals, ...items];
    const errors = all.filter(i => !i.ok);
    return { ok: errors.length === 0, items: all, errors: errors.length, nets };
  }

  /* ---------- Testes funcionais em sandbox ---------- */
  function makeSandbox(engine) {
    const { Engine } = E();
    const sb = new Engine(K(), Object.assign({}, engine.config, { autoResetAcelerado: engine.config.autoResetAcelerado }));
    sb.setWires(engine.wires);
    sb.ssw.dip = engine.ssw.dip.slice();
    sb.ssw.trim = Object.assign({}, engine.ssw.trim);
    return sb;
  }

  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }

  function evalExpect(sb, ex) {
    const snap = sb.snapshot();
    const val = () => {
      if (ex.expect === 'lamp') { const on = (snap.lamps[ex.id] || 0) >= 0.9; return ex.eq === undefined ? on : on === ex.eq; }
      if (ex.expect === 'act') { const on = !!snap.act[ex.id]; return ex.eq === undefined ? on : on === ex.eq; }
      if (ex.expect === 'fault') return !!(snap.ssw.fault && (!ex.code || snap.ssw.fault.code === ex.code));
      if (ex.expect === 'noFault') return !snap.ssw.fault;
      if (ex.expect === 'event') return sb.events.some(e => e.type === ex.type && (ex.since === undefined || e.t >= ex.since));
      if (ex.expect === 'noDamage') return !snap.damage.ssw && !snap.motor.damaged && !Object.keys(snap.damage.lamps).length && !Object.keys(snap.damage.coils).length;
      if (ex.expect === 'benchOk') return snap.bench.disjuntor && snap.bench.dr && !snap.bench.dcProt;
      const v = getPath(snap, ex.expect);
      if (ex.eq !== undefined) return v === ex.eq;
      if (ex.gt !== undefined) return v > ex.gt;
      if (ex.lt !== undefined) return v < ex.lt;
      return !!v;
    };
    return { ok: val(), snap };
  }

  function describe(ex) {
    if (ex.msg) return ex.msg;
    return ex.expect;
  }

  function runTest(test, engine) {
    const sb = makeSandbox(engine);
    if (test.setup) test.setup(sb);
    const log = [];
    let ok = true;
    const DT = 0.05;
    const advance = s => { for (let i = 0; i < s / DT; i++) sb.step(DT); };
    const rede = engine.config.rede;
    for (const st0 of test.passos) {
      if (st0.rede && st0.rede !== rede) continue;
      const st = Object.assign({}, st0);
      if (rede === '220/127' && st.v220 !== undefined) st.v = st.v220;
      if (rede === '220/127' && st.gt220 !== undefined) st.gt = st.gt220;
      if (st.log) st.log = global.EX_UTIL.tk(st.log, rede);
      if (st.msg) st.msg = global.EX_UTIL.tk(st.msg, rede);
      if (!ok && !st.always) break;
      if (st.do) {
        switch (st.do) {
          case 'bench': sb.setBench({ chaveGeral: !!st.on }); break;
          case 'rearm': sb.rearm(); break;
          case 'act': sb.setAct(st.id, st.v); break;
          case 'press': sb.setAct(st.id, true); advance(st.dur || 0.4); sb.setAct(st.id, false); break;
          case 'wait': advance(st.s); break;
          case 'load': sb.setLoad(st.v); break;
          case 'reset': sb.setReset(true); advance(st.dur || 0.3); sb.setReset(false); break;
          case 'inject': sb.injectFault(st.code); break;
          case 'trim': sb.setTrim(st.key, st.v); break;
          case 'dip': sb.setDip(st.i, st.v); break;
          case 'removeWireAt': {
            const w = sb.wires.find(w => w.a === st.term || w.b === st.term);
            if (w) { sb.removeWire(w.id); log.push({ ok: true, msg: `(cabo ${nome(w.a)} – ${nome(w.b)} removido)` }); }
            else { log.push({ ok: false, msg: `Nenhum cabo em ${nome(st.term)} para remover.` }); ok = false; }
            break;
          }
          case 'swapWires': {
            // troca os destinos dos cabos ligados em dois bornes
            const wa = sb.wires.filter(w => w.a === st.t1 || w.b === st.t1);
            const wb = sb.wires.filter(w => w.a === st.t2 || w.b === st.t2);
            wa.forEach(w => { if (w.a === st.t1) w.a = '__tmp'; else w.b = '__tmp'; });
            wb.forEach(w => { if (w.a === st.t2) w.a = st.t1; else w.b = st.t1; });
            wa.forEach(w => { if (w.a === '__tmp') w.a = st.t2; else w.b = st.t2; });
            log.push({ ok: true, msg: `(cabos de ${nome(st.t1)} e ${nome(st.t2)} trocados entre si)` });
            break;
          }
          default: break;
        }
        if (st.log) log.push({ ok: true, msg: st.log, action: true });
        continue;
      }
      if (st.expect) {
        let res = evalExpect(sb, st);
        if (!res.ok && st.within) {
          let t = 0;
          while (t < st.within && !res.ok) { advance(0.25); t += 0.25; res = evalExpect(sb, st); }
        }
        const s = res.snap;
        const detail = ` [t=${s.t.toFixed(1)}s, SSW: ${s.ssw.state}${s.ssw.fault ? ' ' + s.ssw.fault.code : ''}, n=${s.motor.n.toFixed(0)} rpm, I=${s.motor.Iline.toFixed(2)} A]`;
        log.push({ ok: res.ok, msg: (res.ok ? '' : 'Falhou: ') + describe(st) + (res.ok ? '' : detail) });
        if (!res.ok) ok = false;
      }
    }
    const snap = sb.snapshot();
    const dmg = [];
    if (snap.damage.ssw) dmg.push(snap.damage.ssw);
    if (snap.motor.damaged) dmg.push(snap.motor.damaged);
    Object.keys(snap.damage.lamps).forEach(l => dmg.push(`Lâmpada ${l} queimou.`));
    Object.keys(snap.damage.coils).forEach(c => dmg.push(`Bobina ${c.replace('.bob', '')} queimou.`));
    if (snap.bench.tripMsg) dmg.push(snap.bench.tripMsg);
    if (dmg.length) { ok = false; dmg.forEach(m => log.push({ ok: false, msg: 'Durante o teste: ' + m })); }
    const warnEv = sb.events.filter(e => e.type === 'reset_sob_carga');
    if (warnEv.length) log.push({ ok: true, warn: true, msg: 'Atenção: o reset foi acionado com o motor em funcionamento.' });
    return { nome: test.nome, ok, log, events: sb.events };
  }

  function checkAll(exercise, engine) {
    const st = checkStatic(exercise, engine);
    const tests = [];
    if (st.ok && exercise.testes) exercise.testes.filter(t => !t.rede || t.rede === engine.config.rede).forEach(t => tests.push(runTest(t, engine)));
    const okAll = st.ok && tests.every(t => t.ok);
    return { ok: okAll, static: st, tests, ran: st.ok };
  }

  global.Checker = { staticNets, checkStatic, checkAll, runTest, motorConnection };
})(typeof window !== 'undefined' ? window : globalThis);
