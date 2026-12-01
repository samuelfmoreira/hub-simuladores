/* =====================================================================
   ENGINE.JS — Motor de simulação elétrica do kit (sem dependências)
   - Resolve as "redes" (nós elétricos) a partir dos cabos + contatos
   - Modela a SSW-05 Plus (rampas, by-pass, proteções, LEDs, relés)
   - Modela o motor Eberle 3/4cv 220Δ/380Y (Kloss simplificado)
   - Detecta curto-circuito, tensão errada em cargas, danos
   Funciona no navegador e no Node (testes automáticos).
   ===================================================================== */
(function (global) {
  'use strict';

  const D2R = Math.PI / 180;
  const ph = (mag, deg) => ({ re: mag * Math.cos(deg * D2R), im: mag * Math.sin(deg * D2R) });
  const vmag = (a, b) => Math.hypot(a.re - b.re, a.im - b.im);
  const angOf = p => ((Math.atan2(p.im, p.re) / D2R) + 360) % 360;

  const REDES = {
    '380/220': { Vfn: 220, Vff: 380, nome: '380 V entre fases / 220 V fase-neutro' },
    '220/127': { Vfn: 127, Vff: 220, nome: '220 V entre fases / 127 V fase-neutro' }
  };

  /* Parâmetros do motor Eberle URL71B4 (placa) */
  const MOTOR = {
    Pn: 550, Vw: 220, InW: 1.55, Ip_In: 5.0, ns: 1800, nn: 1675, Tn: 3.14,
    sk: 0.30, TmaxRel: 2.8, J: 0.015, kI: 3.4, Imag: 0.70, tauTh: 300
  };
  const OMEGA_S = MOTOR.ns * 2 * Math.PI / 60;

  /* Parâmetros da SSW-05 (modelo 3A) */
  const SSW = { In: 3.0, modelo: 'SSW050003T2246TPZ', tauMotor: 152, tauThy: 85 };

  const FAULTS = {
    OVERCURRENT: { led: 'overcurrent', msg: 'Sobrecorrente: corrente > 3× o valor ajustado (Motor Current) por mais de 1 s em regime.' },
    PHASE_LOSS: { led: 'phaseloss', msg: 'Falta de fase na entrada ou na saída (motor), ou corrente < 30% do valor ajustado.' },
    PHASE_SEQ: { led: 'phaseseq', msg: 'Sequência de fase incorreta em R/S/T. Inverta duas fases da entrada. Não há reset automático.' },
    STALL: { led: 'stall', msg: 'Rotor bloqueado: corrente ≥ 2× o valor ajustado na transição para o by-pass.' },
    OVERLOAD: { led: 'overload', msg: 'Sobrecarga eletrônica do motor (imagem térmica classe 10). Aguarde resfriar e faça o reset.' },
    INTERNAL_1: { led: 'fault', blink: 1, msg: 'Falha interna (1 piscada): frequência da rede fora de ±10%.' },
    INTERNAL_2: { led: 'fault', blink: 2, msg: 'Falha interna (2 piscadas): subtensão na alimentação da eletrônica (A1-A2 < 80 Vca).' },
    INTERNAL_3: { led: 'fault', blink: 3, msg: 'Falha interna (3 piscadas): contato do relé de by-pass interno aberto.' },
    INTERNAL_4: { led: 'fault', blink: 4, msg: 'Falha interna (4 piscadas): sobrecorrente antes do by-pass (≥ 2× In da SSW).' },
    INTERNAL_5: { led: 'fault', blink: 5, msg: 'Falha interna (5 piscadas): sobrecorrente imediata no relé de by-pass (> 2× In da SSW por 1 s).' },
    INTERNAL_6: { led: 'fault', blink: 6, msg: 'Falha interna (6 piscadas): sobrecarga nos tiristores durante a rampa.' }
  };

  class UF {
    constructor() { this.p = new Map(); }
    find(x) {
      if (!this.p.has(x)) this.p.set(x, x);
      let r = x; while (this.p.get(r) !== r) r = this.p.get(r);
      let c = x; while (this.p.get(c) !== r) { const n = this.p.get(c); this.p.set(c, r); c = n; }
      return r;
    }
    union(a, b) { const ra = this.find(a), rb = this.find(b); if (ra !== rb) this.p.set(ra, rb); }
  }

  class Engine {
    constructor(kit, opts) {
      this.kit = kit;
      this.config = Object.assign({ rede: '380/220', autoResetMin: 15, autoResetAcelerado: false }, opts || {});
      this.listeners = [];
      this.reset(false);
    }

    /* ------------------------------------------------------------ */
    reset(keepWires) {
      const wires = keepWires ? this.wires : [];
      this.t = 0;
      this.wires = wires || [];
      this.act = {};
      Object.keys(this.kit.actuators).forEach(id => { this.act[id] = false; });
      this.bench = { chaveGeral: false, disjuntor: true, dr: true, emergencia: false, dcProt: false, dcProtTimer: 0, tripMsg: null };
      this.ssw = this.sswInitial(this.ssw);
      this.motor = {
        omega: 0, n: 0, s: 1, Iw: 0, Iline: 0, Vratio: 0, Vw: [0, 0, 0], nPhases: 0, conn: 'none', dir: 0,
        fedBy: 'none', Te: 0, theta: 0, damaged: null, load: 0, pe: false, tempC: 25
      };
      this.damage = { lamps: {}, coils: {}, ssw: null, di: {}, motor: null };
      this.lamps = {}; this.coils = {}; this.nets = []; this.netOf = {};
      this.events = []; this.warnings = [];
      this.osc = false;
      this.inject = {};
      this.meterLink = null;     // amperímetro em série: liga as duas pontas (0 Ω)
      const prevT = this.timers || {};
      this.timers = {};
      Object.values(this.kit.actuators).filter(a => a.type === 'timer').forEach(a => { this.timers[a.id] = { src: a.src, delay: prevT[a.id] ? prevT[a.id].delay : 5, t: 0 }; });
      this.emit('reset');
    }

    sswInitial(prev) {
      const dip = prev && prev.dip ? prev.dip.slice() : [true, true, true, true, true, false];
      const trim = prev && prev.trim ? Object.assign({}, prev.trim) : { accel: 5, current: 1.0, pedestal: 0.30, decel: 0 };
      return {
        dip, trim, elec: false, state: 'off', ramp: 0, bypass: false, fault: null, faultT: 0,
        thMotor: 0, thThy: 0, I: 0, di1: false, di2: false, di2T: 0, resetBtn: false, resetLatch: false,
        relayOp: false, relayFull: false, inputs: [null, null, null], seqOk: true, inputMissing: true,
        tim: { ph: 0, ovc: 0, byp: 0, start: 0, uv: 0 }, startCount: 0, lastStartT: -1e9, vac: 0, blinkPhase: 0,
        leds: {}, resetWarn: 0
      };
    }

    repair() {
      this.damage = { lamps: {}, coils: {}, ssw: null, di: {}, motor: null };
      this.motor.damaged = null; this.motor.theta = 0;
      this.ssw.thMotor = 0; this.ssw.thThy = 0;
      if (this.ssw.fault) { this.ssw.fault = null; this.ssw.state = this.ssw.elec ? 'ready' : 'off'; }
      this.emit('repair');
    }

    on(fn) { this.listeners.push(fn); }
    emit(type, data) {
      const ev = { t: +this.t.toFixed(2), type, data };
      this.events.push(ev); if (this.events.length > 500) this.events.shift();
      this.listeners.forEach(f => { try { f(ev); } catch (e) { /* ignore */ } });
    }

    /* ------------------- Cabos ------------------- */
    addWire(a, b, color) {
      if (a === b) return null;
      if (!this.kit.jacks[a] || !this.kit.jacks[b]) return null;
      const dup = this.wires.find(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
      if (dup) return null;
      const w = { id: 'w' + Math.random().toString(36).slice(2, 9), a, b, color: color || 'preto' };
      this.wires.push(w); this.emit('wire_add', w); return w;
    }
    removeWire(id) { const i = this.wires.findIndex(w => w.id === id); if (i >= 0) { const w = this.wires.splice(i, 1)[0]; this.emit('wire_remove', w); } }
    setWires(list) { this.wires = (list || []).map(w => Object.assign({}, w)); }
    clearWires() { this.wires = []; this.emit('wires_clear'); }

    /* ------------------- Atuadores ------------------- */
    setAct(id, v) { if (this.act[id] !== !!v) { this.act[id] = !!v; this.emit('act', { id, v: !!v }); } }
    setBench(patch) { Object.assign(this.bench, patch); this.emit('bench', patch); }
    rearm() { this.bench.disjuntor = true; this.bench.dr = true; this.bench.tripMsg = null; this.emit('rearm'); }
    setLoad(frac) { this.motor.load = Math.max(0, Math.min(3, +frac || 0)); }
    setReset(v) { this.ssw.resetBtn = !!v; }
    setDip(i, v) { this.ssw.dip[i] = !!v; if (i === 4 && !v) this.ssw.thMotor = 0; }
    setTrim(k, v) { this.ssw.trim[k] = v; }
    injectFault(code) { this.inject[code] = true; }

    benchOn() {
      return this.bench.chaveGeral && this.bench.disjuntor && this.bench.dr && !this.bench.emergencia;
    }
    rede() { return REDES[this.config.rede] || REDES['380/220']; }

    /* ------------------- Solver de redes ------------------- */
    buildNets() {
      const K = this.kit;
      const uf = new UF();
      Object.keys(K.jacks).forEach(j => uf.find(j));
      K.links.forEach(([a, b]) => uf.union(a, b));
      this.wires.forEach(w => uf.union(w.a, w.b));
      if (this.meterLink && this.kit.jacks[this.meterLink[0]] && this.kit.jacks[this.meterLink[1]]) uf.union(this.meterLink[0], this.meterLink[1]);
      K.devices.forEach(d => {
        if (d.type !== 'contact') return;
        const st = !!this.act[d.act];
        const closed = d.kind === 'NA' ? st : !st;
        if (closed) uf.union(d.a, d.b);
      });
      if (this.ssw.relayOp) uf.union('SSW.13', 'SSW.1423');
      if (this.ssw.relayFull) uf.union('SSW.1423', 'SSW.24');

      const nets = new Map();
      Object.keys(K.jacks).forEach(j => {
        const r = uf.find(j);
        if (!nets.has(r)) nets.set(r, { id: r, terms: [], ac: new Set(), dc: new Set(), pe: false, t: new Set(), phasor: null, dcV: null });
        nets.get(r).terms.push(j);
      });
      const on = this.benchOn();
      const R = this.rede();
      const acPh = { L1: ph(R.Vfn, 0), L2: ph(R.Vfn, -120), L3: ph(R.Vfn, 120), N: ph(0, 0) };
      Object.entries(K.sources).forEach(([term, src]) => {
        const n = nets.get(uf.find(term));
        if (src === 'PE') { n.pe = true; return; }
        if (!on) return;
        if (src[0] === 'L' || src === 'N') n.ac.add(src);
        else if (!this.bench.dcProt || src === '0V') n.dc.add(src);
      });
      // Saídas da SSW (fontes virtuais T1..T3)
      const conducting = this.ssw.elec && !this.damage.ssw && (this.ssw.ramp > 0.001 || this.ssw.bypass);
      const inputs = ['SSW.1L1', 'SSW.3L2', 'SSW.5L3'];
      const outputs = ['SSW.2T1', 'SSW.4T2', 'SSW.6T3'];
      const inPhase = inputs.map(id => {
        const n = nets.get(uf.find(id));
        const ls = [...n.ac].filter(s => s[0] === 'L');
        return ls.length === 1 ? ls[0] : null;
      });
      this.ssw.inputs = inPhase;
      const tPh = [null, null, null];
      outputs.forEach((id, i) => {
        const n = nets.get(uf.find(id));
        if (conducting && inPhase[i]) {
          const base = acPh[inPhase[i]];
          const k = this.ssw.bypass ? 1 : this.ssw.ramp;
          tPh[i] = { re: base.re * k, im: base.im * k, phase: inPhase[i] };
          n.t.add('T' + (i + 1));
        }
      });
      // Potenciais + curtos
      const trips = [];
      nets.forEach(n => {
        if (n.ac.size > 1) trips.push({ kind: 'ac', msg: `Curto-circuito entre ${[...n.ac].join(' e ')} — disjuntor desarmou.`, n });
        else if (n.ac.size && n.dc.size) trips.push({ kind: 'acdc', msg: `Rede CA (${[...n.ac][0]}) ligada à fonte 24 Vcc (${[...n.dc][0]}) — disjuntor e fonte desarmaram.`, n });
        else if (n.dc.size > 1) trips.push({ kind: 'dc', msg: `Curto-circuito na fonte CC entre ${[...n.dc].join(' e ')} — fonte 24 Vcc em proteção.`, n });
        else if (n.pe && n.ac.size) trips.push({ kind: 'dr', msg: `${[...n.ac][0]} ligado ao PE — o DR (diferencial) desarmou.`, n });
        else if (n.t.size && n.ac.size && conducting) trips.push({ kind: 'ac', msg: `Saída da SSW-05 (${[...n.t][0]}) em curto com a rede (${[...n.ac][0]}) — disjuntor desarmou.`, n });
        else if (n.t.size > 1 && conducting) trips.push({ kind: 'ac', msg: `Saídas ${[...n.t].join(' e ')} da SSW-05 em curto entre si — disjuntor desarmou.`, n });
        if (n.ac.size === 1) n.phasor = acPh[[...n.ac][0]];
        else if (n.t.size === 1) n.phasor = tPh[parseInt([...n.t][0][1]) - 1];
        if (n.dc.size === 1) n.dcV = { '+24': 24, '+10': 10, '0V': 0 }[[...n.dc][0]];
        else if (n.pe && !n.dc.size && !n.ac.size) n.dcV = null; // PE: referência, sem tensão
      });
      return { uf, nets, trips, inPhase, tPh };
    }

    netOfTerm(r, term) { return r.nets.get(r.uf.find(term)); }

    /* Tensão CA entre dois bornes (0 se algum estiver flutuando) */
    vac(r, a, b) {
      const na = this.netOfTerm(r, a), nb = this.netOfTerm(r, b);
      if (!na.phasor || !nb.phasor) return 0;
      return vmag(na.phasor, nb.phasor);
    }

    /* Avalia uma carga de dois terminais. Retorna {kind:'dc'|'ac'|'mixed'|'open', v} */
    loadVoltage(r, a, b) {
      const na = this.netOfTerm(r, a), nb = this.netOfTerm(r, b);
      const aAC = !!na.phasor, bAC = !!nb.phasor, aDC = na.dcV !== null, bDC = nb.dcV !== null;
      if ((aAC && bDC) || (bAC && aDC)) return { kind: 'mixed', v: 220 };
      if (aAC && bAC) return { kind: 'ac', v: vmag(na.phasor, nb.phasor) };
      if (aDC && bDC) return { kind: 'dc', v: Math.abs(na.dcV - nb.dcV), pol: na.dcV - nb.dcV };
      if ((aDC && nb.pe) || (bDC && na.pe)) { const v = aDC ? na.dcV : nb.dcV; return { kind: 'dc', v: 0, pol: 0, pe: true }; }
      return { kind: 'open', v: 0 };
    }

    solve() {
      const K = this.kit;
      let r = null; let changed = true; let iter = 0;
      const coilsPrev = {};
      while (changed && iter < 10) {
        iter++;
        r = this.buildNets();
        changed = false;
        K.devices.forEach(d => {
          if (d.type !== 'coil') return;
          let energ = false;
          if (!this.damage.coils[d.id]) {
            const lv = this.loadVoltage(r, d.a, d.b);
            if (lv.kind === 'mixed' || (lv.kind === 'ac' && lv.v > 50)) {
              this.damage.coils[d.id] = true;
              this.emit('damage', { what: 'coil', id: d.id, msg: `Bobina de ${d.act} (24 Vcc) recebeu tensão CA — bobina queimada.` });
            } else if (lv.kind === 'dc' && lv.v >= 20) energ = true;
          }
          this.coils[d.id] = energ;
          if (this.act[d.act] !== energ) { this.act[d.act] = energ; changed = true; }
        });
      }
      this.osc = iter >= 10;
      if (this.osc) this.warnings.push('Circuito instável: um relé está oscilando (contato NF do próprio relé na sua bobina?).');
      // Curtos
      this.warnings = [];
      if (r.trips.length) {
        const tr = r.trips[0];
        if (tr.kind === 'ac' || tr.kind === 'acdc') { this.bench.disjuntor = false; }
        if (tr.kind === 'acdc' || tr.kind === 'dc') { this.bench.dcProt = true; this.bench.dcProtTimer = 0; }
        if (tr.kind === 'dr') { this.bench.dr = false; }
        if (!this.bench.tripMsg || this.bench.tripMsg !== tr.msg) { this.bench.tripMsg = tr.msg; this.emit('trip', { kind: tr.kind, msg: tr.msg }); }
        // Recalcula redes já sem alimentação
        r = this.buildNets();
      }
      // Lâmpadas
      K.devices.forEach(d => {
        if (d.type !== 'lamp') return;
        let st = 0;
        if (!this.damage.lamps[d.id]) {
          const lv = this.loadVoltage(r, d.a, d.b);
          if (lv.kind === 'mixed' || (lv.kind === 'ac' && lv.v > 50)) {
            this.damage.lamps[d.id] = true;
            this.emit('damage', { what: 'lamp', id: d.id, msg: `Lâmpada ${d.id} (24 Vcc) recebeu tensão CA — lâmpada queimada.` });
          } else if (lv.kind === 'dc') { st = lv.v >= 20 ? 1 : (lv.v >= 8 ? 0.35 : 0); }
        }
        this.lamps[d.id] = st;
      });
      this.nets = r;
      return r;
    }

    /* ------------------- Passo de simulação ------------------- */
    setTimerDelay(id, v) { if (this.timers[id]) this.timers[id].delay = Math.max(0.1, Math.min(30, +v || 0.1)); }
    step(dt) {
      dt = Math.min(dt, 0.1);
      this.t += dt;
      // temporizadores pneumáticos (retardo na energização)
      Object.entries(this.timers).forEach(([id, T]) => {
        if (this.act[T.src]) { T.t += dt; const on = T.t >= T.delay; if (on !== this.act[id]) { this.act[id] = on; this.emit('act', { id, v: on }); } }
        else { T.t = 0; if (this.act[id]) this.act[id] = false; }
      });
      if (this.bench.dcProt) { this.bench.dcProtTimer += dt; if (this.bench.dcProtTimer > 2) { this.bench.dcProt = false; } }
      const r = this.solve();
      this.updateSSW(r, dt);
      this.updateMotor(r, dt);
      this.ssw.I = this.motor.fedBy === 'ssw' || this.motor.fedBy === 'misto' ? this.motor.Iline : 0;
      this.protections(dt);
      this.ssw.blinkPhase = (this.ssw.blinkPhase + dt) % 1;
      this.ssw.leds = this.computeLeds();
    }

    /* ------------------- SSW-05 ------------------- */
    updateSSW(r, dt) {
      const S = this.ssw;
      const on = this.benchOn();
      // Eletrônica (A1-A2)
      const lvE = this.loadVoltage(r, 'SSW.A1', 'SSW.A2');
      S.vac = lvE.kind === 'ac' ? lvE.v : 0;
      if (!this.damage.ssw && on) {
        if (lvE.kind === 'ac' && lvE.v > 250) { this.damage.ssw = `Eletrônica da SSW-05 queimada: ${lvE.v.toFixed(0)} Vca em A1-A2 (máx. 250 Vca).`; this.emit('damage', { what: 'ssw', msg: this.damage.ssw }); }
        if (lvE.kind === 'mixed') { this.damage.ssw = 'Eletrônica da SSW-05 danificada: A1-A2 ligados entre rede CA e fonte CC.'; this.emit('damage', { what: 'ssw', msg: this.damage.ssw }); }
      }
      const elecNow = !this.damage.ssw && on && lvE.kind === 'ac' && lvE.v >= 80 && lvE.v <= 250;
      if (elecNow && !S.elec) { // liga eletrônica
        S.elec = true; S.state = 'ready'; S.fault = null; S.faultT = 0; S.ramp = 0; S.bypass = false; S.resetLatch = false;
        this.emit('ssw_on');
        if (S.thMotor >= 1 && S.dip[4]) this.trip('OVERLOAD');
      } else if (!elecNow && S.elec) {
        S.elec = false; S.state = 'off'; S.ramp = 0; S.bypass = false; S.relayOp = false; S.relayFull = false; S.fault = null;
        this.emit('ssw_off');
      }
      if (!S.elec) { S.di1 = S.di2 = false; S.relayOp = S.relayFull = false; return; }
      if (lvE.v < 90 && S.state !== 'fault') { S.tim.uv += dt; if (S.tim.uv > 0.5) this.trip('INTERNAL_2'); } else S.tim.uv = 0;

      // Entradas digitais (referência A2)
      const di = id => {
        const lv = this.loadVoltage(r, id, 'SSW.A2');
        if (lv.kind === 'mixed' || (lv.kind === 'ac' && lv.v > 250)) {
          if (!this.damage.di[id]) { this.damage.di[id] = true; this.emit('damage', { what: 'di', id, msg: `Entrada ${id.replace('SSW.', '')} da SSW-05 danificada: tensão acima de 250 Vca em relação a A2.` }); }
          return false;
        }
        if (this.damage.di[id]) return false;
        return lv.kind === 'ac' && lv.v >= 90;
      };
      S.di1 = di('SSW.D1');
      const di2 = di('SSW.D2');
      S.di2T = di2 ? S.di2T + dt : 0;
      S.di2 = di2;

      // Fases de entrada e sequência
      S.inputMissing = S.inputs.some(p => !p);
      S.seqOk = !S.inputMissing && (['L1L2L3', 'L2L3L1', 'L3L1L2'].includes(S.inputs.join('')));
      if (!S.inputMissing && !S.seqOk && S.dip[2] && S.state !== 'fault') this.trip('PHASE_SEQ');

      // Reset
      const resetReq = S.resetBtn || (S.di2T >= 0.5);
      if (resetReq && !S.resetLatch) {
        S.resetLatch = true;
        this.doReset('manual');
      } else if (!resetReq) S.resetLatch = false;

      // Reset automático
      if (S.state === 'fault' && S.dip[5] && S.fault) {
        S.faultT += dt;
        const limit = (this.config.autoResetAcelerado ? 0.25 : this.config.autoResetMin) * 60;
        if (S.fault.code === 'OVERLOAD' || S.fault.code === 'INTERNAL_6') {
          if (S.thMotor < 0.5 && S.thThy < 0.5) this.doReset('auto');
        } else if (S.fault.code !== 'PHASE_SEQ' && S.faultT >= limit) this.doReset('auto');
      }

      // Máquina de estados
      const tr = S.trim;
      switch (S.state) {
        case 'ready':
          S.relayOp = false; S.relayFull = false; S.ramp = 0; S.bypass = false;
          if (S.di1) {
            S.state = 'accel'; S.ramp = tr.pedestal; S.tim.start = 0; S.startCount++; S.lastStartT = this.t;
            this.emit('ssw_start', { pedestal: tr.pedestal, accel: tr.accel });
          }
          break;
        case 'accel':
          S.relayOp = true; S.relayFull = false; S.bypass = false;
          if (!S.di1) { this.stop('comando de desaciona durante a aceleração'); break; }
          S.ramp = Math.min(1, S.ramp + (1 - tr.pedestal) / Math.max(1, tr.accel) * dt);
          S.tim.start += dt;
          if (S.ramp >= 1) {
            // Transição final da rampa → by-pass
            const Iadj = tr.current * SSW.In;
            if (S.dip[3] && S.I >= 2 * Iadj) { this.trip('STALL'); break; }
            if (S.I >= 2 * SSW.In) { this.trip('INTERNAL_4'); break; }
            S.bypass = true; S.state = 'run'; this.emit('ssw_bypass', { I: +S.I.toFixed(2), t: +S.tim.start.toFixed(1) });
          }
          break;
        case 'run':
          S.relayOp = true; S.relayFull = true; S.bypass = true; S.ramp = 1;
          if (this.inject.INTERNAL_3) { delete this.inject.INTERNAL_3; this.trip('INTERNAL_3'); break; }
          if (!S.di1) {
            if (tr.decel > 0) { S.state = 'decel'; S.bypass = false; S.ramp = 1; this.emit('ssw_decel', { decel: tr.decel }); }
            else this.stop('comando de desaciona');
          }
          break;
        case 'decel':
          S.relayOp = true; S.relayFull = false; S.bypass = false;
          if (S.di1) { S.state = 'accel'; this.emit('ssw_start', { pedestal: S.ramp, accel: tr.accel, retomada: true }); break; }
          S.ramp -= (1 - 0.3) / Math.max(0.5, tr.decel) * dt;
          if (S.ramp <= 0.3) this.stop('fim da rampa de desaceleração');
          break;
        case 'fault':
          S.relayOp = false; S.relayFull = false; S.ramp = 0; S.bypass = false;
          break;
        default: break;
      }
      if (this.inject.INTERNAL_1) { delete this.inject.INTERNAL_1; this.trip('INTERNAL_1'); }
      if (this.inject.INTERNAL_2) { delete this.inject.INTERNAL_2; this.trip('INTERNAL_2'); }
    }

    stop(reason) {
      const S = this.ssw;
      S.state = 'ready'; S.ramp = 0; S.bypass = false; S.relayOp = false; S.relayFull = false;
      this.emit('ssw_stop', { reason });
    }

    trip(code) {
      const S = this.ssw;
      if (S.state === 'fault') return;
      const f = FAULTS[code];
      const wasRunning = ['accel', 'run', 'decel'].includes(S.state);
      S.fault = { code, led: f.led, blink: f.blink || 0, msg: f.msg, t: this.t, dica: this.faultHint(code) };
      S.state = 'fault'; S.ramp = 0; S.bypass = false; S.relayOp = false; S.relayFull = false; S.faultT = 0;
      this.emit('ssw_fault', { code, msg: f.msg, wasRunning, I: +S.I.toFixed(2) });
    }

    /* Explicação didática da causa, a partir dos ajustes atuais */
    faultHint(code) {
      const S = this.ssw, pct = Math.round(S.trim.current * 100);
      const Inom = this.config.rede === '220/127' ? 2.70 : 1.55;
      const Iaj = S.trim.current * SSW.In, Iok = Math.round(Inom / SSW.In * 100);
      const f = v => v.toFixed(2).replace('.', ',');
      if (code === 'INTERNAL_5' || code === 'INTERNAL_4') {
        const lim = code === 'INTERNAL_5' ? 3 * Iaj : 2 * Iaj;
        const nome = code === 'INTERNAL_5' ? 'OVERCURRENT (3 × ajustada)' : 'STALL (2 × ajustada)';
        if (lim >= 2 * SSW.In) return `Motor Current está em ${pct} %: o limite de ${nome} é ${f(lim)} A, acima dos ${f(2 * SSW.In)} A em que a chave se protege. A proteção do motor não chegou a atuar — quem atuou foi a proteção da própria SSW-05. Ajuste Motor Current para ${Iok} % (${f(Inom)} A ÷ 3 A).`;
        return `Corrente de ${f(S.I)} A ultrapassou 2 × In da SSW-05 (${f(2 * SSW.In)} A).`;
      }
      if (code === 'OVERCURRENT') return `Corrente ${f(S.I)} A > 3 × ${f(Iaj)} A (Motor Current ${pct} %) por mais de 1 s, em regime.`;
      if (code === 'STALL') return `Na transição para o by-pass a corrente era ${f(S.I)} A ≥ 2 × ${f(Iaj)} A: o motor não acelerou (eixo travado/carga excessiva).`;
      if (code === 'OVERLOAD' && pct > Iok + 10) return `Atenção: com Motor Current em ${pct} % a sobrecarga demora mais do que deveria para este motor — o correto é ${Iok} %.`;
      return '';
    }

    doReset(how) {
      const S = this.ssw;
      if (['accel', 'run', 'decel'].includes(S.state)) {
        // Reset com motor em funcionamento: relés de by-pass abrem sob carga
        S.resetWarn++;
        this.emit('reset_sob_carga', { msg: 'Reset acionado com o motor em funcionamento: os relés de by-pass abriram sob carga (reduz a vida útil). Use o reset apenas após uma falha.' });
        this.stop('reset durante funcionamento');
        return;
      }
      if (S.state !== 'fault') return;
      if (S.fault && S.fault.code === 'OVERLOAD' && S.thMotor >= 0.9 && how === 'manual') {
        this.emit('reset_negado', { msg: 'Reset ignorado: imagem térmica ainda alta — aguarde o motor "esfriar".' });
        return;
      }
      if (S.fault && S.fault.code === 'PHASE_SEQ' && !S.seqOk) {
        this.emit('reset_negado', { msg: 'Reset ignorado: a sequência de fase continua incorreta. Corrija a ligação R/S/T.' });
        return;
      }
      const code = S.fault ? S.fault.code : null;
      S.fault = null; S.state = 'ready'; S.faultT = 0;
      this.emit('ssw_reset', { how, code });
    }

    protections(dt) {
      const S = this.ssw;
      if (!S.elec) { this.coolDown(dt, true); return; }
      const Iadj = Math.max(0.3, S.trim.current) * SSW.In;
      const I = S.I;
      const M = this.motor;
      const running = S.state === 'accel' || S.state === 'run' || S.state === 'decel';
      // Imagem térmica do motor (classe 10) — referência: corrente ajustada
      if (S.dip[4]) {
        const x = I / Iadj;
        const tau = SSW.tauMotor * (x > 1 ? 1 : 2.5); // esfria mais devagar
        S.thMotor += (x * x - S.thMotor) / tau * dt;
        if (S.thMotor >= 1 && S.state !== 'fault') this.trip('OVERLOAD');
      } else S.thMotor = 0;
      // Tiristores (apenas em rampa)
      if (S.state === 'accel' || S.state === 'decel') {
        const x = I / SSW.In;
        S.thThy += (x * x - S.thThy) / SSW.tauThy * dt;
        if (S.thThy >= 1) this.trip('INTERNAL_6');
      } else S.thThy = Math.max(0, S.thThy - S.thThy / (SSW.tauThy * 2) * dt);
      if (!running) { S.tim.ph = 0; S.tim.ovc = 0; S.tim.byp = 0; return; }
      // Falta de fase (entrada/saída) ou corrente < 30% ajustada
      const phaseProblem = S.inputMissing || M.nPhases < 3 || (S.state === 'run' && I < 0.3 * Iadj);
      if (phaseProblem) { S.tim.ph += dt; if (S.tim.ph >= 1 && S.dip[1]) this.trip('PHASE_LOSS'); } else S.tim.ph = 0;
      if (S.state === 'run') {
        if (I > 3 * Iadj) { S.tim.ovc += dt; if (S.tim.ovc >= 1 && S.dip[0]) this.trip('OVERCURRENT'); } else S.tim.ovc = 0;
        if (I > 2 * SSW.In) { S.tim.byp += dt; if (S.tim.byp >= 1) this.trip('INTERNAL_5'); } else S.tim.byp = 0;
      }
    }
    coolDown(dt) {
      const S = this.ssw;
      S.thMotor = Math.max(0, S.thMotor - S.thMotor / (SSW.tauMotor * 2.5) * dt);
      S.thThy = Math.max(0, S.thThy - S.thThy / (SSW.tauThy * 2) * dt);
    }

    computeLeds() {
      const S = this.ssw;
      const L = { overcurrent: 0, phaseloss: 0, phaseseq: 0, stall: 0, overload: 0, fault: 0, run: 0, ready: 0 };
      if (!S.elec) return L;
      const blink = S.blinkPhase < 0.5 ? 1 : 0;
      if (S.state === 'ready' || S.state === 'run') L.ready = 1;
      if (S.state === 'accel' || S.state === 'decel') L.ready = blink;
      if (S.state === 'run') L.run = 1;
      if (S.fault) {
        if (S.fault.blink) {
          // pisca N vezes (período de 0,4 s por piscada) e pausa de 1,2 s
          const per = 0.4, n = S.fault.blink, cycle = n * per + 1.2;
          const ph = (this.t - S.fault.t) % cycle;
          L.fault = (ph < n * per && (ph % per) < per / 2) ? 1 : 0;
        } else { L.fault = 1; L[S.fault.led] = 1; }
      }
      return L;
    }

    /* ------------------- Motor ------------------- */
    updateMotor(r, dt) {
      const M = this.motor;
      const K = this.kit;
      const T = id => this.netOfTerm(r, id);
      const ends = { U1: T('MOTOR.U1'), U2: T('MOTOR.U2'), V1: T('MOTOR.V1'), V2: T('MOTOR.V2'), W1: T('MOTOR.W1'), W2: T('MOTOR.W2') };
      M.pe = T('MOTOR.PE').pe;
      // Fonte CC no motor → curto através do enrolamento
      const dcOnMotor = Object.values(ends).some(n => n.dc.size > 0);
      if (dcOnMotor && this.benchOn() && !this.bench.dcProt) {
        this.bench.dcProt = true; this.bench.dcProtTimer = 0; this.bench.tripMsg = 'Enrolamento do motor ligado à fonte CC — fonte 24 Vcc em proteção.';
        this.emit('trip', { kind: 'dc', msg: this.bench.tripMsg });
      }
      // Tipo de ligação
      const same = (a, b) => ends[a].id === ends[b].id;
      let conn = 'none';
      const anyWire = this.wires.some(w => w.a.startsWith('MOTOR.') || w.b.startsWith('MOTOR.'));
      if (same('U2', 'V2') && same('V2', 'W2') && !same('U1', 'U2') && !same('U1', 'V1') && !same('V1', 'W1') && !same('U1', 'W1')) conn = 'Y';
      else if (same('U1', 'W2') && same('V1', 'U2') && same('W1', 'V2') && !same('U1', 'V1') && !same('V1', 'W1') && !same('U1', 'W1')) conn = 'D';
      else if (anyWire) conn = '?';
      M.conn = conn;
      // Potenciais (nó flutuante = média dos outros extremos energizados)
      const pot = {};
      const wind = [['U1', 'U2'], ['V1', 'V2'], ['W1', 'W2']];
      Object.keys(ends).forEach(k => { pot[k] = ends[k].phasor ? ends[k].phasor : null; });
      const floatNets = new Map();
      Object.keys(ends).forEach(k => { if (!pot[k] && !ends[k].dc.size) { if (!floatNets.has(ends[k].id)) floatNets.set(ends[k].id, []); floatNets.get(ends[k].id).push(k); } });
      floatNets.forEach((ks, nid) => {
        const others = [];
        wind.forEach(([a, b]) => {
          if (ks.includes(a) && pot[b]) others.push(pot[b]);
          if (ks.includes(b) && pot[a]) others.push(pot[a]);
        });
        if (others.length) {
          const avg = { re: others.reduce((s, p) => s + p.re, 0) / others.length, im: others.reduce((s, p) => s + p.im, 0) / others.length };
          ks.forEach(k => { pot[k] = avg; });
        }
      });
      M.Vw = wind.map(([a, b]) => (pot[a] && pot[b]) ? vmag(pot[a], pot[b]) : 0);
      M.pot = pot; // potenciais (fasores) nas pontas dos enrolamentos — usados pelo amperímetro
      const energ = M.Vw.filter(v => v > 0.2 * MOTOR.Vw);
      // fontes distintas que alimentam o motor (uma linha aberta em triângulo = monofásico)
      const srcs = new Set();
      Object.values(ends).forEach(n => { if (n.ac.size === 1) srcs.add([...n.ac][0]); else if (n.t.size === 1) srcs.add([...n.t][0]); });
      M.nPhases = Math.min(energ.length, srcs.size >= 3 ? 3 : srcs.size);
      M.Vratio = energ.length ? Math.min(2, energ.reduce((s, v) => s + v, 0) / energ.length / MOTOR.Vw) : 0;
      // Alimentação: via SSW ou direto
      const lineEnds = ['U1', 'V1', 'W1'];
      let viaT = 0, viaL = 0;
      lineEnds.forEach(k => { if (ends[k].t.size) viaT++; else if (ends[k].ac.size) viaL++; });
      M.fedBy = viaT && viaL ? 'misto' : viaT ? 'ssw' : viaL ? 'dol' : 'none';
      // Sentido de rotação
      M.dir = 0;
      if (M.nPhases === 3 && (conn === 'Y' || conn === 'D')) {
        const a = lineEnds.map(k => pot[k] ? angOf(pot[k]) : null);
        if (a.every(x => x !== null)) {
          const d12 = ((a[1] - a[0]) % 360 + 360) % 360;
          M.dir = Math.abs(d12 - 240) < 30 ? 1 : Math.abs(d12 - 120) < 30 ? -1 : 0;
        }
      }
      // Dinâmica (sub-passos para estabilidade numérica perto da rotação síncrona)
      if (M.damaged) { M.pot = pot; M.Iw = 0; M.Iline = 0; M.Te = 0; M.omega = Math.max(0, M.omega - 2 * dt); M.n = M.omega * 60 / (2 * Math.PI); return; }
      const Vr = M.Vratio;
      const Tmax = MOTOR.TmaxRel * MOTOR.Tn;
      const Imag = MOTOR.Imag * MOTOR.InW * (Vr <= 1 ? Vr : Math.pow(Vr, 4));
      const nSub = 10, h = dt / nSub;
      let Te = 0, Iw = 0, s = 1;
      for (let k = 0; k < nSub; k++) {
        s = (OMEGA_S - M.omega) / OMEGA_S;
        if (Math.abs(s) < 1e-4) s = s < 0 ? -1e-4 : 1e-4;
        const Te3 = (2 * Tmax / (s / MOTOR.sk + MOTOR.sk / s)) * Vr * Vr;
        const Ir3 = MOTOR.kI * MOTOR.InW * Math.sqrt(Math.abs(Te3) / (Vr * Vr || 1) / MOTOR.Tn * Math.abs(s)) * Vr;
        const Iw3 = Math.hypot(Imag, Ir3);
        M.phi = Math.atan2(Imag, Ir3 || 1e-6); // atraso da corrente em relação à tensão do enrolamento
        if (M.nPhases === 3 && M.dir !== 0) { Te = Te3; Iw = Iw3; }
        else if (M.nPhases === 3 && M.dir === 0) { Te = 0; Iw = 1.5 * Iw3; }
        else if (M.nPhases === 2) { Te = M.omega > 0.3 * OMEGA_S ? 0.45 * Te3 : 0; Iw = 1.6 * Iw3; }
        else if (M.nPhases === 1) { Te = 0; Iw = Math.max(Imag, 2 * MOTOR.InW * Vr); }
        else { Te = 0; Iw = 0; }
        const Tload = M.load * MOTOR.Tn + 0.04 * MOTOR.Tn * (M.omega / OMEGA_S);
        const Tstatic = 0.03 * MOTOR.Tn;
        let acc;
        if (M.omega <= 0 && Te < Tload + Tstatic) { acc = 0; M.omega = 0; }
        else if (M.omega > 0 && Te === 0) acc = -(Tload + 0.12 * MOTOR.Tn) / MOTOR.J;
        else acc = (Te - Tload) / MOTOR.J;
        M.omega = Math.max(0, M.omega + acc * h);
      }
      M.n = M.omega * 60 / (2 * Math.PI);
      M.s = s; M.Te = Te;
      M.Iw = Iw;
      M.Iline = conn === 'D' ? Iw * Math.sqrt(3) : Iw;
      // Térmico do motor
      const x = Iw / MOTOR.InW;
      M.theta += (x * x - M.theta) / MOTOR.tauTh * dt;
      M.tempC = 25 + 60 * M.theta;
      if (M.theta > 3.0 && !M.damaged) { M.damaged = 'Motor queimado por sobrecorrente prolongada (sem proteção atuando).'; this.emit('damage', { what: 'motor', msg: M.damaged }); }
    }

    /* ------------------- Resumo para a interface ------------------- */
    snapshot() {
      const S = this.ssw, M = this.motor;
      return {
        t: this.t, bench: Object.assign({}, this.bench, { on: this.benchOn() }),
        ssw: { state: S.state, elec: S.elec, ramp: S.ramp, bypass: S.bypass, fault: S.fault, leds: S.leds, I: S.I, vac: S.vac,
          di1: S.di1, di2: S.di2, relayOp: S.relayOp, relayFull: S.relayFull, thMotor: S.thMotor, thThy: S.thThy,
          inputs: S.inputs, seqOk: S.seqOk, dip: S.dip, trim: S.trim, startCount: S.startCount },
        motor: { n: M.n, Iline: M.Iline, Vratio: M.Vratio, conn: M.conn, dir: M.dir, nPhases: M.nPhases, fedBy: M.fedBy, load: M.load, pe: M.pe, theta: M.theta, tempC: M.tempC, damaged: M.damaged },
        lamps: Object.assign({}, this.lamps), act: Object.assign({}, this.act), damage: this.damage, warnings: this.warnings,
        timers: JSON.parse(JSON.stringify(this.timers))
      };
    }
  }

  global.SimEngine = { Engine, REDES, MOTOR, SSW, FAULTS };
})(typeof window !== 'undefined' ? window : globalThis);
