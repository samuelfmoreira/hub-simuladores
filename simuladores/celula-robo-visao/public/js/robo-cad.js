/* =====================================================================
   ROBÔ DE 6 EIXOS A PARTIR DO MODELO CAD (public/modelos/robo.bin)
   ---------------------------------------------------------------------
   É o mesmo modelo CAD fornecido pelo Samuel e usado no simulador do
   scanner SZ-V (montagem SolidWorks convertida de STEP; veja
   public/modelos/LEIAME.md). Aqui ele entra em escala reduzida, como um
   robô de bancada, e ganha o eixo 6: a garra gira para alinhar a peça.
   O bloco "robô instalado" (conduítes, cabos dos servomotores, prensa-
   cabos, mangueira de vácuo) vem do simulador SZ-V, nas mesmas posições.
   Unidades dentro do grupo "esc": metros do modelo. Fora dele: mm.
   ===================================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function criarRoboCad(cena, GEO, Zm, aoFalhar) {
  const RB = GEO.robo, S = RB.escalaCad, H_PLACA = 12;
  // cinemática do modelo (m), dos eixos das juntas do próprio CAD (robo.json)
  const Y_J1 = 0.45195, H_J2 = 0.336835, A1 = 0.271975, L2 = 0.763861, L3 = 0.781914, D_FER = 0.308217, X_PUNHO = -0.043125, TCP_X = 0.017779, TCP_Z = 0.024333;

  const aniso = 8;
  const tela2d = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  const tex = (c, { rep = null, srgb = true } = {}) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const mat = (cor, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: cor, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.6 }, o));
  const MT = {
    preto: mat(0x17191b, { roughness: 0.5 }), cabo: mat(0x131415, { roughness: 0.7 }),
    galv: mat(0xa3aaae, { roughness: 0.42, metalness: 0.85 }), aco: mat(0x8a9297, { roughness: 0.36, metalness: 0.9 }), acoEsc: mat(0x3b4045, { roughness: 0.5, metalness: 0.6 }),
    inox: mat(0xc6cbce, { roughness: 0.26, metalness: 0.92, envMapIntensity: 0.9 }), azulPU: mat(0x1a6fd6, { roughness: 0.4 }),
  };
  const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const caixa = (w, h, d, m, x, y, z, pai) => { const o = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); pai.add(o); return o; };
  const cil = (r, h, m, x, y, z, pai = cena, { seg = 20, eixo = 'y', r2 = r, aberto = false } = {}) => {
    const o = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg, 1, aberto), m)); o.position.set(x, y, z);
    if (eixo === 'x') o.rotation.z = -Math.PI / 2; else if (eixo === 'z') o.rotation.x = Math.PI / 2; pai.add(o); return o;
  };
  const esfera = (r, m, x, y, z, pai, seg = 12) => { const o = sombra(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), m)); o.position.set(x, y, z); pai.add(o); return o; };
  const caixaArred = (w, h, d, r, m, x, y, z, pai) => { const o = sombra(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m)); o.position.set(x, y, z); pai.add(o); return o; };
  const EIXO_Y = new THREE.Vector3(0, 1, 0);

  // ---------------- placa de fixação na mesa (mm) ----------------
  const robo = new THREE.Group(); robo.position.set(RB.x, Zm, RB.y); cena.add(robo);
  { const p = sombra(new THREE.Mesh(new RoundedBoxGeometry(250, H_PLACA, 250, 3, 4), mat(0x3a3f45, { roughness: 0.5, metalness: 0.5 }))); p.position.y = H_PLACA / 2; robo.add(p);
    [[-108, -108], [108, -108], [-108, 108], [108, 108]].forEach(([x, z]) => { const a = sombra(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.5, 20), MT.galv)); a.position.set(x, H_PLACA + 1.2, z); robo.add(a); const b = sombra(new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 7, 6), MT.aco)); b.position.set(x, H_PLACA + 5, z); robo.add(b); }); }

  // ---------------- elos (em metros do modelo, dentro de "esc") ----------------
  const esc = new THREE.Group(); esc.scale.setScalar(S); esc.position.y = H_PLACA; robo.add(esc);
  const baseRobo = new THREE.Group(); baseRobo.rotation.y = RB.giroBase || 0; esc.add(baseRobo);
  const j1 = new THREE.Group(); j1.position.y = Y_J1; esc.add(j1);
  const j2 = new THREE.Group(); j2.position.set(0, H_J2, A1); j1.add(j2);
  const j3 = new THREE.Group(); j3.position.y = L2; j2.add(j3);
  const j5 = new THREE.Group(); j5.position.set(X_PUNHO, 0, L3); j3.add(j5);                  // punho, ferramenta para baixo
  const garra = new THREE.Group(); j5.add(garra);                                               // eixo 6: gira a garra de vácuo
  const mG = new THREE.Matrix4();
  const ledVac = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshStandardMaterial({ color: 0x202020, emissive: 0x22ff55, emissiveIntensity: 0 }));
  ledVac.position.set(0.02, -0.196, -0.072); garra.add(ledVac);

  const malhasRobo = { base: [], j1: [], j2: [], j3: [], j5: [] }, pecaRobo = {};
  let vestirRobo = null;
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z), P = (p, d, s) => p.clone().addScaledVector(d, s), EX = v3(1, 0, 0), EZ = v3(0, 0, 1), dir = (x, y, z) => v3(x, y, z).normalize();
    const [cc, cg] = tela2d(32, 4), gr = cg.createLinearGradient(0, 0, 32, 0); gr.addColorStop(0, '#07080a'); gr.addColorStop(0.5, '#3d4144'); gr.addColorStop(1, '#07080a'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 4);
    const MV = { corr: mat(0xffffff, { map: tex(cc, { rep: [1, 1] }), roughness: 0.62, metalness: 0.05 }), potencia: mat(0xdf6a14, { roughness: 0.5 }), encoder: mat(0x1b9a57, { roughness: 0.5 }),
      caixa: mat(0x9ea5a9, { roughness: 0.5, metalness: 0.55 }), tampa: mat(0x8a9195, { roughness: 0.45, metalness: 0.6 }) };
    const mangueira = (pai, r, m, { ns = 24, nr = 8, passo = 0, solto = false } = {}) => {
      const nv = (ns + 1) * (nr + 1), Pp = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), Uu = new Float32Array(nv * 2), ix = [];
      for (let i = 0; i < ns; i++) for (let k = 0; k < nr; k++) { const a = i * (nr + 1) + k, b = a + 1, c = a + nr + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uu, 2)); g.setIndex(ix);
      const o = sombra(new THREE.Mesh(g, m)); o.frustumCulled = false; if (solto) o.userData.solto = true; pai.add(o);
      const curva = new THREE.CatmullRomCurve3([v3(0, 0, 0), v3(0, 1, 0)], false, 'centripetal'), p = v3(0, 0, 0), t = v3(0, 0, 0), n = v3(0, 0, 0), b = v3(0, 0, 0), ant = v3(0, 0, 0);
      return (pts) => {
        curva.points = pts; let s = 0;
        for (let i = 0; i <= ns; i++) {
          curva.getPoint(i / ns, p); curva.getTangent(i / ns, t);
          if (i === 0) { if (Math.abs(t.y) < 0.9) n.set(0, 1, 0); else n.set(1, 0, 0); } else s += p.distanceTo(ant);
          n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n); ant.copy(p);
          for (let k = 0; k <= nr; k++) {
            const a = k / nr * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), q = (i * (nr + 1) + k) * 3, nx = n.x * ca + b.x * sa, ny = n.y * ca + b.y * sa, nz = n.z * ca + b.z * sa;
            Nn[q] = nx; Nn[q + 1] = ny; Nn[q + 2] = nz; Pp[q] = p.x + nx * r; Pp[q + 1] = p.y + ny * r; Pp[q + 2] = p.z + nz * r;
            Uu[q / 3 * 2] = passo ? s / passo : i / ns; Uu[q / 3 * 2 + 1] = k / nr;
          }
        }
        g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.uv.needsUpdate = true;
      };
    };
    const cilDir = (pai, p, d, r, L, m, seg = 12, r2 = r) => { const o = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, L, seg), m)); o.quaternion.setFromUnitVectors(EIXO_Y, d); o.position.copy(p).addScaledVector(d, L / 2); pai.add(o); return o; };
    // prensa-cabo niquelado (porca sextavada + corpo + bucha preta) na parede de uma caixa
    const prensa = (pai, p, d, r) => { cilDir(pai, p, d, r * 1.6, 0.007, MT.inox, 6); cilDir(pai, P(p, d, 0.007), d, r * 1.28, 0.011, MT.inox, 12); cilDir(pai, P(p, d, 0.018), d, r * 1.08, 0.008, MT.preto, 12); return P(p, d, 0.02); };
    // conector de servomotor: corpo roscado saindo da face e cotovelo de onde sai o cabo; devolve o ponto em que o cabo começa
    const plugue = (pai, p, d, sai, r) => { cilDir(pai, p, d, r * 1.2, 0.005, MT.acoEsc, 14); cilDir(pai, P(p, d, 0.005), d, r, 0.02, MT.inox, 14); const q = P(p, d, 0.025 + r * 0.5); esfera(r * 1.03, MT.inox, q.x, q.y, q.z, pai, 10);
      cilDir(pai, q, sai, r * 0.96, 0.022, MT.inox, 14); cilDir(pai, P(q, sai, 0.022), sai, r * 0.74, 0.014, MT.preto, 10); return P(q, sai, 0.032); };
    // abraçadeira: espaçador entre o ressalto do braço e o conduíte, mais a cinta em volta dele
    const abrac = (pai, c, dTubo, apoio, r) => { const e = new THREE.Vector3().subVectors(c, apoio), L = e.length(); e.normalize(); cilDir(pai, apoio, e, 0.019, 0.004, MT.galv, 6); cilDir(pai, apoio, e, 0.0095, L, MT.galv, 10); cilDir(pai, P(c, dTubo, -0.011), dTubo, r + 0.0035, 0.022, MT.acoEsc, 16); };
    const cabo = (pai, pts, r, m, o = {}) => mangueira(pai, r, m, Object.assign({ ns: 20, nr: 6 }, o))(pts);

  function aoRoboPronto() {
      // ---------------- antebraço (j3): caixa de distribuição no topo, atrás; dela saem os cabos dos 4 motores e o conduíte até o punho
      const CX = v3(-0.012, 0.1325, -0.002);
      caixaArred(0.09, 0.045, 0.066, 0.007, MV.caixa, CX.x, CX.y, CX.z, j3); caixaArred(0.094, 0.005, 0.07, 0.008, MV.tampa, CX.x, CX.y + 0.025, CX.z, j3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cil(0.0032, 0.003, MT.aco, CX.x + sx * 0.038, CX.y + 0.029, CX.z + sz * 0.026, j3, { seg: 6 });
      const entC = prensa(j3, v3(CX.x - 0.045, CX.y + 0.002, CX.z), dir(-1, 0, 0), 0.016);                 // entrada do conduíte que vem do braço
      const saiF = prensa(j3, v3(CX.x, CX.y + 0.002, CX.z + 0.033), dir(0, 0, 1), 0.013);                    // saída para o punho
      // conduíte ao longo do topo do antebraço, preso nos dois ressaltos do fundido
      const R3 = 0.013, topo = [saiF, v3(-0.008, 0.123, 0.09), v3(-0.004, 0.104, 0.17), v3(0.004, 0.092, 0.25), v3(0.008, 0.09, 0.31), v3(0.0, 0.093, 0.38), v3(-0.01, 0.112, 0.45), v3(-0.012, 0.117, 0.5), v3(-0.013, 0.117, 0.545)];
      mangueira(j3, R3, MV.corr, { ns: 44, nr: 8, passo: 0.0055 })(topo);
      abrac(j3, v3(0.008, 0.09, 0.31), EZ, v3(0.011, 0.06, 0.31), R3); abrac(j3, v3(-0.012, 0.117, 0.5), EZ, v3(-0.012, 0.086, 0.5), R3);
      const FIM3 = v3(-0.013, 0.117, 0.545); cilDir(j3, FIM3, EZ, R3 + 0.003, 0.014, MT.preto, 14); cilDir(j3, P(FIM3, EZ, 0.014), EZ, 0.008, 0.01, MT.inox, 10);
      // motores do punho (eixos 4, 5 e 6, atrás do cotovelo) e do eixo 3 (de lado): dois conectores em cada um, potência e encoder
      const gl = [prensa(j3, v3(CX.x + 0.045, CX.y + 0.004, CX.z - 0.017), EX, 0.0085), prensa(j3, v3(CX.x + 0.045, CX.y + 0.004, CX.z + 0.015), EX, 0.0085)];        // motor do eixo 3
      const glT = [prensa(j3, v3(CX.x, CX.y + 0.004, CX.z - 0.033), dir(0, 0, -1), 0.0095), prensa(j3, v3(CX.x + 0.032, CX.y + 0.004, CX.z - 0.033), dir(0, 0, -1), 0.0085)];   // motores do punho
      // Os três motores do punho ficam empilhados: os conectores saem da tampa traseira, cada motor em uma posição x diferente, e os seis cabos sobem
      // lado a lado por trás dos motores, passam por cima do motor de cima e entram na caixa. É assim que o chicote fica arrumado em um robô de verdade.
      const ZT = -0.362, ME = dir(0, 0, -1);
      ['Servomotor3', 'Servomotor3_1', 'Servomotor3_2'].forEach((nome, i) => {
        const m = pecaRobo[nome]; if (!m) return; const bb = m.geometry.boundingBox, yc = (bb.min.y + bb.max.y) / 2, xc = (bb.min.x + bb.max.x) / 2, sobe = dir(0, 1, -0.12);
        [[-0.008, 0.0105, MV.potencia, 0.0052, 0], [0.008, 0.0085, MV.encoder, 0.0042, 1]].forEach(([dx, r, cor, rc, k]) => {
          const x = xc + (i - 1) * 0.03 + dx, s = plugue(j3, v3(x, yc + 0.012, bb.min.z + 0.001), ME, sobe, r), pts = [s, v3(x, Math.max(s.y + 0.03, yc + 0.08), ZT)];
          if (pts[1].y < 0.105) pts.push(v3(x, 0.128, ZT));
          pts.push(v3(x * 0.75 + glT[k].x * 0.25, 0.182, -0.305), v3(x * 0.3 + glT[k].x * 0.7, 0.176, -0.19), v3(glT[k].x, 0.154, -0.1), P(glT[k], ME, 0.014), glT[k]);
          cabo(j3, pts, rc, cor, { ns: 30 });
        });
        
      });
      { const m = pecaRobo.Servomotor2; if (m) { const bb = m.geometry.boundingBox, zc = (bb.min.z + bb.max.z) / 2, yf = bb.max.y - 0.001, volta = dir(-1, 0.35, 0);
        [[zc - 0.03, 0.012, MV.potencia, 0.006, 0], [zc + 0.03, 0.0095, MV.encoder, 0.0046, 1]].forEach(([z, r, cor, rc, k]) => {
          const s = plugue(j3, v3(bb.max.x - 0.045, yf, z), EIXO_Y, volta, r);
          cabo(j3, [s, v3(0.17, 0.165, z * 0.6), v3(0.11, 0.166 + k * 0.006, -0.02 + k * 0.03), P(gl[k], EX, 0.014), gl[k]], rc, cor, { ns: 22 });
        });
         } }

      // ---------------- braço (j2): conduíte por fora, nas duas orelhas de fixação do fundido
      const R2 = 0.0165, L1 = v3(-0.320, 0.220, -0.021), L2p = v3(-0.287, 0.587, -0.018), C1 = v3(L1.x - 0.032, L1.y, L1.z), C2 = v3(L2p.x - 0.032, L2p.y, L2p.z), u = new THREE.Vector3().subVectors(C2, C1).normalize();
      const S1 = P(C1, u, -0.055), S2 = P(C2, u, 0.055);
      mangueira(j2, R2, MV.corr, { ns: 40, nr: 10, passo: 0.0065 })([S1, C1, P(C1, u, 0.18), C2, S2]);
      abrac(j2, C1, u, L1, R2); abrac(j2, C2, u, L2p, R2);

      // ---------------- torre (j1): prensa-cabo de onde o conduíte sai (os cabos sobem por dentro do eixo 1) e cabos do motor do eixo 1
      const G1 = prensa(j1, v3(-0.265, 0.015, -0.09), EIXO_Y, 0.02);
      { const m = pecaRobo.Servomotor1; if (m) { const bb = m.geometry.boundingBox, zf = bb.min.z + 0.001, desce = dir(0, -1, -0.2);
        [[-0.034, 0.013, MV.potencia, 0.0062, 0], [0.036, 0.01, MV.encoder, 0.0048, 1]].forEach(([x, r, cor, rc, k]) => {
          const s = plugue(j1, v3(x, bb.max.y - 0.07, zf), dir(0, 0, -1), desce, r), pe = prensa(j1, v3(0.002 + k * 0.046, 0.009, -0.25), EIXO_Y, r * 0.9);
          cabo(j1, [s, v3(x * 1.1, 0.26, -0.185), v3(pe.x, 0.13, -0.235), P(pe, EIXO_Y, 0.03), pe], rc, cor, { ns: 22 });
        });
         } }

      // ---------------- garra (j5): gerador de vácuo no cubo, com a conexão da mangueira e o conector do vacuostato
      caixa(0.04, 0.036, 0.026, MV.caixa, 0.02, -0.211, -0.057, garra); cilDir(garra, v3(0.02, -0.229, -0.057), dir(0, -1, 0), 0.008, 0.022, MT.preto, 10);
      const F5 = v3(0.012, -0.204, -0.07), K5 = v3(0.031, -0.2, -0.07); cilDir(garra, F5, dir(0, 0, -1), 0.0065, 0.012, MT.inox, 10); cilDir(garra, K5, dir(0, 0, -1), 0.005, 0.014, MT.acoEsc, 8);

      // ---------------- base fixa: parafusos nos três pés
      for (const [x, z] of [[0.191, -0.205], [0.084, 0.264], [-0.269, -0.063]]) { cil(0.021, 0.003, MT.galv, x, 0.0155, z, baseRobo, { seg: 16 }); cil(0.0135, 0.012, MT.aco, x, 0.023, z, baseRobo, { seg: 6 }); }
      const ombro = mangueira(j1, R2, MV.corr, { ns: 30, nr: 10, passo: 0.0065, solto: true }), cotov = mangueira(j2, R2, MV.corr, { ns: 26, nr: 10, passo: 0.0065, solto: true });
      const vacuo = mangueira(j3, 0.0048, MT.azulPU, { ns: 30, nr: 6, solto: true }), sinal5 = mangueira(j3, 0.0032, MT.cabo, { ns: 30, nr: 5, solto: true });
      // pontos fixos em cada elo
      const O0 = G1.clone(), O1 = v3(G1.x - 0.012, G1.y + 0.15, G1.z - 0.012), O3 = P(S1, u, -0.11), O4 = S1.clone();
      const K0 = S2.clone(), K1 = P(S2, u, 0.085), K3 = v3(entC.x - 0.075, entC.y + 0.03, entC.z + 0.004), K4 = entC.clone();
      const D0 = P(FIM3, EZ, 0.022), D1 = v3(0.02, 0.128, 0.625), D2 = v3(0.118, -0.045, -0.13), D3 = v3(0.05, -0.19, -0.14), D4 = P(F5, EZ, -0.012);
      const E0 = P(FIM3, EZ, 0.022).add(v3(0.005, 0.004, 0)), E1 = v3(0.03, 0.136, 0.62), E2 = v3(0.127, -0.04, -0.122), E3 = v3(0.064, -0.184, -0.135), E4 = P(K5, EZ, -0.014);
      const a = v3(0, 0, 0), b = v3(0, 0, 0), c = v3(0, 0, 0), d = v3(0, 0, 0), e = v3(0, 0, 0), f = v3(0, 0, 0), m = v3(0, 0, 0);
      vestirRobo = () => {
        j2.updateMatrix(); j3.updateMatrix(); j5.updateMatrix(); garra.updateMatrix(); mG.multiplyMatrices(j5.matrix, garra.matrix);
        // ombro: sobe do prensa-cabo da torre e entra por baixo na primeira abraçadeira do braço; a folga abre para trás e para fora
        a.copy(O3).applyMatrix4(j2.matrix); b.copy(O4).applyMatrix4(j2.matrix); m.addVectors(O1, a).multiplyScalar(0.5); m.x -= 0.035; m.z -= 0.05;
        ombro([O0, O1, m, a, b]);
        // cotovelo: sai da segunda abraçadeira, passa por cima da cabeça do braço e entra na caixa de distribuição do antebraço
        c.copy(K3).applyMatrix4(j3.matrix); d.copy(K4).applyMatrix4(j3.matrix); m.addVectors(K1, c).multiplyScalar(0.5); m.x -= 0.03; m.y += 0.025; m.z -= 0.03;
        cotov([K0, K1, m, c, d]);
        // punho: mangueira de vácuo e cabo do vacuostato descem por fora do punho até a garra, que fica sempre na vertical
        a.copy(D2).applyMatrix4(j5.matrix); b.copy(D3).applyMatrix4(mG); c.copy(D4).applyMatrix4(mG); vacuo([D0, D1, a, b, c]);
        d.copy(E2).applyMatrix4(j5.matrix); e.copy(E3).applyMatrix4(mG); f.copy(E4).applyMatrix4(mG); sinal5([E0, E1, d, e, f]);
      };
    vestirRobo();
  }

  // ---------------- carrega as malhas ----------------
  { const tinta = (cor, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: 0.5, metalness: 0.04, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.7, vertexColors: true }, o));
    const matRobo = { corpo: tinta(0xd3d6d3), grafite: tinta(0x41464a, { roughness: 0.56, metalness: 0.18, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
      motor: mat(0x2a2c2f, { roughness: 0.46, metalness: 0.55, envMapIntensity: 0.9, vertexColors: true }), garra: mat(0xa2a8ad, { roughness: 0.58, metalness: 0.35, vertexColors: true }) };
    const pais = { base: baseRobo, j1, j2, j3, j5 }, FORCA_AO = 0.72;
    const separarGarra = (g) => {                 // as ventosas (os 27 mm de baixo) são de borracha preta; o resto é alumínio
      const pos = g.attributes.position.array, ix = g.index.array, yBorr = g.boundingBox.min.y + 0.027, lotes = [[], []];
      for (let t = 0; t < ix.length; t += 3) lotes[(pos[ix[t] * 3 + 1] + pos[ix[t + 1] * 3 + 1] + pos[ix[t + 2] * 3 + 1]) / 3 < yBorr ? 1 : 0].push(ix[t], ix[t + 1], ix[t + 2]);
      let o = 0; g.clearGroups(); lotes.forEach((l, k) => { ix.set(l, o); g.addGroup(o, l.length, k); o += l.length; }); g.index.needsUpdate = true;
      return [matRobo.garra, mat(0x17181a, { roughness: 0.86, metalness: 0, vertexColors: true })];
    };
    Promise.all([fetch("modelos/robo.json").then((r) => r.json()), fetch("modelos/robo.bin").then((r) => { if (!r.ok) throw new Error("robo.bin"); return r.arrayBuffer(); }),
      fetch("modelos/robo-oclusao.bin").then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]).then(([info, buf, ocl]) => {
      const total = info.pecas.reduce((n, q) => n + q.v, 0), ao = ocl && ocl.byteLength === total ? new Uint8Array(ocl) : null; let k = 0;
      for (const q of info.pecas) {
        const g = new THREE.BufferGeometry(), oN = q.o + q.v * 12, oI = oN + q.v * 3;
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(buf.slice(q.o, oN)), 3));
        g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(buf.slice(oN, oI)), 3, true));
        const cor = new Uint8Array(q.v * 3); for (let i = 0; i < q.v; i++) { const c = ao ? Math.round(255 * (1 - FORCA_AO * (1 - ao[k + i] / 255))) : 255; cor[i * 3] = cor[i * 3 + 1] = cor[i * 3 + 2] = c; }
        g.setAttribute("color", new THREE.BufferAttribute(cor, 3, true)); k += q.v;
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(oI, oI + q.i * 4)), 1));
        g.computeBoundingSphere(); g.computeBoundingBox();
        const m = sombra(new THREE.Mesh(g, q.mat === "garra" ? separarGarra(g) : (matRobo[q.mat] || matRobo.corpo))); m.name = q.peca;
        (q.mat === "garra" ? garra : pais[q.elo]).add(m);
        malhasRobo[q.elo].push(m); pecaRobo[q.peca] = m;
      }
      aoRoboPronto();
      saida.pronto = true;                       // malhas carregadas (a página de realidade virtual espera por isto)
    }).catch((e) => { console.warn("modelo CAD do robô não carregou: usando o robô desenhado", e); cena.remove(robo); if (aoFalhar) aoFalhar(); });
  }

  // ---------------- cinemática inversa ----------------
  const ik = (wr, wh) => {                    // braço e antebraço no plano do eixo 1, cotovelo para cima; ferramenta sempre na vertical
    const D = Math.min(L2 + L3 - 1e-3, Math.max(Math.abs(L2 - L3) + 1e-3, Math.hypot(wr, wh)));
    const f2 = Math.atan2(wr, wh) - Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + D * D - L3 * L3) / (2 * L2 * D))));
    const psi = Math.atan2(L2 * Math.cos(f2) - wh, wr - L2 * Math.sin(f2));
    return [f2, psi];
  };
  /** centro das ventosas em (x, y, z) da célula (mm); "a" = giro da garra em graus */
  function posicionar(x, y, z, a) {
    const tg = -(a * Math.PI) / 180;                                   // giro da garra no mundo (eixo vertical)
    // eixo do punho = centro das ventosas menos o deslocamento da garra, já girado
    const wx = x - (TCP_X * Math.cos(tg) + TCP_Z * Math.sin(tg)) * S, wz = y - (-TCP_X * Math.sin(tg) + TCP_Z * Math.cos(tg)) * S;
    const dx = (wx - RB.x) / S, dz = (wz - RB.y) / S;
    const R = Math.max(0.12, Math.hypot(dx, dz)), zl = Math.sqrt(Math.max(1e-6, R * R - X_PUNHO * X_PUNHO));
    const yT = (z - Zm - H_PLACA) / S;
    const [f2, psi] = ik(zl - A1, yT + D_FER - (Y_J1 + H_J2));
    j1.rotation.y = Math.atan2(dx, dz) - Math.atan2(X_PUNHO, zl);
    j2.rotation.x = f2; j3.rotation.x = psi - f2; j5.rotation.x = -psi;
    garra.rotation.y = tg - j1.rotation.y;
    if (vestirRobo) vestirRobo();
  }
  function vacuo(ligado, comPeca) { ledVac.material.emissiveIntensity = comPeca ? 3 : ligado ? 0.8 : 0; }

  const saida = { grupo: robo, posicionar, vacuo, pronto: false };
  return saida;
}
