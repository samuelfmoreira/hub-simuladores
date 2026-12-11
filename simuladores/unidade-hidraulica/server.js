'use strict';
/**
 * Unidade hidráulica com painel de comando: servidor do simulador para o HUB de simuladores.
 *
 * A simulação (hidráulica, relés, 3D) roda dentro da página unidade-hidraulica.html. Este servidor:
 *   1. entrega a página, o ícone, o guia e os arquivos para o CLP;
 *   2. é o MESTRE (cliente) Modbus TCP: conecta no CLP do aluno, que é o servidor ("ModbusTCP Server Device"
 *      do CODESYS), escreve nas entradas dele (coils e holding registers) e lê as saídas (discrete inputs).
 *      A página troca a imagem de E/S com este servidor a cada 50 ms (POST /api/clp).
 * O mesmo .html abre com dois cliques, sem Node: nesse caso não há Modbus, só a mesa de teste da aba CLP.
 *
 * Contrato do HUB (modelo-simulador/CONTRATO.md):
 *   SIM_HTTP_PORT  porta da tela (sozinho: PORT ou 3430)
 *   HUB=1          iniciado pelo HUB (sozinho, OPEN_BROWSER=1 abre o navegador)
 * Como cliente, a unidade não ocupa IP nem porta de protocolo: o endereço do CLP é escolhido na aba CLP da tela
 * (padrão 192.168.100.10:502) e fica em data/config.json, que o "Restaurar original" do HUB apaga.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { ClienteModbus } = require('./src/modbus-cliente');
const { criarEnderecosOpcionais } = require('./src/modbus-opcional');
const { criarClpDemo } = require('./src/clp-demo');

const PORTA_WEB = Number(process.env.SIM_HTTP_PORT || process.env.PORT || 3430);
const NO_HUB = process.env.HUB === '1';
const TELA = path.join(__dirname, 'unidade-hidraulica.html');
const DIR_DADOS = path.join(__dirname, 'data'), ARQ_CONFIG = path.join(DIR_DADOS, 'config.json');
const TIPOS = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.st': 'text/plain; charset=utf-8' };
const N_ENT = 22, N_SAI = 16, N_REG = 8, BIT_SIM_ATIVO = 21, ALVO_PADRAO = { host: '192.168.100.10', port: 502, unitId: 1 };

function log(msg) { console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`); }   // aparece em "Mensagens do simulador"
if (!fs.existsSync(TELA)) { log('falta o arquivo unidade-hidraulica.html nesta pasta: baixe o pacote de novo'); process.exit(1); }

/* ---------- configuração guardada ---------- */
let cfg = { alvo: { ...ALVO_PADRAO }, ligado: false };
try { const j = JSON.parse(fs.readFileSync(ARQ_CONFIG, 'utf8')); if (j && j.alvo) cfg = { alvo: validarAlvo(j.alvo), ligado: !!j.ligado }; } catch (_) { /* primeira vez */ }
function salvar() { try { fs.mkdirSync(DIR_DADOS, { recursive: true }); fs.writeFileSync(ARQ_CONFIG, JSON.stringify(cfg, null, 2)); } catch (e) { log(`não consegui gravar a configuração: ${e.message}`); } }
function validarAlvo(a) {
  const host = String((a && a.host) || '').trim(), port = Number(a && a.port), unitId = Number(a && a.unitId);
  if (!/^[A-Za-z0-9.\-]{1,64}$/.test(host)) throw new Error('IP do CLP inválido (exemplo: 192.168.100.10)');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Porta inválida (o padrão do Modbus TCP é 502)');
  if (!Number.isInteger(unitId) || unitId < 0 || unitId > 255) throw new Error('Unit ID inválido (0 a 255; o padrão é 1)');
  return { host, port, unitId };
}

