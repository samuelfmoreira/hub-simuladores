'use strict';
/**
 * Núcleo do simulador Yaskawa MOTOMAN GP25 + controlador YRC1000 + programming pendant (aplicação de solda a arco).
 *
 * Regras do HUB: determinístico (sem Math.random / Date.now; o tempo vem do passo(dt)), testável no Node,
 * só o que o usuário mudou é gravado (paraGravar).
 *
 * O que segue a documentação da Yaskawa (YRC1000 General Operator's Manual, Operator's Manual for Arc Welding, Concurrent I/O):
 *  - chave de modo TEACH / PLAY / REMOTE; [SERVO ON READY] + enable switch de 3 posições em TEACH; servo direto em PLAY;
 *  - jog pelas teclas de eixo em JOINT, XYZ (coordenadas do robô), TOOL e USER; velocidade manual INCH / LOW / MED / HIGH e [HIGH SPEED];
 *  - ensino de passos MOVJ / MOVL / MOVC ([MOTION TYPE], [INSERT], [MODIFY], [DELETE], [ENTER]); posições gravadas em pulsos;
 *  - conferência com [FWD] / [BWD] e [INTERLOCK]+[TEST START]; playback com [START] / [HOLD], ciclo STEP / 1 CYCLE / AUTO;
 *  - INFORM: DOUT, PULSE, DIN, WAIT, TIMER, JUMP, CALL, RET, PAUSE, SET/INC/DEC/ADD/SUB, ARCON, ARCOF, ARCSET;
 *  - REMOTE: EXTERNAL SERVO ON, EXTERNAL START, EXTERNAL HOLD, ALARM/ERROR RESET, CALL MASTER JOB e as saídas específicas.
 * Alarmes usados (YRC1000 Alarm Codes): 4315 COLLISION DETECT, 4416 PULSE LIMIT, 4414 EXCESSIVE SEGMENT, 4489 DEFECTIVE TAUGHT POINT(CIRC).
 * Aproximações declaradas no guia: velocidades do jog, pulsos por grau, textos das mensagens da linha de mensagens e do processo de solda.
 */
const K = require('./cinematica');
const INF = require('./inform');
const { Celula, CENARIOS, ENTRADAS, SAIDAS, TOCHA, GEO, LIMPEZA } = require('./celula');
const JOBS = require('./jobs');
const { MISSOES } = require('./missoes');
const MR = require('./mapa-rede');

const R = K.ROBO;
const V_TEACH = 250;                                // mm/s: limite do TCP em TEACH (jog e conferência)
const VELMAN = { INCH: { j: 0, c: 0, r: 0 }, LOW: { j: 0.03, c: 18, r: 4 }, MED: { j: 0.10, c: 70, r: 12 }, HIGH: { j: 0.25, c: 180, r: 30 }, MAX: { j: 0.5, c: 250, r: 45 } };
const NIVEIS = ['INCH', 'LOW', 'MED', 'HIGH'];
const INCH = { j: 0.02, c: 0.1, r: 0.02 };          // um toque em INCH: 0,02° por eixo, 0,1 mm cartesiano
const COORDS = ['JOINT', 'XYZ', 'TOOL', 'USER'];
const TAB_VJ = [0.78, 1.56, 3.12, 6.25, 12.5, 25, 50, 100], TAB_V = [66, 138, 276, 558, 1122, 2250, 4500, 9000];   // tabelas de velocidade de play (cm/min)
const SENHAS = { EDITING: '0000000000000000', MANAGEMENT: '9999999999999999' };
const arred = (v, c = 3) => { const k = 10 ** c; return Math.round(v * k) / k; };
const dadoT = (d) => { const o = { nome: String(d.nome || ''), x: +d.x || 0, y: +d.y || 0, z: +d.z || 0, rx: +d.rx || 0, ry: +d.ry || 0, rz: +d.rz || 0, w: +d.w || 0 }; o.f = K.frame(o.x, o.y, o.z, o.rz, o.ry, o.rx); return o; };
const semF = (d) => ({ nome: d.nome, x: d.x, y: d.y, z: d.z, rx: d.rx, ry: d.ry, rz: d.rz, w: d.w });
const posXYZ = (F) => { const p = K.fParaPos(F); return { x: p.x, y: p.y, z: p.z, rx: p.c, ry: p.b, rz: p.a }; };

class Nucleo {
  constructor({ salvos = {}, aoGravar = () => {}, log = () => {} } = {}) {
    this.aoGravar = aoGravar; this.log = log; this.t = 0;
    this.q = R.home.slice();
    this.modo = 'TEACH'; this.seg = 'EDITING';
    this.habil = 0; this.emerg = false; this.emergCel = false; this.portaFechada = true; this.protOk = true;
    this.servoPronto = false; this.servo = false;
    this.coord = 'JOINT'; this.velMan = 'MED'; this.altaVel = false; this.ciclo = 'CYCLE'; this.toolAt = 0; this.userAt = 1;
    this.jog = { teclas: [0, 0, 0, 0, 0, 0], vivo: 0, feito: [0, 0, 0, 0, 0, 0] };
    this.IN = new Array(65).fill(false); this.OT = new Array(65).fill(false); this.pulsos = [];
    this.vars = { B: new Array(100).fill(0), I: new Array(100).fill(0), D: new Array(100).fill(0), R: new Array(100).fill(0) };
    this.alarmes = []; this.historico = []; this.linhaMsg = null; this.dicas = [];
    this.mov = null; this.movAnt = null; this.vTcp = 0;
    this.estado = 'parado'; this.run = null; this.pc = 0; this.pilha = []; this.espera = null; this.noPasso = null; this.vivo = 0; this.ciclos = 0;
    this.holdBot = false; this.extHold = false; this.holdProc = false; this.arcoJob = false; this.arcSet = { ac: 110, avp: 100 }; this.weldOn = false; this.checkRun = false; this.arameDir = 0;
    this.ens = { k: 'MOVJ', vj: 25, v: 558 };
    this.cal = null; this.mem = this.memNova(); this.missoesOk = {};
    this.colidindo = false; this.contCol = 0; this.nCol = 0; this.contAv = 0; this.av = {};
    this.cel = new Celula();
    // rede com o CLP (EtherNet/IP ou Modbus TCP) e modo REMOTE
    this.rede = { clp: new Uint8Array(MR.BYTES_CLP), fonte: null, ant: {} }; this.demo = null;
    this.show = null;                                   // demonstração em um clique (ver showLigar)

    // ferramentas (TOOL 00..15) e coordenadas de usuário (UF 01..08). A 00 é a tocha montada.
    this.tools = []; for (let i = 0; i < 16; i++) this.tools.push(dadoT({}));
    { const p = posXYZ(TOCHA.tcp); this.tools[0] = dadoT(Object.assign({ nome: 'TOCHA MIG', w: 3.2 }, arredPos(p))); }
    this.ufs = []; for (let i = 0; i <= 8; i++) this.ufs.push(dadoT({}));
    this.ufs[1] = dadoT({ nome: 'CARROCERIA', x: GEO.xs, y: -GEO.car.u0, z: GEO.z0, rx: 90, ry: 0, rz: 90 });     // X = comprimento, Y = altura, Z = para fora da lateral
    this.fabTools = JSON.stringify(this.tools.map(semF)); this.fabUfs = JSON.stringify(this.ufs.map(semF));
    // arquivos de condição de solda (ARC START / ARC END CONDITION)
    this.asf = [null]; this.aef = [null]; for (let i = 1; i <= 8; i++) { this.asf.push({ ac: 110, avp: 100, t: 0 }); this.aef.push({ ac: 80, avp: 95, t: 0.2 }); }
    this.asf[1] = { ac: 115, avp: 100, t: 0 }; this.fabArc = JSON.stringify([this.asf, this.aef]);

    this.jobs = {}; for (const j of JOBS.fabrica()) this.jobs[j.nome] = j;
    this.master = 'MASTER'; this.job = 'SOLDA-CARROCERIA'; this.cods = {};
    // ---- o que o usuário gravou
    if (salvos.tools) salvos.tools.forEach((t, i) => { if (t && this.tools[i]) this.tools[i] = dadoT(t); });
    if (salvos.ufs) salvos.ufs.forEach((t, i) => { if (t && this.ufs[i] && i > 0) this.ufs[i] = dadoT(t); });
    if (salvos.jobs) for (const j of salvos.jobs) if (j && j.nome && Array.isArray(j.linhas)) this.jobs[j.nome] = j;
    if (salvos.arc && Array.isArray(salvos.arc[0])) { this.asf = salvos.arc[0]; this.aef = salvos.arc[1]; }
    if (salvos.master && this.jobs[salvos.master]) this.master = salvos.master;
    if (salvos.job && this.jobs[salvos.job]) this.job = salvos.job;
    if (salvos.missoes) this.missoesOk = salvos.missoes;
  }
  memNova() { return { eixos: [0, 0, 0, 0, 0, 0], xyz: [0, 0, 0], tool: 0, user: 0, emergCiclo: 0 }; }

  // ================================================================ mensagens, alarmes e dicas
  /** linha de mensagens do pendant (human interface display area) */
  msg(txt, erro) { this.linhaMsg = { txt, erro: !!erro, t: this.t }; }
  /** alarme: desliga o servo, para tudo e fica na tela até o [RESET] */
  alarme(num, txt, sub) {
    if (this.alarmes.some((a) => a.num === num)) return;
    this.alarmes.push({ num, txt, sub: sub || '' }); this.historico.push({ t: arred(this.t, 1), num, txt, sub: sub || '' }); if (this.historico.length > 60) this.historico.shift();
    this.pararTudo(); this.servo = false; this.servoPronto = false; this.log(`ALARME ${num} ${txt} ${sub || ''}`);
  }
  alarmReset() { if (!this.alarmes.length && !this.holdProc) return { ok: true }; this.alarmes = []; this.holdProc = false; this.cel.arco.falha = ''; this.mem.reset = true; return { ok: true }; }
  dica(txt) { const u = this.dicas[this.dicas.length - 1]; if (u && u.txt === txt && this.t - u.t < 3) return; this.dicas.push({ t: this.t, txt }); if (this.dicas.length > 30) this.dicas.shift(); }

