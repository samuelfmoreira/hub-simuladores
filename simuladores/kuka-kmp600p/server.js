'use strict';
/**
 * KUKA KMP 600P (AMR) com KUKA.AMR Fleet: servidor do simulador (padrão do HUB de simuladores).
 *
 * Contrato do HUB:
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3460)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_IP         não usado para servidor: este simulador é CLIENTE Modbus TCP (como o ECS do Fleet), o CLP é o servidor
 * Dados do usuário só em data/ (preservarAoAtualizar; "Restaurar original" apaga a pasta).
 *
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 *   SIM_SEM_GRAVAR=1  não lê nem grava nada em data/ (testes)
 * Sem dependências: http + Server-Sent Events (tela ao vivo) + POST /api/comando.
 * API padrão do Fleet ("KUKA-interface", manual do Fleet cap. 7): POST /interfaces/api/amr/<nome>
 * O núcleo (src/nucleo.js) roda em passo fixo de 2 ms, sempre, com ou sem tela aberta.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Nucleo } = require('./src/nucleo');
const TG = require('./src/tags');
const M = require('./src/mapa');
const { createModbusClient } = require('./src/modbus/modbus-client');
const { criarClpModbusFalso } = require('./src/modbus/clp-modbus-fake');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const { criarDemonstracao } = require('./src/demonstracao');

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3460);
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ_DADOS = path.join(PASTA_DADOS, 'config.json');
const LAYOUT = 'v1';                                  // mude quando o significado dos dados gravados mudar (migração)
const VERSAO = require('./package.json').version;

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"

// ---------------------------------------------------------------- dados do usuário
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
function lerDados() {
  if (SEM_GRAVAR) return {};
  try {
    const d = JSON.parse(fs.readFileSync(ARQ_DADOS, 'utf8'));
    if (d.__layout !== LAYOUT) { log('dados gravados por uma versão antiga foram descartados'); return {}; }
    delete d.__layout; return d;
  } catch (_) { return {}; }
}
let timerGravar = null;
function gravarDados(obj) {
  if (SEM_GRAVAR) return;
  clearTimeout(timerGravar);
  timerGravar = setTimeout(() => {
    try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_DADOS, JSON.stringify(Object.assign({ __layout: LAYOUT }, obj), null, 1)); }
    catch (e) { log(`não consegui gravar os dados: ${e.message}`); }
  }, 400);
}

// ---------------------------------------------------------------- núcleo da simulação
const nucleo = new Nucleo({ salvos: lerDados(), aoGravar: gravarDados, log });
nucleo.fleet.agora = () => Date.now();
const PASSO = 0.002;
let ultimo = process.hrtime.bigint(), sobra = 0;
setInterval(() => {
  const agora = process.hrtime.bigint();
  let dt = Number(agora - ultimo) / 1e9; ultimo = agora;
  sobra += Math.min(dt, 0.1);                            // o que não fechou um passo de 2 ms fica para a próxima volta
  while (sobra >= PASSO) { nucleo.passo(PASSO); sobra -= PASSO; }
}, 10);

// ---------------------------------------------------------------- [PROTOCOLO] cliente Modbus TCP (papel do ECS do Fleet)
const rede = { desejada: false, conectando: false, cliente: null, demo: null, demoPorta: 0, alvo: '', ultimoErro: '', escritas: 0, leituras: 0, quedas: 0, hbClp: null, tHb: 0, clpParado: false, vigiarHb: true, tRetry: 0 };
let enviado = {}, tHolding = 0, tRefresh = 0, lidos = {};

async function conectar(host, port, unitId) {
  if (rede.conectando) return; rede.conectando = true; rede.desejada = true;
  await desconectar(true);
  rede.alvo = `${host}:${port} · Unit ID ${unitId}`;
  const c = createModbusClient({ host, port, unitId, periodoMs: nucleo.cfg.pollMs, timeoutMs: 1500 });
  c.on('leitura', (l) => { lidos[l.tag] = l.valor; rede.leituras++; });
  c.on('conexao', (ok) => { if (!ok && rede.cliente === c) { rede.cliente = null; rede.quedas++; rede.ultimoErro = 'a conexão com o CLP caiu'; nucleo.redeCaiu(); lidos = {}; log('conexão Modbus com o CLP caiu'); } });
  try {
    await c.conectar();
    rede.cliente = c; rede.ultimoErro = ''; enviado = {}; lidos = {}; rede.hbClp = null; rede.tHb = 0; rede.clpParado = false;
    nucleo.redeConectou(); log(`conectado ao CLP em ${rede.alvo} (cliente Modbus TCP, varredura de ${nucleo.cfg.pollMs} ms)`);
  } catch (e) { rede.ultimoErro = e.message; nucleo._ev(`Não consegui conectar ao CLP em ${host}:${port}: ${e.message}`, 'aviso'); }
  rede.conectando = false;
}
async function desconectar(interno) {
  if (!interno) rede.desejada = false;
  const c = rede.cliente; rede.cliente = null;
  if (c) { try { await c.desconectar(); } catch (_) { /* ok */ } nucleo.redeCaiu(); lidos = {}; if (!interno) log('desconectado do CLP'); }
}
async function ligarDemo() {
  if (!rede.demo) {
    let ultimoErro = null;
    // [HUB] Modbus TCP sempre na porta 502, cada servidor num endereço próprio: o CLP de demonstração fica em 127.0.0.46:502;
    // se não der (502 ocupada ou loopback restrito), reserva em 127.0.0.1:1502 a 1506 (o endereço original do pacote).
    for (const [h, p] of [['127.0.0.46', 502], ['127.0.0.1', 1502], ['127.0.0.1', 1503], ['127.0.0.1', 1504], ['127.0.0.1', 1505], ['127.0.0.1', 1506]]) {
      const f = criarClpModbusFalso({ port: p, host: h });
      try { await f.iniciar(); rede.demo = f; rede.demoPorta = p; rede.demoHost = h; break; } catch (e) { ultimoErro = e; }
    }
    if (!rede.demo) throw new Error(`não consegui abrir o CLP de demonstração: ${ultimoErro && ultimoErro.message}`);
    log(`CLP de demonstração ligado em ${rede.demoHost}:${rede.demoPorta}`);
  }
  await conectar(rede.demoHost, rede.demoPorta, 1);
}
async function desligarDemo() { await desconectar(false); if (rede.demo) { await rede.demo.parar(); rede.demo = null; rede.demoPorta = 0; log('CLP de demonstração desligado'); } }
// Demonstração de um clique (botão "Demonstração" do topo): CLP virtual + KMP em automático + partida S1 + chamada B1.
const demonstracao = criarDemonstracao({ nucleo, ligarClp: ligarDemo, desligarClp: desligarDemo, clpLigado: () => !!rede.demo && !!rede.cliente, espera: (seg) => new Promise((r) => setTimeout(r, seg * 1000)), log });

