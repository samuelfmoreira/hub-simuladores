'use strict';
// Planta piloto de controle PID — servidor do simulador (contrato do HUB: SIM_HTTP_PORT, SIM_IP, HUB=1).
// O núcleo roda aqui; a tela recebe o estado por SSE. Sem dependências.
//  - Instrumentos e válvula: cliente Modbus TCP (o CLP é o servidor, porta 502). Criar todos os endereços é opcional.
//  - Inversor CFW500 da bomba: adapter EtherNet/IP (TCP/UDP 44818 e UDP 2222) no IP do simulador (SIM_IP ou --ip).
//  - Realidade virtual: a mesma tela sai por HTTPS na porta da tela + 5000.
// Variáveis: SIM_VR_PORT · SIM_SEM_VR=1 · SIM_SEM_EIP=1 (não abre o EtherNet/IP) · SIM_SEM_GRAVAR=1 (testes: não lê nem grava data/).
const http = require('http'), fs = require('fs'), path = require('path');
const { criarNucleo, DT, ESTRATEGIAS, MISSOES } = require('./src/nucleo');
const { CAT, TX, LACOS, ATUADORES, FALHAS } = require('./src/catalogo');
const { ESCRITA, LEITURA } = require('./src/mapa');
const { DISP, PONTOS } = require('./src/painel');
const { criarPonte } = require('./src/modbus');
const { AdapterEIP } = require('./src/eip/adapter');
const { LIST: PARAMS } = require('./src/drive/params');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const pacote = require('./package.json');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PORTA_WEB = Number(arg('http', process.env.SIM_HTTP_PORT || process.env.PORT || 3490));
const IP = arg('ip', process.env.SIM_IP || '0.0.0.0');
const PUB = path.join(__dirname, 'public'), DADOS = path.join(__dirname, 'data');
const ARQ_ESTADO = path.join(DADOS, 'estado.json'), ARQ_REDE = path.join(DADOS, 'rede.json');
const mensagens = [];
const log = (m) => { const l = `[${new Date().toLocaleTimeString('pt-BR')}] ${m}`; console.log(l); mensagens.push(l); if (mensagens.length > 80) mensagens.shift(); };
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
const lerJson = (arq) => { if (SEM_GRAVAR) return null; try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch (e) { return null; } };
const gravarJson = (arq, o) => { if (SEM_GRAVAR) return; try { fs.mkdirSync(DADOS, { recursive: true }); fs.writeFileSync(arq, JSON.stringify(o, null, 1)); } catch (e) { log('não consegui gravar ' + path.basename(arq) + ': ' + e.message); } };

let nucleo = criarNucleo(lerJson(ARQ_ESTADO), { log });
let rede = Object.assign({ host: '192.168.100.10', porta: 502, unidade: 1, ativo: false }, lerJson(ARQ_REDE) || {});
const ponte = criarPonte({ escrita: ESCRITA, leitura: LEITURA, log });
if (rede.demo) { rede.ativo = false; rede.demo = false; rede.host = '192.168.100.10'; rede.porta = 502; }                 // o CLP virtual não volta sozinho ao reabrir
if (rede.ativo && nucleo.retrato().comando === 'clp') ponte.configurar(rede); else rede.ativo = false;

// ---------- EtherNet/IP do inversor ----------
let eip = null;
function ligarEip() {
  if (process.env.SIM_SEM_EIP === '1') return;
  try {
    eip = new AdapterEIP(nucleo.drive, { bindIp: IP });
    eip.on('erro', (m) => log('EtherNet/IP: ' + m));
    eip.iniciar(); log(`Inversor CFW500 em EtherNet/IP: ${IP === '0.0.0.0' ? 'todas as placas de rede' : IP}, portas 44818 (TCP/UDP) e 2222 (UDP). Arquivo EDS na pasta eds/.`);
  } catch (e) { eip = null; log('EtherNet/IP não iniciou: ' + e.message); }
}
ligarEip();
// o cabo de rede passa pelo switch SW1 do painel: sem o F3 (ou sem energia no inversor) o CLP perde a comunicação
let eipCaido = false;
setInterval(() => {
  const viva = nucleo.redeViva() && nucleo.drive.ligado;
  if (!viva && eip) { try { eip.parar(); } catch (e) { /* segue */ } eip = null; eipCaido = true; log('EtherNet/IP do inversor fora do ar: ' + (nucleo.redeViva() ? 'o inversor está sem energia.' : 'o switch SW1 está sem os 24 Vcc.')); }
  else if (viva && !eip && eipCaido) { eipCaido = false; ligarEip(); }
}, 200);

// ---------- laço de simulação (com aceleração do tempo) ----------
let tAnt = Date.now(), resto = 0, guardado = '';
setInterval(() => {
  const agora = Date.now(); resto += Math.min(0.25, (agora - tAnt) / 1000) * nucleo.tempo(); tAnt = agora;
  let n = Math.min(4000, Math.floor(resto / DT)); resto -= n * DT; if (resto > 1) resto = 0;
  while (n-- > 0) nucleo.passo(DT);
}, 20);
setInterval(() => { const s = JSON.stringify(nucleo.guardar()); if (s !== guardado) { guardado = s; gravarJson(ARQ_ESTADO, nucleo.guardar()); } }, 3000);

