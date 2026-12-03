/*
 * ============================================================================
 *  CONTROLADOR DO UR5e (núcleo do simulador)
 * ============================================================================
 *  - Laço de controle interno a 500 Hz (dt = 2 ms), como o controlador real
 *    ("System update frequency: 500 Hz" — manual do UR5e, especificações).
 *  - Modos do robô (códigos UR, iguais aos do Modbus 258 e EtherNet/IP byte 4):
 *        0 DISCONNECTED   1 CONFIRM_SAFETY   2 BOOTING   3 POWER_OFF
 *        4 POWER_ON       5 IDLE             6 BACKDRIVE 7 RUNNING
 *  - Modos de segurança (Modbus 266 / EtherNet/IP byte 24):
 *        1 NORMAL  2 REDUCED  3 PROTECTIVE_STOP  4 RECOVERY  5 SAFEGUARD_STOP
 *        6 SYSTEM_EMERGENCY_STOP  7 ROBOT_EMERGENCY_STOP  8 VIOLATION  9 FAULT
 *  - Modos das juntas (Modbus 310-315): 239 POWER_OFF, 247 BOOTING,
 *        246 MOTOR_INITIALISATION, 255 IDLE (freios), 253 RUNNING, 238 BACKDRIVE
 * ============================================================================
 */
'use strict';
const EventEmitter = require('events');
const K = require('../public/js/cinematica.js');
const { Programa } = require('./programa.js');
const { Celula } = require('./celula.js');

const DEG = Math.PI / 180;
const DT = 0.002; // 500 Hz

const MODO_ROBO = { DISCONNECTED: 0, CONFIRM_SAFETY: 1, BOOTING: 2, POWER_OFF: 3, POWER_ON: 4, IDLE: 5, BACKDRIVE: 6, RUNNING: 7 };
const MODO_SEG = { NORMAL: 1, REDUCED: 2, PROTECTIVE_STOP: 3, RECOVERY: 4, SAFEGUARD_STOP: 5, SYSTEM_EMERGENCY_STOP: 6, ROBOT_EMERGENCY_STOP: 7, VIOLATION: 8, FAULT: 9 };
const MODO_JUNTA = { SHUTTING_DOWN: 236, BACKDRIVE: 238, POWER_OFF: 239, NOT_RESPONDING: 245, MOTOR_INIT: 246, BOOTING: 247, FAULT: 252, RUNNING: 253, IDLE: 255 };

// Massas e centros de massa dos elos do UR5e (parâmetros dinâmicos publicados pela UR,
// expressos no referencial DH de cada elo). Usados para estimar torque/corrente de gravidade.
const MASSAS = [3.761, 8.058, 2.846, 1.37, 1.3, 0.365];
const CDM = [[0, -0.02561, 0.00193], [0.2125, 0, 0.11336], [0.15, 0, 0.0265], [0, -0.0018, 0.01634], [0, 0.0018, 0.01634], [0, 0, -0.001159]];
const KT = [12.6, 12.6, 12.6, 8.4, 8.4, 8.4];       // Nm/A (aprox. motor x redução 101:1)
const JEF = [2.8, 2.8, 1.0, 0.10, 0.10, 0.03];      // inércia efetiva aprox. (kg·m²)

// Limites de segurança — padrão de fábrica do e-Series (configuração "Normal" e "Reduzida")
function limitesPadrao() {
  return {
    normal:  { potencia: 300, momento: 25, tempoParada: 400, distParada: 500, velFerramenta: 1500, forcaFerramenta: 150, velCotovelo: 1500, forcaCotovelo: 150 },
    reduzido:{ potencia: 200, momento: 10, tempoParada: 300, distParada: 300, velFerramenta: 750,  forcaFerramenta: 120, velCotovelo: 750,  forcaCotovelo: 120 },
    recuperacao: { velJunta: 30, velFerramenta: 250, forca: 100, momento: 10, potencia: 80 }, // tabela do manual (Recovery)
    juntas: { velMax: [191, 191, 191, 191, 191, 191], posMin: [-363, -363, -363, -363, -363, -363], posMax: [363, 363, 363, 363, 363, 363] },
  };
}

// --------------------------------------------------------------------------
//  Perfil trapezoidal de velocidade (posição escalar 0..L)
// --------------------------------------------------------------------------
function perfil(L, v, a) {
  L = Math.abs(L);
  if (L < 1e-12) return { T: 0, s: () => L };
  let ta, tc, vp;
  if (L < (v * v) / a) { ta = Math.sqrt(L / a); vp = a * ta; tc = 0; }
  else { ta = v / a; vp = v; tc = (L - v * ta) / v; }
  const T = 2 * ta + tc;
  return {
    T,
    s(t) {
      if (t <= 0) return 0;
      if (t >= T) return L;
      if (t < ta) return 0.5 * a * t * t;
      if (t < ta + tc) return 0.5 * a * ta * ta + vp * (t - ta);
      const td = T - t;
      return L - 0.5 * a * td * td;
    },
  };
}

