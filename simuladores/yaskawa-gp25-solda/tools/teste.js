'use strict';
// Testes do núcleo (sem rede e sem navegador): cinemática, segurança, jog, INFORM, ciclo de solda completo, falhas e modo REMOTE.
// node tools/teste.js   -> termina com "0 falha(s)".
const { Nucleo } = require('../src/nucleo'), K = require('../src/cinematica'), C = require('../src/celula'), I = require('../src/inform'), MR = require('../src/mapa-rede');
let falhas = 0; const ok = (c, m) => { console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const novo = () => new Nucleo({ log() {} });
const P = (n, s) => { for (let i = 0; i < s / 0.002; i++) n.passo(0.002); };
const ate = (n, f, max = 400) => { let t = 0; while (!f() && t < max) { n.passo(0.002); t += 0.002; } return t; };
const jog = (n, i, dir, s) => { n.comando({ tipo: 'jog', i, dir }); for (let k = 0; k < s * 10; k++) { n.comando({ tipo: 'vivo' }); P(n, 0.1); } n.comando({ tipo: 'jog', i, dir: 0 }); P(n, 0.4); };
const ligaTeach = (n) => { n.comando({ tipo: 'servoPronto' }); n.comando({ tipo: 'habil', pos: 1 }); P(n, 0.2); };
const ligaPlay = (n) => { n.comando({ tipo: 'modo', m: 'PLAY' }); n.comando({ tipo: 'servoPronto' }); P(n, 0.2); };

console.log('Cinemática do GP25');
{ const z = K.direta([0, 0, 0, 0, 0, 0]); ok(Math.abs(z.p[0] - 1045) < 0.01 && Math.abs(z.p[1]) < 0.01 && Math.abs(z.p[2] - 960) < 0.01, `posição zero: flange em X ${z.p[0].toFixed(1)}  Y ${z.p[1].toFixed(1)}  Z ${z.p[2].toFixed(1)} mm no sistema ROBOT (cotas 150 / 760 / 200 / 795 / 100)`);
  const g = K.ROBO, alc = g.a1 + g.l2 + Math.hypot(g.l4, g.a3); ok(Math.abs(alc - 1730) < 1, `alcance máximo do ponto P (centro do punho): ${alc.toFixed(1)} mm (catálogo: 1730 mm)`);
  ok(JSON.stringify(g.lim) === JSON.stringify([[-180, 180], [-105, 155], [-86, 160], [-200, 200], [-150, 150], [-455, 455]]), 'limites dos eixos S L U R B T iguais aos do catálogo');
  let sd = 7, erros = 0, n = 0; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let k = 0; k < 4000; k++) { const q = g.lim.map(([a, b], i) => a + (b - a) * rnd() * (i === 5 ? 0.3 : 1) + (i === 5 ? (b - a) * 0.35 : 0)); if (Math.abs(q[4]) < 3) continue; const F = K.direta(q), r = K.inversa(F, q); n++; if (!r || !r.q || r.q.some((v, i) => Math.abs(v - q[i]) > 1e-4)) erros++; }
  ok(erros === 0 && n > 3500, `${n} posições sorteadas: a cinemática inversa devolve os mesmos ângulos da direta`); }

console.log('\nINFORM');
{ const n = novo(); let er = 0; for (const j of Object.values(n.jobs)) er += I.compilarJob(j).erros.length; ok(er === 0 && Object.keys(n.jobs).length === 4, `os 4 jobs de fábrica compilam sem erro (${Object.keys(n.jobs).join(', ')})`);
  const c = I.compilar('WAIT IN#(3)=ON T=2.0'); ok(c.c === 'wait' && c.t === 2 && c.cond.n === 3, 'WAIT IN#(3)=ON T=2.0 compila com condição e tempo limite');
  let msg = ''; try { I.compilar('FOO BAR'); } catch (e) { msg = e.message; } ok(/não suportada/.test(msg), 'instrução desconhecida é recusada com mensagem clara');
  const jbi = I.textoJBI(n.jobs['CORDAO-SOLEIRA'], K.ROBO.ppg); ok(/^\/JOB/.test(jbi) && /\/\/NAME CORDAO-SOLEIRA/.test(jbi) && /C0000\d=/.test(jbi) && /MOVL C0000\d V=/.test(jbi), 'o job vira texto no formato .JBI (cabeçalho, posições em pulsos, instruções)'); }

