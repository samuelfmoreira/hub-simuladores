// Tela do simulador SZ-V32N: estado ao vivo (SSE), display do aparelho, SZ-V Configurator, célula 3D, fiação, rede e missões.
import { criarDisplay } from './display.js';
import { criarConfigurator } from './configurator.js';
import { criarProcesso3D } from './processo3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)
const SZV = window.SZV, ERR = window.SZV_ERROS.E;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let S = null, cfgSZV = null, versaoCfg = -1, versaoHist = -1;
const hist = { det: [], erros: [], fotos: {} };
const vistos = new Set();

async function cmd(c) {
  try { const r = await fetch('/api/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); return await r.json(); }
  catch (e) { return { ok: false, erro: 'Sem comunicação com o simulador.' }; }
}
async function carregarCfg() { const r = await (await fetch('/api/config')).json(); cfgSZV = r.cfg; versaoCfg = r.versao; p3d.atualizar(S, cfgSZV); renderFiacao(); }
async function carregarHist() {
  const r = await (await fetch('/api/historico')).json(); hist.det = r.det; hist.erros = r.erros; versaoHist = r.versao;
  for (const h of hist.det) if (h.tipo === 'prot' && !vistos.has(h.id)) { vistos.add(h.id); if (Date.now() - new Date(h.data).getTime() < 4000) tirarFoto(h.id); }
}
function tirarFoto(id) {                    // a "foto" da câmera do SZ-V no momento da detecção (7-2)
  const img = p3d.foto(); if (!img) return;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
  hist.fotos[id] = c; cz.fotoNova(id, c);
}

// ------------------------------------------------------------------ display do aparelho
const lcd = $('#lcd');
const display = criarDisplay({
  canvas: lcd, enviar: (c) => { if (c.c === 'historico') carregarHist(); else cmd(c); },
  getCfg: () => cfgSZV, getHist: () => hist, camera: (o) => p3d && p3d.cameraSZV(o), aoMudar: () => {},
});
document.querySelectorAll('[data-k]').forEach((b) => {
  const k = b.dataset.k === 'back' ? 'back' : Number(b.dataset.k);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* */ } b.classList.add('apertada'); display.tecla(k, true); });
  const sobe = () => { b.classList.remove('apertada'); display.tecla(k, false); };
  b.addEventListener('pointerup', sobe); b.addEventListener('pointercancel', sobe);
});
const LEDS = [['ossd', 'OSSD'], ['scom', 'S-COM'], ['inter', 'INTERLOCK'], ['com', 'COM'], ['wa', 'WARNING A'], ['wb', 'WARNING B'], ['mut', 'MUTING'], ['link', 'LINK']];
$('#apLeds').innerHTML = LEDS.map(([id, r]) => `<i id="led-${id}" data-r="${r}" title="${r}"></i>`).join('');

// ------------------------------------------------------------------ 3D
const p3d = criarProcesso3D($('#cena3d'), {
  aoComando: (c) => cmd(c), aoClicarDisplay: () => { abrirAba('szv'); p3d.vista('display'); }, displayCanvas: lcd,
  // teclas do SZ-V no 3D: a mesma função das teclas da tela 2D (apertar e soltar; segurar 1 e 4 por 3 s trava o teclado)
  aoTecla: (k, v) => { display.tecla(k, v); const b = document.querySelector(`[data-k="${k}"]`); if (b) b.classList.toggle('apertada', v); },
});
document.querySelectorAll('[data-vista]').forEach((b) => { b.onclick = () => { vr.sairDoEspelho(); p3d.vista(b.dataset.vista); }; });
$('#btAndar').onclick = () => { vr.sairDoEspelho(); p3d.andar(); };   // liga ou desliga o passeio em primeira pessoa

