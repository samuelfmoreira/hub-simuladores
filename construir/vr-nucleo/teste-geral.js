// Teste geral do núcleo da realidade virtual num simulador do HUB, com celular IMITADO. O HUB (cópia de trabalho) precisa estar no ar.
// Uso: node teste-geral.js <id do simulador> [pasta das fotos] [url do HUB]
// Confere: janela do QR Code sem controle; teclado do PC anda, vira e dá meia-volta; tecla C abre a mesa; cada página da mesa; um item acionado.
const pw = require('/opt/npm-tools/node_modules/playwright'), path = require('path'), fs = require('fs');
const ID = process.argv[2], FOTOS = process.argv[3] || '/tmp/geral', H = process.argv[4] || 'http://localhost:4010'; fs.mkdirSync(FOTOS, { recursive: true });
let n = 0, f = 0, LENTO = 1;   /* LENTO: cena pesada no desenho por software desta máquina (1 a 2 quadros por segundo): as esperas esticam */ const ok = (c, t) => { n++; if (!c) f++; console.log((c ? '  ok    ' : '  FALHA ') + t); return c; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), ate = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms * LENTO) { try { if (await fn()) return true; } catch (e) { /* tenta de novo */ } await espera(150); } return false; };
const J = async (u, o) => (await fetch(u, o && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) })).json();
const GANCHO = `
window.__n = { nucleo, m: () => { const e = nucleo.mesa.estado(), P = e.M && e.M.paginas[e.pag]; return { pag: e.pag, foco: e.foco, aberta: e.aberta, ok: e.M ? e.M.ok : null, aviso: e.aviso, paginas: e.M ? e.M.paginas.map((p) => p.nome) : null, itens: P ? P.itens : [], ids: nucleo.mesa.lista() }; },
  no(id) { const c = nucleo.mesa.centro(id); if (!c) return false; const h = new THREE.Vector3(); cabeca.getWorldPosition(h); if (rig.parent) { rig.parent.updateWorldMatrix(true, false); rig.parent.worldToLocal(c); rig.parent.worldToLocal(h); }   /* o corpo pode estar dentro de um grupo girado (UR5e) */ const dx = c.x - h.x, dy = c.y - h.y, dz = c.z - h.z; olharYaw = Math.atan2(-dx, -dz) - rig.rotation.y; olharPitch = Math.atan2(dy, Math.hypot(dx, dz)); return true; },
  cima() { olharPitch = 0.5; }, corpo: () => rig.rotation.y * 180 / Math.PI };`;
