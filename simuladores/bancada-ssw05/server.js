/* =====================================================================
   SERVER.JS — Servidor do Simulador SSW-05 (Node.js + Express)
   - Serve a interface (pasta public) e o three.js instalado localmente
   - Sessão única por usuário: cookie "ssw05sid" (gerado na 1ª visita)
   - Estado de cada aluno (cabos, ajustes, exercício, progresso) salvo
     em data/sessions/<id>.json — sobrevive a reinício do servidor
   - Painel do instrutor em /instrutor.html?token=<token do config.json> (porta padrão 3400)
   [HUB] Contrato do HUB de Simuladores (modelo-simulador/CONTRATO.md):
   - SIM_HTTP_PORT  porta da tela escolhida pelo HUB (sozinho: "port" do config.json, 3400)
   - HUB=1          iniciado pelo HUB: quem abre a tela é o HUB
   - os dados dos alunos ficam em data/ (apagada pelo "Restaurar original" do HUB)
   Esta bancada não fala com CLP nem usa rede industrial.
   Realidade virtual no celular: porta HTTPS = porta da tela + 5000 (3400 -> 8400). SIM_VR_PORT troca a porta,
   SIM_SEM_VR=1 desliga e SIM_SEM_GRAVAR=1 não grava nada em data/ (testes). Ver o bloco "realidade virtual" abaixo.
   ===================================================================== */
'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const os = require('os');

// ROOT = arquivos do programa (dentro do .exe quando empacotado); WORK = pasta onde ficam config.json e os dados
const IS_EXE = !!process.pkg;
const ROOT = __dirname;
const WORK = IS_EXE ? path.dirname(process.execPath) : __dirname;
const CONFIG_PATH = path.join(WORK, 'config.json');
const DEFAULTS = { port: 3400, host: '0.0.0.0', rede: '380/220', autoResetMin: 15, instrutorToken: 'professor', sessaoDias: 90, abrirNavegador: true };
let config = Object.assign({}, DEFAULTS);
try { config = Object.assign(config, JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))); }
catch (e) {
  if (IS_EXE && !fs.existsSync(CONFIG_PATH)) { try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULTS, null, 2)); console.log('config.json criado em ' + CONFIG_PATH); } catch (e2) { /* pasta sem permissão */ } }
  else console.warn('config.json não encontrado ou inválido — usando padrões.');
}

// [HUB] a porta da tela vem do HUB; fora dele vale o config.json
const NO_HUB = process.env.HUB === '1';
if (Number(process.env.SIM_HTTP_PORT) > 0) config.port = Number(process.env.SIM_HTTP_PORT);

