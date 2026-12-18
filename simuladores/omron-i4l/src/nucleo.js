'use strict';
/**
 * Núcleo do simulador do SCARA Omron i4L: junta o robô, o sistema eV+, a célula e a troca de sinais com o CLP.
 * Determinístico: o tempo só anda em passo(dt). Interface: comando(c) -> { ok, msg }, passo(dt), retrato().
 */
const C = require('./cinematica');
const K = require('./modelos');
const TG = require('./tags');
const { Robo } = require('./robo');
const { Sistema } = require('./vplus/sistema');
const { VErro } = require('./vplus/compilador');
const { Celula, G } = require('./celula');
const PADRAO = require('./programas-padrao');

const CFG0 = () => ({ modelo: 'i4-350L', garra: { abrir: -1, fechar: 1, entAberta: 0, entFechada: 1001, tool: [0, 0, G.ferramenta, 0] }, autoStart: { on: false, prog: 'rob.monitor', tarefa: 5 }, out8HP: false, timeoutSeg: true, pendante: true });

class Nucleo {
  constructor(o = {}) {
    this.aoGravar = o.aoGravar || (() => {}); this.logExt = o.log || (() => {});
    const s = o.salvos || {};
    this.cfg = Object.assign(CFG0(), s.cfg || {});
    this.t = 0;
    this.robo = new Robo({ modelo: this.cfg.modelo, log: (m) => this.evento(m), aoErro: (c, m) => this.vp && this.vp.erroDoRobo(c, m) });
    this.robo.timeoutSeg = this.cfg.timeoutSeg !== false;
    this.cel = new Celula();
    this.sai = {}; this.soft = {}; this.forc = {}; this.manual = {};
    // duas redes: o ROBÔ fala EtherNet/IP (soft signals 2033-2048 e q_int) e o PROCESSO fala Modbus TCP (motores, sinaleiros)
    this.plc = { demo: false,
      eip: { bitsS: new Array(TG.EIP_BITS_S.length).fill(false), regS: [0, 0, 0, 0], tRede: -9, origem: '', nReq: 0, aberta: false },
      mb: { bitsS: new Array(TG.MB_BITS_S.length).fill(false), regS: [0, 0], tRede: -9, origem: '', nReq: 0 } };
    this.demo = { ciclo: false, tM2: 0, ant4: false, falha: false };
    this.sim = { on: false, fase: '', t: 0, msg: '' };      // botão Simular: sequência de partida automática com o CLP virtual
    this.pend = { modo: 'comp' };         // modo de jog escolhido no T20 (COMP = o computador comanda)
    this.eventos = [];
    this.rev = { progs: 1, vars: 1 };
    this.vp = new Sistema(this);
    this.carregaWorkspace(s);
    this.vp.escreve(`eV+ ${K.VERSOES.firmware} (simulador didático) · Controlador ${K.VERSOES.controlador} · ACE ${K.VERSOES.ace} em modo de emulação`);
    this.vp.escreve(`Robot 1: ${this.robo.M.nome} (${this.robo.M.codigo}) · IP de fábrica ${K.IP_PADRAO}`);
    this.colAnt = 0;
  }
  // ------------------------------------------------------------ interface que o eV+ usa (host)
  garra() { return this.cfg.garra; }
  fbEstado() { return this.eipAtivo() ? 3 : 1; }      // FB.STATE: 3 = rede ativa e comunicando
  sinal(n) {
    if ((n >= 1 && n <= 8) || (n >= 17 && n <= 20)) return n === 8 && this.cfg.out8HP ? this.robo.hp === 2 : !!this.sai[n];
    if (n >= 2001 && n <= 2999) {
      if (this.forc[n] != null) return !!this.forc[n];
      if (this.doClp(n) && this.eipAtivo()) return this.plc.eip.bitsS[n - TG.SOFT_E0];     // soft signals que o CLP escreve pela EtherNet/IP
      return !!this.soft[n];
    }
    if ((n >= 1001 && n <= 1012) || (n >= 1017 && n <= 1021)) {
      if (this.forc[n] != null) return !!this.forc[n];
      if (n === 1001) return this.cel.vacuo;
      return !!this.manual[n];
    }
    return false;
  }
  setSinal(n, v) {
    if ((n >= 1 && n <= 8) || (n >= 17 && n <= 20)) { if (!v && this.sai[n] && n === Math.abs(this.cfg.garra.fechar)) this.cel.pulsoSolta = true; this.sai[n] = !!v; return true; }   // ejetor com sopro: mesmo um desligamento curtíssimo solta a peça
    if (n >= 2001 && n <= 2999) { this.soft[n] = !!v; return true; }
    return false;
  }
  doClp(n) { return n >= TG.SOFT_E0 && n < TG.SOFT_E0 + TG.EIP_BITS_S.length; }
  eipVivo() { return this.t - this.plc.eip.tRede < 1.5; }
  mbVivo() { return this.t - this.plc.mb.tRede < 1.5; }
  eipAtivo() { return this.plc.demo || this.eipVivo(); }
  mbAtivo() { return this.plc.demo || this.mbVivo(); }
  evento(m) { this.eventos.push({ t: +this.t.toFixed(2), m }); if (this.eventos.length > 60) this.eventos.shift(); this.logExt(m); }

