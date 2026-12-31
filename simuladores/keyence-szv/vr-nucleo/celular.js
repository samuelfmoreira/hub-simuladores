// Núcleo da realidade virtual: a parte do CELULAR (o óculos).
// Igual para qualquer simulador do HUB (o mestre é um arquivo único). Sem dependências: recebe o THREE de quem chama.
//
//   - a CABEÇA (giroscópio) gira a câmera, sempre. Teclado e mouse do PC só andam, viram o CORPO e clicam;
//   - o rosto manda: enquanto a cabeça vira (mais de 35 graus por segundo), o mouse não gira o corpo;
//   - sentado na cadeira: V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta com o corpo; ← e → viram 30 graus por toque e repetem segurando;
//   - comandando pelo PC, olhar não aciona nada: só o clique (Espaço ou rodinha do mouse);
//   - a mesa de comandos (mesa.js): os botões do equipamento dentro do óculos. Tecla C abre e fecha.
// O controle Bluetooth da VR Box foi retirado em 25/12/2026: o Samuel testou e não funcionou. Não recoloque.
//
// Uso, no vr.js do simulador (passo a passo no LEIA.md):
//
//   import { criarNucleo } from '../vr-nucleo/celular.js';
//   const nucleo = criarNucleo({ THREE, rig, cabeca, olhar, modo: () => modo, comando: () => cfg.comando, acao, dica: dicaNaFrente });
//   // a cada quadro:
//   const c = nucleo.ler();                                  // { fy, fx, correr, ap }
//   for (const a of c.ap) if (!nucleo.acao(a)) acao(a);      // o núcleo cuida de: costas, mesq, mdir, mesa e do clique na mesa
//   ...andar com c.fy (para onde a pessoa olha)...
//   nucleo.virar(dt, c.fx);                                  // vira o corpo
//   nucleo.quadro(dt, menu.on);                              // desenha e aciona a mesa
import { criarMesa } from './mesa.js';

/** teclas do teclado ligado direto neste aparelho (a prévia aberta no computador) */
const TECLAS = { ArrowUp: 'frente', ArrowDown: 'tras', ArrowLeft: 'esq', ArrowRight: 'dir', KeyW: 'frente', KeyS: 'tras', KeyA: 'esq', KeyD: 'dir', ShiftLeft: 'correr', ShiftRight: 'correr', Enter: 'ponto', Space: 'ponto', Backspace: 'pontoAnt', Escape: 'sair', KeyP: 'painel', KeyR: 'recentrar', KeyE: 'etiquetas', KeyF: 'agir', KeyC: 'mesa', KeyV: 'costas' };
/** ações que a tela do PC pode mandar ("x:frente"...), com o nome que aparece na tela de preparo */
const NOMES = { frente: 'andar para a frente', tras: 'andar para trás', esq: 'virar à esquerda', dir: 'virar à direita', agir: 'clicar', ponto: 'próximo ponto', pontoAnt: 'ponto anterior', recentrar: 'recentrar', painel: 'painel', etiquetas: 'etiquetas', recurso: 'recurso do simulador', correr: 'mais rápido', costas: 'virar de costas', mesa: 'mesa de comandos', mesq: 'virar com o mouse', mdir: 'virar com o mouse' };
const D2R = Math.PI / 180, MOVE = ['frente', 'tras', 'esq', 'dir'];
const PASSO = 30, ROSTO_MANDA = 35;                // graus por toque · graus por segundo do rosto que travam o mouse

/**
 * @param op.THREE     o three.js do simulador
 * @param op.rig       grupo do CORPO (anda e vira)            @param op.cabeca   grupo da cabeça, filho do corpo (as câmeras ficam nele)
 * @param op.olhar()   → { yaw, pitch } da cabeça dentro do corpo (rad; yaw 0 = para a frente, pitch + para cima)
 * @param op.modo()    'vr' | 'mono' | null (tela de preparo)  @param op.comando() 'olhar' | 'pc'
 * @param op.dica(texto, segundos)   mostra um aviso na frente dos olhos
 * @param [op.sinal(texto)]          chamada a cada comando que chega do PC (para a tela de preparo)
 * @param [op.veu()]                 escurece a tela por um instante (na meia-volta)
 * @param [op.teclas]                teclas próprias do simulador, para a prévia no computador: { KeyM: 'fluxo' }
 * @param [op.recurso]               nome da ação do simulador para a ação "recurso" (máscara, área...)
 * @param [op.temAgir]               o simulador tem alvos próprios na cena: o clique fora da mesa é devolvido para ele
 * @param [op.sala]                  sala (simuladores com sessão); senão vem do endereço (?sala=)
 */
