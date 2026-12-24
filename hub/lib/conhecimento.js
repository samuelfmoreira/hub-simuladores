/**
 * Base de conhecimento do assistente do HUB.
 *
 * Junta, em trechos pesquisáveis, tudo o que ensina a usar os simuladores:
 *  - de cada simulador (lido na hora, da pasta dele): GUIA.md, README, LEIA-ME, docs/*.md,
 *    páginas de ajuda .html, programas de exemplo .st, tabelas .csv/.txt, arquivos EDS e a ficha;
 *  - hub/conhecimento/: manual de uso do HUB e o que o gerador tirou de dentro do código
 *    dos simuladores e dos PDFs (parâmetros, falhas, exercícios, mapas de E/S, manuais);
 *  - hub/aprender/: as aulas de protocolo.
 *
 * A busca é local (BM25 com radicais em português): funciona sem internet e sem chave de IA.
 * O índice é refeito sozinho quando um simulador entra, sai ou muda de versão.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const catalogo = require('./catalogo');

const BASE = path.join(__dirname, '..', 'conhecimento');
const AULAS = path.join(__dirname, '..', 'aprender');

// ------------------------------------------------------------------ texto -> palavras
const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '');
const STOP = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas num numa por pelo pela pelos pelas para pra pro com sem e ou que se '
  + 'ao aos a as e ser sao como qual quais quando onde porque eu voce vc meu minha meus minhas me te lhe isso esse essa este esta isto aquilo '
  + 'tem ter ha faz fazer pode posso preciso quero queria mais menos muito tambem ja nao sim seu sua seus suas ele ela eles elas nos '
  + 'pq oq oque mim entao la aqui ai agora vou vai era foi sobre ate cada todo toda todos todas algum alguma tudo me mostra mostre explica explique '
  + 'fala diga dizer sei saber ajuda ajude favor duvida faco certinho entendeu exatamente direito consigo conseguir gostaria').split(' '));
const SUFIXOS = ['mente', 'coes', 'cao', 'oes', 'idades', 'idade', 'amento', 'imento', 'adores', 'adora', 'ador', 'ores', 'ando', 'endo', 'indo',
  'aram', 'eram', 'iram', 'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida', 'ais', 'eis', 'ar', 'er', 'ir', 'es', 'as', 'os', 'a', 'o', 'e', 's'];
function radical(w) {
  if (w.length <= 4 || /\d/.test(w)) return w;
  for (const s of SUFIXOS) {
    if (!w.endsWith(s) || w.length - s.length < 4) continue;
    const r = w.slice(0, -s.length);
    return r.length > 5 && /[aeiou]$/.test(r) ? r.slice(0, -1) : r;     // configura(cao) e configur(ar) -> configur
  }
  return w;
}
/** P0100, P 100, P00100 e "parâmetro 100" viram p100; F0072 vira f72; A00124 vira a124 */
function normalizar(t) {
  return semAcento(String(t).toLowerCase())
    // sinônimos e conjugações que o radical não junta sozinho
    .replace(/\b(conex(ao|oes)|conect[aeo]\w*)\b/g, 'conectar')
    .replace(/\b(ligac(ao|oes)|lig(o|a|as|am|ue|uei|ando|ado|ada|ar))\b/g, 'ligar')
    .replace(/\bihm\b/g, 'hmi')
    .replace(/\bmulti[\s-]+speed\b/g, 'multispeed').replace(/\bmulti[\s-]+velocidades?\b/g, 'multispeed')
    .replace(/\bparametros?\s+(?:p\s?)?0*(\d{1,5})\b(?![.,]\d)/g, (_, n) => ` p${Number(n)} `)
    .replace(/\bp\s?0*(\d{1,5})\b(?![.,]\d)/g, (_, n) => ` p${Number(n)} `)
    .replace(/\b([fa])0*(\d{2,5})\b/g, (_, l, n) => ` ${l}${Number(n)} `);
}
function palavras(t) {
  const out = [];
  for (const w of normalizar(t).split(/[^a-z0-9.]+/)) {
    const x = w.replace(/^\.+|\.+$/g, '');
    if (!x || STOP.has(x) || (x.length < 2 && !/\d/.test(x))) continue;
    out.push(radical(x));
  }
  return out;
}
const plano = (t) => ` ${semAcento(String(t).toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const K_plano = plano;

// ------------------------------------------------------------------ apelidos dos simuladores
const APELIDOS = {
  cfw500: ['inversor', 'inversor de frequencia', 'cfw500 em rede', 'cfw500', 'cfw 500', 'esteira'],
  'bancada-cfw500': ['bancada cfw500', 'bancada do cfw500', 'bancada do inversor', 'bancada didatica cfw500', 'missoes', 'missao', 'cfw500', 'cfw 500', 'inversor'],
  sca06: ['servo', 'servomotor', 'servo motor', 'sca06', 'sca 06', 'servoconversor', 'posicionador'],
  'bancada-ssw05': ['soft starter', 'softstarter', 'soft', 'ssw05', 'ssw 05', 'ssw', 'partida suave', 'bancada ssw05', 'bancada da soft'],
  'sp02-incendio': ['incendio', 'sistema de incendio', 'bomba jockey', 'jockey', 'pressostato', 'sp02', 'sp 02'],
  'estacao-bombeamento-tq01': ['bombeamento', 'estacao de bombeamento', 'tq01', 'tq 01', 'tanque', 'histerese'],
  'keyence-cvx400': ['cv x400', 'cvx400', 'x400', 'sistema de visao', 'keyence', 'camera', 'visao'],
  'keyence-cvx480': ['cv x480', 'cvx480', 'x480', 'sistema de visao', 'keyence', 'camera', 'visao'],
  'keyence-szv': ['sz v', 'szv', 'scanner de seguranca', 'scanner', 'laser de seguranca', 'area de protecao', 'zona de protecao', 'zona de aviso', 'ossd', 'pessoa de oculos'],
  'celula-robo-visao': ['celula robotica', 'celula', 'robo com visao', 'celula 3d'],
  'processo-visao-3d': ['processo com visao', 'processo 3d', 'visao 3d'],
  'sensor-nivel-ultrassonico': ['ultrassonico', 'ultrassom', 'sensor ultrassonico', 'vega', 'vegason', 'sensor de nivel', 'nivel', 'lt01', 'lt 01'],
  'sensor-temperatura-tr66': ['pt100', 'pt 100', 'tr66', 'tr 66', 'temperatura', 'sensor de temperatura', 'forno', 'tmt182', 'hart', 'termorresistencia'],
  'tben-l-sim': ['tben', 'tben l', 'io link', 'iolink', 'turck', 'remoto io link', 'profinet'],
  ur5e: ['ur5e', 'ur5', 'robo', 'cobot', 'robo colaborativo', 'universal robots', 'paletizacao', 'pick place'],
  'kuka-kr-agilus': ['kuka', 'robo kuka', 'kr agilus', 'agilus', 'kr10', 'kr 10', 'krc4', 'kr c4', 'smartpad', 'smart pad', 'smarthmi', 'robo industrial', 'robo', 'krl', 'automatico externo', 'aut ext', 'pgno', 'ventosa', 'paletizacao', 'pick place'],
  'kuka-kmp600p': ['kmp', 'kmp 600p', 'kmp600p', 'kmp 600', 'kuka kmp', 'kuka amr', 'amr', 'robo movel', 'robo movel autonomo', 'agv', 'fleet', 'amr fleet', 'kuka amr fleet', 'plataforma movel', 'empilhadeira autonoma', 'muting', 'porta automatica', 'rack de caixas', 'klt', 'slam', 'mapeamento slam', 'mapa do predio'],
  'omron-i4l': ['omron', 'i4l', 'i4 l', 'i4-350l', 'i4-450l', 'i4-550l', 'scara', 'robo scara', 'omron i4l', 'scara omron', 'ev+', 'v+', 'ace', 'ace 4', 'pendant t20', 't20', 'front panel', 'soft signal', 'soft signals', 'pick and place', 'pick-and-place'],
  'yaskawa-gp25-solda': ['yaskawa', 'motoman', 'gp25', 'gp 25', 'yrc1000', 'yrc 1000', 'robo yaskawa', 'robo de solda', 'pendant', 'programming pendant', 'solda', 'soldagem', 'mig mag', 'mig', 'mag', 'tocha', 'cordao', 'carroceria', 'inform', 'arcon', 'arcof', 'movj', 'movl', 'movc', 'job mestre', 'robo'],
  'valvula-controle': ['valvula de controle', 'valvula globo', 'valvula', 'posicionador', 'posicionador eletropneumatico', 'posicionador da valvula', 'yt 1000', 'yt 1000l', 'atuador de diafragma', 'diafragma', 'obturador', 'elemento final', 'gaxeta', 'filtro regulador', 'fv 101', 'curva de 5 pontos', 'curso da haste'],
  'bancada-sensores': ['bancada de sensores', 'sensores industriais', 'fotoeletrico', 'capacitivo', 'indutivo', 'fibra optica', 'fibra'],
};

function apelidosDe(f) {
  const lista = new Set([...(APELIDOS[f.id] || []), plano(f.id).trim(), plano(f.nome).trim()]);
  return [...lista].filter((a) => a.length >= 3).map((a) => ` ${a} `);
}

/** Simuladores citados no texto, do apelido mais específico para o mais genérico. */
function detectarSimuladores(texto, fichas = catalogo.listar()) {
  const t = plano(texto);
  const achados = [];
  for (const f of fichas) {
    let melhor = 0;
    for (const a of apelidosDe(f)) if (t.includes(a)) melhor = Math.max(melhor, a.length);
    if (melhor) achados.push({ id: f.id, forca: melhor });
  }
  achados.sort((a, b) => b.forca - a.forca);
  // um apelido longo e exclusivo (ex.: "bancada cfw500") vence o genérico ("cfw500")
  if (achados.length > 1 && achados[0].forca >= achados[1].forca + 4) return [achados[0].id];
  return achados.filter((a) => a.forca >= achados[0].forca - 2).map((a) => a.id);
}

// ------------------------------------------------------------------ leitores
function htmlParaMd(h) {
  const titulo = ((h.match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim();
  const limpa = (t) => t.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  let t = h.replace(/<(script|style|svg|noscript|template|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, x) => `\n\n${'#'.repeat(+n)} ${limpa(x)}\n\n`)
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|tr|ul|ol|table|section|article|pre|blockquote|details|summary|figure)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&rarr;/g, '→').replace(/&amp;/g, '&')
    .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!/^#\s/m.test(t) && titulo) t = `# ${titulo}\n\n${t}`;
  return t;
}

