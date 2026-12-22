/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (numa cópia em pasta temporária, porque o simulador grava data/)
 * e confere, por HTTP e HTTPS, a porta do celular, o certificado, o estado ao vivo, a pose do espelho e a LISTA FECHADA de comandos
 * do óculos (teclas da HMI do inversor, IHM do painel e colocar caixa), com a trava da tela do PC.
 * Uso: node tools/teste-rede.js          (não precisa de CLP nem de navegador)
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs'), os = require('os');
const IP = '127.0.0.62', PT = 3962, PV = 8962, PM = 1963, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: IP, port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';
      resp.on('data', (d) => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert }); });
    });
    r.on('error', rej); if (dados) r.write(dados); r.end();
  });
}
/** assina a corrente de eventos do celular; devolve { ultimo(evento), fechar() } */
function corrente(caminho) {
  const ult = {}; let buf = '';
  const r = https.get({ host: IP, port: PV, path: caminho, rejectUnauthorized: false }, (resp) => {
    resp.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (b.match(/^event: (.*)$/m) || [])[1], da = (b.match(/^data: (.*)$/m) || [])[1]; if (ev && da) { try { ult[ev] = JSON.parse(da); } catch { /* pedaço */ } } } });
  });
  r.on('error', () => {});
  return { ultimo: (ev) => ult[ev], fechar: () => r.destroy() };
}
const cmd = (d) => pedir(true, 'POST', '/api/vr/comando', d);
(async () => {
  const tinhaData = fs.existsSync(path.join(RAIZ, 'data')), copia = fs.mkdtempSync(path.join(os.tmpdir(), 'cfw500-rede-'));
  for (const f of ['public', 'src', 'eds', 'server.js', 'package.json', 'simulador.json']) fs.cpSync(path.join(RAIZ, f), path.join(copia, f), { recursive: true });
  fs.symlinkSync(path.join(RAIZ, 'node_modules'), path.join(copia, 'node_modules'), 'junction');
  const sobe = (env) => spawn(process.execPath, ['server.js', '--ip', IP, '--http', String(PT), '--modbus', String(PM)], { cwd: copia, env: { ...process.env, SIM_VR_PORT: String(PV), ...env }, stdio: 'ignore' });
  let srv = sobe({});
  try {
    await espera(2200);
    console.log('Tela do simulador');
    const tela = await pedir(false, 'GET', '/');
    ok(tela.status === 200 && /id="btVR"/.test(tela.texto) && /id="vrFundo"/.test(tela.texto) && /id="vrInterage"[^>]*checked/.test(tela.texto) && /vendor\/qrcode-generator\/qrcode\.js/.test(tela.texto), 'a tela abre e traz o botão Realidade virtual, a janela do QR Code, a caixa "O que o óculos pode fazer" (marcada) e o gerador de QR Code do próprio pacote');
    const qr = await pedir(false, 'GET', '/vendor/qrcode-generator/qrcode.js'), tres = await pedir(false, 'GET', '/vendor/three/build/three.module.js'), glb = await pedir(false, 'GET', '/assets/motor-inducao.glb'), ld = await pedir(false, 'GET', '/vendor/three/examples/jsm/loaders/GLTFLoader.js');
    ok(qr.status === 200 && qr.texto.length > 10000 && tres.status === 200 && glb.status === 200 && glb.texto.length > 500000 && ld.status === 200, 'o gerador de QR Code, o three.js e o motor 3D saem do próprio PC (funciona sem internet)');

    console.log('Realidade virtual');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && /id="stAgir"/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const cel = corrente('/api/eventos?vr=1'); await espera(900);
    const E = () => cel.ultimo('e'), e0 = E();
    ok(!!e0 && !!e0.drive && !!e0.drive.planta && !!e0.hmi && !!e0.ihm && e0.vrInterage === true && !!cel.ultimo('c') && !!cel.ultimo('c').ihm.cfg && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS (inversor, esteira, HMI e IHM) e a janela conta 1 celular');
    const pose = { id: 'teste01', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const antes = JSON.stringify([E().drive.pwm, E().drive.locRem, E().drive.planta.caixas.length]);
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(400);
    ok(r1.status < 300 && (cel.ultimo('v') || []).some((x) => x.id === 'teste01') && r2.status >= 400 && antes === JSON.stringify([E().drive.pwm, E().drive.locRem, E().drive.planta.caixas.length]), 'a pose enviada é repassada (espelho); pose malformada é recusada; mandar pose não mexe no inversor nem na esteira');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(cel.ultimo('v') || []).some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');

    console.log('O que o óculos pode fazer (lista fechada)');
    const t1 = await cmd({ tipo: 'tecla', tecla: 'start', on: true }); await espera(250); const ap = (E().teclas || []).slice(); await espera(1200); const e1 = E();
    ok(t1.status === 200 && t1.j.ok && ap.includes('start') && !e1.teclas.includes('start') && e1.drive.pwm && e1.drive.f > 0.5, `tecla I da HMI: aceita, o inversor liga (${e1.drive.f.toFixed(1)} Hz) e a tecla solta sozinha em 0,7 s se o pedido não se repete`);
    const ref0 = E().drive.ref; await cmd({ tipo: 'tecla', tecla: 'up', on: true }); for (let i = 0; i < 8; i++) { await espera(250); await cmd({ tipo: 'tecla', tecla: 'up', on: true, manter: true }); } const seg = E().teclas.includes('up'); await cmd({ tipo: 'tecla', tecla: 'up', on: false }); await espera(250); const e2 = E();
    ok(seg && !e2.teclas.includes('up') && e2.drive.ref > ref0 + 0.3, `seta para cima segurada (pedido repetido a cada 0,25 s): a referência sobe de ${ref0.toFixed(1)} para ${e2.drive.ref.toFixed(1)} Hz e a tecla solta com on:false`);
    await espera(900); const mt = await cmd({ tipo: 'tecla', tecla: 'up', on: true, manter: true }); await espera(200);
    ok(mt.j.ok && mt.j.solta === true && !E().teclas.includes('up'), 'pedido de "manter" que chega depois de a tecla soltar não aperta de novo (uma falha do Wi-Fi não vira um segundo toque)');
    await cmd({ tipo: 'tecla', tecla: 'stop', on: true }); await espera(4500);
    ok(!E().drive.pwm, 'tecla O da HMI para o motor pela rampa');
    const c0 = E().drive.planta.caixas.length, k1 = await cmd({ tipo: 'caixa' }), k2 = await cmd({ tipo: 'caixa' }); await espera(300);
    ok(k1.j.ok && k1.j.colocada === true && k2.j.ok && E().drive.planta.caixas.length === c0 + 1, 'colocar caixa: a primeira entra; o pedido repetido em seguida não põe outra');
    const i1 = await cmd({ tipo: 'ihm', id: 'liga' }), i2 = await cmd({ tipo: 'ihm', id: 'nao-existe' });
    ok(i1.status === 200 && /sem comunicação/.test(i1.j.recusado || '') && /inválid/.test(i2.j.recusado || ''), 'botão da IHM sem CLP ligado: o pedido chega à IHM, que recusa como na tela do PC ("IHM sem comunicação com o CLP"); tag que não existe é recusada');
    const fora = [{ tipo: 'energia', on: false }, { tipo: 'param', n: 220, valor: 1 }, { tipo: 'tecla', tecla: 'fabrica', on: true }, { tipo: 'tecla', tecla: 'start' }, { tipo: 'esteira', acao: 'travar' }, { tipo: 'injecao', nome: 'curto' }, {}, []];
    const rf = []; for (const d of fora) rf.push((await cmd(d)).status);
    const grande = await cmd({ tipo: 'caixa', lixo: 'x'.repeat(900) }).catch(() => ({ status: 599 })) /* o servidor corta a ligação */, torto = await cmd('{isto não é json');
    ok(rf.every((s) => s === 403) && grande.status >= 400 && torto.status >= 400 && E().drive.ligado, `fora da lista o servidor recusa: energia, parâmetro, tecla que não existe, travar a esteira, falha injetada (${rf.join(' ')}); corpo grande demais e texto torto também`);
    console.log('Trava da tela do PC (caixa desmarcada)');
    // a caixa da janela do QR Code manda o evento vrInterage pelo Socket.IO; aqui o mesmo evento vai pelo protocolo de sondagem do Socket.IO, sem biblioteca
    const sio = async (v) => { const a = await pedir(false, 'GET', '/socket.io/?EIO=4&transport=polling'); const sid = JSON.parse(a.texto.slice(1)).sid; const u = `/socket.io/?EIO=4&transport=polling&sid=${sid}`;
      const post = (t) => new Promise((res, rej) => { const r = http.request({ host: IP, port: PT, path: u, method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'Content-Length': Buffer.byteLength(t) } }, (x) => { x.resume(); x.on('end', res); }); r.on('error', rej); r.end(t); });
      await post('40'); await pedir(false, 'GET', u); await post('42' + JSON.stringify(['vrInterage', v])); await espera(400); };
    await cmd({ tipo: 'tecla', tecla: 'up', on: true }); await sio(false); const e3 = E();
    const b1 = await cmd({ tipo: 'tecla', tecla: 'start', on: true }), b2 = await cmd({ tipo: 'caixa' }), b3 = await cmd({ tipo: 'ihm', id: 'liga' }); await espera(700);
    ok(e3.vrInterage === false && !e3.teclas.length && b1.status === 403 && b2.status === 403 && b3.status === 403 && !E().drive.pwm, 'com a caixa desmarcada o celular é avisado, a tecla que estava apertada solta e todo pedido do óculos é recusado (403)');
    await sio(true); const b4 = await cmd({ tipo: 'tecla', tecla: 'back', on: true });
    ok(E().vrInterage === true && b4.status === 200, 'marcada de novo, os pedidos voltam a valer');

    console.log('Página do celular e guia');
    const txt = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8');
    ok((txt.match(/method:\s*'POST'/g) || []).length === 2 && /fetch\('api\/vr\/pose'/.test(txt) && /fetch\('api\/vr\/comando'/.test(txt) && !/socket\.io|io\(/.test(txt), 'a página do celular só tem dois envios: a pose da cabeça e o pedido da lista fechada (não abre o canal de comandos da tela)');
    ok(!/window\.__/.test(txt) && !/gancho/i.test(txt), 'a página do celular não leva gancho de teste');
    const nomes = [...txt.matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length === 6 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.fechar(); await espera(500);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');

    console.log('Realidade virtual desligada (SIM_SEM_VR=1)');
    srv.kill(); await espera(900); srv = sobe({ SIM_SEM_VR: '1' }); await espera(2200);
    const semVr = (await pedir(false, 'GET', '/api/vr')).j, semPorta = await pedir(true, 'GET', '/vr.html').then(() => false, () => true);
    ok(semVr && !semVr.ok && semPorta && (await pedir(false, 'GET', '/')).status === 200, 'com SIM_SEM_VR=1 a porta HTTPS não abre, a tela continua funcionando e a janela explica o motivo');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + (e.stack || e.message)); }
  srv.kill(); await espera(300); try { fs.rmSync(copia, { recursive: true, force: true }); } catch { /* fica no temporário */ }
  ok(tinhaData || !fs.existsSync(path.join(RAIZ, 'data')), 'o teste rodou numa cópia: nada foi gravado na pasta do simulador');
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
