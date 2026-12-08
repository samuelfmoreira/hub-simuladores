// Confere que cada missão da tela pode ser cumprida: roda o núcleo como um aluno faria e avalia os "check" de missoes.js.
// Uso: node tools/teste-missoes.mjs   (a última linha precisa dizer "0 falha(s)")
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
// missoes.js é um módulo da tela: carregado como texto para funcionar em qualquer versão do Node a partir da 18
const { MISSOES } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../public/js/missoes.js', import.meta.url), 'utf8')));
const { Nucleo } = require('../src/nucleo');
const { SENSORES, PECAS } = require('../src/catalogo');
const SENS = Object.fromEntries(SENSORES.map((s) => [s.id, s])), PECA = Object.fromEntries(PECAS.map((p) => [p.id, p]));

let n = new Nucleo({}); const feitas = {}, mem = {};
function avalia() { const S = n.retrato(); for (const m of MISSOES) if (!feitas[m.id]) { mem[m.id] = mem[m.id] || {}; if (m.check(S, mem[m.id], { SENS, PECA })) feitas[m.id] = Math.round(n.t * 10) / 10; } }
function roda(seg) { for (let t = 0; t < seg - 1e-9; t += 0.002) { n.passo(0.002); if (Math.round(t * 1000) % 50 === 0) avalia(); } avalia(); }
const cmd = (c) => { const r = n.comando(c); if (r.ok === false) throw new Error(`${JSON.stringify(c)} -> ${r.msg}`); roda(0.1); return r; };
const aperta = (b, seg = 0.3) => { cmd({ cmd: 'botao', b, v: true }); roda(seg); cmd({ cmd: 'botao', b, v: false }); roda(0.3); };

// 1 a 3: energizar, alimentar um sensor, levar o sinal ao CLP
cmd({ cmd: 'fonte', ligada: true });
cmd({ cmd: 'instalar', est: 1, id: 'omron-e3z-d81' }); cmd({ cmd: 'fio', a: 's1:bn', b: 'ps:+' }); cmd({ cmd: 'fio', a: 's1:bu', b: 'ps:-' });
cmd({ cmd: 'fio', a: 's1:bk', b: 'clp:I2' }); cmd({ cmd: 'pecaTeste', est: 1, mat: 'branco' }); roda(0.3);
// 4: NPN no SM 1221 com o comum no +24 V
cmd({ cmd: 'instalar', est: 2, id: 'omron-e3z-d61' }); cmd({ cmd: 'fio', a: 's2:bn', b: 'ps:+' }); cmd({ cmd: 'fio', a: 's2:bu', b: 'ps:-' }); cmd({ cmd: 'fio', a: 's2:bk', b: 'sm:I0' }); cmd({ cmd: 'fio', a: 'sm:1M', b: 'ps:+' });
cmd({ cmd: 'pecaTeste', est: 2, mat: 'branco' }); roda(0.3);
// 5: peça preta sem enxergar o fundo, com supressão de fundo e Teach
cmd({ cmd: 'instalar', est: 3, id: 'sick-wtb16p' }); cmd({ cmd: 'gabarito', est: 3 }); cmd({ cmd: 'pecaTeste', est: 3, mat: 'preto' }); cmd({ cmd: 'teach', est: 3 }); roda(0.3); cmd({ cmd: 'tirarPecaDe', est: 3 }); roda(0.3);
// 6: barreira
cmd({ cmd: 'instalar', est: 4, id: 'keyence-pz-g51p' }); cmd({ cmd: 'gabarito', est: 4 }); roda(0.3); cmd({ cmd: 'pecaTeste', est: 4, mat: 'papelao' }); roda(0.3);
// 7: garrafa transparente com fibra e Smart Tuning de 2 pontos
cmd({ cmd: 'tirarPecas' }); cmd({ cmd: 'instalar', est: 4, id: 'omron-e3x-hd41-t' }); cmd({ cmd: 'gabarito', est: 4 }); cmd({ cmd: 'tecla', est: 4, tecla: 'TUNE' }); cmd({ cmd: 'pecaTeste', est: 4, mat: 'pet-vazio' }); cmd({ cmd: 'tecla', est: 4, tecla: 'TUNE' }); roda(0.3); cmd({ cmd: 'tirarPecaDe', est: 4 }); roda(0.3);
// 8: selo (programa de fábrica)
cmd({ cmd: 'tirarPecas' }); aperta('b1'); roda(0.5); aperta('b2');
// 9: contar 3 peças com o difuso da E1 em I0.2
cmd({ cmd: 'ajuste', est: 1, campo: 'dist', valor: 40 }); cmd({ cmd: 'exemplo', id: 'contar' }); aperta('b1'); for (let i = 0; i < 3; i++) { cmd({ cmd: 'soltar', mat: 'branco' }); roda(4); } roda(12); aperta('b2');
// 10: separar o metal com o indutivo na E4 em I0.2
for (const e of [1, 2, 3]) cmd({ cmd: 'remover', est: e });
cmd({ cmd: 'instalar', est: 4, id: 'sick-ime18-08bps' }); cmd({ cmd: 'gabarito', est: 4, entrada: 2 }); cmd({ cmd: 'exemplo', id: 'separar' }); cmd({ cmd: 'tirarPecas' }); cmd({ cmd: 'zerar' }); cmd({ cmd: 'auto', ligado: true }); aperta('b1'); roda(60); aperta('b2');
// 11: garrafa cheia ou vazia com o capacitivo
cmd({ cmd: 'instalar', est: 4, id: 'omron-e2k-c25mf1' }); cmd({ cmd: 'gabarito', est: 4, entrada: 2 }); cmd({ cmd: 'ajuste', est: 4, campo: 'cap', valor: 0.4 });
cmd({ cmd: 'tirarPecas' }); cmd({ cmd: 'zerar' }); cmd({ cmd: 'auto', ligado: true, fila: ['pet-cheio', 'pet-vazio'] }); aperta('b1'); roda(40); aperta('b2');

let falhas = 0;
for (const m of MISSOES) { const ok = feitas[m.id] !== undefined; if (!ok) falhas++; console.log(`${ok ? 'ok     ' : 'FALHOU '} ${m.titulo}${ok ? `  (aos ${feitas[m.id]} s)` : ''}`); }
console.log(`\n${MISSOES.length} missão(ões), ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
