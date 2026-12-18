/**
 * =====================================================================
 *  HUB DE SIMULADORES INDUSTRIAIS
 * =====================================================================
 *  node hub/server.js [--porta 4000] [--sem-navegador]
 *
 *  - Catálogo dos simuladores em simuladores/ (cada um com sua ficha simulador.json)
 *  - Inicia / para cada simulador, com IP e porta web definidos pelo HUB
 *  - Rede virtual (placa SIM-HUB) para o CLP / CODESYS e os simuladores no mesmo PC
 *  - Trilha "Aprender" com as aulas de protocolo (hub/aprender/*.md)
 *  - Importação e atualização de simuladores por .zip, com backup
 *
 *  Sem dependências obrigatórias: só a importação de .zip usa o pacote adm-zip.
 * =====================================================================
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const config = require('./lib/config');
const catalogo = require('./lib/catalogo');
const rede = require('./lib/rede');
const importar = require('./lib/importar');
const atualizador = require('./lib/atualizador');
const dev = require('./lib/dev');
const MODO = dev.ATIVO ? 'desenvolvedor' : 'usuario';   // pasta do projeto = desenvolvedor; instalado pelo .exe = usuário
const runtime = require('./lib/runtime');
const { spawn } = require('child_process');
const { Gerenciador } = require('./lib/processos');
const conhecimento = require('./lib/conhecimento');
const assistenteIA = require('./lib/assistente');
const ollama = require('./lib/ollama');

const VERSAO = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version;
const PUBLICO = path.join(__dirname, 'public');
const AULAS = path.join(__dirname, 'aprender');
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };

const cfg = config.ler();
// motor escondido (versão do usuário no Windows): as mensagens vão para hub.log, na pasta do HUB
const OCULTO = process.argv.includes('--oculto');
// versão do usuário no Windows aberta com a janela preta (atalho ou .exe antigo): reabre escondido e fecha esta.
// As atualizações não trocam o .exe, então quem só atualizou também passa a abrir sem a janela.
if (!OCULTO && process.platform === 'win32' && MODO === 'usuario' && runtime.sea && !process.argv.includes('--com-janela')) {
  spawn(process.execPath, [...process.argv.slice(2), '--oculto'], { cwd: config.RAIZ, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  process.exit(0);
}
if (OCULTO) {
  const arqLog = path.join(config.RAIZ, 'hub.log');
  try { if (fs.statSync(arqLog).size > 2 * 1024 * 1024) fs.renameSync(arqLog, `${arqLog}.1`); } catch (_) { /* ainda não existe */ }
  const fluxo = fs.createWriteStream(arqLog, { flags: 'a' });
  const escrever = (...x) => fluxo.write(`[${new Date().toLocaleString('pt-BR')}] ${x.map((v) => (typeof v === 'string' ? v : String(v))).join(' ')}\n`);
  console.log = escrever; console.error = escrever; console.warn = escrever;
}
if (arg('porta')) cfg.hubPorta = Number(arg('porta'));
// o HUB do desenvolvedor usa outra porta, para poder ficar aberto junto com o HUB instalado pelo .exe
else if (MODO === 'desenvolvedor' && cfg.hubPorta === 4000) cfg.hubPorta = 4010;
// acabou de ser instalado pelo HUB-Simuladores.exe: nada de assistente, a rede é preparada sozinha
const PRIMEIRA_INSTALACAO = process.argv.includes('--primeira-instalacao');
if (PRIMEIRA_INSTALACAO) config.alterar((c) => { c.primeiraConfigFeita = true; });
const ger = new Gerenciador();
// assistente do HUB: responde pela base de conhecimento e mexe nos simuladores
const assistente = assistenteIA.criar({
  catalogo, ger,
  estadoSimuladores: () => estadoSimuladores(),
  iniciar: async (f) => { const r = await ger.iniciar(f, cfg, cfg.modos[f.id]); if (r.estado === 'rodando' && cfg.abrirTelaAoIniciar) abrirTelaSimulador(f); return r; },
  abrirTela: (f) => abrirTelaSimulador(f),
  abreAoIniciar: () => cfg.abrirTelaAoIniciar !== false,
  instalar: (f) => { ger.instalar(f).catch(() => { /* resultado vai pelo log */ }); },
});

// ------------------------------------------------------------------ eventos ao vivo (SSE)
const clientes = new Set();
function enviar(evento, dados) {
  const msg = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
  for (const c of clientes) c.write(msg);
}
ger.on('estado', (id, resumo) => enviar('estado', { id, ...resumo }));
ger.on('log', (id, item) => enviar('log', { id, ...item }));
ollama.ev.on('progresso', (t) => enviar('ia-local', t));
setInterval(() => { for (const c of clientes) c.write(': ping\n\n'); }, 20000);

// ------------------------------------------------------------------ montagem do estado
function estadoSimuladores() {
  return catalogo.listar().map((f) => ({
    ...catalogo.publico(f),
    ipAtribuido: f.rede.precisaIp ? (cfg.ips[f.id] || f.rede.ipSugerido || null) : null,
    modoEscolhido: f.modos ? (cfg.modos[f.id] || f.modos[0].id) : null,
    urlRemota: f.remoto ? (cfg.urlsRemotas[f.id] || f.remoto.urlPadrao || '') : null,
    portaWebPreferida: Number(cfg.portasWeb[f.id]) || f.web.porta,
    backups: importar.listarBackups(f.id),
    execucao: ger.resumo(f.id),
  }));
}

