/* =====================================================================
   DIÁLOGOS DO CV-X: estrutura comum (barra azul, cabeçalho cinza,
   lista à esquerda, OK/Cancelar) e as telas do manual:
   Catálogo de ferramentas (1-32), Programas (1-23, 1-54), Saída (3-98),
   Execução (3-95), Utilidade (4-2), Global (5-1), Câmera (3-2),
   Registro de imagem (1-26), Estatística (4-36), Monitor EtherNet/IP (4-24)
   ===================================================================== */
"use strict";

const DLG = (() => {
  const raiz = () => $("#cvx");

  function abrir({ titulo, cab, nav, corpo, largura = 760, altura = 560, x, y, botoes, aoFechar, classe }) {
    const fundo = h("div", { class: "dlg-fundo" });
    const d = h("div", { class: "dlg " + (classe || ""), style: { width: largura + "px", height: altura + "px", left: (x ?? (1024 - largura) / 2) + "px", top: (y ?? Math.max(4, (768 - altura) / 2)) + "px" } });
    d._fundo = fundo;
    d._aoFechar = aoFechar;
    d.append(h("div", { class: "dlg-tit" }, titulo || ""));
    if (cab) {
      const c = h("div", { class: "dlg-cab" }, cab.h3 ? h("h3", null, cab.h3) : null, ...(cab.linhas || []).map((l) => h("div", null, l)));
      if (cab.pg !== false) c.append(h("div", { class: "pg" }, "1/ 1", h("br"), h("span", null, h("button", { class: "b-escuro", disabled: true }, "◀"), h("button", { class: "b-escuro", disabled: true }, "▶"))));
      d.append(c);
    }
    const meio = h("div", { class: "dlg-meio" });
    if (nav) meio.append(nav);
    const corpoEl = h("div", { class: "dlg-corpo" });
    if (corpo) corpoEl.append(corpo);
    meio.append(corpoEl);
    d.append(meio);
    d._corpo = corpoEl;
    if (botoes && botoes.length) {
      const rod = h("div", { class: "dlg-rod" });
      const esq = h("div", { class: "esq" });
      rod.append(esq);
      for (const b of botoes) {
        if (!b) continue;
        const bt = h("button", { type: "button", class: b.primario ? "b-laranja" : "b-claro", disabled: b.desab }, b.texto);
        bt.addEventListener("click", () => {
          const r = b.acao ? b.acao(d) : true;
          if (r !== false) fechar(d);
        });
        (b.esq ? esq : rod).append(bt);
        if (b.el) b.el(bt);
      }
      d.append(rod);
    }
    raiz().append(fundo, d);
    return d;
  }
  function fechar(d) {
    if (!d || !d.isConnected) return;
    d._fundo.remove(); d.remove();
    if (d._aoFechar) d._aoFechar();
  }
  function fecharTodos() { $$(".dlg", raiz()).forEach(fechar); $$(".menu-cv", raiz()).forEach((m) => m.remove()); }

  function menu(ancora, itens, opc = {}) {
    $$(".menu-cv", raiz()).forEach((m) => m.remove());
    const m = h("div", { class: "menu-cv" });
    for (const it of itens) {
      if (!it) continue;
      if (it.sep) { m.append(h("hr")); continue; }
      const b = h("button", { type: "button", disabled: it.desab }, h("span", { class: "ic" }, it.ic || ""), it.texto);
      b.addEventListener("click", (e) => { e.stopPropagation(); m.remove(); if (it.acao) it.acao(); });
      m.append(b);
    }
    raiz().append(m);
    const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024;
    let x, y;
    if (ancora instanceof Element) {
      const r = ancora.getBoundingClientRect();
      x = (r.left - rr.left) / esc; y = (r.bottom - rr.top) / esc + 1;
    } else { x = ancora.x; y = ancora.y; }
    m.style.left = Math.min(x, 1024 - 200) + "px";
    m.style.top = Math.min(y, 768 - m.offsetHeight - 4) + "px";
    setTimeout(() => {
      const fora = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fora, true); } };
      document.addEventListener("pointerdown", fora, true);
    }, 0);
    return m;
  }

  function mensagem(texto, titulo) {
    return abrir({ titulo: titulo || L("Mensagem", "Message"), corpo: h("div", { style: { padding: "10px", fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre-line" } }, texto), largura: 460, altura: 210, botoes: [{ texto: "OK", primario: true }] });
  }
  function confirmar(texto, cb, botoes) {
    return abrir({
      titulo: L("Confirmação", "Confirmation"), corpo: h("div", { style: { padding: "10px", fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre-line" } }, texto),
      largura: 480, altura: 210,
      botoes: botoes || [{ texto: "OK", primario: true, acao: () => { cb(); return true; } }, { texto: L("Cancelar", "Cancel") }],
    });
  }
  function navLista(itens, sel, aoEscolher, extra) {
    const nav = h("div", { class: "dlg-nav" });
    const bts = itens.map((it) => {
      const b = h("button", { type: "button", class: (it.id === sel ? "sel " : "") + (it.nsim ? "nsim" : "") }, it.texto);
      b.addEventListener("click", () => { bts.forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); aoEscolher(it.id); });
      return b;
    });
    nav.append(...bts);
    if (extra) nav.append(extra);
    return nav;
  }
  function naoSimulado(nome) {
    return h("div", { class: "nsim-aviso" }, h("strong", null, nome),
      L("Esta função existe no CV-X real, mas não está simulada. A tela mostra onde ela fica para você se localizar no equipamento.",
        "This function exists on the real CV-X but is not simulated. The screen shows where it is located on the controller."));
  }
  return { abrir, fechar, fecharTodos, menu, mensagem, confirmar, navLista, naoSimulado };
})();

const P_EST = () => APP.est;           // estado da câmera
const G_CFG = () => (APP.est ? APP.est.configGeral : null);
const geralAtivo = () => !!(APP.est && APP.est.tipo === "geral");
function ferrPorId(id) { const c = G_CFG(); return c ? c.ferramentas.find((f) => f.id === id) : null; }
function nomeFerr(f) {
  if (!f) return "";
  if (f.nome && typeof f.nome === "object") return Ln(f.nome);
  return APP.idioma === "en" && f.nomeEn ? f.nomeEn : f.nome;
}
function exigirSetup() {
  if (APP.est && APP.est.modo === "programacao") return true;
  DLG.mensagem(L("Disponível somente no modo de configuração (Setup).", "Available only in Setup Mode."));
  return false;
}

// =====================================================================
// CATÁLOGO DE FERRAMENTAS (manual 1-32)
// =====================================================================
function dlgCatalogo(categoriaInicial) {
  if (!geralAtivo()) {
    DLG.mensagem(L("Os programas 041 e 042 (aulas anteriores) têm ferramentas fixas.\nPara montar as suas, crie um programa novo: menu do programa ▼ > Novo.",
      "Programs 041 and 042 have fixed tools.\nTo build your own, add a new program: program menu ▼ > Add New."));
    return;
  }
  let cat = categoriaInicial || "presenca", sel = null;
  const ids = (G_CFG().ferramentas || []).map((f) => Number(f.id.slice(1)));
  let idNovo = 100; while (ids.includes(idNovo)) idNovo++;
  const grade = h("div", { class: "cat-grade" });
  const pergunta = h("div", { class: "cat-pergunta" });
  const lista = h("div", { class: "cat-ferrs" });
  const desc = h("div", { class: "cat-desc" });
  const btId = campoValor({ valor: idNovo, min: 0, max: 999, titulo: "Tool ID", largura: 52 }, (v) => { idNovo = v; });
  const desenhar = () => {
    grade.innerHTML = "";
    for (const c of V.CATEGORIAS) {
      const b = h("button", { type: "button", class: "cat-btn" + (c.id === cat ? " sel" : "") + (c.id === "ajuste" ? " ajuste" : "") }, svg(IC_CAT[c.id], 40, 30), Ln(c));
      b.addEventListener("click", () => { cat = c.id; sel = null; desenhar(); });
      grade.append(b);
    }
    pergunta.textContent = Ln(V.CATEGORIAS.find((c) => c.id === cat).pergunta);
    lista.innerHTML = "";
    const itens = V.LISTA_CATALOGO.filter((e) => e.cat === cat);
    for (const e of itens) {
      const b = h("button", { type: "button", class: "cat-ferr" + (sel === e.chave ? " sel" : "") + (e.motor ? "" : " nsim") },
        h("span", { class: "q" }, svg(icFerr(e.motor || "nada", e.chave), 44, 30)), APP.idioma === "en" ? e.en : e.pt);
      b.addEventListener("click", () => { sel = e.chave; desenhar(); });
      b.addEventListener("dblclick", () => { if (e.motor) adicionar(); });
      lista.append(b);
    }
    const e = sel ? V.CATALOGO[sel] : null;
    desc.innerHTML = "";
    if (e) {
      desc.append(h("h4", null, APP.idioma === "en" ? e.en : e.pt));
      desc.append(h("div", null, descricaoMotor(e)));
      if (!e.motor) desc.append(h("p", { style: { color: "#ffd27a" } }, L("Não simulada neste simulador.", "Not simulated in this simulator.")));
    } else {
      desc.append(h("h4", null, L("O que é Categoria?", "What is Category?")), h("div", null, L("As ferramentas são agrupadas em categorias pelo uso. Primeiro escolha a categoria da inspeção e depois a ferramenta mais adequada.", "Tools are grouped in categories by their usage. First, select a desired inspection type from the categories, and then narrow down to the most suitable tool.")));
    }
    btAdd.disabled = !(e && e.motor);
  };
  const adicionar = () => {
    if (!sel) return false;
    emitir("ferr_adicionar", { chave: sel, id: idNovo }, (r) => {
      if (r && r.erro) { DLG.mensagem(r.erro); return; }
      setTimeout(() => { APP.ferrSel = r.id; ED.abrir(r.id, true); }, 150);
    });
    return true;
  };
  let btAdd;
  const corpo = h("div", { style: { display: "grid", gridTemplateColumns: "1fr 270px", gap: "10px", height: "100%" } },
    h("div", null,
      h("div", { style: { background: "#e6e6e6", border: "1px solid #aaa", borderBottom: "0", padding: "4px 8px" } }, L("Categoria", "Category")),
      grade, h("div", { style: { textAlign: "center", fontSize: "14px", lineHeight: "1" } }, "▼"), pergunta, lista,
      h("div", { style: { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "10px", marginTop: "8px" } },
        L("Selecionar grupo", "Select Group"), h("span", { class: "cv-sel", style: { width: "180px" } }, L("Nenhum", "None")), "Tool ID  T", btId)),
    desc);
  DLG.abrir({
    titulo: L("Catálogo de ferramentas", "Tool Catalog"), corpo, largura: 1000, altura: 650, y: 40,
    botoes: [
      { esq: true, texto: "", el: (b) => { b.replaceWith(h("div", { class: "cat-info" }, h("span", { class: "i" }, "i"), L("Quando a variação da posição do objeto afetar o resultado das ferramentas, use a ferramenta de ajuste de posição.", "When the variation in the position of the object affects the result of the tools, use the position adjustment tool."))); } },
      { texto: L("Adicionar", "Add"), primario: true, acao: adicionar, el: (b) => { btAdd = b; } },
      { texto: L("Cancelar", "Cancel") },
    ],
  });
  desenhar();
}

function descricaoMotor(e) {
  const d = {
    area: L("Mede a área branca ou preta (nº de pixels) depois da binarização da imagem.", "Measures the white or black area after binarization of the captured image."),
    blob: L("Conta os aglomerados (blobs) brancos ou pretos da imagem binarizada e mede área, centro de gravidade, circularidade etc.", "Counts white or black clusters (blobs) in the binarized image and measures area, center of gravity, roundness, etc."),
    padrao: L("Procura a parte mais parecida com o padrão registrado e informa posição, ângulo e correlação (Match %).", "Detects the portion most resemblant to the registered pattern and outputs position, angle and correlation value."),
    shapetrax: L("Busca pelo contorno (bordas) do padrão registrado. Mais estável quando o brilho varia.", "Searches by the outline (edges) of the registered pattern. More stable with lighting changes."),
    bordaPos: L("Detecta a borda (mudança de claro/escuro) na região e informa a posição e a quantidade de bordas.", "Detects the edge in the inspection region and outputs its position and the edge count."),
    bordaLarg: L("Detecta duas bordas e mede a largura entre elas.", "Detects two edges in the region and measures the width between them."),
    bordaPasso: L("Mede o passo entre bordas (máximo, mínimo e médio), como pinos de conector.", "Measures the pitch between edges (max, min and average), such as connector pins."),
    intensidade: L("Mede a média, o desvio, o máximo e o mínimo da intensidade (brilho) na região.", "Measures average, deviation, maximum and minimum intensity in the region."),
    cor: L("Mede a média de cor (RGB ou HSB), o desvio e a intensidade na região.", "Measures the color average (RGB or HSB), deviation and intensity in the region."),
    ocr: L("Separa os caracteres da região, compara com a biblioteca e devolve a string lida.", "Extracts characters in the region, matches them against the library and outputs the string."),
  };
  if (e.ajuste) return L("Mede quanto a peça se deslocou em relação à imagem de referência e corrige as regiões das outras ferramentas (X, Y e θ).", "Measures how much the part moved from the reference image and corrects the regions of the other tools (X, Y and θ).");
  return d[e.motor] || L("Ferramenta do CV-X real.", "Tool of the real CV-X.");
}

// =====================================================================
// PROGRAMAS (manual 1-23 e 1-54)
// =====================================================================
function menuPrograma(ancora) {
  const setup = APP.est.modo === "programacao";
  DLG.menu(ancora, [
    { texto: L("Trocar programa", "Change Programs"), ic: "⇄", acao: dlgTrocarPrograma },
    { texto: L("Novo", "Add New"), ic: "+", acao: dlgNovoPrograma, desab: !setup },
    { texto: L("Copiar", "Copy"), ic: "⧉", acao: dlgCopiarPrograma, desab: !setup },
    { texto: L("Excluir", "Delete"), ic: "✕", acao: dlgExcluirPrograma, desab: !setup },
    { texto: L("Editar nome do programa", "Edit Program Name"), ic: "✎", desab: !setup, acao: () => tecladoTexto({ titulo: L("Nome do programa", "Program Name"), valor: APP.est.programa.nome }, (v) => { if (v) emitir("set_programa", { nome: v }); }) },
    { sep: true },
    { texto: L("Exportar", "Export"), desab: true },
    { texto: L("Importar", "Import"), desab: true },
  ]);
}
function antesDeTrocar(cb) {
  if (!APP.est.alterado) return cb();
  DLG.abrir({
    titulo: L("Confirmação", "Confirmation"), largura: 500, altura: 200,
    corpo: h("div", { style: { padding: "10px", fontSize: "13px" } }, L("O programa atual foi alterado. Salvar antes de trocar?", "The current program has been changed. Save before changing?")),
    botoes: [
      { texto: L("Salvar", "Save"), primario: true, acao: () => { emitir("salvar"); setTimeout(cb, 150); } },
      { texto: L("Não salvar", "Don't Save"), acao: () => { cb(); } },
      { texto: L("Cancelar", "Cancel") },
    ],
  });
}
function listaProgramas(sel, aoSel) {
  const tb = h("tbody");
  const tab = h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, "No."), h("th", null, L("Nome", "Name")), h("th", null, L("Tipo", "Type")))), tb);
  const des = () => {
    tb.innerHTML = "";
    for (const p of APP.est.programas) {
      const tr = h("tr", { class: p.numero === sel ? "sel" : "", style: { cursor: "pointer" } }, h("td", { class: "end" }, "Conf." + pad3(p.numero)), h("td", null, p.nome),
        h("td", null, p.tipo === "geral" ? L("Genérico", "Generic") : p.tipo === "etiqueta" ? L("041 aula: 6 QR codes", "041 class: 6 QR codes") : L("042 aula: disco com furos", "042 class: disk with holes")));
      tr.addEventListener("click", () => { sel = p.numero; aoSel(sel); des(); });
      tb.append(tr);
    }
  };
  des();
  return h("div", { style: { maxHeight: "360px", overflow: "auto" } }, tab);
}
function dlgTrocarPrograma() {
  let sel = APP.est.programa.numero;
  DLG.abrir({
    titulo: L("Trocar programa", "Change Programs"), largura: 620, altura: 470,
    cab: { h3: L("Trocar programa", "Change Programs"), linhas: [L("Selecione o programa e toque em OK. Durante a troca o BUSY fica ligado e o READY desligado.", "Select the program and click OK. BUSY is ON and READY is OFF during the change.")] },
    corpo: listaProgramas(sel, (n) => { sel = n; }),
    botoes: [{ texto: "OK", primario: true, acao: () => { if (sel !== APP.est.programa.numero) antesDeTrocar(() => emitir("carregar_programa", sel)); } }, { texto: L("Cancelar", "Cancel") }],
  });
}
function proximoNumero() { let n = 0; const u = new Set(APP.est.programas.map((p) => p.numero)); while (u.has(n)) n++; return n; }
function dlgNovoPrograma() {
  let num = proximoNumero(), nome = "NEW" + pad3(num);
  const bNome = h("button", { type: "button", class: "val", style: { textAlign: "left" } }, nome);
  bNome.addEventListener("click", () => tecladoTexto({ titulo: L("Nome", "Name"), valor: nome }, (v) => { if (v) { nome = v; bNome.textContent = v; } }));
  const corpo = h("div", null,
    h("div", { class: "aviso-cv" }, L("Programa genérico (Program Setting (Generic)): você adiciona as ferramentas pelo Catálogo de ferramentas.", "Program Setting (Generic): tools are added from the Tool Catalog.")),
    h("div", { class: "grade-form" },
      h("label", null, L("Destino", "Destination")), h("span", null, "SD1"),
      h("label", null, L("Nº do programa", "Program No.")), campoValor({ valor: num, min: 0, max: 999 }, (v) => { num = v; }),
      h("label", null, L("Nome do programa", "Program Name")), bNome,
      h("label", null, L("Versão", "Version")), h("span", null, "5.4")));
  DLG.abrir({
    titulo: L("Novo", "Add New"), largura: 600, altura: 330, corpo,
    botoes: [{ texto: "OK", primario: true, acao: () => { emitir("novo_programa", { numero: num, nome, tipo: "geral" }); antesDeTrocar(() => setTimeout(() => emitir("carregar_programa", num), 200)); } }, { texto: L("Cancelar", "Cancel") }],
  });
}
function dlgCopiarPrograma() {
  let origem = APP.est.programa.numero, num = proximoNumero();
  const corpo = h("div", null, h("div", { style: { marginBottom: "6px" } }, L("Origem", "Source")), listaProgramas(origem, (n) => { origem = n; }),
    h("div", { class: "grade-form", style: { marginTop: "10px" } }, h("label", null, L("Destino (Nº)", "Destination (No.)")), campoValor({ valor: num, min: 0, max: 999 }, (v) => { num = v; })));
  DLG.abrir({
    titulo: L("Copiar", "Copy"), largura: 620, altura: 520, corpo,
    botoes: [{ texto: L("Executar", "Execute"), primario: true, acao: () => { const p = APP.est.programas.find((x) => x.numero === origem); emitir("novo_programa", { numero: num, nome: (p ? p.nome : "COPIA").slice(0, 20) + "_C", origem }); } }, { texto: L("Fechar", "Close") }],
  });
}
function dlgExcluirPrograma() {
  let sel = null;
  DLG.abrir({
    titulo: L("Excluir", "Delete"), largura: 620, altura: 470,
    cab: { h3: L("Excluir", "Delete"), linhas: [L("O programa em uso não pode ser excluído.", "The program being edited cannot be deleted.")] },
    corpo: listaProgramas(sel, (n) => { sel = n; }),
    botoes: [{ texto: L("Excluir", "Delete"), primario: true, acao: () => { if (sel === null) return false; DLG.confirmar(L(`Excluir o programa ${pad3(sel)}?`, `Delete program ${pad3(sel)}?`), () => emitir("excluir_programa", sel)); } }, { texto: L("Fechar", "Close") }],
  });
}

// =====================================================================
// SAÍDA (Output Settings, manual 3-98 a 3-114)
// =====================================================================
const ITENS_SAIDA = [
  ["julg", "Ajustes de julgamento", "Judgment Settings", true], ["or", "Terminal OR", "OR Terminal"], ["out", "Terminal OUT", "OUT Terminal"],
  ["rs", "RS-232C (Não procedural)", "RS-232C (Non-Procedural)"], ["eth", "Ethernet (Não procedural)", "Ethernet (Non-Procedural)"],
  ["sd2", "Cartão SD 2", "SD Card 2"], ["usb", "USB HDD", "USB HDD"], ["pc", "Programa de PC", "PC Program"], ["plc", "PLC-Link", "PLC-Link"],
  ["eip", "EtherNet/IP", "EtherNet/IP", true], ["pn", "PROFINET", "PROFINET"], ["ecat", "EtherCAT", "EtherCAT"],
  ["eipm", "Módulo EtherNet/IP", "EtherNet/IP Module"], ["pnm", "Módulo PROFINET", "PROFINET Module"], ["ftp", "FTP", "FTP"],
  ["img", "Saída de imagem", "Image Output"], ["vdb", "VisionDatabase", "VisionDatabase"],
];

function nomeItemSaida(item) {
  if (item === "STATUS") return L("Status Total", "Total Status");
  const f = APP.est.ferramentas.find((x) => x.id === item);
  return f ? `${item} ${nomeFerr(f)}` : item;
}

function dlgSaida(paginaIni) {
  const est = APP.est;
  let pagina = paginaIni || "eip";
  // cópias de trabalho (só vão para a câmera no OK)
  const bits = copia(est.config.saidas || []);
  const cfg = G_CFG();
  const bytes = cfg ? copia(cfg.saidaBytes || []) : null;
  let pulada = cfg ? cfg.saidaPulada : "zero";
  const julg = {};
  if (cfg) cfg.ferramentas.forEach((f) => { julg[f.id] = f.saidaJulg !== false; });
  let aba = "bits";
  const corpo = h("div");
  const montar = () => {
    corpo.innerHTML = "";
    if (pagina === "julg") return paginaJulg();
    if (pagina !== "eip") return corpo.append(DLG.naoSimulado(Ln(ITENS_SAIDA.find((x) => x[0] === pagina) && { pt: ITENS_SAIDA.find((x) => x[0] === pagina)[1], en: ITENS_SAIDA.find((x) => x[0] === pagina)[2] })));
    corpo.append(h("div", { style: { marginBottom: "6px" } }, L("A saída é feita pela comunicação EtherNet/IP deste controlador (assembly 100).", "Output is made via the EtherNet/IP communication of this controller (assembly 100).")));
    const abas = h("div", { class: "abas-dlg" },
      h("button", { type: "button", class: aba === "bits" ? "sel" : "", onclick: () => { aba = "bits"; montar(); } }, L("Área de bits", "Bit Allocation Area")),
      h("button", { type: "button", class: aba === "bytes" ? "sel" : "", onclick: () => { aba = "bytes"; montar(); } }, L("Área de bytes", "Byte Allocation Area")));
    corpo.append(abas);
    if (aba === "bits") paginaBits(); else paginaBytes();
  };
  const paginaJulg = () => {
    corpo.append(h("div", { class: "abas-dlg" }, h("button", { class: "sel", type: "button" }, L("Julgamento CAM", "CAM Judgment")), h("button", { type: "button", disabled: true }, L("Julgamento parcial", "Partial Judgment"))));
    if (!cfg) { corpo.append(h("div", { class: "aviso-cv" }, L("Nos programas 041/042 todas as ferramentas entram no julgamento da câmera.", "In programs 041/042 all tools are included in the camera judgment."))); return; }
    corpo.append(h("div", { class: "aviso-cv" }, L("Desmarque as ferramentas que não devem entrar no julgamento da câmera (Status Total).", "Uncheck the tools to be excluded from the camera judgment (Total Status).")));
    const tb = h("tbody");
    cfg.ferramentas.forEach((f) => {
      const cb = h("input", { type: "checkbox", checked: julg[f.id] });
      cb.addEventListener("change", () => { julg[f.id] = cb.checked; });
      tb.append(h("tr", null, h("td", null, h("label", { class: "cx" }, cb, f.id)), h("td", null, nomeFerr(f))));
    });
    corpo.append(h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, "CAM1"), h("th", null, L("Ferramenta", "Tool")))), tb));
  };
  const paginaBits = () => {
    const tb = h("tbody");
    for (let byte = 4; byte <= 11; byte++) for (let bit = 0; bit < 8; bit++) {
      const l = bits.find((x) => x.byte === byte && x.bit === bit);
      const cel = h("button", { type: "button", class: "celula" }, l ? nomeItemSaida(l.item) : "");
      cel.addEventListener("click", () => dlgItemBit(l, (novo) => {
        const i = bits.findIndex((x) => x.byte === byte && x.bit === bit);
        if (i >= 0) bits.splice(i, 1);
        if (novo) bits.push({ byte, bit, ...novo });
        montar();
      }));
      tb.append(h("tr", null, h("td", { class: "end" }, `${pad3(byte).padStart(4, "0")}:bit${bit}`), h("td", null, cel),
        h("td", { style: { width: "130px" } }, l ? (l.tempo === "NG" ? L("No estado NG", "On NG Status") : L("No estado OK", "On OK Status")) : "")));
    }
    corpo.append(h("div", { style: { height: "330px", overflow: "auto" } }, h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, L("Endereço", "Address")), h("th", null, L("Item a transmitir", "Item to Output")), h("th", null, L("Tempo da saída", "Output Timing")))), tb)));
    corpo.append(h("div", { style: { marginTop: "6px", fontSize: "10.5px", color: "#555" } }, L("0004:bit0 = Tool Judge Value0 ... 0011:bit7 = Tool Judge Value63 (assembly 100). No EDS da Keyence, o Tool Judge Value6 aponta para o parâmetro errado: deixe o 0004:bit6 livre.", "0004:bit0 = Tool Judge Value0 ... 0011:bit7 = Tool Judge Value63 (assembly 100). In the Keyence EDS, Tool Judge Value6 points to the wrong parameter: leave 0004:bit6 free.")));
  };
  const paginaBytes = () => {
    if (!cfg) {
      corpo.append(h("div", { class: "aviso-cv" }, L("Nos programas 041/042 a área de bytes é fixa (veja o mapa no Painel do simulador e no guia).", "In programs 041/042 the byte area is fixed (see the map in the simulator panel and the guide).")));
      const tb = h("tbody");
      est.mapa.forEach((m) => tb.append(h("tr", null, h("td", { class: "end" }, `${m.byteInicial}..${m.byteFinal}`), h("td", null, m.nome), h("td", null, m.tipoDado))));
      corpo.append(h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, L("Bytes", "Bytes")), h("th", null, L("Dado", "Data")), h("th", null, L("Formato", "Format")))), tb));
      return;
    }
    let sel = -1;
    const lista = h("tbody");
    const desenharLista = () => {
      lista.innerHTML = "";
      let pos = cfg.offsetDados || 48;
      bytes.forEach((it, i) => {
        const tam = it.tipo === "var" && it.item === "dataHora" ? 24 : it.tipo === "medido" && it.item === "texto" ? 80 : 4;
        const cb = h("input", { type: "checkbox", checked: it.ativo !== false });
        cb.addEventListener("change", () => { it.ativo = cb.checked; desenharLista(); });
        const tr = h("tr", { class: i === sel ? "sel" : "", style: { cursor: "pointer" } }, h("td", { style: { width: "30px" } }, cb),
          h("td", { class: "end" }, it.ativo === false ? "----" : String(pos).padStart(4, "0")), h("td", null, rotuloByte(it)));
        tr.addEventListener("click", (e) => { if (e.target !== cb) { sel = i; desenharLista(); } });
        lista.append(tr);
        if (it.ativo !== false) pos += tam;
      });
    };
    desenharLista();
    const mover = (d) => { if (sel < 0 || sel + d < 0 || sel + d >= bytes.length) return; const [x] = bytes.splice(sel, 1); bytes.splice(sel + d, 0, x); sel += d; desenharLista(); };
    corpo.append(
      h("div", { style: { display: "flex", gap: "6px", marginBottom: "6px" } },
        h("button", { type: "button", class: "b-claro", style: { height: "26px", padding: "0 12px" }, onclick: () => dlgSelecionarDados((it) => { bytes.push(it); sel = bytes.length - 1; desenharLista(); }) }, L("Selecionar dados", "Select Data")),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => mover(-1), title: L("Subir", "Up") }, "▲"),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => mover(1), title: L("Descer", "Down") }, "▼"),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => { if (sel >= 0) { bytes.splice(sel, 1); sel = -1; desenharLista(); } }, title: L("Excluir", "Delete") }, "🗑")),
      h("div", { style: { height: "270px", overflow: "auto" } }, h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, L("Saída", "Output")), h("th", null, L("Endereço", "Address")), h("th", null, L("Dado de saída", "Output Data")))), lista)),
      h("div", { style: { marginTop: "8px", display: "flex", gap: "14px", alignItems: "center" } }, L("Saída quando a ferramenta é pulada", "Result Output at Skipped Tool"),
        ...[["zero", L('Saída "0"', 'Output "0"')], ["nenhum", L("Nenhuma", "None")]].map(([v, t]) => { const r = h("input", { type: "radio", name: "pul", checked: pulada === v }); r.addEventListener("change", () => { pulada = v; }); return h("label", { class: "cx" }, r, t); })),
      h("div", { style: { marginTop: "6px", fontSize: "10.5px", color: "#555" } }, L("Endereços em bytes do assembly 100. O byte 48 é o Result Data 1; cada dado ocupa 2 words (4 bytes). Ponto decimal em Global > EtherNet/IP.", "Byte addresses of assembly 100. Byte 48 is Result Data 1; each item uses 2 words (4 bytes). Decimal point in Global > EtherNet/IP.")));
  };
  const nav = DLG.navLista(ITENS_SAIDA.map(([id, pt, en, sim]) => ({ id, texto: APP.idioma === "en" ? en : pt, nsim: !sim })), pagina, (id) => { pagina = id; montar(); },
    h("div", { class: "extra" }, h("button", { type: "button", onclick: () => dlgGlobal("eip") }, "EtherNet/IP"), L("(Ajustes globais)", "(Global Settings)")));
  DLG.abrir({
    titulo: L("Ajustes de saída", "Output Settings"), largura: 960, altura: 650, y: 40, nav, corpo,
    cab: { h3: L("Ajustes de saída EtherNet/IP", "EtherNet/IP Output Settings"), linhas: [L("Define os itens a enviar pela comunicação EtherNet/IP deste controlador.", "Specifies the items to output via the EtherNet/IP communication of this controller."), L("- Área de bits: valores julgados.   - Área de bytes: valores medidos, julgados e variáveis. Toque em [Selecionar dados].", "- Bit Allocation Area: judged values.   - Byte Allocation Area: measured values, judged values and variables. Click [Select Data].")] },
    botoes: [{ texto: "OK", primario: true, acao: () => {
      emitir("set_saidas", bits);
      if (cfg) {
        emitir("set_saida_bytes", bytes, pulada);
        const mapa = {}; Object.entries(julg).forEach(([id, v]) => { mapa[id] = { modo: (ferrPorId(id).execucao || {}).modo || "sempre", ref: (ferrPorId(id).execucao || {}).ref, quando: (ferrPorId(id).execucao || {}).quando, saidaJulg: v }; });
        emitir("set_execucao", mapa);
      }
    } }, { texto: L("Cancelar", "Cancel") }],
  });
  montar();
}

