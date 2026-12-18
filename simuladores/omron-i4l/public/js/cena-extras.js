/**
 * Detalhes do processo ligados às duas redes da célula (v1.1): painel de rede e E/S atrás da célula com
 * switch Ethernet, remota de E/S Modbus TCP com LEDs ao vivo, disjuntores-motor Q1/Q2 e contatores K1/K2,
 * pressostato SP1 na unidade de ar, cabo EtherNet/IP até o robô e faixa de segurança no piso.
 * Unidades: mm, eixos World do robô (X para a direita, Y para o fundo, Z para cima; Z = 0 é o tampo da mesa).
 */
export function montaExtras(c) {
  const { THREE, R, MAT, M, caixa, cil, em, tag, tubo, bx, by, cx, H_MESA } = c;
  const led = (cor) => new THREE.MeshStandardMaterial({ color: 0x1a1d20, emissive: cor, emissiveIntensity: 0, roughness: 0.4 });
  const ponto = (pai, mat, x, y, z, w = 5, h = 5) => em(pai, new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, h), mat), x, y, z);

  // ---------------------------------------------------------------- painel de rede e E/S (atrás da célula, visto pelo policarbonato)
  const P = new THREE.Group(); em(R, P, cx + 250, by[1] + 64, 520);
  em(P, caixa(470, 6, 330, MAT.zincado), 0, 0, 0);                                   // placa de montagem
  for (const s of [-1, 1]) em(P, caixa(30, 40, 330, MAT.perfil), s * 250, 14, 0);    // suportes no perfil da célula
  em(P, caixa(440, 8, 35, MAT.inox), 0, -7, 60); em(P, caixa(440, 8, 35, MAT.inox), 0, -7, -80);   // trilhos DIN
  em(P, caixa(440, 34, 30, MAT.canaleta), 0, -20, 142); em(P, caixa(440, 34, 30, MAT.canaleta), 0, -20, -10);   // canaletas
  // switch Ethernet industrial (5 portas)
  const sw = new THREE.Group(); em(P, sw, -180, -42, 60);
  em(sw, caixa(44, 62, 104, M(0x23364d, 0.3, 0.5)), 0, 0, 0); em(sw, caixa(40, 2, 20, M(0xe8eaec, 0.1, 0.6)), 0, -32, 38);
  const lSw = []; for (let i = 0; i < 5; i++) { em(sw, caixa(15, 6, 11, MAT.pretoFosco), -8, -32, 14 - i * 15); const m = led(0x33ff66); lSw.push(m); ponto(sw, m, 9, -32, 16 - i * 15, 4, 4); const a = led(0xffb020); lSw.push(a); ponto(sw, a, 15, -32, 16 - i * 15, 4, 4); }
  tag(P, 'Switch <small>Ethernet</small>', -180, -60, 128);
  // remota de E/S Modbus TCP: acoplador + 3 cartões (8 entradas, 8 entradas, 8 saídas)
  const rm = new THREE.Group(); em(P, rm, -92, -42, 60);
  em(rm, caixa(48, 66, 104, M(0xdfe2e5, 0.1, 0.6)), 0, 0, 0); em(rm, caixa(44, 2, 16, M(0xe07b1a, 0.1, 0.5)), 0, -34, 40);
  const lRede = [led(0x33ff66), led(0x33ff66), led(0xff3322)]; lRede.forEach((m, i) => ponto(rm, m, -12 + i * 12, -34, 22, 5, 5));
  for (let i = 0; i < 2; i++) em(rm, caixa(15, 8, 12, MAT.pretoFosco), -9 + i * 18, -34, -24);
  const lIO = [];
  for (let k = 0; k < 3; k++) { const x = 34 + k * 17; em(rm, caixa(15, 66, 104, M(k < 2 ? 0xe9ebed : 0xdfe6f0, 0.1, 0.6)), x, 0, 0); em(rm, caixa(13, 2, 10, M(k < 2 ? 0xf2c200 : 0xc0271e, 0.1, 0.5)), x, -34, 44);
    for (let i = 0; i < 8; i++) { const m = led(k < 2 ? 0x33ff66 : 0xffb020); lIO.push(m); ponto(rm, m, x, -34, 30 - i * 6.2, 6, 3.4); }
    for (let i = 0; i < 4; i++) em(rm, cil(2.2, 4, MAT.zincado, 8), x, -34, -26 - i * 6).rotation.x = Math.PI / 2; }
  tag(P, 'Remota de E/S <small>Modbus TCP</small>', -66, -60, 128);
  // disjuntores-motor Q1/Q2 (manopla rotativa) e contatores K1/K2
  const man = [], kOn = [];
  for (let i = 0; i < 2; i++) { const x = 60 + i * 110;
    em(P, caixa(45, 78, 92, M(0x3b4046, 0.2, 0.6)), x, -48, 62); em(P, caixa(41, 2, 22, M(0xe8eaec, 0.1, 0.6)), x, -88, 92);
    const g = new THREE.Group(); em(P, g, x, -90, 58); em(g, cil(13, 8, MAT.pretoFosco, 20), 0, 0, 0).rotation.x = Math.PI / 2; const al = em(g, caixa(7, 12, 30, M(0xd9291c, 0.1, 0.5)), 0, -6, 0); man.push({ g, al });
    em(P, caixa(45, 72, 76, M(0xe3e5e8, 0.1, 0.6)), x, -44, -80); const j = led(0x2a8cff); kOn.push(j); ponto(P, j, x, -81, -74, 12, 9); em(P, caixa(30, 2, 12, M(0x20242a, 0.1, 0.6)), x, -81, -56);
    tag(P, `Q${i + 1} · K${i + 1} <small>M${i + 1}</small>`, x, -100, 128); }
  // bornes de passagem e a descida dos cabos
  for (let i = 0; i < 12; i++) em(P, caixa(7, 44, 48, M(i % 4 === 3 ? 0x2f9e5a : 0xb9bec4, 0.1, 0.7)), -205 + i * 8, -32, -80);
  // cabos Ethernet (verdes): switch -> robô (EtherNet/IP) e switch -> remota (Modbus TCP); o terceiro desce para o painel do CLP
  const px = cx + 250 - 180, py = by[1] + 22;
  R.add(tubo([[px - 8, py, 520 + 60 + 14], [px - 30, py - 18, 560], [px - 40, py - 20, 300], [px - 40, by[1] - 40, 70], [px - 60, by[1] - 70, 46], [-300, by[1] - 70, 46], [-320, 200, 12], [-270, 30, 10], [-252, 8, 22]], 3, MAT.caboVerde, 60, 6));
  R.add(tubo([[px - 8, py, 520 + 60 - 1], [px + 20, py - 26, 566], [px + 60, py - 26, 566], [px + 79, py, 520 + 60 - 24]], 3, MAT.caboVerde, 24, 6));
  R.add(tubo([[px - 8, py, 520 + 60 - 16], [px - 46, py - 14, 540], [px - 52, py + 60, 300], [px - 52, py + 90, -H_MESA + 40]], 3, MAT.caboVerde, 30, 6));
  tag(R, 'EtherNet/IP <small>robô</small>', -300, by[1] - 70, 90);

  // ---------------------------------------------------------------- pressostato SP1 na saída da unidade de ar
  const sp = new THREE.Group(); em(R, sp, bx[0] + 52, 238, 112);
  em(sp, caixa(34, 34, 38, M(0x2d3f57, 0.2, 0.5)), 0, 0, 0); em(sp, cil(5, 16, MAT.zincado, 10), 0, 0, -26); em(sp, cil(6, 22, MAT.pretoFosco, 10), 0, 24, 0).rotation.x = Math.PI / 2;
  const tela = document.createElement('canvas'); tela.width = 128; tela.height = 64; const k2 = tela.getContext('2d'), tex = new THREE.CanvasTexture(tela); tex.colorSpace = THREE.SRGBColorSpace;
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: tex })); visor.rotation.y = Math.PI / 2; em(sp, visor, 17.6, 0, 6);
  const lSp = led(0x33ff66); const pl = ponto(sp, lSp, 17.6, 0, -8, 5, 5); pl.rotation.z = Math.PI / 2;
  tag(R, 'SP1', bx[0] + 70, 238, 150);
  R.add(tubo([[bx[0] + 54, 302, 100], [bx[0] + 54, 270, 100], [bx[0] + 52, 256, 100], [bx[0] + 52, 246, 96]], 3, MAT.tuboAzul, 12, 6));
  let pAnt = -1;
  const pintaSp = (p, ok) => { k2.fillStyle = '#0b1410'; k2.fillRect(0, 0, 128, 64); k2.fillStyle = ok ? '#35ff7a' : '#ff5040'; k2.font = 'bold 40px monospace'; k2.textAlign = 'center'; k2.fillText(p.toFixed(2), 58, 44); k2.font = '14px sans-serif'; k2.fillText('MPa', 110, 58); tex.needsUpdate = true; };

  // ---------------------------------------------------------------- faixa de segurança amarela no piso, em volta da célula
  const fx = [bx[0] - 420, bx[1] + 760], fy = [by[0] - 900, by[1] + 420], zf = -H_MESA + 1.5, fita = M(0xf2c200, 0, 0.8);
  em(R, caixa(fx[1] - fx[0], 70, 3, fita), (fx[0] + fx[1]) / 2, fy[0], zf); em(R, caixa(fx[1] - fx[0], 70, 3, fita), (fx[0] + fx[1]) / 2, fy[1], zf);
  em(R, caixa(70, fy[1] - fy[0], 3, fita), fx[0], (fy[0] + fy[1]) / 2, zf); em(R, caixa(70, fy[1] - fy[0], 3, fita), fx[1], (fy[0] + fy[1]) / 2, zf);

  return {
    atualiza(s, t) {
      const ce = s.cel, p = ce.painel, plc = s.plc, eip = plc.demo || plc.eip.vivo, mb = plc.demo || plc.mb.vivo, pisca = Math.sin(t * 31) > 0, lig = (m, on, k = 2.4) => { m.emissiveIntensity = on ? k : 0; };
      // switch: porta 1 = robô (EtherNet/IP), porta 2 = remota (Modbus TCP), porta 3 = CLP
      lig(lSw[0], true); lig(lSw[1], eip && pisca); lig(lSw[2], true); lig(lSw[3], mb && !pisca); lig(lSw[4], eip || mb); lig(lSw[5], (eip || mb) && Math.sin(t * 43) > 0);
      lig(lRede[0], true); lig(lRede[1], mb && pisca); lig(lRede[2], !mb && Math.sin(t * 6) > 0);
      const ent = [ce.b[0], ce.b[1], ce.b[2], p.s1, !p.s2, p.s3, !p.s0, p.porta, (p.sel - 1) & 1, ((p.sel - 1) >> 1) & 1, ce.arOk, !ce.falha.q1, !ce.falha.q2, 0, 0, 0];
      const sai = [ce.m1, ce.m2, ce.luz.v, ce.luz.a, ce.luz.r, 0, 0, 0];
      ent.forEach((v, i) => lig(lIO[i], !!v)); sai.forEach((v, i) => lig(lIO[16 + i], !!v));
      [ce.falha.q1, ce.falha.q2].forEach((f, i) => { man[i].g.rotation.y = THREE.MathUtils.lerp(man[i].g.rotation.y, f ? 0.9 : 0, 0.25); man[i].al.material.color.setHex(f ? 0xf2c200 : 0xd9291c); });
      lig(kOn[0], ce.m1, 2); lig(kOn[1], ce.m2, 2);
      lig(lSp, true, ce.arOk ? 2.2 : 0.2); lSp.emissive.setHex(ce.arOk ? 0x33ff66 : 0xff3322); if (!ce.arOk) lSp.emissiveIntensity = pisca ? 2.4 : 0.3;
      if (Math.abs(ce.pAr - pAnt) > 0.004) { pAnt = ce.pAr; pintaSp(ce.pAr, ce.arOk); }
    },
  };
}