function listarAulas() {
  if (!fs.existsSync(AULAS)) return [];
  return fs.readdirSync(AULAS).filter((n) => n.endsWith('.md')).sort().map((n) => {
    const texto = fs.readFileSync(path.join(AULAS, n), 'utf8');
    const titulo = (texto.match(/^#\s+(.+)$/m) || [])[1] || n;
    const resumo = (texto.match(/^>\s+(.+)$/m) || [])[1] || '';
    return { id: n.replace(/^\d+-/, '').replace(/\.md$/, ''), arquivo: n, titulo, resumo };
  });
}

// ------------------------------------------------------------------ utilidades HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8', '.eds': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

function json(res, codigo, dados) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

function corpo(req, limite = 200 * 1024 * 1024) {
  return new Promise((ok, falha) => {
    const partes = []; let total = 0;
    req.on('data', (d) => { total += d.length; if (total > limite) { falha(new Error('Arquivo grande demais')); req.destroy(); } else partes.push(d); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });
}
const corpoJson = async (req) => { const b = await corpo(req, 2 * 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {}; };

function servirArquivo(res, arquivo, extra = {}) {
  fs.readFile(arquivo, (e, dados) => {
    if (e) { res.writeHead(404); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo).toLowerCase()] || 'application/octet-stream', ...extra });
    res.end(dados);
  });
}

/** Junta caminhos sem deixar sair da pasta base. */
function dentro(base, rel) {
  const alvo = path.resolve(base, rel);
  return alvo === base || alvo.startsWith(base + path.sep) ? alvo : null;
}

// ------------------------------------------------------------------ rotas
async function rotear(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  const m = req.method;
  let r;

  if (p === '/api/eventos') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    clientes.add(res); avaliarSaida();
    req.on('close', () => { clientes.delete(res); avaliarSaida(); });
    return;
  }

  if (p === '/api/estado' && m === 'GET') {
    return json(res, 200, { hub: { versao: VERSAO, plataforma: process.platform, porta: cfg.hubPorta, node: process.version, modo: MODO }, config: { rede: cfg.rede, primeiraConfigFeita: cfg.primeiraConfigFeita, abrirComo: cfg.abrirComo, abrirTelaAoIniciar: cfg.abrirTelaAoIniciar, pararAoFecharTela: cfg.pararAoFecharTela !== false, atualizacaoAutomatica: cfg.atualizacaoAutomatica }, atualizacao: resumoAtualizacao(), categorias: catalogo.CATEGORIAS, simuladores: estadoSimuladores() });
  }

  // ---------- funções só do desenvolvedor ----------
  const soDev = (p === '/api/importar') || /^\/api\/sim\/[\w.-]+\/(ficha|restaurar)$/.test(p) || p.startsWith('/api/dev/');
  if (soDev && MODO !== 'desenvolvedor' && m !== 'GET') return json(res, 403, { erro: 'Função disponível só na versão do desenvolvedor.' });
  if (p === '/api/dev/situacao' && m === 'GET') {
    if (MODO !== 'desenvolvedor') return json(res, 403, { erro: 'Função disponível só na versão do desenvolvedor.' });
    return json(res, 200, await dev.situacao());
  }
  if (p === '/api/dev/versao' && m === 'PUT') {
    try { const b = await corpoJson(req); return json(res, 200, dev.salvarVersao(b.versao, b.notas)); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (p === '/api/dev/aplicar-zip' && m === 'POST') {
    try { const r = dev.aplicarZip(await corpo(req)); enviar('catalogo', {}); return json(res, 200, r); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (p === '/api/dev/publicar' && m === 'POST') {
    const b = await corpoJson(req);
    const log = (t) => enviar('dev', { texto: t });
    dev.publicar(b.mensagem, log).then((r) => enviar('dev', { fim: true, ok: true, ...r })).catch((e) => { log(`[ERRO] ${e.message}`); enviar('dev', { fim: true, ok: false }); });
    return json(res, 202, { ok: true });
  }
  if (p === '/api/dev/reiniciar' && m === 'POST') { json(res, 200, { ok: true }); setTimeout(reiniciar, 300); return; }

  // ---------- moldura da tela do simulador: a janela avisa o HUB quando é fechada ----------
  if ((r = p.match(/^\/janela\/([\w.-]+)$/)) && m === 'GET') {
    const f = catalogo.obter(r[1]); if (!f) return json(res, 404, { erro: 'Simulador não encontrado.' });
    return molduraSimulador(res, f);
  }
  if ((r = p.match(/^\/api\/janela\/([\w.-]+)\/presenca$/)) && m === 'GET') return presencaTela(req, res, r[1]);

  // ---------- simuladores ----------
  if ((r = p.match(/^\/api\/sim\/([\w.-]+)\/(\w+)(?:\/(.+))?$/))) {
    const [, id, acao, resto] = r;
    const ficha = catalogo.obter(id);
    if (!ficha) return json(res, 404, { erro: `Simulador "${id}" não encontrado.` });

    if (acao === 'iniciar' && m === 'POST') {
      try {
        const b = await corpoJson(req).catch(() => ({}));
        if (b.modo && ficha.modos) config.alterar((c) => { c.modos[id] = b.modo; });
        const r = await ger.iniciar(ficha, cfg, b.modo);
        if (r.estado === 'rodando' && cfg.abrirTelaAoIniciar) abrirTelaSimulador(ficha);
        return json(res, 200, r);
      } catch (e) { return json(res, e.bloqueio ? 409 : 400, { erro: e.message }); }
    }
    if (acao === 'parar' && m === 'POST') return json(res, 200, await ger.parar(id));
    // Restaurar original: volta o simulador ao estado de quando foi instalado (a versão não muda)
    if (acao === 'original' && m === 'POST') {
      const antes = ger.resumo(id) || {};
      const estavaRodando = ['rodando', 'iniciando'].includes(antes.estado);
      if (estavaRodando) await ger.parar(id);
      const base = path.resolve(ficha.pasta), apagados = [];
      for (const item of ficha.preservarAoAtualizar || []) {          // dados do usuário: ficam fora do pacote do simulador
        const rel = String(item).replace(/[\\/]+$/, '');
        const alvo = rel && !/node_modules/i.test(rel) ? dentro(base, rel) : null;
        if (!alvo || alvo === base) continue;                           // nunca a pasta inteira nem algo fora dela
        if (fs.existsSync(alvo)) { fs.rmSync(alvo, { recursive: true, force: true }); apagados.push(item); }
      }
      config.alterar((c) => {
        for (const k of ['ips', 'portasWeb', 'modos', 'urlsRemotas']) if (c[k]) delete c[k][id];
        c.limparNavegador = c.limparNavegador || {}; c.limparNavegador[id] = true;
      });
      let reiniciou = false;
      if (estavaRodando) { try { await ger.iniciar(catalogo.obter(id), cfg, null); reiniciou = true; } catch (_) { /* fica parado */ } }
      console.log(`  Restaurar original: ${ficha.nome}${apagados.length ? ` (apagado: ${apagados.join(', ')})` : ' (não havia dados do usuário)'}`);
      return json(res, 200, { ok: true, apagados, reiniciou });
    }
    if (acao === 'abrir' && m === 'POST') {
      if (!['rodando', 'iniciando'].includes((ger.resumo(id) || {}).estado)) return json(res, 409, { erro: 'O simulador não está em execução.' });
      abrirTelaSimulador(ficha); return json(res, 200, { ok: true });
    }
    if (acao === 'reiniciar' && m === 'POST') {
      const modoAtual = ger.resumo(id).modo;
      await ger.parar(id);
      try { return json(res, 200, await ger.iniciar(catalogo.obter(id), cfg, modoAtual)); } catch (e) { return json(res, 400, { erro: e.message }); }
    }
    if (acao === 'instalar' && m === 'POST') {
      ger.instalar(ficha).catch(() => { /* resultado vai pelo log */ });
      return json(res, 202, { ok: true });
    }
    if (acao === 'log' && m === 'GET') return json(res, 200, ger._inst(id).linhas);
    if (acao === 'planejar' && m === 'GET') return json(res, 200, await ger.planejar(ficha, cfg));
    if (acao === 'guia' && m === 'GET') {
      const arq = ficha.arquivos.guia && dentro(ficha.pasta, ficha.arquivos.guia);
      if (!arq || !fs.existsSync(arq)) return json(res, 404, { erro: 'Este simulador não tem guia.' });
      // imagens do guia com endereço relativo (ex.: guia/print.webp) passam pela rota de imagens do simulador
      const texto = fs.readFileSync(arq, 'utf8').replace(/!\[([^\]]*)\]\((?!https?:|\/)([^)\s]+)\)/g,
        (_, alt, rel) => `![${alt}](/api/sim/${encodeURIComponent(id)}/imagem/${rel.split('/').map(encodeURIComponent).join('/')})`);
      return json(res, 200, { texto });
    }
    if (acao === 'imagem' && m === 'GET' && resto) {
      // só imagens de dentro da pasta do simulador (usadas pelos guias)
      if (!/\.(png|jpe?g|webp|gif|svg)$/i.test(resto)) return json(res, 403, { erro: 'Só imagens.' });
      const arq = dentro(ficha.pasta, decodeURIComponent(resto));
      if (!arq || !fs.existsSync(arq)) return json(res, 404, { erro: 'Imagem não encontrada.' });
      return servirArquivo(res, arq, { 'Cache-Control': 'max-age=3600' });
    }
    if (acao === 'icone' && m === 'GET') {
      // desenho próprio do simulador (ficha "icone": "arquivo.svg")
      const arq = /\.(svg|png)$/i.test(ficha.icone || '') && dentro(ficha.pasta, ficha.icone);
      if (!arq || !fs.existsSync(arq)) return json(res, 404, { erro: 'Ícone não encontrado.' });
      return servirArquivo(res, arq, { 'Cache-Control': 'no-cache' });
    }
    if (acao === 'arquivo' && m === 'GET' && resto) {
      const permitidos = [...(ficha.arquivos.eds || []), ...(ficha.arquivos.downloads || [])].map((a) => a.replace(/\\/g, '/'));
      if (!permitidos.includes(resto)) return json(res, 403, { erro: 'Arquivo não listado na ficha.' });
      const arq = dentro(ficha.pasta, resto);
      return servirArquivo(res, arq, { 'Content-Disposition': `attachment; filename="${path.basename(arq)}"` });
    }
    if (acao === 'ficha' && m === 'PUT') {
      try { return json(res, 200, catalogo.publico(catalogo.salvarFicha(id, await corpoJson(req)))); } catch (e) { return json(res, 400, { erro: e.message }); }
    }
    if (acao === 'atribuicao' && m === 'PUT') {
      const b = await corpoJson(req);
      if (b.ip !== undefined && b.ip !== '' && !rede.ehIp(b.ip)) return json(res, 400, { erro: `IP inválido: ${b.ip}` });
      if (b.portaWeb !== undefined && b.portaWeb !== '' && !(Number(b.portaWeb) >= 1024 && Number(b.portaWeb) <= 65535)) return json(res, 400, { erro: 'Porta web deve ficar entre 1024 e 65535.' });
      if (b.urlRemota && !/^https?:\/\/[^\s]+$/i.test(b.urlRemota)) return json(res, 400, { erro: 'Endereço inválido. Use http://IP:porta' });
      config.alterar((c) => {
        if (b.urlRemota !== undefined) { if (b.urlRemota) c.urlsRemotas[id] = b.urlRemota; else delete c.urlsRemotas[id]; }
        if (b.ip !== undefined) { if (b.ip) c.ips[id] = b.ip; else delete c.ips[id]; }
        if (b.portaWeb !== undefined) { if (b.portaWeb) c.portasWeb[id] = Number(b.portaWeb); else delete c.portasWeb[id]; }
      });
      return json(res, 200, { ok: true });
    }
    if (acao === 'remoto' && m === 'GET') {
      // a instância remota (ex.: VM Linux) está no ar?
      const alvo = cfg.urlsRemotas[id] || ficha.remoto?.urlPadrao;
      if (!alvo) return json(res, 404, { erro: 'Sem endereço remoto.' });
      return json(res, 200, { url: alvo, ...(await verificarUrl(alvo)) });
    }
    if (acao === 'restaurar' && m === 'POST') {
      try { const b = await corpoJson(req); await importar.restaurar(id, b.backup, ger); return json(res, 200, { ok: true }); } catch (e) { return json(res, 400, { erro: e.message }); }
    }
    return json(res, 404, { erro: 'Ação desconhecida.' });
  }

  if (p === '/api/parar-todos' && m === 'POST') { await ger.pararTodos(); return json(res, 200, { ok: true }); }
  if (p === '/api/sair' && m === 'POST') { json(res, 200, { ok: true }); console.log('Sair do HUB pedido na tela.'); setTimeout(encerrar, 600); return; }

  // ---------- atualização do HUB ----------
  if (p === '/api/atualizacao' && m === 'GET') return json(res, 200, resumoAtualizacao());
  if (p === '/api/atualizacao/verificar' && m === 'POST') {
    // ?seAntiga=1: só consulta se a última busca tiver mais de 5 minutos (usado quando o usuário volta para a janela)
    const seAntiga = new URL(req.url, 'http://x').searchParams.get('seAntiga');
    if (!seAntiga || !ATU.ultima || Date.now() - ATU.ultima > 5 * 60 * 1000) await verificarAtualizacao();
    return json(res, 200, resumoAtualizacao());
  }
  if (p === '/api/atualizacao/aplicar' && m === 'POST') {
    if (!ATU.info?.disponivel) return json(res, 409, { erro: 'Não há versão nova para instalar.' });
    aplicarAtualizacao('pedido na tela');
    return json(res, 202, resumoAtualizacao());
  }

  // ---------- importação ----------
  if (p === '/api/importar' && m === 'POST') {
    try {
      const buf = await corpo(req);
      const resultado = await importar.importar(buf, ger);
      if (resultado.precisaInstalar) {
        const f = catalogo.obter(resultado.id);
        if (f) ger.instalar(f).catch(() => { /* vai pelo log */ });
      }
      enviar('catalogo', {});
      return json(res, 200, resultado);
    } catch (e) { return json(res, 400, { erro: e.message }); }
  }

  // ---------- rede ----------
  if (p === '/api/rede' && m === 'GET') return json(res, 200, await rede.status(cfg, catalogo.listar()));
  if (p === '/api/rede/aplicar' && m === 'POST') {
    const b = await corpoJson(req);
    try { const resultado = await rede.aplicar(b.acao, cfg, catalogo.listar(), b); return json(res, 200, resultado); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (p === '/api/rede/config' && m === 'PUT') {
    const b = await corpoJson(req);
    if (b.ipClp !== undefined && !rede.ehIp(b.ipClp)) return json(res, 400, { erro: `IP do CLP inválido: ${b.ipClp}` });
    if (b.ipsExtras && b.ipsExtras.some((ip) => !rede.ehIp(ip))) return json(res, 400, { erro: 'Há um IP extra inválido.' });
    config.alterar((c) => {
      if (b.ipClp) c.rede.ipClp = b.ipClp;
      if (b.prefixo) c.rede.prefixo = Math.min(30, Math.max(8, Number(b.prefixo)));
      if (b.ipsExtras) c.rede.ipsExtras = [...new Set(b.ipsExtras)];
    });
    return json(res, 200, { ok: true });
  }

  // ---------- configuração geral ----------
  if (p === '/api/config' && m === 'PUT') {
    const b = await corpoJson(req);
    config.alterar((c) => {
      if (typeof b.primeiraConfigFeita === 'boolean') c.primeiraConfigFeita = b.primeiraConfigFeita;
      if (typeof b.abrirTelaAoIniciar === 'boolean') c.abrirTelaAoIniciar = b.abrirTelaAoIniciar;
      if (typeof b.pararAoFecharTela === 'boolean') c.pararAoFecharTela = b.pararAoFecharTela;
      if (typeof b.atualizacaoAutomatica === 'boolean') c.atualizacaoAutomatica = b.atualizacaoAutomatica;
      if (['janela', 'navegador'].includes(b.abrirComo)) c.abrirComo = b.abrirComo;
    });
    return json(res, 200, { ok: true });
  }
  if (p === '/api/contrato' && m === 'GET') {
    const arq = path.join(config.RAIZ, 'modelo-simulador', 'CONTRATO.md');
    if (!fs.existsSync(arq)) return json(res, 404, { erro: 'CONTRATO.md não encontrado na pasta modelo-simulador.' });
    return json(res, 200, { texto: fs.readFileSync(arq, 'utf8') });
  }

  // ---------- assistente ----------
  if (p === '/api/assistente/perguntar' && m === 'POST') {
    // com "Accept: application/x-ndjson" a resposta vem aos pedaços (a IA local escreve devagar no processador)
    if (/ndjson/.test(req.headers.accept || '')) {
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
      const linha = (o) => { try { res.write(`${JSON.stringify(o)}\n`); } catch (_) { /* a tela fechou */ } };
      try { const r = await assistente.perguntar(await corpoJson(req), linha); linha({ tipo: 'fim', ...r }); } catch (e) { linha({ tipo: 'erro', erro: e.message }); }
      return res.end();
    }
    try { return json(res, 200, await assistente.perguntar(await corpoJson(req))); } catch (e) { return json(res, 500, { erro: e.message }); }
  }
  if (p === '/api/assistente/local' && m === 'GET') {
    const c = assistenteIA.lerCfg();
    return json(res, 200, await ollama.status(c.modelo || ollama.MODELO_PADRAO));
  }
  if (p === '/api/assistente/local/preparar' && m === 'POST') {
    const b = await corpoJson(req).catch(() => ({}));
    const c = assistenteIA.lerCfg();
    // auto = o painel do assistente foi aberto e a IA local não está pronta: só instala se o usuário não desligou isso
    const pode = b.auto ? c.instalarIaLocal !== false : true;
    ollama.preparar(b.modelo || c.modelo || ollama.MODELO_PADRAO, { podeInstalar: pode, podeBaixar: pode });
    return json(res, 202, { ok: true, tarefa: ollama.tarefa });
  }
  if (p === '/api/assistente/local/pacote' && m === 'POST') {
    try { const c = assistenteIA.lerCfg(); return json(res, 200, ollama.gerarPacote(c.modelo || ollama.MODELO_PADRAO)); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (p === '/api/assistente/local/cancelar' && m === 'POST') { ollama.cancelar(); return json(res, 200, { ok: true }); }
  if ((r = p.match(/^\/api\/assistente\/trecho\/(\d+)$/)) && m === 'GET') {
    const t = conhecimento.trecho(r[1]);
    return t ? json(res, 200, t) : json(res, 404, { erro: 'Trecho não encontrado.' });
  }
  if (p === '/api/assistente/base' && m === 'GET') return json(res, 200, conhecimento.resumo());
  if (p === '/api/assistente/acao' && m === 'POST') {
    const b = await corpoJson(req).catch(() => ({}));
    if (!['iniciar', 'parar', 'abrir_tela', 'reiniciar', 'parar_todos', 'instalar'].includes(b.tipo)) return json(res, 400, { erro: 'Ação não permitida.' });
    return json(res, 200, await assistente.executar(b.tipo, b.sim));
  }
  if (p === '/api/assistente/config' && m === 'GET') return json(res, 200, assistenteIA.cfgPublica());
  if (p === '/api/assistente/config' && m === 'PUT') {
    try { return json(res, 200, assistenteIA.salvarCfg(await corpoJson(req))); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (p === '/api/assistente/testar' && m === 'POST') return json(res, 200, await assistente.testar());

  // ---------- aulas ----------
  if (p === '/api/aprender' && m === 'GET') return json(res, 200, listarAulas());
  if ((r = p.match(/^\/api\/aprender\/([\w-]+)$/)) && m === 'GET') {
    const aula = listarAulas().find((a) => a.id === r[1]);
    if (!aula) return json(res, 404, { erro: 'Aula não encontrada.' });
    return json(res, 200, { ...aula, texto: fs.readFileSync(path.join(AULAS, aula.arquivo), 'utf8') });
  }

  // ---------- arquivos estáticos ----------
  if (m === 'GET') {
    const arq = dentro(PUBLICO, p === '/' ? 'index.html' : p.slice(1));
    if (arq && fs.existsSync(arq) && fs.statSync(arq).isFile()) return servirArquivo(res, arq);
    // rotas da interface (#/...) caem no index
    return servirArquivo(res, path.join(PUBLICO, 'index.html'));
  }
  json(res, 404, { erro: 'Não encontrado.' });
}

const servidor = http.createServer((req, res) => {
  rotear(req, res).catch((e) => { console.error(e); if (!res.headersSent) json(res, 500, { erro: e.message }); });
});

let tentativasPorta = 0;
servidor.on('error', (e) => {
  // reinício depois de atualizar: espera a instância anterior liberar a porta
  if (e.code === 'EADDRINUSE' && process.argv.includes('--reiniciando') && tentativasPorta++ < 40) {
    setTimeout(() => servidor.listen(cfg.hubPorta), 500);
    return;
  }
  if (e.code === 'EADDRINUSE') {
    // o HUB já está aberto (ex.: clique de novo no atalho): só mostra a tela dele
    http.get({ host: '127.0.0.1', port: cfg.hubPorta, path: '/api/estado', timeout: 2000 }, (r) => {
      let corpoResp = ''; r.on('data', (d) => { corpoResp += d; });
      r.on('end', () => {
        let outro = null;
        try { outro = JSON.parse(corpoResp).hub; } catch (_) { /* não é o HUB */ }
        if (outro && (outro.modo || 'usuario') === MODO) { console.log('O HUB já está aberto. Mostrando a tela dele.'); abrirTela(`http://localhost:${cfg.hubPorta}`); setTimeout(() => process.exit(0), 1500); return; }
        if (outro) {
          console.error(`\n[ERRO] A porta ${cfg.hubPorta} está com o HUB ${outro.modo === 'desenvolvedor' ? 'do desenvolvedor' : 'do usuário'} ${outro.versao} aberto.`);
          console.error('       Feche aquele HUB e abra este de novo, ou mude "hubPorta" no hub-config.json.\n');
          setTimeout(() => process.exit(1), 15000); return;
        }
        try { throw new Error(); }
        catch (_) { console.error(`\n[ERRO] A porta ${cfg.hubPorta} está ocupada por outro programa. Mude "hubPorta" no hub-config.json.`); setTimeout(() => process.exit(1), 10000); }
      });
    }).on('error', () => process.exit(1));
    return;
  }
  if (e.code === 'EADDRINUSE') {
    console.error(`\n[ERRO] A porta ${cfg.hubPorta} já está em uso. O HUB já está aberto? Acesse http://localhost:${cfg.hubPorta}`);
    console.error('       Ou mude "hubPorta" no hub-config.json.\n');
  } else console.error(e);
  process.exit(1);
});

servidor.listen(cfg.hubPorta, () => {
  // a base do assistente é montada logo depois de abrir, para a primeira pergunta já sair rápida
  setTimeout(() => { try { conhecimento.montar(); } catch (e) { console.error(`  [!] Base do assistente: ${e.message}`); } }, 1500);
  // IA local do assistente: liga o Ollama e deixa o modelo carregado (no Windows, instala na primeira vez)
  setTimeout(() => { try { assistenteIA.aoAbrirHub(); } catch (e) { console.error(`  [!] IA local: ${e.message}`); } }, 4000);
  ollama.ev.on('progresso', (t) => { if (['pronto', 'erro'].includes(t.etapa) || (t.etapa !== 'parado' && !t.pct)) console.log(`  ${t.msg}`); });
  const url = `http://localhost:${cfg.hubPorta}`;
  const sims = catalogo.listar();
  console.log('');
  console.log('  ============================================================');
  console.log(`    HUB de Simuladores Industriais  v${VERSAO}`);
  console.log('  ============================================================');
  console.log(`    Tela do HUB: ${url}`);
  console.log(`    Simuladores encontrados: ${sims.length} (${sims.map((s) => s.id).join(', ')})`);
  console.log('    Para encerrar: feche esta janela ou tecle Ctrl+C.');
  console.log('    (os simuladores abertos pelo HUB também são encerrados)');
  console.log('  ============================================================\n');
  if (cfg.abrirNavegador && !process.argv.includes('--sem-navegador')) abrirTela(url);
  try { atualizador.limparSobras(); } catch (_) { /* sem permissão: tudo bem */ }
  if (PRIMEIRA_INSTALACAO && process.platform === 'win32') {
    setTimeout(async () => {
      console.log('  Preparando a rede virtual dos simuladores (o Windows vai pedir permissão uma vez)...');
      try {
        const r = await rede.aplicar('criar', cfg, catalogo.listar());
        console.log(r.ok ? '  [OK] Rede virtual pronta.' : '  A rede virtual não foi criada agora. Dá para criar depois, na aba Rede virtual.');
      } catch (e) { console.log(`  A rede virtual não foi criada: ${e.message}`); }
      enviar('catalogo', {});
    }, 1500);
  }
  // procura versão nova logo depois de abrir, de novo 3 minutos depois (cobre uma versão que acabou de ser publicada)
  // e a cada 30 minutos
  setTimeout(() => verificarAtualizacao({ automatica: true }), 4000);
  setTimeout(() => verificarAtualizacao({ automatica: true }), 3 * 60 * 1000);
  setInterval(() => verificarAtualizacao(), 30 * 60 * 1000);
});

/** Abre uma tela (do HUB ou de um simulador). No Windows, em modo "janela": Edge sem barra de endereço, com cara de programa. */
// Perfil próprio do Edge para as janelas do HUB (fora da pasta do projeto, um por modo): assim o HUB sabe quais
// janelas são dele e consegue fechá-las ao encerrar, sem depender de o Edge aceitar o window.close() da página.
const PERFIL_JANELA = path.join(process.env.LOCALAPPDATA || require('os').tmpdir(), 'HUB-Simuladores-janela', MODO);
/**
 * Navegador das janelas do HUB: o Chrome, se estiver instalado; senão o Edge (que vem em todo Windows).
 * "navegador" no hub-config.json força a escolha: "auto" (padrão), "chrome" ou "edge".
 */
function acharNavegador() {
  if (process.platform !== 'win32') return null;
  const pf = process.env.ProgramFiles || 'C:\\Program Files', pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', la = process.env.LOCALAPPDATA || '';
  const chrome = [path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    la && path.join(la, 'Google', 'Chrome', 'Application', 'chrome.exe')].filter(Boolean);
  const edge = [path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe')];
  const ordem = String(cfg.navegador || 'auto').toLowerCase() === 'edge' ? [['edge', edge], ['chrome', chrome]] : [['chrome', chrome], ['edge', edge]];
  for (const [nome, lista] of ordem) {
    const exe = lista.find((p) => { try { return fs.existsSync(p); } catch (_) { return false; } });
    if (exe) return { nome, exe };
  }
  return null;
}
function abrirTela(url) {
  const comum = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  if (process.platform === 'win32' && cfg.abrirComo === 'janela') {
    const nav = acharNavegador();
    // Abre pelo "start" do Windows (/max = maximizada): assim a janela vem para a frente e no tamanho certo.
    // Chamar o navegador direto, a partir do motor que roda escondido, fazia a janela abrir minimizada.
    const exe = nav ? `"${nav.exe}"` : 'msedge';
    const perfil = path.join(PERFIL_JANELA, nav ? nav.nome : 'edge');
    exec(`start "" /max ${exe} --app="${url}" --start-maximized --user-data-dir="${perfil}" --no-first-run --no-default-browser-check`,
      (erro) => { if (erro) exec(comum, () => { /* sem navegador */ }); });
    console.log(`Tela aberta no ${nav && nav.nome === 'chrome' ? 'Chrome' : 'Edge'}: ${url}`);
  } else exec(comum, () => { /* sem navegador disponível: tudo bem */ });
}
// ------------------------------------------------------------------ tela do simulador numa "moldura" do HUB
// A tela do simulador é servida pelo próprio simulador; o HUB a mostra dentro de uma página dele que ocupa a janela
// inteira e mantém uma ligação aberta com o HUB. Quando a janela fecha, a ligação cai e o HUB pode parar o simulador.
const PRESENCA = new Map();   // id -> { n: janelas abertas, timer }
// Sempre o simulador que roda neste PC. O endereço da instância remota (ex.: VM Linux do TBEN-L)
// tem o próprio botão "Abrir", na seção "Instância remota" do cartão.
function urlDoSimulador(f) {
  const ex = ger.resumo(f.id) || {};
  return `http://localhost:${ex.httpPort || Number(cfg.portasWeb[f.id]) || f.web.porta}${f.web.caminho || '/'}`;
}
function abrirTelaSimulador(f) {
  const url = `http://localhost:${cfg.hubPorta}/janela/${encodeURIComponent(f.id)}`;
  ger.log(f.id, `Abrindo a tela do simulador: ${urlDoSimulador(f)}`, 'hub');
  abrirTela(url);
}
/** Endereço da tela; depois de "Restaurar original", leva ?hubRestaurar=1 uma vez (a tela apaga o que guardou no navegador). */
function urlTelaComLimpeza(f) {
  const url = urlDoSimulador(f);
  if (!(cfg.limparNavegador || {})[f.id]) return url;
  config.alterar((c) => { delete c.limparNavegador[f.id]; });
  const [semHash, hash = ''] = url.split('#');
  return `${semHash}${semHash.includes('?') ? '&' : '?'}hubRestaurar=1${hash ? `#${hash}` : ''}`;
}

function molduraSimulador(res, f) {
  const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(f.nome)}</title><link rel="icon" href="/favicon.ico">
<style>html,body{margin:0;height:100%;background:#1A1E20;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}
#aviso{position:fixed;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:10px;background:rgba(20,23,25,.92);color:#E6EAE7;font:16px system-ui,sans-serif;text-align:center;padding:24px}
#aviso b{font-size:26px}#aviso button{font:inherit;padding:8px 16px;border-radius:6px;border:1px solid #485055;background:#2A3136;color:#E6EAE7;cursor:pointer}</style></head>
<body><iframe id="sim" src="${e(urlTelaComLimpeza(f))}" allow="fullscreen; clipboard-read; clipboard-write" allowfullscreen></iframe>
<div id="aviso"><b>Simulador parado</b><span>Pode fechar esta janela. Para usar de novo, inicie o simulador no HUB.</span><button onclick="window.close()">Fechar esta janela</button></div>
<script>
  const sim = document.getElementById('sim');
  sim.addEventListener('load', () => sim.focus());
  // ligação com o HUB: enquanto esta janela estiver aberta, o HUB sabe que a tela está em uso
  const es = new EventSource('/api/janela/${encodeURIComponent(f.id)}/presenca');
  es.addEventListener('parado', () => { document.getElementById('aviso').style.display = 'flex'; es.close(); setTimeout(() => window.close(), 400); });
</script></body></html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html);
}
function presencaTela(req, res, id) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write(': ligado\n\n');
  const pr = PRESENCA.get(id) || { n: 0, timer: null };
  pr.n++; clearTimeout(pr.timer); pr.timer = null; PRESENCA.set(id, pr);
  // avisa a moldura se o simulador parar por outro motivo (botão Parar, Parar todos, erro)
  const vigia = setInterval(() => {
    const est = (ger.resumo(id) || {}).estado;
    if (!['rodando', 'iniciando'].includes(est)) res.write('event: parado\ndata: {}\n\n'); else res.write(': ping\n\n');
  }, 1500);
  req.on('close', () => {
    clearInterval(vigia);
    pr.n = Math.max(0, pr.n - 1);
    if (pr.n > 0) return;
    pr.timer = setTimeout(async () => {
      if (pr.n > 0 || cfg.pararAoFecharTela === false) return;
      if (!['rodando', 'iniciando'].includes((ger.resumo(id) || {}).estado)) return;
      ger.log(id, 'A tela do simulador foi fechada: parando o simulador (opção "Parar o simulador ao fechar a tela dele").', 'hub');
      await ger.parar(id);
    }, 6000);
  });
}

/** Fecha as janelas do Edge abertas pelo HUB (as que usam o perfil próprio). No máximo 4 s. */
function fecharJanelas() {
  if (process.platform !== 'win32' || cfg.abrirComo !== 'janela') return Promise.resolve();
  const alvo = PERFIL_JANELA.replace(/'/g, "''");
  const ps = `$p = @(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'msedge.exe' -or $_.Name -eq 'chrome.exe') -and $_.CommandLine -like '*${alvo}*' }); $p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; $p.Count`;
  return new Promise((ok) => {
    const t = setTimeout(() => { console.log('Fechar janelas: o PowerShell não respondeu em 4 s.'); ok(); }, 4000);
    try {
      let saida = '';
      const p = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      p.stdout.on('data', (d) => { saida += d; });
      p.on('exit', () => { clearTimeout(t); console.log(`Fechar janelas: ${saida.trim() || 0} processo(s) do navegador com o perfil ${PERFIL_JANELA}.`); ok(); });
      p.on('error', (e) => { clearTimeout(t); console.log('Fechar janelas: ' + e.message); ok(); });
    } catch (e) { clearTimeout(t); console.log('Fechar janelas: ' + e.message); ok(); }
  });
}

// ------------------------------------------------------------------ atualização automática
const ATU = { info: null, verificando: false, aplicando: false, ultima: null, erro: null, progresso: [] };
function resumoAtualizacao() {
  const i = ATU.info;
  return {
    atual: VERSAO, configurado: i ? i.configurado : null, motivo: i?.motivo || null, disponivel: !!i?.disponivel, nova: i?.nova || null,
    notas: i?.notas || '', publicadoEm: i?.publicadoEm || null, verificando: ATU.verificando, aplicando: ATU.aplicando,
    ultima: ATU.ultima, erro: ATU.erro, progresso: ATU.progresso.slice(-30), automatica: cfg.atualizacaoAutomatica !== false,
  };
}
async function verificarAtualizacao({ automatica = false } = {}) {
  if (ATU.verificando || ATU.aplicando) return;
  ATU.ultima = Date.now();
  ATU.verificando = true; ATU.erro = null; enviar('atualizacao', resumoAtualizacao());
  try {
    ATU.info = await atualizador.verificar();
    if (ATU.info.disponivel) console.log(`  Atualização disponível: ${ATU.info.atual} → ${ATU.info.nova}`);
  } catch (e) { ATU.erro = `Não foi possível consultar as atualizações: ${e.message}`; }
  ATU.verificando = false; ATU.ultima = Date.now();
  enviar('atualizacao', resumoAtualizacao());
  const rodando = ger.emExecucao().length > 0;
  if (automatica && ATU.info?.disponivel && cfg.atualizacaoAutomatica !== false && !rodando) aplicarAtualizacao('automática ao abrir');
}
async function aplicarAtualizacao(motivo) {
  if (ATU.aplicando) return;
  ATU.aplicando = true; ATU.progresso = [`Atualização ${motivo}: ${VERSAO} → ${ATU.info.nova}`]; ATU.erro = null;
  const log = (t) => { console.log(`  ${t}`); ATU.progresso.push(t); enviar('atualizacao', resumoAtualizacao()); };
  enviar('atualizacao', resumoAtualizacao());
  try {
    await atualizador.baixarEAplicar(ATU.info.manifesto, { gerenciador: ger, log });
    log('Atualização aplicada. Reiniciando o HUB...');
    setTimeout(reiniciar, 800);
  } catch (e) {
    ATU.aplicando = false; ATU.erro = `A atualização falhou: ${e.message}`; log(ATU.erro);
  }
}
/** Inicia uma nova instância do HUB (com o código novo) e encerra esta. */
function reiniciar() {
  const args = runtime.sea ? [] : [path.join(__dirname, 'server.js')];
  const filho = spawn(process.execPath, [...args, '--reiniciando', '--sem-navegador', ...(OCULTO ? ['--oculto'] : [])], { cwd: config.RAIZ, detached: true, stdio: 'ignore', windowsHide: OCULTO });
  filho.unref();
  enviar('reiniciando', {});
  setTimeout(() => process.exit(0), 300);
}

/** Responde algo no endereço? (instância remota de um simulador) */
function verificarUrl(url) {
  return new Promise((ok) => {
    let alvo;
    try { alvo = new URL(url); } catch (_) { return ok({ online: false, motivo: 'endereço inválido' }); }
    const r = http.get({ hostname: alvo.hostname, port: alvo.port || 80, path: alvo.pathname || '/', timeout: 2500 }, (res) => { res.resume(); ok({ online: true, status: res.statusCode }); });
    r.on('timeout', () => { r.destroy(); ok({ online: false, motivo: 'sem resposta' }); });
    r.on('error', (e) => ok({ online: false, motivo: e.code || e.message }));
  });
}

async function encerrar() {
  console.log('\nEncerrando os simuladores...');
  await Promise.race([ger.pararTodos(), new Promise((ok) => setTimeout(ok, 4000))]);
  await fecharJanelas();   // a janela do HUB e as dos simuladores abertas por ele
  process.exit(0);
}
/**
 * Versão do usuário (e desenvolvedor sem janela preta): quando a janela do HUB é fechada (nenhuma tela conectada), o motor espera 20 s
 * (tempo de um F5 ou do reinício de uma atualização) e, sem simuladores rodando, encerra sozinho.
 */
let timerSaida = null;
function avaliarSaida() {
  if (MODO !== 'usuario' && !OCULTO) return;   // desenvolvedor com janela preta: só encerra pelo Sair ou fechando a janela preta
  clearTimeout(timerSaida); timerSaida = null;
  if (clientes.size > 0) return;
  timerSaida = setTimeout(() => {
    if (clientes.size > 0) return;
    if (ATU.aplicando || ger.emExecucao().length > 0) { avaliarSaida(); return; }   // espera o simulador ser parado
    console.log('A janela do HUB foi fechada: encerrando.');
    encerrar();
  }, 20000);
}
setTimeout(avaliarSaida, 60000);   // se a tela nunca chegar a abrir, o motor não fica esquecido rodando
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
