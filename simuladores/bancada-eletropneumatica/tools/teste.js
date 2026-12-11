'use strict';
// Testes automáticos do núcleo da bancada de eletropneumática: física do ar, circuito elétrico, CLP, processo, gabaritos
// e missões. Rode com:  node tools/teste.js   (termina com "0 falha(s)").
const { Nucleo } = require('../src/nucleo');
const { GABARITOS } = require('../src/gabaritos');

let falhas = 0, total = 0;
function confere(nome, cond, extra = '') { total++; if (!cond) falhas++; console.log(`${cond ? '  ok  ' : ' FALHA'}  ${nome}${extra ? '  [' + extra + ']' : ''}`); }
const DT = 0.002;
const anda = (n, seg) => { const k = Math.round(seg / DT); for (let i = 0; i < k; i++) n.passo(DT); };
const cmd = (n, c) => { const r = n.comando(c); if (r.ok === false) throw new Error(`comando recusado: ${JSON.stringify(c)} -> ${r.msg}`); return r; };
const toque = (n, id, seg = 0.2) => { cmd(n, { cmd: 'botao', id, v: true }); anda(n, seg); cmd(n, { cmd: 'botao', id, v: false }); };
const f1 = (v) => v.toFixed(2);

/** Bancada com ar a 6 bar e fonte ligada, já com um gabarito montado. */
function bancada(gab, opt = {}) {
  const n = new Nucleo({});
  if (gab) cmd(n, { cmd: 'gabarito', id: gab });
  cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true }); if (opt.pReg !== undefined) cmd(n, { cmd: 'regulador', p: opt.pReg });
  cmd(n, { cmd: 'fonte', v: true }); anda(n, 1.5);
  return n;
}
const x = (n, id) => n.pneu.cil[id].x;

console.log('\n== Ar comprimido ==');
{
  const n = new Nucleo({}); anda(n, 0.5);
  confere('bancada nova: rede sem pressão (válvula de fechamento fechada)', n.retrato().pn.rede < 0.05, f1(n.retrato().pn.rede));
  cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true }); anda(n, 6);
  const r = n.retrato();
  confere('registro aberto: rede em 6,0 bar (ajuste do regulador)', Math.abs(r.pn.rede - 6) < 0.05, f1(r.pn.rede));
  confere('compressor passa de partida para carga/alívio em 4 s', ['carga', 'alivio'].includes(r.pn.comp.estado), r.pn.comp.estado);
  confere('missão "Preparar o ar" cumprida', r.feitas.includes('ar'));
  cmd(n, { cmd: 'regulador', p: 3.5 }); anda(n, 1.5);
  confere('regulador em 3,5 bar: a rede acompanha (regulador com alívio)', Math.abs(n.retrato().pn.rede - 3.5) < 0.05, f1(n.retrato().pn.rede));
  cmd(n, { cmd: 'registro', v: false }); anda(n, 2);
  confere('válvula de fechamento fechada: a rede descarrega', n.retrato().pn.rede < 0.1, f1(n.retrato().pn.rede));
}
{
  // enchimento e controle carga/alívio do compressor
  const n = new Nucleo({}); n.pneu.tanque = 1 + 6.0; cmd(n, { cmd: 'compressor', v: true }); anda(n, 5);
  confere('reservatório abaixo de 7,5 bar: compressor em carga', n.retrato().pn.comp.estado === 'carga');
  const p0 = n.pneu.tanque; anda(n, 10); const taxa = (n.pneu.tanque - p0) / 10;
  confere('em carga o reservatório de 200 L sobe 0,071 bar/s (0,85 m³/min)', Math.abs(taxa - 0.0708) < 0.002, taxa.toFixed(4));
  anda(n, 20); confere('ao chegar em 7,5 bar o compressor entra em alívio', n.retrato().pn.comp.estado === 'alivio' && Math.abs(n.retrato().pn.tanque - 7.5) < 0.05, f1(n.retrato().pn.tanque));
  // vazamento: via de trabalho aberta
  cmd(n, { cmd: 'montar', id: '1S1' }); cmd(n, { cmd: 'tubo', a: '0D:1', b: '1S1:1' }); cmd(n, { cmd: 'registro', v: true }); anda(n, 1);
  cmd(n, { cmd: 'botao', id: '1S1', v: true }); anda(n, 1);
  const r = n.retrato();
  confere('via 2 do 1S1 aberta com o botão apertado: vazamento apontado', r.pn.vazamentos.some((v) => v.via === '1S1:2') && r.diag.some((d) => /escapando/.test(d.msg)), JSON.stringify(r.pn.vazamentos));
  anda(n, 26); confere('com o vazamento o reservatório cai até 6,5 bar e o compressor volta para carga', n.retrato().pn.comp.estado === 'carga', n.retrato().pn.comp.estado + ' ' + f1(n.retrato().pn.tanque));
  cmd(n, { cmd: 'compressor', emerg: true }); anda(n, 0.1); confere('emergência do compressor: para', n.retrato().pn.comp.estado === 'parado');
}

