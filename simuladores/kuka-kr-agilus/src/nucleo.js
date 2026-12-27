'use strict';
/**
 * Núcleo do simulador KUKA KR 10 R1100-2 (KR AGILUS-2) + KR C4 compact + smartPAD (smartHMI do KSS 8.x).
 *
 * Regras do HUB: determinístico (sem Math.random / Date.now; o tempo vem do passo(dt)), testável no Node,
 * só o que o usuário mudou é gravado (paraGravar).
 *
 * O que segue o manual (KSS 8.x Operating and Programming Instructions for End Users):
 *  - modos T1 (jog e programa a no máx. 250 mm/s, Start segurado), T2 (programa na velocidade programada, Start segurado,
 *    sem jog), AUT (Start uma vez, proteção fechada); botão de habilitação de 3 posições (solto / meio / pânico);
 *  - jog por eixo e cartesiano (WORLD, BASE, TOOL), override HOV, jog incremental (100 mm/10°, 10 mm/3°, 1 mm/1°, 0,1 mm/0,005°);
 *  - seleção de programa, ponteiro de bloco, coincidência de bloco (BCO), modos Go / Motion / Single Step, override POV;
 *  - formulários inline PTP, LIN, CIRC, OUT, PULSE, WAIT, WAITFOR; Touch-Up; calibração XYZ 4 pontos e base 3 pontos.
 * Números de mensagem usados (tabela de mensagens de sistema KUKA): 1, 20, 117, 203, 205, 207, 1342, 1356, 1376.
 */
const K = require('./cinematica');
const KRL = require('./krl');
const { Celula, CENARIOS, ENTRADAS, SAIDAS, FERRAMENTAS, PLACA, PALETE, PAL_CX, PINO } = require('./celula');
const PG = require('./programa');
const { MISSOES } = require('./missoes');
const MR = require('./mapa-rede');

const R = K.ROBO;
const OVS = [100, 75, 50, 30, 10, 3, 1];
const INCS = { 0: null, 100: [100, 10], 10: [10, 3], 1: [1, 1], 0.1: [0.1, 0.005] };
const V_T1 = 250;                                   // mm/s: limite do TCP em T1
const JOG_EIXO = [40, 40, 40, 80, 80, 100];         // °/s a 100 % de HOV (ainda limitado a 250 mm/s no TCP)
const arred = (v, c = 3) => { const k = 10 ** c; return Math.round(v * k) / k; };
const posZero = () => ({ x: 0, y: 0, z: 0, a: 0, b: 0, c: 0 });
const dadoF = (nome, P) => Object.assign({ nome, f: K.posParaF(P) }, P);

class Nucleo {
  constructor({ salvos = {}, aoGravar = () => {}, log = () => {} } = {}) {
    this.aoGravar = aoGravar; this.log = log; this.t = 0; this.idMsg = 0;
    this.q = R.home.slice();
    this.modo = 'T1'; this.chave = false; this.modoPend = 'T1';
    this.habil = 0; this.emerg = false; this.emergCel = false; this.portaFechada = true; this.protOk = true;
    this.driveCmd = false; this.drives = false;
    this.pov = 100; this.hov = 10; this.runMode = 'GO'; this.grupo = 'User';
    this.jog = { sc: 'eixos', scMouse: 'world', inc: 0, teclas: [0, 0, 0, 0, 0, 0], vivo: 0, feito: [0, 0, 0, 0, 0, 0], mouse: null, mouseVivo: 0 };
    this.toolAt = 1; this.baseAt = 0;
    this.IN = new Array(129).fill(false); this.OUT = new Array(129).fill(false); this.pulsos = [];
    this.msgs = []; this.logbook = []; this.dicas = [];
    this.mov = null; this.movAnt = null; this.vTcp = 0;
    this.sel = null; this.aberto = null; this.cal = null;
    this.mem = { eixos: [0, 0, 0, 0, 0, 0], world: [0, 0, 0], toolZ: 0, emergCiclo: 0 }; this.missoesOk = {};
    this.startVivo = 0; this.colidindo = false; this.contCol = 0; this.nCol = 0; this.contAv = 0; this.av = {};
    this.cel = new Celula();
    // rede com o CLP (EtherNet/IP ou Modbus TCP) e Automático Externo
    this.rede = { clp: new Uint8Array(MR.BYTES_CLP), fonte: null, ant: {}, pgnoMapa: Object.assign({}, MR.PGNO_PADRAO) };
    this.ext = { cell: false, pede: false, pgno: 0 }; this.demo = null; this.demonst = null;

    // dados de ferramenta e base (0 = flange / WORLD). Os de fábrica correspondem à célula montada.
    this.tools = []; for (let i = 0; i <= 16; i++) this.tools.push(dadoF('', posZero()));
    this.bases = []; for (let i = 0; i <= 32; i++) this.bases.push(dadoF('', posZero()));
    this.tools[1] = dadoF('Garra', K.fParaPos(FERRAMENTAS[1].tcp)); this.tools[2] = dadoF('Bico', K.fParaPos(FERRAMENTAS[2].tcp)); this.tools[3] = dadoF('Ventosa', K.fParaPos(FERRAMENTAS[3].tcp));
    this.bases[1] = dadoF('Placa', K.fParaPos(PLACA.frame)); this.bases[2] = dadoF('Palete', K.fParaPos(PALETE.base)); this.bases[3] = dadoF('PaleteCx', K.fParaPos(PAL_CX.base));
    this.fabTools = JSON.stringify(this.tools.map(semF)); this.fabBases = JSON.stringify(this.bases.map(semF));

    this.progs = {}; for (const p of PG.fabrica(this)) this.progs[p.nome] = p;
    // ---- o que o usuário gravou
    if (salvos.tools) salvos.tools.forEach((t, i) => { if (t && this.tools[i] && i > 0) this.tools[i] = dadoF(t.nome || '', limpaPos(t)); });
    if (salvos.bases) salvos.bases.forEach((b, i) => { if (b && this.bases[i] && i > 0) this.bases[i] = dadoF(b.nome || '', limpaPos(b)); });
    if (salvos.progs) for (const p of salvos.progs) if (p && p.nome && Array.isArray(p.linhas)) this.progs[p.nome] = p;
    if (salvos.missoes) this.missoesOk = salvos.missoes;
    if (salvos.pgnoMapa) this.rede.pgnoMapa = salvos.pgnoMapa;
    if (salvos.cenario && CENARIOS[salvos.cenario]) this.cel.trocar(salvos.cenario);
    this.toolAt = this.cel.ferramenta;
  }

  // ================================================================ mensagens (janela de mensagens do smartHMI)
  /** tipo: 'ack' (confirmação), 'status' (some sozinha), 'info' (aviso), 'wait' (espera) */
  msg(tipo, texto, { num = 0, chave = null } = {}) {
    if (!chave) chave = tipo + ':' + texto;
    if (this.msgs.some((m) => m.chave === chave)) return;
    const m = { id: ++this.idMsg, tipo, texto, num, chave, t: this.t };
    this.msgs.push(m); this.logbook.push({ t: this.t, tipo, num, texto }); if (this.logbook.length > 200) this.logbook.shift();
    if (this.msgs.length > 40) { const i = this.msgs.findIndex((x) => x.tipo === 'info'); this.msgs.splice(i >= 0 ? i : 0, 1); }
    this.log(`mensagem do robô: ${num ? 'KSS' + String(num).padStart(5, '0') + ' ' : ''}${texto}`);
  }
  tiraMsg(chave) { this.msgs = this.msgs.filter((m) => m.chave !== chave); }
  temAck() { return this.msgs.some((m) => m.tipo === 'ack'); }
  dica(txt) { const u = this.dicas[this.dicas.length - 1]; if (u && u.txt === txt && this.t - u.t < 3) return; this.dicas.push({ t: this.t, txt }); if (this.dicas.length > 30) this.dicas.shift(); }

  // ================================================================ passo fixo
  passo(dt) {
    this.t += dt;
    if (this.demo) this.passoDemo(dt);
    this.passoRede();
    this.seguranca();
    if (this.jog.vivo > 0) { this.jog.vivo -= dt; if (this.jog.vivo <= 0) { this.jog.teclas = [0, 0, 0, 0, 0, 0]; this.jog.feito = [0, 0, 0, 0, 0, 0]; } }
    if (this.sel && this.sel.segura && this.sel.estado === 'rodando' && (this.modo === 'T1' || this.modo === 'T2')) { this.startVivo -= dt; if (this.startVivo <= 0) this.start(false); }
    if (this.jog.mouseVivo > 0) { this.jog.mouseVivo -= dt; if (this.jog.mouseVivo <= 0) this.jog.mouse = null; }
    const qAnt = this.q;
    if (this.sel && this.sel.estado === 'rodando') this.passoPrograma(dt);
    else if (this.mov && this.mov.manual) this.passoMov(dt);
    else this.passoJog(dt);
    // pulsos de saída
    if (this.pulsos.length) this.pulsos = this.pulsos.filter((p) => { if (this.t >= p.ate) { this.OUT[p.n] = !p.est; return false; } return true; });
    // célula
    const fk = K.direta(this.q);
    const ent = this.cel.passo(dt, this.OUT, fk);
    for (const k in ent) this.IN[k] = ent[k];
    if (this.cel.violacao) { this.protOk = false; this.dica(this.cel.violacao); this.log(this.cel.violacao); this.cel.violacao = ''; }      // cortina de luz interrompida sem muting = proteção do operador aberta
    // durante o muting a passagem está sem a cortina: a segurança depende de o robô estar parado. Movimento em automático nesse instante derruba a proteção
    if (this.cel.id === 'caixas' && this.cel.cort.mut && this.mov && !this.mov.manual && (this.modo === 'AUT' || this.modo === 'EXT') && this.protOk) { this.protOk = false; const t = 'Robô em movimento com a cortina da saída em muting (palete atravessando): parada de proteção. O programa deve esperar $IN[14] (palete no lugar) antes de voltar a paletizar.'; this.dica(t); this.log(t); }
    this.IN[12] = this.portaFechada;
    this.vTcp = this.vTcp * 0.9 + 0.1 * (K.norma(K.sub(K.fMul(fk, this.tools[this.toolAt].f).p, this.tcpAnt || fk.p)) / dt);
    this.tcpAnt = K.fMul(fk, this.tools[this.toolAt].f).p;
    while (this.cel.eventos.length) this.dica(this.cel.eventos.shift());
    // colisão (a cada 10 ms; só a ENTRADA em colisão para o robô, para dar para sair de jog)
    if (++this.contCol >= 5) {
      this.contCol = 0; const c = this.cel.colisao(fk, fk);
      if (c && !this.colidindo) {
        let eixo = 1, maior = 0; for (let i = 0; i < 6; i++) { const d = Math.abs(this.q[i] - qAnt[i]); if (d > maior) { maior = d; eixo = i + 1; } }
        this.paradaImediata(); this.nCol++; this.cel.colisoes++;
        this.msg('ack', `Collision detection axis A${eixo}`, { num: 117 }); this.dica(`Colisão: ${c}. Confirme a mensagem (OK) e saia com o jog.`); this.log(`colisão (A${eixo}): ${c}`);
      }
      this.colidindo = !!c;
    }
    if (++this.contAv >= 250) { this.contAv = 0; this.avaliarMissoes(); }
  }

