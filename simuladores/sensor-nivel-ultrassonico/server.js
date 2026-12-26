'use strict';
/**
 * Sensor ultrassônico VEGA: servidor do simulador (padrão do HUB de simuladores).
 *
 * Contrato do HUB:
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3320)
 *   SIM_IP         este simulador é CLIENTE Modbus TCP (não abre servidor de protocolo); o valor é só informativo
 *   HUB=1          iniciado pelo HUB: não abre navegador
 * Realidade virtual (v1.4.0): uma segunda porta, HTTPS, atende a mesma tela para o celular no óculos (o giroscópio só funciona em página segura).
 *   SIM_VR_PORT    porta HTTPS da realidade virtual (padrão: porta da tela + 5000, isto é, 8320)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 *   SIM_SEM_GRAVAR=1  testes: não lê nem grava nada em data/ (sessões e certificado)
 * Dados do usuário só em data/ (listada em preservarAoAtualizar; "Restaurar original" apaga a pasta).
 *
 * Vários alunos ao mesmo tempo: cada navegador entra numa SESSÃO (src/sessoes.js) com o seu tanque, o seu
 * transmissor e a sua conexão com o seu CLP. O CLP de demonstração de cada sessão escuta só neste PC (127.x).
 *
 * Sem dependências: http + Server-Sent Events (tela ao vivo) + POST para os comandos.
 * O núcleo (src/nucleo.js) roda em passo fixo de 2 ms.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Gerente } = require('./src/sessoes');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const { criarRotas } = require('./src/clpv');
const TG = require('./src/tags');
const { PARAMETROS, SENSOR, GEO, FUNDO_AD } = require('./src/nucleo');
const { LIMITES } = require('./src/modbus/programa-demo');
const pkg = require('./package.json');

// ---------------------------------------------------------------- contrato do HUB
const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3320);
const IP = process.env.SIM_IP || '0.0.0.0';
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"

// ---------------------------------------------------------------- sessões e núcleo
const SEM_GRAVAR = process.env.SIM_SEM_GRAVAR === '1';
const gerente = new Gerente({ pastaDados: PASTA_DADOS, log, semGravar: SEM_GRAVAR });
const PASSO = 0.002;                  // 2 ms
let ultimo = process.hrtime.bigint();
setInterval(() => {
  const agora = process.hrtime.bigint();
  let dt = Number(agora - ultimo) / 1e9; ultimo = agora;
  dt = Math.min(dt, 0.1);             // o PC travou: não "pula" a física
  gerente.passo(dt, PASSO);
}, 10);
setInterval(() => gerente.tick(Date.now()), 50);      // varredura controlada da rede, por sessão

// ---------------------------------------------------------------- tela (arquivos estáticos + API)
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.st': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const assinantes = new Map();         // resposta SSE -> sessão

function json(res, cod, obj) { res.writeHead(cod, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function corpo(req) {
  return new Promise((resolve, reject) => {
    let c = '';
    req.on('data', (d) => { c += d; if (c.length > 1e5) { req.destroy(); reject(new Error('corpo grande demais')); } });
    req.on('end', () => { try { resolve(JSON.parse(c || '{}')); } catch (e) { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}
function enderecos() {                // IPs deste PC, para o professor passar aos alunos
  const out = [];
  for (const lista of Object.values(os.networkInterfaces())) for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  return out;
}
const textoArquivo = (rel) => { try { return fs.readFileSync(path.join(__dirname, rel), 'utf8'); } catch (_) { return ''; } };

// ---------------------------------------------------------------- realidade virtual: o que é de cada sessão
// O módulo vr-servidor.js (igual para todo simulador do HUB) não conhece sessões. Aqui ficam as duas coisas que aqui são por sessão:
// as poses (o id da pose do óculos começa pelo código da sessão) e quantos celulares estão com a página aberta.
const posesDa = (sid) => vr.posesVivas().filter((p) => p.id.startsWith(sid));
const celulares = new Map();          // sessão -> celulares com a corrente de eventos aberta
function comandoDoOculos(req, res, s) {
  let c = '';
  req.on('data', (d) => { c += d; if (c.length > 500) req.destroy(); });
  req.on('end', () => {
    let r; try { r = s.comandoVR(JSON.parse(c || '{}')) || { ok: true }; } catch (e) { r = { ok: false, erro: 'pedido inválido' }; }
    json(res, r.ok === false ? 403 : 200, r);
  });
}

// S7-1200 virtual · Ladder: um por sessão (src/clpv/), treino sem CLP externo
const rotasClpv = criarRotas({
  obter: (req) => { const s = gerente.obter(new URL(req.url, 'http://x').searchParams.get('s')); if (s) s.tocar(); return s ? s.clpv : null; },
  aoComandar: async (c, clpv, req) => { if (c.c === 'ativo') await gerente.obter(new URL(req.url, 'http://x').searchParams.get('s')).comandoClpv(!!c.v); },
});
async function atender(req, res) {
  const u = new URL(req.url || '/', 'http://x');
  const rota = decodeURIComponent(u.pathname);
  const sessao = () => gerente.obter(u.searchParams.get('s'));
  if (rota === '/api/vr' && u.searchParams.get('s')) {        // a janela do QR Code: os números são da sessão dela
    const sid = u.searchParams.get('s'); return json(res, 200, Object.assign(vr.estado(), { conectados: celulares.get(sid) || 0, emVR: posesDa(sid).length }));
  }
  if (rota === '/api/vr/comando' && req.method === 'POST') { const s = sessao(); return s ? comandoDoOculos(req, res, s) : json(res, 404, { ok: false, erro: 'sessão não encontrada' }); }
  if (rotasClpv(req, res, rota)) return;                      // S7-1200 virtual: /api/clpv/…?s=sessão
  if (fluxoVR.tratar(req, res, rota)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, rota)) return;                      // /api/vr e /api/vr/pose
  try {
    if (rota === '/api/info') {
      return json(res, 200, { nome: 'Sensor ultrassônico VEGA', versao: pkg.version, porta: PORTA_WEB, hub: NO_HUB, enderecos: enderecos(),
        tags: TG.tabelaDocs(), parametros: PARAMETROS, sensor: SENSOR, geo: GEO, fundoAd: FUNDO_AD, limitesDemo: LIMITES,
        st: { gvl: textoArquivo('docs/GVL_SIM.st'), io: textoArquivo('docs/PRG_Modbus_IO.st'), nivel: textoArquivo('docs/PRG_Nivel.st') } });
    }
    if (rota === '/api/sessoes' && req.method === 'GET') return json(res, 200, { sessoes: gerente.lista() });
    if (rota === '/api/sessoes' && req.method === 'POST') {
      const c = await corpo(req);
      if (c.excluir) return json(res, 200, { ok: await gerente.excluir(c.excluir) });
      const s = gerente.criar(c.nome);
      return json(res, 200, { ok: true, id: s.id, nome: s.nome });
    }
    if (rota === '/api/estado') { const s = sessao(); return s ? json(res, 200, s.retrato()) : json(res, 404, { ok: false, erro: 'sessão não encontrada' }); }
    if (rota === '/api/eventos') {        // estado ao vivo da sessão, 10 vezes por segundo
      const s = sessao();
      if (!s) return json(res, 404, { ok: false, erro: 'sessão não encontrada' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(s.retrato())}\n\n`);
      const ps = JSON.stringify(posesDa(s.id)); res.write(`event: v\ndata: ${ps}\n\n`); posesEnviadas.set(res, ps);
      if (vr.assinante(req)) { celulares.set(s.id, (celulares.get(s.id) || 0) + 1); req.on('close', () => celulares.set(s.id, Math.max(0, (celulares.get(s.id) || 1) - 1))); }
      assinantes.set(res, s); s.telas++; s.tocar();
      req.on('close', () => { posesEnviadas.delete(res); if (assinantes.delete(res)) { s.telas = Math.max(0, s.telas - 1); s.tocar(); } });
      return;
    }
    if (rota === '/api/comando' && req.method === 'POST') {
      const s = sessao();
      if (!s) return json(res, 404, { ok: false, erro: 'sessão não encontrada' });
      return json(res, 200, await s.comando(await corpo(req)));
    }
  } catch (e) { return json(res, 400, { ok: false, erro: e.message }); }

  // arquivos estáticos (só dentro de public/)
  const arq = path.resolve(PUB, '.' + (rota === '/' ? '/index.html' : rota));
  if (!arq.startsWith(PUB) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
const posesEnviadas = new Map();      // resposta SSE -> últimas poses mandadas (o evento "v" só vai quando muda)
setInterval(() => {
  for (const [r, s] of assinantes) {
    if (!gerente.obter(s.id)) { r.write('event: fim\ndata: {}\n\n'); r.end(); assinantes.delete(r); continue; }   // sessão excluída
    r.write(`data: ${JSON.stringify(s.retrato())}\n\n`);
    const ps = JSON.stringify(posesDa(s.id)); if (ps !== posesEnviadas.get(r)) { posesEnviadas.set(r, ps); r.write(`event: v\ndata: ${ps}\n\n`); }   // espelho do óculos
  }
}, 100);

// a segunda porta, HTTPS, com a mesma tela e a mesma API (para o celular no óculos)
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: IP,
  nome: 'Sensor ultrassonico VEGA (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: SEM_GRAVAR,
  desligada: process.env.SIM_SEM_VR === '1',
});

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Sensor ultrassônico VEGA v${pkg.version} pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | cliente Modbus TCP, IP informado: ${IP}`);
  const ips = enderecos();
  if (ips.length) log(`outros PCs da rede abrem por: ${ips.map((i) => `http://${i}:${PORTA_WEB}`).join('  ou  ')}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') {
    require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
  }
});

let encerrando = false;
async function encerrar() { if (encerrando) return; encerrando = true; log('encerrando'); try { vr.fechar(); } catch (_) { /* ok */ } try { await gerente.encerrar(); } catch (_) { /* ok */ } setTimeout(() => process.exit(0), 300); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