class Robo extends EventEmitter {
  constructor(cfg = {}) {
    super();
    this.cfg = cfg;
    this.versao = { maior: 5, menor: 24, texto: 'PolyScope 5.24 (simulado)' };
    this.serial = '20265000001';
    this.inicioMs = Date.now();

    // ---------------- Estado mecânico ----------------
    this.q = [0, -90, 90, -90, -90, 0].map(v => v * DEG);
    this.qd = [0, 0, 0, 0, 0, 0];
    this.qdd = [0, 0, 0, 0, 0, 0];
    this.qSim = this.q.slice();          // braço "fantasma" do modo Simulação
    this.modoSimulacao = false;          // botão "Simulação / Robô real" do rodapé
    this.correntes = [0, 0, 0, 0, 0, 0];
    this.temperaturas = [0, 0, 0, 0, 0, 0].map(() => 26 + Math.random() * 1.5);
    this.tensaoJuntas = [0, 0, 0, 0, 0, 0];
    this.tcpOffset = [0, 0, 0.145, 0, 0, 0];     // TCP "Garra" (instalação)
    this.payload = { massa: 1.2, cog: [0, 0, 0.06] };
    this.montagem = { inclinacao: 0, rotacao: 0 }; // base sobre a mesa
    this.posePrev = null;
    this.velTcp = [0, 0, 0, 0, 0, 0];
    this.forcaTcp = [0, 0, 0, 0, 0, 0];

    // ---------------- Estados ----------------
    this.modoRobo = MODO_ROBO.POWER_OFF;
    this.modoSeg = MODO_SEG.NORMAL;
    this.modosJunta = Array(6).fill(MODO_JUNTA.POWER_OFF);
    this.modoFerramenta = MODO_JUNTA.POWER_OFF;
    this.botaoTeach = false;      // botão de freedrive (traseira do pendant)
    this.botaoPower = false;
    this.emergenciaPendant = false;
    this.emergenciaSistema = false; // entrada de segurança externa
    this.salvaguarda = false;       // entrada de safeguard (ex.: scanner de segurança a laser)
    this.entradaReduzido = false;
    this.paradaProtetivaMsg = null;
    this.operacional = 'manual';    // 'manual' | 'automatico'
    this.controleRemotoHabilitado = true;
    this.remoto = false;            // Local / Remoto
    this.slider = 1.0;              // controle deslizante de velocidade (0..1)
    this.escalaSeg = 1.0;           // redução automática por limites de segurança
    this.limites = limitesPadrao();
    this.recuperacao = false;

    // ---------------- Movimento ----------------
    this.mov = null;
    this.ultimoErroMov = null;

    // ---------------- E/S ----------------
    this.io = {
      di: Array(8).fill(false), do: Array(8).fill(false),
      ci: Array(8).fill(false), co: Array(8).fill(false),
      tdi: [false, false], tdo: [false, false],
      ai: [{ v: 0, dom: 'V' }, { v: 0, dom: 'V' }],          // V ou mA
      ao: [{ v: 0, dom: 'V' }, { v: 0, dom: 'V' }],
      tai: [{ v: 0, dom: 'V' }, { v: 0, dom: 'V' }],
      tensaoFerramenta: 24,
      // Nomes definidos pelo usuário (Instalação > E/S Configuração)
      nomes: {
        di0: 'Sensor_Alimentador', do0: 'Torre_Verde', do1: 'Torre_Amarela', do2: 'Torre_Vermelha', do3: 'Esteira',
        tdo0: 'Fechar_Garra', tdi0: 'Garra_Fechada', tdi1: 'Peca_na_Garra',
        bin0: 'CLP_Iniciar', bin1: 'CLP_Libera_Ciclo', bout0: 'Robo_Ciclo_OK', iout0: 'Contador_Pecas',
      },
      acoesEntrada: {},   // ex.: { ci0: 'iniciar', bin0: 'iniciar' }
      acoesSaida: {},     // ex.: { do0: 'altaExecutando' }
      controleAba: {},    // controle pela aba E/S (padrão: programadores e operadores)
    };
    this._bordas = {};
    this.correnteIO = 0.012;

    // ---------------- Registradores de uso geral (GP) ----------------
    // Entradas: escritas pelo fieldbus (CLP); Saídas: escritas pelo programa.
    this.reg = {
      inBool: Array(128).fill(false), inInt: Array(48).fill(0), inFloat: Array(48).fill(0),
      outBool: Array(128).fill(false), outInt: Array(48).fill(0), outFloat: Array(48).fill(0),
      porta: Array(128).fill(0),  // registradores Modbus 128..255 (read_port_register)
    };

    // Configuração de fieldbus (Instalação > Fieldbus)
    this.fieldbus = {
      eip: { habilitado: true, acaoPerda: 'pausar', status: 'sem conexão', scanners: [] },
      modbusServidor: { habilitado: true },
      permitirExplicito: false, // o UR real só aceita mensagens implícitas (classe 1)
    };

    this.log = [];
    this.popups = [];
    this._idPopup = 1;
    this.programa = new Programa(this);
    this.celula = new Celula(this);
    this.registrar('info', 'Controlador iniciado. Robô desligado — pressione o botão vermelho "Desligado" para inicializar.');
  }

  // ======================================================================
  //  LOG e POP-UPS
  // ======================================================================
  registrar(nivel, msg, origem = 'Controlador') {
    const e = { t: Date.now(), nivel, msg, origem };
    this.log.push(e);
    if (this.log.length > 500) this.log.shift();
    this.emit('log', e);
  }
  popup(tipo, titulo, msg, botoes = ['OK'], acao = null) {
    const p = { id: this._idPopup++, tipo, titulo, msg, botoes, acao };
    this.popups.push(p);
    this.emit('popup', p);
    return p.id;
  }
  respostaPopup(id, botao) {
    const i = this.popups.findIndex(p => p.id === id);
    if (i < 0) return;
    const p = this.popups[i];
    this.popups.splice(i, 1);
    if (p.acao) p.acao(botao);
    this.emit('popupFechado', id);
  }

  // ======================================================================
  //  INICIALIZAÇÃO (tela "Inicializar": LIGAR -> INICIAR)
  // ======================================================================
  podeLigar() { return !this.emergenciaAtiva(); }
  emergenciaAtiva() { return this.emergenciaPendant || this.emergenciaSistema; }