console.log('\nServo, enable switch e segurança');
{ const n = novo(); n.comando({ tipo: 'servoPronto' }); P(n, 0.2); ok(n.servoPronto && !n.servo, 'TEACH: SERVO ON READY só arma (lâmpada piscando); sem o enable switch não há potência');
  n.comando({ tipo: 'habil', pos: 1 }); P(n, 0.2); ok(n.servo, 'TEACH: enable switch no meio liga o servo');
  n.comando({ tipo: 'habil', pos: 2 }); P(n, 0.1); ok(!n.servo, 'enable switch apertado até o fim (pânico): servo desliga');
  n.comando({ tipo: 'habil', pos: 1 }); P(n, 0.2); n.comando({ tipo: 'emerg', on: true }); P(n, 0.1); ok(!n.servo && !n.servoPronto, 'emergência do pendant: servo desliga e desarma');
  n.comando({ tipo: 'emerg', on: false }); const p = novo(); ligaPlay(p); ok(p.servo, 'PLAY: SERVO ON READY liga o servo direto (porta fechada e proteção confirmada)');
  p.comando({ tipo: 'porta', aberta: true }); P(p, 0.1); const r = p.comando({ tipo: 'servoPronto' }); ok(!p.servo && r && r.ok === false, 'PLAY: abrir a porta derruba o servo e ele não religa com a porta aberta');
  p.comando({ tipo: 'porta', aberta: false }); p.comando({ tipo: 'servoPronto' }); P(p, 0.1); ok(!p.servo, 'porta fechada sem RESET PROTEÇÃO: continua sem servo'); p.comando({ tipo: 'protOk' }); p.comando({ tipo: 'servoPronto' }); P(p, 0.1); ok(p.servo, 'depois do RESET PROTEÇÃO o servo liga');
  p.comando({ tipo: 'celula', acao: 'invadirEnt' }); P(p, 0.2); ok(!p.servo && !p.protecao(), 'cortina de luz da entrada interrompida (sem muting): servo desliga');
  const t = novo(); t.comando({ tipo: 'porta', aberta: true }); ligaTeach(t); ok(t.servo, 'TEACH com a porta aberta: permitido (velocidade reduzida e enable switch na mão)'); }

console.log('\nJog');
{ const n = novo(); ligaTeach(n); jog(n, 0, 1, 1); const a = n.q[0]; ok(a > 5 && a < 40 && Math.abs(n.q[1] - K.ROBO.home[1]) < 1e-6, `JOINT: S+ por 1 s em MED gira só o eixo S (${a.toFixed(1)}°)`);
  P(n, 0.5); ok(Math.abs(n.q[0] - a) < 1e-9, 'soltou a tecla: o robô para');
  n.comando({ tipo: 'coord', c: 'XYZ' }); const p0 = n.rapido().pos.slice(); jog(n, 0, 1, 1); const p1 = n.rapido().pos; ok(p1[0] - p0[0] > 20 && Math.abs(p1[1] - p0[1]) < 0.05 && Math.abs(p1[2] - p0[2]) < 0.05, `XYZ: X+ move o TCP em linha reta em X (${(p1[0] - p0[0]).toFixed(0)} mm), Y e Z não mudam`);
  n.comando({ tipo: 'coord', c: 'TOOL' }); const F0 = K.fMul(K.direta(n.q), C.TOCHA.tcp); jog(n, 2, 1, 1); const F1 = K.fMul(K.direta(n.q), C.TOCHA.tcp), d = K.sub(F1.p, F0.p), ez = [F0.R[2], F0.R[5], F0.R[8]], al = K.dot(d, ez); ok(al > 20 && K.norma(K.sub(d, K.esc(ez, al))) < 0.1, `TOOL: Z+ avança ${al.toFixed(0)} mm na direção do arame`);
  n.comando({ tipo: 'habil', pos: 0 }); P(n, 0.1); const q = n.q.slice(); jog(n, 0, 1, 0.5); ok(n.q.every((v, i) => v === q[i]), 'sem o enable switch as teclas de eixo não movem');
  const l = novo(); ligaTeach(l); l.comando({ tipo: 'velMan', dir: 1 }); l.comando({ tipo: 'jog', i: 2, dir: 1 }); let aviso = ''; for (let k = 0; k < 400 && !aviso; k++) { l.comando({ tipo: 'vivo' }); P(l, 0.1); if (l.linhaMsg && /limit/i.test(l.linhaMsg.txt)) aviso = l.linhaMsg.txt; }
  ok(l.q[2] <= K.ROBO.lim[2][1] + 1e-6 && l.q[2] > K.ROBO.lim[2][1] - 1 && !!aviso, `eixo U para no limite de software (${l.q[2].toFixed(1)}°) com a mensagem "${aviso}"`); }

