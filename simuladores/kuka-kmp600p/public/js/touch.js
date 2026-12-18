// Touchscreen da KMP 600P (manual 2.2.6, Fig. 2-12 a 2-17): Home, Controle, Meios de trabalho, Estado e Configurações.
// As telas do manual estão em inglês; a página de configurações troca o idioma, como no equipamento.
const T = {
  en: { locating: 'Locating......', located: 'Located', notask: 'No task', light: 'Light control', rackqr: 'Rack QR code assist light', groundqr: 'Ground QR code assist light', charge: 'Charging control',
    basic: 'Basic information', soft: 'Software version', bat: 'Battery information', loc: 'Locating information', motor: 'Motor temperature', oper: 'Operating data', g5: '5G configuration status', server: 'Server configuration status',
    mode: 'Control mode', errors: 'List of Errors', safety: 'Safety status', sensor: 'Sensor state', lang: 'Language', volume: 'Volume', restart: 'Restart system', noerr: 'No errors', auto: 'Automatic', maint: 'Maintenance', brake: 'Brake release', none: 'Waiting for Start', starting: 'Starting…', standby: 'Standby · press Start' },
  pt: { locating: 'Localizando......', located: 'Localizada', notask: 'Sem tarefa', light: 'Controle das fitas de LED', rackqr: 'Luz de assistência · QR do rack', groundqr: 'Luz de assistência · QR do piso', charge: 'Controle de carregamento',
    basic: 'Informações básicas', soft: 'Versão de software', bat: 'Informações da bateria', loc: 'Informações de localização', motor: 'Temperatura do motor', oper: 'Dados operacionais', g5: 'Status da configuração 5G', server: 'Status da configuração do servidor',
    mode: 'Modo de controle', errors: 'Lista de erros', safety: 'Status de segurança', sensor: 'Estado dos sensores', lang: 'Idioma', volume: 'Volume', restart: 'Reiniciar o sistema', noerr: 'Sem erros', auto: 'Automático', maint: 'Manutenção', brake: 'Liberação do freio', none: 'Aguardando Iniciar', starting: 'Inicializando…', standby: 'Stand-by · pressione Iniciar' },
};
const IC = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
  ctrl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><path d="M9 13V8.5a1.2 1.2 0 012.4 0V12l3.6.8c.8.2 1.3.9 1.2 1.7l-.4 3.5H10l-2.2-3.4"/></svg>',
  meios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="3" width="12" height="18" rx="2.5"/><circle cx="12" cy="12" r="3"/></svg>',
  estado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="14" height="17" rx="1.5"/><path d="M7 8h8M7 12h5M7 16h3"/><circle cx="17" cy="17" r="4" fill="#303236"/><path d="M15.2 17l1.3 1.3 2.3-2.5"/></svg>',
  config: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/></svg>',
  wifi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10a12 12 0 0116 0M7 13.5a7.5 7.5 0 0110 0M10 17a3 3 0 014 0"/></svg>',
  som: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10v4h3l4 3V7l-4 3z"/><path d="M15 9a4 4 0 010 6M17.5 7a7 7 0 010 10"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s6-5.5 6-10a6 6 0 10-12 0c0 4.500 6 10 6 10z"/><circle cx="12" cy="11" r="2"/></svg>',
  nuvem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.500 1.500A3.500 3.500 0 007 18z"/><path d="M9.500 13.500l2 2 3.500-3.500"/></svg>',
};
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function montarTouch(el, comando) {
  let pag = 'home', sub = null, folha2 = false, ultimo = '';
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-t]'); if (!b) return; const [acao, arg, val] = b.dataset.t.split(':');
    if (acao === 'pag') { pag = arg; sub = null; folha2 = false; } else if (acao === 'sub') sub = arg; else if (acao === 'volta') sub = null; else if (acao === 'folha') folha2 = arg === '2';
    else if (acao === 'luz') comando({ tipo: 'luz', k: arg, v: val === '1' }); else if (acao === 'idioma') comando({ tipo: 'idioma', v: arg }); else if (acao === 'vol') comando({ tipo: 'volume', v: +arg });
    else if (acao === 'reiniciar') { if (confirm('Reiniciar o sistema da KMP?')) comando({ tipo: 'reiniciarSistema' }); }
    ultimo = ''; if (el._S) desenhar(el._S);
  });
  const sw = (k, on) => `<span class="t-sw"><button data-t="luz:${k}:1" class="${on ? 'sel' : ''}">☀</button><button data-t="luz:${k}:0" class="${on ? '' : 'sel'}">⊘</button></span>`;
  const lin = (txt, dir, cls = '', dt = '') => `<div class="t-lin ${cls}" ${dt ? `data-t="${dt}"` : ''}><span>${txt}</span>${dir ?? ''}</div>`;
  const kv = (pares) => `<div class="t-lista">${pares.map(([k, v]) => lin(esc(k), `<small>${esc(v)}</small>`)).join('')}</div><button class="t-volta" data-t="volta">‹</button>`;

  function desenhar(S) {
    el._S = S; const a = S.amr, F = S.fleet, L = T[a.idioma] || T.en, n = S.mapaNo;
    el.classList.toggle('off', a.energia === 'off');
    if (a.energia === 'off') { if (ultimo !== 'off') { ultimo = 'off'; el.innerHTML = '<div></div><div></div>'; } return; }
    const menu = `<div class="t-menu">${['home', 'ctrl', 'meios', 'estado', 'config'].map((p) => `<button data-t="pag:${p}" class="${pag === p ? 'sel' : ''}">${IC[p]}</button>`).join('')}</div>`;
    let corpo = '';
    if (a.energia !== 'on') corpo = `<div class="t-lin lj"><span>${a.energia === 'boot' ? L.starting : L.standby}</span></div>`;
    else if (pag === 'home') {
      const job = F.jobs.find((j) => j.code === F.atual); const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const tarefa = job ? `${job.nome} (${job.code})` : L.notask;
      corpo = `<div class="t-topo"><span class="nuvem ${F.robo.status === 2 ? 'off' : ''}">${IC.nuvem}</span>${IC.pin}${IC.som}${a.wifi ? IC.wifi : '<s>Wi-Fi</s>'}<span class="bt ${a.soc < 25 ? 'baixa' : ''}">${Math.round(a.soc)}%</span>${a.carregando ? '⚡' : ''}<span>${hora}</span></div>`
        + lin('Plant B1 · M001', '<span>ID:00001</span>') + `<div class="t-lin lj"><span>${esc(tarefa)}</span></div>`
        + lin(`<span class="${a.localizado ? 't-ok' : 't-erro'}">●</span> ${a.localizado ? L.located + ' · ' + (S.amr.noAtual || S.amr.ultimoNo) : L.locating}`, '<span class="seta" style="color:#ff6a1b">›</span>');
    } else if (pag === 'ctrl') corpo = lin(L.light, sw('fita', a.luzes.fita)) + lin(L.rackqr, sw('qrRack', a.luzes.qrRack)) + lin(L.groundqr, sw('qrPiso', a.luzes.qrPiso)) + lin(L.charge, sw('carga', a.luzes.carga));
    else if (pag === 'meios') {
      if (sub === 'basic') corpo = kv([['Model', 'KMP 600P-E-D diffDrive'], ['ID', '00001'], ['Payload', '600 kg'], ['Dimensions', '980 × 686 × 270 mm'], ['Weight', '163 kg']]);
      else if (sub === 'soft') corpo = kv([['KUKA.AMR OS', 'simulado'], ['Simulador HUB', 'v' + (S.versao || '')], ['Fleet API', 'KUKA-interface (2.16)']]);
      else if (sub === 'bat') corpo = kv([['SoC', a.soc.toFixed(1) + ' %'], ['Voltage', a.tensao.toFixed(2) + ' V'], ['Current', a.corrente.toFixed(1) + ' A'], ['Type', 'LiFePO4 · 48 V · 24 Ah'], ['Charging', a.carregando ? 'yes' : 'no'], ['Charge cycles', a.ciclosCarga]]);
      else if (sub === 'loc') corpo = kv([['Reliability', a.localizado ? '1 (reliable)' : '0 (unreliable)'], ['Node', a.noAtual || '—'], ['X', (a.x * 1000).toFixed(0) + ' mm'], ['Y', (a.y * 1000).toFixed(0) + ' mm'], ['Orientation', (a.th * 180 / Math.PI).toFixed(1) + '°'], ['Ground QR', a.sobreQR ? 'detected' : 'not detected']]);
      else if (sub === 'motor') corpo = kv([['Left drive motor', a.tempE.toFixed(1) + ' °C'], ['Right drive motor', a.tempD.toFixed(1) + ' °C'], ['Lift motor', a.tempLift.toFixed(1) + ' °C']]);
      else if (sub === 'oper') corpo = kv([['Run time', Math.round(a.horas) + ' s'], ['Mileage', a.odometro.toFixed(1) + ' m'], ['Lift times', a.liftVezes], ['Rotate times', a.giros]]);
      else if (sub === 'g5') corpo = kv([['5G module', 'not installed (Wi-Fi only)']]);
      else if (sub === 'server') corpo = kv([['Fleet server', F.robo.status === 2 ? 'disconnected' : 'connected'], ['Wi-Fi', a.wifi ? 'ok' : 'lost'], ['Robot status', `${F.robo.statusTxt} (${F.robo.status})`]]);
      else corpo = (folha2 ? [['motor', L.motor], ['oper', L.oper], ['g5', L.g5], ['server', L.server]] : [['basic', L.basic], ['soft', L.soft], ['bat', L.bat], ['loc', L.loc]]).map(([k, t]) => lin(t, '<span class="seta">›</span>', 'clic', `sub:${k}`)).join('') + `<button class="t-volta" data-t="folha:${folha2 ? 1 : 2}">${folha2 ? '‹' : '›'}</button>`;
    } else if (pag === 'estado') {
      const erros = [a.emerg && 'Emergency stop pressed', a.bumper && 'Bumper collision', a.paradaSeg && 'Protective field violated', a.precisaReset && !a.emerg && 'Reset required', a.erro && a.erro.txt, !a.localizado && a.modo === 'AUT' && 'Ground QR code not detected', a.soc < 20 && 'Battery low'].filter(Boolean);
      if (sub === 'errors') corpo = kv(erros.length ? erros.map((e, i) => [String(i + 1), e]) : [[L.noerr, '✓']]);
      else if (sub === 'safety') corpo = kv([['E-stop buttons', a.estop.map((e) => (e ? '●' : '○')).join(' ')], ['External E-stop (X21)', a.estopExterno ? 'active' : 'ok'], ['Bumper', a.bumper ? 'triggered' : 'ok'], ['Protective field', a.modo === 'AUT' ? `${a.campo_.tipo === 'appcase' ? a.campo_.nivel : a.campo_.tipo === 'giro' ? 'rotation' : 'field ' + a.campo_.nivel} · ${a.paradaSeg ? 'VIOLATED' : 'free'}` : 'muted (T1/T2)'], ['AppCase', a.appCase || '—'], ['Speed limit', a.comCarga ? '1.5 m/s (loaded)' : '2.0 m/s (unloaded)']]);
      else if (sub === 'sensor') corpo = kv([['Laser scanner front-left', a.paradaSeg ? 'OFF (field)' : 'ON'], ['Laser scanner rear-right', a.paradaSeg ? 'OFF (field)' : 'ON'], ['3D camera front / rear', a.obst ? 'obstacle' : 'clear'], ['Obstacle distance', a.dObst == null ? '> 4 m' : a.dObst.toFixed(2) + ' m'], ['Load detection switches', a.comCarga ? '1 1 (loaded)' : '0 0 (unloaded)'], ['Upward camera (rack QR)', a.rack || '—'], ['Downward camera (ground QR)', a.sobreQR ? 'code read' : 'no code']]);
      else corpo = lin(L.mode, `<span class="t-sw"><button class="${a.modo === 'MAN' ? 'sel' : ''}">🔧</button><button class="${a.modo === 'AUT' ? 'sel' : ''}">A</button></span>`) + lin(`${L.errors}${erros.length ? ` <span class="t-erro">(${erros.length})</span>` : ''}`, '<span class="seta">›</span>', 'clic', 'sub:errors') + lin(L.safety, '<span class="seta">›</span>', 'clic', 'sub:safety') + lin(L.sensor, '<span class="seta">›</span>', 'clic', 'sub:sensor');
    } else if (pag === 'config') corpo = lin(L.lang, `<span class="t-sw"><button data-t="idioma:en" class="${a.idioma === 'en' ? 'sel' : ''}" style="width:auto;padding:0 8px">English</button><button data-t="idioma:pt" class="${a.idioma === 'pt' ? 'sel' : ''}" style="width:auto;padding:0 8px">Português</button></span>`)
      + lin(`${L.volume}: ${a.volume}%`, `<span class="t-sw"><button data-t="vol:${Math.max(0, a.volume - 10)}">−</button><button data-t="vol:${Math.min(100, a.volume + 10)}" class="sel">+</button></span>`) + lin(L.restart, '<span class="seta">›</span>', 'clic', 'reiniciar');
    const h = menu + `<div class="t-pag">${corpo}</div>`;
    if (h !== ultimo) { ultimo = h; el.innerHTML = h; }
  }
  return { desenhar };
}