  ligar() {
    if (this.emergenciaAtiva()) { this.registrar('aviso', 'Não é possível ligar: parada de emergência ativa.'); return false; }
    if (this.modoRobo !== MODO_ROBO.POWER_OFF) return false;
    this.modoRobo = MODO_ROBO.BOOTING;
    this.modosJunta.fill(MODO_JUNTA.BOOTING);
    this.registrar('info', 'Ligando o braço robótico...');
    setTimeout(() => {
      if (this.modoRobo !== MODO_ROBO.BOOTING) return;
      this.modoRobo = MODO_ROBO.POWER_ON;
      this.modosJunta.fill(MODO_JUNTA.MOTOR_INIT);
      setTimeout(() => {
        if (this.modoRobo !== MODO_ROBO.POWER_ON) return;
        this.modoRobo = MODO_ROBO.IDLE;
        this.modosJunta.fill(MODO_JUNTA.IDLE);
        this.modoFerramenta = MODO_JUNTA.RUNNING;
        this.registrar('info', 'Braço energizado (Inativo). Freios aplicados — pressione INICIAR para liberar os freios.');
      }, 1400);
    }, 1200);
    return true;
  }
  liberarFreios() {
    if (this.modoRobo !== MODO_ROBO.IDLE) return false;
    if (this.modoSeg === MODO_SEG.PROTECTIVE_STOP) return false;
    this.registrar('info', 'Liberando freios...');
    this.modoRobo = MODO_ROBO.BACKDRIVE;
    this.modosJunta.fill(MODO_JUNTA.BACKDRIVE);
    // pequeno "tranco" característico da liberação dos freios
    this._tranco = 0.35;
    setTimeout(() => {
      if (this.modoRobo !== MODO_ROBO.BACKDRIVE) return;
      this.modoRobo = MODO_ROBO.RUNNING;
      this.modosJunta.fill(MODO_JUNTA.RUNNING);
      this.registrar('info', 'Freios liberados. Robô em modo Normal.');
      this.emit('pronto');
    }, 1300);
    return true;
  }
  desligar() {
    this.programa.parar('Desligamento do braço');
    this.mov = null;
    this.qd.fill(0);
    this.modoRobo = MODO_ROBO.POWER_OFF;
    this.modosJunta.fill(MODO_JUNTA.POWER_OFF);
    this.modoFerramenta = MODO_JUNTA.POWER_OFF;
    this.registrar('info', 'Braço desligado.');
  }
  pronto() { return this.modoRobo === MODO_ROBO.RUNNING && (this.modoSeg === MODO_SEG.NORMAL || this.modoSeg === MODO_SEG.REDUCED || this.modoSeg === MODO_SEG.RECOVERY); }

  // ======================================================================
  //  SEGURANÇA
  // ======================================================================
  setEmergencia(origem, ativo) {
    if (origem === 'pendant') this.emergenciaPendant = ativo; else this.emergenciaSistema = ativo;
    if (ativo) {
      this.modoSeg = origem === 'pendant' ? MODO_SEG.ROBOT_EMERGENCY_STOP : MODO_SEG.SYSTEM_EMERGENCY_STOP;
      this.programa.parar('Parada de emergência', true);
      this.pararMovimento(0.12); // categoria 1: desacelera e depois corta energia
      setTimeout(() => {
        this.mov = null; this.qd.fill(0);
        this.modoRobo = MODO_ROBO.POWER_OFF;
        this.modosJunta.fill(MODO_JUNTA.POWER_OFF);
      }, 150);
      this.registrar('erro', origem === 'pendant' ? 'Parada de emergência do robô (botão do Teach Pendant).' : 'Parada de emergência do sistema (entrada de segurança externa).', 'Segurança');
    } else {
      this.registrar('info', 'Botão de emergência liberado. Pressione "Redefinir" (Reset) para continuar.', 'Segurança');
      if (!this.emergenciaAtiva())
        this.popup('aviso', 'Parada de emergência', 'A parada de emergência foi liberada. Redefina o robô para continuar.', ['Redefinir'], () => this.resetarEmergencia());
    }
  }
  resetarEmergencia() {
    if (this.emergenciaAtiva()) return;
    if (this.modoSeg === MODO_SEG.ROBOT_EMERGENCY_STOP || this.modoSeg === MODO_SEG.SYSTEM_EMERGENCY_STOP) {
      this.modoSeg = this.entradaReduzido ? MODO_SEG.REDUCED : MODO_SEG.NORMAL;
      this.registrar('info', 'Sistema de segurança redefinido. Inicialize o robô novamente.', 'Segurança');
    }
  }
  paradaProtetiva(motivo) {
    if (this.modoSeg === MODO_SEG.PROTECTIVE_STOP || this.emergenciaAtiva()) return;
    this.modoSeg = MODO_SEG.PROTECTIVE_STOP;
    this.paradaProtetivaMsg = motivo;
    this.pararMovimento(0.25);
    this.programa.parar('Parada protetiva', true);
    this.registrar('erro', 'Parada protetiva: ' + motivo, 'Segurança');
    this.popup('erro', 'Parada protetiva', motivo + '\n\nVerifique a situação e libere o robô.', ['Habilitar robô'], () => this.liberarParadaProtetiva());
  }
  liberarParadaProtetiva() {
    if (this.modoSeg !== MODO_SEG.PROTECTIVE_STOP) return;
    this.modoSeg = this.entradaReduzido ? MODO_SEG.REDUCED : MODO_SEG.NORMAL;
    this.paradaProtetivaMsg = null;
    this.forcaTcp.fill(0);
    this.registrar('info', 'Parada protetiva liberada.', 'Segurança');
  }
  setSalvaguarda(ativo) {
    if (this.salvaguarda === ativo) return;
    this.salvaguarda = ativo;
    if (ativo) {
      if (this.emergenciaAtiva()) return;
      this.modoSeg = MODO_SEG.SAFEGUARD_STOP;
      this.pararMovimento(0.25);
      this.programa.pausar('Parada de salvaguarda');
      this.registrar('aviso', 'Parada de salvaguarda (entrada de segurança). Programa pausado.', 'Segurança');
    } else {
      if (this.modoSeg === MODO_SEG.SAFEGUARD_STOP) this.modoSeg = this.entradaReduzido ? MODO_SEG.REDUCED : MODO_SEG.NORMAL;
      this.registrar('info', 'Salvaguarda liberada (redefinição automática). Pressione Executar para retomar.', 'Segurança');
    }
  }
  setReduzido(ativo) {
    this.entradaReduzido = ativo;
    if (this.modoSeg === MODO_SEG.NORMAL && ativo) this.modoSeg = MODO_SEG.REDUCED;
    else if (this.modoSeg === MODO_SEG.REDUCED && !ativo) this.modoSeg = MODO_SEG.NORMAL;
    this.registrar('info', ativo ? 'Modo de segurança REDUZIDO ativado pela entrada.' : 'Modo de segurança NORMAL.', 'Segurança');
  }
  simularColisao() {
    if (!this.pronto()) return;
    this.forcaTcp = [0, 0, 165, 0, 0, 0];
    this.paradaProtetiva('Colisão detectada: força na ferramenta excedeu o limite (150 N).');
  }
  limitesAtivos() {
    if (this.modoSeg === MODO_SEG.RECOVERY) return { velFerramenta: this.limites.recuperacao.velFerramenta, velJunta: this.limites.recuperacao.velJunta };
    const L = this.modoSeg === MODO_SEG.REDUCED ? this.limites.reduzido : this.limites.normal;
    return { velFerramenta: L.velFerramenta, velJunta: Math.min(...this.limites.juntas.velMax), tempoParada: L.tempoParada };
  }

