'use strict';
/**
 * Sistema de Incêndio — cliente Modbus TCP (exercício SP02)
 * Servidor web local: serve a interface (pasta public) e a API das sessões.
 * Sem dependências externas: só Node.js.
 *
 * Variáveis de ambiente:
 *   SIM_HTTP_PORT / PORT  porta da tela (padrão 3070)
 *   SIM_DATA_DIR          pasta dos dados (sessões e certificado da realidade virtual)
 *   SIM_VR_PORT           porta HTTPS da realidade virtual no celular (padrão: porta da tela + 5000)
 *   SIM_SEM_VR=1          não abre a porta da realidade virtual
 *   SIM_SEM_GRAVAR=1      não lê nem grava nada em disco (testes)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { SessionManager } = require('./src/session-manager');
const { COILS, DISCRETE_INPUTS, KP } = require('./src/process-sim');
const { sswMeta } = require('./src/ssw05');
const pkg = require('./package.json');
const testPlc = require('./tools/clp-teste');
const { criarVR } = require('./src/vr-servidor');
const fluxoVR = require('./vr-nucleo/servidor').criarFluxo({ poses: () => { try { return vr.posesVivas(); } catch (_) { return []; } } });   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)
const os = require('os');

// Rodando como .exe (empacotado)? Então os dados vão para %LOCALAPPDATA%, que sempre aceita gravação.
const PACKAGED = !!process.pkg;
const WANTED_PORT = parseInt(process.env.SIM_HTTP_PORT || process.env.PORT || '3070', 10);   // [HUB] porta da tela definida pelo HUB
let PORT = WANTED_PORT; // porta em que o simulador realmente abriu (pode mudar se a preferida estiver ocupada)
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC = path.join(__dirname, 'public');
const ELECTRON = !!process.versions.electron;
const OPEN_BROWSER = process.env.OPEN_BROWSER === '0' ? false : (PACKAGED || process.env.OPEN_BROWSER === '1');
const DATA_DIR = process.env.SIM_DATA_DIR
  ? process.env.SIM_DATA_DIR
  : (PACKAGED
    ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'SimuladorSP02')
    : path.join(__dirname, 'config'));
process.title = 'Sistema de Incendio (Modbus TCP)';
const plcTests = new Map(); // sessionId -> CLP virtual próprio da sessão (nunca compartilhado)
let vr = null;              // realidade virtual no celular: porta HTTPS, certificado e poses (criado quando a porta da tela abre)
const telasSSE = new Set(); // todas as correntes de eventos abertas (recebem o evento "v" com as poses dos óculos)

/** Na primeira execução do .exe no Windows, cria o atalho na área de trabalho. */
function firstRunShortcut() {
  if (!(PACKAGED || ELECTRON) || process.platform !== 'win32') return;
  const flag = path.join(DATA_DIR, 'atalho-criado-v2');
  if (fs.existsSync(flag)) return;
  const exe = process.execPath.replace(/'/g, "''");
  const dir = path.dirname(process.execPath).replace(/'/g, "''");
  const ps = [
    "$d=[Environment]::GetFolderPath('Desktop')",
    "$o=Join-Path $d 'Simulador SP02.lnk'; if (Test-Path $o) { Remove-Item $o -ErrorAction SilentlyContinue }",
    "$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d 'Sistema de Incendio.lnk'))",
    `$s.TargetPath='${exe}'`, `$s.WorkingDirectory='${dir}'`,
    "$s.Description='Sistema de Incendio (Modbus TCP)'", '$s.Save()',
  ].join('; ');
  require('child_process').execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true }, (err) => {
    if (!err) {
      try { fs.writeFileSync(flag, new Date().toISOString()); } catch (_) { /* */ }
      console.log('  Atalho "Sistema de Incêndio" criado na área de trabalho.');
    }
  });
}

