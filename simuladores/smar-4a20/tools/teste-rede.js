/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (portas de teste) e confere, por HTTP/HTTPS,
 * o módulo ligado no simulador e o canal de comandos do óculos.      Uso: node tools/teste-rede.js
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path');
const PT = 3479, PV = 8479, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = ms => new Promise(r => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, resp => {
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';      // o certificado é lido no começo da resposta
      resp.on('data', d => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert }); });
    });
    r.on('error', rej); if (dados) r.write(dados); r.end();
  });
}
/** assina a corrente de eventos; devolve { ultimo(evento), fechar() } */
function corrente(seguro, caminho) {
  const m = seguro ? https : http, ult = {}; let buf = '';
  const r = m.get({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, rejectUnauthorized: false }, resp => {
    resp.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (b.match(/^event: (.*)$/m) || [])[1], da = (b.match(/^data: (.*)$/m) || [])[1]; if (ev && da) { try { ult[ev] = JSON.parse(da); } catch { /* ignora */ } } } });
  });
  r.on('error', () => {});
  return { ultimo: ev => ult[ev], fechar: () => r.destroy() };
}
(async () => {
  const srv = spawn(process.execPath, ['server.js', '--http', String(PT)], { cwd: RAIZ, env: { ...process.env, SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1' }, stdio: 'ignore' });
  try {
    await espera(1500);
    console.log('Realidade virtual ligada no simulador');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const pc = corrente(false, '/eventos'), cel = corrente(true, '/eventos?vr=1'); await espera(700);
    ok(!!cel.ultimo('estado') && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular');
    const antes = JSON.stringify([cel.ultimo('estado').di, cel.ultimo('estado').clp.run, Object.values(cel.ultimo('estado').inst).map(i => i.chave)]);
    const pose = { id: 'teste01', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(300);
    ok(r1.status < 300 && (pc.ultimo('v') || []).some(x => x.id === 'teste01') && r2.status >= 400, 'a pose enviada chega à tela do PC no evento "v"; pose malformada é recusada');
    await espera(300);
    const depois = JSON.stringify([cel.ultimo('estado').di, cel.ultimo('estado').clp.run, Object.values(cel.ultimo('estado').inst).map(i => i.chave)]);
    ok(antes === depois, 'mandar pose não mexe em nada do processo (botões, CLP e chaves magnéticas iguais)');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(pc.ultimo('v') || []).some(x => x.id === 'teste01'), 'quem sai some da lista na hora');

    console.log('Comandos do óculos (/api/vr/comando)');
    const cmd = d => pedir(true, 'POST', '/api/vr/comando', d), est = () => cel.ultimo('estado');
    ok(est().vrInterage === true, 'de início a interação pelo óculos está ligada (padrão deste simulador)');
    let r = await cmd({ tipo: 'chave', tag: 'FIT-102', chave: 'Z' }); await espera(300);
    ok(r.j.ok && est().inst['FIT-102'].chave === 'Z', 'chave magnética em Z no FIT-102');
    r = await cmd({ tipo: 'chave', tag: 'FIT-102', chave: null }); await espera(300);
    ok(r.j.ok && !est().inst['FIT-102'].chave, 'chave magnética retirada');
    r = await cmd({ tipo: 'chave', tag: 'XX-999', chave: 'Z' }); const r3 = await cmd({ tipo: 'chave', tag: 'FIT-102', chave: 'Q' });
    ok(r.status === 403 && r3.status === 403, 'TAG ou orifício que não existe é recusado');
    await cmd({ tipo: 'botao', nome: 'BT_DESLIGA' }); await espera(900);
    r = await cmd({ tipo: 'botao', nome: 'BT_LIGA' }); await espera(250); const apertado = est().di.BT_LIGA; await espera(900);
    ok(r.j.ok && apertado && !est().di.BT_LIGA, 'botão LIGA: o servidor aperta e solta sozinho (pulso de 0,6 s)');
    r = await cmd({ tipo: 'emergencia', valor: true }); await espera(300); const em = est().di.EMERGENCIA; await cmd({ tipo: 'emergencia', valor: false }); await espera(300);
    ok(r.j.ok && em && !est().di.EMERGENCIA, 'emergência aciona e rearma');
    for (const d of [{ tipo: 'falha', tag: 'LIT-101', falha: 'fio' }, { tipo: 'processo', consumo: 100 }, { tipo: 'botao', nome: 'LSHH_101' }, { tipo: 'resetar' }, { evento: 'ajuste_rapido' }]) { r = await cmd(d); if (r.status !== 403) { ok(false, 'comando fora da lista foi aceito: ' + JSON.stringify(d)); } }
    ok(true, 'falha, processo, reset e ajuste rápido não passam pelo canal do óculos');
    r = await cmd('x'.repeat(900)).catch(() => ({ status: 0 }));
    ok(r.status !== 200, 'pedido grande demais ou malformado é recusado');
    await pedir(false, 'POST', '/comando', { evento: 'set_vr', dados: { interage: false } }); await espera(300);
    r = await cmd({ tipo: 'chave', tag: 'FIT-102', chave: 'S' }); const r4 = await cmd({ tipo: 'botao', nome: 'BT_LIGA' }); await espera(300);
    ok(est().vrInterage === false && r.status === 403 && r4.status === 403 && !est().inst['FIT-102'].chave && !est().di.BT_LIGA, 'com a interação desligada na tela do PC, o óculos só observa (tudo recusado)');
    await pedir(false, 'POST', '/comando', { evento: 'set_vr', dados: { interage: true } }); await espera(250);
    r = await cmd({ tipo: 'chave', tag: 'LIT-101', chave: 'S' }); await espera(250);
    ok(r.j.ok && est().inst['LIT-101'].chave === 'S', 'religada a interação, os comandos voltam a valer');
    await cmd({ tipo: 'chave', tag: 'LIT-101', chave: null });
    const fs = require('fs'), nomes = [...fs.readFileSync(path.join(RAIZ, 'public', 'vr.js'), 'utf8').matchAll(/\{ nome: '([^']+)', pos:/g)].map(m => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length >= 5 && nomes.every(x => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.fechar(); pc.fechar(); await espera(300);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + e.message); }
  srv.kill(); await espera(400);
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