/* ---------- imagem de E/S e ponte com o CLP ---------- */
let entradas = 0, medidas = new Array(N_REG).fill(0), saidas = 0, modo = 0, ultimaTela = 0, telaViva = false;
let cli = null, alvo = { ...cfg.alvo }, desejado = false, conectando = false, erro = '', usandoDemo = false, total = 0, janela = [], avisos = [], proximaTentativa = 0, nCiclo = 0;
const opc = criarEnderecosOpcionais((m) => { const t = m.replace('[HUB] ', ''); avisos.push(t); if (avisos.length > 4) avisos.shift(); log(t); });
const demo = criarClpDemo(log);

async function conectar() {
  if (conectando || (cli && cli.conectado)) return;
  conectando = true; const a = { ...alvo };
  const c = new ClienteModbus({ host: a.host, port: a.port, unitId: a.unitId, aoFechar: () => { if (cli === c) { saidas = 0; log('conexão com o CLP encerrada: saídas em zero'); proximaTentativa = Date.now() + 2000; } } });
  try {
    await c.conectar();
    if (!desejado || a.host !== alvo.host || a.port !== alvo.port) { c.aoFechar = () => {}; c.fechar(); return; }
    cli = c; erro = ''; opc.zerar(); avisos = []; log(`conectado ao CLP em ${a.host}:${a.port} (Unit ID ${a.unitId})${usandoDemo ? ', CLP de demonstração' : ''}`);
  } catch (e) {
    const txt = e.code === 'ECONNREFUSED' ? `o CLP em ${a.host}:${a.port} recusou a conexão (o servidor Modbus está rodando?)` : e.code === 'EHOSTUNREACH' || e.code === 'ENETUNREACH' || e.code === 'EADDRNOTAVAIL' ? `não há caminho de rede até ${a.host}` : `sem resposta de ${a.host}:${a.port}`;
    if (txt !== erro) log(`CLP: ${txt}`);
    erro = txt; proximaTentativa = Date.now() + 2000;
  } finally { conectando = false; }
}
function desconectar() { desejado = false; erro = ''; saidas = 0; const c = cli; cli = null; if (c) { c.aoFechar = () => {}; c.fechar(); log('desconectado do CLP'); } if (usandoDemo) { usandoDemo = false; demo.parar(); } }

async function ciclo() {
  try {
    const agora = Date.now();
    const viva = agora - ultimaTela < 3000;
    if (viva !== telaViva) { telaViva = viva; log(viva ? 'tela do simulador aberta: E/S ativas' : 'tela do simulador fechada: entradas do CLP em zero'); }
    if (!viva) { entradas = 0; medidas.fill(0); }
    if (desejado && !(cli && cli.conectado) && !conectando && agora >= proximaTentativa) conectar();
    if (cli && cli.conectado) {
      try {
        const ent = []; for (let i = 0; i < N_ENT; i++) ent.push((entradas >>> i) & 1);
        await opc.executar(15, 0, N_ENT, (a, q) => cli.escreverCoils(a, ent.slice(a, a + q)));
        if (nCiclo++ % 4 === 0) await opc.executar(16, 0, N_REG, (a, q) => cli.escreverRegs(a, medidas.slice(a, a + q)));
        const s = await opc.executar(2, 0, N_SAI, (a, q) => cli.lerBits(2, a, q));
        let m = 0; for (let i = 0; i < N_SAI; i++) if (s[i]) m |= 1 << i;
        saidas = m; total += 2; janela.push(agora);
      } catch (e) {
        erro = e.timeout ? 'o CLP parou de responder' : e.message; log(`CLP: ${erro}`);
        saidas = 0; if (cli) cli.fechar();
      }
    }
  } catch (e) { log(`erro na troca com o CLP: ${e.message}`); }
  setTimeout(ciclo, 50);
}
function estado() {
  const agora = Date.now(); while (janela.length && agora - janela[0] > 1000) janela.shift();
  const on = !!(cli && cli.conectado);
  return { saidas: on ? saidas : 0, conectado: on, tentando: desejado && !on, alvo, padrao: cfg.alvo, erro: on ? '' : erro, demo: usandoDemo, porSegundo: janela.length, total, avisos };
}