console.log('\nColisão');
{ const n = novo(); n.comando({ tipo: 'celula', acao: 'pedir' }); P(n, 14); ok(n.IN[1], 'a linha traz a carroceria e o sensor B1 liga IN#(1)');
  ligaTeach(n); n.comando({ tipo: 'coord', c: 'XYZ' }); n.comando({ tipo: 'velMan', dir: 1 }); jog(n, 1, 1, 1.3); jog(n, 2, -1, 3.6); jog(n, 0, 1, 3.4); const x = n.rapido().pos[0]; ok(!n.alarmes.length && x > 1200, `a tocha desce e entra pelo vão da porta traseira sem bater (X = ${x.toFixed(0)} mm)`);
  n.comando({ tipo: 'jog', i: 1, dir: 1 }); for (let k = 0; k < 150 && !n.alarmes.length; k++) { n.comando({ tipo: 'vivo' }); P(n, 0.1); } n.comando({ tipo: 'jog', i: 1, dir: 0 });
  ok(n.alarmes.some((a) => a.num === 4315) && !n.servo && n.nCol === 1, 'andando em Y+ a tocha encosta na coluna B: alarme 4315 COLLISION DETECT e servo desligado');
  n.comando({ tipo: 'alarmReset' }); ok(!n.alarmes.length, 'RESET apaga o alarme'); }

console.log('\nCiclo completo em PLAY: SOLDA-CARROCERIA');
let ref = null;
{ const n = novo(); ligaPlay(n); const r = n.comando({ tipo: 'start' }); ok(r && r.ok, 'START em PLAY aceita'); let pico = 0, emMut = false;
  const t = ate(n, () => { if (n.cel.arco.a > pico) pico = n.cel.arco.a; const c = n.cel.cort; if ((c.ent.mut || c.sai.mut) && n.movendo()) emMut = true; return n.estado !== 'rodando'; }); const av = n.cel.avaliar();
  ok(!n.alarmes.length && n.nCol === 0 && t < 200, `job termina sozinho em ${t.toFixed(0)} s, sem alarme e sem colisão`);
  ok(av.cordoes.length === 5 && av.cordoes.every((c) => c.ok && c.feito > 0.98), `os 5 cordões ficam conformes: ${av.cordoes.map((c) => `${c.id} ${(c.bom * 100).toFixed(0)}%`).join(', ')}`);
  ok(av.prontas === 1 && av.aprovadas === 1 && n.vars.B[0] === 1, 'carroceria 1 APROVADA; contador B000 = 1');
  ok(pico > 95 && pico < 130, `corrente de solda no cordão: pico de ${pico.toFixed(0)} A (pedido 100 a 115 A)`);
  ok(!emMut, 'o robô fica parado enquanto a carroceria atravessa as cortinas em muting');
  ok(n.sinais().Work_Home && !n.OT[1] && !n.OT[4], 'no fim: robô na posição de trabalho, grampos abertos, sinaleiro verde apagado'); ref = JSON.stringify([t, n.q, av.cordoes.map((c) => c.bom)]);
  const m = novo(); ligaPlay(m); m.comando({ tipo: 'start' }); const t2 = ate(m, () => m.estado !== 'rodando'); ok(JSON.stringify([t2, m.q, m.cel.avaliar().cordoes.map((c) => c.bom)]) === ref, 'determinístico: repetir dá exatamente o mesmo resultado'); }