// laço de troca: bits na hora (FC15), palavras a cada varredura (FC16); leitura FC2 + FC4 pelo cliente
setInterval(async () => {
  // reconexão automática
  if (rede.desejada && !rede.cliente && !rede.conectando && !rede.demo) { rede.tRetry += 0.05; if (rede.tRetry >= 3) { rede.tRetry = 0; conectar(nucleo.cfg.ipClp, nucleo.cfg.portaClp, nucleo.cfg.unitId); } }
  const c = rede.cliente; if (!c) return;
  // vigia do heartbeat do CLP: parado por 3 s = CLP em STOP, saídas em estado seguro
  if (lidos.HB_CLP !== rede.hbClp) { rede.hbClp = lidos.HB_CLP; rede.tHb = 0; if (rede.clpParado) { rede.clpParado = false; nucleo._ev('HB_CLP voltou a contar: CLP em RUN.'); } } else rede.tHb += 0.05;
  if (rede.vigiarHb && rede.tHb > 3 && !rede.clpParado) { rede.clpParado = true; nucleo.clp = {}; nucleo._ev('HB_CLP parado há 3 s: o Fleet trata o CLP como parado (STOP) e as saídas vão para o estado seguro. Programe o heartbeat (guia, parte 4).', 'aviso'); }
  if (!(rede.vigiarHb && rede.clpParado)) nucleo.entradasClp(lidos); else nucleo.clp = {};
  const s = nucleo.saidasParaClp(), itens = [];
  tHolding += 50; tRefresh += 50;
  const tudo = tRefresh >= 2000; if (tudo) tRefresh = 0;
  const bits = TG.doSim.filter((t) => t.mb.t === 'coil'), pal = TG.doSim.filter((t) => t.mb.t === 'holding');
  if (tudo || bits.some((t) => enviado[t.nome] !== s[t.nome])) for (const t of bits) { itens.push({ tag: t.nome, valor: s[t.nome] }); enviado[t.nome] = s[t.nome]; }
  if (tHolding >= nucleo.cfg.pollMs) { tHolding = 0; if (tudo || pal.some((t) => enviado[t.nome] !== s[t.nome])) for (const t of pal) { itens.push({ tag: t.nome, valor: s[t.nome] }); enviado[t.nome] = s[t.nome]; } }
  if (itens.length) { try { await c.escrever(itens); rede.escritas++; } catch (e) { rede.ultimoErro = e.message; enviado = {}; } }
}, 50);

