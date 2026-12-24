'use strict';
// CLP de teste e demonstração: um servidor Modbus TCP de verdade, dentro do simulador,
// com um controlador PI de vazão (FIC-101). Serve para demonstrar sem CLP e para testar a rede.
const { criarServidor } = require('./modbus');

function criarClpDemo(log) {
  const srv = criarServidor({ holding: 11, input: 2 });
  let ativo = false, timer = null, onde = null;
  const c = { sp: 3.0, auto: true, mvManual: 0, bomba: true, mv: 0, integral: 0, pv: 0 };
  const KC = 5.0, TI = 0.6, TS = 0.1;                                  // %/(m³/h), s, s
  function varredura() {
    c.pv = srv.hr[1] / 100;
    if (c.auto) {
      const e = c.sp - c.pv;
      const semSaturar = (c.mv < 100 || e < 0) && (c.mv > 0 || e > 0);
      if (semSaturar) c.integral += KC * e * TS / TI;
      c.integral = Math.max(0, Math.min(100, c.integral));
      c.mv = Math.max(0, Math.min(100, KC * e + c.integral));
    } else { c.mv = c.mvManual; c.integral = c.mv; }
    srv.ir[0] = Math.round(c.mv * 100); srv.ir[1] = c.bomba ? 1 : 0;
  }
  async function ligar() {
    if (ativo) return onde;
    for (const [host, porta] of [['127.0.0.77', 502], ['127.0.0.1', 15020], ['127.0.0.1', 0]]) {
      try { const a = await srv.escutar(porta, host); onde = { host, porta: a.port }; break; }
      catch (e) { log(`CLP de demonstração: ${host}:${porta} recusado (${e.code || e.message}), tentando outro endereço.`); }
    }
    if (!onde) throw new Error('não foi possível abrir o CLP de demonstração');
    ativo = true; c.integral = 0; c.mv = 0; timer = setInterval(varredura, TS * 1000);
    log(`CLP de demonstração escutando em ${onde.host}:${onde.porta} (PI de vazão FIC-101).`);
    return onde;
  }
  async function desligar() { if (!ativo) return; clearInterval(timer); ativo = false; await srv.fechar(); onde = null; log('CLP de demonstração desligado.'); }
  return {
    ligar, desligar,
    definir(d) { if (typeof d.sp === 'number') c.sp = Math.max(0, Math.min(6, d.sp)); if (typeof d.auto === 'boolean') c.auto = d.auto; if (typeof d.mv === 'number') c.mvManual = Math.max(0, Math.min(100, d.mv)); if (typeof d.bomba === 'boolean') c.bomba = d.bomba; },
    situacao: () => ({ ativo, onde, sp: c.sp, auto: c.auto, mv: c.mv, pv: c.pv, bomba: c.bomba }),
  };
}
module.exports = { criarClpDemo };
