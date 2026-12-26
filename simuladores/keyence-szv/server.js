'use strict';
/**
 * Scanner laser de segurança Keyence SZ-V32N — simulador do HUB de simuladores.
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3240)
 *   SIM_IP         IP do SZ-V na rede virtual SIM-HUB: o adapter EtherNet/IP e o Modbus escutam aqui
 *   SIM_MODBUS     porta do Modbus TCP das E/S da célula (502)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000 = 8240)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 * Dados do usuário só em data/ (configuração transferida, IP, senha, históricos, posição dos objetos).
 *
 * Dois jeitos de usar (aba Célula da tela):
 *   - Sem comunicação: o SZ-V liga OSSD/AUX por fios; a célula tem lógica interna (relé de segurança + botoeiras).
 *   - Com comunicação: o CLP (CODESYS) lê o SZ-V por EtherNet/IP (EDS oficial Keyence) e comanda a célula por Modbus TCP.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Nucleo } = require('./src/nucleo');
const { criarEip } = require('./src/eip/fachada-szv');
const { ServidorModbus } = require('./src/modbus/servidor');
const { VirtualScanner } = require('./src/eip/scanner');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3240);
const IP = process.env.SIM_IP || '0.0.0.0';
const PORTA_MODBUS = Number(process.env.SIM_MODBUS || (IP === '0.0.0.0' ? 5020 : 502));
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ_DADOS = path.join(PASTA_DADOS, 'szv.json');
const LAYOUT = 'szv-v1';

const mensagens = [];
function log(msg) {
  const linha = `[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`;
  console.log(linha); mensagens.push(linha); if (mensagens.length > 80) mensagens.shift();
}

function lerDados() {
  try {
    const d = JSON.parse(fs.readFileSync(ARQ_DADOS, 'utf8'));
    if (d.__layout !== LAYOUT) { log('dados gravados por uma versão antiga foram descartados'); return {}; }
    delete d.__layout; return d;
  } catch (_) { return {}; }
}
let timerGravar = null;
function gravarDados(obj) {
  clearTimeout(timerGravar);
  timerGravar = setTimeout(() => {
    try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_DADOS, JSON.stringify(Object.assign({ __layout: LAYOUT }, obj))); }
    catch (e) { log(`não consegui gravar os dados: ${e.message}`); }
  }, 400);
}

// ---------------------------------------------------------------- núcleo
const nucleo = new Nucleo({ salvos: lerDados(), aoGravar: gravarDados, log });
const PASSO = 0.002;
let ultimo = process.hrtime.bigint();
setInterval(() => {
  const agora = process.hrtime.bigint();
  let dt = Number(agora - ultimo) / 1e9; ultimo = agora;
  dt = Math.min(dt, 0.1);
  for (let t = 0; t < dt; t += PASSO) nucleo.passo(PASSO);
}, 10);
let movAnterior = '';
setInterval(() => { const m = JSON.stringify(nucleo.mundo.moveis); if (m !== movAnterior) { movAnterior = m; nucleo.gravar(); } }, 3000);

// ---------------------------------------------------------------- redes
const eip = criarEip(nucleo, { ip: IP, log });
try { eip.adapter.start(); log(`EtherNet/IP do SZ-V pronto em ${IP === '0.0.0.0' ? 'todas as placas' : IP} (TCP/UDP 44818, UDP 2222). Responde quando o protocolo EtherNet/IP e o IP forem transferidos pelo SZ-V Configurator.`); }
catch (e) { log(`EtherNet/IP não iniciou: ${e.message}`); }
const modbus = new ServidorModbus(nucleo, { porta: PORTA_MODBUS, ip: IP, log });
modbus.iniciar();

// CLP de teste interno (painel "CLP de teste" da tela): um scanner EtherNet/IP de verdade, em Node
const mestre = { sc: null, estado: 'parado', erro: '', entradas100: [], entradas101: [], feixes: [476, 26, 926], conj: 1 };
async function mestreLigar() {
  await mestreDesligar();
  const alvo = IP === '0.0.0.0' ? '127.0.0.1' : IP;
  mestre.estado = 'conectando'; mestre.erro = '';
  try {
    const st = new VirtualScanner(); const md = new VirtualScanner();
    await st.connect(alvo); await md.connect(alvo);
    await abrirConexao(st, { cfg: 1, ot: 0xFE, to: 100, inWords: 20, outWords: 0 });
    await abrirConexao(md, { cfg: 1, ot: 111, to: 101, inWords: 50, outWords: 34 });
    st.on('input', (w) => { mestre.entradas100 = w.slice(0, 20); });
    md.on('input', (w) => { mestre.entradas101 = w.slice(0, 50); });
    mestre.sc = { st, md }; mestre.estado = 'rodando';
    atualizarPedido();
    log('CLP de teste: conexões "Status data" e "Measurement data (Head1)" abertas');
  } catch (e) { mestre.estado = 'erro'; mestre.erro = e.message; log(`CLP de teste: ${e.message}`); await mestreDesligar(true); }
}
function atualizarPedido() {
  if (!mestre.sc) return;
  const out = new Array(34).fill(0); out[0] = mestre.conj & 0xFFFF; mestre.feixes.slice(0, 32).forEach((b, i) => { out[1 + i] = b; });
  mestre.sc.md.out = out;
}
async function mestreDesligar(manterErro) {
  if (mestre.sc) { for (const s of [mestre.sc.st, mestre.sc.md]) { try { await s.forwardClose(); } catch (_) { /* */ } s.disconnect(); } }
  mestre.sc = null; if (!manterErro) { mestre.estado = 'parado'; mestre.erro = ''; } mestre.entradas100 = []; mestre.entradas101 = [];
}
// Forward Open com pontos de conexão escolhidos (o VirtualScanner padrão usa 150/100)
async function abrirConexao(sc, { cfg, ot, to, inWords, outWords }) {
  const C = require('./src/eip/cip'); const dgram = require('dgram'); const crypto = require('crypto');
  sc.udp = dgram.createSocket('udp4'); await new Promise((r) => sc.udp.bind(0, r));
  sc.udp.on('message', (m) => sc.onUdp(m));
  const rpi = 20000, soEntrada = outWords === 0;
  const otSize = soEntrada ? 2 : outWords * 2 + 2 + 4, toSize = inWords * 2 + 2;
  sc.connSerial = crypto.randomBytes(2).readUInt16LE(0);
  const toIdMine = crypto.randomBytes(4).readUInt32LE(0) || 1;
  const caminho = Buffer.from([0x20, 0x04, 0x24, cfg, 0x2C, ot, 0x2C, to]);
  const d = Buffer.alloc(36 + caminho.length); let o = 0;
  d[o++] = 0x0A; d[o++] = 0x0E; d.writeUInt32LE(0, o); o += 4; d.writeUInt32LE(toIdMine, o); o += 4;
  d.writeUInt16LE(sc.connSerial, o); o += 2; d.writeUInt16LE(sc.vendor, o); o += 2; d.writeUInt32LE(sc.serial, o); o += 4;
  d[o] = 2; o += 4;
  d.writeUInt32LE(rpi, o); o += 4; d.writeUInt16LE((2 << 13) | otSize, o); o += 2;
  d.writeUInt32LE(rpi, o); o += 4; d.writeUInt16LE((2 << 13) | toSize, o); o += 2;
  d[o++] = 0x01; d[o++] = caminho.length / 2; caminho.copy(d, o);
  const msg = Buffer.concat([Buffer.from([C.SVC.ForwardOpen, 2, 0x20, 0x06, 0x24, 0x01]), d]);
  const r = await sc.sendRR(msg, `Forward_Open ${ot}/${to}`, [{ type: C.ITEM.SOCKADDR_TO, data: C.sockaddr(sc.udp.address().port, '0.0.0.0') }]);
  if (r.gs !== 0) throw new Error(`Forward Open ${to} recusado: 0x${(r.ext[0] || 0).toString(16).padStart(4, '0')} ${C.CM_TEXT[r.ext[0]] || ''}`);
  sc.io = { otId: r.data.readUInt32LE(0), toId: r.data.readUInt32LE(4), rpiMs: 20, inWords, outWords: soEntrada ? 0 : outWords, seq: 0, encSeq: 0, dest: { ip: sc.host, port: 2222 }, rx: 0, tx: 0, lastRx: Date.now() };
  sc.out = new Array(outWords).fill(0); sc.state = 'io';
  sc.ioTimer = setInterval(() => sc.sendIo(), 20);
}

