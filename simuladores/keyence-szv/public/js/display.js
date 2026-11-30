// Display do SZ-V (QVGA 2,2", 320 x 240) com os 4 botões e o BACK — capítulo 9 do manual K60GB.
// A navegação é a do aparelho: tela básica (estado / monitor / câmera), troca de vista, Menu, histórico,
// configuração, zonas, monitor de E/S, outros, erro/alerta com Help, travamento de teclas (botões 1 e 4 por 3 s).
import { transf, desenharFundo, desenharZona, desenharPontos, desenharScanner, CORES } from './vista-monitor.js';
const SZV = window.SZV, ERR = window.SZV_ERROS.E;

const W = 320, H = 240, TOPO = 22, BASE = 26;
const FONTE = "'Arial Narrow','Barlow Condensed','Roboto Condensed',Arial,sans-serif";
const VERDE = '#16c216', VERMELHO = '#ee1c1c';
const ZOOMS = [16000, 8000, 4000, 2000, 1000];      // meia-largura visível (mm) nos 5 níveis
const MENU = [
  { id: 'det', nome: 'Detection History', ic: 'hist' },
  { id: 'err', nome: 'Error History', ic: 'err' },
  { id: 'cfg', nome: 'Configuration', ic: 'cfg' },
  { id: 'zona', nome: 'Zone Config.', ic: 'zona' },
  { id: 'io', nome: 'IO Monitor', ic: 'io' },
  { id: 'outro', nome: 'Other', ic: 'outro' },
];