// ------------------------------------------------------------------ realidade virtual: janela do QR Code e espelho do óculos
// Quem entra de óculos "como pessoa" é detectado pelo SZ-V (o servidor põe as pernas dela no mundo do laser). A escolha pessoa / só câmera
// é feita aqui, antes de escanear, e vai dentro do QR Code. "Pessoa" é o normal e não acrescenta nada ao endereço (QR Code mais simples de ler
// de longe); "só câmera" acrescenta &pessoa=0.
let vrPessoa = true; try { if (localStorage.getItem('szv-vr-pessoa') === '0') vrPessoa = false; } catch (_) { /* */ }
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'szvPC' }),
  cena: p3d, chave: 'szv',
  extraUrl: () => (vrPessoa ? '' : '&pessoa=0'),
  resumo: (p) => [p.pessoa ? 'como pessoa: o SZ-V enxerga' : p.p && p.p[1] >= 2.2 ? 'do alto: o SZ-V não enxerga' : 'só câmera', p.botao && window.SZV_COLISAO.BOTOEIRAS[p.botao] ? 'mirando ' + window.SZV_COLISAO.BOTOEIRAS[p.botao].nome + ' na coluna' : ''],
}); ligarMesaVR();
document.querySelectorAll('input[name=vrQuem]').forEach((r) => { r.checked = (r.value === '1') === vrPessoa; r.onchange = () => { if (!r.checked) return; vrPessoa = r.value === '1'; try { localStorage.setItem('szv-vr-pessoa', vrPessoa ? '1' : '0'); } catch (_) { /* */ } vr.atualizar(); }; });

// ------------------------------------------------------------------ SZ-V Configurator (janela flutuante)
const cz = criarConfigurator({ host: $('#cfgHost'), cmd, getS: () => S, camera: (o) => p3d.cameraSZV(o) });
janela($('#winCfg'), 'szv-win-cfg');
janela($('#winGuia'), 'szv-win-guia');
$('#btConfigurator').onclick = () => { const w = $('#winCfg'); w.hidden = false; w.classList.remove('min'); cz.abrir(); };
$('#btGuia').onclick = () => { $('#winGuia').hidden = false; };

// ------------------------------------------------------------------ botões rápidos (atalhos do professor)
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
$('#btPreCfg').onclick = async () => {
  const b = $('#btPreCfg'), txt = b.textContent; $('#winCfg').hidden = true;
  b.disabled = true; b.textContent = '⏳ Configurando…';
  const r = await cmd({ c: 'rapido', op: 'preconfigurar' });
  if (!r.ok) alert(r.erro || 'Não foi possível pré-configurar o SZ-V.');
  else {
    // o scanner fica em Interlock / Reset Ready (se ainda estava partindo, leva até 8 s); a partida da célula é do operador
    abrirAba('celula'); p3d.vista('celula'); b.textContent = '⏳ Aguardando o SZ-V…';
    const t0 = Date.now(); while (Date.now() - t0 < 12000 && !(S && S.resetReady)) await espera(300);
  }
  b.textContent = txt; b.disabled = false;
};
$('#btZerar').onclick = async () => {
  if (!confirm('Zerar tudo?\n\nO SZ-V volta ao estado de fábrica (sem configuração, senha 1111, históricos vazios), a célula para e o corpo de prova e o carrinho são guardados. O scanner reinicia (cerca de 8 s).')) return;
  $('#winCfg').hidden = true; hist.det = []; hist.erros = []; hist.fotos = {}; vistos.clear();
  const r = await cmd({ c: 'rapido', op: 'zerar' });
  if (!r.ok) alert(r.erro || 'Não foi possível zerar o simulador.');
  abrirAba('szv'); p3d.vista('geral');
};