  // ======================================================================
  //  MOVIMENTOS
  // ======================================================================
  _qAlvo() { return this.modoSimulacao && this.mov && this.mov.simulado ? this.qSim : this.q; }

  pararMovimento(tempo = 0.25) {
    // desaceleração até zero (parada categoria 2 / categoria 1)
    const qd = this.mov && this.mov.simulado ? (this._qdSim || [0, 0, 0, 0, 0, 0]) : this.qd.slice();
    const simulado = !!(this.mov && this.mov.simulado);
    const vmax = Math.max(...qd.map(Math.abs));
    if (vmax < 1e-4) { this.mov = null; return; }
    const ac = qd.map(v => v / tempo);
    let t = 0;
    this.mov = {
      tipo: 'parada', simulado, concluido: false,
      passo: (q, dt) => {
        t += dt;
        let ativo = false;
        for (let i = 0; i < 6; i++) {
          if (t <= tempo) { q[i] += (qd[i] - ac[i] * t) * dt; ativo = true; }
        }
        if (!ativo) this.mov.concluido = true;
      },
    };
  }

  // MoveJ: interpolação no espaço das juntas com perfil sincronizado
  moverJ(qAlvo, vel = 60 * DEG, acel = 80 * DEG, opcoes = {}) {
    const simulado = this.modoSimulacao && !opcoes.real;
    const q0 = (simulado ? this.qSim : this.q).slice();
    const dq = qAlvo.map((v, i) => v - q0[i]);
    const L = Math.max(...dq.map(Math.abs));
    const pf = perfil(L, vel, acel);
    let t = 0;
    for (let i = 0; i < 6; i++) {
      if (qAlvo[i] < this.limites.juntas.posMin[i] * DEG || qAlvo[i] > this.limites.juntas.posMax[i] * DEG) {
        this.ultimoErroMov = `Alvo fora do limite de posição da junta ${K.NOMES_JUNTAS[i]}`;
        return null;
      }
    }
    const m = {
      tipo: 'moveJ', simulado, concluido: L < 1e-9, alvo: qAlvo.slice(), segurarParaMover: !!opcoes.segurar,
      passo: (q, dt) => {
        t += dt;
        const s = L > 0 ? pf.s(t) / L : 1;
        for (let i = 0; i < 6; i++) q[i] = q0[i] + dq[i] * s;
        if (t >= pf.T) m.concluido = true;
      },
      desfazer: (dt) => { t -= dt; },
    };
    this.mov = m;
    return m;
  }

  // MoveL: TCP em linha reta (interpolação cartesiana + cinemática inversa a cada 2 ms)
  moverL(poseAlvo, vel = 0.25, acel = 1.2, opcoes = {}) {
    const simulado = this.modoSimulacao && !opcoes.real;
    const qBase = (simulado ? this.qSim : this.q);
    const p0 = K.direta(qBase, this.tcpOffset).pose;
    const dist = Math.hypot(poseAlvo[0] - p0[0], poseAlvo[1] - p0[1], poseAlvo[2] - p0[2]);
    const ang = K.anguloEntre(p0, poseAlvo);
    const pfP = perfil(dist, vel, acel);
    const pfR = perfil(ang, 1.05, 1.4); // rotação da ferramenta limitada a ~60°/s
    const pf = pfP.T >= pfR.T ? { pf: pfP, L: dist } : { pf: pfR, L: ang };
    let t = 0;
    const m = {
      tipo: 'moveL', simulado, concluido: pf.pf.T === 0, alvoPose: poseAlvo.slice(),
      passo: (q, dt) => {
        t += dt;
        const s = pf.L > 0 ? pf.pf.s(t) / pf.L : 1;
        const pose = K.interpolaPose(p0, poseAlvo, s);
        const r = K.inversa(pose, q, this.tcpOffset, { maxIt: 30, tol: 1e-8 });
        if (!r.ok) { m.erro = 'Não foi possível calcular a cinemática inversa (posição inalcançável).'; return; }
        const man = K.manipulabilidade(r.q, this.tcpOffset);
        if (man < 2e-4) { m.erro = 'Movimento linear passa muito perto de uma singularidade.'; return; }
        for (let i = 0; i < 6; i++) q[i] = r.q[i];
        if (t >= pf.pf.T) m.concluido = true;
      },
      desfazer: (dt) => { t -= dt; },
    };
    this.mov = m;
    return m;
  }

