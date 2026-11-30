/**
 * =====================================================================
 *  INSPEÇÃO EM SEGUNDO PLANO (worker_threads)
 * =====================================================================
 *  O processamento de imagem roda fora da linha principal: assim o envio
 *  cíclico EtherNet/IP para o CLP nunca atrasa, mesmo com Pattern Search
 *  ou OCR (que levam dezenas de ms em JavaScript).
 * =====================================================================
 */
"use strict";

const { parentPort } = require("worker_threads");
const fs = require("fs");
const path = require("path");
const V = require("./public/visao/vimg.js");
const P = require("./public/visao/vproc.js");

const PASTA_FOTOS = path.join(__dirname, "data", "imagens");
const cacheRef = new Map();        // descrição -> imagem (com modelos já preparados)
const cacheAjuste = new Map();     // medição da ferramenta de ajuste na referência

function imagemDe(desc, camera) {
  if (desc && desc.foto) {
    const arq = path.join(PASTA_FOTOS, String(desc.foto).replace(/[^\w-]/g, "") + ".rgb");
    let buf;
    try { buf = fs.readFileSync(arq); } catch (_) { buf = Buffer.alloc(V.LARG * V.ALT * 3, 40); }
    return V.aplicarCameraFoto(V.imagemDeRgb(new Uint8Array(buf)), desc.camera || camera || {});
  }
  return V.gerarCena({ ...desc, camera: desc.camera || camera || {} });
}

function referencia(config, n) {
  const d = config.referencias && config.referencias[n];
  if (!d) return null;
  const chave = JSON.stringify(d);
  if (!cacheRef.has(chave)) {
    if (cacheRef.size > 40) cacheRef.clear();
    const im = imagemDe(d, config.camera);
    im.chave = chave;
    cacheRef.set(chave, im);
  }
  return cacheRef.get(chave);
}

function inspecionar({ config, desc, biblioteca }) {
  const img = imagemDe(desc, config.camera);
  const bib = biblioteca && biblioteca.length ? biblioteca : null;
  const ctx = {
    img,
    referencia: (n) => referencia(config, n),
    biblioteca: () => (bib ? [...P.bibliotecaPadrao(), ...bib] : P.bibliotecaPadrao()),
    ajuste: {},
    cache: cacheAjuste,
  };
  const ferrs = [...config.ferramentas].sort((a, b) => a.id.localeCompare(b.id));
  const ordem = [...ferrs.filter((f) => f.ajuste), ...ferrs.filter((f) => !f.ajuste)];
  const res = {};
  for (const f of ordem) {
    const ex = f.execucao || { modo: "sempre" };
    let roda = ex.modo !== "nunca";
    if (ex.modo === "seguir") {
      const r = res[ex.ref];
      roda = !!(r && !r.pulada && (ex.quando === "NG" ? !r.ok : r.ok));
    }
    if (!roda) { res[f.id] = { id: f.id, pulada: true, ok: true, valores: {}, graficos: [], tempoMs: 0 }; continue; }
    if (f.ajustePos && !f.ajuste) {
      const ra = res[f.ajustePos];
      if (ra && !ra.pulada && (!ra.ok || !ctx.ajuste[f.ajustePos])) {
        res[f.id] = { id: f.id, ok: false, erro: "ajuste", valores: {}, graficos: [], tempoMs: 0, regiao: f.regiao };
        continue;
      }
    }
    const t0 = process.hrtime.bigint();
    const r = P.executarFerramenta(ctx, f);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    r.id = f.id;
    // tempo "de controlador": o CV-X480 processa bem mais rápido que JavaScript
    r.tempoMs = Math.max(0.1, Math.round(ms * 0.25 * 10) / 10);
    if (f.ajuste) ctx.ajuste[f.id] = P.transformacaoAjuste(ctx, f, r);
    res[f.id] = r;
  }
  // Julgamento da câmera = OU dos NG das ferramentas incluídas
  const ok = ferrs.every((f) => f.saidaJulg === false || res[f.id].pulada || res[f.id].ok);
  return { resultados: ferrs.map((f) => res[f.id]), ok, captura: 6.3 };
}

if (parentPort) {
  parentPort.on("message", (msg) => {
    try {
      parentPort.postMessage({ id: msg.id, r: inspecionar(msg) });
    } catch (e) {
      parentPort.postMessage({ id: msg.id, erro: String((e && e.stack) || e) });
    }
  });
}

// Sem worker_threads (Node antigo/empacotado): o cvx.js chama direto
module.exports = { inspecionar };
