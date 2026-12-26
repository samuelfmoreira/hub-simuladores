/* =====================================================================
   TELA DA CÉLULA: liga o servidor (socket), a cena 3D e os painéis
   ===================================================================== */
import { criarCena } from "./cena.js";
import { ligarVR } from "./tela-vr.js";
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const { BITS_MAQUINA, BITS_CLP, REGS_MAQUINA, REGS_CLP, ETAPAS_ROBO, PRODUTOS, GEO } = window.COMUM;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
function h(tag, attrs, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f.nodeType ? f : document.createTextNode(String(f)));
  return e;
}

const socket = io();
const cena = criarCena($("#tela3d"));
let cfg = null, ult = null, versao = "", editando = false;
// realidade virtual: janela do QR Code e "espelho do óculos" (a cena desta tela desenhada da cabeça de quem está de óculos)
const vrTela = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'celulaPC' }), cena, chave: "celula" }); ligarMesaVR();
socket.on("v", (poses) => vrTela.poses(poses));

// ---------------------------------------------------------------------
// Barra, vistas e operador
// ---------------------------------------------------------------------
$$("#modos button").forEach((b) => b.addEventListener("click", () => socket.emit("modo", b.dataset.modo)));

// Demonstração pronta: um clique deixa a célula e o CV-X rodando com o CLP virtual
let timerNota = null;
function nota(texto, ms = 9000) { const n = $("#nota"); n.textContent = texto; n.hidden = false; clearTimeout(timerNota); timerNota = setTimeout(() => { n.hidden = true; }, ms); }
$("#btnDemo").addEventListener("click", () => {
  socket.emit("demo_pronta", (r) => {
    nota("Demonstração pronta: o CLP virtual assumiu a célula e já apertou LIGA. " + r.cvx + ".");
    if (!vrTela.espelhando()) { $$(".vistas button[data-vista]").forEach((x) => x.classList.toggle("sel", x.dataset.vista === "geral")); cena.irPara("geral"); }     // com o espelho ligado, quem manda na câmera é a cabeça da pessoa
    if (r.comCvx && CVX.modo === "fechado") setTimeout(() => aplicarCvx("lado"), 600);      // mostra a inspeção ao lado do 3D
  });
});
$$(".vistas button[data-vista]").forEach((b) => b.addEventListener("click", () => {
  $$(".vistas button[data-vista]").forEach((x) => x.classList.toggle("sel", x === b));
  vrTela.sairDoEspelho();
  cena.irPara(b.dataset.vista);
}));
$$(".op-botoes button").forEach((b) => b.addEventListener("click", () => socket.emit("operador", b.dataset.acao)));
cena.aoAcionar = (acao) => socket.emit("operador", acao);
cena.aoQualidade = (q, automatico) => {
  const s = $("#selQualidade"); if (s) s.value = q;
  if (automatico) addLog("Tela: a qualidade Alta ficou lenta neste computador e foi trocada para Normal (mude em Painel > Processo)");
};
$("#btnPainel").addEventListener("click", () => {
  const g = $("#gaveta"); g.hidden = !g.hidden;
  $("#btnPainel").setAttribute("aria-expanded", String(!g.hidden));
});
$("#gavetaFechar").addEventListener("click", () => { $("#gaveta").hidden = true; $("#btnPainel").setAttribute("aria-expanded", "false"); });

// Botão "–" de cada quadro sobre o 3D (vistas, câmera, operador, indicadores, aviso e faixa do espelho): oculta ou mostra; o navegador lembra.
// O botão "Limpar tela", na barra de cima, oculta (ou mostra) todos de uma vez.
const OCULTOS = {}, QUADROS = {};
try { Object.assign(OCULTOS, JSON.parse(localStorage.getItem("celula.ocultos") || "{}")); } catch (e) { /* sem armazenamento */ }
$$("[data-recolher]").forEach((b) => {
  const id = b.dataset.recolher, alvo = $("#" + id);
  const aplicar = () => {
    const oculto = !!OCULTOS[id];
    alvo.classList.toggle("recolhido", oculto);
    b.textContent = oculto ? "+" : "–";
    b.title = (oculto ? "Mostrar " : "Ocultar ") + b.dataset.nome;
    b.setAttribute("aria-expanded", String(!oculto));
  };
  QUADROS[id] = aplicar;
  const alternar = (ev) => { ev.stopPropagation(); OCULTOS[id] = !OCULTOS[id]; guardarOcultos(); aplicar(); rotuloQuadros(); };
  b.addEventListener("click", alternar);
  const cab = b.closest(".foto-cab, .placar-cab");      // o título inteiro do quadro também oculta/mostra
  if (cab) cab.addEventListener("click", alternar);
  aplicar();
});
function guardarOcultos() { try { localStorage.setItem("celula.ocultos", JSON.stringify(OCULTOS)); } catch (e) { /* sem armazenamento */ } }
function rotuloQuadros() { const tudoOculto = Object.keys(QUADROS).every((id) => OCULTOS[id]); $("#btnQuadros").textContent = tudoOculto ? "Mostrar quadros" : "Limpar tela"; $("#btnQuadros").classList.toggle("prim", tudoOculto); }
$("#btnQuadros").addEventListener("click", () => {
  const ocultar = Object.keys(QUADROS).some((id) => !OCULTOS[id]);            // se algum está à mostra, oculta todos; se todos estão ocultos, mostra todos
  for (const id of Object.keys(QUADROS)) { OCULTOS[id] = ocultar; QUADROS[id](); }
  guardarOcultos(); rotuloQuadros();
});
rotuloQuadros();

