/*
 * ============================================================================
 *  CLIENTE MODBUS DO UR5e  (Instalação > Fieldbus > MODBUS)
 * ============================================================================
 *  Reproduz o comportamento descrito no manual do UR5e, seção 12.2:
 *   - Unidades (servidores remotos) identificadas pelo IP; o robô usa a porta 502.
 *   - Tipos de sinal e códigos de função:
 *       Entrada digital   -> 0x02 (Read Discrete Inputs)
 *       Saída digital     -> 0x01 (Read Coils) até ser definida; depois 0x05 (Write Single Coil)
 *       Entrada registr.  -> 0x04 (Read Input Registers)
 *       Saída registr.    -> 0x03 (Read Holding Registers) até ser definida; depois 0x06 (Write Single Register)
 *   - Frequência de atualização por sinal (0 = só sob demanda)
 *   - Endereço do escravo (padrão 255), "Modo sequencial" (espera resposta antes da próxima)
 *   - Estatísticas: reconexões, status, tempo de resposta, erros de pacote, timeouts,
 *     requisições falhas, frequência real. Contadores voltam a 0 depois de 65535.
 *   - Exceções exibidas como E1..E6
 * ============================================================================
 */
'use strict';
const net = require('net');

const FREQS = [0, 2, 5, 10, 20, 50, 100, 125];
const wrap = (v) => (v + 1) & 0xffff;

class UnidadeModbus {
  constructor(cli, cfg) {
    this.cli = cli;
    this.id = cfg.id || ('u' + Math.random().toString(36).slice(2, 7));
    this.ip = cfg.ip || '127.0.0.1';
    this.porta = cfg.porta || 502;
    this.sequencial = !!cfg.sequencial;
    this.sinais = [];
    this.sock = null;
    this.conectado = false;
    this.reconexoes = 0;
    this.tid = 1;
    this.pendentes = new Map();
    this.buf = Buffer.alloc(0);
    this.ativa = true;
    (cfg.sinais || []).forEach(s => this.adicionarSinal(s));
  }

  adicionarSinal(c = {}) {
    const s = {
      id: c.id || ('s' + Math.random().toString(36).slice(2, 7)),
      tipo: c.tipo || 'di',            // di | do | ri | ro
      endereco: c.endereco ?? 0,
      nome: c.nome || 'MODBUS_' + (this.cli.contador++),
      freq: c.freq ?? 10,
      escravo: c.escravo ?? 255,
      valor: c.tipo === 'ri' || c.tipo === 'ro' ? 0 : false,
      definido: false,                 // saída já foi definida pelo programa/usuário?
      erro: null,                      // 'E1'..'E6' ou null
      ok: false,
      proxima: 0,
      stats: { respostaMs: 0, errosPacote: 0, timeouts: 0, falhas: 0, freqReal: 0, _ultResp: 0 },
    };
    this.sinais.push(s);
    return s;
  }

  conectar() {
    if (!this.ativa) return;
    if (this.sock) { this.sock.destroy(); this.sock = null; }
    const sock = net.connect({ host: this.ip, port: this.porta });
    this.sock = sock;
    sock.setNoDelay(true);
    sock.setTimeout(0);
    sock.on('connect', () => {
      this.conectado = true;
      this.cli.robo.registrar('info', `MODBUS: conectado à unidade ${this.ip}:${this.porta}`, 'Modbus cliente');
    });
    sock.on('data', (d) => this._dados(d));
    const caiu = () => {
      if (this.sock !== sock) return;
      const estava = this.conectado;
      this.conectado = false; this.sock = null;
      for (const [, p] of this.pendentes) { p.sinal.stats.falhas = wrap(p.sinal.stats.falhas); p.sinal.ok = false; }
      this.pendentes.clear();
      if (estava) this.cli.robo.registrar('aviso', `MODBUS: conexão com ${this.ip} perdida.`, 'Modbus cliente');
      for (const s of this.sinais) s.ok = false;
      if (this.ativa) setTimeout(() => { this.reconexoes = wrap(this.reconexoes); this.conectar(); }, 1000);
    };
    sock.on('error', caiu);
    sock.on('close', caiu);
  }

  parar() { this.ativa = false; if (this.sock) this.sock.destroy(); }

  _enviar(sinal, fc, dados) {
    if (!this.conectado || !this.sock) { sinal.stats.falhas = wrap(sinal.stats.falhas); return; }
    const tid = this.tid = (this.tid + 1) & 0xffff;
    const q = Buffer.alloc(8 + dados.length);
    q.writeUInt16BE(tid, 0); q.writeUInt16BE(0, 2); q.writeUInt16BE(2 + dados.length, 4);
    q[6] = sinal.escravo & 0xff; q[7] = fc; dados.copy(q, 8);
    this.pendentes.set(tid, { sinal, fc, t: Date.now() });
    this.sock.write(q);
  }

