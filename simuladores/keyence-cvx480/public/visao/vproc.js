/**
 * =====================================================================
 *  CV-X SIMULADO — PROCESSAMENTO DE IMAGEM E FERRAMENTAS
 * =====================================================================
 *  Código comum ao servidor (inspeção que vai para o CLP) e ao navegador
 *  (pré-visualização na tela de edição). Algoritmos feitos a partir da
 *  descrição do manual do CV-X (capítulos 1 e 2):
 *
 *   Extrair cores ....... Cinza (média RGB), Cor p/ binário (faixa HSB),
 *                         Cor p/ escala de cinza (distância à cor)
 *   Realçar imagem ...... Binário, Conversão de contraste, Expandir,
 *                         Contrair, Mediana, Média, Remover ruído escuro/claro
 *   Área ................ pixels brancos/pretos após binarização
 *   Blob ................ rotulação 8-vizinhos, filtros, ordem, rótulo julgado
 *   Pattern Search ...... correlação normalizada (NCC) com pirâmide e ângulo
 *   ShapeTrax2 .......... mesma busca sobre a imagem de bordas (gradiente)
 *   Edge Position/Width/Pitch ... perfil de projeção + derivada, sensib. %
 *   Intensity / Color Detection . média, desvio, mín/máx (RGB ou HSB)
 *   OCR ................. linhas/blocos por projeção ("onda") e correlação
 *                         com a biblioteca de caracteres
 *   Ajuste de posição ... por padrão ou por borda (X/Y/θ)
 * =====================================================================
 */
