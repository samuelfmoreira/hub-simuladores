'use strict';
// Modbus TCP escrito à mão, sem dependências: cliente (o simulador) e servidor mínimo (CLP de demonstração e testes).
const net = require('net');

// ---------------- servidor ----------------
function criarServidor({ holding = 16, input = 8, aoEscrever } = {}) {
  const hr = new Uint16Array(holding), ir = new Uint16Array(input);
  const sockets = new Set();
  const srv = net.createServer((s) => {
    sockets.add(s); let buf = Buffer.alloc(0);
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8) {
        const len = buf.readUInt16BE(4);
        if (buf.length < 6 + len) break;
        const q = buf.subarray(0, 6 + len); buf = buf.subarray(6 + len);
        s.write(responder(q));
      }
    });
    s.on('error', () => {}); s.on('close', () => sockets.delete(s));
  });
  function responder(q) {
    const fc = q[7], cab = (pdu) => { const h = Buffer.alloc(7); q.copy(h, 0, 0, 4); h.writeUInt16BE(pdu.length + 1, 4); h[6] = q[6]; return Buffer.concat([h, pdu]); };
    const exc = (c) => cab(Buffer.from([fc | 0x80, c]));
    if (q.length < 12) return exc(3);
    const end = q.readUInt16BE(8), n = q.readUInt16BE(10);
    if (fc === 3 || fc === 4) {
      const area = fc === 3 ? hr : ir;
      if (n < 1 || n > 125) return exc(3);
      if (end + n > area.length) return exc(2);
      const pdu = Buffer.alloc(2 + 2 * n); pdu[0] = fc; pdu[1] = 2 * n;
      for (let i = 0; i < n; i++) pdu.writeUInt16BE(area[end + i], 2 + 2 * i);
      return cab(pdu);
    }
    if (fc === 6) {
      if (end >= hr.length) return exc(2);
      hr[end] = n; if (aoEscrever) aoEscrever(end, 1);
      return cab(q.subarray(7, 12));
    }
    if (fc === 16) {
      if (n < 1 || n > 123 || q.length < 13 + 2 * n) return exc(3);
      if (end + n > hr.length) return exc(2);
      for (let i = 0; i < n; i++) hr[end + i] = q.readUInt16BE(13 + 2 * i);
      if (aoEscrever) aoEscrever(end, n);
      return cab(q.subarray(7, 12));
    }
    return exc(1);
  }
  return {
    hr, ir,
    escutar: (porta, host) => new Promise((res, rej) => { srv.once('error', rej); srv.listen(porta, host, () => { srv.removeListener('error', rej); res(srv.address()); }); }),
    fechar: () => new Promise((res) => { for (const s of sockets) s.destroy(); srv.close(() => res()); }),
  };
}

// ---------------- cliente ----------------
class ErroModbus extends Error { constructor(msg, excecao) { super(msg); this.excecao = excecao || 0; } }

function criarCliente({ host, porta = 502, unidade = 1, tempo = 1500 }) {
  let sock = null, conectado = false, tid = 0, buf = Buffer.alloc(0), atual = null; const fila = [];
  function falhar(err) {
    conectado = false;
    if (atual) { clearTimeout(atual.timer); atual.rej(err); atual = null; }
    while (fila.length) fila.shift().rej(err);
    if (sock) { sock.destroy(); sock = null; }
  }
  function conectar() {
    return new Promise((res, rej) => {
      falhar(new ErroModbus('reconectando'));
      const s = net.connect({ host, port: porta }); sock = s; buf = Buffer.alloc(0);
      const t = setTimeout(() => { s.destroy(); rej(new ErroModbus('tempo esgotado ao conectar')); }, 3000);
      s.setNoDelay(true);
      s.once('connect', () => { clearTimeout(t); conectado = true; res(); });
      s.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        while (buf.length >= 8) {
          const len = buf.readUInt16BE(4); if (buf.length < 6 + len) break;
          const r = buf.subarray(0, 6 + len); buf = buf.subarray(6 + len);
          if (!atual || r.readUInt16BE(0) !== atual.tid) continue;
          const a = atual; atual = null; clearTimeout(a.timer);
          if (r[7] & 0x80) a.rej(new ErroModbus('exceção Modbus ' + r[8], r[8])); else a.res(r.subarray(7));
          proximo();
        }
      });
      s.on('error', (e) => { clearTimeout(t); if (sock === s) falhar(new ErroModbus(e.code || e.message)); rej(new ErroModbus(e.code || e.message)); });
      s.on('close', () => { if (sock === s) falhar(new ErroModbus('conexão encerrada pelo CLP')); });
    });
  }
  function proximo() {
    if (atual || !fila.length || !conectado) return;
    atual = fila.shift(); atual.tid = tid = (tid + 1) & 0xffff;
    const h = Buffer.alloc(7); h.writeUInt16BE(atual.tid, 0); h.writeUInt16BE(atual.pdu.length + 1, 4); h[6] = unidade;
    atual.timer = setTimeout(() => falhar(new ErroModbus('o CLP não respondeu')), tempo);
    sock.write(Buffer.concat([h, atual.pdu]));
  }
  const pedir = (pdu) => new Promise((res, rej) => { if (!conectado) return rej(new ErroModbus('desconectado')); fila.push({ pdu, res, rej }); proximo(); });
  return {
    conectar, fechar: () => falhar(new ErroModbus('fechado')), get conectado() { return conectado; },
    async lerInput(end, n) {
      const p = Buffer.alloc(5); p[0] = 4; p.writeUInt16BE(end, 1); p.writeUInt16BE(n, 3);
      const r = await pedir(p); const o = []; for (let i = 0; i < n; i++) o.push(r.readUInt16BE(2 + 2 * i)); return o;
    },
    async escreverHolding(end, vals) {
      if (vals.length === 1) { const p = Buffer.alloc(5); p[0] = 6; p.writeUInt16BE(end, 1); p.writeUInt16BE(vals[0] & 0xffff, 3); await pedir(p); return; }
      const p = Buffer.alloc(6 + 2 * vals.length); p[0] = 16; p.writeUInt16BE(end, 1); p.writeUInt16BE(vals.length, 3); p[5] = 2 * vals.length;
      vals.forEach((v, i) => p.writeUInt16BE(v & 0xffff, 6 + 2 * i)); await pedir(p);
    },
  };
}