// callbacks de status de missão (missionStateCallback, cap. 7.1.8): POST para a URL configurada, se houver
setInterval(() => {
  const lista = nucleo.fleet.drenarCallbacks(); const url = nucleo.fleet.cfg.callbackUrl;
  if (!lista.length || !/^http:\/\//i.test(url || '')) return;
  for (const cb of lista) {
    try {
      const u = new URL(url), corpo = JSON.stringify(cb);
      const rq = http.request({ host: u.hostname, port: u.port || 80, path: u.pathname + u.search, method: 'POST', timeout: 2000, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corpo) } }, (r) => r.resume());
      rq.on('error', () => {}); rq.on('timeout', () => rq.destroy()); rq.end(corpo);
    } catch (_) { /* URL inválida */ }
  }
}, 200);

function retrato() {
  const r = nucleo.retrato(), st = rede.cliente ? rede.cliente.status() : null;
  r.versao = VERSAO; r.vrInterage = vrInterage; r.demo = demonstracao.retrato();
  r.rede = { conectado: !!rede.cliente, desejada: rede.desejada, alvo: rede.alvo, demo: !!rede.demo, demoPorta: rede.demoPorta, ultimoErro: rede.ultimoErro || (st && st.ultimoErro) || '', escritas: rede.escritas, leituras: rede.leituras,
    transacoes: st ? st.transacoes : 0, erros: st ? st.erros : 0, quedas: rede.quedas, clpParado: rede.clpParado, vigiarHb: rede.vigiarHb, hbClp: rede.hbClp == null ? null : rede.hbClp };
  return r;
}