  // ================================================================ passo fixo
  passo(dt) {
    this.t += dt;
    if (this.demo) this.passoDemo(dt);
    this.passoRede();
    this.seguranca();
    if (this.jog.vivo > 0) { this.jog.vivo -= dt; if (this.jog.vivo <= 0) { this.jog.teclas = [0, 0, 0, 0, 0, 0]; this.jog.feito = [0, 0, 0, 0, 0, 0]; this.arameDir = 0; } }
    if (this.run && this.run.segura && this.estado === 'rodando') { this.vivo -= dt; if (this.vivo <= 0) this.soltar(); }
    if (this.linhaMsg && this.t - this.linhaMsg.t > 8) this.linhaMsg = null;
    const qAnt = this.q;
    if (this.estado === 'rodando') this.passoPrograma(dt);
    else if (this.mov && this.mov.manual) this.passoMov(dt);
    else this.passoJog(dt);
    if (this.pulsos.length) this.pulsos = this.pulsos.filter((p) => { if (this.t >= p.ate) { this.OT[p.n] = false; return false; } return true; });
    if (this.arameDir) this.cel.arameJog(this.arameDir, dt, this.altaVel);
    // célula
    const fk = K.direta(this.q);
    const ent = this.cel.passo(dt, this.OT, fk);
    for (const k in ent) this.IN[k] = ent[k];
    if (this.cel.violacao) { this.protOk = false; this.dica(this.cel.violacao); this.log(this.cel.violacao); this.cel.violacao = ''; }      // cortina interrompida sem muting = proteção aberta
    // durante o muting a passagem está sem a cortina: a segurança depende de o robô estar parado
    if (this.cel.emMuting() && this.mov && !this.mov.manual && this.modo !== 'TEACH' && this.protOk) { this.protOk = false; const t = 'Robô em movimento com a cortina da linha em muting (carroceria atravessando): parada de proteção. O job deve esperar a linha parar (IN#(9)) e a carroceria chegar (IN#(1)) antes de se mover.'; this.dica(t); this.log(t); }
    this.IN[6] = this.portaFechada && this.protOk;
    // arco: caiu durante o cordão?
    if (this.arcoJob && this.estado === 'rodando' && !(this.espera && this.espera.arco) && !this.cel.arco.aceso && this.cel.arco.fase !== 'pre' && this.cel.arco.fase !== 'abrindo') this.holdProcesso(this.cel.arco.falha || 'Arco apagou durante o cordão.');
    const tcp = K.fMul(fk, this.tools[this.toolAt].f).p;
    this.vTcp = this.vTcp * 0.9 + 0.1 * (K.norma(K.sub(tcp, this.tcpAnt || tcp)) / dt); this.tcpAnt = tcp;
    while (this.cel.eventos.length) this.dica(this.cel.eventos.shift());
    // colisão (a cada 10 ms; só a ENTRADA em colisão para o robô, para dar para sair de jog)
    if (++this.contCol >= 5) {
      this.contCol = 0; const c = this.cel.colisao(fk, fk);
      if (c && !this.colidindo) {
        let sub = ''; for (let i = 0; i < 6; i++) if (Math.abs(this.q[i] - qAnt[i]) > 1e-9) sub += R.nomes[i];
        this.nCol++; this.cel.colisoes++; this.alarme(4315, 'COLLISION DETECT', `[${sub || 'SLURBT'}]`); this.dica(`Colisão: ${c}. Dê RESET no alarme, ligue o servo e saia com o jog.`);
      }
      this.colidindo = !!c;
    }
    if (++this.contAv >= 250) { this.contAv = 0; this.avaliarMissoes(); }
  }

  // ---------------------------------------------------------------- segurança, modos e servo
  protecao() { return this.portaFechada && this.protOk; }
  seguranca() {
    const estop = this.emerg || this.emergCel;
    if (estop && !this._estop) { this.pararTudo(); this.servoPronto = false; this.msg(this.emerg ? 'Robot is stopped by P.P. emergency stop' : 'Robot is stopped by external emergency stop', true); this.mem.emergCiclo = 1; }
    if (!estop && this._estop) { if (this.mem.emergCiclo === 1) this.mem.emergCiclo = 2; }
    this._estop = estop;
    const auto = this.modo !== 'TEACH', prot = this.protecao();
    if (auto && !prot && (this.servo || this.servoPronto)) { this.pararTudo(); this.servoPronto = false; this.msg('Servo power OFF: safeguarding (safety fence) is open', true); }
    if (this.habil === 2 && this._habil !== 2) this.pararTudo();          // posição de pânico
    this._habil = this.habil;
    const antes = this.servo;
    this.servo = !estop && !this.alarmes.length && this.servoPronto && (auto ? prot : this.habil === 1);
    if (antes && !this.servo) this.pararTudo();
    if (this.servo && !antes) { this.mem.servo = true; if (this.mem.emergCiclo === 2) this.mem.emergCiclo = 3; }
  }
  movendo() { return !!(this.mov && this.mov.v > 0) || !!(this.movAnt && this.movAnt.v > 0); }
  congelar() { if (this.mov) this.mov.v = 0; if (this.movAnt) this.movAnt.v = 0; }
  /** para o job (HOLD): o movimento interrompido é refeito a partir de onde parou no próximo START */
  parar() {
    if (this.estado !== 'rodando') return;
    this.estado = 'parado'; this.congelar();
    if (this.mov && !this.mov.manual) { this.pc = this.mov.linha; this.mov = null; this.movAnt = null; }
    if (this.cel.arco.aceso || this.cel.arco.fase === 'pre' || this.cel.arco.fase === 'abrindo') this.cel.arcoCortar('');
    this.run = null;
  }
  pararTudo() { this.parar(); this.mov = null; this.movAnt = null; this.jog.teclas = [0, 0, 0, 0, 0, 0]; }
  holdProcesso(txt) { this.parar(); this.holdProc = true; this.msg('Arc shortage: welding stopped (HOLD)', true); this.dica(`${txt} O robô entrou em HOLD: corrija a causa, dê RESET e parta de novo (o arco reabre no ponto onde parou).`); this.log(`falha de solda: ${txt}`); this.mem.falhaArco = true; }
  podeMover(quieto) {
    if (this.alarmes.length) { if (!quieto) this.msg('Alarm occurring: reset the alarm', true); return false; }
    if (this.emerg || this.emergCel) { if (!quieto) this.msg('Emergency stop is active', true); return false; }
    if (!this.servo) {
      if (!quieto) { this.msg('Turn on servo power', true);
        this.dica(this.modo === 'TEACH' ? (this.servoPronto ? 'Servo desligado: segure o enable switch (atrás do pendant) na posição do meio.' : 'Servo desligado: aperte [SERVO ON READY] (a lâmpada pisca) e segure o enable switch na posição do meio.') : (this.protecao() ? 'Servo desligado: aperte [SERVO ON READY].' : 'Servo desligado: feche a porta, dê o RESET PROTEÇÃO na coluna de comando e aperte [SERVO ON READY].')); }
      return false;
    }
    return true;
  }
  lampServo() { return this.servo ? 2 : this.servoPronto ? 1 : 0; }      // 0 apagada, 1 piscando, 2 acesa

  // ================================================================ rede com o CLP e modo REMOTE
  redeEscrever(fonte, bytes) { const r = this.rede;
    if (this.demo && fonte !== 'demo') { if (!this.demo.avisou) { this.demo.avisou = true; const t = `Um CLP de verdade começou a escrever por ${fonte === 'eip' ? 'EtherNet/IP' : 'Modbus TCP'}, mas ${this.show ? 'a demonstração' : 'o CLP virtual'} está no comando: os sinais dele são ignorados até você ${this.show ? 'sair da demonstração' : 'desligar o CLP virtual'}.`; this.dica(t); this.log(t); } return; }
    if (r.fonte !== fonte) { r.fonte = fonte; this.log(`CLP comandando por ${fonte === 'eip' ? 'EtherNet/IP' : fonte === 'modbus' ? 'Modbus TCP' : 'CLP virtual da tela'}`); } for (let i = 0; i < MR.BYTES_CLP; i++) r.clp[i] = bytes[i] || 0; }
  /** a rede caiu ou o CLP foi para STOP: estado seguro (sinais do CLP em 0 e o robô em HOLD se estava em REMOTE) */
  redeCaiu(fonte, motivo) { const r = this.rede; if (r.fonte !== fonte) return; r.clp.fill(0); r.fonte = null; this.log(`comunicação com o CLP perdida (${motivo}): sinais zerados, o robô para (estado seguro)`); if (this.modo === 'REMOTE') { if (this.estado === 'rodando') this.parar(); this.dica(`Comunicação com o CLP perdida (${motivo}): o robô parou.`); } }
  clp(nome) { const t = MR.DO_CLP.find((x) => x.n === nome); return MR.lerBits(this.rede.clp, t.bit, t.bits || 1); }
  passoRede() {
    const r = this.rede;
    for (let i = 0; i < 16; i++) this.IN[17 + i] = !!(r.clp[1 + (i >> 3)] & (1 << (i & 7)));       // IG#(3) = número do job, IG#(4) = bits livres
    const v = { son: !!this.clp('Ext_Servo_On'), start: !!this.clp('Ext_Start'), hold: !!this.clp('Ext_Hold'), reset: !!this.clp('Alarm_Reset'), master: !!this.clp('Call_Master_Job') };
    const sobe = (k) => v[k] && !r.ant[k];
    if (this.modo === 'REMOTE') {
      if (sobe('reset')) this.alarmReset();
      if (sobe('son') && !this.emerg && !this.emergCel && this.protecao() && !this.alarmes.length) this.servoPronto = true;
      this.extHold = v.hold; if (v.hold && this.estado === 'rodando') this.parar();
      if (sobe('master') && this.estado !== 'rodando') this.chamarMaster();
      if (sobe('start')) this.start('ext');
    } else this.extHold = false;
    r.ant = v;
  }
  sinais() {
    const estop = this.emerg || this.emergCel, hp = K.fMul(K.direta(this.q), TOCHA.tcp).p, h0 = this.homeTcp || (this.homeTcp = K.fMul(K.direta(R.home), TOCHA.tcp).p);
    return { Running: this.estado === 'rodando', Servo_On: this.servo, Top_Master_Job: this.job === this.master && this.pc <= 1 && !this.pilha.length, Alarm_Occur: this.alarmes.length > 0 || this.holdProc,
      Remote_Sel: this.modo === 'REMOTE', Play_Sel: this.modo === 'PLAY', Teach_Sel: this.modo === 'TEACH', Work_Home: Math.abs(hp[0] - h0[0]) < 60 && Math.abs(hp[1] - h0[1]) < 60 && Math.abs(hp[2] - h0[2]) < 60,
      Hold_Status: this.holdBot || this.extHold || this.holdProc, Estop_Ok: !estop, Protecao_Ok: this.protecao(), Arc_On: this.cel.arco.aceso, Gas_Shortage: !this.cel.gasOk, Wire_Shortage: !this.cel.arameOk, Arc_Shortage: this.holdProc, Rob_Parado: !this.movendo() };
  }
  /** telegrama do robô para o CLP (8 bytes do mapa) */
  redeSaidas() {
    const b = Buffer.alloc(MR.BYTES_ROBO), s = this.sinais();
    for (const t of MR.DO_ROBO) {
      if (t.n === 'Num_Job_Atual') MR.porBits(b, t.bit, 8, s.Running ? this.clp('Num_Job') : 0); else if (t.n === 'Contador_Carrocerias') b.writeInt16LE(this.cel.prontas & 0x7fff, 6);
      else MR.porBits(b, t.bit, 1, (t.cel ? this.IN[t.cel] : t.n in s ? s[t.n] : this.OT[t.bit + 1]) ? 1 : 0);       // Rob_Bit1 (bit 16) = OT#(17)
    }
    return b;
  }
  contador() { return this.cel.prontas; }
  /** CLP virtual da tela: faz a sequência do modo REMOTE que o programa do CLP teria de fazer */
  passoDemo(dt) {
    const d = this.demo, b = new Uint8Array(MR.BYTES_CLP), s = this.sinais(); d.t += dt;
    const por = (nome, val) => { const t = MR.DO_CLP.find((x) => x.n === nome); MR.porBits(b, t.bit, t.bits || 1, val); };
    por('Num_Job', d.num); const pulso = d.t % 0.6 < 0.3 ? 1 : 0, vai = (f) => { d.fase = f; d.t = 0; };
    if (this.modo !== 'REMOTE') d.fase = 0;
    else if (d.fase === 0) vai(1);
    else if (d.fase === 1) { if (!s.Alarm_Occur) vai(2); else if (!s.Gas_Shortage && !s.Wire_Shortage) por('Alarm_Reset', pulso); }   // apaga alarmes (com falta de gás ou de arame, espera alguém resolver)
    else if (d.fase === 2) { if (s.Alarm_Occur) vai(1); else if (s.Servo_On) vai(3); else por('Ext_Servo_On', pulso); }   // liga o servo
    else if (d.fase === 3) { if (!s.Servo_On) vai(1); else if (s.Top_Master_Job || d.retomar) vai(4); else por('Call_Master_Job', pulso); }   // chama o job mestre (se o job parou no meio, não: vai continuar dali)
    else if (d.fase === 4) { if (!s.Servo_On || s.Alarm_Occur) vai(1); else if (s.Running) vai(5); else if ((d.repetir || !d.feito || d.retomar) && !s.Hold_Status) por('Ext_Start', pulso); }   // partida
    else if (d.fase === 5) { if (!s.Servo_On || s.Alarm_Occur) { d.retomar = !s.Top_Master_Job; vai(1); }      // emergência, porta ou falha no meio do job: religa e continua de onde parou (recomeçar do job mestre com a tocha na junta bateria na carroceria)
     else if (s.Hold_Status) d.retomar = true; else if (s.Running) d.retomar = false; else if (d.retomar) por('Ext_Start', pulso); else if (d.t > 0.5) { d.feito = true; vai(3); } }   // espera o fim do job; HOLD no meio: ao soltar, continua de onde parou
    this.redeEscrever('demo', b);
  }

