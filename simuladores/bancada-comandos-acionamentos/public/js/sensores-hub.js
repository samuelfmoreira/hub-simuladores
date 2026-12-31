/* Laboratório de Acionamentos - modelos 3D dos sensores de presença, em escala real, feitos para a Bancada de sensores do HUB do Samuel (kit3d.js e sensores3d.js)
 * e trazidos para cá como estão. SIM.kitSensores(THREE) devolve o kit: corpoSensor, amplificador de fibra, refletor, garrafa e os materiais. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; let pronto = null;
  SIM.kitSensores = (THREE) => { if (pronto) return pronto;
    // Modelos 3D dos sensores do catálogo, em escala real (medidas das folhas de dados): carcaça com cantos arredondados,
    // tampa da lente, lentes, janela dos indicadores, trimpot com fenda, chave, furos com bucha metálica, rosca de verdade
    // nos cilíndricos, porcas, conector M12 e cabo. A face de detecção fica na origem, olhando para -Z.
    // São modelos feitos por código para estudo, não o CAD do fabricante: confira detalhes finos na folha de dados.

    function criarSensores(K, CORES) {
      const { M, mat, malha, caixa, caixaR, cil, tubo, torno, textura, led } = K;   // eslint-disable-line no-unused-vars
      const F = (cor, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: 0.45, metalness: 0 }, o));
      const m = {
        pbt: F(0x1a1b1d, { roughness: 0.52, clearcoat: 0.15, clearcoatRoughness: 0.5 }), pbtCinza: F(0x34383c, { roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
        azul: F(0x0e5aa3, { roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.35 }), painel: F(0xc4c8c6, { roughness: 0.45 }),
        lenteVerm: F(0x4a0709, { roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }), lentePreta: F(0x09090b, { roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
        domo: F(0x7a1014, { roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.01, transparent: true, opacity: 0.8 }), domoEsc: F(0x1a0406, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85 }),
        janela: F(0xaab4ba, { roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.38, depthWrite: false }), janelaAmbar: F(0xe9dfae, { roughness: 0.15, transparent: true, opacity: 0.6 }),
        niquel: M(0xcdc8b8, { metalness: 1, roughness: 0.27 }), inox: M(0xd6d9dc, { metalness: 1, roughness: 0.2 }), latao: M(0xc9a548, { metalness: 1, roughness: 0.3 }), inoxFosco: M(0xc6c1b2, { metalness: 1, roughness: 0.34 }),
        pvc: M(0x3a3e42, { roughness: 0.62 }), pvcPreto: M(0x141516, { roughness: 0.55 }), furo: M(0x050506, { roughness: 0.9 }), creme: M(0xe6e0c6, { roughness: 0.45 }), branco: M(0xecece6, { roughness: 0.4 }),
        cinzaEsc: F(0x2a2d31, { roughness: 0.45 }), cinzaMed: F(0x6c7276, { roughness: 0.45 }),
      };
      /** Impresso com fundo transparente (texto gravado a laser ou tampografado), desenhado a k pontos por milímetro. */
      const impr = (wmm, hmm, fn, k = 24) => textura((g, W, H) => { g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center'; fn(g, W, H); }, Math.round(wmm * k), Math.round(hmm * k));
      const decal = (t, w, h, x, y, z, pai, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = false; pai.add(o); return o; };
      /** Impressão em corpo redondo: a etiqueta acompanha a curva do cilindro (eixo z), lida ao longo do comprimento. Plana, ela ficava no ar nas beiradas. */
      const decalCurvo = (t, comp, arco, R, zc, pai) => { const geo = new THREE.PlaneGeometry(comp, arco, 1, 16), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const px = p.getX(i), a = p.getY(i) / R - 0.6; p.setXYZ(i, -R * Math.sin(a), R * Math.cos(a), zc - px); }       /* virada uns 35° para o lado, onde dá para ler */ geo.computeVertexNormals();
        const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.castShadow = false; pai.add(o); return o; };
      const texto = (g, t, px, x, y, cor = '#f2f2ee', peso = 700, larg) => { g.font = `${peso} ${px}px Arial, Helvetica, sans-serif`; g.fillStyle = cor; g.fillText(t, x, y, larg); };
      const cache = {};
      const marca = (s, clara = true) => { const k = s.modelo + clara; return cache[k] || (cache[k] = impr(18, 9, (g, W, H) => { const c = clara ? '#f2f2ee' : '#16181a'; texto(g, s.fab.toUpperCase(), H * 0.5, W / 2, H * 0.32, c, 800, W - 8); texto(g, s.modelo.split(' ')[0].replace(/-2416.*/, ''), H * 0.26, W / 2, H * 0.76, c, 600, W - 8); })); };
      /** Furo de fixação passante (atravessa o corpo no eixo X) com bucha metálica dos dois lados. */
      const furoX = (g, y, z, larg, r, bucha) => { cil(r, larg + 0.0003, m.furo, 0, y, z, 'x', g, 16); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(r + 0.00022, 0.00022, 8, 24), bucha); a.position.set(s * (larg / 2 + 0.00005), y, z); a.rotation.y = Math.PI / 2; g.add(a); } };
      /** Rosca métrica de verdade (hélice, com crista, fundo e flancos). Eixo em Z, de z0 a z1. De longe vira um cilindro com a rosca desenhada, senão o passo de 1 mm treme na tela. */
      function rosca(g, r, z0, z1, passo, material) {
        const h = passo * 0.6, perfil = [[0, r], [0.14, r], [0.5, r - h], [0.64, r - h], [1, r]], N = 48, voltas = Math.ceil((z1 - z0) / passo) + 1, pos = [], nor = [], idx = [];
        for (let v = -1; v < voltas; v++) for (let s = 0; s < 4; s++) { const [f0, r0] = perfil[s], [f1, r1] = perfil[s + 1], dz = (f1 - f0) * passo, dr = r1 - r0, c = Math.hypot(dz, dr), nr = dz / c, nz = -dr / c; if (z0 + (v + f1 + 1) * passo < z0 || z0 + (v + f0) * passo > z1) continue;
          const b = pos.length / 3; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, co = Math.cos(a), se = Math.sin(a); for (const [f, rr] of [[f0, r0], [f1, r1]]) { pos.push(co * rr, se * rr, Math.max(z0, Math.min(z1, z0 + (v + f + i / N) * passo))); nor.push(co * nr, se * nr, nz); } }
          for (let i = 0; i < N; i++) { const q = b + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx);
        const perto = new THREE.Group(), longe = new THREE.Group(), lod = new THREE.LOD(); malha(geo, material, 0, 0, 0, perto);
        for (const z of [z0, z1]) cil(r - h, 0.0002, material, 0, 0, z, 'z', perto, 40);
        cil(r - h * 0.45, z1 - z0, matRoscaLonge(material), 0, 0, (z0 + z1) / 2, 'z', longe, 40); lod.addLevel(perto, 0); lod.addLevel(longe, 0.55); g.add(lod); return lod;
      }
      const roscaLonge = new Map(); function matRoscaLonge(m0) { if (!roscaLonge.has(m0)) { const c = m0.clone(); c.roughness = 0.42; c.color.multiplyScalar(0.86); roscaLonge.set(m0, c); } return roscaLonge.get(m0); }
      /** Porca sextavada com o chanfro de 30° nos cantos. ap = metade da medida da chave. */
      function porca(g, ap, z, esp, material, furo) {
        const N = 72, rc = ap * 0.97, tg = 0.36, e = esp / 2, R = (a) => { const q = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return ap / Math.cos(q); }, pos = [], p = (r, a, zz) => [Math.cos(a) * r, Math.sin(a) * r, zz], tri = (A, B, C) => pos.push(...A, ...B, ...C);
        for (let i = 0; i < N; i++) { const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, r0 = R(a0 + 1e-9), r1 = R(a1 - 1e-9), q0 = e - (r0 - rc) * tg, q1 = e - (r1 - rc) * tg;
          tri(p(r0, a0, -q0), p(r1, a1, -q1), p(r1, a1, q1)); tri(p(r0, a0, -q0), p(r1, a1, q1), p(r0, a0, q0));
          tri(p(r0, a0, q0), p(r1, a1, q1), p(rc, a1, e)); tri(p(r0, a0, q0), p(rc, a1, e), p(rc, a0, e)); tri(p(r0, a0, -q0), p(rc, a0, -e), p(rc, a1, -e)); tri(p(r0, a0, -q0), p(rc, a1, -e), p(r1, a1, -q1));
          tri(p(rc, a0, e), p(rc, a1, e), p(furo, a1, e)); tri(p(rc, a0, e), p(furo, a1, e), p(furo, a0, e)); tri(p(rc, a0, -e), p(furo, a0, -e), p(furo, a1, -e)); tri(p(rc, a0, -e), p(furo, a1, -e), p(rc, a1, -e)); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.computeVertexNormals(); return malha(geo, material, 0, 0, z, g);
      }
      /** Arruela dentada (trava): anel fino com dentes na volta. */
      function arruela(g, r1, r2, z, esp, material) {
        const s = new THREE.Shape(), D = 18; for (let i = 0; i < D; i++) for (const [f, r] of [[0.02, r1], [0.1, r2], [0.62, r2], [0.7, r1]]) { const a = ((i + f) / D) * Math.PI * 2; if (!i && f === 0.02) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: false }); geo.translate(0, 0, -esp / 2); return malha(geo, material, 0, 0, z, g);
      }
      /** Cabo com alívio de tração: sai de p0 na direção dir e passa pelos pontos dados. */
      let comCabo = true;
      function cabo(g, p0, pts, r, matCabo = m.pvc, dir = [0, -1, 0]) { g.userData.saidaCabo = { p: p0, d: dir, r }; if (comCabo) tubo([p0, ...pts], r, matCabo, g, 10); }
      /** Lente: calota de vidro sobre a tampa. */
      const lente = (g, r, x, y, z, escura) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14), escura ? m.domoEsc : m.domo); o.scale.z = 0.22; o.position.set(x, y, z); g.add(o);
        if (!escura) { const n = new THREE.Mesh(new THREE.CircleGeometry(r * 0.2, 16), new THREE.MeshBasicMaterial({ color: 0xff6a55, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); n.position.set(x, y, z - r * 0.24); n.rotation.y = Math.PI; n.visible = false; g.add(n); o.userData.nucleo = n; } const a = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.05, 6, 32), m.furo); a.position.set(x, y, z - 0.00005); g.add(a); return o; };
      /** Alça invisível em volta de um controle, para dar para clicar e arrastar no 3D (o trimpot tem 4 mm). */
      const matAlca = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      function alca(g, pai, x, y, z, r, tipo, extra) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), matAlca); o.position.set(x, y, z); o.castShadow = false; o.userData.alca = Object.assign({ tipo }, extra); pai.add(o); (g.userData.alcas = g.userData.alcas || []).push(o); return o; }
      /** LED SMD: deitado no topo do corpo (w em X, h em Z) ou, com frente = true, na face da frente. */
      const ledChip = (cor, w, h, x, y, z, g, frente = false) => { const o = new THREE.Mesh(frente ? new THREE.BoxGeometry(w, h, 0.0005) : new THREE.BoxGeometry(w, 0.0006, h), new THREE.MeshStandardMaterial({ color: 0x4a4d50, emissive: cor, emissiveIntensity: 0, roughness: 0.25 })); o.position.set(x, y, z); o.userData.cor = cor; g.add(o); return o; };

      // ---------------------------------------------------------------- Omron E3Z e Keyence PZ-G: 10,8 x 31 x 20 mm
      function retangular(s, soEmissor, g, leds, partes) {
        const e3z = s.familia === 'E3Z', W = 0.0108, H = 0.031, D = 0.02, corpo = e3z ? m.pbt : m.pbtCinza, bucha = m.inox;
        caixaR(W, H, D, 0.0016, corpo, 0, 0, D / 2, g);
        caixaR(W - 0.0014, 0.0225, 0.0014, 0.0011, m.lenteVerm, 0, 0.0025, -0.0001, g);                                         // tampa da lente em acrílico vermelho
        if (s.tipo !== 'barreira') { leds.em = lente(g, 0.0031, 0, 0.0075, -0.0008, false); lente(g, 0.0031, 0, -0.0015, -0.0008, true); partes.push(['Lente do emissor', [0, 0.0075, -0.0009]], ['Lente do receptor', [0, -0.0015, -0.0009]]); }
        else { const l = lente(g, 0.0038, 0, 0.003, -0.0008, !soEmissor); if (soEmissor) leds.em = l; partes.push([soEmissor ? 'Lente do emissor' : 'Lente do receptor', [0, 0.003, -0.0009]]); }
        for (const y of [0.0127, -0.0127]) furoX(g, y, 0.0155, W, 0.0016, bucha);
        partes.push(['Furos de fixação M3 (25,4 mm entre centros)', [W / 2, 0.0127, 0.0155]]);
        caixaR(0.0088, 0.0016, 0.0078, 0.0006, m.janela, 0, H / 2 + 0.0003, 0.0052, g).castShadow = false;                        // janela dos indicadores
        if (!soEmissor) {
          leds.op = ledChip(CORES.laranja, 0.0026, 0.0018, -0.0021, H / 2 + 0.0002, 0.0052, g); leds.est = ledChip(CORES.verde, 0.0026, 0.0018, 0.0021, H / 2 + 0.0002, 0.0052, g);
          partes.push([`LED laranja: ${e3z ? 'operação' : 'saída'}`, [-0.0021, H / 2 + 0.001, 0.0052]], ['LED verde: estabilidade', [0.0021, H / 2 + 0.001, 0.0052]]);
          if (s.leds.some((l) => l.id === 'rx')) { leds.rx = ledChip(CORES.vermelho, 0.002, 0.0014, 0, -0.0118, -0.0007, g, true); partes.push(['LED vermelho: luz recebida', [0, -0.0118, -0.0006]]); }
          cil(0.0023, 0.0012, m.furo, 0, H / 2 + 0.0001, 0.0122, 'y', g, 20); cil(0.002, 0.0014, m.creme, 0, H / 2 + 0.0004, 0.0122, 'y', g, 20);                 // trimpot de 1 volta, com fenda
          const tp = new THREE.Group(); tp.position.set(0, H / 2 + 0.0011, 0.0122); g.add(tp); caixa(0.0005, 0.0004, 0.0034, m.furo, 0, 0, 0, tp); caixa(0.0007, 0.0005, 0.001, M(0xc62828), 0, 0, -0.0012, tp);
          caixaR(0.0034, 0.001, 0.0044, 0.0004, m.furo, 0, H / 2 + 0.0001, 0.0168, g); const ch = caixa(0.002, 0.0012, 0.0018, m.branco, 0, H / 2 + 0.0008, 0.0158, g);       // chave L·ON / D·ON
          g.userData.ctrl = { trim: tp, chave: ch }; alca(g, g, 0, H / 2 + 0.0012, 0.0118, 0.0027, 'trim'); alca(g, g, 0, H / 2 + 0.0012, 0.0172, 0.0023, 'chave');
          decal(impr(9, 5, (c, Wc, Hc) => { texto(c, 'MIN', Hc * 0.3, Wc * 0.16, Hc * 0.35, '#d9d9d2', 700); texto(c, 'MAX', Hc * 0.3, Wc * 0.84, Hc * 0.35, '#d9d9d2', 700); }), 0.0096, 0.0052, 0, H / 2 + 0.00006, 0.0128, g, 0, -Math.PI / 2);
          partes.push(['Trimpot de sensibilidade (1 volta)', [0, H / 2 + 0.0012, 0.0122]], ['Chave L·ON / D·ON', [0, H / 2 + 0.0012, 0.0162]]);
        } else { leds.pw = ledChip(e3z ? CORES.vermelho : CORES.laranja, 0.003, 0.0018, 0, H / 2 + 0.0002, 0.0052, g); partes.push(['LED de alimentação', [0, H / 2 + 0.001, 0.0052]]); }
        for (const s2 of [-1, 1]) decal(marca(s), 0.0156, 0.0078, s2 * (W / 2 + 0.00006), 0.0005, 0.0092, g, s2 * Math.PI / 2);
        { const o = torno([[0.0001, 0], [0.0031, 0], [0.0031, 0.002], [0.0024, 0.0075], [0.0001, 0.0075]], m.pvcPreto, 0, -H / 2, 0.0155, g, 20); o.rotation.x = Math.PI; }   // prensa-cabo moldado
        cabo(g, [0, -H / 2 - 0.006, 0.0155], [[0, -0.035, 0.018], [0.004, -0.05, 0.03]], 0.0019);
        partes.push([soEmissor ? 'Cabo de 2 fios: marrom e azul' : 'Cabo de 3 fios: marrom, azul e preto', [0, -0.03, 0.017]]);
        g.userData.dims = { w: W, h: H, d: D, centro: [0, 0, D / 2], furos: { y: 0.0127, z: 0.0155, r: 0.0027 } }; g.userData.fimCabo = { p: [0.004, -0.05, 0.03], r: 0.0019 };
      }

      // ---------------------------------------------------------------- SICK W16: 20 x 55,7 x 42 mm, conector M12
      function w16(s, soEmissor, g, leds, partes) {
        const W = 0.02, H = 0.0557, D = 0.042;
        caixaR(W, H, D, 0.0034, m.azul, 0, 0, D / 2, g);
        caixaR(W - 0.0026, 0.045, 0.0014, 0.0026, m.lentePreta, 0, 0.0025, -0.0001, g);                                           // tela frontal
        if (s.tipo === 'barreira') { const l = lente(g, 0.0062, 0, 0.008, -0.0008, !soEmissor); if (soEmissor) leds.em = l; partes.push([soEmissor ? 'Lente do emissor (PinPoint LED vermelho)' : 'Lente do receptor', [0, 0.008, -0.001]]); }
        else { leds.em = lente(g, 0.0056, 0, 0.0135, -0.0008, false); lente(g, 0.0056, 0, -0.0035, -0.0008, true); partes.push(['Lente do emissor (PinPoint LED vermelho)', [0, 0.0135, -0.001]], ['Lente do receptor', [0, -0.0035, -0.001]]); }
        for (const y of [0.0205, -0.0205]) furoX(g, y, 0.0345, W, 0.0022, m.inox);
        partes.push(['Furos de fixação M4', [W / 2, -0.0205, 0.0345]]);
        caixaR(W - 0.003, 0.0016, 0.034, 0.0008, m.painel, 0, H / 2 + 0.0002, 0.022, g);                                         // painel de operação no topo
        if (!soEmissor) {
          caixaR(0.0136, 0.0012, 0.0036, 0.0005, m.janela, 0, H / 2 + 0.0012, 0.0095, g).castShadow = false;
          leds.bp = [0, 1, 2, 3].map((i) => ledChip(CORES.azul, 0.0024, 0.0018, -0.0048 + i * 0.0032, H / 2 + 0.0011, 0.0095, g));
          cil(0.0046, 0.0034, m.cinzaEsc, 0, H / 2 + 0.0026, 0.0205, 'y', g, 28); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; caixa(0.0005, 0.003, 0.0005, m.furo, Math.cos(a) * 0.0047, H / 2 + 0.0026, 0.0205 + Math.sin(a) * 0.0047, g); }
          const tp = new THREE.Group(); tp.position.set(0, H / 2 + 0.0044, 0.0205); g.add(tp); caixa(0.0008, 0.0005, 0.0052, m.painel, 0, 0, 0, tp); caixa(0.001, 0.0006, 0.0014, M(0xe8a200), 0, 0, -0.0026, tp); g.userData.ctrl = { teach: tp }; alca(g, g, 0, H / 2 + 0.003, 0.0205, 0.0062, 'teach');
          leds.pw = ledChip(CORES.verde, 0.0028, 0.0018, -0.0042, H / 2 + 0.0011, 0.0335, g); leds.luz = ledChip(CORES.amarelo, 0.0028, 0.0018, 0.0042, H / 2 + 0.0011, 0.0335, g);
          partes.push(['BluePilot: LEDs azuis de alinhamento e de ajuste', [0, H / 2 + 0.0016, 0.0095]], [s.ajuste === 'teach-turn' ? 'Teach-Turn: gira e aperta para ajustar' : 'Elemento de ajuste', [0, H / 2 + 0.0046, 0.0205]], ['LED verde: alimentação', [-0.0042, H / 2 + 0.0016, 0.0335]], ['LED amarelo: luz recebida', [0.0042, H / 2 + 0.0016, 0.0335]]);
        } else { leds.pw = ledChip(CORES.verde, 0.0028, 0.0018, 0, H / 2 + 0.0011, 0.0335, g); partes.push(['LED verde: alimentação', [0, H / 2 + 0.0016, 0.0335]]); }
        for (const s2 of [-1, 1]) decal(marca(s), 0.03, 0.015, s2 * (W / 2 + 0.00006), 0.002, 0.019, g, s2 * Math.PI / 2);
        decal(impr(16, 9, (c, Wc, Hc) => { c.fillStyle = '#d9dcda'; c.fillRect(0, 0, Wc, Hc); texto(c, s.modelo.split(' ')[0], Hc * 0.2, Wc / 2, Hc * 0.22, '#16181a', 700, Wc - 8); texto(c, 'DC 10 ... 30 V   100 mA', Hc * 0.17, Wc / 2, Hc * 0.52, '#16181a', 400, Wc - 8); texto(c, s.saida === 'PP' ? 'push-pull  PNP / NPN' : s.saida, Hc * 0.17, Wc / 2, Hc * 0.8, '#16181a', 400, Wc - 8); }), 0.016, 0.009, -(W / 2 + 0.00006), -0.017, 0.015, g, -Math.PI / 2);
        // conector M12 macho no corpo e o conector fêmea do cabo, com porca recartilhada
        const yc = -H / 2, zc = 0.032, base = new THREE.Group(); base.position.set(0, yc, zc); base.rotation.x = Math.PI / 2; g.add(base);   // o eixo Z do grupo aponta para baixo
        cil(0.0072, 0.004, m.azul, 0, 0, 0.002, 'z', base, 28); rosca(base, 0.006, 0.004, 0.012, 0.001, m.niquel);
        cil(0.0074, 0.011, m.pvcPreto, 0, 0, 0.0145, 'z', base, 28); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; caixa(0.0007, 0.0007, 0.0098, m.cinzaEsc, Math.cos(a) * 0.0075, Math.sin(a) * 0.0075, 0.0145, base); }
        { const o = torno([[0.0001, 0], [0.0062, 0], [0.0058, 0.006], [0.0036, 0.019], [0.0001, 0.019]], m.pvcPreto, 0, 0, 0.02, base, 24); o.rotation.x = Math.PI / 2; }
        cabo(g, [0, yc - 0.039, zc], [[0, -0.09, 0.034], [0.006, -0.105, 0.045]], 0.0025);
        partes.push(['Conector M12 de 4 pinos (1 marrom, 2 branco, 3 azul, 4 preto)', [0, yc - 0.014, zc]]);
        g.userData.dims = { w: W, h: H, d: D, centro: [0, 0, D / 2], furos: { y: 0.0205, z: 0.0345, r: 0.0036 } }; g.userData.fimCabo = { p: [0.006, -0.105, 0.045], r: 0.0025 };
      }

      // ---------------------------------------------------------------- cilíndricos roscados (indutivos M12/M18/M30 e capacitivos M18/M30) e o E2K-C25 liso de 34 mm
      function cilindrico(s, g, leds, partes) {
        const r = { M12: 0.006, M18: 0.009, M30: 0.015 }[s.rosca] || 0.017, passo = s.rosca === 'M12' ? 0.001 : s.rosca === 'M18' ? 0.001 : 0.0015;
        const comp = s.rosca === 'M12' ? 0.05 : s.rosca === 'M18' ? 0.06 : 0.082, capac = s.tipo === 'capacitivo', liso = s.familia === 'E2K';
        const ZP = 0.031, corFace = s.fab === 'SICK' ? 0x0e5aa3 : capac ? 0x3c4146 : 0xe0700f, face = F(corFace, { roughness: 0.42, clearcoat: 0.2 }), z0 = 0.0006;
        if (liso) { cil(r, comp - 0.012, F(0x2e3236, { roughness: 0.5 }), 0, 0, comp / 2 - 0.004, 'z', g, 48); cil(r * 0.995, 0.004, face, 0, 0, 0.002, 'z', g, 48); decalCurvo(marca(s), 0.03, 0.015, r + 0.00012, 0.022, g); }
        else { rosca(g, r, 0.004, comp - 0.012, passo, m.niquel); cil(r - passo * 0.6, 0.0042, face, 0, 0, 0.0021 + z0, 'z', g, 40); }
        cil(r * (liso ? 0.96 : 0.86), 0.0008, face, 0, 0, liso ? -0.0002 : 0.0004, 'z', g, 48);
        partes.push([`Face sensora (${capac ? 'eletrodo' : 'bobina e ferrite'} atrás da tampa)`, [0, 0, 0]]);
        if (!liso) {
          const ap = { M12: 0.0085, M18: 0.012, M30: 0.018 }[s.rosca], af = ap * 1.155, esp = s.rosca === 'M30' ? 0.005 : 0.004; for (const s2 of [-1, 1]) { porca(g, ap, ZP + s2 * (0.0024 + esp / 2), esp, m.niquel, r * 0.9); arruela(g, ap * 1.08, ap * 1.17, ZP + s2 * 0.0019, 0.0007, m.inoxFosco); }      // chave 17, 24 e 36 mm; as porcas apertam uma chapa de 3 mm
          partes.push([`Rosca ${s.rosca} x ${String(passo * 1000).replace('.', ',')} com duas porcas e arruelas dentadas`, [0, af * 0.9, ZP + 0.0043]]);
        } else partes.push(['Corpo liso de 34 mm (fixa com abraçadeira)', [0, r, comp * 0.3]]);
        const rb = liso ? r * 0.998 : r - passo * 0.62; cil(rb, 0.0081, liso ? F(0x2e3236, { roughness: 0.5 }) : m.inoxFosco, 0, 0, comp - 0.00795, 'z', g, 48);           // trecho liso de trás: termina onde começa o anel do LED
        { const mA = new THREE.MeshPhysicalMaterial({ color: 0xd9cf9c, roughness: 0.22, clearcoat: 0.6, emissive: CORES[s.leds[0].cor], emissiveIntensity: 0 }), an = cil(rb * 0.985, 0.0039, mA, 0, 0, comp - 0.00195, 'z', g, 48); an.userData.cor = CORES[s.leds[0].cor]; an.userData.apagado = 0xd9cf9c; an.userData.forca = 0.55; leds.op = an; }   /* anel do LED: acende na volta toda */ partes.push([`LED ${s.leds[0].cor}: saída (visível em toda a volta)`, [0, r * 0.9, comp - 0.002]]);
        cil(r * 0.9, 0.0016, m.pvcPreto, 0, 0, comp + 0.0007, 'z', g, 40);
        if (capac) { cil(0.0021, 0.0016, m.furo, r * 0.5, r * 0.45, comp + 0.0012, 'z', g, 14); cil(0.0017, 0.0018, m.latao, r * 0.5, r * 0.45, comp + 0.0014, 'z', g, 14); { const tp = new THREE.Group(); tp.position.set(r * 0.5, r * 0.45, comp + 0.0024); g.add(tp); caixa(0.003, 0.0004, 0.0005, m.furo, 0, 0, 0, tp); g.userData.ctrl = { pot: tp }; alca(g, g, r * 0.5, r * 0.45, comp + 0.003, 0.004, 'pot'); } partes.push(['Potenciômetro de sensibilidade (multivoltas)', [r * 0.5, r * 0.45, comp + 0.0024]]); }
        { const o = torno([[0.0001, 0], [r * 0.6, 0], [r * 0.55, 0.004], [0.0032, 0.013], [0.0001, 0.013]], m.pvcPreto, 0, 0, comp + 0.0016, g, 24); o.rotation.x = Math.PI / 2; }
        cabo(g, [0, 0, comp + 0.013], [[0, -0.004, comp + 0.03], [0.004, -0.03, comp + 0.05]], 0.0023, m.pvc, [0, 0, 1]);
        partes.push([`Cabo: ${s.fios.map((f) => f.cor).join(', ')}`, [0, -0.004, comp + 0.03]]);
        g.userData.dims = { w: r * 2, h: r * 2, d: comp, centro: [0, 0, comp / 2], redondo: s.rosca || '34 mm', placa: liso ? null : ZP, abracadeira: liso ? comp * 0.66 : null }; g.userData.fimCabo = { p: [0.004, -0.03, comp + 0.05], r: 0.0023 };
      }

      // ---------------------------------------------------------------- ponta de fibra óptica E32 (o amplificador fica à parte)
      function fibra(s, g, leds, partes) {
        const difusa = s.tipo === 'fibra-difusa', r = difusa ? 0.003 : 0.002, passo = difusa ? 0.00075 : 0.0007, comp = 0.015;
        rosca(g, r, 0.0008, comp, passo, m.niquel); cil(r - passo * 0.6, 0.001, m.niquel, 0, 0, 0.0005, 'z', g, 24);
        leds.em = malha(new THREE.CircleGeometry(r * 0.42, 16), new THREE.MeshStandardMaterial({ color: 0x4a4d50, emissive: CORES.vermelho, emissiveIntensity: 0, roughness: 0.2 }), 0, 0, -0.00005, g, false); leds.em.rotation.y = Math.PI; leds.em.userData.cor = 0xff6a5a;
        for (const s2 of [-1, 1]) { porca(g, r * 1.55, 0.009 + s2 * 0.00305, 0.0022, m.niquel, r * 0.85); arruela(g, r * 1.62, r * 1.85, 0.009 + s2 * 0.00172, 0.0004, m.inox); }
        cil(r * 0.75, 0.006, m.pvcPreto, 0, 0, comp + 0.003, 'z', g, 16);
        partes.push([`Ponta da fibra ${s.cabeca} (${difusa ? 'M6: emite e recebe pela mesma ponta' : 'M4: uma ponta emite, a outra recebe'})`, [0, 0, 0]], ['Porcas de fixação', [0, r * 1.75, 0.0085]]);
        g.userData.dims = { w: r * 2, h: r * 2, d: comp, centro: [0, 0, comp / 2], redondo: difusa ? 'M6' : 'M4', placa: 0.009 };
      }

      /** Corpo do sensor. Em userData: leds, partes (pontos com nome), dims (medidas) e fimCabo. */
      function corpoSensor(s, soEmissor = false, semCabo = false) {
        const g = new THREE.Group(), leds = {}, partes = []; comCabo = !semCabo;
        if (s.corpo === 'retangular') retangular(s, soEmissor, g, leds, partes); else if (s.corpo === 'w16') w16(s, soEmissor, g, leds, partes); else if (s.corpo === 'cilindro') cilindrico(s, g, leds, partes); else fibra(s, g, leds, partes);
        if (leds.em && !leds.em.userData.cor) {                                         // a lente do emissor "acende" quando o sensor está alimentado (só para luz visível)
          const base = leds.em.material; leds.em.material = base.clone(); leds.em.material.emissive = new THREE.Color(s.visivel ? 0xff2a1a : 0x000000); leds.em.material.emissiveIntensity = 0; leds.em.userData.lente = true; leds.em.userData.visivel = !!s.visivel;
        }
        g.userData.leds = leds; g.userData.partes = partes; return g;
      }
      /** Põe o trimpot, a chave L/D, o Teach-Turn e o potenciômetro na posição do ajuste da estação (e = estação, s = modelo). */
      function ajustar(obj, e, s) {
        const c = obj && obj.userData.ctrl; if (!c || !e) return;
        if (c.trim) c.trim.rotation.y = -(e.trim - 0.5) * Math.PI * 1.5;                                                     // 270 graus de MIN a MAX
        if (c.chave) c.chave.position.z = e.modo === 'D' ? 0.0178 : 0.0158;
        if (c.teach && s && s.dn) c.teach.rotation.y = -((e.dset - (s.dmin || 0)) / Math.max(1, s.dn - (s.dmin || 0)) - 0.5) * Math.PI * 1.5;
        if (c.pot) c.pot.rotation.z = e.cap * Math.PI * 6;
      }
      /** Acende ou apaga a lente do emissor. */
      function emissor(o, on) { if (!o) return; o.material.emissiveIntensity = on ? (o.userData.lente ? 0.12 : 2.2) : 0; if (o.userData.nucleo) o.userData.nucleo.visible = on && o.userData.visivel; }

      // ---------------------------------------------------------------- amplificador de fibra Omron E3X-HD num pedaço de trilho DIN
      function amplificador(pai, x, y, z, semCabo = false) {
        comCabo = !semCabo; const a = new THREE.Group(); a.position.set(x, y, z); pai.add(a);
        caixa(0.05, 0.001, 0.035, mat.zinco, 0, -0.0178, 0, a); for (const s of [-1, 1]) { caixa(0.05, 0.0065, 0.001, mat.zinco, 0, -0.0206, s * 0.0135, a); caixa(0.05, 0.001, 0.004, mat.zinco, 0, -0.0238, s * 0.0155, a); }   // trilho DIN de 35 mm
        caixaR(0.01, 0.031, 0.071, 0.0014, m.pbt, 0, 0, 0, a); caixa(0.0102, 0.006, 0.02, m.cinzaEsc, 0, -0.0145, 0.004, a);                                    // corpo e garra do trilho
        const pivo = new THREE.Group(); pivo.position.set(0, 0.0153, 0.0275); a.add(pivo); caixaR(0.0096, 0.0022, 0.047, 0.0008, m.janela, 0, 0.0011, -0.0235, pivo).castShadow = false;                    // tampa transparente basculante, com a dobradiça do lado do cabo
        const cv = document.createElement('canvas'); cv.width = 240; cv.height = 60; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
        const visor = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.0075), new THREE.MeshBasicMaterial({ map: tx })); visor.rotation.order = 'YXZ'; visor.rotation.set(-Math.PI / 2, Math.PI / 2, 0); visor.position.set(0, 0.01556, 0.0085); a.add(visor);
        const cores = [0x6b7378, 0x6b7378, 0x6b7378, 0x6b7378, 0x2f7fd6];
        for (let i = 0; i < 5; i++) caixaR(0.004, 0.001, 0.003, 0.0003, F(cores[i], { roughness: 0.4 }), -0.0016, 0.0158, -0.0098 - i * 0.004, a);
        decal(impr(30, 3, (c, Wc, Hc) => { ['▲', '▼', 'MODE', 'L/D', 'TUNE'].forEach((t, i) => texto(c, t, Hc * 0.7, Wc * (0.1 + i * 0.2), Hc / 2, '#d9d9d2', 700, Wc * 0.18)); }), 0.02, 0.002, 0.0028, 0.01556, -0.0178, a, 0, -Math.PI / 2).rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        const op = ledChip(CORES.laranja, 0.003, 0.0018, 0, 0.0157, 0.0285, a);
        for (const s of [-1, 1]) decal(impr(30, 8, (c, Wc, Hc) => { texto(c, 'OMRON', Hc * 0.5, Wc * 0.3, Hc / 2, '#f2f2ee', 800); texto(c, 'E3X-HD', Hc * 0.4, Wc * 0.74, Hc / 2, '#f2f2ee', 600); }), 0.03, 0.008, s * 0.00506, 0.002, 0.006, a, s * Math.PI / 2);
        caixaR(0.0096, 0.012, 0.006, 0.001, m.cinzaMed, 0, 0.004, -0.0375, a); caixa(0.006, 0.004, 0.004, m.cinzaEsc, 0, 0.0125, -0.0385, a);                   // trava das fibras (alavanca)
        for (const yy of [0.004, -0.004]) cil(0.0012, 0.001, m.furo, 0, yy, -0.0406, 'z', a, 12);
        { const o = torno([[0.0001, 0], [0.003, 0], [0.0026, 0.003], [0.002, 0.009], [0.0001, 0.009]], m.pvcPreto, 0, -0.002, 0.0355, a, 16); o.rotation.x = Math.PI / 2; }
        cabo(a, [0, -0.002, 0.044], [[0, -0.004, 0.058], [0.004, -0.02, 0.07]], 0.0019, m.pvc, [0, 0, 1]);
        alca(a, a, 0, 0.0185, 0.012, 0.0075, 'tampa'); ['UP', 'DOWN', 'MODE', 'LD', 'TUNE'].forEach((t, i) => alca(a, a, -0.0016, 0.0162, -0.0098 - i * 0.004, 0.0021, 'tecla', { tecla: t }));
        const amp = { grupo: a, op, cv, tx, chave: '', alcas: a.userData.alcas, aberta: false, tampa(v) { amp.aberta = v; pivo.rotation.x = v ? 1.75 : 0; }, partes: [['Display duplo: limiar (verde) e nível de luz recebida (vermelho)', [0, 0.0166, 0.0085]], ['Teclas ▲ ▼ MODE L/D TUNE', [0, 0.0164, -0.018]], ['LED OUT (laranja)', [0, 0.0166, 0.0285]], ['Entrada das duas fibras com trava', [0, 0, -0.0406]], ['Trilho DIN de 35 mm', [0.02, -0.0178, 0]], ['Cabo: marrom, azul e preto', [0, -0.004, 0.058]]] };
        amp.mostrar = (ligado, limiar, nivel, tune) => {
          const ch = ligado ? `${limiar}|${tune ? 't' : nivel}` : 'x'; if (ch === amp.chave) return; amp.chave = ch;
          const g = cv.getContext('2d'); g.fillStyle = '#040506'; g.fillRect(0, 0, 240, 60);
          if (ligado) { g.font = 'italic 700 44px Consolas, "Courier New", monospace'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.shadowBlur = 8; g.shadowColor = '#35d04a'; g.fillStyle = '#4be860'; g.fillText(String(limiar), 114, 32); g.shadowColor = '#ff3b30'; g.fillStyle = '#ff5a4c'; g.fillText(tune ? '2Pnt' : String(nivel), 232, 32); g.shadowBlur = 0; }
          tx.needsUpdate = true;
        };
        amp.mostrar(false); for (const o of amp.alcas) o.userData.alca.amp = amp;
        return amp;
      }

      // ---------------------------------------------------------------- refletor prismático (tipo E39-R1: 59,9 x 40,3 x 7,5 mm)
      const texPrisma = textura((g, W, H) => { g.fillStyle = '#d9cf7a'; g.fillRect(0, 0, W, H); const a = 9, h = a * 0.866;
        for (let j = -1; j < H / h + 1; j++) for (let i = -1; i < W / a + 1; i++) { const x = i * a + (j % 2 ? a / 2 : 0), y = j * h; for (let k = 0; k < 3; k++) { const a0 = (k / 3) * 6.283 - 1.571, a1 = ((k + 1) / 3) * 6.283 - 1.571; g.fillStyle = ['#fff8c8', '#e6da86', '#b9aa4c'][k]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a0) * a * 0.58, y + Math.sin(a0) * a * 0.58); g.lineTo(x + Math.cos((a0 + a1) / 2) * a * 0.58, y + Math.sin((a0 + a1) / 2) * a * 0.58); g.lineTo(x + Math.cos(a1) * a * 0.58, y + Math.sin(a1) * a * 0.58); g.closePath(); g.fill(); } } }, 256, 256);
      function refletor(pai, x, y, z) {
        const r = new THREE.Group(); r.position.set(x, y, z); pai.add(r);
        caixaR(0.0403, 0.0599, 0.0075, 0.003, F(0xdedfd8, { roughness: 0.4 }), 0, 0, -0.00375, r);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.0345, 0.046), F(0xffffff, { map: texPrisma, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, metalness: 0.25 })); p.position.set(0, 0, 0.0003); r.add(p);
        for (const yy of [-0.0262, 0.0262]) { cil(0.0019, 0.0078, m.furo, 0, yy, -0.00375, 'z', r, 14); const a = new THREE.Mesh(new THREE.TorusGeometry(0.0022, 0.0003, 6, 18), m.cinzaMed); a.position.set(0, yy, 0.0001); r.add(a); }
        return r;
      }
      return { corpoSensor, amplificador, refletor, emissor, ajustar, matSensor: m, impr, decal, textoImpresso: texto };
    }
    // Kit de modelagem 3D da bancada: texturas feitas em canvas, materiais, peças básicas (perfil de alumínio, caixa de
    // cantos arredondados, tubo, torneado) e os modelos dos sensores em escala real. É usado pela cena da bancada e pela
    // janela "Sensor em detalhe", cada uma com o seu próprio kit (cada renderizador tem os seus materiais). Os sensores ficam em sensores3d.js.

    const CORES_LED = { laranja: 0xff8a1e, verde: 0x35d04a, amarelo: 0xffd21e, vermelho: 0xff3b30, azul: 0x2f8bff };

    function criarKit(raiz) {
      // ---------------------------------------------------------------- texturas
      function textura(desenha, w = 256, h = 256, rep = null) {
        const c = document.createElement('canvas'); c.width = w; c.height = h; desenha(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
        return t;
      }
      let semente = 7; const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };   // ruído sempre igual
      const ruido = (g, W, H, n, a, claro = 255) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${claro},${claro},${claro},${rnd() * a})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); } };
      const escovado = (cor, rep) => textura((g, W, H) => { g.fillStyle = cor; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const v = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.05})`; g.fillRect(0, rnd() * H, W, 1); } }, 64, 256, rep);
      const tex = {
        piso: textura((g, W, H) => { g.fillStyle = '#aeb3ae'; g.fillRect(0, 0, W, H); ruido(g, W, H, 9000, 0.10); ruido(g, W, H, 9000, 0.10, 40); }, 512, 512, [10, 10]),
        correia: textura((g, W, H) => { g.fillStyle = '#1f4a30'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.05)'; for (let i = -H; i < W; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); g.beginPath(); g.moveTo(i + H, 0); g.lineTo(i, H); g.stroke(); } ruido(g, W, H, 1500, 0.06); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 3, H); }, 256, 64, [10, 1]),
        papelao: textura((g, W, H) => { g.fillStyle = '#b48d5c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { const c = rnd() > 0.5; g.fillStyle = `rgba(${c ? 90 : 230},${c ? 60 : 200},${c ? 20 : 140},${rnd() * 0.10})`; g.fillRect(rnd() * W, rnd() * H, 30 + rnd() * 60, 1); } g.fillStyle = 'rgba(232,214,170,.92)'; g.fillRect(0, H * 0.42, W, H * 0.16); g.strokeStyle = 'rgba(60,40,20,.55)'; g.lineWidth = 3; g.strokeRect(W * 0.62, H * 0.66, W * 0.2, H * 0.22); g.beginPath(); g.moveTo(W * 0.72, H * 0.84); g.lineTo(W * 0.72, H * 0.70); g.lineTo(W * 0.67, H * 0.75); g.moveTo(W * 0.72, H * 0.70); g.lineTo(W * 0.77, H * 0.75); g.stroke(); }, 256, 256),
        rosca: textura((g, W, H) => { g.fillStyle = '#c9c5b6'; g.fillRect(0, 0, W, H); for (let i = 0; i < H; i += 4) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, i, W, 1.4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, i + 2, W, 1); } }, 16, 64, [1, 14]),
        canaleta: textura((g, W, H) => { g.fillStyle = '#a3aaad'; g.fillRect(0, 0, W, H); g.fillStyle = '#5c6367'; for (let i = 4; i < W; i += 16) g.fillRect(i, H * 0.28, 7, H * 0.72); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, W, 2); }, 128, 32, [8, 1]),
        furos: textura((g, W, H) => { g.fillStyle = '#cdd1cd'; g.fillRect(0, 0, W, H); ruido(g, W, H, 600, 0.05, 0); g.fillStyle = '#9ea39f'; for (let x = 8; x < W; x += 16) for (let y = 8; y < H; y += 16) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }, 128, 128, [5, 6]),
        galvanizado: textura((g, W, H) => { g.fillStyle = '#b4b9ba'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 8 + rnd() * 26, v = rnd() > 0.5 ? 255 : 60; g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.05})`; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rnd(); g.lineTo(x + Math.cos(a) * r * (0.6 + rnd() * 0.6), y + Math.sin(a) * r * (0.6 + rnd() * 0.6)); } g.fill(); } }, 512, 512, [2, 2.5]),
        rotuloGarrafa: textura((g, W, H) => { g.fillStyle = '#eaf4fb'; g.fillRect(0, 0, W, H); g.fillStyle = '#1565ad'; g.fillRect(0, 0, W, H * 0.16); g.fillRect(0, H * 0.84, W, H * 0.16); for (let k = 0; k < 2; k++) { const x0 = k * W / 2; g.fillStyle = '#1565ad'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText('ÁGUA', x0 + W / 4, H * 0.55); g.font = '14px Arial'; g.fillText('mineral natural · 500 ml', x0 + W / 4, H * 0.74); } }, 512, 96),
        etiquetaCaixa: textura((g, W, H) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181a'; g.font = '700 16px Arial'; g.fillText('LOTE 2412', 8, 20); g.font = '11px Arial'; g.fillText('PEÇA DE TESTE · 1 UN', 8, 36); let x = 8; while (x < W - 10) { const w = 1 + Math.floor(rnd() * 3); g.fillRect(x, 46, w, 30); x += w + 1 + Math.floor(rnd() * 3); } }, 160, 104),
        refletor: textura((g, W, H) => { g.fillStyle = '#efe6a2'; g.fillRect(0, 0, W, H); for (let j = 0; j < H; j += 9) for (let i = 0; i < W; i += 10) { const x = i + (Math.round(j / 9) % 2 ? 5 : 0); const gr = g.createRadialGradient(x, j, 0.5, x, j, 5); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(1, '#c4b45a'); g.fillStyle = gr; g.beginPath(); g.arc(x, j, 4.6, 0, 7); g.fill(); } }, 128, 128),
      };
      /** Etiqueta com texto (plaquetas, nomes impressos nos aparelhos). linhas = [[texto, tamanho, peso], ...]; tamanho até 1 = fração da altura. */
      function rotuloTex(linhas, w, h, fundo, tinta, opt = {}) {
        const k = 256 / Math.max(w, h);
        return textura((g, W, H) => { g.fillStyle = fundo; g.fillRect(0, 0, W, H); if (opt.faixa) { g.fillStyle = opt.faixa; g.fillRect(0, H - 6, W, 6); } g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
          linhas.forEach(([t, tam, peso], i) => { g.font = `${peso || 700} ${Math.round(tam <= 1 ? tam * H : tam)}px Arial, Helvetica, sans-serif`; g.fillText(t, W / 2, (H / (linhas.length + 1)) * (i + 1) + 1, W - 6); }); }, Math.max(32, Math.round(w * k)), Math.max(16, Math.round(h * k)));
      }

      // ---------------------------------------------------------------- materiais
      const M = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.6, metalness: 0.0 }, o));
      const mat = {
        alu: M(0xd9dcda, { metalness: 0.85, roughness: 0.34, map: escovado('#e4e6e4', [1, 3]) }), aluEsc: M(0x30353a, { metalness: 0.3, roughness: 0.6 }),
        aco: M(0xc5c9cc, { metalness: 0.95, roughness: 0.26 }), inox: M(0xd9dde0, { metalness: 1, roughness: 0.14 }), zinco: M(0xb8bcbc, { metalness: 0.9, roughness: 0.42 }),
        preto: M(0x16181a, { roughness: 0.5 }), borracha: M(0x1a1b1d, { roughness: 0.92 }), plastEsc: M(0x2b2f33, { roughness: 0.42 }), plastCinza: M(0xd5d8d6, { roughness: 0.5 }),
        cabo: M(0x4a4e52, { roughness: 0.65 }), caboPreto: M(0x151618, { roughness: 0.55 }), ral: M(0xcbd0cc, { roughness: 0.65 }), lente: M(0x4a0d10, { roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.92 }),
        niquel: M(0xd2cebf, { metalness: 0.95, roughness: 0.25, map: tex.rosca }), latao: M(0xc8a84a, { metalness: 0.95, roughness: 0.3 }), azulSick: M(0x1565ad, { roughness: 0.38 }),
        pu: M(0x1e63c9, { roughness: 0.35, transparent: true, opacity: 0.9 }), vidro: M(0xdfe9ee, { roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
      };

      // ---------------------------------------------------------------- peças básicas
      function malha(geo, m, x, y, z, pai = raiz, sombra = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; pai.add(o); return o; }
      /** Sextavados e oitavados têm faces planas: sem isto a luz é espalhada de uma face para a outra e a peça parece torcida. */
      function facetar(g, seg) { if (seg > 8) return g; const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return f; }
      const caixa = (w, h, d, m, x, y, z, pai) => malha(new THREE.BoxGeometry(w, h, d), m, x, y, z, pai);
      function cil(r, h, m, x, y, z, eixo = 'y', pai = raiz, seg = 28, r2 = r) { const o = malha(facetar(new THREE.CylinderGeometry(r2, r, h, seg), seg), m, x, y, z, pai); if (eixo === 'z') o.rotation.x = Math.PI / 2; if (eixo === 'x') o.rotation.z = Math.PI / 2; return o; }
      /** Geometria de caixa com as arestas arredondadas (carcaças de plástico e de zamak). */
      function geoR(w, h, d, r) {
        const b = Math.min(r * 0.6, d * 0.2, w * 0.2, h * 0.2), W = w - 2 * b, H = h - 2 * b, x = -W / 2, y = -H / 2, q = Math.max(0.0001, r - b), s = new THREE.Shape();
        s.moveTo(x + q, y); s.lineTo(x + W - q, y); s.quadraticCurveTo(x + W, y, x + W, y + q); s.lineTo(x + W, y + H - q); s.quadraticCurveTo(x + W, y + H, x + W - q, y + H); s.lineTo(x + q, y + H); s.quadraticCurveTo(x, y + H, x, y + H - q); s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y);
        const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -(d - 2 * b) / 2);
        // coordenadas de textura de 0 a 1 em cada face (as originais saem em metros e esticavam a textura em ondas)
        const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) / w + 0.5, Y = p.getY(i) / h + 0.5, Z = p.getZ(i) / d + 0.5, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (az >= ax && az >= ay) u.setXY(i, X, Y); else if (ax >= ay) u.setXY(i, Z, Y); else u.setXY(i, X, Z); }
        return g;
      }
      const caixaR = (w, h, d, r, m, x, y, z, pai) => malha(geoR(w, h, d, r), m, x, y, z, pai);
      function tubo(pts, r, m, pai = raiz, seg = 8) { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.35), Math.max(16, pts.length * 10), r, seg), m); o.castShadow = true; pai.add(o); return o; }
      /** Torneado. As quinas do perfil (mais de 30°) ficam vivas: o ponto da quina entra duas vezes e cada lado recebe a sua própria luz. liso = true arredonda tudo (garrafa). */
      function torno(perfilPts, m, x, y, z, pai = raiz, seg = 36, liso = false) {
        if (!liso) { const q = []; perfilPts.forEach((p, i) => { q.push(p); const a = perfilPts[i - 1], b = perfilPts[i + 1]; if (!a || !b) return; const g = Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])), d = Math.min(g, Math.PI * 2 - g); if (d > 0.52) q.push(p); }); perfilPts = q; }
        return malha(new THREE.LatheGeometry(perfilPts.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, x, y, z, pai); }
      function plaqueta(t, w, h, x, y, z, pai = raiz, ry = 0, rx = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); pai.add(o); return o; }
      function led(cor, r, x, y, z, pai, forma = 'esfera') { const m = new THREE.MeshStandardMaterial({ color: 0x4a4d50, emissive: cor, emissiveIntensity: 0, roughness: 0.25 }); const o = new THREE.Mesh(forma === 'esfera' ? new THREE.SphereGeometry(r, 12, 8) : new THREE.BoxGeometry(r * 2.4, r * 1.3, r * 0.6), m); o.position.set(x, y, z); pai.add(o); o.userData.cor = cor; return o; }
      function acende(o, on, forca = 1.7) { if (!o) return; o.material.emissiveIntensity = on ? forca * (o.userData.forca || 1) : 0; o.material.color.setHex(on ? o.userData.cor : o.userData.apagado || 0x4a4d50); }
      /** Perfil de alumínio com canal em T (um risco escuro em cada face comprida). eixo = direção do comprimento. */
      function perfil(sx, sy, comp, eixo, x, y, z, pai = raiz) {
        const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g);
        const dims = eixo === 'x' ? [comp, sy, sx] : eixo === 'y' ? [sx, comp, sy] : [sx, sy, comp];
        caixa(dims[0], dims[1], dims[2], mat.alu, 0, 0, 0, g);
        const risco = (w, h, d, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.aluEsc); o.position.set(px, py, pz); g.add(o); };
        const e = 0.0006, c = comp - 0.004, canais = (lado) => (lado >= 0.07 ? [-lado / 4, lado / 4] : [0]);
        if (eixo === 'x') { for (const o of canais(sy)) { risco(c, 0.008, e, 0, o, sx / 2); risco(c, 0.008, e, 0, o, -sx / 2); } for (const o of canais(sx)) { risco(c, e, 0.008, 0, sy / 2, o); risco(c, e, 0.008, 0, -sy / 2, o); } }
        else if (eixo === 'y') { for (const o of canais(sx)) { risco(0.008, c, e, o, 0, sy / 2); risco(0.008, c, e, o, 0, -sy / 2); } for (const o of canais(sy)) { risco(e, c, 0.008, sx / 2, 0, o); risco(e, c, 0.008, -sx / 2, 0, o); } }
        else { for (const o of canais(sx)) { risco(0.008, e, c, o, sy / 2, 0); risco(0.008, e, c, o, -sy / 2, 0); } for (const o of canais(sy)) { risco(e, 0.008, c, sx / 2, o, 0); risco(e, 0.008, c, -sx / 2, o, 0); } }
        const f = 0.0008, tampa = eixo === 'x' ? [0.003, sy + f, sx + f] : eixo === 'y' ? [sx + f, 0.003, sy + f] : [sx + f, sy + f, 0.003];        // um pouco maiores que o perfil: no mesmo tamanho as duas superfícies brigavam e piscavam
        for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(...tampa), mat.plastEsc); o.position.set(eixo === 'x' ? s * comp / 2 : 0, eixo === 'y' ? s * comp / 2 : 0, eixo === 'z' ? s * comp / 2 : 0); g.add(o); }
        return g;
      }
      const parafuso = (x, y, z, pai, eixo = 'y', r = 0.004) => cil(r, 0.003, mat.zinco, x, y, z, eixo, pai, 6);

      /** Ambiente claro para os metais refletirem (uma "sala" com luminárias). */
      function ambiente(renderer, cena) {
        const sala = new THREE.Scene(), b = (w, h, d, cor, x, y, z, lado = THREE.FrontSide) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: cor, side: lado })); o.position.set(x, y, z); sala.add(o); };
        b(12, 7, 12, 0xa9aeaa, 0, 2, 0, THREE.BackSide); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, 1.5); b(7, 0.1, 2.2, 0xffffff, 0, 5.2, -1.8); b(0.1, 3, 6, 0xf4f6f2, -5.6, 2.5, 0); b(0.1, 2.5, 5, 0xdfe8f2, 5.6, 2.8, 0); b(8, 3, 0.1, 0xecede8, 0, 2.6, 5.6); b(12, 0.1, 12, 0x6f746e, 0, -1.3, 0);
        const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(sala, 0.035).texture; pm.dispose();
      }
      /** Garrafa PET de 500 ml (65 x 173 mm), montada no grupo g com o fundo em y = -h/2. O rótulo é uma luva ABERTA por fora da garrafa:
       *  sem tampas, senão o desenho do rótulo aparece como um disco dentro dela. Usada na esteira e no estúdio. */
      const perfilGarrafa = [[0.0001, 0.0075], [0.008, 0.0071], [0.015, 0.0056], [0.0205, 0.0028], [0.0235, 0.0009], [0.0255, 0.0005], [0.0275, 0.0009], [0.0302, 0.0032], [0.0318, 0.0068], [0.0325, 0.012], [0.0325, 0.05], [0.0305, 0.058], [0.0325, 0.066], [0.0325, 0.105], [0.028, 0.125], [0.018, 0.142], [0.0128, 0.15], [0.0128, 0.163]];
      function garrafa(g, h, cheia) {
        const y0 = -h / 2, pet = new THREE.MeshPhysicalMaterial({ color: 0xcfe9f4, roughness: 0.06, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 });
        torno(perfilGarrafa, pet, 0, y0, 0, g, 64, true);
        for (const yy of [0.0525, 0.1055]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.0325, 0.0005, 6, 48), pet); a.rotation.x = Math.PI / 2; a.position.y = y0 + yy; g.add(a); }      // frisos da garrafa: anéis, não discos
        const luva = (r, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.032, 48, 1, true), m); o.position.y = y0 + 0.0855; g.add(o); return o; };
        luva(0.0329, M(0xffffff, { map: tex.rotuloGarrafa, roughness: 0.5 })).castShadow = true;                                                    // frente do rótulo, impressa
        luva(0.03285, new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.7, side: THREE.BackSide }));                                     // verso do rótulo, branco, visto através da garrafa
        const azul = M(0x1565ad, { roughness: 0.4 }); cil(0.0145, 0.014, azul, 0, y0 + 0.166, 0, 'y', g, 28); cil(0.0155, 0.003, azul, 0, y0 + 0.1565, 0, 'y', g, 28);
        { const est = M(0x124f88); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; caixa(0.0012, 0.012, 0.0012, est, Math.cos(a) * 0.0147, y0 + 0.166, Math.sin(a) * 0.0147, g); } }
        if (cheia) torno(perfilGarrafa.slice(0, 15).map(([r, y]) => [Math.max(0.0001, r - 0.0012), y + 0.0012]).concat([[0.0262, 0.1262], [0.0001, 0.1262]]), new THREE.MeshPhysicalMaterial({ color: 0x4f9ddc, roughness: 0.05, transparent: true, opacity: 0.62, depthWrite: false, clearcoat: 1 }), 0, y0, 0, g, 64);
        g.traverse((o) => { if (o.isMesh && o.material.transparent) o.castShadow = false; });
      }
      const pontos = {}, texPonto = (cor) => pontos[cor] || (pontos[cor] = textura((g, W, H) => { const c = new THREE.Color(cor).getStyle().replace('rgb(', 'rgba(').replace(')', ''), gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.24, 'rgba(255,255,255,1)'); gr.addColorStop(0.42, c + ',1)'); gr.addColorStop(0.66, c + ',.85)'); gr.addColorStop(1, c + ',0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, 64, 64));
      /** Luz andando de A até B: pontos que correm em fila. Desenho didático (na vida real não se vê a luz andar). mover(A, B, tempo, força 0..1). */
      function luzAndando(cor, pai, tam = 0.021, passo = 0.024, n = 40) {
        const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
        const o = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: texPonto(cor), transparent: true, depthWrite: false }));        /* mistura comum: na soma de luz os pontos somem em cima da mesa clara */ o.frustumCulled = false; o.raycast = () => {}; pai.add(o);
        o.mover = (A, B, t, forca) => { const L = A.distanceTo(B); o.visible = forca > 0.02 && L > 0.004; if (!o.visible) return; const q = Math.min(n, Math.max(2, Math.round(L / passo))); geo.setDrawRange(0, q);
          for (let i = 0; i < q; i++) { const k = (i / q + (t * 0.16) / L) % 1; pos[i * 3] = A.x + (B.x - A.x) * k; pos[i * 3 + 1] = A.y + (B.y - A.y) * k; pos[i * 3 + 2] = A.z + (B.z - A.z) * k; } geo.attributes.position.needsUpdate = true; o.material.opacity = forca; };
        return o;
      }
      /** Ondas do campo (indutivo e capacitivo): três anéis que sobem pela meia esfera de detecção, da face até a ponta. */
      function ondasCampo(pai) {
        const g = new THREE.Group(); pai.add(g); const aneis = [0, 1, 2].map(() => { const a = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0x35d04a, transparent: true, opacity: 0, depthWrite: false })); a.raycast = () => {}; g.add(a); return a; });
        g.mover = (raio, t, forca, cor) => { g.visible = forca > 0.02; if (!g.visible) return; aneis.forEach((a, i) => { const k = (t * 0.55 + i / 3) % 1, f = k * Math.PI / 2; a.position.z = -raio * Math.sin(f); a.scale.setScalar(Math.max(0.0002, raio * Math.cos(f))); a.material.opacity = forca * Math.sin(Math.PI * k) * 0.95; a.material.color.setHex(cor); }); };
        return g;
      }
      const kit = { luzAndando, ondasCampo, facetar, THREE, textura, escovado, tex, rotuloTex, M, mat, malha, caixa, cil, geoR, caixaR, tubo, torno, plaqueta, led, acende, perfil, parafuso, ambiente, garrafa };
      return Object.assign(kit, criarSensores(kit, CORES_LED));        // corpoSensor, amplificador, refletor, emissor
    }

    return (pronto = criarKit(new THREE.Group()));
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
