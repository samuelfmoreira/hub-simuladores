'use strict';
// Testes automáticos do núcleo (rode com: node tools/teste.js). Termina com "0 falha(s)" quando está tudo certo.
const K = require('../src/cinematica');
const KRL = require('../src/krl');
const { Nucleo } = require('../src/nucleo');
const { PINO, PLACA, FERRAMENTAS } = require('../src/celula');
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok ' : 'FALHA'}  ${msg}`); if (!cond) falhas++; };
const rodar = (n, s, cada) => { for (let t = 0; t < s; t += 0.002) { n.passo(0.002); if (cada) cada(); } };
const c = (n, o) => n.comando(o);

console.log('Cinemática do KR 10 R1100-2');
{ const f = K.direta(K.ROBO.home); ok(Math.abs(f.p[0] - 630) < 1e-6 && Math.abs(f.p[2] - 985) < 1e-6, `HOME (0,-90,90,0,0,0): flange em X 630, Z 985 (${f.p.map((v) => v.toFixed(1))})`);
  const e = K.direta([0, 0, 0, 0, 0, 0]).punho, alc = K.ROBO.a1 + K.ROBO.l2 + Math.hypot(K.ROBO.l4, K.ROBO.a3); ok(Math.abs(e[0] - 1100) < 1e-6 && Math.abs(e[2] - 425) < 1e-6 && Math.abs(alc - 1100.6) < 0.05, `braço esticado: punho em X 1100, Z 425; alcance máximo pelas cotas = ${alc.toFixed(1)} mm (ficha: 1101 mm)`);
  let s = 12345, pior = 0, ruins = 0; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 2000; i++) { const q = K.ROBO.lim.map((l) => l[0] + (l[1] - l[0]) * rnd()), F = K.direta(q), r = K.inversa(F, q); if (!r.q) { ruins++; continue; } const G = K.direta(r.q); pior = Math.max(pior, K.norma(K.sub(F.p, G.p)) + K.anguloEntre(F.R, G.R)); if (r.q.some((v, k) => Math.abs(v - q[k]) > 1e-4)) ruins++; }
  ok(ruins === 0 && pior < 1e-4, `inversa devolve os mesmos eixos em 2000 poses (pior erro ${pior.toExponential(1)})`);
  ok(K.inversa(K.frame(1400, 0, 400, 0, 90, 0), K.ROBO.home).erro === 'alcance', 'ponto a 1400 mm: fora do envelope'); }