// ------------------------------------------------------------------ ocultar o painel da esquerda (a escolha fica lembrada)
function painelLado(ocultar) {
  document.body.classList.toggle('sem-lado', ocultar); $('#btMostrarLado').hidden = !ocultar;
  try { localStorage.setItem('szv-sem-lado', ocultar ? '1' : '0'); } catch (_) { /* */ }
  window.dispatchEvent(new Event('resize'));
}
$('#btOcultarLado').onclick = () => painelLado(true);
$('#btMostrarLado').onclick = () => painelLado(false);
try { if (localStorage.getItem('szv-sem-lado') === '1') painelLado(true); } catch (_) { /* */ }
function janela(w, chave) {
  const barra = w.querySelector('.fw-barra'), grip = w.querySelector('.fw-grip');
  try { const g = JSON.parse(localStorage.getItem(chave) || 'null'); if (g) Object.assign(w.style, g); } catch (_) { /* */ }
  const guardar = () => { try { localStorage.setItem(chave, JSON.stringify({ left: w.style.left, top: w.style.top, width: w.style.width, height: w.style.height })); } catch (_) { /* */ } };
  let arr = null;
  barra.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || w.classList.contains('max')) return; arr = { x: e.clientX, y: e.clientY, l: w.offsetLeft, t: w.offsetTop }; try { barra.setPointerCapture(e.pointerId); } catch (_) { /* */ } });
  barra.addEventListener('pointermove', (e) => { if (!arr) return; w.style.left = Math.max(-w.offsetWidth + 120, Math.min(innerWidth - 80, arr.l + e.clientX - arr.x)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 30, arr.t + e.clientY - arr.y)) + 'px'; });
  barra.addEventListener('pointerup', () => { if (arr) guardar(); arr = null; });
  let rs = null;
  grip.addEventListener('pointerdown', (e) => { rs = { x: e.clientX, y: e.clientY, w: w.offsetWidth, h: w.offsetHeight }; w.querySelector('.fw-corpo').style.pointerEvents = 'none'; try { grip.setPointerCapture(e.pointerId); } catch (_) { /* */ } });
  grip.addEventListener('pointermove', (e) => { if (!rs) return; w.style.width = Math.max(640, Math.min(innerWidth - w.offsetLeft, rs.w + e.clientX - rs.x)) + 'px'; w.style.height = Math.max(420, Math.min(innerHeight - w.offsetTop, rs.h + e.clientY - rs.y)) + 'px'; });
  grip.addEventListener('pointerup', () => { if (rs) guardar(); rs = null; w.querySelector('.fw-corpo').style.pointerEvents = ''; });
  const bmin = w.querySelector('[data-fw-min]'); if (bmin) bmin.onclick = () => w.classList.toggle('min');
  let antes = null;
  w.querySelector('[data-fw-max]').onclick = () => {
    if (antes) { Object.assign(w.style, antes); antes = null; w.classList.remove('max'); }
    else { antes = { left: w.style.left, top: w.style.top, width: w.style.width, height: w.style.height }; Object.assign(w.style, { left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px' }); w.classList.add('max'); }
  };
  w.querySelector('[data-fw-fechar]').onclick = () => { w.hidden = true; };
  if (w.offsetLeft > innerWidth - 100) w.style.left = '60px';
}

// ------------------------------------------------------------------ abas
function abrirAba(a) {
  document.querySelectorAll('.abas button[data-aba]').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === a));
  document.querySelectorAll('.lado .painel').forEach((p) => { p.hidden = p.id !== 'aba-' + a; });
  try { localStorage.setItem('szv-aba', a); } catch (_) { /* */ }
}
document.querySelectorAll('.abas button[data-aba]').forEach((b) => { b.onclick = () => abrirAba(b.dataset.aba); });
try { const a = localStorage.getItem('szv-aba'); if (a) abrirAba(a); } catch (_) { /* */ }

// ------------------------------------------------------------------ Célula
document.querySelectorAll('input[name=modo]').forEach((r) => { r.onchange = () => cmd({ c: 'celulaModo', v: r.value }); });
document.querySelectorAll('[data-b]').forEach((b) => {
  // Um clique de mouse dura 60 a 120 ms; um dedo num botão de verdade, bem mais. O SZ-V exige RESET de pelo menos 100 ms,
  // então a tela segura o botão por no mínimo 250 ms: qualquer clique vale como um aperto de dedo.
  let t0 = 0, pend = null;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* */ } clearTimeout(pend); t0 = performance.now(); cmd({ c: 'botao', id: b.dataset.b, v: true }); });
  const sobe = () => { clearTimeout(pend); pend = setTimeout(() => cmd({ c: 'botao', id: b.dataset.b, v: false }), Math.max(0, 250 - (performance.now() - t0))); };
  b.addEventListener('pointerup', sobe); b.addEventListener('pointercancel', sobe);
});
$('#btEmerg').onclick = () => cmd({ c: 'botao', id: 'emerg', v: !(S && S.botoes.emerg) });
$('#ckZonas').onchange = (e) => p3d.zonasVisiveis(e.target.checked);
$('#ckAutoOp').onchange = (e) => cmd({ c: 'autoOp', v: e.target.checked });
let aproximando = null;
document.querySelectorAll('[data-obj]').forEach((b) => {
  b.onclick = () => {
    const o = b.dataset.obj; clearInterval(aproximando);
    if (o === 'pecaZona') cmd({ c: 'mover', id: 'peca', x: 350, y: 900 });
    if (o === 'pecaFora') cmd({ c: 'mover', id: 'peca', x: 2200, y: 3800 });
    if (o === 'carroAviso') cmd({ c: 'mover', id: 'carro', x: 2000, y: 2300 });
    if (o === 'carroFora') cmd({ c: 'mover', id: 'carro', x: -3300, y: 2500 });
    if (o === 'aprox') {                      // anda a 1,6 m/s (velocidade de aproximação da norma) de 5 m até 0,6 m e volta
      let y = 5000, dir = -1;
      aproximando = setInterval(() => { y += dir * 1600 * 0.05; if (y < 600) { dir = 1; } if (y > 5000 && dir > 0) { clearInterval(aproximando); } cmd({ c: 'mover', id: 'peca', x: 200, y }); }, 50);
    }
  };
});

