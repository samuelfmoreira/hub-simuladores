'use strict';
/**
 * Unidade hidráulica com painel de comando: servidor do simulador para o HUB de simuladores.
 *
 * A simulação inteira roda dentro da página (unidade-hidraulica.html): este servidor só entrega esse arquivo.
 * O mesmo arquivo abre com dois cliques, sem Node, sem HUB e sem internet (o three.js vai embutido).
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3430)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 * Este simulador não fala com CLP externo (o comando é por relés, na tela), por isso não abre servidor de protocolo e não usa SIM_IP.
 * Nada fica gravado no PC. "Restaurar original" do HUB abre a tela com ?hubRestaurar=1 e ela limpa o que houver no navegador.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3430);
const NO_HUB = process.env.HUB === '1';
const TELA = path.join(__dirname, 'unidade-hidraulica.html');
const TIPOS = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8' };

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"
if (!fs.existsSync(TELA)) { log('falta o arquivo unidade-hidraulica.html nesta pasta: baixe o pacote de novo'); process.exit(1); }

const srv = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/' || url === '/index.html' || url === '/unidade-hidraulica.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(TELA).pipe(res); }
  // ícone, guia e imagens do guia (somente arquivos desta pasta)
  const m = /^\/(icone\.svg|GUIA\.md|guia\/[\w.-]+\.(?:jpg|png))$/.exec(url);
  if (m) {
    const arq = path.join(__dirname, m[1]);
    if (fs.existsSync(arq)) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); return fs.createReadStream(arq).pipe(res); }
  }
  res.writeHead(404); res.end('não encontrado');
});
srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Unidade hidráulica com painel de comando pronta: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciada pelo HUB)' : ''} | a simulação roda na página, sem rede industrial`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
function encerrar() { log('encerrando'); process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
