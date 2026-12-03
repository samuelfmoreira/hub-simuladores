/*
 * ============================================================================
 *  CLP VIRTUAL — modo "CLP comanda a célula" (só para o Ajuste rápido / demo)
 * ============================================================================
 *  Fala Modbus TCP com DOIS equipamentos, como um CLP de verdade:
 *    - o ROBÔ  (servidor Modbus do UR, porta 502/5020)
 *    - a CÉLULA (servidor Modbus da célula, porta 503/5030)
 *  A cada 50 ms: lê a célula e o robô, roda a lógica e escreve nos dois.
 *
 *  Lógica (a mesma que o aluno faz no CLP dele, em ST/Ladder):
 *    - esteiras ligadas enquanto a "marcha" da linha está ligada
 *    - Iniciar (input_bit_reg[0]) em pulso quando o robô está pronto e parado
 *    - Libera_Ciclo (input_bit_reg[1]) enquanto o robô está pronto e a marcha ligada
 *    - cada sensor da célula -> bit de entrada do robô (input_bit_reg[8+n])
 *    - cada pedido do robô (output_bit_reg[8+n]) -> comando da célula
 *    - números da célula (ex.: classe do Sistema de Visão) -> registrador do robô (128...)
 * ============================================================================
 */
'use strict';
const { MestreModbus } = require('./modbus-mestre.js');

// Lógica pura (sem rede): usada pelo CLP virtual e pelo teste sem tela
function logicaCLPCelula(st, e) {
  const pronto = e.modoRobo === 7 && (e.modoSeg === 1 || e.modoSeg === 2);
  if (e.marcha && pronto && !e.executando && e.agora - (st.pulso || 0) > 3000) st.pulso = e.agora;
  const bin = Array(16).fill(false), cmds = {}, regs = {};
  bin[0] = !!st.pulso && e.agora - st.pulso < 300;
  bin[1] = pronto && !!e.marcha;
  for (const x of e.mapa) {
    if (x.tipo === 'coil' && x.chave.startsWith('est:')) cmds[x.chave] = !!e.marcha;
    else if (x.tipo === 'coil' && x.robo) cmds[x.chave] = !!e.bout[x.robo.n];
    else if (x.tipo === 'di' && x.robo) bin[x.robo.n] = !!e.sen[x.chave];
    else if (x.tipo === 'ir' && x.robo) regs[x.robo.n] = (e.num[x.chave] | 0) & 0xffff;
  }
  return { bin, cmds, regs, pronto };
}

class ClpCelulaModbus {
  constructor(celula, enderecos) {
    this.celula = celula;
    this.end = enderecos;          // { robo: {host, porta}, celula: {host, porta} }
    this.ativo = false; this.marcha = false;
    this.st = {}; this.ultCmd = {}; this.tCmd = 0;
    this.passo = 'parado'; this.ocupado = false;
  }
  iniciar() {
    if (this.ativo) return;
    this.ativo = true; this.st = {}; this.ultCmd = {};
    this.mr = new MestreModbus(this.end.robo.host, this.end.robo.porta());
    this.mc = new MestreModbus(this.end.celula.host, this.end.celula.porta());
    this.mr.conectar(); this.mc.conectar();
    this.t = setInterval(() => this._ciclo(), 50);
  }
  parar() {
    if (!this.ativo) return;
    this.ativo = false; clearInterval(this.t);
    const mr = this.mr, mc = this.mc;
    // desliga as saídas antes de soltar a rede (esteiras paradas, sem Libera_Ciclo)
    Promise.allSettled([mr.escreverCoils(300, Array(16).fill(false)), ...this._mapa().filter(x => x.tipo === 'coil').map(x => mc.escreverCoil(x.end, false))])
      .finally(() => { mr.fechar(); mc.fechar(); });
    this.passo = 'parado';
  }
  _mapa() { return this.celula.mapa || []; }

  async _ciclo() {
    if (this.ocupado || !this.ativo) return;
    this.ocupado = true;
    try {
      const mr = this.mr, mc = this.mc, mapa = this._mapa();
      if (!mr.conectado || !mc.conectado) { this.passo = `Conectando… robô ${mr.conectado ? 'ok' : '—'} · célula ${mc.conectado ? 'ok' : '—'}`; return; }
      // ---- leituras
      const sen = {}, num = {};
      const faixa = (tipo) => { const xs = mapa.filter(x => x.tipo === tipo); if (!xs.length) return null; const a = Math.min(...xs.map(x => x.end)), b = Math.max(...xs.map(x => x.end)); return { xs, a, n: b - a + 1 }; };
      const fd = faixa('di'), fi = faixa('ir');
      if (fd && fd.n <= 2000) { const v = await mc.lerEntradas(fd.a, fd.n); for (const x of fd.xs) sen[x.chave] = v[x.end - fd.a]; }
      if (fi && fi.n <= 125) { const v = await mc.lerInput(fi.a, fi.n); for (const x of fi.xs) num[x.chave] = v[x.end - fi.a]; }
      const est = await mr.lerHolding(258, 9);           // 258 modo do robô ... 266 modo de segurança
      const bout = await mr.lerCoils(500, 16);           // output_bit_reg[0..15]
      // ---- lógica
      const r = logicaCLPCelula(this.st, { agora: Date.now(), marcha: this.marcha, modoRobo: est[0], modoSeg: est[8], executando: bout[1], bout, sen, num, mapa });
      // ---- escritas: primeiro os números, depois os bits (a classe chega antes do "Inspecao_Concluida")
      for (const [n, v] of Object.entries(r.regs)) await mr.escreverRegs(+n, [v]);
      await mr.escreverCoils(300, r.bin);
      const renovar = Date.now() - this.tCmd > 1000; if (renovar) this.tCmd = Date.now();
      for (const x of mapa) if (x.tipo === 'coil' && x.chave in r.cmds && (renovar || this.ultCmd[x.chave] !== r.cmds[x.chave])) { await mc.escreverCoil(x.end, r.cmds[x.chave]); this.ultCmd[x.chave] = r.cmds[x.chave]; }
      this.passo = !this.marcha ? 'Marcha DESLIGADA (Stop/Pausa no pendant) — ligue a marcha para dar partida' : bout[1] ? 'Robô em ciclo · CLP comandando a célula por Modbus' : r.pronto ? 'Robô pronto — enviando Iniciar' : 'Aguardando robô pronto (Normal)';
    } catch (e) { this.passo = 'Erro de comunicação: ' + e.message; }
    finally { this.ocupado = false; }
  }
}

module.exports = { logicaCLPCelula, ClpCelulaModbus };
