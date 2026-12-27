'use strict';
// Planta piloto de controle PID — núcleo (determinístico: passo fixo, sem relógio e sem sorteio dentro da física).
//   B-01 + CFW500 → PT-01 → FIT-01 → FV-01 → TQ-02 (LT-01, LT-02, LSH, LSL) → HV-01 → TQ-03 (aquecedor 12 kW, TY-01) → TT-01 → resfriador → TQ-01 (TT-02)
// Interface: comando(c) → {ok, msg} · passo(dt) · retrato() · guardar()
const { CAT, TX, LACOS, ATUADORES, FALHAS } = require('./catalogo');
const { PID, identificar, regras, doRele } = require('./pid');
const { CFW500 } = require('./drive/cfw500');
const { HMI } = require('./drive/hmi');

const DT = 0.005;                 // passo do inversor (s)
const N_PROC = 4;                 // o processo anda a cada 4 passos (20 ms)
const N_CTRL = 20;                // os controladores e os transmissores, a cada 20 passos (100 ms)
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const pct = (tx, v) => 100 * (v - TX[tx].lo) / (TX[tx].hi - TX[tx].lo);
const eng = (tx, p) => TX[tx].lo + (TX[tx].hi - TX[tx].lo) * p / 100;

const ESTRATEGIAS = [
  { id: 1, nome: 'Vazão pela válvula', desc: 'FIC-01 comanda a FV-01. Bomba em velocidade fixa.', cfg: { FIC: 'FV' }, fixos: { SC: 85 } },
  { id: 2, nome: 'Vazão pelo inversor', desc: 'FIC-01 comanda a velocidade da bomba. Válvula toda aberta: economiza energia.', cfg: { FIC: 'SC' }, fixos: { FV: 100 } },
  { id: 3, nome: 'Pressão constante', desc: 'PIC-01 segura a pressão do recalque pelo inversor. A válvula vira o consumo.', cfg: { PIC: 'SC' }, fixos: { FV: 50 } },
  { id: 4, nome: 'Nível pela válvula', desc: 'LIC-01 comanda direto a FV-01. Bomba em velocidade fixa.', cfg: { LIC: 'FV' }, fixos: { SC: 85 } },
  { id: 5, nome: 'Nível em cascata', desc: 'LIC-01 (mestre) pede vazão ao FIC-01 (escravo), que comanda a FV-01.', cfg: { LIC: 'FIC', FIC: 'FV' }, fixos: { SC: 85 } },
  { id: 6, nome: 'Nível em cascata + pressão', desc: 'Cascata de nível na válvula e PIC-01 segurando a pressão pelo inversor.', cfg: { LIC: 'FIC', FIC: 'FV', PIC: 'SC' }, fixos: {} },
];
const MISSOES = [
  { id: 1, nome: 'Curva de reação da vazão', texto: 'Com o FIC-01 em manual, faça o ensaio em degrau e obtenha K, τ e θ da malha de vazão.' },
  { id: 2, nome: 'Vazão sintonizada', texto: 'FIC-01 em automático: mude o SP de 8 para 14 L/min e chegue lá com sobressinal menor que 10 % e acomodação em menos de 20 s.' },
  { id: 3, nome: 'Pressão constante', texto: 'PIC-01 em automático a 1,2 bar pelo inversor. Mexa na FV-01 entre 30 % e 80 %: a pressão não pode sair de ±0,10 bar por 30 s.' },
  { id: 4, nome: 'Nível sem transbordar', texto: 'Leve o nível de 20 para 50 cm com o LIC-01 em automático, sem passar de 53 cm, e fique dentro de ±1 cm por 30 s.' },
  { id: 5, nome: 'Cascata contra distúrbio', texto: 'Com a cascata LIC-01 → FIC-01 em 40 cm, mude a velocidade da bomba de 85 % para 65 %: o nível não pode sair de ±1,5 cm.' },
  { id: 6, nome: 'Temperatura com tempo morto', texto: 'TIC-01 em automático: de 30 para 45 °C, sobressinal menor que 2 °C, e ±0,5 °C por 60 s.' },
  { id: 7, nome: 'Método do relé', texto: 'Rode o ensaio do relé em qualquer malha e aplique uma das sintonias sugeridas.' },
  { id: 8, nome: 'Diagnóstico', texto: 'Com uma falha surpresa ativa, descubra qual é e aponte na lista.' },
  { id: 9, nome: 'Calibrar o VEGASON 61', texto: 'Com o LT-01 de fábrica (Reset no menu Serviço), faça a calibração de mínimo e de máximo pelo módulo de ajuste: 0 % = 1,100 m e 100 % = 0,300 m. O nível lido tem de bater com o do tanque.' },
  { id: 10, nome: 'Transmissores Smar em faixa', texto: 'Com o PT-01, o LT-02 e o TT-02 de fábrica, ajuste a faixa de cada um (pelo ajuste local com a chave magnética ou pelo configurador): 0 a 4 bar, 0 a 800 mmH2O e 0 a 100 °C com Pt100 a 3 fios.' },
  { id: 11, nome: 'Posicionador FY301', texto: 'Com o FY-01 de fábrica, faça o auto setup e deixe a válvula com ar para abrir, caracterização linear e modo Auto.' },
  { id: 12, nome: 'PT100 TR66 com TMT182', texto: 'Com o TT-01 como veio na caixa (0 a 400 °C), configure o transmissor de cabeçote: Pt100, ligação igual à do inserto, 0 a 100 °C, saída 4-20 mA.' },
  { id: 13, nome: 'CFW500 na rede', texto: 'Carregue o padrão de fábrica do inversor (P0204 = 5) e parametrize pela HMI para a rede: P0220 = 1, P0222 = 11, P0226 = 9, P0227 = 4 e P0228 = 5. A bomba tem de obedecer ao controlador.' },
  { id: 14, nome: 'Medidor de vazão Promag W 10', texto: 'Com o FIT-01 como veio na caixa (fim de escala de 75 dm³/min), ajuste a saída de corrente para 0 a 25 dm³/min e o corte de vazão baixa para 0,3 dm³/min. A vazão lida tem de bater com a real.' },
  { id: 15, nome: 'Segurança do aquecedor', texto: 'Com as chaves de nível VEGASWING 61, o monitor de fluxo SI5000, o termostato KP 81 e o controlador de potência EPack como vieram na caixa, ajuste cada um e faça o aquecedor ligar com segurança.' },
  { id: 16, nome: 'Emergência e religamento', texto: 'Com a bomba girando e o aquecedor ligado, aperte a emergência BE-01 na porta do painel. Depois destrave, abra o painel, religue o disjuntor-motor Q1 e ponha a planta para rodar de novo.' },
];

