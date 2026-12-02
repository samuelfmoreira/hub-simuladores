/* =====================================================================
   PAINEL DO SIMULADOR (o que não existe no equipamento real): peça na
   frente da câmera, defeitos, fotos, disparo, sinais e mapa de bytes
   ===================================================================== */
"use strict";

const PAINEL = (() => {
  let chave = "", chaveHex = "", editando = false;
  const g = () => $("#gaveta");

  function render() {
    const est = APP.est;
    if (!est || g().hidden) return;
    const k = JSON.stringify([est.tipo, est.programa.numero, est.mundo, est.peca, est.falhas, est.cenarios, est.config.autoDisparo, est.config.autoIntervaloMs, est.mapa, APP.sessaoId, est.externo]);
    if (k !== chave && !editando) { chave = k; montar(); }
    sinais();
    hex();
  }

  function montar() {
    const est = APP.est, G = g();
    G.innerHTML = "";
    G.dataset.tipo = est.tipo;
    // ---------- Peça ----------
    const sp = h("section", { class: "sp" }, h("h2", null, "Peça na frente da câmera"));
    if (est.externo) {
      sp.append(h("div", { class: "aviso-celula" },
        h("strong", null, "Ligado à célula robótica 3D"),
        h("span", null, est.externo.compativel
          ? (est.externo.presente ? "A câmera vê a peça que está na esteira da célula (posição, ângulo, defeito e iluminação vêm de lá)." : "Sem peça sob a câmera na célula: um disparo agora fotografa a esteira vazia.")
          : "Os programas 041 e 042 não usam a peça da célula. Carregue um programa genérico (043 a 048).")));
    }
    if (est.tipo === "geral") pecaGeral(sp); else pecaAntiga(sp);
    G.append(sp);
    // ---------- Disparo ----------
    const auto = h("input", { type: "checkbox", checked: est.config.autoDisparo });
    const intv = h("input", { type: "number", min: 300, step: 100, value: est.config.autoIntervaloMs });
    const enviar = () => emitir("set_config", { autoDisparo: auto.checked, autoIntervaloMs: Number(intv.value) });
    auto.addEventListener("change", enviar); intv.addEventListener("change", enviar);
    const flash = h("input", { type: "checkbox", checked: APP.flash !== false });
    flash.addEventListener("change", () => { APP.flash = flash.checked; });
    G.append(h("section", { class: "sp" }, h("h2", null, "Disparo"),
      h("div", { class: "linha" }, h("label", { class: "opcao" }, auto, "Automático a cada"), intv, "ms"),
      h("p", { class: "ajuda" }, "O disparo automático só age no modo Execução (como um sensor de presença na esteira)."),
      h("button", { type: "button", class: "btn", onclick: () => emitir("disparar", true) }, "Disparar em todas as câmeras"),
      h("label", { class: "opcao bloco" }, flash, "Efeito de flash da iluminação a cada trigger")));
    // ---------- Sinais ----------
    G.append(h("section", { class: "sp" }, h("h2", null, "Sinais EtherNet/IP"),
      h("div", { class: "grupo-sinais" }, h("h3", null, "Do CLP ", h("small", null, "assembly 101")), h("ul", { class: "leds", id: "ledsClp" })),
      h("div", { class: "grupo-sinais" }, h("h3", null, "Para o CLP ", h("small", null, "assembly 100")), h("ul", { class: "leds", id: "ledsCam" })),
      h("div", { class: "grupo-sinais" }, h("h3", null, "Área de bits ", h("small", null, "bytes 4 a 11")), h("ul", { class: "leds", id: "ledsJulg" })),
      h("div", { class: "conexao-io", id: "conexaoIO" })));
    // ---------- Mapa ----------
    const tb = h("tbody");
    est.mapa.forEach((m) => tb.append(h("tr", null, h("td", { class: "num" }, `${m.byteInicial}..${m.byteFinal}`), h("td", { class: "num" }, m.resultData ? "RD" + m.resultData : ""), h("td", null, m.nome), h("td", null, m.tipoDado))));
    G.append(h("section", { class: "sp" }, h("h2", null, "Mapa da área de bytes (para o CLP)"),
      h("p", { class: "ajuda" }, `Mínimo no scanner: ${est.bytesNecessarios} bytes de entrada (assembly 100). Bits de julgamento nos bytes 4 a 11. Altere em Saída > EtherNet/IP.`),
      h("table", { class: "mapa-tab" }, h("thead", null, h("tr", null, h("th", null, "Bytes"), h("th", null, ""), h("th", null, "Dado"), h("th", null, "Formato"))), tb)));
    // ---------- Hex ----------
    G.append(h("section", { class: "sp" }, h("h2", null, "Assembly 100 (entrada do CLP)"), h("div", { class: "hex-rolagem" }, h("table", { class: "hex", id: "tabelaHex" }))));
    // ---------- Eventos ----------
    const log = h("ol", { class: "log-lista", id: "logLista" });
    (APP.logs || []).forEach((l) => log.append(h("li", { class: /ERRO/.test(l) ? "erro" : "" }, l)));
    G.append(h("section", { class: "sp" }, h("div", { class: "sp-cab" }, h("h2", null, "Eventos"), h("button", { type: "button", class: "btn btn-pequeno", onclick: () => { APP.logs = []; log.innerHTML = ""; } }, "Limpar")), log));
    chaveHex = "";
  }

  function pecaGeral(sp) {
    const est = APP.est, m = est.mundo;
    sp.append(h("div", { class: "seg" },
      h("button", { type: "button", class: m.fonte === "cena" ? "sel" : "", onclick: () => emitir("set_mundo", { fonte: "cena" }) }, "Peças geradas"),
      h("button", { type: "button", class: m.fonte === "foto" ? "sel" : "", onclick: () => emitir("set_mundo", { fonte: "foto" }), disabled: !m.fotos.length && false }, `Fotos (${m.fotos.length})`)));
    if (m.fonte === "cena") {
      sp.append(h("div", { class: "cenas" }, est.cenas.map((c) => h("button", { type: "button", class: c.id === m.cena ? "sel" : "", onclick: () => emitir("set_mundo", { cena: c.id }) }, c.nome.pt))));
      const cena = est.cenas.find((c) => c.id === m.cena);
      if (cena && cena.defeitos.length) {
        sp.append(h("p", { class: "ajuda" }, "Defeitos na próxima peça (marque um ou mais):"));
        sp.append(h("div", { class: "chips" }, cena.defeitos.map((d) => {
          const on = !!m.defeitos[d.id];
          const cb = h("input", { type: "checkbox", checked: on });
          cb.addEventListener("change", () => emitir("set_mundo", { defeitos: { ...m.defeitos, [d.id]: cb.checked } }));
          return h("label", { class: on ? "on" : "" }, cb, d.pt);
        })));
        sp.append(h("button", { type: "button", class: "btn btn-pequeno", onclick: () => emitir("set_mundo", { defeitos: {} }) }, "Peça boa (sem defeitos)"));
      }
      if (m.cena === "etiqueta") {
        const val = h("input", { type: "text", value: (m.dados && m.dados.validade) || "VAL 29/11/27", maxlength: 14 });
        const lote = h("input", { type: "text", value: (m.dados && m.dados.lote) || "L2611A 14:32", maxlength: 14 });
        [val, lote].forEach((i) => { i.addEventListener("focus", () => { editando = true; }); i.addEventListener("blur", () => { editando = false; emitir("set_mundo", { dados: { validade: val.value, lote: lote.value } }); }); });
        sp.append(h("div", { class: "linha2", style: { marginTop: "10px" } }, h("label", { class: "campo" }, h("span", null, "Texto da validade"), val), h("label", { class: "campo" }, h("span", null, "Texto do lote"), lote)));
      }
      const pos = h("input", { type: "number", min: 0, max: 60, step: 1, value: m.variacao.pos });
      const ang = h("input", { type: "number", min: 0, max: 45, step: 0.5, value: m.variacao.ang });
      const env = () => emitir("set_mundo", { variacao: { pos: Number(pos.value), ang: Number(ang.value) } });
      pos.addEventListener("change", env); ang.addEventListener("change", env);
      sp.append(h("div", { class: "linha2", style: { marginTop: "10px" } }, h("label", { class: "campo" }, h("span", null, "Variação de posição (± px)"), pos), h("label", { class: "campo" }, h("span", null, "Variação de ângulo (± graus)"), ang)));
      const al = h("input", { type: "checkbox", checked: m.aleatorio.ativo });
      const pct = h("input", { type: "number", min: 0, max: 100, value: m.aleatorio.pctNg });
      const env2 = () => emitir("set_mundo", { aleatorio: { ativo: al.checked, pctNg: Number(pct.value) } });
      al.addEventListener("change", env2); pct.addEventListener("change", env2);
      sp.append(h("div", { class: "linha" }, h("label", { class: "opcao" }, al, "Produção: defeito aleatório em"), pct, "% das peças"));
      sp.append(h("p", { class: "ajuda" }, "Com a produção ligada, cada peça sorteia um defeito da lista (ignora as marcações acima). Bom para deixar o CLP separando peças."));
    } else {
      fotosUI(sp);
    }
  }

  function fotosUI(sp) {
    const est = APP.est, m = est.mundo;
    const arq = h("input", { type: "file", accept: "image/*", multiple: true });
    arq.addEventListener("change", async () => {
      for (const f of arq.files) await enviarFoto(f);
      arq.value = "";
    });
    sp.append(h("p", { class: "ajuda" }, "Carregue fotos (JPG/PNG) da sua peça. Elas são ajustadas para 640 x 480, como a câmera VGA, e viram a imagem capturada a cada trigger."),
      h("label", { class: "btn btn-primario", style: { display: "inline-block" } }, "Carregar fotos...", h("span", { hidden: true }, arq)));
    const modo = h("select", null, h("option", { value: "fixa" }, "Sempre a foto escolhida"), h("option", { value: "sequencia" }, "Em sequência (uma por trigger)"));
    modo.value = m.fotoModo;
    modo.addEventListener("change", () => emitir("set_mundo", { fotoModo: modo.value }));
    sp.append(h("div", { class: "linha", style: { marginTop: "8px" } }, "Captura:", modo));
    const grade = h("div", { class: "fotos" });
    m.fotos.forEach((f) => {
      const cv = h("canvas", { width: 160, height: 120 });
      const b = h("div", { class: "foto" + (f.id === m.fotoAtual ? " sel" : ""), title: f.nome }, cv, h("span", null, f.nome),
        h("button", { type: "button", class: "x", title: "Remover", onclick: (e) => { e.stopPropagation(); emitir("foto_remover", f.id); } }, "×"));
      b.addEventListener("click", () => emitir("set_mundo", { fotoAtual: f.id }));
      grade.append(b);
      IMG.mini(cv, { foto: f.id }, null);
    });
    sp.append(grade);
    if (!m.fotos.length) sp.append(h("p", { class: "ajuda" }, "Nenhuma foto ainda."));
  }

  function enviarFoto(arquivo) {
    return new Promise((res) => {
      const url = URL.createObjectURL(arquivo);
      const im = new Image();
      im.onload = async () => {
        const cv = document.createElement("canvas");
        cv.width = 640; cv.height = 480;
        const c = cv.getContext("2d");
        c.fillStyle = "#000"; c.fillRect(0, 0, 640, 480);
        const esc = Math.max(640 / im.width, 480 / im.height);      // preenche (corta as sobras), como o campo de visão
        const w = im.width * esc, hh = im.height * esc;
        c.drawImage(im, (640 - w) / 2, (480 - hh) / 2, w, hh);
        const d = c.getImageData(0, 0, 640, 480).data;
        const rgb = new Uint8Array(640 * 480 * 3);
        for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2]; }
        URL.revokeObjectURL(url);
        try {
          await fetch(`/api/foto?camera=${encodeURIComponent(APP.sessaoId)}&nome=${encodeURIComponent(arquivo.name)}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: rgb });
        } catch (_) { /* servidor fora */ }
        res();
      };
      im.onerror = () => { URL.revokeObjectURL(url); res(); };
      im.src = url;
    });
  }

  // Programas 041/042 (aulas anteriores): cenários e falhas de sempre
  function pecaAntiga(sp) {
    const est = APP.est;
    sp.append(h("p", { class: "ajuda" }, est.tipo === "etiqueta" ? "Programa 041: etiqueta com 1 QR maior e 5 menores." : "Programa 042: flange com furo central e 6 furos."));
    sp.append(h("div", { class: "cenarios" }, est.cenarios.map((c) => h("button", { type: "button", class: "btn btn-pequeno", onclick: () => emitir("cenario", c.id, false) }, c.rotulo))));
    if (est.tipo === "etiqueta") {
      sp.append(h("p", { class: "ajuda" }, "Simular falhas (código coberto, peça fora de posição):"));
      sp.append(h("div", { class: "chips" }, est.nomesFalha.map((n, i) => {
        const cb = h("input", { type: "checkbox", checked: !!est.falhas[i] });
        cb.addEventListener("change", () => { const l = [...est.falhas]; l[i] = cb.checked; emitir("set_falhas", l); });
        return h("label", { class: est.falhas[i] ? "on" : "" }, cb, n);
      })));
      const p = est.peca;
      sp.append(h("p", { class: "ajuda" }, `QR maior: ${p.maior}`), h("p", { class: "ajuda" }, `QR menores: ${p.menores.join(" | ")}`));
    } else {
      const p = est.peca;
      const ext = h("input", { type: "number", step: 0.01, value: p.diamExt }), int = h("input", { type: "number", step: 0.01, value: p.diamInt }), fu = h("input", { type: "number", step: 1, min: 0, max: 12, value: p.furos });
      const pres = h("input", { type: "checkbox", checked: p.presente }), fora = h("input", { type: "checkbox", checked: p.foraPosicao });
      sp.append(h("div", { class: "linha2" }, h("label", { class: "campo" }, h("span", null, "Ø externo real (mm)"), ext), h("label", { class: "campo" }, h("span", null, "Ø interno real (mm)"), int), h("label", { class: "campo" }, h("span", null, "Nº de furos"), fu)),
        h("div", { class: "linha" }, h("label", { class: "opcao" }, pres, "Peça presente"), h("label", { class: "opcao" }, fora, "Fora de posição")),
        h("button", { type: "button", class: "btn btn-primario", onclick: () => emitir("set_peca", { diamExt: Number(ext.value), diamInt: Number(int.value), furos: Number(fu.value), presente: pres.checked, foraPosicao: fora.checked }) }, "Aplicar peça"));
    }
  }

  const led = (rot, on, cls = "") => h("li", { class: `${cls}${on ? " on" : ""}` }, rot);
  function sinais() {
    const est = APP.est, s = est.sinais, c = est.clp;
    const a = $("#ledsClp"); if (!a) return;
    a.replaceChildren(led("RUN", c.conectado && c.run), led("TRG1", c.trg1), led("Result ack", c.resultAck), led("Error reset", c.errorReset));
    $("#ledsCam").replaceChildren(led("READY1", s.run && s.ready1 && !s.carregando), led("ACK1", s.ack1), led("BUSY", s.busy || s.carregando, "atencao"), led("Result ready", s.resultReady), led("Result OR", s.resultOR, "ng"), led("ERROR", s.erro, "ng"), led("RUN", s.run));
    const linhas = (est.config.saidas || []).map((l) => led(`${String(l.byte).padStart(4, "0")}:bit${l.bit} ${l.item === "STATUS" ? "Status Total" : l.item} ${l.tempo}`, ((est.bitsSaida[l.byte - 4] >> l.bit) & 1) === 1, l.tempo === "NG" ? "ng" : ""));
    $("#ledsJulg").replaceChildren(...(linhas.length ? linhas : [h("li", null, "nenhuma linha")]));
    const box = $("#conexaoIO"), cx = (APP.eip && APP.eip.conexoes) || [];
    if (!cx.length) { box.className = "conexao-io"; box.textContent = "Sem conexão de I/O aberta por um CLP."; return; }
    box.className = "conexao-io ativa";
    box.replaceChildren(...cx.map((k) => h("div", null, h("h3", null, "Conexão: " + k.tipo),
      h("dl", { class: "dados" }, h("dt", null, "Scanner"), h("dd", null, k.ipOrigem), h("dt", null, "RPI"), h("dd", null, `${k.rpiMs} ms`), h("dt", null, "Tamanhos"), h("dd", null, `entrada ${k.tamanhoT2O} B, saída ${k.tamanhoO2T} B`),
        h("dt", null, "Pacotes"), h("dd", null, `${k.rx} rx / ${k.tx} tx`), h("dt", null, "Timeout CLP"), h("dd", null, `${k.timeoutClpMs} ms`)),
      k.tamanhoT2O < est.bytesNecessarios ? h("span", { class: "aviso" }, `Entrada com ${k.tamanhoT2O} bytes: aumente para pelo menos ${est.bytesNecessarios} no scanner.`) : null)));
  }

  function hex() {
    const est = APP.est, t = $("#tabelaHex");
    if (!t) return;
    const b = est.bytes || [];
    const k = b.join(",");
    if (k === chaveHex) return;
    chaveHex = k;
    const regiao = (o) => (o <= 3 ? "r-status" : o <= 11 ? "r-julg" : o <= 23 ? "r-cont" : est.mapa.some((m) => o >= m.byteInicial && o <= m.byteFinal) ? (est.mapa.findIndex((m) => o >= m.byteInicial && o <= m.byteFinal) % 2 ? "r-qr-b" : "r-qr-a") : "");
    const linhas = [h("tr", null, h("th", null, "Byte"), ...[...Array(16).keys()].map((c) => h("th", null, c.toString(16).toUpperCase())), h("th", null, "ASCII"))];
    for (let l = 0; l < b.length; l += 16) {
      let a = "";
      const tds = [];
      for (let c = 0; c < 16; c++) {
        const v = b[l + c];
        if (v === undefined) { tds.push(h("td")); continue; }
        tds.push(h("td", { class: regiao(l + c) + (v ? " nz" : "") }, v.toString(16).padStart(2, "0").toUpperCase()));
        a += v >= 32 && v <= 126 ? String.fromCharCode(v) : "·";
      }
      linhas.push(h("tr", null, h("td", { class: "off" }, l), ...tds, h("td", { class: "ascii" }, a)));
    }
    t.replaceChildren(...linhas);
  }

  function log(linha) {
    APP.logs = APP.logs || [];
    APP.logs.push(linha);
    if (APP.logs.length > 300) APP.logs.shift();
    const l = $("#logLista");
    if (!l) return;
    l.append(h("li", { class: /ERRO/.test(linha) ? "erro" : "" }, linha));
    while (l.children.length > 300) l.firstChild.remove();
    l.scrollTop = l.scrollHeight;
  }

  return { render, log, forcar: () => { chave = ""; } };
})();
