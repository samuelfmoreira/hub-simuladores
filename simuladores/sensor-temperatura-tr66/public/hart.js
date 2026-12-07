// ============================================================================
//  hart.js — Comunicador HART de mão (genérico) para configurar o TMT182
// ----------------------------------------------------------------------------
//  No instrumento real não existe teclado: o transmissor de cabeçote é
//  configurado pelo laço 4...20 mA com um comunicador HART (ou PC + modem).
//  Aqui o comunicador funciona como os de verdade:
//    - só "enxerga" o transmissor com o laço energizado e >= 250 Ω de carga;
//    - menus numerados, navegados por setas e ENTER (ou clicando na linha);
//    - toda alteração é ENVIADA ao instrumento e pode ser recusada por ele
//      (bloqueio de escrita, valor fora dos limites, faixa menor que 10 K);
//    - antes da 1ª escrita avisa para tirar a malha do automático.
//
//  Os parâmetros são os do TMT182 (TI078R e KA142R): tipo de sensor, conexão,
//  unidade, faixa, compensação a 2 fios, modo de falha, saída, filtro, offset,
//  TAG, descritor, simulação, reset 182 e código de liberação 281.
// ============================================================================

const Hart = (() => {
  const h = {
    ligado: false,        // garras do comunicador ligadas no laço
    pilha: ['raiz'],      // caminho de menus
    cursor: 0,
    modo: 'menu',         // menu | editar | opcoes | msg | aviso
    item: null,           // item em edição
    msg: '', aposMsg: null,
    avisado: false,       // já mostrou o aviso de malha em manual?
    pendente: null,       // escrita aguardando confirmação do aviso
  };
  let E = null, cat = null;
  const n = (v, d = 1) => (v == null || !isFinite(v) ? '-----' : v.toFixed(d).replace('.', ','));
  const un = () => E.tx.s.unidade || '°C';

  // ---- Árvore de menus -----------------------------------------------------
  const opTipos = () => Object.keys(cat.tiposTx).map((k) => [k, cat.tiposTx[k].nome]);
  const MENU = {
    raiz: { t: 'Online', itens: [
      { r: 'Config. dispositivo', ir: 'cfg' },
      { r: 'PV', val: () => `${n(E.tx.s.pv, 2)} ${un()}` },
      { r: 'Corrente AO', val: () => `${n(E.tx.s.mA, 3)} mA` },
      { r: 'Início da faixa', par: 'inicio', tipo: 'num', u: un },
      { r: 'Fim da faixa', par: 'fim', tipo: 'num', u: un },
    ] },
    cfg: { t: 'Config. dispositivo', itens: [
      { r: 'Variáveis de processo', ir: 'vars' },
      { r: 'Diagnóstico e serviço', ir: 'serv' },
      { r: 'Ajustes básicos', ir: 'bas' },
      { r: 'Ajustes expandidos', ir: 'exp' },
      { r: 'HART e identificação', ir: 'id' },
    ] },
    vars: { t: 'Variáveis de processo', itens: [
      { r: 'PV', val: () => `${n(E.tx.s.pv, 2)} ${un()}` },
      { r: 'Corrente AO', val: () => `${n(E.tx.s.mA, 3)} mA` },
      { r: '% da faixa', val: () => `${n(E.tx.s.pct, 1)} %` },
      { r: 'Resist. sensor', val: () => `${n(E.tx.s.rMedida, 2)} Ω` },
      { r: 'PV mínimo', val: () => `${n(E.tx.s.pvMin, 1)} ${un()}` },
      { r: 'PV máximo', val: () => `${n(E.tx.s.pvMax, 1)} ${un()}` },
      { r: 'Zerar mín./máx.', cmd: 'zerarMinMax' },
    ] },
    serv: { t: 'Diagnóstico e serviço', itens: [
      { r: 'Status do dispositivo', ir: 'status' },
      { r: 'Teste de malha', ir: 'malha' },
      { r: 'Reset de fábrica', cod: 'reset', dica: 'Informe o código de reset' },
      { r: 'Código de liberação', cod: 'codigo', dica: '281 libera · outro valor bloqueia', val: () => (E.tx.bloqueado ? 'BLOQUEADO' : 'liberado') },
    ] },
    status: { t: 'Status do dispositivo', lista: () => (E.tx.s.status.length ? E.tx.s.status : ['Sem alarmes. Dispositivo OK.']) },
    malha: { t: 'Teste de malha', itens: [
      { r: 'Fixar em 4 mA', cmd: 'simular', arg: 4 },
      { r: 'Fixar em 12 mA', cmd: 'simular', arg: 12 },
      { r: 'Fixar em 20 mA', cmd: 'simular', arg: 20 },
      { r: 'Outro valor', cod: 'simular', dica: '3,58 a 21,7 mA', decimal: true },
      { r: 'Encerrar simulação', cmd: 'simular', arg: 'fim' },
      { r: 'Corrente AO', val: () => `${n(E.tx.s.mA, 3)} mA${E.tx.sim.ativa ? ' (fixa)' : ''}` },
    ] },
    bas: { t: 'Ajustes básicos', itens: [
      { r: 'Tipo de sensor', par: 'tipo', tipo: 'opc', op: opTipos },
      { r: 'Conexão', par: 'conexao', tipo: 'opc', op: () => [[2, '2 fios'], [3, '3 fios'], [4, '4 fios']] },
      { r: 'Unidade', par: 'unidade', tipo: 'opc', op: () => [['C', '°C'], ['F', '°F']] },
      { r: 'Início da faixa', par: 'inicio', tipo: 'num', u: un },
      { r: 'Fim da faixa', par: 'fim', tipo: 'num', u: un },
    ] },
    exp: { t: 'Ajustes expandidos', itens: [
      { r: 'Comp. 2 fios', par: 'comp2f', tipo: 'num', u: () => 'Ω', dica: '0 a 30 Ω' },
      { r: 'Modo de falha', par: 'falha', tipo: 'opc', op: () => [['alto', '≥ 21,0 mA'], ['baixo', '≤ 3,6 mA']] },
      { r: 'Saída', par: 'saida', tipo: 'opc', op: () => [['4-20', '4…20 mA'], ['20-4', '20…4 mA']] },
      { r: 'Filtro', par: 'filtro', tipo: 'num', u: () => 's', dica: '0 a 100 s' },
      { r: 'Offset', par: 'offset', tipo: 'num', u: () => (un() === '°F' ? '°F' : 'K'), dica: '-9,9 a +9,9 K' },
      { r: 'TAG', par: 'tag', tipo: 'txt', max: 8 },
      { r: 'Descritor', par: 'descritor', tipo: 'txt', max: 16 },
    ] },
    id: { t: 'HART e identificação', itens: [
      { r: 'Endereço HART', par: 'endereco', tipo: 'num', u: () => '', dica: '0 = ponto a ponto · 1 a 15 = multidrop' },
      { r: 'Fabricante', val: () => E.tx.fabricante },
      { r: 'Modelo', val: () => E.tx.modelo },
      { r: 'Nº de série', val: () => E.tx.serie },
      { r: 'Revisão HART', val: () => String(E.tx.hartRev) },
    ] },
  };

  const menuAtual = () => MENU[h.pilha[h.pilha.length - 1]];
  const valorDe = (it) => {
    if (it.val) return it.val();
    if (!it.par) return '';
    const v = E.tx.p[it.par];
    if (it.tipo === 'opc') { const o = it.op().find((x) => String(x[0]) === String(v)); return o ? o[1] : String(v); }
    if (it.tipo === 'num') return `${String(v).replace('.', ',')} ${it.u ? it.u() : ''}`.trim();
    return v || '(vazio)';
  };

  // ---- Comunicação com o instrumento ---------------------------------------
  async function enviar(corpo, aoTerminar) {
    h.modo = 'msg'; h.msg = 'Enviando…'; h.aposMsg = null; desenhar();
    try {
      const r = await (await fetch('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'hart', ...corpo }) })).json();
      h.msg = r.ok ? (r.msg || 'Enviado. Aceito pelo dispositivo.') : 'RECUSADO:\n' + r.erro;
    } catch (e) { h.msg = 'Sem resposta do dispositivo'; }
    h.aposMsg = aoTerminar || null;
    desenhar();
  }
  function escrever(corpo) {
    // Regra de ouro do comissionamento: nunca alterar um transmissor com a malha em automático.
    if (!h.avisado) { h.pendente = corpo; h.modo = 'aviso'; desenhar(); return; }
    enviar(corpo);
  }

  // ---- Teclas ----------------------------------------------------------------
  function entrar() {
    if (!h.ligado) return;
    if (h.modo === 'aviso') { h.avisado = true; const c = h.pendente; h.pendente = null; enviar(c); return; }
    if (h.modo === 'msg') { h.modo = 'menu'; if (h.aposMsg) h.aposMsg(); desenhar(); return; }
    if (h.modo === 'editar') {
      const v = document.getElementById('hEntrada').value.trim();
      const it = h.item;
      if (it.cod) { if (it.cod === 'simular') escrever({ op: 'cmd', nome: 'simular', arg: v }); else escrever({ op: 'cmd', nome: it.cod, arg: v }); }
      else escrever({ op: 'escrever', param: it.par, valor: v });
      return;
    }
    if (h.modo === 'opcoes') { const o = h.item.op()[h.cursor]; h.cursor = h.cursorMenu; escrever({ op: 'escrever', param: h.item.par, valor: o[0] }); return; }
    const m = menuAtual();
    if (m.lista) return;
    const it = m.itens[h.cursor];
    if (it.ir) { h.pilha.push(it.ir); h.cursor = 0; }
    else if (it.cmd) { if (it.cmd === 'zerarMinMax') enviar({ op: 'cmd', nome: it.cmd }); else escrever({ op: 'cmd', nome: it.cmd, arg: it.arg }); return; }
    else if (it.cod) { h.item = it; h.modo = 'editar'; h.inicial = ''; }
    else if (it.par && it.tipo === 'opc') { h.item = it; h.modo = 'opcoes'; h.cursorMenu = h.cursor; h.cursor = Math.max(0, it.op().findIndex((x) => String(x[0]) === String(E.tx.p[it.par]))); }
    else if (it.par) { h.item = it; h.modo = 'editar'; h.inicial = String(E.tx.p[it.par]).replace('.', ','); }
    desenhar(true);
  }
  function voltar() {
    if (h.modo === 'aviso') { h.pendente = null; h.modo = 'menu'; }
    else if (h.modo === 'opcoes') { h.cursor = h.cursorMenu; h.modo = 'menu'; }
    else if (h.modo !== 'menu') h.modo = 'menu';
    else if (h.pilha.length > 1) { h.pilha.pop(); h.cursor = 0; }
    desenhar();
  }
  function mover(d) {
    if (h.modo === 'menu') { const m = menuAtual(); if (m.itens) h.cursor = (h.cursor + d + m.itens.length) % m.itens.length; }
    else if (h.modo === 'opcoes') { const k = h.item.op().length; h.cursor = (h.cursor + d + k) % k; }
    desenhar();
  }
  function digitar(c) {
    const el = document.getElementById('hEntrada'); if (!el) return;
    if (c === 'del') el.value = el.value.slice(0, -1);
    else if (c === '-') el.value = el.value.startsWith('-') ? el.value.slice(1) : '-' + el.value;
    else el.value += c;
  }

  // ---- Tela -------------------------------------------------------------------
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function desenhar(focar) {
    const tela = document.getElementById('hTela'); if (!tela || !E) return;
    const tx = E.tx;
    document.getElementById('hLed').className = 'led ' + (h.ligado ? (tx.s.hart ? 'ok' : 'erro') : '');
    document.getElementById('hLigar').textContent = h.ligado ? 'Desligar do laço' : 'Ligar no laço';
    document.getElementById('hLigar').classList.toggle('on', h.ligado);
    if (!h.ligado) { tela.innerHTML = `<div class="hcentro">Comunicador desligado.<br><br>Ligue as garras no laço<br>4…20 mA (bornes 1 e 2).</div>`; return; }
    if (!tx.s.hart) {
      const motivo = !tx.s.ligado ? 'Transmissor sem alimentação.' : tx.s.partida ? 'Transmissor inicializando…' : `Carga do laço: ${E.laco.r} Ω.<br>HART precisa de ≥ 250 Ω.`;
      tela.innerHTML = `<div class="hcentro"><b>Nenhum dispositivo<br>encontrado</b><br><br>${motivo}</div>`;
      return;
    }
    const cab = `<div class="hcab"><span>${esc(tx.p.tag || 'TMT182')}</span><span>${tx.bloqueado ? '🔒 ' : ''}HART ${tx.p.endereco}</span></div>`;
    if (h.modo === 'aviso') {
      tela.innerHTML = cab + `<div class="hcorpo"><b>ATENÇÃO</b><br>A alteração pode mudar a saída de corrente.<br><br>Passe a malha de controle para MANUAL antes de continuar.<br><br><span class="hdica">ENTER continua · ◀ cancela</span></div>`;
      return;
    }
    if (h.modo === 'msg') { tela.innerHTML = cab + `<div class="hcorpo">${esc(h.msg).replace(/\n/g, '<br>')}${h.msg === 'Enviando…' ? '' : '<br><br><span class="hdica">ENTER para continuar</span>'}</div>`; return; }
    if (h.modo === 'editar') {
      // não redesenha enquanto o usuário digita (perderia o texto)
      if (!focar && document.getElementById('hEntrada')) return;
      const it = h.item, lim = it.par === 'inicio' || it.par === 'fim' ? `Limites do sensor: ${tx.limites.min} a ${tx.limites.max} ${un()} · faixa mín. ${tx.limites.span}` : (it.dica || (it.max ? `até ${it.max} caracteres` : ''));
      tela.innerHTML = cab + `<div class="hcorpo"><b>${esc(it.r)}</b><br>${it.par ? 'Atual: ' + esc(valorDe(it)) : ''}<br><br><input id="hEntrada" autocomplete="off" ${it.tipo === 'txt' ? `maxlength="${it.max}"` : 'inputmode="decimal"'} value="${esc(h.inicial || '')}"><br><span class="hdica">${esc(lim)}<br>ENTER envia · ◀ cancela</span></div>`;
      const el = document.getElementById('hEntrada');
      el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') entrar(); if (ev.key === 'Escape') voltar(); });
      if (focar && matchMedia('(pointer: fine)').matches) { el.focus(); el.select(); }
      return;
    }
    if (h.modo === 'opcoes') {
      const ops = h.item.op();
      tela.innerHTML = cab + `<div class="htit">${esc(h.item.r)}</div>` + ops.map((o, i) => `<div class="hlin ${i === h.cursor ? 'sel' : ''}" data-i="${i}"><span>${String(o[0]) === String(tx.p[h.item.par]) ? '●' : '○'} ${esc(o[1])}</span></div>`).join('');
      return;
    }
    const m = menuAtual();
    if (m.lista) { tela.innerHTML = cab + `<div class="htit">${esc(m.t)}</div><div class="hcorpo">${m.lista().map((x) => '• ' + esc(x)).join('<br>')}</div>`; return; }
    tela.innerHTML = cab + `<div class="htit">${esc(m.t)}</div>` + m.itens.map((it, i) => `<div class="hlin ${i === h.cursor ? 'sel' : ''}" data-i="${i}"><span>${i + 1} ${esc(it.r)}${it.ir ? ' ▸' : ''}</span><span>${esc(valorDe(it))}</span></div>`).join('');
  }

  function iniciar(catalogo) {
    cat = catalogo;
    document.getElementById('hLigar').onclick = () => {
      h.ligado = !h.ligado; h.pilha = ['raiz']; h.cursor = 0; h.modo = 'menu'; h.avisado = false; desenhar();
      // avisa o servidor: ao ligar, o comunicador se identifica (comandos 0, 13 e 15) e passa a ler a PV todo segundo
      fetch('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'hart', op: 'ligar', on: h.ligado }) }).catch(() => {});
    };
    document.getElementById('hTela').addEventListener('pointerdown', (ev) => {
      const l = ev.target.closest('.hlin'); if (!l) return;
      h.cursor = +l.dataset.i; entrar();
    });
    document.getElementById('hTeclas').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const k = b.dataset.k;
      if (k === 'ok') entrar(); else if (k === 'volta') voltar(); else if (k === 'cima') mover(-1); else if (k === 'baixo') mover(1);
      else if (k === 'inicio') { h.pilha = ['raiz']; h.cursor = 0; h.modo = 'menu'; desenhar(); }
      else digitar(k);
    });
  }

  let sincronizado = false;
  return {
    iniciar,
    atualizar: (e) => { E = e; if (!sincronizado) { sincronizado = true; h.ligado = !!e.hart.ligado; } desenhar(); },   // página recarregada: segue o que o servidor diz
    estado: h,
  };
})();