async function comando(c) {
  switch (c.tipo) {
    case 'conectar': if (rede.demo) await desligarDemo(); nucleo.comando({ tipo: 'cfgRede', ipClp: c.ip || nucleo.cfg.ipClp, portaClp: c.porta || nucleo.cfg.portaClp, unitId: c.unitId || nucleo.cfg.unitId, pollMs: c.pollMs || nucleo.cfg.pollMs });
      await conectar(nucleo.cfg.ipClp, nucleo.cfg.portaClp, nucleo.cfg.unitId); return { ok: !!rede.cliente, erro: rede.cliente ? undefined : rede.ultimoErro };
    case 'desconectar': if (rede.demo) await desligarDemo(); else await desconectar(false); return { ok: true };
    case 'demonstracao': if (c.ligar === false) { await demonstracao.sair(); return { ok: true }; } demonstracao.comecar(); return { ok: true };       // o roteiro segue sozinho; o andamento vai no estado (demo)
    case 'clpDemo': try { if (c.ligar) await ligarDemo(); else await desligarDemo(); return { ok: true }; } catch (e) { return { ok: false, erro: e.message }; }
    case 'set_vr': vrInterage = !!c.interage; log(`Interação pelo óculos ${vrInterage ? 'liberada' : 'desligada'} na tela do PC.`); return { ok: true };
    case 'vigiarHb': rede.vigiarHb = !!c.v; if (!rede.vigiarHb) rede.clpParado = false; return { ok: true };
    default: return nucleo.comando(c);
  }
}

// ---------------------------------------------------------------- tela (arquivos estáticos + API)
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.st': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const assinantes = new Set();

function json(res, cod, obj) { res.writeHead(cod, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(obj)); }
function corpoJson(req, cb) {
  let corpo = '';
  req.on('data', (d) => { corpo += d; if (corpo.length > 1e6) req.destroy(); });
  req.on('end', () => { let o = null; try { o = JSON.parse(corpo || '{}'); } catch (e) { return cb(e); } cb(null, o); });
}

