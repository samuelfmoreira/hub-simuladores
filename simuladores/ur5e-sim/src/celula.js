/*
 * ============================================================================
 *  CÉLULA DE TRABALHO (física simples, no servidor) + PROCESSOS INDUSTRIAIS
 * ============================================================================
 *  A célula é genérica: peças, garra, esteiras, apoios (superfícies) e objetos
 *  dinâmicos. Cada PROCESSO INDUSTRIAL (pasta src/processos) descreve:
 *     - a cena 3D (lista declarativa de primitivas, desenhada pelo navegador)
 *     - os sinais (nomes das E/S) e a lógica dos equipamentos (passo)
 *     - a "missão" (placar do exercício), o roteiro e uma solução de exemplo
 *  Coordenadas no referencial da BASE do robô (metros; mesa em z = 0).
 * ============================================================================
 */
'use strict';
const K = require('../public/js/cinematica.js');
const PROCESSOS = require('./processos');
const { ajudantes, SINAIS_COMUNS } = require('./processos/comum.js');

const MESA = { x0: -1.1, x1: 0.4, y0: -0.625, y1: 0.625 };
const NOMES_COMUNS = {
  do0: 'Torre_Verde', do1: 'Torre_Amarela', do2: 'Torre_Vermelha',
  tdo0: 'Fechar_Garra', tdi0: 'Garra_Fechada', tdi1: 'Peca_na_Garra',
  bin0: 'CLP_Iniciar', bin1: 'CLP_Libera_Ciclo', bout0: 'Robo_Ciclo_OK', iout0: 'Contador_Pecas',
};

class Celula {
  constructor(robo) {
    this.robo = robo;
    this.sensoresConectados = true;   // sensores da célula ligados nas entradas digitais
    // Ligação da célula: 'robo' = sensores e atuadores na fiação do robô (DI/DO do Control Box)
    //                    'clp'  = célula comandada pelo CLP pelo Modbus da célula (servidor separado)
    this.ligacao = 'robo';
    this.mapasPers = {};              // personalização do mapa Modbus da célula, por processo: { id: { chave: { end, nome } } }
    this.cel = { cmd: {}, sen: {}, num: {} };   // estado da célula no modo 'clp'
    this.alimentacaoAuto = true;      // chegada automática de peças
    this._id = 1;
    this.serieCena = 0;
    this.trocar('pickplace');
  }

  lista() { return Object.values(PROCESSOS).map(p => ({ id: p.id, nome: p.nome, resumo: p.resumo })); }

  // ---------------------------------------------------------------- troca de processo
  trocar(id) {
    const def = PROCESSOS[id];
    if (!def) return false;
    const r = this.robo;
    this.def = def; this.id = id;
    this.ferramenta = def.ferramenta || 'garra';
    // nomes dos sinais: comuns + os do processo (os antigos de DI/DO3-7 são removidos)
    this._aplicarNomes();
    r.tcpOffset = (def.tcp || [0, 0, 0.145, 0, 0, 0]).slice();
    r.payload = def.payload || { massa: 1.2, cog: [0, 0, 0.06] };
    this.reiniciar();
    this.cena = def.cena(this);
    this.serieCena++;
    return true;
  }

  reiniciar() {
    const r = this.robo;
    this.pecas = []; this.pecaNaGarra = null; this.offsetGarra = null; this.presa = null;
    this.abertura = 1; this.apoios = []; this.esteiras = []; this.din = {};
    this.cont = { produzidas: 0, quedas: 0, ultimoCiclo: 0, tUlt: null };
    this.t = 0; this.e = {};
    r.io.di.fill(false);
    for (let i = 3; i < 8; i++) r.io.do[i] = false;
    for (let i = 8; i < 16; i++) { r.reg.inBool[i] = false; r.reg.outBool[i] = false; }
    this.cel = { cmd: {}, sen: {}, num: {} };
    this.def.iniciar(this);
    this._montarMapa();
  }

