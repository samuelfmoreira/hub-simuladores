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

const DATA_DIR = path.join(WORK, 'data', 'sessions');
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- armazenamento de sessões ---------- */
const sessions = new Map();
function load() {
  fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).forEach(f => {
    try { const s = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')); if (s && s.id) sessions.set(s.id, s); } catch (e) { /* ignora */ }
  });
  console.log(`Sessões carregadas: ${sessions.size}`);
}
const pending = new Map();
function persist(s) {
  s.updated = new Date().toISOString();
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
  const c = parseCookies(req);
  let s = c.ssw05sid && sessions.get(c.ssw05sid);
  if (!s) {
    s = newSession();
    res.setHeader('Set-Cookie', `ssw05sid=${s.id}; Path=/; Max-Age=${config.sessaoDias * 86400}; SameSite=Lax; HttpOnly`);
  }
  req.sessao = s;
  next();
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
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
