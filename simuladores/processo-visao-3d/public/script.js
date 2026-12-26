/**
 * Simulador de Processo com Sistema de Visão 3D — tela (Socket.IO + cena 3D Three.js + imagem da câmera)
 * front → back: connect_plc · disconnect_plc · set_polling_rate · set_config · write_coil
 * back → front: status_update · config_update · polling_rate_update · io_status · log
 * A cena só DESENHA: toda a física vem do servidor (evento 'estado').
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ligarModelo } from './modelo3d.js';
import { desenharAoVivo, desenharVisao } from './camera.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from './vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

// cenário 3D escolhido pelo aluno: realista ou tradicional, o escuro das primeiras aulas (os dois recebem o mesmo estado do processo)
const { Cena3D } = await import(ligarModelo('processovisao') === 'tradicional' ? './cena3d-tradicional.js' : './cena3d.js');

// =====================================================================
//  CENA 3D: em cena3d.js (visual repaginado; mesma interface)
// =====================================================================

// =====================================================================
//  INTERFACE
// =====================================================================
const socket = io();
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

let cena = null;
let cfg = null;
let conectado = false;
let ultFlash = null, ultResultado = null, numInspecao = 0;
let ultimaCaptura = null, capturaAte = 0, flashEm = 0;   // CAPTURA fica na tela por CAPTURA_MS no modo Auto
const CAPTURA_MS = 2000;
let ultDesenhoCam = 0, ultTexturaCam = 0;
let editandoMapa = false;
const canvasVisao = $('#canvasVisao');
desenharVisao(canvasVisao, null);

// ---------- painel: índices 0 = LIGA, 1 = DESLIGA, 2 = EMERGÊNCIA
function botaoMomentaneo(el, index) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('pressionado');
    socket.emit('write_coil', { index, value: true });
  });
  const soltar = () => {
    if (!el.classList.contains('pressionado')) return;
    el.classList.remove('pressionado');
    socket.emit('write_coil', { index, value: false });
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => el.addEventListener(ev, soltar));
}
botaoMomentaneo($('#btLiga'), 0);
botaoMomentaneo($('#btDesliga'), 1);
$('#btEmerg').addEventListener('click', () => {
  const travar = !$('#btEmerg').classList.contains('acionada');
  $('#btEmerg').classList.toggle('acionada', travar);
  socket.emit('write_coil', { index: 2, value: travar });
});
const lamp = (sel, on) => $(sel).classList.toggle('on', !!on);

// ---------- sirene (bipe a cada borda de subida)
let audio = null, sireneAnt = false;
function bipe() {
  if (!$('#chkSom').checked) return;
  try {
    audio ||= new AudioContext();
    const osc = audio.createOscillator(), ganho = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    ganho.gain.setValueAtTime(0.05, audio.currentTime);
    ganho.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.18);
    osc.connect(ganho).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.2);
  } catch { /* sem áudio */ }
}

// ---------- produção
$('#chkAuto').addEventListener('change', e => socket.emit('alimentacao', { auto: e.target.checked }));
$('#rngIntervalo').addEventListener('input', e => {
  $('#outIntervalo').textContent = `${e.target.value} s`;
  socket.emit('alimentacao', { intervalo: Number(e.target.value) });
});
$('#rngDefeito').addEventListener('input', e => {
  $('#outDefeito').textContent = `${e.target.value}%`;
  socket.emit('alimentacao', { defeitoPct: Number(e.target.value) });
});
$('#btPecaBoa').addEventListener('click', () => socket.emit('inserirPeca', { bom: true }));
$('#btPecaRuim').addEventListener('click', () => socket.emit('inserirPeca', { bom: false }));
$('#btZerar').addEventListener('click', () => socket.emit('zerarContadores'));
$('#btResetar').addEventListener('click', () => {
  if (confirm('Resetar o simulador?\n\nTodas as peças serão removidas e os contadores zerados.')) socket.emit('resetar_simulador');
});
// Servidor confirmou o reset: limpa câmera, contagem de inspeções e eventos da tela
socket.on('simulador_resetado', () => {
  numInspecao = 0;
  ultResultado = 0;
  ultimaCaptura = null;
  capturaAte = 0;
  desenharVisao(canvasVisao, null);
  cena?.atualizarTexturaVisao();
  $('#log').innerHTML = '';
});
socket.on('alimentacao', a => {
  $('#chkAuto').checked = a.auto;
  $('#rngIntervalo').value = a.intervalo; $('#outIntervalo').textContent = `${a.intervalo} s`;
  $('#rngDefeito').value = a.defeitoPct; $('#outDefeito').textContent = `${a.defeitoPct}%`;
});

