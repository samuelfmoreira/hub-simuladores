/**
 * CLP DE TESTE INTERNO — um servidor Modbus TCP com a lógica de referência (clp-logica.js).
 * Serve para testar a comunicação de verdade (pilha TCP, mapa, formato) sem um CLP físico.
 * Tenta a porta 502 num endereço de loopback só dele (127.0.0.2). Se o sistema recusar,
 * cai para 127.0.0.1 na porta 5020 e avisa.
 *
 * Mapa:  coils 0–4 · holding 0–4 (e espelho das saídas em 10–11) · discrete inputs 10–14 · input registers 0–1
 */
'use strict';
const { ServidorModbus } = require('./modbus/servidor');
const { ClpLogica, DI, DO } = require('./clp-logica');
const { maParaRegistro, registroParaMa } = require('./formatos');

class ClpDeTeste {
  constructor() { this.srv = null; this.timer = null; this.onde = null; this.clp = new ClpLogica(); }

  async iniciar(formato = 'uA', tentativas = [['127.0.0.2', 502], ['127.0.0.1', 5020]]) {
    if (this.srv) return this.onde;
    const a = this.areas = { coils: new Array(32).fill(false), entradasBit: new Array(32).fill(false), holding: new Array(32).fill(0), entradasReg: new Array(32).fill(0) };
    let erro = null;
    for (const [host, porta] of tentativas) {
      const srv = new ServidorModbus(a);
      try { await srv.ouvir(host, porta); this.srv = srv; this.onde = { host, porta }; break; } catch (e) { erro = e; }
    }
    if (!this.srv) throw erro;
    this.clp.reset();
    this.timer = setInterval(() => {
      const s = this.clp.passo(0.1, { di: Object.fromEntries(DI.map((n, i) => [n, a.coils[i]])), ai: [0, 1, 2].map(i => registroParaMa(a.holding[i], formato)) });
      DO.forEach((n, i) => { a.entradasBit[10 + i] = s.do[n]; });
      a.entradasReg[0] = maParaRegistro(s.ao[0], formato); a.entradasReg[1] = maParaRegistro(s.ao[1], formato);
      a.holding[10] = a.entradasReg[0]; a.holding[11] = a.entradasReg[1];
    }, 100);
    return this.onde;
  }

  parar() { clearInterval(this.timer); this.timer = null; this.srv?.fechar(); this.srv = null; this.onde = null; }
}

module.exports = { ClpDeTeste };
