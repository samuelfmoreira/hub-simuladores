/*
 * ============================================================================
 *   SIMULADOR UR5e  —  Universal Robots e-Series (PolyScope 5)
 *   Servidor Node.js: controlador do robô + Modbus TCP + EtherNet/IP + Web
 * ============================================================================
 *   Uso:   node server.js [--http 3010] [--modbus 502] [--modbus-celula 503] [--ip 0.0.0.0] [--ip-celula IP] [--sem-eip] [--vr 8010] [--sem-vr]
 *   Abra:  http://localhost:3010           (Teach Pendant + célula 3D)
 *          http://localhost:3010/clp.html  (CLP virtual: scanner EtherNet/IP e mestre Modbus)
 *          http://localhost:3010/celula.html (mapa Modbus da célula)
 *   Realidade virtual no celular (óculos tipo VR Box): botão "Realidade virtual" na vista 3D.
 *          O celular entra por HTTPS na porta da tela + 5000 (3010 -> 8010), porque o giroscópio só funciona em página segura.
 *          --vr <porta> ou SIM_VR_PORT troca a porta; --sem-vr ou SIM_SEM_VR=1 desliga. O celular só observa: não comanda nada.
 * ============================================================================
 *
 *   [HUB] Contrato do HUB de Simuladores (modelo-simulador/CONTRATO.md):
 *     SIM_HTTP_PORT  porta da tela escolhida pelo HUB (sozinho: 3010)
 *     SIM_IP         IP do robô na rede virtual SIM-HUB: Modbus TCP e EtherNet/IP escutam aqui
 *     SIM_MODBUS     porta do servidor Modbus TCP do robô (502)
 *     SIM_IP_CELULA  IP próprio da célula (192.168.100.27): com ele o Modbus da célula fica na porta 502 desse IP;
 *                    sem ele, fica na porta 503 do IP do robô
 *     Os dados do usuário (instalação e programas) ficam em data/, apagada pelo "Restaurar original" do HUB.
 *     A tela escuta em todas as placas; os argumentos --http, --modbus, --modbus-celula, --ip e --ip-celula continuam valendo e têm prioridade.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const express = require('express');
const { Server } = require('socket.io');

const { Robo, DEG } = require('./src/robo.js');
const { programaExemplo, garantirIds } = require('./src/programa.js');
const { ModbusServidorUR } = require('./src/modbus-servidor.js');
const { ClienteModbusUR } = require('./src/modbus-cliente.js');
const { AdapterEIP, ScannerEIP, HubIO, decodificarT2O } = require('./src/eip.js');
const { ModbusCelula } = require('./src/modbus-celula.js');
const { ClpCelulaModbus } = require('./src/clp-celula.js');
const { criarVR } = require('./src/vr-servidor.js');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

// ---------------- argumentos ----------------
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PORTA_HTTP = +arg('http', process.env.SIM_HTTP_PORT || 3010);
// [HUB] porta do Modbus e IP do robô vêm do HUB (SIM_MODBUS e SIM_IP); os argumentos têm prioridade
const PORTA_MODBUS = +arg('modbus', process.env.SIM_MODBUS || 502);
const HOST = arg('ip', process.env.SIM_IP || '0.0.0.0');
const SEM_EIP = process.argv.includes('--sem-eip');
// [HUB] a célula ganha IP próprio (SIM_IP_CELULA) e, nele, a porta 502: no HUB todo servidor Modbus fica na 502 do seu endereço.
// Sem esse IP, vale o original: porta 503 no IP do robô.
const IP_CELULA_HUB = process.env.SIM_IP_CELULA || '';
const PORTA_MB_CELULA = +arg('modbus-celula', IP_CELULA_HUB ? 502 : 503);
const HOST_CELULA = arg('ip-celula', IP_CELULA_HUB || HOST);
const PORTA_VR = +arg('vr', process.env.SIM_VR_PORT || 0) || undefined;          // realidade virtual (HTTPS); padrão: porta da tela + 5000
const SEM_VR = process.argv.includes('--sem-vr') || process.env.SIM_SEM_VR === '1';

// [HUB] os dados do usuário ficam em data/ (padrão do HUB). Quem já usava a pasta dados/ continua com os seus programas.
const DIR_DADOS = path.join(__dirname, 'data');
try { const antiga = path.join(__dirname, 'dados'); if (fs.existsSync(antiga) && !fs.existsSync(DIR_DADOS)) fs.renameSync(antiga, DIR_DADOS); } catch (e) { /* segue com data/ nova */ }
const DIR_PROG = path.join(DIR_DADOS, 'programas');
fs.mkdirSync(DIR_PROG, { recursive: true });

