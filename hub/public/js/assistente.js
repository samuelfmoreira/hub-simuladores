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
      <button type="button" id="assLimpar" title="Nova conversa">${I.limpar}</button>
      <button type="button" id="assFechar" title="Fechar (Esc)">${I.fechar}</button>
    </header>
    <div class="ass-msgs" id="assMsgs" aria-live="polite"></div>
    <div class="ass-sugestoes" id="assSug"></div>
    <section class="ass-config" id="assConfig" hidden></section>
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
    if (!E.base) carregarInfo();
  }
  function fechar() { painel.hidden = true; botao.setAttribute('aria-expanded', 'false'); if (window.speechSynthesis) speechSynthesis.cancel(); botao.focus(); }
  botao.onclick = abrir;
  $('#assFechar').onclick = fechar;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden && !document.querySelector('dialog[open]') && !$('.ass-zoom')) fechar(); });

  async function carregarInfo() {
    try {
      const [b, c] = await Promise.all([api('GET', '/api/assistente/base'), api('GET', '/api/assistente/config')]);
      E.base = b; E.cfg = c;
      atualizarTopo();
    } catch (e) { $('#assSub').textContent = 'base indisponível'; }
  }
  function atualizarTopo(modo) {
    const c = E.cfg;
    const ia = c && c.preset !== 'nenhum' && (c.temChave || (c.presets[c.preset] || {}).semChave);
    const m = modo || (ia ? 'ia' : 'offline');
    const el = $('#assModo');
    el.textContent = m === 'ia' ? `IA · ${(c.presets[c.preset] || {}).nome?.split(' ')[0] || ''}` : 'offline';
    el.className = `ass-modo${m === 'ia' ? '' : ' offline'}`;
    el.title = m === 'ia' ? 'Respostas escritas pela IA, a partir da base do HUB' : 'Respostas tiradas direto da base do HUB, sem internet';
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
    pens.innerHTML = '<span class="ass-pensando" aria-label="Pensando"><i></i><i></i><i></i></span>';
    $('#assMsgs').append(pens); rolar();
    try {
      const r = await api('POST', '/api/assistente/perguntar', { pergunta: texto, historico, contexto: H().selecionado ? H().selecionado() : null });
      pens.remove();
      adicionar({ papel: 'assistente', texto: r.resposta, fontes: r.fontes, acoes: r.acoes, modo: r.modo, aviso: r.aviso });
      if (r.modo) atualizarTopo(r.modo);
      if ((r.acoes || []).some((a) => a.feito) && H().recarregar) H().recarregar();
      if (E.falar) falar(r.resposta);
    } catch (e) {
      pens.remove();
      adicionar({ papel: 'assistente', texto: `Não consegui responder: ${e.message}. Confira se o HUB continua aberto.`, local: true });
    } finally {
      E.ocupado = false; $('#assEnviar').disabled = false; $('#assTexto').focus();
    }
  }
  const ajustarAltura = () => { const t = $('#assTexto'); t.style.height = 'auto'; t.style.height = `${Math.min(140, t.scrollHeight)}px`; };
  $('#assTexto').addEventListener('input', ajustarAltura);
  $('#assTexto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(e.target.value); } });
  $('#assForm').addEventListener('submit', (e) => { e.preventDefault(); enviar($('#assTexto').value); });
  $('#assLimpar').onclick = () => { E.conversa = []; guardar('hub.assistente.conversa', []); if (window.speechSynthesis) speechSynthesis.cancel(); fecharConfig(); desenharTudo(); };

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
    $('#assMsgs').hidden = true; $('#assForm').hidden = true; $('#assSug').innerHTML = '';
    $('#assConfig').hidden = false;
    try { E.cfg = await api('GET', '/api/assistente/config'); E.base = await api('GET', '/api/assistente/base'); } catch (e) { $('#assConfig').textContent = e.message; return; }
    desenharConfig();
  };

  function desenharConfig(res) {
    const c = E.cfg, p = c.presets[c.preset] || null;
    const cx = $('#assConfig');
    cx.innerHTML = `
      <h3>Inteligência artificial (opcional)</h3>
      <p>Sem IA o assistente já funciona offline: entende os pedidos diretos e mostra o trecho certo da base. Com uma IA ele conversa, junta vários trechos e explica com as próprias palavras, sempre a partir da base do HUB. A chave fica só neste PC.</p>
      <label for="assPreset">Provedor</label>
      <select id="assPreset">
        <option value="nenhum">Nenhum: só a base local (offline)</option>
        ${Object.entries(c.presets).map(([k, v]) => `<option value="${k}" ${k === c.preset ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}
      </select>
      <div id="assCampos" ${p ? '' : 'hidden'}>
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
      try { E.cfg = await api('PUT', '/api/assistente/config', { preset: e.target.value }); desenharConfig(); atualizarTopo(); } catch (err) { desenharConfig({ ok: false, erro: err.message }); }
    };
    const salvar = async () => {
      const corpo = { modelo: ($('#assModelo') || {}).value || '', url: ($('#assUrl') || {}).value || '' };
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
  }

  // abre sozinho se a página foi aberta com #assistente (útil para atalhos e aulas)
  if (/assistente/.test(location.search)) setTimeout(abrir, 400);
})();