$$(".abas button[data-aba]").forEach((b) => b.addEventListener("click", () => {
  $$(".abas button[data-aba]").forEach((x) => x.classList.toggle("sel", x === b));
  $$(".aba").forEach((a) => { a.hidden = a.id !== "aba-" + b.dataset.aba; });
}));

/** Endereço do CV-X visto por ESTE navegador (o servidor usa 127.0.0.1; de outro PC, troca pelo nome do servidor) */
function urlCvxNavegador(base) {
  try {
    const u = new URL(base || cfg.cvx.url);
    if (["127.0.0.1", "localhost"].includes(u.hostname)) u.hostname = location.hostname;
    return u.toString();
  } catch (e) { return base || cfg.cvx.url; }
}

/**
 * Abre a tela do CV-X só depois de saber que ela responde. Se não responder, mostra o motivo
 * (parado no HUB, iniciando, não instalado, endereço errado) no lugar da página de erro do navegador,
 * e confere de novo a cada 3 s enquanto a janela estiver aberta.
 */
let timerCvxTela = 0, procurandoCvx = false;
const TEXTOS_CVX = {
  parado: ["O simulador Keyence CV-X480 está parado", "A célula precisa do cartão do CV-X480 rodando no HUB para mostrar a tela dele.",
    ["Volte para a tela do HUB de Simuladores.", "No cartão <b>Keyence CV-X480</b>, clique em <b>Iniciar</b>.", "Volte aqui: a tela do CV-X abre sozinha em poucos segundos."]],
  iniciando: ["O CV-X480 está iniciando…", "O HUB já mandou abrir o CV-X480. A tela aparece aqui assim que ele responder.", []],
  naoInstalado: ["O simulador Keyence CV-X480 não está instalado neste HUB", "A célula usa o CV-X480 como Sistema de Visão. Sem ele, a demonstração continua com a inspeção interna.",
    ["No HUB, instale o simulador <b>Keyence CV-X480</b> (versão 1.2.0 ou mais nova, que traz o programa 048 da célula).", "Clique em <b>Iniciar</b> no cartão dele.", "Volte aqui: a tela abre sozinha."]],
  semResposta: ["A tela do CV-X480 não respondeu", "",
    ["Abra o simulador Keyence CV-X480 (pelo HUB ou pelo INICIAR.bat dele).", "Se ele já estiver aberto, confira o endereço em <b>Painel › Conexões</b> (o padrão é http://127.0.0.1:3061).", "Volte aqui: a tela abre sozinha."]],
};
async function abrirTelaCvx() {
  clearTimeout(timerCvxTela);
  if (CVX.modo === "fechado" || procurandoCvx) return;
  procurandoCvx = true;
  let r;
  try { r = await (await fetch("api/cvx/tela", { cache: "no-store" })).json(); } catch (e) { r = { ok: false, motivo: "semResposta", url: cfg.cvx.url }; }
  procurandoCvx = false;
  if (CVX.modo === "fechado") return;
  const fr = $("#cvxFrame"), sem = $("#cvxSem");
  if (r.ok) {
    const u = urlCvxNavegador(r.url);
    if (fr.dataset.url !== u) { fr.dataset.url = u; fr.src = u; }
    $("#cvxNova").href = u;
    sem.hidden = true; fr.hidden = false;
    return;
  }
  const [tit, txt, passos] = TEXTOS_CVX[r.motivo] || TEXTOS_CVX.semResposta;
  $("#cvxSemTit").textContent = tit;
  $("#cvxSemTxt").textContent = r.motivo === "semResposta" ? `Nada respondeu em ${urlCvxNavegador(r.url)}.` : txt;
  $("#cvxSemPassos").innerHTML = passos.map((p) => "<li>" + p + "</li>").join("");
  $("#cvxSemPassos").hidden = !passos.length;
  fr.hidden = true; fr.removeAttribute("src"); delete fr.dataset.url;
  sem.hidden = false;
  timerCvxTela = setTimeout(abrirTelaCvx, 3000);
}
$("#cvxSemDeNovo").addEventListener("click", () => { $("#cvxSemTit").textContent = "Procurando a tela do CV-X480…"; abrirTelaCvx(); });
// ---------------------------------------------------------------------
// Tela do CV-X: janela solta, lado a lado ou tela cheia (lembra a escolha neste navegador)
// ---------------------------------------------------------------------
const CVX = { modo: "fechado", ultimo: "lado", fracao: 0.5, jan: { x: 12, y: 56, w: 660, h: 560 } };
try { Object.assign(CVX, JSON.parse(localStorage.getItem("celula.cvx") || "{}"), { modo: "fechado" }); } catch (e) { /* sem armazenamento */ }
function guardarCvx() { try { localStorage.setItem("celula.cvx", JSON.stringify(CVX)); } catch (e) { /* sem armazenamento */ } }

