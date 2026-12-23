'use strict';
/**
 * Teste de rede da realidade virtual do TBEN-L-SIM (Node puro + ws): sobe o servidor de verdade numa porta de teste e confere
 *   1-6  as seis verificações da skill (porta HTTPS, certificado, celular contado, pose no espelho, pose não mexe na célula, quem sai some)
 *   7-14 o canal de comandos do óculos: lista fechada, impulso solto pelo servidor, trava pela tela do PC, pedido grande ou errado recusado
 *   15   todos os pontos de observação do vr.js estão na tabela do GUIA.md
 * Uso: node tools/teste-rede-vr.js      (não grava nada em data/: SIM_SEM_GRAVAR=1)
 */
const { spawn } = require('child_process');
const http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const WebSocket = require('ws');

const PORTA = 8191, PORTA_VR = PORTA + 5000, RAIZ = path.resolve(__dirname, '..');
let ok = 0, falhas = 0;
const conf = (cond, txt, extra = '') => { if (cond) { ok++; console.log('OK    ' + txt + (extra ? '  ' + extra : '')); } else { falhas++; console.log('FALHA ' + txt + (extra ? '  ' + extra : '')); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pedir(metodo, url, corpo, seguro) {
  return new Promise((res) => {
    const u = new URL(url), mod = seguro ? https : http;
    const r = mod.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: metodo, rejectUnauthorized: false, headers: corpo ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corpo) } : {} }, (rs) => {
      const cert = rs.socket && rs.socket.getPeerCertificate ? rs.socket.getPeerCertificate() : null;   // no começo da resposta: no fim o soquete pode já ser null
      let d = ''; rs.on('data', (c) => { d += c; }); rs.on('end', () => res({ cod: rs.statusCode, corpo: d, cert, tipo: rs.headers['content-type'] }));
    });
    r.on('error', (e) => res({ cod: 0, corpo: String(e.message) })); if (corpo) r.write(corpo); r.end();
  });
}
const json = (r) => { try { return JSON.parse(r.corpo); } catch (_) { return {}; } };
function conecta(url, opts) {
  return new Promise((res, rej) => { const ws = new WebSocket(url, Object.assign({ rejectUnauthorized: false }, opts)); ws.ultimo = null; ws.poses = null;
    ws.on('message', (m) => { const d = JSON.parse(m); if (d.type === 'state') ws.ultimo = d; if (d.type === 'v') ws.poses = d.poses; });
    ws.on('open', () => res(ws)); ws.on('error', rej); });
}
const cmd = (d) => pedir('POST', `http://127.0.0.1:${PORTA}/api/vr/comando`, JSON.stringify(d));