  // ------------------------------------------------------------ workspace (programas e variáveis)
  carregaWorkspace(s) {
    const progs = s.progs && s.progs.length ? s.progs : PADRAO.PROGRAMAS.map(([modulo, texto]) => ({ modulo, texto }));
    for (const p of progs) this.vp.carrega(p.texto, p.modulo);
    const vars = s.vars && s.vars.length ? s.vars : PADRAO.VARIAVEIS.map(([n, v]) => (typeof v === 'object' ? { n, t: v.t, v: v.v } : { n, t: typeof v === 'string' ? 'string' : 'real', v }));
    for (const v of vars) { try { this.vp.defineVar(v.n, this.valorDe(v.t, v.v)); } catch (_) { /* nome inválido gravado: ignora */ } }
    this.robo.tool = C.T(...this.cfg.garra.tool.slice(0, 3), 0, 0, this.cfg.garra.tool[3] || 0);
  }
  valorDe(tipo, v) {
    if (tipo === 'loc') return C.T(...[0, 1, 2, 3, 4, 5].map((i) => Number(v[i]) || 0));
    if (tipo === 'pp') return { t: 'pp', j: [0, 1, 2, 3].map((i) => Number(v[i]) || 0) };
    if (tipo === 'string') return String(v);
    const x = Number(v); if (!isFinite(x)) throw new VErro('*Illegal value*'); return x;
  }
  paraGravar() {
    return { cfg: this.cfg, progs: [...this.vp.progs.values()].filter((p) => !p.oculto).map((p) => ({ modulo: p.modulo, texto: p.texto })), vars: this.vp.listaVars().filter((v) => !/^(pos\.robo|tmp|pos|robo\.|v\[|x\[)/.test(v.n)) };
  }
  grava() { this.aoGravar(this.paraGravar()); }

  // ------------------------------------------------------------ passo de simulação
  passo(dt) {
    this.t += dt;
    const rb = this.robo, cel = this.cel;
    // fios: emergência da célula e porta entram no XUSR do robô
    rb.estop.usr = cel.painel.s0; rb.estop.porta = !cel.painel.porta;
    rb.carga = 0.3 + (cel.presa ? G.peca.massa : 0);
    if (!this.cfg.pendante) { rb.estop.pend = false; this.pend.modo = 'comp'; }
    const ligadoAntes = rb.ligado;
    rb.passo(dt);
    if (!rb.ligado) { if (ligadoAntes) this.desligou(); }
    else {
      if (rb.partiu) { rb.partiu = false; this.partida(); }
      for (let i = 0; i < 4; i++) this.vp.vars.set('q_int_' + (i + 1), this.plc.eip.regS[i]);
      this.vp.passo(dt);
    }
    // célula
    const aqui = rb.aqui();
    if (this.sim.on) this.sequenciaSimular(dt);
    if (this.plc.demo) this.clpDemo(dt);
    const mb = this.plc.mb, ei = this.plc.eip;
    if (!this.mbAtivo()) { mb.bitsS.fill(false); }                        // Modbus caiu: estado seguro (motores e sinaleiros desligam)
    if (!this.eipAtivo()) { ei.bitsS.fill(false); ei.regS.fill(0); }      // EtherNet/IP caiu: os soft signals do CLP vão a zero
    cel.m1 = mb.bitsS[0]; cel.m2 = mb.bitsS[1];
    cel.luz = { v: mb.bitsS[2], a: mb.bitsS[3], r: mb.bitsS[4] };
    const vel = (r) => (r > 0 ? Math.max(20, Math.min(100, r)) / 100 : 1);
    cel.vel1 = vel(mb.regS[0]); cel.vel2 = vel(mb.regS[1]);
    cel.passo(dt, aqui, this.sinal(1) && rb.ligado);
    // colisão: a ponta entrou num obstáculo com os servos ligados -> motor travado (-1007)
    const pen = cel.penetracao(aqui);
    if (pen > 0.5 && pen > this.colAnt + 0.01 && rb.hp === 2) { rb.erro(-1007, '3', true); rb.desligaHP('colisão: a ponta bateu num obstáculo', 0.03); this.colisoes = (this.colisoes || 0) + 1; }
    this.colAnt = Math.max(0, pen);
    // batente no fim de curso em jog
    if (rb.mov.limite && rb.mov.jog) this.limiteJog = rb.mov.limite;
  }
  desligou() {          // 24 VCC removido: o controlador apaga
    for (const tk of this.vp.tarefas) this.vp.mata(tk);
    this.sai = {}; this.soft = {}; this.vp.dono = -1;
  }
  partida() {
    this.vp.escreve('--- controlador reiniciado ---');
    const a = this.cfg.autoStart;
    if (a.on) { try { this.vp.escreve(`AUTO START: EXECUTE ${a.tarefa} ${a.prog}()`); this.vp.executa(a.tarefa, a.prog, []); } catch (e) { this.vp.escreve(e.message); } }
  }
  /** CLP virtual interno: a mesma lógica do programa PRG_Celula.st que vai em docs/. Fala com o robô pelos soft signals (EtherNet/IP) e com o processo pelos coils (Modbus TCP). */
  clpDemo(dt) {
    const r = this.plc.eip.bitsS, m = this.plc.mb.bitsS, c = this.cel, p = c.painel, d = this.demo, out = (n) => this.sinal(n) && this.robo.ligado;
    const emerg = p.s0, porta = p.porta, falhaProc = !c.arOk || c.falha.q1 || c.falha.q2;
    if (p.s1 && !emerg && porta && !falhaProc) d.ciclo = true;
    if (p.s2 || emerg || !porta || falhaProc) d.ciclo = false;
    if ((out(4) && !d.ant4) || (c.b2 && !out(3) && d.tM2 <= 0)) d.tM2 = 0.001;   // pulso de peça depositada (ou peça esquecida na zona com o robô fora de ciclo): liga a esteira de saída
    d.ant4 = out(4);
    if (d.tM2 > 0) { if (c.b2) d.tM2 = 0.001; else d.tM2 += dt; if (d.tM2 > 2) d.tM2 = 0; }
    const m2 = d.tM2 > 0 && !emerg;    // esteira de saída: anda até a zona esvaziar e mais 2 s
    // ---- robô (EtherNet/IP): soft signals 2033...
    r[0] = !emerg && porta;            // 2033 Robo_EstopOk
    r[1] = d.ciclo;                    // 2034 Robo_CicloAuto
    r[2] = !c.b2 && !m2;               // 2035 Robo_PlaceOk: sem peça na zona e esteira parada
    r[3] = !m2;                        // 2036 Robo_PlaceFree: esteira parada
    r[4] = true;                       // 2037 Robo_HighSpeed
    r[5] = false;
    const prod = p.sel;                // produto 1, 2, 3 -> modelo 1, 2, 4 (tabela do template)
    r[6] = prod === 1; r[7] = prod === 2; r[8] = prod === 3;
    // ---- processo (Modbus TCP): motores e coluna luminosa
    m[0] = d.ciclo && !c.b1;           // M1
    m[1] = m2;                         // M2
    m[2] = d.ciclo && out(3); m[3] = !d.ciclo && !falhaProc; m[4] = emerg || !out(2) || falhaProc;
  }
  /** Botão "Simular": faz sozinho o que o operador faria (liga, High Power, programa, partida) usando o CLP virtual */
  simular(on) {
    const rb = this.robo, cel = this.cel, s = this.sim;
    if (!on) { s.on = false; s.fase = ''; s.msg = 'Simulação parada: o robô termina a peça e volta para a posição segura'; this.demo.ciclo = false; this.evento(s.msg); return { msg: s.msg }; }
    if (this.eipVivo() || this.mbVivo()) this.evento('Simular: o CLP virtual assume no lugar do CLP externo');
    this.plc.demo = true; cel.painel.s0 = false; cel.painel.porta = true; cel.painel.s2 = false; cel.alimenta = true;
    Object.assign(cel.falha, { ar: false, q1: false, q2: false, b1: false }); cel.limpa();
    Object.assign(rb.falha, { quente: false });
    rb.setEstop('fp', false); rb.setEstop('pend', false); this.pend.modo = 'comp'; rb.livre = [false, false, false, false];
    if (!rb.alim24) rb.setAlim(24, true); if (!rb.alim48) rb.setAlim(48, true);
    if (rb.freioSolto) rb.setFreio(false);
    this.forc = {};
    for (const tk of this.vp.tarefas) if (tk.estado === 2) this.vp.mata(tk);      // tarefas paradas por erro ou depuração: começa limpo
    if (this.vp.bp) this.vp.bp.clear();
    s.on = true; s.fase = 'ligando'; s.t = 0; s.msg = 'Ligando o controlador…'; this.evento('Simulação iniciada com o CLP virtual');
    return { msg: s.msg };
  }
  sequenciaSimular(dt) {
    const rb = this.robo, vp = this.vp, s = this.sim; s.t += dt;
    const vai = (fase, msg) => { s.fase = fase; s.t = 0; s.msg = msg; };
    const falhou = (msg) => { s.on = false; s.fase = 'erro'; s.msg = msg; this.evento('Simular: ' + msg); };
    if (rb.emEstop && s.fase !== 'ligando') return falhou('parada de emergência acionada: solte a emergência, feche a porta e clique em Simular de novo');
    switch (s.fase) {
      case 'ligando': if (!rb.ligado) { if (s.t > 12) falhou('o controlador não ligou'); return; }
        if (rb.manual) rb.setModo('auto');
        return vai('hp', 'Pedindo High Power…');
      case 'hp':
        if (rb.hp === 2) return rb.calibrado ? vai('prog', 'High Power ligado. Iniciando rob.monitor na tarefa 5…') : falhou('robô não calibrado: digite CALIBRATE no Monitor Window');
        if (s.t < 0.6) return;
        if (rb.hp === 0) { const r = rb.pedeHP(); if (r && r.ok === false) return falhou(r.msg || 'não foi possível ligar o High Power'); s.t = 0.2; return; }
        if (rb.hp === 1 && s.t > 0.9) rb.botaoHP();        // "aperta" o botão piscando do Front Panel
        if (s.t > 14) falhou('o High Power não ligou');
        return;
      case 'prog': {
        if (s.t < 0.5) return;
        if (!vp.progs.has('rob.monitor')) return falhou('o programa rob.monitor não existe: use Restaurar workspace de fábrica');
        const t5 = vp.tarefas[5];
        try { if (t5.estado !== 4) { vp.mata(t5); vp.executa(5, 'rob.monitor', []); } } catch (e) { return falhou(e.message); }
        return vai('partida', 'Programa de monitoramento rodando. Dando a partida (S1)…');
      }
      case 'partida': if (s.t < 0.8) return; this.demo.ciclo = true; return vai('rodando', 'Simulação rodando: o CLP virtual comanda as esteiras e autoriza o robô');
      case 'rodando':
        if (rb.hp !== 2 && s.t > 1) { this.demo.ciclo = false; return falhou(`o High Power caiu${rb.ultimoErro.cod ? ' (' + rb.ultimoErro.msg + ' ' + rb.ultimoErro.cod + ')' : ''}: veja o Event Log, corrija e clique em Simular de novo`); }
        if (!this.demo.ciclo && s.t > 1) { s.on = false; s.fase = ''; s.msg = 'Ciclo parado (S2, emergência, porta ou falha do processo)'; } return;
      default: return;
    }
  }
  // ------------------------------------------------------------ rede: EtherNet/IP (robô) e Modbus TCP (processo)
  dadosEntrada() {
    const rb = this.robo, c = this.cel, p = c.painel, h = rb.aqui(), q = rb.q, o = (n) => this.sinal(n) && rb.ligado;
    const eipBits = [o(1), o(2), o(3), o(4), o(5), o(6), o(7), o(8),
      rb.hp === 2, !rb.manual, rb.emEstop, rb.calibrado, this.vp.tarefas[0].estado === 4, this.sinal(1001), !!rb.mov.cur, !!rb.erroSistema,
      o(2001), o(2002), o(2003), o(2004), o(2005), o(2006), o(2007), o(2008)].map(Boolean);
    const iv = (n) => { const v = this.vp.vars.get('i_int_' + n); return typeof v === 'number' ? v : 0; };
    const eipReg = [h.x * 10, h.Y * 10, h.z * 10, h.r * 10, q[0] * 10, q[1] * 10, q[2] * 10, q[3] * 10, rb.velMonitor, rb.mov.progresso(), rb.ultimoErro.cod, iv(1), iv(2), iv(3), iv(4)].map(TG.i16);
    const mbBits = [c.b1, c.b2, c.b3, p.s1, !p.s2, p.s3, !p.s0, p.porta, (p.sel - 1) & 1, ((p.sel - 1) >> 1) & 1, c.arOk, !c.falha.q1, !c.falha.q2].map(Boolean);
    const mbReg = [c.cont.pecas, c.cont.descarte, c.pAr * 100].map(TG.i16);
    return { eip: { bitsE: eipBits, regE: eipReg }, mb: { bitsE: mbBits, regE: mbReg } };
  }
  mbViva(origem) { if (this.plc.demo) return; const m = this.plc.mb; m.tRede = this.t; m.origem = origem; m.nReq++; }
  eipViva(origem) { if (this.plc.demo) return; const e = this.plc.eip; e.tRede = this.t; e.origem = origem; e.nReq++; }
  escreveCoil(i, v, origem) { if (this.plc.demo || i < 0 || i >= TG.MB_BITS_S.length) return; this.plc.mb.bitsS[i] = !!v; this.mbViva(origem); }
  escreveReg(i, v, origem) { if (this.plc.demo || i < 0 || i >= TG.MB_REG_S.length) return; this.plc.mb.regS[i] = TG.i16(v > 32767 ? v - 65536 : v); this.mbViva(origem); }
  eipSaida(words, run) {            // dados cíclicos O→T do scanner
    if (this.plc.demo) return; const e = this.plc.eip;
    if (run) { TG.aplicaSaida(words, e); this.eipViva('EtherNet/IP'); } else { e.bitsS.fill(false); }      // CLP em STOP: estado seguro
  }

  // ------------------------------------------------------------ comandos da tela
  comando(c) {
    try { const r = this._cmd(c || {}); return Object.assign({ ok: true }, r || {}); }
    catch (e) { if (!e.vplus) throw e; return { ok: false, msg: e.message }; }
  }
  _cmd(c) {
    const rb = this.robo, vp = this.vp, cel = this.cel;
    switch (c.tipo) {
      case 'fp':
        if (c.acao === 'estop') rb.setEstop('fp', c.v != null ? c.v : !rb.estop.fp);
        else if (c.acao === 'hp') rb.botaoHP();
        else if (c.acao === 'modo') rb.setModo(c.v);
        return {};
      case 'pend':
        if (!this.cfg.pendante) return { ok: false, msg: 'T20 desconectado (plugue jumper no XMCP)' };
        if (c.acao === 'estop') rb.setEstop('pend', c.v != null ? c.v : !rb.estop.pend);
        else if (c.acao === 'power') return rb.robotPower();
        else if (c.acao === 'enable') rb.enable = [0, 1, 2].includes(c.v) ? c.v : 0;
        else if (c.acao === 'modo') { this.pend.modo = ['comp', 'joint', 'world', 'tool', 'free'].includes(c.v) ? c.v : 'comp'; rb.livre = [false, false, false, false]; rb.jog(null); }
        else if (c.acao === 'free') { if (this.pend.modo === 'free' && c.j >= 0 && c.j < 4) rb.livre[c.j] = !!c.v; }
        else if (c.acao === 'jog') { if (c.eixo == null) return rb.jog(null); if (!['joint', 'world', 'tool'].includes(this.pend.modo)) return { ok: false, msg: 'T20 em COMP: escolha Joint, World ou Tool no botão Jog Mode' }; return rb.jog({ modo: this.pend.modo, eixo: c.eixo | 0, sinal: c.sinal < 0 ? -1 : 1, pct: Number(c.pct) || 10 }); }
        return {};
      case 'hp': if (c.on === false || rb.hp === 2) { if (c.on !== true) rb.desligaHP('ACE', 0.3); return {}; } return rb.pedeHP();
      case 'vel': { const v = Number(c.v); if (!(v >= 1 && v <= 100)) return { ok: false, msg: 'de 1 a 100 %' }; rb.velMonitor = Math.round(v); return {}; }
      case 'jog': if (c.eixo == null) return rb.jog(null); if (rb.manual) return { ok: false, msg: 'chave em Manual: o jog é pelo Pendant T20' }; if (this.pend.modo !== 'comp') return { ok: false, msg: 'o T20 está fora do modo COMP' }; return rb.jog({ modo: c.modo, eixo: c.eixo | 0, sinal: c.sinal < 0 ? -1 : 1, pct: Number(c.pct) || 10 });
      case 'jogInc': {
        if (rb.hp !== 2) return { ok: false, msg: 'ligue o High Power' }; if (rb.mov.ocupado) return { ok: false, msg: 'robô em movimento' };
        const d = (c.sinal < 0 ? -1 : 1) * Math.abs(Number(c.dist) || 1), e = c.eixo | 0, o = { vel: 20, monitor: 100 }; let r;
        if (c.modo === 'joint') { const q = rb.q.slice(); if (e > 3) return { ok: false }; q[e] += d; r = rb.mov.planJuntas(q, o); }
        else { if (e === 3 || e === 4) return { ok: false, msg: 'RX e RY não existem num robô de 4 eixos' }; const h = rb.aqui(); const alvo = c.modo === 'tool' ? C.compor(h, C.T(e === 0 ? d : 0, e === 1 ? d : 0, e === 2 ? d : 0, 0, 0, e === 5 ? d : 0)) : Object.assign({}, h, { x: h.x + (e === 0 ? d : 0), Y: h.Y + (e === 1 ? d : 0), z: h.z + (e === 2 ? d : 0), r: h.r + (e === 5 ? d : 0) }); r = rb.mov.planLinear(C.compor(alvo, C.inverso(rb.tool)), o); }
        if (r.erro) return { ok: false, msg: r.erro === 'alcance' ? '*Location out of range*' : `*Position out of range* Jt ${r.junta}` };
        rb.mov.enfileira(r.seg); return {};
      }
      case 'jogTo': {           // "Jog To" / "Jog Appro": anda enquanto o botão estiver apertado
        if (!c.on) { rb.mov.parar(0.15); return {}; }
        if (rb.hp !== 2) return { ok: false, msg: 'ligue o High Power' }; if (rb.mov.ocupado) return {};
        const v = vp.vars.get(String(c.nome || '').toLowerCase()) || (() => { const m = /^(.*)\[(\d+)\]$/.exec(String(c.nome).toLowerCase()); const a = m && vp.vars.get(m[1]); return a && a.vet ? a.d[m[2]] : null; })();
        if (!v || typeof v !== 'object' || v.vet) return { ok: false, msg: 'location não encontrada' };
        const o = { vel: Math.min(100, Number(c.pct) || 20), monitor: 100 }; let r;
        if (v.t === 'pp') r = rb.mov.planJuntas(v.j.slice(0, 4), o);
        else { const alvo = C.compor(C.compor(v, C.T(0, 0, -(Number(c.appro) || 0))), C.inverso(rb.tool)); const ik = C.inversa(rb.M, alvo, rb.righty(), rb.q, rb.lim); r = ik.erro ? { erro: ik.erro, junta: ik.junta } : rb.mov.planJuntas(ik.q, o); }
        if (r.erro) return { ok: false, msg: r.erro === 'alcance' ? '*Location out of range*' : `*Position out of range* Jt ${r.junta}` };
        rb.mov.enfileira(r.seg); return {};
      }
      case 'monitor': vp.monitor(c.linha); return {};
      case 'tarefa': {
        const n = c.n | 0;
        if (!rb.ligado) return { ok: false, msg: 'controlador desligado' };
        if (c.acao === 'executar') vp.executa(n, String(c.prog || '').toLowerCase(), [], null, !!c.passo);
        else if (c.acao === 'abortar') vp.aborta(n);
        else if (c.acao === 'abortarTudo') { for (const tk of vp.tarefas) if (tk.estado === 4) vp.aborta(tk.n); }
        else if (c.acao === 'matar') { const tk = vp.tarefas[n]; if (tk.estado === 4) vp.aborta(n); vp.mata(tk); }
        else if (c.acao === 'continuar') { if (!vp.continua(n)) return { ok: false, msg: 'não há o que continuar' }; }
        else if (c.acao === 'passo') { if (!vp.continua(n, 'passo')) return { ok: false, msg: 'tarefa não está parada' }; }
        else if (c.acao === 'sobre') { if (!vp.continua(n, 'sobre')) return { ok: false, msg: 'tarefa não está parada' }; }
        else if (c.acao === 'pausar') { const tk = vp.tarefas[n]; if (tk.estado === 4) { tk.estado = 2; tk.motivo = 'Paused'; if (vp.dono === n) rb.mov.parar(0.2); } }
        return {};
      }
      case 'prog': {
        if (c.acao === 'salvar') {
          const p = vp.carrega(String(c.texto || ''), c.modulo || 'a.robot');
          if (!p.nome) return { ok: false, msg: 'a primeira linha precisa ser .PROGRAM nome()', erros: p.erros };
          if (c.antigo && c.antigo !== p.nome && vp.progs.has(c.antigo)) vp.apaga(c.antigo);
          this.rev.progs++; this.grava(); return { nome: p.nome, erros: p.erros };
        }
        if (c.acao === 'apagar') { if (!vp.apaga(String(c.nome))) return { ok: false, msg: 'programa em execução ou inexistente' }; this.rev.progs++; this.grava(); return {}; }
        return { ok: false };
      }
      case 'var': {
        if (c.acao === 'definir') vp.defineVar(c.nome, this.valorDe(c.t, c.v));
        else if (c.acao === 'apagar') vp.apagaVar(c.nome);
        else if (c.acao === 'aqui') { const n = String(c.nome || '').trim(); if (!n) return { ok: false, msg: 'dê um nome' }; vp.defineVar(n, n[0] === '#' ? { t: 'pp', j: rb.q.slice() } : rb.aqui()); }
        this.rev.vars++; this.grava(); return {};
      }
      case 'sinal': {
        const n = c.n | 0;
        if (c.forcar !== undefined && ((n >= 1001 && n <= 1021) || (n >= 2001 && n <= 2999))) { if (c.forcar === null) delete this.forc[n]; else this.forc[n] = !!c.forcar; return {}; }
        if ((n >= 1001 && n <= 1012) || (n >= 1017 && n <= 1021)) {
          if (n === 1001) return { ok: false, msg: 'a entrada 1001 vem do vacuostato: use "forçar" para simular' };
          this.manual[n] = c.v != null ? !!c.v : !this.manual[n]; return {};
        }
        if (this.doClp(n) && this.eipAtivo()) return { ok: false, msg: `o soft signal ${n} está vindo do CLP pela EtherNet/IP: use "forçar" para sobrepor` };
        if (!this.setSinal(n, c.v != null ? !!c.v : !this.sinal(n))) return { ok: false, msg: 'sinal inválido' };
        return {};
      }
      case 'celula': {
        const p = cel.painel;
        if (c.acao === 'porta') { p.porta = c.v != null ? !!c.v : !p.porta; this.evento(p.porta ? 'Porta da célula fechada' : 'Porta da célula ABERTA'); }
        else if (c.acao === 'botao') { if (['s1', 's2', 's3'].includes(c.b)) p[c.b] = !!c.v; else if (c.b === 's0') p.s0 = c.v != null ? !!c.v : !p.s0; }
        else if (c.acao === 'sel') p.sel = Math.max(1, Math.min(3, c.v | 0));
        else if (c.acao === 'limpar') cel.limpa();
        else if (c.acao === 'alimenta') cel.alimenta = !!c.v;
        else if (c.acao === 'reiniciar') { const pp = cel.painel; cel.reinicia(); cel.painel = pp; this.colisoes = 0; }
        else if (c.acao === 'demo') { this.plc.demo = !!c.v; this.demo.ciclo = false; this.sim.on = false; this.sim.fase = ''; if (!c.v) { this.plc.mb.bitsS.fill(false); this.plc.eip.bitsS.fill(false); } this.evento(c.v ? 'CLP virtual ligado' : 'CLP virtual desligado: aguardando o CLP externo'); }
        else if (c.acao === 'falha') { if (c.f in cel.falha) { cel.falha[c.f] = !!c.v; this.evento(`${{ ar: 'Registro de ar comprimido', q1: 'Disjuntor-motor Q1', q2: 'Disjuntor-motor Q2', b1: 'Sensor B1' }[c.f]}: ${c.v ? 'FALHA simulada' : 'normal'}`); } }
        return {};
      }
      case 'bancada': {
        if (c.acao === 'alim24') rb.setAlim(24, !!c.v);
        else if (c.acao === 'alim48') rb.setAlim(48, !!c.v);
        else if (c.acao === 'falha') { if (c.f in rb.falha) { rb.falha[c.f] = !!c.v; if (c.f === 'bateria' && c.v) this.evento('Baterias dos encoders descarregadas: na próxima partida o robô perde a calibração'); } }
        else if (c.acao === 'modelo') { if (vp.tarefas.some((t) => t.estado === 4)) return { ok: false, msg: 'aborte os programas antes de trocar o robô' }; if (!rb.trocaModelo(c.v)) return { ok: false, msg: 'modelo desconhecido' }; this.cfg.modelo = c.v; this.grava(); this.evento(`Robô trocado para ${rb.M.nome}`); }
        else if (c.acao === 'freio') rb.setFreio(!!c.v);
        else if (c.acao === 'apoio') rb.apoiado = !!c.v;
        else if (c.acao === 'mao') return rb.mao(c.j | 0, Number(c.v));
        else if (c.acao === 'autostart') { Object.assign(this.cfg.autoStart, { on: !!c.on, prog: String(c.prog || 'rob.monitor').toLowerCase(), tarefa: c.tarefa | 0 }); this.grava(); }
        else if (c.acao === 'garra') { const g = this.cfg.garra; ['abrir', 'fechar', 'entAberta', 'entFechada'].forEach((k) => { if (c[k] != null) g[k] = c[k] | 0; }); if (Array.isArray(c.tool)) g.tool = c.tool.map(Number); this.grava(); }
        else if (c.acao === 'out8') { this.cfg.out8HP = !!c.v; this.grava(); }
        else if (c.acao === 'timeout') { this.cfg.timeoutSeg = rb.timeoutSeg = !!c.v; this.grava(); }
        else if (c.acao === 'pendante') { this.cfg.pendante = !!c.v; if (!c.v) { rb.enable = 0; } this.grava(); }
        else if (c.acao === 'batente') { rb.batentes = { j1: Number(c.j1) || 0, j2: Number(c.j2) || 0, j3: Number(c.j3) || 0 }; rb.lim = C.limites(rb.M, rb.batentes); }
        else if (c.acao === 'zeraErro') { rb.ultimoErro = { cod: 0, msg: '' }; rb.erroSistema = false; }
        return {};
      }
      case 'simular': return this.simular(c.on !== false);
      case 'bp': {              // breakpoint do editor V+ (F9)
        vp.bp = vp.bp || new Set();
        if (c.acao === 'limpar') { vp.bp.clear(); return {}; }
        const k = String(c.prog || '').toLowerCase() + ':' + (c.linha | 0); if (vp.bp.has(k)) vp.bp.delete(k); else vp.bp.add(k); return {};
      }
      case 'restaurar': {
        if (vp.tarefas.some((t) => t.estado === 4)) return { ok: false, msg: 'aborte os programas antes' };
        vp.progs.clear(); vp.vars.clear(); this.carregaWorkspace({}); this.rev.progs++; this.rev.vars++; this.grava(); return {};
      }
      default: return { ok: false, msg: 'comando desconhecido' };
    }
  }
  // ------------------------------------------------------------ retratos para a tela
  retrato() {
    const rb = this.robo, vp = this.vp, h = rb.aqui(), r1 = (v) => +v.toFixed(3);
    const bits = (a, b) => { let s = ''; for (let n = a; n <= b; n++) s += this.sinal(n) ? '1' : '0'; return s; };
    const softOn = []; for (let n = 2001; n <= 2048; n++) if (this.sinal(n)) softOn.push(n);
    for (const k of Object.keys(this.soft)) if (+k > 2048 && this.soft[k]) softOn.push(+k);
    const tar = []; for (const tk of vp.tarefas) if (tk.estado || tk.prog) { const l = vp.linhaAtual(tk); tar.push({ n: tk.n, e: tk.estado, p: tk.prog, a: l ? l.prog : '', l: l ? l.linha : 0, m: tk.motivo, err: tk.erro ? tk.erro.cod : 0, pilha: tk.pilha.map((f) => f.prog.nome + ':' + (f.pc + 1)) }); }
    return {
      t: +this.t.toFixed(2),
      rb: { modelo: rb.modeloId, nome: rb.M.nome, q: rb.q.map(r1), h: C.decompor(h).map(r1), hp: rb.hp, lamp: rb.lampadaHP(), modo: rb.modo, estop: rb.emEstop, es: rb.estop, fase: rb.fase, led: rb.led(), vel: rb.velMonitor,
        vt: Math.round(rb.mov.velTcp), righty: rb.righty(), calib: rb.calibrado, erro: rb.ultimoErro, errSis: rb.erroSistema, freio: rb.freioSolto, enable: rb.enable, mov: !!rb.mov.cur, prog: Math.round(rb.mov.progresso()), lim: rb.mov.jog ? rb.mov.limite || 0 : 0,
        a24: rb.alim24, a48: rb.alim48, falha: rb.falha, carga: rb.carga, tool: C.decompor(rb.tool).map(r1), L: rb.lim, jog: !!rb.mov.jog, tPed: +rb.tPedido.toFixed(1), dono: vp.dono, pend: this.pend.modo, livre: rb.livre, apoio: !!rb.apoiado, col: this.colisoes || 0 },
      io: { o: bits(1, 8), t: bits(17, 20), i: bits(1001, 1012), ti: bits(1017, 1021), soft: softOn, forc: this.forc },
      tar, cel: this.cel.retrato(),
      plc: { demo: this.plc.demo, eip: { vivo: this.eipVivo(), n: this.plc.eip.nReq, s: this.plc.eip.bitsS.map((b) => (b ? 1 : 0)).join(''), rs: this.plc.eip.regS }, mb: { vivo: this.mbVivo(), origem: this.plc.mb.origem, n: this.plc.mb.nReq, s: this.plc.mb.bitsS.map((b) => (b ? 1 : 0)).join(''), rs: this.plc.mb.regS } },
      sim: { on: this.sim.on, fase: this.sim.fase, msg: this.sim.msg },
      rev: { progs: this.rev.progs, vars: this.rev.vars, mon: vp.nSaida || 0, ev: this.eventos.length ? this.eventos[this.eventos.length - 1].t : 0 },
      cfg: this.cfg, demo: { ciclo: this.demo.ciclo }, bp: vp.bp ? [...vp.bp] : [],
    };
  }
  retratoProgs() { return [...this.vp.progs.values()].filter((p) => !p.oculto).map((p) => ({ nome: p.nome, modulo: p.modulo, texto: p.texto, erros: p.erros })); }
  retratoVars() { return this.vp.listaVars(); }
  retratoMonitor() { return { linhas: this.vp.saida.slice(-200), eventos: this.eventos.slice(-40) }; }
  retratoRede() { const d = this.dadosEntrada(); return { tabela: TG.tabela(), eip: { bitsE: d.eip.bitsE, regE: d.eip.regE, bitsS: this.plc.eip.bitsS, regS: this.plc.eip.regS }, mb: { bitsE: d.mb.bitsE, regE: d.mb.regE, bitsS: this.plc.mb.bitsS, regS: this.plc.mb.regS } }; }
}
module.exports = { Nucleo };
