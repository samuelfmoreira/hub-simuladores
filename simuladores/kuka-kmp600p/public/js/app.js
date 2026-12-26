// Tela do simulador KUKA KMP 600P: estado ao vivo por SSE, comandos por POST, abas, janelas flutuantes e a fábrica em 3D.
import { criarProcesso3D } from './processo3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)
import { montarTouch } from './touch.js';
import { MISSOES } from './missoes.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const fmt = (v, dec = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const html = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const guarda = { ler(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
async function comando(c) {
  try { const r = await fetch('api/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); const j = await r.json(); if (j && j.ok === false && j.erro) aviso(j.erro); return j; }
  catch (e) { return { ok: false, erro: 'simulador desconectado' }; }
}
let tAviso = 0;
function aviso(txt, botao) { const a = $('#avisoClp'); a.hidden = false; a.innerHTML = esc(txt) + (botao || ''); a._manual = true; a._t = null; clearTimeout(tAviso); tAviso = setTimeout(() => { a._manual = false; a.hidden = true; }, 4200); }

let S = null, MAPA = null, TAGS = null, p3d = null, touch = null;
const [mapa, tags] = await Promise.all([fetch('api/mapa').then((r) => r.json()), fetch('api/tags').then((r) => r.json())]);
MAPA = mapa; TAGS = tags;
const noPorN = (n) => MAPA.nos.find((x) => x.n === n);

// =================================================================== abas e janelas flutuantes
function abrirAba(nome) { $$('.abas button').forEach((x) => x.classList.toggle('ativa', x.dataset.aba === nome)); $$('.lado > .painel').forEach((p) => { p.hidden = p.id !== `aba-${nome}`; }); }
$$('.abas button').forEach((b) => { b.onclick = () => abrirAba(b.dataset.aba); });
function abrirJanela(nome, alternar) { const w = $(`#win-${nome}`); if (!w) return; w.hidden = alternar ? !w.hidden : false; w.classList.remove('min'); if (!w.hidden) { w.style.zIndex = String(++zTopo); } }
let zTopo = 7;
$$('[data-janela]').forEach((b) => { b.onclick = () => abrirJanela(b.dataset.janela, true); });
$$('.float-win').forEach((w) => {
  w.querySelector('.fw-x').onclick = () => { w.hidden = true; }; w.querySelector('.fw-min').onclick = () => w.classList.toggle('min');
  const barra = w.querySelector('.fw-barra'); let arr = null;
  barra.addEventListener('pointerdown', (ev) => { if (ev.target.tagName === 'BUTTON') return; const r = w.getBoundingClientRect(), p = w.parentElement.getBoundingClientRect(); arr = { dx: ev.clientX - r.left, dy: ev.clientY - r.top, p }; w.style.zIndex = String(++zTopo); try { barra.setPointerCapture(ev.pointerId); } catch (e) { /* sem ponteiro real */ } });
  barra.addEventListener('pointermove', (ev) => { if (!arr) return; const x = Math.max(0, Math.min(arr.p.width - 80, ev.clientX - arr.p.left - arr.dx)), y = Math.max(0, Math.min(arr.p.height - 30, ev.clientY - arr.p.top - arr.dy)); w.style.left = `${x}px`; w.style.top = `${y}px`; w.style.right = 'auto'; w.style.bottom = 'auto'; });
  barra.addEventListener('pointerup', () => { arr = null; });
});
// ocultar tudo de uma vez: o painel lateral e o que fica por cima do 3D (botão do topo, botão da cena e tecla P)
function ocultarTudo(v) { const c = $('.cena'), on = v === undefined ? !c.classList.contains('limpa') : !!v; c.classList.toggle('limpa', on); $('.corpo').classList.toggle('so3d', on); for (const b of [$('#btOlho'), $('#btTudo')]) b.textContent = on ? 'Mostrar painéis' : 'Ocultar painéis'; $('#btTudo').classList.toggle('ativo', on); }
$('#btOlho').onclick = () => ocultarTudo(); $('#btTudo').onclick = () => ocultarTudo();
window.addEventListener('keydown', (ev) => { if (ev.key.toLowerCase() !== 'p' || ev.ctrlKey || ev.altKey || ev.metaKey || ev.repeat || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; ocultarTudo(); });

// =================================================================== 3D
p3d = criarProcesso3D($('#cena3d'), MAPA, {
  comando, abrirAba, abrirJanela: (n) => abrirJanela(n, false),
  pisoClicado: async (x, y, forma) => { const r = await comando({ tipo: 'obstaculo', x: +x.toFixed(2), y: +y.toFixed(2), forma }); if (r.ok) { modoColocar(null); } },
});
const vrTela = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'kmp600PC' }), cena: p3d, chave: 'kmp600' }); ligarMesaVR();
$('#vrInterage').addEventListener('change', (e) => comando({ tipo: 'set_vr', interage: e.target.checked }));
$$('#vistas button[data-vista]').forEach((b) => { b.onclick = () => { vrTela.sairDoEspelho(); p3d.vista(b.dataset.vista); $$('#vistas button').forEach((x) => x.classList.toggle('ativa', x === b && b.dataset.vista === 'seguir')); }; });
// câmeras que andam junto com o AMR e o modo "Andar pela fábrica" (uma pessoa a pé, vista pelos scanners do AMR)
const DICA_CAM = { perseguir: 'Câmera de perseguição: anda atrás do AMR e vira junto com ele. Clique de novo no botão para sair.', bordo: 'Câmera a bordo: a vista da frente do AMR, a 34 cm do piso. Clique de novo no botão para sair.',
  andar: 'Andando pela fábrica: W A S D ou setas (Shift corre) · arraste o mouse para olhar · Esc sai. Entre na frente do AMR: ele reduz, para e segue quando você sair.' };
$$('#vistas button[data-cam]').forEach((b) => { b.onclick = () => { vrTela.sairDoEspelho(); p3d.camEspecial(p3d.camAtual() === b.dataset.cam ? null : b.dataset.cam); b.blur(); }; });
$('#cena3d').addEventListener('camera', (e) => { $$('#vistas button').forEach((x) => x.classList.toggle('ativa', !!e.detail && x.dataset.cam === e.detail)); const d = $('#andarDica'); d.hidden = !e.detail; d.textContent = DICA_CAM[e.detail] || ''; });
// mostrar e ocultar, um a um, o que fica por cima do 3D
const exibir = guarda.ler('kmp.exibir', {}); const aplicaExibir = () => { for (const c of $$('#exibir input[data-ex]')) { const on = exibir[c.dataset.ex] !== false; c.checked = on; $('.cena').classList.toggle('sem-' + c.dataset.ex, !on); } $('.corpo').classList.toggle('sem-lateral', exibir.lateral === false); const n = $$('#exibir input[data-ex]').filter((c) => !c.checked).length; $('#btExibir').textContent = n ? `Exibir… (${n} oculto${n > 1 ? 's' : ''})` : 'Exibir…'; guarda.gravar('kmp.exibir', exibir); };
$$('#exibir input[data-ex]').forEach((c) => { c.onchange = () => { exibir[c.dataset.ex] = c.checked; aplicaExibir(); }; }); $('#btExibir').onclick = () => { $('#exibir').hidden = !$('#exibir').hidden; };
$('#exTudo').onclick = () => { for (const k of Object.keys(exibir)) exibir[k] = true; aplicaExibir(); }; $('#exNada').onclick = () => { for (const c of $$('#exibir input[data-ex]')) exibir[c.dataset.ex] = false; aplicaExibir(); }; aplicaExibir();
const opc = guarda.ler('kmp.opc', { campos: true, rota: true, rotulos: true });
if (opc.qualidade === undefined) opc.qualidade = true;
$('#opCampos').checked = opc.campos; $('#opRota').checked = opc.rota; $('#opRotulos').checked = opc.rotulos; $('#opQualidade').checked = opc.qualidade; p3d.opcoes(opc);
$('#cena3d').addEventListener('qualidade', () => { opc.qualidade = false; $('#opQualidade').checked = false; guarda.gravar('kmp.opc', opc); aviso('Qualidade desligada sozinha: o computador estava abaixo de 24 quadros por segundo. Para ligar de novo, marque Qualidade no alto da cena.'); });
for (const [id, k] of [['opCampos', 'campos'], ['opRota', 'rota'], ['opRotulos', 'rotulos'], ['opQualidade', 'qualidade']]) $('#' + id).onchange = (e) => { opc[k] = e.target.checked; p3d.opcoes(opc); guarda.gravar('kmp.opc', opc); };

// =================================================================== painel de operação da KMP
$('#btStandby').onclick = () => comando({ tipo: 'standby' });
$('#btStart').onclick = () => comando({ tipo: 'iniciar' });
const segurar = (el, baixo, cima) => { let ativo = false; const d = (ev) => { ev.preventDefault(); ativo = true; el.classList.add('segura', 'on_'); baixo(); try { el.setPointerCapture(ev.pointerId); } catch (e) { /* sem ponteiro real */ } }; const u = () => { if (!ativo) return; ativo = false; el.classList.remove('segura', 'on_'); cima(); }; el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('lostpointercapture', u); };
segurar($('#btReset'), () => comando({ tipo: 'reset', v: true }), () => comando({ tipo: 'reset', v: false }));
$$('[data-estop]').forEach((b) => { b.onclick = () => comando({ tipo: 'estop', i: +b.dataset.estop }); });
$$('#modos button').forEach((b) => { b.onclick = () => comando({ tipo: 'chave', v: b.dataset.chave }); });
$('#chave').onclick = () => { const o = ['AUT', 'MAN', 'FREIO']; comando({ tipo: 'chave', v: o[(o.indexOf(S ? S.amr.chave : 'AUT') + 1) % 3] }); };
$('#btCabo').onclick = () => { comando({ tipo: 'pend', cabo: !(S && S.amr.pend.cabo) }); if (!(S && S.amr.pend.cabo)) abrirJanela('pend', false); };
$$('[data-emp]').forEach((b) => { b.onclick = () => comando({ tipo: 'empurrar', d: +b.dataset.emp }); });
$('#volume').oninput = (e) => comando({ tipo: 'volume', v: +e.target.value });

