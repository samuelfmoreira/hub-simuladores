// ============================================================================
//  modbus.js — Modbus TCP "na unha" (só o módulo net do Node, sem dependências)
// ----------------------------------------------------------------------------
//  Quadro Modbus TCP:
//
//   | Transação (2) | Protocolo (2) = 0 | Tamanho (2) | Unidade (1) | PDU ... |
//   |<------------------ cabeçalho MBAP (7 bytes) ---------------->|
//
//  PDU = código da função (1 byte) + dados.
//  Funções usadas: 03 (ler holding), 04 (ler input), 06 (escrever 1 registro),
//  16 (escrever vários registros).
// ============================================================================

const net = require('net');

const EXCECOES = {
  1: 'Função ilegal', 2: 'Endereço ilegal', 3: 'Valor ilegal', 4: 'Falha no dispositivo',
};

// Junta os pedaços que chegam pelo TCP e devolve um quadro completo por vez.
function criarMontador(aoReceberQuadro) {
  let buf = Buffer.alloc(0);
  return (pedaco) => {
    buf = Buffer.concat([buf, pedaco]);
    while (buf.length >= 7) {
      const tamanho = buf.readUInt16BE(4);          // bytes depois do campo "tamanho"
      if (tamanho < 2 || tamanho > 256) { buf = Buffer.alloc(0); return; }
      if (buf.length < 6 + tamanho) return;         // ainda não chegou tudo
      aoReceberQuadro(buf.subarray(0, 6 + tamanho));
      buf = buf.subarray(6 + tamanho);
    }
  };
}

// ============================================================================
//  CLIENTE (mestre) — é o papel do simulador: ele conecta no CLP.
//  Padrão usado: fila serializada (uma transação por vez) + tempo limite.
// ============================================================================
class ClienteModbus {
  constructor() {
    this.socket = null;
    this.conectado = false;
    this.tid = 0;
    this.pendente = null;        // transação em andamento
    this.fila = [];              // transações aguardando a vez
    this.timeoutMs = 1500;
  }

  conectar(host, porta, unidade = 1) {
    this.desconectar();
    this.unidade = unidade;
    return new Promise((resolve, reject) => {
      const s = net.createConnection({ host, port: porta });
      let resolvido = false;
      const limite = setTimeout(() => { if (!resolvido) { s.destroy(); reject(new Error('Tempo esgotado ao conectar')); } }, 3000);
      s.setNoDelay(true);
      s.once('connect', () => {
        resolvido = true; clearTimeout(limite);
        this.socket = s; this.conectado = true;
        resolve();
      });
      s.on('data', criarMontador((q) => this._resposta(q)));
      s.on('error', (e) => { if (!resolvido) { resolvido = true; clearTimeout(limite); reject(e); } });
      s.on('close', () => {
        if (this.socket === s) { this.conectado = false; this.socket = null; }
        this._falharTudo(new Error('Conexão encerrada'));
      });
    });
  }

  desconectar() {
    if (this.socket) { this.socket.destroy(); this.socket = null; }
    this.conectado = false;
    this._falharTudo(new Error('Desconectado'));
  }

  _falharTudo(erro) {
    if (this.pendente) { clearTimeout(this.pendente.timer); this.pendente.reject(erro); this.pendente = null; }
    for (const t of this.fila) t.reject(erro);
    this.fila = [];
  }

  // Coloca uma transação na fila. prioridade = true fura a fila (escritas).
  _transacao(pdu, prioridade = false) {
    return new Promise((resolve, reject) => {
      if (!this.conectado) return reject(new Error('Sem conexão'));
      const t = { pdu, resolve, reject };
      if (prioridade) this.fila.unshift(t); else this.fila.push(t);
      this._proxima();
    });
  }

  _proxima() {
    if (this.pendente || !this.fila.length || !this.socket) return;
    const t = this.fila.shift();
    this.tid = (this.tid + 1) & 0xffff;
    t.tid = this.tid;
    const mbap = Buffer.alloc(7);
    mbap.writeUInt16BE(t.tid, 0);
    mbap.writeUInt16BE(0, 2);
    mbap.writeUInt16BE(t.pdu.length + 1, 4);
    mbap.writeUInt8(this.unidade, 6);
    t.timer = setTimeout(() => {
      if (this.pendente === t) { this.pendente = null; t.reject(new Error('Tempo esgotado (sem resposta do CLP)')); this._proxima(); }
    }, this.timeoutMs);
    this.pendente = t;
    this.socket.write(Buffer.concat([mbap, t.pdu]));
  }

  _resposta(q) {
    const t = this.pendente;
    if (!t || q.readUInt16BE(0) !== t.tid) return;      // resposta de outra transação: ignora
    clearTimeout(t.timer);
    this.pendente = null;
    const fc = q.readUInt8(7);
    if (fc & 0x80) {
      const cod = q.readUInt8(8);
      t.reject(new Error(`Exceção Modbus ${cod}: ${EXCECOES[cod] || 'desconhecida'}`));
    } else {
      t.resolve(q.subarray(7));
    }
    this._proxima();
  }

