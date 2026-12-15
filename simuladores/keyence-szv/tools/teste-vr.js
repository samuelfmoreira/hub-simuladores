// Teste da realidade virtual pela rede (só Node, sem navegador): a porta HTTPS, a corrente de eventos do celular, o espelho e,
// principalmente, a regra deste simulador: quem entra de óculos "como pessoa" é detectado pelo SZ-V, igual a uma pessoa de verdade.
// O celular não manda comando: o único envio é a pose da cabeça (POST /api/vr/pose). O servidor tira dela onde estão as pernas.
const { spawn } = require('child_process');
const http = require('http');
const https = require('https');
const path = require('path');
const raiz = path.join(__dirname, '..');
const PORTA = 3297, PORTA_VR = PORTA + 5000;
const proc = spawn(process.execPath, ['server.js'], { cwd: raiz, env: Object.assign({}, process.env, { SIM_HTTP_PORT: PORTA, SIM_IP: '127.0.0.1', SIM_MODBUS: 15514, HUB: '1', SIM_SEM_GRAVAR: '1', SIM_VR_PORT: '', SIM_SEM_VR: '' }), stdio: ['ignore', 'pipe', 'pipe'] });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pede = (mod, op, corpo) => new Promise((ok, f) => { const r = mod.request(Object.assign({ host: '127.0.0.1', rejectUnauthorized: false }, op), (res) => { let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (_) { /* não é JSON */ } ok({ cod: res.statusCode, j, txt: b }); }); }); r.on('error', f); r.end(corpo || undefined); });
const api = (corpo) => pede(http, { port: PORTA, path: '/api/comando', method: 'POST', headers: { 'Content-Type': 'application/json' } }, JSON.stringify(corpo)).then((r) => r.j);
const estado = () => pede(http, { port: PORTA, path: '/api/estado' }).then((r) => r.j);
const vrInfo = () => pede(http, { port: PORTA, path: '/api/vr' }).then((r) => r.j);
// a pose é mandada pela porta HTTPS, como o celular faz
const pose = (d) => pede(https, { port: PORTA_VR, path: '/api/vr/pose', method: 'POST', headers: { 'Content-Type': 'application/json' } }, JSON.stringify(d));
// cabeça em (x, y) mm nos eixos do SZ-V, olhando para "rumo" graus (0 = +x, 90 = +y, para a frente do scanner), a "alt" metros do piso
function cabeca(id, x, y, rumo, o = {}) {
  const yaw = Math.atan2(-Math.cos(rumo * Math.PI / 180), Math.sin(rumo * Math.PI / 180));   // rumo no plano do SZ-V -> guinada na cena (frente = -z)
  return Object.assign({ id, p: [x / 1000, o.alt || 1.65, -y / 1000], q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], fov: 70, modo: 'vr', ponto: 'teste', comando: 'olhar', pessoa: true }, o.extra || {});
}
// o celular manda a pose 15 vezes por segundo; aqui, a cada 100 ms, por "ms" milissegundos
const ficar = async (ms, ...poses) => { const t = Date.now(); while (Date.now() - t < ms) { for (const d of poses) await pose(d); await espera(100); } return estado(); };
const pulso = async (id) => { await api({ c: 'botao', id, v: true }); await espera(250); await api({ c: 'botao', id, v: false }); };
// corrente de eventos (SSE): devolve um objeto com o último estado e as últimas poses, e fechar()
function corrente(mod, porta, caminho) {
  const c = { n: 0, estado: null, poses: null, req: null, fechar() { this.req.destroy(); } };
  c.req = mod.get({ host: '127.0.0.1', port: porta, path: caminho, rejectUnauthorized: false }, (res) => { let buf = ''; res.on('data', (x) => { buf += x; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const bloco = buf.slice(0, i); buf = buf.slice(i + 2);
    const ev = (bloco.match(/^event: (.*)$/m) || [])[1] || 'message', dado = (bloco.match(/^data: (.*)$/m) || [])[1]; if (!dado) continue; try { if (ev === 'v') c.poses = JSON.parse(dado); else { c.estado = JSON.parse(dado); c.n++; } } catch (_) { /* pedaço */ } } }); });
  c.req.on('error', () => {}); return c;
}
let falhas = 0, feitas = 0; const ok = (c, m) => { feitas++; console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
const fim = (cod) => { proc.kill(); setTimeout(() => process.exit(cod), 300); };

(async () => {
  await espera(1500);
  // ---------------------------------------------------------------- a porta HTTPS e a janela do QR Code
  let v = await vrInfo();
  ok(v.ok && v.porta === PORTA_VR && v.portaTela === PORTA && Array.isArray(v.ips) && v.conectados === 0 && v.emVR === 0, `/api/vr informa a porta HTTPS (${v.porta} = tela + 5000), os endereços do PC e nenhum celular ligado`);
  const cert = await new Promise((okc, f) => { https.get({ host: '127.0.0.1', port: PORTA_VR, path: '/vr.html', rejectUnauthorized: false }, (res) => { const c = res.socket.getPeerCertificate(); let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => okc({ cod: res.statusCode, c, b })); }).on('error', f); });
  ok(cert.cod === 200 && /id="cenaVR"/.test(cert.b) && /127\.0\.0\.1/.test(cert.c.subjectaltname || '') && new Date(cert.c.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio do simulador (vale para 127.0.0.1 e está na validade)');
  for (const a of ['/js/vr.js', '/js/processo3d.js', '/js/display.js', '/core/szv-colisao.js', '/vendor/qrcode-generator/qrcode.js', '/modelos/pessoa.bin']) { const r = await pede(https, { port: PORTA_VR, path: a }); if (r.cod !== 200) ok(false, `arquivo ${a} não saiu por HTTPS (${r.cod})`); }
  const cel = corrente(https, PORTA_VR, '/api/eventos?vr=1'), pc = corrente(http, PORTA, '/api/eventos');
  await espera(600); v = await vrInfo();
  ok(cel.n >= 3 && cel.estado && Array.isArray(cel.estado.d) && Array.isArray(cel.estado.visitantes) && v.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS (com a lista de visitantes) e a janela conta 1 celular');

  // ---------------------------------------------------------------- célula em ciclo
  await api({ c: 'rapido', op: 'preconfigurar' });
  let e, t0 = Date.now(); do { await espera(250); e = await estado(); } while (!e.resetReady && Date.now() - t0 < 20000);
  await pulso('reset'); await espera(700); await pulso('partida'); await espera(800); e = await estado();
  ok(e.ossd && e.maq.rodando && e.visitantes.length === 0, 'célula em ciclo, ninguém de óculos na cena');

  // ---------------------------------------------------------------- só câmera: nada percebe
  const antes = await estado();
  e = await ficar(1200, cabeca('camera01', 300, 1000, 270, { extra: { pessoa: false } }));
  ok(pc.poses && pc.poses.length === 1 && pc.poses[0].id === 'camera01' && pc.poses[0].pessoa === false && Math.abs(pc.poses[0].p[0] - 0.3) < 1e-6, 'a pose enviada chega à tela do PC no evento "v" (é o que o espelho do óculos usa)');
  ok(e.visitantes.length === 0 && !e.protDet && !e.wADet && e.ossd && e.maq.rodando && e.crc === antes.crc && e.celula.modo === antes.celula.modo && JSON.stringify(e.botoes) === JSON.stringify(antes.botoes) && JSON.stringify(e.moveis) === JSON.stringify(antes.moveis),
    'entrando como "só câmera", dentro da zona de proteção: o SZ-V não enxerga, o robô continua e nada do equipamento muda');
  const ruim = [await pose({ id: 'x' }), await pose({ id: 'camera01', p: [1, 2], q: [0, 0, 0, 1] }), await pede(https, { port: PORTA_VR, path: '/api/vr/pose', method: 'POST' }, '{isto não é json')];
  ok(ruim.every((r) => r.cod === 400), 'pose malformada é recusada');
  await pose({ id: 'camera01', fim: true }); await espera(150); v = await vrInfo();
  ok(v.emVR === 0, 'quem sai some da lista na hora');

  // ---------------------------------------------------------------- como pessoa: o SZ-V detecta, como no real
  e = await ficar(1200, cabeca('pessoa01', 2200, 3800, 270));
  const vis = e.visitantes[0];
  ok(e.visitantes.length === 1 && vis.id === 'pessoa01' && Math.abs(vis.c[0] - 2200) <= 1 && Math.abs(vis.c[1] - 3920) <= 1 && Math.abs(vis.ang + Math.PI / 2) < 0.01 && e.ossd && e.maq.rodando && !e.protDet && !e.wADet,
    `pessoa fora das zonas: as pernas ficam 12 cm atrás dos olhos (${vis ? vis.c : '-'}), o SZ-V não detecta e o robô continua`);
  ok(cel.estado.visitantes.length === 1 && pc.estado.visitantes.length === 1, 'a tela do PC e os outros celulares recebem onde a pessoa está (é onde o corpo dela é desenhado)');
  e = await ficar(1500, cabeca('pessoa01', 300, 2100, 270));
  ok(e.ossd && e.maq.rodando && (e.wADet || e.wBDet) && !e.protDet, 'pessoa na zona de aviso: o SZ-V sinaliza, a OSSD continua ligada e o robô continua');
  // tempo de resposta: do primeiro sinal dentro da zona de proteção até a OSSD desligar (configuração de exemplo: 160 ms)
  const tEntrou = Date.now(); let tOff = 0;
  while (Date.now() - tEntrou < 1500) { await pose(cabeca('pessoa01', 300, 880, 270)); const x = await estado(); if (!x.ossd) { tOff = Date.now() - tEntrou; break; } await espera(15); }
  e = await ficar(700, cabeca('pessoa01', 300, 880, 270));
  ok(tOff > 0 && tOff < 400 && e.protDet && !e.ossd && !e.maq.rodando && !e.maq.k1 && !e.maq.k2, `pessoa na zona de proteção: OSSD desliga (${tOff} ms depois de entrar, com resposta de 160 ms), K1/K2 abrem e o robô para`);
  e = await ficar(2500, cabeca('pessoa01', 2200, 3800, 270));
  ok(!e.protDet && !e.ossd && e.interlock && !e.maq.rodando, 'pessoa saiu: zona livre, mas o SZ-V fica em interlock até o RESET (o robô não volta sozinho)');
  await pulso('reset'); await ficar(700, cabeca('pessoa01', 2200, 3800, 270)); await pulso('partida'); e = await ficar(900, cabeca('pessoa01', 2200, 3800, 270));
  ok(e.ossd && e.maq.rodando, 'RESET e PARTIDA (dados na tela do PC): a célula volta ao ciclo');
  e = await ficar(900, cabeca('pessoa01', 300, 1000, 270, { alt: 3.7 }));
  ok(e.visitantes.length === 0 && e.ossd && e.maq.rodando, 'no ponto "Do alto" (olhos a 3,7 m) a pessoa não está na célula: as pernas saem do mundo do laser');
  e = await ficar(700, cabeca('pessoa01', 2200, 3800, 270)); await espera(2000); const meio = await estado(); await espera(1800); e = await estado();
  ok(meio.visitantes.length === 1 && e.visitantes.length === 0, 'celular bloqueou a tela ou perdeu o Wi-Fi: 2 s sem sinal ainda é a pessoa; depois de 3 s ela some sozinha');
  await ficar(500, cabeca('pessoa01', 2200, 3800, 270)); await pose({ id: 'pessoa01', fim: true }); e = await estado();
  ok(e.visitantes.length === 0, 'sair da realidade virtual tira as pernas do mundo do laser na hora');
  e = (await ficar(400, cabeca('longe001', 99000, -99000, 90))).visitantes[0];
  ok(e && e.c[0] <= 5750 && e.c[1] >= -3350, 'posição absurda é trazida para dentro do galpão');
  await pose({ id: 'longe001', fim: true });
  // uma turma: até 8 pessoas ao mesmo tempo; a nona fica só olhando
  const turma = []; for (let i = 0; i < 10; i++) turma.push(cabeca('aluno' + String(i).padStart(3, '0'), -5000 + i * 600, 6000, 270));
  e = await ficar(600, ...turma);
  ok(e.visitantes.length === 8 && e.ossd && e.maq.rodando, 'dez óculos como pessoa ao mesmo tempo: oito são pessoas na célula, os outros dois só olham');
  for (const d of turma) await pose({ id: d.id, fim: true });
  // a pessoa da tela (modo Andar) e a de óculos convivem
  await api({ c: 'pessoa', on: true, x: 2200, y: 3800, ang: Math.PI / 2 }); e = await ficar(500, cabeca('pessoa01', -2500, 3800, 270));
  ok(e.pessoa && e.visitantes.length === 1, 'a pessoa do modo "Andar" da tela e a pessoa de óculos existem ao mesmo tempo');
  await api({ c: 'pessoa', on: false }); await pose({ id: 'pessoa01', fim: true });

  cel.fechar(); await espera(300); v = await vrInfo();
  ok(v.conectados === 0, 'o celular fechou a página: a janela volta a contar 0');
  pc.fechar();
  console.log(`\n${feitas} verificações, ${falhas} falha(s)`); fim(falhas ? 1 : 0);
})().catch((x) => { console.error(x); fim(1); });
