/* =====================================================================
   EDIÇÃO DE FERRAMENTA (tela de edição do manual 1-32, passo 3, e as
   seções "Fluxo de ajuste" de cada ferramenta do capítulo 2):
     Região de inspeção > Extrair cores > Realçar imagem > Binário >
     Condições de detecção > Condições de julgamento
   A pré-visualização roda o mesmo motor da inspeção, aqui no navegador.
   ===================================================================== */
"use strict";

const ED = (() => {
  let bibUsuario = [];
  let tPrev = null;

  function abrir(id, nova = false) {
    const f = ferrPorId(id);
    if (!f) {
      if (APP.est && APP.est.tipo !== "geral") return abrirAntiga(id);
      return;
    }
    if (APP.est.modo !== "programacao") { exigirSetup(); return; }
    APP.edicao = { f: copia(f), nova, vista: "ref", res: null };
    APP.ferrSel = id;
    emitir("pedir_biblioteca", (b) => { bibUsuario = b || []; previa(); });
    // fotos de referência precisam estar baixadas para a pré-visualização
    Object.values(G_CFG().referencias || {}).forEach((d) => { if (d.foto) IMG.carregarFoto(d.foto).catch(() => {}); });
    TELA.render(true);
  }

  // Ferramentas fixas dos programas 041/042: só as tolerâncias (042)
  function abrirAntiga(id) {
    const est = APP.est;
    const f = est.ferramentas.find((x) => x.id === id);
    if (!f) return;
    if (est.tipo === "furos" && f.tipo !== "posicao") {
      const L0 = copia(est.config.limites || {}), k = f.alvo || "furos", dec = f.tipo === "diametro" ? 3 : 0;
      const lim = L0[k] || { min: 0, max: 0 };
      DLG.abrir({ titulo: `${f.id} ${nomeFerr(f)}`, largura: 520, altura: 300,
        corpo: h("div", { class: "juiz" }, h("div", { class: "tit" }, f.rotulo || f.nome),
          L("Limite superior", "Upper Limit"), campoValor({ valor: lim.max, min: 0, max: 999, dec }, (v) => { lim.max = v; }),
          L("Limite inferior", "Lower Limit"), campoValor({ valor: lim.min, min: 0, max: 999, dec }, (v) => { lim.min = v; })),
        botoes: [{ texto: "OK", primario: true, acao: () => { L0[k] = lim; emitir("set_limites", L0); } }, { texto: L("Cancelar", "Cancel") }] });
      return;
    }
    DLG.mensagem(L("Esta ferramenta do programa da aula anterior não tem ajustes na tela. Use o Painel do simulador para mudar a peça e simular falhas.", "This tool of the previous class program has no settings. Use the simulator panel to change the part and simulate failures."));
  }

  function fechar(ok) {
    const e = APP.edicao;
    if (!e) return;
    if (ok) {
      const f = e.f;
      emitir("ferr_atualizar", f.id, { nome: f.nome, regiao: f.regiao, cfg: f.cfg, ajustePos: f.ajustePos }, () => {
        const d = APP.est.ultimaLeitura && APP.est.ultimaLeitura.desc;
        if (d) emitir("remedir", d);
      });
    } else if (e.nova) emitir("ferr_excluir", e.f.id);
    APP.edicao = null;
    APP.visor.definirEditaveis([]);
    APP.visor.aoClicar = null;
    TELA.render(true);
  }

  // ------------------------------------------------------------------
  // Pré-visualização local
  // ------------------------------------------------------------------
  function imagemEdicao() {
    const e = APP.edicao, cfg = G_CFG();
    if (!e || !cfg) return null;
    const ref = cfg.referencias[e.f.cfg.refImg ?? 0];
    if (e.vista === "ref" && ref) return { desc: ref, img: IMG.sinc(ref, cfg.camera), ref: true };
    const d = APP.est.ultimaLeitura && APP.est.ultimaLeitura.desc;
    return { desc: d, img: d ? IMG.sinc(d, cfg.camera) : null, ref: false };
  }

  function contexto(img) {
    const cfg = G_CFG();
    return {
      img,
      referencia: (n) => { const d = cfg.referencias[n]; return d ? IMG.sinc(d, cfg.camera) : null; },
      biblioteca: () => [...V.bibliotecaPadrao(), ...bibUsuario],
      ajuste: {}, cache: ED._cache || (ED._cache = new Map()),
    };
  }

  function previa() {
    clearTimeout(tPrev);
    tPrev = setTimeout(() => {
      const e = APP.edicao;
      if (!e) return;
      const fonte = imagemEdicao();
      if (!fonte || !fonte.img) { e.res = null; desenharEdicao(); return; }
      const ctx = contexto(fonte.img);
      // ajuste de posição (na referência o deslocamento é zero)
      if (e.f.ajustePos && !e.f.ajuste) {
        const aj = ferrPorId(e.f.ajustePos);
        if (aj) {
          const ra = V.executarFerramenta(ctx, aj);
          ctx.ajuste[aj.id] = V.transformacaoAjuste(ctx, aj, ra);
        }
      }
      e.res = V.executarFerramenta(ctx, e.f);
      e.transf = ctx.ajuste[e.f.ajustePos] || null;
      desenharEdicao();
    }, 60);
  }

  // ------------------------------------------------------------------
  // Painel da direita
  // ------------------------------------------------------------------
  function painel() {
    const e = APP.edicao, f = e.f, cfg = f.cfg;
    const cat = V.CATALOGO[f.chave] || {};
    const corpo = h("div", { class: "ed-corpo" });
    const nomeIn = h("button", { type: "button", class: "val", style: { textAlign: "left", flex: 1, borderColor: "#889", fontFamily: "inherit", color: "#111" } }, Ln(f.nome));
    nomeIn.addEventListener("click", () => tecladoTexto({ titulo: L("Nome da ferramenta", "Tool Name"), valor: Ln(f.nome), maiusculas: false, max: 40 }, (v) => { if (v) { f.nome = APP.idioma === "en" ? { ...f.nome, en: v } : { ...f.nome, pt: v }; nomeIn.textContent = v; } }));
    const refs = Object.keys(G_CFG().referencias || {}).map(Number).sort((a, b) => a - b);
    const btRef = h("button", { type: "button", class: "b-claro" }, `1 - ${pad3(cfg.refImg ?? 0)}`);
    btRef.addEventListener("click", () => DLG.menu(btRef, [
      ...refs.map((n) => ({ texto: `1 - ${pad3(n)}`, acao: () => { cfg.refImg = n; btRef.textContent = `1 - ${pad3(n)}`; e.vista = "ref"; TELA.render(true); previa(); } })),
      { sep: true }, { texto: L("Registrar imagem...", "Register Image..."), acao: dlgRegistrarImagem },
    ]));
    const cab = h("div", { class: "ed-cab" },
      h("div", { class: "l1" }, f.id, nomeIn),
      h("div", { class: "l2" }, svg(icFerr(f.motor, f.chave), 22, 16), APP.idioma === "en" ? cat.en : cat.pt),
      h("div", { class: "l3" }, L("Imagem de referência", "Reference Image"), btRef));

    // 1) Região / Extrair cores / Realçar imagem
    const padraoTool = f.motor === "padrao" || f.motor === "shapetrax";
    const icones = h("div", { class: "ed-icones" });
    if (padraoTool) {
      icones.append(btIcone(IC.regiao, L("Região do\npadrão", "Pattern\nRegion"), () => menuRegiao("padrao")),
        btIcone(IC.regiao.replace(/#2f6fd0/g, "#e3262b"), L("Região de\nbusca", "Search\nRegion"), () => menuRegiao("busca")));
    } else icones.append(btIcone(IC.regiao, L("Região de\ninspeção", "Inspection\nRegion"), () => menuRegiao("busca")));
    icones.append(btIcone(IC.extrair, L("Extrair\ncores", "Extract\nColors"), dlgExtrair, f.motor === "cor"),
      btIcone(IC.realce, L("Realçar\nimagem", "Image\nEnhance"), dlgRealce, f.motor === "cor"));
    corpo.append(secao(null, icones));

    // 2) Binário (Área / Blob)
    if (V.COM_BINARIO.has(f.motor)) corpo.append(secao(L("Binário", "Binary"), secaoBinario()));
    // 3) Gráfico de bordas
    if (f.motor.startsWith("borda")) corpo.append(secao(L("Gráfico de bordas", "Edge Graph"), h("canvas", { class: "grafborda", id: "edGrafBorda", width: 680, height: 180 })));
    // 4) Detecção
    const campos = V.camposDe(f.motor, f.ajuste);
    const det = h("div", { class: "cont" });
    for (const c of campos) det.append(campoDet(c));
    if (!f.ajuste) {
      const ajs = G_CFG().ferramentas.filter((x) => x.ajuste && x.id !== f.id);
      const sel = h("select", { class: "val" }, h("option", { value: "" }, L("Nenhum", "None")), ajs.map((x) => h("option", { value: x.id }, `${x.id} ${nomeFerr(x)}`)));
      sel.value = f.ajustePos || "";
      sel.addEventListener("change", () => { f.ajustePos = sel.value || null; previa(); });
      det.append(h("label", { class: "campo-ed" }, h("span", null, L("Ajuste de posição", "Position Adjustment")), sel));
    }
    if (f.motor === "ocr") det.append(h("button", { type: "button", class: "b-claro", style: { height: "26px" }, onclick: dlgBiblioteca }, L("Ajustes da biblioteca...", "Library Settings...")));
    if (campos.length || !f.ajuste) corpo.append(secao(L("Condições de detecção", "Detection Conditions"), det, true));
    // 5) Julgamento
    corpo.append(secao(L("Condições de julgamento", "Judgment Conditions"), secaoJuiz(), true));

    const rod = h("div", { class: "ed-rodape" },
      h("button", { type: "button", class: "b-laranja", onclick: () => fechar(true) }, "OK"),
      h("button", { type: "button", class: "b-claro", onclick: () => fechar(false) }, L("Cancelar", "Cancel")));
    return h("div", { class: "ed-painel", id: "edPainel" }, cab, corpo, rod);
  }

  function btIcone(icone, texto, acao, desab) {
    const b = h("button", { type: "button", disabled: desab }, h("span", { class: "q" }, svg(icone, 40, 40)), h("span", { style: { whiteSpace: "pre-line" } }, texto));
    b.addEventListener("click", acao);
    return b;
  }
  function secao(titulo, conteudo, cont) {
    const s = h("div", { class: "ed-sec" });
    if (titulo) s.append(h("h4", null, titulo));
    s.append(cont ? conteudo : h("div", null, conteudo));
    return s;
  }

  function campoDet(c) {
    const f = APP.edicao.f, alvo = c.k === "eixo" ? f.cfg : f.cfg.det;
    const rot = h("span", null, APP.idioma === "en" ? c.en : c.pt);
    let ctrl;
    if (c.t === "num") ctrl = campoValor({ valor: alvo[c.k], min: c.min, max: c.max, titulo: APP.idioma === "en" ? c.en : c.pt }, (v) => { alvo[c.k] = v; previa(); TELA.renderEdicaoRegioes(); });
    else if (c.t === "sel") {
      ctrl = h("select", { class: "val" }, c.op.map(([v, pt, en]) => h("option", { value: v }, APP.idioma === "en" ? en : pt)));
      ctrl.value = String(alvo[c.k]);
      ctrl.addEventListener("change", () => { alvo[c.k] = typeof c.op[0][0] === "number" ? Number(ctrl.value) : ctrl.value; previa(); TELA.renderEdicaoRegioes(); if (c.k === "sistema") reconstruir(); });
    } else if (c.t === "radio") {
      ctrl = h("div", { class: "radios" }, c.op.map(([v, pt, en]) => {
        const r = h("input", { type: "radio", name: "r_" + c.k, checked: alvo[c.k] === v });
        r.addEventListener("change", () => { alvo[c.k] = v; previa(); if (c.k === "sistema") reconstruir(); });
        return h("label", null, r, APP.idioma === "en" ? en : pt);
      }));
    } else if (c.t === "chk") {
      ctrl = h("input", { type: "checkbox", checked: !!alvo[c.k] });
      ctrl.addEventListener("change", () => { alvo[c.k] = ctrl.checked; previa(); });
      ctrl = h("div", null, ctrl);
    } else {
      ctrl = h("button", { type: "button", class: "val", style: { textAlign: "left" } }, alvo[c.k] || "--------");
      ctrl.addEventListener("click", () => tecladoTexto({ titulo: APP.idioma === "en" ? c.en : c.pt, valor: alvo[c.k] }, (v) => { alvo[c.k] = v; ctrl.textContent = v || "--------"; previa(); }));
    }
    return h("label", { class: "campo-ed" }, rot, ctrl);
  }

  function secaoBinario() {
    const f = APP.edicao.f;
    const cv = h("canvas", { id: "edHist", width: 680, height: 240 });
    const loB = campoValor({ valor: f.cfg.bin.lo, min: 0, max: 255, largura: 70 }, (v) => { f.cfg.bin.lo = Math.min(v, f.cfg.bin.up); previa(); });
    const upB = campoValor({ valor: f.cfg.bin.up, min: 0, max: 255, largura: 70 }, (v) => { f.cfg.bin.up = Math.max(v, f.cfg.bin.lo); previa(); });
    const auto = h("button", { type: "button", class: "b-claro", style: { height: "24px", width: "150px" } }, L("Ajuste automático", "Auto Set"));
    auto.addEventListener("click", () => {
      const fonte = imagemEdicao(); if (!fonte || !fonte.img) return;
      const R = V.preparar(fonte.img, f.regiao, f.cfg, 0), hist = V.histograma(R, f.regiao), t = V.otsu(hist);
      f.cfg.bin = { lo: t, up: 255 };
      reconstruir();
    });
    return h("div", { class: "cont" }, h("div", { class: "hist" }, cv), h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, h("span", null, "LO ", loB), h("span", null, "UP ", upB)), h("div", { style: { textAlign: "right" } }, auto));
  }

  function secaoJuiz() {
    const f = APP.edicao.f;
    const itens = V.itensDe(f.motor, f.cfg);
    const box = h("div", { class: "cont", id: "edJuiz" });
    const juiz = f.cfg.juiz || (f.cfg.juiz = {});
    // itens com tolerância + "Adicionar item"
    const chaves = Object.keys(juiz).filter((k) => itens.some((x) => x[0] === k) && k !== "texto" && k !== "confere");
    if (f.motor === "ocr") {
      const alvo = juiz.texto || (juiz.texto = { texto: "" });
      const bt = h("button", { type: "button", class: "val", style: { textAlign: "left" } }, alvo.texto || "--------");
      bt.addEventListener("click", () => tecladoTexto({ titulo: L("String registrada", "Registered String"), valor: alvo.texto, max: 40 }, (v) => { alvo.texto = v; bt.textContent = v || "--------"; previa(); }));
      box.append(h("div", { class: "juiz" }, h("div", { class: "tit", id: "edJtexto" }, L("String registrada", "Registered String")), L("Comparar com", "Check against"), bt,
        L("Lido", "Detected"), h("span", { class: "med", id: "edMtexto" }, "")));
      box.append(h("div", { style: { fontSize: "10px", color: "#555" } }, L('"?" vale qualquer caractere. Duas linhas: separe com \\n.', '"?" matches any character. Two lines: separate with \\n.')));
    }
    for (const k of chaves) {
      const d = itens.find((x) => x[0] === k), lim = juiz[k];
      const tit = h("div", { class: "tit", id: "edJ" + k }, APP.idioma === "en" ? d[2] : d[1]);
      box.append(h("div", { class: "juiz" }, tit,
        L("Limite superior", "Upper Limit"), campoValor({ valor: lim.max, min: -999999, max: 9999999, dec: d[3], vazio: true }, (v) => { lim.max = v; previa(); }),
        L("Medido", "Measured"), h("span", { class: "med", id: "edM" + k }, ""),
        L("Limite inferior", "Lower Limit"), campoValor({ valor: lim.min, min: -999999, max: 9999999, dec: d[3], vazio: true }, (v) => { lim.min = v; previa(); })));
    }
    const livres = itens.filter((x) => !chaves.includes(x[0]) && x[0] !== "texto" && x[0] !== "confere");
    if (livres.length) {
      const bt = h("button", { type: "button", class: "b-claro", style: { height: "24px" } }, L("+ Item de julgamento", "+ Judgment Item"));
      bt.addEventListener("click", () => DLG.menu(bt, livres.map((x) => ({ texto: APP.idioma === "en" ? x[2] : x[1], acao: () => { juiz[x[0]] = { min: null, max: null }; reconstruir(); } }))));
      box.append(bt);
    }
    return box;
  }

  function reconstruir() {
    const p = $("#edPainel");
    if (!p) return;
    const sc = $(".ed-corpo", p).scrollTop;
    const novo = painel();
    p.replaceWith(novo);
    $(".ed-corpo", novo).scrollTop = sc;
    previa();
  }

  // ------------------------------------------------------------------
  // Região: forma, valores, conversão
  // ------------------------------------------------------------------
  function menuRegiao(qual) {
    const f = APP.edicao.f;
    if (qual === "padrao") {
      DLG.menu({ x: 660, y: 200 }, [
        { texto: L("Retângulo", "Rectangle"), ic: "▭", acao: () => {} },
        { texto: L("Editar por valores...", "Edit by values..."), acao: () => editarValores(f.cfg.padrao, (r) => { f.cfg.padrao = r; TELA.renderEdicaoRegioes(); previa(); }) },
      ]);
      return;
    }
    const tipos = V.REGIOES[f.motor] || ["ret"];
    const nomes = { ret: L("Retângulo", "Rectangle"), retRot: L("Retângulo girado", "Rotated Rectangle"), circ: L("Círculo", "Circle"), anel: L("Anel", "Ring"), elipse: L("Oval", "Oval") };
    const icos = { ret: "▭", retRot: "◇", circ: "○", anel: "◎", elipse: "⬭" };
    DLG.menu({ x: 660, y: 200 }, [
      ...tipos.map((t) => ({ texto: nomes[t], ic: icos[t], acao: () => { f.regiao = converter(f.regiao, t); TELA.renderEdicaoRegioes(); previa(); } })),
      { sep: true },
      { texto: L("Editar por valores...", "Edit by values..."), acao: () => editarValores(f.regiao, (r) => { f.regiao = r; TELA.renderEdicaoRegioes(); previa(); }) },
    ]);
  }
  function converter(r, t) {
    const b = V.caixa(r), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, w = b[2] - b[0], hh = b[3] - b[1];
    const R = (v) => Math.round(v * 10) / 10;
    if (t === "ret") return { tipo: "ret", x: R(cx - w / 2), y: R(cy - hh / 2), w: R(w), h: R(hh) };
    if (t === "retRot") return { tipo: "retRot", cx: R(cx), cy: R(cy), w: R(r.w || w), h: R(r.h || hh), ang: r.ang || 0 };
    if (t === "circ") return { tipo: "circ", cx: R(cx), cy: R(cy), r: R(Math.min(w, hh) / 2) };
    if (t === "anel") return { tipo: "anel", cx: R(cx), cy: R(cy), r1: R(Math.min(w, hh) / 4), r2: R(Math.min(w, hh) / 2) };
    return { tipo: "elipse", cx: R(cx), cy: R(cy), rx: R(w / 2), ry: R(hh / 2), ang: 0 };
  }
  function editarValores(r, cb) {
    const o = copia(r);
    const campos = { ret: [["x", "X"], ["y", "Y"], ["w", L("Largura", "Width")], ["h", L("Altura", "Height")]], retRot: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["w", L("Largura", "Width")], ["h", L("Altura", "Height")], ["ang", L("Ângulo", "Angle")]],
      circ: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["r", L("Raio", "Radius")]], anel: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["r1", L("Raio interno", "Inner Radius")], ["r2", L("Raio externo", "Outer Radius")]],
      elipse: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["rx", L("Raio X", "Radius X")], ["ry", L("Raio Y", "Radius Y")], ["ang", L("Ângulo", "Angle")]] }[r.tipo] || [];
    const g = h("div", { class: "grade-form" });
    campos.forEach(([k, t]) => g.append(h("label", null, t), campoValor({ valor: o[k], min: k === "ang" ? -180 : -640, max: k === "ang" ? 180 : 1280, dec: 1 }, (v) => { o[k] = v; })));
    DLG.abrir({ titulo: L("Edição da região", "Region Edit"), largura: 480, altura: 330, corpo: g, botoes: [{ texto: "OK", primario: true, acao: () => cb(o) }, { texto: L("Cancelar", "Cancel") }] });
  }

  // ------------------------------------------------------------------
  // Extrair cores (manual 1-46) e Realçar imagem (1-47)
  // ------------------------------------------------------------------
  function dlgExtrair() {
    const f = APP.edicao.f;
    const ex = { modo: "cinza", h: 0, s: 180, b: 200, tolH: 20, tolS: 80, tolB: 90, r: 255, g: 0, bl: 0, ganho: 1.5, ...(f.cfg.extrair || {}) };
    const corpo = h("div");
    const amostra = h("span", { style: { display: "inline-block", width: "60px", height: "24px", border: "1px solid #444", verticalAlign: "middle" } });
    const pintar = () => { amostra.style.background = ex.modo === "corCinza" ? `rgb(${ex.r},${ex.g},${ex.bl})` : `hsl(${ex.h},${Math.round(ex.s / 2.55)}%,${Math.round(ex.b / 5.1)}%)`; };
    const montar = () => {
      corpo.innerHTML = "";
      const sel = h("select", { class: "val", style: { width: "220px" } }, h("option", { value: "cinza" }, L("Cinza", "Gray")), h("option", { value: "corBin" }, L("Cor para binário", "Color to Binary")), h("option", { value: "corCinza" }, L("Cor para escala de cinza", "Color to Grayscale")), h("option", { value: "fina", disabled: true }, L("Cor fina (só Defeito)", "Fine Color (Defect only)")));
      sel.value = ex.modo; sel.addEventListener("change", () => { ex.modo = sel.value; montar(); });
      const g = h("div", { class: "grade-form" }, h("label", null, L("Modo", "Mode")), sel);
      if (ex.modo === "corBin") {
        [["h", "H (0-359)", 0, 359], ["tolH", L("Tolerância H", "H tolerance"), 0, 180], ["s", "S (0-255)", 0, 255], ["tolS", L("Tolerância S", "S tolerance"), 0, 255], ["b", "B (0-255)", 0, 255], ["tolB", L("Tolerância B", "B tolerance"), 0, 255]]
          .forEach(([k, t, a, b]) => g.append(h("label", null, t), campoValor({ valor: ex[k], min: a, max: b }, (v) => { ex[k] = v; pintar(); })));
      } else if (ex.modo === "corCinza") {
        [["r", "R", 0, 255], ["g", "G", 0, 255], ["bl", "B", 0, 255]].forEach(([k, t, a, b]) => g.append(h("label", null, t), campoValor({ valor: ex[k], min: a, max: b }, (v) => { ex[k] = v; pintar(); })));
        g.append(h("label", null, L("Ganho", "Gain")), campoValor({ valor: ex.ganho, min: 0.1, max: 10, dec: 2 }, (v) => { ex.ganho = v; }));
      }
      corpo.append(g);
      if (ex.modo !== "cinza") {
        pintar();
        corpo.append(h("div", { style: { marginTop: "10px", display: "flex", gap: "10px", alignItems: "center" } }, L("Cor escolhida", "Selected color"), amostra,
          h("button", { type: "button", class: "b-claro", style: { height: "26px", padding: "0 10px" }, onclick: () => {
            APP.visor.aoClicar = (x, y) => {
              const fonte = imagemEdicao(); if (!fonte || !fonte.img) return;
              const i = (Math.round(y) * 640 + Math.round(x)) * 3, d = fonte.img.d;
              const [hh, ss, bb] = V.rgbParaHsb(d[i], d[i + 1], d[i + 2]);
              Object.assign(ex, { h: Math.round(hh), s: Math.round(ss), b: Math.round(bb), r: d[i], g: d[i + 1], bl: d[i + 2] });
              APP.visor.aoClicar = null;
              dlg.hidden = false; $$(".dlg-fundo").forEach((x) => { x.hidden = false; });
              montar();
            };
            dlg.hidden = true; $$(".dlg-fundo").forEach((x) => { x.hidden = true; });
          } }, L("Escolher na imagem (toque)", "Pick on image (click)"))));
      }
      corpo.append(h("div", { class: "aviso-cv", style: { marginTop: "10px" } }, L("Cinza: média de R, G e B (256 tons). Cor para binário: a cor escolhida vira branco e o resto preto. Cor para escala de cinza: quanto mais perto da cor, mais claro.", "Gray: average of R, G and B. Color to Binary: the specified color becomes white and other colors black. Color to Grayscale: the closer to the color, the brighter.")));
    };
    montar();
    const dlg = DLG.abrir({ titulo: L("Extrair cores", "Extract Colors"), largura: 560, altura: 470, corpo, botoes: [{ texto: "OK", primario: true, acao: () => { f.cfg.extrair = ex.modo === "cinza" ? { modo: "cinza" } : ex; previa(); } }, { texto: L("Cancelar", "Cancel") }] });
  }

  const FILTROS = [["binario", "Binário", "Binary"], ["contraste", "Conversão de contraste", "Contrast Conversion"], ["expandir", "Expandir", "Expand"], ["contrair", "Contrair", "Shrink"],
    ["removerEscuro", "Remover ruído escuro", "Remove Dark Noise"], ["removerClaro", "Remover ruído claro", "Remove Bright Noise"], ["mediana", "Mediana", "Median"], ["media", "Média", "Average"]];
  function dlgRealce() {
    const f = APP.edicao.f;
    const lista = copia(f.cfg.realce || []);
    let sel = -1;
    const corpo = h("div");
    const montar = () => {
      corpo.innerHTML = "";
      const tb = h("tbody");
      lista.forEach((fl, i) => {
        const cb = h("input", { type: "checkbox", checked: fl.ativo !== false });
        cb.addEventListener("change", () => { fl.ativo = cb.checked; });
        const nome = FILTROS.find((x) => x[0] === fl.tipo);
        const tr = h("tr", { class: i === sel ? "sel" : "", style: { cursor: "pointer" } }, h("td", { style: { width: "30px" } }, cb), h("td", null, `${i + 1}. ${nome ? (APP.idioma === "en" ? nome[2] : nome[1]) : fl.tipo}`), h("td", null, parametros(fl)));
        tr.addEventListener("click", (e) => { if (e.target !== cb && !e.target.closest(".val")) { sel = i; montar(); } });
        tb.append(tr);
      });
      corpo.append(h("div", { style: { display: "flex", gap: "6px", marginBottom: "6px" } },
        h("button", { type: "button", class: "b-claro", style: { height: "26px", padding: "0 10px" }, onclick: (ev) => DLG.menu(ev.currentTarget, FILTROS.map(([id, pt, en]) => ({ texto: APP.idioma === "en" ? en : pt, acao: () => { lista.push(id === "binario" ? { tipo: id, lo: 128, up: 255 } : id === "contraste" ? { tipo: id, offset: 0, span: 1.5 } : { tipo: id, tam: 3, vezes: 1 }); sel = lista.length - 1; montar(); } }))) }, L("Adicionar filtro", "Add Filter")),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => { if (sel > 0) { [lista[sel - 1], lista[sel]] = [lista[sel], lista[sel - 1]]; sel--; montar(); } } }, "▲"),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => { if (sel >= 0 && sel < lista.length - 1) { [lista[sel + 1], lista[sel]] = [lista[sel], lista[sel + 1]]; sel++; montar(); } } }, "▼"),
        h("button", { type: "button", class: "b-claro", style: { width: "32px" }, onclick: () => { if (sel >= 0) { lista.splice(sel, 1); sel = -1; montar(); } } }, "🗑")));
      corpo.append(h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, ""), h("th", null, L("Filtro", "Filter")), h("th", null, L("Parâmetros", "Parameters")))), tb));
      if (!lista.length) corpo.append(h("div", { class: "nsim-aviso" }, L("Nenhum filtro. Os filtros são aplicados em ordem, de cima para baixo.", "No filter. Filters are applied in order, from top to bottom.")));
    };
    const parametros = (fl) => {
      const box = h("span", { style: { display: "flex", gap: "6px", alignItems: "center" } });
      const num = (k, t, a, b, dec = 0) => box.append(t, campoValor({ valor: fl[k], min: a, max: b, dec, largura: 60 }, (v) => { fl[k] = v; }));
      if (fl.tipo === "binario") { num("lo", "LO", 0, 255); num("up", "UP", 0, 255); }
      else if (fl.tipo === "contraste") { num("offset", "Offset", -255, 255); num("span", "Span", 0, 10, 2); }
      else { num("tam", L("Tamanho", "Size"), 3, 9); num("vezes", L("Vezes", "Count"), 1, 9); }
      return box;
    };
    montar();
    DLG.abrir({ titulo: L("Realçar imagem", "Image Enhance"), largura: 700, altura: 460, corpo, botoes: [{ texto: "OK", primario: true, acao: () => { f.cfg.realce = lista; previa(); } }, { texto: L("Cancelar", "Cancel") }] });
  }

  // ------------------------------------------------------------------
  // Biblioteca do OCR (manual 2-353): registro em lote dos caracteres
  // ------------------------------------------------------------------
  function dlgBiblioteca() {
    const e = APP.edicao;
    const corpo = h("div");
    const montar = () => {
      corpo.innerHTML = "";
      const ext = e.res && e.res.extraidos ? e.res.extraidos : [];
      corpo.append(h("div", { class: "aviso-cv" }, L("Biblioteca 0: fonte matricial da impressora da cena (fixa) + os caracteres que você registrar. Para fotos próprias, registre os caracteres da sua imagem em lote.", "Library 0: printer dot-matrix font of the scene (fixed) + characters you register. For your own photos, register the characters in batch.")));
      corpo.append(h("div", { style: { margin: "6px 0" } }, L(`Caracteres extraídos agora: ${ext.length}`, `Characters extracted now: ${ext.length}`)));
      corpo.append(h("button", { type: "button", class: "b-laranja", style: { height: "28px", padding: "0 14px" }, disabled: !ext.length, onclick: () => {
        tecladoTexto({ titulo: L(`Digite os ${ext.length} caracteres na ordem (sem espaços)`, `Type the ${ext.length} characters in order (no spaces)`), valor: (e.res.valores.texto || "").replace(/\n/g, "").replace(/\?/g, ""), max: 60 }, (v) => {
          const t = (v || "").replace(/\s/g, "");
          if (t.length !== ext.length) { DLG.mensagem(L(`Foram digitados ${t.length} caracteres, mas há ${ext.length} extraídos.`, `${t.length} characters typed, but ${ext.length} extracted.`)); return; }
          emitir("ocr_registrar", ext.map((x, i) => ({ c: t[i], vet: x.vet })), (n) => {
            emitir("pedir_biblioteca", (b) => { bibUsuario = b || []; previa(); montar(); });
            DLG.mensagem(L(`${n} caractere(s) registrado(s).`, `${n} character(s) registered.`));
          });
        });
      } }, L("Registrar em lote (Batch)", "Register (Batch)")));
      const tb = h("tbody");
      bibUsuario.forEach((b, i) => tb.append(h("tr", null, h("td", { class: "end" }, i), h("td", null, b.c), h("td", null, b.ativo === false ? L("desabilitado", "disabled") : ""),
        h("td", null, h("button", { type: "button", class: "b-claro", onclick: () => { emitir("ocr_biblioteca", "alternar", i); setTimeout(() => emitir("pedir_biblioteca", (x) => { bibUsuario = x || []; montar(); previa(); }), 150); } }, L("Hab./Desab.", "Enable/Disable")),
          h("button", { type: "button", class: "b-claro", onclick: () => { emitir("ocr_biblioteca", "excluir", i); setTimeout(() => emitir("pedir_biblioteca", (x) => { bibUsuario = x || []; montar(); previa(); }), 150); } }, L("Excluir", "Delete"))))));
      corpo.append(h("div", { style: { height: "220px", overflow: "auto", marginTop: "8px" } }, h("table", { class: "tab-cv" }, h("thead", null, h("tr", null, h("th", null, "#"), h("th", null, L("Caractere", "Character")), h("th", null, ""), h("th", null, ""))), tb)));
    };
    montar();
    DLG.abrir({ titulo: L("Ajustes da biblioteca", "Library Settings"), largura: 640, altura: 480, corpo, botoes: [
      { texto: L("Excluir todos", "Delete All"), esq: true, acao: () => { DLG.confirmar(L("Excluir todos os caracteres registrados?", "Delete all registered characters?"), () => { emitir("ocr_biblioteca", "limpar"); setTimeout(() => emitir("pedir_biblioteca", (x) => { bibUsuario = x || []; previa(); }), 150); }); return false; } },
      { texto: L("Fechar", "Close") }] });
  }

  // ------------------------------------------------------------------
  // Atualização da tela durante a edição
  // ------------------------------------------------------------------
  function desenharEdicao() {
    const e = APP.edicao;
    if (!e) return;
    TELA.renderEdicaoImagem();
    const r = e.res, f = e.f;
    // valores medidos no topo e nos campos de julgamento
    const info = $("#edInfo");
    if (info) {
      info.innerHTML = "";
      info.append(h("span", null, L("Tempo unitário", "Unit Time")), h("span", { class: "v" }, r ? (r.tempoMs * 0.25).toFixed(1) + "ms" : "--"));
      if (r && r.erro) info.append(h("span", { class: "ng" }, L("Erro", "Error")), h("span", { class: "v ng" }, r.erro === "padrao" ? L("registre a imagem de referência e a região do padrão", "register reference image and pattern region") : r.erro));
      for (const [k, pt, en, dec] of V.itensDe(f.motor, f.cfg)) {
        const v = r && r.valores ? r.valores[k] : undefined;
        const ng = r && r.itens && r.itens[k] === false;
        info.append(h("span", { class: ng ? "ng" : "" }, APP.idioma === "en" ? en : pt), h("span", { class: "v" + (ng ? " ng" : "") }, v === undefined ? "--------" : fmt(v, dec)));
      }
    }
    for (const [k, , , dec] of V.itensDe(f.motor, f.cfg)) {
      const el = $("#edM" + k), tit = $("#edJ" + k);
      const v = r && r.valores ? r.valores[k] : undefined;
      const ng = !!(r && r.itens && r.itens[k] === false);
      if (el) { el.textContent = v === undefined ? "--------" : fmt(v, dec); el.classList.toggle("ng", ng); }
      if (tit) tit.classList.toggle("ng", ng);
    }
    const mt = $("#edMtexto");
    if (mt && r && r.valores) { mt.textContent = (r.valores.texto || "").replace(/\n/g, " / ") || "--------"; mt.classList.toggle("ng", r.itens && r.itens.texto === false); }
    // histograma do binário
    const cv = $("#edHist");
    if (cv) desenharHistograma(cv);
    const gb = $("#edGrafBorda");
    if (gb && r && r.grafBorda) desenharGrafBorda(gb, r.grafBorda);
  }

  function desenharHistograma(cv) {
    const e = APP.edicao, f = e.f, fonte = imagemEdicao();
    const c = cv.getContext("2d"), W = cv.width, H = cv.height;
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    if (!fonte || !fonte.img) return;
    const reg = e.res && e.res.regiao ? e.res.regiao : f.regiao;
    const R = V.preparar(fonte.img, reg, f.cfg, 0), hist = V.histograma(R, reg);
    const mx = Math.max(...hist, 1);
    c.fillStyle = "#e8eef8";
    const x = (v) => 20 + (v / 255) * (W - 40);
    c.fillRect(x(f.cfg.bin.lo), 10, x(f.cfg.bin.up) - x(f.cfg.bin.lo), H - 40);
    c.fillStyle = "#223";
    hist.forEach((n, v) => { const hh = Math.sqrt(n / mx) * (H - 50); c.fillRect(x(v), H - 30 - hh, Math.max(1.6, (W - 40) / 256), hh); });
    c.strokeStyle = "#222"; c.lineWidth = 2; c.strokeRect(20, 10, W - 40, H - 40);
    c.strokeStyle = "#1e3a8a"; c.lineWidth = 4; c.beginPath(); c.moveTo(x(f.cfg.bin.lo), 10); c.lineTo(x(f.cfg.bin.lo), H - 30); c.stroke();
    c.strokeStyle = "#2c9b2c"; c.beginPath(); c.moveTo(x(f.cfg.bin.up), 10); c.lineTo(x(f.cfg.bin.up), H - 30); c.stroke();
    c.fillStyle = "#222"; c.font = "22px Arial";
    c.fillText(`LO(${f.cfg.bin.lo})`, 20, H - 4); c.fillText(`UP(${f.cfg.bin.up})`, W - 130, H - 4);
  }
  function desenharGrafBorda(cv, gb) {
    const c = cv.getContext("2d"), W = cv.width, H = cv.height;
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    const d = gb.deriv, mx = Math.max(gb.max, 1), meio = H / 2;
    c.strokeStyle = "#ccc"; c.beginPath(); c.moveTo(0, meio); c.lineTo(W, meio); c.stroke();
    c.strokeStyle = "#e3262b"; c.setLineDash([8, 6]);
    [meio - (gb.limite / mx) * (H / 2 - 8), meio + (gb.limite / mx) * (H / 2 - 8)].forEach((y) => { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); });
    c.setLineDash([]);
    c.strokeStyle = "#1e3a8a"; c.lineWidth = 2; c.beginPath();
    d.forEach((v, i) => { const x = (i / Math.max(1, d.length - 1)) * W, y = meio - (v / mx) * (H / 2 - 8); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    c.stroke();
    c.fillStyle = "#222"; c.font = "20px Arial"; c.fillText(`${L("Máx.", "Max.")} ${Math.round(gb.max)}`, 6, 22);
  }

  return { abrir, fechar, painel, previa, imagemEdicao, desenharEdicao, abrirAntiga };
})();