console.log('\n== Cilindros e válvulas ==');
{
  const n = bancada('direto');
  cmd(n, { cmd: 'botao', id: '1S1', v: true }); anda(n, 1);
  confere('comando direto: 1S1 apertado, 3A avança os 50 mm', x(n, '3A') >= 0.0499, (x(n, '3A') * 1000).toFixed(1) + ' mm');
  cmd(n, { cmd: 'botao', id: '1S1', v: false }); anda(n, 1);
  confere('1S1 solto: a mola recua o 3A', x(n, '3A') <= 0.0005, (x(n, '3A') * 1000).toFixed(1) + ' mm');
  confere('missão "Comando direto" cumprida', n.retrato().feitas.includes('direto'));
}
{
  const n = bancada('selo_rele');
  toque(n, 'S1'); anda(n, 1.5);
  const T = n.retrato().tempos['1A'];
  confere('selo com relé: um toque em S1 avança o 1A e ele fica', x(n, '1A') >= 0.0999 && n.rele.K1.on, (x(n, '1A') * 1000).toFixed(1) + ' mm');
  confere('avanço sem estrangular leva entre 0,08 e 0,40 s', T.avanco > 0.08 && T.avanco < 0.4, T.avanco + ' s');
  confere('força teórica de avanço a 6 bar = 188 N (catálogo DSNU-20: 189 N)', Math.abs(6e5 * n.pneu.cil['1A'].Ap - 188.5) < 1, (6e5 * n.pneu.cil['1A'].Ap).toFixed(1));
  confere('força teórica de recuo a 6 bar = 158 N (catálogo: 158 N)', Math.abs(6e5 * n.pneu.cil['1A'].Ar - 158.3) < 1, (6e5 * n.pneu.cil['1A'].Ar).toFixed(1));
  toque(n, 'S2'); anda(n, 1.5);
  confere('toque em S2 (NF): K1 solta e o 1A recua', x(n, '1A') <= 0.0005 && !n.rele.K1.on);
  confere('missão "Selo com relé" cumprida', n.retrato().feitas.includes('selo'));
  // velocidade: 1V3 estrangula o escape da câmara dianteira (avanço)
  cmd(n, { cmd: 'fluxo', id: '1V3', v: 10 }); toque(n, 'S1'); anda(n, 6);
  const T2 = n.retrato().tempos['1A'];
  confere('1V3 em 10 %: avanço lento, acima de 1,5 s', T2.avanco > 1.5 && x(n, '1A') >= 0.0999, T2.avanco + ' s');
  toque(n, 'S2'); anda(n, 2);
  const T3 = n.retrato().tempos['1A'];
  confere('recuo continua rápido (1V2 em 100 %), abaixo de 0,6 s', T3.recuo > 0 && T3.recuo < 0.6, T3.recuo + ' s');
  confere('missão "Regular a velocidade" cumprida', n.retrato().feitas.includes('velocidade'));
  cmd(n, { cmd: 'fluxo', id: '1V3', v: 0 }); toque(n, 'S1'); anda(n, 3);
  confere('1V3 fechada (0 %): o cilindro não completa o avanço (ar preso na câmara dianteira)', x(n, '1A') < 0.09, (x(n, '1A') * 1000).toFixed(1) + ' mm');
}
{
  const n = bancada('biestavel');
  toque(n, 'S1'); anda(n, 1.5);
  confere('válvula de memória: pulso em 2M1 avança o 2A e ele fica sem sinal', x(n, '2A') >= 0.0999 && !n.r.energ['2M1'] && n.pneu.valv['2V1'].s === 1);
  toque(n, 'S2'); anda(n, 1.5);
  confere('pulso em 2M2 recua o 2A', x(n, '2A') <= 0.0005);
  confere('missão "Válvula de memória" cumprida', n.retrato().feitas.includes('memoria'));
}
{
  const n = bancada('selo_rele', { pReg: 2 });
  toque(n, 'S1'); anda(n, 1);
  confere('com 2 bar a 5/2 monoestável não comuta (piloto pede 2,5 bar) e o simulador avisa', x(n, '1A') < 0.001 && n.retrato().diag.some((d) => /servopilotada/.test(d.msg)));
  cmd(n, { cmd: 'manual', id: '1V1', v: true }); anda(n, 0.5);
  confere('acionamento manual também depende do piloto', x(n, '1A') < 0.001);
  cmd(n, { cmd: 'regulador', p: 6 }); anda(n, 1.5);
  confere('subindo para 6 bar o acionamento manual avança o cilindro', x(n, '1A') >= 0.0999);
}
{
  // lógica pneumática: OU, E, escape rápido, duplo piloto
  const n = new Nucleo({}); for (const id of ['1S1', '1S2', '0V1', '0V2', '4V1']) cmd(n, { cmd: 'montar', id });
  for (const [a, b] of [['0D:1', '1S1:1'], ['0D:2', '1S2:1'], ['1S1:2', '0V1:1'], ['1S2:2', '0V1:11'], ['0V1:2', '3A:A']]) cmd(n, { cmd: 'tubo', a, b });
  cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true }); anda(n, 1.5);
  cmd(n, { cmd: 'botao', id: '1S2', v: true }); anda(n, 1); const ou = x(n, '3A') >= 0.049; cmd(n, { cmd: 'botao', id: '1S2', v: false }); anda(n, 1);
  confere('elemento OU: um botão só já avança o 3A, e ele recua ao soltar', ou && x(n, '3A') < 0.001);
  cmd(n, { cmd: 'limpar', que: 'tubos' });
  for (const [a, b] of [['0D:1', '1S1:1'], ['0D:2', '1S2:1'], ['1S1:2', '0V2:1'], ['1S2:2', '0V2:11'], ['0V2:2', '3A:A']]) cmd(n, { cmd: 'tubo', a, b });
  anda(n, 0.5); cmd(n, { cmd: 'botao', id: '1S1', v: true }); anda(n, 1); const um = x(n, '3A');
  cmd(n, { cmd: 'botao', id: '1S2', v: true }); anda(n, 1);
  confere('elemento E: um botão não avança, os dois juntos avançam', um < 0.001 && x(n, '3A') >= 0.049, `${(um * 1000).toFixed(1)} / ${(x(n, '3A') * 1000).toFixed(1)} mm`);
  cmd(n, { cmd: 'botao', id: '1S1', v: false }); cmd(n, { cmd: 'botao', id: '1S2', v: false }); cmd(n, { cmd: 'limpar', que: 'tubos' });
  for (const [a, b] of [['0D:1', '4V1:1'], ['0D:2', '1S1:1'], ['0D:3', '1S2:1'], ['1S1:2', '4V1:14'], ['1S2:2', '4V1:12'], ['4V1:4', '2A:A'], ['4V1:2', '2A:B']]) cmd(n, { cmd: 'tubo', a, b });
  anda(n, 0.5); toque(n, '1S1', 0.3); anda(n, 1); const av = x(n, '2A'); toque(n, '1S2', 0.3); anda(n, 1);
  confere('5/2 duplo piloto: pulso em 14 avança e fica, pulso em 12 recua', av >= 0.0999 && x(n, '2A') < 0.001);
  const e = cmd.bind(null, n); let recusou = false; try { e({ cmd: 'tubo', a: '0D:1', b: '3A:A' }); } catch (err) { recusou = /um tubo só/.test(err.message); }
  confere('segunda mangueira na mesma conexão é recusada com explicação', recusou);
}