// ---------- comunicação
$('#btConectar').addEventListener('click', () => {
  const ip = $('#inIp').value.trim();
  const port = Number($('#inPorta').value) || 502;
  if (!ip) return toast('Informe o IP do CLP.', true);
  $('#btConectar').disabled = true;
  $('#btConectar').textContent = 'Conectando…';
  socket.emit('connect_plc', { ip, port });
});
$('#btDesconectar').addEventListener('click', () => socket.emit('disconnect_plc'));
function aplicarPolling() { socket.emit('set_polling_rate', Math.max(50, Number($('#inPolling').value) || 200)); }
$('#btPolling').addEventListener('click', aplicarPolling);
$('#inPolling').addEventListener('keydown', e => { if (e.key === 'Enter') aplicarPolling(); });
$('#chkSim').addEventListener('change', e => socket.emit('set_simulacao', e.target.checked));

socket.on('status_update', ({ connected }) => {
  conectado = connected;
  $('#btConectar').disabled = connected;
  $('#btConectar').textContent = 'Conectar';
  $('#btDesconectar').disabled = !connected;
  $('#inIp').disabled = connected;
  $('#inPorta').disabled = connected;
  $('#ledConexao').classList.toggle('on', connected);
  $('#chkSim').disabled = connected;
  atualizarChips();
});
socket.on('polling_rate_update', ms => { $('#inPolling').value = ms; });
socket.on('modbus_stats', st => {
  $('#stCiclos').textContent = st.ciclos;
  $('#stLeit').textContent = st.leituras;
  $('#stEscr').textContent = st.escritas;
  $('#stCiclo').textContent = st.connected ? `${st.cicloMs} ms` : '—';
});
socket.on('io_status', arr => {
  $$('#corpoCoils tr.saida').forEach(tr => tr.querySelector('.led').classList.toggle('on', !!arr[Number(tr.dataset.index)]));
});

