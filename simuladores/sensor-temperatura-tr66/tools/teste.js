// ============================================================================
//  teste.js — confere o modelo contra os números do datasheet e da norma
//  Rodar:  node tools/teste.js
// ============================================================================
const pt = require('../src/pt100');
const { TR66, aquecimentoCabecote, velocidadeMaxima } = require('../src/tr66');
let falhas = 0;
const ok = (nome, cond, info = '') => { console.log(`${cond ? '  ok ' : ' ERRO'}  ${nome} ${info}`); if (!cond) falhas++; };
const perto = (a, b, tol) => Math.abs(a - b) <= tol;

console.log('\nPt100 — IEC 60751');
ok('R(0 °C) = 100,00 Ω', perto(pt.resistencia(0), 100, 1e-9));
ok('R(100 °C) = 138,51 Ω', perto(pt.resistencia(100), 138.5055, 0.001), pt.resistencia(100).toFixed(4));
ok('R(400 °C) = 247,09 Ω', perto(pt.resistencia(400), 247.092, 0.005), pt.resistencia(400).toFixed(3));
ok('R(-200 °C) = 18,52 Ω', perto(pt.resistencia(-200), 18.52, 0.005), pt.resistencia(-200).toFixed(3));
ok('alfa = 0,003851', perto((pt.resistencia(100) - 100) / 10000, 0.003851, 1e-6));
for (const t of [-200, -50, 0, 25, 340, 600]) ok(`inversa em ${t} °C`, perto(pt.temperatura(pt.resistencia(t)), t, 1e-6));
ok('classe A em 340 °C = ±0,83', perto(pt.tolerancia('A', 340), 0.83, 1e-9));
ok('classe B em 400 °C = ±2,3', perto(pt.tolerancia('B', 400), 2.3, 1e-9));

console.log('\nTempo de resposta do poço (água 0,4 m/s, degrau de 10 K)');
for (const [poco, t50, t90] of [['1', 34, 105], ['6', 37, 115]]) {
  const tr = new TR66({ poco, U: 300, bocalH: 60 }, 20);
  tr.kClasse = 0;
  let t = 0, a50 = null, a90 = null;
  while (t < 400) {
    tr.passo(0.05, { tFluido: 30, vel: 0.4, tAmb: 20 }); t += 0.05;
    const y = (tr.x2 - 20) / 10;
    if (a50 === null && y >= 0.5) a50 = t;
    if (a90 === null && y >= 0.9) a90 = t;
  }
  ok(`poço ${poco}: t50 = ${t50} s`, perto(a50, t50, 1), a50.toFixed(1));
  ok(`poço ${poco}: t90 = ${t90} s`, perto(a90, t90, 2), a90.toFixed(1));
}

console.log('\nAquecimento do cabeçote (gráfico pág. 14)');
ok('N=100 mm, 400 °C -> ~76 K', perto(aquecimentoCabecote(100, 400), 76, 1));
ok('N=250 mm, 570 °C -> ~50 K', perto(aquecimentoCabecote(250, 570), 50, 1));
console.log('     N=69 @340 °C:', aquecimentoCabecote(69, 340).toFixed(0), 'K | N=148 @340 °C:', aquecimentoCabecote(148, 340).toFixed(0), 'K');
ok('vel. máx. U=200, ponta 18 -> ~21 m/s', perto(velocidadeMaxima(200, 18), 21, 0.5));

