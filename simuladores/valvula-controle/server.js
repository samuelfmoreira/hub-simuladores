'use strict';
// Válvula de controle com posicionador — servidor do simulador (contrato do HUB: SIM_HTTP_PORT, SIM_IP, HUB=1).
// O núcleo roda aqui; a tela recebe o estado por SSE. Sem dependências.
// Realidade virtual: a mesma tela também sai por HTTPS na porta da tela + 5000 (o giroscópio do celular só funciona em página segura).
// Variáveis: SIM_VR_PORT (outra porta para a realidade virtual) · SIM_SEM_VR=1 (desliga) · SIM_SEM_GRAVAR=1 (testes: não lê nem grava data/).
const http = require('http'), fs = require('fs'), path = require('path');
const { criarNucleo, DT, FALHAS, PONTOS, NOME_PORTA } = require('./src/nucleo');
const { CAT } = require('./src/catalogo');
const { ESCRITA, LEITURA } = require('./src/mapa');
const { criarPonte } = require('./src/modbus');
const { criarClpDemo } = require('./src/clp-demo');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const { ClpVirtual, criarRotas } = require('./src/clpv');
const pacote = require('./package.json');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3440);
const PUB = path.join(__dirname, 'public'), DADOS = path.join(__dirname, 'data');
const ARQ_ESTADO = path.join(DADOS, 'estado.json'), ARQ_REDE = path.join(DADOS, 'rede.json');
const mensagens = [];
const log = (m) => { const l = `[${new Date().toLocaleTimeString('pt-BR')}] ${m}`; console.log(l); mensagens.push(l); if (mensagens.length > 60) mensagens.shift(); };
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
const lerJson = (arq) => { if (SEM_GRAVAR) return null; try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch (e) { return null; } };
const gravarJson = (arq, o) => { if (SEM_GRAVAR) return; try { fs.mkdirSync(DADOS, { recursive: true }); fs.writeFileSync(arq, JSON.stringify(o, null, 1)); } catch (e) { log('não consegui gravar ' + path.basename(arq) + ': ' + e.message); } };

let nucleo = criarNucleo(lerJson(ARQ_ESTADO));
let rede = Object.assign({ host: '192.168.100.10', porta: 502, unidade: 1, ativo: false, demo: false }, lerJson(ARQ_REDE) || {});
rede.demo = false;                                                     // a demonstração nunca volta ligada sozinha
const ponte = criarPonte({ escrita: ESCRITA, leitura: LEITURA, log });
const demo = criarClpDemo(log);
if (rede.ativo) ponte.configurar(rede);

// ---------- S7-1200 virtual · Ladder: treino sem CLP externo (src/clpv/). Com ele no comando, o Modbus TCP fica parado ----------
const ARQ_CLPV = path.join(DADOS, 'clpv.json'), DEF_CLPV = require('./src/clpv-def');
let tGravaClpv = null;
const criarClpv = (s) => new ClpVirtual(DEF_CLPV, s, () => { clearTimeout(tGravaClpv); tGravaClpv = setTimeout(() => gravarJson(ARQ_CLPV, clpv.guardar()), 500); });
let clpv = criarClpv(lerJson(ARQ_CLPV));
function passoClpv(dt) {
  const r = nucleo.vistaClp();
  clpv.passo(dt, { tx: { 'FIT-101': 4 + 16 * r.q / 8, 'ZT-101': 4 + 0.16 * r.pos, 'PT-101': 4 + 4 * r.p1 }, contatos: { S1: r.remoto, 'ZSC-101': r.fechada, 'ZSO-101': r.aberta }, proc: r });
  if (clpv.ativo) nucleo.comando({ t: 'clp', online: clpv.saidas.on, mA: Math.max(0, clpv.saidas.rx['FY-101'] || 0), bomba: !!clpv.saidas.cargas.K1 });
}
async function comandoClpv(c) {
  if (c.c !== 'ativo') return;
  if (clpv.ativo) {                                                    // assume o comando: solta o CLP externo e deixa o processo pronto (ar aberto, chave em Remoto)
    if (rede.demo) { rede.demo = false; await demo.desligar(); } rede.ativo = false; ponte.configurar(null);
    for (const x of [{ t: 'rede', v: true }, { t: 'chave', v: 'REMOTO' }]) nucleo.comando(x);
    log('S7-1200 virtual no comando: ar aberto e chave em REMOTO. A comunicação Modbus TCP ficou desligada.');
  } else { nucleo.comando({ t: 'clp', online: false, bomba: false, mv: 0 }); log('S7-1200 virtual fora do comando.'); }
}

// ---------- laço de simulação ----------
let tAnt = Date.now(), resto = 0, guardado = '';
setInterval(() => {
  const agora = Date.now(); resto += Math.min(0.25, (agora - tAnt) / 1000); tAnt = agora;
  let n = Math.floor(resto / DT); resto -= n * DT;
  while (n-- > 0) { nucleo.passo(DT); passoClpv(DT); }
}, 20);
setInterval(() => { const s = JSON.stringify(nucleo.guardar()); if (s !== guardado) { guardado = s; gravarJson(ARQ_ESTADO, nucleo.guardar()); } }, 3000);

// ---------- ponte com o CLP ----------
let ocupado = false;
async function cicloClp() {
  if (!ocupado && (rede.ativo || rede.demo)) {
    ocupado = true;
    try {
      const r = nucleo.retrato(), vals = {};
      for (const it of ESCRITA) vals[it.nome] = Math.max(0, Math.min(65535, Math.round(it.de(r) * it.escala)));
      await ponte.ciclo(vals, (lidos) => {
        const c = { t: 'clp', online: true };
        if (lidos.FY_101 != null) c.mv = lidos.FY_101 / 100;
        if (lidos.CMD_BOMBA != null) c.bomba = lidos.CMD_BOMBA !== 0;
        nucleo.comando(c);
      });
      if (ponte.situacao().estado !== 'conectado') nucleo.comando({ t: 'clp', online: false });
    } finally { ocupado = false; }
  }
  setTimeout(cicloClp, 100);
}
cicloClp();

