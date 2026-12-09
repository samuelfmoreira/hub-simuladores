/**
 * Assistente do HUB: responde perguntas sobre o HUB e os simuladores e mexe neles (inicia, para, abre a tela).
 *
 * Dois modos:
 *  - Offline (padrão, sem chave): entende pedidos diretos ("inicie o CFW500", "qual o IP de cada simulador")
 *    e, para o resto, mostra o trecho mais útil da base de conhecimento (hub/lib/conhecimento.js).
 *  - IA (opcional): Claude, Gemini, OpenAI ou Ollama local. A IA lê a base pelas ferramentas e escreve
 *    a resposta. A chave fica só neste PC, em hub-assistente.json (nunca vai para a tela nem para o pacote).
 *    Sem internet ou com erro, volta sozinho para o modo offline.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./conhecimento');
const P = require('./parametros');
const OL = require('./ollama');
const { RAIZ } = require('./config');

const ARQ = path.join(RAIZ, 'hub-assistente.json');
const PRESETS = {
  claude: { nome: 'Claude (Anthropic)', provedor: 'anthropic', url: 'https://api.anthropic.com', modelo: 'claude-haiku-5-5', site: 'https://console.anthropic.com' },
  gemini: { nome: 'Gemini (Google)', provedor: 'openai', url: 'https://generativelanguage.googleapis.com/v1beta/openai', modelo: 'gemini-flash-latest', site: 'https://aistudio.google.com/apikey' },
  openai: { nome: 'ChatGPT (OpenAI)', provedor: 'openai', url: 'https://api.openai.com/v1', modelo: 'gpt-5-mini', site: 'https://platform.openai.com/api-keys' },
  ollama: { nome: 'IA local (Ollama, no próprio PC)', provedor: 'ollama', url: OL.BASE, modelo: OL.MODELO_PADRAO, semChave: true, site: 'https://ollama.com' },
};

// ------------------------------------------------------------------ configuração
// Configuração de fábrica: IA local (Ollama), instalada e mantida pelo próprio HUB.
// cfgVersao 2: quem tinha configuração de versões antigas (sem IA ou com IA na nuvem escolhida em teste) passa
// uma vez para a de fábrica; as chaves guardadas ficam. Depois disso, a escolha do usuário é respeitada.
const VERSAO_CFG = 2;
function lerCfg() {
  let c;
  try { c = JSON.parse(fs.readFileSync(ARQ, 'utf8').replace(/^\uFEFF/, '')); } catch (_) { return { preset: 'ollama', instalarIaLocal: true, cfgVersao: VERSAO_CFG }; }
  if ((c.cfgVersao || 0) < VERSAO_CFG) {
    c = { ...c, preset: 'ollama', instalarIaLocal: true, url: '', modelo: '', cfgVersao: VERSAO_CFG };
    try { fs.writeFileSync(ARQ, JSON.stringify(c, null, 2)); } catch (_) { /* pasta só de leitura: vale só nesta sessão */ }
  }
  return { preset: 'ollama', instalarIaLocal: true, ...c };
}
// cada provedor guarda a sua chave: trocar de Claude para Gemini e voltar não perde nada
const chaveDe = (c, preset) => (c.chaves || {})[preset] || '';
function cfgPublica() {
  const c = lerCfg();
  return { preset: c.preset || 'nenhum', url: c.url || '', modelo: c.modelo || '', temChave: !!chaveDe(c, c.preset), presets: PRESETS, instalarIaLocal: c.instalarIaLocal !== false, modelosLocais: OL.MODELOS };
}
function salvarCfg(b) {
  const c = lerCfg();
  if (b.preset !== undefined) {
    if (b.preset !== 'nenhum' && !PRESETS[b.preset]) throw new Error('Escolha um provedor da lista.');
    if (b.preset !== c.preset) { c.url = ''; c.modelo = ''; }
    c.preset = b.preset;
  }
  if (b.url !== undefined) {
    if (b.url && !/^https?:\/\/[^\s]+$/i.test(b.url)) throw new Error('Endereço inválido. Use http:// ou https://');
    c.url = String(b.url).replace(/\/+$/, '');
  }
  if (b.modelo !== undefined) c.modelo = String(b.modelo).trim();
  if (typeof b.instalarIaLocal === 'boolean') c.instalarIaLocal = b.instalarIaLocal;
  c.chaves = c.chaves || {};
  if (b.apagarChave) delete c.chaves[c.preset];
  else if (b.chave) { if (!PRESETS[c.preset]) throw new Error('Escolha o provedor antes da chave.'); c.chaves[c.preset] = String(b.chave).trim(); }
  fs.writeFileSync(ARQ, JSON.stringify(c, null, 2));
  return cfgPublica();
}
function ativo() {
  const c = lerCfg();
  const p = PRESETS[c.preset];
  if (!p) return null;
  const chave = chaveDe(c, c.preset);
  if (!p.semChave && !chave) return null;
  return { ...p, id: c.preset, url: c.url || p.url, modelo: c.modelo || p.modelo, chave };
}

// ------------------------------------------------------------------ utilidades
const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '');
const ESTADOS = { rodando: 'em execução', iniciando: 'iniciando', parado: 'parado', erro: 'com erro', instalando: 'instalando dependências', parando: 'parando' };
function cortar(t, max) {
  if (t.length <= max) return t;
  const c = t.slice(0, max);
  const i = Math.max(c.lastIndexOf('\n\n'), c.lastIndexOf('\n- '), c.lastIndexOf('\n1'));
  return `${(i > max * 0.5 ? c.slice(0, i) : c).trim()}\n\n*(continua no trecho completo)*`;
}

/**
 * Pergunta sobre um item de uma tabela grande (um parâmetro, um menu, um borne): mostra só as linhas
 * que falam dele, com o cabeçalho. O trecho inteiro continua a um clique, na fonte.
 */
