/* =============================================================================
 *  SIMULADOR SCA06 + ECO5 (EtherNet/IP adapter) — servidor principal
 *  ---------------------------------------------------------------------------
 *  node server.js            → http://localhost:3060  (bancada 3D + painéis)
 *
 *  Processos internos:
 *    1. "Firmware" do drive  (public/core/sca06-core.js)   — ciclo de 5 ms
 *    2. Adapter EtherNet/IP  (src/enip/adapter.js)         — TCP 44818, UDP 2222, UDP 44818
 *    3. Modbus TCP (2 conexões, ECO5)  (src/modbus/server.js) — TCP 502 (ou 5020)
 *    4. Servidor WEB do acessório  (/webserver)            — [ETH cap. 10]
 *    5. Scanner didático (mestre virtual)                  — fala EtherNet/IP real com o adapter
 *    6. HTTP + WebSocket para a interface 3D
 *    7. Realidade virtual no celular (src/vr-servidor.js)  — HTTPS na porta da tela + 5000 (3060 → 8060)
 *
 *  Variáveis de ambiente: SIM_HTTP_PORT, SIM_IP, SIM_MODBUS (HUB); SIM_VR_PORT (porta HTTPS da realidade virtual),
 *  SIM_SEM_VR=1 (não abre a realidade virtual) e SIM_SEM_GRAVAR=1 (testes: não grava nada em data/).
 * ===========================================================================*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const Core = require('./public/core/sca06-core.js');
const { EnipAdapter } = require('./src/enip/adapter');
const { VirtualScanner } = require('./src/enip/scanner');
const { ModbusServer } = require('./src/modbus/server');
const webserver = require('./src/web/drive-webserver');
const { IHMServo } = require('./src/ihm/ihm-servo');
const { ClpDemoIHM } = require('./src/ihm/clp-demo-ihm');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

const ROOT = __dirname;
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
// [HUB] quando iniciado pelo HUB, as variáveis de ambiente têm prioridade sobre o config.json
if (process.env.SIM_HTTP_PORT) cfg.httpPort = Number(process.env.SIM_HTTP_PORT);
if (process.env.SIM_IP) cfg.enip.bindAddress = process.env.SIM_IP;
if (process.env.SIM_IP && process.env.SIM_IP !== '0.0.0.0') cfg.enip.hostIp = process.env.SIM_IP;   // IP informado no ListIdentity (Scan do CODESYS)
if (process.env.SIM_MODBUS) cfg.modbus.port = Number(process.env.SIM_MODBUS);
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
if (SEM_GRAVAR) cfg.persistParams = false;
const PASTA_DADOS = path.join(ROOT, 'data'), EEPROM = path.join(PASTA_DADOS, 'eeprom.json');

// ------------------------------------------------------------------ "EEPROM"
let saved = {};
if (cfg.persistParams && fs.existsSync(EEPROM)) { try { saved = JSON.parse(fs.readFileSync(EEPROM, 'utf8')); } catch (_) { } }
// Firmware V2.1X: P01100…P01113 eram do aplicativo ladder DISCO_POS (versões anteriores do simulador) e agora
// são os ciclos da Função Posicionador. Valores gravados pela versão antiga são descartados uma vez.
const LAYOUT = 'fp-v2.1x';
if (saved.__layout !== LAYOUT) { for (let n = 1100; n <= 1113; n++) delete saved[n]; }
delete saved.__layout;
let persistTimer = null;
const persist = (obj) => {
  if (!cfg.persistParams) return;
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => { fs.mkdirSync(path.dirname(EEPROM), { recursive: true }); fs.writeFileSync(EEPROM, JSON.stringify(Object.assign({ __layout: LAYOUT }, obj), null, 1)); }, 400);
};

// ------------------------------------------------------------------ eventos p/ interface
const logBuf = [];
const pushLog = (e) => { logBuf.push(e); if (logBuf.length > 400) logBuf.shift(); };

const drive = new Core.SCA06Drive({ saved, onPersist: persist, onLog: (e) => pushLog({ t: Date.now(), dir: 'drv', proto: 'SCA06', summary: e.msg, level: e.level }) });
const adapter = new EnipAdapter(drive, cfg.enip);
adapter.on('log', (e) => pushLog(e));
adapter.on('info', (m) => { pushLog({ t: Date.now(), dir: 'info', proto: 'ENIP', summary: m }); console.log('[ENIP]', m); });
adapter.on('warn', (m) => console.warn('[ENIP]', m));
adapter.on('error', (e) => { console.error(`\n[ENIP] ERRO: ${e.message}`); if (e.code === 'EADDRINUSE') console.error('       Outra aplicação já usa a porta 44818/2222 (outro simulador? RSLinx?). Feche-a e tente de novo.\n'); });
adapter.start();

const scanner = new VirtualScanner();

// ------------------------------------------------------------------ IHM do painel (cliente Modbus TCP do CLP)
const ihm = new IHMServo();
ihm.on('log', (msg) => pushLog({ t: Date.now(), dir: 'ihm', proto: 'IHM', summary: msg }));
const hostDrive = () => (cfg.enip.bindAddress !== '0.0.0.0' ? cfg.enip.bindAddress : '127.0.0.1');
const clpDemo = new ClpDemoIHM({ hostAdapter: hostDrive, portaAdapter: cfg.enip.tcpPort });
clpDemo.on('log', (msg) => pushLog({ t: Date.now(), dir: 'ihm', proto: 'CLP demo', summary: msg }));
async function ihmOp(m) {
  switch (m.op) {
    case 'info': return { ok: true, info: ihm.info() };
    case 'cfg': ihm.configurar(m.cfg || {}); return { ok: true, info: ihm.info() };
    case 'padrao': ihm.padrao(); return { ok: true, info: ihm.info() };
    case 'ligar': ihm.iniciar(); return { ok: true };
    case 'desligar': ihm.parar(); return { ok: true };
    case 'cmd': return ihm.comando(m.tag, m.valor);          // m.id é o número da requisição
    case 'demo': {
      if (!m.ligar) { await clpDemo.desligar(); return { ok: true }; }
      const r = await clpDemo.ligar();
      if (r.ok) { ihm.configurar({ ...ihm.cfg, ip: r.host || '127.0.0.1', porta: r.porta, unitId: 1 }); ihm.iniciar(); }
      return Object.assign(r, { info: ihm.info() });
    }
    default: return { erro: 'operação desconhecida' };
  }
}
scanner.on('log', (e) => pushLog(e));

let modbus = null;
function startModbus(port, isFallback) {
  modbus = new ModbusServer(drive, { port, bind: cfg.enip.bindAddress, maxConnections: cfg.modbus.maxConnections, online: () => adapter.online() });   // [HUB] Modbus no mesmo IP do adapter
  modbus.on('log', (e) => pushLog({ t: Date.now(), ...e }));
  modbus.on('listening', (p) => console.log(`[MBTCP] Modbus TCP ouvindo na porta ${p}${isFallback ? ' (porta 502 indisponível; rode como administrador para usar 502)' : ''}`));
  modbus.on('error', (e) => { if (!isFallback && (e.code === 'EACCES' || e.code === 'EADDRINUSE')) startModbus(cfg.modbus.fallbackPort, true); else console.warn('[MBTCP]', e.message); });
  modbus.start();
}
if (cfg.modbus.enabled) startModbus(cfg.modbus.port, false);

// ------------------------------------------------------------------ laço do "firmware"
let last = process.hrtime.bigint();
setInterval(() => {
  const now = process.hrtime.bigint();
  const dt = Math.min(0.05, Number(now - last) / 1e9); last = now;
  drive.step(dt);
}, 5);

// ------------------------------------------------------------------ HTTP estático
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.eds': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
// ------------------------------------------------------------------ realidade virtual: o que o óculos pode fazer
// Lista FECHADA. O celular não usa o WebSocket de comandos da tela: só este caminho, e só estes pedidos.
//   { tipo: 'tecla', tecla: 'up' | 'down' | 'prog' | 'shift' | 'reset' }                  uma tecla da HMI do SCA06 por pedido
//   { tipo: 'bancada', chave: 'sto' | 'stopButton' | 'power' | 'cablePlugged', valor: true | false }
// O professor desliga tudo na janela do QR Code (caixa "O que o óculos pode fazer").
const ARQ_VR = path.join(PASTA_DADOS, 'vr.json');
let vrInterage = true, rigQ = null;
if (!SEM_GRAVAR) { try { vrInterage = JSON.parse(fs.readFileSync(ARQ_VR, 'utf8')).interage !== false; } catch (_) { /* primeira vez */ } }
function definirVrInterage(v) {
  v = !!v; if (v === vrInterage) return; vrInterage = v;
  if (!SEM_GRAVAR) { try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_VR, JSON.stringify({ interage: v })); } catch (_) { /* sem disco: vale até fechar */ } }
  pushLog({ t: Date.now(), dir: 'drv', proto: 'Óculos', summary: v ? 'Realidade virtual: o óculos pode usar a HMI do drive, a emergência, o STOP, o disjuntor e o cabo de rede' : 'Realidade virtual: o óculos só observa (interação desligada na tela)' });
}
const TECLAS_VR = { up: 90, down: 90, prog: 250, shift: 200, reset: 2500 }, ultTecla = {};                 // intervalo mínimo entre dois toques da mesma tecla (ms)
const CHAVES_VR = { sto: 'emergência (STO)', stopButton: 'botoeira STOP', power: 'disjuntor de potência', cablePlugged: 'cabo de rede XA171' };
function comandoVR(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, erro: 'pedido inválido' };
  if (!vrInterage) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  if (d.tipo === 'tecla' && Object.prototype.hasOwnProperty.call(TECLAS_VR, d.tecla)) {
    const agora = Date.now(); if (agora - (ultTecla[d.tecla] || 0) < TECLAS_VR[d.tecla]) return { ok: true, repetido: true };
    ultTecla[d.tecla] = agora; drive.hmiKey(d.tecla);
    if (d.tecla === 'reset' || d.tecla === 'prog') pushLog({ t: agora, dir: 'drv', proto: 'Óculos', summary: `Óculos: tecla ${d.tecla === 'reset' ? 'Reset' : 'P'} da HMI` });
    return { ok: true };
  }
  if (d.tipo === 'bancada' && Object.prototype.hasOwnProperty.call(CHAVES_VR, d.chave) && typeof d.valor === 'boolean') {
    const mudou = drive.bench[d.chave] !== d.valor; drive.benchSet(d.chave, d.valor);
    if (mudou) pushLog({ t: Date.now(), dir: 'drv', proto: 'Óculos', summary: `Óculos: ${CHAVES_VR[d.chave]}` });
    return { ok: true, valor: drive.bench[d.chave] };
  }
  return { ok: false, erro: 'comando não aceito pelo óculos' };
}