  _dados(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 7) {
      const len = this.buf.readUInt16BE(4);
      if (len < 2 || len > 260) { this.buf = Buffer.alloc(0); return; }
      if (this.buf.length < 6 + len) break;
      const q = this.buf.subarray(0, 6 + len);
      this.buf = this.buf.subarray(6 + len);
      const tid = q.readUInt16BE(0);
      const p = this.pendentes.get(tid);
      if (!p) continue;
      this.pendentes.delete(tid);
      const s = p.sinal, fc = q[7];
      const agora = Date.now();
      s.stats.respostaMs = agora - p.t;
      if (s.stats._ultResp) {
        const f = 1000 / Math.max(1, agora - s.stats._ultResp);
        s.stats.freqReal = s.stats.freqReal ? s.stats.freqReal * 0.8 + f * 0.2 : f;
      }
      s.stats._ultResp = agora;
      if (fc & 0x80) { s.erro = 'E' + q[8]; s.ok = false; continue; }
      s.erro = null; s.ok = true;
      try {
        if (fc === 0x01 || fc === 0x02) s.valor = !!(q[9] & 1);
        else if (fc === 0x03 || fc === 0x04) s.valor = q.readUInt16BE(9);
      } catch (e) { s.stats.errosPacote = wrap(s.stats.errosPacote); }
    }
  }

  ciclo() {
    const agora = Date.now();
    // timeouts
    for (const [tid, p] of this.pendentes) {
      if (agora - p.t > 1000) { this.pendentes.delete(tid); p.sinal.stats.timeouts = wrap(p.sinal.stats.timeouts); p.sinal.ok = false; }
    }
    if (!this.conectado) return;
    for (const s of this.sinais) {
      if (!s.freq || agora < s.proxima) continue;
      if (this.sequencial && this.pendentes.size) return;
      if ([...this.pendentes.values()].some(p => p.sinal === s)) continue;
      s.proxima = agora + 1000 / s.freq;
      this._requisitar(s);
    }
  }

  _requisitar(s) {
    const b = Buffer.alloc(4);
    b.writeUInt16BE(s.endereco & 0xffff, 0);
    switch (s.tipo) {
      case 'di': b.writeUInt16BE(1, 2); this._enviar(s, 0x02, b); break;
      case 'ri': b.writeUInt16BE(1, 2); this._enviar(s, 0x04, b); break;
      case 'do':
        if (s.definido) { b.writeUInt16BE(s.valor ? 0xff00 : 0, 2); this._enviar(s, 0x05, b); }
        else { b.writeUInt16BE(1, 2); this._enviar(s, 0x01, b); }
        break;
      case 'ro':
        if (s.definido) { b.writeUInt16BE(s.valor & 0xffff, 2); this._enviar(s, 0x06, b); }
        else { b.writeUInt16BE(1, 2); this._enviar(s, 0x03, b); }
        break;
    }
  }

  resumo() {
    return {
      id: this.id, ip: this.ip, porta: this.porta, sequencial: this.sequencial, conectado: this.conectado, reconexoes: this.reconexoes,
      sinais: this.sinais.map(s => ({ id: s.id, tipo: s.tipo, endereco: s.endereco, nome: s.nome, freq: s.freq, escravo: s.escravo, valor: s.valor, definido: s.definido, erro: s.erro, ok: s.ok, stats: { respostaMs: s.stats.respostaMs, errosPacote: s.stats.errosPacote, timeouts: s.stats.timeouts, falhas: s.stats.falhas, freqReal: Math.round(s.stats.freqReal * 10) / 10 } })),
    };
  }
}

class ClienteModbusUR {
  constructor(robo) {
    this.robo = robo;
    this.unidades = [];
    this.contador = 0;
    robo.programa.modbus = this;
    this._t = setInterval(() => this.unidades.forEach(u => u.ciclo()), 5);
  }
  adicionarUnidade(cfg) { const u = new UnidadeModbus(this, cfg); this.unidades.push(u); u.conectar(); return u; }
  removerUnidade(id) { const i = this.unidades.findIndex(u => u.id === id); if (i >= 0) { this.unidades[i].parar(); this.unidades.splice(i, 1); } }
  atualizarTudo() { // botão "Atualizar" (Refresh): desconecta e reconecta tudo, zera estatísticas
    for (const u of this.unidades) {
      u.reconexoes = 0;
      for (const s of u.sinais) s.stats = { respostaMs: 0, errosPacote: 0, timeouts: 0, falhas: 0, freqReal: 0, _ultResp: 0 };
      u.conectar();
    }
  }
  _sinal(nome) { for (const u of this.unidades) for (const s of u.sinais) if (s.nome === nome) return { u, s }; return null; }
  temSinal(nome) { return !!this._sinal(nome); }
  valor(nome) { const x = this._sinal(nome); if (!x) throw new Error(`Sinal MODBUS "${nome}" não existe`); return x.s.valor; }
  definir(nome, v) {
    const x = this._sinal(nome);
    if (!x) throw new Error(`Sinal MODBUS "${nome}" não existe`);
    const { u, s } = x;
    if (s.tipo === 'do') s.valor = !!v;
    else if (s.tipo === 'ro') s.valor = Math.max(0, Math.min(65535, Math.round(Number(v))));
    else throw new Error(`Sinal "${nome}" é de entrada e não pode ser definido`);
    s.definido = true;
    if (!s.freq || true) u._requisitar(s); // escreve imediatamente
  }
  configurar(lista) { // [{ip, porta, sequencial, sinais:[...]}]
    for (const u of this.unidades) u.parar();
    this.unidades = [];
    for (const c of lista || []) this.adicionarUnidade(c);
  }
  exportar() { return this.unidades.map(u => ({ id: u.id, ip: u.ip, porta: u.porta, sequencial: u.sequencial, sinais: u.sinais.map(s => ({ id: s.id, tipo: s.tipo, endereco: s.endereco, nome: s.nome, freq: s.freq, escravo: s.escravo })) })); }
  resumo() { return this.unidades.map(u => u.resumo()); }
}

module.exports = { ClienteModbusUR, FREQS };
