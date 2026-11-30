/* =====================================================================
   DIÁLOGOS DO CV-X (parte 2): Execução (3-95), Utilidade (4-2),
   Monitor EtherNet/IP (4-24), Estatística (4-36), Global (5-1),
   Câmera (3-2), Registro de imagem de referência (1-26), erros.
   ===================================================================== */
"use strict";

// miniatura da ferramenta: imagem da última captura com a região em azul
function miniFerr(cv, f) {
  cv.width = 144; cv.height = 108;
  const c = cv.getContext("2d");
  c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height);
  const esc = cv.width / 640;
  const regiao = () => { if (!f || !f.regiao) return; c.save(); c.scale(esc, esc); c.strokeStyle = "#1e78ff"; c.lineWidth = 2 / esc; c.stroke(new Path2D(caminhoRegiao(f.regiao)), "evenodd"); c.restore(); };
  const u = APP.est.ultimaLeitura;
  if (u && u.desc) IMG.obter(u.desc, G_CFG() ? G_CFG().camera : null).then((img) => { if (!img) return regiao(); const tmp = document.createElement("canvas"); IMG.paraCanvas(img, tmp); c.drawImage(tmp, 0, 0, cv.width, cv.height); regiao(); });
  else regiao();
}
const abaCam = () => h("div", { class: "abas-cam" }, h("span", { class: "cv-aba sel" }, svg(IC.camera, 20, 9), "1"));
const icVista = () => h("span", { class: "ic-vista" }, h("i", { class: "on" }, svg('<svg viewBox="0 0 14 12"><g fill="#8fb4ff"><rect x="1" y="1" width="5" height="4"/><rect x="8" y="1" width="5" height="4"/><rect x="1" y="7" width="5" height="4"/><rect x="8" y="7" width="5" height="4"/></g></svg>', 14, 12)), h("i", null, svg('<svg viewBox="0 0 14 12"><g stroke="#222" stroke-width="1.4"><path d="M4 2h9M4 6h9M4 10h9"/><path d="M1 2h1M1 6h1M1 10h1"/></g></svg>', 14, 12)));

// =====================================================================
// EXECUÇÃO (Execute Condition Settings, manual 3-96)
// =====================================================================
function dlgExecucao() {
  const cfg = G_CFG();
  if (!cfg) { DLG.mensagem(L("Os programas 041/042 executam sempre todas as ferramentas.", "Programs 041/042 always execute all tools.")); return; }
  const mapa = {};
  cfg.ferramentas.forEach((f) => { mapa[f.id] = { ...(f.execucao || { modo: "sempre" }), saidaJulg: f.saidaJulg !== false }; });
  const lista = h("div", { class: "exe-lista" });
  cfg.ferramentas.forEach((f) => {
    const ex = mapa[f.id];
    const cat = V.CATALOGO[f.chave];
    const cv = h("canvas");
    const outras = cfg.ferramentas.filter((x) => x.id !== f.id).map((x) => [x.id, x.id]);
    const extra = h("span", { style: { display: "flex", gap: "6px", paddingLeft: "10px", alignItems: "center" } });
    const desenharExtra = () => {
      extra.innerHTML = "";
      if (ex.modo !== "seguir") return;
      if (!outras.length) { ex.modo = "sempre"; return; }
      if (!ex.ref || !outras.some((o) => o[0] === ex.ref)) ex.ref = outras[0][0];
      ex.quando = ex.quando || "OK";
      extra.append(seletor(outras, ex.ref, (v) => { ex.ref = v; }, 84), L("for", "is"), seletor([["OK", "OK"], ["NG", "NG"]], ex.quando, (v) => { ex.quando = v; }, 70));
    };
    const modo = seletor([["sempre", L("Sempre executar", "Always Execute")], ["nunca", L("Nunca executar", "Never Execute")], ["seguir", L("Seguir o julgamento de", "Following the Judged Result of")]], ex.modo || "sempre", (v) => { ex.modo = v; desenharExtra(); }, 262);
    desenharExtra();
    lista.append(h("div", { class: "exe-lin" }, cv, h("div", { class: "nm" }, `${f.id}: ${nomeFerr(f)}`, h("br"), cat ? (APP.idioma === "en" ? cat.en : cat.pt) : ""), modo, extra));
    miniFerr(cv, f);
  });
  for (let i = cfg.ferramentas.length; i < 7; i++) lista.append(h("div", { class: "exe-lin" }));
  const corpo = h("div", { class: "exe-caixa" }, h("div", { class: "caixa-tit" }, L("Ajustes de condição de execução", "Execute Condition Settings"), h("span", { style: { flex: 1 } }), icVista()), abaCam(), lista);
  DLG.abrir({
    titulo: L("Ajustes de condição de execução", "Execute Condition Settings"), alto: true, largura: 1010, altura: 741, x: 7, y: 27, corpo,
    ajuda: L("Escolha quando cada ferramenta é executada: sempre, nunca ou conforme o julgamento (OK/NG) de outra ferramenta.\nServe para trocar o conteúdo da inspeção sem trocar de programa.", "Choose when each tool runs: always, never or following the judged result (OK/NG) of another tool."),
    botoes: [{ texto: "OK", acao: () => emitir("set_execucao", mapa) }, { texto: L("Cancelar", "Cancel") }],
  });
}

