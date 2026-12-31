/* Laboratório de Acionamentos - força e comando, funções do aparelho de verdade: bobina e tempos da contatora CWB, acionamento à mão, intertravamento
 * mecânico, tecla multifunção do relé térmico RW27, curvas B e C do minidisjuntor, DR de 30 e 300 mA, gaveta do porta-fusível e bloqueio por cadeado.
 * Dados de catálogo em docs/fontes.md. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.TIPOS) { require('./componentes.js'); require('./seguranca.js'); }
  const { TIPOS, Iel } = SIM, { mod } = SIM.C, br = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
  const ligaCom = (tipo) => (tipo === 'rede' ? 'ligada' : 'fechado');

  // ================================================================ bloqueio com cadeado (NR-10): só fecha o cadeado com o aparelho desligado; trancado, não liga
  for (const t of ['rede', 'disj', 'disj2', 'disj1', 'dmotor', 'dr', 'fus3', 'fus1']) { const d = TIPOS[t], antes = d.podeAcao, k = /^fus/.test(t) ? null : ligaCom(t);
    d.podeAcao = (c, st, B) => { const r = antes && antes(c, st, B); if (typeof r === 'string') return r; const s = c.st; if (st.cad) { if (k ? s[k] && !s.desarmada : !s.ab) return k ? 'Desligue antes: o cadeado só entra com a alavanca na posição desligada.' : 'Abra a gaveta antes de pôr o cadeado.'; }
      if (s.cad && st.cad !== false && ((k && st[k]) || (!k && st.ab === false))) return `${c.id} está bloqueado com cadeado. Só quem pôs o cadeado tira.`; return true; }; }

  // ================================================================ minidisjuntor MDW: curva B (3 a 5 x In) e curva C (5 a 10 x In); usado o meio da faixa
  SIM.CURVA = { B: [4, '3 a 5'], C: [7.5, '5 a 10'] }; const curva = (s) => SIM.CURVA[s.cv] || SIM.CURVA.C;
  const desarma = (c, B, m) => { c.st.fechado = false; c.st.disp = true; c.mag = /curto/.test(m); B.sujo = true; B.evento(`${c.id} desarmou: ${m}.`); B.avisa(`${c.id} desarmou: ${m}.`); };
  for (const k of ['disj', 'disj2', 'disj1']) { const s0 = TIPOS[k].st0; Object.assign(TIPOS[k], { st0: () => Object.assign(s0(), { cv: 'C' }),
    pos(c, B, dt) { const I = Math.max(0, ...c.e.map(Iel)), n = c.st.in, x = I / n; c.i = I; if (c.st.fechado && x > curva(c.st)[0]) return desarma(c, B, `curto-circuito (${Math.round(I)} A, atuação magnética)`); c.th = (c.th || 0) + (x * x - (c.th || 0)) * dt * B.acelTermico / 60; if (c.th > 1.69 && c.st.fechado) { c.th = 1.3; desarma(c, B, `sobrecarga (${br(I)} A em um ${c.st.cv || 'C'}${n})`); } } }); }

  // ================================================================ DR RDW: 30 mA (pessoas) ou 300 mA (patrimônio). Atua a partir de 70 % do valor nominal
  { const s0 = TIPOS.dr.st0; Object.assign(TIPOS.dr, { nome: 'Interruptor DR tetrapolar 25 A', st0: () => Object.assign(s0(), { idn: 30 }), pos(c, B) { let a = 0, b = 0; for (const e of c.e) for (const k in e.I || {}) { a += e.I[k][0]; b += e.I[k][1]; } c.res = mod([a, b]); if (c.st.fechado && c.res > 0.7 * (c.st.idn || 30) / 1000) { const m = Math.round(c.res * 1000); desarma(c, B, `fuga de ${m > 2000 ? 'alta corrente' : m + ' mA'} para a terra`); } } }); }

  // ================================================================ porta-fusível: a gaveta aberta tira o fusível do circuito
  for (const k of ['fus3', 'fus1']) { const d = TIPOS[k], m0 = d.mont, p0 = d.pos, s0 = d.st0, pa = d.podeAcao; Object.assign(d, { st0: () => Object.assign(s0(), { ab: false }), mont(c, X) { if (c.st.ab) { c.e = this.ps.map(() => null); return; } m0.call(this, c, X); }, pos(c, B, dt) { c.i = Math.max(0, ...c.e.map((e) => (e ? Iel(e) : 0))); p0.call(this, c, B, dt); },
    podeAcao: (c, st, B) => { const r = pa(c, st, B); if (typeof r === 'string') return r; if (st.ab && !c.st.ab && (c.i || 0) > 0.1) B.avisa(`${c.id}: gaveta aberta com ${br(c.i)} A passando. O porta-fusível não é chave: desligue a carga antes.`); return r; } }); }

  // ================================================================ contatora CWB9 e contatora auxiliar CAWB
  const NK = { cont: 0, cont2: 1, ka: 0, ka2: 1 };
  /** bobina CA (60 Hz): 75 VA com cos 0,7 ao fechar e 7,5 VA com cos 0,27 mantida. Bobina CC: 5,8 W o tempo todo. */
  const Zca = (u, va, fp) => { const z = u * u / va; return [z * fp, z * Math.sqrt(1 - fp * fp)]; }, FECHANDO = Zca(220, 75, 0.7), MANTIDA = Zca(220, 7.5, 0.27);
  SIM.BOBINA = { ca: { fecha: 0.020, abre: 0.010, min: 176, larga: 90 }, cc: { fecha: 0.040, abre: 0.010, min: 19.2, larga: 9.6 } };
  const parIM = (c, B) => B.comps.filter((o) => o !== c && o.tipo in NK && (o.id === c.st.im || o.st.im === c.id));
  for (const k in NK) { const d = TIPOS[k], ca = NK[k], P = SIM.BOBINA[ca ? 'ca' : 'cc'], mont0 = d.mont, s0 = d.st0;
    Object.assign(d, { nome: (/^ka/.test(k) ? 'Contatora auxiliar WEG CAWB' : 'Contatora WEG CWB9 com bloco auxiliar') + (ca ? ', bobina 220 Vca' : ', bobina 24 Vcc'), st0: () => Object.assign(s0(), { im: '' }),
      mont(c, X) { const r0 = X.el; X.el = (e) => { if (e.bob) { const q = ca ? (c.st.fechado ? MANTIDA : FECHANDO) : [24 * 24 / 5.8, 0]; e.r = q[0]; if (ca) e.l = q[1] / (2 * Math.PI * 60); c.eb = r0.call(X, e); return c.eb; } return r0.call(X, e); }; c.eb = null; try { mont0.call(d, c, X); } finally { X.el = r0; } },
      pos(c, B, dt) { const s = c.st, u = ca ? B.vca(c.id + '.A1', c.id + '.A2') : Math.abs(B.vcc2(c.id + '.A1', c.id + '.A2')); s.ub = B.defeito('bob', c.id) ? 0 : u; c.ib = c.eb ? Iel(c.eb) : 0;
        const bob = s.fechado && !c.mao ? s.ub > P.larga : s.ub > P.min; let quer = bob || !!s.man; const trava = quer && !s.fechado && parIM(c, B).find((o) => o.st.fechado || o.tm > 0 && !o.st.fechado && o.id < c.id);
        c.fraca = !s.fechado && s.ub > P.larga * 0.6 && s.ub <= P.min; c.travada = trava ? trava.id : ''; if (trava) { if (!c.jaT) { c.jaT = 1; B.evento(`${c.id} não fechou: o intertravamento mecânico com ${trava.id} segura.`); B.avisa(`${c.id}: travada pelo intertravamento mecânico com ${trava.id}.`); } quer = false; } else c.jaT = 0;
        if (quer !== s.fechado) { c.tm = (c.tm || 0) + dt; if (c.tm >= (quer ? P.fecha : P.abre) - 1e-9) { c.tm = 0; if (B.defeito('preso', c.id) && !quer) return; s.fechado = quer; c.mao = quer && !bob; B.sujo = true; if (quer) c.manobras = (c.manobras || 0) + 1; B.evento(`${c.id} ${quer ? (c.mao ? 'fechou (empurrada à mão)' : 'fechou (bobina energizada)') : 'abriu'}.`); } } else { c.tm = 0; if (s.fechado && bob) c.mao = false; } } }); }
  SIM.parIM = parIM;

  // ================================================================ relé térmico RW27-2D com a tecla multifunção: H e HAND rearmam à mão, AUTO e A sozinhos; em H e A o teste fica bloqueado
  SIM.RWF = { H: ['H', 'Rearme manual, teste bloqueado'], HAND: ['HAND', 'Rearme manual, com teste'], AUTO: ['AUTO', 'Rearme automático, com teste'], A: ['A', 'Rearme automático, teste bloqueado'] };
  /** faixas de catálogo do RW27-2D3 que cobrem o ajuste desta bancada */
  SIM.RWX = [['D018', 1.2, 1.8], ['D028', 1.8, 2.8], ['U004', 2.8, 4]]; SIM.faixaRW = (aj) => SIM.RWX.find(([, a, z]) => aj <= z + 1e-6 && aj >= a - 1e-6) || SIM.RWX[2];
  { const d = TIPOS.rt, s0 = d.st0, p0 = d.pos; Object.assign(d, { nome: 'Relé térmico WEG RW27-2D', st0: () => Object.assign(s0(), { fn: 'HAND' }), podeAcao(c, st) { if ('auto' in st && !('fn' in st)) st.fn = st.auto ? 'AUTO' : 'HAND'; if ('fn' in st) st.auto = st.fn === 'AUTO' || st.fn === 'A'; return true; },
    pos(c, B, dt) { if (c.tt > 0) c.tt -= dt; const a = c.st.auto; if (c.tt > 0) c.st.auto = false; try { p0.call(this, c, B, dt); } finally { c.st.auto = a; } } }); }
  /** aperta a tecla R: se atuado, rearma (se já esfriou); se não, testa quando a posição deixa. Devolve o recado para a tela. */
  SIM.teclaRW = (B, c) => { const s = c.st, fn = SIM.RWF[s.fn] ? s.fn : 'HAND'; if (s.disp) { if (c.th > 1.05) return 'Relé térmico ainda quente: espere esfriar para rearmar.'; B.acao(c.id, { disp: false }); B.evento(`${c.id} rearmado na tecla R.`); return `${c.id} rearmado.`; } if (fn === 'H' || fn === 'A') return `Tecla na posição ${fn}: o teste fica bloqueado. Gire para HAND ou AUTO.`; c.tt = 0.6; B.acao(c.id, { disp: true }); B.evento(`${c.id}: atuado pela tecla de teste.`); return `${c.id}: teste. 95-96 abriu e 97-98 fechou${fn === 'AUTO' ? '; em AUTO ele volta sozinho' : ''}.`; };
  TIPOS.disj.nome = 'Minidisjuntor WEG MDW tripolar'; TIPOS.disj2.nome = 'Minidisjuntor WEG MDW bipolar'; TIPOS.disj1.nome = 'Minidisjuntor WEG MDW monopolar'; TIPOS.fus3.nome = 'Porta-fusível tripolar 10 × 38'; TIPOS.fus1.nome = 'Porta-fusível monopolar 10 × 38'; TIPOS.dr.nome = 'Interruptor DR WEG RDW tetrapolar'; TIPOS.dmotor.nome = 'Disjuntor-motor WEG MPW40, 2,5 a 4 A';

  // ================================================================ textos
  Object.assign(SIM.INFO_SEG || (SIM.INFO_SEG = {}), {
    cont: 'Contatora WEG CWB9-11-30 com bobina de 24 Vcc: 9 A em AC-3, 25 A em AC-1. Traz 13-14 (NA) e 21-22 (NF) no corpo; o bloco lateral BLB soma 31-32 e 43-44. A peça do meio afunda quando ela fecha: dá para empurrar à mão para testar a mecânica, sempre com a força desligada.',
    cont2: 'Contatora WEG CWB9-11-30 com bobina de 220 Vca: puxa 75 VA ao fechar e 7,5 VA depois de fechada. Fecha entre 0,8 e 1,1 da tensão da bobina, em 15 a 25 ms. Clique na peça do meio para empurrar à mão.',
    ka: 'Contatora auxiliar WEG CAWB: só contatos de comando, 10 A em AC-15. Não tem contato de força para motor. Bobina de 24 Vcc, 5,8 W.', ka2: 'Contatora auxiliar WEG CAWB: só contatos de comando, 10 A em AC-15. Não tem contato de força para motor. Bobina de 220 Vca.',
    rt: 'Relé térmico WEG RW27-2D, classe 10, encaixa direto embaixo da contatora CWB. O botão branco ajusta a corrente. A tecla R rearma ou testa, e o seletor vermelho escolhe H, HAND, AUTO ou A.',
    dmotor: 'Disjuntor-motor WEG MPW40: curto-circuito (13 vezes a corrente máxima), sobrecarga e falta de fase num componente só. A manopla para em TRIP quando ele desarma. O bloco ACBF, na frente, traz 13-14 e 21-22.',
    disj: 'Minidisjuntor WEG MDW tripolar. A curva B desarma no magnético entre 3 e 5 vezes a corrente nominal (resistores); a C, entre 5 e 10 vezes (motores). Aceita cadeado na posição desligada.', disj2: 'Minidisjuntor WEG MDW bipolar, usado aqui no comando em duas fases. Curvas B e C. Aceita cadeado.', disj1: 'Minidisjuntor WEG MDW monopolar, para o comando em fase e neutro. Curvas B e C. Aceita cadeado.',
    dr: 'Interruptor diferencial WEG RDW tetrapolar: soma as correntes das fases e do neutro e desliga quando falta corrente na volta. 30 mA protege pessoas; 300 mA protege a instalação. Aperte T uma vez por mês. Ele não protege contra curto nem sobrecarga.',
    res: 'Resistor de fio tubular vitrificado: um fio resistivo enrolado num tubo de cerâmica e coberto por esmalte, com uma cinta de contato em cada ponta. Serve de carga e esquenta muito. Aqui ele foi desenhado menor, para caber na placa: um de 200 W tem mais de 20 cm.',
    fus3: 'Porta-fusível tripolar para trilho, com fusíveis cilíndricos gG de 10 × 38 mm. Clique na gaveta para abrir e ver o fusível. O LED acende quando o fusível queima. Não é chave: abra só sem corrente.', fus1: 'Porta-fusível monopolar para trilho, com fusível cilíndrico gG de 10 × 38 mm. Clique na gaveta para abrir. O LED acende quando o fusível queima.',
  });
  const troca = { cont: ['Contatora CWB9, 24 Vcc', 'Liga o motor. Dá para empurrar à mão e intertravar.'], cont2: ['Contatora CWB9, 220 Vca', 'Liga o motor. Dá para empurrar à mão e intertravar.'], ka: ['Contatora auxiliar CAWB, 24 Vcc'], ka2: ['Contatora auxiliar CAWB, 220 Vca'], disj: ['Disjuntor MDW tripolar', 'Curto e sobrecarga, curvas B e C.'], disj2: ['Disjuntor MDW bipolar'], disj1: ['Disjuntor MDW monopolar'], dmotor: ['Disjuntor-motor MPW40'], rt: ['Relé térmico RW27', 'Sobrecarga do motor, com H, HAND, AUTO e A.'], dr: ['DR RDW tetrapolar', 'Fuga para a terra: 30 ou 300 mA.'], fus3: ['Porta-fusível tripolar'], fus1: ['Porta-fusível monopolar'] };
  for (const p of SIM.PALETA) if (troca[p[0]]) { p[2] = troca[p[0]][0]; if (troca[p[0]][1]) p[4] = troca[p[0]][1]; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
