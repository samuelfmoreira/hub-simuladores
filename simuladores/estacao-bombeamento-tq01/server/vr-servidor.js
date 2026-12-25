'use strict';
/**
 * Realidade virtual no celular: a parte do SERVIDOR, igual para qualquer simulador do HUB.
 * (Saiu do simulador Yaskawa GP25, onde este código vivia dentro do server.js.)
 *
 * O que faz:
 *  1. Abre uma segunda porta, HTTPS, que atende exatamente a mesma tela e a mesma API do simulador.
 *     O giroscópio do celular só funciona em página segura; por isso o celular entra por aqui.
 *     O certificado é próprio (certificado.js), fica guardado em <pastaDados>/vr-certificado.json e é
 *     reaproveitado: o celular aceita o aviso "a conexão não é particular" uma vez só.
 *  2. Responde GET /api/vr: porta, endereços deste PC, celulares ligados. É o que a janela do QR Code lê.
 *  3. Recebe POST /api/vr/pose: a pose da cabeça de cada óculos (para o espelho na tela do PC) e a devolve
 *     no evento "v" da corrente de eventos (SSE). Isso não passa pelo núcleo: o celular não comanda nada.
 *  4. (Só para simulador "tipo A", que simula dentro da página do PC e não no servidor.)
 *     POST /api/vr/estado + GET /api/vr/eventos: a página do PC publica o retrato da simulação e os celulares
 *     recebem. NUNCA FOI USADO NUM SIMULADOR DE VERDADE: está testado só neste módulo.
 *
 * Como ligar no server.js do simulador (exemplo completo em references/servidor.md):
 *
 *   const { criarVR } = require('./src/vr-servidor');
 *   function atender(req, res) {                       // o tratador que já existia, com 1 linha nova no começo
 *     const url = decodeURIComponent((req.url || '/').split('?')[0]);
 *     if (vr.tratar(req, res, url)) return;
 *     ...
 *   }
 *   const vr = criarVR({ atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: IP, nome: 'Simulador X' });
 *   // na corrente SSE da tela:   vr.assinante(req);  res.write(vr.linhaPoses());
 *   // no laço que difunde o estado:   const v = vr.eventoPoses(); if (v) for (const r of assinantes) r.write(v);
 *   // ao encerrar:   vr.fechar();
 */
const https = require('https');
const fs = require('fs');
const path = require('path');
const CERT = require('./certificado');

const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
const txtCurto = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n);
const json = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

/**
 * @param {object} op
 * @param {function} op.atender      tratador HTTP do simulador (req, res): o mesmo usado em http.createServer
 * @param {number}   op.portaTela    porta da tela (HTTP). A porta da realidade virtual é esta + 5000, a menos que op.porta diga outra
 * @param {string}   op.pastaDados   pasta data/ do simulador (onde o certificado fica guardado)
 * @param {function} [op.log]        log(texto)
 * @param {string}   [op.ipSim]      SIM_IP: endereços na mesma faixa dele são marcados como "rede virtual do HUB" e vão para o fim da lista
 * @param {function} [op.aoControlar] aoControlar(sinais): repassa aos celulares o que o teclado, o mouse ou o controle DESTE PC mandou (/api/vr/controle)
 * @param {string}   [op.nome]       nome que aparece no aviso de certificado do celular
 * @param {boolean}  [op.semGravar]  não grava o certificado em disco (testes)
 * @param {boolean}  [op.desligada]  não abre a porta HTTPS (SIM_SEM_VR=1)
 * @param {number}   [op.porta]      porta HTTPS, se não for portaTela + 5000 (SIM_VR_PORT)
 */
