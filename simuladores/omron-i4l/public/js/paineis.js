/**
 * Front Panel do robô e Pendant T20 desenhados em SVG, com as funções descritas no manual do i4L (1-2-3) e na
 * apostila Omron Nível 1 (2.5, 2.6 e Aula 3). O desenho do T20 é uma interpretação (não há foto no material).
 */
const svg = (s) => s;
export function criaFrontPanel(el, cmd) {
  el.innerHTML = svg(`<svg viewBox="0 0 304 178" role="img" aria-label="Front Panel do robô">
  <defs><radialGradient id="fpCog" cx="38%" cy="32%"><stop offset="0" stop-color="#ff7a6b"/><stop offset="1" stop-color="#a3120b"/></radialGradient>
  <linearGradient id="fpPl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6067"/><stop offset="1" stop-color="#3f444a"/></linearGradient></defs>
  <rect x="2" y="2" width="300" height="174" rx="12" fill="url(#fpPl)" stroke="#23262a" stroke-width="3"/>
  ${[[14, 14], [290, 14], [14, 164], [290, 164]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#9aa0a6" stroke="#222"/>`).join('')}
  <g fill="#e9ecef" font-family="Arial" font-size="9" font-weight="700" text-anchor="middle">
    <text x="42" y="30">MANUAL</text><text x="98" y="30">AUTO</text><text x="70" y="158">MODE</text>
    <text x="152" y="158">HIGH POWER</text><text x="152" y="30">SYSTEM 24V</text><text x="238" y="24">E-STOP</text></g>
  <path d="M36 38 l0 12 M30 44 l12 0" stroke="#e9ecef" stroke-width="2"/><path d="M92 38 l12 6 l-12 6 z" fill="#e9ecef"/>
  <g class="clic" id="fpChave"><circle cx="70" cy="98" r="30" fill="#c9cdd1" stroke="#1d1f22" stroke-width="3"/><g id="fpChaveG"><rect x="63" y="64" width="14" height="50" rx="5" fill="#17191c"/><rect x="68" y="68" width="4" height="14" fill="#e9ecef"/></g></g>
  <circle id="fpLed" cx="152" cy="44" r="6" fill="#143a1e" stroke="#111"/>
  <g class="clic" id="fpHP"><rect x="126" y="70" width="52" height="52" rx="6" fill="#1b1d20" stroke="#0c0d0e" stroke-width="3"/><rect id="fpHPl" x="133" y="77" width="38" height="38" rx="4" fill="#6b5a2a"/></g>
  <g class="clic" id="fpEstop"><circle cx="238" cy="96" r="52" fill="#f1c40f" stroke="#1d1f22" stroke-width="2"/><circle cx="238" cy="96" r="38" fill="#1d1f22"/><circle id="fpCogC" cx="238" cy="96" r="34" fill="url(#fpCog)"/><path d="M222 96 a16 16 0 1 1 6 12.5" fill="none" stroke="#fff" stroke-width="3"/><path d="M226 113 l3 -9 l7 6 z" fill="#fff"/></g>
  </svg><div class="nota" id="fpNota"></div>`);
  el.querySelector('#fpChave').onclick = () => cmd({ tipo: 'fp', acao: 'modo', v: el.dataset.modo === 'auto' ? 'manual' : 'auto' });
  el.querySelector('#fpHP').onclick = () => cmd({ tipo: 'fp', acao: 'hp' });
  el.querySelector('#fpEstop').onclick = () => cmd({ tipo: 'fp', acao: 'estop' });
  return {
    atualiza(S, t) {
      const rb = S.rb; el.dataset.modo = rb.modo;
      el.querySelector('#fpChaveG').setAttribute('transform', `rotate(${rb.modo === 'auto' ? 35 : -35} 70 98)`);
      el.querySelector('#fpLed').setAttribute('fill', rb.a24 ? '#39e06a' : '#143a1e');
      const on = rb.lamp === 1 || (rb.lamp === 2 && Math.sin(t * 9) > 0);
      el.querySelector('#fpHPl').setAttribute('fill', on ? '#ffb52e' : '#6b5a2a'); el.querySelector('#fpHPl').style.filter = on ? 'drop-shadow(0 0 6px #ffb52e)' : '';
      el.querySelector('#fpCogC').setAttribute('r', rb.es.fp ? 29 : 34);
      el.querySelector('#fpNota').textContent = rb.es.fp ? 'E-STOP travado: clique de novo para destravar.' : rb.lamp === 2 ? (rb.modo === 'manual' ? 'Pedido de High Power: segure o botão de habilitação do T20 no meio.' : `High Power pedido: aperte o botão piscando (${rb.tPed.toFixed(0)} s).`) : rb.hp === 2 ? 'High Power ligado: o botão desliga.' : 'Chave Manual/Auto · botão High Power com lâmpada âmbar · E-STOP de dois canais.';
    },
  };
}

const EIXOS = ['X1', 'Y2', 'Z3', 'RX4', 'RY5', 'RZ6'], MODOS = ['comp', 'joint', 'world', 'tool', 'free'], NOME = { comp: 'COMP', joint: 'JOINT', world: 'WORLD', tool: 'TOOL', free: 'FREE' };
export function criaT20(el, cmd, vars) {
  const st = { tela: 'home1', modo: 'comp', vel: 20, slow: false, sel: 0, io: 'out', msg: '', hold: null };
  const tecla = (k, x, y, w, h, txt, cor = '#2b3037', ft = 11) => `<g class="clic" data-k="${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${cor}" stroke="#0b0c0e" stroke-width="1.5"/><text x="${x + w / 2}" y="${y + h / 2 + ft * 0.36}" text-anchor="middle" font-family="Arial" font-size="${ft}" font-weight="700" fill="#eef1f4" pointer-events="none">${txt}</text></g>`;
  let k = '';
  for (let i = 0; i < 4; i++) k += tecla('f' + (i + 1), 118 + i * 72, 232, 64, 26, 'F' + (i + 1), '#3a4048');
  k += tecla('menu', 24, 280, 62, 32, 'MENU') + tecla('ok', 24, 320, 62, 32, 'OK', '#1f6f3f') + tecla('cancel', 24, 360, 62, 32, 'CANCEL', '#6a2f2a', 10);
  k += tecla('cima', 128, 280, 40, 32, '▲') + tecla('esq', 94, 320, 40, 32, '◀') + tecla('dir', 162, 320, 40, 32, '▶') + tecla('baixo', 128, 360, 40, 32, '▼');
  k += tecla('velm', 218, 280, 48, 32, 'SPD −', '#2b3037', 10) + tecla('velp', 270, 280, 48, 32, 'SPD +', '#2b3037', 10) + tecla('slow', 218, 320, 48, 32, 'SLOW', '#2b3037', 10) + tecla('jogmode', 270, 320, 48, 32, 'JOG<tspan x="294" dy="10">MODE</tspan>', '#2b3037', 9) + tecla('selrobo', 218, 360, 100, 32, 'SEL ROBOT', '#2b3037', 10);
  EIXOS.forEach((e, i) => { const y = 252 + i * 24; k += tecla('m' + i, 372, y, 40, 21, '−', '#39424d', 14) + `<text x="434" y="${y + 15}" text-anchor="middle" font-family="Arial" font-size="10.5" font-weight="700" fill="#cfd5db">${e}</text>` + tecla('p' + i, 456, y, 40, 21, '+', '#39424d', 14); });
  el.innerHTML = svg(`<svg viewBox="0 0 520 404" role="img" aria-label="Pendant T20">
  <defs><linearGradient id="t20C" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f46"/><stop offset="1" stop-color="#22262b"/></linearGradient><radialGradient id="t20E" cx="38%" cy="32%"><stop offset="0" stop-color="#ff7a6b"/><stop offset="1" stop-color="#a3120b"/></radialGradient></defs>
  <path d="M30 6 H490 a24 24 0 0 1 24 24 V374 a24 24 0 0 1 -24 24 H30 a24 24 0 0 1 -24 -24 V30 a24 24 0 0 1 24 -24 z" fill="url(#t20C)" stroke="#0d0e10" stroke-width="3"/>
  <rect x="106" y="24" width="308" height="200" rx="8" fill="#0d0f12" stroke="#000" stroke-width="2"/><g id="t20Tela"></g>
  <g class="clic" data-k="estop"><circle cx="466" cy="60" r="38" fill="#f1c40f" stroke="#111" stroke-width="2"/><circle id="t20Cog" cx="466" cy="60" r="27" fill="url(#t20E)" stroke="#5c0a06" stroke-width="2"/></g>
  <g font-family="Arial" font-size="9" font-weight="700" fill="#cfd5db"><circle id="ledAce" cx="34" cy="44" r="6"/><text x="46" y="47">ACE</text><circle id="ledErr" cx="34" cy="66" r="6"/><text x="46" y="69">ERR</text><circle id="ledJog" cx="34" cy="88" r="6"/><text x="46" y="91">JOG</text>
  <text x="52" y="238" text-anchor="middle">ROBOT</text><text x="52" y="248" text-anchor="middle">POWER</text></g>
  <g class="clic" data-k="power"><circle cx="52" cy="190" r="30" fill="#1b1d20" stroke="#0b0c0e" stroke-width="2"/><circle id="t20Pw" cx="52" cy="190" r="22" fill="#1d4d2c"/><path d="M52 176 v12 M43 181 a12 12 0 1 0 18 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
  ${k}</svg>
  <div class="t20-enable"><span>Botão de habilitação (traseira, 3 posições):</span><button data-en="0" class="ativa">Solto</button><button data-en="1">Meio · habilita</button><button data-en="2">Apertado até o fim</button></div>`);
  const tela = el.querySelector('#t20Tela');
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${o.mono ? 'Consolas, monospace' : 'Arial'}" font-size="${o.tam || 11}" font-weight="${o.b ? 700 : 400}" fill="${o.cor || '#dfe6ee'}" text-anchor="${o.a || 'start'}">${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
  let S = null;
  const locs = () => vars().filter((v) => v.t === 'loc' || v.t === 'pp');
  const FS = { home1: ['Disp', 'Loc', 'I/O', 'Next'], home2: ['Frame', 'Tool', 'Maint', 'Next'], world: ['Disp', '', 'Grip', 'Back'], joint: ['Disp', '', 'Grip', 'Back'], loc: ['Here', 'Move', 'Appro', 'Back'], io: ['In', 'Out', 'Soft', 'Back'], tool: ['', '', '', 'Back'], frame: ['', '', '', 'Back'], maint: ['ClrErr', '', '', 'Back'] };
  const TIT = { home1: 'Home 1', home2: 'Home 2', world: 'Location · World', joint: 'Location · Joint', loc: 'Locations', io: 'Digital I/O', tool: 'Tool', frame: 'Frame', maint: 'Maintenance' };
  function desenha() {
    if (!S) return; const rb = S.rb; let h = '';
    if (!rb.a24 || rb.fase !== 'ok' || !S.cfg.pendante) { tela.innerHTML = !S.cfg.pendante ? T(260, 128, 'T20 desconectado (jumper no XMCP)', { a: 'middle', cor: '#7b8794' }) : rb.fase === 'off' ? '' : T(260, 128, 'Aguardando o controlador…', { a: 'middle', cor: '#7b8794' }); return; }
    h += `<rect x="110" y="28" width="300" height="20" fill="#1f4f8a"/>` + T(260, 42, TIT[st.tela], { a: 'middle', b: 1, tam: 12, cor: '#fff' });
    h += `<rect x="110" y="50" width="52" height="124" fill="#171b20"/>` + T(136, 64, 'Jog Mode', { a: 'middle', tam: 8.5, cor: '#8f9ba8' }) + T(136, 84, NOME[st.modo], { a: 'middle', b: 1, tam: 11.5, cor: st.modo === 'comp' ? '#7fd3ff' : '#ffd166' });
    h += T(136, 110, rb.modo === 'auto' ? 'AUTO' : 'MANUAL', { a: 'middle', tam: 9, cor: '#8f9ba8' }) + T(136, 128, rb.hp === 2 ? 'PWR ON' : 'PWR OFF', { a: 'middle', tam: 9, b: 1, cor: rb.hp === 2 ? '#5fe08a' : '#c98f8f' }) + T(136, 146, rb.righty ? 'RIGHTY' : 'LEFTY', { a: 'middle', tam: 8.5, cor: '#8f9ba8' });
    const v = st.modo === 'comp' ? rb.vel : st.vel;
    h += `<rect x="358" y="50" width="52" height="124" fill="#171b20"/>` + T(384, 64, 'Speed', { a: 'middle', tam: 8.5, cor: '#8f9ba8' }) + `<rect x="376" y="70" width="16" height="74" fill="#0b0d10" stroke="#3a4350"/><rect x="377" y="${71 + 72 * (1 - v / 100)}" width="14" height="${72 * v / 100}" fill="#39b0ff"/>` + (st.slow ? `<line x1="372" y1="${71 + 72 * 0.8}" x2="396" y2="${71 + 72 * 0.8}" stroke="#ff3b30" stroke-width="2"/>` : '') + T(384, 156, v + ' %', { a: 'middle', b: 1, tam: 10 }) + T(384, 170, 'Robot 1', { a: 'middle', tam: 8.5, cor: '#8f9ba8' });
    const x0 = 170, lin = (i, a, b, sel) => (sel ? `<rect x="166" y="${56 + i * 15}" width="188" height="14" fill="#274a73"/>` : '') + T(x0, 67 + i * 15, a, { tam: 10.5, mono: 1, cor: '#aeb9c5' }) + T(350, 67 + i * 15, b, { tam: 10.5, mono: 1, a: 'end' });
    if (st.tela === 'home1' || st.tela === 'home2') { [['Robot', rb.nome], ['High Power', rb.hp === 2 ? 'ON' : rb.hp === 1 ? 'REQUEST' : 'OFF'], ['Mode', rb.modo === 'auto' ? 'AUTO' : 'MANUAL'], ['E-STOP', rb.estop ? 'OPEN' : 'OK'], ['Calibrated', rb.calib ? 'YES' : 'NO'], ['Task 0', (S.tar.find((x) => x.n === 0) || {}).p || '-']].forEach(([a, b], i) => { h += lin(i, a, b); }); }
    else if (st.tela === 'world') ['X', 'Y', 'Z', 'y', 'p', 'r'].forEach((n, i) => { h += lin(i, n, rb.h[i].toFixed(3) + (i < 3 ? ' mm' : ' °')); });
    else if (st.tela === 'joint') ['J1', 'J2', 'J3', 'J4'].forEach((n, i) => { h += lin(i, n, rb.q[i].toFixed(3) + (i === 2 ? ' mm' : ' °')); });
    else if (st.tela === 'loc') { const L = locs(); st.sel = Math.max(0, Math.min(L.length - 1, st.sel)); const ini = Math.max(0, Math.min(st.sel - 3, L.length - 7)); L.slice(ini, ini + 7).forEach((x, i) => { h += lin(i, x.n, x.v.slice(0, 3).map((n) => n.toFixed(0)).join(' '), ini + i === st.sel); }); if (!L.length) h += lin(0, '(sem locations)', ''); }
    else if (st.tela === 'io') { const base = st.io === 'out' ? 1 : st.io === 'in' ? 1001 : 2001, bits = st.io === 'out' ? S.io.o : st.io === 'in' ? S.io.i.slice(0, 8) : null; st.sel = Math.max(0, Math.min(7, st.sel)); for (let i = 0; i < 8; i++) { const on = bits ? bits[i] === '1' : S.io.soft.includes(base + i); h += lin(i, (st.io === 'in' ? 'IN  ' : st.io === 'out' ? 'OUT ' : 'SOFT ') + (base + i), on ? 'ON' : 'off', i === st.sel); } }
    else if (st.tela === 'tool') ['X', 'Y', 'Z', 'y', 'p', 'r'].forEach((n, i) => { h += lin(i, 'TOOL ' + n, rb.tool[i].toFixed(3)); });
    else if (st.tela === 'frame') h += lin(0, 'Nenhum frame definido', '');
    else if (st.tela === 'maint') { [['eV+', '6.102C (sim)'], ['Controller', 'i4L-iCS Rev B'], ['Last error', rb.erro.cod || 'none']].forEach(([a, b], i) => { h += lin(i, a, b); }); h += T(170, 67 + 4 * 15, (rb.erro.msg || '').slice(0, 34), { tam: 9.5, cor: '#ffb4ab' }); }
    const aviso = st.msg || (rb.lamp === 2 && rb.modo === 'manual' ? 'Press and hold enable switch' : rb.lamp === 2 ? 'Press HIGH POWER on front panel' : rb.erro.cod && rb.hp !== 2 ? rb.erro.msg : rb.lim ? `Limite da junta ${rb.lim}` : '');
    h += `<rect x="110" y="176" width="300" height="18" fill="#10141a"/>` + T(116, 189, (aviso || '').slice(0, 52), { tam: 10, cor: '#ffd166' });
    FS[st.tela].forEach((f, i) => { h += `<rect x="${118 + i * 72}" y="198" width="64" height="20" rx="3" fill="${f ? '#2d5f9e' : '#1a1f26'}"/>` + T(150 + i * 72, 212, f, { a: 'middle', b: 1, tam: 10.5, cor: '#fff' }); });
    tela.innerHTML = h;
    el.querySelector('#ledAce').setAttribute('fill', '#39e06a'); el.querySelector('#ledErr').setAttribute('fill', rb.erro.cod && (rb.hp !== 2) ? '#ff3b30' : '#3a1512'); el.querySelector('#ledJog').setAttribute('fill', st.modo !== 'comp' ? '#ffb52e' : '#3a3110');
    el.querySelector('#t20Pw').setAttribute('fill', rb.hp === 2 ? '#39e06a' : rb.hp === 1 && Math.sin(Date.now() / 110) > 0 ? '#39e06a' : '#1d4d2c'); el.querySelector('#t20Cog').setAttribute('r', rb.es.pend ? 22 : 27);
    el.querySelectorAll('[data-en]').forEach((b) => b.classList.toggle('ativa', +b.dataset.en === rb.enable));
  }
  const avisa = (m) => { st.msg = m; clearTimeout(st.tm); st.tm = setTimeout(() => { st.msg = ''; }, 3500); };
  const setModo = (m) => { st.modo = m; cmd({ tipo: 'pend', acao: 'modo', v: m }); };
  async function aperta(kk, baixo) {
    if (!S || !S.cfg.pendante) return;
    const eixo = /^[mp](\d)$/.exec(kk);
    if (eixo) {
      const i = +eixo[1], sinal = kk[0] === 'p' ? 1 : -1;
      if (!baixo) { if (st.modo !== 'free') cmd({ tipo: 'pend', acao: 'jog' }); return; }
      if (st.modo === 'comp') return avisa('COMP: o programa/ACE comanda. Use JOG MODE.');
      if (st.modo === 'free') { if (i > 3) return; cmd({ tipo: 'pend', acao: 'free', j: i, v: sinal > 0 }); return avisa(sinal > 0 ? `J${i + 1} livre: mova com a mão (aba Bancada)` : `J${i + 1} de volta ao servo`); }
      if (st.modo === 'joint' && i > 3) return avisa('Este robô tem 4 juntas');
      if (st.modo !== 'joint' && (i === 3 || i === 4)) return avisa('RX e RY não existem num SCARA');
      const r = await cmd({ tipo: 'pend', acao: 'jog', eixo: i, sinal, pct: st.vel }, true); if (r && !r.ok) avisa(r.msg || 'não foi possível'); return;
    }
    if (kk === 'f2' && st.tela === 'loc' || kk === 'f3' && st.tela === 'loc') { const L = locs()[st.sel]; if (!L) return; if (!baixo) return cmd({ tipo: 'jogTo', on: false }); const r = await cmd({ tipo: 'jogTo', on: true, nome: L.n, appro: kk === 'f3' ? 50 : 0, pct: st.vel }, true); if (r && !r.ok) avisa(r.msg); return; }
    if (!baixo) return;
    if (kk === 'estop') return cmd({ tipo: 'pend', acao: 'estop' });
    if (kk === 'power') { const r = await cmd({ tipo: 'pend', acao: 'power' }, true); if (r && r.msg) avisa(r.msg); return; }
    if (kk === 'menu') { st.tela = 'home1'; return; }
    if (kk === 'jogmode') return setModo(MODOS[(MODOS.indexOf(st.modo) + 1) % MODOS.length]);
    if (kk === 'slow') { st.slow = !st.slow; if (st.slow) st.vel = Math.min(st.vel, 20); return; }
    if (kk === 'velp' || kk === 'velm') { const d = (kk === 'velp' ? 1 : -1) * (st.slow ? 1 : 5); if (st.modo === 'comp') return cmd({ tipo: 'vel', v: Math.max(1, Math.min(100, S.rb.vel + d)) }); st.vel = Math.max(1, Math.min(st.slow ? 20 : 100, st.vel + d)); return; }
    if (kk === 'cima') { st.sel = Math.max(0, st.sel - 1); return; } if (kk === 'baixo') { st.sel++; return; }
    if (kk === 'cancel') { st.msg = ''; cmd({ tipo: 'bancada', acao: 'zeraErro' }); if (!st.tela.startsWith('home')) st.tela = 'home1'; return; }
    if (kk === 'ok') { st.msg = ''; if (st.tela === 'io' && st.io !== 'in') return cmd({ tipo: 'sinal', n: (st.io === 'out' ? 1 : 2001) + st.sel }); return cmd({ tipo: 'bancada', acao: 'zeraErro' }); }
    if (kk === 'selrobo') return avisa('Só há o Robot 1 neste controlador');
    const f = +kk[1];
    if (st.tela === 'home1') { st.tela = ['world', 'loc', 'io', 'home2'][f - 1]; st.sel = 0; }
    else if (st.tela === 'home2') st.tela = ['frame', 'tool', 'maint', 'home1'][f - 1];
    else if (f === 4) st.tela = 'home1';
    else if (st.tela === 'world' || st.tela === 'joint') { if (f === 1) st.tela = st.tela === 'world' ? 'joint' : 'world'; else if (f === 3) cmd({ tipo: 'sinal', n: 1 }); }
    else if (st.tela === 'loc' && f === 1) { const L = locs()[st.sel]; if (L) { cmd({ tipo: 'var', acao: 'aqui', nome: L.n }); avisa(`HERE ${L.n} gravada`); } }
    else if (st.tela === 'io') { st.io = ['in', 'out', 'soft'][f - 1]; st.sel = 0; }
    else if (st.tela === 'maint' && f === 1) cmd({ tipo: 'bancada', acao: 'zeraErro' });
  }
  el.querySelectorAll('[data-k]').forEach((g) => {
    g.addEventListener('pointerdown', (e) => { e.preventDefault(); st.hold = g.dataset.k; g.style.opacity = 0.6; aperta(g.dataset.k, true); });
    const solta = () => { if (st.hold === g.dataset.k) { st.hold = null; aperta(g.dataset.k, false); } g.style.opacity = 1; };
    g.addEventListener('pointerup', solta); g.addEventListener('pointerleave', solta); g.addEventListener('pointercancel', solta);
  });
  el.querySelectorAll('[data-en]').forEach((b) => { b.onclick = () => cmd({ tipo: 'pend', acao: 'enable', v: +b.dataset.en }); });
  return { st, atualiza(s) { S = s; if (s.rb.pend !== st.modo && s.rb.pend === 'comp' && st.modo !== 'comp' && !s.cfg.pendante) st.modo = 'comp'; desenha(); } };
}