// ---------- mapa de endereços
function montarTabela() {
  const corpo = $('#corpoCoils');
  corpo.innerHTML = '';
  const grupo = titulo => corpo.insertAdjacentHTML('beforeend', `<tr class="grupo"><td colspan="3">${titulo}</td></tr>`);
  grupo('Escritas · cliente → CLP · coil (FC5)');
  cfg.sinais.escritas.forEach((s, i) => corpo.insertAdjacentHTML('beforeend', `
    <tr class="entrada" data-index="${i}">
      <td><i class="led"></i></td>
      <td class="nome">${s.rotulo}<small>${i} · ${s.nome}</small></td>
      <td class="end"><input type="number" min="0" max="65535" value="${cfg.writeAddresses[i]}"></td>
    </tr>`));
  grupo('Leituras · CLP → cliente · input (FC2) ou coil (FC1)');
  cfg.sinais.leituras.forEach((s, i) => {
    const r = cfg.readAddresses[i];
    corpo.insertAdjacentHTML('beforeend', `
    <tr class="saida" data-index="${i}">
      <td><i class="led"></i></td>
      <td class="nome">${s.rotulo}<small>${i} · ${s.nome}</small></td>
      <td class="end">
        <select><option value="input"${r.type === 'input' ? ' selected' : ''}>input</option><option value="coil"${r.type === 'coil' ? ' selected' : ''}>coil</option></select>
        <input type="number" min="0" max="65535" value="${r.address}">
      </td>
    </tr>`);
  });
  corpo.querySelectorAll('input, select').forEach(el => el.addEventListener('input', () => { editandoMapa = true; }));
}
$('#btSalvarMapa').addEventListener('click', () => {
  const writeAddresses = $$('#corpoCoils tr.entrada').map(tr => Number(tr.querySelector('input').value));
  const readAddresses = $$('#corpoCoils tr.saida').map(tr => ({ address: Number(tr.querySelector('input').value), type: tr.querySelector('select').value }));
  socket.emit('set_config', { writeAddresses, readAddresses }, resp => {
    if (resp?.success) { editandoMapa = false; toast('Mapa salvo.'); }
    else toast((resp?.erros || ['Mapa inválido.']).join(' '), true);
  });
});
$('#btPadraoMapa').addEventListener('click', () => {
  const p = cfg.padrao;
  $$('#corpoCoils tr.entrada').forEach((tr, i) => { tr.querySelector('input').value = p.writeAddresses[i]; });
  $$('#corpoCoils tr.saida').forEach((tr, i) => {
    tr.querySelector('input').value = p.readAddresses[i].address;
    tr.querySelector('select').value = p.readAddresses[i].type;
  });
  editandoMapa = true;
  toast('Endereços padrão preenchidos. Clique em "Salvar mapa".');
});

socket.on('config_update', c => {
  cfg = c;
  if (!cena) { cena = new Cena3D($('#cena'), canvasVisao, c.geometria); cena.atualizarTexturaVisao(); }
  if (!conectado) { $('#inIp').value = c.ip; $('#inPorta').value = c.port; }
  $('#chkSim').checked = c.simulacao;
  if (!editandoMapa) montarTabela();
  atualizarChips();
});

function atualizarChips() {
  const modo = $('#chipModo'), cx = $('#chipConexao');
  if (conectado) {
    modo.textContent = 'Modbus TCP'; modo.className = 'chip info';
    cx.textContent = `CLP ${$('#inIp').value}:${$('#inPorta').value}`; cx.className = 'chip ok';
  } else if (cfg?.simulacao) {
    modo.textContent = 'Simulação'; modo.className = 'chip aviso';
    cx.textContent = 'CLP virtual'; cx.className = 'chip ok';
  } else {
    modo.textContent = 'Modbus TCP'; modo.className = 'chip info';
    cx.textContent = 'Desconectado'; cx.className = 'chip erro';
  }
}

// ---------- estado da máquina (~30 Hz)
// ---------- realidade virtual: janela do QR Code e espelho do óculos (a cena só existe depois do primeiro 'config_update')
const CAMPO_VR = / · campo à vista$/;                                              // marca que o celular põe no nome do ponto quando o campo da câmera está à vista
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'procvisaoPC' }),
  cena: { espelho(p) { if (!cena || !cena.espelho) return; cena.espelho(p ? { ...p, ponto: p.ponto.replace(CAMPO_VR, '') } : null); cena.campoVisao(!!p && CAMPO_VR.test(p.ponto)); } },
  chave: 'procvisao',
}); ligarMesaVR();
socket.on('vr_poses', lista => vr.poses(lista));

