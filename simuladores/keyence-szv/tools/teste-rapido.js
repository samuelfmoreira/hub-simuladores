// Teste dos botões rápidos da tela: "Pré-configurar" (configura, RESET, PARTIDA -> robô em ciclo) e "Zerar tudo" (fábrica).
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const raiz = path.join(__dirname, '..');
const PORTA = 3297;
const proc = spawn(process.execPath, ['server.js'], { cwd: raiz, env: Object.assign({}, process.env, { SIM_HTTP_PORT: PORTA, SIM_IP: '127.0.0.1', SIM_MODBUS: 15511, HUB: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (corpo) => new Promise((ok, f) => { const d = JSON.stringify(corpo); const r = http.request({ host: '127.0.0.1', port: PORTA, path: '/api/comando', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); }); r.on('error', f); r.end(d); });
const estado = () => new Promise((ok) => http.get(`http://127.0.0.1:${PORTA}/api/estado`, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); }));
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
(async () => {
  await espera(1500);                                            // ainda na partida de 8 s
  let e = await estado();
  ok(e.fase === 'startup' && !e.cfg, 'início: SZ-V partindo, sem configuração');
  const r = await api({ c: 'rapido', op: 'preconfigurar' });
  ok(r.ok && /^[0-9A-F]{4}$/.test(r.crc || ''), `pré-configurar aceito durante a partida (código ${r.crc})`);
  const t0 = Date.now();
  do { await espera(250); e = await estado(); } while (!e.resetReady && Date.now() - t0 < 20000);
  ok(e.resetReady && e.interlock && !e.ossd, `SZ-V em Interlock / Reset Ready em ${((Date.now() - t0) / 1000).toFixed(1)} s (depois da partida de 8 s)`);
  ok(e.proto === 'eip', 'protocolo EtherNet/IP gravado');
  await espera(6000); e = await estado();
  ok(!e.ossd && !e.maq.rodando && !e.maq.k1 && !e.maq.k2, 'pré-configurar NÃO dá partida: 6 s depois, OSSD desligada, K1/K2 abertos e robô parado');
  ok(e.botoes && !e.botoes.reset && !e.botoes.partida, 'ninguém apertou RESET nem PARTIDA');
  await api({ c: 'botao', id: 'partida', v: true }); await espera(250); await api({ c: 'botao', id: 'partida', v: false }); await espera(600); e = await estado();
  ok(!e.maq.rodando, 'PARTIDA sem RESET: o robô não parte (sem potência)');
  await api({ c: 'botao', id: 'reset', v: true }); await espera(250); await api({ c: 'botao', id: 'reset', v: false }); await espera(700); e = await estado();
  ok(e.ossd && e.maq.k1 && e.maq.k2 && !e.maq.rodando, 'RESET do operador: OSSD liga e K1/K2 fecham; o robô ainda espera a PARTIDA');
  await api({ c: 'botao', id: 'partida', v: true }); await espera(250); await api({ c: 'botao', id: 'partida', v: false }); await espera(700); e = await estado();
  ok(e.maq.rodando, 'PARTIDA do operador: robô em ciclo');
  // ---- depois do pré-configurar, o comportamento é o do SZ-V real (interlock manual): só volta com RESET e PARTIDA
  const ate = async (cond, ms) => { const t = Date.now(); let x; do { await espera(200); x = await estado(); } while (!cond(x) && Date.now() - t < ms); return x; };
  const pulso = async (id, ms) => { await api({ c: 'botao', id, v: true }); await espera(ms); await api({ c: 'botao', id, v: false }); };
  ok(e.autoOp === false, 'pré-configurar deixa o operador automático desligado (como no real)');
  await api({ c: 'mover', id: 'peca', x: 300, y: 865 });
  e = await ate((x) => !x.ossd && !x.maq.rodando, 4000);
  ok(!e.ossd && !e.maq.rodando, 'invasão: OSSD desliga e o robô para');
  await api({ c: 'mover', id: 'peca', x: 300, y: 2200 }); await espera(5000); e = await estado();
  ok(!e.ossd && !e.maq.rodando && e.interlock, 'saiu só até a zona de aviso e esperou 5 s: continua parado, em interlock');
  await api({ c: 'mover', id: 'peca', x: 2200, y: 3800 }); await espera(5000); e = await estado();
  ok(!e.ossd && !e.maq.rodando && e.interlock, 'saiu de tudo e esperou 5 s: continua parado (não volta sozinho)');
  await pulso('reset', 80); await espera(700); e = await estado();
  ok(!e.ossd, 'RESET de 80 ms direto na API é ignorado (o SZ-V exige 100 ms; a tela segura o botão por 250 ms)');
  await pulso('reset', 250); await espera(700); e = await estado();
  ok(e.ossd && !e.maq.rodando, 'RESET: a OSSD liga, mas o robô espera a PARTIDA');
  await pulso('partida', 250); e = await ate((x) => x.maq.rodando, 3000);
  ok(e.maq.rodando, 'PARTIDA: robô em ciclo');
  // ---- operador automático (só demonstração), ligado à mão
  await api({ c: 'autoOp', v: true });
  await api({ c: 'mover', id: 'peca', x: 300, y: 865 }); await ate((x) => !x.ossd && !x.maq.rodando, 4000);
  await espera(2500); e = await estado();
  ok(!e.maq.rodando, 'operador automático ligado, alguém na zona: ele espera (robô continua parado)');
  await api({ c: 'mover', id: 'peca', x: 2200, y: 3800 });
  const tv = Date.now(); e = await ate((x) => x.maq.rodando, 8000);
  ok(e.maq.rodando && e.ossd, `operador automático ligado, zona livre: o robô voltou sozinho em ${((Date.now() - tv) / 1000).toFixed(1)} s`);
  // O operador automático segura a PARTIDA por 300 ms. Sem esta espera, a PARADA do teste (250 ms) às vezes era solta ANTES de ele soltar a PARTIDA,
  // e o robô partia de novo (como partiria no real, com um dedo ainda na PARTIDA). Era a falha intermitente deste teste.
  await espera(500);
  await pulso('parada', 250); await espera(4000); e = await estado();
  ok(!e.maq.rodando, 'PARADA do operador: o robô NÃO volta sozinho');
  await pulso('partida', 250); e = await ate((x) => x.maq.rodando, 3000);
  ok(e.maq.rodando, 'PARTIDA manual: robô em ciclo de novo');
  await api({ c: 'botao', id: 'emerg', v: true }); await espera(800); await api({ c: 'botao', id: 'emerg', v: false }); await espera(4500); e = await estado();
  ok(!e.maq.rodando, 'EMERGÊNCIA: depois de solta, o robô NÃO volta sozinho');
  // ---- pré-configurar de novo desliga o operador automático
  await pulso('reset', 250); await espera(500); await pulso('partida', 250); e = await ate((x) => x.maq.rodando, 3000);
  const r2 = await api({ c: 'rapido', op: 'preconfigurar' }); await espera(600); e = await estado();
  ok(r2.ok && !e.ossd && !e.maq.rodando, 'pré-configurar com a célula rodando: a OSSD cai e o robô para (configuração nova)');
  e = await ate((x) => x.resetReady, 6000); await espera(4000); e = await estado();
  ok(e.resetReady && !e.maq.rodando && e.autoOp === false, 'e fica em Reset Ready, com o operador automático desligado, até o operador agir');
  const z = await api({ c: 'rapido', op: 'zerar' });
  ok(z.ok, 'zerar aceito');
  await espera(9000);
  e = await estado();
  ok(e.fase === 'waitcfg', 'depois de zerar e da partida: WAITING FOR CONFIGURATION');
  ok(!e.ossd && !(e.maq && e.maq.rodando), 'OSSD desligada e robô parado');
  ok(e.autoOp === false, 'zerar desligou o operador automático');
  console.log(`\n${falhas} falha(s)`);
  proc.kill(); process.exit(falhas ? 1 : 0);
})().catch((err) => { console.log('ERRO', err.message); proc.kill(); process.exit(1); });
