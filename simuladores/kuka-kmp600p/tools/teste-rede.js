/**
 * TESTE DE REDE da realidade virtual: sobe o server.js de verdade (em portas de teste, sem gravar nada em data/) e confere,
 * por HTTP e HTTPS, o módulo ligado no simulador e o canal de comandos do óculos.      Uso: node tools/teste-rede.js
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const PT = 3479, PV = 8479, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0;
const ok = (c, t) => { n++; if (!c) falhas++; console.log(`  ${c ? 'ok  ' : 'FALHA'} ${t}`); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(seguro, metodo, caminho, corpo) {
  return new Promise((res, rej) => {
    const m = seguro ? https : http, dados = corpo === undefined ? null : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const r = m.request({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (resp) => {
      // o certificado é lido no começo da resposta (no fim o soquete pode já não existir)
      const cert = seguro ? resp.socket.getPeerCertificate() : null; let t = '';
      resp.on('data', (d) => { t += d; }); resp.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (e) { /* não é JSON */ } res({ status: resp.statusCode, texto: t, j, cert }); });
    });
    r.on('error', (e) => res({ status: 0, erro: e.message, j: null })); if (dados) r.write(dados); r.end();
  });
}
/** assina a corrente de eventos; o estado vem sem nome de evento (guardado como "estado"), as poses vêm como "v" */
function corrente(seguro, caminho) {
  const m = seguro ? https : http, ult = {}; let buf = '';
  const r = m.get({ host: '127.0.0.1', port: seguro ? PV : PT, path: caminho, rejectUnauthorized: false }, (resp) => {
    resp.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (b.match(/^event: (.*)$/m) || [])[1] || 'estado', da = (b.match(/^data: (.*)$/m) || [])[1]; if (da) { try { ult[ev] = JSON.parse(da); } catch (e) { /* ignora */ } } } });
  });
  r.on('error', () => {});
  return { ultimo: (ev) => ult[ev], fechar: () => r.destroy() };
}
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PT), SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1', HUB: '1' }, stdio: 'ignore' });
  try {
    await espera(1800);
    console.log('Realidade virtual ligada no simulador');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0 && v.emVR === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /js\/vr\.js/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const pc = corrente(false, '/api/eventos'), cel = corrente(true, '/api/eventos?vr=1'); await espera(800);
    const est = () => cel.ultimo('estado');
    ok(!!est() && !!est().amr && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular');
    const foto = () => JSON.stringify([est().planta.painel, est().amr.energia, est().amr.modo, est().planta.pessoas, est().fleet.jobs.length]);
    const antes = foto();
    const pose = { id: 'teste01', p: [9, 1.65, 10], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste', comando: 'olhar' };
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(300);
    ok(r1.status === 200 && (pc.ultimo('v') || []).some((x) => x.id === 'teste01') && r2.status === 400, 'a pose enviada chega à tela do PC no evento "v"; pose malformada é recusada');
    await espera(300);
    ok(antes === foto(), 'mandar pose não mexe em nada (botoeiras, AMR, jobs e pessoas iguais): só o comando explícito faz alguém existir na fábrica');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(pc.ultimo('v') || []).some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');

    console.log('Comandos do óculos (/api/vr/comando)');
    const cmd = (d) => pedir(true, 'POST', '/api/vr/comando', d);
    ok(est().vrInterage === true, 'de início a interação pelo óculos está ligada');
    let r = await cmd({ tipo: 'botao', k: 's1' }); await espera(250); const apertado = est().planta.painel.s1; await espera(900);
    ok(r.status === 200 && apertado && !est().planta.painel.s1, 'S1 da coluna QC-01: aperta e o servidor solta sozinho (pulso de 0,7 s)');
    let todos = true; for (const k of ['b1', 'b2', 'b3', 's2', 's3']) { r = await cmd({ tipo: 'botao', k }); await espera(200); if (r.status !== 200 || !est().planta.painel[k]) todos = false; }
    await espera(900); ok(todos && ['b1', 'b2', 'b3', 's2', 's3'].every((k) => !est().planta.painel[k]), 'as três botoeiras de chamada, S2 e S3 também apertam e soltam');
    r = await cmd({ tipo: 'emergencia', valor: true }); await espera(250); const s0 = est().planta.painel.s0; r = await cmd({ tipo: 'emergencia', valor: false }); await espera(250);
    ok(s0 === true && est().planta.painel.s0 === false, 'emergência S0: trava e destrava (não é pulso)');
    r = await cmd({ tipo: 'pessoa', id: 'teste01', x: 5, y: 5 }); await espera(250); const tem = est().planta.pessoas.some((o) => o.id === 'teste01');
    await cmd({ tipo: 'pessoa', id: 'teste01', sair: true }); await espera(250);
    ok(r.status === 200 && tem && !est().planta.pessoas.length, 'pessoa na fábrica: entra na posição mandada e sai');
    const fora = [{ tipo: 'botao', k: 'b9' }, { tipo: 'botao', k: 's0' }, { tipo: 'clpDemo', ligar: false }, { tipo: 'demonstracao', ligar: true }, { tipo: 'slam', acao: 'novo' }, { tipo: 'porta', v: 'abrir' }, { tipo: 'standby' }, { tipo: 'set_vr', interage: true }, { tipo: 'obstaculo', x: 9, y: 8 }, { tipo: 'pessoa', id: '!!', x: 1, y: 1 }, { tipo: 'pessoa', id: 'teste01', x: 'a', y: 1 }, {}];
    let recusas = 0; for (const d of fora) { r = await cmd(d); if (r.status === 403) recusas++; }
    ok(recusas === fora.length, `comando fora da lista ou com valor errado é recusado (${recusas} de ${fora.length} com 403)`);
    r = await pedir(true, 'POST', '/api/vr/comando', '{"tipo":"botao"'); const grande = await pedir(true, 'POST', '/api/vr/comando', JSON.stringify({ tipo: 'botao', k: 's1', lixo: 'x'.repeat(3000) }));
    await espera(250); ok(r.status === 403 && grande.status !== 200 && !est().planta.painel.s1, 'pedido malformado ou grande demais é recusado');
    // trava da janela do QR Code (quem desliga é a tela do PC, nunca o óculos)
    await pedir(false, 'POST', '/api/comando', { tipo: 'set_vr', interage: false }); await espera(250); const a2 = foto(); let neg = 0;
    for (const d of [{ tipo: 'botao', k: 's1' }, { tipo: 'emergencia', valor: true }, { tipo: 'pessoa', id: 'teste01', x: 5, y: 5 }]) { r = await cmd(d); if (r.status === 403) neg++; }
    await espera(300); ok(est().vrInterage === false && neg === 3 && a2 === foto(), 'com a caixa desmarcada no PC, tudo responde 403 e nada muda');
    await pedir(false, 'POST', '/api/comando', { tipo: 'set_vr', interage: true }); await espera(250); r = await cmd({ tipo: 'botao', k: 's3' });
    ok(est().vrInterage === true && r.status === 200, 'religada, volta a valer');
    cel.fechar(); await espera(500); ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'o celular fechou a página: a janela volta a contar 0');
    pc.fechar();

    console.log('Demonstração de um clique (botão do topo, no servidor de verdade e no tempo real)');
    const estado = async () => (await pedir(false, 'GET', '/api/estado')).j;
    let e0 = await estado(); const t0 = Date.now();
    ok(e0.demo && e0.demo.total === 5 && !e0.demo.ativa && !e0.demo.preparando && !e0.rede.demo, 'o estado traz o andamento da demonstração (5 passos), desligada de início; o óculos não conseguiu ligá-la');
    r = await pedir(false, 'POST', '/api/comando', { tipo: 'demonstracao', ligar: true }); await espera(400); const prep = (await estado()).demo;
    let e1 = null; for (let i = 0; i < 80; i++) { e1 = await estado(); if (e1.demo.ativa || e1.demo.erro) break; await espera(250); }
    ok(r.j && r.j.ok && prep.preparando && prep.etapa >= 1 && e1.demo.ativa && !e1.demo.erro, `o comando responde na hora e o preparo termina em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    ok(e1.rede.demo && e1.rede.conectado && e1.amr.modo === 'AUT' && e1.clp.saidas.H1_Verde === true && e1.fleet.jobs.some((j) => j.wf === 'W01'), 'CLP virtual conectado por Modbus TCP, KMP em automático, sistema ligado e job W01 criado');
    r = await pedir(false, 'POST', '/api/comando', { tipo: 'demonstracao', ligar: false }); await espera(500); e1 = await estado();
    ok(r.j && r.j.ok && !e1.demo.ativa && !e1.rede.demo && !e1.rede.conectado && e1.amr.modo === 'AUT', 'sair desliga o CLP virtual e deixa a KMP ligada');

    console.log('Mapeamento por SLAM (pelo servidor)');
    { const m0 = (await pedir(false, 'GET', '/api/slam/mapa')).j; r = await pedir(false, 'POST', '/api/comando', { tipo: 'slam', acao: 'iniciar' });
      ok(m0 && m0.rle === null && r.j && r.j.ok === false && /manutenção/.test(r.j.erro), 'sem mapa aberto a grade vem vazia; com a KMP em automático o servidor recusa o mapeamento e explica');
      for (let i = 0; i < 160 && Math.abs((await estado()).amr.v) > 0.005; i++) await espera(250);      // a demonstração acabou: sem CLP o AMR para na primeira liberação que faltar
      for (const c of [{ tipo: 'chave', v: 'MAN' }, { tipo: 'iniciar' }, { tipo: 'slam', acao: 'iniciar' }]) await pedir(false, 'POST', '/api/comando', c);
      await espera(1500); const e2 = await estado(), m1 = (await pedir(false, 'GET', '/api/slam/mapa')).j;
      ok(e2.amr.modo === 'MAN' && e2.slam.ativo && e2.slam.varreduras >= 5 && e2.slam.pontos.length > 50 && m1.versao > 0 && typeof m1.rle === 'string' && m1.rle.length > 500, `mapeando em tempo real: ${e2.slam.varreduras} varreduras em 1,5 s e a grade sai comprimida em ${(m1.rle || '').length} caracteres`);
      for (const c of [{ tipo: 'slam', acao: 'parar' }, { tipo: 'chave', v: 'AUT' }, { tipo: 'iniciar' }]) await pedir(false, 'POST', '/api/comando', c); }

    console.log('Relógio da simulação');
    { const a = await estado(), t0r = Date.now(); await espera(3000); const b = await estado(), real = (Date.now() - t0r) / 1000, ritmo = (b.t - a.t) / real;
      ok(Math.abs(ritmo - 1) < 0.03, `em ${real.toFixed(1)} s de relógio a simulação andou ${(b.t - a.t).toFixed(2)} s (ritmo ${ritmo.toFixed(3)}; antes corria perto de 1,12)`); }

    console.log('Guia');
    const vrjs = fs.readFileSync(path.join(RAIZ, 'public', 'js', 'vr.js'), 'utf8'), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    const nomes = [...vrjs.matchAll(/\{ nome: '([^']+)'/g)].map((m) => m[1]);
    ok(nomes.length >= 6 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão na tabela do guia`);
    ok(!fs.existsSync(path.join(RAIZ, 'data', 'vr-certificado.json')) || fs.statSync(path.join(RAIZ, 'data', 'vr-certificado.json')).mtimeMs < Date.now() - 60000, 'o teste não gravou certificado nem configuração em data/');
  } catch (e) { falhas++; console.log('FALHA  o teste parou: ' + e.message); }
  finally { srv.kill(); }
  console.log(`\n${n} verificações de rede, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
