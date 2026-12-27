// Planta piloto de controle PID — OS INSTRUMENTOS EM 3D, com a cara de cada equipamento real e o visor ao vivo.
// Escala: 1 unidade = 1 metro. Cada função devolve um grupo com a origem na conexão ao processo. O que é medida de catálogo e o que foi
// proporcionado pela foto do catálogo está em docs/fontes.md (seção "3D").
//   smarLD301 · smarTT301 · smarFY301 · vegason61 · tr66 · promag10 · vegaswing61 · si5000 · kp81 · epack
export function criarInstrumentos3D(THREE, I, K) {
  const { m, malha, cx, cil, emXe, emZe, em, visor } = K;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const S = (o) => new THREE.MeshStandardMaterial(o), F = (o) => new THREE.MeshPhysicalMaterial(o);
  const mt = {
    azulEH: F({ color: 0x3f8fc9, metalness: 0.25, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 }), cinzaEH: F({ color: 0xb9c2c9, metalness: 0.55, roughness: 0.38, clearcoat: 0.3 }),
    antracite: S({ color: 0x2c3136, metalness: 0.15, roughness: 0.55 }), amarelo: F({ color: 0xf5c400, metalness: 0.05, roughness: 0.42, clearcoat: 0.4 }), pvdf: S({ color: 0xe9e6dc, metalness: 0, roughness: 0.55 }),
    laranja: S({ color: 0xf08a00, metalness: 0.05, roughness: 0.5 }), kp: S({ color: 0xd8d6cf, metalness: 0.1, roughness: 0.55 }), grafite: S({ color: 0x3a3d42, metalness: 0.3, roughness: 0.5 }), verdeBorne: S({ color: 0x2f9e4f, metalness: 0.05, roughness: 0.5 }),
    conduite: S({ color: 0x25282b, metalness: 0.2, roughness: 0.65 }), ima: S({ color: 0xc0261c, metalness: 0.1, roughness: 0.45 }), vidro: m.vidro, inox: m.inox, preto: m.preto, azul: m.azulSmar,
  };
  const led = (r, cor = 0x202020) => malha(new THREE.SphereGeometry(r, 12, 8), S({ color: cor, emissive: 0x000000, emissiveIntensity: 1.8, roughness: 0.35 }), false);
  const acende = (l, cor) => { const c = { verde: 0x2dff6e, vermelho: 0xff2f22, laranja: 0xff9a1f, apagado: 0x000000 }[cor] ?? 0; l.material.emissive.setHex(c); l.material.color.setHex(c ? c : 0x2a2a2a); };
  const prensa = (mat = mt.inox) => { const g = new THREE.Group(); g.add(em(cil(0.0105, 0.012, mat, 6), 0, 0.006, 0), em(cil(0.0085, 0.01, mat, 12), 0, 0.017, 0), em(cil(0.005, 0.012, mt.conduite, 10), 0, 0.027, 0)); return g; };   // prensa-cabo M20
  const anelY = (r, t, mat, y) => { const o = malha(new THREE.TorusGeometry(r, t, 8, 36), mat); o.rotation.x = Math.PI / 2; o.position.y = y; return o; };

  /** Texto de cristal líquido: número grande e linha de baixo. ler(R) → { num, alfa, apagado } */
  const telaLcd = (ler, fundo = '#aebba4', tinta = '#131a15') => (g, W, H, R) => {
    const d = R ? ler(R) : null, a = d && !d.apagado ? String(d.num ?? '') : '', b = d && !d.apagado ? String(d.alfa ?? '') : '', s = a + '|' + b + '|' + (d && d.apagado ? 1 : 0);
    g.fillStyle = d && d.apagado ? '#5d6860' : fundo; g.fillRect(0, 0, W, H); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.5)}px Consolas, monospace`; g.fillText(a, W / 2, H * 0.36); g.font = `700 ${Math.round(H * 0.22)}px Arial`; g.fillText(b, W / 2, H * 0.82); return s; };

  // ================================================================ Smar: carcaça de dois compartimentos (eixo em Z, visor para +Z)
  function carcacaSmar(ler) {
    const g = new THREE.Group(), o = { g };
    g.add(emZe(cil(0.041, 0.062, mt.azul, 40)));
    for (const s of [-1, 1]) {                                          // tampas roscadas com recartilhado
      const t = I.torno([[0, 0], [0.0445, 0], [0.046, 0.003], [0.046, 0.022], [0.042, 0.03], [0.036, 0.033], [0, 0.033]], mt.azul, 40); t.rotation.x = s * Math.PI / 2; t.position.z = s * 0.031; g.add(t);
      for (const dz of [0.008, 0.014, 0.02]) { const r = malha(new THREE.TorusGeometry(0.0462, 0.0012, 6, 40), mt.azul); r.position.z = s * (0.031 + dz); g.add(r); } }
    g.add(em(emZe(cil(0.033, 0.003, mt.preto, 32)), 0, 0, 0.0635), em(emZe(cil(0.031, 0.002, mt.vidro, 32)), 0, 0, 0.0658));
    const tela = visor(0.048, 0.027, telaLcd(ler), 220); tela.position.z = 0.0652; g.add(tela);
    g.add(em(cil(0.017, 0.034, mt.azul, 24), 0, -0.052, 0), em(cil(0.021, 0.008, mt.inox, 6), 0, -0.072, 0));                                    // pescoço e contraporca
    for (const sx of [-1, 1]) { const b = emXe(cil(0.0135, 0.018, mt.azul, 20)); b.position.set(sx * 0.047, 0.004, -0.006); g.add(b); }       // bossas das entradas ½" NPT
    const bujao = emXe(cil(0.0095, 0.008, mt.inox, 6)); bujao.position.set(-0.058, 0.004, -0.006); g.add(bujao);
    const pc = prensa(); pc.rotation.z = -Math.PI / 2; pc.position.set(0.056, 0.004, -0.006); g.add(pc); o.cabo = V(0.092, 0.004, -0.006);
    // placa de identificação em cima, com os dois furos do ajuste local (Z e S)
    const pl = I.placa(['smar', 'Z      S'], 0.05, 0.02, '#dfe3e6'); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.0418, 0); g.add(pl);
    for (const sx of [-1, 1]) g.add(em(cil(0.0032, 0.002, mt.preto, 10), sx * 0.013, 0.0422, 0.004));
    const ch = new THREE.Group(); ch.add(em(cil(0.0045, 0.05, mt.ima, 12), 0, 0.03, 0), em(cil(0.003, 0.012, mt.inox, 10), 0, 0, 0)); ch.visible = false; g.add(ch); o.chave = ch;   // a chave magnética (ferramenta)
    o.porChave = (qual) => { ch.visible = !!qual; if (qual) ch.position.set(qual === 'Z' ? -0.013 : 0.013, 0.047, 0.004); };
    return o;
  }
  /** LD301: carcaça + sensor capacitivo com flanges de processo. tipo 'M' (manométrico, em tomada com válvula de bloqueio) ou 'L' (nível, flange lateral). */
  function smarLD301(tipo, ler) {
    const g = new THREE.Group(), c = carcacaSmar(ler);
    if (tipo === 'M') {
      g.add(em(cil(0.0065, 0.05, mt.inox, 12), 0, 0.025, 0));                                                    // niple da tomada
      g.add(em(cx(0.03, 0.034, 0.03, mt.inox), 0, 0.066, 0), em(emZe(cil(0.004, 0.05, mt.inox, 8)), 0, 0.066, 0.03), em(cx(0.036, 0.006, 0.006, mt.preto), 0, 0.066, 0.056));   // válvula de bloqueio com punho em T
      g.add(em(cil(0.0065, 0.03, mt.inox, 12), 0, 0.098, 0));
      const y = 0.145; g.add(em(emXe(cil(0.03, 0.03, mt.inox, 28)), 0, y, 0));                                   // célula
      for (const sx of [-1, 1]) { g.add(em(cx(0.016, 0.064, 0.05, mt.inox), sx * 0.023, y, 0)); for (const [dy, dz] of [[0.024, 0.017], [0.024, -0.017], [-0.024, 0.017], [-0.024, -0.017]]) g.add(em(emXe(cil(0.004, 0.008, m.base, 6)), sx * 0.033, y + dy, dz)); }
      g.add(em(emXe(cil(0.0035, 0.012, mt.inox, 6)), 0.036, y + 0.014, 0));                                      // dreno/respiro
      c.g.position.set(0, y + 0.107, 0); g.add(c.g); c.cabo.add(c.g.position);
    } else {
      g.add(em(emXe(cil(0.012, 0.075, mt.inox, 16)), -0.07, 0, 0));                                               // bocal do tanque
      for (const x of [-0.034, -0.02]) { g.add(em(emXe(cil(0.045, 0.012, mt.inox, 32)), x, 0, 0)); }
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; g.add(em(emXe(cil(0.0045, 0.036, m.base, 6)), -0.027, Math.cos(a) * 0.034, Math.sin(a) * 0.034)); }
      g.add(em(emXe(cil(0.028, 0.034, mt.inox, 28)), 0.003, 0, 0), em(cx(0.014, 0.058, 0.05, mt.inox), 0.027, 0, 0), em(emXe(cil(0.0035, 0.012, mt.inox, 6)), 0.04, 0.016, 0));
      c.g.position.set(0.003, 0.1, 0); g.add(c.g); c.cabo.add(c.g.position);
    }
    return { g, porChave: c.porChave, cabo: c.cabo };
  }
  /** TT301 num suporte de tubo de 2", ligado por conduíte à cabeça do Pt100 (origem: ponto de fixação do suporte). */
  function smarTT301(ler, alt = 0.34) {
    const g = new THREE.Group(), c = carcacaSmar(ler);
    g.add(em(cil(0.03, alt, m.estrutura, 20), 0, alt / 2, 0), em(cx(0.11, 0.008, 0.11, m.estrutura), 0, 0.004, 0), em(cil(0.031, 0.004, mt.preto, 20), 0, alt + 0.002, 0));                             // tubo de 2" e sapata
    const ys = alt - 0.05; g.add(em(cx(0.07, 0.07, 0.006, mt.inox), 0, ys, 0.033), em(cx(0.03, 0.03, 0.03, mt.inox), 0, ys, 0.05));                                // suporte em L e grampo U
    for (const dy of [-0.022, 0.022]) g.add(em(malha(new THREE.TorusGeometry(0.032, 0.003, 6, 20, Math.PI), mt.inox), 0, ys + dy, 0).rotateX(Math.PI / 2).rotateZ(Math.PI));
    c.g.position.set(0, ys + 0.082, 0.075); g.add(c.g); c.cabo.add(c.g.position);
    return { g, porChave: c.porChave, cabo: c.cabo };
  }
  /** FY301: posicionador com visor, dois manômetros (suprimento e saída) e o ímã do sensor de posição preso à haste. Origem: centro da caixa. */
  function smarFY301(ler) {
    const g = new THREE.Group();
    g.add(cx(0.085, 0.105, 0.06, mt.azul), em(emZe(cil(0.039, 0.022, mt.azul, 36)), 0, 0.012, 0.039));
    for (const dz of [0.036, 0.042, 0.048]) { const r = malha(new THREE.TorusGeometry(0.0395, 0.0012, 6, 36), mt.azul); r.position.set(0, 0.012, dz); g.add(r); }
    g.add(em(emZe(cil(0.03, 0.003, mt.preto, 30)), 0, 0.012, 0.0505), em(emZe(cil(0.028, 0.002, mt.vidro, 30)), 0, 0.012, 0.0528));
    const tela = visor(0.044, 0.025, telaLcd(ler), 200); tela.position.set(0, 0.012, 0.0522); g.add(tela);
    const mano = [0, 1].map((i) => { const q = I.manometro(0.017, false, { fim: i ? 2.5 : 7, un: 'bar' }); q.g.position.set(-0.058, 0.03 - i * 0.045, 0.012); q.g.rotation.y = -Math.PI / 2; g.add(q.g, em(emXe(cil(0.004, 0.016, I.M.latao, 8)), -0.05, 0.03 - i * 0.045, 0.012)); return q; });
    const pl = I.placa(['smar FY301', 'FY-01'], 0.06, 0.02, '#dfe3e6'); pl.position.set(0, -0.04, 0.0305); g.add(pl);
    for (const sx of [-1, 1]) g.add(em(cil(0.0032, 0.002, mt.preto, 10), sx * 0.012, 0.0535, 0.006));
    const ch = new THREE.Group(); ch.add(em(cil(0.0045, 0.05, mt.ima, 12), 0, 0.03, 0)); ch.visible = false; g.add(ch);
    const pc = prensa(); pc.rotation.x = Math.PI; pc.position.set(0.02, -0.0525, -0.005); g.add(pc);
    return { g, mano, porChave: (q) => { ch.visible = !!q; if (q) ch.position.set(q === 'Z' ? -0.012 : 0.012, 0.055, 0.006); }, cabo: V(0.02, -0.088, -0.005), ar: V(-0.0425, -0.03, -0.01), saida: V(-0.0425, 0.02, -0.02) };
  }

  // ================================================================ VEGASON 61: as mesmas cotas e cores do simulador "Sensor ultrassônico VEGA" (desenho dimensional, mm → m)
  // Origem: face de cima da tampa do tanque, onde assenta o sextavado. A face do transdutor fica 88 mm abaixo (dentro do tanque).
  function vegason61(ler) {
    const g = new THREE.Group(), sen = new THREE.Group(); sen.position.y = -0.088; g.add(sen);
    const corpo = S({ color: 0x2a2e33, roughness: 0.48 }), carc = S({ color: 0xe4e7e9, roughness: 0.38 }), tampa = S({ color: 0x17324d, roughness: 0.34 }), c = (r1, r2, h, mat, y, seg = 44) => { const o = malha(new THREE.CylinderGeometry(r1, r2, h, seg), mat); o.position.y = y; return o; };
    sen.add(c(0.0195, 0.0195, 0.066, corpo, 0.033, 40), c(0.0172, 0.0172, 0.0012, S({ color: 0x59636c, roughness: 0.4 }), -0.0004, 40));                        // transdutor Ø39 × 66 e a face emissora
    sen.add(c(0.0232, 0.0232, 0.022, corpo, 0.077, 40)); for (let i = 0; i < 8; i++) sen.add(anelY(0.0234, 0.0011, corpo, 0.0675 + i * 0.0027));               // rosca G 1½
    sen.add(c(0.03464, 0.03464, 0.02, corpo, 0.098, 6), c(0.037, 0.037, 0.042, corpo, 0.129, 48), c(0.03, 0.037, 0.005, corpo, 0.1525, 48));                      // sextavado de 60 mm e corpo Ø74
    sen.add(c(0.024, 0.024, 0.014, carc, 0.162, 40), c(0.0385, 0.026, 0.016, carc, 0.177, 48), c(0.0385, 0.0385, 0.05, carc, 0.21, 48));                          // carcaça plástica Ø77
    sen.add(c(0.0405, 0.0405, 0.041, tampa, 0.2555, 48)); for (let i = 0; i < 18; i++) { const an = i / 18 * Math.PI * 2, r = malha(new THREE.BoxGeometry(0.004, 0.03, 0.007), tampa, false); r.position.set(0.0415 * Math.cos(an), 0.258, 0.0415 * Math.sin(an)); r.rotation.y = -an; sen.add(r); }   // tampa com as estrias
    // módulo de visualização e configuração sob a janela da tampa: visor e as quatro teclas
    const tela = visor(0.068, 0.068, (q, W, H, R) => { const d = R ? ler(R) : null, a = d ? d.num : '', b = d ? d.alfa : '', s2 = a + b + (d ? Math.round(d.barra * 50) : '');
      q.clearRect(0, 0, W, H); q.fillStyle = '#1b2a3a'; q.beginPath(); q.arc(W / 2, H / 2, W / 2, 0, 7); q.fill(); q.fillStyle = '#d9dde0'; q.beginPath(); q.arc(W / 2, H / 2, W * 0.46, 0, 7); q.fill();
      q.fillStyle = '#b9c6b2'; q.fillRect(W * 0.2, H * 0.2, W * 0.6, H * 0.36); q.strokeStyle = '#59636c'; q.lineWidth = 3; q.strokeRect(W * 0.2, H * 0.2, W * 0.6, H * 0.36);
      q.fillStyle = '#141c18'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.13}px Consolas, monospace`; q.fillText(a, W / 2, H * 0.345); q.font = `700 ${H * 0.05}px Arial`; q.fillText(b, W / 2, H * 0.245);
      q.strokeStyle = '#141c18'; q.lineWidth = 2; q.strokeRect(W * 0.26, H * 0.46, W * 0.48, H * 0.05); q.fillRect(W * 0.26, H * 0.46, W * 0.48 * Math.max(0, Math.min(1, d ? d.barra : 0)), H * 0.05);
      ['ESC', '+', '->', 'OK'].forEach((t, i) => { const x = W * (0.26 + i * 0.16); q.fillStyle = '#f2f4f1'; q.beginPath(); q.roundRect(x - W * 0.065, H * 0.66, W * 0.13, H * 0.09, H * 0.04); q.fill(); q.fillStyle = '#141c18'; q.font = `700 ${H * 0.05}px Arial`; q.fillText(t, x, H * 0.708); });
      q.fillStyle = '#5a6670'; q.font = `700 ${H * 0.05}px Arial`; q.fillText('VEGA', W / 2, H * 0.86); return s2; }, 320);
    tela.material.transparent = true; tela.rotation.x = -Math.PI / 2; tela.position.y = 0.2764; sen.add(tela);
    sen.add(em(cx(0.024, 0.032, 0.058, carc), 0.046, 0.21, 0));                                                                                                  // saída dos dois prensa-cabos M20
    for (const z of [-0.0145, 0.0145]) { sen.add(em(emXe(cil(0.0135, 0.008, mt.preto, 6)), 0.062, 0.21, z), em(emXe(cil(0.0105, z > 0 ? 0.02 : 0.008, mt.preto, 20)), z > 0 ? 0.076 : 0.07, 0.21, z)); }
    const pl = I.placa(['VEGASON 61', 'LT-01 · 4…20 mA/HART'], 0.05, 0.018, '#f2f2ee'); pl.position.set(0, 0.208, 0.0388); sen.add(pl);
    g.add(em(cil(0.034, 0.012, mt.inox, 40), 0, -0.006 + 0.004, 0));                                                                                             // luva roscada G 1½ soldada na tampa
    return { g, cabo: V(0.086, 0.122, 0.0145) };
  }

  // ================================================================ Omnigrad S TR66 com iTEMP TMT182 no cabeçote (origem: geratriz de cima do tubo; poço para dentro)
  function tr66() {
    const g = new THREE.Group();
    g.add(em(cil(0.0135, 0.016, mt.inox, 20), 0, 0.006, 0), em(cil(0.0155, 0.014, mt.inox, 6), 0, 0.021, 0));                                   // luva soldada e sextavado do poço de barra
    g.add(em(cil(0.0085, 0.036, mt.inox, 16), 0, 0.046, 0), em(cil(0.013, 0.012, mt.inox, 6), 0, 0.07, 0), em(cil(0.0075, 0.03, mt.inox, 16), 0, 0.091, 0));   // pescoço: niple, união e niple
    const corpo = I.torno([[0.011, 0], [0.03, 0.006], [0.038, 0.016], [0.04, 0.04], [0.04, 0.05], [0, 0.05]], mt.cinzaEH, 32); corpo.position.y = 0.106; g.add(corpo);   // cabeçote de alumínio
    const tampa = I.torno([[0.042, 0], [0.042, 0.016], [0.036, 0.026], [0.02, 0.03], [0, 0.031]], mt.azulEH, 32); tampa.position.y = 0.156; g.add(tampa);
    for (const dy of [0.004, 0.009]) g.add(anelY(0.0424, 0.001, mt.azulEH, 0.156 + dy));
    const pc = prensa(); pc.rotation.z = -Math.PI / 2; pc.position.set(0.038, 0.134, 0); g.add(pc);
    const pl = I.placa(['TR66 · Pt100', 'TT-01 · TMT182'], 0.045, 0.016, '#e9ecee'); pl.position.set(0, 0.134, 0.0408); g.add(pl);
    g.add(em(emZe(cil(0.0025, 0.004, mt.inox, 8)), -0.03, 0.12, 0.022));                                                                           // corrente da plaqueta
    return { g, cabo: V(0.074, 0.134, 0) };
  }

  // ================================================================ Proline Promag 10, DN25 flangeado, versão compacta (origem: eixo do tubo; fluxo em +X; visor para +Z)
  function promag10(ler) {
    const g = new THREE.Group();
    g.add(emXe(cil(0.0167 * 1.05, 0.2, mt.inox, 24)));
    for (const s of [-1, 1]) { const fl = I.flange(25, I.M.inox, { solto: true }); fl.rotation.z = s * Math.PI / 2; fl.position.x = s * 0.09; g.add(fl); }
    g.add(emXe(I.torno([[0.03, -0.062], [0.05, -0.054], [0.056, -0.04], [0.056, 0.04], [0.05, 0.054], [0.03, 0.062]], mt.azulEH, 40)));              // carcaça das bobinas
    g.add(em(cil(0.02, 0.05, mt.azulEH, 24), 0, 0.078, 0), em(cx(0.05, 0.012, 0.05, mt.azulEH), 0, 0.106, 0));                                     // pescoço
    const cab = new THREE.Group(); cab.position.set(0, 0.165, 0); g.add(cab);                                                                       // transmissor: invólucro redondo
    cab.add(emZe(cil(0.056, 0.085, mt.cinzaEH, 44)));
    for (const s of [-1, 1]) { const t = I.torno([[0, 0], [0.0585, 0], [0.0585, 0.014], [0.052, 0.022], [0, 0.022]], s > 0 ? mt.azulEH : mt.cinzaEH, 44); t.rotation.x = s * Math.PI / 2; t.position.z = s * 0.0425; cab.add(t); }
    cab.add(em(emZe(cil(0.043, 0.002, mt.preto, 36)), 0, 0, 0.0652), em(emZe(cil(0.041, 0.0015, mt.vidro, 36)), 0, 0, 0.0672));
    const tela = visor(0.058, 0.036, (q, W, H, R) => { const d = R ? ler(R) : null, a = d ? d.num : '', b = d ? d.alfa : '', c = d ? d.linha2 : '', s = a + b + c; q.fillStyle = '#e9eef0'; q.fillRect(0, 0, W, H); q.fillStyle = '#10161a'; q.textBaseline = 'middle'; q.textAlign = 'left'; q.font = `600 ${H * 0.15}px Arial`; q.fillText('FIT-01', W * 0.05, H * 0.13); q.textAlign = 'right'; q.fillText(d && d.ok === false ? '⚠' : '✓', W * 0.95, H * 0.13); q.font = `700 ${H * 0.4}px Consolas, monospace`; q.fillText(a, W * 0.95, H * 0.47); q.font = `600 ${H * 0.16}px Arial`; q.fillText(b, W * 0.95, H * 0.74); q.textAlign = 'left'; q.fillText(c, W * 0.05, H * 0.9); return s; }, 256);
    tela.position.set(0, 0.004, 0.0668); cab.add(tela);
    for (let i = 0; i < 3; i++) cab.add(em(emZe(cil(0.0035, 0.001, mt.antracite, 12)), -0.014 + i * 0.014, -0.026, 0.0665));                    // três teclas ópticas
    for (const sx of [-0.022, 0.022]) { const pc = prensa(mt.antracite); pc.rotation.x = Math.PI; pc.position.set(sx, -0.054, -0.01); cab.add(pc); }
    const seta = I.placa(['Promag 10 · DN25  →'], 0.095, 0.02, '#f2f4f5'); seta.position.set(0, 0, 0.0565); g.add(seta);
    g.add(em(cx(0.012, 0.004, 0.02, I.M.cobre), 0.062, -0.03, 0.02));                                                                                // borne de equalização de potencial
    return { g, cabo: V(0.022, 0.165 - 0.09, -0.01) };
  }

  // ================================================================ VEGASWING 61 (origem: parede do tanque; garfo para +Z, invólucro para −Z)
  function vegaswing61(tag) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) g.add(em(cx(0.003, 0.013, 0.04, mt.inox), sx * 0.0058, 0, 0.046));                                                 // garfo vibratório de 40 mm
    g.add(em(emZe(cil(0.0105, 0.012, mt.inox, 20)), 0, 0, 0.02), em(emZe(cil(0.0165, 0.03, mt.inox, 24)), 0, 0, 0.0));                           // membrana e rosca G ¾
    g.add(em(emZe(cil(0.0185, 0.014, mt.inox, 6)), 0, 0, -0.02), em(emZe(cil(0.014, 0.02, mt.inox, 20)), 0, 0, -0.036));
    const inv = new THREE.Group(); inv.position.set(0, 0.012, -0.078); g.add(inv);
    inv.add(cil(0.034, 0.056, mt.antracite, 32), anelY(0.0345, 0.0025, mt.amarelo, 0.027));
    const tp = I.torno([[0.036, 0], [0.036, 0.01], [0.032, 0.017], [0, 0.018]], mt.antracite, 32); tp.position.y = 0.029; inv.add(tp);
    inv.add(em(cil(0.012, 0.002, mt.vidro, 16), 0, 0.0475, 0)); const lamp = led(0.007); lamp.position.set(0, 0.046, 0); lamp.scale.y = 0.5; inv.add(lamp);   // lâmpada de controle sob a tampa
    const pc = prensa(mt.antracite); pc.rotation.x = -Math.PI / 2; pc.position.set(0, -0.006, -0.034); inv.add(pc);
    const pl = I.placa(['VEGASWING 61', tag], 0.045, 0.016, '#f2e9b8'); pl.rotation.y = Math.PI / 2; pl.position.set(0.0345, 0, 0); inv.add(pl);
    return { g, lamp, cabo: V(0, 0.006, -0.148), acende: (cor) => acende(lamp, cor) };
  }

  // ================================================================ ifm SI5000 (origem: eixo do tubo; haste para baixo dentro de um tê; cabeça para cima)
  function si5000() {
    const g = new THREE.Group();
    g.add(em(cil(0.021, 0.03, mt.inox, 24), 0, 0.012, 0), em(cil(0.017, 0.012, mt.inox, 6), 0, 0.033, 0));                                       // tê com adaptador e porca
    g.add(em(cil(0.0135, 0.03, mt.inox, 24), 0, 0.054, 0), em(cil(0.0135, 0.008, mt.inox, 6), 0, 0.073, 0));                                     // corpo roscado M18 × 1,5 e sextavado 27
    g.add(em(cil(0.0165, 0.05, mt.inox, 28), 0, 0.102, 0), em(cil(0.0165, 0.004, mt.laranja, 28), 0, 0.129, 0));                                 // cabeça de inox e a face com os LEDs
    const leds = []; for (let i = 0; i < 10; i++) { const l = led(0.0014); l.position.set(-0.0108 + i * 0.0024, 0.1312, -0.004); g.add(l); leds.push(l); }
    for (const sx of [-1, 1]) g.add(em(cil(0.0026, 0.0015, mt.antracite, 10), sx * 0.006, 0.1315, 0.006));                                       // dois botões de ajuste
    g.add(em(emXe(cil(0.007, 0.018, mt.inox, 14)), 0.024, 0.1, 0), em(emXe(cil(0.0075, 0.03, mt.antracite, 12)), 0.047, 0.1, 0));                // conector M12 e a tomada do cabo
    const pl = I.placa(['ifm SI5000', 'FSL-01'], 0.03, 0.014, '#f3b54a'); pl.position.set(0, 0.1, 0.017); g.add(pl);
    return { g, leds, cabo: V(0.062, 0.1, 0), pinta: (barra) => { for (let i = 0; i < 10; i++) acende(leds[i], barra && barra[i] ? barra[i][0] : 'apagado'); } };
  }

  // ================================================================ Danfoss KP 81 (origem: centro da caixa; frente para +Z). O capilar e o bulbo são desenhados por quem monta.
  function kp81(ler) {
    const g = new THREE.Group();
    g.add(cx(0.061, 0.084, 0.044, mt.kp), em(cx(0.063, 0.086, 0.004, m.base), 0, 0, -0.023));                                                    // tampa e base
    g.add(em(cx(0.03, 0.05, 0.002, mt.vidro), -0.008, 0.004, 0.0225));
    const tela = visor(0.028, 0.048, (q, W, H, R) => { const d = R ? ler(R) : null, aj = d ? d.ajuste : 85, s = aj + '|' + (d && d.atuado ? 1 : 0); q.fillStyle = '#f1efe6'; q.fillRect(0, 0, W, H); q.fillStyle = '#111'; q.textBaseline = 'middle'; q.textAlign = 'left'; q.font = `700 ${H * 0.085}px Arial`;
      for (let t = 80; t <= 150; t += 10) { const y = H * (0.92 - (t - 80) / 70 * 0.84); q.fillRect(W * 0.08, y - 1, W * 0.22, 2); q.fillText(String(t), W * 0.36, y); } q.fillStyle = d && d.atuado ? '#d2271c' : '#1a7a3c'; const ya = H * (0.92 - (aj - 80) / 70 * 0.84); q.fillRect(W * 0.04, ya - 3, W * 0.92, 6); q.fillStyle = '#111'; q.font = `700 ${H * 0.07}px Arial`; q.fillText('°C', W * 0.72, H * 0.07); return s; }, 120);
    tela.position.set(-0.008, 0.004, 0.0222); g.add(tela);
    g.add(em(cil(0.009, 0.012, mt.preto, 16), -0.012, 0.048, 0.004), em(cil(0.004, 0.008, mt.inox, 8), 0.016, 0.046, 0.004));                    // botão da escala e fuso
    const rearme = em(emZe(cil(0.006, 0.006, S({ color: 0x1d8a3e, roughness: 0.5 }), 14)), 0.018, -0.02, 0.025); g.add(rearme);                   // botão de rearme
    const flag = em(led(0.0035), 0.018, 0.012, 0.0225); g.add(flag);
    const pl = I.placa(['Danfoss KP 81', 'TSHH-01'], 0.026, 0.012, '#e7e3d7'); pl.position.set(0.016, -0.004, 0.0222); g.add(pl);
    const pc = prensa(mt.antracite); pc.rotation.x = Math.PI; pc.position.set(0.015, -0.042, 0); g.add(pc);
    return { g, cabo: V(0.015, -0.078, 0), capilar: V(-0.015, -0.042, 0), pinta: (at) => acende(flag, at ? 'vermelho' : 'apagado') };
  }

  // ================================================================ Eurotherm EPack de 32 A (origem: fundo, encostado na placa de montagem; frente para +Z)
  function epack(ler) {
    const g = new THREE.Group();
    g.add(cx(0.051, 0.16, 0.09, mt.grafite, 0, 0, 0.045), em(cx(0.051, 0.05, 0.004, mt.laranja), 0, 0.045, 0.0915));
    const tela = visor(0.03, 0.024, (q, W, H, R) => { const d = R ? ler(R) : null, a = d ? d.num : '', b = d ? d.alfa : '', s = a + b; q.fillStyle = '#0b1220'; q.fillRect(0, 0, W, H); q.fillStyle = '#ffb347'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${H * 0.46}px Consolas, monospace`; q.fillText(a, W / 2, H * 0.4); q.fillStyle = '#cfe0ff'; q.font = `600 ${H * 0.18}px Arial`; q.fillText(b, W / 2, H * 0.82); return s; }, 160);
    tela.position.set(0, 0.048, 0.0938); g.add(tela);
    for (let i = 0; i < 4; i++) g.add(em(cx(0.008, 0.006, 0.002, mt.antracite), -0.0165 + i * 0.011, 0.024, 0.0925));
    for (const sy of [-1, 1]) g.add(em(cx(0.04, 0.012, 0.02, mt.verdeBorne), 0, sy * 0.086, 0.06));                                              // conectores de encaixe
    for (let i = 0; i < 6; i++) g.add(em(cx(0.004, 0.11, 0.05, m.aleta), -0.02 + i * 0.008, -0.02, 0.03));                                       // dissipador
    const l = em(led(0.003), 0.017, 0.072, 0.092); g.add(l);
    const pl = I.placa(['Eurotherm EPack', 'TY-01 · 32 A'], 0.045, 0.018, '#e9ecee'); pl.position.set(0, -0.03, 0.0908); g.add(pl);
    return { g, pinta: (on) => acende(l, on ? 'laranja' : 'apagado') };
  }

  // ================================================================ WEG CFW500 mecânica A (75 × 189 × 150 mm), com o desenho da Bancada CFW500:
  // carcaça cinza-azulada, aba de fixação, grade de ventilação, HMI com moldura azul-marinho, LCD verde-amarelado e as nove teclas.
  // Origem: fundo, no centro da altura, encostado na placa de montagem; frente para +Z. ler(R) → o display da HMI (hmi.display()).
  function cfw500(ler) {
    const g = new THREE.Group(), C = { corpo: '#c9d3e5', cl: '#dfe6f1', esc: '#aab6cc', mar: '#1d2b5c', tecla: '#cfd4dc', tinta: '#4f596b' }, lado = S({ color: 0xb4bfd3, roughness: 0.55 }), topo = S({ color: 0xc9d3e5, roughness: 0.55 });
    const fixa = (des) => { let ok = false; return (q, W, H) => { if (ok) return 'x'; ok = true; des(q, W, H); return 'x'; }; };
    g.add(em(cx(0.066, 0.189, 0.008, S({ color: 0xc4cee0, roughness: 0.6 })), 0, 0, 0.004), em(cx(0.075, 0.165, 0.142, lado), 0, 0, 0.079), em(cx(0.0752, 0.001, 0.142, topo), 0, 0.083, 0.079));
    for (const px of [-0.022, 0.022]) g.add(em(emZe(cil(0.003, 0.002, mt.inox, 12)), px, 0.0885, 0.009)); for (const px of [-0.0135, -0.0045, 0.0045, 0.0135]) g.add(em(emZe(cil(0.0022, 0.002, mt.inox, 10)), px, -0.089, 0.009));   // parafusos das abas
    for (let i = 0; i < 9; i++) g.add(em(cx(0.0765, 0.0022, 0.09, S({ color: 0x8f9bb1, roughness: 0.6 })), 0, 0.066 - i * 0.0052, 0.07));                          // frestas laterais
    const ZF = 0.1502;
    const frente = visor(0.075, 0.165, fixa((x, W, H) => { const k = W / 75; x.save(); x.scale(k, k); x.translate(37.5, 82.5); const rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
      const gd = x.createLinearGradient(-37.5, 0, 37.5, 0); gd.addColorStop(0, C.esc); gd.addColorStop(0.05, C.corpo); gd.addColorStop(0.95, C.corpo); gd.addColorStop(1, C.esc); x.fillStyle = gd; x.fillRect(-37.5, -82.5, 75, 165);
      for (let i = 0; i < 13; i++) { x.fillStyle = '#4b5568'; x.fillRect(-34 + i * 5.3, -80, 4, 6.5); x.fillStyle = '#2c3443'; x.fillRect(-34 + i * 5.3, -80, 4, 1.6); }                                       // grade de ventilação
      x.fillStyle = '#e7ecf4'; rr(-34.3, -69.2, 68.6, 92, 5); x.fillStyle = C.mar; rr(-33.5, -68.5, 67, 90.5, 4.5);                                                                                          // moldura da HMI
      // teclado (60 × 37 mm, logo abaixo do LCD): fundo claro em forma de escudo e as nove teclas nas posições do produto
      x.save(); x.translate(-30, -23); x.fillStyle = C.tecla; x.beginPath(); x.moveTo(0, 2); x.quadraticCurveTo(0, 0, 2, 0); x.lineTo(58, 0); x.quadraticCurveTo(60, 0, 60, 2); x.lineTo(60, 22.5); x.bezierCurveTo(60, 34.5, 44, 37, 30, 37); x.bezierCurveTo(16, 37, 0, 34.5, 0, 22.5); x.closePath(); x.fill();
      const tx = (t, px, py, tam, cor = '#fff') => { x.fillStyle = cor; x.font = `800 ${tam}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px, py); };
      for (const [px, a, b] of [[10.5, 'BACK', 'ESC'], [49.5, 'MENU', 'ENTER']]) { x.fillStyle = '#b9c0ca'; rr(px - 8.1, 2.2, 16.2, 10, 1.5); tx(a, px, 5.5, 3.1, '#eef0f3'); tx(b, px, 9.3, 3.1, '#eef0f3'); }
      x.fillStyle = '#e4e7ec'; x.beginPath(); x.arc(30, 11.3, 10.2, 0, 7); x.fill(); x.fillStyle = '#c5cad3'; x.beginPath(); x.arc(30, 11.3, 8.6, 0, 7); x.fill(); x.fillStyle = '#f4f5f7'; x.beginPath(); x.moveTo(30, 5.1); x.lineTo(33.2, 8.7); x.lineTo(26.8, 8.7); x.closePath(); x.fill(); x.beginPath(); x.moveTo(30, 17.5); x.lineTo(33.2, 13.9); x.lineTo(26.8, 13.9); x.closePath(); x.fill();
      const red = (px, py, r, cor) => { x.fillStyle = '#eef0f4'; x.beginPath(); x.arc(px, py, r + 0.9, 0, 7); x.fill(); x.fillStyle = cor; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
      red(7.5, 20, 4.5, C.mar); x.strokeStyle = '#fff'; x.lineWidth = 0.9; x.beginPath(); x.arc(7.5, 20, 2.3, -0.9, 3.9); x.stroke(); red(18.9, 27.8, 4.5, C.mar); tx('LOC', 18.9, 26.5, 2.6); tx('REM', 18.9, 29.5, 2.6); red(30.3, 30.4, 4.5, C.mar); tx('JOG', 30.3, 30.6, 3);
      red(41.25, 27.9, 4.95, '#d62a2c'); x.strokeStyle = '#fff'; x.lineWidth = 1; x.beginPath(); x.arc(41.25, 27.9, 2.7, 0, 7); x.stroke(); red(52, 19.75, 4.95, '#23a548'); x.fillStyle = '#fff'; x.fillRect(51.45, 16.95, 1.1, 5.6); x.restore();
      x.strokeStyle = '#b8c3d6'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-37.5, 27.5); x.quadraticCurveTo(0, 23.5, 37.5, 27.5); x.stroke();                                                               // tampa frontal
      x.strokeStyle = C.tinta; x.strokeRect(-30.5, 33.2, 14.5, 7); tx('WEG', -23.2, 36.9, 5.6, C.tinta); x.textAlign = 'left'; x.font = '400 9px Arial'; x.fillStyle = C.tinta; x.fillText('CFW500', -12.5, 37.3); x.font = '400 2.3px Arial'; x.fillText('V E C T O R   I N V E R T E R', 0.5, 43.6);
      x.strokeStyle = '#6c7686'; x.lineWidth = 0.75; x.beginPath(); x.moveTo(-24.5, 52.5); x.lineTo(-18.6, 63); x.lineTo(-30.4, 63); x.closePath(); x.stroke(); x.fillStyle = C.tinta;
      ['Remova a tampa frontal somente 10 min', 'após desenergizar o equipamento.', 'Leia o manual de instruções.'].forEach((l, i) => { x.font = '400 2.1px Arial'; x.fillText(l, -15, 53.4 + i * 2.8); }); x.font = '700 2.1px Arial'; x.fillText('ATENÇÃO · WARNING · ATENCIÓN', -15, 62.4); x.restore(); }), 600);
    frente.material.toneMapped = true; frente.position.z = ZF; g.add(frente);
    // LCD de 60 × 37 mm, no arranjo do produto: estados e menu em cima, número principal grande, unidade e barra
    const lcd = visor(0.06, 0.037, (x, W, H, R) => { const d = R ? ler(R) : null, on = d && d.ligado, pr = on ? (d.boot ? '8888' : String(d.principal ?? '')) : '', se = on ? `${d.secundario ?? ''}` : '', un = on ? d.unidade || '' : '', st = on ? ['loc', 'rem', 'run', 'conf', 'sub'].filter((k) => d[k]).join(' ').toUpperCase() : '', s2 = [pr, se, un, st, on ? Math.round(d.barra || 0) : -1, on && d.piscar ? Math.floor(performance.now() / 400) % 2 : 0].join('|');
      x.fillStyle = !d || !on ? '#8f9673' : '#d6e24a'; x.fillRect(0, 0, W, H); if (!on) return s2; x.fillStyle = '#1d2410'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `700 ${H * 0.13}px Arial`; x.fillText(st, W * 0.04, H * 0.11); x.fillText(d.menu || '', W * 0.04, H * 0.26);
      x.textAlign = 'right'; x.font = `700 ${H * 0.2}px Consolas, monospace`; x.fillText(se, W * 0.96, H * 0.16); if (!(d.piscar && Math.floor(performance.now() / 400) % 2)) { x.font = `700 ${H * 0.46}px Consolas, monospace`; x.fillText(pr, W * 0.8, H * 0.58); } x.font = `700 ${H * 0.15}px Arial`; x.fillText(un, W * 0.97, H * 0.66);
      x.strokeStyle = '#1d2410'; x.lineWidth = 2; x.strokeRect(W * 0.04, H * 0.86, W * 0.92, H * 0.08); x.fillRect(W * 0.04, H * 0.86, W * 0.92 * Math.max(0, Math.min(100, d.barra || 0)) / 100, H * 0.08); return s2; }, 324);
    lcd.position.set(0, 0.0455, ZF + 0.0008); g.add(lcd);
    for (const [mx, my, r, cor] of [[41.25, 27.9, 0.00495, 0xd62a2c], [52, 19.75, 0.00495, 0x23a548], [7.5, 20, 0.0045, 0x1d2b5c], [18.9, 27.8, 0.0045, 0x1d2b5c], [30.3, 30.4, 0.0045, 0x1d2b5c]]) g.add(em(emZe(cil(r * 0.92, 0.002, S({ color: cor, roughness: 0.4 }), 24)), (mx - 30) / 1000, 0.023 - my / 1000, ZF + 0.001));   // relevo das teclas redondas
    g.add(em(cx(0.06, 0.02, 0.03, mt.verdeBorne), 0, -0.092, 0.11), em(cx(0.03, 0.018, 0.03, mt.antracite), 0.016, 0.092, 0.1));                                 // bornes de potência (embaixo) e conector da rede (em cima)
    return { g };
  }

  /** Conduíte flexível (ou tubo de ar) passando pelos pontos dados. */
  const conduite = (pts, r = 0.0055, mat = mt.conduite, seg = 28) => { const o = malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25), seg, r, 7), mat); return o; };
  return { smarLD301, smarTT301, smarFY301, vegason61, tr66, promag10, vegaswing61, si5000, kp81, epack, cfw500, conduite, prensa, mt, acende, led };
}
