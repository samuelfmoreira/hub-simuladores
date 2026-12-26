'use strict';
/**
 * Bancada de sensores industriais: servidor do simulador para o HUB de simuladores.
 *
 * A simulação inteira roda dentro da página (bancada-sensores.html): este servidor só entrega esse arquivo.
 * O mesmo arquivo abre com dois cliques, sem Node e sem HUB (aí só não há realidade virtual).
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3360)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 * Este simulador não fala com CLP externo (o CLP é virtual, na tela), por isso não abre servidor de protocolo.
 * SIM_IP só serve para marcar a rede virtual do HUB na lista de endereços da realidade virtual.
 * O que o aluno fez fica guardado no navegador. "Restaurar original" do HUB abre a tela com ?hubRestaurar=1 e ela apaga tudo.
 *
 * Realidade virtual no celular (óculos tipo VR Box):
 *   SIM_VR_PORT    porta HTTPS da página do celular (padrão: porta da tela + 5000, ou seja 8360)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 *   A tela do PC publica o estado da simulação (POST /api/vr/estado, só deste computador) e o servidor repassa aos
 *   celulares. Os comandos do óculos (botoeiras, disjuntor, ajuste do sensor) voltam para a tela do PC executar:
 *   ver src/vr-comandos.js. O certificado HTTPS próprio fica em data/vr-certificado.json.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const { criarComandosVR } = require('./src/vr-comandos');
const CERT = require('./src/certificado');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3360);
const NO_HUB = process.env.HUB === '1';
const PASTA_DADOS = path.join(__dirname, 'data');
const ARQ = {
  '/': ['bancada-sensores.html', 'text/html; charset=utf-8'], '/index.html': ['bancada-sensores.html', 'text/html; charset=utf-8'], '/bancada-sensores.html': ['bancada-sensores.html', 'text/html; charset=utf-8'],
  '/vr.html': ['vr.html', 'text/html; charset=utf-8'], '/icone.svg': ['icone.svg', 'image/svg+xml'], '/favicon.svg': ['icone.svg', 'image/svg+xml'],
};

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"
if (!fs.existsSync(path.join(__dirname, 'bancada-sensores.html'))) { log('falta o arquivo bancada-sensores.html nesta pasta: baixe o pacote de novo'); process.exit(1); }

/**
 * A tela do PC, com uma marca a mais: <meta name="sim-servidor">. É por ela que a página sabe que foi entregue por este servidor.
 *   content="local"   aberta neste computador: é a bancada que o óculos vê e comanda (tem o botão Realidade virtual completo);
 *   content="remoto"  aberta em outro computador da rede: roda a sua própria bancada, e o botão só explica onde a realidade virtual abre.
 * O mesmo arquivo aberto com dois cliques não tem a marca e não procura servidor nenhum.
 */
const tela = { quando: 0, local: null, remoto: null };
function telaDoPc(local) {
  const f = path.join(__dirname, 'bancada-sensores.html'), q = fs.statSync(f).mtimeMs;
  if (q !== tela.quando) { const t = fs.readFileSync(f, 'utf8'), com = (v) => Buffer.from(t.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="sim-servidor" content="${v}">`)); tela.quando = q; tela.local = com('local'); tela.remoto = com('remoto'); }
  return local ? tela.local : tela.remoto;
}

/** A requisição veio deste computador? (a tela do PC pode ter sido aberta por localhost ou pelo IP do próprio PC) */
function proprio(req) {
  const a = String((req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, '');
  if (a === '127.0.0.1' || a === '::1') return true;
  try { return CERT.ipsDoPc().some((x) => x.ip === a); } catch (_) { return false; }
}

function atender(req, res) {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (cmd.tratar(req, res, url)) return;                                          // comandos do óculos e chave do professor
  if (url === '/api/vr/estado' && !proprio(req)) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end('{"ok":false,"erro":"só a tela aberta neste computador publica o estado"}'); return; }
  if (fluxoVR.tratar(req, res, url)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, url)) return;                                           // /api/vr, pose, estado e eventos para os celulares
  const a = ARQ[url];
  if (a && a[0] === 'bancada-sensores.html') { res.writeHead(200, { 'Content-Type': a[1], 'Cache-Control': 'no-cache' }); return res.end(telaDoPc(proprio(req))); }
  if (a) { const f = path.join(__dirname, a[0]); if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': a[1], 'Cache-Control': 'no-cache' }); return fs.createReadStream(f).pipe(res); } }
  res.writeHead(404); res.end('não encontrado');
}

const srv = http.createServer(atender);
const vr = criarVR({
  atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP,
  nome: 'Bancada de sensores industriais (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === '1',
  desligada: process.env.SIM_SEM_VR === '1',
  estadoDeQualquerLugar: true,                                                     // quem publica já foi conferido acima (proprio): este PC, por localhost ou pelo IP dele
});
const cmd = criarComandosVR({ proprio, vr, log });

srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Bancada de sensores industriais pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | a simulação roda na página, sem rede industrial`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
function encerrar() { log('encerrando'); cmd.fechar(); vr.fechar(); process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