  // ---------------------------------------------------------------- ligação da célula (fiação no robô x CLP)
  // Nomes dos sinais do robô. No modo 'clp' os sensores da célula não chegam mais nas DI do robô:
  // o CLP repassa cada um num bit de entrada (input_bit_reg[8+n]) e o robô pede ações ao CLP pelos
  // bits de saída (output_bit_reg[8+n]). Assim o mesmo programa-solução vale nos dois modos.
  _aplicarNomes() {
    const r = this.robo, def = this.def, nm = def.nomes || {};
    for (const k of Object.keys(r.io.nomes)) if (/^(di\d|do[3-7]|ci\d|co\d)$/.test(k) || /^(bin|bout)(\d+)$/.test(k) && +k.replace(/\D/g, '') >= 8 || k === 'bout1') delete r.io.nomes[k];
    Object.assign(r.io.nomes, NOMES_COMUNS);
    if (this.ligacao !== 'clp') { Object.assign(r.io.nomes, nm); return; }
    for (const [id, nome] of Object.entries(nm)) {
      const m = /^(di|do)(\d)$/.exec(id); if (!m) { r.io.nomes[id] = nome; continue; }
      const k = +m[2];
      if (m[1] === 'di') r.io.nomes['bin' + (8 + k)] = nome;
      else if (this._fica(id)) r.io.nomes[id] = nome;
      else if (!this._ehEsteira(id)) r.io.nomes['bout' + (8 + k)] = nome;
    }
    r.io.nomes.bout1 = 'Robo_Executando';
  }
  _fica(id) { return (this.def.ficaNoRobo || []).includes(id); }               // saída que continua no robô (ex.: válvula de cola)
  _ehEsteira(id) { return /^Esteira/.test((this.def.nomes || {})[id] || ''); } // DO de esteira: no modo CLP quem liga é o CLP
  setLigacao(v) {
    this.ligacao = v === 'clp' ? 'clp' : 'robo';
    this._aplicarNomes();
    this.reiniciar();
    this.serieCena++;
  }
  // acesso dos processos às E/S da célula (valem nos dois modos)
  cmd(k) { const id = 'do' + k; return this.ligacao === 'clp' && !this._fica(id) ? !!this.cel.cmd[id] : !!this.robo.io.do[k]; }
  sen(k) { return this.ligacao === 'clp' ? !!this.cel.sen['di' + k] : !!this.robo.io.di[k]; }
  num(k, v) { if (this.ligacao === 'clp') this.cel.num['r' + k] = v & 0xffff; else this.robo.reg.porta[k] = v & 0xffff; }