  // ================================================================ demonstração em um clique
  /**
   * Dois caminhos no simulador. Treinamento: o aluno programa o robô, o CLP e a rede. Demonstração: um botão prepara tudo
   * e o CLP virtual comanda a estação sem parar (carroceria entra, é soldada, sai, a próxima entra).
   * Ao entrar, o que é do aluno (jobs, ferramentas, coordenadas, condições de solda, variáveis, progresso das missões) é GUARDADO
   * e a estação roda com os dados de fábrica. Ao sair, tudo volta como estava e a estação recomeça parada, em TEACH.
   */
  showLigar() {
    if (this.show) return { ok: true };
    if (this.rede.fonte === 'eip' || this.rede.fonte === 'modbus') return { ok: false, erro: 'Um CLP de verdade está no comando do robô. Ponha o CLP em STOP (ou desconecte) para ver a demonstração.' };
    this.pararTudo(); this.cal = null;
    const guarda = { jobs: this.jobs, master: this.master, job: this.job, tools: this.tools, ufs: this.ufs, asf: this.asf, aef: this.aef, vars: this.vars, mem: this.mem,
      ciclo: this.ciclo, toolAt: this.toolAt, userAt: this.userAt, checkRun: this.checkRun, weldOn: this.weldOn };
    this.show = { guarda, gravado: this.paraGravar() };
    // dados de fábrica só para a demonstração
    this.jobs = {}; for (const j of JOBS.fabrica()) this.jobs[j.nome] = j; this.cods = {}; this.master = 'MASTER'; this.job = 'MASTER';
    this.tools = JSON.parse(this.fabTools).map(dadoT); this.ufs = JSON.parse(this.fabUfs).map(dadoT); { const a = JSON.parse(this.fabArc); this.asf = a[0]; this.aef = a[1]; }
    this.vars = { B: new Array(100).fill(0), I: new Array(100).fill(0), D: new Array(100).fill(0), R: new Array(100).fill(0) }; this.mem = this.memNova();
    this.ciclo = 'CYCLE'; this.toolAt = 0; this.checkRun = false; this.weldOn = false;
    this.showRepor();
    // célula pronta para o automático e CLP virtual no comando, repetindo o ciclo
    this.emerg = false; this.emergCel = false; this.habil = 0; this.portaFechada = true; this.protOk = true; this.holdBot = false;
    this.modo = 'REMOTE'; this.servoPronto = false;
    this.rede.clp.fill(0); this.rede.ant = {}; this.demo = { num: 1, repetir: true, fase: 0, t: 0, feito: false };
    this.log('demonstração ligada: célula preparada, chave em REMOTE, CLP virtual no comando (Num_Job 1, repetindo)');
    this.dica('Demonstração: a célula foi preparada sozinha (porta fechada, proteção confirmada, chave em REMOTE) e o CLP virtual comanda o robô. Seus jobs e ajustes ficam guardados e voltam quando você sair.');
    return { ok: true };
  }
  /** estação e robô no começo: alarmes apagados, saídas em 0, linha na posição inicial, robô na posição de trabalho */
  showRepor() {
    this.pararTudo(); this.alarmes = []; this.holdProc = false; this.extHold = false; this.OT.fill(false); this.pulsos = []; this.nCol = 0; this.arcoJob = false; this.colidindo = false;
    this.cel.trocar(this.cel.id); this.q = R.home.slice(); this.pc = 0; this.pilha = []; this.espera = null; this.noPasso = null; this.linhaMsg = null; this.av = this.cel.avaliar();
  }
  showDesligar() {
    if (!this.show) return { ok: true };
    const g = this.show.guarda; this.pararTudo(); this.demo = null; this.rede.clp.fill(0); this.rede.fonte = null; this.rede.ant = {};
    this.jobs = g.jobs; this.cods = {}; this.master = g.master; this.job = g.job; this.tools = g.tools; this.ufs = g.ufs; this.asf = g.asf; this.aef = g.aef; this.vars = g.vars; this.mem = g.mem;
    this.ciclo = g.ciclo; this.toolAt = g.toolAt; this.userAt = g.userAt; this.checkRun = g.checkRun; this.weldOn = g.weldOn;
    this.show = null; this.showRepor(); this.modo = 'TEACH'; this.servoPronto = false; this.holdBot = false;
    this.log('demonstração encerrada: dados do aluno de volta, estação reiniciada, chave em TEACH');
    this.dica('Demonstração encerrada. Seus jobs e ajustes voltaram, a estação recomeçou do início e a chave está em TEACH.');
    return { ok: true };
  }
  /** a demonstração parou por causa de algo que a pessoa fez (emergência, porta, cortina, gás...): desfaz e o CLP virtual retoma */
  showNormalizar() {
    if (!this.show) return { ok: false };
    this.emerg = false; this.emergCel = false; this.holdBot = false; this.portaFechada = true; this.cel.gasOk = true; this.cel.arameOk = true;
    if (!this.cel.cortinasLivres()) return { ok: false, erro: 'A cortina de luz ainda está interrompida: espere a passagem ficar livre e aperte de novo.' };
    this.protOk = true; return { ok: true };
  }
  /** durante a demonstração só passam os comandos que mostram a segurança e o processo; o resto pede para sair dela */
  filtroShow(c) {
    const livres = ['show', 'emerg', 'emergCel', 'porta', 'protOk', 'hold', 'alarmReset', 'msgLimpa', 'vivo', 'habil', 'demo'];
    if (livres.includes(c.tipo)) return null;
    if (c.tipo === 'celula' && ['gas', 'arame', 'invadirEnt', 'invadirSai', 'partida'].includes(c.acao)) return null;
    if (c.tipo === 'modo') return { ok: false, erro: 'A demonstração roda com a chave em REMOTE. Para mudar a chave, saia da demonstração.' };
    return { ok: false, erro: 'Demonstração em andamento: para programar, mover o robô ou mexer na estação, saia da demonstração.' };
  }
  /** o que a demonstração está fazendo agora (a tela mostra o texto e escolhe a câmera pela etapa) */
  showEstado() {
    if (!this.show) return null;
    const c = this.cel, d = this.demo || { fase: 0 }, o = { e: 'mov', txt: 'Robô indo para o próximo ponto.', parado: '', cordao: '', prontas: c.prontas, aprovadas: c.aprovadas, retrabalho: c.retrabalho };
    if (this.emerg || this.emergCel) o.parado = 'Emergência apertada: o servo desligou e o arco apagou.';
    else if (!this.portaFechada) o.parado = 'Porta da célula aberta: proteção aberta, servo desligado.';
    else if (!this.protOk) o.parado = c.cortinasLivres() ? 'Proteção aberta: falta o RESET PROTEÇÃO (botão azul da coluna de comando).' : 'Cortina de luz interrompida: proteção aberta.';
    else if (this.holdBot) o.parado = 'HOLD apertado no pendant: o robô espera.';
    else if (this.holdProc || !c.gasOk || !c.arameOk) o.parado = !c.gasOk ? 'Falta de gás de proteção: o arco não abre.' : !c.arameOk ? 'Acabou o arame: o arco não abre.' : 'Falha de arco: o CLP virtual está dando o reset.';
    else if (this.alarmes.length) o.parado = `Alarme ${this.alarmes[0].num} ${this.alarmes[0].txt}.`;
    const A = c.arco, soldando = A.aceso || A.fase === 'pre' || A.fase === 'abrindo' || A.fase === 'cratera';
    if (o.parado) o.e = 'parado';
    else if (c.transf === 'entrando') { o.e = 'entrando'; o.txt = `Carroceria ${c.ativa.id} entrando na estação. A cortina de luz está em muting e o robô espera parado.`; }
    else if (c.transf === 'saindo') { o.e = 'saindo'; o.txt = `Carroceria ${c.ativa.id} soldada saindo para a próxima estação.`; }
    else if (soldando) { const s = c.fTool ? c.sobAPonta(c.fTool) : { tipo: 'nada' }; o.e = 'solda'; if (s.tipo === 'cordao') { o.cordao = s.c.id; o.txt = `Soldando o cordão ${s.c.id}: ${s.c.nome}.`; } else o.txt = 'Abrindo o arco.'; }
    else if (c.limp.ativo) { o.e = 'limpeza'; o.txt = 'Limpeza da tocha: fresa no bocal, antirrespingo e corte do arame.'; }
    else if (this.estado === 'rodando' && this.OT[1] && c.gramp < 0.999) { o.e = 'grampo'; o.txt = 'Fechando os grampos da carroceria.'; }
    else if (this.estado === 'rodando' && !this.OT[1] && c.gramp > 0.001) { o.e = 'grampo'; o.txt = 'Abrindo os grampos: carroceria pronta.'; }
    else if (this.estado === 'rodando' && this.espera && !this.mov) o.txt = 'Robô parado, esperando o sinal da estação (WAIT).';
    else if (this.estado !== 'rodando') { o.e = 'partida'; o.txt = ['CLP virtual esperando a chave em REMOTE.', 'CLP virtual: apagando alarmes (Alarm_Reset).', 'CLP virtual: ligando o servo (Ext_Servo_On).', 'CLP virtual: chamando o job mestre (Call_Master_Job).', 'CLP virtual: dando a partida (Ext_Start, Num_Job = 1).', 'CLP virtual: job mestre rodando.'][d.fase] || ''; }
    return o;
  }

  // ---------------------------------------------------------------- posição atual
  flange() { return K.direta(this.q); }
  tcpF(q = this.q, tool = this.toolAt) { return K.fMul(K.direta(q), this.tools[tool].f); }
  posAtual(tool = this.toolAt) { return posXYZ(this.tcpF(this.q, tool)); }
  posUser(n = this.userAt, tool = this.toolAt) { return posXYZ(K.fMul(K.fInv(this.ufs[n].f), this.tcpF(this.q, tool))); }

