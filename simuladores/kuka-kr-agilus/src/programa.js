'use strict';
/**
 * Programas do robô: linhas (formulários inline + KRL), texto mostrado no editor, programas de fábrica e o interpretador.
 * Formulários inline conforme "KUKA System Software 8.x - Operating and Programming Instructions for End Users", cap. 8:
 *   PTP  Pn [CONT] Vel= 1..100 %      PDATn  Tool[1..16] Base[0..32]
 *   LIN  Pn [CONT] Vel= 0.001..2 m/s  CPDATn Tool[..] Base[..]
 *   CIRC Paux Pend [CONT] Vel= 0.001..2 m/s CPDATn
 *   OUT n 'nome' State=TRUE|FALSE [CONT]     PULSE n 'nome' State= ... Time= 0.1..3 sec
 *   WAIT Time= x sec                          WAIT FOR [NOT] ( IN|OUT n 'nome' )
 */
const K = require('./cinematica');
const KRL = require('./krl');
const { ENTRADAS, SAIDAS, PALETE } = require('./celula');

const nomeES = (tipo, n) => { const s = (tipo === 'IN' ? ENTRADAS : SAIDAS).find((x) => x.n === n); return s ? s.nome : ''; };
const fmtV = (v) => String(Math.round(v * 1000) / 1000);

function textoLinha(l, nu) {
  const fr = (l) => { const t = nu.tools[l.tool], b = nu.bases[l.base]; return ` Tool[${l.tool}]${t && t.nome ? ':' + t.nome : ''} Base[${l.base}]${b && b.nome ? ':' + b.nome : ''}`; };
  switch (l.t) {
    case 'ini': return 'INI';
    case 'end': return 'END';
    case 'ptp': return l.p === 'HOME' ? `PTP HOME Vel= ${l.vel} % DEFAULT` : `PTP ${l.p} ${l.cont ? 'CONT ' : ''}Vel=${l.vel} % ${l.dat}${fr(l)}`;
    case 'lin': return `LIN ${l.p} ${l.cont ? 'CONT ' : ''}Vel=${fmtV(l.vel)} m/s ${l.dat}${fr(l)}`;
    case 'circ': return `CIRC ${l.aux} ${l.p} ${l.cont ? 'CONT ' : ''}Vel=${fmtV(l.vel)} m/s ${l.dat}${fr(l)}`;
    case 'out': return `OUT ${l.n} '${nomeES('OUT', l.n)}' State=${l.est ? 'TRUE' : 'FALSE'}${l.cont ? ' CONT' : ''}`;
    case 'pulse': return `PULSE ${l.n} '${nomeES('OUT', l.n)}' State=${l.est ? 'TRUE' : 'FALSE'}${l.cont ? ' CONT' : ''} Time=${fmtV(l.tempo)} sec`;
    case 'wait': return `WAIT Time=${fmtV(l.tempo)} sec`;
    case 'waitfor': return `WAIT FOR ${l.neg ? 'NOT ' : ''}( ${l.sinal} ${l.n} '${nomeES(l.sinal, l.n)}' )${l.cont ? ' CONT' : ''}`;
    case 'coment': return `; ${l.txt}`;
    default: return l.txt || '';
  }
}