// ---------------------------------------------------------------- rede e firewall
const FW_NAME = 'Sistema de Incendio';
function lanUrls() {
  return Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${PORT}`);
}
/** true = regra existe; false = não existe; null = não se aplica (fora do Windows). */
function firewallOk() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    require('child_process').execFile('netsh', ['advfirewall', 'firewall', 'show', 'rule', `name=${FW_NAME}`], { windowsHide: true }, (err) => resolve(!err));
  });
}
/** Cria as regras de entrada (programa + portas do simulador e do CLP virtual), pedindo permissão de administrador (UAC). */
function allowFirewall() {
  const fs = require('fs');
  const exe = process.execPath.replace(/'/g, "''");
  const script = path.join(os.tmpdir(), 'sim-incendio-firewall.ps1');
  fs.writeFileSync(script, [
    `$n = '${FW_NAME}'`,
    `netsh advfirewall firewall delete rule name="$n" | Out-Null`,
    `netsh advfirewall firewall add rule name="$n" dir=in action=allow program='${exe}' enable=yes profile=any | Out-Null`,
    `netsh advfirewall firewall add rule name="$n" dir=in action=allow protocol=TCP localport=3070-3099,8070-8099,502,5020-5099 enable=yes profile=private,domain | Out-Null`,
  ].join('\r\n'), 'utf8');
  const cmd = `Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','${script.replace(/'/g, "''")}'`;
  return new Promise((resolve, reject) => {
    require('child_process').execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true }, (err) => (err ? reject(err) : resolve()));
  });
}

function openBrowser() {
  if (!OPEN_BROWSER) return;
  const url = `http://localhost:${PORT}`;
  const { exec } = require('child_process');
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}
let manager = null; // criado só depois que a porta abrir (evita 2 instâncias gravando o mesmo arquivo)

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.json': 'application/json; charset=utf-8',
};

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function body(req) {
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 100000) { reject(new Error('Corpo muito grande')); req.destroy(); } });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}

function serveStatic(pathname, res) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Não encontrado'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

