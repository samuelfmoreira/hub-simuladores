'use strict';
// Teste do "S7-1200 virtual · Ladder": circuito, laços 4–20 mA, CLP e programas prontos. Uso: node tools/teste-clpv.js   (só Node)
const path = require('path'), raiz = process.argv[2] || path.join(__dirname, '..', 'src');
const { ClpVirtual } = require(path.join(raiz, 'clpv')), { Clp, validar, maParaPalavra, palavraParaMa } = require(path.join(raiz, 'clpv', 'clp')), def = require(process.argv[3] || path.join(raiz, 'clpv-def.js'));
let n = 0, f = 0; const ok = (c, t) => { n++; if (!c) f++; console.log((c ? '  ok   ' : '  FALHA ') + t); }, perto = (a, b, t) => Math.abs(a - b) <= t;
const tx = def.dispositivos.filter((d) => d.tipo === 'tx'), rx = def.dispositivos.filter((d) => d.tipo === 'rx'), T1 = tx[0].id, novo = () => new ClpVirtual(def), anda = (c, s, campo) => { for (let i = 0; i < s / 0.02; i++) c.passo(0.02, campo); };
const semErro = (g) => { try { g(); return ''; } catch (e) { return e.message; } };
console.log(def.titulo);
ok(maParaPalavra(4) === 0 && maParaPalavra(20) === 27648 && maParaPalavra(12) === 13824, 'cartão: 4, 12 e 20 mA = 0, 13824 e 27648');
ok(maParaPalavra(0) === 32767 && maParaPalavra(23) === 32767 && maParaPalavra(2) < 0, 'cartão: fio partido e estouro = 32767; 2 mA = negativo');
ok(perto(palavraParaMa(13824), 12, 1e-9) && palavraParaMa(0) === 4, 'saída: 13824 = 12 mA e 0 = 4 mA');
let c = novo(); anda(c, 0.1, { tx: { [T1]: 12 }, contatos: {} });
ok(c.clp.on && c.r.smOn, 'de fábrica a CPU e o SM 1234 já têm 24 V'); ok(c.clp.n.IW96 === 32767 && c.diag[T1].nivel === 'solto', `${T1} sem fio: %IW96 = 32767`);
const fio = (a, b) => c.comando({ c: 'fio', a, b }), tira = (a, b) => c.comando({ c: 'tirar', a, b });
fio('ps:+', `${T1}:+`); ok(c.diag[T1].nivel === 'falta', 'só o +24 V: diagnóstico diz o que falta'); fio(`${T1}:-`, 'sm:AI0+'); ok(/0 V/.test(c.diag[T1].txt), 'falta fechar o laço no 0 V');
fio('sm:AI0-', 'ps:-'); anda(c, 0.1, { tx: { [T1]: 12 } }); ok(c.diag[T1].nivel === 'ok' && c.clp.n.IW96 === 13824, 'laço completo: 12 mA = 13824 em %IW96');
ok(perto(c.r.niveis['sm:AI0+'], 3.36, 0.01) && c.r.niveis['sm:AI0-'] === 0, 'multímetro: 12 mA em 280 ohms = 3,36 V entre AI 0+ e AI 0−');
tira('ps:+', `${T1}:+`); tira(`${T1}:-`, 'sm:AI0+'); fio('ps:+', `${T1}:-`); fio(`${T1}:+`, 'sm:AI0+'); anda(c, 0.1, { tx: { [T1]: 12 } }); ok(c.clp.n.IW96 === 32767 && c.diag[T1].nivel === 'erro', 'polaridade trocada: 0 mA e diagnóstico de erro');
fio('ps:+', 'ps:-'); anda(c, 0.1, {}); ok(c.r.curto && !c.clp.on && c.r.avisos.length > 0, 'curto na fonte: a CPU apaga e avisa'); tira('ps:+', 'ps:-');
c = novo(); c.comando({ c: 'gabarito' }); anda(c, 0.1, {}); const ruins = def.dispositivos.filter((d) => !d.reserva && c.diag[d.id].nivel !== 'ok').map((d) => d.id + ': ' + c.diag[d.id].txt); ok(!ruins.length, 'ligação do gabarito: todos os dispositivos certos ' + ruins.join(' | '));
for (const d of def.dispositivos) if (!d.reserva) { const g = novo(); g.comando({ c: 'gabarito', id: d.id }); if (g.diag[d.id].nivel !== 'ok') ok(false, `gabarito só do ${d.id}: ${g.diag[d.id].txt}`); } ok(true, 'gabarito de cada dispositivo sozinho conferido');
if (rx.length) { c.comando({ c: 'programa', prog: [{ com: '', itens: [], out: { t: 'move', in: 13824, out: 'QW96' } }] }); anda(c, 0.1, {}); ok(perto(c.saidas.rx[rx[0].id], 12, 0.001), `%QW96 = 13824 manda 12 mA ao ${rx[0].id}`);
  c.comando({ c: 'run', v: false }); anda(c, 0.1, {}); ok(perto(c.saidas.rx[rx[0].id], 4, 0.001), 'CPU em STOP: saída volta a 4 mA'); c.comando({ c: 'run', v: true }); c.comando({ c: 'fonte', v: false }); anda(c, 0.1, {}); ok(c.saidas.rx[rx[0].id] === 0 && !c.saidas.on, 'sem 24 V: 0 mA'); c.comando({ c: 'fonte', v: true });
  const id = rx[0].id; c.comando({ c: 'tirar', a: 'sm:AQ0', b: `${id}:+` }); c.comando({ c: 'tirar', a: `${id}:-`, b: 'sm:AQ0M' }); c.comando({ c: 'fio', a: 'sm:AQ0', b: `${id}:-` }); c.comando({ c: 'fio', a: `${id}:+`, b: 'sm:AQ0M' }); anda(c, 0.1, {}); ok(c.saidas.rx[id] < 0 && c.diag[id].nivel === 'erro', 'posicionador invertido: corrente entra ao contrário e o diagnóstico acusa'); }
