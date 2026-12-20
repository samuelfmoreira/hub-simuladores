/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (portas de teste, sem gravar nada em data/ e sem os servidores
 * Modbus TCP e EtherNet/IP, para não disputar porta com outro teste) e confere, por HTTP e HTTPS, o módulo ligado no simulador.
 * Uso: node tools/teste-rede.js
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const PT = 3479, PV = PT + 5000, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';      // o certificado é lido no começo da resposta (no fim o soquete pode já ser null)
      resp.on('data', (d) => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (_) { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert }); });
    });
    r.on('error', rej); if (dados) r.write(dados); r.end();
  });
}
/** assina a corrente de eventos; o estado vem no evento sem nome ("msg"), as poses do espelho no evento "v" */
function corrente(seguro, caminho) {
  const m = seguro ? https : http, ult = {}; let buf = '';
  const r = m.get({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, rejectUnauthorized: false }, (resp) => {
    resp.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (b.match(/^event: (.*)$/m) || [])[1] || 'msg', da = (b.match(/^data: (.*)$/m) || [])[1]; if (da) { try { ult[ev] = JSON.parse(da); } catch (_) { /* ignora */ } } } });
  });
  r.on('error', () => {});
  return { ultimo: (ev) => ult[ev], fechar: () => r.destroy() };
}
const retratoDoEquipamento = (s) => JSON.stringify([s.rb.modo, s.rb.hp, s.rb.q, s.rb.fase, (s.tar || []).map((t) => [t.n, t.e, t.p]), s.cel.m1, s.cel.m2, s.cel.vacuo, s.cel.luz, s.cel.painel, s.io.o, s.io.soft]);
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PT), SIM_IP: '127.0.0.1', HUB: '1', SIM_SEM_GRAVAR: '1', SEM_REDE: '1' }, stdio: 'ignore' });
  try {
    await espera(1800);
    console.log('Realidade virtual ligada no simulador');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && v.portaTela === PT && Array.isArray(v.ips) && v.conectados === 0, `/api/vr informa a porta HTTPS (${PV} = tela + 5000), os endereços do PC e nenhum celular ligado`);
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const pc = corrente(false, '/api/eventos'), cel = corrente(true, '/api/eventos?vr=1'); await espera(800);
    ok(!!cel.ultimo('msg') && cel.ultimo('msg').rb && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular');
    const antes = retratoDoEquipamento(cel.ultimo('msg'));
    const pose = { id: 'teste01', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(300);
    ok(r1.status < 300 && (pc.ultimo('v') || []).some((x) => x.id === 'teste01') && r2.status >= 400, 'a pose enviada chega à tela do PC no evento "v"; pose malformada é recusada');
    for (let i = 0; i < 10; i++) { await pedir(true, 'POST', '/api/vr/pose', { ...pose, p: [1 + i * 0.1, 1.65, 2] }); await espera(60); }
    await espera(300);
    ok(antes === retratoDoEquipamento(cel.ultimo('msg')), 'mandar pose não mexe em nada do robô nem da célula (modo, High Power, juntas, tarefas, motores, garra, saídas e soft signals iguais)');
    const fonte = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8');
    ok(!/api\/comando/.test(fonte) && fonte.match(/fetch\(/g).length === 1, 'a página do celular não tem chamada de comando: o único fetch do vr.js é o da pose');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(pc.ultimo('v') || []).some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');
    const nomes = [...fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8').matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length >= 5 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.fechar(); pc.fechar(); await espera(400);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + e.message); }
  srv.kill(); await espera(400);
  console.log(`\n${n} verificações, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
