/* Testes automáticos: monta o gabarito de cada exercício nas duas redes e roda a verificação. */
const path = require('path');
['kit', 'engine', 'checker', 'exercises'].forEach(f => require(path.join(__dirname, '..', 'public', 'js', f + '.js')));
const K = globalThis.KIT, { Engine } = globalThis.SimEngine, U = globalThis.EX_UTIL;
let falhas = 0;
for (const rede of ['380/220', '220/127']) {
  console.log(`\n=== Rede ${rede} ===`);
  for (const ex of globalThis.EXERCICIOS) {
    if (!ex.diagrama) continue;
    const e = new Engine(K, { rede });
    U.diagramaPara(ex, rede).links.forEach(l => e.addWire(l.a.split('@')[0], l.b.split('@')[0], /PE/.test(l.a + l.b) ? 'verde' : /FONTE\.N/.test(l.a + l.b) ? 'azul' : 'preto'));
    e.setTrim('current', +U.mcIdeal(rede).toFixed(2));
    if (ex.id === 'ex06') { e.setTrim('accel', 10); e.setTrim('pedestal', 0.40); e.setTrim('decel', 5); }
    const rep = globalThis.Checker.checkAll(ex, e);
    console.log(`${rep.ok ? 'OK ' : 'ERR'} ${ex.id} — ${ex.titulo} (${rep.tests.length} teste(s))`);
    if (!rep.ok) { falhas++; rep.static.items.filter(i => !i.ok).forEach(i => console.log('   ', i.label, '-', i.msg)); rep.tests.filter(t => !t.ok).forEach(t => t.log.filter(l => !l.ok).forEach(l => console.log('   ', t.nome, ':', l.msg))); }
  }
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os exercícios passaram nas duas redes.');
process.exit(falhas ? 1 : 0);