// ---------------- núcleo ----------------
const robo = new Robo();
const mbServidor = new ModbusServidorUR(robo, { porta: PORTA_MODBUS, host: HOST });
const mbCliente = new ClienteModbusUR(robo);
const mbCelula = new ModbusCelula(robo.celula, { porta: PORTA_MB_CELULA, host: HOST_CELULA });
const hostLocal = (h) => (h === '0.0.0.0' ? '127.0.0.1' : h);
const clpCel = new ClpCelulaModbus(robo.celula, {
  robo: { host: hostLocal(HOST), porta: () => mbServidor.portaReal || PORTA_MODBUS },
  celula: { host: hostLocal(HOST_CELULA), porta: () => mbCelula.portaReal || PORTA_MB_CELULA },
});
const hub = new HubIO(HOST);
const adapter = new AdapterEIP(robo, hub, { host: HOST });
const scanner = new ScannerEIP(hub);

// ---------------- persistência da instalação ----------------
const ARQ_INST = path.join(DIR_DADOS, 'instalacao.json');
function salvarInstalacao() {
  const inst = {
    tcpOffset: robo.tcpOffset, payload: robo.payload, nomes: robo.io.nomes, acoesEntrada: robo.io.acoesEntrada, acoesSaida: robo.io.acoesSaida,
    eip: { habilitado: robo.fieldbus.eip.habilitado, acaoPerda: robo.fieldbus.eip.acaoPerda }, permitirExplicito: robo.fieldbus.permitirExplicito,
    modbusServidor: robo.fieldbus.modbusServidor, modbusCliente: mbCliente.exportar(), limites: robo.limites,
    controleRemotoHabilitado: robo.controleRemotoHabilitado, programa: robo.programa.arvore.nome, processo: robo.celula.id,
    ligacaoCelula: robo.celula.ligacao, mapasCelula: robo.celula.mapasPers,
  };
  fs.mkdirSync(DIR_PROG, { recursive: true });   // [HUB] a pasta pode ter sido apagada pelo "Restaurar original"
  fs.writeFileSync(ARQ_INST, JSON.stringify(inst, null, 2));
}
let _tSalvar = null;
const salvarDepois = () => { clearTimeout(_tSalvar); _tSalvar = setTimeout(salvarInstalacao, 800); };
function carregarInstalacao() {
  if (!fs.existsSync(ARQ_INST)) return false;
  try {
    const i = JSON.parse(fs.readFileSync(ARQ_INST, 'utf8'));
    if (i.mapasCelula) robo.celula.mapasPers = i.mapasCelula;
    if (i.ligacaoCelula === 'clp') robo.celula.ligacao = 'clp';
    if (i.processo) robo.celula.trocar(i.processo);   // primeiro o processo (define nomes de sinais e TCP padrão)
    else robo.celula.setLigacao(robo.celula.ligacao);
    if (i.tcpOffset) robo.tcpOffset = i.tcpOffset;
    if (i.payload) robo.payload = i.payload;
    if (i.nomes) Object.assign(robo.io.nomes, i.nomes);
    if (i.acoesEntrada) robo.io.acoesEntrada = i.acoesEntrada;
    if (i.acoesSaida) robo.io.acoesSaida = i.acoesSaida;
    if (i.eip) Object.assign(robo.fieldbus.eip, i.eip);
    if (i.permitirExplicito != null) robo.fieldbus.permitirExplicito = i.permitirExplicito;
    if (i.modbusServidor) robo.fieldbus.modbusServidor = i.modbusServidor;
    if (i.limites) robo.limites = i.limites;
    if (i.controleRemotoHabilitado != null) robo.controleRemotoHabilitado = i.controleRemotoHabilitado;
    if (i.modbusCliente) mbCliente.configurar(i.modbusCliente);
    if (i.programa) { const a = path.join(DIR_PROG, i.programa + '.json'); if (fs.existsSync(a)) robo.programa.carregar(JSON.parse(fs.readFileSync(a, 'utf8'))); }
    return true;
  } catch (e) { console.log('Instalação inválida:', e.message); return false; }
}
function salvarPrograma(nome) {
  const arv = robo.programa.arvore;
  if (nome) arv.nome = nome.replace(/[^\w\-]/g, '_');
  fs.mkdirSync(DIR_PROG, { recursive: true });   // [HUB]
  fs.writeFileSync(path.join(DIR_PROG, arv.nome + '.json'), JSON.stringify(arv, null, 1));
  salvarDepois();
  return arv.nome;
}

if (!carregarInstalacao() || !robo.programa.arvore.filhos.length) {
  robo.programa.carregar(programaExemplo(robo, robo.celula));
  salvarPrograma();
}

