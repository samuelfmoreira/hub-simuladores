'use strict';
/**
 * KUKA.AMR Fleet (simulado): fila de jobs, fluxos de trabalho (workflows), eventos de dispositivo (ECS/Modbus),
 * estratégia de recarga e a API padrão "KUKA-interface" (manual KUKA.AMR Fleet 2.16, cap. 5.2.3, 5.8, 5.14 e 7).
 * Só o que está no manual: nomes de campos, códigos de status e de erro são os do capítulo 7.
 * Não simulado: vários robôs e controle de tráfego, editor de layout, PDA, elevadores, SECS, Order Engine.
 */
const M = require('./mapa');

const ROBO = { id: '1', tipo: 'KMP600P' };
const ST = { CRIADO: 10, EXECUTANDO: 20, ESPERANDO: 25, CANCELANDO: 28, COMPLETO: 30, CANCELADO: 31, MANUAL: 35, AVISO: 50, ERRO_INICIO: 60 };
const ST_TXT = { 10: 'Created', 20: 'Executing', 25: 'Waiting', 28: 'Cancelling', 30: 'Complete', 31: 'Cancelled', 35: 'Manual complete', 50: 'Warning', 60: 'Startup error' };
const ROBO_TXT = { 1: 'Departure', 2: 'Offline', 3: 'Idle', 4: 'Executing', 5: 'Charging', 6: 'Updating', 7: 'Abnormal' };
const ETAPA = { MOVE_BEGIN: 1, ARRIVED: 2, UP_CONTAINER: 3, DOWN_CONTAINER: 4, WAITFEEDBACK: 5, COMPLETED: 6, CANCELED: 7 };
const LIBERA = { LINHA: 'Libera_Linha', INJETORA: 'Libera_Injetora', CELULA: 'Libera_Celula', PORTA: 'Libera_Porta' };
const ERR = { ok: '0', valor: '100002', falta: '100404', opcao: '100013', no: '100204', robo: '100301', missao: '100409' };
const resp = (data = null, message = null) => ({ data, code: '0', message, success: true });
const falha = (code, message) => ({ data: null, code, message, success: false });

class Fleet {
  constructor(nucleo, salvos = {}) {
    this.N = nucleo;
    // estratégia de recarga: valores de fábrica do manual do Fleet (5.2.3.4)
    this.cfg = Object.assign({ autoCarga: true, alto: 95, ocioso: 80, seguro: 50, minimo: 30, forcado: 20, vVazio: 1.2, vCarga: 1.0, standby: true, callbackUrl: '' }, salvos.cfg || {});
    this.agora = () => 1766000000000 + this.N.t * 1000;       // o servidor troca pelo relógio de verdade
    this.reiniciar();
  }
  reiniciar() {
    this.jobs = []; this.atual = null; this.seq = 0; this.callbacks = []; this._novosCallbacks = [];
    this.pedidos = { LINHA: false, INJETORA: false, CELULA: false, PORTA: false };
    this.etapaCodigo = 0; this.pausaApi = false; this.carga = { ativa: false, alvo: 95, forcada: false, manual: false }; this.tOcioso = 0;
  }
  paraGravar() { return { cfg: this.cfg }; }

  // ------------------------------------------------------------------ estado do robô visto pelo Fleet (cap. 7.3.2)
  online() { const a = this.N.amr; return this.N.emAuto() && a.wifi; }
  statusRobo() {
    const a = this.N.amr;
    if (!this.online()) return 2;
    if (this.N.emergencia() || a.bumper || a.erro || a.precisaReset || !a.localizado) return 7;
    if (a.carregando) return 5;
    if (this.atual) return 4;
    return 3;
  }
  statusTexto() {
    const s = this.statusRobo(), a = this.N.amr;
    if (s === 4 && a.obst) return 'OBST';
    if (s === 4 && this.atual && this.atual.status === ST.ESPERANDO) return 'Waiting';
    if (s === 7) return a.localizado || !this.online() ? 'Exception' : 'Exception (not located)';
    return ROBO_TXT[s];
  }
  disponivel() { const s = this.statusRobo(); return (s === 3 || s === 5) && this.N.amr.soc >= this.cfg.minimo && !this.carga.forcada; }
  pausado() { return this.pausaApi || this.N.cv('Frota_Pausa') || !this.N.amr.wifi || !!(this.atual && this.atual.pausado); }
  fila() { return this.jobs.filter((j) => j.status === ST.CRIADO).sort((x, y) => x.prioridade - y.prioridade || x.criado - y.criado); }
  querCarregar() { return this.carga.ativa && this.online(); }

