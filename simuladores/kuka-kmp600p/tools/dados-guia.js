'use strict';
// Roda o núcleo em cenários e grava as séries e tabelas usadas pelo guia (tools/gerar-guia.py). Uso: node tools/dados-guia.js > /tmp/guia.json
const { Nucleo, KMP, CAMPOS, APPCASE } = require('../src/nucleo');
const { criarProgramaDemo } = require('../src/modbus/programa-demo');
const TG = require('../src/tags'); const M = require('../src/mapa');
function banco(comClp) {
  const n = new Nucleo(); const saidas = {}; let ent = {}, k = 0;
  const prog = criarProgramaDemo({ le: (x) => ent[x], escreve: (x, v) => { saidas[x] = v; } });
  const rodar = (s, cada) => { for (let t = 0; t < s - 1e-9; t += 0.002) { if (comClp && k % 10 === 0) { ent = n.saidasParaClp(); prog.scan(0.02); n.entradasClp(saidas); } k++; n.passo(0.002); if (cada && k % 25 === 0) cada(n, saidas); } };
  if (comClp) n.redeConectou();
  n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  return { n, rodar, saidas, pulso(b) { n.comando({ tipo: 'botao', k: b, v: true }); rodar(0.4); n.comando({ tipo: 'botao', k: b, v: false }); rodar(0.1); } };
}
const out = { tags: TG.tabelaDocs(), slave: TG.SLAVE, mapa: M.paraTela(), kmp: KMP, campos: CAMPOS, appcase: APPCASE };

// A) obstáculo parado no corredor: redução por níveis de campo
{ const { n, rodar } = banco(false); n.amr.x = 5; n.amr.y = 8; n.amr.noAtual = 1; n.amr.th = 0;
  n.comando({ tipo: 'obstaculo', x: 14.0, y: 8, forma: 'palete' }); n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' });
  const s = []; let tirou = false; rodar(26, (x) => { s.push([+x.t.toFixed(2), +x.amr.v.toFixed(3), x.campoAtual().frente, x.amr.dObst > 9 ? null : +x.amr.dObst.toFixed(3), x.amr.obst ? 1 : 0]); if (!tirou && x.amr.obst && x.t > 14) { tirou = true; x.comando({ tipo: 'obstaculo', acao: 'limpar' }); } });
  out.serieObst = s; }
// B) obstáculo que aparece dentro do campo: parada de segurança 1
{ const { n, rodar } = banco(false); n.amr.x = 5; n.amr.y = 8; n.amr.noAtual = 1; n.amr.th = 0; n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' });
  const s = []; let pos = false, t0 = 0, x0 = 0; rodar(9, (x) => { if (!pos && x.amr.v > 1.19 && x.amr.x > 7.5) { pos = true; t0 = x.t; x0 = x.amr.x; x.comando({ tipo: 'obstaculo', x: x.amr.x + 0.49 + 1.3, y: 8.05, forma: 'corpo' }); } s.push([+x.t.toFixed(2), +x.amr.v.toFixed(3), x.amr.campo ? 1 : 0, x.amr.paradaSeg ? 1 : 0, +x.amr.x.toFixed(3)]); });
  out.serieParada = { s, t0: +t0.toFixed(2), x0, xf: n.amr.x }; }
// C) W01 completo com o programa de demonstração
{ const { n, rodar, pulso, saidas } = banco(true); rodar(0.5); pulso('s1'); const ti = n.t; pulso('b1');
  const s = []; rodar(185, (x, o) => { const e = x.saidasParaClp(); s.push([+(x.t - ti).toFixed(2), +x.amr.v.toFixed(3), +(x.amr.lift * 1000).toFixed(1), e.AMR_PedeLinha ? 1 : 0, o.Libera_Linha ? 1 : 0, o.LM_Trava ? 1 : 0, o.LM_EsteiraLiga ? 1 : 0, o.Chama_Linha ? 1 : 0, e.LM_RackPresente ? 1 : 0, x.amr.appCase ? 1 : 0, x.amr.ultimoNo]); });
  const j = n.fleet.jobs[0]; out.w01 = { s, dur: Math.round(j.fim - j.inicio), callbacks: n.fleet.callbacks.map((c) => [c.t - ti, c.missionStatus, c.currentPosition]) }; }