/** O KRL que o formulário inline esconde dentro da FOLD (o que aparece com Edit > FOLD > Open all FOLDs, no grupo Expert). */
function foldLinha(l) {
  const B = (v) => (v ? 'TRUE' : 'FALSE');
  switch (l.t) {
    case 'ini': return [';FOLD BASISTECH INI', '  GLOBAL INTERRUPT DECL 3 WHEN $STOPMESS==TRUE DO IR_STOPM ( )', '  INTERRUPT ON 3', '  BAS (#INITMOV,0 )', ';ENDFOLD (BASISTECH INI)', ';FOLD USER INI', '  ;Make your modifications here', ';ENDFOLD (USER INI)'];
    case 'ptp': return l.p === 'HOME' ? ['$BWDSTART=FALSE', 'PDAT_ACT=PDEFAULT', 'FDAT_ACT=FHOME', `BAS (#PTP_PARAMS,${l.vel} )`, '$H_POS=XHOME', 'PTP  XHOME'] : ['$BWDSTART=FALSE', `PDAT_ACT=P${l.dat}`, `FDAT_ACT=F${l.p}`, `BAS(#PTP_PARAMS,${l.vel})`, `PTP X${l.p}${l.cont ? ' C_PTP' : ''}`];
    case 'lin': return ['$BWDSTART=FALSE', `LDAT_ACT=L${l.dat}`, `FDAT_ACT=F${l.p}`, `BAS(#CP_PARAMS,${fmtV(l.vel)})`, `LIN X${l.p}${l.cont ? ' C_DIS' : ''}`];
    case 'circ': return ['$BWDSTART=FALSE', `LDAT_ACT=L${l.dat}`, `FDAT_ACT=F${l.p}`, `BAS(#CP_PARAMS,${fmtV(l.vel)})`, `CIRC X${l.aux}, X${l.p}${l.cont ? ' C_DIS' : ''}`];
    case 'out': return (l.cont ? ['CONTINUE'] : []).concat([`$OUT[${l.n}]=${B(l.est)}`]);
    case 'pulse': return (l.cont ? ['CONTINUE'] : []).concat([`PULSE($OUT[${l.n}], ${B(l.est)},${fmtV(l.tempo)})`]);
    case 'wait': return [`WAIT SEC ${fmtV(l.tempo)}`];
    case 'waitfor': return (l.cont ? ['CONTINUE'] : []).concat([`WAIT FOR ${l.neg ? 'NOT ' : ''}( $${l.sinal}[${l.n}] )`]);
    default: return null;
  }
}
/** O arquivo de dados .dat do programa: pontos (E6POS), frames (FDAT) e dados de movimento (PDAT / LDAT), como o KSS grava. */
function textoDat(prog) {
  const f1 = (v) => (Math.round(v * 1000) / 1000).toFixed(Math.abs(v - Math.round(v)) < 5e-4 ? 1 : 3).replace(/(\.\d*?[1-9])0+$/, '$1'), L = [];
  L.push('&ACCESS RVP', '&REL 1', `DEFDAT  ${prog.nome.toUpperCase()}`, ';FOLD EXTERNAL DECLARATIONS', ';FOLD BASISTECH EXT', 'EXT  BAS (BAS_COMMAND  :IN,REAL  :IN )', 'DECL INT SUCCESS', ';ENDFOLD (BASISTECH EXT)', ';FOLD USER EXT', ';Make your modifications here', ';ENDFOLD (USER EXT)', ';ENDFOLD (EXTERNAL DECLARATIONS)', '');
  const visto = {};
  for (const l of prog.linhas) {
    if (!(l.t === 'ptp' || l.t === 'lin' || l.t === 'circ') || l.p === 'HOME') continue;
    for (const n of [l.aux, l.p]) { const P = n && prog.pontos[n]; if (!P || visto[n]) continue; visto[n] = 1; const st = P.q ? K.statusTurn(P.q) : { s: 2, t: 0 };
      L.push(`DECL E6POS X${n}={X ${f1(P.x)},Y ${f1(P.y)},Z ${f1(P.z)},A ${f1(P.a)},B ${f1(P.b)},C ${f1(P.c)},S ${st.s},T ${st.t},E1 0.0,E2 0.0,E3 0.0,E4 0.0,E5 0.0,E6 0.0}`);
      L.push(`DECL FDAT F${n}={TOOL_NO ${l.tool},BASE_NO ${l.base},IPO_FRAME #BASE,POINT2[] " ",TQ_STATE FALSE}`); }
    if (!visto['d' + l.dat]) { visto['d' + l.dat] = 1;
      L.push(l.t === 'ptp' ? `DECL PDAT P${l.dat}={VEL 100.0,ACC 100.0,APO_DIST 100.0,APO_MODE #CPTP,GEAR_JERK 50.0}` : `DECL LDAT L${l.dat}={VEL 2.0,ACC 100.0,APO_DIST 100.0,APO_FAC 50.0,AXIS_VEL 100.0,AXIS_ACC 100.0,ORI_TYP #VAR,CIRC_TYP #BASE,JERK_FAC 50.0,GEAR_JERK 50.0,EXAX_IGN 0}`); }
  }
  for (const n of Object.keys(prog.pontos)) { const P = prog.pontos[n]; if (visto[n]) continue; const st = P.q ? K.statusTurn(P.q) : { s: 2, t: 0 }; L.push(`DECL E6POS X${n}={X ${f1(P.x)},Y ${f1(P.y)},Z ${f1(P.z)},A ${f1(P.a)},B ${f1(P.b)},C ${f1(P.c)},S ${st.s},T ${st.t},E1 0.0,E2 0.0,E3 0.0,E4 0.0,E5 0.0,E6 0.0}`); }
  L.push('', 'ENDDAT'); return L;
}

