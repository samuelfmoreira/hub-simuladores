// Realidade virtual na TELA DO PC do Simulador UR5e: liga o módulo comum (tela-vr.js: janela do QR Code e espelho do óculos)
// à vista 3D (cena3d.js) e ao canal de estado da tela (socket.io, em app.js).
import { cenaPC } from './cena3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

if (cenaPC) {
  let poses = [];
  const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'ur5ePC' }), cena: cenaPC, chave: 'ur5e', aoEspelhar: (on) => { if (!on) cenaPC.alcance(false); } }); ligarMesaVR();
  // as poses chegam pelo socket.io (evento "vr"); o app.js repassa como evento da janela
  window.addEventListener('ur-vr', (e) => {
    poses = Array.isArray(e.detail) ? e.detail : []; vr.poses(poses);
    // quem está de óculos ligou o "alcance do robô": o espelho mostra a mesma esfera
    if (vr.espelhando()) { const sel = document.querySelector('#espQual'), p = poses.find((x) => x.id === (sel && sel.value)) || poses[0]; cenaPC.alcance(!!p && / · alcance visível$/.test(p.ponto || '')); }
  });
  // clicar numa vista (Geral, Frente, Topo...) sai do espelho antes de mover a câmera
  for (const b of document.querySelectorAll('[data-cam]')) b.addEventListener('click', () => vr.sairDoEspelho(), true);
}
