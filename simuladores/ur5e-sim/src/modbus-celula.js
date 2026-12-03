/*
 * ============================================================================
 *  SERVIDOR MODBUS TCP DA CÉLULA  (separado do robô; porta 503 por padrão)
 * ============================================================================
 *  Representa o I/O da linha (esteiras, máquina, Sistema de Visão, sensores)
 *  num equipamento próprio da rede, como uma ilha de I/O remoto. O CLP fala
 *  com ele E com o robô, cada um no seu endereço.
 *
 *  Só responde quando a célula está no modo "CLP comanda a célula".
 *  Mapa (base 0, por processo, personalizável na página /celula.html):
 *    Coils            FC 01 lê · FC 05/15 escreve   -> comandos (liga esteira, abrir porta...)
 *    Entradas discr.  FC 02 lê                      -> sensores e estados
 *    Reg. de entrada  FC 04 lê (FC 03 lê o mesmo)   -> números (classe, contadores)
 *  Endereço que não está no mapa: leitura devolve 0; escrita dá exceção 02.
 *  Unit ID: qualquer um é aceito.
 * ============================================================================
 */
'use strict';
const net = require('net');

class ModbusCelula {
  constructor(celula, opcoes = {}) {
    this.celula = celula;
    this.porta = opcoes.porta || 503;
    this.host = opcoes.host || '0.0.0.0';
    this.clientes = new Map();
    this.monitor = [];
    this.totalReq = 0;
    this.portaReal = null;
    this.erro = null;
  }

  iniciar(cb) {
    const tentar = (porta, fallback) => {
      const srv = net.createServer((s) => this._conexao(s));
      srv.on('error', (e) => {
        if ((e.code === 'EACCES' || e.code === 'EADDRINUSE') && fallback) { console.log(`[Célula] Porta ${porta} indisponível (${e.code}). Usando ${fallback}.`); tentar(fallback, null); }
        else { console.log('[Célula] Erro no servidor Modbus da célula:', e.message); this.erro = e.message; if (cb) cb(e); }
      });
      srv.listen(porta, this.host, () => {
        this.portaReal = porta; this.srv = srv;
        console.log(`[Célula] Servidor Modbus TCP da célula em ${this.host}:${porta}`);
        if (cb) cb(null, porta);
      });
    };
    tentar(this.porta, this.porta === 503 ? 5030 : null);
  }

  _conexao(sock) {
    const id = `${sock.remoteAddress.replace('::ffff:', '')}:${sock.remotePort}`;
    const info = { id, desde: Date.now(), req: 0 };
    this.clientes.set(id, info);
    let buf = Buffer.alloc(0);
    sock.setNoDelay(true);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 7) {
        const len = buf.readUInt16BE(4);
        if (len < 2 || len > 260) { sock.destroy(); return; }
        if (buf.length < 6 + len) break;
        const quadro = buf.subarray(0, 6 + len); buf = buf.subarray(6 + len);
        info.req++; this.totalReq++;
        const r = this._tratar(quadro, info);
        if (r) sock.write(r);
      }
    });
    const fim = () => this.clientes.delete(id);
    sock.on('close', fim); sock.on('error', fim);
  }

  _itens(tipo) { return (this.celula.mapa || []).filter(x => x.tipo === tipo); }
  _achar(tipo, a) { return this._itens(tipo).find(x => x.end === a); }

  _tratar(q, info) {
    const tid = q.readUInt16BE(0), uid = q[6], pdu = q.subarray(7), fc = pdu[0];
    let resp = null, desc = '';
    const exc = (c) => { resp = Buffer.from([fc | 0x80, c]); };
    const c = this.celula;
    try {
      if (c.ligacao !== 'clp') { desc = 'célula em "fiação no robô": Modbus da célula desligado'; exc(4); }
      else if (fc === 0x01 || fc === 0x02) {
        const a = pdu.readUInt16BE(1), n = pdu.readUInt16BE(3);
        if (n < 1 || n > 2000) exc(3);
        else {
          const tipo = fc === 0x01 ? 'coil' : 'di', nb = Math.ceil(n / 8), b = Buffer.alloc(nb);
          for (let i = 0; i < n; i++) { const x = this._achar(tipo, a + i); if (x && c.lerCelula(x)) b[i >> 3] |= 1 << (i & 7); }
          resp = Buffer.concat([Buffer.from([fc, nb]), b]);
          desc = `${fc === 1 ? 'Lê coils' : 'Lê entradas'} ${a}..${a + n - 1}`;
        }
      } else if (fc === 0x03 || fc === 0x04) {
        const a = pdu.readUInt16BE(1), n = pdu.readUInt16BE(3);
        if (n < 1 || n > 125) exc(3);
        else {
          const b = Buffer.alloc(n * 2);
          for (let i = 0; i < n; i++) { const x = this._achar('ir', a + i); b.writeUInt16BE(x ? c.lerCelula(x) & 0xffff : 0, i * 2); }
          resp = Buffer.concat([Buffer.from([fc, n * 2]), b]);
          desc = `Lê registradores ${a}..${a + n - 1}`;
        }
      } else if (fc === 0x05) {
        const a = pdu.readUInt16BE(1), v = pdu.readUInt16BE(3), x = this._achar('coil', a);
        if (v !== 0 && v !== 0xff00) exc(3);
        else if (!x) { exc(2); desc = `Escreve coil ${a}: endereço fora do mapa`; }
        else { c.escreverCelula(x, v === 0xff00); resp = Buffer.from(pdu.subarray(0, 5)); desc = `Escreve ${x.nome} (coil ${a}) = ${v ? 1 : 0}`; }
      } else if (fc === 0x0f) {
        const a = pdu.readUInt16BE(1), n = pdu.readUInt16BE(3);
        const xs = Array.from({ length: n }, (_, i) => this._achar('coil', a + i));
        if (n < 1 || n > 1968) exc(3);
        else if (xs.some(x => !x)) { exc(2); desc = `Escreve coils ${a}..${a + n - 1}: há endereço fora do mapa`; }
        else { xs.forEach((x, i) => c.escreverCelula(x, !!(pdu[6 + (i >> 3)] & (1 << (i & 7))))); resp = Buffer.from(pdu.subarray(0, 5)); desc = `Escreve coils ${a}..${a + n - 1}`; }
      } else if (fc === 0x06 || fc === 0x10) { exc(2); desc = 'Registradores da célula são só de leitura'; }
      else { exc(1); desc = `Função 0x${fc.toString(16)} não suportada`; }
    } catch (e) { exc(3); }
    if (!desc && resp && resp[0] & 0x80) desc = 'Exceção ' + resp[1];
    this.monitor.push({ t: Date.now(), cli: info.id, fc, desc: desc + (resp && resp[0] & 0x80 ? ` → exceção ${resp[1]}` : '') });
    if (this.monitor.length > 40) this.monitor.shift();
    const out = Buffer.alloc(7 + resp.length);
    out.writeUInt16BE(tid, 0); out.writeUInt16BE(0, 2); out.writeUInt16BE(resp.length + 1, 4); out[6] = uid;
    resp.copy(out, 7);
    return out;
  }

  estado() {
    return { porta: this.portaReal, host: this.host, erro: this.erro, clientes: [...this.clientes.values()], totalReq: this.totalReq, monitor: this.monitor.slice(-20) };
  }
}

module.exports = { ModbusCelula };