(async () => {
  const srv = spawn(process.execPath, ['src/server.js', '--sem-profinet'], { cwd: RAIZ, env: Object.assign({}, process.env, { PORT: PORTA, SIM_SEM_GRAVAR: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  try {
    for (let i = 0; i < 50 && !/pronto em/.test(log); i++) await espera(100);
    await espera(400);
    // 1. /api/vr
    const v = json(await pedir('GET', `http://127.0.0.1:${PORTA}/api/vr`));
    conf(v.ok === true && v.porta === PORTA_VR && v.portaTela === PORTA && Array.isArray(v.ips) && v.conectados === 0, '/api/vr informa a porta HTTPS (tela + 5000), os endereços do PC e nenhum celular', `porta ${v.porta}, ${(v.ips || []).length} endereço(s)`);
    // 2. vr.html por HTTPS com o certificado próprio
    const h = await pedir('GET', `https://127.0.0.1:${PORTA_VR}/vr.html`, null, true);
    const san = (h.cert && h.cert.subjectaltname) || '', agora = Date.now();
    conf(h.cod === 200 && /<main id="preparo">/.test(h.corpo) && /IP Address:127\.0\.0\.1/.test(san) && h.cert && new Date(h.cert.valid_to) > agora && new Date(h.cert.valid_from) <= agora + 60000, 'vr.html sai por HTTPS com o certificado próprio (127.0.0.1 no SAN, dentro da validade)', san.slice(0, 60));
    const m = await pedir('GET', `https://127.0.0.1:${PORTA_VR}/modelos/motor-inducao.bin`, null, true);
    conf(m.cod === 200 && m.corpo.length > 100000, 'o modelo do motor também sai pela porta HTTPS', `${m.corpo.length} bytes`);
    // 3. o celular recebe o estado ao vivo por wss e é contado
    const pc = await conecta(`ws://127.0.0.1:${PORTA}/`);
    const cel = await conecta(`wss://127.0.0.1:${PORTA_VR}/?vr=1`);
    await espera(300);
    const v3 = json(await pedir('GET', `http://127.0.0.1:${PORTA}/api/vr`));
    conf(!!cel.ultimo && Array.isArray(cel.ultimo.world.boxes) && cel.ultimo.vrInterage === true && v3.conectados === 1, 'o celular recebe o estado ao vivo por wss:// e a janela conta 1 celular', `conectados=${v3.conectados}`);
    // 4. pose chega ao PC no evento "v"; pose malformada é recusada
    const antes = JSON.stringify({ mode: pc.ultimo.mode, estop: pc.ultimo.estop, feed: pc.ultimo.feed, pb: pc.ultimo.pb, disc: pc.ultimo.ports.map((p) => p.disc), plc: pc.ultimo.plc && pc.ultimo.plc.state });
    const pose = { id: 'teste01', p: [-2.3, 1.55, -0.78], q: [0, 0.7071, 0, 0.7071], fov: 80, modo: 'vr', ponto: 'Remoto TBEN-L e hub K1 · Sinais IO-Link', comando: 'olhar', painel: false, menu: false, andando: false };
    const rp = await pedir('POST', `https://127.0.0.1:${PORTA_VR}/api/vr/pose`, JSON.stringify(pose), true);
    await espera(250);
    const ruim = await pedir('POST', `https://127.0.0.1:${PORTA_VR}/api/vr/pose`, JSON.stringify({ id: 'x', p: [1, 2] }), true);
    conf(rp.cod === 200 && Array.isArray(pc.poses) && pc.poses.some((x) => x.id === 'teste01' && x.ponto === pose.ponto && Math.abs(x.p[0] + 2.3) < 1e-6) && ruim.cod === 400, 'a pose chega à tela do PC no evento "v"; pose malformada é recusada (400)', `poses=${(pc.poses || []).length}`);
    // 5. mandar pose não mexe na célula
    for (let i = 0; i < 10; i++) await pedir('POST', `https://127.0.0.1:${PORTA_VR}/api/vr/pose`, JSON.stringify(Object.assign({}, pose, { p: [i * 0.1, 1.6, 2] })), true);
    await espera(200);
    const depois = JSON.stringify({ mode: pc.ultimo.mode, estop: pc.ultimo.estop, feed: pc.ultimo.feed, pb: pc.ultimo.pb, disc: pc.ultimo.ports.map((p) => p.disc), plc: pc.ultimo.plc && pc.ultimo.plc.state });
    conf(antes === depois, 'mandar pose não mexe em nada da célula (modo, emergência, fechadora, botões, cabos, CLP demo)');
    // 6. quem sai some na hora; o celular que fecha deixa de ser contado
    await pedir('POST', `https://127.0.0.1:${PORTA_VR}/api/vr/pose`, JSON.stringify({ id: 'teste01', fim: true }), true); await espera(200);
    cel.close(); await espera(300);
    const v6 = json(await pedir('GET', `http://127.0.0.1:${PORTA}/api/vr`));
    conf(Array.isArray(pc.poses) && !pc.poses.some((x) => x.id === 'teste01') && v6.conectados === 0 && v6.emVR === 0, 'quem sai some da lista na hora e a janela volta a 0 celular', JSON.stringify({ poses: pc.poses, c: v6.conectados, em: v6.emVR }));

    // 7. botões de impulso: o servidor aperta e solta sozinho
    let r = await cmd({ tipo: 'botao', nome: 'start' }); await espera(150);
    const apertou = pc.ultimo.pb.start === true; await espera(800);
    conf(r.cod === 200 && apertou && pc.ultimo.pb.start === false, 'PARTIR pelo óculos: o botão fica apertado e o servidor solta sozinho (0,6 s)');
    for (const nome of ['stop', 'reset']) { r = await cmd({ tipo: 'botao', nome }); }
    await espera(150); const ambos = pc.ultimo.pb.stop && pc.ultimo.pb.reset; await espera(800);
    conf(r.cod === 200 && ambos && !pc.ultimo.pb.stop && !pc.ultimo.pb.reset, 'PARAR e REARMAR pelo óculos também são impulsos');
    // 8. emergência e fechadora
    r = await cmd({ tipo: 'emergencia', valor: true }); await espera(150); const em = pc.ultimo.estop;
    const r2 = await cmd({ tipo: 'emergencia', valor: false }); await espera(150);
    conf(r.cod === 200 && em === true && r2.cod === 200 && pc.ultimo.estop === false, 'EMERGÊNCIA pelo óculos: aperta e destrava');
    r = await cmd({ tipo: 'fechadora', valor: false }); await espera(150); const parou = pc.ultimo.feed === false;
    await cmd({ tipo: 'fechadora', valor: true }); await espera(150);
    conf(r.cod === 200 && parou && pc.ultimo.feed === true, 'chave de produção da fechadora pelo óculos: desliga e liga a chegada de caixas');
    // 9. cabo de uma porta do TBEN-L: tirar → SEM_DEVICE; recolocar → volta a OPERATE
    r = await cmd({ tipo: 'cabo', porta: 3, conectado: false }); await espera(300);
    const semDev = pc.ultimo.ports[3].state === 'SEM_DEVICE' && pc.ultimo.ports[3].disc === true;
    await cmd({ tipo: 'cabo', porta: 3, conectado: true }); await espera(900);
    conf(r.cod === 200 && semDev && pc.ultimo.ports[3].state === 'OPERATE', 'tirar o cabo da porta X3 pelo óculos: porta em SEM_DEVICE; recolocar: volta a OPERATE', `estado final ${pc.ultimo.ports[3].state}`);
    // 10. lista fechada: valores e comandos fora do conjunto → 403, sem efeito
    const fora = [{ tipo: 'botao', nome: 'xyz' }, { tipo: 'cabo', porta: 9, conectado: false }, { tipo: 'cabo', porta: 1, conectado: 'não' }, { tipo: 'emergencia', valor: 'sim' }, { tipo: 'mode', mode: 'manual' }, { tipo: 'fault', port: 1, k: 'fx', v: true }, {}];
    const cods = []; for (const d of fora) cods.push((await cmd(d)).cod); await espera(150);
    conf(cods.every((c) => c === 403) && pc.ultimo.mode === 'demo' && !pc.ultimo.ports[1].fx && !pc.ultimo.ports[1].disc, 'comando ou valor fora da lista fechada responde 403 e não muda nada', cods.join(','));
    // 11. pedido grande ou malformado
    const grande = await pedir('POST', `http://127.0.0.1:${PORTA}/api/vr/comando`, JSON.stringify({ tipo: 'botao', nome: 'start', lixo: 'x'.repeat(2000) }));
    const torto = await pedir('POST', `http://127.0.0.1:${PORTA}/api/vr/comando`, '{isto não é json');
    conf(grande.cod !== 200 && torto.cod === 403, 'pedido grande (> 500 bytes) ou malformado é recusado', `${grande.cod || 'conexão cortada'} / ${torto.cod}`);
    // 12. trava: com a interação desligada na tela do PC, tudo responde 403 e nada muda
    pc.send(JSON.stringify({ t: 'set_vr', interage: false })); await espera(250);
    const trav = []; for (const d of [{ tipo: 'botao', nome: 'start' }, { tipo: 'emergencia', valor: true }, { tipo: 'fechadora', valor: false }, { tipo: 'cabo', porta: 0, conectado: false }]) trav.push((await cmd(d)).cod);
    await espera(200);
    conf(pc.ultimo.vrInterage === false && trav.every((c) => c === 403) && !pc.ultimo.estop && pc.ultimo.feed && !pc.ultimo.ports[0].disc && !pc.ultimo.pb.start, 'com a caixa desmarcada na tela do PC, todo comando do óculos responde 403 e nada muda', trav.join(','));
    pc.send(JSON.stringify({ t: 'set_vr', interage: true })); await espera(250);
    r = await cmd({ tipo: 'fechadora', valor: false }); await espera(150); const valeu = pc.ultimo.feed === false; await cmd({ tipo: 'fechadora', valor: true });
    conf(pc.ultimo.vrInterage === true && r.cod === 200 && valeu, 'religada a caixa, os comandos voltam a valer');
    // 13. o celular abre o WebSocket pelo HTTPS (wss) e o PC continua no HTTP: as duas portas servem a mesma tela
    const idx = await pedir('GET', `https://127.0.0.1:${PORTA_VR}/`, null, true);
    conf(idx.cod === 200 && /btVR/.test(idx.corpo), 'a porta HTTPS também entrega a tela do PC (mesmo tratador)');
    // 14. o vr.js só faz dois POST: a pose e o canal de comandos
    const vrjs = fs.readFileSync(path.join(RAIZ, 'public/js/vr.js'), 'utf8'), posts = vrjs.match(/fetch\('([^']+)'/g) || [];
    conf(posts.length === 2 && posts.some((x) => /api\/vr\/pose/.test(x)) && posts.some((x) => /api\/vr\/comando/.test(x)) && !/api\/comando'/.test(vrjs), 'o vr.js só tem dois envios: a pose e api/vr/comando', posts.join(' '));
    // 15. pontos de observação no guia
    const guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8'), nomes = [...vrjs.matchAll(/\{ nome: '([^']+)', pos:/g)].map((x) => x[1]);
    const faltam = nomes.filter((n) => !guia.includes(n));
    conf(nomes.length >= 5 && !faltam.length, 'todos os pontos de observação do vr.js estão no GUIA.md', faltam.length ? 'faltam: ' + faltam.join('; ') : `${nomes.length} pontos`);
    pc.close();
  } catch (e) { falhas++; console.log('FALHA inesperada: ' + (e && e.stack || e)); }
  srv.kill(); await espera(300);
  console.log(`\n${ok} verificações, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