(function (raiz, fabrica) {
  const dep = typeof module === "object" && module.exports ? require("./vimg.js") : raiz.CVXV;
  const m = fabrica(dep);
  if (typeof module === "object" && module.exports) module.exports = m;
  else Object.assign(raiz.CVXV, m);
})(typeof self !== "undefined" ? self : this, function (V) {
  "use strict";

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rad = (g) => (g * Math.PI) / 180;
  const graus = (r) => (r * 180) / Math.PI;
  const r3 = (v) => Math.round(v * 1000) / 1000;

  // ------------------------------------------------------------------
  // Cinza e HSB
  // ------------------------------------------------------------------
  function cinza(img) {
    if (img._cinza) return img._cinza;
    const n = img.w * img.h, g = new Uint8ClampedArray(n), d = img.d;
    for (let i = 0; i < n; i++) g[i] = (d[i * 3] + d[i * 3 + 1] + d[i * 3 + 2]) / 3;
    img._cinza = g;
    return g;
  }
  function rgbParaHsb(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn;
    let h = 0;
    if (dd) {
      if (mx === r) h = 60 * (((g - b) / dd) % 6);
      else if (mx === g) h = 60 * ((b - r) / dd + 2);
      else h = 60 * ((r - g) / dd + 4);
    }
    if (h < 0) h += 360;
    return [h, mx ? (dd / mx) * 255 : 0, mx];
  }

  // ------------------------------------------------------------------
  // Regiões
  //  ret {x,y,w,h} | retRot {cx,cy,w,h,ang} | circ {cx,cy,r} | anel {cx,cy,r1,r2}
  //  elipse {cx,cy,rx,ry,ang}
  // ------------------------------------------------------------------
  function paraRetRot(r) {
    if (r.tipo === "ret") return { tipo: "retRot", cx: r.x + r.w / 2, cy: r.y + r.h / 2, w: r.w, h: r.h, ang: 0 };
    return r;
  }
  function caixa(r) {
    if (r.tipo === "ret") return [r.x, r.y, r.x + r.w, r.y + r.h];
    if (r.tipo === "circ") return [r.cx - r.r, r.cy - r.r, r.cx + r.r, r.cy + r.r];
    if (r.tipo === "anel") return [r.cx - r.r2, r.cy - r.r2, r.cx + r.r2, r.cy + r.r2];
    if (r.tipo === "elipse" || r.tipo === "retRot") {
      const a = rad(r.ang || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
      const hw = r.tipo === "elipse" ? r.rx : r.w / 2, hh = r.tipo === "elipse" ? r.ry : r.h / 2;
      const ex = hw * c + hh * s, ey = hw * s + hh * c;
      return [r.cx - ex, r.cy - ey, r.cx + ex, r.cy + ey];
    }
    return [0, 0, 0, 0];
  }
  function contem(r, x, y) {
    switch (r.tipo) {
      case "ret": return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
      case "circ": return (x - r.cx) ** 2 + (y - r.cy) ** 2 <= r.r * r.r;
      case "anel": { const d = (x - r.cx) ** 2 + (y - r.cy) ** 2; return d <= r.r2 * r.r2 && d >= r.r1 * r.r1; }
      case "retRot": {
        const a = rad(r.ang || 0), dx = x - r.cx, dy = y - r.cy;
        const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
        return Math.abs(u) <= r.w / 2 && Math.abs(v) <= r.h / 2;
      }
      case "elipse": {
        const a = rad(r.ang || 0), dx = x - r.cx, dy = y - r.cy;
        const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
        return (u / r.rx) ** 2 + (v / r.ry) ** 2 <= 1;
      }
    }
    return false;
  }
  // Máscara da região recortada na imagem: {x0,y0,w,h,m}
  function mascara(r, W, H) {
    const b = caixa(r);
    const x0 = clamp(Math.floor(b[0]), 0, W - 1), y0 = clamp(Math.floor(b[1]), 0, H - 1);
    const x1 = clamp(Math.ceil(b[2]), 0, W), y1 = clamp(Math.ceil(b[3]), 0, H);
    const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0);
    const mm = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mm[y * w + x] = contem(r, x0 + x + 0.5, y0 + y + 0.5) ? 1 : 0;
    return { x0, y0, w, h, m: mm };
  }

  // Transformação do ajuste de posição
  function transformarPonto(T, x, y) {
    if (!T) return [x, y];
    const dx = x - T.ox, dy = y - T.oy, c = Math.cos(rad(T.dt)), s = Math.sin(rad(T.dt));
    return [T.ox + dx * c - dy * s + T.dx, T.oy + dx * s + dy * c + T.dy];
  }
  function transformarRegiao(r, T) {
    if (!T || !r) return r;
    if (r.tipo === "ret" || r.tipo === "retRot") {
      const rr = paraRetRot(r);
      const [cx, cy] = transformarPonto(T, rr.cx, rr.cy);
      return { ...rr, cx, cy, ang: (rr.ang || 0) + T.dt };
    }
    const [cx, cy] = transformarPonto(T, r.cx, r.cy);
    const o = { ...r, cx, cy };
    if (r.tipo === "elipse") o.ang = (r.ang || 0) + T.dt;
    return o;
  }

  // ------------------------------------------------------------------
  // Extrair cores e Realçar imagem — sobre o recorte da região (+ margem)
  // ------------------------------------------------------------------
  /** Devolve recorte cinza processado {x0,y0,w,h,g(Float32)} */
  function preparar(img, reg, cfg, margem = 4) {
    const b = caixa(reg);
    const W = img.w, H = img.h;
    const x0 = clamp(Math.floor(b[0]) - margem, 0, W - 1), y0 = clamp(Math.floor(b[1]) - margem, 0, H - 1);
    const x1 = clamp(Math.ceil(b[2]) + margem, 1, W), y1 = clamp(Math.ceil(b[3]) + margem, 1, H);
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    const g = new Float32Array(w * h);
    const ext = (cfg && cfg.extrair) || { modo: "cinza" };
    const d = img.d;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((y0 + y) * W + x0 + x) * 3, r = d[i], gg = d[i + 1], bb = d[i + 2];
        let v;
        if (ext.modo === "corBin") {
          const [hh, ss, br] = rgbParaHsb(r, gg, bb);
          const dh = Math.min(Math.abs(hh - ext.h), 360 - Math.abs(hh - ext.h));
          v = dh <= (ext.tolH ?? 20) && Math.abs(ss - ext.s) <= (ext.tolS ?? 60) && Math.abs(br - ext.b) <= (ext.tolB ?? 80) ? 255 : 0;
        } else if (ext.modo === "corCinza") {
          const dist = Math.hypot(r - ext.r, gg - ext.g, bb - ext.bl);
          v = clamp(255 - dist * (ext.ganho || 1.5), 0, 255);
        } else v = (r + gg + bb) / 3;
        g[y * w + x] = v;
      }
    }
    let R = { x0, y0, w, h, g };
    for (const f of (cfg && cfg.realce) || []) if (f.ativo !== false) R = aplicarFiltro(R, f);
    return R;
  }

  function morfologia(R, tam, maximo, vezes = 1) {
    let { w, h, g } = R;
    const k = Math.max(1, Math.floor(tam / 2));
    for (let n = 0; n < vezes; n++) {
      const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = maximo ? -1 : 256;
        for (let dx = -k; dx <= k; dx++) { const xx = clamp(x + dx, 0, w - 1), q = g[y * w + xx]; v = maximo ? Math.max(v, q) : Math.min(v, q); }
        tmp[y * w + x] = v;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = maximo ? -1 : 256;
        for (let dy = -k; dy <= k; dy++) { const yy = clamp(y + dy, 0, h - 1), q = tmp[yy * w + x]; v = maximo ? Math.max(v, q) : Math.min(v, q); }
        out[y * w + x] = v;
      }
      g = out;
    }
    return { ...R, g };
  }
  function vizinhanca(R, tam, fn) {
    const { w, h, g } = R, k = Math.max(1, Math.floor(tam / 2)), out = new Float32Array(w * h), buf = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      buf.length = 0;
      for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) buf.push(g[clamp(y + dy, 0, h - 1) * w + clamp(x + dx, 0, w - 1)]);
      out[y * w + x] = fn(buf);
    }
    return { ...R, g: out };
  }
  const FILTROS = {
    binario: (R, f) => ({ ...R, g: R.g.map((v) => (v >= (f.lo ?? 128) && v <= (f.up ?? 255) ? 255 : 0)) }),
    contraste: (R, f) => ({ ...R, g: R.g.map((v) => clamp((v - 128) * (f.span ?? 1) + 128 + (f.offset ?? 0), 0, 255)) }),
    expandir: (R, f) => morfologia(R, f.tam || 3, true, f.vezes || 1),
    contrair: (R, f) => morfologia(R, f.tam || 3, false, f.vezes || 1),
    removerEscuro: (R, f) => morfologia(morfologia(R, f.tam || 3, true, f.vezes || 1), f.tam || 3, false, f.vezes || 1),
    removerClaro: (R, f) => morfologia(morfologia(R, f.tam || 3, false, f.vezes || 1), f.tam || 3, true, f.vezes || 1),
    mediana: (R, f) => { let o = R; for (let i = 0; i < (f.vezes || 1); i++) o = vizinhanca(o, f.tam || 3, (b) => b.sort((a, c) => a - c)[b.length >> 1]); return o; },
    media: (R, f) => { let o = R; for (let i = 0; i < (f.vezes || 1); i++) o = vizinhanca(o, f.tam || 3, (b) => b.reduce((a, c) => a + c, 0) / b.length); return o; },
  };
  function aplicarFiltro(R, f) { return FILTROS[f.tipo] ? FILTROS[f.tipo](R, f) : R; }

  // Valor do recorte em coordenadas da imagem (bilinear)
  function amostra(R, x, y) {
    const fx = x - R.x0 - 0.5, fy = y - R.y0 - 0.5;
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const p = (xx, yy) => R.g[clamp(yy, 0, R.h - 1) * R.w + clamp(xx, 0, R.w - 1)];
    return (p(ix, iy) * (1 - ax) + p(ix + 1, iy) * ax) * (1 - ay) + (p(ix, iy + 1) * (1 - ax) + p(ix + 1, iy + 1) * ax) * ay;
  }

  // Histograma da região (para a tela "Binário")
  function histograma(R, reg) {
    const hist = new Array(256).fill(0);
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      if (!contem(reg, R.x0 + x + 0.5, R.y0 + y + 0.5)) continue;
      hist[clamp(Math.round(R.g[y * R.w + x]), 0, 255)]++;
    }
    return hist;
  }
  function otsu(hist) {
    const tot = hist.reduce((a, b) => a + b, 0);
    let soma = 0; for (let i = 0; i < 256; i++) soma += i * hist[i];
    let sB = 0, wB = 0, melhor = 0, lim = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = tot - wB; if (!wF) break;
      sB += t * hist[t];
      const mB = sB / wB, mF = (soma - sB) / wF, v = wB * wF * (mB - mF) ** 2;
      if (v > melhor) { melhor = v; lim = t; }
    }
    return lim;
  }

  // Binário da região: Uint8 (1 = cor detectada) no recorte
  function binarizar(R, reg, cfg) {
    const lo = cfg.bin ? cfg.bin.lo : 128, up = cfg.bin ? cfg.bin.up : 255;
    const branco = (cfg.det && cfg.det.cor) !== "preto";
    const b = new Uint8Array(R.w * R.h), dentro = new Uint8Array(R.w * R.h);
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const i = y * R.w + x;
      if (!contem(reg, R.x0 + x + 0.5, R.y0 + y + 0.5)) continue;
      dentro[i] = 1;
      const v = R.g[i], bw = v >= lo && v <= up;
      b[i] = bw === branco ? 1 : 0;
    }
    return { b, dentro };
  }

  // ------------------------------------------------------------------
  // Julgamento: cada item {min, max} (null = sem limite "--------")
  // ------------------------------------------------------------------
  function julgar(juiz, valores) {
    let ok = true;
    const itens = {};
    for (const [k, lim] of Object.entries(juiz || {})) {
      if (!lim) continue;
      const v = valores[k];
      const tem = lim.min !== null && lim.min !== undefined || lim.max !== null && lim.max !== undefined;
      if (!tem) continue;
      let okk = typeof v === "number" && Number.isFinite(v);
      if (okk && lim.min !== null && lim.min !== undefined && v < lim.min) okk = false;
      if (okk && lim.max !== null && lim.max !== undefined && v > lim.max) okk = false;
      if (typeof v === "string") okk = v === lim.texto;
      itens[k] = okk;
      if (!okk) ok = false;
    }
    return { ok, itens };
  }

  // ------------------------------------------------------------------
  // ÁREA
  // ------------------------------------------------------------------
  function ferrArea(ctx, cfg, reg) {
    const R = preparar(ctx.img, reg, cfg, 0);
    const { b } = binarizar(R, reg, cfg);
    let area = 0; for (let i = 0; i < b.length; i++) area += b[i];
    return { valores: { area }, graficos: [], R };
  }

  // ------------------------------------------------------------------
  // BLOB (rotulação)
  // ------------------------------------------------------------------
  function rotular(b, w, h) {
    const lab = new Int32Array(w * h).fill(-1), pais = [];
    const raiz = (a) => { while (pais[a] !== a) { pais[a] = pais[pais[a]]; a = pais[a]; } return a; };
    const unir = (a, c) => { a = raiz(a); c = raiz(c); if (a !== c) pais[Math.max(a, c)] = Math.min(a, c); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!b[i]) continue;
      const viz = [];
      if (x > 0 && b[i - 1]) viz.push(lab[i - 1]);
      if (y > 0) {
        if (b[i - w]) viz.push(lab[i - w]);
        if (x > 0 && b[i - w - 1]) viz.push(lab[i - w - 1]);
        if (x < w - 1 && b[i - w + 1]) viz.push(lab[i - w + 1]);
      }
      if (!viz.length) { lab[i] = pais.length; pais.push(pais.length); }
      else { const mn = Math.min(...viz); lab[i] = mn; viz.forEach((v) => unir(mn, v)); }
    }
    for (let i = 0; i < w * h; i++) if (lab[i] >= 0) lab[i] = raiz(lab[i]);
    return lab;
  }
  function preencherFuros(b, w, h) {
    // fundo alcançável pela borda continua fundo; o resto vira blob
    const fora = new Uint8Array(w * h), pilha = [];
    const empurrar = (x, y) => { const i = y * w + x; if (!b[i] && !fora[i]) { fora[i] = 1; pilha.push(i); } };
    for (let x = 0; x < w; x++) { empurrar(x, 0); empurrar(x, h - 1); }
    for (let y = 0; y < h; y++) { empurrar(0, y); empurrar(w - 1, y); }
    while (pilha.length) {
      const i = pilha.pop(), x = i % w, y = (i / w) | 0;
      if (x > 0) empurrar(x - 1, y); if (x < w - 1) empurrar(x + 1, y);
      if (y > 0) empurrar(x, y - 1); if (y < h - 1) empurrar(x, y + 1);
    }
    const o = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) o[i] = b[i] || !fora[i] ? 1 : 0;
    return o;
  }
  const ORDENS = {
    "Y>X": (a, b) => (Math.abs(a.cy - b.cy) > 8 ? a.cy - b.cy : a.cx - b.cx),
    "X>Y": (a, b) => (Math.abs(a.cx - b.cx) > 8 ? a.cx - b.cx : a.cy - b.cy),
    "X+": (a, b) => a.cx - b.cx, "X-": (a, b) => b.cx - a.cx,
    "Y+": (a, b) => a.cy - b.cy, "Y-": (a, b) => b.cy - a.cy,
    "A+": (a, b) => a.area - b.area, "A-": (a, b) => b.area - a.area,
    "R+": (a, b) => a.circ - b.circ, "R-": (a, b) => b.circ - a.circ,
    "M+": (a, b) => a.match - b.match, "M-": (a, b) => b.match - a.match,
  };
  function ferrBlob(ctx, cfg, reg) {
    const R = preparar(ctx.img, reg, cfg, 0);
    let { b, dentro } = binarizar(R, reg, cfg);
    const det = cfg.det || {};
    if (det.preencher) b = preencherFuros(b, R.w, R.h);
    const lab = rotular(b, R.w, R.h);
    const mapa = new Map();
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const i = y * R.w + x, l = lab[i]; if (l < 0) continue;
      let o = mapa.get(l);
      if (!o) { o = { area: 0, sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1, per: 0, borda: false }; mapa.set(l, o); }
      o.area++; o.sx += x; o.sy += y; o.sxx += x * x; o.syy += y * y; o.sxy += x * y;
      if (x < o.x0) o.x0 = x; if (y < o.y0) o.y0 = y; if (x > o.x1) o.x1 = x; if (y > o.y1) o.y1 = y;
      // perímetro: pixels de borda (vizinho 4 fora)
      const fora = (xx, yy) => xx < 0 || yy < 0 || xx >= R.w || yy >= R.h || lab[yy * R.w + xx] !== l;
      if (fora(x - 1, y) || fora(x + 1, y) || fora(x, y - 1) || fora(x, y + 1)) o.per++;
      const foraReg = (xx, yy) => xx < 0 || yy < 0 || xx >= R.w || yy >= R.h || !dentro[yy * R.w + xx];
      if (foraReg(x - 1, y) || foraReg(x + 1, y) || foraReg(x, y - 1) || foraReg(x, y + 1)) o.borda = true;
    }
    let blobs = [];
    for (const o of mapa.values()) {
      if (o.area < (det.areaMin ?? 20)) continue;
      if (det.bordaAtiva && o.borda) continue;
      const cx = o.sx / o.area, cy = o.sy / o.area;
      const mxx = o.sxx / o.area - cx * cx, myy = o.syy / o.area - cy * cy, mxy = o.sxy / o.area - cx * cy;
      const ang = 0.5 * Math.atan2(2 * mxy, mxx - myy);
      const per = Math.max(o.per * 1.12, 1);
      blobs.push({
        area: o.area, cx: r3(R.x0 + cx + 0.5), cy: r3(R.y0 + cy + 0.5),
        circ: r3(clamp((4 * Math.PI * o.area) / (per * per), 0, 1)), per: r3(per),
        feretX: o.x1 - o.x0 + 1, feretY: o.y1 - o.y0 + 1, ang: r3(graus(ang)),
        caixa: [R.x0 + o.x0, R.y0 + o.y0, R.x0 + o.x1 + 1, R.y0 + o.y1 + 1],
      });
    }
    const f = cfg.filtro || {};
    if (f.areaMax) blobs = blobs.filter((q) => q.area <= f.areaMax);
    blobs.sort(ORDENS[det.ordem || "Y>X"] || ORDENS["Y>X"]);
    blobs = blobs.slice(0, det.qtdMax || 100);
    const k = det.rotulo || 0, alvo = blobs[k];
    const valores = {
      rotulos: blobs.length, area: alvo ? alvo.area : 0, cx: alvo ? alvo.cx : 0, cy: alvo ? alvo.cy : 0,
      circularidade: alvo ? alvo.circ : 0, perimetro: alvo ? alvo.per : 0, feretX: alvo ? alvo.feretX : 0,
      feretY: alvo ? alvo.feretY : 0, anguloMaior: alvo ? alvo.ang : 0,
    };
    const graficos = blobs.map((q, i) => ({ t: "blob", x0: q.caixa[0], y0: q.caixa[1], x1: q.caixa[2], y1: q.caixa[3], cx: q.cx, cy: q.cy, n: i, alvo: i === k }));
    return { valores, graficos, lista: blobs, R };
  }

  // ------------------------------------------------------------------
  // PATTERN SEARCH / SHAPETRAX2 (NCC com pirâmide e rotação)
  // ------------------------------------------------------------------
  function reduzir(g, w, h, f) {
    if (f === 1) return { g, w, h };
    const W = Math.floor(w / f), H = Math.floor(h / f), o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += g[(y * f + j) * w + x * f + i];
      o[y * W + x] = s / (f * f);
    }
    return { g: o, w: W, h: H };
  }
  function gradiente(g, w, h) {
    const o = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = (xx, yy) => g[yy * w + xx];
      const gx = p(x + 1, y - 1) + 2 * p(x + 1, y) + p(x + 1, y + 1) - p(x - 1, y - 1) - 2 * p(x - 1, y) - p(x - 1, y + 1);
      const gy = p(x - 1, y + 1) + 2 * p(x, y + 1) + p(x + 1, y + 1) - p(x - 1, y - 1) - 2 * p(x, y - 1) - p(x + 1, y - 1);
      o[y * w + x] = Math.min(255, Math.hypot(gx, gy) / 4);
    }
    return o;
  }
  // Imagem inteira processada (cinza/realce) para busca: cache por chave
  function imagemBusca(img, cfg, bordas) {
    const chave = JSON.stringify([cfg.extrair || null, cfg.realce || null, !!bordas]);
    img._busca = img._busca || {};
    if (img._busca[chave]) return img._busca[chave];
    const R = preparar(img, { tipo: "ret", x: 0, y: 0, w: img.w, h: img.h }, cfg, 0);
    const g = bordas ? gradiente(R.g, R.w, R.h) : R.g;
    const o = { g, w: R.w, h: R.h };
    img._busca[chave] = o;
    return o;
  }
  // Pontos do modelo girado: deslocamentos (dx,dy) em torno do centro e valor
  function modeloGirado(T, tw, th, ang, f) {
    const a = rad(ang), c = Math.cos(a), s = Math.sin(a);
    const raio = Math.ceil(Math.hypot(tw, th) / 2 / f) + 1;
    const pts = [];
    let soma = 0, soma2 = 0;
    const passo = Math.max(1, Math.floor(raio / 22));          // limita pontos por modelo
    for (let j = -raio; j <= raio; j += passo) for (let i = -raio; i <= raio; i += passo) {
      // ponto (i,j) no nível reduzido -> coordenada no modelo original
      const u = (i * c + j * s) * f, v = (-i * s + j * c) * f;
      const mx = u + tw / 2, my = v + th / 2;
      if (mx < 0.5 || my < 0.5 || mx > tw - 1.5 || my > th - 1.5) continue;
      const ix = Math.floor(mx), iy = Math.floor(my), ax = mx - ix, ay = my - iy;
      const val = (T[iy * tw + ix] * (1 - ax) + T[iy * tw + ix + 1] * ax) * (1 - ay) + (T[(iy + 1) * tw + ix] * (1 - ax) + T[(iy + 1) * tw + ix + 1] * ax) * ay;
      pts.push(i, j, val); soma += val; soma2 += val * val;
    }
    const n = pts.length / 3, media = soma / n, dp = Math.sqrt(Math.max(soma2 / n - media * media, 1e-6));
    return { pts, n, media, dp };
  }
  function ncc(G, M, x, y) {
    const { g, w, h } = G, p = M.pts;
    let s = 0, s2 = 0, sc = 0, n = 0;
    for (let k = 0; k < p.length; k += 3) {
      const xx = x + p[k], yy = y + p[k + 1];
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) return -1;
      const v = g[yy * w + xx]; s += v; s2 += v * v; sc += v * p[k + 2]; n++;
    }
    const mi = s / n, di = Math.sqrt(Math.max(s2 / n - mi * mi, 1e-6));
    if (di < 1.5) return 0;
    return (sc / n - mi * M.media) / (di * M.dp);
  }
  // Correlação no nível 1 com posição em subpixel (bilinear)
  function nccSub(G, M, x, y) {
    const { g, w, h } = G, p = M.pts;
    let s = 0, s2 = 0, sc = 0, n = 0;
    for (let k = 0; k < p.length; k += 3) {
      const xx = x + p[k], yy = y + p[k + 1];
      if (xx < 0 || yy < 0 || xx >= w - 1 || yy >= h - 1) return -1;
      const ix = Math.floor(xx), iy = Math.floor(yy), ax = xx - ix, ay = yy - iy, i = iy * w + ix;
      const v = (g[i] * (1 - ax) + g[i + 1] * ax) * (1 - ay) + (g[i + w] * (1 - ax) + g[i + w + 1] * ax) * ay;
      s += v; s2 += v * v; sc += v * p[k + 2]; n++;
    }
    const mi = s / n, di = Math.sqrt(Math.max(s2 / n - mi * mi, 1e-6));
    if (di < 1.5) return 0;
    return (sc / n - mi * M.media) / (di * M.dp);
  }

  /**
   * Prepara o modelo (pattern) a partir da imagem de referência.
   * Retorna {T (Float32), tw, th, ox, oy (ponto de detecção no modelo)}
   */
  function prepararModelo(ctx, cfg, bordas) {
    const ref = ctx.referencia(cfg.refImg ?? 0);
    if (!ref) return null;
    const p = cfg.padrao;
    if (!p || p.w < 8 || p.h < 8) return null;
    const chave = "m" + JSON.stringify([p, cfg.extrair || null, cfg.realce || null, !!bordas]);
    ref._modelos = ref._modelos || {};
    if (ref._modelos[chave]) return ref._modelos[chave];
    const G = imagemBusca(ref, cfg, bordas);
    const tw = Math.round(p.w), th = Math.round(p.h), x0 = Math.round(p.x), y0 = Math.round(p.y);
    const T = new Float32Array(tw * th);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) T[y * tw + x] = G.g[clamp(y0 + y, 0, G.h - 1) * G.w + clamp(x0 + x, 0, G.w - 1)];
    const ponto = cfg.pontoDet || { x: x0 + tw / 2, y: y0 + th / 2 };
    const mod = { T, tw, th, x0, y0, px: ponto.x - (x0 + tw / 2), py: ponto.y - (y0 + th / 2) };
    ref._modelos[chave] = mod;
    return mod;
  }

  function buscarPadrao(ctx, cfg, regBusca, bordas) {
    const mod = prepararModelo(ctx, cfg, bordas);
    if (!mod) return { erro: "padrao" };
    const det = cfg.det || {};
    const faixa = clamp(Number(det.faixaAng ?? 15), 0, 180);
    const qtd = clamp(Number(det.qtd ?? 1), 1, 99);
    const minMatch = Number(det.minMatch ?? 60);
    const sens = det.sensibilidade || 2;                 // 1 baixa, 2 padrão, 3 alta
    const G1 = imagemBusca(ctx.img, cfg, bordas);
    let f = 1;
    while (f < 8 && (mod.tw / (f * 2)) * (mod.th / (f * 2)) >= 100 && Math.min(mod.tw, mod.th) / (f * 2) >= 6) f *= 2;
    const Gf = f === 1 ? G1 : (G1["_f" + f] = G1["_f" + f] || reduzir(G1.g, G1.w, G1.h, f));
    const raioF = Math.hypot(mod.tw, mod.th) / 2 / f;
    const passoAng = faixa === 0 ? 1 : Math.max(1.5, graus(Math.atan(1.6 / Math.max(raioF, 2))) / (sens === 3 ? 2 : 1.3));
    const angulos = [];
    if (faixa === 0) angulos.push(0);
    else for (let a = -faixa; a <= faixa + 1e-9; a += passoAng) angulos.push(a);
    if (faixa >= 180) angulos.pop();
    const b = caixa(regBusca);
    const bx0 = clamp(Math.floor(b[0] / f), 0, Gf.w - 1), by0 = clamp(Math.floor(b[1] / f), 0, Gf.h - 1);
    const bx1 = clamp(Math.ceil(b[2] / f), 0, Gf.w - 1), by1 = clamp(Math.ceil(b[3] / f), 0, Gf.h - 1);
    // 1) busca grossa
    let cand = [];
    const limGrosso = (minMatch / 100) * 0.55;
    for (const a of angulos) {
      const M = modeloGirado(mod.T, mod.tw, mod.th, a, f);
      for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
        if (!contem(regBusca, x * f + f / 2, y * f + f / 2)) continue;
        const c = ncc(Gf, M, x, y);
        if (c >= limGrosso) cand.push({ x, y, a, c });
      }
    }
    cand.sort((p, q) => q.c - p.c);
    const raioNms = Math.max(2, Math.min(mod.tw, mod.th) / f / 2);
    const sel = [];
    for (const c of cand) {
      if (sel.some((s) => Math.hypot(s.x - c.x, s.y - c.y) < raioNms)) continue;
      sel.push(c);
      if (sel.length >= qtd * 4 + 4) break;
    }
    // 2) refino no nível 1 (posição e ângulo, depois subpixel)
    const achados = [];
    for (const c of sel) {
      let melhor = { x: c.x * f + f / 2 - 0.5, y: c.y * f + f / 2 - 0.5, a: c.a, c: -1 };
      const passos = [[f, passoAng / 2], [Math.max(1, f / 2), passoAng / 4], [1, Math.min(1, passoAng / 8)], [0.5, 0.4], [0.25, 0.2], [0.12, 0.1], [0.06, 0.05]];
      for (const [dp, da] of passos) {
        for (let rep = 0; rep < 4; rep++) {
          const base = { ...melhor };
          for (const ddA of (faixa === 0 ? [0] : [-da, 0, da])) {
            const M = modeloGirado(mod.T, mod.tw, mod.th, base.a + ddA, 1);
            for (const dy of [-dp, 0, dp]) for (const dx of [-dp, 0, dp]) {
              const v = nccSub(G1, M, base.x + dx, base.y + dy);
              if (v > melhor.c + 1e-7) melhor = { x: base.x + dx, y: base.y + dy, a: base.a + ddA, c: v };
            }
          }
          if (melhor.x === base.x && melhor.y === base.y && melhor.a === base.a) break;
        }
      }
      const match = r3(clamp(melhor.c, 0, 1) * 100);
      if (match < minMatch) continue;
      if (Math.abs(melhor.a) > faixa + 0.5) continue;
      if (achados.some((s) => Math.hypot(s.cx - melhor.x, s.cy - melhor.y) < Math.min(mod.tw, mod.th) / 2)) continue;
      // centro do modelo -> ponto de detecção
      const ca = Math.cos(rad(melhor.a)), sa = Math.sin(rad(melhor.a));
      const x = melhor.x + 0.5 + mod.px * ca - mod.py * sa, y = melhor.y + 0.5 + mod.px * sa + mod.py * ca;
      achados.push({ x: r3(x), y: r3(y), cx: melhor.x + 0.5, cy: melhor.y + 0.5, ang: r3(melhor.a), match, w: mod.tw, h: mod.th });
    }
    const ordem = { "Y>X": ORDENS["Y>X"], "X>Y": ORDENS["X>Y"], "X+": ORDENS["X+"], "X-": ORDENS["X-"], "Y+": ORDENS["Y+"], "Y-": ORDENS["Y-"], "M+": ORDENS["M+"], "M-": ORDENS["M-"] };
    achados.forEach((q) => { q.cx2 = q.cx; });
    const ord = ordem[det.ordem || "M-"] || ordem["M-"];
    achados.sort((p, q) => ord({ cx: p.x, cy: p.y, match: p.match }, { cx: q.x, cy: q.y, match: q.match }));
    return { achados: achados.slice(0, qtd), mod };
  }

  function ferrPadrao(ctx, cfg, regBusca, bordas) {
    const r = buscarPadrao(ctx, cfg, regBusca, bordas);
    if (r.erro) return { erro: r.erro, valores: { qtd: 0, x: 0, y: 0, angulo: 0, match: 0 }, graficos: [] };
    const k = (cfg.det && cfg.det.rotulo) || 0, a = r.achados[k];
    const valores = { qtd: r.achados.length, x: a ? a.x : 0, y: a ? a.y : 0, angulo: a ? a.ang : 0, match: a ? a.match : 0 };
    const graficos = r.achados.map((q, i) => ({ t: "padrao", cx: q.cx, cy: q.cy, w: q.w, h: q.h, ang: q.ang, x: q.x, y: q.y, n: i, alvo: i === k }));
    return { valores, graficos, lista: r.achados };
  }

  // ------------------------------------------------------------------
  // BORDAS (Edge Position / Width / Pitch)
  // ------------------------------------------------------------------
  /**
   * Perfil de projeção ao longo da direção de varredura.
   * dir: "dir" (→), "esq" (←), "baixo" (↓), "cima" (↑) no referencial da região.
   */
  function perfilBorda(img, cfg, reg) {
    const rr = paraRetRot(reg);
    const R = preparar(img, rr, cfg, 3);
    const dir = (cfg.det && cfg.det.varredura) || "dir";
    const a = rad(rr.ang || 0), c = Math.cos(a), s = Math.sin(a);
    // eixo de varredura (ex,ey) e eixo de projeção (px,py) na imagem
    let ex = c, ey = s, L = rr.w, P = rr.h;
    if (dir === "baixo" || dir === "cima") { ex = -s; ey = c; L = rr.h; P = rr.w; }
    if (dir === "esq" || dir === "cima") { ex = -ex; ey = -ey; }
    const px = -ey, py = ex;
    const n = Math.max(2, Math.round(L)), m = Math.max(1, Math.round(P));
    const perfil = new Float32Array(n);
    for (let t = 0; t < n; t++) {
      let soma = 0;
      for (let k = 0; k < m; k++) {
        const tt = t + 0.5 - n / 2, kk = k + 0.5 - m / 2;
        soma += amostra(R, rr.cx + ex * tt + px * kk, rr.cy + ey * tt + py * kk);
      }
      perfil[t] = soma / m;
    }
    const pos = (t) => [rr.cx + ex * (t - n / 2), rr.cy + ey * (t - n / 2)];
    return { perfil, n, pos, eixo: [ex, ey], perp: [px, py], meiaLarg: m / 2, rr };
  }
  function bordas(prf, det) {
    const { perfil, n } = prf;
    const fw = clamp(Math.round(det.filtro ?? 1), 1, 30);
    const deriv = new Float32Array(n);
    for (let t = 0; t < n; t++) {
      let a = 0, b = 0, na = 0, nb = 0;
      for (let k = 1; k <= fw; k++) {
        if (t + k < n) { a += perfil[t + k]; na++; }
        if (t - k >= 0) { b += perfil[t - k]; nb++; }
      }
      deriv[t] = na && nb ? a / na - b / nb : 0;
    }
    let max = 0; for (let t = 0; t < n; t++) max = Math.max(max, Math.abs(deriv[t]));
    const sens = clamp(Number(det.sensibilidade ?? 50), 1, 99) / 100;
    const limite = Math.max(sens * max, Number(det.intensidadeMin ?? 10));
    const sentido = det.sentido || "ambos";     // "claroEscuro", "escuroClaro", "ambos"
    const lista = [];
    for (let t = 1; t < n - 1; t++) {
      const v = deriv[t];
      if (Math.abs(v) < limite) continue;
      if (sentido === "claroEscuro" && v > 0) continue;
      if (sentido === "escuroClaro" && v < 0) continue;
      if (Math.abs(v) < Math.abs(deriv[t - 1]) || Math.abs(v) < Math.abs(deriv[t + 1])) continue;
      if (Math.abs(v) === Math.abs(deriv[t - 1]) && lista.length && lista[lista.length - 1].t === t - 1) continue;
      const a = Math.abs(deriv[t - 1]), b = Math.abs(v), c = Math.abs(deriv[t + 1]);
      const den = a - 2 * b + c, off = den ? clamp((0.5 * (a - c)) / den, -0.5, 0.5) : 0;
      lista.push({ t: t + off + 0.5, forca: r3(Math.abs(v)), sinal: v > 0 ? 1 : -1 });
    }
    // bordas muito próximas (mesmo degrau): fica a mais forte
    const filtradas = [];
    for (const e of lista) {
      const ult = filtradas[filtradas.length - 1];
      if (ult && e.t - ult.t < fw + 1 && ult.sinal === e.sinal) { if (e.forca > ult.forca) filtradas[filtradas.length - 1] = e; }
      else filtradas.push(e);
    }
    return { deriv, max: r3(max), limite: r3(limite), lista: filtradas.slice(0, clamp(det.qtdMax ?? 99, 1, 99)) };
  }
  function graficoBorda(prf, e, alvo, n) {
    const [x, y] = prf.pos(e.t), [px, py] = prf.perp, h = prf.meiaLarg;
    return { t: "borda", x0: x - px * h, y0: y - py * h, x1: x + px * h, y1: y + py * h, x, y, alvo, n };
  }
  function ferrBordaPos(ctx, cfg, reg) {
    const prf = perfilBorda(ctx.img, cfg, reg), det = cfg.det || {};
    const B = bordas(prf, det), k = det.rotulo || 0, e = B.lista[k];
    const [x, y] = e ? prf.pos(e.t) : [0, 0];
    return {
      valores: { qtd: B.lista.length, x: e ? r3(x) : 0, y: e ? r3(y) : 0 },
      graficos: B.lista.map((q, i) => graficoBorda(prf, q, i === k, i)), grafBorda: { deriv: [...B.deriv], max: B.max, limite: B.limite },
    };
  }
  function ferrBordaLarg(ctx, cfg, reg) {
    const prf = perfilBorda(ctx.img, cfg, reg), det = cfg.det || {};
    const B = bordas(prf, det), L = B.lista;
    let a = null, b = null;
    if (L.length >= 2) {
      const modo = det.modo || "externa";
      if (modo === "externa") { a = L[0]; b = L[L.length - 1]; }
      else if (modo === "interna") {
        const meio = prf.n / 2; let i = 0;
        while (i < L.length - 1 && L[i + 1].t < meio) i++;
        a = L[i]; b = L[Math.min(i + 1, L.length - 1)];
      } else { a = L[clamp(det.borda1 ?? 0, 0, L.length - 1)]; b = L[clamp(det.borda2 ?? 1, 0, L.length - 1)]; }
    }
    const larg = a && b && a !== b ? r3(Math.abs(b.t - a.t)) : 0;
    const graf = L.map((q, i) => graficoBorda(prf, q, q === a || q === b, i));
    if (a && b && a !== b) { const [x0, y0] = prf.pos(a.t), [x1, y1] = prf.pos(b.t); graf.push({ t: "cota", x0, y0, x1, y1 }); }
    const [cx, cy] = a && b ? prf.pos((a.t + b.t) / 2) : [0, 0];
    return { valores: { largura: larg, qtd: L.length, cx: r3(cx), cy: r3(cy) }, graficos: graf, grafBorda: { deriv: [...B.deriv], max: B.max, limite: B.limite } };
  }
  function ferrBordaPasso(ctx, cfg, reg) {
    const prf = perfilBorda(ctx.img, cfg, reg), det = { ...(cfg.det || {}), sentido: "ambos" };
    const B = bordas(prf, det);
    let L = B.lista;
    // a 1ª borda define a polaridade (ex.: escuro->claro = início do pino claro)
    const primeira = (cfg.det && cfg.det.primeira) || "escuroClaro";
    while (L.length && ((primeira === "escuroClaro" && L[0].sinal < 0) || (primeira === "claroEscuro" && L[0].sinal > 0))) L = L.slice(1);
    const pares = [];
    for (let i = 0; i + 1 < L.length; i += 2) pares.push([L[i], L[i + 1]]);
    const modo = (cfg.det && cfg.det.modo) || "centro";
    let passos = [];
    if (modo === "vao") passos = pares.map(([a, b]) => b.t - a.t);
    else for (let i = 0; i + 1 < pares.length; i++) passos.push((pares[i + 1][0].t + pares[i + 1][1].t) / 2 - (pares[i][0].t + pares[i][1].t) / 2);
    passos = passos.slice(0, clamp((cfg.det && cfg.det.qtdMax) ?? 99, 1, 99));
    const val = passos.length
      ? { qtd: passos.length, passoMax: r3(Math.max(...passos)), passoMin: r3(Math.min(...passos)), passoMedio: r3(passos.reduce((a, b) => a + b, 0) / passos.length) }
      : { qtd: 0, passoMax: 0, passoMin: 0, passoMedio: 0 };
    return { valores: val, graficos: L.map((q, i) => graficoBorda(prf, q, true, i)), grafBorda: { deriv: [...B.deriv], max: B.max, limite: B.limite } };
  }

  // ------------------------------------------------------------------
  // INTENSIDADE e DETECÇÃO DE COR
  // ------------------------------------------------------------------
  function ferrIntensidade(ctx, cfg, reg) {
    const R = preparar(ctx.img, reg, cfg, 0);
    let n = 0, s = 0, s2 = 0, mn = 255, mx = 0;
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      if (!contem(reg, R.x0 + x + 0.5, R.y0 + y + 0.5)) continue;
      const v = R.g[y * R.w + x]; n++; s += v; s2 += v * v; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    const media = n ? s / n : 0, dp = n ? Math.sqrt(Math.max(s2 / n - media * media, 0)) : 0;
    return { valores: { media: r3(media), desvio: r3(dp), max: n ? Math.round(mx) : 0, min: n ? Math.round(mn) : 0 }, graficos: [] };
  }
  function ferrCor(ctx, cfg, reg) {
    const img = ctx.img, m = mascara(reg, img.w, img.h);
    const hsb = (cfg.det && cfg.det.sistema) === "HSB";
    let n = 0; const s = [0, 0, 0], s2 = [0, 0, 0]; let ss = 0, ss2 = 0;
    let hx = 0, hy = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.m[y * m.w + x]) continue;
      const i = ((m.y0 + y) * img.w + m.x0 + x) * 3;
      let c = [img.d[i], img.d[i + 1], img.d[i + 2]];
      const inten = (c[0] + c[1] + c[2]) / 3;
      if (hsb) { c = rgbParaHsb(c[0], c[1], c[2]); hx += Math.cos(rad(c[0])) * c[1]; hy += Math.sin(rad(c[0])) * c[1]; }
      for (let k = 0; k < 3; k++) { s[k] += c[k]; s2[k] += c[k] * c[k]; }
      ss += inten; ss2 += inten * inten; n++;
    }
    const med = s.map((v) => (n ? v / n : 0));
    if (hsb && n) { let h = graus(Math.atan2(hy, hx)); if (h < 0) h += 360; med[0] = h; }
    const dp = s.map((v, k) => (n ? Math.sqrt(Math.max(s2[k] / n - (v / n) ** 2, 0)) : 0));
    const desvio = r3((dp[0] + dp[1] + dp[2]) / 3);
    const intensidade = n ? r3(ss / n) : 0;
    const nomes = hsb ? ["h", "s", "b"] : ["r", "g", "b"];
    const valores = { desvio, intensidade };
    nomes.forEach((k, i) => { valores[k + "Media"] = r3(med[i]); });
    return { valores, graficos: [] };
  }

  // ------------------------------------------------------------------
  // OCR
  // ------------------------------------------------------------------
  const NX = 16, NY = 24;      // tamanho normalizado do caractere
  function normalizarCaractere(b, w, x0, y0, x1, y1) {
    const o = new Float32Array(NX * NY), cw = x1 - x0, ch = y1 - y0;
    // mantém proporção (caractere estreito como "1" não é esticado)
    const esc = Math.max(cw / NX, ch / NY), ox = (NX - cw / esc) / 2, oy = (NY - ch / esc) / 2;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const sx = x0 + (x - ox + 0.5) * esc, sy = y0 + (y - oy + 0.5) * esc;
      let v = 0, c = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = Math.floor(sx + (i * esc) / 3), yy = Math.floor(sy + (j * esc) / 3);
        if (xx < x0 || yy < y0 || xx >= x1 || yy >= y1) { c++; continue; }
        v += b[yy * w + xx]; c++;
      }
      o[y * NX + x] = v / c;
    }
    // suaviza (tolera pontos da impressão matricial)
    const s = new Float32Array(NX * NY);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      let v = 0, c = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < NX && yy < NY) { v += o[yy * NX + xx] * (i || j ? 1 : 2); c += i || j ? 1 : 2; } }
      s[y * NX + x] = v / c;
    }
    return s;
  }
  function correlacao(a, b) {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; const n = a.length;
    for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
    const da = Math.sqrt(Math.max(saa / n - (sa / n) ** 2, 1e-9)), db = Math.sqrt(Math.max(sbb / n - (sb / n) ** 2, 1e-9));
    return (sab / n - (sa / n) * (sb / n)) / (da * db);
  }
  function projecao(b, w, x0, y0, x1, y1, vertical) {
    const o = [];
    if (vertical) for (let x = x0; x < x1; x++) { let s = 0; for (let y = y0; y < y1; y++) s += b[y * w + x]; o.push(s); }
    else for (let y = y0; y < y1; y++) { let s = 0; for (let x = x0; x < x1; x++) s += b[y * w + x]; o.push(s); }
    return o;
  }
  function segmentos(p, lim, gapMax) {
    const seg = []; let ini = -1, ult = -1;
    for (let i = 0; i < p.length; i++) {
      if (p[i] > lim) { if (ini < 0) ini = i; ult = i; }
      else if (ini >= 0 && i - ult > gapMax) { seg.push([ini, ult + 1]); ini = -1; }
    }
    if (ini >= 0) seg.push([ini, ult + 1]);
    return seg;
  }
  /** Extrai caracteres: [{linha, x0,y0,x1,y1 (imagem), vet}] */
  function extrairCaracteres(img, cfg, reg) {
    const rr = paraRetRot(reg);
    // amostra a região girada para um recorte retificado
    const W = Math.max(4, Math.round(rr.w)), H = Math.max(4, Math.round(rr.h));
    const R = preparar(img, rr, cfg, 3);
    const a = rad(rr.ang || 0), c = Math.cos(a), s = Math.sin(a);
    const g = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x + 0.5 - W / 2, v = y + 0.5 - H / 2;
      g[y * W + x] = amostra(R, rr.cx + u * c - v * s, rr.cy + u * s + v * c);
    }
    const hist = new Array(256).fill(0); for (const v of g) hist[clamp(Math.round(v), 0, 255)]++;
    const lim = otsu(hist), preto = (cfg.det && cfg.det.corFonte) !== "branco";
    const b = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) b[i] = (g[i] < lim) === preto ? 1 : 0;
    const tinta = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) tinta[i] = preto ? 255 - g[i] : g[i];
    // contraste mínimo: região lisa não tem caractere
    let mn = 255, mx = 0; for (const v of g) { if (v < mn) mn = v; if (v > mx) mx = v; }
    if (mx - mn < (cfg.det && cfg.det.contrasteMin ? cfg.det.contrasteMin : 40)) return { chars: [], W, H, rr, b };
    // dilatação horizontal p/ juntar pontos da impressão matricial ("filtro de suavização")
    const suav = clamp((cfg.det && cfg.det.suavizacao) ?? 1, 0, 6);
    let bd = b;
    if (suav) {
      bd = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = 0;
        for (let j = -suav; j <= suav && !v; j++) for (let i = -suav; i <= suav && !v; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H && b[yy * W + xx]) v = 1; }
        bd[y * W + x] = v;
      }
    }
    const linhasP = projecao(bd, W, 0, 0, W, H, false);
    const maxL = Math.max(...linhasP, 1);
    let linhas = segmentos(linhasP, maxL * 0.06, 1).filter(([y0, y1]) => y1 - y0 >= 6);
    const chars = [];
    linhas.forEach(([ly0, ly1], li) => {
      const colP = projecao(bd, W, 0, ly0, W, ly1, true);
      let blocos = segmentos(colP, 0, 0).filter(([x0, x1]) => x1 - x0 >= 2);
      const altura = ly1 - ly0;
      // bloco largo demais = 2 caracteres colados: divide pela largura típica
      const largTip = (cfg.det && cfg.det.largCaractere) || altura * 0.72;
      const blocos2 = [];
      for (const [x0, x1] of blocos) {
        const n = Math.max(1, Math.round((x1 - x0) / (largTip * 1.15)));
        for (let k = 0; k < n; k++) blocos2.push([x0 + ((x1 - x0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n]);
      }
      const caixas = [];
      for (const [bx0, bx1] of blocos2) {
        const x0 = Math.floor(bx0), x1 = Math.ceil(bx1);
        // aperta no traço real (sem dilatação)
        let y0 = ly1, y1 = ly0, xx0 = x1, xx1 = x0;
        for (let y = ly0; y < ly1; y++) for (let x = x0; x < x1; x++) if (b[y * W + x]) {
          if (y < y0) y0 = y; if (y + 1 > y1) y1 = y + 1; if (x < xx0) xx0 = x; if (x + 1 > xx1) xx1 = x + 1;
        }
        if (y1 > y0 && xx1 > xx0) caixas.push({ xx0, xx1, y0, y1 });
      }
      // caracteres baixos (":" "." "-") recebem a altura dos caracteres cheios
      // vizinhos, centrada na linha naquele ponto (tolera texto inclinado)
      const alturas = caixas.map((q) => q.y1 - q.y0).sort((a, c) => a - c);
      const hMax = alturas.length ? alturas[alturas.length - 1] : 0;
      const altos = caixas.filter((q) => q.y1 - q.y0 >= hMax * 0.8);
      const hTip = altos.length ? altos.map((q) => q.y1 - q.y0).sort((a, c) => a - c)[altos.length >> 1] : hMax;
      for (const q of caixas) {
        let yA = q.y0, yB = q.y1;
        if (q.y1 - q.y0 < hTip * 0.8 && altos.length) {
          const cx = (q.xx0 + q.xx1) / 2;
          const viz = altos.reduce((m, a) => (Math.abs((a.xx0 + a.xx1) / 2 - cx) < Math.abs((m.xx0 + m.xx1) / 2 - cx) ? a : m), altos[0]);
          const meio = (viz.y0 + viz.y1) / 2;
          yA = Math.min(q.y0, Math.round(meio - hTip / 2)); yB = Math.max(q.y1, Math.round(meio + hTip / 2));
        }
        const vet = normalizarCaractere(tinta, W, q.xx0, yA, q.xx1, yB);
        const toImg = (u, v) => [rr.cx + (u - W / 2) * c - (v - H / 2) * s, rr.cy + (u - W / 2) * s + (v - H / 2) * c];
        chars.push({ linha: li, u0: q.xx0, v0: yA, u1: q.xx1, v1: yB, vet, cantos: [toImg(q.xx0, yA), toImg(q.xx1, yA), toImg(q.xx1, yB), toImg(q.xx0, yB)] });
      }
    });
    return { chars, W, H, rr, b, linhas: linhas.length };
  }

  // Biblioteca padrão: gerada com a própria fonte da impressora da cena
  let BIB_PADRAO = null;
  const CARACTERES_PADRAO = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/:-.";
  function bibliotecaPadrao() {
    if (BIB_PADRAO) return BIB_PADRAO;
    const D = V._desenho, passo = 3, lista = [];
    // cada caractere entre dois "8" (assim a altura da linha é a mesma do texto real)
    for (const ch of CARACTERES_PADRAO) {
      const Q = D.novoQuadro(120, 50, [0.93, 0.93, 0.9]);
      D.texto(Q, D.pose(0, 0, 0), 12, 12, "8" + ch + "8", passo, [0.04, 0.04, 0.05], {});
      const img = D.revelar(Q, { obturador: "1/1000" }, 7 + ch.charCodeAt(0));
      const ext = extrairCaracteres(img, { det: { corFonte: "preto" } }, { tipo: "ret", x: 4, y: 4, w: 112, h: 42 });
      if (ext.chars.length === 3) lista.push({ c: ch, vet: Array.from(ext.chars[1].vet), ativo: true });
    }
    BIB_PADRAO = lista;
    return lista;
  }

  function ferrOcr(ctx, cfg, reg) {
    const ext = extrairCaracteres(ctx.img, cfg, reg);
    const bib = (ctx.biblioteca && ctx.biblioteca(cfg.det && cfg.det.biblioteca)) || bibliotecaPadrao();
    const ativos = bib.filter((q) => q.ativo !== false);
    const restringir = cfg.det && cfg.det.restringir ? new Set(cfg.det.restringir.split("")) : null;
    const corrMin = Number((cfg.det && cfg.det.corrMin) ?? 70);
    const estabMin = Number((cfg.det && cfg.det.estabMin) ?? 5);
    let texto = "", corrPior = 100, estabPior = 100, linhaAnt = 0;
    const graficos = [];
    ext.chars.forEach((ch) => {
      if (ch.linha !== linhaAnt) { texto += "\n"; linhaAnt = ch.linha; }
      // melhor candidato por caractere (vários modelos do mesmo caractere contam uma vez)
      const porChar = new Map();
      for (const q of ativos) {
        if (restringir && !restringir.has(q.c)) continue;
        const cc = correlacao(ch.vet, q.vet) * 100;
        if (!porChar.has(q.c) || porChar.get(q.c) < cc) porChar.set(q.c, cc);
      }
      const ord = [...porChar.entries()].sort((a, b) => b[1] - a[1]);
      const c1 = ord[0] || ["?", 0], c2 = ord[1] || ["?", 0];
      const corr = r3(Math.max(0, c1[1])), estab = r3(Math.max(0, c1[1] - Math.max(0, c2[1])));
      const ok = corr >= corrMin && estab >= estabMin;
      texto += ok ? c1[0] : "?";
      corrPior = Math.min(corrPior, corr); estabPior = Math.min(estabPior, estab);
      graficos.push({ t: "caractere", cantos: ch.cantos, c: ok ? c1[0] : "?", ok });
    });
    if (!ext.chars.length) { corrPior = 0; estabPior = 0; }
    const linhas = texto.split("\n");
    const alvo = cfg.juiz && cfg.juiz.texto && cfg.juiz.texto.texto;
    let confere = 1;
    if (alvo) {
      const esperado = alvo.split("\\n").join("\n");
      confere = esperado.length === texto.length && [...esperado].every((c, i) => c === "?" || c === texto[i]) ? 1 : 0;
    }
    return {
      valores: { texto, qtdCaracteres: ext.chars.length, correlacao: r3(corrPior), estabilidade: r3(estabPior), confere, linha1: linhas[0] || "", linha2: linhas[1] || "" },
      graficos, extraidos: ext.chars.map((c) => ({ cantos: c.cantos, vet: Array.from(c.vet) })),
    };
  }

  // ------------------------------------------------------------------
  // CATÁLOGO DE EXECUÇÃO (motor de cada ferramenta)
  // ------------------------------------------------------------------
  const MOTORES = {
    area: (ctx, cfg, reg) => ferrArea(ctx, cfg, reg),
    blob: (ctx, cfg, reg) => ferrBlob(ctx, cfg, reg),
    padrao: (ctx, cfg, reg) => ferrPadrao(ctx, cfg, reg, false),
    shapetrax: (ctx, cfg, reg) => ferrPadrao(ctx, cfg, reg, true),
    bordaPos: (ctx, cfg, reg) => ferrBordaPos(ctx, cfg, reg),
    bordaLarg: (ctx, cfg, reg) => ferrBordaLarg(ctx, cfg, reg),
    bordaPasso: (ctx, cfg, reg) => ferrBordaPasso(ctx, cfg, reg),
    intensidade: (ctx, cfg, reg) => ferrIntensidade(ctx, cfg, reg),
    cor: (ctx, cfg, reg) => ferrCor(ctx, cfg, reg),
    ocr: (ctx, cfg, reg) => ferrOcr(ctx, cfg, reg),
  };

  /**
   * Executa uma ferramenta.
   *  ctx = { img, referencia(n) -> imagem, biblioteca(n) -> lista, ajuste: {T por id de ferramenta} }
   *  ferr = { id, motor, regiao, cfg, ajustePos (id da ferramenta de ajuste ou null) }
   *  Retorna { ok, valores, itens, graficos, regiao (já ajustada), tempoMs, erro }
   */
  function executarFerramenta(ctx, ferr) {
    const t0 = (typeof performance !== "undefined" ? performance : Date).now();
    const T = ferr.ajustePos && ctx.ajuste ? ctx.ajuste[ferr.ajustePos] : null;
    const reg = transformarRegiao(ferr.regiao, T);
    let r;
    try {
      const fn = MOTORES[ferr.motor];
      if (!fn) r = { erro: "motor", valores: {}, graficos: [] };
      else r = fn(ctx, ferr.cfg || {}, reg);
    } catch (e) {
      r = { erro: String(e && e.message || e), valores: {}, graficos: [] };
    }
    const j = julgar((ferr.cfg && ferr.cfg.juiz) || {}, r.valores || {});
    let ok = j.ok && !r.erro;
    if (ferr.motor === "ocr" && ferr.cfg && ferr.cfg.juiz && ferr.cfg.juiz.texto && ferr.cfg.juiz.texto.texto) { const c = r.valores.confere === 1; j.itens.texto = c; ok = ok && c; }
    const t1 = (typeof performance !== "undefined" ? performance : Date).now();
    delete r.R;
    return { ...r, ok, itens: j.itens, regiao: reg, tempoMs: Math.round((t1 - t0) * 10) / 10 };
  }

  /** Mede a ferramenta de ajuste de posição e devolve a transformação T */
  function transformacaoAjuste(ctx, ferr, resultadoAtual) {
    const ref = ctx.referencia(ferr.cfg.refImg ?? 0);
    if (!ref || !resultadoAtual || !resultadoAtual.ok) return null;
    const cache = ctx.cache || (ferr._refMed = ferr._refMed || new Map());
    const chave = JSON.stringify([ferr.regiao, ferr.cfg.padrao, ferr.cfg.det, ferr.cfg.extrair, ferr.cfg.realce, ferr.motor, ferr.cfg.refImg, ref.chave || ""]);
    if (!cache.has(chave)) {
      if (cache.size > 50) cache.clear();
      cache.set(chave, executarFerramenta({ ...ctx, img: ref, ajuste: null }, { ...ferr, ajustePos: null }));
    }
    const rr = cache.get(chave);
    if (!rr || !rr.ok) return null;
    const v0 = rr.valores, v = resultadoAtual.valores;
    const eixo = ferr.cfg.eixo || "xyt";
    return {
      ox: v0.x, oy: v0.y,
      dx: eixo.includes("x") ? v.x - v0.x : 0, dy: eixo.includes("y") ? v.y - v0.y : 0,
      dt: eixo.includes("t") && v.angulo !== undefined ? v.angulo - (v0.angulo || 0) : 0,
    };
  }

  return {
    cinza, rgbParaHsb, caixa, contem, mascara, paraRetRot, transformarRegiao, transformarPonto,
    preparar, histograma, otsu, perfilBorda, bordas, extrairCaracteres, bibliotecaPadrao,
    executarFerramenta, transformacaoAjuste, julgar, MOTORES, NX, NY,
  };
});