// ---------------- CLP virtual (lógica de demonstração) ----------------
const clp = {
  marcha: false,   // "botão Liga" da linha: só com a marcha ligada o CLP virtual manda Iniciar e libera ciclos
  auto: false, o2t: { mascaraSlider: false, slider: 1, mascaraDO: 0, do: 0, boolIn0: 0, boolIn1: 0, intIn: Array(24).fill(0), floatIn: Array(24).fill(0) },
  passo: 'parado', pulsoIniciar: 0,
  modo: 'eip',     // 'eip' = fala com o robô por EtherNet/IP; 'modbus' = modo "CLP comanda a célula" (Modbus no robô e na célula)
};
function pararCLPVirtual() { clp.auto = false; clp.marcha = false; if (clp.modo === 'modbus') clpCel.parar(); clp.modo = 'eip'; }
setInterval(() => {
  if (clp.modo === 'modbus') { clpCel.marcha = clp.marcha; clp.passo = clpCel.passo; return; }
  if (!clp.auto || scanner.estadoTxt !== 'conectado' || !scanner.t2o) return;
  const t = decodificarT2O(scanner.t2o);
  // Rede: Iniciar (bit 0) em pulso quando o robô está pronto e o programa não roda
  const pronto = t.modoRobo === 7 && (t.statusSeg & 3);
  const executando = !!(t.statusRobo & 2);
  let b0 = clp.o2t.boolIn0;
  if (clp.marcha && pronto && !executando && Date.now() - clp.pulsoIniciar > 3000) { b0 |= 1; clp.pulsoIniciar = Date.now(); }
  else if (Date.now() - clp.pulsoIniciar > 300) b0 &= ~1;
  // Libera ciclo (bit 1): o CLP libera sempre que o robô está pronto (sem alarme na linha)
  if (pronto && clp.marcha) b0 |= 2; else b0 &= ~2;
  clp.o2t.boolIn0 = b0;
  clp.passo = !clp.marcha ? 'Marcha DESLIGADA (Stop/Pausa no pendant) — ligue a marcha para dar partida' : executando ? `Robô em ciclo — peças: ${t.intOut[0]}` : pronto ? 'Robô pronto — enviando Iniciar' : 'Aguardando robô pronto (Normal)';
  scanner.definirO2T(clp.o2t);
}, 50);

// ---------------- Web ----------------
const app = express();
// realidade virtual: /api/vr (janela do QR Code) e /api/vr/pose (pose da cabeça, para o espelho). Vem antes do express.json porque lê o corpo por conta própria.
app.use((req, res, next) => { if (fluxoVR.tratar(req, res, decodeURIComponent((req.url || '/').split('?')[0]))) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, decodeURIComponent((req.url || '/').split('?')[0]))) return; next(); });
app.use(express.json({ limit: '5mb' }));
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/estado', (req, res) => res.json(robo.estado()));
app.get('/api/cena', (req, res) => res.json(robo.celula.dadosCena()));
app.get('/api/processos', (req, res) => res.json({ atual: robo.celula.id, lista: robo.celula.lista() }));
app.get('/api/eip', (req, res) => res.json(adapter.diagnostico()));
// mapa Modbus da célula com valores ao vivo (página /celula.html)
app.get('/api/celula', (req, res) => {
  const c = robo.celula;
  res.json({
    ligacao: c.ligacao, processo: c.id, nome: c.def.nome, ipRobo: adapter.ip, portaRobo: mbServidor.portaReal,
    servidor: mbCelula.estado(), clp: { modo: clp.modo, auto: clp.auto, marcha: clp.marcha, passo: clp.passo },
    mapa: (c.mapa || []).map(x => Object.assign({}, x, { valor: c.ligacao === 'clp' ? c.lerCelula(x) : null })),
  });
});
app.post('/api/celula/ligacao', (req, res) => { trocarLigacao(req.body.v); telas.emit('programa', robo.programa.arvore); telas.emit('config', configuracao()); res.json({ ok: true }); });
app.post('/api/celula/mapa', (req, res) => { const er = robo.celula.personalizarMapa(req.body.chave, req.body); if (!er) salvarDepois(); res.json(er ? { ok: false, erro: er } : { ok: true }); });
app.post('/api/celula/padrao', (req, res) => { robo.celula.restaurarMapa(); salvarDepois(); res.json({ ok: true }); });            // diagnóstico do adapter EtherNet/IP (página /eip.html)
app.get('/api/roteiro/:id', (req, res) => { const r = robo.celula.roteiro(req.params.id === 'atual' ? null : req.params.id); if (r) res.json(r); else res.status(404).json({ erro: 'processo não encontrado' }); });
const srvHttp = http.createServer(app);
const io = new Server(srvHttp);
// Realidade virtual no celular: segunda porta, HTTPS, que atende a mesma tela e a mesma API (certificado próprio em data/vr-certificado.json) [HUB] data/ no lugar de dados/.
const vr = criarVR({
  atender: app, portaTela: PORTA_HTTP, pastaDados: DIR_DADOS, ipSim: HOST, nome: 'Simulador UR5e',
  log: (t) => console.log('[RV] ' + t), porta: PORTA_VR, semGravar: process.env.SIM_SEM_GRAVAR === '1', desligada: SEM_VR,
});
if (vr.servidor()) io.attach(vr.servidor());      // o celular está em https://, então o estado ao vivo chega a ele por wss:// nesta mesma porta
const telas = io.except('vr');                     // tudo que só interessa à tela do PC (programa, registro, configuração, comunicação) não vai para os celulares

