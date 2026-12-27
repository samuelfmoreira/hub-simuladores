'use strict';
// Planta piloto de controle PID — teste pela rede: sobe o server.js de verdade (sem gravar nada em data/) e confere a tela, a API e a realidade virtual.
const http = require('http'), https = require('https'), path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { X509Certificate } = require('crypto');
const PORTA = Number(process.argv[2]) || 3990, PVR = PORTA + 5000, RAIZ = path.join(__dirname, '..');
let n = 0, falhas = 0; const ok = (c, m, x) => { n++; if (!c) falhas++; console.log(`${c ? '  ok  ' : 'FALHA '} ${m}${!c && x != null ? '  → ' + x : ''}`); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const pede = (url, corpo) => new Promise((res, rej) => { const m = url.startsWith('https') ? https : http; let cert = null;
  const r = m.request(url, { method: corpo ? 'POST' : 'GET', rejectUnauthorized: false, headers: corpo ? { 'Content-Type': 'application/json' } : {} }, (q) => { if (m === https) cert = q.socket.getPeerCertificate(); const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { const t = Buffer.concat(b); let j = null; try { j = JSON.parse(t.toString()); } catch (e) { /* não é JSON */ } res({ cod: q.statusCode, tipo: q.headers['content-type'], txt: t.toString(), tam: t.length, j, cert }); }); });
  r.on('error', rej); r.end(corpo ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined); });
const corrente = (url) => new Promise((res, rej) => { const m = url.startsWith('https') ? https : http, c = { quadros: 0, poses: null, r: null };
  const q = m.get(url, { rejectUnauthorized: false }, (s) => { let b = ''; s.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const e = b.slice(0, i); b = b.slice(i + 2); const dado = e.split('\n').find((l) => l.startsWith('data: ')); if (!dado) continue; const j = JSON.parse(dado.slice(6)); if (e.startsWith('event: v')) c.poses = j; else { c.quadros++; c.r = j.r; } } }); s.on('error', () => {}); res(c); }); q.on('error', rej); c.fecha = () => q.destroy(); });

