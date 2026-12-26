'use strict';
/**
 * Núcleo da realidade virtual: a parte do SERVIDOR.
 * Igual para qualquer simulador do HUB (não altere num simulador só: o mestre é um arquivo único). Sem dependências.
 *
 * É um canal entre a TELA DO PC e os ÓCULOS, separado do canal de estado do simulador:
 *
 *   GET  /api/vr/fluxo            óculos: recebe o teclado e o mouse do PC ("c") e a mesa de comandos ("m")
 *   GET  /api/vr/fluxo?tela=1     tela do PC: recebe o que o óculos apertou na mesa ("a"), de quem é a vez ("v") e quantos óculos há ("o")
 *                                 (os dois recebem também "p", um sinal de vida a cada 4 s)
 *   POST /api/vr/controle         a tela do PC manda as teclas e o mouse (ações prontas: "x:frente", "x:agir"...)
 *   POST /api/vr/mesa             a tela do PC publica a mesa de comandos (textos, valores, o que está ligado)
 *   POST /api/vr/acao             o óculos aperta um item da mesa. Quem EXECUTA é a tela do PC, no botão de verdade dela
 *   GET  /vr-nucleo/<arquivo>.js  os arquivos do navegador (ficam na pasta deste arquivo)
 *
 * Como ligar no servidor do simulador (http puro ou express, tanto faz):
 *
 *   const { criarFluxo } = require('./vr-nucleo/servidor');
 *   const fluxo = criarFluxo({ poses: () => vr.posesVivas() });        // "vr" é o criarVR que o simulador já tem
 *   // no tratador HTTP (o MESMO que atende a porta HTTPS do celular), antes das rotas do simulador:
 *   if (fluxo.tratar(req, res, url)) return;                           // url = caminho sem "?..." (express: req.path)
 *   // ao encerrar:  fluxo.fechar();
 *
 * Regras que este arquivo garante:
 *   - só a tela aberta NESTE computador publica a mesa e manda teclas (quem está na rede não comanda o óculos dos outros);
 *   - o óculos só aciona o que está na mesa publicada (lista fechada) e só enquanto a mesa estiver ligada;
 *   - botão "de segurar" é solto pelo servidor se o óculos parar de renovar (Wi-Fi caiu, celular travou);
 *   - com o simulador aberto em duas abas, só uma executa: a última aberta ou a última em que a pessoa clicou.
 * "sala" separa bancadas diferentes (simuladores com sessão); nos outros fica vazia.
 */
const fs = require('fs'), path = require('path'), os = require('os');

const ARQUIVOS = ['celular.js', 'mesa.js', 'pc.js', 'comando-pc.js', 'comandos.js'];
const T_SEGURA = 900;                 // ms sem renovar: o servidor solta o botão de segurar
const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
const json = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const salaDe = (v) => (typeof v === 'string' && /^[\w.:-]{0,80}$/.test(v) ? v : '');
const sinalOk = (id) => typeof id === 'string' && /^x:[a-zA-Z]{1,16}$/.test(id);

/**
 * @param {object}   [op]
 * @param {function} [op.poses]      devolve as poses vivas dos óculos (vr.posesVivas()); serve só para contar quem está de óculos
 * @param {function} [op.permitido]  devolve false quando o professor desligou os comandos do óculos (trava também no servidor)
 * @param {function} [op.log]        log(texto): registra o que o óculos acionou
 */
