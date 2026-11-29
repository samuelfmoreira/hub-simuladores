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
import { Cena3D } from './cena3d.js';

// =====================================================================
//  IMAGEM DA CÂMERA (canvas 2D, também usado como textura no monitor 3D)
//  Dois modos: AO VIVO (o que está sob a câmera agora) e CAPTURA (resultado da inspeção)
// =====================================================================
const CAM_ESC = 74 / 0.35;          // px por metro: o disco (raio 0,35 m) aparece com raio 74 px
const CAM_TOPO = 26, CAM_RODAPE = 26;

function fundoCamera(c, W, H, deslocPx = 0) {
  c.fillStyle = '#07090c'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#16191e'; c.fillRect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE);
  c.strokeStyle = 'rgba(255,255,255,.05)';
  const passo = 18, ini = ((deslocPx % passo) + passo) % passo;   // taliscas da correia andam com o motor
  for (let x = ini; x < W; x += passo) { c.beginPath(); c.moveTo(x, CAM_TOPO); c.lineTo(x, H - CAM_RODAPE); c.stroke(); }
}

function barraTopo(c, W, texto, aoVivo) {
  c.fillStyle = '#0d1014'; c.fillRect(0, 0, W, CAM_TOPO);
  c.font = '600 11px ui-monospace, Consolas, monospace';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = '#8d96a4';
  c.fillText(texto, 10, 13);
  if (aoVivo) {
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(W - 62, 13, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fca5a5'; c.fillText('AO VIVO', W - 54, 13);
  }
}

function rodape(c, W, H, texto, cor = '#8d96a4') {
  c.fillStyle = '#0d1014'; c.fillRect(0, H - CAM_RODAPE, W, CAM_RODAPE);
  c.fillStyle = cor; c.font = '600 11px ui-monospace, Consolas, monospace';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText(texto, 10, H - 13);
}

// Disco metálico com furo central e 6 furos; devolve a posição dos furos (para as ferramentas)
function desenharDisco(c, cx, cy, R, defeito, variante) {
  const g = c.createRadialGradient(cx - R * 0.27, cy - R * 0.32, R * 0.13, cx, cy, R);
  g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.7, '#b9c0c8'); g.addColorStop(1, '#8a929c');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e9edf1'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#050608'; c.beginPath(); c.arc(cx, cy, R * 0.5, 0, Math.PI * 2); c.fill();
  const furos = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 - Math.PI / 2;
    const fx = cx + Math.cos(a) * R * 0.75, fy = cy + Math.sin(a) * R * 0.75;
    const falta = defeito === 'furo_faltante' && i === variante;
    furos.push({ fx, fy, falta });
    if (!falta) { c.fillStyle = '#050608'; c.beginPath(); c.arc(fx, fy, R * 0.14, 0, Math.PI * 2); c.fill(); }
  }
  if (defeito === 'risco') {
    const a = variante * Math.PI / 6;
    c.strokeStyle = 'rgba(40,30,25,.85)'; c.lineWidth = 2.2; c.beginPath();
    c.moveTo(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55);
    c.quadraticCurveTo(cx + Math.cos(a + 0.5) * R * 0.85, cy + Math.sin(a + 0.5) * R * 0.85, cx + Math.cos(a + 0.9) * R * 0.95, cy + Math.sin(a + 0.9) * R * 0.95);
    c.stroke();
  }
  return furos;
}