const { criarInstrumentos } = require('./instrumentos');
const { criarPainel } = require('./painel');
function criarNucleo(salvo, op = {}) {
  // ---------------------------------------------------------------- estado
  let sem = 20261226; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647 - 0.5; };   // ruído reproduzível
  const E = {
    t: 0, tempo: 1,                                                // tempo da planta (s) e fator de aceleração (1, 2, 5, 10)
    comando: 'interno',                                            // quem controla: 'interno' (controladores do simulador) ou 'clp' (CLP do aluno pela rede)
    clp: { online: false, fv: 0, ty: 0, sy: 0, di1: false },
    bomba: false, invRede: true,                                    // comando Liga da bomba (modo interno) · o núcleo fala com o inversor como se fosse a rede
    hv: 40, ar: true, aquecedor: false, ventilador: 'auto', vent: false, termico: false,
    falha: 0, surpresa: false, ltSel: 'LT1', ruido: 1,
    // processo
    q: 0, p: 0, x: 0, xCmd: 0, h: 25, qs: 0, qLadrao: 0, t2: 25, t3: 25, t1: 25, tSaida: 25, tPoco: 25, pot: 0, k2: false,
    transbordou: false,
    estrategia: 1,
  };
  const tubo = [{ v: CAT.aquecedor.vTubo, T: 25 }];               // tempo morto: parcelas de água no tubo entre o aquecedor e o TT-01
  const tx = {}; for (const k of Object.keys(TX)) tx[k] = { real: 0, pv: 0, mA: 4, falha: '', preso: null, lo: TX[k].lo, hi: TX[k].hi, amort: TX[k].amort };
  const at = {}; for (const k of Object.keys(ATUADORES)) at[k] = { fonte: 'MAN', man: 0, u: 0 };
  const lacos = {};
  for (const [id, L] of Object.entries(LACOS)) lacos[id] = { id, modo: 'MAN', sp: L.sp, spRem: L.sp, saida: L.saida, pid: new PID(L), pv: 0, u: 0, ind: novoInd(L.sp, 0) };
  const pump = { w: 0, s1: false, s2: false, desgaste: 1, cargaNoMotor() { return { tAtrito: CAT.bomba.tAtrito + CAT.bomba.kTorque * this.w * this.w * (0.45 + 0.55 * lim(E.q / 22, 0, 1.3)), tGrav: 0, b: 0.0004, j: CAT.bomba.j }; }, passo(dt, w) { this.w = w; }, estado() { return {}; } };
  const drive = new CFW500(pump), hmi = new HMI(drive);
  const eventos = [];                                              // mensagens para a tela (últimas 40)
  const diz = (m) => { eventos.push({ t: Math.round(E.t * 10) / 10, m }); if (eventos.length > 40) eventos.shift(); if (op.log) op.log(m); };
  drive.on('falha', (f) => diz(`Inversor: falha F${String(f.cod).padStart(4, '0')} (${f.nome})`));
  let ensaio = null, rele = null, missoes = {}, miss = {};
  const painel = criarPainel(salvo && salvo.v === 1 ? salvo.painel : null, { log: (m) => diz(m) });   // disjuntores, fonte, emergência e os pontos do multímetro
  const inst = criarInstrumentos(salvo && salvo.v === 1 ? salvo.inst || {} : {}, { log: (m) => diz(m) });   // os instrumentos reais (LD301, VEGASON 61, TR66 + TMT182, TT301, FY301)

  function novoInd(sp, pv) { return { t0: 0, sp0: pv, sp, iae: 0, ise: 0, itae: 0, pico: pv, sobre: 0, tSub: null, tAcom: null, fora: 0, dir: Math.sign(sp - pv) || 1 }; }
  const prepararInversor = () => { for (const [n, v] of [[220, 1], [222, 11], [226, 9], [227, 4], [228, 5], [105, 5], [313, 0], [100, 10], [101, 10], [133, 0]]) drive.escrever(n, v, 'ui'); };

  // ---------------------------------------------------------------- restaurar o que estava guardado
  if (salvo && salvo.v === 1) {
    for (const k of ['hv', 'ltSel', 'estrategia', 'ventilador', 'h', 'comando']) if (salvo[k] != null) E[k] = salvo[k];
    for (const [id, s] of Object.entries(salvo.lacos || {})) if (lacos[id]) { const l = lacos[id]; l.sp = s.sp; l.saida = LACOS[id].saidas.includes(s.saida) ? s.saida : l.saida; Object.assign(l.pid, { kc: s.kc, ti: s.ti, td: s.td, acao: s.acao }); }
    for (const [k, s] of Object.entries(salvo.tx || {})) if (tx[k]) Object.assign(tx[k], { lo: s.lo, hi: s.hi, amort: s.amort });
    missoes = salvo.missoes || {};
  }
  drive.ligar(); if (!salvo || !salvo.invPronto) prepararInversor();
  E.h = lim(E.h, 0, CAT.tq2.altura);

  // ---------------------------------------------------------------- processo (20 ms)
  const f = (id) => E.falha === id;
  function passoProcesso(dt) {
    painel.avaliar(); if (painel.inv !== drive.ligado) { if (painel.inv) drive.ligar(); else drive.desligar(); }          // o Q1 é quem energiza o inversor
    const B = CAT.bomba, Ln = CAT.linha, V = CAT.valvula, T2 = CAT.tq2, A = CAT.aquecedor;
    // --- válvula: a haste segue o posicionador Smar FY301 (instrumentos.js: servo, rampa TIME, auto setup, falta de ar). Falha 1: agarramento na gaxeta
    const alvo = inst.smar.FY.pos, dx = alvo - E.x;
    if (f(1)) {                                                     // a haste só solta quando o erro vence o atrito, e aí dá um salto até o alvo
      if (!E.solta && Math.abs(dx) > V.agarra) E.solta = true;
      if (E.solta) { E.x = lim(E.x + lim(dx, -V.taxa * 2 * dt, V.taxa * 2 * dt), 0, 100); if (Math.abs(alvo - E.x) < 0.05) E.solta = false; }
    } else E.x = alvo;
    // --- hidráulica: curva da bomba (afinidade) contra tubo + válvula + coluna
    const n = Math.abs(pump.w) * 60 / (2 * Math.PI) / B.nNom, p0 = B.p0 * n * n * (f(8) ? 0.7 : 1);
    const aB = B.p0 / (B.qLivre * B.qLivre), fx = E.x <= 0.2 ? 0 : Math.pow(V.R, E.x / 100 - 1), kv = V.kvs * fx;
    const kT = Ln.kTubo * (f(11) ? 7 : 1), cheio = E.h >= T2.altura - 0.01;
    const disp = p0 - Ln.hEstatica, qAlvo = (kv > 0 && disp > 0) ? Math.sqrt(disp / (aB + kT + 1 / (kv * kv))) : 0;
    E.q += (qAlvo - E.q) * dt / Ln.tauQ; if (E.q < 1e-4) E.q = 0;
    E.p = Math.max(0, p0 - aB * E.q * E.q - (f(11) ? 0 : 0));
    // --- TQ-02: balanço de massa
    const hcol = Math.max(0, E.h + (E.h > 0.05 ? T2.h0 : 0)) / 100;
    E.qs = E.h > 0.05 ? T2.kSaida * (E.hv / 100) * Math.sqrt(hcol) : Math.min(E.q, T2.kSaida * (E.hv / 100) * Math.sqrt(T2.h0 / 100));
    const qVaz = f(9) && E.h > 0 ? 1.8 * Math.sqrt(Math.max(0.01, E.h / 40)) : 0;
    let dh = (E.q - E.qs - qVaz) * dt / 60 / T2.lPorCm; E.qLadrao = 0;
    if (E.h + dh > T2.ladrao) { E.qLadrao = Math.max(0, (E.h + dh - T2.ladrao) * T2.lPorCm * 60 / dt); dh = T2.ladrao - E.h; if (!E.transbordou) { E.transbordou = true; diz('TQ-02 no ladrão: a água está voltando direto para o reservatório.'); } }
    else if (E.h < T2.ladrao - 2) E.transbordou = false;
    const v2 = Math.max(0.5, E.h * T2.lPorCm);
    E.t2 += E.q * dt / 60 * (E.t1 - E.t2) / v2 + (CAT.ambiente - E.t2) * dt / 4000;
    E.h = lim(E.h + dh, 0, T2.altura);
    // --- aquecedor de passagem: intertravamentos e balanço de energia
    // a cadeia de segurança é a dos instrumentos reais, em série com a bobina do K2: relé do VEGASWING LSL-01, contato do SI5000 e contato do termostato KP 81
    const C = inst.campo, okVazao = C.FSL.fechado, okNivel = C.LSL.rele;
    const cad = [painel.campo, 0, 0, 0, 0]; cad[1] = cad[0] && okNivel; cad[2] = cad[1] && okVazao && !f(12); cad[3] = cad[2] && !C.TSHH.atuado; cad[4] = cad[3] && !painel.S.BE; E.cadeia = cad;   // X1:20 a X1:24. Falha 12: fio solto no borne X1:22
    if (C.TSHH.atuado && !E.termico) diz(`Termostato TSHH-01 atuou em ${C.TSHH.cfg.ajuste} °C: aquecedor desligado. Rearme no botão do termostato.`);
    E.termico = C.TSHH.atuado;
    E.k2 = !!(E.aquecedor && cad[4]);
    const pMax = painel.aquec && painel.S.F10 ? A.potencia * (f(7) ? 2 / 3 : 1) : 0;
    E.pot = E.k2 ? pMax * C.TY.passo(dt, at.TY.u) : (C.TY.passo(dt, at.TY.u), 0);
    const qsLs = E.qs / 60;                                         // L/s ≈ kg/s
    E.t3 += (qsLs * (E.t2 - E.t3) + (E.pot - A.ua * (E.t3 - CAT.ambiente)) / 4.186) * dt / A.volume;
    if (E.t3 >= 100) { E.t3 = 100; if (!E.ferveu) { E.ferveu = true; diz('A água FERVEU dentro do aquecedor (100 °C): vapor saindo pelo alívio. Nenhuma segurança desligou as resistências.'); } } else if (E.t3 < 90) E.ferveu = false;
    // tempo morto: a água leva vTubo/Q para chegar ao sensor
    if (qsLs > 0) { tubo.push({ v: qsLs * dt, T: E.t3 }); let sai = qsLs * dt, soma = 0, vol = 0; while (sai > 1e-9 && tubo.length > 1) { const pz = tubo[0], u = Math.min(pz.v, sai); soma += u * pz.T; vol += u; pz.v -= u; sai -= u; if (pz.v <= 1e-9) tubo.shift(); } if (vol > 0) E.tSaida = soma / vol; }
    else E.tSaida += (CAT.ambiente - E.tSaida) * dt / 600;
    // --- resfriador e reservatório
    E.vent = E.ventilador === 'auto' ? (E.vent ? E.tSaida > CAT.resfriador.liga - 2 : E.tSaida > CAT.resfriador.liga) : !!E.ventilador;
    const ef = E.vent ? CAT.resfriador.efic : CAT.resfriador.eficSemVent, tRet = E.tSaida - ef * (E.tSaida - CAT.ambiente);
    const v1 = Math.max(20, CAT.tq1.volumeTotal - E.h * T2.lPorCm - A.volume);
    E.t1 += (qsLs * (tRet - E.t1) + (E.qLadrao / 60 + qVaz / 60) * (E.t2 - E.t1)) * dt / v1 + (CAT.ambiente - E.t1) * dt / 6000;
  }

  // ---------------------------------------------------------------- transmissores (100 ms)
  function passoTx(dt) {
    // instrumentos reais: cada um devolve a corrente da sua malha, conforme a própria configuração
    inst.passo(dt, { p: E.p, h: E.h, tSaida: E.tSaida, t1: E.t1, q: E.q, qs: E.qs, t3: E.t3, xCmd: E.xCmd, wBomba: Math.abs(pump.w), ruidoQ: (E.q > 0.05 ? TX.FIT.ruido * E.ruido * 0.25 * (f(3) ? 12 : 1) * 2 * rnd() : 0) }, dt / (E.tempo || 1), E.falha, E.ruido, E.ar, painel.campo);
    const mA = inst.mA(), real = { FIT: E.q, PT: E.p, LT1: E.h, LT2: E.h, TT: E.tSaida, TT2: E.t1, ZT: E.x };
    if (f(13)) mA.PT = 0;                                          // falha 13: fio solto no borne X1:3 (malha do PT-01 aberta)
    for (const k of Object.keys(TX)) {
      const o = tx[k], T = TX[k]; o.real = real[k]; o.falha = '';
      o.mA = k === 'ZT' ? (painel.campo ? 4 + 0.16 * E.x : 0) : mA[k];           // ZT-01: a realimentação mostra a haste de verdade (com agarramento ela fica atrás do posicionador)
      o.pv = lido(k);
    }
    if (inst.vega.m.status === 'falso') tx.LT1.falha = 'eco'; else if (inst.vega.m.erro) tx.LT1.falha = inst.vega.m.erro;
    if (inst.tr.s.falhaSensor) tx.TT.falha = 'aberto';
    E.lsh = !inst.campo.LSH.rele; E.lsl = !inst.campo.LSL.rele; E.fsl = !inst.campo.FSL.fechado;          // sinal = relé desenergizado ou contato aberto (segurança: fio partido também alarma)
  }
  /** O que o controlador (ou o CLP) enxerga: os 4 a 20 mA convertidos com a escala de PROJETO do sistema de controle (o cartão analógico não sabe como o instrumento foi configurado). */
  const lido = (k) => TX[k].lo + (TX[k].hi - TX[k].lo) * (tx[k].mA - 4) / 16;

  // ---------------------------------------------------------------- controladores internos (100 ms)
  function passoControle(dt) {
    for (const l of Object.values(lacos)) { const k = l.id === 'LIC' ? E.ltSel : LACOS[l.id].pv; l.txk = k; l.pv = lido(k); l.pvp = 100 * (l.pv - tx[k].lo) / (tx[k].hi - tx[k].lo); }
    if (E.comando !== 'interno') { for (const l of Object.values(lacos)) { l.u = l.saida === 'FIC' ? 0 : at[l.saida].u; } return; }
    const ordem = ['LIC', 'PIC', 'TIC', 'FIC'];                    // o mestre da cascata roda antes do escravo
    for (const id of ordem) {
      const l = lacos[id], txk = l.txk, spEf = (id === 'FIC' && l.modo === 'CAS') ? l.spRem : l.sp, spp = 100 * (spEf - tx[txk].lo) / (tx[txk].hi - tx[txk].lo);
      l.spEf = spEf;
      const dono = l.saida === 'FIC' ? (lacos.FIC.modo === 'CAS') : at[l.saida].fonte === id;
      const emRele = rele && rele.laco === id && rele.estado === 'rodando';
      if (l.modo === 'MAN' || !dono || emRele) {                   // manual: a integral acompanha a saída real
        const uReal = l.saida === 'FIC' ? pct('FIT', lacos.FIC.modo === 'CAS' ? lacos.FIC.spRem : lacos.FIC.sp) : at[l.saida].u;
        l.u = l.pid.rastrear(uReal, spp, l.pvp);
        if (l.modo !== 'MAN' && !dono && !emRele) { l.modo = 'MAN'; }
      } else {
        l.u = l.pid.passo(spp, l.pvp, dt);
        if (id === 'TIC' && tx.TT.falha === 'aberto') { l.u = l.pid.rastrear(0, spp, l.pvp); }        // sensor em falha: saída segura
        if (l.saida === 'FIC') lacos.FIC.spRem = eng('FIT', l.u); else at[l.saida].man = l.u;
      }
      indices(l, dt);
    }
    if (rele) passoRele(dt);
    if (ensaio) passoEnsaio(dt);
  }
  function indices(l, dt) {
    const i = l.ind, sp = l.spEf, e = sp - l.pv, faixa = tx[l.txk].hi - tx[l.txk].lo, ep = 100 * e / faixa;
    if (Math.abs(sp - i.sp) > 1e-9) { l.ind = Object.assign(novoInd(sp, l.pv), { t0: E.t }); return; }
    if (l.modo === 'MAN') return;
    const tt = E.t - i.t0; i.iae += Math.abs(ep) * dt; i.ise += ep * ep * dt; i.itae += tt * Math.abs(ep) * dt;
    const deg = sp - i.sp0; if (Math.abs(deg) > 1e-6) {
      const av = (l.pv - i.sp0) / deg; if (i.tSub == null && av >= 0.9) i.tSub = tt;
      const so = 100 * (av - 1); if (so > i.sobre) i.sobre = so;
      if (Math.abs(e) > 0.02 * Math.abs(deg) + 0.004 * faixa) { i.fora = tt; i.tAcom = null; } else if (i.tAcom == null && tt - i.fora > 1.5) i.tAcom = i.fora;
    }
  }
  // ----- ensaio em degrau (curva de reação): malha em manual, degrau na saída, registra a PV em %
  function passoEnsaio(dt) {
    const en = ensaio; if (en.estado !== 'rodando') return; const l = lacos[en.laco]; en.t += dt;
    en.amostras.push({ t: Math.round(en.t * 100) / 100, pv: l.pvp });
    // estabilizou? no último quarto do ensaio a PV andou menos de 2 % da variação total (e já passou o tempo mínimo da malha)
    const n = en.amostras.length, q = en.amostras[Math.floor(n * 0.75)], tot = Math.abs(l.pvp - en.amostras[0].pv), med = (a) => a.reduce((x, y) => x + y.pv, 0) / a.length;
    if (en.t > en.min && tot > 0.8 && n > 40) { const fim = med(en.amostras.slice(n - 10)), antes = med(en.amostras.slice(Math.floor(n * 0.75) - 5, Math.floor(n * 0.75) + 5)); if (Math.abs(fim - antes) < 0.02 * tot && q) concluirEnsaio(); }
    if (en.t > en.max) concluirEnsaio();
  }
  function concluirEnsaio() {
    const en = ensaio; en.estado = 'pronto'; en.modelo = identificar(en.amostras, en.delta); en.regras = regras(en.modelo);
    if (en.modelo) { diz(`Ensaio ${LACOS[en.laco].tag}: K = ${en.modelo.K.toFixed(2)} · τ = ${en.modelo.tau.toFixed(1)} s · θ = ${en.modelo.teta.toFixed(1)} s`); if (en.laco === 'FIC') ganha(1); }
    else diz(`Ensaio ${LACOS[en.laco].tag}: a PV quase não mudou. Use um degrau maior ou espere a planta estabilizar antes.`);
  }
  // ----- ensaio do relé: a saída alterna ±d em volta do ponto; mede a amplitude e o período da oscilação
  function passoRele(dt) {
    const r = rele; if (r.estado !== 'rodando') return; const l = lacos[r.laco]; r.t += dt;
    const e = r.ref - l.pvp, sinal = l.pid.acao === 'direta' ? -1 : 1;
    if (r.alto && e * sinal < -r.hist) { r.alto = false; r.trocas.push(r.t); } else if (!r.alto && e * sinal > r.hist) { r.alto = true; r.trocas.push(r.t); r.picos.push({ min: r.min, max: r.max }); r.min = 1e9; r.max = -1e9; }
    r.min = Math.min(r.min, l.pvp); r.max = Math.max(r.max, l.pvp);
    const u = lim(r.u0 + (r.alto ? r.d : -r.d), 0, 100);
    if (l.saida === 'FIC') lacos.FIC.spRem = eng('FIT', u); else at[l.saida].man = u;
    if (r.picos.length >= 5 || r.t > r.max_t) {
      r.estado = 'pronto'; const ult = r.picos.slice(-3), amp = ult.reduce((s, p) => s + (p.max - p.min) / 2, 0) / Math.max(1, ult.length);
      const tr = r.trocas.filter((_, i) => i % 2 === 0).slice(-4), pu = tr.length >= 2 ? (tr[tr.length - 1] - tr[0]) / (tr.length - 1) : 0;
      r.resultado = r.picos.length >= 3 ? doRele(r.d, amp, pu) : null; r.amp = amp;
      if (l.saida === 'FIC') lacos.FIC.spRem = eng('FIT', r.u0); else at[l.saida].man = r.u0;
      if (r.resultado) { diz(`Relé ${LACOS[r.laco].tag}: Ku = ${r.resultado.ku.toFixed(2)} · Pu = ${r.resultado.pu.toFixed(1)} s`); r.feito = true; } else diz(`Relé ${LACOS[r.laco].tag}: a malha não oscilou o bastante. Aumente a amplitude.`);
    }
  }

  // ---------------------------------------------------------------- atuadores → planta e inversor (100 ms)
  function aplicarAtuadores() {
    if (E.comando === 'clp') { at.FV.u = E.clp.online ? lim(E.clp.fv, 0, 100) : 0; at.TY.u = E.clp.online ? lim(E.clp.ty, 0, 100) : 0; at.SC.u = 100 * Math.abs(drive.estado().f) / 60; drive.ai1Volts = E.clp.online ? lim(E.clp.sy, 0, 100) / 10 : 0; drive.di[0] = !!(E.clp.online && E.clp.di1); }
    else {
      for (const a of Object.values(at)) a.u = lim(a.man, 0, 100);
      if (E.invRede) { const fn = drive.motor().fn; drive.escrever(685, Math.round(lim(at.SC.u, 0, 110) * 0.6 * 8192 / fn), 'net'); drive.escrever(684, E.bomba ? 0x17 : 0x16, 'net'); }
    }
    E.xCmd = at.FV.u;
    { const S = painel.S; if (S.BE && E.k2Antes && E.giravaAntes) miss.em = 1; if (miss.em && !S.BE && S.Q1 && E.k2 && Math.abs(pump.w) > 60) ganha(16); if (!S.BE) { E.k2Antes = E.k2; E.giravaAntes = Math.abs(pump.w) > 30; } }
  }

  // ---------------------------------------------------------------- missões
  const ganha = (id) => { if (!missoes[id]) { missoes[id] = true; diz(`Missão ${id} concluída: ${MISSOES[id - 1].nome}.`); } };
  function passoMissoes(dt) {
    if (E.invPendFab && !drive.pwm) { E.invPendFab = false; const r = drive.padraoFabrica(5); if (!(r && r.erro)) { E.invFabrica = true; diz('Inversor com o padrão de fábrica (P0204 = 5): parametrize pela HMI para a rede.'); } }   // comissionamento do zero: espera a bomba parar
    { const P = inst.pendencias(), F = inst.fabrica, ok = (k) => F[k] && !P[k].length, pr = (n) => drive.ler ? drive.ler(n) : drive.v.get(n);
      if (ok('LT1') && Math.abs(lido('LT1') - E.h) < 1) ganha(9);
      if (ok('PT') && ok('LT2') && ok('TT2')) ganha(10);
      if (ok('FY')) ganha(11);
      if (ok('TT')) ganha(12);
      if (ok('FIT') && Math.abs(lido('FIT') - E.q) < 0.4 && E.q > 3) ganha(14);
      if (ok('LSH') && ok('LSL') && ok('FSL') && ok('TSHH') && ok('TY') && E.k2 && E.pot > 0.5) ganha(15);
      if (E.invFabrica && pr(220) === 1 && pr(222) === 11 && pr(226) === 9 && pr(227) === 4 && pr(228) === 5 && E.bomba && Math.abs(pump.w) > 60) ganha(13); }
    const F = lacos.FIC, P = lacos.PIC, L = lacos.LIC, T = lacos.TIC, auto = (l) => l.modo !== 'MAN' && E.comando === 'interno';
    if (auto(F) && Math.abs(F.ind.sp - 14) < 0.05 && Math.abs(F.ind.sp0 - 8) < 1 && F.ind.tAcom != null && F.ind.tAcom < 20 && F.ind.sobre < 10 && E.t - F.ind.t0 > F.ind.tAcom + 5) ganha(2);
    if (auto(P) && Math.abs(P.sp - 1.2) < 0.01) { if (Math.abs(P.pv - 1.2) > 0.10) miss.p = { t: 0, min: 101, max: -1 }; else if (miss.p) { miss.p.t += dt; miss.p.min = Math.min(miss.p.min, at.FV.u); miss.p.max = Math.max(miss.p.max, at.FV.u); if (miss.p.t > 30 && miss.p.min <= 32 && miss.p.max >= 78) ganha(3); } else miss.p = { t: 0, min: 101, max: -1 }; } else miss.p = null;
    if (auto(L) && Math.abs(L.sp - 50) < 0.05 && L.ind.sp0 < 24) { miss.lmax = Math.max(miss.lmax || 0, E.h); if (Math.abs(E.h - 50) < 1) { miss.lt = (miss.lt || 0) + dt; if (miss.lt > 30 && miss.lmax < 53) ganha(4); } else miss.lt = 0; } else { miss.lmax = 0; miss.lt = 0; }
    if (auto(L) && L.saida === 'FIC' && F.modo === 'CAS' && Math.abs(L.sp - 40) < 0.05) { if (Math.abs(E.h - 40) > 1.5) miss.c = null; else { if (!miss.c) miss.c = { t: 0, alto: false, tb: 0 }; miss.c.t += dt; if (at.SC.u >= 84) miss.c.alto = miss.c.t > 20; if (miss.c.alto && at.SC.u <= 66) { miss.c.tb += dt; if (miss.c.tb > 40) ganha(5); } } } else miss.c = null;
    if (auto(T) && Math.abs(T.sp - 45) < 0.05 && T.ind.sp0 < 32) { miss.tmax = Math.max(miss.tmax || 0, T.pv); if (Math.abs(T.pv - 45) < 0.5) { miss.tt = (miss.tt || 0) + dt; if (miss.tt > 60 && miss.tmax < 47) ganha(6); } else miss.tt = 0; } else { miss.tmax = 0; miss.tt = 0; }
  }

  // ---------------------------------------------------------------- passo
  let k = 0;
  function passo(dt = DT) {
    drive.passo(dt); hmi.passo(dt); k++;
    if (k % N_PROC === 0) passoProcesso(dt * N_PROC);
    if (k % N_CTRL === 0) { const d = dt * N_CTRL; passoTx(d); passoControle(d); aplicarAtuadores(); passoMissoes(d); E.t += d; }
  }

  // ---------------------------------------------------------------- comandos
  const num = (v, a, b, pad) => { const n = Number(v); return Number.isFinite(n) ? lim(n, a, b) : pad; };
  function tomar(atu, quem) { for (const l of Object.values(lacos)) if (l.saida === atu && l.id !== quem && l.modo !== 'MAN') { l.modo = 'MAN'; diz(`${LACOS[l.id].tag} foi para manual: ${ATUADORES[atu].tag} agora é do ${LACOS[quem] ? LACOS[quem].tag : 'operador'}.`); } at[atu].fonte = quem; }
  function modoLaco(l, modo) {
    if (modo === 'CAS' && l.id !== 'FIC') return { ok: false, msg: 'Só o FIC-01 aceita SP remoto (cascata).' };
    if (modo === 'MAN') { l.modo = 'MAN'; if (l.saida !== 'FIC') at[l.saida].fonte = 'MAN'; else if (lacos.FIC.modo === 'CAS') { lacos.FIC.modo = 'AUTO'; lacos.FIC.sp = lacos.FIC.spRem; } return { ok: true }; }
    if (E.comando !== 'interno') return { ok: false, msg: 'O CLP da rede está no comando: os controladores internos só observam.' };
    if (l.saida === 'FIC') { if (lacos.FIC.modo === 'MAN') return { ok: false, msg: 'Cascata: ponha antes o FIC-01 (escravo) em automático.' }; lacos.FIC.spRem = lacos.FIC.sp; lacos.FIC.modo = 'CAS'; }
    else tomar(l.saida, l.id);
    if (modo === 'CAS') { const mestre = Object.values(lacos).find((m) => m.saida === 'FIC'); if (!mestre) return { ok: false, msg: 'Nenhum mestre aponta para o FIC-01. Escolha a saída do LIC-01 como "SP do FIC-01".' }; l.spRem = l.sp; }
    l.pid.rastrear(l.saida === 'FIC' ? pct('FIT', lacos.FIC.sp) : at[l.saida].u, 100 * (l.sp - tx[l.txk || LACOS[l.id].pv].lo) / (tx[l.txk || LACOS[l.id].pv].hi - tx[l.txk || LACOS[l.id].pv].lo), l.pvp || 0);
    l.modo = modo; l.ind = Object.assign(novoInd(l.sp, l.pv), { t0: E.t }); return { ok: true };
  }
  function comando(c) {
    if (!c || typeof c !== 'object') return { ok: false, msg: 'comando vazio' };
    switch (c.t) {
      case 'laco': {
        const l = lacos[c.id]; if (!l) return { ok: false, msg: 'malha desconhecida' }; const T = tx[l.id === 'LIC' ? E.ltSel : LACOS[l.id].pv];
        if (c.sp != null) { l.sp = num(c.sp, T.lo, T.hi, l.sp); if (ensaio && ensaio.laco === l.id) ensaio = null; }
        if (c.kc != null) l.pid.kc = num(c.kc, 0, 100, l.pid.kc); if (c.ti != null) l.pid.ti = num(c.ti, 0, 3600, l.pid.ti); if (c.td != null) l.pid.td = num(c.td, 0, 600, l.pid.td);
        if (c.acao === 'direta' || c.acao === 'reversa') l.pid.acao = c.acao;
        if (c.saida != null) { if (!LACOS[l.id].saidas.includes(c.saida)) return { ok: false, msg: 'saída inválida para esta malha' }; if (l.modo !== 'MAN') modoLaco(l, 'MAN'); if (l.saida === 'FIC' && lacos.FIC.modo === 'CAS') { lacos.FIC.modo = 'AUTO'; lacos.FIC.sp = lacos.FIC.spRem; } l.saida = c.saida; }
        if (c.mv != null) { if (l.modo !== 'MAN') return { ok: false, msg: 'Para mexer na saída, passe a malha para manual.' }; if (l.saida === 'FIC') lacos.FIC.sp = eng('FIT', num(c.mv, 0, 100, 0)); else { if (at[l.saida].fonte !== 'MAN' && at[l.saida].fonte !== l.id) return { ok: false, msg: `${ATUADORES[l.saida].tag} está com outra malha.` }; at[l.saida].man = num(c.mv, 0, 100, 0); } }
        if (c.modo) return modoLaco(l, c.modo);
        return { ok: true };
      }
      case 'atuador': { const a = at[c.id]; if (!a) return { ok: false, msg: 'atuador desconhecido' }; if (a.fonte !== 'MAN') return { ok: false, msg: `${ATUADORES[c.id].tag} está em automático (${LACOS[a.fonte].tag}). Passe a malha para manual.` }; a.man = num(c.v, 0, 100, a.man); return { ok: true }; }
      case 'estrategia': {
        const s = ESTRATEGIAS.find((x) => x.id === Number(c.v)); if (!s) return { ok: false, msg: 'estratégia desconhecida' };
        for (const l of Object.values(lacos)) modoLaco(l, 'MAN'); lacos.FIC.modo = 'MAN';
        for (const [id, sai] of Object.entries(s.cfg)) lacos[id].saida = sai;
        for (const [a, v] of Object.entries(s.fixos)) { at[a].fonte = 'MAN'; at[a].man = v; }
        E.estrategia = s.id; diz(`Estratégia: ${s.nome}. As malhas ficaram em manual, prontas para você passar para automático.`); return { ok: true };
      }
      case 'comando': {
        if (c.v !== 'interno' && c.v !== 'clp') return { ok: false, msg: 'modo inválido' };
        if (c.v === E.comando) return { ok: true };
        for (const l of Object.values(lacos)) { l.modo = 'MAN'; } for (const a of Object.values(at)) a.fonte = 'MAN';
        E.comando = c.v; E.bomba = false; at.TY.man = 0; ensaio = null; rele = null;
        if (c.v === 'clp') { drive.escrever(684, 0, 'net'); diz('CLP da rede no comando: FV-01 e TY-01 vêm do CLP; o inversor obedece à EtherNet/IP (ou às teclas, ou à AI1, conforme a parametrização).'); } else { E.clp.online = false; diz('Controladores internos no comando.'); }
        return { ok: true };
      }
      case 'clp': { if (typeof c.online === 'boolean') E.clp.online = c.online; for (const q of ['fv', 'ty', 'sy']) if (c[q] != null) E.clp[q] = num(c[q], 0, 100, 0); if (c.di1 != null) E.clp.di1 = !!c.di1; return { ok: true }; }
      case 'bomba': if (E.comando !== 'interno') return { ok: false, msg: 'Com o CLP no comando, a bomba liga pelo CLP ou pelas teclas do inversor.' }; E.bomba = !!c.v; if (E.bomba && at.SC.man < 5 && at.SC.fonte === 'MAN') at.SC.man = 85; return { ok: true };
      case 'painel': { if (c.id != null) { const e = painel.comando(String(c.id), c.v); return e ? { ok: false, msg: e } : { ok: true }; } const e = painel.ajustarMedidor(c); return e ? { ok: false, msg: e } : { ok: true }; }   // disjuntores, emergência e as pontas do multímetro
      case 'porta': E.porta = c.v == null ? !E.porta : !!c.v; return { ok: true };   // porta do painel (só visual: a mesma para a tela e para o óculos)
      case 'hv': E.hv = num(c.v, 0, 100, E.hv); return { ok: true };
      case 'ar': E.ar = !!c.v; return { ok: true };
      case 'aquecedor': E.aquecedor = !!c.v; return { ok: true };
      case 'ventilador': E.ventilador = c.v === 'auto' ? 'auto' : !!c.v; return { ok: true };
      case 'rearme': { const e = inst.campo.TSHH.agir('rearme'); if (e) return { ok: false, msg: e }; E.termico = false; return { ok: true }; }
      case 'ltSel': if (c.v !== 'LT1' && c.v !== 'LT2') return { ok: false, msg: 'transmissor inválido' }; E.ltSel = c.v; return { ok: true };
      case 'ruido': E.ruido = num(c.v, 0, 5, 1); return { ok: true };
      case 'tempo': E.tempo = [1, 2, 5, 10, 20].includes(Number(c.v)) ? Number(c.v) : 1; return { ok: true };
      case 'tx': return { ok: false, msg: 'Este instrumento é configurado nele mesmo: aba Instrumentos.' };
      case 'inst': case 'vega': case 'vegaPronto': case 'tr66': case 'campo': { const r = inst.comando(c); return r || { ok: false, msg: 'comando desconhecido' }; }
      case 'comissionar': { const r = inst.comando(c); if (c.v === 'fabrica') { E.bomba = false; for (const l of Object.values(lacos)) modoLaco(l, 'MAN'); E.invPendFab = true; } else { E.invPendFab = false; E.invFabrica = false; prepararInversor(); } return r; }
      case 'falha': { const id = Number(c.v) || 0; if (id && !FALHAS.find((x) => x.id === id)) return { ok: false, msg: 'falha desconhecida' }; E.falha = id; E.surpresa = !!c.surpresa && id > 0; for (const o of Object.values(tx)) o.preso = null; return { ok: true }; }
      case 'palpite': if (!E.surpresa) return { ok: false, msg: 'Não há falha surpresa ativa.' }; if (Number(c.v) === E.falha) { const fa = FALHAS.find((x) => x.id === E.falha); E.surpresa = false; E.falha = 0; ganha(8); return { ok: true, msg: `Certo: ${fa.nome}. ${fa.causa}` }; } return { ok: false, msg: 'Não é essa. Observe as tendências e compare os instrumentos.' };
      case 'ensaio': {
        if (c.acao === 'cancelar') { ensaio = null; return { ok: true }; }
        if (c.acao === 'concluir') { if (ensaio && ensaio.estado === 'rodando') concluirEnsaio(); return { ok: true }; }
        const l = lacos[c.id]; if (!l) return { ok: false, msg: 'malha desconhecida' }; if (E.comando !== 'interno') return { ok: false, msg: 'Ensaio só com os controladores internos no comando.' };
        if (l.modo !== 'MAN') return { ok: false, msg: 'O ensaio em degrau é em malha aberta: passe a malha para manual e espere estabilizar.' };
        if (l.saida === 'FIC') return { ok: false, msg: 'Na cascata, ensaie primeiro o escravo (FIC-01) e depois o mestre com a saída direto na válvula.' };
        if (at[l.saida].fonte !== 'MAN') return { ok: false, msg: `${ATUADORES[l.saida].tag} está com outra malha.` };
        const d = num(c.delta, -50, 50, 10); if (Math.abs(d) < 1) return { ok: false, msg: 'Degrau pequeno demais.' };
        const u0 = at[l.saida].man, u1 = lim(u0 + d, 0, 100); if (Math.abs(u1 - u0) < 1) return { ok: false, msg: 'A saída já está no limite: comece de outro ponto.' };
        at[l.saida].man = u1; ensaio = { laco: l.id, estado: 'rodando', t: 0, delta: u1 - u0, u0, u1, amostras: [{ t: 0, pv: l.pvp }], min: { FIC: 5, PIC: 4, LIC: 90, TIC: 40 }[l.id], max: { FIC: 90, PIC: 60, LIC: 3600, TIC: 1200 }[l.id], modelo: null, regras: null };
        return { ok: true };
      }
      case 'rele': {
        if (c.acao === 'cancelar') { if (rele && rele.estado === 'rodando') { const l = lacos[rele.laco]; if (l.saida === 'FIC') lacos.FIC.spRem = eng('FIT', rele.u0); else at[l.saida].man = rele.u0; } rele = null; return { ok: true }; }
        const l = lacos[c.id]; if (!l) return { ok: false, msg: 'malha desconhecida' }; if (E.comando !== 'interno') return { ok: false, msg: 'Ensaio só com os controladores internos no comando.' };
        if (l.modo === 'MAN') return { ok: false, msg: 'O ensaio do relé é em malha fechada: passe a malha para automático perto do ponto de trabalho.' };
        const u0 = l.u, d = num(c.d, 1, 50, 10);
        rele = { laco: l.id, estado: 'rodando', t: 0, d, u0, ref: l.pvp, hist: num(c.hist, 0.05, 5, l.id === 'FIC' || l.id === 'PIC' ? 0.6 : 0.3), alto: true, trocas: [], picos: [], min: 1e9, max: -1e9, max_t: l.id === 'TIC' ? 900 : l.id === 'LIC' ? 1500 : 120, resultado: null };
        return { ok: true };
      }
      case 'aplicar': { const l = lacos[c.id]; if (!l) return { ok: false, msg: 'malha desconhecida' }; l.pid.kc = num(c.kc, 0, 100, l.pid.kc); l.pid.ti = num(c.ti, 0, 3600, l.pid.ti); l.pid.td = num(c.td, 0, 600, l.pid.td); if (rele && rele.feito && rele.laco === l.id) ganha(7); diz(`${LACOS[l.id].tag}: Kc = ${l.pid.kc} · Ti = ${l.pid.ti} s · Td = ${l.pid.td} s`); return { ok: true }; }
      case 'tecla': hmi.tecla(String(c.k), !!c.v); return { ok: true };
      case 'param': { const r = drive.escrever(Number(c.n), Number(c.v), 'ui'); return r ? { ok: false, msg: r.msg } : { ok: true }; }
      case 'inv': if (c.acao === 'fabrica') { const r = drive.padraoFabrica(5); if (r && r.erro) return { ok: false, msg: r.erro }; E.invFabrica = true; diz('Inversor com o padrão de fábrica (P0204 = 5): comando e referência voltaram para a HMI. Parametrize para a rede.'); return { ok: true }; } if (c.acao === 'preparar') { E.invPendFab = false; prepararInversor(); E.invRede = true; diz('Inversor preparado: comando e referência pela rede (P0220=1, P0222=11, P0226=9, P0227=4, P0228=5), rampas de 1,0 s.'); return { ok: true }; } if (c.acao === 'reset') { drive.resetFalha('ui'); return { ok: true }; } if (c.acao === 'energia') { const e = painel.comando('Q1'); if (e) return { ok: false, msg: e }; if (painel.S.Q1 && !painel.inv) return { ok: false, msg: 'O Q1 está ligado, mas falta energia antes dele (Q0).' }; return { ok: true }; } return { ok: false, msg: 'ação desconhecida' };
      case 'gabarito': {                                           // ponto de partida calmo para aula: bomba ligada, vazão em automático
        painel.fabrica(); comando({ t: 'comando', v: 'interno' }); comando({ t: 'estrategia', v: 1 }); E.falha = 0; E.surpresa = false; E.ar = true; E.hv = 40; E.bomba = true; at.SC.man = 85; at.FV.man = 58;
        comando({ t: 'laco', id: 'FIC', sp: 10 }); return { ok: true };
      }
      case 'zerarMissoes': missoes = {}; return { ok: true };
      default: return { ok: false, msg: 'comando desconhecido' };
    }
  }

  // ---------------------------------------------------------------- retrato e guardar
  const r3 = (v) => Math.round(v * 1000) / 1000, r2 = (v) => Math.round(v * 100) / 100;
  /** o que o multímetro precisa saber do circuito */
  const circuito = () => { const mA = {}; for (const k of ['FIT', 'PT', 'LT1', 'LT2', 'TT', 'TT2']) mA[k] = tx[k].mA; mA.FY = painel.campo ? 4 + 0.16 * lim(E.xCmd, 0, 100) : 0; mA.TY = painel.campo ? 4 + 0.16 * lim(at.TY.u, 0, 100) : 0; return { f: drive.estado().f, k2: E.k2, k11: E.aquecedor, dem: inst.campo.TY.demanda, mA, cadeia: E.cadeia || [painel.campo, 0, 0, 0, 0], solto: E.falha === 13 ? 3 : 0 }; };
  function retrato() {
    const d = drive.estado(), txs = {}; for (const [kx, o] of Object.entries(tx)) txs[kx] = { pv: r3(o.pv), mA: r3(o.mA), lo: o.lo, hi: o.hi, amort: o.amort, falha: o.falha };
    const ls = {}; for (const l of Object.values(lacos)) { const i = l.ind; ls[l.id] = { modo: l.modo, sp: r3(l.sp), spEf: r3(l.spEf ?? l.sp), pv: r3(l.pv), pvp: r2(l.pvp || 0), u: r2(l.u), saida: l.saida, tx: l.txk || LACOS[l.id].pv, kc: l.pid.kc, ti: l.pid.ti, td: l.pid.td, acao: l.pid.acao, p: r2(l.pid.p), i: r2(l.pid.i), d: r2(l.pid.d), ind: { t: r2(E.t - i.t0), iae: r2(i.iae), ise: r2(i.ise), itae: r2(i.itae), sobre: r2(i.sobre), tSub: i.tSub == null ? null : r2(i.tSub), tAcom: i.tAcom == null ? null : r2(i.tAcom) } }; }
    const ats = {}; for (const [ka, a] of Object.entries(at)) ats[ka] = { fonte: a.fonte, man: r2(a.man), u: r2(a.u) };
    return {
      t: r2(E.t), tempo: E.tempo, comando: E.comando, clp: { online: E.clp.online }, estrategia: E.estrategia,
      q: r3(E.q), p: r3(E.p), x: r2(E.x), h: r3(E.h), qs: r3(E.qs), qLadrao: r2(E.qLadrao), t1: r2(E.t1), t2: r2(E.t2), t3: r2(E.t3), tSaida: r2(E.tSaida), pot: r3(E.pot),
      porta: !!E.porta, painel: painel.retrato(circuito()), hv: E.hv, ar: E.ar && E.falha !== 2, arChave: E.ar, bomba: E.bomba, aquecedor: E.aquecedor, k2: E.k2, termico: E.termico, vent: E.vent, ventilador: E.ventilador,
      lsh: !!E.lsh, lsl: !!E.lsl, fsl: !!E.fsl, ltSel: E.ltSel, ruido: E.ruido, falha: E.surpresa ? -1 : E.falha, surpresa: E.surpresa,
      tx: txs, lacos: ls, at: ats,
      inv: { ligado: d.ligado, f: r2(d.f), rpm: Math.round(d.rpm), i: r2(d.i), torque: Math.round(d.torque), pot: r3(d.pot), falha: d.falha, alarmes: d.alarmes, locRem: d.locRem, gira: !!d.giraCmd, ud: Math.round(d.ud), hmi: hmi.display(), p680: d.p680, p681: d.p681, p684: d.p684, p685: d.p685 },
      ensaio: ensaio && { laco: ensaio.laco, estado: ensaio.estado, t: r2(ensaio.t), delta: ensaio.delta, u0: ensaio.u0, u1: ensaio.u1, modelo: ensaio.modelo, regras: ensaio.regras, curva: ensaio.estado === 'pronto' ? ensaio.amostras.filter((_, i, a) => i % Math.ceil(a.length / 240) === 0) : null },
      rele: rele && { laco: rele.laco, estado: rele.estado, t: r2(rele.t), d: rele.d, ciclos: rele.picos.length, amp: rele.amp, resultado: rele.resultado },
      inst: inst.retrato(), missoes, eventos,
    };
  }
  function guardar() {
    const ls = {}; for (const l of Object.values(lacos)) ls[l.id] = { sp: l.sp, saida: l.saida, kc: l.pid.kc, ti: l.pid.ti, td: l.pid.td, acao: l.pid.acao };
    const txs = {}; for (const [kx, o] of Object.entries(tx)) txs[kx] = { lo: o.lo, hi: o.hi, amort: o.amort };
    return { v: 1, hv: E.hv, ltSel: E.ltSel, estrategia: E.estrategia, ventilador: E.ventilador, h: Math.round(E.h * 10) / 10, comando: E.comando, lacos: ls, tx: txs, missoes, invPronto: true, inst: inst.guardar(), painel: painel.guardar() };
  }
  return { inst, painel, redeViva: () => painel.sw, comando, passo, retrato, guardar, drive, hmi, tempo: () => E.tempo, lido, _E: E, _at: at, _lacos: lacos, _tx: tx };
}
module.exports = { criarNucleo, DT, ESTRATEGIAS, MISSOES };