export function criarDisplay({ canvas, enviar, getCfg, getHist, camera, aoMudar }) {
  canvas.width = W * 2; canvas.height = H * 2;
  const ctx = canvas.getContext('2d');
  let S = null;
  const ui = { tela: 'base', vista: 'status', trocando: false, tUlt: performance.now(), zoom: 2, rot: 0, espelho: false, angulo: 'Center',
    sel: 0, topo: 0, cat: null, ioPag: 'in', brilho: 5, travado: false, help: false, tErro: 0, foto: null, fotoVista: 'camera', confirmar: false, bancoZona: 0 };
  const apertadas = new Set(); let tTrava = 0;
  const camCache = { c: null, chave: '', t: 0 };
  try { const v = localStorage.getItem('szv-vista'); if (v) ui.vista = v; } catch (_) { /* */ }

  // ------------------------------------------------------------------ teclas
  function soft() {                                    // rótulos das 4 teclas na tela atual
    if (!S || !S.energia || S.display.cor === 'startup' || S.display.cor === 'black') return ['', '', '', ''];
    const err = S.erro ? 'Error' : S.alerta ? 'Alert' : '';
    switch (ui.tela) {
      case 'base':
        if (ui.trocando) return ui.vista === 'status' ? ['View sel.', '', '', ''] : ui.vista === 'monitor' ? ['View sel.', 'Head', 'Zoom', 'Rot.'] : ['View sel.', 'Head', 'Mirror', 'Angle'];
        return ['View', 'History', err, 'Menu'];
      case 'menu': case 'cfg': case 'outro': return ['', '▼', '▲', ui.tela === 'cfg' && ui.cat ? '' : 'Enter'];
      case 'det': return ['View', '▼', '▲', 'Update'];
      case 'foto': return ui.fotoVista === 'monitor' ? ['View sel.', '▼', '▲', 'Zoom'] : ['View sel.', '▼', '▲', ''];
      case 'err': return ['', '▼', '▲', ''];
      case 'zona': return [SZV && getCfg() && getCfg().adv.bank ? 'Bank' : '', 'Head', 'Zoom', 'Rot.'];
      case 'io': return [ui.ioPag === 'in' ? 'Output' : 'Input', '', '', ''];
      case 'erroDet': return ['', '', '', 'Help'];
      case 'brilho': return ['', '▼', '▲', 'Enter'];
      case 'restart': return ['Yes', '', '', 'No'];
      default: return ['', '', '', ''];
    }
  }
  function tecla(k, desce) {
    if (k !== 'back') { if (desce) apertadas.add(k); else apertadas.delete(k); }
    if (apertadas.has(1) && apertadas.has(4)) { if (!tTrava) tTrava = performance.now(); return; }
    tTrava = 0;
    if (!desce) return;
    if (!S || !S.energia) return;
    ui.tUlt = performance.now();
    if (ui.travado) return;
    const r = soft(), rot = k === 'back' ? 'BACK' : r[k - 1];
    ui.tTroca = performance.now();
    acao(rot, k); desenhar(); aoMudar && aoMudar();
  }
  function listaTam() {
    if (ui.tela === 'menu') return MENU.length;
    if (ui.tela === 'det' || ui.tela === 'foto') return (getHist().det || []).length;
    if (ui.tela === 'err') return (getHist().erros || []).length;
    if (ui.tela === 'cfg') return ui.cat ? itensCfg(ui.cat).length : categoriasCfg().length;
    if (ui.tela === 'outro') return 2;
    return 0;
  }
  function mover(dir) { const n = listaTam(); if (!n) return; ui.sel = Math.max(0, Math.min(n - 1, ui.sel + dir)); }
  function acao(rot, k) {
    const cfg = getCfg();
    if (rot === 'BACK') {
      if (ui.tela === 'base' && ui.trocando) ui.trocando = false;
      else if (ui.tela === 'erroDet' && ui.help) ui.help = false;
      else if (ui.tela === 'cfg' && ui.cat) { ui.sel = categoriasCfg().findIndex((c) => c.id === ui.cat); ui.cat = null; }
      else if (ui.tela === 'foto') { ui.tela = 'det'; }
      else if (['det', 'err', 'cfg', 'zona', 'io', 'outro'].includes(ui.tela) && ui.deMenu) { ui.tela = 'menu'; ui.sel = MENU.findIndex((m) => m.id === ui.deMenu); ui.deMenu = null; }
      else if (ui.tela === 'brilho' || ui.tela === 'restart') { ui.tela = 'outro'; ui.sel = ui.tela === 'brilho' ? 0 : 1; }
      else { ui.tela = 'base'; ui.trocando = false; }
      return;
    }
    switch (rot) {
      case 'View':
        if (ui.tela === 'base') ui.trocando = true;
        else if (ui.tela === 'det') { const h = (getHist().det || [])[ui.sel]; if (h && h.tipo === 'prot') { ui.tela = 'foto'; ui.fotoVista = 'camera'; } }
        break;
      case 'View sel.':
        if (ui.tela === 'foto') ui.fotoVista = ui.fotoVista === 'camera' ? 'monitor' : 'camera';
        else { const ord = ['status', 'monitor', 'camera']; ui.vista = ord[(ord.indexOf(ui.vista) + 1) % 3]; try { localStorage.setItem('szv-vista', ui.vista); } catch (_) { /* */ } }
        break;
      case 'History': ui.tela = 'det'; ui.sel = 0; ui.deMenu = null; enviar({ c: 'historico' }); break;
      case 'Menu': ui.tela = 'menu'; ui.sel = 0; break;
      case 'Error': case 'Alert': ui.tela = 'erroDet'; ui.help = false; ui.tErro = performance.now(); break;
      case 'Help': ui.help = true; ui.tErro = performance.now(); break;
      case 'Head': break;                                         // só uma cabeça conectada
      case 'Zoom': ui.zoom = (ui.zoom + 1) % ZOOMS.length; break;
      case 'Rot.': ui.rot = (ui.rot + 90) % 360; break;
      case 'Mirror': ui.espelho = !ui.espelho; break;
      case 'Angle': { const o = ['Center', 'Left', 'Right']; ui.angulo = o[(o.indexOf(ui.angulo) + 1) % 3]; break; }
      case 'Bank': if (cfg) ui.bancoZona = (ui.bancoZona + 1) % cfg.bancos.length; break;
      case '▼': if (ui.tela === 'brilho') ui.brilho = Math.max(1, ui.brilho - 1); else mover(1); break;
      case '▲': if (ui.tela === 'brilho') ui.brilho = Math.min(5, ui.brilho + 1); else mover(-1); break;
      case 'Update': enviar({ c: 'historico' }); break;
      case 'Output': ui.ioPag = 'out'; break;
      case 'Input': ui.ioPag = 'in'; break;
      case 'Yes': enviar({ c: 'pc', op: 'reiniciar' }); ui.tela = 'base'; break;
      case 'No': ui.tela = 'outro'; ui.sel = 1; break;
      case 'Enter':
        if (ui.tela === 'menu') {
          const m = MENU[ui.sel];
          if ((m.id === 'cfg' || m.id === 'zona') && !cfg) { ui.aviso = performance.now(); break; }
          ui.tela = m.id; ui.deMenu = m.id; ui.sel = 0; ui.cat = null; ui.bancoZona = S.banco || 0;
          if (m.id === 'det' || m.id === 'err') enviar({ c: 'historico' });
        } else if (ui.tela === 'cfg' && !ui.cat) { ui.cat = categoriasCfg()[ui.sel].id; ui.sel = 0; }
        else if (ui.tela === 'outro') { ui.tela = ui.sel === 0 ? 'brilho' : 'restart'; }
        else if (ui.tela === 'brilho') { ui.tela = 'outro'; ui.sel = 0; }
        break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ dados para "Configuration" (9-4)
  function categoriasCfg() {
    const cfg = getCfg(); if (!cfg) return [];
    const L = [{ id: 'base', nome: 'Base' }, { id: 'ossd', nome: 'OSSD 1/2' }, { id: 'protA', nome: 'Protection Zone A Head 1' }, { id: 'warnA', nome: 'Warning Zone A Head 1' }];
    if (cfg.adv.warnB) L.push({ id: 'warnB', nome: 'Warning Zone B Head 1' });
    L.push({ id: 'func', nome: 'Function' }, { id: 'bank', nome: 'Bank' }, { id: 'aux', nome: 'AUX' }, { id: 'state', nome: 'State Information' }, { id: 'disp', nome: 'Display setting' },
      { id: 'hist', nome: 'Detection History' }, { id: 'eth', nome: 'Ethernet Function' }, { id: 'ip', nome: 'IP setting' }, { id: 'dev', nome: 'Device Name' });
    return L;
  }
  function itensCfg(cat) {
    const c = getCfg(); if (!c) return [];
    const aux = (i) => (SZV.AUX_FUNCOES.find((a) => a.id === c.aux[i]) || {}).nome;
    const ip = (a) => a.join('.');
    const eth = S && S.eth ? S.eth : { ipModo: 'static', ip: [0, 0, 0, 0], mask: [0, 0, 0, 0], gw: [0, 0, 0, 0], nome: '' };
    const T = {
      base: [['Display unit Type', c.modelo], ['Head Number', String(c.heads)], ['Detectable Object Size', `${c.prot.obj}mm`], ['Response Time [ms]', String(c.prot.resp)], ['PNP/NPN Select', c.pnp], ['Operating Mode', c.prot.modo === 'standard' ? 'Standard' : 'High Speed'], ['Scan Cycle', `Scan cycle ${c.prot.ciclo}`]],
      ossd: [['Start Interlock', c.interlock >= 1 ? 'Manual' : 'Automatic'], ['Restart Interlock', c.interlock === 2 ? 'Manual' : 'Automatic'], ['ON-delay [s]', c.onDelay.en ? String(c.onDelay.s) : 'Not used'], ['EDM', c.edm.en ? 'Apply' : 'Not used'], ['EDM Delay Time [s]', String(c.edm.t)]],
      protA: [['Detectable Object Size', `${c.prot.obj}mm`], ['Response Time [ms]', String(c.prot.resp)]],
      warnA: [['Detectable Object Size', `${c.warn.obj}mm`], ['Response Time [ms]', String(c.warn.resp)]],
      warnB: [['Detectable Object Size', `${c.warn.obj}mm`], ['Response Time [ms]', String(c.warn.resp)]],
      func: [['Reference Point Monitoring', c.adv.ref ? 'Apply' : 'Not used'], ['Laser Off Input', c.adv.laserOff ? 'Apply' : 'Not used'], ['MI Error', c.adv.mi]],
      bank: [['Bank Input Type', c.adv.bank ? (c.adv.bankMetodo === 'single' ? 'Single input' : 'Binary input') : 'Not used'], ['Number of Banks', String(SZV.nBancos(c))], ['Bank Transition Time', `${c.adv.bankTrans} s`], ['Laser Shutdown Bank No.', 'Not used']],
      aux: [0, 1, 2, 3].map((i) => [`AUX ${i + 1}`, c.stateInfo.en && i < 2 ? 'State Information' : aux(i)]),
      state: [['State Information', c.stateInfo.en ? 'Apply' : 'Not used'], ['Pulse width', `${c.stateInfo.pulso} ms`]],
      disp: [['Power saving mode', c.display.economia ? 'Apply' : 'Not used'], ['Camera blur', c.display.blur ? 'Apply' : 'Not used']],
      hist: [['Saving Mode', c.hist.modo === 'single' ? 'Single Frame/Photo' : 'Multi-Frame/Video'], ['First/Last Select', c.hist.ordem === 'first' ? 'First 10' : 'Last 10']],
      eth: [['Protocol', { udp: 'UDP', eip: 'EtherNet/IP', pn: 'PROFINET' }[c.com.proto]], ['Endianness', c.com.endian === 'little' ? 'Little-endian' : 'Big-endian'], ['Measured Value Filter', c.com.filtro ? 'Apply' : 'None']],
      ip: [['IP setting', eth.ipModo === 'static' ? 'Static IP' : 'BOOTP/DHCP'], ['IP Address', ip(eth.ip)], ['MAC Address', S ? S.mac : ''], ['Subnet mask', ip(eth.mask)], ['Default Gateway', ip(eth.gw)]],
      dev: [['Device Name', eth.nome || '(Not configured)']],
    };
    return T[cat] || [];
  }

  // ------------------------------------------------------------------ desenho
  const txt = (s, x, y, tam, cor = '#fff', al = 'left', peso = '') => { ctx.font = `${peso} ${tam}px ${FONTE}`; ctx.fillStyle = cor; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
  function barraTopo(cor, esq, dir = '') {
    ctx.fillStyle = cor; ctx.fillRect(0, 0, W, TOPO);
    txt(esq, 6, TOPO / 2 + 1, 13, cor === '#000' || cor === '#111' ? '#fff' : '#fff');
    txt(dir, W - 6, TOPO / 2 + 1, 13, '#fff', 'right');
    if (ui.travado) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.strokeRect(W / 2 - 5, 9, 10, 8); ctx.beginPath(); ctx.arc(W / 2, 9, 3.5, Math.PI, 0); ctx.stroke(); }
  }
  function barraTeclas(rot) {
    const y = H - BASE;
    const g = ctx.createLinearGradient(0, y, 0, H); g.addColorStop(0, '#fbfbfb'); g.addColorStop(1, '#dcdcdc');
    ctx.fillStyle = g; ctx.fillRect(0, y, W, BASE);
    ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 80 + 0.5, y + 3); ctx.lineTo(i * 80 + 0.5, H - 3); ctx.stroke(); }
    rot.forEach((r, i) => {
      if (!r) return;
      const peq = r === 'History' || r === 'View sel.' || r === 'Mirror' || r === 'Angle' || r === 'Update' || r === 'Output' || r === 'Input';
      txt(r, i * 80 + 40, y + BASE / 2 + 1, peq ? 11 : r.length <= 2 ? 15 : 15, '#1a1a1a', 'center');
    });
  }
  function telaEstado(cor, linhas, grande) {
    ctx.fillStyle = cor; ctx.fillRect(0, TOPO, W, H - TOPO - BASE);
    const meio = TOPO + (H - TOPO - BASE) / 2;
    const L = linhas.filter((l) => l !== '');
    const tam = grande ? 30 : L.length >= 3 ? 20 : 22, passo = grande ? 38 : 27;
    L.forEach((l, i) => { ctx.save(); ctx.font = `${tam}px ${FONTE}`; if ('letterSpacing' in ctx) ctx.letterSpacing = grande ? '2px' : '0.5px'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l, W / 2, meio + (i - (L.length - 1) / 2) * passo); ctx.restore(); });
  }
  function bancoTxt() { return `Bank${S.banco || 0}`; }
  function corOssd() { return S.ossd ? VERDE : VERMELHO; }
  function moldura(texto, y = 56) {                   // "Frame displaying a special state" (9-2)
    if (!texto) return;
    const pisca = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.font = `13px ${FONTE}`; const w = Math.max(90, ctx.measureText(texto).width + 20);
    ctx.fillStyle = pisca ? 'rgba(255,255,255,0.92)' : 'rgba(235,235,235,0.85)'; ctx.fillRect(W / 2 - w / 2, y, w, 20);
    ctx.strokeStyle = S.ossd ? '#0a8a0a' : '#b00000'; ctx.strokeRect(W / 2 - w / 2 + 0.5, y + 0.5, w - 1, 19);
    txt(texto, W / 2, y + 11, 13, '#202020', 'center');
  }
  function textoEspecial() {
    const d = S.display;
    if (d.erro) return null;
    if (d.grande) return null;
    if (d.alerta && d.linhas[0] === 'Normal Operation' && /^Alert/.test(d.linhas[1] || '')) return null;
    return d.linhas.join(' ');
  }
  function areaMonitor(y0, h, { cfgBanco, d, especial }) {
    const cfg = getCfg();
    const esc = (W / 2) / ZOOMS[ui.zoom];
    const T = transf({ cx: W / 2, cy: y0 + h - 18, esc, rot: ui.rot });
    ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip(); ctx.translate(0, 0);
    ctx.save(); ctx.translate(0, y0);
    const T2 = transf({ cx: W / 2, cy: h - 18, esc, rot: ui.rot });
    desenharFundo(ctx, T2, W, h, { grade: ZOOMS[ui.zoom] >= 8000 ? 2000 : ZOOMS[ui.zoom] >= 2000 ? 500 : 250, corGrade: '#cfd5db' });
    if (cfg) {
      const b = cfg.bancos[cfgBanco] || cfg.bancos[0];
      desenharZona(ctx, T2, b.zonas.warnA, CORES.warnA, { espessura: 1.2 });
      if (cfg.adv.warnB) desenharZona(ctx, T2, b.zonas.warnB, CORES.warnB, { espessura: 1.2 });
      desenharZona(ctx, T2, b.zonas.protA, CORES.protA, { espessura: 1.4 });
    }
    if (d) desenharPontos(ctx, T2, d, { passo: 1, raio: 0.9, cor: '#2b48ff' });
    desenharScanner(ctx, T2, 7);
    ctx.restore();
    // escala
    txt(`${(ZOOMS[ui.zoom] / 1000 * (ZOOMS[ui.zoom] >= 8000 ? 0.25 : 0.25)).toFixed(ZOOMS[ui.zoom] >= 4000 ? 1 : 2)}m`, W - 8, y0 + 12, 11, '#30343a', 'right');
    ctx.restore();
    if (especial) moldura(especial, y0 + 8);
    return T;
  }
  function areaCamera(y0, h, especial) {
    ctx.fillStyle = '#111'; ctx.fillRect(0, y0, W, h);
    // a imagem da câmera é renovada no máximo 4 vezes por segundo (cópia guardada entre os quadros)
    const chave = `${ui.angulo}|${ui.espelho}|${h}`, agora = performance.now();
    if (!camCache.c || camCache.chave !== chave || agora - camCache.t > 250) {
      const nova = camera && camera({ lado: ui.angulo, espelho: ui.espelho, w: W * 2, h: h * 2, pontos: true });
      if (nova) { if (!camCache.c) camCache.c = document.createElement('canvas'); camCache.c.width = nova.width; camCache.c.height = nova.height; camCache.c.getContext('2d').drawImage(nova, 0, 0); camCache.chave = chave; camCache.t = agora; }
    }
    const img = camCache.c;
    if (img) ctx.drawImage(img, 0, y0, W, h);
    else txt('camera', W / 2, y0 + h / 2, 14, '#888', 'center');
    // ícone da direção da câmera (9-2 "Camera direction")
    ctx.save(); ctx.translate(W / 2, y0 + 14);
    ctx.fillStyle = '#f2b705'; ctx.fillRect(-7, -6, 14, 12); ctx.fillStyle = '#222'; ctx.fillRect(-4, -3, 8, 5);
    ctx.strokeStyle = '#22b8e6'; ctx.lineWidth = 3; ctx.beginPath();
    if (ui.angulo !== 'Right') { ctx.arc(0, 0, 11, Math.PI * 0.6, Math.PI * 1.25); }
    ctx.stroke(); ctx.beginPath(); if (ui.angulo !== 'Left') ctx.arc(0, 0, 11, -Math.PI * 0.25, Math.PI * 0.4); ctx.stroke();
    ctx.restore();
    if (especial) moldura(especial, y0 + 28);
  }
  function caixaErro(y0) {                            // ERROR/ALERT sobre monitor ou câmera (9-6)
    const c = S.erro || S.alerta; if (!c) return;
    const e = ERR[c]; const w = 170;
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(W / 2 - w / 2, y0 + 40, w, 66);
    ctx.strokeStyle = S.erro ? '#c00' : '#c80'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - w / 2, y0 + 40, w, 66);
    txt(S.erro ? 'ERROR' : 'ALERT', W / 2, y0 + 54, 15, S.erro ? '#d00' : '#c07000', 'center', 'bold');
    txt(e.curto, W / 2, y0 + 76, 14, '#222', 'center');
    if (e.head) txt(`(Head${e.head})`, W / 2, y0 + 94, 13, '#222', 'center');
  }
  function cabecalho(t, dir = '') {
    ctx.fillStyle = '#2c2c2c'; ctx.fillRect(0, 0, W, TOPO);
    ctx.fillStyle = '#e6e6e6'; ctx.fillRect(0, 0, 92, TOPO);
    txt(t, 8, TOPO / 2 + 1, 13, '#202020');
    if (dir) txt(dir, W - 8, TOPO / 2 + 1, 12, '#fff', 'right');
  }
  function icone(tipo, x, y) {
    ctx.save(); ctx.translate(x, y);
    const caixa = (cor) => { ctx.fillStyle = cor; ctx.fillRect(-11, -9, 22, 18); ctx.strokeStyle = '#3a4a5a'; ctx.lineWidth = 1; ctx.strokeRect(-11, -9, 22, 18); };
    if (tipo === 'hist') { caixa('#dfe7f2'); ctx.fillStyle = '#c33'; ctx.fillRect(-7, -5, 6, 8); ctx.fillStyle = '#1b5fbf'; ctx.fillRect(1, -5, 7, 3); ctx.fillRect(1, 0, 7, 3); }
    else if (tipo === 'err') { caixa('#eef2f7'); ctx.fillStyle = '#2a64c8'; ctx.fillRect(-7, -5, 14, 2); ctx.fillRect(-7, -1, 14, 2); ctx.fillRect(-7, 3, 10, 2); }
    else if (tipo === 'cfg') { caixa('#eef2f7'); ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.stroke(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(5 * Math.cos(a), 5 * Math.sin(a)); ctx.lineTo(8 * Math.cos(a), 8 * Math.sin(a)); ctx.stroke(); } }
    else if (tipo === 'zona') { caixa('#fff'); ctx.fillStyle = 'rgba(230,60,60,.7)'; ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.fill(); }
    else if (tipo === 'io') { caixa('#eef2f7'); txt('IO', 0, 1, 10, '#1b4f9c', 'center', 'bold'); }
    else { caixa('#e7eef7'); ctx.fillStyle = '#8b5'; ctx.fillRect(-6, -4, 12, 8); }
    ctx.restore();
  }
  function lista(itens, alturaItem, render) {
    const area = H - TOPO - BASE, vis = Math.max(1, Math.floor(area / alturaItem));
    if (ui.sel < ui.topo) ui.topo = ui.sel; if (ui.sel >= ui.topo + vis) ui.topo = ui.sel - vis + 1;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, area);
    for (let k = 0; k < vis; k++) {
      const i = ui.topo + k; if (i >= itens.length) break;
      const y = TOPO + k * alturaItem;
      if (i === ui.sel) { const g = ctx.createLinearGradient(0, y, 0, y + alturaItem); g.addColorStop(0, '#9ec0ee'); g.addColorStop(1, '#6f9edd'); ctx.fillStyle = g; ctx.fillRect(0, y, W, alturaItem); }
      ctx.strokeStyle = '#c9ced4'; ctx.beginPath(); ctx.moveTo(0, y + alturaItem - 0.5); ctx.lineTo(W, y + alturaItem - 0.5); ctx.stroke();
      render(itens[i], i, y, i === ui.sel);
    }
  }
  const hhmmss = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; };
  function nomeEvento(h) { return h.tipo === 'prot' ? 'OSSD 1/2 OFF' : h.tipo === 'warnA' ? 'Warn. Zone A' : h.tipo === 'warnB' ? 'Warn. Zone B' : 'Alert'; }

  function desenhar() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!S || !S.energia) { ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, H); return; }
    const d = S.display, rot = soft();
    if (d.cor === 'startup') {                        // tela de partida (9-1)
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f2f3f4'); g.addColorStop(1, '#b9bec4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // silhueta do SZ-V
      ctx.fillStyle = '#f2b705'; ctx.beginPath(); ctx.moveTo(205, 70); ctx.lineTo(290, 62); ctx.lineTo(300, 150); ctx.lineTo(214, 160); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#25282b'; ctx.fillRect(222, 80, 52, 40); ctx.fillStyle = '#9fd0ff'; ctx.fillRect(228, 86, 40, 26);
      ctx.fillStyle = '#2a2d30'; ctx.beginPath(); ctx.ellipse(257, 200, 52, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e0a800'; ctx.fillRect(208, 158, 98, 30);
      ctx.fillStyle = 'rgba(90,96,104,.85)'; ctx.fillRect(14, 92, 175, 54);
      txt('SZ-V series', 26, 108, 18, '#fff'); txt('S t a r t   U p', 40, 130, 13, '#fff');
      barraTeclas(['', '', '', '']); return;
    }
    if (d.cor === 'black') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); barraTopo('#000', bancoTxt(), S.crc); txt('PC Connection', W / 2, H / 2, 24, '#fff', 'center'); barraTeclas(['', '', '', '']); return; }

    if (ui.tela === 'erroDet' && (S.erro || S.alerta)) {
      const c = S.erro || S.alerta, e = ERR[c];
      if (ui.help) {
        cabecalho('Help'); ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE);
        txt('Error Help', 12, 44, 15, '#111'); txt('ERROR/ALERT CODE', 12, 82, 14, '#111'); txt(c, W - 18, 82, 18, '#111', 'right', 'bold');
        txt('http://www.keyence.com/solutionSZV', 12, 124, 12, '#1b4fbf');
        wrap(e.acao, 12, 148, W - 24, 12, '#333', 13, 3);
      } else {
        cabecalho(S.erro ? 'Error' : 'Alert'); ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE);
        txt(`1/1  ${e.curto}`, 12, 46, 18, '#111'); if (e.head) txt(`(Head ${e.head})`, 42, 70, 15, '#111');
        wrap(e.det, 12, 100, W - 24, 13, '#222', 15, 6);
      }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'erroDet') ui.tela = 'base';

    if (ui.tela === 'base') {
      const especial = textoEspecial();
      if (ui.vista === 'status' || d.cor === 'red' && !S.temCfg) {
        barraTopo('#111', bancoTxt(), S.temCfg ? S.crc : '');
        if (!S.temCfg) telaEstado(VERMELHO, ['WAITING FOR', 'CONFIGURATION'], false);
        else telaEstado(d.cor === 'green' ? VERDE : VERMELHO, d.linhas, d.grande);
        if (ui.trocando) { ctx.fillStyle = 'rgba(0,0,0,0)'; }
      } else {
        barraTopo(corOssd(), `${bancoTxt().replace('Bank', 'Bank ')}   Head1`, S.crc);
        const y0 = TOPO, h = H - TOPO - BASE;
        if (ui.vista === 'monitor') areaMonitor(y0, h, { cfgBanco: S.banco, d: S.d, especial });
        else areaCamera(y0, h, especial);
        caixaErro(y0);
      }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'menu') {
      cabecalho('Menu');
      lista(MENU, 52, (m, i, y, s) => { icone(m.ic, 26, y + 26); txt(m.nome, 50, y + 27, 16, s ? '#0d1f3a' : '#222'); });
      if (ui.aviso && performance.now() - ui.aviso < 2500) { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(30, 90, 260, 44); ctx.strokeStyle = '#b00'; ctx.strokeRect(30, 90, 260, 44); txt('Waiting for Configuration', W / 2, 112, 15, '#b00', 'center'); }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'det' || ui.tela === 'foto') {
      const hs = getHist().det || [];
      if (ui.tela === 'foto') {
        const h = hs[ui.sel]; cabecalho('History', String(ui.sel + 1));
        const y0 = TOPO, ah = H - TOPO - BASE;
        if (ui.fotoVista === 'camera' && h && h.foto && getHist().fotos && getHist().fotos[h.id]) ctx.drawImage(getHist().fotos[h.id], 0, y0, W, ah);
        else if (ui.fotoVista === 'camera') { ctx.fillStyle = '#222'; ctx.fillRect(0, y0, W, ah); txt('No Image', W / 2, y0 + ah / 2, 16, '#bbb', 'center'); }
        else { areaMonitor(y0, ah, { cfgBanco: h ? h.banco : 0, d: h && h.quadro }); if (h) { const T = transf({ cx: W / 2, cy: y0 + ah - 18, esc: (W / 2) / ZOOMS[ui.zoom], rot: ui.rot }); const [px, py] = T.p(h.x, h.y); ctx.fillStyle = '#ff1a1a'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fill(); } }
        barraTeclas(rot); return;
      }
      cabecalho('History', 'Photo');
      if (!hs.length) { ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE); txt('No history', W / 2, 120, 15, '#666', 'center'); barraTeclas(rot); return; }
      // item selecionado expandido (9-4)
      const alt = (i) => (i === ui.sel && hs[i].tipo !== 'alert' ? 74 : 26);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE);
      let y = TOPO; if (ui.sel < ui.topo) ui.topo = ui.sel;
      let soma = 0; for (let i = ui.topo; i <= ui.sel; i++) soma += alt(i); while (soma > H - TOPO - BASE) { soma -= alt(ui.topo); ui.topo++; }
      for (let i = ui.topo; i < hs.length && y < H - BASE; i++) {
        const h = hs[i], a = alt(i), sel = i === ui.sel;
        if (sel) { ctx.fillStyle = '#8fb5ea'; ctx.fillRect(0, y, W, a); }
        ctx.fillStyle = '#fff'; ctx.fillRect(4, y + 6, 14, 14); ctx.strokeStyle = '#555'; ctx.strokeRect(4.5, y + 6.5, 13, 13); txt(String(i + 1), 11, y + 14, 10, '#222', 'center');
        txt(`${hhmmss(h.tLig)} ${h.tipo === 'alert' ? 'Alert' : nomeEvento(h)}`, 24, y + 14, 14, '#111');
        if (sel && h.tipo !== 'alert') {
          txt(`For    ${h.dur == null ? '-' : h.dur.toFixed(1)}[s]`, 46, y + 32, 13, '#111'); txt(`Head ${h.head}`, 196, y + 32, 13, '#111');
          txt(`X =   ${h.x}[mm]`, 46, y + 48, 13, '#111'); txt(`Bank ${h.banco}`, 196, y + 48, 13, '#111');
          txt(`Y =   ${h.y}[mm]`, 46, y + 64, 13, '#111');
          if (h.tipo === 'prot') { ctx.fillStyle = '#ddd'; ctx.fillRect(22, y + 40, 18, 14); ctx.fillStyle = '#444'; ctx.fillRect(26, y + 43, 10, 8); }
        }
        if (sel && h.tipo === 'alert') txt(ERR[h.code] ? ERR[h.code].curto : h.code, 150, y + 14, 12, '#333');
        ctx.strokeStyle = '#ccd'; ctx.beginPath(); ctx.moveTo(0, y + a - 0.5); ctx.lineTo(W, y + a - 0.5); ctx.stroke();
        y += a;
      }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'err') {
      cabecalho('ErrorHistory');
      const es = getHist().erros || [];
      if (!es.length) { ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE); txt('No history', W / 2, 120, 15, '#666', 'center'); }
      else lista(es, 46, (e, i, y) => {
        ctx.fillStyle = '#fff'; ctx.fillRect(4, y + 6, 14, 14); ctx.strokeStyle = '#555'; ctx.strokeRect(4.5, y + 6.5, 13, 13); txt(String(i + 1), 11, y + 14, 10, '#222', 'center');
        txt(hhmmss(e.tLig), 24, y + 14, 14, '#111'); txt(`[Err code] ${e.code}`, 120, y + 14, 14, '#111');
        txt(e.nome, 40, y + 33, 14, '#111');
      });
      barraTeclas(rot); return;
    }
    if (ui.tela === 'cfg') {
      const cats = categoriasCfg();
      if (!ui.cat) { cabecalho('Config'); lista(cats, 34, (c, i, y, s) => txt(c.nome, 14, y + 18, 15, s ? '#0d1f3a' : '#222')); }
      else {
        cabecalho(cats.find((c) => c.id === ui.cat).nome.slice(0, 20));
        lista(itensCfg(ui.cat), 46, (it, i, y) => { txt(it[0], 12, y + 13, 13, '#333'); txt(String(it[1]), W - 12, y + 32, 15, '#000', 'right'); });
      }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'zona') {
      cabecalho('Zone Config.', `Head1 Bank${ui.bancoZona}`);
      const cfg = getCfg(); const y0 = TOPO, h = H - TOPO - BASE;
      areaMonitor(y0, h, { cfgBanco: ui.bancoZona, d: null });
      txt(`${ZOOMS[ui.zoom] / 4 >= 1000 ? (ZOOMS[ui.zoom] / 4000).toFixed(1) + ' m' : ZOOMS[ui.zoom] / 4 + ' mm'}`, 8, y0 + 12, 11, '#333');
      if (cfg && cfg.bancos[ui.bancoZona] && cfg.bancos[ui.bancoZona].nota) txt(cfg.bancos[ui.bancoZona].nota.slice(0, 30), 8, y0 + 28, 11, '#333');
      barraTeclas(rot); return;
    }
    if (ui.tela === 'io') {
      cabecalho('IO Monitor', ui.ioPag === 'in' ? 'Input' : 'Output');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, TOPO, W, H - TOPO - BASE);
      const caixa = (rotulo, on, x, y) => { txt(rotulo, x, y, 13, '#111'); ctx.fillStyle = on ? '#22b14c' : '#fff'; ctx.fillRect(x + 84, y - 8, 46, 17); ctx.strokeStyle = '#777'; ctx.strokeRect(x + 84.5, y - 7.5, 45, 16); txt(on ? 'ON' : 'OFF', x + 107, y + 1, 12, on ? '#fff' : '#444', 'center'); };
      if (ui.ioPag === 'in') for (let n = 1; n <= 10; n++) caixa(`Input ${n}`, S.entradas[n], n % 2 ? 8 : 166, TOPO + 22 + Math.floor((n - 1) / 2) * 34);
      else {
        const it = [['OSSD 1/2', S.ossd], ['OSSD 3/4', false], ['AUX1', S.aux[0]], ['AUX2', S.aux[1]], ['AUX3', S.aux[2]], ['AUX4', S.aux[3]]];
        it.forEach(([r, v], k) => { if (r === 'OSSD 3/4') { txt(r, 166, TOPO + 22, 13, '#999'); return; } caixa(r, v, k % 2 ? 166 : 8, TOPO + 22 + Math.floor(k / 2) * 34); });
      }
      barraTeclas(rot); return;
    }
    if (ui.tela === 'outro' || ui.tela === 'brilho' || ui.tela === 'restart') {
      cabecalho('Other');
      lista(['Display Brightness', 'Restart Request'], 46, (t, i, y, s) => txt(t, 14, y + 24, 16, s ? '#0d1f3a' : '#222'));
      if (ui.tela === 'brilho') {
        ctx.fillStyle = 'rgba(255,255,255,.97)'; ctx.fillRect(40, 70, 240, 90); ctx.strokeStyle = '#345'; ctx.strokeRect(40.5, 70.5, 239, 89);
        txt('Display Brightness', W / 2, 88, 14, '#111', 'center');
        for (let k = 1; k <= 5; k++) { ctx.fillStyle = k <= ui.brilho ? '#2f6fd6' : '#d8dde4'; ctx.fillRect(70 + (k - 1) * 38, 140 - k * 8, 28, k * 8 + 4); }
      }
      if (ui.tela === 'restart') { ctx.fillStyle = 'rgba(255,255,255,.97)'; ctx.fillRect(40, 80, 240, 64); ctx.strokeStyle = '#345'; ctx.strokeRect(40.5, 80.5, 239, 63); txt('Restart the SZ-V?', W / 2, 112, 16, '#111', 'center'); }
      barraTeclas(rot); return;
    }
  }
  function wrap(t, x, y, larg, tam, cor, passo, max) {
    ctx.font = `${tam}px ${FONTE}`; const pal = String(t).split(' '); let linha = '', n = 0;
    for (const p of pal) { const tt = linha ? linha + ' ' + p : p; if (ctx.measureText(tt).width > larg && linha) { txt(linha, x, y + n * passo, tam, cor); n++; linha = p; if (n >= max) return; } else linha = tt; }
    if (linha && n < max) txt(linha, x, y + n * passo, tam, cor);
  }

  function atualizar(novo) {
    const ant = S; S = novo;
    if (!S.energia || S.display.cor === 'startup') { ui.tela = 'base'; ui.trocando = false; }
    if (ant && ant.energia && !S.energia) ui.travado = false;
    if (ui.trocando && performance.now() - (ui.tTroca || 0) > 10000) ui.trocando = false;          // volta à tela básica após 10 s
    if (ui.tela === 'erroDet' && ui.help && performance.now() - ui.tErro > 30000) ui.help = false;
    if (tTrava && performance.now() - tTrava >= 3000) { ui.travado = !ui.travado; tTrava = 0; apertadas.clear(); aoMudar && aoMudar(); }
  }
  return { canvas, tecla, atualizar, desenhar, ui, soft, brilho: () => ui.brilho };
}