console.log('\nSegurança, modos e jog');
{ const n = new Nucleo(); c(n, { tipo: 'jog', i: 0, dir: 1 }); rodar(n, 0.3); ok(n.q[0] === 0 && n.msgs.some((m) => m.num === 203), 'jog sem habilitação: não anda e mostra KSS00203');
  c(n, { tipo: 'habil', pos: 1 }); rodar(n, 0.01); ok(n.drives, 'habilitação no meio: acionamentos ligados');
  c(n, { tipo: 'hov', v: 100 }); c(n, { tipo: 'jog', i: 0, dir: 1 }); rodar(n, 0.4); ok(n.q[0] > 3, `jog A1+ anda (${n.q[0].toFixed(1)}°)`);
  rodar(n, 0.2); const a = n.q[0]; rodar(n, 0.4); ok(Math.abs(n.q[0] - a) < 1e-9, 'sem renovar a tecla por 0,5 s o jog para (vigia de tela fechada)');
  c(n, { tipo: 'jogSC', sc: 'world' }); const p0 = n.posAtual(); let vmax = 0, ant = K.fMul(K.direta(n.q), n.tools[n.toolAt].f).p;
  c(n, { tipo: 'jog', i: 2, dir: -1 }); for (let t = 0; t < 0.4; t += 0.002) { n.passo(0.002); const p = K.fMul(K.direta(n.q), n.tools[n.toolAt].f).p; vmax = Math.max(vmax, K.norma(K.sub(p, ant)) / 0.002); ant = p; }
  const p1 = n.posAtual(); ok(p1.z < p0.z - 50 && Math.abs(p1.x - p0.x) < 0.01 && Math.abs(p1.y - p0.y) < 0.01, `jog World Z-: desce em linha reta (${(p0.z - p1.z).toFixed(0)} mm)`); ok(vmax <= 250.5, `T1: TCP nunca passa de 250 mm/s (máx. ${vmax.toFixed(0)})`);
  c(n, { tipo: 'jog', i: 2, dir: 0 }); c(n, { tipo: 'inc', v: 10 }); c(n, { tipo: 'jog', i: 0, dir: 1 }); const x0 = n.posAtual().x; for (let i = 0; i < 6; i++) { c(n, { tipo: 'jogVivo' }); rodar(n, 0.2); } ok(Math.abs(n.posAtual().x - x0 - 10) < 0.01, 'jog incremental de 10 mm anda exatamente 10 mm e para');
  c(n, { tipo: 'jog', i: 0, dir: 0 }); c(n, { tipo: 'inc', v: 0 }); c(n, { tipo: 'jogSC', sc: 'eixos' }); c(n, { tipo: 'jog', i: 0, dir: 1 }); for (let i = 0; i < 120 && !n.temAck(); i++) { c(n, { tipo: 'jogVivo' }); rodar(n, 0.2); }
  if (!n.msgs.some((m) => m.num === 205)) console.log('     ', n.q.map((v) => v.toFixed(1)), n.msgs.map((m) => m.texto), n.dicas.slice(-1));
  ok(n.msgs.some((m) => m.num === 205 && /\+A1/.test(m.texto)) && n.q[0] <= 170 && n.q[0] > 169.5, 'limite de software +A1 (170°): para no limite e mostra KSS00205');
  c(n, { tipo: 'msgTodas' }); c(n, { tipo: 'emerg', on: true }); rodar(n, 0.01); ok(!n.drives && n.msgs.some((m) => m.num === 1), 'emergência: acionamentos caem, KSS00001 EMERGENCY STOP');
  c(n, { tipo: 'emerg', on: false }); rodar(n, 0.01); ok(n.temAck() && !n.msgs.some((m) => m.num === 1), 'destravou: fica a mensagem de confirmação'); c(n, { tipo: 'msgOk' }); ok(!n.temAck() && n.mem.emergCiclo === 3, 'OK confirma');
  c(n, { tipo: 'habil', pos: 2 }); rodar(n, 0.01); ok(!n.drives, 'posição de pânico desliga os acionamentos');
  ok(c(n, { tipo: 'modo', m: 'AUT' }).ok === false, 'trocar o modo sem girar a chave é recusado'); c(n, { tipo: 'chave', on: true }); c(n, { tipo: 'modo', m: 'T2' }); ok(n.modo === 'T1', 'o modo só vale depois de voltar a chave'); c(n, { tipo: 'chave', on: false }); ok(n.modo === 'T2', 'T2 aplicado');
  c(n, { tipo: 'habil', pos: 1 }); rodar(n, 0.01); const q = n.q.slice(); c(n, { tipo: 'jog', i: 0, dir: 1 }); rodar(n, 0.2); ok(n.q.every((v, i) => v === q[i]), 'T2 não permite jog'); }

console.log('\nPrograma, BCO e modos de execução');
function exec(cen, prog, modo, tmax, antes) {
  const n = new Nucleo(); c(n, { tipo: 'cenario', id: cen }); c(n, { tipo: 'prog.sel', nome: prog });
  if (modo === 'AUT') { c(n, { tipo: 'chave', on: true }); c(n, { tipo: 'modo', m: 'AUT' }); c(n, { tipo: 'chave', on: false }); c(n, { tipo: 'drives', on: true }); } else c(n, { tipo: 'habil', pos: 1 });
  if (antes) antes(n); rodar(n, 0.05); let t = 0, starts = 0, vmax = 0, ant = null;
  while (t < tmax && n.sel.estado !== 'fim') {
    if (n.sel.estado !== 'rodando') { if (n.temAck() || starts > 60) break; c(n, { tipo: 'start', on: false }); c(n, { tipo: 'start', on: true }); starts++; }
    c(n, { tipo: 'jogVivo' }); rodar(n, 0.1, () => { const p = K.fMul(K.direta(n.q), n.tools[n.toolAt].f).p; if (ant) vmax = Math.max(vmax, K.norma(K.sub(p, ant)) / 0.002); ant = p; }); t += 0.1;
  }
  return { n, t, starts, vmax };
}
{ const r = exec('treinamento', 'ex_contorno', 'T1', 120); const a = r.n.cel.avaliar();
  ok(r.n.sel.estado === 'fim' && r.starts === 2, `ex_contorno em T1: 1º Start = BCO (para com "Programmed path reached"), 2º Start vai até o END (${r.t.toFixed(0)} s)`);
  ok(a.cobertura >= 0.99 && a.fora === 0 && r.n.nCol === 0, `cola cobre ${(a.cobertura * 100).toFixed(0)} % do contorno, nada fora, sem colisão`); ok(r.vmax <= 250.5, `em T1 o programa também respeita 250 mm/s (máx. ${r.vmax.toFixed(0)})`);
  const m = exec('treinamento', 'ex_contorno', 'T1', 120, (n) => c(n, { tipo: 'runMode', m: 'MSTEP' })); ok(m.n.sel.estado === 'fim' && m.starts >= 10, `modo Motion (#MSTEP): um Start por movimento (${m.starts} partidas)`);
  const t2 = exec('treinamento', 'ex_contorno', 'T1', 3); c(t2.n, { tipo: 'start', on: false }); const q = t2.n.q.slice(); rodar(t2.n, 0.3); ok(t2.n.sel.estado === 'parado' && t2.n.q.every((v, i) => v === q[i]), 'soltar o Start em T1 para o programa'); }
