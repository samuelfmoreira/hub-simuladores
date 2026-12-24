// ============================================================================
//  app.js — Tela do simulador (navegador)
// ----------------------------------------------------------------------------
//  O servidor manda o estado completo 5 vezes por segundo (Server-Sent Events,
//  em /api/eventos). Aqui só desenhamos. Toda ação da tela vira um POST em
//  /api/acao — a física roda no servidor.
// ============================================================================

const $ = (id) => document.getElementById(id);
const n = (v, d = 1) => (v == null || !isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
const acao = (obj) => fetch('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) })
  .then((r) => r.json()).then((r) => { if (!r.ok) alert(r.erro); return r; }).catch(() => {});

let cat = null;          // catálogo (opções do código de pedido, mapa Modbus)
let E = null;            // último estado recebido
let hist = [];           // pontos do gráfico
const sujo = new Set();  // campos que o usuário está editando (não sobrescrever)

// ---------------------------------------------------------------------------
//  Inicialização
// ---------------------------------------------------------------------------
async function iniciar() {
  cat = await (await fetch('/api/catalogo')).json();
  hist = await (await fetch('/api/historico')).json();

  const opcoes = (sel, obj, texto) => { sel.innerHTML = Object.keys(obj).map((k) => `<option value="${k}">${k} · ${texto(obj[k])}</option>`).join(''); };
  opcoes($('sPesc'), cat.pescocos, (o) => o.desc);
  opcoes($('sPoco'), cat.pocos, (o) => `${o.T}; ${o.D1}; ${o.Df}; ${o.Q1}; ${o.Q2}`);
  opcoes($('sMat'), cat.materiais, (o) => o.desc);
  opcoes($('sCon'), cat.conexoes, (o) => o.desc);
  opcoes($('sSen'), cat.sensores, (o) => o.desc);

  montarTabelas();
  ligarEventos();
  Hart.iniciar(cat);
  Osc.iniciar();
  iniciarPaineis();
  iniciar3d();

  const es = new EventSource('/api/eventos');
  es.onmessage = (m) => {
    E = JSON.parse(m.data); E.sensorTipo = cat.sensores[E.cfg.sensor].tipo; E.sensorFios = cat.sensores[E.cfg.sensor].fios;
    desenhar();
    Hart.atualizar(E);
    Osc.atualizar(E);
    if (cena3dOk) window.Cena3D.atualizar(E);
    if (inst3dOk) window.Inst3D.atualizar(E);
    if (window.VRPC) window.VRPC.estado(E);                       // realidade virtual: caixa de interação e registro dos comandos do óculos
  };
  es.addEventListener('v', (m) => { if (window.VRPC) window.VRPC.poses(JSON.parse(m.data)); });   // poses dos óculos (espelho)
  es.onerror = () => { $('txtRede').textContent = 'servidor do simulador parado'; $('ledRede').className = 'led erro'; };
  window.addEventListener('resize', desenharGrafico);
}

// ---------------------------------------------------------------------------
//  Processo em 3D (processo3d.js é um módulo e carrega depois deste arquivo)
// ---------------------------------------------------------------------------
let cena3dOk = false;
function iniciar3d() {
  const ligar = () => {
    try {
      window.Cena3D.iniciar($('cena3d'));
      $('aviso3d').remove(); cena3dOk = true;
      const med = window.Cena3D.montarMedicao($('btMedir')); $('btMedir').onclick = () => { if ($('cena3d').hidden) modoProcesso('3d'); med.ligar(!med.ligado()); };
      if (E) window.Cena3D.atualizar(E);
    } catch (e) {
      // sem WebGL (driver de vídeo antigo, acesso remoto...): cai para o sinótico 2D
      $('aviso3d').textContent = 'Este navegador não conseguiu abrir o 3D (WebGL). Usando o sinótico 2D.';
      modoProcesso('2d');
    }
  };
  if (window.Cena3D) ligar(); else window.addEventListener('cena3d-pronta', ligar, { once: true });
  $('segModo').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) modoProcesso(b.dataset.modo); });
  $('segVista').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b && cena3dOk) { window.Cena3D.vista(b.dataset.vista); if (b.dataset.vista === 'tr66' && !$('chkCorte').checked) { /* dica: o corte mostra o poço dentro do tubo */ } } });
  $('chkCorte').onchange = (ev) => cena3dOk && window.Cena3D.corte(ev.target.checked);
  $('chkRotulos').onchange = (ev) => cena3dOk && window.Cena3D.rotulos(ev.target.checked);
  $('bTelaCheia').onclick = () => { const el = $('cena3d'); if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen(); };
}
function modoProcesso(modo) {
  document.querySelectorAll('#segModo button').forEach((b) => b.classList.toggle('on', b.dataset.modo === modo));
  $('cena3d').hidden = modo !== '3d'; $('bloco2d').hidden = modo !== '2d';
  for (const id of ['segVista', 'bTelaCheia']) $(id).style.display = modo === '3d' ? '' : 'none';
  $('chkCorte').parentElement.style.display = $('chkRotulos').parentElement.style.display = modo === '3d' ? '' : 'none';
}