function atender(req, res) {
  const url = new URL(req.url, 'http://x');
  if (fluxoVR.tratar(req, res, url.pathname)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url.pathname)) return;             // /api/vr e /api/vr/pose
  if (req.method === 'POST' && url.pathname === '/api/vr/comando') {
    let corpo = '';
    req.on('data', (d) => { corpo += d; if (corpo.length > 300) req.destroy(); });
    req.on('end', () => {
      let resp; try { resp = comandoVR(JSON.parse(corpo || '{}')); } catch (_) { resp = { ok: false, erro: 'pedido inválido' }; }
      res.writeHead(resp.ok ? 200 : 403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp));
    });
    return;
  }
  if (url.pathname.startsWith('/webserver')) return webserver.handle(req, res, drive, url);
  let p = url.pathname === '/' ? '/index.html' : url.pathname;
  let file;
  if (p.startsWith('/docs/')) file = path.join(ROOT, p);
  else file = path.join(ROOT, 'public', p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}
const server = http.createServer(atender);
const vr = criarVR({
  atender, portaTela: cfg.httpPort, pastaDados: PASTA_DADOS, log: (m) => console.log(m),
  ipSim: cfg.enip.bindAddress, nome: 'Servomotor WEG SCA06 (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined, semGravar: SEM_GRAVAR, desligada: process.env.SIM_SEM_VR === '1',
});