for (const [cen, prog, chave, alvo] of [['pickplace', 'ex_pick_place', 'nosNinhos', 4], ['paletizacao', 'ex_palete', 'noPalete', 12], ['maquina', 'ex_maquina', 'naSaida', 3], ['caixas', 'ex_palete_caixas', 'noPaleteCx', 12]]) {
  const r = exec(cen, prog, 'AUT', 400), a = r.n.cel.avaliar(); ok(r.n.sel.estado === 'fim' && a[chave] === alvo && r.n.nCol === 0 && a.quedas === 0, `${prog} em AUT: ${a[chave]} de ${alvo}, sem colisão nem queda (${r.t.toFixed(0)} s)`);
}
{ const r = exec('pickplace', 'ex_pick_place', 'AUT', 4); c(r.n, { tipo: 'porta', aberta: true }); rodar(r.n, 0.05); ok(r.n.sel.estado === 'parado' && !r.n.drives && r.n.msgs.some((m) => m.num === 207), 'abrir a porta da célula em AUT: para tudo, KSS00207');
  c(r.n, { tipo: 'porta', aberta: false }); rodar(r.n, 0.05); ok(r.n.msgs.some((m) => m.num === 207), 'fechar a porta não basta: falta o RESET PROTEÇÃO'); c(r.n, { tipo: 'protOk' }); rodar(r.n, 0.05); ok(!r.n.msgs.some((m) => m.num === 207) && r.n.temAck(), 'depois do reset sobra a confirmação');
  const m = new Nucleo(); c(m, { tipo: 'cenario', id: 'maquina' }); c(m, { tipo: 'habil', pos: 1 }); c(m, { tipo: 'jogSC', sc: 'world' }); c(m, { tipo: 'hov', v: 100 });
  m.q = K.inversa(K.fMul(K.frame(700, 0, 300, 0, 0, 180), K.fInv(m.tools[1].f)), [0, -90, 90, 0, 90, 0]).q; rodar(m, 0.05);
  c(m, { tipo: 'jog', i: 0, dir: 1 }); for (let i = 0; i < 20 && !m.temAck(); i++) { c(m, { tipo: 'jogVivo' }); rodar(m, 0.2); }
  ok(m.msgs.some((x) => x.num === 117) && m.nCol === 1 && m.posAtual().x < 860, `avançar para a máquina com a porta fechada: colisão detectada (KSS00117) e o robô para em X ${m.posAtual().x.toFixed(0)}`); }

console.log('\nAutomático Externo (CLP virtual, mesma sequência do PRG_ROBO.st)');
{ const n = new Nucleo(); c(n, { tipo: 'cenario', id: 'maquina' }); c(n, { tipo: 'chave', on: true }); c(n, { tipo: 'modo', m: 'EXT' }); c(n, { tipo: 'chave', on: false });
  ok(c(n, { tipo: 'start', on: true }).ok === false, 'em AUT EXT a tecla Start do smartPAD não parte o programa');
  c(n, { tipo: 'demo', on: true, pgno: 4, repetir: false }); let t = 0; while (t < 90 && !n.mem.extFim) { rodar(n, 0.5); t += 0.5; }
  const b = n.redeSaidas(); ok(n.mem.extFim === 'ex_maquina' && n.cel.avaliar().naSaida === 3 && n.nCol === 0, `PGNO 4 pelo CLP: o robô roda ex_maquina inteiro, 3 peças no rack de saída (${t.toFixed(0)} s)`);
  ok(b.readInt16LE(6) === 3 && (b[0] & 0x10) && !(b[0] & 0x20), 'telegrama para o CLP: Contador_Pecas = 3, Pgno_Req = 1, Appl_Run = 0');
  c(n, { tipo: 'cenario', id: 'pickplace' }); c(n, { tipo: 'demo', on: true, pgno: 2, repetir: false }); rodar(n, 6); const q = n.q.slice(); c(n, { tipo: 'demo', on: false }); rodar(n, 0.3); const q2 = n.q.slice(); rodar(n, 0.5);
  ok(n.sel && n.sel.estado === 'parado' && n.q.every((v, i) => v === q2[i]) && n.msgs.some((m) => m.num === 203), 'CLP some no meio do ciclo: sinais zerados, robô parado, KSS00203');
  c(n, { tipo: 'demo', on: true, pgno: 9, repetir: false }); c(n, { tipo: 'prog.cancelar' }); n.ext.cell = false; let u = 0; while (u < 10 && !n.msgs.some((m) => /P00/.test(m.texto))) { rodar(n, 0.5); u += 0.5; } ok(n.msgs.some((m) => /P00/.test(m.texto)), 'número de programa fora da tabela PGNO: mensagem P00 e o robô não parte'); }