function aplicarCvx(modo) {
  const corpo = $("#corpo"), j = $("#cvxJanela");
  CVX.modo = modo;
  if (modo !== "fechado") CVX.ultimo = modo;
  corpo.dataset.cvx = modo;
  j.hidden = modo === "fechado";
  $("#cvxDiv").hidden = modo !== "lado";
  j.style.cssText = "";
  if (modo === "lado") j.style.width = Math.round(CVX.fracao * 1000) / 10 + "%";
  if (modo === "janela") {
    const r = corpo.getBoundingClientRect();
    const w = Math.max(360, Math.min(CVX.jan.w, r.width - 8)), hh = Math.max(300, Math.min(CVX.jan.h, r.height - 8));
    const x = Math.max(0, Math.min(CVX.jan.x, r.width - w)), y = Math.max(0, Math.min(CVX.jan.y, r.height - hh));
    Object.assign(j.style, { left: x + "px", top: y + "px", width: w + "px", height: hh + "px" });
  }
  if (modo === "lado" && corpo.getBoundingClientRect().width < 1500 && !$("#gaveta").hidden) { $("#gaveta").hidden = true; $("#btnPainel").setAttribute("aria-expanded", "false"); }
  $$("#cvxModos button").forEach((b) => b.classList.toggle("sel", b.dataset.cvx === modo));
  $("#btnCvx").classList.toggle("prim", modo !== "fechado");
  if (modo !== "fechado") abrirTelaCvx(); else clearTimeout(timerCvxTela);
  guardarCvx();
}
$("#btnCvx").addEventListener("click", () => aplicarCvx(CVX.modo === "fechado" ? CVX.ultimo : "fechado"));
$("#cvxFechar").addEventListener("click", () => aplicarCvx("fechado"));
$$("#cvxModos button").forEach((b) => b.addEventListener("click", () => aplicarCvx(b.dataset.cvx)));
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && CVX.modo === "cheia") aplicarCvx("lado"); });
window.addEventListener("resize", () => { if (CVX.modo === "janela") aplicarCvx("janela"); });

/** Arrasto genérico: enquanto arrasta, o iframe não captura o mouse */
function arrastar(alvo, aoMover, aoSoltar) {
  alvo.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a")) return;
    e.preventDefault();
    alvo.setPointerCapture(e.pointerId);
    document.body.classList.add("arrastando");
    const ini = { x: e.clientX, y: e.clientY, jan: { ...CVX.jan } };
    const mover = (ev) => aoMover(ev, ini);
    const soltar = () => {
      alvo.removeEventListener("pointermove", mover); alvo.removeEventListener("pointerup", soltar); alvo.removeEventListener("pointercancel", soltar);
      document.body.classList.remove("arrastando");
      if (aoSoltar) aoSoltar();
      guardarCvx();
    };
    alvo.addEventListener("pointermove", mover); alvo.addEventListener("pointerup", soltar); alvo.addEventListener("pointercancel", soltar);
  });
}
arrastar($("#cvxDiv"), (e) => {
  const r = $("#corpo").getBoundingClientRect();
  CVX.fracao = Math.max(0.2, Math.min(0.8, (e.clientX - r.left) / r.width));
  $("#cvxJanela").style.width = Math.round(CVX.fracao * 1000) / 10 + "%";
});
arrastar($("#cvxCab"), (e, ini) => {
  if (CVX.modo !== "janela") return;
  CVX.jan.x = ini.jan.x + e.clientX - ini.x; CVX.jan.y = ini.jan.y + e.clientY - ini.y;
  aplicarCvx("janela");
});
arrastar($("#cvxCanto"), (e, ini) => {
  CVX.jan.w = ini.jan.w + e.clientX - ini.x; CVX.jan.h = ini.jan.h + e.clientY - ini.y;
  aplicarCvx("janela");
});