// ---------------- ponte com endereços opcionais ----------------
// Escreve e lê em blocos. Se o CLP recusar um bloco (exceção 2), testa endereço por endereço,
// marca os que faltam, avisa uma vez e segue. A cada 20 s tenta de novo os que faltavam.
function criarPonte({ escrita, leitura, log }) {
  const falta = { e: new Set(), l: new Set() }; let cli = null, cfg = null, estado = 'parado', msg = '', tRever = 0, ciclos = 0, erros = 0;
  const blocos = (lista, fora) => { const b = []; let at = null; for (const it of lista) { if (fora.has(it.end)) { at = null; continue; } if (at && it.end === at.end + at.itens.length) at.itens.push(it); else { at = { end: it.end, itens: [it] }; b.push(at); } } return b; };
  async function ciclo(valores, aoLer) {
    if (!cfg) return;
    if (!cli || !cli.conectado) {
      estado = 'conectando'; cli = criarCliente(cfg);
      try { await cli.conectar(); estado = 'conectado'; msg = ''; falta.e.clear(); falta.l.clear(); log(`CLP conectado em ${cfg.host}:${cfg.porta} (unidade ${cfg.unidade}).`); }
      catch (e) { if (msg !== e.message) log(`sem conexão com o CLP em ${cfg.host}:${cfg.porta}: ${e.message}. Tentando de novo…`); estado = 'sem conexão'; msg = e.message; return; }
    }
    if (Date.now() > tRever) { tRever = Date.now() + 20000; falta.e.clear(); falta.l.clear(); }
    try {
      for (const b of blocos(escrita, falta.e)) {
        const vals = b.itens.map((it) => valores[it.nome] & 0xffff);
        try { await cli.escreverHolding(b.end, vals); }
        catch (e) { if (e.excecao !== 2 && e.excecao !== 3) throw e; await umAUm(b.itens, 'e', (it) => cli.escreverHolding(it.end, [valores[it.nome] & 0xffff])); }
      }
      const lidos = {};
      for (const b of blocos(leitura, falta.l)) {
        try { const r = await cli.lerInput(b.end, b.itens.length); b.itens.forEach((it, i) => { lidos[it.nome] = r[i]; }); }
        catch (e) { if (e.excecao !== 2 && e.excecao !== 3) throw e; await umAUm(b.itens, 'l', async (it) => { lidos[it.nome] = (await cli.lerInput(it.end, 1))[0]; }); }
      }
      aoLer(lidos); ciclos++;
    } catch (e) { erros++; estado = 'sem conexão'; msg = e.message; log(`comunicação com o CLP interrompida: ${e.message}`); if (cli) cli.fechar(); }
  }
  async function umAUm(itens, lado, fn) {
    for (const it of itens) {
      try { await fn(it); }
      catch (e) {
        if (e.excecao !== 2 && e.excecao !== 3) throw e;
        if (!falta[lado].has(it.end)) log(`aviso: o CLP não tem o endereço ${lado === 'e' ? 'Holding' : 'Input'} ${it.end} (${it.nome}). Segue sem ele.`);
        falta[lado].add(it.end);
      }
    }
  }
  return {
    configurar(c) { if (cli) cli.fechar(); cli = null; cfg = c ? { ...c } : null; estado = c ? 'conectando' : 'parado'; msg = ''; },
    ciclo,
    situacao: () => ({ estado, msg, ciclos, erros, cfg, faltaEscrita: [...falta.e], faltaLeitura: [...falta.l] }),
  };
}

module.exports = { criarServidor, criarCliente, criarPonte, ErroModbus };