// ---------------------------------------------------------------------------
//  Instrumento em 3D (só é criado quando o usuário pede: poupa a placa de vídeo)
// ---------------------------------------------------------------------------
let inst3dOk = false;
function modoInstrumento(modo) {
  document.querySelectorAll('#segInst button').forEach((b) => b.classList.toggle('on', b.dataset.inst === modo));
  const tres = modo === '3d';
  $('folha').hidden = tres; $('inst3d').hidden = !tres;
  $('optInst3d').hidden = !tres; $('optInst3d').style.display = tres ? 'inline-flex' : 'none';
  $('notaInst').textContent = tres
    ? 'Arraste para girar e role para aproximar. Corte mostra o furo, o inserto e o Pt100; Explodir separa tampa, transmissor, inserto, cabeçote, pescoço e poço.'
    : 'Esquerda: vista externa. Direita: corte, com o inserto Ø 6 mm e o Pt100 na ponta.';
  if (tres && !inst3dOk) {
    try { window.Inst3D.iniciar($('inst3d')); inst3dOk = true; if (E) window.Inst3D.atualizar(E); }
    catch (e) { modoInstrumento('2d'); return; }          // sem WebGL: fica no desenho 2D
  }
  if (!tres && E) desenharTR66($('folha'), E);            // o desenho só é refeito quando está à mostra
}

// ---------------------------------------------------------------------------
//  Painéis laterais: ocultar e mostrar (a escolha fica guardada no navegador)
// ---------------------------------------------------------------------------
function guardar(chave, valor) { try { localStorage.setItem('tr66.' + chave, valor); } catch (e) { /* navegação privada */ } }
function lembrar(chave) { try { return localStorage.getItem('tr66.' + chave); } catch (e) { return null; } }
function painel(lado, mostrar) {
  document.querySelector('main').classList.toggle('sem-' + lado, !mostrar);
  document.querySelector(`#segPaineis [data-painel="${lado}"]`).classList.toggle('on', mostrar);
  guardar('painel.' + lado, mostrar ? '1' : '0');
  // o gráfico e o osciloscópio são desenhados em canvas: precisam saber que a largura mudou
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}
function iniciarPaineis() {
  $('segPaineis').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) painel(b.dataset.painel, !b.classList.contains('on')); });
  document.querySelectorAll('[data-ocultar]').forEach((b) => { b.onclick = () => painel(b.dataset.ocultar, false); });
  for (const lado of ['esq', 'dir']) if (lembrar('painel.' + lado) === '0') painel(lado, false);
  $('segInst').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) modoInstrumento(b.dataset.inst); });
  $('chkInstCorte').onchange = (ev) => inst3dOk && window.Inst3D.corte(ev.target.checked);
  $('chkInstExpl').onchange = (ev) => inst3dOk && window.Inst3D.explodir(ev.target.checked);
  $('chkInstNomes').onchange = (ev) => inst3dOk && window.Inst3D.nomes(ev.target.checked);
  $('bInstCentro').onclick = () => inst3dOk && window.Inst3D.centralizar();
  const abrir = () => modoInstrumento('3d');              // o instrumento já abre em 3D
  if (window.Inst3D) abrir(); else window.addEventListener('inst3d-pronto', abrir, { once: true });
}

// ---------------------------------------------------------------------------
//  Eventos da tela
// ---------------------------------------------------------------------------
function ligarEventos() {
  // abas
  $('abas').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) abrirAba(b.dataset.aba); });
  // fonte de comando
  $('segFonte').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.fonte === 'demo') { acao({ tipo: 'ajusteRapido' }); abrirAba('cmd'); }
    else { acao({ tipo: 'fonte', valor: b.dataset.fonte }); abrirAba(b.dataset.fonte === 'clp' ? 'mb' : 'cmd'); painel('dir', true); }   // os comandos ficam no painel da direita
  });
  $('segAcel').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) acao({ tipo: 'acel', valor: +b.dataset.acel }); });

  // comando manual
  $('bBomba').onclick = () => acao({ tipo: 'manual', bomba: !E.manual.bomba });
  $('bQueim').onclick = () => acao({ tipo: 'manual', queimador: !E.manual.queimador });
  const pulso = (b, liga, desliga) => {           // botão momentâneo
    b.addEventListener('pointerdown', () => acao(liga));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => acao(desliga));
  };
  pulso($('bReset'), { tipo: 'manual', reset: true }, { tipo: 'manual', reset: false });
  $('rValvMan').oninput = (ev) => acao({ tipo: 'manual', valvula: +ev.target.value });

  // IHM do CLP virtual
  $('bDemoLiga').onclick = () => acao({ tipo: 'clpVirtual', ligar: !E.clp.ligar });
  $('bDemoAuto').onclick = () => acao({ tipo: 'clpVirtual', auto: !E.clp.auto });
  $('bDemoReset').onclick = () => acao({ tipo: 'clpVirtual', reset: true });
  for (const [id, chave] of [['iSP', 'sp'], ['iManual', 'manual'], ['iKc', 'kc'], ['iTi', 'ti'], ['iClpLrv', 'lrv'], ['iClpUrv', 'urv']]) {
    $(id).oninput = () => sujo.add(id);
    $(id).onchange = (ev) => { acao({ tipo: 'clpVirtual', [chave]: +ev.target.value }); sujo.delete(id); };
  }

  // painel de campo
  for (const [id, chave] of [['rVazao', 'vazaoDem'], ['rTent', 'tEntrada'], ['rGas', 'pGas'], ['rAmb', 'tAmb']]) {
    $(id).oninput = (ev) => acao({ tipo: 'campo', [chave]: +ev.target.value });
  }
  $('bApagar').onclick = () => acao({ tipo: 'campo', apagarChama: true });
  $('bReiniciar').onclick = () => { hist = []; acao({ tipo: 'reiniciar' }); };

  // Modbus
  for (const id of ['iHost', 'iPorta', 'iUnidade', 'iBaseE', 'iBaseL', 'iFc', 'iPeriodo']) $(id).addEventListener('input', () => sujo.add(id));
  $('bConectar').onclick = async () => {
    await acao({ tipo: 'conectar', host: $('iHost').value, porta: +$('iPorta').value, unidade: +$('iUnidade').value, baseEscrita: +$('iBaseE').value, baseLeitura: +$('iBaseL').value, fcLeitura: +$('iFc').value, periodoMs: +$('iPeriodo').value });
    ['iHost', 'iPorta', 'iUnidade', 'iBaseE', 'iBaseL', 'iFc', 'iPeriodo'].forEach((i) => sujo.delete(i));
  };
  $('bDesconectar').onclick = () => acao({ tipo: 'desconectar' });

  // configuração do TR66
  const cfgs = { sPesc: 'pescoco', sPoco: 'poco', sMat: 'material', sCon: 'conexao', sSen: 'sensor', iU: 'U', iD: 'tuboD', iH: 'bocalH' };
  for (const id in cfgs) {
    $(id).addEventListener('input', () => sujo.add(id));
    $(id).addEventListener('change', (ev) => { const v = ev.target.value; acao({ tipo: 'instrumento', [cfgs[id]]: ev.target.type === 'number' ? +v : v }); sujo.delete(id); });
  }

  // laço de corrente
  for (const [id, chave] of [['iUb', 'ub'], ['iRl', 'r']]) {
    $(id).addEventListener('input', () => sujo.add(id));
    $(id).addEventListener('change', (ev) => { acao({ tipo: 'laco', [chave]: +ev.target.value }); sujo.delete(id); });
  }

  // falhas
  document.querySelectorAll('[data-falha]').forEach((c) => { c.onchange = () => acao({ tipo: 'falha', [c.dataset.falha]: c.checked }); });
  $('iOhm').oninput = () => sujo.add('iOhm'); $('iOhm').onchange = (ev) => { acao({ tipo: 'falha', borneOhm: +ev.target.value }); sujo.delete('iOhm'); };
  $('iDeriva').oninput = () => sujo.add('iDeriva'); $('iDeriva').onchange = (ev) => { acao({ tipo: 'falha', derivaC: +ev.target.value }); sujo.delete('iDeriva'); };
}

