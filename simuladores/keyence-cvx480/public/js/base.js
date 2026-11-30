/* =====================================================================
   BASE: utilidades, estado da tela, ícones (SVG) e teclado
   ===================================================================== */
"use strict";

const V = window.CVXV;                     // motor de visão (vimg + vproc + vcat)
const APP = {
  sock: null,
  geral: null,          // estado geral (lista de câmeras, rede)
  est: null,            // estado da câmera que esta tela está vendo
  idioma: "pt",
  ferrSel: null,        // ferramenta selecionada na faixa
  edicao: null,         // { f: cópia de trabalho, nova: bool }
  vista: { fonte: "atual", tipo: "raw2", graf: true, zoom: 0, px: 0, py: 0, perfil: "off", perfilPos: 240 },
  faixaImgAberta: false,
  imgSel: null,         // item da faixa de imagens escolhido
  continuo: false,
  pagRes: 0,
  copiaFerr: null,
};

// Texto nos dois idiomas da tela (Global > Sistema > Idioma)
function L(pt, en) { return APP.idioma === "en" ? (en ?? pt) : pt; }
function Ln(o) { return o ? (APP.idioma === "en" ? o.en ?? o.pt : o.pt) : ""; }

function h(tag, attrs, ...filhos) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "dados") Object.entries(v).forEach(([a, b]) => { el.dataset[a] = b; });
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat(9)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function svg(s, w, hh) { const d = document.createElement("span"); d.style.display = "inline-grid"; d.style.placeItems = "center"; d.innerHTML = s; if (w) { const e = d.firstElementChild; if (e) { e.setAttribute("width", w); e.setAttribute("height", hh || w); } } return d; }
function emitir(ev, ...a) { if (APP.sock) APP.sock.emit(ev, ...a); }
function pad3(n) { return String(n).padStart(3, "0"); }
function fmt(v, dec) {
  if (v === undefined || v === null || v === "") return "--------";
  if (typeof v === "string") return v.replace(/\n/g, " / ") || "--------";
  if (!Number.isFinite(v)) return "--------";
  return dec > 0 ? v.toFixed(Math.min(dec, 3)) : String(Math.round(v));
}
function copia(o) { return JSON.parse(JSON.stringify(o)); }