const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';            // testes: nada é gravado em data/
const DATA_DIR = path.join(WORK, 'data', 'sessions');
if (!SEM_GRAVAR) fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- armazenamento de sessões ---------- */
const sessions = new Map();
function load() {
  if (SEM_GRAVAR) return;
  fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).forEach(f => {
    try { const s = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')); if (s && s.id) sessions.set(s.id, s); } catch (e) { /* ignora */ }
  });
  console.log(`Sessões carregadas: ${sessions.size}`);
}
const pending = new Map();
function persist(s) {
  s.updated = new Date().toISOString();
  if (SEM_GRAVAR || !s.id) return;                                // sem id: visita do celular da realidade virtual (não é aluno)
  if (pending.has(s.id)) clearTimeout(pending.get(s.id));
  pending.set(s.id, setTimeout(() => {
    pending.delete(s.id);
    // [HUB] a pasta data/ pode ter sido apagada pelo "Restaurar original"
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) { /* o erro aparece na gravação */ }
    fs.writeFile(path.join(DATA_DIR, s.id + '.json'), JSON.stringify(s), err => { if (err) console.error('Erro ao salvar sessão', s.id, err.message); });
  }, 300));
}
function newSession() {
  const s = { id: crypto.randomBytes(16).toString('hex'), nome: null, turma: null, created: new Date().toISOString(), updated: new Date().toISOString(), state: null, progress: {} };
  sessions.set(s.id, s); persist(s); return s;
}
function parseCookies(req) {
  const h = req.headers.cookie || ''; const out = {};
  h.split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function sessionMiddleware(req, res, next) {
  // a página do celular (porta HTTPS da realidade virtual) não é um aluno: não ganha sessão nem arquivo em data/
  if (req.socket && req.socket.encrypted) { req.sessao = { id: '', nome: null, turma: null, state: null, progress: {} }; return next(); }
  const c = parseCookies(req);
  let s = c.ssw05sid && sessions.get(c.ssw05sid);
  if (!s) {
    s = newSession();
    res.setHeader('Set-Cookie', `ssw05sid=${s.id}; Path=/; Max-Age=${config.sessaoDias * 86400}; SameSite=Lax; HttpOnly`);
  }
  req.sessao = s;
  next();
}


/* ---------- realidade virtual no celular ----------
   A simulação desta bancada roda na página do aluno (cada navegador tem a sua). Por isso é a TELA ABERTA NESTE COMPUTADOR
   que conta ao celular o que está acontecendo, e é ela que executa o que o óculos pede:
     tela do PC  --POST /api/vr/fixos  (texturas das placas e posição dos módulos, quando mudam)-->  servidor  <--GET--  celular
     tela do PC  --POST /api/vr/estado (20 por segundo, só com celular ligado)------------------->  servidor  --evento "e"-->  celular
     celular     --POST /api/vr/pose   (a cabeça, para o espelho)-------------------------------->  servidor  --evento "v"-->  tela do PC
     celular     --POST /api/vr/comando (LISTA FECHADA, com trava)------------------------------->  servidor  --evento "c"-->  tela do PC
   A página do celular sai por HTTPS na porta da tela + 5000 (SIM_VR_PORT troca; SIM_SEM_VR=1 desliga; SIM_SEM_GRAVAR=1 não grava nada em data/). */
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
let vr = null;
const jsonVR = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
/** A requisição veio deste computador? (por localhost ou por um dos endereços do próprio PC) */
function daqui(req) {
  const a = ((req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, ''); if (a === '127.0.0.1' || a === '::1') return true;
  try { for (const l of Object.values(os.networkInterfaces())) for (const i of l || []) if (i.address === a) return true; } catch (_) { /* sem rede */ }
  return false;
}
/** Veio da TELA do simulador aberta neste PC? (a tela usa a porta HTTP; a página do celular só existe na porta HTTPS) */
const daTela = (req) => daqui(req) && !(req.socket && req.socket.encrypted);
function corpoVR(req, res, max, f) { let c = '', grande = false; req.on('data', (d) => { if (grande) return; c += d; if (c.length > max) { grande = true; jsonVR(res, 413, { ok: false, erro: 'pedido grande demais' }); } }); req.on('end', () => { if (grande) return; let d; try { d = JSON.parse(c || '{}'); } catch (_) { return jsonVR(res, 400, { ok: false, erro: 'pedido inválido' }); } f(d && typeof d === 'object' && !Array.isArray(d) ? d : {}); }); }
let fixos = null, fixosTxt = '', ultimo = null;          // o pacote da cena e o último retrato da simulação
let dona = '', tDona = 0;                                // só UMA tela do PC publica (duas abas abertas não brigam no óculos)
let nCel = 0, nCelAnt = -1;                              // celulares com a página aberta
const telas = new Set();                                 // corrente de eventos da(s) tela(s) do PC: poses, comandos do óculos e contagem
const paraTelas = (ev, obj) => { const m = `event: ${ev}\ndata: ${JSON.stringify(obj)}\n\n`; for (const r of telas) r.write(m); };
// O que o óculos pode pedir (LISTA FECHADA): botoeiras, seletoras e emergência dos módulos; chave geral, emergência e rearme do
// disjuntor/DR da bancada; e o botão RESET da SSW-05. Cabos, trimpots, dip-switches, rede, falhas e exercícios NÃO entram.
// Botoeira e RESET são de segurar: o celular renova enquanto a pessoa olha, e quem SOLTA é este servidor (se o celular perder
// o Wi-Fi com o botão apertado, ele não fica preso).
let vrInterage = true;                                   // a caixa "O que o óculos pode fazer" da janela do QR Code
const presos = new Map();                                // chave -> { c, desde, prazo }
const PULSO_MIN = 400, RENOVA = 1000, SEGURA_MAX = 15000;
const RECUSA = { erro: 'comando não aceito pelo óculos' };
function validarVR(d) {
  if (!fixos || !ultimo) return { erro: 'A tela do simulador ainda não está aberta no PC.', cod: 503 };
  const bool = d.v === true ? true : d.v === false ? false : null;
  if (d.cmd === 'act') {
    const id = typeof d.id === 'string' && /^[A-Z0-9]{1,8}$/.test(d.id) ? d.id : '', tipo = id && fixos.atuadores ? fixos.atuadores[id] : '';
    if (bool === null) return RECUSA;
    if (tipo === 'pb') return { c: { cmd: 'act', id, v: bool }, segura: true, nome: `botão ${id}` };
    if (tipo === 'selector') return { c: { cmd: 'act', id, v: bool }, nome: `seletora ${id} em ${bool ? '1' : '0'}` };
    if (tipo === 'estop') return { c: { cmd: 'act', id, v: bool }, nome: `emergência ${id} ${bool ? 'acionada' : 'solta'}` };
    return RECUSA;
  }
  if (d.cmd === 'bancada') {
    if (d.oq === 'chave' && bool !== null) return { c: { cmd: 'bancada', oq: 'chave', v: bool }, nome: `chave geral ${bool ? 'ligada' : 'desligada'}` };
    if (d.oq === 'emergencia' && bool !== null) return { c: { cmd: 'bancada', oq: 'emergencia', v: bool }, nome: `emergência da bancada ${bool ? 'acionada' : 'solta'}` };
    if (d.oq === 'rearme' && d.v === undefined) return { c: { cmd: 'bancada', oq: 'rearme' }, nome: 'rearme do disjuntor e do DR' };
    return RECUSA;
  }
  if (d.cmd === 'reset' && bool !== null) return { c: { cmd: 'reset', v: bool }, segura: true, nome: 'botão RESET da SSW-05' };
  return RECUSA;
}
function comandoVR(d) {
  if (!vrInterage) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  const r = validarVR(d); if (r.erro) return { ok: false, erro: r.erro, cod: r.cod };
  if (!telas.size) return { ok: false, erro: 'A tela do simulador não está aberta no PC.', cod: 503 };
  const agora = Date.now();
  if (!r.segura) { paraTelas('c', r.c); console.log(`Óculos: ${r.nome}.`); return { ok: true }; }
  const k = `${r.c.cmd}|${r.c.id || ''}`, p = presos.get(k);
  if (r.c.v) {
    if (p) { if (agora - p.desde > SEGURA_MAX) { p.prazo = agora; return { ok: false, erro: 'Solte e olhe de novo para continuar apertando.' }; } p.prazo = agora + RENOVA; return { ok: true }; }
    presos.set(k, { c: r.c, desde: agora, prazo: agora + RENOVA }); paraTelas('c', r.c); console.log(`Óculos: ${r.nome} apertado.`);
  } else if (p) p.prazo = Math.max(p.desde + PULSO_MIN, agora);
  return { ok: true };
}
function soltarVR(todos) { const agora = Date.now(); for (const [k, p] of presos) if (todos || agora >= p.prazo) { presos.delete(k); paraTelas('c', Object.assign({}, p.c, { v: false })); } }
let posesAnt = '[]';
const relogioVR = setInterval(() => {
  soltarVR(false);
  if (!telas.size || !vr) return;
  if (nCel !== nCelAnt) { nCelAnt = nCel; paraTelas('n', { celulares: nCel }); }
  const j = JSON.stringify(vr.posesVivas()); if (j !== posesAnt) { posesAnt = j; for (const r of telas) r.write(`event: v\ndata: ${j}\n\n`); }
}, 50);
/** Rotas da realidade virtual. Devolve true quando respondeu. Fica ANTES do express.json (lê o corpo ela mesma) e das sessões. */
function atenderVR(req, res) {
  const url = (req.url || '/').split('?')[0], busca = (req.url || '').split('?')[1] || '';
  if (fluxoVR.tratar(req, res, url)) return true;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (url.indexOf('/api/vr') !== 0 || !vr) return false;
  if (url === '/api/vr/local') { jsonVR(res, 200, { local: daTela(req) }); return true; }
  // ---- o que só a tela aberta neste PC pode fazer
  if (url === '/api/vr/estado' && req.method === 'POST') {
    if (!daTela(req)) { jsonVR(res, 403, { ok: false, erro: 'só a tela aberta neste computador publica o estado' }); return true; }
    const t = (/(?:^|&)tela=([a-z0-9]{4,24})(?:&|$)/i.exec(busca) || [])[1] || 'tela', agora = Date.now();
    if (dona && dona !== t && agora - tDona < 3000) { jsonVR(res, 409, { ok: false, erro: 'outra janela deste simulador já está mostrando a bancada no óculos' }); return true; }
    dona = t; tDona = agora;
    let c = ''; req.on('data', (d) => { if (c.length < 600000) c += d; }); req.on('end', () => { try { const r = JSON.parse(c); if (r && typeof r === 'object') ultimo = r; } catch (_) { /* o módulo responde 400 */ } });
    // segue para vr.tratar, que guarda o retrato e o repassa aos celulares
  }
  if (url === '/api/vr/fixos') {
    if (req.method === 'POST') { if (!daTela(req)) { jsonVR(res, 403, { ok: false }); return true; } corpoVR(req, res, 4000000, (d) => { if (!d.mods || typeof d.mods !== 'object' || !d.layout || !d.jackPos) return jsonVR(res, 400, { ok: false }); fixos = d; fixosTxt = JSON.stringify(d); jsonVR(res, 200, { ok: true }); }); return true; }
    if (!fixosTxt) { jsonVR(res, 503, { ok: false, erro: 'A tela do simulador ainda não está aberta no PC.' }); return true; }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(fixosTxt); return true;
  }
  if (url === '/api/vr/trava' && req.method === 'POST') {
    if (!daTela(req)) { jsonVR(res, 403, { ok: false }); return true; }
    corpoVR(req, res, 200, (d) => { const novo = d.interage !== false; if (novo !== vrInterage) { vrInterage = novo; if (!novo) soltarVR(true); console.log(novo ? 'Interação pelo óculos ligada (botoeiras, seletoras, emergência, chave geral, rearme e RESET da SSW-05).' : 'Interação pelo óculos desligada: o óculos só observa.'); } jsonVR(res, 200, { ok: true, interage: vrInterage }); }); return true;
  }
  if (url === '/api/vr/tela') {
    if (!daTela(req)) { jsonVR(res, 403, { ok: false }); return true; }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n'); res.write(`event: n\ndata: ${JSON.stringify({ celulares: nCel })}\n\n`); res.write(vr.linhaPoses());
    telas.add(res); req.on('close', () => { telas.delete(res); if (!telas.size) soltarVR(true); }); return true;
  }
  // ---- o único comando que o celular manda (além da pose da cabeça)
  if (url === '/api/vr/comando' && req.method === 'POST') { corpoVR(req, res, 300, (d) => { const r = comandoVR(d), cod = r.ok ? 200 : r.cod || 403; delete r.cod; jsonVR(res, cod, r); }); return true; }
  if (url === '/api/vr/eventos' && /(?:^|&)vr=1(?:&|$)/.test(busca)) { nCel++; req.on('close', () => { nCel--; }); }
  return !!vr.tratar(req, res, url);               // /api/vr, /api/vr/pose, /api/vr/estado e /api/vr/eventos
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => { if (atenderVR(req, res)) return; next(); });   // realidade virtual: antes do express.json e das sessões
app.use(express.json({ limit: '2mb' }));
app.use(sessionMiddleware);

app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules', 'three', 'build')));
app.use('/vendor/three-jsm', express.static(path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm')));
// Sempre revalidar HTML/JS/CSS (evita o navegador usar arquivos de uma versão anterior)
const PKG_VERSION = (() => { try { return require('./package.json').version; } catch (e) { return String(Date.now()); } })();
function sendIndex(req, res) {
  let html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  html = html.replace(/(src|href)="(\/(?:js|css)\/[^"?]+)"/g, `$1="$2?v=${PKG_VERSION}"`);
  res.setHeader('Cache-Control', 'no-cache'); res.type('html').send(html);
}
app.get(['/', '/index.html'], sendIndex);
app.get('/api/version', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ version: PKG_VERSION }); });
app.use(express.static(path.join(ROOT, 'public'), {
  etag: true,
  setHeaders: (res, file) => { if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); else res.setHeader('Cache-Control', 'public, max-age=86400'); }
}));