  // ================================================================ JOG (TEACH)
  passoJog(dt) {
    const j = this.jog; if (!j.teclas.some((v) => v)) return;
    if (this.modo !== 'TEACH') { this.msg('Cannot operate: set the mode switch to TEACH', true); j.teclas = [0, 0, 0, 0, 0, 0]; return; }
    if (!this.podeMover(false)) { j.teclas = [0, 0, 0, 0, 0, 0]; return; }
    this.noPasso = null;
    const inch = this.velMan === 'INCH', n = VELMAN[this.altaVel && !inch ? 'MAX' : this.velMan];
    let qN = this.q.slice();
    if (this.coord === 'JOINT') {
      for (let i = 0; i < 6; i++) {
        if (!j.teclas[i]) continue;
        let d;
        if (inch) { if (j.feito[i]) continue; j.feito[i] = 1; d = j.teclas[i] * INCH.j; } else d = j.teclas[i] * R.vmax[i] * n.j * dt;
        const v = qN[i] + d;
        if (v < R.lim[i][0] || v > R.lim[i][1]) { this.msg(`Pulse limit (${v > R.lim[i][1] ? 'max' : 'min'}.) [${R.nomes[i]}]`, true); j.teclas = [0, 0, 0, 0, 0, 0]; qN[i] = Math.max(R.lim[i][0], Math.min(R.lim[i][1], v)); break; }
        qN[i] = v;
      }
    } else {
      // cartesiano: X Y Z (mm) e Rx Ry Rz = giro em torno dos eixos do sistema escolhido, com o TCP parado
      const v = [0, 0, 0], w = [0, 0, 0];
      for (let i = 0; i < 6; i++) {
        if (!j.teclas[i]) continue;
        let d;
        if (inch) { if (j.feito[i]) continue; j.feito[i] = 1; d = j.teclas[i] * (i < 3 ? INCH.c : INCH.r); } else d = j.teclas[i] * (i < 3 ? n.c : n.r) * dt;
        if (i < 3) v[i] = d; else w[i - 3] = d;
      }
      const Fw = this.tcpF();
      const Rs = this.coord === 'TOOL' ? Fw.R : this.coord === 'USER' ? this.ufs[this.userAt].f.R : K.I3();
      const dp = K.mv(Rs, v), ang = K.norma(w);
      let Rn = Fw.R; if (ang > 0) Rn = K.mm(K.rotEixo(K.mv(Rs, w), ang * K.D2R), Fw.R);
      const r = K.inversa(K.fMul({ p: K.add(Fw.p, dp), R: Rn }, K.fInv(this.tools[this.toolAt].f)), this.q);
      if (!r.q) { this.msg(r.erro === 'limite' ? `Pulse limit [${R.nomes[r.eixo - 1] || ''}]` : 'Cannot move: out of motion range', true); j.teclas = [0, 0, 0, 0, 0, 0]; return; }
      if (r.q.some((x, i) => Math.abs(x - this.q[i]) > 25)) { this.msg('Cannot move: singular area (B-axis near 0)', true); this.dica('Singularidade: perto de B = 0° o punho precisaria girar rápido demais. Saia com o jog em JOINT (eixo B).'); j.teclas = [0, 0, 0, 0, 0, 0]; return; }
      qN = r.q;
      if (this.coord === 'XYZ') for (let i = 0; i < 3; i++) this.mem.xyz[i] += Math.abs(v[i]);
      if (this.coord === 'TOOL') this.mem.tool += K.norma(v) + ang; if (this.coord === 'USER') this.mem.user += K.norma(v);
    }
    // limite de 250 mm/s no TCP também no jog por eixo
    const ft = this.tools[this.toolAt].f, p0 = K.fMul(K.direta(this.q), ft).p, p1 = K.fMul(K.direta(qN), ft).p, vel = K.norma(K.sub(p1, p0)) / dt;
    if (!inch && vel > V_TEACH * 1.001) { const f = V_TEACH / vel; qN = qN.map((x, i) => this.q[i] + (x - this.q[i]) * f); }
    if (this.coord === 'JOINT') for (let i = 0; i < 6; i++) this.mem.eixos[i] += Math.abs(qN[i] - this.q[i]);
    this.q = qN;
  }

  // ================================================================ movimentos (MOVJ / MOVL / MOVC)
  /** planeja um movimento a partir dos eixos q0.  d: { q } (MOVJ) ou { F: frame do TCP } (MOVL), { circ, ... } (MOVC); vel em % ou mm/s */
  planejar(tipo, q0, d) {
    const m = { tipo, q0: q0.slice(), u: 0, v: 0, cont: !!d.cont, linha: d.linha, tool: d.tool, manual: !!d.manual, lento: !!d.lento, qUlt: q0.slice(), acel: 1 / 0.25 };
    const ft = this.tools[d.tool].f;
    if (tipo === 'ptp') {
      m.q1 = d.q.slice(); let T = 0;
      for (let i = 0; i < 6; i++) T = Math.max(T, Math.abs(m.q1[i] - m.q0[i]) / (R.vmax[i] * d.vel / 100));
      m.T = T;
    } else {
      m.ft = ft; m.T0 = K.fMul(K.direta(q0), ft); m.T1 = d.F;
      if (tipo === 'circ') { m.circ = d.circ; m.a0 = d.a0; m.a1 = d.a1; m.len = d.circ.raio * Math.abs(d.a1 - d.a0); }
      else m.len = K.norma(K.sub(m.T1.p, m.T0.p));
      m.T = Math.max(m.len / d.vel, K.anguloEntre(m.T0.R, m.T1.R) / 180);
      const r = K.inversa(K.fMul(m.T1, K.fInv(ft)), d.qAlvo || q0); m.q1 = r.q || null; m.fimErro = r.q ? null : r;
    }
    return m;
  }
  eixosEm(m, u) {
    const s = m.T > 1e-9 ? Math.min(1, u / m.T) : 1;
    if (m.tipo === 'ptp') return m.q0.map((v, i) => v + (m.q1[i] - v) * s);
    let p;
    if (m.tipo === 'circ') { const c = m.circ; p = K.add(c.c, K.mv(K.rotEixo(c.n, m.a0 + (m.a1 - m.a0) * s), c.r0)); }
    else p = K.add(m.T0.p, K.esc(K.sub(m.T1.p, m.T0.p), s));
    const r = K.inversa(K.fMul({ p, R: K.slerp(m.T0.R, m.T1.R, s) }, K.fInv(m.ft)), m.qUlt);
    if (!r.q) { m.erro = r; return m.qUlt; }
    if (r.q.some((x, i) => Math.abs(x - m.qUlt[i]) > 30)) { m.erro = { erro: 'sing' }; return m.qUlt; }
    m.qUlt = r.q; return r.q;
  }
  avancar(m, dt, vAlvo) {
    const resta = m.T - m.u, vLim = Math.min(vAlvo, Math.sqrt(2 * m.acel * Math.max(resta, 0)) + 1e-4);
    m.freando = vLim < vAlvo;
    m.v = m.v < vLim ? Math.min(vLim, m.v + m.acel * dt) : Math.max(vLim, m.v - m.acel * dt);
    return Math.min(resta, m.v * dt);
  }
  /** avança os movimentos ativos; devolve true quando o movimento atual terminou */
  passoMov(dt) {
    const m = this.mov; if (!m) return true;
    let du = this.avancar(m, dt, 1), duA = this.movAnt ? this.avancar(this.movAnt, dt, 1) : 0;
    const calc = (k) => {
      const q = this.eixosEm(m, m.u + du * k);
      if (!this.movAnt) return q;
      const qa = this.eixosEm(this.movAnt, this.movAnt.u + duA * k);
      return q.map((v, i) => v + qa[i] - m.q0[i]);                          // sobreposição: arredonda o canto (PL > 0)
    };
    let qN = calc(1);
    const ft = this.tools[m.tool].f, vel = K.norma(K.sub(K.fMul(K.direta(qN), ft).p, K.fMul(K.direta(this.q), ft).p)) / dt;
    const vmax = this.modo === 'TEACH' || m.lento ? V_TEACH : Infinity;
    if (vel > vmax * 1.001) { const k = vmax / vel; qN = calc(k); du *= k; duA *= k; m.v = du / dt; if (this.movAnt) this.movAnt.v = duA / dt; }
    const err = m.erro || (this.movAnt && this.movAnt.erro);
    if (err) {
      m.erro = null; if (this.movAnt) this.movAnt.erro = null; this.mov = null; this.movAnt = null;
      if (err.erro === 'sing') { this.alarme(4414, 'EXCESSIVE SEGMENT (LOW/HIGH)', '[RBT]'); this.dica('O movimento linear passa por uma singularidade (eixo B perto de 0°). Mude a orientação do ponto ou use MOVJ neste trecho.'); }
      else this.erroIK(err);
      return false;
    }
    if (!R.lim.every((l, i) => qN[i] >= l[0] - 1e-6 && qN[i] <= l[1] + 1e-6)) {
      const i = qN.findIndex((v, k) => v < R.lim[k][0] - 1e-6 || v > R.lim[k][1] + 1e-6);
      this.mov = null; this.movAnt = null; this.alarme(4416, `PULSE LIMIT (${qN[i] > R.lim[i][1] ? 'MAX' : 'MIN'}.)`, `[${R.nomes[i]}]`); return false;
    }
    this.q = qN; m.u += du;
    if (this.movAnt) { this.movAnt.u += duA; if (this.movAnt.u >= this.movAnt.T - 1e-9) this.movAnt = null; }
    if (m.u >= m.T - 1e-9 && !this.movAnt) { this.q = this.eixosEm(m, m.T); if (m.tipo !== 'ptp' && m.q1) this.q = m.q1.slice(); this.mov = null; return true; }
    return false;
  }
  erroIK(r) { if (r.erro === 'limite') this.alarme(4416, 'PULSE LIMIT (MIN./MAX.)', `[${R.nomes[r.eixo - 1] || ''}]`); else { this.alarme(4416, 'PULSE LIMIT (MIN./MAX.)', '[SLU]'); this.dica('O ponto está fora do alcance do robô.'); } }

  // ================================================================ jobs e execução
  codDe(nome) { return this.cods[nome] || (this.cods[nome] = INF.compilarJob(this.jobs[nome])); }
  selecionar(nome) {
    if (!this.jobs[nome]) return { ok: false, erro: 'Job não existe.' };
    if (this.estado === 'rodando') return { ok: false, erro: 'Pare o job (HOLD) antes de selecionar outro.' };
    this.job = nome; this.pc = 0; this.pilha = []; this.espera = null; this.noPasso = null; this.mov = null; this.movAnt = null; this.arcoJob = false; this.gravar();
    return { ok: true };
  }
  chamarMaster() { if (!this.jobs[this.master]) { this.msg('Master job is not registered', true); return { ok: false }; } this.job = this.master; this.pc = 0; this.pilha = []; this.espera = null; this.noPasso = null; this.arcoJob = false; return { ok: true }; }
  arcoLiberado() { return this.modo === 'TEACH' ? this.weldOn : !this.checkRun && !this.clp('Proibir_Solda'); }