export function criarNucleo(op) {
  const ativos = new Map();                        // o que está apertado agora: "k:ArrowUp" (teclado daqui) ou "x:frente" (PC) → força
  let novos = [], tPC = 0, qPC = 0, ultimo = '', giroSentido = 0, giroEspera = 0, yawAntes = null, velRosto = 0;
  const teclas = Object.assign({}, TECLAS, op.teclas || {}), pc = () => op.comando() === 'pc';
  const q = new URLSearchParams(location.search), sala = op.sala || q.get('sala') || '';   // (a sessão do simulador não é a sala: quem comanda é sempre a tela aberta no PC do simulador)
  const dica = op.dica || (() => {});
  function acaoDe(id) { let a = id[0] === 'x' ? (NOMES[id.slice(2)] ? id.slice(2) : null) : teclas[id.slice(2)] || null; if (a === 'recurso') a = op.recurso || null; return a; }
  const limpar = () => { ativos.clear(); novos = []; };
  const sinal = (t) => { if (t === ultimo) return; ultimo = t; if (op.sinal) op.sinal(t); };
  const vivo = () => tPC > 0 && performance.now() - tPC < 1500;         // a tela do PC está mandando sinal agora?
  const soNoClique = () => pc() && vivo();
  const vira = (graus) => { op.rig.rotation.y -= graus * D2R; };

  // ---------------------------------------------------------------- teclado ligado neste aparelho (prévia no computador)
  window.addEventListener('keydown', (e) => {
    if (pc() || e.ctrlKey || e.metaKey || e.altKey || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return;
    const id = 'k:' + e.code; if (!e.repeat && acaoDe(id)) { ativos.set(id, 1); novos.push(id); }
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => ativos.delete('k:' + e.code));
  // prévia no computador: botões esquerdo e direito do mouse juntos = meia-volta (na tela do PC do simulador quem lê o mouse é o comando-pc.js)
  let par = false, tPar = -1e9;
  window.addEventListener('mousedown', (e) => { if ((e.buttons & 3) !== 3 || !op.modo()) return; e.preventDefault(); if (!par) { par = true; novos.push('x:costas'); } tPar = performance.now(); }, true);
  window.addEventListener('mouseup', (e) => { if (par) { tPar = performance.now(); if (!(e.buttons & 3)) par = false; } }, true);
  for (const t of ['click', 'auxclick', 'contextmenu']) window.addEventListener(t, (e) => { if (op.modo() && (t === 'contextmenu' || performance.now() - tPar < 400)) { e.preventDefault(); if (performance.now() - tPar < 400) e.stopImmediatePropagation(); } }, true);
  window.addEventListener('blur', () => { par = false; if (!pc()) limpar(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) limpar(); });

  // ---------------------------------------------------------------- a mesa e o canal com a tela do PC (reconecta sozinho)
  const mesa = criarMesa({ THREE: op.THREE, rig: op.rig, cabeca: op.cabeca, olhar: op.olhar, modo: op.modo, dica, sala, soNoClique });
  let ev = null, tVolta = 0, tVivo = 0;
  function liga() {
    clearTimeout(tVolta); tVivo = performance.now();
    try { ev = new EventSource('api/vr/fluxo?sala=' + encodeURIComponent(sala)); } catch (e) { ev = null; mesa.rede(false); return; }
    ev.onopen = () => { tVivo = performance.now(); mesa.rede(true); };
    ev.addEventListener('p', () => { tVivo = performance.now(); mesa.rede(true); });
    ev.onerror = () => { mesa.rede(false); if (ev && ev.readyState === 2) { ev = null; clearTimeout(tVolta); tVolta = setTimeout(liga, 2000); } };   // fechou de vez (o navegador desistiu): tenta de novo
    ev.addEventListener('m', (e) => { tVivo = performance.now(); mesa.rede(true); try { mesa.receber(JSON.parse(e.data)); } catch (_) { /* mensagem estragada */ } });
    ev.addEventListener('c', (e) => {              // teclado e mouse do PC: "s" = o que está apertado agora, "n" = o que foi apertado desde o último envio
      let m; try { m = JSON.parse(e.data); } catch (_) { return; } tVivo = performance.now();
      if (!pc() || !m || !(m.q > qPC)) return; qPC = m.q; const antes = tPC; tPC = performance.now(); if (!antes) sinal('ligado');
      for (const id of [...ativos.keys()]) if (id[0] === 'x') ativos.delete(id);
      for (const [id, v] of m.s || []) ativos.set(id, v);
      for (const id of m.n || []) { sinal(NOMES[id.slice(2)] || id); novos.push(id); }
    });
  }
  liga();
  // Wi-Fi que cai sem avisar: o servidor manda um sinal de vida a cada 4 s; 11 s de silêncio = ligação morta, refaz
  setInterval(() => { if (performance.now() - tVivo < 11000) return; mesa.rede(false); if (ev) ev.close(); liga(); }, 3000);

  return {
    /** a cada quadro: para onde andar (−1 a 1), se corre, e as ações pedidas desde o último quadro */
    ler() {
      if (pc() && tPC && performance.now() - tPC > 900) ativos.clear();                      // a rede caiu ou a tela do PC fechou: para de andar
      const s = { frente: 0, tras: 0, esq: 0, dir: 0 }; let correr = false, clicando = false;
      for (const [id, v] of ativos) { const a = acaoDe(id); if (a in s) s[a] = Math.max(s[a], v); else if (a === 'correr') correr = true; else if (a === 'agir') clicando = true; }
      for (const id of novos) { const a = acaoDe(id); if (a in s && !ativos.has(id)) s[a] = 1; }   // toque tão rápido que já soltou antes deste quadro: vale por um quadro, não se perde
      const ap = novos.map(acaoDe).filter((a) => a && !MOVE.includes(a) && a !== 'correr'); novos = [];
      mesa.apertado(clicando);
      return { fy: s.frente - s.tras, fx: s.dir - s.esq, correr, ap };
    },
    /** as ações que são do núcleo; devolve true se cuidou dela (senão, é do simulador) */
    acao(a) {
      if (a === 'costas') { op.rig.rotation.y += Math.PI; if (op.veu) op.veu(); return true; }           // meia-volta, para quem está sentado
      if (a === 'mesq' || a === 'mdir') { if (velRosto < ROSTO_MANDA) vira(a === 'mdir' ? PASSO : -PASSO); return true; }   // o rosto manda
      if (a === 'mesa') { mesa.alterna(); return true; }
      if (a === 'agir') {
        if (mesa.clica()) return true;
        if (!op.temAgir) { dica(mesa.tem() ? 'Tecla C abre a mesa de comandos' : 'Nada para acionar aqui', 4); return true; }
      }
      return false;
    },
    /** vira o corpo: no óculos e pelo PC, aos saltos de 30° (girar contínuo enjoa), repetindo enquanto segura; na prévia, contínuo */
    virar(dt, fx) {
      if (dt > 0) {                                  // quão rápido o rosto está virando (graus por segundo, com memória curta)
        const y = op.olhar().yaw; let d = yawAntes === null ? 0 : y - yawAntes; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        velRosto = Math.max(Math.abs(d) / dt / D2R, velRosto * Math.exp(-dt / 0.15)); yawAntes = y;
      }
      if (op.modo() === 'vr' || pc()) {
        const lado = Math.abs(fx) > 0.6 ? Math.sign(fx) : 0; giroEspera -= dt;
        if (lado && (lado !== giroSentido || giroEspera <= 0)) { vira(lado * PASSO); giroEspera = lado !== giroSentido ? 0.55 : 0.35; }
        giroSentido = lado;
      } else op.rig.rotation.y -= fx * 1.3 * dt;
    },
    /** a cada quadro, depois do menu do olhar do simulador. menuAberto: o menu do olhar está na tela */
    quadro: (dt, menuAberto) => mesa.quadro(dt, !!menuAberto),
    /** a mira está na mesa (ou na aba dela)? Então o simulador não aciona os alvos da cena */
    naMesa: () => mesa.mirando(),
    /** comandando pelo PC, olhar não aciona nada: só o clique */
    soNoClique,
    pcVivo: vivo, sinalDado: () => ultimo, velRosto: () => velRosto, mesa, sala,
    /** ao entrar, ao sair e ao trocar o modo de comando */
    limpar() { limpar(); ultimo = ''; mesa.fecha(); },
  };
}
