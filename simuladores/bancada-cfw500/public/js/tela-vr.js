// Realidade virtual: a parte da TELA DO PC (janela do QR Code e espelho do óculos).
// Veio da skill realidade-virtual-simuladores (assets/tela-pc/tela-vr.js, do Yaskawa GP25). O que mudou para esta bancada:
//   - deixou de ser módulo (export) para ser SIM.ligarVR, porque esta tela carrega scripts comuns e é montada em arquivo único;
//   - "parametros()" acrescenta ao endereço do QR Code o código da bancada (s=...), que é como o celular acha a montagem desta aba;
//   - "contagem()" diz quantos celulares estão ligados A ESTA bancada (o servidor atende várias abas, cada uma com a sua);
//   - "aoAbrir()" avisa a tela quando a janela abre, para ela publicar a montagem;
//   - saiu o filtro verde da máscara de solda, que é do GP25.
(function (g) {
'use strict';
const SIM = g.SIM = g.SIM || {};
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

SIM.ligarVR = function ({ cena, comandoPC = null, chave = 'sim', aoEspelhar = () => {}, pagina = 'vr.html', parametros = () => '', contagem = null, aoAbrir = () => {} }) {
  // ---------------------------------------------------------------- janela com o QR Code que o celular lê
  // A página do celular sai por HTTPS, numa porta própria do simulador: o giroscópio só funciona em página segura.
  const K = chave + 'vrComando';
  let vrTimer = null, vrUrlAnt = '', vrComando = 'olhar'; try { if (localStorage.getItem(K) === 'pc') vrComando = 'pc'; } catch (e) { /* sem armazenamento */ }
  for (const r of document.querySelectorAll('input[name=vrComando]')) { r.checked = r.value === vrComando; r.onchange = () => { if (!r.checked) return; vrComando = r.value; try { localStorage.setItem(K, vrComando); } catch (e) { /* sem armazenamento */ } vrAtualiza(); }; }
  async function vrAtualiza() {
    let v; try { v = await (await fetch('api/vr')).json(); } catch (e) { v = { ok: false, erro: 'o simulador não respondeu', ips: [], conectados: 0 }; }
    const sel = $('#vrIp'), ips = v.ips || [], aqui = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) && !/^127\./.test(location.hostname) ? location.hostname : '';
    const lista = ips.map((x) => x.ip).join(); if (sel.dataset.lista !== lista) { sel.dataset.lista = lista; sel.innerHTML = ips.map((x) => `<option value="${esc(x.ip)}">${esc(x.ip)} · ${esc(x.placa)}${x.virtual ? ' (rede virtual do HUB)' : ''}</option>`).join(''); if (aqui && ips.some((x) => x.ip === aqui)) sel.value = aqui; }
    $('#vrLabIp').hidden = ips.length < 2; const ip = sel.value || (ips[0] && ips[0].ip) || '', erro = $('#vrErro');
    erro.hidden = v.ok && !!ip; if (!v.ok) erro.textContent = 'A realidade virtual não iniciou neste simulador: ' + (v.erro || 'motivo desconhecido') + '.'; else if (!ip) erro.textContent = 'Este computador não está em nenhuma rede. Ligue o Wi-Fi (ou o cabo de rede) e abra esta janela de novo.';
    for (const b of [$('#vrPC'), $('#vrPCm'), $('#vrPCconf')]) if (b) b.hidden = vrComando !== 'pc' || !comandoPC;
    const extra = parametros(), url = v.ok && ip ? `https://${ip}:${v.porta}/${pagina}?comando=${vrComando}${extra ? '&' + extra : ''}` : '';      // a escolha do comando e o código da bancada vão no próprio QR Code
    const prev = $('#vrPrev'); if (prev) prev.href = `${pagina}?comando=${vrComando}${extra ? '&' + extra : ''}`;
    if (url !== vrUrlAnt) { vrUrlAnt = url; $('#vrUrl').textContent = url; if (url && window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('#vrQr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); } else $('#vrQr').textContent = ''; }
    const n = contagem ? contagem() : v.conectados || 0, lg = $('#vrLigados'); lg.textContent = n ? (n === 1 ? '1 celular ligado agora' : n + ' celulares ligados agora') : 'Nenhum celular ligado ainda'; lg.classList.toggle('on', n > 0);
  }
  function vrAbre(on) { $('#vrFundo').hidden = !on; clearInterval(vrTimer); vrTimer = null; if (on) { aoAbrir(); vrUrlAnt = ''; vrAtualiza(); vrTimer = setInterval(vrAtualiza, 2000); } }
  $('#btVR').onclick = () => vrAbre(true); $('#vrFechar').onclick = () => vrAbre(false); $('#vrIp').onchange = vrAtualiza;
  if ($('#vrPC')) { $('#vrPC').onclick = () => { vrAbre(false); if (comandoPC) comandoPC.ligar(); }; $('#vrPCm').onclick = () => { vrAbre(false); if (comandoPC) comandoPC.ligar(true); }; $('#vrPCconf').onclick = () => { if (comandoPC) comandoPC.configurar(); }; }

  // ---------------------------------------------------------------- espelho do óculos
  let vrPoses = [], espOn = false, espId = '';
  function espAtualiza() {
    const n = vrPoses.length; $('#btEspelho').hidden = !n && !espOn; $('#vrEspelho').disabled = !n; $('#vrEspelho').textContent = n ? 'Ver nesta tela o que o óculos vê' : 'Ver nesta tela o que o óculos vê (ninguém entrou ainda)';
    $('#btEspelho').textContent = espOn ? 'Sair do espelho' : 'Ver o que o óculos vê'; $('#btEspelho').classList.toggle('ativo', espOn);
    $('#espBarra').hidden = !espOn; if (!espOn) return;
    let p = vrPoses.find((x) => x.id === espId); if (!p && n) { p = vrPoses[0]; espId = p.id; }
    const sel = $('#espQual'); sel.hidden = n < 2; if (n >= 2) { const l = vrPoses.map((x) => x.id).join(); if (sel.dataset.l !== l) { sel.dataset.l = l; sel.innerHTML = vrPoses.map((x, i) => `<option value="${esc(x.id)}">Óculos ${i + 1}</option>`).join(''); } sel.value = espId; }
    $('#espBarra').classList.toggle('sem', !p);
    if (!p) { $('#espTxt').textContent = 'o óculos parou de mandar sinal: esperando voltar'; return; }
    cena.espelho(p); $('#espTxt').textContent = [p.ponto, p.comando === 'olhar' ? 'comando pelo olhar' : 'comando por este PC', p.andando ? 'andando' : '', p.menu ? 'menu aberto' : '', p.modo === 'mono' ? 'sem óculos' : ''].filter(Boolean).join(' · ');
  }
  function espLiga(on) { espOn = !!on && (vrPoses.length > 0 || espOn); if (!espOn) { cena.espelho(null); espId = ''; } else vrAbre(false); aoEspelhar(espOn); espAtualiza(); }
  $('#btEspelho').onclick = () => espLiga(!espOn); $('#vrEspelho').onclick = () => espLiga(true); $('#espSair').onclick = () => espLiga(false); $('#espQual').onchange = (e) => { espId = e.target.value; espAtualiza(); };
  $('#vrFundo').addEventListener('pointerdown', (e) => { if (e.target === $('#vrFundo')) vrAbre(false); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#vrFundo').hidden) vrAbre(false); });

  return {
    /** entregue aqui a lista de poses que chega no evento "v" da corrente de eventos */
    poses(lista) { vrPoses = Array.isArray(lista) ? lista : []; if (comandoPC) comandoPC.oculos(vrPoses.filter((p) => p.comando === 'pc').length); espAtualiza(); },
    espelhando: () => espOn,
    sairDoEspelho() { if (espOn) espLiga(false); },
    abrir: () => vrAbre(true), fechar: () => vrAbre(false), atualiza: vrAtualiza, aberta: () => !$('#vrFundo').hidden, temOculos: () => vrPoses.length > 0,
  };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
