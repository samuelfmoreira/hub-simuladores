'use strict';
/**
 * Robô Yaskawa MOTOMAN GP25 + YRC1000 (solda MIG/MAG de carroceria): servidor do simulador (padrão do HUB de simuladores).
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3310)
 *   SIM_IP         IP do robô na rede virtual SIM-HUB: o adapter EtherNet/IP e o servidor Modbus TCP escutam AQUI
 *   SIM_MODBUS     porta do Modbus TCP (502; sem IP próprio o HUB manda 5020)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000); SIM_SEM_VR=1 desliga
 * Dados do usuário só em data/ ("Restaurar original" apaga a pasta).
 *
 * Sem dependências: http + Server-Sent Events + POST /api/comando. A mesma tela também sai por HTTPS (certificado próprio), para o celular no óculos.
 * O núcleo (src/nucleo.js) roda em passo fixo de 2 ms, sempre, com ou sem tela aberta.
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { Nucleo } = require('./src/nucleo');
const { GEO } = require('./src/celula');
const CERT = require('./src/certificado');

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3310);
const IP = process.env.SIM_IP || '0.0.0.0';          // servidores de protocolo escutam AQUI (nunca 0.0.0.0 fixo)
const PORTA_MODBUS = Number(process.env.SIM_MODBUS) || 502;
const NO_HUB = process.env.HUB === '1';
const PORTA_VR = Number(process.env.SIM_VR_PORT) || PORTA_WEB + 5000;   // HTTPS: o giroscópio do celular só funciona em página segura
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ_DADOS = path.join(PASTA_DADOS, 'robo.json');
const ARQ_CERT = path.join(PASTA_DADOS, 'vr-certificado.json');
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
let ultimo = process.hrtime.bigint(), resto = 0;
setInterval(() => {
  const agora = process.hrtime.bigint();
  let dt = Number(agora - ultimo) / 1e9; ultimo = agora;
  dt = Math.min(dt, 0.1);             // o PC travou: não "pula" a física
  resto += dt; while (resto >= PASSO) { nucleo.passo(PASSO); resto -= PASSO; }   // a sobra fica para a próxima volta: 1 s de simulador = 1 s de relógio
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

let nVR = 0;                          // celulares (ou prévias) com a página de realidade virtual aberta
// espelho do óculos: cada celular em realidade virtual manda a pose da cabeça (onde está e para onde olha); a tela do PC desenha a cena desse ponto.
// Isso NÃO passa pelo núcleo: o celular continua sem comandar nada do robô.
const poses = new Map(); let posesAnt = '[]';
const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : 0), txtCurto = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n);
function guardaPose(d) {
  const id = txtCurto(d && d.id, 24); if (!/^[a-z0-9]{4,24}$/i.test(id)) return false;
  if (d.fim) { poses.delete(id); return true; }
  if (!Array.isArray(d.p) || d.p.length !== 3 || !Array.isArray(d.q) || d.q.length !== 4) return false;
  if (poses.size >= 40 && !poses.has(id)) return false;        // uma sala inteira de óculos, com folga
  poses.set(id, { id, t: Date.now(), p: d.p.map((v) => num(v, -60, 60)), q: d.q.map((v) => num(v, -1, 1)), fov: num(d.fov, 30, 120) || 70, modo: d.modo === 'mono' ? 'mono' : 'vr',
    ponto: txtCurto(d.ponto, 60), comando: d.comando === 'pc' ? 'pc' : 'olhar', mascara: !!d.mascara, painel: !!d.painel, menu: !!d.menu, andando: !!d.andando });
  return true;
}
function posesVivas() { const agora = Date.now(), l = []; for (const [id, p] of poses) { if (agora - p.t > 3000) poses.delete(id); else l.push({ id: p.id, p: p.p, q: p.q, fov: p.fov, modo: p.modo, ponto: p.ponto, comando: p.comando, mascara: p.mascara, painel: p.painel, menu: p.menu, andando: p.andando }); } return l; }
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => posesVivas() });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
function atender(req, res) {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (url === '/api/vr') return json(res, 200, estadoVR());
  if (url === '/api/vr/pose' && req.method === 'POST') {
    let corpo = ''; req.on('data', (c) => { corpo += c; if (corpo.length > 2000) req.destroy(); });
    req.on('end', () => { let certo = false; try { certo = guardaPose(JSON.parse(corpo || '{}')); } catch (_) { /* corpo inválido */ } json(res, certo ? 200 : 400, { ok: certo }); });
    return;
  }
  if (url === '/api/estado') return json(res, 200, nucleo.retrato());
  if (url === '/api/geo') return json(res, 200, GEO);
  if (url === '/api/cordao') return json(res, 200, nucleo.cel.cordaoPts());
  if (url === '/api/eventos') {        // estado ao vivo: "r" (rápido, 30 vezes por segundo) e "l" (lento, só quando muda)
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(`event: l\ndata: ${JSON.stringify(nucleo.lento())}\n\n`);
    res.write(`event: r\ndata: ${JSON.stringify(nucleo.rapido())}\n\n`);
    res.write(`event: v\ndata: ${JSON.stringify(posesVivas())}\n\n`);
    const eVR = /[?&]vr=1/.test(req.url || ''); if (eVR) nVR++;
    assinantes.add(res); req.on('close', () => { assinantes.delete(res); if (eVR) nVR--; });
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
  const jv = JSON.stringify(posesVivas()); if (jv !== posesAnt) { posesAnt = jv; for (const r of assinantes) r.write(`event: v\ndata: ${jv}\n\n`); }   // espelho do óculos: só quando alguma cabeça se mexeu
}, 33);
let lentoAnt = '';
setInterval(() => {                    // programas, mensagens, dados: só reenvia quando algo mudou
  if (!assinantes.size) { lentoAnt = ''; return; }
  const j = JSON.stringify(nucleo.lento());
  if (j === lentoAnt) return; lentoAnt = j;
  for (const r of assinantes) r.write(`event: l\ndata: ${j}\n\n`);
}, 150);

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Robô Yaskawa GP25 pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | IP do robô na rede: ${IP}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') {
    require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
  }
});

