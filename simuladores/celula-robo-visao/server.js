/**
 * =====================================================================
 *  CÉLULA ROBÓTICA 3D GUIADA POR VISÃO — servidor
 * =====================================================================
 *  Navegador <-> Socket.IO <-> server.js
 *      |- maquina.js      : a física da célula (esteira, robô, bandeja)
 *      |- modbus.js       : cliente Modbus TCP -> CLP (servidor, porta 502)
 *      |- ligacao-cvx.js  : avisa ao simulador CV-X480 o que está sob a câmera
 *      '- clp-logica.js   : CLP virtual do modo Demonstração
 *
 *  A célula é a MÁQUINA: escreve sensores e botões no CLP e lê os
 *  atuadores. A câmera (CV-X480) fala com o CLP por EtherNet/IP, em outro
 *  simulador. Variáveis do HUB: SIM_HTTP_PORT (porta da tela) e HUB=1.
 *
 *  Realidade virtual (vr-servidor.js): uma segunda porta, HTTPS, atende a
 *  mesma tela para o celular no óculos (o giroscópio só funciona em página
 *  segura). SIM_VR_PORT = porta HTTPS (padrão: porta da tela + 5000);
 *  SIM_SEM_VR=1 desliga; SIM_SEM_GRAVAR=1 não guarda o certificado (testes).
 *  O celular só observa: a ligação dele não aceita comando nenhum.
 * =====================================================================
 */
"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");
const COMUM = require("./comum");
const VIMG = require("./public/visao/vimg.js");
const { Maquina } = require("./maquina");
const { ClienteModbus } = require("./modbus");
const { LogicaCLP } = require("./clp-logica");
const { LigacaoCVX } = require("./ligacao-cvx");
const { localizar: localizarCvx, ehPadraoLocal } = require("./localizar-cvx");
const { criarVR } = require("./vr-servidor");
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)

const { BITS_MAQUINA, BITS_CLP, REGS_MAQUINA, REGS_CLP, PRODUTOS } = COMUM;
const PORTA_HTTP = Number(process.env.SIM_HTTP_PORT) || 3062;
const NO_HUB = process.env.HUB === "1";
const PASTA_DADOS = path.join(__dirname, "data");
const ARQ_CONFIG = path.join(PASTA_DADOS, "config.json");
const VERSAO = require("./package.json").version;
const DT = 0.02;                       // passo da simulação (s)

// ---------------------------------------------------------------------
// Configuração (gravada em data/config.json; o HUB preserva a pasta data/)
// ---------------------------------------------------------------------
function configPadrao() {
  return {
    modo: "demo",                      // demo = CLP virtual | clp = CLP real por Modbus TCP | manual = forçar na tela
    clp: {
      ip: "127.0.0.1", porta: 502, unidade: 1, cicloMs: 50, conectar: false,
      baseCoils: 0,                    // onde a célula ESCREVE os bits (FC15)
      baseBits: 0, tipoBits: "entradas",      // onde LÊ os bits: "entradas" (FC2) ou "coils" (FC1)
      baseHolding: 10,                 // onde ESCREVE as palavras (FC16)
      baseInput: 10, tipoRegs: "input",        // onde LÊ as palavras: "input" (FC4) ou "holding" (FC3)
    },
    cvx: { url: "http://127.0.0.1:3061", ligar: true },
    processo: { velEsteira: 120, pctNg: 25, dispY: 8, dispAng: 8, produto: "auto", velRobo: 100 },
  };
}

const lim = (v, min, max, padrao) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : padrao);

