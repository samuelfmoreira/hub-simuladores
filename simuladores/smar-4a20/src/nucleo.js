/**
 * NÚCLEO — o coração do simulador. É o mesmo código no servidor e nos testes.
 *
 *   comando(c) → { ok, msg }     tudo o que o aluno faz chega por aqui
 *   avancar(dtReal)              anda o tempo em passos FIXOS de 20 ms (determinístico)
 *   retrato()                    o estado inteiro, para a tela
 *
 * Aqui dentro não existe Date.now() nem Math.random(): mesma sequência de comandos, mesmo resultado.
 * O núcleo não conhece rede. Quem fala Modbus é o server.js, por entradasParaClp() e saidasDoClp().
 */
'use strict';
const { Planta, TANQUE } = require('./planta');
const { criarInstrumentos } = require('./instrumentos');
const { ClpLogica, DI, DO, AI, AO } = require('./clp-logica');

const PASSO = 0.02;                                   // s
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

class Nucleo {
  constructor() {
    this.planta = new Planta();
    this.inst = criarInstrumentos();
    this.clp = new ClpLogica();
    this.di = Object.fromEntries(DI.map(n => [n, false]));      // máquina → CLP
    this.dout = Object.fromEntries(DO.map(n => [n, false]));    // CLP → máquina
    this.aiMa = new Array(AI.length).fill(4);                   // máquina → CLP (mA)
    this.aoMa = new Array(AO.length).fill(0);                   // CLP → máquina (mA)
    this.botoes = { BT_LIGA: { v: false, ciclos: 0 }, BT_DESLIGA: { v: false, ciclos: 0 } };
    this.emergencia = false;
    this.acel = 1;                // velocidade do processo
    this.clpVirtual = true;       // CLP virtual (demonstração) habilitado
    this.ladder = false;          // S7-1200 virtual (src/clpv/) no comando
    this.aoPasso = null;          // chamado a cada passo do processo, com dt (é onde o S7-1200 virtual anda)
    this.clpDaRede = false;       // true quando o server.js está conectado a um CLP
    this.rede = { ciclos: 0, ausentes: 0 };
    this.tempo = 0; this.resto = 0; this.tRegime = 0;
    this.mensagens = [];          // o servidor recolhe e manda para o registro de eventos
  }

  log(m) { this.mensagens.push(m); }
  get simulando() { return this.clpVirtual && !this.clpDaRede && !this.ladder; }

