'use strict';
/**
 * Núcleo do SZ-V32N simulado (scanner laser de segurança Keyence) + a célula de robô que ele protege.
 * Determinístico: o tempo só anda pelo passo(dt). Tudo o que está aqui vem do manual K60GB:
 *   5-1 OSSD, 5-3/5-4 objeto mínimo e tempo de resposta, 5-7 interlock e ON-delay, 5-8 EDM,
 *   6-1 troca de banco, 6-7 laser off, 7-x saídas AUX e informação de estado, 9-x display, 11 erros/alertas.
 * Fora do escopo desta versão (diga isso ao aluno): muting/override, encoder, pontos de referência,
 * várias cabeças, multi-OSSD, rede (UDP/EtherNet/IP/PROFINET).
 */
const SZV = require('../public/core/szv-comum');
const { E: ERROS, PRIORIDADE } = require('../public/core/szv-erros');
const { Mundo } = require('./mundo');

const T_PARTIDA = 8;                 // "After about 8 seconds" (9-1)
const T_LEITURA_PC = 1.5;            // tela "PC Connection" ao ler a configuração
const T_ESCRITA_PC = 2.0;            // escrita da configuração antes da confirmação
const T_CONTATOR = 0.025;            // tempo de manobra de K1/K2
const T_FOTO = 1.0;                  // "History Saving" ~1 s por foto (7-2)
const SERIAL_DISPLAY = '41A27C93', SERIAL_HEAD = '41B05518';
const MAC = '00:01:FC:2A:7C:93';
// E/S da célula para o CLP (modo "com comunicação"), servidor Modbus TCP do simulador. Uma variável por sinal.
const COILS = ['Torre_Verde', 'Torre_Amarela', 'Torre_Vermelha', 'Buzzer', 'Lampada_Reset', 'Robo_Habilita', 'Robo_VelReduzida'];
const ENTRADAS_CELULA = ['S1_Partida', 'S2_Parada_NF', 'S0_Emergencia_NF', 'S3_Reset', 'KM_Potencia', 'Robo_EmCiclo', 'Robo_NaHome'];
const T_QUEDA_MODBUS = 1.0;           // sem telegrama válido por 1 s -> saídas da célula zeradas (estado seguro)

class Nucleo {
  constructor({ salvos = {}, aoGravar = () => {}, log = () => {}, relogio = () => new Date().toISOString() } = {}) {
    this.aoGravar = aoGravar; this.log = log; this.relogio = relogio;
    this.mundo = new Mundo(); this.visitanteT = new Map();   // realidade virtual: último sinal de cada óculos que anda como pessoa
    if (salvos.moveis) for (const [k, m] of Object.entries(salvos.moveis)) if (m && m.c) this.mundo.mover(k, m.c[0], m.c[1]);
    this.cfg = salvos.cfg || null;
    if (this.cfg) SZV.ajustarBancos(this.cfg);
    this.dataCfg = salvos.dataCfg || null;
    this.senha = salvos.senha || '1111';
    this.histErros = salvos.histErros || [];
    this.histTransf = salvos.histTransf || [];
    this.histDet = (this.cfg && this.cfg.hist.modo === 'multi' && salvos.histDet) ? salvos.histDet : [];
    this.seqHist = salvos.seqHist || 1;
    // configurações Ethernet comuns (IP etc.): só mudam quando "Apply communication settings" é transferido (8-5 passo 5)
    this.eth = salvos.eth || { ipModo: 'static', ip: [0, 0, 0, 0], mask: [255, 255, 255, 0], gw: [0, 0, 0, 0], nome: '' };
    // célula: 'interno' = sem comunicação (fiação + lógica interna); 'clp' = CLP comanda pela rede
    this.celula = { modo: salvos.modoCelula === 'clp' ? 'clp' : 'interno', coils: {}, ultimoModbus: -99, clientesModbus: 0, ciclos: 0 };
    // operador automático (opção da aba Célula): depois de uma parada por segurança, dá RESET e PARTIDA quando a zona fica livre
    // Vem DESLIGADO: no SZ-V real, com interlock manual, a máquina só volta com o RESET. (O valor "autoOp" gravado pelas
    // versões 1.1.2 a 1.1.4, em que o pré-configurar ligava a opção, é ignorado de propósito.)
    this.autoOp = !!salvos.autoOpDemo; this.auto = { pend: false, livreDesde: 0, rodAnt: false };
    for (const k of COILS) this.celula.coils[k] = false;
    this.rede = { eipConexoes: 0, eipRun: false, eipOwner: false, eipStatus: false, eipPeer: '' };
    this.t = 0;
    this.energia = true;
    this.bancada = { sujeira: 0, interferencia: false, reflexivo: false, janelaQuebrada: false, ossdCurto: false, auxCurto: false, k1Colado: false, edmLigado: true, usb: true };
    this.botoes = { reset: false, partida: false, parada: false, emerg: false };
    this.chaves = { laserOff: false };
    this.entradasMan = {}; for (let n = 3; n <= 10; n++) this.entradasMan[n] = false;
    this.maq = { k1: false, k2: false, tk1: 0, tk2: 0, rodando: false, ciclo: 0 };
    this.d = new Int32Array(SZV.N);
    this.versaoCfg = 1; this.versaoHist = 1;
    this.ligar();
  }

  // ------------------------------------------------------------------ energia / partida
  ligar() {
    this.energia = true; this.tLigado = 0;
    this.fase = 'startup';
    this.errosAtivos = new Map();            // code -> { desde, travado }
    this.latch3 = new Set();                 // erros tipo 3 (só com desligar/ligar)
    this.scan = { acum: 0, prot: false, protCont: 0, protLivre: 99, protDet: false, wA: false, wACont: 0, wALivre: 99, wADet: false, wB: false, wBCont: 0, wBLivre: 99, wBDet: false, pontoProt: null, pontoAviso: null };
    this.interlock = false; this.partidaPendente = true; this.onDelayAte = 0; this.laserOffAnt = false;
    this.reset = { on: false, desde: 0 };
    this.banco = 0; this.bancoInval = 0; this.esperaBanco = false;
    this.ossd = false; this.ossdAnt = false; this.edmErrT = 0;
    this.pc = { conectado: false, logado: false, lendoAte: 0, transf: null, sim: null, simDet: false, auxTeste: null };
    this.histAtual = { prot: null, warnA: null, warnB: null };
    this.fotoAte = 0;
    this.alertasAnt = new Set();
    this.estInfo = { t: 0, latchA: null };
    if (this.cfg && this.cfg.hist.modo === 'single') { this.histDet = []; this.versaoHist++; }
  }
  desligar() {
    this.energia = false; this.fase = 'off'; this.ossd = false; this.interlock = false;
    if (this.cfg && this.cfg.hist.modo === 'single') { this.histDet = []; this.versaoHist++; }
  }
  gravar() {
    this.aoGravar(this.paraGravar());
  }
  paraGravar() {
    return { eth: this.eth, modoCelula: this.celula.modo, autoOpDemo: this.autoOp, cfg: this.cfg, dataCfg: this.dataCfg, senha: this.senha, histErros: this.histErros.slice(0, 100), histTransf: this.histTransf.slice(0, 20),
      histDet: this.cfg && this.cfg.hist.modo === 'multi' ? this.histDet : [], seqHist: this.seqHist, moveis: this.mundo.moveis };
  }