// ---------------------------------------------------------------- realidade virtual: a mesma tela por HTTPS, para o celular na rede local
let vr = { ok: false, erro: 'iniciando' }, srvVR = null, certAtual = null;
function certificado() {              // reaproveita o guardado em data/ (o celular só precisa aceitar o aviso uma vez); gera outro se venceu ou se o IP do PC mudou
  const ips = CERT.ipsDoPc().map((x) => x.ip);
  if (CERT.serve(certAtual, ips)) return certAtual;
  let c = null; try { c = JSON.parse(fs.readFileSync(ARQ_CERT, 'utf8')); } catch (_) { /* ainda não existe */ }
  if (!CERT.serve(c, ips)) {
    c = CERT.gerar(ips); log(`realidade virtual: certificado HTTPS próprio gerado para ${ips.join(', ') || 'este PC'}`);
    if (process.env.SIM_SEM_GRAVAR !== '1') try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_CERT, JSON.stringify(c)); } catch (e) { log(`não consegui guardar o certificado: ${e.message}`); }
  }
  if (srvVR && certAtual) try { srvVR.setSecureContext({ key: c.chave, cert: c.cert }); } catch (_) { /* fica o anterior */ }
  return (certAtual = c);
}
function estadoVR() {                 // o que a janela do QR Code precisa: porta, endereços deste PC (os da rede virtual do HUB por último) e quantos celulares estão ligados
  let ips = [];
  try { if (vr.ok) certificado(); const virt = (x) => /sim-?hub|loopback|vethernet|virtualbox|vmware|wsl|hyper-v/i.test(x.placa) || (IP !== '0.0.0.0' && x.ip.split('.').slice(0, 3).join('.') === IP.split('.').slice(0, 3).join('.'));
    ips = CERT.ipsDoPc().map((x) => ({ ip: x.ip, placa: x.placa, virtual: virt(x) })).sort((a, b) => a.virtual - b.virtual); } catch (_) { /* sem rede */ }
  return { ok: vr.ok, erro: vr.ok ? '' : vr.erro, porta: PORTA_VR, portaTela: PORTA_WEB, ips, conectados: nVR, emVR: posesVivas().length };
}
if (process.env.SIM_SEM_VR === '1') vr.erro = 'desligada (SIM_SEM_VR=1)';
else try {
  const c = certificado();
  srvVR = https.createServer({ key: c.chave, cert: c.cert }, atender);
  srvVR.on('error', (e) => { vr = { ok: false, erro: e.code === 'EADDRINUSE' ? `a porta ${PORTA_VR} já está em uso neste PC` : e.message }; log(`realidade virtual indisponível: ${vr.erro}`); });
  srvVR.listen(PORTA_VR, '0.0.0.0', () => { vr = { ok: true }; log(`realidade virtual pronta: no celular, https://<IP deste PC>:${PORTA_VR}/vr.html (use o QR Code do botão "Realidade virtual")`); });
} catch (e) { vr = { ok: false, erro: e.message }; log(`realidade virtual indisponível: ${e.message}`); }

function encerrar() { log('encerrando'); rede.parar(); if (srvVR) try { srvVR.close(); } catch (_) { /* já fechado */ } clearTimeout(timerGravar); gravarDados(nucleo.paraGravar()); setTimeout(() => process.exit(0), 500); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
