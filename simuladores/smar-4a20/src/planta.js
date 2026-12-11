/**
 * PLANTA — modelo físico do skid de aquecimento de água TQ-101.
 *
 *   Água fria ──FE/FIT-102──LV-104──► TQ-101 ──► B-101 ──► consumo
 *                                      ▲ serpentina de vapor (TV-105)
 *
 * Tudo aqui é FÍSICA: o modelo não sabe nada de 4–20 mA nem de Modbus.
 * Quem transforma as grandezas em corrente são os instrumentos (instrumentos.js).
 */
'use strict';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TANQUE = {
  diametro: 1.0,                      // m
  area: Math.PI * 0.5 ** 2,           // m²
  transbordo: 2.6,                    // m (altura do ladrão)
  lshh: 2.35,                         // m — chave de nível muito alto
  lsll: 0.25,                         // m — chave de nível muito baixo
};
const QIN_MAX = 20;                   // m³/h com LV-104 100 % aberta e rede a 4 bar
const QOUT_MAX = 14;                  // m³/h com consumo em 100 %
const P_VAPOR_MAX = 600;              // kW com TV-105 100 % aberta e serpentina coberta
const DP_MAX = 2500;                  // mmH2O na placa de orifício a QIN_MAX
const CP = 4.186;                     // kJ/(kg·K)
const UA_PERDAS = 0.8;                // kW/K — perdas para o ambiente

/** Densidade da água (kg/m³) em função da temperatura (°C). */
function densidade(T) {
  return 1000 * (1 - ((T + 288.9414) / (508929.2 * (T + 68.12963))) * (T - 3.9863) ** 2);
}

class Planta {
  constructor() { this.reset(); }

  reset() {
    this.h = 1.2;            // nível real (m)
    this.T = 25;             // temperatura real da água (°C)
    this.Tpoco = 25;         // temperatura vista pelo Pt100 dentro do poço (atrasada)
    this.qin = 0;            // vazão de entrada (m³/h)
    this.qout = 0;           // vazão de saída (m³/h)
    this.dp = 0;             // ΔP na placa de orifício (mmH2O)
    this.kw = 0;             // potência térmica do vapor (kW)
    this.transbordo = false;
    this.fervendo = false;
    // perturbações ajustadas pelo operador
    this.consumo = 50;       // % de abertura do consumo
    this.pRede = 4;          // bar — pressão da rede de água
    this.tEntrada = 22;      // °C — água fria
    this.tAmb = 25;          // °C
  }

  /**
   * Avança a física em dt segundos.
   * @param {number} dt
   * @param {{x104:number,x105:number,bomba:boolean,agitador:boolean}} a  aberturas reais (0..1) e motores
   */
  step(dt, a) {
    // ---- hidráulica
    this.qin = QIN_MAX * clamp(a.x104, 0, 1) * Math.sqrt(this.pRede / 4);
    this.qout = (a.bomba && this.h > 0.03) ? QOUT_MAX * this.consumo / 100 : 0;
    this.dp = DP_MAX * (this.qin / QIN_MAX) ** 2;     // ΔP ∝ Q²  → por isso o FIT usa raiz quadrada
    let h = this.h + ((this.qin - this.qout) / 3600 / TANQUE.area) * dt;
    this.transbordo = h > TANQUE.transbordo;
    this.h = clamp(h, 0, TANQUE.transbordo);

    // ---- térmica
    const rho = densidade(this.T);
    const massa = Math.max(rho * TANQUE.area * this.h, 30);          // kg
    const cobertura = clamp((this.h - 0.12) / 0.6, 0, 1);            // serpentina entre 0,12 e 0,72 m
    this.kw = P_VAPOR_MAX * clamp(a.x105, 0, 1) * cobertura * (a.agitador ? 1 : 0.55);
    const mIn = this.qin / 3600 * densidade(this.tEntrada);           // kg/s
    const dT = (mIn * CP * (this.tEntrada - this.T) + this.kw - UA_PERDAS * (this.T - this.tAmb)) / (massa * CP);
    let T = this.T + dT * dt;
    this.fervendo = T >= 99.5 && this.kw > 5;
    this.T = clamp(T, 0, 99.6);

    // ---- poço termométrico: o Pt100 responde com atraso (pior sem agitação)
    const tau = a.agitador ? 8 : 25;
    this.Tpoco += (this.T - this.Tpoco) * (1 - Math.exp(-dt / tau));
  }

  /** Pressão hidrostática no bocal do LIT (mmH2O): depende do nível E da densidade. */
  get pressaoFundo() { return this.h * 1000 * densidade(this.T) / 1000; }
  get lshh() { return this.h >= TANQUE.lshh; }
  get lsll() { return this.h <= TANQUE.lsll; }

  instantaneo() {
    return {
      h: this.h, T: this.T, Tpoco: this.Tpoco, qin: this.qin, qout: this.qout, dp: this.dp, kw: this.kw,
      transbordo: this.transbordo, fervendo: this.fervendo, rho: densidade(this.T),
      consumo: this.consumo, pRede: this.pRede, tEntrada: this.tEntrada,
      lshh: this.lshh, lsll: this.lsll,
    };
  }
}

module.exports = { Planta, TANQUE, QIN_MAX, QOUT_MAX, P_VAPOR_MAX, DP_MAX, densidade };
