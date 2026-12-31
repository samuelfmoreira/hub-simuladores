/* Laboratório de Acionamentos - CLP na bancada: módulo didático com um SIMATIC S7-1200 CPU 1214C DC/DC/Rly (6ES7 214-1HG40-0XB0).
 * 14 entradas de 24 Vcc (I0.0 a I1.5, comum 1M), 10 saídas a relé (Q0.0 a Q0.4 no comum 1L, Q0.5 a Q1.1 no comum 2L), alimentação L+ e M.
 * O programa é um Ladder simplificado (não é o TIA Portal): cada network tem contatos em série, ramos em paralelo e uma instrução de saída.
 * A estrutura do programa é a mesma do CLP virtual da Bancada de sensores do HUB, com mais endereços, borda de descida e TOF.
 *
 *   programa = [ { com: 'título', itens: [ contato | { par: [ [contato...], [contato...] ] } ], out: saída } ]
 *   contato  = { t: 'na' | 'nf' | 'p' | 'n', e: 'I0.2' }        (p = borda de subida, n = borda de descida: valem 1 por uma varredura)
 *            | { t: 'cmp', op: '>=', e: 'MD20', v: 80 }          (comparador: conduz quando a conta é verdadeira; v pode ser outro endereço)
 *   saída    = { t: 'bobina' | 'set' | 'reset', e: 'Q0.0' } | { t: 'ton' | 'tof', e: 'T1', pt: 1.5 } | { t: 'ctu', e: 'C1', pv: 3 } | { t: 'rstc', e: 'C1' }
 *            | { t: 'escala', e: 'MD20', de: 'IW96', lo: 0, hi: 3 }   (NORM_X + SCALE_X: 0 a 27648 da entrada vira lo a hi, em unidade de engenharia)
 *            | { t: 'mover', e: 'MD24', v: 60 } | { t: 'saida', e: 'QW96', de: 'MD28', lo: 0, hi: 100 } | { t: 'pid', e: 'MD28', pv: 'MD20', sp: 'MD24', kp: 2, ti: 8 }
 * Analógicos: a CPU 1214C tem duas entradas de 0 a 10 V (IW64 e IW66). As de 4 a 20 mA e as saídas ficam no módulo SM 1234, ao lado (core/analogico.js).
 */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.TIPOS) require('./componentes.js');
  const VARREDURA = 0.01, NI = 14, NQ = 10, NM = 32, NT = 8, NC = 8, CHEIO = 27648;
  const RE_CONTATO = /^(I0\.[0-7]|I1\.[0-5]|Q0\.[0-7]|Q1\.[01]|M[0-3]\.[0-7]|T[1-8]|C[1-8])$/, RE_BIT = /^(Q0\.[0-7]|Q1\.[01]|M[0-3]\.[0-7])$/, RE_AI = /^IW(64|66|96|98|100|102)$/, RE_AQ = /^QW(96|98)$/, RE_MD = /^MD(20|24|28|32|36|40|44|48)$/, OPS = ['>=', '<=', '>', '<', '=', '<>'];
  const ana = (e) => typeof e === 'string' && (RE_AI.test(e) || RE_AQ.test(e) || RE_MD.test(e)), nr = (v, p) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-99999, Math.min(99999, Math.round(n * 1000) / 1000)) : p; };
  const LIM = { degraus: 32, itens: 8, ramos: 4, contatos: 6 };
  const ENDS = { I: Array.from({ length: NI }, (_, i) => `I${i >> 3}.${i & 7}`), Q: Array.from({ length: NQ }, (_, i) => `Q${i >> 3}.${i & 7}`), M: Array.from({ length: NM }, (_, i) => `M${i >> 3}.${i & 7}`), T: Array.from({ length: NT }, (_, i) => `T${i + 1}`), C: Array.from({ length: NC }, (_, i) => `C${i + 1}`), IW: ['IW64', 'IW66', 'IW96', 'IW98', 'IW100', 'IW102'], QW: ['QW96', 'QW98'], MD: ['MD20', 'MD24', 'MD28', 'MD32', 'MD36', 'MD40', 'MD44', 'MD48'] };
  const indice = (e) => (e[0] === 'T' || e[0] === 'C' ? +e.slice(1) - 1 : +e[1] * 8 + +e[3]);

  function validar(prog) {
    if (!Array.isArray(prog)) throw new Error('programa inválido');
    if (prog.length > LIM.degraus) throw new Error(`no máximo ${LIM.degraus} networks`);
    const contato = (c) => { if (c && c.t === 'cmp') { if (!ana(c.e) || !OPS.includes(c.op)) throw new Error(`comparador inválido: ${JSON.stringify(c)}`); return { t: 'cmp', op: c.op, e: c.e, v: ana(c.v) ? c.v : nr(c.v, 0) }; } if (!c || !['na', 'nf', 'p', 'n'].includes(c.t) || !RE_CONTATO.test(c.e)) throw new Error(`contato inválido: ${JSON.stringify(c)}`); return { t: c.t, e: c.e }; };
    return prog.map((d) => {
      const itens = (d.itens || []).map((it) => {
        if (it && Array.isArray(it.par)) {
          if (it.par.length < 2 || it.par.length > LIM.ramos) throw new Error(`ramo paralelo com 2 a ${LIM.ramos} linhas`);
          return { par: it.par.map((ramo) => { if (!ramo.length || ramo.length > LIM.contatos) throw new Error('ramo paralelo vazio ou longo demais'); return ramo.map(contato); }) };
        }
        return contato(it);
      });
      if (itens.length > LIM.itens) throw new Error(`no máximo ${LIM.itens} elementos em série por network`);
      const o = d.out || {}; let out;
      if (['bobina', 'set', 'reset'].includes(o.t)) { if (!RE_BIT.test(o.e)) throw new Error(`a saída ${o.t} precisa de um endereço Q ou M`); out = { t: o.t, e: o.e }; }
      else if (o.t === 'ton' || o.t === 'tof') { if (!/^T[1-8]$/.test(o.e)) throw new Error('temporizador: use T1 a T8'); out = { t: o.t, e: o.e, pt: Math.max(0.1, Math.min(999, Math.round(Number(o.pt) * 10) / 10 || 1)) }; }
      else if (o.t === 'ctu') { if (!/^C[1-8]$/.test(o.e)) throw new Error('contador: use C1 a C8'); out = { t: 'ctu', e: o.e, pv: Math.max(1, Math.min(9999, Math.round(Number(o.pv)) || 1)) }; }
      else if (o.t === 'rstc') { if (!/^C[1-8]$/.test(o.e)) throw new Error('zerar contador: use C1 a C8'); out = { t: 'rstc', e: o.e }; }
      else if (o.t === 'escala') { if (!RE_MD.test(o.e) || !RE_AI.test(o.de)) throw new Error('escala: leia uma entrada IW e guarde num MD'); out = { t: 'escala', e: o.e, de: o.de, lo: nr(o.lo, 0), hi: nr(o.hi, 100) }; }
      else if (o.t === 'mover') { if (!RE_MD.test(o.e)) throw new Error('MOVE: guarde num MD'); out = { t: 'mover', e: o.e, v: ana(o.v) ? o.v : nr(o.v, 0) }; }
      else if (o.t === 'saida') { if (!RE_AQ.test(o.e) || !RE_MD.test(o.de)) throw new Error('saída analógica: use QW96 ou QW98, a partir de um MD'); out = { t: 'saida', e: o.e, de: o.de, lo: nr(o.lo, 0), hi: nr(o.hi, 100) }; }
      else if (o.t === 'pid') { if (!RE_MD.test(o.e) || !RE_MD.test(o.pv) || !(RE_MD.test(o.sp) || Number.isFinite(Number(o.sp)))) throw new Error('PID: PV e saída num MD, SP num MD ou número'); out = { t: 'pid', e: o.e, pv: o.pv, sp: RE_MD.test(o.sp) ? o.sp : nr(o.sp, 0), kp: Math.max(0, Math.min(100, nr(o.kp, 1))), ti: Math.max(0.1, Math.min(999, nr(o.ti, 10))), inv: !!o.inv }; }
      else throw new Error('todo network precisa terminar em uma saída');
      return { com: String(d.com || '').slice(0, 90), itens, out };
    });
  }

  class Clp {
    constructor(prog) {
      this.I = Array(NI).fill(false); this.Q = Array(NQ).fill(false); this.M = Array(NM).fill(false);
      this.T = Array.from({ length: NT }, () => ({ et: 0, q: false, pt: 0, usado: false, tipo: '', ant: false }));
      this.C = Array.from({ length: NC }, () => ({ cv: 0, q: false, pv: 0, ant: false, usado: false }));
      this.A = {}; for (const e of ENDS.IW.concat(ENDS.QW, ENDS.MD)) this.A[e] = 0; this.pids = [];
      this.bordas = new Map(); this.live = []; this.avisos = []; this.acum = 0; this.ciclos = 0; this.on = false; this.run = true;
      this.carregar(prog || []);
    }
    carregar(prog) {
      this.prog = validar(prog); this.bordas.clear(); this.pids = [];
      this.T.forEach((t) => { t.usado = false; t.pt = 0; t.tipo = ''; }); this.C.forEach((c) => { c.usado = false; c.pv = 0; });
      const bobinas = {}; this.avisos = [];
      this.prog.forEach((d, i) => {
        const o = d.out;
        if (o.t === 'ton' || o.t === 'tof') { const t = this.T[indice(o.e)]; if (t.usado) this.avisos.push(`${o.e} aparece em mais de um network`); t.usado = true; t.pt = o.pt; t.tipo = o.t; }
        if (o.t === 'ctu') { const c = this.C[indice(o.e)]; if (c.usado) this.avisos.push(`${o.e} aparece em mais de um network`); c.usado = true; c.pv = o.pv; }
        if (o.t === 'bobina') { if (bobinas[o.e] !== undefined) this.avisos.push(`bobina ${o.e} repetida nos networks ${bobinas[o.e] + 1} e ${i + 1}: vale a última`); bobinas[o.e] = i; }
      });
      this.T.forEach((t) => { if (!t.usado) { t.et = 0; t.q = false; t.ant = false; } });
      this.C.forEach((c) => { if (!c.usado) { c.cv = 0; c.q = false; c.ant = false; } });
      this.live = this.prog.map(() => ({ it: [], pw: [], out: false }));
    }
    ler(e) { if (e in this.A) return this.A[e]; const n = indice(e); switch (e[0]) { case 'I': return this.I[n]; case 'Q': return this.Q[n]; case 'M': return this.M[n]; case 'T': return this.T[n].q; case 'C': return this.C[n].q; default: return false; } }
    escrever(e, v) { if (e[0] === 'Q') this.Q[indice(e)] = v; else this.M[indice(e)] = v; }
    num(v) { return typeof v === 'string' ? this.A[v] || 0 : v; }
    contato(c, chave) {
      if (c.t === 'cmp') { const a = this.num(c.e), b = this.num(c.v); return c.op === '>=' ? a >= b : c.op === '<=' ? a <= b : c.op === '>' ? a > b : c.op === '<' ? a < b : c.op === '=' ? Math.abs(a - b) < 1e-6 : Math.abs(a - b) >= 1e-6; }
      const v = !!this.ler(c.e); if (c.t === 'na') return v; if (c.t === 'nf') return !v;
      const ant = this.bordas.get(chave) || false; this.bordas.set(chave, v); return c.t === 'p' ? v && !ant : !v && ant;
    }
    /** Uma varredura: as entradas já estão em this.I; resolve os networks de cima para baixo. */
    varrer() {
      this.ciclos++;
      this.prog.forEach((d, r) => {
        const lv = this.live[r]; lv.it = []; lv.pw = []; let p = true;
        d.itens.forEach((it, i) => {
          if (it.par) { const ramos = it.par.map((ramo, b) => ramo.map((c, k) => this.contato(c, `${r}:${i}:${b}:${k}`))); lv.it.push(ramos); p = p && ramos.some((ramo) => ramo.every(Boolean)); }
          else { const v = this.contato(it, `${r}:${i}`); lv.it.push(v); p = p && v; }
          lv.pw.push(p);
        });
        lv.out = p; const o = d.out;
        if (o.t === 'bobina') this.escrever(o.e, p);
        else if (o.t === 'set') { if (p) this.escrever(o.e, true); }
        else if (o.t === 'reset') { if (p) this.escrever(o.e, false); }
        else if (o.t === 'ton') { const t = this.T[indice(o.e)]; if (p) { t.et = Math.min(o.pt, t.et + VARREDURA); t.q = t.et >= o.pt - 1e-9; } else { t.et = 0; t.q = false; } }
        else if (o.t === 'tof') { const t = this.T[indice(o.e)]; if (p) { t.et = 0; t.q = true; t.ant = true; } else if (t.ant) { t.et = Math.min(o.pt, t.et + VARREDURA); if (t.et >= o.pt - 1e-9) { t.q = false; t.ant = false; } } }
        else if (o.t === 'ctu') { const c = this.C[indice(o.e)]; if (p && !c.ant && c.cv < 9999) c.cv++; c.ant = p; c.q = c.cv >= o.pv; }
        else if (o.t === 'rstc') { const c = this.C[indice(o.e)]; if (p) { c.cv = 0; c.q = false; } }
        else if (o.t === 'escala') { if (p) this.A[o.e] = o.lo + this.A[o.de] / CHEIO * (o.hi - o.lo); }
        else if (o.t === 'mover') { if (p) this.A[o.e] = this.num(o.v); }
        else if (o.t === 'saida') { this.A[o.e] = p ? Math.round(Math.max(0, Math.min(1, (this.A[o.de] - o.lo) / ((o.hi - o.lo) || 1))) * CHEIO) : 0; }
        else if (o.t === 'pid') { const z = this.pids[r] || (this.pids[r] = { i: 0 }); if (!p) { z.i = 0; this.A[o.e] = 0; } else { const e = (this.num(o.sp) - this.A[o.pv]) * (o.inv ? -1 : 1), q = o.kp * e, i2 = z.i + q * VARREDURA / o.ti, y = q + i2; if (y > 100 && i2 > z.i || y < 0 && i2 < z.i) { /* saída no limite: o integral espera */ } else z.i = i2; this.A[o.e] = Math.max(0, Math.min(100, q + z.i)); } }
      });
    }
    /** Avança o tempo. energizado = CPU alimentada; run = chave em RUN; entradas = estado elétrico das 14 entradas. Devolve true se alguma saída mudou. */
    passo(dt, energizado, run, entradas) {
      const antes = this.Q.join(); this.on = !!energizado; this.run = !!run;
      if (!energizado || !run) {
        this.Q.fill(false); for (const e of ENDS.QW) this.A[e] = 0;
        if (!energizado) { for (const e in this.A) this.A[e] = 0; this.pids = []; this.I.fill(false); this.M.fill(false); this.T.forEach((t) => { t.et = 0; t.q = false; t.ant = false; }); this.C.forEach((c) => { c.cv = 0; c.q = false; c.ant = false; }); this.bordas.clear(); }
        else for (let i = 0; i < NI; i++) this.I[i] = !!entradas[i];
        this.live.forEach((lv) => { lv.out = false; lv.pw = lv.pw.map(() => false); }); this.acum = 0;
        return antes !== this.Q.join();
      }
      this.acum += dt;
      while (this.acum >= VARREDURA - 1e-9) { this.acum -= VARREDURA; for (let i = 0; i < NI; i++) this.I[i] = !!entradas[i]; this.varrer(); }
      return antes !== this.Q.join();
    }
  }

  // ------------------------------------------------------------------ o módulo na bancada
  const T = (id, nome, x, y, cor, desc) => ({ id, nome, x, y, cor: cor || 'preto', desc: desc || '' });
  const X0 = -187, DX = 34, tid = (e) => e.replace('.', '');
  const TERM = [T('Lp', 'L+', X0, 128, 'vermelho', 'Alimentação da CPU: +24 Vcc'), T('M', 'M', X0 + DX, 128, 'preto', 'Alimentação da CPU: 0 V'), T('PE', 'PE', X0 + 2 * DX, 128, 'verde', 'Terra funcional'), T('1M', '1M', X0 + 3 * DX, 128, 'preto', 'Comum das 14 entradas (0 V para sensores e botões PNP)')]
    .concat(ENDS.I.slice(0, 8).map((e, i) => T(tid(e), e, X0 + (4 + i) * DX, 128, 'azul', `Entrada digital ${e}, 24 Vcc`)))
    .concat(ENDS.I.slice(8).map((e, i) => T(tid(e), e, X0 + (4 + i) * DX, 88, 'azul', `Entrada digital ${e}, 24 Vcc`)))
    .concat([T('2M', '2M', X0 + 9 * DX, 46, 'preto', 'Comum das duas entradas analógicas da CPU'), T('AI0', 'AI 0', X0 + 10 * DX, 46, 'amarelo', 'Entrada analógica IW64: 0 a 10 V (0 a 27648), 100 kΩ'), T('AI1', 'AI 1', X0 + 11 * DX, 46, 'amarelo', 'Entrada analógica IW66: 0 a 10 V (0 a 27648), 100 kΩ')])
    .concat([T('1L', '1L', X0, -138, 'cinza', 'Comum dos relés Q0.0 a Q0.4')]).concat(ENDS.Q.slice(0, 5).map((e, i) => T(tid(e), e, X0 + (1 + i) * DX, -138, 'laranja', `Saída a relé ${e} (contato NA para o comum 1L, 2 A)`)))
    .concat([T('2L', '2L', X0 + 6 * DX, -138, 'cinza', 'Comum dos relés Q0.5 a Q1.1')]).concat(ENDS.Q.slice(5).map((e, i) => T(tid(e), e, X0 + (7 + i) * DX, -138, 'laranja', `Saída a relé ${e} (contato NA para o comum 2L, 2 A)`)));
  const comum = (i) => (i < 5 ? '1L' : '2L');
  /** o programa em uso deste CLP (cria o processador na primeira vez e recarrega quando o programa gravado muda) */
  const rtDe = (c) => { if (!c.rt) { c.rt = new Clp([]); c.rtDe = null; } if (c.rtDe !== c.st.prog) { try { c.rt.carregar(c.st.prog || []); } catch (e) { c.st.prog = []; c.rt.carregar([]); } c.rtDe = c.st.prog; } return c.rt; };
  SIM.TIPOS.clp = { nome: 'CLP S7-1200 CPU 1214C DC/DC/Rly', pre: 'CLP', w: 450, h: 340, plano: 'painel', hit: 0.0125, st0: () => ({ run: true, on: false, prog: [] }), term: TERM,
    mont(c, X) {
      const p = c.id + '.', rt = rtDe(c), el = (a, b, r) => X.el({ k: 'Z', a: p + a, b: p + b, r });
      el('Lp', 'M', 300); el('M', 'PE', 2.2e6); for (const e of ENDS.I) el(tid(e), '1M', 5600); el('AI0', '2M', 1e5); el('AI1', '2M', 1e5); el('2M', 'M', 1e6);          // 80 mA na CPU e 4,3 mA por entrada, como no manual
      if (c.st.on && c.st.run) rt.Q.forEach((q, i) => { if (q && !X.B.defeito('na', c.id, i)) X.une(c, comum(i), tid(ENDS.Q[i])); });
    },
    pos(c, B, dt) {
      const p = c.id + '.', rt = rtDe(c), s = c.st, u = B.vcc2(p + 'Lp', p + 'M'), on = s.on ? u > 17 : u > 19.2;
      if (on !== s.on) { s.on = on; B.sujo = true; B.evento(`${c.id}: ${on ? 'CPU alimentada, ' + (s.run ? 'em RUN' : 'em STOP') : 'CPU sem alimentação'}.`); }
      const ent = c.ent || (c.ent = Array(NI).fill(false)); ENDS.I.forEach((e, i) => { const v = Math.abs(B.vcc2(p + tid(e), p + '1M')); if (v > 15) ent[i] = true; else if (v < 5) ent[i] = false; });
      if (!on) ent.fill(false); else ['AI0', 'AI1'].forEach((t, i) => { rt.A[i ? 'IW66' : 'IW64'] = SIM.clpBruto(B.vcc2(p + t, p + '2M') / 10, 1024); });
      if (SIM.clpModulo) SIM.clpModulo(B, c, rt, on);
      if (rt.passo(dt, on, s.run, ent)) B.sujo = true;
    } };
  SIM.PALETA.push(['clp', '', 'CLP S7-1200 com Ladder', 'clp', 'Lê botões e sensores e comanda contatoras pelo programa.', 'L+ e M em 24 Vcc · entradas I com comum 1M · saídas a relé com comuns 1L e 2L.']);
  SIM.GRUPOS_PAL.push(['clp', 'CLP', 'A lógica deixa de ser feita com fios e passa a ser um programa.']);

  // ------------------------------------------------------------------ o que a tela e as aulas usam
  /** sinal de 0 a 1 vira o número que o programa lê: 0 a 27648, com a resolução do conversor. Acima da faixa vai até 32511 e depois 32767 (estouro) */
  SIM.clpBruto = (k, passos) => { const v = Math.round(k * passos) / passos * CHEIO; return k > 1.185 ? 32767 : Math.round(Math.max(-4864, Math.min(32511, v))); };
  /** grava um programa novo no CLP (valida antes). Devolve o texto do erro, ou '' se gravou. */
  SIM.clpPrograma = (b, id, prog) => { const c = id ? b.comp(id) : b.porTipo('clp'); if (!c || c.tipo !== 'clp') return 'sem CLP na bancada'; let p; try { p = validar(prog); } catch (e) { return e.message; } c.st.prog = p; rtDe(c); b.sujo = true; b.aoGravar(); return ''; };
  SIM.clpDe = (c) => rtDe(c);
  /** nome curto de quem está ligado por fio a um borne do CLP: 'S1', 'K1'... ('' se nada) */
  SIM.clpVizinho = (b, c, e) => { const r = `${c.id}.${tid(e)}`, visto = new Set([r]), fila = [r]; let primeiro = '';
    while (fila.length) { const k = fila.shift(); for (const f of b.fios) { const o = f.a === k ? f.b : f.b === k ? f.a : ''; if (!o || visto.has(o) || o.startsWith(c.id + '.')) continue; visto.add(o); const [id, t] = o.split('.'); if (!primeiro) primeiro = id; if (e[0] === 'I' || /^(A1|X1|3|D1|c\d+|Ap|Ip)$/.test(t)) return id; const par = { 21: '22', 22: '21', 31: '32', 32: '31' }[t]; if (par && !visto.has(`${id}.${par}`)) { visto.add(`${id}.${par}`); fila.push(`${id}.${par}`); } } }      // saída que passa pelo contato de intertravamento de outra contatora: o nome é o de quem tem a bobina
    return primeiro; };
  /** prova de bancada de um programa, sem bancada: passos [{ I: { 'I0.0': 1 }, t: segundos, Q: { 'Q0.0': 1 } }]. Devolve '' se tudo confere, ou o que falhou. */
  SIM.clpTesta = (prog, passos) => {
    let rt; try { rt = new Clp(prog); } catch (e) { return e.message; }
    const ent = Array(NI).fill(false);
    for (let k = 0; k < passos.length; k++) {
      const s = passos[k]; for (const e in s.I || {}) ent[indice(e)] = !!s.I[e];
      for (const e in s.A || {}) rt.A[e] = s.A[e]; for (let t = 0; t < (s.t || 0.1) - 1e-9; t += VARREDURA) rt.passo(VARREDURA, true, true, ent);
      for (const e in s.Q || {}) if (!!rt.ler(e) !== !!s.Q[e]) return `passo ${k + 1}: ${e} deveria estar ${s.Q[e] ? 'ligada' : 'desligada'}`;
    }
    return '';
  };

  // ------------------------------------------------------------------ programas prontos
  const c = (t, e) => ({ t, e }), selo = (liga, saida, ...serie) => [{ par: [[c('na', liga)], [c('na', saida)]] }, ...serie];
  const PROGRAMAS = [
    { id: 'direto', nome: 'Entrada acende a saída', texto: 'O mais simples possível: enquanto I0.0 tiver 24 V, o relé Q0.0 fecha. Serve para testar a ligação.',
      prog: [{ com: 'Botão em I0.0 liga a saída Q0.0', itens: [c('na', 'I0.0')], out: { t: 'bobina', e: 'Q0.0' } }] },
    { id: 'selo', nome: 'Partida direta com selo', texto: 'S1 (I0.0) liga, S0 (I0.1, contato NF) desliga e o térmico (I0.2, NF) derruba. O contato de Q0.0 em paralelo com S1 faz o selo.',
      prog: [
        { com: 'K1: S1 liga, Q0.0 faz o selo, S0 e o térmico desligam', itens: selo('I0.0', 'Q0.0', c('na', 'I0.1'), c('na', 'I0.2')), out: { t: 'bobina', e: 'Q0.0' } },
        { com: 'Sinaleiro verde: motor ligado', itens: [c('na', 'Q0.0')], out: { t: 'bobina', e: 'Q0.1' } },
        { com: 'Sinaleiro vermelho: térmico atuado', itens: [c('nf', 'I0.2')], out: { t: 'bobina', e: 'Q0.2' } },
      ] },
    { id: 'reversora', nome: 'Reversão com intertravamento', texto: 'S1 (I0.0) gira num sentido e S2 (I0.3) no outro. Cada saída tem o contato NF da outra em série: as duas nunca fecham juntas. Um temporizador segura a troca de sentido por 0,5 s.',
      prog: [
        { com: 'K1 horário: S1 liga, selo, S0 e térmico desligam, K2 e a pausa bloqueiam', itens: selo('I0.0', 'Q0.0', c('na', 'I0.1'), c('na', 'I0.2'), c('nf', 'Q0.1'), c('nf', 'T1')), out: { t: 'bobina', e: 'Q0.0' } },
        { com: 'K2 anti-horário: S2 liga, selo, S0 e térmico desligam, K1 e a pausa bloqueiam', itens: selo('I0.3', 'Q0.1', c('na', 'I0.1'), c('na', 'I0.2'), c('nf', 'Q0.0'), c('nf', 'T1')), out: { t: 'bobina', e: 'Q0.1' } },
        { com: 'Lembra que uma contatora acabou de abrir', itens: [{ par: [[c('n', 'Q0.0')], [c('n', 'Q0.1')]] }], out: { t: 'set', e: 'M0.0' } },
        { com: 'Pausa de 0,5 s antes de aceitar o outro sentido', itens: [c('na', 'M0.0')], out: { t: 'tof', e: 'T1', pt: 0.5 } },
        { com: 'A pausa começou a contar: solta a memória', itens: [c('na', 'T1')], out: { t: 'reset', e: 'M0.0' } },
      ] },
    { id: 'yd', nome: 'Estrela-triângulo com temporizador', texto: 'S1 liga K1 (rede) e K3 (estrela). Depois de 5 s o TON abre a estrela, espera 0,1 s e fecha K2 (triângulo). O relé de tempo vira um bloco do programa.',
      prog: [
        { com: 'K1 rede: S1 liga, selo, S0 e térmico desligam', itens: selo('I0.0', 'Q0.0', c('na', 'I0.1'), c('na', 'I0.2')), out: { t: 'bobina', e: 'Q0.0' } },
        { com: 'Tempo da estrela', itens: [c('na', 'Q0.0')], out: { t: 'ton', e: 'T1', pt: 5 } },
        { com: 'K3 estrela: enquanto o tempo não acaba e o triângulo está aberto', itens: [c('na', 'Q0.0'), c('nf', 'T1'), c('nf', 'Q0.1')], out: { t: 'bobina', e: 'Q0.2' } },
        { com: 'Pausa de 0,1 s entre abrir a estrela e fechar o triângulo', itens: [c('na', 'T1')], out: { t: 'ton', e: 'T2', pt: 0.1 } },
        { com: 'K2 triângulo: depois da pausa, com a estrela aberta', itens: [c('na', 'Q0.0'), c('na', 'T2'), c('nf', 'Q0.2')], out: { t: 'bobina', e: 'Q0.1' } },
      ] },
    { id: 'pisca', nome: 'Pisca-pisca e contagem', texto: 'Dois temporizadores fazem a saída Q0.0 piscar enquanto a chave em I0.0 está ligada. O contador soma as piscadas e acende Q0.1 na quinta. I0.1 zera.',
      prog: [
        { com: 'Tempo apagado', itens: [c('na', 'I0.0'), c('nf', 'T2')], out: { t: 'ton', e: 'T1', pt: 0.5 } },
        { com: 'Tempo aceso', itens: [c('na', 'T1')], out: { t: 'ton', e: 'T2', pt: 0.5 } },
        { com: 'Saída piscando', itens: [c('na', 'T1')], out: { t: 'bobina', e: 'Q0.0' } },
        { com: 'Conta cada piscada', itens: [c('na', 'T1')], out: { t: 'ctu', e: 'C1', pv: 5 } },
        { com: 'Cinco piscadas: acende o aviso', itens: [c('na', 'C1')], out: { t: 'bobina', e: 'Q0.1' } },
        { com: 'I0.1 zera a contagem', itens: [c('na', 'I0.1')], out: { t: 'rstc', e: 'C1' } },
      ] },
    { id: 'sequencial', nome: 'Partida sequencial de dois motores', texto: 'S1 liga o motor 1. O motor 2 só entra 3 s depois, sozinho. S0 desliga os dois; na parada o motor 2 sai primeiro e o motor 1 fica mais 2 s.',
      prog: [
        { com: 'Pedido de marcha: S1 liga, S0 e térmico desligam', itens: selo('I0.0', 'M0.0', c('na', 'I0.1'), c('na', 'I0.2')), out: { t: 'bobina', e: 'M0.0' } },
        { com: 'K1 fica mais 2 s depois que o pedido cai', itens: [c('na', 'M0.0')], out: { t: 'tof', e: 'T2', pt: 2 } },
        { com: 'K1: motor 1', itens: [c('na', 'T2'), c('na', 'I0.2')], out: { t: 'bobina', e: 'Q0.0' } },
        { com: 'Espera 3 s para o motor 2', itens: [c('na', 'M0.0')], out: { t: 'ton', e: 'T1', pt: 3 } },
        { com: 'K2: motor 2', itens: [c('na', 'T1')], out: { t: 'bobina', e: 'Q0.1' } },
      ] },
  ];
  const PRG = (id) => PROGRAMAS.find((p) => p.id === id).prog;

  // ------------------------------------------------------------------ montagens prontas (uso livre): peças, fios e programa
  const TRI = 'M1.U1>M1.W2 M1.V1>M1.U2 M1.W1>M1.V2', Q3 = 'X1.L1>Q1.1 X1.L2>Q1.3 X1.L3>Q1.5', ALIM = 'Q1.2>G1.L Q1.4>G1.N X1.PE>G1.PE X1.PE>CLP1.PE G1.P>CLP1.Lp:vermelho G1.M>CLP1.M:preto G1.M>CLP1.1M:preto G1.P>CLP1.1L:vermelho';
  const BOT = 'G1.P>S1.13:vermelho S1.14>CLP1.I00:azul G1.P>S0.21:vermelho S0.22>CLP1.I01:azul G1.P>FT1.95:vermelho FT1.96>CLP1.I02:azul';
  const MONTAGENS = {
    'clp-direta': { nome: 'CLP: partida direta', sub: 'S7-1200, fonte 24 Vcc, contatora, térmico e motor, já com o programa', prog: 'selo',
      pecas: 'X1 Q1 G1:fonte CLP1:clp | K1:cont FT1:rt S0:bot.vermelho S1:bot.verde H1:sinal.verde H2:sinal.vermelho | M1',
      fios: `${Q3} Q1.2>K1.1 Q1.4>K1.3 Q1.6>K1.5 K1.2>FT1.1 K1.4>FT1.3 K1.6>FT1.5 FT1.2>M1.U1 FT1.4>M1.V1 FT1.6>M1.W1 ${TRI} X1.PE>M1.PE ${ALIM} ${BOT} CLP1.Q00>K1.A1 K1.A2>G1.M:preto CLP1.Q01>H1.X1 H1.X2>G1.M:preto CLP1.Q02>H2.X1 H2.X2>G1.M:preto` },
    'clp-reversora': { nome: 'CLP: reversão', sub: 'Duas contatoras com intertravamento no programa e nos contatos', prog: 'reversora',
      pecas: 'X1 Q1 G1:fonte CLP1:clp | K1:cont K2:cont FT1:rt S0:bot.vermelho S1:bot.verde S2:bot.preto | M1',
      fios: `${Q3} Q1.2>K1.1 Q1.4>K1.3 Q1.6>K1.5 K1.1>K2.1 K1.3>K2.3 K1.5>K2.5 K1.2>FT1.1 K1.4>FT1.3 K1.6>FT1.5 K2.2>FT1.5 K2.4>FT1.3 K2.6>FT1.1 FT1.2>M1.U1 FT1.4>M1.V1 FT1.6>M1.W1 ${TRI} X1.PE>M1.PE ${ALIM} ${BOT} G1.P>S2.13:vermelho S2.14>CLP1.I03:azul CLP1.Q00>K2.21 K2.22>K1.A1 K1.A2>G1.M:preto CLP1.Q01>K1.21 K1.22>K2.A1 K2.A2>G1.M:preto` },
    'clp-yd': { nome: 'CLP: estrela-triângulo', sub: 'Três contatoras; o tempo da estrela é um TON do programa', prog: 'yd',
      pecas: 'X1 Q1 G1:fonte CLP1:clp | K1:cont K2:cont K3:cont FT1:rt S0:bot.vermelho S1:bot.verde | M1',
      fios: `${Q3} Q1.2>K1.1 Q1.4>K1.3 Q1.6>K1.5 K1.2>FT1.1 K1.4>FT1.3 K1.6>FT1.5 FT1.2>M1.U1 FT1.4>M1.V1 FT1.6>M1.W1 K1.1>K2.1 K1.3>K2.3 K1.5>K2.5 K2.2>M1.W2 K2.4>M1.U2 K2.6>M1.V2 M1.W2>K3.1 M1.U2>K3.3 M1.V2>K3.5 K3.2>K3.4>K3.6 X1.PE>M1.PE ${ALIM} ${BOT} CLP1.Q00>K1.A1 K1.A2>G1.M:preto CLP1.Q01>K3.21 K3.22>K2.A1 K2.A2>G1.M:preto CLP1.Q02>K2.21 K2.22>K3.A1 K3.A2>G1.M:preto` },
  };
  /** põe uma montagem pronta na bancada: peças, fios e o programa já gravado no CLP */
  SIM.clpMonta = (b, k) => { const m = MONTAGENS[k]; if (!m) return false; b.arranjo(m.pecas); b.ligaFios(m.fios); SIM.clpPrograma(b, 'CLP1', PRG(m.prog)); return true; };

  SIM.INFO = SIM.INFO || {};
  Object.assign(SIM, { Clp, CLP: { ana, OPS, CHEIO, validar, PROGRAMAS, MONTAGENS, ENDS, LIM, VARREDURA, NI, NQ, tid, indice, comum, PRG } });
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
