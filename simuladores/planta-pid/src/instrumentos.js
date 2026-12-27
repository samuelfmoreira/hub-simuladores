'use strict';
// Planta piloto de controle PID — OS INSTRUMENTOS REAIS DA PLANTA.
// Cada instrumento é o mesmo modelo do seu simulador no HUB (pasta dev/), com os mesmos parâmetros, menus e ajuste local:
//   PT-01  Smar LD301 manométrico (faixa 4)          pressão de recalque            ajuste local por chave magnética
//   LT-01  VEGASON 61 (ultrassom)                     nível do TQ-02 por cima        módulo de ajuste PLICSCOM (4 teclas)
//   LT-02  Smar LD301 flangeado (faixa 2)             nível do TQ-02 pelo fundo      ajuste local por chave magnética
//   TT-01  Omnigrad S TR66 + iTEMP TMT182 (cabeçote)  temperatura na saída do aquecedor   configuração HART
//   TT-02  Pt100 + Smar TT301                         temperatura do reservatório    ajuste local por chave magnética
//   FY-01  Smar FY301 (posicionador da FV-01)         recebe 4 a 20 mA               ajuste local e auto setup
//   FIT-01, LSH-01, LSL-01, FSL-01, TSHH-01 e TY-01: dev/campo.js (Promag W 10, VEGASWING 61, ifm SI5000, Danfoss KP 81 e Eurotherm EPack)
// O que sai daqui é a CORRENTE de cada malha. O sistema de controle (os controladores internos ou o CLP) converte os 4 a 20 mA
// com a escala de PROJETO (catalogo.js, TX): instrumento mal configurado = medição errada na sala de controle, como na planta de verdade.
const { LD301, TT301, FY301 } = require('./dev/smar');
const Vega = require('./dev/vegason61');
const { TR66, POCOS, PESCOCOS } = require('./dev/tr66');
const { FABRICA: TMT_FABRICA, TIPOS: TMT_TIPOS } = require('./dev/tmt182');
const pt100 = require('./dev/pt100');
const { criarCampo } = require('./dev/campo');   // Promag W 10, VEGASWING 61, SI5000, KP 81 e EPack

const MMH2O_POR_BAR = 10197.16, MMH2O_POR_CM = 10;                // coluna de água a 4 °C (o LD301 trabalha em mmH2O)
const VEGA_PRONTO = Object.fromEntries(Vega.PARAMETROS.map((d) => [d.id, d.padrao]));
// Como cada instrumento sai da caixa (fábrica) e como fica depois de comissionado para esta planta.
const TR66_CFG = { tag: 'TT-01', pescoco: 'B', material: 'D', poco: '1', U: 110, conexao: 'CH', sensor: 'A', tuboD: 26, bocalH: 40 };   // montado num cotovelo da linha de 1", contra o fluxo
const TMT_PRONTO = { ...TMT_FABRICA, inicio: 0, fim: 100, conexao: 3, filtro: 0, tag: 'TT-01', descritor: 'SAIDA AQUECEDOR' };
const TMT_CAIXA = { ...TMT_FABRICA, fim: 400, tag: 'TT-01', descritor: '' };                     // código de pedido "faixa a especificar": veio com 0 a 400 °C