  // ------------------------------------------------------------------ entradas físicas
  entrada(n) {
    if (n === 1) return this.botoes.reset || this.chaves.laserOff;
    if (n === 2) return this.bancada.edmLigado && !this.maq.k1 && !this.maq.k2;   // NF de K1 e K2 em série
    return !!this.entradasMan[n];
  }
  entradas() { const e = {}; for (let n = 1; n <= 10; n++) e[n] = this.entrada(n); return e; }

  // ------------------------------------------------------------------ passo de simulação
  passo(dt) {
    this.t += dt;
    if (this.mundo.pessoa && this.t - this.pessoaT > 1.5) this.mundo.pessoaSai();     // a tela que andava fechou ou perdeu a conexão: a pessoa some
    if (this.mundo.visitantes.size) for (const [id, t] of this.visitanteT) if (this.t - t > 3) { this.mundo.visitanteSai(id); this.visitanteT.delete(id); }   // o óculos parou de mandar sinal há 3 s (o mesmo prazo do espelho; celular lento ou Wi-Fi oscilando não faz a pessoa piscar)
    this.passoRapido();
    this.passoAutoOperador();
    if (!this.energia) { this.atualizarMaquina(dt, false); return; }
    this.tLigado += dt;
    if (this.tLigado < T_PARTIDA) { this.fase = 'startup'; this.ossd = false; this.atualizarMaquina(dt, false); return; }

    // varredura do laser no período do ciclo (80 ms modo padrão)
    const per = (this.cfg ? SZV.PERIODO[this.cfg.prot.modo][this.cfg.prot.ciclo] : 80) / 1000;
    this.scan.acum += dt;
    if (this.scan.acum >= per) { this.scan.acum -= per; this.varrer(per); }

    this.avaliarErros(dt);
    const cfg = this.cfg;
    const transfer = this.pc.transf;
    if (transfer && transfer.fase === 'escrevendo' && this.t - transfer.t0 >= T_ESCRITA_PC) transfer.fase = 'aprovacao';

    const erroAtivo = this.erroPrincipal(false);
    if (transfer) this.fase = 'pc';
    else if (!cfg) this.fase = 'waitcfg';
    else if (erroAtivo) this.fase = 'error';
    else if (this.pc.auxTeste) this.fase = 'auxtest';
    else this.fase = 'normal';

    let ossd = false;
    if (this.fase === 'normal') {
      if (this.partidaPendente) {                       // partida: energização, nova configuração ou reset de erro
        this.partidaPendente = false;
        this.interlock = cfg.interlock >= 1;            // Manual na partida
        this.scan.protDet = this.scan.prot; this.scan.protLivre = this.scan.prot ? 0 : 99;
      }
      // troca de banco (6-1)
      this.esperaBanco = false;
      if (cfg.adv.bank) {
        const b = SZV.decodificarBanco(cfg.adv.bankMetodo, cfg.adv.bankN, this.entradas());
        if (b < 0) {
          if (this.bancoNuncaValido) this.esperaBanco = true;
          else { this.bancoInval += dt; if (this.bancoInval > cfg.adv.bankTrans + 0.03) this.ativarErro('001C'); }
        } else { this.bancoInval = 0; this.bancoNuncaValido = false; if (b !== this.banco) { this.banco = b; this.log(`banco ${b} selecionado`); } }
      } else this.banco = 0;
      const laserOff = cfg.adv.laserOff && this.entrada(1);
      this.laserOff = laserOff;
      // interlock de reinício (Manual/Manual): proteção detectada -> trava até o reset
      if (cfg.interlock === 2 && this.scan.protDet && this.ossdAnt) this.interlock = true;
      // reset (pulso >= 100 ms na entrada 1, atua na borda de descida)
      this.tratarReset(cfg, laserOff);
      // ON-delay: conta a partir de quando o objeto saiu
      if (cfg.onDelay.en && this.scan.protDet) this.onDelayAte = -1;
      if (cfg.onDelay.en && !this.scan.protDet && this.onDelayAte === -1) this.onDelayAte = this.t + cfg.onDelay.s;
      if (this.laserOffAnt && !laserOff) this.onDelayAte = 0;     // ON-delay não atua na volta do laser off
      this.laserOffAnt = laserOff;
      const emOnDelay = cfg.onDelay.en && this.onDelayAte > 0 && this.t < this.onDelayAte;
      ossd = !this.esperaBanco && !laserOff && !this.scan.protDet && !this.interlock && !emOnDelay;
      this.emOnDelay = emOnDelay;
    } else {
      this.laserOff = false; this.emOnDelay = false; this.esperaBanco = false;
      if (this.fase === 'error') this.tratarResetErro();
    }
    if (this.bancada.ossdCurto && this.fase !== 'startup') ossd = false;    // o erro de OSSD já foi gerado; saída segura
    this.ossd = ossd;
    this.registrarHistorico();
    this.verificarEDM(dt);
    this.ossdAnt = ossd;
    this.atualizarMaquina(dt, true);
  }

  tratarReset(cfg, laserOff) {
    const r = this.entrada(1) && !cfg.adv.laserOff;
    if (r && !this.reset.on) { this.reset.on = true; this.reset.desde = this.t; }
    if (!r && this.reset.on) {
      this.reset.on = false;
      const largura = this.t - this.reset.desde;
      if (largura >= 0.1 && this.interlock && !this.scan.protDet && !laserOff) { this.interlock = false; this.onDelayAte = 0; this.log('reset: interlock terminado'); }
    }
  }
  tratarResetErro() {
    const r = this.entrada(1);
    if (r && !this.reset.on) { this.reset.on = true; this.reset.desde = this.t; }
    if (!r && this.reset.on) {
      this.reset.on = false;
      if (this.t - this.reset.desde < 0.1) return;
      let limpou = false;
      for (const [code, e] of [...this.errosAtivos]) {
        if (ERROS[code].tipo === 2 && !e.causa) { this.errosAtivos.delete(code); limpou = true; }
      }
      if (limpou) { this.partidaPendente = true; this.log('reset: erro removido'); }
    }
  }

