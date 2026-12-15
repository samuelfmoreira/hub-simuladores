'use strict';
/**
 * Realidade virtual da Bancada CFW500: PAREAMENTO entre a tela do PC e o celular no óculos.
 *
 * Por que existe: nesta bancada a simulação roda dentro do navegador (não no servidor), e cada aba tem a sua
 * bancada. Para o óculos abrir a MESMA bancada que o aluno montou no PC, a tela do PC publica a montagem aqui e o
 * celular a recebe. Depois, o que se faz de um lado (apertar botão, girar chave, tecla da HMI, abrir o motor) vai
 * para o outro como um comando curto, e cada lado aplica na sua própria simulação.
 *
 * O servidor só repassa: não guarda bancada em disco e não entende o que passa. Cada par PC + óculos usa uma "sala",
 * que é um código sorteado pela tela do PC e que viaja dentro do QR Code. Quem não tem o código não entra na sala.
 *
 * Rotas (todas atendidas nas duas portas, HTTP da tela e HTTPS da realidade virtual):
 *   GET  /api/vr/par/eventos?s=<sala>&lado=pc|vr&id=<id>[&vr=1]   corrente de eventos (SSE)
 *        eventos:  b = montagem publicada pelo PC (só para o lado vr; quem entra recebe a última)
 *                  c = comandos vindos do outro lado: { de, lado, c: [...] }
 *                  n = quem está na sala: { pc, vr, entrou }  (o PC publica a montagem de novo quando um óculos entra)
 *                  v = poses das cabeças desta sala (só para o lado pc; é o espelho do óculos)
 *   POST /api/vr/par/estado?s=<sala>&id=<id>     a tela do PC publica a montagem (JSON, até 600 kB)
 *   POST /api/vr/par/cmd?s=<sala>&id=<id>&lado=pc|vr   comandos: { c: [...] } (até 30 kB), repassados a todos os outros da sala
 *
 * As poses continuam entrando por /api/vr/pose (módulo vr-servidor.js). O id de cada óculos começa pelo código da
 * sala, e é assim que este módulo separa as poses de cada bancada.
 */
const SALA = /^[A-Za-z0-9]{6,16}$/, ID = /^[A-Za-z0-9]{4,24}$/;
const json = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

/**
 * @param {object} op
 * @param {object} op.vr   o módulo criado por criarVR (usa posesVivas e assinante)
 * @param {function} [op.log]
 */
function criarPar(op) {
  const vr = op.vr, log = op.log || (() => {});
  const salas = new Map();                       // código -> { ouvintes: Set<{res, lado, id}>, estado: string, t: ms, poses: string }
  const sala = (s, cria) => { let x = salas.get(s); if (!x && cria) { if (salas.size >= 80) faxina(true); x = { ouvintes: new Set(), estado: '', t: Date.now(), poses: '[]' }; salas.set(s, x); } if (x) x.t = Date.now(); return x; };
  const conta = (x) => { let pc = 0, v = 0; for (const o of x.ouvintes) if (o.lado === 'pc') pc++; else v++; return { pc, vr: v }; };
  const manda = (x, nome, dados, filtro) => { const m = `event: ${nome}\ndata: ${typeof dados === 'string' ? dados : JSON.stringify(dados)}\n\n`; let n = 0; for (const o of x.ouvintes) if (!filtro || filtro(o)) { try { o.res.write(m); n++; } catch (_) { /* já fechou */ } } return n; };
  function faxina(forca) { const agora = Date.now(); for (const [s, x] of salas) if (!x.ouvintes.size && (forca || agora - x.t > 30 * 60000)) salas.delete(s); }
  const corpo = (req, max, fim) => { let b = '', estourou = false; req.on('data', (c) => { b += c; if (b.length > max) { estourou = true; req.destroy(); } }); req.on('end', () => { if (!estourou) fim(b); }); };
  const param = (req) => { const q = {}; const i = (req.url || '').indexOf('?'); if (i >= 0) for (const p of req.url.slice(i + 1).split('&')) { const k = p.split('='); q[k[0]] = decodeURIComponent(k[1] || ''); } return q; };

  // poses de cada sala para a tela do PC (o espelho), só quando mudam; e uma linha de vida para a ligação não cair
  let nRel = 0;
  const relogio = setInterval(() => {
    nRel++; if (!salas.size) return;
    const vivas = vr ? vr.posesVivas() : [];
    for (const [s, x] of salas) {
      if (!x.ouvintes.size) continue;
      const minhas = JSON.stringify(vivas.filter((p) => p.id.startsWith(s)));
      if (minhas !== x.poses) { x.poses = minhas; manda(x, 'v', minhas, (o) => o.lado === 'pc'); }
      if (nRel % 150 === 0) for (const o of x.ouvintes) { try { o.res.write(': vivo\n\n'); } catch (_) { /* já fechou */ } }
    }
    if (nRel % 600 === 0) faxina(false);
  }, 100);
  if (relogio.unref) relogio.unref();

  /** trata as rotas do pareamento; devolve true se a requisição era dele */
  function tratar(req, res, url) {
    if (!url.startsWith('/api/vr/par/')) return false;
    const q = param(req), s = q.s || '', id = q.id || '', lado = q.lado === 'pc' ? 'pc' : 'vr';
    if (!SALA.test(s) || !ID.test(id)) { json(res, 400, { ok: false, erro: 'código da bancada inválido' }); return true; }
    if (url === '/api/vr/par/eventos') {
      const x = sala(s, true), eu = { res, lado, id };
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n');
      if (lado === 'vr') { if (vr) vr.assinante(req); if (x.estado) res.write(`event: b\ndata: ${x.estado}\n\n`); }
      else res.write(`event: v\ndata: ${x.poses}\n\n`);
      x.ouvintes.add(eu);
      manda(x, 'n', Object.assign(conta(x), { entrou: lado === 'vr' ? id : '' }));
      req.on('close', () => { x.ouvintes.delete(eu); manda(x, 'n', Object.assign(conta(x), { entrou: '', saiu: lado === 'vr' ? id : '' })); });
      return true;
    }
    if (url === '/api/vr/par/estado' && req.method === 'POST') {
      corpo(req, 600000, (b) => { let t; try { t = JSON.stringify(JSON.parse(b)); } catch (_) { return json(res, 400, { ok: false }); }
        const x = sala(s, true); x.estado = t; const n = manda(x, 'b', t, (o) => o.lado === 'vr'); json(res, 200, { ok: true, oculos: n }); });
      return true;
    }
    if (url === '/api/vr/par/cmd' && req.method === 'POST') {
      corpo(req, 30000, (b) => { let d; try { d = JSON.parse(b); } catch (_) { return json(res, 400, { ok: false }); }
        if (!d || !Array.isArray(d.c) || d.c.length > 200) return json(res, 400, { ok: false });
        const x = sala(s, false); if (!x) return json(res, 404, { ok: false, erro: 'bancada não encontrada' });
        const n = manda(x, 'c', { de: id, lado, c: d.c }, (o) => o.id !== id); json(res, 200, { ok: true, entregue: n }); });
      return true;
    }
    json(res, 404, { ok: false }); return true;
  }
  return { tratar, salas: () => salas.size,
    fechar() { clearInterval(relogio); for (const x of salas.values()) for (const o of x.ouvintes) { try { o.res.end(); } catch (_) { /* já fechou */ } } salas.clear(); void log; } };
}

module.exports = { criarPar };
