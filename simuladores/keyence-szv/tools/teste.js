'use strict';
// Testes do núcleo do SZ-V (node tools/teste.js). Termina com "0 falha(s)".
const SZV = require('../public/core/szv-comum');
const { Nucleo } = require('../src/nucleo');
let falhas = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { falhas++; console.log('FALHA:', msg); } else console.log('ok   ', msg); };
const rodar = (nu, s) => { for (let t = 0; t < s; t += 0.002) nu.passo(0.002); };
const novo = (cfg) => { const nu = new Nucleo({ salvos: cfg ? { cfg } : {} }); rodar(nu, 9); return nu; };
const pulso = (nu, k, s = 0.3) => { nu.comando({ c: 'botao', id: k, v: true }); rodar(nu, s); nu.comando({ c: 'botao', id: k, v: false }); rodar(nu, 0.3); };

ok(SZV.N === 953 && Math.abs(SZV.angulo(476) - 90) < 1e-9 && Math.abs(SZV.angulo(26)) < 1e-9 && Math.abs(SZV.angulo(926) - 180) < 1e-9, 'feixes: 953, feixe 476 = 90°, 26 = 0°, 926 = 180° (Communications Manual 1-2)');
let nu = novo(null);
ok(nu.fase === 'waitcfg' && !nu.ossd, 'de fábrica: WAITING FOR CONFIGURATION, OSSD OFF');
const ex = SZV.configExemplo();
ok(SZV.validar(ex).length === 0, 'configuração de exemplo válida: ' + SZV.validar(ex).join(' / '));
const semPnp = SZV.configExemplo(); semPnp.pnp = null;
ok(SZV.validar(semPnp).some((e) => /PNP/.test(e)), 'sem PNP/NPN não transfere');
// exemplo: interlock Manual/Manual, EDM
nu = novo(ex);
ok(nu.fase === 'normal' && nu.interlock && !nu.ossd, 'partida com interlock manual: OSSD OFF em Interlock');
const tx = nu.textoDisplay();
ok(tx.linhas.join(' ') === 'Interlock Reset Ready' && tx.cor === 'red', 'display: "Interlock / Reset Ready" vermelho');
pulso(nu, 'reset', 0.05);
ok(nu.interlock, 'reset de 50 ms não libera (mínimo 100 ms)');
pulso(nu, 'reset');
ok(!nu.interlock && nu.ossd, 'reset de 300 ms libera: OSSD ON');
rodar(nu, 0.2);
ok(nu.maq.k1 && nu.maq.k2 && nu.erroPrincipal(false) === null, 'K1/K2 fecham e o EDM confere');
// corpo de prova entra na zona de proteção (retângulo 3,0 x 1,6 m)
nu.comando({ c: 'mover', id: 'peca', x: 300, y: 900 });
let t0 = nu.t; while (nu.ossd && nu.t - t0 < 2) rodar(nu, 0.002);
const tResp = (nu.t - t0) * 1000;
ok(!nu.ossd && tResp <= 160 + 80 + 5, `corpo de prova na zona: OSSD OFF em ${tResp.toFixed(0)} ms (resposta 160 ms + até 1 varredura)`);
ok(nu.histDet.some((h) => h.tipo === 'prot' && Math.abs(h.x - 300) < 80 && Math.abs(h.y - 865) < 80), 'histórico guardou a posição (X≈300, Y≈865)');
nu.comando({ c: 'mover', id: 'peca', x: 2200, y: 3800 }); rodar(nu, 1);
ok(!nu.ossd && nu.interlock && nu.textoDisplay().linhas[1] === 'Reset Ready', 'Manual/Manual: objeto saiu, fica em Interlock Reset Ready');
pulso(nu, 'reset');
ok(nu.ossd, 'reset religa a OSSD');
// zona de aviso
nu.comando({ c: 'mover', id: 'carro', x: 1900, y: 2300 }); rodar(nu, 0.6);
ok(nu.scan.wADet && nu.ossd, 'carrinho na zona de aviso: aviso detectado, OSSD continua ON');
ok(nu.saidasAux()[2] === false && nu.saidasAux()[0] === true, 'AUX3 (aviso) OFF, AUX1 (estado da OSSD) ON');
nu.comando({ c: 'mover', id: 'carro', x: -3300, y: 2500 }); rodar(nu, 0.6);
// EDM: K1 colado
nu.comando({ c: 'bancada', k: 'k1Colado', v: true });
nu.comando({ c: 'mover', id: 'peca', x: 0, y: 800 }); rodar(nu, 1);
ok(nu.erroPrincipal(false) === '001A', 'K1 colado: erro 001A EDM (OSSD 1/2) Error');
nu.comando({ c: 'bancada', k: 'k1Colado', v: false }); nu.comando({ c: 'mover', id: 'peca', x: 2200, y: 3800 }); rodar(nu, 0.5);
ok(nu.erroPrincipal(false) === '001A', 'erro tipo 2 não some sozinho');
pulso(nu, 'reset'); rodar(nu, 0.2);
ok(nu.erroPrincipal(false) === null && nu.interlock, 'reset tira o erro e volta em Interlock (partida manual)');
pulso(nu, 'reset'); ok(nu.ossd, 'segundo reset: OSSD ON');
// janela suja
nu.comando({ c: 'bancada', k: 'sujeira', v: 60 }); rodar(nu, 0.2);
ok(nu.alertasAtivos()[0] === '0400' && nu.ossd, 'janela 60 % suja: alerta 0400, OSSD segue ON');
nu.comando({ c: 'bancada', k: 'sujeira', v: 90 }); rodar(nu, 0.2);
ok(nu.erroPrincipal(false) === '0410' && !nu.ossd, 'janela 90 % suja: erro 0410 Window Error, OSSD OFF');
nu.comando({ c: 'bancada', k: 'sujeira', v: 0 }); rodar(nu, 0.2);
ok(nu.erroPrincipal(false) === null, 'janela limpa: erro tipo 1 volta sozinho');
// EDM sem uso mas ligado -> 0028
const semEdm = SZV.configExemplo(); semEdm.edm.en = false;
nu = novo(semEdm);
ok(nu.erroPrincipal(false) === '0028', 'EDM "Not used" com o fio ligado: erro 0028 Incorrect Wiring (input2)');
// automático
const auto = SZV.configExemplo(); auto.interlock = 0; auto.aux[3] = 'none';
nu = novo(auto);
ok(nu.ossd, 'Automatic/Automatic: OSSD ON sem reset');
nu.comando({ c: 'mover', id: 'peca', x: 0, y: 1000 }); rodar(nu, 0.5); ok(!nu.ossd, 'objeto: OFF');
nu.comando({ c: 'mover', id: 'peca', x: 2200, y: 3800 }); rodar(nu, 0.16 + 0.15 + 0.1); ok(nu.ossd, 'objeto saiu: ON sozinho (resposta + 150 ms)');
// assemblies
const w = nu.assembly100();
ok((w[0] & 1) === 1 && (w[1] & 1) === 1 && w[6] === 1 && w[9] === parseInt(SZV.codigoConfig(auto), 16), 'assembly 100: OSSD=1, zona A sem detecção=1, estado 1, código de configuração');
const m = nu.assembly101([7, 476, 26, 926, 2000]);
ok(m[10] === 7 && (m[0] & 1) === 0 && (m[0] & 0x100), 'assembly 101: conjunto 7 ecoado; feixe fora da faixa (2000) deixa o dado inválido (bit 0 = 0)');
const m2 = nu.assembly101([8, 476, 26, 926]);
ok(m2[11] > 0 && m2[12] > 0 && m2[13] > 0, `distâncias: frente ${m2[11]} mm, 0° ${m2[12]} mm, 180° ${m2[13]} mm`);
// célula com CLP: queda do Modbus
nu.comando({ c: 'celulaModo', v: 'clp' }); nu.modbusTelegrama(); nu.escreverCoil(5, true); rodar(nu, 0.2);
ok(nu.maq.rodando, 'modo CLP: Robo_Habilita = 1 faz o robô andar');
rodar(nu, 1.2);
ok(!nu.maq.rodando && !nu.celula.coils.Robo_Habilita, 'CLP parou de comunicar 1 s: saídas da célula zeradas');
console.log(`\n${n} teste(s), ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
