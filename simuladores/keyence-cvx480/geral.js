/**
 * =====================================================================
 *  PROGRAMA GENÉRICO DO CV-X ("Program Setting (Generic)", manual 1-23)
 * =====================================================================
 *  O usuário monta o programa na própria tela: adiciona ferramentas pelo
 *  Catálogo de Ferramentas, desenha as regiões, registra imagens de
 *  referência e escolhe o que vai para o CLP em Saída > EtherNet/IP:
 *
 *   ÁREA DE BITS (bytes 4..11) ...... "Tool Judge Value 0..63"
 *       item: Status Total ou uma ferramenta; tempo: No estado NG/OK
 *   ÁREA DE BYTES (Result Data 1..) . começa no byte 48 (offset padrão)
 *       cada dado ocupa 2 words (4 bytes):
 *        - Valor medido: ponto fixo (x 1000, DINT) ou ponto flutuante
 *          (REAL), conforme Global > EtherNet/IP > Ponto decimal.
 *          Itens inteiros (contagem, área...) vão sem o x 1000.
 *        - Valor julgado: 0 = OK, 1 = NG
 *        - Variáveis: Cont total, Cont OK, Cont NG, Prog. Hora, Interv,
 *          Data e hora (6 x 4 bytes), Nº de execução
 *        - String do OCR: 1 caractere por 4 bytes, 20 caracteres
 *   Ferramenta pulada (condição de execução): "Saída 0" ou "Nenhuma"
 *   (mantém o valor anterior), como no manual 3-114.
 * =====================================================================
 */

"use strict";

const CAT = require("./public/visao/vcat.js");

const TAM_STRING = 20;            // caracteres do OCR na área de bytes

