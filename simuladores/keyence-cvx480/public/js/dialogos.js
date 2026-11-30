/* =====================================================================
   DIÁLOGOS DO CV-X (parte 1): estrutura comum (barra azul, guia cinza,
   lista à esquerda, rodapé com botões escuros) e as telas do manual:
   Catálogo de ferramentas (1-32), Programas (1-23, 1-54), Saída (3-98).
   As medidas seguem as capturas de tela do manual (1024 x 768).
   ===================================================================== */
"use strict";

const DLG = (() => {
  const raiz = () => $("#cvx");

  function abrir({ titulo, alto, ajuda, cab, nav, corpo, largura = 760, altura = 560, x, y, botoes, aoFechar, classe, livre, semPad, rodEsq }) {
    const fundo = livre ? null : h("div", { class: "dlg-fundo" });
    const d = h("div", { class: "dlg " + (alto ? "alto " : "") + (classe || ""), style: { width: largura + "px", height: altura + "px", left: (x ?? Math.round((1024 - largura) / 2)) + "px", top: (y ?? Math.max(0, Math.round((768 - altura) / 2))) + "px" } });
    d._fundo = fundo;
    d._aoFechar = aoFechar;
    const tit = h("div", { class: "dlg-tit" }, titulo || "");
    if (ajuda) tit.append(h("button", { type: "button", class: "b-claro aj", onclick: () => mensagem(ajuda, titulo) }, "?"));
    d.append(tit);
    if (cab) {
      const c = h("div", { class: "dlg-cab" }, cab.h3 ? h("h3", null, cab.h3) : null, ...(cab.linhas || []).map((l) => h("div", null, l)));
      if (cab.pg !== false) c.append(h("div", { class: "pg" }, h("b", null, "1/ 1"), h("span", null, h("button", { type: "button", disabled: true }, "◀"), h("button", { type: "button", disabled: true }, "▶"))));
      if (cab.altura) c.style.minHeight = cab.altura + "px";
      d.append(c);
    }
    const meio = h("div", { class: "dlg-meio" });
    if (nav) meio.append(nav);
    const corpoEl = h("div", { class: "dlg-corpo" });
    if (semPad) corpoEl.style.padding = "0";
    if (corpo) corpoEl.append(corpo);
    meio.append(corpoEl);
    d.append(meio);
    d._corpo = corpoEl;
    if (botoes && botoes.length) {
      const rod = h("div", { class: "dlg-rod" });
      const esq = h("div", { class: "esq" });
      if (rodEsq) esq.append(rodEsq);
      rod.append(esq);
      for (const b of botoes) {
        if (!b) continue;
        const bt = h("button", { type: "button", class: b.laranja ? "b-laranja" : b.claro ? "b-claro" : "b-escuro", disabled: b.desab }, b.texto);
        bt.addEventListener("click", () => {
          const r = b.acao ? b.acao(d) : true;
          if (r !== false) fechar(d);
        });
        (b.esq ? esq : rod).append(bt);
        if (b.el) b.el(bt);
      }
      d.append(rod);
    }
    if (fundo) raiz().append(fundo);
    raiz().append(d);
    return d;
  }
  function fechar(d) {
    if (!d || !d.isConnected) return;
    if (d._fundo) d._fundo.remove();
    d.remove();
    if (d._aoFechar) d._aoFechar();
  }
  function fecharTodos() { $$(".dlg", raiz()).forEach(fechar); $$(".menu-cv", raiz()).forEach((m) => m.remove()); }

  // Menu em linhas (programa, Edit, Global, botão direito)
  function menu(ancora, itens, opc = {}) {
    $$(".menu-cv", raiz()).forEach((m) => m.remove());
    const m = h("div", { class: "menu-cv" });
    if (opc.largura) m.style.minWidth = opc.largura + "px";
    for (const it of itens) {
      if (!it || it.sep) continue;
      const ic = h("span", { class: "ic" });
      if (it.ic && it.ic.startsWith("<svg")) ic.append(svg(it.ic, 13, 13));
      const b = h("button", { type: "button", disabled: it.desab }, opc.semIcone ? null : ic, it.texto);
      b.addEventListener("click", (e) => { e.stopPropagation(); m.remove(); if (it.acao) it.acao(); });
      m.append(b);
    }
    raiz().append(m);
    const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024;
    let x, y;
    if (ancora instanceof Element) {
      const r = ancora.getBoundingClientRect();
      x = (r.left - rr.left) / esc; y = (r.bottom - rr.top) / esc;
      if (opc.largura === "ancora") m.style.minWidth = r.width / esc + "px";
    } else { x = ancora.x; y = ancora.y; }
    m.style.left = Math.max(0, Math.min(x, 1024 - m.offsetWidth - 2)) + "px";
    m.style.top = Math.max(0, Math.min(y, 768 - m.offsetHeight - 2)) + "px";
    setTimeout(() => {
      const fora = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fora, true); } };
      document.addEventListener("pointerdown", fora, true);
    }, 0);
    return m;
  }

  const texto = (t) => h("div", { style: { padding: "12px 6px", fontSize: "13px", lineHeight: "24px", whiteSpace: "pre-line" } }, t);
  function mensagem(t, titulo) {
    const linhas = String(t).split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 62)), 0);
    return abrir({ titulo: titulo || L("Mensagem", "Message"), corpo: texto(t), largura: 500, altura: Math.min(560, 150 + linhas * 24), botoes: [{ texto: "OK" }] });
  }
  function confirmar(t, cb, botoes) {
    const linhas = String(t).split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 62)), 0);
    return abrir({ titulo: L("Confirmação", "Confirmation"), corpo: texto(t), largura: 500, altura: Math.min(560, 150 + linhas * 24),
      botoes: botoes || [{ texto: "OK", acao: () => { cb(); return true; } }, { texto: L("Cancelar", "Cancel") }] });
  }
  function navLista(itens, sel, aoEscolher, extra) {
    const nav = h("div", { class: "dlg-nav" });
    const bts = itens.map((it) => {
      const b = h("button", { type: "button", class: it.id === sel ? "sel" : "" }, it.texto);
      b.addEventListener("click", () => { bts.forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); aoEscolher(it.id); });
      return b;
    });
    nav.append(...bts);
    if (extra) nav.append(extra);
    return nav;
  }
  function abas(lista, sel, aoEscolher) {
    return h("div", { class: "abas-dlg" }, lista.map(([id, t, desab]) => h("button", { type: "button", class: id === sel ? "sel" : "", disabled: desab, onclick: () => aoEscolher(id) }, t)));
  }
  function naoSimulado(nome) {
    return h("div", { class: "nsim-aviso" }, h("strong", null, nome),
      L("Esta função existe no CV-X real, mas não está simulada. A tela mostra onde ela fica para você se localizar no equipamento.",
        "This function exists on the real CV-X but is not simulated. The screen shows where it is located on the controller."));
  }
  return { abrir, fechar, fecharTodos, menu, mensagem, confirmar, navLista, abas, naoSimulado };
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
// Lista de escolha (caixa branca com linhas, seleção laranja)
function listaEscolha(opcoes, sel, aoSel, altura) {
  const caixa = h("div", { class: "cv-lista", style: { height: (altura || 290) + "px" } });
  const bts = opcoes.map(([v, t, ic]) => {
    const b = h("button", { type: "button", class: v === sel ? "sel" : "" }, ic || null, t);
    b.addEventListener("click", () => { bts.forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); aoSel(v); });
    return b;
  });
  caixa.append(...bts);
  return caixa;
}