// saída digital e contatos
const carga = def.dispositivos.find((d) => d.tipo === 'carga'); c = novo(); c.comando({ c: 'gabarito' }); c.comando({ c: 'programa', prog: [{ com: '', itens: [], out: { t: 'bobina', e: `Q0.${c.diag[carga.id].q}` } }] }); anda(c, 0.1, {}); ok(c.saidas.cargas[carga.id], `saída da CPU aciona o ${carga.id}`);
for (const d of def.dispositivos.filter((x) => x.tipo === 'contato')) { c = novo(); c.comando({ c: 'gabarito' }); anda(c, 0.1, { contatos: {} }); const i = c.diag[d.id].i, rep = c.r.di[i]; if (d.painel && !d.externo) c.comando({ c: 'botao', id: d.id, v: true }); anda(c, 0.04, { contatos: { [d.id]: true } }); if (rep !== !!d.nf || c.r.di[i] !== !d.nf) ok(false, `contato ${d.id}`); } ok(true, 'contatos: NA fecha e NF abre quando atuado');
// blocos
const roda = (prog, ini, s, campo) => { const x = new Clp(prog, ini); for (let i = 0; i < s / 0.02; i++) x.passo(0.02, true, campo || [], [4, 4, 4, 4]); return x; }, N = (itens, out) => ({ com: '', itens, out });
let x = roda([N([], { t: 'norm', in: 6912, min: 0, max: 27648, out: 'MD20' }), N([], { t: 'scale', in: 'MD20', min: 0, max: 8, out: 'MD24' })], {}, 0.1); ok(perto(x.n.MD24, 2, 1e-5), 'NORM_X e SCALE_X: 6912 na faixa 0 a 8 = 2,0');
x = roda([N([{ t: 'na', e: 'I0.0' }], { t: 'tof', e: 'T1', pt: 0.5 })], {}, 0.2, [true]); for (let i = 0; i < 20; i++) x.passo(0.02, true, [false], [4, 4, 4, 4]); const q1 = x.T.T1.q; for (let i = 0; i < 10; i++) x.passo(0.02, true, [false], [4, 4, 4, 4]); ok(q1 && !x.T.T1.q, 'TOF: segura 0,5 s e desliga');
x = roda([N([], { t: 'mat', op: '/', a: 10, b: 0, out: 'MD20' })], { MD20: 7 }, 0.1); ok(x.n.MD20 === 7, 'divisão por zero não estraga a variável');
ok(/endereço/.test(semErro(() => validar([N([], { t: 'move', in: 'XX', out: 'MD20' })]))) && semErro(() => validar([N([{ t: 'na', e: 'I0.9' }], { t: 'bobina', e: 'Q0.0' })])), 'endereço errado é recusado');
for (const e of def.exemplos) { c = novo(); const m = semErro(() => c.comando({ c: 'exemplo', id: e.id })); if (m || c.clp.avisos.length) ok(false, `${e.nome}: ${m || c.clp.avisos.join('; ')}`); } ok(true, `${def.exemplos.length} programas prontos aceitos, sem endereço repetido`);
// guardar e voltar
c = novo(); c.comando({ c: 'gabarito' }); c.comando({ c: 'exemplo', id: def.exemplos[1].id }); const d2 = new ClpVirtual(def, JSON.parse(JSON.stringify(c.guardar()))); ok(d2.fios.length === c.fios.length && d2.clp.prog.length === c.clp.prog.length, 'ligação e programa voltam depois de guardar');
ok(new ClpVirtual(def, { fios: 'lixo', prog: 3 }).clp.prog.length === 0, 'dado guardado inválido não derruba');
console.log(`${n} verificações, ${f} falha(s)`); process.exit(f ? 1 : 0);
