/* =====================================================================
   ROBÔ ARTICULADO DE 6 EIXOS (modelo e cinemática inversa)
   ---------------------------------------------------------------------
   Estrutura como a de um robô industrial pequeno (alcance ~700 mm):
     A1 gira a torre · A2 ombro (deslocado à frente da torre) · A3 cotovelo
     (antebraço acima do eixo) · A4 rolo do antebraço · A5 punho · A6 flange
   A ferramenta é uma garra de vácuo com 4 ventosas de fole.
   Nos grupos do braço: x = para a frente, y = para cima, z = de lado.
   ===================================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function criarRobo(cena, GEO, Zm) {
  const RB = GEO.robo, A1 = RB.a1, A3 = RB.a3, L1 = RB.l1, L2 = RB.l2;
  const L2e = Math.hypot(L2, A3), BETA = Math.atan2(A3, L2);
  const H1 = 118;                        // altura do eixo A1 (fim da base fixa)
  const HS = RB.ombro - H1;              // altura do ombro acima da torre

  // ---------------- materiais ----------------
  const pintura = new THREE.MeshPhysicalMaterial({ color: 0xf1f2f3, roughness: 0.42, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const tampa = new THREE.MeshPhysicalMaterial({ color: 0xe3e5e7, roughness: 0.5, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const grafite = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.55, metalness: 0.35 });
  const motor = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.62, metalness: 0.3 });
  const aco = new THREE.MeshStandardMaterial({ color: 0xa9b0b7, roughness: 0.28, metalness: 0.95 });
  const aluminio = new THREE.MeshStandardMaterial({ color: 0xcfd3d7, roughness: 0.38, metalness: 0.85 });
  const anodizado = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.7 });
  const destaque = new THREE.MeshStandardMaterial({ color: 0xf07a12, roughness: 0.45, metalness: 0.1 });
  const borracha = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });
  const azulAnod = new THREE.MeshStandardMaterial({ color: 0x1f5fae, roughness: 0.35, metalness: 0.7 });
  const tuboAzul = new THREE.MeshStandardMaterial({ color: 0x2f7fd6, roughness: 0.5 });
  const silicone = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.75, emissive: 0x39a0ff, emissiveIntensity: 0 });
  const latao = new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.4, metalness: 0.9 });

  const sombra = (o) => { o.castShadow = true; o.receiveShadow = true; return o; };
  /** cilindro com eixo em "x", "y" ou "z" */
  function cil(pai, mat, r, comp, pos, eixo = "y", r2, seg = 36) {
    const o = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, comp, seg), mat));
    if (eixo === "x") o.rotation.z = -Math.PI / 2;
    if (eixo === "z") o.rotation.x = Math.PI / 2;
    o.position.set(...pos); pai.add(o);
    return o;
  }
  function bloco(pai, mat, w, h, d, pos, raio = 6) {
    const o = sombra(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(raio, w / 2 - 0.1, h / 2 - 0.1, d / 2 - 0.1)), mat));
    o.position.set(...pos); pai.add(o);
    return o;
  }
  /** parafusos allen em círculo (eixo = direção da cabeça) */
  function parafusos(pai, n, raio, pos, eixo = "y", r = 3.2, fase = 0) {
    for (let i = 0; i < n; i++) {
      const a = fase + (i * Math.PI * 2) / n, c = Math.cos(a) * raio, s = Math.sin(a) * raio;
      const p = eixo === "y" ? [pos[0] + c, pos[1], pos[2] + s] : eixo === "z" ? [pos[0] + c, pos[1] + s, pos[2]] : [pos[0], pos[1] + c, pos[2] + s];
      cil(pai, anodizado, r, 3, p, eixo, undefined, 6);
    }
  }
  /** tampa de servomotor: corpo preto com aletas e conector */
  function servo(pai, r, comp, pos, eixo) {
    const g = new THREE.Group(); g.position.set(...pos); pai.add(g);
    if (eixo === "x") g.rotation.z = -Math.PI / 2;
    if (eixo === "z") g.rotation.x = Math.PI / 2;
    cil(g, motor, r, comp, [0, 0, 0]);
    for (let y = -comp / 2 + 8; y < comp / 2 - 10; y += 7) cil(g, motor, r + 2.2, 2.4, [0, y, 0]);
    cil(g, grafite, r - 3, 5, [0, comp / 2 + 2.5, 0]);
    bloco(g, grafite, r * 0.9, 16, 16, [0, comp / 2 - 12, r + 5], 2);       // conector do encoder
    return g;
  }
  /** perfil de fundição: dois círculos unidos pelas tangentes */
  function perfilElo(r1, r2, L) {
    const fi = Math.acos((r1 - r2) / L), s = new THREE.Shape();
    s.absarc(0, 0, r1, fi, Math.PI * 2 - fi, false);
    s.absarc(L, 0, r2, -fi, fi, false);
    s.closePath();
    return s;
  }
  function etiqueta(texto, sub, w, h) {
    const c = document.createElement("canvas"); c.width = 512; c.height = Math.round((512 * h) / w);
    const x = c.getContext("2d");
    x.fillStyle = "#f4f5f6"; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#f07a12"; x.fillRect(0, 0, 26, c.height);
    x.fillStyle = "#1b1d20"; x.font = `bold ${Math.round(c.height * 0.52)}px Arial, sans-serif`; x.textBaseline = "middle";
    x.fillText(texto, 46, c.height * 0.4);
    x.font = `${Math.round(c.height * 0.2)}px Arial, sans-serif`; x.fillStyle = "#555b63";
    x.fillText(sub, 48, c.height * 0.8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
  }
  function adesivoAviso(lado) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = "#f2c200"; x.beginPath(); x.moveTo(64, 8); x.lineTo(122, 116); x.lineTo(6, 116); x.closePath(); x.fill();
    x.lineWidth = 7; x.strokeStyle = "#1b1d20"; x.lineJoin = "round"; x.stroke();
    x.fillStyle = "#1b1d20"; x.fillRect(59, 44, 10, 40); x.beginPath(); x.arc(64, 98, 6.5, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5 }));
  }
  function tubo(pai, mat, pontos, raio, seg = 20) {
    const o = sombra(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p))), seg, raio, 8), mat));
    pai.add(o);
    return o;
  }

  // =====================================================================
  // BASE FIXA
  // =====================================================================
  const robo = new THREE.Group();
  robo.position.set(RB.x, Zm, RB.y);
  cena.add(robo);
  bloco(robo, grafite, 216, 14, 216, [0, 7, 0], 5);
  [[-88, -88], [88, -88], [-88, 88], [88, 88]].forEach(([x, z]) => { cil(robo, aco, 9, 3, [x, 15, z]); cil(robo, anodizado, 6, 7, [x, 17, z], "y", undefined, 6); });
  const baseFund = sombra(new THREE.Mesh(new THREE.LatheGeometry([[0, 14], [96, 14], [96, 30], [90, 44], [78, 62], [74, 96], [74, H1 - 6], [0, H1 - 6]].map(([r, y]) => new THREE.Vector2(r, y)), 56), pintura));
  robo.add(baseFund);
  cil(robo, destaque, 75.5, 6, [0, H1 - 3, 0], "y", undefined, 56);
  // caixa de conexões traseira, prensa-cabos e cabos que descem para a mesa
  bloco(robo, grafite, 46, 62, 96, [-92, 52, 0], 5);
  [-26, 0, 26].forEach((z, i) => {
    cil(robo, aco, 8, 12, [-120, 46, z], "x", undefined, 6);
    tubo(robo, borracha, [[-124, 46, z], [-150, 44, z], [-170, 26, z * 1.3], [-176, 2, z * 1.3]], i === 1 ? 6.5 : 5);
  });
  { const a = adesivoAviso(34); a.position.set(-10, 72, 75.2); a.rotation.y = 0; a.rotation.x = -0.02; robo.add(a); }

  // =====================================================================
  // A1 · TORRE
  // =====================================================================
  const j1 = new THREE.Group(); j1.position.y = H1; robo.add(j1);
  sombra(j1.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [72, 0], [72, 22], [66, 40], [0, 40]].map(([r, y]) => new THREE.Vector2(r, y)), 56), pintura)).children[0]);
  bloco(j1, pintura, 118, HS + 18, 92, [A1 - 22, HS / 2 + 14, -8], 16);            // coluna do ombro
  cil(j1, pintura, 62, 96, [A1, HS, -10], "z", undefined, 48);                      // redutor do A2
  cil(j1, destaque, 53, 6, [A1, HS, 41], "z", undefined, 48);
  servo(j1, 40, 78, [A1, HS, -97], "z");                                            // motor do A2
  servo(j1, 33, 74, [-52, 78, -8], "y");                                            // motor do A1 (atrás, em pé)
  bloco(j1, tampa, 62, 70, 4, [A1 - 30, 70, 38.5], 1.5);                            // tampa de inspeção
  [[-27, 31], [27, 31], [-27, -31], [27, -31]].forEach(([x, y]) => cil(j1, anodizado, 2.2, 2, [A1 - 30 + x, 70 + y, 41], "z", undefined, 6));

  // =====================================================================
  // A2 · BRAÇO
  // =====================================================================
  const j2 = new THREE.Group(); j2.position.set(A1, HS, 0); j1.add(j2);
  const braco = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(perfilElo(54, 44, L1), { depth: 40, bevelEnabled: true, bevelThickness: 5, bevelSize: 5, bevelSegments: 4, curveSegments: 40 }), pintura));
  braco.position.z = 49; j2.add(braco);
  const tampaBraco = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(perfilElo(30, 24, L1 - 96), { depth: 3, bevelEnabled: true, bevelThickness: 1, bevelSize: 1.5, bevelSegments: 2, curveSegments: 28 }), tampa));
  tampaBraco.position.set(48, 0, 94); j2.add(tampaBraco);
  cil(j2, tampa, 40, 6, [0, 0, 101], "z", undefined, 48); parafusos(j2, 6, 31, [0, 0, 105], "z", 3);
  cil(j2, tampa, 31, 6, [L1, 0, 101], "z", undefined, 48); parafusos(j2, 6, 23, [L1, 0, 105], "z", 2.8);
  { const e = etiqueta("R6-700", "6 eixos · carga 7 kg · alcance 700 mm", 120, 30); e.position.set(L1 / 2 + 4, 0, 98.8); j2.add(e); }

  // =====================================================================
  // A3 · COTOVELO E ANTEBRAÇO (A4 embutido)
  // =====================================================================
  const j3 = new THREE.Group(); j3.position.x = L1; j2.add(j3);
  cil(j3, pintura, 47, 92, [0, 0, -2], "z", undefined, 48);                          // redutor do A3
  cil(j3, destaque, 40, 6, [0, 0, 46.5], "z", undefined, 48);
  servo(j3, 33, 64, [0, 0, -80], "z");                                               // motor do A3
  bloco(j3, pintura, 134, 78, 84, [6, A3, -2], 16);                                  // carcaça do antebraço
  servo(j3, 29, 66, [-92, A3, -2], "x");                                             // motor do A4 (atrás)
  cil(j3, grafite, 36, 8, [76, A3, -2], "x", undefined, 40);                         // junta do rolo A4
  cil(j3, pintura, 34, L2 - 150, [80 + (L2 - 150) / 2, A3, 0], "x", 27, 40);         // tubo do antebraço
  bloco(j3, tampa, 70, 4, 50, [0, A3 + 40.5, -2], 1.5);
  [[-29, -19], [29, -19], [-29, 19], [29, 19]].forEach(([x, z]) => cil(j3, anodizado, 2.4, 3, [x, A3 + 43, z - 2], "y", undefined, 6));
  // garfo do punho
  bloco(j3, pintura, 54, 54, 62, [L2 - 66, A3, 0], 12);
  [-1, 1].forEach((s) => {
    bloco(j3, pintura, 64, 46, 11, [L2 - 26, A3, s * 30.5], 4);
    cil(j3, pintura, 23, 11, [L2, A3, s * 30.5], "z", undefined, 36);
    cil(j3, tampa, 15, 3, [L2, A3, s * 37.5], "z", undefined, 28);
    parafusos(j3, 4, 10, [L2, A3, s * 39.4], "z", 1.8, Math.PI / 4);
  });
  // conduíte corrugado preso ao longo do antebraço
  const dutoFixo = [[-56, A3 + 44, 22], [-10, A3 + 50, 24], [90, A3 + 44, 22], [L2 - 96, A3 + 40, 16]];
  tubo(j3, borracha, dutoFixo, 7.5, 28);
  [[-30, A3 + 47, 23], [84, A3 + 44, 22], [L2 - 100, A3 + 40, 16]].forEach((p) => bloco(j3, aco, 9, 22, 22, p, 2));

  // =====================================================================
  // A5 · PUNHO  e  A6 · FLANGE
  // =====================================================================
  const j5 = new THREE.Group(); j5.position.set(L2, A3, 0); j3.add(j5);
  cil(j5, grafite, 21, 50, [0, 0, 0], "z", undefined, 36);
  cil(j5, pintura, 26, 30, [0, -22, 0], "y", 24, 36);
  cil(j5, destaque, 24.5, 4, [0, -39, 0], "y", undefined, 36);
  const ferramenta = new THREE.Group(); j5.add(ferramenta);                           // gira com o A6
  cil(ferramenta, aco, 23, 7, [0, -44.5, 0], "y", undefined, 36);
  parafusos(ferramenta, 6, 17, [0, -48, 0], "y", 2.2);
  cil(ferramenta, aco, 2.2, 5, [17, -45, 0], "x", undefined, 8);                     // pino de referência

  // ---------------- garra de vácuo ----------------
  const TIP = RB.ferramenta;                                                         // ponta das ventosas (para baixo do punho)
  cil(ferramenta, anodizado, 25, 9, [0, -52.5, 0], "y", undefined, 36);              // flange adaptadora
  bloco(ferramenta, aluminio, 44, 22, 44, [0, -68, 0], 3);                           // corpo central
  bloco(ferramenta, aluminio, 104, 8, 72, [0, -83, 0], 3);                           // placa das ventosas
  [[-44, -28], [44, -28], [-44, 28], [44, 28]].forEach(([x, z]) => cil(ferramenta, anodizado, 2.6, 2.5, [x, -78.5, z], "y", undefined, 6));
  bloco(ferramenta, azulAnod, 20, 20, 50, [-34, -69, 0], 2);                         // gerador de vácuo (ejetor)
  cil(ferramenta, latao, 5, 16, [-34, -69, -33], "z", undefined, 16);                // silenciador
  cil(ferramenta, latao, 3.4, 8, [-34, -56, 12], "y", undefined, 6);                 // engate do ar
  bloco(ferramenta, grafite, 16, 14, 22, [34, -72, 0], 2);                           // vacuostato
  const ledVac = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 10), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, emissive: 0x22ff55, emissiveIntensity: 0 }));
  ledVac.position.set(42.5, -70, 0); ferramenta.add(ledVac);
  const ventosas = [];
  [[-34, -22], [34, -22], [-34, 22], [34, 22]].forEach(([x, z]) => {
    cil(ferramenta, latao, 5.2, 6, [x, -90, z], "y", undefined, 6);
    cil(ferramenta, aco, 2.8, 12, [x, -97, z]);
    const yF = -TIP + 17;
    cil(ferramenta, silicone, 6.5, 4, [x, yF, z], "y", 5.5, 20);
    [[9, 3.4, -4], [10.5, 3.6, -9.5]].forEach(([R, r, dy]) => {
      const t = sombra(new THREE.Mesh(new THREE.TorusGeometry(R - r, r, 10, 24), silicone)); t.rotation.x = Math.PI / 2; t.position.set(x, yF + dy, z); ferramenta.add(t);
    });
    ventosas.push(cil(ferramenta, silicone, 13.5, 5, [x, -TIP + 2.5, z], "y", 8.5, 24));
    tubo(ferramenta, tuboAzul, [[x, -88, z], [x * 0.9, -76, z * 0.7], [-22, -66, z * 0.45], [-26, -62, z * 0.3]], 1.9, 12);
  });

  // ---------------- cabos e mangueiras que flexionam com o braço ----------------
  const cabos = [
    // da torre até a carcaça do antebraço (passa por trás do cotovelo)
    { pai: j1, mat: borracha, raio: 7.5, a: new THREE.Vector3(-30, HS + 62, 30), b: new THREE.Vector3(-58, A3 + 42, 22), refB: j3, folga: new THREE.Vector3(-70, 60, 34) },
    // do fim do antebraço até a garra (laço que acompanha o punho)
    { pai: j3, mat: borracha, raio: 5.5, a: new THREE.Vector3(L2 - 96, A3 + 40, 16), b: new THREE.Vector3(-34, -54, 14), refB: ferramenta, folga: new THREE.Vector3(34, 46, 40) },
  ];
  cabos.forEach((c) => { c.malha = sombra(new THREE.Mesh(new THREE.BufferGeometry(), c.mat)); c.pai.add(c.malha); });
  const tmp = new THREE.Vector3();
  function atualizarCabos() {
    robo.updateMatrixWorld(true);
    for (const c of cabos) {
      tmp.copy(c.b); c.refB.localToWorld(tmp); c.pai.worldToLocal(tmp);
      const meio = c.a.clone().add(tmp).multiplyScalar(0.5).add(c.folga);
      const q1 = c.a.clone().lerp(meio, 0.45).add(new THREE.Vector3(0, c.folga.y * 0.35, c.folga.z * 0.3));
      const q2 = tmp.clone().lerp(meio, 0.45).add(new THREE.Vector3(0, c.folga.y * 0.2, c.folga.z * 0.3));
      c.malha.geometry.dispose();
      c.malha.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([c.a, q1, meio, q2, tmp.clone()]), 22, c.raio, 8);
    }
  }

  // =====================================================================
  // CINEMÁTICA INVERSA: ponta das ventosas em (x, y, z) da célula, giro "a" em graus
  // =====================================================================
  function posicionar(x, y, z, a) {
    const dx = x - RB.x, dz = y - RB.y;
    const fi = Math.atan2(dz, dx);
    const d = Math.max(60, Math.hypot(dx, dz)) - A1;          // distância do ombro ao punho, na horizontal
    const h = z + TIP - (Zm + RB.ombro);                       // e na vertical
    const D = Math.min(L1 + L2e - 0.5, Math.max(Math.abs(L1 - L2e) + 0.5, Math.hypot(d, h)));
    const q1 = Math.atan2(h, d) + Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2e * L2e) / (2 * L1 * D))));
    const interno = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2e * L2e - D * D) / (2 * L1 * L2e))));
    const q2 = -(Math.PI - interno) - BETA;
    j1.rotation.y = -fi;
    j2.rotation.z = q1;
    j3.rotation.z = q2;
    j5.rotation.z = -(q1 + q2);
    ferramenta.rotation.y = -(a * Math.PI) / 180 + fi;
    atualizarCabos();
  }

  function vacuo(ligado, comPeca) {
    silicone.emissiveIntensity = ligado ? 0.55 : 0;
    ledVac.material.emissiveIntensity = comPeca ? 3 : 0;
  }

  return { grupo: robo, posicionar, vacuo };
}