function programaNovo(nome) {
  return { nome, coment: '', np: 0, pontos: {}, linhas: [{ t: 'ini' }, { t: 'krl', txt: '' }, { t: 'ptp', p: 'HOME', vel: 100, dat: 'DEFAULT' }, { t: 'krl', txt: '' }, { t: 'ptp', p: 'HOME', vel: 100, dat: 'DEFAULT' }, { t: 'krl', txt: '' }, { t: 'end' }] };
}

// ---------------------------------------------------------------- programas de fábrica (exemplos que funcionam)
function fabrica(nu) {
  const refBaixo = [0, -90, 90, 0, 90, 0];
  const pt = (x, y, z, a, b, c, tool, base, ref) => {
    const F = K.fMul(K.fMul(nu.bases[base].f, K.frame(x, y, z, a, b, c)), K.fInv(nu.tools[tool].f));
    const r = K.inversa(F, ref || refBaixo); if (!r.q) throw new Error(`ponto de fábrica fora de alcance (${x}, ${y}, ${z})`);
    return { x, y, z, a, b, c, q: r.q.map((v) => Math.round(v * 1000) / 1000) };
  };
  const HOME = { t: 'ptp', p: 'HOME', vel: 100, dat: 'DEFAULT' }, k = (txt) => ({ t: 'krl', txt });
  const P = (p, vel, tool, base, cont) => ({ t: 'ptp', p, cont: !!cont, vel, dat: 'PDAT' + p.slice(1), tool, base });
  const L = (p, vel, tool, base, cont) => ({ t: 'lin', p, cont: !!cont, vel, dat: 'CPDAT' + p.slice(1), tool, base });
  const out = (n, est) => ({ t: 'out', n, est, cont: false }), wf = (n, neg) => ({ t: 'waitfor', sinal: 'IN', n, neg: !!neg, cont: false });
  const progs = [];

  // 1) contorno com cola na placa inclinada (Tool 2 = Bico, Base 1 = Placa); 2 mm acima da placa, bico perpendicular
  progs.push({ nome: 'ex_contorno', coment: 'Contorno com cola (LIN + CIRC)', cenario: 'treinamento', np: 8, fabrica: true,
    pontos: { P1: pt(40, 40, 40, 0, 0, 180, 2, 1), P2: pt(40, 40, 2, 0, 0, 180, 2, 1), P3: pt(220, 40, 2, 0, 0, 180, 2, 1), P4: pt(248.28, 51.72, 2, 0, 0, 180, 2, 1), P5: pt(260, 80, 2, 0, 0, 180, 2, 1),
      P6: pt(260, 160, 2, 0, 0, 180, 2, 1), P7: pt(40, 160, 2, 0, 0, 180, 2, 1), P8: pt(40, 40, 2, 0, 0, 180, 2, 1) },
    linhas: [{ t: 'ini' }, k(''), HOME, { t: 'coment', txt: 'aproxima acima do inicio do contorno' }, P('P1', 100, 2, 1), L('P2', 0.2, 2, 1), out(3, true),
      L('P3', 0.1, 2, 1), { t: 'circ', aux: 'P4', p: 'P5', cont: false, vel: 0.1, dat: 'CPDAT5', tool: 2, base: 1 }, L('P6', 0.1, 2, 1), L('P7', 0.1, 2, 1), L('P8', 0.1, 2, 1),
      out(3, false), L('P1', 0.2, 2, 1), HOME, k(''), { t: 'end' }] });

  // 2) pick & place: 4 cubos da esteira para os ninhos (laços FOR e deslocamento em X/Y)
  progs.push({ nome: 'ex_pick_place', coment: 'Esteira -> gabarito de 4 ninhos', cenario: 'pickplace', np: 3, fabrica: true,
    pontos: { P1: pt(560, -330, 150, 0, 0, 180, 1, 0), P2: pt(560, -330, 30, 0, 0, 180, 1, 0), P3: pt(480, 340, 30, 0, 0, 180, 1, 0) },
    linhas: [k('DECL INT i, j'), k('DECL E6POS alvo'), { t: 'ini' }, k(''), HOME, out(1, false), out(2, true),
      k('FOR j = 0 TO 1'), k('FOR i = 0 TO 1'), wf(1), P('P1', 100, 1, 0, true), L('P2', 0.5, 1, 0), out(1, true), wf(5), L('P1', 1, 1, 0, true),
      k('alvo = XP3'), k('alvo.X = alvo.X + 120 * i'), k('alvo.Y = alvo.Y + 140 * j'), k('alvo.Z = alvo.Z + 100'), k('PTP alvo C_PTP'), k('alvo.Z = alvo.Z - 100'), k('LIN alvo'),
      out(1, false), wf(4), k('LIN_REL {Z 100}'), k('ENDFOR'), k('ENDFOR'), out(2, false), HOME, k(''), { t: 'end' }] });

  // 3) paletização: 2 camadas de 3 x 2 caixas, na Base 2 (Palete). A garra pega atravessada (A = 90) por causa do lado de 60 mm
  const pb = PALETE;
  progs.push({ nome: 'ex_palete', coment: 'Paletizacao 3 x 2 x 2 na Base[2]', cenario: 'paletizacao', np: 3, fabrica: true,
    pontos: { P1: pt(560, -345, 150, 90, 0, 180, 1, 0), P2: pt(560, -345, 25, 90, 0, 180, 1, 0), P3: pt(pb.x0, pb.y0, 25, 90, 0, 180, 1, 2) },
    linhas: [k('DECL INT cx, cy, cz'), k('DECL E6POS alvo'), { t: 'ini' }, k(''), HOME, out(1, false), out(2, true),
      k('FOR cz = 0 TO 1'), k('FOR cy = 0 TO 1'), k('FOR cx = 0 TO 2'), wf(1), P('P1', 100, 1, 0, true), L('P2', 0.5, 1, 0), out(1, true), wf(5), L('P1', 1, 1, 0, true),
      { t: 'coment', txt: 'P3 = 1a caixa do palete (Base 2); o resto e conta' }, k('$BASE = BASE_DATA[2]'),
      k('alvo = XP3'), k('alvo.X = alvo.X + 70 * cx'), k('alvo.Y = alvo.Y + 100 * cy'), k('alvo.Z = alvo.Z + 50 * cz + 120'), k('PTP alvo C_PTP'), k('alvo.Z = alvo.Z - 120'), k('LIN alvo'),
      out(1, false), wf(4), k('LIN_REL {Z 120}'), k('ENDFOR'), k('ENDFOR'), k('ENDFOR'), out(2, false), HOME, k(''), { t: 'end' }] });

  // 5) paletização de caixas com a garra de ventosas: 3 camadas de 2 x 2 na Base 3 (PaleteCx), das posições mais longe para as mais perto
  progs.push({ nome: 'ex_palete_caixas', coment: 'Caixas 400x300x220 com ventosa, Base[3]', cenario: 'caixas', np: 3, fabrica: true,
    pontos: { P1: pt(560, -600, 420, 90, 0, 180, 3, 0), P2: pt(560, -600, 118, 90, 0, 180, 3, 0), P3: pt(600, 450, 218, 0, 0, 180, 3, 3) },
    linhas: [k('DECL INT cx, cy, cz'), k('DECL E6POS alvo'), { t: 'ini' }, k(''), HOME, out(9, false), out(10, false), { t: 'coment', txt: 'so trabalha com palete no posto' }, wf(14), out(2, true),
      k('FOR cz = 0 TO 2'), k('FOR cy = 0 TO 1'), k('FOR cx = 0 TO 1'),
      { t: 'coment', txt: 'pega a caixa no batente da esteira' }, wf(1), P('P1', 100, 3, 0, true), L('P2', 0.5, 3, 0), out(9, true), wf(13), L('P1', 1, 3, 0, true),
      { t: 'coment', txt: 'P3 = 1a caixa do palete (Base 3); o resto e conta' }, k('$BASE = BASE_DATA[3]'),
      k('alvo = XP3'), k('alvo.X = alvo.X - 400 * cx'), k('alvo.Y = alvo.Y - 300 * cy'),
      { t: 'coment', txt: 'aproxima na altura segura (300 acima da 3a camada): o PTP nao desce sobre a esteira' }, k('alvo.Z = XP3.Z + 740'), k('PTP alvo C_PTP'), k('alvo.Z = XP3.Z + 220 * cz'), k('LIN alvo'),
      { t: 'coment', txt: 'solta: corta o vacuo e da o sopro' }, out(9, false), { t: 'pulse', n: 10, est: true, cont: false, tempo: 0.2 }, wf(13, true), k('LIN_REL {Z 300}'),
      k('ENDFOR'), k('ENDFOR'), k('ENDFOR'), out(2, false), HOME, k(''), { t: 'end' }] });

  // 4) alimentação de máquina: rack de entrada -> morsa -> ciclo -> rack de saída (3 peças)
  progs.push({ nome: 'ex_maquina', coment: 'Carga e descarga com intertravamento', cenario: 'maquina', np: 5, fabrica: true,
    pontos: { P1: pt(380, -430, 30, 0, 0, 180, 1, 0), P2: pt(690, 0, 300, 0, 0, 180, 1, 0), P3: pt(950, 0, 220, 0, 0, 180, 1, 0), P4: pt(950, 0, 90, 0, 0, 180, 1, 0), P5: pt(380, 430, 30, 0, 0, 180, 1, 0) },
    linhas: [k('DECL INT i'), k('DECL E6POS alvo'), { t: 'ini' }, k(''), HOME, out(1, false), out(5, false), out(4, true),
      k('FOR i = 0 TO 2'),
      { t: 'coment', txt: 'pega a peca bruta no rack de entrada' }, k('alvo = XP1'), k('alvo.X = alvo.X + 100 * i'), k('alvo.Z = alvo.Z + 120'), k('PTP alvo'), k('LIN_REL {Z -120}'), out(1, true), wf(5), k('LIN_REL {Z 120}'),
      { t: 'coment', txt: 'carrega a morsa (so entra com a porta aberta)' }, P('P2', 100, 1, 0), wf(6), L('P3', 1, 1, 0, true), L('P4', 0.3, 1, 0), out(5, true), wf(8), out(1, false), wf(4), L('P3', 0.5, 1, 0, true), L('P2', 1, 1, 0),
      { t: 'coment', txt: 'fecha a porta, da o ciclo e espera a usinagem' }, out(4, false), wf(7), { t: 'pulse', n: 6, est: true, cont: false, tempo: 0.5 }, wf(10), out(4, true), wf(6),
      { t: 'coment', txt: 'descarrega e leva ao rack de saida' }, L('P3', 1, 1, 0, true), L('P4', 0.3, 1, 0), out(1, true), wf(5), out(5, false), wf(8, true), L('P3', 0.5, 1, 0, true), L('P2', 1, 1, 0),
      k('alvo = XP5'), k('alvo.X = alvo.X + 100 * i'), k('alvo.Z = alvo.Z + 120'), k('PTP alvo'), k('LIN_REL {Z -120}'), out(1, false), wf(4), k('LIN_REL {Z 120}'),
      k('ENDFOR'), HOME, { t: 'coment', txt: 'so fecha a porta com o robo recolhido' }, out(4, false), k(''), { t: 'end' }] });
  return progs;
}

// ---------------------------------------------------------------- compilar (ao selecionar e a cada edição)
function compilar(prog) {
  const cod = [], erros = [];
  prog.linhas.forEach((l, i) => {
    if (l.t === 'krl') { try { cod[i] = KRL.compilarLinha(l.txt); } catch (e) { cod[i] = { c: 'nop' }; erros.push({ linha: i, msg: e.message }); } }
    else cod[i] = null;
    if ((l.t === 'ptp' || l.t === 'lin' || l.t === 'circ') && l.p !== 'HOME') {
      for (const n of [l.p, l.aux]) if (n && !prog.pontos[n]) erros.push({ linha: i, msg: `ponto ${n} não existe no .dat` });
    }
  });
  for (const e of KRL.ligarBlocos(cod)) erros.push(e);
  return { cod, erros };
}

module.exports = { textoLinha, foldLinha, textoDat, programaNovo, fabrica, compilar, nomeES };
