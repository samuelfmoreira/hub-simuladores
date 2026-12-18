'use strict';
/**
 * O robô i4L como equipamento: alimentação 24/48 VCC, partida do controlador, cadeia de emergência (XFP, XMCP, XUSR),
 * chave Manual/Automático, High Power com pedido + botão piscante (timeout de 10 s), freio de J3/J4,
 * LED do braço, jog e erros com os códigos do manual (seção 5-4).
 */
const C = require('./cinematica');
const K = require('./modelos');
const { Movimento } = require('./movimento');

const ERROS = {                       // códigos e textos do manual I658 (5-4) e das apostilas
  [-606]: '*Robot overheated*', [-643]: '*E-STOP detected by robot*', [-648]: '*Safety System Not Commissioned*',
  [-651]: '*RSC communications failure*', [-670]: '*RSC power failure*', [-924]: '*Front panel HIGH POWER lamp failure*',
  [-1002]: '*Position out of range* Jt', [-1003]: '*Time-out nulling errors* Mtr', [-1006]: '*Soft envelope error* Mtr',
  [-1007]: '*Motor stalled* Mtr', [-1009]: '*Safety System Fault* Code', [-1016]: '*Motor overheating* Mtr',
  [-1018]: '*Motor Amplifier Fault*', [-1021]: '*Duty-cycle exceeded* Mtr', [-1025]: '*Encoder Fault*',
  [-1027]: '*Hard envelope error* Mtr', [-1115]: '*Power system failure* Code',
  [-1200]: '*Fieldbus invalid configuration*', [-1201]: '*Fieldbus connection loss*', [-1202]: '*Fieldbus system initialization fault*', [-1203]: '*Fieldbus data is invalid*',
  [-604]: '*Robot power off*', [-610]: '*Location out of range*', [-400]: '*Aborted*',
};
const T_BRANCO = 1.5, T_AZUL = 4.5, T_PEDIDO = 10;

class Robo {
  constructor(opts = {}) {
    this.log = opts.log || (() => {});
    this.aoErro = opts.aoErro || (() => {});
    this.modeloId = MODELO_OK(opts.modelo) ? opts.modelo : 'i4-350L';
    this.M = K.MODELOS[this.modeloId];
    this.batentes = {};                         // limites de software reduzidos (batentes ajustáveis)
    this.lim = C.limites(this.M, this.batentes);
    this.alim24 = true; this.alim48 = true;
    this.fase = 'ok'; this.tFase = 0;           // off | init (LED branco) | boot (LED azul) | ok
    this.modo = 'auto';                         // chave do Front Panel
    this.estop = { fp: false, pend: false, usr: false, porta: false };
    this.hp = 0; this.tPedido = 0;              // 0 desligado, 1 pedido (lâmpada piscando), 2 ligado
    this.enable = 0;                            // botão de habilitação do T20: 0 solto, 1 meio, 2 apertado até o fim
    this.timeoutSeg = true;                     // "safety timeout" (padrão ligado, 10 s)
    this.calibrado = true;
    this.velMonitor = 50;                       // % (o sistema parte em 50)
    this.tool = C.NULO();
    this.fino = true;
    this.freioSolto = false; this.livre = [false, false, false, false];   // modo Free do T20
    this.apoiado = true;                        // alguém segura o fuso enquanto o freio está solto
    this.carga = 0;                             // kg na ponta (ferramenta + peça)
    this.falha = { lampada: false, bateria: false, quente: false };
    this.ultimoErro = { cod: 0, msg: '' };
    this.erroSistema = false;
    this.t = 0; this.temp = 25;
    this.mov = new Movimento(this);
    this.mov.q = this.M.pronto.slice();
    this.estopAnt = false;
  }
  get manual() { return this.modo === 'manual'; }
  get ligado() { return this.fase === 'ok'; }
  get emEstop() { return this.estop.fp || this.estop.pend || this.estop.usr || (this.modo === 'auto' && this.estop.porta); }
  get q() { return this.mov.q; }
  flange() { return C.direta(this.M, this.mov.q); }
  aqui() { return C.compor(this.flange(), this.tool); }
  righty() { return this.mov.q[1] >= 0; }