  /** partida: 'play' (botão START), 'ext' (EXTERNAL START), 'test' ([INTERLOCK]+[TEST START], segurado), 'fwd' / 'bwd' (segurados) */
  start(tipo, op = {}) {
    if (this.estado === 'rodando') return { ok: true };
    const job = this.jobs[this.job]; if (!job) { this.msg('No job is selected', true); return { ok: false }; }
    if (tipo === 'play' && this.modo !== 'PLAY') { this.msg(this.modo === 'REMOTE' ? 'Cannot start: remote mode (external start only)' : 'Cannot start in TEACH mode: use [INTERLOCK]+[TEST START] or [FWD]', true); if (this.modo === 'REMOTE') this.dica('Em REMOTE quem dá a partida é o CLP (Ext_Start). Abra "Rede" para ver os sinais ou ligar o CLP virtual.'); return { ok: false }; }
    if (tipo === 'ext' && this.modo !== 'REMOTE') return { ok: false };
    if ((tipo === 'test' || tipo === 'fwd' || tipo === 'bwd') && this.modo !== 'TEACH') { this.msg('Cannot operate: set the mode switch to TEACH', true); return { ok: false }; }
    if (this.holdBot || this.extHold) { this.msg('Cannot start: HOLD is ON', true); return { ok: false }; }
    if (this.holdProc) { this.msg('Cannot start: reset the welding error', true); this.dica('Há uma falha do processo de solda: dê RESET (tela de alarme / CANCEL ou Alarm_Reset do CLP) antes do START.'); return { ok: false }; }
    if (!this.podeMover(false)) return { ok: false };
    const erros = this.codDe(this.job).erros; if (erros.length) { this.msg(`Syntax error at line ${String(erros[0].linha).padStart(4, '0')}`, true); this.dica(`O job ${this.job} tem erro na linha ${String(erros[0].linha).padStart(4, '0')}: ${erros[0].msg}`); return { ok: false }; }
    if (this.mov && this.mov.manual) this.mov = null;
    this.run = { tipo, segura: tipo === 'test' || tipo === 'fwd' || tipo === 'bwd', interlock: !!op.interlock }; this.vivo = 0.6; this.estado = 'rodando';
    if (tipo === 'fwd' && this.noPasso && this.noPasso.job === this.job && this.noPasso.linha === this.pc) this.pc++;     // já está no passo do cursor: vai para o próximo
    if (tipo === 'bwd') { this.movParaTras(); if (!this.mov) { this.estado = 'parado'; this.run = null; } return { ok: true }; }
    // arco estava aberto quando parou: reabre no mesmo ponto antes de continuar
    if (tipo === 'fwd') { this.espera = null; this.arcoJob = false; }
    if (this.arcoJob && this.arcoLiberado()) { this.cel.arco.falha = ''; this.cel.arcoCmd(true, this.arcSet.ac, this.arcSet.avp); this.espera = { cond: () => this.cel.arco.aceso, arco: true, fica: true, txt: 'ARCON' }; if (this.mem.falhaArco) this.mem.recuperou = true; }
    else if (this.arcoJob) this.arcoJob = false;
    this.mem.partida = tipo;
    return { ok: true };
  }
  soltar() { if (this.run && this.run.segura && this.estado === 'rodando') this.parar(); }

  passoPrograma(dt) {
    const run = this.run;
    try {
      for (let guarda = 0; guarda < 300; guarda++) {
        const job = this.jobs[this.job], cod = this.codDe(this.job).cod;
        // ---- movimento em andamento
        if (this.mov) {
          const m = this.mov;
          if (m.cont && m.freando && !this.movAnt && run.tipo !== 'fwd' && run.tipo !== 'bwd' && this.ciclo !== 'STEP') {      // PL > 0: emenda no próximo movimento
            const prox = m.q1 ? this.proximoMov(m.linha) : null;
            if (prox !== null) { const n = this.iniciarMov(prox, m.q1); if (n) { this.movAnt = m; this.mov = n; this.pc = prox + 1; } else return; }
          }
          const fim = this.passoMov(dt);
          if (!fim) { if (!this.mov && this.estado === 'rodando') this.parar(); return; }
          this.noPasso = { job: this.job, linha: m.linha }; this.mem.passos = (this.mem.passos || 0) + 1;
          if (run.tipo === 'fwd') this.mem.fwd = (this.mem.fwd || 0) + 1; if (run.tipo === 'bwd') this.mem.bwd = true;
          if (run.tipo === 'fwd' || run.tipo === 'bwd') { this.pc = m.linha; this.estado = 'parado'; this.run = null; return; }
          if (this.ciclo === 'STEP') { this.estado = 'parado'; this.run = null; }
          return;                                                               // próxima instrução no próximo passo
        }
        // ---- espera (WAIT, TIMER, arco)
        if (this.espera) {
          const e = this.espera;
          if (e.arco && this.cel.arco.falha && !this.cel.arco.aceso && this.cel.arco.fase !== 'pre' && this.cel.arco.fase !== 'abrindo') { this.espera = null; this.holdProcesso(this.cel.arco.falha); return; }
          const pronto = e.cond ? e.cond() : false, tempo = e.ate !== undefined && this.t >= e.ate;
          if (pronto || tempo) {
            this.espera = null; if (!e.fica) this.pc++;
            if (this.ciclo === 'STEP' && run.tipo !== 'test') { this.estado = 'parado'; this.run = null; return; }
            continue;
          }
          return;
        }
        if (this.pc >= job.linhas.length) this.pc = job.linhas.length - 1;
        const l = job.linhas[this.pc], c = cod[this.pc];
        if (l.t === 'nop') { this.pc++; continue; }
        if (l.t === 'end') {
          if (this.pilha.length) { const r = this.pilha.pop(); this.job = r.job; this.pc = r.pc; continue; }
          this.ciclos++; this.mem.fimJob = this.job; this.mem.fimModo = this.modo; this.arcoJob = false; this.mem.fins = Object.assign(this.mem.fins || {}, { [this.job + '@' + this.modo]: true });
          if (this.cel.arco.aceso) this.cel.arcoCmd(false);
          this.pc = 0; this.noPasso = null;
          if ((run.tipo === 'play' || run.tipo === 'ext') && this.ciclo === 'AUTO') return;      // ciclo contínuo: recomeça do início no próximo passo
          this.estado = 'parado'; this.run = null; return;
        }
        if (l.t === 'mov') {
          const n = this.iniciarMov(this.pc, this.q);
          if (!n) { if (this.estado === 'rodando') this.parar(); return; }
          this.mov = n; this.pc++; continue;
        }
        // ---- instrução que não é de movimento
        if (run.tipo === 'fwd' && !run.interlock) { this.pc++; continue; }        // [FWD] sozinho só executa movimentos
        const r = this.executar(c, this.pc);
        if (r === 'espera' || r === 'salto') continue;
        if (r === 'pare') { this.pc++; this.estado = 'parado'; this.run = null; return; }
        if (r === 'erro') { this.parar(); return; }
        this.pc++;
        if (this.ciclo === 'STEP' && run.tipo !== 'test') { this.estado = 'parado'; this.run = null; return; }
      }
    } catch (e) {
      this.parar(); this.msg(`Error at line ${String(this.pc).padStart(4, '0')}`, true); this.dica(`Erro na linha ${String(this.pc).padStart(4, '0')} de ${this.job}: ${e.message}`);
    }
  }
  proximoMov(linha) {
    const job = this.jobs[this.job], cod = this.codDe(this.job).cod;
    for (let i = linha + 1; i < job.linhas.length; i++) { const l = job.linhas[i]; if (l.t === 'mov') return i; if (l.t === 'ins' && cod[i] && (cod[i].c === 'coment' || cod[i].c === 'nop')) continue; return null; }
    return null;
  }
  /** série de passos MOVC a que a linha pertence (instruções que não são de movimento não quebram a série) */
  serieCirc(linha) {
    const ls = this.jobs[this.job].linhas, ehC = (i) => ls[i].t === 'mov' && ls[i].k === 'MOVC', viz = (i, d) => { for (let k = i + d; k >= 0 && k < ls.length; k += d) if (ls[k].t === 'mov') return ehC(k) ? k : -1; return -1; };
    const s = [linha]; for (let k = viz(linha, -1); k >= 0; k = viz(k, -1)) s.unshift(k); for (let k = viz(linha, 1); k >= 0; k = viz(k, 1)) s.push(k);
    return s;
  }
  /** monta o movimento da linha partindo de q0 */
  iniciarMov(linha, q0, op = {}) {
    const l = this.jobs[this.job].linhas[linha], tool = l.tool || 0, cont = l.pl !== undefined && l.pl !== null && l.pl !== '' && +l.pl > 0;
    if (l.k === 'MOVJ') return this.planejar('ptp', q0, { q: l.q, vel: op.lento ? Math.min(l.vj, 25) : l.vj, cont, tool, linha, lento: op.lento });
    const vel = Math.max(0.2, l.v / 6), F1 = K.fMul(K.direta(l.q), this.tools[tool].f);
    if (l.k === 'MOVL') return this.planejar('lin', q0, { F: F1, vel, cont, tool, linha, qAlvo: l.q, lento: op.lento });
    // MOVC: três passos seguidos definem o arco; o primeiro da série é alcançado em linha reta
    const s = this.serieCirc(linha), k = s.indexOf(linha), ls = this.jobs[this.job].linhas, P = (i) => K.fMul(K.direta(ls[s[i]].q), this.tools[ls[s[i]].tool || 0].f).p;
    if (s.length < 3) { this.alarme(4489, 'DEFECTIVE TAUGHT POINT(CIRC)', ''); this.dica('MOVC: são necessários pelo menos três passos MOVC seguidos (início, meio e fim do arco).'); return null; }
    if (k === 0) return this.planejar('lin', q0, { F: F1, vel, cont, tool, linha, qAlvo: l.q, lento: op.lento });
    const tr = k < s.length - 1 ? [k - 1, k, k + 1] : [k - 2, k - 1, k], c = K.circulo(P(tr[0]), P(tr[1]), P(tr[2]));
    if (!c) { this.alarme(4489, 'DEFECTIVE TAUGHT POINT(CIRC)', ''); this.dica('MOVC: os três pontos estão em linha reta (ou repetidos); não definem um círculo.'); return null; }
    const angs = [0, c.ang1, c.ang], ia = tr.indexOf(k - 1), ib = tr.indexOf(k);
    // partida no meio do arco (depois de um HOLD): continua pelo círculo a partir de onde está; fora do círculo, vai em linha reta
    const pa = K.fMul(K.direta(q0), this.tools[tool].f).p, va = K.sub(pa, c.c); let a0 = angs[ia];
    if (K.norma(K.sub(pa, P(k - 1))) > 0.5) {
      if (Math.abs(K.norma(va) - c.raio) > 1.5 || Math.abs(K.dot(va, c.n)) > 1.5) return this.planejar('lin', q0, { F: F1, vel, cont, tool, linha, qAlvo: l.q, lento: op.lento });
      let t = Math.atan2(K.dot(K.cruz(c.r0, va), c.n), K.dot(c.r0, va)); if (t < 0) t += 2 * Math.PI; if (t < angs[ia] - 0.02 || t > angs[ib] + 0.02) return this.planejar('lin', q0, { F: F1, vel, cont, tool, linha, qAlvo: l.q, lento: op.lento }); a0 = t;
    }
    return this.planejar('circ', q0, { F: F1, vel, cont, tool, linha, qAlvo: l.q, circ: c, a0, a1: angs[ib], lento: op.lento });
  }
  movParaTras() {
    const ls = this.jobs[this.job].linhas; let de = this.noPasso && this.noPasso.job === this.job ? this.noPasso.linha : this.pc, j = -1;
    for (let i = de - 1; i >= 0; i--) if (ls[i].t === 'mov') { j = i; break; }
    if (j < 0) { this.msg('Cannot move backward: no previous step', true); return; }
    const at = ls[de] && ls[de].t === 'mov' ? ls[de] : null, l = ls[j], tool = l.tool || 0;
    if (at && at.k !== 'MOVJ') this.mov = this.planejar('lin', this.q, { F: K.fMul(K.direta(l.q), this.tools[tool].f), vel: Math.min(V_TEACH, at.v / 6), tool, linha: j, qAlvo: l.q, lento: true });
    else this.mov = this.planejar('ptp', this.q, { q: l.q, vel: Math.min(l.vj || 25, 25), tool, linha: j, lento: true });
  }