console.log('\n== Circuito elétrico ==');
{
  const n = new Nucleo({}); cmd(n, { cmd: 'fonte', v: true });
  for (const [a, b] of [['G1:+', 'K1:A1'], ['K1:A2', 'K2:A1'], ['K2:A2', 'G1:-']]) cmd(n, { cmd: 'fio', a, b });
  anda(n, 0.1); let r = n.retrato();
  confere('duas bobinas em série: 12 V no meio, nenhuma atua e o simulador avisa', r.el.niveis['K1:A2'] === 12 && !r.el.rele.K1 && !r.el.rele.K2 && r.diag.some((d) => /em série/.test(d.msg)));
  cmd(n, { cmd: 'limpar', que: 'fios' }); cmd(n, { cmd: 'fio', a: 'G1:+', b: 'K1:A1' }); anda(n, 0.1); r = n.retrato();
  confere('bobina só com +24 V: o borne A2 solto mede 24 V e o simulador pede o retorno', r.el.niveis['K1:A2'] === 24 && !r.el.rele.K1 && r.diag.some((d) => /só num borne/.test(d.msg)));
  cmd(n, { cmd: 'multimetro', modo: 'V', v: 'K1:A1', p: 'G1:-' }); anda(n, 0.01);
  confere('multímetro em Vcc entre K1:A1 e 0 V: 24 V', n.retrato().mm.valor === 24);
  cmd(n, { cmd: 'fio', a: 'K1:A2', b: 'G1:-' }); anda(n, 0.05);
  confere('fechando o retorno o relé liga em 10 ms', n.retrato().el.rele.K1);
  cmd(n, { cmd: 'fonte', v: false }); cmd(n, { cmd: 'multimetro', modo: 'ohm', v: 'K1:A1', p: 'K1:A2' }); anda(n, 0.05);
  confere('multímetro em Ω na bobina de K1 (fonte desligada): 480 Ω', n.retrato().mm.valor === 480);
  cmd(n, { cmd: 'multimetro', modo: 'ohm', v: 'S2:21', p: 'S2:22' }); const fechado = n.retrato().mm.bip; cmd(n, { cmd: 'botao', id: 'S2', v: true });
  confere('continuidade do contato NF de S2: apita solto e abre apertado', fechado && n.retrato().mm.texto === 'OL'); cmd(n, { cmd: 'botao', id: 'S2', v: false });
  cmd(n, { cmd: 'fonte', v: true }); cmd(n, { cmd: 'fio', a: 'G1:+', b: 'G1:-' }); anda(n, 0.05); r = n.retrato();
  confere('curto-circuito na fonte: desarma e avisa', r.el.curto && r.diag.some((d) => /Curto-circuito/.test(d.msg)) && !r.el.rele.K1);
}
{
  const n = new Nucleo({}); cmd(n, { cmd: 'fonte', v: true });
  for (const [a, b] of [['G1:-', '1B1:BN'], ['G1:+', '1B1:BU']]) cmd(n, { cmd: 'fio', a, b });
  anda(n, 0.05); confere('sensor com a alimentação invertida é apontado', n.retrato().diag.some((d) => /invertida/.test(d.msg)));
  cmd(n, { cmd: 'limpar', que: 'fios' });
  for (const [a, b] of [['G1:+', '1B1:BN'], ['G1:-', '1B1:BU'], ['1B1:BK', 'H1:X1'], ['H1:X2', 'G1:-'], ['G1:+', 'KT1:A1'], ['KT1:A2', 'G1:-'], ['G1:+', 'KT1:15'], ['KT1:18', 'H2:X1'], ['H2:X2', 'G1:-']]) cmd(n, { cmd: 'fio', a, b });
  anda(n, 0.1); let r = n.retrato();
  confere('sensor PNP 1B1 (cilindro recuado) acende o sinaleiro H1 direto', r.el.sens['1B1'].saida && r.el.energ.H1);
  confere('relé de tempo: antes de 2 s o contato 15-18 está aberto', !r.el.energ.H2); anda(n, 2);
  confere('depois de 2 s o contato 15-18 fecha e H2 acende', n.retrato().el.energ.H2);
}

