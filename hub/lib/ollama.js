/**
 * IA local do assistente: Ollama no próprio PC.
 *
 * - Windows: na primeira vez, baixa o instalador oficial (OllamaSetup.exe, ~1,5 GB), instala sem janela e sem
 *   administrador (vai para %LOCALAPPDATA%\Programs\Ollama), liga o Ollama, baixa o modelo e deixa carregado.
 * - Linux/Mac: o HUB não instala (exige senha de administrador); mostra o comando. Se o Ollama já estiver lá, usa.
 * - Toda vez que o HUB abre: se o Ollama está instalado e parado, liga (ollama serve, escondido) e carrega o modelo
 *   na memória (keep_alive), para a primeira pergunta não esperar.
 * O progresso vai para a tela pelo evento "ia-local".
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const { RAIZ } = require('./config');

// Pacote da IA local na pasta do HUB: o instalador e o modelo guardados ali são usados no lugar do download.
// Assim o instrutor baixa uma vez e copia a pasta ia-local para os outros PCs do laboratório.
const PACOTE = path.join(RAIZ, 'ia-local');
const INSTALADOR_PACOTE = path.join(PACOTE, 'OllamaSetup.exe');
const MODELOS_PACOTE = path.join(PACOTE, 'modelos');
const dirModelos = () => process.env.OLLAMA_MODELS || path.join(os.homedir(), '.ollama', 'models');

const BASE = process.env.HUB_OLLAMA_URL || 'http://127.0.0.1:11434';
const WIN = process.platform === 'win32';
const URL_INSTALADOR = 'https://ollama.com/download/OllamaSetup.exe';
const MODELOS = [
  { id: 'qwen3:4b', nome: 'Qwen3 4B · melhor português (recomendado)', tamanho: '2,5 GB' },
  { id: 'gemma3:4b', nome: 'Gemma 3 4B · se o Qwen3 misturar inglês, troque por este', tamanho: '3,3 GB' },
  { id: 'llama3.2:3b', nome: 'Llama 3.2 3B · equilibrado', tamanho: '2,0 GB' },
  { id: 'gemma3:1b', nome: 'Gemma 3 1B · o mais leve, para PC fraco', tamanho: '0,8 GB' },
];
const MODELO_PADRAO = MODELOS[0].id;

// Modelo próprio do HUB, já configurado em português: criado a partir do modelo baixado (sem baixar nada a mais).
// Aparece também na lista de modelos do aplicativo do Ollama: quem conversar por lá recebe respostas em português.
const MODELO_HUB = 'hub-assistente';
const SISTEMA_PT = `Você é o Assistente do HUB de Simuladores, usado por alunos e instrutores de automação industrial do SENAI.
Responda SEMPRE e SOMENTE em português do Brasil, mesmo que a pergunta ou o material venham em outra língua. Nunca escreva frases em inglês.
Seja claro e direto, como um instrutor: explique para que serve, dê o passo a passo numerado e termine com um cuidado ou dica.
Não invente números de parâmetro, valores, bornes, endereços IP ou portas: se não souber, diga que não encontrou e indique o guia do simulador ou o manual do fabricante.
Use as unidades e os termos técnicos usados no Brasil (inversor de frequência, CLP, borne, rampa de aceleração). Ao falar das câmeras Keyence, escreva sempre "Sistema de Visão".`;

const ev = new EventEmitter();
let tarefa = { etapa: 'parado', pct: null, msg: '' };   // instalando | iniciando | baixando-modelo | carregando | pronto | erro | parado
let abortar = null;
let processo = null;
function mudar(t) { tarefa = { ...tarefa, ...t, em: Date.now() }; ev.emit('progresso', tarefa); }

async function api(caminho, corpo, ms = 8000) {
  const r = await fetch(`${BASE}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`Ollama respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

/** onde está o ollama.exe / ollama */
function executavel() {
  const candidatos = WIN
    ? [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'), path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Ollama', 'ollama.exe')]
    : ['/usr/local/bin/ollama', '/usr/bin/ollama', '/opt/homebrew/bin/ollama', path.join(os.homedir(), '.local', 'bin', 'ollama')];
  return candidatos.find((c) => c && fs.existsSync(c)) || null;
}

