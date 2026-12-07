// ============================================================================
//  processo.js — Forno de pré-aquecimento de carga H-101 (óleo & gás)
// ----------------------------------------------------------------------------
//  Aplicação típica do TR66 (poço de barra usinada, flangeado, à prova de
//  explosão): medir a temperatura de saída de um forno de carga de petróleo.
//
//     carga ──> P-101 ──> FT-101 ──> [ H-101 serpentina ] ──> TT-101 ──> torre
//                                          ▲
//     gás combustível ──> XV-101 ──> TV-101 ──> queimador (BE-101 vê a chama)
//
//  O CLP comanda: bomba, pedido de queimador, reset e abertura da TV-101.
//  O intertravamento de segurança (BMS) é "fiado": existe mesmo sem o CLP,
//  como numa planta real. O CLP só pede e reseta.
// ============================================================================

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Estados do gerenciador de chama (BMS)
const BMS = { PARADO: 0, PURGA: 1, IGNICAO: 2, CHAMA: 3, TRIP: 4 };
const BMS_NOME = ['Parado', 'Purga', 'Ignição', 'Chama acesa', 'TRIP'];
// Causas de trip
const TRIP = { NENHUM: 0, FSL: 1, TSHH: 2, CHAMA: 3, GAS: 4 };
const TRIP_NOME = ['—', 'FSL-101 vazão baixa na serpentina', 'TSHH-101 temperatura muito alta', 'BE-101 falha de chama', 'PSL-102 pressão baixa de gás'];

// ---- Dados de projeto do forno ---------------------------------------------
const P = {
  rho: 850,            // kg/m³  densidade do óleo
  cp: 2.3,             // kJ/(kg·K)
  qMax: 14000,         // kW absorvidos com a TV-101 a 100 % e gás a 2,5 bar
  fogoMin: 0.08,       // fração mínima de fogo (chama piloto + batente da válvula)
  capTermica: 1960,    // kJ/K  inércia da serpentina + óleo (≈ 45 s na vazão nominal)
  uaPerda: 2.0,        // kW/K  perdas para o ambiente
  pGasNominal: 2.5,    // bar
  trechoL: 8.0,        // m  distância da saída do forno até o TT-101
  celulas: 40,         // células do tubo para o tempo morto (transporte)
  vazaoMax: 120,       // m³/h
  fsl: 25,             // m³/h  ajuste do FSL-101
  tshh: 390,           // °C    ajuste do TSHH-101 (termostato independente)
  psl: 0.5,            // bar   ajuste do PSL-102
  tPurga: 15,          // s
  tIgnicao: 4,         // s
  velValvula: 12,      // %/s   velocidade do atuador da TV-101
};

class Processo {
  constructor() {
    // Ajustes do "painel de campo" (o instrutor mexe para criar distúrbios)
    this.campo = {};
    this.campoNominal();
    // Comandos (vêm do CLP ou do modo manual)
    this.cmd = { bomba: false, queimador: false, reset: false, sirene: false, valvula: 0, sp: 0 };
    this.resetAnterior = false;
    this.reiniciar();
  }

  /** Volta o painel de campo para a condição de projeto */
  campoNominal() {
    Object.assign(this.campo, { vazaoDem: 80, tEntrada: 120, pGas: 2.5, tAmb: 25, apagarChama: false });
  }

  reiniciar() {
    const t0 = this.campo.tEntrada;
    this.bombaLigada = false;
    this.tempoBomba = 0;
    this.vazao = 0;                 // m³/h
    this.valvPos = 0;               // % posição real da TV-101
    this.bms = BMS.PARADO;
    this.bmsTempo = 0;
    this.trip = TRIP.NENHUM;
    this.tFsl = 0;
    this.tForno = t0;               // °C saída da serpentina
    this.tubo = new Array(P.celulas).fill(t0);   // trecho até o TT-101
    this.potencia = 0;              // kW
    this.diametro = 0.15;           // m (o simulador atualiza conforme o TR66)
  }

  get velocidade() {                // m/s na tubulação de saída
    const area = (Math.PI * this.diametro * this.diametro) / 4;
    return this.vazao / 3600 / area;
  }

  get tNoSensor() { return this.tubo[P.celulas - 1]; }

  // Permissivos de partida do queimador
  permissivos() {
    return {
      bomba: this.bombaLigada,
      vazao: this.vazao >= P.fsl,
      gas: this.campo.pGas >= P.psl,
      semTrip: this.bms !== BMS.TRIP,
      temperatura: this.tNoSensor < P.tshh,
    };
  }