console.log('\n== CLP ==');
{
  const n = bancada('clp_selo');
  confere('CLP alimentado e em RUN', n.retrato().clp.on && n.retrato().clp.run);
  confere('S2 é NF: com o botão solto a entrada %I0.1 fica em 1', n.retrato().clp.I[1] === true && n.retrato().clp.I[0] === false);
  confere('nomes das variáveis vêm da ligação (I0.0 = S1, Q0.0 = 1M1)', n.retrato().clp.mapa.I[0] === 'S1:14' && n.retrato().clp.mapa.Q[0] === '1M1:1', JSON.stringify(n.retrato().clp.mapa));
  toque(n, 'S1'); anda(n, 1.5);
  confere('selo no Ladder: toque em S1, %Q0.0 fica e o 1A avança', n.clp.Q[0] && x(n, '1A') >= 0.0999);
  toque(n, 'S2'); anda(n, 1.5);
  confere('toque em S2: %Q0.0 cai e o 1A recua', !n.clp.Q[0] && x(n, '1A') <= 0.0005);
  confere('missão "Primeiro programa no CLP" cumprida', n.retrato().feitas.includes('clp'));
  toque(n, 'S1'); anda(n, 1); cmd(n, { cmd: 'clp', run: false }); anda(n, 1);
  confere('CPU em STOP: saídas desligam e o cilindro recua (estado seguro)', x(n, '1A') <= 0.0005 && n.retrato().diag.some((d) => /STOP/.test(d.msg)));
  cmd(n, { cmd: 'clp', run: true }); cmd(n, { cmd: 'fio', a: 'G1:-', b: 'CLP:1M', tirar: true }); anda(n, 0.2);
  confere('sem o comum 1M as entradas não ligam e o simulador avisa', !n.retrato().clp.I[1] && n.retrato().diag.some((d) => /comum/.test(d.msg)));
}
{
  const n = bancada('clp_ciclo');
  toque(n, 'S1', 0.1); anda(n, 2);
  const T = n.retrato().tempos['1A'];
  confere('ciclo único: um toque, o 1A vai até 1B2 e volta sozinho', T.avanco > 0 && T.recuo > 0 && x(n, '1A') <= 0.0005, `avanço ${T.avanco} s, recuo ${T.recuo} s`);
  confere('missão "Ciclo único com sensores" cumprida', n.retrato().feitas.includes('ciclo'));
}

console.log('\n== Processo completo ==');
{
  const n = bancada('processo');
  cmd(n, { cmd: 'zerar' }); toque(n, 'S1'); const t0 = n.t;
  let tPrimeira = 0; for (let i = 0; i < 40 && n.proc.carimbadas < 3; i++) { anda(n, 0.5); if (!tPrimeira && n.proc.caixa >= 1) tPrimeira = n.t - t0; }
  const r = n.retrato();
  confere('três peças carimbadas na caixa', r.proc.carimbadas >= 3, `${r.proc.carimbadas} carimbadas, ${r.proc.caixa} na caixa em ${(n.t - t0).toFixed(1)} s`);
  confere('nenhuma batida e nenhuma peça derrubada', r.proc.batidas === 0 && r.proc.refugo === 0, n.proc.ultima);
  confere('primeira peça na caixa entre 1,5 e 5 s depois da partida', tPrimeira > 1.5 && tPrimeira < 5, tPrimeira.toFixed(2) + ' s');
  confere('missão "Processo completo" cumprida', r.feitas.includes('processo'));
  confere('nenhum alerta de ligação com o gabarito completo', r.diag.length === 0, r.diag.map((d) => d.msg).join(' | '));
  toque(n, 'S2'); anda(n, 6); const parado = n.proc.caixa; anda(n, 4);
  confere('S2 para no fim do ciclo: cilindros recuados e a contagem não anda mais', n.proc.caixa === parado && x(n, '1A') < 0.001 && x(n, '2A') < 0.001 && x(n, '3A') < 0.001);
  toque(n, 'S1'); for (let i = 0; i < 80 && n.proc.mag + (n.proc.frente ? 1 : 0) + (n.proc.est ? 1 : 0) > 0; i++) anda(n, 0.5);
  confere('o magazine de 8 peças esvazia e todas chegam na caixa', n.proc.caixa === 8 && n.proc.mag === 0, `caixa ${n.proc.caixa}`);
  cmd(n, { cmd: 'repor' }); confere('repor peças: magazine volta a 8', n.proc.mag === 8);
}
{
  // batida de propósito: carimbo abaixado na chegada da peça
  const n = bancada('processo'); cmd(n, { cmd: 'clp', run: false }); anda(n, 0.3);
  cmd(n, { cmd: 'manual', id: '3V1', v: true }); anda(n, 0.5); cmd(n, { cmd: 'manual', id: '1V1', v: true }); anda(n, 1);
  confere('carimbo abaixado quando a peça chega: batida registrada', n.proc.batidas >= 1 && n.retrato().diag.some((d) => /Batida/.test(d.msg)), n.proc.ultima);
}

