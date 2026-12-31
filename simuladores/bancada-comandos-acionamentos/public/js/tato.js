/* Laboratório de Acionamentos - tato: o que se sente ao apertar. Estalo da tecla (descendo e subindo), bip do instrumento, clique da chave rotativa e
 * vibração no celular. Os sons são feitos na hora, sem arquivos. Só toca logo depois de um toque do usuário; dá para desligar em Mais. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; let ac = null, saida = null, ruido = null, ult = -1e9, on = true; const agora = () => (g.performance ? performance.now() : Date.now());
  try { on = localStorage.getItem('lab/som') !== '0'; } catch (e) { /* sem armazenamento */ }
  for (const ev of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'pointermove']) g.addEventListener && g.addEventListener(ev, (e) => { if (ev !== 'pointermove' || e.buttons) ult = agora(); }, { capture: true, passive: true });
  function pronto() {
    if (!on || agora() - ult > 1500) return false;
    try { if (!ac) { ac = new (g.AudioContext || g.webkitAudioContext)(); saida = ac.createDynamicsCompressor(); saida.connect(ac.destination); ruido = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume(); return true; } catch (e) { return false; }
  }
  /** batida: ruído filtrado curto (o plástico) e uma nota grave que cai (a massa da tecla) */
  function batida(f, q, dur, vol, grave, volG, t = 0) {
    const t0 = ac.currentTime + 0.001 + t, s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = ruido; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(vol, t0); a.gain.exponentialRampToValueAtTime(0.0008, t0 + dur); s.connect(b).connect(a).connect(saida); s.start(t0, Math.random() * 0.05, dur + 0.02);
    if (grave) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(grave, t0); o.frequency.exponentialRampToValueAtTime(grave * 0.55, t0 + dur * 2); v.gain.setValueAtTime(volG, t0); v.gain.exponentialRampToValueAtTime(0.0008, t0 + dur * 2.2); o.connect(v).connect(saida); o.start(t0); o.stop(t0 + dur * 2.4); }
  }
  const nota = (f, dur, vol, t = 0) => { const t0 = ac.currentTime + 0.004 + t, o = ac.createOscillator(), v = ac.createGain(); o.type = 'square'; o.frequency.value = f; v.gain.setValueAtTime(0.0001, t0); v.gain.linearRampToValueAtTime(vol, t0 + 0.003); v.gain.setValueAtTime(vol, t0 + dur); v.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.006); o.connect(v).connect(saida); o.start(t0); o.stop(t0 + dur + 0.02); };
  const treme = (p) => { try { if (on && g.navigator && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* aparelho sem vibração */ } };
  const T = SIM.tato = {
    get on() { return on; }, set on(v) { on = !!v; try { localStorage.setItem('lab/som', on ? '1' : '0'); } catch (e) { /* sem armazenamento */ } },
    /** tecla de borracha dos instrumentos */
    desce() { treme(14); if (pronto()) batida(2100, 0.9, 0.016, 0.5, 190, 0.26); }, sobe() { treme(6); if (pronto()) batida(3300, 1.1, 0.010, 0.26, 260, 0.1); },
    /** bip do instrumento: um curto confirma; dois, a função de segurar */
    bip(n = 1) { if (pronto()) for (let i = 0; i < n; i++) nota(2730, 0.055, 0.028, i * 0.105); if (n > 1) treme([18, 60, 18]); },
    /** encaixe de cada posição da chave rotativa */
    chave() { treme(10); if (pronto()) { batida(1500, 1.4, 0.014, 0.55, 140, 0.34); batida(2600, 1.2, 0.008, 0.2, 0, 0, 0.018); } },
    /** alavanca do alicate: a mola cedendo, e a garra que bate ao fechar */
    mola() { treme(10); if (pronto()) { batida(700, 0.7, 0.05, 0.16, 0, 0); batida(1700, 1, 0.012, 0.2, 170, 0.1); } }, garra() { treme([22, 14, 8]); if (pronto()) { batida(1150, 0.8, 0.026, 0.8, 120, 0.5); batida(2900, 1.2, 0.01, 0.35, 0, 0, 0.007); batida(1900, 1, 0.012, 0.18, 0, 0, 0.034); } },
    /** botão de 22 mm, teclas do inversor e alavancas */
    botao(baixo) { treme(baixo ? 16 : 8); if (pronto()) batida(baixo ? 1300 : 1900, 1, baixo ? 0.022 : 0.014, baixo ? 0.5 : 0.3, baixo ? 130 : 210, baixo ? 0.32 : 0.12); }, estalo() { treme(24); if (pronto()) { batida(900, 0.8, 0.03, 0.75, 95, 0.5); batida(2400, 1.2, 0.012, 0.35, 0, 0, 0.012); } },
  };
  // a chave do multímetro e a do alicate estalam a cada posição
  for (const [f, tp, q] of [['giraMulti', 'multi', (s) => SIM.mmPos(s.modo)], ['giraAlic', 'alic', (s) => s.pos]]) { const antes = SIM[f]; SIM[f] = (b, p) => { const a = q(b.porTipo(tp).st), r = antes(b, p); if (q(b.porTipo(tp).st) !== a) T.chave(); return r; }; }

  /** funções que pedem a tecla segura por mais tempo; as outras agem assim que a tecla desce */
  const LONGA = { mmtec: { RANGE: 1, HOLD: 1, CREST: 1, REC: 1 }, altec: { FUNC: 1, HOLD: 1, RAN: 1 } };
  /** tecla do instrumento: c.tecla faz ela afundar no 3D. A função longa entra com o dedo ainda na tecla, como no aparelho */
  SIM.dedo = (b, c, tipo, k, baixo) => {
    const faz = (l) => { if ((tipo === 'mmtec' ? SIM.teclaMulti : SIM.teclaAlic)(b, k, l)) T.bip(l ? 2 : 1); }, L = LONGA[tipo][k];
    if (baixo) { clearTimeout(c.tLonga); c.tecla = k; c.fezLonga = false; T.desce(); if (L) c.tLonga = setTimeout(() => { c.fezLonga = true; faz(true); }, 700); else faz(false); } else if (c.tecla) { clearTimeout(c.tLonga); c.tecla = null; T.sobe(); if (L && !c.fezLonga) faz(false); }
  };
  /** mola da tecla: desce rápido, volta passando um pouco do ponto */
  SIM.mola = () => { let v = 0, w = 0; return (alvo) => { if (alvo) { v += (1 - v) * 0.62; w = 0; } else { w = (w - v * 0.55) * 0.55; v += w; if (Math.abs(v) < 0.004 && Math.abs(w) < 0.004) v = w = 0; } return v; }; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