/* ---------- tela ---------- */
function corpoJson(req, res, fn) {
  let corpo = '';
  req.on('data', (d) => { corpo += d; if (corpo.length > 4096) req.destroy(); });
  req.on('end', async () => {
    let j = {}; try { j = JSON.parse(corpo || '{}'); } catch (_) { /* vazio */ }
    try { const r = await fn(j); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(r || estado())); }
    catch (e) { res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ erro: e.message })); }
  });
}
const srv = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/api/clp' && req.method === 'POST') return corpoJson(req, res, (j) => {
    if (Number.isFinite(j.di)) entradas = ((j.di >>> 0) | (1 << BIT_SIM_ATIVO)) >>> 0;
    if (Array.isArray(j.ir)) for (let i = 0; i < N_REG; i++) medidas[i] = Math.max(0, Math.min(65535, Math.round(Number(j.ir[i]) || 0)));
    if (j.modo !== modo && [0, 1, 2].includes(j.modo)) { modo = j.modo; log(`seletora S7 em ${['PAINEL (o CLP só lê)', 'PARALELO (painel e CLP comandam)', 'CLP (o CLP comanda as saídas)'][modo]}`); }
    ultimaTela = Date.now();
  });
  if (url === '/api/clp/conectar' && req.method === 'POST') return corpoJson(req, res, (j) => {
    const a = validarAlvo(j); desconectar(); alvo = a; cfg = { alvo: a, ligado: true }; salvar(); desejado = true; proximaTentativa = 0;
  });
  if (url === '/api/clp/desconectar' && req.method === 'POST') return corpoJson(req, res, () => { desconectar(); alvo = { ...cfg.alvo }; cfg.ligado = false; salvar(); });
  if (url === '/api/clp/demo' && req.method === 'POST') return corpoJson(req, res, async () => {
    desconectar(); const a = await demo.iniciar(); usandoDemo = true; alvo = a; cfg.ligado = false; salvar(); desejado = true; proximaTentativa = 0;
  });
  if (url === '/api/clp') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(Object.assign(estado(), { entradas, medidas, modo, tela: telaViva, limites: opc.estado() }))); }
  if (url === '/' || url === '/index.html' || url === '/unidade-hidraulica.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(TELA).pipe(res); }
  if (url === '/favicon.ico') { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'max-age=86400' }); return fs.createReadStream(path.join(__dirname, 'icone.svg')).pipe(res); }
  // ícone, guia, imagens do guia e arquivos para o CLP (somente arquivos desta pasta)
  const m = /^\/(icone\.svg|GUIA\.md|guia\/[\w.-]+\.(?:jpg|png)|docs\/[\w.-]+\.st)$/.exec(url);
  if (m) {
    const arq = path.join(__dirname, m[1]);
    if (fs.existsSync(arq)) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); return fs.createReadStream(arq).pipe(res); }
  }
  res.writeHead(404); res.end('não encontrado');
});
srv.on('error', (e) => { log(e.code === 'EADDRINUSE' ? `a porta ${PORTA_WEB} da tela já está em uso` : `erro na tela: ${e.message}`); process.exit(1); });
srv.listen(PORTA_WEB, '0.0.0.0', () => {
  log(`Unidade hidráulica com painel de comando pronta: http://localhost:${PORTA_WEB}${NO_HUB ? ' (iniciada pelo HUB)' : ''} | cliente Modbus TCP: o CLP é o servidor (${cfg.alvo.host}:${cfg.alvo.port})`);
  if (cfg.ligado) { desejado = true; log('reconectando ao CLP usado da última vez'); }
  ciclo();
  if (!NO_HUB && process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORTA_WEB}`, { shell: 'cmd.exe' });   // só no Windows
});
function encerrar() { log('encerrando'); try { if (cli) cli.fechar(); demo.parar(); } catch (_) { /* */ } process.exit(0); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
