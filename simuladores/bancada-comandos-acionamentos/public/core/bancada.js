/* Laboratório de Acionamentos - a bancada: componentes, fios e o circuito resolvido a cada instante. Usada igual na tela, nos testes e nas aulas. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.TIPOS) { require('./componentes.js'); require('./seguranca.js'); require('./forca.js'); require('./osciloscopio.js'); require('./ajustes.js'); require('./clp.js'); require('./extras.js'); }
  const { TIPOS, C, Iel } = SIM, { mod, sub } = C, R3 = Math.sqrt(3), W60 = 2 * Math.PI * 60;
  /** Tamanhos prontos e o "sob medida", que o professor ajusta em metros. AUTO: os que a aula escolhe sozinha. */
  const PAINEIS = { compacta: { w: 1.5, h: 0.92, nome: 'Compacta', med: '1,5 × 0,9 m' }, normal: { w: 1.86, h: 1.02, nome: 'Normal', med: '1,9 × 1,0 m' }, grande: { w: 2.66, h: 1.02, nome: 'Grande', med: '2,7 × 1,0 m' }, extra: { w: 3.46, h: 1.32, nome: 'Extra', med: '3,5 × 1,3 m' }, gigante: { w: 4.4, h: 1.56, nome: 'Gigante', med: '4,4 × 1,6 m' }, medida: { w: 2.2, h: 1.1, nome: 'Sob medida', med: '2,2 × 1,1 m' } };
  const AUTO = ['normal', 'grande', 'extra', 'gigante'], LIM_MED = { w: [1.5, 5], h: [0.9, 1.8] };
  const poeMedida = (w, h) => { const q = (v, [a, b]) => Math.round(Math.max(a, Math.min(b, +v || a)) * 20) / 20, M = PAINEIS.medida; M.w = q(w, LIM_MED.w); M.h = q(h, LIM_MED.h); M.med = `${M.w.toFixed(2).replace('.', ',')} × ${M.h.toFixed(2).replace('.', ',')} m`; };
  /** onde cada instrumento fica na mesa */
  const mesaInstr = (P) => ({ P3: ['osc', -P.w / 2 + 0.24, 0.34], P1: ['multi', -P.w / 2 + 0.56, 0.42], P2: ['alic', -P.w / 2 + 0.76, 0.44], P4: ['fasi', -P.w / 2 + 0.91, 0.4] });
  const limites = (n) => { const P = PAINEIS[n] || PAINEIS.normal; return { painel: [-(P.w / 2 - 0.03), P.w / 2 - 0.03, 0.05, P.h - 0.03], mesa: [-(P.w / 2 + 0.05), P.w / 2 + 0.05, 0.10, 0.70] }; };
  const FECHO = { motor: { D: [['U1', 'W2'], ['V1', 'U2'], ['W1', 'V2']], Y: [['W2', 'U2'], ['U2', 'V2']] } };
  const PONTAS = { multi: ['pv', 'pc'], alic: ['apv', 'apc'], fasi: ['f1', 'f2', 'f3'], osc: ['a1', 'b1', 'a2', 'b2', 'a3', 'b3', 'a4', 'b4'] };
  /** lê "X1 Q1:disj H1:lamp.verde | ..." e devolve linhas de [id, tipo, cor] */
  const PADRAO_ID = { X1: 'rede', Q1: 'disj', P1: 'multi', P2: 'alic', P3: 'osc', P4: 'fasi', M1: 'motor' };
  const lePecas = (t) => t.split('|').map((l) => l.trim().split(/\s+/).filter(Boolean).map((s) => { const [id, tc] = s.split(':'), [tipo, cor] = (tc || PADRAO_ID[id] || '').split('.'); if (!TIPOS[tipo]) throw new Error('peça sem tipo: ' + s); return [id, tipo, cor || '']; }));
  /** lê "X1.L1>Q1.1 Q1.2>K1.1:vermelho" e devolve [[a, b, cor]]; "A.1>B.2>C.3" encadeia */
  const leFios = (t) => (Array.isArray(t) ? t.join(' ') : t).trim().split(/\s+/).filter(Boolean).flatMap((s) => { const [c, cor] = s.split(':'), p = c.split('>'); return p.slice(1).map((q, i) => [p[i], q, cor || '']); });

  class Bancada {
    constructor(o = {}) {
      this.comps = []; this.fios = []; this.seq = 1; this.painel = 'normal'; this.eventos = []; this.t = 0; this.n = 0; this.sujo = true; this.defeitos = []; this.acelTermico = 1; this.fase60 = 0;
      this.aoGravar = o.aoGravar || (() => {}); this.erros = []; this.avisos = []; this.leitura = { txt: '', un: '', bip: false, modo: 'OFF' }; this.V = {}; this.grupos = []; this.partidas = []; this.sel = {}; this.reais = true;
      if (o.salvo && o.salvo.comps) this.carregar(o.salvo); else this.arranjo(o.pecas || 'X1 Q1 | M1 P1 P2 P3');
    }
    // ---------------------------------------------------------------- montar e guardar
    _novo(id, tipo, x, y, cor, st, dev) { const c = { id, tipo, x, y, cor: cor || '', st: Object.assign(TIPOS[tipo].st0(), st || {}) }; const ev = (m) => this.evento(`${id}: ${m}`);
      if (tipo === 'cfw') { c.dev = new SIM.CFW500({ salvo: dev || { classe: this.tensao }, aoGravar: () => this.aoGravar(), aoEvento: ev }); if (!dev) c.dev._fabrica(false); } else if (tipo === 'ssw') c.dev = new SIM.SSW05({ salvo: dev, aoEvento: ev }); else if (TIPOS[tipo].maq) { c.dev = new SIM.Motor(tipo); Object.assign(c.dev, { carga: c.st.carga, volante: c.st.volante }); }
      this.comps.push(c); this.sujo = true; return c; }
    /** Põe as peças em fileiras no painel (do alto para baixo). O que é de mesa vai para a mesa. Escolhe o tamanho do painel. */
    arranjo(txt, tensao) {
      const linhas = lePecas(txt), pn = [], ms = []; for (const l of linhas) { const p = l.filter(([, t]) => TIPOS[t].plano === 'painel'); if (p.length) pn.push(p); ms.push(...l.filter(([, t]) => TIPOS[t].plano === 'mesa')); }
      const gap = 26, larg = pn.map((l) => l.reduce((s, [, t]) => s + TIPOS[t].w + gap, -gap)), alt = pn.map((l) => Math.max(...l.map(([, t]) => TIPOS[t].h))), W = Math.max(...larg, 0) / 1000, nm = ms.filter(([, t]) => TIPOS[t].maq).length, wm = 0.95 + nm * 0.6;
      const mesmaLinha = (P) => { let y = P.h - 0.04, ok = W < P.w - 0.08 && wm < P.w + 0.1; for (const h of alt) y -= h / 1000 + 0.03; return ok && y > 0.02; };
      const minimo = AUTO.find((k) => mesmaLinha(PAINEIS[k])) || 'gigante', quer = this.tamPref; this.precisa = quer && PAINEIS[quer] && !mesmaLinha(PAINEIS[quer]) ? minimo : ''; this.painel = quer && PAINEIS[quer] && !this.precisa ? quer : minimo;
      const P = PAINEIS[this.painel], folga = Math.max(0, P.w - PAINEIS[minimo].w), folgaY = Math.max(0, P.h - PAINEIS[minimo].h), vel = this.comps, tz = tensao || this.tensao; this.proc = null; this.comps = []; this.fios = []; this.defeitos = [];
      const sobra = Math.max(0, P.h - 0.07 - alt.reduce((s, h) => s + h / 1000 + 0.03, 0)), gy = pn.length > 1 ? Math.min(0.05 + folgaY * 0.2, sobra / pn.length) : 0; let y = P.h - 0.04 - Math.min(0.03 + folgaY * 0.3, sobra / 2);
      pn.forEach((l, i) => { const extra = Math.min(0.05 + folga * 0.08, Math.max(0, P.w - 0.1 - larg[i] / 1000) / (l.length + 1)); let x = -(larg[i] / 1000 + extra * (l.length - 1)) / 2; for (const [id, t, cor] of l) { const w = TIPOS[t].w / 1000; const c = this._novo(id, t, +(x + w / 2).toFixed(3), +(y - TIPOS[t].h / 2000 - (alt[i] - TIPOS[t].h) / 2000 * 0).toFixed(3), cor); if (t === 'rede') c.st.tensao = tz; x += w + gap / 1000 + extra; } y -= alt[i] / 1000 + 0.03 + gy; });
      let xm = P.w / 2 - 0.26; for (const [id, t, cor] of ms.filter(([, t]) => TIPOS[t].maq).reverse()) { this._novo(id, t, +xm.toFixed(3), 0.32, cor); xm -= 0.56; }
      const IN = mesaInstr(P); for (const id in IN) this._novo(id, IN[id][0], IN[id][1], IN[id][2]);
      for (const v of vel) if (['multi', 'alic', 'osc', 'fasi'].includes(v.tipo)) { const c = this.porTipo(v.tipo); if (c) { const st = Object.assign({}, v.st); for (const k of (PONTAS[v.tipo] || []).concat('fio', 'mot', 'tp', 'mao', 'perto', 'g1', 'g2', 'g3', 'g4')) if (k in st) st[k] = null; if (v.tipo === 'fasi') st.on = false; for (const k in c.st) if (!(k in st)) st[k] = c.st[k]; Object.assign(c.st, st); } }
      for (const c of this.comps) if (c.tipo === 'cfw' && c.dev.classe !== tz) c.dev.trocaClasse(tz); this.erros = []; this.avisos = []; this.sel = {}; this.sujo = true; return this;
    }
    carregar(s) { this.comps = []; this.precisa = ''; if (s.painel === 'medida' && s.med) poeMedida(s.med[0], s.med[1]); this.painel = PAINEIS[s.painel] ? s.painel : 'normal';
      for (const c of s.comps) if (TIPOS[c.tipo]) { const q = this._novo(c.id, c.tipo, c.x, c.y, c.cor, c.st, c.dev); if (c.pn) q.pn = c.pn; if (c.pp) q.pp = c.pp; const e = q.st; if (c.tipo === 'rede') { e.ligada = e.desarmada = false; } for (const k of ['ap', 'aceso', 'alim', 'y', 'd']) if (k in e) e[k] = false; if (/^(cont|ka|rie?$)/.test(c.tipo)) e.fechado = false; if (/^rie?$/.test(c.tipo)) { if (c.tipo === 'ri' && !SIM.ENCAIXES[e.enc]) e.enc = 'emr'; e.led = 0; e.voo = e.rev = e.preso = e.inv = false; } if (/^(fonte|tr|nivel|cpd|cpls|csd|soft|palm|clp|ssr|valv|sma)$/.test(c.tipo)) e.on = false; if (/^(lt|pt|tt)$/.test(c.tipo)) e.modo = 'off'; if (c.tipo === 'yrc') Object.assign(e, { servo: false, roda: false, fim: false, falha: '' }); if (c.tipo === 'trava') { e.sol = false; e.trav = !e.on; } if ('ok' in e) e.ok = false; if ('brilho' in e) e.brilho = 0; (PONTAS[c.tipo] || []).forEach((k) => { e[k] = null; }); if (c.tipo === 'alic') { e.fio = null; e.h = 0; } if (c.tipo === 'fasi') { e.on = false; e.mot = null; } if (c.tipo === 'multi') { Object.assign(e, SIM.mmLimpo()); e.tp = null; } if (c.tipo === 'osc') ['g1', 'g2', 'g3', 'g4'].forEach((k) => { e[k] = null; }); }
      if (!this.porTipo('fasi') && TIPOS.fasi) { const P = PAINEIS[this.painel]; this._novo(this.comp('P4') ? 'P9' : 'P4', 'fasi', +(-P.w / 2 + 0.91).toFixed(3), 0.4); }
      this.fios = (s.fios || []).filter((f) => this.existe(f.a) && this.existe(f.b)); if (s.proc && SIM.procLiga && SIM.PROCESSOS[s.proc.id]) { SIM.procLiga(this, s.proc.id); Object.assign(this.proc.s, s.proc.s); if (s.proc.ok) this.proc.ok = s.proc.ok.slice(); } else this.proc = null; this.seq = 1 + this.fios.reduce((m, f) => Math.max(m, f.id), 0); this.sujo = true; }
    salvar() { return { v: 1, painel: this.painel, med: this.painel === 'medida' ? [PAINEIS.medida.w, PAINEIS.medida.h] : undefined, fios: this.fios, proc: this.proc ? { id: this.proc.id, s: this.proc.s, ok: this.proc.ok } : undefined, comps: this.comps.map((c) => { if (c.dev && c.dev.w !== undefined) { c.st.carga = c.dev.carga; c.st.volante = c.dev.volante; } return { id: c.id, tipo: c.tipo, x: c.x, y: c.y, pn: c.pn, pp: c.pp, cor: c.cor, st: c.st, dev: c.dev && c.dev.paraGravar ? c.dev.paraGravar() : undefined }; }) }; }
    get limites() { return limites(this.painel); }
    casaInstr(t) { const q = Object.values(mesaInstr(PAINEIS[this.painel])).find((x) => x[0] === t); return { x: +q[1].toFixed(3), y: q[2] }; }
    get tensao() { const r = this.porTipo('rede'); return r && r.st.tensao === 380 ? 380 : 220; }
    tensaoRede(v) { const r = this.porTipo('rede'); if (!r || (v !== 220 && v !== 380) || r.st.tensao === v) return false; Object.assign(r.st, { tensao: v, ligada: false, desarmada: false }); this.erros = []; for (const c of this.comps) if (c.tipo === 'cfw') c.dev.trocaClasse(v); this.sujo = true; this.evento(`Rede da bancada em ${v} V entre fases (${v === 380 ? 220 : 127} V fase-neutro).`); this.aoGravar(); return true; }
    /** Atalho do fechamento do motor trifásico: 'D', 'Y' ou '' */
    fechamento(tipo, id) { const m = id ? this.comp(id) : this.motorC; if (!m || m.tipo !== 'motor') return; const meu = (r) => r.startsWith(m.id + '.') && r !== m.id + '.PE'; this.fios = this.fios.filter((f) => !(meu(f.a) && meu(f.b))); if (tipo) FECHO.motor[tipo].forEach(([a, b]) => this.addFio(`${m.id}.${a}`, `${m.id}.${b}`, 'cinza')); this.sujo = true; this.aoGravar(); }
    /** Troca o tamanho da bancada com tudo montado. Os módulos ficam na mesma altura do meio do painel, os instrumentos vão para a ponta esquerda e as máquinas para a direita.
     *  Devolve quantos módulos mudaram de lugar, -1 se o tamanho não existe e -2 se não cabe (aí nada muda). */
    tamanhoPainel(nome, w, h) { if (!PAINEIS[nome]) return -1; const antes = { p: this.painel, w: PAINEIS[this.painel].w, h: PAINEIS[this.painel].h, m: [PAINEIS.medida.w, PAINEIS.medida.h], xy: this.comps.map((c) => [c.x, c.y]) };
      if (nome === 'medida' && w) poeMedida(w, h); this.painel = nome; const P = PAINEIS[nome], L = limites(nome), dy = (P.h - antes.h) / 2, dw = (P.w - antes.w) / 2, maqs = this.comps.filter((c) => TIPOS[c.tipo].maq); let n = 0, cabe = true;
      if (0.95 + maqs.length * 0.6 >= P.w + 0.1) cabe = false;
      for (const c of this.comps) { const d = TIPOS[c.tipo]; if (d.plano === 'painel') c.y = +(c.y + dy).toFixed(3); else if (SIM.ehInstr && SIM.ehInstr(c.tipo) || c.tipo === 'osc') { const q = this.casaInstr(c.tipo); c.x = q.x; c.y = q.y; } else c.x = +Math.max(L.mesa[0] + 0.05, Math.min(L.mesa[1] - 0.05, c.x + dw)).toFixed(3); }
      const fora = []; for (const c of this.comps) { const d = TIPOS[c.tipo]; if (d.plano !== 'painel') continue; const mw = d.w / 2000, mh = d.h / 2000, l = L.painel, x = Math.max(l[0] + mw, Math.min(l[1] - mw, c.x)), y = Math.max(l[2] + mh, Math.min(l[3] - mh, c.y)); if (Math.abs(x - c.x) > 1e-6 || Math.abs(y - c.y) > 1e-6) { fora.push([c, x, y]); c.x = 99; } }
      for (const [c, x, y] of fora) { n++; if (!this.ocupado(c.tipo, x, y, c.id)) { c.x = +x.toFixed(3); c.y = +y.toFixed(3); continue; } const p = this.lugarLivre(c.tipo); if (!p) { cabe = false; break; } c.x = p[0]; c.y = p[1]; }
      if (!cabe) { this.painel = antes.p; poeMedida(antes.m[0], antes.m[1]); this.comps.forEach((c, i) => { [c.x, c.y] = antes.xy[i]; }); return -2; }
      this.precisa = ''; this.sujo = true; this.aoGravar(); return n; }
    evento(m) { this.eventos.push({ t: this.t, m }); if (this.eventos.length > 80) this.eventos.shift(); }
    avisa(m) { this.avisos = [{ m, t: this.t }].concat(this.avisos.filter((a) => a.m !== m)).slice(0, 3); }
    comp(id) { return this.comps.find((c) => c.id === id); } porTipo(t) { return this.comps.find((c) => c.tipo === t); } todos(t) { return this.comps.filter((c) => c.tipo === t); }
    existe(r) { const [id, t] = r.split('.'), c = this.comp(id); return !!c && TIPOS[c.tipo].term.some((x) => x.id === t); }
    infoTerm(r) { const [id, t] = r.split('.'), c = this.comp(id), d = c && TIPOS[c.tipo].term.find((x) => x.id === t); return d ? { comp: c, tipo: TIPOS[c.tipo], term: d } : null; }
    ocupado(tipo, x, y, ig) { const d = TIPOS[tipo], w = d.w / 2000 + 0.006, h = d.h / 2000 + 0.006; return this.comps.some((c) => c.id !== ig && TIPOS[c.tipo].plano === 'painel' && Math.abs(c.x - x) < w + TIPOS[c.tipo].w / 2000 && Math.abs(c.y - y) < h + TIPOS[c.tipo].h / 2000); }
    lugarLivre(tipo) { const d = TIPOS[tipo], L = this.limites; if (d.plano !== 'painel') { for (let x = L.mesa[1] - 0.3; x > L.mesa[0] + 0.3; x -= 0.05) if (!this.comps.some((c) => TIPOS[c.tipo].plano === 'mesa' && Math.abs(c.x - x) < (TIPOS[c.tipo].w + d.w) / 2000 - 0.02)) return [+x.toFixed(2), 0.32]; return null; }
      const w = d.w / 1000, h = d.h / 1000, l = L.painel; for (let y = l[3] - h / 2; y >= l[2] + h / 2 - 1e-9; y -= 0.01) for (let x = l[0] + w / 2; x <= l[1] - w / 2 + 1e-9; x += 0.01) if (!this.ocupado(tipo, x, y)) return [+x.toFixed(3), +y.toFixed(3)]; return null; }
    add(tipo, x, y, cor) { const d = TIPOS[tipo]; this.motivo = ''; if (!d || (d.unico && this.porTipo(tipo))) { this.motivo = 'unico'; return null; } if (x === undefined) { const p = this.lugarLivre(tipo); if (!p) { this.motivo = d.plano === 'mesa' ? 'mesa' : 'cheio'; return null; } [x, y] = p; } let k = 1; while (this.comp(d.pre + k)) k++; const c = this._novo(d.pre + k, tipo, x, y, cor); this.aoGravar(); return c; }
    remover(id) { const c = this.comp(id); if (!c || TIPOS[c.tipo].unico) return false; this.comps = this.comps.filter((x) => x !== c); this.fios = this.fios.filter((f) => !f.a.startsWith(id + '.') && !f.b.startsWith(id + '.')); this._limpaPontas(); this.sujo = true; this.aoGravar(); return true; }
    _limpaPontas() { for (const m of this.comps) { (PONTAS[m.tipo] || []).forEach((k) => { if (m.st[k] && !this.existe(m.st[k])) m.st[k] = null; }); for (const k of ['fio', 'g1', 'g2', 'g3', 'g4']) if (m.st[k] && !this.fios.some((f) => f.id === m.st[k])) m.st[k] = null; } }
    corAuto(a, b) { const ta = this.infoTerm(a).term.cor, tb = this.infoTerm(b).term.cor, tem = (c) => ta === c || tb === c; if (tem('verde')) return 'verde'; if (tem('vermelho') && !/^Q|^F|^S|^K/.test(a) === false) return 'vermelho'; if (tem('azul') && [a, b].some((r) => /\.N\d?$|\.(X2|A2)$/.test(r))) return 'azul'; if (tem('amarelo')) return 'amarelo'; if (tem('vermelho')) return 'vermelho'; return ta === 'preto' && tb === 'preto' ? 'preto' : ta === 'cinza' && tb === 'cinza' ? 'cinza' : ta === 'preto' || tb === 'preto' ? 'preto' : 'vermelho'; }
    addFio(a, b, cor) { if (a === b || !this.existe(a) || !this.existe(b) || this.fios.some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a))) return null; const f = { id: this.seq++, a, b, cor: cor || this.corAuto(a, b) }; this.fios.push(f); this.sujo = true; this.aoGravar(); return f; }
    corFio(id, cor) { const f = this.fios.find((x) => x.id === id); if (!f) return false; f.cor = cor; this.aoGravar(); return true; }
    removerFio(id) { const n = this.fios.length; this.fios = this.fios.filter((f) => f.id !== id); this._limpaPontas(); this.sujo = true; this.aoGravar(); return this.fios.length < n; }
    limparFios() { this.fios = []; this._limpaPontas(); for (const m of this.comps) (PONTAS[m.tipo] || []).forEach((k) => { m.st[k] = null; }); this.sujo = true; this.aoGravar(); }
    ligaFios(t) { for (const [a, b, c] of leFios(t)) { if (!this.existe(a) || !this.existe(b)) throw new Error(`borne inexistente: ${a} ${b}`); this.addFio(a, b, c); } }
    acao(id, st) { const c = this.comp(id); if (!c) return; const pode = TIPOS[c.tipo].podeAcao && TIPOS[c.tipo].podeAcao(c, st, this); if (typeof pode === 'string') return pode; if (c.tipo === 'rede' && st.ligada && c.st.desarmada) { c.st.desarmada = false; this.erros = []; } if ('fechado' in st) c.st.disp = false; Object.assign(c.st, st); if (c.dev && c.dev.w !== undefined) { if ('carga' in st) c.dev.carga = st.carga; if ('volante' in st) c.dev.volante = st.volante; } this.sujo = true; if (!('ap' in st) || /^emerg|cabo/.test(c.tipo)) this.aoGravar(); }
    /** proteção geral da bancada */
    geral(m) { const r = this.porTipo('rede'); if (!r || r.st.desarmada) return; r.st.desarmada = true; this.erros = [m]; this.evento('A proteção geral da bancada desarmou: ' + m); this.sujo = true; }
    defeito(t, id, k) { return this.defeitos.some((d) => d.t === t && d.id === id && (k === undefined || d.k === undefined || d.k === k)); }

    // ---------------------------------------------------------------- leituras
    v(gr, ref) { const m = this.V[gr]; return (m && m.get(this.nos.acha(ref))) || [0, 0]; }
    liga(ref) { const m = this.V.rede; return !!m && m.has(this.nos.acha(ref)); }
    /** tensão eficaz alternada entre dois bornes (todas as frequências) */
    vca(a, b) { let s = 0; for (const gr of this.grupos) if (gr.w > 0) { const d = sub(this.v(gr.id, a), this.v(gr.id, b)); s += d[0] ** 2 + d[1] ** 2; } return Math.sqrt(s); }
    vcc2(a, b) { return this.v('cc', a)[0] - this.v('cc', b)[0]; }
    vMax(a, b) { return Math.max(this.vca(a, b), Math.abs(this.vcc2(a, b))); }
    N(r) { return this.nos.acha(r); } mesmo(a, b) { return !!this.nos && this.nos.acha(a) === this.nos.acha(b); }
    /** todos os fios do nó: há caminho só por fios entre a e b? (não depende de contato) */
    fioEntre(a, b) { const v = new Set([a]), q = [a]; while (q.length) { const k = q.pop(); if (k === b) return true; for (const f of this.fios) for (const [x, y] of [[f.a, f.b], [f.b, f.a]]) if (x === k && !v.has(y)) { v.add(y); q.push(y); } } return false; }
    /** corrente que passa num fio, por grupo: { grupo: [re, im] } (sentido a -> b) */
    correnteFio(id, grs) { const f = this.fios.find((x) => x.id === id), o = {}; if (!f) return o; const raiz = this.nos.acha(f.a);
      for (const gr of grs || this.grupos) { const inj = new Map(), põe = (k, i, s) => { if (this.nos.acha(k) !== raiz) return; const q = inj.get(k) || [0, 0]; inj.set(k, [q[0] + s * i[0], q[1] + s * i[1]]); };
        for (const e of this.els) { const i = e.I && e.I[gr.id]; if (!i || e.off) continue; if (e.k === 'P') e.portas.forEach(([a, b], j) => { põe(a, i[j], 1); põe(b, i[j], -1); }); else if (e.k === 'T') e.enr.forEach((q, j) => { põe(q.a, i[j], 1); põe(q.b, i[j], -1); }); else { põe(e.a, i, 1); põe(e.b, i, -1); } }
        const r = inj.size ? SIM.correntesNoNo(this.nos, raiz, inj).get(id) : null; if (r && mod(r) > 1e-7) o[gr.id] = r; } return o; }
    iFio(id) { const o = this.correnteFio(id); let s = 0; for (const k in o) if (k !== 'cc') s += o[k][0] ** 2 + o[k][1] ** 2; return Math.sqrt(s); }
    motoresDe(gr) { return this.comps.filter((c) => c.dev && c.dev.g && c.dev.g[gr]); }
    // o que a tela herdada da bancada CFW500 usa: o aparelho e o motor em foco
    get cfwC() { return this.comp(this.sel.cfw) || this.porTipo('cfw'); } get inv() { const c = this.cfwC; return c ? c.dev : INV0; }
    get motorC() { const m = this.comp(this.sel.motor); return m && m.dev && m.dev.D ? m : this.comps.find((c) => TIPOS[c.tipo].maq); } get motor() { const c = this.motorC; return c ? c.dev : MOT0; }
    get alim() { const c = this.motorC; return (c && c.alim) || AL0; } get iLinha() { const c = this.motorC; return (c && c.iL) || 0; } get vEnrol() { const c = this.motorC; return (c && c.vE) || 0; }

    // ---------------------------------------------------------------- circuito
    topo() { const nos = this.nos = new SIM.Nos(), els = this.els = [], r = this.porTipo('rede'); this.pe = r ? r.id + '.PE' : 'PE'; const X = { B: this, pe: this.pe, el: (e) => { els.push(e); return e; }, une: (c, a, b) => nos.une(c.id + '.' + a, c.id + '.' + b), N: (k) => nos.acha(k) };
      nos.acha(this.pe); for (const c of this.comps) for (const t of TIPOS[c.tipo].term) nos.acha(c.id + '.' + t.id); for (const f of this.fios) if (!this.defeito('fio', f.id)) nos.une(f.a, f.b, f.id);
      for (const c of this.comps) { const d = TIPOS[c.tipo]; if (d.mont) { d.mont(c, X); } }
      SIM.cargasInstr(this, els); this.sujo = false; }
    resolver(dt = 0) {
      if (this.sujo) this.topo();
      for (const c of this.comps) { const d = TIPOS[c.tipo]; if (d.antes) d.antes(c, this); }
      const V = {}, G = [{ id: 'cc', w: 0 }, { id: 'rede', w: W60 }]; for (const c of this.comps) if (c.gr) G.push(c.gr);
      for (const gr of G) V[gr.id] = SIM.resolveGrupo(this.nos, this.els, gr, this.pe); this.V = V; this.grupos = G;
      for (const e of this.els) if (e.I) for (const k in e.I) if (!V[k]) delete e.I[k];
      const vivos = new Set(G.map((q) => q.id));
      for (const c of this.comps) if (c.dev && c.dev.g) { const m = c.dev; m.zeraGrupos(vivos); for (const gr of G) m.recebe(gr, c.e.I && c.e.I[gr.id], c.e.dV && c.e.dV[gr.id]); this._motor(c); }
      this._frageis(); this._multimetro();
    }
    /** resumo do motor: corrente de linha, tensão no enrolamento, fechamento e quem alimenta */
    _motor(c) { const m = c.dev, D = m.D, al = c.alim = { f: 0, v: 0, seq: 1, fases: 0, cc: 0, via: '', kv: 0, kI: 1, lig: '' }; let bg = null, bv = 1; for (const id in m.g) if (m.g[id].v > bv) { bv = m.g[id].v; bg = id; }
      if (c.tipo === 'motor') { const n = (t) => this.nos.acha(c.id + '.' + t), I = ['U1', 'V1', 'W1'], F = ['U2', 'V2', 'W2'], j = (s) => n(s[0]) === n(s[1]) && n(s[1]) === n(s[2]); al.lig = j(F) && !j(I) || j(I) && !j(F) ? 'Y' : !j(I) && I.every((a) => F.some((b) => b[0] !== a[0] && n(a) === n(b))) && new Set(I.map(n)).size === 3 ? 'Δ' : ''; } else if (c.tipo === 'motord') { const n = (t) => this.nos.acha(c.id + '.' + t); al.lig = n('1U') === n('1V') && n('1V') === n('1W') ? 'YY' : 'Δ'; }
      al.kI = al.lig === 'Y' ? 1 / R3 : 1; if (!bg) { c.iL = 0; c.vE = 0; return; }
      const q = m.g[bg], I = c.e.I[bg], soma = new Map(); D.enr.forEach(([a, b], i) => { for (const [t, s] of [[a, 1], [b, -1]]) { const k = this.nos.acha(c.id + '.' + t), p = soma.get(k) || [0, 0]; soma.set(k, [p[0] + s * I[i][0], p[1] + s * I[i][1]]); } }); c.iL = Math.max(...[...soma.values()].map(mod)); c.vE = q.v; if (this.comp(bg) && this.comp(bg).dev.sai && this.comp(bg).dev.sai.cc) c.iL = this.comp(bg).dev.sai.cc * 32;
      const cv = c.e.dV[bg].map(mod), dv = Math.max(...cv), mn = Math.min(...cv), z = this.comp(bg); al.via = !z ? 'rede' : z.tipo === 'cfw' ? 'inv' : 'ssw'; al.gr = bg; al.f = q.f; al.v = dv; al.fases = c.tipo === 'motorm' ? 3 : mn > 0.7 * dv ? 3 : 2; if (!al.lig && al.fases === 3 && c.tipo === 'motor') { al.lig = 'Δ'; c.iL = Math.max(c.iL, ...[[0, 2], [1, 0], [2, 1]].map(([i, j]) => mod(sub(I[i], I[j])))); } al.seq = q.sg * (z && z.tipo === 'cfw' && z.dev.sai.f < 0 ? -1 : 1) || 1; c.seqV = al.seq; al.kv = z && z.tipo === 'cfw' && z.dev.sai.v ? dv / z.dev.sai.v : 1; }
    /** tensão alternada onde só pode haver comando em baixa tensão */
    _frageis() { const R = { cfw: (t) => t[0] === 'c' && !['c11', 'c13', 'c15'].includes(t), pot: () => 1, sinal: () => 1, gerador: () => 1, cont: (t) => t[0] === 'A', ka: (t) => t[0] === 'A', fonte: (t) => t === 'P' || t === 'M', cpd: (t) => /^[ASY]/.test(t), csd: (t) => !/^[12]/.test(t), cpls: (t) => !/^[1234]/.test(t), soft: (t) => /^m/.test(t), palm: (t) => /^m/.test(t), trava: (t) => t[0] === 'E', cortina: (t) => t !== 'PE', torre: () => 1, clp: (t) => !/^(Q|1L|2L|PE)/.test(t), sind: () => 1, scap: () => 1, sfoto: () => 1, valv: () => 1, botl: () => 1, ri: (t) => t[0] === 'A', rie: (t) => t[0] === 'A', sma: () => 1, lt: () => 1, pt: () => 1, tt: () => 1, yrc: () => 1, ssr: (t) => t === '3' || t === '4', nivel: (t) => /^[MC]/.test(t), eletrodo: () => 1 }, LIM = { lamp: ['X1', 'X2', 264, 'Sinaleiro de 220 V'], sirene: ['X1', 'X2', 264, 'Sirene de 220 V'], fonte: ['L', 'N', 264, 'Fonte (entrada de 100 a 240 V)'], cont2: ['A1', 'A2', 264, 'Bobina de 220 V'], ka2: ['A1', 'A2', 264, 'Bobina de 220 V'], tr: ['A1', 'A2', 264, 'Relé de tempo (até 240 V)'], ty: ['A1', 'A2', 264, 'Relé de tempo (até 240 V)'], nivel: ['A1', 'A2', 264, 'Relé de nível (até 240 V)'], motorm: ['1', '2', 190, 'Motor monofásico: cada enrolamento é de 127 V'] };
      for (const c of this.comps) { const f = R[c.tipo], l = LIM[c.tipo]; if (f) for (const t of TIPOS[c.tipo].term) if (f(t.id) && t.id !== 'PE' && mod(this.v('rede', c.id + '.' + t.id)) > 55) { const s = c.id + '.' + (c.tipo === 'cfw' ? 'c4' : ''); void s; return this.geral(`Tensão da rede no borne ${c.id}:${t.nome}, que é de comando em baixa tensão (24 Vcc).`); }
        if (l) { const u = this.vca(c.id + '.' + l[0], c.id + '.' + l[1]); if (u > l[2]) return this.geral(`${c.id}: ${Math.round(u)} V. ${l[3]}.${this.tensao === 380 ? ' Na rede de 380 V use uma fase e o neutro.' : ''}`); } } }
    _multimetro() { SIM.leInstrumentos(this); }

    // ---------------------------------------------------------------- tempo
    passo(dt) {
      if (this.proc) SIM.procPasso(this, dt); this.t += dt; this.fase60 = (this.fase60 + W60 * dt) % (2 * Math.PI * 1000); let anda = false; for (const c of this.comps) { if (c.dev && c.dev.D) { if (Math.abs(c.dev.w - (c.wS || 0)) > 0.4 || c.dev.mudou) anda = true; } if (c.gr && c.tipo === 'cfw') { c.th = ((c.th || 0) + c.gr.w * dt) % (2 * Math.PI * 1000); if (Math.abs(c.dev.sai.f - (c.fSv || 0)) > 0.05) anda = true; } if (c.tipo === 'ssw' && c.dev.conduz) anda = true; }
      if (this.sujo || anda || this.n++ % 5 === 0) { this.resolver(dt); for (const c of this.comps) { if (c.dev && c.dev.D) { c.wS = c.dev.w; c.dev.mudou = false; } if (c.gr) c.fSv = c.dev.sai ? c.dev.sai.f : 0; } }
      for (const c of this.comps) { const d = TIPOS[c.tipo]; if (d.pos) d.pos(c, this, dt); if (c.dev && c.dev.D) { let cc = 0; for (const k in this.V) { void k; } const z = this._ccDe(c); cc = z ? z.dev.sai.cc : 0; c.dev.passo(dt, cc); this._sobre(c, dt); } }
      this.registra(dt); const o = this.porTipo('osc'); if (o && SIM.oscPasso) SIM.oscPasso(this, o, dt);
      if (this.avisos.length && this.t - this.avisos[this.avisos.length - 1].t > 12) this.avisos.pop();
    }
    /** inversor em frenagem CC ligado a este motor */
    _ccDe(m) { for (const c of this.comps) if (c.tipo === 'cfw' && c.dev.sai.cc && TIPOS[m.tipo].term.some((t) => t.id !== 'PE' && this.mesmo(c.id + '.U', m.id + '.' + t.id))) return c; return null; }
    /** motor sem proteção: queima (a bancada desarma e explica) */
    _sobre(c, dt) { const m = c.dev, r = (c.alim && c.alim.via) ? c.iL / ((c.tipo === 'motor' ? SIM.PLACA.i : m.D.In) * c.alim.kI) : 0; c.tq = Math.max(0, (c.tq || 0) + (r > 1.6 ? r * r * dt * this.acelTermico : -4 * dt)); if (c.tq > 420) { c.tq = 0; this.geral(`${c.id} queimaria: ficou com ${c.iL.toFixed(1).replace('.', ',')} A e nenhuma proteção desligou. ${c.alim.fases === 2 ? 'Está faltando uma fase.' : c.vE > 264 ? 'Cada enrolamento está com ' + Math.round(c.vE) + ' V (o certo é 220 V): confira o fechamento.' : 'Confira o relé térmico, a carga e o fechamento.'}`); } }
    avanca(seg, dt = 0.002) { for (let t = 0; t < seg - 1e-9; t += dt) this.passo(dt); }

    // ---------------------------------------------------------------- registro das partidas (monitor de corrente)
    registra(dt) { const c = this.motorC; if (!c || !c.dev) return; const m = c.dev, al = c.alim || AL0, I = c.iL || 0, rpm = Math.abs(m.rpm), lig = !!al.via && I > 0.05; let r = this.regV;
      const u = this.partidas[0]; if (!r && lig && u && u.fim && u.tFim && this.t - u.tFim < 25 && rpm > 500 && al.via === 'rede' && ((u.nome === 'Só estrela' && al.lig === 'Δ') || (u.nome === 'Compensadora' && al.v > 200))) { r = this.regV = u; u.t += this.t - u.tFim; u.fim = false; u.est = u.t; u.fixo = u.nome === 'Só estrela' ? 'Estrela-triângulo' : 'Compensadora'; }
      if (!r && lig && !this.regA && rpm < 150) { r = this.regV = { via: al.via, lig: al.lig, t: 0, pts: [[0, 0, Math.round(m.rpm), 0]], pico: 0, i2t: 0, carga: m.carga, volante: m.volante, bI: 0, bT: 0, bTq: 0, In: c.tipo === 'motor' ? SIM.PLACA.i * (this.tensao === 220 ? 1 : al.kI) : (m.D.In || SIM.PLACA.i) * al.kI, mu: [], tAcel: 0, est: 0, ref: 0, trocas: 0, v0: al.v, nome: '' }; this.partidas = [r].concat(this.partidas).slice(0, 6); }
      this.regA = lig; if (!r) return; r.t += dt; r.bT += dt; r.bI = Math.max(r.bI, I); r.bTq += Math.abs(m.torque || 0) * dt; if (I > r.pico) { r.pico = I; r.tPico = r.t; } r.i2t += (I / (SIM.PLACA.i * al.kI)) ** 2 * dt; if (lig && al.lig !== r.lig) { if (al.lig !== r.lig2) r.mu.push([+r.t.toFixed(3), al.lig]); r.trocas++; r.lig2 = al.lig; }
      if (r.bT >= 0.005 - 1e-9) { r.pts.push([+r.t.toFixed(3), +r.bI.toFixed(3), Math.round(m.rpm), +(r.bTq / r.bT).toFixed(2)]); r.bI = 0; r.bT = 0; r.bTq = 0; } if (Math.abs(rpm - r.ref) > 3) { r.ref = rpm; r.est = r.t; } r.sem = lig ? 0 : (r.sem || 0) + dt;
      r.nome = r.fixo ? r.fixo : r.via === 'inv' ? 'Inversor' : r.via === 'ssw' ? 'Soft-starter' : r.lig === 'Y' && r.trocas ? 'Estrela-triângulo' : r.v0 < 185 && r.lig === 'Δ' ? 'Compensadora' : r.lig === 'Y' && this.tensao === 220 ? 'Só estrela' : 'Direta';
      if ((r.t - r.est > 1.2 && rpm > 30 && r.t > 1) || r.sem > 0.4 || r.t > 60) { const alvo = 0.95 * rpm, p = r.pts.find((q) => Math.abs(q[2]) >= alvo); r.tAcel = p ? p[0] : r.t; r.rpmFim = Math.round(rpm); r.iReg = I; r.fim = true; r.tFim = this.t; this.regV = null; if (r.t < 0.05) this.partidas.shift(); else this.evento(`${c.id}: partida ${r.nome.toLowerCase()} com pico de ${r.pico.toFixed(1).replace('.', ',')} A (${(r.pico / SIM.PLACA.i).toFixed(1).replace('.', ',')} × In).`); } }
  }
  const AL0 = { f: 0, v: 0, seq: 1, fases: 0, cc: 0, via: '', kv: 0, kI: 1, lig: '' }, INV0 = new SIM.CFW500(), MOT0 = new SIM.Motor('motor');
  Object.assign(SIM, { Bancada, PAINEIS, LIM_MED, poeMedida, PONTAS, lePecas, leFios, FECHO });
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
