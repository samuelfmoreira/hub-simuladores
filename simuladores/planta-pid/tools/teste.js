'use strict';
// Testes do núcleo (só Node). Termina em "N verificações, 0 falha(s)".
process.env.SIM_SEM_GRAVAR = '1';
const { criarNucleo, DT, ESTRATEGIAS, MISSOES } = require('../src/nucleo');
const { CAT, TX, FALHAS } = require('../src/catalogo');
const { PID, identificar, regras, doRele } = require('../src/pid');
let n = 0, falhas = 0;
const ok = (c, m) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${m}`); };
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const novo = (gab = true) => { const nu = criarNucleo(); nu.roda = (s) => { for (let i = 0; i < Math.round(s / DT); i++) nu.passo(DT); }; if (gab) nu.comando({ t: 'gabarito' }); return nu; };
const maxDe = (nu, s, fn) => { let m = -1e9; for (let i = 0; i < s; i++) { nu.roda(1); m = Math.max(m, fn(nu.retrato())); } return m; };

console.log('\n1. Estado inicial seguro');
let nu = novo(false); nu.roda(5); let r = nu.retrato();
ok(!r.bomba && r.inv.f === 0 && r.q === 0 && r.pot === 0 && !r.aquecedor, 'ao abrir: bomba parada, vazão zero, aquecedor desligado');
ok(Object.values(r.lacos).every((l) => l.modo === 'MAN') && r.comando === 'interno', 'todas as malhas em manual, controladores internos no comando');
ok(perto(r.tx.LT1.mA, 4 + 16 * r.h / 80, 0.25) && perto(r.tx.FIT.mA, 4, 0.01), 'transmissores em 4 a 20 mA coerentes com o processo (LT-01 e FIT-01)');

console.log('\n2. Hidráulica: bomba, válvula e tanque (números conferíveis)');
nu = novo(); nu.comando({ t: 'atuador', id: 'SC', v: 100 }); nu.comando({ t: 'atuador', id: 'FV', v: 0 }); nu.roda(15); r = nu.retrato();
const nRel = r.inv.rpm / CAT.bomba.nNom;
ok(perto(r.inv.f, 60, 0.1) && r.inv.rpm > 1700 && r.inv.rpm < 1800, `inversor a 60 Hz: motor a ${r.inv.rpm} rpm (escorregamento de motor 4 polos)`);
ok(r.q === 0 && perto(r.p, CAT.bomba.p0 * nRel * nRel, 0.02), `válvula fechada: vazão zero e pressão de shut-off ${r.p.toFixed(2)} bar = p0·(n/nN)²`);
nu.comando({ t: 'atuador', id: 'FV', v: 100 }); nu.roda(15); r = nu.retrato(); const q100 = r.q; const nRel2 = r.inv.rpm / CAT.bomba.nNom;
const kv = CAT.valvula.kvs, esperado = Math.sqrt((CAT.bomba.p0 * nRel2 * nRel2 - CAT.linha.hEstatica) / (CAT.bomba.p0 / CAT.bomba.qLivre ** 2 + CAT.linha.kTubo + 1 / (kv * kv)));
ok(perto(r.q, esperado, 0.15), `válvula 100 %: ${r.q.toFixed(2)} L/min, igual à conta da curva da bomba contra o sistema (${esperado.toFixed(2)})`);
nu.comando({ t: 'atuador', id: 'SC', v: 50 }); nu.roda(15); r = nu.retrato();
ok(perto(r.p / (CAT.bomba.p0 - (CAT.bomba.p0 / CAT.bomba.qLivre ** 2) * q100 * q100), 0.25, 0.06), `lei de afinidade: metade da rotação dá perto de 1/4 da pressão (${r.p.toFixed(2)} bar)`);
nu.comando({ t: 'atuador', id: 'SC', v: 85 }); nu.comando({ t: 'atuador', id: 'FV', v: 50 }); nu.roda(10); const q50 = nu.retrato().q;
nu.comando({ t: 'atuador', id: 'FV', v: 75 }); nu.roda(10); const q75 = nu.retrato().q;
ok(q75 / q50 > 2 && q75 / q50 < 3.2, `válvula igual porcentagem: de 50 para 75 % a vazão cresce ${(q75 / q50).toFixed(2)} vezes (não é linear)`);
nu = novo(); nu.comando({ t: 'bomba', v: false }); nu.comando({ t: 'hv', v: 0 }); nu.roda(5); const h0 = nu.retrato().h; nu.roda(60); ok(perto(nu.retrato().h, h0, 0.01), 'sem entrada e com a HV-01 fechada o nível fica parado (balanço de massa)');
nu = novo(); nu.comando({ t: 'hv', v: 0 }); nu.comando({ t: 'atuador', id: 'FV', v: 80 }); nu.roda(20); const ha = nu.retrato().h, qa = nu.retrato().q; nu.roda(60); const hb = nu.retrato().h;
ok(perto((hb - ha) * CAT.tq2.lPorCm, qa, 0.4), `enchendo a ${qa.toFixed(1)} L/min o nível sobe ${(hb - ha).toFixed(1)} cm por minuto (0,707 L por cm)`);
nu.roda(900); r = nu.retrato(); ok(perto(r.h, CAT.tq2.ladrao, 0.05) && r.qLadrao > 1 && r.lsh, 'tanque cheio: para no ladrão (78 cm), a chave LSH-01 atua e a água volta ao reservatório');

console.log('\n3. Controlador PID');
let c = new PID({ kc: 2, ti: 10, td: 0, acao: 'reversa' }); c.rastrear(40, 50, 50); let u = c.passo(50, 50, 0.1);
ok(perto(u, 40, 1e-9), 'manual → automático sem tranco: a saída parte de onde estava');
u = c.passo(60, 50, 0.1); ok(perto(u, 40 + 2 * 10 + 2 * 10 * 0.1 / 10, 1e-9), 'degrau de 10 % no erro: P = Kc·e e a integral soma Kc·e·dt/Ti');
c = new PID({ kc: 2, ti: 10, acao: 'direta' }); c.rastrear(40, 50, 50); ok(c.passo(50, 60, 0.1) > 40, 'ação direta: PV acima do SP aumenta a saída');
c = new PID({ kc: 5, ti: 1 }); c.rastrear(90, 50, 50); for (let i = 0; i < 600; i++) c.passo(90, 50, 0.1); const iSat = c.i; for (let i = 0; i < 600; i++) c.passo(90, 50, 0.1);
ok(c.u === 100 && perto(c.i, iSat, 1e-9), 'anti-windup: com a saída saturada em 100 % a integral para de crescer');
c = new PID({ kc: 1, ti: 0, td: 5 }); c.rastrear(50, 50, 50); const antes = c.passo(70, 50, 0.1); ok(perto(antes, 20, 1e-9) && c.d === 0, 'derivada age sobre a PV: mudar o SP não dá chute derivativo');
const curva = []; for (let t = 0; t <= 60; t += 0.1) curva.push({ t, pv: 30 + (t < 2 ? 0 : 8 * (1 - Math.exp(-(t - 2) / 5))) });
const mod = identificar(curva, 10); ok(mod && perto(mod.K, 0.8, 0.02) && perto(mod.tau, 5, 0.3) && perto(mod.teta, 2, 0.3), `curva de reação sintética (K 0,8 · τ 5 s · θ 2 s) identificada: K ${mod.K.toFixed(2)} · τ ${mod.tau.toFixed(2)} · θ ${mod.teta.toFixed(2)}`);
const rg = regras({ K: 0.8, tau: 5, teta: 2 }); ok(perto(rg['Ziegler-Nichols'].PI.kc, 0.9 * 5 / (0.8 * 2), 0.01) && perto(rg['Ziegler-Nichols'].PID.ti, 4, 0.01) && perto(rg['Ziegler-Nichols'].PID.td, 1, 0.01), 'Ziegler-Nichols da curva de reação: Kc = 0,9·τ/(K·θ), Ti = 2θ, Td = θ/2');
const rl = doRele(10, 4, 20); ok(perto(rl.ku, 4 * 10 / (Math.PI * 4), 0.01) && perto(rl.regras['Ziegler-Nichols'].PI.ti, 20 / 1.2, 0.01), 'método do relé: Ku = 4d/(π·a) e as regras de Ziegler-Nichols');

console.log('\n4. Malhas fechadas com a sintonia de fábrica');
nu = novo(); nu.comando({ t: 'laco', id: 'FIC', sp: 8, modo: 'AUTO' }); nu.roda(40); nu.comando({ t: 'laco', id: 'FIC', sp: 14 }); nu.roda(40); r = nu.retrato();
ok(perto(r.lacos.FIC.pv, 14, 0.15) && r.lacos.FIC.ind.sobre < 10 && r.missoes[2], `vazão: 8 → 14 L/min, sobressinal ${r.lacos.FIC.ind.sobre} %, acomodação ${r.lacos.FIC.ind.tAcom} s (missão 2 conferida)`);
ok(r.lacos.FIC.ind.iae > 0 && r.lacos.FIC.ind.tSub > 0, 'índices de desempenho calculados (IAE, tempo de subida, acomodação)');
nu = novo(); nu.comando({ t: 'estrategia', v: 3 }); nu.comando({ t: 'bomba', v: true }); nu.comando({ t: 'laco', id: 'PIC', sp: 1.2, modo: 'AUTO' }); nu.roda(30); let mx = 0;
for (const x of [30, 80, 30, 80]) { nu.comando({ t: 'atuador', id: 'FV', v: x }); for (let i = 0; i < 100; i++) { nu.roda(0.1); mx = Math.max(mx, Math.abs(nu.retrato().lacos.PIC.pv - 1.2)); } }
ok(mx < 0.10 && nu.retrato().missoes[3], `pressão constante pelo inversor: mexendo a válvula de 30 a 80 %, o desvio máximo foi ${mx.toFixed(3)} bar (missão 3)`);
nu = novo(); nu.comando({ t: 'estrategia', v: 4 }); nu.comando({ t: 'laco', id: 'LIC', sp: 20, modo: 'AUTO' }); nu.roda(400); nu.comando({ t: 'laco', id: 'LIC', sp: 50 }); const hm = maxDe(nu, 700, (q) => q.h);
ok(hm < 53 && perto(nu.retrato().h, 50, 0.5) && nu.retrato().missoes[4], `nível: 20 → 50 cm, pico em ${hm.toFixed(1)} cm (missão 4)`);
nu = novo(); nu.comando({ t: 'estrategia', v: 5 }); ok(!nu.comando({ t: 'laco', id: 'LIC', modo: 'AUTO' }).ok, 'cascata: o mestre só entra em automático depois do escravo');
nu.comando({ t: 'laco', id: 'FIC', modo: 'AUTO' }); nu.comando({ t: 'laco', id: 'LIC', sp: 40, modo: 'AUTO' }); nu.roda(900); r = nu.retrato();
ok(r.lacos.FIC.modo === 'CAS' && perto(r.lacos.FIC.spEf, r.q, 0.3) && perto(r.h, 40, 0.5), `cascata: FIC-01 em SP remoto (${r.lacos.FIC.spEf.toFixed(1)} L/min vindo do LIC-01), nível em ${r.h.toFixed(1)} cm`);
nu.comando({ t: 'atuador', id: 'SC', v: 65 }); const dv = maxDe(nu, 120, (q) => Math.abs(q.h - 40)); ok(dv < 1.5 && nu.retrato().missoes[5], `cascata contra distúrbio (bomba de 85 para 65 %): o nível desviou ${dv.toFixed(2)} cm (missão 5)`);
nu = novo(); nu.comando({ t: 'laco', id: 'FIC', sp: 8, modo: 'AUTO' }); nu.comando({ t: 'aquecedor', v: true }); nu.comando({ t: 'laco', id: 'TIC', sp: 30, modo: 'AUTO' }); nu.roda(500); nu.comando({ t: 'laco', id: 'TIC', sp: 45 }); const tm = maxDe(nu, 500, (q) => q.lacos.TIC.pv); r = nu.retrato();
ok(tm < 47 && perto(r.lacos.TIC.pv, 45, 0.5) && r.missoes[6], `temperatura: 30 → 45 °C, pico ${tm.toFixed(1)} °C (missão 6)`);
const dT = r.pot / (r.qs / 60 * 4.186); ok(perto(r.t3 - r.t2, dT, 1.0), `balanço de energia: ${r.pot.toFixed(1)} kW em ${r.qs.toFixed(1)} L/min aquecem ${(r.t3 - r.t2).toFixed(1)} °C (conta: ${dT.toFixed(1)} °C)`);
nu.comando({ t: 'laco', id: 'FIC', modo: 'MAN' }); ok(!nu.comando({ t: 'atuador', id: 'TY', v: 50 }).ok, 'atuador em automático não aceita comando manual (avisa qual malha é a dona)');

console.log('\n5. Ensaios de sintonia');
nu = novo(); nu.roda(30); ok(nu.comando({ t: 'ensaio', id: 'FIC', delta: 10 }).ok, 'ensaio em degrau aceito com a malha em manual');
let g = 0; while (nu.retrato().ensaio.estado === 'rodando' && g++ < 200) nu.roda(1); let e = nu.retrato().ensaio;
ok(e.modelo && e.modelo.K > 0.4 && e.modelo.K < 2 && e.modelo.tau > 0.5 && e.modelo.tau < 4 && e.regras && nu.retrato().missoes[1], `curva de reação da vazão: K ${e.modelo.K.toFixed(2)} · τ ${e.modelo.tau.toFixed(2)} s · θ ${e.modelo.teta.toFixed(2)} s, com as regras de sintonia (missão 1)`);
nu.comando({ t: 'laco', id: 'FIC', modo: 'AUTO' }); ok(!nu.comando({ t: 'ensaio', id: 'FIC', delta: 10 }).ok, 'ensaio em degrau recusado com a malha em automático');
nu.roda(20); ok(nu.comando({ t: 'rele', id: 'FIC', d: 10 }).ok, 'ensaio do relé aceito em automático'); g = 0; while (nu.retrato().rele.estado === 'rodando' && g++ < 200) nu.roda(1); const rr = nu.retrato().rele;
ok(rr.resultado && rr.resultado.ku > 0.5 && rr.resultado.pu > 1 && rr.resultado.pu < 20, `relé na vazão: Ku ${rr.resultado && rr.resultado.ku} · Pu ${rr.resultado && rr.resultado.pu} s`);
const s = rr.resultado.regras['Tyreus-Luyben'].PI; nu.comando({ t: 'aplicar', id: 'FIC', kc: s.kc, ti: s.ti, td: 0 }); nu.roda(20); nu.comando({ t: 'laco', id: 'FIC', sp: 14 }); nu.roda(40); r = nu.retrato();
ok(r.missoes[7] && perto(r.lacos.FIC.pv, 14, 0.2), `sintonia do relé aplicada: a malha continua estável (PV ${r.lacos.FIC.pv} L/min; missão 7)`);

console.log('\n6. Proteções e intertravamentos');
nu = novo(); nu.comando({ t: 'aquecedor', v: true }); nu.comando({ t: 'atuador', id: 'TY', v: 100 }); nu.comando({ t: 'hv', v: 0 }); nu.roda(30); r = nu.retrato();
ok(!r.k2 && r.pot === 0 && r.fsl, 'sem vazão pelo aquecedor (HV-01 fechada) o contator K2 não fecha: chave FSL-01');
nu.comando({ t: 'hv', v: 13 }); { let k = 0; while (!nu.retrato().termico && k++ < 900) nu.roda(1); } r = nu.retrato(); ok(r.termico && r.pot === 0, `pouca vazão com 100 % de potência: o termostato TSHH-01 desarma em 85 °C (ajuste do KP 81)`);
ok(!nu.comando({ t: 'rearme' }).ok, 'rearme recusado enquanto ainda está quente'); nu.comando({ t: 'atuador', id: 'TY', v: 0 }); nu.comando({ t: 'hv', v: 60 }); nu.roda(200); ok(nu.comando({ t: 'rearme' }).ok && !nu.retrato().termico, 'depois de esfriar, o rearme funciona');
nu = novo(); nu.comando({ t: 'ar', v: false }); nu.roda(15); ok(nu.retrato().x < 0.5 && nu.retrato().q === 0, 'sem ar de instrumentos a válvula vai para a posição de falha (fecha)');

console.log('\n7. Falhas para diagnóstico');
for (const [id, prova, txt] of [
  [2, (a, b) => b.x < 0.5 && b.q === 0, 'falta de ar: válvula fechada com saída em 45 %'],
  [5, (a, b) => b.tx.TT.mA >= 21 && b.tx.TT.falha === 'aberto' && b.lacos.TIC.pv > 100, 'PT100 aberto: o TMT182 do TT-01 manda 21 mA ou mais (falha para cima)'],
  [8, (a, b) => b.q < a.q * 0.93 && b.p < a.p * 0.8, 'rotor desgastado: menos pressão e menos vazão'],
  [10, (a, b) => perto(b.tx.LT2.pv - b.tx.LT1.pv, 6.1, 0.8), 'deriva de zero do LD301 do LT-02: +6 cm em relação ao LT-01'],
  [11, (a, b) => b.q < a.q * 0.9 && b.p > a.p, 'filtro entupido: menos vazão e mais pressão'],
]) { nu = novo(); nu.comando({ t: 'atuador', id: 'FV', v: 70 }); nu.roda(25); const a = nu.retrato(); nu.comando({ t: 'falha', v: id }); nu.roda(25); ok(prova(a, nu.retrato()), `falha ${id} · ${txt}`); }
nu = novo(); nu.roda(20); const antesEco = nu.retrato().tx.LT2.pv; nu.comando({ t: 'falha', v: 4 }); nu.comando({ t: 'atuador', id: 'FV', v: 90 }); nu.roda(60); r = nu.retrato();
ok(perto(r.tx.LT1.pv, 55, 1) && r.tx.LT1.falha === 'eco' && r.tx.LT2.pv > antesEco + 2 && r.tx.LT2.pv < 50, `falha 4 · eco falso: o VEGASON 61 trava em 55 cm (o suporte a 0,55 m do sensor) enquanto o LT-02 sobe (${r.tx.LT2.pv.toFixed(1)} cm)`);
nu = novo(); nu.comando({ t: 'laco', id: 'FIC', sp: 10, modo: 'AUTO' }); nu.roda(30); nu.comando({ t: 'falha', v: 1 }); nu.comando({ t: 'laco', id: 'FIC', sp: 11 }); nu.roda(20); let mi = 1e9, ma = -1e9; for (let i = 0; i < 600; i++) { nu.roda(0.1); const x = nu.retrato().x; mi = Math.min(mi, x); ma = Math.max(ma, x); }
ok(ma - mi > 2, `falha 1 · válvula agarrando: a malha oscila (a haste varia ${(ma - mi).toFixed(1)} %)`);
nu = novo(); nu.comando({ t: 'falha', v: 7, surpresa: true }); ok(nu.retrato().falha === -1 && !nu.comando({ t: 'palpite', v: 3 }).ok && nu.comando({ t: 'palpite', v: 7 }).ok && nu.retrato().missoes[8], 'falha surpresa: a tela não mostra qual é; o palpite certo conclui a missão 8');
ok(FALHAS.length === 13 && MISSOES.length === 16 && ESTRATEGIAS.length === 6, '13 falhas, 16 missões e 6 estratégias cadastradas');

console.log('\n8. Inversor CFW500 e CLP da rede');
nu = novo(); nu.roda(10); nu.comando({ t: 'tecla', k: 'locrem', v: true }); nu.comando({ t: 'tecla', k: 'locrem', v: false }); nu.roda(2);
ok(typeof nu.retrato().inv.hmi === 'object' && nu.retrato().inv.p680 !== undefined, 'a HMI do inversor e as palavras de estado (P0680) fazem parte do retrato');
nu = novo(); nu.comando({ t: 'laco', id: 'FIC', modo: 'AUTO' }); nu.comando({ t: 'comando', v: 'clp' }); nu.roda(10); r = nu.retrato();
ok(r.comando === 'clp' && r.lacos.FIC.modo === 'MAN' && r.at.FV.u === 0 && r.inv.f === 0, 'CLP no comando e ainda fora do ar: válvula fechada, bomba parada, malhas internas em manual');
nu.comando({ t: 'clp', online: true, fv: 60, ty: 0 }); nu.drive.escrever(684, 0x17, 'net'); nu.drive.escrever(685, Math.round(45 * 8192 / 60), 'net'); nu.roda(15); r = nu.retrato();
ok(perto(r.inv.f, 45, 0.2) && perto(r.x, 60, 1) && r.q > 2, `CLP escreve FV-01 = 60 % (Modbus) e 45 Hz no inversor (EtherNet/IP): ${r.q.toFixed(1)} L/min`);
ok(!nu.comando({ t: 'laco', id: 'FIC', modo: 'AUTO' }).ok, 'com o CLP no comando, os controladores internos não entram em automático');
nu = novo(); const g1 = nu.guardar(); nu.comando({ t: 'laco', id: 'TIC', kc: 7.5, ti: 77 }); nu.comando({ t: 'hv', v: 55 }); const nu2 = criarNucleo(nu.guardar()); const r2 = nu2.retrato();
ok(r2.lacos.TIC.kc === 7.5 && r2.lacos.TIC.ti === 77 && r2.hv === 55 && !r2.bomba && r2.lacos.FIC.modo === 'MAN' && g1.v === 1, 'ao reabrir: a sintonia e os ajustes voltam, mas a planta abre parada e em manual');
const umaVez = () => { const x = novo(); x.comando({ t: 'laco', id: 'FIC', sp: 12, modo: 'AUTO' }); x.roda(30); return JSON.stringify(x.retrato()); };   // uma planta de cada vez: o ruído dos instrumentos recomeça a cada planta criada
const a1 = umaVez(), a2 = umaVez(); ok(a1 === a2, 'núcleo determinístico: duas execuções iguais dão exatamente o mesmo resultado');

console.log('\n9. Instrumentos reais: como vêm na caixa, o erro na sala de controle e o comissionamento');
nu = novo(); nu.comando({ t: 'atuador', id: 'FV', v: 70 }); nu.roda(40); r = nu.retrato();
ok(perto(r.tx.FIT.pv, r.q, 0.25) && perto(r.tx.PT.pv, r.p, 0.03) && perto(r.tx.LT1.pv, r.h, 0.8) && perto(r.tx.LT2.pv, r.h, 0.8) && Object.values(r.inst.pend).every((l) => !l.length), 'com tudo comissionado, a sala de controle lê o processo e não há pendência em nenhum instrumento');
nu.comando({ t: 'comissionar', v: 'fabrica' }); nu.comando({ t: 'inv', acao: 'preparar' }); nu.comando({ t: 'bomba', v: true }); nu.comando({ t: 'atuador', id: 'FV', v: 70 }); nu.roda(40); r = nu.retrato();
ok(perto(r.tx.FIT.pv, r.q / 3, 0.3), `Promag 10 de fábrica (20 mA = 75 dm³/min): a sala de controle lê ${r.tx.FIT.pv.toFixed(2)} L/min para ${r.q.toFixed(2)} reais (um terço)`);
ok(r.tx.PT.pv < r.p * 0.3 && Math.abs(r.tx.LT1.pv - r.h) > 5 && r.x < 68, `LD301 e VEGASON 61 de fábrica leem errado (PT ${r.tx.PT.pv.toFixed(2)} bar para ${r.p.toFixed(2)}) e a válvula sem auto setup não chega aos 70 % (${r.x.toFixed(1)} %)`);
ok(Object.entries(r.inst.pend).every(([k, l]) => l.length > 0 || k === 'LSH'), 'cada instrumento de fábrica lista o que falta ajustar (só o VEGASWING do nível alto já vem no modo certo, A)');
nu.comando({ t: 'aquecedor', v: true }); nu.comando({ t: 'atuador', id: 'TY', v: 60 }); nu.roda(30); r = nu.retrato();
ok(!r.k2 && r.fsl && r.lsl, 'de fábrica o aquecedor não liga: SI5000 com a faixa de 5 a 100 cm/s não vê a vazão e o VEGASWING do nível baixo está no modo A');
const cp = (id, campo, valor) => nu.comando({ t: 'campo', id, acao: 'cfg', campo, valor }), ag = (id, v) => nu.comando({ t: 'campo', id, acao: 'agir', v });
ok(!cp('FIT', 'urv', 5).ok && cp('FIT', 'urv', 25).ok && cp('FIT', 'corte', 0.3).ok && cp('FIT', 'amortVazao', 0.5).ok, 'Promag 10: recusa fim de escala fora de 9 a 300 dm³/min (DN25) e aceita 25 dm³/min, corte de 0,3 e Flow damping de 0,5 s');
nu.roda(15); r = nu.retrato(); ok(perto(r.tx.FIT.pv, r.q, 0.3) && r.missoes[14], `Promag 10 ajustado: ${r.tx.FIT.pv.toFixed(2)} L/min lidos para ${r.q.toFixed(2)} reais · missão 14`);
ok(cp('LSL', 'modo', 'B').ok && !cp('LSL', 'modo', 'C').ok, 'VEGASWING 61 do nível baixo: chave de modo em B'); nu.roda(3);
ok(nu.inst.campo.LSL.rele && nu.inst.campo.LSH.rele && !nu.retrato().lsl, 'com água no garfo de baixo e o de cima descoberto, os dois relés ficam energizados (lâmpada verde)');
ok(!ag('FSL', 'baixa').ok, 'SI5000: recusa o ajuste de vazão baixa com a vazão de trabalho na linha'); ok(ag('FSL', 'alta').ok, 'SI5000: ajuste de vazão alta com a vazão de trabalho'); r = nu.retrato();
ok(nu.inst.campo.FSL.cfg.sp === 7 && r.inst.pend.FSL.length === 1, 'depois do ajuste de vazão alta o ponto de comutação fica no LED 7: alto demais para esta planta');
for (let i = 0; i < 5; i++) ag('FSL', 'spMenos'); nu.roda(10); r = nu.retrato();
ok(!r.inst.pend.FSL.length && !r.fsl, `SI5000: ponto de comutação no LED 2 (comuta perto de ${(nu.inst.campo.FSL.vComuta() * 5.07 * 60 / 1000).toFixed(1)} L/min); contato fechado com vazão`);
ok(r.k2 && r.pot === 0, 'K2 fecha, mas o EPack com a entrada em 0-10 V não entende os 4 a 20 mA: potência zero');
ok(cp('TY', 'entrada', '0-20 mA').ok, 'EPack em 0-20 mA'); nu.comando({ t: 'atuador', id: 'TY', v: 0 }); nu.roda(2); ok(perto(nu.retrato().pot, 12 * 0.2, 0.05), `EPack em 0-20 mA com o controlador em 0 % (4 mA): sobram 20 % de potência (${nu.retrato().pot.toFixed(2)} kW)`);
cp('TY', 'entrada', '4-20 mA'); cp('TY', 'modo', 'Lógico (liga/desliga)'); nu.comando({ t: 'atuador', id: 'TY', v: 60 }); nu.roda(2); ok(perto(nu.retrato().pot, 12, 0.01) && nu.retrato().inst.pend.TY.length === 1, 'EPack no modo lógico: 60 % de sinal viram 100 % de potência (liga/desliga)');
cp('TY', 'modo', 'Burst variável (16 ciclos)'); nu.roda(2); ok(perto(nu.retrato().pot, 7.2, 0.05), 'EPack em 4-20 mA e burst: 60 % = 7,2 kW');
ok(!cp('TSHH', 'ajuste', 60).ok && cp('TSHH', 'ajuste', 85).ok && cp('LSH', 'modo', 'A').ok, 'KP 81: a escala só vai de 80 a 150 °C; ajuste em 85 °C'); nu.roda(5);
ok(nu.retrato().missoes[15], 'missão 15: segurança do aquecedor comissionada e o aquecedor ligado');
// --- VEGASWING: tabela de função
{ const S = nu.inst.campo.LSH; const est = (h, modo) => { S.cfg.modo = modo; for (let i = 0; i < 20; i++) S.passo(0.1, h); return S.rele; };
  ok(est(75, 'A') === false && est(40, 'A') === true && est(75, 'B') === true && est(40, 'B') === false, 'VEGASWING 61, tabela de função: modo A desenergiza coberto, modo B desenergiza descoberto'); S.cfg.modo = 'A'; }
// --- os demais: comandos de comissionamento, como o aluno faria pelo configurador
const cf = (id, campo, valor) => nu.comando({ t: 'inst', id, acao: 'cfg', campo, valor });
ok(cf('PT', 'unidade', 'bar').ok && cf('PT', 'urv', 4).ok && cf('PT', 'lrv', 0).ok && cf('LT2', 'urv', 800).ok && cf('TT2', 'lrv', 0).ok && cf('TT2', 'urv', 100).ok && cf('TT2', 'fios', 3).ok, 'Smar: faixa do PT-01 (0 a 4 bar), do LT-02 (0 a 800 mmH2O) e do TT-02 (0 a 100 °C, 3 fios)');
nu.roda(3); ok(nu.retrato().missoes[10], 'missão 10: transmissores Smar em faixa');
const vg = (id, v) => nu.comando({ t: 'vega', c: { tipo: 'param', id, v } });
ok(vg('calMin', 1.10).ok && vg('calMax', 0.30).ok, 'VEGASON 61: calibração de mínimo (1,100 m) e de máximo (0,300 m)'); nu.roda(8); r = nu.retrato();
ok(perto(r.tx.LT1.pv, r.h, 1) && r.missoes[9], `LT-01 calibrado: ${r.tx.LT1.pv.toFixed(1)} cm para ${r.h.toFixed(1)} reais · missão 9`);
const tx = (campo, valor) => nu.comando({ t: 'tr66', acao: 'tx', campo, valor });
ok(tx('fim', 100).ok && tx('conexao', 3).ok, 'TMT182: fim de faixa em 100 °C e ligação a 3 fios'); nu.roda(2); ok(nu.retrato().missoes[12], 'missão 12: TR66 com TMT182');
ok(cf('FY', 'setup', true).ok || nu.comando({ t: 'inst', id: 'FY', acao: 'pronto' }).ok, 'FY301: auto setup'); nu.roda(60);
ok(nu.retrato().inst.smar.FY.cfg.setupFeito && perto(nu.retrato().x, 70, 1.5), `depois do auto setup a válvula chega aos 70 % pedidos (${nu.retrato().x.toFixed(1)} %)`);
{ const g = nu.guardar(), n2 = criarNucleo(g); ok(n2.inst.campo.FIT.cfg.urv === 25 && n2.inst.campo.FSL.cfg.sp === 2 && n2.inst.campo.LSL.cfg.modo === 'B', 'ao reabrir, o ajuste de cada instrumento volta como ficou'); }
// --- rede: o inversor de fábrica não obedece à rede; parametrizado, obedece
nu = novo(); nu.roda(10); ok(!nu.comando({ t: 'inv', acao: 'fabrica' }).ok, 'CFW500: o padrão de fábrica é recusado com o motor girando, como no inversor real'); nu.comando({ t: 'bomba', v: false }); nu.roda(8); nu.comando({ t: 'inv', acao: 'fabrica' }); nu.comando({ t: 'bomba', v: true }); nu.roda(10); ok(nu.retrato().inv.f === 0 && nu.retrato().q === 0, 'CFW500 com o padrão de fábrica (P0204 = 5): não obedece à rede, a bomba para');
for (const [n, v] of [[220, 1], [222, 11], [226, 9], [227, 4], [228, 5]]) nu.comando({ t: 'param', n, v }); nu.roda(15);
ok(nu.retrato().inv.f > 40 && nu.retrato().missoes[13], `parametrizado para a rede (P0220, P0222, P0226, P0227 e P0228): bomba a ${nu.retrato().inv.f.toFixed(1)} Hz · missão 13`);

console.log('\n10. Painel elétrico: disjuntores, emergência, fonte e multímetro');
nu = novo(); nu.comando({ t: 'gabarito' }); nu.comando({ t: 'aquecedor', v: true }); nu.comando({ t: 'atuador', id: 'TY', v: 50 }); nu.roda(40); r = nu.retrato();
{ const pn = (id, v) => nu.comando({ t: 'painel', id, v }), mede = (a, b, modo) => { nu.comando({ t: 'painel', a, b, modo }); return nu.retrato().painel.med; };
  ok(r.k2 && r.inv.f > 40 && r.pot > 5, 'painel todo ligado: bomba girando, K2 fechado e resistências com potência');
  ok(perto(mede('Q0:2', 'Q0:4', 'vca').v, 380, 0.5) && perto(mede('Q0:2', 'PE', 'vca').v, 219.4, 0.5), 'multímetro: 380 V entre fases e 219 V entre fase e terra');
  ok(perto(mede('G1:+', 'G1:-', 'vcc').v, 24, 0.01) && mede('Q0:2', 'Q0:4', 'vcc').v === 0 && /alternada/.test(nu.retrato().painel.med.txt), 'multímetro: 24 V na fonte; escala errada avisa');
  ok(perto(mede('X1:3', 'G1:-', 'ma').v, nu.retrato().tx.PT.mA, 0.01) && perto(mede('X1:4', 'G1:-', 'vcc').v, nu.retrato().tx.PT.mA * 0.25, 0.02), 'multímetro: corrente da malha do PT-01 em série e a queda no resistor de 250 Ω do cartão');
  ok(perto(mede('TY:2T1', 'F10:4', 'vca').v, 380 * Math.SQRT1_2, 3), 'multímetro: com 50 % de potência, a carga recebe 380·√0,5 = 269 V');
  ok(perto(mede('SC:U', 'SC:V', 'vca').v, 380 * nu.retrato().inv.f / 60, 3), 'multímetro: a tensão no motor acompanha a frequência (V/f)');
  pn('F10', false); nu.roda(1); r = nu.retrato(); ok(r.k2 && r.pot === 0 && perto(mede('K2:2', 'K2:4', 'vca').v, 380, 1) && mede('F10:2', 'F10:4', 'vca').v === 0, 'F10 aberto: K2 fechado, 380 V antes do fusível, nada depois e água sem aquecer'); pn('F10', true);
  pn('F2', false); nu.roda(2); r = nu.retrato(); ok(r.tx.PT.mA === 0 && r.tx.LT1.mA === 0 && r.tx.PT.pv < 0 && !r.k2 && r.fsl && r.lsl && r.x < 5 && r.inst.smar.PT.lcd.apagado, 'F2 desligado: transmissores em 0 mA (leitura abaixo de zero), chaves desenergizadas, válvula fechando e K2 aberto'); pn('F2', true);
  pn('F3', false); ok(!nu.redeViva() && nu.retrato().inv.f > 40, 'F3 desligado: o switch apaga (a rede cai), o resto segue'); pn('F3', true);
  nu.roda(60); r = nu.retrato(); ok(r.k2 && r.tx.PT.mA > 4, 'religado o F2, tudo volta sozinho');
  pn('BE', true); nu.roda(3); r = nu.retrato(); ok(!r.k2 && !r.painel.Q1 && r.painel.disparo === 'URMP' && !r.inv.ligado && r.pot === 0, 'emergência: K2 abre, o Q1 cai pela bobina de subtensão e o inversor desenergiza');
  ok(!pn('Q1', true).ok && mede('X1:23', 'G1:-', 'vcc').v === 24 && mede('X1:24', 'G1:-', 'vcc').v === 0, 'com a emergência apertada o Q1 não arma; o multímetro acha o contato aberto (24 V em X1:23, nada em X1:24)');
  pn('BE', false); nu.roda(2); ok(!nu.retrato().inv.ligado, 'destravar a emergência não religa nada sozinho'); ok(pn('Q1', true).ok, 'religar o Q1 à mão'); nu.roda(40); r = nu.retrato(); ok(r.inv.f > 40 && r.missoes[16], 'bomba de volta e missão 16 conferida');
  pn('Q0', false); nu.roda(1); r = nu.retrato(); ok(!r.painel.v24 && !r.inv.ligado && perto(mede('Q0:1', 'Q0:3', 'vca').v, 380, 1) && mede('Q0:2', 'Q0:4', 'vca').v === 0, 'Q0 desligado: painel morto, mas a entrada do disjuntor continua com 380 V');
  nu.comando({ t: 'gabarito' }); nu.roda(40); nu.comando({ t: 'falha', v: 12 }); nu.roda(2); r = nu.retrato(); ok(!r.k2 && !r.fsl && !r.lsl && !r.termico && mede('X1:21', 'G1:-', 'vcc').v === 24 && mede('X1:22', 'G1:-', 'vcc').v === 0, 'falha 12: todas as chaves normais e K2 aberto; 24 V em X1:21 e nada em X1:22');
  nu.comando({ t: 'falha', v: 13 }); nu.roda(2); r = nu.retrato(); ok(r.tx.PT.mA === 0 && r.tx.LT2.mA > 4 && mede('X1:3', 'G1:-', 'vcc').v === 0, 'falha 13: só a malha do PT-01 em 0 mA, sem os 24 V no borne'); nu.comando({ t: 'falha', v: 0 });
  const nu2 = criarNucleo(JSON.parse(JSON.stringify((() => { pn('Q2', false); return nu.guardar(); })()))); ok(nu2.retrato().painel.Q2 === false && nu2.retrato().painel.Q0, 'o estado dos disjuntores volta ao reabrir'); pn('Q2', true); }
console.log('\n11. EPack pelas quatro teclas (QuickCode)');
{ const k = (...l) => l.forEach((x) => nu.comando({ t: 'campo', id: 'TY', acao: 'agir', v: 't:' + x })), tela = () => nu.inst.campo.TY.display(), item = () => tela().a[0];
  nu.comando({ t: 'campo', id: 'TY', acao: 'fabrica' }); ok(tela().tit === 'QuickCode' && item() === 'V Nominal', 'de fábrica, o EPack abre no QuickCode'); k('ent', 'ent', 'ent', 'ent', 'ent'); ok(item() === 'AnaIn Type' && tela().valor === '0-10V', 'Enter passa os itens até AnaIn Type (de fábrica 0-10V)');
  for (let i = 0; i < 6 && tela().valor !== '4-20mA'; i++) k('cima'); ok(tela().ed && nu.inst.campo.TY.cfg.entrada === '0-10 V', 'as setas só mostram o valor novo; nada muda antes do Enter'); k('ret'); ok(!tela().ed && tela().valor === '0-10V', 'Return cancela a edição');
  for (let i = 0; i < 6 && tela().valor !== '4-20mA'; i++) k('cima'); k('ent'); ok(nu.inst.campo.TY.cfg.entrada === '4-20 mA' && item() === 'Finish', 'Enter grava 4-20mA e passa ao Finish'); k('cima', 'ent'); ok(tela().tit === 'EPack 1PH' && !nu.inst.campo.TY.pend().length, 'Finish = Yes: volta à tela de operação, sem pendência'); }
console.log(`\n${n} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