  // ---------------------------------------------------------------- segurança, modos e acionamentos
  seguranca() {
    const estop = this.emerg || this.emergCel;
    if (estop && !this._estop) { this.paradaImediata(); this.driveCmd = false; this.msg('status', this.emerg ? 'EMERGENCY STOP' : 'External EMERGENCY STOP Pressed', { num: this.emerg ? 1 : 20, chave: 'estop' }); this.mem.emergCiclo = 1; }
    if (!estop && this._estop) { this.tiraMsg('estop'); this.msg('ack', 'Ackn. EMERGENCY STOP', { chave: 'ackEstop' }); if (this.mem.emergCiclo === 1) this.mem.emergCiclo = 2; }
    this._estop = estop;
    const auto = this.modo === 'AUT' || this.modo === 'EXT';
    const prot = !auto || (this.portaFechada && this.protOk);
    if (auto && !prot && !this._semProt) { this.paradaImediata(); this.driveCmd = false; this.msg('status', 'Operator safety / Gate open', { num: 207, chave: 'prot' }); }
    if (prot && this._semProt) { this.tiraMsg('prot'); this.msg('ack', 'Ackn. Operator safety / Gate open', { chave: 'ackProt' }); }
    this._semProt = auto && !prot;
    if (this.habil === 2 && this._habil !== 2) this.paradaImediata();          // posição de pânico
    this._habil = this.habil;
    const antes = this.drives;
    this.drives = !estop && (auto ? (this.driveCmd && prot) : this.habil === 1);
    if (antes && !this.drives) { if (this.movendo()) this.paradaImediata(); else if (this.sel && this.sel.estado === 'rodando') this.sel.estado = 'parado'; }
    if (this.drives && !antes) this.mem.habilitou = true;
  }
  movendo() { return !!(this.mov && this.mov.v > 0) || !!(this.movAnt && this.movAnt.v > 0); }
  congelar() { if (this.mov) this.mov.v = 0; if (this.movAnt) this.movAnt.v = 0; }
  /** descarta o movimento interrompido do programa: a linha será refeita (via BCO) no próximo Start */
  largarMov() { if (this.mov && !this.mov.manual && this.sel) { this.sel.pc = this.mov.linha; this.sel.bco = false; } this.mov = null; this.movAnt = null; }
  paradaImediata() {
    if (this.mov) this.mov.v = 0; if (this.movAnt) this.movAnt.v = 0;
    if (this.mov && this.mov.manual) { this.mov = null; this.movAnt = null; }
    this.jog.teclas = [0, 0, 0, 0, 0, 0]; this.jog.mouse = null;
    if (this.sel && this.sel.estado === 'rodando') { this.sel.estado = 'parado'; this.sel.segura = false; }
  }
  podeMover(quieto) {
    if (this.temAck() || this.msgs.some((m) => m.chave === 'estop' || m.chave === 'prot')) { if (!quieto) this.msg('info', 'Active commands inhibited', { num: 1376, chave: 'inib' }); return false; }
    if (!this.drives) {
      if (!quieto) { this.msg('info', 'General motion enable', { num: 203, chave: 'semMov' });
        this.dica(this.modo === 'T1' || this.modo === 'T2' ? 'Sem acionamentos: segure o botão de habilitação na posição do meio (atrás do smartPAD).' : 'Sem acionamentos: toque no indicador de acionamentos (I/O) da barra de status e ligue com "I".'); }
      return false;
    }
    this.tiraMsg('semMov'); this.tiraMsg('inib'); return true;
  }

  // ================================================================ rede com o CLP e Automático Externo
  /** telegrama do CLP (4 bytes do mapa) vindo de 'eip', 'modbus' ou 'demo' */
  redeEscrever(fonte, bytes) { const r = this.rede;
    if (this.demonst && fonte !== 'demo') { if (r.ignorado !== fonte) { r.ignorado = fonte; this.log(`Demonstração em andamento: o CLP real (${fonte === 'eip' ? 'EtherNet/IP' : 'Modbus TCP'}) está sendo ignorado`); } return; } if (r.fonte !== fonte) { r.fonte = fonte; this.log(`CLP comandando por ${fonte === 'eip' ? 'EtherNet/IP' : fonte === 'modbus' ? 'Modbus TCP' : 'CLP virtual da tela'}`); } for (let i = 0; i < MR.BYTES_CLP; i++) r.clp[i] = bytes[i] || 0; }
  /** a rede caiu ou o CLP foi para STOP: estado seguro (todos os sinais do CLP em 0 -> sem liberação de movimento) */
  redeCaiu(fonte, motivo) { const r = this.rede; if (r.fonte !== fonte) return; r.clp.fill(0); r.fonte = null; this.log(`comunicação com o CLP perdida (${motivo}): sinais zerados, o robô para (estado seguro)`); if (this.modo === 'EXT') this.dica(`Comunicação com o CLP perdida (${motivo}): o robô parou.`); }
  clp(nome) { const t = MR.DO_CLP.find((x) => x.n === nome); return MR.lerBits(this.rede.clp, t.bit, t.bits || 1); }
  passoRede() {
    const r = this.rede, e = this.ext, s = this.sel;
    for (let i = 0; i < MR.BYTES_CLP * 8; i++) this.IN[101 + i] = !!(r.clp[i >> 3] & (1 << (i & 7)));
    const v = { mov: !!this.clp('Mov_Enable'), off: !!this.clp('Drives_Off'), on: !!this.clp('Drives_On'), conf: !!this.clp('Conf_Mess'), start: !!this.clp('Ext_Start'), valid: !!this.clp('Pgno_Valid') };
    const sobe = (k) => v[k] && !r.ant[k];
    if (this.modo === 'EXT') {
      if (!v.off) this.driveCmd = false; else if (sobe('on') && !this.emerg && !this.emergCel) this.driveCmd = true;
      if (sobe('conf')) this.msgs = this.msgs.filter((m) => m.tipo !== 'ack' && m.tipo !== 'info');
      if (!v.mov) { if (s && s.estado === 'rodando') { s.estado = 'parado'; this.congelar(); } if (e.cell) this.msg('status', 'General motion enable', { num: 203, chave: 'movEn' }); } else this.tiraMsg('movEn');
      const livre = v.mov && this.drives && !this.temAck();
      if (sobe('start') && livre) {
        if (s && e.cell && (s.estado === 'parado' || s.estado === 'pronto')) { s.estado = 'rodando'; s.segura = false; }
        else if (!e.cell) { e.cell = true; e.pede = true; e.pgno = 0; if (s) this.cancelar(); this.log('Automático Externo: CELL.SRC iniciado, aguardando o número do programa'); }
      }
      if (e.cell && e.pede && sobe('valid')) {
        const n = this.clp('Pgno'), nome = this.demonst && n === this.demonst.pgno ? this.demonst.prog : r.pgnoMapa[n];
        if (!nome || !this.progs[nome]) { this.msg('ack', `P00: program number ${n} not valid`, {}); this.dica(`O CLP pediu o programa nº ${n}, que não está na tabela PGNO (botão Rede e CLP).`); }
        else if (this.selecionar(nome).ok && !this.sel.erros.length) { this.sel.bco = true; this.sel.estado = livre ? 'rodando' : 'parado'; this.runMode = 'GO'; e.pede = false; e.pgno = n; this.mem.extProg = nome; }
      }
      if (e.cell && !e.pede && !this.sel) { e.pede = true; e.pgno = 0; }            // o programa foi cancelado pelo smartPAD: o CELL volta a pedir um número
      if (e.cell && this.sel && this.sel.estado === 'fim') { if (this.demonst) this.demonst.fins++; this.mem.extFim = this.sel.nome; this.cancelar(); e.pede = true; e.pgno = 0; }
    } else if (e.cell) { e.cell = false; e.pede = false; e.pgno = 0; }
    r.ant = v;
    // sinais de estado para o CLP ($OUT[101...]); os bits livres $OUT[117..124] são do programa do robô
    const estop = this.emerg || this.emergCel, O = this.OUT, ss = this.sel;
    O[101] = this.drives; O[102] = !estop; O[103] = this.portaFechada && this.protOk; O[104] = this.temAck() || estop || this.msgs.some((m) => m.chave === 'prot');
    O[105] = this.modo === 'EXT' && e.cell && e.pede; O[106] = e.cell && !!ss && ss.estado === 'rodando'; O[107] = e.cell || (!!ss && ss.estado === 'rodando');
    O[108] = this.q.every((x, i) => Math.abs(x - R.home[i]) < 0.5); O[109] = !!ss && ss.bco; O[110] = this.modo === 'T1'; O[111] = this.modo === 'T2'; O[112] = this.modo === 'AUT'; O[113] = this.modo === 'EXT'; O[114] = this.modo === 'EXT'; O[115] = !this.movendo(); O[116] = false;
  }
  /** telegrama do robô para o CLP (8 bytes do mapa) */
  redeSaidas() {
    const b = Buffer.alloc(MR.BYTES_ROBO);
    for (const t of MR.DO_ROBO) {
      if (t.n === 'Pgno_Atual') MR.porBits(b, t.bit, 8, this.ext.pgno); else if (t.n === 'Contador_Pecas') b.writeInt16LE(this.contador(), 6);
      else MR.porBits(b, t.bit, 1, (t.cel ? this.IN[t.cel] : this.OUT[101 + t.bit]) ? 1 : 0);
    }
    return b;
  }
  contador() { const a = this.av || {}; return a.cenario === 'treinamento' ? Math.round((a.cobertura || 0) * 100) : (a.nosNinhos || a.noPalete || a.noPaleteCx || a.naSaida || 0); }
  /** CLP virtual da tela: faz a sequência do Automático Externo que o programa do CLP teria de fazer */
  passoDemo(dt) {
    const d = this.demo, b = new Uint8Array(MR.BYTES_CLP), O = this.OUT; d.t += dt;
    const por = (nome, val) => { const t = MR.DO_CLP.find((x) => x.n === nome); MR.porBits(b, t.bit, t.bits || 1, val); };
    por('Mov_Enable', 1); por('Drives_Off', 1); por('Pgno', d.pgno);
    const vai = (f) => { d.fase = f; d.t = 0; };
    if (this.demonst && this.modo !== 'EXT') { this.encerrarDemonst('o modo de operação foi trocado no smartPAD'); return; }
    if (this.modo !== 'EXT') d.fase = 0;
    else if (d.fase === 0) vai(1);
    else if (d.fase === 1) { if (O[101]) vai(2); else por('Drives_On', d.t % 0.6 < 0.3 ? 1 : 0); }                    // liga os acionamentos
    else if (d.fase === 2) { if (!O[101]) vai(1); else if (!O[104]) vai(3); else por('Conf_Mess', d.t % 0.6 < 0.3 ? 1 : 0); }                   // confirma mensagens
    else if (d.fase === 3) { if (!O[101] || O[104]) vai(1); else if (O[107]) vai(4); else por('Ext_Start', d.t % 0.6 < 0.3 ? 1 : 0); }                    // parte o CELL
    else if (d.fase === 4) { if (!O[101] || O[104]) vai(1); else if (O[106]) vai(6); else if (!O[105] && this.sel && d.t > 0.5) por('Ext_Start', d.t % 0.6 < 0.3 ? 1 : 0); else if (O[105] && d.t > 0.3 && (d.repetir || !d.feito) && this.celulaPronta()) vai(5); }     // espera o pedido de programa; se uma parada (emergência, porta) interrompeu o programa no meio, continua dali
    else if (d.fase === 5) { por('Pgno_Valid', 1); if (O[106] || d.t > 1) { d.feito = true; vai(6); } }               // número válido
    else if (d.fase === 6) { if (!O[101] || O[104]) vai(1); else if (!O[106] && O[105]) vai(4); else if (!O[106] && !O[105] && d.t > 0.5) por('Ext_Start', d.t % 0.6 < 0.3 ? 1 : 0); }
    this.redeEscrever('demo', b);
  }

