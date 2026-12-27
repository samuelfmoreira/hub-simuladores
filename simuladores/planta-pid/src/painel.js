'use strict';
// Planta piloto de controle PID — O PAINEL ELÉTRICO QUE FUNCIONA: cada disjuntor, o fusível, a emergência e a fonte têm a consequência que teriam no painel de verdade.
//   Q0  disjuntor geral                       sem ele, tudo morto (menos os bornes de entrada: a rede continua lá)
//   Q1  disjuntor-motor WEG MPW18 (4 a 6,3 A)  alimenta o CFW500. Tem bobina de subtensão URMP: sem tensão nela, o disjuntor abre sozinho e só volta à mão
//   Q2  disjuntor do aquecedor                 K2 → F10 → EPack → resistências (12 kW entre duas fases de 380 V)
//   F1  comando                                fonte G1 (24 Vcc) e a bobina URMP do Q1, em série com o contato NF da emergência
//   F2  24 Vcc de campo                        transmissores a dois fios, chaves, relés de interface, cartões analógicos e a bobina do K2
//   F3  24 Vcc da rede                         switch SW1 (sem ele, o CLP perde o inversor e a planta)
//   BE-01 emergência                           derruba o Q1 (pela URMP) e a bobina do K2
// O multímetro mede os potenciais que saem daqui. O arranjo é um projeto de exemplo desta planta (docs/fontes.md).
const DISP = {
  Q0: { nome: 'Disjuntor geral', txt: 'Caixa moldada, 3 polos, 40 A. Desligado, o painel inteiro perde a energia. Atenção: os bornes de ENTRADA (1, 3 e 5) continuam com 380 V.' },
  Q1: { nome: 'Disjuntor-motor WEG MPW18-3-D063 (4 a 6,3 A)', txt: 'Protege e alimenta o CFW500. Do lado direito tem a bobina de subtensão URMP: quando ela perde a tensão (emergência, falta de energia ou F1 aberto), o disjuntor abre sozinho. Depois, só volta à mão.' },
  Q2: { nome: 'Disjuntor do aquecedor (C40)', txt: 'Alimenta o contator K2, os fusíveis F10 e o EPack. Desligado, o K2 fecha mas não passa corrente: a água não esquenta.' },
  F1: { nome: 'Disjuntor do comando (C6)', txt: 'Alimenta a fonte G1 de 24 Vcc e a bobina de subtensão do Q1. Desligado, somem os 24 V: transmissores, relés, switch e a bobina do K2.' },
  F2: { nome: 'Disjuntor dos 24 Vcc de campo (C2)', txt: 'Desligado, todos os transmissores vão a 0 mA (não 4 mA), as chaves de nível e de fluxo desenergizam, a válvula fecha e o K2 abre.' },
  F3: { nome: 'Disjuntor dos 24 Vcc da rede (C2)', txt: 'Alimenta o switch SW1. Desligado, a rede cai: o CLP perde o inversor e as medições.' },
  F10: { nome: 'Fusíveis ultrarrápidos do EPack', txt: 'Porta-fusível seccionável: protege os tiristores. Aberto, há tensão até o F10 e nada depois dele.' },
};
const LOOPS = [['FIT', 'FIT-01', 1], ['PT', 'PT-01', 3], ['LT1', 'LT-01', 5], ['LT2', 'LT-02', 7], ['TT', 'TT-01', 9], ['TT2', 'TT-02', 11], ['FY', 'FY-01', 13], ['TY', 'TY-01', 15]];
// pontos de medição: id → [nome, grupo]
const PONTOS = {
  'Q0:1': ['Q0 borne 1 · entrada fase R', 'Entrada'], 'Q0:3': ['Q0 borne 3 · entrada fase S', 'Entrada'], 'Q0:5': ['Q0 borne 5 · entrada fase T', 'Entrada'], N: ['Neutro', 'Entrada'], PE: ['Barra de terra (PE)', 'Entrada'],
  'Q0:2': ['Q0 borne 2 · saída fase R', 'Força'], 'Q0:4': ['Q0 borne 4 · saída fase S', 'Força'], 'Q0:6': ['Q0 borne 6 · saída fase T', 'Força'],
  'Q1:2': ['Q1 2T1 · alimentação do inversor', 'Inversor'], 'Q1:4': ['Q1 4T2 · alimentação do inversor', 'Inversor'], 'Q1:6': ['Q1 6T3 · alimentação do inversor', 'Inversor'], 'SC:U': ['CFW500 borne U · motor', 'Inversor'], 'SC:V': ['CFW500 borne V · motor', 'Inversor'], 'SC:W': ['CFW500 borne W · motor', 'Inversor'],
  'Q1:D1': ['Q1 D1 · bobina de subtensão', 'Inversor'], 'Q1:D2': ['Q1 D2 · bobina de subtensão', 'Inversor'],
  'Q2:2': ['Q2 saída fase R', 'Aquecedor'], 'Q2:4': ['Q2 saída fase S', 'Aquecedor'], 'K2:2': ['K2 2T1', 'Aquecedor'], 'K2:4': ['K2 4T2', 'Aquecedor'], 'F10:2': ['F10 saída fase R', 'Aquecedor'], 'F10:4': ['F10 saída fase S', 'Aquecedor'], 'TY:2T1': ['EPack 2/T1 · saída para as resistências', 'Aquecedor'],
  'G1:+': ['G1 + · 24 Vcc', '24 Vcc'], 'G1:-': ['G1 − · 0 V', '24 Vcc'], 'F2:2': ['F2 saída · 24 Vcc de campo', '24 Vcc'], 'F3:2': ['F3 saída · 24 Vcc do switch', '24 Vcc'],
  'X1:20': ['X1:20 · início da cadeia (24 Vcc)', 'Segurança do aquecedor'], 'X1:21': ['X1:21 · depois do LSL-01', 'Segurança do aquecedor'], 'X1:22': ['X1:22 · depois do FSL-01', 'Segurança do aquecedor'], 'X1:23': ['X1:23 · depois do TSHH-01', 'Segurança do aquecedor'], 'X1:24': ['X1:24 · depois da emergência BE-01', 'Segurança do aquecedor'], 'K2:A1': ['K2 A1 · bobina (depois do relé K11)', 'Segurança do aquecedor'], 'K2:A2': ['K2 A2 · bobina (0 V)', 'Segurança do aquecedor'],
};
for (const [, tag, n] of LOOPS) { PONTOS['X1:' + n] = [`X1:${n} · ${tag} (+)`, 'Malhas 4 a 20 mA']; PONTOS['X1:' + (n + 1)] = [`X1:${n + 1} · ${tag} (−)`, 'Malhas 4 a 20 mA']; }
const MODOS = { vca: 'V~', vcc: 'V⎓', ma: 'mA⎓' };
const VF = 380 / Math.sqrt(3);