console.log('\n== Armário de componentes ==');
{
  const n = new Nucleo({}); let r = n.retrato();
  const naPlaca = (q) => q.montados.filter((i) => !Nucleo.fixos().quadro.includes(i));
  confere('bancada nova começa limpa: na placa, só a estação de processo; no quadro, os módulos elétricos', naPlaca(r).join() === 'EST' && r.montados.length === 6);
  let recusa = n.comando({ cmd: 'tubo', a: '0D:1', b: '1V1:1' });
  confere('tubo em componente guardado é recusado com explicação', recusa.ok === false && /não está na bancada/.test(recusa.msg));
  cmd(n, { cmd: 'montar', id: '1V1', x: -0.3, z: -0.1 }); cmd(n, { cmd: 'tubo', a: '0D:1', b: '1V1:1' }); cmd(n, { cmd: 'fio', a: 'G1:+', b: '1M1:1' });
  confere('componente posto na bancada na posição escolhida aceita tubo e cabo', n.retrato().pos['1V1'][0] === -0.3 && n.tubos.length === 1 && n.fios.length === 1);
  cmd(n, { cmd: 'mover', id: '1V1', x: 0.05, z: 0.1, r: 1 }); cmd(n, { cmd: 'forma', k: '0D:1|1V1:1', d: [0.02, 0.05, 0, 0, 0.03, 0.01] });
  r = n.retrato(); confere('mover, girar e moldar o tubo ficam guardados', r.pos['1V1'].join() === '0.05,0.1,1' && r.formas['0D:1|1V1:1'][1] === 0.05);
  const m = cmd(n, { cmd: 'retirar', id: '1V1' }); r = n.retrato();
  confere('retirar leva junto os tubos e os cabos do componente (inclusive do solenoide)', !r.montados.includes('1V1') && r.tubos.length === 0 && r.fios.length === 0 && Object.keys(r.formas).length === 0, m.msg);
  cmd(n, { cmd: 'gabarito', id: 'selo_rele' }); r = n.retrato();
  confere('gabarito põe na bancada só o que a montagem usa', naPlaca(r).sort().join() === ['1V1', '1V2', '1V3', 'EST'].join(), r.montados.join());
  cmd(n, { cmd: 'retirar', id: 'REL' }); confere('retirar o módulo de relés leva os cabos de K1', !n.fios.some((f) => /^K1:/.test(f[0]) || /^K1:/.test(f[1])) && n.comando({ cmd: 'fio', a: 'G1:+', b: 'K1:A1' }).ok === false);
  cmd(n, { cmd: 'montar', id: 'REL' }); cmd(n, { cmd: 'mover', id: 'REL', x: 0.3, z: 1.44 }); confere('módulo do quadro volta e muda de lugar', n.retrato().pos.REL.join() === '0.3,1.44,0');
  cmd(n, { cmd: 'retirar', id: 'EST' }); anda(n, 0.5);
  confere('sem a estação o processo fica parado e os sensores saem da ligação', !n.montados.has('EST') && n.tubos.every((t) => !/^1A/.test(t[0]) && !/^1A/.test(t[1])));
  cmd(n, { cmd: 'guardar' }); confere('guardar tudo: placa vazia, quadro elétrico no lugar', naPlaca(n.retrato()).length === 0 && n.tubos.length === 0 && n.montados.has('CLP'));
}

{ const n = new Nucleo({ salvos: { tubos: [['0D:1', '1S1:1'], ['1S1:2', '3A:A']], fios: [['G1:+', '1M1:1']] } });
  confere('montagem gravada pela 1.0.0 (sem armário) abre com as peças usadas na bancada', n.montados.has('1S1') && n.montados.has('1V1') && n.tubos.length === 2 && n.fios.length === 1); }

