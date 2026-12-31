'use strict';
/* Entrega a tela do laboratório. Tudo roda no navegador do aluno: o servidor não guarda nada e não tem dependências.
 * Opcional: leitura de imagem de diagrama por IA. Só liga se houver uma chave da API da Anthropic em ANTHROPIC_API_KEY ou em data/ia.json ({"chave": "..."}). */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORTA = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3500), TELA = path.join(__dirname, 'laboratorio.html'), ICONE = path.join(__dirname, 'icone.svg');
const log = (m) => console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${m}`);
// ---------------------------------------------------------------- leitura de imagem com IA (desligada sem chave)
const iaConf = () => { try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'ia.json'), 'utf8')); return { chave: String(j.chave || ''), modelo: String(j.modelo || ''), porHora: Number(j.porHora) || 0 }; } catch (e) { return { chave: '' }; } }, IA = () => { const c = iaConf(); return { chave: process.env.ANTHROPIC_API_KEY || c.chave, modelo: process.env.IA_MODELO || c.modelo || 'claude-sonnet-5-6', porHora: c.porHora || 30 }; };
let pedido = null; const pedidoIA = () => { if (!pedido) { global.SIM = global.SIM || {}; const P = path.join(__dirname, 'public'); for (const f of ['malha', 'maquina', 'motordemo', 'params', 'hmi', 'cfw500', 'ssw05', 'componentes', 'seguranca', 'forca', 'osciloscopio', 'instrumentos', 'ajustes', 'clp', 'extras', 'bancada', 'defeitos', 'interface', 'analogico']) require(path.join(P, 'core', f + '.js')); require(path.join(P, 'js', 'diagrama.js')); require(path.join(P, 'core', 'projeto.js')); require(path.join(P, 'core', 'leitor.js')); pedido = global.SIM.LER.pedido(); } return pedido; };
const usos = []; function rotaIA(req, res) {
  const manda = (n, o) => { res.writeHead(n, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); }, c = IA(); if (req.method === 'GET') return manda(200, { ativa: !!c.chave }); if (req.method !== 'POST') return manda(405, { erro: 'método não aceito' }); if (!c.chave) return manda(503, { erro: 'a leitura com IA está desligada neste servidor' });
  if (!/^image\/jpeg/.test(req.headers['content-type'] || '') || (req.headers.origin && req.headers.origin.replace(/^https?:\/\//, '') !== req.headers.host)) return manda(403, { erro: 'pedido recusado' }); const t0 = Date.now(); while (usos.length && usos[0] < t0 - 36e5) usos.shift(); if (usos.length >= c.porHora) return manda(429, { erro: `limite de ${c.porHora} leituras por hora atingido` });
  const P = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > 6e6) { manda(413, { erro: 'imagem grande demais' }); req.destroy(); } else P.push(d); }); req.on('end', () => {
    if (n > 6e6) return; usos.push(t0); let corpo; try { corpo = JSON.stringify({ model: c.modelo, max_tokens: 8000, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.concat(P).toString('base64') } }, { type: 'text', text: pedidoIA() + '\nLeia o diagrama da imagem.' }] }] }); } catch (e) { log('leitura com IA: ' + e.message); return manda(500, { erro: 'não consegui montar o pedido' }); }
    const q = require('https').request({ hostname: 'api.anthropic.com', path: '/v1/messages', method: 'POST', timeout: 180000, headers: { 'content-type': 'application/json', 'x-api-key': c.chave, 'anthropic-version': '2023-06-01', 'content-length': Buffer.byteLength(corpo) } }, (r) => { const R = []; r.on('data', (d) => R.push(d)); r.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(R).toString()); } catch (e) { /* resposta ilegível */ } const t = j && Array.isArray(j.content) && j.content.filter((x) => x.type === 'text').map((x) => x.text).join(''); if (r.statusCode === 200 && t) return manda(200, { texto: t }); log(`leitura com IA: resposta ${r.statusCode} ${j && j.error ? j.error.type : ''}`); manda(502, { erro: r.statusCode === 401 ? 'a chave da IA não foi aceita' : r.statusCode === 429 ? 'limite de uso da IA atingido' : 'a IA não respondeu' }); }); });
    q.on('timeout', () => q.destroy(new Error('tempo esgotado'))); q.on('error', (e) => { log('leitura com IA: ' + e.message); if (!res.headersSent) manda(502, { erro: 'sem acesso à IA. Confira a internet deste computador' }); }); q.end(corpo); });
}
// ---------------------------------------------------------------- arquivos soltos da pasta public/ (a página do celular, vr.html, usa os mesmos scripts da bancada; as plantas dos processos ficam em public/cenas/). Vão comprimidos: no Wi-Fi da escola faz diferença
const zlib = require('zlib'), PUB = path.join(__dirname, 'public'), TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', jpg: 'image/jpeg', woff2: 'font/woff2' }, zip = new Map();
function arquivo(req, res, url) {
  const f = path.normalize(path.join(PUB, url)), ext = path.extname(f).slice(1); if (!f.startsWith(PUB + path.sep) || !TIPOS[ext]) return false; let st; try { st = fs.statSync(f); } catch (e) { return false; } if (!st.isFile()) return false;
  const tag = `"${st.size}-${Math.round(st.mtimeMs)}"`, cab = { 'Content-Type': TIPOS[ext], 'Cache-Control': 'no-cache', ETag: tag }; if (req.headers['if-none-match'] === tag) { res.writeHead(304, cab); res.end(); return true; }
  if (!/^(html|js|css|svg)$/.test(ext) || !/gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, cab); fs.createReadStream(f).pipe(res); return true; }
  const manda = (b) => { res.writeHead(200, { ...cab, 'Content-Encoding': 'gzip', 'Content-Length': b.length }); res.end(b); }, z = zip.get(f); if (z && z.tag === tag) { manda(z.b); return true; }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(500); return res.end(); } zlib.gzip(b, { level: 6 }, (e2, q) => { if (e2) { res.writeHead(200, cab); return res.end(b); } zip.set(f, { tag, b: q }); manda(q); }); }); return true;
}
let vr = null, par = null, fluxo = null; const atender = (req, res) => {
  let url = '/'; try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { /* endereço malformado */ }
  if (fluxo && fluxo.tratar(req, res, url)) return;                              // núcleo da realidade virtual do HUB (pasta vr-nucleo/): teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if ((par && par.tratar(req, res, url)) || (vr && vr.tratar(req, res, url))) return;   // /api/vr/par/... (pareamento PC + óculos), /api/vr e /api/vr/pose
  if (url === '/' || url === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(TELA).pipe(res); }
  if (url === '/icone.svg') { res.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return fs.createReadStream(ICONE).pipe(res); }
  if (url === '/api/ler-diagrama') return rotaIA(req, res);
  if (req.method === 'GET' && arquivo(req, res, url)) return;
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('não encontrado');
};
// ---------------------------------------------------------------- realidade virtual: a página do celular (vr.html) e a mesma tela por HTTPS (o celular e o Quest só entregam os sensores a página segura)
const criaVR = () => { try { vr = require('./src/vr-servidor').criarVR({ porta: Number(process.env.SIM_VR_PORT) || PORTA + 5000, portaTela: PORTA, pastaDados: path.join(__dirname, 'data'), atender, log, nome: 'Laboratorio de Comandos e Acionamentos (HUB de Simuladores)', desligada: process.env.SIM_SEM_VR === '1' }); 
  par = require('./src/vr-par').criarPar({ vr, log }); fluxo = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (e) { return []; } } });
} catch (e) { log('realidade virtual indisponível: ' + e.message); } };
http.createServer(atender).on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA} já está em uso` : e.message); process.exit(1); })
  .listen(PORTA, '0.0.0.0', () => {
    log(`Laboratório de Comandos e Acionamentos pronto: http://localhost:${PORTA}`); criaVR();
    for (const l of Object.values(os.networkInterfaces()).flat()) if (l && l.family === 'IPv4' && !l.internal) log(`Na rede: http://${l.address}:${PORTA}`);
    if (process.env.OPEN_BROWSER === '1' && !process.env.HUB && process.platform === 'win32') require('child_process').exec(`start "" http://localhost:${PORTA}`);
  });
const fim = () => { for (const q of [fluxo, par, vr]) { try { if (q && q.fechar) q.fechar(); } catch (e) { /* já fechou */ } } process.exit(0); }; process.on('SIGTERM', fim); process.on('SIGINT', fim);
