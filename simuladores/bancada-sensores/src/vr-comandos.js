'use strict';
/**
 * Realidade virtual: comandos do óculos para a bancada aberta no PC.
 *
 * Este simulador roda a simulação dentro da página do PC (não no servidor). Por isso o comando que sai do óculos
 * não vai direto para um núcleo aqui: ele é repassado à tela do PC, que o executa como se o aluno tivesse clicado,
 * e a resposta (por exemplo "ligue a fonte primeiro") volta para o óculos.
 *
 *   celular  ── POST /api/vr/comando {id, c} ──►  servidor confere a lista  ── evento "c" ──►  tela do PC executa
 *   celular  ◄── { ok, msg } ─────────────────  servidor espera a resposta ◄── POST /api/vr/resposta ── tela do PC
 *
 * Segurança (a pessoa de óculos não vê o entorno, e o comando mexe na aula do professor):
 *  - só passam os comandos de operar a bancada: botoeiras B1/B2 (toque), disjuntor Q1, ajuste do sensor (sensibilidade,
 *    alcance, corte, chave L/D), Teach e teclas do amplificador. Nada de fios, programa, instalar, apagar ou zerar;
 *  - o professor desliga tudo na janela do QR Code (chave "pode comandar"); a tela do PC confere de novo antes de executar;
 *  - no máximo 12 comandos por segundo por óculos;
 *  - a tela do PC (que escuta em /api/vr/comandos e manda a chave e a resposta) só é aceita vinda deste computador.
 *
 * Também leva à tela do PC as poses dos óculos (evento "v"), para o espelho.
 */
const json = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const inteiro = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

/** Confere um comando vindo do óculos. Devolve o comando limpo (só os campos conhecidos) ou null. */
function conferir(c) {
  if (!c || typeof c !== 'object') return null;
  switch (c.cmd) {
    case 'botao': return ['b1', 'b2'].includes(c.b) ? { cmd: 'botao', b: c.b, toque: true } : null;
    case 'fonte': return typeof c.ligada === 'boolean' ? { cmd: 'fonte', ligada: c.ligada } : null;
    case 'ajuste':
      if (!inteiro(c.est, 1, 4)) return null;
      if (c.campo === 'modo') return ['L', 'D'].includes(c.valor) ? { cmd: 'ajuste', est: c.est, campo: 'modo', valor: c.valor } : null;
      if (['trim', 'cap'].includes(c.campo)) return typeof c.valor === 'number' && c.valor >= 0 && c.valor <= 1 ? { cmd: 'ajuste', est: c.est, campo: c.campo, valor: c.valor } : null;
      if (c.campo === 'dset') return typeof c.valor === 'number' && c.valor >= 0 && c.valor <= 5000 ? { cmd: 'ajuste', est: c.est, campo: 'dset', valor: c.valor } : null;
      return null;
    case 'teach': return inteiro(c.est, 1, 4) ? { cmd: 'teach', est: c.est } : null;
    case 'tecla': return inteiro(c.est, 1, 4) && ['TUNE', 'UP', 'DOWN', 'LD', 'MODE'].includes(c.tecla) ? { cmd: 'tecla', est: c.est, tecla: c.tecla } : null;
    default: return null;
  }
}

/**
 * @param {object} op
 * @param {function} op.proprio   (req) => true se a requisição veio deste computador
 * @param {object}   op.vr        o objeto de criarVR (usa posesVivas)
 * @param {function} [op.log]
 */
function criarComandosVR(op) {
  const log = op.log || (() => {}), telas = new Set(), espera = new Map(), ritmo = new Map();
  let permitido = true, n = 0, posesAnt = '[]';
  const enviar = (txt) => { for (const r of telas) r.write(txt); };
  // poses para o espelho, só quando mudam (a tela do PC não assina a corrente dos celulares, que leva o estado inteiro)
  const relogio = setInterval(() => { if (!telas.size) return; const j = JSON.stringify(op.vr.posesVivas()); if (j !== posesAnt) { posesAnt = j; enviar(`event: v\ndata: ${j}\n\n`); } }, 100);
  if (relogio.unref) relogio.unref();
  const corpo = (req, max, fim) => { let t = ''; req.on('data', (c) => { t += c; if (t.length > max) req.destroy(); }); req.on('end', () => { let d = null; try { d = JSON.parse(t || '{}'); } catch (_) { /* inválido */ } fim(d); }); };

  function tratar(req, res, url) {
    if (url === '/api/vr/comandos') {                                              // a tela do PC escuta aqui
      if (!op.proprio(req)) { json(res, 403, { ok: false }); return true; }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`retry: 2000\n\nevent: v\ndata: ${JSON.stringify(op.vr.posesVivas())}\n\n`); telas.add(res); req.on('close', () => telas.delete(res)); return true;
    }
    if (url === '/api/vr/permitir' && req.method === 'POST') {                     // a chave da janela do QR Code
      if (!op.proprio(req)) { json(res, 403, { ok: false }); return true; }
      corpo(req, 200, (d) => { if (d && typeof d.on === 'boolean') { if (d.on !== permitido) log(`realidade virtual: comandos pelo óculos ${d.on ? 'liberados' : 'desligados'} pelo professor`); permitido = d.on; } json(res, 200, { ok: true, permitido }); });
      return true;
    }
    if (url === '/api/vr/resposta' && req.method === 'POST') {
      if (!op.proprio(req)) { json(res, 403, { ok: false }); return true; }
      corpo(req, 4000, (d) => { const p = d && espera.get(d.n); if (p) { espera.delete(d.n); clearTimeout(p.t); json(p.res, 200, { ok: d.ok !== false, msg: String(d.msg || '').slice(0, 300) }); } json(res, 200, { ok: !!p }); });
      return true;
    }
    if (url === '/api/vr/comando' && req.method === 'POST') {                       // o óculos manda
      corpo(req, 2000, (d) => {
        const id = String((d && d.id) || ''); if (!/^[a-z0-9]{4,24}$/i.test(id)) return json(res, 400, { ok: false, msg: 'óculos sem identificação' });
        const c = conferir(d.c); if (!c) return json(res, 400, { ok: false, msg: 'comando que o óculos não pode dar' });
        if (!permitido) return json(res, 403, { ok: false, msg: 'O professor desligou os comandos pelo óculos. Você continua vendo tudo.' });
        if (!telas.size) return json(res, 503, { ok: false, msg: 'A tela do simulador não está aberta no PC.' });
        const agora = Date.now(), r = (ritmo.get(id) || []).filter((t) => agora - t < 1000); if (r.length >= 12) return json(res, 429, { ok: false, msg: 'devagar: comandos demais em um segundo' }); r.push(agora); ritmo.set(id, r);
        const k = ++n; espera.set(k, { res, t: setTimeout(() => { espera.delete(k); json(res, 504, { ok: false, msg: 'A tela do PC não respondeu.' }); }, 2500) });
        enviar(`event: c\ndata: ${JSON.stringify({ n: k, id, c })}\n\n`);
      });
      return true;
    }
    return false;
  }
  return { tratar, conferir, permitido: () => permitido, telas: () => telas.size, fechar() { clearInterval(relogio); for (const r of telas) try { r.end(); } catch (_) { /* já fechou */ } } };
}

module.exports = { criarComandosVR, conferir };
