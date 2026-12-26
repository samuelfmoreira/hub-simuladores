/* =====================================================================
   TELA-VR-SSW.JS — realidade virtual: a ponte entre ESTA tela e o celular
   A simulação desta bancada roda aqui, na página (cada navegador tem a sua bancada). Por isso é esta página que:
     - manda ao servidor o pacote da cena (texturas das placas e posição dos módulos), quando ele muda;
     - publica o retrato da simulação 20 vezes por segundo, só enquanto há celular ligado;
     - recebe as poses dos óculos (espelho) e os comandos que o óculos pode dar (lista fechada, conferida no servidor e de novo aqui).
   Só a tela aberta no MESMO computador do simulador faz isso. Aluno que abre a bancada de outro PC não vê o botão.
   No arquivo único (dist/simulador-ssw05.html, sem servidor) o botão também some.
   ===================================================================== */
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)
const $ = (s) => document.querySelector(s);
const sumir = () => { for (const id of ['#btVR', '#btEspelho']) { const e = $(id); if (e) e.hidden = true; } };
const API = () => window.APP_API, V3 = () => window.View3D;
const MOTOR = / · motor aberto$/;
const guarda = { ler(k, pad) { try { const v = localStorage.getItem(k); return v === null ? pad : v === '1'; } catch (e) { return pad; } }, por(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* sem armazenamento */ } } };