  /** FC 03 (holding) ou FC 04 (input): devolve vetor de números 0..65535 */
  async lerRegistros(fc, endereco, quantidade) {
    const pdu = Buffer.alloc(5);
    pdu.writeUInt8(fc, 0); pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(quantidade, 3);
    const r = await this._transacao(pdu);
    const n = r.readUInt8(1) / 2;
    const v = [];
    for (let i = 0; i < n; i++) v.push(r.readUInt16BE(2 + 2 * i));
    return v;
  }

  /** FC 16: escreve vários holding registers */
  async escreverRegistros(endereco, valores) {
    const pdu = Buffer.alloc(6 + 2 * valores.length);
    pdu.writeUInt8(16, 0); pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(valores.length, 3);
    pdu.writeUInt8(2 * valores.length, 5);
    valores.forEach((v, i) => pdu.writeUInt16BE(v & 0xffff, 6 + 2 * i));
    await this._transacao(pdu, true);
  }
}

// ============================================================================
//  SERVIDOR (escravo) — usado só pelo CLP virtual de demonstração.
//  Tem duas áreas de 16 bits: holding (FC 03/06/16) e input (FC 04).
// ============================================================================
class ServidorModbus {
  constructor(tamanho = 200) {
    this.holding = new Uint16Array(tamanho);
    this.input = new Uint16Array(tamanho);
    this.server = null;
    this.clientes = new Set();
    this.requisicoes = 0;
  }

  iniciar(porta, host = '127.0.0.1') {
    return new Promise((resolve, reject) => {
      this.server = net.createServer((s) => {
        s.setNoDelay(true);
        this.clientes.add(s);
        s.on('data', criarMontador((q) => this._atender(s, q)));
        s.on('error', () => {});
        s.on('close', () => this.clientes.delete(s));
      });
      this.server.once('error', reject);
      this.server.listen(porta, host, () => resolve());
    });
  }

  parar() {
    for (const s of this.clientes) s.destroy();
    this.clientes.clear();
    if (this.server) { this.server.close(); this.server = null; }
  }

  _atender(s, q) {
    this.requisicoes++;
    const fc = q.readUInt8(7);
    const resp = (pdu) => {
      const mbap = Buffer.from(q.subarray(0, 7));
      mbap.writeUInt16BE(pdu.length + 1, 4);
      s.write(Buffer.concat([mbap, pdu]));
    };
    const excecao = (cod) => resp(Buffer.from([fc | 0x80, cod]));
    try {
      if (fc === 3 || fc === 4) {
        const end = q.readUInt16BE(8), qtd = q.readUInt16BE(10);
        const area = fc === 3 ? this.holding : this.input;
        if (qtd < 1 || qtd > 125) return excecao(3);
        if (end + qtd > area.length) return excecao(2);
        const pdu = Buffer.alloc(2 + 2 * qtd);
        pdu.writeUInt8(fc, 0); pdu.writeUInt8(2 * qtd, 1);
        for (let i = 0; i < qtd; i++) pdu.writeUInt16BE(area[end + i], 2 + 2 * i);
        return resp(pdu);
      }
      if (fc === 6) {
        const end = q.readUInt16BE(8);
        if (end >= this.holding.length) return excecao(2);
        this.holding[end] = q.readUInt16BE(10);
        return resp(Buffer.from(q.subarray(7, 12)));
      }
      if (fc === 16) {
        const end = q.readUInt16BE(8), qtd = q.readUInt16BE(10);
        if (qtd < 1 || qtd > 123) return excecao(3);
        if (end + qtd > this.holding.length) return excecao(2);
        for (let i = 0; i < qtd; i++) this.holding[end + i] = q.readUInt16BE(13 + 2 * i);
        return resp(Buffer.from(q.subarray(7, 12)));
      }
      return excecao(1);
    } catch (e) {
      return excecao(4);
    }
  }
}

// [HUB] Endereços opcionais: o CLP pode ter menos registradores do que o TR66 usa (ver modbus-opcional.js).
{
  const { criarEnderecosOpcionais } = require('./modbus-opcional');
  const P = ClienteModbus.prototype;
  const lerOriginal = P.lerRegistros, escreverOriginal = P.escreverRegistros, conectarOriginal = P.conectar;
  const opc = (c) => c._opc || (c._opc = criarEnderecosOpcionais((m) => console.log(m)));
  P.conectar = function (...a) { opc(this).zerar(); return conectarOriginal.apply(this, a); };
  P.lerRegistros = function (fc, endereco, quantidade) { return opc(this).executar(fc, endereco, quantidade, (e, q) => lerOriginal.call(this, fc, e, q)); };
  P.escreverRegistros = function (endereco, valores) { return opc(this).executar(16, endereco, valores.length, (e, q) => escreverOriginal.call(this, e, valores.slice(0, q))); };
}

module.exports = { ClienteModbus, ServidorModbus };
