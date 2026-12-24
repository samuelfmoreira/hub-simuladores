// ============================================================================
//  teste-rede.js — sobe o simulador em portas de teste e confere, pela rede:
//    - a tela (HTTP) e a realidade virtual (HTTPS, porta da tela + 5000);
//    - as poses do óculos (espelho) na corrente de eventos;
//    - o canal de comandos do óculos: lista fechada, trava da tela do PC,
//      botoeira só em Manual, botão de impulso solto pelo servidor.
//  Rodar:  node tools/teste-rede.js        (não lê nem grava a pasta data/)
// ============================================================================
const { spawn } = require('child_process');
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), PORTA = 3493, PORTA_VR = PORTA + 5000;
let n = 0, falhas = 0;
const ok = (nome, cond, info = '') => { n++; console.log(`${cond ? '  ok ' : ' ERRO'}  ${nome} ${info}`); if (!cond) falhas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function pede(metodo, caminho, corpo, seguro) {
  return new Promise((res) => {
    const dados = corpo === undefined ? null : typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    const req = (seguro ? https : http).request({ host: '127.0.0.1', port: seguro ? PORTA_VR : PORTA, path: caminho, method: metodo, rejectUnauthorized: false,
      headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {} }, (r) => {
      let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (e) { /* não é JSON */ } res({ cod: r.statusCode, t, j }); });
    });
    req.on('error', (e) => res({ cod: 0, t: String(e.message), j: null })); if (dados) req.write(dados); req.end();
  });
}
const estado = async () => (await pede('GET', '/api/estado')).j;
const cmd = (d, seguro = true) => pede('POST', '/api/vr/comando', d, seguro);       // o celular fala pela porta HTTPS
const acao = (d) => pede('POST', '/api/acao', d);
/** abre a corrente de eventos e junta o que chega */
function corrente(caminho, seguro) {
  const c = { txt: '', req: null };
  c.req = (seguro ? https : http).get({ host: '127.0.0.1', port: seguro ? PORTA_VR : PORTA, path: caminho, rejectUnauthorized: false }, (r) => { r.on('data', (d) => { c.txt += d; }); });
  c.req.on('error', () => {}); return c;
}