// ---------------------------------------------------------------------
// Socket
// ---------------------------------------------------------------------
socket.on("inicio", (d) => {
  versao = d.versao; cfg = d.cfg;
  $("#log").innerHTML = "";
  d.historico.forEach(addLog);
  montarSinais(); montarConexoes(); montarProcesso(); modoNaTela();
  if (d.ultimaInspecao) mostrarInspecao(d.ultimaInspecao);
});
socket.on("cfg", (c) => { cfg = c; modoNaTela(); if (!editando) { montarConexoes(); montarProcesso(); } montarSinais(); });
socket.on("log", addLog);
socket.on("flash", () => cena.piscar());
socket.on("inspecao", mostrarInspecao);
window.__cena = cena;
socket.on("r", (r) => { ult = r; if (!window.__filme) cena.receber(r); atualizar(r); });
socket.on("disconnect", () => { $("#aviso").hidden = false; $("#avisoTxt").textContent = "Simulador fechado: abra de novo pelo HUB."; });

function addLog(l) {
  const li = h("li", { class: /ERRO|FALHA|MAL ENCAIXADA|escape|falso refugo/i.test(l) ? "erro" : "" }, l);
  const lista = $("#log");
  lista.prepend(li);
  while (lista.children.length > 200) lista.lastChild.remove();
}

function modoNaTela() {
  $$("#modos button").forEach((b) => b.classList.toggle("sel", b.dataset.modo === cfg.modo));
}

// ---------------------------------------------------------------------
// Última imagem da câmera
// ---------------------------------------------------------------------
let ultInsp = null;
function mostrarInspecao(i) {
  ultInsp = i;
  try { $("#fotoImg").src = cena.imagemCanvas(i.desc).toDataURL("image/jpeg", 0.85); $("#fotoImg").alt = "Imagem capturada pela câmera"; } catch (e) { /* cena desconhecida */ }
  $("#foto").dataset.julg = i.ok ? "ok" : "ng";
  $("#fotoJulg").textContent = i.ok ? "OK" : "NG";
  const origem = i.origem === "cvx" ? "CV-X480, programa " + String(i.programa).padStart(3, "0") : "inspeção interna (CV-X desligado)";
  let t = origem;
  if (i.x !== null && i.x !== undefined) {
    const mx = (i.cx - 320) * GEO.mmPorPx, my = (i.cy - 240) * GEO.mmPorPx;
    t += `\nX ${i.x.toFixed(1)} px   Y ${i.y.toFixed(1)} px   ${i.ang.toFixed(2)}°`;
    t += `\ncentro da peça: ${mx >= 0 ? "+" : ""}${mx.toFixed(1)} mm   ${my >= 0 ? "+" : ""}${my.toFixed(1)} mm`;
  } else if (i.origem === "cvx" && i.ok) t += "\n(programa sem ferramenta de posição)";
  if (!i.ok && i.ng && i.ng.length && i.origem === "cvx") t += "\nNG em: " + i.ng.join(", ");
  $("#fotoDados").textContent = t;
  cena.monitor(i, i.origem === "cvx" ? "CV-X480" : "interna");
}