function focarTabela(texto, pergunta) {
  const L = texto.split('\n');
  const linhasTab = L.filter((l) => /^\s*\|/.test(l));
  if (linhasTab.length < 7) return null;
  const tirar = K.palavrasDosApelidos(K.detectarSimuladores(pergunta));
  const q = new Set(K.palavras(pergunta).filter((w) => !tirar.has(w)));
  const numeros = (pergunta.match(/\b\d+(?:[.,]\d+)*\b/g) || []).map((n) => n.replace(',', '.'));
  // palavra que aparece em quase todas as linhas (ex.: a unidade) não ajuda a escolher a linha
  const comuns = new Map();
  for (const l of linhasTab) for (const w of new Set(K.palavras(l))) comuns.set(w, (comuns.get(w) || 0) + 1);
  let cab = null, sep = null;
  const notas = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (!/^\s*\|/.test(l)) continue;
    if (/^\s*\|?\s*:?-{2,}/.test(l)) { sep = l; cab = L[i - 1]; continue; }
    if (!cab || l === cab) continue;
    const cel = l.split('|').map((c) => c.replace(/[*`]/g, '').trim());
    let p = 0;
    for (const w of new Set(K.palavras(l))) if (q.has(w) && (comuns.get(w) || 0) <= linhasTab.length * 0.4) p++;
    if (numeros.some((n) => cel.includes(n))) p += 3;            // "1.5", "202": número exato numa célula
    if (p) notas.push({ l, p });
  }
  if (!cab || !notas.length) return null;
  const max = Math.max(...notas.map((n) => n.p));
  const nosMax = notas.filter((n) => n.p === max);
  if (max < 2 && nosMax.length > 3) return null;                  // palavra solta que aparece em muitas linhas
  const escolhidas = (max >= 2 ? notas.filter((n) => n.p >= Math.max(2, max - 1)) : nosMax).slice(0, 4).map((n) => n.l);
  const antes = L.slice(0, L.findIndex((l) => /^\s*\|/.test(l))).join('\n').trim();
  return `${antes ? `${antes.split('\n\n')[0]}\n\n` : ''}${cab}\n${sep}\n${escolhidas.join('\n')}`;
}

/**
 * Resposta misturada com inglês? Conta palavras-função das duas línguas, fora de código, tabelas e imagens
 * (nomes de menu e de software em inglês são normais e não contam).
 */
const EN = new Set('the and of to is are in for with this that you your can will should be on from it its as at by an if or not then when which what how into each must use using set press'.split(' '));
const PT = new Set('de o a que e do da em para com não um uma os as no na se por é são dos das ao pelo pela mais como quando você seu sua deve use isso esse este'.split(' '));
function temIngles(texto) {
  const limpo = String(texto).replace(/```[\s\S]*?```/g, ' ').replace(/^\s*\|.*$/gm, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/`[^`]*`/g, ' ').toLowerCase();
  let en = 0, pt = 0;
  for (const w of limpo.split(/[^a-zà-ú]+/)) { if (EN.has(w)) en++; else if (PT.has(w)) pt++; }
  return en >= 6 && en / (en + pt + 1) > 0.15;
}

function criar(dep) {
  const { catalogo, ger } = dep;
  const nomeDe = (id) => (catalogo.obter(id) || {}).nome || id;
  const est = (id) => (ger.resumo(id) || {}).estado || 'parado';
  const rodando = (id) => ['rodando', 'iniciando'].includes(est(id));

  /** aceita o id, o nome ou um apelido ("inversor", "servo") */
  function resolver(x) {
    if (!x) return null;
    if (catalogo.obter(x)) return x;
    const achados = K.detectarSimuladores(String(x));
    return achados.length === 1 ? achados[0] : null;
  }

  function linhaSim(s) {
    const e = s.execucao || {};
    const ip = e.ip && e.ip !== '0.0.0.0' ? e.ip : (s.ipAtribuido || 'IP do PC (sem IP próprio)');
    const porta = e.httpPort || s.portaWebPreferida || (s.web && s.web.porta);
    return { id: s.id, nome: s.nome, estado: ESTADOS[e.estado] || 'parado', ip, porta };
  }
  function tabelaEstado(filtro) {
    const lista = dep.estadoSimuladores().filter((s) => !filtro || filtro(s)).map(linhaSim);
    if (!lista.length) return null;
    return `| Simulador | Estado | IP | Tela |\n|---|---|---|---|\n${lista.map((l) => `| ${l.nome} | ${l.estado} | ${l.ip} | http://localhost:${l.porta} |`).join('\n')}`;
  }
  function resumoEstado() {
    return dep.estadoSimuladores().map(linhaSim).map((l) => `- ${l.nome} (id ${l.id}): ${l.estado}; IP ${l.ip}; tela http://localhost:${l.porta}`).join('\n');
  }

  // ------------------------------------------------------------------ ações
  async function executar(tipo, id) {
    const f = id && catalogo.obter(id);
    const nome = f ? f.nome : '';
    try {
      if (tipo === 'parar_todos') { await ger.pararTodos(); return { tipo, feito: true, ok: true, rotulo: 'Todos os simuladores parados' }; }
      if (!f) return { tipo, feito: true, ok: false, rotulo: 'Simulador não encontrado' };
      if (tipo === 'iniciar' || tipo === 'abrir_tela') {
        if (!rodando(id)) {
          const r = await dep.iniciar(f);
          if (r.estado !== 'rodando' && r.estado !== 'iniciando') return { tipo, sim: id, feito: true, ok: false, rotulo: `${nome}: não iniciou (${ESTADOS[r.estado] || r.estado})` };
          if (tipo === 'abrir_tela' && !dep.abreAoIniciar()) dep.abrirTela(f);
          return { tipo, sim: id, feito: true, ok: true, rotulo: `${nome} iniciado${dep.abreAoIniciar() || tipo === 'abrir_tela' ? ', tela aberta' : ''}` };
        }
        if (tipo === 'abrir_tela') { dep.abrirTela(f); return { tipo, sim: id, feito: true, ok: true, rotulo: `Tela do ${nome} aberta` }; }
        return { tipo, sim: id, feito: true, ok: true, rotulo: `${nome} já estava em execução` };
      }
      if (tipo === 'parar') {
        if (!rodando(id)) return { tipo, sim: id, feito: true, ok: true, rotulo: `${nome} já estava parado` };
        await ger.parar(id); return { tipo, sim: id, feito: true, ok: true, rotulo: `${nome} parado` };
      }
      if (tipo === 'instalar') {
        dep.instalar(f);
        return { tipo, sim: id, feito: true, ok: true, rotulo: `Instalando as dependências do ${nome}: acompanhe no cartão dele` };
      }
      if (tipo === 'reiniciar') {
        await ger.parar(id); const r = await dep.iniciar(f);
        return { tipo, sim: id, feito: true, ok: ['rodando', 'iniciando'].includes(r.estado), rotulo: `${nome} reiniciado` };
      }
    } catch (e) {
      return { tipo, sim: id, feito: true, ok: false, rotulo: `${nome}: ${e.message}` };
    }
    return { tipo, sim: id, feito: true, ok: false, rotulo: 'Ação desconhecida' };
  }
  /** botões para o usuário clicar (nada é feito antes do clique) */
  function botoesDe(id) {
    const f = catalogo.obter(id); if (!f) return [];
    const b = rodando(id)
      ? [{ tipo: 'abrir_tela', sim: id, rotulo: 'Abrir a tela' }, { tipo: 'parar', sim: id, rotulo: 'Parar' }]
      : [{ tipo: 'iniciar', sim: id, rotulo: `Iniciar ${f.nome}` }];
    if (f.arquivos && f.arquivos.guia) b.push({ tipo: 'abrir_guia', sim: id, rotulo: 'Guia completo' });
    return b;
  }

  // ------------------------------------------------------------------ modo offline
  const AJUDA = `Sou o assistente do HUB. Conheço os guias, manuais, parâmetros, falhas, mapas de E/S, programas de exemplo e aulas de todos os simuladores, e também mexo neles.\n\nExperimente:\n\n- "Inicie o servo SCA06" ou "pare todos"\n- "Qual o IP de cada simulador?"\n- "O que faz o P0100 do CFW500?"\n- "Falha F0072"\n- "Como conecto o CODESYS no TR66 por Modbus?"\n- "Como ajusto a rampa da soft-starter?"\n\nToque no microfone para perguntar falando.`;

  async function offline(pergunta, contexto) {
    const n = K.plano(pergunta);   // já vem com espaço no começo e no fim
    const sims = K.detectarSimuladores(pergunta);
    const ehPergunta = /^\s*(como|o que|oque|qual|quais|por que|porque|pq|quando|onde|quanto|quantos|existe|tem como|da pra|e possivel|pode me explicar|explique|explica|me explica|para que|pra que|o q)\b/.test(n.trim()) || /\?\s*$/.test(pergunta) && !/^\s*(pode|poderia|consegue|da para)\b/.test(n.trim());
    const alvo = sims.length === 1 ? sims[0] : (!sims.length && contexto && / (ele|este|esse|isso|nele|dele|o simulador|essa tela|esta tela) /.test(n) ? contexto : null);

    if (/^ (oi|ola|bom dia|boa tarde|boa noite|ajuda|help|menu|o que voce faz|o que vc faz|quem e voce|como funciona isso) /.test(n) && n.trim().split(' ').length <= 6) return { resposta: AJUDA };

    // ----- pedidos de ação
    // pedido de ação = o verbo vem logo no começo ("inicie o CFW500", "por favor, pare todos", "pode abrir a tela do servo").
    // Verbo no meio de uma pergunta ("estou com dúvida, como ligo o motor...") é dúvida, não ordem.
    const comeco = n.replace(/^ ((por favor|pf|pfv|ola|oi|ei|assistente|voce|vc|pode|poderia|consegue|quero|queria|preciso|gostaria de|me|ai|entao|agora|ja) )+/, ' ');
    const inicio = ` ${comeco.trim().split(' ').slice(0, 3).join(' ')} `;
    let verbo = null;
    if (/ como | duvida /.test(n) && !/^ (inicie|inicia|pare|para o|para a|abra|abre|ligue|liga|desligue|desliga|reinicie|restaure) /.test(comeco)) verbo = null;
    else if (/ (reinici\w*) /.test(inicio)) verbo = 'reiniciar';
    else if (/ (restaur\w*|volt\w* ao original) /.test(inicio)) verbo = 'restaurar';
    else if (/ (pare|parar|paralis\w*|deslig\w*|encerr\w*|fech[ae]\w*) /.test(inicio) || /^ para (o|a|os|as|tudo|todos) /.test(comeco)) verbo = 'parar';
    else if (/ (abr[aei]\w*|mostr\w*) /.test(inicio) && / (tela|janela) /.test(n)) verbo = 'abrir_tela';
    else if (/ (inici\w*|lig[aeu]\w*|rod[ae]\w*|execut\w*|sob[ae]|sub[ai]\w*|start|abr[aei]\w*|coloc\w*|bot[ae]) /.test(inicio)) verbo = 'iniciar';
    if (verbo === 'parar' && / tod[oa]s /.test(n) && !ehPergunta) {
      const a = await executar('parar_todos');
      return { resposta: a.ok ? 'Pronto: parei todos os simuladores.' : a.rotulo, acoes: [a] };
    }
    if (verbo && !ehPergunta) {
      if (alvo) {
        if (verbo === 'restaurar') {
          return { resposta: `**Restaurar original** apaga tudo o que foi salvo no ${nomeDe(alvo)} (parâmetros, programas, IP e porta escolhidos) e volta ao estado de instalação. Confirme no botão:`, acoes: [{ tipo: 'restaurar_original', sim: alvo, rotulo: `Restaurar original do ${nomeDe(alvo)}` }] };
        }
        const a = await executar(verbo, alvo);
        const s = dep.estadoSimuladores().find((x) => x.id === alvo);
        const l = s ? linhaSim(s) : null;
        let txt = a.ok ? `Pronto: ${a.rotulo}.` : `Não consegui: ${a.rotulo.replace(/\.+$/, '')}.`;
        if (a.ok && l && verbo !== 'parar') txt += `\n\n- IP: **${l.ip}**\n- Tela: http://localhost:${l.porta}`;
        const semDeps = !a.ok && /depend[eê]ncias/i.test(a.rotulo);
        if (semDeps) txt += '\n\nClique em **Instalar dependências** (precisa de internet só agora). Quando terminar, peça de novo para iniciar.';
        else if (!a.ok) txt += '\n\nVeja as mensagens do simulador no cartão dele, em Dispositivos.';
        return { resposta: txt, acoes: [a, ...(semDeps ? [{ tipo: 'instalar', sim: alvo, rotulo: 'Instalar dependências' }] : []), ...botoesDe(alvo).filter((b) => b.tipo === 'abrir_guia' || (verbo === 'iniciar' && b.tipo === 'abrir_tela' && !dep.abreAoIniciar()))] };
      }
      const tipoBotao = verbo === 'restaurar' ? 'restaurar_original' : verbo;
      if (sims.length > 1) {
        return { resposta: 'Qual deles?', acoes: sims.map((id) => ({ tipo: tipoBotao, sim: id, rotulo: nomeDe(id) })) };
      }
      // "inicie", "pare" sem dizer qual: mostra as opções (para parar, só os que estão rodando)
      if (n.trim().split(' ').length <= 4) {
        const opcoes = catalogo.listar().filter((f) => (verbo === 'parar' ? rodando(f.id) : true));
        if (verbo === 'parar' && !opcoes.length) return { resposta: 'Nenhum simulador está em execução.' };
        return { resposta: 'Qual simulador?', acoes: opcoes.map((f) => ({ tipo: tipoBotao, sim: f.id, rotulo: f.nome })) };
      }
    }

    // ----- dados ao vivo
    const falaDeEndereco = / (ip|ips|endereco|enderecos|porta|portas) /.test(n);
    if (falaDeEndereco && (!sims.length || / (cada|todos|lista|quais) /.test(n)) && !/ (clp|codesys|modbus|502) /.test(n)) {
      return { resposta: `Endereços dos simuladores neste PC (o CLP/CODESYS fica em **192.168.100.10**, Modbus TCP na porta **502**):\n\n${tabelaEstado()}\n\nPara mudar o IP ou a porta, abra o cartão do simulador em Dispositivos e use **Salvar IP e porta**.`, acoes: [{ tipo: 'abrir_rede', rotulo: 'Ver a rede virtual' }] };
    }
    if (/ (rodando|execucao|ligado|ligados|aberto|abertos|ativo|ativos|funcionando) /.test(n) && !sims.length && / (quais|qual|o que|algum|tem|esta|estao|lista) /.test(n)) {
      const t = tabelaEstado((s) => rodando(s.id));
      return { resposta: t ? `Em execução agora:\n\n${t}` : 'Nenhum simulador está em execução agora. Diga, por exemplo, "inicie o CFW500".', acoes: t ? [{ tipo: 'parar_todos', rotulo: 'Parar todos' }] : [] };
    }
    if (/ (simuladores|dispositivos|equipamentos) /.test(n) && / (quais|lista|liste|que|tem|existem|disponiveis|todos) /.test(n) && !sims.length && !/ (como|configur|conect) /.test(n)) {
      const lista = catalogo.listar().map((f) => `- **${f.nome}**: ${[f.tipo, f.fabricante].filter(Boolean).join(' · ')}${f.protocolos && f.protocolos.length ? ` (${f.protocolos.join(', ')})` : ''}`).join('\n');
      return { resposta: `O HUB tem ${catalogo.listar().length} simuladores:\n\n${lista}\n\nPergunte sobre qualquer um ou peça para eu iniciar.` };
    }

    // ----- pergunta sobre um parâmetro numerado: ficha completa (para que serve, valores, como alterar, onde aparece)
    const numParam = (K.palavras(pergunta).find((w) => /^p\d+$/.test(w)) || '').slice(1);
    if (numParam && !/ (falha|alarme|erro) /.test(n)) {
      const f = P.ficha(Number(numParam), { sims, contexto });
      if (f) return { resposta: f.md, fontes: f.fontes, acoes: botoesDe(f.sim) };
    }

    // ----- item de menu do sensor VEGA ("menu 1.5", "parâmetro 4.3 do vega")
    const menu = (pergunta.match(/\b([1-5])[.,]([1-9])\b/) || []).slice(1).join('.');
    if (menu && (sims.includes('sensor-nivel-ultrassonico') || (!sims.length && contexto === 'sensor-nivel-ultrassonico'))) {
      const f = P.fichaMenuVega(menu);
      if (f) return { resposta: f.md, fontes: f.fontes, acoes: botoesDe(f.sim) };
    }

    // ----- busca na base
    const r = K.buscar(pergunta, { sims: sims.length ? sims : (alvo ? [alvo] : null), contexto, k: 4 });
    const acoes = alvo ? botoesDe(alvo) : [];
    if (!r.length || r[0].pontos < 4) {
      return {
        resposta: 'Não achei isso na base do HUB. Tente com outras palavras, citando o equipamento (ex.: "rampa de aceleração do CFW500") ou o número do parâmetro ou da falha.',
        acoes,
      };
    }
    const [p, ...resto] = r;
    const extras = resto.filter((x) => x.pontos >= p.pontos * 0.45);
    const foco = focarTabela(p.texto, pergunta);
    let txt = foco ? `**${p.titulo}**\n\n${foco}\n\n*A tabela completa está na fonte, logo abaixo.*` : `**${p.titulo}**\n\n${cortar(p.texto, 2400)}`;
    if (falaDeEndereco && / (ip|ips|endereco|enderecos) /.test(n) && alvo) {
      const s = dep.estadoSimuladores().find((x) => x.id === alvo);
      if (s) { const l = linhaSim(s); txt = `**${l.nome} neste PC:** ${l.estado}, IP **${l.ip}**, tela http://localhost:${l.porta}\n\n---\n\n${txt}`; }
    }
    // procedimento que cita parâmetros: uma linha sobre cada um, para não precisar perguntar de novo
    if (!/^(Parâmetros|Falhas)/.test(p.fonte)) {
      const resumo = P.resumoDosCitados(p.texto, p.sims);
      if (resumo.length) txt += `\n\n**O que cada parâmetro faz**\n\n${resumo.join('\n')}\n\n*Pergunte "para que serve o P0xxx" para ver a ficha completa, com o passo a passo na HMI.*`;
    }
    return { resposta: txt, fontes: [p, ...extras].map((x) => ({ id: x.id, titulo: x.titulo, fonte: x.fonte })), acoes };
  }

  // ------------------------------------------------------------------ modo IA
  const FERRAMENTAS = [
    { nome: 'buscar_base', desc: 'Busca na base de conhecimento do HUB (guias, manuais, parâmetros, falhas, mapas de E/S, programas de exemplo, EDS, aulas). Use quantas vezes precisar, com palavras-chave e o número do parâmetro ou da falha quando houver.', props: { consulta: { type: 'string', description: 'o que procurar' }, simulador: { type: 'string', description: 'id do simulador para focar a busca (opcional)' } }, req: ['consulta'] },
    { nome: 'ficha_parametro', desc: 'Ficha completa de um parâmetro numerado (CFW500 da bancada, CFW500 em rede, estação TQ-01, servo SCA06): para que serve, faixa, padrão, opções, passo a passo na HMI e onde aparece nos exercícios. Use sempre que a pergunta citar um parâmetro.', props: { numero: { type: 'integer', description: 'número do parâmetro, ex.: 100 para P0100' }, simulador: { type: 'string', description: 'id do simulador (opcional)' } }, req: ['numero'] },
    { nome: 'ler_trecho', desc: 'Lê um trecho completo da base pelo número [id] que apareceu na busca.', props: { id: { type: 'integer' } }, req: ['id'] },
    { nome: 'estado_simuladores', desc: 'Estado atual de cada simulador neste PC: em execução ou parado, IP e endereço da tela.', props: {}, req: [] },
    { nome: 'iniciar_simulador', desc: 'Inicia um simulador (abre a tela se o HUB estiver configurado para isso). Use quando o usuário pedir.', props: { simulador: { type: 'string', description: 'id do simulador' } }, req: ['simulador'] },
    { nome: 'parar_simulador', desc: 'Para um simulador. Use quando o usuário pedir.', props: { simulador: { type: 'string' } }, req: ['simulador'] },
    { nome: 'abrir_tela', desc: 'Abre a tela de um simulador (inicia antes, se estiver parado).', props: { simulador: { type: 'string' } }, req: ['simulador'] },
    { nome: 'parar_todos', desc: 'Para todos os simuladores. Só quando o usuário pedir.', props: {}, req: [] },
    { nome: 'oferecer_botao', desc: 'Coloca um botão na resposta para o usuário clicar. Obrigatório para restaurar_original (nunca restaure sozinho). Útil também para abrir_guia, abrir_rede, iniciar, parar e abrir_tela quando o usuário só perguntou.', props: { acao: { type: 'string', enum: ['restaurar_original', 'abrir_guia', 'abrir_rede', 'iniciar', 'parar', 'abrir_tela'] }, simulador: { type: 'string' }, rotulo: { type: 'string', description: 'texto do botão' } }, req: ['acao'] },
  ];

  function formatarTrechos(lista) {
    return lista.map((t) => `[${t.id}] ${t.titulo} — ${t.fonte}\n${cortar(t.texto, 1800)}`).join('\n\n-----\n\n') || '(nada encontrado)';
  }

  async function rodarFerramenta(nome, args, ctx) {
    const a = args || {};
    if (nome === 'buscar_base') {
      const sim = resolver(a.simulador);
      const r = K.buscar(String(a.consulta || ''), { sims: sim ? [sim] : null, contexto: ctx.contexto, k: 6 });
      r.forEach((t) => ctx.vistos.set(t.id, t));
      return formatarTrechos(r);
    }
    if (nome === 'ficha_parametro') {
      const sim = resolver(a.simulador);
      const f = P.ficha(Number(a.numero), { sims: sim ? [sim] : [], contexto: ctx.contexto });
      return f ? f.md : 'Esse número não está na lista de parâmetros de nenhum simulador.';
    }
    if (nome === 'ler_trecho') { const t = K.trecho(a.id); if (t) ctx.vistos.set(t.id, t); return t ? `[${t.id}] ${t.titulo} — ${t.fonte}\n${t.texto}` : 'Trecho não encontrado.'; }
    if (nome === 'estado_simuladores') return resumoEstado();
    if (['iniciar_simulador', 'parar_simulador', 'abrir_tela'].includes(nome)) {
      const id = resolver(a.simulador);
      if (!id) return `Simulador "${a.simulador}" não encontrado. Ids válidos: ${catalogo.listar().map((f) => f.id).join(', ')}`;
      const r = await executar({ iniciar_simulador: 'iniciar', parar_simulador: 'parar', abrir_tela: 'abrir_tela' }[nome], id);
      ctx.acoes.push(r);
      return r.rotulo + (r.ok ? '' : ' (falhou)');
    }
    if (nome === 'parar_todos') { const r = await executar('parar_todos'); ctx.acoes.push(r); return r.rotulo; }
    if (nome === 'oferecer_botao') {
      const id = resolver(a.simulador);
      if (a.acao !== 'abrir_rede' && !id) return 'Para esse botão informe um simulador válido.';
      ctx.acoes.push({ tipo: a.acao, sim: id || undefined, rotulo: a.rotulo || (a.acao === 'abrir_rede' ? 'Abrir a rede virtual' : `${a.acao.replace(/_/g, ' ')} · ${nomeDe(id)}`) });
      return 'Botão colocado na resposta.';
    }
    return 'Ferramenta desconhecida.';
  }

  function sistema(ctx) {
    return `Você é o Assistente do HUB de Simuladores, usado por alunos e instrutores de automação industrial (SENAI). Responda sempre em português do Brasil, de forma direta. Procedimentos em passos curtos e numerados.

Regras:
- Baseie a resposta nos trechos da base do HUB (já vieram alguns junto com a pergunta; use buscar_base para procurar mais) e no estado atual dos simuladores. Nunca invente número de parâmetro, endereço, IP, porta, instância, registrador ou valor: se a base não tiver, diga que não encontrou e indique o guia do simulador ou o manual do fabricante.
- No fim, diga de onde veio a informação (ex.: "Fonte: Guia do CFW500, parte 1.3").
- Se um trecho tiver imagem em Markdown, como ![texto](/api/sim/...), e ela ajudar, copie a imagem exatamente como está.
- Ao falar dos equipamentos Keyence CV-X, escreva sempre "Sistema de Visão", nunca "visão" sozinho.
- Você pode iniciar, parar e abrir a tela de simuladores com as ferramentas quando o usuário pedir. Restaurar original nunca: use oferecer_botao para ele confirmar.
- Pergunta sobre parâmetro: explique para que serve, os valores e as opções, o passo a passo para alterar na HMI do equipamento e onde ele aparece nos exercícios (use ficha_parametro). Pergunta de "como faço": dê o passo a passo completo, com a ligação (bornes) e todos os parâmetros com o valor e o que cada um faz.
- No laboratório, o CLP/CODESYS fica em 192.168.100.10, na placa virtual SIM-HUB; Modbus TCP sempre na porta 502. Cada aluno roda o HUB no próprio PC.

Simuladores neste PC agora:
${resumoEstado()}
${ctx.contexto ? `\nO usuário está com o simulador "${nomeDe(ctx.contexto)}" (id ${ctx.contexto}) selecionado na tela.` : ''}`;
  }

  const erroDeRede = (e, ia) => (e.name === 'TimeoutError' ? `${ia.nome} demorou demais para responder`
    : /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|network/i.test(`${e.message} ${e.cause && e.cause.code}`) ? 'sem conexão (confira a internet e o endereço da API)' : e.message);
  async function chamar(ia, url, corpo, cabecalhos) {
    let r;
    try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...cabecalhos }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(90000) }); } catch (e) { throw new Error(erroDeRede(e, ia)); }
    const txt = await r.text();
    let d; try { d = JSON.parse(txt); } catch (_) { d = null; }
    if (!r.ok) throw new Error(`${ia.nome} respondeu ${r.status}: ${(d && (d.error && (d.error.message || d.error)) || txt).toString().slice(0, 300)}`);
    return d;
  }

  async function comIa(ia, pergunta, historico, contexto) {
    const ctx = { contexto, acoes: [], vistos: new Map() };
    const sims = K.detectarSimuladores(pergunta);
    const pre = K.buscar(pergunta, { sims: sims.length ? sims : null, contexto, k: 5 });
    pre.forEach((t) => ctx.vistos.set(t.id, t));
    const numParam = (K.palavras(pergunta).find((w) => /^p\d+$/.test(w)) || '').slice(1);
    const fichaP = numParam ? P.ficha(Number(numParam), { sims, contexto }) : null;
    const primeira = `${pergunta}\n\n${fichaP ? `<ficha_do_parametro>\n${fichaP.md}\n</ficha_do_parametro>\n\n` : ''}<trechos_da_base_do_hub>\n${formatarTrechos(pre)}\n</trechos_da_base_do_hub>`;
    const hist = (historico || []).slice(-8).filter((h) => h && h.texto).map((h) => ({ role: h.papel === 'assistente' ? 'assistant' : 'user', content: String(h.texto).slice(0, 4000) }));
    while (hist.length && hist[0].role !== 'user') hist.shift();
    let texto = '';

    if (ia.provedor === 'anthropic') {
      const msgs = [...hist, { role: 'user', content: primeira }];
      const tools = FERRAMENTAS.map((f) => ({ name: f.nome, description: f.desc, input_schema: { type: 'object', properties: f.props, required: f.req } }));
      for (let passo = 0; passo < 8; passo++) {
        const d = await chamar(ia, `${ia.url}/v1/messages`, { model: ia.modelo, max_tokens: 2000, system: sistema(ctx), messages: msgs, tools },
          { 'x-api-key': ia.chave, 'anthropic-version': '2023-06-01' });
        const blocos = d.content || [];
        texto = blocos.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim() || texto;
        const usos = blocos.filter((b) => b.type === 'tool_use');
        if (!usos.length || d.stop_reason !== 'tool_use') break;
        msgs.push({ role: 'assistant', content: blocos });
        const resultados = [];
        for (const u of usos) resultados.push({ type: 'tool_result', tool_use_id: u.id, content: await rodarFerramenta(u.name, u.input, ctx) });
        msgs.push({ role: 'user', content: resultados });
      }
    } else {
      const msgs = [{ role: 'system', content: sistema(ctx) }, ...hist, { role: 'user', content: primeira }];
      const tools = FERRAMENTAS.map((f) => ({ type: 'function', function: { name: f.nome, description: f.desc, parameters: { type: 'object', properties: f.props, required: f.req } } }));
      for (let passo = 0; passo < 8; passo++) {
        const d = await chamar(ia, `${ia.url}/chat/completions`, { model: ia.modelo, messages: msgs, tools }, ia.chave ? { Authorization: `Bearer ${ia.chave}` } : {});
        const m = (d.choices && d.choices[0] && d.choices[0].message) || {};
        texto = (typeof m.content === 'string' ? m.content : '').trim() || texto;
        const chamadas = m.tool_calls || [];
        if (!chamadas.length) break;
        msgs.push({ role: 'assistant', content: m.content || '', tool_calls: chamadas });
        for (const c of chamadas) {
          let args = {}; try { args = JSON.parse(c.function.arguments || '{}'); } catch (_) { /* sem argumentos */ }
          msgs.push({ role: 'tool', tool_call_id: c.id, content: await rodarFerramenta(c.function.name, args, ctx) });
        }
      }
    }
    if (!texto) throw new Error(`${ia.nome} não devolveu resposta.`);
    // fontes: os trechos que a resposta cita ou os primeiros que a IA leu
    const citados = [...ctx.vistos.values()].filter((t) => texto.includes(t.titulo.split(' › ').pop().slice(0, 25)));
    const fontes = (citados.length ? citados : [...ctx.vistos.values()].slice(0, 3)).slice(0, 4).map((t) => ({ id: t.id, titulo: t.titulo, fonte: t.fonte }));
    return { resposta: texto, fontes, acoes: ctx.acoes, modo: 'ia', provedor: ia.nome };
  }

  // ------------------------------------------------------------------ IA local (Ollama)
  // O modelo pequeno roda no processador do aluno: nada de ciclo de ferramentas. A base local acha o material
  // (ficha do parâmetro, passo a passo do guia) e o modelo só explica, em português, a partir dele.
  async function comLocal(ia, pergunta, historico, contexto, aoEvento) {
    const base = await offline(pergunta, contexto);
    const temMaterial = base.fontes && base.fontes.length && !(base.acoes || []).some((a) => a.feito);
    if (!temMaterial) return { ...base, modo: 'ia-local', provedor: ia.nome };
    let material = base.resposta;
    if (/continua no trecho completo/.test(material)) {               // a resposta offline cortou o trecho: a IA recebe ele inteiro
      const t0 = K.trecho(base.fontes[0].id);
      if (t0) material = `**${t0.titulo}** (${t0.fonte})\n${cortar(t0.texto, 4500)}${material.includes('**O que cada parâmetro faz**') ? `\n\n**O que cada parâmetro faz**${material.split('**O que cada parâmetro faz**')[1]}` : ''}`;
    }
    for (const f of base.fontes.slice(1, 3)) {
      if (material.length > 4500) break;
      const t = K.trecho(f.id);
      if (t && !material.includes(t.texto.slice(0, 80))) material += `\n\n---\n**${t.titulo}** (${t.fonte})\n${cortar(t.texto, 1500)}`;
    }
    material = material.slice(0, 6500);
    const sistemaLocal = `Responda SOMENTE em português do Brasil. Nunca escreva frases em inglês (nomes de software, de menus do aparelho e de parâmetros podem ficar como estão).
Você é o Assistente do HUB de Simuladores (automação industrial, SENAI). Seja claro e direto, como um instrutor.
Use SOMENTE o material do HUB que vem junto com a pergunta. Não invente número de parâmetro, valor, borne, IP ou porta: se o material não tiver, diga que não encontrou.
Organize: primeiro para que serve / o que é; depois o passo a passo numerado (ligação e parâmetros com os valores); no fim, um cuidado ou dica.
Copie sem mudar as imagens em Markdown (![...](/api/...)) que ajudarem. Escreva "Sistema de Visão", nunca "visão" sozinho, ao falar das câmeras Keyence.`;
    const msgs = [{ role: 'system', content: sistemaLocal }];
    for (const h of (historico || []).slice(-4)) if (h && h.texto) msgs.push({ role: h.papel === 'assistente' ? 'assistant' : 'user', content: String(h.texto).slice(0, 1200) });
    // a regra do idioma vai também no fim da mensagem: modelo pequeno obedece mais ao que leu por último.
    // "/no_think" desliga o raciocínio do Qwen3 (que sai em inglês) mesmo em versões do Ollama sem a opção think.
    const semPensar = /qwen3/i.test(ia.modelo) ? ' /no_think' : '';
    msgs.push({ role: 'user', content: `Pergunta: ${pergunta}\n\nMaterial do HUB:\n<<<\n${material}\n>>>\n\nResponda a pergunta usando o material acima. Escreva a resposta inteira em português do Brasil, sem frases em inglês.${semPensar}` });
    if (aoEvento) aoEvento({ tipo: 'inicio', fontes: base.fontes, acoes: base.acoes, modo: 'ia-local', provedor: ia.nome });
    let texto = await OL.conversar(ia.modelo, msgs, (t) => { if (aoEvento) aoEvento({ tipo: 'texto', t }); });
    if (!texto) throw new Error('a IA local não devolveu texto');
    // saiu misturado com inglês: o próprio modelo reescreve em português (uma vez)
    if (temIngles(texto)) {
      if (aoEvento) aoEvento({ tipo: 'reiniciar', aviso: 'Ajustando a resposta para português...' });
      const reescrita = await OL.conversar(ia.modelo, [
        { role: 'system', content: 'Você é um revisor técnico brasileiro. Reescreva o texto que o usuário mandar inteiramente em português do Brasil. Mantenha como estão: números, unidades, nomes de parâmetros (P0100), teclas (ENTER/MENU), nomes de software e de protocolos (CODESYS, EtherNet/IP, Modbus TCP), nomes de menus do aparelho e as imagens em Markdown. Não acrescente nem tire informação. Responda só com o texto reescrito.' },
        { role: 'user', content: `${texto}${semPensar}` },
      ], (t) => { if (aoEvento) aoEvento({ tipo: 'texto', t }); });
      if (reescrita && !temIngles(reescrita)) texto = reescrita;
      else if (reescrita) texto = reescrita;
    }
    const img = (base.resposta.match(/!\[[^\]]*\]\(\/api\/[^)]+\)/) || [])[0];
    if (img && !texto.includes('](/api/')) texto = `${img}\n\n${texto}`;
    return { resposta: texto, fontes: base.fontes, acoes: base.acoes, modo: 'ia-local', provedor: ia.nome };
  }

  // ------------------------------------------------------------------ entrada
  async function perguntar({ pergunta, historico, contexto }, aoEvento) {
    pergunta = String(pergunta || '').trim().slice(0, 2000);
    if (!pergunta) return { resposta: AJUDA, modo: 'offline' };
    const ctxSim = contexto && catalogo.obter(contexto) ? contexto : null;
    const ia = ativo();
    if (ia && ia.provedor === 'ollama') {
      const tf = OL.tarefa;
      let pronto = false;
      try { const st = await OL.status(ia.modelo); pronto = st.rodando && st.temModelo; } catch (_) { /* parado */ }
      if (!pronto) {
        const r = await offline(pergunta, ctxSim);
        const ocupado = ['instalando', 'iniciando', 'baixando-modelo', 'carregando'].includes(tf.etapa);
        return { ...r, modo: 'offline', aviso: ocupado ? `A IA local está sendo preparada (${tf.msg}${tf.pct != null ? ` ${tf.pct}%` : ''}). Enquanto isso, respondo pela base.` : 'A IA local não está pronta. Toque na engrenagem para instalar ou ligar. Respondi pela base.' };
      }
      try { return await comLocal(ia, pergunta, historico, ctxSim, aoEvento); } catch (e) {
        const r = await offline(pergunta, ctxSim);
        return { ...r, modo: 'offline', aviso: `A IA local não respondeu (${e.message.slice(0, 160)}). Respondi pela base.` };
      }
    }
    if (ia) {
      try { return await comIa(ia, pergunta, historico, ctxSim); } catch (e) {
        const r = await offline(pergunta, ctxSim);
        return { ...r, modo: 'offline', aviso: `A IA não respondeu (${e.message.slice(0, 200)}). Respondi pela base local.` };
      }
    }
    return { ...(await offline(pergunta, ctxSim)), modo: 'offline' };
  }

  async function testar() {
    const ia = ativo();
    if (ia && ia.provedor === 'ollama') {
      const st = await OL.status(ia.modelo);
      if (!st.instalado) return { ok: false, erro: st.instalaSozinho ? 'A IA local não está instalada. Use "Instalar e ligar a IA local".' : `A IA local não está instalada. No terminal: ${st.comandoManual}` };
      if (!st.rodando) return { ok: false, erro: 'O Ollama está instalado, mas desligado. Use "Instalar e ligar a IA local".' };
      return { ok: true, provedor: ia.nome, modelo: ia.modelo, modeloExiste: st.temModelo, modelos: st.modelos.map((m) => m.id) };
    }
    if (!ia) return { ok: false, erro: lerCfg().preset === 'nenhum' ? 'Escolha um provedor.' : 'Falta a chave.' };
    try {
      const url = ia.provedor === 'anthropic' ? `${ia.url}/v1/models` : `${ia.url}/models`;
      const h = ia.provedor === 'anthropic' ? { 'x-api-key': ia.chave, 'anthropic-version': '2023-06-01' } : (ia.chave ? { Authorization: `Bearer ${ia.chave}` } : {});
      const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(20000) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, erro: `${ia.nome} respondeu ${r.status}: ${String((d.error && (d.error.message || d.error)) || '').slice(0, 200)}` };
      const modelos = (d.data || d.models || []).map((m) => String(m.id || m.name || '').replace(/^models\//, '')).filter(Boolean).slice(0, 200);
      return { ok: true, provedor: ia.nome, modelo: ia.modelo, modeloExiste: !modelos.length || modelos.includes(ia.modelo), modelos };
    } catch (e) {
      return { ok: false, erro: `Não consegui falar com ${ia.nome}: ${erroDeRede(e, ia)}.` };
    }
  }

  return { perguntar, testar, executar };
}

/** Ao abrir o HUB: se a IA local é a escolhida, liga o Ollama e carrega o modelo (no Windows, instala se permitido). */
function aoAbrirHub() {
  const c = lerCfg();
  if (c.preset !== 'ollama') return;
  const pode = c.instalarIaLocal !== false;
  OL.preparar(c.modelo || OL.MODELO_PADRAO, { podeInstalar: pode, podeBaixar: pode });
}

module.exports = { temIngles, criar, cfgPublica, salvarCfg, PRESETS, aoAbrirHub, lerCfg };
