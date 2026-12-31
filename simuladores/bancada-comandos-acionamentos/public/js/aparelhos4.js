/* Laboratório de Acionamentos - aparelhos em 3D, parte 4 (medida real, mm): CLP SIMATIC S7-1200 CPU 1214C (110 x 100 x 75), sensores SICK de 3 fios
 * (IME18, CM30 e WTB12), pressostato com manômetro, relé de estado sólido com dissipador, relé de interface com base, válvula solenoide 5/2 com
 * cilindro e botão iluminado de 22 mm. A marca aparece escrita em letra comum, não como logotipo. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, base = SIM.criaAparelhos;
  SIM.criaAparelhos = function (T, P3, H) {
    const A = base(T, P3, H), { txt, poe, ctl, ctlG, invis, CORES } = H, { M, junta, etiqueta, verniz, gBloco, gCaixa, gCil, gTorno, gPerfil } = P3, MM = 0.001, PI = Math.PI;
    const escr = (c, s, px, x, y, cor = '#2b2f33', peso = 700, al = 'center') => { c.textAlign = al; txt(c, s, px, x, y, cor, peso); c.textAlign = 'center'; }, tr = { transparent: true, depthWrite: false };
    const led = (cor, em) => new T.MeshStandardMaterial({ color: cor, emissive: em, emissiveIntensity: 0, roughness: 0.28 }), brilha = (m, v, k = 1.6) => { m.emissiveIntensity += (v * k - m.emissiveIntensity) * 0.6; };
    const ledEm = (gr, m, w, h, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w * MM, h * MM, 0.5 * MM), m); q.position.set(x * MM, y * MM, z * MM); gr.add(q); return q; };
    const vidro = (cor, op = 0.3) => new T.MeshPhysicalMaterial({ color: cor, transparent: true, opacity: op, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false });
    const cobre = verniz(0xb4622a, { metalness: 0.85, roughness: 0.32, clearcoat: 0.2 }), azulT = verniz(0x1c66c4, { roughness: 0.35, clearcoat: 0.5 }), cabo = verniz(0x17181a, { roughness: 0.55, clearcoat: 0.1 });
    /** cabo redondo que sai do aparelho: trechos retos unidos por esferas (pontos em mm) */
    const caboEm = (J, pts, r = 2.4, m = cabo) => { for (let i = 0; i < pts.length - 1; i++) { const a = new T.Vector3(...pts[i]), b = new T.Vector3(...pts[i + 1]), d = b.clone().sub(a), L = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.normalize()), e = new T.Euler().setFromQuaternion(q); J.poe(gCil(r, L, 12), m, a.x, a.y, a.z, e.x, e.y, e.z); J.poe(new T.SphereGeometry(r, 10, 8), m, b.x, b.y, b.z); } return J; };

    // ================================================================ SIMATIC S7-1200 CPU 1214C DC/DC/Rly: 110 x 100 x 75 mm, carcaça cinza-azulada, portas dos bornes em cima e embaixo
    const NI = 14, NQ = 10, COR_CPU = '#56636f', COR_PORTA = '#4e5b67', TINTA = '#e6ebee', JANELA = '#20262c';
    A.clp = (c) => {
      const CPU = verniz(0x56636f, { roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.5 }), PORTA = verniz(0x4e5b67, { roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.4 }), W = 110, J = junta();
      P3.trilhoDIN(J, W + 18);
      J.poe(gPerfil([[-50, 3], [-50, 56], [-44.5, 73.8], [-42.5, 75], [42.5, 75], [44.5, 73.8], [50, 56], [50, 3]], W, 0.6), CPU);
      for (const s of [-1, 1]) {
        J.bloco(W - 1.4, 22.6, 1.9, PORTA, 0, s * 31.2, 74.5, 1.3, 0.5); J.caixa(W - 1, 0.55, 0.9, M.fundo, 0, s * 19.6, 74.6);                 // porta dos bornes e a fresta
        J.caixa(14, 1.6, 1.2, PORTA, 0, s * 42.2, 75.6);                                                                                         // pega da porta
        for (let k = 0; k < 2; k++) for (let i = 0; i < 24; i++) J.caixa(2.3, 0.5, 8.5, M.fundo, -49.5 + i * 4.3, s * 50.05, 10 + k * 12);        // grade de ventilação
        J.caixa(12, 4, 6, M.grafite, s * 40, -51, 5); J.caixa(W - 6, 5.2, 15, M.preto, 0, s * 49.4, 49, s * 0.3);                                 // trava do trilho e o bloco de bornes removível, no ombro
        const n = s > 0 ? 23 : 12; for (let i = 0; i < n; i++) { const x = (s > 0 ? -47.3 : -47.3) + i * 4.3 + (s < 0 ? 22 : 0); J.caixa(2.9, 0.5, 3.2, M.fundo, x, s * 52.3, 52.5, s * 0.3); J.poe(gCil(1.35, 0.6, 10), M.zinco, x, s * 51.2, 45.5, -s * PI / 2 + s * 0.3); }
      }
      J.bloco(31, 13, 1.3, PORTA, 16, 0, 74.6, 1.2, 0.4); J.caixa(7, 1.2, 0.5, M.fundo, 16, -4.3, 75.9);                                           // tampa do Signal Board
      J.bloco(17, 9.5, 15, M.fundo, -38, -45.6, 54, 0.8, 0.4); J.caixa(12.5, 1, 9, M.zinco, -38, -50.2, 57);                                      // porta PROFINET (RJ45), embaixo à esquerda
      J.caixa(11.5, 0.6, 2, M.fundo, 43, 37, 75.6);                                                                                                // fenda do cartão de memória
      const gr = J.fecha();
      // frente impressa: LEDs de estado, DI a / DI b, DQ a / DQ b
      const XI = (i) => -22 + i * 4.75 + (i > 7 ? 3 : 0), XQ = (i) => -22 + i * 4.75 + (i > 7 ? 3 : 0);
      P3.poe(gr, etiqueta(W - 2, 38.4, (x) => {
        x.fillStyle = COR_CPU; x.fillRect(-56, -20, 112, 40); x.fillStyle = TINTA; x.globalAlpha = 0.5; x.fillRect(-54, -10.2, 108, 0.25); x.fillRect(-54, 10.2, 108, 0.25); x.fillRect(-27, -19, 0.25, 8.6); x.fillRect(-27, 10.4, 0.25, 8.6); x.globalAlpha = 1;
        [['RUN / STOP', -48], ['ERROR', -43], ['MAINT', -38]].forEach(([t, X]) => { x.fillStyle = JANELA; x.fillRect(X - 1.5, -17.6, 3, 2.2); x.save(); x.translate(X, -14.2); x.rotate(-PI / 2); escr(x, t, 1.75, 0, 0.1, TINTA, 400, 'right'); x.restore(); });
        for (let i = 0; i < NI; i++) { x.fillStyle = JANELA; x.fillRect(XI(i) - 1.5, -17.6, 3, 2.2); escr(x, '.' + (i & 7), 2, XI(i), -13, TINTA, 400); }
        for (let i = 0; i < NQ; i++) { x.fillStyle = JANELA; x.fillRect(XQ(i) - 1.5, 15.4, 3, 2.2); escr(x, '.' + (i & 7), 2, XQ(i), 13.2, TINTA, 400); }
        escr(x, 'DI a', 2.1, XI(0) - 1.4, -9, TINTA, 400, 'left'); escr(x, 'DI b', 2.1, XI(8) - 1.4, -9, TINTA, 400, 'left'); escr(x, 'DQ a', 2.1, XQ(0) - 1.4, 9, TINTA, 400, 'left'); escr(x, 'DQ b', 2.1, XQ(8) - 1.4, 9, TINTA, 400, 'left');
        [['LINK', -1.4], ['Rx / Tx', 3.4]].forEach(([t, Y]) => { x.fillStyle = JANELA; x.fillRect(-50, Y - 1.1, 3, 2.2); escr(x, t, 1.9, -45.6, Y + 0.1, TINTA, 400, 'left'); });
        escr(x, 'CPU 1214C', 3.3, 53, -3.6, TINTA, 400, 'right'); escr(x, 'DC/DC/Rly', 3.3, 53, 0.6, TINTA, 400, 'right'); escr(x, '6ES7 214-1HG40-0XB0', 1.75, 53, 5, TINTA, 400, 'right'); escr(x, 'X1 P1  PROFINET (LAN)', 1.75, -50, 7.6, TINTA, 400, 'left');
      }, 0, 0.3, 16), 0, 0, 75.25);
      // porta de cima: marca e família; porta de baixo: nomes dos bornes de saída
      P3.poe(gr, etiqueta(W - 4, 20.6, (x) => { x.fillStyle = COR_PORTA; x.fillRect(-54, -11, 108, 22); x.fillStyle = '#009999'; x.fillRect(-50.5, -7.2, 27, 7.4); escr(x, 'SIEMENS', 4.6, -37, -3.3, '#ffffff', 800); escr(x, 'SIMATIC', 3.8, 50, -4.6, TINTA, 400, 'right'); escr(x, 'S7-1200', 3.8, 50, 0.2, TINTA, 400, 'right'); escr(x, 'DC 24V', 1.9, -50, 4.6, TINTA, 400, 'left'); escr(x, '24VDC INPUTS', 1.9, -16, 4.6, TINTA, 400, 'left'); x.globalAlpha = 0.5; x.fillRect(-51, 6.6, 102, 0.25); x.globalAlpha = 1; ['L+', 'M', '⏚', 'L+', 'M', '1M', '.0', '.1', '.2', '.3', '.4', '.5', '.6', '.7', '.0', '.1', '.2', '.3', '.4', '.5', '2M', '0', '1'].forEach((t, i) => escr(x, t, 1.7, -47.3 + i * 4.3, 8.6, TINTA, 400)); }, 0, 1, 16), 0, 31.2, 76.45);
      P3.poe(gr, etiqueta(W - 4, 20.6, (x) => { x.fillStyle = COR_PORTA; x.fillRect(-54, -11, 108, 22); ['1L', '.0', '.1', '.2', '.3', '.4', '2L', '.5', '.6', '.7', '.0', '.1'].forEach((t, i) => escr(x, t, 1.7, -25.3 + i * 4.3, -8.4, TINTA, 400)); x.globalAlpha = 0.5; x.fillRect(-28, -6.4, 54, 0.25); x.globalAlpha = 1; escr(x, 'RELAY OUTPUTS', 1.9, -26, -4, TINTA, 400, 'left'); escr(x, 'DQ a', 1.9, -8, -1, TINTA, 400); escr(x, 'DQ b', 1.9, 19, -1, TINTA, 400); x.strokeStyle = TINTA; x.globalAlpha = 0.6; x.lineWidth = 0.25; x.strokeRect(-50.5, -8.5, 20, 13); x.globalAlpha = 1; escr(x, 'MAC ADDRESS', 1.5, -40.5, -6, TINTA, 400); escr(x, '28-63-36-8A-41-C7', 1.45, -40.5, -2.6, TINTA, 400); escr(x, 'CE  UK CA  UL', 1.7, 49, 7.4, TINTA, 400, 'right'); escr(x, 'FS: 07', 1.5, -50, 7.6, TINTA, 400, 'left'); }, 0, 1, 16), 0, -31.2, 76.45);
      const run = led(0x1a2a1c, 0x2bff62), err = led(0x2a1414, 0xff2a1a), mnt = led(0x2a2410, 0xffb020), lnk = led(0x1a2a1c, 0x2bff62), LI = [], LQ = [];
      ledEm(gr, run, 2.6, 1.8, -48, 16.5, 75.4); ledEm(gr, err, 2.6, 1.8, -43, 16.5, 75.4); ledEm(gr, mnt, 2.6, 1.8, -38, 16.5, 75.4); ledEm(gr, lnk, 2.6, 1.8, -48.5, 1.4, 75.4);
      for (let i = 0; i < NI; i++) { const m = led(0x1a2a1c, 0x35ff6a); LI.push(m); ledEm(gr, m, 2.6, 1.8, XI(i), 16.5, 75.4); } for (let i = 0; i < NQ; i++) { const m = led(0x1a2a1c, 0x35ff6a); LQ.push(m); ledEm(gr, m, 2.6, 1.8, XQ(i), -16.5, 75.4); }
      // chave didática RUN/STOP e o atalho para o editor, na placa do módulo (o S7-1200 de verdade muda de modo pelo software)
      const K = junta(); K.torno([[7.5, 0], [7.5, 2.4], [6.6, 3.2], [0, 3.2]], M.cromoAc, 0, 0, 0, 28); K.poe(gBloco(4.4, 15, 6.4, 1.6, 0.8), M.pretoBr, 0, 0, 3); K.caixa(1, 5, 0.3, M.branco, 0, 4.2, 9.4); const kn = new T.Group(); kn.add(ctlG(K.fecha(), c.id, 'clprun')); P3.poe(gr, kn, 86, 4, 0.2);
      ctl(poe(gr, new T.Mesh(new T.BoxGeometry(0.022, 0.022, 0.012), invis), 0.086, 0.004, 0.005), c.id, 'clprun');
      const bt = junta(); bt.bloco(22, 12, 3.2, azulT, 0, 0, 0, 2.4, 0.8); const be = new T.Group(); be.add(ctlG(bt.fecha(), c.id, 'clpabre')); P3.poe(gr, be, 86, -24, 0.2); P3.poe(gr, etiqueta(20, 10, (x) => { x.clearRect(-11, -6, 22, 12); escr(x, 'LADDER', 3.3, 0, 0.2, '#ffffff', 800); }, 0, 1, 16, tr), 86, -24, 3.5);
      const b = {}; ['Lp', 'M', 'PE'].forEach((t, i) => { b[t] = [-47.3 + i * 4.3, 51, 49, 1]; }); b['1M'] = [-47.3 + 5 * 4.3, 51, 49, 1]; for (let i = 0; i < NI; i++) b[`I${i >> 3}${i & 7}`] = [-47.3 + (6 + i) * 4.3, 51, 49, 1]; ['2M', 'AI0', 'AI1'].forEach((t, i) => { b[t] = [-47.3 + (20 + i) * 4.3, 51, 49, 1]; });
      ['1L', 'Q00', 'Q01', 'Q02', 'Q03', 'Q04', '2L', 'Q05', 'Q06', 'Q07', 'Q10', 'Q11'].forEach((t, i) => { b[t] = [-25.3 + i * 4.3, -51, 49, -1]; });
      let fase = 0;
      return { gr, w: W, h: 100, p: 77, bornes: b, upd: (s, q) => { const rt = SIM.clpDe(q || c), on = !!s.on; fase += 0.016; brilha(run, on ? 1 : 0); run.emissive.setHex(s.run ? 0x2bff62 : 0xffb020); run.color.setHex(on ? (s.run ? 0x1f7a34 : 0x7a5a10) : 0x1a2a1c); brilha(err, 0); brilha(mnt, 0); brilha(lnk, 0);
        for (let i = 0; i < NI; i++) brilha(LI[i], on && rt.I[i] ? 1 : 0); for (let i = 0; i < NQ; i++) brilha(LQ[i], on && s.run && rt.Q[i] ? 1 : 0); kn.rotation.z += ((s.run ? -0.6 : 0.6) - kn.rotation.z) * 0.35; } };
    };

    // ================================================================ sensores SICK de 3 fios num suporte em L, com o alvo que entra na frente da face
    const AZ_SICK = verniz(0x0a78c2, { roughness: 0.4, clearcoat: 0.4 }), laranja = verniz(0xf08a12, { roughness: 0.45 }), niquel = verniz(0xc9cdd0, { metalness: 0.95, roughness: 0.24, clearcoat: 0.1 });
    const sensor = (tipo) => (c) => {
      const J = junta(), foto = tipo === 'sfoto', r = tipo === 'scap' ? 15 : 9, L = tipo === 'scap' ? 66 : 60, ya = 0, za = foto ? 24 : r + 14, xf = 6;       // xf = face sensora (o sensor aponta para a direita)
      J.bloco(46, 54, 3, M.zinco, -24, ya, 0, 3, 0.5); for (const y of [-19, 19]) J.parafuso(2.6, -36, y, 3);                                               // base do suporte
      const ledM = led(0x3a2a08, 0xffb020), pw = led(0x1a2a1c, 0x2bff62);
      if (foto) {
        J.bloco(42, 49, 15.6, AZ_SICK, -18, ya, 3, 2.5, 1); J.caixa(1, 30, 11, M.fundo, xf - 2.6, ya + 4, 5.4); J.caixa(0.8, 11, 9, vidro(0xff3020, 0.75), xf - 2.4, ya + 10, 6.4); J.caixa(0.8, 11, 9, vidro(0x202428, 0.85), xf - 2.4, ya - 4, 6.4);       // janela com emissor e receptor
        J.poe(gCil(6.2, 12, 20), M.pretoBr, -24, ya - 24.5, 10.8, PI / 2); J.poe(gCil(6.9, 5, 6), niquel, -24, ya - 30, 10.8, PI / 2); caboEm(J, [[-24, ya - 36, 10.8], [-24, ya - 52, 9], [-20, ya - 64, 3]]);                                              // conector M12 e cabo
        for (const y of [-17, 17]) J.poe(gCil(2.1, 16.2, 14), M.fundo, -32, y, 2.8);
      } else {
        J.bloco(3, 54, za + r + 12, M.zinco, -8, ya, 0, 1.2, 0.5);                                                                                           // aba do suporte, furada
        const corpo = tipo === 'scap' ? verniz(0xd9dcdf, { roughness: 0.4 }) : niquel;
        J.poe(gCil(r, L, 32), corpo, xf - L, ya, za, 0, PI / 2); for (let i = 0; i < 26; i++) J.poe(gCil(r + 0.35, 0.7, 28), corpo, xf - L + 8 + i * 1.5, ya, za, 0, PI / 2);                                                                          // corpo roscado
        J.poe(gCil(r - 0.6, 3.2, 28), tipo === 'scap' ? AZ_SICK : laranja, xf - 0.4, ya, za, 0, PI / 2);                                                    // face ativa
        for (const x of [-14, -5.4]) J.poe(gCil(r + 5, 4, 6), niquel, x, ya, za, 0, PI / 2);                                                                // porcas
        J.poe(gCil(r - 1.2, 9, 24), M.pretoBr, xf - L - 9, ya, za, 0, PI / 2); caboEm(J, [[xf - L - 9, ya, za], [xf - L - 22, ya - 3, za - 2], [xf - L - 26, ya - 30, 6], [xf - L - 20, ya - 58, 3]]);
        if (tipo === 'scap') { J.poe(gCil(2.2, 1.4, 12), M.latao, xf - L + 3.5, ya + r - 0.4, za, -PI / 2); J.caixa(3, 0.3, 0.5, M.fundo, xf - L + 3.5, ya + r + 1.1, za); }                                                                              // trimpot de sensibilidade
      }
      const gr = J.fecha(), lx = foto ? -18 : xf - L + 3.5, ly = foto ? ya + 26 : ya, lz = foto ? 12 : za;
      const l1 = new T.Mesh(new T.SphereGeometry(1.5 * MM, 12, 8), ledM); l1.position.set(lx * MM, (ly + (foto ? 0 : -r * 0.72)) * MM, (lz + (foto ? 0 : r * 0.72)) * MM); gr.add(l1); const l2 = new T.Mesh(new T.SphereGeometry(1.5 * MM, 12, 8), pw); l2.position.set((lx + (foto ? -8 : 0)) * MM, (ly + (foto ? 0 : r * 0.72)) * MM, (lz + (foto ? 0 : r * 0.72)) * MM); gr.add(l2);
      P3.poe(gr, etiqueta(foto ? 30 : 34, foto ? 14 : 9, (x) => { x.clearRect(-20, -8, 40, 16); if (foto) { escr(x, 'SICK', 6.4, 0, -2.4, '#ffffff', 900); escr(x, 'WTB12-3P2431', 2.5, 0, 3.6, '#ffffff', 700); } else { escr(x, 'SICK', 4.4, -9, 0.2, tipo === 'scap' ? '#0a5fa0' : '#1c2126', 900); escr(x, tipo === 'scap' ? 'CM30-16BPP' : 'IME18-08BPS', 2.4, 6.5, 0.3, '#1c2126', 700); } }, 0, 0.5, 14, tr), foto ? -20 : xf - L / 2 - 6, foto ? -6 : ya, foto ? 18.75 : za + r + 0.5);
      // o alvo: desliza até a frente da face quando é detectado
      const Z2 = junta(); if (tipo === 'sind') { Z2.bloco(16, 30, 22, verniz(0x9aa1a8, { metalness: 0.9, roughness: 0.36 }), 0, 0, 0, 1.5, 0.8); Z2.bloco(22, 6, 26, M.grafite, 0, -17, -2, 1, 0.5); } else if (tipo === 'scap') { Z2.poe(gCil(13, 40, 28), vidro(0xbfe6ff, 0.34), 0, -18, 13, -PI / 2); Z2.poe(gCil(11.6, 27, 24), verniz(0x2f9ad6, { roughness: 0.2, transparent: true, opacity: 0.8 }), 0, -17, 13, -PI / 2); Z2.poe(gCil(7, 8, 20), M.branco, 0, 22, 13, -PI / 2); } else { Z2.bloco(26, 34, 30, verniz(0xb98d54, { roughness: 0.85, clearcoat: 0 }), 0, 0, 0, 1, 0.5); Z2.caixa(26.4, 5, 30.4, verniz(0xd9c7a0, { roughness: 0.7 }), 0, 0, -0.2); }
      const alvo = new T.Group(); alvo.add(ctlG(Z2.fecha(), c.id, 'sel')); gr.add(alvo); const zt = foto ? 0 : za - (tipo === 'scap' ? 13 : 11);
      ctl(poe(gr, new T.Mesh(new T.BoxGeometry(0.05, 0.06, 0.04), invis), 0.036, ya * MM, 0.02), c.id, 'sel');
      const fx = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, 1, 6), new T.MeshBasicMaterial({ color: 0xff2a18, transparent: true, opacity: 0.55, depthWrite: false })); fx.rotation.z = PI / 2; fx.visible = false; gr.add(fx);
      let n = 0;
      return { gr, w: 96, h: 76, p: 48, placa: true, bornes: {}, foco: [0, 0], upd: (s) => { n += ((s.on ? 1 : 0) - n) * 0.16; const xa = xf + (foto ? 30 : tipo === 'scap' ? 17 : 12) + (1 - n) * 26; alvo.position.set(xa * MM, ya * MM, zt * MM); brilha(pw, s.alim ? 1 : 0); brilha(ledM, s.alim && s.on && n > 0.7 ? 1.3 : 0);
        if (foto) { const d = xa - (foto ? 13 : 0) - xf; fx.visible = !!s.alim; fx.scale.y = Math.max(0.001, d * MM); fx.position.set((xf + d / 2) * MM, (ya + 10) * MM, 11 * MM); } } };
    };
    A.sind = sensor('sind'); A.scap = sensor('scap'); A.sfoto = sensor('sfoto');

    // ================================================================ pressostato com manômetro de 50 mm: toque no manômetro para subir ou baixar a pressão
    A.press = (c) => {
      const J = junta(), CZ = verniz(0x3c4147, { roughness: 0.5 }); J.bloco(52, 62, 34, CZ, 0, 8, 0, 4, 1.4); J.bloco(44, 12, 30, verniz(0xe0e2e0, { roughness: 0.4 }), 0, 34, 2, 2, 0.8); J.poe(gCil(8, 16, 6), M.latao, 0, -39, 17, -PI / 2); J.poe(gCil(5.4, 14, 20), M.latao, 0, -52, 17, -PI / 2); for (const x of [-18, 18]) J.parafuso(2.4, x, 33, 34);
      J.torno([[26, 0], [26, 9], [24.6, 10.6], [0, 10.6]], M.cromoAc, 0, 6, 34, 40); J.cil(23.2, 0.6, M.branco, 0, 6, 44.2, 40); J.poe(gCil(6.5, 5, 6), M.latao, 0, -22, 38, -PI / 2);
      const gr = J.fecha(); P3.poe(gr, etiqueta(46, 46, (x) => { x.clearRect(-24, -24, 48, 48); x.strokeStyle = '#17191c'; x.lineCap = 'butt'; for (let i = 0; i <= 50; i++) { const a = (-225 + i * 5.4) * PI / 180, r1 = i % 5 ? 19.4 : 17.6; x.lineWidth = i % 5 ? 0.25 : 0.5; x.beginPath(); x.moveTo(Math.cos(a) * 21, Math.sin(a) * 21); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke(); if (i % 10 === 0) escr(x, String(i / 5), 3.3, Math.cos(a) * 13.6, Math.sin(a) * 13.6 + 0.3, '#17191c', 700); } x.strokeStyle = '#c62828'; x.lineWidth = 1.2; x.beginPath(); x.arc(0, 0, 20.2, (-225 + 162) * PI / 180, (-225 + 270) * PI / 180); x.stroke(); escr(x, 'bar', 3, 0, 9, '#17191c', 700); escr(x, 'ajuste 6 bar', 1.9, 0, 14, '#c62828', 700); }, 0, 23, 12, tr), 0, 6, 44.6);
      const pt = new T.Group(), q = junta(); q.poe(gBloco(1.3, 20, 0.5, 0.4, 0.1), verniz(0xc62828), 0, 6.4, 0); q.cil(2.4, 1.2, M.preto, 0, 0, 0, 16); pt.add(q.fecha(false)); P3.poe(gr, pt, 0, 6, 45.2); const vd = new T.Mesh(new T.CylinderGeometry(0.0238, 0.0238, 0.0008, 40), vidro(0xeef6fa, 0.16)); vd.rotation.x = PI / 2; vd.position.set(0, 0.006, 0.0464); gr.add(vd);
      ctl(poe(gr, new T.Mesh(new T.CylinderGeometry(0.027, 0.027, 0.016, 20), invis), 0, 0.006, 0.042), c.id, 'sel').rotation.x = PI / 2; let p = 1.2;
      return { gr, w: 56, h: 100, p: 48, placa: true, bornes: {}, foco: [0, 6], upd: (s) => { p += ((s.on ? 7.2 : 1.2) - p) * 0.06; pt.rotation.z = -(-135 + p * 27) * PI / 180; } };
    };

    // ================================================================ relé de estado sólido 25 A sobre dissipador de alumínio, com a tampa transparente e o LED de comando
    A.ssr = (c) => {
      const J = junta(), alu = verniz(0xb9bec3, { metalness: 0.9, roughness: 0.42 }); P3.trilhoDIN(J, 64);
      J.bloco(50, 80, 6, alu, 0, 0, 7, 1, 0.4); for (let i = 0; i < 11; i++) J.caixa(1.6, 80, 26, alu, -22 + i * 4.4, 0, 12);                                                    // dissipador: base e aletas
      J.bloco(45, 58, 22, verniz(0x18191b, { roughness: 0.45 }), 0, 0, 38, 2, 1); J.bloco(43.4, 30, 3, verniz(0xeceee9, { roughness: 0.4 }), 0, 0, 59.6, 1.2, 0.5);
      for (const [x, y] of [[-12, 21], [12, 21], [-12, -21], [12, -21]]) { J.caixa(13, 11, 0.8, M.zinco, x, y, 60); J.parafuso(3.6, x, y, 60.6, 0.5 + x); }
      const gr = J.fecha(), l = led(0x3a1010, 0xff2a1a); ledEm(gr, l, 4, 2.4, 13, -9.5, 62.9);
      P3.poe(gr, etiqueta(42, 28, (x) => { x.fillStyle = '#eceee9'; x.fillRect(-22, -15, 44, 30); escr(x, 'RELÉ DE ESTADO SÓLIDO', 2.3, 0, -11.4, '#17191c', 800); escr(x, 'SSR-25 DA', 4.6, -4, -5.6, '#0b3f8a', 800); escr(x, '1   CARGA 24-380 V~  25 A   2', 2.1, 0, -0.6, '#17191c', 700); escr(x, '3 +   COMANDO 3-32 V⎓   4 −', 2.1, 0, 3.4, '#c62828', 700); escr(x, 'ZERO CROSS', 1.9, -9, 9.6, '#17191c', 700); x.fillStyle = '#20262c'; x.fillRect(10.4, 8, 5.2, 3.2); }, 0, 1, 14), 0, 0, 62.75);
      const tp = new T.Mesh(new T.BoxGeometry(0.0455, 0.0585, 0.0045), vidro(0xdff1f7, 0.2)); tp.position.set(0, 0, 0.0655); gr.add(tp);
      return { gr, w: 52, h: 82, p: 68, bornes: { 1: [-12, 21, 62, 1], 2: [12, 21, 62, 1], 3: [-12, -21, 62, -1], 4: [12, -21, 62, -1] }, upd: (s) => brilha(l, s.on ? 1.3 : 0) };
    };

    // ================================================================ relé de interface com base de trilho: cubo transparente com a bobina e os contatos à vista, LED e alavanca de teste
    A.ri = (c) => {
      const J = junta(), AZ = verniz(0x1f4f96, { roughness: 0.45, clearcoat: 0.3 }); P3.trilhoDIN(J, 34);
      J.poe(gPerfil([[-39, 3], [-39, 26], [-27, 28], [-27, 40], [27, 40], [27, 28], [39, 26], [39, 3]], 15.8, 0.5), AZ);                                                       // base
      for (const s of [-1, 1]) for (const x of s > 0 ? [-3.9, 3.9] : [-5.2, 0, 5.2]) J.poco(4.4, 5, x, s * 33, 26.2);
      J.bloco(12.6, 29, 26, verniz(0x202327, { roughness: 0.5 }), 0, 1, 40, 0.8, 0.4); J.poe(gCil(5.4, 15, 24), cobre, 0, -6, 46, -PI / 2);                                         // fundo do relé e a bobina de cobre
      J.bloco(8, 2, 9, M.zinco, 0, 11.6, 48, 0.4, 0.2); J.caixa(1, 12, 0.5, M.latao, -3, 16, 54); J.caixa(1, 12, 0.5, M.latao, 3, 16, 54);
      J.caixa(17.4, 1.2, 30, verniz(0xc9cdd0, { metalness: 0.9, roughness: 0.3 }), 0, 18.4, 42, 0, 0, 0); J.bloco(5, 3.4, 2.2, laranja, 0, 13, 67, 0.6, 0.3);                    // presilha e alavanca de teste
      const gr = J.fecha(), l = led(0x1a2a1c, 0x2bff62), arm = new T.Group(), q = junta(); q.caixa(9, 1, 7, M.zinco, 0, 0, 0); q.caixa(1.2, 9, 0.5, M.latao, 0, 4.6, 4); arm.add(q.fecha(false)); P3.poe(gr, arm, 0, 4, 52);
      ledEm(gr, l, 2.2, 2.2, 3.6, -11, 66.4); const cx = new T.Mesh(new T.BoxGeometry(0.013, 0.0296, 0.027), vidro(0xe4f2f8, 0.22)); cx.position.set(0, 0.001, 0.0535); gr.add(cx);
      P3.poe(gr, etiqueta(11.6, 12, (x) => { x.clearRect(-6, -7, 12, 14); escr(x, 'WEG', 3, 0, -3.4, '#0b3f8a', 800); escr(x, 'RUW-24E', 1.7, 0, 0.4, '#17191c', 700); escr(x, '24 V⎓ 10 A', 1.5, 0, 3.6, '#17191c', 700); }, 0, 0.5, 18, tr), 0, 4, 67.1);
      return { gr, w: 16, h: 78, p: 68, bornes: { A1: [-3.9, 33, 27, 1], A2: [3.9, 33, 27, 1], 11: [-5.2, -33, 27, -1], 12: [0, -33, 27, -1], 14: [5.2, -33, 27, -1] }, upd: (s) => { brilha(l, s.fechado ? 1.2 : 0); arm.rotation.x += ((s.fechado ? -0.16 : 0.05) - arm.rotation.x) * 0.5; } };
    };

    // ================================================================ válvula solenoide 5/2 vias com conector DIN e LED, mangueiras azuis e cilindro de dupla ação Ø 20 mm, curso de 40 mm
    A.valv = (c) => {
      const J = junta(), alu = verniz(0xc6cbcf, { metalness: 0.88, roughness: 0.36 }), anod = verniz(0xaeb4ba, { metalness: 0.8, roughness: 0.3, clearcoat: 0.3 }), yv = -38, yc = 30;
      J.bloco(150, 12, 4, M.grafite, 0, yv - 16, 0, 2, 0.6); J.bloco(62, 22, 24, alu, -26, yv, 4, 1.5, 0.8); J.bloco(30, 30, 30, M.pretoBr, 22, yv, 4, 3, 1.2); J.bloco(22, 26, 16, verniz(0x2a2d31, { roughness: 0.5 }), 22, yv + 2, 34, 2, 1);          // corpo, bobina e conector
      J.poe(gCil(4.2, 8, 16), M.pretoBr, 22, yv + 15, 42, -PI / 2); caboEm(J, [[22, yv + 23, 42], [34, yv + 30, 40], [58, yv + 20, 20], [64, yv - 2, 4]], 2.2); J.poe(gCil(4, 6, 6), M.latao, -62, yv, 16, 0, -PI / 2);                              // prensa-cabo e silenciador
      for (const x of [-40, -12]) { J.poe(gCil(4.6, 6, 6), M.latao, x, yv + 11, 16, -PI / 2); J.poe(gCil(3.6, 7, 14), azulT, x, yv + 17, 16, -PI / 2); }
      J.poe(gCil(5, 7, 6), M.latao, -26, yv - 18, 16, PI / 2); caboEm(J, [[-26, yv - 18, 16], [-26, yv - 30, 14], [-40, yv - 40, 4]], 3, azulT);                                                                                          // entrada de ar
      J.bloco(18, 30, 26, alu, -58, yc, 4, 2, 1); J.bloco(18, 30, 26, alu, 22, yc, 4, 2, 1); J.poe(gCil(11.4, 64, 32), anod, -50, yc, 17, 0, PI / 2); for (const y of [-11, 11]) for (const z of [7, 27]) J.poe(gCil(1.5, 86, 10), M.cromoAc, -62, yc + y, z, 0, PI / 2);   // cabeçotes, camisa e tirantes
      caboEm(J, [[-40, yv + 22, 16], [-44, yv + 40, 22], [-58, yc - 22, 22], [-58, yc - 15, 17]], 3, azulT); caboEm(J, [[-12, yv + 22, 16], [-4, yv + 40, 22], [22, yc - 22, 22], [22, yc - 15, 17]], 3, azulT);
      for (const x of [-58, 22]) J.poe(gCil(4.6, 5, 6), M.latao, x, yc - 15, 17, PI / 2);
      const gr = J.fecha(), H2 = junta(); H2.poe(gCil(4, 62, 20), M.cromo, -22, 0, 0, 0, PI / 2); H2.poe(gCil(6.5, 5, 6), M.zinco, 40, 0, 0, 0, PI / 2); H2.bloco(14, 16, 8, M.zinco, 51, 0, -4, 1.5, 0.6); H2.poe(gCil(2.6, 12, 12), M.cromoAc, 53, 0, -6); const haste = new T.Group(); haste.add(H2.fecha()); P3.poe(gr, haste, 22, yc, 17);
      const l = led(0x3a2a08, 0xffb020); ledEm(gr, l, 5, 3, 22, yv - 4, 50.2); const em = junta(); em.caixa(4, 4, 2, verniz(0xc62828), 0, 0, 0); P3.poe(gr, em.fecha(false), -62, yv - 6, 28);
      P3.poe(gr, etiqueta(40, 12, (x) => { x.clearRect(-21, -7, 42, 14); escr(x, 'VÁLVULA 5/2 VIAS · G1/8', 2.3, 0, -2.6, '#17191c', 800); escr(x, '24 V⎓ 1,2 W · 1,5 a 8 bar', 2.2, 0, 2.2, '#17191c', 700); }, 0, 0.5, 14, tr), -26, yv, 28.2);
      P3.poe(gr, etiqueta(44, 8, (x) => { x.clearRect(-23, -5, 46, 10); escr(x, 'Ø 20 × 40 mm · dupla ação', 2.5, 0, 0.2, '#17191c', 700); }, 0, 0.5, 14, tr), -18, yc, 28.6);
      let n = 0; return { gr, w: 150, h: 118, p: 52, placa: true, bornes: {}, foco: [0, 0], upd: (s) => { n += ((s.on ? 1 : 0) - n) * 0.12; haste.position.x = (22 + n * 40) * MM; brilha(l, s.on ? 1.3 : 0); } };
    };

    // ================================================================ botão iluminado de 22 mm: aro cromado e calota translúcida que acende
    A.botl = (c) => {
      const cor = CORES[c.cor] || CORES.verde, J = junta(); J.torno([[10.9, 0], [15, 0], [15, 1], [14.6, 2.6], [13.7, 4.2], [12.5, 5.2], [11.7, 5.3], [11.3, 4.6], [11.3, 0]], M.cromo, 0, 0, 0, 40); const gr = J.fecha();
      const m = new T.MeshPhysicalMaterial({ color: cor, emissive: cor, emissiveIntensity: 0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, transmission: 0, transparent: true, opacity: 0.92 });
      const k = new T.Group(), q = junta(); q.torno([[0, 6.6], [6, 6.3], [9.6, 5.2], [10.9, 3.6], [11.1, 0]].reverse(), m, 0, 0, 0, 36); k.add(ctlG(q.fecha(), c.id, 'btn')); P3.poe(gr, k, 0, 0, 1.4); ctl(poe(gr, new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.012, 16), invis), 0, 0, 0.006), c.id, 'btn').rotation.x = PI / 2;
      let n = 0; return { gr, w: 30, h: 30, p: 9, bornes: { 13: [-8, 10, -30, 1], 14: [8, 10, -30, 1], X1: [-8, -10, -30, -1], X2: [8, -10, -30, -1] }, porta: true, upd: (s) => { n += ((s.ap ? 1 : 0) - n) * 0.5; k.position.z = (1.4 - n * 2.2) * MM; m.emissiveIntensity += ((s.brilho || 0) * 1.9 - m.emissiveIntensity) * 0.4; } };
    };
    return A;
  };

  const quadro = (x, t, a, b, w, h, cor = '#3a4753') => { x.strokeStyle = '#8f979d'; x.lineWidth = 0.8; x.strokeRect(a, b, w, h); x.fillStyle = '#eceee9'; const lw = t.length * 3.5 + 8; x.fillRect(a + 8, b - 4, lw, 8); x.font = '700 6.2px Arial, Helvetica, sans-serif'; x.fillStyle = cor; x.textAlign = 'left'; x.fillText(t, a + 12, b + 0.4); x.textAlign = 'center'; };
  const serigClp = (x) => { quadro(x, 'ALIMENTAÇÃO 24 Vcc', -207, -147, 108, 42, '#c62828'); quadro(x, 'ENTRADAS DIGITAIS 24 Vcc · DI a (I0.x) e DI b (I1.x)', -71, -147, 278, 80, '#1e56b0'); quadro(x, 'SAÍDAS A RELÉ 2 A · DQ a (comum 1L) e DQ b (comum 2L)', -207, 112, 414, 46, '#b35a00');
    x.font = '700 5.4px Arial'; x.fillStyle = '#3a4753'; x.fillText('RUN', 134, -14); x.fillText('STOP', 98, -14); x.font = '400 5px Arial'; x.fillStyle = '#59646e'; x.fillText('abrir o programa', 116, 27); x.textAlign = 'left'; x.font = '700 5.6px Arial'; x.fillStyle = '#3a4753'; ['CPU 1214C', 'DC/DC/Rly', '14 DI · 10 DQ', 'varredura 10 ms'].forEach((t, i) => x.fillText(t, -208, -14 + i * 9)); x.textAlign = 'center'; };
  const serigSensor = (nome) => (x) => { x.font = '700 5.6px Arial'; x.fillStyle = '#3a4753'; x.fillText(nome, 0, 60); x.font = '400 5px Arial'; x.fillStyle = '#59646e'; x.fillText('toque no alvo: aproxima ou afasta', 0, 68); x.font = '700 5.2px Arial'; x.fillStyle = '#7a4a21'; x.fillText('marrom', -40, 116); x.fillStyle = '#17191c'; x.fillText('preto', 0, 116); x.fillStyle = '#1e56b0'; x.fillText('azul', 40, 116); };
  const parNA = (x, y, nf) => { x.strokeStyle = '#1c2530'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(-13, y); x.lineTo(-8, y); x.moveTo(13, y); x.lineTo(8, y); x.moveTo(-8, y); x.lineTo(8, nf ? y - 2 : y - 7); if (nf) { x.moveTo(8, y); x.lineTo(8, y - 5); } x.stroke(); };
  Object.assign(SIM.MOD2, { clp: [0, -10, 1.35, serigClp], sind: [-6, 46, 1, serigSensor('INDUTIVO · PNP NA · Sn 8 mm')], scap: [-10, 46, 0.92, serigSensor('CAPACITIVO · PNP NA · Sn 16 mm')], sfoto: [-10, 48, 1, serigSensor('DIFUSO · PNP · até 300 mm')], press: [0, 40, 0.92, (x) => { parNA(x, 52, false); parNA(x, 92, true); x.font = '400 5px Arial'; x.fillStyle = '#59646e'; x.fillText('toque no manômetro', 0, -98); }],
    ssr: [0, 0, 1.3], ri: [0, 0, 1.5], valv: [0, 22, 1, (x) => { x.font = '400 5px Arial'; x.fillStyle = '#59646e'; x.fillText('24 Vcc na bobina: a haste avança', 0, 70); }], botl: [0, 40, 1, (x) => { parNA(x, 30, false); x.font = '700 6px Arial'; x.fillStyle = '#1e56b0'; x.fillText('NA', 0, 39); x.fillStyle = '#c62828'; x.fillText('LED 24 V', 0, 79); }] });
  Object.assign(SIM.CURTO2, { clp: 'CLP S7-1200 · CPU 1214C DC/DC/Rly', sind: 'Indutivo M18', scap: 'Capacitivo M30', sfoto: 'Fotoelétrico', press: 'Pressostato', ssr: 'Estado sólido', ri: 'Relé interface', valv: 'Válvula + cilindro', botl: 'Iluminado' });
  SIM.SEM_TRACO2.push('clp', 'sind', 'scap', 'sfoto', 'press', 'valv', 'botl');
})(typeof globalThis !== 'undefined' ? globalThis : this);