console.log('\nEdição, KRL e calibração');
{ const n = new Nucleo(); c(n, { tipo: 'habil', pos: 1 }); rodar(n, 0.01); ok(c(n, { tipo: 'prog.novo', nome: 'meu1' }).ok && !c(n, { tipo: 'prog.novo', nome: '1x' }).ok, 'programa novo; nome inválido é recusado'); c(n, { tipo: 'prog.sel', nome: 'meu1' });
  ok(c(n, { tipo: 'lin.inserir', prog: 'meu1', apos: 2, l: { t: 'ptp', vel: 50, tool: 2, base: 0 } }).ok && n.progs.meu1.pontos.P1, 'PTP inserido ensina P1 na posição atual');
  ok(c(n, { tipo: 'lin.inserir', prog: 'meu1', apos: 3, l: { t: 'krl', txt: 'FOR i = 1 TO 3' } }).ok === false, 'linha de KRL só no grupo Expert'); c(n, { tipo: 'grupo', g: 'Expert', senha: 'errada' }); ok(n.grupo === 'User', 'senha errada não entra'); c(n, { tipo: 'grupo', g: 'Expert', senha: 'kuka' });
  for (const [i, txt] of ['DECL INT i, soma', 'FOR i = 1 TO 4', 'soma = soma + i * 2', 'ENDFOR', 'IF soma == 20 THEN', '$OUT[7] = TRUE', 'ELSE', '$OUT[8] = TRUE', 'ENDIF'].entries()) c(n, { tipo: 'lin.inserir', prog: 'meu1', apos: 3 + i, l: { t: 'krl', txt } });
  ok(n.sel.erros.length === 0, 'KRL com FOR e IF compila sem erro'); let st = 0; while (n.sel.estado !== 'fim' && st++ < 10) { c(n, { tipo: 'start', on: false }); c(n, { tipo: 'start', on: true }); for (let i = 0; i < 30 && n.sel.estado === 'rodando'; i++) { c(n, { tipo: 'jogVivo' }); rodar(n, 0.2); } }
  ok(n.sel.estado === 'fim' && n.sel.vars.SOMA === 20 && n.OUT[7] && !n.OUT[8], 'laço FOR soma 20 e o IF liga só a $OUT[7]');
  let e = ''; try { KRL.compilarLinha('IF x THEN y'); } catch (x) { e = x.message; } ok(/sobrou/.test(e), 'erro de sintaxe explica a causa');
  const g = n.paraGravar(), m = new Nucleo({ salvos: JSON.parse(JSON.stringify(g)) }); ok(m.progs.meu1 && m.progs.meu1.linhas.length === n.progs.meu1.linhas.length && g.progs.length === 1, 'só os programas do usuário são gravados e voltam ao reabrir'); }
{ const n = new Nucleo(); c(n, { tipo: 'habil', pos: 1 }); c(n, { tipo: 'cal.iniciar', metodo: 'xyz4', n: 4, nome: 'Aluno' });
  for (const abc of [[0, 0, 180], [0, 25, 180], [40, -20, 180], [-60, 15, 160]]) { n.q = K.inversa(K.fMul(K.frame(PINO[0], PINO[1], PINO[2], ...abc), K.fInv(FERRAMENTAS[2].tcp)), [20, -60, 100, 0, 60, 0]).q; c(n, { tipo: 'cal.ponto' }); }
  const r = c(n, { tipo: 'cal.salvar' }); ok(r.ok && Math.abs(r.dados.x - 25) < 0.05 && Math.abs(r.dados.z - 165) < 0.05 && r.erro < 0.05, `XYZ 4 pontos acha o TCP do bico: X ${r.dados.x} Y ${r.dados.y} Z ${r.dados.z} (erro ${r.erro} mm)`);
  c(n, { tipo: 'toolBase', tool: 2 }); c(n, { tipo: 'cal.iniciar', metodo: 'base3', n: 4, nome: 'Placa2' });
  for (const p of [[0, 0, 0], [250, 0, 0], [120, 180, 0]]) { n.q = K.inversa(K.fMul(K.fMul(PLACA.frame, K.frame(p[0], p[1], p[2], 0, 0, 180)), K.fInv(FERRAMENTAS[2].tcp)), [0, -60, 100, 0, 60, 0]).q; c(n, { tipo: 'cal.ponto' }); }
  const b = c(n, { tipo: 'cal.salvar' }); ok(b.ok && n.mem.calBase.dPos < 0.05 && n.mem.calBase.dAng < 0.05, `base 3 pontos reproduz a placa inclinada: X ${b.dados.x} Y ${b.dados.y} Z ${b.dados.z} A ${b.dados.a} B ${b.dados.b} C ${b.dados.c}`);
  rodar(n, 0.6); ok(n.missoesOk.calTool && n.missoesOk.calBase, 'as missões de calibração são reconhecidas'); }