function edsParaMd(txt, nome) {
  const secoes = {};
  let atual = null;
  for (const l of txt.split(/\r?\n/)) {
    const m = l.match(/^\s*\[([^\]]+)\]/);
    if (m) { atual = m[1].trim(); secoes[atual] = []; continue; }
    if (atual && l.trim() && !l.trim().startsWith('$')) secoes[atual].push(l.replace(/\s+/g, ' ').trim());
  }
  let md = `# Arquivo EDS ${nome}\n\nArquivo de descrição do equipamento para o scanner EtherNet/IP (CODESYS: Ferramentas > Repositório de dispositivos > Instalar).\n\n`;
  for (const s of ['File', 'Device', 'Device Classification', 'Connection Manager', 'Assembly']) {
    if (!secoes[s]) continue;
    const corpo = secoes[s].join('\n');
    md += `## EDS ${nome}: seção [${s}]\n\n\`\`\`\n${corpo.length > 3000 ? `${corpo.slice(0, 3000)}\n...` : corpo}\n\`\`\`\n\n`;
  }
  return md;
}

/** Divide Markdown em seções pelos títulos; seção grande vira partes de ~1600 caracteres. */
function secoes(md) {
  const L = md.replace(/\r\n?/g, '\n').split('\n');
  const pilha = [];
  const out = [];
  let buf = [];
  let emCodigo = false;
  const fecha = () => {
    const texto = buf.join('\n').replace(/^:::widget.*$/gm, '').trim();
    buf = [];
    if (texto.replace(/\s/g, '').length < 25) return;
    const titulo = pilha.filter(Boolean);
    if (texto.length <= 2200) { out.push({ titulo, texto }); return; }
    const pars = texto.split(/\n{2,}/);
    let pedaco = '', n = 1;
    for (const p of pars) {
      if (pedaco && pedaco.length + p.length > 1600) { out.push({ titulo, texto: pedaco.trim(), parte: n++ }); pedaco = ''; }
      pedaco += `${p}\n\n`;
    }
    if (pedaco.trim()) out.push({ titulo, texto: pedaco.trim(), parte: n > 1 ? n : undefined });
  };
  for (const l of L) {
    if (/^```/.test(l)) emCodigo = !emCodigo;
    const m = !emCodigo && l.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (m) {
      fecha();
      const n = m[1].length;
      pilha.length = n - 1;
      pilha[n - 1] = m[2].replace(/[*`]/g, '').trim();
      continue;
    }
    buf.push(l);
  }
  fecha();
  return out;
}

