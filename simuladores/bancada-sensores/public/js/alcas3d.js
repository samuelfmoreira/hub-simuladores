// Ajuste dos controles do sensor com o mouse, no 3D: arrastar o trimpot ou o botão giratório, clicar na chave, no
// Teach, na tampa e nas teclas do amplificador de fibra. Usado pelo estúdio do sensor (a bancada tem o seu, igual).
import * as THREE from 'three';

/** o = { dom, camera, controles, alcas(): malhas, estado(): estação, sensor(): modelo, enviar(comando), dica(texto ou null, malha) } */
export function ligarAlcas(o) {
  const raio = new THREE.Raycaster(), mouse = new THREE.Vector2(), v3 = new THREE.Vector3(), lim01 = (v) => Math.max(0, Math.min(1, v)); let arr = null, sobre = null;
  const acerta = (ev) => { const r = o.dom.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); raio.setFromCamera(mouse, o.camera); let melhor = null, dm = Infinity; for (const h of raio.intersectObjects(o.alcas())) { const d = raio.ray.distanceSqToPoint(h.object.getWorldPosition(v3)); if (d < dm) { dm = d; melhor = h.object; } } return melhor; };      // com duas alças na mira, vale a de centro mais perto do clique
  function texto(m) {
    const a = m.userData.alca, e = o.estado(), s = o.sensor(); if (!e || !s) return null;
    if (a.tipo === 'fonte') return e.energ ? 'Fonte 24 V DC <b>ligada</b> · clique para desligar' : 'Fonte 24 V DC <b>desligada</b> · clique para ligar';
    if (a.tipo === 'trim') return `Trimpot de sensibilidade: <b>${Math.round(e.trim * 100)} %</b> · arraste para os lados`;
    if (a.tipo === 'chave') return `Chave de operação: <b>${e.modo === 'D' ? 'D·ON (liga sem luz)' : 'L·ON (liga com luz)'}</b> · clique para trocar`;
    if (a.tipo === 'pot') return `Sensibilidade: <b>alcance de ${String(Math.round(e.capMm * 10) / 10).replace('.', ',')} mm</b> · arraste para os lados`;
    if (a.tipo === 'teach') return s.tipo === 'bgs' ? `Teach-Turn: corte em <b>${Math.round(e.dset)} mm</b> · arraste para girar · clique para o Teach com o objeto na frente` : `Ajuste de sensibilidade: <b>${Math.round(e.trim * 100)} %</b> · arraste para girar${s.ajuste === 'teach-turn' ? ' · clique para o Teach' : ''}`;
    if (a.tipo === 'tampa') return a.amp.aberta ? 'Tampa do amplificador · clique para fechar' : 'Tampa do amplificador · <b>clique para abrir</b> e chegar nas teclas';
    return a.amp.aberta ? `Tecla <b>${{ UP: '▲ sobe o limiar', DOWN: '▼ desce o limiar', MODE: 'MODE', LD: 'L/D', TUNE: 'TUNE (Smart Tuning)' }[a.tecla]}</b> · clique` : 'Abra a tampa para usar as teclas';
  }
  o.dom.addEventListener('pointerdown', (ev) => {
    const m = acerta(ev), e = o.estado(), s = o.sensor(); if (!m || !e || !s) return;
    const a = m.userData.alca; arr = { m, a, x0: ev.clientX, moveu: false, ult: null, v0: a.tipo === 'pot' ? e.cap : a.tipo === 'teach' && s.tipo === 'bgs' ? e.dset : e.trim };
    o.controles.enabled = false; ev.stopImmediatePropagation();
  }, true);
  o.dom.addEventListener('pointermove', (ev) => { if (arr) return; sobre = acerta(ev); o.dom.style.cursor = sobre ? 'pointer' : ''; });
  window.addEventListener('pointermove', (ev) => {
    if (!arr) return; const dx = ev.clientX - arr.x0, a = arr.a, s = o.sensor(); if (!s) return;
    if (Math.abs(dx) > 3) arr.moveu = true; if (!arr.moveu) return;
    let c = null;
    if (a.tipo === 'trim' || (a.tipo === 'teach' && s.tipo !== 'bgs')) c = { campo: 'trim', valor: Math.round(lim01(arr.v0 + dx / 220) * 100) / 100 };
    else if (a.tipo === 'pot') c = { campo: 'cap', valor: Math.round(lim01(arr.v0 + dx / 220) * 100) / 100 };
    else if (a.tipo === 'teach') c = { campo: 'dset', valor: Math.round(Math.max(s.dmin || 0, Math.min(s.dn, arr.v0 + (dx / 220) * (s.dn - (s.dmin || 0))))) };
    if (c && c.valor !== arr.ult) { arr.ult = c.valor; o.enviar(Object.assign({ cmd: 'ajuste' }, c)); }
  });
  window.addEventListener('pointerup', () => {
    if (!arr) return; const a = arr.a, e = o.estado(), s = o.sensor();
    if (!arr.moveu && e && s) {
      if (a.tipo === 'fonte') o.enviar({ cmd: 'fonteAlternar' });
      else if (a.tipo === 'chave') o.enviar({ cmd: 'ajuste', campo: 'modo', valor: e.modo === 'D' ? 'L' : 'D' });
      else if (a.tipo === 'teach' && s.ajuste === 'teach-turn') o.enviar({ cmd: 'teach' });
      else if (a.tipo === 'tampa') a.amp.tampa(!a.amp.aberta);
      else if (a.tipo === 'tecla') { if (a.amp.aberta) o.enviar({ cmd: 'tecla', tecla: a.tecla }); else a.amp.tampa(true); }
    }
    sobre = arr.m; arr = null; o.controles.enabled = true;
  });
  /** Chame a cada quadro: mantém a dica em cima do controle. */
  return () => { let m = arr ? arr.m : sobre; if (m && !o.alcas().includes(m)) { arr = null; sobre = null; m = null; o.controles.enabled = true; } o.dica(m ? texto(m) : null, m); };
}
