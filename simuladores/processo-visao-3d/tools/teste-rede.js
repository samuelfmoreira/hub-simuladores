/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (em portas de teste) e confere, por HTTP e HTTPS,
 * a porta do celular, o certificado, o estado ao vivo e a pose do espelho.      Uso: node tools/teste-rede.js
 * Não grava nada (SIM_SEM_GRAVAR=1) e não precisa de CLP.
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const PT = 3909, PV = 8909, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo, porta) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: '127.0.0.1', port: porta || (seguro ? PV : PT), path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';
      resp.on('data', (d) => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert }); });
    });
    r.on('error', rej); if (dados) r.write(dados); r.end();
  });
}
/** assina a corrente de eventos; devolve { ultimo(evento), fechar() } */
function corrente(seguro, caminho) {
  const m = seguro ? https : http, ult = {}; let buf = '';
  const r = m.get({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, rejectUnauthorized: false }, (resp) => {
    resp.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (b.match(/^event: (.*)$/m) || [])[1], da = (b.match(/^data: (.*)$/m) || [])[1]; if (ev && da) { try { ult[ev] = JSON.parse(da); } catch { /* ignora */ } } } });
  });
  r.on('error', () => {});
  return { ultimo: (ev) => ult[ev], fechar: () => r.destroy() };
}
const sobe = (env) => spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PT), SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1', ...env }, stdio: 'ignore' });
(async () => {
  const tinhaData = fs.existsSync(path.join(RAIZ, 'data'));
  let srv = sobe({});
  try {
    await espera(1800);
    console.log('Tela do simulador');
    const tela = await pedir(false, 'GET', '/');
    ok(tela.status === 200 && /id="btVR"/.test(tela.texto) && /id="vrFundo"/.test(tela.texto) && /vendor\/qrcode-generator\/qrcode\.js/.test(tela.texto), 'a tela abre e traz o botão Realidade virtual, a janela do QR Code e o gerador de QR Code do próprio pacote');
    const qr = await pedir(false, 'GET', '/vendor/qrcode-generator/qrcode.js'), tres = await pedir(false, 'GET', '/vendor/three/build/three.module.js');
    ok(qr.status === 200 && qr.texto.length > 10000 && tres.status === 200, 'o gerador de QR Code e o three.js saem do próprio PC (funciona sem internet)');
    const geo = (await pedir(false, 'GET', '/api/geometria')).j;
    ok(geo && geo.X_FIM === 6 && geo.X_INI === -6 && typeof geo.X_VISAO === 'number', '/api/geometria entrega a geometria da linha (a mesma da tela do PC)');

    console.log('Realidade virtual');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const pc = corrente(false, '/api/eventos'), cel = corrente(true, '/api/eventos?vr=1'); await espera(800);
    const e0 = cel.ultimo('e');
    ok(!!e0 && Array.isArray(e0.pecas) && !!e0.io && !!e0.contadores && !!cel.ultimo('c') && cel.ultimo('c').geometria.X_FIM === 6 && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular');
    const retrato = () => JSON.stringify([cel.ultimo('e').io, cel.ultimo('e').contadores, cel.ultimo('e').simulando, cel.ultimo('e').conectado]);
    const antes = retrato();
    const pose = { id: 'teste01', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(300);
    ok(r1.status < 300 && (pc.ultimo('v') || []).some((x) => x.id === 'teste01') && r2.status >= 400, 'a pose enviada chega à tela do PC; pose malformada é recusada');
    await espera(300);
    ok(antes === retrato(), 'mandar pose não mexe em nada do processo (sinais, contadores e CLP iguais)');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(pc.ultimo('v') || []).some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');
    const txt = fs.readFileSync(path.join(RAIZ, 'public', 'vr.js'), 'utf8');
    ok((txt.match(/method:\s*'POST'/g) || []).length === 1 && /fetch\('api\/vr\/pose'/.test(txt) && !/socket\.io|io\(/.test(txt), 'a página do celular só observa: o único envio é a pose da cabeça (não abre o canal de comandos da tela)');
    const nomes = [...txt.matchAll(/\{ nome: '([^']+)', (?:pos|segue):/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length === 8 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.fechar(); pc.fechar(); await espera(400);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
    ok(tinhaData || !fs.existsSync(path.join(RAIZ, 'data')), 'o teste não grava nada no pacote (nem o certificado): SIM_SEM_GRAVAR=1');

    console.log('Realidade virtual desligada (SIM_SEM_VR=1)');
    srv.kill(); await espera(700); srv = sobe({ SIM_SEM_VR: '1' }); await espera(1800);
    const semVr = (await pedir(false, 'GET', '/api/vr')).j, semPorta = await pedir(true, 'GET', '/vr.html').then(() => false, () => true);
    ok(semVr && !semVr.ok && semPorta && (await pedir(false, 'GET', '/')).status === 200, 'com SIM_SEM_VR=1 a porta HTTPS não abre, a tela continua funcionando e a janela explica o motivo');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + e.message); }
  srv.kill();
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