console.log('\nGarra de ventosas e troca de palete');
{ const n = new Nucleo(); c(n, { tipo: 'cenario', id: 'caixas' }); c(n, { tipo: 'habil', pos: 1 }); rodar(n, 0.05);
  ok(n.toolAt === 3 && n.tools[3].nome === 'Ventosa' && n.bases[3].nome === 'PaleteCx', 'cenário de caixas: Tool[3] Ventosa ativo e Base[3] PaleteCx cadastrada');
  c(n, { tipo: 'saida', n: 9, v: true }); rodar(n, 1.2); ok(!n.IN[13] && n.cel.vent.kpa < 10, `vácuo ligado no ar: vacuostato $IN[13] não liga (${n.cel.vent.kpa.toFixed(0)} kPa)`);
  c(n, { tipo: 'saida', n: 9, v: false }); c(n, { tipo: 'saida', n: 2, v: true }); rodar(n, 14); ok(n.IN[1], 'esteira de roletes ligada: a caixa chega ao batente e liga $IN[1]');
  n.q = K.inversa(K.fMul(K.frame(560, -600, 118, 90, 0, 180), K.fInv(n.tools[3].f)), [0, -90, 90, 0, 90, 0]).q; rodar(n, 0.05); c(n, { tipo: 'saida', n: 9, v: true }); rodar(n, 0.5);
  ok(n.IN[13] && n.cel.pecas.some((p) => p.preso), `4 ventosas na tampa: vácuo fecha em ${n.cel.vent.kpa.toFixed(0)} kPa, $IN[13] liga e a caixa prende`);
  ok(c(n, { tipo: 'celula', acao: 'trocarPalete' }).ok === false, 'troca de palete com caixa na garra: recusada (intertravamento)');
  c(n, { tipo: 'saida', n: 9, v: false }); rodar(n, 0.4); ok(!n.IN[13] && !n.cel.pecas.some((p) => p.preso), 'vácuo desligado: a caixa solta e $IN[13] desliga');
  n.q = K.inversa(K.fMul(K.frame(700, -600, 118, 90, 0, 180), K.fInv(n.tools[3].f)), [0, -90, 90, 0, 90, 0]).q; rodar(n, 0.05); c(n, { tipo: 'saida', n: 9, v: true }); rodar(n, 1.2);
  ok(!n.IN[13] && !n.cel.pecas.some((p) => p.preso), 'ventosas fora da tampa (TCP 140 mm descentrado): o vácuo vaza e a caixa não prende'); }
{ const r = exec('caixas', 'ex_palete_caixas', 'AUT', 400); ok(r.n.IN[14], 'palete no posto: $IN[14] ligado'); ok(c(r.n, { tipo: 'celula', acao: 'trocarPalete' }).ok, 'palete cheio e robô em HOME: troca aceita'); rodar(r.n, 2.5);
  ok(!r.n.IN[14], 'durante a troca $IN[14] fica desligado'); rodar(r.n, 10); const a = r.n.cel.avaliar(); ok(r.n.IN[14] && a.paletes === 1 && a.noPaleteCx === 0, 'palete vazio de volta: $IN[14] liga, 1 palete pronto, contagem zerada'); }