async function api(req, res, parts) {
  const m = req.method;
  // /api/meta
  if (parts[0] === 'meta' && m === 'GET') {
    return json(res, 200, { version: pkg.version, coils: COILS, discreteInputs: DISCRETE_INPUTS, kp: KP, ssw: sswMeta() });
  }
  // /api/test-plc — compatibilidade: estado geral dos CLPs virtuais
  if (parts[0] === 'test-plc' && m === 'GET') return json(res, 200, { running: plcTests.size > 0, ports: [...plcTests.values()].map((p) => p.port) });
  // /api/system — informações deste PC e liberação do firewall (Windows)
  if (parts[0] === 'system') {
    if (parts[1] === 'info' && m === 'GET') {
      return json(res, 200, { version: pkg.version, platform: process.platform, port: PORT, vrPort: vr ? vr.porta : null, lan: lanUrls(), firewall: await firewallOk() });
    }
    if (parts[1] === 'firewall' && m === 'POST') {
      if (process.platform !== 'win32') return json(res, 200, { ok: true, firewall: null, msg: 'Não é Windows: não precisa liberar.' });
      try { await allowFirewall(); } catch (e) { return json(res, 409, { error: 'O Windows não liberou: a permissão de administrador foi negada ou cancelada.' }); }
      return json(res, 200, { ok: true, firewall: await firewallOk() });
    }
  }
  // /api/reset-all — restaura tudo como recém-instalado
  if (parts[0] === 'reset-all' && m === 'POST') {
    for (const t of plcTests.values()) await t.close();
    plcTests.clear();
    manager.resetAll();
    return json(res, 200, { ok: true });
  }
  if (parts[0] !== 'sessions') return json(res, 404, { error: 'Rota inexistente' });

  // /api/sessions/mine — sessão própria deste PC (pelo IP de quem acessa)
  if (parts[1] === 'mine' && m === 'GET') {
    let ip = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    const key = ip === '127.0.0.1' || ip === '::1' || ip === '' ? 'local' : ip;
    const s = manager.forClient(key);
    return json(res, 200, { id: s.id, name: s.name, owner: key });
  }
  // /api/sessions
  if (parts.length === 1) {
    if (m === 'GET') return json(res, 200, manager.list());
    if (m === 'POST') { const b = await body(req); const s = manager.create(b.name); return json(res, 201, { id: s.id, name: s.name }); }
  }

  const s = manager.get(parts[1]);
  if (!s) return json(res, 404, { error: 'Sessão não encontrada' });

  if (parts.length === 2) {
    if (m === 'PATCH') { const b = await body(req); manager.rename(s.id, b.name); return json(res, 200, { id: s.id, name: s.name }); }
    if (m === 'DELETE') { const t = plcTests.get(s.id); if (t) { t.close(); plcTests.delete(s.id); } manager.remove(s.id); return json(res, 200, { ok: true }); }
  }

  switch (parts[2]) {
    case 'stream': {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n');
      s.attach(res);
      if (vr) { res.write(vr.linhaPoses()); vr.assinante(req); }       // espelho do óculos: poses de agora; ?vr=1 conta o celular
      telasSSE.add(res);
      const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) { /* */ } }, 15000);
      req.on('close', () => { clearInterval(ka); s.detach(res); telasSSE.delete(res); });
      return undefined;
    }
    case 'config': { const b = await body(req); s.setConfig(b); return json(res, 200, s.config); }
    case 'connect': {
      // Duas sessões no mesmo CLP misturam as entradas (cada uma escreve o seu processo): bloqueia.
      const c = s.config;
      const other = manager.list().find((o) => o.id !== s.id && o.host === c.host && Number(o.port) === Number(c.port) && ['conectado', 'conectando', 'reconectando'].includes(o.status));
      if (other) return json(res, 409, { error: `O CLP ${c.host}:${c.port} já está em uso pela sessão "${other.name}". Duas sessões no mesmo CLP misturam as entradas (uma liga o que a outra desliga). Use outro CLP ou o CLP virtual desta sessão.` });
      s.connect(); return json(res, 200, { ok: true });
    }
    case 'test-plc': {
      // CLP virtual próprio desta sessão
      const cur = plcTests.get(s.id);
      if (m === 'GET' || !parts[3]) return json(res, 200, { running: !!cur, port: cur?.port || null, host: cur?.host || null });
      if (parts[3] === 'stop') {
        if (cur) { await cur.close(); plcTests.delete(s.id); }
        return json(res, 200, { running: false, port: null, host: null });
      }
      if (parts[3] === 'start') {
        if (cur) return json(res, 200, { running: true, port: cur.port, host: cur.host });
        const b = await body(req);
        const used = new Set([...plcTests.values()].map((p) => `${p.host}:${p.port}`));
        const wanted = Math.min(65535, Math.max(1, parseInt(b.port, 10) || 502));
        const faixa = Array.from({ length: 80 }, (_, i) => 5020 + i);
        // [HUB] no HUB, cada sessão ganha o seu endereço de loopback (127.0.0.100, .101… até .149), sempre na porta 502
        // do Modbus. Se o Windows recusar esses endereços, volta para 127.0.0.1 numa porta alternativa (5030–5099).
        const tentativas = process.env.HUB === '1'
          ? [...Array.from({ length: 50 }, (_, i) => ({ host: `127.0.0.${100 + i}`, port: 502 })), ...Array.from({ length: 70 }, (_, i) => ({ host: '127.0.0.1', port: 5030 + i }))]
          : [wanted, 502, ...faixa].map((port) => ({ host: undefined, port }));
        const lista = tentativas.filter((t, i, a) => a.findIndex((x) => x.host === t.host && x.port === t.port) === i && !used.has(`${t.host || '127.0.0.1'}:${t.port}`));
        let plc = null, lastErr = null;
        for (const t of lista) {
          try { plc = await testPlc.start(t.port, (txt) => console.log(`  [${s.name}] ${txt}`), t.host); break; } catch (e) { lastErr = e; }
        }
        if (plc && process.env.HUB === '1' && plc.port !== 502) console.log(`  [${s.name}] aviso: o Windows não aceitou os endereços 127.0.0.100–149; CLP virtual em 127.0.0.1:${plc.port}`);
        if (!plc) return json(res, 409, { error: `Não achei porta livre para o CLP virtual (${lastErr?.message || ''}).` });
        plcTests.set(s.id, plc);
        // aponta a sessão para o seu CLP virtual (se estiver desconectada)
        if (!['conectado', 'conectando', 'reconectando'].includes(s.status)) { try { s.setConfig({ host: plc.host, port: plc.port }); } catch (_) { /* */ } }
        return json(res, 200, { running: true, port: plc.port, host: plc.host });
      }
      return json(res, 404, { error: 'Rota inexistente' });
    }
    case 'disconnect': s.disconnect(); return json(res, 200, { ok: true });
    case 'clear-log': s.clearLogs(); return json(res, 200, { ok: true });
    case 'reset': {
      if (m !== 'POST') break;
      const t = plcTests.get(s.id);
      if (t) { await t.close(); plcTests.delete(s.id); }
      s.reset();
      return json(res, 200, { ok: true });
    }
    case 'action': { const b = await body(req); s.sim.action(b); return json(res, 200, { ok: true }); }
    default: return json(res, 404, { error: 'Rota inexistente' });
  }
}