  // Mapa Modbus da célula (servidor separado do robô). Endereços base 0, já prontos e personalizáveis.
  //   coil  (FC 01/05/15) = comandos do CLP para a célula
  //   di    (FC 02)       = sensores e estados (o CLP lê)
  //   ir    (FC 04, e também FC 03) = números (o CLP lê)
  mapaPadrao() {
    const def = this.def, nm = def.nomes || {}, L = [];
    const desc = {};
    for (const [sig, nome, d] of (def.roteiro && def.roteiro.sinais) || []) {
      const ns = String(nome).split(' / '); ns.forEach(n => { desc[n.trim()] = d; });
    }
    const ROT = { estE: 'Entrada', estT: 'Entrada', est1: 'Saida', estS: 'Saida', estA: 'Linha_A', estB: 'Linha_B' };
    let c = 0, d = 0, n = 0;
    for (const e of this.esteiras) L.push({ chave: 'est:' + e.id, tipo: 'coil', end: c++, nome: 'Liga_Esteira_' + (ROT[e.id] || e.id), desc: 'Liga o motor da esteira (1 = liga, 0 = desliga)' });
    for (let k = 3; k < 8; k++) { const id = 'do' + k; if (nm[id] && !this._fica(id) && !this._ehEsteira(id)) L.push({ chave: id, tipo: 'coil', end: c++, nome: nm[id], desc: desc[nm[id]] || 'Comando', robo: { tipo: 'bit_saida', n: 8 + k } }); }
    for (let k = 0; k < 8; k++) { const id = 'di' + k; if (nm[id]) L.push({ chave: id, tipo: 'di', end: d++, nome: nm[id], desc: desc[nm[id]] || 'Sensor', robo: { tipo: 'bit_entrada', n: 8 + k } }); }
    for (const e of this.esteiras) L.push({ chave: 'estOn:' + e.id, tipo: 'di', end: d++, nome: 'Esteira_' + (ROT[e.id] || e.id) + '_Ligada', desc: 'Retorno do contator: motor da esteira ligado' });
    for (const x of def.numerosCelula || []) L.push({ chave: x.chave, tipo: 'ir', end: n++, nome: x.nome, desc: x.desc, robo: x.registroRobo != null ? { tipo: 'registrador', n: x.registroRobo } : null });
    L.push({ chave: 'cnt', tipo: 'ir', end: n++, nome: 'Pecas_Produzidas', desc: 'Contador de peças produzidas na célula' });
    return L;
  }
  _montarMapa() {
    const pers = this.mapasPers[this.id] || {};
    this.mapa = this.mapaPadrao().map(x => Object.assign(x, pers[x.chave] || {}));
  }
  personalizarMapa(chave, campos) {
    const x = (this.mapa || []).find(m => m.chave === chave); if (!x) return 'Sinal não encontrado';
    const novo = {};
    if (campos.end != null) {
      const e = Math.round(Number(campos.end));
      if (!(e >= 0 && e <= 65535)) return 'Endereço deve ser de 0 a 65535';
      const dup = this.mapa.find(m => m !== x && m.tipo === x.tipo && m.end === e);
      if (dup) return `O endereço ${e} já é usado por ${dup.nome}`;
      novo.end = e;
    }
    if (campos.nome != null) {
      const nome = String(campos.nome).trim().replace(/\s+/g, '_');
      if (!/^[A-Za-z_][\w]{0,39}$/.test(nome)) return 'Nome: letras, números e _ (até 40), começando por letra';
      novo.nome = nome;
    }
    const p = this.mapasPers[this.id] = this.mapasPers[this.id] || {};
    p[chave] = Object.assign(p[chave] || {}, novo);
    Object.assign(x, novo);
    return null;
  }
  restaurarMapa() { delete this.mapasPers[this.id]; this._montarMapa(); }
  // leitura/escrita do servidor Modbus da célula
  lerCelula(x) {
    if (x.tipo === 'coil') return !!this.cel.cmd[x.chave];
    if (x.tipo === 'di') {
      if (x.chave.startsWith('estOn:')) { const d = this.din[x.chave.slice(6)]; return !!(d && d.v > 0); }
      return !!this.cel.sen[x.chave];
    }
    if (x.chave === 'cnt') return this.cont.produzidas & 0xffff;
    return this.cel.num[x.chave] || 0;
  }
  escreverCelula(x, v) { if (x.tipo === 'coil') this.cel.cmd[x.chave] = !!v; }