// Troca o processo industrial da célula. modo 'meu' = programa do aluno (treinamento); 'solucao' = exemplo pronto
function trocarProcesso(id, modo) {
  if (robo.programa.arvore.filhos.length) { try { salvarPrograma(); } catch (e) { /* */ } }   // guarda o programa atual
  robo.programa.parar('troca de processo');
  if (robo.mov) robo.pararMovimento(0.2);
  if (!robo.celula.trocar(id)) return false;
  if (modo === 'solucao') robo.programa.carregar(robo.celula.solucao());
  else {
    const arq = path.join(DIR_PROG, 'meu_' + id + '.json');
    robo.programa.carregar(fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : { nome: 'meu_' + id, loopSempre: true, variaveisIniciais: [], filhos: [] });
  }
  robo.registrar('info', `Processo industrial selecionado: ${robo.celula.def.nome}.`, 'Célula');
  salvarDepois();
  return true;
}

function ajusteRapido(cb) {
  if (robo.celula.ligacao === 'clp') return ajusteRapidoCelula(cb);
  if (clp.modo === 'modbus') pararCLPVirtual();
  robo.programa.carregar(programaExemplo(robo, robo.celula));
  robo.fieldbus.eip.habilitado = true;
  robo.fieldbus.eip.acaoPerda = 'pausar';
  robo.io.acoesEntrada.bin0 = 'iniciar';
  robo.controleRemotoHabilitado = true;
  robo.remoto = true;
  robo.celula.reiniciar();
  if (robo.emergenciaAtiva()) { cb && cb({ ok: false, erro: 'Libere a parada de emergência primeiro.' }); return; }
  if (robo.modoSeg === 3) robo.liberarParadaProtetiva();
  const seguir = async () => {
    try {
      if (scanner.estadoTxt !== 'conectado') await scanner.conectar(adapter.ip === '0.0.0.0' ? '127.0.0.1' : adapter.ip, { rpi: 20, tipo: 'owner' });
      clp.auto = true; clp.marcha = true;
      robo.registrar('info', 'Ajuste rápido: CLP virtual conectado por EtherNet/IP e em modo automático.', 'Demo');
      cb && cb({ ok: true });
    } catch (e) { cb && cb({ ok: false, erro: e.message }); }
  };
  if (robo.modoRobo === 3) { robo.ligar(); setTimeout(() => { robo.liberarFreios(); setTimeout(seguir, 1500); }, 2900); }
  else if (robo.modoRobo === 5) { robo.liberarFreios(); setTimeout(seguir, 1500); }
  else seguir();
  salvarDepois();
}

// Ajuste rápido no modo "CLP comanda a célula": o CLP virtual fala Modbus com o robô E com a célula
function ajusteRapidoCelula(cb) {
  robo.programa.carregar(programaExemplo(robo, robo.celula));
  robo.fieldbus.modbusServidor.habilitado = true;
  robo.io.acoesEntrada.bin0 = 'iniciar';
  robo.io.acoesSaida.bout1 = 'altaExecutando';    // Robo_Executando: o CLP sabe se o programa está rodando
  robo.controleRemotoHabilitado = true;
  robo.remoto = true;
  robo.celula.reiniciar();
  if (robo.emergenciaAtiva()) { cb && cb({ ok: false, erro: 'Libere a parada de emergência primeiro.' }); return; }
  if (robo.modoSeg === 3) robo.liberarParadaProtetiva();
  const seguir = async () => {
    try {
      if (scanner.estadoTxt === 'conectado') await scanner.desconectar();   // senão o EtherNet/IP sobrescreve os bits que o Modbus escreve
      clp.modo = 'modbus'; clp.auto = true; clp.marcha = true;
      clpCel.marcha = true; clpCel.iniciar();
      robo.registrar('info', 'Ajuste rápido: CLP virtual comandando o robô e a célula por Modbus TCP (dois servidores).', 'Demo');
      cb && cb({ ok: true });
    } catch (e) { cb && cb({ ok: false, erro: e.message }); }
  };
  if (robo.modoRobo === 3) { robo.ligar(); setTimeout(() => { robo.liberarFreios(); setTimeout(seguir, 1500); }, 2900); }
  else if (robo.modoRobo === 5) { robo.liberarFreios(); setTimeout(seguir, 1500); }
  else seguir();
  salvarDepois();
}