// =================================================================== touchscreen, controle remoto, carregador, painel QC-01
touch = montarTouch($('#touch'), comando);

{ // controle remoto com fio: homem morto de 3 posições, T1/T2, elevação, giro e joystick (também pelo teclado)
  const el = $('#pend');
  el.innerHTML = `<div class="pend-leds"><span><i id="pdEn"></i>Energia</span><span><i id="pdCan"></i>CAN</span><span id="pdModo" style="margin-left:auto">—</span></div>
    <div class="pend-grade"><button class="hm" id="pdHm">Homem morto<br><b id="pdHmTxt">solto</b></button><button id="pdT2">T1 / T2<br><b id="pdT2Txt">T1 · 0,2 m/s</b></button><button id="pdPan" class="hm">Apertar até o fim<br><b>(pânico)</b></button></div>
    <div class="joy" id="joy"><i id="joyP"></i></div>
    <div class="pend-grade"><button id="pdGA">⟲ Girar anti-horário</button><button id="pdSobe">▲ Elevar</button><button id="pdGH">Girar horário ⟳</button><span></span><button id="pdDesce">▼ Abaixar</button><span></span></div>
    <p>Teclado: <b>Espaço</b> segura o homem morto, <b>W A S D</b> ou setas movem, <b>Shift</b> = T2, <b>Q/E</b> giram, <b>R/F</b> elevam e abaixam. O cabo liga na porta de depuração do painel traseiro.</p>`;
  const P = { habilita: 0, t2: false, jx: 0, jy: 0, sobe: false, desce: false, giraH: false, giraA: false }; let ult = '';
  const enviar = () => { const s = JSON.stringify(P); if (s !== ult) { ult = s; comando(Object.assign({ tipo: 'pend' }, P)); } };
  const mom = (id, k) => segurar($(id), () => { P[k] = true; enviar(); }, () => { P[k] = false; enviar(); });
  mom('#pdT2', 't2'); mom('#pdSobe', 'sobe'); mom('#pdDesce', 'desce'); mom('#pdGH', 'giraH'); mom('#pdGA', 'giraA');
  segurar($('#pdHm'), () => { P.habilita = 1; enviar(); }, () => { P.habilita = 0; enviar(); });
  segurar($('#pdPan'), () => { P.habilita = 2; enviar(); }, () => { P.habilita = 0; enviar(); });
  const joy = $('#joy'), pino = $('#joyP'); let arr = false;
  const mover = (ev) => { const r = joy.getBoundingClientRect(); let x = (ev.clientX - r.left - r.width / 2) / (r.width / 2 - 24), y = (ev.clientY - r.top - r.height / 2) / (r.height / 2 - 24); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } P.jx = +x.toFixed(2); P.jy = +(-y).toFixed(2); pino.style.transform = `translate(${x * 38}px, ${y * 38}px)`; enviar(); };
  joy.addEventListener('pointerdown', (ev) => { arr = true; try { joy.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } mover(ev); });
  joy.addEventListener('pointermove', (ev) => { if (arr) mover(ev); });
  const largar = () => { if (!arr) return; arr = false; P.jx = 0; P.jy = 0; pino.style.transform = ''; enviar(); };
  joy.addEventListener('pointerup', largar); joy.addEventListener('pointercancel', largar);
  const teclas = new Set();
  const doTeclado = () => { if (arr) return; P.jy = (teclas.has('w') || teclas.has('arrowup') ? 1 : 0) - (teclas.has('s') || teclas.has('arrowdown') ? 1 : 0); P.jx = (teclas.has('d') || teclas.has('arrowright') ? 1 : 0) - (teclas.has('a') || teclas.has('arrowleft') ? 1 : 0); P.habilita = teclas.has(' ') ? 1 : 0; P.t2 = teclas.has('shift'); P.giraA = teclas.has('q'); P.giraH = teclas.has('e'); P.sobe = teclas.has('r'); P.desce = teclas.has('f'); pino.style.transform = `translate(${P.jx * 38}px, ${-P.jy * 38}px)`; enviar(); };
  const usa = (ev) => !$('#win-pend').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && [' ', 'w', 'a', 's', 'd', 'q', 'e', 'r', 'f', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(ev.key.toLowerCase());
  window.addEventListener('keydown', (ev) => { if (!usa(ev)) return; ev.preventDefault(); teclas.add(ev.key.toLowerCase()); doTeclado(); });
  window.addEventListener('keyup', (ev) => { if (teclas.delete(ev.key.toLowerCase())) doTeclado(); });
  window.addEventListener('blur', () => { teclas.clear(); doTeclado(); });
}
function desenharPend(a) {
  const p = a.pend; $('#pdEn').className = p.cabo && a.energia !== 'off' ? 'on' : ''; $('#pdCan').className = p.cabo && a.energia === 'on' && (Math.floor(performance.now() / 250) % 2) ? 'on' : '';
  $('#pdHm').className = 'hm' + (p.habilita === 1 ? ' on' : ''); $('#pdPan').className = 'hm' + (p.habilita === 2 ? ' pan' : ''); $('#pdT2').className = p.t2 ? 'on' : '';
  $('#pdHmTxt').textContent = p.habilita === 1 ? 'posição central' : p.habilita === 2 ? 'pânico' : 'solto'; $('#pdT2Txt').textContent = p.t2 ? 'T2 · 0,6 m/s' : 'T1 · 0,2 m/s';
  $('#pdModo').textContent = !p.cabo ? 'cabo desconectado' : a.modo === 'MAN' ? (p.t2 ? 'Modo T2' : 'Modo T1') : 'KMP fora do modo de manutenção';
}

{ // estação de carregamento
  $('#carreg').innerHTML = `<div class="c-barra"><i title="Bloqueio"></i><i title="Menu"></i><i title="Status da bateria"></i><i title="Wi-Fi"></i><i title="Sobre"></i></div>
    <div class="c-area"><button class="c-modo" id="cgModo">Auto mode</button>
      <div class="c-med"><span><span id="cgV">0.0</span> <small>V</small></span><span><span id="cgA">0.0</span> <small>A</small></span></div>
      <div class="c-sub"><span id="cgT">00:00</span><span><b id="cgAh">0</b> Ah</span><span><b id="cgKwh">0</b> kWh</span><span>Module <b id="cgTemp">25</b> °C</span><span>SOC <b id="cgSoc">—</b></span></div>
      <div class="c-status" id="cgStatus">Connect Bat</div>
      <div class="c-bts"><button class="st" id="cgStart">START</button><button id="cgStop">STOP</button></div>
      <div class="c-emerg"><button class="pk-estop mini" id="cgEmerg" title="Botão de comutação de emergência da estação"><i></i></button> Botão de emergência da estação. No modo automático quem comanda é o KUKA.AMR Fleet; START e STOP valem no modo forçado.</div></div>`;
  $('#cgModo').onclick = () => comando({ tipo: 'carregador', acao: 'modo' }); $('#cgStart').onclick = () => comando({ tipo: 'carregador', acao: 'start' }); $('#cgStop').onclick = () => comando({ tipo: 'carregador', acao: 'stop' }); $('#cgEmerg').onclick = () => comando({ tipo: 'carregador', acao: 'emerg' });
}
function desenharCarregador(c, a) {
  $('#cgModo').textContent = c.modo === 'auto' ? 'Auto mode' : 'Force mode'; $('#cgV').textContent = c.tensao.toFixed(1); $('#cgA').textContent = c.corrente.toFixed(1);
  const m = Math.floor(c.tempo / 60); $('#cgT').textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; $('#cgAh').textContent = c.ah.toFixed(1); $('#cgKwh').textContent = c.kwh.toFixed(2); $('#cgTemp').textContent = c.temp; $('#cgSoc').textContent = c.status === 'Connect Bat' ? '—' : `${Math.round(a.soc)} %`;
  $('#cgStatus').textContent = c.status; $('#cgStart').disabled = c.modo === 'auto'; $('#cgStop').disabled = c.modo === 'auto'; $('#cgEmerg').classList.toggle('on', c.emerg);
}

{ // painel QC-01 (os mesmos botões podem ser clicados na coluna e nas botoeiras da cena 3D)
  $('#qc').innerHTML = `<div class="qc-linha"><div class="qc-b"><button class="vd" data-k="s1"></button>S1 Liga</div><div class="qc-b"><button class="vm" data-k="s2"></button>S2 Desliga</div><div class="qc-b"><button class="az" data-k="s3"></button>S3 Reset</div><div class="qc-b"><button class="cog" data-k="s0"></button>S0 Emergência</div>
      <div class="qc-b"><div class="qc-torre"><i class="r" id="qcH3"></i><i class="a" id="qcH2"></i><i class="v" id="qcH1"></i></div>Torre</div></div>
    <div class="qc-linha"><div class="qc-b"><button class="az" data-k="b1"></button>B1 Chamar · linha</div><div class="qc-b"><button class="az" data-k="b2"></button>B2 Chamar · injetora</div><div class="qc-b"><button class="az" data-k="b3"></button>B3 Chamar · célula</div></div>
    <p class="dica">S1, S2, S3 e as chamadas são botões de pulso: segure o clique. S0 trava: clique para acionar e de novo para destravar. Sem CLP conectado os botões não fazem nada, como na fábrica.</p>`;
  $$('#qc button').forEach((b) => { const k = b.dataset.k; if (k === 's0') b.onclick = () => comando({ tipo: 'botao', k: 's0' }); else segurar(b, () => comando({ tipo: 'botao', k, v: true }), () => comando({ tipo: 'botao', k, v: false })); });
}
function desenharQc(P, clp) {
  $('#qcH1').classList.toggle('on', !!clp.H1_Verde); $('#qcH2').classList.toggle('on', !!clp.H2_Amarela); $('#qcH3').classList.toggle('on', !!clp.H3_Vermelha);
  $('#qc [data-k=s0]').classList.toggle('on', P.painel.s0); $('#qc [data-k=s1]').classList.toggle('luz', !!clp.H1_Verde);
  $('#qc [data-k=b1]').classList.toggle('luz', !!clp.L1_Chamada_Linha); $('#qc [data-k=b2]').classList.toggle('luz', !!clp.L2_Chamada_Injetora); $('#qc [data-k=b3]').classList.toggle('luz', !!clp.L3_Chamada_Celula);
}

