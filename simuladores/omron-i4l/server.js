'use strict';
/**
 * Robô SCARA Omron i4L: servidor do simulador (HUB de simuladores).
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3000)
 *   SIM_IP         IP deste equipamento na rede virtual SIM-HUB: os SERVIDORES de protocolo escutam aqui
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000)
 *   SIM_SEM_VR=1   desliga a realidade virtual
 *   SIM_SEM_GRAVAR=1  não lê nem grava nada em data/ (testes)
 * Dados do usuário só em data/ (listada em preservarAoAtualizar; "Restaurar original" apaga a pasta).
 *
 * Sem dependências: http + Server-Sent Events (tela ao vivo) + POST /api/comando.
 * O núcleo (src/nucleo.js) roda em passo fixo de 2 ms, sempre, com ou sem tela aberta.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Nucleo } = require('./src/nucleo');
const { ServidorModbus } = require('./src/modbus/servidor');
const { criaEip } = require('./src/eip/fachada');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3480);   // [HUB] 3460 é a tela do KMP 600P: no HUB o i4L usa a 3480 (e a realidade virtual, a 8480)
const IP = process.env.SIM_IP || '0.0.0.0';          // servidores de protocolo escutam AQUI (nunca 0.0.0.0 fixo)
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ_DADOS = path.join(PASTA_DADOS, 'parametros.json');
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
const LAYOUT = 'v2';                                  // mude quando o significado dos dados gravados mudar (migração)

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"

// ---------------------------------------------------------------- dados do usuário (parâmetros gravados)
function lerDados() {
  if (SEM_GRAVAR) return {};
  try {
    const d = JSON.parse(fs.readFileSync(ARQ_DADOS, 'utf8'));
    if (d.__layout !== LAYOUT) { log('dados gravados por uma versão antiga foram descartados'); return {}; }
    delete d.__layout; return d;
  } catch (_) { return {}; }
}
let timerGravar = null;
function gravarDados(obj) {          // com atraso, para não gravar a cada mudança
  if (SEM_GRAVAR) return;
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

// ---------------------------------------------------------------- rede industrial (servidores no IP do equipamento)
const PORTA_MODBUS = Number(process.env.SIM_MODBUS) || 502;
const modbus = new ServidorModbus(nucleo, { porta: PORTA_MODBUS, ip: IP, log });
const eip = criaEip(nucleo, { ip: IP, log });
if (process.env.SEM_REDE !== '1') { modbus.iniciar(); eip.iniciar(); }

// ---------------------------------------------------------------- tela (arquivos estáticos + API)
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.eds': 'application/octet-stream', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8', '.st': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const assinantes = new Set();         // telas abertas recebendo o estado (SSE)

function json(res, cod, obj) { res.writeHead(cod, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }

function atender(req, res) {          // serve as duas portas: a da tela (HTTP) e a da realidade virtual (HTTPS)
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;                   // /api/vr e /api/vr/pose (o celular não comanda nada)
  if (url === '/api/estado') return json(res, 200, nucleo.retrato());
  if (url === '/api/progs') return json(res, 200, nucleo.retratoProgs());
  if (url === '/api/vars') return json(res, 200, nucleo.retratoVars());
  if (url === '/api/monitor') return json(res, 200, nucleo.retratoMonitor());
  if (url === '/api/rede') return json(res, 200, Object.assign(nucleo.retratoRede(), { ip: IP, rede: { modbus: { porta: modbus.porta, clientes: modbus.clientes.size, reqs: modbus.reqs }, eip: { io: nucleo.plc.eip.aberta, entrada: 34, saida: 10 } } }));
  if (url === '/js/gancho.js' && process.env.GANCHO === '1') { res.writeHead(200, { 'Content-Type': MIME['.js'] }); return fs.createReadStream(path.join(__dirname, 'tools', 'gancho.js')).pipe(res); }
  if (url === '/icone.svg' || url.startsWith('/docs/') || url.startsWith('/guia/') || url === '/GUIA.md') {
    const a = path.resolve(__dirname, '.' + url);
    if (a.startsWith(__dirname) && fs.existsSync(a) && !fs.statSync(a).isDirectory()) { res.writeHead(200, { 'Content-Type': MIME[path.extname(a).toLowerCase()] || 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(a).pipe(res); }
  }
  if (url === '/api/eventos') {        // estado ao vivo, 10 vezes por segundo
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(nucleo.retrato())}\n\n`);
    res.write(vr.linhaPoses()); vr.assinante(req);
    assinantes.add(res); req.on('close', () => assinantes.delete(res)); req.on('error', () => assinantes.delete(res));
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
  const arq = path.resolve(PUB, '.' + (url === '/' ? '/index.html' : url));
  if (!arq.startsWith(PUB) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
setInterval(() => {
  if (!assinantes.size) return;
  const msg = `data: ${JSON.stringify(nucleo.retrato())}\n\n`;
  for (const r of assinantes) r.write(msg);
  const v = vr.eventoPoses(); if (v) for (const r of assinantes) r.write(v);   // espelho do óculos, só quando muda
}, 40);                               // 25 quadros por segundo: o braço anda liso na tela

// ---------------------------------------------------------------- realidade virtual no celular (HTTPS na porta da tela + 5000)
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: IP,
  nome: 'Simulador Robo SCARA Omron i4L (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: SEM_GRAVAR,
  desligada: process.env.SIM_SEM_VR === '1',
});

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Robô SCARA Omron i4L pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | IP do equipamento: ${IP}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') {
    require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
  }
});

function encerrar() { log('encerrando'); vr.fechar(); modbus.parar(); eip.parar(); clearTimeout(timerGravar); gravarDados(nucleo.paraGravar()); setTimeout(() => process.exit(0), 500); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