// ---------------------------------------------------------------------
// Aba Sinais (mapa Modbus ao vivo)
// ---------------------------------------------------------------------
const celulas = { E: [], S: [], RE: [], RS: [] };
function montarSinais() {
  if (!cfg) return;
  const k = cfg.clp, aba = $("#aba-sinais");
  aba.innerHTML = "";
  celulas.E = []; celulas.S = []; celulas.RE = []; celulas.RS = [];
  const manual = cfg.modo === "manual";
  const tabela = (titulo, sub, lista, base, guarda, tipo) => {
    const tb = h("tbody");
    lista.forEach((s, i) => {
      const val = h("td", { class: "val" });
      const tr = h("tr", null, h("td", { class: "end" }, base + i), h("td", { class: "nome" }, s.nome), h("td", { class: "desc" }, s.rotulo + (s.unidade ? ` (${s.unidade})` : "")), val);
      if (manual && tipo === "S") { tr.classList.add("clicavel"); tr.title = "Clique para ligar ou desligar"; tr.addEventListener("click", () => socket.emit("forcar", s.nome, !(ult && ult.S[i]))); }
      if (manual && tipo === "RS") {
        const inp = h("input", { type: "number", value: 0, "aria-label": s.nome });
        inp.addEventListener("change", () => socket.emit("forcar", s.nome, Number(inp.value)));
        val.append(inp);
      }
      guarda.push(val);
      tb.append(tr);
    });
    aba.append(h("h2", null, titulo, " ", h("small", null, sub)), h("table", { class: "sinais" }, tb));
  };
  aba.append(h("p", { class: "ajuda" }, manual
    ? "Modo Manual: clique num sinal do CLP para ligar ou desligar e digite os valores do robô."
    : "A célula é cliente Modbus TCP: escreve os sinais da máquina no CLP e lê os comandos. Endereços na aba Conexões."));
  tabela("Máquina → CLP", `bits · coils ${k.baseCoils} a ${k.baseCoils + BITS_MAQUINA.length - 1} · a célula escreve (FC15)`, BITS_MAQUINA, k.baseCoils, celulas.E, "E");
  tabela("CLP → Máquina", `bits · ${k.tipoBits === "coils" ? "coils (FC1)" : "entradas discretas (FC2)"} ${k.baseBits} a ${k.baseBits + BITS_CLP.length - 1}`, BITS_CLP, k.baseBits, celulas.S, "S");
  tabela("CLP → Máquina", `palavras · ${k.tipoRegs === "holding" ? "holding registers (FC3)" : "input registers (FC4)"} ${k.baseInput} a ${k.baseInput + REGS_CLP.length - 1} · INT com sinal`, REGS_CLP, k.baseInput, celulas.RS, "RS");
  tabela("Máquina → CLP", `palavras · holding registers ${k.baseHolding} a ${k.baseHolding + REGS_MAQUINA.length - 1} · a célula escreve (FC16)`, REGS_MAQUINA, k.baseHolding, celulas.RE, "RE");
}

const KPIS = [
  ["boasNaBandeja", "Boas na bandeja", "bom"], ["refugoCorreto", "Refugo correto", ""], ["bandejas", "Bandejas", ""], ["ppm", "Peças/min", ""],
  ["malEncaixadas", "Mal encaixadas", "ruim"], ["escapes", "NG na bandeja", "ruim"], ["falsoRefugo", "Boa no refugo", "ruim"], ["falhasPega", "Falhas de pega", "ruim"],
];
const kpiEl = {};
KPIS.forEach(([k, rot, classe]) => {
  const b = h("b", null, "0");
  kpiEl[k] = { b, classe, caixa: h("div", { class: "kpi" }, b, h("span", null, rot)) };
  $("#placar").append(kpiEl[k].caixa);
});