// AO VIVO: desenha a correia, as peças e o empurrador na posição real (dados do servidor)
function desenharAoVivo(cv, est, G, numInspecao, flash) {
  const c = cv.getContext('2d', { willReadFrequently: true }); // canvas na CPU: upload barato para a textura 3D
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, R = G.R * CAM_ESC;
  fundoCamera(c, W, H, est.correia * CAM_ESC);
  c.save();
  c.beginPath(); c.rect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE); c.clip();

  // empurrador do cilindro (entra pela parte de baixo da imagem)
  const face = G.CIL_Z_RECUADO - est.cilindro * G.CIL_CURSO;
  const yFace = cy + face * CAM_ESC;
  const xCil = cx + (G.X_CIL - G.X_VISAO) * CAM_ESC, larg = G.CIL_MEIA_LARG * 2 * CAM_ESC;
  c.fillStyle = '#1d4ed8'; c.fillRect(xCil - larg / 2, yFace, larg, 10);
  c.fillStyle = '#9aa1aa'; c.fillRect(xCil - 4, yFace + 10, 8, H);

  // peças sobre a correia (e as que estão sendo empurradas)
  let sob = null;
  for (const p of est.pecas) {
    if (!['esteira', 'queda_rejeito'].includes(p.estado)) continue;
    const px = cx + (p.x - G.X_VISAO) * CAM_ESC, py = cy + p.z * CAM_ESC;
    if (px < -R || px > W + R) continue;
    desenharDisco(c, px, py, R, p.defeito, p.variante);
    if (Math.abs(p.x - G.X_VISAO) < 0.3 && p.estado === 'esteira') sob = p;
  }
  c.restore();

  // janela de busca da ferramenta (fixa)
  c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeStyle = sob ? 'rgba(96,165,250,.9)' : 'rgba(96,165,250,.45)';
  c.strokeRect(cx - R - 10, cy - R - 10, (R + 10) * 2, (R + 10) * 2);
  c.setLineDash([]);

  if (flash > 0) { c.fillStyle = `rgba(255,255,255,${0.75 * flash})`; c.fillRect(0, CAM_TOPO, W, H - CAM_TOPO - CAM_RODAPE); }

  barraTopo(c, W, `CAM 01 · INSP #${String(numInspecao).padStart(4, '0')}`, true);
  const texto = est.visao.processando ? 'Capturando e processando...'
    : sob ? `Peça #${sob.id} na janela · aguardando trigger` : 'Sem peça na janela · aguardando trigger';
  rodape(c, W, H, texto, sob ? '#93c5fd' : '#8d96a4');
}

// CAPTURA: imagem congelada no trigger, com as ferramentas de inspeção e o resultado
function desenharVisao(cv, v, numInspecao = 0) {
  const c = cv.getContext('2d', { willReadFrequently: true }); // canvas na CPU: upload barato para a textura 3D
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, R = 74;
  fundoCamera(c, W, H);
  barraTopo(c, W, `CAM 01 · INSP #${String(numInspecao).padStart(4, '0')}`, false);

  if (!v || !v.resultadoSeq) {
    c.fillStyle = '#5e6774'; c.textAlign = 'center';
    c.fillText('AGUARDANDO TRIGGER', cx, cy);
    c.textAlign = 'left';
    rodape(c, W, H, 'Sem imagem');
    return;
  }

  const temPeca = v.bom !== null;
  const furos = temPeca ? desenharDisco(c, cx, cy, R, v.defeito, v.variante) : [];
  // ferramentas de inspeção
  c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeStyle = 'rgba(96,165,250,.8)';
  c.strokeRect(cx - R - 10, cy - R - 10, (R + 10) * 2, (R + 10) * 2);
  c.setLineDash([]);
  for (const f of furos) {
    c.strokeStyle = f.falta ? '#ef4444' : '#22c55e'; c.lineWidth = f.falta ? 2.5 : 1.5;
    c.beginPath(); c.arc(f.fx, f.fy, R * 0.2, 0, Math.PI * 2); c.stroke();
  }
  if (v.defeito === 'risco') {
    const a = v.variante * Math.PI / 6 + 0.45;
    c.strokeStyle = '#ef4444'; c.lineWidth = 2.5;
    c.strokeRect(cx + Math.cos(a) * R * 0.78 - 24, cy + Math.sin(a) * R * 0.78 - 24, 48, 48);
  }
  const ok = v.resultado === 'OK';
  c.fillStyle = ok ? '#16a34a' : '#dc2626';
  c.beginPath(); c.roundRect(W - 70, 4, 62, 18, 4); c.fill();
  c.fillStyle = '#fff'; c.font = '800 12px ui-monospace, Consolas, monospace'; c.textAlign = 'center';
  c.fillText(v.resultado, W - 39, 13.5);
  c.textAlign = 'left';
  const furosOk = furos.filter(f => !f.falta).length;
  const texto = !temPeca ? 'Nenhuma peça na janela'
    : v.defeito === 'furo_faltante' ? `Furos ${furosOk}/6 · FURO FALTANTE`
    : v.defeito === 'risco' ? 'Furos 6/6 · RISCO DETECTADO' : 'Furos 6/6 · Superfície OK';
  rodape(c, W, H, `Peça #${v.pecaId ?? '-'} · ${texto}`, ok ? '#86efac' : '#fca5a5');
}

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
function marcarVista(nome) { $$('.vistas button').forEach(x => x.classList.toggle('ativo', x.dataset.vista === nome)); }
$$('.vistas button').forEach(b => b.addEventListener('click', () => {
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
  if (!$('#chkCamDin').checked) return;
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
