/* =====================================================================
   APLICAÇÃO: conexão com o simulador, abas das câmeras e escala da tela
   ===================================================================== */
"use strict";

(function () {
  const sock = io();
  APP.sock = sock;
  APP.flash = true;

  // Tela do CV-X (1024 x 768) escalada para caber no palco
  function escala() {
    const p = $("#palco"), w = p.clientWidth, hh = p.clientHeight;
    const k = Math.min(w / 1024, hh / 768);
    $("#cvx").style.transform = `translate(${Math.max(0, (w - 1024 * k) / 2)}px, ${Math.max(0, (hh - 768 * k) / 2)}px) scale(${k})`;
  }
  new ResizeObserver(escala).observe($("#palco"));
  escala();

  $("#btnGaveta").addEventListener("click", () => {
    const g = $("#gaveta");
    g.hidden = !g.hidden;
    $("#btnGaveta").setAttribute("aria-expanded", String(!g.hidden));
    PAINEL.forcar();
    PAINEL.render();
    setTimeout(escala, 30);
  });
  $("#btnNovaCamera").addEventListener("click", dlgNovaCamera);

  let ultimaSessao = null, ultimoPrograma = null, ultimoQuando = 0;
  sock.on("estado", (g) => {
    APP.geral = g;
    APP.camera = g.camera || null;
    APP.eip = g.eip;
    desenharSessoes(g);
    if (!g.sessao) return;
    const idioma = (g.sessao.global && g.sessao.global.idioma) || "pt";
    const mudouIdioma = idioma !== APP.idioma;
    APP.idioma = idioma;
    if (g.sessaoId !== ultimaSessao || g.sessao.programa.numero !== ultimoPrograma) {
      if (g.sessaoId !== ultimaSessao) { APP.edicao = null; DLG.fecharTodos(); }
      ultimaSessao = g.sessaoId; ultimoPrograma = g.sessao.programa.numero;
      APP.imgSel = null; APP.ferrSel = null; APP.vista.fonte = "atual";
      if (APP.edicao) { APP.edicao = null; }
    }
    APP.sessaoId = g.sessaoId;
    APP.est = g.sessao;
    if (APP.est.modo !== "programacao" && APP.edicao) { APP.edicao = null; }
    if (mudouIdioma) { TELA.montar(); DLG.fecharTodos(); }
    TELA.render(mudouIdioma);
    TELA.desenharFaixaImg();
    PAINEL.render();
    // captura contínua (modo configuração)
    const u = APP.est.ultimaLeitura;
    if (u && u.quando !== ultimoQuando) {
      ultimoQuando = u.quando;
      if (APP.continuo && APP.est.modo === "programacao" && !APP.edicao) setTimeout(() => { if (APP.continuo) emitir("disparar"); }, 250);
    }
  });
  sock.on("flash", () => { if (APP.flash && APP.visor) APP.visor.flash(); });
  sock.on("log", ({ linha }) => PAINEL.log(linha));
  sock.on("disconnect", () => { if (APP.visor) APP.visor.mensagem("Simulador desconectado. Verifique se ele ainda está aberto."); });

  // Abas das câmeras (cada uma é um controlador com o próprio IP)
  function desenharSessoes(g) {
    const online = g.sessoes.filter((x) => x.online), run = online.filter((x) => x.run);
    $("#statusEip").dataset.estado = !online.length ? "aguardando" : run.length ? "run" : "idle";
    $("#statusEipTexto").textContent = !online.length ? "AGUARDANDO CLP" : `${online.length} de ${g.sessoes.length} câmera${g.sessoes.length > 1 ? "s" : ""} com CLP`;
    const lista = $("#listaSessoes");
    lista.replaceChildren(...g.sessoes.map((x) => {
      const aba = h("div", { class: "aba", role: "tab", tabindex: 0, "aria-selected": String(x.id === g.sessaoId), dados: { estado: !x.online ? "offline" : x.run ? "run" : "idle" }, title: `${x.nome}: ${x.ip === "0.0.0.0" ? "todos os IPs" : x.ip}${x.clp ? ", CLP " + x.clp : ""}` },
        h("span", { class: "led" }), h("span", null, x.nome), h("span", { class: "aba-ip" }, x.ip === "0.0.0.0" ? "todos os IPs" : x.ip),
        x.erroRede ? h("span", { class: "aba-erro" }, "ERRO DE REDE") : h("span", { class: "aba-info" }, `${!x.online ? "sem CLP" : x.modo === "programacao" ? "SETUP" : x.run ? "RUN" : "IDLE"} · ${pad3(x.programa)}`),
        x.ultimo ? h("span", { class: "aba-ult " + x.ultimo }, x.ultimo === "ok" ? "OK" : "NG") : null,
        !x.online && g.sessoes.length > 1 ? h("button", { type: "button", class: "aba-remover", title: "Remover câmera", onclick: (e) => { e.stopPropagation(); if (confirm(`Remover ${x.nome}?`)) emitir("remover_sessao", x.id); } }, "×") : null);
      aba.addEventListener("click", () => { if (x.id !== g.sessaoId) emitir("selecionar_sessao", x.id); });
      return aba;
    }));
  }

  function dlgNovaCamera() {
    const g = APP.geral;
    if (!g) return;
    const livres = g.rede.ips.filter((i) => !g.ipsEmUso.includes(i.ip));
    let ip = livres.length ? livres[0].ip : "", nome = `Câmera ${g.sessoes.length + 1}`;
    const sel = h("select", { class: "val", style: { width: "260px" } }, livres.length ? livres.map((i) => h("option", { value: i.ip }, `${i.ip} (${i.interface})`)) : h("option", { value: "" }, "nenhum IP livre neste PC"));
    sel.addEventListener("change", () => { ip = sel.value; });
    DLG.abrir({ titulo: "Adicionar câmera (simulador)", largura: 560, altura: 300,
      corpo: h("div", null, h("div", { class: "aviso-cv" }, "Cada câmera é um controlador CV-X separado, com IP próprio e um CLP dono. Para ter IPs livres, crie-os na aba Rede do HUB e reinicie o simulador."),
        h("div", { class: "grade-form" }, h("label", null, "Nome"), h("span", null, nome), h("label", null, "IP da nova câmera"), sel)),
      botoes: [{ texto: "Adicionar", primario: true, desab: !livres.length, acao: () => emitir("adicionar_camera", { ip, nome }) }, { texto: "Cancelar" }] });
  }
})();
