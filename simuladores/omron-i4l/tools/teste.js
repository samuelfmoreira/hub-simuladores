'use strict';
/**
 * Testes do simulador do SCARA Omron i4L (só Node). Termina em "N verificações, 0 falha(s)".
 * Confere números de catálogo, cinemática, o interpretador eV+, o ciclo do template da Omron, a segurança,
 * a colisão, a gravação, o botão Simular e a rede (processo em Modbus TCP e robô em EtherNet/IP, por pacotes de verdade em 127.0.0.1).
 */
const net = require('net');
const C = require('../src/cinematica'), K = require('../src/modelos'), TG = require('../src/tags');
const { novo } = require('./sim');
const { cicloAdept } = require('./ciclo-adept');
let n = 0, falhas = 0;
function ok(cond, nome, extra) { n++; if (!cond) { falhas++; console.log('  FALHOU: ' + nome + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const aperta = (s, b, t = 0.3) => { s.comando({ tipo: 'celula', acao: 'botao', b, v: true }); s.roda(t); s.comando({ tipo: 'celula', acao: 'botao', b, v: false }); };
function ligaHP(s) { const r = s.comando({ tipo: 'hp' }); s.roda(0.2); s.comando({ tipo: 'fp', acao: 'hp' }); s.roda(0.1); return r; }
function prog(s, nome, corpo) { return s.comando({ tipo: 'prog', acao: 'salvar', texto: `.PROGRAM ${nome}()\n${corpo}\n.END`, modulo: 'teste' }); }

async function main() {
  console.log('1. catálogo e cinemática');
  for (const [id, M] of Object.entries(K.MODELOS)) {
    ok(perto(M.L1 + M.L2, M.alcance, 0.01), `${id}: L1 + L2 = alcance`);
    const f = C.direta(M, M.pronto);
    ok(perto(f.Y, 0, 0.1) && perto(f.x, { 350: 250, 450: 300, 550: 350 }[M.alcance], 0.2), `${id}: posição READY do manual cai sobre o eixo X`, [f.x, f.Y]);
    ok(perto(f.z, M.zTopo - 10, 1e-6), `${id}: Z do flange em READY = topo − 10 mm`);
    const rmin = Math.hypot(M.L1 + M.L2 * Math.cos(M.limJ2 * C.D), M.L2 * Math.sin(M.limJ2 * C.D));
    ok(perto(rmin, M.raioMin, 7), `${id}: raio mínimo do envelope bate com o desenho (±7 mm)`, [rmin, M.raioMin]);
    for (const q of [[10, 40, 30, -70], [-100, 120, 150, 200], [60, -90, 5, 0]]) { const r = C.inversa(M, C.direta(M, q), q[1] >= 0, q); ok(!r.erro && r.q.every((v, i) => perto(v, q[i], 1e-6)), `${id}: inversa(direta(q)) = q`, r.q); }
    ok(C.inversa(M, C.T(M.alcance + 5, 0, 100, 0, 180, 180), true, M.pronto).erro === 'alcance', `${id}: fora do alcance é recusado`);
    const t = cicloAdept(id, 250).t;
    ok(Math.abs(t - M.ciclo) / M.ciclo < 0.12, `${id}: ciclo Adept simulado dentro de 12 % do catálogo`, [+t.toFixed(3), M.ciclo]);
  }
  ok(K.VEL_MAX.join() === '456,456,800,6000', 'velocidades máximas das juntas do manual');
  const ab = C.compor(C.T(100, 50, 30, 0, 180, 170), C.T(10, 0, 60, 0, 0, 20));
  ok(perto(ab.z, -30, 1e-9) && perto(C.compor(ab, C.inverso(C.T(10, 0, 60, 0, 0, 20))).x, 100, 1e-9), 'composição e inversa de transformações');

  console.log('2. robô: energia, High Power, modos, freio, LED');
  let s = novo();
  ok(s.robo.led().cor === 'azul' && s.robo.led().modo === 'respira', 'LED azul respirando parado e sem erro');
  let r = s.comando({ tipo: 'hp' }); ok(s.robo.hp === 1, 'pedido de High Power deixa a lâmpada piscando');
  s.roda(10.5); ok(s.robo.hp === 0, 'sem apertar o botão em 10 s o pedido expira (safety timeout)');
  ligaHP(s); ok(s.robo.hp === 2 && s.robo.led().cor === 'verde' && s.robo.led().hz === 1, 'High Power ligado: LED verde a 1 Hz em Automático');
  s.comando({ tipo: 'fp', acao: 'modo', v: 'manual' }); s.roda(0.3); ok(s.robo.hp === 0, 'mudar a chave de modo desliga o High Power');
  s.comando({ tipo: 'pend', acao: 'power' }); s.roda(1); ok(s.robo.hp === 1, 'em Manual o pedido espera o botão de habilitação');
  s.comando({ tipo: 'pend', acao: 'enable', v: 1 }); s.roda(1); ok(s.robo.hp === 2 && s.robo.led().hz === 0.25, 'habilitação no meio liga; LED verde a 0,25 Hz em Manual');
  s.comando({ tipo: 'pend', acao: 'modo', v: 'world' }); s.comando({ tipo: 'pend', acao: 'jog', eixo: 1, sinal: 1, pct: 100 }); s.roda(0.4);
  ok(s.robo.mov.velTcp <= 251 && s.robo.mov.velTcp > 200, 'jog em Manual limitado a 250 mm/s', s.robo.mov.velTcp); s.comando({ tipo: 'pend', acao: 'jog' });
  s.comando({ tipo: 'pend', acao: 'enable', v: 2 }); s.roda(0.3); ok(s.robo.hp === 0, 'apertar a habilitação até o fim (ou soltar) desliga');
  s.comando({ tipo: 'pend', acao: 'modo', v: 'comp' }); s.comando({ tipo: 'fp', acao: 'modo', v: 'auto' });
  ok(!s.comando({ tipo: 'bancada', acao: 'mao', j: 2, v: 50 }).ok, 'J3 tem freio: não se move com a mão');
  ok(s.comando({ tipo: 'bancada', acao: 'mao', j: 0, v: 10 }).ok && perto(s.robo.q[0], 10, 1e-9), 'J1 não tem freio: move com a mão sem High Power');
  s.comando({ tipo: 'bancada', acao: 'apoio', v: false }); s.comando({ tipo: 'bancada', acao: 'freio', v: true }); const z0 = s.robo.q[2]; s.roda(1); ok(s.robo.q[2] > z0 + 20, 'freio solto sem apoio: o fuso desce'); s.comando({ tipo: 'bancada', acao: 'freio', v: false });
  s.comando({ tipo: 'bancada', acao: 'falha', f: 'lampada', v: true }); r = s.comando({ tipo: 'hp' }); ok(!r.ok && s.robo.ultimoErro.cod === -924, 'lâmpada queimada bloqueia o High Power com o erro -924');
  s.comando({ tipo: 'bancada', acao: 'falha', f: 'lampada', v: false });
  s.comando({ tipo: 'bancada', acao: 'alim24', v: false }); s.roda(0.1); ok(s.robo.led().cor === 'apagado', 'sem 24 VCC o LED apaga');
  s.comando({ tipo: 'bancada', acao: 'alim24', v: true }); s.roda(0.5); ok(s.robo.led().cor === 'branco', 'partida: LED branco'); s.roda(2); ok(s.robo.led().cor === 'azul' && s.robo.led().modo === 'fixo', 'partida: LED azul fixo'); s.roda(5); ok(s.robo.ligado, 'controlador pronto depois da partida');
  ligaHP(s); s.comando({ tipo: 'bancada', acao: 'alim48', v: false }); s.roda(0.1); ok(s.robo.hp === 0 && s.robo.ultimoErro.cod === -670, 'sem 48 VCC: High Power cai com -670');

  console.log('3. eV+: linguagem');
  s = novo(); ligaHP(s); s.comando({ tipo: 'vel', v: 100 });
  r = prog(s, 't.ling', `AUTO i, soma\nsoma = 0\nFOR i = 1 TO 10 STEP 2\n soma = soma + i\nEND\nDO\n soma = soma + 1\nUNTIL soma >= 30\nWHILE soma > 26 DO\n soma = soma - 1\n IF soma == 28 THEN\n  NEXT\n END\nEND\nCASE soma OF\n VALUE 1, 2:\n  x = 1\n VALUE 26:\n  x = 2\n ANY\n  x = 3\nEND\n$s = "a" + "b"\ny = BITS(2001, 4)\nBITS 2001, 4 = 5\nw = BITS(2001,4) + (^B101 BAND 4) + 7 MOD 4 + ABS(-2) + INT(3.9)\nSET p = TRANS(250,0,150,0,180,180)\nSET q = SHIFT(p BY 10, 20, -30):TRANS(0,0,5)\nDECOMPOSE v[] = q\nd = DISTANCE(p, q)\nTYPE "ok ", /F6.2, d, " ", $s`);
  ok(r.ok && !r.erros.length, 'programa de teste compila', r.erros);
  s.comando({ tipo: 'tarefa', acao: 'executar', n: 1, prog: 't.ling' }); s.roda(0.2);
  const g = (k) => s.vp.vars.get(k);
  ok(g('x') === 2, 'FOR/DO/WHILE/NEXT/CASE', g('x')); ok(g('w') === 5 + 4 + 3 + 2 + 3, 'BITS, BAND, MOD, ABS, INT', g('w'));
  ok(perto(g('v').d[0], 260, 1e-9) && perto(g('v').d[2], 115, 1e-9), 'SHIFT, composição e DECOMPOSE', g('v').d);
  ok(s.vp.saida.some((l) => l.startsWith('ok ') && l.endsWith(' ab')), 'TYPE com formato e string');
  r = prog(s, 't.erro', 'IF 1 THEN\nx = ');
  ok(r.erros.length >= 2, 'erros de compilação apontados por linha', r.erros.length);
  r = s.comando({ tipo: 'tarefa', acao: 'executar', n: 1, prog: 't.erro' }); ok(!r.ok && /not executable/.test(r.msg), 'programa com erro não executa');
  prog(s, 't.und', 'x = naoexiste + 1'); s.comando({ tipo: 'tarefa', acao: 'executar', n: 1, prog: 't.und' }); s.roda(0.1);
  ok(s.vp.tarefas[1].estado === 2 && /Undefined value/.test(s.vp.tarefas[1].motivo), 'variável indefinida para a tarefa com *Undefined value*');

  console.log('4. eV+: movimento');
  prog(s, 't.mov', 'TOOL TRANS(0,0,60)\nSPEED 100 ALWAYS\nMOVE safe.loc\nBREAK\nt1 = TIMER(-3)\nMOVES SHIFT(safe.loc BY 0, 100, 0)\nBREAK\nt2 = TIMER(-3) - t1\nSPEED 50 MMPS\nMOVES safe.loc\nBREAK\nt3 = TIMER(-3) - t1 - t2\nHERE aqui.fim\nMOVE TRANS(600,0,100,0,180,180)');
  s.comando({ tipo: 'tarefa', acao: 'executar', n: 0, prog: 't.mov' }); s.roda(6);
  ok(perto(g('aqui.fim').x, 200, 0.01) && perto(g('aqui.fim').z, 150, 0.01), 'MOVE/MOVES chegam na location', g('aqui.fim'));
  ok(g('t2') < 0.45, 'reta de 100 mm a 100 % leva menos de 0,45 s', g('t2')); ok(perto(g('t3'), 2.0, 0.15), 'SPEED 50 MMPS: 100 mm em ~2 s', g('t3'));
  ok(s.vp.tarefas[0].estado === 2 && s.vp.tarefas[0].erro.cod === -610, 'destino fora do alcance: *Location out of range* (-610)', s.vp.tarefas[0].erro);
  prog(s, 't.j', 'MOVE #PPOINT(150, 0, 10, 0)'); s.comando({ tipo: 'tarefa', acao: 'executar', n: 0, prog: 't.j' }); s.roda(0.2);
  ok(s.vp.tarefas[0].erro && s.vp.tarefas[0].erro.cod === -1002, 'junta além do limite: *Position out of range* Jt 1 (-1002)', s.vp.tarefas[0].erro);
  prog(s, 't.sem', 'MOVE safe.loc'); s.comando({ tipo: 'tarefa', acao: 'executar', n: 2, prog: 't.sem' }); s.roda(0.1);
  ok(/not attached/.test(s.vp.tarefas[2].motivo), 'tarefa sem ATTACH não move o robô');
  s.comando({ tipo: 'monitor', linha: 'do move safe.loc' }); s.roda(2); s.comando({ tipo: 'monitor', linha: 'where' }); ok(s.vp.saida.some((l) => /200\.000\s+0\.000\s+150\.000/.test(l)), 'Monitor: DO MOVE e WHERE');
  // colisão: desce com a ponta em cima da esteira de entrada
  prog(s, 't.col', 'MOVE TRANS(100,-230,150,0,180,180)\nBREAK\nSPEED 20\nMOVES TRANS(100,-230,20,0,180,180)'); s.comando({ tipo: 'tarefa', acao: 'executar', n: 0, prog: 't.col' }); s.roda(4);
  ok(s.robo.hp === 0 && s.robo.ultimoErro.cod === -1007 && s.robo.aqui().z > 40, 'bater na esteira: *Motor stalled* (-1007), High Power cai e o braço para', [s.robo.ultimoErro.cod, s.robo.aqui().z]);
  ok(s.robo.led().cor === 'vermelho' && s.robo.led().modo === 'pisca', 'erro de sistema: LED vermelho piscando');

  console.log('5. ciclo do template da Omron com o CLP virtual');
  s = novo(); s.comando({ tipo: 'celula', acao: 'demo', v: true });
  ok(s.comando({ tipo: 'tarefa', acao: 'executar', n: 5, prog: 'rob.monitor' }).ok, 'EXECUTE 5 rob.monitor'); s.roda(0.5);
  ok(s.vp.tarefas[3].estado === 4 && s.sinal(2), 'rob.monitor sobe rob.sinais na tarefa 3 e liga o.sem.falhas');
  aperta(s, 's1'); s.roda(0.5); ok(s.robo.hp === 1 && s.vp.saida.some((l) => /hi-power piscante/.test(l)), 'S1: rob.init pede o High Power e avisa no Monitor');
  s.comando({ tipo: 'fp', acao: 'hp' }); s.roda(30);
  const c1 = s.cel.cont.pecas; ok(c1 >= 8 && s.cel.cont.caidas === 0 && !(s.colisoes > 0), 'em 30 s entrega pelo menos 8 peças, sem cair nem bater', s.cel.cont);
  ok(s.cel.cont.pista[0] === c1, 'produto 1 vai para a pista 1');
  s.comando({ tipo: 'celula', acao: 'sel', v: 3 }); s.roda(15); ok(s.cel.cont.pista[2] >= 2, 'seletor em 3 (modelo 4 do template): peças na pista 3', s.cel.cont.pista);
  s.comando({ tipo: 'celula', acao: 'porta', v: false }); s.roda(1);
  ok(s.robo.hp === 0 && s.robo.ultimoErro.cod === -643 && !s.sinal(2) && s.vp.tarefas[0].estado !== 4, 'porta aberta em Automático: E-STOP (-643), tarefa 0 para, o.sem.falhas cai');
  ok(!s.plc.mb.bitsS[0] && !s.plc.eip.bitsS[1], 'CLP virtual: para a esteira (Modbus) e tira o ciclo do robô (EtherNet/IP)');
  s.comando({ tipo: 'celula', acao: 'porta', v: true }); s.roda(1); aperta(s, 's1'); s.roda(1); s.comando({ tipo: 'fp', acao: 'hp' }); const c2 = s.cel.cont.pecas; s.roda(20);
  ok(s.cel.cont.pecas > c2 + 3, 'fecha a porta, S1 e High Power: o ciclo volta sozinho', [c2, s.cel.cont.pecas]);
  const d0 = s.cel.cont.descarte; aperta(s, 's2'); s.roda(10);
  ok(s.vp.tarefas[0].estado === 1 && perto(s.robo.aqui().x, 200, 0.5) && !s.cel.presa && !(s.colisoes > 0), 'S2: termina o ciclo, não fica peça na garra, volta para safe.loc e não houve colisão', [s.vp.tarefas[0].estado, s.robo.aqui().x, s.cel.cont.descarte - d0]);
  for (const id of ['i4-450L', 'i4-550L', 'i4-550L-350Z']) {
    const m = novo(); m.comando({ tipo: 'bancada', acao: 'modelo', v: id }); m.comando({ tipo: 'celula', acao: 'demo', v: true }); m.comando({ tipo: 'tarefa', acao: 'executar', n: 5, prog: 'rob.monitor' }); m.roda(0.5); aperta(m, 's1'); m.roda(0.5); m.comando({ tipo: 'fp', acao: 'hp' }); m.roda(25);
    ok(m.cel.cont.pecas >= 5 && !(m.colisoes > 0), `${id}: o mesmo workspace faz o ciclo`, m.cel.cont);
  }

  console.log('6. gravação e restauração');
  s = novo(); s.comando({ tipo: 'var', acao: 'definir', nome: 'ponto.a', t: 'loc', v: [210, 10, 120, 0, 180, 90] }); prog(s, 'meu.prog', 'TYPE "oi"');
  const salvo = JSON.parse(JSON.stringify(s.paraGravar())); const s2 = novo(salvo);
  ok(s2.vp.progs.has('meu.prog') && s2.vp.vars.get('ponto.a').r === 90, 'programas e variáveis voltam ao reabrir');
  s2.comando({ tipo: 'restaurar' }); ok(!s2.vp.progs.has('meu.prog') && s2.vp.progs.has('rob.main'), 'restaurar volta ao workspace de fábrica');

  console.log('7. botão Simular, soft signals sem CLP e falhas do processo');
  s = novo(); r = s.comando({ tipo: 'simular' }); ok(r.ok && s.plc.demo && s.sim.on, 'Simular liga o CLP virtual e começa a sequência');
  s.roda(6); ok(s.robo.hp === 2 && s.vp.tarefas[5].estado === 4 && s.sim.fase === 'rodando', 'Simular: High Power, rob.monitor na tarefa 5 e partida, sem tocar em mais nada', [s.robo.hp, s.sim.fase, s.sim.msg]);
  s.roda(30); ok(s.cel.cont.pecas >= 8 && !(s.colisoes > 0) && s.fbEstado() === 3, 'Simular: em 30 s o ciclo entrega pelo menos 8 peças', s.cel.cont);
  s.comando({ tipo: 'celula', acao: 'falha', f: 'ar', v: true }); s.roda(6);
  ok(!s.cel.arOk && !s.demo.ciclo && s.plc.mb.bitsS[4] && !s.cel.presa, 'registro de ar fechado: SP1 cai, o CLP tira o ciclo e acende o vermelho', [s.cel.pAr, s.demo.ciclo]);
  s.comando({ tipo: 'celula', acao: 'falha', f: 'ar', v: false }); s.roda(3); ok(s.cel.arOk, 'ar de volta: SP1 volta a 1');
  s.comando({ tipo: 'celula', acao: 'falha', f: 'q1', v: true }); s.plc.mb.bitsS[0] = true; s.roda(0.1); ok(!s.cel.gira1, 'disjuntor-motor Q1 desarmado: M1 comandado mas a esteira não gira');
  s.comando({ tipo: 'simular', on: false }); ok(!s.sim.on && !s.demo.ciclo, 'parar a simulação tira o ciclo');
  // depuração com o ciclo rodando: breakpoint, Step Over, Step Into e Proceed sem o rob.monitor reiniciar a tarefa 0
  s = novo(); s.comando({ tipo: 'simular' }); s.roda(12); const pc0 = s.cel.cont.pecas; s.comando({ tipo: 'bp', prog: 'rob.place', linha: 5 }); s.roda(6);
  let t0 = s.retrato().tar.find((x) => x.n === 0); ok(t0.e === 2 && t0.m === 'Breakpoint' && t0.a === 'rob.place' && t0.l === 5, 'breakpoint (F9) para a tarefa 0 no rob.place, linha 5', t0);
  s.roda(5); t0 = s.retrato().tar.find((x) => x.n === 0); ok(t0.e === 2 && t0.a === 'rob.place' && t0.l === 5 && s.vp.tarefas[5].estado === 4 && !(s.colisoes > 0), 'parada no breakpoint: o rob.monitor não reinicia o rob.main e nada bate', [t0.e, t0.a, t0.l, s.vp.tarefas[5].estado]);
  s.comando({ tipo: 'tarefa', acao: 'sobre', n: 0 }); s.roda(3); t0 = s.retrato().tar.find((x) => x.n === 0); ok(t0.e === 2 && t0.a === 'rob.place' && t0.l > 5, 'Step Over (F10) anda uma instrução e para', [t0.a, t0.l]);
  s.comando({ tipo: 'bp', acao: 'limpar' }); s.comando({ tipo: 'tarefa', acao: 'continuar', n: 0 }); s.roda(15);
  ok(s.cel.cont.pecas >= pc0 + 3 && s.vp.tarefas[5].estado === 4 && s.vp.tarefas[0].estado === 4 && !(s.colisoes > 0) && s.robo.hp === 2, 'Proceed (F5): o ciclo segue normalmente depois da depuração', [pc0, s.cel.cont.pecas, s.vp.tarefas[5].motivo]);
  // o High Power cai com a simulação rodando: a sequência avisa e para
  s.comando({ tipo: 'bancada', acao: 'falha', f: 'quente', v: true }); s.roda(2); ok(!s.sim.on && s.sim.fase === 'erro' && /High Power caiu/.test(s.sim.msg), 'Simular: se o High Power cai, a simulação para e avisa', s.sim);
  s.comando({ tipo: 'simular' }); s.roda(25); ok(s.sim.fase === 'rodando' && s.robo.hp === 2 && s.cel.cont.pecas > pc0 + 6, 'Simular de novo: limpa as tarefas paradas e o ciclo volta', [s.sim, s.cel.cont.pecas]);
  s = novo(); s.comando({ tipo: 'celula', acao: 'emerg' }); s.comando({ tipo: 'celula', acao: 'botao', b: 's0', v: true }); s.comando({ tipo: 'simular' }); s.roda(8);
  ok(s.sim.fase === 'rodando' && !s.cel.painel.s0, 'Simular destrava a emergência da célula e parte mesmo assim', s.sim);
  s = novo(); ok(!s.sinal(2034), 'sem CLP o soft signal 2034 começa em 0'); s.comando({ tipo: 'sinal', n: 2034, v: true }); ok(s.sinal(2034), 'sem CLP: 2034 liga pela janela Digital I/O (como no ACE)');
  s.comando({ tipo: 'celula', acao: 'demo', v: true }); s.roda(0.1); ok(!s.sinal(2034) && !s.comando({ tipo: 'sinal', n: 2034, v: true }).ok, 'com o CLP virtual o 2034 passa a vir da rede');
  s.comando({ tipo: 'sinal', n: 2034, forcar: true }); ok(s.sinal(2034), 'forçar sobrepõe o valor do CLP'); s.comando({ tipo: 'sinal', n: 2034, forcar: null });

  console.log('8. rede: processo em Modbus TCP e robô em EtherNet/IP (pacotes reais em 127.0.0.1)');
  const { ServidorModbus } = require('../src/modbus/servidor'); const { criaEip } = require('../src/eip/fachada'); const { VirtualScanner } = require('../src/eip/scanner');
  s = novo(); const relogio = setInterval(() => s.roda(0.02), 20);
  const mb = new ServidorModbus(s, { porta: 15502, ip: '127.0.0.1' }); mb.iniciar(); await new Promise((x) => setTimeout(x, 150));
  const sock = net.connect(15502, '127.0.0.1'); await new Promise((x) => sock.once('connect', x));
  const pede = (fc, a, q, extra) => new Promise((res) => { sock.once('data', (d) => res(d.subarray(7))); const e = extra || Buffer.alloc(0); sock.write(Buffer.concat([Buffer.from([0, 1, 0, 0, 0, 6 + e.length, 1, fc, a >> 8, a & 255, q >> 8, q & 255]), e])); });
  let p = await pede(2, 0, 16); ok(p[0] === 2 && p[1] === 2 && (p[2] & 0x10) && (p[2] & 0x40) && (p[2] & 0x80) && (p[3] & 0x04), 'FC02: S2 (NF), S0 (NF), porta fechada e SP1 em 1 no repouso', [...p]);
  ok((p[2] & 0x01) === 1, 'FC02: B1 em 1 (há peça no ponto de pega)');
  p = await pede(4, 0, 3); ok(p[0] === 4 && p.readInt16BE(2) === 0 && p.readInt16BE(6) === 55, 'FC04: contador em 0 e pressão do ar 0,55 MPa', [p.readInt16BE(2), p.readInt16BE(6)]);
  await pede(15, 0, 8, Buffer.from([1, 0x05])); await new Promise((x) => setTimeout(x, 60));
  ok(s.cel.m1 && !s.cel.m2 && s.cel.luz.v, 'FC15: o CLP liga M1 e o sinaleiro verde');
  ok(!s.sinal(2034) && s.fbEstado() === 1, 'Modbus não mexe no robô: 2034 continua 0 e FB.STATE = 1 (sem EtherNet/IP)');
  await pede(16, 0, 2, Buffer.from([4, 0, 50, 0, 0])); await new Promise((x) => setTimeout(x, 60)); ok(perto(s.cel.vel1, 0.5, 1e-9) && s.cel.vel2 === 1, 'FC16: Vel_M1 = 50 % e Vel_M2 = 0 (100 %)');
  p = await pede(3, 0, 2); ok(p[0] === 3 && p.readInt16BE(2) === 50, 'FC03 lê de volta Vel_M1');
  p = await pede(3, 0, 9); ok(p[0] === 0x83 && p[1] === 2, 'endereço que não existe responde exceção 2');
  p = await pede(4, 0, 17); ok(p[0] === 0x84 && p[1] === 2, 'a posição do robô não está mais no Modbus (exceção 2)');
  sock.destroy(); await new Promise((x) => setTimeout(x, 1800)); ok(!s.cel.m1 && !s.cel.luz.v, 'Modbus caiu: motores e sinaleiros vão a zero (estado seguro)'); mb.parar();
  const eip = criaEip(s, { ip: '127.0.0.1' }); eip.iniciar(); await new Promise((x) => setTimeout(x, 200));
  const sc = new VirtualScanner();
  try {
    await sc.connect('127.0.0.1'); const idn = await sc.listIdentity(); ok(/i4L-SIM/.test(JSON.stringify(idn)), 'EtherNet/IP: ListIdentity responde i4L-SIM');
    await sc.forwardOpen({ inWords: TG.EIP_IN_WORDS, outWords: TG.EIP_OUT_WORDS, rpiMs: 20 }); sc.run = true; sc.out = [0x0003, 0, 0, 0, 5]; await new Promise((x) => setTimeout(x, 400));
    ok(s.sinal(2033) && s.sinal(2034) && !s.sinal(2035) && s.plc.eip.regS[3] === 5 && s.vp.vars.get('q_int_4') === 5, 'EtherNet/IP: O→T liga os soft signals 2033 e 2034 e q_int_4 = 5');
    ok(!s.cel.m1, 'EtherNet/IP não mexe no processo: M1 continua desligado');
    ok(s.fbEstado() === 3, 'FB.STATE = 3 com o scanner trocando dados');
    ok(sc.inputs.length === TG.EIP_IN_WORDS && sc.inputs[2] === 2500 && sc.inputs[10] === 50 && (sc.inputs[0] & 0x0200) && (sc.inputs[0] & 0x0800), 'EtherNet/IP: T→O traz Robo_X = 2500, monitor 50 %, Auto e Calibrado', sc.inputs.slice(0, 4));
    s.comando({ tipo: 'sinal', n: 2001, v: true }); s.comando({ tipo: 'sinal', n: 3, v: true }); await new Promise((x) => setTimeout(x, 200));
    ok((sc.inputs[1] & 1) && (sc.inputs[0] & 4), 'EtherNet/IP: soft signal 2001 e saída digital 3 do robô chegam ao CLP', sc.inputs.slice(0, 2));
    let recusou = false; const sc2 = new VirtualScanner(); await sc2.connect('127.0.0.1'); try { await sc2.forwardOpen({ inWords: 4, outWords: 4, rpiMs: 20 }); } catch (e) { recusou = true; } ok(recusou, 'EtherNet/IP: tamanho errado é recusado'); sc2.disconnect();
    sc.disconnect(); await new Promise((x) => setTimeout(x, 1900)); ok(!s.sinal(2034) && s.fbEstado() === 1, 'EtherNet/IP caiu: soft signals do CLP vão a zero e FB.STATE volta a 1');
  } catch (e) { ok(false, 'EtherNet/IP: ' + e.message); }
  try { sc.disconnect(); } catch (_) { /* já fechado */ } eip.parar(); clearInterval(relogio);

  console.log(`\n${n} verificações, ${falhas} falha(s)`);
  setTimeout(() => process.exit(falhas ? 1 : 0), 100);
}
main().catch((e) => { console.error(e); process.exit(1); });
