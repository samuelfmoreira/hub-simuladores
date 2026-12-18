'use strict';
/**
 * Teste de rede do simulador: sobe o server.js de verdade em portas de teste e confere, de fora,
 * o que a tela do PC e o celular (realidade virtual) enxergam.
 *
 *   node tools/teste-rede.js
 *
 * Não usa navegador: a "tela do PC" e o "celular" aqui são requisições feitas pelo próprio teste.
 * Não grava nada em data/ (o certificado de teste fica só na memória).
 */
const http = require('http'), https = require('https'), path = require('path'), { spawn } = require('child_process');
const RAIZ = path.join(__dirname, '..'), PORTA = 3461, PORTA_VR = 8461;
let passou = 0, falhou = 0;
const ok = (nome, cond, extra) => { if (cond) passou++; else falhou++; console.log(`${cond ? 'ok   ' : 'FALHA'} ${nome}${extra !== undefined ? '  · ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

/** uma requisição; devolve { cod, texto, json, cert } */
function pedir(seguro, caminho, { metodo = 'GET', corpo = null, de = null } = {}) {
  return new Promise((fim) => {
    const dados = corpo === null ? null : Buffer.from(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    const op = { host: '127.0.0.1', port: seguro ? PORTA_VR : PORTA, path: caminho, method: metodo, rejectUnauthorized: false, headers: dados ? { 'Content-Type': 'application/json', 'Content-Length': dados.length } : {} };
    if (de) op.localAddress = de;
    const req = (seguro ? https : http).request(op, (res) => {
      const cert = seguro && res.socket.getPeerCertificate ? res.socket.getPeerCertificate() : null;   // no começo da resposta: no fim o soquete pode já ser null
      let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (_) { /* não é JSON */ } fim({ cod: res.statusCode, texto: t, json: j, cert }); });
    });
    req.on('error', (e) => fim({ cod: 0, erro: e.code || String(e) })); if (dados) req.write(dados); req.end();
  });
}
/** assina uma corrente de eventos (SSE); devolve { eventos: [[nome, dados]], fechar() } */
function assinar(seguro, caminho) {
  const eventos = []; let req = null;
  const pronto = new Promise((fim) => {
    req = (seguro ? https : http).get({ host: '127.0.0.1', port: seguro ? PORTA_VR : PORTA, path: caminho, rejectUnauthorized: false }, (res) => {
      let resto = ''; fim(res.statusCode);
      res.on('data', (c) => { resto += c; let i; while ((i = resto.indexOf('\n\n')) >= 0) { const bloco = resto.slice(0, i); resto = resto.slice(i + 2); const n = /^event: (.*)$/m.exec(bloco), d = /^data: (.*)$/m.exec(bloco); if (n && d) { let j = d[1]; try { j = JSON.parse(d[1]); } catch (_) { /* texto */ } eventos.push([n[1], j]); } } });
      res.on('error', () => {});
    });
    req.on('error', () => fim(0));
  });
  return { eventos, pronto, fechar() { try { req.destroy(); } catch (_) { /* já fechou */ } }, ultimo: (nome) => { for (let i = eventos.length - 1; i >= 0; i--) if (eventos[i][0] === nome) return eventos[i][1]; return null; }, conta: (nome) => eventos.filter((e) => e[0] === nome).length };
}
async function ate(cond, ms = 3000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await cond()) return true; await dorme(40); } return false; }

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: Object.assign({}, process.env, { SIM_HTTP_PORT: String(PORTA), SIM_VR_PORT: String(PORTA_VR), SIM_SEM_GRAVAR: '1', SIM_SEM_VR: '' }) });
  let saida = ''; srv.stdout.on('data', (c) => { saida += c; }); srv.stderr.on('data', (c) => { saida += c; });
  const fechar = () => { try { srv.kill(); } catch (_) { /* já saiu */ } };
  process.on('exit', fechar);
  try {
    const subiu = await ate(async () => (await pedir(false, '/api/vr')).cod === 200, 8000);
    ok('o servidor sobe nas portas de teste', subiu, subiu ? `tela ${PORTA}, realidade virtual ${PORTA_VR}` : saida.slice(-300));
    if (!subiu) throw new Error('servidor não subiu');

    // ---------------------------------------------------------------- a tela do simulador
    const tela = await pedir(false, '/');
    ok('a tela do simulador sai por HTTP, marcada como aberta neste computador', tela.cod === 200 && /<meta name="sim-servidor" content="local">/.test(tela.texto), `${Math.round(tela.texto.length / 1024)} kB`);

    // ---------------------------------------------------------------- 1 a 6: as verificações do módulo de realidade virtual
    let v = (await pedir(false, '/api/vr')).json;
    ok('1. /api/vr informa a porta HTTPS, os endereços do PC e nenhum celular ligado', v.ok && v.porta === PORTA_VR && v.portaTela === PORTA && Array.isArray(v.ips) && v.conectados === 0, { porta: v.porta, ips: v.ips.map((i) => i.ip), conectados: v.conectados });

    const pag = await pedir(true, '/vr.html');
    const nomes = String((pag.cert && pag.cert.subjectaltname) || ''), de = pag.cert && new Date(pag.cert.valid_from), para = pag.cert && new Date(pag.cert.valid_to);
    ok('2. vr.html sai por HTTPS com o certificado próprio (vale para 127.0.0.1 e para os IPs do PC, dentro da validade)', pag.cod === 200 && /cenaVR/.test(pag.texto) && /127\.0\.0\.1/.test(nomes) && v.ips.every((i) => nomes.includes(i.ip)) && de < new Date() && para > new Date(), `${Math.round(pag.texto.length / 1024)} kB · ${nomes.replace(/IP Address:/g, '')}`);

    const pc = assinar(false, '/api/vr/comandos'); ok('a tela do PC escuta os comandos e as poses', (await pc.pronto) === 200);
    const cel = assinar(true, '/api/vr/eventos?vr=1'); await cel.pronto;
    const pub = await pedir(false, '/api/vr/estado', { metodo: 'POST', corpo: { S: { marca: 4242 }, comandos: true } });
    const chegou = await ate(() => { const e = cel.ultimo('e'); return !!(e && e.S && e.S.marca === 4242); });
    v = (await pedir(false, '/api/vr')).json;
    ok('3. o celular recebe o estado ao vivo por HTTPS e a janela conta 1 celular', pub.cod === 200 && chegou && v.conectados === 1, { ouvintes: pub.json && pub.json.ouvintes, conectados: v.conectados });

    const pose = { id: 'teste01', p: [0.1, 1.65, 0.8], q: [0, 0, 0, 1], fov: 80, modo: 'vr', ponto: 'Visão geral da bancada', comando: 'olhar', painel: false, menu: false, andando: false };
    const rp = await pedir(true, '/api/vr/pose', { metodo: 'POST', corpo: pose });
    const viu = await ate(() => { const l = pc.ultimo('v'); return Array.isArray(l) && l.some((x) => x.id === 'teste01'); });
    const ruim = await pedir(true, '/api/vr/pose', { metodo: 'POST', corpo: { id: 'teste01', p: [0, 1.6], q: [0, 0, 0, 1] } }), semId = await pedir(true, '/api/vr/pose', { metodo: 'POST', corpo: { id: '!', p: [0, 1.6, 0], q: [0, 0, 0, 1] } });
    ok('4. a pose do óculos chega à tela do PC (evento "v"); pose malformada é recusada', rp.cod === 200 && viu && ruim.cod === 400 && semId.cod === 400, { pose: rp.cod, malformada: ruim.cod, semIdentificacao: semId.cod });
    ok('5. mandar pose não vira comando nenhum para a bancada', pc.conta('c') === 0, `${pc.conta('c')} comando(s) na tela do PC`);
    await pedir(true, '/api/vr/pose', { metodo: 'POST', corpo: { id: 'teste01', fim: true } });
    const sumiu = await ate(() => { const l = pc.ultimo('v'); return Array.isArray(l) && !l.some((x) => x.id === 'teste01'); });
    ok('6. quem sai do óculos some da lista na hora', sumiu);

    // ---------------------------------------------------------------- comandos do óculos para a bancada (próprio deste simulador)
    const manda = (c, id = 'teste01') => pedir(true, '/api/vr/comando', { metodo: 'POST', corpo: { id, c } });
    const antes = pc.conta('c'); const pend = manda({ cmd: 'botao', b: 'b1', lixo: 'x' });
    const veio = await ate(() => pc.conta('c') > antes); const ev = pc.ultimo('c');
    if (veio) await pedir(false, '/api/vr/resposta', { metodo: 'POST', corpo: { n: ev.n, ok: true, msg: 'B1 apertado' } });
    const resp = await pend;
    ok('7. B1 pelo óculos chega à tela do PC limpo (só os campos conhecidos, como toque) e a resposta volta ao óculos', veio && JSON.stringify(ev.c) === '{"cmd":"botao","b":"b1","toque":true}' && resp.cod === 200 && resp.json.ok && resp.json.msg === 'B1 apertado', ev && ev.c);

    const permitidos = [{ cmd: 'fonte', ligada: false }, { cmd: 'ajuste', est: 2, campo: 'trim', valor: 0.55 }, { cmd: 'ajuste', est: 3, campo: 'modo', valor: 'D' }, { cmd: 'ajuste', est: 1, campo: 'dset', valor: 120 }, { cmd: 'teach', est: 1 }, { cmd: 'tecla', est: 3, tecla: 'TUNE' }];
    let passaram = 0;
    for (const c of permitidos) { const a = pc.conta('c'), p = manda(c); if (await ate(() => pc.conta('c') > a, 1500)) { await pedir(false, '/api/vr/resposta', { metodo: 'POST', corpo: { n: pc.ultimo('c').n, ok: true } }); if ((await p).cod === 200) passaram++; } else await p; }
    ok('8. passam o disjuntor, o ajuste do sensor (sensibilidade, chave L/D, corte), o Teach e as teclas do amplificador', passaram === permitidos.length, `${passaram} de ${permitidos.length}`);

    const proibidos = [{ cmd: 'fio', de: 'a', para: 'b' }, { cmd: 'instalar', est: 1, id: 'x' }, { cmd: 'exemplo', id: 'separar' }, { cmd: 'programa', nets: [] }, { cmd: 'zerar' }, { cmd: 'limpar' }, { cmd: 'botao', b: 'b3' }, { cmd: 'ajuste', est: 9, campo: 'trim', valor: 0.5 }, { cmd: 'ajuste', est: 1, campo: 'trim', valor: 7 }, { cmd: 'ajuste', est: 1, campo: 'dist', valor: 0.1 }, { cmd: 'tecla', est: 1, tecla: 'RESET' }, null, 'botao'];
    const a9 = pc.conta('c'); let recusados = 0; for (const c of proibidos) if ((await manda(c)).cod === 400) recusados++;
    ok('9. fios, programa, instalar, zerar e valores fora da faixa são recusados e nem chegam à tela do PC', recusados === proibidos.length && pc.conta('c') === a9, `${recusados} de ${proibidos.length} recusados`);
    ok('10. óculos sem identificação é recusado', (await manda({ cmd: 'botao', b: 'b1' }, '!')).cod === 400);

    const des = await pedir(false, '/api/vr/permitir', { metodo: 'POST', corpo: { on: false } });
    const a11 = pc.conta('c'), neg = await manda({ cmd: 'botao', b: 'b1' });
    ok('11. com a chave do professor desligada, o comando é recusado (403) com a frase certa e não chega à tela do PC', des.json && des.json.permitido === false && neg.cod === 403 && /professor desligou/.test(neg.json.msg) && pc.conta('c') === a11, neg.json && neg.json.msg);
    await pedir(false, '/api/vr/permitir', { metodo: 'POST', corpo: { on: true } });

    const a12 = pc.conta('c'); const respostas = await Promise.all(Array.from({ length: 16 }, () => manda({ cmd: 'tecla', est: 3, tecla: 'UP' }, 'rapido01')));
    const c429 = respostas.filter((r) => r.cod === 429).length;
    ok('12. mais de 12 comandos por segundo do mesmo óculos: o excesso é recusado (429)', c429 === 4 && pc.conta('c') - a12 === 12, `${c429} recusados, ${pc.conta('c') - a12} repassados (sem resposta da tela: 504 depois de 2,5 s)`);
    ok('13. se a tela do PC não responde em 2,5 s, o óculos recebe o aviso (504)', respostas.filter((r) => r.cod === 504).length === 12);

    // de outro computador (aqui: outro endereço de origem), ninguém publica estado, muda a chave nem escuta os comandos
    const fora = await pedir(false, '/api/vr/estado', { metodo: 'POST', corpo: { S: { marca: 1 } }, de: '127.0.0.2' });
    if (fora.cod === 0) console.log(`pulado 14. origem de outro computador (este sistema não deixa usar 127.0.0.2: ${fora.erro})`);
    else {
      const f2 = await pedir(false, '/api/vr/permitir', { metodo: 'POST', corpo: { on: false }, de: '127.0.0.2' }), f3 = await pedir(false, '/api/vr/comandos', { de: '127.0.0.2' }), f4 = await pedir(false, '/api/vr/resposta', { metodo: 'POST', corpo: { n: 1, ok: true }, de: '127.0.0.2' }), f5 = await pedir(false, '/', { de: '127.0.0.2' });
      ok('14. de outro computador não se publica estado, não se muda a chave, não se escutam comandos nem se responde por eles (403)', [fora, f2, f3, f4].every((r) => r.cod === 403) && cel.ultimo('e').S.marca === 4242 && (await manda({ cmd: 'teach', est: 1 }, 'outro001')).cod !== 403, [fora.cod, f2.cod, f3.cod, f4.cod]);
      ok('15. a tela aberta de outro computador vem marcada como remota (roda a bancada própria dela, sem realidade virtual)', f5.cod === 200 && /<meta name="sim-servidor" content="remoto">/.test(f5.texto));
    }

    pc.fechar(); await dorme(150);
    const semTela = await manda({ cmd: 'botao', b: 'b2' }, 'semtela1');
    ok('16. sem a tela do simulador aberta no PC, o óculos recebe o aviso (503)', semTela.cod === 503 && /não está aberta/.test(semTela.json.msg), semTela.json && semTela.json.msg);

    cel.fechar(); const zerou = await ate(async () => (await pedir(false, '/api/vr')).json.conectados === 0);
    ok('17. o celular saiu: a janela volta a contar 0', zerou);
  } catch (e) { falhou++; console.log('FALHA erro no teste: ' + (e && e.stack || e)); }
  fechar();
  console.log(`\n${passou + falhou} verificações, ${falhou} falha(s)`);
  process.exit(falhou ? 1 : 0);
})();
