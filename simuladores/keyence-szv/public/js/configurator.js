// SZ-V Configurator — emulação didática do software de configuração (manual K60GB, cap. 8).
// Abas Setting / Monitoring / History, subpainel Unit Config. → Operation → Zone → Others → Communication → Transfer,
// login com senha, transferência com confirmação e aprovação, leitura do SZ-V, modo simulação, medição em tempo real,
// desenho automático, XML, histórico de detecção e de erros, monitor de E/S e teste das saídas AUX.
import { transf, desenharFundo, desenharZona, desenharPontos, desenharScanner, CORES } from './vista-monitor.js';
const SZV = window.SZV, ERR = window.SZV_ERROS.E;
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hoje = () => { const d = new Date(); return String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
const VERSAO_SW = '3.3.0.0';
const ZONA_NOME = { protA: 'Prot. A', warnA: 'Warn. A', warnB: 'Warn. B' };

// ícones simples desenhados aqui (não são os do software original)
function ic(n) {
  const s = (c) => `<svg width="16" height="16" viewBox="0 0 16 16">${c}</svg>`;
  const I = {
    novo: s('<path d="M3 1h7l3 3v11H3z" fill="#fff" stroke="#667"/><path d="M10 1v3h3" fill="none" stroke="#667"/>'),
    abrir: s('<path d="M1 4h5l1 1h7v9H1z" fill="#f4c64a" stroke="#a7802a"/><path d="M3 7h12l-2 7H1z" fill="#ffd970" stroke="#a7802a"/>'),
    salvar: s('<rect x="1.5" y="1.5" width="13" height="13" fill="#3b6fc0" stroke="#24447a"/><rect x="4" y="2" width="8" height="5" fill="#fff"/><rect x="4" y="10" width="8" height="4" fill="#cfd8e6"/>'),
    imprimir: s('<rect x="4" y="1.5" width="8" height="5" fill="#fff" stroke="#556"/><rect x="1.5" y="6.5" width="13" height="6" fill="#8c96a3" stroke="#445"/><rect x="4" y="10" width="8" height="5" fill="#fff" stroke="#556"/>'),
    login: s('<circle cx="6" cy="5" r="3" fill="#e9a33a"/><rect x="2" y="9" width="8" height="6" rx="2" fill="#2f6dc4"/><path d="M11 7l4 0M13 5l2 2-2 2" stroke="#d22" fill="none" stroke-width="1.5"/>'),
    logout: s('<circle cx="6" cy="5" r="3" fill="#b9b9b9"/><rect x="2" y="9" width="8" height="6" rx="2" fill="#8a8f96"/>'),
    transf: s('<rect x="1" y="9" width="6" height="6" fill="#f2b705" stroke="#333"/><rect x="9" y="1" width="6" height="5" fill="#ccd" stroke="#445"/><path d="M7 6l3 3M10 6v3H7" stroke="#2a8a2a" fill="none" stroke-width="1.6"/>'),
    ler: s('<rect x="1" y="9" width="6" height="6" fill="#f2b705" stroke="#333"/><rect x="9" y="1" width="6" height="5" fill="#ccd" stroke="#445"/><path d="M10 9L7 6M7 9V6h3" stroke="#1f5fc0" fill="none" stroke-width="1.6"/>'),
    ajuda: s('<circle cx="8" cy="8" r="7" fill="#2f78d2"/><text x="8" y="12" font-size="11" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">?</text>'),
    sel: s('<path d="M3 2l9 6-4 1 2 5-2 1-2-5-3 3z" fill="#fff" stroke="#235"/>'),
    addpt: s('<path d="M3 2l9 6-4 1 2 5-2 1-2-5-3 3z" fill="#bfe1ff" stroke="#235"/><path d="M12 1v5M9.5 3.5h5" stroke="#1a8a1a" stroke-width="1.6"/>'),
    xall: s('<path d="M3 3l10 10M13 3L3 13" stroke="#e01818" stroke-width="2.4"/>'),
    seg: s('<path d="M2 14L14 2" stroke="#1d4fd8" stroke-width="1.6"/><rect x="1" y="12" width="3" height="3" fill="#1d4fd8"/><rect x="12" y="1" width="3" height="3" fill="#1d4fd8"/>'),
    segx: s('<path d="M2 14L14 2" stroke="#1d4fd8" stroke-width="1.4"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    ret: s('<rect x="2" y="4" width="12" height="9" fill="#dbe9ff" stroke="#1d4fd8" stroke-width="1.4"/>'),
    retx: s('<rect x="2" y="2" width="9" height="7" fill="#dbe9ff" stroke="#1d4fd8"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    circ: s('<circle cx="8" cy="8" r="6" fill="#dbe9ff" stroke="#1d4fd8" stroke-width="1.4"/><circle cx="8" cy="8" r="1.2" fill="#1d4fd8"/>'),
    circx: s('<circle cx="6" cy="6" r="5" fill="#dbe9ff" stroke="#1d4fd8"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    poli: s('<path d="M2 13L4 3l6 2 4 8z" fill="#dbe9ff" stroke="#1d4fd8" stroke-width="1.3"/>'),
    polix: s('<path d="M1 10L3 2l5 2 2 6z" fill="#dbe9ff" stroke="#1d4fd8"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    livre: s('<path d="M2 12C3 4 7 3 9 7s4 5 5-3" fill="none" stroke="#1d4fd8" stroke-width="1.6"/>'),
    livrex: s('<path d="M1 9C2 3 5 2 7 5s3 3 4-2" fill="none" stroke="#1d4fd8" stroke-width="1.3"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    setor: s('<path d="M2 14L2 4A10 10 0 0 1 12 14z" fill="#dbe9ff" stroke="#1d4fd8" stroke-width="1.3"/>'),
    setorx: s('<path d="M1 11L1 3A8 8 0 0 1 9 11z" fill="#dbe9ff" stroke="#1d4fd8"/><path d="M8 8l6 6M14 8l-6 6" stroke="#e01818" stroke-width="1.8"/>'),
    desfaz: s('<path d="M4 6h6a4 4 0 0 1 0 8H6" fill="none" stroke="#666" stroke-width="1.8"/><path d="M1 6l4-4v8z" fill="#666"/>'),
    refaz: s('<path d="M12 6H6a4 4 0 0 0 0 8h4" fill="none" stroke="#666" stroke-width="1.8"/><path d="M15 6l-4-4v8z" fill="#666"/>'),
    num: s('<rect x="1" y="3" width="14" height="10" fill="#fff" stroke="#556"/><text x="8" y="11" font-size="7" text-anchor="middle" font-family="Arial">123</text>'),
    mao: s('<path d="M5 15l-3-6 2-1 2 2V3h2v5V2h2v6V3h2v6V5h2v6l-2 4z" fill="#ffe08a" stroke="#a9811c" stroke-width=".8"/>'),
    xml: s('<path d="M3 1h7l3 3v11H3z" fill="#fff" stroke="#667"/><text x="8" y="12" font-size="5.5" text-anchor="middle" fill="#a33" font-family="Arial" font-weight="700">XML</text>'),
    rtini: s('<rect x="1" y="2" width="14" height="12" fill="#e7f6e7" stroke="#386"/><path d="M5 5l6 3-6 3z" fill="#1a8a1a"/>'),
    rtpausa: s('<rect x="1" y="2" width="14" height="12" fill="#fff7d6" stroke="#a83"/><rect x="5" y="5" width="2" height="6" fill="#a63"/><rect x="9" y="5" width="2" height="6" fill="#a63"/>'),
    rtfim: s('<rect x="1" y="2" width="14" height="12" fill="#fde3e3" stroke="#a33"/><rect x="5" y="5" width="6" height="6" fill="#c22"/>'),
    fundo: s('<rect x="1" y="2" width="14" height="12" fill="#fff" stroke="#556"/><path d="M2 11h12" stroke="#1a9a1a" stroke-width="2"/>'),
    fundox: s('<rect x="1" y="2" width="14" height="12" fill="#fff" stroke="#556"/><path d="M2 11h12" stroke="#1a9a1a" stroke-width="2"/><path d="M6 3l6 6M12 3l-6 6" stroke="#e01818" stroke-width="1.5"/>'),
    zin: s('<circle cx="6.5" cy="6.5" r="5" fill="#eaf3ff" stroke="#335"/><path d="M10 10l5 5" stroke="#335" stroke-width="2"/><path d="M4 6.5h5M6.5 4v5" stroke="#1d4fd8" stroke-width="1.4"/>'),
    zout: s('<circle cx="6.5" cy="6.5" r="5" fill="#eaf3ff" stroke="#335"/><path d="M10 10l5 5" stroke="#335" stroke-width="2"/><path d="M4 6.5h5" stroke="#1d4fd8" stroke-width="1.4"/>'),
    zall: s('<rect x="2" y="2" width="12" height="12" fill="#eaf3ff" stroke="#335"/><path d="M4 4h3M4 4v3M12 12H9M12 12V9" stroke="#1d4fd8" stroke-width="1.4"/>'),
    regua: s('<rect x="1" y="5" width="14" height="6" fill="#f7e9b9" stroke="#8a6"/><path d="M4 5v3M7 5v2M10 5v3M13 5v2" stroke="#664"/>'),
    rotesq: s('<path d="M12 10a5 5 0 1 1-1-6" fill="none" stroke="#d99a00" stroke-width="2"/><path d="M13 1l-1 5-5-1z" fill="#d99a00"/>'),
    rotdir: s('<path d="M4 10a5 5 0 1 0 1-6" fill="none" stroke="#d99a00" stroke-width="2"/><path d="M3 1l1 5 5-1z" fill="#d99a00"/>'),
    sim: s('<rect x="1" y="3" width="14" height="10" fill="#e8f7e1" stroke="#386"/><path d="M3 11l3-4 3 2 4-5" stroke="#1a8a1a" fill="none" stroke-width="1.5"/>'),
    cam: s('<rect x="1" y="4" width="14" height="10" rx="2" fill="#f2b705" stroke="#333"/><circle cx="8" cy="9" r="3" fill="#333"/><rect x="5" y="2" width="6" height="3" fill="#333"/>'),
    auto: s('<rect x="1" y="1" width="14" height="14" fill="#fff" stroke="#556"/><path d="M3 12L8 4l5 8" fill="rgba(230,50,50,.4)" stroke="#e01818"/>'),
    lista: s('<rect x="1" y="1" width="14" height="14" fill="#fff" stroke="#556"/><path d="M3 4h10M3 8h10M3 12h10" stroke="#1d4fd8"/>'),
    olho: s('<path d="M1 8c3-5 11-5 14 0-3 5-11 5-14 0z" fill="#fff" stroke="#335"/><circle cx="8" cy="8" r="2.4" fill="#335"/>'),
    refr: s('<path d="M13 8a5 5 0 1 1-2-4" fill="none" stroke="#1a8a1a" stroke-width="2"/><path d="M14 1v5H9z" fill="#1a8a1a"/>'),
    limpar: s('<path d="M3 13l5-9 5 2-4 8z" fill="#9fd0ff" stroke="#345"/><path d="M2 14h12" stroke="#345"/>'),
    errh: s('<rect x="1" y="2" width="14" height="12" fill="#fff" stroke="#335"/><text x="8" y="11" font-size="6" text-anchor="middle" font-family="Arial" fill="#1d4fd8" font-weight="700">ERR</text>'),
  };
  return I[n] || '';
}

export function criarConfigurator({ host, cmd, getS, camera, aoAbrirMonitor }) {
  const st = {
    arq: null,                                  // { nome, cfg, mod, detalhes }
    aba: 'setting', sub: 'unit', visitados: new Set(['unit']),
    zona: { banco: 0, zona: 'protA', ferramenta: 'ret', view: null, temp: null, desfazer: [], refazer: [], rt: false, rtPausa: false, fundoHold: null, ocultos: new Set(), mouse: [0, 0], info: '' },
    mon: { ocultaZona: false, io: false, auxTeste: null, banco: false, mostrarPts: true },
    hist: { det: [], erros: [], sel: 0, fotos: {} },
    menuAberto: null, dlgAberto: false, iniciado: false,
  };
  host.innerHTML = '';
  const raiz = document.createElement('div'); raiz.className = 'cz'; host.appendChild(raiz);

  // ------------------------------------------------------------------ esqueleto
  raiz.innerHTML = `
    <div class="cz-menu"></div>
    <div class="cz-tool">
      <button data-t="novo" title="Creates a new configuration file.">${ic('novo')}</button>
      <button data-t="abrir" title="Opens a saved configuration file (*.szvd).">${ic('abrir')}</button>
      <button data-t="salvar" title="Saves the configuration file.">${ic('salvar')}</button>
      <button data-t="imprimir" title="Prints the information in the configuration file.">${ic('imprimir')}</button>
      <span class="sep"></span>
      <button data-t="login">${ic('login')}Log-in</button>
      <button data-t="logout">${ic('logout')}Log-out</button>
      <span class="sep"></span>
      <button data-t="transferir">${ic('transf')}Transfer configuration to SZ-V</button>
      <button data-t="ler">${ic('ler')}Read configuration from SZ-V</button>
      <button data-t="manual" class="dir">${ic('ajuda')}Link to the manual</button>
    </div>
    <div class="cz-tabs"><div data-aba="setting">Setting</div><div data-aba="monitoring">Monitoring</div><div data-aba="history">History</div></div>
    <div class="cz-corpo"><div class="cz-sub"></div><div class="cz-main"></div></div>
    <div class="cz-status"><div id="czCon">No connection</div><div id="czCom"></div><div id="czLog">Log-out</div></div>`;
  const $ = (s) => raiz.querySelector(s);
  const elSub = $('.cz-sub'), elMain = $('.cz-main');

  // ------------------------------------------------------------------ menu
  const MENUS = [
    ['File(F)', [['New', 'novo'], ['Open', 'abrir'], ['Close', 'fechar'], '-', ['Save', 'salvar'], ['Save as', 'salvarComo'], '-', ['Zone Import/Export', 'xml'], ['Print', 'imprimir'], '-', ['Exit', 'sair']]],
    ['Edit(E)', [['Undo', 'desfazer'], ['Redo', 'refazer'], '-', ['Copy zone', 'copiarZona'], ['Paste zone', 'colarZona'], ['Paste zone in reverse', 'colarInv']]],
    ['View(V)', [['Configuration tab', 'abaSetting'], ['Monitoring tab', 'abaMonitoring'], ['Detection history tab', 'abaHistory'], '-', ['Zoom in', 'zin'], ['Zoom out', 'zout'], '-', ['Real-time ranging: Start', 'rtini'], ['Real-time ranging: Pause', 'rtpausa'], ['Real-time ranging: Clear', 'rtfim'], ['Bottom-hold', 'fundo']]],
    ['Image on Canvas(B)', [['Visible', 'x', true], ['Settings', 'x', true]]],
    ['Monitoring tools(M)', [['I/O monitoring', 'io'], ['Bank monitor', 'bancoMon']]],
    ['Detection history(D)', [['Read detection history from SZ-V', 'histLer'], ['Clear detection history', 'histLimpar'], ['Save detection history to CSV file', 'histCsv'], ['Show error history', 'histErros']]],
    ['Communication(C)', [['Read configuration from SZ-V', 'ler'], ['Transfer configuration to SZ-V', 'transferir'], ['Verification', 'verificar'], '-', ['Window calibration', 'x', true], ['Initialization', 'inicializar'], ['Restart the SZ-V', 'reiniciar'], ['Clear system configuration', 'x', true]]],
    ['Log-in authentication(A)', [['Log-in', 'login'], ['Log-out', 'logout'], ['Change password', 'senha']]],
    ['Language(L)', [['English', 'x', false, true], ['日本語', 'x', true], ['Deutsch', 'x', true], ['Français', 'x', true], ['Español', 'x', true]]],
    ['Help(H)', [['User\'s manual (PDF)', 'manual'], ['Version information', 'versao']]],
  ];
  const elMenu = $('.cz-menu');
  elMenu.innerHTML = MENUS.map(([t, itens], k) => `<div data-m="${k}">${t}<div class="cz-drop">${itens.map((i) => i === '-' ? '<hr>' : `<div data-a="${i[1]}" class="${i[2] ? 'off' : ''} ${i[3] ? 'chk' : ''}">${i[0]}</div>`).join('')}</div></div>`).join('');
  elMenu.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]');
    if (a) { if (!a.classList.contains('off')) acao(a.dataset.a); fecharMenus(); e.stopPropagation(); return; }
    const m = e.target.closest('[data-m]'); if (!m) return;
    const aberto = m.classList.contains('aberto'); fecharMenus(); if (!aberto) m.classList.add('aberto');
    e.stopPropagation();
  });
  elMenu.addEventListener('mouseover', (e) => { const m = e.target.closest('[data-m]'); if (m && elMenu.querySelector('.aberto') && !m.classList.contains('aberto')) { fecharMenus(); m.classList.add('aberto'); } });
  function fecharMenus() { elMenu.querySelectorAll('.aberto').forEach((m) => m.classList.remove('aberto')); }
  raiz.addEventListener('click', (e) => { if (!e.target.closest('.cz-menu')) fecharMenus(); });
  $('.cz-tool').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) acao(b.dataset.t); });
  $('.cz-tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-aba]'); if (t && !t.classList.contains('off')) trocarAba(t.dataset.aba); });

  // ------------------------------------------------------------------ diálogos
  function dlg({ titulo = 'SZ-V Configurator', html, botoes = [['OK', true]], largura, aoAbrir }) {
    return new Promise((ok) => {
      const v = document.createElement('div'); v.className = 'cz-veu';
      v.innerHTML = `<div class="cz-dlg" style="${largura ? 'width:' + largura + 'px' : ''}"><div class="tb"><b>${esc(titulo)}</b><span data-x>✕</span></div><div class="cx">${html}</div><div class="rod">${botoes.map((b, i) => `<button class="w" data-i="${i}">${esc(b[0])}</button>`).join('')}</div></div>`;
      raiz.appendChild(v); st.dlgAberto = true;
      const fim = (val) => { v.remove(); st.dlgAberto = false; ok(val); };
      v.querySelector('[data-x]').onclick = () => fim(null);
      v.querySelectorAll('.rod button').forEach((b) => { b.onclick = () => { const r = botoes[+b.dataset.i]; if (r[2] && r[2](v) === false) return; fim(typeof r[1] === 'function' ? r[1](v) : r[1]); }; });
      if (aoAbrir) aoAbrir(v, fim);
    });
  }
  const aviso = (msg, titulo) => dlg({ titulo, html: `<div style="display:flex;gap:10px;align-items:flex-start"><svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="#2f78d2"/><text x="14" y="20" font-size="16" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">i</text></svg><div style="white-space:pre-line;max-width:420px">${esc(msg)}</div></div>` });
  const erroDlg = (msg) => dlg({ html: `<div style="display:flex;gap:10px;align-items:flex-start"><svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="#d33"/><path d="M9 9l10 10M19 9L9 19" stroke="#fff" stroke-width="3"/></svg><div style="white-space:pre-line;max-width:460px">${esc(msg)}</div></div>` });
  const pergunta = (msg) => dlg({ html: `<div style="white-space:pre-line;max-width:440px">${esc(msg)}</div>`, botoes: [['OK', true], ['Cancel', false]] });

  // ------------------------------------------------------------------ arquivo / configuração em edição
  function novoArquivo(cfg, nome, detalhes) {
    st.arq = { nome: nome || `Untitled_${hoje()}.szvd`, cfg: cfg || SZV.configPadrao(), mod: false, detalhes: detalhes || null };
    SZV.ajustarBancos(st.arq.cfg);
    st.visitados = new Set(['unit']); st.sub = 'unit'; st.zona.banco = 0; st.zona.zona = 'protA'; st.zona.desfazer = []; st.zona.refazer = []; st.zona.view = null;
    if (cfg) ['operation', 'zone', 'others', 'communication'].forEach((s) => st.visitados.add(s));
    render();
  }
  const cfg = () => st.arq && st.arq.cfg;
  function modificou() { if (st.arq) { st.arq.mod = true; st.arq.detalhes = null; } atualizarTitulo(); }
  function atualizarTitulo() { const t = host.closest('.float-win'); if (t) { const b = t.querySelector('.fw-titulo'); if (b) b.textContent = `SZ-V Configurator - [${st.arq ? st.arq.nome + (st.arq.mod ? ' *' : '') : ''}]`; } }

  // ------------------------------------------------------------------ início (8-1 "Selecting the Start-up Method")
  async function telaInicial() {
    const r = await dlg({ titulo: 'SZ-V Configurator', largura: 430, html: `
      <div style="font-weight:600;margin-bottom:6px">Select the start-up method.</div>
      <div style="display:flex;flex-direction:column;gap:5px;margin-left:6px">
        <label><input type="radio" name="ini" value="a"> a) Retrieve the configuration data from the SZ-V</label>
        <label><input type="radio" name="ini" value="b" checked> b) Create a new configuration file</label>
        <label><input type="radio" name="ini" value="c"> c) Open a configuration file</label>
        <label><input type="radio" name="ini" value="d"> d) Start monitoring for SZ-V</label>
        <label><input type="radio" name="ini" value="e"> e) View the detection history</label>
      </div>
      <div style="font-weight:600;margin:10px 0 6px">Select a connection method.</div>
      <div style="display:flex;gap:16px;margin-left:6px"><label><input type="radio" name="con" value="usb" checked> USB</label><label><input type="radio" name="con" value="eth"> Ethernet</label></div>
      <div class="nota" style="margin-top:8px">No simulador, o cabo USB é virtual (aba Fiação). Ethernet usa o IP do SZ-V já configurado.</div>`,
      botoes: [['OK', (v) => v.querySelector('input[name=ini]:checked').value], ['Cancel', null]] });
    st.iniciado = true;
    if (!r) { if (!st.arq) novoArquivo(); return; }
    if (r === 'b') return selecionarModelo();
    if (r === 'c') return abrirArquivo();
    if (r === 'a') { if (!st.arq) novoArquivo(); return lerDoSZV(); }
    if (r === 'd') { if (!st.arq) novoArquivo(); const ok = await lerDoSZV(true); if (ok) trocarAba('monitoring'); return; }
    if (r === 'e') { if (!st.arq) novoArquivo(); trocarAba('history'); lerHistorico(); }
  }
  async function selecionarModelo() {
    const r = await dlg({ titulo: 'Model selection', largura: 380, html: `<div class="grid2">
      <span>Type</span><select id="mTipo"><option>SZ-V32N</option><option disabled>SZ-V04</option><option disabled>SZ-V32</option><option disabled>SZ-V32NC</option></select>
      <span>Cascading settings</span><select id="mHeads"><option value="1">No expansion (1 head)</option><option disabled>2 heads</option><option disabled>3 heads</option></select>
      <span>Communication Protocol</span><select id="mProto"><option value="udp">Measurement distance data output (UDP)</option><option value="eip">EtherNet/IP</option><option value="pn">PROFINET</option><option disabled>PROFIsafe</option></select></div>
      <div class="nota" style="margin-top:8px">Este simulador tem uma cabeça (SZ-V32N com câmera). PROFINET é só configurável: a rede simulada é EtherNet/IP.</div>`,
      botoes: [['OK', (v) => v.querySelector('#mProto').value], ['Cancel', null]] });
    if (!r) { if (!st.arq) novoArquivo(); return; }
    const c = SZV.configPadrao(); c.com.proto = r; novoArquivo(c);
    st.arq.cfg = c; st.visitados = new Set(['unit']); render();
  }
  async function abrirArquivo() {
    const r = await dlg({ titulo: 'Open', largura: 420, html: `<div style="margin-bottom:6px">Select the SZ-V Configurator file (*.szvd).</div>
      <select id="arqLista" size="4" style="width:100%;height:76px"><option value="ex" selected>Exemplo_celula_robo.szvd  (exemplo do simulador)</option></select>
      <div style="margin-top:8px">Ou abra um arquivo deste computador: <input type="file" id="arqPc" accept=".szvd,.json"></div>`,
      botoes: [['Open', async (v) => { const f = v.querySelector('#arqPc').files[0]; if (f) return { arq: f }; return { ex: true }; }], ['Cancel', null]] });
    const res = await r; if (!res) { if (!st.arq) novoArquivo(); return; }
    if (res.ex) { novoArquivo(SZV.configExemplo(), 'Exemplo_celula_robo.szvd'); return; }
    try { const t = await res.arq.text(); const o = JSON.parse(t); if (!o.cfg || o.cfg.modelo !== SZV.MODELO) throw new Error(); novoArquivo(o.cfg, res.arq.name); }
    catch (_) { erroDlg('The file cannot be opened. The file format is incorrect.'); }
  }
  function baixar(nome, texto, tipo = 'application/octet-stream') {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------------ comunicação com o SZ-V
  function conexaoOk(silencioso) {
    const S = getS();
    if (!S || !S.energia || !S.bancada.usb) { if (!silencioso) erroDlg('Cannot communicate with the SZ-V.\nCheck the connection between the computer and the SZ-V, and the power supply of the SZ-V.'); return false; }
    return true;
  }
  async function lerDoSZV(silencioso) {
    if (!conexaoOk()) return false;
    const r = await cmd({ c: 'pc', op: 'ler' });
    if (!r.ok) { erroDlg(r.erro); return false; }
    if (!r.cfg) { await aviso('The SZ-V is in the waiting for configuration state.\nCreate a new configuration file and transfer it to the SZ-V.'); return false; }
    novoArquivo(r.cfg, `SZ-V_${hoje()}.szvd`, { data: r.data, crc: r.crc, sd: r.serialDisplay, sh: r.serialHead, aprovado: true });
    if (!silencioso) await aviso('The configuration data was read from the SZ-V.');
    return true;
  }
  async function login() {
    if (!conexaoOk()) return false;
    const senha = await dlg({ titulo: 'Log-in', largura: 330, html: `<div class="grid2"><span>Authorization level</span><select><option>Responsible personnel</option><option disabled>Maintenance personnel</option></select>
      <span>Password</span><input type="password" id="lgS" maxlength="8" autocomplete="off"></div><div class="nota" style="margin-top:8px">Senha inicial: 1111</div>`,
      botoes: [['OK', (v) => v.querySelector('#lgS').value], ['Cancel', null]], aoAbrir: (v, fim) => { const i = v.querySelector('#lgS'); i.focus(); i.onkeydown = (e) => { if (e.key === 'Enter') fim(i.value); }; } });
    if (senha == null) return false;
    const r = await cmd({ c: 'pc', op: 'login', senha });
    if (!r.ok) { erroDlg(r.erro); return false; }
    render(); return true;
  }

  // ------------------------------------------------------------------ transferência (8-5 passo 6)
  async function transferir() {
    if (!st.arq) return;
    const c = clone(cfg());
    const erros = SZV.validar(c);
    if (erros.length) { erroDlg('The settings cannot be transferred.\n\n' + erros.map((e) => '• ' + e).join('\n')); return; }
    if (!conexaoOk()) return;
    const ok = await pergunta('The configuration data will be transferred to SZ-V.\n(Detection history is cleared after transferring the new configuration data)\n\nIs it OK?');
    if (!ok) return;
    if (!getS().pc.logado && !(await login())) return;
    const r = await cmd({ c: 'pc', op: 'transferir', cfg: c });
    if (!r.ok) { erroDlg(r.erro + (r.erros ? '\n\n' + r.erros.join('\n') : '')); return; }
    await dlg({ titulo: 'SZ-V Configurator', largura: 340, botoes: [], html: '<div>Transferring the configuration data...</div><div class="cz-prog"><div></div></div>',
      aoAbrir: (v, fim) => { const b = v.querySelector('.cz-prog div'); setTimeout(() => { b.style.width = '100%'; }, 30); const t = setInterval(() => { const S = getS(); if (S && S.pc.transf === 'aprovacao') { clearInterval(t); fim(true); } if (S && !S.pc.transf) { clearInterval(t); fim(false); } }, 150); } });
    const aceita1 = await confirmarParametros(c);
    if (!aceita1) return naoAceito();
    const aceita2 = await confirmarZonas(c);
    if (!aceita2) return naoAceito();
    const ap = await cmd({ c: 'pc', op: 'aprovar', aceito: true, arquivo: st.arq.nome });
    if (!ap.ok) { erroDlg(ap.erro); return; }
    st.arq.detalhes = { data: new Date().toISOString(), crc: ap.crc, sd: '41A27C93', sh: '41B05518', aprovado: true };
    st.arq.cfg = c; render();
    const mon = await dlg({ titulo: 'SZ-V Configurator', html: 'Transfer completed.<br><br>Do you start monitoring?', botoes: [['Yes', true], ['No', false]] });
    if (mon) trocarAba('monitoring');
  }
  async function naoAceito() {
    await cmd({ c: 'pc', op: 'aprovar', aceito: false });
    erroDlg('The transfer was cancelled.\nAll configuration data on the SZ-V unit was erased. The SZ-V enters the waiting for configuration state.');
  }
  function linhasParametros(c) {
    const aux = (i) => (SZV.AUX_FUNCOES.find((a) => a.id === c.aux[i]) || {}).nome;
    const L = [['Basic settings'], ['Safety configuration', 'Display unit', 'Number of heads', String(c.heads)], ['', '', 'PNP / NPN select', c.pnp], ['', '', 'Interlock', SZV.INTERLOCK[c.interlock]],
      ['', '', 'ON-delay', c.onDelay.en ? c.onDelay.s + ' s' : 'Not used'], ['', '', 'EDM', c.edm.en ? `Apply (${c.edm.t} s)` : 'Not used'],
      ['Protection zone setting', 'Head1', 'Operating mode', c.prot.modo === 'standard' ? 'Standard' : 'High speed'], ['', '', 'Minimum detectable object size', `${c.prot.obj}mm`], ['', '', 'Scan cycle', 'Scan cycle ' + c.prot.ciclo], ['', '', 'Response time', c.prot.resp + 'ms'],
      ['Warning zone settings', 'Head1', 'Minimum detectable object size', `${c.warn.obj}mm`], ['', '', 'Response time', c.warn.resp + 'ms'],
      ['Advanced function'], ['Reference points monitoring', '', '', 'Not used'], ['Bank switching function', '', '', c.adv.bank ? 'Apply' : 'Not used']];
    if (c.adv.bank) L.push(['', '', 'Bank switching method', c.adv.bankMetodo === 'single' ? 'Single input' : 'Binary'], ['', '', 'Number of banks', String(c.adv.bankN)], ['', '', 'Bank transition time', c.adv.bankTrans + ' s']);
    L.push(['Use second warning zone', '', '', c.adv.warnB ? 'Apply' : 'Not used'], ['Laser off input', '', '', c.adv.laserOff ? 'Apply' : 'Not used'], ['MI Error Detecting Time', '', '', c.adv.mi],
      ['Others'], ['State information output', '', '', c.stateInfo.en ? `Apply (${c.stateInfo.pulso} ms)` : 'Not used'], ...[0, 1, 2, 3].map((i) => [`AUX${i + 1}`, '', '', aux(i)]),
      ['Detection history', '', 'Saving mode', c.hist.modo === 'single' ? 'Single Frame/Photo' : 'Multi-Frame/Video'],
      ['Communication'], ['Communication protocol', '', '', { udp: 'Measurement distance data output (UDP)', eip: 'EtherNet/IP', pn: 'PROFINET' }[c.com.proto]],
      ['Apply communication settings', '', '', c.com.aplicar ? 'Apply' : 'Not apply']);
    if (c.com.aplicar) L.push(['', '', 'IP setting', c.com.ipModo === 'static' ? 'Static IP' : 'BOOTP/DHCP'], ['', '', 'IP address', c.com.ip.join('.')], ['', '', 'Subnet mask', c.com.mask.join('.')], ['', '', 'Default gateway', c.com.gw.join('.')]);
    return L;
  }
  function confirmarParametros(c) {
    const L = linhasParametros(c);
    const tab = L.map((l) => l.length === 1 ? `<tr><th colspan="4">${esc(l[0])}</th></tr>` : `<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td><td>${esc(l[3])}</td></tr>`).join('');
    return dlg({ titulo: 'Confirmation', largura: 620, html: `<div id="cfS" style="max-height:330px;overflow:auto"><table>${tab}</table></div><div class="nota" style="margin-top:6px">Scroll the viewing area of the window in order to confirm all the parameters you configured, when the window does not show all the parameters.</div>`,
      botoes: [['Accept', true, (v) => !v.querySelector('[data-i="0"]').disabled], ['Not accept', false]],
      aoAbrir: (v) => { const b = v.querySelector('[data-i="0"]'), s = v.querySelector('#cfS'); const chk = () => { b.disabled = s.scrollTop + s.clientHeight < s.scrollHeight - 4; }; b.disabled = true; s.onscroll = chk; setTimeout(chk, 50); } });
  }
  function confirmarZonas(c) {
    return dlg({ titulo: 'Confirmation', largura: 560, html: `<div style="font-size:10px;color:#333">Zones</div><div class="cz-legenda"><span><i style="background:${CORES.protA.fill};border-color:${CORES.protA.line}"></i>Protection A</span><span><i style="background:${CORES.warnA.fill};border-color:${CORES.warnA.line}"></i>Warning A</span>${c.adv.warnB ? `<span><i style="background:${CORES.warnB.fill};border-color:${CORES.warnB.line}"></i>Warning B</span>` : ''}</div>
      <div style="max-height:330px;overflow:auto">${c.bancos.map((b, i) => `<div style="background:#d9d9d9;padding:1px 4px;font-size:10px">Head1 / Bank${i}</div><canvas data-b="${i}" width="500" height="200" style="width:500px;height:200px;border:1px solid #bbb"></canvas><div style="font-size:10px;background:#eee;padding:2px 4px;margin-bottom:6px">Comments on the zone: ${esc(b.nota || '')}</div>`).join('')}</div>
      <label style="display:block;margin-top:6px"><input type="checkbox" id="cfTodas"> Confirm all zones</label>`,
      botoes: [['Accept', true, (v) => v.querySelector('#cfTodas').checked], ['Not accept', false]],
      aoAbrir: (v) => {
        const b = v.querySelector('[data-i="0"]'); b.disabled = true; v.querySelector('#cfTodas').onchange = (e) => { b.disabled = !e.target.checked; };
        v.querySelectorAll('canvas').forEach((cv) => {
          const k = +cv.dataset.b, ctx = cv.getContext('2d');
          const rm = Math.max(1000, ...['protA', 'warnA', 'warnB'].map((z) => Math.max(...c.bancos[k].zonas[z])));
          const T = transf({ cx: 250, cy: 185, esc: Math.min(240 / rm, 175 / rm) });
          desenharFundo(ctx, T, 500, 200, { grade: 1000, rotulos: true });
          desenharZona(ctx, T, c.bancos[k].zonas.warnA, CORES.warnA); if (c.adv.warnB) desenharZona(ctx, T, c.bancos[k].zonas.warnB, CORES.warnB); desenharZona(ctx, T, c.bancos[k].zonas.protA, CORES.protA);
          desenharScanner(ctx, T, 8);
        });
      } });
  }

  // ------------------------------------------------------------------ ações dos menus/barras
  async function acao(a) {
    const S = getS();
    switch (a) {
      case 'novo': if (st.arq && st.arq.mod && !(await pergunta('The settings have been changed. Discard the changes?'))) return; return selecionarModelo();
      case 'abrir': return abrirArquivo();
      case 'fechar': novoArquivo(); return;
      case 'salvar': case 'salvarComo': if (!st.arq) return; { let nome = st.arq.nome; if (a === 'salvarComo') { const n = await dlg({ titulo: 'Save As', html: `File name: <input type="text" id="snN" value="${esc(nome)}" style="width:230px">`, botoes: [['Save', (v) => v.querySelector('#snN').value], ['Cancel', null]] }); if (!n) return; nome = n.endsWith('.szvd') ? n : n + '.szvd'; } st.arq.nome = nome; st.arq.mod = false; baixar(nome, JSON.stringify({ formato: 'SZ-V Configurator (simulador)', versao: VERSAO_SW, cfg: cfg() }, null, 1)); atualizarTitulo(); } return;
      case 'imprimir': return imprimir();
      case 'xml': return xmlDialogo();
      case 'sair': host.closest('.float-win') && host.closest('.float-win').querySelector('[data-fw-fechar]') && host.closest('.float-win').querySelector('[data-fw-fechar]').click(); return;
      case 'login': return login();
      case 'logout': await cmd({ c: 'pc', op: 'logout' }); render(); return;
      case 'senha': return trocarSenha();
      case 'transferir': return transferir();
      case 'ler': if (st.arq && st.arq.mod && !(await pergunta('The settings being edited will be overwritten. Is it OK?'))) return; return lerDoSZV();
      case 'verificar': { if (!conexaoOk()) return; const r = await cmd({ c: 'pc', op: 'ler' }); const igual = r.cfg && SZV.codigoConfig(r.cfg) === SZV.codigoConfig(cfg()); return aviso(igual ? 'The configuration being edited matches the configuration data on the SZ-V.' : 'The configuration being edited does NOT match the configuration data on the SZ-V.'); }
      case 'inicializar': { if (!conexaoOk()) return; if (!S.pc.logado && !(await login())) return; if (!(await pergunta('Initialize the SZ-V?\nAll settings, the password and the error history will be cleared.'))) return; const r = await cmd({ c: 'pc', op: 'inicializar' }); if (!r.ok) erroDlg(r.erro); else aviso('The SZ-V was initialized.'); render(); return; }
      case 'reiniciar': { if (!conexaoOk()) return; if (!(await pergunta('Restart the SZ-V?'))) return; await cmd({ c: 'pc', op: 'reiniciar' }); return; }
      case 'abaSetting': return trocarAba('setting');
      case 'abaMonitoring': return trocarAba('monitoring');
      case 'abaHistory': return trocarAba('history');
      case 'io': if (st.aba !== 'monitoring') return aviso('Use the [Monitoring tools] only during monitoring.'); st.mon.io = !st.mon.io; render(); return;
      case 'bancoMon': return aviso('The bank monitoring panel is available when using PROFIsafe or CIP Safety.');
      case 'histLer': trocarAba('history'); return lerHistorico();
      case 'histLimpar': return limparHistorico();
      case 'histCsv': return salvarCsv();
      case 'histErros': return historicoErros();
      case 'zin': case 'zout': case 'rtini': case 'rtpausa': case 'rtfim': case 'fundo': case 'desfazer': case 'refazer': case 'copiarZona': case 'colarZona': case 'colarInv':
        if (st.aba === 'setting' && st.sub === 'zone') return acaoZona(a); return;
      case 'manual': return aviso('SZ-V Series User\'s Manual (K60GB): use o manual em PDF entregue com o equipamento.\nNo simulador, o botão "Guia" no topo da tela explica cada passo.');
      case 'versao': return aviso(`SZ-V Configurator\nVersion ${VERSAO_SW} (emulação didática do simulador)`);
      default: return;
    }
  }
  async function trocarSenha() {
    if (!conexaoOk()) return;
    if (!getS().pc.logado && !(await login())) return;
    const r = await dlg({ titulo: 'Change password', html: `<div class="grid2"><span>Current password</span><input type="password" id="sa"><span>New password</span><input type="password" id="sn"><span>Confirm</span><input type="password" id="sc"></div>`,
      botoes: [['OK', (v) => ({ a: v.querySelector('#sa').value, n: v.querySelector('#sn').value, c: v.querySelector('#sc').value })], ['Cancel', null]] });
    if (!r) return; if (r.n !== r.c) return erroDlg('The new passwords do not match.');
    const x = await cmd({ c: 'pc', op: 'senha', antiga: r.a, nova: r.n }); if (!x.ok) erroDlg(x.erro); else aviso('The password was changed.');
  }
  function imprimir() {
    if (!st.arq) return;
    const c = cfg(), L = linhasParametros(c);
    const w = window.open('', '_blank'); if (!w) return aviso('O navegador bloqueou a janela de impressão.');
    w.document.write(`<html><head><title>${esc(st.arq.nome)}</title><style>body{font:12px Arial;margin:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 6px;text-align:left}th{background:#222;color:#fff}</style></head><body>
      <h2>SZ-V Configurator — ${esc(st.arq.nome)}</h2><p>Department: ${esc(c.props.dept)}<br>Responsible personnel: ${esc(c.props.resp)}<br>Comments: ${esc(c.props.coment)}<br>Model: ${c.modelo} &nbsp; Configuration Code (CRC): ${SZV.codigoConfig(c)}</p>
      <table>${L.map((l) => l.length === 1 ? `<tr><th colspan="4">${esc(l[0])}</th></tr>` : `<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td><td>${esc(l[3])}</td></tr>`).join('')}</table></body></html>`);
    w.document.close(); setTimeout(() => w.print(), 300);
  }
  async function xmlDialogo() {
    if (!st.arq) return;
    const r = await dlg({ titulo: 'Zone Import/Export', largura: 380, html: `<label><input type="radio" name="xm" value="imp"> Import from XML file</label><div style="margin:4px 0 10px 20px"><input type="file" id="xmF" accept=".xml"></div>
      <label><input type="radio" name="xm" value="exp" checked> Export to XML file</label><div style="margin:4px 0 0 20px"><select><option>Cartesian</option></select> <select><option>Only vertex</option></select></div>`,
      botoes: [['Execute', (v) => ({ op: v.querySelector('input[name=xm]:checked').value, f: v.querySelector('#xmF').files[0] })], ['Cancel', null]] });
    if (!r) return;
    if (r.op === 'exp') { baixar(st.arq.nome.replace(/\.szvd$/, '') + '_zones.xml', SZV.paraXML(cfg()), 'application/xml'); return; }
    if (!r.f) return erroDlg('Select the XML file.');
    const n = SZV.deXML(await r.f.text(), cfg()); modificou(); render(); aviso(`${n} zone(s) imported.`);
  }

  // ------------------------------------------------------------------ abas
  async function trocarAba(a) {
    if (a === 'monitoring') {
      if (!conexaoOk()) return;
      const r = await cmd({ c: 'pc', op: 'ler' });
      if (!r.cfg) return erroDlg('Monitoring is not possible when the SZ-V is in the waiting for configuration state.\nTransfer the configuration data from the SZ-V Configurator and start monitoring.');
      if (!st.arq || SZV.codigoConfig(r.cfg) !== SZV.codigoConfig(cfg())) {
        const ok = await pergunta('Monitoring is not possible because the configuration data on the SZ-V Configurator is different from the configuration data on the SZ-V.\n\nRead the configuration data from the SZ-V and start monitoring?');
        if (!ok) return;
        novoArquivo(r.cfg, `SZ-V_${hoje()}.szvd`, { data: r.data, crc: r.crc, sd: r.serialDisplay, sh: r.serialHead, aprovado: true });
      }
    }
    if (a === 'history') lerHistorico();
    st.aba = a; st.mon.io = false;
    if (a !== 'setting' && st.zona.sim) pararSimulacao();
    render();
  }

  // ------------------------------------------------------------------ RENDER
  function render() {
    if (!st.arq) { elSub.innerHTML = ''; elMain.innerHTML = ''; return; }
    raiz.querySelectorAll('.cz-tabs div').forEach((t) => t.classList.toggle('ativa', t.dataset.aba === st.aba));
    atualizarTitulo(); atualizarStatus();
    if (st.aba === 'setting') renderSetting();
    else if (st.aba === 'monitoring') renderMonitoring();
    else renderHistory();
  }
  function atualizarStatus() {
    const S = getS(); if (!S) return;
    $('#czCon').textContent = S.energia && S.bancada.usb ? 'USB connection' : 'No connection';
    $('#czCom').textContent = S.energia && S.bancada.usb && (st.aba !== 'setting' || S.pc.lendo || S.pc.transf) ? 'Communication in progress' : '';
    $('#czLog').textContent = S.pc.logado ? 'Responsible personnel' : 'Log-out';
    const tb = $('.cz-tool');
    tb.querySelector('[data-t=logout]').disabled = !S.pc.logado;
    tb.querySelector('[data-t=transferir]').disabled = !st.arq || st.aba !== 'setting';
  }

  // ---------------- Setting
  const SUBS = [['unit', 'Unit<br>Config.'], ['operation', 'Operation'], ['zone', 'Zone'], ['others', 'Others'], ['communication', 'Communi-<br>cation'], ['transfer', 'Transfer']];
  function liberado(s) {
    const c = cfg();
    if (s === 'unit' || s === 'operation') return true;
    if (s === 'zone') return st.visitados.has('operation') && !!c.pnp;
    if (s === 'others') return st.visitados.has('zone') && c.bancos.every((b) => SZV.temZona(b.zonas.protA));
    if (s === 'communication') return st.visitados.has('others') && liberado('others');
    if (s === 'transfer') return st.visitados.has('communication') && liberado('communication');
    return false;
  }
  function renderSetting() {
    elSub.style.display = '';
    elSub.innerHTML = SUBS.map(([id, t], i) => `${i ? '<div class="seta"></div>' : ''}<div class="b ${id === st.sub ? 'sel' : liberado(id) ? '' : 'off'} ${id === 'transfer' ? 'transf' : ''}" data-s="${id}">${t}</div>`).join('');
    elSub.onclick = (e) => {
      const b = e.target.closest('[data-s]'); if (!b || b.classList.contains('off')) return;
      if (b.dataset.s === 'transfer') { transferir(); return; }
      if (st.sub === 'zone' && st.zona.sim) pararSimulacao();
      st.sub = b.dataset.s; st.visitados.add(st.sub); render();
    };
    if (st.sub === 'unit') pagUnit(); else if (st.sub === 'operation') pagOperation(); else if (st.sub === 'zone') pagZona(); else if (st.sub === 'others') pagOthers(); else if (st.sub === 'communication') pagCom();
  }
  const opt = (lista, v) => lista.map((o) => { const [val, txt, dis] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''} ${dis ? 'disabled' : ''}>${esc(txt)}</option>`; }).join('');
  const inch = (mm) => (mm / 25.4).toFixed(2);
  function ligarCampos(map) {                     // data-k="caminho" -> grava em cfg
    elMain.querySelectorAll('[data-k]').forEach((el) => {
      el.addEventListener(el.tagName === 'TEXTAREA' || el.type === 'text' ? 'input' : 'change', () => {
        const caminho = el.dataset.k.split('.'); let o = cfg(); for (let i = 0; i < caminho.length - 1; i++) o = o[caminho[i]];
        let v = el.type === 'checkbox' ? el.checked : el.value;
        if (el.dataset.n) v = Number(v); if (el.dataset.b) v = v === 'true';
        o[caminho[caminho.length - 1]] = v;
        if (map && map[el.dataset.k]) map[el.dataset.k](v);
        modificou();
        if (!(el.type === 'text' || el.tagName === 'TEXTAREA')) render();
      });
    });
  }
  function pagUnit() {
    const c = cfg(), d = st.arq.detalhes;
    elMain.innerHTML = `
      <div class="cz-grp"><div class="t">System</div>
        <div class="cz-lin"><label>Model :</label><div class="v ro">${c.modelo}</div></div>
        <div class="cz-lin"><label>Number of heads</label><div class="v"><select style="min-width:50px"><option>1</option><option disabled>2</option><option disabled>3</option></select> (1 to 3)</div></div></div>
      <div class="cz-grp"><div class="t">Properties</div>
        <div class="cz-lin"><label>File name :</label><div class="v"><b>${esc(st.arq.nome)}</b></div></div>
        <div class="cz-lin"><label>Department<br>(max. 40 characters per line)</label><div class="v"><textarea data-k="props.dept" maxlength="80" style="height:34px">${esc(c.props.dept)}</textarea></div></div>
        <div class="cz-lin"><label>Responsible personnel<br>(max. 40 characters)</label><div class="v"><input type="text" data-k="props.resp" maxlength="40" style="width:270px" value="${esc(c.props.resp)}"></div></div>
        <div class="cz-lin"><label>Comments<br>(max. 100 characters)<br>(max. 5 lines in printing)</label><div class="v"><textarea data-k="props.coment" maxlength="100">${esc(c.props.coment)}</textarea></div></div></div>
      <div class="cz-grp"><div class="t">Configuration details</div>
        ${[['Date of configuration', d && d.data ? new Date(d.data).toLocaleString() : ''], ['Configuration Code (CRC)', d ? d.crc : ''], ['Software version', d ? VERSAO_SW : ''], ['Approved status', d ? 'Approved' : ''], ['Serial number on Display unit', d ? d.sd : ''], ['Serial number on head1', d ? d.sh : '']].map(([a, b]) => `<div class="cz-lin"><label>${a}</label><div class="v">: ${esc(b)}</div></div>`).join('')}
        <div style="margin-top:10px"><button class="w" id="btTH">View transfer history</button></div></div>`;
    ligarCampos();
    elMain.querySelector('#btTH').onclick = async () => {
      if (!conexaoOk()) return; const h = await cmd({ c: 'pc', op: 'historico' });
      dlg({ titulo: 'Transfer history', largura: 600, html: `<table><tr><th>Date and time</th><th>File name</th><th>CRC</th><th>Serial (display unit)</th><th>Log-in level</th></tr>${(h.transf || []).map((t) => `<tr><td>${esc(new Date(t.data).toLocaleString())}</td><td>${esc(t.arquivo)}</td><td>${t.crc}</td><td>${t.serial}</td><td>${esc(t.nivel)}</td></tr>`).join('') || '<tr><td colspan="5">No history</td></tr>'}</table>` });
    };
  }
  function pagOperation() {
    const c = cfg(), modo = c.prot.modo;
    const rProt = SZV.rmaxProt(c), rAv = SZV.rmaxAviso(c);
    const resp = SZV.respostas(modo, c.prot.ciclo);
    if (!resp.includes(c.prot.resp)) c.prot.resp = resp[2] || resp[0];
    if (!resp.includes(c.warn.resp)) c.warn.resp = c.prot.resp;
    const objs = SZV.OBJ_MIN.map((o) => [o, `${o}mm (${inch(o)}in.)`]);
    elMain.innerHTML = `
      <div class="cz-grp"><div class="t">Safety configuration</div>
        <div class="cz-lin"><label>PNP / NPN select</label><div class="v"><select data-k="pnp" class="${c.pnp ? '' : 'obrig'}">${opt([['', '- select -'], 'PNP', 'NPN'], c.pnp || '')}</select>${c.pnp ? '' : '<span class="msgobrig">PNP / NPN selection is mandatory.</span>'}</div></div>
        <div class="cz-lin"><label>Interlock<br>(Start/Restart)</label><div class="v"><select data-k="interlock" data-n="1">${opt(SZV.INTERLOCK.map((t, i) => [i, t]), c.interlock)}</select>
          <label style="margin-left:40px">ON-delay <input type="checkbox" data-k="onDelay.en" ${c.onDelay.en ? 'checked' : ''}> Enable</label>
          ${c.onDelay.en ? `<input type="number" min="2" max="60" data-k="onDelay.s" data-n="1" value="${c.onDelay.s}" style="width:46px"> s` : ''}</div></div>
        <div class="cz-lin"><label>EDM</label><div class="v"><select data-k="edm.en" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.edm.en))}</select>
          ${c.edm.en ? `<label>EDM time <select data-k="edm.t" data-n="1" style="min-width:60px">${opt(SZV.EDM_TEMPOS.map((t) => [t, t + ' s']), c.edm.t)}</select></label>` : ''}</div></div></div>
      <div class="cz-grp"><div class="t">Protection zone settings</div>
        <div class="cz-lin"><label>Operating mode</label><div class="v"><select data-k="prot.modo">${opt([['standard', 'Standard'], ['highspeed', 'High speed']], modo)}</select></div></div>
        <div class="cz-lin"><label>Minimum detectable object size</label><div class="v"><select data-k="prot.obj" data-n="1">${opt(objs, c.prot.obj)}</select></div></div>
        <div class="cz-lin"><label>Configurable area</label><div class="v ro">${(rProt / 1000).toFixed(1)}m (${inch(rProt)}in.)</div></div>
        <div class="cz-lin"><label>Scan cycle</label><div class="v"><select data-k="prot.ciclo">${opt([['A', 'Scan cycle A'], ['B', 'Scan cycle B'], ['C', 'Scan cycle C']], c.prot.ciclo)}</select></div></div>
        <div class="cz-lin"><label>Response time</label><div class="v"><select data-k="prot.resp" data-n="1">${opt(resp.map((r) => [r, r + 'ms']), c.prot.resp)}</select></div></div></div>
      <div class="cz-grp"><div class="t">Warning zone settings</div>
        <div class="cz-lin"><label>Minimum detectable object size</label><div class="v"><select data-k="warn.obj" data-n="1">${opt(objs, c.warn.obj)}</select></div></div>
        <div class="cz-lin"><label>Configurable area</label><div class="v ro">${(rAv / 1000).toFixed(1)}m (${inch(rAv)}in.)</div></div>
        <div class="cz-lin"><label>Response time</label><div class="v"><select data-k="warn.resp" data-n="1">${opt(resp.map((r) => [r, r + 'ms']), c.warn.resp)}</select></div></div></div>
      <div class="cz-grp"><div class="t">Advanced functions</div>
        <div class="cz-lin"><label>Reference points monitoring</label><div class="v"><select disabled><option>Not used</option></select><span class="nota">não simulado</span></div></div>
        <div class="cz-lin"><label>Bank switching function</label><div class="v"><select data-k="adv.bank" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.adv.bank))}</select></div></div>
        ${c.adv.bank ? `<div class="cz-lin"><label>Bank switching method</label><div class="v"><select data-k="adv.bankMetodo">${opt([['single', 'Single input'], ['binary', 'Binary'], ['enc', 'Encoder input', true]], c.adv.bankMetodo)}</select>
          <label>Number of banks <select data-k="adv.bankN" data-n="1" style="min-width:50px">${opt(Array.from({ length: SZV.BANCOS_MAX[c.adv.bankMetodo] - 1 }, (_, i) => i + 2), c.adv.bankN)}</select></label></div></div>
          <div class="cz-lin"><label>Bank transition time</label><div class="v"><select data-k="adv.bankTrans" data-n="1">${opt(SZV.TRANS_BANCO.map((t) => [t, t + ' s']), c.adv.bankTrans)}</select></div></div>` : ''}
        <div class="cz-lin"><label>Muting</label><div class="v"><select disabled><option>Not used</option></select><span class="nota">não simulado</span></div></div>
        <div class="cz-lin"><label>Use second warning zone<br>(warning zone B)</label><div class="v"><select data-k="adv.warnB" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.adv.warnB))}</select></div></div>
        <div class="cz-lin"><label>Laser off input</label><div class="v"><select data-k="adv.laserOff" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.adv.laserOff))}</select></div></div>
        <div class="cz-lin"><label>MI Error Detecting Time</label><div class="v"><select data-k="adv.mi">${opt(['5 s', '2 h'], c.adv.mi)}</select></div></div></div>`;
    ligarCampos({
      'adv.bank': () => SZV.ajustarBancos(c), 'adv.bankN': () => SZV.ajustarBancos(c),
      'adv.bankMetodo': () => { c.adv.bankN = Math.min(c.adv.bankN, SZV.BANCOS_MAX[c.adv.bankMetodo]); SZV.ajustarBancos(c); },
      'prot.obj': () => clipZonas(), 'prot.modo': () => clipZonas(), 'warn.obj': () => clipZonas(),
      'adv.laserOff': (v) => { if (v && c.interlock) { c.interlock = 0; aviso('Laser off input cannot be used together with the interlock function (Manual).\nInterlock was set to "Automatic / Automatic".'); } },
      interlock: (v) => { if (v && c.adv.laserOff) { c.adv.laserOff = false; aviso('The interlock function (Manual) cannot be used together with the laser off input.\nLaser off input was set to "Not used".'); } if (!v) c.aux = c.aux.map((a) => (a === 'irr' ? 'none' : a)); },
    });
  }
  function clipZonas() {
    const c = cfg(); const rp = SZV.rmaxProt(c), ra = SZV.rmaxAviso(c);
    c.bancos.forEach((b) => { b.zonas.protA = b.zonas.protA.map((r) => Math.min(r, rp)); b.zonas.warnA = b.zonas.warnA.map((r) => Math.min(r, ra)); b.zonas.warnB = b.zonas.warnB.map((r) => Math.min(r, ra)); });
  }
  function pagOthers() {
    const c = cfg();
    const auxOpts = SZV.AUX_FUNCOES.map((a) => [a.id, a.nome, a.id === 'irr' && c.interlock === 0]);
    elMain.innerHTML = `
      <div class="cz-grp"><div class="t">State information output</div>
        <div class="cz-lin"><label>State information output</label><div class="v"><select data-k="stateInfo.en" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.stateInfo.en))}</select>
        ${c.stateInfo.en ? `<label>Pulse width <select data-k="stateInfo.pulso" data-n="1" style="min-width:70px">${opt(SZV.PULSOS.map((p) => [p, p + ' ms']), c.stateInfo.pulso)}</select></label>` : ''}</div></div></div>
      <div class="cz-grp"><div class="t">Auxiliary outputs</div>
        ${[0, 1, 2, 3].map((i) => `<div class="cz-lin"><label>AUX${i + 1}</label><div class="v"><select data-k="aux.${i}" style="min-width:260px" ${c.stateInfo.en && i < 2 ? 'disabled' : ''}>${c.stateInfo.en && i < 2 ? '<option>State information output</option>' : opt(auxOpts, c.aux[i])}</select></div></div>`).join('')}
        <div style="text-align:center;margin-top:6px"><button class="w" id="btFios">Wire color and assigned function</button></div></div>
      <div class="cz-grp"><div class="t">Display settings</div>
        <div class="cz-lin"><label>Power saving mode</label><div class="v"><select data-k="display.economia" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.display.economia))}</select></div></div>
        <div class="cz-lin"><label>Camera blur</label><div class="v"><select data-k="display.blur" data-b="1">${opt([['false', 'Not used'], ['true', 'Apply']], String(c.display.blur))}</select></div></div></div>
      <div class="cz-grp"><div class="t">Detection history</div>
        <div class="cz-lin"><label>Saving mode</label><div class="v"><select data-k="hist.modo" style="min-width:180px">${opt([['single', 'Single Frame/Photo'], ['multi', 'Multi-Frame/Video']], c.hist.modo)}</select>
          ${c.hist.modo === 'multi' ? `<select data-k="hist.ordem">${opt([['last', 'Last 10'], ['first', 'First 10']], c.hist.ordem)}</select>` : ''}</div></div>
        <div style="margin:8px 0 0 110px;font-size:10px;line-height:1.35"><b>Single Frame/Photo</b><br>Saves a single frame of the measurement status from the Monitor View, and when using a camera model, a photo at the moment of detection.<br>Latest 30 photos will be saved.<br>Saved photos are deleted after restarting SZ-V.<br><br><b>Multi-Frame/Video</b><br>Saves multiple frames of the measurement status from the Monitor View, and when using a camera model, a video from 2 seconds before to 2 seconds after the moment of detection.<br>10 videos will be saved. Saving order can be selected.<br>Saved videos are not deleted after restarting SZ-V.</div></div>`;
    ligarCampos();
    elMain.querySelector('#btFios').onclick = () => dialogoFios();
  }
  function dialogoFios() {
    const c = cfg();
    const lin = SZV.FIOS.map((f) => {
      const cor = f.cores.length > 1 ? `background:linear-gradient(90deg,${f.cores[0]} 60%,${f.cores[1]} 60%)` : `background:${f.cores[0]}`;
      let fun = f.fixo || (f.entrada ? SZV.funcaoEntrada(c, f.entrada) : (c.stateInfo.en && f.saida <= 2 ? `AUX output ${f.saida} (State information output ${f.saida})` : `AUX output ${f.saida}: ${(SZV.AUX_FUNCOES.find((a) => a.id === c.aux[f.saida - 1]) || {}).nome}`));
      if (f.entrada) fun = `Input${f.entrada}: ${fun}`;
      return `<tr><td><span style="display:inline-block;width:28px;height:10px;border:1px solid #555;${cor}"></span> ${esc(f.cor)}</td><td>${esc(fun)}</td></tr>`;
    }).join('');
    dlg({ titulo: 'Wire color and assigned function', largura: 470, html: `<table><tr><th>Wire color</th><th>Assigned function</th></tr>${lin}</table>` });
  }
  function pagCom() {
    const c = cfg(), cm = c.com, dis = cm.aplicar ? '' : 'disabled';
    const ipIn = (k) => cm[k].map((o, i) => `<input type="text" class="ip" data-ip="${k}.${i}" value="${o}" ${dis}>`).join(' . ');
    elMain.innerHTML = `
      <div class="cz-grp"><div class="t">Communication protocol</div>
        ${[['udp', 'Measurement distance data output (UDP)'], ['eip', 'EtherNet/IP'], ['pn', 'PROFINET']].map(([v, t]) => `<label style="display:block;margin:3px 0"><input type="radio" name="proto" value="${v}" ${cm.proto === v ? 'checked' : ''}> ${t}</label>`).join('')}
        <div class="nota">No simulador, só o EtherNet/IP conversa com o CLP (EDS oficial Keyence_2600_0101.eds). UDP e PROFINET ficam configuráveis, sem rede.</div></div>
      <div class="cz-grp"><div class="t">Options</div>
        <div class="cz-lin"><label>Endianness</label><div class="v"><select data-k="com.endian" ${cm.proto === 'udp' ? '' : 'disabled'}>${opt([['little', 'Little-endian'], ['big', 'Big-endian']], cm.endian)}</select> (UDP)</div></div>
        <div class="cz-lin"><label>Measured value stabilization filter</label><div class="v"><select data-k="com.filtro" data-b="1">${opt([['false', 'None'], ['true', 'Apply']], String(cm.filtro))}</select></div></div>
        <div class="cz-lin"><label>Diagnostics</label><div class="v"><button class="w" disabled>Advanced settings</button></div></div></div>
      <div class="cz-grp"><div class="t">Ethernet Setting</div>
        <label><input type="checkbox" data-k="com.aplicar" ${cm.aplicar ? 'checked' : ''}> Apply communication settings</label>
        <div class="cz-lin"><label>IP setting</label><div class="v"><select data-k="com.ipModo" ${dis}>${opt([['static', 'Static IP'], ['bootp', 'BOOTP/DHCP']], cm.ipModo)}</select></div></div>
        <div class="cz-lin"><label>IP address</label><div class="v">${ipIn('ip')} <button class="w" id="btCopiar" ${dis}>Copy</button></div></div>
        <div class="cz-lin"><label>Subnet mask</label><div class="v">${ipIn('mask')} <span class="nota">Copy from latest connection</span></div></div>
        <div class="cz-lin"><label>Default gateway</label><div class="v">${ipIn('gw')}</div></div>
        <div class="cz-lin"><label>Device name</label><div class="v"><textarea data-k="com.nome" ${dis} style="height:38px">${esc(cm.nome)}</textarea></div></div>
        <div class="nota" style="margin-top:6px">IP do SZ-V reservado pelo HUB na rede SIM-HUB: <b>${esc((getS() || {}).ipHub || '')}</b>. O IP transferido precisa ser este para o CLP achar o SZ-V.</div></div>`;
    elMain.querySelectorAll('input[name=proto]').forEach((r) => { r.onchange = () => { cm.proto = r.value; modificou(); render(); }; });
    elMain.querySelectorAll('[data-ip]').forEach((el) => {
      el.onchange = () => { const [k, i] = el.dataset.ip.split('.'); const v = Math.max(0, Math.min(255, parseInt(el.value, 10) || 0)); cm[k][+i] = v; el.value = v; modificou(); };
    });
    const bc = elMain.querySelector('#btCopiar');
    if (bc) bc.onclick = () => { const S = getS(); const ip = S && S.ipHub && S.ipHub !== '0.0.0.0' ? S.ipHub : '127.0.0.1'; cm.ip = ip.split('.').map(Number); cm.mask = [255, 255, 255, 0]; modificou(); render(); };
    ligarCampos();
  }

  // ---------------- Zona (8-5 passo 3)
  const FERR = [
    ['sel', 'Point selection'], ['addpt', 'Add points'], null, ['xall', 'Delete all'],
    ['seg', 'Set a line segment'], ['ret', 'Set a rectangle'], ['segx', 'Delete a line segment'], ['retx', 'Delete a rectangle'],
    ['poli', 'Add polygon'], ['circ', 'Set a circle'], ['polix', 'Delete polygon'], ['circx', 'Delete a circle'],
    ['livre', 'Freehand drawing'], ['setor', 'Set a sector'], ['livrex', 'Freehand deletion'], ['setorx', 'Delete a sector'],
    ['desfaz', 'Undo'], ['refaz', 'Redo'], ['num', 'Number input'], ['mao', 'Palm'],
  ];
  function pagZona() {
    const c = cfg(), z = st.zona;
    if (z.banco >= c.bancos.length) z.banco = 0;
    if (z.zona === 'warnB' && !c.adv.warnB) z.zona = 'protA';
    elMain.innerHTML = `<div class="cz-zona">
      <div class="cz-headsel"><div>Head1</div></div>
      <div class="cz-tb2">
        <button data-z="xml" title="Zone import/export">${ic('xml')}</button><span class="sep"></span>
        <button data-z="rtini" title="Start real-time ranging">${ic('rtini')}</button><button data-z="rtpausa" title="Pause real-time ranging">${ic('rtpausa')}</button><button data-z="rtfim" title="Finish real-time ranging">${ic('rtfim')}</button>
        <button data-z="fundo" title="Bottom hold">${ic('fundo')}</button><button data-z="fundox" title="Clear bottom hold">${ic('fundox')}</button><span class="sep"></span>
        <button data-z="zin" title="Zoom In">${ic('zin')}</button><button data-z="zout" title="Zoom Out">${ic('zout')}</button><button data-z="zall" title="Full display">${ic('zall')}</button><button data-z="regua" title="Ruler">${ic('regua')}</button><span class="sep"></span>
        <button data-z="rotesq" title="Left rotation">${ic('rotesq')}</button><button data-z="rotdir" title="Right rotation">${ic('rotdir')}</button>
        <input type="number" id="zRot" step="1" value="0" title="Rotation angle"> °<span class="sep"></span>
        <button data-z="sim">${ic('sim')}Simulation</button><button data-z="camera">${ic('cam')}Camera</button>
      </div>
      <div class="cz-canvas"><canvas id="zCan"></canvas></div>
      <div class="cz-direita">
        <div class="cab">Drawing Tools</div>
        <div class="bt" data-z="auto">${ic('auto')} Automatic</div><div class="bt off" title="Requer a folha de desenho dinâmico (não simulado)">${ic('auto')} Dynamic</div>
        <div class="cz-ferr">${FERR.map((f) => f ? `<button data-f="${f[0]}" title="${f[1]}" ${f[2] ? 'disabled' : ''} class="${z.ferramenta === f[0] ? 'sel' : ''}">${ic(f[0])}</button>` : '<span></span>').join('')}</div>
        <div class="cab">Edit zones</div>
        <div class="bt" data-z="lista">${ic('lista')} List all zones</div>
        <div class="cz-zl">${c.bancos.map((b, i) => `<div class="banco ${i === z.banco ? 'ed' : ''}" data-banco="${i}"><span data-olho="${i}">${ic('olho')}</span>Bank${i}${i === z.banco ? '[Editing]' : ''}</div>${i === z.banco ? SZV.zonasUsadas(c).map((k) => `<div class="z ${k === z.zona ? 'sel' : ''}" data-zona="${k}"><span>${ZONA_NOME[k]}</span><span class="sw" style="background:${CORES[k].fill};border-color:${CORES[k].line}"></span></div>`).join('') : ''}`).join('')}</div>
        <div style="flex:1"></div><div class="bt" data-z="ocultar" style="justify-content:center">Hide all banks</div>
      </div>
      <div class="cz-props"><div><b>[Mouse position]</b><span id="zMouse">X: 0 mm  Y: 0 mm</span></div><div style="flex:1"><b>[Figure information]</b><span id="zInfo"></span></div></div>
    </div>`;
    const cv = elMain.querySelector('#zCan');
    configurarCanvasZona(cv);
    elMain.querySelector('.cz-ferr').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b || b.disabled) return; const f = b.dataset.f;
      if (f === 'desfaz') return acaoZona('desfazer'); if (f === 'refaz') return acaoZona('refazer'); if (f === 'xall') return acaoZona('xall'); if (f === 'num') return entradaNumerica();
      z.ferramenta = f; z.temp = null; z.ptSel = null; elMain.querySelectorAll('.cz-ferr button').forEach((x) => x.classList.toggle('sel', x.dataset.f === f)); infoFigura(); desenharZonaCanvas(); };
    elMain.querySelector('.cz-direita').addEventListener('click', (e) => {
      const ol = e.target.closest('[data-olho]'); if (ol) { const i = +ol.dataset.olho; if (i !== z.banco) { z.ocultos.has(i) ? z.ocultos.delete(i) : z.ocultos.add(i); desenharZonaCanvas(); } return; }
      const bb = e.target.closest('[data-banco]'); if (bb) { z.banco = +bb.dataset.banco; z.desfazer = []; z.refazer = []; render(); return; }
      const zz = e.target.closest('[data-zona]'); if (zz) { z.zona = zz.dataset.zona; render(); return; }
      const a = e.target.closest('[data-z]'); if (a) acaoZona(a.dataset.z);
    });
    elMain.querySelector('.cz-tb2').addEventListener('click', (e) => { const a = e.target.closest('[data-z]'); if (a && !a.disabled) acaoZona(a.dataset.z); });
    const r = elMain.querySelector('#zRot'); r.value = z.view ? z.view.rot : 0; r.onchange = () => { z.view.rot = Number(r.value) || 0; desenharZonaCanvas(); };
  }
  function perfilAtual() { return cfg().bancos[st.zona.banco].zonas[st.zona.zona]; }
  function rmaxAtual() { return st.zona.zona === 'protA' ? SZV.rmaxProt(cfg()) : SZV.rmaxAviso(cfg()); }
  function aplicar(novo) {
    const z = st.zona, b = cfg().bancos[z.banco];
    z.desfazer.push({ banco: z.banco, zona: z.zona, perfil: b.zonas[z.zona].slice() }); if (z.desfazer.length > 60) z.desfazer.shift(); z.refazer = [];
    b.zonas[z.zona] = novo; modificou(); desenharZonaCanvas(); renderSubSoft();
    if (z.sim) cmd({ c: 'pc', op: 'simulacao', perfil: b.zonas.protA });
  }
  function renderSubSoft() { elSub.querySelectorAll('[data-s]').forEach((b) => { const id = b.dataset.s; b.classList.toggle('off', id !== st.sub && !liberado(id)); }); }
  async function acaoZona(a) {
    const z = st.zona, v = z.view;
    switch (a) {
      case 'zin': v.esc *= 1.25; break;
      case 'zout': v.esc /= 1.25; break;
      case 'zall': ajustarVista(true); break;
      case 'rotesq': v.rot = (v.rot + 45) % 360; break;
      case 'rotdir': v.rot = (v.rot - 45 + 360) % 360; break;
      case 'rtini': z.rt = true; z.rtPausa = false; break;
      case 'rtpausa': z.rtPausa = !z.rtPausa; z.rtCongelado = getS().d.slice(); break;
      case 'rtfim': z.rt = false; z.fundoHold = null; break;
      case 'fundo': if (!z.rt) return aviso('This is available only when the real time ranging display is being executed.'); z.fundoHold = getS().d.slice(); z.fundoAtivo = true; break;
      case 'fundox': z.fundoHold = null; z.fundoAtivo = false; break;
      case 'regua': z.ferramenta = 'regua'; z.temp = null; break;
      case 'xall': aplicar(SZV.zonaVazia()); return;
      case 'desfazer': { const u = z.desfazer.pop(); if (!u) return; const b = cfg().bancos[u.banco]; z.refazer.push({ banco: u.banco, zona: u.zona, perfil: b.zonas[u.zona].slice() }); b.zonas[u.zona] = u.perfil; modificou(); break; }
      case 'refazer': { const u = z.refazer.pop(); if (!u) return; const b = cfg().bancos[u.banco]; z.desfazer.push({ banco: u.banco, zona: u.zona, perfil: b.zonas[u.zona].slice() }); b.zonas[u.zona] = u.perfil; modificou(); break; }
      case 'copiarZona': z.clip = perfilAtual().slice(); return;
      case 'colarZona': if (z.clip) aplicar(z.clip.map((r) => Math.min(r, rmaxAtual()))); return;
      case 'colarInv': if (z.clip) aplicar(z.clip.slice().reverse().map((r) => Math.min(r, rmaxAtual()))); return;
      case 'xml': return xmlDialogo();
      case 'auto': return desenhoAutomatico();
      case 'sim': return z.sim ? pararSimulacao() : iniciarSimulacao();
      case 'camera': return dialogoCamera();
      case 'lista': return listaZonas();
      case 'ocultar': cfg().bancos.forEach((_, i) => { if (i !== z.banco) z.ocultos.add(i); }); break;
      default: return;
    }
    desenharZonaCanvas();
  }
  function ajustarVista(tudo) {
    const z = st.zona, cv = elMain.querySelector('#zCan'); if (!cv) return;
    const w = cv.clientWidth || 600, h = cv.clientHeight || 400;
    const r = tudo ? Math.max(2000, ...SZV.zonasUsadas(cfg()).map((k) => Math.max(...perfilAtual().map(() => 0), ...cfg().bancos[z.banco].zonas[k]))) * 1.15 : 5000;
    z.view = { cx: w / 2, cy: h * 0.72, esc: Math.min((w / 2) / r, (h * 0.68) / r), rot: z.view ? z.view.rot : 0 };
  }
  function configurarCanvasZona(cv) {
    const z = st.zona;
    const ro = new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; if (!z.view) ajustarVista(false); desenharZonaCanvas(); });
    ro.observe(cv);
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const mm = (e) => { const [x, y] = pos(e); const T = transf(z.view); return T.inv(x, y).map(Math.round); };
    let arrastando = false;
    cv.addEventListener('pointerdown', (e) => {
      if (st.dlgAberto) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      const p = mm(e), f = z.ferramenta;
      arrastando = true;
      if (f === 'mao') { z.pan = { x: e.clientX, y: e.clientY, cx: z.view.cx, cy: z.view.cy }; return; }
      if (f === 'sel' || f === 'addpt') {                 // edição por ponto: arrasta uma quina; "Add points" cria uma no contorno
        const alvo = pontoSobMouse(pos(e), f === 'addpt');
        z.ptSel = alvo ? alvo.vs[alvo.k].p.slice() : null;
        z.temp = alvo ? { f: 'sel', vs: alvo.vs, k: alvo.k, base: perfilAtual().slice(), prev: null, moveu: false } : null;
        desenharZonaCanvas(); return;
      }
      if (f === 'ret' || f === 'retx' || f === 'circ' || f === 'circx' || f === 'regua') { z.temp = { f, p1: p, p2: p }; return; }
      if (f === 'livre' || f === 'livrex') { z.temp = { f, pts: [p] }; return; }
      if (f === 'seg' || f === 'segx') { if (!z.temp) z.temp = { f, p1: p, p2: p }; else { const t = z.temp; z.temp = null; aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.segmento(t.p1, p), f === 'seg' ? 'add' : 'del', rmaxAtual())); } return; }
      if (f === 'poli' || f === 'polix') { if (!z.temp) z.temp = { f, pts: [p, p] }; else z.temp.pts.splice(z.temp.pts.length - 1, 0, p); return; }
      if (f === 'setor' || f === 'setorx') {
        if (!z.temp) z.temp = { f, p1: p, p2: p, fase: 1 };
        else if (z.temp.fase === 1) { z.temp.p2 = p; z.temp.fase = 2; z.temp.ang = 30; }
        else { const t = z.temp; z.temp = null; aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.setor(t.p1, t.p2, t.ang), f === 'setor' ? 'add' : 'del', rmaxAtual())); }
      }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = mm(e); z.mouse = p;
      const em = elMain.querySelector('#zMouse'); if (em) em.textContent = `X: ${p[0]} mm   Y: ${p[1]} mm`;
      const t = z.temp;
      if (z.pan && arrastando) { z.view.cx = z.pan.cx + e.clientX - z.pan.x; z.view.cy = z.pan.cy + e.clientY - z.pan.y; desenharZonaCanvas(); return; }
      if (!t && (z.ferramenta === 'sel' || z.ferramenta === 'addpt')) { const a = pontoSobMouse(pos(e), z.ferramenta === 'addpt'); cv.style.cursor = a ? (a.novo ? 'copy' : 'move') : ''; return; }
      if (!t) { cv.style.cursor = ''; return; }
      if (t.f === 'sel') { if (arrastando) { t.prev = SZV.editarPonto(t.base, t.vs, t.k, p, rmaxAtual()); t.moveu = true; z.ptSel = p.slice(); infoFigura(); desenharZonaCanvas(); } return; }
      if (t.p2 && (arrastando || t.f === 'seg' || t.f === 'segx') && t.fase !== 2) t.p2 = p;
      if (t.fase === 2) { const a0 = Math.atan2(t.p2[1] - t.p1[1], t.p2[0] - t.p1[0]), a1 = Math.atan2(p[1] - t.p1[1], p[0] - t.p1[0]); let d = (a1 - a0) * 180 / Math.PI; while (d < 0) d += 360; t.ang = Math.min(359, d); }
      if (t.pts && (t.f === 'livre' || t.f === 'livrex') && arrastando) t.pts.push(p);
      if (t.pts && (t.f === 'poli' || t.f === 'polix')) t.pts[t.pts.length - 1] = p;
      infoFigura(); desenharZonaCanvas();
    });
    cv.addEventListener('pointerup', () => {
      arrastando = false; z.pan = null;
      const t = z.temp; if (!t) return;
      if (t.f === 'sel') { z.temp = null; if (t.moveu && t.prev) aplicar(t.prev); else desenharZonaCanvas(); infoFigura(); return; }
      const op = /x$/.test(t.f) ? 'del' : 'add';
      if (t.f === 'ret' || t.f === 'retx') { z.temp = null; if (Math.abs(t.p1[0] - t.p2[0]) > 5 && Math.abs(t.p1[1] - t.p2[1]) > 5) aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.retangulo(t.p1, t.p2), op, rmaxAtual())); else desenharZonaCanvas(); }
      else if (t.f === 'circ' || t.f === 'circx') { z.temp = null; const r = Math.hypot(t.p2[0] - t.p1[0], t.p2[1] - t.p1[1]); if (r > 5) aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.circulo(t.p1, r), op, rmaxAtual())); }
      else if (t.f === 'livre' || t.f === 'livrex') { z.temp = null; if (t.pts.length > 3) aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.poligono(t.pts), op, rmaxAtual())); }
    });
    cv.addEventListener('dblclick', () => {
      const t = z.temp; if (!t || !(t.f === 'poli' || t.f === 'polix')) return;
      z.temp = null; const pts = t.pts.slice(0, -1); if (pts.length >= 3) aplicar(SZV.aplicarFigura(perfilAtual(), SZV.fig.poligono(pts), t.f === 'poli' ? 'add' : 'del', rmaxAtual()));
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pos(e); const k = e.deltaY < 0 ? 1.15 : 1 / 1.15; z.view.cx = x - (x - z.view.cx) * k; z.view.cy = y - (y - z.view.cy) * k; z.view.esc *= k; desenharZonaCanvas(); }, { passive: false });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && z.temp) { z.temp = null; desenharZonaCanvas(); } });
    window.addEventListener('keydown', (e) => {          // Delete: apaga o ponto selecionado (liga os vizinhos em linha reta)
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || !z.ptSel || z.temp || st.dlgAberto || !cv.isConnected) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
      if (z.ferramenta !== 'sel' && z.ferramenta !== 'addpt') return;
      const vs = SZV.verticesIdx(perfilAtual()); let k = -1, dm = 150;
      vs.forEach((v, i) => { const d = Math.hypot(v.p[0] - z.ptSel[0], v.p[1] - z.ptSel[1]); if (d < dm) { dm = d; k = i; } });
      if (k < 0) return;
      const novo = SZV.editarPonto(perfilAtual(), vs, k, null, rmaxAtual());
      z.ptSel = null; e.preventDefault();
      if (novo.some((r, i) => r !== perfilAtual()[i])) aplicar(novo); else desenharZonaCanvas();
    });
    // ponto azul sob o mouse (até 10 px); com "Add points", também um ponto novo sobre o contorno
    function pontoSobMouse([mx, my], criar) {
      const T = transf(z.view), perfil = perfilAtual(), vs = SZV.verticesIdx(perfil);
      let k = -1, dm = 10;
      vs.forEach((v, i) => { const [x, y] = T.p(v.p[0], v.p[1]), d = Math.hypot(x - mx, y - my); if (d < dm) { dm = d; k = i; } });
      if (k >= 0) return { vs, k, novo: false };
      if (!criar) return null;
      const [px, py] = T.inv(mx, my), i = SZV.indiceDoPonto(px, py), r = perfil[i];
      if (!(r > 0) || Math.abs(Math.hypot(px, py) - r) * T.esc > 10) return null;
      const v = { i, p: [r * SZV.COS[i], r * SZV.SEN[i]] };
      let pos2 = vs.findIndex((u) => u.i > i); if (pos2 < 0) pos2 = vs.length;
      const lista = vs.slice(); lista.splice(pos2, 0, v);
      return { vs: lista, k: pos2, novo: true };
    }
  }
  function infoFigura() {
    const t = st.zona.temp, el = elMain.querySelector('#zInfo'); if (!el) return;
    if (t && t.f === 'sel') { const q = st.zona.ptSel || [0, 0]; el.textContent = `Point  X: ${Math.round(q[0])} mm   Y: ${Math.round(q[1])} mm`; return; }
    if (!t) { const f = st.zona.ferramenta; el.textContent = (f === 'sel' || f === 'addpt') && st.zona.ptSel ? 'Point selected: drag to move, Delete to remove.' : f === 'sel' ? 'Point selection: drag a blue point to resize the zone.' : f === 'addpt' ? 'Add points: click on the zone outline and drag.' : ''; return; }
    if (t.p1 && t.p2) { const dx = t.p2[0] - t.p1[0], dy = t.p2[1] - t.p1[1]; el.textContent = t.f.startsWith('circ') ? `Radius: ${Math.round(Math.hypot(dx, dy))} mm` : t.f === 'regua' ? `Distance: ${Math.round(Math.hypot(dx, dy))} mm` : t.fase === 2 ? `Internal angle: ${Math.round(t.ang)}°` : `W: ${Math.abs(dx)} mm  H: ${Math.abs(dy)} mm  Angle: ${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1)}°`; }
    else if (t.pts) el.textContent = `Points: ${t.pts.length}`;
  }
  function desenharZonaCanvas() {
    const cv = elMain.querySelector('#zCan'); if (!cv || !st.zona.view) return;
    const ctx = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight, z = st.zona, c = cfg();
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const T = transf(z.view);
    desenharFundo(ctx, T, w, h, { grade: 1000, rmax: rmaxAtual(), rotulos: true });
    c.bancos.forEach((b, i) => {
      if (i === z.banco || z.ocultos.has(i)) return;
      ctx.globalAlpha = 0.35; for (const k of SZV.zonasUsadas(c)) desenharZona(ctx, T, b.zonas[k], CORES[k], { espessura: 1 }); ctx.globalAlpha = 1;
    });
    const b = c.bancos[z.banco];
    for (const k of SZV.zonasUsadas(c)) if (k !== z.zona) desenharZona(ctx, T, b.zonas[k], CORES[k], { espessura: 1.2 });
    desenharZona(ctx, T, b.zonas[z.zona], CORES[z.zona], { pontosUsuario: true, espessura: 2 });
    const S = getS();
    if (z.rt && S && S.d) desenharPontos(ctx, T, z.rtPausa ? z.rtCongelado : S.d, { cor: '#1f4fff', raio: 1.3 });
    if (z.fundoHold && S) { for (let i = 0; i < S.d.length; i++) { const v = S.d[i]; if (v > 0 && (z.fundoHold[i] === 0 || v < z.fundoHold[i])) z.fundoHold[i] = v; } ctx.strokeStyle = '#18a018'; ctx.lineWidth = 1.5; ctx.beginPath(); z.fundoHold.forEach((r, i) => { if (!r) return; const [x, y] = T.p(r * SZV.COS[i], r * SZV.SEN[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    desenharScanner(ctx, T, 9);
    // figura em construção
    const t = z.temp;
    if (t) {
      ctx.strokeStyle = /x$/.test(t.f) ? '#e01818' : '#1d4fd8'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]); ctx.beginPath();
      if (t.f === 'sel') { if (t.prev) SZV.contorno(t.prev).forEach((q, i) => { const [x, y] = T.p(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); }
      else if (t.f.startsWith('ret')) { const [a, b2] = T.p(...t.p1), [c2, d] = T.p(...t.p2); ctx.rect(Math.min(a, c2), Math.min(b2, d), Math.abs(c2 - a), Math.abs(d - b2)); }
      else if (t.f.startsWith('circ')) { const [a, b2] = T.p(...t.p1); ctx.arc(a, b2, Math.hypot(t.p2[0] - t.p1[0], t.p2[1] - t.p1[1]) * T.esc, 0, 7); }
      else if (t.f.startsWith('seg')) { const [o1, o2] = T.p(0, 0), [a, b2] = T.p(...t.p1), [c2, d] = T.p(...t.p2); ctx.moveTo(o1, o2); ctx.lineTo(a, b2); ctx.lineTo(c2, d); ctx.closePath(); }
      else if (t.f === 'regua') { const [a, b2] = T.p(...t.p1), [c2, d] = T.p(...t.p2); ctx.moveTo(a, b2); ctx.lineTo(c2, d); }
      else if (t.f.startsWith('setor')) { const pts = t.fase === 2 ? SZV.fig.setor(t.p1, t.p2, t.ang).pts : [t.p1, t.p2]; pts.forEach((p, i) => { const [x, y] = T.p(...p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (t.fase === 2) ctx.closePath(); }
      else if (t.pts) t.pts.forEach((p, i) => { const [x, y] = T.p(...p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (z.ptSel && (z.ferramenta === 'sel' || z.ferramenta === 'addpt')) {     // ponto selecionado: anel vermelho
      const [x, y] = T.p(z.ptSel[0], z.ptSel[1]); ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke();
    }
    if (z.sim) { const S2 = getS(); ctx.fillStyle = S2 && S2.pc.simDet ? 'rgba(220,30,30,.9)' : 'rgba(30,160,60,.9)'; ctx.fillRect(8, 8, 150, 20); ctx.fillStyle = '#fff'; ctx.font = '11px Segoe UI'; ctx.fillText(`Simulation: ${S2 && S2.pc.simDet ? 'Detecting' : 'Not detecting'}`, 14, 22); }
  }
  async function desenhoAutomatico() {
    if (!conexaoOk()) return;
    const r = await dlg({ titulo: 'Automatic drawing/automatic trimming', largura: 360, html: `<label><input type="radio" name="ad" value="draw" checked> Automatic drawing</label><br><label><input type="radio" name="ad" value="trim"> Automatic trimming</label>
      <div class="grid2" style="margin-top:10px"><span>Space</span><span><input type="number" id="adE" min="0" max="500" value="100" style="width:60px"> mm (0 to 500) <button class="w" id="adD">Default</button></span><span>Smoothing</span><input type="checkbox" id="adS"></div>
      <div class="nota" style="margin-top:8px;color:#b00">The zone drawn with automatic drawing is just an informative zone. Confirm that it is as you intended.</div>`,
      botoes: [['Start', (v) => ({ m: v.querySelector('input[name=ad]:checked').value, e: Number(v.querySelector('#adE').value) || 0, s: v.querySelector('#adS').checked })], ['Cancel', null]],
      aoAbrir: (v) => { v.querySelector('#adD').onclick = () => { v.querySelector('#adE').value = 100; }; } });
    if (!r) return;
    if (r.m === 'trim' && !SZV.temZona(perfilAtual())) return erroDlg('The automatic trimming function cannot be executed if a zone was not set in advance.');
    const d = getS().d, rmax = rmaxAtual(), atual = perfilAtual();
    let novo = new Array(SZV.N);
    for (let i = 0; i < SZV.N; i++) { const lim = d[i] > 0 ? Math.max(0, d[i] - r.e) : rmax; novo[i] = r.m === 'draw' ? Math.min(lim, rmax) : Math.min(atual[i], lim); }
    if (r.s) { const k = 6; novo = novo.map((_, i) => { let m = Infinity; for (let j = -k; j <= k; j++) { const v = novo[Math.max(0, Math.min(SZV.N - 1, i + j))]; if (v < m) m = v; } return m; }); }
    const ok = await dlg({ titulo: r.m === 'draw' ? 'Automatic drawing' : 'Executing automatic trimming', html: 'The zone was drawn from the measured distance (bottom hold).<br>Click [Finish] to fix the zone.', botoes: [['Finish', true], ['Cancel', false]] });
    if (ok) aplicar(novo.map(Math.round));
  }
  async function iniciarSimulacao() {
    if (!conexaoOk()) return;
    if (st.zona.zona !== 'protA') return aviso('Simulation mode checks the protection zone being edited. Select Prot. A.');
    st.zona.sim = true; await cmd({ c: 'pc', op: 'simulacao', perfil: perfilAtual() });
    desenharZonaCanvas();
  }
  async function pararSimulacao() { st.zona.sim = false; await cmd({ c: 'pc', op: 'simulacao', perfil: null }); desenharZonaCanvas(); }
  function dialogoCamera() {
    let ocultar = false, espelho = false, t;
    dlg({ titulo: 'Camera', largura: 700, html: `<canvas id="dcC" width="640" height="300" style="width:640px;height:300px;background:#222"></canvas>
      <div style="display:flex;gap:8px;margin-top:6px"><button class="w" id="dcM">Mirror</button><button class="w" id="dcZ">Show/Hide zone</button></div>`, botoes: [['Close', true]],
      aoAbrir: (v) => { const cv = v.querySelector('#dcC'), ctx = cv.getContext('2d');
        v.querySelector('#dcM').onclick = () => { espelho = !espelho; }; v.querySelector('#dcZ').onclick = () => { ocultar = !ocultar; };
        const loop = () => { if (!cv.isConnected) return; const img = camera && camera({ lado: 'Center', espelho, w: 640, h: 300, pontos: true, zonas: !ocultar, perfilZona: perfilAtual() }); if (img) ctx.drawImage(img, 0, 0, 640, 300); t = requestAnimationFrame(loop); }; loop(); } }).then(() => cancelAnimationFrame(t));
  }
  function listaZonas() {
    const c = cfg();
    dlg({ titulo: 'List all zones', largura: 520, html: `<div style="max-height:380px;overflow:auto">${c.bancos.map((b, i) => `<div style="display:grid;grid-template-columns:60px 1fr;align-items:center;border-bottom:1px solid #ccc"><b>Bank${i}</b><div><canvas data-b="${i}" width="260" height="130" style="border:1px solid #bbb"></canvas><br><textarea data-nota="${i}" maxlength="100" style="width:260px;height:30px">${esc(b.nota)}</textarea></div></div>`).join('')}</div>`,
      botoes: [['Close', true]],
      aoAbrir: (v) => {
        v.querySelectorAll('canvas').forEach((cv) => { const k = +cv.dataset.b, ctx = cv.getContext('2d'); const rm = Math.max(1500, ...SZV.zonasUsadas(c).map((z) => Math.max(...c.bancos[k].zonas[z]))); const T = transf({ cx: 130, cy: 120, esc: Math.min(125 / rm, 110 / rm) }); desenharFundo(ctx, T, 260, 130, { grade: 1000 }); for (const z of SZV.zonasUsadas(c)) desenharZona(ctx, T, c.bancos[k].zonas[z], CORES[z]); if (!SZV.temZona(c.bancos[k].zonas.protA)) { ctx.fillStyle = '#e44'; ctx.fillRect(95, 55, 70, 16); ctx.fillStyle = '#fff'; ctx.font = '10px Arial'; ctx.fillText('No Zone', 110, 67); } });
        v.querySelectorAll('[data-nota]').forEach((t) => { t.oninput = () => { c.bancos[+t.dataset.nota].nota = t.value; modificou(); }; });
      } });
  }
  async function entradaNumerica() {
    const r = await dlg({ titulo: 'Number input', largura: 400, html: `<div class="grid2"><span>Figure</span><select id="niF"><option value="ret">Rectangle</option><option value="seg">Line segment</option><option value="circ">Circle</option><option value="poli">Polygon</option></select>
      <span>Coordinates (mm)</span><textarea id="niP" style="width:240px;height:70px">-1500, 0\n1500, 1600</textarea></div><div class="nota" style="margin-top:6px">Rectangle/line: 2 points "x, y". Circle: center + radius ("x, y, r"). Polygon: one point per line.</div>`,
      botoes: [['Add', (v) => ({ op: 'add', f: v.querySelector('#niF').value, t: v.querySelector('#niP').value })], ['Delete', (v) => ({ op: 'del', f: v.querySelector('#niF').value, t: v.querySelector('#niP').value })], ['Cancel', null]] });
    if (!r) return;
    const nums = r.t.split(/\n/).map((l) => l.split(/[,;\s]+/).filter(Boolean).map(Number)).filter((l) => l.length && l.every(isFinite));
    let f = null;
    if (r.f === 'ret' && nums.length >= 2) f = SZV.fig.retangulo(nums[0], nums[1]);
    if (r.f === 'seg' && nums.length >= 2) f = SZV.fig.segmento(nums[0], nums[1]);
    if (r.f === 'circ' && nums[0] && nums[0].length >= 3) f = SZV.fig.circulo([nums[0][0], nums[0][1]], nums[0][2]);
    if (r.f === 'poli' && nums.length >= 3) f = SZV.fig.poligono(nums.map((n) => [n[0], n[1]]));
    if (!f) return erroDlg('The entered value is incorrect.');
    aplicar(SZV.aplicarFigura(perfilAtual(), f, r.op, rmaxAtual()));
  }

  // ---------------- Monitoring (8-7)
  function renderMonitoring() {
    elSub.style.display = 'none';
    elMain.innerHTML = `<div class="cz-mon">
      <div class="cz-msub" id="mSub"></div>
      <div class="cz-mmain">
        <div class="cz-mheads"><div class="sel">Head1</div><div class="dis">Head2</div><div class="dis">Head3</div></div>
        <div class="cz-cams"><canvas id="mCamE" width="480" height="270"></canvas><canvas id="mCamD" width="480" height="270"></canvas></div>
        <div class="cz-mview"><canvas id="mMon"></canvas></div>
        <div class="cz-mbar"><button id="mHide">${st.mon.ocultaZona ? 'Show zone' : 'Hide zone'}</button><button id="mAll">View all</button></div>
      </div>${st.mon.io ? '<div class="cz-io" id="mIO"></div>' : ''}</div>`;
    elMain.querySelector('#mHide').onclick = () => { st.mon.ocultaZona = !st.mon.ocultaZona; render(); };
    elMain.querySelector('#mAll').onclick = () => { st.mon.zoom = null; };
    atualizarMonitoring();
  }
  function atualizarMonitoring() {
    const S = getS(); if (!S) return;
    const sub = elMain.querySelector('#mSub'); if (!sub) return;
    const c = cfg(), d = S.display;
    const estado = d.cor === 'black' ? 'PC CONNECTION' : S.erro ? 'ERROR STATE' : S.esperaBanco ? 'WAITING FOR BANK INPUT' : S.laserOff ? 'LASER OFF INPUT STATE' : S.fase === 'auxtest' ? 'AUX OUTPUT TEST' : d.linhas && /History Saving/.test(d.linhas.join(' ')) ? 'HISTORY SAVING' : 'NORMAL OPERATION';
    const cls = S.erro ? 'red' : d.cor === 'black' ? 'blk' : '';
    const errTxt = S.erro ? `${S.erro}: ${ERR[S.erro].nome}` : S.alerta ? `${S.alerta}: ${ERR[S.alerta].nome}` : '';
    const zl = (n, det, usado = true) => `<div class="zl"><span>${n}</span><span class="${!usado ? 'gy' : det ? 'off' : 'on'}">${!usado ? '-' : det ? 'OFF' : 'ON'}</span></div>`;
    sub.innerHTML = `<div class="cz-estado ${cls}">${estado.replace(/ (?=\S+$)/, '<br>')}</div><div class="err">${esc(errTxt)}</div>
      <div class="tt">OSSD 1/2</div><div class="led ${S.ossd ? 'on' : 'off'}">${S.ossd ? 'ON' : 'OFF'}</div>
      <div class="led ${S.interlock ? 'ylw' : 'gy'}">Interlock</div>
      <div class="zl" style="padding:2px 6px"><span>Reset-ready</span><span class="${S.resetReady ? (Math.floor(Date.now() / 400) % 2 ? 'ylw' : 'on') : 'gy'}" style="min-width:14px">&nbsp;</span></div>
      <div class="zl" style="margin-top:8px"><span>Bank</span><span style="background:#fff;color:#000">${S.esperaBanco ? '-' : S.banco}</span></div>
      <div style="margin-top:6px">Encoder velocity</div><div class="zl"><span>Ch1</span><span style="background:#fff;color:#000">0.0</span></div><div class="zl"><span>Ch2</span><span style="background:#fff;color:#000">0.0</span></div>
      <div class="grp">Head1${zl('Prot. zone A', S.protDet)}${zl('Warn. zone A', S.wADet)}${zl('Warn. zone B', S.wBDet, c.adv.warnB)}</div>
      <div class="grp ap">Head2${zl('Prot. zone A', 0, false)}${zl('Warn. zone A', 0, false)}${zl('Warn. zone B', 0, false)}</div>
      <div class="grp ap">Head3${zl('Prot. zone A', 0, false)}${zl('Warn. zone A', 0, false)}${zl('Warn. zone B', 0, false)}</div>`;
    // câmeras esquerda/direita (no máximo 4 quadros por segundo, para não pesar em PC de sala de aula)
    const agoraCam = performance.now(), camNova = !st.mon.tCam || agoraCam - st.mon.tCam > 250 || !elMain.querySelector('#mCamE').dataset.ok;
    if (camNova) st.mon.tCam = agoraCam;
    for (const [id, lado] of camNova ? [['#mCamE', 'Left'], ['#mCamD', 'Right']] : []) {
      const cv = elMain.querySelector(id); if (!cv) continue;
      const img = camera && camera({ lado, espelho: false, w: 480, h: 270, pontos: true, zonas: !st.mon.ocultaZona, perfilZona: c.bancos[S.banco] ? c.bancos[S.banco].zonas.protA : null });
      if (img) { cv.getContext('2d').drawImage(img, 0, 0, 480, 270); cv.dataset.ok = '1'; }
    }
    const mv = elMain.querySelector('#mMon');
    if (mv) {
      const w = mv.clientWidth, h = mv.clientHeight; if (!w || !h) return;
      if (mv.width !== Math.round(w * devicePixelRatio)) { mv.width = w * devicePixelRatio; mv.height = h * devicePixelRatio; }
      const ctx = mv.getContext('2d'); ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      const b = c.bancos[S.banco] || c.bancos[0];
      const rm = Math.max(1500, ...SZV.zonasUsadas(c).map((k) => Math.max(...b.zonas[k]))) * 1.12;
      const T = transf({ cx: w / 2, cy: h - 14, esc: Math.min((w / 2) / rm, (h - 24) / rm) });
      desenharFundo(ctx, T, w, h, { grade: 1000, rotulos: true });
      if (!st.mon.ocultaZona) { desenharZona(ctx, T, b.zonas.warnA, CORES.warnA); if (c.adv.warnB) desenharZona(ctx, T, b.zonas.warnB, CORES.warnB); desenharZona(ctx, T, b.zonas.protA, CORES.protA); }
      desenharPontos(ctx, T, S.d, { cor: '#1f4fff', raio: 1.2, perfilProt: b.zonas.protA });
      desenharScanner(ctx, T, 9);
    }
    const io = elMain.querySelector('#mIO'); if (io) renderIO(io, S);
  }
  function renderIO(io, S) {
    const c = cfg();
    const lin = (f, txt, on) => { const cor = f.cores.length > 1 ? `background:linear-gradient(90deg,${f.cores[0]} 60%,${f.cores[1]} 60%)` : `background:${f.cores[0]}`; return `<div class="ln"><span class="cor" style="${cor}"></span><span><b>${txt[0]}</b><br>${esc(txt[1])}</span><span class="st ${on ? 'on' : ''}">${on ? 'ON' : 'OFF'}</span></div>`; };
    const ins = SZV.FIOS.filter((f) => f.entrada).map((f) => lin(f, [`Input ${f.entrada}:`, SZV.funcaoEntrada(c, f.entrada)], S.entradas[f.entrada]));
    const outs = SZV.FIOS.filter((f) => f.saida).sort((a, b) => a.saida - b.saida).map((f) => lin(f, [`AUX output ${f.saida}:`, c.stateInfo.en && f.saida <= 2 ? 'State information' : (SZV.AUX_FUNCOES.find((a) => a.id === c.aux[f.saida - 1]) || {}).nome], S.aux[f.saida - 1]));
    io.innerHTML = `<div class="cab">Input</div>${ins.join('')}<div class="cab">Output</div>${outs.join('')}<div style="flex:1"></div><div style="display:flex;justify-content:space-between;padding:4px"><button class="w" id="ioF">Close</button><button class="w" id="ioT">AUX output test</button></div>`;
    io.querySelector('#ioF').onclick = () => { st.mon.io = false; render(); };
    io.querySelector('#ioT').onclick = () => testeAux();
  }
  async function testeAux() {
    if (!getS().pc.logado && !(await login())) return;
    const c = cfg(); const sai = [false, false, false, false];
    await dlg({ titulo: 'AUX output test', largura: 340, html: `${[0, 1, 2, 3].map((i) => `<div style="display:grid;grid-template-columns:1fr 50px 50px;gap:4px;align-items:center;border-bottom:1px solid #ddd;padding:3px 0"><span><b>AUX output ${i + 1}:</b><br>${esc((SZV.AUX_FUNCOES.find((a) => a.id === c.aux[i]) || {}).nome)}</span><button class="w" data-on="${i}">ON</button><button class="w" data-off="${i}">OFF</button></div>`).join('')}
      <div style="margin-top:8px;display:flex;gap:6px;justify-content:center"><button class="w" id="atT">Output for test</button></div><div class="nota" style="margin-top:6px">OSSD turns OFF during the AUX output test.</div>`,
      botoes: [['Finish test', true]],
      aoAbrir: (v) => {
        const pinta = () => { v.querySelectorAll('[data-on]').forEach((b) => { b.style.fontWeight = sai[+b.dataset.on] ? 700 : 400; b.style.background = sai[+b.dataset.on] ? '#bfe6ff' : ''; }); v.querySelectorAll('[data-off]').forEach((b) => { b.style.background = !sai[+b.dataset.off] ? '#bfe6ff' : ''; }); };
        v.querySelectorAll('[data-on]').forEach((b) => { b.onclick = () => { sai[+b.dataset.on] = true; pinta(); }; });
        v.querySelectorAll('[data-off]').forEach((b) => { b.onclick = () => { sai[+b.dataset.off] = false; pinta(); }; });
        v.querySelector('#atT').onclick = () => cmd({ c: 'pc', op: 'auxTeste', on: true, saidas: sai.slice() });
        pinta();
      } });
    await cmd({ c: 'pc', op: 'auxTeste', on: false });
  }

  // ---------------- History (8-8)
  async function lerHistorico() {
    if (!conexaoOk(true)) return;
    const r = await cmd({ c: 'pc', op: 'historico' });
    if (r.ok) { st.hist.det = r.det; st.hist.erros = r.erros; if (st.aba === 'history') render(); }
  }
  function renderHistory() {
    elSub.style.display = 'none';
    const hs = st.hist.det, fotos = st.hist.fotos;
    elMain.innerHTML = `<div class="cz-hist"><div class="cz-hlista"><div class="cab">History [Ascending]</div>
      <div class="bts"><button class="w" id="hR" title="Refresh">${ic('refr')}</button><button class="w" id="hL" title="Clear detection history">${ic('limpar')}</button><button class="w" id="hS" title="Save detection history to CSV file">${ic('salvar')}</button><button class="w" id="hE" title="Error history">${ic('errh')}</button></div>
      <div class="itens">${hs.length ? hs.map((h, i) => `<div class="cz-hit ${i === st.hist.sel ? 'sel' : ''}" data-h="${i}"><div class="h"><span class="num">${i + 1}</span><span>Head${h.head}</span><span>Bank${h.banco}</span></div>
        <div class="c"><div class="th">${fotos[h.id] ? `<img src="${fotos[h.id].toDataURL ? fotos[h.id].toDataURL('image/jpeg', 0.6) : ''}">` : 'No Image'}</div><div>Event<br><span class="ev">${esc(h.tipo === 'prot' ? 'Detected in Protection Zone for OSSD 1/2' : h.tipo === 'warnA' ? 'Detected in Warning Zone A' : h.tipo === 'warnB' ? 'Detected in Warning Zone B' : 'Alert: ' + (ERR[h.code] ? ERR[h.code].nome : h.code))}</span><br>Detected position (X,Y)<br><span class="ev">(${h.x} mm, ${h.y} mm)</span><br>Detected time<br><span class="ev">${esc(new Date(h.data).toLocaleString())}</span><br>Detection duration<br><span class="ev">${h.dur == null ? '-' : h.dur.toFixed(1) + ' s'}</span></div></div></div>`).join('') : '<div style="padding:10px;color:#555">No history</div>'}</div></div>
      <div class="cz-mmain" style="background:#fff"><div class="cz-mheads"><div class="sel">Head1</div></div><div class="cz-mview" style="margin:0"><canvas id="hMon"></canvas></div></div></div>`;
    elMain.querySelector('#hR').onclick = () => lerHistorico();
    elMain.querySelector('#hL').onclick = () => limparHistorico();
    elMain.querySelector('#hS').onclick = () => salvarCsv();
    elMain.querySelector('#hE').onclick = () => historicoErros();
    elMain.querySelector('.itens').onclick = (e) => { const it = e.target.closest('[data-h]'); if (it) { st.hist.sel = +it.dataset.h; render(); } };
    elMain.querySelector('.itens').ondblclick = (e) => { const it = e.target.closest('[data-h]'); if (it) imagemHistorico(hs[+it.dataset.h]); };
    requestAnimationFrame(desenharHistorico);
  }
  function desenharHistorico() {
    const mv = elMain.querySelector('#hMon'); if (!mv) return;
    const w = mv.clientWidth, h = mv.clientHeight; if (!w) return;
    mv.width = w * devicePixelRatio; mv.height = h * devicePixelRatio;
    const ctx = mv.getContext('2d'); ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const c = cfg(), hs = st.hist.det, sel = hs[st.hist.sel];
    const b = c.bancos[sel ? sel.banco : 0] || c.bancos[0];
    const rm = Math.max(1500, ...SZV.zonasUsadas(c).map((k) => Math.max(...b.zonas[k]))) * 1.12;
    const T = transf({ cx: w / 2, cy: h - 14, esc: Math.min((w / 2) / rm, (h - 24) / rm) });
    desenharFundo(ctx, T, w, h, { grade: 1000, rotulos: true });
    desenharZona(ctx, T, b.zonas.warnA, CORES.warnA); desenharZona(ctx, T, b.zonas.protA, CORES.protA);
    desenharScanner(ctx, T, 9);
    hs.slice(0, 20).forEach((x, i) => {
      if (x.tipo === 'alert') return;
      const [px, py] = T.p(x.x, x.y); ctx.fillStyle = i === st.hist.sel ? '#ff3030' : '#222'; ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '9px Arial'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), px, py + 3); ctx.textAlign = 'left';
    });
  }
  function imagemHistorico(h) {
    if (!h) return;
    const foto = st.hist.fotos[h.id];
    dlg({ titulo: `No.${st.hist.det.indexOf(h) + 1} Head${h.head}`, largura: 720, html: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:10px;margin-bottom:6px"><div>[Event]<br><span style="color:#c00">${h.tipo === 'prot' ? 'Detected in Protection Zone for OSSD 1/2' : 'Detected in Warning Zone'}</span></div><div>[Detected time]<br><span style="color:#c00">${esc(new Date(h.data).toLocaleString())}</span></div><div>[Detected position]<br><span style="color:#c00">X: ${h.x} mm, Y: ${h.y} mm</span></div><div>[Detection duration]<br><span style="color:#c00">${h.dur == null ? '-' : h.dur.toFixed(1) + ' s'}</span></div></div>
      ${foto ? `<img src="${foto.toDataURL('image/jpeg', 0.85)}" style="width:100%">` : '<div style="height:200px;background:#333;color:#ccc;display:flex;align-items:center;justify-content:center">No Image (a foto é tirada pela tela aberta no momento da detecção)</div>'}`, botoes: [['Close', true]] });
  }
  async function limparHistorico() {
    if (!conexaoOk()) return;
    if (!(await pergunta('Clear the detection history?'))) return;
    const r = await cmd({ c: 'pc', op: 'limparHist' }); if (!r.ok) return erroDlg(r.erro);
    st.hist.det = []; st.hist.sel = 0; render();
  }
  function salvarCsv() {
    const L = ['No.,Event,Head,Bank,X[mm],Y[mm],Detected time,Detection duration[s]'];
    st.hist.det.forEach((h, i) => L.push([i + 1, h.tipo === 'prot' ? 'Detected in Protection Zone for OSSD 1/2' : h.tipo === 'alert' ? 'Alert ' + h.code : 'Detected in ' + (h.tipo === 'warnA' ? 'Warning Zone A' : 'Warning Zone B'), h.head, h.banco, h.x, h.y, new Date(h.data).toLocaleString(), h.dur == null ? '' : h.dur].join(',')));
    baixar(`DetectionHistory_${hoje()}.csv`, L.join('\r\n'), 'text/csv');
  }
  async function historicoErros() {
    if (!conexaoOk()) return;
    const r = await cmd({ c: 'pc', op: 'historico' });
    const v = await dlg({ titulo: 'Error history', largura: 460, html: `<div style="max-height:300px;overflow:auto"><table><tr><th>No.</th><th>Error No.</th><th>Error name</th><th>Date</th></tr>${(r.erros || []).map((e, i) => `<tr><td>${i + 1}</td><td>${e.code}</td><td>${esc(e.nome)}</td><td>${esc(new Date(e.data).toLocaleString())}</td></tr>`).join('') || '<tr><td colspan="4">No history</td></tr>'}</table></div>`,
      botoes: [['Refresh', 'r'], ['Clear error history', 'c'], ['Save', 's'], ['Close', null]] });
    if (v === 'r') return historicoErros();
    if (v === 'c') { const x = await cmd({ c: 'pc', op: 'limparErros' }); if (!x.ok) erroDlg(x.erro); return; }
    if (v === 's') baixar(`ErrorHistory_${hoje()}.csv`, ['No.,Error No.,Error name,Date'].concat((r.erros || []).map((e, i) => `${i + 1},${e.code},${e.nome},${new Date(e.data).toLocaleString()}`)).join('\r\n'), 'text/csv');
  }

  // ------------------------------------------------------------------ ciclo de vida
  let ultimo = 0;
  function atualizar() {                      // chamado a cada estado novo do servidor (10 Hz)
    if (!st.arq) return;
    atualizarStatus();
    if (st.aba === 'monitoring') atualizarMonitoring();
    if (st.aba === 'setting' && st.sub === 'zone' && (st.zona.rt || st.zona.sim)) desenharZonaCanvas();
    const now = performance.now();
    if (st.aba === 'history' && now - ultimo > 3000) { ultimo = now; }
  }
  function abrir() { if (!st.iniciado) telaInicial(); else render(); }
  function fotoNova(id, canvas) { st.hist.fotos[id] = canvas; }
  return { abrir, atualizar, render, fotoNova, estado: st, acao };
}
