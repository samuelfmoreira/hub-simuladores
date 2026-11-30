/* =====================================================================
   TELAS DO CV-X: modo de configuração (Setup, manual 1-5), modo de
   execução (Run, 1-7) e a moldura da edição de ferramenta (1-32).
   As posições seguem as capturas de tela do manual (1024 x 768).
   ===================================================================== */
"use strict";

const TRA = () => h("span", { class: "tra" }, "--------");

const TELA = (() => {
  let chaveLayout = "", chaveThumbs = "", chaveImg = "", chaveRes = "";
  const raiz = () => $("#cvx");

  // ------------------------------------------------------------------
  // Montagem
  // ------------------------------------------------------------------
  function montar() {
    const r = raiz();
    r.innerHTML = "";
    const img = h("div", { class: "cv-img", id: "cvImg" });
    const col = h("div", { class: "cv-imgcol", id: "cvImgCol" }, h("div", { class: "cv-vista", id: "cvVista" }), img, h("div", { class: "cv-rolv" }), h("div", { class: "cv-rolh" }));
    r.append(h("div", { class: "cv-cab", id: "cvCab" }), h("div", { class: "cv-faixa", id: "cvFaixa" }), h("div", { class: "cv-banda" }), col,
      h("div", { class: "cv-res", id: "cvRes" }), h("div", { class: "cv-rodape", id: "cvRod" }));
    APP.visor = new Visor(img);
    APP.visor.aoZoom = (z) => { const t = $("#txtZoom"); if (t) t.textContent = Math.round(z * 100) + "%"; };
    const bTipo = (id, ic, tit) => h("button", { type: "button", class: "cv-ico", dados: { tipo: id }, title: tit, onclick: () => definirTipo(id) }, svg(ic, 20, 20));
    img.append(
      h("div", { class: "btns-tipo", id: "btsTipo" }, bTipo("raw2", IC.tipoNormal, L("Imagem", "Image")), bTipo("filtrada", IC.tipoFiltro, L("Imagem filtrada", "Filtered image")), bTipo("extrair", IC.tipoCor, L("Imagem extraída", "Extract image"))),
      h("div", { class: "btns-graf" },
        h("button", { type: "button", id: "btGrafOn", onclick: () => { APP.vista.graf = true; atualizarImagem(true); marcarBotoes(); } }, svg(IC.graf, 22, 9), "ON"),
        h("button", { type: "button", id: "btGrafOff", onclick: () => { APP.vista.graf = false; atualizarImagem(true); marcarBotoes(); } }, svg(IC.graf, 22, 9), "OFF")),
      h("button", { type: "button", class: "cv-ico bt-full", title: L("Tela cheia", "Full screen"), onclick: () => { col.classList.toggle("cheia"); setTimeout(() => APP.visor.ajustar(), 30); } }, svg(IC.tela, 20, 20)),
      h("button", { type: "button", class: "cv-ico bt-eng", title: L("Opções", "Options"), onclick: opcoesImagem }, svg(IC.eng, 20, 20)));
    img.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!APP.est || APP.est.modo !== "programacao" || APP.edicao) return;
      const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024;
      menuFaixa({ x: (e.clientX - rr.left) / esc, y: (e.clientY - rr.top) / esc }, APP.ferrSel, true);
    });
    chaveLayout = chaveThumbs = chaveImg = chaveRes = "";
  }

  function definirTipo(t) { APP.vista.tipo = t; const s = $("#selTipoImg"); if (s) s.value = t; atualizarImagem(true); marcarBotoes(); }
  function marcarBotoes() {
    $$("#btsTipo .cv-ico").forEach((b) => b.classList.toggle("on", b.dataset.tipo === APP.vista.tipo || (b.dataset.tipo === "raw2" && APP.vista.tipo === "raw1")));
    const on = $("#btGrafOn"), off = $("#btGrafOff");
    if (on) { on.classList.toggle("on", !!APP.vista.graf); off.classList.toggle("on", !APP.vista.graf); }
  }

  // Engrenagem: Ajustes de perfil / Ajustes de exibição comuns (manual 1-15)
  function opcoesImagem() {
    const ja = $(".opc-img");
    if (ja) { ja.remove(); return; }
    const p = h("div", { class: "opc-img" },
      h("button", { type: "button", onclick: () => { p.remove(); dlgPerfil(); } }, h("span", { class: "q" }, svg(IC.perfil, 24, 24)), L("Ajustes de perfil", "Profile Settings")),
      h("button", { type: "button", disabled: true }, h("span", { class: "q" }, svg(IC.dispComum, 24, 24)), L("Aj. exib. comuns ferram.", "Tool Common Disp. Settings")));
    $("#cvImg").append(p);
    setTimeout(() => { const fora = (e) => { if (!p.contains(e.target)) { p.remove(); document.removeEventListener("pointerdown", fora, true); } }; document.addEventListener("pointerdown", fora, true); }, 0);
  }
  function dlgPerfil() {
    const p = APP.vista;
    let dir = p.perfil, pos = p.perfilPos;
    DLG.abrir({ titulo: L("Ajustes de perfil", "Profile Settings"), largura: 470, altura: 250,
      corpo: h("div", { class: "grade-form" }, h("label", null, L("Exibir perfil", "Display Profile")), seletor([["off", "OFF"], ["h", L("Horizontal", "Horizontal")], ["v", L("Vertical", "Vertical")]], dir, (v) => { dir = v; }, 190),
        h("label", null, L("Posição de medição", "Meas. Position")), campoValor({ valor: pos, min: 0, max: 639, largura: 100 }, (v) => { pos = v; })),
      botoes: [{ texto: "OK", ok: true, acao: () => { p.perfil = dir; p.perfilPos = pos; APP.visor.definirPerfil({ dir, pos }); } }, { texto: L("Cancelar", "Cancel") }] });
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
    raiz().dataset.ed = ed ? "true" : "false";
    raiz().dataset.ocupado = est.sinais.busy || est.sinais.carregando ? "true" : "false";
    if (!est.ferramentas.some((f) => f.id === APP.ferrSel)) APP.ferrSel = est.ferramentas.length ? est.ferramentas[0].id : null;
    const chave = [est.modo, ed, APP.idioma, est.tipo, est.programa.numero, est.ferramentas.length === 0].join("|");
    if (forcar || chave !== chaveLayout) {
      chaveLayout = chave;
      chaveThumbs = ""; chaveImg = ""; chaveRes = "";
      fecharFaixaImg();
      $$(".ed-painel, .ed-topo, .ed-barra", raiz()).forEach((x) => x.remove());
      montarVista(setup, ed);
      montarRodape(setup);
      $("#cvCab").hidden = ed; $("#cvFaixa").hidden = ed; $("#cvRes").hidden = ed;
      if (ed) {
        raiz().append(
          h("div", { class: "ed-barra" }, h("label", null, h("i"), L("Modo multirregião", "Multi-Region Mode"))),
          h("div", { class: "ed-topo", id: "edTopo" }, h("div", { class: "info", id: "edInfo" }), h("div", { class: "divisor" }),
            h("div", { class: "lado" },
              h("div", { class: "bts" }, h("button", { class: "b-escuro", type: "button", disabled: true, style: { color: "#9ab6ff" } }, "123.4"),
                h("button", { class: "b-claro", type: "button", onclick: () => DLG.mensagem(L("Ajuste a região na imagem: alças verdes = tamanho, alça vermelha = ângulo, arrastar por dentro = mover.\nDefina as condições no painel da direita, de cima para baixo, e toque em OK.", "Adjust the region on the image: green handles = size, red handle = angle, drag inside = move.\nSet the conditions on the right panel from top to bottom and click OK.")) }, "?")),
              h("div", { class: "n" }, "1/ 1"),
              h("div", { class: "pag" }, h("button", { class: "b-escuro", type: "button", disabled: true }, "◀"), h("button", { class: "b-escuro", type: "button", disabled: true }, "▶")))),
          ED.painel());
        APP.visor.definirEditaveis([]);
        ED.previa();
      } else {
        montarCabecalho(setup);
        montarFaixa(setup);
        montarResultado(setup);
      }
      marcarBotoes();
    }
    if (!ed) { atualizarCabecalho(setup); atualizarThumbs(); atualizarResultado(); }
    atualizarImagem(false);
  }

  // ------------------------------------------------------------------
  // Cabeçalho
  // ------------------------------------------------------------------
  function montarCabecalho(setup) {
    const c = $("#cvCab");
    c.innerHTML = "";
    const prog = h("div", { class: "cv-prog" }, h("span", { class: "num" }, "1"),
      h("button", { type: "button", id: "btProg", onclick: (e) => menuPrograma(e.currentTarget.parentElement) }, h("span", { id: "txtProg" }), h("span", { class: "alterado", id: "txtAlterado" })));
    const abas = h("div", { class: "cv-abas" }, h("button", { type: "button", class: "cv-aba sel", title: "CAM1" }, svg(IC.camera, 20, 9), "1"),
      setup ? null : h("button", { type: "button", class: "cv-aba", title: L("Tela de operação", "Operation screen") }, "S00"));
    c.append(prog, abas);
    const tempos = h("div", { class: "cv-tempos" }, h("span", { class: "r" }, L("Prog. Hora", "Prog. Time")), h("span", { class: "v", id: "txtProgHora" }), h("span", { class: "r" }, L("Interv", "Interval")), h("span", { class: "v", id: "txtInterv" }));
    const status = h("div", { class: "cv-status", id: "cvStatus", dados: { r: "" } }, h("small", null, L("Status Total", "Total Status")), h("strong", { id: "txtStatus" }, "- -"));
    if (setup) {
      c.append(
        h("button", { type: "button", class: "b-claro cv-salvar", onclick: () => DLG.confirmar(L("Salvar o programa?", "Save the program setting?"), () => emitir("salvar")) }, L("Salvar", "Save")),
        h("div", { class: "cv-edglob" },
          h("button", { type: "button", class: "b-claro cv-editar", onclick: (e) => menuEditar(e.currentTarget) }, L("Edit", "Edit")),
          h("button", { type: "button", class: "b-claro cv-global", onclick: (e) => menuGlobal(e.currentTarget) }, "Global")),
        h("button", { type: "button", class: "b-claro cv-erros", id: "btErros", hidden: true, onclick: dlgErros }, h("i"), L("Lista de erros", "Error List")),
        tempos, h("div", { class: "cv-sep", style: { left: "656px" } }),
        h("div", { class: "cv-menus" }, botaoMenu(IC.executar, L("Executar", "Execute"), dlgExecucao), botaoMenu(IC.saida, L("Saída", "Output"), () => dlgSaida()), botaoMenu(IC.utilidade, L("Utilidade", "Utility"), dlgUtilidade)),
        h("div", { class: "cv-sep", style: { left: "855px" } }),
        h("button", { type: "button", class: "b-escuro cv-ir-modo", onclick: irParaRun }, L("Ir p/ modo", "Go to"), h("br"), L("Execução", "Run Mode")),
        status);
    } else {
      c.append(
        h("div", { class: "cv-run-info" },
          h("span", { id: "txtData" }), h("span", null, L("Cont", "Count")), h("span", { id: "txtCont" }),
          h("span", { id: "txtHora" }), h("span", null, L("Cont NG", "NG Count")), h("span", { id: "txtContNg" })),
        tempos, h("div", { class: "cv-sep", style: { left: "786px" } }),
        h("div", { class: "cv-menus" }, botaoMenu(IC.utilidade, L("Utilidade", "Utility"), dlgUtilidade)),
        h("div", { class: "cv-sep", style: { left: "855px" } }),
        h("button", { type: "button", class: "b-escuro cv-ir-modo", onclick: () => emitir("set_modo", "programacao") }, L("Ir p/ modo", "Go to"), h("br"), L("Config.", "Setup Mode")),
        status);
    }
  }
  function botaoMenu(ic, texto, acao) {
    return h("button", { type: "button", class: "cv-menu-btn", onclick: acao }, h("span", { class: "ico" }, svg(ic, 34, 34)), h("span", { class: "rot" }, texto));
  }
  function irParaRun() {
    APP.continuo = false;
    if (APP.est.alterado) {
      DLG.abrir({ titulo: L("Confirmação", "Confirmation"), largura: 470, altura: 190,
        corpo: h("div", { style: { fontSize: "13px", lineHeight: "1.7" } }, L("O programa foi alterado. Salvar antes de ir para o modo de execução?", "The program setting has been changed. Save before going to Run Mode?")),
        botoes: [{ texto: L("Salvar", "Save"), ok: true, acao: () => { emitir("salvar"); emitir("set_modo", "execucao"); } }, { texto: L("Não salvar", "Don't Save"), acao: () => emitir("set_modo", "execucao") }, { texto: L("Cancelar", "Cancel") }] });
      return;
    }
    emitir("set_modo", "execucao");
  }
  function menuEditar(ancora) {
    const f = APP.ferrSel, geral = geralAtivo();
    DLG.menu(ancora, [
      { texto: L("Editar ferramenta", "Edit Tool"), ic: IC.lapis, acao: () => ED.abrir(f), desab: !f },
      { texto: L("Excluir ferramenta", "Delete Tool"), ic: IC.lixo, desab: !geral || !f, acao: () => confirmarExclusao(f) },
      { texto: L("Copiar", "Copy"), ic: IC.copiar, desab: !geral || !f, acao: () => { APP.copiaFerr = f; } },
      { texto: L("Colar", "Paste"), ic: IC.colar, desab: !geral || !APP.copiaFerr, acao: () => emitir("ferr_copiar", APP.copiaFerr, null) },
      { texto: L("Adicionar CAM", "Add CAM"), desab: true },
      { texto: L("Excluir CAM 1", "Delete CAM 1"), desab: true },
    ]);
  }
  function confirmarExclusao(id) { DLG.confirmar(L(`Excluir a ferramenta ${id}?`, `Delete tool ${id}?`), () => emitir("ferr_excluir", id)); }

  const MESES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const d2 = (n) => String(n).padStart(2, "0");
  function dataCv(d) {
    if (!d) return "--/--/--";
    return APP.idioma === "en" ? `${MESES[d.getMonth()]}/${d2(d.getDate())}/${d2(d.getFullYear() % 100)}` : `${d2(d.getDate())}/${d2(d.getMonth() + 1)}/${d2(d.getFullYear() % 100)}`;
  }
  const horaCv = (d) => (d ? `${d2(d.getHours())}:${d2(d.getMinutes())}:${d2(d.getSeconds())}` : "--:--:--");

  function atualizarCabecalho(setup) {
    const est = APP.est, s = est.sinais;
    const tp = $("#txtProg");
    if (tp) tp.textContent = `${L("Conf.", "Set")}${pad3(est.programa.numero)}  ${est.programa.nome}`;
    const ta = $("#txtAlterado"); if (ta) ta.textContent = est.alterado ? " *" : "";
    const ms = (v) => (v === null || v === undefined ? "ms" : `${Number(v).toFixed(1).replace(".", ". ")} ms`);
    const ph = $("#txtProgHora"); if (ph) ph.textContent = ms(s.progHoraMs);
    const iv = $("#txtInterv"); if (iv) iv.textContent = ms(s.intervaloMs);
    const u = est.ultimaLeitura;
    const st = $("#cvStatus"), stt = $("#txtStatus");
    if (st) { const r = u ? (u.ok ? "ok" : "ng") : ""; st.dataset.r = r; stt.textContent = r ? r.toUpperCase() : "- -"; }
    if (!setup) {
      const d = u ? new Date(u.quando) : null;
      $("#txtData").textContent = dataCv(d);
      $("#txtHora").textContent = horaCv(d);
      $("#txtCont").textContent = s.totalCount;
      $("#txtContNg").textContent = s.contNg;
    }
    const be = $("#btErros"); if (be) be.hidden = !(est.erros && est.erros.length);
  }

  // ------------------------------------------------------------------
  // Faixa de ferramentas
  // ------------------------------------------------------------------
  const FORMA_CAM = '<svg class="forma" viewBox="0 0 79 78"><defs><linearGradient id="gsc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e2e2e2"/><stop offset="1" stop-color="#bdbdbd"/></linearGradient></defs><path d="M5.500 .500h59l5 5v17l9 16.500-9 16.500v17l-5 5h-59a5 5 0 0 1-5-5v-67a5 5 0 0 1 5-5z" fill="url(#gsc)" stroke="#080404"/></svg>'.replace(/\.500/g, ".5");
  function montarFaixa(setup) {
    const f = $("#cvFaixa");
    f.innerHTML = "";
    f.className = "cv-faixa" + (setup ? "" : " run");
    const painel = h("div", { class: "cv-painel" });
    const caixa = h("div", { class: "cv-thumbs-caixa" }, h("div", { class: "cv-thumbs", id: "cvThumbs" }));
    caixa.addEventListener("contextmenu", (e) => { e.preventDefault(); if (setup) { const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024; menuFaixa({ x: (e.clientX - rr.left) / esc, y: (e.clientY - rr.top) / esc }, null); } });
    const rol = h("div", { class: "cv-rol" }, h("i", { class: "e" }), h("i", { class: "d" }));
    if (setup) {
      const sc = h("button", { type: "button", class: "cv-setcam", onclick: dlgCamera });
      sc.innerHTML = FORMA_CAM;
      sc.append(h("span", { class: "cont" }, h("span", { class: "vga" }, "VGA"), L("Aj. câmera", "Set Camera")));
      painel.append(
        h("button", { type: "button", class: "b-claro cv-addtools", onclick: () => dlgCatalogo() }, svg(IC.addtools, 36, 30), L("Adic. ferram.", "Add Tools")),
        h("button", { type: "button", class: "b-claro cv-posadj", onclick: () => {
          const aj = G_CFG() && G_CFG().ferramentas.find((x) => x.ajuste);
          if (aj) ED.abrir(aj.id); else dlgCatalogo("ajuste");
        } }, L("Ajuste pos.", "Position Adj.")),
        caixa, rol, h("button", { type: "button", class: "b-escuro cv-exp", title: L("Expandir a faixa de ferramentas", "Expand toolbar"), disabled: true }, svg(IC.expandir, 16, 16)));
      f.append(sc, painel, h("button", { type: "button", class: "b-claro cv-custom", disabled: true, title: L("Só fica ativo com um Menu personalizado configurado", "Enabled only when a Custom Menu is set") }, svg(IC.custom, 34, 28), h("span", { style: { whiteSpace: "pre-line" } }, L("Menu\npersonaliz.", "Custom\nMenu"))));
    } else { painel.append(caixa, rol); f.append(painel); }
  }

  function menuFaixa(pos, id, naImagem) {
    const geral = geralAtivo();
    DLG.menu(pos, [
      naImagem ? { texto: L("Desfazer edição da região", "Undo editing of the region"), desab: true } : null,
      { texto: L("Editar", "Edit"), ic: IC.lapis, desab: !id, acao: () => ED.abrir(id) },
      { texto: L("Excluir", "Delete"), ic: IC.lixo, desab: !id || !geral, acao: () => confirmarExclusao(id) },
      { texto: L("Copiar", "Copy"), ic: IC.copiar, desab: !id || !geral, acao: () => { APP.copiaFerr = id; } },
      { texto: L("Colar", "Paste"), ic: IC.colar, desab: !APP.copiaFerr || !geral, acao: () => emitir("ferr_copiar", APP.copiaFerr, null) },
      { texto: L("Colar com ID da ferramenta", "Paste with Tool ID"), desab: !APP.copiaFerr || !geral, acao: () => tecladoNum({ titulo: "Tool ID", valor: 100, min: 0, max: 999 }, (v) => emitir("ferr_copiar", APP.copiaFerr, v)) },
      naImagem ? { texto: L("Registro de imagem", "Image Registration"), acao: dlgRegistrarImagem } : null,
      { texto: L("Renumerar ID da ferramenta", "Renumber Tool ID"), desab: !id || !geral, acao: () => tecladoNum({ titulo: L("Renumerar ID da ferramenta", "Renumber Tool ID"), valor: Number(id.slice(1)), min: 0, max: 999 }, (v) => emitir("ferr_renumerar", id, v, (e) => { if (e) DLG.mensagem(e); else APP.ferrSel = "T" + pad3(v); })) },
      { texto: L("Ajustes de grupo", "Group Settings"), desab: true },
      { texto: L("Selecionar vários", "Select Multiple"), desab: true },
      { texto: L("Copiar entre programas", "Copy Across Programs"), ic: IC.copiar, desab: true },
      { texto: L("Colar entre programas", "Paste Across Programs"), ic: IC.colar, desab: true },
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
    const chave = JSON.stringify([est.ferramentas.map((f) => f.id + nomeFerr(f)), regs, u ? [u.quando, u.resultados.map((r) => r.ok + "" + !!r.pulada)] : null, APP.ferrSel, APP.idioma, est.modo]);
    if (chave === chaveThumbs) return;
    chaveThumbs = chave;
    const rolagem = cont.scrollLeft;
    cont.innerHTML = "";
    const desc = u ? u.desc : null;
    for (const f of est.ferramentas) {
      const r = resultadoDe(f.id);
      const cv = h("canvas", { width: 172, height: 124 });
      const b = h("button", { type: "button", class: "cv-thumb" + (f.id === APP.ferrSel ? " sel" : ""), title: `${f.id} ${nomeFerr(f)}` }, cv,
        h("span", { class: "barra " + (!r ? "" : r.pulada ? "pul" : r.ok ? "ok" : "ng") }), h("span", { class: "txt" }, nomeFerr(f)));
      b.addEventListener("click", () => { APP.ferrSel = f.id; chaveThumbs = ""; chaveRes = ""; render(); });
      b.addEventListener("dblclick", () => { if (est.modo === "programacao") ED.abrir(f.id); });
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); if (est.modo === "programacao") { APP.ferrSel = f.id; chaveThumbs = ""; render(); const rr = raiz().getBoundingClientRect(), esc = rr.width / 1024; menuFaixa({ x: (e.clientX - rr.left) / esc, y: (e.clientY - rr.top) / esc }, f.id); } });
      let toque = null;
      b.addEventListener("touchstart", () => { toque = setTimeout(() => { if (est.modo === "programacao") { APP.ferrSel = f.id; menuFaixa(b, f.id); } }, 650); }, { passive: true });
      b.addEventListener("touchend", () => clearTimeout(toque));
      b.addEventListener("touchmove", () => clearTimeout(toque), { passive: true });
      cont.append(b);
      const cfgF = ferrPorId(f.id);
      const c = cv.getContext("2d");
      c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height);
      if (desc) {
        // miniatura da imagem inteira com a região da ferramenta, como no CV-X
        IMG.obter(desc, est.configGeral ? est.configGeral.camera : null).then((img) => {
          if (!img) return;
          const tmp = document.createElement("canvas");
          IMG.paraCanvas(img, tmp);
          const esc = Math.min(cv.width / 640, cv.height / 480), ox = (cv.width - 640 * esc) / 2, oy = (cv.height - 480 * esc) / 2;
          c.drawImage(tmp, ox, oy, 640 * esc, 480 * esc);
          const reg = cfgF ? (r && r.regiao ? r.regiao : cfgF.regiao) : null;
          if (reg) {
            c.save(); c.translate(ox, oy); c.scale(esc, esc);
            c.strokeStyle = "#1e78ff"; c.lineWidth = 2 / esc;
            c.stroke(new Path2D(caminhoRegiao(reg)), "evenodd");
            c.restore();
          }
        });
      } else if (cfgF) {
        const esc = Math.min(cv.width / 640, cv.height / 480), ox = (cv.width - 640 * esc) / 2, oy = (cv.height - 480 * esc) / 2;
        c.save(); c.translate(ox, oy); c.scale(esc, esc); c.strokeStyle = "#1e78ff"; c.lineWidth = 2 / esc; c.stroke(new Path2D(caminhoRegiao(cfgF.regiao))); c.restore();
      }
    }
    cont.scrollLeft = rolagem;
    const s = $(".cv-thumb.sel", cont); if (s) s.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // ------------------------------------------------------------------
  // Barra de vista (manual 1-13)
  // ------------------------------------------------------------------
  function montarVista(setup, ed) {
    const v = $("#cvVista");
    v.innerHTML = "";
    const ic = (icone, tit, acao, extra) => h("button", { type: "button", class: "cv-ico" + (extra || ""), title: tit, onclick: acao }, svg(icone, 20, 18));
    if (setup) {
      const fonte = h("select", { id: "selFonteImg" }, h("option", { value: "atual" }, L("Imagem atual", "Current Image")), h("option", { value: "ref" }, L("Imagem de refer.", "Reference Image")));
      fonte.value = ed ? (APP.edicao.vista === "ref" ? "ref" : "atual") : APP.vista.fonte;
      fonte.addEventListener("change", () => {
        if (APP.edicao) { APP.edicao.vista = fonte.value; ED.previa(); }
        else { APP.vista.fonte = fonte.value; APP.imgSel = null; }
        atualizarImagem(true);
      });
      v.append(h("span", { class: "cv-sel", style: { width: "155px" } }, fonte));
    } else v.style.paddingLeft = "10px";
    if (setup) v.style.paddingLeft = "6px";
    const tipo = h("select", { id: "selTipoImg" }, h("option", { value: "raw1" }, "Raw 1"), h("option", { value: "raw2" }, "Raw 2"), h("option", { value: "extrair" }, L("Imagem extraída", "Extract Image")), h("option", { value: "filtrada" }, L("Filtrada", "Filtered")));
    tipo.value = APP.vista.tipo;
    tipo.addEventListener("change", () => definirTipo(tipo.value));
    v.append(h("span", { class: "cv-sel", style: { width: "155px" } }, tipo),
      h("span", { style: { width: "2px" } }),
      ic(IC.regiaoVer, L("Mostrar a região de todas as ferramentas", "Show the regions of all tools"), (e) => { APP.vista.todas = !APP.vista.todas; e.currentTarget.classList.toggle("on", APP.vista.todas); atualizarImagem(true); }, APP.vista.todas ? " on" : ""));
    if (setup) v.append(h("span", { class: "cv-vsep" }), ic(IC.atualizar, L("Medir de novo a imagem exibida", "Re-measure the displayed image"), () => { const d = APP.descExibida; if (APP.edicao) ED.previa(); else if (d) emitir("remedir", d); }));
    v.append(h("span", { class: "cv-vsep" }),
      ic(IC.zoomMais, L("Aproximar", "Zoom in"), () => APP.visor.zoomPor(1.25)),
      ic(IC.zoomMenos, L("Afastar", "Zoom out"), () => APP.visor.zoomPor(0.8)),
      ic(IC.ajustar, L("Tamanho original", "Original size"), () => APP.visor.ajustar()),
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
        visor.mensagem(est.sinais.carregando ? "" : est.modo === "programacao"
          ? L("Toque em Exec para capturar a imagem", "Click Run to capture an image")
          : L("Aguardando o trigger (TRG1 do CLP ou botão Exec)", "Waiting for trigger (TRG1 from the PLC or Run button)"));
      } else {
        const img = await IMG.obter(desc, camera);
        if (k !== chaveImg) return;
        visor.mensagem(img ? "" : L("Imagem não encontrada", "Image not found"));
        visor.mostrar(img, filtro);
      }
    }
    if (APP.edicao) renderEdicaoRegioes();
    else visor.definirGraficos(APP.vista.graf && APP.vista.tipo !== "raw1" ? graficosNormais(desc) : []);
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
    const ref = APP.vista.fonte === "ref" && est.modo === "programacao" && !APP.imgSel;
    const lista = [];
    if (est.tipo !== "geral") return desc && u && !ref ? graficosAntigos(u) : [];
    const valeResultado = desc && u && !ref && JSON.stringify(u.desc) === JSON.stringify(desc);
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
      if (d.cena === "qr") {
        if (r.tipo === "codigo") reg = r.qr === 0 ? rr(-60, -123, 120, 120) : rr(-165 + (r.qr - 1) * 68 - 5, 35, 66, 66);
        else reg = rr(-200, -150, 400, 300);
      } else if (r.tipo === "posicao") reg = rr(-170, -170, 340, 340);
      else if (r.tipo === "diametro") { const [x, y] = P(0, 0); reg = { tipo: "circ", cx: x, cy: y, r: (r.valor || (r.id === "T101" ? 80 : 40)) * 2 }; }
      else { const [x, y] = P(0, 0); reg = { tipo: "anel", cx: x, cy: y, r1: 95, r2: 145 }; }
      if (r.id !== sel && !APP.vista.todas) continue;
      lista.push({ t: "regiao", reg, cor: r.id === sel ? "#1e78ff" : r.ok ? "#3ccf3c" : "#ff3030", fino: r.id !== sel });
      if (r.id === sel && r.tipo === "posicao" && r.ok) { const [x, y] = P(0, 0); lista.push({ t: "cruz", x, y }); }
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
      eds.push({ reg: f.regiao, cor: "#1e78ff", rotulo: L("Busca", "Search"), aoMudar: (r, fim) => { f.regiao = r; if (fim) ED.previa(); } });
      eds.push({ reg: { tipo: "ret", ...f.cfg.padrao }, cor: "#00e000", rotulo: L("Padrão", "Pattern"), aoMudar: (r, fim) => { f.cfg.padrao = { x: r.x, y: r.y, w: r.w, h: r.h }; if (fim) ED.previa(); } });
    } else eds.push({ reg: f.regiao, cor: "#1e78ff", seta: f.motor.startsWith("borda") ? varr : null, aoMudar: (r) => { f.regiao = r; ED.previa(); } });
    visor.definirEditaveis(eds);
  }

  // ------------------------------------------------------------------
  // Coluna de resultado
  // ------------------------------------------------------------------
  function montarResultado(setup) {
    const r = $("#cvRes");
    r.innerHTML = "";
    if (setup && !APP.est.ferramentas.length) {
      // sem ferramentas: "Creation Guide" do CV-X
      const p = (n, t, s) => h("div", { class: "p" }, h("b", null, n), h("div", null, t, h("small", null, "→ " + s)));
      r.append(h("div", { class: "cv-guia" }, h("h3", null, L("Guia de criação", "Creation Guide")),
        p("1", L("Para capturar o objeto", "To capture the object"), L('Toque no botão "Exec", embaixo à direita.', 'Press the "Run" button on the lower right.')),
        p("2", L("Para ajustar o obturador", "To adjust the shutter speed"), L('Toque no botão "Aj. câmera".', 'Press the "Set Camera" button.')),
        p("3", L("Para inspecionar o objeto", "To inspect the object"), L('Toque no botão "Adic. ferram.".', 'Press the "Add Tools" button.'))));
      return;
    }
    r.append(h("div", { class: "cv-res-cab", id: "resCab" }), h("div", { class: "cv-res-linha", id: "resLinha" }), h("div", { class: "cv-res-tab", id: "resTab" }),
      h("div", { class: "cv-res-nav" }, h("span", { class: "n", id: "resPag" }, "1/1"), h("span", { class: "pag" }, h("button", { type: "button", class: "b-claro", onclick: () => pagina(-1) }, "◀"), h("button", { type: "button", class: "b-claro", onclick: () => pagina(1) }, "▶"))));
    if (setup) r.append(h("div", { class: "cv-res-edit" }, h("button", { type: "button", class: "b-escuro", onclick: () => { if (APP.ferrSel) ED.abrir(APP.ferrSel); } }, L("Editar", "Edit"))));
    else r.append(h("div", { class: "cv-res-fim" }));
  }
  function montarRodape(setup) {
    const rod = $("#cvRod");
    rod.innerHTML = "";
    rod.append(h("button", { type: "button", class: "b-escuro pq", id: "btFaixaImg", title: L("Faixa de imagens", "Image strip"), onclick: alternarFaixaImg }, svg(IC.faixa, 24, 14)));
    if (setup) rod.append(h("button", { type: "button", class: "b-escuro reg", onclick: dlgRegistrarImagem }, svg(IC.reg, 20, 18), L("Registrar imagem", "Register Image")));
    else rod.append(h("button", { type: "button", class: "b-escuro pq b", title: L("Estatística", "Statistics"), onclick: dlgEstatistica }, svg(IC.estat, 20, 16)));
    rod.append(h("button", { type: "button", class: "b-azul cv-run", id: "btRun", onclick: () => { APP.imgSel = null; if (APP.edicao) APP.edicao.vista = "atual"; const s = $("#selFonteImg"); if (s && APP.edicao) s.value = "atual"; emitir("disparar"); } }, svg(IC.play, 16, 14), L("Exec", "Run")));
    if (setup) rod.append(h("button", { type: "button", class: "b-azul cv-cont" + (APP.continuo ? " on" : ""), id: "btCont", title: L("Captura contínua", "Continuous capture"), onclick: (e) => { APP.continuo = !APP.continuo; e.currentTarget.classList.toggle("on", APP.continuo); if (APP.continuo) emitir("disparar"); } }, svg(IC.continuo, 24, 20)));
  }
  function pagina(d) {
    const lista = APP.est.ferramentas;
    if (!lista.length) return;
    const i = lista.findIndex((f) => f.id === APP.ferrSel);
    const n = lista[(i + d + lista.length) % lista.length];
    if (n) { APP.ferrSel = n.id; chaveThumbs = ""; chaveRes = ""; render(); }
  }

  function atualizarResultado() {
    const est = APP.est, cab = $("#resCab"), tab = $("#resTab");
    if (!cab) return;
    const f = est.ferramentas.find((x) => x.id === APP.ferrSel);
    const u = est.ultimaLeitura;
    const k = JSON.stringify([APP.ferrSel, u ? u.quando : 0, APP.idioma, f && ferrPorId(f.id) ? ferrPorId(f.id).cfg.juiz : est.config.limites, f ? nomeFerr(f) : ""]);
    if (k === chaveRes) return;
    chaveRes = k;
    const lista = est.ferramentas, i = lista.findIndex((x) => x.id === APP.ferrSel);
    $("#resPag").textContent = `${i + 1}/${lista.length || 1}`;
    const rolagem = tab.scrollTop;
    cab.innerHTML = ""; tab.innerHTML = "";
    if (!f) return;
    const r = resultadoDe(f.id);
    const cfg = ferrPorId(f.id);
    const cat = cfg ? V.CATALOGO[cfg.chave] : null;
    $("#resLinha").className = "cv-res-linha" + (r && !r.pulada ? (r.ok ? " ok" : " ng") : "");
    const tempo = r && r.tempoMs !== undefined && !r.pulada ? `${Number(r.tempoMs).toFixed(1).replace(".", ". ")}ms` : "- - - - - - - - . - ms";
    cab.append(h("span", { class: "id" }, f.id), h("span", { class: "ico" }, svg(icFerr(cfg ? cfg.motor : f.tipo, cfg && cfg.chave), 52, 36), r && !r.pulada ? h("span", { class: "sel-ok " + (r.ok ? "ok" : "ng") }, r.ok ? "OK" : "NG") : null),
      h("span", { class: "n1" }, nomeFerr(f)), h("span", { class: "n2" }, cat ? (APP.idioma === "en" ? cat.en : cat.pt) : nomeFerr(f)), h("span", { class: "t" }, tempo));
    const thead = h("thead", null, h("tr", null, h("th", null, ""), h("th", null, L("Medido", "Measured")), h("th", null, L("Inferior", "Lower")), h("th", null, L("Superior", "Upper"))));
    const tb = h("tbody");
    const tr = (a, b, lo, up, ng) => tb.append(h("tr", { class: ng ? "ng" : "" }, h("td", null, a), h("td", null, b), h("td", null, lo ?? ""), h("td", null, up ?? "")));
    const trTxt = (a, b, ng) => tb.append(h("tr", { class: ng ? "ng" : "" }, h("td", null, a), h("td", { colspan: 3, class: "txt" }, b)));
    const tr1 = (t, ng) => tb.append(h("tr", { class: ng ? "ng" : "" }, h("td", { colspan: 4, class: "txt" }, t)));
    const lim = (v, dec) => (v === null || v === undefined ? TRA() : fmt(v, dec));
    if (cfg) {
      if (r && r.pulada) tr1(L("Não executada (condição de execução)", "Not executed (execute condition)"));
      if (r && r.erro === "ajuste") tr1(L("NG: o ajuste de posição falhou", "NG: position adjustment failed"), true);
      if (r && r.erro && r.erro !== "ajuste") tr1(r.erro === "padrao" ? L("Registre a imagem de referência e a região do padrão", "Register the reference image and the pattern region") : r.erro, true);
      for (const [key, pt, en, dec] of V.itensDe(cfg.motor, cfg.cfg)) {
        const l = (cfg.cfg.juiz || {})[key] || {};
        const v = r && r.valores ? r.valores[key] : undefined;
        const ng = !!(r && r.itens && r.itens[key] === false);
        const nome = APP.idioma === "en" ? en : pt;
        if (key === "texto") {
          trTxt(nome, v === undefined ? TRA() : (v || "").replace(/\n/g, " / ") || "--------", ng);
          if (l.texto) trTxt(L("String registrada", "Registered String"), l.texto);
          continue;
        }
        tr(nome, v === undefined ? TRA() : fmt(v, dec), lim(l.min, dec), lim(l.max, dec), ng);
      }
    } else if (f.tipo === "codigo") {
      trTxt(L("Dados lidos", "Read Data"), r ? (r.ok ? r.dados : "") : "", r && !r.ok);
      tr(L("Result. do confronto", "Comparison Result"), r ? (r.ok ? "OK" : "NG") : "", "", "", r && !r.ok);
      tr(L("Tx corr. erro não usada", "Unused Error Correction"), r && r.ok ? r.taxaErro + "%" : "-----");
      tr(L("Resol. do cód", "Code Resolution"), r && r.ok ? r.resolucao.toFixed(3) : "-----");
    } else if (f.tipo === "diametro" || f.tipo === "contagem") {
      const tem = r && r.valor !== null && r.valor !== undefined;
      const l = (r && r.limites) || (est.config.limites || {})[f.alvo || "furos"] || {};
      const fv = (v) => (f.tipo === "diametro" ? Number(v).toFixed(3) : String(v));
      tr(f.tipo === "diametro" ? L("Diâmetro (mm)", "Diameter (mm)") : L("Contagem", "Count"), r ? (tem ? fv(r.valor) : "-----") : "", l.min !== undefined ? fv(l.min) : "", l.max !== undefined ? fv(l.max) : "", r && !r.ok);
      if (f.tipo === "diametro") { tr(L("Centro X", "Center X"), tem ? r.centroX.toFixed(3) : "-----"); tr(L("Centro Y", "Center Y"), tem ? r.centroY.toFixed(3) : "-----"); }
      else tr(L("Área média (px)", "Average area (px)"), tem ? String(r.areaMedia) : "-----");
    } else {
      tr(L("Correlação", "Correlation"), r ? String(r.correlacao) : "", "", "", r && !r.ok);
      tr(L("Posição X", "Position X"), r && r.ok ? r.x.toFixed(3) : "-----");
      tr(L("Posição Y", "Position Y"), r && r.ok ? r.y.toFixed(3) : "-----");
      tr(L("Ângulo", "Angle"), r && r.ok ? r.angulo.toFixed(2) : "-----");
    }
    tab.append(h("table", null, thead, tb));
    tab.scrollTop = rolagem;
  }

  // ------------------------------------------------------------------
  // Faixa de imagens (manual 1-19)
  // ------------------------------------------------------------------
  let chaveFaixa = "";
  function alternarFaixaImg() {
    if ($("#faixaImg")) return fecharFaixaImg();
    const setup = APP.est.modo === "programacao";
    const p = h("div", { class: "cv-faixaimg", id: "faixaImg" },
      h("div", { class: "l1" }, h("span", { class: "cv-sel" }, L("Arquivo recente", "Latest Archive")), h("span", { style: { flex: 1 } }),
        h("button", { type: "button", class: "b-escuro", onclick: () => APP.visor.zoomPor(1.5) }, "Zoom"),
        h("button", { type: "button", class: "b-escuro", disabled: true }, svg(IC.copiar, 13, 13), L("Exportar", "Export"))),
      h("div", { class: "caixa" },
        h("div", { class: "l2" }, h("span", { class: "aba" }, L("Status total\nao arquivar", "Total Status\nwhen Archived")),
          h("button", { type: "button", class: "b-escuro", onclick: () => passo(1) }, "◀"), h("button", { type: "button", class: "b-escuro", onclick: () => passo(-1) }, "▶"),
          h("span", { id: "faixaInfo" }), h("span", { style: { flex: 1 } }),
          setup ? h("button", { type: "button", class: "b-escuro", title: L("Medir de novo a imagem escolhida com os ajustes atuais", "Re-measure the selected image with the current settings"), onclick: () => { if (APP.imgSel) emitir("remedir", APP.imgSel.desc); } }, L("Atualizar result.", "Update Result")) : null,
          h("button", { type: "button", class: "b-escuro", title: L("Voltar à imagem atual e fechar", "Back to current image and close"), onclick: () => { APP.imgSel = null; fecharFaixaImg(); chaveImg = ""; render(); } }, "—")),
        h("div", { class: "lista" })));
    p.querySelector(".aba").style.whiteSpace = "pre-line";
    $("#cvImg").append(p);
    $("#btFaixaImg").classList.add("on");
    chaveFaixa = "";
    desenharFaixaImg();
  }
  function passo(d) {
    const arq = APP.est.arquivo || [];
    if (!arq.length) return;
    let i = APP.imgSel ? arq.findIndex((a) => a.quando === APP.imgSel.quando) : -1;
    i = Math.max(0, Math.min(arq.length - 1, i + d));
    escolher(arq[i]);
  }
  function escolher(a) {
    APP.imgSel = a;
    chaveFaixa = "";
    if (APP.est.modo === "programacao") emitir("remedir", a.desc);
    render();
    desenharFaixaImg();
  }
  function fecharFaixaImg() { const p = $("#faixaImg"); if (p) p.remove(); const b = $("#btFaixaImg"); if (b) b.classList.remove("on"); }
  function desenharFaixaImg() {
    const p = $("#faixaImg");
    if (!p) return;
    const arq = APP.est.arquivo || [];
    const k = JSON.stringify(arq.map((a) => [a.n, a.quando, a.ok])) + (APP.imgSel ? APP.imgSel.quando : "");
    if (k === chaveFaixa) return;
    chaveFaixa = k;
    const lista = $(".lista", p);
    lista.innerHTML = "";
    const iSel = APP.imgSel ? arq.findIndex((a) => a.quando === APP.imgSel.quando) : -1;
    const s = iSel >= 0 ? arq[iSel] : null;
    $("#faixaInfo").textContent = s ? `${iSel + 1}/${arq.length}  ${String(s.n).padStart(10, "0")}  ${dataCv(new Date(s.quando))} ${horaCv(new Date(s.quando))}` : `-/${arq.length}`;
    if (!arq.length) lista.append(h("div", { class: "vazio" }, L("Nenhuma imagem arquivada ainda.", "No archived image yet.")));
    arq.forEach((a) => {
      const cv = h("canvas");
      const b = h("button", { type: "button", class: "item" + (a.ok ? "" : " ng") + (s && s.quando === a.quando ? " sel" : "") }, cv, horaCv(new Date(a.quando)));
      b.addEventListener("click", () => escolher(a));
      lista.append(b);
      IMG.mini(cv, a.desc, APP.est.configGeral ? APP.est.configGeral.camera : null);
    });
  }

  return { montar, render, renderEdicaoImagem, renderEdicaoRegioes, desenharFaixaImg, atualizarImagem, dataCv, horaCv };
})();