// ---------------------------------------------------------------- realidade virtual: comandos do óculos
// A página do celular NUNCA chama a rota de ações da tela do PC. Ela tem esta rota própria, com LISTA FECHADA:
// só as chaves e botoeiras do painel de operação e o volante do hidrante, e só enquanto a caixa
// "O que o óculos pode fazer" estiver marcada na tela do PC (config.vrInterage da sessão).
// A botoeira é solta pelo próprio servidor: se o celular perder o Wi-Fi com o botão apertado, ele não fica preso.
const VR_CHAVES = { B_SEL: { B1: 'B01', 0: '0', B2: 'B02' }, B1_MA: { A: 'Auto', 0: '0', M: 'Man' }, B2_MA: { A: 'Auto', 0: '0', M: 'Man' }, BJ_MA: { A: 'Auto', 0: '0', M: 'Man' } };
const VR_BOTOES = { B1_L: 'Liga bomba 01', B1_D: 'Desliga bomba 01', B2_L: 'Liga bomba 02', B2_D: 'Desliga bomba 02', BJ_L: 'Liga jockey', BJ_D: 'Desliga jockey' };
const pulsosVR = {};
function comandoVR(d) {
  const s = manager && typeof d.sessao === 'string' ? manager.get(d.sessao) : null;
  if (!s) return { ok: false, erro: 'Sessão não encontrada.' };
  if (s.config.vrInterage === false) return { ok: false, erro: 'A interação pelo óculos está desligada na tela do PC.' };
  if (d.tipo === 'chave' && Object.prototype.hasOwnProperty.call(VR_CHAVES, d.nome) && typeof d.valor === 'string' && Object.prototype.hasOwnProperty.call(VR_CHAVES[d.nome], d.valor)) {
    const antes = s.sim.panel[d.nome];
    s.sim.action({ type: 'selector', name: d.nome, value: d.valor });
    if (antes !== d.valor) s.log('info', `Óculos: chave ${d.nome} em ${VR_CHAVES[d.nome][d.valor]}.`);
    return { ok: true };
  }
  if (d.tipo === 'botao' && Object.prototype.hasOwnProperty.call(VR_BOTOES, d.nome)) {
    const k = `${s.id}:${d.nome}`;
    s.sim.action({ type: 'button', name: d.nome, value: true });
    clearTimeout(pulsosVR[k]);
    pulsosVR[k] = setTimeout(() => { delete pulsosVR[k]; const at = manager && manager.get(s.id); if (at) at.sim.action({ type: 'button', name: d.nome, value: false }); }, 600);
    s.log('info', `Óculos: botoeira ${d.nome} (${VR_BOTOES[d.nome]}).`);
    return { ok: true };
  }
  if (d.tipo === 'hidrante' && (d.valor === 0 || d.valor === 100)) {
    const antes = s.sim.process.hydrant;
    s.sim.action({ type: 'process', name: 'hydrant', value: d.valor });
    if ((antes > 0) !== (d.valor > 0)) s.log('info', d.valor ? 'Óculos: hidrante aberto.' : 'Óculos: hidrante fechado.');
    return { ok: true };
  }
  return { ok: false, erro: 'Comando não aceito pelo óculos.' };
}