function normalizar(c) {
  const p = configPadrao();
  const o = { ...p, ...c, clp: { ...p.clp, ...(c.clp || {}) }, cvx: { ...p.cvx, ...(c.cvx || {}) }, processo: { ...p.processo, ...(c.processo || {}) } };
  if (!["demo", "clp", "manual"].includes(o.modo)) o.modo = "demo";
  const k = o.clp;
  k.ip = String(k.ip || "").trim().slice(0, 60) || p.clp.ip;
  k.porta = Math.round(lim(k.porta, 1, 65535, 502));
  k.unidade = Math.round(lim(k.unidade, 0, 255, 1));
  k.cicloMs = Math.round(lim(k.cicloMs, 20, 1000, 50));
  for (const b of ["baseCoils", "baseBits", "baseHolding", "baseInput"]) k[b] = Math.round(lim(k[b], 0, 65000, p.clp[b]));
  if (!["entradas", "coils"].includes(k.tipoBits)) k.tipoBits = "entradas";
  if (!["input", "holding"].includes(k.tipoRegs)) k.tipoRegs = "input";
  k.conectar = !!k.conectar;
  o.cvx.url = String(o.cvx.url || "").trim().slice(0, 120) || p.cvx.url;
  if (!/^https?:\/\//.test(o.cvx.url)) o.cvx.url = "http://" + o.cvx.url;
  o.cvx.ligar = o.cvx.ligar !== false;
  const q = o.processo;
  q.velEsteira = Math.round(lim(q.velEsteira, 30, 300, 120));
  q.pctNg = Math.round(lim(q.pctNg, 0, 100, 25));
  q.dispY = lim(q.dispY, 0, 12, 8);
  q.dispAng = lim(q.dispAng, 0, 12, 8);
  q.velRobo = Math.round(lim(q.velRobo, 25, 200, 100));
  if (q.produto !== "auto" && !PRODUTOS[q.produto]) q.produto = "auto";
  return o;
}

/** Endereços que se sobrepõem (só acontece quando a leitura usa a mesma tabela da escrita) */
function conflitoEnderecos(k) {
  const erros = [];
  const cruza = (a, na, b, nb) => a < b + nb && b < a + na;
  if (k.tipoBits === "coils" && cruza(k.baseCoils, BITS_MAQUINA.length, k.baseBits, BITS_CLP.length)) erros.push("os coils lidos e os coils escritos usam os mesmos endereços");
  if (k.tipoRegs === "holding" && cruza(k.baseHolding, REGS_MAQUINA.length, k.baseInput, REGS_CLP.length)) erros.push("os holding registers lidos e os escritos usam os mesmos endereços");
  return erros;
}

let cfg = configPadrao();
try { cfg = normalizar(JSON.parse(fs.readFileSync(ARQ_CONFIG, "utf8"))); } catch (_) { /* primeira vez */ }
function salvarConfig() {
  try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_CONFIG, JSON.stringify(cfg, null, 2)); } catch (_) { /* segue em memória */ }
}

// ---------------------------------------------------------------------
// Web
// ---------------------------------------------------------------------
const app = express();
// realidade virtual: /api/vr (janela do QR Code) e /api/vr/pose (espelho do óculos). Não passa pela máquina.
app.use((req, res, next) => { if (fluxoVR.tratar(req, res, decodeURIComponent((req.url || "/").split("?")[0]))) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr.tratar(req, res, decodeURIComponent((req.url || "/").split("?")[0]))) return; next(); });
const semCache = { setHeaders: (res) => res.setHeader("Cache-Control", "no-store") };
app.use(express.static(path.join(__dirname, "public"), semCache));
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules", "three"), semCache));
// Tela do CV-X: onde ela está e, se não abrir, por quê (CV-X parado, em outra porta do HUB, não instalado)
app.get("/api/cvx/tela", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try { res.json(await procurarCvx()); } catch (e) { res.json({ ok: false, motivo: "semResposta", url: cfg.cvx.url }); }
});
app.get("/comum.js", (req, res) => { res.setHeader("Cache-Control", "no-store"); res.sendFile(path.join(__dirname, "comum.js")); });
const servidor = http.createServer(app);
const io = new Server(servidor);

const historico = [];
function log(msg) {
  const linha = `[${new Date().toLocaleTimeString("pt-BR")}] ${msg}`;
  historico.push(linha);
  if (historico.length > 200) historico.shift();
  io.emit("log", linha);
  if (!NO_HUB || /ERRO|FALHA/.test(msg)) console.log(linha);
}

// ---------------------------------------------------------------------
// Realidade virtual no celular: porta HTTPS (a da tela + 5000) com certificado próprio
// ---------------------------------------------------------------------
const vr = criarVR({
  atender: app, portaTela: PORTA_HTTP, pastaDados: PASTA_DADOS, log, ipSim: process.env.SIM_IP,
  nome: "Simulador Célula robótica 3D (HUB de Simuladores)",
  porta: Number(process.env.SIM_VR_PORT) || undefined,
  semGravar: process.env.SIM_SEM_GRAVAR === "1",
  desligada: process.env.SIM_SEM_VR === "1",
});
if (vr.servidor()) io.attach(vr.servidor());            // o celular (https) recebe o estado pelo mesmo Socket.IO da tela