  valor(x) { return x.v ? this.vars[x.v.tipo][x.v.i] : x.k; }
  cond(c) {
    if (!c) return true;
    if (c.s) return !!(c.s === 'IN' ? this.IN[c.n] : this.OT[c.n]) === c.on;
    const a = this.vars[c.v.tipo][c.v.i], b = this.valor(c.x);
    return c.op === '=' ? a === b : c.op === '<>' ? a !== b : c.op === '>' ? a > b : c.op === '<' ? a < b : c.op === '>=' ? a >= b : a <= b;
  }
  grupo(vet, n) { let v = 0; for (let i = 0; i < 8; i++) if (vet[(n - 1) * 8 + 1 + i]) v |= 1 << i; return v; }
  /** executa uma instrução; devolve 'espera', 'salto', 'pare', 'erro' ou undefined */
  executar(c, i) {
    switch (c.c) {
      case 'coment': case 'rotulo': case 'nop': return;
      case 'erro': this.msg(`Syntax error at line ${String(i).padStart(4, '0')}`, true); this.dica(`Linha ${String(i).padStart(4, '0')}: ${c.msg}`); return 'erro';
      case 'msg': this.msg(c.txt); return;
      case 'dout': this.OT[c.n] = c.on; return;
      case 'doutg': { const v = Math.max(0, Math.min(255, Math.round(this.valor(c.x)))); for (let k = 0; k < 8; k++) this.OT[(c.n - 1) * 8 + 1 + k] = !!(v & (1 << k)); return; }
      case 'pulse': this.OT[c.n] = true; this.pulsos = this.pulsos.filter((p) => p.n !== c.n); this.pulsos.push({ n: c.n, ate: this.t + c.t }); return;
      case 'din': { const s = c.s; this.vars.B[c.v.i] = s.s === 'IN' ? (this.IN[s.n] ? 1 : 0) : s.s === 'OT' ? (this.OT[s.n] ? 1 : 0) : this.grupo(s.s === 'IG' ? this.IN : this.OT, s.n); return; }
      case 'wait': if (this.cond(c.cond)) return; this.espera = { cond: () => this.cond(c.cond), ate: c.t !== undefined ? this.t + c.t : undefined, txt: 'WAIT' }; return 'espera';
      case 'timer': this.espera = { ate: this.t + c.t, txt: 'TIMER' }; return 'espera';
      case 'jump': if (!this.cond(c.cond)) return; this.pc = this.codDe(this.job).rotulos[c.rotulo]; return 'salto';
      case 'jumpjob': if (!this.cond(c.cond)) return; if (!this.jobs[c.job]) { this.msg(`Undefined job: ${c.job}`, true); return 'erro'; } this.job = c.job; this.pc = 0; return 'salto';
      case 'call': if (!this.cond(c.cond)) return; if (!this.jobs[c.job]) { this.msg(`Undefined job: ${c.job}`, true); return 'erro'; } if (this.pilha.length >= 12) { this.msg('Job stack overflow', true); return 'erro'; }
        if (this.codDe(c.job).erros.length) { this.msg(`Syntax error in job ${c.job}`, true); return 'erro'; } this.pilha.push({ job: this.job, pc: i + 1 }); this.job = c.job; this.pc = 0; this.mem.call = true; return 'salto';
      case 'ret': if (!this.cond(c.cond)) return; if (this.pilha.length) { const r = this.pilha.pop(); this.job = r.job; this.pc = r.pc; return 'salto'; } this.pc = this.jobs[this.job].linhas.length - 1; return 'salto';
      case 'pause': if (!this.cond(c.cond)) return; return 'pare';
      case 'arit': { const lim = INF.VARS[c.v.tipo], a = this.vars[c.v.tipo][c.v.i], b = this.valor(c.x); let v = c.op === 'SET' ? b : c.op === 'ADD' || c.op === 'INC' ? a + b : a - b; if (c.v.tipo !== 'R') v = Math.round(v); this.vars[c.v.tipo][c.v.i] = Math.max(lim[0], Math.min(lim[1], v)); return; }
      case 'arcset': if (c.AC !== undefined) this.arcSet.ac = c.AC; if (c.AVP !== undefined) this.arcSet.avp = c.AVP; this.cel.arcoAjuste(c.AC, c.AVP); return;
      case 'arcon': {
        if (c.ASF !== undefined) { const f = this.asf[c.ASF]; this.arcSet = { ac: f.ac, avp: f.avp }; } else { if (c.AC !== undefined) this.arcSet.ac = c.AC; if (c.AVP !== undefined) this.arcSet.avp = c.AVP; }
        this.mem.arcon = true;
        if (!this.arcoLiberado()) { this.arcoJob = false; if (this.modo === 'TEACH') this.msg('ARCON skipped: welding is OFF in TEACH (WELD ON/OFF)'); return; }
        this.cel.arco.falha = ''; this.cel.arcoCmd(true, this.arcSet.ac, this.arcSet.avp); this.arcoJob = true; if (!this.jobs[this.job].fabrica) this.mem.arcoProprio = true; this.espera = { cond: () => this.cel.arco.aceso, arco: true, txt: 'ARCON' }; return 'espera';
      }
      case 'arcof': if (!this.arcoJob) return; this.arcoJob = false; this.cel.arcoCmd(false); this.espera = { cond: () => !this.cel.arco.aceso && this.cel.arco.fase !== 'cratera', txt: 'ARCOF' }; return 'espera';
    }
  }