function trocarLigacao(v) {
  pararCLPVirtual();
  robo.programa.parar('troca da ligação da célula');
  const eraSolucao = /^sol_/.test(robo.programa.arvore.nome || '');
  robo.celula.setLigacao(v);
  if (eraSolucao) robo.programa.carregar(robo.celula.solucao());
  robo.registrar('info', v === 'clp' ? 'Célula comandada pelo CLP: esteiras, máquina e sensores agora estão no Modbus da célula (porta ' + mbCelula.portaReal + ').' : 'Célula na fiação do robô: sensores nas DI e atuadores nas DO do robô.', 'Célula');
  salvarDepois();
}

// Stop/Pausa no pendant com o CLP virtual em automático: desliga a "marcha" do CLP,
// senão ele reenviaria o comando Iniciar e o programa voltaria a rodar sozinho.
function desligarMarcha(origem) {
  if (!clp.auto || !clp.marcha) return;
  clp.marcha = false; clpCel.marcha = false;
  if (clp.modo !== 'modbus') { clp.o2t.boolIn0 &= ~3; scanner.definirO2T(clp.o2t); }
  robo.registrar('info', `CLP virtual: marcha desligada pelo ${origem} do pendant. Para dar partida de novo, ligue a marcha do CLP virtual (botão no topo da tela).`, 'Demo');
}

function mbUmaVez(op) { // mestre Modbus avulso (página do CLP virtual)
  return new Promise((res) => {
    const s = net.connect({ host: op.host || '127.0.0.1', port: op.porta || mbServidor.portaReal || 502 });
    const t0 = Date.now();
    const fim = (r) => { clearTimeout(to); s.destroy(); res(r); };
    const to = setTimeout(() => fim({ ok: false, erro: 'timeout' }), 1500);
    s.on('error', (e) => fim({ ok: false, erro: e.message }));
    s.on('connect', () => {
      const fc = +op.fc, a = +op.endereco, n = +op.qtd || 1;
      let pdu;
      if (fc === 1 || fc === 2 || fc === 3 || fc === 4) { pdu = Buffer.alloc(5); pdu[0] = fc; pdu.writeUInt16BE(a, 1); pdu.writeUInt16BE(n, 3); }
      else if (fc === 5) { pdu = Buffer.alloc(5); pdu[0] = 5; pdu.writeUInt16BE(a, 1); pdu.writeUInt16BE(+op.valor ? 0xff00 : 0, 3); }
      else if (fc === 6) { pdu = Buffer.alloc(5); pdu[0] = 6; pdu.writeUInt16BE(a, 1); pdu.writeUInt16BE((+op.valor) & 0xffff, 3); }
      else return fim({ ok: false, erro: 'função não suportada nesta tela' });
      const q = Buffer.alloc(7 + pdu.length);
      q.writeUInt16BE(1, 0); q.writeUInt16BE(0, 2); q.writeUInt16BE(pdu.length + 1, 4); q[6] = op.uid ?? 1; pdu.copy(q, 7);
      const tx = [...q];
      s.write(q);
      s.once('data', (d) => {
        const rfc = d[7];
        const r = { ok: !(rfc & 0x80), tx, rx: [...d], ms: Date.now() - t0 };
        if (rfc & 0x80) r.erro = 'Exceção ' + d[8];
        else if (fc === 3 || fc === 4) { r.valores = []; for (let i = 0; i < d[8] / 2; i++) r.valores.push(d.readUInt16BE(9 + i * 2)); }
        else if (fc === 1 || fc === 2) { r.valores = []; for (let i = 0; i < n; i++) r.valores.push((d[9 + (i >> 3)] >> (i & 7)) & 1); }
        fim(r);
      });
    });
  });
}