console.log('\nHOLD e falhas do processo');
{ const n = novo(); ligaPlay(n); n.comando({ tipo: 'start' }); ate(n, () => n.cel.arco.aceso); P(n, 2); n.comando({ tipo: 'hold', on: true }); P(n, 1);
  ok(n.estado !== 'rodando' && !n.cel.arco.aceso && !n.movendo() && n.sinais().Hold_Status, 'HOLD no meio do cordão: robô para e o arco apaga'); ok(n.comando({ tipo: 'start' }).ok === false, 'com HOLD apertado o START é recusado');
  n.comando({ tipo: 'hold', on: false }); n.comando({ tipo: 'start' }); P(n, 3); ok(n.estado === 'rodando' && n.cel.arco.aceso, 'soltou o HOLD + START: reabre o arco e continua o cordão');
  n.comando({ tipo: 'celula', acao: 'gas', on: false }); P(n, 3); ok(n.estado !== 'rodando' && n.holdProc && n.sinais().Gas_Shortage && n.sinais().Arc_Shortage && n.sinais().Alarm_Occur, 'falta de gás durante a solda: arco cortado, robô em HOLD, sinais Gas_Shortage e Arc_Shortage');
  n.comando({ tipo: 'celula', acao: 'gas', on: true }); n.comando({ tipo: 'alarmReset' }); n.comando({ tipo: 'start' }); const t = ate(n, () => n.estado !== 'rodando'), av = n.cel.avaliar();
  ok(av.prontas === 1 && av.cordoes[0].feito > 0.98 && t < 200, `gás de volta, RESET e START: reabre o arco, completa o cordão e termina o ciclo (C1 ${(av.cordoes[0].bom * 100).toFixed(0)}% conforme, defeitos ${JSON.stringify(av.cordoes[0].defeitos)})`);
  const s = novo(); ligaPlay(s); s.comando({ tipo: 'job.sel', nome: 'CORDAO-SOLEIRA' }); s.comando({ tipo: 'celula', acao: 'pedir' }); P(s, 14); s.comando({ tipo: 'start' }); ate(s, () => s.estado !== 'rodando'); const c4 = s.cel.avaliar().cordoes[3];
  ok(c4.feito > 0.9 && !c4.ok && c4.defeitos.solto > 0, 'CORDAO-SOLEIRA sem fechar os grampos: cordão feito, mas reprovado (carroceria solta)'); }