  // ---------------------------------------------------------------- utilidades para os processos
  novaPeca(o) {
    const d = o.d || [0.05, 0.05, 0.05];
    const p = Object.assign({ id: this._id++, pose: [o.pos[0], o.pos[1], o.pos[2], 0, 0, 0], d: d.slice(), cor: '#e0662a', onde: 'mesa', tipo: 'peca' }, o);
    delete p.pos;
    this.pecas.push(p);
    return p;
  }
  remover(p) { this.pecas = this.pecas.filter(x => x !== p); if (this.pecaNaGarra === p) this.pecaNaGarra = null; if (this.presa === p) this.presa = null; }
  pecaEm(pos, tol = 0.02, incluirGarra = true) {
    return this.pecas.find(p => (incluirGarra || p !== this.pecaNaGarra) && Math.abs(p.pose[0] - pos[0]) < tol && Math.abs(p.pose[1] - pos[1]) < tol && Math.abs(p.pose[2] - pos[2]) < tol + 0.01);
  }
  setDI(i, v) {
    if (this.ligacao === 'clp') { this.cel.sen['di' + i] = !!v; return; }
    if (this.sensoresConectados) this.robo.io.di[i] = !!v;
  }
  evento(msg, nivel = 'info') { this.robo.registrar(nivel, msg, 'Célula'); }
  produziu(n = 1) {
    this.cont.produzidas += n;
    if (this.cont.tUlt != null) this.cont.ultimoCiclo = this.t - this.cont.tUlt;
    this.cont.tUlt = this.t;
  }
  // pontos do braço usados nas verificações de colisão com equipamentos (TCP, flange, punhos)
  pontosRobo() {
    const fk = this.robo.fk; if (!fk) return [];
    const o = (F) => [F[3], F[7], F[11]];
    return [o(fk.tcp), o(fk.frames[6]), o(fk.frames[5]), o(fk.frames[4])];
  }
  _sl(e, x, y) { const dx = x - e.o[0], dy = y - e.o[1]; return [dx * e.dir[0] + dy * e.dir[1], -dx * e.dir[1] + dy * e.dir[0]]; }
  _limite(p) { return Math.max(0, Math.min(0.95, (p.d[0] / 2 + 0.0075 - 0.012) / 0.031)); } // abertura em que os dedos tocam a peça

  // ---------------------------------------------------------------- laço (100 Hz)
  passo(dt) {
    this.t += dt;
    if (this.ferramenta === 'garra') this._garra(dt);
    this._esteiras(dt);
    this.def.passo(this, dt);
    if (this.pecas.some(p => p.expira && p.expira < this.t)) this.pecas = this.pecas.filter(p => !(p.expira && p.expira < this.t));
  }

  // Garra paralela elétrica: TDO0 fecha; TDI0 = fechada sem peça; TDI1 = peça entre os dedos
  _garra(dt) {
    const r = this.robo, tcp = r.poseTcp();
    const comando = r.io.tdo[0] && r.io.tensaoFerramenta > 0 && r.modoFerramenta === 253;
    let seg = this.pecaNaGarra || this.presa;
    // a morsa fechou sobre a peça que o robô segura -> passa a ser "peça presa"
    if (this.pecaNaGarra && this.pecaNaGarra.preso) { this.presa = this.pecaNaGarra; this.pecaNaGarra = null; this.presaTcp = tcp.slice(0, 3); }
    // a morsa abriu e a garra continua fechada -> a peça vai para a garra
    if (this.presa && !this.presa.preso) { this._prender(this.presa, tcp); this.presa = null; }
    seg = this.pecaNaGarra || this.presa;
    let cand = null;
    if (comando && !seg) cand = this.pecas.find(p => Math.hypot(p.pose[0] - tcp[0], p.pose[1] - tcp[1]) < 0.02 && Math.abs(p.pose[2] - tcp[2]) < 0.025);
    const limite = seg ? this._limite(seg) : cand ? this._limite(cand) : 0;
    if (comando) this.abertura = Math.max(limite, this.abertura - dt * 4);
    else this.abertura = Math.min(1, this.abertura + dt * 4);
    if (cand && this.abertura <= limite + 1e-6) {
      if (cand.preso) { this.presa = cand; this.presaTcp = tcp.slice(0, 3); } else this._prender(cand, tcp);
    }
    if (!comando && this.abertura > limite + 0.08) {
      if (this.pecaNaGarra) { const p = this.pecaNaGarra; this.pecaNaGarra = null; this._pousar(p); }
      this.presa = null;
    }
    if (this.pecaNaGarra) this.pecaNaGarra.pose = K.poseTrans(tcp, this.offsetGarra);
    if (this.presa && Math.hypot(this.presaTcp[0] - tcp[0], this.presaTcp[1] - tcp[1], this.presaTcp[2] - tcp[2]) > 0.006) {
      this.presa = null;
      r.paradaProtetiva('A garra puxou uma peça que está presa (abra a morsa antes de retirar a peça).');
    }
    seg = this.pecaNaGarra || this.presa;
    r.io.tdi[1] = !!seg && this.abertura <= limite + 0.05;
    r.io.tdi[0] = !seg && this.abertura < 0.05;
  }
  _prender(p, tcp) {
    this.pecaNaGarra = p; p.onde = 'garra';
    this.offsetGarra = K.matParaPose(K.mul(K.inv(K.poseParaMat(tcp)), K.poseParaMat(p.pose)));
    if (this.def.aoPegar) this.def.aoPegar(this, p);
  }