io.on('connection', (sock) => {
  // Celular em realidade virtual (página vr.html, que se identifica com vr=1): SÓ OBSERVA. Recebe o estado e mais nada;
  // não ganha o tratador de comandos, então nada do que se faz de óculos mexe no robô, no programa ou na célula.
  if (String(sock.handshake.query.vr || '') === '1') {
    sock.join('vr');
    vr.assinante({ url: '/?vr=1', on: (ev, fn) => { if (ev === 'close') sock.on('disconnect', fn); } });
    sock.emit('estado', robo.estado());
    return;
  }
  sock.emit('vr', vr.posesVivas());
  sock.emit('programa', robo.programa.arvore);
  sock.emit('logInicial', robo.log.slice(-200));
  for (const p of robo.popups) sock.emit('popup', { ...p, acao: undefined });
  sock.emit('config', configuracao());

  sock.on('cmd', async (m, cb) => {
    const ok = (x) => cb && cb(Object.assign({ ok: true }, x));
    const falha = (e) => cb && cb({ ok: false, erro: e });
    try {
      switch (m.acao) {
        // ---------- inicialização / segurança ----------
        case 'ligar': robo.ligar(); break;
        case 'desligar': robo.desligar(); break;
        case 'liberarFreios': robo.liberarFreios(); break;
        case 'emergencia': robo.setEmergencia('pendant', !!m.ativo); break;
        case 'emergenciaExterna': robo.setEmergencia('sistema', !!m.ativo); break;
        case 'resetEmergencia': robo.resetarEmergencia(); break;
        case 'liberarProtetiva': robo.liberarParadaProtetiva(); break;
        case 'salvaguarda': robo.setSalvaguarda(!!m.ativo); break;
        case 'reduzido': robo.setReduzido(!!m.ativo); break;
        case 'colisao': robo.simularColisao(); break;
        case 'slider': robo.slider = Math.max(0, Math.min(1, +m.v)); break;
        case 'simulacao': if (robo.programa.estado === 'parado') { robo.modoSimulacao = !!m.v; robo.qSim = robo.q.slice(); } break;
        case 'remoto': if (robo.controleRemotoHabilitado) { robo.remoto = !!m.v; robo.registrar('info', robo.remoto ? 'Controle REMOTO ativo.' : 'Controle LOCAL ativo.'); } break;
        case 'operacional': robo.operacional = m.v === 'automatico' ? 'automatico' : 'manual'; break;
        case 'popupResposta': robo.respostaPopup(m.id, m.botao); break;
        // ---------- programa ----------
        case 'play':
          if (robo.remoto) { robo.popup('aviso', 'Controle remoto', 'O robô está em Controle REMOTO: inicie o programa pelo CLP/entrada ou mude para LOCAL.'); break; }
          if (robo.mov && robo.mov.tipo === 'freedrive') robo.freedrive(false);   // Executar desliga o Freedrive
          robo.programa.executar('pendant'); break;
        case 'pause': desligarMarcha('Pausa'); robo.programa.pausar('pendant'); break;
        case 'stop': desligarMarcha('Stop'); robo.programa.parar('pendant'); break;
        case 'carregarArvore': robo.programa.carregar(garantir(m.arvore)); telas.emit('programa', robo.programa.arvore); break;
        case 'editarArvore': // edição ao vivo (sem parar se não estiver executando)
          if (robo.programa.estado !== 'parado') return falha('Pare o programa para editar.');
          garantirIds(m.arvore.filhos); robo.programa.arvore = m.arvore; robo.programa._cache.clear();
          sock.broadcast.except('vr').emit('programa', robo.programa.arvore); break;
        case 'salvarPrograma': ok({ nome: salvarPrograma(m.nome) }); telas.emit('programa', robo.programa.arvore); return;
        case 'listarProgramas': ok({ lista: fs.readdirSync(DIR_PROG).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) }); return;
        case 'abrirPrograma': {
          const a = path.join(DIR_PROG, String(m.nome).replace(/[^\w\-]/g, '_') + '.json');
          if (!fs.existsSync(a)) return falha('Programa não encontrado');
          robo.programa.carregar(JSON.parse(fs.readFileSync(a, 'utf8'))); telas.emit('programa', robo.programa.arvore); salvarDepois(); break;
        }
        case 'novoPrograma': robo.programa.carregar({ nome: 'novo_programa', loopSempre: true, filhos: [] }); telas.emit('programa', robo.programa.arvore); break;
        case 'programaExemplo': robo.programa.carregar(programaExemplo(robo, robo.celula)); telas.emit('programa', robo.programa.arvore); break;
        case 'avaliar': ok({ valor: robo.programa.avaliarExpr(m.expr) }); return;
        // ---------- movimento manual ----------
        case 'jog': robo.jog(m.cmd); break;
        case 'moverSegurando': robo.moverSegurando(m.q); break;
        case 'freedrive': ok({ aceito: robo.freedrive(!!m.ativo) }); return;
        case 'freedriveJuntas': robo.freedriveAlvoJuntas(m.q); break;
        case 'freedriveTcp': robo.freedriveAlvoTcp(m.pos); break;
        case 'ik': { const K = require('./public/js/cinematica.js'); const r = K.inversa(m.pose, robo.q, robo.tcpOffset); ok({ q: r.q, alcancavel: r.ok }); return; }
        // ---------- E/S ----------
        case 'entrada': { // simulação de entradas (não existe no robô real: é o "mundo externo")
          const arr = robo.io[m.tipo];
          if (m.tipo === 'ai' || m.tipo === 'tai') { arr[m.idx].v = +m.v; if (m.dom) arr[m.idx].dom = m.dom; }
          else if (arr) arr[m.idx] = !!m.v;
          break;
        }
        case 'saida': // aba E/S: o operador força saídas
          if (m.tipo === 'ao') robo.setAnalogica(m.idx, +m.v, m.dom);
          else robo.setSaida(m.tipo, m.idx, !!m.v, 'pendant');
          break;
        case 'tensaoFerramenta': if ([0, 12, 24].includes(+m.v)) robo.io.tensaoFerramenta = +m.v; break;
        case 'registro': { // aba E/S > registradores (simulação de entradas de fieldbus)
          const arr = robo.reg[m.tipo];
          if (!arr) break;
          arr[m.idx] = m.tipo.endsWith('Bool') ? !!m.v : m.tipo.endsWith('Int') ? (+m.v | 0) : +m.v;
          break;
        }
        // ---------- instalação ----------
        case 'tcp': robo.tcpOffset = m.offset.map(Number); salvarDepois(); break;
        case 'payload': robo.payload = { massa: +m.massa, cog: (m.cog || [0, 0, 0]).map(Number) }; salvarDepois(); break;
        case 'nomeSinal': if (m.nome) robo.io.nomes[m.id] = m.nome; else delete robo.io.nomes[m.id]; salvarDepois(); break;
        case 'acaoEntrada': robo.io.acoesEntrada[m.id] = m.v; salvarDepois(); break;
        case 'acaoSaida': robo.io.acoesSaida[m.id] = m.v; salvarDepois(); break;
        case 'eip': Object.assign(robo.fieldbus.eip, m.cfg); if (m.cfg.habilitado === false) for (const c of adapter.conexoes.slice()) adapter._fechar(c, 'adapter desabilitado'); salvarDepois(); break;
        case 'explicito': robo.fieldbus.permitirExplicito = !!m.v; salvarDepois(); break;
        case 'modbusServidor': robo.fieldbus.modbusServidor.habilitado = !!m.v; salvarDepois(); break;
        case 'controleRemoto': robo.controleRemotoHabilitado = !!m.v; if (!m.v) robo.remoto = false; salvarDepois(); break;
        case 'limites': robo.limites = m.limites; salvarDepois(); break;
        // ---------- cliente MODBUS ----------
        case 'mbAddUnidade': mbCliente.adicionarUnidade({ ip: m.ip || '127.0.0.1', porta: +m.porta || 502 }); salvarDepois(); break;
        case 'mbRmUnidade': mbCliente.removerUnidade(m.id); salvarDepois(); break;
        case 'mbSetUnidade': { const u = mbCliente.unidades.find(x => x.id === m.id); if (u) { if (m.ip) u.ip = m.ip; if (m.porta) u.porta = +m.porta; if (m.sequencial != null) u.sequencial = !!m.sequencial; u.conectar(); } salvarDepois(); break; }
        case 'mbAddSinal': { const u = mbCliente.unidades.find(x => x.id === m.uid); if (u) u.adicionarSinal({ tipo: m.tipo || 'di', endereco: +m.endereco || 0 }); salvarDepois(); break; }
        case 'mbSetSinal': {
          const u = mbCliente.unidades.find(x => x.id === m.uid); const s = u && u.sinais.find(x => x.id === m.sid);
          if (s) { for (const k of ['tipo', 'nome']) if (m[k] != null) s[k] = m[k]; for (const k of ['endereco', 'freq', 'escravo']) if (m[k] != null) s[k] = +m[k]; if (m.tipo) { s.definido = false; s.valor = (s.tipo === 'ri' || s.tipo === 'ro') ? 0 : false; } }
          salvarDepois(); break;
        }
        case 'mbRmSinal': { const u = mbCliente.unidades.find(x => x.id === m.uid); if (u) u.sinais = u.sinais.filter(x => x.id !== m.sid); salvarDepois(); break; }
        case 'mbDefinir': mbCliente.definir(m.nome, m.v); break;
        case 'mbAtualizar': mbCliente.atualizarTudo(); break;
        // ---------- célula ----------
        case 'celulaReiniciar': robo.celula.reiniciar(); break;
        case 'processo': if (!trocarProcesso(m.id, m.modo)) return falha('Processo desconhecido'); telas.emit('programa', robo.programa.arvore); telas.emit('config', configuracao()); break;
        case 'solucao': robo.programa.carregar(robo.celula.solucao()); telas.emit('programa', robo.programa.arvore); break;
        case 'celulaSensores': robo.celula.sensoresConectados = !!m.v; break;
        case 'celulaAlimentacao': robo.celula.alimentacaoAuto = !!m.v; break;
        case 'celulaLigacao': trocarLigacao(m.v); telas.emit('programa', robo.programa.arvore); telas.emit('config', configuracao()); break;
        case 'celulaMapa': { const er = robo.celula.personalizarMapa(m.chave, m); if (er) return falha(er); salvarDepois(); break; }
        case 'celulaMapaPadrao': robo.celula.restaurarMapa(); salvarDepois(); break;
        // ---------- CLP virtual ----------
        case 'eipConectar': {
          const r = await scanner.conectar(m.host || '127.0.0.1', { rpi: +m.rpi || 20, tipo: m.tipo || 'owner', multicast: !!m.multicast });
          scanner.definirO2T(clp.o2t); ok(r); return;
        }
        case 'eipDesconectar': if (clp.modo === 'modbus') pararCLPVirtual(); clp.auto = false; await scanner.desconectar(); break;
        case 'eipO2T': Object.assign(clp.o2t, m.o2t); scanner.definirO2T(clp.o2t); break;
        case 'eipRun': scanner.run = !!m.v; break;
        case 'clpAuto': if (!m.v && clp.modo === 'modbus') pararCLPVirtual(); clp.auto = !!m.v; clp.marcha = !!m.v; break;
        case 'clpMarcha': clp.marcha = !!m.v; clpCel.marcha = clp.marcha; if (clp.marcha) clp.pulsoIniciar = 0; robo.registrar('info', clp.marcha ? 'CLP virtual: marcha LIGADA (vai enviar Iniciar).' : 'CLP virtual: marcha desligada.', 'Demo'); break;
        case 'mbReq': ok(await mbUmaVez(m)); return;
        case 'mbMapa': ok({ valores: m.blocos.map(([a, n]) => Array.from({ length: n }, (_, i) => mbServidor.lerRegistrador(a + i))) }); return;
        case 'ajusteRapido': ajusteRapido(cb); return;
        default: return falha('ação desconhecida: ' + m.acao);
      }
      ok();
    } catch (e) { falha(e.message); }
  });
});
function garantir(a) { garantirIds(a.filhos); return a; }
function configuracao() {
  return {
    nomes: robo.io.nomes, acoesEntrada: robo.io.acoesEntrada, acoesSaida: robo.io.acoesSaida,
    eip: { habilitado: robo.fieldbus.eip.habilitado, acaoPerda: robo.fieldbus.eip.acaoPerda }, permitirExplicito: robo.fieldbus.permitirExplicito,
    modbusServidor: robo.fieldbus.modbusServidor, limites: robo.limites, tcpOffset: robo.tcpOffset, payload: robo.payload,
    controleRemotoHabilitado: robo.controleRemotoHabilitado, portaModbus: mbServidor.portaReal, ipAdapter: adapter.ip, portaHttp: PORTA_HTTP,
    versao: robo.versao.texto, serial: robo.serial,
    processo: robo.celula.id, processos: robo.celula.lista(),
    ligacaoCelula: robo.celula.ligacao, portaModbusCelula: mbCelula.portaReal,
  };
}