console.log('\nTEACH: FWD, TEST START, edição');
{ const n = novo(); ligaTeach(n); n.comando({ tipo: 'job.sel', nome: 'CORDAO-SOLEIRA' }); n.comando({ tipo: 'cursor', i: 1 });
  n.comando({ tipo: 'fwd', on: true }); for (let k = 0; k < 100; k++) { n.comando({ tipo: 'vivo' }); P(n, 0.1); } ok(n.pc === 1 && !n.movendo(), 'FWD segurado: executa UM passo de movimento e para nele'); n.comando({ tipo: 'fwd', on: false }); P(n, 0.2);
  n.comando({ tipo: 'cursor', i: 0 }); n.comando({ tipo: 'celula', acao: 'pedir' }); P(n, 14); n.comando({ tipo: 'test', on: true }); let arco = false; for (let k = 0; k < 900 && n.pc < 11; k++) { n.comando({ tipo: 'vivo' }); P(n, 0.1); if (n.cel.arco.aceso) arco = true; }
  ok(n.pc === 11 && !arco, 'INTERLOCK + TEST START segurado: roda o job inteiro em TEACH, sem abrir o arco'); n.comando({ tipo: 'test', on: false }); P(n, 0.2);
  ok(n.comando({ tipo: 'job.novo', nome: 'TESTE' }).ok && n.job === 'TESTE', 'cria o job TESTE'); n.comando({ tipo: 'ens.inserir' }); n.comando({ tipo: 'lin.inserir', i: 1, txt: 'DOUT OT#(7) ON' });
  const r = n.comando({ tipo: 'lin.inserir', i: 2, txt: 'MOVX 12' }), tx = n.jobs.TESTE.linhas.map((l) => I.textoLinha(l)); ok(r.ok === false && tx.length === 4 && /^MOVJ VJ=/.test(tx[1]) && tx[2] === 'DOUT OT#(7) ON', `ENTER ensina um MOVJ, INFORM LIST insere DOUT, linha errada é recusada: ${tx.join(' | ')}`);
  n.comando({ tipo: 'seg', m: 'OPERATION' }); ok(n.comando({ tipo: 'lin.inserir', i: 1, txt: 'TIMER T=1.00' }).ok === false, 'em OPERATION MODE a edição é bloqueada'); ok(n.comando({ tipo: 'seg', m: 'EDITING', senha: '1234' }).ok === false && n.comando({ tipo: 'seg', m: 'EDITING', senha: '0000000000000000' }).ok !== false, 'EDITING MODE pede a senha');
  const g = JSON.parse(JSON.stringify(n.paraGravar())), m = new Nucleo({ log() {}, salvos: g }); ok(g.jobs.some((j) => j.nome === 'TESTE') && !!m.jobs.TESTE && m.jobs.TESTE.linhas.length === 4, 'o job criado vai para os dados gravados (pasta data/) e volta ao religar'); }

console.log('\nModo REMOTE (CLP)');
{ const n = novo(); n.comando({ tipo: 'modo', m: 'REMOTE' }); ok(n.comando({ tipo: 'servoPronto' }).ok === false && n.comando({ tipo: 'start' }).ok === false, 'em REMOTE os botões SERVO ON READY e START do pendant não comandam');
  const b = Buffer.alloc(MR.BYTES_CLP), bit = (nome, v) => { const t = MR.DO_CLP.find((x) => x.n === nome); MR.porBits(b, t.bit, t.bits || 1, v); n.redeEscrever('eip', b); }, pulso = (nome) => { bit(nome, 1); P(n, 0.2); bit(nome, 0); P(n, 0.2); };
  bit('Num_Job', 2); pulso('Ext_Servo_On'); ok(n.servo && n.sinais().Servo_On, 'pulso em Ext_Servo_On liga o servo'); pulso('Call_Master_Job'); ok(n.job === 'MASTER' && n.sinais().Top_Master_Job, 'pulso em Call_Master_Job leva ao início do job mestre');
  pulso('Ext_Start'); P(n, 1); const o = n.redeSaidas(); ok(n.job === 'LIMPA-TOCHA' && MR.lerBits(o, 0) === 1 && o[5] === 2, 'pulso em Ext_Start com Num_Job = 2: o mestre chama LIMPA-TOCHA; o CLP lê Running = 1 e Num_Job_Atual = 2');
  bit('Ext_Hold', 1); P(n, 0.5); ok(n.estado !== 'rodando' && n.sinais().Hold_Status, 'Ext_Hold = 1 para o robô'); bit('Ext_Hold', 0); pulso('Ext_Start'); P(n, 0.5); ok(n.estado === 'rodando', 'Ext_Hold = 0 e novo Ext_Start: continua');
  n.redeCaiu('eip', 'teste'); P(n, 0.5); ok(n.estado !== 'rodando' && !n.movendo() && n.rede.fonte === null && n.rede.clp.every((v) => !v), 'rede caiu no meio do job: sinais zerados e robô parado (estado seguro)');
  const d = novo(); d.comando({ tipo: 'modo', m: 'REMOTE' }); d.comando({ tipo: 'demo', on: true, num: 1 }); const t = ate(d, () => d.demo.feito, 300), av = d.cel.avaliar();
  ok(av.aprovadas === 1 && d.nCol === 0, `CLP virtual da tela, job 1: liga o servo, chama o mestre, parte e a carroceria sai APROVADA (${t.toFixed(0)} s)`);
  ok(d.redeSaidas().readInt16LE(6) === 1, 'Contador_Carrocerias = 1 no telegrama para o CLP'); }