function criarFluxo(op = {}) {
  const telas = new Map();            // resposta SSE da tela do PC → { sala, n, vez }
  const oculos = new Map();           // resposta SSE do óculos → { sala }
  const mesas = new Map();            // sala → { m, itens: Map(id → { txt, segura }) }
  const seguras = new Map();          // sala → Map(id → Map(dono → instante da última renovação))
  const soltos = new Map();           // "sala|dono|id" → nº do último aperto já solto (um "renova" atrasado não aperta de novo)
  let conta = 0, contagemAnt = '', relogio = null, ips = null, tIps = 0, logAnt = '', tLog = 0;

  // ---------------------------------------------------------------- quem é quem
  function meusIps() {
    if (!ips || Date.now() - tIps > 5000) { ips = []; tIps = Date.now(); for (const placa of Object.values(os.networkInterfaces())) for (const x of placa || []) ips.push(x.address); }
    return ips;
  }
  /** o pedido veio de um navegador aberto neste computador? */
  function destePC(req) {
    const a = ((req.socket && req.socket.remoteAddress) || '').replace('::ffff:', '');
    return a === '127.0.0.1' || a === '::1' || meusIps().includes(a);
  }
  const manda = (res, ev, d) => { try { res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (_) { /* a conexão já caiu */ } };
  const aosOculos = (sala, ev, d) => { let k = 0; for (const [r, o] of oculos) if (o.sala === sala) { manda(r, ev, d); k++; } return k; };
  /** a tela que executa os comandos desta sala: a de maior "vez" */
  function telaDaVez(sala) { let alvo = null, v = -1; for (const [r, t] of telas) if (t.sala === sala && t.vez > v) { alvo = r; v = t.vez; } return alvo; }
  function avisaVez(sala) { const dona = telaDaVez(sala); for (const [r, t] of telas) if (t.sala === sala) manda(r, 'v', { sua: r === dona }); }
  function contagem() { const p = op.poses ? op.poses() : []; return { ligados: oculos.size, emVR: p.length, pc: p.filter((x) => x.comando === 'pc').length }; }

  // ---------------------------------------------------------------- botões de segurar
  function soltaTudo(sala, tela) {
    const s = seguras.get(sala); if (!s || !s.size) return;
    const alvo = tela || telaDaVez(sala); for (const id of s.keys()) if (alvo) manda(alvo, 'a', { id, f: 'x' });
    s.clear();
  }
  function vigia() {                    // a cada 250 ms: contagem para as telas, botões esquecidos, sinal de vida
    const agora = Date.now();
    for (const [sala, s] of seguras) for (const [id, donos] of s) {
      for (const [d, t] of donos) if (agora - t > T_SEGURA) donos.delete(d);
      if (!donos.size) { s.delete(id); const alvo = telaDaVez(sala); if (alvo) manda(alvo, 'a', { id, f: 'x' }); }
    }
    const c = JSON.stringify(contagem()); if (c !== contagemAnt) { contagemAnt = c; for (const r of telas.keys()) manda(r, 'o', JSON.parse(c)); }
    if (++vigia.k % 16 === 0) for (const r of [...telas.keys(), ...oculos.keys()]) manda(r, 'p', 0);   // sinal de vida a cada 4 s: quem não recebe sabe que a ligação morreu e refaz
    if (soltos.size > 500) soltos.clear();
    if (!telas.size && !oculos.size) { clearInterval(relogio); relogio = null; contagemAnt = ''; }
  }
  vigia.k = 0;
  function ligaRelogio() { if (relogio) return; relogio = setInterval(vigia, 250); if (relogio.unref) relogio.unref(); }

  // ---------------------------------------------------------------- utilidades HTTP
  function corpo(req, res, max, f) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return f(req.body);   // express.json() já leu o corpo
    let c = '', cheio = false;
    req.on('data', (d) => { if (cheio) return; c += d; if (c.length > max) { cheio = true; json(res, 413, { ok: false, erro: 'pedido grande demais' }); req.destroy(); } });
    req.on('end', () => { if (cheio) return; let d = null; try { d = JSON.parse(c || '{}'); } catch (_) { /* inválido */ } if (!d || typeof d !== 'object') return json(res, 400, { ok: false, erro: 'pedido inválido' }); f(d); });
  }
  /** confere a mesa que a tela publicou e monta a lista fechada do que o óculos pode acionar */
  function leMesa(m) {
    if (!m || typeof m !== 'object' || !Array.isArray(m.paginas) || m.paginas.length > 12) return null;
    const itens = new Map();
    for (const p of m.paginas) {
      if (!p || typeof p !== 'object' || !Array.isArray(p.itens) || p.itens.length > 60) return null;
      for (const it of p.itens) {
        if (!it || typeof it.id !== 'string' || !/^[\w.]{1,50}$/.test(it.id) || it.tipo === 'txt' || it.hab === false) continue;
        const txt = String(it.txt || it.id).slice(0, 60);
        if (it.tipo === 'num') { itens.set(it.id + '-', { txt: txt + ' −' }); itens.set(it.id + '+', { txt: txt + ' +' }); }
        else itens.set(it.id, { txt, segura: it.tipo === 'segura' });
      }
    }
    return { m, itens };
  }
  function registra(txt) { if (!op.log) return; const agora = Date.now(); if (txt === logAnt && agora - tLog < 3000) return; logAnt = txt; tLog = agora; op.log('Óculos, mesa de comandos: ' + txt + '.'); }

  // ---------------------------------------------------------------- as rotas
  function tratar(req, res, url) {
    if (url.startsWith('/vr-nucleo/')) {
      const n = url.slice(11); if (!ARQUIVOS.includes(n)) { res.writeHead(404); res.end(); return true; }
      fs.readFile(path.join(__dirname, n), (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(b); });
      return true;
    }

    if (url === '/api/vr/fluxo') {
      const q = new URL(req.url, 'http://x').searchParams, sala = salaDe(q.get('sala') || ''), tela = q.get('tela') === '1';
      if (tela && !destePC(req)) { json(res, 403, { ok: false, erro: 'só a tela aberta neste computador comanda o óculos' }); return true; }
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 1500\n\n');
      if (tela) {
        soltaTudo(sala);                                        // a vez vai mudar de aba: nada fica apertado na aba antiga
        const n = ++conta; telas.set(res, { sala, n, vez: n });
        manda(res, 'eu', { tela: n }); manda(res, 'o', contagem()); avisaVez(sala);
        req.on('close', () => {
          const era = telaDaVez(sala) === res; telas.delete(res);
          if (!era) return;
          const s = seguras.get(sala); if (s) s.clear();        // a aba que executava fechou: o que estava apertado morreu com ela
          mesas.delete(sala); aosOculos(sala, 'm', null); avisaVez(sala);   // a próxima aba (se houver) publica a mesa dela ao receber a vez
        });
      } else {
        oculos.set(res, { sala }); const g = mesas.get(sala); manda(res, 'm', g ? g.m : null);
        req.on('close', () => oculos.delete(res));
      }
      ligaRelogio(); return true;
    }

    if (req.method !== 'POST') return false;

    if (url === '/api/vr/controle' || url === '/api/vr/mesa') {
      if (!destePC(req)) { json(res, 403, { ok: false, erro: 'só a tela aberta neste computador comanda o óculos' }); return true; }
      const eMesa = url === '/api/vr/mesa';
      corpo(req, res, eMesa ? 120000 : 4000, (d) => {
        const sala = salaDe(d.sala);
        if (!eMesa) {
          if (!Array.isArray(d.s) || !Array.isArray(d.n)) return json(res, 400, { ok: false, erro: 'pedido inválido' });
          const m = { q: num(d.q, 0, 1e15), s: d.s.slice(0, 16).filter((x) => Array.isArray(x) && sinalOk(x[0])).map((x) => [x[0], num(x[1], 0, 1)]), n: d.n.slice(0, 12).filter(sinalOk) };
          return json(res, 200, { ok: true, oculos: aosOculos(sala, 'c', m) });
        }
        // a mesa: só a aba que tem a vez publica (duas abas não ficam se atropelando). "quero" pede a vez (a pessoa clicou nesta aba)
        let minha = null; for (const [r, t] of telas) if (t.sala === sala && t.n === d.tela) minha = r;
        if (!minha) return json(res, 409, { ok: false, vez: false, erro: 'tela desconhecida: assine /api/vr/fluxo?tela=1 primeiro' });
        if (d.quero && telaDaVez(sala) !== minha) { soltaTudo(sala); telas.get(minha).vez = ++conta; avisaVez(sala); }
        if (telaDaVez(sala) !== minha) return json(res, 409, { ok: false, vez: false });
        const g = leMesa(d.m); if (!g) return json(res, 400, { ok: false, erro: 'mesa inválida' });
        if (op.permitido && op.permitido() === false) g.m.ok = false;
        if (g.m.ok === false) soltaTudo(sala);
        mesas.set(sala, g); json(res, 200, { ok: true, vez: true, oculos: aosOculos(sala, 'm', g.m) });
      });
      return true;
    }

    if (url === '/api/vr/acao') {       // f: "t" toque · "s" segura (o óculos renova enquanto aperta) · "x" solta
      corpo(req, res, 600, (d) => {
        const sala = salaDe(d.sala), id = d.id, f = d.f, dono = typeof d.o === 'string' && /^\w{1,24}$/.test(d.o) ? d.o : '?', k = num(d.k, 0, 1e9);
        if (typeof id !== 'string' || !/^[\w.]{1,50}[+-]?$/.test(id) || !['t', 's', 'x'].includes(f)) return json(res, 400, { ok: false, erro: 'pedido inválido' });
        const alvo = telaDaVez(sala), g = mesas.get(sala), s = seguras.get(sala) || seguras.set(sala, new Map()).get(sala), chave = `${sala}|${dono}|${id}`;
        if (f === 'x') {                // soltar vale sempre, mesmo com a mesa já desligada
          soltos.set(chave, k); const donos = s.get(id);
          if (donos) { donos.delete(dono); if (!donos.size) { s.delete(id); if (alvo) manda(alvo, 'a', { id, f: 'x' }); } }
          return json(res, 200, { ok: true });
        }
        if (!alvo || !g) return json(res, 409, { ok: false, erro: 'A tela do simulador está fechada no PC.' });
        if (g.m.ok === false || (op.permitido && op.permitido() === false)) return json(res, 403, { ok: false, erro: 'Os comandos pelo óculos estão desligados na tela do PC.' });
        const item = g.itens.get(id); if (!item) return json(res, 403, { ok: false, erro: 'Este comando não está na mesa.' });
        if (f === 's' && !item.segura) return json(res, 400, { ok: false, erro: 'este botão não é de segurar' });
        if (f === 't') { registra(item.txt); manda(alvo, 'a', { id, f: 't' }); return json(res, 200, { ok: true }); }
        if (soltos.has(chave) && k <= soltos.get(chave)) return json(res, 200, { ok: true, velho: true });   // renovação que chegou depois do "solta"
        let donos = s.get(id); if (!donos) { donos = new Map(); s.set(id, donos); registra(item.txt); }
        donos.set(dono, Date.now()); manda(alvo, 'a', { id, f: 's' });           // a tela do PC também tem o seu vigia: cada renovação chega lá
        json(res, 200, { ok: true });
      });
      return true;
    }
    return false;
  }

  return {
    tratar, contagem,
    /** fecha as conexões (ao encerrar o simulador) */
    fechar() { if (relogio) clearInterval(relogio); relogio = null; for (const r of [...telas.keys(), ...oculos.keys()]) try { r.end(); } catch (_) { /* já fechou */ } telas.clear(); oculos.clear(); },
  };
}
module.exports = { criarFluxo };
