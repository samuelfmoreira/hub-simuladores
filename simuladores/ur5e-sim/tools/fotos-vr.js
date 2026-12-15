// Fotos para ESCOLHER e CONFERIR os pontos de observação da realidade virtual, processo por processo:
//   <processo>-planta.jpg        a célula vista de cima, sem perspectiva, com grade de 1 m, o campo do scanner, o limite para andar
//                                e os pontos numerados (com um traço para onde cada um olha)
//   <processo>-ponto-N.jpg       o que a pessoa vê ao nascer no ponto N
//   <processo>-ponto-N-cima.jpg  o mesmo ponto olhando 55° para cima (teto, coisas penduradas, peças incompletas)
//
// As fotos saem da TELA DO PC, com a câmera posta na cabeça de quem estaria de óculos (o mesmo vista.espelho() do espelho do óculos),
// e são lidas direto do desenho (readPixels). Os pontos vêm do public/js/vr-pontos.js que o simulador está servindo.
//
// Antes: suba o simulador (node server.js) e deixe de pé. Precisa do Playwright e do Google Chrome (só para quem desenvolve; o simulador não usa).
// Uso:   node tools/fotos-vr.js <pasta> [porta da tela, padrão 3010] [processos separados por vírgula, padrão todos] [parado]
//        "parado" fotografa a célula sem ligar o robô (mais rápido). Sem ele, cada processo roda a solução por alguns segundos antes das fotos.
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const fs = require('fs');
const pasta = process.argv[2], porta = Number(process.argv[3]) || 3010, quais = (process.argv[4] || 'pickplace,paletizacao,maquina,visao,cola').split(','), parado = process.argv.includes('parado');
if (!pasta) { console.log('uso: node tools/fotos-vr.js <pasta> [porta] [processos] [parado]'); process.exit(2); }
fs.mkdirSync(pasta, { recursive: true });
const ALTURA = 1.65, CAMPO = 70;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1400, height: 760 } })).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__cena3d && window.__cena3d.vista.pronto(), null, { timeout: 120000 });
  await p.evaluate(() => { document.querySelector('[data-layout="3d"]').click(); document.querySelector('#hud3d').style.display = 'none'; document.querySelector('#botoes3d').style.display = 'none'; document.querySelector('#leg3d').style.display = 'none'; });
  const grava = (n, url) => fs.writeFileSync(`${pasta}/${n}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  await p.evaluate(() => {
    const v = window.__cena3d.vista;
    for (const k of ['qualidade', 'rotulos', 'refs', 'tcp']) v.opcao(k, false);
    // a foto é lida direto do desenho, logo depois de desenhar; "porCima" desenha em 2D sobre ela
    window.fotoCena = (porCima) => { const gl = v.tres.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g2 = cv.getContext('2d'), im = g2.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      g2.putImageData(im, 0, 0); if (porCima) porCima(g2, w, h); return cv.toDataURL('image/jpeg', 0.86); };
  });

  for (const proc of quais) {
    // troca o processo (com a solução carregada) e, se não for "parado", dá a partida de demonstração para a célula ter peças e movimento
    await p.evaluate((id) => { window.__cena3d.vista.parar(false); window.urCmd('processo', { id, modo: 'solucao' }); }, proc);
    await p.waitForFunction((id) => window.__cena3d.vista.geo().processo === id, proc, { timeout: 60000 });
    if (!parado) { await p.evaluate(() => window.urCmd('ajusteRapido', {})); await espera(26000); }
    await espera(1500);
    const dados = await p.evaluate(async () => { const m = await import('/js/vr-pontos.js'), g = window.__cena3d.vista.geo(); return { pontos: m.pontosDe(g.processo), carona: m.caronaDe(g.processo), piso: m.PISO[g.ambiente], campo: m.CAMPO_SCANNER, geo: { nome: g.nome, ambiente: g.ambiente, z0: g.piso } }; });
    await p.evaluate(() => { const v = window.__cena3d.vista; v.parar(true); v.desenhar(3, 50); });

    // ---- planta: câmera sem perspectiva, 3 m acima do piso (o teto fica de fora), olhando para baixo. X do robô para a direita, Y para cima.
    const alt = dados.geo.ambiente === 'laboratorio' ? 11 : 16, centro = dados.geo.ambiente === 'laboratorio' ? [0, -0.8] : [1.2, -2.4];
    const planta = await p.evaluate(([d, alt, centro]) => { const v = window.__cena3d.vista, t = v.tres, T = t.THREE, r = t.renderer, tam = r.getSize(new T.Vector2());
      const meia = alt / 2, asp = tam.x / tam.y, cam = new T.OrthographicCamera(-meia * asp, meia * asp, meia, -meia, 0.01, 100); cam.position.set(centro[0], centro[1], d.geo.z0 + 3); cam.up.set(0, 1, 0); cam.lookAt(centro[0], centro[1], d.geo.z0);
      r.setScissorTest(false); r.setViewport(0, 0, tam.x, tam.y); r.render(t.cena, cam);
      return window.fotoCena((g2, w, h) => { const k = h / alt, X = (x) => w / 2 + (x - centro[0]) * k, Y = (y) => h / 2 - (y - centro[1]) * k, e = w / 1400;
        g2.lineWidth = e; for (let i = -30; i <= 30; i++) { g2.strokeStyle = i % 5 ? 'rgba(0,110,200,.25)' : 'rgba(0,70,160,.65)'; g2.beginPath(); g2.moveTo(X(i), 0); g2.lineTo(X(i), h); g2.stroke(); g2.beginPath(); g2.moveTo(0, Y(i)); g2.lineTo(w, Y(i)); g2.stroke(); }
        g2.lineWidth = 3 * e; g2.strokeStyle = '#e02020'; g2.beginPath(); g2.moveTo(X(0), Y(0)); g2.lineTo(X(1), Y(0)); g2.stroke(); g2.strokeStyle = '#18a030'; g2.beginPath(); g2.moveTo(X(0), Y(0)); g2.lineTo(X(0), Y(1)); g2.stroke();
        g2.font = `700 ${16 * e}px Arial`; g2.fillStyle = '#e02020'; g2.fillText('X', X(1) + 4 * e, Y(0) + 5 * e); g2.fillStyle = '#18a030'; g2.fillText('Y', X(0) - 5 * e, Y(1) - 5 * e);
        g2.fillStyle = '#10233b'; g2.font = `600 ${14 * e}px Arial`; for (let i = -30; i <= 30; i++) { if (!i) continue; g2.fillText(i + ' m', X(i) + 3 * e, 14 * e); g2.fillText(i + ' m', 3 * e, Y(i) - 3 * e); }
        g2.strokeStyle = '#c000c0'; g2.lineWidth = 2 * e; g2.setLineDash([10 * e, 6 * e]); g2.strokeRect(X(d.piso.x0), Y(d.piso.y1), (d.piso.x1 - d.piso.x0) * k, (d.piso.y1 - d.piso.y0) * k); g2.setLineDash([]);
        g2.strokeStyle = '#ff2a2a'; g2.beginPath(); g2.arc(X(d.campo.x), Y(d.campo.y), d.campo.r * k, 0, Math.PI); g2.stroke();
        d.pontos.forEach((q, i) => { if (!q.pos) return; const x = q.pos[0], y = q.pos[1];
          if (q.olha) { const dx = q.olha[0] - x, dy = q.olha[1] - y, n = Math.hypot(dx, dy) || 1, L = Math.min(n, 1.5); g2.strokeStyle = '#d07000'; g2.lineWidth = 3 * e; g2.beginPath(); g2.moveTo(X(x), Y(y)); g2.lineTo(X(x + dx / n * L), Y(y + dy / n * L)); g2.stroke(); }
          g2.fillStyle = '#ffd400'; g2.strokeStyle = '#10233b'; g2.lineWidth = 2 * e; g2.beginPath(); g2.arc(X(x), Y(y), 12 * e, 0, 7); g2.fill(); g2.stroke();
          g2.fillStyle = '#10233b'; g2.font = `700 ${16 * e}px Arial`; g2.textAlign = 'center'; g2.fillText(String(i + 1), X(x), Y(y) + 6 * e); g2.textAlign = 'left'; }); }); }, [dados, alt, centro]);
    grava(`${proc}-planta`, planta);
    console.log(`${proc}: ${dados.geo.nome} (${dados.geo.ambiente}); planta de ${alt} m de altura, grade de 1 m`);
    dados.pontos.forEach((q, i) => console.log(q.segue ? `  ponto ${i + 1}: ${q.nome} (carona: acompanha a ferramenta)` : `  ponto ${i + 1}: ${q.nome}  pos ${q.pos}  olha ${q.olha}${q.alt ? '  alt ' + q.alt : ''}`));

    // ---- cada ponto: a câmera da tela vai para a cabeça de quem estaria ali (olhando para o alvo do ponto, e depois 55° para cima)
    for (let i = 0; i < dados.pontos.length; i++) for (const cima of [0, 55]) {
      const url = await p.evaluate(([pt, cima, d, ALTURA, CAMPO]) => { const v = window.__cena3d.vista, t = v.tres, T = t.THREE; let pos, alvo;     // tudo no "mundo" da realidade virtual (Y para cima), como no vr.js
        if (pt.segue) { const a = v.tcp(); pos = new T.Vector3(a.x + d.carona[0], a.y + d.carona[1], a.z + d.carona[2]); alvo = a.clone(); }
        else { const a = t.paraThree([pt.pos[0], pt.pos[1], 0]), o = t.paraThree([pt.olha[0], pt.olha[1], 0]), y = pt.alt || ALTURA; pos = new T.Vector3(a.x, y, a.z); alvo = new T.Vector3(o.x, y, o.z); }
        const dv = alvo.clone().sub(pos), yaw = Math.atan2(-dv.x, -dv.z), base = pt.segue ? Math.atan2(dv.y, Math.hypot(dv.x, dv.z)) : (pt.baixo || 0);
        const qLocal = new T.Quaternion().setFromEuler(new T.Euler(base + cima * Math.PI / 180, yaw, 0, 'YXZ'));
        t.mundo.updateMatrixWorld(true); const pm = t.mundo.localToWorld(pos.clone()), qm = t.mundo.getWorldQuaternion(new T.Quaternion()).multiply(qLocal);
        v.espelho(null); v.espelho({ p: pm.toArray(), q: qm.toArray(), fov: CAMPO }); v.desenhar(4, 100); const u = window.fotoCena(); v.espelho(null); return u; }, [dados.pontos[i], cima, dados, ALTURA, CAMPO]);
      grava(`${proc}-ponto-${i + 1}${cima ? '-cima' : ''}`, url);
      if (await p.evaluate(() => window.__cena3d.vista.tres.renderer.getContext().isContextLost())) { console.log('FALHA: o navegador de teste perdeu o contexto 3D. Rode de novo.'); await b.close(); process.exit(1); }
    }
  }
  await p.evaluate(() => { window.__cena3d.vista.parar(false); window.urCmd('stop', {}); });
  console.log('erros de página:', erros.length ? erros.join(' | ') : 'nenhum');
  await b.close(); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
