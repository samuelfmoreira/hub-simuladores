'use strict';
// Teste do simulador pela rede: sobe o server.js de verdade (sem gravar nada em data/) e confere a tela, a API e a realidade virtual.
const http = require('http'), https = require('https'), path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { X509Certificate } = require('crypto');
const PORTA = Number(process.argv[2]) || 3990, PVR = PORTA + 5000, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0; const ok = (c, m, x) => { n++; if (!c) falhas++; console.log(`${c ? '  ok  ' : 'FALHA '} ${m}${!c && x != null ? '  → ' + x : ''}`); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const pede = (url, corpo) => new Promise((res, rej) => { const m = url.startsWith('https') ? https : http; let cert = null;
  const r = m.request(url, { method: corpo ? 'POST' : 'GET', rejectUnauthorized: false, headers: corpo ? { 'Content-Type': 'application/json' } : {} }, (q) => { if (m === https) cert = q.socket.getPeerCertificate(); const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { const t = Buffer.concat(b); let j = null; try { j = JSON.parse(t.toString()); } catch (e) { /* não é JSON */ } res({ cod: q.statusCode, tipo: q.headers['content-type'], txt: t.toString(), tam: t.length, j, cert }); }); });
  r.on('error', rej); r.end(corpo ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined); });
const corrente = (url) => new Promise((res, rej) => { const m = url.startsWith('https') ? https : http, c = { quadros: 0, poses: null, r: null };
  const q = m.get(url, { rejectUnauthorized: false }, (s) => { let b = ''; s.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const e = b.slice(0, i); b = b.slice(i + 2); const dado = e.split('\n').find((l) => l.startsWith('data: ')); if (!dado) continue; const j = JSON.parse(dado.slice(6)); if (e.startsWith('event: v')) c.poses = j; else { c.quadros++; c.r = j.r; } } }); s.on('error', () => {}); res(c); }); q.on('error', rej); c.fecha = () => q.destroy(); });

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PORTA), SIM_IP: '127.0.0.1', HUB: '1', SIM_SEM_GRAVAR: '1' }, stdio: 'ignore' });
  const H = `http://127.0.0.1:${PORTA}`, S = `https://127.0.0.1:${PVR}`;
  try {
    let pronto = false; for (let i = 0; i < 40 && !pronto; i++) { await dorme(150); pronto = await pede(H + '/api/vr').then((r) => r.j && r.j.ok, () => false); }
    ok(pronto, 'o simulador sobe com a tela e a realidade virtual');
    for (const [u, t] of [['/', 'text/html'], ['/js/cena.js', 'text/javascript'], ['/js/fabrica.js', 'text/javascript'], ['/modelos/motor-inducao-gaiola.glb', 'model/gltf-binary'], ['/vendor/qrcode-generator/qrcode.js', 'text/javascript'], ['/icone.svg', 'image/svg+xml'], ['/GUIA.md', 'text/markdown']]) { const r = await pede(H + u); ok(r.cod === 200 && r.tipo.startsWith(t) && r.tam > 200, `${u} é entregue`, r.cod + ' ' + r.tipo); }
    ok((await pede(H + '/../server.js')).cod !== 200 && (await pede(H + '/%2e%2e/server.js')).cod !== 200, 'não entrega arquivo de fora da pasta pública');
    // ---- realidade virtual
    const v = (await pede(H + '/api/vr')).j; ok(v.porta === PVR && v.conectados === 0 && v.emVR === 0 && Array.isArray(v.ips), 'realidade virtual: /api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado', JSON.stringify(v));
    const pg = await pede(S + '/vr.html'), x = new X509Certificate(pg.cert.raw); ok(pg.cod === 200 && /Entrar com o óculos/.test(pg.txt) && x.checkIP('127.0.0.1') && v.ips.every((i) => x.checkIP(i.ip)) && new Date(x.validTo) > new Date(), 'vr.html sai por HTTPS, com certificado próprio que vale para os endereços do PC');
    await pede(H + '/api/cmd', { t: 'rede', v: true }); await pede(H + '/api/cmd', { t: 'mA', v: 12 }); await dorme(3500);
    const pc = await corrente(H + '/api/eventos'), cel = await corrente(S + '/api/eventos?vr=1'); await dorme(1200);
    const com1 = (await pede(H + '/api/vr')).j.conectados; ok(cel.quadros > 10 && Math.abs(cel.r.pos - 50) < 1 && com1 === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular', `${cel.quadros} quadros, ${com1} ligado`);
    const foto = async () => { const r = (await pede(H + '/api/estado')).j.r; return JSON.stringify([r.lig, r.redeAberta, r.regAjuste, r.chave, r.mA, r.zero, r.span, r.trava, r.am, r.tampa, r.pino, r.trim, r.bomba, r.feitas, r.falhas, r.pos.toFixed(1)]); };
    const antes = await foto(), pose = { id: 'teste123', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 70, modo: 'vr', ponto: 'Visão geral · corte aberto', comando: 'olhar', t: 'rede', v: false, cmd: { t: 'mA', v: 20 } };
    const env = await pede(S + '/api/vr/pose', pose); await dorme(200); ok(env.cod === 200 && pc.poses && pc.poses.length === 1 && pc.poses[0].ponto === 'Visão geral · corte aberto' && !('cmd' in pc.poses[0]), 'a pose do óculos chega à tela do PC, só com os campos conhecidos');
    ok((await pede(S + '/api/vr/pose', { id: 'x', p: [1] })).cod === 400 && (await pede(S + '/api/vr/pose', '{quebrado')).cod === 400, 'pose malformada é recusada');
    for (let i = 0; i < 20; i++) await pede(S + '/api/vr/pose', { ...pose, p: [i / 10, 1.65, 2] }); await dorme(300); ok((await foto()) === antes, 'mandar poses não mexe em nada: ar, sinal, bomba, ajustes e ligações iguais');
    await pede(S + '/api/vr/pose', { id: 'teste123', fim: true }); await dorme(200); ok(pc.poses.length === 0, 'quem sai some da lista na hora');
    cel.fecha(); await dorme(300); ok((await pede(H + '/api/vr')).j.conectados === 0, 'o celular fecha a página: a contagem volta a 0'); pc.fecha();
    // ---- o vr.js só tem um envio; o guia lista os mesmos pontos
    const js = fs.readFileSync(path.join(RAIZ, 'public/js/vr.js'), 'utf8'); ok((js.match(/method:\s*'POST'/g) || []).length === 1 && !/api\/(cmd|rede|demo|restaurar)/.test(js), 'a página do celular tem um único envio: a pose da cabeça');
    const guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8'), nomes = [...js.match(/const PONTOS = \[([\s\S]*?)\n\];/)[1].matchAll(/nome: '([^']+)'/g)].map((m) => m[1]); ok(nomes.length === 7 && nomes.every((m) => guia.includes(m)), 'o guia lista os 7 pontos de observação que o óculos tem', nomes.filter((m) => !guia.includes(m)).join());
    const f = JSON.parse(fs.readFileSync(path.join(RAIZ, 'simulador.json'), 'utf8')), pk = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')); ok(f.versao === pk.version && f.rede.portas.some((p) => p.porta === f.web.porta + 5000), 'ficha: mesma versão do pacote e a porta da realidade virtual declarada');
  } catch (e) { falhas++; console.log('FALHA  ' + e.message); } finally { srv.kill(); }
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