function abrirAba(nome) {
  document.querySelectorAll('#abas button').forEach((b) => b.classList.toggle('on', b.dataset.aba === nome));
  document.querySelectorAll('.aba').forEach((a) => a.classList.toggle('on', a.id === 'aba-' + nome));
}

// só escreve num campo se o usuário não estiver mexendo nele
function por(id, valor) {
  const el = $(id);
  if (document.activeElement === el || sujo.has(id)) return;
  if (el.type === 'checkbox') el.checked = !!valor; else if (String(el.value) !== String(valor)) el.value = valor;
}

// ---------------------------------------------------------------------------
//  Tabelas do mapa Modbus
// ---------------------------------------------------------------------------
function montarTabelas() {
  const linha = (m, pre) => `<tr><td class="num" id="${pre}e${m.d}"></td><td><b>${m.nome}</b><small>${m.desc}${m.escala ? ' · ' + m.escala : ''}</small>${m.bits ? `<div class="bits">${m.bits.map((b) => `<span class="bit" id="${pre}b${b.b}" title="${b.desc}">${b.b} ${b.nome}</span>`).join('')}</div>` : ''}</td><td class="v" id="${pre}v${m.d}">—</td></tr>`;
  $('tabE').innerHTML = '<tr><th>End.</th><th>Variável</th><th style="text-align:right">Valor</th></tr>' + cat.mapaEntradas.map((m) => linha(m, 'E')).join('');
  $('tabS').innerHTML = '<tr><th>End.</th><th>Variável</th><th style="text-align:right">Valor</th></tr>' + cat.mapaSaidas.map((m) => linha(m, 'S')).join('');
  $('bitsCmd').innerHTML = cat.mapaSaidas[0].bits.map((b) => `<span class="bit" id="Cb${b.b}">${b.nome}</span>`).join('');
}