console.log('\nCortina de luz da saída de paletes (proteção da passagem, com muting para o palete)');
{ const n = exec('caixas', 'ex_palete_caixas', 'AUT', 400).n; ok(n.protOk && !n.msgs.some((m) => m.num === 207), 'ciclo completo: nenhuma parada de proteção');
  c(n, { tipo: 'celula', acao: 'invadir' }); rodar(n, 0.05); ok(!n.protOk && n.msgs.some((m) => m.num === 207), 'pessoa cruza a cortina da saída em AUT: proteção do operador abre, KSS00207');
  ok(c(n, { tipo: 'protOk' }).ok === false, 'RESET PROTEÇÃO recusado enquanto a cortina está interrompida'); rodar(n, 2); c(n, { tipo: 'protOk' }); rodar(n, 0.05); ok(n.protOk && !n.msgs.some((m) => m.num === 207), 'passagem livre e RESET: proteção restabelecida'); c(n, { tipo: 'msgTodas' });
  ok(c(n, { tipo: 'celula', acao: 'trocarPalete' }).ok, 'troca de palete aceita com o robô parado em HOME'); rodar(n, 0.4); const dy = n.cel.pal.dy; c(n, { tipo: 'celula', acao: 'invadir' }); rodar(n, 0.6);
  ok(!n.protOk && Math.abs(n.cel.pal.dy - dy) < 5, 'pessoa cruza o feixe durante a troca (antes do palete chegar): proteção abre e o transportador para'); rodar(n, 1.2); ok(n.cel.pal.dy > dy + 50, 'passagem livre: o transportador continua'); c(n, { tipo: 'protOk' });
  let viuMut = false, semMut = false; for (let i = 0; i < 9000 && n.cel.pal.fase; i++) { n.passo(0.002); if (n.cel.cort.mut) viuMut = true; if (n.cel.pal.dy > 420 && n.cel.pal.dy < 980 && !n.cel.cort.mut) semMut = true; }
  ok(viuMut && !semMut && n.protOk, 'o palete atravessa o feixe com a cortina em muting (sensores antes e depois) e a proteção não cai'); ok(n.IN[14] && n.cel.avaliar().paletes === 1 && !n.cel.cort.mut, 'troca concluída: palete vazio no lugar, muting desligado, cortina protegendo de novo'); }
{ const n = exec('caixas', 'ex_palete_caixas', 'AUT', 400).n; c(n, { tipo: 'celula', acao: 'trocarPalete' }); c(n, { tipo: 'prog.sel', nome: 'ex_palete_caixas' }); c(n, { tipo: 'start', on: true }); c(n, { tipo: 'start', on: false }); rodar(n, 0.3); c(n, { tipo: 'start', on: true }); c(n, { tipo: 'start', on: false });
  for (let i = 0; i < 2000 && !n.cel.cort.mut; i++) n.passo(0.002); rodar(n, 0.3); ok(n.cel.cort.mut && n.protOk && n.sel.estado === 'rodando' && !n.mov, 'o exemplo espera em WAIT FOR ( IN 14 ) durante a troca: robô parado, proteção fechada');
  c(n, { tipo: 'stop' }); rodar(n, 12); c(n, { tipo: 'celula', acao: 'trocarPalete' }); c(n, { tipo: 'prog.sel', nome: 'ex_pick_place' }); c(n, { tipo: 'start', on: true }); c(n, { tipo: 'start', on: false }); rodar(n, 0.3); for (let i = 0; i < 2000 && !n.cel.cort.mut; i++) n.passo(0.002);
  c(n, { tipo: 'start', on: true }); c(n, { tipo: 'start', on: false }); rodar(n, 1.0); ok(!n.protOk && n.msgs.some((m) => m.num === 207), 'programa sem a espera move o robô com a cortina em muting: parada de proteção, KSS00207'); }
{ const n = exec('caixas', 'ex_palete_caixas', 'AUT', 6).n; ok(n.mov ? c(n, { tipo: 'celula', acao: 'trocarPalete' }).ok === false : true, 'com o robô em movimento a troca de palete é recusada'); }

