'use strict';
/**
 * Bancada CFW500: servidor do simulador (modelo do HUB de simuladores).
 *
 * Contrato do HUB:
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3053)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 *   SIM_VR_PORT    porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000, ou seja, 8053)
 *   SIM_SEM_VR=1   não abre a porta da realidade virtual
 *   SIM_SEM_GRAVAR=1  não grava o certificado em data/ (testes)
 * Este simulador não fala com CLP: é uma bancada de ligação. Toda a simulação (circuito, inversor, motor) roda no
 * navegador, em public/core/, e o que o aluno monta fica guardado no próprio navegador (localStorage).
 * Por isso este servidor só entrega os arquivos da tela e não guarda estado: cada aluno que abre a página (cada aba, cada PC
 * da rede) tem a sua SESSÃO INDEPENDENTE, e não há limite de alunos ao mesmo tempo. Sem dependências.
 *
 * Realidade virtual (desde a 1.12.0): o celular no óculos entra por uma segunda porta, HTTPS (o giroscópio só funciona em
 * página segura), com certificado próprio guardado em data/. Como a simulação é de cada navegador, a tela do PC publica a
 * montagem e o servidor a repassa ao celular; os comandos (botão, chave, tecla da HMI) vão de um lado para o outro pelo
 * mesmo caminho (src/vr-par.js). O servidor só repassa: continua sem guardar bancada nenhuma em disco.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3053);
const NO_HUB = process.env.HUB === '1';
function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"

const { criarVR } = require('./src/vr-servidor');
const { criarPar } = require('./src/vr-par');
const PUB = path.join(__dirname, 'public'), PASTA_DADOS = path.join(__dirname, 'data');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8' };

function atender(req, res) {                                // o mesmo tratador serve às duas portas: a da tela (HTTP) e a da realidade virtual (HTTPS)
  let url; try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (_) { res.writeHead(400); return res.end('endereço inválido'); }
  if (fluxoVR.tratar(req, res, url)) return;      // núcleo da realidade virtual do HUB: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (par.tratar(req, res, url) || vr.tratar(req, res, url)) return;      // /api/vr/par/... (pareamento PC + óculos) e /api/vr, /api/vr/pose
  const arq = path.resolve(PUB, '.' + (url === '/' ? '/index.html' : url));          // só dentro de public/
  if (!arq.startsWith(PUB) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}
const srv = http.createServer(atender);
const vr = criarVR({ atender, portaTela: PORTA_WEB, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP || '0.0.0.0', nome: 'Bancada didática WEG CFW500 (HUB de Simuladores)',
  porta: Number(process.env.SIM_VR_PORT) || undefined, semGravar: process.env.SIM_SEM_GRAVAR === '1', desligada: process.env.SIM_SEM_VR === '1' });
const par = criarPar({ vr, log });
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // pasta vr-nucleo/ (igual em todos os simuladores do HUB)
srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Bancada CFW500 pronta: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciada pelo HUB)' : ''}`);
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
function encerrar() { log('encerrando'); fluxoVR.fechar(); par.fechar(); vr.fechar(); srv.close(); setTimeout(() => process.exit(0), 200); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