  // ================================================================ comandos da tela
  comando(c) {
    let r; try { r = (this.show ? this.filtroShow(c) : null) || this._comando(c) || { ok: true }; } catch (e) { r = { ok: false, erro: e.message }; }
    if (r.ok === false && r.erro) this.dica(r.erro);
    return r;
  }
  editavel(ensina) {
    if (this.modo !== 'TEACH') { this.msg('Cannot edit: set the mode switch to TEACH', true); return 'Edição só com a chave de modo em TEACH.'; }
    if (this.seg === 'OPERATION') { this.msg('Cannot edit in OPERATION mode (change the security mode)', true); return 'O modo de segurança OPERATION não edita jobs: troque para EDITING em SYSTEM INFO ▸ SECURITY.'; }
    if (this.estado === 'rodando') return 'Pare o job antes de editar.';
    if (ensina && !this.servo) { this.msg('Turn on servo power', true); return 'Para gravar uma posição o servo precisa estar ligado ([SERVO ON READY] + enable switch), como no robô.'; }
    return '';
  }
  mexeu(nome) { delete this.cods[nome]; const j = this.jobs[nome]; if (j && j.fabrica) { j.fabrica = false; j.mod = true; } this.noPasso = null; this.gravar(); }
  _comando(c) {
    switch (c.tipo) {
      // ---------------- botões, chave e enable switch do pendant
      case 'emerg': this.emerg = !!c.on; return;
      case 'habil': this.habil = [0, 1, 2].includes(c.pos) ? c.pos : 0; return;
      case 'modo': if (!['TEACH', 'PLAY', 'REMOTE'].includes(c.m) || c.m === this.modo) return; this.pararTudo(); this.modo = c.m; this.servoPronto = false; this.holdBot = false; this.mem.modos = Object.assign(this.mem.modos || {}, { [c.m]: true }); return;
      case 'servoPronto': if (this.modo === 'REMOTE') { this.msg('Cannot operate in remote mode', true); return { ok: false, erro: 'Em REMOTE o servo é ligado pelo CLP (Ext_Servo_On).' }; }
        if (this.emerg || this.emergCel) { this.msg('Emergency stop is active', true); return { ok: false, erro: 'Emergência atuada: destrave o botão antes de ligar o servo.' }; }
        if (this.alarmes.length) { this.msg('Alarm occurring: reset the alarm', true); return { ok: false }; }
        if (this.modo === 'PLAY' && !this.protecao()) { this.msg('Servo power OFF: safeguarding (safety fence) is open', true); return { ok: false, erro: 'Em PLAY o servo só liga com a porta fechada, as cortinas livres e o RESET PROTEÇÃO feito (botão azul da coluna de comando).' }; }
        this.servoPronto = true; return;
      case 'start': return this.start('play');
      case 'hold': this.holdBot = !!c.on; if (c.on && this.estado === 'rodando') { this.parar(); this.mem.hold = true; } return;
      case 'fwd': if (c.on) return this.start('fwd', { interlock: !!c.interlock }); this.soltar(); return;
      case 'bwd': if (c.on) return this.start('bwd'); this.soltar(); return;
      case 'test': if (c.on) return this.start('test'); this.soltar(); return;
      case 'jog': if (c.i >= 0 && c.i < 6) { const d = Math.sign(c.dir || 0); if (this.jog.teclas[c.i] !== d) this.jog.feito[c.i] = 0; this.jog.teclas[c.i] = d; this.jog.vivo = 0.5; } return;
      case 'vivo': if (this.jog.teclas.some((v) => v) || this.arameDir) this.jog.vivo = 0.5; this.vivo = 0.6; return;
      case 'altaVel': this.altaVel = !!c.on; return;
      case 'coord': if (c.c) { if (COORDS.includes(c.c)) this.coord = c.c; } else this.coord = COORDS[(COORDS.indexOf(this.coord) + 1) % COORDS.length]; return;
      case 'velMan': { const i = NIVEIS.indexOf(this.velMan); this.velMan = NIVEIS[Math.max(0, Math.min(3, i + (c.dir > 0 ? 1 : -1)))]; return; }
      case 'ciclo': if (['STEP', 'CYCLE', 'AUTO'].includes(c.c)) this.ciclo = c.c; return;
      case 'seg': if (!['OPERATION', 'EDITING', 'MANAGEMENT'].includes(c.m)) return { ok: false }; if (SENHAS[c.m] && ['OPERATION', 'EDITING', 'MANAGEMENT'].indexOf(c.m) > ['OPERATION', 'EDITING', 'MANAGEMENT'].indexOf(this.seg) && String(c.senha || '') !== SENHAS[c.m]) { this.msg('Wrong user ID', true); return { ok: false, erro: `Senha (user ID) incorreta. De fábrica: EDITING = 16 zeros, MANAGEMENT = 16 noves.` }; } this.seg = c.m; return;
      case 'tool': this.toolAt = idx(c.n, 0, 15); return;
      case 'user': this.userAt = idx(c.n, 1, 8); return;
      case 'weld': if (this.modo !== 'TEACH') return { ok: false }; this.weldOn = !this.weldOn; return;
      case 'checkRun': this.checkRun = !!c.on; return;
      case 'arame': this.arameDir = this.modo === 'TEACH' ? Math.sign(c.dir || 0) : 0; this.jog.vivo = 0.5; return;
      case 'gasTeste': this.cel.gasManual = !!c.on && this.modo === 'TEACH'; return;
      case 'alarmReset': return this.alarmReset();
      case 'msgLimpa': this.linhaMsg = null; return;
      // ---------------- jobs
      case 'job.novo': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const n = INF.nomeJobOk(c.nome); if (!n) return { ok: false, erro: 'Nome inválido: letras, números, - e _ (até 32).' }; if (this.jobs[n]) { this.msg('The job name is already used', true); return { ok: false, erro: 'Já existe um job com esse nome.' }; } this.jobs[n] = INF.jobNovo(n, String(c.coment || '').toUpperCase().slice(0, 32)); this.mem.jobNovo = n; this.selecionar(n); return { ok: true, nome: n }; }
      case 'job.sel': return this.selecionar(String(c.nome || ''));
      case 'job.master': if (!this.jobs[c.nome]) return { ok: false, erro: 'Job não existe.' }; this.master = c.nome; this.gravar(); return;
      case 'job.chamarMaster': if (this.estado === 'rodando') return { ok: false, erro: 'Pare o job antes.' }; return this.chamarMaster();
      case 'job.excluir': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; if (!this.jobs[c.nome]) return { ok: false }; if (this.jobs[c.nome].fabrica) return { ok: false, erro: 'Os jobs de exemplo não podem ser apagados (copie e altere a cópia).' }; if (Object.keys(this.jobs).length < 2) return { ok: false, erro: 'Precisa sobrar pelo menos um job.' }; delete this.jobs[c.nome]; delete this.cods[c.nome]; if (this.job === c.nome) this.selecionar(Object.keys(this.jobs).sort()[0]); if (this.master === c.nome) this.master = ''; this.gravar(); return; }
      case 'job.copiar': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const n = INF.nomeJobOk(c.novo); if (!n || this.jobs[n] || !this.jobs[c.nome]) return { ok: false, erro: 'Nome inválido ou já usado.' }; const j = JSON.parse(JSON.stringify(this.jobs[c.nome])); j.nome = n; delete j.fabrica; delete j.mod; this.jobs[n] = j; this.gravar(); return { ok: true, nome: n }; }
      case 'cursor': { if (this.estado === 'rodando') return { ok: false }; const n = this.jobs[this.job].linhas.length; this.pc = idx(c.i, 0, n - 1); this.pilha = []; this.espera = null; this.mov = null; this.movAnt = null; if (this.arcoJob) this.arcoJob = false; return; }
      // ---------------- ensino
      case 'ens.tipo': { const ks = ['MOVJ', 'MOVL', 'MOVC']; this.ens.k = c.k && ks.includes(c.k) ? c.k : ks[(ks.indexOf(this.ens.k) + 1) % 3]; return; }
      case 'ens.vel': { const j = this.ens.k === 'MOVJ', tab = j ? TAB_VJ : TAB_V, at = j ? this.ens.vj : this.ens.v;
        if (c.v !== undefined) { if (j) this.ens.vj = clampF(c.v, 0.01, 100); else this.ens.v = Math.round(clampF(c.v, 1, 9000)); }
        else { const n = c.dir > 0 ? tab.find((x) => x > at + 1e-9) : tab.slice().reverse().find((x) => x < at - 1e-9); if (n !== undefined) { if (j) this.ens.vj = n; else this.ens.v = n; } } return; }
      case 'ens.inserir': { const e = this.editavel(true); if (e) return { ok: false, erro: e }; const job = this.jobs[this.job], i = idx(c.apos === undefined ? this.pc : c.apos, 0, job.linhas.length - 2);
        const l = { t: 'mov', k: this.ens.k, q: this.q.map((v) => arred(v, 4)), tool: this.toolAt }; if (l.k === 'MOVJ') l.vj = this.ens.vj; else l.v = this.ens.v;
        job.linhas.splice(i + 1, 0, l); this.pc = i + 1; this.mexeu(this.job); this.noPasso = { job: this.job, linha: i + 1 }; this.mem.ensinou = (this.mem.ensinou || 0) + 1; this.mem['ens' + l.k] = true; return { ok: true }; }
      case 'ens.modificar': { const e = this.editavel(true); if (e) return { ok: false, erro: e }; const l = this.jobs[this.job].linhas[idx(c.i, 0, 9999)]; if (!l || l.t !== 'mov') { this.msg('Cannot modify: not a move instruction', true); return { ok: false, erro: 'MODIFY + ENTER: o cursor precisa estar em um passo de movimento.' }; }
        l.q = this.q.map((v) => arred(v, 4)); l.tool = this.toolAt; this.mexeu(this.job); this.noPasso = { job: this.job, linha: c.i }; this.mem.modificou = true; return; }
      case 'mov.alterar': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const l = this.jobs[this.job].linhas[idx(c.i, 0, 9999)]; if (!l || l.t !== 'mov') return { ok: false };
        if (c.k && ['MOVJ', 'MOVL', 'MOVC'].includes(c.k) && c.k !== l.k) { l.k = c.k; if (c.k === 'MOVJ') { l.vj = l.vj || this.ens.vj; delete l.v; } else { l.v = l.v || this.ens.v; delete l.vj; } }
        if (c.vj !== undefined && l.k === 'MOVJ') l.vj = clampF(c.vj, 0.01, 100); if (c.v !== undefined && l.k !== 'MOVJ') l.v = Math.round(clampF(c.v, 1, 9000));
        if (c.pl !== undefined) { if (c.pl === '' || c.pl === null) delete l.pl; else l.pl = idx(c.pl, 0, 8); } this.mexeu(this.job); return; }
      case 'lin.inserir': case 'lin.alterar': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const job = this.jobs[this.job], txt = INF.normalizar(c.txt);
        try { INF.compilar(txt); } catch (er) { this.msg('Syntax error', true); return { ok: false, erro: `INFORM: ${er.message}` }; }
        if (c.tipo === 'lin.inserir') { const i = idx(c.apos === undefined ? this.pc : c.apos, 0, job.linhas.length - 2); job.linhas.splice(i + 1, 0, { t: 'ins', txt }); this.pc = i + 1; this.mem.inseriu = Object.assign(this.mem.inseriu || {}, { [txt.split(' ')[0]]: true }); }
        else { const l = job.linhas[idx(c.i, 0, 9999)]; if (!l || l.t !== 'ins') return { ok: false, erro: 'Esta linha não pode ser alterada assim.' }; l.txt = txt; }
        this.mexeu(this.job); return { ok: true }; }
      case 'lin.excluir': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const job = this.jobs[this.job], i = idx(c.i, 0, 9999), l = job.linhas[i]; if (!l || l.t === 'nop' || l.t === 'end') { this.msg('Cannot delete NOP or END', true); return { ok: false, erro: 'As linhas NOP e END não podem ser apagadas.' }; }
        job.linhas.splice(i, 1); if (this.pc >= job.linhas.length) this.pc = job.linhas.length - 1; this.mexeu(this.job); return; }
      // ---------------- E/S, variáveis, arquivos
      case 'saida': { if (this.modo !== 'TEACH') { this.msg('Cannot operate: set the mode switch to TEACH', true); return { ok: false, erro: 'Forçar saídas pela tela ([INTERLOCK]+[SELECT]) só em TEACH.' }; } this.OT[idx(c.n, 1, 64)] = !!c.on; this.mem.forcou = true; return; }
      case 'var.set': { if (!(c.v in this.vars)) return { ok: false }; const lim = INF.VARS[c.v]; let v = Number(c.x); if (!Number.isFinite(v)) return { ok: false, erro: 'Valor inválido.' }; if (c.v !== 'R') v = Math.round(v); this.vars[c.v][idx(c.i, 0, 99)] = Math.max(lim[0], Math.min(lim[1], v)); return; }
      case 'tool.set': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const n = idx(c.n, 0, 15); this.tools[n] = dadoT(limpaT(c, this.tools[n])); this.gravar(); return; }
      case 'uf.set': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const n = idx(c.n, 1, 8); this.ufs[n] = dadoT(limpaT(c, this.ufs[n])); this.gravar(); return; }
      case 'arc.set': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; const f = (c.arq === 'aef' ? this.aef : this.asf)[idx(c.n, 1, 8)]; if (c.ac !== undefined) f.ac = Math.round(clampF(c.ac, 1, 999)); if (c.avp !== undefined) f.avp = Math.round(clampF(c.avp, 50, 150)); if (c.t !== undefined) f.t = clampF(c.t, 0, 10); this.gravar(); return; }
      case 'cal.iniciar': { const e = this.editavel(false); if (e) return { ok: false, erro: e }; if (!['tool5', 'uf3'].includes(c.metodo)) return { ok: false }; this.cal = { metodo: c.metodo, n: c.metodo === 'tool5' ? idx(c.n, 0, 15) : idx(c.n, 1, 8), pts: [], tool: this.toolAt }; return; }
      case 'cal.ponto': return this.calPonto(c.k);
      case 'cal.salvar': return this.calSalvar();
      case 'cal.cancelar': this.cal = null; return;
      // ---------------- célula
      case 'celula': if (c.acao === 'repor') { if (this.estado === 'rodando') return { ok: false, erro: 'Pare o job antes de reiniciar a estação.' }; this.OT.fill(false); this.pulsos = []; this.nCol = 0; this.arcoJob = false; }
        if ((c.acao === 'pedir' || c.acao === 'liberar') && this.mov) return { ok: false, erro: 'Recusado: o robô está em movimento. Espere ele parar na posição de trabalho.' };
        return this.cel.comando(c);
      case 'porta': this.portaFechada = !c.aberta; if (c.aberta) this.protOk = false; return;
      case 'protOk': if (!this.portaFechada) return { ok: false, erro: 'Feche a porta da célula antes do RESET PROTEÇÃO.' }; if (!this.cel.cortinasLivres()) return { ok: false, erro: 'Cortina de luz interrompida: libere a passagem antes do RESET PROTEÇÃO.' }; this.protOk = true; return;
      case 'emergCel': this.emergCel = !!c.on; return;
      case 'irHome': if (this.estado === 'rodando') return { ok: false, erro: 'Pare o job.' }; this.mov = null; this.movAnt = null; this.q = R.home.slice(); this.noPasso = null; this.colidindo = false; return;
      case 'demo': if (this.show) return { ok: false, erro: 'A demonstração já usa o CLP virtual. Para mexer nele, saia da demonstração.' }; if (c.on) { if (this.rede.fonte === 'eip' || this.rede.fonte === 'modbus') return { ok: false, erro: 'Um CLP de verdade já está conectado: o CLP virtual não entra junto.' }; if (this.modo !== 'REMOTE') this.dica('CLP virtual ligado. Agora ponha a chave do pendant em REMOTE, com a porta fechada e o RESET PROTEÇÃO feito.'); this.demo = { num: idx(c.num, 1, 255), repetir: !!c.repetir, fase: 0, t: 0, feito: false }; } else { this.demo = null; this.redeCaiu('demo', 'CLP virtual desligado'); } return;
      case 'missoes.zerar': this.missoesOk = {}; this.mem = this.memNova(); this.gravar(); return;
      case 'show': if (c.acao === 'normalizar') return this.showNormalizar(); return c.on ? this.showLigar() : this.showDesligar();
    }
    return { ok: false, erro: `comando desconhecido: ${c.tipo}` };
  }

  // ---------------------------------------------------------------- calibração de ferramenta (5 posturas) e coordenada de usuário (ORG, XX, XY)
  calPonto(k) {
    const c = this.cal; if (!c) return { ok: false };
    if (this.modo !== 'TEACH' || !this.servo) { this.msg('Turn on servo power', true); return { ok: false, erro: 'Calibração: em TEACH, com o servo ligado, leve o robô ao ponto e então grave.' }; }
    const F = K.direta(this.q), max = c.metodo === 'tool5' ? 5 : 3; k = idx(k === undefined ? c.pts.filter(Boolean).length : k, 0, max - 1);
    if (c.metodo === 'tool5') { if (c.pts.some((p, i) => p && i !== k && K.anguloEntre(p.R, F.R) < 8)) return { ok: false, erro: 'Use uma postura bem diferente das anteriores (o cálculo precisa de cinco orientações distintas com a ponta no mesmo ponto).' }; c.pts[k] = { p: F.p, R: F.R }; }
    else c.pts[k] = { p: K.fMul(F, this.tools[c.tool].f).p };
    return { ok: true, n: c.pts.filter(Boolean).length };
  }
  calSalvar() {
    const c = this.cal; if (!c) return { ok: false }; const pts = c.pts.filter(Boolean);
    if (c.metodo === 'tool5') {
      if (pts.length < 5) return { ok: false, erro: 'Faltam posturas: a calibração de ferramenta usa cinco (TC1 a TC5).' };
      const A = [], b = [];                                             // Ri·t + pi = c  ->  [Ri  -I]·[t; c] = -pi
      for (const m of pts) for (let r = 0; r < 3; r++) { A.push([m.R[r * 3], m.R[r * 3 + 1], m.R[r * 3 + 2], r === 0 ? -1 : 0, r === 1 ? -1 : 0, r === 2 ? -1 : 0]); b.push(-m.p[r]); }
      const x = minQuad(A, b); if (!x) return { ok: false, erro: 'Não deu para calcular: as cinco orientações são parecidas demais.' };
      const ant = this.tools[c.n]; this.tools[c.n] = dadoT({ nome: ant.nome || 'CALIBRADA', x: arred(x[0], 2), y: arred(x[1], 2), z: arred(x[2], 2), rx: ant.rx, ry: ant.ry, rz: ant.rz, w: ant.w });
      this.mem.calTool = { n: c.n, desvio: K.norma(K.sub([x[0], x[1], x[2]], TOCHA.tcp.p)) };
      this.cal = null; this.gravar(); return { ok: true, dados: semF(this.tools[c.n]) };
    }
    if (pts.length < 3) return { ok: false, erro: 'Faltam pontos: ORG (origem), XX (um ponto no eixo X) e XY (um ponto no plano XY).' };
    const [o, px, pxy] = c.pts.map((p) => p.p), vx = K.sub(px, o), vy0 = K.sub(pxy, o);
    if (K.norma(vx) < 20 || K.norma(K.cruz(vx, vy0)) / K.norma(vx) < 20) return { ok: false, erro: 'Pontos próximos demais ou em linha: afaste pelo menos 20 mm.' };
    const x = K.unit(vx), z = K.unit(K.cruz(x, vy0)), y = K.cruz(z, x), P = posXYZ({ p: o, R: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] });
    this.ufs[c.n] = dadoT(Object.assign({ nome: this.ufs[c.n].nome || 'USUARIO' }, arredPos(P))); this.mem.calUf = { n: c.n };
    this.cal = null; this.gravar(); return { ok: true, dados: semF(this.ufs[c.n]) };
  }

  // ================================================================ missões
  avaliarMissoes() {
    this.av = this.cel.avaliar();
    if (this.av.prontas > (this.mem.prontasAnt || 0)) { this.mem.prontasAnt = this.av.prontas; if (this.av.ultima && this.av.ultima.ok && this.modo === 'REMOTE') this.mem.aprovRemote = true; }
    if (this.show) return;                              // na demonstração quem fez foi o simulador: nenhuma missão é marcada
    const ctx = { n: this, mem: this.mem, av: this.av };
    let mudou = false;
    for (const m of MISSOES) { if (this.missoesOk[m.id]) continue; let ok = false; try { ok = !!m.check(ctx); } catch (_) { ok = false; } if (ok) { this.missoesOk[m.id] = true; mudou = true; this.dica(`Missão concluída: ${m.titulo}`); } }
    if (mudou) this.gravar();
  }

  // ================================================================ retratos para a tela
  rapido() {
    const P = this.posAtual(), U = this.posUser(), fig = K.figura(this.q), s = this.sinais(), m = this.linhaMsg;
    const r6 = (o) => [o.x, o.y, o.z, o.rx, o.ry, o.rz].map((v) => arred(v, 3));
    return { t: arred(this.t, 2), q: this.q.map((v) => arred(v, 3)), pul: K.pulsos(this.q), pos: r6(P), usr: r6(U), fig: [fig.front, fig.up, fig.flip],
      modo: this.modo, habil: this.habil, emerg: this.emerg, emergCel: this.emergCel, servo: this.lampServo(), porta: this.portaFechada, protOk: this.protOk,
      E: this.estado, tipoRun: this.run ? this.run.tipo : '', job: this.job, pc: this.mov && !this.mov.manual && this.estado === 'rodando' ? this.mov.linha : this.pc, pilha: this.pilha.length, esp: this.espera ? (this.espera.txt || 'WAIT') : '',
      hold: s.Hold_Status, movendo: this.movendo(), vTcp: Math.round(this.vTcp), coord: this.coord, velMan: this.velMan, alta: this.altaVel, ciclo: this.ciclo, tool: this.toolAt, user: this.userAt, weld: this.weldOn, chk: this.checkRun,
      IN: bits(this.IN, 64), OT: bits(this.OT, 64), sin: Object.keys(s).map((k) => (s[k] ? 1 : 0)), cel: this.cel.retrato(), col: this.colidindo, al: this.alarmes.length, msg: m ? [m.txt, m.erro ? 1 : 0] : null,
      nd: this.dicas.length ? this.dicas[this.dicas.length - 1].t : 0, noPasso: this.noPasso && this.noPasso.job === this.job ? this.noPasso.linha : -1 };
  }
  lento() {
    const job = this.jobs[this.job], cod = job ? this.codDe(this.job) : { erros: [] };
    const pontos = []; if (job) job.linhas.forEach((l, i) => { if (l.t === 'mov') pontos.push({ n: String(i).padStart(4, '0'), w: K.fMul(K.direta(l.q), this.tools[l.tool || 0].f).p.map((v) => arred(v, 1)), k: l.k }); });
    return { robo: { modelo: R.modelo, tipo: R.tipo, ctrl: R.controlador, sw: R.software, lim: R.lim, vmax: R.vmax, nomes: R.nomes, ppg: R.ppg, home: R.home },
      alarmes: this.alarmes, historico: this.historico.slice(-30), dicas: this.dicas.slice(-6), seg: this.seg, master: this.master, ens: this.ens,
      tools: this.tools.map(semF), ufs: this.ufs.map(semF), asf: this.asf, aef: this.aef, arcSet: this.arcSet,
      jobs: Object.values(this.jobs).map((j) => ({ nome: j.nome, coment: j.coment || '', fabrica: !!j.fabrica, nl: j.linhas.length, np: j.linhas.filter((l) => l.t === 'mov').length })).sort((a, b) => a.nome.localeCompare(b.nome)),
      ed: job ? { nome: job.nome, coment: job.coment || '', erros: cod.erros, linhas: job.linhas.map((l) => ({ t: l.t, k: l.k, txt: INF.textoLinha(l), tool: l.tool, vj: l.vj, v: l.v, pl: l.pl, q: l.q })), jbi: INF.textoJBI(job, R.ppg) } : null, pontos,
      cal: this.cal ? { metodo: this.cal.metodo, n: this.cal.n, feitos: [0, 1, 2, 3, 4].map((i) => (this.cal.pts[i] ? 1 : 0)) } : null,
      vars: { B: this.vars.B.slice(0, 20), I: this.vars.I.slice(0, 20), D: this.vars.D.slice(0, 10), R: this.vars.R.slice(0, 10).map((v) => arred(v, 3)) },
      cenario: { id: this.cel.id, nome: this.cel.def.nome, resumo: this.cel.def.resumo, lista: Object.entries(CENARIOS).map(([id, c]) => ({ id, nome: c.nome })) },
      es: { IN: ENTRADAS.concat(ES_REDE.IN), OT: SAIDAS.concat(ES_REDE.OT), sin: Object.keys(this.sinais()) }, av: this.av, nCol: this.nCol, ciclos: this.ciclos,
      show: this.showEstado(),
      rede: { fonte: this.rede.fonte, demo: this.demo ? { num: this.demo.num, repetir: this.demo.repetir, fase: this.demo.fase } : null, clp: Array.from(this.rede.clp), mapa: { clp: MR.DO_CLP, robo: MR.DO_ROBO, ir: MR.MB_IR }, estado: this.estadoRede ? this.estadoRede() : null },
      missoes: MISSOES.map((m) => ({ id: m.id, trilha: m.trilha, titulo: m.titulo, texto: m.texto, dica: m.dica, ok: !!this.missoesOk[m.id] })) };
  }
  retrato() { return Object.assign(this.rapido(), this.lento()); }

  gravar() { if (this.show) return; this.aoGravar(this.paraGravar()); }
  paraGravar() {
    if (this.show) return this.show.gravado;           // na demonstração os dados do aluno estão guardados: são eles que valem
    const o = { missoes: this.missoesOk, job: this.job };
    if (this.master !== 'MASTER') o.master = this.master;
    const tl = this.tools.map(semF), us = this.ufs.map(semF), ft = JSON.parse(this.fabTools), fu = JSON.parse(this.fabUfs);
    o.tools = tl.map((t, i) => (JSON.stringify(t) !== JSON.stringify(ft[i]) ? t : null)); o.ufs = us.map((b, i) => (JSON.stringify(b) !== JSON.stringify(fu[i]) ? b : null));
    if (JSON.stringify([this.asf, this.aef]) !== this.fabArc) o.arc = [this.asf, this.aef];
    o.jobs = Object.values(this.jobs).filter((j) => !j.fabrica);
    return o;
  }
}