async function status(modelo = MODELO_PADRAO) {
  let versao = null, modelos = [], carregados = [];
  try { versao = (await api('/api/version', null, 2500)).version; } catch (_) { /* parado ou não instalado */ }
  if (versao) {
    try { modelos = ((await api('/api/tags', null, 4000)).models || []).map((m) => ({ id: m.name || m.model, tamanho: m.size })); } catch (_) { /* sem lista */ }
    try { carregados = ((await api('/api/ps', null, 3000)).models || []).map((m) => m.name || m.model); } catch (_) { /* versão antiga */ }
  }
  const tem = (id) => modelos.some((m) => m.id === id || m.id === `${id}:latest` || (m.id.split(':')[0] === id && !id.includes(':')));
  return {
    so: process.platform, instalaSozinho: WIN, url: BASE,
    instalado: !!(versao || executavel()), rodando: !!versao, versao,
    modelo, temModelo: tem(modelo), carregado: carregados.includes(modelo) || carregados.some((m) => m.split(':')[0] === MODELO_HUB),
    modeloHub: tem(MODELO_HUB) ? MODELO_HUB : null, emPortugues: tem(MODELO_HUB),
    modelos, recomendados: MODELOS, tarefa,
    pacote: { pasta: PACOTE, instalador: fs.existsSync(INSTALADOR_PACOTE), modelo: !!arquivosDoModelo(MODELOS_PACOTE, modelo) },
    comandoManual: WIN ? null : (process.platform === 'darwin' ? 'brew install ollama  (ou baixe em ollama.com)' : 'curl -fsSL https://ollama.com/install.sh | sh'),
  };
}

async function esperarRodando(ms = 30000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    try { await api('/api/version', null, 2000); return true; } catch (_) { await new Promise((r) => setTimeout(r, 700)); }
  }
  return false;
}