// ------------------------------------------------------------------ WebSocket (na porta da tela e na porta HTTPS da realidade virtual)
const wss = new WebSocketServer({ noServer: true });
const upgrade = (req, sock, head) => wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
server.on('upgrade', upgrade);
if (vr.servidor()) vr.servidor().on('upgrade', upgrade);
const clients = new Set();
wss.on('connection', (ws, req) => {
  ws.celular = !!req && /[?&]vr=1(&|$)/.test(req.url || '');          // página do óculos: só recebe o estado; não comanda por aqui
  if (ws.celular) vr.assinante({ url: req.url, on: (ev, fn) => { if (ev === 'close') ws.on('close', fn); } });   // conta o celular na janela do QR Code
  clients.add(ws);
  ws.send(JSON.stringify({ t: 'v', poses: vr.posesVivas() }));
  if (ws.celular) { ws.on('close', () => clients.delete(ws)); ws.on('message', () => { /* o óculos só comanda por POST /api/vr/comando */ }); return; }
  ws.logIdx = Math.max(0, logBuf.length - 150);
  ws.send(JSON.stringify({
    t: 'init', defs: Core.DEFS, params: drive.allParams(), diFuncs: Core.DI_FUNCS, codes: Core.CODES,
    info: { httpPort: cfg.httpPort, enip: { tcp: cfg.enip.tcpPort, udp: cfg.enip.udpPort }, modbusPort: modbus ? modbus.port : null, deviceIp: adapter.deviceIp(), identity: adapter.id, backend: true }
  }));
  ws.on('message', async (raw) => {
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    const reply = (o) => ws.readyState === 1 && ws.send(JSON.stringify(Object.assign({ t: 'reply', id: m.id }, o)));
    try {
      if (m.t === 'param') { const r = drive.write(m.n, m.v, 'ui'); if (r.ok && m.hmi) drive.hmiFlash(m.n); reply({ result: r }); }
      else if (m.t === 'bench') drive.benchSet(m.key, !!m.value);
      else if (m.t === 'hmi') drive.hmiKey(m.key);
      else if (m.t === 'scanner') reply({ result: await scannerOp(m) });
      else if (m.t === 'ihm') reply({ result: await ihmOp(m) });
      else if (m.t === 'vr') definirVrInterage(m.interage);                                     // caixa "O que o óculos pode fazer" da janela do QR Code
      else if (m.t === 'rig') { const q = m.q; rigQ = q && isFinite(q.x) && isFinite(q.z) && isFinite(q.th) ? { x: +q.x, z: +q.z, th: +q.th } : null; }   // onde o professor pôs o motor na mesa: o óculos mostra igual
    } catch (e) { reply({ error: e.message }); }
  });
  ws.on('close', () => clients.delete(ws));
});

