/* =====================================================================
   IMAGEM: gera/busca a imagem da câmera, mostra com zoom, desenha os
   gráficos das ferramentas e edita regiões (manual 1-13 e 1-39)
   ===================================================================== */
"use strict";

const IMG = (() => {
  const cache = new Map();
  const fotos = new Map();
  const chave = (d) => JSON.stringify(d);

  async function carregarFoto(id) {
    if (fotos.has(id)) return fotos.get(id);
    const r = await fetch("/api/foto/" + encodeURIComponent(id));
    if (!r.ok) throw new Error("foto não encontrada");
    const buf = new Uint8Array(await r.arrayBuffer());
    fotos.set(id, buf);
    return buf;
  }

  /** Imagem pronta (síncrona) ou null se depende de foto ainda não baixada */
  function sinc(desc, camera) {
    if (!desc) return null;
    const k = chave([desc, camera || null]);
    if (cache.has(k)) return cache.get(k);
    let img;
    if (desc.foto) {
      const buf = fotos.get(desc.foto);
      if (!buf) return null;
      img = V.aplicarCameraFoto(V.imagemDeRgb(buf), desc.camera || camera || {});
    } else img = V.gerarCena({ ...desc, camera: desc.camera || camera || {} });
    img.chave = k;
    if (cache.size > 30) cache.delete(cache.keys().next().value);
    cache.set(k, img);
    return img;
  }
  async function obter(desc, camera) {
    if (desc && desc.foto && !fotos.has(desc.foto)) { try { await carregarFoto(desc.foto); } catch (_) { return null; } }
    return sinc(desc, camera);
  }

  function paraCanvas(img, cv) {
    cv.width = img.w; cv.height = img.h;
    const c = cv.getContext("2d");
    const id = c.createImageData(img.w, img.h);
    for (let i = 0, j = 0; i < img.w * img.h; i++, j += 3) {
      id.data[i * 4] = img.d[j]; id.data[i * 4 + 1] = img.d[j + 1]; id.data[i * 4 + 2] = img.d[j + 2]; id.data[i * 4 + 3] = 255;
    }
    c.putImageData(id, 0, 0);
  }

  // Miniatura (faixa de imagens, referências, ferramentas)
  async function mini(cv, desc, camera, recorte) {
    const img = await obter(desc, camera);
    if (!img) return;
    const tmp = document.createElement("canvas");
    paraCanvas(img, tmp);
    const c = cv.getContext("2d");
    cv.width = cv.clientWidth * 2 || 200; cv.height = cv.clientHeight * 2 || 150;
    c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height);
    if (recorte) {
      const [x0, y0, x1, y1] = recorte;
      const w = x1 - x0, hh = y1 - y0, esc = Math.min(cv.width / w, cv.height / hh);
      c.drawImage(tmp, x0, y0, w, hh, (cv.width - w * esc) / 2, (cv.height - hh * esc) / 2, w * esc, hh * esc);
    } else c.drawImage(tmp, 0, 0, cv.width, cv.height);
  }

  return { sinc, obter, paraCanvas, mini, carregarFoto };
})();

// ---------------------------------------------------------------------
// VISOR: imagem + camada SVG (gráficos e regiões editáveis)
// ---------------------------------------------------------------------
class Visor {
  constructor(caixa) {
    this.caixa = caixa;
    this.palco = h("div", { class: "tela-img" });
    this.cv = h("canvas", { class: "img", width: 640, height: 480 });
    this.ovl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.ovl.setAttribute("class", "ovl");
    this.ovl.setAttribute("viewBox", "0 0 640 480");
    this.ovl.setAttribute("width", 640);
    this.ovl.setAttribute("height", 480);
    this.palco.append(this.cv, this.ovl);
    this.msg = h("div", { class: "msg-img" });
    this.flashEl = h("div", { class: "flash" });
    caixa.append(this.palco, this.flashEl, this.msg);
    this.zoom = 1; this.px = 0; this.py = 0; this.auto = true;
    this.img = null; this.editaveis = []; this.grafs = [];
    this._eventos();
    new ResizeObserver(() => { if (this.auto) this.ajustar(); }).observe(caixa);
  }