/** liga o Ollama se estiver instalado e parado */
async function ligar() {
  try { await api('/api/version', null, 2000); return true; } catch (_) { /* parado */ }
  const exe = executavel();
  if (!exe) return false;
  mudar({ etapa: 'iniciando', pct: null, msg: 'Ligando a IA local...' });
  processo = spawn(exe, ['serve'], { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, OLLAMA_HOST: BASE.replace(/^https?:\/\//, '') } });
  processo.unref();
  return esperarRodando();
}

async function baixarArquivo(url, destino, aoProgresso, sinal) {
  const r = await fetch(url, { signal: sinal, redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error(`download respondeu ${r.status}`);
  const total = Number(r.headers.get('content-length')) || 0;
  const tmp = `${destino}.parcial`;
  const saida = fs.createWriteStream(tmp);
  let feito = 0, ultimo = 0;
  for await (const pedaco of r.body) {
    if (!saida.write(pedaco)) await new Promise((ok) => saida.once('drain', ok));
    feito += pedaco.length;
    if (Date.now() - ultimo > 500) { ultimo = Date.now(); aoProgresso(total ? feito / total : null, feito, total); }
  }
  await new Promise((ok, falha) => saida.end((e) => (e ? falha(e) : ok())));
  fs.renameSync(tmp, destino);
}

async function instalarWindows(sinal) {
  const destino = INSTALADOR_PACOTE;
  if (fs.existsSync(destino) && fs.statSync(destino).size > 50e6) {
    mudar({ etapa: 'instalando', pct: null, msg: 'Usando o instalador do Ollama que está na pasta ia-local do HUB (sem download)...' });
  } else {
    fs.mkdirSync(PACOTE, { recursive: true });
    mudar({ etapa: 'instalando', pct: 0, msg: 'Baixando o instalador do Ollama (cerca de 1,5 GB, só desta vez)...' });
    await baixarArquivo(URL_INSTALADOR, destino, (p, feito, total) => mudar({ pct: p === null ? null : Math.round(p * 100), msg: `Baixando o Ollama: ${(feito / 1e6).toFixed(0)} de ${total ? (total / 1e6).toFixed(0) : '?'} MB` }), sinal);
  }
  mudar({ pct: null, msg: 'Instalando o Ollama (sem janela, sem administrador)...' });
  const p = spawn(destino, ['/SP-', '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'], { windowsHide: true, stdio: 'ignore', detached: true });
  p.unref();
  await esperarInstalacao(p, sinal);
  // o instalador fica na pasta ia-local: serve para reinstalar e para o pacote dos outros PCs
}

// ------------------------------------------------------------------ modelo guardado no pacote (sem download)
function caminhoManifesto(base, modelo) {
  const [nome, tag = 'latest'] = modelo.split(':');
  const partes = nome.includes('/') ? nome.split('/') : ['library', nome];
  return path.join(base, 'manifests', 'registry.ollama.ai', ...partes, tag);
}
function arquivosDoModelo(base, modelo) {
  const man = caminhoManifesto(base, modelo);
  if (!fs.existsSync(man)) return null;
  const j = JSON.parse(fs.readFileSync(man, 'utf8'));
  const blobs = [j.config, ...(j.layers || [])].filter(Boolean).map((l) => path.join(base, 'blobs', l.digest.replace(':', '-')));
  if (blobs.some((b) => !fs.existsSync(b))) return null;
  return { man, blobs };
}
function copiarModelo(de, para, modelo, aoProgresso) {
  const a = arquivosDoModelo(de, modelo);
  if (!a) return false;
  const total = a.blobs.reduce((s, b) => s + fs.statSync(b).size, 0);
  let feito = 0;
  for (const b of a.blobs) {
    const alvo = path.join(para, 'blobs', path.basename(b));
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    if (!fs.existsSync(alvo) || fs.statSync(alvo).size !== fs.statSync(b).size) fs.copyFileSync(b, alvo);
    feito += fs.statSync(b).size;
    if (aoProgresso) aoProgresso(total ? feito / total : 1, feito, total);
  }
  const manAlvo = caminhoManifesto(para, modelo);
  fs.mkdirSync(path.dirname(manAlvo), { recursive: true });
  fs.copyFileSync(a.man, manAlvo);
  return true;
}
/** o modelo está no pacote (pasta ia-local)? copia para o Ollama deste PC */
function importarDoPacote(modelo) {
  if (!arquivosDoModelo(MODELOS_PACOTE, modelo)) return false;
  mudar({ etapa: 'baixando-modelo', pct: 0, msg: `Copiando o modelo ${modelo} da pasta ia-local (sem download)...` });
  return copiarModelo(MODELOS_PACOTE, dirModelos(), modelo, (p) => mudar({ pct: Math.round(p * 100) }));
}
/** guarda o instalador e o modelo na pasta ia-local, para levar aos outros PCs */
function gerarPacote(modelo = MODELO_PADRAO) {
  if (!copiarModelo(dirModelos(), MODELOS_PACOTE, modelo)) throw new Error(`o modelo ${modelo} não foi encontrado neste PC (${dirModelos()})`);
  const temInstalador = fs.existsSync(INSTALADOR_PACOTE);
  let tamanho = 0;
  const somar = (d) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, n.name); if (n.isDirectory()) somar(p); else tamanho += fs.statSync(p).size; } };
  somar(PACOTE);
  if (WIN) { try { spawn('explorer.exe', [PACOTE], { detached: true, stdio: 'ignore' }).unref(); } catch (_) { /* sem explorer */ } }
  return { pasta: PACOTE, temInstalador, tamanhoGB: +(tamanho / 1e9).toFixed(1), modelo };
}

/**
 * O instalador do Ollama abre o próprio Ollama no fim e pode não fechar logo: esperar só o fim do processo
 * deixava a tela presa em "Instalando". A instalação conta como pronta no que vier primeiro:
 *   - o Ollama responde na porta 11434;
 *   - o ollama.exe já está na pasta há 15 s (aí o HUB liga ele);
 *   - o instalador termina (código 0).
 * Cancelar e o limite de 15 minutos também encerram a espera.
 */
function esperarInstalacao(proc, sinal, { limiteMs = 15 * 60 * 1000, intervaloMs = 2000, exeEstavel = 15000 } = {}) {
  return new Promise((ok, falha) => {
    let fim = false, exeDesde = null;
    const t0 = Date.now();
    const acabar = (erro) => {
      if (fim) return; fim = true; clearInterval(timer);
      if (sinal) sinal.removeEventListener('abort', aoCancelar);
      if (erro) falha(erro); else ok();
    };
    const aoCancelar = () => acabar(new Error('cancelado'));
    if (sinal) { if (sinal.aborted) return aoCancelar(); sinal.addEventListener('abort', aoCancelar); }
    if (proc) {
      proc.on('error', (e) => acabar(e));
      proc.on('exit', (c) => { if (c === 0 || executavel()) acabar(); else acabar(new Error(`o instalador terminou com código ${c}`)); });
    }
    const timer = setInterval(async () => {
      if (fim) return;
      try { await api('/api/version', null, 1500); return acabar(); } catch (_) { /* ainda não responde */ }
      if (executavel()) { exeDesde = exeDesde || Date.now(); if (Date.now() - exeDesde >= exeEstavel) return acabar(); }
      if (Date.now() - t0 > limiteMs) acabar(new Error('a instalação demorou mais de 15 minutos'));
    }, intervaloMs);
  });
}

/** baixa o modelo (POST /api/pull com progresso) */
async function baixarModelo(modelo, sinal) {
  mudar({ etapa: 'baixando-modelo', pct: 0, msg: `Baixando o modelo ${modelo}...` });
  const r = await fetch(`${BASE}/api/pull`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: modelo, stream: true }), signal: sinal });
  if (!r.ok || !r.body) throw new Error(`o Ollama respondeu ${r.status} ao baixar o modelo`);
  let resto = '';
  for await (const pedaco of r.body) {
    resto += Buffer.from(pedaco).toString('utf8');
    const linhas = resto.split('\n'); resto = linhas.pop();
    for (const l of linhas) {
      if (!l.trim()) continue;
      let j; try { j = JSON.parse(l); } catch (_) { continue; }
      if (j.error) throw new Error(j.error);
      const pct = j.total ? Math.round((j.completed || 0) / j.total * 100) : null;
      mudar({ pct, msg: j.total ? `Baixando o modelo ${modelo}: ${((j.completed || 0) / 1e6).toFixed(0)} de ${(j.total / 1e6).toFixed(0)} MB` : `Modelo ${modelo}: ${j.status}` });
    }
  }
}