  // ------------------------------------------------------------------ dispositivos (ECS): pede -> libera
  pedir(disp, v) { if (disp in this.pedidos) this.pedidos[disp] = !!v; }
  liberado(disp) { return this.N.cv(LIBERA[disp]); }
  etapaDispositivo(disp, esperando) {
    const j = this.atual; if (!j) return;
    if (esperando) { if (j.status !== ST.ESPERANDO) { j.status = ST.ESPERANDO; j.msg = `Aguardando o CLP: ${LIBERA[disp]}`; } }
    else if (j.status === ST.ESPERANDO) { j.status = ST.EXECUTANDO; j.msg = ''; }
  }
  // evento de dispositivo no modo "receber" (5.8.1.1): a borda de subida do sinal inicia o workflow
  eventoDispositivo(tag) {
    const w = M.WORKFLOWS.find((x) => x.gatilho === tag); if (!w) return;
    if (this.jobs.some((j) => j.wf === w.codigo && [10, 20, 25, 28, 50].includes(j.status))) { this.N._ev(`Fleet: ${tag} ignorado, já existe um job do workflow ${w.codigo} em andamento.`); return; }
    this.criarDeWorkflow(w.codigo, 'DEVICE');
  }

  // ------------------------------------------------------------------ jobs
  _codigo(pref) { this.seq++; return `${pref}${String(this.seq).padStart(6, '0')}`; }
  criarDeWorkflow(codigo, origem, missionCode) {
    const w = M.WORKFLOWS.find((x) => x.codigo === codigo); if (!w) return falha(ERR.valor, `workflow ${codigo} não existe`);
    return this.criar({ missionCode: missionCode || this._codigo('T'), missionType: 'RACK_MOVE', wf: w.codigo, nome: w.nome, containerModelCode: String(w.container), origem,
      passos: w.passos.map((p, i) => Object.assign({ sequence: i + 1, passStrategy: 'AUTO', waitingMillis: 0 }, p)) });
  }
  criar(o) {
    if (this.jobs.some((j) => j.code === o.missionCode)) return falha(ERR.missao, 'The API mission code is duplicated.');
    const j = { code: o.missionCode, tipo: o.missionType, wf: o.wf || '', nome: o.nome || o.missionType, containerCode: o.containerCode || '', containerPedido: o.containerCode || '', containerModel: o.containerModelCode || '',
      prioridade: o.priority || 1, origem: o.origem || 'INTERFACE', interno: !!o.interno, status: ST.CRIADO, passos: o.passos, i: 0, fase: 'inicio', alvo: 0, inicioNo: 0, msg: '',
      criado: this.N.t, criadoEm: this.agora(), inicio: null, fim: null, fimEm: null, tEspera: 0, idleNode: o.idleNode || '', pausado: false, cancelarAoFim: false, alvoCarga: o.alvoCarga, cargaManual: !!o.cargaManual };
    this.jobs.push(j);
    while (this.jobs.length > 40) { const k = this.jobs.findIndex((x) => x.status >= 30 && x.status !== ST.AVISO && x !== this.atual); if (k < 0) break; this.jobs.splice(k, 1); }
    if (!j.interno) this.N._ev(`Fleet: job ${j.code} criado (${j.nome}), origem ${j.origem}.`);
    return resp();
  }
  _cb(j, status, msg = '') {
    this.etapaCodigo = ETAPA[status] || this.etapaCodigo;
    if (j.interno) return;
    const a = this.N.amr;
    const c = { missionCode: j.code, viewBoardType: '', slotCode: '', robotId: ROBO.id, containerCode: a.rack || j.containerCode || '', currentPosition: M.codigoNo(a.ultimoNo || 0), missionStatus: status, message: msg, missionData: {} };
    this.callbacks.push(Object.assign({ t: +this.N.t.toFixed(1) }, c)); if (this.callbacks.length > 40) this.callbacks.shift();
    this._novosCallbacks.push(c);
  }
  drenarCallbacks() { const l = this._novosCallbacks; this._novosCallbacks = []; return l; }
  _terminar(j, status, msg) {
    j.status = status; j.fim = this.N.t; j.fimEm = this.agora(); j.msg = msg || '';
    this._cb(j, status === ST.COMPLETO ? 'COMPLETED' : 'CANCELED', msg || '');
    if (!j.interno) { this.N._ev(`Fleet: job ${j.code} ${status === ST.COMPLETO ? 'completo' : 'cancelado'}${msg ? ' (' + msg + ')' : ''}.`); if (status === ST.COMPLETO) this.N.planta.kpi.jobs++; }
    if (this.atual === j) { this.atual = null; this.tOcioso = 0; }
  }
  _aviso(j, msg) { if (j.status !== ST.AVISO) { j.status = ST.AVISO; j.msg = msg; this.N._ev(`Fleet: job ${j.code} em aviso: ${msg}. Corrija a causa e use "Recuperar".`, 'aviso'); } }

