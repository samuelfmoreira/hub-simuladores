// Editor Ladder do CLP virtual, com a cara do editor LAD do TIA Portal: bloco Main [OB1], barra de favoritos, networks
// numerados com título, barra de energia só à esquerda, endereço (%I0.0) e nome da variável ("B1_Liga") em cima de cada
// elemento, caixas TON e CTU com os pinos, e a monitoração em verde contínuo (conduz) e azul tracejado (não conduz).
// É parecido, não é o TIA: cada network tem contatos em série, ramos em paralelo e uma instrução de saída.
// Arraste um favorito para um "+" do network (ou clique no favorito e depois no "+"). Clique num elemento para editar.
import { motor } from './motor.js';

const SIMB = {
  na: '<svg viewBox="0 0 46 26"><path d="M0 13H17M29 13H46M17 3V23M29 3V23"/></svg>',
  nf: '<svg viewBox="0 0 46 26"><path d="M0 13H17M29 13H46M17 3V23M29 3V23M15 22L31 4"/></svg>',
  p: '<svg viewBox="0 0 46 26"><path d="M0 13H17M29 13H46M17 3V23M29 3V23"/><text x="23" y="17.5">P</text></svg>',
  bobina: '<svg viewBox="0 0 46 26"><path d="M0 13H13M33 13H46M19 3Q9 13 19 23M27 3Q37 13 27 23"/></svg>',
  set: '<svg viewBox="0 0 46 26"><path d="M0 13H13M33 13H46M19 3Q9 13 19 23M27 3Q37 13 27 23"/><text x="23" y="17.5">S</text></svg>',
  reset: '<svg viewBox="0 0 46 26"><path d="M0 13H13M33 13H46M19 3Q9 13 19 23M27 3Q37 13 27 23"/><text x="23" y="17.5">R</text></svg>',
};
const PALETA = [
  ['na', 'Contato normalmente aberto', 'c'], ['nf', 'Contato normalmente fechado', 'c'], ['p', 'Contato de borda de subida (P)', 'c'],
  ['ramo', 'Abrir ramo em paralelo (OU): solte em cima de um contato', 'r'],
  ['bobina', 'Bobina (atribuição)', 'o'], ['set', 'Ligar saída (S)', 'o'], ['reset', 'Desligar saída (R)', 'o'], ['ton', 'Temporizador TON (atraso para ligar)', 'o'], ['ctu', 'Contador crescente CTU', 'o'], ['rstc', 'Zerar contador (R)', 'o'],
];
const NOME_SAIDA = { bobina: 'Bobina', set: 'Ligar (S)', reset: 'Desligar (R)', ton: 'Temporizador TON', ctu: 'Contador CTU', rstc: 'Zerar contador' };
const CX = { ton: '<svg viewBox="0 0 46 26"><rect x="9" y="2" width="28" height="22" fill="none"/><path d="M0 13H9M37 13H46"/><text x="23" y="16.5" style="font-size:8.5px">TON</text></svg>', ctu: '<svg viewBox="0 0 46 26"><rect x="9" y="2" width="28" height="22" fill="none"/><path d="M0 13H9M37 13H46"/><text x="23" y="16.5" style="font-size:8.5px">CTU</text></svg>' };
CX.rstc = SIMB.reset;
CX.ramo = '<svg viewBox="0 0 46 26"><path d="M4 6H42M12 6V20H34V6"/><path d="M19 20h8" style="stroke-width:4"/></svg>';
const TAG_Q = ['M1_Esteira', 'Y1_Expulsor', 'H1_Verde', 'H2_Vermelho', 'H3_Amarelo', 'Reserva'];
/** Tempo no formato do TIA Portal: T#1S_800MS. */
const tempo = (seg) => { const ms = Math.round(seg * 1000), s2 = Math.floor(ms / 1000), r = ms % 1000; return 'T#' + (s2 ? s2 + 'S' : '') + (s2 && r ? '_' : '') + (r || !s2 ? r + 'MS' : ''); };
const copia = (o) => JSON.parse(JSON.stringify(o));