  // ---------------------------------------------------------------- posição atual
  // ---------------------------------------------------------------- Demonstração de um clique
  // Liga o CLP virtual em AUT EXT e roda uma cópia intacta do programa de fábrica do cenário, com as Tools e Bases de fábrica.
  // O CLP real (se houver) fica ignorado; programas, ferramentas, bases e missões do aluno não são tocados nem gravados.
  // E-stop, porta e cortina de luz continuam valendo: a demonstração não passa por cima da segurança.
  demonstracao(on, cen) {
    if (!on) return this.encerrarDemonst('encerrada pelo usuário');
    if (!CENARIOS[cen]) cen = 'caixas';
    if (this.emerg || this.emergCel) return { ok: false, erro: 'Solte a parada de emergência antes de iniciar a demonstração: ela não passa por cima da segurança.' };
    if (!this.portaFechada) return { ok: false, erro: 'Feche a porta da célula antes de iniciar a demonstração.' };
    if (this.demonst) this.encerrarDemonst(null);
    if (this.sel && this.sel.estado === 'rodando') this.parar();
    const fab = PG.fabrica(this).find((x) => x.cenario === cen); if (!fab) return { ok: false, erro: 'Cenário sem programa de demonstração.' };
    const pgno = Number(Object.keys(MR.PGNO_PADRAO).find((k) => MR.PGNO_PADRAO[k] === fab.nome));
    const nome = 'demo_' + fab.nome.replace(/^ex_/, ''); fab.nome = nome; fab.fabrica = true; fab.oculto = true; fab.coment = 'Demonstração: ' + fab.coment;
    this.demonst = { cen, prog: nome, pgno, fins: 0, feitos: 0, trocando: false, salvo: { modo: this.modo, tools: this.tools, bases: this.bases, pov: this.pov } };
    this.tools = JSON.parse(this.fabTools).map((t) => dadoF(t.nome, limpaPos(t))); this.bases = JSON.parse(this.fabBases).map((b) => dadoF(b.nome, limpaPos(b)));
    this.progs[nome] = fab;
    this.mov = null; this.movAnt = null; this.sel = null; this.aberto = null; this.cal = null; this.ext = { cell: false, pede: false, pgno: 0 };
    if (this.cel.id !== cen) this.cel.trocar(cen); else this.cel.comando({ acao: 'repor' });
    this.OUT.fill(false); this.pulsos = []; this.toolAt = this.cel.ferramenta; this.baseAt = 0; this.colidindo = false; this.nCol = 0;
    this.q = R.home.slice(); this.jog.teclas = [0, 0, 0, 0, 0, 0]; this.jog.mouse = null;
    if (!this.protOk && !(this.cel.id === 'caixas' && this.cel.cort.inter)) { this.protOk = true; this.log('Demonstração: RESET PROTEÇÃO (porta fechada)'); }
    this.modo = 'EXT'; this.modoPend = 'EXT'; this.chave = false; this.runMode = 'GO'; this.driveCmd = false;
    this.habil = 0; this._habil = 0; this.drives = false; this.pov = 100;      // sai do jog: solta a habilitação e desliga os acionamentos do T1; o CLP virtual liga os do AUT EXT
    this.tiraMsg('espera');
    this.demo = { pgno, repetir: true, fase: 0, t: 0, feito: false };
    this.log(`Demonstração iniciada: ${this.cel.def.nome} (CLP virtual em AUT EXT, programa ${nome})`);
    this.dica(`Demonstração: o CLP virtual liga os acionamentos, dá o Ext_Start e pede o programa nº ${pgno}. O robô repete o ciclo sozinho. Para parar, toque em "Encerrar demonstração" no topo.`);
    this.gravar(); return { ok: true };
  }
  encerrarDemonst(motivo) {
    const D = this.demonst; if (!D) return { ok: true };
    if (this.sel && this.sel.estado === 'rodando') this.parar();
    this.mov = null; this.movAnt = null; this.sel = null; this.aberto = null; this.ext = { cell: false, pede: false, pgno: 0 };
    this.demo = null; this.rede.clp.fill(0); this.rede.fonte = null; this.rede.ignorado = null; this.rede.ant = {};
    this.tools = D.salvo.tools; this.bases = D.salvo.bases; delete this.progs[D.prog];
    this.modo = D.salvo.modo; this.modoPend = this.modo; this.pov = D.salvo.pov; this.driveCmd = false; this.toolAt = this.cel.ferramenta; this.baseAt = 0;
    this.demonst = null;
    if (motivo) { this.log(`Demonstração encerrada (${motivo})`); this.dica(`Demonstração encerrada (${motivo}). O robô voltou ao modo ${this.modo} com os seus programas, ferramentas e bases; use "Repor peças" em Célula se quiser começar do zero.`); }
    return { ok: true };
  }
  /** por que a demonstração está parada (vazio = rodando) */
  motivoDemo() {
    if (!this.demonst) return '';
    if (this.emerg) return 'Parada: solte a emergência do smartPAD.';
    if (this.emergCel) return 'Parada: solte a emergência do painel da célula.';
    if (!this.portaFechada) return 'Parada: feche a porta da célula e dê o RESET PROTEÇÃO.';
    if (!this.protOk) return 'Parada: dê o RESET PROTEÇÃO (botão azul da coluna).';
    if (this.pov <= 0) return 'Parada: a velocidade do programa (POV) está em 0 %.';
    return '';
  }
  /** antes de dar o próximo número de programa, o CLP virtual prepara a célula: troca o palete cheio ou repõe as peças */
  celulaPronta() {
    const D = this.demonst; if (!D || D.fins <= D.feitos) return true;
    if (D.cen === 'caixas') {
      if (!D.trocando) { const r = this.cel.trocarPalete(); if (r.ok) { D.trocando = true; this.dica('Demonstração: palete cheio. O transportador leva o palete pronto pela cortina de luz (muting) e traz um vazio; o robô espera em HOME.'); } return false; }
      if (this.cel.pal.fase || !this.IN[14]) return false;
      D.trocando = false;
    } else { this.cel.comando({ acao: 'repor' }); this.OUT[1] = false; this.OUT[9] = false; }
    D.feitos = D.fins; return true;
  }

  flange() { return K.direta(this.q); }
  tcpF(q = this.q, tool = this.toolAt, base = this.baseAt) { return K.fMul(K.fMul(K.fInv(this.bases[base].f), K.direta(q)), this.tools[tool].f); }
  posAtual(tool = this.toolAt, base = this.baseAt) { const p = K.fParaPos(this.tcpF(this.q, tool, base)); p.q = this.q.map((v) => arred(v)); return p; }
  /** ponto (em base, com ferramenta) -> eixos; ref = configuração ensinada */
  eixosDe(P, tool, base, ref) { return K.inversa(K.fMul(K.fMul(this.bases[base].f, K.posParaF(P)), K.fInv(this.tools[tool].f)), ref || P.q || this.q); }
  erroIK(r) {
    if (r.erro === 'limite') this.msg('ack', `Software limit switch ${r.sinal}A${r.eixo}`, { num: 205 }); else this.msg('ack', 'Work envelope exceeded', { num: 1342 });
  }

  // ================================================================ JOG (T1)
  passoJog(dt) {
    const j = this.jog, teclas = j.teclas.some((v) => v), mouse = j.mouse && (K.norma(j.mouse.v) > 0.05 || K.norma(j.mouse.w) > 0.05);
    if (!teclas && !mouse) return;
    if (this.modo !== 'T1') { this.dica('O jog só funciona em T1 (no manual: T2 não permite deslocamento manual).'); j.teclas = [0, 0, 0, 0, 0, 0]; j.mouse = null; return; }
    if (!this.podeMover(false)) { j.teclas = [0, 0, 0, 0, 0, 0]; j.mouse = null; return; }
    if (this.sel && this.sel.bco) { this.sel.bco = false; }
    if (this.mov) this.largarMov();                                            // movimento interrompido do programa: será refeito pela BCO
    const k = this.hov / 100, inc = INCS[j.inc];
    let qN = this.q.slice();
    if (teclas && j.sc === 'eixos') {
      for (let i = 0; i < 6; i++) {
        if (!j.teclas[i]) continue;
        let d = j.teclas[i] * JOG_EIXO[i] * k * dt;
        if (inc) { const resta = inc[1] - j.feito[i]; if (resta <= 1e-9) continue; d = Math.sign(d) * Math.min(Math.abs(d), resta); j.feito[i] += Math.abs(d); }
        const v = qN[i] + d;
        if (v < R.lim[i][0] || v > R.lim[i][1]) { this.msg('ack', `Software limit switch ${v > R.lim[i][1] ? '+' : '-'}A${i + 1}`, { num: 205 }); j.teclas = [0, 0, 0, 0, 0, 0]; qN[i] = Math.max(R.lim[i][0], Math.min(R.lim[i][1], v)); break; }
        qN[i] = v;
      }
    } else {
      // cartesiano: X Y Z (mm) e A B C = giro em torno de Z, Y, X do sistema escolhido, com o TCP parado
      const sc = teclas ? j.sc : j.scMouse, v = [0, 0, 0], w = [0, 0, 0];
      if (teclas) for (let i = 0; i < 6; i++) {
        if (!j.teclas[i]) continue;
        let d = j.teclas[i] * (i < 3 ? V_T1 : 40) * k * dt;
        if (inc) { const lim = i < 3 ? inc[0] : inc[1], resta = lim - j.feito[i]; if (resta <= 1e-9) continue; d = Math.sign(d) * Math.min(Math.abs(d), resta); j.feito[i] += Math.abs(d); }
        if (i < 3) v[i] = d; else w[[2, 1, 0][i - 3]] = d;                    // A->Z, B->Y, C->X
      } else { for (let i = 0; i < 3; i++) { v[i] = j.mouse.v[i] * V_T1 * k * dt; w[i] = j.mouse.w[i] * 40 * k * dt; } }
      const Fw = K.fMul(K.direta(this.q), this.tools[this.toolAt].f);         // TCP em WORLD
      const Rs = sc === 'tool' ? Fw.R : sc === 'base' ? this.bases[this.baseAt].f.R : K.I3();
      const dp = K.mv(Rs, v), ang = K.norma(w);
      let Rn = Fw.R; if (ang > 0) Rn = K.mm(K.rotEixo(K.mv(Rs, w), ang * K.D2R), Fw.R);
      const alvo = K.fMul({ p: K.add(Fw.p, dp), R: Rn }, K.fInv(this.tools[this.toolAt].f));
      const r = K.inversa(alvo, this.q);
      if (!r.q) { this.erroIK(r); j.teclas = [0, 0, 0, 0, 0, 0]; j.mouse = null; return; }
      if (r.q.some((x, i) => Math.abs(x - this.q[i]) > 25)) { this.dica('Singularidade: perto de A5 = 0° o punho precisaria girar rápido demais. Saia com o jog por eixo (A5).'); j.teclas = [0, 0, 0, 0, 0, 0]; j.mouse = null; return; }
      qN = r.q;
      if (sc === 'world' && teclas) for (let i = 0; i < 3; i++) this.mem.world[i] += Math.abs(v[i]);
      if (sc === 'tool' && teclas) this.mem.toolZ += Math.abs(v[2]);
    }
    // limite de 250 mm/s no TCP também no jog por eixo
    const p0 = K.fMul(K.direta(this.q), this.tools[this.toolAt].f).p, p1 = K.fMul(K.direta(qN), this.tools[this.toolAt].f).p;
    const vel = K.norma(K.sub(p1, p0)) / dt;
    if (vel > V_T1 * 1.001) { const f = V_T1 / vel; qN = qN.map((x, i) => this.q[i] + (x - this.q[i]) * f); }
    if (j.sc === 'eixos' && teclas) for (let i = 0; i < 6; i++) this.mem.eixos[i] += Math.abs(qN[i] - this.q[i]);
    this.q = qN;
  }