console.log('\nDemonstração de um clique (CLP virtual + programa de fábrica intacto)');
{ const n = new Nucleo(); c(n, { tipo: 'cenario', id: 'pickplace' });
  // o aluno mexeu: alterou o exemplo de caixas, recalibrou a Tool 3 e está em T1
  c(n, { tipo: 'tool.set', n: 3, nome: 'MinhaVentosa', x: 0, y: 0, z: 250, a: 0, b: 0, c: 0 }); n.progs.ex_palete_caixas.linhas.splice(5, 0, { t: 'krl', txt: 'HALT' }); n.progs.ex_palete_caixas.fabrica = false;
  const toolAluno = JSON.stringify(n.tools[3]), progAluno = JSON.stringify(n.progs.ex_palete_caixas), missoes = JSON.stringify(n.missoesOk);
  c(n, { tipo: 'emerg', on: true }); ok(c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }).ok === false && !n.demonst, 'demonstração recusada com a emergência pressionada (não passa por cima da segurança)'); c(n, { tipo: 'emerg', on: false }); c(n, { tipo: 'msgTodas' });
  ok(c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }).ok && n.modo === 'EXT' && n.cel.id === 'caixas' && n.tools[3].z === 190, 'um clique: cenário de caixas, AUT EXT, Tool 3 de fábrica (a do aluno fica guardada)');
  ok(!n.retrato().progs.some((p) => p.nome.startsWith('demo_')), 'o programa da demonstração não aparece no Navegador');
  // um CLP real mandando zeros não derruba a demonstração
  let fezCaixa = false; for (let i = 0; i < 200; i++) { n.redeEscrever('modbus', new Uint8Array(4)); rodar(n, 0.5); if (n.cel.avaliar().noPaleteCx >= 1) { fezCaixa = true; break; } }
  ok(fezCaixa && n.rede.fonte === 'demo' && n.sel && n.sel.nome === 'demo_palete_caixas', 'CLP virtual liga, dá o Ext_Start, pede o nº 5 e o robô paletiza; o CLP real é ignorado');
  let trocou = false, voltou = false, tMax = 0; const t0 = n.t;
  while (n.t - t0 < 900) { rodar(n, 0.5); if (n.cel.pal.fase) trocou = true; if (trocou && !n.cel.pal.fase && n.cel.avaliar().noPaleteCx >= 1) { voltou = true; break; } if (n.temAck() || !n.protOk) break; }
  const a = n.cel.avaliar();
  ok(trocou && voltou && a.paletes === 1, `12 caixas, troca de palete pela cortina (muting) e recomeça no palete vazio (${(n.t - t0).toFixed(0)} s)`);
  ok(n.nCol === 0 && n.protOk && !n.msgs.some((m) => m.num === 207) && (a.quedas || 0) === 0, 'sem colisão, sem queda de caixa, sem parada de proteção');
  rodar(n, 1); ok(JSON.stringify(n.missoesOk) === missoes, 'missões do aluno não contam com a demonstração');
  const g = n.paraGravar(); ok(g.tools[3] && g.tools[3].nome === 'MinhaVentosa' && !g.progs.some((p) => p.nome.startsWith('demo_')), 'o que se grava em data/ continua sendo do aluno (Tool 3 dele, sem programa de demonstração)');
  ok(c(n, { tipo: 'demonstracao', on: false }).ok && n.modo === 'T1' && JSON.stringify(n.tools[3]) === toolAluno && JSON.stringify(n.progs.ex_palete_caixas) === progAluno && !n.progs.demo_palete_caixas && !n.rede.fonte, 'Encerrar: volta a T1 com a Tool, a Base e os programas do aluno');
  rodar(n, 0.5); n.redeEscrever('modbus', new Uint8Array(4)); ok(n.rede.fonte === 'modbus', 'depois de encerrar, o CLP real volta a comandar'); }
for (const [cen, chave, alvo] of [['pickplace', 'nosNinhos', 4], ['paletizacao', 'noPalete', 12], ['maquina', 'naSaida', 3], ['treinamento', 'cobertura', 0.99]]) {
  const n = new Nucleo(); c(n, { tipo: 'demonstracao', on: true, cen }); let cheio = false, repos = false;
  for (let t = 0; t < 700; t += 0.5) { rodar(n, 0.5); const v = n.cel.avaliar()[chave] || 0; if (v >= alvo) cheio = true; if (cheio && n.demonst.fins >= 1 && n.demonst.feitos >= 1 && n.sel) { repos = true; break; } if (n.temAck() || !n.protOk) break; }
  ok(cheio && repos && n.nCol === 0, `demonstração ${cen}: completa o ciclo, repõe as peças e recomeça sozinha`); }
{ const n = new Nucleo(); c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }); rodar(n, 10); const r = c(n, { tipo: 'chave', on: true }); ok(!(r && r.ok === false) && !n.demonst && !n.demo && n.sel === null && n.modo === 'T1', 'girar a chave do smartPAD no meio do ciclo encerra a demonstração (programa parado, volta ao modo anterior)');
  c(n, { tipo: 'modo', m: 'AUT' }); c(n, { tipo: 'chave', on: false }); rodar(n, 0.1); ok(n.modo === 'AUT', 'e a troca de modo segue normal'); }

