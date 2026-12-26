/**
 * INSTRUMENTAÇÃO ANALÓGICA 4–20 mA (Smar LD301 · TT301 · FY301) — skid de aquecimento TQ-101
 *
 *   Navegador ⇄ HTTP (eventos SSE + comandos POST) ⇄ server.js ⇄ Modbus TCP (CLIENTE) ⇄ CLP (SERVIDOR, porta 502)
 *
 * Sem dependências: só o Node. Não precisa de "npm install".
 * O simulador é a MÁQUINA (faz o papel do cartão de E/S remoto):
 *   - ESCREVE no CLP as entradas analógicas (corrente dos transmissores) e discretas (botões, chaves de nível);
 *   - LÊ do CLP as saídas analógicas (corrente para os posicionadores FY301) e discretas (bomba, agitador…).
 * Um ciclo de comunicação = 4 transações, uma de cada vez:
 *   FC15 (coils) → FC16 (holding registers) → FC2/FC1 (bits) → FC4/FC3 (registros)
 * Criar todos os endereços no CLP é OPCIONAL: área recusada fica em zero e a conexão continua.
 *
 * Contrato do HUB: porta da tela em SIM_HTTP_PORT; dados do usuário em data/.
 *
 * Realidade virtual no celular: a mesma tela sai também por HTTPS, na porta da tela + 5000 (3470 → 8470), porque o
 * giroscópio do celular só funciona em página segura. SIM_VR_PORT troca a porta; SIM_SEM_VR=1 desliga;
 * SIM_SEM_GRAVAR=1 (testes) não lê nem grava nada em data/.
 * O óculos pode usar a chave magnética e os comandos do painel local, por /api/vr/comando, enquanto a tela do PC permitir.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Nucleo, DI, DO, AI, AO, TANQUE } = require('./src/nucleo');
const { FORMATOS, maParaRegistro, registroParaMa } = require('./src/formatos');
const { ClienteModbus } = require('./src/modbus/cliente');
const { ClpDeTeste } = require('./src/clp-teste');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const { ClpVirtual, criarRotas } = require('./src/clpv');

const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const PORTA_HTTP = Number(arg('--http') || process.env.SIM_HTTP_PORT || process.env.PORT || 3470);
const PASTA_DADOS = path.join(__dirname, 'data');                 // tudo o que o usuário altera fica aqui (o HUB preserva ao atualizar)
const ARQ_CONFIG = path.join(PASTA_DADOS, 'config.json');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ============================================================ CONFIGURAÇÃO
const PADRAO = {
  ip: '127.0.0.1', port: 502, unitId: 1, pollingRate: 200, simulacao: true, formato: 'uA',
  coilBase: 0,                         // 5 coils escritas (FC15): botões e chaves de nível
  bitBase: 10, bitTipo: 'input',       // 5 bits lidos: 'input' = FC2 · 'coil' = FC1
  aiBase: 0,                           // 5 holding registers escritos (FC16): corrente dos transmissores
  aoBase: 0, aoTipo: 'input',          // 2 registros lidos: 'input' = FC4 · 'holding' = FC3
  instrumentos: null,
  clpv: null,                          // S7-1200 virtual: ligação, programa e exercícios do aluno
  vrInterage: true,                    // o óculos pode usar a chave magnética e o painel local (escolha na janela da realidade virtual)
};
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';          // testes: não lê nem grava nada em data/
function carregarConfig() { if (SEM_GRAVAR) return { ...PADRAO }; try { return { ...PADRAO, ...JSON.parse(fs.readFileSync(ARQ_CONFIG, 'utf8')) }; } catch { return { ...PADRAO }; } }
let cfg = carregarConfig();
let salvarTimer = null;
function salvarConfig() {
  if (SEM_GRAVAR) return;
  clearTimeout(salvarTimer);
  salvarTimer = setTimeout(() => {
    cfg.instrumentos = nucleo.exportar(); cfg.clpv = clpv.guardar(); cfg.simulacao = nucleo.clpVirtual || (nucleo.ladder && demoAntes);
    try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_CONFIG, JSON.stringify(cfg, null, 2)); } catch { /* segue em memória */ }
  }, 400);
}
function validarRede(c) {
  const ok = n => Number.isInteger(n) && n >= 0 && n <= 65530, erros = [];
  for (const k of ['coilBase', 'bitBase', 'aiBase', 'aoBase']) if (!ok(c[k])) erros.push(`${k}: endereço inválido.`);
  if (!['input', 'coil'].includes(c.bitTipo)) erros.push('Tipo dos bits lidos deve ser input ou coil.');
  if (!['input', 'holding'].includes(c.aoTipo)) erros.push('Tipo dos registros lidos deve ser input ou holding.');
  if (!FORMATOS[c.formato]) erros.push('Formato analógico desconhecido.');
  const cruza = (a, na, b, nb) => a < b + nb && b < a + na;
  if (c.bitTipo === 'coil' && cruza(c.coilBase, DI.length, c.bitBase, DO.length)) erros.push('Coils lidas e escritas no mesmo endereço.');
  if (c.aoTipo === 'holding' && cruza(c.aiBase, AI.length, c.aoBase, AO.length)) erros.push('Holding registers lidos e escritos no mesmo endereço.');
  return erros;
}