console.log('\nTransmissor TMT182 (faixa 0…400 °C)');
{
  const amb = { tFluido: 200, vel: 1, tAmb: 200 };
  const roda = (tr, s = 10) => { for (let i = 0; i < s * 20; i++) tr.passo(0.05, amb); return tr.s; };
  const novo = (cfg = {}) => { const tr = new TR66(cfg, 200); tr.kClasse = 0; tr.tx.kExat = 0; tr.tx.kEnt = 0; tr.tx.kSai = 0; return tr; };
  let tr = novo();
  tr.passo(0.05, amb);
  ok('partida: 3,8 mA nos primeiros 4 s', tr.s.mA === 3.8, tr.s.mA);
  ok('200 °C -> 12,000 mA', perto(roda(tr, 400).mA, 12, 0.01), tr.s.mA);
  tr.falhas.ruptura = true;
  ok('ruptura -> 21,6 mA (falha alta, > 21,5 garantido)', roda(tr).mA === 21.6);
  tr.tx.escrever('falha', 'baixo');
  ok('ruptura -> 3,6 mA (falha baixa)', roda(tr).mA === 3.6);
  tr.falhas.ruptura = false; tr.falhas.borne = true;
  ok('3 fios + 2 Ω num borne -> erro ~ +5,4 °C', perto(roda(tr).tMedida - 200, 5.4, 0.3), (tr.s.tMedida - 200).toFixed(2));
  tr.cfg.sensor = 'C';
  ok('inserto de 4 fios, transmissor ainda em 3 fios -> erro continua', perto(roda(tr).tMedida - 200, 5.4, 0.3));
  tr.tx.escrever('conexao', 4);
  ok('4 fios configurado -> sem erro', perto(roda(tr).tMedida, 200, 0.05), tr.s.tMedida.toFixed(2));
  tr.cfg.sensor = 'A';
  ok('4 fios configurado com inserto de 3 fios -> ruptura', roda(tr).falhaSensor === true);
  tr.tx.escrever('conexao', 2); tr.falhas.borne = false;
  const e2 = roda(tr).tMedida - 200;
  ok('2 fios sem compensação -> lê a mais', e2 > 0.5 && e2 < 1.5, e2.toFixed(2));
  tr.tx.escrever('comp2f', (2 * tr.s.rFio).toFixed(3));
  ok('2 fios com compensação -> sem erro', perto(roda(tr).tMedida, 200, 0.05), tr.s.tMedida.toFixed(2));
  tr.tx.escrever('conexao', 3); tr.tx.escrever('comp2f', 0);
  tr.tx.escrever('tipo', 'Pt1000');
  ok('configurado Pt1000 com Pt100 ligado -> saída no fundo (3,8 mA)', roda(tr).mA === 3.8, 'PV ' + tr.s.tMedida.toFixed(0) + ' °C');
  tr.tx.escrever('tipo', 'Pt100'); tr.tx.escrever('fim', 400);
  tr.tx.escrever('saida', '20-4');
  ok('saída invertida 20…4 -> 12 mA em 50 %', perto(roda(tr).mA, 12, 0.01));
  tr.tx.escrever('inicio', 200);
  ok('faixa 200…400 invertida -> 20 mA em 200 °C', perto(roda(tr).mA, 20, 0.02), tr.s.mA);
  tr.tx.escrever('saida', '4-20'); tr.tx.escrever('inicio', 0);
  ok('span menor que 10 K é recusado', tr.tx.escrever('fim', 5).ok === false);
  ok('offset fora de ±9,9 K é recusado', tr.tx.escrever('offset', 12).ok === false);
  tr.tx.escrever('offset', 2);
  ok('offset +2 K -> PV 202 °C', perto(roda(tr).tMedida, 202, 0.05));
  tr.tx.escrever('offset', 0); tr.tx.escrever('unidade', 'F');
  ok('unidade °F -> faixa vira 32…752 °F e PV 392 °F', tr.tx.p.inicio === 32 && tr.tx.p.fim === 752 && perto(roda(tr).pv, 392, 0.1), `${tr.tx.p.inicio}…${tr.tx.p.fim}, PV ${tr.s.pv.toFixed(1)}`);
  ok('em °F a corrente não muda', perto(tr.s.mA, 12, 0.01));
  tr.tx.escrever('unidade', 'C');
  tr.tx.comando('simular', 20);
  ok('simulação 20 mA', roda(tr, 1).mA === 20);
  tr.tx.comando('simular', 'fim');
  tr.tx.escrever('endereco', 3);
  ok('multidrop -> saída fixa em 4 mA', roda(tr, 1).mA === 4);
  tr.tx.escrever('endereco', 0);
  tr.laco.r = 700;
  amb.tFluido = amb.tAmb = 390;
  ok('carga de 700 Ω com 24 V -> corrente limitada a 17,86 mA', perto(roda(tr, 400).mA, 17.857, 0.01), tr.s.mA);
  ok('HART responde com 700 Ω', tr.tx.s.hart === true);
  tr.laco.r = 100; roda(tr, 6);
  ok('HART não responde com 100 Ω', tr.tx.s.hart === false);
  tr.laco.r = 250; tr.laco.ub = 10;
  ok('fonte de 10 V -> transmissor não liga (0 mA)', roda(tr, 1).mA === 0);
  tr.laco.ub = 24; amb.tFluido = amb.tAmb = 200;
  tr.tx.comando('codigo', 100);
  ok('bloqueado -> escrita recusada', tr.tx.escrever('fim', 300).ok === false);
  ok('bloqueado -> reset recusado', tr.tx.comando('reset', 182).ok === false);
  tr.tx.comando('codigo', 281);
  ok('código 281 libera', tr.tx.escrever('fim', 300).ok === true);
  ok('reset com código errado é recusado', tr.tx.comando('reset', 999).ok === false);
  tr.tx.comando('reset', 182);
  ok('reset 182 -> fábrica (Pt100, 3 fios, 0…100 °C)', tr.tx.p.fim === 100 && tr.tx.p.conexao === 3 && tr.tx.p.tag === '');
  ok('200 °C com faixa 0…100 -> saturado em 20,5 mA', roda(tr, 400).mA === 20.5);
  tr = novo({ sensor: 'C' });
  ok('código de pedido', tr.codigoPedido() === 'TR66-EBAEC6XCKHC0', tr.codigoPedido());
  ok('IL = U+T+N+41 = 449', tr.geometria().IL === 449);
}
console.log('\nQuadros HART');
{
  const { LinkHart } = require('../src/hart-quadros');
  const amb = { tFluido: 200, vel: 1, tAmb: 25 };
  const tr = new TR66({}, 200); tr.kClasse = 0; tr.tx.kExat = 0; tr.tx.kEnt = 0; tr.tx.kSai = 0;
  for (let i = 0; i < 8000; i++) tr.passo(0.05, amb);
  const L = new LinkHart(tr.tx), ult = () => L.log[L.log.length - 1];
  const chk = (q) => { const pre = q.findIndex((b) => b !== 0xff); return q.slice(pre, -1).reduce((x, y) => x ^ y, 0) === q[q.length - 1]; };
  L.executar({ tipo: 'cmd', cmd: 0 });
  ok('comando 0: 20 preâmbulos, endereço curto, delimitador 02', ult().req.slice(0, 20).every((b) => b === 0xff) && ult().req[20] === 0x02 && ult().req.length === 25);
  ok('comando 0: resposta traz fabricante 17 (0x11)', ult().resp[5] === 0x06 && ult().resp[12] === 0x11);
  ok('1ª resposta avisa "partida a frio" (bit 0x20)', (ult().resp[10] & 0x20) !== 0);
  L.executar({ tipo: 'cmd', cmd: 3 });
  const r3 = ult().resp;
  ok('comando 3: endereço longo, delimitadores 82 / 86', ult().req[5] === 0x82 && r3[5] === 0x86);
  ok('comando 3: corrente em ponto flutuante confere', perto(Buffer.from(r3.slice(15, 19)).readFloatBE(), tr.s.mA, 0.001), Buffer.from(r3.slice(15, 19)).readFloatBE().toFixed(3));
  ok('comando 3: unidade 32 (°C) e PV conferem', r3[19] === 32 && perto(Buffer.from(r3.slice(20, 24)).readFloatBE(), tr.s.pv, 0.01));
  ok('checksum (XOR) da pergunta e da resposta', chk(ult().req) && chk(r3));
  ok('faixa pequena demais -> código de resposta 14', L.executar({ tipo: 'escrever', param: 'fim', valor: 5 }).ok === false && ult().codigo === 14 && ult().resp[13] === 14);
  ok('fim acima do limite do sensor -> código 11', L.executar({ tipo: 'escrever', param: 'fim', valor: 2000 }).ok === false && ult().codigo === 11);
  L.executar({ tipo: 'comando', nome: 'codigo', arg: 100 });
  ok('bloqueado -> código 7 (proteção contra escrita)', L.executar({ tipo: 'escrever', param: 'filtro', valor: 2 }).ok === false && ult().codigo === 7);
  L.executar({ tipo: 'comando', nome: 'codigo', arg: 281 });
  ok('escrita aceita liga o bit "configuração alterada" (0x40)', L.executar({ tipo: 'escrever', param: 'filtro', valor: 2 }).ok && (L.estadoDispositivo() & 0x40) !== 0);
  L.executar({ tipo: 'comando', nome: 'simular', arg: 20 }); for (let i = 0; i < 20; i++) tr.passo(0.05, amb);
  ok('corrente fixa liga o bit 0x08 do estado', (L.estadoDispositivo() & 0x08) !== 0);
  tr.laco.r = 100; for (let i = 0; i < 20; i++) tr.passo(0.05, amb);
  ok('laço com 100 Ω: a pergunta sai e não volta resposta', L.executar({ tipo: 'cmd', cmd: 3 }).ok === false && ult().resp === null && ult().req.length > 0);
}
console.log(falhas ? `\n${falhas} teste(s) falharam\n` : '\nTudo certo.\n');
process.exit(falhas ? 1 : 0);