  // ---------------------------------------------------------------- comandos
  comando(c) {
    const i = c.tag ? this.inst[c.tag] : null;
    switch (c.tipo) {
      case 'botao':
        if (c.nome === 'EMERGENCIA') { this.emergencia = !!c.valor; this.log(this.emergencia ? 'Emergência ACIONADA.' : 'Emergência rearmada.'); return { ok: true }; }
        if (!this.botoes[c.nome]) return { ok: false, msg: 'botão desconhecido' };
        this.botoes[c.nome].v = !!c.valor; if (c.valor) this.botoes[c.nome].ciclos = 3;      // pulso mínimo garantido
        return { ok: true };
      case 'processo':
        if (c.consumo != null) this.planta.consumo = clamp(Number(c.consumo), 0, 100);
        if (c.pRede != null) this.planta.pRede = clamp(Number(c.pRede), 1, 6);
        if (c.tEntrada != null) this.planta.tEntrada = clamp(Number(c.tEntrada), 5, 40);
        if (c.acel != null) this.acel = clamp(Math.round(Number(c.acel)), 1, 20);
        return { ok: true };
      case 'setpoints':
        if (c.spNivel != null) this.clp.spNivel = clamp(Number(c.spNivel), 10, 90);
        if (c.spTemp != null) this.clp.spTemp = clamp(Number(c.spTemp), 20, 95);
        return { ok: true };
      case 'chave':                                   // chave magnética: 'Z' | 'S' = colocar · null = retirar
        if (!i) return { ok: false, msg: 'TAG' };
        i.colocarChave(c.chave); return { ok: true };
      case 'config': {                                // configurador (equivale ao configurador HART)
        if (!i) return { ok: false, msg: 'TAG' };
        const erro = i.configurarSeguro(c.campo, c.valor);
        if (!erro) this.log(`${c.tag}: ${c.campo} = ${c.valor}`);
        return { ok: !erro, msg: erro || '' };
      }
      case 'falha':
        if (!i) return { ok: false, msg: 'TAG' };
        i.falha = c.falha || null;
        this.log(c.falha ? `Falha injetada em ${c.tag}: ${c.falha}.` : `Falha removida de ${c.tag}.`);
        return { ok: true };
      case 'clp_virtual':
        if (this.clpDaRede && c.ativo) return { ok: false, msg: 'Desconecte do CLP para usar o CLP virtual.' };
        this.clpVirtual = !!c.ativo; this.clp.reset(); if (c.ativo) this.ladder = false;
        if (!c.ativo) this.zerarSaidas();
        this.log(this.clpVirtual ? 'CLP virtual ligado (demonstração).' : 'CLP virtual desligado: aguardando o CLP da rede.');
        return { ok: true };
      case 'ajuste_rapido':
        Object.values(this.inst).forEach(x => x.comissionar());
        this.planta.reset(); this.clp.reset(); this.clp.spNivel = 60; this.clp.spTemp = 55; this.acel = 1; this.emergencia = false;
        if (!this.clpDaRede && !this.ladder) { this.clpVirtual = true; this.clp.run = true; }
        this.log('Ajuste rápido: instrumentos comissionados' + (this.clpDaRede ? '.' : ' e CLP virtual em operação (demonstração).'));
        return { ok: true };
      case 'padrao_fabrica':
        Object.values(this.inst).forEach(x => { x.fabrica(); x.falha = null; });
        this.log('Treinamento: instrumentos no padrão de fábrica. Parametrize cada um (jumper, faixa, função, sensor, auto setup).');
        return { ok: true };
      case 'resetar':
        this.planta.reset(); this.clp.reset(); this.emergencia = false; this.tRegime = 0;
        Object.values(this.inst).forEach(x => { x.falha = null; });
        this.log('Processo reiniciado.');
        return { ok: true };
      default: return { ok: false, msg: `comando desconhecido: ${c.tipo}` };
    }
  }

  zerarSaidas() { this.aoMa.fill(0); DO.forEach(n => { this.dout[n] = false; }); }

  // ---------------------------------------------------------------- ponte com o CLP da rede
  /** O que a máquina manda para o CLP: discretas e correntes (mA). */
  entradasParaClp() { return { di: DI.map(n => !!this.di[n]), aiMa: [...this.aiMa] }; }
  /** O que chegou do CLP. null em uma área = o CLP não tem essa área: fica em zero. */
  saidasDoClp({ bits, aoMa }) {
    DO.forEach((n, k) => { this.dout[n] = bits ? !!bits[k] : false; });
    AO.forEach((_, k) => { this.aoMa[k] = aoMa ? aoMa[k] : 0; });
  }
  /** Chamado pelo servidor quando um ciclo de escrita das coils foi entregue ao CLP. */
  pulsoEntregue() { for (const b of Object.values(this.botoes)) if (b.ciclos > 0) b.ciclos--; }
  conectouClp(sim) { this.clpDaRede = sim; if (sim) { this.clpVirtual = false; this.ladder = false; this.clp.reset(); } else this.zerarSaidas(); }

  // ---------------------------------------------------------------- tempo
  /** Avança o tempo real informado, sempre em passos fixos. */
  avancar(dtReal) {
    this.resto += Math.min(dtReal, 0.5);
    while (this.resto >= PASSO) { this.resto -= PASSO; this.passo(); }
  }