// ============================================================ NÚCLEO
const nucleo = new Nucleo();
nucleo.importar(cfg.instrumentos);
nucleo.clpVirtual = cfg.simulacao !== false;
// ---- S7-1200 virtual · Ladder: treino sem CLP externo (src/clpv/). Anda junto com o processo; com ele no comando, o Modbus TCP fica parado.
const clpv = new ClpVirtual(require('./src/clpv-def'), cfg.clpv, () => salvarConfig());
nucleo.aoPasso = dt => {
  const d = nucleo.di, m = nucleo.aiMa, p = nucleo.dout, L = nucleo.inst;
  clpv.passo(dt, {
    tx: { 'LIT-101': m[0], 'FIT-102': m[1], 'TIT-103': m[2], 'ZT-104': m[3], 'ZT-105': m[4] },
    contatos: { B1: d.BT_LIGA, B2: d.BT_DESLIGA, S0: d.EMERGENCIA, LSHH: d.LSHH_101, LSLL: d.LSLL_101 },
    proc: { nivel: (clamp(m[0], 4, 20) - 4) / 0.16, temp: (clamp(m[2], 4, 20) - 4) / 0.16, lv: L['FY-104'].pos, tv: L['FY-105'].pos, bomba: p.BOMBA_B101, run: p.LAMP_OPERACAO },
  });
  if (clpv.ativo !== nucleo.ladder) clpv.ativo = nucleo.ladder;                    // outro CLP assumiu (rede ou demonstração)
  if (!nucleo.ladder) return;
  const s = clpv.saidas, c = s.cargas;
  nucleo.saidasDoClp({ bits: [c.K1, c.K2, c.H1, c.H2, c.HA], aoMa: [Math.max(0, s.rx['FY-104'] || 0), Math.max(0, s.rx['FY-105'] || 0)] });
};
let demoAntes = false;                                                             // o CLP virtual de demonstração estava ligado? Volta quando o S7-1200 sair
async function comandoClpv(c) {
  if (c.c === 'ativo') {
    if (c.v) { await desconectarCLP(true); clpTeste.parar(); demoAntes = nucleo.clpVirtual; nucleo.clpVirtual = false; nucleo.ladder = true; clpv.ativo = true; log('S7-1200 virtual (Ladder) no comando. O CLP da rede e o de demonstração ficaram fora.'); }
    else { nucleo.ladder = false; nucleo.zerarSaidas(); if (demoAntes) { nucleo.clpVirtual = true; nucleo.clp.reset(); } log('S7-1200 virtual fora do comando.'); }
    enviar('config_update', pacoteConfig()); salvarConfig();
  }
  if (c.c === 'botao') {                                                          // os botões são os do painel local PL-101
    if (c.id === 'S0') { if (c.v) nucleo.comando({ tipo: 'botao', nome: 'EMERGENCIA', valor: !nucleo.emergencia }); }
    else nucleo.comando({ tipo: 'botao', nome: c.id === 'B1' ? 'BT_LIGA' : 'BT_DESLIGA', valor: !!c.v });
  }
}
let aiReg = new Array(AI.length).fill(0), aoReg = new Array(AO.length).fill(0);