/** cria (ou atualiza) o hub-assistente a partir do modelo baixado: português, temperatura baixa e contexto maior */
async function criarModeloHub(base) {
  mudar({ etapa: 'carregando', pct: null, msg: 'Configurando a IA local em português...' });
  const r = await fetch(`${BASE}/api/create`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODELO_HUB, from: base, system: SISTEMA_PT, parameters: { temperature: 0.2, num_ctx: 8192 }, stream: false }),
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw new Error(`o Ollama respondeu ${r.status} ao criar o ${MODELO_HUB}: ${(await r.text()).slice(0, 160)}`);
}

/** carrega o modelo na memória e deixa lá (a primeira resposta sai sem esperar o carregamento) */
async function carregar(modelo) {
  mudar({ etapa: 'carregando', pct: null, msg: `Carregando o modelo ${modelo} na memória...` });
  await api('/api/generate', { model: modelo, prompt: '', keep_alive: '2h' }, 180000);
}

/**
 * Deixa tudo pronto: instala (Windows), liga, baixa o modelo e carrega.
 * podeInstalar = false: só liga e carrega o que já existe (uso ao abrir o HUB quando o usuário recusou instalar).
 */
let emAndamento = null;
let ultimoProntoBase = null, modeloEmUso = null;
/** qual nome mandar ao Ollama: o hub-assistente, se ele já foi criado a partir deste modelo nesta sessão */
const nomeParaConversa = (base) => (ultimoProntoBase === base && modeloEmUso ? modeloEmUso : base);
function preparar(modelo = MODELO_PADRAO, { podeInstalar = true, podeBaixar = true } = {}) {
  if (emAndamento) return emAndamento;
  const ctl = new AbortController();
  abortar = () => ctl.abort();
  emAndamento = (async () => {
    try {
      let s = await status(modelo);
      if (!s.instalado) {
        if (!WIN || !podeInstalar) { mudar({ etapa: 'parado', pct: null, msg: WIN ? 'IA local não instalada.' : `IA local não instalada. No terminal: ${s.comandoManual}` }); return status(modelo); }
        await instalarWindows(ctl.signal);
      }
      if (!(await ligar())) throw new Error('o Ollama foi instalado, mas não ligou. Abra o Ollama pelo menu Iniciar e tente de novo.');
      s = await status(modelo);
      if (!s.temModelo && importarDoPacote(modelo)) s = await status(modelo);
      if (!s.temModelo) {
        if (!podeBaixar) { mudar({ etapa: 'parado', pct: null, msg: `IA local ligada, mas falta o modelo ${modelo}.` }); return status(modelo); }
        await baixarModelo(modelo, ctl.signal);
      }
      let usar = modelo;
      try { await criarModeloHub(modelo); usar = MODELO_HUB; } catch (e) { console.error(`  [!] ${e.message} (segue com ${modelo})`); }
      ultimoProntoBase = modelo; modeloEmUso = usar;
      await carregar(usar);
      mudar({ etapa: 'pronto', pct: 100, msg: `IA local pronta, em português (${usar === MODELO_HUB ? `${MODELO_HUB}, a partir do ${modelo}` : modelo}).` });
    } catch (e) {
      mudar({ etapa: 'erro', pct: null, msg: ctl.signal.aborted ? 'Cancelado.' : `IA local: ${e.message}` });
    } finally { emAndamento = null; abortar = null; }
    return status(modelo);
  })();
  return emAndamento;
}
function cancelar() { if (abortar) abortar(); }