const pub = s => ({ id: s.id, nome: s.nome, turma: s.turma, state: s.state, progress: s.progress, config: { rede: config.rede, autoResetMin: config.autoResetMin } });

app.get('/api/session', (req, res) => res.json(pub(req.sessao)));
app.post('/api/session', (req, res) => {
  const { nome, turma } = req.body || {};
  if (typeof nome === 'string') req.sessao.nome = nome.slice(0, 60);
  if (typeof turma === 'string') req.sessao.turma = turma.slice(0, 30);
  persist(req.sessao); res.json(pub(req.sessao));
});
app.get('/api/state', (req, res) => res.json(req.sessao.state || null));
app.post('/api/state', (req, res) => {
  const b = req.body || {};
  const num = (v, lim) => Math.max(-lim, Math.min(lim, Number(v) || 0));
  const wires = Array.isArray(b.wires) ? b.wires.slice(0, 400).map(w => ({ id: String(w.id).slice(0, 20), a: String(w.a).slice(0, 30), b: String(w.b).slice(0, 30), color: String(w.color || 'preto').slice(0, 12), bx: num(w.bx, 3000), by: num(w.by, 3000) })) : [];
  const layout = {};
  if (b.layout && typeof b.layout === 'object') Object.entries(b.layout).slice(0, 30).forEach(([k, v]) => { if (/^[A-Z0-9]{1,12}$/.test(k) && v) layout[k] = { cx: num(v.cx, 5000), cy: num(v.cy, 5000), rot: [0, 90, 180, 270].includes(v.rot) ? v.rot : 0 }; });
  const rede = ['380/220', '220/127'].includes(b.rede) ? b.rede : undefined;
  req.sessao.state = { wires, dip: Array.isArray(b.dip) ? b.dip.slice(0, 6).map(Boolean) : undefined, trim: b.trim && typeof b.trim === 'object' ? b.trim : undefined, exercicio: typeof b.exercicio === 'string' ? b.exercicio.slice(0, 10) : undefined, wireColor: typeof b.wireColor === 'string' ? b.wireColor.slice(0, 12) : undefined, layout, rede };
  persist(req.sessao); res.json({ ok: true });
});
app.post('/api/progress', (req, res) => {
  const { exercicio, patch } = req.body || {};
  if (typeof exercicio !== 'string' || !patch || typeof patch !== 'object') return res.status(400).json({ error: 'dados inválidos' });
  const p = req.sessao.progress[exercicio] || {};
  ['tentativas', 'ok', 'ultimo', 'quiz'].forEach(k => { if (patch[k] !== undefined) p[k] = patch[k]; });
  req.sessao.progress[exercicio] = p; persist(req.sessao); res.json({ ok: true });
});
app.post('/api/reset', (req, res) => { req.sessao.state = null; req.sessao.progress = {}; persist(req.sessao); res.json({ ok: true }); });
app.get('/api/config', (req, res) => res.json({ rede: config.rede, autoResetMin: config.autoResetMin }));