  // ================================================================ movimentos (PTP / LIN / CIRC)
  /** planeja um movimento a partir dos eixos q0.  alvo: { q } (PTP) ou { F: frame do TCP em WORLD } (LIN/CIRC) */
  planejar(tipo, q0, d) {
    const m = { tipo, q0: q0.slice(), u: 0, v: 0, cont: !!d.cont, linha: d.linha, tool: d.tool, manual: !!d.manual, bco: !!d.bco, qUlt: q0.slice(), acel: 1 / 0.3 };
    const ft = this.tools[d.tool].f;
    if (tipo === 'ptp') {
      m.q1 = d.q.slice(); let T = 0;
      for (let i = 0; i < 6; i++) T = Math.max(T, Math.abs(m.q1[i] - m.q0[i]) / (R.vmax[i] * d.vel / 100));
      m.T = T;
    } else {
      m.ft = ft; m.T0 = K.fMul(K.direta(q0), ft); m.T1 = d.F;
      if (tipo === 'circ') {
        m.circ = K.circulo(m.T0.p, d.Faux.p, m.T1.p);
        if (!m.circ) { this.dica('CIRC: os três pontos estão em linha reta (ou repetidos); não definem um círculo.'); return null; }
        m.len = m.circ.raio * m.circ.ang;
      } else m.len = K.norma(K.sub(m.T1.p, m.T0.p));
      m.T = Math.max(m.len / (d.vel * 1000), K.anguloEntre(m.T0.R, m.T1.R) / 200);
      const r = K.inversa(K.fMul(m.T1, K.fInv(ft)), q0); m.q1 = r.q || null; m.fimErro = r.q ? null : r;
    }
    return m;
  }
  /** eixos do movimento m no parâmetro u (0..T) */
  eixosEm(m, u) {
    const s = m.T > 1e-9 ? Math.min(1, u / m.T) : 1;
    if (m.tipo === 'ptp') return m.q0.map((v, i) => v + (m.q1[i] - v) * s);
    let p;
    if (m.tipo === 'circ') { const c = m.circ; p = K.add(c.c, K.mv(K.rotEixo(c.n, c.ang * s), c.r0)); }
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
  passoMov(dt, pausar) {
    const m = this.mov; if (!m) return true;
    const t1 = this.modo === 'T1';
    let ov = pausar ? 0 : (m.manual ? this.hov : this.pov) / 100;
    if (m.bco) ov = Math.min(ov, 0.3);
    let du = this.avancar(m, dt, ov), duA = this.movAnt ? this.avancar(this.movAnt, dt, ov) : 0;
    const calc = (k) => {
      const q = this.eixosEm(m, m.u + du * k);
      if (!this.movAnt) return q;
      const qa = this.eixosEm(this.movAnt, this.movAnt.u + duA * k);
      return q.map((v, i) => v + qa[i] - m.q0[i]);                          // sobreposição: arredonda o canto (CONT)
    };
    let qN = calc(1);
    const ft = this.tools[m.tool].f, vel = K.norma(K.sub(K.fMul(K.direta(qN), ft).p, K.fMul(K.direta(this.q), ft).p)) / dt;
    const vmax = t1 || m.bco ? V_T1 : Infinity;
    if (vel > vmax * 1.001) { const k = vmax / vel; qN = calc(k); du *= k; duA *= k; m.v = du / dt; if (this.movAnt) this.movAnt.v = duA / dt; }
    const err = m.erro || (this.movAnt && this.movAnt.erro);
    if (err) {
      m.erro = null; if (this.movAnt) this.movAnt.erro = null;
      this.paradaImediata(); this.mov = null;
      if (err.erro === 'sing') { this.msg('ack', 'Work envelope exceeded', { num: 1342 }); this.dica('O movimento linear passa por uma singularidade (A5 perto de 0°). Mude a orientação do ponto ou use PTP neste trecho.'); }
      else this.erroIK(err);
      return false;
    }
    if (!R.lim.every((l, i) => qN[i] >= l[0] - 1e-6 && qN[i] <= l[1] + 1e-6)) {
      const i = qN.findIndex((v, k) => v < R.lim[k][0] - 1e-6 || v > R.lim[k][1] + 1e-6);
      this.paradaImediata(); this.mov = null; this.msg('ack', `Software limit switch ${qN[i] > R.lim[i][1] ? '+' : '-'}A${i + 1}`, { num: 205 }); return false;
    }
    this.q = qN; m.u += du;
    if (this.movAnt) { this.movAnt.u += duA; if (this.movAnt.u >= this.movAnt.T - 1e-9) this.movAnt = null; }
    if (m.u >= m.T - 1e-9 && !this.movAnt) { this.q = this.eixosEm(m, m.T); if (m.tipo !== 'ptp' && m.q1) this.q = m.q1.slice(); this.mov = null; return true; }
    return false;
  }

  // ================================================================ interpretador
  selecionar(nome) {
    const p = this.progs[nome]; if (!p) return { ok: false, erro: 'programa não existe' };
    if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'pare o programa antes' };
    const { cod, erros } = PG.compilar(p);
    this.sel = { nome, pc: 0, estado: 'pronto', cod, erros, vars: {}, tipos: {}, lacos: {}, bco: false, espera: null, ultMov: -1, velPtp: 100, velCp: 2, tool: this.toolAt, base: this.baseAt, segura: false, ciclos: 0 };
    this.mov = null; this.movAnt = null; this.aberto = null; this.tiraMsg('espera');
    for (const e of erros) this.dica(`Programa ${nome}, linha ${e.linha + 1}: ${e.msg}`);
    return { ok: true };
  }
  cancelar() { if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'pare o programa antes' }; this.sel = null; this.mov = null; this.movAnt = null; this.tiraMsg('espera'); return { ok: true }; }
  resetar() { if (!this.sel) return { ok: false }; return this.selecionar(this.sel.nome); }
  recompilar() { const s = this.sel; if (!s) return; const r = PG.compilar(this.progs[s.nome]); s.cod = r.cod; s.erros = r.erros; }

  /** tecla Start (on = pressionada). Em T1/T2 o programa só anda com a tecla segurada. */
  start(on, tras) {
    const s = this.sel;
    if (!on) { if (s && s.segura && (this.modo === 'T1' || this.modo === 'T2') && s.estado === 'rodando') { s.estado = 'parado'; this.congelar(); } if (s) s.segura = false; return { ok: true }; }
    if (!s) { this.dica('Nenhum programa selecionado: no Navegador, marque o programa e toque em "Select".'); return { ok: false }; }
    if (s.erros.length) { this.dica(`O programa tem erro na linha ${s.erros[0].linha + 1}: ${s.erros[0].msg}`); return { ok: false }; }
    if (this.demonst) { this.dica(this.motivoDemo() || 'Demonstração: não precisa do Start. O CLP virtual dá a partida sozinho e o robô repete o ciclo.'); return { ok: false }; }
    if (this.modo === 'EXT') { this.dica('Em AUT EXT quem dá a partida é o CLP (sinal Ext_Start). Use o botão Rede e CLP para ver os sinais ou ligar o CLP virtual.'); return { ok: false }; }
    if (!this.podeMover(false)) return { ok: false };
    if ((this.modo === 'AUT') && this.runMode !== 'GO') this.runMode = 'GO';
    if (s.estado === 'fim') { const b = s.ciclos, bc = s.bco; this.selecionar(s.nome); this.sel.bco = bc; this.sel.ciclos = b; }
    this.tiraMsg('bco');
    const p = this.sel;
    p.segura = true; p.tras = !!tras; p.estado = 'rodando'; this.startVivo = 0.6;
    if (this.mov && this.mov.manual) this.mov = null;
    return { ok: true };
  }
  parar() { const s = this.sel; if (s && s.estado === 'rodando') { s.estado = 'parado'; s.segura = false; this.congelar(); } return { ok: true }; }

  amb() {
    const s = this.sel, self = this;
    return { ler(nome, idx) {
      if (nome === '$IN') return !!self.IN[idxOk(idx)]; if (nome === '$OUT') return !!self.OUT[idxOk(idx)];
      if (nome === '$POS_ACT') { const p = self.posAtual(s.tool, s.base); return { X: p.x, Y: p.y, Z: p.z, A: p.a, B: p.b, C: p.c }; }
      if (nome === 'TOOL_DATA') return { __td: idxOk(idx, 16) }; if (nome === 'BASE_DATA') return { __bd: idxOk(idx, 32) };
      if (nome in s.vars) { const v = s.vars[nome]; return v && typeof v === 'object' ? Object.assign({}, v) : v; }
      if (nome[0] === 'X' && self.progs[s.nome].pontos[nome.slice(1)]) { const P = self.progs[s.nome].pontos[nome.slice(1)]; return { X: P.x, Y: P.y, Z: P.z, A: P.a, B: P.b, C: P.c, __q: P.q }; }
      throw new Error(`variável ${nome} não declarada`);
    } };
  }

  passoPrograma(dt) {
    const s = this.sel, prog = this.progs[s.nome];
    try {
      for (let guarda = 0; guarda < 200; guarda++) {
        // ---- movimento em andamento
        if (this.mov) {
          const m = this.mov;
          if (m.cont && m.freando && !this.movAnt && !m.bco && this.runMode === 'GO' && !s.tras) {      // CONT: emenda no próximo movimento
            const prox = m.q1 ? this.proximoMovimento(m.linha) : null;
            if (prox !== null) { s.pc = prox; const n = this.iniciarMovimento(prog.linhas[prox], s.cod[prox], prox, m.q1); if (n) { this.movAnt = m; this.mov = n; s.pc = prox + 1; } else return; }
          }
          const fim = this.passoMov(dt);
          if (!fim) { if (!this.mov) s.estado = 'parado'; return; }
          s.ultMov = m.linha;
          if (m.bco) { s.bco = true; s.estado = 'parado'; s.segura = false; this.msg('info', 'Programmed path reached (BCO)', { chave: 'bco' }); this.mem.bco = true; return; }
          if (s.tras) { s.pc = m.linha + 1; s.estado = 'parado'; return; }
          if (this.runMode !== 'GO') { s.estado = 'parado'; s.segura = false; return; }
          return;                                                               // próxima instrução no próximo passo
        }
        if (s.tras) { this.moverParaTras(); if (!this.mov) { s.estado = 'parado'; } return; }
        // ---- espera
        if (s.espera) {
          const e = s.espera;
          if (e.ate !== undefined ? this.t >= e.ate : e.cond()) { s.espera = null; this.tiraMsg('espera'); s.pc++; if (this.passoUnico()) return; continue; }
          return;
        }
        if (s.pc >= prog.linhas.length) { s.estado = 'fim'; return; }
        const l = prog.linhas[s.pc], ins = s.cod[s.pc];
        // ---- formulários inline
        if (l.t === 'end') { s.estado = 'fim'; s.segura = false; s.ciclos++; this.mem.progFim = s.nome; this.mem.fimModo = this.modo; return; }
        if (l.t === 'ptp' || l.t === 'lin' || l.t === 'circ' || (ins && ins.c === 'mov')) {
          const n = this.iniciarMovimento(l, ins, s.pc, this.q);
          if (!n) { s.estado = 'parado'; return; }
          if (!s.bco) {                                                         // coincidência de bloco: PTP lento até o ponto
            if (!n.q1) { this.erroIK(n.fimErro); s.estado = 'parado'; return; }
            const b = this.planejar('ptp', this.q, { q: n.q1, vel: 30, tool: n.tool, linha: s.pc, bco: true }); this.mov = b; s.pc++; continue;
          }
          this.mov = n; s.pc++; continue;
        }
        if (l.t === 'out') { this.OUT[l.n] = l.est; }
        else if (l.t === 'pulse') { this.OUT[l.n] = l.est; this.pulsos.push({ n: l.n, est: l.est, ate: this.t + l.tempo }); }
        else if (l.t === 'wait') { s.espera = { ate: this.t + l.tempo }; continue; }
        else if (l.t === 'waitfor') { const v = l.sinal === 'IN' ? this.IN : this.OUT; s.espera = { cond: () => !!v[l.n] !== l.neg }; if (!s.espera.cond()) this.msg('wait', `Wait for ${l.neg ? 'NOT ' : ''}( ${l.sinal} ${l.n} '${PG.nomeES(l.sinal, l.n)}' )`, { chave: 'espera' }); continue; }
        else if (ins) { const salto = this.executar(ins, s.pc); if (salto === 'espera') continue; if (salto === 'halt') { s.pc++; s.estado = 'parado'; s.segura = false; return; } if (typeof salto === 'number') { s.pc = salto; continue; } }
        s.pc++;
        if (this.passoUnico()) return;
      }
    } catch (e) {
      s.estado = 'parado'; s.segura = false; this.mov = null; this.movAnt = null;
      this.msg('ack', `Program error in line ${s.pc + 1}`, {}); this.dica(`Erro na linha ${s.pc + 1} de ${s.nome}: ${e.message}`);
    }
  }
  passoUnico() { const s = this.sel; if (this.runMode === 'ISTEP') { s.estado = 'parado'; s.segura = false; return true; } return false; }

  /** próxima linha de movimento logo depois de "linha" (pulando só linhas vazias e comentários), ou null */
  proximoMovimento(linha) {
    const s = this.sel, prog = this.progs[s.nome];
    for (let i = linha + 1; i < prog.linhas.length; i++) {
      const l = prog.linhas[i], ins = s.cod[i];
      if (l.t === 'coment' || (l.t === 'krl' && ins && ins.c === 'nop')) continue;
      if (l.t === 'ptp' || l.t === 'lin' || l.t === 'circ' || (ins && ins.c === 'mov')) return i;
      return null;
    }
    return null;
  }

  /** monta o movimento da linha (inline ou KRL) partindo de q0 */
  iniciarMovimento(l, ins, linha, q0) {
    const s = this.sel, prog = this.progs[s.nome];
    if (l.t === 'ptp' && l.p === 'HOME') { s.velPtp = l.vel; return this.planejar('ptp', q0, { q: R.home, vel: l.vel, tool: s.tool, linha }); }
    if (l.t === 'ptp' || l.t === 'lin' || l.t === 'circ') {
      const P = prog.pontos[l.p]; s.tool = l.tool; s.base = l.base; this.toolAt = l.tool; this.baseAt = l.base;
      const Fw = K.fMul(this.bases[l.base].f, K.posParaF(P));
      if (l.t === 'ptp') { s.velPtp = l.vel; const r = this.eixosDe(P, l.tool, l.base, P.q); if (!r.q) { this.erroIK(r); return null; } return this.planejar('ptp', q0, { q: r.q, vel: l.vel, cont: l.cont, tool: l.tool, linha }); }
      s.velCp = l.vel;
      if (l.t === 'lin') return this.planejar('lin', q0, { F: Fw, vel: l.vel, cont: l.cont, tool: l.tool, linha });
      return this.planejar('circ', q0, { F: Fw, Faux: K.fMul(this.bases[l.base].f, K.posParaF(prog.pontos[l.aux])), vel: l.vel, cont: l.cont, tool: l.tool, linha });
    }
    // KRL: PTP / LIN / PTP_REL / LIN_REL com expressão
    const v = KRL.avaliar(ins.alvo, this.amb());
    if (!v || typeof v !== 'object') throw new Error('o destino do movimento precisa ser uma posição');
    const at = K.fParaPos(this.tcpF(q0, s.tool, s.base)), cur = { X: at.x, Y: at.y, Z: at.z, A: at.a, B: at.b, C: at.c }, alvo = {};
    for (const c of ['X', 'Y', 'Z', 'A', 'B', 'C']) alvo[c] = ins.rel ? cur[c] + (v[c] || 0) : (v[c] !== undefined ? v[c] : cur[c]);
    const P = { x: alvo.X, y: alvo.Y, z: alvo.Z, a: alvo.A, b: alvo.B, c: alvo.C };
    if (ins.tipo === 'ptp') { const r = this.eixosDe(P, s.tool, s.base, v.__q || q0); if (!r.q) { this.erroIK(r); return null; } return this.planejar('ptp', q0, { q: r.q, vel: s.velPtp, cont: ins.cont, tool: s.tool, linha }); }
    return this.planejar('lin', q0, { F: K.fMul(this.bases[s.base].f, K.posParaF(P)), vel: s.velCp, cont: ins.cont, tool: s.tool, linha });
  }

  moverParaTras() {
    const s = this.sel, prog = this.progs[s.nome];
    let j = -1; for (let i = (s.ultMov >= 0 ? s.ultMov : s.pc) - 1; i >= 0; i--) { const l = prog.linhas[i]; if (l.t === 'ptp' || l.t === 'lin' || l.t === 'circ') { j = i; break; } }
    if (j < 0) { this.dica('Start para trás: não há movimento anterior gravado.'); return; }
    const l = prog.linhas[j], alvo = l.p === 'HOME' ? { q: R.home } : this.eixosDe(prog.pontos[l.p], l.tool, l.base, prog.pontos[l.p].q);
    if (!alvo.q) { this.erroIK(alvo); return; }
    const at = prog.linhas[s.ultMov >= 0 ? s.ultMov : j];
    if (at && at.t === 'lin' && l.p !== 'HOME') this.mov = this.planejar('lin', this.q, { F: K.fMul(this.bases[l.base].f, K.posParaF(prog.pontos[l.p])), vel: at.vel, tool: l.tool, linha: j });
    else this.mov = this.planejar('ptp', this.q, { q: alvo.q, vel: 30, tool: l.tool || s.tool, linha: j });
  }

  /** executa uma instrução KRL; devolve número (salto), 'espera', 'halt' ou undefined */
  executar(ins, i) {
    const s = this.sel, amb = this.amb(), av = (x) => KRL.avaliar(x, amb);
    switch (ins.c) {
      case 'nop': case 'loop': case 'repeat': case 'endif': return;
      case 'decl': for (const v of ins.vars) { s.tipos[v.n] = ins.tipo; s.vars[v.n] = this.converte(ins.tipo, v.ini ? av(v.ini) : null); } return;
      case 'atrib': this.atribuir(ins.alvo, av(ins.x)); return;
      case 'if': return KRL.bool(av(ins.cond)) ? undefined : (ins.senao !== undefined ? ins.senao + 1 : ins.fim + 1);
      case 'else': return ins.fim + 1;
      case 'for': { const de = KRL.num(av(ins.de)), ate = KRL.num(av(ins.ate)), ps = KRL.num(av(ins.passo)); this.atribuir({ v: ins.n }, de); s.lacos[i] = { ate, ps }; return (ps >= 0 ? de > ate : de < ate) ? ins.fim + 1 : undefined; }
      case 'endfor': { const f = s.cod[ins.ini], L = s.lacos[ins.ini]; const v = s.vars[f.n] + L.ps; this.atribuir({ v: f.n }, v); return (L.ps >= 0 ? v > L.ate : v < L.ate) ? undefined : ins.ini + 1; }
      case 'while': return KRL.bool(av(ins.cond)) ? undefined : ins.fim + 1;
      case 'endwhile': return ins.ini;
      case 'endloop': return ins.ini + 1;
      case 'until': return KRL.bool(av(ins.cond)) ? undefined : ins.ini + 1;
      case 'exit': return s.cod[ins.laco].fim + 1;
      case 'halt': return 'halt';
      case 'waitsec': s.espera = { ate: this.t + Math.max(0, KRL.num(av(ins.x))) }; return 'espera';
      case 'waitfor': s.espera = { cond: () => KRL.bool(KRL.avaliar(ins.cond, this.amb())) }; if (!s.espera.cond()) this.msg('wait', 'Wait for condition', { chave: 'espera' }); return 'espera';
      case 'bas': { const x = KRL.num(av(ins.x));
        if (ins.q === '#VEL_PTP') s.velPtp = Math.max(1, Math.min(100, x)); else if (ins.q === '#VEL_CP') s.velCp = Math.max(0.001, Math.min(2, x));
        else if (ins.q === '#TOOL') { s.tool = idxOk(x, 16); this.toolAt = s.tool; } else { s.base = idxOk(x, 32, 0); this.baseAt = s.base; } return; }
    }
  }
  converte(tipo, v) {
    if (tipo === 'INT') return v === null ? 0 : Math.round(KRL.num(v));
    if (tipo === 'REAL') return v === null ? 0 : KRL.num(v);
    if (tipo === 'BOOL') return v === null ? false : KRL.bool(v);
    const o = { X: 0, Y: 0, Z: 0, A: 0, B: 0, C: 0 }; if (v && typeof v === 'object') for (const k in v) if (k in o || k === '__q') o[k] = v[k]; return o;
  }
  atribuir(alvo, v) {
    const s = this.sel;
    if (alvo.v === '$OUT') { this.OUT[idxOk(KRL.avaliar(alvo.idx, this.amb()))] = KRL.bool(v); return; }
    if (alvo.v === '$TOOL') { if (!v || v.__td === undefined) throw new Error('use $TOOL = TOOL_DATA[n]'); s.tool = v.__td; this.toolAt = v.__td; return; }
    if (alvo.v === '$BASE') { if (!v || v.__bd === undefined) throw new Error('use $BASE = BASE_DATA[n]'); s.base = v.__bd; this.baseAt = v.__bd; return; }
    if (alvo.de && alvo.de.v === '$VEL' && alvo.comp === 'CP') { s.velCp = Math.max(0.001, Math.min(2, KRL.num(v))); return; }
    if (alvo.v !== undefined) { if (alvo.v[0] === '$') throw new Error(`${alvo.v} não pode ser escrita (ou não está simulada)`); if (!(alvo.v in s.vars)) throw new Error(`variável ${alvo.v} não declarada (use DECL)`); s.vars[alvo.v] = this.converte(s.tipos[alvo.v], v); return; }
    if (alvo.de && alvo.de.v !== undefined && typeof s.vars[alvo.de.v] === 'object') { if (!(alvo.comp in s.vars[alvo.de.v])) throw new Error(`componente .${alvo.comp} não existe`); s.vars[alvo.de.v][alvo.comp] = KRL.num(v); delete s.vars[alvo.de.v].__q; return; }
    throw new Error('atribuição não suportada');
  }

  // ================================================================ comandos da tela
  comando(c) {
    let r; try { r = this._comando(c) || { ok: true }; } catch (e) { r = { ok: false, erro: e.message }; }
    if (r.ok === false && r.erro) this.dica(r.erro);
    return r;
  }
  _comando(c) {
    switch (c.tipo) {
      // ---------------- teclas e chaves do smartPAD
      case 'emerg': this.emerg = !!c.on; return;
      case 'habil': this.habil = [0, 1, 2].includes(c.pos) ? c.pos : 0; return;
      case 'chave': if (c.on && this.demonst) this.encerrarDemonst('a chave do smartPAD foi girada');
        if (c.on && this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Troca de modo: primeiro pare o programa (no manual: "make sure no program is running").' };
        if (c.on) { this.chave = true; this.modoPend = this.modo; } else if (this.chave) { this.chave = false; if (this.modoPend !== this.modo) { this.modo = this.modoPend; this.driveCmd = false; this.paradaImediata(); this.ext = { cell: false, pede: false, pgno: 0 }; if (this.modo !== 'T1' && this.modo !== 'T2') this.protOk = this.portaFechada && this.protOk; this.mem.modos = Object.assign(this.mem.modos || {}, { [this.modo]: true }); } } return;
      case 'modo': if (!this.chave) return { ok: false, erro: 'Gire primeiro a chave do gerenciador de conexão.' }; if (['T1', 'T2', 'AUT', 'EXT'].includes(c.m)) this.modoPend = c.m; return;
      case 'start': return this.start(!!c.on, false);
      case 'startTras': if (c.on && this.modo !== 'T1' && this.modo !== 'T2') return { ok: false, erro: 'Start para trás só em T1 ou T2.' }; return this.start(!!c.on, true);
      case 'stop': return this.parar();
      case 'jog': if (c.i >= 0 && c.i < 6) { const d = Math.sign(c.dir || 0); if (this.jog.teclas[c.i] !== d) this.jog.feito[c.i] = 0; this.jog.teclas[c.i] = d; this.jog.vivo = 0.5; } return;
      case 'jogVivo': if (this.jog.teclas.some((v) => v)) this.jog.vivo = 0.5; if (this.jog.mouse) this.jog.mouseVivo = 0.5; this.startVivo = 0.6; return;
      case 'mouse': this.jog.mouse = c.v ? { v: lim3(c.v), w: lim3(c.w || [0, 0, 0]) } : null; this.jog.mouseVivo = 0.5; return;
      case 'pov': this.pov = c.v !== undefined ? clampI(c.v, 0, 100) : degrau(this.pov, c.delta); return;
      case 'hov': this.hov = c.v !== undefined ? clampI(c.v, 0, 100) : degrau(this.hov, c.delta); return;
      // ---------------- smartHMI
      case 'drives': if (this.modo === 'T1' || this.modo === 'T2') return { ok: false, erro: 'Em T1/T2 os acionamentos ligam com o botão de habilitação.' }; this.driveCmd = !!c.on; if (!c.on) this.paradaImediata(); return;
      case 'runMode': if (['GO', 'MSTEP', 'ISTEP'].includes(c.m)) { if (c.m === 'ISTEP' && this.grupo !== 'Expert') return { ok: false, erro: 'Single Step (#ISTEP) só no grupo Expert.' }; this.runMode = c.m; } return;
      case 'toolBase': if (c.tool !== undefined) this.toolAt = idxOk(c.tool, 16, 0); if (c.base !== undefined) this.baseAt = idxOk(c.base, 32, 0); return;
      case 'jogSC': if (['eixos', 'world', 'base', 'tool'].includes(c.sc)) this.jog.sc = c.sc; if (['world', 'base', 'tool'].includes(c.mouse)) this.jog.scMouse = c.mouse; return;
      case 'inc': if (String(c.v) in INCS) this.jog.inc = Number(c.v); return;
      case 'grupo': if (c.g === 'Expert' && c.senha !== 'kuka') return { ok: false, erro: 'Senha incorreta (a senha de fábrica do KSS é "kuka").' }; if (['Operator', 'User', 'Expert'].includes(c.g)) { this.grupo = c.g; if (c.g !== 'Expert' && this.runMode === 'ISTEP') this.runMode = 'GO'; } return;
      case 'msgOk': { const m = this.msgs.find((x) => x.id === c.id) || this.msgs.filter((x) => x.tipo === 'ack' || x.tipo === 'info').pop(); if (m && (m.tipo === 'ack' || m.tipo === 'info')) { this.msgs = this.msgs.filter((x) => x !== m); if (m.chave === 'ackEstop' && this.mem.emergCiclo === 2) this.mem.emergCiclo = 3; } return; }
      case 'msgTodas': if (this.msgs.some((m) => m.chave === 'ackEstop') && this.mem.emergCiclo === 2) this.mem.emergCiclo = 3; this.msgs = this.msgs.filter((m) => m.tipo !== 'ack' && m.tipo !== 'info'); return;
      case 'saida': { if (this.modo !== 'T1' && this.modo !== 'T2') return { ok: false, erro: 'Forçar saídas pela tela só em T1/T2.' }; if (this.habil !== 1) return { ok: false, erro: 'Para mudar o valor de uma saída, segure o botão de habilitação (como no manual).' }; this.OUT[idxOk(c.n)] = !!c.v; return; }
      // ---------------- programas
      case 'prog.novo': { const n = nomeOk(c.nome); if (!n) return { ok: false, erro: 'Nome inválido: use letras, números e _ (até 24), começando por letra.' }; if (this.progs[n]) return { ok: false, erro: 'Já existe um programa com esse nome.' }; this.progs[n] = PG.programaNovo(n); this.progs[n].cenario = this.cel.id; this.mem.progNovo = n; this.gravar(); return { ok: true, nome: n }; }
      case 'prog.sel': return this.selecionar(c.nome);
      case 'prog.abrir': if (!this.progs[c.nome]) return { ok: false, erro: 'programa não existe' }; if (this.sel && this.sel.nome === c.nome) return { ok: true }; this.aberto = c.nome; return;
      case 'prog.fechar': this.aberto = null; return;
      case 'prog.cancelar': return this.cancelar();
      case 'prog.reset': return this.resetar();
      case 'prog.excluir': if (this.sel && this.sel.nome === c.nome) return { ok: false, erro: 'Cancele a seleção antes de excluir.' }; if (this.progs[c.nome] && this.progs[c.nome].fabrica) return { ok: false, erro: 'Os exemplos de fábrica não podem ser excluídos (duplique e altere a cópia).' }; delete this.progs[c.nome]; if (this.aberto === c.nome) this.aberto = null; this.gravar(); return;
      case 'prog.duplicar': { const n = nomeOk(c.novo); if (!n || this.progs[n] || !this.progs[c.nome]) return { ok: false, erro: 'Nome inválido ou já usado.' }; const p = JSON.parse(JSON.stringify(this.progs[c.nome])); p.nome = n; delete p.fabrica; this.progs[n] = p; this.gravar(); return { ok: true, nome: n }; }
      case 'ensinar': return { ok: true, pos: this.posAtual(idxOk(c.tool, 16, 0), idxOk(c.base, 32, 0)) };
      case 'lin.inserir': case 'lin.alterar': case 'lin.excluir': case 'lin.touchup': case 'lin.bloco': return this.editar(c);
      // ---------------- dados de ferramenta/base e calibração
      case 'tool.set': { const n = idxOk(c.n, 16); this.tools[n] = dadoF(String(c.nome || '').slice(0, 24), limpaPos(c)); this.gravar(); return; }
      case 'base.set': { const n = idxOk(c.n, 32); this.bases[n] = dadoF(String(c.nome || '').slice(0, 24), limpaPos(c)); this.gravar(); return; }
      case 'cal.iniciar': if (!['xyz4', 'base3'].includes(c.metodo)) return { ok: false }; this.cal = { metodo: c.metodo, n: idxOk(c.n, c.metodo === 'xyz4' ? 16 : 32), nome: String(c.nome || '').slice(0, 24), pts: [], tool: this.toolAt }; return;
      case 'cal.ponto': return this.calPonto();
      case 'cal.salvar': return this.calSalvar();
      case 'cal.cancelar': this.cal = null; return;
      // ---------------- célula
      case 'cenario': if (this.demonst) this.encerrarDemonst('o cenário foi trocado');
        if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Pare o programa antes de trocar o cenário.' }; if (!this.cel.trocar(c.id)) return { ok: false }; this.OUT.fill(false); this.pulsos = []; this.toolAt = this.cel.ferramenta; this.baseAt = 0; this.colidindo = false; this.nCol = 0; if (this.sel) this.selecionar(this.sel.nome); this.gravar(); return;
      case 'celula': if (c.acao === 'repor') { if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Pare o programa antes de repor as peças.' }; this.OUT[1] = false; this.OUT[9] = false; this.nCol = 0; }
        if (c.acao === 'trocarPalete' && this.mov) return { ok: false, erro: 'Troca de palete recusada: o robô está em movimento. Espere ele parar fora do posto (HOME).' };
        return this.cel.comando(c);
      case 'porta': this.portaFechada = !c.aberta; if (c.aberta) this.protOk = false; return;
      case 'protOk': if (!this.portaFechada) return { ok: false, erro: 'Feche a porta da célula antes de confirmar a proteção.' }; if (this.cel.id === 'caixas' && this.cel.cort.inter && !this.cel.cort.mut) return { ok: false, erro: 'Cortina de luz interrompida: libere a passagem antes do RESET PROTEÇÃO.' }; this.protOk = true; return;
      case 'emergCel': this.emergCel = !!c.on; return;
      case 'irHome': if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Pare o programa.' }; this.largarMov(); this.q = R.home.slice(); if (this.sel) this.sel.bco = false; this.colidindo = false; return;
      case 'var.ler': try { return { ok: true, valor: this.varTexto(this.varLer(String(c.nome || ''))) }; } catch (e) { return { ok: false, erro: `Variável: ${e.message}` }; }
      case 'var.set': try { return this.varSet(String(c.nome || ''), String(c.valor || '')); } catch (e) { return { ok: false, erro: `Variável: ${e.message}` }; }
      case 'pgno': { const n = clampI(c.n, 1, 255); if (c.prog && !this.progs[c.prog]) return { ok: false, erro: 'programa não existe' }; if (c.prog) this.rede.pgnoMapa[n] = c.prog; else delete this.rede.pgnoMapa[n]; this.gravar(); return; }
      case 'demonstracao': return this.demonstracao(!!c.on, c.cen);
      case 'demo': if (this.demonst) return { ok: false, erro: 'Encerre primeiro a demonstração (botão no topo).' }; if (c.on) { if (this.rede.fonte === 'eip' || this.rede.fonte === 'modbus') return { ok: false, erro: 'Um CLP de verdade já está conectado: o CLP virtual não entra junto.' }; if (this.modo !== 'EXT') this.dica('CLP virtual ligado. Agora ponha o robô em AUT EXT (chave do smartPAD) com a porta fechada e a proteção confirmada.'); this.demo = { pgno: clampI(c.pgno, 1, 255), repetir: !!c.repetir, fase: 0, t: 0, feito: false }; } else { this.demo = null; this.redeCaiu('demo', 'CLP virtual desligado'); } return;
      case 'missoes.zerar': this.missoesOk = {}; this.mem = { eixos: [0, 0, 0, 0, 0, 0], world: [0, 0, 0], toolZ: 0, emergCiclo: 0 }; this.gravar(); return;
    }
    return { ok: false, erro: `comando desconhecido: ${c.tipo}` };
  }

  // ---------------------------------------------------------------- edição do programa (selecionado em T1, ou aberto)
  editar(c) {
    const nome = c.prog, prog = this.progs[nome];
    if (!prog) return { ok: false, erro: 'programa não existe' };
    const sel = this.sel && this.sel.nome === nome;
    if (!sel && this.aberto !== nome) return { ok: false, erro: 'Selecione ou abra o programa antes de editar.' };
    if (sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Pare o programa antes de editar.' };
    if (this.grupo === 'Operator') return { ok: false, erro: 'O grupo Operator não edita programas: troque para User ou Expert (Configuration > User group).' };
    const ensina = c.tipo === 'lin.touchup' || (c.tipo === 'lin.inserir' && ['ptp', 'lin', 'circ'].includes(c.l && c.l.t));
    if (ensina && this.modo !== 'T1') return { ok: false, erro: 'Ensinar pontos só em T1 (pré-condição do manual).' };
    const i = c.i | 0;
    if (c.tipo === 'lin.bloco') { if (!sel) return { ok: false, erro: 'Seleção de bloco: o programa precisa estar selecionado.' }; if (i < 0 || i >= prog.linhas.length) return { ok: false }; const s = this.sel; s.pc = i; s.bco = false; s.espera = null; s.estado = 'parado'; this.mov = null; this.movAnt = null; this.tiraMsg('espera'); return { ok: true }; }
    if (prog.fabrica) { prog.fabrica = false; prog.mod = true; }
    if (c.tipo === 'lin.excluir') {
      const l = prog.linhas[i]; if (!l || l.t === 'ini' || l.t === 'end') return { ok: false, erro: 'As linhas INI e END não podem ser apagadas.' };
      prog.linhas.splice(i, 1); if (sel && i < this.sel.pc) this.sel.pc--;
    } else if (c.tipo === 'lin.touchup') {
      const l = prog.linhas[i]; if (!l || !['ptp', 'lin', 'circ'].includes(l.t) || l.p === 'HOME') return { ok: false, erro: 'Touch-Up: coloque o cursor em uma linha de movimento com ponto.' };
      const n = c.qual === 'aux' ? l.aux : l.p; prog.pontos[n] = this.posAtual(l.tool, l.base); this.mem.touchup = true;
    } else {
      const l = this.limpaLinha(c.l, prog, c.auxPos); if (l.erro) return { ok: false, erro: l.erro };
      if (c.tipo === 'lin.inserir') { const pos = Math.max(0, Math.min(prog.linhas.length - 1, (c.apos | 0) + 1)); prog.linhas.splice(pos, 0, l); if (sel && pos <= this.sel.pc) this.sel.pc++; }
      else { const a = prog.linhas[i]; if (!a || a.t === 'ini' || a.t === 'end') return { ok: false, erro: 'Esta linha não pode ser alterada.' }; prog.linhas[i] = l; }
    }
    if (sel) this.recompilar();
    this.gravar(); return { ok: true };
  }
  /** valida uma linha vinda do formulário inline; ensina o ponto novo na posição atual */
  limpaLinha(l, prog, auxPos) {
    if (!l || typeof l !== 'object') return { erro: 'linha inválida' };
    const novoPonto = (nome) => { let n = nomeOk(nome); if (!n) { do { n = 'P' + (++prog.np); } while (prog.pontos[n]); } return n; };
    const tb = () => ({ tool: idxOk(l.tool, 16, 0), base: idxOk(l.base, 32, 0) });
    switch (l.t) {
      case 'ptp': case 'lin': {
        if (l.p === 'HOME' && l.t === 'ptp') return { t: 'ptp', p: 'HOME', vel: clampI(l.vel, 1, 100), dat: 'DEFAULT' };
        const f = tb(), p = novoPonto(l.p); if (!prog.pontos[p]) prog.pontos[p] = this.posAtual(f.tool, f.base);
        const num = p.replace(/^\D+/, '') || '1';
        return Object.assign({ t: l.t, p, cont: !!l.cont, vel: l.t === 'ptp' ? clampI(l.vel, 1, 100) : clampF(l.vel, 0.001, 2), dat: nomeOk(l.dat) || (l.t === 'ptp' ? 'PDAT' : 'CPDAT') + num }, f);
      }
      case 'circ': {
        const f = tb(), aux = novoPonto(l.aux); if (!prog.pontos[aux]) { if (!auxPos) return { erro: 'CIRC: ensine primeiro o ponto auxiliar com "Teach Aux".' }; prog.pontos[aux] = limpaPonto(auxPos); }
        const p = novoPonto(l.p); if (!prog.pontos[p]) prog.pontos[p] = this.posAtual(f.tool, f.base);
        return Object.assign({ t: 'circ', aux, p, cont: !!l.cont, vel: clampF(l.vel, 0.001, 2), dat: nomeOk(l.dat) || 'CPDAT' + (p.replace(/^\D+/, '') || '1') }, f);
      }
      case 'out': return { t: 'out', n: idxOk(l.n), est: !!l.est, cont: !!l.cont };
      case 'pulse': return { t: 'pulse', n: idxOk(l.n), est: !!l.est, cont: !!l.cont, tempo: clampF(l.tempo, 0.1, 3) };
      case 'wait': return { t: 'wait', tempo: clampF(l.tempo, 0, 600) };
      case 'waitfor': return { t: 'waitfor', sinal: l.sinal === 'OUT' ? 'OUT' : 'IN', n: idxOk(l.n), neg: !!l.neg, cont: !!l.cont };
      case 'coment': return { t: 'coment', txt: String(l.txt || '').slice(0, 80).replace(/[\r\n]/g, ' ') };
      case 'krl': {
        if (this.grupo !== 'Expert') return { erro: 'Linhas de KRL digitadas: só no grupo Expert (Configuration > User group, senha kuka).' };
        const txt = String(l.txt || '').slice(0, 120).replace(/[\r\n]/g, ' ');
        try { KRL.compilarLinha(txt); } catch (e) { return { erro: `KRL: ${e.message}` }; }
        return { t: 'krl', txt };
      }
    }
    return { erro: 'tipo de linha não suportado' };
  }

  // ---------------------------------------------------------------- Display > Variable > Single
  varLer(nome) {
    const N = nome.trim().toUpperCase(); if (!N) throw new Error('digite o nome');
    const sis = { '$OV_PRO': this.pov, '$OV_JOG': this.hov, '$MODE_OP': '#' + (this.modo === 'EXT' ? 'EX' : this.modo), '$ACT_TOOL': this.toolAt, '$ACT_BASE': this.baseAt, '$PRO_STATE1': '#' + ({ pronto: 'P_RESET', rodando: 'P_ACTIVE', parado: 'P_STOP', fim: 'P_END' }[this.sel ? this.sel.estado : ''] || 'P_FREE'),
      '$PERI_RDY': this.drives, '$VEL_ACT': Math.round(this.vTcp) / 1000 };
    if (N in sis) return sis[N];
    if (N === '$AXIS_ACT') { const o = {}; this.q.forEach((v, i) => { o['A' + (i + 1)] = v; }); return o; }
    const x = KRL.compilarLinha('ZZ = ' + nome).x, self = this;
    return KRL.avaliar(x, this.sel ? this.amb() : { ler(n, i) { if (n === '$IN') return !!self.IN[idxOk(i)]; if (n === '$OUT') return !!self.OUT[idxOk(i)]; if (n === '$POS_ACT') { const p = self.posAtual(); return { X: p.x, Y: p.y, Z: p.z, A: p.a, B: p.b, C: p.c }; } throw new Error(`${n} não existe (selecione o programa para ver as variáveis dele)`); } });
  }
  varTexto(v) { if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v === 'number') return String(Math.round(v * 1000) / 1000); if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => !k.startsWith('__')).map((k) => `${k} ${Math.round(v[k] * 100) / 100}`).join(', ') + '}'; return String(v); }
  varSet(nome, valor) {
    const N = nome.trim().toUpperCase();
    if (this.grupo !== 'Expert') return { ok: false, erro: 'Alterar variável: só no grupo Expert.' };
    if (N === '$OV_PRO') { this.pov = clampI(valor, 0, 100); return { ok: true }; } if (N === '$OV_JOG') { this.hov = clampI(valor, 0, 100); return { ok: true }; }
    if (!this.sel && !/^\$OUT\[/.test(N)) return { ok: false, erro: 'Selecione o programa para alterar as variáveis dele.' };
    if (this.sel && this.sel.estado === 'rodando') return { ok: false, erro: 'Pare o programa antes de alterar a variável.' };
    const ins = KRL.compilarLinha(`${nome} = ${valor}`); if (ins.c !== 'atrib') throw new Error('nome ou valor inválido');
    if (!this.sel) { this.OUT[idxOk(KRL.avaliar(ins.alvo.idx, { ler() { throw new Error('índice inválido'); } }))] = KRL.bool(KRL.avaliar(ins.x, { ler() { throw new Error('use TRUE ou FALSE'); } })); return { ok: true }; }
    this.atribuir(ins.alvo, KRL.avaliar(ins.x, this.amb())); return { ok: true };
  }

  // ---------------------------------------------------------------- calibração (Start-up > Calibrate)
  calPonto() {
    const c = this.cal; if (!c) return { ok: false };
    if (this.modo !== 'T1') return { ok: false, erro: 'Calibração só em T1.' };
    const max = c.metodo === 'xyz4' ? 4 : 3; if (c.pts.length >= max) return { ok: false, erro: 'Todos os pontos já foram medidos: toque em Save.' };
    const F = K.direta(this.q);
    if (c.metodo === 'xyz4') { if (c.pts.some((p) => K.anguloEntre(p.R, F.R) < 8)) return { ok: false, erro: 'Aproxime o pino com uma orientação bem diferente das anteriores (o KSS recusa pontos parecidos demais).' }; c.pts.push({ p: F.p, R: F.R }); }
    else c.pts.push({ p: K.fMul(F, this.tools[c.tool].f).p });
    return { ok: true, n: c.pts.length };
  }
  calSalvar() {
    const c = this.cal; if (!c) return { ok: false };
    if (c.metodo === 'xyz4') {
      if (c.pts.length < 4) return { ok: false, erro: 'Faltam pontos: o método XYZ 4 pontos precisa de quatro medições.' };
      // Ri·t + pi = c  ->  [Ri  -I]·[t; c] = -pi   (mínimos quadrados, 12 equações, 6 incógnitas)
      const A = [], b = [];
      for (const m of c.pts) for (let r = 0; r < 3; r++) { A.push([m.R[r * 3], m.R[r * 3 + 1], m.R[r * 3 + 2], r === 0 ? -1 : 0, r === 1 ? -1 : 0, r === 2 ? -1 : 0]); b.push(-m.p[r]); }
      const x = minQuad(A, b); if (!x) return { ok: false, erro: 'Não deu para calcular: as quatro orientações são parecidas demais.' };
      let e2 = 0; A.forEach((l, i) => { const r = l.reduce((s, v, k) => s + v * x[k], 0) - b[i]; e2 += r * r; });
      const erro = Math.sqrt(e2 / 4);
      this.tools[c.n] = dadoF(c.nome, { x: arred(x[0], 2), y: arred(x[1], 2), z: arred(x[2], 2), a: 0, b: 0, c: 0 });
      const real = this.cel.tcpReal().p; this.mem.calTool = { n: c.n, desvio: K.norma(K.sub([x[0], x[1], x[2]], real)), erro };
      this.cal = null; this.gravar(); return { ok: true, erro: arred(erro, 2), dados: semF(this.tools[c.n]) };
    }
    if (c.pts.length < 3) return { ok: false, erro: 'Faltam pontos: origem, eixo X e plano XY.' };
    const [o, px, pxy] = c.pts.map((p) => p.p), vx = K.sub(px, o), vy0 = K.sub(pxy, o);
    if (K.norma(vx) < 20 || K.norma(K.cruz(vx, vy0)) / K.norma(vx) < 20) return { ok: false, erro: 'Pontos próximos demais ou em linha: afaste pelo menos 20 mm.' };
    const x = K.unit(vx), z = K.unit(K.cruz(x, vy0)), y = K.cruz(z, x);
    const Rb = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], P = K.fParaPos({ p: o, R: Rb });
    for (const k in P) P[k] = arred(P[k], 2);
    this.bases[c.n] = dadoF(c.nome, P);
    this.mem.calBase = { n: c.n, dPos: K.norma(K.sub(o, PLACA.frame.p)), dAng: K.anguloEntre(Rb, PLACA.frame.R) };
    this.cal = null; this.gravar(); return { ok: true, dados: semF(this.bases[c.n]) };
  }

  // ================================================================ missões
  avaliarMissoes() {
    this.av = this.cel.avaliar(); if (this.demonst) return;          // o que a demonstração faz não vale missão do aluno
    const ctx = { n: this, mem: this.mem, av: this.av, cen: this.cel.id };
    let mudou = false;
    for (const m of MISSOES) { if (this.missoesOk[m.id]) continue; if (m.cenario && m.cenario !== ctx.cen) continue; let ok = false; try { ok = !!m.check(ctx); } catch (_) { ok = false; } if (ok) { this.missoesOk[m.id] = true; mudou = true; this.dica(`Missão concluída: ${m.titulo}`); } }
    if (mudou) this.gravar();
  }

  // ================================================================ retratos para a tela
  /** rápido: muda a todo instante (eixos, peças, sinais) */
  rapido() {
    const s = this.sel, P = this.posAtual(), st = K.statusTurn(this.q);
    return { t: arred(this.t, 2), q: this.q.map((v) => arred(v)), pos: { x: arred(P.x, 2), y: arred(P.y, 2), z: arred(P.z, 2), a: arred(P.a, 2), b: arred(P.b, 2), c: arred(P.c, 2), s: st.s, tu: st.t },
      modo: this.modo, chave: this.chave, modoPend: this.modoPend, habil: this.habil, emerg: this.emerg, emergCel: this.emergCel, drives: this.drives, driveCmd: this.driveCmd,
      porta: this.portaFechada, protOk: this.protOk, pov: this.pov, hov: this.hov, vTcp: Math.round(this.vTcp),
      R: s ? s.estado : 'nenhum', pc: s ? (this.mov && !this.mov.manual ? this.mov.linha : s.pc) : -1, movendo: this.movendo(),
      IN: bits(this.IN, 132), OUT: bits(this.OUT, 132), ext: this.ext.cell ? (this.ext.pede ? 1 : 2) : 0, cel: this.cel.retrato(), col: this.colidindo, nd: this.dicas.length ? this.dicas[this.dicas.length - 1].t : 0 };
  }
  /** lento: só é reenviado quando muda (programas, mensagens, dados) */
  lento() {
    const s = this.sel, ed = s ? s.nome : this.aberto, prog = ed ? this.progs[ed] : null;
    const pontos = [];
    if (prog) { const visto = {}; for (const l of prog.linhas) for (const n of [l.p, l.aux]) { if (!n || n === 'HOME' || visto[n] || !prog.pontos[n]) continue; visto[n] = 1; const w = K.fMul(this.bases[l.base].f, K.posParaF(prog.pontos[n])).p; pontos.push({ n, w: w.map((v) => arred(v, 1)) }); } }
    return { robo: { modelo: R.modelo, familia: R.familia, ctrl: R.controlador, sw: R.software, lim: R.lim, vmax: R.vmax, cotas: [R.h1, R.a1, R.l2, R.a3, R.l4, R.d6] },
      msgs: this.msgs.map((m) => ({ id: m.id, tipo: m.tipo, texto: m.texto, num: m.num, t: arred(m.t, 1) })), logbook: this.logbook.slice(-60), dicas: this.dicas.slice(-6),
      runMode: this.runMode, grupo: this.grupo, toolAt: this.toolAt, baseAt: this.baseAt, jog: { sc: this.jog.sc, scMouse: this.jog.scMouse, inc: this.jog.inc },
      tools: this.tools.map(semF), bases: this.bases.map(semF),
      progs: Object.values(this.progs).filter((p) => !p.oculto).map((p) => ({ nome: p.nome, coment: p.coment || '', fabrica: !!p.fabrica, cenario: p.cenario || '', nl: p.linhas.length })).sort((a, b) => a.nome.localeCompare(b.nome)),
      demonst: this.demonst ? { cen: this.demonst.cen, prog: this.demonst.prog, ciclos: this.demonst.fins, trocando: this.demonst.trocando, fase: this.demo ? this.demo.fase : 0, motivo: this.motivoDemo() } : null,
      sel: s ? { nome: s.nome, erros: s.erros, bco: s.bco, ciclos: s.ciclos } : null, aberto: this.aberto,
      ed: prog ? { nome: prog.nome, np: prog.np || 0, linhas: prog.linhas.map((l) => Object.assign({}, l, { txt: PG.textoLinha(l, this), fold: PG.foldLinha(l) })), pontos: prog.pontos, dat: PG.textoDat(prog) } : null, pontos,
      cal: this.cal ? { metodo: this.cal.metodo, n: this.cal.n, nome: this.cal.nome, feitos: this.cal.pts.length } : null,
      cenario: { id: this.cel.id, nome: this.cel.def.nome, resumo: this.cel.def.resumo, ferramenta: this.cel.ferramenta, lista: Object.entries(CENARIOS).map(([id, c]) => ({ id, nome: c.nome, resumo: c.resumo })) },
      es: { IN: ENTRADAS.concat(ES_REDE.IN), OUT: SAIDAS.concat(ES_REDE.OUT) }, av: this.av, nCol: this.nCol,
      rede: { fonte: this.rede.fonte, pgnoMapa: this.rede.pgnoMapa, pgno: this.ext.pgno, cell: this.ext.cell, demo: this.demo ? { pgno: this.demo.pgno, repetir: this.demo.repetir, fase: this.demo.fase } : null, clp: Array.from(this.rede.clp), mapa: { clp: MR.DO_CLP, robo: MR.DO_ROBO, ir: MR.MB_IR }, estado: this.estadoRede ? this.estadoRede() : null },
      missoes: MISSOES.map((m) => ({ id: m.id, trilha: m.trilha, titulo: m.titulo, texto: m.texto, dica: m.dica, cenario: m.cenario || '', ok: !!this.missoesOk[m.id] })) };
  }
  retrato() { return Object.assign(this.rapido(), this.lento()); }

  gravar() { this.aoGravar(this.paraGravar()); }
  paraGravar() {
    const o = { cenario: this.cel.id, missoes: this.missoesOk };
    if (JSON.stringify(this.rede.pgnoMapa) !== JSON.stringify(MR.PGNO_PADRAO)) o.pgnoMapa = this.rede.pgnoMapa;
    const D = this.demonst, tl = (D ? D.salvo.tools : this.tools).map(semF), bs = (D ? D.salvo.bases : this.bases).map(semF), ft = JSON.parse(this.fabTools), fb = JSON.parse(this.fabBases);
    o.tools = tl.map((t, i) => (JSON.stringify(t) !== JSON.stringify(ft[i]) ? t : null)); o.bases = bs.map((b, i) => (JSON.stringify(b) !== JSON.stringify(fb[i]) ? b : null));
    o.progs = Object.values(this.progs).filter((p) => !p.fabrica && !p.oculto);
    return o;
  }
}