(async () => {
  const est = await J(H + '/api/estado'), s = est.simuladores.find((x) => x.id === ID); if (!s) { console.log('simulador desconhecido'); process.exit(2); }
  const porta = s.web ? s.web.porta : s.porta, S = 'http://localhost:' + porta; console.log(`${ID} ${s.versao} · porta ${porta}`);
  await J(`${H}/api/sim/${ID}/iniciar`, {}); ok(await ate(() => fetch(S + '/').then((r) => r.ok), 20000), 'o HUB inicia o simulador');
  const b = await pw.chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-certificate-errors'] });
  try {
    const cp = await b.newContext({ viewport: process.env.PEQ ? { width: 1000, height: 620 } : { width: 1440, height: 860 } }), pc = await cp.newPage(); pc.setDefaultTimeout(60000); const ePC = []; pc.on('pageerror', (e) => ePC.push(e.message));
    await pc.goto(S); await ate(() => pc.evaluate(() => !!document.querySelector('#btVR')), 30000); await espera(5000);
    await pc.evaluate(() => document.querySelector('#btVR').click()); await espera(800);
    const radios = await pc.evaluate(() => [...document.querySelectorAll('input[name=vrComando]')].map((r) => r.value)); ok(radios.join() === 'olhar,pc', 'janela do QR Code: só "pelo olhar" e "por este PC" (' + radios + ')');
    const txt = await pc.evaluate(() => document.querySelector('#vrFundo').innerText); ok(!/controle bluetooth|joystick|bluetooth|icade/i.test(txt), 'a janela não fala mais de controle Bluetooth');
    await pc.evaluate(() => document.querySelector('input[name=vrComando][value=pc]').click()); await ate(() => pc.evaluate(() => /comando=pc/.test(document.querySelector('#vrUrl').textContent)), 10000); await espera(400);
    ok(await pc.evaluate(() => ['#vrPC', '#vrPCm', '#vrPCconf'].every((q) => document.querySelector(q) && !document.querySelector(q).hidden)), 'aparecem "Usar só o teclado", "Usar o teclado e o mouse" e "Configurar"');
    const url = (await pc.evaluate(() => document.querySelector('#vrUrl').textContent)).trim(); ok(/^https:\/\/.+comando=pc/.test(url), 'endereço do celular: ' + url); await pc.screenshot({ path: path.join(FOTOS, ID + '-janela.jpg'), type: 'jpeg', quality: 80 });
    const u = new URL(url); u.hostname = '127.0.0.1';
    const cc = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }), p = await cc.newPage(); p.setDefaultTimeout(90000);
    const eC = []; p.pose = null; p.acoes = []; p.on('pageerror', (e) => eC.push(e.message)); p.on('request', (r) => { if (/vr\/pose/.test(r.url())) { try { p.pose = JSON.parse(r.postData()); } catch (e) { /* outra coisa */ } } });
    p.on('response', async (r) => { if (/vr\/acao/.test(r.url())) p.acoes.push(r.status()); });
    await p.route(/\/vr\.js(\?.*)?$/, async (r) => { const q = await r.fetch(); let t = await q.text(); const fim = t.lastIndexOf('\n})(');   /* página em script comum (bancada CFW500): o gancho entra dentro da função, quando o núcleo chegar */
      if (/^\s*(\/\*[\s\S]*?\*\/\s*)?\(function \(g\) \{/.test(t) && fim > 0) t = t.slice(0, fim) + '\n  const __iv = setInterval(() => { if (!nucleo) return; clearInterval(__iv); const THREE = T;' + GANCHO + ' }, 50);' + t.slice(fim); else t += GANCHO;
      await r.fulfill({ response: q, body: t }); });
    await p.goto(u.href); ok(await ate(() => p.evaluate(() => { const b = document.querySelector('#btMono'); return b && !b.disabled; }), 60000), 'a página do celular carrega a cena');
    const prep = await p.evaluate(() => document.querySelector('#preparo').innerText); ok(!/joystick|bluetooth|icade|pelo controle/i.test(prep) && /Pelo computador/.test(prep), 'a tela de preparo do celular: olhar ou computador, sem controle'); await p.screenshot({ path: path.join(FOTOS, ID + '-preparo.jpg'), type: 'jpeg', quality: 80 });
    await pc.evaluate(() => document.querySelector('#vrPC').click()); ok(await ate(() => pc.evaluate(() => { const q = document.querySelector('.pc-barra'); return q && !q.hidden && q.getBoundingClientRect().width > 100; })), 'no PC, a barra "Comandando o óculos" aparece');
    await ate(() => p.evaluate(() => !!window.__n), 20000); await p.setViewportSize(process.env.PEQ ? { width: 420, height: 200 } : { width: 760, height: 360 }); await p.click('#btMono'); ok(await ate(() => p.pose && p.pose.comando === 'pc', 15000), 'o celular entrou no modo pelo computador'); await espera(1500);
    const qps = async (pg) => pg.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; if (performance.now() - t > 3000) r(Math.round(n / 3 * 10) / 10); else requestAnimationFrame(f); }; requestAnimationFrame(f); })); { const qc = await qps(p), qp = await qps(pc); if (Math.min(qc, qp) < 4) LENTO = 4; console.log(`        quadros por segundo aqui (desenho por software): celular ${qc} · PC ${qp}${LENTO > 1 ? ' · esperas 4 vezes mais longas' : ''}`); }
    const dist = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);   /* cada simulador manda a pose nos eixos dele: vale a distância inteira */ let a = p.pose, andou = false, tecla = ''; for (const k of ['ArrowUp', 'ArrowDown']) { if (andou) break; tecla = k; await pc.keyboard.down(k); andou = await ate(() => dist(a.p, p.pose.p) > 0.25, 9000); await pc.keyboard.up(k); await espera(600); }   /* se houver um obstáculo logo à frente, vale andar para trás */
    ok(andou, `${tecla === 'ArrowUp' ? 'seta para cima' : 'seta para baixo (havia um obstáculo à frente)'} anda (${dist(a.p, p.pose.p).toFixed(2)} m)`);
    await espera(1500); a = p.pose; await espera(1200); ok(dist(a.p, p.pose.p) < 0.03, 'soltou, parou');
    let g0 = await p.evaluate(() => window.__n.corpo()); await pc.keyboard.press('v'); ok(await ate(async () => Math.abs(Math.abs((await p.evaluate(() => window.__n.corpo())) - g0) - 180) < 2), 'V vira de costas');
    g0 = await p.evaluate(() => window.__n.corpo()); await pc.keyboard.press('ArrowRight', { delay: 20 }); ok(await ate(async () => Math.abs(Math.abs((await p.evaluate(() => window.__n.corpo())) - g0) - 30) < 2), 'seta para o lado vira 30 graus');
    ok(await ate(async () => { const m = await p.evaluate(() => window.__n.m()); return m.paginas && m.paginas.length > 0 && m.ok !== false; }, 15000), 'a mesa de comandos chega ao celular: ' + JSON.stringify((await p.evaluate(() => window.__n.m())).paginas));
    await pc.keyboard.press('c'); ok(await ate(async () => (await p.evaluate(() => window.__n.m())).aberta), 'C abre a mesa'); await espera(900);
    const m0 = await p.evaluate(() => window.__n.m());
    for (let i = 0; i < m0.paginas.length; i++) {
      if (i) { await ate(async () => { await p.evaluate((k) => window.__n.no('#p' + k), i); await espera(250); return (await p.evaluate(() => window.__n.m())).foco === '#p' + i; }); await pc.keyboard.press('Space'); if (!await ate(async () => (await p.evaluate(() => window.__n.m())).pag === i)) console.log('        (não trocou de página) ' + JSON.stringify(await p.evaluate(() => { const m = window.__n.m(); return { foco: m.foco, pag: m.pag, ids: m.ids, aberta: m.aberta }; }))); await espera(700); }
      await p.evaluate(() => window.__n.no(window.__n.m().ids.find((x) => x[0] !== '#') || '#x')); await espera(900); const m = await p.evaluate(() => window.__n.m());
      console.log(`        página "${m0.paginas[i]}": ` + m.itens.map((x) => `${x.txt}${x.val ? ' [' + x.val + ']' : ''}${x.hab === false ? ' (desabilitado)' : ''}`).join(' · ')); ok(m.itens.length > 0, `página "${m0.paginas[i]}" com ${m.itens.length} itens`);
      await p.screenshot({ path: path.join(FOTOS, `${ID}-mesa${i}.jpg`), type: 'jpeg', quality: 82 });
    }
    // aciona um item (o pedido em ACIONAR, ou o primeiro habilitado da página atual)
    const mm = await p.evaluate(() => window.__n.m()), pede = process.env.ACIONAR, it = mm.itens.find((x) => x.hab !== false && x.tipo !== 'txt' && (!pede || x.id === pede));
    if (it) { const id = it.tipo === 'num' ? it.id + '+' : it.id; await ate(async () => { await p.evaluate((k) => window.__n.no(k), id); await espera(250); return (await p.evaluate(() => window.__n.m())).foco === id; }); const k = p.acoes.length; await pc.keyboard.press('Space', { delay: 150 }); ok(await ate(() => p.acoes.length > k && p.acoes[k] === 200), `acionar "${it.txt}" pela mesa: a tela do PC recebe o comando`); await espera(1200); await p.screenshot({ path: path.join(FOTOS, `${ID}-acionou.jpg`), type: 'jpeg', quality: 82 }); }
    await pc.keyboard.press('c'); await espera(500); ok(!eC.length && !ePC.length, 'sem erro de página ' + [...eC, ...ePC].slice(0, 3).join(' | '));
  } catch (e) { f++; console.log('  FALHA  parou: ' + e.message.slice(0, 400)); }
  await b.close(); await J(`${H}/api/sim/${ID}/parar`, {}).catch(() => {}); console.log(`${ID}: ${n} verificações, ${f} falha(s)`); process.exit(f ? 1 : 0);
})();
