/* Laboratório de Comandos e Acionamentos - realidade virtual, a parte da TELA DO PC: janela do QR Code e espelho do óculos em janela grande.
 * O mesmo módulo dos outros simuladores do HUB (sp02-incendio e bancada-cfw500), em script comum. O que é daqui: há DUAS vistas 3D (bancada e painel
 * elétrico). A pose do óculos diz em qual delas a pessoa está (p.painel) e o espelho usa a vista certa. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, $ = (s) => document.querySelector(s), esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** o: { vista(painel) → { host, espelho(p) }, comandoPC, chave, parametros(), contagem(), aoAbrir(), aoEspelhar(on, painel) } */
  SIM.ligarVR = function ({ vista, comandoPC = null, chave = 'sim', aoEspelhar = () => {}, pagina = 'vr.html', parametros = () => '', contagem = null, aoAbrir = () => {} }) {
    // ---------------------------------------------------------------- janela com o QR Code que o celular lê
    const K = chave + 'vrComando'; let vrTimer = null, vrUrlAnt = '', vrComando = 'olhar'; try { if (localStorage.getItem(K) === 'pc') vrComando = 'pc'; } catch (e) { /* sem armazenamento */ }
    for (const r of document.querySelectorAll('input[name=vrComando]')) { r.checked = r.value === vrComando; r.onchange = () => { if (!r.checked) return; vrComando = r.value; try { localStorage.setItem(K, vrComando); } catch (e) { /* sem armazenamento */ } vrAtualiza(); }; }
    async function vrAtualiza() {
      let v; try { v = await (await fetch('api/vr')).json(); } catch (e) { v = { ok: false, erro: 'o simulador não respondeu', ips: [], conectados: 0 }; } if (!$('#vrIp')) return;
      const sel = $('#vrIp'), ips = v.ips || [], aqui = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) && !/^127\./.test(location.hostname) ? location.hostname : '';
      const lista = ips.map((x) => x.ip).join(); if (sel.dataset.lista !== lista) { sel.dataset.lista = lista; sel.innerHTML = ips.map((x) => `<option value="${esc(x.ip)}">${esc(x.ip)} · ${esc(x.placa)}${x.virtual ? ' (rede virtual do HUB)' : ''}</option>`).join(''); if (aqui && ips.some((x) => x.ip === aqui)) sel.value = aqui; }
      $('#vrLabIp').hidden = ips.length < 2; const ip = sel.value || (ips[0] && ips[0].ip) || '', erro = $('#vrErro');
      erro.hidden = v.ok && !!ip; if (!v.ok) erro.textContent = 'A realidade virtual não iniciou neste simulador: ' + (v.erro || 'motivo desconhecido') + '.'; else if (!ip) erro.textContent = 'Este computador não está em nenhuma rede. Ligue o Wi-Fi (ou o cabo de rede) e abra esta janela de novo.';
      for (const b of [$('#vrPC'), $('#vrPCm'), $('#vrPCconf')]) b.hidden = vrComando !== 'pc' || !comandoPC;
      const extra = parametros(), fim = `${pagina}?comando=${vrComando}${extra ? '&' + extra : ''}`, url = v.ok && ip ? `https://${ip}:${v.porta}/${fim}` : ''; $('#vrPrev').href = fim;      // a escolha do comando e o código da bancada vão no próprio QR Code
      if (url !== vrUrlAnt) { vrUrlAnt = url; $('#vrUrl').textContent = url; if (url && g.qrcode) { const q = g.qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; $('#vrQr').innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR Code"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; } else $('#vrQr').textContent = ''; }
      const n = contagem ? contagem() : v.conectados || 0, lg = $('#vrLigados'); lg.textContent = n ? (n === 1 ? '1 celular ligado agora' : n + ' celulares ligados agora') : 'Nenhum celular ligado ainda'; lg.classList.toggle('on', n > 0);
    }
    function vrAbre(on) { $('#vrFundo').hidden = !on; clearInterval(vrTimer); vrTimer = null; if (on) { aoAbrir(); vrUrlAnt = ''; vrAtualiza(); vrTimer = setInterval(vrAtualiza, 2000); } }
    $('#vrFechar').onclick = () => vrAbre(false); $('#vrIp').onchange = vrAtualiza; $('#vrPC').onclick = () => { vrAbre(false); if (comandoPC) comandoPC.ligar(); }; $('#vrPCm').onclick = () => { vrAbre(false); if (comandoPC) comandoPC.ligar(true); }; $('#vrPCconf').onclick = () => { if (comandoPC) comandoPC.configurar(); };

    // ---------------------------------------------------------------- espelho do óculos
    let vrPoses = [], espOn = false, espId = '', V = null, onde = false, fundo = null;
    function solta() { if (!V) return; V.espelho(null); janela(false); V = null; }
    function espAtualiza() {
      const n = vrPoses.length; $('#btEspelho').hidden = !n && !espOn; $('#vrEspelho').disabled = !n; $('#vrEspelho').textContent = n ? 'Ver nesta tela o que o óculos vê' : 'Ver nesta tela o que o óculos vê (ninguém entrou ainda)';
      if (!espOn) return; let p = vrPoses.find((x) => x.id === espId); if (!p && n) { p = vrPoses[0]; espId = p.id; }
      const sel = $('#espQual'); sel.hidden = n < 2; if (n >= 2) { const l = vrPoses.map((x) => x.id).join(); if (sel.dataset.l !== l) { sel.dataset.l = l; sel.innerHTML = vrPoses.map((x, i) => `<option value="${esc(x.id)}">Óculos ${i + 1}</option>`).join(''); } sel.value = espId; }
      $('#espBarra').classList.toggle('sem', !p); if (!p) { $('#espTxt').textContent = 'o óculos parou de mandar sinal: esperando voltar'; return; }
      if (!V || onde !== !!p.painel) { solta(); onde = !!p.painel; aoEspelhar(true, onde); V = vista(onde); janela(true); }      // foi da bancada para o painel (ou voltou): a janela troca de vista
      V.espelho(p); $('#espTxt').textContent = [p.ponto, p.comando === 'olhar' ? 'comando pelo olhar' : 'comando por este PC', p.andando ? 'andando' : '', p.menu ? 'menu aberto' : '', p.modo === 'mono' ? 'sem óculos' : ''].filter(Boolean).join(' · ');
    }
    /** a MESMA vista 3D da tela sai do lugar e ocupa quase a tela inteira. Ao fechar, volta para onde estava, do mesmo tamanho; no lugar dela fica uma vaga */
    function janela(on) {
      const barra = $('#espBarra');
      if (on && !fundo) { const host = V.host; fundo = document.createElement('div'); fundo.className = 'esp-fundo'; fundo.setAttribute('role', 'dialog'); fundo.setAttribute('aria-label', 'O que o óculos vê'); fundo.host = host; fundo.vaga = document.createElement('div'); fundo.vaga.className = 'esp-vaga'; fundo.casa = barra.parentElement; fundo.innerHTML = '<div class="esp-topo"></div>'; host.before(fundo.vaga); document.body.append(fundo); fundo.firstChild.append(barra); barra.hidden = false; host.classList.add('esp-grande'); document.body.classList.add('esp-aberto'); }
      else if (!on && fundo) { fundo.host.classList.remove('esp-grande'); document.body.classList.remove('esp-aberto'); fundo.casa.append(barra); barra.hidden = true; fundo.vaga.remove(); fundo.remove(); fundo = null; }
    }
    function espLiga(on) { espOn = !!on && vrPoses.length > 0; if (espOn) vrAbre(false); else { solta(); espId = ''; aoEspelhar(false, onde); } espAtualiza(); }
    $('#btEspelho').onclick = (e) => { e.stopPropagation(); espLiga(!espOn); }; $('#vrEspelho').onclick = () => espLiga(true); $('#espSair').onclick = () => espLiga(false); $('#espQual').onchange = (e) => { espId = e.target.value; espAtualiza(); };
    $('#vrFundo').addEventListener('pointerdown', (e) => { if (e.target === $('#vrFundo')) vrAbre(false); }); g.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('#vrFundo') && !$('#vrFundo').hidden) vrAbre(false); else if (espOn) espLiga(false); });
    return { poses(l) { vrPoses = Array.isArray(l) ? l : []; if (comandoPC) comandoPC.oculos(vrPoses.filter((p) => p.comando === 'pc').length); espAtualiza(); }, espelhando: () => espOn, abrir: () => vrAbre(true), fechar: () => vrAbre(false), atualiza: vrAtualiza, fim() { if (espOn) espLiga(false); clearInterval(vrTimer); } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