async function scannerOp(m) {
  switch (m.op) {
    case 'connect': await scanner.connect(m.host || (cfg.enip.bindAddress !== '0.0.0.0' ? cfg.enip.bindAddress : '127.0.0.1'), cfg.enip.tcpPort); return { ok: true, identity: await scanner.listIdentity() };   // [HUB] adapter preso a um IP
    case 'disconnect': scanner.disconnect(); return { ok: true };
    case 'identity': return { ok: true, identity: await scanner.listIdentity() };
    case 'open': await scanner.forwardOpen({ inWords: m.inWords, outWords: m.outWords, rpiMs: m.rpiMs || 20, cfgInst: m.cfgInst || 1 }); return { ok: true };
    case 'close': await scanner.forwardClose(); return { ok: true };
    case 'out': if (Array.isArray(m.words)) scanner.out = m.words.map(w => w | 0); return { ok: true };
    case 'run': scanner.run = !!m.value; return { ok: true };
    case 'get': return await scanner.getParam(m.n);
    case 'set': return await scanner.setParam(m.n, m.v);
  }
  return { ok: false };
}

setInterval(() => {
  if (!clients.size) { drive.takeDirty(); return; }
  const v = drive.view();
  const params = drive.takeDirty();
  const conns = adapter.connectionsView();
  const sc = scanner.view();
  const stats = adapter.stats;
  const ihmEstado = Object.assign(ihm.estado(), { demo: clpDemo.estado() });
  const poses = vr.eventoPoses() ? JSON.stringify({ t: 'v', poses: vr.posesVivas() }) : null;   // poses do espelho do óculos, só quando mudam
  let paraCelular = null;
  for (const ws of clients) {
    if (ws.readyState !== 1) continue;
    if (poses) ws.send(poses);
    if (ws.celular) { ws.send(paraCelular || (paraCelular = JSON.stringify({ t: 'view', v, vrInterage, rig: rigQ }))); continue; }
    const logs = logBuf.slice(ws.logIdx); ws.logIdx = logBuf.length;
    ws.send(JSON.stringify({ t: 'view', v, params, conns, scanner: sc, stats, logs, deviceIp: adapter.deviceIp(), ihm: ihmEstado, vrInterage }));
  }
}, 33);

server.listen(cfg.httpPort, () => {
  console.log('\n  ┌──────────────────────────────────────────────────────────────┐');
  console.log('  │  WEG SCA06 + ECO5 — Simulador EtherNet/IP (adapter)          │');
  console.log('  └──────────────────────────────────────────────────────────────┘');
  console.log(`  Bancada 3D ........... http://localhost:${cfg.httpPort}`);
  console.log(`  Servidor WEB (ECO5) .. http://localhost:${cfg.httpPort}/webserver/`);
  console.log(`  EtherNet/IP .......... TCP ${cfg.enip.tcpPort} | UDP ${cfg.enip.udpPort} (I/O) | IP do adapter: ${adapter.deviceIp()}`);
  console.log(`  Assemblies ........... Entrada (T→O) = 100 | Saída (O→T) = 150 | Config = qualquer (tamanho 0)\n`);
});
process.on('SIGINT', () => { scanner.disconnect(); ihm.parar(true); clpDemo.desligar(true); vr.fechar(); process.exit(0); });