function criarInstrumentos(salvo = {}, { log = () => {} } = {}) {
  require('./dev/smar').reiniciarSorteio(); require('./dev/tr66').reiniciarSorteio(); require('./dev/tmt182').reiniciarSorteio();   // ruído reproduzível
  const smar = {
    PT: new LD301({ tag: 'PT-01', modelo: 'LD301-M4 · manométrico', desc: 'Pressão no recalque da bomba B-01', lrl: -10197, url: 254929, spanMin: 2124, ruido: 9, corte: 6 },
      { lrv: 0, urv: 254929, damp: 0, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PV', lcd2: 'NONE', falhaAlta: false, trimZero: 0, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 4 * MMH2O_POR_BAR, damp: 0.2, unidade: 'bar', func: 'LINEAR', lcd1: 'PV', lcd2: 'ImA', falhaAlta: false, trimZero: 0, ajusteLocal: 'completo', protecaoEscrita: false }),
    LT2: new LD301({ tag: 'LT-02', modelo: 'LD301-L2 · nível flangeado', desc: 'Nível do TQ-02 por pressão hidrostática', lrl: -5099, url: 5099, spanMin: 127, ruido: 0.25, corte: 6 },
      { lrv: 0, urv: 5099, damp: 0, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PV', lcd2: 'NONE', falhaAlta: false, trimZero: 0, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 800, damp: 0.5, unidade: 'mmH2O', func: 'LINEAR', lcd1: 'PV', lcd2: 'ImA', falhaAlta: false, trimZero: 0, ajusteLocal: 'completo', protecaoEscrita: false }),
    TT2: new TT301({ tag: 'TT-02', modelo: 'TT301 · Pt100 IEC', desc: 'Temperatura da água no reservatório TQ-01', lrl: -200, url: 850, spanMin: 10, ruido: 0.03 },
      { lrv: -200, urv: 850, damp: 0, unidade: '°C', fios: 2, lcd1: 'PV', lcd2: 'NONE', falhaAlta: true, ajusteLocal: 'simples', protecaoEscrita: false },
      { lrv: 0, urv: 100, damp: 2, unidade: '°C', fios: 3, lcd1: 'PV', lcd2: 'ImA', falhaAlta: true, ajusteLocal: 'completo', protecaoEscrita: false }),
    FY: new FY301({ tag: 'FY-01', modelo: 'FY301 · posicionador', desc: 'Posicionador da válvula de controle FV-01', valvula: 'FV-01' },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: false },
      { modo: 'Auto', spMan: 0, char: 'Lin', arAbre: true, time: 1, kp: 40, tr: 2, setupFeito: true }),
  };
  const ruidoBase = { PT: smar.PT.ruido, LT2: smar.LT2.ruido, TT2: smar.TT2.ruido };
  for (const [k, o] of Object.entries(smar)) if (salvo[k]) o.importar(salvo[k]);
  let vegaGravar = () => {};
  const vega = new Vega.Nucleo({ salvos: salvo.vega || {}, aoGravar: () => vegaGravar(), log: (m) => log('LT-01 (VEGASON 61): ' + m) });
  const tr = new TR66({ ...TR66_CFG, ...(salvo.tr66 || {}) }, 25, { ...TMT_PRONTO, ...(salvo.tmt || {}) });
  tr.tx.partidaFria = false; tr.tx.tLigado = 10;                    // a planta já está ligada há tempo: sem os 4 s de partida do TMT182
  const campo = criarCampo(salvo.campo || {});
  let falhaPT = false, en = true;                                                     // há 24 Vcc de campo?
  const fabrica = {};                                               // quais instrumentos já passaram pelo estado "de fábrica" (para as missões de comissionamento)

  /** Um passo de todos os instrumentos. real: { p (bar), h (cm), tSaida (°C), t1 (°C), q (L/min), xCmd (%) } · dtReal: segundos de relógio (menus e chave magnética) */
  function passo(dt, real, dtReal, falha, kRuido, ar, v24 = true) {
    en = v24; campo.LSH.sem = campo.LSL.sem = campo.FSL.sem = campo.FIT.sem = campo.TY.sem = !v24;                          // sem os 24 Vcc do painel, os instrumentos apagam
    smar.PT.ruido = ruidoBase.PT * kRuido * (0.4 + real.wBomba / 180); smar.LT2.ruido = ruidoBase.LT2 * kRuido; smar.TT2.ruido = ruidoBase.TT2 * kRuido;
    const fx = (o, cond, qual) => { if (cond) o.falha = qual; else if (o.falha === qual) o.falha = null; };
    fx(smar.PT, falha === 6, 'entupido'); fx(smar.LT2, falha === 10, 'deriva'); fx(smar.FY, !ar || falha === 2, 'ar');
    smar.PT.step(dt, real.p * MMH2O_POR_BAR, dtReal);
    smar.LT2.step(dt, real.h * MMH2O_POR_CM, dtReal);
    smar.TT2.step(dt, real.t1, dtReal);
    smar.FY.step(dt, v24 ? 4 + 0.16 * Math.max(0, Math.min(100, real.xCmd)) : 0, dtReal);
    vega.proc.nivel = Math.max(0, Math.min(Vega.GEO.nivelMax, real.h / 100)); vega.proc.vazao = real.q > 1 && kRuido > 0 ? 1 : 0; vega.proc.temp = 25; vega.proc.obstaculo = falha === 4 ? 1 : 0;
    vega.passo(dt); falhaPT = falha === 13;
    tr.falhas.ruptura = falha === 5;
    campo.FIT.passo(dt, real.q, real.ruidoQ || 0); campo.LSH.passo(dt, real.h); campo.LSL.passo(dt, real.h); campo.FSL.passo(dt, real.qs); campo.TSHH.passo(dt, real.t3);
    tr.passo(dt, { tFluido: real.tSaida, vel: Math.max(0.02, real.q / 60000 / 5.07e-4), tAmb: 25 });       // velocidade na linha de 1" (área interna 5,07 cm²)
  }
  /** Corrente de cada malha (mA). */
  const mA = () => (!en ? { FIT: 0, PT: 0, LT1: 0, LT2: 0, TT: 0, TT2: 0, ZT: 0 } : { FIT: campo.FIT.mA, PT: smar.PT.mA, LT1: vega.m.mA, LT2: smar.LT2.mA, TT: tr.s.mA, TT2: smar.TT2.mA, ZT: smar.FY.fb });

  // ---------------------------------------------------------------- o que falta para cada instrumento estar comissionado (lista usada nas dicas e nas missões)
  const perto = (a, b, tol) => Math.abs(a - b) <= tol;
  function pendencias() {
    const P = { PT: [], LT1: [], LT2: [], TT: [], TT2: [], FY: [] }, s = smar;
    for (const [k, o] of Object.entries(campo)) P[k] = o.pend();
    if (!perto(s.PT.lrv, 0, 200) || !perto(s.PT.urv, 4 * MMH2O_POR_BAR, 400)) P.PT.push('Faixa: 4 mA = 0 bar e 20 mA = 4,000 bar (LRV e URV).');
    if (s.PT.func !== 'LINEAR') P.PT.push('Função de saída: LINEAR (raiz quadrada é para medição de vazão por pressão diferencial).');
    if (Math.abs(s.PT.trimZero) > 60) P.PT.push('Trim de zero feito com pressão na linha: refaça com a bomba parada.');
    if (!perto(s.LT2.lrv, 0, 8) || !perto(s.LT2.urv, 800, 8)) P.LT2.push('Faixa: 4 mA = 0 mmH2O (tanque vazio) e 20 mA = 800 mmH2O (80 cm de água).');
    if (s.LT2.func !== 'LINEAR') P.LT2.push('Função de saída: LINEAR.');
    if (!perto(s.TT2.lrv, 0, 0.5) || !perto(s.TT2.urv, 100, 0.5)) P.TT2.push('Faixa: 4 mA = 0 °C e 20 mA = 100 °C.');
    if (s.TT2.fios !== 3) P.TT2.push('Ligação do sensor: o Pt100 do reservatório é de 3 fios (com 2 fios a resistência do cabo entra na medição).');
    if (!s.FY.setupFeito) P.FY.push('Auto setup: sem ele o posicionador não conhece o curso da válvula (ela não fecha nem abre toda).');
    if (s.FY.char !== 'Lin') P.FY.push('Caracterização: Lin. A válvula já tem o interno de igual porcentagem; caracterizar de novo no posicionador deforma a curva.');
    if (!s.FY.arAbre) P.FY.push('Ação: ar para abrir (AIR_T = OPEN). A FV-01 fecha na falta de ar.');
    if (s.FY.modo !== 'Auto') P.FY.push('Modo: Auto. Em Man o posicionador ignora o sinal do controlador.');
    const p = vega.p;
    if (!perto(p.calMin, 1.10, 0.012) || !perto(p.calMinPct, 0, 0.5)) P.LT1.push('Calibrar mín.: 0 % = 1,100 m (distância do sensor ao fundo do tanque).');
    if (!perto(p.calMax, 0.30, 0.012) || !perto(p.calMaxPct, 100, 0.5)) P.LT1.push('Calibração máx.: 100 % = 0,300 m (distância do sensor à água com 80 cm de nível).');
    if (p.caracteristica !== 0) P.LT1.push('Saída de corrente: característica 4-20 mA.');
    if (p.hartMulti) P.LT1.push('Modo HART: Standard (em Multidrop a corrente fica presa em 4 mA).');
    if (p.linearizacao !== 0) P.LT1.push('Curva de linearização: Linear (o TQ-02 é um cilindro em pé).');
    if (vega.sim.ativa) P.LT1.push('Simulação da saída ligada: encerre em Serviço ▸ Simulação.');
    const t = tr.tx.p, fiosSensor = pt100.SENSORES[tr.cfg.sensor].fios;
    if (t.tipo !== 'Pt100') P.TT.push('Tipo de sensor: Pt100 IEC 60751.');
    if (t.unidade !== 'C' || !perto(t.inicio, 0, 0.5) || !perto(t.fim, 100, 0.5)) P.TT.push('Faixa: 4 mA = 0 °C e 20 mA = 100 °C.');
    if (t.conexao !== fiosSensor) P.TT.push(`Ligação: o inserto deste TR66 é de ${fiosSensor} fios; o transmissor está em ${t.conexao} fios.`);
    if (t.saida !== '4-20') P.TT.push('Saída: 4-20 mA.');
    if (t.endereco !== 0) P.TT.push('Endereço HART: 0 (em multidrop a corrente fica presa em 4 mA).');
    if (Math.abs(t.offset) > 0.5) P.TT.push('Offset: 0 K.');
    if (tr.tx.sim.ativa) P.TT.push('Simulação da saída ligada: encerre.');
    return P;
  }

  // ---------------------------------------------------------------- comandos da tela
  function comando(c) {
    const id = String(c.id || ''), o = smar[id];
    if (c.t === 'inst') {
      if (!o) return { ok: false, msg: 'instrumento desconhecido' };
      if (c.acao === 'chave') { o.colocarChave(c.v === 'Z' || c.v === 'S' ? c.v : null); return { ok: true }; }
      if (c.acao === 'cfg') { const e = o.configurarSeguro(String(c.campo), c.valor); return e ? { ok: false, msg: ERROS[e] || e } : { ok: true }; }
      if (c.acao === 'fabrica') { o.fabrica(); fabrica[id] = true; log(`${o.tag}: configuração de fábrica.`); return { ok: true }; }
      if (c.acao === 'pronto') { o.comissionar(); log(`${o.tag}: configuração de projeto aplicada.`); return { ok: true }; }
      return { ok: false, msg: 'ação desconhecida' };
    }
    if (c.t === 'vega') {
      const k = c.c || {};
      if (!['param', 'tag', 'supressao', 'simular', 'reset'].includes(k.tipo)) return { ok: false, erro: 'comando desconhecido' };
      if (k.tipo === 'param' && k.id === 'supressao') return { ok: false, erro: 'use o menu Serviço' };
      if (k.tipo === 'reset' && k.qual !== 'picos') fabrica.LT1 = true;
      if (k.tipo === 'pronto') return { ok: false };
      const r = vega.comando(k); return r;
    }
    if (c.t === 'vegaPronto') { for (const [k, v] of Object.entries(VEGA_PRONTO)) vega.p[k] = v; vega.tag = 'LT-01'; vega.falsos = []; vega.sim.ativa = false; log('LT-01: calibração de projeto aplicada (0 % = 1,100 m · 100 % = 0,300 m).'); return { ok: true }; }
    if (c.t === 'tr66') {
      if (c.acao === 'sensor') { const k = String(c.campo), v = String(c.valor);
        if (k === 'poco' && POCOS[v]) tr.cfg.poco = v; else if (k === 'sensor' && pt100.SENSORES[v]) tr.cfg.sensor = v; else if (k === 'pescoco' && PESCOCOS[v]) tr.cfg.pescoco = v; else return { ok: false, msg: 'opção inválida' };
        log(`TT-01: TR66 com ${k} = ${v}.`); return { ok: true }; }
      if (c.acao === 'tx') { const r = tr.tx.escrever(String(c.campo), c.valor); return r.ok ? { ok: true } : { ok: false, msg: r.erro }; }
      if (c.acao === 'cmd') { const r = tr.tx.comando(String(c.campo), c.valor); if (r.ok && c.campo === 'reset') fabrica.TT = true; return r.ok ? { ok: true, msg: r.msg } : { ok: false, msg: r.erro }; }
      if (c.acao === 'fabrica') { tr.tx.bloqueado = false; tr.tx.p = { ...TMT_CAIXA }; tr.tx.sim.ativa = false; fabrica.TT = true; log('TT-01: TMT182 como veio na caixa (0 a 400 °C).'); return { ok: true }; }
      if (c.acao === 'pronto') { tr.tx.bloqueado = false; tr.tx.p = { ...TMT_PRONTO, conexao: pt100.SENSORES[tr.cfg.sensor].fios }; tr.tx.sim.ativa = false; log('TT-01: TMT182 com a configuração de projeto (0 a 100 °C).'); return { ok: true }; }
      return { ok: false, msg: 'ação desconhecida' };
    }
    if (c.t === 'campo') {
      const x = campo[id]; if (!x) return { ok: false, msg: 'instrumento desconhecido' };
      if (c.acao === 'cfg') { const e = x.por(String(c.campo), c.valor); if (e) return { ok: false, msg: e }; log(`${x.tag}: ${c.campo} = ${c.valor}.`); return { ok: true }; }
      if (c.acao === 'agir') { if (!x.agir) return { ok: false, msg: 'este instrumento não tem botões' }; const e = x.agir(String(c.v)); if (e) return { ok: false, msg: e }; if (c.v === 'reset') fabrica[id] = true; if (!/^(sp|t:)/.test(c.v)) log(`${x.tag}: ${c.v}.`); return { ok: true }; }
      if (c.acao === 'fabrica') { x.fabrica(); fabrica[id] = true; log(`${x.tag}: como veio na caixa.`); return { ok: true }; }
      if (c.acao === 'pronto') { x.pronto(); log(`${x.tag}: ajuste de projeto aplicado.`); return { ok: true }; }
      return { ok: false, msg: 'ação desconhecida' };
    }
    if (c.t === 'comissionar') {
      if (c.v === 'fabrica') { for (const [k, x] of Object.entries(smar)) { x.fabrica(); fabrica[k] = true; } vega.comando({ tipo: 'reset', qual: 'fabrica' }); vega.falsos = []; fabrica.LT1 = true; tr.tx.bloqueado = false; tr.tx.p = { ...TMT_CAIXA }; fabrica.TT = true; for (const [k, x] of Object.entries(campo)) { x.fabrica(); fabrica[k] = true; } log('Comissionamento do zero: todos os instrumentos voltaram à configuração de fábrica.'); return { ok: true }; }
      for (const x of Object.values(smar)) x.comissionar(); for (const x of Object.values(campo)) x.pronto(); comando({ t: 'vegaPronto' }); for (const k of Object.keys(fabrica)) delete fabrica[k];   /* quem recebe pronto não ganha a missão de comissionar */ comando({ t: 'tr66', acao: 'pronto' }); log('Todos os instrumentos com a configuração de projeto.'); return { ok: true };
    }
    return null;
  }
  const ERROS = { LIMIT: 'Valor fora dos limites do sensor.', SPAN: 'Faixa menor que o span mínimo deste modelo.', PROT: 'Proteção de escrita ligada (jumper).', UNIT: 'Unidade inválida.', FUNCT: 'Função inválida.', CAMPO: 'Campo desconhecido.', SENS: 'Use 2, 3 ou 4 fios.', JUMPER: 'Opção de jumper inválida.', 'SEM mA': 'O posicionador está sem sinal (abaixo de 3,8 mA): não dá para fazer o auto setup.' };

  /** Retrato para a tela. */
  function retrato() {
    const r = {}; for (const [k, o] of Object.entries(smar)) { r[k] = o.resumo(); if (!en || (falhaPT && k === 'PT')) { r[k].lcd = { apagado: true }; r[k].mA = 0; } }
    const v = vega.retrato(); delete v.clp; if (!en) { v.med = { ...v.med, mA: 0 }; v.sem = true; }
    const g = tr.geometria(), s = tr.s || {}, r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
    return { smar: r, vega: v, en,
      tr66: { cfg: { ...tr.cfg }, codigo: tr.codigoPedido(), geo: { N: g.N, U: g.U, IL: g.IL, Q2: g.Q2 }, p: { ...tr.tx.p }, bloqueado: tr.tx.bloqueado, sim: tr.tx.sim.ativa ? tr.tx.sim.mA : null, serie: tr.tx.serie, lim: tr.tx.limites(),
        s: { tFluido: r3(s.tFluido), tPoco: r3(s.tPoco), tElemento: r3(s.tElemento), rSensor: r3(s.rSensor), rMedida: r3(s.rMedida), pv: r3(s.pv), un: s.pvUnidade, mA: r3(s.mA), tCabecote: r3(s.tCabecote), tol: r3(s.tolerancia), t50: s.t50, t90: s.t90, tau1: r3(s.tau1), falha: s.falhaSensor || null, avisos: s.avisos || [] },
        opcoes: { poco: Object.fromEntries(Object.entries(POCOS).map(([k, p]) => [k, `ponta Ø${p.Q2} mm · t50 ${p.t50} s · t90 ${p.t90} s`])), sensor: Object.fromEntries(Object.entries(pt100.SENSORES).map(([k, x]) => [k, x.desc])), pescoco: Object.fromEntries(Object.entries(PESCOCOS).map(([k, x]) => [k, x.desc])), tipos: Object.fromEntries(Object.entries(TMT_TIPOS).map(([k, x]) => [k, x.nome])) } },
      campo: Object.fromEntries(Object.entries(campo).map(([k, o]) => [k, o.descricao()])),
      pend: pendencias(), fabrica: { ...fabrica } };
  }
  function guardar() { const g = {}; for (const [k, o] of Object.entries(smar)) g[k] = o.exportar(); g.vega = vega.paraGravar(); g.tr66 = { poco: tr.cfg.poco, sensor: tr.cfg.sensor, pescoco: tr.cfg.pescoco }; g.tmt = { ...tr.tx.p }; g.campo = Object.fromEntries(Object.entries(campo).map(([k, o]) => [k, o.exportar()])); return g; }
  return { smar, vega, tr, campo, passo, mA, pendencias, comando, retrato, guardar, fabrica, aoGravar: (f) => { vegaGravar = f; } };
}
module.exports = { criarInstrumentos, MMH2O_POR_BAR, MMH2O_POR_CM };
