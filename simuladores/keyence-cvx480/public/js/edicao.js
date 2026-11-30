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
        botoes: [{ texto: "OK", acao: () => { L0[k] = lim; emitir("set_limites", L0); } }, { texto: L("Cancelar", "Cancel") }] });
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
    const nomeIn = h("button", { type: "button", class: "nome" }, Ln(f.nome));
    nomeIn.addEventListener("click", () => tecladoTexto({ titulo: L("Nome da ferramenta", "Tool Name"), valor: Ln(f.nome), maiusculas: false, max: 40 }, (v) => { if (v) { f.nome = APP.idioma === "en" ? { ...f.nome, en: v } : { ...f.nome, pt: v }; nomeIn.textContent = v; } }));
    const refs = Object.keys(G_CFG().referencias || {}).map(Number).sort((a, b) => a - b);
    const btRef = h("button", { type: "button", class: "b-claro btref" }, `1  -  ${pad3(cfg.refImg ?? 0)}`);
    btRef.addEventListener("click", () => DLG.menu(btRef, [
      ...refs.map((n) => ({ texto: `1 - ${pad3(n)}`, acao: () => { cfg.refImg = n; btRef.textContent = `1  -  ${pad3(n)}`; e.vista = "ref"; TELA.render(true); previa(); } })),
      { texto: L("Registrar imagem...", "Register Image..."), acao: dlgRegistrarImagem },
    ], { semIcone: true, largura: 150 }));
    const cab = h("div", { class: "ed-cab" },
      h("span", { class: "id" }, f.id), nomeIn,
      h("div", { class: "tipo" }, h("span", { class: "mi" }, svg(icFerr(f.motor, f.chave), 20, 14)), APP.idioma === "en" ? cat.en : cat.pt),
      h("span", { class: "ref" }, L("Imagem de referência", "Reference Image")), btRef);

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
      det.append(h("div", { class: "campo-ed" }, h("span", null, L("Ajuste de posição", "Position Adjustment")),
        seletor([["", L("Nenhum", "None")], ...ajs.map((x) => [x.id, `${x.id}: ${nomeFerr(x)}`])], f.ajustePos || "", (v) => { f.ajustePos = v || null; previa(); })));
    }
    if (f.motor === "ocr") det.append(h("button", { type: "button", class: "b-claro", style: { height: "26px", alignSelf: "flex-end", padding: "0 14px" }, onclick: dlgBiblioteca }, L("Ajustes da biblioteca...", "Library Settings...")));
    if (campos.length || !f.ajuste) corpo.append(secao(L("Condições de detecção", "Detection Conditions"), det, true));
    // 5) Julgamento
    corpo.append(secao(L("Condições de julgamento", "Judgment Conditions"), secaoJuiz(), true));

    const rod = h("div", { class: "ed-rodape" },
      h("button", { type: "button", class: "b-claro disp", disabled: true }, L("Exibição", "Display")),
      h("button", { type: "button", class: "b-escuro ok", onclick: () => fechar(true) }, "OK"),
      h("button", { type: "button", class: "b-escuro canc", onclick: () => fechar(false) }, L("Cancelar", "Cancel")));
    return h("div", { class: "ed-painel", id: "edPainel" }, cab, h("div", { class: "ed-linha" }), corpo, rod);
  }

  function btIcone(icone, texto, acao, desab) {
    const b = h("button", { type: "button", disabled: desab }, h("span", { class: "q" }, svg(icone, 40, 40)), h("span", { class: "r" }, texto));
    b.addEventListener("click", acao);
    return b;
  }
  function secao(titulo, conteudo, cont) {
    const s = h("div", { class: "ed-sec" });
    if (titulo) s.append(h("h4", { class: "b" }, titulo));
    s.append(cont ? conteudo : h("div", null, conteudo));
    return s;
  }

  function campoDet(c) {
    const f = APP.edicao.f, alvo = c.k === "eixo" ? f.cfg : f.cfg.det;
    const rot = h("span", null, APP.idioma === "en" ? c.en : c.pt);
    let ctrl;
    if (c.t === "num") ctrl = campoValor({ valor: alvo[c.k], min: c.min, max: c.max, titulo: APP.idioma === "en" ? c.en : c.pt }, (v) => { alvo[c.k] = v; previa(); TELA.renderEdicaoRegioes(); });
    else if (c.t === "sel") {
      ctrl = seletor(c.op.map(([v, pt, en]) => [v, APP.idioma === "en" ? en : pt]), alvo[c.k], (val) => { alvo[c.k] = typeof c.op[0][0] === "number" ? Number(val) : val; previa(); TELA.renderEdicaoRegioes(); if (c.k === "sistema") reconstruir(); });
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
      ctrl = h("button", { type: "button", class: "campo-txt" }, alvo[c.k] || "--------");
      ctrl.addEventListener("click", () => tecladoTexto({ titulo: APP.idioma === "en" ? c.en : c.pt, valor: alvo[c.k] }, (v) => { alvo[c.k] = v; ctrl.textContent = v || "--------"; previa(); }));
    }
    return h("div", { class: "campo-ed" }, rot, ctrl);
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
      const bt = h("button", { type: "button", class: "campo-txt" }, alvo.texto || "--------");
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
      const bt = h("button", { type: "button", class: "b-claro", style: { height: "24px", alignSelf: "flex-end", padding: "0 14px" } }, L("+ Item de julgamento", "+ Judgment Item"));
      bt.addEventListener("click", () => DLG.menu(bt, livres.map((x) => ({ texto: APP.idioma === "en" ? x[2] : x[1], acao: () => { juiz[x[0]] = { min: null, max: null }; reconstruir(); } })), { semIcone: true }));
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
  // Subpainéis: abrem por cima do painel da direita, como no CV-X
  // (título "... > Região de inspeção", OK / Cancelar embaixo)
  // ------------------------------------------------------------------
  function subPainel(nome, corpo, botoes, aoFechar) {
    const p = $("#edPainel");
    if (p) p.style.pointerEvents = "none";
    return DLG.abrir({ titulo: `. . .  >  ${nome}`, classe: "sub", x: 664, y: 90, largura: 350, altura: 616, livre: true, semPad: true, corpo, botoes,
      aoFechar: () => { const q = $("#edPainel"); if (q) q.style.pointerEvents = ""; APP.visor.aoClicar = null; $("#cvImg").classList.remove("pegar"); if (aoFechar) aoFechar(); } });
  }
  const subTit = (t, ...extra) => h("div", { class: "sub-tit" }, t, h("span", { style: { flex: 1 } }), ...extra);
  const subCont = (...c) => h("div", { class: "sub-cont" }, ...c);
  const linha = (rot, ctrl) => h("div", { class: "sub-lin" }, h("span", null, rot), ctrl);

  // Região: forma e valores (manual 1-40)
  const IC_FORMA = {
    ret: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" fill="#fff" stroke="#1d4fb0" stroke-width="2"/></svg>',
    retRot: '<svg viewBox="0 0 16 16"><rect x="3" y="4" width="10" height="8" fill="#fff" stroke="#1d4fb0" stroke-width="2" transform="rotate(-25 8 8)"/></svg>',
    circ: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#fff" stroke="#1d4fb0" stroke-width="2"/></svg>',
    anel: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#fff" stroke="#1d4fb0" stroke-width="2"/><circle cx="8" cy="8" r="2.5" fill="#fff" stroke="#1d4fb0" stroke-width="1.5"/></svg>',
    elipse: '<svg viewBox="0 0 16 16"><ellipse cx="8" cy="8" rx="7" ry="4.5" fill="#fff" stroke="#1d4fb0" stroke-width="2"/></svg>',
  };
  const CAMPOS_REG = () => ({
    ret: [["x", "X"], ["y", "Y"], ["w", L("Largura", "Width")], ["h", L("Altura", "Height")]],
    retRot: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["w", L("Largura", "Width")], ["h", L("Altura", "Height")], ["ang", L("Ângulo", "Angle")]],
    circ: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["r", L("Raio", "Radius")]],
    anel: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["r1", L("Raio interno", "Inner Radius")], ["r2", L("Raio externo", "Outer Radius")]],
    elipse: [["cx", L("Centro X", "Center X")], ["cy", L("Centro Y", "Center Y")], ["rx", L("Raio X", "Radius X")], ["ry", L("Raio Y", "Radius Y")], ["ang", L("Ângulo", "Angle")]],
  });
  function menuRegiao(qual) {
    const e = APP.edicao, f = e.f;
    const padrao = qual === "padrao";
    const antes = copia(padrao ? f.cfg.padrao : f.regiao);
    const ler = () => (padrao ? { tipo: "ret", ...f.cfg.padrao } : f.regiao);
    const gravar = (r) => { if (padrao) f.cfg.padrao = { x: r.x, y: r.y, w: r.w, h: r.h }; else f.regiao = r; TELA.renderEdicaoRegioes(); previa(); };
    const nomes = { ret: L("Retângulo", "Rectangle"), retRot: L("Retângulo girado", "Rotated Rectangle"), circ: L("Círculo", "Circle"), anel: L("Anel", "Ring"), elipse: L("Oval", "Oval") };
    const tipos = padrao ? ["ret"] : V.REGIOES[f.motor] || ["ret"];
    const corpo = h("div");
    const nome = padrao ? L("Região do padrão", "Pattern Region") : (f.motor === "padrao" || f.motor === "shapetrax") ? L("Região de busca", "Search Region") : L("Região de inspeção", "Inspection Region");
    const montar = () => {
      const r = ler();
      corpo.innerHTML = "";
      const forma = h("span", { class: "sub-forma" }, svg(IC_FORMA[r.tipo] || IC_FORMA.ret, 16, 16), seletor(tipos.map((t) => [t, nomes[t]]), r.tipo, (t) => { gravar(converter(ler(), t)); montar(); }, 142, tipos.length < 2));
      const g = h("div", { class: "sub-grade" });
      (CAMPOS_REG()[r.tipo] || []).forEach(([k, t]) => g.append(h("span", null, t), campoValor({ valor: r[k], min: k === "ang" ? -180 : -640, max: k === "ang" ? 180 : 1280, dec: 1, largura: 86, titulo: t }, (v) => { const n = { ...ler(), [k]: v }; gravar(n); })));
      corpo.append(subTit(nome), subCont(linha(nome, forma)), subTit(L("Valores", "Values")), subCont(g,
        h("div", { class: "sub-nota" }, L("Você também pode ajustar na imagem: alças verdes mudam o tamanho, a vermelha gira e arrastar por dentro move.", "You can also adjust on the image: green handles resize, the red handle rotates, dragging inside moves."))),
        subTit(L("Região de máscara", "Mask Region")), subCont(h("div", { class: "sub-nota" }, L("Não simulada neste simulador.", "Not simulated in this simulator."))));
    };
    montar();
    // os valores acompanham o arrasto na imagem
    const t = setInterval(() => { if (!document.activeElement || !corpo.contains(document.activeElement)) { const r = ler(); const k = JSON.stringify(r); if (k !== montar.k) { montar.k = k; montar(); } } }, 400);
    subPainel(nome, corpo, [{ texto: "OK" }, { texto: L("Cancelar", "Cancel"), acao: () => { if (padrao) f.cfg.padrao = antes; else f.regiao = antes; TELA.renderEdicaoRegioes(); previa(); } }], () => clearInterval(t));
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

  // ------------------------------------------------------------------
  // Extrair cores (manual 1-46) e Realçar imagem (1-47)
  // ------------------------------------------------------------------
  function dlgExtrair() {
    const f = APP.edicao.f;
    const antes = copia(f.cfg.extrair || { modo: "cinza" });
    const ex = { modo: "cinza", h: 0, s: 180, b: 200, tolH: 20, tolS: 80, tolB: 90, r: 255, g: 0, bl: 0, ganho: 1.5, ...(f.cfg.extrair || {}) };
    const corpo = h("div");
    const aplicar = () => { f.cfg.extrair = ex.modo === "cinza" ? { modo: "cinza" } : { ...ex }; previa(); };
    const faixa = (grad, a, b, max) => {
      const lo = Math.max(0, a) / max * 100, hi = Math.min(max, b) / max * 100;
      return h("div", { class: "sub-faixa", style: { background: grad } }, h("i", { style: { left: lo + "%", width: Math.max(1, hi - lo) + "%" } }));
    };
    const montar = () => {
      corpo.innerHTML = "";
      const cor = ex.modo !== "cinza";
      const amostra = h("span", { class: "sub-amostra", style: { background: !cor ? "#f0f0f0" : ex.modo === "corCinza" ? `rgb(${ex.r},${ex.g},${ex.bl})` : `hsl(${ex.h},${Math.round(ex.s / 2.55)}%,${Math.max(8, Math.round(ex.b / 5.1))}%)` } });
      const pegar = h("button", { type: "button", class: "b-claro", disabled: !cor, style: { width: "74px", height: "34px" } }, L("Pegar", "Pick"));
      pegar.addEventListener("click", () => {
        pegar.classList.add("on");
        $("#cvImg").classList.add("pegar");
        APP.visor.aoClicar = (x, y) => {
          const fonte = imagemEdicao(); if (!fonte || !fonte.img) return;
          const i = (Math.max(0, Math.min(479, Math.round(y))) * 640 + Math.max(0, Math.min(639, Math.round(x)))) * 3, d = fonte.img.d;
          const [hh, ss, bb] = V.rgbParaHsb(d[i], d[i + 1], d[i + 2]);
          Object.assign(ex, { h: Math.round(hh), s: Math.round(ss), b: Math.round(bb), r: d[i], g: d[i + 1], bl: d[i + 2] });
          APP.visor.aoClicar = null; $("#cvImg").classList.remove("pegar");
          aplicar(); montar();
        };
      });
      const p3 = (n) => String(n).padStart(3, "0");
      corpo.append(subTit(L("Selecionar cor", "Select Color")),
        subCont(linha(L("Modo", "Mode"), seletor([["cinza", L("Cinza", "Gray")], ["corBin", L("Cor para binário", "Color to Binary")], ["corCinza", L("Cor para cinza", "Color to Gray")]], ex.modo, (v) => { ex.modo = v; aplicar(); montar(); }, 180)),
          h("div", { style: { display: "flex", gap: "30px", alignItems: "center", margin: "8px 0 10px 14px" } }, amostra, h("span", { style: { display: "flex" } }, pegar, h("button", { type: "button", class: "b-claro", disabled: true, style: { width: "66px", height: "34px" } }, L("Omitir", "Omit"))),
            h("button", { type: "button", class: "b-claro", disabled: true, style: { width: "66px", height: "34px", marginLeft: "-16px" } }, L("Voltar", "Back"))),
          h("div", { style: { marginLeft: "14px", lineHeight: "24px" } }, "H,  S,  B", h("br"), cor ? `=  ( ${p3(ex.h)} ,  ${p3(ex.s)} ,  ${p3(ex.b)} )` : "=  ( - - - ,  - - - ,  - - - )")));
      const cont = subCont();
      const num = (k, t, a, b, dec) => linha(t, campoValor({ valor: ex[k], min: a, max: b, dec: dec || 0, largura: 70, titulo: t }, (v) => { ex[k] = v; aplicar(); montar(); }));
      if (ex.modo === "corBin") {
        cont.append(h("div", { class: "sub-hsb" }, L("Matiz", "Hue"), faixa("linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)", ex.h - ex.tolH, ex.h + ex.tolH, 359)),
          num("h", L("Matiz H (0-359)", "Hue H (0-359)"), 0, 359), num("tolH", L("Tolerância de H (±)", "H tolerance (±)"), 0, 180),
          h("div", { class: "sub-hsb" }, L("Saturação", "Saturation"), faixa(`linear-gradient(90deg,#fff,hsl(${ex.h},100%,50%))`, ex.s - ex.tolS, ex.s + ex.tolS, 255)),
          num("s", L("Saturação S (0-255)", "Saturation S (0-255)"), 0, 255), num("tolS", L("Tolerância de S (±)", "S tolerance (±)"), 0, 255),
          h("div", { class: "sub-hsb" }, L("Brilho", "Brightness"), faixa(`linear-gradient(90deg,#000,hsl(${ex.h},100%,50%))`, ex.b - ex.tolB, ex.b + ex.tolB, 255)),
          num("b", L("Brilho B (0-255)", "Brightness B (0-255)"), 0, 255), num("tolB", L("Tolerância de B (±)", "B tolerance (±)"), 0, 255));
      } else if (ex.modo === "corCinza") {
        cont.append(num("r", "R (0-255)", 0, 255), num("g", "G (0-255)", 0, 255), num("bl", "B (0-255)", 0, 255), num("ganho", L("Ganho", "Gain"), 0.1, 10, 2));
      } else cont.append(h("div", { class: "sub-nota" }, L("Cinza: usa a média de R, G e B (256 tons). Escolha um modo de cor para separar a peça pela cor.", "Gray: uses the average of R, G and B (256 levels). Select a color mode to separate the part by color.")));
      if (cor) cont.append(h("div", { class: "sub-nota" }, ex.modo === "corBin" ? L("A cor dentro da faixa vira branco e o resto, preto. Toque em Pegar e depois na imagem.", "The color inside the range becomes white, the rest black. Click Pick, then the image.") : L("Quanto mais parecida com a cor escolhida, mais claro fica o ponto.", "The closer to the specified color, the brighter the pixel.")));
      corpo.append(subTit(L("Faixa de cor", "Color Range")), cont);
    };
    montar();
    if (APP.vista.tipo === "raw1" || APP.vista.tipo === "raw2") { APP.vista.tipoAntes = APP.vista.tipo; }
    subPainel(L("Extrair cores", "Extract Colors"), corpo, [{ texto: "OK", acao: aplicar }, { texto: L("Cancelar", "Cancel"), acao: () => { f.cfg.extrair = antes; previa(); } }]);
  }

  const FILTROS = [["binario", "Binário", "Binary"], ["contraste", "Conversão de contraste", "Contrast Conversion"], ["expandir", "Expandir", "Expand"], ["contrair", "Contrair", "Shrink"],
    ["removerEscuro", "Remover ruído escuro", "Remove Dark Noise"], ["removerClaro", "Remover ruído claro", "Remove Bright Noise"], ["mediana", "Mediana", "Median"], ["media", "Média", "Average"]];
  function dlgRealce() {
    const f = APP.edicao.f;
    const antes = copia(f.cfg.realce || []);
    const lista = copia(f.cfg.realce || []);
    let sel = -1;
    const corpo = h("div", { style: { height: "100%", display: "flex", flexDirection: "column" } });
    const aplicar = () => { f.cfg.realce = copia(lista); previa(); };
    const bt = (c, tit, acao, w) => h("button", { type: "button", class: "b-claro", title: tit, style: { width: (w || 26) + "px", height: "25px", padding: "0", marginLeft: "3px" }, onclick: acao }, c);
    const parametros = (fl) => {
      const box = h("div", { class: "sub-grade", style: { padding: "6px 0 2px 26px" } });
      const num = (k, t, a, b, dec = 0) => box.append(h("span", null, t), campoValor({ valor: fl[k], min: a, max: b, dec, largura: 70, titulo: t }, (v) => { fl[k] = v; aplicar(); }));
      if (fl.tipo === "binario") { num("lo", L("Limite inferior", "Lower"), 0, 255); num("up", L("Limite superior", "Upper"), 0, 255); }
      else if (fl.tipo === "contraste") { num("offset", "Offset", -255, 255); num("span", "Span", 0, 10, 2); }
      else { num("tam", L("Tamanho (3 a 9)", "Size (3 to 9)"), 3, 9); num("vezes", L("Vezes", "Count"), 1, 9); }
      return box;
    };
    const montar = () => {
      corpo.innerHTML = "";
      const add = bt(h("span", { style: { display: "flex", alignItems: "center", gap: "5px", justifyContent: "center" } }, h("b", { style: { fontSize: "16px", lineHeight: "1" } }, "+"), L("Adic.", "Add")), "", (ev) => DLG.menu(ev.currentTarget, FILTROS.map(([id, pt, en]) => ({ texto: APP.idioma === "en" ? en : pt, acao: () => { lista.push(id === "binario" ? { tipo: id, lo: 128, up: 255 } : id === "contraste" ? { tipo: id, offset: 0, span: 1.5 } : { tipo: id, tam: 3, vezes: 1 }); sel = lista.length - 1; aplicar(); montar(); } })), { semIcone: true, largura: 190 }), 60);
      corpo.append(subTit(L("Tipo de filtro a executar", "Execute Filter Type"), add,
        bt(svg(IC.lixo, 14, 14), L("Excluir", "Delete"), () => { if (sel >= 0) { lista.splice(sel, 1); sel = -1; aplicar(); montar(); } }),
        bt("▲", L("Subir", "Up"), () => { if (sel > 0) { [lista[sel - 1], lista[sel]] = [lista[sel], lista[sel - 1]]; sel--; aplicar(); montar(); } }),
        bt("▼", L("Descer", "Down"), () => { if (sel >= 0 && sel < lista.length - 1) { [lista[sel + 1], lista[sel]] = [lista[sel], lista[sel + 1]]; sel++; aplicar(); montar(); } })));
      const cx = h("div", { class: "sub-filtros" });
      lista.forEach((fl, i) => {
        const cb = h("input", { type: "checkbox", checked: fl.ativo !== false });
        cb.addEventListener("change", () => { fl.ativo = cb.checked; aplicar(); });
        const nome = FILTROS.find((x) => x[0] === fl.tipo);
        const it = h("div", { class: "it" + (i === sel ? " sel" : "") }, h("div", { class: "l" }, cb, `${i + 1}.  ${nome ? (APP.idioma === "en" ? nome[2] : nome[1]) : fl.tipo}`), i === sel ? parametros(fl) : null);
        it.addEventListener("click", (e) => { if (e.target !== cb && i !== sel) { sel = i; montar(); } });
        cx.append(it);
      });
      if (!lista.length) cx.append(h("div", { class: "sub-nota", style: { padding: "14px" } }, L("Nenhum filtro. Toque em + Adic. Os filtros são aplicados em ordem, de cima para baixo, sobre a imagem já convertida pelo Extrair cores.", "No filter. Click + Add. Filters are applied in order, from the top, on the image converted by the color extraction.")));
      corpo.append(cx);
    };
    montar();
    subPainel(L("Realçar imagem", "Image Enhance"), corpo, [{ texto: "OK", acao: aplicar }, { texto: L("Cancelar", "Cancel"), acao: () => { f.cfg.realce = antes; previa(); } }]);
  }

  // ------------------------------------------------------------------
  // Biblioteca do OCR (manual 2-353): registro em lote dos caracteres
  // ------------------------------------------------------------------
  function dlgBiblioteca() {
    const e = APP.edicao;
    const corpo = h("div", { style: { height: "100%", display: "flex", flexDirection: "column" } });
    const recarregar = () => setTimeout(() => emitir("pedir_biblioteca", (x) => { bibUsuario = x || []; montar(); previa(); }), 150);
    const montar = () => {
      corpo.innerHTML = "";
      const ext = e.res && e.res.extraidos ? e.res.extraidos : [];
      const reg = h("button", { type: "button", class: "b-claro", style: { height: "28px", padding: "0 14px" }, disabled: !ext.length }, L("Registrar em lote", "Register (Batch)"));
      reg.addEventListener("click", () => {
        tecladoTexto({ titulo: L(`Digite os ${ext.length} caracteres na ordem (sem espaços)`, `Type the ${ext.length} characters in order (no spaces)`), valor: (e.res.valores.texto || "").replace(/\n/g, "").replace(/\?/g, ""), max: 60 }, (v) => {
          const t = (v || "").replace(/\s/g, "");
          if (t.length !== ext.length) { DLG.mensagem(L(`Foram digitados ${t.length} caracteres, mas há ${ext.length} extraídos.`, `${t.length} characters typed, but ${ext.length} extracted.`)); return; }
          emitir("ocr_registrar", ext.map((x, i) => ({ c: t[i], vet: x.vet })), (n) => {
            emitir("pedir_biblioteca", (b) => { bibUsuario = b || []; previa(); montar(); });
            DLG.mensagem(L(`${n} caractere(s) registrado(s).`, `${n} character(s) registered.`));
          });
        });
      });
      corpo.append(subTit(L("Biblioteca 0", "Library 0")),
        subCont(h("div", { class: "sub-nota" }, L("Fonte matricial da impressora da cena (fixa) + os caracteres que você registrar. Para fotos próprias, registre os caracteres da sua imagem em lote.", "Printer dot-matrix font of the scene (fixed) + characters you register. For your own photos, register the characters in batch.")),
          linha(L(`Caracteres extraídos agora: ${ext.length}`, `Characters extracted now: ${ext.length}`), reg)),
        subTit(L(`Caracteres registrados: ${bibUsuario.length}`, `Registered characters: ${bibUsuario.length}`),
          h("button", { type: "button", class: "b-claro", style: { height: "25px", padding: "0 8px" }, disabled: !bibUsuario.length, onclick: () => DLG.confirmar(L("Excluir todos os caracteres registrados?", "Delete all registered characters?"), () => { emitir("ocr_biblioteca", "limpar"); recarregar(); }) }, L("Excluir todos", "Delete All"))));
      const cx = h("div", { class: "sub-filtros" });
      bibUsuario.forEach((b, i) => cx.append(h("div", { class: "it" }, h("div", { class: "l" }, h("span", { style: { width: "30px", color: "#555" } }, i), h("b", { style: { width: "34px", fontSize: "14px" } }, b.c), h("span", { style: { flex: 1, color: "#888" } }, b.ativo === false ? L("desabilitado", "disabled") : ""),
        h("button", { type: "button", class: "b-claro", style: { height: "22px", padding: "0 8px" }, onclick: () => { emitir("ocr_biblioteca", "alternar", i); recarregar(); } }, L("Hab./Desab.", "On/Off")),
        h("button", { type: "button", class: "b-claro", style: { height: "22px", width: "26px", padding: 0, marginLeft: "3px" }, onclick: () => { emitir("ocr_biblioteca", "excluir", i); recarregar(); } }, svg(IC.lixo, 13, 13))))));
      corpo.append(cx);
    };
    montar();
    subPainel(L("Ajustes da biblioteca", "Library Settings"), corpo, [{ texto: L("Fechar", "Close") }]);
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
      info.append(h("span", null, L("Tempo unitário", "Unit Time")), h("span", { class: "v" }, r ? (r.tempoMs * 0.25).toFixed(1).replace(".", ". ") + "ms" : "- - . - ms"), h("span"), h("span"));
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