// ------------------------------------------------------------------ Fiação
function renderFiacao() {
  const c = cfgSZV;
  $('#tFios').innerHTML = '<tr><th>Cor do fio</th><th>Função</th><th></th></tr>' + SZV.FIOS.map((f) => {
    const cor = f.cores.length > 1 ? `background:linear-gradient(90deg,${f.cores[0]} 62%,${f.cores[1]} 62%)` : `background:${f.cores[0]}`;
    let fun = f.fixo || (f.entrada ? `Input${f.entrada}: ${SZV.funcaoEntrada(c, f.entrada)}` : `AUX${f.saida}: ${c ? (c.stateInfo.en && f.saida <= 2 ? 'State information output ' + f.saida : (SZV.AUX_FUNCOES.find((a) => a.id === c.aux[f.saida - 1]) || {}).nome) : 'Not used'}`);
    return `<tr><td><span class="cor" style="${cor}"></span> ${esc(f.cor)}</td><td>${esc(fun)}</td><td><span class="st" id="fio-${f.id}">—</span></td></tr>`;
  }).join('');
}
renderFiacao();
$('#entBanco').innerHTML = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => { const L = Object.keys(SZV.ENTRADA_BANCO).find((k) => SZV.ENTRADA_BANCO[k] === n); return `<label><input type="checkbox" data-in="${n}"> Input ${n} (${L ? 'Bank ' + L : ''})</label>`; }).join('');
document.querySelectorAll('[data-in]').forEach((c) => { c.onchange = () => cmd({ c: 'entrada', n: +c.dataset.in, v: c.checked }); });
$('#ckEdm').onchange = (e) => cmd({ c: 'bancada', k: 'edmLigado', v: e.target.checked });
$('#ckUsb').onchange = (e) => cmd({ c: 'bancada', k: 'usb', v: e.target.checked });
$('#ckLaserOff').onchange = (e) => cmd({ c: 'chave', id: 'laserOff', v: e.target.checked });

// ------------------------------------------------------------------ Instrutor
$('#btEnergia').onclick = () => cmd({ c: 'energia', v: !(S && S.energia) });
$('#rgSujeira').oninput = (e) => { $('#vSujeira').textContent = e.target.value + ' %'; cmd({ c: 'bancada', k: 'sujeira', v: +e.target.value }); };
document.querySelectorAll('[data-f]').forEach((c) => { c.onchange = () => cmd({ c: 'bancada', k: c.dataset.f, v: c.checked }); });
$('#btTrocarJanela').onclick = () => cmd({ c: 'trocarJanela' });