  aoErroDoRobo(txt) { const j = this.atual; this.N.pararNoLugar(); if (j && j.status !== ST.AVISO) { this._aviso(j, txt); } }
  aoResetDoRobo() { /* o job continua em aviso até o "Recuperar" (recoverMission) */ }
  aoRoboOffline() { this.N.pararNoLugar(); this.carga.ativa = false; const j = this.atual; if (j && (j.fase === 'mover' || j.fase === 'resolver')) j.fase = 'resolver'; }
  aoRoboOnline() { this.tOcioso = 0; }

  // ------------------------------------------------------------------ passo
  passo(dt) {
    if (!this.online() || !this.N.amr.localizado) return;
    if (this.atual) this._executar(this.atual, dt); else this._ocioso(dt);
  }

  _ocioso(dt) {
    const N = this.N, a = N.amr, c = this.cfg, C = this.carga;
    if (N.bloqueadoSeg()) return;
    const prox = this.fila().find((j) => !j.interno) || null;
    if (C.ativa) {
      if (a.soc >= C.alvo - 0.01) { C.ativa = false; C.forcada = false; C.manual = false; N._ev(`Fleet: recarga concluída em ${a.soc.toFixed(0)} %.`); }
      else if (prox && !C.forcada && !C.manual && a.soc >= c.seguro) { C.ativa = false; N._ev(`Fleet: recarga interrompida em ${a.soc.toFixed(0)} % para atender o job ${prox.code} (acima do nível de segurança, ${c.seguro} %).`); }
      else return;
    }
    const interno = this.fila().find((j) => j.interno) || null;
    if (prox && a.soc >= c.minimo) { this._comecar(prox); return; }
    if (interno) { this._comecar(interno); return; }
    this.tOcioso += dt;
    if (this.tOcioso < 1.5) return;
    if (prox && !prox.msg) prox.msg = `Bateria abaixo do nível mínimo de operação (${c.minimo} %)`;
    if (c.autoCarga && a.soc < c.ocioso && !(a.noAtual === 10 && a.soc >= 99.5)) {
      const forcada = a.soc < c.forcado;
      this.criar({ missionCode: this._codigo('AUTOCHARGE-'), missionType: 'CHARGE', nome: forcada ? 'Recarga completa forçada' : 'Recarga automática', origem: 'SELF', interno: true, alvoCarga: forcada ? 100 : c.alto, forcada,
        passos: [{ sequence: 1, position: 'CH1', type: 'NODE_POINT', actionType: 'CHARGE' }] });
      this.jobs[this.jobs.length - 1].forcada = forcada;
      return;
    }
    if (c.standby && this.tOcioso > 4 && !a.rack && a.noAtual !== 9) {
      this.criar({ missionCode: this._codigo('I-MOVE-'), missionType: 'MOVE', nome: 'Ir para o nó de espera', origem: 'SELF', interno: true, passos: [{ sequence: 1, position: 'PK1', type: 'NODE_POINT' }] });
    }
  }
  _comecar(j) { this.atual = j; j.msg = ''; j.status = ST.EXECUTANDO; j.inicio = this.N.t; j.fase = 'resolver'; j.inicioNo = this.N.amr.ultimoNo; this.carga.ativa = false; }