// ---- comandos do óculos: lista fechada (botoeiras de chamada, S1/S2/S3, emergência S0 e a posição de quem anda), e só enquanto
// a tela do PC permitir. Botão de impulso é solto pelo servidor: se o celular perder o Wi-Fi com o botão apertado, ele não fica preso.
let vrInterage = true; const pulsosVR = {}, NOME_BOTAO = { b1: 'chamada da linha', b2: 'chamada da injetora', b3: 'chamada da célula', s1: 'S1 LIGA', s2: 'S2 DESLIGA', s3: 'S3 RESET' };
function comandoVR(d) {
  if (!vrInterage) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  if (d.tipo === 'botao' && NOME_BOTAO[d.k]) {
    nucleo.comando({ tipo: 'botao', k: d.k, v: true }); clearTimeout(pulsosVR[d.k]); pulsosVR[d.k] = setTimeout(() => nucleo.comando({ tipo: 'botao', k: d.k, v: false }), 700);
    log(`Óculos: botão ${NOME_BOTAO[d.k]}.`); nucleo._ev(`Óculos: botão ${NOME_BOTAO[d.k]}.`); return { ok: true };
  }
  if (d.tipo === 'emergencia') { nucleo.comando({ tipo: 'botao', k: 's0', v: !!d.valor }); log(`Óculos: emergência S0 ${d.valor ? 'acionada' : 'destravada'}.`); nucleo._ev(`Óculos: emergência S0 ${d.valor ? 'acionada' : 'destravada'}.`, d.valor ? 'aviso' : 'info'); return { ok: true }; }
  if (d.tipo === 'pessoa' && /^[A-Za-z0-9]{4,24}$/.test(String(d.id || ''))) return d.sair ? nucleo.comando({ tipo: 'pessoa', id: d.id, sair: true }) : (isFinite(+d.x) && isFinite(+d.y) ? nucleo.comando({ tipo: 'pessoa', id: d.id, x: +d.x, y: +d.y }) : { ok: false, erro: 'posição inválida' });
  return { ok: false, erro: 'comando não aceito pelo óculos' };
}
function atender(req, res) {
  const [caminho, consulta] = (req.url || '/').split('?');
  const url = decodeURIComponent(caminho);
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;               // /api/vr e /api/vr/pose
  if (req.method === 'POST' && url === '/api/vr/comando') {
    let corpo = ''; req.on('data', (d) => { corpo += d; if (corpo.length > 500) req.destroy(); });
    req.on('end', () => { let resp; try { resp = comandoVR(JSON.parse(corpo || '{}')) || { ok: true }; } catch (e) { resp = { ok: false, erro: 'pedido inválido' }; } res.writeHead(resp.ok ? 200 : 403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp)); });
    return;
  }
  if (url === '/api/estado') return json(res, 200, retrato());
  if (url === '/api/slam/mapa') return json(res, 200, { versao: nucleo.slam.versao, rle: nucleo.slam.g ? nucleo.slam.rle() : null });      // a grade do mapa em construção (a tela busca quando a versão muda)
  if (url === '/api/mapa') return json(res, 200, { ...M.paraTela(), corpos: nucleo.fixos.map((c) => ({ nome: c.nome, r: c.r })) });
  if (url === '/api/tags') return json(res, 200, { tags: TG.tabelaDocs(), slave: TG.SLAVE });
  if (url === '/api/eventos') {        // estado ao vivo, 20 vezes por segundo
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(retrato())}\n\n`);
    res.write(vr.linhaPoses()); vr.assinante(req);
    assinantes.add(res); req.on('close', () => assinantes.delete(res));
    return;
  }
  if (url === '/api/comando' && req.method === 'POST') {
    return corpoJson(req, async (e, o) => { if (e) return json(res, 400, { ok: false, erro: 'JSON inválido' }); try { json(res, 200, await comando(o)); } catch (er) { json(res, 400, { ok: false, erro: er.message }); } });
  }
  // API padrão do KUKA.AMR Fleet (cap. 7). O cabeçalho Authorization é aceito e ignorado (o simulador não tem usuários).
  const mApi = url.match(/^\/interfaces\/api\/amr\/([A-Za-z]+)$/);
  if (mApi) {
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' }); return res.end(); }
    if (req.method === 'GET') { const q = Object.fromEntries(new URLSearchParams(consulta || '')); return json(res, 200, nucleo.fleet.api(mApi[1], q)); }
    return corpoJson(req, (e, o) => json(res, 200, e ? { data: null, code: '100002', message: 'The input value is incorrect or unacceptable: invalid JSON', success: false } : nucleo.fleet.api(mApi[1], o)));
  }
  // arquivos estáticos (public/, docs/ e guia/)
  let arq = path.resolve(PUB, '.' + (url === '/' ? '/index.html' : url));
  const extra = ['docs', 'guia'].find((p) => url.startsWith(`/${p}/`));          // arquivos para o CLP e figuras do guia ficam fora de public/
  if (extra) { arq = path.resolve(__dirname, '.' + url); if (!arq.startsWith(path.join(__dirname, extra))) { res.writeHead(404); return res.end(); } }
  else if (!arq.startsWith(PUB)) { res.writeHead(404); return res.end(); }
  if (!fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
setInterval(() => {
  if (!assinantes.size) return;
  const msg = `data: ${JSON.stringify(retrato())}\n\n`;
  for (const r of assinantes) r.write(msg);
  const v = vr.eventoPoses(); if (v) for (const r of assinantes) r.write(v);
}, 50);
const vr = criarVR({ atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP || '', nome: 'Simulador KUKA KMP 600P (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined, semGravar: SEM_GRAVAR, desligada: process.env.SIM_SEM_VR === '1' });

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`KUKA KMP 600P pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | cliente Modbus TCP, CLP padrão ${nucleo.cfg.ipClp}:${nucleo.cfg.portaClp}`);
  log(`API do Fleet: POST http://localhost:${PORTA_WEB}/interfaces/api/amr/submitMission (e jobQuery, robotQuery, missionCancel...)`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') {
    require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
  }
});

function encerrar() { log('encerrando'); vr.fechar(); clearTimeout(timerGravar); if (SEM_GRAVAR) return setTimeout(() => process.exit(0), 200); try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_DADOS, JSON.stringify(Object.assign({ __layout: LAYOUT }, nucleo.paraGravar()), null, 1)); } catch (_) { /* ok */ } setTimeout(() => process.exit(0), 200); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