// nomes dos sinais do barramento nas telas de E/S do pendant (IN#(17...), OT#(17...))
const ES_REDE = { IN: [], OT: [] };
for (let i = 0; i < 8; i++) ES_REDE.IN.push({ n: 17 + i, nome: `Num_Job bit ${i}`, pt: 'Número do job vindo do CLP: IG#(3)' });
for (let i = 0; i < 8; i++) { ES_REDE.IN.push({ n: 25 + i, nome: `Clp_Bit${i + 1}`, pt: 'Sinal livre vindo do CLP' }); ES_REDE.OT.push({ n: 17 + i, nome: `Rob_Bit${i + 1}`, pt: 'Sinal livre para o CLP' }); }

// ---------------------------------------------------------------- utilidades
function arredPos(p) { return { x: arred(p.x, 2), y: arred(p.y, 2), z: arred(p.z, 2), rx: arred(p.rx, 3), ry: arred(p.ry, 3), rz: arred(p.rz, 3) }; }
function limpaT(o, ant) { const r = { nome: String(o.nome === undefined ? ant.nome : o.nome).toUpperCase().slice(0, 16) }; for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz', 'w']) { const v = Number(o[k] === undefined ? ant[k] : o[k]); r[k] = Number.isFinite(v) ? Math.max(-9999, Math.min(9999, v)) : 0; } return r; }
function idx(v, min, max) { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < min || n > max) throw new Error(`valor ${v} fora da faixa ${min}..${max}`); return n; }
function clampF(v, a, b) { v = Number(v); if (!Number.isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
function bits(arr, n) { const o = []; for (let i = 1; i <= n; i++) o.push(arr[i] ? 1 : 0); return o; }
function minQuad(A, b) {                       // (AᵀA)x = Aᵀb por eliminação de Gauss com pivô
  const n = A[0].length, M = []; for (let i = 0; i < n; i++) { M.push(new Array(n + 1).fill(0)); for (let j = 0; j < n; j++) for (let k = 0; k < A.length; k++) M[i][j] += A[k][i] * A[k][j]; for (let k = 0; k < A.length; k++) M[i][n] += A[k][i] * b[k]; }
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-6) return null; [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((l, i) => l[n] / l[i]);
}

module.exports = { Nucleo, V_TEACH, TAB_VJ, TAB_V, COORDS, NIVEIS, SENHAS, LIMPEZA };