console.log('\nDemonstração em um clique');
{ let gravou = 0; const n = new Nucleo({ log() {}, aoGravar() { gravou++; } }); ligaTeach(n); n.comando({ tipo: 'job.novo', nome: 'MEU-JOB' }); n.comando({ tipo: 'ens.inserir' }); n.comando({ tipo: 'tool.set', n: 1, nome: 'MINHA', x: 10, y: 0, z: 200 }); P(n, 1);
  n.comando({ tipo: 'habil', pos: 0 }); n.comando({ tipo: 'emergCel', on: true }); n.comando({ tipo: 'porta', aberta: true }); n.comando({ tipo: 'celula', acao: 'gas', on: false }); P(n, 0.5);
  const antes = JSON.stringify(n.paraGravar()), g0 = gravou, miss0 = JSON.stringify(n.missoesOk);
  const r = n.comando({ tipo: 'show', on: true });
  ok(r.ok && n.modo === 'REMOTE' && n.demo && n.demo.repetir && !n.emergCel && n.portaFechada && n.protOk && n.cel.gasOk && Object.keys(n.jobs).length === 4 && !n.jobs['MEU-JOB'], 'um comando prepara tudo (emergência destravada, porta fechada, proteção confirmada, gás de volta, chave em REMOTE) e liga o CLP virtual com os jobs de fábrica');
  const etapas = new Set(), t = ate(n, () => { const e = n.showEstado(); etapas.add(e.e + (e.cordao ? ' ' + e.cordao : '')); return n.cel.prontas >= 2; }, 600);
  ok(n.cel.aprovadas === 2 && n.nCol === 0 && !n.alarmes.length, `ciclo contínuo sem ninguém tocar em nada: 2 carrocerias aprovadas seguidas em ${t.toFixed(0)} s, sem colisão e sem alarme`);
  ok(['partida', 'entrando', 'grampo', 'solda C1', 'solda C2', 'solda C3', 'solda C4', 'solda C5', 'limpeza', 'saindo'].every((e) => etapas.has(e)), 'a tela recebe cada etapa do ciclo: partida, carroceria entrando, grampos, os 5 cordões, limpeza da tocha e saída');
  ok(n.comando({ tipo: 'modo', m: 'TEACH' }).ok === false && n.comando({ tipo: 'job.sel', nome: 'LIMPA-TOCHA' }).ok === false && n.comando({ tipo: 'demo', on: false }).ok === false && n.modo === 'REMOTE' && !!n.demo, 'durante a demonstração a chave de modo, os jobs e o CLP virtual ficam travados (com aviso para sair dela)');
  ate(n, () => n.showEstado().cordao === 'C2'); P(n, 8); n.comando({ tipo: 'emerg', on: true }); P(n, 1);
  ok(!n.servo && !n.cel.arco.aceso && !n.movendo() && n.showEstado().e === 'parado', 'emergência do pendant no meio do cordão C2: servo desliga, arco apaga e a faixa mostra o motivo');
  n.comando({ tipo: 'emerg', on: false }); P(n, 3); ok(n.estado === 'rodando' && n.cel.arco.aceso && n.nCol === 0, 'destravou a emergência: o CLP virtual religa o servo e o job continua o cordão de onde parou, sem bater');
  n.comando({ tipo: 'porta', aberta: true }); P(n, 1); const pr = n.showEstado().parado; n.comando({ tipo: 'show', acao: 'normalizar' }); P(n, 3);
  ok(/Porta/.test(pr) && n.portaFechada && n.protOk && n.estado === 'rodando', 'porta aberta para tudo; "Normalizar e continuar" fecha a porta, confirma a proteção e o ciclo segue');
  const t3 = ate(n, () => n.cel.prontas >= 3, 400); ok(n.cel.aprovadas === 3 && n.nCol === 0, `a carroceria interrompida duas vezes sai APROVADA (${t3.toFixed(0)} s depois)`);
  ok(gravou === g0 && JSON.stringify(n.missoesOk) === miss0 && JSON.stringify(n.paraGravar()) === antes, 'durante a demonstração nada é gravado em data/ e nenhuma missão é marcada');
  n.comando({ tipo: 'show', on: false }); P(n, 1);
  ok(!n.show && !n.demo && n.modo === 'TEACH' && n.rede.fonte === null && !n.servo && !!n.jobs['MEU-JOB'] && n.job === 'MEU-JOB' && n.tools[1].nome === 'MINHA' && n.cel.prontas === 0 && JSON.stringify(n.paraGravar()) === antes && JSON.stringify(n.missoesOk) === miss0, 'sair devolve o job, a ferramenta e as missões do aluno, zera a estação e deixa a chave em TEACH');
  const c = novo(); c.redeEscrever('eip', Buffer.alloc(MR.BYTES_CLP)); ok(c.comando({ tipo: 'show', on: true }).ok === false && !c.show && c.modo === 'TEACH', 'com um CLP de verdade no comando a demonstração não entra (e avisa por quê)');
  const e = novo(); e.comando({ tipo: 'show', on: true }); P(e, 2); const b = Buffer.alloc(MR.BYTES_CLP); b[0] = 0xff; e.redeEscrever('modbus', b); P(e, 1); ok(e.rede.fonte === 'demo' && e.estado === 'rodando' && !e.extHold, 'CLP de verdade que aparece no meio da demonstração é ignorado até sair dela'); }