  // ------------------------------------------------------------------ varredura e detecção
  varrer(per) {
    const cfg = this.cfg;
    this.contScans = ((this.contScans || 0) + 1) & 0xFF;
    this.mundo.varrer(this.d);
    if (!cfg) return;
    const z = cfg.bancos[this.banco] ? cfg.bancos[this.banco].zonas : cfg.bancos[0].zonas;
    const det = (perfil, objMin) => {
      // agrupa feixes consecutivos com eco dentro da zona; o grupo vale se a largura >= metade do objeto mínimo
      let melhor = null, grupo = 0, larg = 0, iMin = -1, dMin = Infinity, achou = false;
      const fechar = () => { if (grupo && larg >= objMin * 0.5) { achou = true; if (!melhor || dMin < melhor.d) melhor = { i: iMin, d: dMin }; } grupo = 0; larg = 0; dMin = Infinity; };
      for (let i = 0; i < SZV.N; i++) {
        const d = this.d[i];
        if (d > SZV.R_LIMITADA && d < perfil[i]) {
          grupo++; larg += d * SZV.PASSO_ANG * Math.PI / 180;
          if (d < dMin) { dMin = d; iMin = i; }
        } else fechar();
      }
      fechar();
      return achou ? { x: Math.round(melhor.d * SZV.COS[melhor.i]), y: Math.round(melhor.d * SZV.SEN[melhor.i]), i: melhor.i } : null;
    };
    const laserOff = cfg.adv.laserOff && this.entrada(1);
    const pP = laserOff ? null : det(z.protA, cfg.prot.obj);
    const pA = laserOff ? null : det(z.warnA, cfg.warn.obj);
    const pB = laserOff || !cfg.adv.warnB ? null : det(z.warnB, cfg.warn.obj);
    this.scan.prot = !!pP; this.scan.pontoProt = pP; this.scan.wA = !!pA; this.scan.wB = !!pB; this.scan.pontoAviso = pA || pB;
    // tempo de resposta: n varreduras seguidas para desligar; resposta + 150 ms livre para religar (5-4, 10-2)
    const nP = Math.max(2, Math.round(cfg.prot.resp / (per * 1000))), nW = Math.max(2, Math.round(cfg.warn.resp / (per * 1000)));
    const deb = (k, raw, n, resp) => {
      const s = this.scan;
      if (raw) { s[k + 'Cont']++; s[k + 'Livre'] = 0; if (s[k + 'Cont'] >= n) s[k + 'Det'] = true; }
      else { s[k + 'Cont'] = 0; s[k + 'Livre'] += per * 1000; if (s[k + 'Livre'] >= resp + SZV.ACRESC_OFF_ON) s[k + 'Det'] = false; }
    };
    deb('prot', this.scan.prot, nP, cfg.prot.resp);
    deb('wA', this.scan.wA, nW, cfg.warn.resp);
    deb('wB', this.scan.wB, nW, cfg.warn.resp);
    // modo simulação do Configurator: zona nova testada sem transferir (8-6)
    if (this.pc.sim) this.pc.simDet = !!det(this.pc.sim, cfg.prot.obj);
  }

  // ------------------------------------------------------------------ erros e alertas
  ativarErro(code, causa = false) {
    if (!this.errosAtivos.has(code)) {
      this.errosAtivos.set(code, { desde: this.t, causa });
      if (ERROS[code].tipo === 3) this.latch3.add(code);
      if (ERROS[code].tipo !== 'alerta') {
        this.histErros.unshift({ code, nome: ERROS[code].nome, tLig: Math.round(this.tLigado), data: this.relogio() });
        if (this.histErros.length > 100) this.histErros.length = 100;
        this.versaoHist++; this.gravar();
        this.log(`erro ${code} ${ERROS[code].nome}`);
      }
    } else this.errosAtivos.get(code).causa = causa;
  }
  causa(code, presente) {
    const e = this.errosAtivos.get(code);
    const tipo = ERROS[code].tipo;
    if (presente) { this.ativarErro(code, true); return; }
    if (!e) return;
    e.causa = false;
    if (tipo === 'alerta' || tipo === 1) { this.errosAtivos.delete(code); if (tipo === 1) this.partidaPendente = true; }
    // tipo 2: espera o reset; tipo 3: espera desligar/ligar
  }
  avaliarErros(dt) {
    const b = this.bancada, cfg = this.cfg;
    this.causa('0421', b.janelaQuebrada);
    if (this.latch3.has('0421')) this.ativarErro('0421', b.janelaQuebrada);
    this.causa('0410', !b.janelaQuebrada && b.sujeira >= 80);
    this.causa('0400', b.sujeira >= 50 && b.sujeira < 80);
    this.causa('0401', b.interferencia);
    this.causa('0402', b.reflexivo);
    this.causa('0003', b.auxCurto && !!cfg && cfg.aux.some((a) => a !== 'none'));
    if (b.ossdCurto && cfg) this.causa('0010', true); else this.causa('0010', false);
    this.causa('0028', !!cfg && !cfg.edm.en && b.edmLigado);
    // MI error: nada volta em mais de 60° (sem paredes por perto) — não acontece na célula padrão
    // alertas novos entram no histórico de detecção
    const alertas = [...this.errosAtivos.keys()].filter((c) => ERROS[c].tipo === 'alerta');
    for (const c of alertas) if (!this.alertasAnt.has(c)) this.novoHist({ tipo: 'alert', code: c, nome: ERROS[c].nome });
    this.alertasAnt = new Set(alertas);
  }
  alertasAtivos() { return PRIORIDADE.filter((c) => this.errosAtivos.has(c) && ERROS[c].tipo === 'alerta'); }
  erroPrincipal(incluirAlertas) {
    for (const c of PRIORIDADE) if (this.errosAtivos.has(c) && (incluirAlertas || ERROS[c].tipo !== 'alerta')) return c;
    return null;
  }

  // ------------------------------------------------------------------ EDM (5-8)
  verificarEDM(dt) {
    const cfg = this.cfg;
    if (!cfg || !cfg.edm.en || this.fase !== 'normal') { this.edmErrT = 0; return; }
    const esperado = !this.ossd;                    // OSSD OFF -> contatores abertos -> NF fechado -> EDM ON
    if (this.entrada(2) !== esperado) { this.edmErrT += dt; if (this.edmErrT > cfg.edm.t) { this.ativarErro('001A'); this.edmErrT = 0; } }
    else this.edmErrT = 0;
  }