// nomes dos sinais do barramento na janela Digital I/O do smartHMI ($IN[101...], $OUT[101...])
const ES_REDE = { IN: [], OUT: [] };
for (const t of MR.DO_CLP) for (let i = 0; i < (t.bits || 1); i++) ES_REDE.IN.push({ n: 101 + t.bit + i, nome: t.bits ? `${t.n} bit ${i}` : t.n, pt: t.pt });
for (const t of MR.DO_ROBO) if (t.bit < 24) ES_REDE.OUT.push({ n: 101 + t.bit, nome: t.n, pt: t.pt });

// ---------------------------------------------------------------- utilidades
function semF(d) { return { nome: d.nome, x: d.x, y: d.y, z: d.z, a: d.a, b: d.b, c: d.c }; }
function limpaPos(o) { const r = {}; for (const k of ['x', 'y', 'z', 'a', 'b', 'c']) { const v = Number(o[k]); r[k] = Number.isFinite(v) ? Math.max(-5000, Math.min(5000, v)) : 0; } return r; }
function limpaPonto(o) { const r = limpaPos(o); r.q = Array.isArray(o.q) && o.q.length === 6 ? o.q.map(Number) : R.home.slice(); return r; }
function idxOk(v, max = 128, min = 1) { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < min || n > max) throw new Error(`índice ${v} fora da faixa ${min}..${max}`); return n; }
function clampI(v, a, b) { v = Math.round(Number(v)); if (!Number.isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
function clampF(v, a, b) { v = Number(v); if (!Number.isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
function lim3(v) { return [0, 1, 2].map((i) => Math.max(-1, Math.min(1, Number(v[i]) || 0))); }
function nomeOk(n) { n = String(n || '').trim(); return /^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(n) ? n : ''; }
function degrau(v, delta) {                    // teclas +/- do override: 100, 75, 50, 30, 10, 3, 1 (manual, item 4.12 / 6.5.4)
  if (delta > 0) { const c = OVS.slice().reverse().find((x) => x > v); return c === undefined ? 100 : c; }
  const c = OVS.find((x) => x < v); return c === undefined ? 0 : c;
}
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

module.exports = { Nucleo, OVS, INCS, V_T1 };
