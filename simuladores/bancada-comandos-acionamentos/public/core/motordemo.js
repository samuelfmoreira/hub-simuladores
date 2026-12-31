/* Motor da tela "Campo girante" no modo demonstração: a mesma conta da bancada CFW500, com tensão e frequência escolhidas à mão. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, R3 = Math.sqrt(3), sg = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  // =================================================================== MOTOR (W22 0,75 kW, 4 polos, 220 V em triângulo)
  const PLACA = { modelo: 'W22 IR3 Premium', kw: 0.75, cv: 1, v: 220, vY: 380, i: 2.98, iY: 1.72, rpm: 1725, hz: 60, cos: 0.80, rend: 82.6, fs: 1.25, polos: 4, ipIn: 7.2 };
  const RS = 3.4;                       // ohm por fase (equivalente em estrela): 6,8 ohm medidos entre dois bornes
  const WN = PLACA.rpm * 2 * Math.PI / 60, TN = PLACA.kw * 1000 / WN;   // 180,6 rad/s · 4,15 N·m
  const TMAX = 2.8 * TN, FK = 13.54;    // conjugado máximo e escorregamento (Hz) em que ele ocorre -> 4,15 N·m com 2,5 Hz de escorregamento
  const BP = 1.33, CP = 9;              // barra profunda da gaiola: conjugado de partida de 2,3 x o nominal com tensão plena (sem isso a fórmula de Kloss daria 1,2 x)
  const IM0 = 1.8, CR = 13.08;          // corrente de magnetização e constante da corrente do rotor -> 2,98 A na carga nominal
  const BI = 1.138, CI = 30;            // corrente com escorregamento alto (partida): a gaiola de barra profunda e a saturação das dispersões deixam passar mais corrente -> Ip/In = 7,2 da placa com rotor parado e tensão plena (só pesa na partida direta; perto da nominal não muda nada)
  const EN = PLACA.v / R3 - RS * PLACA.i * 0.85;

  class MotorDemo {
    constructor() { this.placa = PLACA; this.w = 0; this.ang = 0; this.carga = 0.3; this.volante = false; this.travado = false; this.zera(); this.iF = 0; }
    zera() { this.i = 0; this.ia = 0; this.torque = 0; this.pe = 0; this.phi = 0; this.fe = 0; this.fs = 0; }
    get rpm() { return this.w * 60 / (2 * Math.PI); }
    get hzRotor() { return this.w / Math.PI; }               // 4 polos: f = w·(p/2)/(2π)
    /** s = { f (Hz ≥ 0), v (V eficaz fase-fase), seq (+1 horário / -1), fases (0, 2 ou 3), cc (0..1 frenagem CC) } */
    passo(dt, s) {
      const fr = this.hzRotor; let te = 0, i = 0, ia = 0, pe = 0, fluxo = 0, fEst = 0;
      if (s.cc > 0 && s.fases >= 2) {                         // corrente contínua no estator: freia proporcional à velocidade
        i = s.cc * PLACA.v / (2 * RS);
        te = -TN * 0.5 * (i / PLACA.i) ** 2 * Math.tanh(this.w / 12); pe = 2 * RS * i * i;
      } else if (s.fases >= 2 && s.f > 0.05 && s.v > 1) {
        // fluxo: a tensão por fase se divide entre a queda no estator (RS·I) e a f.c.e.m. (proporcional a fluxo × frequência)
        const fe = s.f * s.seq, x = (fe - fr) / FK, gx = Math.abs(x) / Math.sqrt(1 + x * x), vph = s.v / R3, kE = EN / PLACA.hz;
        const sat = (p) => (p <= 1 ? p : p + 5 * (p - 1) ** 2);                // saturação: boost demais vira corrente
        let phi = vph / (0.85 * RS * Math.hypot(IM0, CR * gx) + s.f * kE);
        for (let k = 0; k < 4 && phi > 1; k++) phi = 0.5 * phi + 0.5 * vph / (0.85 * RS * Math.hypot(IM0 * sat(phi) / phi, CR * gx) + s.f * kE);
        const im = IM0 * sat(phi); fluxo = phi; fEst = fe;
        const x4 = x * x * x * x; let ir = phi * CR * gx * (1 + BI * x4 / (CI + x4));
        te = 2 * TMAX * phi * phi * x / (1 + x * x) * (1 + BP * x * x / (CP + x * x));   // Kloss + efeito de barra profunda (só pesa com escorregamento alto: partida)
        if (s.fases === 2) { te *= Math.abs(this.w) < 8 ? 0 : 0.45; ir *= 1.9; }   // falta de fase: não parte, ronca e a corrente sobe
        ia = ir * sg(x); i = Math.sqrt(im * im + ir * ir);
        pe = te * (2 * Math.PI * fe / 2) + 3 * RS * i * i + 25;
      }
      // carga: atrito + freio de bancada (torque constante contra o movimento) + volante de inércia opcional
      const j = 0.0035 + (this.volante ? 0.03 : 0);
      const tFreio = this.travado ? 50 : 0.1 + this.carga * (TN - 0.245);     // carga = 1 -> conjugado nominal no eixo, já com os atritos
      if (Math.abs(this.w) < 0.3 && Math.abs(te) <= tFreio) this.w = 0;
      else {
        const tRes = sg(this.w || te) * tFreio + 0.0008 * this.w;
        const w0 = this.w; this.w += (te - tRes) / j * dt;
        if (w0 !== 0 && sg(w0) !== sg(this.w) && Math.abs(te) <= tFreio) this.w = 0;
      }
      this.ang += this.w * dt;
      this.i = i; this.ia = ia; this.torque = te; this.pe = pe;
      this.phi = fluxo; this.fe = fEst; this.fs = fEst ? fEst - fr : 0;      // fluxo (pu), frequência do estator e de escorregamento (Hz, com sinal): usados na tela do campo girante
    }
  }


  SIM.MotorDemo = MotorDemo; SIM.MOTOR_K = { TN, TMAX, FK, IM0, CR, RS, EN, BP, CP };
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