  _resolver(j, st) {
    const N = this.N;
    if (st.type === 'NODE_AREA') {
      const area = M.acharArea(st.position); if (!area) return { erro: `área ${st.position} não existe` };
      if (st.actionType === 'UP_CONTAINER') {
        const cand = area.nos.map((n) => N.rackNoNo(n)).filter(Boolean).filter((r) => !j.containerModel || String(r.modelo) === String(j.containerModel));
        const r = cand.find((x) => (st.quer === 'cheio' ? x.nivel >= 0.95 : st.quer === 'vazio' ? x.nivel <= 0.05 : true));
        return r ? { n: r.no } : { espera: `Aguardando rack ${st.quer || ''} na área ${area.codigo}` };
      }
      const livre = area.nos.find((n) => !N.rackNoNo(n));
      return livre ? { n: livre } : { espera: `Aguardando vaga livre na área ${area.codigo}` };
    }
    const no = M.acharNo(st.position); if (!no) return { erro: `nó ${st.position} não existe` };
    if (st.actionType === 'DOWN_CONTAINER' && N.rackNoNo(no.n)) return { espera: `Aguardando a vaga ${no.ext || no.n} ficar livre` };
    return { n: no.n };
  }

  _executar(j, dt) {
    const N = this.N, a = N.amr;
    if (j.status === ST.AVISO) return;
    if (N.bloqueadoSeg() && j.fase !== 'mover') return;
    // job interno (ir para a espera, recarga automática) cede a vez a um job de produção
    if (j.interno && N.rota && !N.rota.encurtar && a.soc >= this.cfg.minimo && this.fila().some((x) => !x.interno) && (j.tipo === 'MOVE' || (!j.forcada && !j.cargaManual && a.soc >= this.cfg.seguro))) N.rota.encurtar = true;
    const st = j.passos[j.i];
    switch (j.fase) {
      case 'resolver': {
        j.tEspera += dt; if (j.tEspera < 0.25) return; j.tEspera = 0;
        if (j.pausado || this.pausaApi) { j.status = ST.ESPERANDO; j.msg = 'Pausado'; return; }
        const r = this._resolver(j, st);
        if (r.erro) return this._aviso(j, r.erro);
        if (r.espera) { j.status = ST.ESPERANDO; j.msg = r.espera; return; }
        if (st.actionType === 'DOWN_CONTAINER' && !a.rack) return this._aviso(j, 'O robô não está carregando um contêiner para baixar');
        if (st.actionType === 'UP_CONTAINER' && a.rack) return this._aviso(j, 'O robô já está com um contêiner levantado');
        j.status = ST.EXECUTANDO; j.msg = ''; j.alvo = r.n;
        const plano = N.planejar(r.n);
        if (!plano) return this._aviso(j, `Sem caminho até ${M.codigoNo(r.n)}`);
        if (plano.tr.length) {
          this._cb(j, 'MOVE_BEGIN'); j.fase = 'mover';
          N.iniciarRota(plano, (res) => { if (this.atual !== j) return; if (res.abortado) { this._terminar(j, ST.CANCELADO, 'substituído'); return; } this._cb(j, 'ARRIVED'); j.fase = 'agir'; });
        } else { this._cb(j, 'ARRIVED'); j.fase = 'agir'; }
        return;
      }
      case 'mover': if (!N.rota && !N.bloqueadoSeg()) j.fase = 'resolver'; return;      // a rota caiu (ex.: troca de modo): planeja de novo
      case 'agir': {
        if (st.actionType === 'UP_CONTAINER') {
          const r = N.rackNoPonto(a.x, a.y, 0.06);
          if (!r) return this._aviso(j, `Contêiner não encontrado no nó ${M.codigoNo(j.alvo)} (a câmera não leu o código QR do rack)`);
          if (j.containerPedido && r.codigo !== j.containerPedido) return this._aviso(j, `Código QR do rack lido (${r.codigo}) diferente do containerCode da missão (${j.containerPedido})`);
          a.liftAlvo = 0.08; N._fala('levantando'); j.fase = 'lift';
        } else if (st.actionType === 'DOWN_CONTAINER') { a.liftAlvo = 0; N._fala('baixando'); j.fase = 'lift'; }
        else if (st.actionType === 'CHARGE') { this.carga = { ativa: true, alvo: j.alvoCarga || this.cfg.alto, forcada: !!j.forcada, manual: !!j.cargaManual }; j.fase = 'pos'; j.tEspera = 0; }
        else { j.fase = 'pos'; j.tEspera = 0; }
        return;
      }
      case 'lift':
        if (N.liftEmMovimento()) return;
        if (st.actionType === 'UP_CONTAINER') { if (!a.rack) return this._aviso(j, 'A elevação não pegou o contêiner'); j.containerCode = a.rack; this._cb(j, 'UP_CONTAINER'); }
        else this._cb(j, 'DOWN_CONTAINER');
        j.fase = 'pos'; j.tEspera = 0; return;
      case 'pos':
        if (st.passStrategy === 'MANUAL') { if (!st._avisado) { st._avisado = true; j.status = ST.ESPERANDO; j.msg = 'Aguardando operationFeedback (passStrategy MANUAL)'; this._cb(j, 'WAITFEEDBACK'); } if (!st._liberado) return; j.status = ST.EXECUTANDO; j.msg = ''; }
        else { j.tEspera += dt; if (j.tEspera * 1000 < (st.waitingMillis || 0)) return; }
        j.i++;
        if (j.cancelarAoFim) return this._terminar(j, ST.CANCELADO, 'cancelamento NORMAL');
        if (j.i >= j.passos.length) return this._terminar(j, ST.COMPLETO);
        j.fase = 'resolver'; j.tEspera = 1; return;
      default: j.fase = 'resolver';
    }
  }