// ---------------------------------------------------------------------
// Máquina, CLP virtual e ligação com o CV-X
// ---------------------------------------------------------------------
const defeitosDe = (cena) => ((VIMG.CENAS[cena] || {}).defeitos || []).map((d) => d.id);
const maq = new Maquina({ cfg: cfg.processo, defeitosDe, log });
let clpV = new LogicaCLP();
const link = new LigacaoCVX();
const forcado = { S: {}, RS: {} };       // modo manual

link.on("mudou", (texto) => {
  if (texto) log(texto);
  // "Demonstração pronta" pedida com o CV-X ainda fechado: prepara assim que ele aparecer
  if (demoPendente && Date.now() < demoPendente && link.conectado && link.estado && link.compativel) { demoPendente = 0; log("Demonstração pronta: " + link.prepararDemo()); }
});
link.on("flash", () => io.emit("flash"));
link.on("inspecao", (u) => {
  if (u.teste) return;
  const pos = (u.resultados || []).find((r) => r && !r.pulada && r.valores && "angulo" in r.valores && "match" in r.valores && "x" in r.valores);
  const ng = (u.resultados || []).filter((r) => r && !r.ok && !r.pulada).map((r) => r.id);
  const insp = {
    origem: "cvx", ok: !!u.ok, quando: u.quando, desc: u.desc, ng, programa: u.programa,
    x: pos ? pos.valores.x : null, y: pos ? pos.valores.y : null, ang: pos ? pos.valores.angulo : null,
    cx: null, cy: null,
  };
  { // lista de ferramentas com nome e julgamento, para o monitor da célula
    const e = link.estado, cg = e && e.configGeral, pt = (n) => (n && typeof n === "object" ? n.pt || n.en || "" : n || "");
    insp.nome = e ? e.programa.nome : "";
    insp.ferr = (u.resultados || []).filter((r) => r && !r.pulada).map((r) => {
      const f = cg && (cg.ferramentas || []).find((q) => q.id === r.id);
      return { id: r.id, nome: pt(f && f.nome), ok: !!r.ok };
    });
  }
  if (pos) {
    // Centro da peça a partir do ponto medido: o padrão foi registrado em (px, py) com a peça centrada
    // em (320, 240). No programa 048 o padrão já é centrado e a diferença é zero.
    const cg = link.estado && link.estado.configGeral;
    const f = cg && (cg.ferramentas || []).find((q) => q.id === pos.id);
    const pd = f && f.cfg && f.cfg.padrao;
    const ox = pd ? pd.x + pd.w / 2 - 320 : 0, oy = pd ? pd.y + pd.h / 2 - 240 : 0;
    const a = (insp.ang * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    insp.cx = insp.x - (ox * c - oy * s);
    insp.cy = insp.y - (ox * s + oy * c);
  }
  publicarInspecao(insp);
  if (vis.esperaCvx) concluirVisao(insp);
});

let ultimaInspecao = null;
let demoPendente = 0;

/**
 * BOTÃO "DEMONSTRAÇÃO PRONTA": deixa tudo no ambiente simulado, sem programar nada.
 *  - a célula passa a ser comandada pelo CLP virtual (a mesma lógica de referência do guia);
 *  - o CV-X480, se estiver aberto, recebe o programa 048 e vai para Run;
 *  - emergência destravada, porta fechada, processo com os valores de fábrica, célula vazia;
 *  - o CLP virtual "aperta" o LIGA sozinho.
 * O modo "CLP real" continua igual, para o treinamento com o CLP de verdade.
 */
function demoPronta() {
  maq.op.emergencia = false; maq.op.portaAberta = false;
  Object.assign(cfg.processo, configPadrao().processo);
  if (!cfg.cvx.ligar) { cfg.cvx.ligar = true; religarCvx(); }
  if (cfg.modo !== "demo") aplicarModo("demo");
  salvarConfig();
  maq.reiniciar(); zerarSaidas();
  clpV = new LogicaCLP();
  clearTimeout(vis.timer); Object.assign(vis, { trgAnt: false, ack: false, busy: false, resultReady: false, esperaCvx: false });
  let cvx;
  if (link.conectado && link.estado) { cvx = link.prepararDemo(); demoPendente = 0; }
  else { cvx = "CV-X480 fechado: a célula usa a inspeção interna. Abra o cartão do CV-X480 e ele entra sozinho"; demoPendente = Date.now() + 5 * 60 * 1000; }
  log("Demonstração pronta: CLP virtual no comando, célula reiniciada. " + cvx);
  setTimeout(() => maq.apertar("BT_LIGA"), 1800);            // dá tempo de o CV-X trocar de programa
  io.emit("cfg", cfg);
  return { cvx, comCvx: link.conectado && link.compativel };
}
function publicarInspecao(insp) {
  ultimaInspecao = insp;
  io.emit("inspecao", insp);
}

// ---------------------------------------------------------------------
// Visão vista pelo CLP virtual (imita os sinais do EtherNet/IP)
// ---------------------------------------------------------------------
const vis = { trgAnt: false, ack: false, busy: false, resultReady: false, ok: false, x: 0, y: 0, ang: 0, temPosicao: false, esperaCvx: false, timer: null };

const usaCvx = () => link.conectado && link.compativel && link.generico;

function sinaisVisao() {
  const e = link.estado;
  const cvx = usaCvx();
  return {
    RUN: cvx ? link.emRun : true,
    READY1: cvx ? link.emRun && !vis.busy && !(e.sinais && e.sinais.busy) : !vis.busy,
    ACK1: vis.ack, ResultReady: vis.resultReady, OK: vis.ok,
    X: vis.x, Y: vis.y, ANG: vis.ang, temPosicao: vis.temPosicao,
  };
}

function concluirVisao(insp) {
  clearTimeout(vis.timer);
  vis.esperaCvx = false;
  vis.busy = false;
  vis.ok = insp.ok;
  vis.temPosicao = insp.x !== null;
  vis.x = insp.cx || 0; vis.y = insp.cy || 0; vis.ang = insp.ang || 0;
  vis.resultReady = true;
}

/** Sem o CV-X ligado: inspeção interna simples (olha a "verdade" da peça) */
function inspecaoInterna() {
  const alvo = maq.sobCamera();
  io.emit("flash");
  const ruido = () => (Math.random() - 0.5) * 0.8;
  vis.timer = setTimeout(() => {
    const inteira = alvo.presente && Math.abs(alvo.pose.dx) <= 70 && Math.abs(alvo.pose.dy) <= 50;
    const ok = inteira && !Object.keys(alvo.defeitos).length && alvo.luz >= 0.9;
    const insp = {
      origem: "interna", ok, quando: Date.now(), ng: ok ? [] : ["interna"], programa: 0,
      desc: {
        cena: alvo.cena, semente: (Math.random() * 0xffffffff) >>> 0, camera: { obturador: "1/1000", sensibilidade: 1, iluminacao: alvo.luz },
        pose: alvo.presente ? alvo.pose : { dx: 6000, dy: 0, ang: 0 }, defeitos: alvo.defeitos, dados: {},
      },
      x: inteira ? 320 + alvo.pose.dx + ruido() : null, y: inteira ? 240 + alvo.pose.dy + ruido() : null,
      ang: inteira ? alvo.pose.ang + ruido() * 0.2 : null,
    };
    insp.cx = insp.x; insp.cy = insp.y;
    publicarInspecao(insp);
    concluirVisao(insp);
  }, 260);
}

function escreverVisao(VO) {
  if (VO.TRG1 && !vis.trgAnt && !vis.busy) {
    vis.ack = true; vis.busy = true; vis.resultReady = false;
    if (usaCvx()) {
      vis.esperaCvx = true;
      link.disparar();
      vis.timer = setTimeout(() => { vis.esperaCvx = false; vis.busy = false; }, 5000);
    } else inspecaoInterna();
  }
  if (!VO.TRG1) vis.ack = false;
  if (VO.ResultAck) vis.resultReady = false;
  vis.trgAnt = VO.TRG1;
}

// ---------------------------------------------------------------------
// Modbus TCP: a célula é cliente; cada ciclo escreve tudo e lê tudo
// ---------------------------------------------------------------------
const mb = new ClienteModbus();
mb._opc = require("./modbus-opcional").criarEnderecosOpcionais((m) => log("Modbus: " + m.replace(/^\[HUB\] /, "")));   // [HUB] endereços opcionais
const clp = { estado: "desligado", erro: "", ciclos: 0, cicloMs: 0, porSegundo: 0, _n: 0, _t: Date.now(), geracao: 0 };
let timerModbus = null;

function zerarSaidas() {
  BITS_CLP.forEach((b) => { maq.S[b.nome] = false; });
}

mb.aoCair = (e) => {
  if (cfg.modo === "clp") zerarSaidas();
  clp.estado = "reconectando"; clp.erro = e.message;
  log(`Modbus: conexão perdida (${e.message}). Saídas da máquina desligadas.`);
  agendarConexao(2000);
};

function agendarConexao(ms) {
  clearTimeout(timerModbus);
  const g = clp.geracao;
  timerModbus = setTimeout(() => { if (g === clp.geracao) conectarClp(); }, ms);
}

async function conectarClp() {
  if (cfg.modo !== "clp" || !cfg.clp.conectar) return;
  const g = ++clp.geracao;
  const erros = conflitoEnderecos(cfg.clp);
  if (erros.length) { clp.estado = "erro"; clp.erro = "Endereços em conflito: " + erros.join("; "); return; }
  if (clp.estado !== "reconectando") clp.estado = "conectando";
  try {
    await mb.conectar(cfg.clp.ip, cfg.clp.porta, cfg.clp.unidade);
    if (g !== clp.geracao) { mb.desconectar(); return; }
    clp.estado = "conectado"; clp.erro = "";
    log(`Modbus: conectado ao CLP ${cfg.clp.ip}:${cfg.clp.porta} (ID ${cfg.clp.unidade})`);
    cicloModbus(g);
  } catch (e) {
    if (g !== clp.geracao) return;
    if (clp.estado !== "reconectando") log(`Modbus: não conectou em ${cfg.clp.ip}:${cfg.clp.porta} (${e.message}). Tentando de novo...`);
    clp.estado = "reconectando"; clp.erro = e.message;
    agendarConexao(2500);
  }
}

function desconectarClp(motivo) {
  clp.geracao++;
  clearTimeout(timerModbus);
  const estava = mb.conectado;
  mb.desconectar();
  clp.estado = "desligado"; clp.erro = "";
  if (cfg.modo === "clp") zerarSaidas();
  if (estava) log("Modbus: desconectado" + (motivo ? ` (${motivo})` : ""));
}

async function cicloModbus(g) {
  if (g !== clp.geracao || !mb.conectado) return;
  const k = cfg.clp, t0 = Date.now();
  try {
    await mb.escreverBits(k.baseCoils, BITS_MAQUINA.map((b) => maq.E[b.nome]));
    await mb.escreverRegs(k.baseHolding, REGS_MAQUINA.map((r) => maq.RE[r.nome]));
    const bits = await mb.lerBits(k.tipoBits === "coils" ? 1 : 2, k.baseBits, BITS_CLP.length);
    const regs = await mb.lerRegs(k.tipoRegs === "holding" ? 3 : 4, k.baseInput, REGS_CLP.length);
    if (g !== clp.geracao) return;
    if (cfg.modo === "clp") {
      BITS_CLP.forEach((b, i) => { maq.S[b.nome] = bits[i]; });
      REGS_CLP.forEach((r, i) => { maq.RS[r.nome] = regs[i]; });
    }
    if (clp.erro) { clp.erro = ""; log("Modbus: troca de dados normalizada"); }
    clp.ciclos++; clp._n++; clp.cicloMs = Date.now() - t0;
  } catch (e) {
    if (g !== clp.geracao) return;
    if (!mb.conectado) return;                      // aoCair já tratou
    if (clp.erro !== e.message) { clp.erro = e.message; log("Modbus ERRO: " + e.message); }
    zerarSaidas();
  }
  const espera = Math.max(5, k.cicloMs - (Date.now() - t0));
  timerModbus = setTimeout(() => cicloModbus(g), espera);
}

setInterval(() => { const a = Date.now(); clp.porSegundo = Math.round((clp._n * 1000) / (a - clp._t)); clp._n = 0; clp._t = a; }, 1000);

// ---------------------------------------------------------------------
// Laço principal
// ---------------------------------------------------------------------
function aplicarModo(novo) {
  if (novo === cfg.modo) return;
  cfg.modo = novo;
  zerarSaidas();
  clpV = new LogicaCLP();
  Object.keys(forcado.S).forEach((k) => delete forcado.S[k]);
  if (novo !== "clp") desconectarClp("modo alterado");
  else if (cfg.clp.conectar) conectarClp();
  log({ demo: "Modo DEMONSTRAÇÃO: CLP virtual no comando", clp: "Modo CLP REAL: a célula obedece ao CLP por Modbus TCP", manual: "Modo MANUAL: force os atuadores na tela" }[novo]);
  salvarConfig();
}

let anterior = Date.now(), acumulado = 0, contEnvio = 0;
setInterval(() => {
  const agora = Date.now();
  acumulado += Math.min(250, agora - anterior);
  anterior = agora;
  while (acumulado >= DT * 1000) {
    acumulado -= DT * 1000;
    if (cfg.modo === "demo") {
      const { S, RS, VO } = clpV.ciclo(DT * 1000, maq.E, sinaisVisao());
      Object.assign(maq.S, S); Object.assign(maq.RS, RS);
      escreverVisao(VO);
    } else if (cfg.modo === "manual") {
      BITS_CLP.forEach((b) => { maq.S[b.nome] = !!forcado.S[b.nome]; });
      REGS_CLP.forEach((r) => { maq.RS[r.nome] = forcado.RS[r.nome] || 0; });
    }
    maq.produtoSugerido = link.conectado ? link.cenaDoPrograma : null;
    maq.passo(DT);
  }
  if (link.conectado) { const m = maq.sobCamera(); delete m.id; link.enviarMundo(m, agora); }
  if (++contEnvio % 2 === 0) io.volatile.emit("r", { ...maq.retrato(), st: situacao() });
  if (vr.eventoPoses()) io.emit("v", vr.posesVivas());   // espelho do óculos: só quando alguma cabeça mexeu
}, 25);

function situacao() {
  return {
    modo: cfg.modo,
    clp: { estado: clp.estado, erro: clp.erro, ciclos: clp.ciclos, porSegundo: clp.porSegundo, cicloMs: clp.cicloMs },
    cvx: link.resumo(),
    visao: usaCvx() ? "cvx" : "interna",
    virtual: cfg.modo === "demo" ? { linha: clpV.passoLinha, robo: clpV.passoRobo, msg: clpV.mensagem, bandeja: clpV.contBandeja } : null,
  };
}

// ---------------------------------------------------------------------
// Socket.IO
// ---------------------------------------------------------------------
io.on("connection", (socket) => {
  // Celular em realidade virtual (liga com ?vr=1): recebe o estado e mais nada. Nenhum comando é registrado para ele:
  // de óculos a pessoa não vê o entorno, e um toque sem querer não pode mexer na célula que o professor está conduzindo.
  if (socket.handshake.query && socket.handshake.query.vr === "1") {
    vr.assinante({ url: "?vr=1", on: (_, aoSair) => socket.on("disconnect", aoSair) });      // conta o celular na janela do QR Code
    socket.emit("inicio", { versao: VERSAO, cfg: { modo: cfg.modo }, historico: [], ultimaInspecao, hub: NO_HUB, vr: true });
    return;
  }
  socket.emit("inicio", { versao: VERSAO, cfg, historico, ultimaInspecao, hub: NO_HUB });
  socket.emit("v", vr.posesVivas());

  socket.on("operador", (acao) => {
    if (acao === "liga") maq.apertar("BT_LIGA");
    else if (acao === "desliga") maq.apertar("BT_DESLIGA");
    else if (acao === "reset") maq.apertar("BT_RESET");
    else if (acao === "emergencia") { maq.op.emergencia = !maq.op.emergencia; log(maq.op.emergencia ? "Operador: EMERGÊNCIA acionada" : "Operador: emergência destravada"); }
    else if (acao === "porta") { maq.op.portaAberta = !maq.op.portaAberta; log(maq.op.portaAberta ? "Operador: porta da célula aberta" : "Operador: porta fechada"); }
  });

  socket.on("modo", (m) => { if (["demo", "clp", "manual"].includes(m)) { aplicarModo(m); io.emit("cfg", cfg); } });

  socket.on("config", (d = {}) => {
    const antes = JSON.stringify([cfg.clp, cfg.cvx]);
    const modo = cfg.modo;
    const novo = normalizar({ ...cfg, ...d, modo, clp: { ...cfg.clp, ...(d.clp || {}) }, cvx: { ...cfg.cvx, ...(d.cvx || {}) }, processo: { ...cfg.processo, ...(d.processo || {}) } });
    Object.assign(cfg.clp, novo.clp); Object.assign(cfg.cvx, novo.cvx); Object.assign(cfg.processo, novo.processo);
    salvarConfig();
    if (d.clp && JSON.stringify([cfg.clp, cfg.cvx]) !== antes) {
      desconectarClp("configuração alterada");
      if (cfg.clp.conectar) conectarClp();
    }
    if (d.cvx) religarCvx();
    io.emit("cfg", cfg);
  });

  socket.on("forcar", (nome, valor) => {
    if (cfg.modo !== "manual") return;
    if (BITS_CLP.some((b) => b.nome === nome)) forcado.S[nome] = !!valor;
    else if (REGS_CLP.some((r) => r.nome === nome)) forcado.RS[nome] = Math.round(lim(valor, -32768, 32767, 0)) & 0xffff;
  });

  socket.on("disparar", () => {
    if (cfg.modo === "clp") return;
    escreverVisao({ TRG1: true, ResultAck: false });
    setTimeout(() => escreverVisao({ TRG1: false, ResultAck: true }), 120);
  });

  socket.on("demo_pronta", (responder) => { const r = demoPronta(); if (typeof responder === "function") responder(r); });

  socket.on("reiniciar", () => { maq.reiniciar(); clpV = new LogicaCLP(); log("Célula reiniciada: esteira e bandeja vazias, contadores zerados"); });
  socket.on("zerar", () => { for (const k of Object.keys(maq.cont)) maq.cont[k] = 0; maq.ciclos = []; });
});

function religarCvx() {
  if (cfg.cvx.ligar) { if (link.url !== cfg.cvx.url || !link.sock) link.ligar(cfg.cvx.url); }
  else link.desligar();
}

/** Procura a tela do CV-X; se o HUB abriu o CV-X em outra porta, a célula passa a usar essa porta (só quando o endereço é o padrão local) */
let ultimoMotivoCvx = "";
async function procurarCvx() {
  const r = await localizarCvx(cfg.cvx.url);
  if (r.ok && r.mudou && ehPadraoLocal(cfg.cvx.url)) {
    log(`CV-X480 encontrado pelo HUB em ${r.url} (a porta mudou): a célula passa a usar esse endereço`);
    cfg.cvx.url = r.url; salvarConfig(); religarCvx();
  }
  if (!r.ok && r.motivo !== ultimoMotivoCvx) log("Tela do CV-X480: " + ({ parado: "o CV-X480 está parado no HUB", iniciando: "o CV-X480 está iniciando", naoInstalado: "o CV-X480 não está instalado no HUB", semResposta: "nada respondeu em " + cfg.cvx.url }[r.motivo] || r.motivo));
  ultimoMotivoCvx = r.ok ? "" : r.motivo;
  return r;
}
// sem ligação com o CV-X, confere a cada 10 s se o HUB o abriu em outra porta
setInterval(() => { if (cfg.cvx.ligar && !link.conectado && ehPadraoLocal(cfg.cvx.url)) procurarCvx().catch(() => {}); }, 10000).unref();

// ---------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------
servidor.on("error", (e) => {
  console.error(e.code === "EADDRINUSE"
    ? `ERRO: a porta ${PORTA_HTTP} já está em uso. Feche a outra janela do simulador e abra de novo.`
    : `ERRO ao abrir a tela: ${e.message}`);
  process.exit(1);
});

servidor.listen(PORTA_HTTP, () => {
  console.log(`Célula robótica 3D guiada por Sistema de Visão v${VERSAO} em http://localhost:${PORTA_HTTP}`);
  console.log("Para encerrar o simulador, feche esta janela.");
  religarCvx();
  if (cfg.modo === "clp" && cfg.clp.conectar) conectarClp();
});

process.on("SIGTERM", () => { link.desligar(); vr.fechar(); setTimeout(() => process.exit(0), 80); });
process.on("SIGINT", () => { link.desligar(); vr.fechar(); setTimeout(() => process.exit(0), 80); });