function rotuloByte(it) {
  const VAR = { totalCount: L("Cont total", "Total Count"), okCount: L("Cont OK", "OK Count"), ngCount: L("Cont NG", "NG Count"), progTime: L("Prog. Hora", "Program Time"), interval: L("Interv", "Interval"), dataHora: L("Data e hora", "Date & Time"), execNo: L("Nº de execução", "Execute No.") };
  if (it.tipo === "var") return VAR[it.item] || it.item;
  if (it.tipo === "julg") return it.ferr === "STATUS" ? L("Status Total (julgado)", "Total Status (judged)") : `${it.ferr} ${L("julgamento", "judgment")}`;
  const f = ferrPorId(it.ferr);
  const d = f ? V.itensDe(f.motor, f.cfg).find((x) => x[0] === it.item) : null;
  return `${it.ferr} ${d ? (APP.idioma === "en" ? d[2] : d[1]) : it.item}${it.item === "texto" ? L(" (20 caracteres)", " (20 characters)") : ""}`;
}

function dlgItemBit(atual, cb) {
  let item = atual ? atual.item : "STATUS", tempo = atual ? atual.tempo : "NG";
  const opcoes = [["", L("Nenhum", "None")], ["STATUS", L("Status Total", "Total Status")], ...APP.est.ferramentas.map((f) => [f.id, `${f.id} ${nomeFerr(f)}`])];
  const sel = h("select", { class: "val" }, opcoes.map(([v, t]) => h("option", { value: v, selected: v === item }, t)));
  sel.addEventListener("change", () => { item = sel.value; });
  const tem = h("select", { class: "val" }, h("option", { value: "NG", selected: tempo === "NG" }, L("No estado NG", "On NG Status")), h("option", { value: "OK", selected: tempo === "OK" }, L("No estado OK", "On OK Status")));
  tem.addEventListener("change", () => { tempo = tem.value; });
  DLG.abrir({
    titulo: L("Ajustes do item de saída", "Output Item Settings"), largura: 520, altura: 260,
    corpo: h("div", { class: "grade-form" }, h("label", null, L("Item a transmitir", "Item to Output")), sel, h("label", null, L("Tempo da saída", "Output Timing")), tem),
    botoes: [{ texto: "OK", primario: true, acao: () => cb(item ? { item, tempo } : null) }, { texto: L("Cancelar", "Cancel") }],
  });
}

