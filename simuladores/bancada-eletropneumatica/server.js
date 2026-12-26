'use strict';
/**
 * Bancada de eletropneumática: servidor do simulador para o HUB de simuladores.
 *
 * A simulação inteira roda dentro da página (bancada-eletropneumatica.html): este servidor entrega esse arquivo.
 * O mesmo arquivo abre com dois cliques, sem Node e sem HUB.
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3420)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 * Este simulador não fala com CLP externo (o CLP é virtual, na tela), por isso não abre servidor de protocolo e não usa SIM_IP.
 * O que o aluno fez fica guardado no navegador. "Restaurar original" do HUB abre a tela com ?hubRestaurar=1 e ela apaga tudo.
 *
 * Realidade virtual no celular (só existe com este servidor rodando: pelo HUB ou pelo INICIAR_COM_REALIDADE_VIRTUAL.bat;
 * com dois cliques no .html ou pelo INICIAR_SIMULADOR.bat, que só abre o arquivo, não há):
 *   SIM_VR_PORT      porta HTTPS da realidade virtual (padrão: porta da tela + 5000, ou seja, 8420)
 *   SIM_SEM_VR=1     não abre a porta HTTPS
 *   SIM_SEM_GRAVAR=1 não guarda o certificado em data/ (testes)
 * Como a simulação roda na página do PC, é ela que conta ao celular o que está acontecendo:
 *   página do PC  --POST /api/vr/estado (20 por segundo, só com celular ligado)-->  servidor  --evento "e"-->  celular
 *   página do PC  --POST /api/vr/fixos  (o kit de peças, quando muda)----------->  servidor  <--GET /api/vr/fixos--  celular
 *   celular       --POST /api/vr/pose   (a cabeça, para o espelho)-------------->  servidor  --evento "v"-->  página do PC
 *   celular       --POST /api/vr/comando (LISTA FECHADA, com trava)------------->  servidor  --evento "c"-->  página do PC (que executa no núcleo)
 * Só a tela aberta NESTE computador publica o estado, guarda o kit, muda a trava e recebe os comandos do óculos.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3420);
const NO_HUB = process.env.HUB === '1';
const TELA = path.join(__dirname, 'bancada-eletropneumatica.html');
const TELA_VR = path.join(__dirname, 'bancada-eletropneumatica-vr.html');
const ICONE = path.join(__dirname, 'icone.svg');
const PASTA_DADOS = path.join(__dirname, 'data');

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"
if (!fs.existsSync(TELA)) { log('falta o arquivo bancada-eletropneumatica.html nesta pasta: baixe o pacote de novo'); process.exit(1); }

const json = (res, cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const html = (res, arq) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); fs.createReadStream(arq).pipe(res); };
/** A requisição veio deste computador? (por localhost ou por um dos endereços do próprio PC) */
function daqui(req) {
  const a = ((req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, ''); if (a === '127.0.0.1' || a === '::1') return true;
  try { for (const l of Object.values(os.networkInterfaces())) for (const i of l || []) if (i.address === a) return true; } catch (_) { /* sem rede */ }
  return false;
}
function corpo(req, res, max, f) { let c = ''; req.on('data', (d) => { c += d; if (c.length > max) req.destroy(); }); req.on('end', () => { let d; try { d = JSON.parse(c || '{}'); } catch (_) { return json(res, 400, { ok: false, erro: 'pedido inválido' }); } f(d && typeof d === 'object' ? d : {}); }); }

// ------------------------------------------------------------------ o que a tela do PC conta ao servidor (para o celular)
let fixos = null, fixosTxt = '', ultimo = null;          // o kit de peças e o último retrato da simulação
let dona = '', tDona = 0;                                // só UMA tela do PC publica (duas abas abertas não brigam no óculos)
let nCel = 0, nCelAnt = -1;                              // celulares com a página aberta
const telas = new Set();                                 // corrente de eventos da(s) tela(s) do PC: poses, comandos do óculos e contagem
const paraTelas = (ev, obj) => { const m = `event: ${ev}\ndata: ${JSON.stringify(obj)}\n\n`; for (const r of telas) r.write(m); };

// ------------------------------------------------------------------ comandos do óculos: LISTA FECHADA, com trava
// Só entram: botoeiras (botão pulsador elétrico e pneumático), chave e emergência do módulo de botoeiras, e o acionamento
// manual auxiliar das válvulas solenoide. Fonte, compressor, registro de ar, ajustes, montagem e Ladder NÃO entram.
// Quem executa é a página do PC (o núcleo roda lá); aqui cada campo é conferido contra o kit e a montagem que ela publicou.
// Botão e acionamento manual são de segurar: o celular renova enquanto a pessoa olha, e quem SOLTA é este servidor
// (se o celular perder o Wi-Fi com o botão apertado, ele não fica preso).
let vrInterage = true;                                   // a caixa "O que o óculos pode fazer" da janela do QR Code
const presos = new Map();                                // chave -> { c, desde, prazo }
const PULSO_MIN = 400, RENOVA = 1000, SEGURA_MAX = 15000;       // ms: toque mínimo; quanto vale cada renovação do celular (ele renova a cada 250 ms); máximo de um aperto só
function validar(d) {
  if (!fixos || !ultimo) return { erro: 'A tela do simulador ainda não está aberta no PC.', cod: 503 };
  const id = typeof d.id === 'string' && /^[0-9A-Za-z]{1,8}$/.test(d.id) ? d.id : '', v = d.v === true ? true : d.v === false ? false : null;
  if (!id || v === null) return { erro: 'comando não aceito pelo óculos' };
  const el = (fixos.el || []).find((c) => c.id === id), pn = (fixos.pn || []).find((c) => c.id === id), dono = (fixos.donos && fixos.donos[id]) || id;
  if (!Array.isArray(ultimo.montados) || !ultimo.montados.includes(dono)) return { erro: 'essa peça não está na bancada' };
  if (d.cmd === 'botao' && ((el && el.tipo === 'botao') || (pn && pn.tipo === 'v32_botao'))) return { c: { cmd: 'botao', id, v }, segura: true, nome: `botão ${id}` };
  if (d.cmd === 'chave' && el && (el.tipo === 'chave' || el.tipo === 'emergencia')) return { c: { cmd: 'chave', id, v }, nome: el.tipo === 'chave' ? `chave ${id} ${v ? 'em 1' : 'em 0'}` : `emergência ${id} ${v ? 'acionada' : 'solta'}` };
  if (d.cmd === 'manual' && pn && (d.lado === '14' || d.lado === '12') && (pn.tipo === 'v52_sol2' || ((pn.tipo === 'v52_sol' || pn.tipo === 'v32_sol') && d.lado === '14'))) return { c: { cmd: 'manual', id, lado: d.lado, v }, segura: true, nome: `acionamento manual da ${id} (lado ${d.lado})` };
  return { erro: 'comando não aceito pelo óculos' };
}
function comandoVR(d) {
  if (!vrInterage) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  const r = validar(d); if (r.erro) return { ok: false, erro: r.erro, cod: r.cod };
  if (!telas.size) return { ok: false, erro: 'A tela do simulador não está aberta no PC.', cod: 503 };
  const agora = Date.now();
  if (!r.segura) { paraTelas('c', r.c); log(`Óculos: ${r.nome}.`); return { ok: true }; }
  const k = `${r.c.cmd}|${r.c.id}|${r.c.lado || ''}`, p = presos.get(k);
  if (r.c.v) {
    if (p) { if (agora - p.desde > SEGURA_MAX) { p.prazo = agora; return { ok: false, erro: 'Solte e olhe de novo para continuar apertando.' }; } p.prazo = agora + RENOVA; return { ok: true }; }
    presos.set(k, { c: r.c, desde: agora, prazo: agora + RENOVA }); paraTelas('c', r.c); log(`Óculos: ${r.nome} apertado.`);
  } else if (p) p.prazo = Math.max(p.desde + PULSO_MIN, agora);
  return { ok: true };
}
function soltar(todos) { const agora = Date.now(); for (const [k, p] of presos) if (todos || agora >= p.prazo) { presos.delete(k); paraTelas('c', Object.assign({}, p.c, { v: false })); } }
let posesAnt = '[]';
const relogio = setInterval(() => {
  soltar(false);
  if (!telas.size) return;
  if (nCel !== nCelAnt) { nCelAnt = nCel; paraTelas('n', { celulares: nCel }); }
  const j = JSON.stringify(vr.posesVivas()); if (j !== posesAnt) { posesAnt = j; for (const r of telas) r.write(`event: v\ndata: ${j}\n\n`); }
}, 50);

function atender(req, res) {
  const url = decodeURIComponent((req.url || '/').split('?')[0]), busca = (req.url || '').split('?')[1] || '';
  // ---- o que só a tela aberta neste PC pode fazer
  if (url === '/api/vr/estado' && req.method === 'POST') {
    if (!daqui(req)) return json(res, 403, { ok: false, erro: 'só a tela aberta neste computador publica o estado' });
    const t = (/(?:^|&)tela=([a-z0-9]{4,24})(?:&|$)/i.exec(busca) || [])[1] || 'tela', agora = Date.now();
    if (dona && dona !== t && agora - tDona < 3000) return json(res, 409, { ok: false, erro: 'outra janela deste simulador já está mostrando a bancada no óculos' });
    dona = t; tDona = agora;
    let c = ''; req.on('data', (d) => { if (c.length < 600000) c += d; }); req.on('end', () => { try { const r = JSON.parse(c); if (r && typeof r === 'object') ultimo = r; } catch (_) { /* o módulo responde 400 */ } });
    // segue para vr.tratar, que guarda o retrato e o repassa aos celulares
  }
  if (url === '/api/vr/fixos') {
    if (req.method === 'POST') { if (!daqui(req)) return json(res, 403, { ok: false }); return corpo(req, res, 600000, (d) => { if (!Array.isArray(d.pn) || !Array.isArray(d.el)) return json(res, 400, { ok: false }); fixos = d; fixosTxt = JSON.stringify(d); json(res, 200, { ok: true }); }); }
    if (!fixosTxt) return json(res, 503, { ok: false, erro: 'A tela do simulador ainda não está aberta no PC.' });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(fixosTxt);
  }
  if (url === '/api/vr/trava' && req.method === 'POST') {
    if (!daqui(req)) return json(res, 403, { ok: false });
    return corpo(req, res, 200, (d) => { const novo = d.interage !== false; if (novo !== vrInterage) { vrInterage = novo; if (!novo) soltar(true); log(novo ? 'Interação pelo óculos ligada (botoeiras, chave, emergência e acionamento manual das válvulas).' : 'Interação pelo óculos desligada: o óculos só observa.'); } json(res, 200, { ok: true, interage: vrInterage }); });
  }
  if (url === '/api/vr/tela') {
    if (!daqui(req)) return json(res, 403, { ok: false });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n'); res.write(`event: n\ndata: ${JSON.stringify({ celulares: nCel })}\n\n`); res.write(vr.linhaPoses());
    telas.add(res); req.on('close', () => { telas.delete(res); if (!telas.size) soltar(true); }); return;
  }
  // ---- o único comando que o celular manda (além da pose da cabeça)
  if (url === '/api/vr/comando' && req.method === 'POST') return corpo(req, res, 500, (d) => { const r = comandoVR(d), cod = r.ok ? 200 : r.cod || 403; delete r.cod; json(res, cod, r); });
  if (url === '/api/vr/eventos' && /(?:^|&)vr=1(?:&|$)/.test(busca)) { nCel++; req.on('close', () => { nCel--; }); }
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;               // /api/vr, /api/vr/pose, /api/vr/estado e /api/vr/eventos
  // ---- as páginas
  if (url === '/' || url === '/index.html' || url === '/bancada-eletropneumatica.html') return html(res, TELA);
  if (url === '/vr.html') { if (fs.existsSync(TELA_VR)) return html(res, TELA_VR); res.writeHead(404); return res.end('falta o arquivo bancada-eletropneumatica-vr.html nesta pasta'); }
  if (url === '/icone.svg') { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' }); return fs.createReadStream(ICONE).pipe(res); }
  res.writeHead(404); res.end('não encontrado');
}

const srv = http.createServer(atender);
srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Bancada de eletropneumática pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | a simulação roda na página, sem rede industrial`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP || '0.0.0.0',
  nome: 'Simulador Bancada de eletropneumática (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === '1',
  desligada: process.env.SIM_SEM_VR === '1',
  estadoDeQualquerLugar: true,                        // quem confere se veio deste PC é atender(), acima (aceita também o endereço do próprio PC)
});
function encerrar() { log('encerrando'); clearInterval(relogio); for (const r of telas) try { r.end(); } catch (_) { /* já fechou */ } vr.fechar(); process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
