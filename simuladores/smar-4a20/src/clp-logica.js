/**
 * LÓGICA DE REFERÊNCIA DO CLP — a mesma lógica é usada em dois lugares:
 *   1. no "CLP virtual" do simulador (modo demonstração, sem rede);
 *   2. em tools/clp-teste.js, um servidor Modbus TCP que faz o papel do CLP para testar a comunicação.
 *
 * É exatamente o que o aluno vai programar no CLP de verdade:
 *   - converter 4–20 mA em unidade de engenharia;
 *   - detectar falha de sinal pela NAMUR NE43 (≤ 3,6 mA ou ≥ 21 mA);
 *   - dois PIDs (nível → LV-104, temperatura → TV-105);
 *   - intertravamentos discretos (LSHH, LSLL, emergência).
 */
'use strict';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Ordem dos sinais — é a mesma ordem dos endereços Modbus (base + índice).
const DI = ['BT_LIGA', 'BT_DESLIGA', 'EMERGENCIA', 'LSHH_101', 'LSLL_101'];           // máquina → CLP
const DO = ['BOMBA_B101', 'AGITADOR_M101', 'LAMP_OPERACAO', 'LAMP_ALARME', 'SIRENE']; // CLP → máquina
const AI = ['LIT-101', 'FIT-102', 'TIT-103', 'ZT-104', 'ZT-105'];                     // máquina → CLP (mA)
const AO = ['FY-104', 'FY-105'];                                                      // CLP → máquina (mA)

/** NAMUR NE43: corrente de falha. */
const sinalEmFalha = mA => mA <= 3.65 || mA >= 20.95;
/** 4–20 mA → engenharia (linear). */
const escala = (mA, min, max) => min + (clamp(mA, 4, 20) - 4) / 16 * (max - min);

class ClpLogica {
  constructor() {
    this.spNivel = 60;     // % do tanque
    this.spTemp = 55;      // °C
    this.reset();
  }

  reset() {
    this.run = false;
    this.iNivel = 0; this.iTemp = 0;
    this.alarme = '';
    this.pv = { nivel: 0, vazao: 0, temp: 0 };
    this.out = { lv: 0, tv: 0 };
  }

  /**
   * Um ciclo de varredura.
   * @param {number} dt segundos
   * @param {{di:Object<string,boolean>, ai:number[]}} e  entradas discretas e analógicas (mA)
   * @returns {{do:Object<string,boolean>, ao:number[]}}  saídas discretas e analógicas (mA)
   */
  passo(dt, e) {
    const di = e.di, [maNivel, maVazao, maTemp] = e.ai;

    // ---- partida / parada (selo)
    if (di.BT_LIGA && !di.EMERGENCIA) this.run = true;
    if (di.BT_DESLIGA || di.EMERGENCIA) this.run = false;

    // ---- escala das analógicas (faixas calibradas nos transmissores)
    const nivel = escala(maNivel, 0, 100);    // %      ← LIT-101 0…2500 mmH2O
    const vazao = escala(maVazao, 0, 20);     // m³/h   ← FIT-102 (raiz quadrada no transmissor)
    const temp = escala(maTemp, 0, 100);      // °C     ← TIT-103 0…100 °C
    this.pv = { nivel, vazao, temp };

    // ---- diagnóstico de malha (NE43)
    const fNivel = sinalEmFalha(maNivel), fTemp = sinalEmFalha(maTemp), fVazao = sinalEmFalha(maVazao);
    this.alarme = di.EMERGENCIA ? 'EMERGÊNCIA'
      : fNivel ? 'FALHA LIT-101' : fTemp ? 'FALHA TIT-103' : fVazao ? 'FALHA FIT-102'
      : di.LSHH_101 ? 'NÍVEL MUITO ALTO (LSHH)' : (this.run && di.LSLL_101) ? 'NÍVEL MUITO BAIXO (LSLL)' : '';

    // ---- PID de nível → LV-104 (ação reversa: nível baixo abre a válvula)
    let lv = 0;
    if (this.run && !fNivel && !di.LSHH_101) {
      const erro = this.spNivel - nivel;
      const kp = 4, ti = 40;
      const p = kp * erro;
      this.iNivel = clamp(this.iNivel + kp * erro * dt / ti, -p, 100 - p);
      this.iNivel = clamp(this.iNivel, -100, 100);
      lv = clamp(p + this.iNivel, 0, 100);
    } else this.iNivel = 0;

    // ---- PID de temperatura → TV-105 (só com serpentina coberta)
    let tv = 0;
    if (this.run && !fTemp && !di.LSLL_101) {
      const erro = this.spTemp - temp;
      const kp = 6, ti = 90;
      const p = kp * erro;
      this.iTemp = clamp(this.iTemp + kp * erro * dt / ti, -p, 100 - p);
      this.iTemp = clamp(this.iTemp, -100, 100);
      tv = clamp(p + this.iTemp, 0, 100);
    } else this.iTemp = 0;
    this.out = { lv, tv };

    // ---- saídas discretas
    const nivelOk = !fNivel && nivel > 15 && !di.LSLL_101;
    return {
      do: {
        BOMBA_B101: this.run && nivelOk,
        AGITADOR_M101: this.run && !fNivel && nivel > 20,
        LAMP_OPERACAO: this.run,
        LAMP_ALARME: !!this.alarme,
        SIRENE: di.LSHH_101 || fNivel || fTemp,
      },
      ao: [4 + 0.16 * lv, 4 + 0.16 * tv],
    };
  }
}

module.exports = { ClpLogica, DI, DO, AI, AO, sinalEmFalha, escala };