socket.on('estado', est => {
  if (!cena) return;
  cena.atualizar(est);
  atualizarCamDinamica(est);
  const io = est.io;
  lamp('#lpSistema', io.LAMP_SISTEMA);
  lamp('#lpOk', io.LAMP_VERDE);
  lamp('#lpNg', io.LAMP_VERMELHA);
  lamp('#lpAlarme', io.LAMP_AMARELA);
  lamp('#lpSirene', io.SIRENE);
  if (io.SIRENE && !sireneAnt) bipe();
  sireneAnt = !!io.SIRENE;
  $('#btEmerg').classList.toggle('acionada', !!io.BT_EMERGENCIA);

  const v = est.visao;
  const agora = performance.now();
  if (ultFlash !== null && v.flashSeq !== ultFlash) {
    cena.flash();
    flashEm = agora;
    const f = $('#flash');
    f.classList.remove('ativo'); void f.offsetWidth; f.classList.add('ativo');
  }
  ultFlash = v.flashSeq;
  if (v.resultadoSeq !== ultResultado) {
    if (ultResultado !== null && v.resultadoSeq > 0) {
      numInspecao++;
      ultimaCaptura = { ...v };
      capturaAte = agora + CAPTURA_MS;
    }
    ultResultado = v.resultadoSeq;
  }
  // Escolhe o que a câmera mostra: Auto = ao vivo, e a captura fica CAPTURA_MS após cada inspeção
  // Redesenha no máx. 15 quadros/s; o monitor 3D é atualizado no máx. 5 vezes/s (poupa a placa de vídeo)
  if (agora - ultDesenhoCam >= 66) {
    ultDesenhoCam = agora;
    const modoCam = $('#selCamModo').value;
    const mostrarCaptura = modoCam === 'captura' || (modoCam === 'auto' && agora < capturaAte);
    if (mostrarCaptura) desenharVisao(canvasVisao, ultimaCaptura, numInspecao);
    else desenharAoVivo(canvasVisao, est, cfg.geometria, numInspecao, Math.max(0, 1 - (agora - flashEm) / 180));
    if (agora - ultTexturaCam >= 200) { ultTexturaCam = agora; cena.atualizarTexturaVisao(); }
  }

  const c = est.contadores;
  $('#cTotal').textContent = c.total;
  $('#cOk').textContent = c.ok;
  $('#cNg').textContent = c.ng;
  $('#cRend').textContent = c.ok + c.ng ? `${Math.round(100 * c.ok / (c.ok + c.ng))}%` : '—';

  const chip = $('#chipEstado');
  if (io.BT_EMERGENCIA) { chip.textContent = 'Emergência'; chip.className = 'chip erro'; }
  else if (est.clp) { chip.textContent = est.clp.nomeEstado + (est.clp.sistemaOn ? '' : ' · desligado'); chip.className = `chip ${est.clp.sistemaOn ? 'ok' : ''}`; }
  else { chip.textContent = io.LAMP_SISTEMA ? 'Sistema ligado' : 'Sistema desligado'; chip.className = `chip ${io.LAMP_SISTEMA ? 'ok' : ''}`; }

  $$('#corpoCoils tr.entrada').forEach(tr => {
    tr.querySelector('.led').classList.toggle('on', !!io[cfg.sinais.escritas[Number(tr.dataset.index)].nome]);
  });
});

// ---------- vistas e rótulos
function marcarVista(nome) { $$('.vistas button[data-vista]').forEach(x => x.classList.toggle('ativo', x.dataset.vista === nome)); }
$$('.vistas button[data-vista]').forEach(b => b.addEventListener('click', () => {
  vr.sairDoEspelho();                                                              // quem clica numa vista volta a mandar na câmera
  if ($('#chkCamDin').checked) { $('#chkCamDin').checked = false; salvarPref('camDin', false); } // escolha manual desliga o modo dinâmico
  marcarVista(b.dataset.vista);
  cena?.definirVista(b.dataset.vista);
}));

// ---------- câmera dinâmica: segue a peça pelos sensores S1 → S2 → S3
// Cada borda de subida gera um "pedido" de vista. A vista atual fica no mínimo CAM_MIN_MS
// e não sai enquanto a etapa estiver acontecendo (inspeção/rejeito ou ciclo do robô).
const EVENTOS_CAM = [
  { sinal: 'S1_ENTRADA', vista: 'entrada', prio: 1, validade: 1500 },
  { sinal: 'S2_INSPECAO', vista: 'inspecao', prio: 2, validade: 2500 },
  { sinal: 'S3_SAIDA', vista: 'robo', prio: 3, validade: 3000 },
];
const CAM_MIN_MS = 2500, CAM_OCIOSA_MS = 8000;
const camDin = { ant: {}, atual: 'geral', desde: 0, pedidos: {}, ultimoEvento: 0 };