const PULAR_PASTAS = new Set(['node_modules', 'data', 'dist', 'vendor', '.git', 'backups', 'fonts', 'modelos', 'tools', 'scripts', 'guia', 'img', 'imagens', 'texturas', 'assets', 'build', 'test', 'testes']);
function arquivosDoSimulador(pasta) {
  const lista = [];
  const andar = (dir, rel, nivel) => {
    if (nivel > 4) return;
    let itens = [];
    try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const it of itens) {
      const r = rel ? `${rel}/${it.name}` : it.name;
      if (it.isDirectory()) { if (!PULAR_PASTAS.has(it.name.toLowerCase())) andar(path.join(dir, it.name), r, nivel + 1); continue; }
      const ext = path.extname(it.name).toLowerCase();
      const nome = it.name.toLowerCase();
      if (/^(claude|novidades|changelog)\.md$/.test(nome) || /ofl|license|licen[cs]a|leia-me-exe/.test(nome)) continue;
      let tam = 0; try { tam = fs.statSync(path.join(dir, it.name)).size; } catch (_) { continue; }
      if (ext === '.md' || ext === '.st' || ext === '.csv' || ext === '.eds' || (ext === '.txt' && tam < 200000)) lista.push({ arq: path.join(dir, it.name), rel: r, ext });
      else if (ext === '.html' && rel.split('/')[0] === 'public' && !/^(index|componente|vr)\.html$/.test(nome) && tam < 250000) lista.push({ arq: path.join(dir, it.name), rel: r, ext });
    }
  };
  andar(pasta, '', 0);
  // o GUIA.md primeiro: as cópias dele em outros formatos (docs/guia.md, public/guia.html) são descartadas
  return lista.sort((a, b) => (a.rel === 'GUIA.md' ? -1 : b.rel === 'GUIA.md' ? 1 : a.ext === '.md' && b.ext !== '.md' ? -1 : b.ext === '.md' && a.ext !== '.md' ? 1 : a.rel.localeCompare(b.rel)));
}