// ---------------------------------------------------------------------
// Ícones (desenho próprio, no estilo dos ícones do CV-X)
// ---------------------------------------------------------------------
const IC = {
  camera: '<svg viewBox="0 0 20 9"><path d="M0 0l5 4.5L0 9z" fill="currentColor"/><rect x="5" y="1" width="14" height="7" fill="currentColor"/></svg>',
  executar: '<svg viewBox="0 0 34 34"><path d="M17 3v7" stroke="#2f6fd0" stroke-width="4"/><path d="M17 8l8 6-8 6-8-6z" fill="#8fd0f0" stroke="#3a8fd0" stroke-width="1.2"/><path d="M11 16l-4 4v7" fill="none" stroke="#8a8f96" stroke-width="3.4"/><path d="M2.5 25h9L7 31.5z" fill="#8a8f96"/><path d="M23 16l4 4v7" fill="none" stroke="#2f6fd0" stroke-width="3.4"/><path d="M22.5 25h9L27 31.5z" fill="#2f6fd0"/></svg>',
  saida: '<svg viewBox="0 0 34 34"><path d="M7 5h11v24H7z" fill="#3a3d42" stroke="#111"/><path d="M11 3h10v24H11z" fill="#55595f" stroke="#111"/><rect x="13" y="6" width="6" height="2" fill="#c8cdd3"/><rect x="13" y="10" width="6" height="2" fill="#c8cdd3"/><path d="M17 17h9v-5l8 7.5-8 7.5v-5h-9z" fill="#2f7fe0" stroke="#124a96" stroke-width=".8"/></svg>',
  utilidade: '<svg viewBox="0 0 34 34"><path d="M6 3a6 6 0 0 0 3 10v15a2.5 2.5 0 0 0 5 0V13a6 6 0 0 0 3-10v6h-5V3z" fill="#8a8f96" stroke="#4a4e54" stroke-width=".8"/><path d="M19 4h12v6h-3.5v3h-5v-3H19z" fill="#8a8f96" stroke="#4a4e54" stroke-width=".8"/><rect x="22.5" y="13" width="5" height="17" rx="2" fill="#2f7fe0" stroke="#124a96" stroke-width=".8"/></svg>',
  addtools: '<svg viewBox="0 0 34 28"><rect x="5" y="6" width="19" height="15" fill="#fff" stroke="#3a66c8" stroke-width="2"/><g fill="#3a66c8"><circle cx="5" cy="6" r="2.2"/><circle cx="24" cy="6" r="2.2"/><circle cx="5" cy="21" r="2.2"/></g><path d="M25 12v14M18 19h14" stroke="#d81e4a" stroke-width="4.2"/></svg>',
  custom: '<svg viewBox="0 0 34 28"><rect x="3" y="3" width="24" height="19" fill="#fff" stroke="#777"/><g stroke="#666" stroke-width="1.4"><path d="M10 8h13M10 12h13M10 16h9"/></g><g fill="#666"><rect x="6" y="7" width="2" height="2"/><rect x="6" y="11" width="2" height="2"/><rect x="6" y="15" width="2" height="2"/></g><path d="M25 12l2.3 4.6 5 .7-3.6 3.6.9 5-4.6-2.4-4.6 2.4.9-5-3.6-3.6 5-.7z" fill="#f4c020" stroke="#a87800" stroke-width=".7"/></svg>',
  reg: '<svg viewBox="0 0 20 18"><rect x="1" y="1" width="12" height="9" fill="#fff"/><rect x="6" y="6" width="13" height="11" fill="#2c2e31" stroke="#fff" stroke-width="1.4"/><path d="M9 14l3-4 2 2.5 1.5-1.5 2 3z" fill="#fff"/></svg>',
  faixa: '<svg viewBox="0 0 24 14"><rect x="1" y="1" width="22" height="12" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M1 4.5h22M1 9.5h22M6.5 1v3.5M12 1v3.5M17.5 1v3.5M6.5 9.5V13M12 9.5V13M17.5 9.5V13" stroke="#fff" stroke-width="1.3"/></svg>',
  estat: '<svg viewBox="0 0 20 16"><path d="M2 1v13h17" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="5" y="8" width="3" height="5" fill="#fff"/><rect x="9.5" y="4" width="3" height="9" fill="#fff"/><rect x="14" y="6.5" width="3" height="6.5" fill="#fff"/></svg>',
  play: '<svg viewBox="0 0 16 14"><rect x=".5" y=".5" width="15" height="13" fill="#fff"/><path d="M5.5 3l6 4-6 4z" fill="#13284a"/></svg>',
  continuo: '<svg viewBox="0 0 24 20"><path d="M2 2h9l-0 1v9H2z" fill="#fff"/><path d="M4.5 4l5 3.2-5 3.2z" fill="#13284a"/><path d="M12 2l5 5h-5z" fill="#fff"/><path d="M21.5 12a5 5 0 1 1-2.5-4.3" stroke="#fff" stroke-width="2.2" fill="none"/><path d="M20.5 4.5v4.5H16" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  zoomMais: '<svg viewBox="0 0 20 18"><circle cx="8" cy="7.5" r="5.5" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M12 11.5l6 5" stroke="#fff" stroke-width="2.4"/><path d="M5 7.5h6M8 4.5v6" stroke="#fff" stroke-width="1.4"/></svg>',
  zoomMenos: '<svg viewBox="0 0 20 18"><circle cx="8" cy="7.5" r="5.5" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M12 11.5l6 5" stroke="#fff" stroke-width="2.4"/><path d="M5 7.5h6" stroke="#fff" stroke-width="1.4"/></svg>',
  ajustar: '<svg viewBox="0 0 20 18"><rect x="5" y="5" width="10" height="8" fill="#fff"/><path d="M1 5V1h4M15 1h4v4M19 13v4h-4M5 17H1v-4" fill="none" stroke="#fff" stroke-width="1.8"/></svg>',
  regiaoVer: '<svg viewBox="0 0 20 18"><rect x="2" y="3" width="11" height="9" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="8" y="7" width="10" height="8" fill="none" stroke="#fff" stroke-width="1.4"/></svg>',
  atualizar: '<svg viewBox="0 0 20 18"><path d="M15.5 6.5a6.5 6.5 0 0 0-11.5 1" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M16.8 1.5v6h-6z" fill="#fff"/><path d="M4.5 11.5a6.5 6.5 0 0 0 11.5-1" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M3.2 16.5v-6h6z" fill="#fff"/></svg>',
  tela: '<svg viewBox="0 0 20 20"><path d="M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5" fill="none" stroke="#fff" stroke-width="2"/><path d="M4 4l4 4M16 4l-4 4M16 16l-4-4M4 16l4-4" stroke="#fff" stroke-width="1.8"/></svg>',
  eng: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.6" fill="none" stroke="#f2f2f2" stroke-width="4" stroke-dasharray="3.3 2.67"/><circle cx="12" cy="12" r="5" fill="none" stroke="#f2f2f2" stroke-width="3.6"/></svg>',
  tipoNormal: '<svg viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="15" height="15" fill="#3d5174" stroke="#9fb2d3"/><circle cx="10" cy="10" r="5.5" fill="#55585d"/></svg>',
  tipoFiltro: '<svg viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" fill="#fff"/><path d="M10 4a6 6 0 0 0 0 12z" fill="#111"/><circle cx="10" cy="10" r="6" fill="none" stroke="#111" stroke-width="1.4"/></svg>',
  tipoCor: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="#e33"/><circle cx="10" cy="10" r="5.4" fill="#f4c020"/><circle cx="10" cy="10" r="3.9" fill="#3c3"/><circle cx="10" cy="10" r="2.4" fill="#2f7fe0"/></svg>',
  graf: '<svg viewBox="0 0 22 9"><path d="M1 8h20" stroke="#fff" stroke-width="1.2"/><path d="M6 8L11 2l5 6z" fill="none" stroke="#fff" stroke-width="1.1"/><path d="M11 0v3M4 4h3M15 4h3" stroke="#fff" stroke-width="1"/></svg>',
  expandir: '<svg viewBox="0 0 18 18"><rect x="1" y="1" width="16" height="16" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M15 3L3 15M15 3v6M15 3H9M3 15v-6M3 15h6" stroke="#fff" stroke-width="2.2" fill="none"/></svg>',
  regiao: '<svg viewBox="0 0 40 40"><rect x="7" y="7" width="21" height="21" fill="none" stroke="#3a55c8" stroke-width="2.2"/><g fill="#3a55c8"><circle cx="7" cy="7" r="2.6"/><circle cx="28" cy="7" r="2.6"/><circle cx="7" cy="28" r="2.6"/></g><circle cx="26" cy="26" r="9.5" fill="none" stroke="#6a2fb0" stroke-width="2.6"/><circle cx="26" cy="26" r="2.6" fill="#6a2fb0"/><circle cx="33" cy="20" r="2.3" fill="#6a2fb0"/></svg>',
  regiaoPad: '<svg viewBox="0 0 40 40"><rect x="7" y="7" width="21" height="21" fill="none" stroke="#2c9b2c" stroke-width="2.2"/><g fill="#2c9b2c"><circle cx="7" cy="7" r="2.6"/><circle cx="28" cy="7" r="2.6"/><circle cx="7" cy="28" r="2.6"/></g><path d="M12 22l5-11 5 11z" fill="#e3262b"/></svg>',
  extrair: '<svg viewBox="0 0 40 40"><defs><linearGradient id="gex"><stop offset="0" stop-color="#7b2fd0"/><stop offset=".25" stop-color="#2f6fd0"/><stop offset=".5" stop-color="#3c3"/><stop offset=".75" stop-color="#dd3"/><stop offset="1" stop-color="#e33"/></linearGradient></defs><path d="M27 5a4.5 4.5 0 0 1 7 6l-5 5-6.5-6.5z" fill="#c21e2e" stroke="#7a0f18"/><path d="M22.5 11.5l6 6-11 11-5.5 1.5 1-6z" fill="#ececec" stroke="#555"/><path d="M12 30l-3 4" stroke="#333" stroke-width="2.4"/><rect x="5" y="33" width="30" height="5" fill="url(#gex)" stroke="#222" stroke-width=".8"/></svg>',
  realce: '<svg viewBox="0 0 40 40"><rect x="4" y="6" width="21" height="18" fill="#c8d0dc" stroke="#444" stroke-dasharray="2 1.5"/><text x="9" y="20" font-size="12" font-family="Arial" fill="#7a8494">A</text><rect x="16" y="15" width="21" height="19" fill="#aebbd0" stroke="#222"/><text x="21" y="31" font-size="15" font-weight="700" font-family="Arial" fill="#1c2a44">A</text><path d="M11 30h9v-3l6 5-6 5v-3h-9z" fill="#2f6fd0" stroke="#124a96" stroke-width=".6"/></svg>',
  lapis: '<svg viewBox="0 0 14 14"><path d="M9.5 1.5l3 3-7.5 7.5-3.5 1 .5-3.5z" fill="#444"/></svg>',
  lixo: '<svg viewBox="0 0 14 14"><path d="M2 3.5h10M5 3.5V2h4v1.5" fill="none" stroke="#444" stroke-width="1.4"/><path d="M3 4.5h8l-.7 8H3.700z" fill="#444"/></svg>',
  copiar: '<svg viewBox="0 0 14 14"><rect x="1" y="1" width="8" height="9" fill="#fff" stroke="#444"/><rect x="5" y="4.5" width="8" height="9" fill="#444"/></svg>',
  colar: '<svg viewBox="0 0 14 14"><rect x="1" y="1" width="8" height="9" fill="#444"/><rect x="5" y="4.5" width="8" height="9" fill="#fff" stroke="#444"/></svg>',
  perfil: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="16" fill="#3a3d42" stroke="#111"/><path d="M4 15l4-6 3 4 3-7 4 9" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="18" cy="18" r="4.5" fill="#d8d8d8" stroke="#222"/></svg>',
  dispComum: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="16" fill="#3a3d42" stroke="#111"/><rect x="7" y="7" width="10" height="8" fill="none" stroke="#fff" stroke-width="1.4"/><circle cx="12" cy="11" r="2" fill="#fff"/></svg>',
};

