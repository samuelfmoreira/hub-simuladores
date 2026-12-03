/*
 * Modo "CLP comanda a célula", SEM tela e em tempo acelerado:
 * roda a solução de cada processo com a lógica do CLP virtual ligando robô e célula
 * (sem a rede; a rede é testada em tools/testar-modbus-celula.js).
 *   node tools/testar-celula-clp.js [processo] [segundos]
 */
'use strict';
const { Robo } = require('../src/robo.js');
const { logicaCLPCelula } = require('../src/clp-celula.js');

const TEMPOS = { pickplace: 90, paletizacao: 200, maquina: 200, visao: 120, cola: 120 };
const so = process.argv[2] && process.argv[2] !== 'todos' ? process.argv[2] : null;
const tArg = +process.argv[3] || 0;
let falhas = 0;

for (const id of Object.keys(TEMPOS)) {
  if (so && so !== id) continue;
  const robo = new Robo();
  const avisos = [];
  robo.on('log', (e) => { if (e.nivel !== 'info') avisos.push(`${e.nivel}: ${e.msg}`); });
  robo.on('popup', (p) => avisos.push(`popup: ${p.titulo || ''} ${p.msg || ''}`));
  robo.modoRobo = 7; robo.modosJunta.fill(253); robo.modoFerramenta = 253; robo.modoSeg = 1;
  const c = robo.celula;
  c.trocar(id); c.setLigacao('clp');
  robo.programa.carregar(c.solucao());
  robo.io.acoesEntrada.bin0 = 'iniciar'; robo.io.acoesSaida.bout1 = 'altaExecutando';
  robo.controleRemotoHabilitado = true; robo.remoto = true;
  const st = {}, T = tArg || TEMPOS[id], DT = 0.002;
  let tClp = 0, agora = 1e6, iniciou = false;
  for (let k = 0; k < T / DT; k++) {
    robo.passo(DT); agora += DT * 1000;
    if ((tClp += DT) >= 0.05) {          // ciclo do CLP: 50 ms
      tClp = 0;
      const sen = {}, num = {};
      for (const x of c.mapa) { if (x.tipo === 'di') sen[x.chave] = c.lerCelula(x); if (x.tipo === 'ir') num[x.chave] = c.lerCelula(x); }
      const r = logicaCLPCelula(st, { agora, marcha: true, modoRobo: robo.modoRobo, modoSeg: robo.modoSeg, executando: robo.reg.outBool[1], bout: robo.reg.outBool.slice(0, 16), sen, num, mapa: c.mapa });
      for (const [n, v] of Object.entries(r.regs)) robo.reg.porta[+n - 128] = v;
      r.bin.forEach((v, i) => { robo.reg.inBool[i] = v; });
      for (const x of c.mapa) if (x.tipo === 'coil' && x.chave in r.cmds) c.escreverCelula(x, r.cmds[x.chave]);
      if (robo.programa.estado === 'executando') iniciou = true;
    }
  }
  const m = c.def.missao(c);
  const ruim = m.filter(x => x.ruim).length, parado = robo.programa.estado !== 'executando' || robo.modoSeg !== 1;
  const diPerdida = robo.io.di.some(v => v);   // no modo CLP nenhum sensor pode chegar nas DI do robô
  if (ruim || parado || !iniciou || diPerdida || !c.cont.produzidas) falhas++;
  console.log(`\n== ${c.def.nome} [CLP comanda a célula] — ${T} s ${ruim || parado || !iniciou || diPerdida || !c.cont.produzidas ? '  <<< CONFERIR' : '  OK'}`);
  console.log(`   programa: ${robo.programa.estado} (${robo.programa.arvore.nome}) · iniciado pelo CLP: ${iniciou} · produzidas: ${c.cont.produzidas} · quedas: ${c.cont.quedas} · DI do robô usadas: ${diPerdida}`);
  for (const x of m) console.log(`   ${x.ruim ? '✗' : x.ok ? '✓' : '·'} ${x.t}: ${x.v}`);
  for (const a of [...new Set(avisos)].slice(0, 8)) console.log('   ! ' + a);
}
process.exit(falhas ? 1 : 0);