  passo(dt) {
    const c = this.campo, cmd = this.cmd;

    // ---- Bomba P-101 e vazão ------------------------------------------------
    if (cmd.bomba) { this.tempoBomba += dt; if (this.tempoBomba > 1) this.bombaLigada = true; }
    else { this.tempoBomba = 0; this.bombaLigada = false; }
    const vazaoAlvo = this.bombaLigada ? clamp(c.vazaoDem, 0, P.vazaoMax) : 0;
    this.vazao += (vazaoAlvo - this.vazao) * (1 - Math.exp(-dt / (this.bombaLigada ? 4 : 3)));
    if (this.vazao < 0.05) this.vazao = 0;

    // ---- BMS: sequência e intertravamentos ---------------------------------
    const per = this.permissivos();
    const resetBorda = cmd.reset && !this.resetAnterior;
    this.resetAnterior = cmd.reset;
    this.bmsTempo += dt;
    const ir = (e) => { this.bms = e; this.bmsTempo = 0; };
    const desarmar = (causa) => { this.trip = causa; ir(BMS.TRIP); };

    switch (this.bms) {
      case BMS.PARADO:
        if (cmd.queimador && per.bomba && per.vazao && per.gas && per.temperatura) ir(BMS.PURGA);
        break;
      case BMS.PURGA:
        if (!cmd.queimador) ir(BMS.PARADO);
        else if (!per.vazao || !per.bomba) desarmar(TRIP.FSL);
        else if (this.bmsTempo >= P.tPurga) ir(BMS.IGNICAO);
        break;
      case BMS.IGNICAO:
        if (!cmd.queimador) ir(BMS.PARADO);
        else if (!per.gas) desarmar(TRIP.GAS);
        else if (this.bmsTempo >= P.tIgnicao) {
          if (c.apagarChama) desarmar(TRIP.CHAMA);      // não acendeu
          else ir(BMS.CHAMA);
        }
        break;
      case BMS.CHAMA:
        if (!cmd.queimador) { ir(BMS.PARADO); break; }
        // FSL com retardo de 2 s (evita trip por oscilação)
        this.tFsl = this.vazao < P.fsl ? this.tFsl + dt : 0;
        if (this.tFsl > 2) desarmar(TRIP.FSL);
        else if (this.tForno >= P.tshh) desarmar(TRIP.TSHH);
        else if (c.pGas < P.psl) desarmar(TRIP.GAS);
        else if (c.apagarChama) desarmar(TRIP.CHAMA);
        break;
      case BMS.TRIP:
        // Só rearma com: pedido de queimador retirado + borda de subida no reset
        // + causa do trip já normalizada.
        if (resetBorda && !cmd.queimador && this.tForno < P.tshh - 10) { this.trip = TRIP.NENHUM; ir(BMS.PARADO); }
        break;
    }
    if (this.bms !== BMS.CHAMA) this.tFsl = 0;
    c.apagarChama = false;               // o botão de apagar a chama é um pulso

    // ---- Válvula de controle TV-101 (atuador com velocidade limitada) ------
    // Fora de "chama acesa" a válvula vai para a posição de partida (fechada).
    const alvoValv = this.bms === BMS.CHAMA ? clamp(cmd.valvula, 0, 100) : 0;
    const passoMax = P.velValvula * dt;
    this.valvPos += clamp(alvoValv - this.valvPos, -passoMax, passoMax);

    // ---- Balanço de energia na serpentina -----------------------------------
    //   C·dT/dt = Q_fogo − m·cp·(T − T_entrada) − UA·(T − T_amb)
    const chama = this.bms === BMS.CHAMA;
    const fogo = chama ? Math.max(P.fogoMin, this.valvPos / 100) * Math.sqrt(clamp(c.pGas / P.pGasNominal, 0, 1.6)) : 0;
    this.potencia = fogo * P.qMax;
    const m = (this.vazao / 3600) * P.rho;                       // kg/s
    const dT = (this.potencia - m * P.cp * (this.tForno - c.tEntrada) - P.uaPerda * (this.tForno - c.tAmb)) / P.capTermica;
    this.tForno = clamp(this.tForno + dT * dt, -50, 900);

    // ---- Transporte até o TT-101 (tempo morto = L / velocidade) ------------
    // Escoamento pistonado: cada célula recebe o que vem da anterior.
    const dx = P.trechoL / P.celulas;
    const k = clamp((this.velocidade * dt) / dx, 0, 1);
    for (let i = P.celulas - 1; i > 0; i--) this.tubo[i] += k * (this.tubo[i - 1] - this.tubo[i]);
    this.tubo[0] += k * (this.tForno - this.tubo[0]);
    // tubo parado esfria devagar para o ambiente
    const kPerda = 1 - Math.exp(-dt / 1500);
    for (let i = 0; i < P.celulas; i++) this.tubo[i] += (c.tAmb - this.tubo[i]) * kPerda;
  }

  estado() {
    const per = this.permissivos();
    return {
      vazao: this.vazao, velocidade: this.velocidade, bombaLigada: this.bombaLigada,
      valvPos: this.valvPos, xvAberta: this.bms === BMS.CHAMA || this.bms === BMS.IGNICAO,
      bms: this.bms, bmsNome: BMS_NOME[this.bms], bmsTempo: this.bmsTempo,
      trip: this.trip, tripNome: TRIP_NOME[this.trip],
      chama: this.bms === BMS.CHAMA, piloto: this.bms === BMS.IGNICAO,
      tForno: this.tForno, tNoSensor: this.tNoSensor, potencia: this.potencia,
      fsl: this.vazao < P.fsl, tshh: this.tForno >= P.tshh,
      pronto: per.bomba && per.vazao && per.gas && per.semTrip && per.temperatura,
      permissivos: per,
      tempoMorto: this.velocidade > 0.01 ? P.trechoL / this.velocidade : null,
      campo: { ...this.campo }, cmd: { ...this.cmd },
    };
  }
}

module.exports = { Processo, BMS, BMS_NOME, TRIP, TRIP_NOME, PARAMS: P };