// ------------------------------------------------------------------ Rede / CLP de teste
$('#btMestre').onclick = async () => { const r = await cmd({ c: 'mestre', op: S && S.mestre.estado === 'rodando' ? 'desligar' : 'ligar' }); if (r.erro) $('#mestreEstado').textContent = r.erro; };
$('#btFeixes').onclick = () => cmd({ c: 'mestre', op: 'feixes', feixes: $('#mFeixes').value.split(/[,;\s]+/).filter(Boolean).map(Number) });
const MODBUS = { coils: ['Torre_Verde', 'Torre_Amarela', 'Torre_Vermelha', 'Buzzer', 'Lampada_Reset', 'Robo_Habilita', 'Robo_VelReduzida'], di: ['S1_Partida', 'S2_Parada_NF', 'S0_Emergencia_NF', 'S3_Reset', 'KM_Potencia', 'Robo_EmCiclo', 'Robo_NaHome'] };
const B0 = [[0, 'OSSD 1/2'], [8, 'Interlock'], [9, 'Interlock-reset-ready'], [10, 'ON-delay'], [15, 'Error/Alert']];
function renderRede() {
  const ipCfg = S.ethTxt, ok = S.eipPronto;
  let motivo = '';
  if (!S.temCfg) motivo = 'sem configuração no SZ-V (Waiting for configuration)';
  else if (S.proto !== 'eip') motivo = `protocolo transferido = ${({ udp: 'UDP', pn: 'PROFINET' })[S.proto] || S.proto}; escolha EtherNet/IP no Configurator (Communication)`;
  else if (ipCfg === '0.0.0.0') motivo = 'IP do SZ-V não configurado (marque "Apply communication settings" e transfira)';
  else if (S.ipHub !== '0.0.0.0' && S.ipHub !== '127.0.0.1' && ipCfg !== S.ipHub) motivo = `IP transferido ${ipCfg} ≠ IP reservado pelo HUB ${S.ipHub}`;
  $('#redeInfo').innerHTML = `<table>
    <tr><td>IP reservado pelo HUB (SIM-HUB)</td><td class="num">${esc(S.ipHub)}</td></tr>
    <tr><td>IP configurado no SZ-V</td><td class="num">${esc(ipCfg)}</td></tr>
    <tr><td>Protocolo transferido</td><td>${esc(S.proto ? ({ udp: 'UDP', eip: 'EtherNet/IP', pn: 'PROFINET' })[S.proto] : '—')}</td></tr>
    <tr><td>EtherNet/IP</td><td>${ok ? `<b style="color:var(--ok)">pronto</b> · ${S.rede.eipConexoes} conexão(ões)${S.rede.eipOwner ? ' · Measurement data' : ''}${S.rede.eipStatus ? ' · Status data' : ''}${S.rede.eipPeer ? ' · ' + esc(S.rede.eipPeer) : ''}` : `<span style="color:var(--alerta)">não responde</span><br><span class="dica">${esc(motivo)}</span>`}</td></tr>
    <tr><td>Identidade (EDS)</td><td>Vendor 367 · Device type 43 · Product code 2600 · rev. 1.1 · "SZ-V Series"</td></tr></table>`;
  const w = S.asm100 || [];
  const bits = (v, rot) => `<div class="bits">${rot.map(([b, n]) => `<span class="${(v >> b) & 1 ? 'on' : ''}" title="bit ${b}">${esc(n)}</span>`).join('')}</div>`;
  $('#redeStatus').innerHTML = `<div class="dica">Palavra 0 (SZ-V Status)</div>${bits(w[0] || 0, B0)}
    <div class="dica">Palavra 1 (detecção da cabeça 1: 1 = não detectando)</div>${bits(w[1] || 0, [[0, 'Prot. A'], [2, 'Warn. A'], [3, 'Warn. B']])}
    <table><tr><td>Palavra 3 · entradas</td><td class="num">${(w[3] || 0).toString(2).padStart(12, '0')}</td></tr><tr><td>Palavra 4 · AUX</td><td class="num">${(w[4] || 0).toString(2).padStart(4, '0')}</td></tr>
    <tr><td>Palavra 6 · Operating Status</td><td class="num">${w[6]} (${['Starting', 'Normal operation', 'Waiting for bank input', 'Other status', 'Error'][w[6]] || '-'})</td></tr>
    <tr><td>Palavra 7 · Error/Alert Number</td><td class="num">${w[7] ? '16#' + w[7].toString(16).toUpperCase().padStart(4, '0') : '0'}</td></tr>
    <tr><td>Palavra 8 · Bank number</td><td class="num">${w[8]}</td></tr><tr><td>Palavra 9 · Configuration Code</td><td class="num">16#${(w[9] || 0).toString(16).toUpperCase().padStart(4, '0')}</td></tr></table>`;
  const m = S.mestre;
  $('#btMestre').textContent = m.estado === 'rodando' ? 'Desligar CLP de teste' : 'Ligar CLP de teste';
  $('#mestreEstado').textContent = m.estado === 'erro' ? m.erro : m.estado === 'rodando' ? 'conexões abertas, RPI 20 ms' : '';
  if (m.estado === 'rodando' && m.e101.length) {
    const e = m.e101.map((x) => x & 0xFFFF);
    $('#mestreDados').innerHTML = `<table><tr><td>Data Status (bit 0) · modo (bit 8)</td><td class="num">${e[0] & 1} · ${(e[0] >> 8) & 1 ? 'Standard' : 'High Speed'}</td></tr><tr><td>Number of Scans</td><td class="num">${e[4]}</td></tr><tr><td>Measurement Dataset Number</td><td class="num">${e[10]}</td></tr>
      ${m.feixes.map((b, i) => `<tr><td>Feixe ${b} (${SZV.angulo(b).toFixed(1)}°)</td><td class="num">${e[11 + i] === 65534 ? '65534 (sem eco)' : e[11 + i] + ' mm'}</td></tr>`).join('')}</table>`;
  } else $('#mestreDados').innerHTML = '';
  $('#redeModbus').innerHTML = `<p class="dica">Servidor em ${esc(S.ipHub === '0.0.0.0' ? 'todas as placas' : S.ipHub)}:${S.portaModbus} · ${S.celula.modbusOk ? '<b style="color:var(--ok)">CLP falando</b>' : 'sem telegramas'} · célula em modo <b>${S.celula.modo === 'clp' ? 'CLP' : 'sem comunicação'}</b></p>
    <table><tr><th>Endereço</th><th>Variável</th><th>CODESYS</th><th>Valor</th></tr>
    ${MODBUS.coils.map((n, i) => `<tr><td>Coil ${i}</td><td>${n}</td><td>%QX${Math.floor(i / 8)}.${i % 8}</td><td>${S.celula.coils[n] ? 1 : 0}</td></tr>`).join('')}
    ${MODBUS.di.map((n, i) => `<tr><td>Discrete input ${i}</td><td>${n}</td><td>%IX${Math.floor(i / 8)}.${i % 8}</td><td>${S.celula.entradas[n] ? 1 : 0}</td></tr>`).join('')}
    <tr><td>Input register 0</td><td>Robo_Ciclos</td><td>%IW0</td><td>${S.celula.ciclos}</td></tr>
    <tr><td>Holding reg. 0..19</td><td>espelho da Status data</td><td>(só leitura)</td><td></td></tr></table>`;
  $('#logMsg').textContent = (S.mensagens || []).join('\n');
}