// ---------------------------------------------------------------- tela
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.eds': 'application/octet-stream', '.st': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.szvd': 'application/octet-stream' };
const assinantes = new Set();
function json(res, cod, obj) { res.writeHead(cod, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function retrato() {
  const r = nucleo.retrato();
  r.ipHub = IP; r.portaModbus = modbus.porta; r.mensagens = mensagens.slice(-12); r.asm100 = nucleo.assembly100();
  r.eipConexoes = eip.conexoes();
  r.mestre = { estado: mestre.estado, erro: mestre.erro, e100: mestre.entradas100, e101: mestre.entradas101, feixes: mestre.feixes, conj: mestre.conj };
  return r;
}
function corpoJSON(req) {
  return new Promise((ok, falha) => {
    let c = ''; req.on('data', (d) => { c += d; if (c.length > 4e6) req.destroy(); });
    req.on('end', () => { try { ok(JSON.parse(c || '{}')); } catch (e) { falha(e); } });
  });
}
async function atender(req, res) {                 // o mesmo tratador serve à tela (HTTP) e ao celular de óculos (HTTPS, src/vr-servidor.js)
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/api/vr/botao' && req.method === 'POST') { try { return json(res, 200, botaoDoOculos(await corpoJSON(req))); } catch (e) { return json(res, 400, { ok: false, erro: 'pedido inválido' }); } }
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;            // /api/vr e /api/vr/pose
  if (url === '/api/estado') return json(res, 200, retrato());
  if (url === '/api/config') return json(res, 200, nucleo.configAtual());
  if (url === '/api/historico') return json(res, 200, nucleo.historicos());
  if (url === '/api/pacotes') return json(res, 200, { eip: eip.pacotes.slice(-40), modbus: modbus.telegramas });
  if (url === '/api/eventos') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(retrato())}\n\n`);
    res.write(vr.linhaPoses()); vr.assinante(req);
    assinantes.add(res); req.on('close', () => assinantes.delete(res));
    return;
  }
  if (url === '/api/comando' && req.method === 'POST') {
    try {
      const c = await corpoJSON(req);
      if (c.c === 'mestre') {
        if (c.op === 'ligar') await mestreLigar(); else if (c.op === 'desligar') await mestreDesligar();
        else if (c.op === 'feixes') { mestre.feixes = (c.feixes || []).map((v) => Math.max(0, Math.min(952, Number(v) || 0))).slice(0, 32); mestre.conj = (mestre.conj + 1) & 0xFFFF || 1; atualizarPedido(); }
        return json(res, 200, { ok: true, estado: mestre.estado, erro: mestre.erro });
      }
      if (c.c === 'rapido') {                       // botões rápidos: o CLP de teste sai de cena; o IP é o reservado pelo HUB
        if (mestre.estado !== 'parado') await mestreDesligar();
        if (c.op === 'preconfigurar') c.ip = IP && IP !== '0.0.0.0' ? IP : '127.0.0.1';
      }
      return json(res, 200, nucleo.comando(c));
    } catch (e) { return json(res, 400, { ok: false, erro: e.message }); }
  }
  if (url === '/docs/Keyence_2600_0101.eds' || url === '/docs/SZVSeries.ico' || url.startsWith('/docs/codesys/')) {
    const arq = path.resolve(__dirname, '.' + url);
    if (arq.startsWith(path.join(__dirname, 'docs')) && fs.existsSync(arq)) { res.writeHead(200, { 'Content-Type': MIME[path.extname(arq)] || 'application/octet-stream', 'Content-Disposition': `attachment; filename="${path.basename(arq)}"` }); return fs.createReadStream(arq).pipe(res); }
  }
  const arq = path.resolve(PUB, '.' + (url === '/' ? '/index.html' : url));
  if (!arq.startsWith(PUB) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
setInterval(() => {
  if (!assinantes.size) return;
  const msg = `data: ${JSON.stringify(retrato())}\n\n`;
  for (const r of assinantes) r.write(msg);
}, 100);
// espelho do óculos: as poses das cabeças saem 30x/s, só quando mudam (a câmera da tela do PC acompanha a cabeça)
setInterval(() => { if (!assinantes.size) return; const v = vr.eventoPoses(); if (v) for (const r of assinantes) r.write(v); }, 33);

// ---------------------------------------------------------------- realidade virtual no celular (óculos tipo VR Box)
// Quem entra "como pessoa" anda pela área e é DETECTADO pelo SZ-V, igual à pessoa do modo "Andar" da tela: a cada pose que o
// celular manda (15x/s), as pernas vão para o mundo do laser. Daí em diante é a cadeia de sempre: zona de proteção, tempo de
// resposta, OSSD, K1/K2, interlock. O celular não muda parâmetro nem mexe em objeto: existe, como uma pessoa de verdade, e, como
// uma pessoa de verdade, aperta as botoeiras da coluna de comando quando está junto dela (botaoDoOculos, logo abaixo).
// Pés = 12 cm atrás dos olhos (como na tela). Quem está no ponto "Do alto" (olhos acima de 2,2 m) ou entrou como "só câmera" não conta.
const PES_ATRAS_MM = 120;
function poseDoOculos(pose, saiu) {
  if (saiu || !pose.pessoa || !(pose.p[1] < 2.2)) { nucleo.visitante(pose.id, false); return; }
  const [qx, qy, qz, qw] = pose.q;
  let fx = -2 * (qx * qz + qw * qy), fz = -(1 - 2 * (qx * qx + qy * qy));     // para onde a cabeça aponta, no piso (cena: x, z)
  const n = Math.hypot(fx, fz), ant = nucleo.mundo.visitantes.get(pose.id);
  let ang = ant ? ant.ang : Math.PI / 2;
  if (n > 0.25) { fx /= n; fz /= n; ang = Math.atan2(-fz, fx); }                // olhando reto para o chão ou para o teto: mantém o rumo de antes
  const x = pose.p[0] * 1000 - Math.cos(ang) * PES_ATRAS_MM, y = -pose.p[2] * 1000 - Math.sin(ang) * PES_ATRAS_MM;
  nucleo.visitante(pose.id, true, x, y, ang);
}
// Botoeiras da coluna de comando apertadas por quem está de óculos (POST /api/vr/botao { id, botao }). Pedido do Samuel na 1.5.2: quem
// invade a zona e para o robô precisa dar RESET e PARTIDA sem tirar o óculos. Vale o que vale para o operador de verdade:
//   - só aperta quem é uma pessoa na célula (tem as pernas no mundo do laser): "só câmera" e quem olha do alto não apertam;
//   - só aperta quem está junto da coluna, do lado da porta (core/szv-colisao.js: alcancaBotao, com 250 mm de folga pelo atraso da pose);
//   - RESET, PARTIDA e PARADA são um toque de 350 ms, solto aqui mesmo (o Wi-Fi pode cair com o botão apertado; o RESET do SZ-V pede 100 ms);
//   - a emergência é o cogumelo com trava: um pedido aciona, outro destrava.
// Daí em diante é o mesmo botão que o mouse aperta na tela do PC (nucleo.botoes): com CLP, é o CLP que lê S1/S2/S3/S0 e decide.
const COLISAO = require('./public/core/szv-colisao.js');
const soltarBotao = {}, ultimoAperto = new Map();
function botaoDoOculos(d) {
  const id = String((d && d.id) || ''), bt = String((d && d.botao) || ''), b = Object.prototype.hasOwnProperty.call(COLISAO.BOTOEIRAS, bt) ? COLISAO.BOTOEIRAS[bt] : null;
  if (!b) return { ok: false, erro: 'Botão desconhecido' };
  const v = nucleo.mundo.visitantes.get(id);
  if (!v) return { ok: false, erro: 'Só quem entrou como pessoa aperta botão' };
  if (!COLISAO.alcancaBotao(bt, v.c[0] + Math.cos(v.ang) * PES_ATRAS_MM, v.c[1] + Math.sin(v.ang) * PES_ATRAS_MM, 250)) return { ok: false, erro: 'Chegue mais perto da coluna de comando' };
  const agora = Date.now(); if (agora - (ultimoAperto.get(id) || 0) < 400) return { ok: false, erro: 'Espere um instante' };
  if (ultimoAperto.size > 60) ultimoAperto.clear(); ultimoAperto.set(id, agora);
  if (bt === 'emerg') { const novo = !nucleo.botoes.emerg; nucleo.comando({ c: 'botao', id: 'emerg', v: novo }); log(`coluna de comando: emergência ${novo ? 'acionada' : 'destravada'} por quem está de óculos`); return { ok: true, botao: bt, v: novo }; }
  nucleo.comando({ c: 'botao', id: bt, v: true }); clearTimeout(soltarBotao[bt]); soltarBotao[bt] = setTimeout(() => nucleo.comando({ c: 'botao', id: bt, v: false }), 350);
  log(`coluna de comando: ${b.nome} apertado por quem está de óculos`);
  return { ok: true, botao: bt, v: true };
}
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: IP, aoPose: poseDoOculos,
  nome: 'Simulador Keyence SZ-V (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === '1',
  desligada: process.env.SIM_SEM_VR === '1',
});

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`SZ-V32N pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | IP do equipamento: ${IP}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });
});

function encerrar() { log('encerrando'); mestreDesligar(); vr.fechar(); clearTimeout(timerGravar); try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_DADOS, JSON.stringify(Object.assign({ __layout: LAYOUT }, nucleo.paraGravar()))); } catch (_) { /* */ } setTimeout(() => process.exit(0), 300); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