console.log('\n== Componentes sem limite (unidades a mais) ==');
{
  const n = new Nucleo({}), R = () => n.retrato(), k0 = n.kitRev;
  let r = n.comando({ cmd: 'montar', tipo: 'v52_sol' }); confere('pôr uma 5/2 de simples solenoide usa primeiro a do kit (1V1)', r.ok && r.id === '1V1' && n.kitRev === k0);
  r = n.comando({ cmd: 'montar', tipo: 'v52_sol' }); confere('a segunda 5/2 igual nasce como 5V1, com o solenoide 5M1', r.ok && r.id === '5V1' && n.kit.EL_ID['5M1'].valvula === '5V1' && n.kitRev > k0, JSON.stringify(r));
  r = n.comando({ cmd: 'montar', tipo: 'cil_da' }); confere('cilindro avulso nasce como 4A, com os sensores 4B1 e 4B2', r.id === '4A' && n.kit.dono('4B2') === '4A' && R().el.sens['4B1'].ativo === true);
  r = n.comando({ cmd: 'montar', tipo: 'BOT' }); confere('segundo módulo de botoeiras: S4 a S7', r.id === 'BOT-4' && n.kit.EL_ID.S5.tipo === 'botao' && n.kit.EL_ID.S4.tipo === 'emergencia');
  r = n.comando({ cmd: 'montar', tipo: 'REL' }); confere('segundo módulo de relés: K4 a K6', r.id === 'REL-4' && !!n.kit.EL_ID.K6);
  confere('estação de processo e CLP são únicos', n.comando({ cmd: 'montar', tipo: 'EST' }).ok === false && n.comando({ cmd: 'montar', tipo: 'CLP' }).ok === false);
  for (const [a, b] of [['0D:2', '5V1:1'], ['5V1:4', '4A:A'], ['5V1:2', '4A:B']]) cmd(n, { cmd: 'tubo', a, b });
  for (const [a, b] of [['G1:+', 'S5:13'], ['S5:14', 'K4:A1'], ['K4:A2', 'G1:-'], ['G1:+', 'K4:13'], ['K4:14', '5M1:1'], ['5M1:2', 'G1:-'], ['G1:+', '4B2:BN'], ['4B2:BU', 'G1:-'], ['4B2:BK', 'H1:X1'], ['H1:X2', 'G1:-']]) cmd(n, { cmd: 'fio', a, b });
  cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true }); cmd(n, { cmd: 'fonte', v: true }); anda(n, 2);
  cmd(n, { cmd: 'botao', id: 'S5', v: true }); anda(n, 1.5); r = R();
  confere('S5 liga K4, K4 energiza 5M1, a 5V1 comuta e o 4A avança até o fim', r.el.rele.K4 && r.el.energ['5M1'] && r.pn.valv['5V1'] > 0.9 && r.pn.cil['4A'].x >= 0.099, `K4 ${r.el.rele.K4} x ${r.pn.cil['4A'].x}`);
  confere('o sensor 4B2 do cilindro novo acende o sinaleiro H1', r.el.sens['4B2'].saida && r.el.energ.H1);
  cmd(n, { cmd: 'botao', id: 'S5', v: false }); anda(n, 1.5); confere('soltou S5: a mola da 5V1 recua o 4A', R().pn.cil['4A'].x <= 0.001);
  const g = JSON.parse(JSON.stringify(n.paraGravar())), n2 = new Nucleo({ salvos: g });
  confere('a montagem com unidades a mais é guardada e reabre igual', n2.tubos.length === 3 && n2.fios.length === 10 && n2.montados.has('5V1') && n2.kit.EL_ID.K4 && n2.extras['BOT-4'] === 'BOT');
  cmd(n, { cmd: 'dmover', id: '5V1', x: 900, y: 300 }); confere('posição do símbolo no diagrama fica guardada', R().dpos['5V1'].join() === '900,300');
  const m = cmd(n, { cmd: 'retirar', id: '5V1' }); r = R();
  confere('retirar a 5V1: ela e o 5M1 deixam de existir, tubos e cabos saem junto', !n.kit.PN_ID['5V1'] && !n.kit.EL_ID['5M1'] && r.tubos.length === 0 && r.fios.length === 8 && !('5V1' in r.pn.valv) && !r.dpos['5V1'], m.msg);
  anda(n, 0.2); r = n.comando({ cmd: 'montar', tipo: 'v52_sol' }); confere('a identificação 5V1 fica livre para a próxima', r.id === '5V1');
  { const a = n.comando({ cmd: 'montar', tipo: 'rele1' }), b = n.comando({ cmd: 'montar', tipo: 'botao_v' }), c = n.comando({ cmd: 'montar', tipo: 'lamp_r' }), d = n.comando({ cmd: 'montar', tipo: 'REL' });
    confere('peças avulsas pegam o próximo número livre (K7, S8, H5) e o módulo seguinte pula os ocupados (K8 a K10)', a.id === 'K7' && b.id === 'S8' && c.id === 'H5' && d.id === 'REL-8' && !!n.kit.EL_ID.K10, [a.id, b.id, c.id, d.id].join());
    for (const [x, y] of [['G1:+', 'S8:13'], ['S8:14', 'K7:A1'], ['K7:A2', 'G1:-'], ['G1:+', 'K7:13'], ['K7:14', 'H5:X1'], ['H5:X2', 'G1:-']]) cmd(n, { cmd: 'fio', a: x, b: y });
    cmd(n, { cmd: 'botao', id: 'S8', v: true }); anda(n, 0.1); confere('botão avulso S8 liga o relé avulso K7, que acende o sinaleiro avulso H5', R().el.rele.K7 && R().el.energ.H5); cmd(n, { cmd: 'botao', id: 'S8', v: false });
    cmd(n, { cmd: 'dmover', id: 'e:K7:b', x: 40, y: -20 }); confere('posição livre de um grupo do diagrama elétrico fica guardada', R().dpos['e:K7:b'].join() === '40,-20');
    cmd(n, { cmd: 'retirar', id: 'K7' }); confere('retirar o relé avulso leva os cabos e a posição do símbolo', !n.kit.EL_ID.K7 && !R().dpos['e:K7:b'] && !n.fios.some((f) => /^K7:/.test(f[0]) || /^K7:/.test(f[1]))); }
  cmd(n, { cmd: 'montar', tipo: 'KT' }); cmd(n, { cmd: 'tempo', id: 'KT2', v: 3.5 }); cmd(n, { cmd: 'montar', tipo: 'pressostato' }); cmd(n, { cmd: 'montar', tipo: 'pressostato' }); cmd(n, { cmd: 'pressostato', id: 'B4', v: 2 });
  r = R(); confere('ajuste próprio no relé de tempo KT2 e no pressostato B4', r.el.kts.KT2.ajuste === 3.5 && r.pn.pressos.B4.ajuste === 2 && r.pn.pressos.B3.ajuste === 4);
  for (let i = 0; i < 6; i++) n.comando({ cmd: 'montar', tipo: 'fluxo' }); confere('reguladoras a mais seguem a sequência 3V2, 3V3, 4V2...', ['3V2', '3V3'].every((i) => n.montados.has(i)) && Object.keys(n.extras).filter((i) => n.extras[i] === 'fluxo').length === 2, Object.keys(n.extras).join());
  cmd(n, { cmd: 'montar', tipo: 'distribuidor' }); cmd(n, { cmd: 'montar', tipo: 'manometro' }); cmd(n, { cmd: 'tubo', a: '0D:3', b: '0D2:1' }); cmd(n, { cmd: 'tubo', a: '0D2:5', b: '0P1:1' }); anda(n, 1);
  confere('segundo bloco distribuidor alimentado por tubo leva a pressão adiante', Math.abs(R().pn.vias['0P1:1'] - 6) < 0.2, String(R().pn.vias['0P1:1']));
  cmd(n, { cmd: 'gabarito', id: 'direto' }); r = R(); anda(n, 0.3);
  confere('gabarito volta ao kit de fábrica: as unidades a mais saem', Object.keys(r.extras).length === 0 && !n.kit.EL_ID.K4 && r.montados.includes('1S1'));
}