// =================================================================== Fleet: mapa, jobs, configuração, API
const cvMapa = $('#mapa'), cxMapa = cvMapa.getContext('2d'), ESC = 28, MX = 16, MY = 12;
const mp = (x, y) => [MX + x * ESC, MY + y * ESC];
function desenharMapa() {
  const c = cxMapa, a = S.amr, sala = MAPA.sala; c.clearRect(0, 0, 760, 470); c.fillStyle = '#f1f3ef'; c.fillRect(0, 0, 760, 470);
  c.strokeStyle = '#8d969a'; c.lineWidth = 2; c.strokeRect(...mp(0, 0), sala.x1 * ESC, sala.y1 * ESC);
  c.beginPath(); c.moveTo(...mp(sala.divisoria, 0)); c.lineTo(...mp(sala.divisoria, sala.portaY0)); c.moveTo(...mp(sala.divisoria, sala.portaY1)); c.lineTo(...mp(sala.divisoria, sala.y1)); c.stroke();
  const pr = S.planta.porta; c.strokeStyle = pr.pos > 0.99 ? '#3fb950' : '#e0a040'; c.lineWidth = 4; c.beginPath(); c.moveTo(...mp(sala.divisoria, sala.portaY0)); c.lineTo(...mp(sala.divisoria, sala.portaY0 + (sala.portaY1 - sala.portaY0) * (1 - pr.pos))); c.stroke();
  c.fillStyle = '#d9dcd6'; for (const r of [[6.9, 12, 4.1, 1.7], [10, 1.3, 4.2, 0.8], [1.5, 11.76, 0.53, 0.48]]) c.fillRect(...mp(r[0], r[1]), r[2] * ESC, r[3] * ESC);
  c.strokeStyle = '#c9a600'; c.lineWidth = 1.5; c.strokeRect(...mp(14.8, 0.6), 3.6 * ESC, 4.8 * ESC);
  c.strokeStyle = '#9fb2bf'; c.lineWidth = 5; c.lineCap = 'round'; for (const e of MAPA.arestas) { const A = noPorN(e.a), B = noPorN(e.b); c.beginPath(); c.moveTo(...mp(A.x, A.y)); c.lineTo(...mp(B.x, B.y)); c.stroke(); }
  if (a.rota && a.rota.nos.length) { c.strokeStyle = '#0a9fd8'; c.lineWidth = 2.5; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(...mp(a.x, a.y)); for (const n of a.rota.nos) { const k = noPorN(n); c.lineTo(...mp(k.x, k.y)); } c.stroke(); c.setLineDash([]); }
  c.font = '600 15px system-ui'; c.textAlign = 'center';
  for (const n of MAPA.nos) { const [x, y] = mp(n.x, n.y); c.fillStyle = n.tipo === 'vaga' ? '#e2b500' : n.tipo === 'carga' ? '#2ea043' : n.tipo === 'standby' ? '#2c6cb0' : n.tipo === 'espera' ? '#e8641b' : '#5d6a72'; c.beginPath(); c.arc(x, y, n.tipo === 'via' ? 5 : 7, 0, 7); c.fill(); c.fillStyle = '#30383d'; c.fillText(n.ext || String(n.n), x + (n.tipo === 'via' || n.tipo === 'espera' ? 16 : 0), y + (n.tipo === 'vaga' ? (n.y < 8 ? -19 : 30) : n.tipo === 'via' || n.tipo === 'espera' ? -9 : 22)); }
  for (const r of S.planta.racks) { const [x, y] = mp(r.x, r.y), h = 0.5 * ESC; c.save(); c.translate(x, y); c.rotate(r.th); c.fillStyle = r.modelo === 10001 ? '#2f66a8' : r.modelo === 10002 ? '#7b848a' : '#3d8f5a'; c.globalAlpha = 0.85; c.fillRect(-h, -h, 2 * h, 2 * h); c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(-h + 2, h - 5, (2 * h - 4) * r.nivel, 3); c.restore(); }
  for (const o of S.planta.obst) { const [x, y] = mp(o.x, o.y); c.fillStyle = '#1b1d1f'; if (o.tipo === 'palete') c.fillRect(x - 0.6 * ESC, y - 0.4 * ESC, 1.2 * ESC, 0.8 * ESC); else { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } }
  { const [x, y] = mp(a.x, a.y); c.save(); c.translate(x, y); c.rotate(a.th); const cp = a.campo_;
    if (a.energia === 'on' && a.modo === 'AUT') { c.fillStyle = a.paradaSeg ? 'rgba(255,42,32,.35)' : 'rgba(255,176,0,.3)'; const fr = cp.frente * ESC, lat = (0.343 + cp.lateral) * ESC; if (cp.tipo === 'giro') c.fillRect(-0.49 * ESC - fr, -lat, 0.98 * ESC + 2 * fr, 2 * lat); else if (cp.re) c.fillRect(-0.49 * ESC - fr, -lat, 0.98 * ESC + fr, 2 * lat); else c.fillRect(-0.49 * ESC, -lat, 0.98 * ESC + fr, 2 * lat); }
    c.fillStyle = '#e8641b'; c.strokeStyle = '#20262a'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(-0.49 * ESC, -0.343 * ESC, 0.98 * ESC, 0.686 * ESC, 3); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0.4 * ESC, 0); c.lineTo(0.1 * ESC, -0.2 * ESC); c.lineTo(0.1 * ESC, 0.2 * ESC); c.fill(); c.restore(); }
}
cvMapa.onclick = (ev) => { const r = cvMapa.getBoundingClientRect(), x = ((ev.clientX - r.left) * 760 / r.width - MX) / ESC, y = ((ev.clientY - r.top) * 470 / r.height - MY) / ESC; let m = null; for (const n of MAPA.nos) { const d = Math.hypot(n.x - x, n.y - y); if (d < 0.7 && (!m || d < m.d)) m = { n, d }; } if (m) comando({ tipo: 'fleet', acao: 'mover', no: String(m.n.n) }).then((r2) => { if (r2.ok) aviso(`Fleet: missão de movimento até ${m.n.ext || m.n.codigo} criada.`); }); };
html($('#wf'), MAPA.workflows.map((w) => `<button data-wf="${w.codigo}"><b>${w.codigo}</b>${esc(w.nome)}<small>${w.gatilho}</small></button>`).join(''));
$$('#wf button').forEach((b) => { b.onclick = () => comando({ tipo: 'fleet', acao: 'workflow', codigo: b.dataset.wf }); });
$('#btCarregar').onclick = () => comando({ tipo: 'fleet', acao: 'carregar' }); $('#btPausar').onclick = () => comando({ tipo: 'fleet', acao: 'pausar' }); $('#btRecuperar').onclick = () => comando({ tipo: 'fleet', acao: 'recuperar' });
$('#jobs').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-acao]'); if (b) comando({ tipo: 'fleet', acao: b.dataset.acao, code: b.dataset.code, modo: b.dataset.modo }); });
const CFG_FLEET = [['alto', 'High Level · para de carregar (%)'], ['ocioso', 'Idle Level · ocioso vai carregar (%)'], ['seguro', 'Safety Level · pode interromper (%)'], ['minimo', 'Min Running Level · aceita missão (%)'], ['forcado', 'Force Charge Level · carga completa (%)'], ['vVazio', 'Velocidade sem carga (m/s, máx. 2,0)'], ['vCarga', 'Velocidade com carga (m/s, máx. 1,5)']];
html($('#cfgFleet'), CFG_FLEET.map(([k, t]) => `<label>${t}<input type="number" step="${k[0] === 'v' ? 0.1 : 1}" data-cfg="${k}"></label>`).join('') + '<label style="flex-direction:row;align-items:center"><input type="checkbox" data-cfg="autoCarga"> Recarga automática</label><label style="flex-direction:row;align-items:center"><input type="checkbox" data-cfg="standby"> Voltar ao nó de espera (PK1)</label><label style="grid-column:1/3">URL para os callbacks (http://…, opcional)<input type="text" data-cfg="callbackUrl" placeholder="http://127.0.0.1:5000/callback"></label>');
$$('[data-cfg]').forEach((i) => { i.onchange = () => comando({ tipo: 'fleet', acao: 'cfg', [i.dataset.cfg]: i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value }); });