/** Tratador HTTP: o mesmo para a porta da tela (HTTP) e para a porta da realidade virtual (HTTPS). */
async function atender(req, res) {
  let url, caminho;
  try { url = new URL(req.url, 'http://localhost'); caminho = decodeURIComponent(url.pathname); } catch (_) { res.writeHead(400); res.end(); return; }
  if (fluxoVR.tratar(req, res, caminho)) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC
  if (vr && vr.tratar(req, res, caminho)) return;                    // /api/vr e /api/vr/pose
  if (req.method === 'POST' && caminho === '/api/vr/comando') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; if (corpo.length > 500) req.destroy(); });
    req.on('end', () => {
      let resp; try { resp = comandoVR(JSON.parse(corpo || '{}')) || { ok: true }; } catch (_) { resp = { ok: false, erro: 'Pedido inválido.' }; }
      json(res, resp.ok ? 200 : 403, resp);
    });
    return;
  }
  const parts = url.pathname.split('/').filter(Boolean);
  try {
    if (parts[0] === 'api') {
      if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return json(res, 405, { error: 'Método não permitido' });
      await api(req, res, parts.slice(1));
    } else {
      serveStatic(url.pathname, res);
    }
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: e.message });
  }
}
const server = http.createServer(atender);
// espelho do óculos: as poses das cabeças vão para as telas só quando mudam
setInterval(() => { if (!vr || !telasSSE.size) return; const v = vr.eventoPoses(); if (v) for (const r of telasSSE) { try { r.write(v); } catch (_) { /* cliente saiu */ } } }, 66).unref();

// Tenta a porta preferida; se estiver ocupada, passa para a próxima automaticamente.
// [HUB] dentro do HUB a porta é escolhida pelo HUB (a janela do HUB abre nela): não troca sozinha
const PORT_TRIES = process.env.HUB === '1' ? [WANTED_PORT] : [WANTED_PORT, ...Array.from({ length: 29 }, (_, i) => 3071 + i)].filter((p, i, a) => a.indexOf(p) === i);
function listenWithFallback(idx) {
  if (idx >= PORT_TRIES.length) {
    console.error(PORT_TRIES.length === 1
      ? `\n  A porta ${PORT_TRIES[0]} já está em uso por outro programa.`
      : `\n  Não encontrei nenhuma porta livre (tentei de ${PORT_TRIES[0]} a ${PORT_TRIES[PORT_TRIES.length - 1]}).`);
    console.error('  Feche outros programas que usem essas portas e abra o simulador de novo.\n');
    setTimeout(() => process.exit(1), 8000);
    return;
  }
  PORT = PORT_TRIES[idx];
  server.listen(PORT, HOST);
}
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' || e.code === 'EACCES') {
    const i = PORT_TRIES.indexOf(PORT);
    if (i === 0 && PORT_TRIES.length > 1) console.log(`  A porta ${PORT} já estava em uso. Trocando de porta automaticamente…`);
    listenWithFallback(i + 1);
    return;
  }
  console.error(e);
  process.exit(1);
});
server.on('listening', () => {
  manager = new SessionManager(path.join(DATA_DIR, 'sessions.json'));
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log('');
  console.log(`  Sistema de Incêndio (Modbus TCP)  v${pkg.version}`);
  if (PORT !== WANTED_PORT) console.log(`  (a porta ${WANTED_PORT} estava ocupada; abri na porta ${PORT})`);
  console.log(`  Neste PC:        http://localhost:${PORT}`);
  ips.forEach((ip) => console.log(`  Em outros PCs:   http://${ip}:${PORT}`));
  console.log(`  Dados salvos em:  ${DATA_DIR}`);
  console.log('');
  console.log('  Mantenha esta janela aberta enquanto usar o simulador.');
  console.log('  Para encerrar, feche esta janela.');
  console.log('');
  vr = criarVR({
    atender, portaTela: PORT, pastaDados: DATA_DIR, log: (t) => console.log(`  ${t}`), ipSim: process.env.SIM_IP,
    nome: 'Sistema de Incendio (HUB de Simuladores)',
    porta: Number(process.env.SIM_VR_PORT) || undefined,
    semGravar: process.env.SIM_SEM_GRAVAR === '1',
    desligada: process.env.SIM_SEM_VR === '1',
  });
  openBrowser();
  firstRunShortcut();
});
listenWithFallback(0);

function shutdown() {
  if (vr) vr.fechar();
  if (manager) manager.shutdown();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