function rotuloArquivo(rel, ext) {
  const nome = path.basename(rel);
  if (rel === 'GUIA.md') return 'Guia';
  if (/^readme/i.test(nome)) return 'README';
  if (/^leia-?me/i.test(nome)) return `Leia-me (${rel})`;
  if (ext === '.st') return `Programa de exemplo ${nome}`;
  if (ext === '.csv') return `Tabela ${nome}`;
  if (ext === '.eds') return `EDS ${nome}`;
  return `Documento ${rel}`;
}

function textoFicha(f) {
  const p = (f.rede && f.rede.portas) || [];
  const linhas = [
    `# Ficha do simulador ${f.nome}`, '',
    `## Ficha técnica: ${f.nome}`, '',
    `- Equipamento: ${[f.tipo, f.fabricante].filter(Boolean).join(' · ')}`,
    f.descricao && `- Descrição: ${f.descricao}`,
    f.protocolos && f.protocolos.length && `- Protocolos: ${f.protocolos.join(', ')}`,
    f.papel && `- Papel na rede: ${f.papel}`,
    f.rede && f.rede.precisaIp ? `- IP próprio na rede virtual (padrão ${f.rede.ipSugerido || 'definido no HUB'})` : '- Não precisa de IP próprio: usa o endereço do PC',
    f.web && `- Tela: porta ${f.web.porta} (http://localhost:${f.web.porta})`,
    p.length && `- Portas de rede: ${p.map((x) => `${x.proto} ${x.porta === '{modbus}' ? 502 : x.porta} (${x.uso})`).join('; ')}`,
    f.arquivos && f.arquivos.eds && f.arquivos.eds.length && `- Arquivos EDS: ${f.arquivos.eds.join(', ')} (botão Arquivos para o CLP, no cartão)`,
    f.arquivos && f.arquivos.downloads && f.arquivos.downloads.length && `- Downloads: ${f.arquivos.downloads.join(', ')}`,
    f.modos && f.modos.length && `- Modos de execução: ${f.modos.map((m) => m.nome || m.id).join('; ')}`,
    `- Versão: ${f.versao || '?'}`,
  ].filter(Boolean);
  return linhas.join('\n');
}

