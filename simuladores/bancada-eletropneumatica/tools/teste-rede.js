'use strict';
/**
 * Teste de rede da realidade virtual (só Node, sem navegador): sobe o server.js de verdade e conversa com ele como
 * a tela do PC (que publica o kit e o retrato e executa os comandos do óculos) e como o celular (por HTTPS).
 *
 * Uso:  node tools/teste-rede.js            (portas 3451 e 8451; outra: SIM_HTTP_PORT=...)
 * Termina em "N verificações, 0 falha(s)". Não grava nada em data/ (SIM_SEM_GRAVAR=1).
 */
const http = require('http'), https = require('https'), path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const raiz = path.join(__dirname, '..'), { Nucleo } = require(path.join(raiz, 'src', 'nucleo.js'));
const PORTA = Number(process.env.SIM_HTTP_PORT) || 3451, VR = PORTA + 5000, inseguro = { rejectUnauthorized: false };
let n = 0, falhas = 0; const ok = (c, m) => { n++; console.log(`${c ? '  ok ' : 'FALHA'}  ${m}`); if (!c) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pega = (mod, url, op = {}) => new Promise((res, rej) => mod.get(url, op, (x) => { const cert = x.socket && x.socket.getPeerCertificate ? x.socket.getPeerCertificate() : null; let b = ''; x.setEncoding('utf8'); x.on('data', (k) => { b += k; }); x.on('end', () => res({ cod: x.statusCode, txt: b, cert, json() { try { return JSON.parse(b); } catch (_) { return null; } } })); }).on('error', rej));
const posta = (mod, porta, caminho, corpo, op = {}) => new Promise((res, rej) => { const d = typeof corpo === 'string' ? corpo : JSON.stringify(corpo), r = mod.request(Object.assign({ host: '127.0.0.1', port: porta, path: caminho, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, op), (x) => { let b = ''; x.setEncoding('utf8'); x.on('data', (k) => { b += k; }); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (_) { /* não é JSON */ } res({ cod: x.statusCode, json: j }); }); }); r.on('error', (e) => res({ cod: 0, erro: e.message })); r.end(d); });
/** assina uma corrente de eventos (SSE) e junta o que chega: eventos('c') devolve a lista de dados do evento "c" */
const escuta = (mod, url, op = {}) => new Promise((res, rej) => { let b = ''; const r = mod.get(url, op, (x) => { x.setEncoding('utf8'); x.on('data', (k) => { b += k; }); res({ cod: x.statusCode, fecha: () => r.destroy(), limpa: () => { b = ''; }, eventos: (nome) => b.split('\n\n').filter((q) => q.includes(`event: ${nome}\n`)).map((q) => { try { return JSON.parse(q.split('data: ')[1]); } catch (_) { return null; } }) }); }); r.on('error', rej); });
const cmd = (d) => posta(https, VR, '/api/vr/comando', d, inseguro);

