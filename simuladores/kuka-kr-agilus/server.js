'use strict';
/**
 * Robô KUKA KR AGILUS + smartPAD: servidor do simulador (padrão do HUB de simuladores).
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3300)
 *   SIM_IP         IP do robô na rede virtual SIM-HUB: o adapter EtherNet/IP e o servidor Modbus TCP escutam AQUI
 *   SIM_MODBUS     porta do Modbus TCP (502; sem IP próprio o HUB manda 5020)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000 -> 8300)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 * Dados do usuário só em data/ ("Restaurar original" apaga a pasta).
 *
 * Sem dependências: http + Server-Sent Events + POST /api/comando.
 * Realidade virtual (src/vr-servidor.js): a mesma tela e a mesma API por HTTPS numa segunda porta, para o celular
 * entregar o giroscópio. O celular só observa: a pose da cabeça não passa pelo núcleo.
 * O núcleo (src/nucleo.js) roda em passo fixo de 2 ms, sempre, com ou sem tela aberta.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Nucleo } = require('./src/nucleo');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3300);
const IP = process.env.SIM_IP || '0.0.0.0';          // servidores de protocolo escutam AQUI (nunca 0.0.0.0 fixo)
const PORTA_MODBUS = Number(process.env.SIM_MODBUS) || 502;
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ_DADOS = path.join(PASTA_DADOS, 'robo.json');
const LAYOUT = 'v1';                                  // mude quando o significado dos dados gravados mudar (migração)

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"

// ---------------------------------------------------------------- dados do usuário (parâmetros gravados)
function lerDados() {
  try {
    const d = JSON.parse(fs.readFileSync(ARQ_DADOS, 'utf8'));
    if (d.__layout !== LAYOUT) { log('dados gravados por uma versão antiga foram descartados'); return {}; }
    delete d.__layout; return d;
  } catch (_) { return {}; }
}
let timerGravar = null;
function gravarDados(obj) {          // com atraso, para não gravar a cada mudança
  if (process.env.SIM_SEM_GRAVAR === '1') return;   // testes automáticos não mexem nos dados do usuário
  clearTimeout(timerGravar);
  timerGravar = setTimeout(() => {
    try {
      fs.mkdirSync(PASTA_DADOS, { recursive: true });       // recria a pasta depois de "Restaurar original"
      fs.writeFileSync(ARQ_DADOS, JSON.stringify(Object.assign({ __layout: LAYOUT }, obj), null, 1));
    } catch (e) { log(`não consegui gravar os dados: ${e.message}`); }
  }, 400);
}

// ---------------------------------------------------------------- núcleo da simulação
const nucleo = new Nucleo({ salvos: lerDados(), aoGravar: gravarDados, log });
const PASSO = 0.002;                  // 2 ms
let ultimo = process.hrtime.bigint();
setInterval(() => {
  const agora = process.hrtime.bigint();
  let dt = Number(agora - ultimo) / 1e9; ultimo = agora;
  dt = Math.min(dt, 0.1);             // o PC travou: não "pula" a física
  for (let t = 0; t < dt; t += PASSO) nucleo.passo(PASSO);
}, 10);

// ---------------------------------------------------------------- rede industrial: EtherNet/IP (adapter) + Modbus TCP (servidor)
const { Rede } = require('./src/rede');
const rede = new Rede(nucleo, { ip: IP, portaModbus: PORTA_MODBUS, log });
if (process.env.SIM_SEM_REDE !== '1') rede.iniciar();

// ---------------------------------------------------------------- tela (arquivos estáticos + API)
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.eds': 'application/octet-stream', '.st': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream', '.woff2': 'font/woff2' };
const assinantes = new Set();         // telas abertas recebendo o estado (SSE)

function json(res, cod, obj) { res.writeHead(cod, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }

function atender(req, res) {            // o mesmo tratador serve a porta da tela (HTTP) e a da realidade virtual (HTTPS)
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;            // /api/vr e /api/vr/pose (o celular só observa)
  if (url === '/api/estado') return json(res, 200, nucleo.retrato());
  if (url === '/api/rastro') return json(res, 200, { ver: nucleo.cel.rastroVer, pts: nucleo.cel.rastro });
  if (url === '/api/eventos') {        // estado ao vivo: "r" (rápido, 30 vezes por segundo) e "l" (lento, só quando muda)
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(`event: l\ndata: ${JSON.stringify(nucleo.lento())}\n\n`);
    res.write(`event: r\ndata: ${JSON.stringify(nucleo.rapido())}\n\n`);
    res.write(vr.linhaPoses()); vr.assinante(req);  // espelho do óculos: poses de agora; conta o celular ligado
    assinantes.add(res); req.on('close', () => assinantes.delete(res));
    return;
  }
  if (url === '/api/comando' && req.method === 'POST') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; if (corpo.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { json(res, 200, nucleo.comando(JSON.parse(corpo || '{}'))); }
      catch (e) { json(res, 400, { ok: false, erro: e.message }); }
    });
    return;
  }
  // arquivos estáticos (só dentro de public/)
  const DOCS = path.join(__dirname, 'docs');
  const arq = url.startsWith('/docs/') ? path.resolve(DOCS, '.' + url.slice(5)) : path.resolve(PUB, '.' + (url === '/' ? '/index.html' : url));
  if (!(arq.startsWith(PUB) || arq.startsWith(DOCS)) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
setInterval(() => {
  if (!assinantes.size) return;
  const msg = `event: r\ndata: ${JSON.stringify(nucleo.rapido())}\n\n`;
  for (const r of assinantes) r.write(msg);
  const v = vr.eventoPoses(); if (v) for (const r of assinantes) r.write(v);   // poses dos óculos, só quando mudaram
}, 33);
let lentoAnt = '';
setInterval(() => {                    // programas, mensagens, dados: só reenvia quando algo mudou
  if (!assinantes.size) { lentoAnt = ''; return; }
  const j = JSON.stringify(nucleo.lento());
  if (j === lentoAnt) return; lentoAnt = j;
  for (const r of assinantes) r.write(`event: l\ndata: ${j}\n\n`);
}, 150);

// ---------------------------------------------------------------- realidade virtual no celular (porta HTTPS = porta da tela + 5000)
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: IP,
  nome: 'Simulador KUKA KR AGILUS (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === '1',
  desligada: process.env.SIM_SEM_VR === '1',
});

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Robô KUKA KR AGILUS pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | IP do robô na rede: ${IP}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') {
    require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
  }
});

function encerrar() { log('encerrando'); rede.parar(); vr.fechar(); clearTimeout(timerGravar); gravarDados(nucleo.paraGravar()); setTimeout(() => process.exit(0), 500); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