// difusão do estado
robo.on('log', (e) => telas.emit('log', e));
robo.on('popup', (p) => telas.emit('popup', { ...p, acao: undefined }));
robo.on('popupFechado', (id) => telas.emit('popupFechado', id));
robo.on('programaAlterado', () => telas.emit('programa', robo.programa.arvore));
setInterval(() => {
  io.emit('estado', robo.estado());
  if (vr.eventoPoses()) telas.emit('vr', vr.posesVivas());     // espelho do óculos: só quando alguma cabeça se mexeu
}, 33);
setInterval(() => {
  telas.emit('com', { celula: Object.assign(mbCelula.estado(), { ligacao: robo.celula.ligacao }), modbus: mbServidor.estado(), cliente: mbCliente.resumo(), eip: adapter.estado(), scanner: scanner.estado(), clp: { auto: clp.auto, marcha: clp.marcha, passo: clp.passo, o2t: clp.o2t, modo: clp.modo } });
  telas.emit('config', configuracao());
}, 250);

// ---------------- partida ----------------
robo.iniciar();
mbServidor.iniciar();
mbCelula.iniciar();
if (!SEM_EIP) hub.iniciar(() => adapter.iniciar());
else { robo.fieldbus.eip.habilitado = false; hub.iniciar(); }
// [HUB] a tela escuta em todas as placas (o IP próprio fica só para Modbus TCP e EtherNet/IP)
srvHttp.listen(PORTA_HTTP, '0.0.0.0', () => {
  console.log('');
  console.log('  ==============================================================');
  console.log('   Robô colaborativo UR5e (Universal Robots e-Series / PolyScope 5)' + (process.env.HUB === '1' ? ' - iniciado pelo HUB' : ''));
  console.log(`   IP do robô: ${HOST === '0.0.0.0' ? 'todas as placas de rede' : HOST}` + (HOST_CELULA !== HOST ? ` · IP da célula: ${HOST_CELULA}` : ''));
  console.log(`   Teach Pendant + célula 3D:  http://localhost:${PORTA_HTTP}`);
  console.log(`   CLP virtual (scanner EIP):  http://localhost:${PORTA_HTTP}/clp.html`);
  console.log(`   Mapa Modbus da célula:      http://localhost:${PORTA_HTTP}/celula.html`);
  console.log(`   Realidade virtual:          botão "Realidade virtual" na vista 3D (celular por HTTPS, porta ${vr.porta})`);
  console.log('  ==============================================================');
  console.log('');
});
process.on('uncaughtException', (e) => console.log('[ERRO]', e.stack || e.message));