const cod = () => `mission${Date.now().toString().slice(-9)}`;
const EX = {
  'submitMission · RACK_MOVE (levar o rack da linha para o supermercado)': () => ['submitMission', { orgId: 'UNIVERSAL', requestId: 'request' + Date.now(), missionCode: cod(), missionType: 'RACK_MOVE', viewBoardType: '', robotModels: ['KMP600P'], robotIds: ['1'], robotType: 'LIFT', priority: 1, containerModelCode: '10001', containerCode: '', templateCode: '', lockRobotAfterFinish: false, idleNode: '', missionData: [{ sequence: 1, position: 'M001-A001-25', type: 'NODE_POINT', actionType: 'UP_CONTAINER', passStrategy: 'AUTO', waitingMillis: 0 }, { sequence: 2, position: 'SM-KIT', type: 'NODE_AREA', actionType: 'DOWN_CONTAINER', passStrategy: 'AUTO', waitingMillis: 0 }] }],
  'submitMission · MOVE com parada manual (passStrategy MANUAL)': () => ['submitMission', { orgId: 'UNIVERSAL', requestId: 'request' + Date.now(), missionCode: cod(), missionType: 'MOVE', robotIds: ['1'], robotType: 'LIFT', priority: 1, missionData: [{ sequence: 1, position: 'M001-A001-3', type: 'NODE_POINT', passStrategy: 'MANUAL', waitingMillis: 0 }, { sequence: 2, position: 'M001-A001-9', type: 'NODE_POINT', passStrategy: 'AUTO', waitingMillis: 0 }] }],
  'submitMission · por workflow (templateCode W02)': () => ['submitMission', { orgId: 'UNIVERSAL', requestId: 'request' + Date.now(), missionCode: cod(), missionType: 'RACK_MOVE', templateCode: 'W02' }],
  'operationFeedback · libera a parada manual': () => ['operationFeedback', { requestId: 'request' + Date.now(), containerCode: '', missionCode: S && S.fleet.atual || '', position: '' }],
  'missionCancel': () => ['missionCancel', { requestId: 'request' + Date.now(), missionCode: S && S.fleet.atual || '', containerCode: '', position: '', cancelMode: 'FORCE', reason: '' }],
  'pauseMission': () => ['pauseMission', { robotId: '1' }], 'recoverMission': () => ['recoverMission', { robotId: '1' }],
  'jobQuery': () => ['jobQuery', { limit: 10 }], 'robotQuery': () => ['robotQuery', { robotId: '1' }], 'containerQueryAll': () => ['containerQueryAll', { mapCode: 'M001' }],
  'chargeRobot': () => ['chargeRobot', { robotId: '1', necessary: 1, targetLevel: 90 }], 'robotMove': () => ['robotMove', { robotId: '1', nodeCode: 'M001-A001-7' }],
};
let apiAtual = 'submitMission';
html($('#apiNome'), Object.keys(EX).map((k) => `<option>${esc(k)}</option>`).join(''));
const carregarEx = () => { const [n, b] = EX[$('#apiNome').value](); apiAtual = n; $('#apiCorpo').value = JSON.stringify(b, null, 2); $('#apiUrl').textContent = `POST ${location.origin}/interfaces/api/amr/${n}`; };
$('#apiNome').onchange = carregarEx; carregarEx();
$('#apiEnviar').onclick = async () => { let corpo; try { corpo = JSON.parse($('#apiCorpo').value); } catch (e) { $('#apiResp').textContent = 'JSON inválido: ' + e.message; return; } const r = await fetch(`interfaces/api/amr/${apiAtual}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'simulador' }, body: JSON.stringify(corpo) }); $('#apiResp').textContent = JSON.stringify(await r.json(), null, 2); };
$('#apiCurl').onclick = () => { const t = `curl -X POST ${location.origin}/interfaces/api/amr/${apiAtual} -H "Content-Type: application/json" -H "Authorization: token" -d '${JSON.stringify(JSON.parse($('#apiCorpo').value || '{}'))}'`; navigator.clipboard?.writeText(t).then(() => aviso('Comando curl copiado.')).catch(() => { $('#apiResp').textContent = t; }); };

// =================================================================== CLP: conexão e tabela de variáveis
$('#btConectar').onclick = async () => { const r = await comando({ tipo: 'conectar', ip: $('#ipClp').value.trim(), porta: +$('#portaClp').value, unitId: +$('#unitId').value, pollMs: +$('#pollMs').value }); if (r.ok) aviso('Conectado ao CLP.'); };
$('#btDesconectar').onclick = () => comando({ tipo: 'desconectar' });
$('#btDemo').onclick = () => comando({ tipo: 'clpDemo', ligar: !(S && S.rede.demo) });
$('#vigiarHb').onchange = (e) => comando({ tipo: 'vigiarHb', v: e.target.checked });
const grupos = [...new Set(TAGS.tags.map((t) => t.grupo))];
html($('#filtroGrupo'), '<option value="">Todos os grupos</option>' + grupos.map((g) => `<option>${g}</option>`).join(''));
$('#slaveTxt').innerHTML = `No CODESYS: <b>Modbus TCP Slave Device</b>, porta ${TAGS.slave.porta}, Unit ID ${TAGS.slave.unitId} · Holding ${TAGS.slave.holding} · Input ${TAGS.slave.input} · Coils ${TAGS.slave.coils} · Discrete ${TAGS.slave.discrete}. Sentido <span style="color:#7fbef5">S→C</span> = o simulador escreve; <span style="color:#ffb48a">C→S</span> = o CLP escreve.`;
function montarTags() { const g = $('#filtroGrupo').value; html($('#tabTags'), '<colgroup><col style="width:36%"><col style="width:11%"><col style="width:17%"><col style="width:20%"><col style="width:16%"></colgroup><tr><th>Variável</th><th>Sent.</th><th>Modbus</th><th>CODESYS</th><th style="text-align:right">Valor</th></tr>' + TAGS.tags.filter((t) => !g || t.grupo === g).map((t) => `<tr class="${t.dir}" data-tag="${t.nome}" title="${esc(t.desc)}"><td>${t.nome}</td><td>${t.dir === 'sim' ? 'S→C' : 'C→S'}</td><td>${t.classico}</td><td>${t.codesys}</td><td class="v">—</td></tr>`).join('')); $('#tabTags')._linhas = null; }
$('#filtroGrupo').onchange = montarTags; montarTags();
$('#btCopiar').onclick = () => { const t = 'Variável\tSentido\tTipo\tTabela Modbus\tEndereço\tClássico\tCODESYS\tEscala\tSignificado\n' + TAGS.tags.map((x) => [x.nome, x.sentido, x.tipo, x.tabela, x.endereco, x.classico, x.codesys, x.escala, x.desc].join('\t')).join('\n'); navigator.clipboard?.writeText(t).then(() => aviso('Tabela copiada: cole no Excel.')).catch(() => aviso('Não consegui copiar.')); };
function desenharTags() {
  const tab = $('#tabTags'); if (!tab._linhas) tab._linhas = [...tab.querySelectorAll('tr[data-tag]')];
  const ent = S.clp.entradas, sai = S.clp.saidas || {};
  for (const tr of tab._linhas) { const n = tr.dataset.tag, t = TAGS.tags.find((x) => x.nome === n); let v = t.dir === 'sim' ? ent[n] : sai[n]; const um = v === true; const txt = v == null ? '—' : typeof v === 'boolean' ? (v ? '1' : '0') : (t.escala > 1 ? `${Math.round(v * t.escala)}` : String(v)); const c = tr.lastElementChild; if (c.textContent !== txt) c.textContent = txt; tr.classList.toggle('um', um); }
}

// =================================================================== missões de treino
const progresso = guarda.ler('kmp.missoes', {}), mem = {};
function desenharMissoes() {
  let mudou = false;
  for (const m of MISSOES) { if (!progresso[m.id]) { try { if (m.check(S, mem)) { progresso[m.id] = true; mudou = true; aviso(`Missão concluída: ${m.titulo}`); } } catch (e) { /* estado ainda incompleto */ } } }
  if (mudou) guarda.gravar('kmp.missoes', progresso);
  html($('#listaMissoes'), MISSOES.map((m) => `<li class="${progresso[m.id] ? 'ok' : ''}"><b>${esc(m.titulo)}</b><span>${m.texto}</span>${m.dica ? `<em>Dica: ${m.dica}</em>` : ''}</li>`).join(''));
}
$('#btZerarMissoes').onclick = () => { for (const k of Object.keys(progresso)) delete progresso[k]; for (const k of Object.keys(mem)) delete mem[k]; guarda.gravar('kmp.missoes', progresso); };

// =================================================================== bancada do instrutor
function modoColocar(forma) { p3d.modoColocar(forma); $('#btCorpo').classList.toggle('ativo', forma === 'corpo'); $('#btPalete').classList.toggle('ativo', forma === 'palete'); $('#dicaColocar').textContent = forma ? 'Agora clique no piso da fábrica, no lugar do obstáculo.' : 'Escolha o obstáculo e clique no piso da fábrica. Clique no obstáculo para tirar.'; }
$('#btCorpo').onclick = () => modoColocar($('#btCorpo').classList.contains('ativo') ? null : 'corpo'); $('#btPalete').onclick = () => modoColocar($('#btPalete').classList.contains('ativo') ? null : 'palete');
$('#btLimpar').onclick = () => comando({ tipo: 'obstaculo', acao: 'limpar' });
$('#fWifi').onchange = (e) => comando({ tipo: 'falha', k: 'wifi', v: e.target.checked }); $('#fScanner').onchange = (e) => comando({ tipo: 'falha', k: 'scannerSujo', v: e.target.checked }); $('#fEstopExt').onchange = (e) => comando({ tipo: 'falha', k: 'estopExterno', v: e.target.checked });
html($('#fQr'), '<option value="0">nenhum</option>' + MAPA.nos.filter((n) => n.tipo === 'via' || n.tipo === 'espera').map((n) => `<option value="${n.n}">${n.n} (${n.qr})</option>`).join(''));
$('#fQr').onchange = (e) => comando({ tipo: 'falha', k: 'qrRuim', v: +e.target.value });
$('#socSet').onchange = (e) => comando({ tipo: 'bateria', v: +e.target.value }); $('#socSet').oninput = (e) => { $('#socTxt').textContent = `${e.target.value} %`; };
$('#escalaBat').onchange = (e) => comando({ tipo: 'escalaBateria', v: +e.target.value });
$('#btReiniciar').onclick = () => { if (confirm('Reiniciar a planta? Os racks, o AMR e os jobs voltam ao início.')) comando({ tipo: 'reiniciarPlanta' }); };
$('#tabRacks').addEventListener('change', (ev) => { const i = ev.target; if (i.dataset.massa) comando({ tipo: 'massaExtra', rack: i.dataset.massa, v: +i.value }); });

// =================================================================== assistente "Comunicação com o CLP"
$('#btAssistente').onclick = () => { $('#assistente').hidden = false; desenharAssistente(true); };
$('#assFechar').onclick = () => { $('#assistente').hidden = true; };
$('#assistente').addEventListener('click', (ev) => { if (ev.target.id === 'assistente') $('#assistente').hidden = true; const b = ev.target.closest('button[data-ass]'); if (!b) return; if (b.dataset.ass === 'demo') comando({ tipo: 'clpDemo', ligar: true }); if (b.dataset.ass === 'demoAuto') { $('#assistente').hidden = true; abrirDemo(); } if (b.dataset.ass === 'conectar') { abrirAba('clp'); $('#btConectar').click(); } if (b.dataset.ass === 'aba') { abrirAba('clp'); $('#assistente').hidden = true; } });
function desenharAssistente() {
  if ($('#assistente').hidden || !S) return; const r = S.rede, sl = TAGS.slave, hb = r.hbClp;
  const p = (ok, titulo, corpo) => `<div class="passo ${ok ? 'ok' : ''}"><h4>${ok ? '✓ ' : ''}${titulo}</h4>${corpo}</div>`;
  html($('#assCorpo'), `<p class="dica">No sistema real quem conversa com o CLP é o serviço ECS do KUKA.AMR Fleet: ele é o <b>cliente (mestre) Modbus TCP</b> e o CLP é o <b>servidor</b> (manual do Fleet 2.16, 5.14.6.1). Aqui é igual: o CODESYS vira servidor e o simulador conecta nele.</p>`
    + p(true, '1 · No CODESYS, crie o servidor Modbus', `<p>Dispositivo → botão direito → <b>Add Device</b> → Ethernet (escolha a placa <b>SIM-HUB</b>, IP 192.168.100.10). Em cima do Ethernet → <b>Add Device</b> → <b>Modbus TCP Slave Device</b>.</p><div class="conf">Porta <b>${sl.porta}</b> · Unit ID <b>${sl.unitId}</b> · Holding registers <b>${sl.holding}</b> · Input registers <b>${sl.input}</b> · Coils <b>${sl.coils}</b> · Discrete inputs <b>${sl.discrete}</b></div><p>Com essas quantidades o CODESYS põe: holding em <code>%IW0</code>, coils a partir de <code>%IX${2 * sl.holding}.0</code>, input em <code>%QW0</code> e discrete a partir de <code>%QX${2 * sl.input}.0</code>.</p>`)
    + p(true, '2 · Cole a GVL_SIM e o programa', `<p>Baixe na aba <b>CLP</b> os arquivos <b>GVL_SIM.st</b> (as ${TAGS.tags.length} variáveis já presas ao endereço com <code>AT</code>) e <b>PRG_AMR.st</b> (programa de exemplo completo). O guia explica bloco a bloco.</p>`)
    + p(r.conectado && !r.demo, '3 · Login, Start e conecte daqui', `<p>Com o CLP em RUN, confira o endereço e clique em Conectar.</p><div class="conf">CLP em <b>${esc(S.cfg.ipClp)}:${S.cfg.portaClp}</b> · Unit ID <b>${S.cfg.unitId}</b> · PollPeriod <b>${S.cfg.pollMs} ms</b> (mínimo de 200 ms no Fleet)</div><button class="botao destaque" data-ass="conectar">Conectar ao CLP</button> <button class="botao" data-ass="aba">Mudar o endereço (aba CLP)</button>${r.ultimoErro && !r.conectado ? `<p style="color:#ff8a82">Último erro: ${esc(r.ultimoErro)}</p>` : ''}`)
    + p(r.conectado && hb != null && !r.clpParado, '4 · Confira a troca de dados', `<div class="conf">Conexão: <b>${r.conectado ? 'aberta com ' + esc(r.alvo) : 'fechada'}</b><br>HB_Fleet (simulador → CLP): <b>${S.clp.entradas.HB_Fleet}</b>, soma 1 por segundo<br>HB_CLP (CLP → simulador): <b>${hb == null ? '—' : hb}</b> ${r.clpParado ? '· <span style="color:#ff8a82">parado: o programa precisa somar o HB_CLP</span>' : ''}<br>Transações Modbus: <b>${r.transacoes}</b> · erros: <b>${r.erros}</b></div>`)
    + p(r.demo, 'Sem CLP agora? Veja uma demonstração', `<p>O botão <b>Demonstração</b> liga um CLP virtual dentro do simulador (127.0.0.46, porta 502) com o mesmo programa do <b>PRG_AMR.st</b>, liga a KMP e dá a partida. Serve para conhecer a fábrica antes de programar.</p><button class="botao demo" data-ass="demoAuto">▶ Demonstração</button> <button class="botao" data-ass="demo">${r.demo ? 'CLP de demonstração ligado' : 'Ligar só o CLP de demonstração'}</button>`));
}

// =================================================================== Mapeamento por SLAM (janela "Mapear (SLAM)")
// A grade (560 x 360 células de 5 cm) é montada no servidor (src/slam.js). Aqui se busca a grade quando a versão muda,
// se desenha por cima a KMP e os pontos que o laser está vendo, e se mandam os comandos (novo, iniciar, parar, salvar, retocar).
const SL = { versao: -1, estados: null, img: null, buscando: false, tBusca: 0, confirma: 0, retoque: 0 };
const telaSlam = $('#slamTela'), gSlam = telaSlam.getContext('2d');
async function slamBuscar() {
  SL.buscando = true; SL.tBusca = performance.now();
  try { const j = await (await fetch('api/slam/mapa')).json(); SL.versao = j.versao; SL.estados = null;
    if (j.rle) { const b = atob(j.rle), e = new Uint8Array(560 * 360); let k = 0; for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i), est = v >> 6, n = (v & 63) + 1; e.fill(est, k, k + n); k += n; } SL.estados = e; }
    const img = gSlam.createImageData(560, 360), d = img.data, COR = [[91, 99, 106], [233, 236, 232], [22, 25, 28]];
    for (let k = 0; k < 560 * 360; k++) { const c = COR[SL.estados ? SL.estados[k] : 0]; d[4 * k] = c[0]; d[4 * k + 1] = c[1]; d[4 * k + 2] = c[2]; d[4 * k + 3] = 255; } SL.img = img;
  } catch (e) { /* tenta de novo na próxima */ }
  SL.buscando = false;
}
function desenharSlam() {
  if ($('#win-slam').hidden || $('#win-slam').classList.contains('min') || !S || !S.slam) return;
  const sl = S.slam, a = S.amr, G = sl.grade, px = (x) => (x - G.x0) / G.res, py = (y) => (y - G.y0) / G.res;
  if (sl.versao !== SL.versao && !SL.buscando && performance.now() - SL.tBusca > 350) slamBuscar();
  if (SL.img) gSlam.putImageData(SL.img, 0, 0); else { gSlam.fillStyle = '#5b636a'; gSlam.fillRect(0, 0, 560, 360); }
  if (!sl.aberto) { gSlam.fillStyle = '#e6eae7'; gSlam.font = '15px sans-serif'; gSlam.textAlign = 'center'; gSlam.fillText('Nenhum mapa aberto. Clique em "Novo mapa".', 280, 180); }
  gSlam.fillStyle = '#ff3b2f'; for (const p of sl.pontos) gSlam.fillRect(px(p[0]) - 1, py(p[1]) - 1, 2, 2);                      // o que o laser vê agora
  gSlam.save(); gSlam.translate(px(a.x), py(a.y)); gSlam.rotate(a.th);                                                         // a KMP: 980 x 686 mm, com a frente marcada
  gSlam.fillStyle = '#f26a1b'; gSlam.strokeStyle = '#fff'; gSlam.lineWidth = 1; gSlam.fillRect(-9.8, -6.86, 19.6, 13.72); gSlam.strokeRect(-9.8, -6.86, 19.6, 13.72);
  gSlam.fillStyle = '#fff'; gSlam.beginPath(); gSlam.moveTo(9, 0); gSlam.lineTo(3, -4.5); gSlam.lineTo(3, 4.5); gSlam.fill(); gSlam.restore();
  gSlam.fillStyle = '#1e2327d9'; gSlam.fillRect(8, 322, 112, 28); gSlam.fillStyle = '#e6eae7'; gSlam.fillRect(14, 342, 100, 2); gSlam.fillRect(14, 338, 2, 6); gSlam.fillRect(112, 338, 2, 6); gSlam.font = '11px sans-serif'; gSlam.textAlign = 'left'; gSlam.fillText('5 m', 18, 335);      // escala
  const pronto = a.energia === 'on' && a.modo === 'MAN';
  html($('#slamInfo'), sl.aberto ? `<span>${sl.ativo ? '<b>● mapeando</b>' : 'parado'}</span><span>piso visto <b>${String(sl.cobertura).replace('.', ',')} %</b></span><span>percorrido <b>${String(sl.dist.toFixed(1)).replace('.', ',')} m</b></span><span>tempo <b>${sl.tempo} s</b></span><span>varreduras <b>${sl.varreduras}</b></span><span class="${sl.salvo ? 'ok' : ''}">${sl.salvo ? 'salvo como “' + esc(sl.nome) + '”' : 'não salvo'}</span>` : '<span>sem mapa aberto</span>');
  if (document.activeElement !== $('#slamPorta')) $('#slamPorta').value = S.planta.porta.local || 'auto';
  const bi = $('#slamIniciar'); bi.textContent = sl.ativo ? 'Parar mapeamento' : 'Iniciar mapeamento'; bi.classList.toggle('destaque', !sl.ativo);
  const bn = $('#slamNovo'); bn.textContent = performance.now() < SL.confirma ? 'Apagar o mapa aberto?' : 'Novo mapa';
  $('#slamSalvar').disabled = !sl.aberto || sl.ativo; $('#slamFerr').disabled = !sl.aberto || sl.ativo; if ($('#slamFerr').disabled && $('#slamFerr').value) $('#slamFerr').value = ''; telaSlam.classList.toggle('ferr', !!$('#slamFerr').value);
  const pend = a.pend || {}, passos = [[pronto, 'Aba AMR: chave em <b>Manutenção (T1/T2)</b> e botão <b>Iniciar</b>.'], [pronto && pend.cabo, 'Abra o <b>Controle remoto</b> e conecte o cabo.'], [sl.ativo || sl.varreduras > 0, 'Clique em <b>Iniciar mapeamento</b>.'], [sl.cobertura >= 85, 'Conduza a KMP por toda a área, até passar de <b>85 %</b> do piso visto.'], [sl.salvo, 'Pare, retoque o que sobrou (pessoas, racks que mudam de lugar) e <b>salve</b>.']];
  html($('#slamMapas'), `<ol class="slam-passos">${passos.map((p) => `<li class="${p[0] ? 'ok' : ''}">${p[0] ? '✓ ' : ''}${p[1]}</li>`).join('')}</ol>` + sl.mapas.map((m) => `<div class="slam-mapa"><span><b>${esc(m.nome)}</b> · ${String(m.cobertura).replace('.', ',')} % do piso · ${String(m.dist).replace('.', ',')} m</span><button class="botao" data-slam="abrir" data-id="${m.id}">Abrir</button><button class="botao" data-slam="apagar" data-id="${m.id}">Apagar</button></div>`).join(''));
}
$('#slamIniciar').onclick = () => comando({ tipo: 'slam', acao: S && S.slam.ativo ? 'parar' : 'iniciar' });
$('#slamNovo').onclick = () => { const sl = S && S.slam; if (sl && sl.aberto && !sl.salvo && sl.varreduras > 0 && performance.now() > SL.confirma) { SL.confirma = performance.now() + 3500; return; } SL.confirma = 0; comando({ tipo: 'slam', acao: 'novo' }); };
$('#slamSalvar').onclick = async () => { const r = await comando({ tipo: 'slam', acao: 'salvar', nome: $('#slamNome').value }); if (r && r.ok) { aviso('Mapa salvo. Ele fica guardado no simulador e aparece na lista da janela.'); $('#slamNome').value = ''; } };
$('#slamMapas').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-slam]'); if (b) comando({ tipo: 'slam', acao: b.dataset.slam, id: b.dataset.id }); });
{ let ativo = false; const retoca = (ev) => { const v = $('#slamFerr').value; if (!v || !S) return; const r = telaSlam.getBoundingClientRect(), G = S.slam.grade, agora = performance.now(); if (agora - SL.retoque < 40) return; SL.retoque = agora;
    comando({ tipo: 'slam', acao: 'retocar', v, r: v === 'parede' ? 0.05 : 0.2, x: G.x0 + (ev.clientX - r.left) / r.width * G.larg * G.res, y: G.y0 + (ev.clientY - r.top) / r.height * G.alt * G.res }); };
  telaSlam.addEventListener('pointerdown', (ev) => { ativo = true; SL.retoque = 0; retoca(ev); try { telaSlam.setPointerCapture(ev.pointerId); } catch (e) { /* sem ponteiro real */ } });
  telaSlam.addEventListener('pointermove', (ev) => { if (ativo) retoca(ev); }); telaSlam.addEventListener('pointerup', () => { ativo = false; }); telaSlam.addEventListener('pointercancel', () => { ativo = false; }); }