{ const n = new Nucleo({}); cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true }); cmd(n, { cmd: 'montar', tipo: 'v52_sol' }); cmd(n, { cmd: 'tubo', a: '0D:1', b: '1V1:1' }); anda(n, 1);
  const foto = JSON.parse(JSON.stringify(n.paraGravar())); cmd(n, { cmd: 'montar', tipo: 'rele1' }); cmd(n, { cmd: 'retirar', id: '1V1' }); cmd(n, { cmd: 'montar', tipo: 'cil_da' });
  cmd(n, { cmd: 'restaurar', g: foto }); const r = n.retrato();
  confere('desfazer volta peças, tubos e cabos da foto e mantém o ar ligado', r.montados.includes('1V1') && !r.extras.K4 && !r.extras['4A'] && r.tubos.length === 1 && r.pn.registro === true && r.pn.comp.ligado === true, JSON.stringify([r.montados, r.extras, r.pn.rede])); }

{ const n = new Nucleo({}); cmd(n, { cmd: 'montar', tipo: 'rele1' }); cmd(n, { cmd: 'fio', a: 'G1:+', b: 'K4:A1' }); const antes = JSON.stringify(n.clp.prog), foto = JSON.parse(JSON.stringify(n.paraGravar()));
  cmd(n, { cmd: 'gabarito', id: n.fixos().gabaritos.find((g) => g.clp).id }); const mudou = JSON.stringify(n.clp.prog) !== antes && !n.retrato().extras.K4;
  cmd(n, { cmd: 'restaurar', g: foto, prog: true }); const r = n.retrato();
  confere('desfazer um gabarito traz de volta as peças a mais, os cabos e o programa Ladder de antes', mudou && r.extras.K4 === 'rele1' && r.fios.length === 1 && JSON.stringify(n.clp.prog) === antes, JSON.stringify([mudou, r.extras, r.fios.length]));
  cmd(n, { cmd: 'restaurar', g: { extras: { ZZ: 'nao_existe', K9: 'CLP' }, tubos: [['X:1', 'Y:2']], fios: [['G1:+', 'NADA:1']], pos: { '1V1': ['a', 2] } } }); const q = n.retrato();
  confere('foto estragada no desfazer não quebra: tipos, tubos e cabos inválidos são descartados', Object.keys(q.extras).length === 0 && q.tubos.length === 0 && q.fios.length === 0 && Array.isArray(q.pos['1V1']) && q.pos['1V1'].every(Number.isFinite), JSON.stringify([q.extras, q.tubos, q.fios, q.pos['1V1']])); }

{ const n = new Nucleo({}); cmd(n, { cmd: 'montar', tipo: 'rele1' }); cmd(n, { cmd: 'montar', tipo: 'cil_da' }); cmd(n, { cmd: 'fio', a: 'G1:+', b: 'K1:A1' }); cmd(n, { cmd: 'guardar', tudo: true }); const r = n.retrato(), f = n.fixos();
  confere('folha em branco tira a placa e também o comando elétrico; ficam a alimentação de ar e a fonte', r.montados.length === 0 && Object.keys(r.extras).length === 0 && r.fios.length === 0 && r.tubos.length === 0 && f.el.some((c) => c.id === 'G1') && cmd(n, { cmd: 'fonte', v: true }).ok !== false, JSON.stringify([r.montados, r.extras, r.fios]));
  const b = cmd(n, { cmd: 'montar', tipo: 'botao_v' }), l = cmd(n, { cmd: 'montar', tipo: 'lamp_v' }); cmd(n, { cmd: 'fio', a: 'G1:+', b: `${b.id}:13` }); cmd(n, { cmd: 'fio', a: `${b.id}:14`, b: `${l.id}:X1` }); cmd(n, { cmd: 'fio', a: `${l.id}:X2`, b: 'G1:-' }); cmd(n, { cmd: 'fonte', v: true }); cmd(n, { cmd: 'botao', id: b.id, v: true }); anda(n, 0.2);
  confere('na folha em branco, um botão e um sinaleiro avulsos fazem um circuito que funciona', n.retrato().el.energ[l.id] === true, JSON.stringify([b.id, l.id, n.retrato().el.energ])); }

{ const n = new Nucleo({}); const s = cmd(n, { cmd: 'montar', tipo: 'silenciador' }); cmd(n, { cmd: 'montar', id: '1S1' }); cmd(n, { cmd: 'compressor', v: true }); cmd(n, { cmd: 'registro', v: true });
  for (const [a, b] of [['0D:1', '1S1:1'], ['1S1:2', '3A:A'], ['1S1:3', `${s.id}:1`]]) cmd(n, { cmd: 'tubo', a, b }); anda(n, 4); cmd(n, { cmd: 'botao', id: '1S1', v: true }); anda(n, 1.5); const av = n.retrato().pn.cil['3A'].x; cmd(n, { cmd: 'botao', id: '1S1', v: false }); anda(n, 0.05); const esc = n.retrato().pn.escapes[s.id] || 0; anda(n, 2); const r = n.retrato();
  confere('silenciador avulso (SL1) no escape da válvula: o cilindro recua pelo silenciador, o ar conta como escape e não como vazamento', s.id === 'SL1' && av > 0.045 && r.pn.cil['3A'].x < 0.003 && esc > 0 && r.pn.vazamentos.length === 0, JSON.stringify([s.id, av, r.pn.cil['3A'].x, esc, r.pn.vazamentos])); }