// ============================================================ TELA: eventos (SSE) e comandos (POST)
const telas = new Set();
const historico = [];
function enviar(evento, dados, so) {
  const quadro = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
  for (const r of (so ? [so] : telas)) r.write(quadro);
}
function log(msg) {
  const linha = `[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`;
  historico.push(linha); if (historico.length > 150) historico.shift();
  enviar('log', linha);
  console.log(linha);                                 // aparece em "Mensagens do simulador" no HUB
}
function pacoteConfig() {
  const { instrumentos, clpv: _c, ...rede } = cfg;
  return { ...rede, simulacao: nucleo.clpVirtual, formatos: Object.fromEntries(Object.entries(FORMATOS).map(([k, f]) => [k, f.rotulo])), sinais: { DI, DO, AI, AO }, tanque: TANQUE, clpTeste: clpTeste.onde };
}

// ============================================================ MODBUS (cliente)
let cliente = null, connected = false, sessao = 0, pollTimer = null, ultimoErro = '';
const stats = { ciclos: 0, erros: 0, cicloMs: 0 };
const EXCECOES = { 1: 'função não aceita', 2: 'endereço não existe', 3: 'valor inválido', 4: 'falha no dispositivo' };
const areasAusentes = new Set();      // áreas que o CLP não tem: ficam em 0 e a conexão continua
// [HUB] endereços opcionais: se o CLP tem só parte de uma área, troca os endereços que existem (o resto fica em 0)
let avisosOpc = 0;
const opc = require('./src/modbus/modbus-opcional').criarEnderecosOpcionais(m => { avisosOpc++; log('Aviso: ' + m.replace('[HUB] ', '')); });
const clpTeste = new ClpDeTeste();

function definirConectado(v) { connected = v; nucleo.conectouClp(v); enviar('status_update', { connected: v }); enviar('config_update', pacoteConfig()); }

async function conectarCLP(ip, port) {
  await desconectarCLP(true);
  const s = ++sessao, c = new ClienteModbus();
  log(`Conectando ao CLP em ${ip}:${port} (ID ${cfg.unitId})…`);
  try {
    await c.conectar(ip, port, { unidade: cfg.unitId, tempo: 1000 });
    if (s !== sessao) { c.fechar(); return; }
    cliente = c; cfg.ip = ip; cfg.port = port; salvarConfig();
    c.aoFechar = () => { if (s === sessao) { log('Conexão perdida.'); desconectarCLP(true); } };
    ultimoErro = ''; areasAusentes.clear(); opc.zerar(); avisosOpc = 0; stats.ciclos = 0; stats.erros = 0;
    definirConectado(true);
    log('Conectado: quem manda agora é o CLP da rede. Iniciando a troca cíclica de dados.');
    agendarCiclo(s, 0);
  } catch (e) { log(`Falha na conexão: ${e.message}`); definirConectado(false); }
}
async function desconectarCLP(silencioso = false) {
  sessao++; clearTimeout(pollTimer);
  const c = cliente; cliente = null;
  if (c) { c.aoFechar = null; c.fechar(); }
  if (connected) { definirConectado(false); if (!silencioso) log('Desconectado do CLP.'); }
}
function agendarCiclo(s, ms) { pollTimer = setTimeout(() => ciclo(s), ms); }

/** Executa uma transação. Se o CLP responder com EXCEÇÃO, marca a área como ausente, avisa uma vez e segue. */
async function transacao(nome, fn) {
  try {
    const r = await fn();
    if (areasAusentes.delete(nome)) log(`Área "${nome}" passou a responder.`);
    return r;
  } catch (e) {
    if (!e.excecao) throw e;
    if (!areasAusentes.has(nome)) { areasAusentes.add(nome); log(`Aviso: o CLP recusou "${nome}" (exceção ${e.excecao} · ${EXCECOES[e.excecao] || '?'}). Esses sinais ficam em 0 até a área existir no CLP.`); }
    return null;
  }
}

