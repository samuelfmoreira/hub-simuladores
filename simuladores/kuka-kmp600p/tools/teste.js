'use strict';
// Testes automáticos (rode com: node tools/teste.js ou TESTAR.bat). Termina com "0 falha(s)" quando está tudo certo.
// Cobrem: partida, movimento e limites do manual, campos de proteção, emergência, T1/T2, bateria, Fleet + CLP de
// demonstração (os três fluxos), os processos (extração, célula), estado seguro, API do Fleet, Modbus TCP pela rede e as missões.
const fs = require('fs'); const path = require('path');
const { Nucleo, KMP, CAMPOS } = require('../src/nucleo');
const { criarProgramaDemo } = require('../src/modbus/programa-demo');
const { criarDemonstracao } = require('../src/demonstracao');
const { criarClpModbusFalso } = require('../src/modbus/clp-modbus-fake');
const { createModbusClient } = require('../src/modbus/modbus-client');
const TG = require('../src/tags'); const M = require('../src/mapa');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok ' : 'FALHA'}  ${msg}`); if (!cond) falhas++; };
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
// banco de teste: núcleo + programa de demonstração do CLP rodando a cada 20 ms (como o CLP falso faz pela rede)
function banco(o = {}) {
  const n = new Nucleo(); const saidas = {}; let ent = {}, k = 0, clp = o.clp !== false;
  const prog = criarProgramaDemo({ le: (x) => ent[x], escreve: (x, v) => { saidas[x] = v; } });
  const rodar = (s, cada) => { for (let t = 0; t < s - 1e-9; t += 0.002) { if (clp && k % 10 === 0) { ent = n.saidasParaClp(); prog.scan(0.02); n.entradasClp(saidas); } k++; n.passo(0.002); if (cada) cada(n); } };
  const ate = (cond, max = 400) => { for (let i = 0; i < max * 10; i++) { if (cond(n)) return true; rodar(0.1); } return false; };
  if (clp) n.redeConectou();
  const pulso = (b) => { n.comando({ tipo: 'botao', k: b, v: true }); rodar(0.4); n.comando({ tipo: 'botao', k: b, v: false }); rodar(0.1); };
  return { n, rodar, ate, pulso, saidas, prog, pararClp() { clp = false; n.redeCaiu(); for (const k of Object.keys(saidas)) delete saidas[k]; }, ligarClp() { if (!clp) { clp = true; n.redeConectou(); } }, clpLigado: () => clp };
}

console.log('--- 1. Partida pelo painel traseiro (manual 8.1 e 8.2)');
{ const { n, rodar } = banco({ clp: false });
  ok(n.led().cor === 'apagada' && n.fleet.statusRobo() === 2, 'desligada: fita apagada e offline (2) no Fleet');
  n.comando({ tipo: 'standby' }); n.comando({ tipo: 'iniciar' }); rodar(3); ok(n.led().cor === 'amarela' && n.amr.energia === 'boot', 'inicializando: fita amarela contínua');
  rodar(3.1); ok(n.amr.energia === 'on' && n.amr.modo === null, 'inicialização termina em 6 s e espera a confirmação do modo');
  n.comando({ tipo: 'iniciar' }); rodar(0.2); ok(n.amr.modo === 'AUT' && n.amr.localizado && n.led().cor === 'verde' && n.led().modo === 'fixo', 'Iniciar confirma o automático: posicionada sobre o QR, fita verde contínua');
  ok(n.fleet.statusRobo() === 3, 'Fleet: robô livre (status 3)'); }