  // ------------------------------------------------------------------ histórico de detecção (7-2)
  novoHist(o) {
    const h = Object.assign({ id: this.seqHist++, tLig: Math.round(this.tLigado), data: this.relogio(), banco: this.banco, head: 1, dur: null }, o);
    const cfg = this.cfg;
    const max = cfg && cfg.hist.modo === 'multi' ? 100 : 500;
    if (cfg && cfg.hist.modo === 'multi' && cfg.hist.ordem === 'first' && this.histDet.length >= 10) return null;
    this.histDet.unshift(h); if (this.histDet.length > max) this.histDet.length = max;
    this.versaoHist++;
    if (cfg && cfg.hist.modo === 'multi') this.gravar();
    return h;
  }
  registrarHistorico() {
    const s = this.scan, H = this.histAtual;
    const regra = (k, det, tipo, ponto) => {
      if (det && !H[k] && this.fase === 'normal') {
        const p = ponto || { x: 0, y: 0, i: 0 };
        H[k] = this.novoHist({ tipo, x: p.x, y: p.y, objeto: this.mundo.objetoNoFeixe(p.i), t0: this.t });
        if (tipo === 'prot' && H[k]) {
          H[k].foto = true; H[k].quadro = Array.from(this.d); this.fotoAte = this.t + T_FOTO;
          let n = 0; for (const h of this.histDet) if (h.quadro && ++n > 30) { delete h.quadro; h.foto = false; }   // últimas 30 fotos (7-2)
        }
      }
      if ((!det || this.fase !== 'normal') && H[k]) { H[k].dur = Math.round((this.t - H[k].t0) * 10) / 10; H[k] = null; this.versaoHist++; }
    };
    regra('prot', s.protDet && !this.ossd, 'prot', s.pontoProt);
    regra('warnA', s.wADet, 'warnA', s.pontoAviso);
    if (this.cfg && this.cfg.adv.warnB) regra('warnB', s.wBDet, 'warnB', s.pontoAviso);
  }

  // ------------------------------------------------------------------ saídas AUX (5-6, 7-x)
  saidasAux() {
    const cfg = this.cfg;
    if (!this.energia || !cfg || this.fase === 'startup' || this.fase === 'waitcfg' || this.fase === 'pc') return [false, false, false, false];
    if (this.pc.auxTeste) return this.pc.auxTeste.slice(0, 4).map(Boolean);
    if (this.bancada.auxCurto) return [false, false, false, false];
    const err = !!this.erroPrincipal(false), alerta = [...this.errosAtivos.keys()].some((c) => ERROS[c].tipo === 'alerta');
    const normal = this.fase === 'normal';
    const val = (f) => {
      switch (f) {
        case 'error': return !err;
        case 'alert': return !alerta;
        case 'erroralert': return !err && !alerta;
        case 'ossd': return this.ossd;
        case 'protdet': return normal && !this.laserOff && !this.scan.protDet;
        case 'warndet': return normal && !this.laserOff && !this.scan.wADet && !this.scan.wBDet;
        case 'irr': return normal && this.interlock && !this.scan.protDet;
        case 'normal': return normal && this.ossd;
        default: return false;
      }
    };
    const s = cfg.aux.map(val);
    if (cfg.stateInfo.en) { const [a, b] = this.pulsoEstado(); s[0] = a; s[1] = b; }
    return s;
  }
  // saída de informação de estado (7-1): AUX1 = janela, AUX2 = n pulsos do estado de maior prioridade
  numPulsos() {
    const c = this.erroPrincipal(true);
    if (c) return ERROS[c].pulsos;
    if (this.esperaBanco) return 9;
    if (this.interlock && !this.scan.protDet) return 2;
    if (this.scan.protDet) return 3;
    if (this.emOnDelay) return 2;
    const b = this.banco;
    return b === 0 ? 1 : b <= 3 ? 5 + b : b <= 7 ? 16 + b : b <= 15 ? 24 : b <= 23 ? 25 : 26;
  }
  pulsoEstado() {
    const T = this.cfg.stateInfo.pulso / 1000, P = 100 * T;
    const fase = this.t % P;
    if (fase < T * 0.5) this.estInfo.n = this.numPulsos();
    const n = this.estInfo.n || 1;
    const janela = fase >= T && fase < T + 2 * n * T + T;
    const k = Math.floor((fase - 2 * T) / T);
    const pulso = janela && k >= 0 && k < 2 * n && k % 2 === 0;
    return [janela, pulso];
  }

  // ------------------------------------------------------------------ célula do robô (relé de segurança simples)
  atualizarMaquina(dt, ligado) {
    const m = this.maq, alvo = ligado && this.energia && this.ossd;
    const ajusta = (k) => { const tk = 't' + k; if (m[k] !== alvo) { m[tk] += dt; if (m[tk] >= T_CONTATOR) { m[k] = alvo; m[tk] = 0; } } else m[tk] = 0; };
    ajusta('k1'); ajusta('k2');
    if (this.bancada.k1Colado) m.k1 = true;          // contato soldado: K1 não abre
    const potencia = m.k1 && m.k2 && !this.botoes.emerg;   // relé de segurança: OSSD + emergência cortam a potência (parada categoria 0)
    const cel = this.celula, aviso = this.scan && (this.scan.wADet || this.scan.wBDet);
    let roda, reduz;
    if (cel.modo === 'clp') {
      const ok = this.t - cel.ultimoModbus <= T_QUEDA_MODBUS;
      if (!ok && Object.values(cel.coils).some(Boolean)) { for (const k of COILS) cel.coils[k] = false; this.log('Modbus: CLP sem comunicar há 1 s, saídas da célula desligadas'); }
      roda = potencia && cel.coils.Robo_Habilita; reduz = cel.coils.Robo_VelReduzida;
      m.torre = { verde: cel.coils.Torre_Verde, amarela: cel.coils.Torre_Amarela, vermelha: cel.coils.Torre_Vermelha, buzzer: cel.coils.Buzzer };
      m.lampReset = cel.coils.Lampada_Reset;
      m.rodando = roda;
    } else {
      if (!potencia || this.botoes.parada) m.rodando = false;
      if (potencia && this.botoes.partida && !this.botoes.parada) m.rodando = true;
      roda = m.rodando; reduz = !!aviso;               // AUX "detecção na zona de aviso" -> velocidade reduzida
      const pisca = Math.floor(this.t * 2) % 2 === 0;
      m.torre = { verde: roda, amarela: !!aviso && this.energia, vermelha: this.energia && !this.ossd, buzzer: false };
      m.lampReset = this.interlock && this.scan && !this.scan.protDet && this.fase === 'normal' ? pisca : this.interlock;
    }
    m.reduzida = !!(roda && reduz);
    if (roda) {
      const antes = m.ciclo;
      m.ciclo = (m.ciclo + dt / 6 * (reduz ? 0.3 : 1)) % 1;   // ciclo de pega-e-põe de 6 s; reduzida = 30 %
      if (m.ciclo < antes) cel.ciclos++;
    }
  }
  // ------------------------------------------------------------------ E/S da célula para o CLP (Modbus TCP)
  entradasCelula() {
    const m = this.maq;
    return { S1_Partida: this.botoes.partida, S2_Parada_NF: !this.botoes.parada, S0_Emergencia_NF: !this.botoes.emerg, S3_Reset: this.botoes.reset,
      KM_Potencia: m.k1 && m.k2, Robo_EmCiclo: !!m.rodando, Robo_NaHome: m.ciclo < 0.02 || m.ciclo > 0.98 };
  }
  modbusTelegrama() { this.celula.ultimoModbus = this.t; }
  escreverCoil(i, v) { const k = COILS[i]; if (!k) return false; this.celula.coils[k] = !!v; return true; }
  lerCoil(i) { const k = COILS[i]; return k ? !!this.celula.coils[k] : null; }
  lerEntradaCelula(i) { const k = ENTRADAS_CELULA[i]; return k ? !!this.entradasCelula()[k] : null; }