  // ------------------------------------------------------------------ comandos da tela (botões) -> mesmas funções da API
  comando(c) {
    const r = (x) => ({ ok: x.success, erro: x.success ? undefined : `${x.code}: ${x.message}`, resposta: x });
    switch (c.acao) {
      case 'workflow': return r(this.criarDeWorkflow(c.codigo, 'PDA'));
      case 'mover': return r(this.api('robotMove', { robotId: ROBO.id, nodeCode: c.no }));
      case 'carregar': return r(this.api('chargeRobot', { robotId: ROBO.id, necessary: 1, targetLevel: 95 }));
      case 'cancelar': return r(this.api('missionCancel', { requestId: 'tela', missionCode: c.code, cancelMode: c.modo || 'FORCE' }));
      case 'pausar': return r(this.api('pauseMission', { robotId: ROBO.id }));
      case 'recuperar': return r(this.api('recoverMission', { robotId: ROBO.id }));
      case 'feedback': return r(this.api('operationFeedback', { requestId: 'tela', missionCode: c.code || (this.atual && this.atual.code) }));
      case 'cfg': for (const k of Object.keys(this.cfg)) if (k in c) this.cfg[k] = typeof this.cfg[k] === 'boolean' ? !!c[k] : typeof this.cfg[k] === 'number' ? +c[k] : String(c[k]);
        this.cfg.vVazio = Math.max(0.1, Math.min(2.0, this.cfg.vVazio)); this.cfg.vCarga = Math.max(0.1, Math.min(1.5, this.cfg.vCarga)); this.N._gravar(); return { ok: true };
      case 'api': return { ok: true, resposta: this.api(c.nome, c.corpo || {}) };
      default: return { ok: false, erro: 'ação do Fleet desconhecida' };
    }
  }