// =====================================================================
// UTILIDADE (manual 4-2)
// =====================================================================
const U_CTRL = '<g><rect x="7" y="17" width="9" height="20" fill="#5d6064" stroke="#222"/><rect x="17" y="17" width="9" height="20" fill="#3c3e41" stroke="#222"/><rect x="9" y="20" width="5" height="3" fill="#9aa"/></g>';
const U_SETAS = '<path d="M41 22H31M34.500 18.500L31 22l3.500 3.500" fill="none" stroke="#2bb14a" stroke-width="3"/><path d="M29 32h10M36 28.500l3.500 3.500-3.500 3.500" fill="none" stroke="#2aa9d8" stroke-width="3"/>'.replace(/\.500/g, ".5");
const U_FOTO = (x, y, w, hh) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#5aa7e8" stroke="#1d3d75"/><path d="M${x} ${y + hh}l${w * 0.35}-${hh * 0.5} ${w * 0.25} ${hh * 0.3} ${w * 0.15}-${hh * 0.2} ${w * 0.25} ${hh * 0.4}z" fill="#3c9a3c"/>`;
const uSvg = (s) => `<svg viewBox="0 0 48 48">${s}</svg>`;
const uTxt = (t, y = 13, tam = 8) => `<text x="34" y="${y}" font-family="Arial" font-size="${tam}" font-weight="700" text-anchor="middle" fill="#111">${t}</text>`;
const IC_UTIL = {
  navTool: uSvg('<circle cx="17" cy="20" r="11" fill="#e3262b"/><circle cx="31" cy="20" r="11" fill="#78b41e"/><text x="16" y="23" font-family="Arial" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">NG</text><text x="32" y="23" font-family="Arial" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">OK</text><path d="M16 38h14M26 34l4 4-4 4" fill="none" stroke="#2aa9d8" stroke-width="3"/>'),
  navAuto: uSvg(U_FOTO(14, 6, 24, 16) + '<rect x="7" y="16" width="26" height="22" fill="#d8323a" stroke="#7a1010"/><text x="17" y="32" font-family="Arial" font-size="10" font-weight="700" fill="#fff" text-anchor="middle">NG</text><path d="M26 30l5 6 10-14" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 30l5 6 10-14" fill="none" stroke="#666" stroke-width="2"/>'),
  repl: uSvg(U_FOTO(5, 8, 22, 18) + U_FOTO(21, 14, 22, 18) + '<path d="M14 38h16M26 34l4 4-4 4" fill="none" stroke="#2aa9d8" stroke-width="3"/>'),
  otim: uSvg('<rect x="17" y="4" width="14" height="12" rx="2" fill="#444" stroke="#111"/><rect x="20" y="16" width="8" height="5" fill="#222"/><path d="M24 22v10" stroke="#e3262b" stroke-width="2"/><rect x="8" y="33" width="32" height="5" fill="#f3f3f3" stroke="#666"/><path d="M24 38l-4 6h8z" fill="#f5a623"/>'),
  comp: uSvg('<rect x="9" y="8" width="30" height="16" fill="#fff" stroke="#444"/><circle cx="19" cy="16" r="6" fill="#e3262b"/><circle cx="29" cy="16" r="6" fill="#78b41e"/><g fill="none" stroke="#c89a14" stroke-width="3"><rect x="12" y="31" width="12" height="8" rx="4"/><rect x="22" y="31" width="12" height="8" rx="4"/></g>'),
  trace: uSvg('<rect x="5" y="8" width="26" height="18" fill="#dfefff" stroke="#2f6fd0" stroke-width="2"/><path d="M8 21h4v-8h5v8h4v-8h5v8h3" fill="none" stroke="#2f6fd0" stroke-width="1.6"/><rect x="26" y="20" width="8" height="20" fill="#5d6064" stroke="#222"/><rect x="35" y="20" width="8" height="20" fill="#3c3e41" stroke="#222"/>'),
  io: uSvg(U_CTRL + U_SETAS + uTxt("I/O", 13, 10)),
  rs: uSvg(U_CTRL + U_SETAS + uTxt("RS-", 9) + uTxt("232C", 16)),
  ethm: uSvg(U_CTRL + U_SETAS + '<text x="24" y="12" font-family="Arial" font-size="8" font-weight="700" text-anchor="middle" fill="#111">Ethernet</text>'),
  eipm: uSvg(U_CTRL + U_SETAS + '<text x="27" y="8" font-family="Arial" font-size="7" font-weight="700" text-anchor="middle" fill="#111">EtherNet</text><text x="36" y="15" font-family="Arial" font-size="7" font-weight="700" text-anchor="middle" fill="#111">/IP</text>'),
  escala: uSvg('<rect x="6" y="10" width="36" height="28" fill="#f3f3f3" stroke="#555"/>' + U_FOTO(13, 16, 24, 17) + '<path d="M8 13h32M9 12v26" stroke="#888" stroke-dasharray="2 2"/>'),
  telas: uSvg('<rect x="5" y="9" width="38" height="30" fill="#f3f3f3" stroke="#555"/>' + U_FOTO(8, 13, 15, 11) + U_FOTO(25, 13, 15, 11) + '<path d="M8 28h15M8 32h15M8 36h10M25 28h15M25 32h15" stroke="#777" stroke-width="1.4"/>'),
  estat: uSvg('<path d="M7 6v34h36" fill="none" stroke="#444" stroke-width="2"/><rect x="11" y="26" width="6" height="14" fill="#f5a623" stroke="#8a5a00"/><rect x="19" y="20" width="6" height="20" fill="#78b41e" stroke="#3d6a08"/><rect x="27" y="24" width="6" height="16" fill="#2aa9d8" stroke="#0d5a80"/><rect x="35" y="14" width="6" height="26" fill="#78b41e" stroke="#3d6a08"/><path d="M11 20l10-8 8 5 12-9" fill="none" stroke="#2f6fd0" stroke-width="2"/>'),
  lote: uSvg(U_FOTO(10, 6, 24, 14) + '<rect x="6" y="16" width="32" height="20" rx="2" fill="#e6e6e6" stroke="#555"/><circle cx="34" cy="34" r="9" fill="#3cb043" stroke="#1d6a22"/><path d="M31 29.500v9l8-4.500z" fill="#fff"/>'.replace(/\.500/g, ".5")),
  arq: uSvg(U_FOTO(11, 8, 26, 16) + '<path d="M5 24h38v16H5z" fill="#d6d6d6" stroke="#555"/><rect x="17" y="29" width="14" height="4" fill="#888"/>'),
  faixa: uSvg('<rect x="3" y="13" width="42" height="22" fill="#222"/><g fill="#fff"><rect x="5" y="15" width="3" height="2"/><rect x="11" y="15" width="3" height="2"/><rect x="17" y="15" width="3" height="2"/><rect x="23" y="15" width="3" height="2"/><rect x="29" y="15" width="3" height="2"/><rect x="35" y="15" width="3" height="2"/><rect x="41" y="15" width="3" height="2"/><rect x="5" y="31" width="3" height="2"/><rect x="11" y="31" width="3" height="2"/><rect x="17" y="31" width="3" height="2"/><rect x="23" y="31" width="3" height="2"/><rect x="29" y="31" width="3" height="2"/><rect x="35" y="31" width="3" height="2"/><rect x="41" y="31" width="3" height="2"/></g>' + U_FOTO(6, 19, 11, 10) + U_FOTO(19, 19, 11, 10) + U_FOTO(32, 19, 11, 10)),
  seg: uSvg('<circle cx="13" cy="24" r="5" fill="none" stroke="#c89a14" stroke-width="3"/><path d="M13 29v12M13 36h5M13 40h4" stroke="#c89a14" stroke-width="3"/><rect x="24" y="24" width="18" height="15" rx="2" fill="#e0b21c" stroke="#7a5a00"/><path d="M28 24v-5a5 5 0 0 1 10 0v5" fill="none" stroke="#777" stroke-width="3"/>'),
  conta: uSvg('<g><circle cx="14" cy="17" r="6" fill="#f0c9a0" stroke="#7a5a3a"/><path d="M4 40c0-9 4-14 10-14s10 5 10 14z" fill="#2f6fd0" stroke="#173a75"/><circle cx="35" cy="17" r="6" fill="#f0c9a0" stroke="#7a5a3a"/><path d="M25 40c0-9 4-14 10-14s10 5 10 14z" fill="#3c9a3c" stroke="#1d5a1d"/><path d="M28 6L21 42" stroke="#222" stroke-width="1.6"/></g>'),
  arqs: uSvg(U_FOTO(13, 6, 24, 16) + '<path d="M5 18h14l3 4h21v20H5z" fill="#e9bd4a" stroke="#7a5a00"/>'),
  rem: uSvg('<rect x="6" y="14" width="9" height="24" fill="#5d6064" stroke="#222"/><rect x="16" y="14" width="9" height="24" fill="#3c3e41" stroke="#222"/><rect x="28" y="4" width="12" height="15" rx="1" fill="#2f6fd0" stroke="#173a75"/><text x="34" y="14" font-family="Arial" font-size="7" font-weight="700" fill="#fff" text-anchor="middle">SD</text><rect x="28" y="21" width="12" height="13" fill="#888" stroke="#333"/><path d="M26 40h14M36 36.500l4 3.500-4 3.500" fill="none" stroke="#2aa9d8" stroke-width="3"/>'.replace(/\.500/g, ".5")),
};
function dlgUtilidade() {
  const setup = APP.est.modo === "programacao";
  const linhas = [
    [["navTool", L("Navegação de ajuste\nde ferramenta", "Tool Adjustment\nNavigation")], ["navAuto", L("Navegação de ajuste\nde auto-aprendizado", "Auto-Teach Inspection\nAdjustment Navigation")], ["repl", L("Replicação da\ninstalação da câmera", "Camera Installation\nReplication")], ["otim", L("Otimização da\ninstalação da câmera", "Camera Installation\nOptimization")], ["comp", L("Compartilhar condição\nde julgamento", "Share Judgment\nCondition")]],
    [["trace", L("Registro de rastreio", "Trace Log")], ["io", L("Monitor de E/S", "I/O Monitor"), true], ["rs", L("Monitor RS-232C", "RS-232C Monitor")], ["ethm", L("Monitor Ethernet", "Ethernet Monitor")], ["eipm", L("Monitor de memória\nEtherNet/IP", "EtherNet/IP\nMemory Monitor"), true]],
    [["escala", L("Escala", "Scaling")], ["telas", L("Telas de operação", "Operation Screens")], ["estat", L("Estatística", "Statistics"), true], ["lote", L("Teste em lote", "Batch Test")], ["arq", L("Ajustes de imagem\narquivada", "Archived Image\nSettings")], ["faixa", L("Ajustes da faixa\nde imagens", "Image Strip Settings")]],
    [["seg", L("Ajustes de segurança", "Security Settings")], ["conta", L("Trocar conta", "Change Account")], ["arqs", L("Gerenciar arquivos", "Manage Files")], ["rem", L("Remover mídia\nexterna", "Remove\nExternal Media")]],
  ];
  const grade = h("div", { class: "util-grade" });
  let dlg;
  linhas.forEach((lin, i) => {
    if (i) grade.append(h("div", { class: "sepa" }));
    lin.forEach(([id, t, sim]) => {
      const b = h("button", { type: "button", class: "util-item" + (sim ? "" : " nsim") }, h("span", { class: "q" }, svg(IC_UTIL[id], 48, 48)), h("span", { style: { whiteSpace: "pre-line" } }, t));
      b.addEventListener("click", () => {
        if (!sim) return DLG.mensagem(L("Esta função existe no CV-X real, mas não está simulada.", "This function exists on the real CV-X but is not simulated."), t.replace("\n", " "));
        DLG.fechar(dlg);
        if (id === "eipm") dlgMonitorEip(); else if (id === "estat") dlgEstatistica(); else dlgMonitorIO();
      });
      grade.append(b);
    });
  });
  dlg = DLG.abrir({ titulo: L("Utilidade", "Utility"), largura: 886, altura: 744, y: 12, corpo: grade,
    cab: { h3: L("Selecionar utilidade", "Select Utility"), altura: 130, linhas: [L("Lista as funções de utilidade deste controlador.", "Lists the various utility functions which this unit provides."), L("Tocar em um ícone ativa a função escolhida.", "Clicking each icon activates the selected utility function."), setup ? L("As funções em cinza existem no CV-X real, mas não estão neste simulador.", "Grayed functions exist on the real CV-X but are not in this simulator.") : L("No modo de execução, parte das funções fica indisponível.", "In Run Mode, some functions are unavailable.")] },
    botoes: [{ texto: L("Fechar", "Close") }] });
}