  // ------------------------------------------------------------------ quem anda de óculos (realidade virtual)
  // Não é um comando da tela: o servidor chama isto a cada pose que o celular manda (x, y dos pés em mm; ang para onde a pessoa olha).
  // O efeito é só o de uma pessoa de verdade: as pernas entram no plano do laser. Sem notícia por 3 s, ela some.
  visitante(id, on, x, y, ang) {
    if (on && this.mundo.visitanteEm(id, Number(x), Number(y), Number(ang))) { this.visitanteT.set(id, this.t); return true; }
    this.mundo.visitanteSai(id); this.visitanteT.delete(id); return false;
  }

  // ------------------------------------------------------------------ comandos da tela
  comando(c) {
    switch (c.c) {
      case 'mover': { const ok = this.mundo.mover(c.id, Number(c.x), Number(c.y), !!c.arr); const m = this.mundo.moveis[c.id]; return { ok, pos: m ? m.c : null, impedido: ok ? null : this.mundo.ultimoImpedimento }; }
      case 'pessoa': if (c.on && this.mundo.pessoaEm(Number(c.x), Number(c.y), Number(c.ang))) this.pessoaT = this.t; else this.mundo.pessoaSai(); return { ok: true, pessoa: this.mundo.pessoa };
      case 'entrada': if (c.n >= 3 && c.n <= 10) this.entradasMan[c.n] = !!c.v; return { ok: true };
      case 'botao': if (c.id in this.botoes) this.botoes[c.id] = !!c.v; return { ok: true };
      case 'chave': if (c.id in this.chaves) this.chaves[c.id] = !!c.v; return { ok: true };
      case 'bancada':
        if (!(c.k in this.bancada)) return { ok: false };
        this.bancada[c.k] = c.k === 'sujeira' ? Math.max(0, Math.min(100, Number(c.v) || 0)) : !!c.v;
        if (c.k === 'usb' && !c.v) { this.pc.conectado = false; this.pc.logado = false; this.pc.sim = null; if (this.pc.transf) this.abortarTransf(); }
        return { ok: true };
      case 'celulaModo':
        this.celula.modo = c.v === 'clp' ? 'clp' : 'interno'; this.maq.rodando = false;
        for (const k of COILS) this.celula.coils[k] = false; this.gravar(); return { ok: true };
      case 'trocarJanela': this.bancada.janelaQuebrada = false; this.bancada.sujeira = 0; return { ok: true };
      case 'energia': if (c.v && !this.energia) this.ligar(); if (!c.v && this.energia) this.desligar(); return { ok: true };
      case 'pc': return this.comandoPC(c);
      case 'rapido': return this.comandoRapido(c);
      case 'autoOp': this.autoOp = !!c.v; this.auto.pend = false; this.gravar(); return { ok: true };
      default: return { ok: false, erro: 'comando desconhecido' };
    }
  }
  // ------------------------------------------------------------------ botões rápidos da tela (atalhos do professor)
  // "Pré-configurar": grava a configuração de exemplo do guia (a mesma do tutorial: PNP, Manual/Manual, EDM, 160 ms,
  // zonas A, EtherNet/IP no IP do HUB), como se ela tivesse sido transferida e aprovada no Configurator, e PARA AÍ:
  // o SZ-V fica em Interlock / Reset Ready e a partida da célula é do operador (RESET e depois PARTIDA), como no real.
  // "Zerar tudo": estado de fábrica (sem configuração, senha 1111, históricos vazios, bancada sem defeitos, móveis
  // guardados, célula sem comunicação) e uma nova partida de 8 s, que termina em WAITING FOR CONFIGURATION.
  bancadaPadrao() { return { sujeira: 0, interferencia: false, reflexivo: false, janelaQuebrada: false, ossdCurto: false, auxCurto: false, k1Colado: false, edmLigado: true, usb: true }; }
  guardarMoveis() { const novo = new Mundo(); for (const [k, m] of Object.entries(novo.moveis)) this.mundo.mover(k, m.c[0], m.c[1]); }
  soltarComandos() {
    for (const k of Object.keys(this.botoes)) this.botoes[k] = false;
    this.chaves.laserOff = false;
    for (let n = 3; n <= 10; n++) this.entradasMan[n] = false;
  }
  comandoRapido(c) {
    if (c.op === 'zerar') {
      this.rapido = null;
      this.cfg = null; this.dataCfg = null; this.senha = '1111';
      this.histErros = []; this.histTransf = []; this.histDet = []; this.seqHist = 1;
      this.eth = { ipModo: 'static', ip: [0, 0, 0, 0], mask: [255, 255, 255, 0], gw: [0, 0, 0, 0], nome: '' };
      this.celula.modo = 'interno'; for (const k of COILS) this.celula.coils[k] = false; this.celula.ciclos = 0;
      this.autoOp = false; this.auto.pend = false;
      this.bancada = this.bancadaPadrao(); this.soltarComandos(); this.guardarMoveis();
      this.maq = { k1: false, k2: false, tk1: 0, tk2: 0, rodando: false, ciclo: 0 };
      this.versaoCfg++; this.versaoHist++; this.gravar(); this.ligar();
      this.log('zerar tudo: estado de fábrica, nova partida');
      return { ok: true };
    }
    if (c.op === 'preconfigurar') {
      if (!this.energia) this.ligar();
      const cfg = SZV.configExemplo();
      const ip = String(c.ip || '').split('.').map(Number);
      cfg.com.proto = 'eip'; cfg.com.aplicar = true; cfg.com.ipModo = 'static';
      if (ip.length === 4 && ip.every((v) => v >= 0 && v <= 255) && ip.some((v) => v)) cfg.com.ip = ip;
      cfg.com.mask = [255, 255, 255, 0];
      const erros = SZV.validar(cfg);
      if (erros.length) return { ok: false, erro: 'A configuração de exemplo não passou na validação.', erros };
      this.bancada = this.bancadaPadrao(); this.soltarComandos(); this.guardarMoveis();
      this.celula.modo = 'interno'; for (const k of COILS) this.celula.coils[k] = false;
      this.pc.transf = null; this.pc.sim = null; this.pc.auxTeste = null;
      for (const code of [...this.errosAtivos.keys()]) this.errosAtivos.delete(code);
      // mesmo efeito do "Accept" do Configurator (comandoPC, op aprovar)
      this.cfg = cfg; this.dataCfg = this.relogio();
      this.eth = { ipModo: cfg.com.ipModo, ip: cfg.com.ip.slice(), mask: cfg.com.mask.slice(), gw: cfg.com.gw.slice(), nome: cfg.com.nome || '' };
      this.histTransf.unshift({ data: this.dataCfg, arquivo: 'Pré-configuração rápida', crc: SZV.codigoConfig(cfg), serial: SERIAL_DISPLAY, nivel: 'Responsible personnel' });
      this.histDet = []; this.versaoHist++; this.versaoCfg++;
      this.partidaPendente = true; this.bancoNuncaValido = true; this.banco = 0;
      this.ossd = false;                                      // configuração nova: a OSSD cai na hora, como numa transferência
      this.gravar(); this.log(`pré-configuração rápida: ${SZV.codigoConfig(cfg)} gravada; o SZ-V aguarda o RESET do operador`);
      this.rapido = null;                                     // configurar o scanner não dá partida na máquina: RESET e PARTIDA são do operador
      this.autoOp = false; this.auto.pend = false; this.gravar();     // como no real: depois de uma invasão, só volta com RESET e PARTIDA
      return { ok: true, crc: SZV.codigoConfig(cfg) };
    }
    return { ok: false, erro: 'operação desconhecida' };
  }
  passoRapido() {
    const r = this.rapido; if (!r) return;
    if (this.t - r.t0 > 40) { this.soltarComandos(); this.rapido = null; this.log('pré-configuração: o robô não partiu em 40 s (confira erros no display)'); return; }
    if (r.fase === 'reset') {
      if (this.fase !== 'normal' || this.scan.protDet || this.partidaPendente) return;   // espera a partida, a configuração nova entrar e a zona livre
      if (this.ossd) { r.fase = 'partida'; return; }                     // interlock automático: já liga sozinho
      if (!this.interlock) return;
      this.botoes.reset = true; r.ate = this.t + 0.3; r.fase = 'soltaReset';
    } else if (r.fase === 'soltaReset') {
      if (this.t < r.ate) return;
      this.botoes.reset = false; r.ate = this.t + 3; r.fase = 'aguardaOssd';
    } else if (r.fase === 'aguardaOssd') {
      if (this.ossd && this.maq.k1 && this.maq.k2) r.fase = 'partida';
      else if (this.t > r.ate) r.fase = 'reset';                         // tenta o RESET de novo
    } else if (r.fase === 'partida') {
      if (!(this.maq.k1 && this.maq.k2)) return;
      this.botoes.partida = true; r.ate = this.t + 0.3; r.fase = 'soltaPartida';
    } else if (r.fase === 'soltaPartida') {
      if (this.t < r.ate) return;
      this.botoes.partida = false; this.rapido = null;
      this.log(this.maq.rodando ? 'pré-configuração: OSSD ligada, robô em ciclo' : 'pré-configuração: PARTIDA dada, mas o robô não entrou em ciclo');
    }
  }
  // Operador automático: só age quando o robô parou porque a SEGURANÇA cortou a potência (não por PARADA nem EMERGÊNCIA),
  // só no modo sem comunicação, e só depois de 1,5 s com a zona de proteção livre. Usa a mesma sequência do pré-configurar.
  passoAutoOperador() {
    const a = this.auto, rod = !!this.maq.rodando;
    if (a.rodAnt && !rod && !this.botoes.parada && !this.botoes.emerg && !(this.maq.k1 && this.maq.k2)) a.pend = true;
    a.rodAnt = rod;
    if (!this.autoOp || this.celula.modo !== 'interno') { a.pend = false; return; }
    if (!a.pend || this.rapido) return;
    if (rod) { a.pend = false; return; }
    const livre = this.fase === 'normal' && !this.scan.protDet && !this.botoes.emerg && !this.botoes.parada;
    if (!livre) { a.livreDesde = this.t; return; }
    if (this.t - a.livreDesde < 1.5) return;
    a.pend = false; this.rapido = { fase: 'reset', t0: this.t, ate: 0 };
    this.log('operador automático: zona livre, RESET e PARTIDA');
  }
  podePC() {
    if (!this.energia) return 'Cannot communicate with the SZ-V. Check the power supply of the SZ-V.';
    if (!this.bancada.usb) return 'Cannot communicate with the SZ-V. Check that the USB cable is connected.';
    if (this.tLigado < T_PARTIDA) return 'The SZ-V is starting up. Wait a moment and try again.';
    return null;
  }
  abortarTransf() { this.pc.transf = null; this.cfg = null; this.versaoCfg++; this.gravar(); }
  comandoPC(c) {
    const pc = this.pc;
    const bloq = this.podePC();
    if (bloq && c.op !== 'estado') return { ok: false, erro: bloq };
    switch (c.op) {
      case 'conectar': pc.conectado = true; return { ok: true };
      case 'desconectar': pc.conectado = false; pc.logado = false; pc.sim = null; pc.auxTeste = null; return { ok: true };
      case 'ler':
        pc.conectado = true; pc.lendoAte = this.t + T_LEITURA_PC;
        return { ok: true, cfg: this.cfg, crc: SZV.codigoConfig(this.cfg), data: this.dataCfg, serialDisplay: SERIAL_DISPLAY, serialHead: SERIAL_HEAD, aguardando: !this.cfg };
      case 'login':
        pc.conectado = true;
        if (String(c.senha) !== this.senha) return { ok: false, erro: 'The password is incorrect.' };
        pc.logado = true; return { ok: true };
      case 'logout': pc.logado = false; return { ok: true };
      case 'senha':
        if (!pc.logado) return { ok: false, erro: 'Log in as responsible personnel.' };
        if (String(c.antiga) !== this.senha) return { ok: false, erro: 'The current password is incorrect.' };
        if (!/^\d{4,8}$/.test(String(c.nova))) return { ok: false, erro: 'Enter 4 to 8 digits.' };
        this.senha = String(c.nova); this.gravar(); return { ok: true };
      case 'transferir': {
        if (!pc.logado) return { ok: false, erro: 'Log in to the SZ-V.' };
        const cfg = JSON.parse(JSON.stringify(c.cfg));
        const erros = SZV.validar(cfg);
        if (erros.length) return { ok: false, erro: 'The settings cannot be transferred.', erros };
        pc.transf = { fase: 'escrevendo', t0: this.t, cfg };
        this.ossd = false;
        return { ok: true };
      }
      case 'aprovar': {
        const tr = pc.transf; if (!tr || tr.fase !== 'aprovacao') return { ok: false, erro: 'No configuration is waiting for approval.' };
        if (!c.aceito) { this.abortarTransf(); this.log('configuração não aceita: SZ-V em "Waiting for configuration"'); return { ok: true, aguardando: true }; }
        this.cfg = tr.cfg; this.dataCfg = this.relogio(); pc.transf = null;
        if (this.cfg.com.aplicar) this.eth = { ipModo: this.cfg.com.ipModo, ip: this.cfg.com.ip.slice(), mask: this.cfg.com.mask.slice(), gw: this.cfg.com.gw.slice(), nome: this.cfg.com.nome || '' };
        this.histTransf.unshift({ data: this.dataCfg, arquivo: c.arquivo || '', crc: SZV.codigoConfig(this.cfg), serial: SERIAL_DISPLAY, nivel: 'Responsible personnel' });
        this.histDet = []; this.versaoHist++; this.versaoCfg++;
        this.partidaPendente = true; this.errosAtivos.delete('001C'); this.bancoNuncaValido = true; this.banco = 0;
        this.gravar(); this.log(`configuração ${SZV.codigoConfig(this.cfg)} transferida e aprovada`);
        return { ok: true, crc: SZV.codigoConfig(this.cfg) };
      }
      case 'cancelarTransf': if (pc.transf) this.abortarTransf(); return { ok: true };
      case 'simulacao': pc.sim = c.perfil ? c.perfil.slice(0, SZV.N) : null; pc.simDet = false; return { ok: true };
      case 'historico': return { ok: true, det: this.histDet, erros: this.histErros, transf: this.histTransf };
      case 'limparHist':
        if (this.cfg && this.cfg.hist.modo === 'multi' && !pc.logado) return { ok: false, erro: 'Only responsible personnel can clear the detection history in the multi-frame mode.' };
        this.histDet = []; this.versaoHist++; this.gravar(); return { ok: true };
      case 'limparErros':
        if (!pc.logado) return { ok: false, erro: 'Clearing error history is only possible when logged in as the responsible personnel.' };
        this.histErros = []; this.versaoHist++; this.gravar(); return { ok: true };
      case 'reiniciar': this.ligar(); this.log('SZ-V reiniciado'); return { ok: true };
      case 'inicializar':
        if (!pc.logado) return { ok: false, erro: 'Log in as responsible personnel.' };
        this.cfg = null; this.dataCfg = null; this.histErros = []; this.eth = { ipModo: 'static', ip: [0, 0, 0, 0], mask: [255, 255, 255, 0], gw: [0, 0, 0, 0], nome: '' }; this.histDet = []; this.histTransf = []; this.senha = '1111';
        this.versaoCfg++; this.versaoHist++; this.gravar(); this.ligar(); pc.logado = false;
        return { ok: true };
      case 'auxTeste':
        if (!pc.logado) return { ok: false, erro: 'Log in to the SZ-V.' };
        pc.auxTeste = c.on ? (c.saidas || [false, false, false, false]) : null; return { ok: true };
      case 'estado': return { ok: true, pc: this.retratoPC() };
      default: return { ok: false, erro: 'operação desconhecida' };
    }
  }

