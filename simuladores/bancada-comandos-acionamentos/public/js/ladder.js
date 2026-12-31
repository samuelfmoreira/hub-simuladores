/* Laboratório de Acionamentos - tela "CLP · Ladder": editor do programa do S7-1200 da bancada, com a cara do editor LAD do TIA Portal.
 * Bloco Main [OB1], favoritos, networks numerados com título, endereço (%I0.0) e nome ("S1") em cima de cada elemento, caixas TON, TOF e CTU,
 * monitoração em verde contínuo (conduz) e azul tracejado (não conduz) e a tabela de variáveis ao vivo. É parecido, não é o TIA: cada network
 * tem contatos em série, ramos em paralelo e uma instrução de saída. Mesmo modelo do editor da Bancada de sensores do HUB. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  const W = (d) => `<svg viewBox="0 0 100 30" preserveAspectRatio="none">${d}</svg>`, L = '<path d="M0 15H41M59 15H100"/>', LB = '<path d="M0 15H37M63 15H100"/>';
  const SIMB = {
    na: W(L + '<path d="M41 4V26M59 4V26"/>'), nf: W(L + '<path d="M41 4V26M59 4V26M38 25L62 5"/>'), p: W(L + '<path d="M41 4V26M59 4V26"/><text x="50" y="19.5">P</text>'), n: W(L + '<path d="M41 4V26M59 4V26"/><text x="50" y="19.5">N</text>'),
    bobina: W(LB + '<path d="M43 4Q33 15 43 26M57 4Q67 15 57 26"/>'), set: W(LB + '<path d="M43 4Q33 15 43 26M57 4Q67 15 57 26"/><text x="50" y="19.5">S</text>'), reset: W(LB + '<path d="M43 4Q33 15 43 26M57 4Q67 15 57 26"/><text x="50" y="19.5">R</text>'),
  }; SIMB.rstc = SIMB.reset; SIMB.cmp = W('<path d="M0 15H30M70 15H100"/><path d="M30 3V27M70 3V27"/><text x="50" y="19.5">≥</text>');
  const mini = (t) => `<svg viewBox="0 0 100 30"><path d="M10 15H30M70 15H90"/><rect x="30" y="3" width="40" height="24"/><text x="50" y="19" style="font-size:11px">${t}</text></svg>`;
  const ICO = Object.assign({}, SIMB, { ton: mini('TON'), tof: mini('TOF'), ctu: mini('CTU'), escala: mini('SCALE'), mover: mini('MOVE'), saida: mini('AQ'), pid: mini('PID'), ramo: '<svg viewBox="0 0 100 30"><path d="M8 8H92M26 8V23H74V8"/><path d="M42 23h16" style="stroke-width:5"/></svg>' });
  const PALETA = [['na', 'Contato normalmente aberto', 'c'], ['nf', 'Contato normalmente fechado', 'c'], ['p', 'Borda de subida (vale 1 por uma varredura)', 'c'], ['n', 'Borda de descida', 'c'], ['cmp', 'Comparador: conduz quando a conta é verdadeira', 'c'], ['ramo', 'Abrir ramo em paralelo (OU): escolha e toque num contato', 'r'],
    ['bobina', 'Bobina (atribuição)', 'o'], ['set', 'Ligar e manter (S)', 'o'], ['reset', 'Desligar (R)', 'o'], ['ton', 'Temporizador TON: atraso para ligar', 'o'], ['tof', 'Temporizador TOF: atraso para desligar', 'o'], ['ctu', 'Contador crescente CTU', 'o'], ['rstc', 'Zerar contador', 'o'], ['escala', 'Entrada analógica para unidade de engenharia (NORM_X + SCALE_X)', 'o'], ['mover', 'MOVE: grava um valor num MD', 'o'], ['pid', 'PID: compara o medido com o pedido e calcula a saída', 'o'], ['saida', 'Valor em % para a saída analógica', 'o']];
  const NOME = { na: 'Aberto', nf: 'Fechado', p: 'Borda ↑', n: 'Borda ↓', bobina: 'Bobina', set: 'Ligar (S)', reset: 'Desligar (R)', ton: 'TON', tof: 'TOF', ctu: 'CTU', rstc: 'Zerar contador', cmp: 'Comparar', escala: 'Escala', mover: 'MOVE', saida: 'Saída AQ', pid: 'PID' };
  const tempo = (seg) => { const ms = Math.round(seg * 1000), s2 = Math.floor(ms / 1000), r = ms % 1000; return 'T#' + (s2 ? s2 + 'S' : '') + (s2 && r ? '_' : '') + (r || !s2 ? r + 'MS' : ''); };
  const copia = (o) => JSON.parse(JSON.stringify(o)), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  SIM.criaLadder = function (host, o) {
    const banc = o.banc, C = SIM.CLP, pe = (e) => (/^[IQM]/.test(e) ? '%' + e : e), num = (v, n) => (typeof v === 'number' ? (Math.abs(v) >= 1000 || Number.isInteger(v) && n === undefined ? String(Math.round(v)) : v.toFixed(n === undefined ? (Math.abs(v) < 100 ? 2 : 1) : n)).replace('.', ',') : pe(v)), an = (e) => /^(IW|QW|MD)/.test(e);
    let prog = [], pincel = null, idAtual = '', assina = '', assLado = '', popP = '';
    const clps = () => banc.comps.filter((c) => c.tipo === 'clp'), clp = () => banc.comp(idAtual) || banc.comp(banc.sel.clp) || clps()[0] || null;
    host.classList.add('lad');
    host.innerHTML = `<div class="ld-vazio" hidden></div><div class="ld-tudo" hidden>
      <div class="ld-topo"><span class="ld-cam"></span><select class="ld-qual" aria-label="Qual CLP" hidden></select><button class="ld-run" data-a="run"></button>
        <select class="ld-ex" aria-label="Programas prontos"><option value="">Programas prontos…</option>${C.PROGRAMAS.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select>
        <button class="ld-b" data-a="novo">+ Network</button><button class="ld-b" data-a="limpar">Apagar tudo</button><button class="ld-b" data-a="ver" title="Leva a câmera da bancada até o CLP">Ver o CLP</button><span class="ld-av"></span></div>
      <div class="ld-fav"><b>Favoritos</b>${PALETA.map(([t, nome, k]) => `<button class="pc ${k}" data-t="${t}" title="${nome}">${ICO[t]}</button>`).join('')}<span class="ld-dica">Toque num <i>+</i> da linha para pôr um contato. Toque num elemento para trocar o endereço. <u class="v">verde</u> conduz, <u class="a">azul tracejado</u> não conduz.</span></div>
      <div class="ld-corpo"><div class="ld-ed"><div class="ld-tit"><b>Main [OB1]</b> · Program cycle · LAD · varredura de ${C.VARREDURA * 1000} ms</div><div class="ld-prog"></div></div><aside class="ld-lado"></aside></div>
      <div class="ld-pop" hidden></div></div>`;
    const $ = (s) => host.querySelector(s), elProg = $('.ld-prog'), pop = $('.ld-pop'), elLado = $('.ld-lado'), vazio = $('.ld-vazio'), tudo = $('.ld-tudo');

    // ---------------------------------------------------------------- nomes: quem está ligado ao borne dá o nome à variável
    const viz = (e) => { const c = clp(); if (c && /^(IW|QW)/.test(e)) return vizA(c, e); if (/^MD/.test(e)) return ''; return c && /^[IQ]/.test(e) ? SIM.clpVizinho(banc, c, e) : ''; };
    /** quem está na entrada ou na saída analógica: IW64 e IW66 na CPU, IW96 em diante e QW no módulo SM 1234 */
    const vizA = (c, e) => { const n = +e.slice(2), m = banc.comps.find((q) => q.tipo === 'sma' && q.id === (c.mod || q.id)), B = e[0] === 'Q' ? m && [`${m.id}.Q${(n - 96) / 2}`] : n < 90 ? [`${c.id}.AI${(n - 64) / 2}`] : m && [`${m.id}.A${(n - 96) / 2}p`]; if (!B) return ''; const f = banc.fios.find((q) => B.includes(q.a) || B.includes(q.b)); return f ? (B.includes(f.a) ? f.b : f.a).split('.')[0] : ''; };
    /** o título do network que grava um MD serve de nome para ele */
    const nomeMD = (e) => { const d = prog.find((q) => q.out.e === e && !/^bobina|set|reset/.test(q.out.t)); return d && d.com ? d.com.split(/[:(,]/)[0].slice(0, 26) : ''; };
    const tag = (e) => /^MD/.test(e) ? (nomeMD(e) ? `"${nomeMD(e)}"` : `"Real_${e.slice(2)}"`) : (e[0] === 'T' ? `"${e}".Q` : e[0] === 'C' ? `"${e}".QU` : e[0] === 'M' ? `"Mem_${e.slice(1).replace('.', '_')}"` : viz(e) ? `"${viz(e)}"` : `"Tag_${e.replace('.', '_')}"`);
    const desc = (e) => { if (/^MD/.test(e)) return 'número real (32 bits)' + (nomeMD(e) ? ' · ' + nomeMD(e) : ''); if (/^(IW|QW)/.test(e)) return (e[0] === 'I' ? 'entrada' : 'saída') + ' analógica, 0 a 27648 · ' + (viz(e) || 'sem fio no borne'); if (e[0] === 'M') return 'memória'; if (e[0] === 'T') return 'temporizador'; if (e[0] === 'C') return 'contador'; const v = viz(e), q = v && banc.comp(v); return q ? `${v} · ${SIM.TIPOS[q.tipo].nome}` : 'sem fio no borne'; };

    // ---------------------------------------------------------------- desenho
    const cab = (e, db) => (db ? `<div class="end">%DB${C.indice(e) + 1 + (e[0] === 'C' ? 8 : 0)}</div><div class="tag">"${e}"</div>` : `<div class="end">${/^[IQM]/.test(e) ? pe(e) : ''}</div><div class="tag">${esc(tag(e))}</div>`);
    const hCmp = (c, p) => `<div class="el ct cmp" data-p="${p}" title="${esc(desc(c.e))}">${cab(c.e)}<div class="sb"><b>${esc({ '>=': '≥', '<=': '≤', '<>': '≠' }[c.op] || c.op)}</b><small>Real</small></div><div class="cv">${esc(num(c.v))}</div></div>`;
    const caixa = (nome, sub, s, r, L, tit) => `<div class="el sd cx an" data-p="${r}/o" title="${esc(tit)}"><div class="end">${esc(pe(s.e))}</div><div class="tag">${esc(tag(s.e))}</div><div class="bx"><div class="bt"><b>${nome}</b><small>${sub}</small></div>${L.map((q) => `<div class="pn"><span>${q[0]}</span><span>${q[2] || ''}</span></div>`).join('')}</div>${L.map((q, i) => (q[1] !== '' ? `<span class="vl e" style="top:${55 + i * 24}px">${esc(q[1])}</span>` : '') + (q[3] !== undefined ? `<span class="vl d vivo" data-v="${q[3]}" style="top:${55 + i * 24}px"></span>` : '')).join('')}</div>`;
    const hCt = (c, p) => c.t === 'cmp' ? hCmp(c, p) : `<div class="el ct" data-p="${p}" title="${esc(desc(c.e))}">${cab(c.e)}<div class="sb">${SIMB[c.t]}</div></div>`;
    const hSlot = (p) => `<button class="slot" data-s="${p}" title="Pôr um contato aqui"><i>+</i></button>`;
    function hSaida(s, r) {
      if (s.t === 'escala') return caixa('SCALE_X', 'Int to Real', s, r, [['EN', '', 'ENO'], ['IN', pe(s.de), 'OUT', s.e], ['MIN', num(s.lo), '', s.de], ['MAX', num(s.hi)]], '0 a 27648 da entrada vira MIN a MAX em unidade de engenharia (NORM_X e SCALE_X juntos)');
      if (s.t === 'mover') return caixa('MOVE', 'Real', s, r, [['EN', '', 'ENO'], ['IN', num(s.v), 'OUT', s.e]], 'Grava o valor de IN no endereço de cima');
      if (s.t === 'saida') return caixa('SCALE_X', 'Real to Int', s, r, [['EN', '', 'ENO'], ['IN', pe(s.de), 'OUT', s.e], ['MIN', num(s.lo), '', s.de], ['MAX', num(s.hi)]], 'MIN a MAX vira 0 a 27648 na saída analógica: 0 a 10 V');
      if (s.t === 'pid') return caixa('PID', 'Compact', s, r, [['EN', '', 'Output', s.e], ['Setpoint', num(s.sp)], ['Input', pe(s.pv), '', s.pv], ['Gain', num(s.kp)], ['Ti', num(s.ti) + ' s']], 'Compara Input com Setpoint. Gain é a força da correção, Ti é o tempo do integral');
      if (s.t === 'ton' || s.t === 'tof') return `<div class="el sd cx" data-p="${r}/o" title="${s.t === 'ton' ? 'TON: conta enquanto IN conduz e liga Q ao chegar em PT' : 'TOF: Q liga com IN e só desliga PT depois que IN cai'}">${cab(s.e, 1)}<div class="bx"><div class="bt"><b>${s.t.toUpperCase()}</b><small>Time</small></div><div class="pn"><span>IN</span><span>Q</span></div><div class="pn"><span>PT</span><span>ET</span></div></div><span class="vl e" style="top:79px">${tempo(s.pt)}</span><span class="vl d vivo" style="top:79px"></span></div>`;
      if (s.t === 'ctu') return `<div class="el sd cx" data-p="${r}/o" title="CTU: soma 1 a cada subida de CU e liga Q quando CV chega em PV">${cab(s.e, 1)}<div class="bx"><div class="bt"><b>CTU</b><small>Int</small></div><div class="pn"><span>CU</span><span>Q</span></div><div class="pn"><span>R</span><span>CV</span></div><div class="pn"><span>PV</span><span></span></div></div><span class="vl e" style="top:79px">false</span><span class="vl d vivo" style="top:79px"></span><span class="vl e" style="top:103px">${s.pv}</span></div>`;
      return `<div class="el sd" data-p="${r}/o" title="${s.t === 'rstc' ? 'Zera o contador ' + s.e : esc(desc(s.e))}">${s.t === 'rstc' ? cab(s.e, 1) : cab(s.e)}<div class="sb">${SIMB[s.t]}</div></div>`;
    }
    function desenhar() {
      elProg.innerHTML = prog.map((d, r) => {
        let l = '';
        d.itens.forEach((it, i) => {
          l += hSlot(`${r}/${i}`);
          if (it.par) l += `<div class="par" data-i="${i}">${it.par.map((ramo, b) => `<div class="ramo" data-b="${b}">${ramo.map((c, k) => hCt(c, `${r}/${i}/${b}/${k}`)).join('<i class="fio c"></i>')}${hSlot(`${r}/${i}/${b}/${ramo.length}`)}<i class="fio estica"></i></div>`).join('')}</div>`;
          else l += hCt(it, `${r}/${i}`);
          l += `<i class="fio pw" data-i="${i}"></i>`;
        });
        l += hSlot(`${r}/${d.itens.length}`);
        return `<div class="nw" data-r="${r}"><div class="nw-cab"><span class="st">▼</span><b>Network ${r + 1}:</b><input class="com" value="${esc(d.com || '')}" placeholder="Título do network" maxlength="90"><button data-m="sobe" title="Subir">▲</button><button data-m="desce" title="Descer">▼</button><button data-m="apaga" title="Apagar o network">✕</button></div>
          <div class="nw-lin"><i class="tri"></i><i class="fio ini"></i>${l}<i class="fio estica fim"></i>${hSaida(d.out, r)}</div></div>`;
      }).join('') || '<p class="ld-nada">Programa vazio. Toque em <b>+ Network</b> ou escolha um dos <b>Programas prontos</b>.</p>';
      vivo();
    }
    function vivo() {
      const c = clp(); if (!c) return; const rt = SIM.clpDe(c), on = !!c.st.on && !!c.st.run, bt = $('.ld-run');
      bt.textContent = c.st.run ? 'RUN' : 'STOP'; bt.classList.toggle('stop', !c.st.run); bt.title = c.st.run ? 'CPU em RUN: toque para ir a STOP' : 'CPU em STOP: toque para ir a RUN'; tudo.classList.toggle('mon', on);
      $('.ld-av').textContent = !c.st.on ? 'CPU sem alimentação: leve 24 Vcc a L+ e M.' : !c.st.run ? 'CPU em STOP: as saídas ficam desligadas.' : (rt.avisos[0] || '');
      elProg.querySelectorAll('.nw').forEach((nw) => {
        const r = +nw.dataset.r, lv = rt.live[r], d = prog[r]; if (!lv || !d) return;
        nw.querySelector('.fio.ini').classList.toggle('on', on);
        d.itens.forEach((it, i) => {
          const v = lv.it[i];
          if (it.par) nw.querySelectorAll(`.par[data-i="${i}"] > .ramo`).forEach((ramo) => { const b = +ramo.dataset.b, vs = (v && v[b]) || []; ramo.querySelectorAll('.ct').forEach((x, k) => x.classList.toggle('on', on && !!vs[k])); ramo.classList.toggle('on', on && vs.length > 0 && vs.every(Boolean) && (i === 0 || !!lv.pw[i - 1])); });
          else { const x = nw.querySelector(`.ct[data-p="${r}/${i}"]`); if (x) x.classList.toggle('on', on && !!v); }
          const f = nw.querySelector(`.fio.pw[data-i="${i}"]`); if (f) f.classList.toggle('on', on && !!lv.pw[i]);
        });
        nw.querySelector('.fio.fim').classList.toggle('on', on && lv.out);
        const sd = nw.querySelector('.sd'), s = d.out, n = C.indice(s.e); let lig = on && lv.out;
        if (s.t === 'bobina' || s.t === 'set' || s.t === 'reset') lig = on && !!rt.ler(s.e); sd.querySelectorAll('[data-v]').forEach((q) => { const e = q.dataset.v, v = rt.ler(e); q.textContent = on ? num(/^MD/.test(e) ? +v || 0 : Math.round(+v || 0), /^MD/.test(e) ? 1 : 0) : ''; }); if (an(s.e)) lig = on && lv.out;
        sd.classList.toggle('on', lig); sd.classList.toggle('pw', on && lv.out);
        const vv = sd.querySelector('.vivo'); if (vv && !an(s.e)) { vv.textContent = s.t === 'ctu' ? String(rt.C[n].cv) : tempo(rt.T[n].et); sd.classList.toggle('q', on && !!(s.t === 'ctu' ? rt.C[n].q : rt.T[n].q)); }
      });
    }
    /** tabela de variáveis ao vivo, ao lado do programa */
    function lado() {
      const c = clp(); if (!c) return; const rt = SIM.clpDe(c), on = !!c.st.on, usa = new Set(); for (const d of prog) { for (const it of d.itens) for (const q of it.par ? it.par.flat() : [it]) { usa.add(q.e); if (an(String(q.v))) usa.add(q.v); } const u = d.out; for (const e of [u.e, u.de, u.pv, u.sp, u.v]) if (an(String(e))) usa.add(e); usa.add(u.e); }
      const lin = (e, v, ex) => `<tr class="${v ? 'on' : ''}${usa.has(e) ? ' usa' : ''}"><td><i></i></td><td>${pe(e)}</td><td>${esc(/^[IQ]/.test(e) ? (viz(e) || '—') : ex || '')}</td></tr>`;
      const mem = C.ENDS.M.filter((e) => usa.has(e)), tm = C.ENDS.T.filter((e) => usa.has(e)), ct = C.ENDS.C.filter((e) => usa.has(e));
      const h = `<h3>Entradas <small>24 Vcc em relação ao 1M</small></h3><table>${C.ENDS.I.map((e, i) => lin(e, on && rt.I[i])).join('')}</table><h3>Saídas <small>contato de relé</small></h3><table>${C.ENDS.Q.map((e, i) => lin(e, on && c.st.run && rt.Q[i])).join('')}</table>`
        + (mem.length ? `<h3>Memórias</h3><table>${mem.map((e) => lin(e, on && rt.M[C.indice(e)], 'bit interno')).join('')}</table>` : '')
        + (tm.length ? `<h3>Temporizadores</h3><table>${tm.map((e) => { const t = rt.T[C.indice(e)]; return lin(e, on && t.q, `${t.tipo.toUpperCase()} ${t.et.toFixed(1).replace('.', ',')} / ${String(t.pt).replace('.', ',')} s`); }).join('')}</table>` : '')
        + (ct.length ? `<h3>Contadores</h3><table>${ct.map((e) => { const k = rt.C[C.indice(e)]; return lin(e, on && k.q, `CTU ${k.cv} / ${k.pv}`); }).join('')}</table>` : '')
        + (() => { const G = [['Entradas analógicas', 'IW', '0 a 27648'], ['Saídas analógicas', 'QW', '0 a 27648'], ['Números reais', 'MD', 'conta do programa']].map(([t, k, s]) => { const L = C.ENDS[k].filter((e) => usa.has(e)); return L.length ? `<h3>${t} <small>${s}</small></h3><table class="num">${L.map((e) => { const v = on ? +rt.ler(e) || 0 : 0; return `<tr class="usa"><td></td><td>${pe(e)}</td><td>${esc(k === 'MD' ? nomeMD(e) || '' : viz(e) || '—')}</td><td>${num(k === 'MD' ? v : Math.round(v), k === 'MD' ? 2 : 0)}</td></tr>`; }).join('')}</table>` : ''; }); return G.join(''); })() + `<p class="ld-ciclo">${on && c.st.run ? `varreduras: ${rt.ciclos}` : on ? 'CPU em STOP' : 'CPU desligada'}</p>`;
      if (h !== assLado) { assLado = h; elLado.innerHTML = h; }
    }

    // ---------------------------------------------------------------- edição
    function gravar(reabre) { const c = clp(); if (!c) return; const e = SIM.clpPrograma(banc, c.id, prog); if (e) { o.toast && o.toast('Ladder: ' + e); prog = copia(c.st.prog || []); } else prog = copia(c.st.prog); assina = chave(); desenhar(); if (reabre) { const a = elProg.querySelector(`[data-p="${reabre}"]`); if (a) abrirPop(a); else fecharPop(); } }
    const pegar = (p) => { const q = p.split('/'), d = prog[+q[0]]; if (q[1] === 'o') return { d, o: d.out }; if (q.length === 2) return { d, c: d.itens[+q[1]], i: +q[1] }; return { d, c: d.itens[+q[1]].par[+q[2]][+q[3]], i: +q[1], b: +q[2], k: +q[3] }; };
    function inserir(p, t) { const q = p.split('/').map(Number), d = prog[q[0]]; if (!d) return; const novo = t === 'cmp' ? { t, op: '>=', e: 'MD20', v: 50 } : { t, e: 'I0.0' }; if (q.length === 2) { if (d.itens.length >= C.LIM.itens) return o.toast && o.toast(`No máximo ${C.LIM.itens} elementos em série por network.`); d.itens.splice(q[1], 0, novo); } else d.itens[q[1]].par[q[2]].splice(q[3], 0, novo); gravar(q.length === 2 ? `${q[0]}/${q[1]}` : p); }
    function paralelo(p) { const x = pegar(p); if (!x.c) return; if (x.b === undefined) x.d.itens[x.i] = { par: [[x.c], [{ t: 'na', e: 'I0.0' }]] }; else { if (x.d.itens[x.i].par.length >= C.LIM.ramos) return o.toast && o.toast(`No máximo ${C.LIM.ramos} ramos em paralelo.`); x.d.itens[x.i].par.push([{ t: 'na', e: 'I0.0' }]); } const par = x.d.itens[x.i].par; soltar(); gravar(`${p.split('/')[0]}/${x.i}/${par.length - 1}/0`); }
    function trocaSaida(d, t) { const s = d.out, bit = ['bobina', 'set', 'reset']; if (t === s.t) return; const md = /^MD/.test(s.e) ? s.e : 'MD20'; if (t === 'escala') { d.out = { t, e: md, de: 'IW96', lo: 0, hi: 100 }; return; } if (t === 'mover') { d.out = { t, e: md, v: 50 }; return; } if (t === 'saida') { d.out = { t, e: 'QW96', de: 'MD28', lo: 0, hi: 100 }; return; } if (t === 'pid') { d.out = { t, e: 'MD28', pv: 'MD20', sp: 'MD24', kp: 2, ti: 10 }; return; } if (bit.includes(t)) d.out = { t, e: bit.includes(s.t) ? s.e : 'M0.0' }; else if (t === 'ton' || t === 'tof') d.out = { t, e: /^T/.test(s.e) ? s.e : 'T1', pt: s.pt || 1 }; else d.out = t === 'ctu' ? { t, e: /^C/.test(s.e) ? s.e : 'C1', pv: s.pv || 3 } : { t, e: /^C/.test(s.e) ? s.e : 'C1' }; }
    function abrirPop(alvo) {
      const p = alvo.dataset.p, x = pegar(p); let h = '';
      const grade = (grupos, atual) => grupos.map((k) => `<div class="g"><i>${{ I: 'Entradas', Q: 'Saídas', M: 'Memórias', T: 'Temporizadores', C: 'Contadores', IW: 'Entradas analógicas', QW: 'Saídas analógicas', MD: 'Números reais' }[k]}</i>${(k === 'M' ? C.ENDS.M.slice(0, 16) : C.ENDS[k]).map((e) => `<button data-e="${e}" class="${e === atual ? 'sel' : ''}" title="${esc(desc(e))}">${pe(e)}<small>${esc(/^[IQ]/.test(e) ? (viz(e) || '—') : /^MD/.test(e) ? nomeMD(e) : '')}</small></button>`).join('')}</div>`).join('');
      const campo = (k, t, v, ps = 'any') => `<label class="num">${t} <input type="number" data-n="${k}" step="${ps}" value="${v}"></label>`, end = (k, t, L, v) => `<label class="num">${t} <select data-n="${k}">${L.map((e) => `<option ${e === v ? 'selected' : ''}>${e}</option>`).join('')}</select></label>`, MDS = C.ENDS.MD;
      if (x.c && x.c.t === 'cmp') h = `<div class="tit">Comparador: conduz quando a conta é verdadeira</div><div class="tipos op">${C.OPS.map((k) => `<button data-op="${esc(k)}" class="${k === x.c.op ? 'sel' : ''}">${esc(k)}</button>`).join('')}</div>${campo('v', 'Comparar com', typeof x.c.v === 'number' ? x.c.v : 0)}${grade(['MD', 'IW'], x.c.e)}<div class="acoes"><button data-x="par">+ Ramo em paralelo (OU)</button><button data-x="apaga" class="perigo">Apagar</button></div>`;
      else if (x.c) h = `<div class="tit">Contato</div><div class="tipos">${['na', 'nf', 'p', 'n', 'cmp'].map((t) => `<button data-t="${t}" class="${x.c.t === t ? 'sel' : ''}">${ICO[t]}<small>${NOME[t]}</small></button>`).join('')}</div>${grade(['I', 'Q', 'M', 'T', 'C'], x.c.e)}<div class="acoes"><button data-x="par">+ Ramo em paralelo (OU)</button><button data-x="apaga" class="perigo">Apagar contato</button></div>`;
      else { const s = x.o, gr = s.t === 'ton' || s.t === 'tof' ? ['T'] : s.t === 'ctu' || s.t === 'rstc' ? ['C'] : s.t === 'saida' ? ['QW'] : an(s.e) ? ['MD'] : ['Q', 'M']; h = `<div class="tit">Instrução de saída do network</div><div class="tipos">${['bobina', 'set', 'reset', 'ton', 'tof', 'ctu', 'rstc', 'escala', 'mover', 'pid', 'saida'].map((t) => `<button data-t="${t}" class="${s.t === t ? 'sel' : ''}">${ICO[t]}<small>${NOME[t]}</small></button>`).join('')}</div>${grade(gr, s.e)}${s.t === 'ton' || s.t === 'tof' ? `<label class="num">PT: tempo em segundos <input type="number" data-n="pt" min="0.1" max="999" step="0.1" value="${s.pt}"></label>` : ''}${s.t === 'ctu' ? `<label class="num">PV: contar até <input type="number" data-n="pv" min="1" max="9999" step="1" value="${s.pv}"></label>` : ''}${s.t === 'escala' ? end('de', 'Entrada', C.ENDS.IW, s.de) + campo('lo', 'Valor em 4 mA (ou 0 V)', s.lo) + campo('hi', 'Valor em 20 mA (ou 10 V)', s.hi) : ''}${s.t === 'saida' ? end('de', 'De onde vem', MDS, s.de) + campo('lo', 'Valor que dá 0 V', s.lo) + campo('hi', 'Valor que dá 10 V', s.hi) : ''}${s.t === 'mover' ? campo('v', 'Valor', typeof s.v === 'number' ? s.v : 0) : ''}${s.t === 'pid' ? end('pv', 'Medido (Input)', MDS, s.pv) + (typeof s.sp === 'number' ? campo('sp', 'Pedido (Setpoint)', s.sp) : end('sp', 'Pedido (Setpoint)', MDS, s.sp)) + campo('kp', 'Ganho (Gain)', s.kp, 0.1) + campo('ti', 'Tempo do integral (Ti), em segundos', s.ti, 0.1) + `<label class="num"><input type="checkbox" data-n="inv" ${s.inv ? 'checked' : ''}> Ação invertida (medido alto acelera)</label>` : ''}`; }
      pop.innerHTML = h + '<button class="fechar" data-x="fecha">Fechar</button>'; pop.hidden = false; popP = p;
      const r = alvo.getBoundingClientRect(), hr = tudo.getBoundingClientRect(); pop.style.left = Math.max(6, Math.min(hr.width - pop.offsetWidth - 6, r.left - hr.left - 60)) + 'px'; const ab = r.bottom - hr.top + 6; pop.style.top = (ab + pop.offsetHeight > hr.height ? Math.max(4, r.top - hr.top - pop.offsetHeight - 6) : ab) + 'px';
      elProg.querySelectorAll('.sel-ed').forEach((e) => e.classList.remove('sel-ed')); alvo.classList.add('sel-ed');
    }
    const fecharPop = () => { pop.hidden = true; popP = ''; elProg.querySelectorAll('.sel-ed').forEach((e) => e.classList.remove('sel-ed')); };
    const soltar = () => { pincel = null; host.querySelectorAll('.pc').forEach((p) => p.classList.remove('sel')); tudo.classList.remove('pin-c', 'pin-o', 'pin-r'); };
    pop.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return; if (b.dataset.x === 'fecha') return fecharPop(); const p = popP, x = pegar(p);
      if (x.c) {
        if (b.dataset.op) { x.c.op = b.dataset.op; return gravar(p); } if (b.dataset.t) { const t = b.dataset.t; if (t === 'cmp') Object.assign(x.c, { t, op: '>=', e: 'MD20', v: 50 }); else x.c.t = t; return gravar(p); } if (b.dataset.e) { x.c.e = b.dataset.e; fecharPop(); return gravar(); } if (b.dataset.x === 'par') return paralelo(p);
        if (b.dataset.x === 'apaga') { if (x.b === undefined) x.d.itens.splice(x.i, 1); else { const par = x.d.itens[x.i].par; par[x.b].splice(x.k, 1); if (!par[x.b].length) par.splice(x.b, 1); if (par.length === 1) x.d.itens.splice(x.i, 1, ...par[0]); } fecharPop(); return gravar(); }
      } else { if (b.dataset.t) { trocaSaida(x.d, b.dataset.t); return gravar(p); } if (b.dataset.e) { x.o.e = b.dataset.e; fecharPop(); return gravar(); } }
    });
    pop.addEventListener('change', (ev) => { const n = ev.target.dataset.n; if (!n) return; const x = pegar(popP), v = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.tagName === 'SELECT' ? ev.target.value : Number(ev.target.value); (x.c || x.o)[n] = v; gravar(popP); });
    elProg.addEventListener('click', (ev) => {
      const slot = ev.target.closest('.slot'); if (slot) return inserir(slot.dataset.s, pincel && PALETA.find((q) => q[0] === pincel)[2] === 'c' ? pincel : 'na');
      const m = ev.target.closest('[data-m]'); if (m) { const r = +m.closest('.nw').dataset.r; if (m.dataset.m === 'apaga') prog.splice(r, 1); else { const j = r + (m.dataset.m === 'sobe' ? -1 : 1); if (j < 0 || j >= prog.length) return; [prog[r], prog[j]] = [prog[j], prog[r]]; } fecharPop(); return gravar(); }
      const a = ev.target.closest('.ct, .sd'); if (!a) return; if (pincel === 'ramo' && a.classList.contains('ct')) return paralelo(a.dataset.p);
      if (a.classList.contains('sd') && pincel && PALETA.find((q) => q[0] === pincel)[2] === 'o') { trocaSaida(prog[+a.dataset.p.split('/')[0]], pincel); soltar(); return gravar(a.dataset.p); } abrirPop(a);
    });
    elProg.addEventListener('change', (ev) => { if (ev.target.classList.contains('com')) { prog[+ev.target.closest('.nw').dataset.r].com = ev.target.value; gravar(); } });
    $('.ld-fav').addEventListener('click', (ev) => { const p = ev.target.closest('.pc'); if (!p) return; const t = p.dataset.t; if (pincel === t) return soltar(); soltar(); pincel = t; p.classList.add('sel'); tudo.classList.add({ c: 'pin-c', o: 'pin-o', r: 'pin-r' }[PALETA.find((q) => q[0] === t)[2]]); });
    $('.ld-topo').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a, c = clp(); if (!c) return;
      if (a === 'run') banc.acao(c.id, { run: !c.st.run }); else if (a === 'ver') o.ver && o.ver(c.id);
      else if (a === 'novo') { if (prog.length >= C.LIM.degraus) return o.toast && o.toast(`No máximo ${C.LIM.degraus} networks.`); prog.push({ com: '', itens: [], out: { t: 'bobina', e: 'Q0.0' } }); gravar(); elProg.parentNode.scrollTop = elProg.parentNode.scrollHeight; }
      else if (a === 'limpar') { const volta = () => { clearTimeout(b._t); b._t = 0; b.textContent = 'Apagar tudo'; b.classList.remove('l'); }; if (b._t) { volta(); prog = []; fecharPop(); gravar(); } else { b.textContent = 'Toque de novo para apagar'; b.classList.add('l'); b._t = setTimeout(volta, 3500); } }
    });
    $('.ld-ex').addEventListener('change', (ev) => { const id = ev.target.value, p = C.PROGRAMAS.find((q) => q.id === id); ev.target.value = ''; if (!p) return; prog = copia(p.prog); fecharPop(); gravar(); o.toast && o.toast(`${p.nome}: ${p.texto}`); });
    $('.ld-qual').addEventListener('change', (ev) => { idAtual = ev.target.value; banc.sel.clp = idAtual; assina = ''; });
    vazio.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.mt) o.monta && o.monta(b.dataset.mt); else if (b.dataset.a === 'poe') o.poe && o.poe(); });

    const chave = () => { const c = clp(); return c ? c.id + '|' + JSON.stringify(c.st.prog || []) + '|' + banc.fios.length + '|' + clps().map((q) => q.id).join() : ''; };
    function quadro() {
      const c = clp();
      if (!c) { if (tudo.hidden && !vazio.hidden) return; tudo.hidden = true; vazio.hidden = false; assina = ''; const livre = !o.livre || o.livre();
        vazio.innerHTML = `<div class="ld-cartao"><div class="ld-ico">${ICO.na}${ICO.bobina}</div><h2>Não há CLP na bancada</h2><p>${livre ? 'Ponha um S7-1200 no painel e ligue os fios, ou comece de uma montagem pronta: peças, fios e programa já no lugar.' : 'Esta aula não usa CLP. As aulas do módulo <b>CLP e Ladder</b> e o <b>Uso livre</b> têm.'}</p>${livre ? `<div class="ld-ops"><button class="ld-b dest" data-a="poe">Pôr um CLP na bancada</button>${Object.entries(C.MONTAGENS).map(([k, m]) => `<button class="ld-b" data-mt="${k}"><b>${esc(m.nome)}</b><small>${esc(m.sub)}</small></button>`).join('')}</div>` : ''}</div>`; return; }
      if (tudo.hidden) { tudo.hidden = false; vazio.hidden = true; }
      if (c.id !== idAtual) { idAtual = c.id; assina = ''; }
      const k = chave(); if (k !== assina) { assina = k; prog = copia(c.st.prog || []); const L = clps(), q = $('.ld-qual'); q.hidden = L.length < 2; q.innerHTML = L.map((x) => `<option ${x.id === c.id ? 'selected' : ''}>${x.id}</option>`).join(''); $('.ld-cam').innerHTML = `Bancada <i>▸</i> ${esc(c.id)} [CPU 1214C DC/DC/Rly] <i>▸</i> Program blocks <i>▸</i> <b>Main [OB1]</b>`; if (pop.hidden) desenhar(); }
      vivo(); lado();
    }
    return { quadro, foca(id) { idAtual = id; assina = ''; } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