function etapaEmAndamento(vista, io, est) {
  if (vista === 'inspecao') return io.VISAO_TRIGGER || io.CILINDRO_REJEITO || est.visao.processando;
  if (vista === 'robo') return io.ROBO_PICK || est.robo.ativo;
  return false;
}

function irVistaDinamica(nome) {
  camDin.atual = nome;
  camDin.desde = performance.now();
  marcarVista(nome);
  cena.definirVista(nome);
}

function atualizarCamDinamica(est) {
  const io = est.io, agora = performance.now();
  for (const e of EVENTOS_CAM) {
    const on = !!io[e.sinal];
    if (on && !camDin.ant[e.sinal]) { camDin.pedidos[e.vista] = { ...e, em: agora }; camDin.ultimoEvento = agora; }
    camDin.ant[e.sinal] = on;
  }
  if (!$('#chkCamDin').checked || vr.espelhando()) return;                        // com o espelho ligado, quem manda na câmera é a cabeça de quem está de óculos
  if (etapaEmAndamento(camDin.atual, io, est)) { camDin.ultimoEvento = agora; return; }
  if (agora - camDin.desde < CAM_MIN_MS) return;

  let melhor = null;
  for (const [vista, p] of Object.entries(camDin.pedidos)) {
    if (agora - p.em > p.validade || vista === camDin.atual) { delete camDin.pedidos[vista]; continue; }
    if (!melhor || p.prio > melhor.prio) melhor = p;
  }
  if (melhor) { delete camDin.pedidos[melhor.vista]; irVistaDinamica(melhor.vista); }
  else if (camDin.atual !== 'geral' && agora - camDin.ultimoEvento > CAM_OCIOSA_MS) irVistaDinamica('geral'); // parado → visão geral
}

$('#chkCamDin').addEventListener('change', e => {
  salvarPref('camDin', e.target.checked);
  camDin.pedidos = {};
  if (e.target.checked && cena) irVistaDinamica('geral');
});

// Preferências da tela (só neste navegador)
function salvarPref(chave, valor) { try { localStorage.setItem(`simvisao.${chave}`, JSON.stringify(valor)); } catch { /* sem armazenamento */ } }
function lerPref(chave, padrao) { try { const v = localStorage.getItem(`simvisao.${chave}`); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } }
$('#chkCamDin').checked = lerPref('camDin', false);
$('#chkRotulos').addEventListener('change', e => cena?.mostrarRotulos(e.target.checked));

// ---------- log ("[hh:mm:ss] mensagem"; cor pelo conteúdo)
function nivel(msg) {
  if (/ERRO|EMERGÊNCIA/i.test(msg)) return 'erro';
  if (/rejeitada|NG|Desconectado|desativada|aguarde/i.test(msg)) return 'aviso';
  if (/Conectado|OK|aprovada|salvo|ativada/i.test(msg)) return 'ok';
  return '';
}
socket.on('log', linha => {
  const m = /^\[([^\]]+)\]\s*(.*)$/.exec(linha) || [null, '', linha];
  const li = document.createElement('li');
  li.className = nivel(m[2]);
  li.innerHTML = '<time></time><span></span>';
  li.querySelector('time').textContent = m[1];
  li.querySelector('span').textContent = m[2];
  const ul = $('#log');
  ul.prepend(li);
  while (ul.children.length > 120) ul.lastChild.remove();
});
socket.on('disconnect', () => {
  $('#chipConexao').textContent = 'Servidor offline';
  $('#chipConexao').className = 'chip erro';
});

let timerToast;
function toast(msg, erro = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `ver${erro ? ' erro' : ''}`;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { t.className = ''; }, 3200);
}