// ------------------------------------------------------------------ Missões
const MISSOES = [
  { t: 'Ligar e ler o display', d: 'Espere a partida (~8 s). De fábrica o SZ-V fica em "WAITING FOR CONFIGURATION" com a OSSD desligada (9-1).', ok: (s) => s.fase === 'waitcfg' || s.temCfg },
  { t: 'Criar a configuração', d: 'SZ-V Configurator → b) Create a new configuration file. Em Operation escolha PNP (obrigatório), interlock e EDM.', ok: () => !!(cz.estado.arq && cz.estado.arq.cfg.pnp) },
  { t: 'Desenhar a zona de proteção', d: 'Em Zone use "Start real-time ranging" para ver a cerca e a coluna; desenhe um retângulo de proteção sem encostar nelas (ou use Automatic).', ok: () => !!(cz.estado.arq && cz.estado.arq.cfg.bancos.every((b) => SZV.temZona(b.zonas.protA))) },
  { t: 'Transferir e aprovar', d: 'Transfer → login (1111) → confira os parâmetros (role até o fim) e as zonas → Accept. O display mostra "PC Connection" durante a escrita.', ok: (s) => s.temCfg },
  { t: 'Terminar o interlock', d: 'Com partida manual, o display pede "Interlock Reset Ready": aperte RESET por pelo menos 100 ms e solte.', ok: (s, m) => m.resetFeito },
  { t: 'Detectar o corpo de prova', d: 'Coloque o corpo de prova Ø70 na zona de proteção: OSSD OFF em até o tempo de resposta, robô para, histórico guarda X/Y.', ok: () => hist.det.some((h) => h.tipo === 'prot') },
  { t: 'Zona de aviso: velocidade reduzida', d: 'Ponha o carrinho na zona de aviso (amarela): a OSSD continua ON, a torre fica amarela e o robô anda devagar.', ok: (s) => s.maq.reduzida },
  { t: 'Diagnosticar o EDM', d: 'Instrutor → "Contato de K1 soldado". Provoque uma parada, leia o erro 001A no display (Error → Help) e recupere com RESET depois de consertar.', ok: (s, m) => m.edmVisto && !s.erro },
  { t: 'Ligar o SZ-V ao CLP (EtherNet/IP)', d: 'Communication: EtherNet/IP + "Apply communication settings" + Copy (IP do HUB). Transfira. Ligue o CLP de teste ou o CODESYS: o LED COM acende.', ok: (s) => s.rede.eipConexoes > 0 },
  { t: 'Comandar a célula pelo CLP', d: 'Aba Célula → "Com comunicação". O CLP liga a torre e habilita o robô por Modbus TCP, lendo o SZ-V por EtherNet/IP.', ok: (s) => s.celula.modo === 'clp' && s.celula.modbusOk && s.maq.rodando },
];
const memMissao = { resetFeito: false, edmVisto: false };
let feitas = new Set(); try { feitas = new Set(JSON.parse(localStorage.getItem('szv-missoes') || '[]')); } catch (_) { /* */ }
function renderMissoes() {
  $('#listaMissoes').innerHTML = MISSOES.map((m, i) => `<li class="${feitas.has(i) ? 'feita' : ''}"><b>${esc(m.t)}</b><span class="dica">${esc(m.d)}</span></li>`).join('');
}
renderMissoes();

