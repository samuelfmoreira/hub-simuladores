// Confere, do jeito que o aluno faria, que cada missão pode ser cumprida e que o simulador percebe sozinho.
// Rode com:  node tools/teste-missoes.mjs   (termina com "0 falha(s)").
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Nucleo, MISSOES } = require('../src/nucleo.js');

const DT = 0.002, n = new Nucleo({});
const anda = (seg) => { for (let i = 0; i < Math.round(seg / DT); i++) n.passo(DT); };
const cmd = (c) => { const r = n.comando(c); if (r.ok === false) throw new Error(JSON.stringify(c) + ' -> ' + r.msg); };
const toque = (id, seg = 0.25) => { cmd({ cmd: 'botao', id, v: true }); anda(seg); cmd({ cmd: 'botao', id, v: false }); };
let falhas = 0; const feita = (id) => { const ok = n.retrato().feitas.includes(id); if (!ok) falhas++; console.log(`${ok ? '  ok  ' : ' FALHA'}  ${MISSOES.find((m) => m.id === id).titulo}`); };

cmd({ cmd: 'compressor', v: true }); cmd({ cmd: 'registro', v: true }); cmd({ cmd: 'fonte', v: true }); anda(2); feita('ar');
cmd({ cmd: 'gabarito', id: 'direto' }); anda(0.5); toque('1S1', 1); anda(1); feita('direto');
cmd({ cmd: 'gabarito', id: 'eletro' }); anda(0.5); toque('S1', 1); anda(1); feita('eletro');
cmd({ cmd: 'gabarito', id: 'selo_rele' }); anda(0.5); toque('S1'); anda(1.6); toque('S2'); anda(1); feita('selo');
cmd({ cmd: 'fluxo', id: '1V3', v: 10 }); toque('S1'); anda(5); toque('S2'); anda(1.5); feita('velocidade'); cmd({ cmd: 'fluxo', id: '1V3', v: 100 });
cmd({ cmd: 'gabarito', id: 'biestavel' }); anda(0.5); toque('S1'); anda(1.8); toque('S2'); anda(1.2); feita('memoria');
cmd({ cmd: 'gabarito', id: 'clp_selo' }); anda(0.5); toque('S1'); anda(1.8); toque('S2'); anda(1.2); feita('clp');
cmd({ cmd: 'gabarito', id: 'clp_ciclo' }); anda(0.5); toque('S1', 0.08); anda(2); feita('ciclo');
cmd({ cmd: 'gabarito', id: 'processo' }); cmd({ cmd: 'repor' }); cmd({ cmd: 'zerar' }); anda(0.5); toque('S1'); anda(12); feita('processo');
console.log(`\n${MISSOES.length} missões, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