{ let bateu = 0; for (const atraso of [0.8, 1.1, 1.4]) { const n = new Nucleo(); c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }); c(n, { tipo: 'pov', v: 30 }); let t = 0, arm = true, tD = -1, tS = -1;
    while (t < 60 && !n.temAck()) { for (let i = 0; i < 5; i++) n.passo(0.002); t += 0.01; const v = n.cel.vent.kpa; if (arm && v > 5) { arm = false; tD = t + atraso; } if (v < 1) arm = true;
      if (tD > 0 && t >= tD) { c(n, { tipo: 'pov', v: 1 }); tD = -1; tS = t + 4; } if (tS > 0 && t >= tS) { c(n, { tipo: 'pov', v: 30 }); tS = -1; } }
    if (n.nCol) bateu++; }
  ok(!bateu, 'exemplo de caixas: baixar o override para 1 % no meio do PTP não faz a caixa carregada bater na caixa seguinte do batente (aproximação na altura segura)'); }

// voltar do jog (T1) para a demonstração com a habilitação ainda travada no MEIO: o CLP virtual tem de ligar os acionamentos do AUT EXT e partir
console.log('\nDo jog para a demonstração');
{ const sai = (n, s) => { const q0 = n.q.slice(); let m = 0; for (let t = 0; t < s; t += 0.5) { rodar(n, 0.5); m = Math.max(m, ...n.q.map((v, i) => Math.abs(v - q0[i]))); } return m; };
  const jog = (n) => { c(n, { tipo: 'habil', pos: 1 }); rodar(n, 0.2); for (const i of [0, 1, 2]) { c(n, { tipo: 'jog', i, dir: 1 }); rodar(n, 0.4); c(n, { tipo: 'jog', i, dir: 0 }); } };
  for (const [nome, prep] of [['habilitação travada no MEIO', jog], ['MEIO, depois PÂNICO, depois MEIO', (n) => { jog(n); c(n, { tipo: 'habil', pos: 2 }); rodar(n, 0.3); c(n, { tipo: 'habil', pos: 0 }); jog(n); }], ['habilitação solta', (n) => { jog(n); c(n, { tipo: 'habil', pos: 0 }); rodar(n, 0.5); }],
    ['emergência apertada, solta e sem confirmar', (n) => { jog(n); c(n, { tipo: 'emerg', on: true }); rodar(n, 0.3); c(n, { tipo: 'emerg', on: false }); jog(n); }], ['demonstração, jog e demonstração de novo', (n) => { c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }); rodar(n, 6); c(n, { tipo: 'demonstracao', on: false }); rodar(n, 0.5); jog(n); }], ['POV em 0 %', (n) => { c(n, { tipo: 'pov', v: 0 }); jog(n); }]]) {
    const n = new Nucleo(); prep(n); const moveu = n.q.some((v, i) => Math.abs(v - [0, -90, 90, 0, 90, 0][i]) > 0.1); c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }); const m = sai(n, 15);
    ok(moveu && m > 20 && n.modo === 'EXT' && n.sel && n.sel.estado === 'rodando' && n.habil === 0, `${nome}: a demonstração parte`, `${m.toFixed(0)}°`); }
  { const n = new Nucleo(); jog(n); c(n, { tipo: 'chave', on: true }); c(n, { tipo: 'modo', m: 'EXT' }); c(n, { tipo: 'chave', on: false }); c(n, { tipo: 'protOk' }); c(n, { tipo: 'cenario', id: 'caixas' }); c(n, { tipo: 'demo', on: true, pgno: 5, repetir: true }); ok(sai(n, 20) > 20, 'CLP virtual da gaveta "Rede e CLP", com a habilitação travada no MEIO: também parte'); }
  { const n = new Nucleo(); c(n, { tipo: 'pov', v: 40 }); c(n, { tipo: 'demonstracao', on: true, cen: 'caixas' }); rodar(n, 8); c(n, { tipo: 'emergCel', on: true }); rodar(n, 0.5); ok(/emergência do painel/.test(n.retrato().demonst ? n.retrato().demonst.motivo : n.lento().demonst.motivo), 'parada por emergência: a faixa diz o motivo'); c(n, { tipo: 'emergCel', on: false }); ok(sai(n, 15) > 5, 'solta a emergência: o CLP virtual confirma e retoma sozinho');
    c(n, { tipo: 'demonstracao', on: false }); ok(n.pov === 40, 'ao encerrar, o POV do aluno volta'); } }

console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