function configPadrao() {
  return {
    offsetDados: 48,
    camera: { modelo: "CA-HX048C", obturador: "1/1000", sensibilidade: 1, iluminacao: 1, shift: 0, span: 1 },
    cenaSugerida: null,
    referencias: {},                 // "0": descrição da imagem registrada
    ferramentas: [],
    saidas: [
      { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
      { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    ],
    saidaBytes: [],                  // [{ativo, tipo:'medido'|'julg'|'var', ferr, item}]
    saidaPulada: "zero",
    execucaoNo: 0,
  };
}

// ---------------------------------------------------------------------
// Itens da área de bytes
// ---------------------------------------------------------------------
const VARIAVEIS = {
  totalCount: { pt: "Cont total", en: "Total Count" },
  okCount: { pt: "Cont OK", en: "OK Count" },
  ngCount: { pt: "Cont NG", en: "NG Count" },
  progTime: { pt: "Prog. Hora (ms)", en: "Program Time (ms)" },
  interval: { pt: "Interv (ms)", en: "Interval (ms)" },
  dataHora: { pt: "Data e hora (ano, mês, dia, hora, min, s)", en: "Date & Time" },
  execNo: { pt: "Nº de execução", en: "Execute No." },
};

function tamanhoItem(it) {
  if (it.tipo === "var" && it.item === "dataHora") return 24;
  if (it.tipo === "medido" && it.item === "texto") return TAM_STRING * 4;
  return 4;
}

function decimaisItem(config, it) {
  const f = config.ferramentas.find((x) => x.id === it.ferr);
  if (!f) return 0;
  const def = CAT.itensDe(f.motor, f.cfg).find((x) => x[0] === it.item);
  return def ? def[3] : 0;
}

function nomeItem(config, it, idioma = "pt") {
  if (it.tipo === "var") return (VARIAVEIS[it.item] || {})[idioma] || it.item;
  if (it.tipo === "julg") return it.ferr === "STATUS" ? (idioma === "pt" ? "Status Total" : "Total Status") : `${it.ferr} ${idioma === "pt" ? "Julgamento" : "Judgment"}`;
  const f = config.ferramentas.find((x) => x.id === it.ferr);
  const def = f ? CAT.itensDe(f.motor, f.cfg).find((x) => x[0] === it.item) : null;
  return `${it.ferr} ${def ? (idioma === "pt" ? def[1] : def[2]) : it.item}`;
}

/** Mapa da área de bytes (para a tela, guia e CLP) */
function mapa(config, global = {}) {
  let pos = config.offsetDados || 48;
  const flut = global.decimal === "flutuante";
  const lista = [];
  (config.saidaBytes || []).forEach((it, i) => {
    if (it.ativo === false) return;
    const tam = tamanhoItem(it);
    let tipoDado = "DINT";
    if (it.tipo === "julg") tipoDado = "DINT (0 = OK, 1 = NG)";
    else if (it.tipo === "medido" && it.item === "texto") tipoDado = `${TAM_STRING} x DINT (1 caractere ASCII por DINT)`;
    else if (it.tipo === "var" && it.item === "dataHora") tipoDado = "6 x DINT";
    else if (it.tipo === "var" && (it.item === "progTime" || it.item === "interval")) tipoDado = flut ? "REAL (ms)" : "DINT (ms x 1000)";
    else if (it.tipo === "medido" && decimaisItem(config, it) > 0) tipoDado = flut ? "REAL" : "DINT (valor x 1000)";
    lista.push({
      indice: i, nome: nomeItem(config, it, "pt"), nomeEn: nomeItem(config, it, "en"),
      byteInicial: pos, byteFinal: pos + tam - 1, tipoDado, ferramenta: it.ferr || "",
      resultData: (pos - (config.offsetDados || 48)) / 4 + 1,
    });
    pos += tam;
  });
  if (!lista.length) lista.push({ nome: "(sem dados na área de bytes)", byteInicial: config.offsetDados || 48, byteFinal: (config.offsetDados || 48) + 3, tipoDado: "-", ferramenta: "" });
  return lista;
}

/**
 * Escreve a área de bytes no assembly 100.
 *  r = { resultados (por id), ok, contagem: {total, ok, ng}, progTime, interval, quando, execNo }
 */
function escreverDados(entrada, config, global, r) {
  const flut = global.decimal === "flutuante";
  let pos = config.offsetDados || 48;
  const escrNum = (v, dec) => {
    if (pos + 4 > entrada.length) return;
    if (flut && dec > 0) entrada.writeFloatLE(v, pos);
    else entrada.writeInt32LE(Math.max(-2147483648, Math.min(2147483647, Math.round(dec > 0 ? v * 1000 : v))), pos);
  };
  for (const it of config.saidaBytes || []) {
    if (it.ativo === false) continue;
    const tam = tamanhoItem(it);
    if (pos + tam > entrada.length) break;
    if (it.tipo === "var") {
      if (it.item === "dataHora") {
        const d = new Date(r.quando || Date.now());
        [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].forEach((v, k) => entrada.writeInt32LE(v, pos + k * 4));
      } else {
        const v = { totalCount: r.contagem.total, okCount: r.contagem.ok, ngCount: r.contagem.ng, progTime: r.progTime, interval: r.interval || 0, execNo: r.execNo || 0 }[it.item] || 0;
        escrNum(v, it.item === "progTime" || it.item === "interval" ? 3 : 0);
      }
    } else if (it.tipo === "julg") {
      const ok = it.ferr === "STATUS" ? r.ok : (r.resultados[it.ferr] && !r.resultados[it.ferr].pulada ? r.resultados[it.ferr].ok : null);
      if (ok === null) { if (config.saidaPulada === "zero") entrada.writeInt32LE(0, pos); }
      else entrada.writeInt32LE(ok ? 0 : 1, pos);
    } else {
      const res = r.resultados[it.ferr];
      const pulada = !res || res.pulada;
      if (it.item === "texto") {
        if (pulada) { if (config.saidaPulada === "zero") entrada.fill(0, pos, pos + tam); }
        else {
          const t = String(res.valores.texto || "").replace(/\n/g, "");
          for (let k = 0; k < TAM_STRING; k++) entrada.writeInt32LE(k < t.length ? t.charCodeAt(k) & 0xff : 0, pos + k * 4);
        }
      } else if (pulada) { if (config.saidaPulada === "zero") entrada.writeInt32LE(0, pos); }
      else escrNum(Number(res.valores[it.item]) || 0, decimaisItem(config, it));
    }
    pos += tam;
  }
}

// ---------------------------------------------------------------------
// Programas de demonstração (montados com as mesmas regras da tela)
// ---------------------------------------------------------------------
function ferr(chave, id, mudar) {
  const f = CAT.novaFerramenta(chave, id);
  mudar(f);
  return f;
}
const lim = (min, max) => ({ min, max });

function demoEtiqueta() {
  const c = configPadrao();
  c.cenaSugerida = "etiqueta";
  c.referencias = { 0: { cena: "etiqueta", semente: 1, pose: {}, defeitos: {}, dados: {} } };
  c.ferramentas = [
    ferr("ajPadrao", "T100", (f) => {
      f.regiao = { tipo: "ret", x: 30, y: 30, w: 580, h: 420 };
      f.cfg.padrao = { x: 142, y: 134, w: 80, h: 80 };
      f.nome = { pt: "Posição da etiqueta (logotipo)", en: "Label position (logo)" };
      f.cfg.det.faixaAng = 20;
      f.cfg.juiz = { match: lim(70, null) };
    }),
    ferr("presComp", "T101", (f) => {
      f.regiao = { tipo: "ret", x: 240, y: 190, w: 150, h: 10 };
      f.cfg.juiz = { rMedia: lim(null, 100), gMedia: lim(110, null), bMedia: lim(null, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Faixa de cor verde", en: "Green color band" };
    }),
    ferr("idOcr", "T102", (f) => {
      f.regiao = { tipo: "ret", x: 144, y: 214, w: 230, h: 33 };
      f.cfg.juiz = { texto: { texto: "VAL29/11/27" }, correlacao: lim(70, null), estabilidade: lim(null, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Validade", en: "Expiry date" };
    }),
    ferr("idOcr", "T103", (f) => {
      f.regiao = { tipo: "ret", x: 144, y: 252, w: 230, h: 33 };
      f.cfg.juiz = { texto: { texto: "L2611A14:32" }, correlacao: lim(70, null), estabilidade: lim(null, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Lote e hora", en: "Lot and time" };
    }),
    ferr("cntBorda", "T104", (f) => {
      f.regiao = { tipo: "ret", x: 145, y: 318, w: 185, h: 20 };
      f.cfg.det.sensibilidade = 30;
      f.cfg.juiz = { qtd: lim(22, 22) };
      f.ajustePos = "T100";
      f.nome = { pt: "Barras do código", en: "Bar code bars" };
    }),
  ];
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T100", tempo: "NG" },
    { byte: 4, bit: 3, item: "T101", tempo: "NG" },
    { byte: 4, bit: 4, item: "T102", tempo: "NG" },
    { byte: 4, bit: 5, item: "T103", tempo: "NG" },
    { byte: 4, bit: 7, item: "T104", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T100", item: "x" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "y" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "angulo" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "match" },
    { ativo: true, tipo: "medido", ferr: "T104", item: "qtd" },
    { ativo: true, tipo: "medido", ferr: "T102", item: "texto" },
    { ativo: true, tipo: "medido", ferr: "T103", item: "texto" },
  ];
  return c;
}

function demoPlaca() {
  const c = configPadrao();
  c.cenaSugerida = "placa";
  c.referencias = { 0: { cena: "placa", semente: 1, pose: {}, defeitos: {}, dados: {} } };
  c.ferramentas = [
    ferr("ajPadrao", "T100", (f) => {
      f.regiao = { tipo: "ret", x: 30, y: 30, w: 580, h: 420 };
      f.cfg.padrao = { x: 145, y: 305, w: 210, h: 66 };
      f.nome = { pt: "Posição da placa (conector)", en: "Board position (connector)" };
      f.cfg.det.faixaAng = 20;
      f.cfg.juiz = { match: lim(70, null) };
    }),
    ferr("cntCluster", "T101", (f) => {
      f.regiao = { tipo: "ret", x: 148, y: 318, w: 214, h: 40 };
      f.cfg.extrair = { modo: "corBin", h: 42, s: 180, b: 210, tolH: 20, tolS: 90, tolB: 90 };
      f.cfg.det.areaMin = 50;
      f.cfg.juiz = { rotulos: lim(8, 8) };
      f.ajustePos = "T100";
      f.nome = { pt: "Pinos do conector", en: "Connector pins" };
    }),
    ferr("medPasso", "T102", (f) => {
      f.regiao = { tipo: "ret", x: 155, y: 330, w: 190, h: 16 };
      f.cfg.det.primeira = "claroEscuro";
      f.cfg.juiz = { passoMax: lim(null, 23), passoMin: lim(21, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Passo dos pinos", en: "Pin pitch" };
    }),
    ferr("presComp", "T103", (f) => {
      f.regiao = { tipo: "circ", cx: 485, cy: 300, r: 5 };
      f.cfg.juiz = { rMedia: lim(null, 200), gMedia: lim(200, null), bMedia: lim(null, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "LED verde", en: "Green LED" };
    }),
    ferr("presBW", "T104", (f) => {
      f.regiao = { tipo: "circ", cx: 440, cy: 180, r: 30 };
      f.cfg.bin = { lo: 120, up: 255 };
      f.cfg.juiz = { area: lim(2000, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Capacitor", en: "Capacitor" };
    }),
  ];
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T101", tempo: "NG" },
    { byte: 4, bit: 3, item: "T102", tempo: "NG" },
    { byte: 4, bit: 4, item: "T103", tempo: "NG" },
    { byte: 4, bit: 5, item: "T104", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T101", item: "rotulos" },
    { ativo: true, tipo: "medido", ferr: "T102", item: "passoMedio" },
    { ativo: true, tipo: "medido", ferr: "T103", item: "rMedia" },
    { ativo: true, tipo: "medido", ferr: "T103", item: "gMedia" },
    { ativo: true, tipo: "medido", ferr: "T104", item: "area" },
  ];
  return c;
}

function demoTampas() {
  const c = configPadrao();
  c.cenaSugerida = "tampas";
  c.referencias = { 0: { cena: "tampas", semente: 1, pose: {}, defeitos: {}, dados: {} } };
  c.ferramentas = [
    ferr("ajPadrao", "T100", (f) => {
      f.regiao = { tipo: "ret", x: 20, y: 20, w: 600, h: 440 };
      f.cfg.padrao = { x: 98, y: 72, w: 130, h: 130 };
      f.nome = { pt: "Posição da bandeja", en: "Tray position" };
      f.cfg.juiz = { match: lim(70, null) };
    }),
    ferr("cntCluster", "T101", (f) => {
      f.regiao = { tipo: "ret", x: 112, y: 88, w: 416, h: 304 };
      f.cfg.extrair = { modo: "corBin", h: 225, s: 220, b: 200, tolH: 20, tolS: 90, tolB: 110 };
      f.cfg.det.areaMin = 400;
      f.cfg.juiz = { rotulos: lim(12, 12) };
      f.ajustePos = "T100";
      f.nome = { pt: "Tampas azuis", en: "Blue caps" };
    }),
    ferr("cntCluster", "T102", (f) => {
      f.regiao = { tipo: "ret", x: 112, y: 88, w: 416, h: 304 };
      f.cfg.extrair = { modo: "corBin", h: 2, s: 220, b: 200, tolH: 18, tolS: 90, tolB: 110 };
      f.cfg.det.areaMin = 400;
      f.cfg.juiz = { rotulos: lim(0, 0) };
      f.ajustePos = "T100";
      f.nome = { pt: "Tampas de outra cor", en: "Caps of other color" };
    }),
  ];
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T100", tempo: "NG" },
    { byte: 4, bit: 3, item: "T101", tempo: "NG" },
    { byte: 4, bit: 4, item: "T102", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T101", item: "rotulos" },
    { ativo: true, tipo: "medido", ferr: "T102", item: "rotulos" },
    { ativo: true, tipo: "var", item: "totalCount" },
    { ativo: true, tipo: "var", item: "ngCount" },
  ];
  return c;
}

function demoBlister() {
  const c = configPadrao();
  c.cenaSugerida = "blister";
  c.referencias = { 0: { cena: "blister", semente: 1, pose: {}, defeitos: {}, dados: {} } };
  const pilulas = { tipo: "ret", x: 96, y: 146, w: 448, h: 188 };
  c.ferramentas = [
    ferr("ajPadrao", "T100", (f) => {
      f.regiao = { tipo: "ret", x: 20, y: 20, w: 600, h: 440 };
      f.cfg.padrao = { x: 76, y: 106, w: 130, h: 110 };
      f.nome = { pt: "Posição do blister", en: "Blister position" };
      f.cfg.juiz = { match: lim(70, null) };
    }),
    ferr("cntCluster", "T101", (f) => {
      f.regiao = { ...pilulas };
      f.cfg.bin = { lo: 212, up: 255 };
      f.cfg.det.areaMin = 500;
      f.cfg.juiz = { rotulos: lim(10, 10) };
      f.ajustePos = "T100";
      f.nome = { pt: "Quantidade de comprimidos", en: "Pill count" };
    }),
    ferr("fnBlob", "T102", (f) => {
      f.regiao = { ...pilulas };
      f.cfg.bin = { lo: 212, up: 255 };
      f.cfg.det.areaMin = 500;
      f.cfg.det.preencher = true;
      f.cfg.det.ordem = "A+";
      f.cfg.juiz = { area: lim(1700, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Menor comprimido (quebrado)", en: "Smallest pill (broken)" };
    }),
    ferr("fnBlob", "T103", (f) => {
      f.regiao = { ...pilulas };
      f.cfg.bin = { lo: 212, up: 255 };
      f.cfg.det.areaMin = 500;
      f.cfg.det.preencher = true;
      f.cfg.det.ordem = "A-";
      f.cfg.juiz = { area: lim(null, 2500) };
      f.ajustePos = "T100";
      f.nome = { pt: "Maior comprimido (dobrado)", en: "Largest pill (double)" };
    }),
    ferr("falhaBW", "T104", (f) => {
      f.regiao = { ...pilulas };
      f.cfg.bin = { lo: 0, up: 95 };
      f.cfg.juiz = { area: lim(null, 15) };
      f.ajustePos = "T100";
      f.nome = { pt: "Manchas escuras", en: "Dark stains" };
    }),
    ferr("cntCluster", "T105", (f) => {
      f.regiao = { ...pilulas };
      f.cfg.extrair = { modo: "corBin", h: 48, s: 150, b: 235, tolH: 15, tolS: 80, tolB: 60 };
      f.cfg.det.areaMin = 300;
      f.cfg.juiz = { rotulos: lim(0, 0) };
      f.ajustePos = "T100";
      f.nome = { pt: "Comprimido de outro produto", en: "Wrong product pill" };
    }),
  ];
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T101", tempo: "NG" },
    { byte: 4, bit: 3, item: "T102", tempo: "NG" },
    { byte: 4, bit: 4, item: "T103", tempo: "NG" },
    { byte: 4, bit: 5, item: "T104", tempo: "NG" },
    { byte: 4, bit: 7, item: "T105", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T101", item: "rotulos" },
    { ativo: true, tipo: "medido", ferr: "T102", item: "area" },
    { ativo: true, tipo: "medido", ferr: "T103", item: "area" },
    { ativo: true, tipo: "medido", ferr: "T104", item: "area" },
  ];
  return c;
}

function demoFlange() {
  const c = configPadrao();
  c.cenaSugerida = "flange";
  c.referencias = { 0: { cena: "flange", semente: 1, pose: {}, defeitos: {}, dados: {} } };
  c.ferramentas = [
    ferr("ajPadrao", "T100", (f) => {
      f.regiao = { tipo: "ret", x: 20, y: 20, w: 600, h: 440 };
      f.cfg.padrao = { x: 150, y: 70, w: 340, h: 340 };
      f.cfg.det.faixaAng = 0;
      f.cfg.eixo = "xy";
      f.cfg.juiz = { match: lim(70, null) };
      f.nome = { pt: "Posição da flange", en: "Flange position" };
    }),
    ferr("cntCluster", "T101", (f) => {
      f.regiao = { tipo: "anel", cx: 320, cy: 240, r1: 95, r2: 145 };
      f.cfg.bin = { lo: 128, up: 255 };
      f.cfg.det.areaMin = 200;
      f.cfg.juiz = { rotulos: lim(6, 6) };
      f.ajustePos = "T100";
      f.nome = { pt: "Furos da furação", en: "Bolt holes" };
    }),
    ferr("medLargura", "T102", (f) => {
      f.regiao = { tipo: "ret", x: 140, y: 230, w: 360, h: 20 };
      f.cfg.det.modo = "externa";
      f.cfg.juiz = { largura: lim(319.2, 320.8) };
      f.ajustePos = "T100";
      f.nome = { pt: "Ø externo (px, 4 px/mm)", en: "Outer Ø (px, 4 px/mm)" };
    }),
    ferr("medLargura", "T103", (f) => {
      f.regiao = { tipo: "ret", x: 220, y: 230, w: 200, h: 20 };
      f.cfg.det.modo = "externa";
      f.cfg.juiz = { largura: lim(159.0, 160.6) };
      f.ajustePos = "T100";
      f.nome = { pt: "Ø interno (px, 4 px/mm)", en: "Inner Ø (px, 4 px/mm)" };
    }),
  ];
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T100", tempo: "NG" },
    { byte: 4, bit: 3, item: "T101", tempo: "NG" },
    { byte: 4, bit: 4, item: "T102", tempo: "NG" },
    { byte: 4, bit: 5, item: "T103", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T101", item: "rotulos" },
    { ativo: true, tipo: "medido", ferr: "T102", item: "largura" },
    { ativo: true, tipo: "medido", ferr: "T103", item: "largura" },
  ];
  return c;
}

/**
 * Programa da célula robótica 3D: inspeção da placa + posição para guiar o robô.
 * O padrão do T100 é centrado na placa: a posição X/Y medida é o centro da peça
 * (320,240 com a placa centrada) e o ângulo é o giro da placa. Escala: 0,25 mm por pixel.
 */
function demoCelula() {
  const c = demoPlaca();
  const t100 = c.ferramentas[0];
  t100.regiao = { tipo: "ret", x: 10, y: 10, w: 620, h: 460 };
  t100.cfg.padrao = { x: 170, y: 140, w: 300, h: 200 };
  t100.nome = { pt: "Posição da placa (centro)", en: "Board position (center)" };
  c.ferramentas.push(
    ferr("presBW", "T105", (f) => {
      f.regiao = { tipo: "circ", cx: 515, cy: 365, r: 8 };
      f.cfg.bin = { lo: 95, up: 255 };
      f.cfg.juiz = { area: lim(100, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "Parafuso (canto)", en: "Screw (corner)" };
    }),
    ferr("presBW", "T106", (f) => {
      f.regiao = { tipo: "circ", cx: 230, cy: 266, r: 7 };
      f.cfg.bin = { lo: 0, up: 38 };
      f.cfg.juiz = { area: lim(100, null) };
      f.ajustePos = "T100";
      f.nome = { pt: "CI na posição", en: "IC orientation" };
    }),
  );
  c.saidas = [
    { byte: 4, bit: 0, item: "STATUS", tempo: "NG" },
    { byte: 4, bit: 1, item: "STATUS", tempo: "OK" },
    { byte: 4, bit: 2, item: "T101", tempo: "NG" },
    { byte: 4, bit: 3, item: "T102", tempo: "NG" },
    { byte: 4, bit: 4, item: "T103", tempo: "NG" },
    { byte: 4, bit: 5, item: "T104", tempo: "NG" },
    { byte: 4, bit: 7, item: "T105", tempo: "NG" },
    { byte: 5, bit: 0, item: "T106", tempo: "NG" },
    { byte: 5, bit: 1, item: "T100", tempo: "NG" },
  ];
  c.saidaBytes = [
    { ativo: true, tipo: "medido", ferr: "T100", item: "x" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "y" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "angulo" },
    { ativo: true, tipo: "medido", ferr: "T100", item: "match" },
    { ativo: true, tipo: "medido", ferr: "T101", item: "rotulos" },
    { ativo: true, tipo: "medido", ferr: "T104", item: "area" },
  ];
  return c;
}

const TIPO_GERAL = {
  tipo: "geral",
  descricao: "Programa genérico (ferramentas montadas na tela)",
  ferramentas: [],
  nomesFalha: [],
  cenarios: {},
  configPadrao,
  pecaPadrao: () => ({}),
  falhasPadrao: () => [],
  normalizarPeca: (d, a) => a,
  mapa: (config) => mapa(config),
  resumoNg: (resultados) => resultados.filter((r) => !r.ok && !r.pulada).map((r) => r.id).join(", "),
};

module.exports = { TIPO_GERAL, configPadrao, mapa, escreverDados, demoEtiqueta, demoPlaca, demoTampas, demoBlister, demoFlange, demoCelula, VARIAVEIS, nomeItem, TAM_STRING };