  // Jog (aba Mover): botões de "segurar para mover"
  jog(cmd) {
    if (!this.pronto() || this.programa.estado === 'executando' || this.remoto) return;
    if (this.mov && this.mov.tipo !== 'jog') return;
    if (!this.mov) {
      this.mov = { tipo: 'jog', simulado: false, concluido: false, vel: [0, 0, 0, 0, 0, 0], cmd, ultimo: Date.now(), passo: null };
      const m = this.mov;
      m.passo = (q, dt) => {
        const ativo = Date.now() - m.ultimo < 160;
        const fator = this.slider;
        if (m.cmd.tipo === 'junta') {
          const vAlvo = ativo ? m.cmd.dir * 45 * DEG * fator : 0;
          for (let i = 0; i < 6; i++) {
            const alvo = i === m.cmd.idx ? vAlvo : 0;
            const dv = Math.max(-2 * dt, Math.min(2 * dt, alvo - m.vel[i]));
            m.vel[i] += dv;
            const novo = q[i] + m.vel[i] * dt;
            const lmin = this.limites.juntas.posMin[i] * DEG, lmax = this.limites.juntas.posMax[i] * DEG;
            if (novo < lmin || novo > lmax) { m.vel[i] = 0; continue; }
            q[i] = novo;
          }
        } else { // cartesiano: base ou ferramenta
          const linear = m.cmd.eixo < 3;
          const vAlvo = ativo ? m.cmd.dir * (linear ? 0.25 : 0.6) * fator : 0;
          m.vel[0] += Math.max(-(linear ? 1.0 : 2.0) * dt, Math.min((linear ? 1.0 : 2.0) * dt, vAlvo - m.vel[0]));
          if (Math.abs(m.vel[0]) < 1e-6 && !ativo) { m.concluido = true; return; }
          const fk = K.direta(q, this.tcpOffset);
          const d = [0, 0, 0, 0, 0, 0];
          d[m.cmd.eixo] = m.vel[0] * dt;
          let alvo;
          if (m.cmd.ref === 'ferramenta') alvo = K.poseTrans(fk.pose, d);
          else if (linear) { alvo = fk.pose.slice(); alvo[0] += d[0]; alvo[1] += d[1]; alvo[2] += d[2]; }
          else { // rotação em torno do eixo da base, mantendo a posição
            const Rd = K.rotvecParaMat(d[3], d[4], d[5]);
            const Rc = K.rotvecParaMat(fk.pose[3], fk.pose[4], fk.pose[5]);
            const R = [];
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(Rd[i * 3] * Rc[j] + Rd[i * 3 + 1] * Rc[3 + j] + Rd[i * 3 + 2] * Rc[6 + j]);
            const rv = K.matParaRotvec(R);
            alvo = [fk.pose[0], fk.pose[1], fk.pose[2], rv[0], rv[1], rv[2]];
          }
          const r = K.inversa(alvo, q, this.tcpOffset, { maxIt: 20 });
          if (!r.ok || K.manipulabilidade(r.q, this.tcpOffset) < 2e-4) { m.vel[0] = 0; m.bloqueado = 'Singularidade/alcance'; return; }
          for (let i = 0; i < 6; i++) q[i] = r.q[i];
        }
        if (!ativo && m.vel.every(v => Math.abs(v) < 1e-6)) m.concluido = true;
      };
    }
    this.mov.cmd = cmd;
    this.mov.ultimo = Date.now();
  }

  // "Mover robô para posição" com botão AUTO (segurar para mover)
  moverSegurando(qAlvo) {
    if (!this.pronto() || this.programa.estado === 'executando') return;
    if (this.mov && this.mov.tipo === 'moveJ' && this.mov.segurarParaMover && this.mov.alvo.every((v, i) => Math.abs(v - qAlvo[i]) < 1e-6)) {
      this.mov.ultimo = Date.now(); return;
    }
    const m = this.moverJ(qAlvo, 45 * DEG * Math.max(0.1, this.slider), 80 * DEG, { segurar: true, real: true });
    if (m) m.ultimo = Date.now();
  }

  // Freedrive: o braço segue a posição arrastada (pela interface)
  freedrive(ativo) {
    if (ativo && (!this.pronto() || this.programa.estado === 'executando')) return false;
    this.botaoTeach = ativo;
    if (ativo) {
      this.mov = { tipo: 'freedrive', simulado: false, concluido: false, alvo: this.q.slice(), passo: (q, dt) => {
        for (let i = 0; i < 6; i++) {
          const e = this.mov.alvo[i] - q[i];
          const lim = 90 * DEG * dt;
          q[i] += Math.max(-lim, Math.min(lim, e * 0.25));
        }
      } };
    } else if (this.mov && this.mov.tipo === 'freedrive') this.mov = null;
    return true;
  }
  freedriveAlvoJuntas(q) { if (this.mov && this.mov.tipo === 'freedrive') this.mov.alvo = q.slice(); }
  freedriveAlvoTcp(pos) {
    if (!(this.mov && this.mov.tipo === 'freedrive')) return;
    const fk = K.direta(this.mov.alvo, this.tcpOffset);
    const alvo = [pos[0], pos[1], pos[2], fk.pose[3], fk.pose[4], fk.pose[5]];
    const r = K.inversa(alvo, this.mov.alvo, this.tcpOffset, { maxIt: 60 });
    if (r.ok) this.mov.alvo = r.q;
  }

