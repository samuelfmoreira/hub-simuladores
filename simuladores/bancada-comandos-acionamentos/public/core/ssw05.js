/* Laboratório de Acionamentos - soft-starter WEG SSW-05 Plus de 3 A (manual do produto): rampa de tensão por tiristores, by-pass interno,
 * proteções, LEDs, relés de operação e tensão plena, dip-switches e trimpots. Veio da bancada SSW05 do HUB, agora com o ângulo de disparo. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; const In = 3.0, lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const FALHAS = { OVERCURRENT: ['overcurrent', 0, 'Sobrecorrente em regime: mais de 3 × a corrente ajustada por mais de 1 s.'], PHASE_LOSS: ['phaseloss', 0, 'Falta de fase na entrada ou na saída (ou corrente abaixo de 30 % da ajustada).'], PHASE_SEQ: ['phaseseq', 0, 'Sequência de fase invertida na entrada.'],
    STALL: ['stall', 0, 'Rotor bloqueado: no fim da rampa a corrente ainda era 2 × a ajustada ou mais.'], OVERLOAD: ['overload', 0, 'Sobrecarga do motor (imagem térmica, classe 10).'], INTERNA_2: ['fault', 2, 'Subtensão na eletrônica (A1-A2).'], INTERNA_4: ['fault', 4, 'Sobrecorrente antes do by-pass (2 × In da chave).'],
    INTERNA_5: ['fault', 5, 'Sobrecorrente no relé de by-pass (acima de 2 × In da chave por 1 s).'], INTERNA_6: ['fault', 6, 'Sobrecarga dos tiristores durante a rampa.'] };
  const LEDS = ['overcurrent', 'phaseloss', 'phaseseq', 'stall', 'overload', 'fault', 'run', 'ready'];
  class SSW05 {
    constructor(o = {}) { this.trim = { current: 1, pedestal: 0.3, accel: 5, decel: 0 }; this.dip = [true, true, true, true, true, false]; if (o.salvo) { Object.assign(this.trim, o.salvo.trim); if (o.salvo.dip) this.dip = o.salvo.dip.slice(); } this.aoEvento = o.aoEvento || (() => {});
      this.estado = 'off'; this.elec = false; this.k = 0; this.bypass = false; this.op = false; this.plena = false; this.falha = null; this.th = 0; this.thT = 0; this.tt = { uv: 0, ph: 0, ov: 0, by: 0, d2: 0, f: 0 }; this.t = 0; this.reset = false; this.trava = false; this.ent = { vac: 0, d1: 0, d2: 0, i: 0, faltaIn: true, faltaOut: false, seq: 0 }; this.partida = 0; }
    get In() { return In; }
    paraGravar() { return { trim: this.trim, dip: this.dip }; }
    get vivo() { return this.elec; } get conduz() { return this.elec && (this.estado === 'accel' || this.estado === 'decel'); }
    /** ângulo de disparo (graus) que dá a tensão k numa carga indutiva: só para mostrar; a forma de onda é simulada em osc.js */
    _trip(c) { if (this.falha) return; const f = FALHAS[c]; this.falha = { c, led: f[0], n: f[1], m: f[2], t: this.t }; this.estado = 'fault'; this.k = 0; this.bypass = false; this.tt.f = 0; this.aoEvento(`Falha: ${f[2]}`); }
    _para() { this.estado = 'ready'; this.k = 0; this.bypass = false; }
    _reset(auto) { if (this.conduz || this.estado === 'run') { this.aoEvento('Reset com o motor rodando: os relés de by-pass abriram sob carga. Use o reset só depois de uma falha.'); return this._para(); } if (!this.falha) return; const c = this.falha.c;
      if (c === 'OVERLOAD' && this.th >= 0.9 && !auto) return this.aoEvento('Reset recusado: a imagem térmica do motor ainda está alta.'); if (c === 'PHASE_SEQ' && this.ent.seq < 0) return this.aoEvento('Reset recusado: a sequência de fase continua invertida.'); this.falha = null; this.estado = 'ready'; this.aoEvento('Reset de falha.'); }
    passo(dt, acel = 1) {
      const e = this.ent, tr = this.trim, D = this.dip, T = this.tt, I = e.i, Iaj = tr.current * In, dth = dt * acel; this.t += dt;
      const on = e.vac >= 80 && e.vac <= 264; if (on && !this.elec) { this.elec = true; this.estado = 'ready'; this.falha = null; this.k = 0; this.aoEvento('Soft-starter energizada.'); if (this.th >= 1 && D[4]) this._trip('OVERLOAD'); } else if (!on && this.elec) { this.elec = false; this.estado = 'off'; this.k = 0; this.bypass = false; this.falha = null; }
      const roda = this.conduz || this.estado === 'run', x = I / Iaj, tau = 152 * (roda && x > 1 ? 1 : 2.5); if (D[4]) this.th += ((roda ? x * x : 0) - this.th) / tau * dth; else this.th = 0;
      this.thT = lim(this.thT + ((this.conduz ? (I / In) ** 2 : 0) - this.thT) / (this.conduz ? 85 : 170) * dth, 0, 2);
      if (!this.elec) { this.op = this.plena = false; return; }
      if (e.vac < 90) { T.uv += dt; if (T.uv > 0.5) this._trip('INTERNA_2'); } else T.uv = 0;
      const d1 = e.d1 >= 90; T.d2 = e.d2 >= 90 ? T.d2 + dt : 0; const pr = this.reset || T.d2 >= 0.5; if (pr && !this.trava) { this.trava = true; this._reset(); } else if (!pr) this.trava = false;
      if (e.seq < 0 && !e.faltaIn && D[2]) this._trip('PHASE_SEQ');
      if (this.falha && D[5]) { T.f += dth; const c = this.falha.c; if (c === 'OVERLOAD' || c === 'INTERNA_6') { if (this.th < 0.5 && this.thT < 0.5) this._reset(true); } else if (c !== 'PHASE_SEQ' && T.f > 900) this._reset(true); }
      switch (this.estado) {
        case 'ready': if (d1) { this.estado = 'accel'; this.k = tr.pedestal; this.partida++; this.aoEvento(`Partida: pedestal de ${Math.round(tr.pedestal * 100)} % e rampa de ${tr.accel.toFixed(0)} s.`); } break;
        case 'accel': if (!d1) { this._para(); break; } this.k = Math.min(1, this.k + (1 - tr.pedestal) / Math.max(1, tr.accel) * dt); if (this.k >= 1) { if (D[3] && I >= 2 * Iaj) { this._trip('STALL'); break; } if (I >= 2 * In) { this._trip('INTERNA_4'); break; } this.bypass = true; this.estado = 'run'; this.aoEvento('Tensão plena: o by-pass fechou.'); } break;
        case 'run': if (!d1) { if (tr.decel > 0) { this.estado = 'decel'; this.bypass = false; } else this._para(); } break;
        case 'decel': if (d1) { this.estado = 'accel'; break; } this.k -= 0.7 / Math.max(0.5, tr.decel) * dt; if (this.k <= 0.3) this._para(); break;
      }
      this.op = this.conduz || this.estado === 'run'; this.plena = this.estado === 'run';
      if (D[4] && this.th >= 1) this._trip('OVERLOAD'); if (this.thT >= 1) this._trip('INTERNA_6');
      if (this.op) { if (e.faltaIn || e.faltaOut || (this.estado === 'run' && I < 0.3 * Iaj)) { T.ph += dt; if (T.ph >= 1 && D[1]) this._trip('PHASE_LOSS'); } else T.ph = 0;
        if (this.estado === 'run') { if (I > 3 * Iaj) { T.ov += dt; if (T.ov >= 1 && D[0]) this._trip('OVERCURRENT'); } else T.ov = 0; if (I > 2 * In) { T.by += dt; if (T.by >= 1) this._trip('INTERNA_5'); } else T.by = 0; } } else T.ph = T.ov = T.by = 0;
      if (this.falha) { this.op = this.plena = false; }
    }
    leds() { const L = {}; LEDS.forEach((k) => { L[k] = 0; }); if (!this.elec) return L; const p = this.t % 1 < 0.5 ? 1 : 0; if (this.estado === 'ready' || this.estado === 'run') L.ready = 1; if (this.conduz) L.ready = p; if (this.estado === 'run') L.run = 1;
      if (this.falha) { const n = this.falha.n; if (n) { const ph = (this.t - this.falha.t) % (n * 0.4 + 1.2); L.fault = ph < n * 0.4 && ph % 0.4 < 0.2 ? 1 : 0; } else { L.fault = 1; L[this.falha.led] = 1; } } return L; }
    get texto() { return { off: 'Desligada', ready: 'Pronta', accel: 'Rampa de partida', run: 'Tensão plena', decel: 'Rampa de parada', fault: 'Falha' }[this.estado]; }
  }
  SIM.SSW05 = SSW05; SIM.SSW_LEDS = LEDS; SIM.SSW_FALHAS = FALHAS;
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