// ---------------------------------------------------------------------------
//  Desenho geral (chamado a cada estado recebido)
// ---------------------------------------------------------------------------
let quadro = 0, chaveDesenho = '';
function desenhar() {
  const e = E, p = e.proc, t = e.tr, r = e.rede;
  quadro++;

  // ---- barra superior ----
  document.querySelectorAll('#segFonte button').forEach((b) => b.classList.toggle('on', b.dataset.fonte === e.fonte));
  document.querySelectorAll('#segAcel button').forEach((b) => b.classList.toggle('on', +b.dataset.acel === e.acel));
  const s = Math.floor(e.tempo);
  $('txtTempo').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const led = $('ledRede'), txt = $('txtRede');
  if (e.fonte === 'manual') { led.className = 'led'; txt.textContent = 'sem CLP · comando manual'; }
  else if (e.fonte === 'ladder') { led.className = 'led ok'; txt.textContent = 'S7-1200 virtual (Ladder)'; }
  else if (r.conectado && !r.ultimoErro) { led.className = 'led ok'; txt.textContent = (e.fonte === 'demo' ? 'CLP virtual ' : 'CLP ') + `${r.alvo.host}:${r.alvo.porta}`; }
  else if (r.desejada) { led.className = r.erros ? 'led erro' : 'led aguarda'; txt.textContent = r.ultimoErro ? 'falha: ' + r.ultimoErro : 'conectando…'; }
  else { led.className = 'led'; txt.textContent = 'CLP desconectado'; }

  desenharSinotico(e);
  desenharMedicao(e);
  desenharComando(e);
  desenharModbus(e);
  desenharConfig(e);

  // O desenho em escala é pesado: refaz 2x por segundo, ou na hora se a configuração mudar.
  const chave = JSON.stringify([e.cfg, e.falhas, e.tx.p.conexao]);
  if (chave !== chaveDesenho || quadro % 3 === 0) {
    desenharTR66($('folha'), e);
    if (chave !== chaveDesenho) desenharLigacao(e);
    chaveDesenho = chave;
  }
  $('txtCodigo').textContent = e.codigo + ` · U = ${e.cfg.U} mm`;

  // gráfico
  if (e.ponto) {
    const ult = hist[hist.length - 1];
    if (ult && e.ponto.t < ult.t) hist = [];
    if (!ult || e.ponto.t > ult.t) { hist.push(e.ponto); if (hist.length > 900) hist.shift(); desenharGrafico(); }
  }
}

// ---------------------------------------------------------------------------
//  Sinótico
// ---------------------------------------------------------------------------
function desenharSinotico(e) {
  const p = e.proc, t = e.tr;
  const cE = corTemp(p.campo.tEntrada), cS = corTemp(p.tNoSensor), cF = corTemp(p.tForno);
  $('pEnt').setAttribute('stroke', cE);
  $('pSerp').setAttribute('stroke', corTemp((p.campo.tEntrada + p.tForno) / 2));
  $('pSai').setAttribute('stroke', cS);
  $('tEnt').textContent = n(p.campo.tEntrada) + ' °C';
  $('tForno').textContent = n(p.tForno) + ' °C';
  $('tForno').setAttribute('fill', cF);

  // escoamento: a velocidade do tracejado acompanha a vazão
  document.querySelectorAll('.fx').forEach((el) => {
    el.style.animationPlayState = p.vazao > 0.5 ? 'running' : 'paused';
    el.style.animationDuration = Math.min(4, 60 / Math.max(p.vazao, 15)).toFixed(2) + 's';
    el.style.opacity = p.vazao > 0.5 ? 1 : 0;
  });
  $('fxGas').style.opacity = p.chama || p.piloto ? 1 : 0;
  $('fxGas').style.animationDuration = (2.2 - 1.6 * (p.valvPos / 100)).toFixed(2) + 's';
  $('pGas').setAttribute('stroke', p.campo.pGas < 0.5 ? '#55626c' : '#c9b24a');

  $('rotor').setAttribute('fill', p.bombaLigada ? '#3ecf8e' : '#55626c');
  $('gRotor').classList.toggle('gira', p.bombaLigada);
  $('tVazao').textContent = n(p.vazao) + ' m³/h';
  $('tFsl').textContent = p.fsl && p.bombaLigada ? 'FSL · vazão baixa' : '';
  $('tGas').textContent = n(p.campo.pGas) + ' bar';

  $('vXV').setAttribute('fill', p.xvAberta ? '#3ecf8e' : '#55626c');
  $('vTV').setAttribute('fill', p.valvPos > 0.5 ? '#3ecf8e' : '#55626c');
  $('tValv').textContent = n(p.valvPos) + ' %';
  $('tValvCmd').textContent = 'pedido ' + n(p.cmd.valvula) + ' %';

  $('gChama').setAttribute('opacity', p.chama ? 1 : 0);
  $('gChama').setAttribute('transform', p.chama ? `translate(450 432) scale(${0.55 + 0.6 * p.valvPos / 100}) translate(-450 -432)` : '');
  $('gPiloto').setAttribute('opacity', p.piloto ? 1 : 0);
  $('fornoBrilho').setAttribute('opacity', p.chama ? 0.25 + 0.6 * (p.potencia / 14000) : 0);
  $('fumaca').setAttribute('opacity', p.chama ? 0.6 : 0);
  $('tPot').textContent = n(p.potencia / 1000) + ' MW';
  $('cBE').setAttribute('stroke', p.chama ? '#f2a93b' : '#dbe4ea');
  $('cBE').setAttribute('fill', p.chama ? '#3a2a10' : '#151d23');
  $('cTshh').setAttribute('stroke', p.tshh || p.trip === 2 ? '#ff5a4f' : '#dbe4ea');

  // TT-101
  $('tMed').textContent = t.pv == null ? 'FALHA' : n(t.pv) + ' ' + t.pvUnidade;
  $('tMed').setAttribute('fill', t.falhaSinal ? '#ff5a4f' : '#f2a93b');
  $('cTT').setAttribute('stroke', t.falhaSinal ? '#ff5a4f' : '#f2a93b');
  $('tReal').textContent = 'real ' + n(p.tNoSensor) + ' °C';
  $('tmA').textContent = n(t.mA, 3) + ' mA';
  $('tmA').setAttribute('fill', t.falhaSinal ? '#ff5a4f' : '#dbe4ea');
  $('tPct').textContent = t.falhaSinal ? 'fora de 3,8…20,5 mA' : n(t.pct) + ' % da faixa';
  $('tSP').textContent = p.cmd.sp > 0 ? 'setpoint do CLP: ' + n(p.cmd.sp) + ' °C' : '';

  // BMS
  const cores = ['#dbe4ea', '#4aa8ff', '#f2a93b', '#3ecf8e', '#ff5a4f'];
  let est = p.bmsNome;
  if (p.bms === 1) est += ` · ${Math.max(0, Math.ceil(cat.processo.tPurga - p.bmsTempo))} s`;
  $('tBms').textContent = est;
  $('tBms').setAttribute('fill', cores[p.bms]);
  $('tTrip').textContent = p.bms === 4 ? 'Causa: ' + p.tripNome : (p.trip ? 'Último trip: ' + p.tripNome : '');
  const pm = p.permissivos;
  for (const [id, ok] of [['pmBomba', pm.bomba], ['pmVazao', pm.vazao], ['pmGas', pm.gas], ['pmTemp', pm.temperatura]]) $(id).setAttribute('fill', ok ? '#3ecf8e' : '#ff5a4f');
  $('gSirene').setAttribute('opacity', p.cmd.sirene ? 1 : 0.25);
  $('gSirene').classList.toggle('sirene', p.cmd.sirene);
}

