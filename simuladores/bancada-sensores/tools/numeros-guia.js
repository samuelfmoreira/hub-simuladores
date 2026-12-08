'use strict';
/* Calcula, no próprio núcleo, os números que aparecem no guia. Uso: node tools/numeros-guia.js > /tmp/numeros.json */
const { POR_ID, PECAS, SENSORES } = require('../src/catalogo');
const f = require('../src/fisica');
const { PROC } = require('../src/nucleo');
const r3 = (x) => Math.round(x * 1000) / 1000;
const inst = (o) => Object.assign({ dist: 100, alinh: 0, trim: 1, dset: 1000, cap: 1, fib: { thr: 1500, pot: 1 } }, o);
const sinal = (id, o, peca) => f.avaliar(POR_ID[id], inst(o), peca ? PECAS.find((p) => p.id === peca) : null, null);
const out = {};
// difuso de 1 m a 150 mm: sinal por peça com o trimpot em 100 % e em 55 %
out.difuso = [1, 0.55].map((trim) => ({ trim, ganho: r3(f.ganhoTrimpot(trim)), fundo: r3(sinal('omron-e3z-d82', { dist: 150, trim }, null).sinal),
  pecas: PECAS.map((p) => { const r = sinal('omron-e3z-d82', { dist: 150, trim }, p.id); return { id: p.id, nome: p.curto, sinal: r3(r.sinal), ativo: r.ativo, fundo: r.fundo }; }) }));
// curva sinal x distância do PZ-G41 no máximo
out.curva = { d: [], branco: [], papelao: [], preto: [], fundo: [] };
for (let d = 30; d <= 600; d += 10) { out.curva.d.push(d); for (const m of ['branco', 'papelao', 'preto']) { const r = f.avaliar(POR_ID['keyence-pz-g41p'], inst({ dist: d }), PECAS.find((p) => p.id === m), null); out.curva[m].push(r3((PECAS.find((p) => p.id === m).rho + PECAS.find((p) => p.id === m).brilho * 0.6) / 0.9 * (1000 / d) ** 2)); } out.curva.fundo.push(r3(sinal('keyence-pz-g41p', { dist: d }, null).sinal)); }
// supressão de fundo: Teach a 120 mm
out.bgs = { corte: Math.round(120 + Math.max(15, 120 * 0.15)), fundoEm: 120 + f.FUNDO_MM, pecas: PECAS.map((p) => ({ nome: p.curto, ve: sinal('sick-wtb16p', { dist: 120, dset: 138 }, p.id).ativo })) };
// feixe livre x garrafa vazia
out.transparente = [['omron-e3z-t81', 'Barreira E3Z-T81', 400], ['keyence-pz-g51p', 'Barreira PZ-G51P', 400], ['omron-e3z-r81', 'Retrorreflexivo E3Z-R81', 400], ['keyence-pz-g61p', 'Retrorreflexivo PZ-G61P', 400]].map(([id, nome, dist]) => ({ nome, dist, livre: r3(sinal(id, { dist }, null).sinal), garrafa: r3(sinal(id, { dist }, 'pet-vazio').sinal), cheia: r3(sinal(id, { dist }, 'pet-cheio').sinal) }));
out.fibra = { livre: sinal('omron-e3x-hd41-t', { dist: 300 }, null).nivel, garrafa: sinal('omron-e3x-hd41-t', { dist: 300 }, 'pet-vazio').nivel };
out.trimRetro = { trim: 0.02, ganho: r3(f.ganhoTrimpot(0.02)), livre: r3(sinal('omron-e3z-r81', { dist: 400, trim: 0.02 }, null).sinal), garrafa: r3(sinal('omron-e3z-r81', { dist: 400, trim: 0.02 }, 'pet-vazio').sinal) };
// indutivos: alcance por material
out.indutivo = SENSORES.filter((s) => s.tipo === 'indutivo' && s.saida === 'PNP').map((s) => ({ modelo: s.modelo, sn: s.sn, rosca: s.rosca, faceado: s.faceado, alc: PECAS.filter((p) => p.metal).map((p) => ({ nome: p.curto, mm: r3(s.sn * p.metal) })) }));
// capacitivo E2K-C: alcance por material com o potenciômetro em 40 %
const e2k = POR_ID['omron-e2k-c25mf1'];
out.capacitivo = { pot: 0.4, saj: r3(f.alcanceCap(e2k, 0.4)), fundoMm: f.CAP_FUNDO_MM, max: e2k.sn, pecas: PECAS.map((p) => ({ nome: p.curto, cap: p.cap, mm: r3(f.alcanceCap(e2k, 0.4) * p.cap), ve5: sinal('omron-e2k-c25mf1', { dist: 5, cap: 0.4 }, p.id).ativo })) };
out.proc = Object.assign({}, PROC, { viagemE4: r3((PROC.expulsor - PROC.estacoes[3]) / PROC.vel) });
console.log(JSON.stringify(out));
