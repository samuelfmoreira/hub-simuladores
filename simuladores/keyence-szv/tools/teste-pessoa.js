// Teste do modo "Andar" como pessoa: as pernas entram no mundo do laser e quem para o robô é o SZ-V, pela zona de proteção.
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const raiz = path.join(__dirname, '..');
const PORTA = 3298;
const proc = spawn(process.execPath, ['server.js'], { cwd: raiz, env: Object.assign({}, process.env, { SIM_HTTP_PORT: PORTA, SIM_IP: '127.0.0.1', SIM_MODBUS: 15513, HUB: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (corpo) => new Promise((ok, f) => { const d = JSON.stringify(corpo); const r = http.request({ host: '127.0.0.1', port: PORTA, path: '/api/comando', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); }); r.on('error', f); r.end(d); });
const estado = () => new Promise((ok) => http.get(`http://127.0.0.1:${PORTA}/api/estado`, (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok(JSON.parse(b))); }));
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
const pulso = async (id) => { await api({ c: 'botao', id, v: true }); await espera(250); await api({ c: 'botao', id, v: false }); };
// a tela manda a posição ~10x/s; aqui, a cada 200 ms, por "ms" milissegundos
const ficar = async (x, y, ms) => { const t = Date.now(); while (Date.now() - t < ms) { await api({ c: 'pessoa', on: true, x, y, ang: Math.PI / 2 }); await espera(200); } return estado(); };
(async () => {
  await espera(1200);
  await api({ c: 'rapido', op: 'preconfigurar' });
  let e, t0 = Date.now(); do { await espera(250); e = await estado(); } while (!e.resetReady && Date.now() - t0 < 20000);
  await pulso('reset'); await espera(700); await pulso('partida'); await espera(800); e = await estado();
  ok(e.ossd && e.maq.rodando && !e.pessoa, 'célula em ciclo, ninguém na cena');
  e = await ficar(2200, 3800, 1500);
  ok(e.pessoa && e.pessoa.c[0] === 2200 && e.ossd && e.maq.rodando && !e.protDet, 'pessoa fora das zonas: o SZ-V não detecta e o robô continua');
  e = await ficar(300, 2200, 1500);
  ok(e.ossd && e.maq.rodando && (e.wADet || e.wBDet) && !e.protDet, 'pessoa na zona de aviso: alerta, robô continua');
  e = await ficar(300, 1000, 2000);
  ok(e.protDet && !e.ossd && !e.maq.rodando && !e.maq.k1, 'pessoa na zona de proteção: OSSD desliga, K1 abre e o robô para');
  e = await ficar(2200, 3800, 3000);
  ok(!e.protDet && !e.ossd && e.interlock, 'pessoa saiu: zona livre, mas o SZ-V fica em interlock até o RESET');
  await api({ c: 'pessoa', on: false }); e = await estado();
  ok(!e.pessoa, 'sair do modo pessoa tira as pernas do mundo do laser');
  await api({ c: 'pessoa', on: true, x: 300, y: 1000, ang: 0 }); await espera(2600); e = await estado();
  ok(!e.pessoa, 'tela fechada sem avisar: sem notícias por 1,5 s, a pessoa some sozinha');
  e = (await api({ c: 'pessoa', on: true, x: 99999, y: -99999, ang: 0 })).pessoa;
  ok(e && e.c[0] <= 5750 && e.c[1] >= -3350, 'posição absurda é trazida para dentro do galpão');
  await api({ c: 'pessoa', on: false });
  proc.kill(); console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})().catch((x) => { console.error(x); proc.kill(); process.exit(1); });