// ------------------------------------------------------------------ atualização ao vivo
let anteriorS = null;
function aplicarEstado(novo) {
  anteriorS = S; S = novo;
  if (S.versaoCfg !== versaoCfg) carregarCfg();
  if (S.versaoHist !== versaoHist) carregarHist();
  display.atualizar(S); display.desenhar();
  p3d.atualizar(S);
  cz.atualizar();
  // chips
  const chip = (id, txt, cls) => { const e = $(id); e.textContent = txt; e.className = 'chip ' + (cls || ''); };
  chip('#chOssd', `OSSD 1/2 ${S.energia && S.fase !== 'startup' ? (S.ossd ? 'ON' : 'OFF') : '—'}`, S.ossd ? 'ok' : S.energia ? 'erro' : '');
  chip('#chEstado', !S.energia ? 'Desligado' : S.erro ? `Erro ${S.erro}` : S.alerta ? `Alerta ${S.alerta}` : S.display.linhas.join(' ').replace(/\s+/g, ' '), S.erro ? 'erro' : S.alerta ? 'alerta' : '');
  chip('#chBanco', S.temCfg ? `Bank${S.banco} · ${S.crc}` : 'sem configuração');
  chip('#chEip', S.eipPronto ? `EtherNet/IP ${S.rede.eipConexoes ? S.rede.eipConexoes + ' conexão(ões)' : 'aguardando CLP'}` : 'EtherNet/IP off', S.rede.eipConexoes ? 'ok' : '');
  chip('#chCel', S.celula.modo === 'clp' ? `CLP ${S.celula.modbusOk ? 'Modbus OK' : 'sem Modbus'}` : 'Sem comunicação', S.celula.modo === 'clp' ? (S.celula.modbusOk ? 'ok' : 'alerta') : '');
  // LEDs do display unit (9-8)
  const pisca = Math.floor(Date.now() / 300) % 2 === 0, en = S.energia && S.fase !== 'startup';
  const led = (id, cor) => { const e = $('#led-' + id); e.style.background = cor || '#3a3d40'; e.style.boxShadow = cor ? `0 0 6px ${cor}` : 'none'; };
  led('ossd', en ? (S.erro && !pisca ? null : S.ossd ? '#36ff5a' : '#ff3030') : null);
  led('scom', null); led('inter', en && S.interlock && (!S.resetReady || pisca) ? '#ffd21a' : null); led('com', en && S.rede.eipConexoes ? '#ffd21a' : null);
  led('wa', en && S.wADet ? '#ff9a1a' : null); led('wb', en && S.wBDet ? '#ff9a1a' : null); led('mut', null);
  led('link', en && S.eipPronto ? (S.rede.eipConexoes && pisca ? null : '#ff9a1a') : null);
  const hl = (id, cor) => { const e = $(id); e.style.background = cor || '#4a3e10'; e.style.boxShadow = cor ? `0 0 6px ${cor}` : 'none'; };
  hl('#hlEst', !en ? null : S.erro ? (pisca ? '#ff3030' : null) : S.protDet ? '#ff3030' : S.wADet || S.wBDet ? '#ff9a1a' : '#36ff5a');
  hl('#hlJan', en && (S.alertas.includes('0400') || S.erros.includes('0410') || S.erros.includes('0421')) ? '#ff9a1a' : null);
  hl('#hlInt', en && S.interlock && (!S.resetReady || pisca) ? '#ffd21a' : null);
  $('#apSuj').style.background = `rgba(140,120,90,${Math.min(0.8, S.bancada.sujeira / 110)})`;
  lcd.style.filter = `brightness(${0.55 + display.brilho() * 0.09})`;
  // resumo
  $('#resumoSZV').innerHTML = `<table>
    <tr><td>Estado</td><td>${esc(!S.energia ? 'desligado' : S.display.linhas.join(' '))}</td></tr>
    <tr><td>OSSD 1/2 · K1/K2</td><td>${S.ossd ? 'ON' : 'OFF'} · ${S.maq.k1 ? 'fechado' : 'aberto'}/${S.maq.k2 ? 'fechado' : 'aberto'}</td></tr>
    <tr><td>Zona de proteção / aviso A</td><td>${S.protDet ? 'DETECTANDO' : 'livre'} / ${S.wADet ? 'DETECTANDO' : 'livre'}</td></tr>
    <tr><td>Saídas AUX 1-4</td><td class="num" style="text-align:left">${S.aux.map((a) => (a ? '1' : '0')).join(' ')}</td></tr>
    <tr><td>Erro / alerta</td><td>${esc(S.erro ? S.erro + ' ' + ERR[S.erro].nome : S.alerta ? S.alerta + ' ' + ERR[S.alerta].nome : '—')}</td></tr></table>`;
  // célula
  document.querySelectorAll('input[name=modo]').forEach((r) => { r.checked = r.value === S.celula.modo; });
  $('#btResetLamp').classList.toggle('acesa', !!S.maq.lampReset);
  if (document.activeElement !== $('#ckAutoOp')) $('#ckAutoOp').checked = !!S.autoOp;
  $('#autoOpNota').textContent = S.autoOp ? (S.autoPend ? 'aguardando a zona ficar livre para dar RESET e PARTIDA…' : 'ligado') : 'desligado (como no real): depois de uma invasão, dê o RESET e a PARTIDA';
  $('#btEmerg').classList.toggle('apertado', !!S.botoes.emerg);
  const t = S.maq.torre || {};
  $('#estadoCel').innerHTML = `<span class="l"><i class="${t.verde ? 'verde' : ''}"></i>Torre verde</span><span class="l"><i class="${S.maq.k1 && S.maq.k2 ? 'verde' : ''}"></i>K1/K2 (potência)</span>
    <span class="l"><i class="${t.amarela ? 'amar' : ''}"></i>Torre amarela</span><span class="l"><i class="${S.maq.rodando ? 'verde' : ''}"></i>Robô ${S.maq.rodando ? (S.maq.reduzida ? 'em ciclo (30 %)' : 'em ciclo') : 'parado'}</span>
    <span class="l"><i class="${t.vermelha ? 'verm' : ''}"></i>Torre vermelha</span><span class="l"><i class="${S.maq.lampReset ? 'azul' : ''}"></i>Lâmpada do reset</span>`;
  // fiação
  for (const f of SZV.FIOS) {
    const e = $('#fio-' + f.id); if (!e) continue;
    let v = null; if (f.id === 'ossd1' || f.id === 'ossd2') v = S.ossd; else if (f.entrada) v = S.entradas[f.entrada]; else if (f.saida) v = S.aux[f.saida - 1]; else if (f.id === 'p24') v = S.energia;
    e.textContent = v == null ? '0 V' : v ? 'ON' : 'OFF'; e.className = 'st ' + (v ? 'on' : '');
  }
  $('#ckEdm').checked = S.bancada.edmLigado; $('#ckUsb').checked = S.bancada.usb; $('#ckLaserOff').checked = S.chaves.laserOff;
  document.querySelectorAll('[data-in]').forEach((c) => { c.checked = !!S.entradas[+c.dataset.in]; });
  document.querySelectorAll('[data-f]').forEach((c) => { c.checked = !!S.bancada[c.dataset.f]; });
  if (document.activeElement !== $('#rgSujeira')) { $('#rgSujeira').value = S.bancada.sujeira; $('#vSujeira').textContent = S.bancada.sujeira + ' %'; }
  $('#btEnergia').textContent = S.energia ? 'Desligar o SZ-V' : 'Ligar o SZ-V';
  if (!$('#aba-rede').hidden) renderRede();
  // missões
  if (anteriorS && anteriorS.interlock && !S.interlock && S.ossd) memMissao.resetFeito = true;
  if (S.erro === '001A') memMissao.edmVisto = true;
  let mudou = false;
  MISSOES.forEach((m, i) => { if (!feitas.has(i) && m.ok(S, memMissao)) { feitas.add(i); mudou = true; } });
  if (mudou) { try { localStorage.setItem('szv-missoes', JSON.stringify([...feitas])); } catch (_) { /* */ } renderMissoes(); }
}
const fonte = new EventSource('/api/eventos');
fonte.onmessage = (e) => { try { aplicarEstado(JSON.parse(e.data)); } catch (err) { console.error(err); } };
fonte.addEventListener('v', (e) => { try { vr.poses(JSON.parse(e.data)); } catch (err) { console.error(err); } });   // poses de quem está de óculos (espelho)
setInterval(() => { if (S) display.desenhar(); }, 120);           // animações do display (piscar, câmera)