function criarVR(op) {
  const log = op.log || (() => {}), PORTA = Number(op.porta) || op.portaTela + 5000, ARQ = path.join(op.pastaDados, 'vr-certificado.json'), IP_SIM = op.ipSim || '0.0.0.0';
  let vr = { ok: false, erro: 'iniciando' }, srv = null, certAtual = null, nVR = 0, posesAnt = '[]';

  // ---------------------------------------------------------------- certificado: reaproveita o guardado; gera outro se venceu ou se o IP do PC mudou
  function certificado() {
    const ips = CERT.ipsDoPc().map((x) => x.ip);
    if (CERT.serve(certAtual, ips)) return certAtual;
    let c = null; try { c = JSON.parse(fs.readFileSync(ARQ, 'utf8')); } catch (_) { /* ainda não existe */ }
    if (!CERT.serve(c, ips)) {
      c = CERT.gerar(ips, 397, op.nome); log(`realidade virtual: certificado HTTPS próprio gerado para ${ips.join(', ') || 'este PC'}`);
      if (!op.semGravar) try { fs.mkdirSync(op.pastaDados, { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify(c)); } catch (e) { log(`não consegui guardar o certificado: ${e.message}`); }
    }
    if (srv && certAtual) try { srv.setSecureContext({ key: c.chave, cert: c.cert }); } catch (_) { /* fica o anterior */ }
    return (certAtual = c);
  }

  // ---------------------------------------------------------------- espelho do óculos: poses das cabeças (valem 3 s)
  const poses = new Map();
  function guardaPose(d) {
    const id = txtCurto(d && d.id, 24); if (!/^[a-z0-9]{4,24}$/i.test(id)) return false;
    if (d.fim) { poses.delete(id); return true; }
    if (!Array.isArray(d.p) || d.p.length !== 3 || !Array.isArray(d.q) || d.q.length !== 4) return false;
    if (poses.size >= 40 && !poses.has(id)) return false;                         // uma sala inteira de óculos, com folga
    poses.set(id, { id, t: Date.now(), p: d.p.map((v) => num(v, -200, 200)), q: d.q.map((v) => num(v, -1, 1)), fov: num(d.fov, 30, 120) || 70, modo: d.modo === 'mono' ? 'mono' : 'vr',
      ponto: txtCurto(d.ponto, 60), comando: ['android', 'ios', 'pc', 'controle'].includes(d.comando) ? d.comando : 'olhar', mascara: !!d.mascara, painel: !!d.painel, menu: !!d.menu, andando: !!d.andando });
    return true;
  }
  function posesVivas() { const agora = Date.now(), l = []; for (const [id, p] of poses) { if (agora - p.t > 3000) poses.delete(id); else { const c = Object.assign({}, p); delete c.t; l.push(c); } } return l; }
  /** linha SSE com as poses de agora (para mandar a quem acabou de assinar a corrente) */
  const linhaPoses = () => `event: v\ndata: ${JSON.stringify(posesVivas())}\n\n`;
  /** linha SSE com as poses SE mudaram desde a última chamada; senão ''. Chame no laço que difunde o estado da tela. */
  function eventoPoses() { const j = JSON.stringify(posesVivas()); if (j === posesAnt) return ''; posesAnt = j; return `event: v\ndata: ${j}\n\n`; }

  // ---------------------------------------------------------------- o que a janela do QR Code precisa
  function estado() {
    let ips = [];
    try { if (vr.ok) certificado();
      const virt = (x) => /sim-?hub|loopback|vethernet|virtualbox|vmware|wsl|hyper-v/i.test(x.placa) || (IP_SIM !== '0.0.0.0' && x.ip.split('.').slice(0, 3).join('.') === IP_SIM.split('.').slice(0, 3).join('.'));
      ips = CERT.ipsDoPc().map((x) => ({ ip: x.ip, placa: x.placa, virtual: virt(x) })).sort((a, b) => a.virtual - b.virtual); } catch (_) { /* sem rede */ }
    return { ok: vr.ok, erro: vr.ok ? '' : vr.erro, porta: PORTA, portaTela: op.portaTela, ips, conectados: nVR, emVR: posesVivas().length };
  }
  /** conta quem assinou a corrente de eventos com ?vr=1 (os celulares). Chame uma vez por assinatura. */
  function assinante(req) { if (!/[?&]vr=1/.test(req.url || '')) return false; nVR++; req.on('close', () => { nVR--; }); return true; }

  // ---------------------------------------------------------------- relé de estado (só para simulador tipo A; ver o cabeçalho)
  const ouvintes = new Set(); let ultEstado = '', relogio = null;
  const local = (req) => { const a = (req.socket && req.socket.remoteAddress) || ''; return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; };
  function ligaRelogio() { if (relogio) return; relogio = setInterval(() => { if (!ouvintes.size) { clearInterval(relogio); relogio = null; return; } const v = eventoPoses(); if (v) for (const r of ouvintes) r.write(v); }, 100); if (relogio.unref) relogio.unref(); }

  // ---------------------------------------------------------------- comando do óculos pelo teclado, mouse ou controle deste PC
  const destePC = (req) => local(req) || CERT.ipsDoPc().some((x) => ((req.socket && req.socket.remoteAddress) || '').replace('::ffff:', '') === x.ip);
  const sinalOk = (id) => typeof id === 'string' && /^[a-z]:?[A-Za-z0-9]{0,24}[+-]?$/.test(id);
  function sinais(d) {
    if (!d || !Array.isArray(d.s) || !Array.isArray(d.n)) return null;
    return { q: num(d.q, 0, 1e15), s: d.s.slice(0, 16).filter((x) => Array.isArray(x) && sinalOk(x[0])).map((x) => [x[0], num(x[1], 0, 1)]), n: d.n.slice(0, 12).filter(sinalOk) };
  }

  /** trata as rotas da realidade virtual; devolve true se a requisição era dela */
  function tratar(req, res, url) {
    if (url === '/api/vr') { json(res, 200, estado()); return true; }
    if (url === '/api/vr/pose' && req.method === 'POST') {
      let corpo = ''; req.on('data', (c) => { corpo += c; if (corpo.length > 2000) req.destroy(); });
      req.on('end', () => { let certo = false; try { certo = guardaPose(JSON.parse(corpo || '{}')); } catch (_) { /* corpo inválido */ } json(res, certo ? 200 : 400, { ok: certo }); });
      return true;
    }
    if (url === '/api/vr/controle' && req.method === 'POST' && op.aoControlar) {
      if (!destePC(req)) { json(res, 403, { ok: false, erro: 'só a tela aberta neste computador comanda o óculos' }); return true; }
      let corpo = ''; req.on('data', (c) => { corpo += c; if (corpo.length > 4000) req.destroy(); });
      req.on('end', () => { let m = null; try { m = sinais(JSON.parse(corpo || '{}')); } catch (_) { /* corpo inválido */ } if (m) op.aoControlar(m); json(res, m ? 200 : 400, { ok: !!m }); });
      return true;
    }
    if (url === '/api/vr/estado' && req.method === 'POST') {                       // tipo A: só a página aberta neste PC pode publicar
      if (!local(req) && !op.estadoDeQualquerLugar) { json(res, 403, { ok: false, erro: 'só a tela aberta neste computador publica o estado' }); return true; }
      let corpo = ''; req.on('data', (c) => { corpo += c; if (corpo.length > 600000) req.destroy(); });
      req.on('end', () => { try { ultEstado = JSON.stringify(JSON.parse(corpo)); } catch (_) { json(res, 400, { ok: false }); return; } const m = `event: e\ndata: ${ultEstado}\n\n`; for (const r of ouvintes) r.write(m); json(res, 200, { ok: true, ouvintes: ouvintes.size }); });
      return true;
    }
    if (url === '/api/vr/eventos') {                                               // tipo A: os celulares assinam aqui
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n'); if (ultEstado) res.write(`event: e\ndata: ${ultEstado}\n\n`); res.write(linhaPoses());
      assinante(req); ouvintes.add(res); req.on('close', () => ouvintes.delete(res)); ligaRelogio();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- a porta HTTPS
  if (op.desligada) vr.erro = 'desligada (SIM_SEM_VR=1)';
  else try {
    const c = certificado();
    srv = https.createServer({ key: c.chave, cert: c.cert }, op.atender);
    srv.on('error', (e) => { vr = { ok: false, erro: e.code === 'EADDRINUSE' ? `a porta ${PORTA} já está em uso neste PC` : e.message }; log(`realidade virtual indisponível: ${vr.erro}`); });
    srv.listen(PORTA, '0.0.0.0', () => { vr = { ok: true }; log(`realidade virtual pronta: no celular, https://<IP deste PC>:${PORTA}/vr.html (use o QR Code do botão "Realidade virtual")`); });
  } catch (e) { vr = { ok: false, erro: e.message }; log(`realidade virtual indisponível: ${e.message}`); }

  return { tratar, assinante, linhaPoses, eventoPoses, estado, posesVivas, porta: PORTA,
    /** o servidor HTTPS (para ligar WebSocket nele: servidor().on('upgrade', ...)); null se a realidade virtual está desligada */
    servidor: () => srv,
    fechar() { if (relogio) clearInterval(relogio); for (const r of ouvintes) try { r.end(); } catch (_) { /* já fechou */ } if (srv) try { srv.close(); } catch (_) { /* já fechado */ } } };
}

module.exports = { criarVR };
