/*
 * Confere o programa de exemplo em ST (PRG_Robo, do guia e de public/eip/UR5e_CODESYS.txt)
 * contra o simulador: a mesma lógica é executada aqui, ciclo a ciclo (20 ms), por uma conexão
 * EtherNet/IP de verdade, com TON, TP e R_TRIG iguais aos do CLP.
 *   node tools/validar-st.js [ip] [porta http]
 * O simulador precisa estar rodando, sem outro scanner conectado.
 */
'use strict';
const dgram = require('dgram');
const { io } = require('socket.io-client');
const { Cliente, forwardOpen, cpf, lerCpf, sockaddr, CM } = require('./lib-originador.js');

const IP = process.argv[2] || '127.0.0.1', HTTP = +process.argv[3] || 3010, CICLO = 20, PORTA_TO = 2224;
Cliente.IP = IP;
const espera = (ms) => new Promise(r => setTimeout(r, ms));
// blocos de função da norma IEC 61131-3
class R_TRIG { constructor() { this.m = false; this.Q = false; } run(clk) { this.Q = clk && !this.m; this.m = clk; return this.Q; } }
class TON { constructor() { this.t = 0; this.Q = false; } run(inp, pt, dt) { if (!inp) { this.t = 0; this.Q = false; } else { this.t = Math.min(pt, this.t + dt); this.Q = this.t >= pt; } return this.Q; } }
class TP { constructor() { this.t = 0; this.Q = false; this.ativo = false; } run(inp, pt, dt) { if (this.ativo) { this.t += dt; if (this.t >= pt) { this.ativo = false; this.Q = false; } } else if (inp && !this.m) { this.ativo = true; this.t = 0; this.Q = true; } if (!this.ativo) this.Q = false; this.m = inp; return this.Q; } }

