// Planta piloto de controle PID — OS INSTRUMENTOS EM 3D, com a cara de cada equipamento real e o visor ao vivo.
// Escala: 1 unidade = 1 metro. Cada função devolve um grupo com a origem na conexão ao processo. O que é medida de catálogo e o que foi
// proporcionado pela foto do catálogo está em docs/fontes.md (seção "3D").
//   smarLD301 · smarTT301 · smarFY301 · vegason61 · tr66 · promag10 · vegaswing61 · si5000 · kp81 · epack
import { MAPA } from './lcd7.js';   // tabela dos 7 segmentos do visor do CFW500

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

  // ================================================================ WEG CFW500 mecânica A (75 × 189 × 150 mm), com a frente do simulador "Inversor CFW500":
  // carcaça cinza-azulada, aba de fixação com os furos de fechadura e a trava, grade de ventilação, HMI de moldura azul-marinho,
  // LCD amarelo-esverdeado de 7 segmentos (os apagados aparecem de leve) e as nove teclas nas posições do produto.
  // Origem: fundo, no centro da altura, encostado na placa de montagem; frente para +Z. ler(R) → o display da HMI (hmi.display()).
  const GRUPOS_HMI = ['PARAM', 'READ', 'MODIF', 'BASIC', 'MOTOR', 'I/O', 'NET', 'HMI', 'SPLC', 'STARTUP'], TINTA = '#1b1d10';
  function seg7(x, txt, n, o, k, ox, oy, sinal) {                                                 // os mesmos polígonos do lcd7.js, desenhados no canvas
    txt = String(txt ?? ''); let neg = false; if (sinal && txt.startsWith('-') && txt.length > 1) { neg = true; txt = txt.slice(1); }
    const cel = []; for (const ch of txt) { if ((ch === '.' || ch === ',') && cel.length) cel[cel.length - 1].dp = true; else cel.push({ ch, dp: false }); }
    const vis = cel.slice(-n), off = n - vis.length, { w, h, t, passo, x0, y0 } = o, pol = (pts, on) => { x.fillStyle = on ? TINTA : 'rgba(27,29,16,.05)'; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); };
    const hor = (y) => [[t / 2 + 1, y], [t + 1, y - t / 2], [w - t - 1, y - t / 2], [w - t / 2 - 1, y], [w - t - 1, y + t / 2], [t + 1, y + t / 2]], ver = (xx, y1, y2) => [[xx, y1 + t / 2 + 1], [xx + t / 2, y1 + t + 1], [xx + t / 2, y2 - t - 1], [xx, y2 - t / 2 - 1], [xx - t / 2, y2 - t - 1], [xx - t / 2, y1 + t + 1]];
    const S7 = { a: hor(t / 2), g: hor(h / 2), d: hor(h - t / 2), b: ver(w - t / 2, 0, h / 2), c: ver(w - t / 2, h / 2, h), e: ver(t / 2, h / 2, h), f: ver(t / 2, 0, h / 2) };
    x.save(); x.translate(ox, oy); x.scale(k, k);
    if (sinal) pol([[2, y0 + h / 2], [5, y0 + h / 2 - t / 2], [x0 - 6, y0 + h / 2 - t / 2], [x0 - 3, y0 + h / 2], [x0 - 6, y0 + h / 2 + t / 2], [5, y0 + h / 2 + t / 2]], neg);
    for (let i = 0; i < n; i++) { const it = i >= off ? vis[i - off] : { ch: ' ', dp: false }, on = MAPA[it.ch] ?? MAPA[String(it.ch).toUpperCase()] ?? ''; x.save(); x.transform(1, 0, Math.tan(-7 * Math.PI / 180), 1, x0 + i * passo, y0); for (const [q, pts] of Object.entries(S7)) pol(pts, on.includes(q)); x.fillStyle = it.dp ? TINTA : 'rgba(27,29,16,.05)'; x.beginPath(); x.arc(w + t * 0.35, h - t / 2, t * 0.55, 0, 7); x.fill(); x.restore(); }
    x.restore(); }
  function cfw500(ler) {
    const g = new THREE.Group(), C = { corpo: '#c9d3e5', cl: '#dfe6f1', esc: '#aab6cc', mar: '#1d2b5c', tecla: '#cfd4dc', tinta: '#4f596b' }, corpo = F({ color: 0xc9d3e5, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }), esc = S({ color: 0xaab6cc, roughness: 0.55 }), fenda = S({ color: 0x2c3443, roughness: 0.8 }), marinho = F({ color: 0x1d2b5c, roughness: 0.38, clearcoat: 0.4 });
    const fixa = (des) => { let ok = false; return (q, W, H) => { if (ok) return 'x'; ok = true; des(q, W, H); return 'x'; }; };
    // aba de fixação (atrás): dois furos de fechadura em cima, a trava central e quatro furos embaixo
    g.add(em(cx(0.066, 0.189, 0.006, S({ color: 0xc4cee0, roughness: 0.6 })), 0, 0, 0.003));
    for (const px of [-0.0235, 0.0235]) g.add(em(emZe(cil(0.0032, 0.0012, fenda, 14)), px, 0.0885, 0.0062), em(cx(0.0026, 0.005, 0.0012, fenda), px, 0.085, 0.0062));
    g.add(em(cx(0.018, 0.011, 0.004, S({ color: 0xd7deea, roughness: 0.5 })), 0, 0.0885, 0.008), em(cx(0.012, 0.0025, 0.0045, S({ color: 0xf6f7f9, roughness: 0.5 })), 0, 0.0905, 0.008));
    for (const px of [-0.0135, -0.0045, 0.0045, 0.0135]) g.add(em(emZe(cil(0.0021, 0.0012, fenda, 10)), px, -0.0895, 0.0062));
    // carcaça: 75 × 165 × 142, cantos da frente arredondados (dois perfis), frestas laterais e grade no topo
    g.add(em(cx(0.075, 0.165, 0.134, corpo), 0, 0, 0.073), em(cx(0.071, 0.165, 0.008, corpo), 0, 0, 0.1442));
    for (const sx of [-1, 1]) { const q = cil(0.004, 0.165, corpo, 12); q.position.set(sx * 0.0335, 0, 0.1442); g.add(q); for (let i = 0; i < 14; i++) g.add(em(cx(0.0008, 0.0026, 0.085, fenda), sx * 0.0376, 0.068 - i * 0.0056, 0.07)); }
    for (let i = 0; i < 13; i++) g.add(em(cx(0.004, 0.0008, 0.105, fenda), -0.0318 + i * 0.0053, 0.0828, 0.078));                                     // frestas do topo
    g.add(em(cil(0.022, 0.0012, fenda, 28), 0, -0.0828, 0.05), em(cil(0.007, 0.0016, esc, 16), 0, -0.083, 0.05)); for (let i = 0; i < 4; i++) { const b2 = cx(0.04, 0.0018, 0.003, esc, 0, -0.0832, 0.05); b2.rotation.y = i * Math.PI / 4; g.add(b2); }   // ventilador (embaixo)
    const ZF = 0.1484;
    const frente = visor(0.0715, 0.165, fixa((x, W, H) => { const k = W / 71.5; x.save(); x.scale(k, k); x.translate(35.75, 82.5); const rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
      const gd = x.createLinearGradient(-36, 0, 36, 0); gd.addColorStop(0, C.esc); gd.addColorStop(0.05, C.corpo); gd.addColorStop(0.95, C.corpo); gd.addColorStop(1, C.esc); x.fillStyle = gd; x.fillRect(-36, -82.5, 72, 165);
      x.fillStyle = C.cl; x.fillRect(-36, -82.5, 72, 1.2); for (let i = 0; i < 13; i++) { x.fillStyle = '#4b5568'; rr(-33 + i * 5.15, -79.5, 3.6, 6.5, 0.4); x.fillStyle = '#2c3443'; x.fillRect(-33 + i * 5.15, -79.5, 3.6, 1.7); }      // grade de ventilação
      x.strokeStyle = '#b8c3d6'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-36, 27.5); x.quadraticCurveTo(0, 22.8, 36, 27.5); x.stroke(); const g2 = x.createLinearGradient(0, 26, 0, 46); g2.addColorStop(0, C.cl); g2.addColorStop(1, C.corpo); x.fillStyle = g2; x.beginPath(); x.moveTo(-36, 28); x.quadraticCurveTo(0, 23.3, 36, 28); x.lineTo(36, 46); x.lineTo(-36, 46); x.closePath(); x.fill();   // tampa frontal
      x.strokeStyle = C.tinta; x.lineWidth = 0.75; x.strokeRect(-30.5, 33.2, 14.5, 7); x.fillStyle = C.tinta; x.font = '800 5.6px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WEG', -23.2, 36.9); x.textAlign = 'left'; x.font = '400 9px Arial'; x.fillText('C F W 5 0 0', -13, 37.3); x.font = '400 2.2px Arial'; x.fillText('V E C T O R   I N V E R T E R', 9.5, 43.4);
      x.strokeStyle = '#6c7686'; x.lineWidth = 0.75; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-24.5, 52.5); x.lineTo(-18.6, 63); x.lineTo(-30.4, 63); x.closePath(); x.stroke(); x.fillStyle = '#6c7686'; x.beginPath(); x.moveTo(-23.9, 55.6); x.lineTo(-26.2, 59.2); x.lineTo(-24.3, 59.2); x.lineTo(-25.2, 62); x.lineTo(-22.6, 58.2); x.lineTo(-24.5, 58.2); x.closePath(); x.fill();
      ['Remova a tampa frontal somente 10 min', 'após desenergizar o equipamento.', 'Leia o manual de instruções.'].forEach((l, i) => { x.font = '400 2.1px Arial'; x.fillText(l, -15, 53.4 + i * 2.8); }); x.font = '700 2.1px Arial'; x.fillText('ATENÇÃO · WARNING · ATENCIÓN', -15, 62.4);
      x.fillStyle = '#f3f5f2'; rr(-33, 70, 27, 9.5, 0.6); x.fillStyle = '#39424f'; x.font = '700 1.9px Arial'; ['CFW500A04P3T4NB20', 'LINE 380-480 V 3~ 50/60 Hz', 'OUT 0-LINE 4,3 A  1,5 kW'].forEach((l, i) => x.fillText(l, -32, 72.3 + i * 2.6)); x.restore(); }), 860);
    frente.position.z = ZF + 0.0003; g.add(frente);
    // HMI em relevo: moldura azul-marinho (67 × 90,5 mm), com o teclado em forma de escudo
    const yH = 0.0232; g.add(em(cx(0.067, 0.0905, 0.0028, marinho), 0, yH, ZF + 0.0014));
    const hmi = visor(0.067, 0.0905, fixa((x, W, H) => { const k = W / 67; x.save(); x.scale(k, k); const rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
      x.fillStyle = '#e7ecf4'; x.fillRect(0, 0, 67, 90.5); x.fillStyle = C.mar; rr(0.5, 0.5, 66, 89.5, 4.2); x.strokeStyle = '#2c3d76'; x.lineWidth = 0.5; x.beginPath(); x.roundRect(1, 1, 65, 88.5, 3.9); x.stroke();
      x.fillStyle = '#0f1838'; rr(2.6, 3.3, 61.8, 39, 2.2);                                                                                          // rebaixo do LCD
      x.translate(3.5, 46.5); const gk = x.createLinearGradient(0, 0, 0, 37); gk.addColorStop(0, '#e6e9ee'); gk.addColorStop(0.06, C.tecla); gk.addColorStop(1, '#bfc6d1'); x.fillStyle = gk;
      x.beginPath(); x.moveTo(0, 2); x.quadraticCurveTo(0, 0, 2, 0); x.lineTo(58, 0); x.quadraticCurveTo(60, 0, 60, 2); x.lineTo(60, 22.5); x.bezierCurveTo(60, 34.5, 44, 37, 30, 37); x.bezierCurveTo(16, 37, 0, 34.5, 0, 22.5); x.closePath(); x.fill();
      const tx = (t, px, py, tam, cor = '#fff', peso = 800) => { x.fillStyle = cor; x.font = `${peso} ${tam}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px, py); };
      for (const [px, a, b, ar] of [[10.5, 'BACK', 'ESC', [4.5, 1.6, 1.6, 6]], [49.5, 'MENU', 'ENTER', [1.6, 4.5, 6, 1.6]]]) { x.fillStyle = '#959daa'; x.beginPath(); x.roundRect(px - 8.1, 2.9, 16.2, 10, ar); x.fill(); const gb = x.createLinearGradient(0, 2.2, 0, 12.2); gb.addColorStop(0, '#c6ccd4'); gb.addColorStop(1, '#b0b7c2'); x.fillStyle = gb; x.beginPath(); x.roundRect(px - 8.1, 2.2, 16.2, 10, ar); x.fill(); tx(a, px, 5.6, 3, '#eef0f3'); tx(b, px, 9.4, 3, '#eef0f3'); }
      x.fillStyle = '#959daa'; x.beginPath(); x.arc(30, 12, 10.2, 0, 7); x.fill(); x.fillStyle = '#e4e7ec'; x.beginPath(); x.arc(30, 11.3, 10.2, 0, 7); x.fill(); x.fillStyle = '#c5cad3'; x.beginPath(); x.arc(30, 11.3, 8.6, 0, 7); x.fill(); x.fillStyle = '#e4e7ec'; x.fillRect(22, 10.6, 16, 1.4);
      x.fillStyle = '#f4f5f7'; x.beginPath(); x.moveTo(30, 4.6); x.lineTo(33, 8.2); x.lineTo(27, 8.2); x.closePath(); x.fill(); x.beginPath(); x.moveTo(30, 18); x.lineTo(33, 14.4); x.lineTo(27, 14.4); x.closePath(); x.fill();
      const red = (px, py, r, c1, c2) => { x.fillStyle = '#9aa2ae'; x.beginPath(); x.arc(px, py + 0.8, r + 0.9, 0, 7); x.fill(); x.fillStyle = '#eef0f4'; x.beginPath(); x.arc(px, py, r + 0.9, 0, 7); x.fill(); const gr = x.createRadialGradient(px - r * 0.2, py - r * 0.3, 0.2, px, py, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
      red(7.5, 20, 4.5, '#2a3a74', C.mar); x.strokeStyle = '#fff'; x.lineWidth = 0.85; x.beginPath(); x.arc(7.5, 20, 2.2, -0.6, 4.2); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(9.9, 17.3); x.lineTo(10.2, 19.9); x.lineTo(7.9, 18.9); x.closePath(); x.fill();
      red(18.9, 27.8, 4.5, '#2a3a74', C.mar); tx('LOC', 18.9, 26.5, 2.5); tx('REM', 18.9, 29.4, 2.5); red(30.3, 30.4, 4.5, '#2a3a74', C.mar); tx('JOG', 30.3, 30.6, 2.9);
      red(41.25, 27.9, 4.95, '#ee3b3b', '#c71f24'); x.strokeStyle = '#fff'; x.lineWidth = 1; x.beginPath(); x.arc(41.25, 27.9, 2.7, 0, 7); x.stroke(); red(52, 19.75, 4.95, '#34c25a', '#1d9a40'); x.fillStyle = '#fff'; x.fillRect(51.45, 16.95, 1.1, 5.6); x.restore(); }), 800);
    hmi.position.set(0, yH, ZF + 0.00295); g.add(hmi);
    // LCD de 60 × 37 mm, no arranjo do produto: grupo do menu, estados, secundário e principal em 7 segmentos, unidade, barra de 10 blocos e a escala
    const lcd = visor(0.06, 0.037, (x, W, H, R) => { const d = R ? ler(R) : null, on = !!(d && d.ligado), fr = on && d.piscar && Date.now() > (lcd.userData.ate || 0) ? Math.floor(performance.now() / 450) % 2 : 0;
      if (on && d.principal !== lcd.userData.pr) { lcd.userData.pr = d.principal; lcd.userData.ate = Date.now() + 1500; }
      const s2 = on ? [d.boot, d.backlight, d.principal, d.secundario, d.unidade, Math.round((d.barra || 0) * 10), d.loc, d.rem, d.run, d.conf, d.sub, d.giro, d.giroAtivo, d.menu, fr].join('|') : 'off';
      x.fillStyle = !on ? '#8f9673' : d.backlight === false ? '#b7bf6c' : '#d6e24a'; x.fillRect(0, 0, W, H); x.strokeStyle = !on ? '#747b5c' : '#a9b83a'; x.lineWidth = W * 0.012; x.strokeRect(0, 0, W, H); if (!on) return s2;
      x.fillStyle = TINTA; x.textBaseline = 'top'; x.textAlign = 'left'; x.font = `700 ${H * 0.105}px Arial`; let ym = H * 0.07; for (const gp of GRUPOS_HMI) if (d.menu === 'TODOS' || d.menu === gp) { if (d.menu !== 'TODOS') x.fillText(gp, W * 0.05, ym); ym += H * 0.11; }
      if (d.menu === 'TODOS') { x.font = `700 ${H * 0.07}px Arial`; GRUPOS_HMI.forEach((gp, i) => x.fillText(gp, W * 0.04, H * (0.04 + i * 0.072))); }
      const st = [['LOC', d.loc, 0, 0], ['CONF', d.conf, 1, 0], ['REM', d.rem, 0, 1], ['SUB', d.sub, 1, 1], [d.giro === 'AH' ? '↺' : '↻', d.run || d.giroAtivo, 0, 2], ['RUN', d.run, 1, 2]]; x.font = `700 ${H * 0.098}px Arial`;
      for (const [t, lig, c, r] of st) if (d.boot || lig) x.fillText(t, W * (0.28 + c * 0.085), H * (0.07 + r * 0.108));
      seg7(x, d.secundario, 5, { w: 20, h: 32, t: 4.2, passo: 28.5, x0: 5, y0: 3 }, 0.44 * W / 150, W * 0.52, H * 0.06, false);
      if (fr) x.globalAlpha = 0.45; seg7(x, d.boot ? '88888' : d.principal, 5, { w: 30, h: 54, t: 6.5, passo: 41, x0: 24, y0: 4 }, 0.7 * W / 230, W * 0.14, H * 0.33, true); x.globalAlpha = 1;
      x.fillStyle = TINTA; x.textAlign = 'right'; x.font = `700 ${H * 0.09}px Arial`; x.fillText(d.unidade || '', W * 0.965, H * 0.38);
      const nb = Math.round((d.barra || 0) * 10), bw = W * 0.86 / 10; for (let i = 0; i < nb; i++) x.fillRect(W * 0.07 + i * bw, H * 0.8, bw - W * 0.008, H * 0.05);
      x.font = `700 ${H * 0.07}px Arial`; x.textAlign = 'left'; x.fillText('0', W * 0.07, H * 0.885); x.textAlign = 'center'; x.fillText('50', W * 0.5, H * 0.885); x.textAlign = 'right'; x.fillText('100', W * 0.93, H * 0.885); return s2; }, 480);
    lcd.position.set(0, yH + 0.0225, ZF + 0.0031); g.add(lcd); g.add(em(cx(0.0604, 0.0374, 0.0006, F({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0 })), 0, yH + 0.0225, ZF + 0.0036));   // vidro do visor
    // relevo das teclas (o desenho vem do canvas; aqui só o volume)
    const kx = (mx) => (mx - 30) / 1000, ky = (my) => yH - 0.00125 - my / 1000 + 0.0, rel = (geo, mat, mx, my) => { const o = malha(geo, mat, false); o.rotation.x = Math.PI / 2; o.position.set(kx(mx), ky(my), ZF + 0.0033); o.material.transparent = true; o.material.opacity = 0; return o; };
    void rel;
    // bornes de potência (embaixo, com a tampa), conector do módulo plug-in de rede (em cima) e o aterramento
    g.add(em(cx(0.062, 0.016, 0.03, S({ color: 0xb9c3d6, roughness: 0.55 })), 0, -0.0905, 0.1), em(cx(0.03, 0.014, 0.03, mt.antracite), 0.016, 0.0895, 0.1), em(cx(0.012, 0.004, 0.012, I.M.cobre), -0.026, -0.0905, 0.03));
    for (let i = 0; i < 6; i++) g.add(em(emZe(cil(0.0028, 0.002, mt.inox, 8)), -0.025 + i * 0.01, -0.0905, 0.1155));
    return { g };
  }

  /** Conduíte flexível (ou tubo de ar) passando pelos pontos dados. */
  const conduite = (pts, r = 0.0055, mat = mt.conduite, seg = 28) => { const o = malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25), seg, r, 7), mat); return o; };
  return { smarLD301, smarTT301, smarFY301, vegason61, tr66, promag10, vegaswing61, si5000, kp81, epack, cfw500, conduite, prensa, mt, acende, led };
}
