/* Assistente do HUB — painel de conversa (texto e voz) que responde pela base de conhecimento
   e mexe nos simuladores. O servidor faz o trabalho (hub/lib/assistente.js); aqui é só a tela. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem armazenamento */ } };
  const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch (_) { return padrao; } };
  const H = () => window.HUB || {};

  async function api(metodo, url, corpo) {
    const op = { method: metodo, headers: {} };
    if (corpo !== undefined) { op.body = JSON.stringify(corpo); op.headers['Content-Type'] = 'application/json'; }
    const r = await fetch(url, op);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || `Erro ${r.status}`);
    return d;
  }

  const I = {
    robo: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="9" width="22" height="16" rx="5" fill="currentColor" opacity=".18"/><rect x="5" y="9" width="22" height="16" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="17" r="2.4" fill="currentColor"/><circle cx="20" cy="17" r="2.4" fill="currentColor"/><path d="M16 9V5M13 4h6M2 15v5M30 15v5M12 22h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3" width="7" height="12" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/></svg>',
    som: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    config: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    limpar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    fechar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  };

  // ------------------------------------------------------------------ montagem
  const botao = document.createElement('button');
  botao.className = 'ass-botao'; botao.type = 'button'; botao.id = 'assBotao';
  botao.setAttribute('aria-expanded', 'false'); botao.setAttribute('aria-controls', 'assPainel');
  botao.title = 'Assistente do HUB: pergunte qualquer coisa sobre os simuladores';
  botao.innerHTML = `${I.robo}<span>Assistente</span>`;

  const painel = document.createElement('aside');
  painel.className = 'ass-painel'; painel.id = 'assPainel'; painel.hidden = true;
  painel.setAttribute('aria-label', 'Assistente do HUB');
  painel.innerHTML = `
    <header class="ass-topo">
      ${I.robo.replace('<svg', '<svg style="width:28px;height:28px;flex:none"')}
      <h2>Assistente do HUB <small id="assSub">carregando a base...</small></h2>
      <span class="ass-modo offline" id="assModo">offline</span>
      <button type="button" id="assVoz" aria-pressed="false" title="Ler as respostas em voz alta">${I.som}</button>
      <button type="button" id="assCfg" aria-pressed="false" title="Configurar a IA">${I.config}</button>
      <button type="button" id="assLimpar" title="Limpar conversa">${I.limpar}</button>
      <button type="button" id="assFechar" title="Fechar (Esc)">${I.fechar}</button>
    </header>
    <div class="ass-local" id="assLocal" hidden></div>
    <div class="ass-msgs" id="assMsgs" aria-live="polite"></div>
    <div class="ass-sugestoes" id="assSug"></div>
    <section class="ass-config" id="assConfig" hidden></section>
    <div class="ass-rodape" id="assRodape" hidden>
      <button type="button" class="ass-limpar" id="assLimpar2" title="Apaga as mensagens e começa uma conversa nova">${I.limpar}<span>Limpar conversa</span></button>
    </div>
    <form class="ass-entrada" id="assForm">
      <textarea id="assTexto" rows="1" placeholder="Pergunte ou peça: &quot;inicie o CFW500&quot;" aria-label="Sua pergunta"></textarea>
      <button type="button" id="assMic" title="Falar a pergunta">${I.mic}</button>
      <button type="submit" class="enviar" id="assEnviar" title="Enviar (Enter)">${I.enviar}</button>
    </form>`;
  document.body.append(botao, painel);

  const E = { conversa: ler('hub.assistente.conversa', []), falar: ler('hub.assistente.voz', false), ocupado: false, cfg: null, base: null };

  // ------------------------------------------------------------------ abrir / fechar
  function abrir() {
    painel.hidden = false; botao.setAttribute('aria-expanded', 'true');
    desenharTudo();
    setTimeout(() => $('#assTexto').focus(), 50);
    carregarInfo().then(prepararSozinho);
  }
  /** abriu o assistente e a IA local não está pronta: instala/liga/baixa sozinho (configuração de fábrica) */
  function prepararSozinho() {
    const L = E.local, c = E.cfg;
    if (!L || !c || c.preset !== 'ollama' || c.instalarIaLocal === false) return;
    if ((L.rodando && L.temModelo) || OCUPADO.includes((L.tarefa || {}).etapa)) return;
    if (!L.instalado && !L.instalaSozinho) return;                   // Linux/Mac sem Ollama: só mostra o comando
    api('POST', '/api/assistente/local/preparar', { auto: true }).then(atualizarLocal).catch(() => {});
  }
  function fechar() { painel.hidden = true; botao.setAttribute('aria-expanded', 'false'); if (window.speechSynthesis) speechSynthesis.cancel(); botao.focus(); }
  botao.onclick = abrir;
  $('#assFechar').onclick = fechar;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden && !document.querySelector('dialog[open]') && !$('.ass-zoom')) fechar(); });

  async function carregarInfo() {
    try {
      const [b, c] = await Promise.all([api('GET', '/api/assistente/base'), api('GET', '/api/assistente/config')]);
      E.base = b; E.cfg = c;
      if (c.preset === 'ollama') await atualizarLocal();
      atualizarTopo();
    } catch (e) { $('#assSub').textContent = 'base indisponível'; }
  }

  // ------------------------------------------------------------------ IA local (Ollama): estado e preparo
  const OCUPADO = ['instalando', 'iniciando', 'baixando-modelo', 'carregando'];
  async function atualizarLocal() {
    try { E.local = await api('GET', '/api/assistente/local'); } catch (_) { E.local = null; }
    desenharLocal();
  }
  function desenharLocal() {
    const f = $('#assLocal');
    const L = E.local, c = E.cfg;
    if (!L || !c || c.preset !== 'ollama' || (L.rodando && L.temModelo && !OCUPADO.includes(L.tarefa.etapa))) { f.hidden = true; atualizarTopo(); return; }
    const t = L.tarefa || {};
    f.hidden = false;
    if (OCUPADO.includes(t.etapa)) {
      f.innerHTML = `<div>${esc(t.msg || 'Preparando a IA local...')}</div><div class="barra"><i style="width:${t.pct != null ? t.pct : 100}%" class="${t.pct == null ? 'indef' : ''}"></i></div>
        <div class="linha"><span>Enquanto isso, respondo pela base do HUB.</span><button type="button" class="btn peq" id="assLocalCancelar">Cancelar</button></div>`;
      $('#assLocalCancelar').onclick = () => api('POST', '/api/assistente/local/cancelar').catch(() => {});
    } else {
      const falta = !L.instalado ? 'A IA local ainda não está instalada neste PC.' : !L.rodando ? 'A IA local está desligada.' : `Falta baixar o modelo ${esc(L.modelo)}.`;
      const erro = t.etapa === 'erro' ? `<div class="erro">${esc(t.msg)}</div>` : '';
      const pode = L.instalaSozinho || L.instalado;
      f.innerHTML = `${erro}<div>${falta} ${pode ? '' : `Instale pelo terminal: <code>${esc(L.comandoManual || '')}</code>`}</div>
        ${pode ? `<div class="linha"><span>Respondo pela base enquanto isso.</span><button type="button" class="btn peq prim" id="assLocalPreparar">${!L.instalado ? 'Instalar a IA local' : !L.rodando ? 'Ligar a IA local' : 'Baixar o modelo'}</button></div>` : ''}`;
      if ($('#assLocalPreparar')) $('#assLocalPreparar').onclick = () => api('POST', '/api/assistente/local/preparar', {}).then(atualizarLocal).catch((e) => H().toast && H().toast(e.message));
    }
    atualizarTopo();
  }
  // progresso ao vivo, pelos eventos do HUB
  try {
    const ev = new EventSource('/api/eventos');
    ev.addEventListener('ia-local', (e) => {
      const t = JSON.parse(e.data);
      if (!E.local) E.local = { tarefa: t };
      E.local.tarefa = t;
      if (['pronto', 'erro', 'parado'].includes(t.etapa)) atualizarLocal(); else desenharLocal();
      if (!$('#assConfig').hidden && E.cfg && E.cfg.preset === 'ollama') desenharConfig();
    });
  } catch (_) { /* sem eventos: o estado é lido ao abrir o painel */ }
  function atualizarTopo(modo) {
    const c = E.cfg;
    const local = c && c.preset === 'ollama';
    const pronta = local && E.local && E.local.rodando && E.local.temModelo;
    const ia = c && c.preset !== 'nenhum' && (local ? pronta : (c.temChave || (c.presets[c.preset] || {}).semChave));
    const m = modo === 'ia-local' || (!modo && local && pronta) ? 'ia-local' : (modo || (ia ? 'ia' : 'offline'));
    const el = $('#assModo');
    el.textContent = m === 'ia-local' ? 'IA local' : m === 'ia' ? `IA · ${(c.presets[c.preset] || {}).nome?.split(' ')[0] || ''}` : 'offline';
    el.className = `ass-modo${m === 'offline' ? ' offline' : ''}`;
    el.title = m === 'ia-local' ? `IA local (Ollama, ${(E.local && E.local.modelo) || ''}) no próprio PC, a partir da base do HUB` : m === 'ia' ? 'Respostas escritas pela IA, a partir da base do HUB' : 'Respostas tiradas direto da base do HUB, sem internet';
    if (E.base) $('#assSub').textContent = `${E.base.trechos.toLocaleString('pt-BR')} trechos de ${E.base.documentos} documentos`;
  }

  // ------------------------------------------------------------------ mensagens
  function desenharTudo() {
    const caixa = $('#assMsgs');
    caixa.innerHTML = '';
    if (!E.conversa.length) {
      caixa.append(bolha({ papel: 'assistente', texto: 'Olá! Pergunte qualquer coisa sobre o HUB e os simuladores: como conectar no CODESYS, o que faz um parâmetro, o que significa uma falha, como montar a bancada. Também posso iniciar, parar e abrir os simuladores para você.' }, true));
    }
    for (const m of E.conversa) caixa.append(bolha(m));
    sugestoes();
    rolar();
  }
  const rolar = () => { const c = $('#assMsgs'); c.scrollTop = c.scrollHeight; };

  function bolha(m, boasVindas) {
    const d = document.createElement('div');
    if (m.papel === 'usuario') { d.className = 'ass-msg eu'; d.textContent = m.texto; return d; }
    d.className = 'ass-msg ele';
    d.innerHTML = window.MD ? MD.render(m.texto) : esc(m.texto);
    d.querySelectorAll('ol').forEach((ol) => ol.classList.add('passos-check'));
    if (m.aviso) d.insertAdjacentHTML('beforeend', `<div class="ass-aviso">${esc(m.aviso)}</div>`);
    if (m.acoes && m.acoes.length) {
      const a = document.createElement('div'); a.className = 'ass-acoes';
      for (const x of m.acoes) a.append(elementoAcao(x));
      d.append(a);
    }
    if (m.fontes && m.fontes.length) {
      const f = document.createElement('div'); f.className = 'ass-fontes';
      f.innerHTML = `<span>${m.fontes.length > 1 ? 'Fontes:' : 'Fonte:'}</span>`;
      m.fontes.forEach((x, i) => {
        const b = document.createElement('button'); b.type = 'button';
        const repetido = m.fontes.filter((y) => y.titulo === x.titulo).length > 1;
        b.textContent = i === 0 || repetido ? x.fonte : x.titulo;
        b.title = `${x.titulo} — ${x.fonte}\nClique para ver o trecho completo`;
        b.onclick = () => verTrecho(x.id);
        f.append(b);
      });
      d.append(f);
    }
    if (boasVindas) d.dataset.boasVindas = '1';
    return d;
  }

  function elementoAcao(x) {
    if (x.feito) {
      const s = document.createElement('span');
      s.className = `ass-feito${x.ok ? '' : ' erro'}`; s.textContent = x.rotulo;
      return s;
    }
    const b = document.createElement('button');
    b.type = 'button'; b.className = `btn peq${x.tipo === 'restaurar_original' ? ' perigo' : x.tipo === 'iniciar' ? ' prim' : ''}`;
    b.textContent = x.rotulo;
    b.onclick = () => executarBotao(x, b);
    return b;
  }

  async function executarBotao(x, b) {
    const trocar = (feito) => { const n = elementoAcao(feito); b.replaceWith(n); };
    try {
      if (x.tipo === 'abrir_guia') { if (H().abrirGuia) H().abrirGuia(x.sim); return; }
      if (x.tipo === 'abrir_rede') { history.replaceState(null, '', '#/rede'); window.dispatchEvent(new HashChangeEvent('hashchange')); return; }
      if (x.tipo === 'selecionar') { if (H().selecionar) H().selecionar(x.sim); return; }
      if (x.tipo === 'restaurar_original') {
        const caixa = document.createElement('span');
        caixa.className = 'ass-acoes'; caixa.style.marginTop = '0';
        caixa.innerHTML = `<span style="align-self:center;font-size:14px">Apagar tudo o que foi salvo e voltar ao original?</span>`;
        const sim = document.createElement('button'); sim.type = 'button'; sim.className = 'btn peq perigo'; sim.textContent = 'Sim, restaurar';
        const nao = document.createElement('button'); nao.type = 'button'; nao.className = 'btn peq'; nao.textContent = 'Cancelar';
        caixa.append(sim, nao); b.replaceWith(caixa);
        nao.onclick = () => caixa.replaceWith(elementoAcao(x));
        sim.onclick = async () => {
          sim.disabled = true; nao.disabled = true;
          try {
            const r = await api('POST', `/api/sim/${encodeURIComponent(x.sim)}/original`);
            caixa.replaceWith(elementoAcao({ feito: true, ok: true, rotulo: `Restaurado ao original${r.reiniciou ? ' e iniciado de novo' : ''}` }));
            if (H().recarregar) H().recarregar();
          } catch (e) { caixa.replaceWith(elementoAcao({ feito: true, ok: false, rotulo: e.message })); }
        };
        return;
      }
      b.disabled = true; b.textContent = `${b.textContent}...`;
      const r = await api('POST', '/api/assistente/acao', { tipo: x.tipo, sim: x.sim });
      trocar(r);
      if (H().recarregar) H().recarregar();
    } catch (e) { trocar({ feito: true, ok: false, rotulo: e.message }); }
  }

  async function verTrecho(id) {
    try {
      const t = await api('GET', `/api/assistente/trecho/${id}`);
      adicionar({ papel: 'assistente', texto: `**${t.titulo}**\n\n*${t.fonte}*\n\n${t.texto}`, local: true });
    } catch (e) { adicionar({ papel: 'assistente', texto: `Não consegui abrir o trecho: ${e.message}`, local: true }); }
  }

  function adicionar(m) {
    E.conversa.push(m);
    if (E.conversa.length > 40) E.conversa = E.conversa.slice(-40);
    guardar('hub.assistente.conversa', E.conversa);
    const caixa = $('#assMsgs');
    const bv = caixa.querySelector('[data-boas-vindas]'); if (bv) bv.remove();
    caixa.append(bolha(m));
    sugestoes();
    rolar();
  }

  // passos que o aluno vai marcando; imagem que amplia
  $('#assMsgs').addEventListener('click', (e) => {
    const li = e.target.closest('ol.passos-check > li');
    if (li && !e.target.closest('a,button,img')) { li.classList.toggle('feito'); return; }
    const img = e.target.closest('.ass-msg img');
    if (img) {
      const z = document.createElement('div'); z.className = 'ass-zoom';
      z.innerHTML = `<img src="${esc(img.src)}" alt="${esc(img.alt)}">`;
      z.onclick = () => z.remove();
      document.body.append(z);
    }
  });

  // ------------------------------------------------------------------ sugestões
  function sugestoes() {
    $('#assRodape').hidden = !E.conversa.length || !$('#assConfig').hidden;
    const caixa = $('#assSug');
    if (E.conversa.length > 1 || E.ocupado) { caixa.innerHTML = ''; return; }
    const selId = H().selecionado && H().selecionado();
    const s = selId && H().sim ? H().sim(selId) : null;
    const lista = s ? [
      'Como conecto este simulador no CODESYS?',
      'Inicie este simulador',
      'Quais os primeiros passos com este simulador?',
      'Qual o IP de cada simulador?',
    ] : [
      'Qual o IP de cada simulador?',
      'Como crio a rede virtual?',
      'O que faz o P0100 do CFW500?',
      'Inicie o servo SCA06',
      'O que está rodando agora?',
    ];
    caixa.innerHTML = s ? `<span style="width:100%;font-size:12.5px;color:var(--grafite-2)">Simulador selecionado: <b>${esc(s.nome)}</b></span>` : '';
    for (const t of lista) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
      b.onclick = () => enviar(t);
      caixa.append(b);
    }
  }

  // ------------------------------------------------------------------ enviar
  async function enviar(texto) {
    texto = String(texto || '').trim();
    if (!texto || E.ocupado) return;
    if (window.speechSynthesis) speechSynthesis.cancel();
    const historico = E.conversa.filter((m) => !m.local).slice(-8).map((m) => ({ papel: m.papel, texto: m.texto }));
    adicionar({ papel: 'usuario', texto });
    $('#assTexto').value = ''; ajustarAltura();
    E.ocupado = true; $('#assEnviar').disabled = true; sugestoes();
    const pens = document.createElement('div'); pens.className = 'ass-msg ele';
    pens.innerHTML = '<span class="ass-pensando" aria-label="Pensando"><i></i><i></i><i></i></span><small class="ass-tempo"></small>';
    $('#assMsgs').append(pens); rolar();
    const t0 = Date.now();
    const relogio = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); const el = pens.querySelector('.ass-tempo'); if (el && s >= 3) el.textContent = ` ${E.cfg && E.cfg.preset === 'ollama' ? 'a IA local está escrevendo' : 'pensando'}... ${s} s`; }, 1000);
    try {
      const r = await perguntarAoVivo({ pergunta: texto, historico, contexto: H().selecionado ? H().selecionado() : null }, pens);
      clearInterval(relogio);
      pens.remove();
      adicionar({ papel: 'assistente', texto: r.resposta, fontes: r.fontes, acoes: r.acoes, modo: r.modo, aviso: r.aviso });
      if (r.modo) atualizarTopo(r.modo);
      if ((r.acoes || []).some((a) => a.feito) && H().recarregar) H().recarregar();
      if (E.falar) falar(r.resposta);
    } catch (e) {
      clearInterval(relogio);
      pens.remove();
      adicionar({ papel: 'assistente', texto: `Não consegui responder: ${e.message}. Confira se o HUB continua aberto.`, local: true });
    } finally {
      E.ocupado = false; $('#assEnviar').disabled = false; $('#assTexto').focus();
    }
  }
  /** pede a resposta aos pedaços (NDJSON): o texto da IA local aparece enquanto é escrito */
  async function perguntarAoVivo(corpo, bolhaViva) {
    const r = await fetch('/api/assistente/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body: JSON.stringify(corpo) });
    if (!r.ok || !r.body) throw new Error(`Erro ${r.status}`);
    const leitor = r.body.getReader();
    const dec = new TextDecoder();
    let resto = '', texto = '', fim = null, ultimo = 0;
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) break;
      resto += dec.decode(value, { stream: true });
      const linhas = resto.split('\n'); resto = linhas.pop();
      for (const l of linhas) {
        if (!l.trim()) continue;
        const ev = JSON.parse(l);
        if (ev.tipo === 'erro') throw new Error(ev.erro);
        if (ev.tipo === 'fim') fim = ev;
        if (ev.tipo === 'inicio') atualizarTopo(ev.modo);
        if (ev.tipo === 'reiniciar') { texto = ''; bolhaViva.innerHTML = `<span class="ass-pensando"><i></i><i></i><i></i></span><small class="ass-tempo"> ${esc(ev.aviso || '')}</small>`; continue; }
        if (ev.tipo === 'texto') {
          texto += ev.t;
          if (Date.now() - ultimo > 120) {
            ultimo = Date.now();
            const visivel = texto.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');     // raciocínio do modelo não aparece
            bolhaViva.innerHTML = window.MD ? MD.render(visivel) : esc(visivel);
            const c = $('#assMsgs'); if (c.scrollHeight - c.scrollTop - c.clientHeight < 160) rolar();
          }
        }
      }
    }
    if (!fim) throw new Error('a resposta foi interrompida');
    return fim;
  }
  const ajustarAltura = () => { const t = $('#assTexto'); t.style.height = 'auto'; t.style.height = `${Math.min(140, t.scrollHeight)}px`; };
  $('#assTexto').addEventListener('input', ajustarAltura);
  $('#assTexto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(e.target.value); } });
  $('#assForm').addEventListener('submit', (e) => { e.preventDefault(); enviar($('#assTexto').value); });
  function limparConversa() {
    if (E.ocupado) return;
    E.conversa = []; guardar('hub.assistente.conversa', []);
    if (window.speechSynthesis) speechSynthesis.cancel();
    fecharConfig(); desenharTudo();
    $('#assTexto').focus();
  }
  $('#assLimpar').onclick = limparConversa;
  $('#assLimpar2').onclick = limparConversa;

  // ------------------------------------------------------------------ voz: falar a pergunta e ouvir a resposta
  const Reconhecer = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  if (!Reconhecer) { $('#assMic').hidden = true; } else {
    $('#assMic').onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new Reconhecer();
      rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false;
      const antes = $('#assTexto').value;
      let final = '';
      rec.onresult = (ev) => {
        let parcial = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) final += ev.results[i][0].transcript; else parcial += ev.results[i][0].transcript;
        }
        $('#assTexto').value = `${antes ? `${antes} ` : ''}${final}${parcial}`; ajustarAltura();
      };
      rec.onerror = (ev) => { if (ev.error === 'not-allowed') adicionar({ papel: 'assistente', texto: 'O navegador não deixou usar o microfone. Libere o microfone para esta página e tente de novo.', local: true }); };
      rec.onend = () => {
        $('#assMic').classList.remove('ouvindo'); $('#assMic').title = 'Falar a pergunta'; rec = null;
        if (final.trim()) enviar($('#assTexto').value);
      };
      $('#assMic').classList.add('ouvindo'); $('#assMic').title = 'Ouvindo... clique para parar';
      try { rec.start(); } catch (_) { rec = null; $('#assMic').classList.remove('ouvindo'); }
    };
  }

  function paraFala(md) {
    return md.replace(/```[\s\S]*?```/g, ' (o código está no painel) ').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/^\|.*\|$/gm, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '')
      .replace(/[*_`#>|]/g, '').replace(/^\s*[-•]\s*/gm, '').replace(/\bP0*(\d+)/g, 'P $1').replace(/\n{2,}/g, '. ').replace(/\s+/g, ' ').trim();
  }
  function falar(md) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(paraFala(md).slice(0, 1800));
    u.lang = 'pt-BR';
    const v = speechSynthesis.getVoices().find((x) => /pt[-_]BR/i.test(x.lang) && /natural|online|francisca|antonio|google/i.test(x.name)) || speechSynthesis.getVoices().find((x) => /pt[-_]BR/i.test(x.lang));
    if (v) u.voice = v;
    u.rate = 1.05;
    speechSynthesis.speak(u);
  }
  const marcarVoz = () => { $('#assVoz').setAttribute('aria-pressed', String(!!E.falar)); $('#assVoz').title = E.falar ? 'Leitura em voz alta ligada (clique para desligar)' : 'Ler as respostas em voz alta'; };
  if (!window.speechSynthesis) $('#assVoz').hidden = true;
  $('#assVoz').onclick = () => {
    E.falar = !E.falar; guardar('hub.assistente.voz', E.falar); marcarVoz();
    if (!E.falar) speechSynthesis.cancel();
    else { const ult = [...E.conversa].reverse().find((m) => m.papel === 'assistente'); if (ult) falar(ult.texto); }
  };
  marcarVoz();

  // ------------------------------------------------------------------ configuração da IA
  function fecharConfig() { $('#assConfig').hidden = true; $('#assMsgs').hidden = false; $('#assForm').hidden = false; $('#assCfg').setAttribute('aria-pressed', 'false'); sugestoes(); }
  $('#assCfg').onclick = async () => {
    if (!$('#assConfig').hidden) { fecharConfig(); return; }
    $('#assCfg').setAttribute('aria-pressed', 'true');
    $('#assMsgs').hidden = true; $('#assForm').hidden = true; $('#assSug').innerHTML = ''; $('#assRodape').hidden = true;
    $('#assConfig').hidden = false;
    try { E.cfg = await api('GET', '/api/assistente/config'); E.base = await api('GET', '/api/assistente/base'); if (E.cfg.preset === 'ollama') await atualizarLocal(); } catch (e) { $('#assConfig').textContent = e.message; return; }
    desenharConfig();
  };

  function blocoLocal() {
    const L = E.local || {}, t = L.tarefa || {}, c = E.cfg;
    const modelos = [...(c.modelosLocais || [])];
    for (const m of L.modelos || []) if (!modelos.some((x) => x.id === m.id)) modelos.push({ id: m.id, nome: `${m.id} (já baixado)`, tamanho: '' });
    const atual = c.modelo || (c.presets.ollama || {}).modelo;
    const estado = !L.instalado ? 'não instalada' : !L.rodando ? 'instalada, desligada' : !L.temModelo ? `ligada, falta o modelo ${esc(L.modelo)}` : `pronta${L.emPortugues ? ', configurada em português' : ''}${L.versao ? ` (Ollama ${esc(L.versao)})` : ''}`;
    return `<div class="res ${L.rodando && L.temModelo ? 'ok' : ''}" style="margin-top:12px">
        <b>IA local:</b> ${estado}${OCUPADO.includes(t.etapa) ? `<br>${esc(t.msg)}${t.pct != null ? ` (${t.pct}%)` : ''}` : t.etapa === 'erro' ? `<br>${esc(t.msg)}` : ''}
      </div>
      <p style="margin-top:10px">Roda no próprio PC, sem internet e sem chave, depois de instalada. A primeira instalação baixa o Ollama (cerca de 1,5 GB) e o modelo. Depois ela liga sozinha toda vez que o HUB abre.</p>
      <label for="assModeloLocal">Modelo</label>
      <select id="assModeloLocal">${modelos.map((m) => `<option value="${esc(m.id)}" ${m.id === atual ? 'selected' : ''}>${esc(m.nome)}${m.tamanho ? ` · ${esc(m.tamanho)}` : ''}</option>`).join('')}</select>
      <label style="font-weight:400;display:flex;gap:8px;align-items:center"><input type="checkbox" id="assAutoLocal" style="width:auto" ${c.instalarIaLocal ? 'checked' : ''}> Instalar, ligar e manter a IA local sozinho ao abrir o HUB</label>
      <div class="linha">
        <button type="button" class="btn prim" id="assPrepararLocal" ${OCUPADO.includes(t.etapa) ? 'disabled' : ''}>${!L.instalado ? 'Instalar e ligar a IA local' : !L.rodando ? 'Ligar a IA local' : !L.temModelo ? 'Baixar o modelo' : 'Recarregar o modelo'}</button>
        ${OCUPADO.includes(t.etapa) ? '<button type="button" class="btn" id="assCancelarLocal">Cancelar</button>' : ''}
      </div>
      ${L.rodando && L.temModelo ? `<div class="linha"><button type="button" class="btn" id="assPacote">Gerar pacote para outros PCs</button></div>
      <p>Guarda o instalador e o modelo na pasta <b>ia-local</b> do HUB${L.pacote && L.pacote.modelo ? ' (já gerado)' : ''}. Copie essa pasta para dentro da pasta do HUB dos outros PCs do laboratório: eles instalam sem baixar nada.</p>` : ''}
      ${!L.instaladoSozinho && !L.instalaSozinho && !L.instalado ? `<p>Neste sistema o HUB não instala sozinho. No terminal: <code>${esc(L.comandoManual || '')}</code></p>` : ''}`;
  }

  function desenharConfig(res) {
    const c = E.cfg, p = c.presets[c.preset] || null;
    const cx = $('#assConfig');
    cx.innerHTML = `
      <h3>Inteligência artificial</h3>
      <p>O padrão é a <b>IA local</b>, que roda no próprio PC. Sem IA, o assistente funciona offline: entende os pedidos diretos e mostra o trecho certo da base. Com IA, ele explica com as próprias palavras, sempre a partir da base do HUB. Chaves de IA na nuvem ficam só neste PC.</p>
      <label for="assPreset">Provedor</label>
      <select id="assPreset">
        <option value="nenhum">Nenhum: só a base local (offline)</option>
        ${Object.entries(c.presets).map(([k, v]) => `<option value="${k}" ${k === c.preset ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}
      </select>
      ${c.preset === 'ollama' ? blocoLocal() : ''}
      <div id="assCampos" ${p && c.preset !== 'ollama' ? '' : 'hidden'}>
        ${p && !p.semChave ? `<label for="assChave">Chave da API ${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener" style="font-weight:400">(onde pegar)</a>` : ''}</label>
        <input id="assChave" type="password" autocomplete="off" placeholder="${c.temChave ? 'chave guardada (digite para trocar)' : 'cole a chave aqui'}">` : ''}
        <label for="assModelo">Modelo</label>
        <input id="assModelo" placeholder="${esc(p ? p.modelo : '')}" value="${esc(c.modelo)}" list="assModelos">
        <datalist id="assModelos">${(res && res.modelos || []).map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
        <label for="assUrl">Endereço da API</label>
        <input id="assUrl" placeholder="${esc(p ? p.url : '')}" value="${esc(c.url)}">
      </div>
      <div class="linha">
        <button type="button" class="btn prim" id="assSalvar">Salvar</button>
        <button type="button" class="btn" id="assTestar" ${p ? '' : 'disabled'}>Testar a conexão</button>
        ${c.temChave ? '<button type="button" class="btn perigo" id="assApagar">Apagar a chave</button>' : ''}
        <button type="button" class="btn" id="assVoltar">Voltar à conversa</button>
      </div>
      ${res ? `<div class="res ${res.ok ? 'ok' : 'erro'}">${res.msg ? esc(res.msg) : res.ok ? `Conectado a ${esc(res.provedor)}. ${res.modeloExiste ? `Modelo <b>${esc(res.modelo)}</b> disponível.` : `O modelo <b>${esc(res.modelo)}</b> não está na lista da sua conta: escolha outro no campo Modelo.`}` : esc(res.erro)}</div>` : ''}
      <div class="base"><b>Base de conhecimento:</b> ${E.base.trechos.toLocaleString('pt-BR')} trechos de ${E.base.documentos} documentos (guias, manuais, parâmetros, falhas, mapas de E/S, programas de exemplo, EDS e aulas). Ela se atualiza sozinha quando um simulador muda.</div>`;
    $('#assPreset').onchange = async (e) => {
      try { E.cfg = await api('PUT', '/api/assistente/config', { preset: e.target.value }); if (E.cfg.preset === 'ollama') await atualizarLocal(); else desenharLocal(); desenharConfig(); atualizarTopo(); } catch (err) { desenharConfig({ ok: false, erro: err.message }); }
    };
    const salvar = async () => {
      const local = $('#assModeloLocal');
      const corpo = local ? { modelo: local.value } : { modelo: ($('#assModelo') || {}).value || '', url: ($('#assUrl') || {}).value || '' };
      const ch = $('#assChave'); if (ch && ch.value.trim()) corpo.chave = ch.value.trim();
      E.cfg = await api('PUT', '/api/assistente/config', corpo);
      atualizarTopo();
    };
    $('#assSalvar').onclick = async () => { try { await salvar(); desenharConfig({ ok: true, msg: E.cfg.preset === 'nenhum' ? 'Salvo: o assistente responde só pela base local.' : 'Salvo. Use "Testar a conexão" para conferir a chave e o modelo.' }); } catch (err) { desenharConfig({ ok: false, erro: err.message }); } };
    $('#assTestar').onclick = async () => {
      $('#assTestar').disabled = true; $('#assTestar').textContent = 'Testando...';
      try { await salvar(); desenharConfig(await api('POST', '/api/assistente/testar')); } catch (err) { desenharConfig({ ok: false, erro: err.message }); }
    };
    if ($('#assApagar')) $('#assApagar').onclick = async () => { E.cfg = await api('PUT', '/api/assistente/config', { apagarChave: true }); desenharConfig(); atualizarTopo(); };
    $('#assVoltar').onclick = fecharConfig;
    if ($('#assModeloLocal')) {
      $('#assModeloLocal').onchange = async (e) => { E.cfg = await api('PUT', '/api/assistente/config', { modelo: e.target.value }); await atualizarLocal(); desenharConfig(); };
      $('#assAutoLocal').onchange = async (e) => { E.cfg = await api('PUT', '/api/assistente/config', { instalarIaLocal: e.target.checked }); };
      $('#assPrepararLocal').onclick = async () => { await api('POST', '/api/assistente/local/preparar', { modelo: $('#assModeloLocal').value }); await atualizarLocal(); desenharConfig(); };
      if ($('#assPacote')) $('#assPacote').onclick = async () => {
        $('#assPacote').disabled = true; $('#assPacote').textContent = 'Gerando...';
        try { const r = await api('POST', '/api/assistente/local/pacote'); await atualizarLocal(); desenharConfig({ ok: true, msg: `Pacote pronto em ${r.pasta} (${r.tamanhoGB} GB${r.temInstalador ? ', com o instalador' : ', sem o instalador: ele fica aqui depois de uma instalação feita pelo HUB'}). Copie a pasta ia-local para a pasta do HUB nos outros PCs.` }); } catch (e) { desenharConfig({ ok: false, erro: e.message }); }
      };
      if ($('#assCancelarLocal')) $('#assCancelarLocal').onclick = () => api('POST', '/api/assistente/local/cancelar').then(atualizarLocal);
    }
  }

  // abre sozinho se a página foi aberta com #assistente (útil para atalhos e aulas)
  if (/assistente/.test(location.search)) setTimeout(abrir, 400);
})();