(async () => {
  const sock = io(`http://${IP}:${HTTP}`);
  const cmd = (acao, d = {}) => new Promise(r => sock.emit('cmd', Object.assign({ acao }, d), r));
  let estado = null; sock.on('estado', (e) => { estado = e; });
  await new Promise(r => sock.on('connect', r));
  // prepara o robô como o guia manda: solução carregada, ação Iniciar no registrador 0, Controle Remoto, robô em Normal
  await cmd('eipDesconectar'); await cmd('processo', { id: 'pickplace', modo: 'solucao' });
  await cmd('eip', { cfg: { habilitado: true, acaoPerda: 'pausar' } }); await cmd('acaoEntrada', { id: 'bin0', v: 'iniciar' });
  await cmd('controleRemoto', { v: true }); await cmd('remoto', { v: true });
  await espera(300);
  if (estado.modoRobo === 3) { await cmd('ligar'); await espera(3000); }
  if (estado.modoRobo === 5) { await cmd('liberarFreios'); await espera(1700); }
  console.log(`\nRobô preparado: modo ${estado.modoRobo}, segurança ${estado.modoSeg}, remoto ${estado.remoto}, programa ${estado.programa.estado}`);

  const c = new Cliente(); await c.abrir();
  const udp = dgram.createSocket('udp4'); await new Promise(r => udp.bind(PORTA_TO, r));
  const r = await c.mr(0x54, CM, forwardOpen({ idTO: 0x7200, serial: 0x2001, rpi: CICLO, tamOT: 230, tamTO: 482, pOT: 112 }), [[0x8001, sockaddr(PORTA_TO)]]);
  if (r.status !== 0) throw new Error('Forward Open recusado: 0x' + r.ext.toString(16));
  const idOT = r.dados.readUInt32LE(0), idTO = r.dados.readUInt32LE(4);
  let ent = Buffer.alloc(480); const sai = Buffer.alloc(224);
  udp.on('message', (m) => { const it = lerCpf(m, 0), e = it.find(i => i.t === 0x8002), d = it.find(i => i.t === 0xB1); if (e && d && e.d.readUInt32LE(0) === idTO) ent = Buffer.from(d.d.subarray(2)); });

  // ---------------- PRG_Robo (igual ao ST do guia) ----------------
  const rtPede = new R_TRIG(), tonRepete = new TON(), tpIniciar = new TP(), rtCiclo = new R_TRIG();
  let bMarcha = false, nCiclosOK = 0, pulsos = 0, t = 0, seq = 0, tPartida = null, antIni = false, parouEm = null, ciclosNaParada = null;
  const fim = 62000;
  await new Promise((res) => {
    const laco = setInterval(() => {
      t += CICLO;
      if (t === 1000) bMarcha = true;                       // operador liga a linha
      if (t === 45000) { bMarcha = false; ciclosNaParada = nCiclosOK; }   // operador desliga: o robô termina o ciclo e espera
      // leitura das entradas (Assembly 100)
      const Modo_Robo = ent[4], Status_Robo = ent.readUInt32LE(16), Status_Seguranca = ent.readUInt32LE(28), output_bit_reg = ent.readUInt32LE(280), output_int_reg_0 = ent.readInt32LE(288);
      const bRoboPronto = Modo_Robo === 7 && !!(Status_Seguranca & 1), bProgramaRoda = !!(Status_Robo & 2);
      const bPedePartida = bMarcha && bRoboPronto && !bProgramaRoda;
      rtPede.run(bPedePartida);
      tonRepete.run(bPedePartida && !tonRepete.Q, 3000, CICLO);
      tpIniciar.run(rtPede.Q || tonRepete.Q, 300, CICLO);
      let input_bit_reg = 0;
      if (tpIniciar.Q) input_bit_reg |= 1;                  // CLP_Iniciar
      if (bMarcha && bRoboPronto) input_bit_reg |= 2;       // CLP_Libera_Ciclo
      rtCiclo.run(!!(output_bit_reg & 1));                  // Robo_Ciclo_OK
      if (rtCiclo.Q) nCiclosOK++;
      // --- medições do teste ---
      if (tpIniciar.Q && !antIni) pulsos++; antIni = tpIniciar.Q;
      if (bProgramaRoda && tPartida == null) tPartida = t - 1000;
      if (t > 45000 && ciclosNaParada != null && nCiclosOK > ciclosNaParada + 1) parouEm = 'continuou';
      // escrita das saídas (Assembly 112)
      sai.writeUInt32LE(input_bit_reg >>> 0, 24);
      seq++; const e = Buffer.alloc(8); e.writeUInt32LE(idOT, 0); e.writeUInt32LE(seq, 4); const h = Buffer.alloc(6); h.writeUInt16LE(seq & 0xffff, 0); h.writeUInt32LE(1, 2);
      udp.send(cpf([[0x8002, e], [0xB1, Buffer.concat([h, sai])]]), 2222, IP);
      if (t % 10000 === 0) console.log(`  t=${t / 1000} s  marcha=${bMarcha ? 1 : 0}  programa=${bProgramaRoda ? 'rodando' : 'parado'}  nCiclosOK=${nCiclosOK}  Contador_Pecas=${output_int_reg_0}`);
      if (t >= fim) { clearInterval(laco); res(); }
    }, CICLO);
  });
  const contador = ent.readInt32LE(288), rodando = !!(ent.readUInt32LE(16) & 2);
  let ok = 0, falhas = 0; const passou = (cnd, nome, det = '') => { if (cnd) ok++; else falhas++; console.log(`  ${cnd ? '✓' : '✗ FALHOU'} ${nome}${det ? '  — ' + det : ''}`); };
  console.log('\nResultado do PRG_Robo executado contra o simulador:');
  passou(tPartida != null && tPartida < 1500, 'o robô parte com o pulso de CLP_Iniciar', tPartida != null ? `${tPartida} ms depois de ligar a marcha, ${pulsos} pulso(s)` : 'não partiu');
  passou(pulsos === 1, 'um único pulso de partida (o TON de 3 s não repete com o programa rodando)');
  passou(nCiclosOK >= 4, 'ciclos contados pelo pulso Robo_Ciclo_OK', `nCiclosOK = ${nCiclosOK}`);
  passou(nCiclosOK === contador, 'contagem do CLP igual ao Contador_Pecas do robô', `${nCiclosOK} = ${contador}`);
  passou(parouEm !== 'continuou' && nCiclosOK <= ciclosNaParada + 1, 'sem CLP_Libera_Ciclo o robô termina o ciclo em andamento e espera', `ciclos ao desligar: ${ciclosNaParada}; no fim: ${nCiclosOK}`);
  passou(rodando, 'o programa do robô continua em execução, esperando a liberação');
  // encerra: Forward Close e volta o robô para Local
  const fc = Buffer.alloc(20); fc[0] = 0x0A; fc[1] = 0x0E; fc.writeUInt16LE(0x2001, 2); fc.writeUInt16LE(0x00AB, 4); fc.writeUInt32LE(0x12345678, 6); fc[10] = 4; Buffer.from([0x20, 0x04, 0x24, 0x01, 0x2C, 0x70, 0x2C, 0x64]).copy(fc, 12);
  await c.mr(0x4E, CM, fc); await cmd('stop'); await cmd('remoto', { v: false });
  udp.close(); c.fechar(); sock.close();
  console.log(`\n${ok} verificações passaram, ${falhas} falharam.\n`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO:', e.message); process.exit(2); });