(async () => {
  const srv = spawn('node', [path.join(raiz, 'server.js')], { env: Object.assign({}, process.env, { SIM_HTTP_PORT: String(PORTA), SIM_VR_PORT: '', SIM_SEM_GRAVAR: '1', HUB: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  // a "tela do PC" deste teste: um núcleo de verdade, com a montagem "Processo completo"
  const nucleo = new Nucleo({ salvos: {}, aoGravar() {}, log() {} }); nucleo.comando({ cmd: 'gabarito', id: 'processo' }); for (let i = 0; i < 200; i++) nucleo.passo(0.002);
  const retrato = (extra = {}) => Object.assign(JSON.parse(JSON.stringify(nucleo.retrato())), { vrInterage: true }, extra);
  try {
    for (let i = 0; i < 40 && !/realidade virtual pronta/.test(log); i++) await espera(150);
    console.log('\nPorta HTTPS, certificado e páginas');
    let v = (await pega(http, `http://127.0.0.1:${PORTA}/api/vr`)).json();
    ok(v && v.ok && v.porta === VR && v.portaTela === PORTA && Array.isArray(v.ips) && v.conectados === 0 && v.emVR === 0, `/api/vr informa a porta HTTPS ${VR}, os endereços do PC e nenhum celular ligado`);
    let pg = await pega(https, `https://127.0.0.1:${VR}/vr.html`, inseguro); const ate = pg.cert && new Date(pg.cert.valid_to), alt = (pg.cert && pg.cert.subjectaltname) || '';
    ok(pg.cod === 200 && /realidade virtual/.test(pg.txt) && /id="cenaVR"/.test(pg.txt) && /127\.0\.0\.1/.test(alt) && ate > new Date(), 'vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e está dentro da validade)');
    const tela = await pega(http, `http://127.0.0.1:${PORTA}/`), telaS = await pega(https, `https://127.0.0.1:${VR}/`, inseguro);
    ok(tela.cod === 200 && /id="vrFundo"/.test(tela.txt) && /id="vrInterage"/.test(tela.txt) && telaS.cod === 200 && telaS.txt.length === tela.txt.length, 'a tela do simulador continua saindo pela porta de sempre (e também pela HTTPS), com a janela da realidade virtual');
    ok(!/window\.__ep\b/.test(tela.txt) && (pg.txt.match(/method:\s*["']POST["']/g) || []).length === 3 && /api\/vr\/pose/.test(pg.txt) && /api\/vr\/comando/.test(pg.txt) && /api\/vr\/acao/.test(pg.txt) && !/api\/vr\/(estado|fixos|trava)["'`][^)]*POST/.test(pg.txt),
      'a página do celular só manda três coisas (a pose, api/vr/comando e api/vr/acao, que é o aperto na mesa de comandos); a tela entregue não tem gancho de teste');

    console.log('\nSem a tela do PC aberta, o celular espera');
    ok((await pega(https, `https://127.0.0.1:${VR}/api/vr/fixos`, inseguro)).cod === 503, 'sem a tela do simulador aberta, o kit de peças ainda não existe (503): a página do celular fica esperando');
    let r = await cmd({ cmd: 'botao', id: 'S1', v: true }); ok(r.cod === 503 && r.json && !r.json.ok, 'comando do óculos sem a tela do PC aberta é recusado (503)');

    console.log('\nA tela do PC publica o kit e o retrato; o celular recebe ao vivo');
    const pc = await escuta(http, `http://127.0.0.1:${PORTA}/api/vr/tela`); await espera(150);
    r = await posta(http, PORTA, '/api/vr/fixos', nucleo.fixos()); const kit = (await pega(https, `https://127.0.0.1:${VR}/api/vr/fixos`, inseguro)).json();
    ok(r.cod === 200 && kit && kit.kitRev === nucleo.fixos().kitRev && kit.pn.length === nucleo.fixos().pn.length && (await posta(http, PORTA, '/api/vr/fixos', { nada: 1 })).cod === 400, 'o kit guardado pela tela do PC chega inteiro ao celular; kit malformado é recusado');
    const cel = await escuta(https, `https://127.0.0.1:${VR}/api/vr/eventos?vr=1`, inseguro); await espera(200);
    r = await posta(http, PORTA, '/api/vr/estado?tela=tela01', retrato()); await espera(200); v = (await pega(http, `http://127.0.0.1:${PORTA}/api/vr`)).json();
    const e1 = cel.eventos('e').pop();
    ok(r.cod === 200 && e1 && e1.rev === nucleo.retrato().rev && e1.vrInterage === true && e1.montados.includes('BOT') && v.conectados === 1 && (pc.eventos('n').pop() || {}).celulares === 1, 'o retrato publicado chega ao celular por HTTPS (evento "e"); a janela e a tela do PC contam 1 celular');
    const tarde = await escuta(https, `https://127.0.0.1:${VR}/api/vr/eventos?vr=1`, inseguro); await espera(200);
    ok((tarde.eventos('e').pop() || {}).rev === e1.rev, 'celular que entra depois recebe na hora o último retrato'); tarde.fecha(); await espera(200);
    r = await posta(http, PORTA, '/api/vr/estado?tela=tela02', retrato());
    ok(r.cod === 409 && (await posta(http, PORTA, '/api/vr/estado?tela=tela01', retrato())).cod === 200, 'duas janelas do simulador abertas: só a primeira publica (a segunda recebe 409 e avisa)');

    console.log('\nEspelho do óculos');
    const pose = { id: 'oculos01', p: [0, 1.65, 2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'De frente para a bancada', comando: 'olhar' };
    pc.limpa(); r = await posta(https, VR, '/api/vr/pose', pose, inseguro); await espera(250); const pv = pc.eventos('v').pop() || [];
    ok(r.cod === 200 && pv.length === 1 && pv[0].id === 'oculos01' && pv[0].ponto === pose.ponto && (await posta(https, VR, '/api/vr/pose', { id: 'x', p: [1] }, inseguro)).cod === 400, 'a pose enviada chega à tela do PC no evento "v"; pose malformada é recusada');
    ok(pc.eventos('c').length === 0 && nucleo.retrato().rev === e1.rev, 'mandar pose não comanda nada: nenhum comando chega à tela do PC');
    pc.limpa(); await posta(https, VR, '/api/vr/pose', { id: 'oculos01', fim: true }, inseguro); await espera(250);
    ok((pc.eventos('v').pop() || [1]).length === 0, 'quem sai some da lista na hora');

    console.log('\nComandos do óculos: lista fechada');
    // a tela do PC deste teste executa no núcleo o que o servidor repassa, como faz o app.js
    const executa = () => { for (const c of pc.eventos('c')) if (c) nucleo.comando(c); pc.limpa(); };
    pc.limpa(); r = await cmd({ cmd: 'botao', id: 'S1', v: true }); await espera(120); let cs = pc.eventos('c'); executa();
    ok(r.cod === 200 && cs.length === 1 && cs[0].cmd === 'botao' && cs[0].id === 'S1' && cs[0].v === true && nucleo.retrato().el.acion.S1 === true, 'botão S1: aceito, repassado à tela do PC e apertado no núcleo');
    for (let i = 0; i < 4; i++) { await espera(250); await cmd({ cmd: 'botao', id: 'S1', v: true }); } cs = pc.eventos('c');
    ok(cs.length === 0, 'enquanto o celular renova (a pessoa continua olhando), o botão continua apertado e nada é repetido à tela');
    await espera(600); const ainda = pc.eventos('c').length === 0; await espera(700); cs = pc.eventos('c'); executa();
    ok(ainda && cs.length === 1 && cs[0].v === false && nucleo.retrato().el.acion.S1 === false, 'parou de renovar (o celular perdeu o Wi-Fi, por exemplo): o servidor solta o botão sozinho 1 s depois da última renovação');
    pc.limpa(); const t0 = Date.now(); await cmd({ cmd: 'botao', id: 'S2', v: true }); await cmd({ cmd: 'botao', id: 'S2', v: false }); let solto = 0; for (let i = 0; i < 20 && !solto; i++) { await espera(50); if (pc.eventos('c').some((c) => c.id === 'S2' && c.v === false)) solto = Date.now() - t0; } executa();
    ok(solto >= 350 && solto < 800, `soltar logo depois de apertar ainda dá um toque de pelo menos 0,4 s (deu ${solto} ms): o CLP e o selo enxergam`);
    pc.limpa(); r = await cmd({ cmd: 'chave', id: 'S3', v: true }); await espera(120); executa(); const s3 = nucleo.retrato().el.acion.S3; await cmd({ cmd: 'chave', id: 'S0', v: true }); await espera(120); executa();
    ok(r.cod === 200 && s3 === true && nucleo.retrato().el.acion.S0 === true, 'chave S3 e emergência S0: aceitas e trocadas no núcleo (ficam na posição, não soltam sozinhas)');
    await cmd({ cmd: 'chave', id: 'S0', v: false }); await cmd({ cmd: 'chave', id: 'S3', v: false }); await espera(120); executa();
    pc.limpa(); r = await cmd({ cmd: 'manual', id: '1V1', lado: '14', v: true }); const r12 = await cmd({ cmd: 'manual', id: '1V1', lado: '12', v: true }), r2 = await cmd({ cmd: 'manual', id: '2V1', lado: '12', v: true }); await espera(120); cs = pc.eventos('c'); executa();
    ok(r.cod === 200 && r12.cod === 403 && r2.cod === 200 && cs.length === 2 && nucleo.retrato().pn.manual['1V1:14'] === true && nucleo.retrato().pn.manual['2V1:12'] === true, 'acionamento manual: 1V1 (lado 14) e 2V1 (lado 12) aceitos; lado 12 numa válvula de um solenoide só é recusado');
    await espera(1300); executa();
    const fora = [{ cmd: 'fonte', v: false }, { cmd: 'compressor', v: false }, { cmd: 'registro', v: false }, { cmd: 'gabarito', id: 'direto' }, { cmd: 'limpar' }, { cmd: 'montar', tipo: 'botao_v' }, { cmd: 'retirar', id: 'BOT' }, { cmd: 'tubo', a: '0D:1', b: '1V1:1' }, { cmd: 'restaurar', g: {} },
      { cmd: 'botao', id: 'XX', v: true }, { cmd: 'botao', id: '1S1', v: true }, { cmd: 'botao', id: 'S3', v: true }, { cmd: 'chave', id: 'S1', v: true }, { cmd: 'botao', id: 'S1' }, { cmd: 'botao', id: 'S1', v: 'sim' }, { cmd: 'manual', id: '4V1', lado: '14', v: true }, { cmd: 'botao', id: '../S1', v: true }];
    pc.limpa(); const antes = JSON.stringify(nucleo.paraGravar()); let recusados = 0; for (const d of fora) { const q = await cmd(d); if (q.cod === 403 && q.json && q.json.ok === false) recusados++; } await espera(150);
    ok(recusados === fora.length && pc.eventos('c').length === 0 && JSON.stringify(nucleo.paraGravar()) === antes, `fora da lista (${fora.length} tentativas: fonte, compressor, ar, montagens, tubos, peça que não está na bancada, tipo errado, valor malformado): tudo recusado com 403, nada chega à tela`);
    const grande = await cmd(JSON.stringify({ cmd: 'botao', id: 'S1', v: true, lixo: 'x'.repeat(2000) })), torto = await cmd('{isto não é json');
    ok(grande.cod !== 200 && torto.cod === 400, 'pedido grande demais ou que não é JSON é recusado');

    console.log('\nA trava da tela do PC');
    pc.limpa(); await cmd({ cmd: 'botao', id: 'S1', v: true }); await espera(80); r = await posta(http, PORTA, '/api/vr/trava', { interage: false }); await espera(120); cs = pc.eventos('c'); executa();
    ok(r.cod === 200 && r.json.interage === false && cs.length === 2 && cs[1].v === false && nucleo.retrato().el.acion.S1 === false, 'caixa desmarcada com um botão apertado pelo óculos: o botão é solto na hora');
    let neg = 0; for (const d of [{ cmd: 'botao', id: 'S1', v: true }, { cmd: 'chave', id: 'S3', v: true }, { cmd: 'manual', id: '1V1', lado: '14', v: true }]) { const q = await cmd(d); if (q.cod === 403) neg++; } await espera(120);
    ok(neg === 3 && pc.eventos('c').length === 0, 'com a caixa desmarcada, TUDO responde 403 e nada chega à tela: o óculos só observa');
    await posta(http, PORTA, '/api/vr/trava', { interage: true }); r = await cmd({ cmd: 'chave', id: 'S3', v: true }); await espera(120); executa();
    ok(r.cod === 200 && nucleo.retrato().el.acion.S3 === true, 'caixa marcada de novo: volta a valer'); await cmd({ cmd: 'chave', id: 'S3', v: false }); await espera(100); executa();

    console.log('\nQuem sai');
    cel.fecha(); await espera(250); v = (await pega(http, `http://127.0.0.1:${PORTA}/api/vr`)).json();
    ok(v.conectados === 0 && (pc.eventos('n').pop() || {}).celulares === 0, 'celular que fecha a página deixa de contar (a tela do PC para de publicar)');
    pc.fecha(); await espera(250); r = await cmd({ cmd: 'botao', id: 'S1', v: true });
    ok(r.cod === 503, 'tela do PC fechada: o comando do óculos é recusado (não há quem execute)');

    console.log('\nGuia');
    const guia = fs.existsSync(path.join(raiz, 'GUIA.md')) ? fs.readFileSync(path.join(raiz, 'GUIA.md'), 'utf8') : '', vrjs = fs.readFileSync(path.join(raiz, 'public', 'js', 'vr.js'), 'utf8');
    const pontos = [...vrjs.slice(vrjs.indexOf('const PONTOS = ['), vrjs.indexOf('];', vrjs.indexOf('const PONTOS = ['))).matchAll(/nome: '([^']+)'/g)].map((m) => m[1]);
    ok(pontos.length >= 5 && pontos.every((p) => guia.includes(p)), `os ${pontos.length} pontos de observação do vr.js estão no guia, com o mesmo nome`);
  } catch (e) { ok(false, 'o teste quebrou: ' + (e && e.stack || e)); }
  srv.kill(); await espera(300);
  if (falhas) console.log('\n--- mensagens do simulador ---\n' + log);
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