console.log('--- 2. Movimento e limites (manual 4.1)');
{ const { n, rodar, ate } = banco({ clp: false }); n.comando({ tipo: '_pronto', soc: 90 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  n.fleet.api('robotMove', { robotId: '1', nodeCode: 'M001-A001-7' });
  let vmax = 0, amax = 0, wmax = 0, va = 0; rodar(60, (x) => { vmax = Math.max(vmax, Math.abs(x.amr.v)); wmax = Math.max(wmax, Math.abs(x.amr.w)); if (Math.abs(x.amr.v) > 0.05 && Math.abs(va) > 0.05) amax = Math.max(amax, Math.abs(x.amr.v - va) / 0.002); va = x.amr.v; if (x.fleet.pedidos.PORTA) x.clp = { Libera_Porta: true, PT_Abre: true }; });
  ok(ate((x) => !x.fleet.atual, 60) && perto(n.amr.x, 22.8, 0.005) && perto(n.amr.y, 8, 0.005), `chega ao nó 7 com precisão de QR (±5 mm): X ${(n.amr.x * 1000).toFixed(1)} mm, Y ${(n.amr.y * 1000).toFixed(1)} mm`);
  ok(vmax <= 1.2 + 1e-6 && vmax > 1.15, `velocidade programada no corredor: ${vmax.toFixed(2)} m/s`);
  ok(amax <= KMP.acelVazio + 0.01, `aceleração sem carga não passa de 0,8 m/s² (${amax.toFixed(2)})`);
  ok(wmax <= KMP.wMax + 1e-6 && wmax > 0.55, `giro limitado a 35 °/s (${(wmax * 180 / Math.PI).toFixed(1)} °/s)`);
  ok(n.nivelCampo(1.0, true) === 2 && CAMPOS.carga[2][1] === 1.148 && n.nivelCampo(1.0, false) === 2 && CAMPOS.vazio[3][1] === 2.747, 'tabela dos campos de proteção por velocidade igual à do manual (3.4.2)'); }

console.log('--- 3. Elevação de 80 mm em 3 s e detecção de carga');
{ const { n, rodar } = banco({ clp: false }); n.comando({ tipo: '_pronto' }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  const r = n.rackPorCodigo('100002'); r.no = 10; r.x = n.amr.x; r.y = n.amr.y; n.amr.liftAlvo = 0.08;
  rodar(2.9); ok(n.amr.lift < 0.08, 'aos 2,9 s ainda subindo'); rodar(0.2); ok(n.amr.lift === 0.08, 'curso completo em 3 s');
  ok(n.amr.rack === '100002' && n.amr.comCarga, 'pegou o rack e os interruptores de proximidade indicam "com carga"');
  n.amr.liftAlvo = 0; rodar(3.1); ok(!n.amr.rack && !n.amr.comCarga && r.no === 10, 'abaixou e soltou o rack no nó'); }

console.log('--- 4. Sistema de detecção de pessoas (manual 3.4.2 e 3.4.3)');
{ const { n, rodar, ate } = banco({ clp: false }); n.comando({ tipo: '_pronto' }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' });
  ate((x) => x.amr.x > 6 && Math.abs(x.amr.y - 8) < 0.02 && x.amr.v > 1.1, 60);
  n.comando({ tipo: 'obstaculo', x: n.amr.x + 3.2, y: 8, forma: 'corpo' });
  ok(ate((x) => x.amr.obst && Math.abs(x.amr.v) < 0.001, 20), 'obstáculo a 3,2 m: reduz por níveis e para (fita roxa)');
  ok(!n.amr.bumper && !n.amr.paradaSeg && n.amr.dObst > 0.34, `parou sem violar o campo, a ${(n.amr.dObst * 1000).toFixed(0)} mm do obstáculo`);
  ok(n.led().cor === 'roxa', 'fita de LED roxa: obstáculo na trajetória');
  n.comando({ tipo: 'obstaculo', acao: 'limpar' }); ok(ate((x) => x.amr.v > 0.5, 10), 'obstáculo retirado: segue sozinho');
  // obstáculo que aparece dentro do campo: parada de segurança 1 após o tempo de reação de 368 ms
  ate((x) => x.amr.v > 1.1, 20); const x0 = n.amr.x; n.comando({ tipo: 'obstaculo', x: n.amr.x + 0.49 + 1.3, y: 8.05, forma: 'corpo' });
  rodar(0.36); ok(!n.amr.paradaSeg, 'antes de 368 ms a reação ainda não começou'); rodar(0.03); ok(n.amr.paradaSeg && n.led().cor === 'vermelha', 'aos 368 ms: parada de segurança 1, fita vermelha');
  ate((x) => Math.abs(x.amr.v) < 0.001, 5); const dist = n.amr.x - x0, esperado = 1.2 * 0.378 + 1.2 * 1.2 / (2 * 1.25);
  ok(dist > 0.3 && dist <= esperado + 0.02, `distância de parada ${dist.toFixed(2)} m, dentro do pior caso de reação + frenagem a 1,25 m/s² (${esperado.toFixed(2)} m)`);
  ok(!n.amr.bumper, 'parou antes de tocar o obstáculo');
  n.comando({ tipo: 'obstaculo', acao: 'limpar' }); rodar(1.2); ok(!n.amr.paradaSeg, 'campo livre por 1 s: confirmação automática'); }

console.log('--- 5. Parada de emergência e reset de 2 s (manual 3.4.1 e 8.1)');
{ const { n, rodar, ate } = banco({ clp: false }); n.comando({ tipo: '_pronto' }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' }); ate((x) => x.amr.v > 1.1 && Math.abs(x.amr.y - 8) < 0.02, 60);
  n.comando({ tipo: 'estop', i: 0, v: true }); const t0 = n.t; ate((x) => Math.abs(x.amr.v) < 0.001, 5);
  ok(perto(n.t - t0, 1.2 / 1.25, 0.15), `freia a 1,25 m/s²: parou em ${(n.t - t0).toFixed(2)} s`); ok(n.fleet.statusRobo() === 7 && n.led().cor === 'vermelha', 'Fleet: anormal (7); fita vermelha');
  n.comando({ tipo: 'reset', v: true }); rodar(2.2); n.comando({ tipo: 'reset', v: false }); ok(n.amr.precisaReset, 'reset recusado com o botão ainda pressionado');
  n.comando({ tipo: 'estop', i: 0, v: false }); rodar(0.1); ok(n.led().cor === 'amarela' && n.led().modo === 'flash', 'botão solto: fita amarela pedindo reset');
  n.comando({ tipo: 'reset', v: true }); rodar(1.5); ok(n.amr.precisaReset, 'reset de 1,5 s ainda não vale'); rodar(0.6); n.comando({ tipo: 'reset', v: false });
  ok(!n.amr.precisaReset, 'reset de 2 s aceito'); ok(ate((x) => x.amr.v > 0.5, 5), 'a missão continua sozinha'); }

console.log('--- 6. Modo de manutenção T1/T2 e posicionamento por QR (manual 8.4 e 13.2)');
{ const { n, rodar } = banco({ clp: false }); n.comando({ tipo: '_pronto' }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  n.comando({ tipo: 'chave', v: 'MAN' }); n.comando({ tipo: 'iniciar' }); ok(n.amr.modo === 'MAN' && n.fleet.statusRobo() === 2, 'manutenção: offline no Fleet');
  n.comando({ tipo: 'pend', cabo: true, jy: 1 }); rodar(1); ok(n.amr.v === 0, 'sem o homem morto na posição central não anda');
  n.comando({ tipo: 'pend', habilita: 1 }); rodar(1.5); ok(perto(n.amr.v, KMP.vT1, 1e-6), 'T1: 0,2 m/s');
  n.comando({ tipo: 'pend', t2: true }); rodar(1.5); ok(perto(n.amr.v, KMP.vT2, 1e-6), 'T2: 0,6 m/s');
  n.comando({ tipo: 'pend', habilita: 2 }); rodar(1.5); ok(n.amr.v === 0, 'posição de pânico: para');
  n.comando({ tipo: 'pend', habilita: 0, jy: 0, t2: false }); ok(!n.amr.sobreQR, 'saiu de cima do código QR');
  n.comando({ tipo: 'chave', v: 'AUT' }); n.comando({ tipo: 'iniciar' }); ok(n.amr.modo === 'AUT' && !n.amr.localizado && n.led().cor === 'azul' && n.fleet.statusRobo() === 7, 'automático fora do QR: não posicionada, fita azul');
  n.comando({ tipo: 'chave', v: 'MAN' }); n.comando({ tipo: 'iniciar' }); n.amr.x = 3.95; n.amr.y = 12; rodar(0.2);
  ok(n.amr.sobreQR && n.led().cor === 'branca', 'de volta sobre um QR: fita branca');
  n.comando({ tipo: 'chave', v: 'AUT' }); n.comando({ tipo: 'iniciar' }); ok(n.amr.localizado && n.fleet.statusRobo() === 3, 'automático sobre o QR: posicionada, livre no Fleet');
  n.fleet.api('robotMove', { robotId: '1', nodeCode: 'PK1' }); rodar(25); ok(n.amr.noAtual === 9, 'a partir de um QR entre dois nós o Fleet replaneja e chega ao destino'); }

console.log('--- 7. Bateria LiFePO4 48 V / 24 Ah (manual 4.1)');
{ const { n, rodar } = banco({ clp: false }); n.cfg.escalaBateria = 1; n.comando({ tipo: '_pronto', soc: 100 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false; n.amr.x = 9.5; n.amr.y = 8; n.amr.noAtual = 2;
  rodar(360); ok(perto(100 - n.amr.soc, 95 / 15 / 10, 0.02), `inativo: ${((100 - n.amr.soc) * 10).toFixed(2)} % por hora (manual: 95 % em 15 h = 6,33 %/h)`);
  const m = new Nucleo(); m.cfg.escalaBateria = 60; m.comando({ tipo: '_pronto', soc: 10 }); m.fleet.cfg.ocioso = 80; const r2 = (s) => { for (let t = 0; t < s; t += 0.002) m.passo(0.002); };
  r2(5); ok(m.amr.carregando && m.led().cor === 'verde' && m.led().modo === 'pulsa', 'ociosa abaixo do Idle Level na estação: recarga automática, fita verde pulsando');
  ok(perto(m.amr.corrente, 12, 0.01), 'corrente nominal de recarga: 12 A'); const t0 = m.t; let lim = 0; while (m.amr.soc < 99.9 && lim++ < 400) r2(1);
  ok((m.t - t0) * 60 / 3600 < 2.3, `10 % → 100 % em ${((m.t - t0) * 60 / 3600).toFixed(2)} h (manual: menos de 2 h até a fase final)`);
  ok(m.ledsBateria().join() === 'off,on,on,on,on,on', 'indicadores da bateria: 81–100 %'); }

console.log('--- 8. Fleet + CLP de demonstração: os três fluxos de trabalho');
{ const b = banco(); const { n, rodar, ate, pulso } = b; n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  rodar(0.5); ok(!n.planta.linha.ligada && !b.saidas.H1_Verde, 'antes do S1 o sistema está desligado');
  pulso('s1'); ok(b.saidas.H1_Verde && n.planta.linha.ligada && n.planta.inj.habilitada, 'S1 liga o sistema: torre verde, esteira e injetora em marcha');
  pulso('b1'); ok(n.fleet.jobs.some((j) => j.wf === 'W01' && j.origem === 'DEVICE'), 'B1 → Chama_Linha → evento de dispositivo cria o job do W01');
  ok(b.saidas.L1_Chamada_Linha, 'lâmpada da botoeira acesa enquanto a chamada está pendente');
  let viol = 0, vCarga = 0; ok(ate((x) => { if (x.amr.paradaSeg) viol++; if (x.amr.rack) vCarga = Math.max(vCarga, Math.abs(x.amr.v)); return x.fleet.jobs[0].status >= 30; }, 300) && n.fleet.jobs[0].status === 30, `W01 completo em ${Math.round(n.fleet.jobs[0].fim - n.fleet.jobs[0].inicio)} s`);
  ok(viol === 0, 'nenhuma violação de campo de proteção no percurso'); ok(vCarga <= 1.0 + 1e-6 && vCarga > 0.9, `com carga anda na velocidade programada (${vCarga.toFixed(2)} m/s, limite do manual 1,5)`);
  ok(n.rackNoNo(25).codigo === '100002' && n.rackNoNo(22).codigo === '100001', 'racks trocados: o cheio foi para a linha, o vazio para o supermercado');
  const cb = n.fleet.callbacks.map((c) => c.missionStatus).join(' ');
  ok(/^MOVE_BEGIN ARRIVED UP_CONTAINER MOVE_BEGIN ARRIVED DOWN_CONTAINER MOVE_BEGIN ARRIVED UP_CONTAINER MOVE_BEGIN ARRIVED DOWN_CONTAINER COMPLETED$/.test(cb), 'callbacks de status na ordem do manual do Fleet (7.1.8)');
  pulso('b2'); ok(ate((x) => x.fleet.jobs.some((j) => j.wf === 'W02' && j.status === 30), 700), 'W02 completo: atravessou a porta duas vezes com o rack');
  ok(n.planta.inj.noChao === 0 && !n.planta.porta.falha, 'nenhuma peça no chão e a porta não bateu no AMR');
  rodar(4); ok(n.planta.porta.pos === 0 || n.planta.porta.pos < 0.5, 'a porta fecha depois que o AMR passa');
  pulso('b3'); ok(ate((x) => x.fleet.jobs.some((j) => j.wf === 'W03' && j.status === 30), 700), 'W03 completo: entrou na célula com muting');
  ok(!n.planta.cel.falha, 'a cortina de luz não derrubou a célula'); }

console.log('--- 8b. Processos: robô de extração, célula com garra dupla e corpos fixos');
{ const b = banco(); const { n, rodar, ate, pulso } = b; n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false; rodar(0.5); pulso('s1');
  const nv0 = n.rackNoNo(27).nivel; ok(ate((x) => x.planta.inj.pecas.length === 1, 14) && n.planta.inj.pecas[0].s < 0, 'injetora: ao abrir o molde a peça fica com o robô de extração (s < 0)');
  rodar(2.9); ok(n.planta.inj.pecas[0].s < 0 && n.rackNoNo(27).nivel === nv0, 'aos 2,9 s a peça ainda está na garra'); rodar(0.2); ok(n.planta.inj.pecas[0].s >= 0, 'aos 3 s o robô solta a peça na esteira de saída');
  rodar(2.1); ok(n.rackNoNo(27).nivel > nv0, '2 s depois a peça cai no contentor');
  const C = n.planta.cel, r = n.rackNoNo(26), n0 = Math.round(r.nivel * 16), f0 = C.feitas; let t0 = null, tPega = 0, tLeva = 0, tVolta = 0, idxVolta = null;
  ok(ate((x) => x.planta.cel.fase === 'pega', 40), 'célula: o robô parte para pegar a peça bruta'); const idx = C.idx; t0 = n.t;
  ate((x) => x.planta.cel.fase === 'leva', 10); tPega = n.t - t0; t0 = n.t; ate((x) => x.planta.cel.fase === 'volta', 10); tLeva = n.t - t0; t0 = n.t; idxVolta = C.idx; ate((x) => x.planta.cel.fase === 'casa', 10); tVolta = n.t - t0;
  ok(perto(tPega, 3, 0.05) && perto(tLeva, 5, 0.05) && perto(tVolta, 4, 0.05), `tempos do robô: pega ${tPega.toFixed(1)} s, leva ${tLeva.toFixed(1)} s, volta ${tVolta.toFixed(1)} s (12 s)`);
  ok(idxVolta === idx && idx === n0 - 1, 'na volta o robô devolve a peça pronta no mesmo ninho de onde tirou a bruta'); ok(perto(C.tMaq, 33, 0.1) && C.idx === -1, 'a máquina usina por 33 s (45 s por peça, 12 min por bandeja)');
  ok(Math.round(r.nivel * 16) === n0 - 1 && C.feitas === f0 + 1, 'uma peça bruta a menos na bandeja e uma pronta contada');
  const nomes = n.fixos.map((f) => f.nome); ok(['posto do robô da linha', 'bancada colaborativa', 'gabinete do robô', 'secador de granulado', 'termorregulador', 'estante do supermercado', 'porta-paletes'].every((k) => nomes.includes(k)), 'o que foi desenhado no piso existe como obstáculo para os scanners');
  const livre = M.NOS.every((k) => !n.fixos.some((f) => k.x > f.r[0] - 0.3 && k.x < f.r[2] + 0.3 && k.y > f.r[1] - 0.3 && k.y < f.r[3] + 0.3 && !/parede|divis/.test(f.nome))); ok(livre, 'nenhum nó do mapa fica a menos de 0,3 m de máquina ou mobiliário'); }

console.log('--- 8d. Pessoa andando pela fábrica (modo Andar da tela e óculos de realidade virtual)');
{ // a pessoa atravessa o corredor na frente do AMR a 1,2 m/s: ele reduz, para e segue quando ela sai
  const { n, rodar } = banco({ clp: false }); n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false;
  n.amr.x = 5; n.amr.y = 8; n.amr.noAtual = 1; n.amr.th = 0; n.fleet.api('robotMove', { robotId: '1', nodeCode: '4' });
  let px = 0, fase = 0, tF = 0, dMin = 9, yMax = 0, vMax = 0, parou = false, tParou = 0, voltou = false, k = 0;
  rodar(30, (x) => { const a = x.amr; if (fase === 0 && a.v > 1.19 && a.x > 7.5) { fase = 1; px = a.x + 0.49 + 3.0; tF = x.t; }
    if (fase === 1) { if (k++ % 50 === 0) x.comando({ tipo: 'pessoa', id: 'pc', x: px, y: 8 }); dMin = Math.min(dMin, px - 0.22 - (a.x + 0.49)); if (!parou && Math.abs(a.v) < 0.001) { parou = true; tParou = x.t; } if (parou && x.t - tParou > 4) { fase = 2; tF = x.t; x.comando({ tipo: 'pessoa', id: 'pc', sair: true }); } }
    if (fase === 2 && a.v > 0.5) voltou = true; yMax = Math.max(yMax, Math.abs(a.y - 8)); vMax = Math.max(vMax, a.v); });
  ok(parou && dMin > 0.05, `pessoa parada 3,0 m à frente a 1,2 m/s: o AMR parou a ${dMin.toFixed(2)} m das pernas, sem encostar`);
  ok(voltou && n.planta.pessoas.length === 0, 'a pessoa saiu: o AMR voltou a andar sozinho');
  ok(yMax < 0.02, `o AMR não desvia: ficou na linha dos códigos QR (desvio máximo ${(yMax * 1000).toFixed(0)} mm)`);
  // some sozinha se a tela ou o óculos param de dar notícia
  n.comando({ tipo: 'pessoa', id: 'abc123', x: 3, y: 3 }); rodar(1.0); const tinha = n.planta.pessoas.length; rodar(1.0); ok(tinha === 1 && n.planta.pessoas.length === 0, 'pessoa sem notícia há mais de 1,5 s some da fábrica');
  for (let i = 0; i < 9; i++) n.comando({ tipo: 'pessoa', id: 'p' + i + 'xyz', x: 2 + i * 0.5, y: 3 }); ok(n.planta.pessoas.length === 8, 'no máximo 8 pessoas ao mesmo tempo');
  for (let i = 0; i < 9; i++) n.comando({ tipo: 'pessoa', id: 'p' + i + 'xyz', sair: true });
  ok(!n.comando({ tipo: 'pessoa', id: 'zz', x: 'a', y: 2 }).ok, 'posição inválida é recusada'); }
{ // a pessoa corta a fotocélula da porta e a cortina de luz da célula
  const { n, rodar } = banco({ clp: false }); rodar(0.2); const liv = n.retrato().planta.porta.fotocelulaLivre, cort = n.planta.cel.cortinaLivre;
  n.comando({ tipo: 'pessoa', id: 'pc', x: M.SALA.divisoria, y: (M.SALA.portaY0 + M.SALA.portaY1) / 2 }); rodar(0.2); const naPorta = n.retrato().planta.porta.fotocelulaLivre;
  n.comando({ tipo: 'pessoa', id: 'pc', x: 16.4, y: 5.4 }); rodar(0.2); const naCortina = n.planta.cel.cortinaLivre;
  ok(liv && !naPorta, 'pessoa no vão da porta: a fotocélula acusa (a porta não fecha em cima dela)');
  ok(cort && !naCortina, 'pessoa na entrada da célula: a cortina de luz é interrompida'); }

console.log('--- 8c. Modelos dos robôs trazidos do HUB (KR 10, GP25, UR5e)');
{ const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'public', 'modelos');
  for (const [arq, elos, minTri] of [['kr10_r1100_2.bin', ['base', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6'], 20000], ['gp25.bin', ['base', 's', 'l', 'u', 'r', 'b', 't'], 20000], ['ur5e.bin', ['base', 'shoulder', 'upperarm', 'forearm', 'wrist1', 'wrist2', 'wrist3'], 20000]]) {
    const buf = fs.readFileSync(path.join(dir, arq)), n = buf.readUInt32LE(0), cab = JSON.parse(buf.slice(4, 4 + n).toString('utf8')), ini = 4 + n; let tri = 0, dentro = true;
    for (const e of cab.elos) for (const g of e.grupos) { tri += g.ni / 3; const fim = ini + g.oIdx + g.ni * (g.idx === 'u16' ? 2 : 4); if (fim > buf.length || ini + g.oPos + g.nv * 6 > buf.length) dentro = false; }
    ok(elos.every((k) => cab.elos.some((e) => e.nome === k)) && dentro && tri > minTri, `${arq}: ${cab.elos.length} elos, ${Math.round(tri / 1000)} mil triângulos, dados íntegros`); }
  ok(['LICENSE-kuka_robot_descriptions.txt', 'LICENSE-motoman_gp25_support.txt', 'LICENSE-ur_description.txt', 'LEIA-ME.txt'].every((f) => fs.existsSync(path.join(dir, f))), 'licenças e origem dos modelos acompanham o pacote'); }

console.log('--- 9. Erros de programa do CLP e estado seguro');
{ const b = banco({ clp: false }); const { n, rodar, ate } = b; n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false; n.clpConectado = true;
  n.fleet.criarDeWorkflow('W01', 'PDA'); ate((x) => x.fleet.pedidos.LINHA, 60); rodar(2);
  ok(n.fleet.atual.status === 25 && /Libera_Linha/.test(n.fleet.atual.msg) && Math.abs(n.amr.v) < 1e-6, 'sem Libera_Linha o AMR espera no nó 16 e o job fica "Waiting" (25)');
  n.clp = { Libera_Linha: true, LM_Trava: true }; ate((x) => !!x.amr.erro, 60);
  ok(n.amr.erro && n.amr.erro.cod === 'LIFT' && n.fleet.atual.status === 50, 'liberou com o rack travado: erro de elevação e job em aviso (50)');
  n.clp = { Libera_Linha: true }; ok(!n.fleet.api('recoverMission', { robotId: '1' }).success, 'recuperar antes do reset é recusado');
  n.comando({ tipo: 'reset', v: true }); rodar(2.1); n.comando({ tipo: 'reset', v: false }); ok(n.fleet.api('recoverMission', { robotId: '1' }).success && n.fleet.atual.status === 20, 'reset + recoverMission: o job volta a executar');
  ok(ate((x) => !!x.amr.rack, 20), 'agora levanta o rack');
  const c = banco(); c.n.comando({ tipo: '_pronto', soc: 95 }); c.n.fleet.cfg.autoCarga = false; c.pulso('s1'); c.rodar(1); ok(c.n.planta.linha.ligada, 'com o CLP: esteira ligada');
  c.pararClp(); c.rodar(0.5); ok(!c.n.planta.linha.ligada && !c.n.planta.inj.habilitada && Object.keys(c.n.clp).length === 0, 'rede caiu: saídas do CLP em 0 (estado seguro)');
  // célula sem muting: a cortina derruba o robô
  const d = banco({ clp: false }); d.n.comando({ tipo: '_pronto', soc: 95 }); d.n.fleet.cfg.autoCarga = false; d.n.fleet.cfg.standby = false; d.n.clpConectado = true; d.n.clp = { Libera_Celula: true, CEL_RoboHabilita: true };
  d.n.fleet.criarDeWorkflow('W03', 'PDA'); d.ate((x) => !!x.planta.cel.falha, 120); ok(/Cortina/.test(d.n.planta.cel.falha), 'entrar na célula sem muting interrompe a cortina e atua a segurança'); }

console.log('--- 10. API KUKA-interface (manual do Fleet, cap. 7)');
{ const { n, rodar, ate } = banco({ clp: false }); n.comando({ tipo: '_pronto', soc: 95 }); n.fleet.cfg.autoCarga = false; n.fleet.cfg.standby = false; const F = n.fleet;
  const base = { orgId: 'UNIVERSAL', requestId: 'r1', missionType: 'MOVE' };
  ok(F.api('submitMission', Object.assign({}, base, { missionData: [{ sequence: 1, position: 'M001-A001-3', type: 'NODE_POINT' }] })).code === '100404', 'sem missionCode: erro 100404');
  ok(F.api('submitMission', Object.assign({ missionCode: 'm1' }, base, { missionData: [{ sequence: 1, position: 'M001-A001-99', type: 'NODE_POINT' }] })).code === '100204', 'nó inexistente: erro 100204');
  ok(F.api('submitMission', Object.assign({ missionCode: 'm1' }, base, { missionData: [{ sequence: 1, position: 'M001-A001-3', type: 'NODE_POINT', passStrategy: 'MANUAL' }, { sequence: 2, position: 'M001-A001-1', type: 'NODE_POINT' }] })).success, 'missão MOVE aceita');
  ok(F.api('submitMission', Object.assign({ missionCode: 'm1' }, base, { missionData: [{ sequence: 1, position: '3', type: 'NODE_POINT' }] })).code === '100409', 'missionCode repetido: erro 100409');
  ok(ate((x) => F.callbacks.some((c) => c.missionStatus === 'WAITFEEDBACK'), 60) && F.atual.status === 25, 'passStrategy MANUAL: espera no nó 3 com WAITFEEDBACK');
  const rq = F.api('robotQuery', {}).data[0]; ok(rq.status === 4 && rq.nodeCode === 'M001-A001-3' && rq.robotType === 'KMP600P' && rq.reliability === 1, 'robotQuery devolve status, nó e confiabilidade');
  ok(F.api('operationFeedback', { requestId: 'r2', missionCode: 'm1' }).success && ate((x) => !F.atual, 60) && n.amr.noAtual === 1, 'operationFeedback libera e a missão termina no nó 1');
  ok(F.api('jobQuery', { jobCode: 'm1' }).data[0].status === 30, 'jobQuery: status 30 (Complete)');
  F.api('robotMove', { robotId: '1', nodeCode: '7' }); rodar(3); ok(F.api('missionCancel', { requestId: 'r3', missionCode: F.atual.code, cancelMode: 'FORCE' }).success, 'missionCancel FORCE aceito');
  rodar(3); ok(Math.abs(n.amr.v) < 1e-6 && !F.atual, 'o AMR para onde está');
  F.api('robotMove', { robotId: '1', nodeCode: 'PK1' }); ok(ate((x) => x.amr.noAtual === 9 && !F.atual, 60), 'e uma nova missão parte do meio do corredor e chega');
  ok(F.api('containerQueryAll', { mapCode: 'M001' }).data.length === 6, 'containerQueryAll lista os 6 racks'); }

console.log('--- 11. Modbus TCP pela rede (o simulador é o cliente, como o ECS do Fleet)');
(async () => {
  const clp = criarClpModbusFalso({ port: 15021, host: '127.0.0.1', demo: false }); await clp.iniciar();
  const cli = createModbusClient({ host: '127.0.0.1', port: 15021, unitId: 1, periodoMs: 50 }); const lidos = {}; cli.on('leitura', (l) => { lidos[l.tag] = l.valor; });
  await cli.conectar(); ok(cli.status().conectado, 'conecta no servidor Modbus do CLP');
  const n = new Nucleo(); n.comando({ tipo: '_pronto', soc: 86.5 }); const s = n.saidasParaClp();
  await cli.escrever(TG.doSim.map((t) => ({ tag: t.nome, valor: s[t.nome] })));
  ok(clp.coils[1] === true && clp.coils[3] === true && clp.coils[0] === false, 'coils: S2_Desliga_NF e S0_Emerg_NF em 1 (contatos NF), S1_Liga em 0');
  ok(clp.holding[2] === 8650 && clp.holding[1] === 3 && clp.holding[3] === 10, 'holding: AMR_Bateria = 8650 (86,50 %), AMR_Status = 3, AMR_No = 10');
  clp.escreve('PT_Abre', true); clp.escreve('Libera_Porta', true); clp.escreve('HB_CLP', 1234); await new Promise((r) => setTimeout(r, 200));
  ok(lidos.PT_Abre === true && lidos.Libera_Porta === true && lidos.HB_CLP === 1234 && lidos.Chama_Linha === false, 'lê os discrete inputs e o input register do CLP');
  ok(TG.codesys(TG.porNome.S1_Liga) === '%IX20.0' && TG.codesys(TG.porNome.Chama_Linha) === '%QX2.0' && TG.codesys(TG.porNome.AMR_Bateria) === '%IW2' && TG.codesys(TG.porNome.HB_CLP) === '%QW0', 'endereços do CODESYS conferem com as quantidades do Slave Device');
  ok(new Set(TG.TAGS.map((t) => t.mb.t + t.mb.a)).size === TG.TAGS.length, 'nenhum endereço repetido na tabela de variáveis');
  ok(fs.readFileSync(path.join(__dirname, '..', 'docs', 'GVL_SIM.st'), 'utf8').split('AT %').length - 1 === TG.TAGS.length, 'GVL_SIM.st em dia com a tabela de variáveis');
  await cli.desconectar(); await clp.parar();

  console.log('--- 12. Missões de treino');
  const fonte = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'missoes.js'), 'utf8').replace('export const MISSOES', 'const MISSOES') + '\nmodule.exports = MISSOES;';
  const modulo = { exports: {} }; new Function('module', fonte)(modulo); const MISSOES = modulo.exports, feitas = new Set(), mem = {};
  const b = banco(); const m = b.n; const S = () => Object.assign(m.retrato(), { rede: { conectado: true, clpParado: false, hbClp: 5 } });
  const ver = () => { const s = S(); for (const x of MISSOES) if (!feitas.has(x.id)) { try { if (x.check(s, mem)) feitas.add(x.id); } catch (e) { /* ainda não */ } } };
  const roda = (seg) => { for (let i = 0; i < seg * 5; i++) { b.rodar(0.2); ver(); } }; const ate2 = (cond, max) => { for (let i = 0; i < max * 5 && !cond(); i++) { b.rodar(0.2); ver(); } };
  m.fleet.cfg.autoCarga = false; m.fleet.cfg.standby = false;
  // 1) liga a KMP, manda até o nó 1, modo de manutenção com reposicionamento, recarga automática (ainda sem o sistema ligado)
  m.comando({ tipo: 'standby' }); m.comando({ tipo: 'iniciar' }); roda(6.2); m.comando({ tipo: 'iniciar' }); roda(0.4); m.comando({ tipo: 'bateria', v: 95 });
  m.fleet.api('robotMove', { robotId: '1', nodeCode: '1' }); ate2(() => !m.fleet.atual && m.amr.noAtual === 1, 60);
  m.comando({ tipo: 'chave', v: 'MAN' }); m.comando({ tipo: 'iniciar' }); m.comando({ tipo: 'pend', cabo: true, habilita: 1, jy: 1 }); roda(2); m.comando({ tipo: 'pend', jy: -1 }); roda(1);
  ate2(() => m.amr.sobreQR, 10); m.comando({ tipo: 'pend', jy: 0, habilita: 0 }); roda(1.5);
  m.comando({ tipo: 'chave', v: 'AUT' }); m.comando({ tipo: 'iniciar' }); roda(0.4);
  m.fleet.cfg.autoCarga = true; m.comando({ tipo: 'bateria', v: 60 }); ate2(() => m.amr.carregando, 80); m.fleet.cfg.autoCarga = false; m.comando({ tipo: 'bateria', v: 96 }); roda(2);
  // 2) sistema ligado, porta, campo de proteção, emergência, API com parada manual
  b.pulso('s1'); roda(0.4);
  m.fleet.api('robotMove', { robotId: '1', nodeCode: '7' }); ate2(() => m.amr.x > 6 && Math.abs(m.amr.y - 8) < 0.02 && m.amr.v > 1, 60);
  m.comando({ tipo: 'obstaculo', x: m.amr.x + 3, y: 8, forma: 'corpo' }); ate2(() => m.amr.obst, 20); m.comando({ tipo: 'obstaculo', acao: 'limpar' }); ate2(() => m.amr.v > 0.6, 10);
  m.comando({ tipo: 'estop', i: 1, v: true }); roda(2); m.comando({ tipo: 'estop', i: 1, v: false }); m.comando({ tipo: 'reset', v: true }); roda(2.2); m.comando({ tipo: 'reset', v: false });
  m.fleet.api('submitMission', { orgId: 'U', requestId: 'x', missionCode: 'api1', missionType: 'MOVE', missionData: [{ sequence: 1, position: '4', type: 'NODE_POINT', passStrategy: 'MANUAL' }, { sequence: 2, position: '2', type: 'NODE_POINT' }] });
  ate2(() => m.fleet.callbacks.some((c) => c.missionStatus === 'WAITFEEDBACK'), 200); m.fleet.api('operationFeedback', { requestId: 'y', missionCode: 'api1' }); ate2(() => m.fleet.jobs.some((j) => j.code === 'api1' && j.status === 30), 60);
  // 3) os três fluxos de trabalho pelas botoeiras de chamada
  b.pulso('b1'); b.pulso('b2'); b.pulso('b3');
  ate2(() => ['W01', 'W02', 'W03'].every((w) => m.fleet.jobs.some((j) => j.wf === w && j.status === 30)), 1200);
  // 4) mapear por SLAM: volta ao nó 1, modo de manutenção, porta aberta à mão, uma volta pela fábrica pelo controle remoto e salvar
  m.fleet.api('robotMove', { robotId: '1', nodeCode: '1' }); ate2(() => !m.fleet.atual && m.amr.noAtual === 1 && Math.abs(m.amr.v) < 0.005, 200);
  m.comando({ tipo: 'chave', v: 'MAN' }); m.comando({ tipo: 'iniciar' }); m.comando({ tipo: 'porta', v: 'abrir' }); m.comando({ tipo: 'slam', acao: 'iniciar' });
  for (const [px, py] of [[3, 8], [3, 3], [8.5, 3.4], [8.5, 8], [12.4, 8], [16.4, 8], [13.5, 10.5], [13.5, 14.8], [18, 14.8], [18, 10], [17.8, 8], [22.8, 8], [22.8, 3.5], [22.8, 11], [25, 11], [25, 15]]) {
    for (let k = 0; k < 6000; k++) { const a = m.amr, dx = px - a.x, dy = py - a.y; if (Math.hypot(dx, dy) < 0.12) break; let e = Math.atan2(dy, dx) - a.th; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      m.comando(Math.abs(e) > 0.08 ? { tipo: 'pend', cabo: true, habilita: 1, t2: true, jy: 0, jx: Math.sign(e) * Math.min(1, Math.abs(e) * 3 + 0.2) } : { tipo: 'pend', cabo: true, habilita: 1, t2: true, jy: 1, jx: e * 2 }); b.rodar(0.05); } }
  m.comando({ tipo: 'pend', habilita: 0, jx: 0, jy: 0 }); roda(2); m.comando({ tipo: 'slam', acao: 'parar' }); m.comando({ tipo: 'slam', acao: 'salvar', nome: 'Aula' }); roda(0.4);
  for (const x of MISSOES) ok(feitas.has(x.id), `missão "${x.titulo}" é concluída por um aluno que segue o roteiro`);

  console.log('--- 13. Demonstração de um clique (CLP virtual com o programa pronto)');
  // a mesma peça que o servidor usa (src/demonstracao.js); aqui "esperar" é rodar o núcleo, então o teste é exato e rápido
  const montar = () => { const bd = banco({ clp: false }); let t = 0, sairEm = 0;
    const d = criarDemonstracao({ nucleo: bd.n, ligarClp: async () => bd.ligarClp(), desligarClp: async () => bd.pararClp(), clpLigado: bd.clpLigado,
      espera: async (seg) => { bd.rodar(seg); t += seg; if (sairEm && t >= sairEm) { sairEm = 0; await d.sair(); } } });
    return { bd, d, n: bd.n, tempo: () => t, sairAos: (x) => { sairEm = x; } }; };
  { const { bd, d, n, tempo } = montar();
    ok(n.amr.energia === 'off' && !d.retrato().ativa && !d.retrato().preparando, 'de início: KMP desligada, sem CLP e sem demonstração');
    await d.comecar(); const r = d.retrato();
    ok(r.ativa && !r.preparando && !r.erro && r.etapa === r.total, `um clique prepara tudo em ${tempo().toFixed(1)} s (os 6 s são a inicialização real da KMP)`);
    ok(n.amr.energia === 'on' && n.amr.modo === 'AUT' && n.amr.localizado && n.fleet.statusRobo() !== 2, 'KMP ligada, em automático, posicionada e online no Fleet');
    ok(n.clp.H1_Verde === true && n.planta.painel.s1 === false && n.planta.painel.b1 === false, 'sistema ligado pelo CLP virtual (torre verde) e as botoeiras S1 e B1 soltas depois do pulso');
    ok(n.fleet.jobs.some((j) => j.wf === 'W01'), 'a chamada B1 virou um job do fluxo W01 no Fleet');
    const jobs = n.fleet.jobs.length; await d.comecar();
    ok(d.retrato().ativa && n.fleet.jobs.length === jobs && n.amr.modo === 'AUT', 'clicar de novo com tudo rodando não desliga nada nem cria job repetido');
    ok(bd.ate((x) => x.fleet.jobs.some((j) => j.wf === 'W01' && j.status === 30), 400), 'sem ninguém mexer, o fluxo W01 termina (o CLP virtual libera a linha)');
    await d.sair();
    ok(!d.retrato().ativa && !bd.clpLigado() && !n.clp.H1_Verde && n.amr.modo === 'AUT', 'sair: CLP virtual desligado, saídas em estado seguro; a KMP continua ligada'); }
  { const { d, n } = montar();
    n.comando({ tipo: '_pronto', soc: 12 }); n.comando({ tipo: 'chave', v: 'MAN' }); n.comando({ tipo: 'iniciar' });
    n.comando({ tipo: 'botao', k: 's0', v: true }); n.comando({ tipo: 'estop', i: 1, v: true }); n.comando({ tipo: 'falha', k: 'wifi', v: true }); n.comando({ tipo: 'falha', k: 'scannerSujo', v: true });
    await d.comecar(); const r = d.retrato();
    ok(r.ativa && !r.erro && !n.planta.painel.s0 && !n.emergencia() && !n.amr.precisaReset && n.amr.wifi && !n.falhas.scannerSujo, 'partindo de emergências apertadas, falhas de teste e modo de manutenção: a demonstração normaliza tudo');
    ok(n.amr.modo === 'AUT' && n.amr.soc >= 79 && n.clp.H1_Verde === true && n.fleet.disponivel() !== undefined && n.fleet.jobs.some((j) => j.wf === 'W01'), 'bateria baixa vai para 80 %, KMP em automático, sistema ligado e job criado'); }
  { const { d, n, sairAos } = montar(); sairAos(3);
    await d.comecar(); const r = d.retrato();
    ok(!r.ativa && !r.preparando && !r.erro && n.amr.modo !== 'AUT' && !n.clp.H1_Verde && !n.planta.painel.s1 && !n.fleet.jobs.length, 'sair no meio do preparo cancela o roteiro: nada de S1, nada de job'); }
  { const { d, n } = montar(); n.amr.x += 0.4;
    await d.comecar(); const r = d.retrato();
    ok(!r.ativa && !r.preparando && /fora de um código QR/.test(r.erro) && !n.clp.H1_Verde, 'KMP fora do código QR: a demonstração para e explica o que fazer, sem dar a partida'); }

  console.log('--- 14. Movimento liso no 3D (a tela desenha entre duas amostras do servidor)');
  // public/js/interpola.js é um módulo do navegador; aqui ele é carregado como texto para ser testado sem navegador
  const { criarInterpolador, misturar } = new Function(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'interpola.js'), 'utf8').replace(/^export /gm, '') + '\nreturn { criarInterpolador, misturar };')();
  const S14 = (t, amr, planta) => ({ t, amr: Object.assign({ x: 0, y: 0, th: 0, lift: 0, v: 0, w: 0 }, amr), planta: Object.assign({ linha: { produtos: [] }, inj: { molde: 0, pecas: [] }, cel: { fase: 'casa', p: 0, idx: -1 }, porta: { pos: 0 } }, planta) });
  let semente = 7; const sorte = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };      // sorteio fixo: o teste dá sempre o mesmo resultado
  // tela: quadros de `quadroMs` (com variação); mensagens saem do servidor a cada 50 ms com atraso sorteado e, se `rajada`, só são lidas no começo do quadro seguinte
  function ensaio({ fonte, quadroMs, varia, atrasoRede, rajada, seg = 12, antigo = false }) {
    const it = criarInterpolador(); const saida = []; let prox = 0, agora = 0.5, alvo = null, pose = null; const pend = [];
    while (agora < seg) {
      const dt = (quadroMs + (sorte() * 2 - 1) * varia) / 1000; agora += dt;
      while (prox * 0.05 + 0.3 <= agora) { const t = prox * 0.05; pend.push({ chega: t + 0.3 + sorte() * atrasoRede / 1000, S: S14(t, fonte(t)) }); prox++; }
      pend.sort((x, y) => x.chega - y.chega);
      while (pend.length && pend[0].chega <= agora) { const m = pend.shift(); const quando = rajada ? agora - dt * sorte() * 0.2 : m.chega; it.amostra(m.S, quando); alvo = Object.assign({ t: quando }, m.S.amr); }
      if (!alvo) continue;
      if (antigo) {                                    // o método da versão 1.4.0: adivinhar para a frente a partir da hora em que a mensagem chegou
        const idade = Math.min(0.12, agora - alvo.t), tx = alvo.x + alvo.v * Math.cos(alvo.th) * idade, k = 1 - Math.exp(-dt * 22); pose = pose === null ? tx : pose + (tx - pose) * k; saida.push({ agora, dt, x: pose });
      } else { const v = it.em(agora); saida.push({ agora, dt, x: v.amr.x, th: v.amr.th, tr: it.instante(agora), faltou: it.faltou(agora), atraso: it.atraso() }); }
    }
    return saida.filter((q) => q.agora > 4);          // depois de o relógio assentar
  }
  const tremor = (qs, vel) => { let pior = 0, soma = 0, n = 0; for (let i = 1; i < qs.length; i++) { const e = Math.abs((qs[i].x - qs[i - 1].x) / (vel * qs[i].dt) - 1); pior = Math.max(pior, e); soma += e * e; n++; } return { pior, rms: Math.sqrt(soma / n) }; };
  const reta = (t) => ({ x: 1.5 * t, v: 1.5 }), pc = (v) => `${(100 * v).toFixed(1)} %`;
  { const bom = { fonte: reta, quadroMs: 16.7, varia: 1.5, atrasoRede: 12, rajada: false }, fraco = { fonte: reta, quadroMs: 50, varia: 15, atrasoRede: 12, rajada: true };
    const n1 = ensaio(bom), a1 = ensaio(Object.assign({ antigo: true }, bom)), n2 = ensaio(fraco), a2 = ensaio(Object.assign({ antigo: true }, fraco));
    const t1 = tremor(n1, 1.5), ta1 = tremor(a1, 1.5), t2 = tremor(n2, 1.5), ta2 = tremor(a2, 1.5);
    ok(t1.pior < 0.01 && !n1.some((q) => q.faltou), `AMR a 1,5 m/s, PC bom (60 quadros/s): o passo de cada quadro varia no máximo ${pc(t1.pior)} (com o método antigo: ${pc(ta1.pior)})`);
    ok(t2.pior < 0.06 && !n2.some((q) => q.faltou), `PC fraco (20 quadros/s, mensagens em rajada): varia no máximo ${pc(t2.pior)} (antigo: ${pc(ta2.pior)}); folga de ${(1000 * n2[n2.length - 1].atraso).toFixed(0)} ms`);
    ok(ta1.rms > 3 * t1.rms && ta2.rms > 3 * t2.rms, `tremor médio: PC bom ${pc(ta1.rms)} → ${pc(t1.rms)}, PC fraco ${pc(ta2.rms)} → ${pc(t2.rms)}`);
    ok(n1.every((q) => Math.abs(q.x - 1.5 * q.tr) < 0.0005) && n1[n1.length - 1].atraso < 0.1, `a posição desenhada é a da trajetória real, ${(1000 * n1[n1.length - 1].atraso).toFixed(0)} ms atrás (erro abaixo de 0,5 mm)`); }
  { const ac = ensaio({ fonte: (t) => ({ x: 0.4 * t * t, v: 0.8 * t }), quadroMs: 16.7, varia: 1.5, atrasoRede: 12, rajada: false, seg: 8 });
    ok(ac.every((q) => Math.abs(q.x - 0.4 * q.tr * q.tr) < 0.001), 'acelerando a 0,8 m/s²: erro abaixo de 1 mm contra a trajetória real');
    const gi = ensaio({ fonte: (t) => { let th = 0.61 * t; while (th > Math.PI) th -= 2 * Math.PI; return { th, w: 0.61 }; }, quadroMs: 16.7, varia: 1.5, atrasoRede: 12, rajada: false, seg: 14 });
    ok(gi.every((q) => Math.abs(Math.sin((q.th - 0.61 * q.tr) / 2)) < 0.0005), 'girando a 35 °/s e passando por 180°: o rumo não dá a volta ao contrário'); }
  { const it = criarInterpolador(), mk = (t, x, prod, pecas, molde, cel, porta) => S14(t, { x, v: 1 }, { linha: { produtos: prod.map((v) => ({ x: v, ok: null })) }, inj: { molde, pecas }, cel: Object.assign({ idx: 3 }, cel), porta: { pos: porta } });
    const em = (A, B, u) => misturar(A, B, u);
    const A = mk(10, 1, [10.06, 11.3, 12.6], [-0.2, 0.9], 0.99, { fase: 'pega', p: 0.98 }, 0.2), B = mk(10.05, 1.05, [11.293, 12.593, 14.15], [-0.175, 0.925, -1.5], 0.004, { fase: 'leva', p: 0.01 }, 0.25);
    const m = em(A, B, 0.5), xs = m.planta.linha.produtos.map((o) => o.x);
    ok(xs.length === 3 && xs[0] === 10.06 && Math.abs(xs[1] - 11.2965) < 1e-6 && Math.abs(xs[2] - 12.5965) < 1e-6, 'esteira: quando uma peça sai e outra entra, cada peça continua sendo ela mesma (nenhuma pula de lugar)');
    ok(m.planta.inj.pecas.length === 2 && Math.abs(m.planta.inj.pecas[0] + 0.1875) < 1e-6 && (m.planta.inj.molde > 0.99 || m.planta.inj.molde < 0.004), 'injetora: peças na calha e o ciclo do molde passam pelo fim sem voltar para trás');
    const c1 = em(A, B, 0.5).planta.cel, c2 = em(A, B, 0.9).planta.cel;
    ok(c1.fase === 'pega' && Math.abs(c1.p - 0.995) < 1e-6 && c2.fase === 'leva' && Math.abs(c2.p - 0.007) < 1e-6 && Math.abs(m.planta.porta.pos - 0.225) < 1e-6, 'robô da célula: termina uma fase e começa a outra na ordem; porta no meio do caminho');
    const c3 = em(mk(10, 1, [], [], 0, { fase: 'casa', p: 0 }, 0), mk(10.05, 1, [], [], 0, { fase: 'pega', p: 0.02 }, 0), 0.7).planta.cel;
    ok(c3.fase === 'casa', 'o robô só sai de casa quando a amostra da partida chega ao instante desenhado');
    it.amostra(mk(50, 5, [], [], 0, { fase: 'casa', p: 0 }, 0), 10); it.amostra(mk(50.05, 5.05, [], [], 0, { fase: 'casa', p: 0 }, 0), 10.05); it.amostra(mk(0.1, 2.9, [], [], 0, { fase: 'casa', p: 0 }, 0), 10.1);
    ok(it.tamanho() === 1 && Math.abs(it.em(10.1).amr.x - 2.9) < 0.2, 'simulação reiniciada (Restaurar original): o 3D recomeça da amostra nova, sem ficar preso na antiga'); }

  console.log('--- 15. Mapeamento por SLAM (conduzir a KMP em manutenção e montar o mapa do prédio)');
  { const n = new Nucleo(), sl = n.slam, roda = (seg) => { for (let t = 0; t < seg - 1e-9; t += 0.002) n.passo(0.002); };
    // conduz pelo controle remoto como um aluno faria: gira até apontar para o ponto e anda (T2, 0,6 m/s)
    const conduzir = (pontos) => { for (const [px, py] of pontos) { for (let k = 0; k < 6000; k++) { const a = n.amr, dx = px - a.x, dy = py - a.y; if (Math.hypot(dx, dy) < 0.12) break; let e = Math.atan2(dy, dx) - a.th; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      n.comando(Math.abs(e) > 0.08 ? { tipo: 'pend', cabo: true, habilita: 1, t2: true, jy: 0, jx: Math.sign(e) * Math.min(1, Math.abs(e) * 3 + 0.2) } : { tipo: 'pend', cabo: true, habilita: 1, t2: true, jy: 1, jx: e * 2 }); roda(0.05); } } n.comando({ tipo: 'pend', habilita: 0, jx: 0, jy: 0 }); roda(2); };
    n.comando({ tipo: '_pronto' });
    const r0 = n.comando({ tipo: 'slam', acao: 'iniciar' });
    ok(!r0.ok && /manutenção/.test(r0.erro) && !sl.ativo, 'em automático o mapeamento não começa: pede o modo de manutenção');
    n.comando({ tipo: 'chave', v: 'MAN' }); n.comando({ tipo: 'iniciar' });
    ok(n.comando({ tipo: 'slam', acao: 'iniciar' }).ok && sl.ativo && n.retrato().slam.aberto, 'em manutenção (T1/T2) o mapeamento começa e abre uma grade em branco');
    roda(2);
    ok(sl.varreduras >= 9 && sl.varreduras <= 11 && sl.pontos.length > 100 && sl.cobertura > 15 && sl.cobertura < 45, `parada na estação de carga, em 2 s: ${sl.varreduras} varreduras (5 por segundo) e ${sl.cobertura} % do piso visto`);
    ok(sl.estadoEm(0.2, 10.5) === 1 && sl.estadoEm(-0.03, 10.5) === 2 && sl.estadoEm(-0.5, 10.5) === 0 && sl.estadoEm(1.0, 12) === 0, 'a 2,9 m da parede oeste: piso livre até ela, a parede ocupada, nada visto além dela nem atrás da estação de carga');
    ok(sl.estadoEm(6.5, 12.6) === 1 && sl.estadoEm(6.93, 12.6) === 2 && sl.estadoEm(9, 13) === 0 && sl.estadoEm(12.5, 12.8) === 0, 'a injetora faz sombra: o laser marca a face dela e não enxerga o que está atrás');
    ok(sl.estadoEm(14, 12) === 0 && Math.hypot(14 - n.amr.x, 0) > 10, 'o que está a mais de 10 m continua "não visto" (alcance útil de exemplo)');
    const c0 = sl.cobertura; n.comando({ tipo: 'porta', v: 'abrir' });
    conduzir([[5, 12], [5, 8], [3, 8], [3, 3], [8.5, 3.4], [8.5, 8], [12.4, 8], [12.4, 5], [12.4, 8], [16.4, 8], [16.4, 6.4], [16.4, 8]]);
    const c1 = sl.cobertura; ok(c1 > c0 + 30 && !n.amr.bumper && n.planta.porta.pos === 1, `conduzindo pela área da produção a cobertura sobe de ${c0} % para ${c1} %; a porta PT1 abre pelo comando local`);
    // uma pessoa parada na frente entra no mapa e some sozinha depois que sai
    n.comando({ tipo: 'pessoa', id: 'p1', x: 16.4, y: 9.6 }); for (let i = 0; i < 20; i++) { n.comando({ tipo: 'pessoa', id: 'p1', x: 16.4, y: 9.6 }); roda(0.2); }
    const comPessoa = [[16.2, 9.5], [16.3, 9.4], [16.4, 9.38], [16.5, 9.4], [16.6, 9.5]].some(([x, y]) => sl.estadoEm(x, y) === 2);
    n.comando({ tipo: 'pessoa', id: 'p1', sair: true }); roda(6);
    const semPessoa = ![[16.2, 9.5], [16.3, 9.4], [16.4, 9.38], [16.5, 9.4], [16.6, 9.5], [16.4, 9.6]].some(([x, y]) => sl.estadoEm(x, y) === 2);
    ok(comPessoa && semPessoa, 'uma pessoa parada aparece no mapa enquanto está lá e some poucos segundos depois de sair');
    conduzir([[13.5, 10.5], [13.5, 14.8], [18, 14.8], [18, 10], [17.8, 8], [22.8, 8], [22.8, 3.5], [22.8, 11], [25, 11], [25, 15], [25, 8]]);
    ok(sl.cobertura > 95 && !n.amr.bumper && sl.dist > 80 && sl.dist < 110, `volta completa, com a expedição: ${sl.cobertura} % do piso visto em ${sl.dist.toFixed(0)} m e ${(sl.tempo / 60).toFixed(1)} min a 0,6 m/s`);
    ok(sl.estadoEm(19, 8) === 1 && sl.estadoEm(18.93, 5) === 2 && sl.estadoEm(19.07, 5) === 2 && sl.estadoEm(9, 13) === 0, 'a divisória ficou no mapa com o vão da porta livre; o miolo da injetora continua desconhecido');
    ok(!n.comando({ tipo: 'slam', acao: 'salvar', nome: 'x' }).ok, 'não salva com o mapeamento rodando');
    n.comando({ tipo: 'slam', acao: 'parar' });
    // retoque: lápis de parede e borracha
    n.comando({ tipo: 'slam', acao: 'retocar', v: 'parede', x: 5, y: 10, r: 0.1 }); const p1 = sl.estadoEm(5, 10); n.comando({ tipo: 'slam', acao: 'retocar', v: 'livre', x: 5, y: 10, r: 0.2 });
    ok(p1 === 2 && sl.estadoEm(5, 10) === 1 && sl.estadoEm(5.08, 10.08) === 1, 'retoque: o lápis desenha parede e a borracha devolve o piso livre');
    const s1 = n.comando({ tipo: 'slam', acao: 'salvar', nome: 'Fábrica completa' }), cob = sl.cobertura, rle = sl.rle();
    ok(s1.ok && sl.mapas.length === 1 && sl.mapas[0].nome === 'Fábrica completa' && sl.mapas[0].cobertura === cob && n.retrato().slam.salvo && rle.length < 40000, `salvar guarda o mapa com nome e cobertura (${rle.length} caracteres comprimidos)`);
    const n2 = new Nucleo({ salvos: JSON.parse(JSON.stringify(n.paraGravar())) });
    ok(n2.slam.mapas.length === 1 && !n2.slam.g && n2.comando({ tipo: 'slam', acao: 'abrir', id: n2.slam.mapas[0].id }).ok && n2.slam.rle() === rle && Math.abs(n2.slam.cobertura - cob) < 0.01, 'reabrindo o simulador o mapa salvo continua lá e abre idêntico');
    n.comando({ tipo: 'slam', acao: 'novo' });
    ok(sl.cobertura === 0 && sl.estadoEm(5, 8) === 0 && sl.mapas.length === 1 && n.comando({ tipo: 'slam', acao: 'apagar', id: sl.mapas[0].id }).ok && sl.mapas.length === 0, '"Novo mapa" zera a grade sem mexer nos mapas salvos; apagar tira da lista');
    n.comando({ tipo: 'slam', acao: 'iniciar' }); n.comando({ tipo: 'pend', cabo: false }); n.comando({ tipo: 'chave', v: 'AUT' }); const rAut = n.comando({ tipo: 'iniciar' }); roda(0.3); if (!rAut.ok) console.log('       (troca de modo recusada:', rAut.erro, ')');
    ok(!sl.ativo && n.amr.modo === 'AUT', 'voltar para o automático interrompe o mapeamento');
    n.comando({ tipo: 'porta', v: 'fechar' }); roda(4); const fechou = n.planta.porta.pos === 0; n.comando({ tipo: 'porta', v: 'auto' });
    ok(fechou && n.planta.porta.local === null && !n.comando({ tipo: 'porta', v: 'x' }).ok, 'porta PT1: fecha à mão e volta para o comando do CLP'); }

  console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