{ const n = new Nucleo({}); cmd(n, { cmd: 'fio', a: 'K1:A1', b: 'G1:+', cor: 'verde' }); cmd(n, { cmd: 'fio', a: 'K1:A2', b: 'G1:-' }); const k1 = n.retrato().fios.map((f) => f.join('|')), c1 = Object.assign({}, n.retrato().cores);
  cmd(n, { cmd: 'cor', a: 'G1:-', b: 'K1:A2', cor: 'amarelo' }); const c2 = Object.assign({}, n.retrato().cores), foto = JSON.parse(JSON.stringify(n.paraGravar())); cmd(n, { cmd: 'cor', a: 'K1:A2', b: 'G1:-', cor: null }); const c3 = Object.assign({}, n.retrato().cores);
  cmd(n, { cmd: 'fio', a: 'K1:A1', b: 'G1:+', tirar: true }); const c4 = Object.assign({}, n.retrato().cores); cmd(n, { cmd: 'restaurar', g: foto }); const c5 = n.retrato().cores, n2 = new Nucleo({ salvos: Object.assign(foto, { cores: Object.assign({}, foto.cores, { 'X|Y': 'verde', [k1[0]]: 'rosa-choque' }) }) });
  confere('cor do cabo: escolhida ao ligar, trocada depois, volta para a automática, some com o cabo, volta no desfazer e é conferida ao abrir', c1[k1[0]] === 'verde' && Object.keys(c1).length === 1 && c2[k1[1]] === 'amarelo' && !(k1[1] in c3) && Object.keys(c4).length === 0 && c5[k1[0]] === 'verde' && c5[k1[1]] === 'amarelo' && Object.keys(n2.retrato().cores).join() === k1[1] && n.comando({ cmd: 'cor', a: 'K2:A1', b: 'G1:+', cor: 'azul' }).ok === false, JSON.stringify([k1, c1, c2, c3, c4, c5, n2.retrato().cores])); }

{ const n = new Nucleo({}); const k = cmd(n, { cmd: 'montar', tipo: 'contator' }).id, c = n.fixos().el.find((q) => q.id === k);
  for (const [a, b] of [['G1:+', 'S1:13'], ['S1:14', `${k}:A1`], [`${k}:A2`, 'G1:-'], ['G1:+', `${k}:53`], [`${k}:54`, 'H1:X1'], ['H1:X2', 'G1:-'], ['G1:+', `${k}:61`], [`${k}:62`, 'H2:X1'], ['H2:X2', 'G1:-'], ['G1:+', `${k}:1`], [`${k}:2`, 'H3:X1'], ['H3:X2', 'G1:-']]) cmd(n, { cmd: 'fio', a, b });
  cmd(n, { cmd: 'fonte', v: true }); anda(n, 0.3); const e0 = Object.assign({}, n.retrato().el.energ); cmd(n, { cmd: 'botao', id: 'S1', v: true }); anda(n, 0.3); const e1 = Object.assign({}, n.retrato().el.energ), on = n.retrato().el.rele[k]; cmd(n, { cmd: 'botao', id: 'S1', v: false }); anda(n, 0.3); const e2 = n.retrato().el.energ;
  confere('contator WEG CWB9 com BFB-22: 20 bornes com a numeração do catálogo; bobina fecha os polos de força e os NA (53-54) e abre os NF (61-62)', k === 'K4' && c.bornes.join() === 'A1,A2,1,2,3,4,5,6,13,14,21,22,53,54,61,62,71,72,83,84' && c.ohm === 99 && !e0.H1 && e0.H2 && !e0.H3 && on && e1.H1 && !e1.H2 && e1.H3 && !e2.H1 && e2.H2, JSON.stringify([k, c.bornes, e0, e1, e2])); }

console.log('\n== Gabaritos e gravação ==');
for (const g of GABARITOS) {
  const n = bancada(g.id); anda(n, 0.5); const d = n.retrato().diag.filter((q) => q.nivel === 'erro');
  confere(`gabarito "${g.nome}" monta sem erro de ligação`, d.length === 0, d.map((q) => q.msg).join(' | '));
}
{
  let salvo = null; const n = new Nucleo({ aoGravar: (o) => { salvo = JSON.parse(JSON.stringify(o)); } });
  cmd(n, { cmd: 'gabarito', id: 'processo' }); cmd(n, { cmd: 'fluxo', id: '2V2', v: 35 }); cmd(n, { cmd: 'regulador', p: 5.5 });
  const m = new Nucleo({ salvos: salvo }); const r = m.retrato();
  confere('o que o aluno montou volta ao reabrir (tubos, cabos, programa, ajustes)', r.tubos.length === 12 && r.fios.length === n.fios.length && m.clp.prog.length === n.clp.prog.length && r.pn.fluxo['2V2'] === 35 && r.pn.pReg === 5.5, `${r.tubos.length} tubos, ${r.fios.length} cabos, ${m.clp.prog.length} networks`);
  confere('ao reabrir, fonte desligada e ar fechado (como chegar na bancada)', !r.el.fonte && !r.pn.registro);
}

console.log(`\n${total} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