console.log('\nRealidade virtual: certificado HTTPS próprio');
{ const CERT = require('../src/certificado'), crypto = require('crypto'); const c = CERT.gerar(['192.168.0.57', '172.20.10.3']), x = new crypto.X509Certificate(c.cert);
  ok(x.verify(x.publicKey) && x.checkPrivateKey(crypto.createPrivateKey(c.chave)) && !x.ca, 'certificado gerado sem dependências: X.509 válido, assinado com a própria chave (EC P-256) e sem poder de autoridade');
  ok(x.checkIP('172.20.10.3') && x.checkIP('192.168.0.57') && x.checkIP('127.0.0.1') && x.checkHost('localhost') && !x.checkIP('10.0.0.1'), 'vale para os IPs deste PC, para 127.0.0.1 e para localhost, e para nenhum outro');
  const dias = (new Date(x.validTo) - Date.now()) / 864e5; ok(dias > 390 && dias < 398 && new Date(x.validFrom) < new Date(), `validade de ${Math.round(dias)} dias a partir de hoje`);
  const velho = Object.assign({}, c, { ate: Date.now() + 10 * 864e5 });
  ok(CERT.serve(c, ['172.20.10.3']) && !CERT.serve(c, ['10.0.0.9']) && !CERT.serve(velho, ['172.20.10.3']) && !CERT.serve(null, []), 'o certificado guardado é reaproveitado (o celular aceita o aviso uma vez só); gera outro se o IP do PC mudar ou se faltar menos de 30 dias'); }

console.log('\nMissões');
{ const n = novo(); const l0 = n.lento().missoes; ok(l0.length === 18 && l0.every((m) => m.titulo && m.texto && m.dica), '18 missões com título, texto e dica');
  ligaTeach(n); P(n, 0.5); for (let i = 0; i < 6; i++) jog(n, i, i === 1 ? -1 : 1, 1.2); n.comando({ tipo: 'coord', c: 'XYZ' }); for (let i = 0; i < 3; i++) jog(n, i, -1, 1.5); P(n, 1); const feitas = n.lento().missoes.filter((m) => m.ok).map((m) => m.id); ok(feitas.includes('servo') && feitas.includes('joint') && feitas.includes('xyz'), `ligar o servo e mover em JOINT e XYZ concluem as missões: ${feitas.join(', ')}`); }

console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