/* ---------- instrutor ---------- */
function auth(req, res, next) { if ((req.query.token || '') !== config.instrutorToken) return res.status(403).json({ error: 'token inválido' }); next(); }
app.get('/api/instrutor/sessoes', auth, (req, res) => {
  const list = [...sessions.values()].filter(s => s.nome || (s.state && s.state.wires && s.state.wires.length)).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  res.json(list.map(s => ({ id: s.id, nome: s.nome, turma: s.turma, state: s.state ? { exercicio: s.state.exercicio, wires: s.state.wires } : null, progress: s.progress, updated: s.updated })));
});
app.delete('/api/instrutor/sessao/:id', auth, (req, res) => {
  const id = req.params.id; sessions.delete(id);
  fs.unlink(path.join(DATA_DIR, id + '.json'), () => res.json({ ok: true }));
});
app.get('/instrutor', (req, res) => res.sendFile(path.join(ROOT, 'public', 'instrutor.html')));

/* ---------- limpeza de sessões antigas ---------- */
setInterval(() => {
  const limit = Date.now() - config.sessaoDias * 86400000;
  sessions.forEach(s => { if (new Date(s.updated).getTime() < limit) { sessions.delete(s.id); fs.unlink(path.join(DATA_DIR, s.id + '.json'), () => { }); } });
}, 6 * 3600 * 1000);