  /** Um passo de 20 ms de tempo real (= acel passos de processo). */
  passo() {
    const { planta, inst, di, dout, aiMa, aoMa } = this;
    this.tempo += PASSO;
    di.BT_LIGA = this.botoes.BT_LIGA.v || this.botoes.BT_LIGA.ciclos > 0;
    di.BT_DESLIGA = this.botoes.BT_DESLIGA.v || this.botoes.BT_DESLIGA.ciclos > 0;
    di.EMERGENCIA = this.emergencia;
    di.LSHH_101 = planta.lshh; di.LSLL_101 = planta.lsll;

    const n = this.acel, dtR = PASSO / n;            // os relógios dos visores e da chave magnética andam em tempo real
    for (let k = 0; k < n; k++) {
      if (this.simulando) { const s = this.clp.passo(PASSO, { di, ai: aiMa }); Object.assign(dout, s.do); aoMa[0] = s.ao[0]; aoMa[1] = s.ao[1]; }
      if (this.aoPasso) this.aoPasso(PASSO);
      inst['FY-104'].step(PASSO, aoMa[0], dtR);
      inst['FY-105'].step(PASSO, aoMa[1], dtR);
      planta.step(PASSO, { x104: inst['FY-104'].pos / 100, x105: inst['FY-105'].pos / 100, bomba: dout.BOMBA_B101, agitador: dout.AGITADOR_M101 });
      inst['LIT-101'].step(PASSO, planta.pressaoFundo, dtR);
      inst['FIT-102'].step(PASSO, planta.dp, dtR);
      inst['TIT-103'].step(PASSO, planta.Tpoco, dtR);
      aiMa[0] = inst['LIT-101'].mA; aiMa[1] = inst['FIT-102'].mA; aiMa[2] = inst['TIT-103'].mA; aiMa[3] = inst['FY-104'].fb; aiMa[4] = inst['FY-105'].fb;
    }
    if (this.simulando || this.ladder) this.pulsoEntregue();
    const regime = dout.LAMP_OPERACAO && !dout.LAMP_ALARME && dout.BOMBA_B101 && planta.h >= 1.0 && planta.h <= 2.0;
    this.tRegime = regime ? Math.min(this.tRegime + PASSO * n, 60) : 0;
  }

  // ---------------------------------------------------------------- missões (conferidas pelo núcleo)
  missoes() {
    const L = this.inst['LIT-101'], F = this.inst['FIT-102'], T = this.inst['TIT-103'], A = this.inst['FY-104'], B = this.inst['FY-105'];
    const faixa = (i, lo, hi, tol) => Math.abs(i.lrv - lo) <= tol && Math.abs(i.urv - hi) <= tol;
    return [
      { t: 'LIT-101: faixa 0…2500 mmH2O', ok: faixa(L, 0, 2500, 15) && L.func === 'LINEAR' },
      { t: 'FIT-102: faixa 0…2500 mmH2O com função SQR', ok: faixa(F, 0, 2500, 15) && F.func === 'SQR' },
      { t: 'TIT-103: faixa 0…100 °C, Pt100 a 3 ou 4 fios', ok: faixa(T, 0, 100, 0.6) && T.fios >= 3 },
      { t: 'FY-104 e FY-105: auto setup (SETUP) feito', ok: A.setupFeito && B.setupFeito },
      { t: 'CLP da rede trocando dados (sem área recusada)', ok: this.clpDaRede && this.rede.ciclos > 10 && this.rede.ausentes === 0 },
      { t: 'Processo em regime por 60 s: nível 1,0…2,0 m, sem alarme', ok: this.tRegime >= 60 },
    ];
  }

  // ---------------------------------------------------------------- estado para a tela e para o disco
  retrato() {
    const c = this.clp;
    return {
      planta: this.planta.instantaneo(),
      inst: Object.fromEntries(Object.entries(this.inst).map(([t, i]) => [t, i.resumo()])),
      di: this.di, do: this.dout, aiMa: this.aiMa, aoMa: this.aoMa, acel: this.acel,
      clp: this.simulando ? { run: c.run, alarme: c.alarme, spNivel: c.spNivel, spTemp: c.spTemp, pv: c.pv, out: c.out } : null,
      missoes: this.missoes(), tRegime: this.tRegime,
    };
  }
  exportar() { return Object.fromEntries(Object.entries(this.inst).map(([t, i]) => [t, i.exportar()])); }
  importar(cfg) { if (cfg) for (const [t, c] of Object.entries(cfg)) this.inst[t]?.importar(c); }
}

module.exports = { Nucleo, PASSO, DI, DO, AI, AO, TANQUE };