// ---------------------------------------------------------------------------
//  Cadeia de medição
// ---------------------------------------------------------------------------
function desenharMedicao(e) {
  const t = e.tr, p = e.proc, sen = cat.sensores[e.cfg.sensor];
  $('avisos').innerHTML = t.avisos.map((a) => `<div class="aviso ${a.n}">${a.t}</div>`).join('');
  $('mFluido').textContent = n(t.tFluido, 2) + ' °C';
  $('mVel').textContent = `${n(p.velocidade, 2)} m/s (${n(t.vMax, 0)})`;
  $('mMorto').textContent = p.tempoMorto == null ? 'sem vazão' : n(p.tempoMorto) + ' s';
  $('mPoco').textContent = n(t.tPoco, 2) + ' °C';
  $('mElem').textContent = n(t.tElemento, 2) + ' °C';
  $('mT5090').textContent = `${t.t50} s / ${t.t90} s`;
  $('mCond').textContent = n(t.erroConducao, 2) + ' °C';
  $('mSensor').textContent = `${sen.tipo} · ${sen.fios} fios · classe ${sen.classe} · lido a ${e.tx.p.conexao} fios`;
  $('mR').textContent = t.rMedida == null ? 'aberto' : n(t.rMedida, 3) + ' Ω';
  $('mTol').textContent = '± ' + n(t.tolerancia, 2) + ' °C';
  $('mFaixa').textContent = `${e.tx.p.inicio} … ${e.tx.p.fim} ${e.tx.s.unidade}${e.tx.p.saida === '20-4' ? ' · invertida' : ''}`;
  $('mmA').textContent = n(t.mA, 3) + ' mA';
  $('mmA').style.color = t.falhaSinal ? 'var(--vermelho)' : 'var(--texto)';
  $('mTmed').textContent = !e.tx.s.ligado ? 'desligado' : t.pv == null ? 'sensor em falha' : n(t.pv, 2) + ' ' + t.pvUnidade;
  $('mCursor').style.left = Math.max(0, Math.min(100, ((t.mA - 3.2) / (21.8 - 3.2)) * 100)) + '%';
  $('mErro').textContent = t.tMedida == null ? '—' : (t.tMedida - t.tFluido >= 0 ? '+' : '') + n(t.tMedida - t.tFluido, 2) + ' °C';
  $('mCab').textContent = n(t.tCabecote, 0) + ' °C de 85 °C';
  $('mCab').style.color = t.tCabecote > 85 ? 'var(--vermelho)' : '';
}