function dlgSelecionarDados(cb) {
  let aba = "medido", ferr = (G_CFG().ferramentas[0] || {}).id, item = null;
  const corpo = h("div");
  const montar = () => {
    corpo.innerHTML = "";
    corpo.append(h("div", { class: "abas-dlg" }, ...[["medido", L("Valor medido", "Measured Value")], ["julg", L("Valor julgado", "Judged Value")], ["var", L("Variáveis", "Variables")]].map(([id, t]) =>
      h("button", { type: "button", class: aba === id ? "sel" : "", onclick: () => { aba = id; item = null; montar(); } }, t))));
    if (aba === "var") {
      const VARS = [["totalCount", L("Cont total", "Total Count")], ["okCount", L("Cont OK", "OK Count")], ["ngCount", L("Cont NG", "NG Count")], ["progTime", L("Prog. Hora (ms)", "Program Time (ms)")], ["interval", L("Interv (ms)", "Interval (ms)")], ["dataHora", L("Data e hora (6 x 2 words)", "Date & Time (6 x 2 words)")], ["execNo", L("Nº de execução", "Execute No.")]];
      corpo.append(listaEscolha(VARS, item, (v) => { item = v; }));
      return;
    }
    const fs = G_CFG().ferramentas;
    const lf = listaEscolha([...(aba === "julg" ? [["STATUS", L("Status Total", "Total Status")]] : []), ...fs.map((f) => [f.id, `${f.id} ${nomeFerr(f)}`])], ferr, (v) => { ferr = v; item = null; montar(); });
    corpo.append(h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" } }, h("div", null, h("div", null, L("Ferramenta", "Tool")), lf),
      aba === "medido" ? h("div", null, h("div", null, L("Valor medido", "Measured Value")), (() => { const f = ferrPorId(ferr); return f ? listaEscolha(V.itensDe(f.motor, f.cfg).map((x) => [x[0], APP.idioma === "en" ? x[2] : x[1]]), item, (v) => { item = v; }) : h("span"); })()) : h("div", null, L("0 = OK, 1 = NG", "0 = OK, 1 = NG"))));
  };
  montar();
  DLG.abrir({
    titulo: L("Ajustes do item de saída", "Output Item Settings"), largura: 700, altura: 470, corpo,
    botoes: [{ texto: L("Adicionar", "Add"), primario: true, acao: () => {
      if (aba === "var") { if (!item) return false; cb({ ativo: true, tipo: "var", item }); }
      else if (aba === "julg") { if (!ferr) return false; cb({ ativo: true, tipo: "julg", ferr }); }
      else { if (!ferr || !item) return false; cb({ ativo: true, tipo: "medido", ferr, item }); }
    } }, { texto: L("Fechar", "Close") }],
  });
}
function listaEscolha(opcoes, sel, aoSel) {
  const caixa = h("div", { style: { background: "#fff", border: "1px solid #888", height: "290px", overflow: "auto" } });
  const bts = opcoes.map(([v, t]) => {
    const b = h("button", { type: "button", style: { display: "block", width: "100%", textAlign: "left", border: "0", borderBottom: "1px solid #e4e4e4", background: v === sel ? "linear-gradient(#ffd27a,#f5a623)" : "#fff", padding: "5px 8px", fontSize: "11.5px" } }, t);
    b.addEventListener("click", () => { bts.forEach((x) => { x.style.background = "#fff"; }); b.style.background = "linear-gradient(#ffd27a,#f5a623)"; aoSel(v); });
    return b;
  });
  caixa.append(...bts);
  return caixa;
}