// Ícones das categorias do Catálogo de Ferramentas
const IC_CAT = {
  presenca: '<svg viewBox="0 0 40 30"><g fill="none" stroke="#333" stroke-width="1.6"><rect x="4" y="4" width="9" height="9"/><rect x="15" y="4" width="9" height="9" stroke-dasharray="2 2"/><rect x="26" y="4" width="9" height="9"/><rect x="4" y="16" width="9" height="9"/><rect x="15" y="16" width="9" height="9"/><rect x="26" y="16" width="9" height="9"/></g></svg>',
  falha: '<svg viewBox="0 0 40 30"><rect x="3" y="5" width="32" height="20" rx="2" fill="#fff" stroke="#333"/><circle cx="13" cy="15" r="6" fill="none" stroke="#e3262b" stroke-width="2"/><path d="M13 9v12" stroke="#e3262b" stroke-width="2"/><ellipse cx="26" cy="15" rx="5" ry="4" fill="#444"/></svg>',
  alinhamento: '<svg viewBox="0 0 40 30"><path d="M5 25V4M5 25h30" stroke="#333" stroke-width="1.6"/><rect x="12" y="8" width="16" height="12" transform="rotate(-15 20 14)" fill="none" stroke="#2c9b2c" stroke-width="2"/><path d="M16 14h8M20 10v8" stroke="#2c9b2c" stroke-width="2"/></svg>',
  medidas: '<svg viewBox="0 0 40 30"><circle cx="13" cy="15" r="9" fill="none" stroke="#333" stroke-width="2"/><path d="M28 5h8M28 25h8M32 5v20" stroke="#2c9b2c" stroke-width="2"/></svg>',
  contagem: '<svg viewBox="0 0 40 30"><g fill="none" stroke="#2c9b2c" stroke-width="2"><circle cx="11" cy="10" r="6"/><circle cx="28" cy="11" r="6"/><circle cx="18" cy="22" r="6"/></g><g font-size="8" fill="#2c9b2c"><text x="9" y="13">2</text><text x="26" y="14">1</text><text x="16" y="25">3</text></g></svg>',
  id: '<svg viewBox="0 0 40 30"><circle cx="15" cy="14" r="9" fill="none" stroke="#333" stroke-width="2.4"/><path d="M8 22l-5 6" stroke="#333" stroke-width="3"/><rect x="20" y="3" width="17" height="15" fill="#fff" stroke="#2c9b2c"/><text x="22" y="15" font-size="10" font-weight="700" fill="#333">AB</text></svg>',
  grafico: '<svg viewBox="0 0 40 30"><path d="M5 25L20 10" stroke="#2c9b2c" stroke-width="2"/><circle cx="26" cy="15" r="6" fill="none" stroke="#333" stroke-width="2"/><path d="M28 22l6-14" stroke="#333" stroke-width="3"/></svg>',
  matematica: '<svg viewBox="0 0 40 30"><g stroke="#2f6fd0" stroke-width="2.4"><path d="M8 9h8M12 5v8M24 9h8M8 21h8M24 19h8M24 23h8"/></g></svg>',
  funcoes: '<svg viewBox="0 0 40 30"><rect x="2" y="3" width="8" height="7" fill="#2c9b2c"/><circle cx="18" cy="7" r="3" fill="#333"/><rect x="25" y="3" width="10" height="7" fill="#555"/><rect x="2" y="13" width="8" height="7" fill="#7ab"/><text x="13" y="21" font-size="9" font-weight="700">A</text><rect x="25" y="13" width="10" height="7" fill="#2f6fd0"/><rect x="2" y="23" width="33" height="4" fill="#9c9"/></svg>',
  ajuste: '<svg viewBox="0 0 40 30"><rect x="3" y="4" width="16" height="13" transform="rotate(-18 11 10)" fill="#bcd" stroke="#fff"/><text x="7" y="14" font-size="9" fill="#123">A</text><rect x="19" y="12" width="17" height="14" fill="#9fb2d3" stroke="#fff"/><text x="23" y="23" font-size="10" fill="#123">A</text></svg>',
};