// D) duração dos três fluxos, um de cada vez (planta parada para não haver outras chamadas)
{ out.duracoes = {}; for (const w of ['W01', 'W02', 'W03']) { const { n, rodar } = banco(true); n.planta.painel.s1 = true; rodar(0.4); n.planta.painel.s1 = false; n.fleet.criarDeWorkflow(w, 'PDA'); let i = 0; while (n.fleet.jobs[0].status < 30 && i++ < 400) rodar(1); const j = n.fleet.jobs[0]; out.duracoes[w] = { dur: Math.round(j.fim - j.inicio), dist: Math.round(n.amr.odometro), soc: +(95 - n.amr.soc).toFixed(1) }; } }
// E) bateria: 30 min de produção com recarga automática (tempo da bateria 20x)
{ const { n, rodar, pulso } = banco(true); n.fleet.cfg.autoCarga = true; n.fleet.cfg.standby = true; n.amr.soc = 62; rodar(0.5); pulso('s1');
  const s = []; let k = 0; rodar(1800, (x) => { if (k++ % 40 === 0) s.push([+x.t.toFixed(0), +x.amr.soc.toFixed(2), x.amr.carregando ? 1 : 0, x.fleet.atual && !x.fleet.atual.interno ? 1 : 0]); });
  out.serieBat = s; out.kpi = { montados: n.planta.linha.montados, semKit: n.planta.linha.semKit, pecas: n.planta.inj.produzidas, noChao: n.planta.inj.noChao, cel: n.planta.cel.feitas, jobs: n.planta.kpi.jobs, tParada: Math.round(n.planta.linha.tParada) }; }
// E2) uma pessoa na frente do AMR (modo Andar da tela ou óculos): parada de pé a 3,0 m e surgindo a 1,0 m, a 1,2 m/s
{ const cena = (dist) => { const { n, rodar } = banco(false); n.amr.x = 5; n.amr.y = 8; n.amr.noAtual = 1; n.amr.th = 0; n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' });
    let px = 0, fase = 0, t0 = 0, tPar = 0, tSai = 0, tVolta = 0, dPar = 0, seg = false, bump = false, yMax = 0, k = 0;
    rodar(40, (x) => { const a = x.amr; if (fase === 0 && a.v > 1.19 && a.x > 7.5) { fase = 1; px = a.x + 0.49 + dist + 0.22; t0 = x.t; }
      if (fase === 1) { if (k++ % 4 === 0) x.comando({ tipo: 'pessoa', id: 'pc', x: px, y: 8 }); if (a.paradaSeg) seg = true; if (a.bumper) bump = true; if (!tPar && Math.abs(a.v) < 0.001) { tPar = x.t; dPar = px - 0.22 - (a.x + 0.49); } if (tPar && x.t - tPar > 4) { fase = 2; tSai = x.t; x.comando({ tipo: 'pessoa', id: 'pc', sair: true }); } }
      if (fase === 2 && !tVolta && a.v > 0.05) tVolta = x.t; yMax = Math.max(yMax, Math.abs(a.y - 8)); });
    return { dist, tParar: +(tPar - t0).toFixed(2), dParada: +dPar.toFixed(2), seg, bump, tVolta: +(tVolta - tSai).toFixed(2), desvio: +yMax.toFixed(3) }; };
  out.pessoa = [cena(3.0), cena(1.0), cena(0.5)]; }
// F) distâncias de parada por nível (parada de segurança 1: reação 368 ms + frenagem a 1,25 m/s²)
out.paradas = ['vazio', 'carga'].map((k) => CAMPOS[k].map(([v, fr]) => ({ k, v, frente: fr, parada: +(v * KMP.tReacaoScanner + v * v / (2 * KMP.desacelSeg)).toFixed(3) })));
process.stdout.write(JSON.stringify(out));