// =====================================================================
// EXECUÇÃO (Execute Condition Settings, manual 3-96)
// =====================================================================
function dlgExecucao() {
  const cfg = G_CFG();
  if (!cfg) { DLG.mensagem(L("Os programas 041/042 executam sempre todas as ferramentas.", "Programs 041/042 always execute all tools.")); return; }
  const mapa = {};
  cfg.ferramentas.forEach((f) => { mapa[f.id] = { ...(f.execucao || { modo: "sempre" }), saidaJulg: f.saidaJulg !== false }; });
  const tb = h("tbody");
  cfg.ferramentas.forEach((f) => {
    const ex = mapa[f.id];
    const modo = h("select", { class: "val" }, h("option", { value: "sempre" }, L("Sempre executar", "Always Execute")), h("option", { value: "nunca" }, L("Nunca executar", "Never Execute")), h("option", { value: "seguir" }, L("Seguir o resultado de", "Following the Judged Result of")));
    modo.value = ex.modo;
    const ref = h("select", { class: "val" }, cfg.ferramentas.filter((x) => x.id !== f.id).map((x) => h("option", { value: x.id }, x.id)));
    if (ex.ref) ref.value = ex.ref;
    const qd = h("select", { class: "val" }, h("option", { value: "OK" }, "OK"), h("option", { value: "NG" }, "NG"));
    qd.value = ex.quando || "OK";
    const atual = () => { ref.disabled = qd.disabled = modo.value !== "seguir"; ex.modo = modo.value; ex.ref = ref.value; ex.quando = qd.value; };
    [modo, ref, qd].forEach((s) => s.addEventListener("change", atual));
    atual();
    tb.append(h("tr", null, h("td", { class: "end" }, f.id), h("td", null, nomeFerr(f)), h("td", null, modo), h("td", { style: { width: "80px" } }, ref), h("td", { style: { width: "64px" } }, qd)));
  });
  DLG.abrir({
    titulo: L("Ajustes de condição de execução", "Execute Condition Settings"), largura: 900, altura: 560,
    cab: { h3: L("Condição de execução", "Execute Condition Settings"), linhas: [L("Escolha quando cada ferramenta é executada. Útil para trocar o conteúdo da inspeção num mesmo programa.", "Execution/non-execution of each tool can be changed.")] },
    corpo: h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, "ID"), h("th", null, L("Ferramenta", "Tool")), h("th", null, L("Condição", "Condition")), h("th", null, L("Ref.", "Ref.")), h("th", null, ""))), tb),
    botoes: [{ texto: "OK", primario: true, acao: () => emitir("set_execucao", mapa) }, { texto: L("Cancelar", "Cancel") }],
  });
}