// Ícones das ferramentas (por motor); null = não simulada
function icFerr(motor, chave) {
  const m = {
    area: '<svg viewBox="0 0 44 30"><rect x="2" y="4" width="18" height="22" fill="#333"/><rect x="22" y="6" width="14" height="18" fill="#2c9b2c" stroke="#111"/><rect x="25" y="9" width="8" height="12" fill="#333"/><rect x="38" y="14" width="5" height="6" fill="#555"/></svg>',
    blob: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#222"/><circle cx="12" cy="11" r="5" fill="#fff"/><circle cx="30" cy="9" r="4" fill="#fff"/><circle cx="22" cy="20" r="6" fill="#fff"/><rect x="5" y="4" width="14" height="14" fill="none" stroke="#3c3" stroke-width="1.2"/></svg>',
    padrao: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#fff" stroke="#999"/><rect x="11" y="6" width="22" height="18" fill="none" stroke="#2c9b2c" stroke-width="1.6" stroke-dasharray="3 2"/><text x="14" y="20" font-size="11" font-weight="700" fill="#e3262b">CV</text></svg>',
    shapetrax: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#fff" stroke="#999"/><path d="M10 22l6-14 6 14z M25 8h10v14H25z" fill="none" stroke="#2c9b2c" stroke-width="2"/></svg>',
    bordaPos: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="20" height="26" fill="#333"/><rect x="22" y="2" width="20" height="26" fill="#ddd"/><rect x="8" y="9" width="28" height="12" fill="none" stroke="#2c9b2c" stroke-width="1.6"/><path d="M22 6v18" stroke="#e3262b" stroke-width="2"/></svg>',
    bordaLarg: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#ddd"/><rect x="13" y="2" width="18" height="26" fill="#333"/><path d="M13 15h18M13 11v8M31 11v8" stroke="#2c9b2c" stroke-width="2"/></svg>',
    bordaPasso: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#ddd"/><g fill="#333"><rect x="6" y="4" width="5" height="22"/><rect x="16" y="4" width="5" height="22"/><rect x="26" y="4" width="5" height="22"/><rect x="36" y="4" width="5" height="22"/></g><path d="M8 15h10M18 15h10" stroke="#2c9b2c" stroke-width="2"/></svg>',
    intensidade: '<svg viewBox="0 0 44 30"><defs><linearGradient id="gi"><stop offset="0" stop-color="#111"/><stop offset="1" stop-color="#eee"/></linearGradient></defs><rect x="2" y="4" width="40" height="22" fill="url(#gi)"/><rect x="12" y="8" width="20" height="14" fill="none" stroke="#2c9b2c" stroke-width="2"/></svg>',
    cor: '<svg viewBox="0 0 44 30"><rect x="2" y="4" width="13" height="22" fill="#e33"/><rect x="15" y="4" width="14" height="22" fill="#3c3"/><rect x="29" y="4" width="13" height="22" fill="#33f"/><rect x="11" y="9" width="22" height="12" fill="none" stroke="#fff" stroke-width="2"/></svg>',
    ocr: '<svg viewBox="0 0 44 30"><rect x="2" y="4" width="40" height="22" fill="#fff" stroke="#999"/><text x="5" y="20" font-size="12" font-weight="700" font-family="Consolas" fill="#222">AB12</text><rect x="4" y="7" width="36" height="16" fill="none" stroke="#2c9b2c" stroke-width="1.4"/></svg>',
    nada: '<svg viewBox="0 0 44 30"><rect x="2" y="4" width="40" height="22" fill="#eee" stroke="#aaa"/><path d="M12 15h20" stroke="#aaa" stroke-width="2"/></svg>',
    codigo: '<svg viewBox="0 0 44 30"><rect x="10" y="2" width="24" height="26" fill="#fff" stroke="#999"/><g fill="#111"><rect x="12" y="4" width="7" height="7"/><rect x="25" y="4" width="7" height="7"/><rect x="12" y="19" width="7" height="7"/><rect x="21" y="14" width="3" height="3"/><rect x="26" y="20" width="4" height="4"/></g></svg>',
    posicao: '<svg viewBox="0 0 44 30"><rect x="2" y="2" width="40" height="26" fill="#fff" stroke="#999"/><rect x="11" y="6" width="22" height="18" fill="none" stroke="#2c9b2c" stroke-width="1.6"/><path d="M22 9v12M16 15h12" stroke="#e3262b" stroke-width="2"/></svg>',
    diametro: '<svg viewBox="0 0 44 30"><circle cx="22" cy="15" r="11" fill="#333"/><path d="M11 15h22" stroke="#2c9b2c" stroke-width="2"/></svg>',
    contagem: '<svg viewBox="0 0 44 30"><circle cx="22" cy="15" r="12" fill="#333"/><circle cx="22" cy="6" r="2.5" fill="#fff"/><circle cx="30" cy="19" r="2.5" fill="#fff"/><circle cx="14" cy="19" r="2.5" fill="#fff"/></svg>',
  };
  if (chave && chave.startsWith("aj")) return IC_CAT.ajuste.replace('viewBox="0 0 40 30"', 'viewBox="0 0 40 30"');
  return m[motor] || m.nada;
}


