/* =====================================================================
   TELAS DO CV-X: modo de configuração (Setup, manual 1-5), modo de
   execução (Run, 1-7) e a moldura da edição de ferramenta (1-32)
   ===================================================================== */
"use strict";

const TELA = (() => {
  let chaveLayout = "", chaveThumbs = "", chaveImg = "", ultimoQuando = 0;
  const raiz = () => $("#cvx");

  // ------------------------------------------------------------------
  // Montagem
  // ------------------------------------------------------------------
  function montar() {
    const r = raiz();
    r.innerHTML = "";
    r.append(h("div", { class: "cv-cab", id: "cvCab" }), h("div", { class: "cv-faixa", id: "cvFaixa" }));
    const img = h("div", { class: "cv-img", id: "cvImg" });
    const col = h("div", { class: "cv-imgcol", id: "cvImgCol" }, h("div", { class: "cv-vista", id: "cvVista" }), img, h("div", { class: "cv-rolh" }));
    r.append(col, h("div", { class: "cv-res", id: "cvRes" }));
    APP.visor = new Visor(img);
    APP.visor.aoZoom = (z) => { const t = $("#txtZoom"); if (t) t.textContent = Math.round(z * 100) + "%"; };
    // botões sobre a imagem (tipo de imagem, gráficos ON/OFF, tela cheia, opções)
    const tipo = h("div", { class: "btns-tipo" },
      h("button", { type: "button", class: "cv-ico", title: L("Imagem", "Image"), onclick: () => definirTipo("raw2") }, svg(IC.tipoNormal, 18, 16)),
      h("button", { type: "button", class: "cv-ico", title: L("Imagem filtrada", "Filtered image"), onclick: () => definirTipo("filtrada") }, svg(IC.tipoFiltro, 18, 16)),
      h("button", { type: "button", class: "cv-ico", title: L("Imagem extraída", "Extract image"), onclick: () => definirTipo("extrair") }, svg(IC.tipoCor, 18, 16)));
    const graf = h("div", { class: "btns-graf" },
      h("button", { type: "button", class: "b-laranja", id: "btGrafOn", onclick: () => { APP.vista.graf = true; atualizarImagem(true); } }, svg(IC.graf, 18, 9), h("br"), "ON"),
      h("button", { type: "button", class: "b-escuro", id: "btGrafOff", onclick: () => { APP.vista.graf = false; atualizarImagem(true); } }, svg(IC.graf, 18, 9), h("br"), "OFF"));
    img.append(tipo, graf,
      h("button", { type: "button", class: "cv-ico bt-full", title: L("Tela cheia", "Full screen"), onclick: () => { col.classList.toggle("cheia"); setTimeout(() => APP.visor.ajustar(), 30); } }, svg(IC.tela, 18, 16)),
      h("button", { type: "button", class: "cv-ico bt-eng", title: L("Opções", "Options"), onclick: (e) => menuOpcoesImagem(e.currentTarget) }, svg(IC.eng, 18, 16)));
    chaveLayout = chaveThumbs = chaveImg = "";
  }

  function definirTipo(t) { APP.vista.tipo = t; const s = $("#selTipoImg"); if (s) s.value = t; atualizarImagem(true); }

  function menuOpcoesImagem(ancora) {
    DLG.menu(ancora, [
      { texto: L("Ajustes de perfil...", "Profile Settings..."), acao: dlgPerfil },
      { texto: L("Ajustes de exibição comuns da ferramenta", "Tool Common Display Settings"), desab: true },
    ]);
  }
  function dlgPerfil() {
    const p = APP.vista;
    const sel = h("select", { class: "val", style: { width: "200px" } }, h("option", { value: "off" }, "OFF"), h("option", { value: "h" }, L("Horizontal", "Horizontal")), h("option", { value: "v" }, L("Vertical", "Vertical")));
    sel.value = p.perfil;
    let pos = p.perfilPos;
    DLG.abrir({ titulo: L("Ajustes de perfil", "Profile Settings"), largura: 480, altura: 260,
      corpo: h("div", { class: "grade-form" }, h("label", null, L("Exibir perfil", "Display Profile")), sel, h("label", null, L("Posição de medição", "Meas. Position")), campoValor({ valor: pos, min: 0, max: 639 }, (v) => { pos = v; })),
      botoes: [{ texto: "OK", primario: true, acao: () => { p.perfil = sel.value; p.perfilPos = pos; APP.visor.definirPerfil({ dir: p.perfil, pos }); } }, { texto: L("Cancelar", "Cancel") }] });
  }

  // ------------------------------------------------------------------
  // Render principal
  // ------------------------------------------------------------------
  function render(forcar) {
    const est = APP.est;
    if (!est) return;
    if (!raiz().firstChild) montar();
    const setup = est.modo === "programacao";
    const ed = !!APP.edicao;
    raiz().dataset.modo = est.modo;
    raiz().dataset.ocupado = est.sinais.busy || est.sinais.carregando ? "true" : "false";
    if (!est.ferramentas.some((f) => f.id === APP.ferrSel)) APP.ferrSel = est.ferramentas.length ? est.ferramentas[0].id : null;
    const chave = [est.modo, ed, APP.idioma, est.tipo, est.programa.numero].join("|");
    if (forcar || chave !== chaveLayout) {
      chaveLayout = chave;
      chaveThumbs = ""; chaveImg = "";
      montarCabecalho(setup);
      if (ed) { montarTopoEdicao(); } else montarFaixa(setup);
      montarVista(setup, ed);
      $$(".ed-painel, .ed-topo", raiz()).forEach((x) => x.remove());
      if (ed) {
        $("#cvRes").hidden = true; $("#cvFaixa").hidden = true;
        raiz().append(h("div", { class: "ed-topo", id: "edTopo" }, h("div", { class: "multi" }, h("input", { type: "checkbox", disabled: true }), L("Modo multirregião", "Multi-Region Mode")), h("div", { class: "info", id: "edInfo" }),
          h("div", { class: "lado" }, h("div", { class: "bts" }, h("button", { class: "b-escuro", type: "button", disabled: true }, "123.4"), h("button", { class: "b-escuro", type: "button", onclick: () => DLG.mensagem(L("Ajuste a região na imagem (alças verdes = tamanho, vermelha = ângulo, arrastar dentro = mover). Defina as condições no painel da direita e toque em OK.", "Adjust the region on the image (green handles = size, red = angle, drag inside = move). Set the conditions on the right panel and click OK.")) }, "?")), h("span", null, "1/1"))),
          ED.painel());
        APP.visor.definirEditaveis([]);
        ED.previa();
      } else { $("#cvRes").hidden = false; $("#cvFaixa").hidden = false; montarResultado(setup); }
    }
    atualizarCabecalho(setup);
    if (!ed) { atualizarThumbs(); atualizarResultado(); }
    atualizarImagem(false);
    $("#btGrafOn").className = APP.vista.graf ? "b-laranja" : "b-escuro";
    $("#btGrafOff").className = APP.vista.graf ? "b-escuro" : "b-laranja";
  }

  // ------------------------------------------------------------------
  // Cabeçalho
  // ------------------------------------------------------------------
  function montarCabecalho(setup) {
    const est = APP.est, c = $("#cvCab");
    c.innerHTML = "";
    const prog = h("div", { class: "cv-prog" }, h("span", { class: "num" }, "1"),
      h("button", { type: "button", id: "btProg", onclick: (e) => menuPrograma(e.currentTarget.parentElement) }, h("span", { class: "nome", id: "txtProg" }), h("span", { class: "alterado", id: "txtAlterado" }), h("span", { class: "tri" })));
    const abas = h("div", { class: "cv-abas" },
      h("button", { type: "button", class: "cv-aba sel" }, svg(IC.camera, 18, 9), "1"),
      ...[2, 3, 4].map((n) => h("button", { type: "button", class: "cv-aba", disabled: true, title: L("Cada câmera do simulador é um controlador com o próprio IP (+ Câmera na barra de cima)", "Each simulator camera is a separate controller (+ Camera in the top bar)") }, svg(IC.camera, 18, 9), n)),
      h("button", { type: "button", class: "cv-aba", disabled: true }, svg(IC.camera, 18, 9), "ALL"),
      setup ? null : h("button", { type: "button", class: "cv-aba", disabled: true }, "S00"));
    c.append(prog, abas);
    if (setup) {
      c.append(
        h("button", { type: "button", class: "b-claro cv-salvar", onclick: () => DLG.confirmar(L("Salvar o programa?", "Save the program setting?"), () => emitir("salvar")) }, L("Salvar", "Save")),
        h("button", { type: "button", class: "b-claro cv-editar tri", onclick: (e) => menuEditar(e.currentTarget) }, L("Edit.", "Edit")),
        h("button", { type: "button", class: "b-claro cv-global tri", onclick: (e) => menuGlobal(e.currentTarget) }, "Global"),
        h("button", { type: "button", class: "b-claro cv-erros", id: "btErros", hidden: true, onclick: dlgErros }, h("i"), L("Lista de erros", "Error List")),
        h("div", { class: "cv-tempos" }, h("span", null, L("Prog. Hora", "Prog. Time")), h("span", { class: "v", id: "txtProgHora" }), h("span", null, L("Interv", "Interval")), h("span", { class: "v", id: "txtInterv" })),
        h("div", { class: "cv-menus" },
          botaoMenu(IC.executar, L("Executar", "Execute"), dlgExecucao),
          botaoMenu(IC.saida, L("Saída", "Output"), () => dlgSaida()),
          botaoMenu(IC.utilidade, L("Utilidade", "Utility"), dlgUtilidade)),
        h("button", { type: "button", class: "b-escuro cv-ir-modo", onclick: irParaRun }, L("Ir p/ Modo", "Go to"), h("br"), L("Execução", "Run Mode")),
        h("div", { class: "cv-status", id: "cvStatus" }, h("small", null, L("Status Total", "Total Status")), h("strong", { id: "txtStatus" }, "- -")));
    } else {
      c.append(
        h("div", { class: "cv-run-info" },
          h("span", { class: "v", id: "txtData" }), h("span", null, L("Cont", "Count")), h("span", { class: "v", id: "txtCont" }),
          h("span", { class: "v", id: "txtHora" }), h("span", null, L("Cont NG", "NG Count")), h("span", { class: "v", id: "txtContNg" })),
        h("div", { class: "cv-tempos", style: { left: "548px", width: "132px" } }, h("span", null, L("Prog. Hora", "Prog. Time")), h("span", { class: "v", id: "txtProgHora" }), h("span", null, L("Interv", "Interval")), h("span", { class: "v", id: "txtInterv" })),
        h("div", { class: "cv-menus run" }, botaoMenu(IC.utilidade, L("Utilidade", "Utility"), dlgUtilidade)),
        h("button", { type: "button", class: "b-escuro cv-ir-modo run", onclick: () => emitir("set_modo", "programacao") }, L("Ir p/ Modo", "Go to"), h("br"), L("Config.", "Setup Mode")),
        h("div", { class: "cv-status cv-status-run", id: "cvStatus" }, h("small", null, L("Status Total", "Total Status")), h("strong", { id: "txtStatus" }, "- -")));
    }
  }
  function botaoMenu(ic, texto, acao) {
    return h("button", { type: "button", class: "cv-menu-btn", onclick: acao }, h("span", { class: "ico" }, svg(ic, 30, 30)), texto);
  }
  function irParaRun() {
    if (APP.edicao) { DLG.mensagem(L("Termine a edição da ferramenta (OK ou Cancelar) antes.", "Finish editing the tool (OK or Cancel) first.")); return; }
    APP.continuo = false;
    emitir("set_modo", "execucao");
  }
  function menuEditar(ancora) {
    const f = APP.ferrSel;
    const geral = geralAtivo();
    DLG.menu(ancora, [
      { texto: L("Editar ferramenta", "Edit Tool"), ic: "✎", acao: () => ED.abrir(f), desab: !f },
      { texto: L("Excluir ferramenta", "Delete Tool"), ic: "✕", desab: !geral || !f, acao: () => confirmarExclusao(f) },
      { texto: L("Copiar", "Copy"), desab: !geral || !f, acao: () => { APP.copiaFerr = f; } },
      { texto: L("Colar", "Paste"), desab: !geral || !APP.copiaFerr, acao: () => emitir("ferr_copiar", APP.copiaFerr, null) },
      { sep: true },
      { texto: L("Adicionar CAM", "Add CAM"), desab: true },
      { texto: L("Excluir CAM", "Delete CAM"), desab: true },
    ]);
  }
  function confirmarExclusao(id) { DLG.confirmar(L(`Excluir a ferramenta ${id}?`, `Delete tool ${id}?`), () => emitir("ferr_excluir", id)); }

  function atualizarCabecalho(setup) {
    const est = APP.est, s = est.sinais;
    const tp = $("#txtProg");
    if (tp) tp.textContent = `${L("Conf.", "Set")}${pad3(est.programa.numero)}  ${est.programa.nome}`;
    const ta = $("#txtAlterado"); if (ta) ta.textContent = est.alterado ? "*" : "";
    const ms = (v) => (v === null || v === undefined ? "---.-  ms" : `${Number(v).toFixed(1)}  ms`);
    const ph = $("#txtProgHora"); if (ph) ph.textContent = ms(s.progHoraMs);
    const iv = $("#txtInterv"); if (iv) iv.textContent = ms(s.intervaloMs);
    const u = est.ultimaLeitura;
    const st = $("#cvStatus"), stt = $("#txtStatus");
    if (st) { const r = u ? (u.ok ? "ok" : "ng") : ""; st.dataset.r = r; stt.textContent = r ? r.toUpperCase() : "- -"; }
    if (!setup) {
      const d = u ? new Date(u.quando) : null;
      $("#txtData").textContent = d ? d.toLocaleDateString(APP.idioma === "en" ? "en-US" : "pt-BR") : "--/--/--";
      $("#txtHora").textContent = d ? d.toLocaleTimeString("pt-BR") : "--:--:--";
      $("#txtCont").textContent = s.totalCount;
      $("#txtContNg").textContent = s.contNg;
    }
    const be = $("#btErros"); if (be) be.hidden = !(est.erros && est.erros.length);
  }

  // ------------------------------------------------------------------
  // Faixa de ferramentas
  // ------------------------------------------------------------------
  function montarFaixa(setup) {
    const f = $("#cvFaixa");
    f.innerHTML = "";
    f.className = "cv-faixa" + (setup ? "" : " run");
    if (setup) {
      f.append(
        h("button", { type: "button", class: "cv-setcam", onclick: dlgCamera }, h("span", { class: "vga" }, "VGA"), L("Conf. câmera", "Set Camera")),
        h("button", { type: "button", class: "b-claro cv-addtools", onclick: () => dlgCatalogo() }, svg(IC.addtools, 30, 26), L("Adic. ferram.", "Add Tools")),
        h("button", { type: "button", class: "b-claro cv-posadj", onclick: () => {
          const aj = G_CFG() && G_CFG().ferramentas.find((x) => x.ajuste);
          if (aj) ED.abrir(aj.id); else dlgCatalogo("ajuste");
        } }, L("Ajuste pos.", "Position Adj.")));
    }
    const caixa = h("div", { class: "cv-thumbs-caixa" }, h("div", { class: "cv-thumbs", id: "cvThumbs" }));
    caixa.addEventListener("contextmenu", (e) => { e.preventDefault(); if (setup) menuFaixa({ x: 260, y: 150 }, null); });
    f.append(caixa);
    if (setup) f.append(h("button", { type: "button", class: "b-claro cv-custom", disabled: true, title: L("Só aparece com Menu personalizado configurado", "Displayed only when Custom Menu is set") }, svg(IC.custom, 28, 24), L("Menu pers.", "Custom Menu")));
  }

  function menuFaixa(pos, id) {
    const geral = geralAtivo();
    DLG.menu(pos, [
      { texto: L("Editar", "Edit"), ic: "✎", desab: !id, acao: () => ED.abrir(id) },
      { texto: L("Excluir", "Delete"), ic: "✕", desab: !id || !geral, acao: () => confirmarExclusao(id) },
      { texto: L("Copiar", "Copy"), ic: "⧉", desab: !id || !geral, acao: () => { APP.copiaFerr = id; } },
      { texto: L("Colar", "Paste"), desab: !APP.copiaFerr || !geral, acao: () => emitir("ferr_copiar", APP.copiaFerr, null) },
      { texto: L("Colar com ID da ferramenta", "Paste with Tool ID"), desab: !APP.copiaFerr || !geral, acao: () => tecladoNum({ titulo: "Tool ID", valor: 100, min: 0, max: 999 }, (v) => emitir("ferr_copiar", APP.copiaFerr, v)) },
      { texto: L("Renumerar ID da ferramenta", "Renumber Tool ID"), desab: !id || !geral, acao: () => tecladoNum({ titulo: L("Novo Tool ID", "New Tool ID"), valor: Number(id.slice(1)), min: 0, max: 999 }, (v) => emitir("ferr_renumerar", id, v, (e) => { if (e) DLG.mensagem(e); else APP.ferrSel = "T" + pad3(v); })) },
      { texto: L("Ajustes de grupo", "Group Settings"), desab: true },
      { texto: L("Selecionar vários", "Select Multiple"), desab: true },
      { texto: L("Copiar entre programas", "Copy Across Programs"), desab: true },
    ]);
  }

  function resultadoDe(id) {
    const u = APP.est.ultimaLeitura;
    return u && u.resultados ? u.resultados.find((r) => r.id === id) : null;
  }

  function atualizarThumbs() {
    const est = APP.est, cont = $("#cvThumbs");
    if (!cont) return;
    const u = est.ultimaLeitura;
    const regs = est.configGeral ? est.configGeral.ferramentas.map((f) => [f.id, f.regiao, nomeFerr(f)]) : [];
    const chave = JSON.stringify([est.ferramentas.map((f) => f.id + nomeFerr(f)), regs, u ? [u.quando, u.resultados.map((r) => r.ok + "" + !!r.pulada)] : null, APP.ferrSel, APP.idioma]);
    if (chave === chaveThumbs) return;
    chaveThumbs = chave;
    cont.innerHTML = "";
    if (!est.ferramentas.length) { cont.append(h("div", { class: "cv-thumbs-vazio" }, L("Nenhuma ferramenta. Toque em [Adic. ferram.] para escolher no Catálogo de ferramentas.", "No tool. Click [Add Tools] to choose from the Tool Catalog."))); return; }
    const desc = u ? u.desc : null;
    for (const f of est.ferramentas) {
      const r = resultadoDe(f.id);
      const cv = h("canvas", { width: 196, height: 104 });
      const b = h("button", { type: "button", class: "cv-thumb" + (f.id === APP.ferrSel ? " sel" : "") }, cv,
        h("span", { class: "barra " + (!r ? "" : r.pulada ? "pul" : r.ok ? "ok" : "ng") }), h("span", { class: "txt" }, h("span", { class: "id" }, f.id + " "), nomeFerr(f)));
      b.addEventListener("click", () => { APP.ferrSel = f.id; APP.pagRes = 0; chaveThumbs = ""; render(); });
      b.addEventListener("dblclick", () => { if (est.modo === "programacao") ED.abrir(f.id); });
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); if (est.modo === "programacao") { APP.ferrSel = f.id; const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024; menuFaixa({ x: (e.clientX - rr.left) / esc, y: (e.clientY - rr.top) / esc }, f.id); } });
      let toque = null;
      b.addEventListener("touchstart", () => { toque = setTimeout(() => { if (est.modo === "programacao") { APP.ferrSel = f.id; menuFaixa(b, f.id); } }, 650); }, { passive: true });
      b.addEventListener("touchend", () => clearTimeout(toque));
      cont.append(b);
      // miniatura: recorte da imagem na região da ferramenta
      const cfgF = ferrPorId(f.id);
      if (desc && cfgF) {
        const reg = r && r.regiao ? r.regiao : cfgF.regiao, bx = V.caixa(reg);
        const m = 12;
        IMG.mini(cv, desc, est.configGeral.camera, [Math.max(0, bx[0] - m), Math.max(0, bx[1] - m), Math.min(640, bx[2] + m), Math.min(480, bx[3] + m)]).then(() => {
          const c = cv.getContext("2d"); c.strokeStyle = "#1e78ff"; c.lineWidth = 3; c.strokeRect(6, 6, cv.width - 12, cv.height - 12);
        });
      } else if (desc) {
        IMG.mini(cv, desc, null).then(() => { const c = cv.getContext("2d"); const i = new Image(); i.onload = () => c.drawImage(i, cv.width / 2 - 44, cv.height / 2 - 30, 88, 60); i.src = "data:image/svg+xml;base64," + btoa(icFerr(f.tipo)); });
      } else {
        const c = cv.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height);
      }
    }
    const s = $(".cv-thumb.sel", cont); if (s) s.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // ------------------------------------------------------------------
  // Barra de vista (manual 1-13)
  // ------------------------------------------------------------------
  function montarVista(setup, ed) {
    const v = $("#cvVista");
    v.innerHTML = "";
    if (setup) v.append(h("button", { type: "button", class: "dim" }, "2D"), h("button", { type: "button", class: "dim off", disabled: true }, "3D"));
    if (setup) {
      const fonte = h("select", { id: "selFonteImg" }, h("option", { value: "atual" }, L("Imagem atual", "Current Image")), h("option", { value: "ref" }, L("Imagem de referência", "Reference Image")));
      fonte.value = ed ? APP.edicao.vista === "ref" ? "ref" : "atual" : APP.vista.fonte;
      fonte.addEventListener("change", () => {
        if (APP.edicao) { APP.edicao.vista = fonte.value; ED.previa(); }
        else { APP.vista.fonte = fonte.value; APP.imgSel = null; }
        atualizarImagem(true);
      });
      v.append(h("span", { class: "cv-sel", style: { width: "160px" } }, fonte));
    }
    const tipo = h("select", { id: "selTipoImg" }, h("option", { value: "raw1" }, "Raw 1"), h("option", { value: "raw2" }, "Raw 2"), h("option", { value: "extrair" }, L("Imagem extraída", "Extract Image")), h("option", { value: "filtrada" }, L("Filtrada", "Filtered")));
    tipo.value = APP.vista.tipo;
    tipo.addEventListener("change", () => definirTipo(tipo.value));
    v.append(h("span", { class: "cv-sel", style: { width: "150px" } }, tipo),
      h("button", { type: "button", class: "cv-ico", title: L("Mostrar região de todas as ferramentas", "Show regions of all tools"), onclick: (e) => { APP.vista.todas = !APP.vista.todas; e.currentTarget.classList.toggle("on", APP.vista.todas); atualizarImagem(true); } }, svg(IC.regiaoVer, 18, 16)));
    if (setup) v.append(h("button", { type: "button", class: "cv-ico", title: L("Medir de novo a imagem exibida", "Re-measure the displayed image"), onclick: () => { const d = APP.descExibida; if (d && !APP.edicao) emitir("remedir", d); else if (APP.edicao) ED.previa(); } }, svg(IC.atualizar, 18, 16)));
    v.append(h("span", { style: { width: "8px" } }),
      h("button", { type: "button", class: "cv-ico", title: L("Aproximar", "Zoom in"), onclick: () => APP.visor.zoomPor(1.25) }, svg(IC.zoomMais, 18, 16)),
      h("button", { type: "button", class: "cv-ico", title: L("Afastar", "Zoom out"), onclick: () => APP.visor.zoomPor(0.8) }, svg(IC.zoomMenos, 18, 16)),
      h("button", { type: "button", class: "cv-ico", title: L("Ajustar à tela", "Fit"), onclick: () => APP.visor.ajustar() }, svg(IC.ajustar, 18, 16)),
      h("span", { class: "cv-zoom", id: "txtZoom" }, Math.round(APP.visor.zoom * 100) + "%"));
  }

  // ------------------------------------------------------------------
  // Imagem e gráficos
  // ------------------------------------------------------------------
  function descParaExibir() {
    const est = APP.est;
    if (APP.edicao) { const f = ED.imagemEdicao(); return f ? f.desc : null; }
    if (APP.imgSel) return APP.imgSel.desc;
    if (APP.vista.fonte === "ref" && est.modo === "programacao" && est.configGeral) {
      const f = ferrPorId(APP.ferrSel);
      return est.configGeral.referencias[(f && f.cfg.refImg) ?? 0] || est.configGeral.referencias[0] || null;
    }
    return est.ultimaLeitura ? est.ultimaLeitura.desc : null;
  }

  async function atualizarImagem(forcar) {
    const est = APP.est;
    const desc = descParaExibir();
    APP.descExibida = desc;
    const camera = est.configGeral ? est.configGeral.camera : null;
    const filtro = filtroAtual();
    const k = JSON.stringify([desc, camera, filtro ? [filtro.ferr.cfg, filtro.reg, filtro.binario] : null]);
    const visor = APP.visor;
    if (k !== chaveImg || forcar) {
      chaveImg = k;
      if (!desc) {
        visor.mostrar(null);
        visor.mensagem(est.sinais.carregando ? "" : L("Toque em Exec para capturar a imagem\n(ou mande o TRG1 pelo CLP no modo Execução)", "Click Run to capture an image\n(or send TRG1 from the PLC in Run Mode)"));
      } else {
        const img = await IMG.obter(desc, camera);
        if (k !== chaveImg) return;
        visor.mensagem(img ? "" : L("Imagem não encontrada", "Image not found"));
        visor.mostrar(img, filtro);
      }
    }
    if (APP.edicao) renderEdicaoRegioes();
    else visor.definirGraficos(APP.vista.graf && APP.vista.tipo !== "raw1" ? graficosNormais(desc) : []);
    const u = est.ultimaLeitura;
    if (u && u.quando !== ultimoQuando) { ultimoQuando = u.quando; }
  }

  function filtroAtual() {
    const t = APP.vista.tipo;
    if (t !== "filtrada" && t !== "extrair") return null;
    const f = APP.edicao ? APP.edicao.f : ferrPorId(APP.ferrSel);
    if (!f) return null;
    const reg = APP.edicao ? (APP.edicao.res && APP.edicao.res.regiao) || f.regiao : (resultadoDe(f.id) && resultadoDe(f.id).regiao) || f.regiao;
    return { ferr: f, reg, binario: t };
  }

  function graficosNormais(desc) {
    const est = APP.est, u = est.ultimaLeitura;
    if (!desc) return [];
    const ref = APP.vista.fonte === "ref" && est.modo === "programacao" && !APP.imgSel;
    const lista = [];
    if (est.tipo !== "geral") return u && !ref ? graficosAntigos(u) : [];
    const valeResultado = u && !ref && JSON.stringify(u.desc) === JSON.stringify(desc);
    for (const f of est.configGeral.ferramentas) {
      const r = valeResultado ? u.resultados.find((x) => x.id === f.id) : null;
      const sel = f.id === APP.ferrSel;
      if (!sel && !APP.vista.todas) continue;
      const reg = r && r.regiao ? r.regiao : f.regiao;
      const corReg = !r ? "#1e78ff" : r.pulada ? "#888" : sel ? "#1e78ff" : r.ok ? "#3ccf3c" : "#ff3030";
      lista.push({ t: "regiao", reg, cor: corReg, fino: !sel, rotulo: sel ? "" : f.id });
      if ((f.motor === "padrao" || f.motor === "shapetrax") && sel && ref && f.cfg.padrao) lista.push({ t: "regiao", reg: { tipo: "ret", ...f.cfg.padrao }, cor: "#3ccf3c", tracejado: true });
      if (r && sel && r.graficos) r.graficos.forEach((g) => lista.push({ ...g, okFerr: r.ok }));
    }
    return lista;
  }

  // Gráficos dos programas 041/042 a partir da geometria da cena
  function graficosAntigos(u) {
    const d = u.desc || {}, p = d.pose || {};
    const a = ((p.ang || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), cx = 320 + (p.dx || 0), cy = 240 + (p.dy || 0);
    const P = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
    const rr = (x, y, w, hh) => { const [px, py] = P(x + w / 2, y + hh / 2); return { tipo: "retRot", cx: px, cy: py, w, h: hh, ang: p.ang || 0 }; };
    const sel = APP.ferrSel, lista = [];
    for (const r of u.resultados) {
      let reg = null;
      if (u.desc.cena === "qr") {
        if (r.tipo === "codigo") reg = r.qr === 0 ? rr(-60, -123, 120, 120) : rr(-165 + (r.qr - 1) * 68 - 5, 35, 66, 66);
        else reg = rr(-200, -150, 400, 300);
      } else {
        if (r.tipo === "posicao") reg = rr(-170, -170, 340, 340);
        else if (r.tipo === "diametro") { const [x, y] = P(0, 0); reg = { tipo: "circ", cx: x, cy: y, r: (r.valor || (r.id === "T101" ? 80 : 40)) * 2 }; }
        else { const [x, y] = P(0, 0); reg = { tipo: "anel", cx: x, cy: y, r1: 95, r2: 145 }; }
      }
      if (r.id !== sel && !APP.vista.todas) continue;
      lista.push({ t: "regiao", reg, cor: r.id === sel ? (r.ok ? "#3ccf3c" : "#ff3030") : r.ok ? "#3ccf3c" : "#ff3030", fino: r.id !== sel });
      if (r.id === sel && r.tipo === "posicao" && r.ok && u.desc.cena === "qr") { const [x, y] = P(0, 0); lista.push({ t: "cruz", x, y }); }
    }
    return lista;
  }

  // ------------------------------------------------------------------
  // Edição: imagem e regiões
  // ------------------------------------------------------------------
  function renderEdicaoImagem() { atualizarImagem(false); }
  function renderEdicaoRegioes() {
    const e = APP.edicao;
    if (!e) return;
    const f = e.f, visor = APP.visor;
    const graf = [];
    if (APP.vista.graf && APP.vista.tipo !== "raw1" && e.res && e.res.graficos) e.res.graficos.forEach((g) => graf.push({ ...g, okFerr: e.res.ok }));
    const transf = e.transf && (Math.abs(e.transf.dx) > 0.3 || Math.abs(e.transf.dy) > 0.3 || Math.abs(e.transf.dt) > 0.2);
    if (transf && e.vista !== "ref") {
      graf.unshift({ t: "regiao", reg: e.res.regiao, cor: "#1e78ff" });
      graf.push({ t: "texto", x: 8, y: 470, texto: L("Região corrigida pelo ajuste de posição: edite na imagem de referência", "Region corrected by position adjustment: edit on the reference image"), cor: "#ffd27a", tam: 12 });
      visor.definirEditaveis([]);
      visor.definirGraficos(graf);
      return;
    }
    visor.definirGraficos(graf);
    const eds = [];
    const varr = f.cfg.det && f.cfg.det.varredura;
    if ((f.motor === "padrao" || f.motor === "shapetrax") && f.cfg.padrao) {
      eds.push({ reg: { tipo: "ret", ...f.cfg.padrao }, cor: "#3ccf3c", rotulo: L("Padrão", "Pattern"), aoMudar: (r, fim) => { f.cfg.padrao = { x: r.x, y: r.y, w: r.w, h: r.h }; if (fim) ED.previa(); } });
      eds.push({ reg: f.regiao, cor: "#1e78ff", rotulo: L("Busca", "Search"), aoMudar: (r, fim) => { f.regiao = r; if (fim) ED.previa(); } });
    } else eds.push({ reg: f.regiao, cor: "#1e78ff", seta: f.motor.startsWith("borda") ? varr : null, aoMudar: (r, fim) => { f.regiao = r; if (fim) ED.previa(); else ED.previa(); } });
    visor.definirEditaveis(eds);
  }
  function montarTopoEdicao() { /* o topo da edição é criado em render() */ }

  // ------------------------------------------------------------------
  // Coluna de resultado
  // ------------------------------------------------------------------
  function montarResultado(setup) {
    const r = $("#cvRes");
    r.innerHTML = "";
    r.append(h("div", { class: "cv-res-cab", id: "resCab" }), h("div", { class: "cv-res-tab", id: "resTab" }),
      h("div", { class: "cv-res-nav" }, h("span", { id: "resPag" }, "1/1"), h("span", { class: "pag" }, h("button", { type: "button", class: "b-claro", onclick: () => pagina(-1) }, "◀"), h("button", { type: "button", class: "b-claro", onclick: () => pagina(1) }, "▶"))));
    if (setup) r.append(h("div", { class: "cv-res-edit" }, h("button", { type: "button", class: "b-claro", onclick: () => { if (APP.ferrSel) ED.abrir(APP.ferrSel); } }, L("Editar", "Edit"))));
    const rod = h("div", { class: "cv-rodape" },
      h("button", { type: "button", class: "b-escuro pq", title: L("Faixa de imagens", "Image strip"), onclick: alternarFaixaImg }, svg(IC.faixa, 26, 18)));
    if (setup) rod.append(h("button", { type: "button", class: "b-escuro reg", onclick: dlgRegistrarImagem }, svg(IC.reg, 18, 18), L("Registrar imagem", "Register Image")));
    else rod.append(h("button", { type: "button", class: "b-escuro pq", title: L("Estatística", "Statistics"), onclick: dlgEstatistica }, svg(IC.estat, 26, 18)));
    rod.append(h("button", { type: "button", class: "b-azul cv-run", id: "btRun", onclick: () => { APP.imgSel = null; fecharFaixaImg(); emitir("disparar"); } }, svg(IC.play, 18, 18), L("Exec", "Run")));
    if (setup) rod.append(h("button", { type: "button", class: "b-azul cv-cont" + (APP.continuo ? " on" : ""), id: "btCont", title: L("Captura contínua", "Continuous capture"), onclick: (e) => { APP.continuo = !APP.continuo; e.currentTarget.classList.toggle("on", APP.continuo); } }, svg(IC.continuo, 22, 20)));
    r.append(rod);
  }
  function pagina(d) {
    const lista = APP.est.ferramentas;
    const i = lista.findIndex((f) => f.id === APP.ferrSel);
    const n = lista[(i + d + lista.length) % lista.length];
    if (n) { APP.ferrSel = n.id; chaveThumbs = ""; render(); }
  }

  function atualizarResultado() {
    const est = APP.est, cab = $("#resCab"), tab = $("#resTab");
    if (!cab) return;
    const f = est.ferramentas.find((x) => x.id === APP.ferrSel);
    const lista = est.ferramentas, i = lista.findIndex((x) => x.id === APP.ferrSel);
    $("#resPag").textContent = `${i + 1}/${lista.length || 1}`;
    cab.innerHTML = ""; tab.innerHTML = "";
    if (!f) return;
    const r = resultadoDe(f.id);
    const cfg = ferrPorId(f.id);
    const cat = cfg ? V.CATALOGO[cfg.chave] : null;
    cab.append(h("span", { class: "id" }, f.id), h("span", { class: "ico" }, svg(icFerr(cfg ? cfg.motor : f.tipo, cfg && cfg.chave), 44, 30), r && !r.pulada ? h("span", { class: "sel-ok " + (r.ok ? "ok" : "ng") }, r.ok ? "OK" : "NG") : null),
      h("span", { class: "n1" }, nomeFerr(f)), h("span", { class: "n2" }, cat ? (APP.idioma === "en" ? cat.en : cat.pt) : nomeFerr(f)),
      h("span", { class: "t" }, r && r.tempoMs !== undefined ? `${Number(r.tempoMs).toFixed(1)}ms` : "--------.-ms"));
    if (cfg) {
      const t = h("table", null, h("thead", null, h("tr", null, h("th", null, ""), h("th", null, L("Medido", "Measured")), h("th", null, L("Inferior", "Lower")), h("th", null, L("Superior", "Upper")))));
      const tb = h("tbody");
      if (r && r.pulada) tb.append(h("tr", null, h("td", { colspan: 4 }, L("Não executada (condição de execução)", "Not executed (execute condition)"))));
      if (r && r.erro === "ajuste") tb.append(h("tr", null, h("td", { colspan: 4, class: "ng" }, L("NG: o ajuste de posição falhou", "NG: position adjustment failed"))));
      if (r && r.erro && r.erro !== "ajuste") tb.append(h("tr", null, h("td", { colspan: 4, class: "ng" }, r.erro === "padrao" ? L("Registre a imagem de referência e a região do padrão", "Register the reference image and pattern region") : r.erro)));
      for (const [k, pt, en, dec] of V.itensDe(cfg.motor, cfg.cfg)) {
        const lim = (cfg.cfg.juiz || {})[k] || {};
        const v = r && r.valores ? r.valores[k] : undefined;
        const ng = r && r.itens && r.itens[k] === false;
        if (k === "texto") {
          tb.append(h("tr", null, h("td", null, APP.idioma === "en" ? en : pt), h("td", { colspan: 3, class: "txt" + (ng ? " ng" : "") }, v === undefined ? "--------" : (v || "").replace(/\n/g, " / ") || "--------")));
          if (lim.texto) tb.append(h("tr", null, h("td", null, L("String registrada", "Registered String")), h("td", { colspan: 3, class: "txt" }, lim.texto)));
          continue;
        }
        tb.append(h("tr", null, h("td", null, APP.idioma === "en" ? en : pt), h("td", { class: ng ? "ng" : "" }, v === undefined ? "--------" : fmt(v, dec)), h("td", null, fmt(lim.min, dec)), h("td", null, fmt(lim.max, dec))));
      }
      t.append(tb); tab.append(t);
      return;
    }
    // Programas 041/042
    const linhas = [];
    if (f.tipo === "codigo") {
      linhas.push([L("Dados lidos", "Read Data"), r ? (r.ok ? r.dados : "") : "", r && !r.ok]);
      linhas.push([L("Padrão de ref", "Reference Pattern"), ""]);
      linhas.push([L("Result. do confronto", "Comparison Result"), r ? (r.ok ? "OK" : "NG") : "", r && !r.ok]);
      linhas.push([L("Tx de corr de erro não usada", "Unused Error Correction"), r && r.ok ? r.taxaErro + "%" : "-----"]);
      linhas.push([L("Resol do cód", "Code Resolution"), r && r.ok ? r.resolucao.toFixed(3) : "-----"]);
    } else if (f.tipo === "diametro" || f.tipo === "contagem") {
      const tem = r && r.valor !== null && r.valor !== undefined;
      const lim = (r && r.limites) || (est.config.limites || {})[f.alvo || "furos"] || {};
      const fv = (v) => (f.tipo === "diametro" ? Number(v).toFixed(3) : String(v));
      linhas.push([f.tipo === "diametro" ? L("Diâmetro (mm)", "Diameter (mm)") : L("Contagem", "Count"), r ? (tem ? fv(r.valor) : "-----") : "", r && !r.ok, lim.min !== undefined ? fv(lim.min) : "", lim.max !== undefined ? fv(lim.max) : ""]);
      if (f.tipo === "diametro") linhas.push([L("Centro X / Y", "Center X / Y"), tem ? `${r.centroX.toFixed(3)} / ${r.centroY.toFixed(3)}` : "-----"]);
      else linhas.push([L("Área média (px)", "Average area (px)"), tem ? String(r.areaMedia) : "-----"]);
    } else {
      linhas.push([L("Correlação", "Correlation"), r ? String(r.correlacao) : "", r && !r.ok]);
      linhas.push([L("Posição X", "Position X"), r && r.ok ? r.x.toFixed(3) : "-----"]);
      linhas.push([L("Posição Y", "Position Y"), r && r.ok ? r.y.toFixed(3) : "-----"]);
      linhas.push([L("Ângulo", "Angle"), r && r.ok ? r.angulo.toFixed(2) + "°" : "-----"]);
    }
    tab.append(h("table", null, h("thead", null, h("tr", null, h("th", null, ""), h("th", null, L("Medido", "Measured")), h("th", null, L("Inferior", "Lower")), h("th", null, L("Superior", "Upper")))),
      h("tbody", null, linhas.map(([a, b, ng, lo, up]) => h("tr", null, h("td", null, a), h("td", { class: (ng ? "ng" : "") + (String(b).length > 12 ? " txt" : "") }, b), h("td", null, lo ?? ""), h("td", null, up ?? ""))))));
  }

  // ------------------------------------------------------------------
  // Faixa de imagens (manual 1-19)
  // ------------------------------------------------------------------
  function alternarFaixaImg() {
    if ($("#faixaImg")) return fecharFaixaImg();
    const col = $("#cvImgCol");
    const lista = h("div", { class: "lista" });
    const p = h("div", { class: "cv-faixaimg", id: "faixaImg" },
      h("div", { class: "cab" }, h("span", null, L("Faixa de imagens: toque numa imagem", "Image strip: click an image") + (APP.est.modo === "programacao" ? L(" para medir de novo com os ajustes atuais", " to re-measure with the current settings") : "")),
        h("button", { type: "button", class: "b-claro", style: { height: "18px", fontSize: "10px" }, onclick: () => { APP.imgSel = null; fecharFaixaImg(); render(); } }, L("Voltar à imagem atual", "Back to current image"))), lista);
    col.append(p);
    desenharFaixaImg();
  }
  function fecharFaixaImg() { const p = $("#faixaImg"); if (p) p.remove(); }
  let chaveFaixa = "";
  function desenharFaixaImg() {
    const p = $("#faixaImg");
    if (!p) return;
    const arq = APP.est.arquivo || [];
    const k = JSON.stringify(arq.map((a) => [a.n, a.quando, a.ok])) + (APP.imgSel ? APP.imgSel.quando : "");
    if (k === chaveFaixa) return;
    chaveFaixa = k;
    const lista = $(".lista", p);
    lista.innerHTML = "";
    if (!arq.length) lista.append(h("div", { style: { color: "#aaa", padding: "20px" } }, L("Nenhuma imagem ainda.", "No image yet.")));
    arq.forEach((a) => {
      const cv = h("canvas");
      const b = h("button", { type: "button", class: "item" + (APP.imgSel && APP.imgSel.quando === a.quando ? " sel" : "") }, cv, h("span", { class: a.ok ? "ok" : "ng" }, a.ok ? "OK" : "NG"), h("em", null, String(a.n)));
      b.addEventListener("click", () => {
        APP.imgSel = a;
        chaveFaixa = "";
        if (APP.est.modo === "programacao") emitir("remedir", a.desc);
        render();
        desenharFaixaImg();
      });
      lista.append(b);
      IMG.mini(cv, a.desc, APP.est.configGeral ? APP.est.configGeral.camera : null);
    });
  }

  return { montar, render, renderEdicaoImagem, renderEdicaoRegioes, desenharFaixaImg, atualizarImagem };
})();