function atualizar(r) {
  // sinais
  const led = (td, on) => { if (td._v !== on) { td._v = on; td.innerHTML = ""; td.append(h("span", { class: "ledv" + (on ? " on" : "") })); } };
  r.E.forEach((v, i) => celulas.E[i] && led(celulas.E[i], v));
  r.S.forEach((v, i) => celulas.S[i] && led(celulas.S[i], v));
  r.RE.forEach((v, i) => { const td = celulas.RE[i]; if (td && td._v !== v) { td._v = v; td.textContent = v; } });
  if (cfg.modo !== "manual") r.RS.forEach((v, i) => { const td = celulas.RS[i]; if (td && td._v !== v) { td._v = v; td.textContent = v; } });

  // placar
  for (const [k] of KPIS) {
    const e = kpiEl[k], v = r.cont[k];
    if (e.b._v !== v) { e.b._v = v; e.b.textContent = v; e.caixa.className = "kpi" + (e.classe === "ruim" && v > 0 ? " ruim" : e.classe === "bom" && v > 0 ? " bom" : ""); }
  }

  // operador
  const bE = $('.bt[data-acao="emergencia"]'), bP = $('.bt[data-acao="porta"]');
  bE.setAttribute("aria-pressed", String(r.op.emergencia)); bE.textContent = r.op.emergencia ? "DESTRAVAR" : "EMERGÊNCIA";
  bP.setAttribute("aria-pressed", String(r.op.portaAberta)); bP.textContent = r.op.portaAberta ? "Fechar porta" : "Abrir porta";
  const etapa = ETAPAS_ROBO[r.robo.etapa] || "";
  let msg = "";
  if (r.st.modo === "demo") msg = "CLP virtual: " + r.st.virtual.msg + (r.robo.etapa ? "  ·  Robô: " + etapa : "");
  else if (r.st.modo === "clp") msg = (r.st.clp.estado === "conectado" ? "Comandada pelo CLP" : "Sem CLP: atuadores desligados") + (r.robo.etapa ? "  ·  Robô: " + etapa : "");
  else msg = "Manual: use a aba Sinais" + (r.robo.etapa ? "  ·  Robô: " + etapa : "");
  if (!r.op.emergencia && r.op.portaAberta) msg = "Porta aberta: o intertravamento cortou esteira e robô";
  if (r.op.emergencia) msg = "EMERGÊNCIA: movimentos cortados pelo circuito de segurança";
  if ($("#opMsg")._v !== msg) { $("#opMsg")._v = msg; $("#opMsg").textContent = msg; }

  // chips
  const c = r.st.clp, chipC = $("#chipClp");
  const txtC = r.st.modo === "demo" ? "CLP virtual (simulado)" : r.st.modo === "manual" ? "manual" : c.estado === "conectado" ? (c.erro ? "erro de endereço" : `${cfg.clp.ip} · ${c.porSegundo} ciclos/s`) : c.estado === "desligado" ? "desconectado" : c.estado === "erro" ? "endereços em conflito" : "procurando o CLP...";
  chipC.dataset.estado = r.st.modo !== "clp" ? "off" : c.estado === "conectado" ? (c.erro ? "erro" : "ok") : c.estado === "desligado" ? "off" : c.estado === "erro" ? "erro" : "alerta";
  chipC.querySelector("strong").textContent = txtC;
  const x = r.st.cvx, chipX = $("#chipCvx");
  let estX = "off", txtX = cfg.cvx.ligar ? "não encontrado" : "desligado", aviso = "";
  if (x.conectado) {
    if (!x.compativel) { estX = "erro"; txtX = "versão antiga"; aviso = "O CV-X480 aberto é anterior à versão 1.2.0 e não recebe a peça da célula. Atualize o CV-X480 no HUB."; }
    else if (x.tipo !== "geral") { estX = "alerta"; txtX = x.programa; aviso = `O programa ${x.programa} do CV-X não usa a peça da célula. Carregue um programa de 043 a 048.`; }
    else if (x.modo !== "execucao") { estX = "alerta"; txtX = x.programa + " · Setup"; aviso = "O CV-X está no modo Setup e ignora o trigger. Toque em \"Ir p/ modo Execução\" na tela do CV-X."; }
    else { estX = "ok"; txtX = x.programa + " · Run" + (x.clp ? " · CLP" : ""); }
    if (!aviso && x.cena && cfg.processo.produto !== "auto" && cfg.processo.produto !== x.cena) aviso = `A esteira está com "${PRODUTOS[cfg.processo.produto].nome}", mas o programa do CV-X espera "${PRODUTOS[x.cena] ? PRODUTOS[x.cena].nome : x.cena}".`;
  } else if (cfg.cvx.ligar && r.st.modo === "clp") aviso = "CV-X480 não encontrado: abra o cartão do CV-X480 no HUB para a câmera funcionar.";
  if (!aviso && x.conectado && estX === "ok" && ultInsp && ultInsp.origem === "cvx" && ultInsp.ok && (ultInsp.x === null || ultInsp.x === undefined) && (cfg.processo.dispY > 0 || cfg.processo.dispAng > 0))
    aviso = `O programa ${x.programa} não mede a posição da peça: o robô está pegando sem correção. Carregue o 048 CELULA_ROBO no CV-X ou zere a variação na aba Processo.`;
  chipX.dataset.estado = estX; chipX.querySelector("strong").textContent = txtX;
  if (r.st.modo === "clp" && c.erro && c.estado === "conectado") aviso = "Modbus: " + c.erro;
  const av = $("#aviso");
  if (av._v !== aviso) { av._v = aviso; $("#avisoTxt").textContent = aviso; av.hidden = !aviso; }

  // estado das conexões (aba)
  const ec = $("#estadoClp");
  if (ec) {
    const t = r.st.modo !== "clp" ? "Escolha o modo \"CLP real\" na barra de cima para conectar." :
      c.estado === "conectado" ? (c.erro ? "Conectado, mas o CLP recusou: " + c.erro : `Conectado. ${c.ciclos} ciclos, ${c.porSegundo} por segundo, ${c.cicloMs} ms cada.`) :
      c.estado === "desligado" ? "Desconectado." : c.estado === "erro" ? c.erro : `Procurando o CLP em ${cfg.clp.ip}:${cfg.clp.porta}... (${c.erro || "aguarde"})`;
    if (ec._v !== t) { ec._v = t; ec.textContent = t; ec.className = "estado" + (c.estado === "conectado" && !c.erro && r.st.modo === "clp" ? " ok" : /recusou|conflito/.test(t) ? " erro" : ""); }
    const bt = $("#btConectar");
    if (bt) { const lig = cfg.clp.conectar && r.st.modo === "clp"; bt.textContent = lig ? "Desconectar" : "Conectar ao CLP"; bt.classList.toggle("prim", !lig); bt.disabled = r.st.modo !== "clp"; }
  }
  const ex = $("#estadoCvx");
  if (ex) {
    const t = !cfg.cvx.ligar ? "Ligação desligada: a célula usa a inspeção interna no modo Demonstração." :
      !x.conectado ? "CV-X480 não encontrado neste endereço. Abra o cartão do CV-X480 no HUB." :
      !x.compativel ? "CV-X480 encontrado, mas é anterior à versão 1.2.0." :
      `Ligado. Programa ${x.programa}, modo ${x.modo === "execucao" ? "Run" : "Setup"}${x.clp ? ", com CLP no EtherNet/IP" : ", sem CLP no EtherNet/IP"}. Produto da esteira: ${PRODUTOS[r.produto].nome}.`;
    if (ex._v !== t) { ex._v = t; ex.textContent = t; ex.className = "estado" + (x.conectado && x.compativel ? " ok" : ""); }
  }
}