// =====================================================================
// CATÁLOGO DE FERRAMENTAS (manual 1-32)
// =====================================================================
const CENA_APLIC = { area: "tampas", blob: "blister", padrao: "etiqueta", shapetrax: "placa", bordaPos: "flange", bordaLarg: "flange", bordaPasso: "placa", intensidade: "tampas", cor: "tampas", ocr: "etiqueta" };
function dlgCatalogo(categoriaInicial) {
  if (!geralAtivo()) {
    DLG.mensagem(L("Os programas 041 e 042 (aulas anteriores) têm ferramentas fixas.\nPara montar as suas, crie um programa novo: toque no nome do programa > Novo.",
      "Programs 041 and 042 have fixed tools.\nTo build your own, add a new program: program name > Add New."));
    return;
  }
  let cat = categoriaInicial || "presenca", sel = null;
  const ids = (G_CFG().ferramentas || []).map((f) => Number(f.id.slice(1)));
  let idNovo = 100; while (ids.includes(idNovo)) idNovo++;
  const grade = h("div", { class: "cat-grade" });
  const pergunta = h("div", { class: "caixa-tit" });
  const pref = h("div", { class: "cat-pref" });
  const lista = h("div", { class: "cat-lista" });
  const desc = h("div", { class: "cat-desc" });
  const btId = campoValor({ valor: idNovo, min: 0, max: 999, titulo: "Tool ID", largura: 44, formato: pad3 }, (v) => { idNovo = v; });
  const botaoFerr = (e) => {
    const b = h("button", { type: "button", class: "cat-ferr" + (sel === e.chave ? " sel" : "") + (e.motor ? "" : " nsim") },
      h("span", { class: "q" }, svg(icFerr(e.motor || "nada", e.chave), 60, 42)), APP.idioma === "en" ? e.en : e.pt);
    b.addEventListener("click", () => { sel = e.chave; desenhar(); });
    b.addEventListener("dblclick", () => { if (e.motor) { if (adicionar()) DLG.fechar(dlg); } });
    return b;
  };
  const desenhar = () => {
    grade.innerHTML = "";
    for (const c of V.CATEGORIAS) {
      const b = h("button", { type: "button", class: "cat-btn" + (c.id === cat ? " sel" : "") + (c.id === "ajuste" ? " ajuste" : "") }, h("span", { class: "i" }, svg(IC_CAT[c.id], 58, 44)), Ln(c));
      b.addEventListener("click", () => { cat = c.id; sel = null; desenhar(); });
      grade.append(b);
    }
    pergunta.textContent = Ln(V.CATEGORIAS.find((c) => c.id === cat).pergunta);
    const itens = V.LISTA_CATALOGO.filter((e) => e.cat === cat);
    const p = itens.find((e) => e.preferida);
    pref.innerHTML = ""; lista.innerHTML = "";
    if (p) pref.append(h("span", { class: "tag" }, L("Ferram. preferida", "Preferred Tool")), botaoFerr(p));
    pref.style.display = p ? "" : "none";
    for (const e of itens) if (e !== p) lista.append(botaoFerr(e));
    const e = sel ? V.CATALOGO[sel] : null;
    desc.innerHTML = "";
    if (e) {
      desc.append(h("h4", null, APP.idioma === "en" ? e.en : e.pt), h("div", null, descricaoMotor(e)));
      if (!e.motor) desc.append(h("div", { style: { color: "#ffd27a", marginTop: "14px" } }, L("Não simulada neste simulador.", "Not simulated in this simulator.")));
      else if (CENA_APLIC[e.motor]) {
        const cv = h("canvas");
        const cena = V.CENAS[CENA_APLIC[e.motor]];
        desc.append(h("div", { class: "apl" }, L("[Aplicação]", "[Application]"), h("br"), L("Inspeção de ", "Inspection of ") + (cena ? Ln(cena.nome).toLowerCase() : ""), cv));
        IMG.mini(cv, { cena: CENA_APLIC[e.motor], semente: 7, pose: {}, defeitos: {} }, null);
      }
    } else {
      desc.append(h("h4", null, L("O que é categoria?", "What is Category?")), h("div", null, L("As ferramentas são agrupadas em categorias pelo uso. Primeiro escolha o tipo de inspeção nas categorias e depois a ferramenta mais adequada.", "Tools are grouped in categories by their usage. First, select a desired inspection type from the categories, and then narrow down to the most suitable tool.")));
    }
    if (btAdd) btAdd.disabled = !(e && e.motor);
  };
  const adicionar = () => {
    if (!sel || !V.CATALOGO[sel].motor) return false;
    emitir("ferr_adicionar", { chave: sel, id: idNovo }, (r) => {
      if (r && r.erro) { DLG.mensagem(r.erro); return; }
      setTimeout(() => { APP.ferrSel = r.id; ED.abrir(r.id, true); }, 150);
    });
    return true;
  };
  let btAdd;
  const corpo = h("div", null,
    h("div", { class: "cat-esq" }, h("div", { class: "caixa-tit" }, L("Categoria", "Category")), grade, h("div", { class: "cat-seta" }), pergunta, h("div", { class: "cat-ferrs" }, pref, lista)),
    desc,
    h("div", { class: "cat-linha" }, L("Selecionar grupo", "Select Group"), seletor([["", L("Nenhum", "None")]], "", () => {}, 220), h("span", { style: { width: "86px" } }), "Tool ID  T", btId));
  const dlg = DLG.abrir({
    titulo: L("Catálogo de ferramentas", "Tool Catalog"), corpo, largura: 1010, altura: 719, x: 7, y: 31, semPad: true,
    rodEsq: h("div", { class: "cat-info" }, h("span", { class: "i" }, "i"), h("span", null, L("Quando a variação da posição do objeto afetar o resultado", "When the variation in the position of the object affects the result"), h("br"), L("das ferramentas, use a ferramenta de ajuste de posição.", "of the tools, use the position adjustment tool."))),
    botoes: [{ texto: L("Adicionar", "Add"), laranja: true, acao: adicionar, el: (b) => { btAdd = b; } }, { texto: L("Cancelar", "Cancel") }],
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
const IC_PROG = {
  trocar: '<svg viewBox="0 0 16 16"><rect x="1" y="2" width="6" height="5" fill="#2f6fd0"/><rect x="9" y="9" width="6" height="5" fill="#f5a623"/><path d="M9 4h4v3M7 12H3V9" fill="none" stroke="#111" stroke-width="1.4"/><path d="M11.200 6.500l1.800 2.200 1.800-2.200zM1.200 9.500L3 7.300l1.800 2.200z" fill="#111"/></svg>'.replace(/\.(\d)00/g, ".$1"),
  novo: '<svg viewBox="0 0 16 16"><rect x="2" y="1" width="10" height="14" fill="#fff" stroke="#111"/><path d="M10 11h5M12.500 8.500v5" stroke="#d81e1e" stroke-width="2"/></svg>'.replace(/\.500/g, ".5"),
  exportar: '<svg viewBox="0 0 16 16"><rect x="1" y="5" width="8" height="9" fill="#f1c66a" stroke="#111"/><path d="M8 4h5M11 1.500L13.500 4 11 6.500" fill="none" stroke="#2f6fd0" stroke-width="1.600"/></svg>'.replace(/\.500/g, ".5").replace(/\.600/g, ".6"),
  importar: '<svg viewBox="0 0 16 16"><rect x="7" y="5" width="8" height="9" fill="#f1c66a" stroke="#111"/><path d="M1 4h5M4 1.500L6.500 4 4 6.500" fill="none" stroke="#2f6fd0" stroke-width="1.600"/></svg>'.replace(/\.500/g, ".5").replace(/\.600/g, ".6"),
};
function menuPrograma(ancora) {
  const setup = APP.est.modo === "programacao";
  DLG.menu(ancora, [
    { texto: L("Trocar programa", "Change Programs"), ic: IC_PROG.trocar, acao: dlgTrocarPrograma },
    { texto: L("Novo", "Add New"), ic: IC_PROG.novo, acao: dlgNovoPrograma, desab: !setup },
    { texto: L("Copiar", "Copy"), ic: IC.copiar, acao: dlgCopiarPrograma, desab: !setup },
    { texto: L("Excluir", "Delete"), ic: IC.lixo, acao: dlgExcluirPrograma, desab: !setup },
    { texto: L("Editar nome do programa", "Edit Program Name"), ic: IC.lapis, desab: !setup, acao: () => tecladoTexto({ titulo: L("Nome do programa", "Program Name"), valor: APP.est.programa.nome, maiusculas: false }, (v) => { if (v) emitir("set_programa", { nome: v }); }) },
    { texto: L("Exportar", "Export"), ic: IC_PROG.exportar, desab: true },
    { texto: L("Importar", "Import"), ic: IC_PROG.importar, desab: true },
  ], { largura: "ancora" });
}
function antesDeTrocar(cb) {
  if (!APP.est.alterado) return cb();
  DLG.abrir({
    titulo: L("Confirmação", "Confirmation"), largura: 500, altura: 200,
    corpo: h("div", { style: { padding: "12px 6px", fontSize: "13px", lineHeight: "24px" } }, L("O programa atual foi alterado. Salvar antes de trocar?", "The current program has been changed. Save before changing?")),
    botoes: [
      { texto: L("Salvar", "Save"), acao: () => { emitir("salvar"); setTimeout(cb, 150); } },
      { texto: L("Não salvar", "Don't Save"), acao: () => { cb(); } },
      { texto: L("Cancelar", "Cancel") },
    ],
  });
}
const tipoProg = (p) => (p.tipo === "geral" ? "" : p.tipo === "etiqueta" ? L("   (aula 041: 6 QR codes)", "   (class 041: 6 QR codes)") : L("   (aula 042: disco com furos)", "   (class 042: disk with holes)"));
function listaProgramas(sel, aoSel, altura) {
  return listaEscolha(APP.est.programas.map((p) => [p.numero, `${L("Conf.", "Set")}${pad3(p.numero)}  ${p.nome}${tipoProg(p)}`, h("span", { class: "sd" }, "1")]), sel, aoSel, altura);
}
function dlgTrocarPrograma() {
  let sel = APP.est.programa.numero;
  const l = listaProgramas(sel, (n) => { sel = n; }, 302);
  l.classList.add("progs");
  DLG.abrir({
    titulo: L("Trocar programa", "Change Programs"), largura: 546, altura: 434, x: 238, y: 151,
    corpo: h("div", { style: { padding: "8px 4px" } }, l),
    botoes: [{ texto: "OK", acao: () => { if (sel !== APP.est.programa.numero) antesDeTrocar(() => emitir("carregar_programa", sel)); } }, { texto: L("Cancelar", "Cancel") }],
  });
}
function proximoNumero() { let n = 0; const u = new Set(APP.est.programas.map((p) => p.numero)); while (u.has(n)) n++; return n; }
const IC_TIPO = {
  ljv: '<svg viewBox="0 0 60 40"><rect x="14" y="6" width="22" height="20" rx="2" fill="#8a8f96" stroke="#333"/><path d="M36 10c8 0 10 4 16 2" fill="none" stroke="#333" stroke-width="2"/><path d="M18 26l-4 10h22l-4-10z" fill="#3aa0ff" opacity=".7"/></svg>',
  alta: '<svg viewBox="0 0 60 40"><rect x="12" y="14" width="24" height="14" rx="2" fill="#555" stroke="#222"/><circle cx="12" cy="21" r="6" fill="#222" stroke="#888"/><rect x="36" y="18" width="14" height="6" fill="#888"/></svg>',
  area: '<svg viewBox="0 0 60 40"><g fill="#555" stroke="#222"><rect x="6" y="8" width="16" height="10" rx="1"/><rect x="20" y="15" width="16" height="10" rx="1"/><rect x="34" y="22" width="16" height="10" rx="1"/></g><g fill="#222" stroke="#999"><circle cx="6" cy="13" r="4"/><circle cx="20" cy="20" r="4"/><circle cx="34" cy="27" r="4"/></g></svg>',
  conector: '<svg viewBox="0 0 60 40"><rect x="10" y="20" width="40" height="10" fill="#222"/><rect x="6" y="24" width="48" height="8" fill="#333"/><g fill="#f5b21a"><rect x="14" y="10" width="4" height="10"/><rect x="22" y="10" width="4" height="10"/><rect x="30" y="10" width="4" height="10"/><rect x="38" y="10" width="4" height="10"/><rect x="46" y="10" width="2" height="10"/></g></svg>',
  robo: '<svg viewBox="0 0 60 40"><path d="M38 34V20l-10-9-6 4 3 4 3-2 5 5v12z" fill="#e9e9e9" stroke="#444" stroke-width="1.500"/><circle cx="28" cy="13" r="3.500" fill="#bbb" stroke="#444"/><path d="M20 15v6M24 19v5" stroke="#444" stroke-width="2"/><rect x="30" y="34" width="14" height="3" fill="#666"/></svg>'.replace(/\.500/g, ".5"),
};
function tiposNovo(lista) {
  return h("div", { class: "novo-tipos" }, lista.map(([ic, t, sel]) => h("div", { class: "nt" + (sel ? " sel" : "") }, h("span", { class: "q" }, svg(ic, 72, 48)), h("span", null, t))));
}
function dlgNovoPrograma() {
  let num = proximoNumero(), nome = "New" + pad3(num);
  const bNome = h("button", { type: "button", class: "campo-txt", style: { width: "470px" } }, nome);
  bNome.addEventListener("click", () => tecladoTexto({ titulo: L("Nome", "Name"), valor: nome, maiusculas: false }, (v) => { if (v) { nome = v; bNome.textContent = v; } }));
  const sd = (n, b) => h("span", { style: { display: "inline-flex", gap: "12px", alignItems: "center", marginRight: "60px" } }, h("span", { class: "sd" + (b ? " b" : "") }, n), "92. 68 GB /200. 02 GB");
  const corpo = h("div", { class: "novo-form" },
    h("label", { style: { alignSelf: "start", paddingTop: "30px" } }, L("Tipo de câmera", "Camera Type")), tiposNovo([[IC_TIPO.ljv, "LJ-V"], [IC_TIPO.alta, L("Câm. alta resol.\n(21MP ou mais)", "High Res. Cameras\n(21MP and up)")], [IC_TIPO.area, L("Câmeras de área\n(até 5MP)", "Area Cameras\n(up to 5MP)"), true]]),
    h("label", { style: { alignSelf: "start", paddingTop: "30px" } }, L("Tipo", "Type")), tiposNovo([[IC_CAT.funcoes, L("Programa\n(Genérico)", "Program Setting\n(Generic)"), true], [IC_TIPO.conector, L("Programa\n(Conector)", "Program Setting\n(Connector)")], [IC_TIPO.robo, L("Robótica guiada\npor visão", "Vision-Guided\nRobotics Setting")]]),
    h("label", null, L("Destino", "Target")), h("span", { class: "cv-sel2", style: { width: "140px", padding: "0 6px", gap: "12px" } }, h("span", { class: "sd" }, "1"), L("Cartão SD 1", "SD Card 1")),
    h("label", null, "No."), h("span", null, campoValor({ valor: num, min: 0, max: 999, largura: 40, formato: pad3 }, (v) => { num = v; })),
    h("label", null, L("Nome", "Name")), bNome,
    h("label", null, L("Versão", "Version")), h("span", { class: "cv-sel2", style: { width: "140px", padding: "0 6px" } }, "5. 5"),
    h("label", { style: { marginTop: "24px" } }, L("Espaço livre", "Free Space")), h("span", { style: { marginTop: "24px" } }, sd("1"), sd("2", true)));
  DLG.abrir({
    titulo: L("Novo", "Add New"), alto: true, largura: 698, altura: 733, x: 163, y: 17, corpo,
    cab: { h3: L("Novo", "Add New"), linhas: [L("Cria um programa novo.", "Creates a new program setting.")], altura: 130 },
    botoes: [{ texto: L("Executar", "Execute"), acao: () => {
      if (APP.est.programas.some((p) => p.numero === num)) { DLG.mensagem(L(`Já existe o programa ${pad3(num)}.`, `Program ${pad3(num)} already exists.`)); return false; }
      emitir("novo_programa", { numero: num, nome, tipo: "geral" }); antesDeTrocar(() => setTimeout(() => emitir("carregar_programa", num), 200));
    } }, { texto: L("Cancelar", "Cancel") }],
  });
}
function dlgCopiarPrograma() {
  let origem = APP.est.programa.numero, num = proximoNumero();
  const corpo = h("div", { style: { display: "grid", gridTemplateColumns: "1fr 64px 250px", gap: "0", alignItems: "start" } },
    h("div", null, h("div", { class: "caixa-tit" }, L("Origem", "Source")), (() => { const l = listaProgramas(origem, (n) => { origem = n; }, 320); l.style.borderTop = "0"; return l; })()),
    h("div", { style: { textAlign: "center", paddingTop: "170px", fontSize: "26px" } }, "▶"),
    h("div", null, h("div", { class: "caixa-tit" }, L("Destino", "Destination")),
      h("div", { class: "caixa-corpo", style: { padding: "18px 14px", height: "320px" } },
        h("div", { style: { display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" } }, h("span", { class: "sd" }, "1"), L("Cartão SD 1", "SD Card 1")),
        h("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, "No.", campoValor({ valor: num, min: 0, max: 999, largura: 44, formato: pad3 }, (v) => { num = v; })))));
  DLG.abrir({
    titulo: L("Copiar", "Copy"), alto: true, largura: 760, altura: 590, corpo,
    cab: { h3: L("Copiar", "Copy"), linhas: [L("Copia o programa escolhido para outro número.", "Copies the selected program setting to another number.")], altura: 96 },
    botoes: [{ texto: L("Executar", "Execute"), acao: () => {
      if (APP.est.programas.some((p) => p.numero === num)) { DLG.mensagem(L(`Já existe o programa ${pad3(num)}.`, `Program ${pad3(num)} already exists.`)); return false; }
      const p = APP.est.programas.find((x) => x.numero === origem); emitir("novo_programa", { numero: num, nome: (p ? p.nome : "COPIA").slice(0, 20) + "_C", origem });
    } }, { texto: L("Fechar", "Close") }],
  });
}
function dlgExcluirPrograma() {
  let sel = null;
  DLG.abrir({
    titulo: L("Excluir", "Delete"), alto: true, largura: 620, altura: 560,
    cab: { h3: L("Excluir", "Delete"), linhas: [L("Exclui o programa escolhido. O programa em uso não pode ser excluído.", "Deletes the selected program setting. The program being edited cannot be deleted.")], altura: 96 },
    corpo: listaProgramas(sel, (n) => { sel = n; }, 290),
    botoes: [{ texto: L("Executar", "Execute"), acao: () => { if (sel === null) return false; DLG.confirmar(L(`Excluir o programa ${pad3(sel)}?`, `Delete program ${pad3(sel)}?`), () => emitir("excluir_programa", sel)); } }, { texto: L("Fechar", "Close") }],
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
const CAB_SAIDA = {
  julg: () => ({ h3: L("Ajustes de julgamento", "Judgment Settings"), linhas: [L("Escolhe as ferramentas que entram no julgamento da câmera (CAM) e no julgamento parcial.", "Selects a tool as a target of CAM Judgment and Partial Judgment."), L("O julgamento CAM é o OU lógico do valor julgado das ferramentas escolhidas. (OK=0, NG=1)", "CAM Judgment results in the value of the logical add (OR) of the judged value for the selected tool. (OK=0, NG=1)"), L("O julgamento de uma CAM sem ferramentas é OK(0).", "The judgment of the unset CAM is OK(0).")] }),
  eip: () => ({ h3: L("Ajustes de saída EtherNet/IP", "EtherNet/IP Output Settings"), linhas: [L("Define os itens enviados pela comunicação EtherNet/IP deste controlador.", "Specifies the items to output when outputting results via the EtherNet/IP communication of this controller."), L("-  Área de bits: envia valores julgados.", "-  Bit Allocation Area: Outputs judged values."), L("-  Área de bytes: envia valores medidos, julgados e variáveis. Toque em [Selecionar dados].", "-  Byte Allocation Area: Outputs measured values, judged values and variables. Click [Select Data] to specify output data.")] }),
};

function nomeItemSaida(item) {
  if (item === "STATUS") return L("Status Total", "Total Status");
  const f = APP.est.ferramentas.find((x) => x.id === item);
  return f ? `${item}: ${nomeFerr(f)}` : item;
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
  let aba = "bits", abaJ = "total", dlg = null;
  const corpo = h("div");
  const cabecalho = () => {
    if (!dlg) return;
    const c = (CAB_SAIDA[pagina] || (() => ({ h3: Ln({ pt: ITENS_SAIDA.find((x) => x[0] === pagina)[1], en: ITENS_SAIDA.find((x) => x[0] === pagina)[2] }), linhas: [] })))();
    const el = $(".dlg-cab", dlg);
    $$("h3, div:not(.pg)", el).forEach((x) => x.remove());
    el.prepend(h("h3", null, c.h3), ...c.linhas.map((l) => h("div", null, l)));
  };
  const montar = () => {
    corpo.innerHTML = "";
    cabecalho();
    if (pagina === "julg") return paginaJulg();
    if (pagina !== "eip") return corpo.append(DLG.naoSimulado(Ln({ pt: ITENS_SAIDA.find((x) => x[0] === pagina)[1], en: ITENS_SAIDA.find((x) => x[0] === pagina)[2] })));
    const con = est.clp && est.clp.conectado;
    corpo.append(h("div", { style: { margin: "-8px 0 4px 12px", height: "18px" } }, con ? "" : L("O CLP ainda não abriu a conexão EtherNet/IP (os ajustes valem assim que ele conectar).", "The PLC has not opened the EtherNet/IP connection yet (settings apply as soon as it connects).")));
    corpo.append(DLG.abas([["bits", L("Área de bits", "Bit Allocation Area")], ["bytes", L("Área de bytes", "Byte Allocation Area")]], aba, (id) => { aba = id; montar(); }));
    if (aba === "bits") paginaBits(); else paginaBytes();
  };
  const paginaJulg = () => {
    corpo.append(DLG.abas([["total", L("Status Total", "Total Status")], ["cam", L("Julgamento CAM", "CAM Judgment")], ["parcial", L("Julgamento parcial", "Partial Judgment")]], abaJ, (id) => { abaJ = id; montar(); }));
    if (abaJ === "total") { corpo.append(h("div", { style: { padding: "22px 32px" } }, L("O Status Total é o OU lógico do julgamento da CAM.", "Total status is the OR (logical add) value of the CAM judgment."))); return; }
    if (abaJ === "parcial") { corpo.append(DLG.naoSimulado(L("Julgamento parcial", "Partial Judgment"))); return; }
    if (!cfg) { corpo.append(h("div", { style: { padding: "22px 32px" } }, L("Nos programas 041/042 todas as ferramentas entram no julgamento da câmera.", "In programs 041/042 all tools are included in the camera judgment."))); return; }
    const tb = h("tbody");
    cfg.ferramentas.forEach((f) => {
      const cb = h("input", { type: "checkbox", checked: julg[f.id] });
      cb.addEventListener("change", () => { julg[f.id] = cb.checked; });
      tb.append(h("tr", null, h("td", { style: { width: "150px" } }, h("label", { class: "cx" }, cb, f.id)), h("td", null, nomeFerr(f))));
    });
    corpo.append(h("div", { style: { margin: "0 12px", maxHeight: "400px", overflow: "auto" } }, h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, "CAM1"), h("th", null, L("Ferramenta (marcada = entra no julgamento)", "Tool (checked = included in judgment)")))), tb)));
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
        const y = $(".rolagem", corpo).scrollTop;
        montar();
        $(".rolagem", corpo).scrollTop = y;
      }));
      tb.append(h("tr", null, h("td", { class: "end" }, `${String(byte).padStart(4, "0")}:bit${bit}`), h("td", { style: { width: "380px" } }, cel),
        h("td", null, l ? (l.tempo === "NG" ? L("No estado NG", "On NG Status") : L("No estado OK", "On OK Status")) : "")));
    }
    corpo.append(h("div", { class: "rolagem", style: { height: "332px", overflowY: "scroll", margin: "14px 34px 0 12px", border: "1px solid #464646", scrollbarWidth: "thin" } }, h("table", { class: "tab-cv", style: { border: "0" } }, h("thead", null, h("tr", null, h("th", null, L("Endereço", "Address")), h("th", null, L("Item a transmitir", "Item to Output")), h("th", null, L("Tempo da saída", "Output Timing")))), tb)));
    corpo.append(h("div", { style: { margin: "8px 34px 0 12px", fontSize: "11px", color: "#333", lineHeight: "16px" } }, L("0004:bit0 = Tool Judge Value0 ... 0011:bit7 = Tool Judge Value63 (assembly 100). No EDS da Keyence, o Tool Judge Value6 aponta para o parâmetro errado: deixe o 0004:bit6 livre.", "0004:bit0 = Tool Judge Value0 ... 0011:bit7 = Tool Judge Value63 (assembly 100). In the Keyence EDS, Tool Judge Value6 points to the wrong parameter: leave 0004:bit6 free.")));
  };
  const paginaBytes = () => {
    if (!cfg) {
      const tb = h("tbody");
      est.mapa.forEach((m) => tb.append(h("tr", null, h("td", { class: "end" }, `${String(m.byteInicial).padStart(4, "0")} - ${String(m.byteFinal).padStart(4, "0")}`), h("td", null, m.nome), h("td", null, m.tipoDado))));
      corpo.append(h("div", { style: { margin: "0 12px 8px" } }, L("Nos programas 041/042 a área de bytes é fixa:", "In programs 041/042 the byte area is fixed:")),
        h("div", { style: { margin: "0 34px 0 12px", maxHeight: "380px", overflow: "auto" } }, h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, L("Endereço", "Address")), h("th", null, L("Dado de saída", "Output Data")), h("th", null, L("Formato", "Format")))), tb)));
      return;
    }
    let sel = -1;
    const lista = h("tbody");
    const info = h("span");
    const desenharLista = () => {
      lista.innerHTML = "";
      let pos = cfg.offsetDados || 48;
      bytes.forEach((it, i) => {
        const tam = it.tipo === "var" && it.item === "dataHora" ? 24 : it.tipo === "medido" && it.item === "texto" ? 80 : 4;
        const cb = h("input", { type: "checkbox", checked: it.ativo !== false });
        cb.addEventListener("change", () => { it.ativo = cb.checked; desenharLista(); });
        const tr = h("tr", { class: i === sel ? "sel" : "", style: { cursor: "pointer" } }, h("td", { style: { width: "70px" } }, cb),
          h("td", { class: "end" }, it.ativo === false ? "- - - -" : String(pos).padStart(4, "0")), h("td", null, rotuloByte(it)));
        tr.addEventListener("click", (e) => { if (e.target !== cb) { sel = i; desenharLista(); } });
        lista.append(tr);
        if (it.ativo !== false) pos += tam;
      });
      info.textContent = sel >= 0 && bytes[sel] ? rotuloByte(bytes[sel]) : "";
    };
    desenharLista();
    const mover = (d) => { if (sel < 0 || sel + d < 0 || sel + d >= bytes.length) return; const [x] = bytes.splice(sel, 1); bytes.splice(sel + d, 0, x); sel += d; desenharLista(); };
    const bt = (t, tit, f, w) => h("button", { type: "button", class: "b-claro", title: tit, style: { width: (w || 34) + "px", height: "30px", padding: "0" }, onclick: f }, t);
    const radio = (v, t) => { const r = h("input", { type: "radio", name: "pul", checked: pulada === v }); r.addEventListener("change", () => { pulada = v; }); return h("label", { class: "cx" }, r, t); };
    corpo.append(
      h("div", { style: { display: "flex", gap: "6px", margin: "14px 12px 16px" } },
        bt(L("Selecionar dados", "Select Data"), "", () => dlgSelecionarDados((it) => { bytes.push(it); sel = bytes.length - 1; desenharLista(); }), 132),
        h("span", { style: { flex: "1" } }), bt("▲", L("Subir", "Up"), () => mover(-1)), bt("▼", L("Descer", "Down"), () => mover(1)),
        bt(svg(IC.lixo, 16, 16), L("Excluir", "Delete"), () => { if (sel >= 0) { bytes.splice(sel, 1); sel = -1; desenharLista(); } }), h("span", { style: { width: "22px" } })),
      h("div", { style: { height: "274px", overflowY: "scroll", margin: "0 34px 0 12px", border: "1px solid #464646", background: "#fcfafa", scrollbarWidth: "thin" } }, h("table", { class: "tab-cv", style: { border: "0" } }, h("thead", null, h("tr", null, h("th", null, L("Saída", "Output")), h("th", null, L("Endereço", "Address")), h("th", null, L("Dado de saída", "Output Data")))), lista)),
      h("div", { style: { margin: "8px 22px", height: "18px" } }, L("Selecionado: ", "Select: "), info),
      h("div", { style: { margin: "12px 12px 0", display: "grid", gridTemplateColumns: "270px 1fr", lineHeight: "20px" } }, L("Saída quando a ferramenta é pulada", "Result Output at Skipped Tool"), h("div", { style: { display: "grid" } }, radio("zero", L('Saída "0"', 'Output "0"')), radio("nenhum", L("Nenhuma", "None")))));
  };
  const nav = DLG.navLista(ITENS_SAIDA.map(([id, pt, en]) => ({ id, texto: APP.idioma === "en" ? en : pt })), pagina, (id) => { pagina = id; montar(); },
    h("div", { class: "extra" }, h("button", { type: "button", onclick: () => dlgGlobal("eip") }, "EtherNet/IP"), L("(Ajustes globais)", "(Global Settings)")));
  dlg = DLG.abrir({
    titulo: L("Ajustes de saída", "Output Settings"), largura: 994, altura: 748, y: 10, nav, corpo,
    cab: { h3: "", linhas: [], altura: 130 },
    botoes: [{ texto: "OK", acao: () => {
      emitir("set_saidas", bits);
      if (cfg) {
        emitir("set_saida_bytes", bytes, pulada);
        const mapa = {}; Object.entries(julg).forEach(([id, v]) => { const ex = ferrPorId(id).execucao || {}; mapa[id] = { modo: ex.modo || "sempre", ref: ex.ref, quando: ex.quando, saidaJulg: v }; });
        emitir("set_execucao", mapa);
      }
    } }, { texto: L("Cancelar", "Cancel") }],
  });
  montar();
}

function rotuloByte(it) {
  const VAR = { totalCount: L("Cont total", "Total Count"), okCount: L("Cont OK", "OK Count"), ngCount: L("Cont NG", "NG Count"), progTime: L("Prog. Hora", "Program Time"), interval: L("Interv", "Interval"), dataHora: L("Data e hora", "Date & Time"), execNo: L("Nº de execução", "Execute No.") };
  if (it.tipo === "var") return VAR[it.item] || it.item;
  if (it.tipo === "julg") return it.ferr === "STATUS" ? L("Status Total (julgado)", "Total Status (judged)") : `${it.ferr}: ${L("julgamento", "judgment")}`;
  const f = ferrPorId(it.ferr);
  const d = f ? V.itensDe(f.motor, f.cfg).find((x) => x[0] === it.item) : null;
  return `${it.ferr}: ${d ? (APP.idioma === "en" ? d[2] : d[1]) : it.item}${it.item === "texto" ? L(" (20 caracteres)", " (20 characters)") : ""}`;
}

function dlgItemBit(atual, cb) {
  let item = atual ? atual.item : "STATUS", tempo = atual ? atual.tempo : "NG";
  const opcoes = [["", L("Nenhum", "None")], ["STATUS", L("Status Total", "Total Status")], ...APP.est.ferramentas.map((f) => [f.id, `${f.id}: ${nomeFerr(f)}`])];
  DLG.abrir({
    titulo: L("Ajustes do item de saída", "Output Item Settings"), largura: 520, altura: 250,
    corpo: h("div", { class: "grade-form", style: { gridTemplateColumns: "150px 1fr", marginTop: "14px" } },
      h("label", null, L("Item a transmitir", "Item to Output")), seletor(opcoes, item, (v) => { item = v; }, 290),
      h("label", null, L("Tempo da saída", "Output Timing")), seletor([["NG", L("No estado NG", "On NG Status")], ["OK", L("No estado OK", "On OK Status")]], tempo, (v) => { tempo = v; }, 200)),
    botoes: [{ texto: "OK", acao: () => cb(item ? { item, tempo } : null) }, { texto: L("Cancelar", "Cancel") }],
  });
}

function dlgSelecionarDados(cb) {
  let aba = "medido", ferr = (G_CFG().ferramentas[0] || {}).id, item = null;
  const corpo = h("div");
  const tit = (t, el) => h("div", null, h("div", { class: "caixa-tit" }, t), (() => { el.style.borderTop = "0"; return el; })());
  const montar = () => {
    corpo.innerHTML = "";
    corpo.append(DLG.abas([["medido", L("Valor medido", "Measured Value")], ["julg", L("Valor julgado", "Judged Value")], ["var", L("Variáveis", "Variables")]], aba, (id) => { aba = id; item = null; montar(); }));
    if (aba === "var") {
      const VARS = [["totalCount", L("Cont total", "Total Count")], ["okCount", L("Cont OK", "OK Count")], ["ngCount", L("Cont NG", "NG Count")], ["progTime", L("Prog. Hora (ms)", "Program Time (ms)")], ["interval", L("Interv (ms)", "Interval (ms)")], ["dataHora", L("Data e hora (6 x 2 words)", "Date & Time (6 x 2 words)")], ["execNo", L("Nº de execução", "Execute No.")]];
      corpo.append(tit(L("Variável", "Variable"), listaEscolha(VARS, item, (v) => { item = v; }, 300)));
      return;
    }
    const fs = G_CFG().ferramentas;
    const lf = listaEscolha([...(aba === "julg" ? [["STATUS", L("Status Total", "Total Status")]] : []), ...fs.map((f) => [f.id, `${f.id}: ${nomeFerr(f)}`])], ferr, (v) => { ferr = v; item = null; montar(); }, 300);
    const f = ferrPorId(ferr);
    corpo.append(h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" } }, tit(L("Selecionar ferramenta", "Select Tool"), lf),
      aba === "medido" ? tit(L("Selecionar", "Select"), f ? listaEscolha(V.itensDe(f.motor, f.cfg).map((x) => [x[0], APP.idioma === "en" ? x[2] : x[1]]), item, (v) => { item = v; }, 300) : h("div", { class: "cv-lista", style: { height: "300px" } }))
        : h("div", { style: { paddingTop: "40px" } }, L("Valor julgado: 0 = OK, 1 = NG", "Judged value: 0 = OK, 1 = NG"))));
  };
  montar();
  DLG.abrir({
    titulo: L("Selecionar dados", "Select Data"), largura: 760, altura: 520, corpo,
    botoes: [{ texto: L("Adicionar", "Add"), laranja: true, acao: () => {
      if (aba === "var") { if (!item) return false; cb({ ativo: true, tipo: "var", item }); }
      else if (aba === "julg") { if (!ferr) return false; cb({ ativo: true, tipo: "julg", ferr }); }
      else { if (!ferr || !item) return false; cb({ ativo: true, tipo: "medido", ferr, item }); }
    } }, { texto: L("Fechar", "Close") }],
  });
}