function criarPainel(salvo, { log = () => {} } = {}) {
  const S = { Q0: true, Q1: true, Q2: true, F1: true, F2: true, F3: true, F10: true, BE: false, disparo: '' };
  if (salvo) for (const k of Object.keys(DISP)) if (typeof salvo[k] === 'boolean') S[k] = salvo[k];
  const med = { a: 'G1:+', b: 'G1:-', modo: 'vcc' };
  const P = { S, med, rede: true, f1: true, v24: true, campo: true, sw: true, inv: true, urmp: true, forcaK2: true };
  /** Estado das alimentações a partir das chaves. Chamado a cada passo do processo. */
  P.avaliar = () => {
    P.rede = S.Q0; P.f1 = P.rede && S.F1; P.v24 = P.f1; P.campo = P.v24 && S.F2; P.sw = P.v24 && S.F3; P.urmp = P.f1 && !S.BE;
    if (S.Q1 && !P.urmp) { S.Q1 = false; S.disparo = 'URMP'; log(`Q1 abriu pela bobina de subtensão (${S.BE ? 'emergência BE-01' : 'faltou tensão no comando'}): o inversor perdeu a alimentação.`); }
    P.inv = P.rede && S.Q1; P.aquec = P.rede && S.Q2;
  };
  P.comando = (id, v) => {
    if (id === 'BE') { const q = v == null ? !S.BE : !!v; if (q === S.BE) return null; S.BE = q; log(q ? 'EMERGÊNCIA apertada: BE-01 travado.' : 'BE-01 destravado. O Q1 continua aberto: religue à mão no painel.'); P.avaliar(); return null; }
    if (!DISP[id]) return 'Componente desconhecido.';
    const q = v == null ? !S[id] : !!v; if (q === S[id]) return null;
    if (id === 'Q1' && q) { P.avaliar(); if (!P.urmp) return S.BE ? 'O Q1 não arma: a emergência BE-01 está apertada e a bobina de subtensão URMP está sem tensão.' : 'O Q1 não arma: a bobina de subtensão URMP está sem tensão (confira Q0 e F1).'; S.disparo = ''; }
    S[id] = q; log(`Painel: ${id} ${q ? 'ligado' : 'desligado'}.`); P.avaliar(); return null; };
  P.fabrica = () => { for (const k of Object.keys(DISP)) S[k] = true; S.BE = false; S.disparo = ''; P.avaliar(); };

  /** Potencial de cada ponto: fase = [re, im] em volts (alternada, em relação ao neutro aterrado), cc = volts contínuos. null = solto (sem potencial definido). */
  function pot(id, c) {
    const f = (i, k = 1) => ({ ca: [VF * k * Math.cos(-2 * Math.PI * i / 3), VF * k * Math.sin(-2 * Math.PI * i / 3)], cc: 0 }), z = { ca: [0, 0], cc: 0 }, cc = (v) => ({ ca: [0, 0], cc: v }), se = (q, v) => (q ? v : null);
    const [d, b] = id.split(':');
    if (id === 'N' || id === 'PE' || id === 'G1:-' || id === 'K2:A2') return z;
    if (d === 'Q0') { const i = Math.floor((Number(b) - 1) / 2); return Number(b) % 2 ? f(i) : se(S.Q0, f(i)); }
    if (id === 'Q1:D2') return z; if (id === 'Q1:D1') return se(P.urmp, f(0));
    if (d === 'Q1') return se(P.inv, f(Number(b) / 2 - 1));
    if (d === 'SC') { const hz = Math.abs(c.f || 0); return se(P.inv && hz > 0.3, f('UVW'.indexOf(b), Math.min(1, hz / 60))); }
    if (d === 'Q2') return se(P.aquec, f(Number(b) / 2 - 1));
    if (id === 'K2:2' || id === 'K2:4') return se(P.aquec && c.k2, f(Number(b) / 2 - 1));
    if (d === 'F10') return se(P.aquec && c.k2 && S.F10, f(Number(b) / 2 - 1));
    if (id === 'TY:2T1') { if (!(P.aquec && c.k2 && S.F10)) return null; const s = f(1).ca, r = f(0).ca, q = Math.sqrt(Math.max(0, Math.min(1, c.dem || 0))); return { ca: [s[0] + (r[0] - s[0]) * q, s[1] + (r[1] - s[1]) * q], cc: 0 }; }   // valor eficaz da tensão na carga: V·√(potência)
    if (id === 'G1:+') return se(P.v24, cc(24)); if (id === 'F2:2') return se(P.campo, cc(24)); if (id === 'F3:2') return se(P.sw, cc(24));
    if (id === 'K2:A1') return se(c.cadeia[4] && c.k11, cc(24));
    if (d === 'X1') { const n = Number(b); if (n >= 20) return se(c.cadeia[n - 20], cc(24));
      const k = Math.floor((n - 1) / 2), mais = n % 2 === 1, tag = LOOPS[k][0], mA = c.mA[tag] || 0; if (!P.campo) return null;
      if (tag === 'FY') return mais ? cc(mA * 0.55) : z; if (tag === 'TY') return mais ? cc(mA * 0.1) : z;                       // saídas: tensão sobre o posicionador (≈ 550 Ω, exemplo) e sobre a entrada do EPack (100 Ω)
      if (c.solto === n) return null; return mais ? cc(24) : cc(mA * 0.25); }                                                       // entradas: 24 V no (+) e a queda no resistor de 250 Ω do cartão no (−)
    return null; }
  /** Leitura do multímetro. c: { f, k2, k11, dem, mA, cadeia[5], solto } */
  function medir(c) {
    const A = pot(med.a, c), B = pot(med.b, c), r = { a: med.a, b: med.b, modo: med.modo, un: med.modo === 'ma' ? 'mA' : 'V', v: 0, txt: '' };
    if (med.modo === 'ma') {
      const m = /^X1:(\d+)$/.exec(med.a), n = m ? Number(m[1]) : 0;
      if (n >= 1 && n <= 16) { const [k, tag] = LOOPS[Math.floor((n - 1) / 2)]; r.v = P.campo && !(c.solto && Math.floor((c.solto - 1) / 2) === Math.floor((n - 1) / 2)) ? c.mA[k] || 0 : 0; r.txt = `Borne seccionável aberto e o multímetro em série na malha do ${tag}.`; }
      else r.txt = 'Corrente só se mede em série, num borne de malha (X1:1 a X1:16). Em escala de corrente o multímetro é quase um curto: numa tensão, queima o fusível dele.';
      return r; }
    if (!A || !B) { r.txt = `${!A ? med.a : med.b} está sem potencial (circuito aberto antes dele).`; return r; }
    if (med.modo === 'vca') { r.v = Math.hypot(A.ca[0] - B.ca[0], A.ca[1] - B.ca[1]); if (Math.abs(A.cc - B.cc) > 1 && r.v < 1) r.txt = 'Aqui a tensão é contínua: use V⎓.'; }
    else { r.v = A.cc - B.cc; if (Math.hypot(A.ca[0] - B.ca[0], A.ca[1] - B.ca[1]) > 1) r.txt = 'Aqui a tensão é alternada: use V~.'; }
    return r; }
  P.ajustarMedidor = (c) => { if (c.a != null) { if (!PONTOS[c.a]) return 'Ponto de medição desconhecido.'; med.a = c.a; } if (c.b != null) { if (!PONTOS[c.b]) return 'Ponto de medição desconhecido.'; med.b = c.b; } if (c.modo != null) { if (!MODOS[c.modo]) return 'Escala inválida.'; med.modo = c.modo; } return null; };
  P.retrato = (c) => { const m = medir(c); m.v = Math.round(m.v * 100) / 100; return { Q0: S.Q0, Q1: S.Q1, Q2: S.Q2, F1: S.F1, F2: S.F2, F3: S.F3, F10: S.F10, BE: S.BE, disparo: S.disparo, v24: P.v24, campo: P.campo, sw: P.sw, cadeia: c.cadeia.map((x) => !!x), med: m }; };
  P.guardar = () => Object.fromEntries(Object.keys(DISP).map((k) => [k, S[k]]));
  P.avaliar(); return P;
}
module.exports = { criarPainel, DISP, PONTOS, LOOPS };
