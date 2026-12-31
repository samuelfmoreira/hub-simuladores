// Realidade virtual: a parte da TELA DO PC, igual para qualquer simulador do HUB.
// (Saiu do simulador Yaskawa GP25, onde este código vivia dentro do app.js.)
//
// Cuida de duas coisas:
//   1. a janela do botão "Realidade virtual": QR Code, endereço, escolha do comando (olhar ou computador) e quantos celulares estão ligados;
//   2. o "espelho do óculos": a cena desta tela passa a ser desenhada da cabeça de quem está de óculos.
//
// Precisa do HTML de tela-vr.html, do CSS de tela-vr.css e de vendor/qrcode-generator/qrcode.js carregado antes (window.qrcode).
//
// Uso, no app.js do simulador (exemplo em references/tela-do-pc.md):
//
//   import { ligarVR } from './tela-vr.js';
//   const vr = ligarVR({
//     cena,                                   // precisa ter cena.espelho(pose | null)  (references/gancho-da-cena.md)
//     chave: 'gp25',                          // prefixo do armazenamento deste simulador
//     aoEspelhar: (on) => { ... },            // opcional: desligar câmera automática, fechar outra janela...
//     filtroForte: () => R && R.cel.arco,     // opcional: quando o filtro da tela deve escurecer mais (aqui, arco aberto)
//   });
//   corrente.addEventListener('v', (m) => vr.poses(JSON.parse(m.data)));   // o evento "v" da corrente de eventos (SSE)
//   // quando o aluno escolhe uma vista pelos botões da tela:   vr.sairDoEspelho();
//   // onde a câmera automática mexe na cena:                    if (!vr.espelhando()) ...

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// [Sistema de Incêndio] Única diferença para o módulo original: a opção "extra", que acrescenta parâmetros ao endereço do QR Code.
// Este simulador trabalha com sessões (uma por bancada), e o celular precisa saber qual sessão mostrar (&sessao=s1).
export function ligarVR({ cena, comandoPC = null, chave = 'sim', aoEspelhar = () => {}, filtroForte = () => false, pagina = 'vr.html', janelaGrande = false, extra = () => '' }) {
  // ---------------------------------------------------------------- janela com o QR Code que o celular lê
  // A página do celular sai por HTTPS, numa porta própria do simulador: o giroscópio só funciona em página segura.
  const K = chave + 'vrComando';
  let vrTimer = null, vrUrlAnt = '', vrComando = 'olhar'; const opcoes = [...document.querySelectorAll('input[name=vrComando]')].map((r) => r.value); try { const g = localStorage.getItem(K), q = opcoes.includes(g) ? g : ''; if (q) vrComando = q; } catch (e) { /* sem armazenamento */ }
  for (const r of document.querySelectorAll('input[name=vrComando]')) { r.checked = r.value === vrComando; r.onchange = () => { if (!r.checked) return; vrComando = r.value; try { localStorage.setItem(K, vrComando); } catch (e) { /* sem armazenamento */ } vrAtualiza(); }; }
  async function vrAtualiza() {
    for (const lp of [$('#vrPC'), $('#vrPCm'), $('#vrPCconf')]) if (lp) lp.hidden = vrComando !== 'pc' || !comandoPC;
    let v; try { v = await (await fetch('api/vr')).json(); } catch (e) { v = { ok: false, erro: 'o simulador não respondeu', ips: [], conectados: 0 }; }
    const sel = $('#vrIp'), ips = v.ips || [], aqui = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) && !/^127\./.test(location.hostname) ? location.hostname : '';
    const lista = ips.map((x) => x.ip).join(); if (sel.dataset.lista !== lista) { sel.dataset.lista = lista; sel.innerHTML = ips.map((x) => `<option value="${esc(x.ip)}">${esc(x.ip)} · ${esc(x.placa)}${x.virtual ? ' (rede virtual do HUB)' : ''}</option>`).join(''); if (aqui && ips.some((x) => x.ip === aqui)) sel.value = aqui; }
    $('#vrLabIp').hidden = ips.length < 2; const ip = sel.value || (ips[0] && ips[0].ip) || '', erro = $('#vrErro');
    erro.hidden = v.ok && !!ip; if (!v.ok) erro.textContent = 'A realidade virtual não iniciou neste simulador: ' + (v.erro || 'motivo desconhecido') + '.'; else if (!ip) erro.textContent = 'Este computador não está em nenhuma rede. Ligue o Wi-Fi (ou o cabo de rede) e abra esta janela de novo.';
    const url = v.ok && ip ? `https://${ip}:${v.porta}/${pagina}?comando=${vrComando}${extra()}` : '';      // a escolha do comando vai no próprio QR Code
    if (url !== vrUrlAnt) { vrUrlAnt = url; $('#vrUrl').textContent = url; if (url && window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('#vrQr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); } else $('#vrQr').textContent = ''; }
    const n = v.conectados || 0, lg = $('#vrLigados'); lg.textContent = n ? (n === 1 ? '1 celular ligado agora' : n + ' celulares ligados agora') : 'Nenhum celular ligado ainda'; lg.classList.toggle('on', n > 0);
  }
  function vrAbre(on) { $('#vrFundo').hidden = !on; clearInterval(vrTimer); vrTimer = null; if (on) { vrUrlAnt = ''; vrAtualiza(); vrTimer = setInterval(vrAtualiza, 2000); } }
  $('#btVR').onclick = () => vrAbre(true); $('#vrFechar').onclick = () => vrAbre(false); $('#vrIp').onchange = vrAtualiza; if ($('#vrPC')) { $('#vrPC').onclick = () => { vrAbre(false); comandoPC?.ligar(); }; if ($('#vrPCm')) $('#vrPCm').onclick = () => { vrAbre(false); comandoPC?.ligar(true); }; $('#vrPCconf').onclick = () => comandoPC?.configurar(); }

  // ---------------------------------------------------------------- espelho do óculos
  let vrPoses = [], espOn = false, espId = '';
  function espAtualiza() {
    const n = vrPoses.length; $('#btEspelho').hidden = !n && !espOn; $('#vrEspelho').disabled = !n; $('#vrEspelho').textContent = n ? 'Ver nesta tela o que o óculos vê' : 'Ver nesta tela o que o óculos vê (ninguém entrou ainda)';
    $('#btEspelho').textContent = espOn ? 'Sair do espelho' : 'Ver o que o óculos vê'; $('#btEspelho').classList.toggle('ativo', espOn);
    $('#espBarra').hidden = !espOn; if (!espOn) { $('#espMascara').hidden = true; return; }
    let p = vrPoses.find((x) => x.id === espId); if (!p && n) { p = vrPoses[0]; espId = p.id; }
    const sel = $('#espQual'); sel.hidden = n < 2; if (n >= 2) { const l = vrPoses.map((x) => x.id).join(); if (sel.dataset.l !== l) { sel.dataset.l = l; sel.innerHTML = vrPoses.map((x, i) => `<option value="${esc(x.id)}">Óculos ${i + 1}</option>`).join(''); } sel.value = espId; }
    $('#espBarra').classList.toggle('sem', !p);
    if (!p) { $('#espTxt').textContent = 'o óculos parou de mandar sinal: esperando voltar'; $('#espMascara').hidden = true; return; }
    cena.espelho(p); $('#espTxt').textContent = [p.ponto, ({ olhar: 'comando pelo olhar', pc: 'comando pelo PC' })[p.comando] || '', p.andando ? 'andando' : '', p.menu ? 'menu aberto' : '', p.mascara ? 'máscara abaixada' : '', p.modo === 'mono' ? 'sem óculos' : ''].filter(Boolean).join(' · ');
    const m = $('#espMascara'); m.hidden = !p.mascara; m.classList.toggle('arco', !!filtroForte());
  }
  function espLiga(on) { const antes = espOn; espOn = !!on && (vrPoses.length > 0 || espOn); if (!espOn) { cena.espelho(null); espId = ''; } else vrAbre(false); aoEspelhar(espOn); if (janelaGrande && espOn !== antes) espJanela(espOn); espAtualiza(); }
  // Janela grande do espelho: a MESMA vista 3D da tela sai do lugar e ocupa quase a tela inteira enquanto o espelho está ligado. Ao fechar, volta para
  // onde estava, do mesmo tamanho. A página atrás não se mexe: no lugar da vista fica uma vaga da mesma altura.
  let fundo = null, vaga = null;
  function espJanela(on) {
    const barra = $('#espBarra'), sair = $('#espSair');
    if (on && !fundo) {
      const host = barra.parentElement, e = getComputedStyle(host); vaga = document.createElement('div'); vaga.className = 'esp-vaga'; vaga.style.height = host.offsetHeight + 'px'; vaga.style.margin = e.margin; host.before(vaga);
      fundo = document.createElement('div'); fundo.className = 'esp-fundo'; fundo.setAttribute('role', 'dialog'); fundo.setAttribute('aria-label', 'O que o óculos vê'); fundo.host = host; fundo.oculto = host.hidden; host.hidden = false; fundo.innerHTML = '<div class="esp-topo"></div>'; fundo.sair = sair.textContent; sair.textContent = '✕ Fechar'; sair.title = 'Fecha a janela grande e volta ao simulador (Esc)';
      fundo.addEventListener('wheel', (ev) => ev.preventDefault(), { passive: false }); host.before(fundo); fundo.firstChild.append(barra); host.classList.add('esp-grande'); document.body.classList.add('esp-aberto');
    } else if (!on && fundo) {
      const host = fundo.host; host.classList.remove('esp-grande'); document.body.classList.remove('esp-aberto'); host.append(barra); sair.textContent = fundo.sair; sair.title = ''; host.hidden = fundo.oculto; fundo.remove(); vaga.remove(); fundo = vaga = null;
    }
  }
  $('#btEspelho').onclick = () => espLiga(!espOn); $('#vrEspelho').onclick = () => espLiga(true); $('#espSair').onclick = () => espLiga(false); $('#espQual').onchange = (e) => { espId = e.target.value; espAtualiza(); };
  $('#vrFundo').addEventListener('pointerdown', (e) => { if (e.target === $('#vrFundo')) vrAbre(false); });
  window.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('#vrFundo').hidden) vrAbre(false); else if (fundo) espLiga(false); });

  return {
    /** entregue aqui a lista de poses que chega no evento "v" da corrente de eventos */
    poses(lista) { vrPoses = Array.isArray(lista) ? lista : []; comandoPC?.oculos(vrPoses.filter((p) => p.comando === 'pc').length); espAtualiza(); },
    espelhando: () => espOn,
    sairDoEspelho() { if (espOn) espLiga(false); },
    abrir: () => vrAbre(true), fechar: () => vrAbre(false),
  };
}