  trocaModelo(id) {
    if (!MODELO_OK(id)) return false;
    this.modeloId = id; this.M = K.MODELOS[id]; this.lim = C.limites(this.M, this.batentes);
    this.mov.limpar(); this.mov.q = this.M.pronto.slice(); this.mov._ant = null; this.desligaHP('troca de modelo');
    return true;
  }
  erro(cod, extra, sistema) {
    const msg = (ERROS[cod] || '*Erro*') + (extra != null ? ' ' + extra : '');
    this.ultimoErro = { cod, msg, t: this.t };
    if (sistema) this.erroSistema = true;
    this.log(`${msg} (${cod})`);
    this.aoErro(cod, msg);
    return msg;
  }
  desligaHP(motivo, tempoParada) {
    if (this.hp === 2) this.log(`High Power desligado${motivo ? ': ' + motivo : ''}`);
    this.hp = 0; this.tPedido = 0;
    this.mov.parar(tempoParada || 0.15);
  }
  /** pedido de High Power (ENABLE POWER, botão do ACE, Robot Power do T20) */
  pedeHP() {
    if (!this.ligado) return { ok: false, msg: 'controlador desligado ou iniciando' };
    if (this.hp === 2) return { ok: true, msg: 'High Power já está ligado' };
    if (!this.alim48) { this.erro(-670, null); return { ok: false, msg: 'sem 48 VCC no conector High Power' }; }
    if (this.emEstop) { this.erro(-643); return { ok: false, msg: 'cadeia de emergência aberta' }; }
    if (this.falha.lampada) { this.erro(-924); return { ok: false, msg: 'lâmpada de High Power com defeito (-924)' }; }
    if (this.falha.quente) { this.erro(-606); return { ok: false, msg: 'robô superaquecido (-606)' }; }
    if (this.freioSolto) return { ok: false, msg: 'solte o botão do freio' };
    this.erroSistema = false;
    if (this.manual || this.timeoutSeg) { this.hp = 1; this.tPedido = T_PEDIDO; return { ok: true, msg: this.manual ? 'segure o botão de habilitação do T20 na posição do meio' : 'aperte o botão High Power piscando no Front Panel (10 s)' }; }
    this._liga(); return { ok: true, msg: 'High Power ligado' };
  }
  _liga() { this.hp = 2; this.tPedido = 0; this.mov.limpar(); this.log('High Power ligado: servos energizados, freio solto'); }
  /** botão High Power do Front Panel */
  botaoHP() {
    if (!this.ligado) return;
    if (this.hp === 1 && !this.manual) this._liga();
    else if (this.hp === 2) this.desligaHP('botão do Front Panel');
  }
  /** botão Robot Power do T20: liga (pedido) ou desliga com parada controlada */
  robotPower() { return this.hp === 2 ? (this.desligaHP('Robot Power do T20', 0.3), { ok: true }) : this.pedeHP(); }
  setModo(m) {
    if (m !== 'auto' && m !== 'manual') return;
    if (m === this.modo) return;
    this.modo = m; this.desligaHP('mudança de modo'); this.log(`Front Panel: modo ${m === 'auto' ? 'Automático' : 'Manual'}`);
  }
  setEstop(qual, on) { if (qual in this.estop) this.estop[qual] = !!on; }
  setFreio(on) {
    on = !!on && this.alim24 && this.fase === 'ok';
    if (on && this.hp) this.desligaHP('botão do freio apertado');
    this.freioSolto = on;
  }
  setAlim(qual, on) {
    if (qual === 24) {
      if (on && !this.alim24) { this.alim24 = true; this.fase = 'init'; this.tFase = 0; this.log('24 VCC aplicado: controlador iniciando'); }
      else if (!on && this.alim24) { this.alim24 = false; this.fase = 'off'; this.hp = 0; this.mov.limpar(); this.freioSolto = false; this.log('24 VCC removido: controlador desligado, freio atuado'); }
    } else if (qual === 48) {
      this.alim48 = !!on;
      if (!on && this.hp) { this.erro(-670, null, true); this.desligaHP('sem 48 VCC'); }
    }
  }
  /** jog (T20 ou Robot Jog Control do ACE); null para parar */
  jog(j) {
    if (!j) { this.mov.jog = null; return { ok: true }; }
    if (this.hp !== 2) return { ok: false, msg: 'ligue o High Power' };
    if (this.mov.cur) return { ok: false, msg: 'robô em movimento de programa' };
    this.mov.jog = j; return { ok: true };
  }
  /** empurrar com a mão: J1 e J2 sem freio quando o High Power está desligado; J3 e J4 só com o freio solto */
  mao(i, valor) {
    if (this.livre[i]) { const L = this.lim[i]; this.mov.q[i] = Math.max(L[0], Math.min(L[1], valor)); return { ok: true }; }
    if (this.hp === 2) return { ok: false, msg: 'com High Power ligado os servos seguram o braço' };
    if (i >= 2 && !this.freioSolto) return { ok: false, msg: 'J3 e J4 têm freio: segure o botão de liberação do freio (24 VCC presente)' };
    const L = this.lim[i]; this.mov.q[i] = Math.max(L[0], Math.min(L[1], valor)); return { ok: true };
  }
  passo(dt) {
    this.t += dt;
    if (this.fase === 'init' && (this.tFase += dt) >= T_BRANCO) { this.fase = 'boot'; this.tFase = 0; }
    else if (this.fase === 'boot' && (this.tFase += dt) >= T_AZUL) {
      this.fase = 'ok'; this.calibrado = !this.falha.bateria; this.erroSistema = false; this.velMonitor = 50; this.partiu = true;
      this.log(`eV+ pronto. Robô ${this.M.nome}${this.calibrado ? '' : ' NÃO CALIBRADO (bateria dos encoders)'}`);
    }
    if (this.fase !== 'ok') return;
    const es = this.emEstop;
    if (es && !this.estopAnt) { if (this.hp) { this.erro(-643); this.desligaHP('parada de emergência', 0.12); } }
    this.estopAnt = es;
    if (this.hp === 1) {
      if (es) this.hp = 0;
      else if (this.manual && this.enable === 1) { if ((this.tLiga = (this.tLiga || 0) + dt) > 0.6) { this.tLiga = 0; this._liga(); } }
      else { this.tLiga = 0; if ((this.tPedido -= dt) <= 0) { this.hp = 0; this.log('High Power não confirmado em 10 s (safety timeout)'); } }
    }
    if (this.hp === 2 && this.manual && this.enable !== 1) this.desligaHP('botão de habilitação do T20 solto');
    if (this.hp === 2 && this.falha.quente) { this.erro(-606, null, true); this.desligaHP('superaquecimento'); }
    // freio solto sem servo: J3 desce pelo peso próprio do fuso (mais rápido com carga)
    if (this.freioSolto && this.hp !== 2 && !this.apoiado) {
      const L = this.lim[2]; this.mov.q[2] = Math.min(L[1], this.mov.q[2] + (25 + 20 * this.carga) * dt);
    }
    this.mov.passo(this.hp === 2 || this.mov.parando ? dt : 0);
    if (this.hp !== 2 && !this.mov.parando && (this.mov.cur || this.mov.prox)) this.mov.limpar();
  }
  /** cor do LED do braço (manual 4-5-1): { cor, modo: fixo | respira | pisca, hz } */
  led() {
    if (this.fase === 'off') return { cor: 'apagado', modo: 'fixo', hz: 0 };
    if (this.fase === 'init') return { cor: 'branco', modo: 'fixo', hz: 0 };
    if (this.fase === 'boot') return { cor: 'azul', modo: 'fixo', hz: 0 };
    if (this.erroSistema) return { cor: 'vermelho', modo: 'pisca', hz: 1 };
    if (this.emEstop) return { cor: 'vermelho', modo: 'respira', hz: 0.5 };
    if (this.hp === 2) return { cor: 'verde', modo: 'respira', hz: this.manual ? 0.25 : 1 };
    return { cor: 'azul', modo: 'respira', hz: 0.5 };
  }
  lampadaHP() { return this.falha.lampada ? 0 : this.hp === 2 ? 1 : this.hp === 1 ? 2 : 0; }   // 0 apagada, 1 acesa, 2 piscando
}
function MODELO_OK(id) { return !!K.MODELOS[id]; }
module.exports = { Robo, ERROS };