async function ligar() {
  if (location.protocol === 'file:' || !$('#btVR')) return sumir();
  let local = false; try { local = (await (await fetch('/api/vr/local')).json()).local === true; } catch (e) { /* servidor sem realidade virtual */ }
  if (!local) return sumir();
  while (!API() || !V3()) await new Promise((r) => setTimeout(r, 120));
  const A = API(), K = A.kit, minhaTela = Math.random().toString(36).slice(2, 12).padEnd(6, 'x');
  let celulares = 0, rev = 0, revNoServidor = -1, assLayout = '', indo = false, tPub = 0, tLayout = 0, lista = [], desde409 = 0, avisou = 0;
  let interage = guarda.ler('ssw05.vrInterage', true);
  const posta = (rota, obj) => fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
  const mandaTrava = () => posta('/api/vr/trava', { interage }).catch(() => {});

  // ---- espelho: a vista 3D desta tela passa a ser desenhada da cabeça de quem está de óculos
  let cena = null, pendente;
  const cenaPronta = () => (V3().isReady() ? (cena || (cena = V3().cenaVR())) : null);
  const espelhar = (p) => {
    pendente = p;
    if (p) A.ver3D(true);
    const c = cenaPronta(); if (!c) { if (p) setTimeout(() => { if (pendente === p) espelhar(p); }, 250); return; }
    c.espelho(p ? Object.assign({}, p, { ponto: String(p.ponto || '').replace(MOTOR, '') }) : null);
    if (p) { c.motorAberto(MOTOR.test(p.ponto || '')); const b = $('#btn-3d-xray'); if (b) b.classList.toggle('active', c.aberto); }
  };
  const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'ssw05PC' }), cena: { espelho: espelhar }, chave: 'ssw05', aoEspelhar: (on) => { if (!on) { const c = cenaPronta(); if (c) { c.motorAberto(false); const b = $('#btn-3d-xray'); if (b) b.classList.remove('active'); } } } }); ligarMesaVR();
  // quem sai da vista 3D (botão 2D) ou pede a vista frontal sai do espelho
  for (const b of document.querySelectorAll('.vbtn, #btn-3d-reset, #btn-zoom-ssw')) b.addEventListener('click', () => vr.sairDoEspelho(), true);

  // ---- a caixa "O que o óculos pode fazer"
  const caixa = $('#vrInterage'); caixa.checked = interage;
  caixa.addEventListener('change', () => { interage = caixa.checked; guarda.por('ssw05.vrInterage', interage); mandaTrava(); A.toast(interage ? 'O óculos pode acionar botoeiras, seletoras, emergência, chave geral, rearme e o RESET da SSW-05.' : 'O óculos agora só observa.', 'ok'); });

  // ---- comando que veio do óculos: só os da lista, e só com a caixa marcada (o servidor já conferiu; aqui confere de novo)
  function doOculos(c) {
    if (!interage || !c) return; const E = A.engine();
    if (c.cmd === 'act' && typeof c.id === 'string') {
      const a = K.actuators[c.id]; if (!a || !['pb', 'selector', 'estop'].includes(a.type)) return;
      E.setAct(c.id, !!c.v);
      if (a.type === 'pb') { if (c.v) A.toast(`Óculos: botão ${c.id} apertado.`); } else A.toast(`Óculos: ${a.type === 'estop' ? 'emergência' : 'seletora'} ${c.id} ${a.type === 'estop' ? (c.v ? 'acionada' : 'solta') : (c.v ? 'em 1' : 'em 0')}.`);
    } else if (c.cmd === 'bancada') {
      if (c.oq === 'chave') { E.setBench({ chaveGeral: !!c.v }); A.toast(`Óculos: chave geral ${c.v ? 'ligada' : 'desligada'}.`); }
      else if (c.oq === 'emergencia') { E.setBench({ emergencia: !!c.v }); A.toast(`Óculos: emergência da bancada ${c.v ? 'acionada' : 'solta'}.`); }
      else if (c.oq === 'rearme') { if (!E.bench.disjuntor || !E.bench.dr) { E.rearm(); A.toast('Óculos: disjuntor e DR rearmados.', 'ok'); } }
    } else if (c.cmd === 'reset') { E.setReset(!!c.v); if (c.v) A.toast('Óculos: RESET da SSW-05 apertado.'); }
  }

  // ---- o pacote da cena (muda quando um módulo é movido ou girado no modo Montagem)
  const assinatura = () => K.modules.map((m) => { const L = A.layout(m.id); return `${m.id}:${Math.round(L.cx)},${Math.round(L.cy)},${L.rot}`; }).join('|');
  async function publicarFixos() {
    const f = V3().fixos(K, { layout: A.layout, jackPos: A.jackPos });
    f.rev = rev; f.atuadores = {}; Object.values(K.actuators).forEach((a) => { if (['pb', 'selector', 'estop'].includes(a.type)) f.atuadores[a.id] = a.type; });
    try { const r = await posta('/api/vr/fixos', f); if (r.ok) revNoServidor = rev; } catch (e) { /* o servidor saiu do ar: a corrente religa sozinha */ }
  }
  function retrato() {
    const E = A.engine(), s = A.snap();
    return {
      rev, t: Math.round(E.t * 10) / 10, vrInterage: interage,
      wires: E.wires.map((w) => ({ id: w.id, a: w.a, b: w.b, color: w.color, bx: w.bx || 0, by: w.by || 0 })),
      trim: E.ssw.trim, dip: E.ssw.dip, resetBtn: !!E.ssw.resetBtn, act: E.act,
      dmg: { coils: Object.keys(E.damage.coils || {}), lamps: Object.keys(E.damage.lamps || {}) },
      bench: { chaveGeral: !!E.bench.chaveGeral, disjuntor: !!E.bench.disjuntor, dr: !!E.bench.dr, emergencia: !!E.bench.emergencia, on: !!s.bench.on },
      leds: s.ssw.leds, lamps: s.lamps,
      motor: { n: Math.round(s.motor.n || 0), dir: s.motor.dir || 1, I: Math.round((s.motor.Iline || 0) * 100) / 100, V: Math.round((s.motor.Vratio || 0) * 100), conn: s.motor.conn || '' },
      ssw: { state: s.ssw.state, ramp: Math.round((s.ssw.ramp || 0) * 100), fault: s.ssw.fault || null, elec: !!s.ssw.elec },
      ex: A.exercicio(), rede: A.rede(),
    };
  }
  async function publicar() {
    if (indo) return;
    if (rev !== revNoServidor) { indo = true; try { await publicarFixos(); } catch (e) { console.warn('Realidade virtual: o pacote da cena não saiu:', e.message); } indo = false; return; }
    if (!celulares) return; indo = true;
    try {
      const r = await posta('/api/vr/estado?tela=' + minhaTela, retrato());
      // recusado porque outra janela publica: só avisa se continuar assim por 5 s (ao recarregar a página, a janela antiga ainda vale por 3 s)
      if (r.status !== 409) desde409 = 0; else if (!desde409) desde409 = performance.now(); else if (performance.now() - desde409 > 5000 && (!avisou || performance.now() - avisou > 60000)) { avisou = performance.now(); A.toast('Outra janela deste simulador já está mostrando a bancada no óculos. Feche uma das duas.', 'warn'); }
    } catch (e) { /* o servidor saiu do ar */ }
    indo = false;
  }
  // chamado pelo laço da tela a cada quadro
  window.TelaVR = { quadro(agora) {
    if (agora - tLayout > 1000) { tLayout = agora; const a = assinatura(); if (a !== assLayout) { assLayout = a; rev++; } }
    if (agora - tPub >= 50) { tPub = agora; publicar(); }
  } };

  // ---- a corrente de eventos desta tela: quantos celulares, as poses e os comandos do óculos
  const corrente = new EventSource('/api/vr/tela');
  corrente.onopen = () => { revNoServidor = -1; mandaTrava(); };
  corrente.addEventListener('n', (m) => { celulares = JSON.parse(m.data).celulares || 0; });
  corrente.addEventListener('v', (m) => { try { lista = JSON.parse(m.data); } catch (e) { lista = []; } vr.poses(lista); if (vr.espelhando()) { const p = lista.find((x) => x.id === $('#espQual').value) || lista[0]; const c = cenaPronta(); if (p && c) c.motorAberto(MOTOR.test(p.ponto || '')); } });
  corrente.addEventListener('c', (m) => { try { doOculos(JSON.parse(m.data)); } catch (e) { /* comando malformado: ignora */ } });
}
ligar();