  // ======================================================================
  //  LAÇO DE CONTROLE
  // ======================================================================
  iniciar() {
    let ultimo = process.hrtime.bigint();
    let acum = 0;
    this._timer = setInterval(() => {
      const agora = process.hrtime.bigint();
      acum += Number(agora - ultimo) / 1e9;
      ultimo = agora;
      if (acum > 0.1) acum = 0.1;
      let n = 0;
      while (acum >= DT && n < 60) { this.passo(DT); acum -= DT; n++; }
    }, 4);
  }

  passo(dt) {
    const qAnt = this.q.slice();
    const qdAnt = this.qd.slice();
    const qSimAnt = this.qSim.slice();

    // --- movimento ---
    const podeMover = (this.mov && this.mov.simulado) || (this.modoRobo === MODO_ROBO.RUNNING &&
      ![MODO_SEG.ROBOT_EMERGENCY_STOP, MODO_SEG.SYSTEM_EMERGENCY_STOP].includes(this.modoSeg));
    if (this.mov && podeMover) {
      const m = this.mov;
      const parado = (this.modoSeg === MODO_SEG.PROTECTIVE_STOP || this.modoSeg === MODO_SEG.SAFEGUARD_STOP) && m.tipo !== 'parada';
      if (parado) { this.mov = null; }
      else if (m.segurarParaMover && Date.now() - (m.ultimo || 0) > 200) { this.pararMovimento(0.2); }
      else {
        const alvo = m.simulado ? this.qSim : this.q;
        const copia = alvo.slice();
        // escala de tempo: controle deslizante x escala de segurança
        const ehPrograma = m.tipo === 'moveJ' || m.tipo === 'moveL';
        let k = ehPrograma && !m.segurarParaMover ? this.slider * this.escalaSeg : 1;
        if (ehPrograma && !m.segurarParaMover && this.programa.estado !== 'parado') k *= this.programa.kPausa;
        if (k > 0) {
          m.passo(alvo, dt * k);
          if (m.erro) {
            for (let i = 0; i < 6; i++) alvo[i] = copia[i];
            const e = m.erro; this.mov = null;
            if (!m.simulado) this.paradaProtetiva(e); else this.programa.erroExecucao(e);
          } else if (ehPrograma) {
            // monitoramento de limites: velocidade de junta e do TCP
            const lim = this.limitesAtivos();
            let rj = 0;
            for (let i = 0; i < 6; i++) rj = Math.max(rj, Math.abs(alvo[i] - copia[i]) / dt / (lim.velJunta * DEG));
            const p1 = K.direta(alvo, this.tcpOffset).pose, p0 = K.direta(copia, this.tcpOffset).pose;
            const vt = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) / dt * 1000;
            const rt = vt / (lim.velFerramenta * 0.98);
            const r = Math.max(rj, rt);
            if (r > 1) {
              this.escalaSeg = Math.max(0.05, this.escalaSeg / r);
            } else if (this.escalaSeg < 1) this.escalaSeg = Math.min(1, this.escalaSeg + 0.002);
          }
        }
        if (this.mov === m && m.concluido) this.mov = null;
      }
    } else if (this.mov && !podeMover) {
      this.mov = null;
    }
    if (!this.mov || !(this.mov.tipo === 'moveJ' || this.mov.tipo === 'moveL')) {
      if (this.escalaSeg < 1) this.escalaSeg = Math.min(1, this.escalaSeg + 0.01);
    }

    // "tranco" da liberação de freios
    if (this._tranco > 0) {
      this._tranco -= dt;
      const a = Math.sin(this._tranco * 60) * 0.0004 * this._tranco;
      this.q[1] += a; this.q[2] -= a;
    }

    // --- velocidades/acelerações reais ---
    for (let i = 0; i < 6; i++) {
      const v = (this.q[i] - qAnt[i]) / dt;
      this.qd[i] += (v - this.qd[i]) * 0.5;
      this.qdd[i] = (this.qd[i] - qdAnt[i]) / dt;
    }
    this._qdSim = this.qSim.map((v, i) => (v - qSimAnt[i]) / dt);

    // --- cinemática do TCP ---
    const fk = K.direta(this.q, this.tcpOffset);
    this.fk = fk;
    if (this.posePrev) {
      for (let i = 0; i < 3; i++) this.velTcp[i] += ((fk.pose[i] - this.posePrev[i]) / dt - this.velTcp[i]) * 0.3;
    }
    this.posePrev = fk.pose;

    // --- colisão com a superfície da mesa (z da ponta da ferramenta) ---
    if (this.pronto() && fk.pose[2] < 0.003 && this.mov && this.mov.tipo !== 'freedrive') {
      this.paradaProtetiva('Colisão: a ferramenta tocou a superfície de montagem (Z da ferramenta < 0).');
    }

    // --- modelo elétrico e térmico ---
    this._modeloEletrico(dt);