  // ------------------------------------------------------------------ API KUKA-interface (cap. 7). POST /interfaces/api/amr/<nome>
  api(nome, b = {}) {
    const N = this.N;
    const acharJob = () => this.jobs.find((j) => (b.missionCode && j.code === b.missionCode) || (b.taskCode && j.code === b.taskCode)) || ((b.robotId && String(b.robotId) === ROBO.id) || b.containerCode ? this.atual : null);
    switch (nome) {
      case 'submitMission': {
        for (const k of ['orgId', 'requestId', 'missionCode', 'missionType']) if (!b[k]) return falha(ERR.falta, `A required parameter is missing: ${k}`);
        if (!['RACK_MOVE', 'MOVE'].includes(b.missionType)) return falha(ERR.opcao, `missionType ${b.missionType}: this simulator supports RACK_MOVE and MOVE (lift AMR)`);
        if (b.robotIds && b.robotIds.length && !b.robotIds.map(String).includes(ROBO.id)) return falha(ERR.robo, 'The requested robot or robot type does not exist.');
        if (b.templateCode) return this.criarDeWorkflow(b.templateCode, 'INTERFACE', b.missionCode);
        if (!Array.isArray(b.missionData) || !b.missionData.length) return falha(ERR.falta, 'A required parameter is missing: missionData');
        const passos = [];
        for (const m of [...b.missionData].sort((x, y) => (x.sequence || 0) - (y.sequence || 0))) {
          if (!m.position) return falha(ERR.falta, 'A required parameter is missing: position');
          const tipo = m.type || 'NODE_POINT';
          if (!['NODE_POINT', 'NODE_AREA'].includes(tipo)) return falha(ERR.opcao, `type ${tipo}`);
          if (tipo === 'NODE_POINT' ? !M.acharNo(m.position) : !M.acharArea(m.position)) return falha(ERR.no, `The requested node does not exist: ${m.position}`);
          if (m.actionType && !['UP_CONTAINER', 'DOWN_CONTAINER'].includes(m.actionType)) return falha(ERR.opcao, `actionType ${m.actionType}`);
          if (b.missionType === 'MOVE' && m.actionType) return falha(ERR.valor, 'MOVE missions do not take actionType');
          passos.push({ sequence: m.sequence || passos.length + 1, position: String(m.position), type: tipo, actionType: m.actionType || null, passStrategy: m.passStrategy === 'MANUAL' ? 'MANUAL' : 'AUTO', waitingMillis: +m.waitingMillis || 0 });
        }
        return this.criar({ missionCode: String(b.missionCode), missionType: b.missionType, nome: b.missionType === 'MOVE' ? 'Missão de movimento' : 'Missão de rack', containerCode: b.containerCode || '', containerModelCode: b.containerModelCode || '', priority: b.priority || 1, origem: 'INTERFACE', idleNode: b.idleNode || '', passos });
      }
      case 'missionCancel': {
        const j = acharJob(); if (!j) return falha(ERR.valor, 'mission not found');
        if (j.status >= 30 && j.status !== ST.AVISO) return falha(ERR.valor, 'mission already finished');
        const modo = b.cancelMode || 'FORCE';
        if (!['FORCE', 'NORMAL'].includes(modo)) return falha(ERR.opcao, `cancelMode ${modo}: this simulator supports FORCE and NORMAL`);
        if (j !== this.atual) { this._terminar(j, ST.CANCELADO, 'cancelado na fila'); return resp(); }
        if (modo === 'NORMAL' && j.status !== ST.AVISO) { j.cancelarAoFim = true; j.status = ST.CANCELANDO; return resp(); }
        N.pararNoLugar(); this._terminar(j, ST.CANCELADO, `cancelamento ${modo}`); return resp();
      }
      case 'operationFeedback': {
        const j = acharJob() || this.atual; if (!j || j !== this.atual || j.fase !== 'pos') return falha(ERR.valor, 'no workflow is waiting for a manual release');
        j.passos[j.i]._liberado = true; return resp();
      }
      case 'pauseMission': { const j = acharJob() || this.atual; if (!j) { this.pausaApi = true; return resp('', 'lang.wcs.common.ok'); } j.pausado = true; this.pausaApi = true; return resp('', 'lang.wcs.common.ok'); }
      case 'recoverMission': case 'retryMission': {
        this.pausaApi = false; const j = acharJob() || this.atual;
        if (j) {
          j.pausado = false;
          if (j.status === ST.AVISO) {
            if (N.bloqueadoSeg()) return falha(ERR.valor, 'robot still in error: release the emergency stop and reset the robot first');
            if (!N.amr.localizado) return falha(ERR.valor, 'robot not located: move it onto a floor QR code first');
            j.status = ST.EXECUTANDO; j.msg = ''; j.fase = j.fase === 'lift' || j.fase === 'agir' ? 'agir' : j.fase === 'pos' ? 'pos' : 'resolver';
            if (j.fase === 'agir' && j.passos[j.i].actionType === 'UP_CONTAINER' && N.amr.rack) j.fase = 'lift';
            N._ev(`Fleet: job ${j.code} recuperado.`);
          }
        }
        return resp('', 'lang.wcs.common.ok');
      }
      case 'jobQuery': {
        let l = this.jobs.filter((j) => !j.interno);
        if (b.jobCode) l = l.filter((j) => j.code === b.jobCode);
        if (b.status) l = l.filter((j) => j.status === +b.status);
        if (b.containerCode) l = l.filter((j) => j.containerCode === b.containerCode);
        if (b.workflowCode) l = l.filter((j) => j.wf === String(b.workflowCode).trim());
        return resp(l.slice(-(+b.limit || 10)).reverse().map((j) => this._jobApi(j)));
      }
      case 'robotQuery': {
        if (b.robotId && String(b.robotId) !== ROBO.id) return resp([]);
        return resp([this._roboApi()]);
      }
      case 'containerQueryAll': case 'containerQuery': {
        let l = N.planta.racks;
        if (b.containerCode) l = l.filter((r) => r.codigo === String(b.containerCode));
        if (b.containerModelCode) l = l.filter((r) => String(r.modelo) === String(b.containerModelCode));
        if (b.nodeCode) { const n = M.acharNo(b.nodeCode); l = l.filter((r) => n && r.no === n.n); }
        if (b.areaCode) { const ar = M.acharArea(b.areaCode); l = l.filter((r) => ar && ar.nos.includes(r.no)); }
        if (b.emptyFullStatus === 0 || b.emptyFullStatus === 1) l = l.filter((r) => (r.nivel >= 0.95 ? 1 : 0) === b.emptyFullStatus);
        return resp(l.map((r) => ({ containerCode: r.codigo, nodeCode: r.no ? M.codigoNo(r.no) : '', orientation: (r.th * 180 / Math.PI).toFixed(1), containerModelCode: String(r.modelo), emptyFullStatus: r.nivel >= 0.95 ? 1 : 0, inMapStatus: 1, isCarry: r.erguido ? 1 : 0, containerCheckCode: r.codigo, mapCode: M.MAPA_CODIGO, districtCode: '1' })));
      }
      case 'chargeRobot': {
        if (String(b.robotId) !== ROBO.id) return falha(ERR.robo, 'The requested robot or robot type does not exist.');
        if (b.targetLevel == null || b.necessary == null) return falha(ERR.falta, 'A required parameter is missing: necessary, targetLevel');
        if (+b.necessary === 0 && N.amr.soc >= (+b.lowestLevel || 0)) return resp(null, 'OK');
        const code = b.missionCode || this._codigo('I-CHARGE-');
        const r = this.criar({ missionCode: code, missionType: 'CHARGE', nome: 'Recarga manual', origem: 'INTERFACE', interno: true, alvoCarga: Math.max(1, Math.min(100, +b.targetLevel)), cargaManual: true, passos: [{ sequence: 1, position: 'CH1', type: 'NODE_POINT', actionType: 'CHARGE' }] });
        return r.success ? resp(null, 'OK') : r;
      }
      case 'robotMove': {
        if (String(b.robotId) !== ROBO.id) return falha(ERR.robo, 'The requested robot or robot type does not exist.');
        const no = M.acharNo(b.nodeCode); if (!no) return falha(ERR.no, 'The requested node does not exist.');
        const code = b.missionCode || this._codigo('I-MOVE-');
        const r = this.criar({ missionCode: code, missionType: 'MOVE', nome: `Mover para ${no.ext || M.codigoNo(no.n)}`, origem: 'INTERFACE', passos: [{ sequence: 1, position: String(no.n), type: 'NODE_POINT', actionType: null, passStrategy: 'AUTO', waitingMillis: 0 }] });
        return r.success ? resp(code, 'OK') : r;
      }
      default: return falha('100001', `API ${nome} is not available in this simulator`);
    }
  }
  _data(ms) { if (ms == null) return null; const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }
  _jobApi(j) {
    const alvo = j.alvo ? M.no(j.alvo) : null, ini = j.inicioNo ? M.no(j.inicioNo) : null, ult = j.passos[j.passos.length - 1];
    return { jobCode: j.code, workflowId: j.wf ? 100000 + +j.wf.slice(1) : null, containerCode: j.containerCode, robotId: ROBO.id, status: j.status, workflowName: j.wf ? j.nome : '', workflowCode: j.wf, workflowPriority: j.prioridade,
      mapCode: M.MAPA_CODIGO, targetCellCode: alvo ? M.codigoNo(alvo.n) : '', beginCellCode: ini ? M.codigoNo(ini.n) : '', targetCellCodeForeign: alvo ? alvo.ext || '' : '', beginCellCodeForeign: ini ? ini.ext || '' : '',
      finalNodeCode: ult ? ult.position : '', warnFlag: j.status === ST.AVISO ? 1 : 0, warnCode: j.status === ST.AVISO ? j.msg : null, completeTime: this._data(j.fimEm), spendTime: j.fim != null && j.inicio != null ? Math.round(j.fim - j.inicio) : null,
      createUsername: 'admin', createTime: this._data(j.criadoEm), source: j.origem, materialsInfo: '-' };
  }
  _roboApi() {
    const a = this.N.amr, j = this.atual;
    return { robotId: ROBO.id, robotType: ROBO.tipo, mapCode: M.MAPA_CODIGO, floorNumber: M.ANDAR, buildingCode: 'B1', containerCode: a.rack || '', status: this.statusRobo(), occupyStatus: j ? 1 : 0,
      batteryLevel: Math.round(a.soc * 10) / 10, batteryVoltage: Math.round(a.tensao * 10) / 10, nodeCode: M.codigoNo(a.ultimoNo || 0), x: (a.x * 1000).toFixed(1), y: (a.y * 1000).toFixed(1), robotOrientation: (a.th * 180 / Math.PI).toFixed(1),
      missionCode: j && !j.interno ? j.code : null, rcsMissionCode: j ? j.code : null, rcsMissionStatus: j ? (j.status === ST.ESPERANDO ? 12 : 9) : -1,
      liftStatus: this.N.liftEmMovimento() ? 2 : a.rack ? 1 : 0, reliability: a.localizado ? 1 : 0, runTime: String(Math.round(a.horas)), karOsVersion: '', mileage: a.odometro.toFixed(1),
      leftMotorTemperature: a.tempE.toFixed(1), rightMotorTemperature: a.tempD.toFixed(1), liftMotorTemperature: a.tempLift.toFixed(1), rotateMotorTemperature: '0.0',
      rotateTimes: a.giros, liftTimes: a.liftVezes, nodeForeignCode: (M.no(a.ultimoNo) || {}).ext || '', errorMessage: a.erro ? a.erro.txt : this.N.emergencia() ? 'Emergency stop' : a.bumper ? 'Bumper collision' : '' };
  }

  retrato() {
    const j = this.atual;
    return { cfg: this.cfg, robo: { id: ROBO.id, tipo: ROBO.tipo, status: this.statusRobo(), statusTxt: this.statusTexto(), disponivel: this.disponivel() },
      atual: j ? j.code : null, pausado: this.pausado(), pedidos: this.pedidos, etapa: this.etapaCodigo, carga: this.carga,
      jobs: this.jobs.slice(-14).reverse().map((x) => ({ code: x.code, tipo: x.tipo, nome: x.nome, wf: x.wf, origem: x.origem, interno: x.interno, status: x.status, statusTxt: ST_TXT[x.status], i: x.i, n: x.passos.length, fase: x.fase, msg: x.msg,
        passo: x.passos[Math.min(x.i, x.passos.length - 1)], alvo: x.alvo, container: x.containerCode, dur: x.inicio != null ? Math.round((x.fim != null ? x.fim : this.N.t) - x.inicio) : null })),
      callbacks: this.callbacks.slice(-12).reverse() };
  }
}

module.exports = { Fleet, ROBO, ST, ST_TXT, ROBO_TXT, ETAPA, LIBERA };