$('#slamPorta').onchange = () => comando({ tipo: 'porta', v: $('#slamPorta').value });
$('#slamFerr').onchange = () => { $('#slamDica').textContent = { livre: 'Arraste sobre o que deve virar piso livre.', parede: 'Arraste para desenhar parede.', desconhecido: 'Arraste sobre o que deve voltar a ser "não visto".' }[$('#slamFerr').value] || ''; };

// =================================================================== Demonstração de um clique (CLP virtual com o programa pronto)
// O roteiro roda no servidor (src/demonstracao.js); aqui só se pede para começar ou sair e se mostra o andamento (S.demo).
let demoErroVisto = '', demoEstava = '';
function abrirDemo() { $('#demoJanela').hidden = false; desenharDemo(); }
$('#btDemonstracao').onclick = abrirDemo;
$('#demoFechar').onclick = () => { $('#demoJanela').hidden = true; };
$('#demoJanela').addEventListener('click', (ev) => {
  if (ev.target.id === 'demoJanela') { $('#demoJanela').hidden = true; return; }
  const b = ev.target.closest('button[data-demo]'); if (!b) return;
  if (b.dataset.demo === 'comecar') { demoErroVisto = ''; comando({ tipo: 'demonstracao', ligar: true }); }
  if (b.dataset.demo === 'sair') comando({ tipo: 'demonstracao', ligar: false });
  $('#demoJanela').hidden = true;                 // fecha para a fábrica aparecer; o andamento segue no aviso do meio da cena e no botão do topo
});
function desenharDemo() {
  if ($('#demoJanela').hidden || !S || !S.demo) return; const D = S.demo, R = S.rede;
  const feito = (i) => D.ativa || (D.preparando && D.etapa > i + 1), agora = (i) => D.preparando && D.etapa === i + 1;
  const lista = D.passos.map((t, i) => `<div class="passo ${feito(i) ? 'ok' : agora(i) ? 'agora' : ''}"><h4>${feito(i) ? '✓ ' : agora(i) ? '▸ ' : ''}${i + 1} · ${esc(t)}</h4></div>`).join('');
  const topo = D.ativa ? '<p><b>A demonstração está ligada.</b> O CLP virtual cuida das chamadas, das liberações das estações, da porta e do muting da célula. O que foi feito:</p>'
    : '<p>Serve para <b>mostrar a fábrica funcionando sem CODESYS</b>. Um <b>CLP virtual</b> roda dentro do simulador com o programa já pronto (o mesmo do arquivo <b>PRG_AMR.st</b>), e o simulador faz sozinho, na ordem, o que você faria à mão:</p>';
  const notas = (R.conectado && !R.demo && !D.ativa ? `<p class="demo-nota alerta">O seu CLP (${esc(R.alvo)}) será <b>desconectado</b> enquanto a demonstração estiver ligada.</p>` : '')
    + (D.erro ? `<p class="demo-nota erro">Parou no passo ${D.etapa}: ${esc(D.erro)}</p>` : '')
    + (D.ativa ? '<p class="demo-nota">Para a aula de verdade, <b>saia da demonstração</b> e conecte o seu CLP pela aba <b>CLP</b>. A KMP continua ligada; sem CLP, as saídas vão para o estado seguro.</p>'
      : '<p class="demo-nota">Leva uns 10 segundos: a KMP demora 6 s para inicializar, como a de verdade. Na aula, quem faz esse programa é o aluno, no CLP dele: aqui é só demonstração.</p>');
  const botoes = D.ativa ? '<button class="botao destaque" data-demo="sair">Sair da demonstração</button><button class="botao" data-demo="fechar">Fechar</button>'
    : D.preparando ? '<button class="botao" data-demo="sair">Cancelar</button><button class="botao" data-demo="fechar">Fechar e acompanhar</button>'
      : `<button class="botao destaque" data-demo="comecar">${D.erro ? 'Tentar de novo' : 'Começar a demonstração'}</button><button class="botao" data-demo="fechar">Fechar</button>`;
  html($('#demoCorpo'), topo + lista + notas + `<div class="demo-botoes">${botoes}</div>`);
}

