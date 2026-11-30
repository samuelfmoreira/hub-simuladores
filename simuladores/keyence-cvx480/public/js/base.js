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
// Ícones (desenho próprio no estilo dos ícones do CV-X)
// ---------------------------------------------------------------------
const IC = {
  camera: '<svg viewBox="0 0 24 12"><rect x="1" y="2" width="15" height="8" fill="currentColor"/><path d="M16 4l6-3v10l-6-3z" fill="currentColor"/></svg>',
  executar: '<svg viewBox="0 0 32 32"><rect x="12" y="3" width="8" height="7" rx="1" fill="#2f6fd0"/><path d="M16 10v5M8 15h16M8 15v5M24 15v5" stroke="#555" stroke-width="2" fill="none"/><rect x="4" y="20" width="8" height="8" rx="1" fill="#6a9be3"/><rect x="20" y="20" width="8" height="8" rx="1" fill="#6a9be3"/></svg>',
  saida: '<svg viewBox="0 0 32 32"><rect x="5" y="4" width="15" height="24" rx="1" fill="#555"/><rect x="8" y="7" width="9" height="4" fill="#ddd"/><rect x="8" y="13" width="9" height="2" fill="#ddd"/><path d="M18 18h10M24 14l4 4-4 4" stroke="#2f6fd0" stroke-width="3" fill="none"/></svg>',
  utilidade: '<svg viewBox="0 0 32 32"><path d="M7 5h9v4h-3v19h-3V9H7z" fill="#4a4a4a"/><path d="M19 5h7v4l-2 2v17h-3V11l-2-2z" fill="#2f6fd0"/></svg>',
  addtools: '<svg viewBox="0 0 32 28"><rect x="3" y="6" width="20" height="16" fill="none" stroke="#2f6fd0" stroke-width="2"/><path d="M24 2v10M19 7h10" stroke="#e3262b" stroke-width="3"/></svg>',
  custom: '<svg viewBox="0 0 32 28"><rect x="3" y="4" width="22" height="18" fill="#fff" stroke="#888"/><path d="M6 9h14M6 13h14M6 17h10" stroke="#999"/><path d="M24 14l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill="#f2b632"/></svg>',
  reg: '<svg viewBox="0 0 24 24"><path d="M4 4h12v4" fill="none" stroke="#fff" stroke-width="2"/><rect x="7" y="9" width="13" height="11" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 17l3-4 2 3 1-1 2 2z" fill="#fff"/></svg>',
  faixa: '<svg viewBox="0 0 28 20"><rect x="1" y="3" width="26" height="14" fill="none" stroke="#ddd" stroke-width="2"/><path d="M1 7h26M1 13h26M8 3v14M14 3v14M20 3v14" stroke="#ddd" stroke-width="1.6"/></svg>',
  estat: '<svg viewBox="0 0 28 20"><path d="M3 18h22" stroke="#ddd" stroke-width="2"/><rect x="6" y="10" width="4" height="8" fill="#ddd"/><rect x="12" y="4" width="4" height="14" fill="#ddd"/><rect x="18" y="7" width="4" height="11" fill="#ddd"/></svg>',
  play: '<svg viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" fill="#fff"/><path d="M7 5l7 5-7 5z" fill="#1d4f9c"/></svg>',
  continuo: '<svg viewBox="0 0 24 22"><rect x="1" y="1" width="14" height="14" fill="#fff"/><path d="M5 4l6 4-6 4z" fill="#1d4f9c"/><path d="M18 9a5 5 0 1 1-4 7" stroke="#fff" stroke-width="2" fill="none"/><path d="M18 5v5h-4" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  zoomMais: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6" fill="none" stroke="#eee" stroke-width="2"/><path d="M14.5 14.5L20 20M7 10h6M10 7v6" stroke="#eee" stroke-width="2"/></svg>',
  zoomMenos: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6" fill="none" stroke="#eee" stroke-width="2"/><path d="M14.5 14.5L20 20M7 10h6" stroke="#eee" stroke-width="2"/></svg>',
  ajustar: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" fill="none" stroke="#eee" stroke-width="2"/><rect x="7" y="9" width="10" height="6" fill="#eee"/></svg>',
  regiaoVer: '<svg viewBox="0 0 24 24"><path d="M5 7h14v10H5z" fill="none" stroke="#eee" stroke-width="1.8"/><path d="M9 3v6M15 15v6" stroke="#eee" stroke-width="1.8"/></svg>',
  atualizar: '<svg viewBox="0 0 24 24"><path d="M18 8a7 7 0 1 0 1 6" fill="none" stroke="#eee" stroke-width="2.2"/><path d="M19 3v6h-6" fill="none" stroke="#eee" stroke-width="2.2"/></svg>',
  tela: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="#fff" stroke-width="2"/></svg>',
  eng: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8.4 4.9 1.6 1.2-1.7 3-1.9-.7a7.6 7.6 0 0 1-1.7 1l-.3 2h-3.4l-.3-2a7.6 7.6 0 0 1-1.7-1l-1.9.7-1.7-3 1.6-1.2a7.4 7.4 0 0 1 0-2l-1.6-1.2 1.7-3 1.9.7a7.6 7.6 0 0 1 1.7-1l.3-2h3.4l.3 2a7.6 7.6 0 0 1 1.7 1l1.9-.7 1.7 3-1.6 1.2a7.4 7.4 0 0 1 0 2z" fill="#e8e8e8"/></svg>',
  tipoNormal: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#3b4c6b"/><rect x="7" y="7" width="10" height="10" fill="#9fb2d3"/></svg>',
  tipoFiltro: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#111"/><path d="M12 5a7 7 0 0 1 0 14z" fill="#fff"/><circle cx="12" cy="12" r="7" fill="none" stroke="#fff" stroke-width="1.6"/></svg>',
  tipoCor: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#2f80ff" stroke-width="3"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#ffd400" stroke-width="2.4"/></svg>',
  graf: '<svg viewBox="0 0 24 12"><path d="M2 10h20M5 10V5h6v5M13 10V2h6v8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  regiao: '<svg viewBox="0 0 40 40"><rect x="6" y="6" width="22" height="22" fill="none" stroke="#2f6fd0" stroke-width="2.4"/><circle cx="6" cy="6" r="3" fill="#2f6fd0"/><circle cx="28" cy="6" r="3" fill="#2f6fd0"/><circle cx="6" cy="28" r="3" fill="#2f6fd0"/><circle cx="26" cy="27" r="9" fill="none" stroke="#7b2fb0" stroke-width="2.4"/><circle cx="26" cy="27" r="2.5" fill="#7b2fb0"/></svg>',
  extrair: '<svg viewBox="0 0 40 40"><path d="M27 5l7 7-12 12-6 1 1-6z" fill="#c62828"/><path d="M14 22l-7 7" stroke="#555" stroke-width="3"/><rect x="6" y="31" width="28" height="5" fill="url(#g1)"/><defs><linearGradient id="g1"><stop offset="0" stop-color="#e33"/><stop offset=".33" stop-color="#fd3"/><stop offset=".66" stop-color="#3c3"/><stop offset="1" stop-color="#33f"/></linearGradient></defs></svg>',
  realce: '<svg viewBox="0 0 40 40"><rect x="3" y="6" width="20" height="18" fill="#cdd5e3" stroke="#556"/><text x="7" y="20" font-size="12" fill="#334">A</text><rect x="16" y="14" width="20" height="18" fill="#9fb2d3" stroke="#334"/><text x="21" y="28" font-size="13" font-weight="700" fill="#123">A</text><path d="M12 28h8" stroke="#1d4f9c" stroke-width="3"/></svg>',
  info: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#2f74d0"/><text x="8" y="15" font-size="12" font-style="italic" font-weight="700" fill="#fff">i</text></svg>',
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
// Teclado numérico e de texto (manual 1-12: "Entering values or characters")
// ---------------------------------------------------------------------
function tecladoNum({ titulo, valor, min, max, dec = 0, vazio = false }, cb) {
  let txt = valor === null || valor === undefined ? "" : String(valor);
  let novo = true;
  const visor = h("div", { class: "visor" }, txt || "--------");
  const faixa = h("div", { class: "faixa" }, `${L("Faixa", "Range")}: ${min ?? "-∞"} ~ ${max ?? "∞"}`);
  const atual = () => { visor.textContent = txt || "--------"; };
  const tecla = (k) => {
    if (novo && /[0-9.]/.test(k)) { txt = ""; novo = false; }
    if (k === "BS") txt = txt.slice(0, -1);
    else if (k === "CLR") txt = "";
    else if (k === "±") txt = txt.startsWith("-") ? txt.slice(1) : "-" + txt;
    else if (k === "." && (dec === 0 || txt.includes("."))) return;
    else txt += k;
    novo = false;
    atual();
  };
  const bts = ["7", "8", "9", "BS", "4", "5", "6", "CLR", "1", "2", "3", "±", "0", ".", "", ""].map((k) =>
    k ? h("button", { type: "button", class: "b-claro", onclick: () => tecla(k) }, k) : h("span"));
  const corpo = h("div", { class: "tecl" }, visor, faixa, h("div", { class: "teclas" }, bts));
  const d = DLG.abrir({
    titulo: titulo || L("Entrada de valor", "Value Input"), corpo, largura: 360, altura: 330,
    botoes: [
      vazio ? { texto: L("Sem limite", "No limit"), esq: true, acao: () => { cb(null); return true; } } : null,
      { texto: "OK", primario: true, acao: () => {
        if (txt === "" && vazio) { cb(null); return true; }
        let v = Number(txt);
        if (!Number.isFinite(v)) { faixa.textContent = L("Valor inválido", "Invalid value"); return false; }
        if (min !== undefined && min !== null && v < min) { faixa.textContent = `${L("Mínimo", "Min.")} ${min}`; return false; }
        if (max !== undefined && max !== null && v > max) { faixa.textContent = `${L("Máximo", "Max.")} ${max}`; return false; }
        if (dec === 0) v = Math.round(v);
        cb(v); return true;
      } },
      { texto: L("Cancelar", "Cancel") },
    ].filter(Boolean),
  });
  const tec = (e) => {
    if (!d.isConnected) { document.removeEventListener("keydown", tec); return; }
    if (/^[0-9.]$/.test(e.key)) tecla(e.key);
    else if (e.key === "Backspace") tecla("BS");
    else if (e.key === "-") tecla("±");
    else if (e.key === "Enter") { $(".dlg-rod .b-laranja", d)?.click(); }
    else if (e.key === "Escape") DLG.fechar(d);
    else return;
    e.preventDefault();
  };
  document.addEventListener("keydown", tec);
}

function tecladoTexto({ titulo, valor, max = 24, maiusculas = true }, cb) {
  let txt = String(valor || "");
  const visor = h("div", { class: "visor", style: { textAlign: "left" } }, txt);
  const atual = () => { visor.textContent = txt + "▏"; };
  atual();
  const linhas = ["1234567890", "QWERTYUIOP", "ASDFGHJKL_", "ZXCVBNM-./"];
  const bts = [];
  linhas.forEach((l) => [...l].forEach((c) => bts.push(h("button", { type: "button", class: "b-claro", onclick: () => { if (txt.length < max) txt += maiusculas ? c : c.toLowerCase(); atual(); } }, c))));
  const extra = h("div", { style: { display: "flex", gap: "4px", marginTop: "4px" } },
    h("button", { type: "button", class: "b-claro", style: { flex: 3, height: "36px" }, onclick: () => { if (txt.length < max) txt += " "; atual(); } }, L("Espaço", "Space")),
    h("button", { type: "button", class: "b-claro", style: { flex: 1, height: "36px" }, onclick: () => { txt = txt.slice(0, -1); atual(); } }, "BS"),
    h("button", { type: "button", class: "b-claro", style: { flex: 1, height: "36px" }, onclick: () => { txt = ""; atual(); } }, "CLR"));
  const corpo = h("div", { class: "tecl alfa" }, visor, h("div", { class: "teclas" }, bts), extra);
  const d = DLG.abrir({
    titulo: titulo || L("Entrada de texto", "Text Input"), corpo, largura: 650, altura: 340,
    botoes: [{ texto: "OK", primario: true, acao: () => { cb(txt.trim()); return true; } }, { texto: L("Cancelar", "Cancel") }],
  });
  const tec = (e) => {
    if (!d.isConnected) { document.removeEventListener("keydown", tec); return; }
    if (e.key.length === 1 && txt.length < max) txt += maiusculas ? e.key.toUpperCase() : e.key;
    else if (e.key === "Backspace") txt = txt.slice(0, -1);
    else if (e.key === "Enter") { $(".dlg-rod .b-laranja", d)?.click(); return; }
    else if (e.key === "Escape") { DLG.fechar(d); return; }
    else return;
    e.preventDefault();
    atual();
  };
  document.addEventListener("keydown", tec);
}

// Campo de valor do CV-X (moldura azul) que abre o teclado ao tocar
function campoValor({ valor, min, max, dec = 0, vazio = false, titulo, largura }, aoMudar) {
  const b = h("button", { type: "button", class: "val", style: largura ? { width: largura + "px" } : null }, valor === null || valor === undefined ? "--------" : fmt(valor, dec));
  b.addEventListener("click", () => tecladoNum({ titulo, valor, min, max, dec, vazio }, (v) => {
    b.textContent = v === null ? "--------" : fmt(v, dec);
    aoMudar(v);
  }));
  return b;
}
