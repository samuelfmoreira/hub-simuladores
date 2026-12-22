/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (portas de teste, sem gravar nada em disco) e confere,
 * por HTTP/HTTPS, o módulo ligado no simulador e o canal de comandos do óculos.      Uso: node tools/teste-rede.js
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const PT = 3779, PV = 8779, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';      // o certificado é lido no começo da resposta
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
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, HUB: '1', SIM_HTTP_PORT: String(PT), SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1', OPEN_BROWSER: '0' }, stdio: 'ignore' });
  try {
    await espera(1800);
    console.log('Realidade virtual ligada no simulador');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && v.portaTela === PT && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    await pedir(false, 'GET', '/api/sessions/mine');
    const pc = corrente(false, '/api/sessions/s1/stream'), cel = corrente(true, '/api/sessions/s1/stream?vr=1'); await espera(700);
    const est = () => cel.ultimo('state'), retrato = () => { const s = est().sim; return JSON.stringify([s.panel, s.buttons, s.breakers, s.process, est().coils]); };
    ok(!!est() && !!est().sim && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular');
    const antes = retrato();
    const pose = { id: 's1Qteste01', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(300);
    ok(r1.status < 300 && (pc.ultimo('v') || []).some((x) => x.id === 's1Qteste01') && r2.status >= 400, 'a pose enviada chega à tela do PC no evento "v"; pose malformada é recusada');
    await espera(300);
    ok(antes === retrato(), 'mandar pose não mexe em nada do processo (chaves, botoeiras, disjuntores, hidrante e entradas do CLP iguais)');
    await pedir(true, 'POST', '/api/vr/pose', { id: 's1Qteste01', fim: true }); await espera(300);
    ok(!(pc.ultimo('v') || []).some((x) => x.id === 's1Qteste01'), 'quem sai some da lista na hora');

    console.log('Comandos do óculos (/api/vr/comando)');
    const cmd = (d) => pedir(true, 'POST', '/api/vr/comando', d), S = 's1';
    ok(est().config.vrInterage === true, 'de início a interação pelo óculos está ligada (padrão deste simulador)');
    let r = await cmd({ sessao: S, tipo: 'chave', nome: 'B_SEL', valor: 'B1' }); await espera(300);
    ok(r.j.ok && est().sim.panel.B_SEL === 'B1' && est().coils[0] === true, 'chave de seleção em B01: o painel muda e a entrada B_SEL1 do CLP vai a 1');
    r = await cmd({ sessao: S, tipo: 'chave', nome: 'BJ_MA', valor: 'A' }); await espera(300);
    ok(r.j.ok && est().sim.panel.BJ_MA === 'A', 'chave da jockey em Auto');
    const ruins = [{ sessao: S, tipo: 'chave', nome: 'B_SEL', valor: 'B3' }, { sessao: S, tipo: 'chave', nome: 'B9_MA', valor: 'A' }, { sessao: S, tipo: 'chave', nome: '__proto__', valor: 'A' }, { sessao: S, tipo: 'chave', nome: 'B_SEL', valor: 0 }, { sessao: S, tipo: 'botao', nome: 'RESET' }];
    let todos403 = true; for (const d of ruins) { r = await cmd(d); if (r.status !== 403) todos403 = false; }
    ok(todos403 && est().sim.panel.B_SEL === 'B1', 'chave, posição ou botoeira que não existe é recusada');
    r = await cmd({ sessao: S, tipo: 'botao', nome: 'B1_L' }); await espera(250); const apertado = est().sim.buttons.B1_L; await espera(900);
    ok(r.j.ok && apertado === true && est().sim.buttons.B1_L === false, 'botoeira B1_L: o servidor aperta e solta sozinho (pulso de 0,6 s)');
    r = await cmd({ sessao: S, tipo: 'hidrante', valor: 100 }); await espera(300); const aberto = est().sim.process.hydrant; await cmd({ sessao: S, tipo: 'hidrante', valor: 0 }); await espera(300);
    ok(r.j.ok && aberto === 100 && est().sim.process.hydrant === 0, 'hidrante abre e fecha');
    const antes2 = retrato(), p0 = est().sim.process.leak; todos403 = true;
    for (const d of [{ sessao: S, tipo: 'hidrante', valor: 50 }, { sessao: S, tipo: 'process', name: 'leak', value: 0.5 }, { sessao: S, type: 'breaker', name: 'DG', value: false }, { sessao: S, tipo: 'sswKey', index: 0, key: 'RESET' }, { sessao: S, tipo: 'setPressure', value: 0 }, { sessao: S, tipo: 'pressostat', name: 'PJ', field: 'test', value: true }, { sessao: S, tipo: 'reset' }, { sessao: 'nao-existe', tipo: 'botao', nome: 'B1_L' }, { tipo: 'botao', nome: 'B1_L' }]) { r = await cmd(d); if (r.status !== 403) { todos403 = false; console.log('      aceito indevidamente: ' + JSON.stringify(d)); } }
    await espera(300);
    ok(todos403 && antes2 === retrato() && est().sim.process.leak === p0, 'vazamento, disjuntores, soft-starter, pressão, pressostatos, restaurar e sessão inexistente não passam pelo canal do óculos');
    r = await cmd('x'.repeat(900)).catch(() => ({ status: 0 })); const r5 = await cmd('{nao e json').catch(() => ({ status: 0 }));
    ok(r.status !== 200 && r5.status === 403, 'pedido grande demais ou malformado é recusado');
    await pedir(false, 'POST', '/api/sessions/s1/config', { vrInterage: false }); await espera(300);
    r = await cmd({ sessao: S, tipo: 'chave', nome: 'B_SEL', valor: 'B2' }); const r4 = await cmd({ sessao: S, tipo: 'botao', nome: 'B1_L' }), r6 = await cmd({ sessao: S, tipo: 'hidrante', valor: 100 }); await espera(300);
    ok(est().config.vrInterage === false && r.status === 403 && r4.status === 403 && r6.status === 403 && est().sim.panel.B_SEL === 'B1' && !est().sim.buttons.B1_L && est().sim.process.hydrant === 0, 'com a interação desligada na tela do PC, o óculos só observa (tudo recusado, nada muda)');
    await pedir(false, 'POST', '/api/sessions/s1/config', { vrInterage: true }); await espera(250);
    r = await cmd({ sessao: S, tipo: 'chave', nome: 'B_SEL', valor: '0' }); await espera(250);
    ok(r.j.ok && est().sim.panel.B_SEL === '0', 'religada a interação, os comandos voltam a valer');
    const s2 = (await pedir(false, 'POST', '/api/sessions', { name: 'Bancada de teste' })).j, c2 = corrente(false, `/api/sessions/${s2.id}/stream`); await espera(400);
    r = await cmd({ sessao: s2.id, tipo: 'chave', nome: 'B_SEL', valor: 'B2' }); await espera(300);
    ok(r.j.ok && c2.ultimo('state').sim.panel.B_SEL === 'B2' && est().sim.panel.B_SEL === '0', 'cada óculos comanda só a sessão (bancada) do seu QR Code');
    c2.fechar();
    await cmd({ sessao: S, tipo: 'chave', nome: 'BJ_MA', valor: '0' });
    const fonte = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8');
    ok((fonte.match(/method: 'POST'/g) || []).length === 2 && fonte.includes("'api/vr/pose'") && fonte.includes("'api/vr/comando'") && !/\/action/.test(fonte), 'o vr.js só envia a pose e os comandos do canal do óculos (nunca a rota de ações da tela do PC)');
    const nomes = [...fonte.matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]), guias = ['GUIA.md', path.join('docs', 'guia.md')].map((g) => fs.readFileSync(path.join(RAIZ, g), 'utf8'));
    ok(nomes.length >= 5 && guias.every((g) => nomes.every((x) => g.includes(x))), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela dos dois guias`);
    cel.fechar(); pc.fechar(); await espera(300);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + e.message); }
  srv.kill(); await espera(400);
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