// =================================================================== desenho periódico (10 vezes por segundo)
const COR_LED = { apagada: '#1c1f21', azul: '#1e7bff', verde: '#19e06b', roxa: '#a23cff', vermelha: '#ff2a20', branca: '#f4f6ff', amarela: '#ffc21a', 'amarela-branca': 'linear-gradient(90deg,#ffc21a 50%,#f4f6ff 50%)' };
const MODO_TXT = { AUT: 'Automático', MAN: 'Manutenção', FREIO: 'Liberação do freio' };
let ultFala = 0, tDom = 0, cfgCarregada = false;
function desenhar() {
  const a = S.amr, F = S.fleet, P = S.planta, R = S.rede, clp = S.clp.saidas || {};
  // ---- chips
  const cr = $('#chipRede'); cr.textContent = R.conectado ? (R.demo ? 'CLP demo' : `CLP ${R.alvo.split(' ')[0]}`) + (R.clpParado ? ' · HB parado' : '') : R.desejada ? 'CLP: reconectando…' : 'Sem CLP'; cr.className = 'chip ' + (R.conectado ? (R.clpParado ? 'alerta' : 'ok') : R.desejada ? 'alerta' : '');
  const cb = $('#chipRobo'); cb.textContent = `Fleet: ${F.robo.statusTxt} (${F.robo.status})`; cb.className = 'chip ' + (F.robo.status === 7 ? 'erro' : F.robo.status === 2 ? '' : F.robo.status === 4 ? 'info' : 'ok');
  const modoTxt = a.energia === 'off' ? 'Desligada' : a.energia === 'standby' ? 'Stand-by' : a.energia === 'boot' ? 'Inicializando' : a.modo === 'MAN' ? (a.pend.t2 ? 'Manutenção T2' : 'Manutenção T1') : a.modo ? MODO_TXT[a.modo] : 'Aguarda Iniciar';
  const cm = $('#chipModo'); cm.textContent = modoTxt; cm.className = 'chip ' + (a.modo === 'AUT' ? 'ok' : a.energia === 'off' ? '' : 'alerta');
  const cbat = $('#chipBat'); cbat.textContent = `${fmt(a.soc, 0)} % · ${fmt(a.tensao, 1)} V${a.carregando ? ' ⚡' : ''}`; cbat.className = 'chip ' + (a.soc < 20 ? 'erro' : a.soc < 30 ? 'alerta' : '');
  $('#chipVel').textContent = `${fmt(a.v, 2)} m/s`;
  const job = F.jobs.find((j) => j.code === F.atual); const cj = $('#chipJob'); cj.textContent = job ? `${job.code.length > 14 ? job.code.slice(0, 13) + '…' : job.code} · ${Math.min(job.i + 1, job.n)}/${job.n}` : 'Sem job'; cj.title = job ? `${job.nome} · ${job.statusTxt}` : ''; cj.className = 'chip ' + (job ? (job.status === 50 ? 'erro' : job.status === 25 ? 'alerta' : 'info') : '');
  // ---- HUD
  $('#hudCor').style.background = COR_LED[a.led.cor] || '#1c1f21'; $('#hudCor').style.opacity = a.led.modo === 'pisca' ? ((Date.now() % 1000) < 500 ? 1 : 0.15) : 1;
  $('#hudLed').textContent = `Fita de LED: ${a.led.cor.replace('-', ' / ')}${a.led.modo === 'pisca' ? ' piscando' : a.led.modo === 'pulsa' ? ' pulsando' : a.led.modo === 'flash' ? ' (um piscar)' : ''} · ${a.led.txt}`;
  const cp = a.campo_; $('#hudCampo').textContent = a.energia === 'on' && a.modo === 'AUT' ? `Campo de proteção ${cp.tipo === 'appcase' ? cp.nivel : cp.tipo === 'giro' ? 'de rotação' : 'nível ' + cp.nivel + (a.comCarga ? ' com carga' : ' sem carga')}: ${Math.round(cp.frente * 1000)} mm à frente, ${Math.round(cp.lateral * 1000)} mm nas laterais${a.dObst != null && a.dObst < 4 ? ' · obstáculo a ' + fmt(a.dObst, 2) + ' m' : ''}` : a.modo === 'MAN' ? 'Detecção de pessoas ANULADA (T1/T2): o operador responde pela segurança' : '';
  if (a.fala && a.fala.id !== ultFala) { ultFala = a.fala.id; const hf = $('#hudFala'); hf.textContent = `🔊 “${a.fala.txt}”`; hf.hidden = false; clearTimeout(hf._t); hf._t = setTimeout(() => { hf.hidden = true; }, 3500); $('#fala').textContent = `“${a.fala.txt}”`;
    if (a.volume > 0 && 'speechSynthesis' in window) { try { const u = new SpeechSynthesisUtterance(a.fala.txt); u.lang = 'pt-BR'; u.volume = a.volume / 100; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* sem voz */ } } }
  // ---- aviso central
  const D = S.demo || {}; if (D.ativa && demoEstava === 'preparando') aviso('Demonstração ligada: o CLP virtual está no comando. Para sair, clique no botão verde do topo.'); demoEstava = D.preparando ? 'preparando' : D.ativa ? 'ativa' : '';
  const bd = $('#btDemonstracao'); bd.textContent = D.ativa ? '■ Demonstração ligada' : D.preparando ? `Preparando ${D.etapa} de ${D.total}…` : '▶ Demonstração'; bd.classList.toggle('ativo', !!(D.ativa || D.preparando));
  const av = $('#avisoClp'); if (D.preparando && av._manual) { clearTimeout(tAviso); av._manual = false; }      // o andamento da demonstração passa na frente dos avisos rápidos
  if (!av._manual) { let t = ''; if (D.preparando) t = `Demonstração, passo ${D.etapa} de ${D.total}: ${esc(D.txt)}…`; else if (D.erro && D.erro !== demoErroVisto) t = `Demonstração interrompida: ${esc(D.erro)} <button class="botao" id="avDemo">Tentar de novo</button><button class="botao" id="avOk">OK</button>`; else if (!R.conectado && !R.desejada) t = 'Sem CLP: portas, esteiras e liberações ficam em 0 e o AMR espera nas estações. <button class="botao demo" id="avDemo">▶ Demonstração</button>'; else if (R.clpParado) t = 'HB_CLP parado: o Fleet trata o CLP como parado e mantém as saídas em estado seguro.'; else if (R.conectado && !clp.H1_Verde && a.modo === 'AUT') t = 'CLP conectado. Ligue o sistema na botoeira <b>S1</b> (Painel QC-01).'; if (av._t !== t) { av._t = t; av.innerHTML = t; const b = $('#avDemo'); if (b) b.onclick = abrirDemo; const o = $('#avOk'); if (o) o.onclick = () => { demoErroVisto = D.erro; }; } av.hidden = !t; }

  // ---- 5 vezes por segundo: o resto da lateral
  if (performance.now() - tDom < 190) return; tDom = performance.now();
  // painel KMP
  $('#btStandby').classList.toggle('on', a.energia !== 'off'); const pisca = (Date.now() % 1000) < 500;
  const startPisca = a.energia === 'standby' || (a.energia === 'on' && (a.modo !== a.chave)); $('#btStart').classList.toggle('on', a.energia === 'on' ? (startPisca ? pisca : true) : a.energia === 'standby' ? pisca : false);
  $('#btReset').classList.toggle('on', a.energia === 'on' && (a.emerg ? pisca : !(a.precisaReset || a.bumper || a.erro)));
  $('#chave').className = 'pk-chave ' + a.chave; $$('#modos button').forEach((b) => { b.classList.toggle('sel', b.dataset.chave === a.chave); b.classList.toggle('ativo', a.energia === 'on' && b.dataset.chave === a.modo); });
  $$('[data-estop]').forEach((b) => b.classList.toggle('on', !!a.estop[+b.dataset.estop])); $('#btCabo').classList.toggle('on', a.pend.cabo);
  $('#empurra').hidden = !(a.modo === 'FREIO' && a.freioSolto);
  $('#dicaPainel').textContent = a.energia === 'off' ? 'Pressione o stand-by para ligar.' : a.energia === 'standby' ? 'Pressione Iniciar para inicializar.' : a.energia === 'boot' ? `Inicializando… ${Math.max(0, 6 - a.tBoot).toFixed(0)} s` : a.emerg ? 'Emergência pressionada: solte o botão.' : a.precisaReset || a.bumper || a.erro ? `Segure o Reset por 2 s${a.tReset > 0 ? ' (' + a.tReset.toFixed(1) + ' s)' : ''}.` : a.modo !== a.chave ? 'Pressione Iniciar para confirmar o modo.' : a.modo === 'AUT' && !a.localizado ? 'Não posicionada: leve até um código QR.' : '';
  // estado
  const noA = noPorN(a.noAtual || a.ultimoNo);
  html($('#tabAmr'), [
    ['Fita de LED', `<span style="display:inline-block;width:26px;height:9px;border-radius:4px;vertical-align:middle;background:${COR_LED[a.led.cor]}"></span> ${esc(a.led.txt)}`], ['Modo de operação', modoTxt + (a.modo === 'FREIO' ? (a.freioSolto ? ' · freios liberados' : ' · freios aplicados') : '')],
    ['Posicionamento', a.energia !== 'on' ? '—' : a.localizado ? `nó ${a.noAtual || a.ultimoNo}${noA && noA.ext ? ' (' + noA.ext + ')' : ''} · QR ${noA ? noA.qr : ''}` : a.sobreQR ? 'sobre um código QR' : 'NÃO posicionada'],
    ['Pose', `X ${fmt(a.x * 1000)} mm · Y ${fmt(a.y * 1000)} mm · ${fmt(a.th * 180 / Math.PI, 1)}°`], ['Velocidade', `${fmt(a.v, 3)} m/s · giro ${fmt(a.w * 180 / Math.PI, 1)} °/s`],
    ['Campo de proteção', a.modo === 'AUT' ? `${cp.tipo === 'appcase' ? cp.nivel : cp.tipo === 'giro' ? 'rotação' : 'nível ' + cp.nivel} · ${Math.round(cp.frente * 1000)} × ${Math.round(cp.lateral * 1000)} mm${a.paradaSeg ? ' · VIOLADO' : ''}` : a.modo === 'MAN' ? 'anulado (T1/T2)' : '—'],
    ['AppCase', a.appCase ? `AppCase ${a.appCase} ativo · 0,3 m/s${a.appCase === 3 ? ' · ' + a.tAppCase + ' s de 120 s' : ' · sem limite de tempo'}` : 'nenhum'], ['Obstáculo à frente', a.dObst == null ? 'nada até 4 m' : `${fmt(a.dObst, 2)} m${a.obst ? ' · AGUARDANDO' : ''}`],
    ['Elevação', `${fmt(a.lift * 1000, 0)} mm de 80 mm${a.rack ? ' · rack ' + a.rack : ''}`], ['Detecção de carga', a.comCarga ? 'com carga (1,5 m/s máx.)' : 'sem carga (2,0 m/s máx.)'],
    ['Motores', `E ${fmt(a.tempE, 1)} °C · D ${fmt(a.tempD, 1)} °C · elev. ${fmt(a.tempLift, 1)} °C`], ['Operação', `${fmt(a.odometro, 1)} m · ${a.liftVezes} elevações · ${a.giros} giros`],
    ['Erro', a.erro ? `<span style="color:#ff8a82">${esc(a.erro.txt)}</span>` : a.bumper ? '<span style="color:#ff8a82">Colisão de para-choque</span>' : a.emerg ? '<span style="color:#ff8a82">Parada de emergência</span>' : 'nenhum'],
  ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(''));
  html($('#batLeds'), a.ledsBat.map((l, i) => `<i class="${l === 'on' ? 'on' : l === 'pisca1' ? (pisca ? 'verm' : '') : l === 'pisca2' ? (Date.now() % 500 < 250 ? 'on' : '') : ''}" title="Indicador ${i + 1}"></i>`).join(''));
  $('#batTxt').textContent = `${fmt(a.soc, 1)} % · ${fmt(a.tensao, 2)} V · ${a.corrente >= 0 ? '+' : ''}${fmt(a.corrente, 1)} A${a.carregando ? ' · carregando' : ''}`;
  if (document.activeElement !== $('#volume')) $('#volume').value = a.volume; $('#volTxt').textContent = a.volume ? `${a.volume} % (fala pelo PC)` : 'mudo (padrão de fábrica)';
  touch.desenhar(S); desenharPend(a); desenharCarregador(P.carregador, a); desenharQc(P, clp);
  // Fleet
  if (!$('#aba-fleet').hidden) {
    desenharMapa();
    html($('#tabRobo'), [['Robô', `ID ${F.robo.id} · ${F.robo.tipo}`], ['Status', `${F.robo.statusTxt} (${F.robo.status})${F.pausado ? ' · PAUSADO' : ''}`], ['Nó', `${noA ? noA.codigo : '—'}${noA && noA.ext ? ' · ' + noA.ext : ''}`], ['Contêiner', a.rack || '—'], ['Recarga', F.carga.ativa ? `até ${F.carga.alvo} %${F.carga.forcada ? ' · completa forçada' : F.carga.manual ? ' · manual' : ''}` : 'não'], ['Pedidos ao CLP', Object.entries(F.pedidos).filter(([, v]) => v).map(([k]) => k).join(', ') || 'nenhum']].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(''));
    html($('#jobs'), F.jobs.length ? F.jobs.map((j) => { const p = j.passo || {}, atual = j.code === F.atual; const alvo = j.alvo ? noPorN(j.alvo) : null;
      return `<div class="job ${atual ? 'atual' : ''} ${j.interno ? 'interno' : ''}"><div class="job-l1"><b>${esc(j.code)}</b><span>${esc(j.nome)}</span><span class="st s${j.status}">${j.statusTxt} · ${j.status}</span></div>
        <div class="passos">${Array.from({ length: j.n }, (_, i) => `<i class="${i < j.i || j.status === 30 ? 'ok' : i === j.i && atual ? 'agora' : ''}"></i>`).join('')}</div>
        <div class="job-l2">${j.origem}${j.status < 30 || j.status === 50 ? ` · passo ${Math.min(j.i + 1, j.n)}/${j.n}: ${p.actionType || 'MOVE'} em ${esc(alvo ? (alvo.ext || alvo.codigo) : p.position || '')}` : ''}${j.dur != null ? ' · ' + j.dur + ' s' : ''}${j.container ? ' · rack ' + j.container : ''}${j.msg ? `<br><em>${esc(j.msg)}</em>` : ''}</div>
        ${j.status < 30 || j.status === 50 ? `<button class="botao" data-acao="cancelar" data-modo="FORCE" data-code="${esc(j.code)}">Cancelar (FORCE)</button>${atual && j.status !== 50 ? `<button class="botao" data-acao="cancelar" data-modo="NORMAL" data-code="${esc(j.code)}">Cancelar (NORMAL)</button>` : ''}${j.status === 50 ? `<button class="botao" data-acao="recuperar">Recuperar</button>` : ''}${/operationFeedback/.test(j.msg) ? `<button class="botao destaque" data-acao="feedback" data-code="${esc(j.code)}">Liberar (operationFeedback)</button>` : ''}` : ''}</div>`; }).join('') : '<p class="dica">Nenhum job. Use um fluxo de trabalho acima, uma botoeira de chamada (com o CLP) ou a API.</p>');
    if (!cfgCarregada || !$$('[data-cfg]').includes(document.activeElement)) { cfgCarregada = true; $$('[data-cfg]').forEach((i) => { if (i === document.activeElement) return; const v = F.cfg[i.dataset.cfg]; if (i.type === 'checkbox') i.checked = !!v; else if (String(i.value) !== String(v)) i.value = v; }); }
    html($('#callbacks'), F.callbacks.length ? F.callbacks.map((c) => `<div>${fmt(c.t, 1)} s · <b>${c.missionStatus}</b> · ${esc(c.missionCode)} · ${esc(c.currentPosition)}${c.containerCode ? ' · ' + esc(c.containerCode) : ''}</div>`).join('') : 'nenhum ainda');
  }
  // CLP
  if (!$('#aba-clp').hidden) {
    desenharTags();
    html($('#redeTxt'), `Conexão: <b class="${R.conectado ? 'ok' : R.desejada ? 'alerta' : ''}">${R.conectado ? 'aberta · ' + esc(R.alvo) : R.desejada ? 'tentando ' + esc(R.alvo) + '…' : 'fechada'}</b>${R.demo ? ' · <b>CLP de demonstração</b> em 127.0.0.1:' + R.demoPorta : ''}<br>Transações <b>${R.transacoes}</b> · escritas <b>${R.escritas}</b> · erros <b class="${R.erros ? 'erro' : ''}">${R.erros}</b> · quedas <b>${R.quedas}</b><br>HB_Fleet <b>${S.clp.entradas.HB_Fleet}</b> · HB_CLP <b class="${R.clpParado ? 'erro' : ''}">${R.hbClp == null ? '—' : R.hbClp}${R.clpParado ? ' (parado)' : ''}</b>${R.ultimoErro ? `<br><span class="erro">${esc(R.ultimoErro)}</span>` : ''}`);
    $('#btDemo').textContent = R.demo ? 'Desligar CLP de demonstração' : 'Ligar CLP de demonstração'; $('#btDemo').classList.toggle('ativo', R.demo);
    for (const [id, k] of [['ipClp', 'ipClp'], ['portaClp', 'portaClp'], ['unitId', 'unitId'], ['pollMs', 'pollMs']]) { const i = $('#' + id); if (document.activeElement !== i && !i._tocado) { i.value = S.cfg[k]; } i.oninput = () => { i._tocado = true; }; }
    $('#vigiarHb').checked = R.vigiarHb;
  }
  if (!$('#aba-missoes').hidden || (Date.now() % 1000) < 220) desenharMissoes();
  if (!$('#aba-bancada').hidden) {
    $('#fWifi').checked = S.falhas.wifi; $('#fScanner').checked = S.falhas.scannerSujo; $('#fEstopExt').checked = S.falhas.estopExterno; if (document.activeElement !== $('#fQr')) $('#fQr').value = S.falhas.qrRuim;
    if (document.activeElement !== $('#socSet')) { $('#socSet').value = Math.round(a.soc); $('#socTxt').textContent = `${fmt(a.soc, 0)} %`; } if (document.activeElement !== $('#escalaBat')) $('#escalaBat').value = S.cfg.escalaBateria;
    if (!$('#tabRacks').contains(document.activeElement)) html($('#tabRacks'), '<tr><th>Rack</th><th>Modelo</th><th>Onde</th><th>Nível</th><th>Massa</th><th>Extra (kg)</th></tr>' + P.racks.map((r) => `<tr><td>${r.codigo}</td><td>${r.modelo}</td><td>${r.erguido ? 'no AMR' : (noPorN(r.no) || {}).ext || r.no}</td><td class="v">${Math.round(r.nivel * 100)} %</td><td class="v" style="${r.massa > 600 ? 'color:#ff8a82' : ''}">${r.massa} kg</td><td><input type="number" min="0" max="800" step="50" value="${Math.max(0, r.massa - Math.round((MAPA.modelos[r.modelo].tara + MAPA.modelos[r.modelo].cargaCheia * r.nivel)))}" data-massa="${r.codigo}" style="width:64px"></td></tr>`).join(''));
    html($('#tabKpi'), [['Linha · produtos montados', P.linha.montados], ['Linha · passaram sem kit', P.linha.semKit], ['Linha · tempo parada', P.linha.tParada + ' s'], ['Injetora · peças produzidas', P.inj.produzidas], ['Injetora · peças no chão', P.inj.noChao], ['Célula · peças alimentadas', P.cel.feitas], ['Célula · segurança', P.cel.falha || 'ok'], ['Porta', P.porta.falha || 'ok']].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(''));
    html($('#diario'), S.eventos.slice().reverse().map((e) => `<div class="${e.nivel}"><span>${fmt(e.t, 1)} s</span>${esc(e.txt)}</div>`).join(''));
  }
  desenharAssistente(); desenharDemo(); desenharSlam();
}

// =================================================================== estado ao vivo
const ev = new EventSource('api/eventos');
ev.addEventListener('v', (m) => vrTela.poses(JSON.parse(m.data)));
ev.onmessage = (m) => { S = JSON.parse(m.data); p3d.atualizar(S); desenhar(); if (document.activeElement !== $('#vrInterage')) $('#vrInterage').checked = S.vrInterage !== false; };
ev.onerror = () => { const c = $('#chipRede'); c.textContent = 'Simulador desconectado'; c.className = 'chip erro'; };