  mostrar(img, filtro) {
    this.img = img;
    if (!img) { this.cv.getContext("2d").clearRect(0, 0, 640, 480); return; }
    if (filtro) this._filtrada(img, filtro);
    else IMG.paraCanvas(img, this.cv);
  }

  // Imagem processada (Extract / Filtered) da ferramenta dentro da região
  _filtrada(img, { ferr, binario, reg }) {
    IMG.paraCanvas(img, this.cv);
    const c = this.cv.getContext("2d");
    c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, 0, 640, 480);
    try {
      const R = V.preparar(img, reg, binario === "extrair" ? { extrair: ferr.cfg.extrair } : ferr.cfg, 0);
      const id = c.getImageData(R.x0, R.y0, R.w, R.h);
      const bin = (ferr.motor === "area" || ferr.motor === "blob") && binario !== "extrair";
      const lo = ferr.cfg.bin ? ferr.cfg.bin.lo : 128, up = ferr.cfg.bin ? ferr.cfg.bin.up : 255;
      for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
        if (!V.contem(reg, R.x0 + x + 0.5, R.y0 + y + 0.5)) continue;
        let v = R.g[y * R.w + x];
        if (bin) v = v >= lo && v <= up ? 255 : 0;
        const i = (y * R.w + x) * 4;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      }
      c.putImageData(id, R.x0, R.y0);
    } catch (_) { /* região fora da imagem */ }
  }

  mensagem(t) { this.msg.textContent = t || ""; this.msg.hidden = !t; }
  flash() { this.flashEl.classList.remove("ativo"); void this.flashEl.offsetWidth; this.flashEl.classList.add("ativo"); }

  ajustar() {
    const w = this.caixa.clientWidth, hh = this.caixa.clientHeight;
    if (!w || !hh) return;
    let z = Math.min(w / 640, hh / 480);
    if (z > 0.96 && z < 1.08) z = 1;                       // tela do CV-X: a imagem VGA aparece a 100 %
    this.zoom = z; this.zFit = z;
    this.px = (w - 640 * this.zoom) / 2; this.py = (hh - 480 * this.zoom) / 2;
    this.auto = true;
    this._aplicar();
  }
  zoomPor(f, cx, cy) {
    const w = this.caixa.clientWidth, hh = this.caixa.clientHeight;
    cx = cx ?? w / 2; cy = cy ?? hh / 2;
    const z = Math.min(25, Math.max(0.05, this.zoom * f));
    this.px = cx - ((cx - this.px) * z) / this.zoom;
    this.py = cy - ((cy - this.py) * z) / this.zoom;
    this.zoom = z; this.auto = false;
    this._aplicar();
  }
  _aplicar() {
    this.palco.style.transform = `translate(${this.px}px, ${this.py}px) scale(${this.zoom})`;
    this.ovl.style.setProperty("--esc", 1 / this.zoom);
    if (this.aoZoom) this.aoZoom(this.zoom);
    this._redesenhar();
  }

  // coordenada do ponteiro -> pixel da imagem
  _pt(e) {
    const r = this.caixa.getBoundingClientRect();
    const escTela = r.width / this.caixa.clientWidth || 1;      // a tela do CV-X é escalada
    const x = (e.clientX - r.left) / escTela, y = (e.clientY - r.top) / escTela;
    return [(x - this.px) / this.zoom, (y - this.py) / this.zoom, x, y];
  }

  _eventos() {
    let arraste = null;
    this.caixa.addEventListener("wheel", (e) => {
      e.preventDefault();
      const [, , x, y] = this._pt(e);
      this.zoomPor(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
    }, { passive: false });
    this.caixa.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const [ix, iy, x, y] = this._pt(e);
      if (this.aoClicar) { this.aoClicar(ix, iy); e.preventDefault(); return; }     // escolher cor na imagem
      const alvo = e.target.closest("[data-al]");
      if (alvo && this.editaveis.length) {
        const ed = this.editaveis[Number(alvo.dataset.ed)];
        arraste = { tipo: alvo.dataset.al, ed, ini: [ix, iy], reg0: copia(ed.reg) };
      } else if (e.button === 1 || this.zoom > (this.zFit || 1) * 1.01) {
        arraste = { tipo: "pan", ini: [x, y], p0: [this.px, this.py] };
      }
      if (arraste) { this.caixa.setPointerCapture(e.pointerId); e.preventDefault(); }
    });
    this.caixa.addEventListener("pointermove", (e) => {
      if (!arraste) return;
      const [ix, iy, x, y] = this._pt(e);
      if (arraste.tipo === "pan") {
        this.px = arraste.p0[0] + x - arraste.ini[0]; this.py = arraste.p0[1] + y - arraste.ini[1];
        this.auto = false; this._aplicar(); return;
      }
      const ed = arraste.ed;
      ed.reg = this._mover(arraste.reg0, arraste.tipo, ix - arraste.ini[0], iy - arraste.ini[1], ix, iy);
      this._redesenhar();
      if (ed.aoMudar) ed.aoMudar(ed.reg, false);
    });
    const fim = (e) => {
      if (!arraste) return;
      if (arraste.ed && arraste.ed.aoMudar) arraste.ed.aoMudar(arraste.ed.reg, true);
      arraste = null;
      try { this.caixa.releasePointerCapture(e.pointerId); } catch (_) { /* já solto */ }
    };
    this.caixa.addEventListener("pointerup", fim);
    this.caixa.addEventListener("pointercancel", fim);
  }

  // Movimento das alças (verde = tamanho, vermelha = ângulo, dentro = mover)
  _mover(r0, tipo, dx, dy, ix, iy) {
    const r = copia(r0);
    const lim = (v, a, b) => Math.max(a, Math.min(b, v));
    if (tipo === "mover") {
      if (r.tipo === "ret") { r.x = lim(r0.x + dx, -r.w + 4, 636); r.y = lim(r0.y + dy, -r.h + 4, 476); }
      else { r.cx = r0.cx + dx; r.cy = r0.cy + dy; }
      return r;
    }
    if (r.tipo === "ret") {
      let x0 = r0.x, y0 = r0.y, x1 = r0.x + r0.w, y1 = r0.y + r0.h;
      if (tipo.includes("w")) x0 = Math.min(ix, x1 - 4);
      if (tipo.includes("e")) x1 = Math.max(ix, x0 + 4);
      if (tipo.includes("n")) y0 = Math.min(iy, y1 - 4);
      if (tipo.includes("s")) y1 = Math.max(iy, y0 + 4);
      return { ...r, x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
    }
    if (r.tipo === "retRot" || r.tipo === "elipse") {
      const a = (r0.ang || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const u = (ix - r0.cx) * c + (iy - r0.cy) * s, v = -(ix - r0.cx) * s + (iy - r0.cy) * c;
      if (tipo === "rot") { r.ang = Math.round((Math.atan2(iy - r0.cy, ix - r0.cx) * 180 / Math.PI) * 10) / 10; return r; }
      const kx = r.tipo === "elipse" ? "rx" : "w", ky = r.tipo === "elipse" ? "ry" : "h", f = r.tipo === "elipse" ? 1 : 2;
      if (tipo === "e" || tipo === "w") r[kx] = Math.max(3, Math.round(Math.abs(u) * f));
      if (tipo === "n" || tipo === "s") r[ky] = Math.max(3, Math.round(Math.abs(v) * f));
      return r;
    }
    if (r.tipo === "circ") { r.r = Math.max(3, Math.round(Math.hypot(ix - r0.cx, iy - r0.cy))); return r; }
    if (r.tipo === "anel") {
      const d = Math.round(Math.hypot(ix - r0.cx, iy - r0.cy));
      if (tipo === "r1") r.r1 = Math.max(1, Math.min(d, r.r2 - 3));
      else r.r2 = Math.max(r.r1 + 3, d);
      return r;
    }
    return r;
  }

  definirEditaveis(lista) { this.editaveis = lista || []; this._redesenhar(); }
  definirGraficos(lista) { this.grafs = lista || []; this._redesenhar(); }
  definirPerfil(p) { this.perfil = p; this._redesenhar(); }

  _redesenhar() {
    const S = "http://www.w3.org/2000/svg";
    const o = this.ovl;
    o.innerHTML = "";
    const esc = 1 / this.zoom;
    const el = (tag, at, pai = o) => { const e = document.createElementNS(S, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); pai.append(e); return e; };
    const traco = (w) => w * esc;
    // gráficos de resultado
    for (const g of this.grafs) desenharGrafico(el, g, traco);
    // regiões editáveis
    this.editaveis.forEach((ed, i) => desenharRegiaoEd(el, ed, i, traco));
    // perfil de intensidade (manual 1-15)
    if (this.perfil && this.perfil.dir !== "off" && this.img) desenharPerfil(el, this.img, this.perfil, traco);
  }
}

function caminhoRegiao(r) {
  if (!r) return "";
  if (r.tipo === "ret") return `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`;
  if (r.tipo === "retRot") {
    const a = (r.ang || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = r.w / 2, hh = r.h / 2;
    const p = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [r.cx + u * c - v * s, r.cy + u * s + v * c]);
    return "M" + p.map((q) => q.join(" ")).join("L") + "z";
  }
  if (r.tipo === "circ") return `M${r.cx - r.r} ${r.cy}a${r.r} ${r.r} 0 1 0 ${2 * r.r} 0a${r.r} ${r.r} 0 1 0 ${-2 * r.r} 0z`;
  if (r.tipo === "anel") return caminhoRegiao({ tipo: "circ", cx: r.cx, cy: r.cy, r: r.r2 }) + caminhoRegiao({ tipo: "circ", cx: r.cx, cy: r.cy, r: r.r1 });
  if (r.tipo === "elipse") {
    const pts = [];
    const a = (r.ang || 0) * Math.PI / 180;
    for (let k = 0; k <= 48; k++) { const t = (k / 48) * 2 * Math.PI, u = r.rx * Math.cos(t), v = r.ry * Math.sin(t); pts.push([r.cx + u * Math.cos(a) - v * Math.sin(a), r.cy + u * Math.sin(a) + v * Math.cos(a)]); }
    return "M" + pts.map((q) => q.join(" ")).join("L") + "z";
  }
  return "";
}

function desenharRegiaoEd(el, ed, i, traco) {
  const r = ed.reg;
  if (!r) return;
  const cor = ed.cor || "#1e78ff";
  el("path", { d: caminhoRegiao(r), fill: "rgba(30,120,255,.04)", "fill-rule": "evenodd", stroke: cor, "stroke-width": traco(1.4), "data-al": "mover", "data-ed": i, style: "cursor:move" });
  if (ed.rotulo) el("text", { x: (V.caixa(r)[0]) + 2 * traco(1), y: V.caixa(r)[1] - 4 * traco(1), fill: cor, "font-size": 12 * traco(1) }).textContent = ed.rotulo;
  const al = (x, y, tipo, vermelho) => { el("rect", { x: x - 9 * traco(1), y: y - 9 * traco(1), width: 18 * traco(1), height: 18 * traco(1), fill: "transparent", "data-al": tipo, "data-ed": i, style: "cursor:pointer" }); return el("rect", { x: x - 3.5 * traco(1), y: y - 3.5 * traco(1), width: 7 * traco(1), height: 7 * traco(1), fill: vermelho ? "#ff2020" : "#00ff00", stroke: "none", "data-al": tipo, "data-ed": i, style: "cursor:pointer" }); };
  if (r.tipo === "ret") {
    const x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    [[x0, y0, "nw"], [xm, y0, "n"], [x1, y0, "ne"], [x1, ym, "e"], [x1, y1, "se"], [xm, y1, "s"], [x0, y1, "sw"], [x0, ym, "w"]].forEach(([x, y, t]) => al(x, y, t));
  } else if (r.tipo === "retRot" || r.tipo === "elipse") {
    const a = (r.ang || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const hw = r.tipo === "elipse" ? r.rx : r.w / 2, hh = r.tipo === "elipse" ? r.ry : r.h / 2;
    const P = (u, v) => [r.cx + u * c - v * s, r.cy + u * s + v * c];
    al(...P(hw, 0), "e"); al(...P(-hw, 0), "w"); al(...P(0, -hh), "n"); al(...P(0, hh), "s");
    const [rx, ry] = P(hw + 22 * traco(1), 0);
    el("line", { x1: P(hw, 0)[0], y1: P(hw, 0)[1], x2: rx, y2: ry, stroke: "#e3262b", "stroke-width": traco(1.5) });
    al(rx, ry, "rot", true);
    // seta da direção de varredura
    if (ed.seta) {
      const [x0, y0] = P(-hw * 0.6, 0), [x1, y1] = P(hw * 0.6, 0);
      el("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: cor, "stroke-width": traco(1.5), "marker-end": "" });
    }
  } else if (r.tipo === "circ") al(r.cx + r.r, r.cy, "r");
  else if (r.tipo === "anel") { al(r.cx + r.r2, r.cy, "r2"); al(r.cx + r.r1, r.cy, "r1"); }
  // seta de varredura simples para ret
  if (ed.seta && r.tipo === "ret") {
    const d = ed.seta, xm = r.x + r.w / 2, ym = r.y + r.h / 2, L2 = Math.min(r.w, r.h) * 0.35 + 6;
    const v = { dir: [1, 0], esq: [-1, 0], baixo: [0, 1], cima: [0, -1] }[d] || [1, 0];
    const x1 = xm + v[0] * L2, y1 = ym + v[1] * L2;
    el("line", { x1: xm - v[0] * L2, y1: ym - v[1] * L2, x2: x1, y2: y1, stroke: cor, "stroke-width": traco(1.6) });
    el("path", { d: `M${x1} ${y1}l${-v[0] * 7 * traco(1) - v[1] * 4 * traco(1)} ${-v[1] * 7 * traco(1) - v[0] * 4 * traco(1)}m${2 * v[1] * 4 * traco(1)} ${2 * v[0] * 4 * traco(1)}L${x1} ${y1}`, stroke: cor, fill: "none", "stroke-width": traco(1.6) });
  }
}

/** Gráficos de resultado (verde = OK / alvo, vermelho = NG) */
function desenharGrafico(el, g, traco) {
  const ok = g.okFerr !== false;
  const cor = g.cor || (ok ? "#3ccf3c" : "#ff3030");
  const w = traco(g.fino ? 1 : 1.8);
  switch (g.t) {
    case "regiao":
      el("path", { d: caminhoRegiao(g.reg), fill: "none", "fill-rule": "evenodd", stroke: g.cor || "#1e78ff", "stroke-width": traco(g.fino ? 1 : 2), "stroke-dasharray": g.tracejado ? `${4 * traco(1)} ${3 * traco(1)}` : "" });
      if (g.rotulo) el("text", { x: V.caixa(g.reg)[0], y: V.caixa(g.reg)[1] - 3 * traco(1), fill: g.cor || "#1e78ff", "font-size": 11 * traco(1) }).textContent = g.rotulo;
      break;
    case "blob":
      el("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, fill: "none", stroke: g.alvo ? cor : "#3ccf3c", "stroke-width": g.alvo ? w : traco(1) });
      el("path", { d: `M${g.cx - 4 * traco(1)} ${g.cy}h${8 * traco(1)}M${g.cx} ${g.cy - 4 * traco(1)}v${8 * traco(1)}`, stroke: cor, "stroke-width": traco(1.2) });
      el("text", { x: g.x0, y: g.y0 - 2 * traco(1), fill: "#3ccf3c", "font-size": 10 * traco(1) }).textContent = g.n;
      break;
    case "padrao": {
      const a = g.ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = g.w / 2, hh = g.h / 2;
      const p = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [g.cx + u * c - v * s, g.cy + u * s + v * c]);
      el("path", { d: "M" + p.map((q) => q.join(" ")).join("L") + "z", fill: "none", stroke: g.alvo ? cor : "#3ccf3c", "stroke-width": w });
      el("path", { d: `M${g.x - 8 * traco(1)} ${g.y}h${16 * traco(1)}M${g.x} ${g.y - 8 * traco(1)}v${16 * traco(1)}`, stroke: cor, "stroke-width": w });
      el("text", { x: p[0][0], y: p[0][1] - 3 * traco(1), fill: cor, "font-size": 10 * traco(1) }).textContent = g.n;
      break;
    }
    case "borda":
      el("line", { x1: g.x0, y1: g.y0, x2: g.x1, y2: g.y1, stroke: g.alvo ? cor : "#ffd000", "stroke-width": g.alvo ? w : traco(1.2) });
      break;
    case "cota":
      el("line", { x1: g.x0, y1: g.y0, x2: g.x1, y2: g.y1, stroke: cor, "stroke-width": w, "stroke-dasharray": `${3 * traco(1)} ${2 * traco(1)}` });
      break;
    case "caractere":
      el("path", { d: "M" + g.cantos.map((q) => q.join(" ")).join("L") + "z", fill: "none", stroke: g.ok ? "#3ccf3c" : "#ff3030", "stroke-width": traco(1.2) });
      el("text", { x: g.cantos[0][0], y: g.cantos[0][1] - 3 * traco(1), fill: g.ok ? "#3ccf3c" : "#ff3030", "font-size": 11 * traco(1), "font-family": "Consolas" }).textContent = g.c;
      break;
    case "cruz":
      el("path", { d: `M${g.x - 10} ${g.y}h20M${g.x} ${g.y - 10}v20`, stroke: cor, "stroke-width": w });
      break;
    case "texto":
      el("text", { x: g.x, y: g.y, fill: g.cor || "#fff", "font-size": (g.tam || 12) * traco(1) }).textContent = g.texto;
      break;
  }
}

function desenharPerfil(el, img, p, traco) {
  const g = V.cinza(img);
  const pts = [];
  let mx = 0, mn = 255;
  if (p.dir === "h") {
    const y = Math.max(0, Math.min(479, Math.round(p.pos)));
    for (let x = 0; x < 640; x++) { const v = g[y * 640 + x]; mx = Math.max(mx, v); mn = Math.min(mn, v); pts.push([x, 470 - v * 0.6]); }
    el("line", { x1: 0, y1: y, x2: 640, y2: y, stroke: "#ff9900", "stroke-width": traco(1) });
  } else {
    const x = Math.max(0, Math.min(639, Math.round(p.pos)));
    for (let y = 0; y < 480; y++) { const v = g[y * 640 + x]; mx = Math.max(mx, v); mn = Math.min(mn, v); pts.push([10 + v * 0.6, y]); }
    el("line", { x1: x, y1: 0, x2: x, y2: 480, stroke: "#ff9900", "stroke-width": traco(1) });
  }
  el("path", { d: "M" + pts.map((q) => q.join(" ")).join("L"), fill: "none", stroke: "#ff3030", "stroke-width": traco(1) });
  el("text", { x: 8, y: 16, class: "perfil-tag", "font-size": 11 * traco(1) }).textContent = `Max ${Math.round(mx)}  Min ${Math.round(mn)}`;
}