// ------------------------------------------------------------------ índice
let INDICE = null;

function assinatura(fichas) {
  let base = '';
  const andar = (d) => { try { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, n.name); if (n.isDirectory()) andar(p); else base += `${n.name}${fs.statSync(p).mtimeMs};`; } } catch (_) { /* sem pasta */ } };
  andar(BASE); andar(AULAS);
  return fichas.map((f) => `${f.id}@${f.versao}`).join('|') + base.length + base.slice(-200);
}

function montar() {
  const fichas = catalogo.listar();
  const sig = assinatura(fichas);
  if (INDICE && INDICE.sig === sig) return INDICE;
  const t0 = Date.now();
  const trechos = [];
  const vistos = new Set();
  const docs = [];
  const nomes = Object.fromEntries(fichas.map((f) => [f.id, f.nome]));

  const adicionarDoc = (md, { sims, fonte, arquivo, prefixoImg }) => {
    if (prefixoImg) {
      md = md.replace(/!\[([^\]]*)\]\((?!https?:|\/|data:)([^)\s]+)\)/g, (_, alt, rel) =>
        `![${alt}](${prefixoImg.url}/${path.posix.normalize(path.posix.join(prefixoImg.dir, rel)).split('/').map(encodeURIComponent).join('/')})`);
    }
    md = md.replace(/!\[[^\]]*\]\((?!\/)[^)]*\)/g, '');                 // imagens que a tela não consegue mostrar
    const tituloDoc = ((md.match(/^#\s+(.+)$/m) || [])[1] || fonte).replace(/[*`]/g, '').trim();
    let n = 0;
    for (const s of secoes(md)) {
      const chave = `${sims.join(',')}|${palavras(s.texto).slice(0, 80).join(' ')}`;     // cópia só é descartada no mesmo simulador
      if (chave.length > 40 && vistos.has(chave)) continue;
      vistos.add(chave);
      const titulo = s.titulo.length > 1 ? s.titulo.slice(1).join(' › ') : (s.titulo[0] || tituloDoc);
      trechos.push({ id: trechos.length, sims, fonte, arquivo, doc: tituloDoc, titulo: s.parte ? `${titulo} (parte ${s.parte})` : titulo, texto: s.texto });
      n++;
    }
    if (n) docs.push({ fonte, arquivo, sims, trechos: n });
  };

  // 1) cada simulador, direto da pasta dele
  for (const f of fichas) {
    adicionarDoc(textoFicha(f), { sims: [f.id], fonte: `Ficha · ${f.nome}`, arquivo: 'simulador.json' });
    const conjuntos = [];
    for (const a of arquivosDoSimulador(f.pasta)) {
      let txt;
      try { txt = fs.readFileSync(a.arq, 'utf8').replace(/^﻿/, ''); } catch (_) { continue; }
      const nome = path.basename(a.rel);
      if (a.ext === '.html') txt = htmlParaMd(txt);
      else if (a.ext === '.eds') txt = edsParaMd(txt, nome);
      else if (a.ext === '.st') txt = `# Programa de exemplo ${nome}\n\n## ${nome}\n\n\`\`\`\n${txt.trim()}\n\`\`\``;
      else if (a.ext === '.csv' || a.ext === '.txt') txt = `# ${nome}\n\n## ${nome}\n\n\`\`\`\n${txt.trim().slice(0, 30000)}\n\`\`\``;
      // documento quase igual a outro já lido (ex.: guia.md e guia.html com o mesmo texto): fica só o primeiro
      if (a.ext === '.md' || a.ext === '.html') {
        const conj = new Set(palavras(txt));
        if (conj.size > 50 && conjuntos.some((c) => { let i = 0; for (const w of conj) if (c.has(w)) i++; return i / (conj.size + c.size - i) > 0.6; })) continue;
        conjuntos.push(conj);
      }
      const dir = path.posix.dirname(a.rel) === '.' ? '' : path.posix.dirname(a.rel);
      adicionarDoc(txt, { sims: [f.id], fonte: `${rotuloArquivo(a.rel, a.ext)} · ${f.nome}`, arquivo: a.rel, prefixoImg: { url: `/api/sim/${encodeURIComponent(f.id)}/imagem`, dir } });
    }
  }

  // 2) base do HUB: manual de uso e o que foi gerado do código e dos PDFs dos simuladores
  const andarBase = (d) => {
    let itens = [];
    try { itens = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const it of itens) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) { andarBase(p); continue; }
      if (!it.name.endsWith('.md')) continue;
      const txt = fs.readFileSync(p, 'utf8');
      const marca = txt.match(/<!--\s*simuladores:\s*([^>]*?)\s*-->/);
      const sims = marca ? marca[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => (s === 'ur5e-sim' ? 'ur5e' : s)) : ['hub'];
      const validos = sims.filter((s) => s === 'hub' || nomes[s]);
      if (!validos.length) continue;
      const titulo = ((txt.match(/^#\s+(.+)$/m) || [])[1] || it.name).trim();
      const fonte = validos[0] === 'hub' ? `Manual do HUB · ${titulo}` : `${titulo} · ${nomes[validos[0]]}`;
      adicionarDoc(txt.replace(/<!--[\s\S]*?-->/g, ''), { sims: validos, fonte, arquivo: path.relative(BASE, p).replace(/\\/g, '/') });
    }
  };
  andarBase(BASE);

  // 3) aulas da trilha Aprender
  try {
    for (const n of fs.readdirSync(AULAS).filter((x) => x.endsWith('.md')).sort()) {
      const txt = fs.readFileSync(path.join(AULAS, n), 'utf8');
      const titulo = ((txt.match(/^#\s+(.+)$/m) || [])[1] || n).trim();
      adicionarDoc(txt, { sims: ['hub'], fonte: `Aula · ${titulo}`, arquivo: `aprender/${n}`, aula: n });
    }
  } catch (_) { /* sem aulas */ }

  // estatísticas para o BM25
  const df = new Map();
  let somaLen = 0;
  for (const t of trechos) {
    const tf = new Map();
    const corpo = palavras(t.texto);
    const tit = palavras(`${t.titulo} ${t.doc}`);
    for (const w of corpo) tf.set(w, (tf.get(w) || 0) + 1);
    for (const w of tit) tf.set(w, (tf.get(w) || 0) + 3);
    t.tf = tf; t.len = corpo.length + tit.length * 3;
    t.tituloPal = new Set(palavras(t.titulo));
    somaLen += t.len;
    for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  }
  INDICE = { sig, trechos, df, mediaLen: somaLen / Math.max(1, trechos.length), docs, fichas, montadoEm: new Date().toISOString(), ms: Date.now() - t0 };
  console.log(`  Base de conhecimento do assistente: ${trechos.length} trechos de ${docs.length} documentos (${INDICE.ms} ms).`);
  return INDICE;
}

/**
 * Busca os trechos mais úteis para a pergunta.
 * sims: simuladores citados (reforça os deles e enfraquece os outros); contexto: simulador aberto na tela (reforço leve).
 */
function buscar(consulta, { sims = null, contexto = null, k = 5 } = {}) {
  const I = montar();
  let q = [...new Set(palavras(consulta))];
  if (!q.length) return [];
  const citados = sims || detectarSimuladores(consulta, I.fichas);
  // o nome do equipamento já filtrou os trechos: deixar "sensor ultrassônico VEGA" na conta faz ganhar
  // o trecho que só repete o nome (a capa do guia) em vez do que responde a pergunta
  if (citados.length) {
    const nomes = palavrasDosApelidos(citados);
    const resto = q.filter((w) => !nomes.has(w));
    if (resto.length) q = resto;
  }
  const N = I.trechos.length;
  // pergunta de "como fazer" não deve ser respondida com a linha de uma tabela de parâmetros ou falhas
  const comoFazer = / (como|passo|procedimento|configur\w*|ligo|ligar|montar|monto|program\w*|ajust\w*|fazer|faco) /.test(plano(consulta));
  const querTabela = q.some((w) => /^[pfa]\d+$/.test(w)) || /parametr|falh|alarm|codig|registr|endere|faixa|padra/.test(normalizar(consulta));
  const k1 = 1.2, b = 0.75;
  const res = [];
  for (const t of I.trechos) {
    let s = 0;
    for (const w of q) {
      const f = t.tf.get(w);
      if (!f) continue;
      const idf = Math.log(1 + (N - I.df.get(w) + 0.5) / (I.df.get(w) + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * t.len / I.mediaLen));
      if (/^[pfa]\d+$/.test(w) && t.tituloPal.has(w)) s *= 2.5;      // pergunta sobre um parâmetro/falha: o trecho dele
    }
    if (!s) continue;
    let noTitulo = 0;
    for (const w of q) if (t.tituloPal.has(w)) noTitulo++;
    s *= 1 + 0.25 * noTitulo;                                         // a palavra da pergunta está no título da seção
    if (!querTabela && /^[PFA]\d{4,5} – |^Código \d+ – |^Menu \d/.test(t.titulo)) s *= 0.45;
    if (comoFazer) {
      // "como faço...": passo a passo numerado vale mais; capa, "para quem é" e "o que é simulado" valem menos
      if ((t.texto.match(/^\s*\d+[.)]\s/gm) || []).length >= 2) s *= 1.3;
      if (t.titulo === t.doc || /para quem|o que e simulado|o que é simulado|o que não é|vis[aã]o geral|^\d+\. a tela$/i.test(t.titulo)) s *= 0.6;
    }
    if (/^Guia ·/.test(t.fonte)) s *= 1.35;
    if (citados.length) {
      if (t.sims.some((x) => citados.includes(x))) s *= 2;
      else if (!t.sims.includes('hub')) s *= 0.5;
    } else if (contexto && t.sims.includes(contexto)) s *= 1.5;
    res.push({ t, s });
  }
  res.sort((a, b) => b.s - a.s);
  // palavras juntas, como na pergunta ("unit id", "tempo de aceleração"), valem mais do que soltas
  const pares = [];
  const crus = K_plano(consulta).trim().split(' ').filter((w) => w && !STOP.has(w));
  for (let i = 0; i + 1 < crus.length; i++) pares.push(` ${crus[i]} ${crus[i + 1]} `);
  if (pares.length) {
    for (const r of res.slice(0, 40)) {
      const tit = K_plano(r.t.titulo), txt = K_plano(r.t.texto);
      for (const p of pares) { if (tit.includes(p)) r.s *= 1.6; else if (txt.includes(p)) r.s *= 1.25; }
    }
    res.sort((a, b) => b.s - a.s);
  }
  // não repetir o mesmo título do mesmo documento
  const saida = [], vistos = new Set();
  for (const r of res) {
    const ch = `${r.t.fonte}|${r.t.titulo}`;
    if (vistos.has(ch)) continue;
    vistos.add(ch);
    saida.push({ ...publico(r.t), pontos: +r.s.toFixed(2) });
    if (saida.length >= k) break;
  }
  return saida;
}

const publico = (t) => ({ id: t.id, sims: t.sims, fonte: t.fonte, arquivo: t.arquivo, doc: t.doc, titulo: t.titulo, texto: t.texto });
const trecho = (id) => { const t = montar().trechos[Number(id)]; return t ? publico(t) : null; };

function resumo() {
  const I = montar();
  const porSim = {};
  for (const t of I.trechos) for (const s of t.sims) porSim[s] = (porSim[s] || 0) + 1;
  return { trechos: I.trechos.length, documentos: I.docs.length, porSimulador: porSim, montadoEm: I.montadoEm, ms: I.ms, documentosLista: I.docs.map((d) => ({ fonte: d.fonte, arquivo: d.arquivo, trechos: d.trechos })) };
}

/** palavras que só dizem de qual equipamento se fala (não ajudam a achar a linha certa numa tabela dele) */
function palavrasDosApelidos(ids) {
  const fichas = catalogo.listar();
  const out = new Set(['parametr', 'signific', 'simulador', 'sensor', 'bancada', 'didatica', 'didatic']);
  // só o nome, o id e o fabricante: apelidos que também são assunto ("histerese", "pressostato", "hart") ficam na conta
  for (const id of ids) {
    const f = fichas.find((x) => x.id === id); if (!f) continue;
    for (const w of palavras(`${f.nome} ${f.id.replace(/-/g, ' ')} ${f.fabricante || ''}`)) out.add(w);
  }
  return out;
}

module.exports = { montar, buscar, trecho, resumo, detectarSimuladores, palavras, palavrasDosApelidos, normalizar, plano, htmlParaMd, secoes };