load();
const server = app.listen(config.port, config.host, () => {
  console.log('==============================================');
  console.log(' Bancada didática Soft-Starter SSW05' + (NO_HUB ? ' (iniciada pelo HUB)' : ''));
  console.log('==============================================');
  console.log(` Local:      http://localhost:${config.port}`);
  const nets = os.networkInterfaces();
  Object.values(nets).flat().filter(n => n && n.family === 'IPv4' && !n.internal).forEach(n => console.log(` Na rede:    http://${n.address}:${config.port}   (alunos)`));
  console.log(` Instrutor:  http://localhost:${config.port}/instrutor.html?token=${config.instrutorToken}`);
  console.log(` Rede simulada: ${config.rede}  ·  Ctrl+C para parar`);
  if (!NO_HUB && config.abrirNavegador && (IS_EXE || process.argv.includes('--abrir'))) {
    const url = `http://localhost:${config.port}`;
    const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    require('child_process').exec(cmd, () => { });
  }
  if (IS_EXE) console.log('\n Deixe esta janela aberta durante a aula. Para encerrar o simulador, feche-a.\n');
});
vr = criarVR({
  atender: app, portaTela: config.port, pastaDados: path.join(WORK, 'data'), log: (m) => console.log(m), ipSim: '0.0.0.0',
  nome: 'Bancada didática Soft-Starter SSW05 (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: SEM_GRAVAR,
  desligada: process.env.SIM_SEM_VR === '1',
  estadoDeQualquerLugar: true,                       // quem confere se veio deste PC é atenderVR(), acima (aceita também o endereço do próprio PC)
});
function encerrar() { clearInterval(relogioVR); for (const r of telas) try { r.end(); } catch (_) { /* já fechou */ } try { vr.fechar(); } catch (_) { /* não abriu */ } process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error('\n==============================================================');
    console.error(` ATENÇÃO: a porta ${config.port} já está em uso.`);
    console.error(' Provavelmente o simulador (versão anterior) já está aberto em');
    console.error(' outra janela. Feche TODAS as janelas pretas do simulador e');
    console.error(IS_EXE ? ' abra o .exe de novo. (Ou mude "port" no config.json ao lado do .exe.)' : ' rode INICIAR_SIMULADOR.bat de novo. (Ou mude "port" no config.json.)');
    console.error('==============================================================\n');
  } else console.error(err);
  if (IS_EXE) { console.log('Pressione Enter para fechar...'); process.stdin.resume(); process.stdin.once('data', () => process.exit(1)); return; }
  process.exit(1);
});
