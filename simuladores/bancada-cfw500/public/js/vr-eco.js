/* Bancada CFW500 - realidade virtual: o "eco" entre a tela do PC e o celular no óculos.
 *
 * Nesta bancada a simulação roda em cada navegador. Para os dois lados mostrarem a mesma coisa, cada um roda a SUA
 * simulação da MESMA montagem, e o que se opera de um lado vai para o outro como um comando curto:
 *   a  = [id, estado]      ação num componente (botão, chave, potenciômetro, chave geral, função do multímetro...)
 *   k  = [tecla, apertada] tecla da HMI do inversor
 *   h  = { ... }           retrato da HMI depois de uma tecla (menu, parâmetro na tela, referência, LOC/REM): alinha o outro lado
 *   p  = [número, valor]   parâmetro gravado
 *   z  = [[n, valor], ...] parametrização automática (padrão de fábrica + lista), feita na tela do PC
 *   m  = { ... }           motor aberto (vista explodida) pedido pelo óculos
 *   pede = 1               o óculos pede a montagem ao PC
 * O servidor só repassa (src/vr-par.js). Este arquivo é carregado pelos dois lados: index.html (lado 'pc') e vr.html (lado 'vr').
 */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};

  /** retrato curto da HMI e do comando local do inversor */
  SIM.hmiFoto = function (banc) {
    const inv = banc.inv, h = inv.hmi; if (!h) return null;
    return { modo: h.modo, menu: h.menu, i: h.i, idx: Object.assign({}, h.idx), val: h.val, p121: inv.P[121], loc: inv.locHMI, giro: inv.giroHMI, run: inv.runHMI };
  };
  /** aplica um retrato vindo do outro lado. Devolve false se o inversor daqui ainda não está pronto (apagado ou iniciando). */
  SIM.hmiPoe = function (banc, f) {
    const inv = banc.inv, h = inv.hmi; if (!h || !f || !inv.vivo || inv.boot > 0 || f.modo === 'off' || h.modo === 'off') return false;
    h.menu = f.menu; h.idx = Object.assign({}, f.idx);
    if (f.modo === 'par' || f.modo === 'edit') { h._montaLista(); h.i = Math.max(0, Math.min(h.lista.length - 1, f.i)); if (!h.lista.length) return true; }
    h.val = f.val; h.modo = f.modo;
    if (typeof f.p121 === 'number') inv.P[121] = f.p121;
    inv.locHMI = !!f.loc; inv.giroHMI = f.giro < 0 ? -1 : 1; inv.runHMI = !!f.run;
    return true;
  };
  /** assinatura da MONTAGEM (o que só se muda na tela do PC): componentes, fios, painel, rede e classe do inversor. Operar a bancada não muda a assinatura. */
  SIM.assinaturaMontagem = function (banc) {
    return JSON.stringify([banc.painel, banc.tensao, banc.inv.classe, banc.comps.map((c) => [c.id, c.tipo, +c.x.toFixed(3), +c.y.toFixed(3), c.cor || '']), banc.fios.map((f) => [f.id, f.a, f.b, f.cor, (f.pinos || []).length])]);
  };
  /** o que a tela do PC publica para o óculos abrir a mesma bancada */
  SIM.publicacao = function (banc, para) {
    const vivo = {};                                             // o que carregar() zera de propósito e o óculos precisa igual ao PC: rede ligada e pontas de prova
    for (const c of banc.comps) { if (c.tipo === 'rede') vivo[c.id] = { ligada: !!(c.st.ligada && !c.st.desarmada) }; else if (SIM.PONTAS[c.tipo]) { const o = {}; SIM.PONTAS[c.tipo].forEach((k) => { o[k] = c.st[k] || null; }); vivo[c.id] = o; } }
    return { sig: SIM.assinaturaMontagem(banc), para: para || '', t: Date.now(), b: JSON.parse(JSON.stringify(banc.salvar())), vivo, h: SIM.hmiFoto(banc), travado: !!banc.motor.travado };
  };
  /** carrega no núcleo daqui a bancada publicada pelo PC (usado pelo lado 'vr'). O inversor nasce de novo, como ao abrir a página. */
  SIM.carregaPublicacao = function (banc, pub) {
    const b = pub.b;
    banc.inv = new SIM.CFW500({ salvo: b.inv, aoGravar: () => banc.aoGravar(), aoEvento: (m) => banc.evento(m) });
    banc.motor = new SIM.Motor(); banc.painel = 'normal'; banc.erros = []; banc.avisos = []; banc.eventos = [];
    banc.carregar(b);
    if (pub.travado) banc.motor.travado = true;
    for (const id in (pub.vivo || {})) if (banc.comp(id)) { const st = Object.assign({}, pub.vivo[id]); for (const k in st) if (typeof st[k] === 'string' && !banc.existe(st[k])) st[k] = null; Object.assign(banc.comp(id).st, st); }
    banc.sujo = true;
  };

  /**
   * Liga um lado ao outro.
   * @param {object} o
   * @param {object} o.banc     o núcleo deste lado
   * @param {'pc'|'vr'} o.lado
   * @param {string} o.sala     código da bancada (vai no QR Code)
   * @param {string} o.id       identificação deste navegador
   * @param {function} [o.ativo]      devolve false quando não há ninguém do outro lado: nada é enviado
   * @param {function} [o.tecla]      (nome, apertada) aplica uma tecla da HMI com o efeito visual no 3D (cena.acionar); se faltar, vai direto ao núcleo
   * @param {function} [o.aoComando]  (c, quem) comandos que este arquivo não trata (m, pede)
   * @param {function} [o.aoEstado]   (publicação) só o lado 'vr' recebe
   * @param {function} [o.aoGente]    ({ pc, vr, entrou, saiu })
   * @param {function} [o.aoPoses]    (lista) só o lado 'pc' recebe: o espelho do óculos
   * @param {function} [o.aoLigar]    (ligado: boolean)
   */
  SIM.vrEco = function (o) {
    const banc = o.banc, base = `api/vr/par/`, q = `s=${encodeURIComponent(o.sala)}&id=${encodeURIComponent(o.id)}&lado=${o.lado}`;
    let remoto = false, ev = null, fila = [], indo = false, ligado = false, hPend = null, fechado = false;

    // ---- saída: uma fila só, um envio por vez, para os comandos chegarem na ordem
    function despacha() {
      if (indo || !fila.length || fechado) return; const lote = fila.splice(0, 60); indo = true;
      fetch(base + 'cmd?' + q, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ c: lote }) }).catch(() => {}).finally(() => { indo = false; if (fila.length) despacha(); });
    }
    function envia(c) { if (fechado || !ev || (o.ativo && !o.ativo())) return; if (fila.length > 400) fila.splice(0, 200); fila.push(c); despacha(); }
    const foto = () => { const f = SIM.hmiFoto(banc); if (f) envia({ h: f }); };

    // ---- o núcleo daqui avisa o outro lado de tudo que for operado (menos quando o comando veio de lá)
    const acao0 = banc.acao.bind(banc);
    banc.acao = function (id, st) { acao0(id, st); if (!remoto) envia({ a: [id, st] }); };
    function ligaInversor() {                                     // o lado 'vr' recria o inversor ao carregar a montagem: chame de novo
      const inv = banc.inv, h = inv.hmi; if (!h || h._eco) return; h._eco = true;
      const t0 = h.tecla.bind(h); h.tecla = function (nome, ap) { const r = t0(nome, ap); if (!remoto) { envia({ k: [nome, !!ap] }); if (!ap || !/^(up|down|jog)$/.test(nome)) foto(); } return r; };
      const s0 = inv.set.bind(inv); inv.set = function (n, v) { const r = s0(n, v); if (!remoto && r && r.ok && n !== 0) envia({ p: [n, inv.P[n]] }); return r; };
      const z0 = inv.parametrizar.bind(inv); inv.parametrizar = function (lista) { const r = z0(lista); if (!remoto) { envia({ z: lista }); foto(); } return r; };
    }
    ligaInversor();

    // ---- entrada
    function aplica(c, quem) {
      remoto = true;
      try {
        if (c.a && banc.comp(c.a[0])) acao0(c.a[0], c.a[1]);
        else if (c.k) { if (o.tecla) o.tecla(c.k[0], !!c.k[1]); else banc.inv.hmi.tecla(c.k[0], !!c.k[1]); }
        else if (c.p) banc.inv.set(c.p[0], c.p[1]);
        else if (Array.isArray(c.z)) banc.inv.parametrizar(c.z);
        else if (c.h) { if (!SIM.hmiPoe(banc, c.h)) hPend = { f: c.h, t: Date.now() }; else hPend = null; }
        else if (o.aoComando) o.aoComando(c, quem);
      } catch (e) { /* um comando estranho não derruba a bancada */ }
      remoto = false;
    }
    function liga() {
      if (ev || fechado) return;
      ev = new EventSource(base + 'eventos?' + q + (o.lado === 'vr' ? '&vr=1' : ''));
      ev.onopen = () => { ligado = true; if (o.aoLigar) o.aoLigar(true); };
      ev.onerror = () => { if (ligado && o.aoLigar) o.aoLigar(false); ligado = false; };
      ev.addEventListener('c', (m) => { let d; try { d = JSON.parse(m.data); } catch (e) { return; } for (const c of d.c || []) aplica(c, d); });
      ev.addEventListener('b', (m) => { if (o.aoEstado) { try { o.aoEstado(JSON.parse(m.data)); } catch (e) { /* publicação estragada */ } } });
      ev.addEventListener('n', (m) => { if (o.aoGente) { try { o.aoGente(JSON.parse(m.data)); } catch (e) { /* nada */ } } });
      ev.addEventListener('v', (m) => { if (o.aoPoses) { try { o.aoPoses(JSON.parse(m.data)); } catch (e) { /* nada */ } } });
    }
    return {
      liga, envia, ligaInversor,
      ligado: () => ligado,
      /** a tela do PC publica a montagem para o óculos */
      publica(pub) { if (fechado) return Promise.resolve(); return fetch(base + 'estado?' + q, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pub) }).catch(() => {}); },
      /** chame a cada quadro: o retrato da HMI que chegou com o inversor daqui ainda iniciando é aplicado quando ele fica pronto (vale por 20 s) */
      quadro() { if (hPend) { if (Date.now() - hPend.t > 20000) hPend = null; else { remoto = true; const ok = SIM.hmiPoe(banc, hPend.f); remoto = false; if (ok) hPend = null; } } },
      /** aplica um retrato da HMI como se viesse do outro lado (o óculos usa o que veio junto com a montagem) */
      poeHmi(f) { if (f) hPend = { f, t: Date.now() }; },
      semEco(fn) { const a = remoto; remoto = true; try { fn(); } finally { remoto = a; } },
      fecha() { fechado = true; if (ev) ev.close(); ev = null; },
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