// ---------------------------------------------------------------------------
//  Comando
// ---------------------------------------------------------------------------
function desenharComando(e) {
  const p = e.proc;
  $('cmdManual').hidden = e.fonte !== 'manual';
  $('cmdDemo').hidden = e.fonte !== 'demo';
  $('cmdClp').hidden = e.fonte !== 'clp' && e.fonte !== 'ladder'; $('notaCmdClp').hidden = e.fonte === 'ladder';
  $('bBomba').classList.toggle('on', e.manual.bomba);
  $('bQueim').classList.toggle('on', e.manual.queimador);
  por('rValvMan', e.manual.valvula); $('vValvMan').textContent = n(e.manual.valvula, 0) + ' %';
  // diz em que passo a partida está e, se travou, o que falta
  const pm = p.permissivos, falta = [];
  if (!pm.bomba) falta.push('ligar a bomba P-101'); else if (!pm.vazao) falta.push('a vazão passar de 25 m³/h');
  if (!pm.gas) falta.push('pressão do gás acima de 0,5 bar'); if (!pm.temperatura) falta.push('o forno esfriar abaixo de 390 °C');
  let msg, tipo = 'info';
  if (p.bms === 4) { msg = `TRIP — ${p.tripNome}. Solte o botão Queimador e aperte Reset do trip.`; tipo = 'falha'; }
  else if (p.bms === 1) msg = `Purga da câmara: faltam ${Math.max(0, Math.ceil(cat.processo.tPurga - p.bmsTempo))} s para a ignição.`;
  else if (p.bms === 2) msg = 'Ignição: acendendo o piloto…';
  else if (p.bms === 3) msg = p.valvPos < 1 && e.manual.valvula < 1 ? 'Chama acesa no fogo mínimo. Abra a válvula TV-101 para aquecer.' : `Chama acesa · ${n(p.potencia / 1000)} MW.`;
  else if (e.manual.queimador && falta.length) { msg = 'Queimador pedido, mas ainda falta: ' + falta.join(' e ') + '.'; tipo = ''; }
  else msg = e.manual.bomba ? 'Bomba ligada. Agora clique em Queimador.' : 'Forno parado. Comece ligando a bomba.';
  $('manEstado').className = 'aviso ' + tipo; $('manEstado').textContent = msg;

  const c = e.clp;
  $('bDemoLiga').classList.toggle('on', c.ligar); $('bDemoLiga').textContent = c.ligar ? 'Forno ligado' : 'Ligar forno';
  $('bDemoAuto').classList.toggle('on', c.auto); $('bDemoAuto').textContent = c.auto ? 'Automático' : 'Manual';
  por('iSP', c.sp); por('iManual', c.manual); por('iKc', c.kc); por('iTi', c.ti); por('iClpLrv', c.lrv); por('iClpUrv', c.urv);
  $('dPV').textContent = c.falhaTT ? 'falha do transmissor' : n(c.pv) + ' °C';
  $('dOut').textContent = n(c.saida) + ' %';
  $('dAlarme').innerHTML = c.alarme ? `<div class="aviso falha" style="margin-top:8px">${c.alarme}</div>` : '';

  cat.mapaSaidas[0].bits.forEach((b) => $('Cb' + b.b).classList.toggle('on', !!((e.rede.regsLidos[0] || 0) & (1 << b.b))));
  $('cValv').textContent = n(p.cmd.valvula) + ' %';
  $('cSP').textContent = p.cmd.sp > 0 ? n(p.cmd.sp) + ' °C' : '—';

  por('rVazao', p.campo.vazaoDem); $('vVazao').textContent = n(p.campo.vazaoDem, 0) + ' m³/h';
  por('rTent', p.campo.tEntrada); $('vTent').textContent = n(p.campo.tEntrada, 0) + ' °C';
  por('rGas', p.campo.pGas); $('vGas').textContent = n(p.campo.pGas) + ' bar';
  por('rAmb', p.campo.tAmb); $('vAmb').textContent = n(p.campo.tAmb, 0) + ' °C';
}

// ---------------------------------------------------------------------------
//  Modbus
// ---------------------------------------------------------------------------
function desenharModbus(e) {
  const r = e.rede, m = r.cfg, real = e.fonte === 'clp';
  $('mbResumo').innerHTML = e.fonte === 'manual'
    ? 'Modo manual: nada é trocado por Modbus. Escolha <b>CLP real</b> para conectar no seu CLP, ou <b>Ajuste rápido</b> para a demonstração.'
    : e.fonte === 'ladder'
      ? 'O S7-1200 virtual está no comando: nada é trocado por Modbus. Escolha <b>CLP real</b> para conectar no seu CLP.'
    : e.fonte === 'demo'
      ? `Demonstração: o simulador está conectado ao CLP virtual em ${m.host}:${m.porta}, por Modbus TCP de verdade.`   /* [HUB] endereço real */
      : 'O simulador é o <b>cliente</b> (mestre). Configure o CLP como <b>servidor Modbus TCP</b> e informe o IP dele.';
  por('iHost', m.host); por('iPorta', m.porta); por('iUnidade', m.unidade); por('iBaseE', m.baseEscrita); por('iBaseL', m.baseLeitura); por('iFc', m.fcLeitura); por('iPeriodo', m.periodoMs);
  document.querySelectorAll('#mbForm input, #mbForm select').forEach((el) => { el.disabled = !real; });
  $('bConectar').disabled = !real; $('bDesconectar').disabled = !real || !r.desejada;
  $('mbCont').textContent = `${r.ok} / ${r.erros}`;
  $('mbCiclo').textContent = r.conectado ? (r.cicloMs < 1 ? '< 1 ms' : r.cicloMs + ' ms') : '—';
  $('mbErro').innerHTML = r.ultimoErro && e.fonte !== 'manual' ? `<div class="aviso falha" style="margin-top:8px">${r.ultimoErro}</div>`
    : r.aviso && r.conectado && e.fonte !== 'manual' ? `<div class="aviso" style="margin-top:8px">${r.aviso}</div>` : '';   // [HUB] endereços opcionais
  $('rotLeitura').textContent = `(lê · FC 0${m.fcLeitura})`;

  const vivo = r.conectado && e.fonte !== 'manual';
  // endereço de protocolo (base 0) · número de catálogo · (contando a partir de 1)
  const ender = (a, prefixo) => `${a}<small>${prefixo}${String(a + 1).padStart(4, '0')} (${a + 1})</small>`;
  cat.mapaEntradas.forEach((x) => {
    $('Ee' + x.d).innerHTML = ender(m.baseEscrita + x.d, '4');
    const v = r.regsEscritos[x.d];
    $('Ev' + x.d).textContent = vivo && v !== undefined ? (x.d === 1 && v > 32767 ? v - 65536 : v) : '—';
    if (x.bits) x.bits.forEach((b) => $('Eb' + b.b).classList.toggle('on', vivo && !!(v & (1 << b.b))));
  });
  cat.mapaSaidas.forEach((x) => {
    $('Se' + x.d).innerHTML = ender(m.baseLeitura + x.d, m.fcLeitura === 3 ? '4' : '3');
    const v = r.regsLidos[x.d];
    $('Sv' + x.d).textContent = vivo && v !== undefined ? v : '—';
    if (x.bits) x.bits.forEach((b) => $('Sb' + b.b).classList.toggle('on', vivo && !!(v & (1 << b.b))));
  });
}