/**
 * Conversa com o modelo local, em streaming. aoTexto recebe cada pedaço da resposta.
 * think:false desliga o "pensamento" dos modelos que têm (Qwen3): no processador ele só atrasaria a resposta.
 */
async function conversar(modelo, mensagens, aoTexto, { sinal, ms = 240000 } = {}) {
  const r = await fetch(`${BASE}/api/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: nomeParaConversa(modelo), messages: mensagens, stream: true, think: false, keep_alive: '2h', options: { temperature: 0.2, num_ctx: 8192 } }),
    signal: sinal || AbortSignal.timeout(ms),
  });
  if (!r.ok || !r.body) throw new Error(`a IA local respondeu ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
  let resto = '', tudo = '';
  for await (const pedaco of r.body) {
    resto += Buffer.from(pedaco).toString('utf8');
    const linhas = resto.split('\n'); resto = linhas.pop();
    for (const l of linhas) {
      if (!l.trim()) continue;
      let j; try { j = JSON.parse(l); } catch (_) { continue; }
      if (j.error) throw new Error(j.error);
      const t = j.message && j.message.content;
      if (t) { tudo += t; aoTexto(t); }
    }
  }
  return tudo.replace(/<think>[\s\S]*?<\/think>\s*/g, '').trim();
}

module.exports = { MODELO_HUB, SISTEMA_PT, gerarPacote, esperarInstalacao, status, preparar, cancelar, ligar, conversar, ev, MODELOS, MODELO_PADRAO, BASE, get tarefa() { return tarefa; } };