const net = require('net'), dgram = require('dgram');
const { criarServidor } = require('../src/modbus');
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PORTA), SIM_IP: '127.0.0.1', HUB: '1', SIM_SEM_GRAVAR: '1' }, stdio: 'ignore' });
  const H = `http://127.0.0.1:${PORTA}`, S = `https://127.0.0.1:${PVR}`, cmd = (c) => pede(H + '/api/cmd', c), est = async () => (await pede(H + '/api/estado')).j;
  const clp = criarServidor({ holding: 8, input: 2 });           // CLP falso com MENOS endereços do que o simulador usa (8 de 20 e 2 de 4)
  try {
    let pronto = false; for (let i = 0; i < 40 && !pronto; i++) { await dorme(150); pronto = await pede(H + '/api/vr').then((r) => r.j && r.j.ok, () => false); }
    ok(pronto, 'o simulador sobe com a tela e a realidade virtual');
    for (const [u, t] of [['/', 'text/html'], ['/js/cena.js', 'text/javascript'], ['/js/sinotico.js', 'text/javascript'], ['/js/ambiente.js', 'text/javascript'], ['/js/instrumentos3d.js', 'text/javascript'], ['/js/painel3d.js', 'text/javascript'], ['/js/lcd7.js', 'text/javascript'], ['/js/instrumentos-ui.js', 'text/javascript'], ['/js/modulo-ajuste.mjs', 'text/javascript'], ['/vr-nucleo/celular.js', 'text/javascript'], ['/vr-nucleo/comandos.js', 'text/javascript'], ['/modelos/motor-inducao-gaiola.glb', 'model/gltf-binary'], ['/vendor/qrcode-generator/qrcode.js', 'text/javascript'], ['/icone.svg', 'image/svg+xml'], ['/GUIA.md', 'text/markdown'], ['/guia.html', 'text/html'], ['/docs/GVL_SIM.st', 'text/plain'], ['/docs/PRG_PID.st', 'text/plain'], ['/eds/eip_cfw500_ceth2_v11x.eds', 'text/plain']]) { const r = await pede(H + u); ok(r.cod === 200 && String(r.tipo).startsWith(t), `entrega ${u}`, `${r.cod} ${r.tipo}`); }
    ok((await pede(H + '/../server.js')).cod !== 200 && (await pede(H + '/%2e%2e/server.js')).cod !== 200, 'não entrega arquivo de fora da pasta pública');
    const info = (await pede(H + '/api/info')).j; ok(info.escrita.length === 20 && info.leitura.length === 4 && info.falhas.length === 13 && info.missoes.length === 16 && Object.keys(info.painel.pontos).length > 40 && info.estrategias.length === 6 && !('causa' in info.falhas[0]), '/api/info traz o mapa Modbus, as estratégias, as missões e as falhas (sem entregar a causa)');
    // ---- controladores internos pela API
    await cmd({ t: 'gabarito' }); await cmd({ t: 'tempo', v: 10 }); await cmd({ t: 'laco', id: 'FIC', sp: 12, modo: 'AUTO' }); await dorme(4000); let q = await est();
    ok(Math.abs(q.r.lacos.FIC.pv - 12) < 0.4 && q.r.lacos.FIC.modo === 'AUTO' && q.r.t > 30, `pela API: ponto de partida, tempo × 10 e FIC-01 em automático chegam a 12 L/min (PV ${q.r.lacos.FIC.pv})`);
    await cmd({ t: 'tempo', v: 1 });
    // ---- EtherNet/IP do inversor: ListIdentity (UDP 44818) e RegisterSession (TCP 44818)
    const ident = await new Promise((res) => { const u = dgram.createSocket('udp4'); const t = setTimeout(() => { u.close(); res(null); }, 2500); u.on('message', (m) => { clearTimeout(t); u.close(); res(m); }); const b = Buffer.alloc(24); b.writeUInt16LE(0x63, 0); u.send(b, 44818, '127.0.0.1'); });
    ok(ident && ident.readUInt16LE(0) === 0x63 && ident.includes(Buffer.from('CFW500')), 'EtherNet/IP: o inversor responde ao ListIdentity como CFW500 (UDP 44818)');
    const sess = await new Promise((res) => { const s = net.connect(44818, '127.0.0.1'); const t = setTimeout(() => { s.destroy(); res(null); }, 2500); s.on('error', () => { clearTimeout(t); res(null); }); s.on('connect', () => { const b = Buffer.alloc(28); b.writeUInt16LE(0x65, 0); b.writeUInt16LE(4, 2); b.writeUInt16LE(1, 24); s.write(b); }); s.on('data', (d) => { clearTimeout(t); s.destroy(); res(d); }); });
    ok(sess && sess.readUInt16LE(0) === 0x65 && sess.readUInt32LE(8) === 0 && sess.readUInt32LE(4) !== 0, 'EtherNet/IP: RegisterSession aceito (TCP 44818)');
    ok(q.eip.ligado && q.eip.ip === '127.0.0.1', 'a tela mostra o adapter EtherNet/IP ligado no IP do simulador', JSON.stringify(q.eip).slice(0, 120));
    // ---- CLP por Modbus TCP, com menos endereços do que o mapa
    const onde = await clp.escutar(0, '127.0.0.1'); clp.ir[0] = 6000; clp.ir[1] = 0;
    await pede(H + '/api/rede', { host: '127.0.0.1', porta: onde.port, unidade: 1, ativo: true }); await dorme(2500); q = await est();
    ok(q.clp.estado === 'conectado' && q.r.comando === 'clp' && q.r.clp.online && q.r.lacos.FIC.modo === 'MAN', 'CLP conectado por Modbus TCP: os controladores internos saem do comando', `${q.clp.estado} ${q.clp.msg}`);
    ok(q.clp.faltaEscrita.length === 12 && q.clp.faltaLeitura.length === 2, `o CLP tem só 8 + 2 endereços: a conexão continua e a tela avisa quais faltam (${q.clp.faltaEscrita.length} + ${q.clp.faltaLeitura.length})`);
    ok(Math.abs(q.r.at.FV.u - 60) < 0.01 && Math.abs(clp.hr[2] - Math.round(q.r.tx.LT1.pv * 10)) < 15 && clp.hr[6] > 0, `o CLP manda FY_01 = 60,00 % e recebe o nível em cm × 10 (LT_01 = ${clp.hr[2]}) e a posição da válvula`);
    clp.ir[0] = 2000; await dorme(1500); ok(Math.abs((await est()).r.at.FV.u - 20) < 0.01, 'mudou a saída no CLP, mudou a válvula');
    ok(!(await cmd({ t: 'laco', id: 'FIC', modo: 'AUTO' })).j.ok, 'com o CLP no comando, o controlador interno recusa o automático');
    await clp.fechar(); await dorme(2500); q = await est(); ok(q.clp.estado !== 'conectado' && !q.r.clp.online && q.r.at.FV.u === 0, 'CLP caiu: a válvula vai para a posição segura (fecha)');
    // ---- CLP com o mapa inteiro: as correntes das malhas (endereços 14 a 19) e os instrumentos mal configurados
    { const cheio = criarServidor({ holding: 20, input: 4 }), o2 = await cheio.escutar(0, '127.0.0.1'); cheio.ir[0] = 6000; await pede(H + '/api/rede', { host: '127.0.0.1', porta: o2.port, unidade: 1, ativo: true }); await dorme(2500); let e = await est();
      ok(e.clp.estado === 'conectado' && e.clp.faltaEscrita.length === 0 && Math.abs(cheio.hr[16] - Math.round(e.r.tx.LT1.mA * 1000)) < 300 && cheio.hr[14] >= 3800, `CLP com os 20 endereços: recebe a corrente de cada malha em µA (LT_01_mA = ${cheio.hr[16]})`);
      await cmd({ t: 'campo', id: 'LSL', acao: 'cfg', campo: 'modo', valor: 'A' }); await dorme(1800); ok(cheio.hr[8] === 1, 'VEGASWING do nível baixo no modo errado (A): o CLP recebe LSL_01 = 1 mesmo com água no tanque'); await cmd({ t: 'campo', id: 'LSL', acao: 'pronto' });
      await cheio.fechar(); await dorme(600); }
    await pede(H + '/api/rede', { ativo: false }); await dorme(400); ok((await est()).r.comando === 'interno', 'desligando a comunicação, os controladores internos voltam ao comando');
    // ---- Zerar tudo e Demonstração (CLP virtual: Modbus TCP de verdade + scanner EtherNet/IP no inversor)
    { await pede(H + '/api/zerar', {}); await dorme(1500); let e = await est();
      ok(Object.values(e.r.inst.pend).filter((l) => l.length).length >= 11 && e.r.comando === 'interno' && !Object.keys(e.r.missoes).length && e.r.inv.locRem === 'LOC' && !e.demo.ligado, 'Zerar tudo: instrumentos e inversor de fábrica (LOC), sem CLP, nenhuma missão feita');
      const d = await pede(H + '/api/demo', { acao: 'ligar' }); await cmd({ t: 'tempo', v: 10 }); await dorme(9000); e = await est();
      ok(d.j.ok && e.demo.ligado && e.clp.estado === 'conectado' && e.r.comando === 'clp' && Object.values(e.r.inst.pend).every((l) => !l.length), `Demonstração: tudo configurado e o CLP virtual conectado por Modbus TCP em ${e.demo.end.host}:${e.demo.end.porta}`);
      ok(e.demo.eip === 'conectado' && e.eip.conexoes.length === 1, 'o CLP virtual abre a conexão EtherNet/IP com o inversor (scanner de verdade)', e.demo.eip);
      ok(e.r.inv.f > 30 && Math.abs(e.r.p - 1.2) < 0.12 && e.r.k2 && e.r.pot > 0.5, `o processo roda sozinho: bomba a ${e.r.inv.f.toFixed(1)} Hz, pressão em ${e.r.p.toFixed(2)} bar (SP 1,20), aquecedor ligado`);
      ok(!Object.keys(e.r.missoes).length, 'a demonstração não dá missão de comissionamento a ninguém');
      await cmd({ t: 'tempo', v: 1 }); await pede(H + '/api/demo', { acao: 'operar', spPressao: 1.6 }); await dorme(8000); e = await est(); ok(Math.abs(e.r.p - 1.6) < 0.12, `mudando o SP na IHM do CLP virtual, a pressão vai para ${e.r.p.toFixed(2)} bar`);
      await cmd({ t: 'painel', id: 'F3', v: false }); await dorme(2500); e = await est(); ok(!e.eip.ligado && !e.r.clp.online && e.demo.eip !== 'conectado', 'painel: desligando o F3 o switch apaga; o CLP perde o inversor (EtherNet/IP) e a planta', e.demo.eip);
      await cmd({ t: 'painel', id: 'F3', v: true }); await dorme(7000); e = await est(); ok(e.eip.ligado && e.r.clp.online && e.demo.eip === 'conectado', 'religando o F3, a rede e o scanner voltam sozinhos', e.demo.eip);
      await cmd({ t: 'painel', id: 'BE', v: true }); await dorme(2500); e = await est(); ok(!e.r.inv.ligado && !e.r.painel.Q1 && !e.r.k2 && !e.eip.ligado, 'emergência: inversor sem energia (e fora da rede) e contator K2 aberto');
      await cmd({ t: 'painel', id: 'BE', v: false }); await cmd({ t: 'painel', id: 'Q1', v: true }); await dorme(12000); e = await est(); ok(e.r.inv.f > 20 && e.demo.eip === 'conectado', `emergência destravada e Q1 religado: o CLP virtual volta a girar a bomba (${e.r.inv.f.toFixed(1)} Hz)`, e.demo.eip);
      await cmd({ t: 'tempo', v: 1 }); await pede(H + '/api/demo', { acao: 'desligar' }); await dorme(1500); e = await est();
      ok(!e.demo.ligado && e.r.comando === 'interno' && !/^A0149/.test(String(e.r.inv.hmi.principal)), 'encerrando, os controladores internos voltam e o inversor não fica com alarme de rede');
      await pede(H + '/api/restaurar', {}); await dorme(800); }
    // ---- realidade virtual
    const v = (await pede(H + '/api/vr')).j; ok(v.porta === PVR && v.conectados === 0 && v.emVR === 0 && Array.isArray(v.ips), 'realidade virtual: /api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado', JSON.stringify(v));
    const pg = await pede(S + '/vr.html'), x = new X509Certificate(pg.cert.raw); ok(pg.cod === 200 && /Entrar com o óculos/.test(pg.txt) && x.checkIP('127.0.0.1') && new Date(x.validTo) > new Date(), 'vr.html sai por HTTPS, com certificado próprio');
    const pc = await corrente(H + '/api/eventos'), cel = await corrente(S + '/api/eventos?vr=1'); await dorme(1200);
    const com1 = (await pede(H + '/api/vr')).j.conectados; ok(cel.quadros > 5 && cel.r && cel.r.lacos && com1 === 1, 'o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular', `${cel.quadros} quadros, ${com1} ligado`);
    const pose = { id: 'teste123', p: [1, 1.65, 2], q: [0, 0, 0, 1], fov: 70, modo: 'vr', ponto: 'Visão geral da planta', comando: 'pc', cmd: { t: 'bomba', v: false } };
    const antes = JSON.stringify((await est()).r.at); const env = await pede(S + '/api/vr/pose', pose); await dorme(200);
    ok(env.cod === 200 && pc.poses && pc.poses.length === 1 && pc.poses[0].comando === 'pc' && !('cmd' in pc.poses[0]), 'a pose do óculos chega à tela do PC (espelho), só com os campos conhecidos');
    ok((await pede(S + '/api/vr/pose', { id: 'x', p: [1] })).cod === 400, 'pose malformada é recusada'); ok(JSON.stringify((await est()).r.at) === antes, 'mandar poses não mexe na planta');
    const fx = await new Promise((res) => { const r = https.get(S + '/api/vr/fluxo', { rejectUnauthorized: false }, (s2) => { res(s2.statusCode + ' ' + s2.headers['content-type']); r.destroy(); }); r.on('error', () => res('erro')); });
    ok(/^200 text\/event-stream/.test(fx), 'núcleo da realidade virtual: o óculos recebe o fluxo do teclado, do mouse e da mesa de comandos (/api/vr/fluxo)', fx);
    await pede(S + '/api/vr/pose', { id: 'teste123', fim: true }); await dorme(200); ok(pc.poses.length === 0, 'quem sai some da lista na hora'); cel.fecha(); pc.fecha();
    // ---- arquivos do pacote
    const js = fs.readFileSync(path.join(RAIZ, 'public/js/vr.js'), 'utf8'); ok(!/api\/(cmd|rede|restaurar)/.test(js) && !/gamepad|[Bb]luetooth/.test(js.replace(/O controle Bluetooth foi retirado[^\n]*/, '')), 'a página do celular não manda comando direto à planta (só pela mesa, que passa pela tela do PC) e não tem controle Bluetooth');
    const guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8'), nomes = [...js.match(/const PONTOS = \[([\s\S]*?)\n\];/)[1].matchAll(/nome: '([^']+)'/g)].map((m) => m[1]); ok(nomes.length === 7 && nomes.every((m) => guia.includes(m)), 'o guia lista os 7 pontos de observação que o óculos tem', nomes.filter((m) => !guia.includes(m)).join(', '));
    ok([...guia.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].every((m) => fs.existsSync(path.join(RAIZ, m[1]))) && /guia\//.test(guia), 'todas as imagens citadas no guia existem na pasta guia/');
    const f = JSON.parse(fs.readFileSync(path.join(RAIZ, 'simulador.json'), 'utf8')), pk = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')); ok(f.versao === pk.version && f.rede.portas.some((p) => p.porta === f.web.porta + 5000) && !/[Ss]imulador/.test(f.nome) && f.arquivos.eds.every((a) => fs.existsSync(path.join(RAIZ, a))), 'ficha: mesma versão do pacote, porta da realidade virtual declarada, nome sem "Simulador" e arquivos do CLP presentes');
    const pub = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'vendor' ? [] : pub(path.join(d, e.name))) : /\.(js|html)$/.test(e.name) ? [path.join(d, e.name)] : []));
    ok(pub(path.join(RAIZ, 'public')).every((a) => !/window\.__(?!THREE__)/.test(fs.readFileSync(a, 'utf8'))), 'nenhum gancho de teste window.__ nos arquivos da tela');
  } catch (e) { falhas++; console.log('FALHA  ' + e.message + ' ' + String(e.stack).split('\n')[1]); } finally { srv.kill(); try { await clp.fechar(); } catch (e) { /* já fechado */ } }
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