async function aplicarRede(c) {
  if ((c.demo === true || c.ativo) && clpv.ativo) { clpv.ativo = false; nucleo.comando({ t: 'clp', online: false, bomba: false, mv: 0 }); log('O CLP da rede assumiu: o S7-1200 virtual só observa.'); }
  if (c.demo === true) {
    const onde = await demo.ligar();
    rede.demo = true; ponte.configurar({ host: onde.host, porta: onde.porta, unidade: 1 });
    nucleo.comando({ t: 'gabarito' }); nucleo.comando({ t: 'rede', v: true }); nucleo.comando({ t: 'reg', v: 1.4 }); nucleo.comando({ t: 'chave', v: 'REMOTO' });
    log('Ajuste rápido: demonstração ligada (ar aberto, chave em REMOTO, PI de vazão no CLP interno).');
    return;
  }
  if (c.demo === false && rede.demo) { rede.demo = false; await demo.desligar(); ponte.configurar(rede.ativo ? rede : null); nucleo.comando({ t: 'clp', online: false }); }
  if (c.host != null) {
    rede.host = String(c.host).trim().slice(0, 64); rede.porta = Math.max(1, Math.min(65535, Number(c.porta) || 502));
    rede.unidade = Math.max(0, Math.min(255, Number(c.unidade) || 1)); rede.ativo = !!c.ativo;
    gravarJson(ARQ_REDE, { host: rede.host, porta: rede.porta, unidade: rede.unidade, ativo: rede.ativo });
    if (!rede.demo) ponte.configurar(rede.ativo ? rede : null);
    if (!rede.ativo) nucleo.comando({ t: 'clp', online: false });
    log(rede.ativo ? `Procurando o CLP em ${rede.host}:${rede.porta}…` : 'Comunicação com o CLP desligada.');
  }
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.st': 'text/plain; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary' };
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
const quadro = () => JSON.stringify({ r: nucleo.retrato(), clp: ponte.situacao(), demo: demo.situacao(), rede: { host: rede.host, porta: rede.porta, unidade: rede.unidade, ativo: rede.ativo, demo: rede.demo } });
setInterval(() => { if (!clientes.size) return; const q = `data: ${quadro()}\n\n`; for (const c of clientes) c.write(q); }, 50);
setInterval(() => { if (!clientes.size) return; const v = vr.eventoPoses(); if (v) for (const c of clientes) c.write(v); }, 33);   // espelho do óculos

async function atender(req, res) {
  try {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (rotasClpv(req, res, url)) return;                              // S7-1200 virtual: /api/clpv/…
    if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;                              // /api/vr e /api/vr/pose (a pose não passa pelo núcleo: o óculos não comanda nada)
    if (url === '/api/eventos') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`data: ${quadro()}\n\n`); res.write(vr.linhaPoses()); vr.assinante(req); clientes.add(res); req.on('close', () => clientes.delete(res)); return;
    }
    if (url === '/api/estado') return json(res, JSON.parse(quadro()));
    if (url === '/api/info') return json(res, { versao: pacote.version, cat: CAT, falhas: FALHAS, pontos: PONTOS, portas: NOME_PORTA, escrita: ESCRITA.map(({ de, ...o }) => o), leitura: LEITURA, mensagens });
    if (req.method === 'POST' && url === '/api/cmd') return json(res, nucleo.comando(await corpo(req)));
    if (req.method === 'POST' && url === '/api/rede') { await aplicarRede(await corpo(req)); return json(res, { ok: true }); }
    if (req.method === 'POST' && url === '/api/demo') { demo.definir(await corpo(req)); return json(res, { ok: true }); }
    if (req.method === 'POST' && url === '/api/restaurar') {
      if (rede.demo) { rede.demo = false; await demo.desligar(); }
      ponte.configurar(rede.ativo ? rede : null);
      try { fs.rmSync(ARQ_ESTADO, { force: true }); } catch (e) { /* segue */ }
      nucleo = criarNucleo(); guardado = ''; try { fs.rmSync(ARQ_CLPV, { force: true }); } catch (e) { /* segue */ } clpv = criarClpv(null); log('Simulador restaurado ao original.'); return json(res, { ok: true });
    }
    if (url === '/' || url === '/index.html') return arquivo(res, PUB, 'index.html');
    if (url === '/icone.svg' || url === '/GUIA.md') return arquivo(res, __dirname, url.slice(1));
    if (url.startsWith('/guia/') || url.startsWith('/docs/')) return arquivo(res, __dirname, url.slice(1));
    return arquivo(res, PUB, url.slice(1));
  } catch (e) { log('erro: ' + e.message); json(res, { ok: false, msg: e.message }, 500); }
}
const rotasClpv = criarRotas({ obter: () => clpv, aoComandar: comandoClpv });
const vr = criarVR({ atender, portaTela: PORTA_WEB, pastaDados: DADOS, log, ipSim: process.env.SIM_IP, nome: 'Válvula de controle com posicionador (HUB de Simuladores)', porta: Number(process.env.SIM_VR_PORT) || undefined, semGravar: SEM_GRAVAR, desligada: process.env.SIM_SEM_VR === '1' });
http.createServer(atender).on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} já está em uso` : e.message); process.exit(1); })
  .listen(PORTA_WEB, '0.0.0.0', () => log(`Válvula de controle com posicionador v${pacote.version} pronta: http://localhost:${PORTA_WEB}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { vr.fechar(); process.exit(0); });