/** Um ciclo completo. O próximo só é agendado quando este termina (sem sobreposição). */
async function ciclo(s) {
  if (s !== sessao || !cliente) return;
  const t0 = Date.now(), c = cliente, e = nucleo.entradasParaClp();
  try {
    // 1) discretas da máquina → CLP
    await transacao(`coils ${cfg.coilBase}…${cfg.coilBase + DI.length - 1} (FC15)`, () => opc.executar(15, cfg.coilBase, DI.length, (a, q) => c.escreverCoils(a, e.di.slice(0, q))));   // [HUB]
    nucleo.pulsoEntregue();
    // 2) correntes dos transmissores → CLP
    aiReg = e.aiMa.map(m => maParaRegistro(m, cfg.formato));
    await transacao(`holding ${cfg.aiBase}…${cfg.aiBase + AI.length - 1} (FC16)`, () => opc.executar(16, cfg.aiBase, AI.length, (a, q) => c.escreverRegistros(a, aiReg.slice(0, q))));   // [HUB]
    // 3) discretas do CLP → máquina
    const bits = await transacao(cfg.bitTipo === 'coil' ? `coils ${cfg.bitBase}…${cfg.bitBase + DO.length - 1} (FC1)` : `discrete inputs ${cfg.bitBase}…${cfg.bitBase + DO.length - 1} (FC2)`,
      () => opc.executar(cfg.bitTipo === 'coil' ? 1 : 2, cfg.bitBase, DO.length, (a, q) => c.lerBits(cfg.bitTipo === 'coil' ? 1 : 2, a, q)));   // [HUB]
    // 4) correntes do CLP → posicionadores
    const regs = await transacao(cfg.aoTipo === 'holding' ? `holding ${cfg.aoBase}…${cfg.aoBase + AO.length - 1} (FC3)` : `input registers ${cfg.aoBase}…${cfg.aoBase + AO.length - 1} (FC4)`,
      () => opc.executar(cfg.aoTipo === 'holding' ? 3 : 4, cfg.aoBase, AO.length, (a, q) => c.lerRegistros(cfg.aoTipo === 'holding' ? 3 : 4, a, q)));   // [HUB]
    if (s !== sessao) return;
    aoReg = regs || new Array(AO.length).fill(0);
    nucleo.saidasDoClp({ bits, aoMa: regs ? regs.map(r => registroParaMa(r, cfg.formato)) : null });
    stats.ciclos++; stats.cicloMs = Date.now() - t0;
    if (ultimoErro) { log('Comunicação normalizada.'); ultimoErro = ''; }
  } catch (err) {
    if (s !== sessao) return;
    stats.erros++;
    if (err.message !== ultimoErro) { log(`Erro de comunicação: ${err.message}`); ultimoErro = err.message; }
    if (!err.tempo) return;                           // conexão caiu: o aoFechar cuida do resto
  }
  agendarCiclo(s, Math.max(20, cfg.pollingRate - (Date.now() - t0)));
}

// ============================================================ LAÇO
let tAnt = process.hrtime.bigint(), nEnvio = 0;
setInterval(() => {
  const agora = process.hrtime.bigint(), dt = Number(agora - tAnt) / 1e9; tAnt = agora;
  nucleo.rede = { ciclos: stats.ciclos, ausentes: areasAusentes.size + avisosOpc };
  nucleo.avancar(dt);                                 // o núcleo anda em passos fixos de 20 ms
  while (nucleo.mensagens.length) log(nucleo.mensagens.shift());
  if (++nEnvio % 2) return;                           // estado para a tela a 10 Hz
  const e = nucleo.entradasParaClp();
  if (!connected) { aiReg = e.aiMa.map(m => maParaRegistro(m, cfg.formato)); aoReg = nucleo.aoMa.map(m => maParaRegistro(m, cfg.formato)); }
  enviar('estado', { ...nucleo.retrato(), aiReg, aoReg, vrInterage: cfg.vrInterage !== false, ladder: nucleo.ladder, rede: { connected, simulando: nucleo.simulando, ...stats, ausentes: [...areasAusentes] } });
}, 50);
setInterval(() => { if (!telas.size) return; const v = vr.eventoPoses(); if (v) for (const r of telas) r.write(v); }, 33);   // poses dos óculos, para o espelho da tela do PC

