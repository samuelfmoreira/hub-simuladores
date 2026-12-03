/*
 * Roda a solução de exemplo de cada processo SEM tela e em tempo acelerado,
 * e mostra o placar da missão. Serve para conferir que nada quebrou depois de
 * mexer em um processo.
 *   node tools/testar-solucoes.js [processo] [segundos]
 * Ex.: node tools/testar-solucoes.js            (todos, tempos padrão)
 *      node tools/testar-solucoes.js cola 120
 */
'use strict';
const { Robo } = require('../src/robo.js');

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
  robo.modoRobo = 7; robo.modosJunta.fill(253); robo.modoFerramenta = 253; robo.modoSeg = 1;   // ligado, freios liberados, Normal
  robo.celula.trocar(id);
  robo.programa.carregar(robo.celula.solucao());
  robo.reg.inBool[1] = true;                      // CLP_Libera_Ciclo
  robo.programa.executar('pendant');
  const T = tArg || TEMPOS[id], DT = 0.002;
  for (let k = 0; k < T / DT; k++) robo.passo(DT);
  const c = robo.celula, m = c.def.missao(c);
  const ruim = m.filter(x => x.ruim).length, parado = robo.programa.estado !== 'executando' || robo.modoSeg !== 1;
  if (ruim || parado) falhas++;
  console.log(`\n== ${c.def.nome} — ${T} s simulados ${ruim || parado ? '  <<< CONFERIR' : '  OK'}`);
  console.log(`   programa: ${robo.programa.estado} · modo de segurança: ${robo.modoSeg} · produzidas: ${c.cont.produzidas} · quedas: ${c.cont.quedas}`);
  for (const x of m) console.log(`   ${x.ruim ? '✗' : x.ok ? '✓' : '·'} ${x.t}: ${x.v}`);
  for (const a of [...new Set(avisos)].slice(0, 8)) console.log('   ! ' + a);
}
process.exit(falhas ? 1 : 0);