// ---------------------------------------------------------------------
// Monitor de memória EtherNet/IP (manual 4-24)
// ---------------------------------------------------------------------
function rodapeEip() {
  const st = h("span");
  const el = h("span", { style: { display: "flex", alignItems: "center", gap: "8px", paddingLeft: "34px" } }, L("Comunicação: Habilitada", "Communication: Enabled"), h("span", { style: { width: "90px" } }), L("Estado da comunicação cíclica:", "Cyclic Communication Status:"), st);
  el.atualizar = () => { const con = APP.est && APP.est.clp && APP.est.clp.conectado; st.className = con ? "conectado" : "desconectado"; st.textContent = con ? L("Conectado", "Connected") : L("Desconectado", "Disconnected"); };
  el.atualizar();
  return el;
}
const TAM_EIP = 496;
function dlgMonitorEip() {
  const rod = rodapeEip();
  const timer = setInterval(() => rod.atualizar(), 500);
  const e4 = (n) => String(n).padStart(4, "0");
  const lin = (t, n, a, b, recuo) => h("div", { class: "mon-lin" }, h("span", { style: { width: (recuo || 170) + "px", textAlign: "right" } }, t), h("span", { style: { width: "50px", textAlign: "right" } }, n), h("span", null, `Byte(${L("Endereço", "Address")} ${e4(a)} -  ${e4(b)})`));
  const ver = (f) => h("div", { style: { textAlign: "right", marginTop: "6px" } }, h("button", { type: "button", class: "b-claro", style: { width: "224px", height: "24px" }, onclick: f }, L("Ver lista", "View List")));
  const corpo = h("div", { class: "mon-main" },
    h("label", null, L(`Dados recebidos(${TAM_EIP}Byte)`, `Receive-Data(${TAM_EIP}Byte)`)),
    h("div", { class: "mon-caixa" }, lin(L("Área de bits", "Bit Allocation Area"), 12, 0, 11), lin(L("Área de bytes", "Byte Allocation Area"), TAM_EIP - 12, 12, TAM_EIP - 1), ver(() => dlgListaEip("recebe"))),
    h("label", null, L(`Dados enviados(${TAM_EIP}Byte)`, `Send-Data(${TAM_EIP}Byte)`)),
    h("div", { class: "mon-caixa" }, lin(L("Área de bits", "Bit Allocation Area"), 12, 0, 11), lin(L("Área de bytes", "Byte Allocation Area"), TAM_EIP - 12, 12, TAM_EIP - 1),
      h("div", { class: "mon-sub" }, lin(L("Área de resposta de comando", "Command Response Output Area"), 24, 24, 47, 262), lin(L("Área de saída de resultado", "Result Output Area"), TAM_EIP - 48, 48, TAM_EIP - 1, 262)), ver(() => dlgListaEip("envio"))));
  DLG.abrir({ titulo: L("Monitor de memória EtherNet/IP", "EtherNet/IP Memory Monitor"), alto: true, largura: 928, altura: 616, corpo, rodEsq: rod,
    cab: { h3: L("Monitor de memória EtherNet/IP", "EtherNet/IP Memory Monitor"), altura: 130, linhas: [L("Confirma os valores dos dados atribuídos à comunicação cíclica EtherNet/IP.", "EtherNet/IP Memory Monitor is a function to confirm data values assigned to EtherNet/IP cyclic communication."), L("Os dados trocados entre o controlador e o CLP podem ser acompanhados aqui: é útil para", "Data transmitted between the controller and a PLC can be monitored through this function, therefore, it is useful for"), L("confirmar a conexão entre o controlador e o CLP.", "confirming a sure connection between the controller and the PLC."), L("O tamanho real da conexão é definido pelo CLP (EDS: 2 a 1436 bytes).", "The actual connection size is set by the PLC (EDS: 2 to 1436 bytes).")] },
    botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
}

const NOMES_RX = { "0:0": "Command Request Flag", "0:3": "Result ACK Flag", "0:4": "Error Reset Request Flag", "1:0": "TRG1", "1:1": "TRG2", "1:2": "TRG3", "1:3": "TRG4" };
const NOMES_TX = { "0:0": "Command Complete Flag", "0:1": "Command Error Flag", "0:2": "Command Ready Flag", "0:3": "Result Ready Flag", "0:4": "Result OR Flag", "1:0": "READY1", "1:1": "READY2", "1:2": "READY3", "1:3": "READY4", "2:0": "ACK1", "2:1": "ACK2", "2:2": "ACK3", "2:3": "ACK4", "3:0": "BUSY", "3:1": "ERROR", "3:3": "RUN" };
function dlgListaEip(qual) {
  let modo = "dec";
  const rod = rodapeEip();
  const tbBits = h("tbody"), tbBytes = h("tbody");
  const celBits = [], celBytes = [];
  const e4 = (n) => String(n).padStart(4, "0");
  const nomeBitTx = (by, bi) => {
    if (by < 4) return NOMES_TX[`${by}:${bi}`] || "(Reserved)";
    const l = (APP.est.config.saidas || []).find((x) => x.byte === by && x.bit === bi);
    return `Tool Judge Value${(by - 4) * 8 + bi}` + (l ? `  [${nomeItemSaida(l.item)}]` : "");
  };
  for (let by = 0; by < 12; by++) for (let bi = 0; bi < 8; bi++) {
    const m = h("span", { class: "mon-bit" }, h("i"));
    celBits.push([by, bi, m]);
    tbBits.append(h("tr", null, h("td", { class: "end" }, `${e4(by)}:bit${bi}`), h("td", { style: { width: "72px" } }, m), h("td", null, qual === "recebe" ? NOMES_RX[`${by}:${bi}`] || "(Reserved)" : nomeBitTx(by, bi))));
  }
  const linhasBytes = [];
  if (qual === "recebe") {
    linhasBytes.push([12, 2, "ExecCondNo"], [14, 2, "(Reserved)"], [16, 4, "Command Number"]);
    for (let i = 1; i <= 20; i++) linhasBytes.push([16 + i * 4, 4, "Command Parameter" + i]);
  } else {
    linhasBytes.push([12, 4, "Error Code"], [16, 4, "Total Count"], [20, 4, "Command Result"]);
    for (let i = 1; i <= 6; i++) linhasBytes.push([20 + i * 4, 4, "Command Response Data" + i]);
    const mapa = APP.est.mapa || [];
    for (let a = 48, n = 1; a < 48 + 4 * 28; a += 4, n++) {
      const m = mapa.find((x) => x.byteInicial <= a && x.byteFinal >= a);
      linhasBytes.push([a, 4, `Result Data${n}` + (m ? `  [${m.nome}]` : "")]);
    }
  }
  for (const [a, tam, nome] of linhasBytes) {
    const v = h("span", { class: "mon-val" });
    celBytes.push([a, tam, v]);
    tbBytes.append(h("tr", null, h("td", { class: "end", style: { width: "70px" } }, e4(a)), h("td", { style: { width: "100px" } }, v), h("td", null, nome)));
  }
  const atual = () => {
    const est = APP.est; if (!est) return;
    rod.atualizar();
    let b;
    if (qual === "envio") b = est.bytes || [];
    else { const c = est.clp || {}; b = [(c.cmdRequest ? 1 : 0) | (c.resultAck ? 8 : 0) | (c.errorReset ? 16 : 0), c.trg1 ? 1 : 0]; }
    for (const [by, bi, m] of celBits) m.classList.toggle("on", !!((b[by] || 0) & (1 << bi)));
    for (const [a, tam, el] of celBytes) {
      let v = 0;
      for (let k = tam - 1; k >= 0; k--) v = v * 256 + (b[a + k] || 0);
      if (modo === "hex") el.textContent = v.toString(16).toUpperCase().padStart(tam * 2, "0");
      else if (modo === "sinal") { const lim = 2 ** (tam * 8 - 1); const s = v >= lim ? v - lim * 2 : v; el.textContent = (s < 0 ? "-" : "") + String(Math.abs(s)).padStart(tam === 2 ? 5 : 10, "0"); }
      else el.textContent = String(v).padStart(tam === 2 ? 5 : 10, "0");
    }
  };
  const sel = seletor([["dec", L("Decimal (sem sinal)", "Decimal (unsigned)")], ["sinal", L("Decimal (com sinal)", "Decimal (signed)")], ["hex", "Hexadecimal"]], modo, (v) => { modo = v; atual(); }, 200);
  const cabT = (...c) => h("thead", null, h("tr", null, c.map((x) => h("th", null, x))));
  const corpo = h("div", { class: "mon-listas" },
    h("div", null, h("div", { class: "rot" }, L("Área de bits", "Bit Allocation Area")), h("div", { class: "rol" }, h("table", { class: "tab-cv" }, cabT(L("Endereço", "Address"), L("Valor", "Value"), L("Descrição", "Descriptions")), tbBits))),
    h("div", null, h("div", { class: "rot" }, L("Área de bytes", "Byte Allocation Area")), h("div", { class: "rol" }, h("table", { class: "tab-cv" }, cabT(L("Endereço", "Address"), L("Valor", "Value"), h("span", { style: { display: "flex", alignItems: "center", gap: "10px" } }, L("Descrição", "Descriptions"), sel)), tbBytes))));
  atual();
  const timer = setInterval(atual, 300);
  DLG.abrir({ titulo: qual === "recebe" ? L("Lista de dados recebidos EtherNet/IP (do CLP)", "EtherNet/IP Receive-Data List") : L("Lista de dados enviados EtherNet/IP (ao CLP)", "EtherNet/IP Send-Data List"), largura: 947, altura: 721, y: 24, corpo, rodEsq: rod, semPad: true,
    ajuda: qual === "recebe" ? L("Bits que o CLP escreve na câmera (assembly 101). O simulador mostra os bits de comando; os parâmetros de comando não são simulados e ficam em zero.", "Bits written by the PLC (assembly 101). Command parameters are not simulated.") : L("Dados que a câmera envia ao CLP (assembly 100): bits de estado, Tool Judge Value e Result Data.", "Data sent to the PLC (assembly 100)."),
    botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
}

function dlgMonitorIO() {
  const celulas = [];
  const corpo = h("div", null, h("div", { style: { marginBottom: "10px", lineHeight: "20px" } }, L("Este simulador não tem os terminais paralelos do CV-X. O monitor mostra a área de bits (Tool Judge Value) enviada ao CLP: bytes 4 a 11 do assembly 100.", "This simulator has no parallel I/O terminals. The monitor shows the bit allocation area (Tool Judge Value) sent to the PLC: bytes 4 to 11 of assembly 100.")));
  for (let k = 0; k < 8; k++) {
    const lin = h("div", { style: { display: "flex", alignItems: "center", gap: "14px", height: "30px", borderBottom: "1px solid #d0d0d0" } }, h("span", { style: { width: "50px" } }, String(4 + k).padStart(4, "0")));
    for (let bit = 0; bit < 8; bit++) { const m = h("span", { class: "mon-bit" }, h("i")); celulas.push([k, bit, m]); lin.append(h("span", { style: { display: "flex", alignItems: "center", gap: "4px", fontSize: "11px" } }, m, "bit" + bit)); }
    corpo.append(lin);
  }
  const des = () => { const b = (APP.est && APP.est.bitsSaida) || []; for (const [k, bit, m] of celulas) m.classList.toggle("on", !!(b[k] & (1 << bit))); };
  des();
  const timer = setInterval(des, 300);
  DLG.abrir({ titulo: L("Monitor de E/S", "I/O Monitor"), largura: 640, altura: 430, corpo, botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
}

// =====================================================================
// ESTATÍSTICA (manual 4-36)
// =====================================================================
function dlgEstatistica() {
  const cfg = G_CFG();
  if (!cfg) { DLG.mensagem(L("A estatística é registrada nos programas genéricos (os que você monta pelo Catálogo de ferramentas).", "Statistics are recorded in generic programs.")); return; }
  let aba = "lista", ferr = APP.ferrSel && ferrPorId(APP.ferrSel) ? APP.ferrSel : (cfg.ferramentas[0] || {}).id, item = null, dados = {};
  const esq = h("div", { class: "est-esq" }), dir = h("div", { class: "est-dir" });
  const itensDe = (f) => (f ? V.itensDe(f.motor, f.cfg).filter((x) => x[0] !== "texto") : []);
  const tem = (v) => v !== null && v !== undefined;
  const stats = (v, lim) => {
    const n = v.length;
    if (!n) return null;
    const m = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1));
    let ng = 0; v.forEach((x) => { if ((tem(lim.min) && x < lim.min) || (tem(lim.max) && x > lim.max)) ng++; });
    const cpu = tem(lim.max) && sd ? (lim.max - m) / (3 * sd) : null, cpl = tem(lim.min) && sd ? (m - lim.min) / (3 * sd) : null;
    return { n, m, sd, max: Math.max(...v), min: Math.min(...v), ng, cpu, cpl, cpk: cpu !== null && cpl !== null ? Math.min(cpu, cpl) : cpu ?? cpl };
  };
  const desEsq = () => {
    esq.innerHTML = "";
    const lf = h("div", { class: "cv-lista est-ferrs" });
    cfg.ferramentas.forEach((f) => {
      const cv = h("canvas"), cat = V.CATALOGO[f.chave];
      const b = h("button", { type: "button", class: f.id === ferr ? "sel" : "" }, cv, h("span", null, `${f.id}: ${nomeFerr(f)}`, h("br"), cat ? (APP.idioma === "en" ? cat.en : cat.pt) : ""));
      b.addEventListener("click", () => { ferr = f.id; item = null; desEsq(); desDir(); });
      lf.append(b); miniFerr(cv, f);
    });
    const f = ferrPorId(ferr), its = itensDe(f);
    if (!item && its.length) item = its[0][0];
    const li = listaEscolha(its.map((x) => [x[0], APP.idioma === "en" ? x[2] : x[1]]), item, (v) => { item = v; desDir(); }, 182);
    li.style.borderTop = "0";
    esq.append(h("div", { class: "est-bloco", style: { top: "22px" } }, h("div", { class: "caixa-tit" }, L("Selecionar ferramenta", "Select Tool"), h("span", { style: { flex: 1 } }), icVista()), abaCam(), lf),
      h("div", { class: "est-seta" }),
      h("div", { class: "est-bloco", style: { top: "332px" } }, h("div", { class: "caixa-tit" }, L("Selecionar", "Select")), li),
      h("button", { type: "button", class: "b-claro", disabled: true, style: { position: "absolute", left: "100px", top: "564px", width: "152px", height: "32px" } }, L("Selecionar dados", "Select Data")));
  };
  const desDir = () => {
    dir.innerHTML = "";
    const f = ferrPorId(ferr), def = itensDe(f).find((x) => x[0] === item);
    const dec = def ? Math.max(def[3] || 0, 3) : 3;
    const lim = (f && (f.cfg.juiz || {})[item]) || {};
    const v = (f && dados[`${ferr}.${item}`]) || [];
    const s = stats(v, lim);
    const fx = (x) => (x === null || x === undefined || !Number.isFinite(x) ? "-----------.---" : x.toFixed(3));
    const limTxt = (x) => (tem(x) ? Number(x).toFixed(3).padStart(13, "0") : "---------.---");
    dir.append(DLG.abas([["lista", L("Lista de medidas", "Measured List")], ["graf", L("Gráfico de tendência", "Trend Graph")], ["hist", L("Histograma", "Histogram"), true], ["proc", L("Monitor de processo", "Process Monitor"), true]], aba, (id) => { aba = id; desDir(); }));
    dir.append(h("div", { style: { display: "flex", alignItems: "center", gap: "10px", height: "26px", marginBottom: "20px" } }, L("Inferior", "Lower"), h("span", { class: "mon-val", style: { width: "120px", marginLeft: "12px" } }, limTxt(lim.min)), h("span", { style: { width: "6px" } }), L("Superior", "Upper"), h("span", { class: "mon-val", style: { width: "120px", marginLeft: "12px" } }, limTxt(lim.max)),
      h("button", { type: "button", class: "b-claro", disabled: true, style: { width: "160px", height: "24px" } }, L("Achar tolerância", "Find Tolerance"))));
    const linhaEst = (a, b) => h("div", null, h("span", null, a), h("span", null, b));
    const ok = s ? s.n - s.ng : 0;
    const acum = h("div", { class: "est-caixa" }, h("h5", null, L("Acumulado", "Accumulation")), linhaEst(L("Executadas", "Executed"), s ? s.n : 0), linhaEst(L("Cont OK", "OK Count"), ok), linhaEst(L("Cont NG", "NG Count"), s ? s.ng : 0), linhaEst(L("Rendimento", "Yield Rate"), s ? ((ok / s.n) * 100).toFixed(3) + " %" : "---.--- %"), linhaEst(L("Não executadas", "Non-executed"), 0));
    const c3 = (x) => (x === null || x === undefined ? "-.---" : x.toFixed(3));
    const estd = h("div", { class: "est-caixa", style: { marginTop: "10px" } }, h("h5", null, L("Dados estatísticos", "Statistical Data")), linhaEst(L("Valor máx.", "Max.  Value"), fx(s && s.max)), linhaEst(L("Valor mín.", "Min.  Value"), fx(s && s.min)), linhaEst(L("Desvio (σ)", "Deviation (σ)"), fx(s && s.sd)), linhaEst(L("Média + 3σ", "Average + 3 σ"), fx(s && s.m + 3 * s.sd)), linhaEst(L("Média", "Average"), fx(s && s.m)), linhaEst(L("Média - 3σ", "Average -  3 σ"), fx(s && s.m - 3 * s.sd)), linhaEst("Cpu", c3(s && s.cpu)), linhaEst("Cpl", c3(s && s.cpl)), linhaEst("Cpk", c3(s && s.cpk)));
    let principal;
    if (aba === "lista") {
      const tb = h("tbody");
      if (!v.length) tb.append(h("tr", null, h("td", { colspan: 4, style: { paddingLeft: "26px" } }, L("Nenhum", "None"))));
      v.slice(-200).reverse().forEach((x, i) => { const ng = (tem(lim.min) && x < lim.min) || (tem(lim.max) && x > lim.max); tb.append(h("tr", null, h("td", { class: ng ? "ng" : "" }, ng ? "NG" : "OK"), h("td", { style: { textAlign: "right" } }, v.length - i), h("td", { class: ng ? "ng" : "", style: { textAlign: "right", letterSpacing: ".06em" } }, x.toFixed(dec)), h("td", null, ""))); });
      for (let i = v.length; i < 16; i++) tb.append(h("tr", null, h("td", { colspan: 4 }, "")));
      principal = h("div", { class: "est-tab" }, h("table", null, h("thead", null, h("tr", null, h("th", { style: { width: "58px" } }, L("Julg.", "Judge")), h("th", { style: { width: "90px" } }, L("Cont", "Count"), h("span", { style: { float: "right", fontSize: "8px" } }, "▼")), h("th", null, L("Valor medido", "Measured Value")), h("th", { style: { width: "62px", borderRight: "0" } }, L("Arquivo", "Archive")))), tb));
    } else {
      const cv = h("canvas", { class: "est-graf", width: 680, height: 840, style: { height: "420px", border: "1px solid #000" } });
      principal = cv;
      requestAnimationFrame(() => {
        const c = cv.getContext("2d"), W = cv.width, H = cv.height;
        c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
        if (!v.length) return;
        const vals = [...v, ...(tem(lim.min) ? [lim.min] : []), ...(tem(lim.max) ? [lim.max] : [])];
        let mn = Math.min(...vals), mx = Math.max(...vals); if (mx === mn) { mx += 1; mn -= 1; }
        const pad = (mx - mn) * 0.1; mn -= pad; mx += pad;
        const Y = (x) => H - 40 - ((x - mn) / (mx - mn)) * (H - 70), X = (i) => 100 + (i / Math.max(1, v.length - 1)) * (W - 130);
        c.strokeStyle = "#ccc"; c.font = "22px Arial"; c.fillStyle = "#333";
        for (let k = 0; k <= 4; k++) { const val = mn + ((mx - mn) * k) / 4, y = Y(val); c.beginPath(); c.moveTo(100, y); c.lineTo(W - 20, y); c.stroke(); c.fillText(val.toFixed(1), 6, y + 8); }
        c.lineWidth = 3;
        if (tem(lim.max)) { c.strokeStyle = "#e3262b"; c.beginPath(); c.moveTo(100, Y(lim.max)); c.lineTo(W - 20, Y(lim.max)); c.stroke(); }
        if (tem(lim.min)) { c.strokeStyle = "#2f6fd0"; c.beginPath(); c.moveTo(100, Y(lim.min)); c.lineTo(W - 20, Y(lim.min)); c.stroke(); }
        c.strokeStyle = "#1e8e1e"; c.beginPath(); v.forEach((x, i) => (i ? c.lineTo(X(i), Y(x)) : c.moveTo(X(i), Y(x)))); c.stroke();
        v.forEach((x, i) => { const ng = (tem(lim.min) && x < lim.min) || (tem(lim.max) && x > lim.max); c.fillStyle = ng ? "#e3262b" : "#1e8e1e"; c.fillRect(X(i) - 4, Y(x) - 4, 8, 8); });
      });
    }
    dir.append(h("div", { style: { display: "grid", gridTemplateColumns: "340px 266px", gap: "12px" } },
      h("div", null, principal, h("div", { style: { display: "flex", alignItems: "center", gap: "10px", margin: "12px 0 0 10px" } }, L("Páginas:", "Pages:"), h("span", { class: "mon-val", style: { width: "78px", marginLeft: "50px" } }, "0001"), "/", h("span", { style: { width: "30px", textAlign: "right" } }, "1")),
        h("div", { style: { margin: "10px 0 0 10px" } }, L("Máx. de registros:", "Max.  Records:"), h("span", { style: { marginLeft: "44px" } }, "20000"))),
      h("div", null, acum, estd, h("div", { style: { display: "flex", gap: "6px", marginTop: "10px", justifyContent: "flex-end" } },
        h("button", { type: "button", class: "b-claro", disabled: true, style: { width: "120px", height: "24px" } }, L("Salvar", "Save")),
        h("button", { type: "button", class: "b-claro", style: { width: "120px", height: "24px" }, onclick: () => DLG.confirmar(L("Limpar os dados da estatística?", "Clear the statistics data?"), () => emitir("estat_limpar", () => carregar())) }, L("Limpar", "Clear"))))));
  };
  const carregar = () => emitir("pedir_estat", (d) => { dados = d || {}; desDir(); });
  desEsq(); desDir(); carregar();
  const timer = setInterval(carregar, 1500);
  DLG.abrir({ titulo: L("Estatística", "Statistics"), alto: true, largura: 1014, altura: 748, y: 10, semPad: true, corpo: h("div", null, esq, dir),
    ajuda: L("A cada inspeção o controlador guarda os valores medidos. Escolha a ferramenta e o valor à esquerda.\nA lista mostra as medições; o gráfico de tendência mostra a evolução com os limites inferior (azul) e superior (vermelho).", "At each inspection the controller stores measured values. Select the tool and the value on the left."),
    botoes: [{ texto: "OK" }, { texto: L("Cancelar", "Cancel") }], aoFechar: () => clearInterval(timer) });
}

// =====================================================================
// GLOBAL (manual 5-1): rede, EtherNet/IP, sistema (idioma)
// =====================================================================
function menuGlobal(ancora) {
  DLG.menu(ancora, [
    { texto: L("Comunicação e E/S", "Communications & I/O"), acao: () => dlgGlobal("rede") },
    { texto: L("Câmera comum", "Camera Common"), acao: () => dlgGlobal("camcomum") },
    { texto: L("Sistema", "System"), acao: () => dlgGlobal("sistema") },
    { texto: L("Segurança", "Security"), desab: true },
  ], { semIcone: true, largura: 170 });
}
function dlgGlobal(paginaIni) {
  let pagina = paginaIni || "rede", dlg = null;
  const g = { ...(APP.est.global || {}) };
  const corpo = h("div");
  const itens = [["rede", L("Rede", "Network"), true], ["term", L("Terminal externo", "External Terminal")], ["plc", "PLC-Link"], ["rs", "RS-232C"], ["toque", L("Painel de toque", "CA Series Touch Panel")], ["ftp", "FTP"], ["vnc", "VNC"], ["eip", "EtherNet/IP", true], ["pn", "PROFINET"], ["ecat", "EtherCAT"], ["sntp", "SNTP"], ["camcomum", L("Câmera comum", "Camera Common")], ["sistema", L("Sistema", "System"), true]];
  const GUIA = {
    rede: [L("Rede", "Network"), L("Define o endereço IP e as portas deste controlador.", "Sets the IP address and ports of this controller.")],
    eip: ["EtherNet/IP", L("Define a comunicação cíclica EtherNet/IP (adapter) com o CLP.", "Sets the EtherNet/IP cyclic communication (adapter) with the PLC.")],
    sistema: [L("Sistema", "System"), L("Nome do controlador e idioma das telas.", "Controller name and display language.")],
  };
  const montar = () => {
    corpo.innerHTML = "";
    if (dlg) { const c = $(".dlg-cab", dlg); $$("h3, div:not(.pg)", c).forEach((x) => x.remove()); const gi = GUIA[pagina] || [itens.find((x) => x[0] === pagina)[1], ""]; c.prepend(h("h3", null, gi[0]), h("div", null, gi[1])); }
    if (pagina === "rede") return corpo.append(paginaRede());
    if (pagina === "eip") {
      corpo.append(h("div", { class: "grade-form", style: { gridTemplateColumns: "250px 1fr", marginTop: "10px" } },
        h("label", null, "EtherNet/IP"), seletor([["1", L("Habilitar", "Enable")]], "1", () => {}, 160),
        h("label", null, L("Tamanho dos dados cíclicos", "Cyclic Communication Data Size")), h("span", null, L("Definido pelo CLP (EDS: 2 a 1436 bytes)", "Set by the PLC (EDS: 2 to 1436 bytes)")),
        h("label", null, L("Ponto decimal", "Decimal Point")), seletor([["fixo", L("Ponto fixo (x 1000, DINT 32 bits)", "Fixed-point (x 1000, 32-bit integer)")], ["flutuante", L("Ponto flutuante (REAL 32 bits)", "Floating-point (32-bit REAL)")]], g.decimal || "fixo", (v) => { g.decimal = v; }, 280),
        h("label", null, L("Arquivo EDS", "EDS File")), h("span", null, "Keyence_5005_0102.eds")));
      corpo.append(h("div", { style: { marginTop: "22px", lineHeight: "20px", color: "#333" } }, L("O ponto decimal vale para os valores medidos com casas decimais da área de bytes dos programas genéricos.", "The decimal point applies to measured values with decimals in the byte area of generic programs.")));
      return;
    }
    if (pagina === "sistema") {
      const nomeB = h("button", { type: "button", class: "campo-txt", style: { width: "240px" } }, g.nomeControlador || "CV-X480");
      nomeB.addEventListener("click", () => tecladoTexto({ titulo: L("Nome do controlador", "Controller Name"), valor: g.nomeControlador, maiusculas: false }, (v) => { if (v) { g.nomeControlador = v; nomeB.textContent = v; } }));
      corpo.append(h("div", { class: "grade-form", style: { gridTemplateColumns: "250px 1fr", marginTop: "10px" } }, h("label", null, L("Nome do controlador", "Controller Name")), nomeB, h("label", null, L("Idioma", "Language")), seletor([["pt", "Português"], ["en", "English"]], g.idioma || "pt", (v) => { g.idioma = v; }, 200),
        h("label", null, L("Modelo", "Model")), h("span", null, "CV-X480 (" + L("simulado", "simulated") + ")"), h("label", null, L("Versão do programa", "Program Setting Version")), h("span", null, "5. 5")));
      return;
    }
    corpo.append(DLG.naoSimulado(itens.find((x) => x[0] === pagina)[1]));
  };
  const paginaRede = () => {
    const cam = APP.camera || {};
    const ips = (APP.geral && APP.geral.rede.ips) || [];
    const usados = new Set((APP.geral ? APP.geral.ipsEmUso : []).filter((ip) => ip !== cam.ip));
    let ip = cam.ip, ipClp = cam.ipClp || "", nome = cam.nome || "", porta = cam.portaUdp || 2222;
    const ipIni = ips.some((i) => i.ip === ip) || ip === "0.0.0.0" ? ip : "0.0.0.0";
    const selIp = seletor([["0.0.0.0", L("Todos os IPs deste PC", "All IPs of this PC")], ...ips.filter((i) => !usados.has(i.ip)).map((i) => [i.ip, `${i.ip}  (${i.interface})`])], ipIni, (v) => { ip = v; }, 300);
    const bNome = h("button", { type: "button", class: "campo-txt", style: { width: "300px" } }, nome);
    bNome.addEventListener("click", () => tecladoTexto({ titulo: L("Nome da câmera", "Camera name"), valor: nome, maiusculas: false, max: 30 }, (v) => { if (v) { nome = v; bNome.textContent = v; } }));
    const inClp = h("input", { type: "text", class: "campo-txt", style: { width: "300px" }, value: ipClp, placeholder: L("automático", "automatic") });
    inClp.addEventListener("input", () => { ipClp = inClp.value.trim(); });
    return h("div", null,
      cam.erroRede ? h("div", { class: "aviso-cv erro" }, cam.erroRede) : null,
      h("div", { class: "grade-form", style: { gridTemplateColumns: "250px 1fr", marginTop: "10px" } },
        h("label", null, L("Nome", "Name")), bNome,
        h("label", null, L("Endereço IP do controlador", "IP Address")), selIp,
        h("label", null, L("IP do CLP (destino do T->O)", "PLC IP (T->O destination)")), inClp,
        h("label", null, L("Porta UDP de E/S (recebe o O->T)", "I/O UDP port (O->T)")), h("span", null, campoValor({ valor: porta, min: 1024, max: 65535, largura: 90 }, (v) => { porta = v; })),
        h("label", null, L("Porta TCP", "TCP Port")), h("span", null, "44818 (EtherNet/IP)")),
      h("div", { style: { margin: "20px 0 12px", lineHeight: "20px", color: "#333" } }, L("Cada câmera atende só no seu IP. Para criar IPs na rede virtual SIM-HUB, use a aba Rede do HUB (ou o configurar_rede_virtual.bat) e reinicie o simulador. O IP do CLP só precisa ser preenchido quando o CODESYS roda neste mesmo PC.", "Each camera listens only on its own IP. Create IPs on the SIM-HUB virtual network in the HUB Network tab and restart the simulator.")),
      h("button", { type: "button", class: "b-claro", style: { height: "30px", padding: "0 16px" }, onclick: () => { emitir("set_rede", { ipEscuta: ip, ipClp, nome, portaUdp: porta }); DLG.mensagem(L("Comunicação reiniciada com os novos ajustes.", "Communication restarted with the new settings.")); } }, L("Aplicar e reiniciar a comunicação", "Apply and restart communication")));
  };
  const nav = DLG.navLista(itens.map(([id, t]) => ({ id, texto: t })), pagina, (id) => { pagina = id; montar(); });
  dlg = DLG.abrir({ titulo: L("Ajustes globais", "Global Settings"), largura: 960, altura: 690, nav, corpo, cab: { h3: "", linhas: [], altura: 96 },
    botoes: [{ texto: "OK", acao: () => { emitir("set_global", { decimal: g.decimal, idioma: g.idioma, nomeControlador: g.nomeControlador }); } }, { texto: L("Cancelar", "Cancel") }] });
  montar();
}

// =====================================================================
// AJUSTES DA CÂMERA (manual 3-2 a 3-17)
// =====================================================================
function dlgCamera() {
  const cfg = G_CFG();
  const cam = cfg ? { ...cfg.camera } : { modelo: "CA-HX048C", obturador: "1/1000", sensibilidade: 1, iluminacao: 1, shift: 0, span: 1 };
  let aba = "camera";
  const corpo = h("div");
  const gf = (...c) => h("div", { class: "grade-form", style: { gridTemplateColumns: "230px 1fr", marginTop: "6px" } }, ...c);
  const montar = () => {
    corpo.innerHTML = "";
    corpo.append(DLG.abas([["camera", L("Câmera", "Camera")], ["trigger", "Trigger"], ["luz", L("Iluminação", "Lighting")], ["avanc", L("Avançado", "Set Advanced")]], aba, (id) => { aba = id; montar(); }));
    if (!cfg) corpo.append(h("div", { class: "aviso-cv" }, L("Nos programas 041/042 a captura é fixa (as ferramentas desses programas não usam a imagem).", "In programs 041/042 capture is fixed.")));
    if (aba === "camera") {
      corpo.append(gf(
        h("label", null, L("Modelo", "Model")), h("span", null, "CA-HX048C (" + L("colorida, 0,47 MP", "color, 0.47 MP") + ")"),
        h("label", null, L("Tamanho", "Size")), h("span", null, "640 x 480 (VGA)"),
        h("label", null, L("Velocidade do obturador", "Shutter Speed")), seletor(V.OBTURADORES.map((o) => [o, o]), cam.obturador, (v) => { cam.obturador = v; }, 160, !cfg),
        h("label", null, L("Sensibilidade", "Sensitivity")), h("span", null, campoValor({ valor: cam.sensibilidade, min: 1, max: 9.99, dec: 2, largura: 90 }, (v) => { cam.sensibilidade = v; })),
        h("label", null, L("Controle de ganho: Shift", "Gain Control: Shift")), h("span", null, campoValor({ valor: cam.shift, min: -255, max: 255, largura: 90 }, (v) => { cam.shift = v; })),
        h("label", null, L("Controle de ganho: Span", "Gain Control: Span")), h("span", null, campoValor({ valor: cam.span, min: 0, max: 7.9, dec: 1, largura: 90 }, (v) => { cam.span = v; }))));
      corpo.append(h("div", { style: { marginTop: "20px", lineHeight: "20px", color: "#333" } }, L("Obturador mais rápido = imagem mais escura. Sensibilidade maior = mais claro, porém com mais ruído (como na câmera real).", "Faster shutter = darker image. Higher sensitivity = brighter image with more noise.")));
    } else if (aba === "trigger") {
      corpo.append(gf(h("label", null, L("Sinal de trigger", "Trigger Signal")), h("span", null, L("Externo: TRG1 via EtherNet/IP ou botão Exec", "External: TRG1 via EtherNet/IP or Run button")), h("label", null, L("Atraso do trigger (ms)", "Trigger Delay (ms)")), h("span", null, "0")));
    } else if (aba === "luz") {
      corpo.append(gf(h("label", null, L("Intensidade da iluminação (simulador)", "Light intensity (simulator)")), h("span", null, campoValor({ valor: cam.iluminacao, min: 0, max: 3, dec: 2, largura: 90 }, (v) => { cam.iluminacao = v; })), h("label", null, L("Saída de flash", "Flash Output")), h("span", null, "FLASH1")));
    } else corpo.append(DLG.naoSimulado(L("Captura múltipla, HDR, calibração", "Multi-Capture, HDR, calibration")));
  };
  montar();
  DLG.abrir({ titulo: L("Ajustes da câmera", "Camera Settings") + " CAM1", alto: true, largura: 780, altura: 560, corpo, cab: { h3: L("Ajustes da câmera", "Camera Settings"), linhas: [L("Define o modelo da câmera e as condições de captura (obturador, sensibilidade e ganho).", "Sets the camera model and capture conditions (shutter speed, sensitivity and gain).")], altura: 80 },
    botoes: [{ texto: "OK", acao: () => { if (cfg) emitir("set_camera", cam); } }, { texto: L("Cancelar", "Cancel") }] });
}

// =====================================================================
// REGISTRO DE IMAGEM DE REFERÊNCIA (manual 1-26)
// =====================================================================
function dlgRegistrarImagem() {
  const cfg = G_CFG();
  if (!cfg) { DLG.mensagem(L("Os programas 041/042 não usam imagem de referência.", "Programs 041/042 do not use reference images.")); return; }
  let num = 0, sel = null, dlg = null;
  while ((cfg.referencias || {})[num] && num < 899) num++;
  const refs = h("div", { class: "cv-lista refs" });
  const cv = h("canvas", { width: 640, height: 480 });
  const pintar = () => {
    const d = APP.descExibida;
    const c = cv.getContext("2d");
    if (!d) { c.fillStyle = "#000"; c.fillRect(0, 0, 640, 480); c.strokeStyle = "#ffe21a"; c.lineWidth = 2; c.beginPath(); c.moveTo(304, 240); c.lineTo(336, 240); c.moveTo(320, 224); c.lineTo(320, 256); c.stroke(); return; }
    IMG.obter(d, G_CFG() ? G_CFG().camera : null).then((img) => { if (img && cv.isConnected) IMG.paraCanvas(img, cv); });
  };
  const desenhar = () => {
    refs.innerHTML = "";
    const lista = Object.keys(G_CFG().referencias || {}).map(Number).sort((a, b) => a - b);
    for (const n of lista) {
      const c = h("canvas");
      const b = h("button", { type: "button", class: n === sel ? "sel" : "" }, c, `1 - ${pad3(n)}`);
      b.addEventListener("click", () => { sel = n; desenhar(); });
      refs.append(b);
      IMG.mini(c, G_CFG().referencias[n], G_CFG().camera);
    }
  };
  const bNum = campoValor({ valor: num, min: 0, max: 899, largura: 40, formato: pad3 }, (v) => { num = v; });
  const salvar = () => {
    const desc = APP.descExibida && !APP.descExibida.legado ? APP.descExibida : null;
    emitir("ref_registrar", num, desc, (e) => { if (e) DLG.mensagem(e); setTimeout(() => { sel = num; desenhar(); }, 200); });
  };
  const ic = (i) => h("span", { class: "cv-ico" }, svg(i, 20, 18));
  const corpo = h("div", { class: "reg" },
    h("div", { class: "reg-img" }, h("div", { class: "cv-vista" }, h("span", { class: "cv-sel", style: { width: "155px" } }, h("select", { disabled: true }, h("option", null, L("Imagem atual", "Current Image")))), h("span", { class: "cv-sel", style: { width: "155px" } }, h("select", { disabled: true }, h("option", null, "Raw 2"))), h("span", { class: "cv-vsep" }), ic(IC.atualizar), h("span", { class: "cv-vsep" }), ic(IC.zoomMais), ic(IC.zoomMenos), ic(IC.ajustar), h("span", { class: "cv-zoom" }, "100%")), cv),
    h("div", { class: "reg-aj" }, h("div", null, L("Ajustar posição", "Adjust Position"), seletor([["", L("Personalizado", "Custom")]], "", () => {}, 150, true)),
      h("div", null, L("Direção X", "X Direction"), h("span", { class: "mon-val", style: { width: "78px" } }, "0000. 000")), h("div", null, L("Direção Y", "Y Direction"), h("span", { class: "mon-val", style: { width: "78px" } }, "0000. 000")), h("div", null, L("Direção θ", "θ Direction"), h("span", { class: "mon-val", style: { width: "78px" } }, "000. 000")),
      h("div", null, h("label", { class: "cx" }, h("input", { type: "checkbox", checked: true, disabled: true }), L("Usar mouse", "Use Mouse")), h("button", { type: "button", class: "b-claro", disabled: true, style: { width: "80px", height: "22px" } }, L("Limpar", "Clear")))),
    h("div", { class: "reg-meio" }, h("div", null, L("Salvar em", "Saved to")), h("div", { style: { margin: "10px 0 14px 12px", display: "flex", alignItems: "center", gap: "8px" } }, "1 -", bNum),
      h("button", { type: "button", class: "b-claro", style: { width: "72px", height: "50px", padding: "0", whiteSpace: "nowrap", fontSize: "11.5px" }, onclick: salvar }, L("Salvar >>", "Save >>")),
      h("div", { style: { margin: "22px 0 8px" } }, L("Formato", "Format")), seletor([["bmp", "BMP"]], "bmp", () => {}, 60)),
    h("div", { class: "reg-lista" }, h("div", { class: "caixa-tit" }, L("Lista de imagens de ref.", "Reference Image List"), h("span", { style: { flex: 1 } }),
      h("button", { type: "button", class: "b-claro", style: { width: "26px", height: "24px", padding: 0 }, title: L("Excluir", "Delete"), onclick: () => { if (sel === null) return; DLG.confirmar(L(`Excluir a imagem de referência 1 - ${pad3(sel)}?`, `Delete reference image 1 - ${pad3(sel)}?`), () => { emitir("ref_excluir", sel); sel = null; setTimeout(desenhar, 200); }); } }, svg(IC.lixo, 14, 14))), refs,
      h("div", { style: { display: "flex", alignItems: "center", gap: "10px", marginTop: "8px" } }, h("span", { class: "sd" }, "1"), L("Espaço livre", "Free Space")), h("div", { style: { textAlign: "right", marginTop: "4px" } }, "107. 08GB/200. 02GB")),
    h("button", { type: "button", class: "b-escuro reg-faixa", disabled: true }, svg(IC.faixa, 24, 14)),
    h("button", { type: "button", class: "b-azul cv-run reg-run", onclick: () => { APP.imgSel = null; emitir("disparar"); setTimeout(pintar, 500); setTimeout(pintar, 1200); } }, svg(IC.play, 16, 14), L("Exec", "Run")),
    h("button", { type: "button", class: "b-azul cv-cont reg-cont", disabled: true }, svg(IC.continuo, 24, 20)));
  desenhar(); pintar();
  dlg = DLG.abrir({ titulo: L("Registro de imagem de referência", "Reference Image Registration") + " CAM1", alto: true, largura: 1012, altura: 764, x: 6, y: 4, corpo, semPad: true,
    ajuda: L("Registra a imagem exibida como imagem de referência (peça boa) para os ajustes e para o julgamento.\n1. Toque em Exec para capturar a peça boa.\n2. Escolha o número em \"Salvar em\" e toque em \"Salvar >>\".", "Registers the displayed image as the reference image.\n1. Click Run to capture a good part.\n2. Choose the number in \"Saved to\" and click \"Save >>\"."),
    botoes: [{ texto: L("Fechar", "Close") }] });
}

function dlgErros() {
  const e = APP.est.erros || [];
  DLG.abrir({ titulo: L("Lista de erros", "Error List"), largura: 620, altura: 360,
    corpo: h("div", { class: "cv-lista", style: { height: "230px" } }, e.map((x) => h("button", { type: "button", style: { height: "auto", minHeight: "30px", whiteSpace: "normal", lineHeight: "18px", padding: "5px 8px" } }, h("span", { style: { color: "#e3262b", fontWeight: 700 } }, "!"), Ln(x)))),
    botoes: [{ texto: L("Fechar", "Close") }] });
}
