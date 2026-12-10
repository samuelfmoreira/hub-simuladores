/**
 * =====================================================================
 *  MODBUS TCP mínimo (sem dependências)
 * =====================================================================
 *  ClienteModbus : usado pela célula. A máquina é o CLIENTE e o CLP é o
 *                  SERVIDOR (porta 502, ID 1), como nos outros simuladores.
 *  ServidorModbus: usado só pelo CLP de teste (clp_teste.js).
 *
 *  Funções: FC1, FC2, FC3, FC4 (leituras), FC5, FC6, FC15, FC16 (escritas).
 * =====================================================================
 */
"use strict";

const net = require("net");

const EXCECOES = {
  1: "função não suportada pelo CLP (Illegal function)",
  2: "endereço não existe no CLP (Illegal data address): confira a quantidade de coils/registradores do servidor",
  3: "valor inválido (Illegal data value)",
  4: "falha no CLP (Slave device failure)",
  6: "CLP ocupado (Slave device busy)",
};

class ClienteModbus {
  constructor() {
    this.sock = null;
    this.conectado = false;
    this.tid = 0;
    this.fila = [];
    this.atual = null;
    this.acumulado = Buffer.alloc(0);
    this.unidade = 1;
    this.timeoutMs = 1000;
    this.aoCair = null;
  }

  conectar(ip, porta, unidade = 1, timeoutMs = 1500) {
    this.desconectar();
    this.unidade = unidade;
    return new Promise((res, rej) => {
      const s = net.connect({ host: ip, port: porta });
      let decidido = false;
      const t = setTimeout(() => { if (!decidido) { decidido = true; s.destroy(); rej(new Error(`sem resposta de ${ip}:${porta}`)); } }, timeoutMs);
      s.setNoDelay(true);
      s.once("connect", () => {
        if (decidido) return;
        decidido = true; clearTimeout(t);
        this.sock = s; this.conectado = true; this.acumulado = Buffer.alloc(0);
        res();
      });
      s.on("data", (d) => this._dados(d));
      s.on("error", (e) => { if (!decidido) { decidido = true; clearTimeout(t); rej(e); } });
      s.on("close", () => {
        if (this.sock !== s) return;
        this._derrubar(new Error("conexão encerrada pelo CLP"));
      });
    });
  }

  desconectar() {
    if (this.sock) { const s = this.sock; this.sock = null; s.destroy(); }
    this._derrubar(new Error("desconectado"), true);
  }

  _derrubar(erro, silencioso) {
    const estava = this.conectado;
    this.conectado = false;
    if (this.sock) { const s = this.sock; this.sock = null; s.destroy(); }
    if (this.atual) { clearTimeout(this.atual.timer); this.atual.rej(erro); this.atual = null; }
    for (const p of this.fila) p.rej(erro);
    this.fila = [];
    if (estava && !silencioso && this.aoCair) this.aoCair(erro);
  }

  _dados(d) {
    this.acumulado = Buffer.concat([this.acumulado, d]);
    while (this.acumulado.length >= 7) {
      const tam = 6 + this.acumulado.readUInt16BE(4);
      if (this.acumulado.length < tam) return;
      const quadro = this.acumulado.subarray(0, tam);
      this.acumulado = this.acumulado.subarray(tam);
      const a = this.atual;
      if (!a || quadro.readUInt16BE(0) !== a.tid) continue;      // resposta atrasada de outro pedido
      clearTimeout(a.timer);
      this.atual = null;
      const fc = quadro[7];
      if (fc & 0x80) a.rej(new Error(EXCECOES[quadro[8]] || `exceção Modbus ${quadro[8]}`));
      else a.res(quadro.subarray(8));
      this._proximo();
    }
  }

  _pedir(pdu) {
    return new Promise((res, rej) => {
      if (!this.conectado) return rej(new Error("sem conexão com o CLP"));
      this.fila.push({ pdu, res, rej });
      this._proximo();
    });
  }

  _proximo() {
    if (this.atual || !this.fila.length || !this.sock) return;
    const p = this.fila.shift();
    p.tid = this.tid = (this.tid + 1) & 0xffff;
    const cab = Buffer.alloc(7);
    cab.writeUInt16BE(p.tid, 0);
    cab.writeUInt16BE(0, 2);
    cab.writeUInt16BE(p.pdu.length + 1, 4);
    cab[6] = this.unidade;
    p.timer = setTimeout(() => {
      if (this.atual !== p) return;
      this.atual = null;
      p.rej(new Error("o CLP não respondeu (timeout)"));
      this._derrubar(new Error("o CLP parou de responder"));
    }, this.timeoutMs);
    this.atual = p;
    this.sock.write(Buffer.concat([cab, p.pdu]));
  }

  async lerBits(fc, endereco, qtd) {
    const pdu = Buffer.alloc(5);
    pdu[0] = fc; pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(qtd, 3);
    const r = await this._pedir(pdu);
    const bits = [];
    for (let i = 0; i < qtd; i++) bits.push(((r[1 + (i >> 3)] >> (i & 7)) & 1) === 1);
    return bits;
  }

  async lerRegs(fc, endereco, qtd) {
    const pdu = Buffer.alloc(5);
    pdu[0] = fc; pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(qtd, 3);
    const r = await this._pedir(pdu);
    const v = [];
    for (let i = 0; i < qtd; i++) v.push(r.readUInt16BE(1 + i * 2));
    return v;
  }

  escreverBits(endereco, bits) {
    const nb = Math.ceil(bits.length / 8);
    const pdu = Buffer.alloc(6 + nb);
    pdu[0] = 15; pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(bits.length, 3); pdu[5] = nb;
    bits.forEach((b, i) => { if (b) pdu[6 + (i >> 3)] |= 1 << (i & 7); });
    return this._pedir(pdu);
  }

