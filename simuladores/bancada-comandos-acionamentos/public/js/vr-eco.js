/* Laboratório de Comandos e Acionamentos - realidade virtual: o "eco" entre a tela do PC e o celular no óculos.
 *
 * A simulação roda no navegador. A BANCADA É UMA SÓ E QUEM MANDA É A TELA DO PC. O celular abre a mesma montagem e roda a simulação dela para a
 * imagem ficar viva, e o PC corrige: a cada 0,15 s vai para o óculos só o que mudou no estado de cada componente (contato, LED, rotação, parâmetro).
 *   PC → óculos    b = montagem inteira (componentes, fios, tamanho) · e = estado que mudou, por componente · g = o resto (tela, guia da aula, defeitos, porta)
 *   óculos → PC    a = [id, estado]  ação num componente      u = [comando do 3D, apertado, botão do mouse]
 *                  f = [a, b, cor]   fio novo                  rf = id  fio tirado        cf = [id, cor]
 *                  t = 'bancada' | 'painel'                   porta = 0 | 1              px, dz = próximo passo, defeito       pede = 1  mande tudo
 * Processo industrial aberto: PC → óculos  k = o que mudou na planta (nível, pressão, peças na esteira, posição do robô).
 * O servidor só repassa (src/vr-par.js). Este arquivo é carregado pelos dois lados: a tela (lado 'pc') e vr.html (lado 'vr'). */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, FORA_C = new Set(['id', 'tipo', 'x', 'y', 'cor', 'pn', 'pp']), FORA_D = new Set(['ang', 'mudou', 'tipo', 'classe', 'senha', 'acesso']), OBJ_D = ['trim', 'dip', 'falha'];
  const liso = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(5) : v), J = (v) => JSON.stringify(v, liso), copia = (v) => (v === undefined ? null : JSON.parse(J(v)));
  const simples = (o, fora) => { const q = {}; for (const k of Object.keys(o)) { const v = o[k], t = typeof v; if (!fora.has(k) && (v === null || t === 'boolean' || t === 'string' || (t === 'number' && Number.isFinite(v)))) q[k] = v; } return q; };

  /** a HMI do inversor: menu, parâmetro na tela, referência e LOC/REM */
  const hmiFoto = (d) => { const h = d.hmi; return h ? { modo: h.modo, menu: h.menu, i: h.i, idx: { ...h.idx }, val: h.val } : null; };
  function hmiPoe(d, f) { const h = d.hmi; if (!h || !f) return; if (f.modo === 'off') { h.modo = 'off'; return; } h.menu = f.menu; h.idx = { ...f.idx }; if (f.modo === 'par' || f.modo === 'edit') { h._montaLista(); h.i = Math.max(0, Math.min(h.lista.length - 1, f.i)); if (!h.lista.length) return; } h.val = f.val; h.modo = f.modo; }

  /** o visor dos instrumentos configuráveis (VEGASON 61, LD301, TR66) vai pronto do PC: o menu em que a pessoa está só existe lá */
  const telaInst = (c) => { try { return SIM.ehConfig && SIM.ehConfig(c.tipo) && SIM.instTela ? copia(SIM.instTela(c)) : null; } catch (e) { return null; } };
  /** a conta da planta continua rodando no óculos; o PC só puxa de volta o que se afastou. Diferença pequena é o atraso da rede: corrige aos poucos, para a peça não andar aos trancos. Valor estragado não entra */
  function segue(o, n) { for (const k in n) { const a = o[k], b = n[k]; if (b === null && typeof a === 'number') continue; if (Number.isFinite(a) && typeof b === 'number' && !Number.isInteger(b)) { const d = b - a; o[k] = Math.abs(d) < 0.06 * Math.max(1, Math.abs(b)) ? a + d * 0.2 : b; } else if (Array.isArray(b) && Array.isArray(a) && a.length === b.length) b.forEach((v, i) => { if (v && typeof v === 'object' && a[i] && typeof a[i] === 'object') segue(a[i], v); else a[i] = v; }); else o[k] = b; } }
  SIM.ecoProc = function (banc, guarda, tudo) { const q = banc.proc; if (!q) return null; const o = {}; let n = 0; for (const k in q.s) { const t = J(q.s[k] === undefined ? null : q.s[k]); if (guarda[k] === t && !tudo) continue; guarda[k] = t; o[k] = JSON.parse(t); n++; } return n ? { id: q.id, s: o } : null; };
  SIM.ecoProcAplica = function (banc, k) { if (k && banc.proc && banc.proc.id === k.id) segue(banc.proc.s, k.s); };

  /** o estado de um componente em partes: s = o que o aluno mexe e o que ele mostra · c e d = por dentro · P = parâmetros · h = HMI · r = memória do CLP · i = visor do instrumento */
  SIM.ecoRetrato = function (c) {
    const q = { s: c.st, c: simples(c, FORA_C) }, d = c.dev; if (d) { q.d = simples(d, FORA_D); for (const k of OBJ_D) if (k in d && typeof d[k] !== 'function') q.d[k] = d[k]; if (d.P) q.P = d.P; if (d.hmi) q.h = { h: hmiFoto(d) }; }
    if (c.tipo === 'clp') { const r = SIM.clpDe(c); q.r = { M: r.M.map(Number).join(''), Q: r.Q.map(Number).join(''), T: r.T, C: r.C, A: r.A, I: r.pids.map((z) => (z ? z.i : 0)) }; } const v = telaInst(c); if (v) q.i = { t: v }; return q;
  };
  const difere = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > 1e-3 * Math.max(1, Math.abs(b)) : J(a) !== J(b));
  /** aplica num componente daqui o que veio do PC. Devolve true se algo que muda o circuito mudou */
  SIM.ecoAplica = function (c, q) {
    let m = false; const d = c.dev;
    if (q.s) for (const k in q.s) if (difere(c.st[k], q.s[k])) { c.st[k] = q.s[k]; m = true; if (k === 'cfg') { c.el = c.modulo = null; c.mAel = undefined; } }
    if (q.c) for (const k in q.c) c[k] = q.c[k];
    if (d && q.d) for (const k in q.d) if (difere(d[k], q.d[k])) { d[k] = q.d[k]; if (typeof q.d[k] !== 'number') m = true; }
    if (d && d.P && q.P) for (const k in q.P) d.P[k] = q.P[k];
    if (d && q.h) hmiPoe(d, q.h.h);
    if (q.i) c.telaPC = q.i.t;
    if (c.tipo === 'clp' && (q.r || (q.s && 'prog' in q.s))) { const r = SIM.clpDe(c); if (q.r) { for (const k of ['M', 'Q']) if (q.r[k]) [...q.r[k]].forEach((v, i) => { r[k][i] = v === '1'; });/* a saída vai junto: o selo do Ladder se mantém por ela */ for (const k of ['T', 'C']) if (q.r[k]) q.r[k].forEach((v, i) => { if (r[k][i]) Object.assign(r[k][i], v); }); if (q.r.A) Object.assign(r.A, q.r.A); if (q.r.I) q.r.I.forEach((v, i) => { if (r.pids[i]) r.pids[i].i = v; }); } m = true; }
    return m;
  };
  /** só o que mudou desde o último envio. guarda = { id: { 's.ap': 'true', ... } } */
  SIM.ecoMudou = function (banc, guarda, tudo) {
    const o = {}; let n = 0; const vivos = new Set();
    for (const c of banc.comps) { vivos.add(c.id); const R = SIM.ecoRetrato(c), G = guarda[c.id] || (guarda[c.id] = {}), todo = tudo === true || tudo === c.id; for (const p in R) for (const k in R[p]) { const v = R[p][k], t = v !== null && typeof v === 'object' ? J(v) : J(v === undefined ? null : v), kk = p + '.' + k; if (G[kk] === t && !todo) continue; G[kk] = t; const a = o[c.id] || (o[c.id] = {}); (a[p] || (a[p] = {}))[k] = JSON.parse(t); n++; } }
    for (const id in guarda) if (!vivos.has(id)) delete guarda[id]; return n ? o : null;
  };

  /** o que só muda quando a montagem muda */
  SIM.ecoAssina = function (banc) { const P = SIM.PAINEIS[banc.painel]; return { q: J([banc.painel, P.w, P.h, banc.comps.map((c) => [c.id, c.tipo, c.cor || '']), (banc.proc && banc.proc.id) || '']), p: J(banc.comps.map((c) => [c.x, c.y, c.pn || 0, c.pp || 0])), f: J(banc.fios.map((f) => [f.id, f.a, f.b, f.cor, f.cn || 0, (f.pinos || []).length])) }; };

  /**
   * Liga um lado ao outro.
   * @param {object} o  { lado: 'pc' | 'vr', sala, id, aoComando(c, quem), aoEstado(pub), aoGente({ pc, vr, entrou, saiu }), aoPoses(lista), aoLigar(bool) }
   */
  SIM.vrEco = function (o) {
    const base = 'api/vr/par/', q = `s=${encodeURIComponent(o.sala)}&id=${encodeURIComponent(o.id)}&lado=${o.lado}`; let ev = null, fila = [], indo = false, ligado = false, fechado = false, tVolta = 0;
    const le = (nome, f) => ev.addEventListener(nome, (m) => { let d; try { d = JSON.parse(m.data); } catch (e) { return; } try { f(d); } catch (e) { console.error('[vr] eco:', e); } });
    function despacha() { if (indo || !fila.length || fechado) return; const lote = fila.splice(0, 60); indo = true; fetch(base + 'cmd?' + q, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ c: lote }) }).catch(() => {}).finally(() => { indo = false; if (fila.length) despacha(); }); }
    function liga() {
      if (ev || fechado) return; ev = new EventSource(base + 'eventos?' + q + (o.lado === 'vr' ? '&vr=1' : ''));
      ev.onopen = () => { ligado = true; if (o.aoLigar) o.aoLigar(true); };
      ev.onerror = () => { if (ligado && o.aoLigar) o.aoLigar(false); ligado = false; if (ev && ev.readyState === 2) { ev = null; clearTimeout(tVolta); tVolta = setTimeout(liga, 2000); } };
      le('c', (d) => { for (const c of d.c || []) o.aoComando(c, d); }); le('b', (d) => o.aoEstado && o.aoEstado(d)); le('n', (d) => o.aoGente && o.aoGente(d)); le('v', (d) => o.aoPoses && o.aoPoses(d));
    }
    return { liga, ligado: () => ligado, ocupado: () => indo || fila.length > 0, envia(c) { if (fechado || !ev) return; if (fila.length > 400) fila.splice(0, 200); fila.push(c); despacha(); },
      publica(pub) { if (fechado) return Promise.resolve(); return fetch(base + 'estado?' + q, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pub) }).catch(() => {}); }, fecha() { fechado = true; clearTimeout(tVolta); if (ev) ev.close(); ev = null; } };
  };

  /** lado PC: publica a montagem quando ela muda, manda o estado que mudou e executa o que o óculos pediu.
   *  X = { banc, cena, geral() → objeto g, faz(c) → comandos da tela (t, porta, px, dz), mudou(), aoGente(n), aoPoses(l), sala, id } */
  SIM.ecoPC = function (X) {
    const { banc, cena } = X; let nVR = 0, sig = {}, guarda = {}, gProc = {}, cheio = 0, gAnt = '', vez = 0, tempo = null, eco = null;
    const publica = () => { sig = SIM.ecoAssina(banc); guarda = {}; gProc = {}; cheio = 9; const e = SIM.ecoMudou(banc, guarda, true), gg = X.geral(), k = SIM.ecoProc(banc, gProc, true); gAnt = J(gg); eco.publica({ sig, t: Date.now(), b: copia(banc.salvar()), e, g: gg, k }); };
    const igual = (a, b) => a.q === b.q && a.p === b.p && a.f === b.f;
    function passo() { if (!nVR) return; if (!igual(SIM.ecoAssina(banc), sig)) return publica(); if (eco.ocupado()) return;   /* rede lenta: não empilha */ const L = banc.comps, um = cheio > 0 && --cheio % 3 === 0 ? true : ++vez % 3 === 0 && L.length ? L[(vez / 3) % L.length].id : ''/* no primeiro segundo e pouco o óculos ainda está energizando a montagem que recebeu: vai tudo mais três vezes. Depois, um componente inteiro por vez */, e = SIM.ecoMudou(banc, guarda, um), gg = X.geral(), gt = J(gg); const k = SIM.ecoProc(banc, gProc); if (e || k) eco.envia({ ...(e ? { e } : {}), ...(k ? { k } : {}) }); if (gt !== gAnt) { gAnt = gt; eco.envia({ g: gg }); } }
    function comando(c) {
      if (c.pede) return publica(); if (c.a) { if (banc.comp(c.a[0])) banc.acao(c.a[0], c.a[1]); } else if (c.u) { const u = c.u[0]; if (banc.comp(u.id)) cena.acionar(u, !!c.u[1], { button: c.u[2] || 0 }); }
      else if (c.f) { if (banc.addFio(c.f[0], c.f[1], c.f[2])) { cena.sincFios(); X.mudou(); } } else if (c.rf) { banc.removerFio(c.rf); cena.sincFios(); X.mudou(); } else if (c.cf) { banc.corFio(c.cf[0], c.cf[1]); cena.sincFios(); } else X.faz(c);
    }
    eco = SIM.vrEco({ lado: 'pc', sala: X.sala, id: X.id, aoComando: comando, aoGente(n) { nVR = n.vr || 0; if (n.entrou) publica(); X.aoGente(n); }, aoPoses: X.aoPoses, aoLigar(v) { if (v) publica(); } });
    eco.liga(); tempo = setInterval(passo, 150); return { eco, publica, oculos: () => nVR, fecha() { clearInterval(tempo); eco.fecha(); } };
  };

  /** lado ÓCULOS: recebe a montagem e o estado; manda ao PC o que a pessoa fez.
   *  X = { banc, cena, sala, id, geral(g), recebeu(), aoGente(n), aoLigar(v) } */
  SIM.ecoVR = function (X) {
    const { banc, cena } = X, tMexi = {}, espera = {}; let sig = {}, mudo = false; if (SIM.instTela) { const tela0 = SIM.instTela; SIM.instTela = (c) => c.telaPC || tela0(c); } const agora = () => performance.now();
    const LOCAL = /^(lcd|osctela|clpabre|aljk|mmjk)$/, acao0 = banc.acao.bind(banc), add0 = banc.addFio.bind(banc), rem0 = banc.removerFio.bind(banc), cor0 = banc.corFio.bind(banc), manda = (c) => { if (!mudo) eco.envia(c); };
    // o que se faz aqui vale na hora (a imagem não espera a rede) e vai para o PC
    banc.acao = (id, st) => { const r = acao0(id, st); if (typeof r !== 'string') { tMexi[id] = agora(); manda({ a: [id, copia(st)] }); } return r; };
    banc.addFio = (a, b, cor) => { const f = add0(a, b, cor); if (f) manda({ f: [f.a, f.b, f.cor] }); return f; }; banc.removerFio = (id) => { const r = rem0(id); if (r) manda({ rf: id }); return r; }; banc.corFio = (id, cor) => { const r = cor0(id, cor); if (r) manda({ cf: [id, cor] }); return r; };
    /** comando do 3D (botão, chave, tecla): vai inteiro para o PC, que aciona o dele; aqui aciona sem repetir o aviso */
    const aciona = (u, baixo, evt, faz) => { if (LOCAL.test(u.tipo) || mudo) return faz(); const k = {}; for (const n of ['id', 'tipo', 'kind', 'k', 'p', 'i', 'tecla']) if (u[n] !== undefined) k[n] = u[n]; tMexi[u.id] = agora(); eco.envia({ u: [k, !!baixo, (evt && evt.button) || 0] }); mudo = true; try { return faz(); } finally { mudo = false; } };
    const junta = (d, q) => { for (const p in q) d[p] = Object.assign(d[p] || {}, q[p]); return d; };
    function estado(e, ja) { let m = false; for (const id in e) { const c = banc.comp(id); if (!c) continue; if (!ja && agora() - (tMexi[id] || -9e9) < 700) { espera[id] = junta(espera[id] || {}, e[id]); continue; }   /* a pessoa acabou de mexer: o que vinha de antes não desfaz */ if (SIM.ecoAplica(c, e[id])) m = true; } if (m) banc.sujo = true; }
    function montagem(pub) {
      const s = pub.sig, S = SIM.ecoAssina(banc), b = pub.b; for (const k in espera) delete espera[k]; mudo = true;
      try {
        if (s.q !== S.q || !sig.q) { cena.cancela(); banc.carregar(b); cena.reconstruir(); X.recebeu(true); }
        else { if (s.p !== S.p) { b.comps.forEach((q) => { const c = banc.comp(q.id); c.x = q.x; c.y = q.y; if (q.pn) c.pn = q.pn; else delete c.pn; if (q.pp) c.pp = q.pp; else delete c.pp; }); cena.reposiciona(); } if (s.f !== S.f) { banc.fios = b.fios; banc.seq = 1 + b.fios.reduce((m, f) => Math.max(m, f.id), 0); banc._limpaPontas(); banc.sujo = true; cena.sincFios(true); } X.recebeu(false); }
        estado(pub.e || {}, true); SIM.ecoProcAplica(banc, pub.k); X.geral(pub.g || {});
      } finally { mudo = false; } sig = s;
    }
    const eco = SIM.vrEco({ lado: 'vr', sala: X.sala, id: X.id, aoEstado: montagem, aoComando(c, quem) { if (quem.lado !== 'pc') return; if (c.e) estado(c.e); if (c.k) SIM.ecoProcAplica(banc, c.k); if (c.g) X.geral(c.g); }, aoGente: X.aoGente, aoLigar: X.aoLigar });
    eco.liga(); const tempo = setInterval(() => { for (const id in espera) if (agora() - (tMexi[id] || -9e9) >= 700) { const q = espera[id]; delete espera[id]; estado({ [id]: q }); } }, 200);
    return { envia: (c) => eco.envia(c), aciona, pronto: () => !!sig.q, ligado: eco.ligado, semEco(fn) { const a = mudo; mudo = true; try { fn(); } finally { mudo = a; } }, fecha() { clearInterval(tempo); eco.fecha(); } };
  };
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
