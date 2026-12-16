// Teste da realidade virtual pela rede (só Node, sem navegador): a porta HTTPS, a corrente de eventos do celular, o espelho e,
// principalmente, a regra deste simulador: quem entra de óculos "como pessoa" é detectado pelo SZ-V, igual a uma pessoa de verdade.
// O celular manda a pose da cabeça (POST /api/vr/pose), de onde o servidor tira onde estão as pernas, e, desde a 1.5.2, o pedido de apertar uma
// botoeira da coluna de comando (POST /api/vr/botao): só vale para quem é pessoa na célula e está junto da coluna, do lado da porta.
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
const botao = (id, bt) => pede(https, { port: PORTA_VR, path: '/api/vr/botao', method: 'POST', headers: { 'Content-Type': 'application/json' } }, JSON.stringify({ id, botao: bt })).then((r) => r.j || { ok: null, cod: r.cod });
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

  // ---------------------------------------------------------------- botoeiras da coluna de comando apertadas por quem está de óculos (1.5.2)
  // coluna em x = -2300; a porta fica em y = 1112, virada para +y. O ponto "Coluna de comando" do óculos é (-2300, 2050), olhando para a porta.
  const naColuna = (id, extra) => cabeca(id, -2300, 2050, 270, { extra });
  e = await ficar(900, cabeca('pessoa02', 300, 880, 270)); e = await ficar(2200, naColuna('pessoa02'));
  ok(!e.ossd && e.interlock && !e.protDet && !e.maq.rodando && e.visitantes.length === 1, 'pessoa invadiu, o robô parou, e ela foi até a coluna de comando: SZ-V em interlock');
  ok(pc.poses && pc.poses[0] && pc.poses[0].corpo === true && pc.poses[0].botao === '' && pc.poses[0].prog === 0, 'a pose leva ao espelho os campos novos (corpo, botão na mira, progresso), vazios por padrão');
  await pose(naColuna('pessoa02', { botao: 'reset', prog: 0.5, corpo: false })); await espera(120);
  ok(pc.poses[0].botao === 'reset' && pc.poses[0].prog === 0.5 && pc.poses[0].corpo === false && !(await estado()).botoes.reset, 'mirar um botão (só a pose) aparece no espelho e não aperta nada');
  let r = [await botao('ninguem01', 'reset'), await botao('pessoa02', 'config'), await botao('pessoa02', '__proto__'), await botao('pessoa02', ''), await pede(https, { port: PORTA_VR, path: '/api/vr/botao', method: 'POST' }, '{isto não é json')];
  ok(r.slice(0, 4).every((x) => x.ok === false) && r[4].cod === 400 && !(await estado()).botoes.reset, 'pedido de quem não está na célula, de botão que não existe ou malformado é recusado');
  await ficar(500, cabeca('pessoa02', -2300, 2700, 270)); r = await botao('pessoa02', 'reset');
  ok(r.ok === false && /perto/.test(r.erro) && (await estado()).interlock, 'a 1,6 m da porta da coluna: longe demais para alcançar o botão, o RESET é recusado');
  await ficar(500, cabeca('pessoa02', -2300, 500, 90)); r = await botao('pessoa02', 'reset');
  ok(r.ok === false && (await estado()).interlock, 'atrás da coluna (do lado contrário ao da porta): recusado');
  await pose({ id: 'pessoa02', fim: true }); await ficar(600, naColuna('camera02', { pessoa: false })); r = await botao('camera02', 'reset');
  ok(r.ok === false && /pessoa/.test(r.erro) && (await estado()).interlock, 'só câmera junto da coluna: recusado (só quem é pessoa na célula aperta botão)');
  await pose({ id: 'camera02', fim: true }); await ficar(600, naColuna('pessoa02'));
  r = await botao('pessoa02', 'reset'); const apertado = (await estado()).botoes.reset, r2 = await botao('pessoa02', 'partida');
  e = await ficar(900, naColuna('pessoa02'));
  ok(r.ok === true && apertado && !e.botoes.reset && !e.interlock && e.ossd && !e.maq.rodando, 'junto da coluna: o RESET é apertado por 0,35 s e solto sozinho; o SZ-V sai do interlock, a OSSD liga e o robô continua parado');
  ok(r2.ok === false && !e.botoes.partida, 'dois apertos seguidos em menos de 0,4 s: o segundo é recusado');
  r = await botao('pessoa02', 'partida'); e = await ficar(900, naColuna('pessoa02'));
  ok(r.ok === true && e.maq.rodando && !e.botoes.partida, 'PARTIDA de óculos: a célula volta ao ciclo sem ninguém tocar na tela do PC');
  r = await botao('pessoa02', 'parada'); e = await ficar(700, naColuna('pessoa02'));
  ok(r.ok === true && !e.maq.rodando && !e.botoes.parada && e.ossd, 'PARADA de óculos: o robô para (a OSSD continua ligada)');
  r = await botao('pessoa02', 'emerg'); e = await ficar(700, naColuna('pessoa02'));
  ok(r.ok === true && r.v === true && e.botoes.emerg, 'emergência de óculos: o cogumelo fica travado');
  r = await botao('pessoa02', 'partida'); e = await ficar(700, naColuna('pessoa02'));
  ok(!e.maq.rodando, 'com a emergência travada, a PARTIDA não põe o robô em ciclo');
  r = await botao('pessoa02', 'emerg'); e = await ficar(700, naColuna('pessoa02')); await botao('pessoa02', 'partida'); const e2 = await ficar(900, naColuna('pessoa02'));
  ok(r.ok === true && r.v === false && !e.botoes.emerg && e2.maq.rodando, 'outro pedido destrava o cogumelo; com PARTIDA a célula volta ao ciclo');
  await pose({ id: 'pessoa02', fim: true });

  cel.fechar(); await espera(300); v = await vrInfo();
  ok(v.conectados === 0, 'o celular fechou a página: a janela volta a contar 0');
  pc.fechar();
  console.log(`\n${feitas} verificações, ${falhas} falha(s)`); fim(falhas ? 1 : 0);
})().catch((x) => { console.error(x); fim(1); });