  // Peça solta pela garra: cai no apoio mais alto que estiver embaixo dela
  _pousar(p) {
    const x = p.pose[0], y = p.pose[1], h = p.d[2], base = p.pose[2] - h / 2;
    const T = K.poseParaMat(p.pose);
    let yaw = Math.atan2(T[4], T[0]);
    let m = null;
    const tenta = (top, onde, extra) => { if (top <= base + 0.02 && (!m || top > m.top)) m = Object.assign({ top, onde }, extra); };
    for (const a of this.apoios) if (x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1) tenta(a.z, a.onde || a.nome, { apoio: a });
    for (const e of this.esteiras) { const [s, l] = this._sl(e, x, y); if (s >= 0 && s <= e.comp && Math.abs(l) <= e.larg / 2) tenta(e.z, 'est:' + e.id, { est: e }); }
    // peça solta em cima de outra: herda o lugar da de baixo (e o apoio onde ela está, para a contagem do processo)
    for (const o of this.pecas) if (o !== p && o.onde !== 'garra' && Math.abs(o.pose[0] - x) < o.d[0] * 0.6 && Math.abs(o.pose[1] - y) < o.d[1] * 0.6) tenta(o.pose[2] + o.d[2] / 2, o.onde, { sobre: o, apoioBase: this.apoios.find(a => (a.onde || a.nome) === o.onde && x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1) });
    if (!m) {
      if (x > MESA.x0 && x < MESA.x1 && y > MESA.y0 && y < MESA.y1) m = { top: 0, onde: 'mesa' };
      else m = { top: -0.86, onde: 'chao' };
    }
    const queda = base - m.top;
    const tol = m.apoio && m.apoio.tolQueda != null ? m.apoio.tolQueda : m.est && m.est.tolQueda != null ? m.est.tolQueda : 0.03;
    let px = x, py = y;
    if (m.apoio && m.apoio.encaixe && Math.hypot(x - m.apoio.encaixe.x, y - m.apoio.encaixe.y) <= m.apoio.encaixe.tol) { px = m.apoio.encaixe.x; py = m.apoio.encaixe.y; yaw = 0; }
    p.pose = [px, py, m.top + h / 2, 0, 0, yaw];
    p.onde = m.onde;
    if (m.onde === 'chao') { this.cont.quedas++; p.expira = this.t + 6; this.evento('Uma peça caiu no chão (foi solta fora da mesa).', 'erro'); }
    else if (queda > tol) { this.cont.quedas++; this.evento(`Peça solta de ${Math.round(queda * 1000)} mm de altura (aproxime mais antes de abrir a garra).`, 'aviso'); }
    else if (m.onde === 'mesa') { this.cont.quedas++; this.evento('Peça deixada sobre a mesa, fora do lugar previsto.', 'aviso'); }
    const ap = m.apoio || m.apoioBase;
    if (ap && ap.aoPousar) ap.aoPousar(p, m);
    if (this.def.aoPousar) this.def.aoPousar(this, p, m);
  }

