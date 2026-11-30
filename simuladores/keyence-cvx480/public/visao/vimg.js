/**
 * =====================================================================
 *  CV-X SIMULADO — IMAGEM E CENAS (código comum ao servidor e à tela)
 * =====================================================================
 *  A mesma função gera a imagem no servidor (inspeção de verdade, que vai
 *  para o CLP) e no navegador (tela), a partir de uma "descrição de cena"
 *  { cena, semente, pose, defeitos, camera }. Assim só a descrição viaja
 *  pela rede e as duas pontas enxergam exatamente os mesmos pixels.
 *
 *  Imagem: 640 x 480 (câmera VGA colorida, como a CA-HX048C), RGB 8 bits.
 *  As cenas são desenhadas "em refletância" e depois passam pela câmera:
 *  obturador e sensibilidade mudam o brilho (satura como a real) e
 *  acrescentam ruído.
 * =====================================================================
 */
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module === "object" && module.exports) module.exports = m;
  else { raiz.CVXV = raiz.CVXV || {}; Object.assign(raiz.CVXV, m); }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LARG = 640;
  const ALT = 480;

  // ------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------
  function rng(semente) {
    let a = (semente >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashTexto(t) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function novaImagem(w = LARG, h = ALT, cor = [0, 0, 0]) {
    const d = new Uint8ClampedArray(w * h * 3);
    for (let i = 0; i < w * h; i++) { d[i * 3] = cor[0]; d[i * 3 + 1] = cor[1]; d[i * 3 + 2] = cor[2]; }
    return { w, h, d };
  }

  // Buffer de refletância em ponto flutuante (0..1 por canal) usado no desenho
  function novoQuadro(w, h, cor) {
    const f = new Float32Array(w * h * 3);
    for (let i = 0; i < w * h; i++) { f[i * 3] = cor[0]; f[i * 3 + 1] = cor[1]; f[i * 3 + 2] = cor[2]; }
    return { w, h, f };
  }

  // ------------------------------------------------------------------
  // Pose: coordenadas locais da peça (mm virtuais = px) -> imagem
  // ------------------------------------------------------------------
  function pose(cx, cy, angGraus) {
    const a = (angGraus * Math.PI) / 180;
    return { cx, cy, c: Math.cos(a), s: Math.sin(a) };
  }
  const POSE0 = pose(0, 0, 0);
  function paraImagem(T, u, v) { return [T.cx + u * T.c - v * T.s, T.cy + u * T.s + v * T.c]; }
  function paraLocal(T, x, y) { const dx = x - T.cx, dy = y - T.cy; return [dx * T.c + dy * T.s, -dx * T.s + dy * T.c]; }

  /**
   * Desenha uma forma definida por distância com sinal (sdf, em px locais,
   * negativa dentro). caixa = [u0, v0, u1, v1] em coordenadas locais.
   * Borda suavizada em 1 px (anti-serrilhado). alfa = opacidade.
   */
  function desenharSdf(Q, T, caixa, sdf, cor, alfa = 1) {
    const cantos = [[caixa[0], caixa[1]], [caixa[2], caixa[1]], [caixa[0], caixa[3]], [caixa[2], caixa[3]]].map((p) => paraImagem(T, p[0], p[1]));
    const x0 = Math.max(0, Math.floor(Math.min(...cantos.map((p) => p[0])) - 2));
    const x1 = Math.min(Q.w - 1, Math.ceil(Math.max(...cantos.map((p) => p[0])) + 2));
    const y0 = Math.max(0, Math.floor(Math.min(...cantos.map((p) => p[1])) - 2));
    const y1 = Math.min(Q.h - 1, Math.ceil(Math.max(...cantos.map((p) => p[1])) + 2));
    const f = Q.f;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [u, v] = paraLocal(T, x + 0.5, y + 0.5);
        const d = sdf(u, v);
        if (d >= 0.7) continue;
        const k = alfa * clamp(0.5 - d, 0, 1);
        if (k <= 0) continue;
        const i = (y * Q.w + x) * 3;
        f[i] += (cor[0] - f[i]) * k;
        f[i + 1] += (cor[1] - f[i + 1]) * k;
        f[i + 2] += (cor[2] - f[i + 2]) * k;
      }
    }
  }

  // Formas básicas (coordenadas locais)
  function ret(Q, T, u, v, w, h, cor, alfa, raio = 0) {
    const cx = u + w / 2, cy = v + h / 2, hx = w / 2, hy = h / 2;
    desenharSdf(Q, T, [u - 1, v - 1, u + w + 1, v + h + 1], (x, y) => {
      const qx = Math.abs(x - cx) - hx + raio, qy = Math.abs(y - cy) - hy + raio;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - raio;
    }, cor, alfa);
  }
  function circ(Q, T, cx, cy, r, cor, alfa) {
    desenharSdf(Q, T, [cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], (x, y) => Math.hypot(x - cx, y - cy) - r, cor, alfa);
  }
  function anel(Q, T, cx, cy, r1, r2, cor, alfa) {
    desenharSdf(Q, T, [cx - r2 - 1, cy - r2 - 1, cx + r2 + 1, cy + r2 + 1], (x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      return Math.max(d - r2, r1 - d);
    }, cor, alfa);
  }
  function elipse(Q, T, cx, cy, rx, ry, cor, alfa) {
    desenharSdf(Q, T, [cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1], (x, y) => {
      const k = Math.hypot((x - cx) / rx, (y - cy) / ry);
      return (k - 1) * Math.min(rx, ry);
    }, cor, alfa);
  }
  function poligono(Q, T, pts, cor, alfa) {
    const us = pts.map((p) => p[0]), vs = pts.map((p) => p[1]);
    desenharSdf(Q, T, [Math.min(...us) - 1, Math.min(...vs) - 1, Math.max(...us) + 1, Math.max(...vs) + 1], (x, y) => {
      let d = Infinity, s = 1;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[j], [bx, by] = pts[i];
        const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
        const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
        d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
        const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * d;
    }, cor, alfa);
  }
  function linha(Q, T, u0, v0, u1, v1, esp, cor, alfa) {
    const r = esp / 2;
    desenharSdf(Q, T, [Math.min(u0, u1) - r - 1, Math.min(v0, v1) - r - 1, Math.max(u0, u1) + r + 1, Math.max(v0, v1) + r + 1], (x, y) => {
      const ex = u1 - u0, ey = v1 - v0, wx = x - u0, wy = y - v0;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
      return Math.hypot(wx - ex * t, wy - ey * t) - r;
    }, cor, alfa);
  }

  // ------------------------------------------------------------------
  // Fonte matricial 5 x 7 (impressora jato de tinta / etiqueta)
  // ------------------------------------------------------------------
  const FONTE = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "10001", "11001", "10101", "10011", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "10001", "01010", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  };

  /**
   * Escreve texto matricial. passo = distância entre pontos (px),
   * pontos = true desenha bolinhas (jato de tinta), false = quadrados cheios.
   * falhas: conjunto de índices de caractere a omitir; borrao: índice a borrar.
   */
  function texto(Q, T, u, v, str, passo, cor, opc = {}) {
    const r = opc.pontos === false ? passo / 2 : passo * 0.42;
    let x = u;
    for (let k = 0; k < str.length; k++) {
      const g = FONTE[str[k]] || FONTE[" "];
      const apagado = opc.falta && opc.falta.has(k);
      if (!apagado) {
        for (let lin = 0; lin < 7; lin++) {
          for (let col = 0; col < 5; col++) {
            if (g[lin][col] !== "1") continue;
            const px = x + col * passo + passo / 2, py = v + lin * passo + passo / 2;
            if (opc.pontos === false) ret(Q, T, px - r, py - r, 2 * r, 2 * r, cor, opc.alfa ?? 1);
            else circ(Q, T, px, py, r, cor, opc.alfa ?? 1);
          }
        }
      }
      if (opc.borrao && opc.borrao.has(k)) elipse(Q, T, x + 2.5 * passo, v + 3.5 * passo, 3.2 * passo, 4.2 * passo, cor, 0.85);
      x += 6 * passo;
    }
    return x - u;
  }
  const larguraTexto = (str, passo) => str.length * 6 * passo - passo;

  // Símbolo 2D (estilo QR 21x21) só para desenho: o conteúdo vem da cena
  function simbolo2D(Q, T, u, v, tam, conteudo, cor = [0.05, 0.05, 0.05]) {
    const n = 21, m = tam / n;
    const r = rng(hashTexto(conteudo || "vazio"));
    const finder = (i, j) => {
      const dentro = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7;
      for (const [a, b] of [[0, 0], [0, 14], [14, 0]]) {
        if (dentro(a, b)) {
          const ii = i - a, jj = j - b;
          return ii === 0 || ii === 6 || jj === 0 || jj === 6 || (ii >= 2 && ii <= 4 && jj >= 2 && jj <= 4);
        }
      }
      return null;
    };
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let on = finder(i, j);
        if (on === null) {
          const perto = (i < 8 && j < 8) || (i < 8 && j > 12) || (i > 12 && j < 8);
          on = perto ? false : r() < 0.5;
        }
        if (on) ret(Q, T, u + j * m, v + i * m, m + 0.3, m + 0.3, cor);
      }
    }
  }

  // ------------------------------------------------------------------
  // Câmera: refletância -> imagem 8 bits (obturador, sensibilidade, ruído)
  // ------------------------------------------------------------------
  const OBTURADORES = ["1/15", "1/30", "1/60", "1/120", "1/240", "1/500", "1/1000", "1/2000", "1/5000", "1/10000", "1/20000"];
  function fatorExposicao(cam) {
    const ob = OBTURADORES.includes(cam.obturador) ? cam.obturador : "1/120";
    const t = 1 / Number(ob.split("/")[1]);              // s
    const ref = 1 / 1000;                                 // exposição que dá brilho nominal com a iluminação padrão
    const luz = cam.iluminacao === undefined ? 1 : cam.iluminacao;
    const sens = cam.sensibilidade || 1;
    return (t / ref) * sens * luz * 0.92;
  }

  function revelar(Q, cam, semente) {
    const img = novaImagem(Q.w, Q.h);
    const k = fatorExposicao(cam || {}) * 255;
    const sens = (cam && cam.sensibilidade) || 1;
    const sigma = 1.6 + 0.9 * (sens - 1);
    const r = rng(semente ^ 0x9e3779b9);
    const desloc = (cam && Number(cam.shift)) || 0;
    const span = cam && cam.span !== undefined ? Number(cam.span) : 1;
    // Ruído gaussiano aproximado (soma de 3 uniformes)
    const ruido = () => (r() + r() + r() - 1.5) * 2 * sigma;
    const w = Q.w, h = Q.h, f = Q.f, d = img.d;
    for (let y = 0; y < h; y++) {
      // vinheta suave da lente
      const vy = (y - h / 2) / h;
      for (let x = 0; x < w; x++) {
        const vx = (x - w / 2) / w;
        const vin = 1 - 0.22 * (vx * vx + vy * vy);
        const i = (y * w + x) * 3;
        const n = ruido();
        for (let c = 0; c < 3; c++) {
          let v = f[i + c] * k * vin + n;
          v = (v - 128) * span + 128 + desloc;
          d[i + c] = v;
        }
      }
    }
    return img;
  }

  // ------------------------------------------------------------------
  // CENAS (peças geradas)
  // ------------------------------------------------------------------
  /*
   * Cada cena recebe: { semente, pose:{dx,dy,ang}, defeitos:{...}, dados:{...} }
   * e devolve { Q (quadro em refletância), meta (verdade da cena) }.
   */
  const COR = {
    esteira: [0.16, 0.17, 0.18], branco: [0.93, 0.93, 0.9], preto: [0.04, 0.04, 0.05],
    laranja: [0.95, 0.5, 0.08], verde: [0.12, 0.62, 0.25], vermelho: [0.82, 0.1, 0.1], azul: [0.12, 0.3, 0.75],
    pcb: [0.05, 0.33, 0.18], ouro: [0.85, 0.68, 0.25], estanho: [0.78, 0.8, 0.82], cinza: [0.55, 0.56, 0.58],
    aco: [0.08, 0.08, 0.09], luzFundo: [0.97, 0.97, 0.97],
  };

  function texturaEsteira(Q, r) {
    // trama da correia transportadora
    for (let y = 0; y < Q.h; y++) {
      const fy = 0.012 * Math.sin(y * 0.9) + (r() - 0.5) * 0.02;
      for (let x = 0; x < Q.w; x++) {
        const i = (y * Q.w + x) * 3;
        const t = fy + 0.01 * Math.sin(x * 1.3);
        Q.f[i] += t; Q.f[i + 1] += t; Q.f[i + 2] += t;
      }
    }
  }

  const CENAS = {
    // ---------------------------------------------------------------
    etiqueta: {
      nome: { pt: "Etiqueta com validade e lote", en: "Label with expiry and lot" },
      defeitos: [
        { id: "semEtiqueta", pt: "Sem etiqueta", en: "No label" },
        { id: "semLogo", pt: "Logotipo ausente", en: "Logo missing" },
        { id: "faltaCaractere", pt: "Falha de impressão (falta caractere)", en: "Missing character" },
        { id: "borrao", pt: "Impressão borrada", en: "Smudged print" },
        { id: "loteErrado", pt: "Lote errado", en: "Wrong lot" },
        { id: "corErrada", pt: "Faixa de cor errada (vermelha)", en: "Wrong color band (red)" },
        { id: "tintaFraca", pt: "Tinta fraca (baixo contraste)", en: "Faded ink" },
        { id: "barrasFaltando", pt: "Código de barras falhado", en: "Damaged bar code" },
      ],
      dadosPadrao: { validade: "VAL 29/11/27", lote: "L2611A 14:32" },
      gerar(p) {
        const r = rng(p.semente);
        const Q = novoQuadro(LARG, ALT, COR.esteira);
        texturaEsteira(Q, r);
        const d = p.defeitos || {};
        const meta = { pecas: [] };
        if (d.semEtiqueta) return { Q, meta };
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        // sombra e etiqueta
        ret(Q, pose(T.cx + 4, T.cy + 5, p.pose.ang || 0), -190, -120, 380, 240, [0.07, 0.07, 0.08], 0.5, 8);
        ret(Q, T, -190, -120, 380, 240, COR.branco, 1, 8);
        // logotipo: círculo laranja com seta branca (alvo do Pattern Search)
        if (!d.semLogo) {
          circ(Q, T, -138, -66, 34, COR.laranja);
          poligono(Q, T, [[-153, -86], [-153, -46], [-116, -66]], COR.branco);
          ret(Q, T, -164, -84, 6, 36, COR.branco, 1, 1);
        }
        // nome do produto em blocos
        texto(Q, T, -88, -88, "CV-X DEMO", 3, COR.preto, { pontos: false });
        // faixa de cor da variante
        ret(Q, T, -88, -52, 250, 16, d.corErrada ? COR.vermelho : COR.verde, 1, 2);
        // código de barras (passo fixo: bom para Edge Pitch / contagem de bordas)
        const larg = [3, 3, 6, 3, 9, 3, 3, 6, 6, 3, 3, 9, 3, 6, 3, 3, 6, 3, 9, 3, 3, 6];
        let bx = -170;
        larg.forEach((w, i) => {
          const falha = d.barrasFaltando && (i === 7 || i === 8);
          if (i % 2 === 0 && !falha) ret(Q, T, bx, 64, w, 44, COR.preto);
          bx += w + 3;
        });
        // textos de validade e lote (OCR)
        const tinta = d.tintaFraca ? [0.55, 0.55, 0.55] : COR.preto;
        const val = (p.dados && p.dados.validade) || CENAS.etiqueta.dadosPadrao.validade;
        let lote = (p.dados && p.dados.lote) || CENAS.etiqueta.dadosPadrao.lote;
        if (d.loteErrado) lote = lote.replace(/^L\d{4}/, "L2610");
        const falta = d.faltaCaractere ? new Set([3]) : null;
        const borrao = d.borrao ? new Set([2]) : null;
        texto(Q, T, -170, -20, val, 3, tinta, {});
        texto(Q, T, -170, 18, lote, 3, tinta, { falta, borrao });
        meta.textos = { validade: val, lote };
        return { Q, meta };
      },
    },

    // ---------------------------------------------------------------
    placa: {
      nome: { pt: "Placa eletrônica (PCB)", en: "Printed circuit board" },
      defeitos: [
        { id: "semCapacitor", pt: "Capacitor ausente", en: "Capacitor missing" },
        { id: "pinoTorto", pt: "Pino do conector torto", en: "Bent connector pin" },
        { id: "pinoFaltando", pt: "Pino do conector faltando", en: "Missing connector pin" },
        { id: "ledVermelho", pt: "LED de cor errada (vermelho)", en: "Wrong LED color (red)" },
        { id: "ledApagado", pt: "LED apagado", en: "LED off" },
        { id: "semParafuso", pt: "Parafuso faltando", en: "Screw missing" },
        { id: "chipGirado", pt: "CI montado girado", en: "IC rotated" },
      ],
      gerar(p) {
        const r = rng(p.semente);
        const Q = novoQuadro(LARG, ALT, COR.esteira);
        texturaEsteira(Q, r);
        const d = p.defeitos || {};
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        ret(Q, pose(T.cx + 4, T.cy + 5, p.pose.ang || 0), -220, -150, 440, 300, [0.05, 0.05, 0.05], 0.5, 10);
        ret(Q, T, -220, -150, 440, 300, COR.pcb, 1, 10);
        // trilhas
        for (let k = 0; k < 7; k++) linha(Q, T, -120, -100 + k * 14, 60, -100 + k * 14, 3, [0.08, 0.42, 0.24]);
        linha(Q, T, 70, 40, 160, 40, 3, [0.08, 0.42, 0.24]);
        // furos de fixação com parafusos (4 cantos)
        [[-195, -125], [195, -125], [-195, 125], [195, 125]].forEach(([u, v], i) => {
          anel(Q, T, u, v, 9, 15, COR.estanho);
          if (d.semParafuso && i === 3) circ(Q, T, u, v, 9, [0.02, 0.02, 0.02]);
          else { circ(Q, T, u, v, 11, [0.62, 0.63, 0.66]); linha(Q, T, u - 7, v, u + 7, v, 2.4, [0.25, 0.25, 0.27]); linha(Q, T, u, v - 7, u, v + 7, 2.4, [0.25, 0.25, 0.27]); }
        });
        // CI (chip preto com marcação)
        const Tc = pose(...paraImagem(T, -40, 20), (p.pose.ang || 0) + (d.chipGirado ? 90 : 0));
        ret(Q, Tc, -60, -36, 120, 72, [0.07, 0.07, 0.08], 1, 3);
        for (let k = 0; k < 8; k++) { ret(Q, Tc, -52 + k * 14.5, -46, 7, 10, COR.estanho); ret(Q, Tc, -52 + k * 14.5, 36, 7, 10, COR.estanho); }
        circ(Q, Tc, -46, -22, 5, [0.3, 0.3, 0.32]);
        texto(Q, Tc, -38, -8, "MX32", 2.4, [0.75, 0.75, 0.75], { pontos: false });
        // capacitor eletrolítico (vista de cima)
        if (!d.semCapacitor) {
          circ(Q, T, 120, -60, 34, [0.15, 0.2, 0.55]);
          circ(Q, T, 120, -60, 30, [0.62, 0.64, 0.68]);
          linha(Q, T, 104, -76, 136, -44, 3, [0.4, 0.4, 0.42]);
          linha(Q, T, 104, -44, 136, -76, 3, [0.4, 0.4, 0.42]);
        } else {
          anel(Q, T, 120, -60, 26, 34, [0.85, 0.85, 0.85]);
          circ(Q, T, 108, -60, 4, COR.estanho); circ(Q, T, 132, -60, 4, COR.estanho);
        }
        // LED
        const corLed = d.ledApagado ? [0.85, 0.85, 0.8] : d.ledVermelho ? [1, 0.12, 0.08] : [0.2, 1, 0.3];
        ret(Q, T, 150, 50, 30, 20, [0.9, 0.9, 0.88], 1, 2);
        circ(Q, T, 165, 60, 8, corLed);
        if (!d.ledApagado) circ(Q, T, 165, 60, 4, [1, 1, 0.95]);
        // conector com 8 pinos (passo 22 px) — Edge Pitch / contagem
        ret(Q, T, -170, 70, 200, 56, [0.92, 0.92, 0.9], 1, 3);
        for (let k = 0; k < 8; k++) {
          if (d.pinoFaltando && k === 5) continue;
          const desvio = d.pinoTorto && k === 2 ? 8 : 0;
          ret(Q, T, -155 + k * 22 + desvio, 82, 10, 32, COR.ouro, 1, 1);
        }
        return { Q, meta: {} };
      },
    },

    // ---------------------------------------------------------------
    flange: {
      nome: { pt: "Flange com furos (luz de fundo)", en: "Flange with holes (backlight)" },
      defeitos: [
        { id: "faltaFuro", pt: "Falta 1 furo", en: "Missing hole" },
        { id: "extFora", pt: "Ø externo maior (80,45 mm)", en: "Outer Ø too large" },
        { id: "intFora", pt: "Ø interno menor (39,70 mm)", en: "Inner Ø too small" },
        { id: "rebarba", pt: "Rebarba na borda", en: "Burr on edge" },
        { id: "semPeca", pt: "Sem peça", en: "No part" },
      ],
      // escala da cena: 4 px por mm
      gerar(p) {
        const Q = novoQuadro(LARG, ALT, COR.luzFundo);
        const d = p.defeitos || {};
        const dd = p.dados || {};
        if (d.semPeca || dd.presente === false) return { Q, meta: { escala: 4 } };
        const esc = 4;
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        const ext = (dd.diamExt || (d.extFora ? 80.45 : 80)) * esc / 2;
        const int = (dd.diamInt || (d.intFora ? 39.7 : 40)) * esc / 2;
        const nf = dd.furos !== undefined ? dd.furos : d.faltaFuro ? 5 : 6;
        anel(Q, T, 0, 0, int, ext, COR.aco);
        for (let k = 0; k < 6; k++) {
          if (k >= nf) continue;
          const a = (k * 60 * Math.PI) / 180;
          circ(Q, T, Math.cos(a) * 30 * esc, Math.sin(a) * 30 * esc, 5 * esc, COR.luzFundo);
        }
        if (d.rebarba) poligono(Q, T, [[ext - 2, -10], [ext + 9, -3], [ext + 7, 4], [ext - 2, 8]], COR.aco);
        return { Q, meta: { escala: esc } };
      },
    },

    // ---------------------------------------------------------------
    tampas: {
      nome: { pt: "Bandeja de tampas (12)", en: "Tray of caps (12)" },
      defeitos: [
        { id: "faltaTampa", pt: "Falta 1 tampa", en: "Missing cap" },
        { id: "corErrada", pt: "Tampa de cor errada (vermelha)", en: "Wrong cap color (red)" },
        { id: "tampaDeslocada", pt: "Tampa fora do lugar", en: "Misplaced cap" },
        { id: "semLacre", pt: "Tampa sem lacre (anel)", en: "Cap without seal ring" },
        { id: "tampaExtra", pt: "Tampa solta sobre a bandeja", en: "Loose extra cap" },
      ],
      gerar(p) {
        const r = rng(p.semente);
        const Q = novoQuadro(LARG, ALT, COR.esteira);
        texturaEsteira(Q, r);
        const d = p.defeitos || {};
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        ret(Q, pose(T.cx + 4, T.cy + 5, p.pose.ang || 0), -215, -160, 430, 320, [0.05, 0.05, 0.05], 0.5, 12);
        ret(Q, T, -215, -160, 430, 320, [0.42, 0.43, 0.45], 1, 12);
        for (let lin = 0; lin < 3; lin++) for (let col = 0; col < 4; col++) {
          const i = lin * 4 + col;
          let u = -150 + col * 100, v = -100 + lin * 100;
          anel(Q, T, u, v, 0, 38, [0.3, 0.31, 0.33]);              // alvéolo
          if (d.faltaTampa && i === 6) { circ(Q, T, u, v, 34, [0.12, 0.12, 0.13]); continue; }
          if (d.tampaDeslocada && i === 2) { u += 16; v -= 12; }
          const cor = d.corErrada && i === 9 ? [0.85, 0.12, 0.1] : [0.12, 0.32, 0.85];
          circ(Q, T, u, v, 32, cor);
          if (!(d.semLacre && i === 4)) anel(Q, T, u, v, 26, 30, cor.map((c) => c * 0.6));
          circ(Q, T, u, v, 20, cor.map((c) => Math.min(1, c * 1.15 + 0.04)));
          circ(Q, T, u - 9, v - 10, 5, [1, 1, 1], 0.35);
        }
        if (d.tampaExtra) { circ(Q, T, 0, 50, 32, [0.12, 0.32, 0.85]); circ(Q, T, 0, 50, 20, [0.18, 0.4, 0.95]); }
        return { Q, meta: {} };
      },
    },

    // ---------------------------------------------------------------
    blister: {
      nome: { pt: "Blister de comprimidos (10)", en: "Pill blister (10)" },
      defeitos: [
        { id: "faltaComprimido", pt: "Falta 1 comprimido", en: "Missing pill" },
        { id: "quebrado", pt: "Comprimido quebrado", en: "Broken pill" },
        { id: "mancha", pt: "Comprimido manchado", en: "Stained pill" },
        { id: "corErrada", pt: "Comprimido de outro produto (amarelo)", en: "Wrong pill (yellow)" },
        { id: "dobrado", pt: "Dois comprimidos num alvéolo", en: "Two pills in one pocket" },
      ],
      gerar(p) {
        const r = rng(p.semente);
        const Q = novoQuadro(LARG, ALT, [0.1, 0.11, 0.12]);
        texturaEsteira(Q, r);
        const d = p.defeitos || {};
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        ret(Q, T, -240, -130, 480, 260, [0.66, 0.68, 0.71], 1, 14);       // alumínio
        for (let k = 0; k < 14; k++) linha(Q, T, -235, -125 + k * 19, 235, -125 + k * 19, 1, [0.72, 0.74, 0.77], 0.6);
        for (let lin = 0; lin < 2; lin++) for (let col = 0; col < 5; col++) {
          const i = lin * 5 + col, u = -180 + col * 90, v = -55 + lin * 110;
          elipse(Q, T, u, v, 38, 27, [0.8, 0.82, 0.85]);                   // alvéolo de PVC
          elipse(Q, T, u + 2, v + 3, 33, 22, [0.5, 0.52, 0.55], 0.6);       // sombra
          if (d.faltaComprimido && i === 3) continue;
          const cor = d.corErrada && i === 1 ? [0.97, 0.86, 0.3] : [0.96, 0.96, 0.94];
          if (d.quebrado && i === 7) { poligono(Q, T, [[u - 31, v - 6], [u - 6, v - 21], [u + 4, v - 5], [u - 4, v + 6], [u + 6, v + 19], [u - 22, v + 15]], cor); continue; }
          elipse(Q, T, u, v, 31, 21, cor);
          linha(Q, T, u, v - 17, u, v + 17, 1.5, cor.map((c) => c * 0.8));   // vinco
          if (d.mancha && i === 5) circ(Q, T, u + 10, v + 4, 6, [0.35, 0.25, 0.18]);
          if (d.dobrado && i === 8) { elipse(Q, T, u + 10, v - 6, 31, 21, cor.map((c) => c * 0.97)); linha(Q, T, u + 10, v - 23, u + 10, v + 11, 1.5, cor.map((c) => c * 0.75)); }
        }
        texto(Q, T, -230, 112, "LOTE 2611B", 1.6, [0.2, 0.2, 0.22], { pontos: false });
        return { Q, meta: {} };
      },
    },

    // ---------------------------------------------------------------
    qr: {
      nome: { pt: "Caixa com 6 QR codes", en: "Box with 6 QR codes" },
      defeitos: [],
      gerar(p) {
        const r = rng(p.semente);
        const Q = novoQuadro(LARG, ALT, [0.12, 0.12, 0.13]);
        texturaEsteira(Q, r);
        const dd = p.dados || {};
        const T = pose(320 + (p.pose.dx || 0), 240 + (p.pose.dy || 0), p.pose.ang || 0);
        ret(Q, T, -200, -150, 400, 300, [0.78, 0.66, 0.48], 1, 4);         // caixa de papelão
        ret(Q, T, -180, -130, 360, 260, COR.branco, 1, 3);                  // etiqueta
        const textos = [dd.maior || "", ...(dd.menores || [])];
        const ocultos = dd.ocultos || [];
        simbolo2D(Q, T, -55, -118, 110, textos[0]);
        texto(Q, T, -150, 2, "LOTE", 3, COR.preto, { pontos: false });
        for (let k = 0; k < 5; k++) {
          const u = -165 + k * 68;
          ret(Q, T, u - 3, 37, 62, 62, [0.97, 0.97, 0.97]);
          if (!ocultos[k + 1]) simbolo2D(Q, T, u, 40, 56, textos[k + 1] || "");
          else ret(Q, T, u - 2, 38, 60, 60, [0.45, 0.42, 0.38], 1, 6);
        }
        if (ocultos[0]) ret(Q, T, -60, -122, 120, 118, [0.45, 0.42, 0.38], 1, 8);
        return { Q, meta: {} };
      },
    },
  };

  /**
   * Gera a imagem final de uma descrição de cena.
   * desc = { cena, semente, pose, defeitos, dados, camera }
   */
  function gerarCena(desc) {
    const def = CENAS[desc.cena] || CENAS.etiqueta;
    const { Q, meta } = def.gerar({ semente: desc.semente >>> 0, pose: desc.pose || {}, defeitos: desc.defeitos || {}, dados: desc.dados || {} });
    const img = revelar(Q, desc.camera || {}, desc.semente >>> 0);
    img.meta = meta;
    return img;
  }

  // Imagem a partir de pixels RGB crus (foto carregada pelo usuário)
  function imagemDeRgb(buf, w = LARG, h = ALT) {
    const d = new Uint8ClampedArray(w * h * 3);
    d.set(buf.subarray ? buf.subarray(0, w * h * 3) : buf.slice(0, w * h * 3));
    return { w, h, d, meta: {} };
  }

  // Ajuste de câmera aplicado a uma foto (brilho relativo ao obturador padrão)
  function aplicarCameraFoto(img, cam) {
    const k = fatorExposicao(cam || {}) / fatorExposicao({});
    const desloc = (cam && Number(cam.shift)) || 0;
    const span = cam && cam.span !== undefined ? Number(cam.span) : 1;
    if (Math.abs(k - 1) < 1e-6 && !desloc && span === 1) return img;
    const out = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d.length), meta: img.meta };
    for (let i = 0; i < img.d.length; i++) out.d[i] = (img.d[i] * k - 128) * span + 128 + desloc;
    return out;
  }

  return {
    LARG, ALT, rng, hashTexto, novaImagem, CENAS, gerarCena, imagemDeRgb, aplicarCameraFoto,
    OBTURADORES, FONTE, fatorExposicao,
    _desenho: { novoQuadro, pose, ret, circ, anel, elipse, poligono, linha, texto, larguraTexto, revelar },
  };
});
