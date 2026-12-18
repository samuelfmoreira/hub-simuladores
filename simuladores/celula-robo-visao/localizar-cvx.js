/**
 * =====================================================================
 *  ONDE ESTÁ A TELA DO CV-X480?
 * =====================================================================
 *  A célula abre a tela do simulador Keyence CV-X480 dentro dela (botão
 *  "Tela do CV-X"). O endereço padrão é http://127.0.0.1:3061, mas:
 *   - o CV-X pode estar parado ou nem instalado no HUB;
 *   - dentro do HUB, se a porta 3061 estiver ocupada, o HUB abre a tela
 *     do CV-X em outra porta (e avisa no cartão).
 *  Este módulo testa o endereço configurado e, se não responder,
 *  pergunta ao HUB (GET /api/estado, portas 4000 e 4010) onde o CV-X está
 *  e em que estado. Só lê: não liga nem para nada no HUB.
 * =====================================================================
 */
"use strict";

const http = require("http");

const PORTAS_HUB = [...new Set([Number(process.env.HUB_PORTA) || 0, 4000, 4010].filter(Boolean))];

function pegar(url, ms) {
  return new Promise((ok, falha) => {
    let u;
    try { u = new URL(url); } catch (e) { falha(e); return; }
    const req = http.get({ hostname: u.hostname, port: u.port || 80, path: (u.pathname || "/") + (u.search || ""), timeout: ms }, (res) => {
      let corpo = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { if (corpo.length < 2e6) corpo += c; });
      res.on("end", () => ok({ status: res.statusCode, corpo }));
    });
    req.on("timeout", () => req.destroy(new Error("tempo esgotado")));
    req.on("error", falha);
  });
}

/** A tela responde nesse endereço? */
async function responde(url) {
  try { const r = await pegar(url, 1500); return r.status < 500; } catch (_) { return false; }
}

/** Pergunta ao HUB pelo cartão do CV-X. { hub: false } se não achou HUB nenhum. */
async function perguntarHub() {
  for (const porta of PORTAS_HUB) {
    try {
      const r = await pegar(`http://127.0.0.1:${porta}/api/estado`, 1500);
      const j = JSON.parse(r.corpo);
      if (!j || !Array.isArray(j.simuladores)) continue;
      // [HUB] o HUB tem dois CV-X (o CV-X400 básico, porta 3001, e o CV-X480, porta 3061): procura o CV-X480 primeiro
      // (o nome usa hífen não separável, "CV‑X480", por isso o ".?" nas expressões)
      const sim = j.simuladores.find((s) => /cv.?x.?480/i.test(String(s.id || "")) || /cv.?x.?480/i.test(String(s.nome || "")))
        || j.simuladores.find((s) => /cv-?x/i.test(String(s.id || "")) || /cv-?x\s*4\d0/i.test(String(s.nome || "")));
      return { hub: true, sim: sim || null };
    } catch (_) { /* nessa porta não tem HUB */ }
  }
  return { hub: false, sim: null };
}

const ehPadraoLocal = (url) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i.test(String(url || ""));

/**
 * Resultado:
 *   { ok: true, url, mudou }                       tela respondendo em url (mudou = porta diferente da configurada)
 *   { ok: false, motivo: "parado"|"iniciando"|"naoInstalado"|"semResposta", url, nome?, versao? }
 */
async function localizar(urlConfig) {
  if (await responde(urlConfig)) return { ok: true, url: urlConfig, mudou: false };
  const h = await perguntarHub();
  if (h.sim) {
    const ex = h.sim.execucao || {};
    const base = { nome: h.sim.nome || "Keyence CV-X480", versao: h.sim.versao || "" };
    if (["rodando", "iniciando"].includes(ex.estado) && ex.httpPort) {
      const u = `http://127.0.0.1:${ex.httpPort}`;
      if (await responde(u)) return { ok: true, url: u, mudou: u !== urlConfig.replace(/\/$/, ""), ...base };
      return { ok: false, motivo: "iniciando", url: u, ...base };
    }
    return { ok: false, motivo: "parado", url: urlConfig, ...base };
  }
  if (h.hub) return { ok: false, motivo: "naoInstalado", url: urlConfig };
  return { ok: false, motivo: "semResposta", url: urlConfig };
}

module.exports = { localizar, ehPadraoLocal };
