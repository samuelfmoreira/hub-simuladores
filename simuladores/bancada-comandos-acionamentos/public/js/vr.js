/* Laboratório de Comandos e Acionamentos - a página do CELULAR no óculos (vr.html). Abre a mesma bancada da tela do PC (js/vr-eco.js) e entra nela com a
 * realidade virtual da bancada (js/rv.js). Teclado e mouse do PC, virar o corpo, meia-volta e a mesa de comandos são do núcleo do HUB (vr-nucleo/). */
(function (g) {
  'use strict';
  const SIM = g.SIM, T = THREE, V3 = T.Vector3, $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), SALA = Q.get('sala') || '', CELULAR = matchMedia('(pointer: coarse)').matches, tq = () => performance.now();
  const cfg = { comando: 'olhar', som: true }; try { Object.assign(cfg, JSON.parse(localStorage.getItem('lab/vr') || '{}')); } catch (e) { /* sem armazenamento */ } if (['olhar', 'pc'].includes(Q.get('comando'))) cfg.comando = Q.get('comando'); const guardar = () => { try { localStorage.setItem('lab/vr', JSON.stringify(cfg)); } catch (e) { /* sem armazenamento */ } };
  function st(sel, cls, txt) { const e = $(sel); if (!e || (e.className === cls && e.textContent === txt)) return; e.className = cls; e.textContent = txt; }
  let olharYaw = 0, olharPitch = 0, nucleo = null, onde = 'bancada', pain = null, eco = null, temMontagem = false, segurando = false, porta = 1, passoAula = ''; void V3;
  if (SIM.tato) SIM.tato.on = cfg.som !== false;

  // ---------------------------------------------------------------- a bancada daqui: a mesma cena da tela do PC, sem os painéis em volta
  const banc = new SIM.Bancada({ pecas: 'X1 |' }), toast = (m) => { const e = $('#toast'); e.textContent = m; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, Math.max(2400, 55 * String(m).length)); }, faixa = (s) => (t) => { const e = $(s); e.hidden = !t; e.textContent = t || ''; };
  SIM.TITULO_BANCADA = 'LABORATÓRIO DE COMANDOS E ACIONAMENTOS'; const cena = SIM.criaCena($('#cena3d'), banc, { toast, mudou() {}, info() {}, abreHMI() { rv.diz('Teclas do inversor: mesa de comandos'); }, abreOsc() {}, abreClp() {}, dica() {}, pedePonta() {}, ajustou() {}, selecao() {}, motor() {}, modo: faixa('#modo'), aciona: (u, b, e, faz) => (eco ? eco.aciona(u, b, e, faz) : faz()) }); if (cena.cinema) cena.cinema(false);
  const carrega = (src) => new Promise((ok, erro) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = erro; document.body.append(e); }); let fabrica = null; const temFabrica = () => fabrica || (fabrica = carrega('js/dados-fabrica.js'));
  /** bancada ou painel elétrico. O painel leva a fábrica junto (3 MB): só carrega quando alguém vai para lá */
  function tela(t) { onde = t; const p = t === 'painel', mostra = () => { $('#cenaVR .cena').hidden = p; $('#telaPainel').hidden = !p; if (p && !pain) { pain = SIM.criaPainel($('#painel3d'), banc, cena, { titulo: () => 'QUADRO DE COMANDO', mudou() {}, mudou2() {}, toast, dica() {}, info() {}, selecao() {}, mediu() {}, modo: faixa('#pnModo'), cena(c, pronta, erro) { if (erro) rv.diz('A planta não carregou: o circuito funciona do mesmo jeito'); else if (c && !pronta) rv.diz('Carregando a planta…'); else if (c) rv.diz(SIM.PROCESSOS[c.id].nome); } }); pain.vista('aberta', true); pain.est.alvo = porta; } }; return p && !pain ? temFabrica().then(mostra) : Promise.resolve(mostra()); }

  let ult = tq(), acum = 0; function passo(agora) {
    const dt = Math.min(0.25, (agora - ult) / 1000); ult = agora; acum += dt; let n = 0; const t0 = tq(); while (acum >= 0.002 && n < 125 && tq() - t0 < 12) { banc.passo(0.002); acum -= 0.002; n++; } if (acum > 0.05) acum = 0; if (n === 0 && banc.sujo) banc.resolver();
    if (onde === 'painel' && pain) { pain.quadro(dt); if (rv.modo && pain.est.alvo !== porta) { porta = pain.est.alvo; if (eco) eco.envia({ porta }); } } else cena.quadro(dt); if (rv.modo) mandaPose(agora);
  }
  const laco = (agora) => { requestAnimationFrame(laco); passo(agora); };

  // ---------------------------------------------------------------- realidade virtual (js/rv.js) com o núcleo do HUB
  const manual = { get yaw() { return olharYaw; }, set yaw(v) { olharYaw = v; }, get pitch() { return olharPitch; }, set pitch(v) { olharPitch = v; } };
  const rv = SIM.criaRV({ banc, cena, manual, painel: () => pain, onde: () => onde, passo, toast, janela() {}, fecha() {}, mudou() {}, aula: () => passoAula, nucleo: () => nucleo, segurando: () => segurando, volta: aoSair,
    vai: (t, longe) => { if (!longe && eco) eco.envia({ t }); return tela(t); }, defeito: () => eco && eco.envia({ dz: 1 }), proximo: () => eco && eco.envia({ px: 1 }) }), rig = rv.rig, cabeca = rv.cabeca;
  import('../vr-nucleo/celular.js').then((m) => {
    nucleo = m.criarNucleo({ THREE: T, rig, cabeca, olhar: rv.olharAgora, modo: () => (rv.modo === 'olhos' ? 'vr' : rv.modo ? 'mono' : null), comando: () => cfg.comando, temAgir: true, sala: SALA, dica: (t) => rv.diz(t), veu: () => rv.veu(), sinal: (t) => { $('#diagCtl').textContent = 'Último comando do computador: ' + t; if (cfg.comando === 'pc') st('#stCtl', 'ok', 'Comandado pelo computador'); } });
    const ap = nucleo.mesa.apertado; nucleo.mesa.apertado = (v) => { segurando = !!v; ap(v); };        // o Espaço (ou a rodinha) apertado no PC: o botão da bancada fica apertado junto
  }).catch(() => st('#stCtl', 'erro', 'O comando pelo computador não carregou: recarregue a página'));

  // ---------------------------------------------------------------- a pose da cabeça vai para o PC (o espelho do óculos)
  const meuId = (SALA + Math.random().toString(36).slice(2, 10) + 'xxxxxx').replace(/[^A-Za-z0-9]/g, '').slice(0, 14), vP = new T.Vector3(), qP = new T.Quaternion(), a3 = (v) => Math.round(v * 1000) / 1000; let tPose = 0, indo = false;
  function mandaPose(t, fim) { if (!fim && (!rv.modo || indo || t - tPose < 66)) return; tPose = t; cabeca.getWorldPosition(vP); cabeca.getWorldQuaternion(qP); const d = { id: meuId, p: vP.toArray().map(a3), q: qP.toArray().map((v) => Math.round(v * 1e4) / 1e4), fov: Math.round(rv.fov), modo: rv.modo === 'olhos' ? 'vr' : 'mono', ponto: rv.lugar, comando: cfg.comando, painel: onde === 'painel', menu: rv.menu, andando: rv.andando }; if (fim) d.fim = true; indo = !fim; fetch('api/vr/pose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: !!fim }).catch(() => {}).finally(() => { indo = false; }); }

  // ---------------------------------------------------------------- ligação com a tela do PC
  const pronta = () => { const ok = temMontagem || !SALA; $('#btEntrar').disabled = $('#btMono').disabled = !ok; };
  function geral(q) {
    if (q.def) { banc.defeitos = q.def; banc.sujo = true; } if (q.ac) banc.acelTermico = q.ac; if (q.er) banc.erros = q.er; if (q.sel) Object.assign(banc.sel, q.sel); if (q.guia) cena.destaca(q.guia);
    if (q.porta !== undefined) { porta = q.porta; if (pain) pain.est.alvo = porta; }
    if (q.t && q.t !== onde) { if (rv.modo) rv.troca(q.t, true); else tela(q.t); }
  }
  if (SALA) eco = SIM.ecoVR({ banc, cena, sala: SALA, id: meuId, geral, recebeu() { temMontagem = true; st('#stSim', 'ok', `Bancada do PC recebida: ${banc.comps.length} componentes e ${banc.fios.length} fios`); pronta(); },
    aoGente(n) { if (!n.pc) st('#stSim', 'erro', 'A tela do PC fechou ou saiu da bancada. Abra de novo o laboratório no PC e leia o QR Code.'); else if (temMontagem) st('#stSim', 'ok', `Ligado à tela do PC: ${banc.comps.length} componentes e ${banc.fios.length} fios`); else eco.envia({ pede: 1 }); }, aoLigar(v) { if (!v) st('#stSim', 'erro', 'Sem ligação com o PC. Confira se o celular está no mesmo Wi-Fi.'); } });
  else st('#stSim', 'erro', 'Este endereço não tem o código da bancada. Abra pelo QR Code da tela do PC.');

  // ---------------------------------------------------------------- tela de preparo
  if (!g.isSecureContext) st('#stGiro', 'erro', 'Giroscópio bloqueado: esta página precisa abrir pelo QR Code (endereço que começa com https)'); else if (!CELULAR) st('#stGiro', 'esp', 'Sem giroscópio neste aparelho: arraste para olhar em volta');
  st('#stCena', 'ok', 'Laboratório 3D carregado'); const R = rv.cfg; for (const [sel, k, out, f, le] of [['#cLentes', 'lentes', '#oLentes', (v) => v + ' mm', () => R.lentes], ['#cFov', 'fov', '#oFov', (v) => v + '°', () => R.fov || 80], ['#cTempo', 'tempo', '#oTempo', (v) => String((+v).toFixed(1)).replace('.', ',') + ' s', () => R.tempo || 0.9]]) { const e = $(sel); e.value = le(); $(out).textContent = f(e.value); e.addEventListener('input', () => { R[k] = +e.value; $(out).textContent = f(e.value); rv.guarda(); }); }
  { const l = $('#cLeve'), s = $('#cSom'); l.checked = !!R.leve; l.onchange = () => { R.leve = l.checked; rv.guarda(); }; s.checked = cfg.som !== false; s.onchange = () => { cfg.som = s.checked; if (SIM.tato) SIM.tato.on = s.checked; guardar(); }; }
  function mostraComando() { for (const r of document.querySelectorAll('input[name=comando]')) r.checked = r.value === cfg.comando; for (const li of document.querySelectorAll('.passos [data-so]')) li.hidden = li.dataset.so !== cfg.comando; if (cfg.comando === 'olhar') st('#stCtl', 'ok', 'Você comanda pelo olhar'); else st('#stCtl', 'esp', 'Computador: no PC, clique em "Usar só o teclado" ou "Usar o teclado e o mouse"'); }
  for (const r of document.querySelectorAll('input[name=comando]')) r.addEventListener('change', () => { if (r.checked) { cfg.comando = r.value; guardar(); if (nucleo) nucleo.limpar(); mostraComando(); } }); mostraComando();
  function entrar(m) { $('#preparo').hidden = true; if (nucleo) nucleo.limpar(); rv.entra(m); if (cfg.comando === 'pc') rv.diz('Setas andam e viram · V vira de costas · Espaço aciona · C abre a mesa'); }
  function aoSair() { mandaPose(0, true); $('#preparo').hidden = false; if (nucleo) nucleo.limpar(); }
  $('#btEntrar').onclick = () => entrar('olhos'); $('#btMono').onclick = () => entrar('uma'); g.addEventListener('pagehide', () => { if (rv.modo) mandaPose(0, true); }); setInterval(() => { $('#avisoDeitar').hidden = !(rv.modo === 'olhos' && CELULAR && innerHeight > innerWidth); }, 500);
  pronta(); requestAnimationFrame(laco); if (Q.has('gancho')) SIM.vrTeste = { rv, banc, cena, eco: () => eco, pain: () => pain, tela, onde: () => onde, nucleo: () => nucleo };
})(typeof globalThis !== 'undefined' ? globalThis : this);