// ---------- ponte Modbus com o CLP ----------
let ocupado = false;
async function cicloClp() {
  if (rede.ativo && !nucleo.redeViva()) nucleo.comando({ t: 'clp', online: false });                        // switch desligado: o CLP some da rede
  else if (!ocupado && rede.ativo) {
    ocupado = true;
    try {
      const r = nucleo.retrato(), vals = {};
      for (const it of ESCRITA) vals[it.nome] = Math.max(0, Math.min(65535, Math.round(it.de(r, nucleo) * it.escala)));
      await ponte.ciclo(vals, (lidos) => {
        const c = { t: 'clp', online: true };
        if (lidos.FY_01 != null) c.fv = lidos.FY_01 / 100; if (lidos.TY_01 != null) c.ty = lidos.TY_01 / 100;
        if (lidos.SY_01 != null) c.sy = lidos.SY_01 / 100; if (lidos.CMD_B01 != null) c.di1 = lidos.CMD_B01 !== 0;
        nucleo.comando(c);
      });
      if (ponte.situacao().estado !== 'conectado') nucleo.comando({ t: 'clp', online: false });
    } finally { ocupado = false; }
  }
  setTimeout(cicloClp, 100);
}
cicloClp();
// ---------- CLP virtual de demonstração e "zerar tudo" ----------
const { criarClpDemo } = require('./src/clp-demo');
const clpDemo = criarClpDemo({ log, tempo: () => nucleo.tempo(), drive: () => nucleo.drive, hostEip: () => (eip ? (eip.bindIp && eip.bindIp !== '0.0.0.0' ? eip.bindIp : '127.0.0.1') : null) });
async function demonstrar() {                                          // deixa tudo pronto e põe o CLP virtual para controlar: é só olhar o processo rodando
  nucleo.painel.fabrica(); nucleo.comando({ t: 'falha', v: 0 }); nucleo.comando({ t: 'comissionar', v: 'pronto' });
  const e = await clpDemo.ligar(); clpDemo.operar({ bomba: true, autoFIC: true, autoPIC: true, autoLIC: true, autoTIC: true, spVazao: 10, spPressao: 1.2, spNivel: 40, spTemp: 40 });
  aplicarRede({ host: e.host, porta: e.porta, unidade: 1, ativo: true, demo: true });
  nucleo.comando({ t: 'hv', v: 40 }); nucleo.comando({ t: 'aquecedor', v: true }); nucleo.comando({ t: 'rearme' });
  log('DEMONSTRAÇÃO: instrumentos e inversor configurados; o CLP virtual controla pressão (inversor), nível em cascata com a vazão (válvula) e temperatura (aquecedor).');
}
async function zerarTudo() {                                           // do zero: instrumentos e inversor como vieram na caixa, sem CLP, missões por fazer
  await clpDemo.desligar(); rede = { host: '192.168.100.10', porta: 502, unidade: 1, ativo: false }; ponte.configurar(null); gravarJson(ARQ_REDE, rede);
  if (eip) { try { eip.parar(); } catch (e) { /* segue */ } eip = null; } eipCaido = false;
  nucleo = criarNucleo(null, { log }); guardado = ''; ligarEip(); nucleo.comando({ t: 'comissionar', v: 'fabrica' });
  log('TUDO ZERADO: instrumentos e inversor de fábrica, malhas em manual, bomba parada, sem CLP. Configure cada instrumento, parametrize o inversor, ligue o seu CLP e teste.');
}
function aplicarRede(c) {
  if (!c.demo && clpDemo.ligado()) clpDemo.desligar().then(() => { if (!rede.ativo) nucleo.drive.erroComunicacao(false, '', 'eip'); });   // qualquer mudança feita à mão tira o CLP virtual; os controladores internos assumem sem alarme de rede
  rede.demo = !!c.demo;
  rede.host = String(c.host == null ? rede.host : c.host).trim().slice(0, 64); rede.porta = Math.max(1, Math.min(65535, Number(c.porta) || 502));
  rede.unidade = Math.max(0, Math.min(255, Number(c.unidade) || 1)); rede.ativo = !!c.ativo;
  gravarJson(ARQ_REDE, rede);
  nucleo.comando({ t: 'comando', v: rede.ativo ? 'clp' : 'interno' });
  ponte.configurar(rede.ativo ? rede : null); if (!rede.ativo) nucleo.comando({ t: 'clp', online: false });
  log(rede.ativo ? `Procurando o CLP em ${rede.host}:${rede.porta}… Os controladores internos ficaram só observando.` : 'Comunicação com o CLP desligada: controladores internos no comando.');
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.st': 'text/plain; charset=utf-8', '.eds': 'text/plain; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const clientes = new Set();
function corpo(req) { return new Promise((res) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 1e5) req.destroy(); }); req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch (e) { res({}); } }); }); }
const json = (res, o, cod) => { res.writeHead(cod || 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
function arquivo(res, base, rel) {
  const alvo = path.normalize(path.join(base, rel));
  if (!alvo.startsWith(base)) { res.writeHead(403); return res.end(); }
  fs.stat(alvo, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); return res.end('não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(alvo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(alvo).pipe(res);
  });
}
function situacaoEip() { if (!eip) return { ligado: false }; try { const e = eip.estado(); return { ligado: true, ip: e.ipEfetivo, estado: e.estadoIf, leds: e.leds, conexoes: e.conexoes.map((c) => ({ ip: c.ip, rpi: c.rpiOT, tipo: c.tipo })), saidas: e.saidas, entradas: e.entradas, p0801: e.p0801 }; } catch (e) { return { ligado: false }; } }
const quadro = () => JSON.stringify({ r: nucleo.retrato(), clp: ponte.situacao(), eip: situacaoEip(), rede, demo: clpDemo.situacao() });
setInterval(() => { if (!clientes.size) return; const q = `data: ${quadro()}\n\n`; for (const c of clientes) c.write(q); }, 100);
setInterval(() => { if (!clientes.size) return; const v = vr.eventoPoses(); if (v) for (const c of clientes) c.write(v); }, 33);   // espelho do óculos

async function atender(req, res) {
  try {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (fluxoVR.tratar(req, res, url)) return;                         // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
    if (vr.tratar(req, res, url)) return;                              // /api/vr e /api/vr/pose
    if (url === '/api/eventos') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`data: ${quadro()}\n\n`); res.write(vr.linhaPoses()); vr.assinante(req); clientes.add(res); req.on('close', () => clientes.delete(res)); return;
    }
    if (url === '/api/estado') return json(res, JSON.parse(quadro()));
    if (url === '/api/info') return json(res, { versao: pacote.version, painel: { disp: DISP, pontos: PONTOS }, cat: CAT, tx: TX, lacos: LACOS, atuadores: ATUADORES, falhas: FALHAS.map(({ id, nome, pista }) => ({ id, nome, pista })), estrategias: ESTRATEGIAS, missoes: MISSOES, escrita: ESCRITA.map(({ de, ...o }) => o), leitura: LEITURA, ip: IP, mensagens });
    if (url === '/api/params') return json(res, PARAMS.filter((p) => !p.oculto).map((p) => ({ n: p.n, nome: p.nome || p.d || '', v: nucleo.drive.get(p.n), def: p.def, min: p.min, max: p.max, ro: !!p.ro })));
    if (req.method === 'POST' && url === '/api/cmd') return json(res, nucleo.comando(await corpo(req)));
    if (req.method === 'POST' && url === '/api/rede') { aplicarRede(await corpo(req)); return json(res, { ok: true }); }
    if (req.method === 'POST' && url === '/api/demo') { const c = await corpo(req); if (c.acao === 'ligar') { await demonstrar(); return json(res, { ok: true }); } if (c.acao === 'desligar') { aplicarRede({ ativo: false }); return json(res, { ok: true }); } if (c.acao === 'operar') return json(res, clpDemo.ligado() ? clpDemo.operar(c) : { ok: false, msg: 'O CLP virtual está desligado.' }); return json(res, { ok: false, msg: 'ação desconhecida' }); }
    if (req.method === 'POST' && url === '/api/zerar') { await zerarTudo(); return json(res, { ok: true }); }
    if (req.method === 'POST' && url === '/api/restaurar') {
      await clpDemo.desligar(); rede.ativo = false; rede.demo = false; ponte.configurar(null);
      for (const a of [ARQ_ESTADO, ARQ_REDE, path.join(DADOS, 'eeprom.json')]) { try { fs.rmSync(a, { force: true }); } catch (e) { /* segue */ } }
      if (eip) { try { eip.parar(); } catch (e) { /* segue */ } eip = null; }
      nucleo = criarNucleo(null, { log }); guardado = ''; ligarEip(); log('Simulador restaurado ao original.'); return json(res, { ok: true });
    }
    if (url === '/' || url === '/index.html') return arquivo(res, PUB, 'index.html');
    if (url === '/icone.svg' || url === '/GUIA.md') return arquivo(res, __dirname, url.slice(1));
    if (url.startsWith('/guia/') || url.startsWith('/docs/') || url.startsWith('/eds/')) return arquivo(res, __dirname, url.slice(1));
    return arquivo(res, PUB, url.slice(1));
  } catch (e) { log('erro: ' + e.message); json(res, { ok: false, msg: e.message }, 500); }
}
const vr = criarVR({ atender, portaTela: PORTA_WEB, pastaDados: DADOS, log, ipSim: process.env.SIM_IP, nome: 'Planta piloto de controle PID (HUB de Simuladores)', porta: Number(process.env.SIM_VR_PORT) || undefined, semGravar: SEM_GRAVAR, desligada: process.env.SIM_SEM_VR === '1' });
http.createServer(atender).on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} já está em uso` : e.message); process.exit(1); })
  .listen(PORTA_WEB, '0.0.0.0', () => log(`Planta piloto de controle PID v${pacote.version} pronta: http://localhost:${PORTA_WEB}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { try { vr.fechar(); if (eip) eip.parar(); } catch (e) { /* saindo */ } process.exit(0); });