// ---------------------------------------------------------------------
// Aba Conexões
// ---------------------------------------------------------------------
function campo(rotulo, valor, tipo, attrs = {}, largo) {
  const inp = h("input", { type: tipo, value: valor, ...attrs });
  inp.addEventListener("focus", () => { editando = true; });
  inp.addEventListener("blur", () => { editando = false; });
  return { el: h("label", { class: "campo" + (largo ? " largo" : "") }, rotulo, inp), inp };
}
function selecao(rotulo, valor, opcoes, largo) {
  const s = h("select", null, opcoes.map(([v, t]) => h("option", { value: v, selected: v === valor }, t)));
  return { el: h("label", { class: "campo" + (largo ? " largo" : "") }, rotulo, s), inp: s };
}

function montarConexoes() {
  const k = cfg.clp, aba = $("#aba-conexoes");
  aba.innerHTML = "";
  const ip = campo("IP do CLP", k.ip, "text"), porta = campo("Porta", k.porta, "number", { min: 1, max: 65535 });
  const un = campo("ID (Unit ID)", k.unidade, "number", { min: 0, max: 255 }), ciclo = campo("Ciclo de troca (ms)", k.cicloMs, "number", { min: 20, max: 1000, step: 10 });
  const bc = campo(`Coils escritos (${BITS_MAQUINA.length}): 1º endereço`, k.baseCoils, "number", { min: 0 });
  const bb = campo(`Bits lidos (${BITS_CLP.length}): 1º endereço`, k.baseBits, "number", { min: 0 });
  const tb = selecao("Bits lidos como", k.tipoBits, [["entradas", "Entradas discretas (FC2)"], ["coils", "Coils (FC1)"]]);
  const bh = campo(`Holding escritos (${REGS_MAQUINA.length}): 1º endereço`, k.baseHolding, "number", { min: 0 });
  const bi = campo(`Palavras lidas (${REGS_CLP.length}): 1º endereço`, k.baseInput, "number", { min: 0 });
  const tr = selecao("Palavras lidas como", k.tipoRegs, [["input", "Input registers (FC4)"], ["holding", "Holding registers (FC3)"]]);
  const ler = () => ({ ip: ip.inp.value, porta: Number(porta.inp.value), unidade: Number(un.inp.value), cicloMs: Number(ciclo.inp.value), baseCoils: Number(bc.inp.value), baseBits: Number(bb.inp.value), tipoBits: tb.inp.value, baseHolding: Number(bh.inp.value), baseInput: Number(bi.inp.value), tipoRegs: tr.inp.value });
  [ip, porta, un, ciclo, bc, bb, tb, bh, bi, tr].forEach((c) => c.inp.addEventListener("change", () => socket.emit("config", { clp: ler() })));
  const bt = h("button", { type: "button", class: "btn prim", id: "btConectar", onclick: () => socket.emit("config", { clp: { ...ler(), conectar: !cfg.clp.conectar } }) }, "Conectar ao CLP");
  aba.append(
    h("h2", null, "CLP por Modbus TCP ", h("small", null, "a célula é o cliente, o CLP é o servidor")),
    h("div", { class: "campos" }, ip.el, porta.el, un.el, ciclo.el),
    h("div", { class: "linha" }, bt),
    h("div", { class: "estado", id: "estadoClp" }, ""),
    h("h2", null, "Endereços"),
    h("p", { class: "ajuda" }, "O padrão serve para o servidor Modbus do CODESYS: bits de 0 em diante e palavras a partir do 10, para um não cair em cima do outro."),
    h("div", { class: "campos" }, bc.el, bh.el, bb.el, tb.el, bi.el, tr.el),
  );
  const url = campo("Endereço da tela do CV-X480", cfg.cvx.url, "text", {}, true);
  url.inp.addEventListener("change", () => socket.emit("config", { cvx: { url: url.inp.value } }));
  const lig = h("input", { type: "checkbox", checked: cfg.cvx.ligar });
  lig.addEventListener("change", () => socket.emit("config", { cvx: { ligar: lig.checked } }));
  aba.append(
    h("h2", null, "Câmera: simulador Keyence CV-X480"),
    h("p", { class: "ajuda" }, "A célula avisa ao CV-X qual peça está sob a câmera, em que posição e com que defeito. O ", h("b", null, "CLP fala com a câmera por EtherNet/IP"), ", como na máquina real."),
    h("div", { class: "campos" }, url.el),
    h("div", { class: "linha" }, h("label", { class: "opcao" }, lig, "Ligar a célula ao CV-X480")),
    h("div", { class: "estado", id: "estadoCvx" }, ""),
    h("p", { class: "ajuda" }, `Célula robótica 3D guiada por Sistema de Visão, versão ${versao}.`),
  );
}

