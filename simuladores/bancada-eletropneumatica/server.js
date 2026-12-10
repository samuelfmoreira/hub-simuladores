'use strict';
/**
 * Bancada de eletropneumática: servidor do simulador para o HUB de simuladores.
 *
 * A simulação inteira roda dentro da página (bancada-eletropneumatica.html): este servidor só entrega esse arquivo.
 * O mesmo arquivo abre com dois cliques, sem Node e sem HUB.
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3420)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 * Este simulador não fala com CLP externo (o CLP é virtual, na tela), por isso não abre servidor de protocolo e não usa SIM_IP.
 * O que o aluno fez fica guardado no navegador. "Restaurar original" do HUB abre a tela com ?hubRestaurar=1 e ela apaga tudo.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3420);
const NO_HUB = process.env.HUB === '1';
const TELA = path.join(__dirname, 'bancada-eletropneumatica.html');
const ICONE = path.join(__dirname, 'icone.svg');

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"
if (!fs.existsSync(TELA)) { log('falta o arquivo bancada-eletropneumatica.html nesta pasta: baixe o pacote de novo'); process.exit(1); }

const srv = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/' || url === '/index.html' || url === '/bancada-eletropneumatica.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(TELA).pipe(res); }
  if (url === '/icone.svg') { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' }); return fs.createReadStream(ICONE).pipe(res); }
  res.writeHead(404); res.end('não encontrado');
});
srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Bancada de eletropneumática pronto: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciado pelo HUB)' : ''} | a simulação roda na página, sem rede industrial`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
function encerrar() { log('encerrando'); process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