// =====================================================================
// UTILIDADE (manual 4-2)
// =====================================================================
function dlgUtilidade() {
  const itens = [
    ["navTool", L("Navegação de ajuste de ferramenta", "Tool Adjustment Navigation")], ["navAuto", L("Ajuste de auto-aprendizado", "Auto-Teach Inspection Adjustment")],
    ["repl", L("Replicação da instalação da câmera", "Camera Installation Replication")], ["otim", L("Otimização da instalação", "Camera Installation Optimization")],
    ["comp", L("Compartilhar condição de julgamento", "Share Judgment Condition")], ["trace", L("Registro de rastreio", "Trace Log")],
    ["io", L("Monitor de E/S", "I/O Monitor"), true], ["rs", L("Monitor RS-232C", "RS-232C Monitor")], ["ethm", L("Monitor Ethernet", "Ethernet Monitor")],
    ["plcm", L("Monitor de memória PLC-Link", "PLC-Link Memory Monitor")], ["eipm", L("Monitor de memória EtherNet/IP", "EtherNet/IP Memory Monitor"), true],
    ["pnm", L("Monitor de memória PROFINET", "PROFINET Memory Monitor")], ["escala", L("Escala", "Scaling")], ["telas", L("Telas de operação", "Operation Screens")],
    ["estat", L("Estatística", "Statistics"), true], ["lote", L("Teste em lote", "Batch Test")], ["arq", L("Ajustes de imagem arquivada", "Archived Image Settings")],
    ["faixa", L("Ajustes da faixa de imagens", "Image Strip Settings")], ["seg", L("Ajustes de segurança", "Security Settings")], ["conta", L("Trocar conta", "Change Account")],
    ["arqs", L("Gerenciar arquivos", "Manage Files")], ["rem", L("Remover mídia externa", "Remove External Media")],
  ];
  const grade = h("div", { class: "util-grade" }, itens.map(([id, t, sim]) => {
    const b = h("button", { type: "button", class: "b-claro" + (sim ? "" : " nsim") }, h("span", { class: "q" }, svg(id === "estat" ? IC.estat.replace(/#ddd/g, "#2f6fd0") : id === "eipm" ? IC.saida : id === "io" ? IC.executar : IC.utilidade, 28, 26)), t);
    b.addEventListener("click", () => {
      if (id === "eipm") dlgMonitorEip();
      else if (id === "estat") dlgEstatistica();
      else if (id === "io") dlgMonitorIO();
      else DLG.mensagem(L("Esta função existe no CV-X real, mas não está simulada.", "This function exists on the real CV-X but is not simulated."), t);
    });
    return b;
  }));
  DLG.abrir({ titulo: L("Utilidade", "Utility"), largura: 900, altura: 560, corpo: grade, botoes: [{ texto: L("Fechar", "Close") }] });
}

function dlgMonitorEip() {
  let modo = "hex", lista = "envio", timer = null;
  const corpo = h("div");
  const desenhar = () => {
    const est = APP.est;
    if (!est) return;
    corpo.innerHTML = "";
    const conectado = est.clp && est.clp.conectado;
    corpo.append(h("div", { class: "aviso-cv" }, conectado ? L(`CLP conectado (${APP.camera && APP.camera.clp ? APP.camera.clp : ""}), ${est.clp.run ? "RUN" : "IDLE"}`, `PLC connected, ${est.clp.run ? "RUN" : "IDLE"}`) : L("Sem conexão EtherNet/IP: o monitor mostra os dados que serão enviados quando o CLP conectar.", "No EtherNet/IP connection: the monitor shows the data to be sent when the PLC connects.")));
    corpo.append(h("div", { class: "abas-dlg" },
      h("button", { type: "button", class: lista === "recebe" ? "sel" : "", onclick: () => { lista = "recebe"; desenhar(); } }, L("Dados recebidos (do CLP)", "Receive-Data")),
      h("button", { type: "button", class: lista === "envio" ? "sel" : "", onclick: () => { lista = "envio"; desenhar(); } }, L("Dados enviados (ao CLP)", "Send-Data"))));
    if (lista === "recebe") {
      const c = est.clp || {};
      const linhas = [["0000:bit0", "Command request", c.cmdRequest], ["0000:bit3", "Result ack", c.resultAck], ["0000:bit4", "Error reset request", c.errorReset], ["0001:bit0", "TRG1", c.trg1]];
      corpo.append(h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, L("Endereço", "Address")), h("th", null, L("Nome", "Name")), h("th", null, L("Valor", "Value")))),
        h("tbody", null, linhas.map(([a, n, v]) => h("tr", null, h("td", { class: "end" }, a), h("td", null, n), h("td", null, v ? "1" : "0"))))));
      return;
    }
    const s = est.sinais;
    const bitsNomes = [["0000:bit0", "Cmd Complete", s.cmdComplete], ["0000:bit1", "Cmd Err", s.cmdError], ["0000:bit2", "Cmd Ready", s.cmdReady], ["0000:bit3", "Result Ready", s.resultReady], ["0000:bit4", "Result OR", s.resultOR],
      ["0001:bit0", "READY1", est.sessaoBytes ? (est.sessaoBytes[1] & 1) : s.ready1], ["0002:bit0", "ACK1", s.ack1], ["0003:bit0", "BUSY", s.busy || s.carregando], ["0003:bit1", "ERROR", s.erro], ["0003:bit3", "RUN", s.run]];
    corpo.append(h("div", { class: "bits-mon", style: { gridTemplateColumns: "repeat(5,1fr)", marginBottom: "8px" } }, bitsNomes.map(([a, n, v]) => h("span", { class: v ? "on" : "", title: a }, n))));
    const sel = h("select", { class: "val", style: { width: "180px" } }, h("option", { value: "hex" }, L("Hexadecimal", "Hexadecimal")), h("option", { value: "dec" }, L("Decimal (sem sinal)", "Decimal (unsigned)")), h("option", { value: "dint" }, L("Decimal (com sinal, 2 words)", "Decimal (signed, 2 words)")));
    sel.value = modo; sel.addEventListener("change", () => { modo = sel.value; desenhar(); });
    corpo.append(h("div", { style: { display: "flex", justifyContent: "flex-end", marginBottom: "4px" } }, sel));
    const b = est.bytes || [];
    const tb = h("tbody");
    const passo = modo === "dint" ? 4 : 1;
    for (let i = 0; i < b.length; i += 8) {
      const tds = [];
      for (let k = 0; k < 8; k += passo) {
        let v;
        if (modo === "dint") { const dv = new DataView(new Uint8Array(b.slice(i + k, i + k + 4).concat([0, 0, 0, 0]).slice(0, 4)).buffer); v = dv.getInt32(0, true); }
        else v = b[i + k];
        const txt = v === undefined ? "" : modo === "hex" ? v.toString(16).toUpperCase().padStart(2, "0") : String(v);
        tds.push(h("td", { class: v ? "nz" : "" }, txt));
      }
      tb.append(h("tr", null, h("td", { style: { textAlign: "left", color: "#666" } }, String(i).padStart(4, "0")), tds));
    }
    corpo.append(h("div", { style: { height: "300px", overflow: "auto" } }, h("table", { class: "mon-tab", style: { width: "100%" } }, h("thead", null, h("tr", null, h("th", null, L("Byte", "Byte")), ...(modo === "dint" ? [h("th", null, "+0"), h("th", null, "+4")] : [0, 1, 2, 3, 4, 5, 6, 7].map((k) => h("th", null, "+" + k))))), tb)));
  };
  desenhar();
  timer = setInterval(desenhar, 500);
  DLG.abrir({ titulo: L("Monitor de memória EtherNet/IP", "EtherNet/IP Memory Monitor"), largura: 760, altura: 600, corpo, botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
}

function dlgMonitorIO() {
  const corpo = h("div");
  const timer = setInterval(() => des(), 400);
  const des = () => {
    const est = APP.est; if (!est) return;
    const b = est.bitsSaida || [];
    corpo.innerHTML = "";
    corpo.append(h("div", { class: "aviso-cv" }, L("Área de bits (Tool Judge Value) enviada ao CLP: bytes 4 a 11 do assembly 100.", "Bit allocation area (Tool Judge Value) sent to the PLC: bytes 4 to 11 of assembly 100.")));
    for (let k = 0; k < 8; k++) {
      corpo.append(h("div", { style: { margin: "4px 0 2px" } }, `${String(4 + k).padStart(4, "0")}`), h("div", { class: "bits-mon" }, [0, 1, 2, 3, 4, 5, 6, 7].map((bit) => h("span", { class: b[k] & (1 << bit) ? "on" : "" }, "bit" + bit))));
    }
  };
  des();
  DLG.abrir({ titulo: L("Monitor de E/S", "I/O Monitor"), largura: 560, altura: 520, corpo, botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
}

// =====================================================================
// ESTATÍSTICA (manual 4-36)
// =====================================================================
function dlgEstatistica() {
  let aba = "lista", sel = null;
  const corpo = h("div");
  const nav = h("div", { class: "dlg-nav", style: { width: "230px" } });
  let dados = {};
  const itensDisp = () => {
    const out = [];
    const fs = APP.est.configGeral ? APP.est.configGeral.ferramentas : [];
    for (const f of fs) for (const [k, pt, en, dec] of V.itensDe(f.motor, f.cfg)) {
      if (k === "texto") continue;
      const ch = `${f.id}.${k}`;
      if (dados[ch]) out.push({ ch, f, k, nome: `${f.id} ${APP.idioma === "en" ? en : pt}`, dec, lim: (f.cfg.juiz || {})[k] });
    }
    return out;
  };
  const stats = (v, lim) => {
    const n = v.length, m = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1));
    let ng = 0; if (lim) v.forEach((x) => { if ((lim.min !== null && lim.min !== undefined && x < lim.min) || (lim.max !== null && lim.max !== undefined && x > lim.max)) ng++; });
    const cpu = lim && lim.max !== null && lim.max !== undefined && sd ? (lim.max - m) / (3 * sd) : null;
    const cpl = lim && lim.min !== null && lim.min !== undefined && sd ? (m - lim.min) / (3 * sd) : null;
    return { n, m, sd, max: Math.max(...v), min: Math.min(...v), ng, cpk: cpu !== null && cpl !== null ? Math.min(cpu, cpl) : cpu ?? cpl };
  };
  const des = () => {
    const itens = itensDisp();
    nav.innerHTML = "";
    if (!sel && itens.length) sel = itens[0].ch;
    itens.forEach((it) => { const b = h("button", { type: "button", class: it.ch === sel ? "sel" : "" }, it.nome); b.addEventListener("click", () => { sel = it.ch; des(); }); nav.append(b); });
    corpo.innerHTML = "";
    corpo.append(h("div", { class: "abas-dlg" }, h("button", { type: "button", class: aba === "lista" ? "sel" : "", onclick: () => { aba = "lista"; des(); } }, L("Lista de medidas", "Measured List")), h("button", { type: "button", class: aba === "graf" ? "sel" : "", onclick: () => { aba = "graf"; des(); } }, L("Gráfico de tendência", "Trend Graph"))));
    const it = itens.find((x) => x.ch === sel);
    if (!it) { corpo.append(h("div", { class: "nsim-aviso" }, L("Sem medições ainda. A estatística é registrada nos programas genéricos a cada inspeção.", "No measurements yet. Statistics are recorded in generic programs at each inspection."))); return; }
    const v = dados[it.ch], s = stats(v, it.lim), f = (x) => fmt(x, Math.max(it.dec, 3));
    if (aba === "lista") {
      const linhas = [[L("Contagem", "Count"), s.n], [L("Média", "Average"), f(s.m)], [L("Desvio padrão", "Std. Deviation"), f(s.sd)], [L("Máximo", "Max."), f(s.max)], [L("Mínimo", "Min."), f(s.min)],
        [L("Limite superior", "Upper"), it.lim && it.lim.max !== null && it.lim.max !== undefined ? it.lim.max : "--------"], [L("Limite inferior", "Lower"), it.lim && it.lim.min !== null && it.lim.min !== undefined ? it.lim.min : "--------"],
        [L("Contagem NG", "NG Count"), s.ng], [L("Rendimento", "Yield"), s.n ? (((s.n - s.ng) / s.n) * 100).toFixed(1) + " %" : "-"], ["Cpk", s.cpk === null ? "--------" : s.cpk.toFixed(3)]];
      corpo.append(h("table", { class: "tab-cv est-lista" }, h("tbody", null, linhas.map(([a, b]) => h("tr", null, h("td", null, a), h("td", { style: { textAlign: "right", fontFamily: "Consolas" } }, b))))));
      const ult = h("tbody");
      v.slice(-40).reverse().forEach((x, i) => { const ng = it.lim && ((it.lim.min !== null && it.lim.min !== undefined && x < it.lim.min) || (it.lim.max !== null && it.lim.max !== undefined && x > it.lim.max)); ult.append(h("tr", null, h("td", null, v.length - i), h("td", { class: ng ? "ng" : "", style: { textAlign: "right", fontFamily: "Consolas" } }, f(x)), h("td", { class: ng ? "ng" : "" }, ng ? "NG" : "OK"))); });
      corpo.append(h("div", { style: { height: "170px", overflow: "auto", marginTop: "8px" } }, h("table", { class: "tab-cv est-lista" }, h("thead", null, h("tr", null, h("th", null, L("Cont", "Count")), h("th", null, L("Medido", "Measured")), h("th", null, ""))), ult)));
    } else {
      const cv = h("canvas", { class: "est-graf", width: 1100, height: 520 });
      corpo.append(cv);
      requestAnimationFrame(() => {
        const c = cv.getContext("2d"), W = cv.width, H = cv.height;
        c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
        const lim = it.lim || {};
        const vals = [...v, ...(lim.min !== null && lim.min !== undefined ? [lim.min] : []), ...(lim.max !== null && lim.max !== undefined ? [lim.max] : [])];
        let mn = Math.min(...vals), mx = Math.max(...vals); if (mx === mn) { mx += 1; mn -= 1; }
        const pad = (mx - mn) * 0.1; mn -= pad; mx += pad;
        const Y = (x) => H - 30 - ((x - mn) / (mx - mn)) * (H - 50), X = (i) => 60 + (i / Math.max(1, v.length - 1)) * (W - 80);
        c.strokeStyle = "#ccc"; c.font = "18px Consolas"; c.fillStyle = "#444";
        for (let k = 0; k <= 4; k++) { const val = mn + ((mx - mn) * k) / 4, y = Y(val); c.beginPath(); c.moveTo(60, y); c.lineTo(W - 20, y); c.stroke(); c.fillText(val.toFixed(1), 2, y + 6); }
        c.lineWidth = 2;
        if (lim.max !== null && lim.max !== undefined) { c.strokeStyle = "#e3262b"; c.beginPath(); c.moveTo(60, Y(lim.max)); c.lineTo(W - 20, Y(lim.max)); c.stroke(); }
        if (lim.min !== null && lim.min !== undefined) { c.strokeStyle = "#2f6fd0"; c.beginPath(); c.moveTo(60, Y(lim.min)); c.lineTo(W - 20, Y(lim.min)); c.stroke(); }
        c.strokeStyle = "#1e8e1e"; c.beginPath(); v.forEach((x, i) => (i ? c.lineTo(X(i), Y(x)) : c.moveTo(X(i), Y(x)))); c.stroke();
        v.forEach((x, i) => { const ng = (lim.min !== null && lim.min !== undefined && x < lim.min) || (lim.max !== null && lim.max !== undefined && x > lim.max); c.fillStyle = ng ? "#e3262b" : "#1e8e1e"; c.fillRect(X(i) - 3, Y(x) - 3, 6, 6); });
      });
    }
  };
  const carregar = () => emitir("pedir_estat", (d) => { dados = d || {}; des(); });
  carregar();
  const timer = setInterval(carregar, 1500);
  DLG.abrir({ titulo: L("Estatística", "Statistics"), largura: 940, altura: 600, nav, corpo, botoes: [{ texto: L("Fechar", "Close") }], aoFechar: () => clearInterval(timer) });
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
  ]);
}
function dlgGlobal(paginaIni) {
  let pagina = paginaIni || "rede";
  const g = { ...(APP.est.global || {}) };
  const corpo = h("div");
  const itens = [["rede", L("Rede", "Network"), true], ["term", L("Terminal externo", "External Terminal")], ["plc", "PLC-Link"], ["rs", "RS-232C"], ["toque", L("Painel de toque", "CA Series Touch Panel")], ["ftp", "FTP"], ["vnc", "VNC"], ["eip", "EtherNet/IP", true], ["pn", "PROFINET"], ["ecat", "EtherCAT"], ["sntp", "SNTP"], ["camcomum", L("Câmera comum", "Camera Common")], ["sistema", L("Sistema", "System"), true]];
  const montar = () => {
    corpo.innerHTML = "";
    if (pagina === "rede") return corpo.append(paginaRede());
    if (pagina === "eip") {
      const sel = h("select", { class: "val", style: { width: "260px" } }, h("option", { value: "fixo" }, L("Ponto fixo (x 1000, DINT 32 bits)", "Fixed-point (x 1000, 32-bit integer)")), h("option", { value: "flutuante" }, L("Ponto flutuante (REAL 32 bits)", "Floating-point (32-bit REAL)")));
      sel.value = g.decimal || "fixo"; sel.addEventListener("change", () => { g.decimal = sel.value; });
      corpo.append(h("div", { class: "grade-form" },
        h("label", null, L("Habilitar/Desabilitar", "Enable/Disable")), h("span", null, L("Habilitar", "Enable")),
        h("label", null, L("Tamanho dos dados cíclicos", "Cyclic Communication Data Size")), h("span", null, L("Definido pelo CLP (EDS: 2 a 1436 bytes)", "Set by the PLC (EDS: 2 to 1436 bytes)")),
        h("label", null, L("Ponto decimal", "Decimal Point")), sel,
        h("label", null, L("Arquivo EDS", "EDS File")), h("span", null, "Keyence_5005_0102.eds")));
      corpo.append(h("div", { class: "aviso-cv", style: { marginTop: "10px" } }, L("O ponto decimal vale para os valores medidos com casas decimais da área de bytes dos programas genéricos.", "The decimal point applies to measured values with decimals in the byte area of generic programs.")));
      return;
    }
    if (pagina === "sistema") {
      const idi = h("select", { class: "val", style: { width: "200px" } }, h("option", { value: "pt" }, "Português"), h("option", { value: "en" }, "English"));
      idi.value = g.idioma || "pt"; idi.addEventListener("change", () => { g.idioma = idi.value; });
      const nomeB = h("button", { type: "button", class: "val", style: { textAlign: "left" } }, g.nomeControlador || "CV-X480");
      nomeB.addEventListener("click", () => tecladoTexto({ titulo: L("Nome do controlador", "Controller Name"), valor: g.nomeControlador, maiusculas: false }, (v) => { if (v) { g.nomeControlador = v; nomeB.textContent = v; } }));
      corpo.append(h("div", { class: "grade-form" }, h("label", null, L("Nome do controlador", "Controller Name")), nomeB, h("label", null, L("Idioma", "Language")), idi,
        h("label", null, L("Modelo", "Model")), h("span", null, "CV-X480 (" + L("simulado", "simulated") + ")"), h("label", null, L("Versão do programa", "Program Setting Version")), h("span", null, "5.4")));
      return;
    }
    corpo.append(DLG.naoSimulado(itens.find((x) => x[0] === pagina)[1]));
  };
  const paginaRede = () => {
    const cam = APP.camera || {};
    const ips = (APP.geral && APP.geral.rede.ips) || [];
    const usados = new Set((APP.geral ? APP.geral.ipsEmUso : []).filter((ip) => ip !== cam.ip));
    let ip = cam.ip, ipClp = cam.ipClp || "", nome = cam.nome || "", porta = cam.portaUdp || 2222;
    const selIp = h("select", { class: "val", style: { width: "240px" } }, h("option", { value: "0.0.0.0" }, L("Todos os IPs deste PC", "All IPs of this PC")), ips.filter((i) => !usados.has(i.ip)).map((i) => h("option", { value: i.ip }, `${i.ip}  (${i.interface})`)));
    selIp.value = ips.some((i) => i.ip === ip) || ip === "0.0.0.0" ? ip : "0.0.0.0";
    selIp.addEventListener("change", () => { ip = selIp.value; });
    const bNome = h("button", { type: "button", class: "val", style: { textAlign: "left", width: "240px" } }, nome);
    bNome.addEventListener("click", () => tecladoTexto({ titulo: L("Nome da câmera", "Camera name"), valor: nome, maiusculas: false, max: 30 }, (v) => { if (v) { nome = v; bNome.textContent = v; } }));
    const inClp = h("input", { type: "text", class: "val", style: { width: "240px", textAlign: "left" }, value: ipClp, placeholder: L("automático", "automatic") });
    inClp.addEventListener("input", () => { ipClp = inClp.value.trim(); });
    const el = h("div", null,
      cam.erroRede ? h("div", { class: "aviso-cv", style: { borderColor: "#e3262b", color: "#a00" } }, cam.erroRede) : null,
      h("div", { class: "grade-form" },
        h("label", null, L("Nome", "Name")), bNome,
        h("label", null, L("Endereço IP do controlador", "IP Address")), selIp,
        h("label", null, L("IP do CLP (destino do T->O)", "PLC IP (T->O destination)")), inClp,
        h("label", null, L("Porta UDP de E/S (recebe o O->T)", "I/O UDP port (O->T)")), campoValor({ valor: porta, min: 1024, max: 65535, largura: 120 }, (v) => { porta = v; }),
        h("label", null, L("Porta TCP", "TCP Port")), h("span", null, "44818 (EtherNet/IP)")),
      h("div", { class: "aviso-cv", style: { marginTop: "10px" } }, L("Cada câmera atende só no seu IP. Para criar IPs na rede virtual SIM-HUB, use a aba Rede do HUB (ou o configurar_rede_virtual.bat) e reinicie o simulador. O IP do CLP só precisa ser preenchido quando o CODESYS roda neste mesmo PC.", "Each camera listens only on its own IP. Create IPs on the SIM-HUB virtual network in the HUB Network tab and restart the simulator.")),
      h("button", { type: "button", class: "b-laranja", style: { height: "30px", padding: "0 16px", marginTop: "6px" }, onclick: () => { emitir("set_rede", { ipEscuta: ip, ipClp, nome, portaUdp: porta }); DLG.mensagem(L("Comunicação reiniciada com os novos ajustes.", "Communication restarted with the new settings.")); } }, L("Aplicar e reiniciar a comunicação", "Apply and restart communication")));
    return el;
  };
  const nav = DLG.navLista(itens.map(([id, t, sim]) => ({ id, texto: t, nsim: !sim })), pagina, (id) => { pagina = id; montar(); });
  DLG.abrir({ titulo: L("Ajustes globais", "Global Settings"), largura: 900, altura: 560, nav, corpo, botoes: [{ texto: "OK", primario: true, acao: () => { emitir("set_global", { decimal: g.decimal, idioma: g.idioma, nomeControlador: g.nomeControlador }); } }, { texto: L("Cancelar", "Cancel") }] });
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
  const montar = () => {
    corpo.innerHTML = "";
    corpo.append(h("div", { class: "abas-dlg" }, ...[["camera", L("Câmera", "Camera")], ["trigger", "Trigger"], ["luz", L("Iluminação", "Lighting")], ["avanc", L("Avançado", "Set Advanced")]].map(([id, t]) => h("button", { type: "button", class: aba === id ? "sel" : "", onclick: () => { aba = id; montar(); } }, t))));
    if (!cfg) corpo.append(h("div", { class: "aviso-cv" }, L("Nos programas 041/042 a captura é fixa (as ferramentas desses programas não usam a imagem).", "In programs 041/042 capture is fixed.")));
    if (aba === "camera") {
      const ob = h("select", { class: "val", style: { width: "160px" }, disabled: !cfg }, V.OBTURADORES.map((o) => h("option", { value: o }, o + " s")));
      ob.value = cam.obturador; ob.addEventListener("change", () => { cam.obturador = ob.value; });
      corpo.append(h("div", { class: "grade-form" },
        h("label", null, L("Modelo", "Model")), h("span", null, "CA-HX048C (" + L("colorida, 0,47 MP", "color, 0.47 MP") + ")"),
        h("label", null, L("Tamanho", "Size")), h("span", null, "640 x 480 (VGA)"),
        h("label", null, L("Velocidade do obturador", "Shutter Speed")), ob,
        h("label", null, L("Sensibilidade", "Sensitivity")), campoValor({ valor: cam.sensibilidade, min: 1, max: 9.99, dec: 2, largura: 160 }, (v) => { cam.sensibilidade = v; }),
        h("label", null, L("Controle de ganho: Shift", "Gain Control: Shift")), campoValor({ valor: cam.shift, min: -255, max: 255, largura: 160 }, (v) => { cam.shift = v; }),
        h("label", null, L("Controle de ganho: Span", "Gain Control: Span")), campoValor({ valor: cam.span, min: 0, max: 7.9, dec: 1, largura: 160 }, (v) => { cam.span = v; })));
      corpo.append(h("div", { class: "aviso-cv", style: { marginTop: "10px" } }, L("Obturador mais rápido = imagem mais escura. Sensibilidade maior = mais claro, porém com mais ruído (como na câmera real).", "Faster shutter = darker image. Higher sensitivity = brighter image with more noise.")));
    } else if (aba === "trigger") {
      corpo.append(h("div", { class: "grade-form" }, h("label", null, L("Sinal de trigger", "Trigger Signal")), h("span", null, L("Externo: TRG1 via EtherNet/IP ou botão Exec", "External: TRG1 via EtherNet/IP or Run button")), h("label", null, L("Atraso do trigger (ms)", "Trigger Delay (ms)")), h("span", null, "0")));
    } else if (aba === "luz") {
      corpo.append(h("div", { class: "grade-form" }, h("label", null, L("Intensidade da iluminação (simulador)", "Light intensity (simulator)")), campoValor({ valor: cam.iluminacao, min: 0, max: 3, dec: 2, largura: 160 }, (v) => { cam.iluminacao = v; }), h("label", null, L("Saída de flash", "Flash Output")), h("span", null, "FLASH1")));
    } else corpo.append(DLG.naoSimulado(L("Captura múltipla, HDR, calibração", "Multi-Capture, HDR, calibration")));
  };
  montar();
  DLG.abrir({ titulo: L("Ajustes da câmera", "Camera Settings"), largura: 760, altura: 500, corpo, cab: { h3: "CAM1", linhas: [L("Define o modelo e as condições de captura da câmera.", "Sets the camera model and capture conditions.")] },
    botoes: [{ texto: "OK", primario: true, acao: () => { if (cfg) emitir("set_camera", cam); } }, { texto: L("Cancelar", "Cancel") }] });
}