// ---------------------------------------------------------------------------
//  Configuração do TR66 e falhas
// ---------------------------------------------------------------------------
function desenharConfig(e) {
  const c = e.cfg;
  por('sPesc', c.pescoco); por('sPoco', c.poco); por('sMat', c.material); por('sCon', c.conexao); por('sSen', c.sensor);
  por('iU', c.U); por('iD', c.tuboD); por('iH', c.bocalH);
  por('iUb', e.laco.ub); por('iRl', e.laco.r);
  $('lUb').textContent = e.tx.s.ligado ? n(e.tx.s.uBornes, 1) + ' V' : 'desligado';
  $('lUb').style.color = e.tx.s.ligado ? '' : 'var(--vermelho)';
  $('lImax').textContent = n(Math.min(23, e.tx.s.iMax), 1) + ' mA';
  $('lImax').style.color = e.tx.s.iMax < 21.6 ? 'var(--ambar)' : '';
  document.querySelectorAll('[data-falha]').forEach((el) => { if (document.activeElement !== el) el.checked = !!e.falhas[el.dataset.falha]; });
  por('iOhm', e.falhas.borneOhm); por('iDeriva', e.falhas.derivaC);
}

// ---------------------------------------------------------------------------
//  Diagrama de ligação (pág. 12 do datasheet): transmissor de cabeçote TMT18x
//    bornes 1 (+) e 2 (−): alimentação e saída 4...20 mA
//    bornes 5 e 6: fios vermelhos do Pt100 · bornes 3 (e 4): fios brancos
// ---------------------------------------------------------------------------
function desenharLigacao(e) {
  const fios = cat.sensores[e.cfg.sensor].fios, f = e.falhas, lido = e.tx.p.conexao;
  const cx = 178, cy = 106, R = 60, rb = 44;
  const borne = (ang) => [cx + rb * Math.cos((ang * Math.PI) / 180), cy - rb * Math.sin((ang * Math.PI) / 180)];
  const B = { 6: borne(125), 5: borne(160), 4: borne(200), 3: borne(235), 1: borne(28), 2: borne(-28) };
  const tinta = '#20262b', verm = '#c0392b', bran = '#8d969b';
  let s = `<svg viewBox="0 0 356 212" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif">`;
  // Pt100
  s += `<rect x="30" y="82" width="16" height="48" fill="#fff" stroke="${tinta}" stroke-width="1.4"/><line x1="22" y1="136" x2="54" y2="76" stroke="${tinta}" stroke-width="1.2"/><text x="12" y="110" font-size="12" fill="${tinta}">ϑ</text><text x="10" y="150" font-size="10" fill="${tinta}">Pt100</text>`;
  // fios vermelhos (5 e 6) saem do topo; brancos (3 e 4) saem da base
  s += `<path d="M38 82 V38 H${B[6][0] - 22} L${B[6][0]} ${B[6][1]}" fill="none" stroke="${verm}" stroke-width="2"/>`;
  s += `<path d="M38 60 H76 L${B[5][0]} ${B[5][1]}" fill="none" stroke="${verm}" stroke-width="2"/>`;
  s += `<path d="M38 130 V174 H${B[3][0] - 16} L${B[3][0]} ${B[3][1]}" fill="none" stroke="${bran}" stroke-width="2"/>`;
  if (fios === 4) s += `<path d="M38 156 H74 L${B[4][0]} ${B[4][1]}" fill="none" stroke="${bran}" stroke-width="2"/>`;
  s += `<text x="58" y="33" font-size="9.5" fill="${verm}">vermelho</text><text x="58" y="186" font-size="9.5" fill="#5d666c">branco</text>`;
  // corpo do transmissor
  s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#e3e6e8" fill-opacity=".92" stroke="${tinta}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="9" fill="#f4f1ea" stroke="${tinta}" stroke-width="1.2"/>`;
  s += `<text x="${cx}" y="16" font-size="10" text-anchor="middle" fill="${tinta}" font-weight="700">Transmissor iTEMP TMT182 · vista de cima</text>`;
  for (const k of [6, 5, 4, 3, 1, 2]) {
    const usado = k !== 4 || fios === 4;
    const [x, y] = B[k];
    s += `<circle cx="${x}" cy="${y}" r="8" fill="${usado ? '#c9ced2' : '#eceeef'}" stroke="${tinta}" stroke-width="1.1"/><line x1="${x - 5}" y1="${y + 4}" x2="${x + 5}" y2="${y - 4}" stroke="${tinta}" stroke-width="1.1"/>`;
    const dx = ((x - cx) / rb) * 15, dy = ((y - cy) / rb) * 15;      // número do borne, voltado para o centro
    s += `<text x="${x - dx}" y="${y - dy + 3.5}" font-size="10" text-anchor="middle" font-weight="700" fill="${tinta}">${k}</text>`;
  }
  // laço 4...20 mA
  s += `<path d="M${B[1][0]} ${B[1][1]} H300" fill="none" stroke="${tinta}" stroke-width="1.8"/><path d="M${B[2][0]} ${B[2][1]} H300" fill="none" stroke="${tinta}" stroke-width="1.8"/>`;
  s += `<text x="252" y="${B[1][1] - 6}" font-size="12" font-weight="700" fill="${tinta}">+</text><text x="252" y="${B[2][1] + 14}" font-size="13" font-weight="700" fill="${tinta}">−</text>`;
  s += `<rect x="300" y="62" width="48" height="88" rx="4" fill="#fff" stroke="${tinta}" stroke-width="1.3"/><text x="324" y="82" font-size="9" text-anchor="middle" fill="${tinta}" font-weight="700">RN221N</text><text x="324" y="94" font-size="8.5" text-anchor="middle" fill="${tinta}">24 V DC</text><circle cx="324" cy="114" r="10" fill="none" stroke="${tinta}" stroke-width="1.2"/><text x="324" y="117.5" font-size="8.5" text-anchor="middle" fill="${tinta}">mA</text><text x="324" y="142" font-size="8.5" text-anchor="middle" fill="${tinta}">→ CLP</text>`;
  s += `<text x="178" y="204" font-size="9.5" text-anchor="middle" fill="${lido > fios ? '#d93025' : tinta}">Inserto com ${fios} fios · transmissor configurado para ${lido} fios${lido > fios ? ' (borne 4 vazio!)' : ''}</text>`;
  // marcações de falha
  const xis = (x, y) => `<path d="M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}" stroke="#d93025" stroke-width="3"/>`;
  if (f.ruptura) s += xis(38, 106);
  if (f.curto) s += `<path d="M58 60 V${fios === 4 ? 156 : 174}" stroke="#d93025" stroke-width="3"/><text x="62" y="120" font-size="9" fill="#d93025" font-weight="700">curto</text>`;
  if (f.loop) s += xis(276, B[1][1]);
  if (f.borne) s += `<circle cx="${B[3][0]}" cy="${B[3][1]}" r="11" fill="none" stroke="#d93025" stroke-width="2.5"/><text x="${B[3][0] + 15}" y="${B[3][1] + 5}" font-size="9.5" fill="#d93025" font-weight="700">+${n(f.borneOhm)} Ω</text>`;
  s += '</svg>';
  $('ligacao').innerHTML = s;
}

