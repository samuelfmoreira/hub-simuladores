'use strict';
/**
 * CLP de demonstração: um servidor (escravo) Modbus TCP dentro do simulador, com o programa de exemplo
 * PRG_UH_CLP rodando a cada 50 ms. Serve para mostrar a unidade comandada por CLP sem abrir o CODESYS.
 * Áreas, como no "ModbusTCP Server Device" com Discrete Bit Areas:
 *   Coils 0..31 (FC15/FC05 escrevem, FC01 lê)        entradas do CLP, escritas pela unidade
 *   Discrete inputs 0..15 (FC02)                      saídas do CLP, lidas pela unidade
 *   Holding registers 0..15 (FC16/FC06, FC03 lê)      medidas, escritas pela unidade
 * Escuta em 127.0.0.201:502 (loopback só dele). Se o sistema recusar, usa 127.0.0.1 a partir da 5503.
 */
const net = require('net');
const I = { EMERG: 0, S1NF: 1, S2: 2, S3: 3, S4: 4, AUTO: 5, S6: 6, FC1: 7, FC2: 8, FT1: 9, LS1: 10, TS1: 11, TS2: 12, Q1: 13, K1: 14, S7CLP: 20 };

function criarClpDemo(log = () => {}) {
  const ent = new Array(32).fill(0), sai = new Array(16).fill(0), reg = new Array(16).fill(0), m = { bomba: false, av: false, rec: false };
  let srv = null, relogio = null, endereco = null; const conexoes = new Set();
  function programa() {                                            // o mesmo do docs/PRG_UH_CLP.st
    const e = (k) => ent[I[k]] === 1;
    const perm = e('EMERG') && e('FT1') && e('LS1') && e('TS2') && e('Q1') && e('S7CLP');
    m.bomba = (e('S2') || m.bomba) && e('S1NF') && perm;
    const pronto = m.bomba && e('K1');
    if (!pronto) { m.av = false; m.rec = false; }
    else if (e('AUTO')) { if (e('FC2')) { m.av = false; m.rec = true; } else if (e('FC1')) { m.rec = false; m.av = true; } else if (!m.av && !m.rec) m.rec = true; }
    else { m.av = e('S3') && !e('S4'); m.rec = e('S4') && !e('S3'); }
    sai.fill(0); sai[8] = m.bomba ? 1 : 0; sai[9] = m.rec && !m.av ? 1 : 0; sai[10] = m.av && !m.rec ? 1 : 0; sai[11] = e('S6') ? 1 : 0; sai[12] = e('TS1') ? 1 : 0;
  }
  function tratar(q) {
    const tid = q.readUInt16BE(0), uid = q[6], fc = q[7], p = q.subarray(8);
    const resp = (c) => { const h = Buffer.alloc(7); h.writeUInt16BE(tid, 0); h.writeUInt16BE(c.length + 1, 4); h[6] = uid; return Buffer.concat([h, c]); };
    const exc = (c) => resp(Buffer.from([fc | 0x80, c]));
    try {
      const a = p.readUInt16BE(0), n = p.readUInt16BE(2);
      if (fc === 1 || fc === 2) {
        const t = fc === 1 ? ent : sai; if (n < 1 || a + n > t.length) return exc(2);
        const b = Buffer.alloc(2 + Math.ceil(n / 8)); b[0] = fc; b[1] = b.length - 2; for (let i = 0; i < n; i++) if (t[a + i]) b[2 + (i >> 3)] |= 1 << (i & 7); return resp(b);
      }
      if (fc === 3) { if (n < 1 || a + n > reg.length) return exc(2); const b = Buffer.alloc(2 + n * 2); b[0] = fc; b[1] = n * 2; for (let i = 0; i < n; i++) b.writeUInt16BE(reg[a + i], 2 + i * 2); return resp(b); }
      if (fc === 5) { if (a >= ent.length) return exc(2); ent[a] = n === 0xFF00 ? 1 : 0; return resp(Buffer.concat([Buffer.from([fc]), p.subarray(0, 4)])); }
      if (fc === 15) { if (n < 1 || a + n > ent.length) return exc(2); for (let i = 0; i < n; i++) ent[a + i] = (p[5 + (i >> 3)] >> (i & 7)) & 1; return resp(Buffer.concat([Buffer.from([fc]), p.subarray(0, 4)])); }
      if (fc === 6) { if (a >= reg.length) return exc(2); reg[a] = n; return resp(Buffer.concat([Buffer.from([fc]), p.subarray(0, 4)])); }
      if (fc === 16) { if (n < 1 || a + n > reg.length) return exc(2); for (let i = 0; i < n; i++) reg[a + i] = p.readUInt16BE(5 + i * 2); return resp(Buffer.concat([Buffer.from([fc]), p.subarray(0, 4)])); }
      return exc(fc === 4 ? 2 : 1);
    } catch (_) { return exc(3); }
  }
  function escutar(host, port) {
    return new Promise((resolve, reject) => {
      const s = net.createServer((c) => {
        let acc = Buffer.alloc(0); c.setNoDelay(true); conexoes.add(c);
        c.on('data', (d) => { acc = Buffer.concat([acc, d]); while (acc.length >= 8) { const len = acc.readUInt16BE(4); if (acc.length < 6 + len) break; const r = tratar(acc.subarray(0, 6 + len)); acc = acc.subarray(6 + len); if (r) c.write(r); } });
        c.on('error', () => {}); c.on('close', () => { conexoes.delete(c); ent.fill(0); });        // sem a unidade, as entradas caem e o programa desliga tudo
      });
      s.once('error', reject); s.listen(port, host, () => { s.removeListener('error', reject); resolve(s); });
    });
  }
  async function iniciar() {
    if (srv) return endereco;
    const tentativas = [['127.0.0.201', 502]]; for (let p = 5503; p < 5513; p++) tentativas.push(['127.0.0.1', p]);
    let erro = null;
    for (const [h, p] of tentativas) {
      try { srv = await escutar(h, p); endereco = { host: h, port: p, unitId: 1 }; break; } catch (e) { erro = e; }
    }
    if (!srv) throw new Error(`não consegui abrir o CLP de demonstração (${erro && (erro.code || erro.message)})`);
    if (endereco.host !== '127.0.0.201') log(`aviso: 127.0.0.201:502 indisponível; CLP de demonstração em ${endereco.host}:${endereco.port}`);
    relogio = setInterval(programa, 50);
    log(`CLP de demonstração rodando o PRG_UH_CLP em ${endereco.host}:${endereco.port}`);
    return endereco;
  }
  function parar() { if (relogio) clearInterval(relogio); relogio = null; for (const c of conexoes) c.destroy(); if (srv) { try { srv.close(); } catch (_) { /* */ } srv = null; log('CLP de demonstração parado'); } ent.fill(0); sai.fill(0); m.bomba = m.av = m.rec = false; }
  return { iniciar, parar, rodando: () => !!srv };
}
module.exports = { criarClpDemo };