  escreverRegs(endereco, valores) {
    const pdu = Buffer.alloc(6 + valores.length * 2);
    pdu[0] = 16; pdu.writeUInt16BE(endereco, 1); pdu.writeUInt16BE(valores.length, 3); pdu[5] = valores.length * 2;
    valores.forEach((v, i) => pdu.writeUInt16BE(v & 0xffff, 6 + i * 2));
    return this._pedir(pdu);
  }
}

/**
 * Servidor Modbus TCP simples (faz o papel do CLP nos testes).
 * Tabelas separadas: coils, entradas (discrete inputs), holding e input.
 */
class ServidorModbus {
  constructor(tamanho = 256) {
    this.coils = new Array(tamanho).fill(false);
    this.entradas = new Array(tamanho).fill(false);
    this.holding = new Array(tamanho).fill(0);
    this.input = new Array(tamanho).fill(0);
    this.clientes = new Set();
    this.srv = net.createServer((s) => this._cliente(s));
  }

  ouvir(porta, ip = "0.0.0.0") {
    return new Promise((res, rej) => { this.srv.once("error", rej); this.srv.listen(porta, ip, res); });
  }

  fechar() { for (const s of this.clientes) s.destroy(); this.srv.close(); }

  _cliente(s) {
    this.clientes.add(s);
    s.setNoDelay(true);
    let ac = Buffer.alloc(0);
    s.on("data", (d) => {
      ac = Buffer.concat([ac, d]);
      while (ac.length >= 7) {
        const tam = 6 + ac.readUInt16BE(4);
        if (ac.length < tam) return;
        const q = ac.subarray(0, tam);
        ac = ac.subarray(tam);
        const resp = this._tratar(q.subarray(7));
        const cab = Buffer.alloc(7);
        q.copy(cab, 0, 0, 4);
        cab.writeUInt16BE(resp.length + 1, 4);
        cab[6] = q[6];
        s.write(Buffer.concat([cab, resp]));
      }
    });
    s.on("error", () => {});
    s.on("close", () => this.clientes.delete(s));
  }

  _tratar(pdu) {
    const fc = pdu[0];
    const erro = (c) => Buffer.from([fc | 0x80, c]);
    const end = pdu.length >= 3 ? pdu.readUInt16BE(1) : 0;
    const qtd = pdu.length >= 5 ? pdu.readUInt16BE(3) : 0;
    const cabe = (t, n) => end + n <= t.length;
    if (fc === 1 || fc === 2) {
      const t = fc === 1 ? this.coils : this.entradas;
      if (!cabe(t, qtd)) return erro(2);
      const nb = Math.ceil(qtd / 8), r = Buffer.alloc(2 + nb);
      r[0] = fc; r[1] = nb;
      for (let i = 0; i < qtd; i++) if (t[end + i]) r[2 + (i >> 3)] |= 1 << (i & 7);
      return r;
    }
    if (fc === 3 || fc === 4) {
      const t = fc === 3 ? this.holding : this.input;
      if (!cabe(t, qtd)) return erro(2);
      const r = Buffer.alloc(2 + qtd * 2);
      r[0] = fc; r[1] = qtd * 2;
      for (let i = 0; i < qtd; i++) r.writeUInt16BE(t[end + i] & 0xffff, 2 + i * 2);
      return r;
    }
    if (fc === 5) { if (!cabe(this.coils, 1)) return erro(2); this.coils[end] = qtd === 0xff00; return pdu.subarray(0, 5); }
    if (fc === 6) { if (!cabe(this.holding, 1)) return erro(2); this.holding[end] = qtd; return pdu.subarray(0, 5); }
    if (fc === 15) {
      if (!cabe(this.coils, qtd)) return erro(2);
      for (let i = 0; i < qtd; i++) this.coils[end + i] = ((pdu[6 + (i >> 3)] >> (i & 7)) & 1) === 1;
      return pdu.subarray(0, 5);
    }
    if (fc === 16) {
      if (!cabe(this.holding, qtd)) return erro(2);
      for (let i = 0; i < qtd; i++) this.holding[end + i] = pdu.readUInt16BE(6 + i * 2);
      return pdu.subarray(0, 5);
    }
    return erro(1);
  }
}

// [HUB] Endereços opcionais: o CLP pode ter menos endereços do que a célula usa (ver modbus-opcional.js).
{
  const { criarEnderecosOpcionais } = require("./modbus-opcional");
  const P = ClienteModbus.prototype;
  const o = { lerBits: P.lerBits, lerRegs: P.lerRegs, escreverBits: P.escreverBits, escreverRegs: P.escreverRegs, conectar: P.conectar };
  const opc = (c) => c._opc || (c._opc = criarEnderecosOpcionais((m) => console.log(m)));
  P.conectar = function (...a) { opc(this).zerar(); return o.conectar.apply(this, a); };
  P.lerBits = function (fc, endereco, qtd) { return opc(this).executar(fc, endereco, qtd, (e, q) => o.lerBits.call(this, fc, e, q)); };
  P.lerRegs = function (fc, endereco, qtd) { return opc(this).executar(fc, endereco, qtd, (e, q) => o.lerRegs.call(this, fc, e, q)); };
  P.escreverBits = function (endereco, bits) { return opc(this).executar(15, endereco, bits.length, (e, q) => o.escreverBits.call(this, e, bits.slice(0, q))); };
  P.escreverRegs = function (endereco, valores) { return opc(this).executar(16, endereco, valores.length, (e, q) => o.escreverRegs.call(this, e, valores.slice(0, q))); };
}

module.exports = { ClienteModbus, ServidorModbus };
