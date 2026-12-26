'use strict';
/**
 * TBEN-L-SIM: servidor do simulador.
 *   - roda a planta (core/sim.js) a cada 5 ms
 *   - escolhe quem comanda as saídas: CLP demo, manual ou CODESYS (via EtherNet/IP ou PROFINET)
 *   - conversa com o CLP: EtherNet/IP direto no Windows (eip/eip-bridge.js, opção --eip)
 *     ou PROFINET pelo driver p-net na VM Linux (pn/driver-bridge.js)
 *   - serve a cena 3D e o painel (public/) por HTTP + WebSocket
 *   - realidade virtual no celular: a mesma tela por HTTPS na porta da tela + 5000 (vr-servidor.js),
 *     com o espelho do óculos e um canal de comandos do óculos com lista fechada (/api/vr/comando)
 *
 * Variáveis de ambiente novas (v0.4.0):
 *   SIM_VR_PORT     porta HTTPS da realidade virtual (padrão: porta da tela + 5000)
 *   SIM_SEM_VR=1    não abre a porta HTTPS
 *   SIM_SEM_GRAVAR=1  testes: não grava nada em data/ (o certificado fica só na memória)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { PORTS, DEV, IOL_CALL_INDEX, EVENTS, MODELS, VDS_TXT, cfgFromBytes } = require('./core/portmap');
const { Sim } = require('./core/sim');
const { DemoPlc } = require('./core/demo-plc');
const isdu = require('./core/isdu');
const { DriverBridge } = require('./pn/driver-bridge');
const { EipBridge } = require('./eip/eip-bridge');
const iolCall = require('./pn/iol-call');
const { criarVR } = require('./vr-servidor');
const fluxoVR = require('../vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

// ---------- Configuração ----------
const DEFAULTS = {
  http: { host: '0.0.0.0', port: 8081 },
  mode: 'demo',
  driver: { enabled: true, autostart: true, interface: 'enp0s8', stationName: 'tben-l-sim', storage: '/var/lib/tben-sim', verbose: true, echoToConsole: false },
  ipc: { nodePort: 50100, driverPort: 50101 },
  protocolo: 'profinet',            // 'eip' (EtherNet/IP, roda no Windows) ou 'profinet' (driver p-net, VM Linux)
  eip: { bindAddress: '0.0.0.0', hostIp: null }
};
function loadConfig() {
  const file = path.resolve(__dirname, '../config.json');
  const user = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const merge = (a, b) => { for (const k of Object.keys(b)) a[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? merge({ ...(a[k] || {}) }, b[k]) : b[k]; return a; };
  const cfg = merge(JSON.parse(JSON.stringify(DEFAULTS)), user);
  if (process.env.TBEN_IFACE) cfg.driver.interface = process.env.TBEN_IFACE;
  if (process.env.TBEN_NO_DRIVER || process.argv.includes('--sem-profinet')) cfg.driver.enabled = false;
  if (process.env.PORT) cfg.http.port = +process.env.PORT;
  if (process.env.SIM_HTTP_PORT) cfg.http.port = +process.env.SIM_HTTP_PORT;   // [HUB] porta definida pelo HUB
  if (process.argv.includes('--eip')) cfg.protocolo = 'eip';
  if (cfg.protocolo === 'eip') cfg.driver.enabled = false;                     // EtherNet/IP não usa o driver PROFINET
  if (process.env.SIM_IP) { cfg.eip.bindAddress = process.env.SIM_IP; if (process.env.SIM_IP !== '0.0.0.0') cfg.eip.hostIp = process.env.SIM_IP; }   // [HUB] IP na SIM-HUB
  return cfg;
}
const cfg = loadConfig();

// ---------- Núcleo ----------
const logHistory = [];
let wss = null;
const sim = new Sim();
function log(e) {
  const entry = { t: e.t || Date.now(), text: e.text, kind: e.kind || 'info' };
  logHistory.push(entry); if (logHistory.length > 150) logHistory.shift();
  broadcast({ type: 'log', entry });
}
sim.on('log', log);
sim.on('iolEvent', e => broadcast({ type: 'iolEvent', e }));
const plc = new DemoPlc((text, kind) => log({ text, kind }));
const OUT_DEMO = PORTS.map(p => new Uint8Array(p.outLen));
const OUT_MANUAL = PORTS.map(p => new Uint8Array(p.outLen));
let mode = ['demo', 'manual', 'codesys'].includes(cfg.mode) ? cfg.mode : 'demo';

let bridge = null;
const PROTO = cfg.protocolo === 'eip' ? 'EtherNet/IP' : 'PROFINET';
if (cfg.protocolo === 'eip') {
  bridge = new EipBridge(cfg);
  bridge.on('log', log);
  bridge.on('ar', on => log({ text: on ? 'CODESYS conectado: conexão EtherNet/IP de I/O ativa' : 'Conexão EtherNet/IP encerrada: saídas no estado seguro (zeradas)', kind: on ? 'ok' : 'diag' }));
  bridge.start();
} else if (cfg.driver.enabled) {
  bridge = new DriverBridge(cfg);
  bridge.on('log', log);
  bridge.on('ar', on => log({ text: on ? 'CODESYS conectado: relação de aplicação (AR) PROFINET ativa' : 'Conexão PROFINET encerrada: saídas no estado seguro (zeradas)', kind: on ? 'ok' : 'diag' }));
  bridge.on('iolcall', req => {
    const res = iolCall.handle(sim, req);
    bridge.iolReply(res.buf);
    const idx = '0x' + (res.index || 0).toString(16).toUpperCase().padStart(4, '0');
    const err = res.ok ? '' : ` recusado (erro 0x${res.buf.subarray(8, 10).toString('hex').toUpperCase()})`;
    log({ text: `IOL_CALL do CLP: ${res.write ? 'escrita' : 'leitura'} na porta ${res.port} (X${res.port - 1}), índice ${idx}${res.ok ? ' OK' : err}`, kind: res.ok ? 'ok' : 'diag' });
  });
  bridge.on('portcfg', (n, bytes) => {
    const r = sim.configure(n, cfgFromBytes(bytes), 'CLP');
    if (!r.ok) log({ text: `X${n}: configuração de porta enviada pelo CLP recusada (${r.msg})`, kind: 'diag' });
  });
  bridge.start();
}

function outFor(n) {
  if (mode === 'demo') return OUT_DEMO[n];
  if (mode === 'manual') return OUT_MANUAL[n];
  return (bridge && bridge.outFor(n)) || sim.ZERO[n];
}

// ---------- Laço de simulação ----------
let last = process.hrtime.bigint();
setInterval(() => {
  const now = process.hrtime.bigint();
  const dt = Math.min(0.05, Number(now - last) / 1e9); last = now;
  if (mode === 'demo') plc.scan(dt, sim.IN, sim.PQI, OUT_DEMO);
  sim.step(dt, outFor);
  if (bridge) bridge.sendInputs(sim.IN, sim.PQI, sim.diagCodes());
}, 5);

// ---------- Estado para a tela ----------
const hex = a => Array.from(a);
function statePacket() {
  return {
    type: 'state', mode,
    world: sim.snapshot(),
    io: { IN: sim.IN.map(hex), PQI: hex(sim.PQI), OUT: PORTS.map(p => hex(outFor(p.n))) },
    ports: sim.portInfo(),
    plc: mode === 'demo' ? { state: plc.state, step: plc.stepText(), msg: plc.msg } : null,
    pn: bridge ? { driver: !!bridge.proc || bridge.ipcAlive, ipc: bridge.ipcAlive, ar: bridge.arConnected, proto: PROTO, cfgPlc: bridge.cfgFromPlc !== false } : null,
    estop: sim.W.estop, feed: sim.W.feed, boxH: sim.W.boxH, pb: { ...sim.W.pb },
    vrInterage: cfg.vrInterage !== false
  };
}

// ---------- HTTP ----------
const PUB = path.resolve(__dirname, '../public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };

// ---------- Realidade virtual: o que o óculos pode comandar (lista fechada) ----------
// Só os botões do painel de operação, a chave de produção da fechadora e os cabos das portas do TBEN-L.
// Os botões de impulso são soltos pelo próprio servidor: se o celular perder o Wi-Fi com o botão apertado, ele não fica preso.
if (cfg.vrInterage === undefined) cfg.vrInterage = true;
const pulsosVR = {};
const NOME_BOTAO = { start: 'PARTIR', stop: 'PARAR', reset: 'REARMAR' };
function comandoVR(d) {
  const W = sim.W;
  if (cfg.vrInterage === false) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  if (d.tipo === 'botao' && ['start', 'stop', 'reset'].includes(d.nome)) {
    W.pb[d.nome] = true; clearTimeout(pulsosVR[d.nome]);
    pulsosVR[d.nome] = setTimeout(() => { W.pb[d.nome] = false; }, 600);
    log({ text: `Óculos: botão ${NOME_BOTAO[d.nome]} do painel de operação` });
    return { ok: true };
  }
  if (d.tipo === 'emergencia' && typeof d.valor === 'boolean') {
    if (W.estop !== d.valor) { W.estop = d.valor; log({ text: d.valor ? 'Óculos: EMERGÊNCIA pressionada. O relé de segurança cortou a energia dos atuadores' : 'Óculos: emergência destravada. Pressione Rearmar', kind: d.valor ? 'diag' : 'info' }); }
    return { ok: true };
  }
  if (d.tipo === 'fechadora' && typeof d.valor === 'boolean') {
    if (W.feed !== d.valor) { W.feed = d.valor; log({ text: d.valor ? 'Óculos: fechadora em produção (chegada de caixas ligada)' : 'Óculos: fechadora parada (chegada de caixas desligada)' }); }
    return { ok: true };
  }
  if (d.tipo === 'cabo' && Number.isInteger(d.porta) && d.porta >= 0 && d.porta < 8 && typeof d.conectado === 'boolean') {
    const st = sim.S[d.porta];
    if (st.disc === !d.conectado) return { ok: true };
    st.disc = !d.conectado;
    log({ text: `Óculos: cabo da porta X${d.porta} (${PORTS[d.porta].tag}) ${d.conectado ? 'reconectado' : 'desconectado'}`, kind: d.conectado ? 'info' : 'diag' });
    return { ok: true };
  }
  return { ok: false, erro: 'comando não aceito pelo óculos' };
}

function atender(req, res) {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;                    // /api/vr e /api/vr/pose
  if (req.method === 'POST' && url === '/api/vr/comando') {
    let corpo = '';
    req.on('data', d => { corpo += d; if (corpo.length > 500) req.destroy(); });
    req.on('end', () => {
      let resp; try { resp = comandoVR(JSON.parse(corpo || '{}')) || { ok: true }; } catch (e) { resp = { ok: false, erro: 'pedido inválido' }; }
      res.writeHead(resp.ok ? 200 : 403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp));
    });
    return;
  }
  if (url === '/api/portmap') { res.writeHead(200, { 'Content-Type': MIME['.json'] }); return res.end(JSON.stringify({ PORTS, DEV, IOL_CALL_INDEX, EVENTS, MODELS })); }
  if (url.startsWith('/eds/')) {
    const f = path.resolve(__dirname, '../docs', path.basename(url));
    if (f.endsWith('.eds') && fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${path.basename(f)}"` }); return fs.createReadStream(f).pipe(res); }
  }
  if (url.startsWith('/gsdml/')) {
    const f = path.resolve(__dirname, '../gsdml', path.basename(url));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': MIME['.xml'], 'Content-Disposition': `attachment; filename="${path.basename(f)}"` }); return fs.createReadStream(f).pipe(res); }
  }
  const file = path.join(PUB, url === '/' ? 'index.html' : url);
  if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}
const server = http.createServer(atender);
const PASTA_DADOS = path.resolve(__dirname, '../data');
const vr = criarVR({
  atender, portaTela: cfg.http.port, pastaDados: PASTA_DADOS, log: (t) => { console.log(t); },
  ipSim: process.env.SIM_IP || '0.0.0.0', nome: 'TBEN-L-SIM (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === '1', desligada: process.env.SIM_SEM_VR === '1',
});

// ---------- WebSocket (na porta da tela e na porta HTTPS da realidade virtual) ----------
wss = new WebSocketServer({ noServer: true });
const upgrade = (req, sock, head) => wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
server.on('upgrade', upgrade);
if (vr.servidor()) vr.servidor().on('upgrade', upgrade);
function broadcast(msg) { const s = JSON.stringify(msg); wss && wss.clients.forEach(c => { if (c.readyState === 1) c.send(s); }); }
wss.on('connection', (ws, req) => {
  // conta os celulares (eles abrem a conexão com ?vr=1). Numa conexão WebSocket o "fim" é o fechamento do soquete, não o da requisição HTTP.
  if (req) vr.assinante({ url: req.url, on: (ev, fn) => { if (ev === 'close') ws.on('close', fn); } });
  const gsdml = fs.existsSync(path.resolve(__dirname, '../gsdml')) ? fs.readdirSync(path.resolve(__dirname, '../gsdml')).filter(f => f.endsWith('.xml')) : [];
  const eds = fs.existsSync(path.resolve(__dirname, '../docs')) ? fs.readdirSync(path.resolve(__dirname, '../docs')).filter(f => f.endsWith('.eds')) : [];
  ws.send(JSON.stringify({ type: 'init', PORTS, DEV, MODELS, VDS_TXT, events: sim.S.map(st => st.events), logs: logHistory, gsdml, eds, driverEnabled: !!bridge, iface: cfg.driver.interface, station: cfg.driver.stationName,
    proto: PROTO, ip: cfg.eip.hostIp || cfg.eip.bindAddress }));
  ws.send(JSON.stringify({ type: 'v', poses: vr.posesVivas() }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    handle(m, ws);
  });
});
function handle(m, ws) {
  const W = sim.W;
  switch (m.t) {
    case 'pb': if (['start', 'stop', 'reset'].includes(m.key)) W.pb[m.key] = !!m.v; break;
    case 'set_vr': cfg.vrInterage = !!m.interage; log({ text: cfg.vrInterage ? 'Realidade virtual: o óculos pode usar o painel de operação, a chave da fechadora e os cabos do TBEN-L' : 'Realidade virtual: o óculos só observa (interação desligada na tela do PC)' }); break;
    case 'estop': W.estop = !!m.v; log({ text: W.estop ? 'Emergência pressionada: relé de segurança cortou a energia dos atuadores' : 'Emergência destravada. Pressione Rearmar', kind: W.estop ? 'diag' : 'info' }); break;
    case 'feed': W.feed = !!m.v; break;
    case 'boxH': if ([0.25, 0.30, 0.35].includes(+m.v)) { W.boxH = +m.v; log({ text: `Novas caixas com ${Math.round(W.boxH * 1000)} mm de altura` }); } break;
    case 'scene': sim.reset(); plc.reset(); break;
    case 'mode':
      if (!['demo', 'manual', 'codesys'].includes(m.mode) || m.mode === mode) break;
      if (m.mode === 'codesys' && !bridge) { log({ text: 'Modo CODESYS indisponível neste modo do simulador (sem rede). No HUB, inicie o TBEN-L no modo EtherNet/IP.', kind: 'diag' }); break; }
      mode = m.mode; OUT_DEMO.forEach(o => o.fill(0)); OUT_MANUAL.forEach(o => o.fill(0)); plc.reset();
      log({ text: mode === 'demo' ? 'CLP demo assumiu a célula. Pressione Partir' : mode === 'manual' ? 'Modo manual: comande as saídas pela aba Dados de processo' : (bridge.arConnected ? 'CODESYS assumiu a célula' : 'Modo CODESYS: aguardando o controlador conectar. Saídas zeradas até lá') });
      break;
    case 'fault': {
      const st = sim.S[m.port]; if (!st || !['disc', 'short', 'fx'].includes(m.k)) break;
      st[m.k] = !!m.v; log({ text: `X${m.port} ${PORTS[m.port].tag}: falha "${m.label || m.k}" ${st[m.k] ? 'injetada' : 'removida'}`, kind: st[m.k] ? 'diag' : 'info' });
      break;
    }
    case 'cfg': {
      if (mode === 'codesys' && bridge && bridge.arConnected && bridge.cfgFromPlc !== false) { log({ text: 'Com o CODESYS conectado, a configuração da porta vem do CLP (registro 0x0200). Altere no CODESYS.', kind: 'diag' }); break; }
      const r = sim.configure(m.port, m.cfg, 'tela');
      if (!r.ok) log({ text: `X${m.port}: configuração recusada (${r.msg})`, kind: 'diag' });
      break;
    }
    case 'replace': if (sim.S[m.port] && [0, 1].includes(m.alt)) sim.replaceDevice(m.port, m.alt); break;
    case 'dsClear': if (sim.S[m.port]) sim.clearBackup(m.port); break;
    case 'out': if (mode === 'manual' && OUT_MANUAL[m.port] && Array.isArray(m.data)) m.data.slice(0, OUT_MANUAL[m.port].length).forEach((v, i) => { OUT_MANUAL[m.port][i] = v & 255; }); break;
    case 'isduList': ws.send(JSON.stringify({ type: 'isduList', port: m.port, conn: sim.conn(m.port), rows: isdu.list(sim, m.port) })); break;
    case 'isduWrite': {
      const r = isdu.writeValue(sim, m.port, m.x, m.v);
      const idx = '0x' + m.x.toString(16).toUpperCase().padStart(4, '0');
      log({ text: r.ok ? `X${m.port} ${PORTS[m.port].tag}: ISDU ${idx} gravado com ${r.value}` : `X${m.port}: escrita ISDU ${idx} recusada, ${r.msg}`, kind: r.ok ? 'ok' : 'diag' });
      ws.send(JSON.stringify({ type: 'isduList', port: m.port, conn: sim.conn(m.port), rows: isdu.list(sim, m.port) }));
      break;
    }
  }
}
setInterval(() => {
  if (!wss.clients.size) return;
  broadcast(statePacket());
  if (vr.eventoPoses()) broadcast({ type: 'v', poses: vr.posesVivas() });   // poses do espelho do óculos, só quando mudam
}, 50);

server.listen(cfg.http.port, cfg.http.host, () => {
  console.log(`TBEN-L-SIM pronto em http://${cfg.http.host === '0.0.0.0' ? 'localhost' : cfg.http.host}:${cfg.http.port}`);
  console.log(`Modo inicial: ${mode}. Rede: ${!bridge ? 'desativada (demonstração)' : PROTO === 'EtherNet/IP' ? 'EtherNet/IP em ' + (cfg.eip.hostIp || cfg.eip.bindAddress) : 'PROFINET na interface ' + cfg.driver.interface}`);
  log({ text: `Simulador iniciado em modo ${mode}` });
});
const stop = () => { if (bridge) bridge.stop(); vr.fechar(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
