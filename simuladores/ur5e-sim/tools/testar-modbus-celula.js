/*
 * Teste do Modbus da célula pela REDE (soquetes de verdade), com o simulador rodando:
 *   node server.js            (em outro terminal)
 *   node tools/testar-modbus-celula.js [http=3010]
 * Confere: servidor desligado no modo "fiação no robô", mapa, escrita de coil, exceções,
 * personalização de endereço e o Ajuste rápido com o CLP virtual comandando robô e célula.
 */
'use strict';
const { io } = require('socket.io-client');
const { MestreModbus } = require('../src/modbus-mestre.js');

const HTTP = +(process.argv[2] || 3010), BASE = `http://127.0.0.1:${HTTP}`;
let ok = 0, falhas = 0;
const conf = (cond, txt) => { if (cond) ok++; else falhas++; console.log(`${cond ? '  ✓' : '  ✗'} ${txt}`); };
const esp = (ms) => new Promise(r => setTimeout(r, ms));
const api = async (u, corpo) => (await fetch(BASE + u, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {})).json();
const exc = async (p) => { try { await p; return 0; } catch (e) { const m = /exceção Modbus (\d+)/.exec(e.message); return m ? +m[1] : -1; } };

(async () => {
  const s = io(BASE, { transports: ['websocket'] });
  const cmd = (acao, x = {}) => new Promise(r => s.emit('cmd', Object.assign({ acao }, x), r));
  await new Promise(r => s.on('connect', r));
  await cmd('processo', { id: 'maquina' });
  await api('/api/celula/ligacao', { v: 'robo' });
  let D = await api('/api/celula');
  const mc = new MestreModbus('127.0.0.1', D.servidor.porta); mc.conectar(); await esp(300);
  console.log(`Célula na porta ${D.servidor.porta}, robô na porta ${D.portaRobo}`);

  console.log('\n1) Fiação no robô');
  conf(await exc(mc.lerEntradas(0, 8)) === 4, 'Modbus da célula responde exceção 04 (desligado)');

  console.log('\n2) CLP comanda a célula (processo 3, CNC)');
  await api('/api/celula/ligacao', { v: 'clp' }); await esp(300);
  D = await api('/api/celula');
  const por = (n) => D.mapa.find(x => x.nome === n);
  conf(D.ligacao === 'clp' && D.mapa.length >= 15, `mapa com ${D.mapa.length} sinais`);
  const di = await mc.lerEntradas(0, 9);
  conf(di.length === 9, `lê 9 entradas discretas: ${di.map(v => +v).join('')}`);
  await mc.escreverCoil(por('Liga_Esteira_Entrada').end, true); await esp(200);
  D = await api('/api/celula');
  conf(por('Liga_Esteira_Entrada').valor === true, 'coil Liga_Esteira_Entrada = 1 chegou na célula');
  await esp(1500);
  D = await api('/api/celula');
  conf(por('Esteira_Entrada_Ligada').valor === true, 'retorno Esteira_Entrada_Ligada = 1');
  conf((await mc.lerEntradas(por('Peca_Bruta').end, 1))[0] === true, 'sensor Peca_Bruta = 1 (peça no batente)');
  conf(await exc(mc.escreverCoil(99, true)) === 2, 'escrever coil 99 (fora do mapa) dá exceção 02');
  conf(await exc(mc.escreverRegs(0, [1])) === 2, 'escrever registrador dá exceção 02 (só leitura)');
  const est = await (await fetch(BASE + '/api/estado')).json();
  conf(est.io ? !est.io.di.some(v => v) : true, 'nenhuma DI do robô ligada pela célula');

  console.log('\n3) Personalizar endereço');
  let r = await api('/api/celula/mapa', { chave: 'do4', end: 20, nome: 'Porta_Abrir' });
  conf(r.ok, 'Abrir_Porta -> coil 20, nome Porta_Abrir');
  await mc.escreverCoil(20, true); await esp(1600);
  conf((await mc.lerEntradas(por('Porta_Aberta').end, 1))[0] === true, 'coil 20 abriu a porta (Porta_Aberta = 1)');
  await mc.escreverCoil(20, false);
  r = await api('/api/celula/mapa', { chave: 'do5', end: 20 });
  conf(!r.ok, `endereço repetido é recusado: "${r.erro}"`);
  await api('/api/celula/padrao', {}); D = await api('/api/celula');
  conf(por('Abrir_Porta') && por('Abrir_Porta').end === 2, 'restaurar padrão: Abrir_Porta de volta ao coil 2');
  await mc.escreverCoil(por('Liga_Esteira_Entrada').end, false);
  mc.fechar();

  console.log('\n4) Ajuste rápido: CLP virtual fala Modbus com o robô e com a célula (60 s)');
  r = await cmd('ajusteRapido'); conf(r.ok, 'ajuste rápido aceito' + (r.erro ? ': ' + r.erro : ''));
  await esp(60000);
  D = await api('/api/celula');
  const e2 = await (await fetch(BASE + '/api/estado')).json();
  const m = e2.celula.missao;
  console.log('   ' + m.map(x => `${x.t}: ${x.v}`).join(' · '));
  conf(e2.celula.produzidas >= 1, `peças usinadas entregues: ${e2.celula.produzidas}`);
  conf(!m.some(x => x.ruim), 'sem alarme, colisão ou queda');
  conf(D.servidor.clientes.length >= 1, `clientes no Modbus da célula: ${D.servidor.clientes.length}`);
  conf(/Robô em ciclo|pronto/.test(D.clp.passo), 'CLP virtual: ' + D.clp.passo);

  console.log('\n5) Sistema de Visão: classe passa da célula para o registrador 128 do robô (35 s)');
  await cmd('stop'); await cmd('processo', { id: 'visao', modo: 'solucao' }); r = await cmd('ajusteRapido');
  await esp(35000);
  D = await api('/api/celula');
  const e3 = await (await fetch(BASE + '/api/estado')).json();
  conf(e3.celula.produzidas >= 2, `peças separadas: ${e3.celula.produzidas} · ` + e3.celula.missao.map(x => `${x.t}: ${x.v}`).join(' · '));
  conf(!e3.celula.missao.some(x => x.ruim), 'nenhuma peça na saída errada');

  await cmd('stop'); await api('/api/celula/ligacao', { v: 'robo' }); await cmd('processo', { id: 'pickplace' });
  console.log(`\n${ok} ok, ${falhas} falha(s)`);
  s.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