  // ------------------------------------------------------------------ retrato para a tela
  retratoPC() {
    const pc = this.pc;
    return { usb: this.bancada.usb, conectado: pc.conectado, logado: pc.logado, lendo: this.t < pc.lendoAte, transf: pc.transf ? pc.transf.fase : null,
      sim: !!pc.sim, simDet: pc.simDet, auxTeste: pc.auxTeste };
  }
  textoDisplay() {
    // estado mostrado no display (11-3): { linhas, cor, tipo }
    const s = this.scan;
    if (!this.energia) return { linhas: [], cor: 'off' };
    if (this.fase === 'startup') return { linhas: ['SZ-V series', 'Start Up'], cor: 'startup' };
    if (this.fase === 'pc' || this.t < this.pc.lendoAte) return { linhas: ['PC Connection'], cor: 'black' };
    if (this.fase === 'waitcfg') return { linhas: ['WAITING FOR', 'CONFIGURATION'], cor: 'red', grande: false };
    if (this.fase === 'auxtest') return { linhas: ['AUX output test'], cor: 'red' };
    const err = this.erroPrincipal(false);
    if (err) { const e = ERROS[err]; return { linhas: ['Error', e.curto, e.head ? `(Head ${e.head})` : ''], cor: 'red', erro: err }; }
    const alerta = this.erroPrincipal(true);
    const vermelho = !this.ossd;
    let linhas;
    if (this.esperaBanco) linhas = ['Waiting for Bank', 'Input'];
    else if (this.laserOff) linhas = ['Normal Operation', 'Laser Shutdown'];
    else if (this.interlock) linhas = s.protDet ? ['Interlock'] : ['Interlock', 'Reset Ready'];
    else if (this.emOnDelay) linhas = ['Normal Operation', 'ON Delay'];
    else if (this.t < this.fotoAte) linhas = ['Normal Operation', 'History Saving'];
    else linhas = null;                                   // "NORMAL OPERATION" grande
    const r = { linhas: linhas || ['NORMAL', 'OPERATION'], grande: !linhas, cor: vermelho ? 'red' : 'green' };
    if (alerta) { r.alerta = alerta; if (!linhas) { r.linhas = ['Normal Operation', `Alert: ${ERROS[alerta].curto}`]; r.grande = false; } }
    return r;
  }
  retrato() {
    const cfg = this.cfg, s = this.scan;
    const ativos = [...this.errosAtivos.keys()];
    return {
      t: Math.round(this.t * 1000) / 1000, energia: this.energia, tLigado: Math.round(this.tLigado * 10) / 10, fase: this.fase,
      display: this.textoDisplay(),
      ossd: this.ossd, protDet: s.protDet, protRaw: s.prot, wADet: s.wADet, wBDet: s.wBDet,
      interlock: this.interlock, resetReady: this.interlock && !s.protDet && this.fase === 'normal', onDelay: !!this.emOnDelay, laserOff: !!this.laserOff, esperaBanco: this.esperaBanco,
      banco: this.banco, crc: SZV.codigoConfig(cfg), temCfg: !!cfg, versaoCfg: this.versaoCfg, versaoHist: this.versaoHist,
      erros: ativos.filter((c) => ERROS[c].tipo !== 'alerta'), alertas: ativos.filter((c) => ERROS[c].tipo === 'alerta'), erro: this.erroPrincipal(false), alerta: this.erroPrincipal(true),
      entradas: this.entradas(), aux: this.saidasAux(), botoes: this.botoes, chaves: this.chaves, autoOp: this.autoOp, autoPend: this.auto.pend,
      maq: { k1: this.maq.k1, k2: this.maq.k2, rodando: this.maq.rodando, reduzida: this.maq.reduzida, ciclo: Math.round(this.maq.ciclo * 1000) / 1000, torre: this.maq.torre, lampReset: this.maq.lampReset },
      celula: { modo: this.celula.modo, coils: this.celula.coils, entradas: this.entradasCelula(), modbusOk: this.t - this.celula.ultimoModbus <= T_QUEDA_MODBUS, ciclos: this.celula.ciclos },
      eth: this.eth, ethTxt: this.eth.ip.join('.'), mac: MAC, rede: this.rede, proto: this.cfg ? this.cfg.com.proto : null, eipPronto: this.eipPronto(),
      bancada: this.bancada, moveis: this.mundo.moveis, pessoa: this.mundo.pessoa, visitantes: [...this.mundo.visitantes.values()], pc: this.retratoPC(),
      d: Array.from(this.d),
      pontoProt: s.pontoProt, pontoAviso: s.pontoAviso,
    };
  }
  // EtherNet/IP só responde com o protocolo EtherNet/IP transferido e um IP configurado (Communications Manual 1-5)
  eipPronto(ipHub) {
    if (!this.energia || this.tLigado < T_PARTIDA || !this.cfg || this.cfg.com.proto !== 'eip') return false;
    const ip = this.eth.ip.join('.');
    if (ip === '0.0.0.0') return false;
    return !ipHub || ipHub === '0.0.0.0' || ipHub === '127.0.0.1' || ipHub === ip;
  }
  // palavras das assemblies (SZ-V32N Communications Manual 3-4). Polaridade dos bits de zona: 1 = "Not detecting".
  assembly100() {
    const w = new Array(20).fill(0), s = this.scan, cfg = this.cfg;
    const normal = this.fase === 'normal';
    w[0] = (this.ossd ? 1 : 0) | (this.interlock && normal ? 1 << 8 : 0) | (this.interlock && normal && !s.protDet ? 1 << 9 : 0) | (this.emOnDelay ? 1 << 10 : 0) | (this.erroPrincipal(true) ? 1 << 15 : 0);
    if (normal && !this.laserOff) w[1] = (s.protDet ? 0 : 1) | (s.wADet ? 0 : 4) | (cfg && cfg.adv.warnB && s.wBDet ? 0 : 8);
    const e = this.entradas(), bit = (v, b) => (v ? 1 << b : 0);
    w[3] = bit(e[1], 0) | bit(e[2], 1) | bit(e[3], 2) | bit(e[4], 3) | bit(e[7], 4) | bit(e[8], 5) | bit(e[9], 6) | bit(e[10], 7) | bit(e[5], 8) | bit(e[6], 9);
    const a = this.saidasAux(); w[4] = bit(a[0], 0) | bit(a[1], 1) | bit(a[2], 2) | bit(a[3], 3);
    w[6] = this.fase === 'startup' ? 0 : this.fase === 'error' ? 4 : this.esperaBanco ? 2 : this.fase === 'normal' ? 1 : 3;
    const c = this.erroPrincipal(false) || this.erroPrincipal(true); w[7] = c ? parseInt(c, 16) : 0;
    w[8] = this.esperaBanco ? 255 : this.banco;
    w[9] = cfg ? parseInt(SZV.codigoConfig(cfg), 16) : 0xFFFF;
    return w;
  }
  // Measurement data (Head1): o CLP escolhe até 32 feixes; o SZ-V devolve as distâncias (mm)
  assembly101(saida) {
    const w = new Array(50).fill(0), cfg = this.cfg;
    const alto = cfg && cfg.prot.modo === 'highspeed', maxFeixe = alto ? 476 : 952;
    const pedido = saida || [];
    const valida = this.fase === 'normal' && pedido.slice(1, 33).every((b) => (b & 0xFFFF) <= maxFeixe);
    w[0] = (valida ? 1 : 0) | (alto ? 0 : 1 << 8);
    w[4] = this.contScans & 0xFF;
    w[10] = (pedido[0] || 0) & 0xFFFF;
    for (let k = 1; k <= 32; k++) {
      const b = (pedido[k] || 0) & 0xFFFF;
      const i = alto ? b * 2 : b;
      let v = 0;
      if (i < SZV.N && valida) {
        if (this.laserOff) v = 0;
        else if (this.bancada.interferencia && i % 37 === 0) v = 2;
        else v = this.d[i] > 0 ? Math.min(65533, this.d[i]) & 0xFFFE | (this.bancada.reflexivo && this.d[i] > 3000 ? 1 : 0) : 65534;
      }
      w[10 + k] = v;
    }
    return w;
  }
  configAtual() { return { cfg: this.cfg, crc: SZV.codigoConfig(this.cfg), data: this.dataCfg, versao: this.versaoCfg }; }
  historicos() { return { det: this.histDet, erros: this.histErros, transf: this.histTransf, versao: this.versaoHist }; }
}

module.exports = { Nucleo, T_PARTIDA, COILS, ENTRADAS_CELULA };