// ============================================================ COMANDOS DA TELA
const COMANDOS = {
  botao: d => nucleo.comando({ tipo: 'botao', ...d }),
  processo: d => nucleo.comando({ tipo: 'processo', ...d }),
  clp_virtual: d => nucleo.comando({ tipo: 'setpoints', ...d }),
  chave: d => nucleo.comando({ tipo: 'chave', ...d }),
  config_inst: d => { const r = nucleo.comando({ tipo: 'config', ...d }); return { ok: r.ok, erro: r.msg }; },
  falha: d => nucleo.comando({ tipo: 'falha', tag: d.tag, falha: d.tipo }),
  ajuste_rapido: () => nucleo.comando({ tipo: 'ajuste_rapido' }),
  padrao_fabrica: () => nucleo.comando({ tipo: 'padrao_fabrica' }),
  resetar: () => nucleo.comando({ tipo: 'resetar' }),
  set_vr: d => { cfg.vrInterage = !!d.interage; log(cfg.vrInterage ? 'Realidade virtual: o óculos pode usar a chave magnética e o painel local.' : 'Realidade virtual: o óculos só observa.'); return { ok: true }; },
  set_simulacao: ativo => { const r = nucleo.comando({ tipo: 'clp_virtual', ativo }); if (!r.ok) log(r.msg); return r; },
  connect_plc: d => { conectarCLP(String(d.ip || '').trim(), Number(d.port) || 502); return { ok: true }; },
  disconnect_plc: () => { desconectarCLP(); return { ok: true }; },
  set_rede: novo => {
    const c = { ...cfg };
    for (const k of ['coilBase', 'bitBase', 'aiBase', 'aoBase', 'unitId', 'pollingRate']) if (novo[k] != null) c[k] = Number(novo[k]);
    for (const k of ['bitTipo', 'aoTipo', 'formato']) if (novo[k] != null) c[k] = String(novo[k]);
    c.pollingRate = clamp(c.pollingRate || 200, 50, 5000); c.unitId = clamp(c.unitId || 1, 0, 255);
    const erros = validarRede(c);
    if (erros.length) return { ok: false, erros };
    cfg = c; if (cliente) cliente.unidade = cfg.unitId;
    areasAusentes.clear(); log('Configuração de rede aplicada.');
    return { ok: true };
  },
  // CLP de teste interno: servidor Modbus de verdade com a lógica de referência
  clp_teste: async d => {
    if (!d.ligar) { await desconectarCLP(true); clpTeste.parar(); log('CLP de teste interno desligado.'); return { ok: true }; }
    try {
      const o = await clpTeste.iniciar(cfg.formato);
      log(`CLP de teste interno no ar em ${o.host}:${o.porta}${o.porta !== 502 ? ' (o sistema recusou 127.0.0.2:502; usando a porta alternativa)' : ''}.`);
      Object.assign(cfg, { coilBase: 0, bitBase: 10, bitTipo: 'input', aiBase: 0, aoBase: 0, aoTipo: 'input' });
      await conectarCLP(o.host, o.porta);
      return { ok: true };
    } catch (e) { log(`CLP de teste interno não iniciou: ${e.message}`); return { ok: false, erro: e.message }; }
  },
};