// =====================================================================
// REGISTRO DE IMAGEM DE REFERÊNCIA (manual 1-26)
// =====================================================================
function dlgRegistrarImagem() {
  const cfg = G_CFG();
  if (!cfg) { DLG.mensagem(L("Os programas 041/042 não usam imagem de referência.", "Programs 041/042 do not use reference images.")); return; }
  let num = 0;
  const refs = h("div", { class: "refs" });
  const desenhar = () => {
    refs.innerHTML = "";
    const lista = Object.keys(G_CFG().referencias || {}).map(Number).sort((a, b) => a - b);
    if (!lista.length) refs.append(h("div", { class: "nsim-aviso" }, L("Nenhuma imagem registrada.", "No image registered.")));
    for (const n of lista) {
      const c = h("canvas");
      const b = h("button", { type: "button", class: n === num ? "sel" : "" }, c, `1 - ${pad3(n)}`);
      b.addEventListener("click", () => { num = n; desenhar(); });
      refs.append(b);
      IMG.mini(c, G_CFG().referencias[n], G_CFG().camera);
    }
  };
  desenhar();
  const corpo = h("div", null,
    h("div", { class: "aviso-cv" }, L("Registra a imagem exibida agora como referência para os ajustes e o julgamento. Capture a peça boa (Exec) antes de registrar.", "Registers the image currently displayed as a reference. Capture a good part (Run) before registering.")),
    h("div", { style: { display: "flex", alignItems: "center", gap: "10px", margin: "8px 0" } }, L("Nº de registro: 1 -", "Registration No.: 1 -"), campoValor({ valor: num, min: 0, max: 899, largura: 80 }, (v) => { num = v; }),
      h("button", { type: "button", class: "b-laranja", style: { height: "28px", padding: "0 18px" }, onclick: () => {
        const desc = APP.descExibida && !APP.descExibida.legado ? APP.descExibida : null;
        emitir("ref_registrar", num, desc, (e) => { if (e) DLG.mensagem(e); setTimeout(desenhar, 200); });
      } }, L("Registrar", "Register")),
      h("button", { type: "button", class: "b-claro", style: { height: "28px", padding: "0 14px" }, onclick: () => DLG.confirmar(L(`Excluir a imagem de referência ${num}?`, `Delete reference image ${num}?`), () => { emitir("ref_excluir", num); setTimeout(desenhar, 200); }) }, L("Excluir", "Delete"))),
    h("div", { style: { height: "300px", overflow: "auto" } }, refs));
  DLG.abrir({ titulo: L("Registro de imagem de referência", "Reference Image Registration"), largura: 760, altura: 520, corpo, botoes: [{ texto: L("Fechar", "Close") }] });
}

function dlgErros() {
  const e = APP.est.erros || [];
  DLG.abrir({ titulo: L("Lista de erros", "Error List"), largura: 560, altura: 340,
    corpo: h("table", { class: "tab-cv" }, h("tbody", null, e.map((x) => h("tr", null, h("td", null, "⚠"), h("td", null, Ln(x)))))),
    botoes: [{ texto: L("Fechar", "Close") }] });
}
