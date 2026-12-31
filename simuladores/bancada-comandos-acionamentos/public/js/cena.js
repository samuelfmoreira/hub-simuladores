/* Laboratório de Acionamentos - cena 3D da bancada (veio da bancada CFW500) (three.js r160, global THREE). Unidades em metros, dispositivos em tamanho real.
 * Painel vertical na altura do operador (componentes entre 1,1 m e 1,75 m do piso); motor e multímetro sobre a mesa. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {};
  const MESA_Y = 0.80, CORES = { preto: 0x1b1b1d, vermelho: 0xc62828, azul: 0x1e56b0, verde: 0x2e8b3d, amarelo: 0xe0b400, cinza: 0x8a9096, branco: 0xe9e9e9, laranja: 0xe06a10 };

  /** vr (opcional) = { leve, pixelRatio }: quem chama é a página do celular (realidade virtual). Nesse caso a cena não desenha nem
   *  ouve o mouse: a página do celular chama atualiza(dt) e desenha ela mesma, um olho de cada vez. */
  SIM.criaCena = function (el, banc, cb, vr) {
    const T = THREE, V3 = T.Vector3, TIPOS = SIM.TIPOS;
    const rvCel = !vr && /[?&]rv=|\/vr\.html/.test(location.pathname + location.search) && matchMedia('(pointer: coarse)').matches;      // celular que veio pelo QR Code: poupa memória e fôlego para os dois olhos
    const renderer = new T.WebGLRenderer({ antialias: !(vr && vr.leve), preserveDrawingBuffer: !vr && !rvCel, powerPreference: 'high-performance' });      // no celular, guardar o desenho custa caro e só serve para foto da tela do PC
    renderer.setPixelRatio(vr ? vr.pixelRatio || 1 : Math.min(g.devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !(vr && vr.leve); renderer.shadowMap.type = T.PCFSoftShadowMap;
    if (SIM.oclusaoPrepara && !(vr && vr.leve)) SIM.oclusaoPrepara(T);
    if (!vr && SIM.cinemaPrepara) SIM.cinemaPrepara(T);
    renderer.localClippingEnabled = true;                     // para o corte do motor aberto
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    el.appendChild(renderer.domElement); const dom = renderer.domElement; renderer.domElement.dataset.gl = '1'; dom.style.touchAction = 'none'; dom.style.display = 'block';
    const scene = new T.Scene(); scene.background = new T.Color(0xe9ece8); const neblina = new T.Fog(0xe9ece8, 7, 16); scene.fog = neblina;
    const cam = new T.PerspectiveCamera(42, 1, 0.02, 40);
    let cine = null; try { cine = !vr && SIM.criaCinema ? SIM.criaCinema(T, renderer, scene, cam) : null; } catch (e) { cine = null; } const prefCine = (() => { try { return localStorage.getItem('lab/cinema'); } catch (e) { return null; } })(); if (cine && (prefCine === '0' || (rvCel && prefCine !== '1'))) cine.on = false;
    // reflexo de estúdio: um ambiente com luminárias, para o metal e o plástico refletirem (no celular, as luzes simples de sempre)
    const LZ = vr && vr.leve ? { h: 2.1, s: 2.3, l: 0.7 } : { h: 0.42, s: 1.95, l: 0.25 };
    if (!(vr && vr.leve)) { const es = new T.Scene(), ee = (w, h, x, y, z, k, cor = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(cor).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
      es.add(new T.Mesh(new T.BoxGeometry(12, 8, 12), new T.MeshBasicMaterial({ color: 0x565c61, side: T.BackSide }))); const ch = new T.Mesh(new T.PlaneGeometry(12, 12), new T.MeshBasicMaterial({ color: 0x3a3936 })); ch.rotation.x = -Math.PI / 2; ch.position.y = -3.9; es.add(ch);
      ee(5, 1, 0, 3.8, 1.5, 8); ee(5, 1, 0, 3.8, 4.5, 5); ee(1.4, 4, -5.6, 1.2, 2.5, 4, 0xf0f6ff); ee(1, 4, 5.6, 1, 3.5, 2.6, 0xfff4e6);
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.025).texture; pm.dispose(); }
    const hemi = new T.HemisphereLight(0xffffff, 0x9aa0a6, LZ.h); scene.add(hemi);
    const sol = new T.DirectionalLight(0xfffaf2, LZ.s); sol.position.set(1.6, 3.6, 3.2); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -1.1, near: 0.5, far: 9 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.01; scene.add(sol);
    const luz2 = new T.DirectionalLight(0xdfe8ff, LZ.l); luz2.position.set(-2.5, 2.2, 2.5); scene.add(luz2);

    // ---------------------------------------------------------------- utilidades de modelagem
    const mats = {};
    const LEVE = !!(vr && vr.leve), semReflexo = (o) => { if (LEVE && o.metalness > 0.3) { o.metalness = 0.3; o.roughness = Math.max(0.4, o.roughness || 0.5); } return o; };     // sem o reflexo de estúdio, metal puro ficaria preto
    const mat = (cor, o) => { const k = cor + JSON.stringify(o || {}); return mats[k] || (mats[k] = new T.MeshStandardMaterial(semReflexo(Object.assign({ color: cor, roughness: 0.6, metalness: 0.05 }, o)))); };
    const aco = mat(0xb9bec4, { metalness: 0.75, roughness: 0.35 }), preto = mat(0x1d1f22, { roughness: 0.5 }), invis = new T.MeshBasicMaterial({ visible: false });
    const som = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
    const caixa = (w, h, d, m) => som(new T.Mesh(new T.BoxGeometry(w, h, d), m));
    const cil = (r, h, m, seg = 28, r2) => som(new T.Mesh(new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg), m));
    const cz = (r, h, m, seg, r2) => { const c = cil(r, h, m, seg, r2); c.rotation.x = Math.PI / 2; return c; };     // cilindro com o eixo para a frente (z)
    const poe = (pai, filho, x = 0, y = 0, z = 0) => { filho.position.set(x, y, z); pai.add(filho); return filho; };
    const tela = (wpx, hpx) => { const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; };
    /** textura desenhada em milímetros, origem no centro, y para cima invertido (canvas) */
    const placaTex = (wmm, hmm, des, esc = 3) => { const k = tela(Math.round(wmm * esc), Math.round(hmm * esc)); k.x.scale(esc, esc); k.x.translate(wmm / 2, hmm / 2); k.x.textBaseline = 'middle'; k.x.textAlign = 'center'; des(k.x); k.t.needsUpdate = true; return k.t; };
    const txt = (x, s, px, cx, cy, cor = '#1c2530', peso = 700) => { x.font = `${peso} ${px}px Arial, Helvetica, sans-serif`; x.fillStyle = cor; x.fillText(s, cx, cy); };
    const plano = (w, h, tex, o) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.55 }, o)));

    const P3 = SIM.criaPecas3D(T, { mat, placaTex, txt, leve: LEVE });
    // sombra de contato: escurece de leve em volta do que encosta (placa no painel, máquina na mesa). Uma textura só, esticada
    const contM = (() => { const k = tela(128, 128), x = k.x; x.clearRect(0, 0, 128, 128); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 20; x.fillStyle = '#000'; x.shadowOffsetX = 300; for (let i = 0; i < 2; i++) x.fillRect(-300 + 21, 21, 86, 86); k.t.needsUpdate = true; return new T.MeshBasicMaterial({ map: k.t, transparent: true, depthWrite: false, opacity: 0.62, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); })();
    const contato = (w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w * 1.42, h * 1.42), contM); m.renderOrder = 1; m.raycast = () => {}; m.geometry.computeBoundingSphere(); m.geometry.boundingBox = new T.Box3(new V3(), new V3()); return m; };
    /** sombra impressa no pé do aparelho e dos bornes, na própria placa do módulo (x e y em mm; e = pontos por mm) */
    const peSombra = (x, X, Y, w, h, b, a, red, e = 4) => { x.save(); x.shadowColor = `rgba(16,20,24,${a})`; x.shadowBlur = b * e; x.fillStyle = `rgba(40,46,50,${a})`; x.beginPath(); if (red) x.arc(X, Y, w / 2, 0, 7); else x.roundRect(X - w / 2, Y - h / 2, w, h, 2); x.fill(); x.restore(); };
    // ---------------------------------------------------------------- sala, mesa e painel
    const sala = SIM.ambienteLab(T, P3); scene.add(sala.grupo); if (!(vr && vr.leve)) sala.cenario.pronto.then(() => { const e = sala.cenario.ambiente(renderer, 1.15); if (e) scene.environment = e; });        // o laboratório em volta da bancada, que também aparece no reflexo do metal e do plástico
    // mesa e painel perfurado: refeitos quando o tamanho do painel muda (Normal, Grande, Extra)
    const furos = tela(512, 512); { const x = furos.x; let q = 11; const ac = () => (q = (q * 16807) % 2147483647) / 2147483647; x.fillStyle = '#46545f'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = ac() < 0.5; x.fillStyle = v ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; x.beginPath(); x.arc(ac() * 512, ac() * 512, 1 + ac() * 2, 0, 7); x.fill(); }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const X = i * 64 + 18, Y = j * 64 + 26; x.fillStyle = 'rgba(12,16,20,.35)'; x.beginPath(); x.roundRect(X - 2, Y - 2.5, 32, 15, 7.5); x.fill(); x.fillStyle = 'rgba(190,205,216,.5)'; x.beginPath(); x.roundRect(X - 0.5, Y + 1.6, 29, 12.6, 6.3); x.fill(); const gd = x.createLinearGradient(0, Y, 0, Y + 12); gd.addColorStop(0, '#0b0f13'); gd.addColorStop(0.55, '#141a20'); gd.addColorStop(1, '#2b363f'); x.fillStyle = gd; x.beginPath(); x.roundRect(X, Y, 28, 12, 6); x.fill(); } }
    furos.t.wrapS = furos.t.wrapT = T.RepeatWrapping; furos.t.needsUpdate = true;
    const perfil = mat(0xc9ced3, { metalness: 0.7, roughness: 0.4 }), ferro = mat(0x3a4046, { metalness: 0.4 });
    const faixa = placaTex(600, 60, (x) => { x.fillStyle = '#1f5fb4'; x.fillRect(-300, -30, 600, 60); txt(x, SIM.TITULO_BANCADA || 'BANCADA DIDÁTICA DE ACIONAMENTOS', 21, 0, 1, '#ffffff'); });
    let gEst = null, PW = 1.86, PH = 1.02, tampo0 = null;
    const tampoM = () => { if (tampo0) return tampo0; const k = tela(2048, 832), x = k.x, W = 2048, H = 832; let q = 5; const ac = () => (q = (q * 16807) % 2147483647) / 2147483647; x.fillStyle = '#cbbfa6'; x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const y = ac() * H, v = ac() < 0.5; x.strokeStyle = v ? `rgba(120,96,62,${0.03 + ac() * 0.07})` : `rgba(255,248,230,${0.03 + ac() * 0.08})`; x.lineWidth = 0.8 + ac() * 3; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W * 0.3, y + (ac() - 0.5) * 34, W * 0.65, y + (ac() - 0.5) * 34, W, y + (ac() - 0.5) * 18); x.stroke(); } for (let i = 0; i < 9000; i++) { x.fillStyle = ac() < 0.5 ? 'rgba(90,70,44,.10)' : 'rgba(255,250,236,.12)'; x.fillRect(ac() * W, ac() * H, 1 + ac() * 5, 1); }
      for (let i = 0; i < 46; i++) { const a = ac() * W, b = H * (0.3 + ac() * 0.7), t = ac() * 6; x.strokeStyle = `rgba(255,252,244,${0.08 + ac() * 0.14})`; x.lineWidth = 0.7; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * (20 + ac() * 90), b + Math.sin(t) * (6 + ac() * 26)); x.stroke(); } const gd = x.createLinearGradient(0, 0, 0, H); gd.addColorStop(0, 'rgba(30,24,16,.62)'); gd.addColorStop(0.09, 'rgba(30,24,16,.42)'); gd.addColorStop(0.2, 'rgba(30,24,16,.13)'); gd.addColorStop(0.42, 'rgba(30,24,16,0)'); x.fillStyle = gd; x.fillRect(0, 0, W, H); k.t.anisotropy = 8; return (tampo0 = new T.MeshStandardMaterial({ map: k.t, roughness: 0.46, metalness: 0 })); };
    const LIMS = () => banc.limites;
    function montaEstrutura() {
      const P = SIM.PAINEIS[banc.painel] || SIM.PAINEIS.normal; PW = P.w; PH = P.h; sala.ajusta(PW);
      if (gEst) { scene.remove(gEst); gEst.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      gEst = new T.Group(); scene.add(gEst);
      const MW = PW + 0.24, pernas = PW / 2 + 0.13;
      // tampo: laminado claro com borda de PVC cinza arredondada
      { const jt = P3.junta(); jt.poe(P3.gBloco(MW * 1000 - 5, 855, 38, 4, 1), mat(0xb9af99, { roughness: 0.62 }), 0, 0, 0); jt.poe(P3.gBloco(MW * 1000, 860, 34, 6, 3), mat(0x5a6167, { roughness: 0.6 }), 0, 0, 1.5); const tp = poe(gEst, jt.fecha(), 0, MESA_Y - 0.038, 0.36); tp.rotation.x = -Math.PI / 2; }
      if (!LEVE) { const m = new T.Mesh(new T.PlaneGeometry(MW - 0.016, 0.846), tampoM()); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.raycast = () => {}; poe(gEst, m, 0, MESA_Y + 0.0004, 0.36); }
      for (const x of [-pernas, pernas]) for (const z of [-0.02, 0.74]) { poe(gEst, caixa(0.05, MESA_Y - 0.065, 0.05, ferro), x, (MESA_Y - 0.04) / 2 + 0.0125, z); poe(gEst, cil(0.007, 0.03, aco, 14), x, 0.018, z); poe(gEst, cil(0.026, 0.01, P3.M.fosco, 24, 0.02), x, 0.005, z); }
      if (PW > 2.5) for (const z of [-0.02, 0.74]) poe(gEst, caixa(0.05, MESA_Y - 0.04, 0.05, ferro), 0, (MESA_Y - 0.04) / 2, z);           // perna do meio na mesa comprida
      poe(gEst, caixa(2 * pernas, 0.05, 0.03, ferro), 0, 0.2, -0.02); poe(gEst, caixa(2 * pernas, 0.05, 0.03, ferro), 0, 0.2, 0.74);
      const tf = furos.t.clone(); tf.repeat.set(18 * PW / 1.86, 10 * PH / 1.02); tf.needsUpdate = true;
      poe(gEst, som(new T.Mesh(new T.BoxGeometry(PW, PH, 0.02), [preto, preto, preto, preto, new T.MeshStandardMaterial({ map: tf, roughness: 0.8 }), preto])), 0, MESA_Y + 0.01 + PH / 2, -0.012);
      // moldura de perfil de alumínio estrutural 45 x 45 (canal de 10 mm), com cantoneiras nos cantos
      { const ja = P3.junta(), al = P3.M.alu, canal = (cp, x, y, vert, Lg) => { const g0 = (w, h, z) => (vert ? P3.gCaixa(w, Lg, z) : P3.gCaixa(Lg, w, z)); for (const s of [-1, 1]) { const o = s * 14.5; ja.poe(vert ? P3.gBloco(16, Lg, 45, 2, 0.8) : P3.gBloco(Lg, 16, 45, 2, 0.8), al, x + (vert ? o : 0), y + (vert ? 0 : o), -34.5); const q = s * 7.4; ja.poe(g0(3.2, 0, 1.6), al, x + (vert ? q : 0), y + (vert ? 0 : q), 8.9); } ja.poe(g0(18, 0, 30), mat(0x6d7378, { metalness: 0.5, roughness: 0.6 }), x, y, -30); void cp; };
        const W = PW * 1000, Hh = PH * 1000; for (const s of [-1, 1]) canal(0, s * (W / 2 + 20), 10 + Hh / 2, true, Hh + 35); for (const y of [0, Hh + 40]) canal(0, 0, y, false, W + 85);
        for (const sx of [-1, 1]) for (const [y, sy] of [[22.5, 1], [Hh + 17.5, -1]]) { const X = sx * (W / 2 - 2.5); ja.poe(P3.gBloco(34, 34, 5, 3, 1.2), P3.M.zinco, X - sx * 17, y + sy * 17, 5.5); ja.parafuso(4.6, X - sx * 25, y + sy * 9, 10.5); ja.parafuso(4.6, X - sx * 9, y + sy * 25, 10.5); }
        const gm = ja.fecha(); gm.position.y = MESA_Y; gEst.add(gm); }
      poe(gEst, plano(0.9, 0.09, faixa), 0, MESA_Y + PH + 0.12, 0.012).castShadow = false; poe(gEst, caixa(0.94, 0.11, 0.02, perfil), 0, MESA_Y + PH + 0.12, 0);
      Object.assign(sol.shadow.camera, { left: -(PW / 2 + 0.6), right: PW / 2 + 0.6, top: PH + 1.4 }); sol.shadow.camera.updateProjectionMatrix();
    }
    const chaveEstr = () => banc.painel + SIM.PAINEIS[banc.painel].w + SIM.PAINEIS[banc.painel].h; montaEstrutura(); let estrDe = chaveEstr();

    const salaOn = false, lumes = [], SALA_H = 3;
    // foco sobre o motor aberto: com a sala montada, as luzes baixam e o motor fica iluminado no ar (em vez do véu escuro da tela do PC)
    const foco = new T.SpotLight(0xfff4e0, 0, 6, 0.62, 0.55, 1.4); foco.position.set(0.3, 2.85, 2.1); foco.target.position.set(0, 1.35, 0.5); scene.add(foco, foco.target); foco.visible = false;
    // halo escuro atrás do motor aberto: separa as peças da bancada que fica ao fundo. Bordas esfumadas, para parecer uma penumbra e não uma parede.
    const haloC = document.createElement('canvas'); haloC.width = 256; haloC.height = 128; { const hx = haloC.getContext('2d'), gr = hx.createRadialGradient(128, 64, 10, 128, 64, 128); gr.addColorStop(0, 'rgba(6,9,12,1)'); gr.addColorStop(0.62, 'rgba(6,9,12,.96)'); gr.addColorStop(1, 'rgba(6,9,12,0)'); hx.save(); hx.translate(128, 64); hx.scale(1, 0.5); hx.translate(-128, -64); hx.fillStyle = gr; hx.fillRect(0, -64, 256, 256); hx.restore(); }
    const halo = new T.Mesh(new T.PlaneGeometry(4.4, 2.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(haloC), transparent: true, opacity: 0, depthWrite: false, fog: false })); halo.renderOrder = 3; halo.visible = false; scene.add(halo);
    // ---------------------------------------------------------------- componentes
    const gComp = new T.Group(), gFios = new T.Group(), gPontas = new T.Group(); scene.add(gComp, gFios, gPontas);
    let vistas = {}, termos = {}, alvos = [], fiosV = {};
    // modo "motor aberto": clicar no motor leva a câmera até ele; as peças do CAD sobem, abrem no ar sobre a mesa e giram com a rotação do motor da bancada
    const MOTOR_ESC = 0.0008, motorM = { on: false, t: 0, alvo: 0, corte: false, numeros: true, campo: false, lento: 30, sel: null, ang: 0, angF: 0, fecho: '', tem: false, f: 0,
      faixa: true, bobinas: true, barras: true, letras: true, setas: true, fantasma: false, gira: true, escuro: true /* no laboratório (óculos e espelho): baixa as luzes e põe a penumbra atrás do motor aberto */, oculto: {} /* personalização: partes do campo, carcaça transparente, giro e peças escondidas */ }, planoCorte = new T.Plane(new V3(0, 0, -1), 0);
    const CURTO = { rede: 'Alimentação 3~', disj: 'Disjuntor 3P', disj2: 'Disjuntor 2P', disj1: 'Disj. 1P', dr: 'DR 4P 30 mA', fus3: 'Fusíveis 3P', fus1: 'Fusível', dmotor: 'Disjuntor-motor', rt: 'Relé térmico', rfase: 'Falta de fase', cont: 'Contatora 24 Vcc', cont2: 'Contatora 220 Vca', ka: 'Aux. 24 Vcc', ka2: 'Aux. 220 Vca', tr: 'Relé de tempo', ty: 'Tempo Y-Δ',
      bot: 'Pulsador', chave: 'Seletora', chave3: '3 posições', emerg: 'Emergência', fimc: 'Fim de curso', boia: 'Nível', sinal: '24 Vcc', lamp: '220 Vca', sirene: '220 Vca', fonte: 'Fonte 24 Vcc', trafo: 'Transformador', atrafo: 'Autotransformador de partida', res: 'Resistor', ind: 'Indutor', cap: 'Capacitor', inc: '60 W 220 V', volt: 'Voltímetro', amp: 'Amperímetro', medidor: 'Multimedidor', pot: 'Pot. 5 kΩ', gerador: 'Gerador V / mA', cfw: 'Inversor CFW500 + plug-in CFW500-IOS', ssw: 'Soft-starter SSW-05 Plus' }; Object.assign(CURTO, SIM.CURTO2 || {});
    const corT = (c) => mat(CORES[c] || CORES.preto, { roughness: 0.45 });
    /** alvo de clique do borne (a peça visível entra na junta do módulo) */
    function borneAlvo(gr, ref, x, y, z, normal, rHit) {
      const hit = new T.Mesh(new T.SphereGeometry(rHit || 0.0155, 10, 8), invis); poe(gr, hit, x + normal.x * 0.008, y + normal.y * 0.008, z + normal.z * 0.008);
      hit.userData = { kind: 'term', ref, normal }; alvos.push(hit); termos[ref] = hit;
    }
    function baseModulo(c, des) {
      const d = TIPOS[c.tipo];
      const tex = placaTex(d.w - 2, d.h - 2, (x) => {
        x.fillStyle = '#eceee9'; x.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); x.strokeStyle = '#a9b0b4'; x.lineWidth = 0.7; x.beginPath(); x.roundRect(-d.w / 2 + 3, -d.h / 2 + 3, d.w - 6, d.h - 6, 3); x.stroke();
        x.fillStyle = '#26313c'; x.fillRect(-d.w / 2, -d.h / 2, d.w, 17); x.textAlign = 'left'; txt(x, c.id, 12, -d.w / 2 + 12.5, -d.h / 2 + 9.3, '#fff');
        x.textAlign = 'right'; txt(x, CURTO[c.tipo], 7.5, d.w / 2 - 12.5, -d.h / 2 + 9.3, '#c9d3dc', 400); x.textAlign = 'center';
        if (des) des(x, d);
        { // detalhes de fábrica: grão da pintura, etiqueta de patrimônio com código de barras e o aviso de tensão nos módulos ligados à rede
          let q = 7 + c.id.split('').reduce((s, k) => s * 31 + k.charCodeAt(0), 11) % 99991; const ac = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 320; i++) { x.fillStyle = ac() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.024)'; x.fillRect(-d.w / 2 + ac() * d.w, -d.h / 2 + 18 + ac() * (d.h - 19), 0.5 + ac() * 2.4, 0.25); }
          const bx = d.w / 2 - 42, by = d.h / 2 - 11.6; x.fillStyle = '#f8f8f3'; x.fillRect(bx, by, 28, 8.4); x.strokeStyle = '#9aa1a6'; x.lineWidth = 0.3; x.strokeRect(bx, by, 28, 8.4); x.fillStyle = '#17191c'; for (let i = 0; i < 30; i++) if (ac() < 0.62) x.fillRect(bx + 2 + i * 0.8, by + 1, 0.25 + ac() * 0.45, 3.8); txt(x, 'PAT ' + (100000 + Math.floor(ac() * 899999)), 2.3, bx + 14, by + 6.6, '#3a4753', 600);
          if (/^(rede|disj|dr|fus|dmotor|rt|cont2|ka2|cfw|ssw|trafo|atrafo|lamp|sirene|res|ind|cap|inc|medidor|rfase|rtens|ssr|volt|amp)/.test(c.tipo)) { const X = -d.w / 2 + 19, Y = d.h / 2 - 7.2; x.fillStyle = '#f6c400'; x.strokeStyle = '#17191c'; x.lineWidth = 0.55; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X, Y - 5.2); x.lineTo(X + 5.4, Y + 3.6); x.lineTo(X - 5.4, Y + 3.6); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#17191c'; x.beginPath(); x.moveTo(X + 0.9, Y - 2.6); x.lineTo(X - 1.5, Y + 0.6); x.lineTo(X - 0.1, Y + 0.6); x.lineTo(X - 0.9, Y + 2.8); x.lineTo(X + 1.6, Y - 0.5); x.lineTo(X + 0.2, Y - 0.5); x.closePath(); x.fill(); } }
        for (const t of d.term) { peSombra(x, t.x, -t.y + 0.8, 14, 14, 3.2, 0.5, true); const m = t.nome.split(' '); if (m.length > 1 && /^\d+$/.test(m[0])) { txt(x, m[0], 9, t.x, -t.y - 22.5, '#1c2530'); txt(x, m.slice(1).join(' '), 5.8, t.x, -t.y - 13.5, '#2a3743', 700); } else txt(x, t.nome, 9, t.x, -t.y - 13.4, '#1c2530'); }
      }, 4);
      const pl = P3.placa(d.w, d.h, tex), gr = new T.Group(); for (const t of d.term) P3.borneEm(pl.J, corT(t.cor), t.x, t.y, 11.7);
      gr.add(pl.J.fecha(), pl.face); pl.face.receiveShadow = true; if (!LEVE) { const q = contato(d.w / 1000, d.h / 1000); q.position.set(0, -0.004, -0.0008); gr.add(q); }
      const m = new T.Mesh(new T.BoxGeometry(d.w / 1000, d.h / 1000, 0.012), invis); m.position.z = 0.006; m.userData = { kind: 'corpo', id: c.id }; alvos.push(m); gr.add(m);
      for (const t of d.term) borneAlvo(gr, c.id + '.' + t.id, t.x / 1000, t.y / 1000, 0.012, new V3(0, 0, 1), d.hit);
      return gr;
    }
    /** todas as malhas de uma peça viram o mesmo comando */
    const ctlG = (grupo, id, tipo, extra) => { const L = []; grupo.traverse((o) => { if (o.isMesh) L.push(o); }); for (const o of L) ctl(o, id, tipo, extra); return grupo; };
    const ctl = (m, id, tipo, extra) => { m.userData = Object.assign({ kind: 'ctl', id, tipo }, extra); alvos.push(m); return m; };
    const simbContato = (x, xa, xb, y, nf) => { x.strokeStyle = '#1c2530'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(xa + 9, y); x.lineTo(xa + 14, y); x.moveTo(xb - 9, y); x.lineTo(xb - 14, y); x.moveTo(xa + 14, y); x.lineTo(xb - 14, nf ? y - 2 : y - 7); if (nf) { x.moveTo(xb - 14, y); x.lineTo(xb - 14, y - 5); } x.stroke(); };
    const desContatos = (x, d, nf2 = true) => { const a = d.term[0], b = d.term[2]; simbContato(x, a.x, -a.x, -a.y, false); simbContato(x, b.x, -b.x, -b.y, nf2); txt(x, 'NA', 6, 0, -a.y + 9, '#1e56b0'); txt(x, nf2 ? 'NF' : 'NA', 6, 0, -b.y + 9, nf2 ? '#c62828' : '#1e56b0'); };
    const perfNow = () => (g.performance ? performance.now() : Date.now());
    const AP = SIM.criaAparelhos(T, P3, { mat, tela, placaTex, txt, poe, cz, ctl, ctlG, CORES, perfNow, invis }); SIM.AP = AP;
    /** serigrafia: linhas tracejadas dos bornes até o aparelho */
    const traços = (x, d, w, h, oy) => { x.strokeStyle = '#59646e'; x.lineWidth = 0.9; x.setLineDash([2.5, 2]); const lim = Math.min(...d.term.map((q) => Math.abs(q.y - oy))), so1 = d.w === 130 || d.w === 152; for (const t of d.term.filter((q) => !so1 || Math.abs(q.y - oy) < lim + 50)) { const alto = t.y > oy, y0 = -(oy + (alto ? h / 2 : -h / 2)), k = Math.min(1, (w / 2 - 4) / Math.max(1, Math.max(...d.term.map((q) => Math.abs(q.x))))); x.beginPath(); x.moveTo(t.x, -t.y + (alto ? 11 : -22)); x.lineTo(t.x * k, y0); x.stroke(); } x.setLineDash([]); };
    /** aparelhos presos no módulo: [x, y, escala, serigrafia extra] */
    const MOD = { boia: [0, 34], disj: [0, 0], disj2: [0, 0], disj1: [0, 0], dr: [0, 0], fus3: [0, 0], fus1: [0, 0], dmotor: [-8, 0], rt: [0, -5], rfase: [0, -6], cont: [0, -8], cont2: [0, -8], ka: [0, -8], ka2: [0, -8], tr: [0, -8], ty: [0, -8], fonte: [0, 0], trafo: [0, -4],
      atrafo: [-100, -8, 0.82, (x) => { x.strokeStyle = '#1c2530'; x.lineWidth = 1.1; for (let k = 0; k < 3; k++) { const X = 32 + k * 62; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(X + 14, -62 + i * 11.6, 5.8, -Math.PI / 2, Math.PI / 2); x.stroke(); } } }], ssw: [0, 0], cfw: [0, 45], res: [0, 28], ind: [0, 24], cap: [0, 20], inc: [0, 18], volt: [0, 20], amp: [0, 20], medidor: [0, 0], sirene: [0, 18], pot: [0, 35], bot: [0, 40], chave: [0, 40], chave3: [0, 40], emerg: [0, 40], sinal: [0, 30], lamp: [0, 30] };
    const SEM_TRACO = new Set(['boia', 'bot', 'chave', 'chave3', 'emerg', 'sinal', 'lamp', 'pot', 'atrafo', 'cfw', 'medidor', 'sirene', 'volt', 'amp', 'inc', 'res', 'ind', 'cap']);
    Object.assign(MOD, SIM.MOD2 || {}); for (const k of SIM.SEM_TRACO2 || []) SEM_TRACO.add(k);
    const SERIG = {
      bot: (x, d, c) => { desContatos(x, d); txt(x, c.cor === 'vermelho' ? 'DESLIGA' : c.cor === 'preto' ? 'PULSO' : 'LIGA', 6.5, 0, -72, '#3a4753'); }, chave: (x, d) => { desContatos(x, d); txt(x, '0', 10, -24, -62); txt(x, '1', 10, 24, -62); }, chave3: (x, d) => { desContatos(x, d, false); txt(x, '1', 10, -26, -60); txt(x, '0', 10, 0, -68); txt(x, '2', 10, 26, -60); }, emerg: (x, d) => desContatos(x, d),
      sinal: (x) => txt(x, 'LED 24 Vcc', 6, 0, -8, '#c62828'), lamp: (x) => txt(x, '220 Vca', 6.5, 0, -8, '#0b3f8a'), sirene: (x) => txt(x, 'AVISO SONORO', 6, 0, 24, '#3a4753'), pot: (x) => { x.strokeStyle = '#1c2530'; x.lineWidth = 1; for (let i = 0; i <= 10; i++) { const a = (-150 + i * 30) * Math.PI / 180, s = Math.sin(a), co = -Math.cos(a); x.beginPath(); x.moveTo(s * 26, -35 + co * 26); x.lineTo(s * 30, -35 + co * 30); x.stroke(); txt(x, String(i), 6.5, s * 37, -35 + co * 37, '#1c2530'); } txt(x, '5 kΩ LIN', 6, 0, 22, '#3a4753'); },
      cfw: (x) => { x.strokeStyle = '#59646e'; x.lineWidth = 1.1; x.setLineDash([3, 2]); for (const px of [-135, -100, -65, -30, 30, 65, 100, 135]) { x.beginPath(); x.moveTo(px, -191); x.lineTo(px, -178); x.lineTo(px * 0.2, -150); x.stroke(); } x.setLineDash([]); for (const [t, px] of [['ENTRADA DA REDE', -84], ['SAÍDA PARA O MOTOR', 84]]) { x.fillStyle = '#eceee9'; x.fillRect(px - 52, -187, 104, 10); txt(x, t, 6.2, px, -182, '#3a4753'); } x.fillStyle = '#dfe3dd'; x.fillRect(-158, 108, 316, 134); x.strokeStyle = '#8f979d'; x.strokeRect(-158, 108, 316, 134); txt(x, 'BORNES DE CONTROLE · PLUG-IN CFW500-IOS', 7, 0, 115, '#3a4753'); txt(x, 'DIs em NPN (fábrica): ativas quando ligadas ao GND', 5.6, 0, 235, '#59646e', 400); },
      ssw: (x) => { const cx = (t, a, b, w, h) => { x.strokeStyle = '#8f979d'; x.lineWidth = 0.8; x.strokeRect(a, b, w, h); txt(x, t, 6.4, a + w / 2, b + 7, '#3a4753'); }; cx('REDE 220 a 575 V', -156, -181, 112, 52); cx('ELETRÔNICA 90-250 Vca', 38, -181, 84, 52); cx('MOTOR', -156, 130, 112, 58); cx('ENTRADAS 220 Vca', -36, 130, 74, 58); cx('RELÉS', 44, 130, 108, 58); txt(x, 'Só R e S têm tiristores: a fase T passa direto', 6, -100, 112, '#b3261e', 700); x.strokeStyle = '#1c2530'; x.lineWidth = 1; [[60, 97], [97, 134]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a + 9, 176); x.lineTo(a + 13, 176); x.lineTo(b - 14, 169); x.moveTo(b - 9, 176); x.lineTo(b - 14, 176); x.stroke(); }); txt(x, 'OPERAÇÃO', 4.6, 78, 183); txt(x, 'T. PLENA', 4.6, 116, 183); },
      boia: (x, d) => desContatos(x, d), volt: (x) => txt(x, 'EM PARALELO', 5.6, 0, 26, '#3a4753'), amp: (x) => txt(x, 'EM SÉRIE', 5.6, 0, 26, '#b3261e'), medidor: (x) => txt(x, 'a corrente passa por dentro: 1-2, 3-4, 5-6', 5.4, 0, 60, '#59646e', 400), inc: (x) => txt(x, '~', 10, 0, 62), cap: (x, d, c) => void c };
    /** serigrafia dos módulos de segurança: o símbolo de cada par de bornes e o nome do grupo */
    const par = (x, d, a, b, nf) => { const p = d.term.find((t) => t.id === a), q = d.term.find((t) => t.id === b); if (p.y === q.y) return simbContato(x, p.x, q.x, -p.y, nf); x.strokeStyle = '#1c2530'; x.lineWidth = 1.2; const X = p.x, y1 = -p.y + 9, y2 = -q.y - 21, m = (y1 + y2) / 2; x.beginPath(); x.moveTo(X, y1); x.lineTo(X, m - 6); x.moveTo(X + (nf ? 5 : -6), m - 6); if (nf) x.lineTo(X, m - 6); x.moveTo(X + (nf ? 5 : -6), m - 7); x.lineTo(X, m + 6); x.lineTo(X, y2); x.stroke(); };
    const linhas = (x, d, L) => { for (const [a, b, n] of L) { par(x, d, a, b, n); const p = d.term.find((t) => t.id === a), q = d.term.find((t) => t.id === b); if (p.y === q.y) txt(x, n ? 'NF' : 'NA', 5.6, 0, -p.y + 9, n ? '#c62828' : '#1e56b0'); } };
    Object.assign(SERIG, { fimc: (x, d) => linhas(x, d, [['13', '14', 0], ['21', '22', 1]]), pedal: (x, d) => linhas(x, d, [['13', '14', 0], ['21', '22', 1]]), soft: (x, d) => linhas(x, d, [['13', '14', 0], ['21', '22', 1]]), palm: (x, d) => linhas(x, d, [['13', '14', 0], ['21', '22', 1]]),
      emergs: (x, d) => linhas(x, d, [['33', '34', 0], ['11', '12', 1], ['21', '22', 1]]), cabo: (x, d) => linhas(x, d, [['33', '34', 0], ['11', '12', 1], ['21', '22', 1]]), porta: (x, d) => { linhas(x, d, [['33', '34', 0], ['11', '12', 1], ['21', '22', 1]]); txt(x, 'contatos com a porta fechada', 4.8, 0, 120.5, '#59646e', 400); }, trava: (x, d) => { linhas(x, d, [['11', '12', 1], ['21', '22', 1], ['33', '34', 0], ['41', '42', 1]]); x.strokeStyle = '#1c2530'; x.lineWidth = 1.2; x.strokeRect(-86, 74, 16, 12); x.beginPath(); x.moveTo(-86, 86); x.lineTo(-70, 74); x.moveTo(-78, 71); x.lineTo(-78, 74); x.moveTo(-78, 86); x.lineTo(-78, 98); x.stroke(); txt(x, 'SOLENOIDE', 4.8, -78, 141, '#3a4753'); txt(x, 'TRAVA', 4.8, 10, 141, '#3a4753'); txt(x, 'PORTA', 4.8, 82, 141, '#3a4753'); },
      torre: (x) => { for (const [X, c] of [[-28, '#1f9a48'], [0, '#f08a00'], [28, '#d3201f']]) { x.fillStyle = c; x.fillRect(X - 8, 150, 16, 4); } }, eletrodo: (x) => txt(x, 'clique no tanque: muda o nível', 5, 0, 104, '#59646e', 400), cortina: (x) => txt(x, 'clique entre as barras: a mão corta os feixes', 5.4, 0, 158, '#59646e', 400),
cpd: (x) => { txt(x, 'CANAL 2 (−)', 5, 34, -75.5, '#3a4753'); txt(x, 'CANAL 1 (+)', 5, -34, 72, '#3a4753'); }, csd: () => 0 });
    const FAB0 = (c) => { const m = MOD[c.tipo], a0 = AP[c.tipo](c), a = a0.lado ? a0.lado() : a0, k = m[2] || 1, d = TIPOS[c.tipo], val = placaVal(c), gr = baseModulo(c, (x) => { const red = /^(bot|chave|chave3|emerg|sinal|lamp|pot)$/.test(c.tipo); if (a.w && a.h && !a.deLado) peSombra(x, m[0], -m[1] + 1.5, (red ? 29 : a.w - 3) * k, (red ? 29 : a.h - 3) * k, 6, 0.55, red); if (!SEM_TRACO.has(c.tipo)) traços(x, d, a.w * k, a.h * k, m[1]); if (/^(cont|ka)/.test(c.tipo)) { const X = d.term.find((t) => t.id === 'A1').x; x.fillStyle = '#eceee9'; x.fillRect(X - 9, -13, 18, 27); x.strokeStyle = '#1c2530'; x.lineWidth = 1.1; x.strokeRect(X - 7, -12, 14, 25); txt(x, 'BOB.', 4.4, X, -3); txt(x, /2$/.test(c.tipo) ? '220~' : '24V⎓', 4.4, X, 5, /2$/.test(c.tipo) ? '#0b3f8a' : '#c62828'); } if (SERIG[c.tipo]) SERIG[c.tipo](x, d, c); if (m[3]) m[3](x, c); });
      a.gr.scale.setScalar(k); P3.poe(gr, a.gr, m[0], m[1], 12); a.gr.userData.x0 = m[0] / 1000; if (val) gr.add(val.m); return { gr, ap: a, tk: a.tk, lcd: a.lcd, upd: (s, q) => { a.upd(s, q || c); if (val) val.upd(s); } }; };
    /** etiqueta com o valor escolhido (resistor, indutor, capacitor, ajustes) */
    function placaVal(c) { if (!SIM.TXV[c.tipo]) return null; const car = ['res', 'ind', 'cap'].includes(c.tipo), k = tela(192, 56), m = ctl(new T.Mesh(new T.PlaneGeometry(/^t[ry]$/.test(c.tipo) ? 0.04 : 0.048, /^t[ry]$/.test(c.tipo) ? 0.0117 : 0.014), new T.MeshStandardMaterial({ map: k.t, roughness: 0.5 })), c.id, car ? 'val' : 'aj', /^t[ry]$/.test(c.tipo) ? { k: 'aj2' } : undefined); P3.poe(new T.Group(), m, 0, 0, 0); const P = { res: [0, -20], ind: [0, -22], cap: [0, -36], rt: [48, -4], dmotor: [58, 14], tr: [39, 62], ty: [39, 62] }[c.tipo]; m.position.set(P[0] / 1000, P[1] / 1000, 0.0124); let u = ''; return { m, upd: (s) => { const t = SIM.TXV[c.tipo](s); if (t === u) return; u = t; k.x.fillStyle = '#15202a'; k.x.beginPath(); k.x.fillRect(0, 0, 192, 56); k.x.fillStyle = '#ffd400'; k.x.font = '700 36px Arial'; k.x.textAlign = 'center'; k.x.textBaseline = 'middle'; k.x.fillText(t, 96, 30); k.t.needsUpdate = true; } }; }

    const corpoDe = (pai, c, w, h, d, x, y, z) => { const m = poe(pai, new T.Mesh(new T.BoxGeometry(w, h, d), invis), x, y, z); m.userData = { kind: 'corpo', id: c.id }; alvos.push(m); return m; };
    const FAB = {
      rede(c) {
        const gr = baseModulo(c, (x) => {
          txt(x, `3~ ${c.st.tensao === 380 ? 380 : 220} V  60 Hz`, 11, 0, -86, '#c62828'); txt(x, `fase-neutro ${c.st.tensao === 380 ? 220 : 127} V`, 6, -70, -70, '#3a4753', 400); txt(x, 'CHAVE GERAL COM PROTEÇÃO', 6.5, 30, -62, '#3a4753');
          ['L1', 'L2', 'L3'].forEach((l, i) => txt(x, l, 7, -92, -52 + i * 26 + 12, '#3a4753')); txt(x, 'DESARMADO', 5.5, -76, 36, '#c62828');
        });
        const mL = [0, 1, 2].map(() => new T.MeshStandardMaterial({ color: 0xe8e2d2, emissive: 0xffc870, emissiveIntensity: 0, roughness: 0.22 })), leds = mL.map((m) => ({ material: m })); mL.forEach((m, i) => P3.poe(gr, P3.lampada10(m), -76, 52 - i * 26, 12));
        const ledT = { material: new T.MeshStandardMaterial({ color: 0x8a2a2a, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.22 }) }; P3.poe(gr, P3.lampada10(ledT.material, 4), -98, -36, 12);
        const sec = P3.seccionadora(); P3.poe(gr, sec.fixo, 30, -14 + 28, 12); const man = new T.Group(); P3.poe(gr, man, 30, 14, 12); man.add(ctlG(sec.manopla, c.id, 'geral'));
        return { gr, upd: (s) => { const on = s.ligada && !s.desarmada; man.rotation.z = on ? -Math.PI / 4 : Math.PI / 4; leds.forEach((l) => { l.material.emissiveIntensity = on ? 2.2 : 0; }); ledT.material.emissiveIntensity = s.desarmada ? (Math.floor(perfNow() / 300) % 2 ? 3 : 0.3) : 0; } };
      },
      gerador(c) {
        const gr = baseModulo(c, (x) => { txt(x, 'AJUSTE', 6, -30, 3, '#3a4753'); txt(x, 'V / mA', 6, 34, 7, '#3a4753'); });
        poe(gr, P3.visorGerador(), 0, 0.048, 0.0118); const lcd = tela(160, 70); poe(gr, new T.Mesh(new T.PlaneGeometry(0.082, 0.036), new T.MeshBasicMaterial({ map: lcd.t, toneMapped: false })), 0, 0.048, 0.0213);
        const kn = poe(gr, ctlG(P3.knob(11.5, 13, 1.25), c.id, 'gerknob'), -0.03, -0.022, 0.0118), bs = P3.bascula(); poe(gr, bs.fixo, 0.034, -0.022, 0.0118); ctlG(poe(gr, bs.tecla, 0.034, -0.022, 0.0148), c.id, 'germodo');
        let ult = '';
        return { gr, lcd, upd: (s) => { const k = s.modo + s.valor.toFixed(2); if (k !== ult) { ult = k; SIM.desenhaGerador(lcd.x, 160, 70, s); lcd.t.needsUpdate = true; } kn.rotation.z = -s.valor / (s.modo === 'V' ? 10 : 20) * 4.7; bs.tecla.rotation.y = s.modo === 'V' ? -0.16 : 0.16; } };
      },
      motor(c) {
        // motor da bancada = modelo CAD (28 peças) a 80 % do tamanho, sobre a base com o freio de carga. O eixo fica em X, a 112 mm da mesa.
        const gr = new T.Group(), d = TIPOS[c.tipo], tri = c.tipo === 'motor', cy = 0.112, X0 = -0.05, corpoU = { kind: 'corpo', id: c.id };
        const base = poe(gr, new T.Mesh(new T.BoxGeometry(0.47, 0.014, 0.25), invis), 0, 0.007, 0); base.userData = corpoU; alvos.push(base);
        { const jb = P3.junta(), ch = P3.verniz(0x3f464d, { roughness: 0.55, metalness: 0.35, clearcoat: 0.12 }); jb.poe(P3.gBloco(470, 250, 14, 6, 1.6), ch, 0, 0, 0, -Math.PI / 2); jb.poe(P3.gBloco(200, 200, 18, 3, 1), ch, X0 * 1000, 14, 0, -Math.PI / 2); jb.poe(P3.gBloco(24, 60, 8, 2, 1), ch, 155, 14, 0, -Math.PI / 2);   // chapa de base, calço dos pés e apoio da pinça
          for (const x of [-218, 218]) for (const z of [-108, 108]) { jb.poe(P3.gCil(10, 1.4, 28), P3.M.zinco, x, 14, z, -Math.PI / 2); jb.poe(P3.gCil(6.6, 5.6, 6), P3.M.zinco, x, 15.4, z, -Math.PI / 2, 0, 0.3); jb.poe(P3.gCil(3.4, 0.3, 6), P3.M.fundo, x, 20.9, z, -Math.PI / 2); jb.poe(P3.gCil(12, 6, 24), P3.M.fosco, x, -5.8, z, -Math.PI / 2); } gr.add(jb.fecha()); }                      // calço sob os pés
        const eixoX = (m) => { m.rotation.z = Math.PI / 2; return m; };
        const cad = SIM.motorCadPartes(T), gCad = new T.Group(); cad.raiz.rotation.x = -Math.PI / 2; cad.raiz.scale.setScalar(MOTOR_ESC); gCad.add(cad.raiz); poe(gr, gCad, X0, cy, 0);
        for (const m of cad.malhas) { m.castShadow = true; m.receiveShadow = true; m.userData = { kind: 'corpo', id: c.id, peca: m.userData.id }; alvos.push(m); }
        const campoL = campoMotor(cad);
        // placa didática de bornes de 6 pontas sobre a caixa de ligação: U1 V1 W1 atrás, W2 U2 V2 na frente. O fechamento (triângulo ou estrela) é do aluno.
        const tampa = placaTex(160, 90, (x) => {
          x.fillStyle = '#e9ebe6'; x.beginPath(); x.roundRect(-78, -43, 156, 86, 4); x.fill(); x.fillStyle = '#d3d7d1'; x.beginPath(); x.roundRect(-62, -33, 96, 66, 3); x.fill();
          for (const t of d.term) { const cxm = t.x - 10; if (t.id === 'PE') txt(x, 'PE', 7.5, cxm, 15, '#2e8b3d'); else txt(x, tri ? `${t.nome} (${{ U1: 1, V1: 2, W1: 3, U2: 4, V2: 5, W2: 6 }[t.id]})` : t.nome, tri ? 6.4 : 8, cxm, t.y + (t.y < 0 ? -13.5 : 13.5), '#1c2530'); }
          const lg = { motor: ['Δ 220 V: 1-6 · 2-4 · 3-5', 'Y 380 V: 4-5-6 juntos'], motorm: ['220 V: L1 em 1 · 2-3-5 juntos · L2 em 4-6', '127 V: 1-3-5 na fase · 2-4-6 no neutro'], motord: ['4 polos: rede em 1U 1V 1W', '2 polos: une 1U-1V-1W, rede em 2U 2V 2W'] }[c.tipo]; txt(x, lg[0], tri ? 3.9 : 3.5, -14, -2.2, '#3a4753'); txt(x, lg[1], tri ? 3.9 : 3.5, -14, 3, '#3a4753');
        }, 5);
        poe(gr, caixa(0.16, 0.005, 0.09, mat(0xe9ebe6)), X0, cy + 0.1245, 0).userData = corpoU;
        const tp = poe(gr, plano(0.16, 0.09, tampa), X0, cy + 0.1272, 0); tp.rotation.x = -Math.PI / 2; tp.userData = corpoU; alvos.push(tp);
        { const jm = P3.junta(); for (const t of d.term) { P3.borneEm(jm, corT(t.cor), t.x, -t.y); borneAlvo(gr, c.id + '.' + t.id, -0.06 + t.x / 1000, cy + 0.1267, t.y / 1000, new V3(0, 1, 0)); } for (const sx of [-1, 1]) for (const sy of [-1, 1]) jm.parafuso(2.4, 10 + sx * 73.5, sy * 38.5, 0, sx + sy * 0.4); const gm = poe(gr, jm.fecha(), -0.06, cy + 0.1272, 0); gm.rotation.x = -Math.PI / 2; }
        const NUMB = { U1: 1, V1: 2, W1: 3, U2: 4, V2: 5, W2: 6 };      // numeração dos cabos (1 a 6) ao lado do nome de cada ponta
        const pl = placaTex(120, 76, (x) => {
          if (!tri) { const D = SIM.MOTORES[c.tipo], L = c.tipo === 'motorm' ? [['MOTOR MONOFÁSICO DE INDUÇÃO', 6], ['0,37 kW (1/2 cv) · 4 polos · 60 Hz', 5], ['127/220 V · 8,6/4,3 A · 1720 rpm', 5], ['Capacitor de partida 230 µF', 4.6], ['127 V: L em 1-3-5 · N em 2-4-6', 4.4], ['220 V: L1 em 1 · une 2-3-5 · L2 em 4-6', 4.4], ['Inverter: trocar 5 com 6', 4.4]] : [['MOTOR DAHLANDER · 2 VELOCIDADES', 6], ['4 polos: 0,63 kW · 1715 rpm · 2,9 A', 5], ['2 polos: 0,80 kW · 3420 rpm · 3,1 A', 5], ['220 V · 60 Hz · conjugado constante', 4.6], ['Baixa (Δ): L1-1U · L2-1V · L3-1W', 4.4], ['Alta (YY): une 1U-1V-1W', 4.4], ['L1-2U · L2-2V · L3-2W', 4.4]]; void D; x.fillStyle = '#c6cacc'; x.beginPath(); x.roundRect(-60, -38, 120, 76, 3); x.fill(); x.strokeStyle = '#8a9298'; x.lineWidth = 0.6; x.strokeRect(-58, -36, 116, 72); L.forEach(([t, h], i) => txt(x, t, h, 0, -28 + i * 9.4, i ? '#14171a' : '#0b3f8a', i ? 700 : 800)); return; }
          const P = SIM.PLACA, br = (v) => String(v).replace('.', ','), cl = '#14171a', fr = '#4a5258';
          const campo = (rot, val, x0, x1, cy) => { x.strokeStyle = '#7f878e'; x.lineWidth = 0.35; x.strokeRect(x0, cy - 4.3, x1 - x0, 8.6); x.textAlign = 'left'; txt(x, rot, 2.5, x0 + 1, cy - 2.5, fr, 700); x.textAlign = 'center'; txt(x, val, 4.5, (x0 + x1) / 2, cy + 1.5, cl, 700); };
          x.fillStyle = '#c6cacc'; x.beginPath(); x.roundRect(-60, -38, 120, 76, 3); x.fill(); x.strokeStyle = '#8a9298'; x.lineWidth = 0.6; x.strokeRect(-58, -36, 116, 72);
          for (const [rx, ry] of [[-55, -33], [55, -33], [-55, 33], [55, 33]]) { x.fillStyle = '#7f878d'; x.beginPath(); x.arc(rx, ry, 1.8, 0, 7); x.fill(); }
          x.textAlign = 'left'; txt(x, 'WEG', 8, -50, -30.5, cl, 800); txt(x, 'W22', 7, -28, -30.5, cl, 800); txt(x, 'IR3 Premium', 3.2, -10, -31.5, fr, 700); txt(x, '3 ~ MOTOR DE INDUÇÃO · GAIOLA', 2.8, -10, -27.6, fr, 700); x.textAlign = 'right'; txt(x, 'IP55 · ISOL. F · S1', 2.8, 50, -31.5, fr, 700); txt(x, 'IEC 60034', 2.8, 50, -27.6, fr, 700);
          campo('kW (cv)', `${br(P.kw)} (${br(P.cv)},0)`, -56, -22, -19.6); campo('CARC.', '80', -20, -4, -19.6); campo('rpm', String(P.rpm), -2, 20, -19.6); campo('Hz', String(P.hz), 22, 38, -19.6); campo('FS', br(P.fs), 40, 56, -19.6);
          campo('V  (Δ/Y)', `${P.v}/${P.vY}`, -56, -22, -10); campo('A  (Δ/Y)', `${br(P.i)}/${br(P.iY)}`, -20, 14, -10); campo('cos φ', P.cos.toFixed(2).replace('.', ','), 16, 35, -10); campo('REND. %', br(P.rend), 37, 56, -10);
          // esquemas de ligação com o nome e o número (1 a 6) de cada ponta
          const esquema = (x0, x1, titulo, estrela) => {
            x.strokeStyle = '#7f878e'; x.lineWidth = 0.35; x.strokeRect(x0, -4.2, x1 - x0, 38.4); x.save(); x.translate(x0 + 4.2, 15); x.rotate(-Math.PI / 2); x.textAlign = 'center'; txt(x, titulo, 4, 0, 0, '#0b3f8a', 800); x.restore();
            const larg = x1 - x0 - 9, cols = [0, 1, 2].map((k) => x0 + 9 + larg * (k + 0.5) / 3), cima = ['W2', 'U2', 'V2'], baixo = ['U1', 'V1', 'W1']; x.strokeStyle = cl; x.lineWidth = 0.6; x.textAlign = 'center';
            cols.forEach((cx, k) => { txt(x, `${cima[k]} (${NUMB[cima[k]]})`, 3.5, cx, 0.6, cl, 700); txt(x, `${baixo[k]} (${NUMB[baixo[k]]})`, 3.5, cx, 23.4, cl, 700); txt(x, 'L' + (k + 1), 3.6, cx, 30.6, '#0b3f8a', 800);
              for (const y of [6.5, 17.5]) { x.beginPath(); x.arc(cx, y, 1.4, 0, 7); x.stroke(); }
              if (!estrela) { x.beginPath(); x.moveTo(cx, 7.9); x.lineTo(cx, 16.1); x.stroke(); } x.beginPath(); x.moveTo(cx, 18.9); x.lineTo(cx, 20.6); x.moveTo(cx, 25.8); x.lineTo(cx, 27.8); x.stroke(); });
            if (estrela) { x.beginPath(); x.moveTo(cols[0] + 1.4, 6.5); x.lineTo(cols[1] - 1.4, 6.5); x.moveTo(cols[1] + 1.4, 6.5); x.lineTo(cols[2] - 1.4, 6.5); x.stroke(); }
          };
          esquema(-56, -1, `Δ  ${P.v} V`, false); esquema(1, 56, `Y  ${P.vY} V`, true);
        }, 9);
        // presa nas aletas da carcaça (peça 01 do CAD), do lado do aluno: vai junto com a carcaça quando o motor abre
        const plM = plano(126, 80, pl, { metalness: 0.55, roughness: 0.4 }); plM.rotation.x = Math.PI / 2; plM.position.set(-4, -101.2, 2); plM.castShadow = false; plM.userData = corpoU; cad.partes['01'].grupo.add(plM);
        // suporte da placa de bornes: quando o motor sai para abrir, a placa e os fios ficam no lugar
        poe(gr, caixa(0.016, cy + 0.108, 0.016, mat(0x4a5057, { metalness: 0.5 })), X0, 0.014 + (cy + 0.108) / 2, -0.108); poe(gr, caixa(0.03, 0.006, 0.075, mat(0x4a5057, { metalness: 0.5 })), X0, cy + 0.1205, -0.078);
        // eixo, acoplamento e disco de freio (giram)
        const rot = new T.Group(); poe(gr, rot, 0, cy, 0);
        poe(rot, eixoX(cil(0.011, 0.16, P3.M.cromoAc, 28)), 0.13, 0, 0); poe(rot, P3.acoplamento(24, 42), 0.098, 0, 0);
        const dt2 = tela(256, 256); const X = dt2.x; X.fillStyle = '#c3c8cc'; X.fillRect(0, 0, 256, 256); X.translate(128, 128); X.fillStyle = '#23262a'; X.beginPath(); X.moveTo(0, 0); X.arc(0, 0, 128, -0.35, 0.35); X.fill(); X.fillStyle = '#f3c300'; X.beginPath(); X.moveTo(0, 0); X.arc(0, 0, 128, Math.PI - 0.12, Math.PI + 0.12); X.fill();
        X.fillStyle = '#8b9197'; for (let i = 0; i < 6; i++) { X.beginPath(); X.arc(Math.cos(i * 1.047 + 0.5) * 80, Math.sin(i * 1.047 + 0.5) * 80, 12, 0, 7); X.fill(); } X.fillStyle = '#7b8187'; X.beginPath(); X.arc(0, 0, 26, 0, 7); X.fill(); dt2.t.needsUpdate = true;
        const face = new T.MeshStandardMaterial({ map: dt2.t, metalness: 0.5, roughness: 0.4 }), disco = som(new T.Mesh(new T.CylinderGeometry(0.082, 0.082, 0.012, 48), [aco, face, face])); eixoX(disco); poe(rot, disco, 0.155, 0, 0);
        const vol = som(new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.034, 48), [mat(0x565c63, { metalness: 0.7, roughness: 0.35 }), face, face])); eixoX(vol); poe(rot, vol, 0.185, 0, 0);
        // freio (pinça) e mancal. O manípulo em cima aperta a pastilha: é o ajuste de carga no eixo
        poe(gr, P3.pinca(), 0.155, cy + 0.066, 0); const mv = new T.Group(); { const Q = P3.junta(), vA = P3.verniz(0xf0b400, { roughness: 0.42 }); Q.cil(4, 26, P3.M.zinco, 0, 0, -18, 16); Q.torno([[0, 4], [9, 4], [10, 6], [10, 11], [9, 13], [0, 13]], vA, 0, 0, 0, 30); for (let i = 0; i < 3; i++) { const a = i * 2.0944; Q.poe(P3.gCil(2.4, 13, 12), P3.M.zinco, Math.cos(a) * 8, Math.sin(a) * 8, 8.5, 0, Math.PI / 2, a); Q.cil(5, 9, vA, Math.cos(a) * 24, Math.sin(a) * 24, 4, 18); } const eixo = new T.Group(); eixo.rotation.x = -Math.PI / 2; eixo.add(mv); poe(gr, eixo, 0.155, cy + 0.112, 0); mv.add(ctlG(Q.fecha(), c.id, 'carga')); const tq = ctl(new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.02, 18), invis), c.id, 'carga'); tq.rotation.x = Math.PI / 2; tq.position.z = 0.008; mv.add(tq); } { const jp = P3.junta(), ch = P3.verniz(0x3f464d, { roughness: 0.55, metalness: 0.35, clearcoat: 0.12 }); jp.poe(P3.gBloco(20, cy * 1000 + 66, 6, 2, 1), ch, 155, (cy * 1000 + 66) / 2 + 13, -62); jp.poe(P3.gBloco(20, 60, 7, 2, 1), ch, 155, cy * 1000 + 78, -30, -Math.PI / 2); gr.add(jp.fecha()); } poe(gr, P3.mancal(cy * 1000 - 14), 0.215, 0.014, 0); poe(gr, caixa(0.016, cy + 0.05, 0.016, mat(0x4a5057, { metalness: 0.5 })), 0.155, (cy + 0.05) / 2 + 0.055, -0.06).visible = false;
        return { gr, rot, cad, gCad, campoL, placaDados: plM, upd: (s, q) => { const m = q && q.dev; if (!m) return; if (q !== banc.motorC) q.angV = (q.angV || 0) + m.w / 60 / 6; else q.angV = motorM.ang; rot.rotation.x = -q.angV; cad.rotor.rotation.x = -q.angV; vol.visible = m.volante; mv.rotation.z += (-(m.carga || 0) * 4 * Math.PI - mv.rotation.z) * 0.3; mv.position.z = -(m.carga || 0) * 0.004; } };
      },
      /** instrumentos: o aparelho em medida real, apoiado na mesa */
      multi(c) {
        const gr = new T.Group(), inc = new T.Group(), a = AP.multi(c); poe(gr, inc, 0, 0.004, -0.02); inc.rotation.x = -1.02; poe(inc, a.gr, 0, 0.104, 0); corpoDe(inc, c, 0.1, 0.2, 0.05, 0, 0.104, 0.024);
        const pe = P3.junta(); pe.bloco(62, 118, 3, P3.M.fosco, 0, 0, 0, 5, 1); const pg = poe(inc, pe.fecha(), 0, 0.1, -0.05); pg.rotation.x = -0.42; return Object.assign(a, { gr, inc, pe: pg, meio: 0.104 });                                     // pé de apoio, aberto atrás
      },
      alic(c) {
        const gr = new T.Group(), inc = new T.Group(), a = AP.alic(c); gr.add(inc); inc.add(a.gr); corpoDe(inc, c, 0.07, 0.16, 0.034, 0, -0.04, 0.017); const mao = a.gr; return Object.assign(a, { gr, inc, mao });
      },
      fasi(c) { const gr = new T.Group(), inc = new T.Group(), a = AP.fasi(c); gr.add(inc); inc.add(a.gr); corpoDe(inc, c, 0.07, 0.122, 0.026, 0, 0, 0.013); return Object.assign(a, { gr, inc }); },
    };
    const CORCH = [0x2f86d6, 0xf08a1c, 0xe0408c, 0x32b862], CTL = ['#4fc3ff', '#ffa32e', '#ff74b4', '#56d98a'];
    AP.osc = (c) => FAB.osc(c); for (const k in MOD) FAB[k] = FAB0;
    FAB.motorm = FAB.motord = FAB.motor;
    /** BNC fêmea do painel, em mm: porca sextavada, corpo de 9,7 mm com os dois pinos da baioneta, isolador branco e o contato central */
    function bncF(J, x, y, z) {
      J.cil(9.4, 0.7, P3.M.zinco, x, y, z, 30); J.poe(new T.CylinderGeometry(8.1, 8.1, 2.6, 6), P3.M.cromoAc, x, y, z + 2, Math.PI / 2, 0, 0); J.torno([[6.3, z + 3.2], [6.3, z + 4.6], [4.85, z + 5], [4.85, z + 13.4], [4.5, z + 14], [4, z + 14], [4, z + 6]], P3.M.cromo, x, y, 0, 28);
      for (const q of [-1, 1]) J.poe(new T.CylinderGeometry(0.95, 0.95, 1.5, 10), P3.M.cromo, x + q * 5.4, y, z + 9.6, 0, 0, Math.PI / 2); J.torno([[3.9, z + 6.5], [3.9, z + 12.2], [1.5, z + 12.2], [1.3, z + 11]], P3.M.branco, x, y, 0, 22); J.torno([[1.3, z + 6], [1.3, z + 11.6], [0.7, z + 11.9], [0.55, z + 9]], P3.M.latao, x, y, 0, 12);
    }
    /** plugue BNC macho no cabo coaxial: luva recartilhada com as rampas da baioneta, corpo crimpado e capa de alívio com o anel da cor do canal. Origem na face do painel, eixo Z */
    const mNiq = mat(0x9ea5ab, { metalness: 0.95, roughness: 0.24 }), mNiE = mat(0x565c62, { metalness: 0.9, roughness: 0.4 });
    function bncM(cor) {
      const J = P3.junta(), C = mNiq, L = [[6.2, 6]]; for (let i = 0; i < 6; i++) L.push([7.3, 7 + i * 1.1], [6.95, 7.5 + i * 1.1]); L.push([7.3, 13.7], [7.3, 17.4], [6.8, 18], [5.1, 18.2]); J.torno(L, C, 0, 0, 0, 32); for (let a = 0; a < 26; a++) J.caixa(0.7, 0.7, 5.6, mNiE, Math.cos(a * Math.PI / 13) * 7.05, Math.sin(a * Math.PI / 13) * 7.05, 7.4);
      for (const q of [0, Math.PI]) for (let k = 0; k < 6; k++) { const a = q + 0.35 + k * 0.17; J.poe(new T.BoxGeometry(0.3, 1.7, 1.5), P3.M.fundo, Math.cos(a) * 7.24, Math.sin(a) * 7.24, 14.6 + k * 0.4, 0, 0, a); }
      J.torno([[6.9, 13.8], [7.42, 13.95], [7.42, 14.5], [6.9, 14.6]], mNiE, 0, 0, 0, 32); J.torno([[5.1, 18], [5.1, 21], [4.5, 21.4], [4.5, 24]], mNiE, 0, 0, 0, 24); const R = [[5.3, 22.6], [5.5, 23.4]]; for (let i = 0; i < 7; i++) { const r = 5.2 - i * 0.32; R.push([r, 27.6 + i * 2.6], [r - 0.75, 28 + i * 2.6], [r - 0.75, 29.4 + i * 2.6]); } R.push([2.9, 46.5], [2.4, 47.2]); J.torno(R, P3.M.fosco, 0, 0, 0, 22); J.cil(2.42, 24, P3.M.fosco, 0, 0, 23.4, 16); J.torno([[5.4, 23.6], [5.85, 23.9], [5.85, 26.7], [5.3, 27]], mat(cor, { roughness: 0.45 }), 0, 0, 0, 24); return J.fecha();
    }
    /** ponta de prova comum de osciloscópio, em mm: ponteira de gancho, anel de apoio dos dedos, chave 1X/10X e capa de alívio. Ponta em Z = 0, cabo em Z = 137 */
    function pontaOsc(cor) {
      const J = P3.junta(), g1 = mat(0x24282d, { roughness: 0.5 }), g2 = mat(0x474e56, { roughness: 0.52 }), mc = mat(cor, { roughness: 0.42 });
      J.torno([[0.05, 0], [0.75, 1.6], [0.8, 12]], P3.M.latao, 0, 0, 0, 10); J.poe(new T.TorusGeometry(1.5, 0.42, 8, 14, Math.PI * 1.35), P3.M.zinco, 1.5, 0, 6, Math.PI / 2, 0.3, 0); J.torno([[1.3, 8], [2, 9], [2.5, 20], [3.6, 33], [4.6, 37], [4.6, 40]], g1, 0, 0, 0, 24); for (let k = 0; k < 4; k++) J.torno([[2.9 + k * 0.3, 22 + k * 3.2], [3.4 + k * 0.32, 22.6 + k * 3.2], [3.4 + k * 0.32, 23.8 + k * 3.2], [2.9 + k * 0.3, 24.4 + k * 3.2]], g1, 0, 0, 0, 24);
      J.torno([[4.4, 40], [7.6, 41], [8, 42.4], [7.6, 43.8], [5, 45]], g1, 0, 0, 0, 30); J.torno([[4.9, 44], [5.2, 50], [5.1, 74], [4.6, 96], [4.3, 104]], g2, 0, 0, 0, 26); J.torno([[5.1, 47.4], [5.65, 47.8], [5.65, 51.4], [5.15, 51.8]], mc, 0, 0, 0, 28); J.torno([[4.4, 98.6], [5, 99], [5, 102.4], [4.4, 102.8]], mc, 0, 0, 0, 28);
      for (let k = 0; k < 7; k++) J.torno([[4.95, 55 + k * 2.2], [5.42, 55.4 + k * 2.2], [5.42, 56.4 + k * 2.2], [4.95, 56.8 + k * 2.2]], g1, 0, 0, 0, 24); J.poe(P3.gBloco(5, 13, 1.4, 1.2, 0.4), g1, 0, 4.2, 81, -Math.PI / 2, 0, 0); J.poe(P3.gBloco(3.2, 4.4, 1.8, 0.8, 0.4), P3.M.branco, 0, 5, 84, -Math.PI / 2, 0, 0);
      const R = [[4.2, 103], [4.4, 104]]; for (let k = 0; k < 8; k++) { const r = 4.3 - k * 0.22; R.push([r, 106 + k * 3.4], [r - 0.7, 106.5 + k * 3.4], [r - 0.7, 108.2 + k * 3.4]); } R.push([2.4, 134.6], [2.2, 136]); J.torno(R, P3.M.fosco, 0, 0, 0, 20); J.poe(new T.CylinderGeometry(1.5, 2.3, 6, 14), g1, 6.4, 0, 53.4, 0, 0, -Math.PI / 2); return J.fecha();
    }
    /** garra jacaré: mandíbulas serrilhadas, pino, mola e capa (preta, ou na cor da ponta) */
    function jacare(cor) {
      const J = P3.junta(), capa = cor ? mat(cor, { roughness: 0.5 }) : P3.M.fosco, Z = P3.M.zinco, em = Math.PI / 2, lado = (larg, comp, esp, r, bv, m, q, x, z, tomba) => { const g = P3.gBloco(larg, comp, esp, r, bv).clone(); g.translate(0, 0, -esp / 2); g.rotateX(em); g.rotateZ(em); g.rotateY(q * tomba); J.poe(g, m, q * x, 0, z); };
      for (const q of [-1, 1]) { lado(5, 27, 0.9, 2, 0.25, Z, q, 1.9, 13.5, 0.045); for (let k = 0; k < 8; k++) J.caixa(1, 4.4, 0.7, Z, q * (0.8 + k * 0.09), 0, 1.6 + k * 1.7); lado(7.6, 26, 2.6, 2.4, 1.1, capa, q, 3.5, 32, 0.05); for (let k = 0; k < 6; k++) J.caixa(0.5, 5.6, 0.9, cor ? capa : P3.M.preto, q * (4.75 + k * 0.1), 0, 26 + k * 2.6); }
      J.poe(new T.CylinderGeometry(1.2, 1.2, 9.6, 14), Z, 0, 0, 20); J.cil(1.9, 5, Z, 0, 0, 17.4, 12); const R = [[3.8, 42], [3.9, 44]]; for (let k = 0; k < 4; k++) { const r = 3.6 - k * 0.45; R.push([r, 45 + k * 2.4], [r - 0.6, 45.4 + k * 2.4], [r - 0.6, 46.6 + k * 2.4]); } R.push([1.5, 55]); J.torno(R, capa, 0, 0, 0, 18); return J.fecha();
    }
    /** peça moldada em Y, onde o cabo coaxial se abre nos dois fios dos jacarés */
    const pecaY = () => { const J = P3.junta(); J.torno([[2.3, 0], [3.4, 2], [4.4, 9], [4.6, 17], [3.8, 23], [2.6, 26]], P3.M.fosco, 0, 0, 0, 20); for (let k = 0; k < 3; k++) J.torno([[4.2, 11 + k * 3], [4.95, 11.4 + k * 3], [4.95, 12.6 + k * 3], [4.2, 13 + k * 3]], P3.M.preto, 0, 0, 0, 20); return J.fecha(); };
    /** sonda de corrente: garra articulada com o corpo na mão. O fio passa em Z pela origem; o cabo sai em -Y */
    function sondaI(cor, i, txc) {
      const J = P3.junta(), g1 = mat(0x23272c, { roughness: 0.6 }), g2 = mat(0x3b4148, { roughness: 0.55 }), mc = mat(cor, { roughness: 0.45 }), arco = (s, r0, r1, a0, a1, e2) => { const F = new T.Shape(); F.absarc(0, 0, r1, a0, a1, false); F.absarc(0, 0, r0, a1, a0, true); const g = new T.ExtrudeGeometry(F, { depth: e2 - 1.6, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.8, bevelSegments: 2, curveSegments: 22 }); g.translate(0, 0, -e2 / 2 + 0.8); return g; };
      for (const s of [0, 1]) { const a0 = s ? Math.PI / 2 + 0.035 : -Math.PI / 2 + 0.05, a1 = s ? Math.PI * 1.5 - 0.05 : Math.PI / 2 - 0.035; J.poe(arco(s, 10.2, 17.4, a0, a1, 13), g1, 0, 0, 0); J.poe(arco(s, 12.6, 15.2, a0 + 0.25, a1 - 0.3, 14), mc, 0, 0, 0); }
      J.poe(P3.gBloco(29, 18, 17, 6, 1.6), g1, 0, -23, -8.5); J.poe(P3.gBloco(25, 50, 16, 6, 2.2), g2, 0, -50, -8); J.poe(P3.gBloco(7, 26, 11, 3, 1.4), g1, 14.4, -36, -5.5, 0, 0, 0.1); for (let k = 0; k < 6; k++) J.caixa(1, 1.4, 9, P3.M.fosco, 17.4 + k * 0.28, -29 - k * 3, -4.5);
      J.poe(P3.gBloco(19, 3, 0.5, 1, 0.15), mc, 0, -32.6, 7.8); const R = [[4.6, 0]]; for (let k = 0; k < 5; k++) { const r = 4.6 - k * 0.35; R.push([r, 1.5 + k * 2.2], [r - 0.7, 1.9 + k * 2.2], [r - 0.7, 3 + k * 2.2]); } R.push([2.3, 13]); J.poe(new T.LatheGeometry(R.map(([r, y]) => new T.Vector2(r, y)), 18), P3.M.fosco, 0, -74.4, 0, Math.PI, 0, 0);
      const gr = J.fecha(), e = P3.etiqueta(22, 40, (x) => { x.clearRect(-11, -20, 22, 40); txt(x, 'SONDA DE', 2.7, 0, -11.4, '#e9edf0', 700); txt(x, 'CORRENTE', 2.7, 0, -7.6, '#e9edf0', 700); txt(x, 'CH' + (i + 1), 7, 0, 1.6, txc, 800); txt(x, 'CA / CC', 2.7, 0, 9.6, '#b9c2c9', 600); }, 0, 0, 14, { transparent: true, depthWrite: false }); e.position.set(0, -0.052, 0.0083); gr.add(e); return gr;
    }
    /** fim de curso com rolete e chave de nível: clique muda o estado, como se a máquina apertasse */
    // Minipa MO-1102E: 306 x 138 x 124 mm. Posição e cor de cada tecla, botão e conector tiradas da foto do produto em minipa.com.br (0,397 mm por ponto da foto)
    FAB.osc = function (c) {
      const gr = new T.Group(), W = 306, HH = 138, y0 = 81, F = 40, ES = '#2a3036', AZ = '#2f86d6', LJ = '#f08a1c', BX = [60.6, 90.8, 121.4], PI = Math.PI;
      const frente = placaTex(W, HH, (x) => { x.clearRect(-W / 2, -HH / 2, W, HH); const t = (s, px, X, Y, cor = ES, p = 700) => txt(x, s, px, X, -Y, cor, p), lin = (a, b, c2, d) => { x.beginPath(); x.moveTo(a, -b); x.lineTo(c2, -d); x.stroke(); };
        x.fillStyle = '#e02b20'; for (const [a, w] of [[-143, 9], [-138.6, 8], [-134.6, 7]]) { x.beginPath(); x.moveTo(a, -53.4); x.lineTo(a + w / 2, -53.4 - w * 0.8); x.lineTo(a + w, -53.4); x.fill(); } x.textAlign = 'left'; x.font = 'italic 700 6px Georgia, "Times New Roman", serif'; x.fillStyle = '#17191c'; x.fillText('Minipa', -127, -56.8); x.textAlign = 'left'; t('MO-1102E', 3.8, -104, 56.6, '#17191c', 700); x.font = 'italic 600 3px Arial, Helvetica, sans-serif'; x.fillStyle = '#2a3036'; x.fillText('DIGITAL STORAGE OSCILLOSCOPE', -76, -56.6); t('100MHz', 2.3, 0, 58.2, ES, 600); t('1GS/s', 2.3, 0, 55.4, ES, 600); x.textAlign = 'center';
        t('MULTIPURPOSE', 2, 60.6, 55.2, ES, 700); t('SELECT', 1.7, 50.6, 35.4, ES, 600); x.strokeStyle = '#8b939a'; x.lineWidth = 0.35; lin(45, 28.6, 150, 28.6); lin(79.6, 28.6, 79.6, 21); lin(114.6, 28.6, 114.6, 21); lin(79.6, -18, 79.6, -36); lin(114.6, -6, 114.6, -36);
        t('VERTICAL', 3, 63.4, 24.8, ES, 800); t('HORIZONTAL', 3, 97.5, 24.8, ES, 800); t('TRIGGER', 3, 131, 24.8, ES, 800); t('⬍ POSITION', 1.9, 61.4, 20.8, ES, 600); t('◂ POSITION ▸', 1.9, 98.4, 20.8, ES, 600); t('⬍ LEVEL', 1.9, 134, 20.8, ES, 600); t('⬍ SCALE', 1.9, 60.6, -9.4, ES, 600); t('◂ SCALE ▸', 1.9, 98.4, -9.4, ES, 600); t('VOLTS/DIV', 2.1, 60.6, -31.6, ES, 700); t('SEC/DIV', 2.1, 98.4, -31.6, ES, 700); t('V', 1.8, 50, -27, ES); t('mV', 1.8, 71.6, -27, ES); t('s', 1.8, 88, -27, ES); t('ns', 1.8, 109, -27, ES);
        [[0, AZ, 'X'], [1, LJ, 'Y']].forEach(([i, cor, e]) => { const X = BX[i]; x.strokeStyle = cor; x.lineWidth = 2.6; x.beginPath(); x.arc(X, 50.4, 12.2, Math.PI * 1.12, Math.PI * 1.88); x.stroke(); t(String(i + 1), 3.6, X, -38.6, '#17191c', 800); x.fillStyle = '#2a3036'; x.fillRect(X - 15.4, 41.4, 3.6, 3.6); t(e, 2.6, X - 13.6, -43.3, '#ffffff', 800); t('⏚', 3, X - 12, -62, ES, 400); }); t('EXT', 2.3, 121.4, -37.6, ES, 700); t('TRIG', 2.3, 121.4, -40.4, ES, 700); t('⏚', 3, 109.4, -62, ES, 400);
        t('PROBE', 1.7, 138, -37.4, ES, 600); t('COMP', 1.7, 138, -39.6, ES, 600); t('≈3V', 1.7, 138, -41.8, ES, 600); t('1kHz', 1.7, 138, -44, ES, 600); x.fillStyle = '#f0a000'; x.beginPath(); x.moveTo(104.6, 55); x.lineTo(107, 59.2); x.lineTo(102.2, 59.2); x.fill(); t('!', 2.6, 104.6, -57.8, '#17191c', 800); t('All inputs', 1.4, 104.6, -61.4, ES, 600); t('1MΩ ‖ 18pF', 1.4, 104.6, -63.2, ES, 600); t('400Vpk Max', 1.4, 104.6, -65, ES, 600); x.strokeStyle = '#59646e'; x.lineWidth = 0.4; x.beginPath(); x.moveTo(-83, 63.4); x.lineTo(-83, 66); x.moveTo(-85, 64.6); x.lineTo(-83, 66.2); x.lineTo(-81, 64.6); x.stroke(); }, 5);
      const J = P3.junta(), cz1 = mat(0xeceeed, { roughness: 0.46 }), pn = mat(0xcdd1d4, { roughness: 0.5 }), cl = mat(0xf5f6f4, { roughness: 0.4 }), es = mat(0x4a5058, { roughness: 0.48 }), kb = mat(0xe6e8e7, { roughness: 0.38 }), kt = mat(0xb4b9be, { roughness: 0.4, metalness: 0.15 });
      J.bloco(W, HH, 118, cz1, 0, y0, F - 118, 13, 4); J.bloco(162, 99, 1.8, P3.M.pretoBr, -61, y0 + 5, F - 0.7, 2.4, 0.5); J.bloco(108, 127, 1.4, pn, 97, y0 - 3.5, F - 0.6, 9, 0.7);                                       // corpo branco, moldura da tela e o painel de comandos, mais escuro
      J.bloco(154, 20, 2.6, cz1, -66, y0 - 58, F - 1.2, 7, 1.3); J.bloco(15, 8, 1.8, cl, -83, y0 - 58, F + 0.6, 1.6, 0.5); J.caixa(11, 4.6, 1.4, P3.M.fundo, -83, y0 - 58, F + 1.4); J.caixa(8.4, 1.5, 0.6, cl, -83, y0 - 58.8, F + 2.3);              // queixo sob a tela e a porta USB
      for (const x of [-96, 98]) { J.bloco(46, 14, 74, cz1, x, y0 - 75.4, F - 86, 4, 2); J.caixa(40, 2.2, 60, P3.M.fosco, x, y0 - 81.4, F - 80); } J.poe(P3.gCil(4.6, 3.4, 20), mat(0xa9afb4), -106, y0 + 68.4, F - 14, -PI / 2);                    // pés e o botão liga/desliga, em cima
      for (let i = 0; i < 9; i++) J.caixa(0.8, 2.2, 46, P3.M.fundo, 153, y0 + 34 - i * 6, F - 84);                                                                                                 // respiros na lateral
      for (const y of [-47.4, -53.4]) { J.bloco(3.4, 3.4, 5, P3.M.zinco, 146.4, y0 + y, F - 0.4, 0.6, 0.3); J.caixa(5.4, 4.6, 0.5, P3.M.fundo, 146.4, y0 + y, F + 0.2); }                           // terminais do sinal de compensação
      const GK = {}, gk = (k, x, y, r) => { J.torno([[r + 1.5, F], [r + 1.5, F + 0.8], [r + 0.2, F + 1.4]], kt, x, y0 + y, 0, 32); const Q = P3.junta(); Q.torno([[r, 0], [r, 1], [r * 0.95, 9.4], [r * 0.86, 10.6], [0, 10.9]], kb, 0, 0, 0, 36); const nf = Math.round(r * 2.4); for (let a = 0; a < nf; a++) Q.poe(P3.gCil(0.55, 7, 6), kb, Math.cos(a / nf * 2 * PI) * r * 0.985, Math.sin(a / nf * 2 * PI) * r * 0.985, 1.6); Q.cil(r * 0.72, 0.4, kt, 0, 0, 10.75, 28); Q.caixa(1, r * 0.62, 0.4, P3.M.grafite, 0, r * 0.42, 10.95); GK[k] = P3.poe(gr, ctlG(Q.fecha(), c.id, 'osck', { k }), x, y0 + y, F + 0.9); };
      const TO = [], tk = (k, x, y, t, m, ct = '#2a3036', w = 13, h = 8, px = 1.9, r = 2) => { const Q = P3.junta(); Q.bloco(w, h, 3, m, 0, 0, 0, r, 0.7); const q = ctlG(Q.fecha(), c.id, 'osctec', { k }); if (t) q.add(P3.etiqueta(w - 0.6, h - 0.6, (x2) => { x2.clearRect(-20, -8, 40, 16); t.split('\n').forEach((s, i, a) => txt(x2, s, px, 0, (i - (a.length - 1) / 2) * px * 1.15 + 0.1, ct, 800)); }, 3.06, 0.4, 20, { transparent: true, depthWrite: false })); J.bloco(w + 1.6, h + 1.6, 0.6, P3.M.grafite, x, y0 + y, F + 0.4, r + 0.6, 0.2); P3.poe(gr, q, x, y0 + y, F + 0.8); TO.push([k, q, SIM.mola(), F + 0.8]); return q; };
      tk('prtsc', 34, 54, 'PrtSc', mat(0x3f8fd8, { roughness: 0.35 }), '#fff', 10.4, 10.4, 1.9, 5.2); tk('menu', 34, 41, 'MENU', cl, ES, 12.6, 7); [29, 14, -0.5, -15, -30].forEach((y, i) => tk('f' + i, 34, y, 'F' + (i + 1), es, '#fff', 13.4, 8.4, 2.1));
      [['measure', 80.5, 49, 'MEASURE'], ['acquire', 98.4, 49, 'ACQUIRE'], ['storage', 116.2, 49, 'STORAGE'], ['cursor', 80.5, 37, 'CURSOR'], ['display', 98.4, 37, 'DISPLAY'], ['utility', 116.2, 37, 'UTILITY']].forEach(([k, x, y, t]) => tk(k, x, y, t, cl, ES, 13.4, 8, 1.75));
      const mRun = new T.MeshStandardMaterial({ color: 0xf5f6f4, roughness: 0.38, emissive: 0x23c552, emissiveIntensity: 0.5 }); tk('run', 134.5, 49, 'RUN\nSTOP', mRun, ES, 12, 8.4, 1.9); tk('auto', 134.5, 37, 'AUTO', mat(0x3f8fd8, { roughness: 0.35 }), '#fff', 12, 8.4, 2);
      const mC = [0x4fc3ff, 0xffa32e].map((h) => new T.MeshStandardMaterial({ color: 0xf5f6f4, roughness: 0.36, emissive: h, emissiveIntensity: 0 })); [[4.4, 0x2f86d6], [-9.1, 0xf08a1c]].forEach(([y, h], i) => { J.bloco(15.4, 10.8, 1, mat(h, { roughness: 0.4 }), 79.7, y0 + y, F + 0.5, 2.8, 0.3); tk('ch' + i, 79.7, y, 'CH' + (i + 1), mC[i], ES, 12.4, 7.8, 2.2); });
      tk('math', 61.4, -2, 'MATH', cl, ES, 12.6, 7.6, 1.9); tk('hor', 98, -2, 'HORI\nMENU', es, '#fff', 12.6, 7.8, 1.75); tk('zero', 115.8, -2, 'SET\nTO ZERO', cl, ES, 12.6, 7.8, 1.6); tk('trig', 133.7, -2, 'TRIG\nMENU', es, '#fff', 12.6, 7.8, 1.75); tk('default', 133.3, -15.5, 'DEFAULT', mat(0x8fb3cf, { roughness: 0.4 }), '#fff', 13, 8.4, 1.7); tk('help', 133.3, -27.4, 'HELP', cl, ES, 13, 8.4, 2);
      gk('m', 60.6, 43, 7.6); gk('ys', 61.4, 13.5, 5.2); gk('pos', 98.4, 13.5, 5.2); gk('trig', 134, 13.5, 5.2); gk('vs', 60.6, -20, 8.4); gk('tb', 98.4, -20, 8.4);
      BX.forEach((x, i) => { J.cil(11.2, 0.9, i < 2 ? mat([0x2f86d6, 0xf08a1c][i], { roughness: 0.4 }) : kt, x, y0 - 50.4, F + 0.3, 36); J.cil(9.4, 1.1, cl, x, y0 - 50.4, F + 0.4, 36); bncF(J, x, y0 - 50.4, F + 1.2); });
      gr.add(J.fecha()); poe(gr, plano(W / 1000, HH / 1000, frente, { transparent: true, depthWrite: false }), 0, y0 / 1000, (F + 0.95) / 1000); const corpo = poe(gr, new T.Mesh(new T.BoxGeometry(W / 1000, HH / 1000, 0.118), invis), 0, y0 / 1000, (F - 59) / 1000); corpo.userData = { kind: 'corpo', id: c.id }; alvos.push(corpo);
      const tl = tela(800, 480), mt = poe(gr, new T.Mesh(new T.PlaneGeometry(0.154, 0.0924), new T.MeshBasicMaterial({ map: tl.t, toneMapped: false })), -0.061, (y0 + 5) / 1000, (F + 1.2) / 1000); ctl(mt, c.id, 'osctela');
      const vd = poe(gr, new T.Mesh(new T.PlaneGeometry(0.158, 0.096), new T.MeshPhysicalMaterial({ color: 0x0a0d10, transparent: true, opacity: 0.08, roughness: 0.04, clearcoat: 1, depthWrite: false })), -0.061, (y0 + 5) / 1000, (F + 1.4) / 1000); vd.raycast = () => {};
      const v = { gr, lcd: tl, w: W, h: 160, p: 124, bornes: {} }; v.bnc = []; [0, 1, 2, 3].forEach((i) => {
        const X = BX[Math.min(i, 2)], pl = bncM(CORCH[i]), o3 = (pai, x, y, z) => { const o = new T.Object3D(); o.position.set(x / 1000, y / 1000, z / 1000); pai.add(o); return o; }; pl.position.set(X / 1000, (y0 - 50.4) / 1000, (F + 1.2) / 1000); pl.visible = false; gr.add(pl); v.bnc.push(pl);
        v['j_g' + (i + 1)] = v['j_a' + (i + 1)] = v['j_b' + (i + 1)] = o3(gr, X, y0 - 50.4, F + 21); });
      let n = 0; const vira = (k, a) => { GK[k].rotation.z += (a - GK[k].rotation.z) * 0.4; }; v.upd = (s) => { for (const [k, m, mo, z] of TO) { const p = mo(c.tecla === k); m.position.z = (z - 1.5 * p) / 1000; } if (s && s.ch) { const h = s.ch[s.sel || 0]; vira('tb', s.tb * 0.35); vira('pos', -(s.pos || 0) * 0.5); vira('trig', -(s.trig.f === 'rede' ? 0 : s.trig.n / SIM.oscDiv(s.ch[s.trig.f])) * 0.6); vira('vs', h.v * 0.5); vira('ys', -(h.y || 0) * 0.6); vira('m', -((s.cur && s.cur[s.curSel || 'a']) || 0) * 0.5); mRun.emissive.setHex(s.parado ? 0xff2a1a : 0x23c552); mC[0].emissiveIntensity = s.ch[0].on ? 0.55 : 0; mC[1].emissiveIntensity = s.ch[1].on ? 0.55 : 0; } if (n++ % 6) return; SIM.desenhaOsc(tl.x, 800, 480, banc); tl.t.needsUpdate = true; }; return v;
    };

    function posiciona(c) {
      const v = vistas[c.id]; if (!v) return;
      if (TIPOS[c.tipo].plano === 'painel') v.gr.position.set(c.x, MESA_Y + c.y, 0); else v.gr.position.set(c.x, MESA_Y, c.y);
      v.gr.updateMatrixWorld(true);
    }
    function reconstruir() { if (estrDe !== chaveEstr()) { estrDe = chaveEstr(); montaEstrutura(); } motorM.pontesOk = false; setTimeout(motorAparencia, 0);
      gComp.clear(); gFios.clear(); vistas = {}; termos = {}; alvos = alvos.filter((a) => a.userData.kind === 'ponta' || a.userData.kind === 'garra'); fiosV = {};
      for (const c of banc.comps) addVista(c);
      for (const f of banc.fios) fazFio(f);
      sel = null; pend = null; marcaSel();
    }

    // ---------------------------------------------------------------- fios (cabos banana) e pontas do multímetro
    const posT = (ref) => { const m = termos[ref]; if (!m) return null; const p = new V3(); m.getWorldPosition(p); const n = m.userData.normal; return { p: p.addScaledVector(n, -0.004), n }; };
    // ---- cabo maleável: cada fio é uma corrente de nós com gravidade (integração de Verlet). Ele pende entre os plugues,
    // deita na mesa, encosta no painel e contorna o inversor, o disjuntor e o motor. Arrastar um ponto do fio leva o cabo
    // junto; ao soltar, o ponto fica preso numa presilha, que pode ser movida de novo ou retirada.
    const RC = 0.0026, FOLGA = (d, fr, sb = 0.03) => d * 1.10 + sb * fr, GRAV = 9.8 / (120 * 120);
    let caixas = [], placas = [], versao = '';
    /** volume de verdade do aparelho, medido na malha 3D, em relação ao centro do módulo. Peça rasa (menos de 1 cm) não conta */
    function medeCaixa(v, a) {
      const q = v.gr.quaternion.clone(), L = [], p = v.gr.position; v.gr.quaternion.identity(); v.gr.updateMatrixWorld(true); a.gr.traverse((o) => { if (!o.isMesh || !o.visible || !o.geometry.attributes.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false || (m.transparent && m.opacity < 0.06) || m === invis) return; const b = new T.Box3().setFromObject(o); if (!b.isEmpty()) L.push(b); }); v.gr.quaternion.copy(q); v.gr.updateMatrixWorld(true);
      const J = []; for (let b of L) { b = b.clone().expandByScalar(0.0015); for (let k = 0; k < J.length;) { if (J[k].max.x > b.min.x && J[k].min.x < b.max.x && J[k].max.y > b.min.y && J[k].min.y < b.max.y) { b.union(J[k]); J.splice(k, 1); k = 0; } else k++; } J.push(b); }        // peças que se encostam viram um corpo só; chave solta ao lado vira outro
      return J.filter((b) => b.max.z - p.z > 0.01).map((b) => ({ x0: b.min.x - p.x, x1: b.max.x - p.x, y0: b.min.y - p.y, y1: b.max.y - p.y, z1: b.max.z - p.z })); }
    function atualizaCaixas() {                                  // volumes que o cabo não atravessa
      caixas = []; placas = [];
      for (const c of banc.comps) {
        const y = MESA_Y + c.y, d = TIPOS[c.tipo]; if (d.plano === 'painel') placas.push({ modo: 'placa', x0: c.x - d.w / 2000, x1: c.x + d.w / 2000, y0: y - d.h / 2000, y1: y + d.h / 2000 });
        const v = vistas[c.id], a = v && v.ap;
        if (a && d.plano === 'painel') { for (const k of v.cx || (v.cx = medeCaixa(v, a))) caixas.push({ x0: c.x + k.x0 - 0.001, x1: c.x + k.x1 + 0.001, y0: y + k.y0 - 0.001, y1: y + k.y1 + 0.001, z0: -1, z1: k.z1 + 0.002, modo: 'frente' }); }
        else if (TIPOS[c.tipo].maq) caixas.push({ x0: c.x - 0.245, x1: c.x + 0.235, y0: MESA_Y, y1: MESA_Y + 0.205, z0: c.y - 0.092, z1: c.y + 0.092, modo: 'volta' });
      }
      versao = caixas.concat(placas).map((b) => (b.x0 * 1000 | 0) + ',' + (b.y0 * 1000 | 0) + ',' + (b.x1 * 1000 | 0) + ',' + (b.y1 * 1000 | 0)).join() + '|';
    }
    const FACE = -0.002, HP = 0.0066, noPainel = (p, f = 0) => Math.abs(p.x) < PW / 2 - f && p.y > MESA_Y + f && p.y < MESA_Y + PH - f;   // face da chapa perfurada e altura do cabo na presilha
    /** o cabo passa por cima da moldura de alumínio (10,5 mm à frente da chapa) e nunca vai para trás do painel. Perto da moldura o limite cai aos poucos, para ele descer em curva */
    function naFrente(p, r) {
      if (p.z >= 0.016 + r || p.z < -0.6 || p.y < MESA_Y - 0.3 || p.y > MESA_Y + PH + 0.06 || Math.abs(p.x) > PW / 2 + 0.045) return; const y = p.y - MESA_Y;
      const m = Math.min(y - 0.0225, PH + 0.0175 - y, PW / 2 - 0.0025 - Math.abs(p.x)), placa = noPainel(p) && placas.some((b) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1), lim = placa ? 0.016 : FACE + (0.0128 - FACE) * Math.max(0, Math.min(1, (0.03 - m) / 0.026)); if (p.z < lim + r) p.z = lim + r;
    }
    // ---- caminho do cabo: ele dá a volta nos aparelhos em vez de passar por cima deles (a frente do CLP, do inversor e do disjuntor fica sempre livre)
    const cruza = (ax, ay, bx, by, x0, y0, x1, y1) => { let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay; for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) { if (Math.abs(p) < 1e-9) { if (q <= 0) return false; } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } } return t1 - t0 > 1e-6; };
    /** menor caminho de A até B sem cruzar aparelho (quinas das caixas com folga m). Devolve { L, lado } ou null se não precisar ou não houver passagem */
    function rota(A, B, m, tudo) {
      const O = [], T3 = tudo ? caixas.concat(placas) : caixas; T3.forEach((b, i) => { if (b.modo === 'volta') return; const o = [b.x0 - m, b.y0 - m, b.x1 + m, b.y1 + m, i, m], dentro = (p) => p.x > o[0] && p.x < o[2] && p.y > o[1] && p.y < o[3]; if (dentro(A) || dentro(B)) { const k = Math.min(m, 0.004); o[0] = b.x0 - k; o[1] = b.y0 - k; o[2] = b.x1 + k; o[3] = b.y1 + k; o[5] = k; if (dentro(A) || dentro(B)) return; } O.push(o); });
      const livre = (a, b) => O.every((o) => !cruza(a[0], a[1], b[0], b[1], o[0], o[1], o[2], o[3])), a = [A.x, A.y], b = [B.x, B.y]; let L = [a, b]; if (!livre(a, b)) {
        const e = 0.0006, Q = [a, b]; for (const o of O) for (const [x, y] of [[o[0] - e, o[1] - e], [o[2] + e, o[1] - e], [o[0] - e, o[3] + e], [o[2] + e, o[3] + e]]) if (Math.abs(x) < PW / 2 - 0.004 && y > MESA_Y + 0.012 && y < MESA_Y + PH - 0.004 && !O.some((z) => x > z[0] && x < z[2] && y > z[1] && y < z[3])) Q.push([x, y]);
        const D = Q.map(() => Infinity), P = Q.map(() => -1), F = Q.map(() => false); D[0] = 0; for (;;) { let u = -1; for (let k = 0; k < Q.length; k++) if (!F[k] && D[k] < Infinity && (u < 0 || D[k] < D[u])) u = k; if (u < 0 || u === 1) break; F[u] = true; for (let k = 1; k < Q.length; k++) if (!F[k]) { const w = D[u] + Math.hypot(Q[k][0] - Q[u][0], Q[k][1] - Q[u][1]) + 0.004; if (w < D[k] && livre(Q[u], Q[k])) { D[k] = w; P[k] = u; } } }
        if (D[1] === Infinity) return null; L = []; for (let k = 1; k >= 0; k = P[k]) L.unshift(Q[k]); }
      // em cada altura do cabo, para que lado de cada aparelho ele sai: o mesmo lado em que o caminho está naquele ponto
      let c = 0; const T0 = [0]; for (let k = 0; k + 1 < L.length; k++) T0.push(c += Math.hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1])); const lado = []; for (let z = 0, k = 0; z < 48; z++) { const t = c * z / 47; while (k < L.length - 2 && t > T0[k + 1]) k++; const f = (t - T0[k]) / (T0[k + 1] - T0[k] || 1), X = L[k][0] + (L[k + 1][0] - L[k][0]) * f, Y = L[k][1] + (L[k + 1][1] - L[k][1]) * f, q = {}; for (const o of O) { const hw = (o[2] - o[0]) / 2, hh = (o[3] - o[1]) / 2, x = X - (o[0] + o[2]) / 2, y = Y - (o[1] + o[3]) / 2, ex = Math.abs(x) - hw, ey = Math.abs(y) - hh; if (Math.max(ex, ey) < 0.35) q[o[4]] = { d: ex > ey ? (x < 0 ? 0 : 1) : y < 0 ? 2 : 3, m: o[5] }; } lado.push(q); }
      return { L, lado, c };
    }
        /** põe o ponto do lado combinado da caixa */
    const foraDe = (p, b, q, r) => { if (q.d === 0) p.x = b.x0 - q.m - r; else if (q.d === 1) p.x = b.x1 + q.m + r; else if (q.d === 2) p.y = b.y0 - q.m - r; else p.y = b.y1 + q.m + r; };
    /** ponto preso ou arrastado com a mão nunca fica dentro nem na frente de um aparelho: vai para o lado mais perto */
    function aoLado(p) { if (p.z > 0.3) return; for (let n = 0; n < 3; n++) { let m = false; for (const b of caixas) { if (b.modo !== 'frente' || p.x <= b.x0 - 0.006 || p.x >= b.x1 + 0.006 || p.y <= b.y0 - 0.006 || p.y >= b.y1 + 0.006) continue; const d = [p.x - b.x0, b.x1 - p.x, p.y - b.y0, b.y1 - p.y]; foraDe(p, b, { d: d.indexOf(Math.min(...d)), m: 0.0065 }, 0); m = true; } if (!m) break; } }
    function colide(p, lado) {
      naFrente(p, RC);
      if (lado) for (const i in lado) { const b = i < caixas.length ? caixas[i] : placas[i - caixas.length], q = lado[i]; if (b && p.x > b.x0 - q.m && p.x < b.x1 + q.m && p.y > b.y0 - q.m && p.y < b.y1 + q.m && p.z < 0.42) foraDe(p, b, q, 0); }
      for (const b of caixas) if (p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1 + RC) {
        if (b.modo === 'frente') p.z = b.z1 + RC;
        else { const dc = b.y1 + RC - p.y, df = b.z1 + RC - p.z, dt = p.z - (b.z0 - RC); if (dc <= df && dc <= dt) p.y = b.y1 + RC; else if (df <= dt) p.z = b.z1 + RC; else p.z = b.z0 - RC; }
      }
      if (p.y < MESA_Y + RC && p.z > -0.1 && p.z < 0.79 && Math.abs(p.x) < PW / 2 + 0.12) { p.y = MESA_Y + RC; return true; }           // tampo da mesa
      return false;
    }
    const pino = (m) => som(new T.Mesh(P3.gPlugue(), m));                    // pino banana de segurança
    const poePino = (c, p, n) => { c.position.copy(p).addScaledVector(n, 0.017); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), n); };
    /** pontas(): { a, na, b, nb } em coordenadas do mundo (ou null); fixos(): Map índice do nó -> posição (presilhas e nó arrastado) */
    function criaCorda(raio, material, pontas, fixos, o) {
      const c = { raio, liso: !!o, dobra: (o && o.dobra) || 1.72, sobra: o && o.sobra !== undefined ? o.sobra : 0.03, pontas, fixos: fixos || (() => new Map()), nos: [], ant: [], seg: [], n: 0, acordada: 0, mesh: som(new T.Mesh(new T.BufferGeometry(), material), true, false) };
      const e = pontas(); if (!e) return c;
      const a1 = e.a.clone().addScaledVector(e.na, 0.034), b1 = e.b.clone().addScaledVector(e.nb, 0.034), d = a1.distanceTo(b1);
      c.n = Math.max(10, Math.min(40, Math.round(FOLGA(d, 1) / 0.028)));
      for (let k = 0; k < c.n; k++) { const t = k / (c.n - 1), q = a1.clone().lerp(b1, t); q.y -= Math.sin(Math.PI * t) * d * 0.2; q.z += Math.sin(Math.PI * t) * 0.04; c.nos.push(q); c.ant.push(q.clone()); }
      return c;
    }
    /** primeiro tenta passar pelos vãos entre os módulos; se a volta ficar comprida demais, desvia só dos aparelhos */
    const melhor = (A, B, m) => { const r = rota(A, B, m, true); let q = null; for (const k of [m, 0.0065, 0.0045, 0.003]) if ((q = rota(A, B, k))) break; return r && (!q || r.c < q.c * 1.35 + 0.08) ? r : q; };
    /** rota de cada trecho do cabo; refaz só quando uma ponta ou um aparelho muda de lugar */
    function acha(c, ks, fx) { if (c.pausaRota) { c.pausaRota--; if (c.rt) return; } const k0 = versao + ks.map((k) => { const p = fx.get(k); return `${k},${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(2)}`; }).join(';'); if (k0 === c.kRota) return; const novo = c.kRota === undefined; c.kRota = k0; c.ks = ks; c.pausaRota = novo ? 0 : 6; c.rt = ks.slice(1).map((k, m) => { const A = fx.get(ks[m]), B = fx.get(k); return (A.z < 0.16 && noPainel(A, -0.03)) || (B.z < 0.16 && noPainel(B, -0.03)) ? melhor(A, B, 0.0065 + 0.0056 * ((c.ordem || 0) % 5)) : null; });
      // cabo que tem de trocar de lado sai da posição antiga já na rota nova
      c.rt.forEach((r, m) => { if (!r) return; const lj = r.L.map((q) => q.map((n) => Math.round(n * 50))).join(';'), ig = c.lj && c.lj[m] === lj; (c.lj || (c.lj = []))[m] = lj; if (ig || r.L.length < 3) return; const j = ks[m], n = ks[m + 1] - j, A = fx.get(ks[m]), B = fx.get(ks[m + 1]); let q = 0, soma = 0, t = 0; const T0 = []; for (let i = 0; i + 1 < r.L.length; i++) T0.push(Math.hypot(r.L[i + 1][0] - r.L[i][0], r.L[i + 1][1] - r.L[i][1])); for (let k = 1; k < n; k++) { t = r.c * k / n; while (q < T0.length - 1 && t > soma + T0[q]) soma += T0[q++]; const f = Math.min(1, (t - soma) / (T0[q] || 1)), p = c.nos[j + k]; p.set(r.L[q][0] + (r.L[q + 1][0] - r.L[q][0]) * f, r.L[q][1] + (r.L[q + 1][1] - r.L[q][1]) * f, A.z + (B.z - A.z) * k / n + 0.02 * Math.sin(Math.PI * k / n)); c.ant[j + k].copy(p); } }); }
    const ladoDe = (c, k) => { if (!c.rt) return null; let m = 0; while (m < c.rt.length - 1 && k > c.ks[m + 1]) m++; const r = c.rt[m]; return r && r.lado[Math.round((k - c.ks[m]) / ((c.ks[m + 1] - c.ks[m]) || 1) * 47)]; };
    const dA = new V3(), dB = new V3(); function passoCorda(c) {
      const e = c.pontas(); if (!e || !c.n) return null; const N = c.n, fx = c.fixos();
      fx.set(0, e.a.clone().addScaledVector(e.na, 0.034)); fx.set(N - 1, e.b.clone().addScaledVector(e.nb, 0.034));
      const ks = [...fx.keys()].sort((x, y) => x - y); { if (c.semRota && c.ordem !== undefined && amK.has(c.ordem)) c.rt = null; else acha(c, ks, fx); }
      for (const k of ks) { c.nos[k].copy(fx.get(k)); c.ant[k].copy(fx.get(k)); }
      for (let m = 0; m + 1 < ks.length; m++) { const j = ks[m], k = ks[m + 1], l = (FOLGA(Math.max(fx.get(j).distanceTo(fx.get(k)), (c.rt && c.rt[m] && c.rt[m].c) || 0), (k - j) / (N - 1), c.sobra) + (j ? 0.005 : 0) + (k < N - 1 ? 0.005 : 0)) / (k - j); for (let q = j; q < k; q++) c.seg[q] = l; }   // folga de 10 % em cada trecho
      for (let sub = 0; sub < 2; sub++) {
        for (let k = 0; k < N; k++) if (!fx.has(k)) { const p = c.nos[k], a = c.ant[k], vx = (p.x - a.x) * 0.93, vy = (p.y - a.y) * 0.93, vz = (p.z - a.z) * 0.93; a.copy(p); p.x += vx; p.y += vy - GRAV; p.z += vz; }
        for (let it = 0; it < 10; it++) {
          for (let k = 0; k + 1 < N; k++) {
            const p = c.nos[k], q = c.nos[k + 1], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, dif = (l - c.seg[k]) / l, fp = fx.has(k), fq = fx.has(k + 1);
            if (fp && fq) continue; const wp = fp ? 0 : fq ? 1 : 0.5, wq = fq ? 0 : fp ? 1 : 0.5;
            p.x += dx * dif * wp; p.y += dy * dif * wp; p.z += dz * dif * wp; q.x -= dx * dif * wq; q.y -= dy * dif * wq; q.z -= dz * dif * wq;
          }
          // cabo não dobra em quina: dois nós separados por um não chegam mais perto do que o raio de curva deixa (uns 2 cm)
          for (let k = 0; k < N; k++) {
            const l = c.seg[Math.min(k, N - 2)], p = k ? c.nos[k - 1] : dA.copy(e.a).addScaledVector(e.na, 0.034 - l), q = k < N - 1 ? c.nos[k + 1] : dB.copy(e.b).addScaledVector(e.nb, 0.034 - l), fp = !k || fx.has(k - 1), fq = k === N - 1 || fx.has(k + 1); if (fp && fq) continue;
            const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, mn = l * c.dobra; if (d >= mn) continue; const g = (mn - d) / d * 0.6, wp = fp ? 0 : fq ? 1 : 0.5, wq = fq ? 0 : fp ? 1 : 0.5;
            p.x -= dx * g * wp; p.y -= dy * g * wp; p.z -= dz * g * wp; q.x += dx * g * wq; q.y += dy * g * wq; q.z += dz * g * wq;
          }
          for (let k = 0; k < N; k++) if (it % 3 === 0 && !fx.has(k) && colide(c.nos[k], ladoDe(c, k))) { const p = c.nos[k], a = c.ant[k]; a.x += (p.x - a.x) * 0.35; a.z += (p.z - a.z) * 0.35; }       // atrito no tampo da mesa
          if (c.afasta) for (let k = c.afasta.k - 1; k <= c.afasta.k + 1; k++) if (k > 0 && k < N - 1 && !fx.has(k) && c.nos[k].z < c.afasta.z) c.nos[k].z = c.afasta.z;
        }
      }
      return e;
    }
    /** última conferência, já na curva desenhada: nenhum pedaço de cabo dentro nem na frente de aparelho */
    function confere(c, cv) {
      const N = Math.max(12, Math.min(160, Math.ceil(cv.getLength() / 0.011))), S = cv.getSpacedPoints(N), W = S.map((p) => p.clone()); let mexeu = false;
      const poe = (k) => { const ld = ladoDe(c, k / N * (c.n - 1)); if (S[k].z > 0.42) return; if (!ld) { for (const b of caixas) { const p = S[k]; if (b.modo === 'frente' && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z < b.z1 + c.raio) { p.z = b.z1 + c.raio; mexeu = true; } } return; } for (const i in ld) { const b = i < caixas.length ? caixas[i] : null, p = S[k], m = Math.min(ld[i].m, RC + 0.0022); if (b && p.x > b.x0 - m && p.x < b.x1 + m && p.y > b.y0 - m && p.y < b.y1 + m) { foraDe(p, b, { d: ld[i].d, m }, 0); mexeu = true; } } };
      for (let n = 0; n < 3; n++) { for (let k = 2; k < N - 1; k++) poe(k); if (!mexeu) return cv; if (n < 2) { for (let k = 0; k <= N; k++) W[k].copy(S[k]); for (let k = 2; k < N - 1; k++) S[k].multiplyScalar(2).add(W[k - 1]).add(W[k + 1]).multiplyScalar(0.25); } }
      return new T.CatmullRomCurve3(S, false, 'centripetal');
    }
    /** o desenho alisa os nós (menos os presos), para o cabo fazer curva contínua em vez de quinas */
    function desenhaCorda(c, e) {
      const N = c.n, fx = c.fixos(), V = c.vis && c.vis.length === N ? c.vis : (c.vis = c.nos.map(() => new V3())), W = c.vi2 && c.vi2.length === N ? c.vi2 : (c.vi2 = c.nos.map(() => new V3())); for (let k = 0; k < N; k++) V[k].copy(c.nos[k]);
      for (let s = 0; s < 3; s++) { for (let k = 0; k < N; k++) { W[k].copy(V[k]); if (k && k < N - 1 && !fx.has(k)) W[k].multiplyScalar(2).add(V[k - 1]).add(V[k + 1]).multiplyScalar(0.25); } for (let k = 0; k < N; k++) V[k].copy(W[k]); }
      const sobe = (v, k) => { naFrente(v, c.raio); const ld = k !== undefined && ladoDe(c, k); if (ld) for (const i in ld) { const b = i < caixas.length ? caixas[i] : placas[i - caixas.length], q = { d: ld[i].d, m: Math.max(0.003, ld[i].m - 0.002) }; if (b && v.x > b.x0 - q.m && v.x < b.x1 + q.m && v.y > b.y0 - q.m && v.y < b.y1 + q.m && v.z < 0.42) foraDe(v, b, q, 0); } if (v.z > -0.1 && v.z < 0.79 && Math.abs(v.x) < PW / 2 + 0.12 && v.y < MESA_Y + c.raio) v.y = MESA_Y + c.raio; return v; }; for (let k = 1; k < N - 1; k++) if (!fx.has(k)) sobe(V[k], k);
      let P = [e.a, ...V, e.b]; if (c.liso) {        // cabo com capa de alívio: sai reto da capa e só então faz a curva, larga
        const arco = (L, n) => { let m = 1, d = 0; const mx2 = Math.max(1, Math.floor(N / 2) - 1); while (m < mx2 && d < 0.085) { d += L[m].distanceTo(L[m - 1]); m++; } const A = L[0], B = L[m], k = A.distanceTo(B) * 1.25, tB = L[Math.min(N - 1, m + 1)].clone().sub(L[m - 1]).normalize().multiplyScalar(k), R = []; for (let q = 0; q < 8; q++) { const t = q / 8, t2 = t * t, t3 = t2 * t, v = A.clone().multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(n, (t3 - 2 * t2 + t) * k).addScaledVector(B, 3 * t2 - 2 * t3).addScaledVector(tB, t3 - t2); R.push(sobe(v)); } return { R, m }; };
        const I = arco(V, e.na), F = arco([...V].reverse(), e.nb); P = [e.a, e.a.clone().addScaledVector(e.na, 0.017), ...I.R, ...V.slice(I.m, N - F.m), ...F.R.reverse(), e.b.clone().addScaledVector(e.nb, 0.017), e.b];
      } let cv = new T.CatmullRomCurve3(P, false, 'centripetal'); cv = confere(c, cv); c.mesh.geometry.dispose(); c.mesh.geometry = new T.TubeGeometry(cv, c.liso ? Math.min(360, Math.max(40, Math.round(cv.getLength() / 0.005))) : c.n * 4, c.raio, c.liso ? 10 : 8, false); c.curva = cv; if (c.capa) c.capa(cv);
    }
    function assenta(c, passos) { atualizaCaixas(); let e = null; for (let k = 0; k < passos; k++) e = passoCorda(c); if (e) desenhaCorda(c, e); }
    const nosPresos = (f, c, extra) => { const m = new Map(); for (const pn of f.pinos || []) m.set(Math.max(2, Math.min(c.n - 3, Math.round(pn.t * (c.n - 1)))), new V3(pn.x, pn.y, pn.z)); if (extra) m.set(extra.k, extra.p); return m; };
    // ---- montagem sozinha: os componentes voam até o lugar e cada cabo é encaixado num borne e puxado até o outro
    const amK = new Map(), doce = (k) => k * k * (3 - 2 * k), trecho = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a))); let AM = null;
    /** pontas do cabo no instante k (0 a 1): encaixa a primeira, leva a segunda pela frente do painel e encaixa */
    function puxando(k, A, B) { const e1 = doce(trecho(k, 0, 0.16)), e2 = doce(trecho(k, 0.14, 0.84)), e3 = trecho(k, 0.84, 1) ** 2, S = A.p.clone().addScaledVector(A.n, 0.1).add(new V3(0.03, -0.05, 0.03)), F = B.p.clone().addScaledVector(B.n, 0.075), L = A.p.distanceTo(B.p); const b = S.lerp(F, e2); b.z += Math.sin(Math.PI * e2) * (0.05 + Math.min(0.14, L * 0.16)); b.lerp(B.p, e3); return { a: A.p.clone().addScaledVector(A.n, 0.07 * (1 - e1)), na: A.n, b, nb: new V3(0.15, -0.35, 0.9).lerp(B.n, Math.max(e2, e3)).normalize() }; }
    /** fs = fios [{ a, b, cor, pinos }] que vão entrar; o = { vel, passo(texto, feito, total), fim() }. Os componentes já estão em banc.comps */
    function automonta(fs, o) {
      if (AM) concluiAM(true); cancela(); sel = null; marcaSel(); if (motorM.on) motorFechar(); banc.fios = []; reconstruir(); const F0 = (c) => (TIPOS[c.tipo].plano === 'painel' ? 0 : 1), cs = banc.comps.filter((c) => !SIM.ehInstr(c.tipo) && c.tipo !== 'osc').sort((a, b) => F0(a) - F0(b) || Math.round((b.y - a.y) * 8) || a.x - b.x); for (const c of cs) vistas[c.id].gr.visible = false;
      AM = { cs, fs: fs.slice(), o, vel: o.vel || 1, pausa: false, t: 0, ic: 0, if: 0, voo: [], pux: [], n: 0, tot: cs.length + fs.length }; diz(cs[0] ? cs[0].id : ''); return AM.tot;
    }
    const diz = (x, alvo) => AM && AM.o.passo && AM.o.passo(x, AM.n, AM.tot, alvo), qAM = new T.Quaternion(), rAM = new T.Euler();
    const refio = (f) => { const q = banc.addFio(f.a, f.b, f.cor); if (q && f.pinos) q.pinos = f.pinos; if (q && f.cn) q.cn = f.cn; if (q && f.id) { q.id = f.id; banc.seq = Math.max(banc.seq, f.id + 1); } return q; };
    function comecaFio(f) { const q = refio(f); if (!q) return null; fazFio(q, true); amK.set(q.id, 0); const v = fiosV[q.id]; if (!v) { amK.delete(q.id); return null; } const e = v.corda.pontas(), c = v.corda; c.nos.forEach((p, i) => { p.copy(e.a).addScaledVector(e.na, 0.034).lerp(e.b, i / (c.n - 1)); c.ant[i].copy(p); }); return q; }
    function passoAM(dt) {
      if (!AM || AM.pausa) return; dt = Math.min(0.1, dt || 0) * AM.vel; AM.t += dt;
      if (AM.ic < AM.cs.length && AM.t >= (AM.px || 0)) { const c = AM.cs[AM.ic++], v = vistas[c.id], m = TIPOS[c.tipo].plano !== 'painel'; v.gr.visible = true; AM.voo.push({ c, v, k: 0, m, p1: m ? new V3(c.x, MESA_Y, c.y) : new V3(c.x, MESA_Y + c.y, 0) }); AM.px = AM.t + 0.42; const nm = TIPOS[c.tipo].nome || ''; diz(`${c.id} · ${nm.split(',')[0]}`, c); }
      for (const q of AM.voo) { q.k = Math.min(1, q.k + dt / 0.85); const e = doce(trecho(q.k, 0, 0.82)), f = trecho(q.k, 0.82, 1) ** 2, p0 = new V3(q.p1.x * 0.55 + 0.1, q.m ? MESA_Y + 0.5 : MESA_Y + 0.28, 1.15), pf = q.p1.clone().add(q.m ? new V3(0, 0.1, 0.06) : new V3(0, 0, 0.1)); q.v.gr.position.copy(p0.lerp(pf, e)).y += Math.sin(Math.PI * e) * 0.1; q.v.gr.position.lerp(q.p1, f); rAM.set(q.m ? 0.3 * (1 - e) : -0.7 * (1 - e), 0.5 * (1 - e) * (q.p1.x < 0 ? 1 : -1), 0); q.v.gr.quaternion.setFromEuler(rAM); if (q.k >= 1) { q.v.gr.quaternion.copy(qAM); posiciona(q.c); q.fim = true; AM.n++; if (SIM.tato) SIM.tato.estalo(); } } AM.voo = AM.voo.filter((q) => !q.fim);
      if (AM.ic >= AM.cs.length && !AM.voo.length) {
        const u = AM.pux[AM.pux.length - 1]; if (AM.if < AM.fs.length && (!u || u.k > 0.8)) { const f = AM.fs[AM.if++], q = comecaFio(f); if (q) { const A = posT(f.a), B = posT(f.b); AM.pux.push({ q, k: 0, d: 0.65 + Math.min(0.7, A.p.distanceTo(B.p) * 0.75) }); diz(`${f.a.replace('.', ':')} → ${f.b.replace('.', ':')}`, f); } else AM.n++; }
        for (const z of AM.pux) { const k0 = z.k; z.k = Math.min(1, z.k + dt / z.d); amK.set(z.q.id, z.k); const v = fiosV[z.q.id]; if (v) v.corda.acordada = Math.max(v.corda.acordada, 20); if (SIM.tato && ((k0 < 0.16 && z.k >= 0.16) || z.k >= 1)) SIM.tato.desce(); if (z.k >= 1) { amK.delete(z.q.id); acorda(z.q.id, 150); z.fim = true; AM.n++; } } AM.pux = AM.pux.filter((z) => !z.fim); if (AM.if >= AM.fs.length && !AM.pux.length) { const o = AM.o; diz('Pronto'); AM = null; if (o.fim) o.fim(); }
      }
    }
    /** põe tudo no lugar de uma vez */
    function concluiAM(quieto) { if (!AM) return; const { o, voo, cs, fs } = AM; void voo; for (const c of cs) { const v = vistas[c.id]; if (v) { v.gr.visible = true; v.gr.quaternion.copy(qAM); posiciona(c); } } amK.clear(); for (const f of fs.slice(AM.if)) refio(f); AM = null; for (const id in fiosV) acorda(+id, 150); sincFios(); if (!quieto && o.fim) o.fim(); }
    function fazFio(f, solto) {
      const a = posT(f.a), b = posT(f.b); if (!a || !b) return;
      const m = mat(CORES[f.cor] || CORES.azul, { roughness: 0.5 }), old = fiosV[f.id]; if (old) tiraFio(f.id);
      const v = { gr: new T.Group(), arrasto: null, presilhas: [] };
      v.corda = criaCorda(RC, m, () => { const A = posT(f.a), B = posT(f.b); return A && B ? (amK.has(f.id) ? puxando(amK.get(f.id), A, B) : { a: A.p, na: A.n, b: B.p, nb: B.n }) : null; }, () => nosPresos(f, v.corda, v.arrasto)); v.corda.ordem = f.id; if (amK.has(f.id)) v.corda.semRota = true;
      v.tubo = v.corda.mesh; v.pa = pino(m); v.pb = pino(m); poePino(v.pa, a.p, a.n); poePino(v.pb, b.p, b.n);
      v.pick = new T.Mesh(new T.BufferGeometry(), invis); v.pick.userData = { kind: 'fio', id: f.id };              // alvo mais gordo: o fio tem 5 mm, o dedo não
      v.gr.add(v.tubo, v.pick, v.pa, v.pb); gFios.add(v.gr); fiosV[f.id] = v;
      if (f.pinos) f.pinos = f.pinos.filter((pn) => pn.pr); if (f.pinos && f.pinos.length) { atualizaCaixas(); f.pinos.forEach(assentaPino); } if (!solto) assenta(v.corda, 80); fazPick(v); fazPresilhas(f);
    }
    /** de perto, os fios ficam quase transparentes para não tapar o aparelho */
    function fioFraco(v, fr) { v.fraco = fr; const t = v.tubo; if (!v.m0) v.m0 = t.material; if (fr && !v.m1) { v.m1 = v.m0.clone(); v.m1.transparent = true; v.m1.opacity = 0.16; v.m1.depthWrite = false; } t.material = fr ? v.m1 : v.m0; t.castShadow = !fr; }
    function fazPick(v) { if (!v.corda.curva) return; v.pick.geometry.dispose(); v.pick.geometry = new T.TubeGeometry(v.corda.curva, v.corda.n, 0.008, 5, false); }
    /** presilha de náilon parafusada na chapa do painel (ou no tampo da mesa), com o cabo encaixado no C. Medidas em mm, cabo no eixo X, chapa para trás */
    let presM = null; const presilhaNova = () => { if (!presM) { const J = P3.junta(), F = new T.Shape(), a0 = Math.PI * 0.5 + 0.62, a1 = Math.PI * 2.5 - 0.62; F.absarc(0, 0, 4.7, a0, a1, false); F.absarc(0, 0, 2.75, a1, a0, true); const g = new T.ExtrudeGeometry(F, { depth: 7.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2, curveSegments: 14 }); g.translate(0, 0, -3.7); g.rotateY(Math.PI / 2); g.rotateX(Math.PI / 2); J.poe(g, P3.M.fosco, 0, 0, 0); J.poe(P3.gBloco(10, 25, 2.6, 3.4, 0.7), P3.M.fosco, 0, 0, -HP * 1000); for (const q of [-1, 1]) { J.poe(new T.CylinderGeometry(2.5, 2.7, 1.2, 18), P3.M.zinco, 0, q * 8.6, -HP * 1000 + 3.1, Math.PI / 2, 0, 0); for (const r of [0, Math.PI / 2]) J.poe(new T.BoxGeometry(3.2, 0.6, 0.3), P3.M.fundo, 0, q * 8.6, -HP * 1000 + 3.72, 0, 0, r + 0.5); } presM = J.fecha(); } return presM.clone(); };
    const naMesa = (p) => p.y < MESA_Y + 0.02;
    /** leva o ponto preso para onde uma presilha pode ser parafusada: chapa livre do painel, fora dos módulos, ou o tampo da mesa */
    function assentaPino(p) {
      if (naMesa(p)) { p.y = MESA_Y + HP; p.x = Math.max(-PW / 2, Math.min(PW / 2, p.x)); p.z = Math.max(0.03, Math.min(0.76, p.z)); return p; }
      const m = 0.013, dentro = () => { p.x = Math.max(-PW / 2 + 0.02, Math.min(PW / 2 - 0.02, p.x)); p.y = Math.max(MESA_Y + 0.03, Math.min(MESA_Y + PH - 0.02, p.y)); }, bate = () => placas.find((b) => p.x > b.x0 - m && p.x < b.x1 + m && p.y > b.y0 - m && p.y < b.y1 + m); dentro();
      for (let k = 0; k < 8; k++) { const b = bate(); if (!b) break; const L = [[p.x - b.x0 + m, -1, 0], [b.x1 + m - p.x, 1, 0], [p.y - b.y0 + m, 0, -1], [b.y1 + m - p.y, 0, 1]].sort((u, w) => u[0] - w[0])[k > 3 ? 2 : 0]; p.x += L[1] * (L[0] + 1e-4); p.y += L[2] * (L[0] + 1e-4); dentro(); }
      p.z = (bate() ? 0.016 : FACE) + HP; return p;
    }
    const pxA = new V3(), pzA = new V3(), pyA = new V3(), pmA = new T.Matrix4(); function viraPresilhas(f) {
      const v = f && fiosV[f.id]; if (!v || !v.presilhas.length) return; v.presilhas.forEach((g2, i) => { const pn = f.pinos[i]; if (!pn) return; const k = Math.max(2, Math.min(v.corda.n - 3, Math.round(pn.t * (v.corda.n - 1)))), N = v.corda.vis || v.corda.nos; pzA.set(0, naMesa(pn) ? 1 : 0, naMesa(pn) ? 0 : 1); pxA.subVectors(N[k + 1], N[k - 1]); pxA.addScaledVector(pzA, -pxA.dot(pzA)); if (pxA.lengthSq() < 1e-8) pxA.set(1, 0, 0); pxA.normalize(); pyA.crossVectors(pzA, pxA); g2.quaternion.setFromRotationMatrix(pmA.makeBasis(pxA, pyA, pzA)); });
    }
    function fazPresilhas(f) {
      const v = fiosV[f.id]; if (!v) return; for (const m of v.presilhas) { v.gr.remove(m); alvos.splice(alvos.indexOf(m.children[0]), 1); } v.presilhas = []; atualizaCaixas();
      if (f.pinos) f.pinos = f.pinos.filter((pn) => pn.pr);   // só fica presilha que a pessoa pediu
      (f.pinos || []).forEach((pn, i) => {
        assentaPino(pn); const g2 = new T.Group(); g2.position.set(pn.x, pn.y, pn.z); const hit = new T.Mesh(new T.SphereGeometry(0.015, 10, 8), invis); hit.userData = { kind: 'pino', fio: f.id, i };
        g2.add(hit, presilhaNova()); v.gr.add(g2); alvos.push(hit); v.presilhas.push(g2);
      }); viraPresilhas(f);
    }
    function tiraFio(id) { const v = fiosV[id]; if (!v) return; for (const m of v.presilhas) alvos.splice(alvos.indexOf(m.children[0]), 1); gFios.remove(v.gr); v.tubo.geometry.dispose(); v.pick.geometry.dispose(); delete fiosV[id]; }
    /** depois de mudar a lista de fios fora da cena (montagem pronta, limpar...). refaz = true: refaz também os que mudaram de ponta ou de cor (o óculos recebe a lista pronta) */
    const chF = {}; function sincFios(refaz) { const ch = (f) => f.a + f.b + f.cor; if (refaz === true) for (const f of banc.fios) if (fiosV[f.id] && chF[f.id] && chF[f.id] !== ch(f)) tiraFio(f.id); for (const f of banc.fios) chF[f.id] = ch(f);
      for (const id in fiosV) if (!banc.fios.some((f) => f.id === +id)) tiraFio(id);
      for (const f of banc.fios) if (!fiosV[f.id]) fazFio(f);
      if (sel && sel.fio && !fiosV[sel.fio]) sel = null; marcaSel();
    }
    const acorda = (id, quadros = 150) => { const v = fiosV[id]; if (v) v.corda.acordada = Math.max(v.corda.acordada, quadros); };
    const refazFiosDe = (id) => { for (const f of banc.fios) if (f.a.startsWith(id + '.') || f.b.startsWith(id + '.')) acorda(f.id); };
    function animaFios() {
      let algum = false; for (const id in fiosV) if (fiosV[id].corda.acordada > 0) algum = true; for (const k in pontas) if (pontas[k].corda && pontas[k].corda.acordada > 0) algum = true; for (const k in garras) if (garras[k].corda && garras[k].corda.acordada > 0) algum = true;
      if (!algum) return; atualizaCaixas();
      for (const id in fiosV) {
        const v = fiosV[id], c = v.corda; if (c.acordada <= 0) continue;
        const e = passoCorda(c); if (!e) continue; desenhaCorda(c, e); poePino(v.pa, e.a, e.na); poePino(v.pb, e.b, e.nb); if (v.presilhas.length) viraPresilhas(banc.fios.find((x) => x.id === +id));
        if (--c.acordada <= 0 || (sel && sel.fio === +id)) fazPick(v);
      }
      for (const P0 of [pontas, garras]) for (const k in P0) { const c = P0[k].corda; if (c && c.acordada > 0) { const e = passoCorda(c); if (e) desenhaCorda(c, e); c.acordada--; } }
    }
    // pontas de prova: as duas do multímetro e as quatro do osciloscópio (cada canal é uma ponteira diferencial: + e −)
    const PD = { pv: { tipo: 'multi', cor: 0xc62828, anel: 0xc62828, lado: 1, nome: 'Ponta vermelha', rep: [0.115, -0.05], nj: new V3(0, 0, 1), loc: 1 },
      pc: { tipo: 'multi', cor: 0x18181a, anel: 0x18181a, lado: -1, nome: 'Ponta preta', rep: [0.085, -0.05], nj: new V3(0, 0, 1), loc: 1 },
      apv: { tipo: 'alic', cor: 0xc62828, anel: 0xc62828, lado: 1, nome: 'Ponta vermelha do alicate', rep: [0.072, 0.02], nj: new V3(0, -1, 0), so: 1 }, apc: { tipo: 'alic', cor: 0x18181a, anel: 0x2f86cc, lado: -1, nome: 'Ponta preta do alicate', rep: [0.055, 0.02], nj: new V3(0, -1, 0), so: 1 },
      f1: { tipo: 'fasi', cor: 0xc62828, anel: 0xc62828, lado: -1, nome: 'Garra L1 do fasímetro', rep: [0.05, -0.02], nj: new V3(0, 0, -1), so: 1, jac: 1 }, f2: { tipo: 'fasi', cor: 0xe6b800, anel: 0xe6b800, lado: 1, nome: 'Garra L2 do fasímetro', rep: [0.066, -0.02], nj: new V3(0, 0, -1), so: 1, jac: 1 }, f3: { tipo: 'fasi', cor: 0x1f5fd0, anel: 0x1f5fd0, lado: 1, nome: 'Garra L3 do fasímetro', rep: [0.082, -0.02], nj: new V3(0, 0, -1), so: 1, jac: 1 },
    };
    for (let q = 0; q < 4; q++) { const nj = new V3(0, 0, 1); PD['a' + (q + 1)] = { tipo: 'osc', ch: q, cor: CORCH[q], anel: CORCH[q], lado: 1, nome: `Ponta + do CH${q + 1}`, rep: [0.4, 0], nj, fim: 0.137 }; PD['b' + (q + 1)] = { tipo: 'osc', ch: q, cor: 0x18181a, anel: CORCH[q], lado: -1, nome: `Jacaré (−) do CH${q + 1}`, rep: [0.43, 0.021], nj, fim: 0.054, de: 'a' + (q + 1) }; }
    /** qual ponta está encaixada em cada instrumento e em cada canal do osciloscópio: 0 = convencional, 1 = garra jacaré. Fica guardado neste navegador */
    const tipoP = { multi: 0, alic: 0, osc1: 0, osc2: 0, osc3: 0, osc4: 0 }; try { const g0 = JSON.parse(localStorage.getItem('lab/ponta') || '{}'); for (const k in tipoP) { const v = k in g0 ? g0[k] : k[0] === 'o' ? g0.osc : 0; tipoP[k] = v ? 1 : 0; } } catch (_) { /* sem armazenamento */ }
    const chP = (d) => (d.ch !== undefined ? 'osc' + (d.ch + 1) : d.tipo), ehJac = (d) => !!d.de || !!tipoP[chP(d)];
    const pontas = {};
    /** a peça da ponta k (convencional e jacaré): usada na bancada e no painel elétrico */
    function novaPonta(k) {
      const gr = new T.Group(), m = mat(PD[k].cor, { roughness: 0.45 });
      const g0 = gr; { const gr = new T.Group(); g0.userData.conv = gr; g0.add(gr); if (PD[k].ch !== undefined) { if (!PD[k].de) gr.add(pontaOsc(PD[k].cor)); } else { poe(gr, cz(0.0011, 0.022, aco, 8), 0, 0, 0.011); poe(gr, cz(0.0042, 0.03, m, 12, 0.002), 0, 0, 0.037); poe(gr, cz(0.0062, 0.085, m, 14), 0, 0, 0.094); poe(gr, cz(0.0085, 0.004, mat(PD[k].anel, { roughness: 0.45 }), 14), 0, 0, 0.054); poe(gr, cz(0.0066, 0.006, mat(PD[k].anel, { roughness: 0.45 }), 14), 0, 0, 0.125); } if (!PD[k].jac) { g0.userData.jac = jacare(PD[k].cor === 0x18181a ? 0 : PD[k].cor); g0.add(g0.userData.jac); } }
      if (PD[k].jac) { const jq = P3.junta(); for (const q of [-1, 1]) { jq.poe(P3.gBloco(3.4, 22, 1.2, 1, 0.3), P3.M.zinco, q * 1.9, 0, 12, Math.PI / 2, 0, 0); jq.poe(P3.gBloco(5, 26, 4.4, 1.6, 0.8), m, q * 2.5, 0, 34, Math.PI / 2, 0, 0); } gr.add(jq.fecha()); }
      return gr;
    }
    for (const k in PD) {
      const gr = novaPonta(k);
      const hit = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.13, 8), invis); hit.rotation.x = Math.PI / 2; gr.userData.hit = hit; hit.userData = { kind: 'ponta', k }; gr.add(hit); alvos.push(hit);
      gPontas.add(gr); pontas[k] = { gr, livre: null, m: mat(PD[k].ch !== undefined ? 0x26282b : PD[k].anel === PD[k].cor ? PD[k].cor : 0x2a2a2c, { roughness: 0.5 }), corda: null, ext: null };
    }
    /** mostra a ponta escolhida; o cabo é refeito, porque muda de comprimento e de grossura */
    function trocaPonta(k) { const p = pontas[k], d = PD[k], u = p.gr.userData, j = ehJac(d), c = j ? 0.42 : 1; if (u.jac) { u.jac.visible = j; u.conv.visible = !j; } u.hit.scale.y = c; u.hit.position.z = 0.075 * c; if (p.corda) { gPontas.remove(p.corda.mesh); p.corda.mesh.traverse((m) => m.geometry && m.geometry.dispose()); p.corda = null; } p.chave = ''; p.saiY = null; }
    for (const k in PD) trocaPonta(k);
    function poeTipo(t, v) { if (!(t in tipoP)) return; tipoP[t] = v ? 1 : 0; try { localStorage.setItem('lab/ponta', JSON.stringify(tipoP)); } catch (_) { /* sem armazenamento */ } for (const k in PD) if (chP(PD[k]) === t) trocaPonta(k); }
    /** cabo com dois jacarés: do Y em diante o fio do + tem a cor do canal, e o do − sai do mesmo Y */
    function vesteY(p, cor) { const m = mat(cor, { roughness: 0.5 }), y = pecaY(), cp = som(new T.Mesh(new T.BufferGeometry(), m), true, false); p.corda.mesh.add(cp, y); p.corda.capa = (cv) => { const t0 = Math.max(0.35, 1 - 0.17 / cv.getLength()), P = []; for (let i = 0; i <= 26; i++) P.push(cv.getPointAt(t0 + (1 - t0) * i / 26)); cp.geometry.dispose(); cp.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(P, false, 'centripetal'), 60, 0.0028, 12, false); const d = cv.getTangentAt(t0); y.position.copy(P[0]).addScaledVector(d, -0.01); y.quaternion.setFromUnitVectors(new V3(0, 0, 1), d); p.saiY = { p: P[0].clone().addScaledVector(d, 0.002), d }; }; }
    /** as ponteiras do alicate ficam plugadas; as garras do fasímetro ficam guardadas até serem usadas */
    const emUso = (t, s) => (t === 'alic' ? SIM.alicPontas(s) || /^ap[vc]$/.test(armada || '') : !!(s.f1 || s.f2 || s.f3) || /^f[123]$/.test(armada || ''));
    /** para que lado a ponta deita: sozinha, para o lado dela; com outra por perto, cada uma se afasta da vizinha, como a mão faz. Assim elas nunca se cruzam, seja qual for a ordem dos bornes */
    const nomesP = Object.keys(PD), dP = new V3(); function inclina(k, t) {
      let x = 0, y = 0, viz = 0, longe = 0.6, lado = PD[k].lado; for (const o of nomesP) { const e = pontas[o].em; if (o === k || !e || !pontas[o].gr.visible) continue; dP.subVectors(t.p, e.p); const L = dP.length(); if (L > 0.1) { if (L < longe && Math.abs(dP.x) > 0.01) { longe = L; lado = Math.sign(dP.x); } continue; } viz++; if (L < 0.004) { x += (PD[k].lado !== PD[o].lado ? PD[k].lado : Math.sign(nomesP.indexOf(k) - nomesP.indexOf(o))) * 0.8; continue; } const w = Math.min(1, 0.035 / L) / L; x += dP.x * w; y += (t.n.y ? dP.z : dP.y) * w; }
      if (!viz) x = lado; x = Math.max(-1, Math.min(1, x)) * (viz ? 0.38 : 0.32); y = (t.n.y ? 0.3 : 0.18) + Math.max(-1, Math.min(1, y)) * 0.3; return t.n.clone().add(t.n.y ? new V3(x, 0, y) : new V3(x, y, 0)).normalize();
    }
    /** plugues BNC só nos canais ligados; pontas e garras soltas descansam em fila na mesa, à direita do osciloscópio (ou à esquerda, se não couber) */
    const mCoax = mat(0x26282b, { roughness: 0.55 }), filaS = (c, q) => Math.min(c.y + 0.315 - q * 0.047, 0.725 - q * 0.047) - c.y, ladoS = (c) => (c.x + 0.45 > 0.97 ? -1 : 1), saiT = new V3(0.004, 0, 0.0534), dirT = new V3(1, 0, 0);
    function atualizaPontas() { { const c = banc.porTipo('osc'), v = c && vistas[c.id]; if (v && v.bnc) c.st.ch.forEach((h, q) => { v.bnc[q].visible = !!h.on; }); }
      for (const k in PD) if (pontas[k].livre && !(gesto && gesto.tipo === 'ponta' && gesto.u.k === k)) pontas[k].livre = null;        // ninguém está segurando: a ponta volta para o borne ou para a mesa
      for (const k in PD) { const mm = banc.porTipo(PD[k].tipo), ref = mm && mm.st[k]; if (!pontas[k].livre) pontas[k].em = ref ? posT(ref) : null; }
      for (const k in PD) {
        const d = PD[k], p = pontas[k], mm = banc.porTipo(d.tipo), v = mm && vistas[mm.id]; { const cx = d.ch !== undefined && mm && mm.st.ch[d.ch], vê = !!v && (!cx || (cx.on && cx.tipo === 'V')) && (!d.so || emUso(d.tipo, mm.st)); p.gr.visible = vê; if (p.corda) p.corda.mesh.visible = vê; if (!vê) continue; }
        const ref = mm.st[k], t = ref && posT(ref);
        if (p.livre) { p.gr.position.copy(p.livre.p); p.gr.quaternion.setFromUnitVectors(new V3(0, 0, 1), p.livre.n); }
        else if (t) { const n = inclina(k, t); p.gr.position.copy(t.p).addScaledVector(t.n, 0.006); p.gr.quaternion.setFromUnitVectors(new V3(0, 0, 1), n); }
        else if (d.ch !== undefined) { const L = ladoS(mm); const jj = tipoP[chP(d)]; p.gr.position.set(mm.x + L * (jj ? 0.42 : d.rep[0]), MESA_Y + (ehJac(d) ? 0.0065 : 0.0082), mm.y + filaS(mm, d.ch) + d.rep[1] * (jj ? -1.1 : 1)); p.gr.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(-L, 0, 0)); }
        else { p.gr.position.set(mm.x + d.rep[0], MESA_Y + 0.008, mm.y + d.rep[1]); p.gr.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(0, 0, 1)); }
        p.gr.updateMatrixWorld(true);
        const j = new V3(), pai = d.de && pontas[d.de].gr; const sY = pai && tipoP[chP(d)] && pontas[d.de].saiY; if (sY) j.copy(sY.p); else if (pai) pai.localToWorld(j.copy(saiT)); else v['j_' + k].getWorldPosition(j); const fim = new V3(0, 0, ehJac(d) ? 0.034 : d.fim ? d.fim - 0.02 : 0.137).applyMatrix4(p.gr.matrixWorld), dir = new V3(0, 0, 1).transformDirection(p.gr.matrixWorld);
        const nj = sY ? sY.d.clone() : pai ? dirT.clone().transformDirection(pai.matrixWorld) : d.so || d.loc ? d.nj.clone().transformDirection(v['j_' + k].matrixWorld) : d.nj, chave = j.toArray().concat(fim.toArray(), dir.toArray()).map((x) => x.toFixed(3)).join();
        p.ext = { a: j, na: nj, b: fim, nb: dir };
        if (!p.corda) { p.corda = criaCorda(d.de ? 0.0013 : d.ch !== undefined ? 0.0024 : 0.0022, p.m, () => p.ext, null, d.ch !== undefined ? { dobra: 1.84, sobra: d.de && tipoP[chP(d)] ? 0.012 : 0.07 } : null); gPontas.add(p.corda.mesh); if (d.ch !== undefined && !d.de && tipoP[chP(d)]) vesteY(p, d.cor); assenta(p.corda, 150); }
        if (chave !== p.chave) { p.chave = chave; p.corda.acordada = 150; }
      }
    }

    // garras de corrente: a do alicate amperímetro e as quatro sondas do osciloscópio abraçam um fio
    const GD = { fio: { tipo: 'alic', cor: 0x2f86cc, nome: 'Alicate amperímetro' } }; for (let q = 0; q < 4; q++) GD['g' + (q + 1)] = { tipo: 'osc', ch: q, cor: CORCH[q], nome: `Garra de corrente CH${q + 1}`, rep: [0.02 + q * 0.052, 0.12] };
    const mG = new T.Matrix4(), vG1 = new V3(), vG2 = new V3(), vG3 = new V3(), garras = {}; for (const k in GD) { const gr = new T.Group(); if (k !== 'fio') gr.add(sondaI(GD[k].cor, GD[k].ch, CTL[GD[k].ch])); const hit = new T.Mesh(new T.SphereGeometry(0.024, 10, 8), invis); hit.userData = { kind: 'garra', k }; gr.add(hit); alvos.push(hit); gPontas.add(gr); garras[k] = { gr, m: mat(0x2a2a2c, { roughness: 0.5 }), ext: null, corda: null }; }
    /** alicate: deitado na mesa ou fechado em volta do fio, com o visor virado para o aluno */
    /** instrumento levado ao painel: num braço com ímã, na frente dos fios. Por cima de um módulo, fica como se estivesse na mão */
    const fundoDe = {}; function seguro(v, c) {
      const i = v.inc, m = c.st.mao; if (v.braco) v.braco.visible = false; if (!m) return false; const d = TIPOS[c.tipo], L = LIMS().painel, w = d.w / 2000, h = d.h / 2000, x = Math.max(L[0] + w, Math.min(L[1] - w, m.x)), y = Math.max(L[2] + h, Math.min(L[3] - h, m.y)); let z = 0.095, livre = true;
      for (const k of banc.comps) { const q = TIPOS[k.tipo]; if (q.plano !== 'painel' || Math.abs(k.x - x) >= w + q.w / 2000 - 0.004 || Math.abs(k.y - y) >= h + q.h / 2000 - 0.004) continue; livre = false; if (fundoDe[k.tipo] === undefined) { const V = vistas[k.id]; fundoDe[k.tipo] = V ? Math.min(0.26, new T.Box3().setFromObject(V.gr).max.z) : 0.12; } z = Math.max(z, fundoDe[k.tipo] + 0.03); }
      if (!v.braco) { const J = P3.junta(); J.cil(17, 6, P3.M.fosco, 0, 0, 1, 28); J.cil(5, 84, P3.M.alu, 0, 0, 6, 18); J.cil(11, 7, P3.M.preto, 0, 0, 88, 24); v.braco = J.fecha(); v.gr.add(v.braco); }
      v.gr.updateMatrixWorld(true); i.rotation.set(-0.06, 0, 0); i.position.copy(v.gr.worldToLocal(new V3(x, MESA_Y + y - (v.meio || 0), z))); v.braco.visible = livre; v.braco.position.copy(v.gr.worldToLocal(new V3(x, MESA_Y + y, 0))); return true; }
    function poeMulti() { const c = banc.porTipo('multi'), v = c && vistas[c.id]; if (!v) return; const p = seguro(v, c); v.pe.visible = !p; if (!p) { v.inc.position.set(0, 0.004, -0.02); v.inc.rotation.set(-1.02, 0, 0); } }
    // ---- alicate como na mão: a alavanca abre a garra, a boca passa pelo fio, a alavanca solta e a garra fecha com um estalo.
    // A leitura só aparece com a garra fechada. ab = abertura (0 a 1); fila = movimentos que faltam; cand = fio que está na boca enquanto se arrasta
    const mA = new T.Matrix4(), AL = { v: null, ab: 0, fila: [], fio: null, t: 0.62, cand: null, z: 0.062, arr: false, d: 0 }, BOCA = 0.088, qGr = new T.Quaternion();
    const suave = (k) => k * k * (3 - 2 * k), lim01 = (k) => Math.max(0, Math.min(1, k)), curvaDe = (id) => (id && fiosV[id] && fiosV[id].corda.curva) || null;
    /** pose (no mundo) do alicate com o fio a d metros acima do centro da garra */
    function poseFio(v, id, t, d) {
      const cv = curvaDe(id); if (!cv) return null; const p = cv.getPoint(t), tg = cv.getTangent(t); if (Math.abs(tg.x) > 0.8 ? tg.x < 0 : tg.y < 0) tg.negate();
      const z = tg.multiplyScalar(0.62).add(new V3(0, 0.1, 0.9)).normalize(), y = new V3(0, 1, 0).addScaledVector(z, -z.y).normalize(), x = new V3().crossVectors(y, z), lx = 0.012 * lim01(d / 0.036); mA.makeBasis(x, y, z);
      return { p: p.addScaledVector(y, -v.garraY / 1000 - d).addScaledVector(x, -lx).addScaledVector(z, -0.017), q: new T.Quaternion().setFromRotationMatrix(mA) };
    }
    /** quanto o fio precisa vir para a frente para o alicate caber entre ele e os aparelhos */
    function folgaDe(id, t) { const cv = curvaDe(id); if (!cv) return 0.062; const p = cv.getPoint(t); let z = 0.062; for (const k of banc.comps) { const q = TIPOS[k.tipo]; if (q.plano !== 'painel' || Math.abs(k.x - p.x) > 0.045 + q.w / 2000 || MESA_Y + k.y - q.h / 2000 > p.y + 0.045 || MESA_Y + k.y + q.h / 2000 < p.y - 0.2) continue; if (fundoDe[k.tipo] === undefined) { const V = vistas[k.id]; fundoDe[k.tipo] = V ? Math.min(0.26, new T.Box3().setFromObject(V.gr).max.z) : 0.12; } z = Math.max(z, fundoDe[k.tipo] + 0.03); } return Math.min(0.15, z); }
    function afastaFio(id, t, e) { for (const k in fiosV) { const c = fiosV[k].corda, z = +k === id ? AL.z * e : 0; if (z > 0.004) { const n = Math.max(1, Math.min(c.n - 2, Math.round(t * (c.n + 1)) - 1)); if (!c.afasta || c.afasta.k !== n || Math.abs(c.afasta.z - z) > 5e-4) { c.afasta = { k: n, z }; acorda(+k, 90); } } else if (c.afasta) { c.afasta = null; acorda(+k, 160); } } }
    const lePose = (v) => { v.gr.updateMatrixWorld(true); return { p: v.inc.getWorldPosition(new V3()), q: v.inc.getWorldQuaternion(new T.Quaternion()) }; };
    const poePose = (v, P) => { v.gr.updateMatrixWorld(true); v.inc.position.copy(v.gr.worldToLocal(P.p.clone())); v.inc.quaternion.copy(v.gr.getWorldQuaternion(qGr).invert().multiply(P.q)); };
    /** onde ele fica sem fio nenhum: na mesa ou na mão, em frente ao painel */
    function poseLivre(v, c) { const i = v.inc; if (!seguro(v, c)) { i.position.set(0, 0.006, 0); i.rotation.set(-Math.PI / 2 + 0.1, 0, 0); } return lePose(v); }
    /** arrastando: o fio mais perto da boca da garra, medido como a pessoa vê (sem contar a profundidade) */
    const olhar = new V3(), dBoca = new V3(); function achaFio(L) {
      const b = new V3(0.006, 0.112, 0.017).applyQuaternion(L.q).add(L.p); cam.getWorldDirection(olhar); let m = null; for (const id in fiosV) { const cv = curvaDe(id); if (!cv || !fiosV[id].tubo.visible) continue; for (let n = 5; n <= 31; n++) { const t = n / 36; cv.getPoint(t, dBoca).sub(b); dBoca.addScaledVector(olhar, -dBoca.dot(olhar)); let d = dBoca.length(); if (AL.cand && AL.cand.id === +id) d -= 0.012; if (d < 0.05 && (!m || d < m.d)) m = { id: +id, t, d }; } }
      if (m && AL.cand && AL.cand.id === m.id) m.t = AL.cand.t + (m.t - AL.cand.t) * 0.25; else if (m) AL.z = folgaDe(m.id, m.t); return m;
    }
    function poeAlicate(v, c, fio, dt) {
      dt = Math.min(0.1, dt || 0); if (AL.v !== v) Object.assign(AL, { v, ab: 0, fila: [], fio, t: c.st.ft || 0.62, cand: null, arr: false }), fio && (AL.z = folgaDe(fio, AL.t));
      if (AL.fio && !curvaDe(AL.fio)) AL.fio = null; if (v.braco) v.braco.visible = false;
      if (fio !== AL.fio || (fio && Math.abs((c.st.ft || 0.62) - AL.t) > 1e-4)) {                   // mandaram pôr, trocar ou tirar: faz a sequência inteira
        const F = []; if (AL.fio) F.push({ m: 'abre', s: 0.18, fio: AL.fio, t: AL.t }, { m: 'sai', s: 0.34, fio: AL.fio, t: AL.t }); if (fio) F.push({ m: 'vai', s: 0.6 }, { m: 'entra', s: 0.5, d0: BOCA }, { m: 'fecha', s: 0.12 }); else F.push({ m: 'volta', s: 0.5 }); AL.fila = F; AL.fio = fio; AL.t = c.st.ft || 0.62;
      }
      const q = AL.fila[0], base = c.gat || AL.cand ? 1 : 0; let P = null;
      if (q) {
        q.k = Math.min(1, (q.k || 0) + dt / q.s); const e = suave(q.k); if (q.a0 === undefined) { q.a0 = AL.ab; q.P0 = lePose(v); }
        if (q.m === 'abre') { AL.ab = q.a0 + (1 - q.a0) * e; P = poseFio(v, q.fio, q.t, 0); afastaFio(q.fio, q.t, 1); } else if (q.m === 'sai') { AL.ab = 1; P = poseFio(v, q.fio, q.t, BOCA * e); afastaFio(q.fio, q.t, 1 - e * 0.6); }
        else if (q.m === 'vai') { if (!q.z) { q.z = 1; AL.z = folgaDe(AL.fio, AL.t); } AL.ab = Math.max(q.a0 * (1 - e), suave(lim01((q.k - 0.45) / 0.4))); const D = poseFio(v, AL.fio, AL.t, BOCA); afastaFio(AL.fio, AL.t, e); if (D) P = { p: q.P0.p.clone().lerp(D.p, e).add(new V3(0, 0, 0.09 * Math.sin(Math.PI * q.k))), q: q.P0.q.clone().slerp(D.q, e) }; }
        else if (q.m === 'entra') { AL.ab = q.a0 + (1 - q.a0) * lim01(q.k * 5); P = poseFio(v, AL.fio, AL.t, q.d0 * (1 - e)); afastaFio(AL.fio, AL.t, 1); } else if (q.m === 'fecha') { AL.ab = q.a0 * (1 - q.k * q.k); P = poseFio(v, AL.fio, AL.t, 0); afastaFio(AL.fio, AL.t, 1); }
        else { afastaFio(0, 0, 0); AL.ab = q.a0 * (1 - lim01(q.k * 3)); const D = poseLivre(v, c); P = { p: q.P0.p.clone().lerp(D.p, e).add(new V3(0, 0, 0.06 * Math.sin(Math.PI * q.k))), q: q.P0.q.clone().slerp(D.q, e) }; }
        if (q.k >= 1) { AL.fila.shift(); if (q.m === 'fecha') { AL.ab = 0; c.abQ = 0; if (SIM.tato) SIM.tato.garra(); } }
      } else {
        const a0 = AL.ab; AL.ab = base ? Math.min(1, AL.ab + dt / 0.13) : Math.max(0, AL.ab - dt / 0.09); if (a0 > 0 && !AL.ab) { c.abQ = 0; if (SIM.tato) SIM.tato.garra(); }
        if (fio) { P = poseFio(v, fio, AL.t, 0); afastaFio(fio, AL.t, 1); }
        else {
          const at = lePose(v), L = poseLivre(v, c); let D = L; AL.cand = AL.arr ? achaFio(L) : null; if (AL.cand) { AL.d = BOCA * lim01((AL.cand.d - 0.014) / 0.03); D = poseFio(v, AL.cand.id, AL.cand.t, AL.d) || L; afastaFio(AL.cand.id, AL.cand.t, 1 - 0.7 * AL.d / BOCA); if (v.braco) v.braco.visible = false; } else afastaFio(0, 0, 0);
          const s = 1 - Math.exp(-dt * (AL.arr ? 20 : 12)); P = at.p.distanceTo(D.p) < 4e-4 ? D : { p: at.p.lerp(D.p, s), q: at.q.slerp(D.q, s) }; if (AL.cand !== AL.dito) { const n = AL.cand && AL.cand.id; if (n !== (AL.dito && AL.dito.id)) cb.modo && cb.modo(n ? 'Garra aberta: leve a boca até o fio e solte para fechar' : ''); AL.dito = AL.cand; }
        }
      }
      if (P) poePose(v, P); v.noFio = !!fio && !AL.fila.length; c.ab = AL.ab; if (AL.fila.length ? !(q && q.m === 'volta') : AL.ab > 0.08) c.abQ = perfNow();
    }
    /** soltou o dedo com um fio na boca: a garra termina de entrar e fecha nele */
    function fechaNoFio(c) { const k = AL.cand; AL.arr = false; AL.cand = null; cb.modo && cb.modo(''); AL.dito = null; if (!k || AL.d > 0.055) return false; AL.fio = k.id; AL.t = +k.t.toFixed(4); banc.acao(c.id, { fio: k.id, ft: AL.t }); AL.t = c.st.ft; AL.fila = [{ m: 'entra', s: 0.1 + 0.3 * AL.d / BOCA, d0: AL.d }, { m: 'fecha', s: 0.12 }]; const f = banc.fios.find((x) => x.id === k.id); cb.toast && cb.toast(![6, 7, 8].includes(c.st.pos) ? 'Alicate no fio. Gire a chave para 60/600 A.' : `Alicate no fio ${f.a.replace('.', ':')} → ${f.b.replace('.', ':')}`); return true; }
    /** fasímetro: na mesa, ou encostado na carcaça do motor, paralelo ao eixo */
    function poeFasi() { const c = banc.porTipo('fasi'), v = c && vistas[c.id]; if (!v) return; const M = c.st.mot && banc.comp(c.st.mot), i = v.inc; if (M && v.braco) v.braco.visible = false; if (!M && seguro(v, c)) return; if (!M) { i.position.set(0, 0.004, 0); i.rotation.set(-Math.PI / 2, 0, 0); return; } v.gr.updateMatrixWorld(true); i.position.copy(v.gr.worldToLocal(new V3(M.x - 0.075, MESA_Y + 0.115, M.y + 0.108))); i.rotation.set(-0.12, 0, Math.PI / 2); }
    function atualizaGarras(dt) { poeFasi(); poeMulti(); for (const k in GD) { const d = GD[k], p = garras[k], mm = banc.porTipo(d.tipo), v = mm && vistas[mm.id], cx = d.ch !== undefined && mm && mm.st.ch[d.ch], id = mm && mm.st[k], fv = id && fiosV[id], vê = !!v && (k === 'fio' ? !!fv : cx.on && cx.tipo === 'I'); p.gr.visible = vê; if (p.corda) p.corda.mesh.visible = vê; if (k === 'fio' && v) poeAlicate(v, mm, vê && fv.corda.curva ? id : null, dt); if (!vê) continue;
      if (fv && fv.corda.curva) { const t = k === 'fio' ? mm.st.ft || 0.62 : 0.3 + d.ch * 0.09, q = fv.corda.curva.getPoint(t), tg = fv.corda.curva.getTangent(t); p.gr.position.copy(q); vG3.copy(tg); if (vG3.y < 0) vG3.negate(); vG2.set(-0.5, 0.42, -0.76); vG2.addScaledVector(vG3, -vG2.dot(vG3)).normalize(); vG1.crossVectors(vG2, vG3); mG.makeBasis(vG1, vG2, vG3); p.gr.quaternion.setFromRotationMatrix(mG); }   // corpo da sonda para fora do painel, como na mão else if (k !== 'fio') { const L = ladoS(mm); p.gr.position.set(mm.x + L * 0.303, MESA_Y + 0.0092, mm.y + filaS(mm, d.ch)); mG.makeBasis(vG1.set(0, 0, L), vG2.set(L, 0, 0), vG3.set(0, 1, 0)); p.gr.quaternion.setFromRotationMatrix(mG); }
      p.gr.updateMatrixWorld(true); if (k === 'fio') continue; { const j = new V3(); v['j_' + k].getWorldPosition(j); p.ext = { a: j, na: new V3(0, 0, 1), b: new V3(0, -0.056, 0).applyMatrix4(p.gr.matrixWorld), nb: new V3(0, -1, 0).transformDirection(p.gr.matrixWorld) }; }
      const ch = p.ext.a.toArray().concat(p.ext.b.toArray(), p.ext.nb.toArray()).map((x) => x.toFixed(2)).join(); if (!p.corda) { p.corda = criaCorda(0.0024, mCoax, () => p.ext, null, { dobra: 1.84, sobra: 0.07 }); gPontas.add(p.corda.mesh); assenta(p.corda, 120); } if (ch !== p.chave) { p.chave = ch; p.corda.acordada = 120; } } }

    // ---------------------------------------------------------------- câmera (órbita própria: arrastar o fundo gira, botão direito/dois dedos desloca, roda aproxima)
    const camS = { alvo: new V3(-0.05, 1.27, 0.12), r: 2.5, az: 0, el: 0.17 }, camD = { alvo: camS.alvo.clone(), r: camS.r, az: camS.az, el: camS.el };
    const olha = (tipo, dy, r, az, el, dz = 0.05) => () => { const c = (tipo === 'motor' ? banc.motorC : sel && sel.comp && banc.comp(sel.comp).tipo === tipo ? banc.comp(sel.comp) : banc.porTipo(tipo)); if (!c) { cb.toast && cb.toast('Não há esse instrumento nesta montagem.'); return null; } return TIPOS[c.tipo].plano === 'mesa' ? [new V3(c.x, MESA_Y + dy, c.y), r, az, el] : [new V3(c.x, MESA_Y + c.y + dy, dz), r, az, el]; };
    const VISTAS = { geral: () => { const est = cam.aspect < 1 ? 1.35 / Math.max(0.55, cam.aspect) : cam.aspect < 1.5 ? 1.5 / cam.aspect : 1; return [new V3(0, 1.17 + (PH - 1.02) / 2, 0.12), 2.02 * est * Math.max(1, (PW + 0.3) / 2.16, (PH + 0.5) / 1.52), 0, 0.15]; }, inversor: olha('cfw', 0.05, 0.75, 0, 0.05, 0.1), bornes: olha('cfw', -0.18, 0.5, 0, 0.12, 0.02), soft: olha('ssw', 0, 0.62, -0.1, 0.05, 0.1), motor: olha('motor', 0.16, 0.95, 0.3, 0.62), caixa: olha('motor', 0.23, 0.36, 0, 1.36), osciloscopio: olha('osc', 0.1, 0.72, 0, 0.36), multimetro: () => { const c = banc.porTipo('multi'), v = c && vistas[c.id]; if (!v) return null; const p = new V3(0, 0.104, 0.03); v.inc.localToWorld(p); return c.st.mao ? [p, 0.72, 0.12, 0.1] : [p, 0.62, 0, 0.72]; }, alicate: () => { const c = banc.porTipo('alic'), v = c && vistas[c.id]; if (!v) return null; const p = new V3(); v.inc.getWorldPosition(p); return v.noFio || c.st.mao ? [p, 0.75, 0.1, 0.2] : [p, 0.62, 0, 0.95]; }, fasimetro: () => { const c = banc.porTipo('fasi'), v = c && vistas[c.id]; if (!v) return null; const p = new V3(); v.inc.getWorldPosition(p); return c.st.mot || c.st.mao ? [p, 0.6, 0, 0.2] : [p, 0.45, 0, 1]; },
      /** só o que está montado: enquadra os módulos e as máquinas (no celular faz muita diferença) */
      montagem: () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const c of banc.comps) { const d = TIPOS[c.tipo]; if (['multi', 'alic', 'osc', 'fasi'].includes(c.tipo)) continue; x0 = Math.min(x0, c.x - d.w / 2000); x1 = Math.max(x1, c.x + d.w / 2000); if (d.plano === 'mesa') y0 = Math.min(y0, MESA_Y - 0.04); else { y0 = Math.min(y0, MESA_Y + c.y - d.h / 2000); y1 = Math.max(y1, MESA_Y + c.y + d.h / 2000); } } if (x1 < x0) return VISTAS.geral(); const t = Math.tan(cam.fov * Math.PI / 360), W2 = x1 - x0 + 0.1, H2 = y1 - y0 + 0.16; return [new V3((x0 + x1) / 2, (y0 + y1) / 2 - 0.02, 0.06), Math.max(0.75, H2 / 2 / t, W2 / 2 / t / cam.aspect) + 0.12, 0, 0.1]; },
      comp: () => { const c = sel && sel.comp && banc.comp(sel.comp); return c ? olha(c.tipo, 0, 0.55, 0, 0.1)() : null; } };
    let ultVista = ''; function vista(n) { const v = VISTAS[n] && VISTAS[n](); if (!v) return; ultVista = n; camAntes = null; camD.alvo.copy(v[0]); camD.r = v[1]; camD.az = v[2]; camD.el = v[3]; }
    function aplicaCam(k) {
      camS.alvo.lerp(camD.alvo, k); camS.r += (camD.r - camS.r) * k; camS.az += (camD.az - camS.az) * k; camS.el += (camD.el - camS.el) * k;
      const ce = Math.cos(camS.el); cam.position.set(camS.alvo.x + camS.r * ce * Math.sin(camS.az), camS.alvo.y + camS.r * Math.sin(camS.el), camS.alvo.z + camS.r * ce * Math.cos(camS.az)); cam.lookAt(camS.alvo);
    }
    function redimensiona() { const w = el.clientWidth || 800, h = el.clientHeight || 600; renderer.setSize(w, h, false); dom.style.width = w + 'px'; dom.style.height = h + 'px'; cam.aspect = w / h; cam.fov = w / h < 1 ? 58 : 42; cam.updateProjectionMatrix(); if (ultVista === 'geral' || ultVista === 'montagem') vista(ultVista); }
    const ro = new ResizeObserver(redimensiona); ro.observe(el); redimensiona();

    // ---------------------------------------------------------------- interação
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    let sel = null, pend = null, armada = null, corFio = 'auto', hover = null;
    const destaque = new T.Mesh(new T.TorusGeometry(0.0125, 0.0022, 8, 24), new T.MeshBasicMaterial({ color: 0xffd400 })); destaque.visible = false; scene.add(destaque);
    const marcaIni = new T.Mesh(new T.TorusGeometry(0.0125, 0.0026, 8, 24), new T.MeshBasicMaterial({ color: 0x18c964 })); marcaIni.visible = false; scene.add(marcaIni);
    const elastico = new T.Line(new T.BufferGeometry().setFromPoints([new V3(), new V3()]), new T.LineBasicMaterial({ color: 0x18c964 })); elastico.visible = false; elastico.frustumCulled = false; scene.add(elastico);
    const anelEm = (m, ref) => { const t = posT(ref); if (!t) { m.visible = false; return; } m.visible = true; m.position.copy(t.p).addScaledVector(t.n, 0.014); m.quaternion.setFromUnitVectors(new V3(0, 0, 1), t.n); };
    function raio(ev) { const r = dom.getBoundingClientRect(); ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); }
    function pega(ev, filtro) {
      if (AM) return null; raio(ev); const hits = ray.intersectObjects(alvos.concat(Object.values(fiosV).map((f) => f.pick)), false).filter((h) => SIM.aVista(h.object) && (!filtro || filtro(h.object.userData)));
      if (!hits.length) return null;
      // um fio passando na frente não esconde o borne, a ponta nem o botão que está atrás dele
      const pr = (u) => (u.kind === 'ponta' || u.kind === 'garra' ? 0 : u.kind === 'pino' ? 0.5 : u.kind === 'term' ? 1 : u.kind === 'ctl' ? 2 : 4), solidos = hits.filter((h) => h.object.userData.kind !== 'fio');
      const cand = solidos.length ? solidos.filter((h) => h.distance < solidos[0].distance + 0.03).sort((a, b) => pr(a.object.userData) - pr(b.object.userData))[0] : null;
      if (cand && pr(cand.object.userData) < 4) {
        const u = cand.object.userData, c = new V3();
        if (u.kind === 'term' && hits[0].object.userData.kind === 'fio' && ray.ray.distanceToPoint(cand.object.getWorldPosition(c)) > 0.0095) return hits[0];   // fora do miolo do borne: vale o fio
        return cand;
      }
      return hits[0].object.userData.kind === 'fio' ? hits[0] : cand;
    }
    const noPlano = (normal, pt) => { const out = new V3(); return ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(normal, pt), out) ? out : null; };
    // fio selecionado: halo amarelo translúcido em volta, mantendo a cor do fio à vista
    const haloMat = new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.38, depthWrite: false });
    const caixaSel = new T.BoxHelper(undefined, 0xffd400); caixaSel.visible = false; caixaSel.material.depthTest = false; caixaSel.renderOrder = 10; scene.add(caixaSel);
    function marcaSel() {
      for (const id in fiosV) { const f = banc.fios.find((x) => x.id === +id), v = fiosV[id]; if (!f) continue; const m = mat(CORES[f.cor] || CORES.azul, { roughness: 0.5 }); v.tubo.material = m; v.pa.material = m; v.pb.material = m; v.pick.material = sel && sel.fio === +id ? haloMat : invis; }
      cb.selecao && cb.selecao(sel);
    }
    function corDoFio(id, cor) { if (banc.corFio(id, cor)) marcaSel(); }
    function addVista(c) { const v = FAB[c.tipo](c); vistas[c.id] = v; if (!LEVE && (TIPOS[c.tipo].maq || c.tipo === 'osc')) { v.gr.updateMatrixWorld(true); const b = new T.Box3().setFromObject(v.gr), s = b.getSize(new V3()), o = b.getCenter(new V3()); if (s.x > 0.05 && s.x < 1) { const q = contato(s.x * 0.96, s.z * 0.94); q.rotation.x = -Math.PI / 2; q.position.set(o.x, 0.0011, o.z); v.gr.add(q); } } gComp.add(v.gr); posiciona(c); }
    function tiraVista(id) { const v = vistas[id]; if (!v) return; const dele = new Set(); v.gr.traverse((o) => dele.add(o)); alvos = alvos.filter((a) => !dele.has(a)); for (const k in termos) if (k.startsWith(id + '.')) delete termos[k]; gComp.remove(v.gr); delete vistas[id]; }
    function adicionar(tipo, cor) { const c = banc.add(tipo, undefined, undefined, cor); if (!c) return null; addVista(c); sel = { comp: c.id }; marcaSel(); return c; }
    function removerComp(id) { const c = banc.comp(id); if (!c || TIPOS[c.tipo].unico) return false; banc.remover(id); tiraVista(id); if (sel && sel.comp === id) sel = null; sincFios(); return true; }
    function seleciona(s2) { sel = s2; marcaSel(); }
    // ---------------------------------------------------------------- motor aberto (vista explodida no ar, girando com o motor da bancada)
    const EXPL_CX = 0.389, EXPL_Z = 0.34, EXPL_Y = 0.44;        // centro em X do motor explodido (m, na escala da bancada), profundidade e altura em que ele abre
    // véu escuro entre o painel e o motor aberto, para as peças não se confundirem com os componentes de trás
    const veu = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshBasicMaterial({ color: 0x0d1216, transparent: true, opacity: 0, depthWrite: false })); veu.position.set(0, MESA_Y + 0.9, 0.1); veu.visible = false; veu.renderOrder = 3; scene.add(veu);
    const baloes = document.createElement('div'); baloes.className = 'mp-rotulos'; baloes.hidden = true; el.appendChild(baloes);
    baloes.addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) motorSet({ sel: motorM.sel === b.dataset.id ? null : b.dataset.id }); });
    /** Camada do campo magnético sobre o motor CAD (36 ranhuras, 28 barras, 4 polos). Ângulos "para a frente" (psi) crescem no sentido de giro positivo do motor.
     *  Faixa N/S no furo do estator e em volta do rotor, enrolamento na cor da fase de cada grupo de 3 ranhuras, barras da gaiola com a corrente induzida, letras dos polos. */
    function campoMotor(cad) {
      const N = new T.Color(0xff5a5f), S = new T.Color(0x4f9dff), esc = new T.Color(0x10161b), tmp = new T.Color(), FASE = [new T.Color(0xff5a5f), new T.Color(0x4f9dff), new T.Color(0xf5c542)];   // U, W, V na ordem das ranhuras
      const faixa = (r, L, op) => { const geo = new T.CylinderGeometry(r, r, L, 96, 1, true); geo.rotateZ(Math.PI / 2); const n = geo.attributes.position.count, cor = new T.BufferAttribute(new Float32Array(n * 3), 3), psi = new Float32Array(n);
        for (let i = 0; i < n; i++) psi[i] = -Math.atan2(geo.attributes.position.getZ(i), geo.attributes.position.getY(i)); geo.setAttribute('color', cor);
        const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 2; m.visible = false; return { m, cor, psi, n }; };
      const fEst = faixa(45.2, 120, 0.72), fRot = faixa(46.4, 121, 0.5), gRot = new T.Group(), gPolos = new T.Group(); cad.partes['02'].grupo.add(fEst.m, gPolos); cad.raiz.add(gRot); gRot.add(fRot.m);
      for (let k = 0; k < 4; k++) { const cvL = document.createElement('canvas'); cvL.width = cvL.height = 96; const xl = cvL.getContext('2d'); xl.fillStyle = k % 2 ? '#4f9dff' : '#ff5a5f'; xl.strokeStyle = '#0d1216'; xl.lineWidth = 8; xl.font = '800 76px Arial, sans-serif'; xl.textAlign = 'center'; xl.textBaseline = 'middle'; xl.strokeText(k % 2 ? 'S' : 'N', 48, 52); xl.fillText(k % 2 ? 'S' : 'N', 48, 52);
        const tx = new T.CanvasTexture(cvL); tx.colorSpace = T.SRGBColorSpace; const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); sp.scale.set(34, 34, 1); sp.position.set(0, 88 * Math.cos(-k * Math.PI / 2), 88 * Math.sin(-k * Math.PI / 2)); sp.renderOrder = 6; gPolos.add(sp); }
      gPolos.visible = false;
      // setas do fluxo: âmbar com contorno escuro, atravessando o entreferro. No polo N o fluxo sai do rotor para o estator; no polo S volta.
      const matS = new T.MeshBasicMaterial({ color: 0xffc400 }), matSB = new T.MeshBasicMaterial({ color: 0x0d1216, side: T.BackSide }), gHa = new T.CylinderGeometry(3, 3, 20, 10), gHaB = new T.CylinderGeometry(4.4, 4.4, 21.5, 10), gCo = new T.ConeGeometry(8, 17, 14), gCoB = new T.ConeGeometry(10.2, 21, 14);
      const seta = () => { const g2 = new T.Group(); for (const [geo, m, y] of [[gHa, matS, -8.5], [gHaB, matSB, -8.5], [gCoB, matSB, 10], [gCo, matS, 10]]) { const q = new T.Mesh(geo, m); q.position.y = y; g2.add(q); } return g2; };   // aponta para +Y, 37 mm
      const coroa = (r, xs) => { const g2 = new T.Group(); for (let k = 0; k < 4; k++) for (const xx of xs) { const a = -k * Math.PI / 2, st = seta(), fora = k % 2 === 0; st.position.set(xx, r * Math.cos(a), r * Math.sin(a)); st.rotation.x = a + (fora ? 0 : Math.PI); g2.add(st); } g2.visible = false; return g2; };
      const sRot = coroa(66, [-36, 0, 36]), sEst = coroa(24, [-36, 0, 36]); gRot.add(sRot); cad.partes['02'].grupo.add(sEst);          // em volta do rotor e por dentro do furo do estator
      // cor por vértice no enrolamento (grupo de 3 ranhuras = 30°) e na gaiola (ângulo de cada barra)
      const prepara = (id) => { const P = cad.partes[id], geo = P.grupo.children[0].geometry, n = geo.attributes.position.count, psi = new Float32Array(n); for (let i = 0; i < n; i++) psi[i] = -Math.atan2(geo.attributes.position.getZ(i), geo.attributes.position.getY(i));
        if (!geo.attributes.color) geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return { P, geo, n, psi, base: P.mat.color.clone() }; };
      const enr = prepara('03'), gai = prepara('04'), grupoPsi = new Float32Array(enr.n), grupoFase = new Uint8Array(enr.n);
      for (let i = 0; i < enr.n; i++) { const b = Math.floor((((enr.psi[i] % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 6)) % 12; grupoPsi[i] = (b + 0.5) * Math.PI / 6; grupoFase[i] = b % 3; }
      const lar = new T.Color(0xff9f43), cia = new T.Color(0x35d0ff); let ligE = false, ligG = false;
      return {
        /** e = { on, faixa, bobinas, barras, letras, t, angF, ang, phi, x, tem, amp }: cada parte da camada liga e desliga sozinha */
        atualiza(e) {
          const on = e.on, vE = on && e.bobinas, vG = on && e.barras;
          if (vE !== ligE) { ligE = vE; enr.P.mat.vertexColors = vE; enr.P.mat.color.copy(vE ? tmp.set(0xffffff) : enr.base); enr.P.mat.needsUpdate = true; }
          if (vG !== ligG) { ligG = vG; gai.P.mat.vertexColors = vG; gai.P.mat.color.copy(vG ? tmp.set(0xffffff) : gai.base); gai.P.mat.needsUpdate = true; }
          fEst.m.visible = fRot.m.visible = on && e.faixa; gPolos.visible = on && e.tem && e.letras; sRot.visible = on && e.tem && e.setas; sEst.visible = on && e.tem && e.setas && e.t > 0.3; if (!on) return;
          sRot.rotation.x = sEst.rotation.x = -e.angF;
          gRot.position.copy(cad.partes['05'].off).multiplyScalar(e.t); gRot.visible = cad.partes['05'].grupo.visible; gPolos.rotation.x = -e.angF;
          if (e.faixa) for (const fx of [fEst, fRot]) { for (let i = 0; i < fx.n; i++) { const B = e.tem ? e.phi * Math.cos(2 * (fx.psi[i] - e.angF)) : 0; tmp.copy(esc).lerp(B > 0 ? N : S, Math.min(1, Math.abs(B))); fx.cor.setXYZ(i, tmp.r, tmp.g, tmp.b); } fx.cor.needsUpdate = true; }
          if (vE) { const ce = enr.geo.attributes.color; for (let i = 0; i < enr.n; i++) { const ib = e.tem ? -Math.sin(2 * (grupoPsi[i] - e.angF)) * e.amp : 0; tmp.copy(enr.base).multiplyScalar(0.35).lerp(FASE[grupoFase[i]], Math.min(1, Math.abs(ib))); ce.setXYZ(i, tmp.r, tmp.g, tmp.b); } ce.needsUpdate = true; }
          if (vG) { const gx = e.x / Math.sqrt(1 + e.x * e.x), atx = Math.atan(e.x), cg = gai.geo.attributes.color;
            for (let i = 0; i < gai.n; i++) { const ib = e.tem ? gx * e.phi * Math.cos(2 * (gai.psi[i] + e.ang - e.angF) + atx) : 0; tmp.copy(gai.base).multiplyScalar(0.55).lerp(ib > 0 ? lar : cia, Math.min(1, Math.abs(ib) * 3.2)); cg.setXYZ(i, tmp.r, tmp.g, tmp.b); } cg.needsUpdate = true; }
        },
      };
    }
    /** Fechamento que o aluno fez nos bornes do motor, lido só pelos fios entre os bornes: 'Δ', 'Y' ou '' */
    function fechoFios(id) {
      const T6 = ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'], pai = {}; T6.forEach((t) => { pai[t] = t; }); const acha = (t) => (pai[t] === t ? t : (pai[t] = acha(pai[t])));
      for (const f of banc.fios) { const [ca, ta] = f.a.split('.'), [cb2, tb] = f.b.split('.'); if (ca === id && cb2 === id && pai[ta] && pai[tb]) pai[acha(ta)] = acha(tb); }
      const g = (t) => acha(t), junto = (a, b) => g(a) === g(b), ini = ['U1', 'V1', 'W1'], fim = ['U2', 'V2', 'W2'];
      for (const [x, y] of [[ini, fim], [fim, ini]]) if (junto(x[0], x[1]) && junto(x[1], x[2]) && !junto(y[0], y[1]) && !junto(y[1], y[2]) && !junto(y[0], y[2]) && !junto(x[0], y[0])) return 'Y';
      const par = { U: null, V: null, W: null }; for (const a of ini) for (const b of fim) if (junto(a, b) && a[0] !== b[0]) par[a[0]] = b[0];
      return par.U && par.V && par.W && new Set([par.U, par.V, par.W]).size === 3 && !junto('U1', 'V1') && !junto('V1', 'W1') ? 'Δ' : '';
    }
    /** As três pontes de latão do CAD mostram o fechamento: em pé (triângulo), em linha num dos lados (estrela) ou guardadas (aberto). */
    function pontesMotor(cad, lig) {
      const ms = cad.partes['23'].grupo.children, c = new V3();
      ms.forEach((m, k) => { m.geometry.boundingBox.getCenter(c); m.visible = lig !== '';
        if (lig === 'Y') { const alvoY = k === 0 ? -11 : 11, z = c.z + (k === 2 ? 1.7 : 0); m.rotation.z = Math.PI / 2; m.position.set(11 + c.y, alvoY - c.x, z - c.z); }
        else { m.rotation.z = 0; m.position.set(0, 0, 0); } });
    }
    function motorVista() { const c = banc.motorC, v = c && vistas[c.id]; return v && v.cad ? { c, v } : null; }
    function motorCam(t) { const m = motorVista(); if (!m) return; camD.alvo.set(m.c.x - 0.03, MESA_Y + 0.15, m.c.y).lerp(new V3(0, MESA_Y + EXPL_Y + 0.1, Math.min(0.6, m.c.y + 0.27)), t); camD.r = 0.95 + 1.85 * t; camD.az = 0.42 * (1 - t); camD.el = 0.5 - 0.32 * t; }
    const FANT = { '01': 0.14, '10': 0.14, '14': 0.14, '16': 0.14, '19': 0.3, '20': 0.14, '25': 0.14, '02': 0.26, '15': 0.3, '17': 0.3, '21': 0.3, '26': 0.3, '24': 0.3, '27': 0.3, '28': 0.3 };
    const semRaio = () => {};
    function motorAparencia() {
      const m = motorVista(); if (!m) return; const cad = m.v.cad;
      for (const id in cad.partes) { const P = cad.partes[id], some = motorM.on && !!motorM.oculto[id], fant = motorM.on && motorM.fantasma && FANT[id] !== undefined;
        P.grupo.visible = !some; for (const q of P.grupo.children) q.raycast = some ? semRaio : T.Mesh.prototype.raycast;
        if (P.mat.transparent !== fant) { P.mat.transparent = fant; P.mat.depthWrite = !fant; P.mat.needsUpdate = true; } P.mat.opacity = fant ? FANT[id] : 1; for (const q of P.grupo.children) q.castShadow = !fant; }
    }
    function motorSet(o) {
      const antes = motorM.alvo, ligado = motorM.on; if (o.campo && !motorM.campo) { if (motorM.alvo < 0.2 && !motorM.corte && !motorM.fantasma && o.corte === undefined && o.fantasma === undefined) o.fantasma = true; if (motorM.lento < 30 && o.lento === undefined) o.lento = 30; } /* motor fechado: carcaça transparente para o campo aparecer */ Object.assign(motorM, o); if (motorM.on && (motorM.alvo !== antes || !ligado)) motorCam(motorM.alvo);
      const m = motorVista(); if (m) m.v.placaDados.visible = !(motorM.on && motorM.corte);           // com o corte, a placa de dados sai da frente; sem o corte, volta
      if (m) for (const id in m.v.cad.partes) { const P = m.v.cad.partes[id]; P.mat.clippingPlanes = motorM.on && motorM.corte && !m.v.cad.INTEIRO[id] ? [planoCorte] : []; P.mat.emissiveIntensity = motorM.on && motorM.sel === id ? 0.55 : 0; }
      motorAparencia(); cb.motor && cb.motor(Object.assign({}, motorM));
    }
    function motorAbrir(t) { if (!motorVista()) return; sel = null; marcaSel(); motorSet({ on: true, alvo: t || 0, sel: null }); }
    function motorFechar() { if (!motorM.on) return; motorSet({ on: false, alvo: 0, corte: false, sel: null }); vista('geral'); }
    const c3 = new V3(), tmpV = new V3();
    function motorQuadro(dt) {
      const lento = motorM.on ? motorM.lento : 6, al = banc.alim, inv = banc.inv; let f = 0, seq = 1, tem = false;                // câmera lenta: 1/6 na bancada; 1/6, 1/30 ou 1/100 com o motor aberto
      void inv; if (al.via) { f = al.f; seq = Math.sign(banc.motor.fe) || al.seq; tem = al.fases >= 2 && f > 0.05; }
      const anda = !motorM.on || motorM.gira; if (anda) motorM.ang += banc.motor.w * dt / lento; if (tem && anda) motorM.angF += seq * Math.PI * f * dt / lento; motorM.tem = tem; motorM.f = f;          // campo: velocidade síncrona de 4 polos = 2π·f/2
      const m = motorVista(); if (!m) { baloes.hidden = true; return; } const alvoT = motorM.on ? motorM.alvo : 0;
      if (motorM.t !== alvoT) { motorM.t += (alvoT - motorM.t) * Math.min(1, dt * 4.5); if (Math.abs(alvoT - motorM.t) < 0.0005) motorM.t = alvoT; }
      // caminho: primeiro o motor sai para a frente (assim não atravessa a placa de bornes, que fica no suporte), depois sobe, centraliza e abre
      const t = motorM.t, cad = m.v.cad, X0 = -0.05, cy = 0.112, suave = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, sai = suave(t / 0.22), u = suave((t - 0.18) / 0.82), zF = Math.min(0.6, m.c.y + 0.27) - m.c.y;
      // realidade virtual: o motor abre diante de quem está de óculos. motorM.vr = { x, y, z (centro do motor aberto, m), ry (giro, rad), esc (tamanho) }.
      // O último alvo fica guardado até o motor terminar de fechar, para a volta ser pelo mesmo caminho.
      if (motorM.vr && motorM.on) motorM.vrU = motorM.vr; const B = motorM.vrU && (motorM.on || t > 0) ? motorM.vrU : null;
      if (B) { const e = B.esc || 1, ry = B.ry || 0, cx0 = EXPL_CX * e, ax = B.x - Math.cos(ry) * cx0 - m.c.x, az = B.z + Math.sin(ry) * cx0 - m.c.y, ay = B.y - MESA_Y;
        m.v.gCad.position.set(X0 + u * (ax - X0), cy + u * (ay - cy), zF * sai * (1 - u) + u * az); m.v.gCad.rotation.y = ry * u; m.v.gCad.scale.setScalar(1 + u * (e - 1)); }
      else { m.v.gCad.position.set(X0 + u * (-EXPL_CX - (m.c.x + X0)), cy + EXPL_Y * u, zF * sai); m.v.gCad.rotation.y = 0; m.v.gCad.scale.setScalar(1); if (t === 0) motorM.vrU = null; }
      for (const id in cad.partes) cad.partes[id].grupo.position.copy(cad.partes[id].off).multiplyScalar(u);
      if ((motorM.nq = (motorM.nq || 0) + 1) % 5 === 1) { const fe = fechoFios(m.c.id); if (fe !== motorM.fecho || !motorM.pontesOk) { motorM.fecho = fe; motorM.pontesOk = true; pontesMotor(cad, fe); cb.motor && cb.motor(Object.assign({}, motorM)); } }
      m.v.campoL.atualiza({ on: motorM.on && motorM.campo, faixa: motorM.faixa, bobinas: motorM.bobinas, barras: motorM.barras, letras: motorM.letras, setas: motorM.setas, t: u, angF: motorM.angF, ang: motorM.ang, phi: banc.motor.phi || 0, x: (banc.motor.fs || 0) / SIM.MOTOR_K.FK, tem, amp: Math.max(0.35, Math.min(1.3, (banc.motor.i || 0) / SIM.PLACA.iY)) });
      { const ryA = m.v.gCad.rotation.y, gp = m.v.gCad.position, sn = Math.sin(ryA), cs = Math.cos(ryA);          // o corte passa pelo eixo do motor e tira a metade virada para quem olha
        planoCorte.normal.set(-sn, 0, -cs); planoCorte.constant = sn * (m.c.x + gp.x) + cs * (m.c.y + gp.z);
        if (salaOn) {                                                // no laboratório (óculos e espelho): em vez do véu, as luzes baixam e um foco ilumina o motor no ar
          veu.visible = false; const uE = motorM.escuro === false ? 0 : u, e = 1 - 0.5 * uE; hemi.intensity = LZ.h * e; sol.intensity = LZ.s * e; luz2.intensity = LZ.l * e; foco.intensity = (LEVE ? 26 : 13) * uE; for (const l of lumes) l.material.color.setScalar(0.3 + 0.7 * e);
          halo.visible = uE > 0.02; halo.material.opacity = 0.9 * Math.min(1, uE * 1.6);
          if (u > 0) { const tx = B ? B.x : 0, ty = B ? B.y : MESA_Y + cy + EXPL_Y, tz = B ? B.z : m.c.y + zF, ryB = B ? B.ry || 0 : 0, fs = Math.sin(ryB), fc = Math.cos(ryB), eB = B ? B.esc || 1 : 1;
            foco.target.position.set(tx, ty, tz); foco.position.set(tx + fs * 1.25, Math.min(SALA_H - 0.12, ty + 1.5), tz + fc * 1.25);
            halo.position.set(tx - fs * 0.3 * eB, ty + 0.08, tz - fc * 0.3 * eB); halo.rotation.y = ryB; halo.scale.setScalar(0.8 * eB); }
        } else { veu.visible = u > 0.02; veu.material.opacity = 0.62 * Math.min(1, u * 2); } }
      const mostra = !vr && motorM.on && motorM.numeros && u > 0.3; baloes.hidden = !mostra; if (!mostra) return;
      const w = dom.clientWidth, h = dom.clientHeight; cad.raiz.updateWorldMatrix(true, false);
      for (const id in cad.partes) { const P = cad.partes[id], b = P.balao || (P.balao = baloes.appendChild(Object.assign(document.createElement('button'), { className: 'mp-balao', textContent: String(+id) }))); b.dataset.id = id;
        P.caixa.getCenter(c3); c3.z = P.caixa.max.z + 26; if (cad.GIRA[id]) c3.y = 0; c3.add(tmpV.copy(P.off).multiplyScalar(u)); cad.raiz.localToWorld(c3).project(cam);
        b.style.left = ((c3.x + 1) / 2 * w) + 'px'; b.style.top = ((1 - c3.y) / 2 * h) + 'px'; b.classList.toggle('sel', motorM.sel === id); b.hidden = c3.z > 1 || !!motorM.oculto[id]; }
    }
    function tamanhoPainel(nome, w, h) { const n = banc.tamanhoPainel(nome, w, h); if (n < 0) return n; montaEstrutura(); estrDe = chaveEstr(); for (const c of banc.comps) posiciona(c); for (const id in fiosV) acorda(id, 200); vista('geral'); return n; }
    // miniatura de um componente para a paleta: o MESMO modelo 3D da bancada, fotografado num canto do canvas e copiado
    const miniCache = {};
    function miniatura(tipo, cor) {
      const k = tipo + ':' + (cor || ''); if (miniCache[k]) return miniCache[k];
      try {
        const c = { id: '__mini', tipo, x: 0, y: 0, cor: cor || '', st: Object.assign(SIM.ST0[tipo](), /^(multi|alic|fasi|osc)$/.test(tipo) ? {} : { brilho: 1, aceso: true, pos: 0.35 }, { torre: { vm: 1, am: 1, vd: 1 }, cortina: { alim: true }, eletrodo: { n: 0.55 }, rfase: { ok: true }, rtens: { ok: true }, cpd: { alim: true, c1: true, c2: true, on: true }, cpls: { alim: true, c1: true, c2: true, on: true }, csd: { alim: true, c1: true, c2: true, on: true }, soft: { alim: true }, palm: { alim: true } }[tipo] || {}), alimR: true };
        const inst = /^(multi|alic|fasi|osc)$/.test(tipo), v = inst ? AP[tipo](c) : FAB[tipo](c), ms = new T.Scene(); ms.add(new T.HemisphereLight(0xffffff, 0x9aa0a6, 2.3)); const dl = new T.DirectionalLight(0xffffff, 2.2); dl.position.set(1.2, 2, 3); ms.add(dl, v.gr);
        if (v.upd) { c.dev = c.tipo === 'cfw' ? new SIM.CFW500() : c.tipo === 'ssw' ? new SIM.SSW05() : null; v.upd(c.st, c); } v.gr.updateMatrixWorld(true);
        // enquadra o próprio dispositivo (botão, contatora...), não a placa inteira com os bornes
        const FOCO = null, FOCO_ = { bot: [0, 0.036, 0.016, 0.034], chave: [0, 0.036, 0.016, 0.034], emerg: [0, 0.038, 0.02, 0.04], sinal: [0, 0.03, 0.02, 0.03], lamp: [0, 0.03, 0.02, 0.03], pot: [0, 0.034, 0.016, 0.036],
          cont: [0, 0, 0.04, 0.062], fonte: [0, 0, 0.03, 0.058], disj: [0, 0, 0.05, 0.06], gerador: [0, 0.03, 0.016, 0.058] }[tipo]; void FOCO_;
        const ap = v.ap, md = MOD[tipo]; let cen, raio; if (ap) { cen = new V3((md[0] + (ap.foco ? ap.foco[0] : 0) * (md[2] || 1)) / 1000, (md[1] + (ap.foco ? ap.foco[1] : 0) * (md[2] || 1)) / 1000, 0.012 + ap.p / 2000); raio = Math.hypot(ap.w, ap.h, ap.p) / 2000 * (md[2] || 1) * 0.95; } else if (FOCO) { cen = new V3(FOCO[0], FOCO[1], FOCO[2]); raio = FOCO[3]; } else { const box = new T.Box3().setFromObject(v.gr); cen = box.getCenter(new V3()); raio = box.getSize(new V3()).length() / 2; }
        const mc = new T.PerspectiveCamera(26, 1, 0.001, 10); mc.position.copy(cen).addScaledVector((inst ? new V3(0.12, 0.1, 1) : new V3(0.42, 0.3, 1)).normalize(), raio / Math.sin(13 * Math.PI / 180) * (inst ? 0.9 : 1)); mc.lookAt(cen);
        const S = 128, dpr = renderer.getPixelRatio(), W = Math.round(S * dpr), H = renderer.domElement.height, cv = document.createElement('canvas'); cv.width = W; cv.height = W;
        const cc = new T.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
        renderer.setScissorTest(true); renderer.setScissor(0, 0, S, S); renderer.setViewport(0, 0, S, S); renderer.setClearColor(0x2c3640, 1); renderer.render(ms, mc);
        cv.getContext('2d').drawImage(renderer.domElement, 0, H - W, W, W, 0, 0, W, W);
        renderer.setScissorTest(false); const sz = renderer.getSize(new T.Vector2()); renderer.setViewport(0, 0, sz.x, sz.y); renderer.setClearColor(cc, ca);
        const dele = new Set(); v.gr.traverse((o) => { dele.add(o); if (o.geometry) o.geometry.dispose(); }); alvos = alvos.filter((a) => !dele.has(a)); for (const t in termos) if (t.startsWith('__mini.')) delete termos[t];
        renderer.render(scene, cam);
        return (miniCache[k] = cv.toDataURL('image/png'));
      } catch (e) { return null; }
    }
    const corAuto = (a, b) => { const ia = banc.infoTerm(a), ib = banc.infoTerm(b), ca = ia.term.cor, cbb = ib.term.cor; if (ca === 'verde' || cbb === 'verde') return 'verde'; for (const c of ['vermelho', 'amarelo']) if (ca === c || cbb === c) return c; return ca === 'preto' && cbb === 'preto' ? 'preto' : 'azul'; };
    function ligar(a, b) {
      const f = banc.addFio(a, b, corFio === 'auto' ? corAuto(a, b) : corFio);
      if (f) { fazFio(f); cb.toast && cb.toast(`Fio ${f.a.replace('.', ':')} → ${f.b.replace('.', ':')}`); } else if (a !== b) cb.toast && cb.toast('Esses dois bornes já estão ligados por um fio.');
    }
    function removerSel() { if (!sel) return; if (sel.comp) { const id = sel.comp; if (!removerComp(id)) cb.toast && cb.toast(`${id} faz parte da bancada e não pode ser removido.`); else cb.toast && cb.toast(`${id} removido da bancada`); return; } if (!sel.fio) return; banc.removerFio(sel.fio); sel = null; sincFios(); }
    function cancela() { pend = null; armada = null; marcaIni.visible = false; elastico.visible = false; dom.style.cursor = ''; cb.modo && cb.modo(''); }

    const pts = new Map(); let gesto = null, pinch = 0;
    /** no óculos, o comando passa antes por quem avisa a tela do PC (cb.aciona, em js/vr-eco.js) */
    function acionar(u, baixo, ev) { return cb.aciona ? cb.aciona(u, baixo, ev, () => aciona1(u, baixo, ev)) : aciona1(u, baixo, ev); }
    function aciona1(u, baixo, ev) {
      const c = banc.comp(u.id); if (!c) return; if (/^(btn|tecla|reset|faon|prensa)$/.test(u.tipo)) SIM.tato.botao(baixo); else if (!baixo && /^(geral|alav|sel|sel3|emerg|gav|porta|puxa|azul|cad|clprun|rclip)$/.test(u.tipo)) SIM.tato.estalo(); else if (!baixo && /^(teste|rearme|teclaR|dip|medtela|germodo|osctec|mmjk)$/.test(u.tipo)) SIM.tato.desce();
      if (u.tipo === 'btn') banc.acao(c.id, { ap: baixo }); else if (u.tipo === 'prensa') { if (baixo) { const vivo = banc.acao(c.id, { man: true }); if (typeof vivo === 'string') cb.toast && cb.toast(vivo); else if (cb.toast) cb.toast(redeLigada() ? `${c.id} empurrada à mão COM A REDE LIGADA. Na prática, só faça isso com a força desligada e bloqueada.` : `${c.id} empurrada à mão: confira os contatos com o multímetro.`); } else banc.acao(c.id, { man: false }); } else if (u.tipo === 'faon') banc.acao(c.id, { on: baixo });
      else if (u.tipo === 'algat') { if (!!c.gat !== !!baixo) { c.gat = !!baixo; if (baixo) SIM.tato.mola(); } }
      else if (u.tipo === 'mmtec' || u.tipo === 'altec') return SIM.dedo(banc, c, u.tipo, u.k, baixo);
      else if (u.tipo === 'reset') c.dev.reset = baixo; else if (u.tipo === 'tecla') { banc.sel.cfw = c.id; c.dev.hmi.tecla(u.tecla, baixo); const k = vistas[c.id].tk[u.tecla]; k.position.z = k.userData.z0 - (baixo ? 0.0011 : 0); }
      else if (!baixo) {
        if (u.tipo === 'geral') { banc.acao(c.id, { ligada: !(c.st.ligada && !c.st.desarmada) }); cb.toast && cb.toast(c.st.ligada ? 'Chave geral LIGADA' : 'Chave geral desligada'); }
        else if (u.tipo === 'alav') { const r = banc.acao(c.id, c.tipo === 'dmotor' && c.st.disp ? { disp: false } : { fechado: !c.st.fechado }); if (typeof r === 'string' && cb.toast) cb.toast(r); }
        else if (u.tipo === 'sel3') { banc.acao(c.id, { p: ((c.st.p || 0) + 1) % 3 }); cb.toast && cb.toast(`${c.id}: posição ${c.st.p}`); }
        else if (u.tipo === 'teste') { if (c.tipo === 'dr') { if (c.st.fechado) { banc.acao(c.id, { fechado: false }); banc.evento(`${c.id}: desarmou pelo botão de teste.`); cb.toast && cb.toast('DR desarmou no teste: está funcionando.'); } else if (cb.toast) cb.toast('Ligue o DR para testar: o botão T só atua com ele ligado e alimentado.'); } else if (c.tipo === 'dmotor') { if (c.st.fechado) { banc.acao(c.id, { fechado: false }); c.st.disp = true; banc.evento(`${c.id}: desarmou pela tecla TEST.`); } cb.toast && cb.toast(c.st.disp ? `${c.id} em TRIP. Gire a manopla para OFF e depois para ON.` : 'Ligue o disjuntor-motor para testar o disparo.'); } else if (c.tipo === 'rt') { const r = SIM.teclaRW(banc, c); cb.toast && cb.toast(r); } else { banc.acao(c.id, { disp: true }); banc.evento(`${c.id}: atuado pelo botão de teste.`); } }
        else if (u.tipo === 'rearme') { if (c.th > 1.05) cb.toast && cb.toast('Relé térmico ainda quente: espere esfriar para rearmar.'); else banc.acao(c.id, { disp: false }); }
        else if (u.tipo === 'teclaR') { const r = SIM.teclaRW(banc, c); cb.toast && cb.toast(r); }
        else if (u.tipo === 'gav') { const r = banc.acao(c.id, { ab: !c.st.ab }); if (cb.toast) { if (typeof r === 'string') cb.toast(r); else if (c.st.ab) cb.toast(`${c.id} aberto: ${c.st.q.some(Boolean) ? 'fusível queimado no polo ' + c.st.q.map((q, i) => (q ? i + 1 : 0)).filter(Boolean).join(' e ') + '. Troque na aba Componente.' : 'fusíveis inteiros.'}`); } }
        else if (u.tipo === 'cad') { banc.acao(c.id, { cad: false }); cb.toast && cb.toast(`${c.id}: cadeado retirado.`); }
        else if (u.tipo === 'fus') { if (c.st.q.some(Boolean)) { banc.acao(c.id, { q: c.st.q.map(() => 0) }); cb.toast && cb.toast(`${c.id}: fusíveis trocados.`); } else cb.toast && cb.toast(`${c.id}: fusível inteiro.`); }
        else if (u.tipo === 'inc') { if (c.st.queimada) { banc.acao(c.id, { queimada: false }); c.t2 = 0; cb.toast && cb.toast('Lâmpada trocada.'); } }
        else if (u.tipo === 'val') { const n = SIM.VALS[c.tipo].length; banc.acao(c.id, { v: (c.st.v + (ev && (ev.button === 2 || ev.shiftKey) ? n - 1 : 1)) % n }); cb.toast && cb.toast(`${c.id}: ${SIM.textoValor(c)}`); }
        else if (u.tipo === 'dip') { c.dev.dip[u.i] = !c.dev.dip[u.i]; if (u.i === 4 && !c.dev.dip[4]) c.dev.th = 0; cb.mudou && cb.mudou(); }
        else if (u.tipo === 'medtela') banc.acao(c.id, { tela: ((c.st.tela || 0) + 1) % 4 });
        else if (SIM.dial(c, u) && /^(aj|trim|carga|osck)$/.test(u.tipo)) { sel = { comp: c.id }; marcaSel(); if (SIM.dial(c, u).passos) SIM.giraRoda(banc, c, u, ev && (ev.button === 2 || ev.shiftKey) ? -1 : 1); if (cb.toast) cb.toast(`${SIM.textoDial(c, u)}. Segure e arraste, ou use a rodinha.`); }
        else if (u.tipo === 'sel') banc.acao(c.id, { on: !c.st.on });
        else if (u.tipo === 'rcorte') banc.acao(c.id, { corte: !c.st.corte }); else if (u.tipo === 'rclip') { banc.acao(c.id, { fora: !c.st.fora }); if (cb.toast) cb.toast(c.st.fora ? `${c.id}: relé de encaixe solto da base. O LED continua mostrando a tensão em A1-A2.` : `${c.id}: relé de encaixe preso pela trava.`); }
        else if (u.tipo === 'clprun') { banc.acao(c.id, { run: !c.st.run }); cb.toast && cb.toast(`${c.id}: CPU em ${c.st.run ? 'RUN' : 'STOP'}`); } else if (u.tipo === 'clpabre') { banc.sel.clp = c.id; cb.abreClp && cb.abreClp(c.id); }
        else if (u.tipo === 'porta') { const r = banc.acao(c.id, { on: !c.st.on }); if (cb.toast) cb.toast(r || (c.st.on ? `${c.id}: porta ABERTA` : `${c.id}: porta fechada`)); }
        else if (u.tipo === 'puxa') { banc.acao(c.id, { ap: true }); if (cb.toast) cb.toast('Cabo puxado: emergência acionada. Rearme no botão azul.'); } else if (u.tipo === 'azul') { banc.acao(c.id, { ap: false }); if (cb.toast) cb.toast(`${c.id}: rearmado.`); }
        else if (u.tipo === 'nivel') { const N = [0.2, 0.55, 0.92], i = N.findIndex((v) => c.st.n < v - 0.03); banc.acao(c.id, { modo: 'mao', n: i < 0 ? 0.03 : N[i] }); if (cb.toast) cb.toast(`${c.id}: nível em ${Math.round(c.st.n * 100)} %`); }
        else if (u.tipo === 'emerg') { banc.acao(c.id, { ap: !c.st.ap }); cb.toast && cb.toast(c.st.ap ? 'Emergência ACIONADA (clique de novo para destravar)' : 'Emergência destravada'); }
        else if (u.tipo === 'mmknob') SIM.giraMulti(banc, SIM.mmPos(c.st.modo) + (ev && (ev.button === 2 || ev.shiftKey) ? -1 : 1)); else if (u.tipo === 'mmpos') SIM.giraMulti(banc, u.p); else if (u.tipo === 'aljk') pedePonta(u.k); else if (u.tipo === 'mmjk' && (u.k === 'com' || u.k === (c.st.jk || 'V'))) pedePonta(u.k === 'com' ? 'pc' : 'pv'); else if (u.tipo === 'mmjk') { banc.acao(c.id, { jk: u.k }); if (cb.toast) cb.toast(`Ponta vermelha no borne ${{ V: 'VΩ', A: 'A (até 10 A)', mA: 'mA µA (até 600 mA)' }[u.k]}`); }
        else if (u.tipo === 'alknob') SIM.giraAlic(banc, c.st.pos + (ev && (ev.button === 2 || ev.shiftKey) ? -1 : 1)); else if (u.tipo === 'alpos') SIM.giraAlic(banc, u.p);
        else if (u.tipo === 'germodo') banc.acao(c.id, { modo: c.st.modo === 'V' ? 'mA' : 'V', valor: c.st.modo === 'V' ? 4 : 0 });
        else if (u.tipo === 'lcd') { banc.sel.cfw = c.id; cb.abreHMI && cb.abreHMI(); }
        else if (u.tipo === 'osctela') cb.abreOsc && cb.abreOsc(); else if (u.tipo === 'osctec') { c.tecla = u.k; setTimeout(() => { c.tecla = null; }, 130); if (u.k === 'foto' || u.k === 'prtsc') cb.abreOsc && cb.abreOsc(); else SIM.teclaOsc(banc, u.k); }
      }
    }
    /** borne do instrumento tocado: a ponteira dele fica na mão, esperando o borne do circuito */
    const armaPonta = (k) => { armada = k; pend = null; cb.modo && cb.modo(`${PD[k].nome}: toque no borne que quer medir (Esc cancela)`, chP(PD[k]) in tipoP ? chP(PD[k]) : ''); }; function pedePonta(k) { cb.pedePonta && cb.pedePonta(); armaPonta(k); }
    /** ponteira do alicate num borne com a chave em corrente: lembra de girar */
    const dicaChave = (k) => { if (/^ap[vc]$/.test(k) && ![2, 3, 4].includes(banc.porTipo('alic').st.pos)) return ' Gire a chave do alicate para V, LoZ ou Ω.'; return ''; };
    const redeLigada = () => banc.comps.some((c) => c.tipo === 'rede' && c.st.ligada && !c.st.desarmada);
    // ---- ajuste com o mouse: segurar o botão e arrastar (direita ou para cima aumenta), ou a rodinha. Shift = ajuste fino
    const rotAj = document.createElement('div'); rotAj.className = 'rot-aj'; rotAj.hidden = true; document.body.appendChild(rotAj); let tAj = 0;
    function mostraAj(t, x, y, fica) { clearTimeout(tAj); rotAj.hidden = !t; if (!t) return; rotAj.textContent = t; rotAj.style.left = Math.max(8, Math.min(x + 18, innerWidth - rotAj.offsetWidth - 8)) + 'px'; rotAj.style.top = Math.max(8, y - 46) + 'px'; if (!fica) tAj = setTimeout(() => { rotAj.hidden = true; }, 1100); }
    /** giro usado por todas as telas 3D. c0 = aparelho fora da bancada (Ver de perto) */
    const girar = { pode: (u, c0) => !!SIM.dial(c0 || (u && banc.comp(u.id)), u), ini: (u, c0) => SIM.giraIni(c0 || banc.comp(u.id), u),
      anda(q, dx, dy, ev) { if (!q) return; const d = SIM.dial(q.c, q.u); if (!d) return; const n = (d.z - d.a) / d.p, curso = d.passos ? Math.max(140, Math.min(340, n * 30)) : 260; if (SIM.giraAnda(banc, q, (d.vert ? -dy : dx - dy) / curso * (ev && ev.shiftKey ? 0.15 : 1))) cb.mudou && cb.mudou(); mostraAj(SIM.textoDial(q.c, q.u), ev.clientX, ev.clientY, true); },
      roda(u, ev, c0) { const c = c0 || banc.comp(u.id); if (SIM.giraRoda(banc, c, u, ev.deltaY < 0 ? 1 : -1, ev.shiftKey)) cb.mudou && cb.mudou(); mostraAj(SIM.textoDial(c, u), ev.clientX, ev.clientY); }, fim() { mostraAj(''); if (cb.ajustou) cb.ajustou(); }, texto: (u, c0) => SIM.textoDial(c0 || banc.comp(u.id), u) };
    const DICA = { aljk: 'Borne do alicate: clique para pegar a ponteira', algat: 'Alavanca da garra: segure e leve o alicate até o fio; solte para fechar', mmjk: 'Borne do multímetro: clique para pegar a ponteira ou trocar de borne', prensa: 'Segure para empurrar a contatora à mão', gav: 'Clique para abrir a gaveta do fusível', teclaR: 'Tecla R: rearma ou testa', cad: 'Clique para tirar o cadeado', teste: 'Teste do disparo', rcorte: 'Relé de encaixe: toque para ver por dentro', rclip: 'Trava: toque para soltar ou prender o relé de encaixe' };
    const APERTA = /^(btn|tecla|reset|faon|mmtec|altec|prensa|algat)$/;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('pointerdown', (ev) => {
      if (vr) return;
      try { dom.setPointerCapture(ev.pointerId); } catch (_) { /* o toque já acabou */ } pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pts.size === 2) { if (gesto && gesto.fim) gesto.fim(true); gesto = { tipo: 'pinch' }; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
      const h = pegaDial(ev, pega(ev)), u = h && h.object.userData; gesto = { tipo: '', x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, moveu: false, botao: ev.button, u, h };
      if (ev.button === 2) { gesto.tipo = u && (u.kind === 'ctl' && (/knob$/.test(u.tipo) || u.tipo === 'val')) ? 'ctl' : 'pan'; return; }
      if (!u) { gesto.tipo = ev.shiftKey ? 'pan' : 'orbita'; return; }
      if (u.kind === 'garra') { gesto.tipo = 'garra'; }
      else if (u.kind === 'ponta') { gesto.tipo = 'ponta'; }
      else if (u.kind === 'term') { gesto.tipo = 'term'; }
      else if (u.kind === 'ctl') { gesto.tipo = 'ctl'; if (girar.pode(u)) { cb.dica && cb.dica('', 0, 0); gesto.gira = girar.ini(u); const g1 = gesto; gesto.fim = () => { if (g1.moveu) girar.fim(); }; } else if (APERTA.test(u.tipo)) { cb.dica && cb.dica('', 0, 0); acionar(u, true); gesto.solto = 1; gesto.fim = () => acionar(u, false); } else if (u.z0 && h.object) { const o = h.object; o.position.z = u.z0 - 0.0015; gesto.fim = () => { o.position.z = u.z0; }; } }
      else if (u.kind === 'fio') gesto.tipo = 'fio';
      else if (u.kind === 'pino') gesto.tipo = 'pino';
      else if (u.kind === 'corpo' && motorM.on && TIPOS[banc.comp(u.id).tipo].maq) { gesto.tipo = 'corpo'; gesto.c = null; gesto.orbita = true; }
      else if (u.kind === 'corpo') { const c = banc.comp(u.id), painel = TIPOS[c.tipo].plano === 'painel'; const p = noPlano(painel ? new V3(0, 0, 1) : new V3(0, 1, 0), h.point); gesto.tipo = 'corpo'; gesto.c = c; gesto.painel = painel; gesto.inst = SIM.ehInstr(c.tipo); gesto.pt = h.point.clone(); gesto.dx = c.x - p.x; gesto.dy = c.y - (painel ? p.y - MESA_Y : p.z); }
    });
    dom.addEventListener('pointermove', (ev) => {
      if (vr) return;
      const p = pts.get(ev.pointerId); if (p) { p.x = ev.clientX; p.y = ev.clientY; }
      if (gesto && gesto.tipo === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) camD.r = Math.max(0.3, Math.min(6, camD.r * pinch / d)); pinch = d; return; }
      if (!gesto || !p) {                                         // só passando o mouse: destaque e dica do borne
        if (ev.pointerType !== 'mouse') return; const h = pegaDial(ev, pega(ev)), u = h && h.object.userData;
        if (u && u.kind === 'term') { anelEm(destaque, u.ref); const i = banc.infoTerm(u.ref); cb.dica && cb.dica(`${i.comp.id} · ${i.term.nome}${i.term.desc ? ' — ' + i.term.desc : ''}`, ev.clientX, ev.clientY); dom.style.cursor = 'crosshair'; }
        else { destaque.visible = false; cb.dica && cb.dica(u && u.kind === 'fio' && !pend && !armada ? 'Fio: arraste para puxar · clique para medir, mudar a cor ou prender · duplo clique remove' : u && u.kind === 'pino' ? 'Presilha: arraste para mudar · duplo clique solta o fio' : u && u.kind === 'ctl' && girar.pode(u) ? `${girar.texto(u)} · segure e arraste, ou rodinha` : u && u.kind === 'ctl' && DICA[u.tipo] ? DICA[u.tipo] : '', ev.clientX, ev.clientY); dom.style.cursor = u ? (u.kind === 'corpo' || u.kind === 'fio' || u.kind === 'pino' ? 'grab' : u.kind === 'ctl' && girar.pode(u) ? 'ew-resize' : 'pointer') : pend || armada ? 'crosshair' : ''; }
        if (pend) { raio(ev); const t = posT(pend), q = noPlano(new V3(0, 0, 1), new V3(0, 0, 0.05)) || t.p; elastico.geometry.setFromPoints([t.p.clone().addScaledVector(t.n, 0.02), u && u.kind === 'term' ? posT(u.ref).p : q]); elastico.visible = true; }
        return;
      }
      const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y; gesto.x = ev.clientX; gesto.y = ev.clientY;
      if (!gesto.moveu && Math.hypot(ev.clientX - gesto.x0, ev.clientY - gesto.y0) < (ev.pointerType === 'mouse' ? 4 : 9)) return;
      gesto.moveu = true;
      ultVista = ''; if (gesto.tipo === 'orbita') { camD.az = Math.max(-1.35, Math.min(1.35, camD.az - dx * 0.005)); camD.el = Math.max(-0.12, Math.min(1.45, camD.el + dy * 0.005)); }
      else if (gesto.tipo === 'pan') { const k = camD.r * 0.0011, dir = new V3(Math.cos(camS.az), 0, -Math.sin(camS.az)); camD.alvo.addScaledVector(dir, -dx * k); camD.alvo.y = Math.max(0.3, Math.min(2.4, camD.alvo.y + dy * k)); }
      else if (gesto.tipo === 'corpo' && gesto.orbita) { camD.az = Math.max(-1.35, Math.min(1.35, camD.az - dx * 0.005)); camD.el = Math.max(-0.12, Math.min(1.45, camD.el + dy * 0.005)); }
      else if (gesto.tipo === 'corpo') {
        if (gesto.inst) { levaDedo(gesto.c, ev); return; }
        raio(ev); const c = gesto.c, q = noPlano(gesto.painel ? new V3(0, 0, 1) : new V3(0, 1, 0), gesto.pt); if (!q) return;
        const L = LIMS()[gesto.painel ? 'painel' : 'mesa'], d = TIPOS[c.tipo], mw = gesto.painel ? d.w / 2000 : 0.05, mh = gesto.painel ? d.h / 2000 : 0;
        c.x = Math.max(L[0] + mw, Math.min(L[1] - mw, q.x + gesto.dx)); c.y = Math.max(L[2] + mh, Math.min(L[3] - mh, (gesto.painel ? q.y - MESA_Y : q.z) + gesto.dy));
        posiciona(c); refazFiosDe(c.id); dom.style.cursor = 'grabbing';
      } else if (gesto.tipo === 'fio' || gesto.tipo === 'pino') {          // puxando o cabo: o nó mais próximo acompanha o ponteiro
        const id = gesto.tipo === 'fio' ? gesto.u.id : gesto.u.fio, v = fiosV[id], f = banc.fios.find((x) => x.id === id); if (!v || !f) return;
        if (!v.arrasto) {
          let k = 0; if (gesto.tipo === 'pino') { k = Math.max(2, Math.min(v.corda.n - 3, Math.round(f.pinos[gesto.u.i].t * (v.corda.n - 1)))); f.pinos.splice(gesto.u.i, 1); fazPresilhas(f); }
          else { let dm = 1e9; v.corda.nos.forEach((q, n) => { const d2 = q.distanceToSquared(gesto.h.point); if (d2 < dm) { dm = d2; k = n; } }); k = Math.max(2, Math.min(v.corda.n - 3, k)); }
          v.arrasto = { k, p: v.corda.nos[k].clone() }; gesto.fioId = id; cancela(); sel = null; marcaSel();
        }
        raio(ev); let q = noPlano(new V3(0, 0, 1), new V3(0, 0, FACE + HP)); v.arrasto.em = !!q && noPainel(q, 0.004); if (!v.arrasto.em) { q = noPlano(new V3(0, 1, 0), new V3(0, MESA_Y + HP, 0)); v.arrasto.em = !!q && q.z > 0.02 && q.z < 0.77 && Math.abs(q.x) < PW / 2; } if (!v.arrasto.em) q = noPlano(cam.getWorldDirection(new V3()), v.corda.nos[v.arrasto.k]); if (q) { atualizaCaixas(); aoLado(q); colide(q); v.arrasto.p.copy(q); }
        acorda(id, 200); dom.style.cursor = 'grabbing';
      } else if (gesto.tipo === 'ctl' && gesto.u.tipo === 'algat') { gesto.tipo = 'corpo'; gesto.inst = true; gesto.c = banc.comp(gesto.u.id);        // alavanca apertada e mão andando: leva o alicate com a garra aberta
      } else if (gesto.tipo === 'ctl' && gesto.gira) girar.anda(gesto.gira, dx, dy, ev);
      else if (gesto.tipo === 'term') {                           // arrastando de um borne: fio elástico até o outro borne
        if (!pend) { pend = gesto.u.ref; anelEm(marcaIni, pend); }
        const h = pega(ev, (u) => u.kind === 'term'), t = posT(pend); raio(ev); const q = noPlano(new V3(0, 0, 1), new V3(0, 0, 0.05)) || t.p;
        gesto.sobre = h ? h.object.userData.ref : null; if (h) anelEm(destaque, gesto.sobre); else destaque.visible = false;
        elastico.geometry.setFromPoints([t.p.clone().addScaledVector(t.n, 0.02), h ? posT(gesto.sobre).p : q]); elastico.visible = true;
      } else if (gesto.tipo === 'ponta') {
        const h = pega(ev, (u) => u.kind === 'term'), k = gesto.u.k; raio(ev);
        if (h) { const t = posT(h.object.userData.ref); gesto.sobre = h.object.userData.ref; pontas[k].livre = { p: t.p.clone().addScaledVector(t.n, 0.006), n: inclina(k, t) }; pontas[k].em = t; anelEm(destaque, gesto.sobre); }
        else { gesto.sobre = null; pontas[k].em = null; destaque.visible = false; const q = noPlano(new V3(0, 0, 1), new V3(0, 0, 0.07)); let pp = q && q.y > MESA_Y + 0.05 && Math.abs(q.x) < 1.3 ? q : noPlano(new V3(0, 1, 0), new V3(0, MESA_Y + 0.03, 0)); if (pp) pp.z = Math.max(0.045, Math.min(0.8, pp.z)); if (pp) pontas[k].livre = { p: pp, n: new V3(0.2, 0.25, 1).normalize() }; }
      }
    });
    /** arrastando um instrumento: o que estiver embaixo do dedo decide se ele fica na mesa ou no painel */
    function levaDedo(c, ev) {
      raio(ev); const s = c.st, L = LIMS(), d = TIPOS[c.tipo], w = d.w / 2000, h = d.h / 2000; let q = noPlano(new V3(0, 1, 0), new V3(0, MESA_Y + 0.01, 0)); if (c.tipo === 'alic') { AL.arr = true; if (s.fio) { banc.acao(c.id, { fio: null }); AL.fio = null; AL.fila = []; } } if (s.mot) banc.acao(c.id, { mot: null });
      if (q && q.z > 0.12 && q.z < 0.95) { s.mao = s.perto = null; c.x = Math.max(L.mesa[0] + 0.05, Math.min(L.mesa[1] - 0.05, q.x)); c.y = Math.max(L.mesa[2] + 0.06, Math.min(L.mesa[3] - 0.04, q.z)); posiciona(c); } else { q = noPlano(new V3(0, 0, 1), new V3(0, 0, 0.13)); if (!q) return; s.mao = { x: +Math.max(L.painel[0] + w, Math.min(L.painel[1] - w, q.x)).toFixed(3), y: +Math.max(L.painel[2] + h, Math.min(L.painel[3] - h, q.y - MESA_Y)).toFixed(3) }; s.perto = s.perto || '*'; } dom.style.cursor = 'grabbing'; cb.mudou && cb.mudou();
    }
    function solta(ev, cancelado) {
      pts.delete(ev.pointerId); try { dom.releasePointerCapture(ev.pointerId); } catch (_) { /* já solto */ }
      const gg = gesto; if (!gg) return; if (gg.tipo === 'pinch') { if (pts.size < 2) gesto = null; return; } gesto = null;
      if (gg.fim) gg.fim();
      const u = gg.u;
      if (gg.fioId !== undefined) {                               // soltou o cabo: ele cai solto. Presilha, só se a pessoa pediu (ou se estava movendo uma)
        const v = fiosV[gg.fioId], f = banc.fios.find((x) => x.id === gg.fioId); dom.style.cursor = '';
        if (v && f && v.arrasto) { const a = v.arrasto, era = gg.tipo === 'pino'; v.arrasto = null; v.ult = { k: a.k, p: a.p.clone(), em: a.em }; if (!cancelado && (era || presAuto)) { if (!prende(f.id)) cb.toast && cb.toast('A presilha só prende na chapa do painel ou no tampo da mesa. O fio ficou solto.'); } if (!cancelado && !era) { sel = { fio: f.id }; marcaSel(); } acorda(gg.fioId, 200); cb.mudou && cb.mudou(); }
        return;
      }
      if (gg.tipo === 'pino' && !gg.moveu) { if (gg.botao === 2) soltaPresilha(u); return; }
      if (gg.tipo === 'corpo' && gg.moveu && gg.inst && gg.c.tipo === 'alic') { if (cancelado) { AL.arr = false; AL.cand = null; } else fechaNoFio(gg.c); cb.mudou && cb.mudou(); dom.style.cursor = ''; return; }
      if (gg.tipo === 'corpo' && gg.moveu) { for (const f of banc.fios) if (f.pinos && f.pinos.length) { fazPresilhas(f); acorda(f.id); } cb.mudou && cb.mudou(); dom.style.cursor = ''; return; }
      if (gg.tipo === 'garra') { armaGarra(u.k); return; }
      if (gg.tipo === 'ponta') {
        const k = gg.u.k, mm = banc.porTipo(PD[k].tipo); pontas[k].livre = null; destaque.visible = false;
        if (gg.moveu) { banc.acao(mm.id, { [k]: gg.sobre || null }); if (gg.sobre) cb.toast && cb.toast(`${PD[k].nome} em ${gg.sobre.replace('.', ':')}.${dicaChave(k)}`); }
        else { armada = k; pend = null; marcaIni.visible = false; elastico.visible = false; cb.modo && cb.modo(`${PD[k].nome}: toque no borne que quer medir (Esc cancela)`, chP(PD[k]) in tipoP ? chP(PD[k]) : ''); }
        return;
      }
      if (gg.tipo === 'term') {
        elastico.visible = false; destaque.visible = false;
        if (gg.moveu) { if (gg.sobre && gg.sobre !== pend) ligar(pend, gg.sobre); cancela(); return; }
        if (armada && PD[armada]) { banc.acao(banc.porTipo(PD[armada].tipo).id, { [armada]: u.ref }); cb.toast && cb.toast(`${PD[armada].nome} em ${u.ref.replace('.', ':')}.${dicaChave(armada)}`); cancela(); return; }
        if (pend && pend !== u.ref) { ligar(pend, u.ref); cancela(); return; }
        if (pend === u.ref) { cancela(); return; }
        pend = u.ref; anelEm(marcaIni, pend); sel = null; marcaSel(); cb.modo && cb.modo(`Fio saindo de ${pend.replace('.', ':')}: toque no borne de destino (Esc cancela)`); return;
      }
      if (cancelado) return;
      if (gg.tipo === 'ctl' && !gg.moveu) { if (!APERTA.test(u.tipo)) acionar(u, false, ev); return; }
      if (gg.tipo === 'fio' && !gg.moveu && armada && GD[armada]) { tocou(u.id, gg.h.point); poeGarra(armada, u.id); return; }
      if (gg.tipo === 'fio' && !gg.moveu) { if (gg.botao === 2) { banc.removerFio(u.id); sel = null; sincFios(); } else { tocou(u.id, gg.h.point); sel = { fio: u.id }; marcaSel(); } return; }
      if (gg.tipo === 'corpo' && !gg.moveu) { const cc = banc.comp(u.id); if (cc && TIPOS[cc.tipo].maq) { banc.sel.motor = cc.id; if (!motorM.on) { sel = { comp: u.id }; marcaSel(); } else if (u.peca) motorSet({ sel: motorM.sel === u.peca ? null : u.peca }); return; } sel = { comp: u.id }; marcaSel(); return; }
      if ((gg.tipo === 'orbita' || gg.tipo === 'pan') && !gg.moveu) { if (gg.botao === 2 && u && u.kind === 'pino') { soltaPresilha(u); return; } if (gg.botao === 2 && u && u.kind === 'corpo') { cb.info && cb.info(u.id, true); return; } if (gg.botao === 2 && u && u.kind === 'fio') { banc.removerFio(u.id); sel = null; sincFios(); return; } if (pend || armada) cancela(); if (sel) { sel = null; marcaSel(); } }
    }
    dom.addEventListener('pointerup', (e) => solta(e, false)); dom.addEventListener('pointercancel', (e) => solta(e, true)); dom.addEventListener('lostpointercapture', (e) => { if (pts.has(e.pointerId)) solta(e, true); });
    let presAuto = false;
    /** prende o fio com uma presilha no último ponto em que ele foi puxado ou tocado */
    function prende(id) { const v = fiosV[id], f = banc.fios.find((x) => x.id === id); if (!v || !f) return false; const N = v.corda.n, a = v.ult || { k: Math.round(N / 2), p: v.corda.nos[Math.round(N / 2)].clone(), em: true }; if (a.em === false) return false; const k = Math.max(2, Math.min(N - 3, a.k)); f.pinos = (f.pinos || []).filter((pn) => Math.abs(Math.round(pn.t * (N - 1)) - k) > 1).concat([{ t: k / (N - 1), x: +a.p.x.toFixed(4), y: +a.p.y.toFixed(4), z: +a.p.z.toFixed(4), pr: 1 }]).sort((x, y) => x.t - y.t); fazPresilhas(f); acorda(id, 200); cb.mudou && cb.mudou(); return true; }
    function soltaTudo(id) { const f = banc.fios.find((x) => x.id === id); if (!f) return; f.pinos = []; fazPresilhas(f); acorda(id, 200); cb.mudou && cb.mudou(); }
    /** guarda onde o fio foi tocado: serve para a presilha e para o alicate */
    function tocou(id, p) { const v = fiosV[id]; if (!v || !p) return; let dm = 1e9, k = 0; v.corda.nos.forEach((q, n) => { const d = q.distanceToSquared(p); if (d < dm) { dm = d; k = n; } }); v.ult = { k, p: p.clone(), em: true }; }
    const tNoFio = (id) => { const v = fiosV[id], u = v && v.ult; return u ? Math.max(0.14, Math.min(0.86, (u.k + 1) / (v.corda.n + 1))) : 0.62; };
    function armaGarra(k) { armada = k; pend = null; marcaIni.visible = false; elastico.visible = false; cb.modo && cb.modo(`${GD[k].nome}: toque no fio que ela vai abraçar (Esc cancela)`); }
    function poeGarra(k, fio) { const mm = banc.porTipo(GD[k].tipo); banc.acao(mm.id, k === 'fio' ? { fio, ft: tNoFio(fio) } : { [k]: fio }); if (k === 'fio' && ![6, 7, 8].includes(mm.st.pos)) { cancela(); cb.toast && cb.toast('Alicate no fio. Gire a chave para 60/600 A.'); return; } cancela(); const f = banc.fios.find((x) => x.id === fio); cb.toast && cb.toast(`${GD[k].nome} no fio ${f.a.replace('.', ':')} → ${f.b.replace('.', ':')}`); }
    function soltaPresilha(u) { const f = banc.fios.find((x) => x.id === u.fio); if (!f || !f.pinos) return; f.pinos.splice(u.i, 1); fazPresilhas(f); acorda(f.id, 200); cb.mudou && cb.mudou(); }
    /** botão de ajuste perto do ponteiro: os dials são pequenos, então vale chegar perto */
    function pegaDial(ev, h) { const u = h && h.object.userData; if (!u || u.kind !== 'corpo') return h; const c = banc.comp(u.id), v = c && vistas[c.id]; if (!v || !SIM.DIAIS[c.tipo]) return h; const r = dom.getBoundingClientRect(), q = new V3(), alc = ev.pointerType === 'touch' ? 24 : 13; let m = null, md = alc; v.gr.traverse((o) => { const w = o.userData; if (w.kind !== 'ctl' || !/^(aj|trim|pot|gerknob|carga|osck)$/.test(w.tipo) || !SIM.dial(c, w)) return; o.getWorldPosition(q); const dc = q.distanceTo(cam.position); if (dc > 1.5) return; q.project(cam); const d = Math.hypot(r.left + (q.x + 1) / 2 * r.width - ev.clientX, r.top + (1 - q.y) / 2 * r.height - ev.clientY); if (d < md) { md = d; m = o; } }); return m ? { object: m, point: h.point, distance: h.distance } : h; }
    // ---- chegar perto de um aparelho (duplo clique) e voltar para onde a câmera estava
    let camAntes = null;
    function aproxima(id) { const c = banc.comp(id), v = c && vistas[id]; if (!v) return false; const b = new T.Box3().setFromObject(v.ap ? v.ap.gr : v.gr), s = b.getSize(new V3()), p = b.getCenter(new V3()); if (!camAntes) camAntes = { alvo: camD.alvo.clone(), r: camD.r, az: camD.az, el: camD.el }; ultVista = ''; camD.alvo.copy(p); const f = 2 * Math.tan(cam.fov * Math.PI / 360); camD.r = Math.max(0.26, Math.min(2.2, Math.max(s.y / f, s.x / f / cam.aspect) * 1.75 + s.z * 0.6)); const mesa = TIPOS[c.tipo].plano === 'mesa'; camD.az = mesa ? 0.2 : 0.1; camD.el = mesa ? 0.7 : 0.08; return true; }
    function afasta() { if (!camAntes) return vista('geral'); camD.alvo.copy(camAntes.alvo); camD.r = camAntes.r; camD.az = camAntes.az; camD.el = camAntes.el; camAntes = null; }
    dom.addEventListener('dblclick', (ev) => { if (vr) return; const h0 = pega(ev), u0 = h0 && h0.object.userData; if (u0 && u0.kind === 'corpo' && !motorM.on) { aproxima(u0.id); sel = { comp: u0.id }; marcaSel(); return; } const hp = pega(ev, (u) => u.kind === 'pino'); if (hp) return soltaPresilha(hp.object.userData); const h = pega(ev, (u) => u.kind === 'fio'); if (h) { banc.removerFio(h.object.userData.id); sel = null; sincFios(); } });
    dom.addEventListener('wheel', (ev) => { ultVista = '';
      if (vr) return;
      ev.preventDefault(); const h = pegaDial(ev, pega(ev)), u = h && h.object.userData;
      if (u && u.kind === 'ctl' && !/^(mm|al)knob$|^nivel$/.test(u.tipo) && girar.pode(u)) return girar.roda(u, ev);
      if (u && u.kind === 'ctl' && /^(mm|al)knob$/.test(u.tipo)) { const c = banc.comp(u.id), q = ev.deltaY > 0 ? 1 : -1; return u.tipo === 'mmknob' ? SIM.giraMulti(banc, Math.max(0, Math.min(9, SIM.mmPos(c.st.modo) + q))) : SIM.giraAlic(banc, Math.max(0, Math.min(8, c.st.pos + q))); }
      camD.r = Math.max(0.3, Math.min(6, camD.r * (ev.deltaY > 0 ? 1.12 : 0.89)));
    }, { passive: false });
    const tecladoH = (ev) => { if (vr) return; if (/INPUT|SELECT|TEXTAREA/.test((ev.target.tagName || ''))) return; if (ev.key === 'Escape') cancela(); else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) { removerSel(); ev.preventDefault(); } if (ev.key === 'Escape' && sel) { sel = null; marcaSel(); } };
    g.addEventListener('keydown', tecladoH);

    let esp = null;
    // guia da aula: anéis pulsando nos bornes que o próximo fio liga
    let guia = []; const anGuia = [0, 1, 2, 3].map(() => { const m = new T.Mesh(new T.TorusGeometry(0.0145, 0.0028, 8, 28), new T.MeshBasicMaterial({ color: 0xffb000, depthTest: false, transparent: true })); m.renderOrder = 12; m.visible = false; scene.add(m); return m; }), linGuia = new T.Line(new T.BufferGeometry().setFromPoints([new V3(), new V3()]), new T.LineDashedMaterial({ color: 0xffb000, dashSize: 0.02, gapSize: 0.012, depthTest: false, transparent: true })); linGuia.renderOrder = 11; linGuia.visible = false; linGuia.frustumCulled = false; scene.add(linGuia);
    function desenhaGuia() { const k = 1 + 0.22 * Math.sin(perfNow() / 160); anGuia.forEach((m, n) => { const r = guia[n]; if (!r || !termos[r]) { m.visible = false; return; } anelEm(m, r); m.scale.setScalar(k); }); const a = guia[0] && posT(guia[0]), b = guia[1] && posT(guia[1]); linGuia.visible = !!(a && b); if (a && b) { linGuia.geometry.setFromPoints([a.p.clone().addScaledVector(a.n, 0.03), b.p.clone().addScaledVector(b.n, 0.03)]); linGuia.computeLineDistances(); } }
    let parado = false, rvF = null, fxT = 0, fxM = 16, fxN = 0; const fxE = {}, fxP = new V3();
    /** efeitos: luz dos sinaleiros na placa, faísca só quando faz sentido (curto no disjuntor, contatora que abre sob carga), clarão e fumaça quando a proteção desarma */
    function efeitos(dt) { const L = [], r = banc.porTipo('rede'), viva = !!(r && r.st.ligada && !r.st.desarmada), I = banc.iLinha || 0;
      for (const c of banc.comps) { const v = vistas[c.id]; if (!v) continue; const s = c.st, a = fxE[c.id] || (fxE[c.id] = {}), o = v.ap ? v.ap.gr : v.gr, em = (f, cor) => { o.getWorldPosition(fxP); fxP.z += 0.07; cine.faisca(fxP, f, cor); };
        if ((s.brilho || 0) > 0.12 && /^(sinal|lamp|botl|inc)$/.test(c.tipo)) L.push({ o, cor: c.tipo === 'inc' ? 0xffc27a : CORES[c.cor] || 0xffffff, i: Math.min(1.3, s.brilho) * (c.tipo === 'inc' ? 1.5 : 0.42) });
        if (/^(cont|disj|dmotor)/.test(c.tipo)) { if (c.tipo[0] !== 'c') { if (s.disp && c.mag && a.p === false) em(0.45); a.p = !!s.disp; } else { if (a.f && !s.fechado && a.I > 0.4) em(Math.min(0.14, 0.05 + a.I / 60)); a.f = !!s.fechado; a.I = I; } }        // o arco do disjuntor fica preso na câmara: só escapa num curto. Contatora: só um risco ao abrir com o motor puxando corrente
        if (c.tipo === 'rede') { if (s.desarmada && a.d === false) em(1, [5, 6, 10]); a.d = !!s.desarmada; }
        if (c.tipo === 'inc') { if (s.queimada && a.q === false) em(0.5, [9, 7, 4]); a.q = !!s.queimada; }
        if (s.q && s.q.join) { const k = s.q.join(''); if (a.k !== undefined && k !== a.k && /1/.test(k)) em(0.6, [9, 6, 2]); a.k = k; } }
      cine.luzes(L); cine.anda(Math.min(0.05, dt || 0.016)); }
    /** espelho do óculos: pose = { p: [x, y, z], q: [x, y, z, w], fov } desenha esta tela da cabeça de quem está de óculos; null devolve a câmera de antes */
    function espelho(pose) { if (!pose) { if (esp) { esp = null; const w = el.clientWidth || 800, h = el.clientHeight || 600; cam.fov = w / h < 1 ? 58 : 42; cam.updateProjectionMatrix(); Object.assign(camS, { r: camD.r, az: camD.az, el: camD.el }); camS.alvo.copy(camD.alvo); } return; } const novo = !esp; esp = { p: new V3().fromArray(pose.p), q: new T.Quaternion().fromArray(pose.q).normalize(), fov: Math.min(80, pose.fov || 70) }; if (novo) { cam.position.copy(esp.p); cam.quaternion.copy(esp.q); } }
    function atualiza(dt) {                                       // tudo que se mexe na cena, menos a câmera e o desenho
      passoAM(dt);
      motorQuadro(dt);
      for (const c of banc.comps) { const v = vistas[c.id]; if (v && v.upd) v.upd(c.st, c); }
      if (sel && sel.comp && vistas[sel.comp]) { caixaSel.setFromObject(vistas[sel.comp].gr); caixaSel.visible = true; } else caixaSel.visible = false;
      atualizaPontas(); atualizaGarras(dt); animaFios(); desenhaGuia(); sala.anda(Math.min(dt || 0, 0.1)); if (cine) efeitos(dt);
    }
    function desenha(dt) {
      if (esp) { const k = Math.min(1, 14 * dt); cam.position.lerp(esp.p, k); cam.quaternion.slerp(esp.q, k); if (Math.abs(cam.fov - esp.fov) > 0.5) { cam.fov = esp.fov; cam.updateProjectionMatrix(); } }   // as poses chegam a 15 por segundo e o desenho é a 60: a câmera persegue a cabeça com suavidade
      else aplicaCam(Math.min(1, dt * 7));
      if (camAntes && camD.r > 1.25) camAntes = null; { const fr = !!camAntes; for (const k in fiosV) { const v = fiosV[k]; if (!!v.fraco !== fr) fioFraco(v, fr); } }
      sala.olha(cam.position); if (cine && cine.on) { cine.render(); const t = perfNow(), d = fxT ? t - fxT : 16; fxT = t; fxM += (Math.min(250, d) - fxM) * 0.03; if (++fxN > 150 && fxM > 55 && prefCine !== '1') { cine.on = false; if (cb.toast) cb.toast('Este computador ficou lento com a imagem de cinema: voltei para a imagem padrão. Dá para religar em Mais.'); } } else renderer.render(scene, cam);
    }

    reconstruir(); vista('geral'); camS.alvo.copy(camD.alvo); camS.r = camD.r; camS.az = camD.az; camS.el = camD.el;
    return {
      reconstruir, sincFios, espelho, reposiciona() { for (const c of banc.comps) posiciona(c); for (const id in fiosV) acorda(id, 200); }, vista, removerSel, cancela, prende, soltaTudo, tNoFio, set presAuto(v) { presAuto = !!v; }, renderer, dom, corDoFio, adicionar, removerComp, seleciona, miniatura, tamanhoPainel,
      set corFio(v) { corFio = v; }, get corFio() { return corFio; }, get selecao() { return sel; },
      motor: { abrir: motorAbrir, fechar: motorFechar, set: motorSet, estado: () => Object.assign({}, motorM) },
      automonta, conclui: () => concluiAM(false), para: () => { if (AM) concluiAM(true); }, get montando() { return AM; },
      quadro(dt) { if (parado) return; atualiza(dt); if (rvF) rvF(dt); else if (!vr) desenha(dt); },
      // ---- realidade virtual na própria página (rv.js): quem desenha e quem escolhe é ela
      set rv(f) { rvF = f; if (!f) ultVista = ''; }, cam, pos: (r) => { const t = posT(r); return t && t.p.clone(); }, olha: (p) => sala.olha(p), alvo(e) { const h = pegaDial(e, pega(e)); return h && h.object.userData; }, DICA, get armada() { return armada; }, get pendente() { return !!(pend || armada); },
      // ---- realidade virtual
      atualiza,
      acionar, girar, APERTA, aproxima, afasta, get perto() { return !!camAntes; }, armaGarra, armaPonta, tipoPonta: (t) => tipoP[t], poeTipo, GD, PD, destaca(refs) { guia = refs || []; }, get guia() { return guia; }, novaPonta, ehJac, tipoP, chP, sondaI: (q) => sondaI(CORCH[q], q, CTL[q]), dicaChave, ligar, emUso: (t, s, k) => (t === 'alic' ? SIM.alicPontas(s) || /^ap[vc]$/.test(k || '') : !!(s.f1 || s.f2 || s.f3) || /^f[123]$/.test(k || '')),
      /** monta outro exemplar de um instrumento (para o painel elétrico), fora da lista de cliques da bancada */
      novoInstr(c) { const n = alvos.length, v = FAB[c.tipo](c), meus = alvos.slice(n); alvos.length = n; v.alvos = meus; return v; }, P3, AP,
      /** solta da lista de cliques um aparelho criado fora da bancada (ver de perto) */
      telaInstr(t) { const c = banc.porTipo(t), v = vistas[c.id], q = new V3(0, (v.meio || 0) + 0.04, 0.05); return this.telaV(v.inc.localToWorld(q)); }, leva(tipo, id) { const ok = SIM.levaInstr(banc, tipo, id); if (ok) { const c = banc.porTipo(tipo); if (id && c.st.mot) banc.acao(c.id, { mot: null }); posiciona(c); cb.mudou && cb.mudou(); } return ok; }, larga(gr) { const D = new Set(); gr.traverse((o) => { D.add(o); if (o.geometry && !o.geometry.userData.solta) o.geometry.dispose(); }); alvos = alvos.filter((a) => !D.has(a)); },
      vistaDe: (id) => vistas[id] || null, noFio: (id) => fiosV[id],
      tres: { THREE: T, cena: scene, renderer }, cine, cinema(v) { if (!cine) return false; if (v !== undefined) { cine.on = !!v; fxN = 0; fxM = 16; try { localStorage.setItem('lab/cinema', v ? '1' : '0'); } catch (e) { /* sem armazenamento */ } } return cine.on; },
      camPose: () => ({ p: cam.position.toArray(), q: cam.quaternion.toArray(), fov: cam.fov }),
      pronto: () => true,
      /** só para teste e foto: pausa o desenho normal e avança n quadros de ms milissegundos */
      parar(on) { parado = !!on; },
      desenhar(n = 1, ms = 16) { for (let i = 0; i < n; i++) { atualiza(ms / 1000); if (!vr) desenha(ms / 1000); } },
      /** posição na tela de um ponto do mundo (para rótulos HTML) */
      /** posição de um borne ou do meio de um fio na janela (usado pelos testes automáticos) */
      telaRef(ref) { const t = posT(ref); if (!t) return null; const v = t.p.clone().addScaledVector(t.n, 0.012).project(cam), r = dom.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
      telaFio(id, t = 0.5) { const f = fiosV[id]; if (!f || !f.corda.curva) return null; const v = f.corda.curva.getPoint(t).project(cam), r = dom.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
      telaCtl(id, tipo) { let v = null; scene.traverse((m) => { const u = m.userData; if (!v && u && u.kind === 'ctl' && u.id === id && u.tipo === tipo) v = m.getWorldPosition(new V3()); }); return v && this.telaV(v); }, telaV(p) { const v = p.clone().project(cam), r = dom.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
      tela(x, y, z) { const v = new V3(x, y, z).project(cam), r = dom.getBoundingClientRect(); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, visivel: v.z < 1 }; },
      fim() { ro.disconnect(); g.removeEventListener('keydown', tecladoH); renderer.dispose(); },
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
