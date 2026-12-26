// Realidade virtual: a parte da TELA DO PC deste simulador.
//   - liga a janela do QR Code e o espelho do óculos (tela-vr.js, módulo da skill, sem alteração);
//   - a caixa "O que o óculos pode fazer" (liga e desliga a interação no servidor);
//   - o registro dos comandos que chegam do óculos, por cima do 3D;
//   - o botão que oculta e mostra tudo que fica por cima do 3D (rótulos, registro e faixa do espelho).
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from './vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tem3d = () => !!(window.Cena3D && window.Cena3D.tres);
const guarda = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } return null; };

// ---- botão "o que fica por cima do 3D"
let sobre = guarda('tr66.sobre') !== '0';
function aplicaSobre() {
  $('#cena3d').classList.toggle('sem-sobre', !sobre);
  $('#btSobre').textContent = sobre ? 'Ocultar o que fica por cima' : 'Mostrar o que fica por cima';
  if (tem3d()) window.Cena3D.rotulos(sobre && $('#chkRotulos').checked);
}
$('#btSobre').addEventListener('click', () => { sobre = !sobre; guarda('tr66.sobre', sobre ? '1' : '0'); aplicaSobre(); });
$('#chkRotulos').addEventListener('change', aplicaSobre);          // a caixa "Rótulos" continua valendo; oculto por este botão, ela espera
window.addEventListener('cena3d-pronta', () => setTimeout(aplicaSobre, 0));

// ---- janela do QR Code e espelho do óculos
let poses = [], corteAntes = null;
function acompanharOculos() {            // o espelho repete o Raio-X que a pessoa ligou lá dentro (vem no texto do ponto)
  if (!vr.espelhando() || !poses.length || !tem3d()) return;
  const p = poses.find((x) => x.id === $('#espQual').value) || poses[0];
  window.Cena3D.corte(/· Raio-X/.test(p.ponto || ''));
}
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'tr66PC' }),
  cena: { espelho: (p) => { if (tem3d()) window.Cena3D.espelho(p); } },
  chave: 'tr66.',
  aoEspelhar: (on) => {
    if (on) { const b3d = document.querySelector('#segModo [data-modo="3d"]'); if (b3d && !b3d.classList.contains('on')) b3d.click(); setTimeout(acompanharOculos, 0); }
    else if (tem3d()) window.Cena3D.corte($('#chkCorte').checked);                  // devolve o corte como estava na tela
  },
}); ligarMesaVR();
$('#segVista').addEventListener('click', () => vr.sairDoEspelho());                // escolher uma vista da tela tira do espelho
$('#vrInterage').addEventListener('change', (e) => { fetch('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'vr', interage: e.target.checked }) }).catch(() => {}); });

// registro dos comandos do óculos: aparece quando chega um comando e fica enquanto houver alguém de óculos (ou por 20 s)
let assLog = null, tLog = 0, logVazio = true;
const mostraRegistro = () => { $('#vrRegistro').hidden = logVazio || !(poses.length || Date.now() - tLog < 20000); };
setInterval(mostraRegistro, 2000);
window.VRPC = {
  poses(lista) { poses = Array.isArray(lista) ? lista : []; vr.poses(poses); acompanharOculos(); mostraRegistro(); },
  estado(E) {
    const cx = $('#vrInterage'); if (document.activeElement !== cx) cx.checked = E.vrInterage !== false;
    const log = (E.vrLog || []).slice(-4), ass = log.map((x) => x.n).join(); if (ass === assLog) return;
    if (assLog !== null) tLog = Date.now();                       // o que já estava no registro quando a tela abriu não conta como novidade
    assLog = ass; logVazio = !log.length;
    $('#vrRegistro').innerHTML = '<b>Comandos que vieram do óculos</b>' + log.map((x) => `<div>${esc(x.texto.replace(/^Óculos: /, ''))}</div>`).join(''); mostraRegistro();
  },
};
aplicaSobre();