export function criarLadder(host, F, api) {
  host.innerHTML = `
    <div class="lad-barra">
      <span class="tia-caminho">Bancada de sensores <i>▸</i> PLC_1 [${F.clp.cpu}] <i>▸</i> Program blocks <i>▸</i> <b>Main [OB1]</b></span>
      <button class="botao run" data-a="run"></button>
      <select class="exemplos"><option value="">Carregar um programa pronto…</option>${F.exemplos.map((e) => `<option value="${e.id}">${e.nome}</option>`).join('')}</select>
      <button class="botao" data-a="novo">Inserir network</button>
      <button class="botao" data-a="limpar">Apagar tudo</button>
      <span class="lad-aviso"></span>
    </div>
    <div class="lad-paleta"><b class="fav">Favoritos</b>${PALETA.map(([t, nome, k]) => `<div class="peca ${k}" draggable="true" data-t="${t}" title="${nome}">${CX[t] || SIMB[t]}</div>`).join('')}
      <span class="lad-dica">Clique num <i>+</i> da linha para pôr um contato (ou arraste um favorito até ele). Para um OU, solte o favorito de ramo em cima de um contato. Clique num elemento para trocar o endereço. Verde contínuo: conduz. Azul tracejado: não conduz.</span></div>
    <div class="lad-titulo"><b>Block title:</b> Main Program Sweep (Cycle) <span>· linguagem LAD · ciclo de 20 ms</span></div>
    <div class="lad-prog"></div>
    <div class="lad-pop" hidden></div>`;
  host.classList.add('tia');
  const elProg = host.querySelector('.lad-prog'), pop = host.querySelector('.lad-pop'), elAviso = host.querySelector('.lad-aviso'), btRun = host.querySelector('.run');
  let prog = [], progRev = -1, S = null, pincel = null, enviando = false;

  // ---------------------------------------------------------------- nomes dos endereços (mudam com a ligação)
  function descricao(e) {
    if (e === 'I0.0' && temFio('b1:14', 'clp:I0')) return 'B1 liga';
    if (e === 'I0.1' && temFio('b2:12', 'clp:I1')) return 'B2 desliga (NF)';
    if (e[0] === 'I' && S) { const i = (e[1] === '8' ? 8 : 0) + +e[3]; const n = S.est.findIndex((x) => x && x.dica && x.dica.entrada === i); if (n >= 0) return `E${n + 1} ${F.sensores.find((q) => q.id === S.est[n].id).modelo.split(' ')[0]}`; return 'sem ligação'; }
    if (e[0] === 'Q') return F.saidas[+e[3]].replace(' · ', ' ');
    if (e[0] === 'M') return 'memória';
    if (e[0] === 'T') return 'temporizador';
    return 'contador';
  }
  /** Nome da variável como aparece na tabela de variáveis do CLP (muda com a ligação). */
  function tag(e) {
    if (e[0] === 'T') return `"${e}".Q`; if (e[0] === 'C') return `"${e}".QU`;
    if (e[0] === 'Q') return `"${TAG_Q[+e[3]]}"`; if (e[0] === 'M') return `"Memoria_${e[3]}"`;
    if (e === 'I0.0' && temFio('b1:14', 'clp:I0')) return '"B1_Liga"'; if (e === 'I0.1' && temFio('b2:12', 'clp:I1')) return '"B2_Desliga"';
    const i = (e[1] === '8' ? 8 : 0) + +e[3], n = S ? S.est.findIndex((x) => x && x.dica && x.dica.entrada === i) : -1;
    return n >= 0 ? `"E${n + 1}_${F.sensores.find((q) => q.id === S.est[n].id).modelo.split(/[ -]/)[0]}"` : `"Tag_${i + 1}"`;
  }
  const temFio = (a, b) => !!S && S.fios.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const ENDS = { I: Array.from({ length: 8 }, (_, i) => `I0.${i}`), J: Array.from({ length: 8 }, (_, i) => `I8.${i}`), Q: Array.from({ length: 6 }, (_, i) => `Q0.${i}`), M: Array.from({ length: 8 }, (_, i) => `M0.${i}`), T: ['T1', 'T2', 'T3', 'T4'], C: ['C1', 'C2', 'C3', 'C4'] };

  // ---------------------------------------------------------------- desenho
  const pe = (e) => (/^[IQM]/.test(e) ? '%' + e : e);            // como o TIA Portal mostra: %I0.0, %Q0.0, %M0.0
  const cab = (e, inst) => (inst ? `<div class="end">${inst === 'db' ? '%DB' + (+e[1] + (e[0] === 'C' ? 4 : 0)) : ''}</div><div class="tag">"${e}"</div>` : `<div class="end">${/^[IQM]/.test(e) ? pe(e) : ''}</div><div class="tag">${tag(e)}</div>`);
  const htmlContato = (c, caminho) => `<div class="ct" data-p="${caminho}" title="${descricao(c.e)}">${cab(c.e)}<div class="simb">${SIMB[c.t]}</div></div>`;
  const htmlSlot = (caminho) => `<div class="slot" data-s="${caminho}" title="Clique para pôr um contato aqui, ou solte um favorito"><i>+</i></div>`;
  function htmlSaida(o, r) {
    if (o.t === 'ton') return `<div class="sd cx" data-p="${r}/o" title="Temporizador ${o.e}: conta enquanto a entrada IN conduz e liga Q ao chegar em PT">${cab(o.e, 'db')}
      <div class="bloco"><div class="tit"><b>TON</b><small>Time</small></div><div class="pino"><span>IN</span><span>Q</span></div><div class="pino"><span>PT</span><span>ET</span></div></div>
      <div class="val esq" style="top:84px">${tempo(o.pt)}</div><div class="val dir vivo" style="top:84px"></div><div class="stub"></div></div>`;
    if (o.t === 'ctu') return `<div class="sd cx" data-p="${r}/o" title="Contador ${o.e}: soma 1 a cada subida de CU e liga Q quando CV chega em PV">${cab(o.e, 'db')}
      <div class="bloco"><div class="tit"><b>CTU</b><small>Int</small></div><div class="pino"><span>CU</span><span>Q</span></div><div class="pino"><span>R</span><span>CV</span></div><div class="pino"><span>PV</span><span></span></div></div>
      <div class="val esq" style="top:84px">false</div><div class="val dir vivo" style="top:84px"></div><div class="val esq" style="top:102px">${o.pv}</div><div class="stub"></div></div>`;
    return `<div class="sd" data-p="${r}/o" title="${o.t === 'rstc' ? 'Zera o contador ' + o.e : descricao(o.e)}">${o.t === 'rstc' ? cab(o.e, true) : cab(o.e)}<div class="simb">${SIMB[o.t === 'rstc' ? 'reset' : o.t]}</div></div>`;
  }
  function desenhar() {
    elProg.innerHTML = prog.map((d, r) => {
      let linha = '';
      d.itens.forEach((it, i) => {
        linha += htmlSlot(`${r}/${i}`);
        if (it.par) linha += `<div class="par" data-i="${i}">${it.par.map((ramo, b) => `<div class="ramo" data-b="${b}">${ramo.map((c, k) => htmlContato(c, `${r}/${i}/${b}/${k}`)).join('<div class="fio c"></div>')}${htmlSlot(`${r}/${i}/${b}/${ramo.length}`)}<div class="fio estica"></div></div>`).join('')}</div>`;
        else linha += htmlContato(it, `${r}/${i}`);
        linha += `<div class="fio pw" data-i="${i}"></div>`;
      });
      linha += htmlSlot(`${r}/${d.itens.length}`);
      return `<div class="deg" data-r="${r}">
        <div class="deg-cab"><span class="seta">▼</span><span class="num">Network ${r + 1}:</span><input class="com" value="${(d.com || '').replace(/"/g, '&quot;')}" placeholder="Título do network" maxlength="90">
          <button class="mini" data-m="sobe" title="Subir o network">▲</button><button class="mini" data-m="desce" title="Descer o network">▼</button><button class="mini" data-m="apaga" title="Apagar o network">✕</button></div>
        <div class="deg-linha"><div class="trilho"></div><div class="fio ini"></div>${linha}<div class="fio estica fim"></div>${htmlSaida(d.out, r)}</div></div>`;
    }).join('') || '<p class="vazio">Programa vazio. Clique em "Inserir network" ou carregue um programa pronto.</p>';
    vivo();
  }
  function vivo() {
    if (!S) return;
    const C = S.clp, on = C.on && C.run;
    btRun.textContent = C.run ? 'CPU em RUN (clique para STOP)' : 'CPU em STOP (clique para RUN)'; btRun.classList.toggle('stop', !C.run); host.classList.toggle('mon', on);
    elAviso.textContent = !C.on ? 'CPU sem alimentação: ligue a fonte e os bornes L+ e M.' : (C.avisos[0] || '');
    elProg.querySelectorAll('.deg').forEach((deg) => {
      const r = +deg.dataset.r, lv = C.live[r], d = prog[r]; if (!lv || !d) return;
      deg.querySelector('.fio.ini').classList.toggle('on', on);
      d.itens.forEach((it, i) => {
        const v = lv.it[i];
        if (it.par) deg.querySelectorAll(`.par[data-i="${i}"] .ramo`).forEach((ramo) => { const b = +ramo.dataset.b; const vs = (v && v[b]) || []; ramo.querySelectorAll('.ct').forEach((c, k) => c.classList.toggle('on', on && !!vs[k])); ramo.classList.toggle('on', on && vs.length > 0 && vs.every(Boolean) && (i === 0 || !!lv.pw[i - 1])); });
        else { const c = deg.querySelector(`.ct[data-p="${r}/${i}"]`); if (c) c.classList.toggle('on', on && !!v); }
        const f = deg.querySelector(`.fio.pw[data-i="${i}"]`); if (f) f.classList.toggle('on', on && !!lv.pw[i]);
      });
      deg.querySelectorAll('.fim').forEach((f) => f.classList.toggle('on', on && lv.out));
      const sd = deg.querySelector('.sd'), o = d.out, n = +o.e[o.e.length - 1];
      let ligada = on && lv.out;
      if (o.t === 'bobina' || o.t === 'set' || o.t === 'reset') ligada = on && (o.e[0] === 'Q' ? C.Q[n] : C.M[n]);
      sd.classList.toggle('on', ligada);
      const vv = sd.querySelector('.vivo');
      if (vv) { vv.textContent = o.t === 'ton' ? tempo(C.T[n - 1].et) : String(C.C[n - 1].cv); sd.classList.toggle('q', on && !!(o.t === 'ton' ? C.T[n - 1].q : C.C[n - 1].q)); }
    });
  }

  // ---------------------------------------------------------------- edição
  async function gravar() {
    enviando = true; const r = await api.enviar({ cmd: 'programa', prog });
    enviando = false; if (!r || r.ok === false) await carregar(); else { progRev = r.progRev; desenhar(); }
  }
  async function carregar() { const j = motor.programa(); prog = j.prog; progRev = j.rev; desenhar(); }
  function inserir(caminho, t) {
    const p = caminho.split('/').map(Number), d = prog[p[0]]; if (!d) return;
    const novo = { t, e: 'I0.0' };
    if (p.length === 2) d.itens.splice(p[1], 0, novo); else d.itens[p[1]].par[p[2]].splice(p[3], 0, novo);
    gravar().then(() => { const alvo = elProg.querySelector(`.ct[data-p="${p.length === 2 ? `${p[0]}/${p[1]}` : caminho}"]`); if (alvo) abrirPop(alvo); });
  }
  function pegar(caminho) { const p = caminho.split('/'); const d = prog[+p[0]]; if (p[1] === 'o') return { d, o: d.out }; if (p.length === 2) return { d, c: d.itens[+p[1]], i: +p[1] }; return { d, c: d.itens[+p[1]].par[+p[2]][+p[3]], i: +p[1], b: +p[2], k: +p[3] }; }

  function abrirPop(alvo) {
    const caminho = alvo.dataset.p, x = pegar(caminho); let h = '';
    const grade = (grupos, atual) => grupos.map((g) => `<div class="g"><i>${{ I: 'Entradas da CPU 1212C', J: 'Entradas do SM 1221', Q: 'Saídas da CPU', M: 'Memórias', T: 'Temporizadores', C: 'Contadores' }[g]}</i>${ENDS[g].map((e) => `<button data-e="${e}" class="${e === atual ? 'sel' : ''}" title="${descricao(e)}">${pe(e)}<small>${descricao(e)}</small></button>`).join('')}</div>`).join('');
    if (x.c) {
      h = `<div class="tit">Contato</div><div class="tipos">${['na', 'nf', 'p'].map((t) => `<button data-t="${t}" class="${x.c.t === t ? 'sel' : ''}">${SIMB[t]}<small>${PALETA.find((q) => q[0] === t)[1]}</small></button>`).join('')}</div>${grade(['I', 'J', 'Q', 'M', 'T', 'C'], x.c.e)}
        <div class="acoes"><button data-x="par">+ Ramo em paralelo (OU)</button><button data-x="apaga" class="perigo">Apagar contato</button></div>`;
    } else {
      const o = x.o, grupos = o.t === 'ton' ? ['T'] : (o.t === 'ctu' || o.t === 'rstc') ? ['C'] : ['Q', 'M'];
      h = `<div class="tit">Instrução de saída do network</div><div class="tipos saidas">${Object.keys(NOME_SAIDA).map((t) => `<button data-t="${t}" class="${o.t === t ? 'sel' : ''}">${CX[t] || SIMB[t]}<small>${NOME_SAIDA[t]}</small></button>`).join('')}</div>${grade(grupos, o.e)}
        ${o.t === 'ton' ? `<label class="num">PT: tempo em segundos <input type="number" data-n="pt" min="0.1" max="999" step="0.1" value="${o.pt}"></label>` : ''}${o.t === 'ctu' ? `<label class="num">PV: contar até <input type="number" data-n="pv" min="1" max="9999" step="1" value="${o.pv}"></label>` : ''}`;
    }
    pop.innerHTML = h + '<button class="fechar" data-x="fecha">Fechar</button>'; pop.hidden = false; pop.dataset.p = caminho;
    const r = alvo.getBoundingClientRect(), hr = host.getBoundingClientRect();
    pop.style.left = Math.max(6, Math.min(hr.width - pop.offsetWidth - 6, r.left - hr.left - 40)) + 'px';
    const abaixo = r.bottom - hr.top + 6; pop.style.top = (abaixo + pop.offsetHeight > hr.height ? Math.max(4, r.top - hr.top - pop.offsetHeight - 6) : abaixo) + 'px';
    elProg.querySelectorAll('.sel-ed').forEach((e) => e.classList.remove('sel-ed')); alvo.classList.add('sel-ed');
  }
  const fecharPop = () => { pop.hidden = true; elProg.querySelectorAll('.sel-ed').forEach((e) => e.classList.remove('sel-ed')); };
  function reabrir(caminho) { gravar().then(() => { const a = elProg.querySelector(`[data-p="${caminho}"]`); if (a) abrirPop(a); else fecharPop(); }); }

  pop.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const caminho = pop.dataset.p, x = pegar(caminho);
    if (b.dataset.x === 'fecha') return fecharPop();
    if (x.c) {
      if (b.dataset.t) { x.c.t = b.dataset.t; return reabrir(caminho); }
      if (b.dataset.e) { x.c.e = b.dataset.e; fecharPop(); return gravar(); }
      if (b.dataset.x === 'apaga') {
        if (x.b === undefined) x.d.itens.splice(x.i, 1);
        else { const par = x.d.itens[x.i].par; par[x.b].splice(x.k, 1); if (!par[x.b].length) par.splice(x.b, 1); if (par.length === 1) x.d.itens.splice(x.i, 1, ...par[0]); }
        fecharPop(); return gravar();
      }
      if (b.dataset.x === 'par') return paralelo(caminho);
    } else {
      if (b.dataset.t) { trocarSaida(x.d, b.dataset.t); return reabrir(caminho); }
      if (b.dataset.e) { x.o.e = b.dataset.e; fecharPop(); return gravar(); }
    }
  });
  pop.addEventListener('change', (ev) => { const n = ev.target.dataset.n; if (!n) return; const x = pegar(pop.dataset.p); x.o[n] = Number(ev.target.value); gravar(); });
  /** Abre um ramo em paralelo (OU) embaixo do contato e já abre a escolha do endereço do contato novo. */
  function paralelo(caminho) {
    const x = pegar(caminho); if (!x.c) return;
    if (x.b === undefined) x.d.itens[x.i] = { par: [[x.c], [{ t: 'na', e: 'I0.0' }]] }; else x.d.itens[x.i].par.push([{ t: 'na', e: 'I0.0' }]);
    const par = x.d.itens[x.i].par; soltarPincel(); return reabrir(`${caminho.split('/')[0]}/${x.i}/${par.length - 1}/0`);
  }
  function trocarSaida(d, t) {
    const o = d.out, bit = ['bobina', 'set', 'reset'];
    if (bit.includes(t)) d.out = { t, e: bit.includes(o.t) ? o.e : 'M0.0' };
    else if (t === 'ton') d.out = { t, e: o.t === 'ton' ? o.e : 'T1', pt: o.pt || 1 };
    else d.out = t === 'ctu' ? { t, e: /^C/.test(o.e) ? o.e : 'C1', pv: o.pv || 3 } : { t, e: /^C/.test(o.e) ? o.e : 'C1' };
  }

  elProg.addEventListener('click', (ev) => {
    const slot = ev.target.closest('.slot'); if (slot) { if (pincel && PALETA.find((q) => q[0] === pincel)[2] === 'c') inserir(slot.dataset.s, pincel); else inserir(slot.dataset.s, 'na'); return; }
    const m = ev.target.closest('[data-m]');
    if (m) { const r = +m.closest('.deg').dataset.r; if (m.dataset.m === 'apaga') prog.splice(r, 1); else { const j = r + (m.dataset.m === 'sobe' ? -1 : 1); if (j < 0 || j >= prog.length) return; [prog[r], prog[j]] = [prog[j], prog[r]]; } fecharPop(); return gravar(); }
    const alvo = ev.target.closest('.ct, .sd');
    if (alvo && pincel === 'ramo' && alvo.classList.contains('ct')) return paralelo(alvo.dataset.p);
    if (alvo) { if (alvo.classList.contains('sd') && pincel && PALETA.find((q) => q[0] === pincel)[2] === 'o') { trocarSaida(prog[+alvo.dataset.p.split('/')[0]], pincel); soltarPincel(); return reabrir(alvo.dataset.p); } abrirPop(alvo); }
  });
  elProg.addEventListener('change', (ev) => { if (ev.target.classList.contains('com')) { prog[+ev.target.closest('.deg').dataset.r].com = ev.target.value; gravar(); } });
  // arrastar da paleta
  const paleta = host.querySelector('.lad-paleta');
  function soltarPincel() { pincel = null; paleta.querySelectorAll('.peca').forEach((p) => p.classList.remove('sel')); host.classList.remove('pincel-c', 'pincel-o', 'pincel-r'); }
  paleta.addEventListener('click', (ev) => { const p = ev.target.closest('.peca'); if (!p) return; const t = p.dataset.t; if (pincel === t) return soltarPincel(); soltarPincel(); pincel = t; p.classList.add('sel'); host.classList.add({ c: 'pincel-c', o: 'pincel-o', r: 'pincel-r' }[PALETA.find((q) => q[0] === t)[2]]); });
  paleta.addEventListener('dragstart', (ev) => { const p = ev.target.closest('.peca'); if (!p) return; ev.dataTransfer.setData('text/plain', p.dataset.t); ev.dataTransfer.effectAllowed = 'copy'; host.classList.add({ c: 'pincel-c', o: 'pincel-o', r: 'pincel-r' }[PALETA.find((q) => q[0] === p.dataset.t)[2]]); });
  paleta.addEventListener('dragend', () => { if (!pincel) host.classList.remove('pincel-c', 'pincel-o', 'pincel-r'); elProg.querySelectorAll('.alvo').forEach((e) => e.classList.remove('alvo')); });
  elProg.addEventListener('dragover', (ev) => { const a = ev.target.closest('.slot, .sd, .ct'); elProg.querySelectorAll('.alvo').forEach((e) => e !== a && e.classList.remove('alvo')); if (a) { ev.preventDefault(); a.classList.add('alvo'); } });
  elProg.addEventListener('drop', (ev) => {
    ev.preventDefault(); const t = ev.dataTransfer.getData('text/plain'), q = PALETA.find((x) => x[0] === t); if (!q) return;
    const slot = ev.target.closest('.slot'), sd = ev.target.closest('.sd'), ct = ev.target.closest('.ct');
    if (ct && q[2] === 'r') paralelo(ct.dataset.p);
    else if (slot && q[2] === 'c') inserir(slot.dataset.s, t);
    else if (sd && q[2] === 'o') { trocarSaida(prog[+sd.dataset.p.split('/')[0]], t); reabrir(sd.dataset.p); }
  });
  host.querySelector('.lad-barra').addEventListener('click', (ev) => {
    const a = ev.target.dataset.a;
    if (a === 'run') api.enviar({ cmd: 'clp', run: !(S && S.clp.run) });
    else if (a === 'novo') { prog.push({ com: '', itens: [], out: { t: 'bobina', e: 'M0.0' } }); gravar().then(() => { elProg.scrollTop = elProg.scrollHeight; }); }
    else if (a === 'limpar') {                                                          // confirma no próprio botão: a janela confirm() do navegador é bloqueada em algumas páginas
      const b = ev.target, volta = () => { clearTimeout(b.__t); b.__t = 0; b.textContent = 'Apagar tudo'; b.classList.remove('ativo'); };
      if (b.__t) { volta(); prog = []; fecharPop(); gravar(); } else { b.textContent = 'Clique de novo para apagar'; b.classList.add('ativo'); b.__t = setTimeout(volta, 3500); }
    }
  });
  host.querySelector('.exemplos').addEventListener('change', (ev) => { const id = ev.target.value; ev.target.value = ''; if (id) api.enviar({ cmd: 'exemplo', id }); });

  let chaveDesc = '';
  function atualizar(novo) {
    S = novo;
    if (S.progRev !== progRev && !enviando) { progRev = S.progRev; fecharPop(); carregar(); return; }
    const cd = S.est.map((e) => (e ? `${e.id}${e.dica.entrada}` : '')).join('|') + S.fios.length;
    if (cd !== chaveDesc) { chaveDesc = cd; if (pop.hidden) desenhar(); }
    vivo();
  }
  return { atualizar, programa: () => copia(prog) };
}