(async () => {
  const tinhaData = fs.existsSync(path.join(RAIZ, 'data'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SIM_HTTP_PORT: String(PORTA), SIM_VR_PORT: '', SIM_SEM_GRAVAR: '1', SIM_SEM_VR: '' } });
  let saida = ''; srv.stdout.on('data', (d) => { saida += d; }); srv.stderr.on('data', (d) => { saida += d; });
  try {
    for (let i = 0; i < 60 && !/realidade virtual pronta/.test(saida); i++) await espera(250);

    console.log('\nTela e realidade virtual');
    const tela = await pede('GET', '/');
    ok('a tela abre por HTTP e tem o botão Realidade virtual', tela.cod === 200 && /id="btVR"/.test(tela.t) && /id="btSobre"/.test(tela.t));
    const v = (await pede('GET', '/api/vr')).j;
    ok('/api/vr: pronta, na porta da tela + 5000', v && v.ok === true && v.porta === PORTA_VR, v ? `porta ${v.porta}` : '');
    ok('/api/vr lista os endereços deste PC', v && Array.isArray(v.ips));
    const pag = await pede('GET', '/vr.html', undefined, true);
    ok('a página do celular abre por HTTPS', pag.cod === 200 && /Entrar com o óculos/.test(pag.t));
    const e0 = (await pede('GET', '/api/estado', undefined, true)).j;
    ok('a mesma API responde pela porta HTTPS', e0 && /^1\.\d+\.\d+/.test(e0.versao) && e0.vrInterage === true, e0 ? 'versão ' + e0.versao : '');
    const sse = corrente('/api/eventos?vr=1', true), ssePc = corrente('/api/eventos', false); await espera(500);
    ok('o celular ligado na corrente de eventos é contado', (await pede('GET', '/api/vr')).j.conectados === 1);
    const pose = { id: 'teste01', p: [1.5, 1.62, 9.2], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Frente da unidade · Raio-X', comando: 'olhar' };
    const rp = await pede('POST', '/api/vr/pose', pose, true); await espera(400);
    ok('a pose do óculos chega à tela do PC (evento "v")', rp.cod === 200 && /event: v\ndata: \[\{"id":"teste01"/.test(ssePc.txt));
    ok('pose mal formada é recusada', (await pede('POST', '/api/vr/pose', { id: 'x', p: [1] }, true)).cod !== 200);
    await pede('POST', '/api/vr/pose', { id: 'teste01', fim: true }, true); await espera(300);
    ok('ao sair, a pose some', (await pede('GET', '/api/vr')).j.emVR === 0);

    console.log('\nComandos do óculos: botoeira local (fonte de comando em Manual)');
    let r = await cmd({ tipo: 'botao', nome: 'BOMBA_LIGA' }), e = await estado();
    ok('LIGA BOMBA', r.cod === 200 && e.manual.bomba === true);
    r = await cmd({ tipo: 'botao', nome: 'QUEIM_LIGA' }); e = await estado(); ok('LIGA QUEIMADOR', r.cod === 200 && e.manual.queimador === true);
    r = await cmd({ tipo: 'valvula', passo: 10 }); r = await cmd({ tipo: 'valvula', passo: 10 }); e = await estado(); ok('GÁS +10 % duas vezes = 20 %', r.cod === 200 && e.manual.valvula === 20, `${e.manual.valvula} %`);
    r = await cmd({ tipo: 'valvula', passo: -10 }); e = await estado(); ok('GÁS −10 % = 10 %', e.manual.valvula === 10);
    for (let i = 0; i < 3; i++) await cmd({ tipo: 'valvula', passo: -10 }); e = await estado(); ok('a válvula não passa de 0 %', e.manual.valvula === 0);
    r = await cmd({ tipo: 'botao', nome: 'RESET' }); e = await estado(); const apertado = e.manual.reset === true; await espera(900); e = await estado();
    ok('RESET é um impulso: o servidor solta o botão sozinho', r.cod === 200 && apertado && e.manual.reset === false);
    r = await cmd({ tipo: 'botao', nome: 'QUEIM_DESLIGA' }); r = await cmd({ tipo: 'botao', nome: 'BOMBA_DESLIGA' }); e = await estado();
    ok('DESLIGA QUEIMADOR e DESLIGA BOMBA', r.cod === 200 && !e.manual.bomba && !e.manual.queimador);

    console.log('\nComandos do óculos: componentes de campo');
    const v0 = e.proc.campo.vazaoDem; r = await cmd({ tipo: 'volante', passo: 10 }); e = await estado();
    ok('volante da carga: +10 m³/h', r.cod === 200 && e.proc.campo.vazaoDem === v0 + 10, `${v0} -> ${e.proc.campo.vazaoDem}`);
    await cmd({ tipo: 'volante', passo: -10 }); e = await estado(); ok('volante da carga: −10 m³/h', e.proc.campo.vazaoDem === v0);
    r = await cmd({ tipo: 'gas', aberta: false }); e = await estado(); ok('válvula manual do gás fechada: pressão 0', r.cod === 200 && e.proc.campo.pGas === 0);
    await cmd({ tipo: 'gas', aberta: true }); e = await estado(); ok('válvula manual do gás aberta: pressão nominal', e.proc.campo.pGas === 2.5);
    for (let i = 0; i < 40 && (await estado()).tr.pv == null; i++) await espera(250);      // o transmissor leva 4 s para partir (3,8 mA) depois de energizado
    r = await cmd({ tipo: 'fio', solto: true }); e = await estado(); for (let i = 0; i < 40 && !e.tr.falhaSinal; i++) { await espera(250); e = await estado(); }
    ok('fio do sensor solto: falha "sensor aberto" e corrente de falha', r.cod === 200 && e.falhas.ruptura === true && e.tr.falhaSinal === true, `${e.tr.mA} mA`);
    await cmd({ tipo: 'fio', solto: false }); await espera(400); e = await estado(); ok('fio religado: a falha sai', e.falhas.ruptura === false);
    ok('cada comando aceito fica no registro, com "Óculos:"', e.vrLog.length >= 8 && e.vrLog.every((x) => /^Óculos: /.test(x.texto)), `${e.vrLog.length} linhas`);

    console.log('\nLista fechada e travas');
    for (const [nome, d] of [['ação da tela do PC', { tipo: 'manual', bomba: true }], ['fonte de comando', { tipo: 'fonte', valor: 'clp' }], ['parâmetro do instrumento', { tipo: 'instrumento', U: 200 }],
      ['botão que não existe', { tipo: 'botao', nome: 'SIRENE' }], ['passo fora da lista', { tipo: 'valvula', passo: 50 }], ['campo de tipo errado', { tipo: 'gas', aberta: 'sim' }]]) {
      r = await cmd(d); ok(`recusado (403): ${nome}`, r.cod === 403 && r.j && r.j.ok === false);
    }
    e = await estado(); ok('nada disso mudou o simulador', e.fonte === 'manual' && e.manual.bomba === false && e.cfg.U !== 200);
    r = await cmd('{"tipo":"botao","nome":"BOMBA_LIGA","lixo":"' + 'x'.repeat(600) + '"}'); e = await estado(); ok('pedido com mais de 500 bytes é cortado', r.cod !== 200 && e.manual.bomba === false);
    r = await cmd('isto não é JSON'); ok('pedido que não é JSON é recusado', r.cod === 403);
    await acao({ tipo: 'fonte', valor: 'clp' });
    r = await cmd({ tipo: 'botao', nome: 'BOMBA_LIGA' }); e = await estado(); ok('com o CLP no comando, a botoeira é recusada e diz o motivo', r.cod === 403 && /Manual/.test(r.j.erro) && e.manual.bomba === false);
    r = await cmd({ tipo: 'volante', passo: 10 }); ok('com o CLP no comando, o volante (campo) continua valendo', r.cod === 200); await cmd({ tipo: 'volante', passo: -10 });
    await acao({ tipo: 'fonte', valor: 'manual' });
    await acao({ tipo: 'vr', interage: false }); e = await estado();
    r = await cmd({ tipo: 'botao', nome: 'BOMBA_LIGA' }); const r2 = await cmd({ tipo: 'fio', solto: true });
    ok('caixa desmarcada na tela do PC: tudo é recusado', e.vrInterage === false && r.cod === 403 && r2.cod === 403 && /desligada/.test(r.j.erro));
    await acao({ tipo: 'vr', interage: true }); r = await cmd({ tipo: 'botao', nome: 'BOMBA_DESLIGA' }); ok('caixa marcada de novo: volta a aceitar', r.cod === 200);
    sse.req.destroy(); ssePc.req.destroy(); await espera(300);
    { const nomes = [...fs.readFileSync(path.join(RAIZ, 'public', 'vr.js'), 'utf8').matchAll(/\{ nome: '([^']+)', pos: \[/g)].map((m) => m[1]), guia = fs.readFileSync(path.join(RAIZ, 'GUIA.md'), 'utf8');
      ok('os pontos de observação do guia são os do vr.js', nomes.length >= 5 && nomes.every((x, i) => guia.includes(`| ${i + 1} | ${x} |`)), `${nomes.length} pontos`); }
    ok('com SIM_SEM_GRAVAR=1 a pasta data/ não é criada', fs.existsSync(path.join(RAIZ, 'data')) === tinhaData);
  } finally { srv.kill(); }
  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})();