// ============================================================ HTTP
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.glb': 'model/gltf-binary', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.st': 'text/plain; charset=utf-8' };
function arquivo(res, base, rel) {
  const alvo = path.normalize(path.join(base, rel));
  if (!alvo.startsWith(base)) { res.writeHead(403); return res.end(); }
  fs.stat(alvo, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(alvo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(alvo).pipe(res);
  });
}
const PUB = path.join(__dirname, 'public');
// ---- comandos do óculos: só a chave magnética e os três comandos do painel local, e só enquanto a tela do PC permitir.
// O botão de impulso é solto pelo próprio servidor: se o celular perder o Wi-Fi com o botão apertado, ele não fica preso.
const pulsosVR = {};
function comandoVR(d) {
  if (cfg.vrInterage === false) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  if (d.tipo === 'chave' && nucleo.inst[d.tag] && [null, 'Z', 'S'].includes(d.chave ?? null)) {
    const antes = nucleo.inst[d.tag].chave ?? null, r = nucleo.comando({ tipo: 'chave', tag: d.tag, chave: d.chave ?? null });
    if ((d.chave ?? null) !== antes) log(d.chave ? `Óculos: chave magnética em ${d.chave} no ${d.tag}.` : `Óculos: chave magnética retirada do ${d.tag}.`);
    return r;
  }
  if (d.tipo === 'botao' && ['BT_LIGA', 'BT_DESLIGA'].includes(d.nome)) {
    nucleo.comando({ tipo: 'botao', nome: d.nome, valor: true }); clearTimeout(pulsosVR[d.nome]);
    pulsosVR[d.nome] = setTimeout(() => nucleo.comando({ tipo: 'botao', nome: d.nome, valor: false }), 600);
    log(`Óculos: botão ${d.nome === 'BT_LIGA' ? 'LIGA' : 'DESLIGA'} do painel local.`);
    return { ok: true };
  }
  if (d.tipo === 'emergencia') return nucleo.comando({ tipo: 'botao', nome: 'EMERGENCIA', valor: !!d.valor });
  return { ok: false, erro: 'comando não aceito pelo óculos' };
}
function atender(req, res) {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (rotasClpv(req, res, url)) return;               // S7-1200 virtual: /api/clpv/…
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;               // /api/vr e /api/vr/pose
  if (req.method === 'POST' && url === '/api/vr/comando') {
    let corpo = '';
    req.on('data', d => { corpo += d; if (corpo.length > 500) req.destroy(); });
    req.on('end', () => {
      let resp; try { resp = comandoVR(JSON.parse(corpo || '{}')) || { ok: true }; salvarConfig(); } catch (e) { resp = { ok: false, erro: 'pedido inválido' }; }
      res.writeHead(resp.ok ? 200 : 403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp));
    });
    return;
  }
  if (req.method === 'POST' && url === '/comando') {
    let corpo = '';
    req.on('data', d => { corpo += d; if (corpo.length > 1e5) req.destroy(); });
    req.on('end', async () => {
      let resp;
      try {
        const { evento, dados } = JSON.parse(corpo || '{}');
        if (!COMANDOS[evento]) resp = { ok: false, erro: 'comando desconhecido' };
        else {
          resp = (await COMANDOS[evento](dados ?? {})) || { ok: true }; salvarConfig();
          if (['set_rede', 'set_simulacao', 'clp_teste', 'ajuste_rapido', 'set_vr'].includes(evento)) enviar('config_update', pacoteConfig());
        }
      } catch (e) { resp = { ok: false, erro: e.message }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp));
    });
    return;
  }
  if (url === '/eventos') {                           // a tela fica ouvindo aqui (Server-Sent Events)
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    telas.add(res); req.on('close', () => telas.delete(res));
    enviar('config_update', pacoteConfig(), res); enviar('status_update', { connected }, res);
    historico.forEach(l => enviar('log', l, res));
    res.write(vr.linhaPoses()); vr.assinante(req);     // conta o celular (?vr=1) e manda as poses de agora
    return;
  }
  if (url === '/' || url === '/index.html') return arquivo(res, PUB, 'index.html');
  if (url === '/icone.svg' || url === '/GUIA.md') return arquivo(res, __dirname, url.slice(1));
  if (url.startsWith('/guia/') || url.startsWith('/docs/')) return arquivo(res, __dirname, url.slice(1));
  arquivo(res, PUB, url.slice(1));
}
const rotasClpv = criarRotas({ obter: () => clpv, aoComandar: comandoClpv });
const servidor = http.createServer(atender);
const vr = criarVR({
  atender, portaTela: PORTA_HTTP, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP,
  nome: 'Simulador Instrumentacao 4-20 mA Smar (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: SEM_GRAVAR,
  desligada: process.env.SIM_SEM_VR === '1',
});
servidor.on('error', e => { log(e.code === 'EADDRINUSE' ? `A porta ${PORTA_HTTP} já está em uso.` : e.message); process.exit(1); });
const encerrar = () => { try { vr.fechar(); } catch { /* já fechado */ } process.exit(0); };
process.on('SIGTERM', encerrar); process.on('SIGINT', encerrar);
servidor.listen(PORTA_HTTP, '0.0.0.0', () => log(`Instrumentação 4–20 mA Smar pronta: http://localhost:${PORTA_HTTP}${nucleo.clpVirtual ? ' · CLP virtual ativo' : ''}`));