// ---------------------------------------------------------------------
// Aba Processo
// ---------------------------------------------------------------------
function montarProcesso() {
  const p = cfg.processo, aba = $("#aba-processo");
  aba.innerHTML = "";
  const faixa = (rotulo, chave, min, max, passo, unidade) => {
    const out = h("output", null, p[chave] + " " + unidade);
    const inp = h("input", { type: "range", min, max, step: passo, value: p[chave] });
    inp.addEventListener("input", () => { out.textContent = inp.value + " " + unidade; });
    inp.addEventListener("change", () => socket.emit("config", { processo: { [chave]: Number(inp.value) } }));
    return h("label", { class: "campo largo" }, h("span", null, rotulo + ": ", out), inp);
  };
  const prod = selecao("Produto na esteira", p.produto, [["auto", "Automático: o do programa carregado no CV-X"], ...Object.entries(PRODUTOS).map(([k, v]) => [k, `${v.nome} (programa ${v.programa})`])], true);
  prod.inp.addEventListener("change", () => socket.emit("config", { processo: { produto: prod.inp.value } }));
  const qual = selecao("Qualidade da imagem 3D", cena.qualidade(), [["alta", "Alta: sombras de contato e brilho das luzes"], ["normal", "Normal: para computadores mais simples"]], true);
  qual.inp.id = "selQualidade";
  qual.inp.addEventListener("change", () => cena.qualidade(qual.inp.value));
  const prot = h("input", { type: "checkbox", checked: true }), fov = h("input", { type: "checkbox", checked: true });
  prot.addEventListener("change", () => cena.protecao(prot.checked));
  fov.addEventListener("change", () => cena.campo(fov.checked));
  aba.append(
    h("h2", null, "Peças"),
    h("div", { class: "campos" }, prod.el,
      faixa("Peças com defeito", "pctNg", 0, 100, 5, "%"),
      faixa("Variação de posição (atravessado)", "dispY", 0, 12, 1, "mm"),
      faixa("Variação de ângulo", "dispAng", 0, 12, 1, "°")),
    h("p", { class: "ajuda" }, "Com variação ", h("b", null, "zero"), " as peças chegam alinhadas e o robô acerta o berço sem correção. Com variação, só acerta se o CLP mandar a correção medida pela câmera. Tolerância do berço: ", h("b", null, `${GEO.tolEncaixe.pos} mm e ${GEO.tolEncaixe.ang}°`), "."),
    h("h2", null, "Máquina"),
    h("div", { class: "campos" },
      faixa("Velocidade da esteira", "velEsteira", 30, 300, 10, "mm/s"),
      faixa("Velocidade do robô", "velRobo", 25, 200, 5, "%")),
    h("h2", null, "Tela"),
    h("div", { class: "campos" }, qual.el),
    h("div", { class: "linha" }, h("label", { class: "opcao" }, prot, "Proteção da célula"), h("label", { class: "opcao" }, fov, "Campo da imagem da câmera")),
    h("h2", null, "Recomeçar"),
    h("div", { class: "linha" },
      h("button", { type: "button", class: "btn", onclick: () => socket.emit("zerar") }, "Zerar contadores"),
      h("button", { type: "button", class: "btn perigo", onclick: () => socket.emit("reiniciar") }, "Esvaziar a célula"),
      h("button", { type: "button", class: "btn", onclick: () => socket.emit("disparar"), title: "Só nos modos Demonstração e Manual" }, "Disparar a câmera")),
  );
}
