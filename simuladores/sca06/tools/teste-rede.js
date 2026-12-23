/**
 * TESTE DE REDE da realidade virtual do SCA06: sobe o server.js de verdade (com SIM_SEM_GRAVAR=1, nada é gravado em data/)
 * e confere, por HTTP, HTTPS e WebSocket, a porta do celular, o certificado, o estado ao vivo, a pose do espelho e a
 * LISTA FECHADA de comandos do óculos (teclas da HMI, emergência, STOP, disjuntor e cabo de rede), com a trava da tela do PC.
 * Uso: node tools/teste-rede.js          (não precisa de CLP nem de navegador; feche outro SCA06 aberto neste PC antes)
 */
'use strict';
const { spawn } = require('child_process'), http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const WebSocket = require('ws');
const IP = '127.0.0.1', PT = 3962, PV = 8962, PM = 1562, RAIZ = path.join(__dirname, '..');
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
/** liga um WebSocket e guarda a última mensagem de cada tipo */
function liga(url) { return new Promise((res, rej) => { const ws = new WebSocket(url, { rejectUnauthorized: false }), c = { ws, ult: {}, chaves: new Set() }; ws.on('message', (d) => { try { const m = JSON.parse(d); c.ult[m.t] = m; if (m.t === 'view') Object.keys(m).forEach((k) => c.chaves.add(k)); } catch { /* pedaço */ } }); ws.on('open', () => res(c)); ws.on('error', rej); }); }
const cmd = (d) => pedir(true, 'POST', '/api/vr/comando', d);
(async () => {
  const tinhaData = fs.existsSync(path.join(RAIZ, 'data'));
  const sobe = (env) => spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PT), SIM_IP: IP, SIM_MODBUS: String(PM), SIM_VR_PORT: String(PV), SIM_SEM_GRAVAR: '1', ...env }, stdio: 'ignore' });
  let srv = sobe({});
  try {
    await espera(2200);
    console.log('Tela do simulador');
    const tela = await pedir(false, 'GET', '/');
    ok(tela.status === 200 && /id="btVR"/.test(tela.texto) && /id="vrFundo"/.test(tela.texto) && /id="vrInterage"[^>]*checked/.test(tela.texto) && /vendor\/qrcode-generator\/qrcode\.js/.test(tela.texto), 'a tela abre e traz o botão Realidade virtual, a janela do QR Code, a caixa "O que o óculos pode fazer" (marcada) e o gerador de QR Code do próprio pacote');
    const qr = await pedir(false, 'GET', '/vendor/qrcode-generator/qrcode.js'), tres = await pedir(false, 'GET', '/vendor/three.min.js'), cena3 = await pedir(false, 'GET', '/bench3d.js'), mod = await pedir(false, 'GET', '/tela-vr.js');
    ok(qr.status === 200 && qr.texto.length > 10000 && tres.status === 200 && tres.texto.length > 300000 && cena3.status === 200 && mod.status === 200, 'o gerador de QR Code, o three.js e a cena saem do próprio PC (funciona sem internet)');

    console.log('Realidade virtual');
    const v = (await pedir(false, 'GET', '/api/vr')).j;
    ok(v && v.ok && v.porta === PV && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado');
    const pag = await pedir(true, 'GET', '/vr.html');
    ok(pag.status === 200 && /cenaVR/.test(pag.texto) && /id="stAgir"/.test(pag.texto) && pag.cert && /127\.0\.0\.1/.test(pag.cert.subjectaltname || '') && new Date(pag.cert.valid_to) > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está na validade)');
    const pc = await liga(`ws://${IP}:${PT}/`), cel = await liga(`wss://${IP}:${PV}/?vr=1`); await espera(500);
    const E = () => cel.ult.view.v, P = () => pc.ult.view;
    ok(!!cel.ult.view && Array.isArray(E().hmi.cells) && cel.ult.view.vrInterage === true && !cel.chaves.has('params') && !cel.chaves.has('logs') && !cel.ult.init && (await pedir(false, 'GET', '/api/vr')).j.conectados === 1, 'o celular recebe o estado ao vivo por wss (só o estado: sem parâmetros nem registro) e a janela conta 1 celular');
    ok(!!pc.ult.init && pc.chaves.has('params') && P().vrInterage === true, 'a tela do PC continua recebendo tudo (parâmetros, registro) e mais o estado da trava');
    const pose = { id: 'teste01', p: [-0.43, 0.54, 0.74], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Teste · motor aberto', comando: 'olhar' };
    const antes = JSON.stringify([E().bench, E().hmi.param, E().enabled]);
    const r1 = await pedir(true, 'POST', '/api/vr/pose', pose), r2 = await pedir(true, 'POST', '/api/vr/pose', { id: '!', p: 'x' }); await espera(400);
    ok(r1.status < 300 && pc.ult.v && (pc.ult.v.poses || []).some((x) => x.id === 'teste01' && / · motor aberto$/.test(x.ponto)) && r2.status >= 400 && antes === JSON.stringify([E().bench, E().hmi.param, E().enabled]), 'a pose enviada chega à tela do PC (espelho, com a marca "motor aberto"); pose malformada é recusada; mandar pose não mexe na bancada');
    await pedir(true, 'POST', '/api/vr/pose', { id: 'teste01', fim: true }); await espera(300);
    ok(!(pc.ult.v.poses || []).some((x) => x.id === 'teste01'), 'quem sai some da lista na hora');

    console.log('O que o óculos pode fazer (lista fechada)');
    const p0 = E().hmi.param, t1 = await cmd({ tipo: 'tecla', tecla: 'up' }); await espera(200); const p1 = E().hmi.param;
    const t2 = await cmd({ tipo: 'tecla', tecla: 'prog' }), t3 = await cmd({ tipo: 'tecla', tecla: 'prog' }); await espera(250); const modoEd = E().hmi.mode;
    ok(t1.status === 200 && t1.j.ok && p1 !== p0 && t2.j.ok && t3.j.repetido === true && modoEd !== 'busca', `tecla ▲ da HMI: o parâmetro muda (${p0} → ${p1}); tecla P entra no parâmetro; o segundo P em seguida não conta (um toque por vez)`);
    await espera(2600); const t4 = await cmd({ tipo: 'tecla', tecla: 'reset' }); await espera(1600);
    ok(t4.j.ok && E().hmi.mode === 'busca', 'tecla Reset: o controle reinicia e a HMI volta ao modo busca');
    const s1 = await cmd({ tipo: 'bancada', chave: 'sto', valor: true }); await espera(200); const comSto = E().bench.sto && E().sto; const s2 = await cmd({ tipo: 'bancada', chave: 'sto', valor: false }); await espera(200);
    ok(s1.j.ok && comSto && s2.j.ok && !E().bench.sto, 'emergência pelo óculos: aciona o STO do drive e solta');
    await cmd({ tipo: 'bancada', chave: 'stopButton', valor: true }); await espera(200); const comStop = E().bench.stopButton; await cmd({ tipo: 'bancada', chave: 'stopButton', valor: false });
    await cmd({ tipo: 'bancada', chave: 'power', valor: false }); await espera(200); const semPot = E().bench.power === false; await cmd({ tipo: 'bancada', chave: 'power', valor: true });
    await cmd({ tipo: 'bancada', chave: 'cablePlugged', valor: false }); await espera(300); const semCabo = E().bench.cablePlugged === false && E().link1 === 'off'; await cmd({ tipo: 'bancada', chave: 'cablePlugged', valor: true }); await espera(300);
    ok(comStop && semPot && semCabo && !E().bench.stopButton && E().bench.power && E().bench.cablePlugged, 'botoeira STOP, disjuntor e cabo de rede: acionam e voltam (com o cabo solto, o LED de link apaga)');
    const fora = [{ tipo: 'bancada', chave: 'weight', valor: false }, { tipo: 'bancada', chave: 'accessorySeated', valor: false }, { tipo: 'bancada', chave: 'cams', valor: true }, { tipo: 'bancada', chave: 'sto', valor: 'sim' }, { tipo: 'tecla', tecla: 'fabrica' }, { tipo: 'param', n: 202, v: 6 }, { t: 'param', n: 202, v: 6 }, { tipo: 'scanner', op: 'connect' }, {}, []];
    const rf = []; for (const d of fora) rf.push((await cmd(d)).status);
    const grande = await cmd({ tipo: 'tecla', tecla: 'up', lixo: 'x'.repeat(900) }).catch(() => ({ status: 599 })) /* o servidor corta a ligação */, torto = await cmd('{isto não é json');
    ok(rf.every((s) => s === 403) && grande.status >= 400 && torto.status >= 400 && E().bench.weight === true && E().bench.accessorySeated === true, `fora da lista o servidor recusa: peso, ECO5, cames, parâmetro, mestre (${rf.join(' ')}); corpo grande demais e texto torto também`);
    // pelo WebSocket do celular não se comanda nada (o servidor ignora o que chega por ele)
    cel.ws.send(JSON.stringify({ t: 'bench', key: 'power', value: false })); cel.ws.send(JSON.stringify({ t: 'param', n: 202, v: 6, id: 9 })); cel.ws.send(JSON.stringify({ t: 'hmi', key: 'reset' })); await espera(400);
    ok(E().bench.power === true && E().mode !== 6 && !cel.ult.reply, 'o WebSocket do celular só recebe: pedidos de bancada, parâmetro e tecla mandados por ele são ignorados');

    console.log('Trava da tela do PC (caixa desmarcada) e posição do motor na mesa');
    pc.ws.send(JSON.stringify({ t: 'vr', interage: false })); await espera(300);
    const b1 = await cmd({ tipo: 'tecla', tecla: 'up' }), b2 = await cmd({ tipo: 'bancada', chave: 'sto', valor: true }); await espera(250);
    ok(cel.ult.view.vrInterage === false && P().vrInterage === false && b1.status === 403 && b2.status === 403 && !E().bench.sto, 'com a caixa desmarcada o celular é avisado e todo pedido do óculos é recusado (403)');
    pc.ws.send(JSON.stringify({ t: 'vr', interage: true })); await espera(300); const b3 = await cmd({ tipo: 'tecla', tecla: 'shift' });
    ok(cel.ult.view.vrInterage === true && b3.status === 200, 'marcada de novo, os pedidos voltam a valer');
    pc.ws.send(JSON.stringify({ t: 'rig', q: { x: 0.1, z: 0.05, th: 0.2 } })); await espera(250); const rg = cel.ult.view.rig; pc.ws.send(JSON.stringify({ t: 'rig', q: { x: 'a' } })); await espera(250);
    ok(rg && rg.x === 0.1 && rg.z === 0.05 && rg.th === 0.2 && cel.ult.view.rig === null, 'a posição do motor na mesa, mandada pela tela do PC, chega ao celular (valor torto é descartado)');

    console.log('Página do celular e guia');
    const txt = fs.readFileSync(path.join(RAIZ, 'public', 'vr.js'), 'utf8');
    ok((txt.match(/method:\s*'POST'/g) || []).length === 2 && /fetch\('api\/vr\/pose'/.test(txt) && /fetch\('api\/vr\/comando'/.test(txt) && !/\.send\(/.test(txt), 'a página do celular só tem dois envios: a pose da cabeça e o pedido da lista fechada (pelo WebSocket ela só recebe)');
    ok(!/window\.__/.test(txt) && !/gancho/i.test(txt), 'a página do celular não leva gancho de teste');
    const nomes = [...txt.matchAll(/\{ nome: '([^']+)', pos:/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
    ok(nomes.length === 7 && nomes.every((x) => guia.includes(x)), `os ${nomes.length} pontos de observação do vr.js estão todos na tabela do guia`);
    cel.ws.close(); await espera(500);
    ok((await pedir(false, 'GET', '/api/vr')).j.conectados === 0, 'ao fechar a página do celular, a janela volta a 0 celular');
    pc.ws.close();

    console.log('Realidade virtual desligada (SIM_SEM_VR=1)');
    srv.kill(); await espera(900); srv = sobe({ SIM_SEM_VR: '1' }); await espera(2200);
    const semVr = (await pedir(false, 'GET', '/api/vr')).j, semPorta = await pedir(true, 'GET', '/vr.html').then(() => false, () => true);
    ok(semVr && !semVr.ok && semPorta && (await pedir(false, 'GET', '/')).status === 200, 'com SIM_SEM_VR=1 a porta HTTPS não abre, a tela continua funcionando e a janela explica o motivo');
  } catch (e) { falhas++; console.log('  FALHA erro no teste: ' + (e.stack || e.message)); }
  srv.kill(); await espera(300);
  ok(tinhaData || !fs.existsSync(path.join(RAIZ, 'data')), 'nada foi gravado na pasta do simulador (SIM_SEM_GRAVAR=1)');
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
