'use strict';
/* Teste de rede da Bancada CFW500 (só Node, sem navegador): sobe o server.js de verdade numa porta livre e confere a parte de
 * realidade virtual pelo lado de fora: porta HTTPS com certificado próprio, pareamento PC + óculos (montagem, comandos, quem está
 * na sala) e poses do espelho separadas por bancada. Uso: node tools/teste-rede.js   A última linha deve dizer "0 falha(s)". */
const http = require('http'), https = require('https'), path = require('path'), { spawn } = require('child_process');
const HTTP = 3600 + Math.floor(Math.random() * 300), VR = HTTP + 5000, inseguro = { rejectUnauthorized: false };
let n = 0, falhas = 0; const ok = (c, m, extra) => { n++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}${!c && extra !== undefined ? '  [' + extra + ']' : ''}`); if (!c) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pega = (mod, url, op = {}) => new Promise((res, rej) => mod.get(url, op, (x) => { let b = ''; const cert = x.socket && x.socket.getPeerCertificate ? x.socket.getPeerCertificate() : null; x.on('data', (k) => { b += k; }); x.on('end', () => res({ cod: x.statusCode, corpo: b, cert, tipo: x.headers['content-type'] })); }).on('error', rej));
const posta = (mod, porta, caminho, corpo, op = {}) => new Promise((res, rej) => { const d = typeof corpo === 'string' ? corpo : JSON.stringify(corpo), r = mod.request(Object.assign({ host: '127.0.0.1', port: porta, path: caminho, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, op), (x) => { let b = ''; x.on('data', (k) => { b += k; }); x.on('end', () => res({ cod: x.statusCode, corpo: b })); }); r.on('error', (e) => res({ cod: 0, corpo: String(e.message) })); r.end(d); });
const escuta = (mod, url, op = {}) => new Promise((res, rej) => { let b = ''; const r = mod.get(url, op, (x) => { x.on('data', (k) => { b += k; }); res({ cod: x.statusCode, fecha: () => r.destroy(), eventos: (nome) => [...b.matchAll(new RegExp(`event: ${nome}\\ndata: (.*)\\n`, 'g'))].map((m) => JSON.parse(m[1])) }); }); r.on('error', rej); });
const ult = (l) => l[l.length - 1];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { SIM_HTTP_PORT: String(HTTP), HUB: '1', SIM_SEM_GRAVAR: '1', SIM_VR_PORT: '', SIM_SEM_VR: '' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  try {
    for (let i = 0; i < 40 && !/pronta: http/.test(log); i++) await espera(100);
    await espera(300);
    const A = `http://127.0.0.1:${HTTP}`, S = `https://127.0.0.1:${VR}`, sala = 'abc234xy', outra = 'zzz999ww';

    console.log('\nPorta HTTPS, certificado e arquivos da tela');
    const inf = JSON.parse((await pega(http, A + '/api/vr')).corpo);
    ok(inf.ok && inf.porta === VR && inf.portaTela === HTTP && Array.isArray(inf.ips) && inf.conectados === 0, `/api/vr: realidade virtual na porta da tela + 5000 (${VR}), ninguém ligado`, JSON.stringify(inf));
    const pg = await pega(https, S + '/vr.html', inseguro);
    ok(pg.cod === 200 && /realidade virtual/.test(pg.corpo) && /IP Address:127\.0\.0\.1/.test(pg.cert.subjectaltname || '') && new Date(pg.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1, dentro da validade)');
    const arqs = await Promise.all(['/js/vr.js', '/js/vr-eco.js', '/js/tela-vr.js', '/js/exibir.js', '/css/vr.css', '/vendor/qrcode-generator/qrcode.js', '/js/cena.js', '/core/bancada.js'].map((a) => pega(https, S + a, inseguro)));
    ok(arqs.every((a) => a.cod === 200 && a.corpo.length > 500), 'os arquivos da página do celular e da tela do PC são entregues pelas duas portas');
    const tela = await pega(http, A + '/'), fora = await pega(http, A + '/../server.js'), fora2 = await pega(http, A + '/%2e%2e/src/vr-par.js');
    ok(tela.cod === 200 && /btVR/.test(tela.corpo) && fora.cod === 404 && fora2.cod === 404, 'a tela do PC continua em HTTP e nada fora de public/ é entregue');

    console.log('\nPareamento: a tela do PC e o celular na mesma bancada');
    const pc = await escuta(http, `${A}/api/vr/par/eventos?s=${sala}&lado=pc&id=pcteste1`); await espera(150);
    const pub = { sig: 'm1', para: '', b: { v: 2, comps: [{ id: 'X1', tipo: 'rede' }], fios: [] }, vivo: {} };
    const p1 = await posta(http, HTTP, `/api/vr/par/estado?s=${sala}&id=pcteste1&lado=pc`, pub);
    const cel = await escuta(https, `${S}/api/vr/par/eventos?s=${sala}&lado=vr&id=${sala}cel001&vr=1`, inseguro); await espera(200);
    ok(p1.cod === 200 && cel.eventos('b').length === 1 && cel.eventos('b')[0].sig === 'm1', 'o celular que entra recebe na hora a última montagem publicada pelo PC');
    const nPc = ult(pc.eventos('n'));
    ok(nPc && nPc.vr === 1 && nPc.pc === 1 && nPc.entrou === sala + 'cel001', 'a tela do PC é avisada de que um óculos entrou (para publicar a montagem de agora)', JSON.stringify(nPc));
    ok(JSON.parse((await pega(http, A + '/api/vr')).corpo).conectados === 1, 'a janela do QR Code conta 1 celular ligado');
    await posta(http, HTTP, `/api/vr/par/estado?s=${sala}&id=pcteste1&lado=pc`, Object.assign({}, pub, { sig: 'm2', para: sala + 'cel001' })); await espera(150);
    ok(cel.eventos('b').length === 2 && ult(cel.eventos('b')).sig === 'm2', 'montagem nova publicada pelo PC chega ao celular já ligado');

    console.log('\nComandos nos dois sentidos');
    const pc2 = await escuta(http, `${A}/api/vr/par/eventos?s=${outra}&lado=pc&id=pcteste2`); await espera(100);
    const c1 = await posta(https, VR, `/api/vr/par/cmd?s=${sala}&id=${sala}cel001&lado=vr`, { c: [{ a: ['S1', { ap: true }] }, { k: ['i', true] }] }, inseguro); await espera(150);
    const rc = pc.eventos('c');
    ok(c1.cod === 200 && rc.length === 1 && rc[0].lado === 'vr' && rc[0].de === sala + 'cel001' && rc[0].c.length === 2 && rc[0].c[0].a[0] === 'S1' && rc[0].c[1].k[0] === 'i', 'o que o óculos aciona chega à tela do PC, na ordem');
    ok(cel.eventos('c').length === 0 && pc2.eventos('c').length === 0, 'quem mandou não recebe de volta, e a bancada de outra aba não recebe nada');
    const c2 = await posta(http, HTTP, `/api/vr/par/cmd?s=${sala}&id=pcteste1&lado=pc`, { c: [{ a: ['K1', { on: true }] }] }); await espera(150);
    ok(c2.cod === 200 && cel.eventos('c').length === 1 && cel.eventos('c')[0].lado === 'pc' && cel.eventos('c')[0].c[0].a[0] === 'K1', 'o que se opera na tela do PC chega ao óculos');
    const r1 = await posta(http, HTTP, '/api/vr/par/cmd?s=x&id=pcteste1&lado=pc', { c: [] }), r2 = await posta(http, HTTP, `/api/vr/par/cmd?s=naoexiste99&id=pcteste1&lado=pc`, { c: [] }), r3 = await posta(http, HTTP, `/api/vr/par/cmd?s=${sala}&id=pcteste1&lado=pc`, 'isto não é JSON'), r4 = await posta(http, HTTP, `/api/vr/par/cmd?s=${sala}&id=pcteste1&lado=pc`, { c: 'x' });
    ok(r1.cod === 400 && r2.cod === 404 && r3.cod === 400 && r4.cod === 400, 'código de bancada inválido, bancada inexistente e corpo malformado são recusados', [r1.cod, r2.cod, r3.cod, r4.cod].join());

    console.log('\nEspelho do óculos: as poses de cada bancada');
    const pose = { id: sala + 'cel001', p: [0, 1.65, 1.6], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'De frente para a bancada', comando: 'olhar' };
    const q1 = await posta(https, VR, '/api/vr/pose', pose, inseguro), q2 = await posta(https, VR, '/api/vr/pose', { id: '!!', p: [0, 0, 0], q: [0, 0, 0, 1] }, inseguro); await espera(350);
    const v1 = ult(pc.eventos('v')), v2 = ult(pc2.eventos('v'));
    ok(q1.cod === 200 && q2.cod === 400 && v1.length === 1 && v1[0].id === pose.id && v1[0].p[1] === 1.65 && v1[0].ponto === pose.ponto, 'a pose da cabeça chega à tela do PC da mesma bancada; pose malformada é recusada', JSON.stringify(v1));
    ok(Array.isArray(v2) && v2.length === 0, 'a tela de outra bancada não vê esse óculos');
    await posta(https, VR, '/api/vr/pose', { id: pose.id, fim: true }, inseguro); await espera(350);
    ok(ult(pc.eventos('v')).length === 0, 'quem sai some do espelho na hora');
    cel.fecha(); await espera(250); const nFim = ult(pc.eventos('n'));
    ok(nFim.vr === 0 && nFim.saiu === sala + 'cel001' && JSON.parse((await pega(http, A + '/api/vr')).corpo).conectados === 0, 'o celular fechou a página: a tela do PC é avisada e a contagem volta a zero', JSON.stringify(nFim));
    pc.fecha(); pc2.fecha();
  } catch (e) { falhas++; console.log('FALHA  o teste parou: ' + e.stack); }
  finally { srv.kill(); await espera(400); }
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