// ---------------------------------------------------------------------
// Entrada de valores e de texto (manual 1-12: "Entering values or characters")
// ---------------------------------------------------------------------
function tecladoNum({ titulo, valor, min, max, dec = 0, vazio = false }, cb) {
  let txt = valor === null || valor === undefined ? "" : String(valor);
  let novo = true;
  const visor = h("div", { class: "visor" }, txt || "--------");
  const faixa = h("div", { class: "faixa" }, `${L("Faixa", "Range")}: ${min ?? "-∞"} ~ ${max ?? "∞"}`);
  const atual = () => { visor.textContent = txt || "--------"; };
  const tecla = (k) => {
    if (novo && /[0-9.]/.test(k)) { txt = ""; }
    novo = false;
    if (k === "BS") txt = txt.slice(0, -1);
    else if (k === "CLR") txt = "";
    else if (k === "±") txt = txt.startsWith("-") ? txt.slice(1) : "-" + txt;
    else if (k === "." && (dec === 0 || txt.includes("."))) return;
    else txt += k;
    atual();
  };
  const bts = ["7", "8", "9", "BS", "4", "5", "6", "CLR", "1", "2", "3", "±", "0", ".", "", ""].map((k) =>
    k ? h("button", { type: "button", class: "b-claro", onclick: () => tecla(k) }, k === "CLR" ? L("Limpar", "Clear") : k) : h("span"));
  bts[7].style.fontSize = "11px";
  const corpo = h("div", { class: "tecl" }, visor, faixa, h("div", { class: "teclas" }, bts));
  const confirmar = () => {
    if (txt === "" && vazio) { cb(null); return true; }
    let v = Number(txt);
    if (txt === "" || !Number.isFinite(v)) { faixa.textContent = L("Valor inválido", "Invalid value"); return false; }
    if (min !== undefined && min !== null && v < min) { faixa.textContent = `${L("Mínimo", "Min.")} ${min}`; return false; }
    if (max !== undefined && max !== null && v > max) { faixa.textContent = `${L("Máximo", "Max.")} ${max}`; return false; }
    if (dec === 0) v = Math.round(v);
    cb(v); return true;
  };
  const d = DLG.abrir({
    titulo: titulo || L("Entrada de valor", "Value Input"), corpo, largura: 300, altura: 372,
    botoes: [
      vazio ? { texto: "--------", claro: true, esq: true, acao: () => { cb(null); return true; } } : null,
      { texto: "OK", ok: true, acao: confirmar },
      { texto: L("Cancelar", "Cancel") },
    ].filter(Boolean),
  });
  const tec = (e) => {
    if (!d.isConnected) { document.removeEventListener("keydown", tec, true); return; }
    if (/^[0-9.,]$/.test(e.key)) tecla(e.key === "," ? "." : e.key);
    else if (e.key === "Backspace") tecla("BS");
    else if (e.key === "-") tecla("±");
    else if (e.key === "Enter") { if (confirmar() !== false) DLG.fechar(d); }
    else if (e.key === "Escape") DLG.fechar(d);
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  document.addEventListener("keydown", tec, true);
}

function tecladoTexto({ titulo, valor, max = 24, maiusculas = true, rotulo }, cb) {
  let txt = String(valor || "");
  let caixaAlta = !!maiusculas;
  const visor = h("div", { class: "visor" });
  const atual = () => { visor.textContent = txt + "▏"; };
  atual();
  const por = (c) => { if (txt.length < max) txt += c; atual(); };
  const LINHAS = [["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "BS"], ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "[", "]", "\\"], ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";", "'", "Enter"], ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"]];
  const recuos = [0, 52, 70, 88];
  const teclas = h("div", { class: "teclas" });
  const letras = [];
  LINHAS.forEach((lin, i) => {
    const linha = h("div", { class: "lin", style: { paddingLeft: recuos[i] + "px" } });
    lin.forEach((k) => {
      const b = h("button", { type: "button", class: "b-claro" }, k);
      if (k === "BS") { b.style.width = "48px"; b.style.marginLeft = "22px"; b.addEventListener("click", () => { txt = txt.slice(0, -1); atual(); }); }
      else if (k === "Enter") { b.style.width = "48px"; b.style.marginLeft = "38px"; b.disabled = true; }
      else { letras.push([b, k]); b.addEventListener("click", () => por(caixaAlta ? k.toUpperCase() : k)); }
      linha.append(b);
    });
    teclas.append(linha);
  });
  const rot = () => letras.forEach(([b, k]) => { b.textContent = caixaAlta ? k.toUpperCase() : k; });
  rot();
  const shift = h("button", { type: "button", class: "b-claro", style: { width: "68px" }, onclick: () => { caixaAlta = !caixaAlta; rot(); } }, "Shift");
  const esp = h("button", { type: "button", class: "b-claro", style: { width: "398px" }, onclick: () => por(" ") }, "");
  const ime = h("button", { type: "button", class: "b-claro", style: { width: "64px" }, disabled: true }, "IME");
  teclas.append(h("div", { class: "lin" }, shift, esp, ime));
  const corpo = h("div", { class: "tecl alfa" }, h("div", { class: "cx-visor", dados: { rot: rotulo || L("Português (P)", "English (E)") } }, visor), teclas);
  const d = DLG.abrir({
    titulo: titulo || L("Entrada de texto", "Text Input"), corpo, largura: 582, altura: 372,
    botoes: [{ texto: "OK", ok: true, acao: () => { cb(txt.trim()); return true; } }, { texto: L("Cancelar", "Cancel") }],
  });
  const tec = (e) => {
    if (!d.isConnected) { document.removeEventListener("keydown", tec, true); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) por(maiusculas ? e.key.toUpperCase() : e.key);
    else if (e.key === "Backspace") { txt = txt.slice(0, -1); atual(); }
    else if (e.key === "Enter") { cb(txt.trim()); DLG.fechar(d); }
    else if (e.key === "Escape") DLG.fechar(d);
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  document.addEventListener("keydown", tec, true);
}

// Campo de valor do CV-X (moldura azul) que abre a entrada de valor ao tocar
function campoValor({ valor, min, max, dec = 0, vazio = false, titulo, largura, formato }, aoMudar) {
  const tx = (v) => (v === null || v === undefined ? "--------" : formato ? formato(v) : fmt(v, dec));
  const b = h("button", { type: "button", class: "val", style: largura ? { width: largura + "px" } : null }, tx(valor));
  b.addEventListener("click", () => tecladoNum({ titulo, valor, min, max, dec, vazio }, (v) => {
    valor = v;
    b.textContent = tx(v);
    aoMudar(v);
  }));
  return b;
}
// Lista suspensa do CV-X (caixa branca com triângulo preto)
function seletor(opcoes, valor, aoMudar, largura, desab) {
  const s = h("select", { disabled: desab }, opcoes.map(([v, t]) => h("option", { value: v }, t)));
  s.value = String(valor);
  s.addEventListener("change", () => aoMudar(s.value));
  const cx = h("span", { class: "cv-sel2" + (desab ? " desab" : ""), style: largura ? { width: largura + "px" } : null }, s);
  cx.sel = s;
  return cx;
}