// ---------------------------------------------------------------------------
//  Gráfico de tendência (canvas)
// ---------------------------------------------------------------------------
function desenharGrafico() {
  const cv = $('grafico'); if (!cv || !cv.clientWidth) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const mE = 44, mD = 40, mT = 8, mB = 22, w = W - mE - mD, h = H - mT - mB;
  const dados = hist.slice(-600);                    // últimos 10 min de processo
  let tMin = Infinity, tMax = -Infinity;
  for (const d of dados) for (const v of [d.real, d.med, d.sp]) if (v != null) { tMin = Math.min(tMin, v); tMax = Math.max(tMax, v); }
  if (!isFinite(tMin)) { tMin = 0; tMax = 100; }
  tMin = Math.floor((tMin - 10) / 20) * 20; tMax = Math.ceil((tMax + 10) / 20) * 20;
  const t0 = dados.length ? dados[0].t : 0, t1 = Math.max(t0 + 120, dados.length ? dados[dados.length - 1].t : 120);
  const X = (t) => mE + ((t - t0) / (t1 - t0)) * w;
  const Y = (v) => mT + h - ((v - tMin) / (tMax - tMin)) * h;
  const Yp = (v) => mT + h - (v / 100) * h;

  g.font = '11px ui-monospace, Consolas, monospace'; g.lineWidth = 1;
  g.strokeStyle = '#233039'; g.fillStyle = '#8a9aa6'; g.textAlign = 'right'; g.textBaseline = 'middle';
  const passo = (tMax - tMin) / 4;
  for (let i = 0; i <= 4; i++) {
    const v = tMin + i * passo, y = Y(v);
    g.beginPath(); g.moveTo(mE, y); g.lineTo(mE + w, y); g.stroke();
    g.fillStyle = '#8a9aa6'; g.textAlign = 'right'; g.fillText(v.toFixed(0) + '°', mE - 6, y);
    g.fillStyle = '#4aa8ff'; g.textAlign = 'left'; g.fillText((i * 25) + '%', mE + w + 6, y);
  }
  g.fillStyle = '#8a9aa6'; g.textAlign = 'center'; g.textBaseline = 'top';
  // intervalo entre rótulos de tempo: o menor que deixa pelo menos 56 px entre eles
  const dtx = [30, 60, 120, 300].find((d) => (d / (t1 - t0)) * w >= 56) || 300;
  for (let t = Math.ceil(t0 / dtx) * dtx; t <= t1; t += dtx) g.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, X(t), mT + h + 5);

  const linha = (chave, cor, largura, fy, tracejado) => {
    g.beginPath(); g.strokeStyle = cor; g.lineWidth = largura; g.setLineDash(tracejado || []);
    let solto = true;
    for (const d of dados) { const v = d[chave]; if (v == null) { solto = true; continue; } const x = X(d.t), y = fy(v); if (solto) g.moveTo(x, y); else g.lineTo(x, y); solto = false; }
    g.stroke(); g.setLineDash([]);
  };
  linha('valv', '#4aa8ff', 1.3, Yp);
  linha('sp', '#3ecf8e', 1.3, Y, [6, 4]);
  linha('real', '#ff7a59', 1.8, Y);
  linha('med', '#f2a93b', 2.2, Y);
}

iniciar();