  // Esteiras: { id, o:[x,y] início, dir:[ux,uy], comp, larg, z, vel, ligada(), batente?, folga?, aoSair(p) }
  _esteiras(dt) {
    for (const e of this.esteiras) {
      const v = (this.ligacao === 'clp' ? !!this.cel.cmd['est:' + e.id] : e.ligada()) ? e.vel : 0;
      this.din[e.id] = { v };
      if (!v) continue;
      const fila = this.pecas.filter(p => p.onde === 'est:' + e.id).map(p => ({ p, s: this._sl(e, p.pose[0], p.pose[1])[0] })).sort((a, b) => b.s - a.s);
      let frente = Infinity;
      for (const it of fila) {
        let s = it.s + v * dt;
        if (e.batente != null && it.s <= e.batente + 1e-6) s = Math.min(s, e.batente);
        s = Math.max(it.s, Math.min(s, frente - it.p.d[0] - (e.folga != null ? e.folga : 0.03)));
        it.p.pose[0] += (s - it.s) * e.dir[0]; it.p.pose[1] += (s - it.s) * e.dir[1];
        frente = s;
        if (s >= e.comp) { this.remover(it.p); if (e.aoSair) e.aoSair(it.p); }
      }
    }
  }

  // ---------------------------------------------------------------- dados para a interface
  estado() {
    return {
      processo: this.id, ferramenta: this.ferramenta, serieCena: this.serieCena,
      pecas: this.pecas.map(p => ({ id: p.id, pose: p.pose, cor: p.cor, d: p.d, marca: p.marca || 0, tp: p.tipo })),
      abertura: this.abertura, produzidas: this.cont.produzidas, din: this.din,
      missao: this.def.missao(this),
      sensoresConectados: this.sensoresConectados, alimentacaoAuto: this.alimentacaoAuto, ligacao: this.ligacao,
    };
  }
  dadosCena() {
    const rt = this.def.roteiro || {};
    return { serie: this.serieCena, processo: this.id, nome: this.def.nome, ferramenta: this.ferramenta, ambiente: this.def.ambiente || 'fabrica', lista: this.cena, pontos: (rt.pontos || []).map(p => ({ nome: p[0], p: [p[1] / 1000, p[2] / 1000, p[3] / 1000] })) };
  }
  roteiro(id) {
    const def = PROCESSOS[id || this.id]; if (!def) return null;
    return Object.assign({ id: def.id, nome: def.nome, resumo: def.resumo, ferramenta: def.ferramenta || 'garra', tcp: def.tcp || [0, 0, 0.145, 0, 0, 0], sinaisComuns: SINAIS_COMUNS }, def.roteiro);
  }
  // Programa-solução do processo atual (usado pelo "Ajuste rápido" e pelo botão "Solução")
  solucao() {
    const arv = this.def.solucao(this, ajudantes(this.robo));
    arv.nome = 'sol_' + this.id;
    if (this.ligacao === 'clp') { this._paraCLP(arv); arv.nome = 'sol_' + this.id + '_clp'; }
    return arv;
  }
  // Converte a solução para o modo "CLP comanda a célula": DO da célula -> bit de saída para o CLP
  // (output_bit_reg[8+n]); DO de esteira sai do programa (quem liga a esteira é o CLP).
  _paraCLP(no) {
    for (const f of [no.filhos, no.senao]) if (f) for (let i = 0; i < f.length; i++) {
      const x = f[i];
      if (x.tipo === 'definir') {
        const m = /^do([3-7])$/.exec(x.saida || '');
        if (m && !this._fica(x.saida)) {
          if (this._ehEsteira(x.saida)) { f[i] = { tipo: 'comentario', texto: 'Esteira: no modo CLP quem liga a esteira é o CLP (Modbus da célula)' }; continue; }
          x.saida = 'bout' + (8 + +m[1]);
        }
      }
      this._paraCLP(x);
    }
  }
}

module.exports = { Celula, PROCESSOS };