    // --- programa, E/S e célula ---
    this._cont = (this._cont || 0) + 1;
    if (this._cont % 2 === 0) this.programa.passo(dt * 2);
    if (this._cont % 5 === 0) { this._processarAcoesES(); this.celula.passo(dt * 5); }
  }

  _modeloEletrico(dt) {
    const energizado = this.modoRobo >= MODO_ROBO.POWER_ON;
    const freiosLivres = this.modoRobo === MODO_ROBO.RUNNING || this.modoRobo === MODO_ROBO.BACKDRIVE;
    const tau = this._torqueGravidade();
    let soma = 0;
    for (let i = 0; i < 6; i++) {
      let I = 0;
      if (energizado && freiosLivres) {
        const t = tau[i] + JEF[i] * this.qdd[i] * 0.02 + 1.6 * this.qd[i] + 1.2 * Math.sign(this.qd[i]) * (Math.abs(this.qd[i]) > 1e-3 ? 1 : 0);
        I = t / KT[i] + (Math.random() - 0.5) * 0.02;
      } else if (energizado) I = (Math.random() - 0.5) * 0.01;
      this.correntes[i] += (I - this.correntes[i]) * 0.2;
      soma += Math.abs(this.correntes[i]);
      this.tensaoJuntas[i] = energizado ? 47.6 + (Math.random() - 0.5) * 0.2 : 0;
      const alvoT = 25.5 + (energizado ? 6 : 0) + 1.8 * this.correntes[i] * this.correntes[i] + (freiosLivres ? 3 : 0);
      this.temperaturas[i] += (alvoT - this.temperaturas[i]) * dt / 240; // constante térmica ~4 min
    }
    this.correnteRobo = energizado ? 0.35 + soma * 0.18 + (Math.random() - 0.5) * 0.01 : 0.0;
    const garraI = this.io.tdo[0] ? 0.09 : 0.03;
    this.correnteFerramenta = this.modoFerramenta === MODO_JUNTA.RUNNING && this.io.tensaoFerramenta > 0 ? garraI + (Math.random() - 0.5) * 0.004 : 0;
    this.temperaturaFerramenta = 29 + (energizado ? 4 : 0);
    // força no TCP: ruído do sensor F/T (exatidão 4 N) + peso de carga não declarado
    for (let i = 0; i < 3; i++) this.forcaTcp[i] += ((Math.random() - 0.5) * 1.2 - this.forcaTcp[i]) * (this.modoSeg === MODO_SEG.PROTECTIVE_STOP ? 0.002 : 0.1);
  }

  _torqueGravidade() {
    const fk = this.fk || K.direta(this.q, this.tcpOffset);
    const g = [0, 0, -9.81];
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const F = fk.frames[k + 1];
      const c = CDM[k];
      pts.push({ m: MASSAS[k], p: [F[0] * c[0] + F[1] * c[1] + F[2] * c[2] + F[3], F[4] * c[0] + F[5] * c[1] + F[6] * c[2] + F[7], F[8] * c[0] + F[9] * c[1] + F[10] * c[2] + F[11]], k });
    }
    const Ff = fk.frames[6], c = this.payload.cog;
    const mCarga = this.payload.massa + (this.celula && this.celula.pecaNaGarra ? 0.2 : 0);
    pts.push({ m: mCarga, p: [Ff[0] * c[0] + Ff[1] * c[1] + Ff[2] * c[2] + Ff[3], Ff[4] * c[0] + Ff[5] * c[1] + Ff[6] * c[2] + Ff[7], Ff[8] * c[0] + Ff[9] * c[1] + Ff[10] * c[2] + Ff[11]], k: 5 });
    const tau = [0, 0, 0, 0, 0, 0];
    for (let j = 0; j < 6; j++) {
      const F = fk.frames[j];
      const z = [F[2], F[6], F[10]], o = [F[3], F[7], F[11]];
      for (const pt of pts) {
        if (pt.k < j) continue;
        const r = [pt.p[0] - o[0], pt.p[1] - o[1], pt.p[2] - o[2]];
        const f = [g[0] * pt.m, g[1] * pt.m, g[2] * pt.m];
        const t = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
        tau[j] -= t[0] * z[0] + t[1] * z[1] + t[2] * z[2]; // torque que o motor deve fornecer
      }
    }
    return tau;
  }

  // ======================================================================
  //  E/S: escrita com respeito ao "Controle da aba E/S", ações de E/S
  // ======================================================================
  setSaida(tipo, idx, valor, origem = 'programa') {
    const arr = this.io[tipo];
    if (!arr || idx < 0 || idx >= arr.length) return false;
    if (arr[idx] !== !!valor) {
      arr[idx] = !!valor;
      this.emit('saida', { tipo, idx, valor: !!valor, origem });
    }
    return true;
  }
  setAnalogica(idx, valor, dom) {
    const a = this.io.ao[idx];
    if (!a) return;
    if (dom) a.dom = dom;
    a.v = Math.max(a.dom === 'V' ? 0 : 4, Math.min(a.dom === 'V' ? 10 : 20, valor));
  }

  _processarAcoesES() {
    // Entradas: físicas (di/ci/tdi) e de fieldbus (registradores booleanos de entrada 0-63)
    const fontes = [];
    for (let i = 0; i < 8; i++) { fontes.push(['di' + i, this.io.di[i]]); fontes.push(['ci' + i, this.io.ci[i]]); }
    fontes.push(['tdi0', this.io.tdi[0]], ['tdi1', this.io.tdi[1]]);
    for (let i = 0; i < 64; i++) fontes.push(['bin' + i, this.reg.inBool[i]]);
    for (const [id, v] of fontes) {
      const acao = this.io.acoesEntrada[id];
      const ant = this._bordas[id];
      this._bordas[id] = v;
      if (!acao || acao === 'nenhuma') continue;
      const subida = v && !ant;
      if (acao === 'iniciar' && subida) {
        if (!this.remoto) { this.registrar('aviso', `Ação "Iniciar" pela entrada ${id} ignorada: robô em controle LOCAL (só funciona em Controle Remoto).`); continue; }
        this.programa.executar('entrada ' + id);
      } else if (acao === 'parar' && subida) this.programa.parar('Entrada ' + id);
      else if (acao === 'pausar' && subida) this.programa.pausar('Entrada ' + id);
      else if (acao === 'freedrive') {
        if (v && !ant) this.freedrive(true);
        if (!v && ant) this.freedrive(false);
      }
    }
    // Saídas com ação automática
    const st = this.programa.estado;
    const fora = st !== 'executando';
    const pulso = Math.floor(Date.now() / 500) % 2 === 0;
    for (const [id, acao] of Object.entries(this.io.acoesSaida)) {
      if (!acao || acao === 'nenhuma') continue;
      let v;
      switch (acao) {
        case 'baixaSemExecucao': v = !fora; break;            // Low when not running
        case 'altaSemExecucao': v = fora; break;              // High when not running
        case 'altaExecutando': v = !fora; break;              // High when running, low when stopped
        case 'baixaParadaNaoProgramada': v = !this.programa.terminouNaoProgramado ? undefined : false; break;
        case 'baixaParadaNaoProgramadaSenaoAlta': v = !this.programa.terminouNaoProgramado; break;
        case 'pulsoContinuo': v = st === 'executando' ? pulso : undefined; break;
      }
      if (v === undefined) continue;
      const m = /^(do|co|tdo|bout)(\d+)$/.exec(id);
      if (!m) continue;
      if (m[1] === 'bout') this.reg.outBool[+m[2]] = v;
      else this.setSaida(m[1], +m[2], v, 'acao');
    }
  }

  // ======================================================================
  //  INSTANTÂNEO DE ESTADO (para interface e protocolos)
  // ======================================================================
  tempoMaquina() {
    const ms = Date.now() - this.inicioMs;
    return { ms: ms % 1000, s: Math.floor(ms / 1000) % 60, min: Math.floor(ms / 60000) % 60, h: Math.floor(ms / 3600000) % 24, d: Math.floor(ms / 86400000) };
  }
  bitsStatusRobo() { // PW, PR, TB, PB
    return (this.modoRobo >= MODO_ROBO.POWER_ON ? 1 : 0) | (this.programa.estado === 'executando' ? 2 : 0) | (this.botaoTeach ? 4 : 0) | (this.botaoPower ? 8 : 0);
  }
  bitsStatusSeg() { // NO RD PS RC SS SES RES ES VL FT ST
    const s = this.modoSeg;
    let b = 0;
    if (s === MODO_SEG.NORMAL) b |= 1;
    if (s === MODO_SEG.REDUCED) b |= 2;
    if (s === MODO_SEG.PROTECTIVE_STOP) b |= 4;
    if (s === MODO_SEG.RECOVERY) b |= 8;
    if (s === MODO_SEG.SAFEGUARD_STOP) b |= 16;
    if (this.emergenciaSistema) b |= 32;
    if (this.emergenciaPendant) b |= 64;
    if (this.emergenciaAtiva()) b |= 128;
    if (s === MODO_SEG.VIOLATION) b |= 256;
    if (s === MODO_SEG.FAULT) b |= 512;
    if (b & (4 | 16 | 32 | 64 | 128 | 256 | 512)) b |= 1024;
    return b;
  }
  poseTcp() { return (this.fk || K.direta(this.q, this.tcpOffset)).pose; }

  estado() {
    const pose = this.poseTcp();
    return {
      q: this.q, qd: this.qd, qSim: this.qSim, modoSimulacao: this.modoSimulacao,
      pose, velTcp: this.velTcp, forca: this.forcaTcp,
      correntes: this.correntes, temperaturas: this.temperaturas, tensoes: this.tensaoJuntas,
      correnteRobo: this.correnteRobo || 0, correnteFerramenta: this.correnteFerramenta || 0,
      modoRobo: this.modoRobo, modoSeg: this.modoSeg, modosJunta: this.modosJunta,
      emergenciaPendant: this.emergenciaPendant, emergenciaSistema: this.emergenciaSistema,
      salvaguarda: this.salvaguarda, entradaReduzido: this.entradaReduzido,
      botaoTeach: this.botaoTeach, operacional: this.operacional, remoto: this.remoto,
      controleRemotoHabilitado: this.controleRemotoHabilitado,
      slider: this.slider, escalaSeg: this.escalaSeg,
      movTipo: this.mov ? this.mov.tipo : null, freedriveAtivo: !!(this.mov && this.mov.tipo === 'freedrive'),
      io: { di: this.io.di, do: this.io.do, ci: this.io.ci, co: this.io.co, tdi: this.io.tdi, tdo: this.io.tdo, ai: this.io.ai, ao: this.io.ao, tai: this.io.tai, tensaoFerramenta: this.io.tensaoFerramenta },
      reg: { inBool: this.reg.inBool.slice(0, 64), inInt: this.reg.inInt.slice(0, 24), inFloat: this.reg.inFloat.slice(0, 24), outBool: this.reg.outBool.slice(0, 64), outInt: this.reg.outInt.slice(0, 24), outFloat: this.reg.outFloat.slice(0, 24) },
      programa: this.programa.resumo(),
      celula: this.celula.estado(),
      fieldbus: { eip: this.fieldbus.eip },
      tcpOffset: this.tcpOffset, payload: this.payload,
      t: Date.now(),
    };
  }
}

module.exports = { Robo, MODO_ROBO, MODO_SEG, MODO_JUNTA, DEG, perfil };
